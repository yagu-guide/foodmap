#!/usr/bin/env python3
"""고척스카이돔 메뉴·가격 → gocheok/data.js 의 RAW 메뉴 배열을 만들고 검증한다.

출처: 고척스카이돔 최신 매장 메뉴 캡처 합본(사용자 제공 텍스트). 아래 SRC는 그 텍스트를 거의 그대로 옮긴 것이다.
  · 한 매장 = 한 줄, 메뉴는 ' / '로 구분. '(베스트)' → 대표 표시('!'). 'A·B 각 3,000' → 한 항목 '각 3,000원'.
  · 같은 묶음 안에서 베스트 여부가 갈리는 'A(베스트)·B' 꼴만 손으로 두 항목으로 나눴다(표시 #분리).
  · 가격 미확인 메뉴는 가격 자리에 '?'를 적는다 → 설명 칸 '가격 미확인'.
  · 예전 데이터에는 있었지만 최신 메뉴판 캡처에 없는 메뉴는 지우지 않고 NEEDS_CHECK 에 두어 '확인 필요'로 표시한다.

data.js 규칙: 메뉴 한 줄 = '!이름|설명|이모지|숨은 검색어'. 가격은 설명 칸에 '17,000원'으로 넣는다.
  · 4번째 칸(숨은 검색어)은 화면에 그리지 않고 검색에만 쓰인다(app.js 팝업은 앞의 3칸만 그리고, 검색은 '|' 뒤까지 모두 본다).
    검색 별칭('신올떡볶이' 등)만 넣는다. 캡처의 괄호 메모('1차 PDF 기준' 등)는 화면·검색 어디에도 내보내지 않고 SRC 원문에만 남는다.
  · 대표('!')는 캡처의 (베스트) 중 소제목(층·브랜드)마다 앞에서 MAX_REP개만 남긴다. 음료·생수·맥주(🥤💧🍺)는 대표로 치지 않는다.
위치가 여러 곳인 매장은 '#2F 1루' 같은 소제목으로 층별 메뉴를 나눈다(팝업에서 소제목으로 보임).

사용법:
  python3 tools/gocheok_menu.py           # 검증만 하고 요약 출력
  python3 tools/gocheok_menu.py --write   # 검증 통과 시 gocheok/data.js 의 RAW 줄을 다시 쓴다
"""
import os
import re
import sys
from collections import Counter, OrderedDict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'gocheok', 'data.js')
ZONE_NAME = OrderedDict([('2F_1B', '2F 1루'), ('2F_3B', '2F 3루'), ('3F', '3층 외야'), ('4F', '4F'), ('4F_OUT', '4F 외야')])

# (매장 id, 구역, 소제목 덮어쓰기 또는 None, 캡처 원문)
# 구역은 data.js 의 기존 키를 쓴다: 캡처의 3F_OUT → 3F, 4F_IN → 4F, 2F_OUT(매머드커피) → 3F(3층 지도 2번 매장).
SRC = [
# ── 2F 1루 ──
('shrimp-chef', '2F_1B', None, '크림새우(베스트) 17,000 / 마라새우(베스트) 17,000 / 반반새우(크림반+마라반)(베스트) 18,000'),
('olddeok', '2F_1B', None, '辛(신)올떡볶이(베스트) 6,000 / 순대(베스트) 5,500 / 오뎅(베스트) 5,000 / 튀김(베스트) 5,500 / 맥반석계란 3,000 / 생수 1,500 / 제로콜라(500ml)(베스트) 3,000 / 사이다(500ml) 3,000'),
('pyeonmilmil', '2F_1B', None, '편밀밀 만두라자냐(베스트) 15,000 / 편밀밀 만두고로케(베스트) 9,000 / 납작 오지 치즈 프라이(베스트) 10,000 / 부추절이 납작 만두(베스트) 10,000 / 납작만두(베스트) 5,000 / 편밀밀 멘보샤(베스트) 12,000 / 회오리 감자 5,000 / 케네디 소시지 5,000 / 감자 핫도그 5,000 / 소떡소떡(베스트) 5,000 / 귀족 오징어(베스트) 7,000 / 모둠 감자튀김 5,000 / 콜라 500mL 3,000 / 사이다 500mL 3,000 / 생수 1,500'),
('kkochidak', '2F_1B', None, '오코노미야끼 닭꼬치(베스트) 5,500 / 매운체다 닭꼬치(베스트) 5,500 / 붉닭꼬치(베스트) 5,000 / 데이야끼 닭꼬치(베스트) 5,000 / 나쵸범벅(베스트) 6,000 / 젤라또 5,000'),
('myungrang-hotdog', '2F_1B', None, '통모짜 핫도그(베스트) 5,200 / 점보 핫도그(베스트) 5,000 / 케이준 감자핫도그(베스트) 5,700 / 크런치 어니언 핫도그(베스트) 6,000 / 갈비 만두 튀김 8,000 / 회오리 감자 5,000 / 펩시콜라(PET) 500mL 3,000 / 칠성사이다(PET) 500mL 3,000 / 생수 500mL 1,500'),
('mexicana', '2F_1B', None, '양념닭강정(베스트) 24,000'),
('ttangttang-chicken', '2F_1B', None, '허브순살치킨(베스트) 24,000 / 매콤찹스(베스트) 24,000 / 땡초마요찹스(베스트) 24,000'),
('bhc', '2F_1B', None, '뿌링클 순살(베스트) 26,000 / 순살 바삭클(베스트) 25,000 / 치즈볼(베스트) 6,000 / 핫도그(베스트) 6,000 / 뿌링치즈볼(베스트) 6,500 / 뿌링핫도그(베스트) 6,500'),
('mammoth-coffee', '2F_1B', None, '아메리카노(베스트) 4,000 / 꿀커피 4,500 / 카페 라떼 5,000 / 꿀라떼 5,500 / 바닐라 라떼(베스트) 5,500 / 아몬드 라떼 5,500 / 아샷추 복숭아 아이스티(베스트) 4,500 / 초코 라떼(베스트) 4,500 / 딸기 라떼(베스트) 5,500 / 청포도 에이드(베스트) 4,500 / 자몽티/에이드(베스트) 4,500 / 레몬 티/에이드(베스트) 4,500 / 유자 티/에이드 4,500 / 오렌지 한라봉 티/에이드 4,500 / 캐모마일 4,000 / 페퍼민트 4,000 / 복숭아 아이스티(베스트) 4,000 / 포도 주스(베스트) 5,000'),
('pizza', '2F_1B', None, '페퍼로니 피자(베스트) 17,000 / 불고기 피자 17,000 / 카라멜 팝콘 6,000 / 나초 앤 치즈 5,000 / 매콤 먹태/육포 5,000 / 어린이음료 2,500'),
('bk-burger', '2F_1B', None, "Bk's버거(한우버거) 9,500 / Bk's버거(한우버거) 세트 14,500 / Bk's핫도그(베스트) 7,900 / Bk's핫도그 세트 12,900 / Bk's소세지 5,900 / 감자튀김 5,000 / 콜라 3,000 / 제로콜라 3,000 / 사이다(베스트) 3,000 / 생수 1,500 / 맥주 500CC 5,000 / 맥주 1L 10,000(1차 PDF 기준)"),
# ── 2F 3루 ──
('stef-hotdog', '2F_3B', None, '플레인핫도그(베스트) 5,500 / 칠리덕(베스트) 6,000 / 갈릭사워덕 6,500 / 체다치즈덕(베스트) 6,500 / 스테프핫도그(베스트) 6,500 / 치폴레핫도그(베스트) 6,500 / 플레인핫도그 탄산콤보(베스트) 8,000 / 칠리덕 탄산콤보 8,500 / 갈릭사워덕 탄산콤보 9,000 / 체다치즈덕 탄산콤보 9,000 / 스테프핫도그 탄산콤보(베스트) 9,000 / 치폴레핫도그 탄산콤보 9,000 / 아메리카노 4,500 / 다방커피 5,000 / 청포도에이드(베스트) 5,000 / 자몽에이드 5,000 / 버터구이오징어(베스트) 7,000 / 복숭아아이스티 5,000'),
('olddeok', '2F_3B', None, '辛(신)올떡볶이(베스트) 6,000 / 순대(베스트) 5,500 / 오뎅(베스트) 5,000 / 튀김(베스트) 5,500 / 맥반석계란 3,000 / 생수 1,500 / 음료 3,000'),
('ttangttang-chicken', '2F_3B', None, '허브순살치킨(베스트) 24,000 / 매콤찹스(베스트) 24,000 / 땡초마요찹스(베스트) 24,000 / 크림콘치즈 6,500'),
('mexicana', '2F_3B', None, '양념닭강정(베스트) 24,000 / 콜라 500ml 3,000 / 사이다 500ml 3,000 / 생수 500ml 1,500'),
('jadam-chicken', '2F_3B', None, '후라이드크런치순살(베스트) 26,000 / 맵슐랭크런치순살(베스트) 27,000 / 양념 크런치순살(베스트) 27,000 / 치즈볼 6,000 / 매콤똥집튀김(베스트) 7,000 / 양념소스·맵슐랭소스·치요링소스 각 1,000'),
# 오렌지 한라봉 티(베스트)·에이드(베스트) → 두 항목으로 분리
('mammoth-coffee', '2F_3B', None, '아메리카노(베스트) 4,000 / 꿀커피(베스트) 4,500 / 카페 라떼 5,000 / 꿀라떼 5,500 / 바닐라 라떼(베스트) 5,500 / 아몬드 라떼 5,500 / 아샷추 복숭아 아이스티(베스트) 4,500 / 초코 라떼(베스트) 4,500 / 로얄 밀크티(베스트) 4,500 / 달고나 라떼 5,500 / 딸기 라떼(베스트) 5,500 / 청포도 에이드 4,500 / 자몽·레몬·유자 티/에이드 각 4,500 / 오렌지 한라봉 티(베스트) 4,500 / 오렌지 한라봉 에이드(베스트) 4,500 / 캐모마일·페퍼민트 각 4,000 / 복숭아 아이스티(베스트) 4,000 / 수박주스 5,500 / 인크레드불 4,500 / 포도 주스 5,000 / 매머드 크룽지·초콜릿칩쿠키·마카다미아쿠키 각 3,000'),
('street-churros', '2F_3B', None, '츄러스(베스트) 6,500 / 콘소메 츄러스 6,500 / 초코딥·크림치즈딥 추가 각 2,000 / 아이스크림(베스트) 5,000 / 아츄(베스트) 6,200 / 초코·딸기토핑 추가 각 1,000 / 삼진세트 19,900 / 도루세트(베스트) 12,500 / 홈런세트 25,000'),
('mawang-jokbal', '2F_3B', None, '마왕통구이 레드(베스트) 20,000 / 김치전 5,000 / 껍데기볶음(베스트) 12,000 / 물 1,500 / 음료·콜라 각 3,000'),
('chojangjip', '2F_3B', None, '우승 컵 물회(베스트) 17,000 / 육회 크런치(베스트) 18,000 / 육회 물회(베스트) 17,000 / 광어+연어 초밥(10P)(베스트) 21,000 / 광어 초밥(10P)(베스트) 22,000 / 연어 초밥(10P)(베스트) 20,000 / 육회 초밥(10P)(베스트) 22,000 / 콜라·사이다·제로콜라 각 3,000 / 생수 1,500'),
# ── 캡처 '2F 외야' → 3층 지도 2번 매머드커피(3F) ──
('mammoth-coffee', '3F', None, '아이스 아메리카노 M(베스트) 4,000 / 아이스 아메리카노 L(베스트) 5,000 / 바닐라 라떼(베스트) 5,500 / 꿀커피 4,500 / 카페 라떼 5,000 / 꿀라떼(베스트) 5,500 / 아몬드 라떼 5,500 / 아샷추 복숭아 아이스티(베스트) 4,500 / 초코 라떼(베스트) 4,500 / 로얄 밀크티(베스트) 4,500 / 달고나 라떼 5,500 / 딸기 라떼 5,500 / 청포도 에이드 4,500 / 자몽·레몬·유자·오렌지 한라봉 티/에이드 각 4,500 / 캐모마일·페퍼민트 각 4,000 / 복숭아 아이스티(베스트) 4,000 / 수박주스 5,500'),
# ── 캡처 '3F 외야' → 3F ──
# 3층 외야 BBQ: 메뉴판 캡처(2026-12-28 사용자 제공) — 베스트 표시 없음
('bbq-myungrang', '3F', 'BBQ', '크런치 순살크래커 25,000 / 펩시 (500ml) 3,000 / 칠성사이다 (500ml) 3,000'),
('bbq-myungrang', '3F', '명랑핫도그', '통모짜 핫도그 5,200 / 점보 핫도그 5,000 / 케이준 감자핫도그 5,700 / 크런치 어니언 핫도그 6,000 / 펩시콜라(PET) 500mL·칠성사이다(PET) 500mL 각 3,000 / 테라 생맥주 500mL 5,000'),
('philly-dome', '3F', None, '오코노미야끼 닭꼬치 5,500 / 매운체다 닭꼬치 5,500 / 불닭꼬치 5,000 / 데리야끼닭꼬치 5,000 / 나초범벅 6,000 / 젤라또 아이스크림 5,000 / 소시지·소떡소떡 각 5,000 / 버터오징어 7,000 / 콜라·사이다 각 3,000 / 생수 1,500 / 생맥주 1,000cc 10,000 / 생맥주 500cc 5,000 / 캔맥주 4,500 / 블랑생맥주 500ml 7,000 / 블랑생맥주 750ml 13,000'),
('olddeok', '3F', None, '辛(신)올떡볶이(베스트) 6,000 / 순대(베스트) 5,500 / 오뎅(베스트) 5,000 / 쥐포(베스트) 4,000 / 맥반석계란 3,000 / 생수 1,500 / 음료 3,000'),
('pizza-stef-hotdog', '3F', '스테프핫도그', '플레인핫도그(베스트) 5,500 / 칠리덕(베스트) 6,000 / 갈릭사워덕 6,500 / 치폴레핫도그 6,000 / 펩시콜라 500ml 3,000 / 칠성사이다 500ml(베스트) 3,000'),
('brussels-fry', '3F', None, '홈런세트(베스트) 12,600 / 안타세트(베스트) 11,600 / 2루타세트(베스트) 11,600 / 3루타 세트(베스트) 11,600 / 키즈세트 9,700 / 번트세트(베스트) 10,600'),
('bhc', '3F', None, '순살 바삭클 25,000 / 치즈볼(베스트) 6,000 / 핫도그 6,000 / 뿌링치즈볼 6,500 / 뿌링핫도그 6,500'),
('ttangttang-chicken', '3F', None, '허브순살치킨(베스트) 24,000 / 매콤찹스(베스트) 24,000 / 땡초마요찹스(베스트) 24,000 / 크림콘치즈 6,500 / 콜라·사이다(500ml) 각 3,000 / 생수(500ml) 1,500'),
('pizza-stef-hotdog', '3F', '피자', '페퍼로니 피자(베스트) 17,000 / 불고기 피자(베스트) 17,000 / 펩시콜라 500ml·칠성사이다·펩시 제로콜라 각 3,000 / 생수 1,500'),
('street-churros', '3F', None, '츄러스(베스트) 6,500 / 콘소메 츄러스 6,500 / 초코딥·크림치즈딥 추가 각 2,000 / 아이스크림 5,000 / 아츄(베스트) 6,200 / 초코·딸기토핑 추가 각 1,000 / 삼진세트 19,900 / 도루세트(베스트) 12,500 / 홈런세트 25,000'),
# ── 캡처 '4F 내야' → 4F ──
# 떡볶이 3종(각 6,000) → 목록 대표 메뉴가 길어 좁은 폭에서 꺾이지 않도록 세 항목으로 분리(가격 동일)
('hero-tteokbokki', '4F', None, '떡볶이 6,000 / 로제떡볶이 6,000 / 짜장떡볶이 6,000 / 순대 5,500 / 콘슬로우나쵸세트 8,000 / 콘슬로우 4,000'),
('bbq-brussels', '4F', '브뤼셀프라이', '홈런세트(베스트) 12,600 / 안타세트(베스트) 11,600 / 2루타세트(베스트) 11,600 / 3루타 세트 11,600 / 키즈세트(베스트) 9,700 / 번트세트(베스트) 10,600'),
('uirak', '4F', None, '오리지널고추튀김(베스트) 13,000 / 콘소메고추튀김(베스트) 14,000 / 매운양념고추튀김 14,000 / 펩시·칠성사이다(500ml) 각 3,000 / 생수(500ml) 1,500'),
('bbq-brussels', '4F', 'BBQ', '크런치 순살크래커(베스트) 25,000 / 바사칸 윙 26,000 / 생수 500ML 1,500 / 콜라·사이다 500ML 각 3,000'),
('jadam-chicken', '4F', None, '홈런컵치킨 16,000 / 후라이드크런치순살 26,000 / 맵슐랭·양념 크런치순살 각 27,000 / 치즈볼·모짜감짜·가락만두 각 6,000 / 매콤똥집튀김 7,000 / 양념·맵슐랭·치요링·시그니처소스 각 1,000 / 펩시·펩시제로·사이다·사이다제로 각 3,000 / 생수 500ML 1,500'),
# 자몽티: 처음 캡처에는 가격이 없었고, 2026-12-28 사용자 확인으로 5,200원
('tomntoms', '4F', None, '아메리카노(베스트) 4,600 / 카페라떼 5,200 / 바닐라라떼·헤이즐넛라떼 각 5,600 / 카페모카·콜드브루·자몽에이드·오렌지에이드 각 5,200 / 자몽티 5,200'),
# 플레인·초코플레인 요거트 아이스크림 대·소 → 베스트가 갈려서 분리
('bk-burger', '4F', None, "Bk's 버거 9,500 / Bk's 버거 세트 14,500 / Bk's 핫도그 7,900 / Bk's 핫도그 세트 12,900 / Bk's 소세지(베스트) 5,900 / 감자튀김 5,000 / 플레인 요거트 아이스크림 대 9,000 / 플레인 요거트 아이스크림 소(베스트) 5,000 / 초코플레인 요거트 아이스크림 대(베스트) 10,500 / 초코플레인 요거트 아이스크림 소(베스트) 6,000 / 망고 요거트 아이스크림 13,000 / 블루베리요거트 아이스크림 15,000 / 콜라·제로콜라·사이다 각 3,000 / 생수 1,500 / 생맥주 500cc 5,000 / 생맥주 1L 10,000"),
# 김볶돈(베스트)·열무돈(베스트), 펩시콜라(베스트)·칠성사이다 → 분리
('kachumama', '4F', None, '김볶돈(베스트) 14,900 / 열무돈(베스트) 14,900 / 비빔돈(베스트) 13,900 / 비빔돈콤보(베스트) 21,900 / 묵사발(베스트) 8,900 / 펩시콜라(베스트) 3,000 / 칠성사이다(500ml) 3,000 / 생수(500ml) 1,500 / 테라 500 5,000 / 생맥주 테라 1000 10,000'),
# ── 4F 외야 ──
('shrimp-chef', '4F_OUT', None, '크림새우(베스트) 17,000 / 마라새우(베스트) 17,000 / 반반새우(베스트) 18,000 / 콜라·사이다 각 3,000'),
# 맵슐랭(베스트)·양념 크런치순살, 플레인/초코플레인 소·대 → 분리
('jadam-chicken', '4F_OUT', None, '후라이드크런치순살(베스트) 26,000 / 맵슐랭 크런치순살(베스트) 27,000 / 양념 크런치순살 27,000 / 치즈볼 6,000 / 양념·맵슐랭소스 각 1,000 / 플레인 요거트 아이스크림 소 5,000 / 플레인 요거트 아이스크림 대 9,000 / 초코플레인 요거트 아이스크림 소 6,000 / 초코플레인 요거트 아이스크림 대 10,500 / 망고요거트 아이스크림 13,000 / 블루베리요거트아이스크림 15,000'),
('mexicana', '4F_OUT', None, '양념닭강정(베스트) 24,000'),
]

# 메뉴판 캡처가 아예 없는 소제목: 가격을 지어내지 않고 지도 표기 메뉴만 둔다(소제목에 '메뉴판 미확인', 매장 줄에 thin·unverified).
# 지금은 없음 — 3F BBQ 는 2026-12-28 메뉴판 캡처로 SRC 에 들어갔다.
UNVERIFIED = {}
UNVERIFIED_LABEL = '메뉴판 미확인'  # 소제목 뒤에 붙는 표시. 매장 줄에는 unverified:1 → 목록·팝업에 같은 표시
# 확인 필요: 예전 데이터(지도 표기)에는 있었지만 최신 메뉴판 캡처에는 없는 메뉴. 지우지 않고 그 소제목 맨 아래에 대표 표시 없이
# '메뉴판에 없음 · 확인 필요'로 남긴다. 판매 여부가 확인되면 SRC 로 옮기거나 여기서 뺀다.
NEEDS_CHECK = {('bbq-myungrang', 'BBQ'): ['바사칸윙']}
NEEDS_CHECK_DESC = '메뉴판에 없음 · 확인 필요'

# 복합 매장의 소제목 순서(지도 표기 순서)
SECTION_ORDER = {'bbq-myungrang': ['BBQ', '명랑핫도그'], 'pizza-stef-hotdog': ['피자', '스테프핫도그'],
                 'bbq-brussels': ['BBQ', '브뤼셀프라이']}
SECTION_EMOJI = {'BBQ': '🍗', '명랑핫도그': '🌭', '피자': '🍕', '스테프핫도그': '🌭', '브뤼셀프라이': '🍟'}
# 검색 별칭: 첫 메뉴 설명에 남겨 다른 표기로도 검색되게 한다('브리쉘프라이', 3층 복합 매장의 피자 = 2층 'PIZZA')
ALIAS = {('brussels-fry', None): '브리쉘프라이', ('bbq-brussels', '브뤼셀프라이'): '브리쉘프라이',
         ('pizza-stef-hotdog', '피자'): 'PIZZA'}
# 메뉴 별칭: 공백·한자 차이로 검색이 빠지는 메뉴. 매장마다 처음 나오는 그 메뉴 설명에만 한 번 붙인다(층별 소제목마다 반복하지 않음).
ITEM_ALIAS = {'辛(신)올떡볶이': '신올떡볶이', '크런치 어니언 핫도그': '크런치어니언핫도그'}

# 메뉴 이모지: 위에서부터 처음 맞는 낱말. 없으면 매장(소제목) 이모지
EMOJI = [('생수', '💧'), ('츄러스', '🥨'), ('아이스크림', '🍦'), ('젤라또', '🍦'), ('밀크티', '🧋'), ('아이스티', '🧃'),
         ('맥주', '🍺'), ('테라', '🍺'), ('콜라', '🥤'), ('사이다', '🥤'), ('펩시', '🥤'), ('음료', '🥤'), ('인크레드불', '🥤'),
         ('에이드', '🧃'), ('주스', '🧃'), ('캐모마일', '🍵'), ('자몽티', '🍵'), ('커피', '☕'), ('아메리카노', '☕'),
         ('라떼', '☕'), ('모카', '☕'), ('콜드브루', '☕'), ('쿠키', '🍪'), ('크룽지', '🥐'), ('팝콘', '🍿'),
         ('크림콘치즈', '🌽'), ('나초', '🧀'), ('나쵸', '🧀'), ('치즈볼', '🧀'), ('모짜감짜', '🧀'), ('핫도그', '🌭'),
         ('덕', '🌭'), ('소시지', '🌭'), ('소세지', '🌭'), ('꼬치', '🍢'), ('소떡', '🍢'), ('오뎅', '🍢'),
         ('떡볶이', '🌶️'), ('고추튀김', '🌶️'), ('만두', '🥟'), ('멘보샤', '🍤'), ('새우', '🍤'), ('오징어', '🦑'),
         ('쥐포', '🦑'), ('먹태', '🦑'), ('계란', '🥚'), ('감자', '🍟'), ('프라이', '🍟'), ('피자', '🍕'), ('버거', '🍔'),
         ('초밥', '🍣'), ('육회', '🥩'), ('물회', '🐟'), ('통구이', '🍖'), ('껍데기', '🍖'), ('김치전', '🥞'),
         ('묵사발', '🥣'), ('똥집', '🍗'), ('치킨', '🍗'), ('순살', '🍗'), ('찹스', '🍗'), ('윙', '🍗'), ('닭강정', '🍗'),
         ('소스', '🥫'), ('딥', '🥫')]

PRICE = re.compile(r'^(?P<name>.+?)\s+(?P<each>각\s+)?(?P<price>\d{1,3}(?:,\d{3})*|\?)(?P<note>\([^()]*\))?$')


def emoji(name, fallback):
    if name == '물':
        return '💧'
    for k, e in EMOJI:
        if k in name:
            return e
    return fallback


def parse(text, errs, where):
    out = []
    for tok in [t.strip() for t in text.split(' / ')]:
        best = '(베스트)' in tok
        m = PRICE.match(tok.replace('(베스트)', ''))
        if not m:
            errs.append(f'{where}: 가격을 읽지 못함 → {tok!r}'); continue
        name, price, note = m['name'].strip(), m['price'], m['note']
        if '|' in name or name.startswith(('!', '#')):  # ' 는 js()가 이스케이프한다
            errs.append(f'{where}: 이름에 쓸 수 없는 글자(| 또는 맨 앞 !·#) → {name!r}')
        if price == '?':
            desc, won = '가격 미확인', None
        else:
            won = int(price.replace(',', ''))
            if not 500 <= won <= 50000:
                errs.append(f'{where}: 가격 범위 밖 {won} → {tok!r}')
            if won % 100:
                errs.append(f'{where}: 100원 단위 아님 {won} → {tok!r}')
            desc = ('각 ' if m['each'] else '') + price + '원'
        if note:
            pass  # 메모는 data.js 로 내보내지 않는다(SRC 원문에만 남음)
        out.append({'best': best, 'name': name, 'desc': desc, 'won': won, 'memo': note[1:-1] if note else None})
    return out


def build():
    errs, warns = [], []
    rows = OrderedDict()  # id → OrderedDict(section → items)
    seen = Counter()
    for sid, zone, sec, text in SRC:
        if zone not in ZONE_NAME:
            errs.append(f'{sid}: 모르는 구역 {zone}')
        key = (sid, zone, sec)
        seen[key] += 1
        items = parse(text, errs, f'{sid}@{zone}' + (f'#{sec}' if sec else ''))
        names = Counter(i['name'] for i in items)
        for n, c in names.items():
            if c > 1:
                errs.append(f'{sid}@{zone}: 같은 메뉴 이름 {c}번 → {n}')
        if not any(i['best'] for i in items):
            warns.append(f'{sid}@{zone}' + (f'#{sec}' if sec else '') + ': 베스트 표시 없음 → 첫 메뉴가 대표로 보임')
        rows.setdefault(sid, []).append((zone, sec, items))
    all_names = {i['name'] for v in rows.values() for _, _, its in v for i in its}
    row_alias = ' '.join(ALIAS.values())
    for name, ia in ITEM_ALIAS.items():
        if name not in all_names:
            errs.append(f'메뉴 별칭 대상 없음: {name}')
        if ia in name:  # 이미 이름에 들어 있으면 별칭이 필요 없다(공백만 다른 건 정상 — 그게 목적)
            errs.append(f'메뉴 별칭이 원래 이름에 이미 들어 있음: {name} → {ia}')
        if ia in row_alias:
            errs.append(f'메뉴 별칭이 매장 별칭과 겹침: {ia}')
    if len(set(ITEM_ALIAS.values())) != len(ITEM_ALIAS):
        errs.append('메뉴 별칭 값 중복')
    for (s, sec), ns in NEEDS_CHECK.items():
        got = {i['name'] for z, ss, its in rows.get(s, []) if ss == sec for i in its}
        if not got:
            errs.append(f'확인 필요 대상 소제목 없음: {s}#{sec}')
        for n in ns:
            if n in got:
                errs.append(f'확인 필요 메뉴가 메뉴판에도 있음(NEEDS_CHECK 에서 빼기): {s}#{sec} {n}')
    for k, c in seen.items():
        if c > 1:
            errs.append(f'중복 키(매장·구역·소제목) {k} 가 {c}번')
    return rows, errs, warns


def menu_array(sid, entries, row_emoji, row_zones):
    """한 매장의 메뉴 배열(문자열 목록)을 만든다."""
    m, used = [], set()
    secs = SECTION_ORDER.get(sid)
    multi_zone = len({z for z, _, _ in entries}) > 1
    if secs:  # 복합 매장: 브랜드 소제목
        by = {s: items for _, s, items in entries}
        for s in secs:
            m.append('#' + s + (f' · {UNVERIFIED_LABEL}' if (sid, s) in UNVERIFIED else ''))
            if (sid, s) in UNVERIFIED:
                m.extend(UNVERIFIED[(sid, s)]); continue
            m.extend(lines(by[s], SECTION_EMOJI[s], ALIAS.get((sid, s)), used))
            m.extend(f"{n}|{NEEDS_CHECK_DESC}|{emoji(n, SECTION_EMOJI[s])}" for n in NEEDS_CHECK.get((sid, s), []))
        return m
    order = [z for z in ZONE_NAME if z in {z for z, _, _ in entries}]
    for z in order:
        items = next(i for zz, _, i in entries if zz == z)
        if multi_zone:
            m.append('#' + ZONE_NAME[z])
        m.extend(lines(items, row_emoji, ALIAS.get((sid, None)), used))
    return m


MAX_REP = 2                      # 소제목(층·브랜드)마다 남길 대표 수
NOT_REP = {'🥤', '💧', '🍺'}       # 대표로 치지 않는 메뉴(음료·생수·맥주)
REP_STATS = Counter()            # 캡처 베스트 수 / 실제 대표 수


def lines(items, fallback, alias, used):
    out, reps = [], 0
    for n, i in enumerate(items):
        em = emoji(i['name'], fallback)
        hidden = []
        if alias and n == 0:
            hidden.append(alias)
        ia = ITEM_ALIAS.get(i['name'])
        if ia and ia not in used:
            used.add(ia); hidden.append(ia)
        rep = i['best'] and em not in NOT_REP and reps < MAX_REP
        reps += rep
        REP_STATS['best'] += i['best']; REP_STATS['rep'] += rep
        line = ('!' if rep else '') + f"{i['name']}|{i['desc']}|{em}" + ('|' + ' '.join(hidden) if hidden else '')
        out.append(line)
    return out


ROW = re.compile(r"^\['(?P<id>[^']+)','(?P<n>[^']+)','(?P<t>[^']+)','(?P<e>[^']+)',(?P<p>\d+),'(?P<l>[^']*)',\[.*\](?:,\{[^}]*\})?\](?P<comma>,?)$")
# 매장 정보 자체를 고치는 곳(메뉴 외): 캡처와 맞춘다
# e = 매장 이모지(카드·목록·팝업 제목), menu_e = 메뉴 줄 기본 이모지(없으면 e). 같은 구역 카드끼리 이모지가 겹치지 않게 나눴다.
ROW_FIX = {'philly-dome': {'t': '꼬치·맥주', 'e': '🍢'},  # 캡처 메뉴가 닭꼬치·나초·맥주(비프타코 없음)
           'mexicana': {'e': '🥡', 'menu_e': '🍗'},          # 닭강정(컵) — 땅땅치킨 🍗와 구분
           'jadam-chicken': {'e': '🐔', 'menu_e': '🍗'},
           'bhc': {'e': '🐓', 'menu_e': '🍗'},               # 치킨(뱃지와 맞춤) — 같은 구역 땅땅치킨 🍗와 구분
           'bbq-myungrang': {'e': '🐔', 'menu_e': '🍗'},     # 종류 뱃지 '치킨'·팝업 첫 소제목 BBQ와 맞춤 — 3층 외야의 🍗(땅땅)·🐓(BHC)와 구분
           'olddeok': {'e': '🍲', 'menu_e': '🍢'},           # 떡볶이 — 꼬치닭·PHILLY DOME 🍢와 구분
           'hero-tteokbokki': {'e': '🥘', 'menu_e': '🍢'}}


def js(s):
    return "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"


def main():
    rows, errs, warns = build()
    src = open(DATA, encoding='utf-8').read().split('\n')
    data_ids, zone_of = [], {}
    new = []
    for line in src:
        m = ROW.match(line)
        if not m:
            new.append(line); continue
        sid = m['id']; data_ids.append(sid)
        zones = [x.split(':')[0] for x in m['l'].split(',')]
        zone_of[sid] = zones
        if sid not in rows:
            errs.append(f'{sid}: 캡처 데이터 없음'); new.append(line); continue
        got = {z for z, _, _ in rows[sid]}
        if got != set(zones):
            errs.append(f'{sid}: data.js 구역 {sorted(zones)} ≠ 캡처 구역 {sorted(got)}')
        fx = ROW_FIX.get(sid, {})
        t, e = fx.get('t', m['t']), fx.get('e', m['e'])
        menu = menu_array(sid, rows[sid], fx.get('menu_e', e), zones)
        flags = '{thin:1,unverified:1}' if any(k[0] == sid for k in UNVERIFIED) else None
        parts = [js(sid), js(m['n']), js(t), js(e), m['p'], js(m['l']), '[' + ','.join(js(x) for x in menu) + ']']
        if flags:
            parts.append(flags)
        new.append('[' + ','.join(parts) + ']' + m['comma'])
    for c, n in Counter(data_ids).items():
        if n > 1:
            errs.append(f'data.js 매장 id 중복: {c} ({n}번)')
    for sid in rows:
        if sid not in data_ids:
            errs.append(f'캡처에만 있는 매장 id: {sid}')

    # 요약
    print('== 구역별 매장 수 · 메뉴 수 (소제목 제외, 이 구역 메뉴만 셈)')
    tot_s = tot_m = 0
    for z, zn in ZONE_NAME.items():
        stores = [s for s, zs in zone_of.items() if z in zs]
        cnt = 0
        for s in stores:
            for zz, sec, items in rows.get(s, []):
                if zz == z:
                    cnt += len(items)
            if any(k[0] == s for k in UNVERIFIED) and z == '3F':
                cnt += sum(len(v) for k, v in UNVERIFIED.items() if k[0] == s)
        tot_s += len(stores); tot_m += cnt
        print(f'  {zn:<7} 매장 {len(stores):>2}곳 · 메뉴 {cnt:>3}개')
    print(f'  합계     매장 {tot_s}곳(위치 기준, 브랜드 줄 {len(data_ids)}개) · 메뉴 {tot_m}개')
    best = sum(i['best'] for v in rows.values() for _, _, its in v for i in its)
    unk = [f"{s}:{i['name']}" for s, v in rows.items() for _, _, its in v for i in its if i['won'] is None]
    print(f"  캡처 베스트 {best}개 → 대표(!) {REP_STATS['rep'] + len(UNVERIFIED)}개 (소제목당 최대 {MAX_REP}개, 음료 제외) · 가격 미확인 {len(unk)}개 {unk}")
    chk = [f'{s}#{sec}:{n}' for (s, sec), ns in NEEDS_CHECK.items() for n in ns]
    print(f'  확인 필요(메뉴판에 없음) {len(chk)}개 {chk}')
    print('== 검증')
    print(f'  오류 {len(errs)}건' + ''.join('\n   ✗ ' + e for e in errs))
    print(f'  참고 {len(warns)}건' + ''.join('\n   · ' + w for w in warns))
    if errs:
        return 1
    if '--write' in sys.argv:
        open(DATA, 'w', encoding='utf-8').write('\n'.join(new))
        print(f'  → {DATA} RAW 갱신')
    return 0


if __name__ == '__main__':
    sys.exit(main())
