#!/usr/bin/env python3
"""고척스카이돔 지도 도형 생성기 → gocheok/data.js 의 PARK.map 값(field · zones · gates)을 출력한다.

배치(구단 좌석배치도 기준): 홈은 아래 가운데, 외야는 위. 1루(홈 팀)는 오른쪽, 3루(원정)는 왼쪽.
경기장 외곽을 바깥으로 띄운 띠(offset band)를 각도 범위로 잘라 매장 구역 5개를 만든다.
  2F_1B / 2F_3B : 경기장 바로 옆 내야 관중석 띠 (1루 / 3루)
  4F            : 그 바깥 홈 뒤쪽 큰 띠 (4층 지정석 쪽)
  3F            : 외야 안쪽 띠 — 화면 이름 '3층 외야' (매장 지도 3층 핀: 외야 214~219·323~333 부근)
  4F_OUT        : 외야 바깥 띠 (매장 지도 4층 외야 핀: 324~325·332~333 부근)
각도는 경기장 중심 O 기준, SVG 좌표(아래가 +y)에서 잰다: 0°=오른쪽, 90°=아래(홈), 180°=왼쪽, 270°=위.

  python3 tools/gocheok_map.py            # data.js 에 붙여 넣을 값 출력
  python3 tools/gocheok_map.py --preview out.svg   # 확인용 SVG
"""
import argparse, math, subprocess, os, sys

VIEW = (600, 640)
O = (300, 330)                       # 경기장 중심 (구역을 각도로 자를 때 기준)
BOT_C, BOT_R = (300, 430), 55        # 홈 뒤 백스톱 곡선
TOP_C, TOP_R = (300, 300), 170       # 외야 펜스 곡선
HOME = (300, 452)


def field_outline(n=72):
    """경기장 외곽: 아래 백스톱 호(30°→150°) → 왼쪽 직선 → 위 외야 호(180°→360°) → 오른쪽 직선."""
    pts = []
    for i in range(n + 1):           # 백스톱 호: 오른쪽 → 아래 → 왼쪽
        a = math.radians(30 + 120 * i / n)
        pts.append((BOT_C[0] + BOT_R * math.cos(a), BOT_C[1] + BOT_R * math.sin(a)))
    for i in range(n * 2 + 1):       # 외야 호: 왼쪽 → 위 → 오른쪽
        a = math.radians(180 + 180 * i / (n * 2))
        pts.append((TOP_C[0] + TOP_R * math.cos(a), TOP_C[1] + TOP_R * math.sin(a)))
    return pts                       # 마지막 점 → 첫 점이 오른쪽 직선


def densify(poly, step=3):
    out = []
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]
        d = math.dist(a, b); k = max(1, int(d / step))
        out += [(a[0] + (b[0] - a[0]) * t / k, a[1] + (b[1] - a[1]) * t / k) for t in range(k)]
    return out


def offset(poly, d):
    """볼록 다각형을 바깥으로 d 만큼 띄운 점들 (점마다 이웃 방향의 법선)."""
    n = len(poly); out = []
    for i in range(n):
        p0, p1 = poly[i - 1], poly[(i + 1) % n]
        tx, ty = p1[0] - p0[0], p1[1] - p0[1]; L = math.hypot(tx, ty) or 1
        nx, ny = ty / L, -tx / L      # 시계 방향 진행(SVG) 기준 바깥 법선
        cx, cy = poly[i]
        if (cx + nx - O[0]) ** 2 + (cy + ny - O[1]) ** 2 < (cx - O[0]) ** 2 + (cy - O[1]) ** 2:
            nx, ny = -nx, -ny
        out.append((cx + nx * d, cy + ny * d))
    return out


def ang(p):
    return math.degrees(math.atan2(p[1] - O[1], p[0] - O[0])) % 360


def in_range(a, lo, hi):
    lo %= 360; hi %= 360
    return lo <= a <= hi if lo <= hi else (a >= lo or a <= hi)


def ray_hit(ring, a_deg):
    """O 에서 a_deg 방향 반직선이 ring(닫힌 다각형)과 만나는 점."""
    a = math.radians(a_deg); dx, dy = math.cos(a), math.sin(a)
    best = None
    for i in range(len(ring)):
        p, q = ring[i], ring[(i + 1) % len(ring)]
        ex, ey = q[0] - p[0], q[1] - p[1]
        den = dx * ey - dy * ex
        if abs(den) < 1e-9: continue
        t = ((p[0] - O[0]) * ey - (p[1] - O[1]) * ex) / den
        u = ((p[0] - O[0]) * dy - (p[1] - O[1]) * dx) / den
        if t > 0 and 0 <= u <= 1 and (best is None or t < best[0]):
            best = (t, (O[0] + dx * t, O[1] + dy * t))
    return best[1]


def band(base, d_in, d_out, lo, hi, step=4):
    """경기장 외곽을 d_in~d_out 만큼 띄운 띠 중 각도 lo~hi(시계 방향) 부분 다각형."""
    inner, outer = offset(base, d_in), offset(base, d_out)
    span = (hi - lo) % 360
    k = max(2, int(span / step))
    angs = [lo + span * i / k for i in range(k + 1)]
    o = [ray_hit(outer, a) for a in angs]
    i_ = [ray_hit(inner, a) for a in reversed(angs)]
    return o + i_


def centroid(pts):
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))


def fmt(pts):
    return ' '.join(f'{round(x)},{round(y)}' for x, y in pts)


# 구역: (id, 클래스, d_in, d_out, 시작각, 끝각, 글자 위치각, 글자 거리, 글자)
# 링 두 겹으로 정돈: 안쪽 링(2층 1루 · 2층 3루 · 3층 외야)은 같은 거리·두께(6~44),
# 바깥 링(4F · 4F 외야)도 같은 거리·두께(52~86). 구역 끝은 안쪽·바깥 링이 같은 각도(-30° · 210° · 213° · 327°)에서
# 끊기게 맞춰 고척돔처럼 경기장을 둥글게 감싸는 실루엣이 되게 했다. 링 사이 간격 8, 구역 사이 틈 3°.
INNER, OUTER = (6, 44), (52, 86)
ZONES = [
    ('2F_1B',  '',   *INNER,  -30,  88,  25, 25, ['2F 1루']),
    ('2F_3B',  '',   *INNER,   92, 210, 155, 25, ['2F 3루']),
    ('4F',     'w',  *OUTER,  -30, 210,  90, 69, ['4F']),
    ('3F',     'gr', *INNER,  213, 327, 270, 25, ['3층 외야']),
    ('4F_OUT', 'm',  *OUTER,  213, 327, 244, 69, ['4F 외야']),  # 글자는 왼쪽 위(244°): 가운데는 좁은 폭에서 확대 버튼에 가려짐
]

# 출입문 표시: 좌석배치도 위치 기준. 작은 글자로 아래 3개(D·E 원정 왼쪽 · C 중앙 가운데 · A·B 홈 오른쪽)는 한 줄에 맞추고
# F·G 외야는 위 왼쪽(오른쪽 위는 확대 버튼). 들어가는 방향을 ▲(아래 → 구장 안) · ▼(위 → 구장 안)로 표시.
GATE_STYLE = 'font-size:10px;font-weight:600;fill:#5b6573'  # 흰 지도 바탕 대비 5.9:1
GATES = [
    (20, 34, '▼ F·G 외야 출입문', GATE_STYLE),
    (20, 628, '▲ D·E 원정 출입문', GATE_STYLE),
    (300, 628, '▲ C 중앙 출입문', 'text-anchor:middle;' + GATE_STYLE),
    (580, 628, '▲ A·B 홈 출입문', 'text-anchor:end;' + GATE_STYLE),
]


def build():
    base = densify(field_outline(), 2)
    field = [(round(x), round(y)) for x, y in field_outline(24)]
    zones = []
    for zid, cls, d0, d1, lo, hi, la, ld, label in ZONES:
        poly = band(base, d0, d1, lo, hi)
        lp = ray_hit(offset(base, ld), la)
        lines = [[round(lp[0]), round(lp[1] + 4 + 14 * i - 7 * (len(label) - 1)), t] for i, t in enumerate(label)]
        zones.append((zid, cls, fmt(poly), lines))
    return field, zones


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--preview')
    a = ap.parse_args()
    field, zones = build()
    fs = fmt(field)
    here = os.path.dirname(os.path.abspath(__file__))
    deco = subprocess.run([sys.executable, '-I', os.path.join(here, 'field.py'), '--park', 'gocheok', '--field', fs],
                          capture_output=True, text=True, check=True).stdout.rstrip('\n')
    if a.preview:
        svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {VIEW[0]} {VIEW[1]}" width="{VIEW[0]}" height="{VIEW[1]}" style="background:#fff">',
               f'<defs><clipPath id="gc"><polygon points="{fs}"/></clipPath></defs><polygon points="{fs}" fill="#9ccb9a"/><g clip-path="url(#gc)">{deco}</g>']
        col = {'': '#e3e6ea', 'w': '#D4DCE8', 'gr': '#d3efd6', 'm': '#cdeee3'}
        for zid, cls, pts, lines in zones:
            svg.append(f'<polygon points="{pts}" fill="{col[cls]}" stroke="#fff" stroke-width="2"/>')
            svg += [f'<text x="{x}" y="{y}" font-size="11" font-weight="700" text-anchor="middle" fill="#2e3744">{t}</text>' for x, y, t in lines]
        for x, y, t, st in GATES:
            svg.append(f'<text x="{x}" y="{y}" font-size="11" font-weight="700" fill="#5b6573" style="{st or ""}">{t}</text>')
        svg.append('</svg>')
        open(a.preview, 'w', encoding='utf-8').write('\n'.join(svg))
        print(a.preview); return
    print(f"field:'{fs}',")
    print('fieldDeco:`' + deco + '`,')
    print('zones:[' + ',\n'.join(f"['{z}','{c}','{p}',{l}]".replace("'", "'") for z, c, p, l in
                                    [(z, c, p, '[' + ','.join(f"[{x},{y},'{t}']" for x, y, t in ls) + ']') for z, c, p, ls in zones]) + '],')
    print('gates:[' + ','.join(f"[{x},{y},'{t}'" + (f",'{st}'" if st else '') + ']' for x, y, t, st in GATES) + ']')


if __name__ == '__main__':
    main()
