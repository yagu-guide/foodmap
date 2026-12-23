#!/usr/bin/env python3
"""대구 삼성라이온즈파크 지도 도형 생성기 → daegu/data.js 의 PARK.map 값을 출력한다.

참고 도면: assets/daegu-seating.svg (구단 좌석배치도). 좌석 번호·세부 글자는 쓰지 않고 방향과 비율만 따른다.
  · 홈은 오른쪽 아래, 1루 파울 라인은 경기장 오른쪽 변, 3루 파울 라인은 아래 변, 외야는 위·왼쪽(중견수 방향 왼쪽 위).
  · 1루 쪽·3루 쪽 내야석은 외야석보다 훨씬 두껍다(도면 비율 약 3:1).

구조: 경기장 둘레를 감싸는 팔각 링 3겹. 같은 링 안의 구역은 시계 방향으로 이어지고, 링·구역 사이는 6 띄운다.
  3F 링(경기장 바로 바깥): o 2F 외야(위·왼쪽·왼쪽 위 모서리) → g 3F 잔디·캠핑(오른쪽 위 모서리) → b1 3F 1루(오른쪽)
                         → c 3F 중앙(홈 뒤 모서리) → b3 3F 3루(아래) → f 2F 푸드스트리트(왼쪽 아래 모서리)
      ※ o·f 는 2층이지만 도면에서 같은 둘레에 있어 이 링에 둔다.
  4F 링: sw 4F 스윗박스(오른쪽 → 홈 뒤 → 아래 → 왼쪽 아래)
  5F 링: s1 5F SKY 1루(오른쪽) → sc 5F SKY 중앙(홈 뒤 모서리) → s3 5F SKY 3루(아래 → 왼쪽 아래)
  외부 탭: 외곽 쉘 변에 바로 붙인 모듈 — e1 위 변(Gate 2 쪽) · e2 홈 뒤 대각선 변 · e3 아래 변(Gate 21 쪽)
구역 모양은 아래 좌표(이동 전)로 정하고, 마지막에 DX 만큼 오른쪽으로 옮긴다.

  python3 tools/daegu_map.py                 # data.js 에 붙여 넣을 값 출력
"""
import math, os, subprocess, sys

DX = 16
VIEW = (650, 560)
S2 = math.sqrt(2)

# 경기장(필드): 위 85.5 · 오른쪽 351.7 · 아래 321.6 · 왼쪽 114.6, 왼쪽 위 모서리 깎임, 홈 뒤 둥근 부분
FIELD = [(174.4, 85.5), (351.7, 85.5), (351.7, 310.1), (356.4, 313.2), (358.5, 318.4), (357.4, 324.2), (353.3, 327.8),
         (347, 328.8), (341.8, 325.7), (339.8, 321.6), (114.6, 321.6), (114.6, 145.8)]
HOME, BASE = (347, 316.9), 60.8

# 3F 링: 안쪽 변(위 77.5 · 왼쪽 106.6 은 경기장에서 8, 오른쪽 363.7 · 아래 333.6 은 홈 뒤 둥근 부분을 피해 12)
#        바깥 변(위 45 · 왼쪽 70 → 외야석 두께 약 33~37, 오른쪽 460 · 아래 430 → 내야석 두께 약 96)
#        모서리: 왼쪽 위 바깥 x+y=197 · 안쪽 x+y=249.1, 오른쪽 위 바깥 x−y=325, 홈 뒤 바깥 x+y=810, 왼쪽 아래 바깥 y−x=280
IT, IL, IR, IB = 77.5, 106.6, 363.7, 333.6
OT, OL, OR, OB = 45, 70, 460, 430
ZONES = [
    ('o',  [(152, OT), (336, OT), (336, IT), (171.6, IT), (IL, 142.5), (IL, 300), (OL, 300), (OL, 127)],
     [(250, 66, '2F 외야')], None, None),
    ('g',  [(342, OT), (370, OT), (OR, 135), (OR, 170), (IR, 170), (IR, IT), (342, IT)],
     [(392, 116, '3F 잔디·캠핑')], None, None),
    ('b1', [(IR, 176), (OR, 176), (OR, 300), (IR, 300)], [(412, 242, '3F 1루')], None, None),
    ('c',  [(IR, 306), (OR, 306), (OR, 350), (380, OB), (300, OB), (300, IB), (IR, IB)], [(372, 390, '3F 중앙')], None, None),
    ('b3', [(156, IB), (294, IB), (294, OB), (156, OB)], [(225, 386, '3F 3루')], None, None),
    ('f',  [(OL, 306), (IL, 306), (IL, IB), (150, IB), (150, OB), (OL, 350)],
     [(122, 366, '2F 푸드'), (122, 379, '스트리트')], None, {'fs': 10}),
    # 4F 링: 오른쪽 466~486 · 아래 436~456 · 홈 뒤 x+y 818.5~846.8 · 왼쪽 아래 y−x 288.5~316.8, 끝은 x+y=400 으로 자름
    ('sw', [(466, 290), (486, 290), (486, 360.8), (390.8, 456), (139.2, 456), (41.6, 358.4), (55.8, 344.3),
            (147.5, 436), (382.5, 436), (466, 352.5)], [(270, 450, '4F 스윗박스')], None, {'fs': 10}),
    # 5F 링: 오른쪽 492~540 · 아래 462~510 · 홈 뒤 x+y 855.3~923.2 · 왼쪽 아래 y−x 325.3~393.2, 끝은 x+y=400
    ('s1', [(492, 165), (540, 165), (540, 360), (492, 360)], [(516, 262, '5F SKY'), (516, 276, '1루')], None, None),
    ('sc', [(489.3, 366), (540, 366), (540, 383.2), (420, 503.2), (420, 435.3)], [], (472, 418, '5F SKY 중앙'), None),
    ('s3', [(414, 462), (414, 510), (116.8, 510), (3.4, 396.6), (37.4, 362.7), (136.7, 462)],
     [(268, 490, '5F SKY 3루')], None, None),
]
# 외곽 쉘: 모든 구역 바깥 변에서 8 바깥
SHELL = [(148.7, 37), (373.3, 37), (468, 131.7), (468, 157), (548, 157), (548, 386.5), (416.5, 518), (113.5, 518),
         (-7.9, 396.6), (62, 326.7), (62, 123.7)]

# 외부 탭: 쉘 변에 바로 붙인 모듈(바깥 모서리만 살짝 깎음). 두께 30
def tab_on_chamfer(mid, half=52, t=30, k=4):
    """홈 뒤 대각선 변(바깥 방향 (1,1)/√2)에 붙인 탭."""
    ux, uy = 1 / S2, -1 / S2; nx, ny = 1 / S2, 1 / S2
    p = lambda a, b: (mid[0] + ux * a + nx * b, mid[1] + uy * a + ny * b)
    return [p(-half, 0), p(-half, t - k), p(-half + k, t), p(half - k, t), p(half, t - k), p(half, 0)]


E2_MID = (482.25, 452.25)                      # 쉘 홈 뒤 변 x+y=934.5 의 가운데
BADGES = [
    ('e1', 'p', [(160, 37), (160, 11), (164, 7), (266, 7), (270, 11), (270, 37)], [(215, 26, '1F 외부(외야)')], None),
    ('e3', 'p', [(150, 518), (150, 544), (154, 548), (250, 548), (254, 544), (254, 518)], [(202, 537, '1F 외부(3루)')], None),
    ('e2', 'gr', tab_on_chamfer(E2_MID), [], (E2_MID[0] + 15 / S2, E2_MID[1] + 15 / S2, '2F 외부(중앙)')),
]
GATES = [(8, 28, 'Gate 2 외야', None), (556, 292, '◀ Gate 1 1루', None), (330, 540, '▲ Gate 21 3루', 'text-anchor:middle')]


def n(v):
    return f'{round(v, 1):g}'


def pts(P):
    return ' '.join(f'{n(x + DX)},{n(y)}' for x, y in P)


def labels(L):
    return '[' + ','.join(f"[{n(x + DX)},{n(y)},'{t}']" for x, y, t in L) + ']'


def entry(zid, cls, poly, lab, rot, opt):
    rr = f"[{n(rot[0] + DX)},{n(rot[1])},'{rot[2]}']" if rot else None
    o = '{' + ','.join(f'{k}:{v}' for k, v in opt.items()) + '}' if opt else None
    tail = (f',{rr or "null"}' if rr or o else '') + (f',{o}' if o else '')
    return f"['{zid}','{cls}','{pts(poly)}',{labels(lab)}{tail}]"


def main():
    field = pts(FIELD); home = (HOME[0] + DX, HOME[1])
    here = os.path.dirname(os.path.abspath(__file__))
    deco = subprocess.run([sys.executable, '-I', os.path.join(here, 'field.py'), '--park', 'daegu'],
                          capture_output=True, text=True, check=True).stdout.rstrip('\n')
    zones = [entry(z, 'w' if z == 'sw' else '', p, l, r, o) for z, p, l, r, o in ZONES]
    badges = [entry(z, c, p, l, r, None) for z, c, p, l, r in BADGES]
    gates = ','.join(f"[{n(x + DX)},{n(y)},'{t}'" + (f",'{st}'" if st else '') + ']' for x, y, t, st in GATES)
    print('\n'.join([
        f"map:{{viewBox:'0 0 {VIEW[0]} {VIEW[1]}',label:'대구 삼성라이온즈파크 13구역 지도',",
        "/* 외곽 쉘·구역 좌표: tools/daegu_map.py 가 구단 좌석배치도(assets/daegu-seating.svg) 방향·비율대로 만든다 */",
        f"shell:'{pts(SHELL)}',",
        f"field:'{field}',",
        f"/* 경기장 그림: tools/field.py --park daegu (홈 {n(home[0])},{n(home[1])} · 중견수 방향 왼쪽 위 · 베이스 간 {n(BASE)}) */",
        'fieldDeco:`' + deco + '`,',
        '/* 경기장 구역: 팔각 링 3겹(3F → 4F 스윗박스 → 5F SKY). 같은 링의 구역은 시계 방향으로 잇고 사이는 6 띄운다 */',
        'zones:[' + ',\n'.join(zones) + '],',
        '/* 외부 구역: 외곽 쉘 변에 바로 붙인 탭(위 변 · 홈 뒤 대각선 변 · 아래 변) */',
        'badges:[' + ',\n'.join(badges) + '],',
        f'gates:[{gates}]}}']))
    print(f"# field.py daegu 프리셋: field='{field}' home=({n(home[0])}, {n(home[1])})", file=sys.stderr)


if __name__ == '__main__':
    main()
