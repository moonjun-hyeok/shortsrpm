// ShortsRPM 테스트 — 실행: node tests.mjs  (의존성 없음, Node 18 이상)
// index.html 안의 CALC:START ~ CALC:END 구간을 그대로 잘라 실행하므로, 배포되는 코드 자체를 검사해요.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const DIR = dirname(fileURLToPath(import.meta.url));
const HTML = readFileSync(join(DIR, 'index.html'), 'utf8');
const block = HTML.slice(HTML.indexOf('/* ====='), HTML.indexOf('/* CALC:END */'));
assert.ok(block.includes('CALC:START'), 'CALC 구간을 찾지 못함');
const S = new Function(block + '\nreturn SHORTSRPM;')();
const D = S.DEFAULTS;
const base = (over = {}) => ({ views: D.views, videos: D.videos, rpm: D.rpm, fx: D.fx, cost: D.cost, target: D.target, ...over });

let pass = 0, fail = 0; const results = [];
function test(name, fn) {
  try { fn(); pass++; results.push(`  ✓ ${name}`); }
  catch (e) { fail++; results.push(`  ✗ ${name}\n      ${e.message.split('\n').join('\n      ')}`); }
}
// 결정적 의사난수 (테스트 재현용)
let seed = 20261215; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

/* ---------------- A. 계산 정확성 (calc) ---------------- */
test('A01 기본값 검산표와 일치 (900,000회 · 63,900원 · 18,900원 · 29.6% · BEP 633,803 · 목표 14,718,310)', () => {
  const r = S.calc(base());
  assert.equal(r.ok, true);
  assert.equal(r.totalViews, 900000);
  assert.equal(r.rpmKrw, 71);
  assert.equal(r.grossUsd, 45);
  assert.equal(r.grossKrw, 63900);
  assert.equal(r.netKrw, 18900);
  assert.equal(r.marginPct, 29.6);
  assert.equal(r.bepViews, 633803);
  assert.equal(r.bepPerVideo, 21127);
  assert.equal(r.targetViews, 14718310);
  assert.equal(r.targetPerVideo, 490611);
  assert.equal(r.status, 'profit');
  assert.equal(r.viewsOverBep, 266197);
});
test('A02 조회수 0: 총수익 0원, 순이익 -고정비, 순이익률 없음, 적자', () => {
  const r = S.calc(base({ views: 0 }));
  assert.equal(r.grossKrw, 0); assert.equal(r.netKrw, -45000); assert.equal(r.marginPct, null);
  assert.equal(r.status, 'loss'); assert.equal(r.bepViews, 633803);
});
test('A03 고정비 0: 손익분기점 0회, 순이익 = 총수익, 순이익률 100%', () => {
  const r = S.calc(base({ cost: 0 }));
  assert.equal(r.bepViews, 0); assert.equal(r.bepPerVideo, 0); assert.equal(r.netKrw, 63900); assert.equal(r.marginPct, 100);
});
test('A04 RPM 0: 손익분기점 계산 불가(null)와 사유 표시', () => {
  const r = S.calc(base({ rpm: 0 }));
  assert.equal(r.ok, true); assert.equal(r.grossKrw, 0); assert.equal(r.bepViews, null);
  assert.equal(r.targetViews, null); assert.equal(r.limitNote, 'zero-rpm');
});
test('A05 RPM 0 · 고정비 0 · 목표 0: 필요 조회수 0회', () => {
  const r = S.calc(base({ rpm: 0, cost: 0, target: 0 }));
  assert.equal(r.bepViews, 0); assert.equal(r.targetViews, 0); assert.equal(r.status, 'even');
});
test('A06 음수 조회수·고정비·목표는 오류', () => {
  for (const k of ['views', 'cost', 'target']) {
    const r = S.calc(base({ [k]: -1 }));
    assert.equal(r.ok, false, k); assert.match(r.errors[k], /0 이상/);
  }
});
test('A07 음수·0 환율, 음수 RPM, 0편 업로드는 오류', () => {
  assert.match(S.calc(base({ fx: 0 })).errors.fx, /0보다 커야/);
  assert.match(S.calc(base({ fx: -1420 })).errors.fx, /0보다 커야/);
  assert.match(S.calc(base({ rpm: -0.01 })).errors.rpm, /0 이상/);
  assert.match(S.calc(base({ videos: 0 })).errors.videos, /0보다 커야/);
});
test('A08 빈 값·숫자 아닌 값은 오류 (여러 칸 동시에)', () => {
  const r = S.calc(base({ views: '', rpm: 'abc', fx: '1.2.3' }));
  assert.equal(r.ok, false);
  assert.match(r.errors.views, /입력해 주세요/); assert.match(r.errors.rpm, /숫자만/); assert.match(r.errors.fx, /숫자만/);
});
test('A09 소수 입력: 1,500.5회 × 2편, RPM 0.123, 환율 1,350.5 → 498.5006…원 → 499원', () => {
  const r = S.calc(base({ views: '1,500.5', videos: 2, rpm: 0.123, fx: 1350.5, cost: 0 }));
  assert.equal(r.totalViews, 3001);
  assert.ok(Math.abs(r.grossKrwExact - 498.5006115) < 1e-9);
  assert.equal(r.grossKrw, 499); assert.equal(r.netKrw, 499);
});
test('A10 원화 반올림: 정확히 0.5원은 올림, 0.49999원은 버림', () => {
  assert.equal(S.calc(base({ views: 1000, videos: 1, rpm: 0.001, fx: 500, cost: 0 })).grossKrw, 1);   // 0.5원
  assert.equal(S.calc(base({ views: 1000, videos: 1, rpm: 0.001, fx: 499.99, cost: 0 })).grossKrw, 0); // 0.49999원
  assert.equal(S.roundWon(-0.5), -1); assert.equal(S.roundWon(2.5), 3); assert.equal(S.roundWon(-2.4), -2);
});
test('A11 부동소수 오차: 0.07 × 1,420 = 99.4원 → 고정비 99,400원의 BEP는 정확히 1,000,000회', () => {
  const r = S.calc(base({ rpm: 0.07, fx: 1420, cost: 99400 }));
  assert.equal(r.rpmKrw, 99.4); assert.equal(r.bepViews, 1000000);
});
test('A12 부동소수 오차: 1,000회 × 0.29 × 1,000 = 290원 (290.00000000000006 아님)', () => {
  const r = S.calc(base({ views: 1000, videos: 1, rpm: 0.29, fx: 1000, cost: 0 }));
  assert.equal(r.grossKrwExact, 290); assert.equal(r.grossKrw, 290);
});
test('A13 고정비·목표 소수 입력은 1원 단위 반올림 (45,000.5 → 45,001 / 45,000.4 → 45,000)', () => {
  assert.equal(S.calc(base({ cost: 45000.5 })).input.cost, 45001);
  assert.equal(S.calc(base({ cost: 45000.4 })).input.cost, 45000);
  assert.equal(S.calc(base({ target: '999,999.5' })).input.target, 1000000);
});
test('A14 경계값: 최댓값은 통과, 최댓값 초과는 오류', () => {
  assert.equal(S.calc(base({ views: 1e9, videos: 1000, rpm: 100, fx: 10000, cost: 1e10, target: 1e11 })).ok, true);
  const bad = { views: 1e9 + 1, videos: 1000.01, rpm: 100.001, fx: 10000.01, cost: 1e10 + 1, target: 1e11 + 1 };
  for (const [k, v] of Object.entries(bad)) assert.match(S.calc(base({ [k]: v })).errors[k] || '', /이하로/, k);
});
test('A15 경계값: 업로드 0.01편(아주 작은 양수)과 조회수 0은 통과', () => {
  const r = S.calc(base({ views: 0, videos: 0.01 }));
  assert.equal(r.ok, true); assert.equal(r.bepPerVideo, Math.ceil(633803 / 0.01));
});
test('A16 아주 큰 값: 10억회 × 1,000편 × $100 × 10,000원 = 1,000조 원을 정수로 정확히', () => {
  const r = S.calc(base({ views: 1e9, videos: 1000, rpm: 100, fx: 10000, cost: 1e10, target: 0 }));
  assert.equal(r.totalViews, 1e12); assert.equal(r.grossKrw, 1e15); assert.equal(r.netKrw, 1e15 - 1e10);
  assert.ok(Number.isSafeInteger(r.grossKrw));
});
test('A17 계산 범위 초과: 필요 조회수가 2^53을 넘으면 null과 overflow 표시', () => {
  const r = S.calc(base({ rpm: 0.000001, fx: 0.01, cost: 1e10, target: 1e11 }));
  assert.equal(r.ok, true); assert.equal(r.bepViews, null); assert.equal(r.targetViews, null); assert.equal(r.limitNote, 'overflow');
});
test('A18 BEP 역산 (300개 조합): BEP 조회수에서 총수익 ≥ 고정비, 1회 적으면 총수익 < 고정비', () => {
  for (let i = 0; i < 300; i++) {
    const rpm = Math.round(rnd() * 2000) / 1000 + 0.001, fx = Math.round(800 + rnd() * 1200), cost = Math.round(rnd() * 2e6);
    const r = S.calc(base({ rpm, fx, cost }));
    const at = S.calc(base({ views: r.bepViews, videos: 1, rpm, fx, cost }));
    assert.ok(at.grossKrwExact >= cost - 1e-6, `at BEP rpm=${rpm} fx=${fx} cost=${cost}`);
    assert.ok(at.netKrw >= 0, `net at BEP rpm=${rpm} fx=${fx} cost=${cost}`);
    if (r.bepViews > 0) {
      const below = S.calc(base({ views: r.bepViews - 1, videos: 1, rpm, fx, cost }));
      assert.ok(below.grossKrwExact < cost, `below BEP rpm=${rpm} fx=${fx} cost=${cost}`);
    }
  }
});
test('A19 목표 조회수 역산 (300개 조합): 그 조회수면 순이익 ≥ 목표, 1회 적으면 반올림 전 수익 < 고정비+목표', () => {
  for (let i = 0; i < 300; i++) {
    const rpm = Math.round(rnd() * 2000) / 1000 + 0.001, fx = Math.round(800 + rnd() * 1200);
    const cost = Math.round(rnd() * 5e5), target = Math.round(rnd() * 5e6);
    const r = S.calc(base({ rpm, fx, cost, target }));
    const at = S.calc(base({ views: r.targetViews, videos: 1, rpm, fx, cost, target }));
    assert.ok(at.netKrw >= target, `rpm=${rpm} fx=${fx}`);
    if (r.targetViews > 0) assert.ok(S.calc(base({ views: r.targetViews - 1, videos: 1, rpm, fx, cost, target })).grossKrwExact < cost + target);
  }
});
test('A20 편당 필요 조회수는 올림: 편당×편수 ≥ 월 필요, (편당−1)×편수 < 월 필요', () => {
  for (const videos of [1, 3, 7, 30, 31, 4.5]) {
    const r = S.calc(base({ videos }));
    assert.ok(r.bepPerVideo * videos >= r.bepViews && (r.bepPerVideo - 1) * videos < r.bepViews, `videos=${videos}`);
    assert.ok(r.targetPerVideo * videos >= r.targetViews && (r.targetPerVideo - 1) * videos < r.targetViews);
  }
});
test('A21 화면 숫자끼리 항상 맞음: 순이익 = 반올림 총수익 − 고정비 (500개 조합)', () => {
  for (let i = 0; i < 500; i++) {
    const r = S.calc(base({ views: Math.round(rnd() * 1e6 * 100) / 100, videos: 1 + Math.floor(rnd() * 60), rpm: Math.round(rnd() * 1000) / 1000, fx: 900 + Math.round(rnd() * 900 * 100) / 100, cost: rnd() * 3e5 }));
    assert.equal(r.netKrw, r.grossKrw - r.input.cost); assert.ok(Number.isInteger(r.grossKrw));
  }
});
test('A22 적자 순이익률은 음수, 소수 첫째 자리 반올림 (−36,100 ÷ 63,900 = −56.5%)', () => {
  const r = S.calc(base({ cost: 100000 }));
  assert.equal(r.netKrw, -36100); assert.equal(r.marginPct, -56.5); assert.equal(r.status, 'loss'); assert.equal(r.viewsOverBep, 900000 - 1408451);
});
test('A23 본전: 총수익과 고정비가 같으면 status=even, 순이익 0원', () => {
  const r = S.calc(base({ cost: 63900 }));
  assert.equal(r.netKrw, 0); assert.equal(r.status, 'even'); assert.equal(r.bepViews, 900000);
});
test('A24 목표 달성 여부: 이미 목표 이상이면 targetReached = true', () => {
  assert.equal(S.calc(base({ target: 18900 })).targetReached, true);
  assert.equal(S.calc(base({ target: 18901 })).targetReached, false);
});
test('A25 입력 객체를 바꾸지 않고, 같은 입력엔 같은 결과 (순수 함수)', () => {
  const inp = base(); const copy = JSON.stringify(inp);
  const a = S.calc(inp), b = S.calc(inp);
  assert.equal(JSON.stringify(inp), copy); assert.deepEqual(a, b);
});

/* ---------------- B. 숫자 입력·표시 ---------------- */
test('B01 parseNum: 콤마·전각 숫자·공백 허용, 잘못된 형식은 NaN', () => {
  assert.equal(S.parseNum('1,234.5'), 1234.5); assert.equal(S.parseNum('１２３'), 123); assert.equal(S.parseNum(' 45 000 '), 45000);
  assert.equal(S.parseNum('-5'), -5); assert.ok(Number.isNaN(S.parseNum(''))); assert.ok(Number.isNaN(S.parseNum('1.2.3')));
  assert.ok(Number.isNaN(S.parseNum('1e5'))); assert.equal(S.parseNum('.5'), 0.5);
});
test('B02 formatTyping: 천 단위 콤마 자동, 앞자리 0·문자·음수 기호 제거, 소수 자릿수 제한', () => {
  assert.equal(S.formatTyping('1234567', 0), '1,234,567');
  assert.equal(S.formatTyping('0012', 0), '12');
  assert.equal(S.formatTyping('-500', 0), '500');
  assert.equal(S.formatTyping('abc12', 0), '12');
  assert.equal(S.formatTyping('1.5', 0), '15');
  assert.equal(S.formatTyping('12.3456', 3), '12.345');
  assert.equal(S.formatTyping('1.', 3), '1.');
  assert.equal(S.formatTyping('.5', 3), '0.5');
  assert.equal(S.formatTyping('1,2,3,4', 0), '1,234');
  assert.equal(S.formatTyping('１２３４', 0), '1,234');
  assert.equal(S.formatTyping('', 0), '');
});
test('B03 표시 형식: 원·회·달러·부호', () => {
  assert.equal(S.fmtWon(63900), '63,900원'); assert.equal(S.fmtViews(14718310), '14,718,310회');
  assert.equal(S.fmtSignedWon(18900), '+18,900원'); assert.equal(S.fmtSignedWon(-36100), '-36,100원'); assert.equal(S.fmtSignedWon(0), '0원');
  assert.equal(S.fmtUsd(45), '$45.00'); assert.equal(S.fmtUsd(0.005), '$0.01'); assert.equal(S.fmtUsd(1234567.891), '$1,234,567.89');
  assert.equal(S.fmtNum(-0.4), '0'); assert.equal(S.fmtNum(633802.8169, 1), '633,802.8'); assert.equal(S.fmtNum(1e15), '1,000,000,000,000,000');
});

/* ---------------- C. 결과 공유 링크 ---------------- */
test('C01 링크 왕복: 상태 → 쿼리 → 상태 → 같은 계산 결과', () => {
  const st = { p: 'tiktok', r: 'us', views: '50,000', videos: 25, rpm: 0.65, fx: 1420, cost: 95000, target: 2000000 };
  const q = S.toQuery(st); assert.equal(q, '?p=tiktok&r=us&v=50000&n=25&rpm=0.65&fx=1420&c=95000&t=2000000');
  const back = S.fromQuery(q); assert.equal(back.fromUrl, true);
  assert.deepEqual(S.calc(back), S.calc(st));
});
test('C02 잘못된 링크: 모르는 플랫폼은 기본값, 숫자 아닌 값은 그대로 두어 오류로 보여 줌', () => {
  const s = S.fromQuery('?p=hack&r=mars&v=abc&rpm=-1&x=1');
  assert.equal(s.p, 'youtube'); assert.equal(s.r, 'kr'); assert.equal(s.views, 'abc');
  const r = S.calc(s); assert.equal(r.ok, false); assert.ok(r.errors.views && r.errors.rpm);
});
test('C03 링크에 RPM이 없으면 고른 플랫폼·국가의 가정 RPM 사용, 빈 링크는 기본값', () => {
  assert.equal(S.fromQuery('?p=tiktok&r=us').rpm, 0.65);
  const e = S.fromQuery(''); assert.equal(e.fromUrl, false); assert.equal(e.rpm, 0.05); assert.deepEqual(S.calc(e), S.calc(base()));
});
test('C04 비교표 기본: 유튜브 쇼츠·한국 100만 회 = 71,000원, 틱톡·미국 = 923,000원', () => {
  const g = (rpm) => S.calc({ views: 1e6, videos: 1, rpm, fx: 1420, cost: 45000, target: 0 }).grossKrw;
  assert.equal(g(S.RPM_PRESETS.youtube.regions.kr), 71000); assert.equal(g(S.RPM_PRESETS.tiktok.regions.us), 923000);
});

/* ---------------- H. 페이지(HTML) 점검 ---------------- */
const textOf = (s) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
test('H01 h1은 1개, 제목 단계는 건너뛰지 않음 (h1 → h2 → h3)', () => {
  const hs = [...HTML.matchAll(/<h([1-6])\b/g)].map((m) => +m[1]);
  assert.equal(hs.filter((h) => h === 1).length, 1); assert.equal(hs[0], 1);
  for (let i = 1; i < hs.length; i++) assert.ok(hs[i] - hs[i - 1] <= 1, `h${hs[i - 1]} 다음 h${hs[i]}`);
});
test('H02 JSON-LD: WebApplication + FAQPage, 질문 8개가 화면 FAQ와 글자까지 같음', () => {
  const ld = JSON.parse(HTML.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const types = ld['@graph'].map((x) => x['@type']); assert.deepEqual(types, ['WebApplication', 'FAQPage']);
  const qa = ld['@graph'][1].mainEntity; assert.equal(qa.length, 8);
  const vis = [...HTML.matchAll(/<details><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p><\/details>/g)];
  assert.equal(vis.length, 8);
  qa.forEach((q, i) => { assert.equal(q.name, textOf(vis[i][1])); assert.equal(q.acceptedAnswer.text, textOf(vis[i][2])); });
});
test('H03 외부 요청 0: 외부 스크립트·스타일·폰트·이미지·fetch 없음, CSP로 차단', () => {
  assert.ok(!/<script[^>]+src=/i.test(HTML), 'script src');
  assert.ok(!/<link[^>]+rel="(stylesheet|preload|preconnect|dns-prefetch|modulepreload|manifest)"/i.test(HTML), 'link');
  assert.ok(!/<(img|iframe|video|audio|source|embed|object)\b/i.test(HTML), 'media tag');
  assert.ok(!/@import|url\(\s*['"]?https?:/i.test(HTML), 'css import/url');
  assert.ok(!/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|import\(/.test(HTML), 'network api');
  const csp = HTML.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(csp, /default-src 'none'/); assert.match(csp, /connect-src 'none'/);
});
test('H04 SEO 메타 모두 있음, 제목·헤더에 플랫폼 상표 없음', () => {
  for (const re of [/<title>[^<]+<\/title>/, /name="description"/, /rel="canonical" href="https:\/\//, /property="og:title"/, /property="og:description"/,
    /property="og:url"/, /property="og:image" content="https:\/\/[^"]+\/og\.png"/, /property="og:image:alt"/, /name="twitter:card" content="summary_large_image"/,
    /name="twitter:title"/, /name="twitter:image"/]) assert.match(HTML, re);
  const tm = /유튜브|YouTube|틱톡|TikTok|인스타|Instagram|릴스|Reels/i;
  const title = HTML.match(/<title>([^<]+)<\/title>/)[1];
  const header = HTML.match(/<header class="site-header">([\s\S]*?)<\/header>/)[1];
  const h1 = HTML.match(/<h1>([\s\S]*?)<\/h1>/)[1];
  for (const [n, t] of [['title', title], ['header', header], ['h1', h1], ['og:title', HTML.match(/og:title" content="([^"]+)"/)[1]]]) assert.ok(!tm.test(t), `${n}: ${t}`);
});
test('H05 제휴 카드: 결과 카드 안에 1개, rel="sponsored nofollow noopener", 대가성 고지 한 줄', () => {
  const rels = [...HTML.matchAll(/rel="sponsored nofollow noopener"/g)]; assert.equal(rels.length, 1);
  const result = HTML.slice(HTML.indexOf('id="result"'), HTML.indexOf('id="inputs"'));
  assert.match(result, /id="affLink"[^>]*rel="sponsored nofollow noopener"/);
  assert.match(result, /class="disclosure">이 링크는 제휴 링크라/);
});
test('H06 id 중복 없음, label·aria·#링크가 가리키는 대상이 모두 있음 (깨진 안쪽 링크 0)', () => {
  const ids = [...HTML.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, '중복 id');
  const refs = [...HTML.matchAll(/(?:for|aria-labelledby|aria-describedby)="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/));
  refs.push(...[...HTML.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]));
  for (const r of refs) assert.ok(ids.includes(r), `없는 대상: ${r}`);
  for (const k of S.KEYS) assert.ok(ids.includes(k) && ids.includes(k + '-range') && ids.includes(k + '-err'), k);
});
test('H07 HTML에 미리 적힌 기본 결과 숫자 = calc(기본값) (JS 꺼져도 맞는 숫자)', () => {
  const r = S.calc(base()); const pick = (id) => textOf(HTML.match(new RegExp(`id="${id}">([^<]*)<`))[1]);
  assert.equal(pick('outNet'), S.fmtSignedWon(r.netKrw)); assert.equal(pick('outGross'), S.fmtWon(r.grossKrw));
  assert.equal(pick('outBep'), S.fmtViews(r.bepViews)); assert.equal(pick('outTarget'), S.fmtViews(r.targetViews));
  assert.equal(pick('outRpmKrw'), S.fmtNum(r.rpmKrw, 2) + '원');
  assert.ok(pick('outStatus').includes(S.fmtViews(r.viewsOverBep)));
  assert.equal(pick('outBepSub'), `편당 ${S.fmtViews(r.bepPerVideo)} (월 30편 기준)`);
});
test('H08 robots.txt·sitemap.xml 내용과 canonical 일치, 참조한 로컬 파일 모두 있음 (404 없음)', () => {
  const canon = HTML.match(/rel="canonical" href="([^"]+)"/)[1];
  const robots = readFileSync(join(DIR, 'robots.txt'), 'utf8'); const sm = readFileSync(join(DIR, 'sitemap.xml'), 'utf8');
  assert.match(robots, /User-agent: \*/); assert.ok(robots.includes(`Sitemap: ${canon}sitemap.xml`));
  assert.ok(sm.includes(`<loc>${canon}</loc>`));
  for (const f of ['og.png', 'apple-touch-icon.png', '.nojekyll']) assert.ok(existsSync(join(DIR, f)), f);
  const local = [...HTML.matchAll(/(?:href|src)="(?!https?:|#|data:|\.\/")([^"]+)"/g)].map((m) => m[1]);
  for (const f of local) assert.ok(existsSync(join(DIR, f)), `없는 파일: ${f}`);
});
test('H09 가정값 표시: RPM·환율·고정비 칸에 "가정값·수정 가능", 비교표·시나리오에도 가정값 안내', () => {
  for (const k of ['rpm', 'fx', 'cost']) assert.match(HTML, new RegExp(`<label for="${k}">[^\\n]*가정값·수정 가능`), k);
  assert.match(HTML, /표의 RPM은 계산 예시를 위한 가정값/); assert.match(HTML, /예시 시나리오 \(가정값\)/);
  assert.ok(!/확인 기준/.test(HTML), '확인되지 않은 "확인 기준" 문구');
});
test('H10 반올림 규칙이 코드 주석과 화면 각주 모두에 있음', () => {
  assert.match(block, /\[원화 반올림 규칙\]/);
  assert.match(HTML, /id="roundNote">\* 반올림 규칙: 월 총수익\(원\)만 마지막에 1원 단위로 반올림/);
});
test('H11 접근성·반응형 장치: aria-live, reduced-motion, print, safe-area, 44px, 포커스 링, 16px 입력', () => {
  assert.match(HTML, /id="live" aria-live="polite"/); assert.match(HTML, /prefers-reduced-motion: reduce/);
  assert.match(HTML, /@media print/); assert.match(HTML, /env\(safe-area-inset-bottom/); assert.match(HTML, /viewport-fit=cover/);
  assert.match(HTML, /min-height: 44px/); assert.match(HTML, /:focus-visible \{ outline: 3px/);
  assert.match(HTML, /font-size: 1rem; \/\* 16px 이상/); assert.ok(!/tabindex="[1-9]/.test(HTML), '양수 tabindex 금지');
});

console.log(`ShortsRPM tests — ${new Date().toISOString()} — node ${process.version}`);
console.log(results.join('\n'));
console.log(`\n${pass} passed, ${fail} failed, ${pass + fail} total`);
process.exit(fail ? 1 : 0);
