// [분류 3] 회귀·문구 시험 — 공개판(a4f253d)에서 바로잡은 문구, 기준 시점 표시, 판본 일치, 외부 전송 코드 없음.
import test from "node:test";
import assert from "node:assert/strict";
import { E, ev, src, shownText, amountsIn } from "./_load.mjs";

const FILES = ["app.js", "engine.js", "index.html"];

test("판례 인용: 원문으로 확인하지 못한 사건번호·판례 표현이 남아 있지 않다", () => {
  for (const f of FILES) {
    const t = src(f);
    assert.ok(!/\d{4}\s?(두|누|구합|도|다)\s?\d{3,}/.test(t), `${f}: 사건번호`);
    assert.ok(!/대법원|조심\s?\d{4}|판례경고|판례/.test(t), `${f}: 판례 인용 표현`);
    assert.ok(!/연 2회 전산 사후관리|국세청 연 2회/.test(t), `${f}: 근거 없는 '연 2회' 문구`);
  }
  const text = shownText(ev("unlisted-stock", 0));
  assert.match(text, /소득세법 §17②1호/);
  assert.match(text, /상법 §341/);
  assert.match(text, /국세기본법 §14/);
});

test("대주주 기준 문구가 소득세법 시행령 §167조의8①2호와 같다", () => {
  const spec = E.FIELD_SPECS["unlisted-stock"].find((s) => s.name === "isLargeStockholder");
  // 2026-12-26 원문 대조: 40억 원은 자본시장법 시행령 §178①에 따라 거래되는 벤처기업 주식에만 적용되고, 직전 사업연도 종료일 현재 주주 1인과 기타주주 합계로 판정한다.
  assert.match(spec.label, /직전 사업연도 종료일 현재 본인·특수관계인 합산 지분 4% 이상 또는 시가총액 10억 원 이상/);
  assert.match(spec.label, /자본시장법 시행령 §178①에 따라 거래되는 벤처기업 주식만 40억 원/);
  assert.ok(!/, 벤처기업 40억 원\)/.test(spec.label), "벤처기업 전체에 40억 원을 적용하는 옛 문구");
  assert.match(src("app.js"), /직전 사업연도 종료일 현재/);
  for (const f of FILES) assert.ok(!/50억/.test(src(f)), `${f}: 50억 기준 문구`);
});

test("일괄공제·증여세액공제 문구(공개판 정정 유지)", () => {
  const sole = E.evaluateTab("unlisted-stock", { ...E.clonePresetValues("unlisted-stock", 0), childrenCount: 0, ascendantsCount: 0, hasPriorGifts: false, schemaVersion: E.SCHEMA_VERSION });
  const text = shownText(sole);
  assert.match(text, /일괄공제 5억 원/);
  assert.match(text, /상증세법 §21②|상속세 및 증여세법 제21조/);
  assert.ok(!/기납부 증여세액|납부한 증여세/.test(shownText(ev("unlisted-stock", 0))), "증여세액공제는 납부세액이 아니라 산출세액");
  assert.match(shownText(ev("unlisted-stock", 0)), /산출세액/);
});

test("기준 시점: 세 탭의 결과·요약·화면에 기준일과 가정이 보이고 2027년 참고액은 없다", () => {
  assert.equal(E.AS_OF_DATE, "2026-12-26");
  assert.match(E.BASIS_LABEL, /기준일 2026-12-26 현재 시행 법령 · 모든 거래일을 기준일로 가정/);
  for (const tab of ["burdened-gift", "corp-conversion", "unlisted-stock"]) {
    const r = ev(tab, 0);
    assert.equal(r.basisLabel, E.BASIS_LABEL);
    assert.ok(E.formatSummaryText(r).includes(E.BASIS_LABEL));
    assert.equal(E.FIELD_SPECS[tab][0].name, "timing");
  }
  const html = src("index.html");
  const css = src("tax-check.css");
  assert.match(html, /법령 기준일: 2026-12-26 \(모든 거래일을 기준일로 가정 · 2027년 이후 거래는 계산하지 않음\)/);
  assert.ok(!/2026-12-18|12월 18일/.test(html));
  assert.ok(!/2026-12-18|12월 18일/.test(css), "tax-check.css 인쇄 꼬리말에도 옛 기준일이 없어야 한다");
  // 2027년 지급분 의제배당 참고액(148,868,364원)은 만들지 않는다
  assert.ok(!shownText(ev("unlisted-stock", 0)).includes("148,868,364"));
  // 5년 누적표는 요율 고정 가정을 밝힌다
  const corp = ev("corp-conversion", 0);
  assert.match(E.formatSummaryText(corp), /5년 누적 순절감액\(전환비 차감 후, 2026년 요율 고정 가정\)/);
  assert.ok(corp.view.tables.some((t) => /5년 누적 손익분기 \(2026년 요율·세율이 5년간 그대로라고 가정\)/.test(t.title)));
});

test("수증자별 증여세액공제 한도(§28② 후단): 총액 한도와 같을 때만 계산한다는 점을 결과에 밝힌다", () => {
  assert.match(shownText(ev("unlisted-stock", 0)), /증여세액공제는 총액 한도와 수증자별 한도\(산출세액 × 각자 증여 과세표준 ÷ 총 과세표준\)가 같을 때만 계산합니다/);
  assert.match(src("engine.js"), /수증자별 증여세액공제 한도\(상증세법 §28② 후단\)가 총액 한도와 달라 상속인별 자료로 계산해야 합니다/);
});

test("판본 일치: index.html(data-schema-version·템플릿·가드) → app.js → engine.js 주소와 구조 버전이 같은 문자열이다", () => {
  const v = E.SCHEMA_VERSION;
  assert.match(v, /^\d{8}[a-z]$/);
  const html = src("index.html");
  assert.ok(html.includes(`data-schema-version="${v}"`));
  assert.ok(html.includes(`id="result-template" data-schema-version="${v}"`));
  assert.ok(html.includes(`const EXPECTED = "${v}";`));
  assert.ok(html.includes(`src="./app.js?v=${v}"`));
  assert.ok(html.includes(`href="./tax-check.css?v=${v}"`));
  const app = src("app.js");
  assert.ok(app.includes(`from "./engine.js?v=${v}"`));
  assert.ok(app.includes(`const APP_SCHEMA_VERSION = "${v}";`));
  assert.match(app, /E\.SCHEMA_VERSION === APP_SCHEMA_VERSION/);
  assert.match(app, /htmlVersion === APP_SCHEMA_VERSION/);
  assert.match(app, /templateVersion === APP_SCHEMA_VERSION/);
});

test("화면 배치: 엔진의 모든 입력 칸이 화면 묶음에 한 번씩 들어 있고 옛 칸은 없다", () => {
  const app = src("app.js");
  const block = app.slice(app.indexOf("const FORM_SECTIONS"), app.indexOf("const SPEC ="));
  for (const tab of ["burdened-gift", "corp-conversion", "unlisted-stock"]) {
    const a = block.indexOf(`"${tab}": [`);
    const next = ["burdened-gift", "corp-conversion", "unlisted-stock"].map((t) => block.indexOf(`"${t}": [`)).filter((i) => i > a).sort((x, y) => x - y)[0] ?? block.length;
    const part = block.slice(a, next);
    for (const spec of E.FIELD_SPECS[tab]) {
      assert.equal(part.split(`"${spec.name}"`).length - 1, 1, `${tab}: ${spec.name}`);
    }
  }
  for (const gone of ["futureSalePrice", "doneeHoldingYears", "priorGiftAmount", "priorGiftTax", "priorGiftTotalBase", "priorGiftPaidTax", "propertyAcqValue", "deceasedChildrenWithHeirs", "debtsAndFuneral"]) {
    assert.ok(!app.includes(gone), `app.js: 옛 칸 ${gone}`);
    assert.ok(!src("engine.js").includes(gone), `engine.js: 옛 칸 ${gone}`);
  }
});

test("입력 상태: 세액을 좌우하는 선택 칸은 기본값 없이 미선택에서 시작한다", () => {
  for (const tab of ["burdened-gift", "corp-conversion", "unlisted-stock"]) {
    for (const spec of E.FIELD_SPECS[tab]) assert.ok(!("default" in spec), `${tab}.${spec.name} 에 기본값이 있다`);
    assert.deepEqual(E.activeFieldNames(tab, {}).includes("timing"), true);
  }
  const app = src("app.js");
  assert.match(app, /state\.valuesByTab\[state\.tabId\] = \{\}; \/\/ 전부 미입력·미선택/);
  assert.ok(!/type: "checkbox"|type="checkbox"/.test(app), "체크박스(미선택과 아니오를 못 가림)를 쓰지 않는다");
});

test("차단 문구: 금액 자리에 '계산 범위 밖 — 상담 필요'와 이유, 상담 링크", () => {
  assert.equal(E.STATUS_TEXT.out_of_scope, "계산 범위 밖 — 상담 필요");
  const r = ev("corp-conversion", 1);
  const b = r.view.blocked.find((x) => x.status === "out_of_scope");
  assert.ok(b && b.reason.length > 10);
  assert.match(r.contactUrl, /^\/contact\/apply\//);
  assert.match(src("app.js"), /b\.status === "out_of_scope" \? el\("a", \{ href: contactHref, text: "상담 신청" \}\)/);
});

test("입력값을 밖으로 보내거나 저장하는 코드가 없다", () => {
  for (const f of ["app.js", "engine.js"]) {
    const t = src(f);
    assert.ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|document\.cookie|new Image\(|\.src\s*=/.test(t), `${f}: 전송·저장 코드`);
    assert.ok(!/https?:\/\/(?!finance-fixer\.net)/.test(t), `${f}: 외부 주소`);
  }
  // 주소창에는 탭 이름만 남긴다(입력값 없음)
  const app = src("app.js");
  assert.equal((app.match(/searchParams\.set\(/g) || []).length, 1);
  assert.match(app, /url\.searchParams\.set\("tab", tabId\)/);
});

test("세율·공제액: 원문 확인 없이 바꾼 법정 수치가 없다(공개판과 같은 값)", () => {
  const R = E.RATES_2026;
  assert.equal(R.giftInheritanceTaxFloor, 500_000); // 상증세법 §25②·§55② (2026-12-20 원문 확인)
  assert.deepEqual(E.GIFT_DEDUCTIONS, { 배우자: 600_000_000, 성년직계비속: 50_000_000, 미성년직계비속: 20_000_000, 직계존속: 50_000_000, 기타친족: 10_000_000 });
  assert.equal(E.calcGiftInheritanceTax(100_000_000).tax, 10_000_000);
  assert.equal(E.calcGiftInheritanceTax(500_000_000).tax, 90_000_000);
  assert.equal(E.calcGiftInheritanceTax(1_000_000_000).tax, 240_000_000);
  assert.equal(E.calcGiftInheritanceTax(3_000_000_000).tax, 1_040_000_000);
  assert.equal(E.calcGiftInheritanceTax(4_000_000_000).tax, 1_540_000_000);
  assert.equal(E.calcGiftInheritanceTax(499_999).tax, 0);
  assert.equal(amountsIn("1,000원 12,345,678원").length, 2);
});
