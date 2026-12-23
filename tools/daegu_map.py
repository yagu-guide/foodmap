#!/usr/bin/env python3
"""대구 삼성라이온즈파크 지도 도형 생성기 → daegu/data.js 의 PARK.map 값을 출력한다.

원본: assets/daegu-seating.svg (구단 좌석배치도, viewBox 0 0 138.12 130.63). 좌석 번호·세부 글자는 쓰지 않고
외곽 쉘(연회색 바탕)과 블록 경계만 참고해 먹거리 지도용 구역 다각형으로 단순화했다.
아래 좌표 R 은 원본을 8배(가로 1105px)로 그렸을 때의 픽셀 좌표이고, T() 로 지도 좌표로 옮긴다.

구역 대응(원본 블록 → 기존 구역 ID):
  o  2F 외야       LF·RF·MR·TR 외야석 + 루프탑 테이블석
  g  3F 잔디·캠핑   잔디 그린존 + iM뱅크 캠핑존
  b1 3F 1루        1-1~1-12 · 1E · T1
  c  3F 중앙       TC · V · T3
  b3 3F 3루        3-1~3-11 · 3E
  f  2F 푸드스트리트 3루 내야↔외야 연결 코너(파티플로어 쪽)
  sw 4F 스윗박스    S1~S31
  s1 5F SKY 1루    1루 SKY 상단 + U1~U9
  sc 5F SKY 중앙   중앙 SKY 상단 + U10~U14
  s3 5F SKY 3루    3루 SKY 상단 + SKY 블루존 + U15~U31
  e1 · e2 · e3     외부 구역(원본에 없음): 쉘 바깥 변에 붙인 모듈 — 외야 쪽(왼쪽 위 대각선, Gate 2) ·
                   중앙(오른쪽 아래 대각선) · 3루 쪽(아래, Gate 21)
이웃 구역 사이는 원본 픽셀 12 이상(지도 좌표 약 6) 띄웠다.

  python3 tools/daegu_map.py              # data.js 에 붙여 넣을 값 출력
  python3 tools/daegu_map.py --preview out.svg
"""
import argparse, math, os, subprocess, sys

K, OX, OY = 0.52, 8, 8                  # 원본 8배 픽셀 → 지도 좌표
VIEW = (654, 584)


def T(x, y):
    return (OX + K * (x - 16), OY + K * (y - 13))


def fmt(pts):
    return ' '.join(f'{round(x, 1):g},{round(y, 1):g}' for x, y in (T(*p) for p in pts))


# 외곽 쉘(원본 cls-17 연회색 바탕, 꼭짓점 그대로)
SHELL = [(137, 246), (304, 80), (315, 80), (315, 38), (428, 38), (428, 13), (631, 13), (631, 38), (725, 38), (725, 50),
         (774, 50), (1001, 276), (1001, 312), (1096, 312), (1096, 802), (869, 1035), (300, 1037), (294, 1034),
         (16, 756), (119, 653), (137, 634)]
# 경기장(원본 cls-32 회색, 홈 뒤 둥근 부분은 단순화)
FIELD = [(336, 162), (677, 162), (677, 594), (686, 600), (690, 610), (688, 621), (680, 628), (668, 630), (658, 624),
         (654, 616), (221, 616), (221, 278)]
HOME, BASE = (668, 607), 117           # 원본 내야: 홈 오른쪽 아래, 1루 위, 3루 왼쪽(중견수 방향 왼쪽 위 → 회전 -45°)

# 구역: (id, 클래스, 원본 좌표 다각형, 글자[(x, y, 글자)], 회전 글자(x, y, 글자, 각도) 또는 None, 옵션)
ZONES = [
    ('o', '', [(318, 92), (648, 92), (648, 155), (330, 155), (215, 270), (215, 598), (138, 598), (138, 272)],
     [(480, 131, '2F 외야')], None, None),
    ('g', '', [(725, 53), (775, 53), (998, 276), (998, 299), (911, 299), (725, 113)],
     [], (900, 233, '3F 잔디·캠핑', 45), None),  # 글자는 띠 아래쪽: 위쪽은 좁은 폭에서 확대 버튼에 가려짐
    ('b1', '', [(695, 141), (722, 141), (892, 311), (892, 636), (695, 636)], [(800, 478, '3F 1루')], None, None),
    ('b3', '', [(230, 628), (561, 628), (561, 822), (392, 822), (230, 660)], [(440, 735, '3F 3루')], None, None),
    ('f', 'm', [(138, 610), (218, 610), (218, 690), (168, 740), (138, 710)],
     [(178, 664, '2F 푸드'), (178, 684, '스트리트')], None, {'fs': 9}),
    ('sw', 'w', [(920, 558), (962, 558), (962, 722), (784, 900), (355, 900), (195, 740), (222, 712), (370, 860),
                 (775, 860), (920, 715)], [(570, 889, '4F 스윗박스')], None, {'fs': 10}),
    ('s1', '', [(1003, 316), (1093, 316), (1093, 790), (1040, 758), (1003, 758)],
     [(1048, 530, '5F SKY'), (1048, 557, '1루')], None, None),
    ('c', '', [(700, 648), (892, 648), (892, 690), (772, 812), (573, 812), (573, 716), (700, 716)],
     [(742, 742, '3F 중앙')], None, None),
    ('sc', '', [(1000, 770), (1032, 770), (1093, 806), (878, 1021), (845, 955)],
     [], (962, 900, '5F SKY 중앙', -45), None),
    ('s3', '', [(80, 690), (330, 940), (825, 940), (825, 1033), (300, 1033), (21, 756)],
     [(578, 994, '5F SKY 3루')], None, None),
]

# 외부 구역 배지: 쉘 바깥 변에서 원본 11px(지도 약 6) 띄운 둥근 사각형. 대각선 변에는 -45° 로 눕힌다.
def badge_on_chamfer(mid, outward, gap=11, half=28):
    d = gap + half
    return T(mid[0] + outward[0] * d / math.sqrt(2), mid[1] + outward[1] * d / math.sqrt(2))


E1_C = badge_on_chamfer((220, 163), (-1, -1))       # 왼쪽 위 대각선(쉘 x+y=383) 바깥
E2_C = badge_on_chamfer((982, 922), (1, 1))         # 오른쪽 아래 대각선(쉘 x+y=1904) 바깥
W, H = round(200 * K), round(56 * K)
E3 = (*T(190, 1048), W, H)                          # 쉘 아래 변(y 1037) 바깥

GATES = [(*T(30, 64), 'Gate 2 외야', None),
         (*T(1108, 566), '◀ Gate 1 1루', None),
         (*T(600, 1090), '▲ Gate 21 3루', 'text-anchor:middle')]


def inset(pts, d):
    """볼록 다각형을 안쪽으로 d 만큼 줄인 꼭짓점(점선 테두리용)."""
    n = len(pts); lines = []
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    s = 1 if area > 0 else -1
    for i in range(n):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
        L = math.hypot(x1 - x0, y1 - y0); nx, ny = -(y1 - y0) / L * s, (x1 - x0) / L * s
        lines.append(((x0 + nx * d, y0 + ny * d), (x1 - x0, y1 - y0)))
    out = []
    for i in range(n):
        (p, r), (q, t) = lines[i - 1], lines[i]
        den = r[0] * t[1] - r[1] * t[0]
        u = ((q[0] - p[0]) * t[1] - (q[1] - p[1]) * t[0]) / den
        out.append((p[0] + r[0] * u, p[1] + r[1] * u))
    return out


def r1(v):
    return f'{round(v, 1):g}'


def build():
    zones = []
    for zid, cls, poly, labels, rot, opt in ZONES:
        tl = '[' + ','.join(f"[{r1(T(x, y)[0])},{r1(T(x, y)[1])},'{t}']" for x, y, t in labels) + ']'
        rr = 'null'
        if rot:
            x, y = T(rot[0], rot[1]); rr = f"[{r1(x)},{r1(y)},'{rot[2]}'" + (f',{rot[3]}' if rot[3] != -45 else '') + ']'
        o = '{' + ','.join(f'{k}:{v}' for k, v in opt.items()) + '}' if opt else None
        zones.append(f"['{zid}','{cls}','{fmt(poly)}',{tl}" + (f',{rr}' if rot or o else '') + (f',{o}' if o else '') + ']')
    fpts = [T(*p) for p in dict((z[0], z[2]) for z in ZONES)['f']]
    dash = ' '.join(f'{r1(x)},{r1(y)}' for x, y in inset(fpts, 3))
    badges = [f"['e1','p',[-52,-{H // 2},104,{H},12],[[0,4,'1F 외부(외야)']],null,{{transform:'translate({r1(E1_C[0])} {r1(E1_C[1])}) rotate(-45)'}}]",
              f"['e3','p',[{r1(E3[0])},{r1(E3[1])},{E3[2]},{E3[3]},10],[[{r1(E3[0] + E3[2] / 2)},{r1(E3[1] + E3[3] / 2 + 4)},'1F 외부(3루)']]]",
              f"['e2','gr',[-52,-{H // 2},104,{H},12],[[0,4,'2F 외부(중앙)']],null,{{transform:'translate({r1(E2_C[0])} {r1(E2_C[1])}) rotate(-45)'}}]"]
    gates = ','.join(f"[{r1(x)},{r1(y)},'{t}'" + (f",'{st}'" if st else '') + ']' for x, y, t, st in GATES)
    return zones, badges, dash, gates


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--preview')
    a = ap.parse_args()
    zones, badges, dash, gates = build()
    field = fmt(FIELD); hx, hy = T(*HOME)
    here = os.path.dirname(os.path.abspath(__file__))
    deco = subprocess.run([sys.executable, '-I', os.path.join(here, 'field.py'), '--park', 'daegu'],
                          capture_output=True, text=True, check=True).stdout.rstrip('\n')
    out = [f"map:{{viewBox:'0 0 {VIEW[0]} {VIEW[1]}',label:'대구 삼성라이온즈파크 13구역 지도',",
           f"/* 외곽 쉘·구역 좌표: tools/daegu_map.py 가 assets/daegu-seating.svg(구단 좌석배치도)를 단순화해 만든다 */",
           f"shell:'{fmt(SHELL)}',",
           f"field:'{field}',",
           f"/* 경기장 그림: tools/field.py --park daegu (홈 {r1(hx)},{r1(hy)} · 중견수 방향 왼쪽 위 · 베이스 간 {r1(BASE * K)}) */",
           'fieldDeco:`' + deco + '`,',
           '/* 경기장 구역: 다각형. 이웃 구역 사이는 약 6 띄워 오탭을 줄인다 */',
           'zones:[' + ',\n'.join(zones) + '],',
           '/* 외부 구역 배지: 둥근 사각형 [x,y,w,h,rx] · transform — 쉘 바깥 변에 약 6 띄워 붙인 모듈 */',
           'badges:[' + ',\n'.join(badges) + '],',
           '/* 실내 구역 점선 테두리: 이 구역이 선택되면 흰색으로 */',
           f"dash:{{zone:'f',points:'{dash}'}},",
           f'gates:[{gates}]}}']
    if a.preview:
        open(a.preview, 'w', encoding='utf-8').write('\n'.join(out)); print(a.preview); return
    print('\n'.join(out))
    print(f'# field.py daegu 프리셋: field={field!r} home=({r1(hx)}, {r1(hy)}) base={r1(BASE * K)}', file=sys.stderr)


if __name__ == '__main__':
    main()
