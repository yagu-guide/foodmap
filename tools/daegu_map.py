#!/usr/bin/env python3
"""대구 삼성라이온즈파크 지도 도형 생성기 → daegu/data.js 의 PARK.map 값을 출력한다.

먹거리 지도용 단순화 배치(좌우 대칭): 홈은 아래 가운데(중심축 x=300), 중견수 방향은 위, 1루 오른쪽 · 3루 왼쪽.
모든 구역은 단순 사다리꼴(볼록 사각형)이고 이웃 구역·링 사이는 6 띄운다.

  3F 링(경기장 바로 바깥, 육각 링을 6조각):
     위 o 2F 외야 · 오른쪽 g 3F 잔디·캠핑 · 오른쪽 아래 대각선 b1 3F 1루 · 아래 c 3F 중앙(홈 뒤)
     왼쪽 아래 대각선 b3 3F 3루 · 왼쪽 f 2F 푸드스트리트(3루 내야 ↔ 외야 연결)
  4F: sw 4F 스윗박스 — 홈 뒤 3F 중앙 바로 아래 곧은 띠 하나
  5F SKY 링(아래쪽 세 변): s3 5F SKY 3루 · sc 5F SKY 중앙 · s1 5F SKY 1루
  외부 탭(외곽 쉘 변에 바로 붙임, 확대 버튼이 있는 오른쪽 위는 피함):
     e1 1F 외부(외야) 왼쪽 변 · e3 1F 외부(3루) 왼쪽 아래 대각선 변 · e2 2F 외부(중앙) 아래 변
조각 사이 경계는 링 안쪽 모서리와 바깥쪽 모서리를 잇는 선이고, 양쪽 조각을 그 선에서 3씩 물려 6을 띄운다.

  python3 tools/daegu_map.py      # data.js 에 붙여 넣을 값 출력(검사 결과는 stderr)
"""
import math, os, subprocess, sys

VIEW = (600, 600)
CX = 300
R2 = math.sqrt(2)
GAP = 6

# 경기장: 아래 가운데 홈, 위·옆 외야. 파울 라인(홈에서 45°)과 나란한 대각선 변, 외야 모서리는 깎음
HOME, BASE = (CX, 400), 70
FIELD = [(283, 418), (317, 418), (450, 285), (450, 190), (390, 130), (210, 130), (150, 190), (150, 285)]

# 변(바깥 법선 n, 링마다 n·p 값). 위·오른쪽·오른쪽아래·아래·왼쪽아래·왼쪽(시계 방향)
N = {'T': (0, -1), 'R': (1, 0), 'BR': (1 / R2, 1 / R2), 'B': (0, 1), 'BL': (-1 / R2, 1 / R2), 'L': (-1, 0)}
# 경기장 육각형(모서리 깎기 전) 각 변의 n·p
F = {'T': -130, 'R': 450, 'BR': 735 / R2, 'B': 418, 'BL': 135 / R2, 'L': -150}
# 3F 링: 경기장에서 8 띄우고, 외야(위·옆) 두께 34 · 내야(대각선) 70 · 홈 뒤 50
IN3 = {k: v + 8 for k, v in F.items()}
TH3 = {'T': 34, 'R': 34, 'BR': 70, 'B': 50, 'BL': 70, 'L': 34}
OUT3 = {k: IN3[k] + TH3[k] for k in IN3}
ORDER3 = [('T', 'o'), ('R', 'g'), ('BR', 'b1'), ('B', 'c'), ('BL', 'b3'), ('L', 'f')]
# 4F 스윗박스: 3F 중앙 아래 띠(두께 22), 양 끝은 3F 대각선 바깥 변의 연장선
SW_IN, SW_OUT = OUT3['B'] + GAP, OUT3['B'] + GAP + 22
# 5F SKY: 아래쪽 세 변. 대각선은 3F 바로 바깥, 아래는 4F 바로 바깥. 두께 48 · 40
IN5 = {'BL': OUT3['BL'] + GAP, 'B': SW_OUT + GAP, 'BR': OUT3['BR'] + GAP}
OUT5 = {'BL': IN5['BL'] + 48, 'B': IN5['B'] + 40, 'BR': IN5['BR'] + 48}
ORDER5 = [('BL', 's3'), ('B', 'sc'), ('BR', 's1')]


def line(k, v):
    return (*N[k], v)                      # a x + b y = c


def inter(l1, l2):
    a1, b1, c1 = l1; a2, b2, c2 = l2; d = a1 * b2 - a2 * b1
    return ((c1 * b2 - c2 * b1) / d, (a1 * c2 - a2 * c1) / d)


def through(p, q):
    a, b = q[1] - p[1], p[0] - q[0]; L = math.hypot(a, b)
    return (a / L, b / L, (a * p[0] + b * p[1]) / L)


def shift_toward(l, pt, d):
    """선 l 을 점 pt 쪽으로 d 만큼 평행 이동."""
    a, b, c = l; s = 1 if a * pt[0] + b * pt[1] > c else -1
    return (a, b, c + s * d)


def ring(order, IN, OUT, end_cuts=None):
    """변 순서대로 사다리꼴 조각을 만든다. end_cuts: 열린 링의 처음·끝 경계선."""
    keys = [k for k, _ in order]; cuts = {}
    closed = end_cuts is None
    for i in range(len(keys) if closed else len(keys) - 1):
        a, b = keys[i], keys[(i + 1) % len(keys)]
        cuts[(a, b)] = through(inter(line(a, IN[a]), line(b, IN[b])), inter(line(a, OUT[a]), line(b, OUT[b])))
    out = {}
    for i, (k, zid) in enumerate(order):
        li, lo = line(k, IN[k]), line(k, OUT[k])
        prev = cuts[(keys[i - 1], k)] if (closed or i > 0) else end_cuts[0]
        nxt = cuts[(k, keys[(i + 1) % len(keys)])] if (closed or i < len(keys) - 1) else end_cuts[1]
        # 조각 안쪽 기준점: 두 경계선과 안쪽 변의 교점 가운데쯤
        mid_in = [(x + y) / 2 for x, y in zip(inter(li, prev), inter(li, nxt))]
        mid = [(m + o) / 2 for m, o in zip(mid_in, [(x + y) / 2 for x, y in zip(inter(lo, prev), inter(lo, nxt))])]
        p2, n2 = shift_toward(prev, mid, GAP / 2), shift_toward(nxt, mid, GAP / 2)
        out[zid] = [inter(lo, p2), inter(lo, n2), inter(li, n2), inter(li, p2)]
    return out, cuts


def build():
    Z3, cut3 = ring(ORDER3, IN3, OUT3)
    # 5F SKY 양 끝: 3F 링의 (오른쪽|오른쪽아래) · (왼쪽아래|왼쪽) 경계선 연장
    Z5, _ = ring(ORDER5, IN5, OUT5, end_cuts=(cut3[('BL', 'L')], cut3[('R', 'BR')]))
    # 4F 스윗박스: 아래 띠, 양 끝은 3F 대각선 바깥 변(5F SKY 와 6 간격)
    l_in, l_out = line('B', SW_IN), line('B', SW_OUT)
    bl, br = line('BL', OUT3['BL']), line('BR', OUT3['BR'])
    sw = [inter(l_in, bl), inter(l_in, br), inter(l_out, br), inter(l_out, bl)]
    zones = {**Z3, **Z5, 'sw': sw}
    return zones, cut3


def shell_of(cut3):
    """외곽 쉘(시계 방향): 3F 위·오른쪽·왼쪽 바깥 변 + 5F SKY 세 바깥 변을 잇고, 사이는 3F 링 경계선 연장."""
    T, R, L = line('T', OUT3['T']), line('R', OUT3['R']), line('L', OUT3['L'])
    BR, B, BL = line('BR', OUT5['BR']), line('B', OUT5['B']), line('BL', OUT5['BL'])
    cRB, cBL = cut3[('R', 'BR')], cut3[('BL', 'L')]
    return [inter(T, L), inter(T, R), inter(R, cRB), inter(BR, cRB), inter(BR, B), inter(B, BL), inter(BL, cBL), inter(L, cBL)]


def offset_poly(P, d):
    """시계 방향(화면 좌표) 다각형의 각 변을 바깥으로 d 띄운 다각형. 진행 방향 (ux,uy) 의 바깥 법선 = (uy, −ux)."""
    n = len(P); lines = []
    for i in range(n):
        p, q = P[i], P[(i + 1) % n]
        ux, uy = q[0] - p[0], q[1] - p[1]; L = math.hypot(ux, uy); nx, ny = uy / L, -ux / L
        lines.append((nx, ny, nx * p[0] + ny * p[1] + d))
    return [inter(lines[i - 1], lines[i]) for i in range(n)]


def tab(p, q, t, half, th=30, k=4):
    """쉘 변 p→q 위 비율 t 지점에 바깥으로 붙인 탭(두께 th, 바깥 모서리만 k 깎음)."""
    ux, uy = q[0] - p[0], q[1] - p[1]; L = math.hypot(ux, uy); ux, uy = ux / L, uy / L
    m = (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
    nx, ny = uy, -ux                       # 시계 방향 다각형에서 진행 방향 왼쪽(화면) = 바깥
    P = lambda a, b: (m[0] + ux * a + nx * b, m[1] + uy * a + ny * b)
    poly = [P(-half, 0), P(-half, th - k), P(-half + k, th), P(half - k, th), P(half, th - k), P(half, 0)]
    ang = math.degrees(math.atan2(uy, ux))
    if ang >= 90: ang -= 180            # 세로 글자는 다른 구역처럼 아래→위(-90)로 읽히게
    if ang < -90: ang += 180
    return poly, P(0, th / 2), round(ang)


def n1(v):
    return f'{round(v, 1):g}'


def pts(P):
    return ' '.join(f'{n1(x)},{n1(y)}' for x, y in P)


def centroid(P):
    return (sum(x for x, _ in P) / len(P), sum(y for _, y in P) / len(P))


def convex(P):
    s = None
    for i in range(len(P)):
        a, b, c = P[i - 1], P[i], P[(i + 1) % len(P)]
        cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
        if abs(cr) < 1e-6: continue
        if s is None: s = cr > 0
        elif (cr > 0) != s: return False
    return True


def seg_dist(p, a, b):
    ax, ay = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((p[0] - a[0]) * ax + (p[1] - a[1]) * ay) / (ax * ax + ay * ay)))
    return math.hypot(p[0] - a[0] - ax * t, p[1] - a[1] - ay * t)


def poly_gap(P, Q):
    """두 볼록 다각형이 겹치지 않을 때 최소 거리(꼭짓점↔변). 겹치면 0."""
    def inside(p, R):
        s = None
        for i in range(len(R)):
            a, b = R[i], R[(i + 1) % len(R)]
            cr = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
            if s is None: s = cr > 0
            elif (cr > 0) != s: return False
        return True
    if any(inside(p, Q) for p in P) or any(inside(q, P) for q in Q): return 0
    return min(min(seg_dist(p, Q[i], Q[(i + 1) % len(Q)]) for i in range(len(Q)) for p in P),
               min(seg_dist(q, P[i], P[(i + 1) % len(P)]) for i in range(len(P)) for q in Q))


# 구역 글자: (가로 글자 줄, 회전 글자(각도), 글자 크기)
LABEL = {'o': ('2F 외야', None), 'g': ('3F 잔디·캠핑', -90), 'b1': ('3F 1루', None), 'c': ('3F 중앙', None),
         'b3': ('3F 3루', None), 'f': ('2F 푸드스트리트', -90), 'sw': ('4F 스윗박스', None),
         's1': ('5F SKY 1루', -45), 'sc': ('5F SKY 중앙', None), 's3': ('5F SKY 3루', 45)}
FS = {'sw': 10}
ZONE_ORDER = ['o', 'g', 'b1', 'b3', 'f', 'sw', 's1', 'c', 'sc', 's3']   # data.js 기존 순서(칩 순서는 PARK.zones 가 정함)


def main():
    zones, cut3 = build()
    sh = offset_poly(shell_of(cut3), 8)
    # 외부 탭 위치: 쉘의 왼쪽 변(위→아래 순서상 마지막 변) · 왼쪽 아래 대각선 변 · 아래 변
    E = len(sh)
    edges = [(sh[i], sh[(i + 1) % E]) for i in range(E)]
    def edge_with(nx, ny):
        def score(e):
            (p, q) = e; ux, uy = q[0] - p[0], q[1] - p[1]; L = math.hypot(ux, uy)
            return -((uy / L) * nx + (-ux / L) * ny) + (0 if L > 60 else 9)
        return min(edges, key=score)
    e1, e1c, e1a = tab(*edge_with(-1, 0), 0.42, 58)
    e3, e3c, e3a = tab(*edge_with(-1 / R2, 1 / R2), 0.5, 50)
    e2, e2c, e2a = tab(*edge_with(0, 1), 0.5, 52)

    # 검사: 모든 구역 볼록 · 서로 6 이상 떨어짐 · 홈 마커(반지름 13)가 경기장 안
    allz = {**zones, 'e1': e1, 'e3': e3, 'e2': e2}
    bad = [z for z, P in allz.items() if not convex(P)]
    gaps = sorted((poly_gap(allz[a], allz[b]), a, b) for i, a in enumerate(allz) for b in list(allz)[i + 1:])
    print('볼록 아님:', bad or '없음', file=sys.stderr)
    print('가장 가까운 구역 쌍:', [(round(d, 1), a, b) for d, a, b in gaps[:4]], file=sys.stderr)
    hx, hy = HOME
    print('홈 마커 아래 끝', hy - 1 + 13, '/ 경기장 아래 변', max(y for _, y in FIELD), file=sys.stderr)
    allp = [p for P in allz.values() for p in P] + sh
    print('범위 x', n1(min(p[0] for p in allp)), n1(max(p[0] for p in allp)), 'y', n1(min(p[1] for p in allp)),
          n1(max(p[1] for p in allp)), file=sys.stderr)

    here = os.path.dirname(os.path.abspath(__file__))
    deco = subprocess.run([sys.executable, '-I', os.path.join(here, 'field.py'), '--park', 'daegu'],
                          capture_output=True, text=True, check=True).stdout.rstrip('\n')
    out = []
    for z in ZONE_ORDER:
        P = zones[z]; c = centroid(P); text, ang = LABEL[z]
        cls = 'w' if z == 'sw' else ''
        opt = f",{{fs:{FS[z]}}}" if z in FS else ''
        if ang is None:
            out.append(f"['{z}','{cls}','{pts(P)}',[[{n1(c[0])},{n1(c[1] + 4)},'{text}']]{',null' if opt else ''}{opt}]")
        else:
            out.append(f"['{z}','{cls}','{pts(P)}',[],[{n1(c[0])},{n1(c[1])},'{text}'{'' if ang == -45 else f',{ang}'}]{opt}]")
    def badge(z, cls, P, c, a, text):
        if a == 0: return f"['{z}','{cls}','{pts(P)}',[[{n1(c[0])},{n1(c[1] + 4)},'{text}']]]"
        return f"['{z}','{cls}','{pts(P)}',[],[{n1(c[0])},{n1(c[1])},'{text}'{'' if a == -45 else f',{a}'}]]"
    badges = [badge('e1', 'p', e1, e1c, e1a, '1F 외부(외야)'), badge('e3', 'p', e3, e3c, e3a, '1F 외부(3루)'),
              badge('e2', 'gr', e2, e2c, e2a, '2F 외부(중앙)')]
    g3 = zones['g']; s3 = zones['s3']
    gates = [(12, 60, 'Gate 2 외야', None),
             (max(p[0] for p in g3) + 14, centroid(g3)[1] + 4, '◀ Gate 1 1루', None),
             (e3c[0] + 10, max(p[1] for p in e3) + 18, '▲ Gate 21 3루', 'text-anchor:middle')]
    gs = ','.join(f"[{n1(x)},{n1(y)},'{t}'" + (f",'{st}'" if st else '') + ']' for x, y, t, st in gates)
    print('\n'.join([
        f"map:{{viewBox:'0 0 {VIEW[0]} {VIEW[1]}',label:'대구 삼성라이온즈파크 13구역 지도',",
        "/* 지도 좌표: tools/daegu_map.py 가 만든다 — 홈 아래 가운데(중심축 x=300) 좌우 대칭, 모든 구역은 단순 사다리꼴 */",
        f"shell:'{pts(sh)}',",
        f"field:'{pts(FIELD)}',",
        f"/* 경기장 그림: tools/field.py --park daegu (홈 {HOME[0]},{HOME[1]} · 중견수 방향 위 · 베이스 간 {BASE}) */",
        'fieldDeco:`' + deco + '`,',
        '/* 경기장 구역: 3F 링 6조각(외야·잔디·1루·중앙·3루·푸드스트리트) · 4F 스윗박스(홈 뒤 띠) · 5F SKY 3조각. 사이 6 */',
        'zones:[' + ',\n'.join(out) + '],',
        '/* 외부 구역: 외곽 쉘 변에 바로 붙인 탭(왼쪽 변 · 왼쪽 아래 대각선 변 · 아래 변) — 확대 버튼(오른쪽 위)과 겹치지 않게 */',
        'badges:[' + ',\n'.join(badges) + '],',
        f'gates:[{gs}]}}']))


if __name__ == '__main__':
    main()
