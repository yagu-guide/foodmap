# 화면 회귀 검사

리팩터링(다중 구장 분리, 매장 ID 도입)을 하는 동안 대구 화면과 루트 화면이 **바뀌지 않았는지** 확인하는 도구입니다.
시작점은 git 태그 `v0-baseline`(커밋 `443ee9e`)입니다.

## 실행

```bash
python3 tests/snapshot.py            # 작업 트리 ↔ tests/baseline 비교 (exit 0 = 통과)
python3 tests/snapshot.py --limit 40 # 차이를 더 많이 출력
python3 tests/snapshot.py --out /tmp/snap   # 현재 결과 JSON을 따로 저장
python3 tests/snapshot.py --ref v0-baseline --update   # 기준을 태그 시점에서 다시 생성
```

필요한 것: macOS 기본 `python3`, Google Chrome(`/Applications/Google Chrome.app`, 다른 위치면 `CHROME=경로`). 외부 패키지는 필요 없습니다.
원본 파일은 건드리지 않습니다. 임시 폴더에 사이트 사본을 만들고 하네스를 주입한 뒤, 헤드리스 Chrome으로 **file:// 와 http:// 두 방식 모두** 실행합니다.

## 결과 읽는 법

| 표시 | 의미 |
|---|---|
| ✅ strict 일치 | HTML 문자열까지 완전히 같음 (0·1·2·4·5단계 목표) |
| 🟡 normalized 일치 | 내부 식별 속성 `data-n` / `data-id`만 다름 (3단계 ID 도입 시 허용 범위) |
| ❌ N곳 다름 | 화면 결과가 바뀜 — 의도한 변경이 아니면 되돌리기 |

`--update`는 **의도한 화면 변경을 확정할 때만** 씁니다. 리팩터링 단계에서는 기준을 갱신하지 않습니다.

## 기준에 담긴 항목 (`tests/baseline/*.json`)

**대구 `daegu.{file,http}.json`**
- `initial`: 첫 화면의 구역 안내, 전체 목록, 인기 급상승, 칩, 정렬 버튼, 탭, SVG 지도, 헤더, 검색창, title, meta
- `sorts`: 정렬 4종(층수순, 급상승순, 가나다순, 음식 종류별) 목록 HTML과 활성 버튼
- `zones`: 구역 칩 13개를 차례로 누른 뒤의 패널 HTML, 지도 선택, 칩 활성 상태. 같은 구역을 다시 누르면 선택 해제(`zoneToggleOff`). 지도 구역을 직접 누른 결과(`mapClick`)
- `trend`: 🔥 탭 HTML과 순위 10행. 탭2에서 지도를 누르면 탭1로 돌아오는지(`trendToZone`)
- `search`: 검색어 22개(공백, 대소문자, `'`/`’`, 결과 없음 포함)의 결과 HTML과 지도 강조 구역. ✕ 지우기(`searchClear`)
- `popups`: 매장 30곳의 상세 팝업 HTML, 스크롤 잠금, ✕ 닫기, 위치 칩별 지도 이동과 토스트. 배경 클릭 닫기, Esc 닫기, 급상승 행을 눌러도 같은 팝업이 뜨는지
- `sheet`, `seats`: 좌석 찾기 시트 HTML과 좌석 22개 각각의 이동 구역, 토스트, 패널
- `nav`: ← 구장 버튼의 이동 경로 (file: `{ROOT}/index.html`, http: `{ROOT}/`)

**루트 `root.{file,http}.json`**
- 구장 9개 버튼의 태그, 클래스, 글자. 각 버튼 클릭 결과(이동 경로 또는 "준비 중" 토스트). 버튼 사이 빈 곳 클릭 시 반응 없음
- 마크업 속성(`data-p` → `data-id`)은 기록하지 않습니다. 화면에 보이는 결과와 동작만 비교합니다.

## 자동 검사가 다루지 않는 것 (손으로 확인)

- [ ] 지도 확대·축소 버튼, 핀치 줌, 드래그 이동 (모바일 실기기)
- [ ] 다크 모드 색 (OS 설정 전환)
- [ ] ↑ 지도 버튼: 스크롤해서 지도가 화면 위로 사라질 때만 보이는지
- [ ] 네이버 블로그 후기 검색: 새 창이 열리는지, 팝업이 막히면 검색어 복사 토스트가 뜨는지
- [ ] 360px 이하 / 600px 이하 레이아웃
- [ ] `daegu/trend.json`이 실제로 생기면 정상 반영되는지 (지금은 파일이 없어 샘플 순위로 고정. 검사 사본에도 넣지 않음)
