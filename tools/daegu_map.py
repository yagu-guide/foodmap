#!/usr/bin/env python3
"""대구 삼성라이온즈파크 지도 도형 생성기 → daegu/data.js 의 PARK.map 값을 출력한다.

먹거리 지도용 단순화 배치. 외야·파울라인 바깥 프레임(사각 틀, 위 모서리는 크게 · 아래 모서리는 작게 깎음)을 기준으로,
홈은 넓고 평평한 아래 변 가운데에 둔다(홈 쪽이 뾰족하게 빠지지 않게). 1루 오른쪽 · 3루 왼쪽 · 외야 위.

  위 띠        o  2F 외야
  왼쪽 세로    f  2F 푸드스트리트(위) · b3 3F 3루(아래) · s3 5F SKY 3루(바깥)   ← 오른쪽과 같은 폭·같은 높이
  오른쪽 세로  g  3F 잔디·캠핑(위)    · b1 3F 1루(아래) · s1 5F SKY 1루(바깥)
  아래 띠      c  3F 중앙 → sw 4F 스윗박스 → sc 5F SKY 중앙 (가로로 넓은 직사각형 세 줄)
  외부 탭      e1 1F 외부(외야): 왼쪽 위 변(5F SKY 3루와 같은 세로줄) · e3 1F 외부(3루) · e2 2F 외부(중앙): 아래 변
모든 구역은 직사각형(일부 바깥 모서리만 깎은 볼록 다각형)이고 이웃 사이는 6. 오른쪽 위(확대 버튼 자리)는 비운다.

  python3 tools/daegu_map.py      # data.js 에 붙여 넣을 값 출력(검사 결과는 stderr)
"""
import math, os, subprocess, sys

VIEW = (600, 580)
G = 6
HOME, BASE = (300, 380), 70
FIELD = [(180, 400), (420, 400), (450, 370), (450, 170), (400, 120), (200, 120), (150, 170), (150, 370)]

# 세로줄(x): 바깥 SKY 60~94 · 안쪽 100~140 | 경기장 150~450 | 안쪽 460~500 · 바깥 SKY 506~540
XO_L, XI_L, XI_R, XO_R = (60, 94), (100, 140), (460, 500), (506, 540)
# 가로줄(y): 2F 외야 72~106 · 위 세로 112~236 · 아래 세로 242~448 · 3F 중앙 414~448 · 4F 454~474 · 5F 중앙 480~516
Y_O, Y_UP, Y_LOW = (72, 106), (112, 236), (242, 448)
Y_C, Y_SW, Y_SC = (414, 448), (454, 474), (480, 516)
K = 10                                      # 바깥 아래 모서리 깎기


def rect(x, y):
    return [(x[0], y[0]), (x[1], y[0]), (x[1], y[1]), (x[0], y[1])]


ZONES = {
    'o':  rect((XI_L[0], XI_R[1]), Y_O),
    'f':  rect(XI_L, Y_UP),
    'g':  rect(XI_R, Y_UP),
    'b3': rect(XI_L, Y_LOW),
    'b1': rect(XI_R, Y_LOW),
    'c':  rect((XI_L[1] + G, XI_R[0] - G), Y_C),
    'sw': rect((XI_L[0], XI_R[1]), Y_SW),
    'sc': rect((XI_L[0], XI_R[1]), Y_SC),
    's3': [(XO_L[0], Y_LOW[0]), (XO_L[1], Y_LOW[0]), (XO_L[1], Y_SC[1]), (XO_L[0] + K, Y_SC[1]), (XO_L[0], Y_SC[1] - K)],
    's1': [(XO_R[0], Y_LOW[0]), (XO_R[1], Y_LOW[0]), (XO_R[1], Y_SC[1] - K), (XO_R[1] - K, Y_SC[1]), (XO_R[0], Y_SC[1])],
}
# 외곽 쉘: 구역 바깥에서 8
SH = 8
SHELL = [(XI_L[0] - SH, Y_O[0] - SH), (XI_R[1] + SH, Y_O[0] - SH), (XI_R[1] + SH, Y_LOW[0] - SH),
         (XO_R[1] + SH, Y_LOW[0] - SH), (XO_R[1] + SH, Y_SC[1] + SH - K), (XO_R[1] + SH - K, Y_SC[1] + SH),
         (XO_L[0] - SH + K, Y_SC[1] + SH), (XO_L[0] - SH, Y_SC[1] + SH - K), (XO_L[0] - SH, Y_LOW[0] - SH),
         (XI_L[0] - SH, Y_LOW[0] - SH)]
# 외부 탭: 쉘 변에 바로 붙임(바깥 모서리만 4 깎음)
k = 4
X_SH_L, Y_SH_B = XI_L[0] - SH, Y_SC[1] + SH
TH = Y_SH_B + 28
BADGES = {
    'e1': [(X_SH_L, 118), (X_SH_L, 230), (XO_L[0] + k, 230), (XO_L[0], 230 - k), (XO_L[0], 118 + k), (XO_L[0] + k, 118)],
    'e3': [(110, Y_SH_B), (240, Y_SH_B), (240, TH - k), (240 - k, TH), (110 + k, TH), (110, TH - k)],
    'e2': [(250, Y_SH_B), (350, Y_SH_B), (350, TH - k), (350 - k, TH), (250 + k, TH), (250, TH - k)],
}

LABEL = {  # 가로 글자 or (글자, 각도)
    'o': '2F 외야', 'c': '3F 중앙', 'sw': '4F 스윗박스', 'sc': '5F SKY 중앙',
    'f': ('2F 푸드스트리트', -90), 'g': ('3F 잔디·캠핑', -90), 'b3': ('3F 3루', -90), 'b1': ('3F 1루', -90),
    's3': ('5F SKY 3루', -90), 's1': ('5F SKY 1루', -90),
    'e1': ('1F 외부(외야)', -90), 'e3': '1F 외부(3루)', 'e2': '2F 외부(중앙)',
}
FS = {'sw': 10}
ZONE_ORDER = ['o', 'g', 'b1', 'b3', 'f', 'sw', 's1', 'c', 'sc', 's3']
GATES = [(XI_L[0] - SH, 52, 'Gate 2 외야', None),
         (XI_R[1] + SH + 6, 178, '◀ Gate 1 1루', None),
         (175, TH + 18, '▲ Gate 21 3루', 'text-anchor:middle')]


def n1(v):
    return f'{round(v, 1):g}'


def pts(P):
    return ' '.join(f'{n1(x)},{n1(y)}' for x, y in P)


def center(P):
    xs, ys = [p[0] for p in P], [p[1] for p in P]
    return ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)


def gap(P, Q):
    """두 볼록 다각형 사이 거리(겹치면 0) — 꼭짓점↔변 최소 거리와 내부 포함 검사."""
    def inside(p, R):
        s = None
        for i in range(len(R)):
            a, b = R[i], R[(i + 1) % len(R)]
            cr = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
            if abs(cr) < 1e-9: continue
            if s is None: s = cr > 0
            elif (cr > 0) != s: return False
        return True
    def sd(p, a, b):
        ax, ay = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((p[0] - a[0]) * ax + (p[1] - a[1]) * ay) / (ax * ax + ay * ay)))
        return math.hypot(p[0] - a[0] - ax * t, p[1] - a[1] - ay * t)
    if any(inside(p, Q) for p in P) or any(inside(q, P) for q in Q): return 0
    return min(min(sd(p, Q[i], Q[(i + 1) % len(Q)]) for i in range(len(Q)) for p in P),
               min(sd(q, P[i], P[(i + 1) % len(P)]) for i in range(len(P)) for q in Q))


def entry(z, cls, P, opt=None):
    lab = LABEL[z]; c = center(P)
    tail = f",null,{opt}" if opt else ''
    if isinstance(lab, str):
        return f"['{z}','{cls}','{pts(P)}',[[{n1(c[0])},{n1(c[1] + 4)},'{lab}']]{tail}]"
    return f"['{z}','{cls}','{pts(P)}',[],[{n1(c[0])},{n1(c[1])},'{lab[0]}',{lab[1]}]" + (f",{opt}" if opt else '') + ']'


def main():
    allz = {**ZONES, **BADGES}
    pairs = sorted((gap(allz[a], allz[b]), a, b) for i, a in enumerate(allz) for b in list(allz)[i + 1:])
    print('겹침:', [(a, b) for d, a, b in pairs if d == 0] or '없음', '· 가장 가까운 쌍:',
          [(round(d, 1), a, b) for d, a, b in pairs[:3]], file=sys.stderr)
    print('홈 마커 아래 끝', HOME[1] + 12, '/ 경기장 아래 변', max(y for _, y in FIELD), file=sys.stderr)
    here = os.path.dirname(os.path.abspath(__file__))
    deco = subprocess.run([sys.executable, '-I', os.path.join(here, 'field.py'), '--park', 'daegu'],
                          capture_output=True, text=True, check=True).stdout.rstrip('\n')
    zones = [entry(z, 'w' if z == 'sw' else '', ZONES[z], '{fs:%d}' % FS[z] if z in FS else None) for z in ZONE_ORDER]
    badges = [entry('e1', 'p', BADGES['e1']), entry('e3', 'p', BADGES['e3']), entry('e2', 'gr', BADGES['e2'])]
    gs = ','.join(f"[{n1(x)},{n1(y)},'{t}'" + (f",'{st}'" if st else '') + ']' for x, y, t, st in GATES)
    print('\n'.join([
        f"map:{{viewBox:'0 0 {VIEW[0]} {VIEW[1]}',label:'대구 삼성라이온즈파크 13구역 지도',",
        "/* 지도 좌표: tools/daegu_map.py 가 만든다 — 외야·파울라인 바깥 프레임 기준, 홈은 넓은 아래 변 가운데 */",
        f"shell:'{pts(SHELL)}',",
        f"field:'{pts(FIELD)}',",
        f"/* 경기장 그림: tools/field.py --park daegu (홈 {HOME[0]},{HOME[1]} · 중견수 방향 위 · 베이스 간 {BASE}) */",
        'fieldDeco:`' + deco + '`,',
        '/* 경기장 구역: 위 띠(2F 외야) · 좌우 세로줄(푸드스트리트/3F 3루/5F SKY 3루 ↔ 잔디·캠핑/3F 1루/5F SKY 1루) ·',
        '   아래 띠 세 줄(3F 중앙 → 4F 스윗박스 → 5F SKY 중앙). 모두 직사각형, 사이 6 */',
        'zones:[' + ',\n'.join(zones) + '],',
        '/* 외부 구역: 외곽 쉘 변에 바로 붙인 탭(왼쪽 위 변 · 아래 변 두 곳) — 확대 버튼(오른쪽 위)과 겹치지 않게 */',
        'badges:[' + ',\n'.join(badges) + '],',
        f'gates:[{gs}]}}']))


if __name__ == '__main__':
    main()
