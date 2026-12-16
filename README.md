# ShortsRPM — 숏폼 조회수 수익·손익분기점 계산기

GitHub Pages용 정적 페이지 1장(index.html, CSS·JS 인라인). 외부 요청 0(CDN·폰트·API 없음, CSP로 차단), 계정·서버 없음.

## 파일
| 파일 | 용도 | 저장소에 올리기 |
|---|---|---|
| index.html | 계산기 본체 (SEO 메타, JSON-LD, FAQ 8문항 포함) | 필수 |
| robots.txt, sitemap.xml | 검색엔진용 | 필수 |
| og.png (1200×630), apple-touch-icon.png | 공유 미리보기·홈 화면 아이콘 (없으면 404) | 필수 |
| .nojekyll | Pages의 Jekyll 처리 끄기 | 필수 |
| tests.mjs | 계산·페이지 점검 43개. `node tests.mjs` (의존성 없음) | 선택 |
| tests-dom.cjs | 화면 동작 22개. `npm i jsdom@24 && node tests-dom.cjs index.html` | 선택 |
| test-results.txt | 2026-12-15 실행 결과 (65개 통과) | 선택 |

## 배포 전 바꿀 곳
1. 주소: 2탄과 같은 `https://moonjun-hyeok.github.io/shortsrpm/`로 가정했어요. 다르면 index.html의 canonical·og:url·og:image·twitter:image·JSON-LD url, robots.txt, sitemap.xml을 모두 바꾸세요 (index.html 위쪽 TODO 주석).
2. 제휴(연결 완료): 결과 카드의 제휴 링크는 **이미 연결돼 있어요** — ElevenLabs PartnerStack 제휴 링크(`https://try.elevenlabs.io/35iqrg26cdrz`, 2026-12-13 발급)가 결과 카드 `#affLink` 버튼에 들어 있고, 결과 카드 스크립트 맨 위 `AFFILIATE` 객체와 같은 값이에요. 링크를 바꿀 때는 `AFFILIATE` 객체(url·name·desc·cta)와 `#affLink`의 href를 같이 바꾸세요(새 창, rel="sponsored nofollow noopener" 유지).
3. 가정값: RPM 표·기본값·예시 시나리오는 `SHORTSRPM` 맨 위 `DEFAULTS`, `RPM_PRESETS`, `SCENARIOS`에 있어요. 모두 초안의 가정값이고 출처 확인 전이에요.

## 원화 반올림 규칙
계산 도중 반올림 없음 → 월 총수익(원)만 1원 단위 반올림(0.5원 올림) → 고정비·목표는 입력 때 1원 반올림 → 순이익 = 반올림 총수익 − 고정비 → 필요 조회수·편당 조회수는 1회 단위 올림 → 부동소수 오차는 유효숫자 15자리로 정리.

## 기본값 검산표 (편당 30,000회, 월 30편, RPM $0.05, 환율 1,420원, 고정비 45,000원, 목표 1,000,000원 — 모두 가정값)
| 항목 | 식 | 값 |
|---|---|---|
| 월 총 조회수 | 30,000 × 30 | 900,000회 |
| 1,000회당 원화 수익 | 0.05 × 1,420 | 71원 |
| 월 총수익(달러) | 900,000 ÷ 1,000 × 0.05 | $45.00 |
| 월 총수익(원) | 45 × 1,420 = 63,900 → 반올림 | 63,900원 |
| 월 순이익 | 63,900 − 45,000 | +18,900원 |
| 순이익률 | 18,900 ÷ 63,900 × 100 = 29.577… | 29.6% |
| 손익분기점 월 조회수 | ⌈45,000 ÷ 71 × 1,000⌉ = ⌈633,802.8⌉ | 633,803회 |
| 손익분기점 편당 | ⌈633,803 ÷ 30⌉ = ⌈21,126.8⌉ | 21,127회 |
| 목표 달성 월 조회수 | ⌈(45,000 + 1,000,000) ÷ 71 × 1,000⌉ = ⌈14,718,309.9⌉ | 14,718,310회 |
| 목표 달성 편당 | ⌈14,718,310 ÷ 30⌉ = ⌈490,610.3⌉ | 490,611회 |
| 손익분기점 대비 여유 | 900,000 − 633,803 | 266,197회 |

## 변경 요약 (제미나이 초안 → 배포본)
| 영역 | 초안 | 배포본 |
|---|---|---|
| 계산 | 함수 4개에 흩어짐, 반올림 규칙 없음, 부동소수 오차 그대로 | `calc()` 하나로 모음, 반올림 규칙 주석·화면 각주, 오차 정리, 0·음수·범위 초과 처리 |
| 테스트 | 없음 | 계산·페이지 43개 + 화면 동작 22개, 모두 통과 |
| 입력 | 숫자 칸만, 콤마 없음 | 천 단위 콤마 자동(커서 유지), 슬라이더 ↔ 숫자 양방향, 즉시 재계산, 칸별 오류 안내 |
| 결과 | 입력 아래 | 결과 카드를 먼저, 순이익 크게, 계산 조건 한 줄, 모바일 하단 요약 막대 |
| 공유·초기화 | 없음 | 주소에 입력값 저장, 결과 링크 복사, 초기화 |
| 접근성 | 일부 | 대비 4.5:1 이상(라이트·다크 모두 계산), aria-live, 44px 터치, 포커스 링, 건너뛰기 링크, reduced-motion |
| 반응형·인쇄 | 표 가로 스크롤 | 좁은 화면에서 표를 카드처럼 쌓아 가로 스크롤 0, safe-area, 인쇄 시 결과 카드만 |
| SEO | SoftwareApplication, FAQ 4개, 예시 주소 | WebApplication + FAQPage, FAQ 8개(화면과 같은 글), OG 이미지·Twitter 카드, robots·sitemap, 아이콘(404 방지) |
| 외부 요청 | 없음(보장 장치 없음) | CSP로 외부 연결 차단 |
| 제휴 | 헤더 아래 특정 브랜드 버튼, rel="noopener sponsored" | 결과 카드 안 제휴 카드 1개(ElevenLabs PartnerStack 링크 연결, 2026-12-13), rel="sponsored nofollow noopener", 대가성 고지 |
| 문구 | 제목에 플랫폼 상표, "2026-12-15 확인 기준", "RPM 2~3배" 등 근거 없는 수치 | 제목·헤더 상표 제거, 모든 수치에 '가정값·수정 가능', 근거 없는 문구 삭제, 광고 자리 상자 삭제 |

## 배포 3단계
1. 저장소: GitHub에서 공개 저장소 `shortsrpm`을 만들고, 이 폴더의 필수 파일(.nojekyll 포함)을 저장소 맨 위에 올려요.
2. Pages(완료, 2026-12-16): **https://moonjun-hyeok.github.io/shortsrpm/** 에서 열려요. 이 저장소는 `gh-pages` 브랜치를 소스로 배포 중이에요(build_type legacy, .nojekyll 적용). 글을 고칠 때는 `main`에 커밋한 뒤 `git push origin main:gh-pages`로 `gh-pages`도 같이 밀어 주세요.
3. Search Console: URL 접두어 속성으로 `https://<사용자명>.github.io/shortsrpm/` 추가 → HTML 태그 방식이면 index.html `<head>`에 받은 meta 태그를 넣어 다시 올리고 확인 → Sitemaps에 `sitemap.xml` 제출 → URL 검사에서 색인 생성 요청.
