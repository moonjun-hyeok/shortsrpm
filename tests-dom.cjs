// 선택: 화면 동작 테스트 (jsdom 필요). 실행: npm i jsdom@24 && node tests-dom.cjs index.html
const { JSDOM } = require('jsdom');
const fs = require('fs');
const html = fs.readFileSync(process.argv[2], 'utf8');
function make(search) {
  const errors = [];
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://moonjun-hyeok.github.io/shortsrpm/' + (search || ''), pretendToBeVisual: true,
    beforeParse(w) { w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {} }); w.onerror = (m) => errors.push(m); } });
  dom.virtualConsole?.on?.('jsdomError', e => errors.push(String(e)));
  return { dom, w: dom.window, d: dom.window.document, errors };
}
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const t = (d, id) => d.getElementById(id).textContent;
const type = (w, el, v) => { el.value = v; el.setSelectionRange?.(v.length, v.length); el.dispatchEvent(new w.Event('input', { bubbles: true })); };

let { w, d, errors } = make('');
ok(errors.length === 0, 'D01 스크립트 오류 없이 실행 ' + errors.join(';'));
ok(t(d, 'outNet') === '+18,900원' && t(d, 'outBep') === '633,803회', 'D02 첫 화면 결과 ' + t(d, 'outNet') + ' / ' + t(d, 'outBep'));
ok(d.getElementById('views').value === '30,000' && d.getElementById('views-range').value === '30000', 'D03 숫자칸 콤마·슬라이더 초기 동기화');
type(w, d.getElementById('views'), '1000000');
ok(d.getElementById('views').value === '1,000,000' && d.getElementById('views-range').value === '1000000', 'D04 입력 → 콤마 자동 + 슬라이더 따라옴: ' + d.getElementById('views').value);
ok(t(d, 'outGross') === '2,130,000원', 'D05 입력 즉시 재계산: ' + t(d, 'outGross'));
const r = d.getElementById('views-range'); r.value = '50000'; r.dispatchEvent(new w.Event('input', { bubbles: true }));
ok(d.getElementById('views').value === '50,000' && t(d, 'outGross') === '106,500원', 'D06 슬라이더 → 숫자칸·결과: ' + d.getElementById('views').value + ' ' + t(d, 'outGross'));
type(w, d.getElementById('views'), '5000000');
ok(d.getElementById('views-range').value === '2000000', 'D07 슬라이더 범위 밖 값은 끝에 고정, 숫자는 그대로');
type(w, d.getElementById('fx'), '');
ok(d.getElementById('fx').getAttribute('aria-invalid') === 'true' && !d.getElementById('fx-err').hidden, 'D08 빈 환율 → 오류 표시·aria-invalid: ' + t(d, 'fx-err'));
type(w, d.getElementById('fx'), '1420');
d.getElementById('platform').value = 'tiktok'; d.getElementById('platform').dispatchEvent(new w.Event('change'));
ok(d.getElementById('rpm').value === '0.25', 'D09 플랫폼 바꾸면 가정 RPM 다시 채움: ' + d.getElementById('rpm').value);
type(w, d.getElementById('rpm'), '0.3');
ok(/직접 고친 값/.test(t(d, 'rpmSource')), 'D10 RPM 직접 수정 표시: ' + t(d, 'rpmSource'));
ok(d.querySelectorAll('#compareBody tr').length === 9 && d.querySelectorAll('#compareBody tr.active').length === 1, 'D11 비교표 9행, 현재 선택 1행 강조');
ok(d.querySelectorAll('#scaleBody tr').length === 5 && d.querySelectorAll('#checkBody tr').length === 10, 'D12 구간표 5행, 검산표 10행');
ok([...d.querySelectorAll('#scaleBody td')].every(td => td.dataset.label), 'D13 좁은 화면용 data-label 모두 있음');
d.querySelector('[data-preset="us"]').click();
ok(d.getElementById('region').value === 'us' && d.getElementById('rpm').value === '0.14' && d.getElementById('views').value === '80,000', 'D14 예시 시나리오 버튼');
d.getElementById('resetBtn').click();
ok(t(d, 'outNet') === '+18,900원' && d.getElementById('platform').value === 'youtube', 'D15 초기화 → 기본값');
d.getElementById('themeBtn').click();
ok(d.documentElement.dataset.theme === 'dark' && d.getElementById('themeBtn').getAttribute('aria-pressed') === 'true', 'D16 다크 모드 전환·aria-pressed');
ok(d.getElementById('affLink').getAttribute('aria-disabled') === 'true', 'D17 제휴 링크 미설정 시 자리 표시(비활성)');
await_live();
function await_live() {
  type(w, d.getElementById('cost'), '100000');
  setTimeout(() => {
    ok(/마이너스 36,100원/.test(t(d, 'live')), 'D18 aria-live 결과 읽기: ' + t(d, 'live'));
    ok(/cost|c=100000/.test(w.location.search) && /p=youtube/.test(w.location.search), 'D19 주소에 입력값 반영: ' + w.location.search);
    const s2 = make('?p=tiktok&r=us&v=50000&n=25&rpm=0.65&fx=1420&c=95000&t=2000000');
    ok(s2.d.getElementById('region').value === 'us' && t(s2.d, 'outGross') === '1,153,750원', 'D20 공유 링크로 열면 같은 결과: ' + t(s2.d, 'outGross'));
    const s3 = make('?v=-5');
    ok(!s3.d.getElementById('views-err').hidden && s3.errors.length === 0, 'D21 잘못된 링크 값은 오류로 안내, 스크립트는 안 멈춤: ' + t(s3.d, 'views-err'));
    // caret
    const v = d.getElementById('views'); v.focus(); v.value = '12345'; v.setSelectionRange(3, 3); v.dispatchEvent(new w.Event('input'));
    ok(v.value === '12,345' && v.selectionStart === 4, 'D22 콤마 삽입 뒤 커서 위치 유지: ' + v.selectionStart);
    // tab order: focusables in DOM order
    const foc = [...d.querySelectorAll('a[href],button,input,select')].filter(e => e.tabIndex >= 0 && !e.closest('[aria-hidden="true"]')).map(e => e.id || e.className || e.textContent.trim().slice(0, 10));
    console.log('  · Tab 순서: ' + foc.join(' → '));
    setTimeout(() => process.exit(), 50);
  }, 1300);
}
