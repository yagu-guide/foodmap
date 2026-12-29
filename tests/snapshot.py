#!/usr/bin/env python3
"""화면 스냅샷 회귀 검사 (표준 라이브러리 + 로컬 Google Chrome만 사용).

페이지 사본에 하네스 스크립트를 주입하고 헤드리스 Chrome으로 실행해,
정렬 4종 · 구역 패널 · 인기 급상승 · 검색 · 팝업 · 좌석 찾기 · 이동 경로 결과를 JSON으로 모은다.
원본 파일은 수정하지 않는다. file:// 와 http:// 두 방식으로 모두 연다.

  python3 tests/snapshot.py                 # 작업 트리 ↔ tests/baseline 비교
  python3 tests/snapshot.py --update        # 작업 트리로 기준 갱신 (의도한 변경일 때만)
  python3 tests/snapshot.py --ref v0-baseline --update   # git 태그 시점으로 기준 재생성
  python3 tests/snapshot.py --out /tmp/snap # 현재 결과를 따로 저장해서 살펴보기

비교는 두 단계로 보고한다.
  strict     : HTML 문자열까지 완전히 같음
  normalized : 내부 식별 속성(data-n / data-id)만 무시하고 같음 (3단계 ID 도입 후 기준)
"""
import argparse, base64, difflib, html, json, os, re, shutil, subprocess, sys, tempfile, threading
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
BASELINE = os.path.join(HERE, 'baseline')
CHROME = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')

# 페이지 이름 → (사이트 내 경로, 하네스 파일)
PAGES = {
    'root': ('index.html', 'harness_root.js'),
    'daegu': ('daegu/index.html', 'harness_daegu.js'),
    'gocheok': ('gocheok/index.html', 'harness_gocheok.js'),
}
MODES = ('file', 'http')


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def build_site(ref, dest):
    if ref:
        tar = subprocess.run(['git', '-C', REPO, 'archive', ref], check=True, capture_output=True).stdout
        subprocess.run(['tar', '-x', '-C', dest], input=tar, check=True)
    else:
        for name in os.listdir(REPO):
            if name in ('.git', 'tests'):
                continue
            src = os.path.join(REPO, name)
            (shutil.copytree if os.path.isdir(src) else shutil.copy2)(src, os.path.join(dest, name))
    shutil.rmtree(os.path.join(dest, 'tests'), ignore_errors=True)
    # 실데이터 trend.json이 생겨도 기준은 샘플 순위로 고정한다
    for root, _, files in os.walk(dest):
        if 'trend.json' in files:
            os.remove(os.path.join(root, 'trend.json'))
    for rel, harness in PAGES.values():
        path = os.path.join(dest, rel)
        doc = open(path, encoding='utf-8').read()
        js = open(os.path.join(HERE, harness), encoding='utf-8').read()
        # 한줄 후기(common/reviews.js) 격리: 네트워크 결과가 기준에 섞이지 않게 페이지 스크립트보다 먼저 끈다
        h = doc.find('</head>')
        if h < 0:
            sys.exit(f'{rel}: </head> 를 찾지 못했습니다')
        doc = doc[:h] + '<script>window.__NO_REVIEWS=1</script>' + doc[h:]
        i = doc.rfind('</body>')
        if i < 0:
            sys.exit(f'{rel}: </body> 를 찾지 못했습니다')
        open(path, 'w', encoding='utf-8').write(doc[:i] + '<script>\n' + js + '\n</script>' + doc[i:])


def dump(url, profile):
    cmd = [CHROME, '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
           '--disable-extensions', f'--user-data-dir={profile}', '--window-size=390,844',
           '--virtual-time-budget=15000', '--dump-dom', url]
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    m = re.search(r'<pre id="__snap">([^<]*)</pre>', p.stdout)
    if not m:
        raise RuntimeError(f'스냅샷 없음: {url}\n{p.stderr[-800:]}')
    data = json.loads(base64.b64decode(html.unescape(m.group(1))).decode('utf-8'))
    if '__error' in data:
        raise RuntimeError(f'하네스 오류: {url}\n{data["__error"]}')
    return data


def capture(ref):
    out = {}
    with tempfile.TemporaryDirectory() as tmp:
        site = os.path.join(tmp, 'site'); os.mkdir(site)
        build_site(ref, site)
        handler = partial(QuietHandler, directory=site)
        srv = ThreadingHTTPServer(('127.0.0.1', 0), handler)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        try:
            for mode in MODES:
                for page, (rel, _) in PAGES.items():
                    if mode == 'file':
                        url = 'file://' + os.path.join(site, rel)
                    else:
                        url = f'http://127.0.0.1:{srv.server_port}/' + rel.replace('index.html', '')
                    out[f'{page}.{mode}'] = dump(url, os.path.join(tmp, f'profile-{page}-{mode}'))
        finally:
            srv.shutdown()
    return out


def normalize(v):
    if isinstance(v, str):
        return re.sub(r'\sdata-(?:n|id)="[^"]*"', '', v)
    if isinstance(v, list):
        return [normalize(x) for x in v]
    if isinstance(v, dict):
        return {normalize(k): normalize(x) for k, x in v.items()}
    return v


def flatten(v, path=''):
    if isinstance(v, dict):
        r = {}
        for k, x in v.items():
            r.update(flatten(x, f'{path}/{k}'))
        return r
    if isinstance(v, list) and not all(isinstance(x, str) for x in v):
        r = {}
        for i, x in enumerate(v):
            r.update(flatten(x, f'{path}[{i}]'))
        return r
    return {path: v}


def diff(a, b, limit):
    fa, fb = flatten(a), flatten(b)
    keys = [k for k in dict.fromkeys([*fa, *fb]) if fa.get(k, '<없음>') != fb.get(k, '<없음>')]
    lines = []
    for k in keys[:limit]:
        x, y = fa.get(k, '<없음>'), fb.get(k, '<없음>')
        lines.append(f'  · {k}')
        if isinstance(x, str) and isinstance(y, str):
            sx, sy = x.replace('><', '>\n<').split('\n'), y.replace('><', '>\n<').split('\n')
            for d in list(difflib.unified_diff(sx, sy, 'baseline', 'current', n=0, lineterm=''))[2:14]:
                lines.append('      ' + d[:200])
        else:
            lines.append(f'      baseline: {json.dumps(x, ensure_ascii=False)[:200]}')
            lines.append(f'      current : {json.dumps(y, ensure_ascii=False)[:200]}')
    if len(keys) > limit:
        lines.append(f'  … 외 {len(keys) - limit}건')
    return keys, lines


def save(snaps, d):
    os.makedirs(d, exist_ok=True)
    for name, data in snaps.items():
        with open(os.path.join(d, f'{name}.json'), 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=1)
            f.write('\n')


def summary(name, s):
    if name.startswith(('daegu', 'gocheok')):  # 구장 화면 (루트 외)
        return (f"정렬 {len(s['sorts'])} · 구역 {len(s['zones'])} · 급상승순 {str(len(s['trend']['rows']))+'행' if s['trend'].get('hotButton', True) else '숨김(실데이터 없음)'} · "
                f"검색 {len(s['search'])} · 팝업 {len(s['popups'])} · 좌석 {len(s['seats'])} · 이동 {s['nav']}")
    navs = [n for c in s['clicks'] for n in c['nav']]
    toasts = sum(1 for c in s['clicks'] if c['toast'])
    return f"구장 {len(s['parks'])} · 이동 {navs} · 준비 중 토스트 {toasts}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ref', help='작업 트리 대신 이 git ref(태그·커밋)로 실행')
    ap.add_argument('--update', action='store_true', help='결과로 tests/baseline 갱신')
    ap.add_argument('--out', help='결과 JSON을 이 폴더에 저장')
    ap.add_argument('--limit', type=int, default=15, help='항목별 최대 차이 출력 수')
    a = ap.parse_args()
    if not os.path.exists(CHROME):
        sys.exit(f'Chrome을 찾지 못했습니다: {CHROME} (CHROME 환경변수로 지정)')

    snaps = capture(a.ref)
    for name, s in snaps.items():
        if not s.get('navApi'):
            print(f'⚠️  {name}: Navigation API 없음 → 이동 경로 검사가 비어 있습니다')
    if a.out:
        save(snaps, a.out)
    if a.update:
        save(snaps, BASELINE)
        for name, s in snaps.items():
            print(f'기준 저장 {name}: {summary(name, s)}')
        return 0

    status = 0
    for name, cur in snaps.items():
        p = os.path.join(BASELINE, f'{name}.json')
        if not os.path.exists(p):
            print(f'❌ {name}: 기준 파일 없음 ({p}) — 먼저 --update'); status = 1; continue
        base = json.load(open(p, encoding='utf-8'))
        if base == cur:
            print(f'✅ {name}: strict 일치 — {summary(name, cur)}'); continue
        keys, lines = diff(normalize(base), normalize(cur), a.limit)
        if not keys:
            sk, _ = diff(base, cur, 0)
            print(f'🟡 {name}: normalized 일치 (data-n/data-id 속성만 다름, {len(sk)}곳)'); continue
        print(f'❌ {name}: {len(keys)}곳 다름'); print('\n'.join(lines)); status = 1
    return status


if __name__ == '__main__':
    sys.exit(main())
