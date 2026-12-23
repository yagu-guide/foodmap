#!/usr/bin/env python3
"""경기장 그림(PARK.map.fieldDeco) SVG 조각 생성기.

경기장 외곽(field) 안쪽에 워닝 트랙과 내야(흙·잔디·베이스·박스·파울 라인)를 그린다.
내야는 홈을 원점, 중견수 방향을 -y로 그린 뒤 --rotate 만큼 돌려 --home 위치에 놓는다.
출력은 data.js 의 fieldDeco:`…` 안에 그대로 붙여 넣는다(app.js가 field 다각형으로 잘라 낸다).

  python3 tools/field.py                    # 대구 (기본값)
  python3 tools/field.py --park gocheok     # 고척 프리셋
  python3 tools/field.py --home 300,452 --rotate 0 --base 78 --field "x,y x,y …"

참고: 실제 구장 배치도 · 내야 확대 이미지(홈 중심 4분의 1 원 흙, 1·3루 베이스는 파울 라인 안쪽).
"""
import argparse, math

PRESETS = {
    # 대구 삼성라이온즈파크: 좌석배치도 경기장, 홈 오른쪽 아래, 중견수 방향 왼쪽 위
    # (tools/daegu_map.py 가 구단 좌석배치도 assets/daegu-seating.svg 기준으로 만든 값과 같아야 함)
    'daegu': dict(field='190.4,85.5 367.7,85.5 367.7,310.1 372.4,313.2 374.5,318.4 373.4,324.2 369.3,327.8 363,328.8 357.8,325.7 355.8,321.6 130.6,321.6 130.6,145.8',
                  home=(363, 316.9), rotate=-45, base=60.8),
    # 고척스카이돔: 홈 아래 가운데, 중견수 방향 위 (gocheok/data.js map.field 와 같아야 함)
    'gocheok': dict(field=None, home=(300, 435), rotate=0, base=78),
}
DIRT = '#d4a373'
GRASS = '#9ccb9a'
r2 = math.sqrt(2)


def f(v):
    return f"{v:.1f}".rstrip('0').rstrip('.')


def build(field, home, rotate, base, bin_=8):
    B = base
    DR = round(B * 1.58)      # 내야 흙: 홈 중심 4분의 1 원 반지름 (파울 라인에서 곧게 끝남)
    m = -round(B * 0.672)     # 마운드 (60.5ft / 90ft)
    q = DR / r2
    p1 = (B / r2, -B / r2); p2 = (0, -B * r2); p3 = (-B / r2, -B / r2)
    b1 = (p1[0] - bin_, p1[1]); b3 = (p3[0] + bin_, p3[1])   # 1·3루 베이스: 파울 라인 안쪽으로 bin_ 만큼

    def base_sq(p):
        return (f'<rect x="{f(p[0]-3.2)}" y="{f(p[1]-3.2)}" width="6.4" height="6.4" '
                f'transform="rotate(45 {f(p[0])} {f(p[1])})"/>')

    def coach(t, d, s):  # 파울 라인 바깥 코치 박스: 라인 반대쪽(바깥)이 열린 네모
        cx = s * (t + d) / r2; cy = (-t + d) / r2
        pts = "2.5,-6 -2.5,-6 -2.5,6 2.5,6" if s > 0 else "-2.5,-6 2.5,-6 2.5,6 -2.5,6"
        return f'<polyline points="{pts}" transform="translate({f(cx)} {f(cy)}) rotate({45*s})"/>'

    fair = f'M0 0L{f(q)} {f(-q)}A{DR} {DR} 0 0 0 {f(-q)} {f(-q)}Z'
    rot = f' rotate({rotate})' if rotate else ''
    o = [f'<polygon points="{field}" fill="none" stroke="{DIRT}" stroke-width="14"/>',   # 워닝 트랙(경기장 테두리 안쪽 7px)
         f'<g transform="translate({home[0]} {home[1]}){rot}">',
         f'<clipPath id="infc"><path d="{fair}"/></clipPath>',
         f'<path d="{fair}" fill="{DIRT}"/>',
         f'<polygon points="0,0 {f(p1[0])},{f(p1[1])} 0,{f(p2[1])} {f(p3[0])},{f(p3[1])}" fill="{GRASS}" stroke="#fff" stroke-opacity=".55" stroke-width="1"/>',
         f'<g fill="{DIRT}" clip-path="url(#infc)"><circle cx="{f(b1[0])}" cy="{f(b1[1])}" r="10"/><circle cx="0" cy="{f(p2[1])}" r="9"/><circle cx="{f(b3[0])}" cy="{f(b3[1])}" r="10"/></g>',
         f'<circle cx="0" cy="{m}" r="7" fill="{DIRT}"/><circle cx="0" cy="-1" r="13" fill="{DIRT}"/>',
         '<path d="M0 0L240 -240M0 0L-240 -240" stroke="#fff" stroke-width="2" fill="none"/>',
         '<g fill="none" stroke="#fff" stroke-width="1.1">' + coach(66, 13, 1) + coach(66, 13, -1)
         + '<rect x="-9.5" y="-5" width="5" height="9"/><rect x="4.5" y="-5" width="5" height="9"/></g>',
         f'<rect x="-3" y="{m-1.1}" width="6" height="2.2" fill="#fff"/>',
         '<g fill="#fff">' + base_sq(b1) + base_sq(p2) + base_sq(b3) + '<polygon points="-3.5,-3.5 3.5,-3.5 3.5,0 0,3.5 -3.5,0"/></g>',
         '</g>']
    return '\n'.join(o)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--park', choices=PRESETS, default='daegu')
    ap.add_argument('--field', help='경기장 외곽 다각형 points (data.js map.field 와 같게)')
    ap.add_argument('--home', help='홈 플레이트 위치 x,y')
    ap.add_argument('--rotate', type=float, help='내야 회전 각도(도). 0 = 중견수 방향 위')
    ap.add_argument('--base', type=float, help='베이스 간 거리')
    a = ap.parse_args()
    p = dict(PRESETS[a.park])
    if a.field: p['field'] = a.field
    if a.home: p['home'] = tuple(float(v) for v in a.home.split(','))
    if a.rotate is not None: p['rotate'] = a.rotate
    if a.base: p['base'] = a.base
    if not p['field']:
        ap.error('--field 가 필요합니다 (이 프리셋은 경기장 외곽을 data.js에서 가져와 넘겨 주세요)')
    rot = p['rotate']
    p['rotate'] = int(rot) if float(rot).is_integer() else rot
    home = tuple(int(v) if float(v).is_integer() else v for v in p['home'])
    print(build(p['field'], home, p['rotate'], p['base']))


if __name__ == '__main__':
    main()
