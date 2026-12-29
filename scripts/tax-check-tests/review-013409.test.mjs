// [분류 5] 구현 리뷰 20261220-013409-47e8d4a424 지적 전수(P1 8건 · P2 18건) 재현·경계·실패 시험.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { E, REPO, ev, evRaw, src, st, val, shownText, won } from "./_load.mjs";

const alertsText = (r) => (r.view ? r.view.alerts.map((a) => `${a.title} ${a.body}`).join(" | ") : "");

/* ==========================================================================
 * P1 8건 (F1~F6, M1~M2)
 * ========================================================================== */

test("P1-F1: 무효화 시 결과 DOM 전체 삭제 및 @media print에서 hidden·미확정 결과 숨김 규칙 확인", () => {
  const css = src("tax-check.css");
  const printBlock = css.slice(css.indexOf("@media print"));
  assert.match(printBlock, /\.result-section\[hidden\]/);
  assert.match(printBlock, /body:not\(\.has-result\)\s*\.result-section/);
  assert.match(printBlock, /\.result-section:not\(\[hidden\]\)/);
  assert.ok(!/\.result-section\s*\{\s*display:\s*block\s*!important/.test(printBlock), "인쇄에서 hidden을 덮어쓰는 display:block !important가 없어야 한다");
  const app = src("app.js");
  const inv = app.slice(app.indexOf("function invalidateResult()"), app.indexOf("function showError("));
  for (const prop of ["resBadge", "resMeta", "resHeadline", "resSummary", "resBlocked", "resKpis", "resTables", "resAlerts", "resStatutes", "resCautions", "resRelated"]) {
    assert.ok(inv.includes(prop), `invalidateResult가 ${prop}를 비워야 한다`);
  }
  assert.match(inv, /classList\.remove\("has-result"\)/);
});

test("P1-F2: HTML·템플릿·가드·app.js·engine.js 단일 판본 키 검증", () => {
  const v = E.SCHEMA_VERSION;
  const html = src("index.html");
  const app = src("app.js");
  assert.match(html, new RegExp(`<html[^>]*data-schema-version="${v}"`));
  assert.match(html, new RegExp(`<main[^>]*data-schema-version="${v}"`));
  assert.match(html, new RegExp(`<template id="result-template" data-schema-version="${v}">`));
  assert.match(html, /<section class="result-section" id="result-section" aria-live="polite" hidden><\/section>/);
  assert.match(html, new RegExp(`const EXPECTED = "${v}"`));
  assert.match(app, /dataset\.appSchemaVersion = APP_SCHEMA_VERSION/);
  assert.match(app, /dataset\.engineSchemaVersion = E\.SCHEMA_VERSION/);
  assert.equal(E.evaluateTab("corp-conversion", { ...E.clonePresetValues("corp-conversion", 1), schemaVersion: "20261220a" }).status, "version_mismatch");
});

test("P1-F3: 다른 직계존속 등 같은 친족 그룹 기사용 증여재산공제 차감 및 한도 초과 검증(상증세법 §53)", () => {
  // 01 상가 시가 1억, 취득가 5천만, 경비·채무 0.
  // 조부에게 10년 내 5천만 원 공제를 이미 사용한 경우: 공제 잔액 0 → 과표 1억 → 산출 1천만 → 신고공제 3% 후 9,700,000 + 취득세 4,000,000 = 13,700,000
  // 일반양도: 차익 5천만 − 장특공 20%(1천만) − 기본공제 250만 = 3,750만 → 산출 4,365,000 → 지방세 포함 4,801,500 + 취득세 4,600,000 = 9,401,500
  const base = { marketPrice: 100_000_000, acqPrice: 50_000_000, expenses: 0, debt: 0 };
  const unused = ev("burdened-gift", 2, { ...base, priorDeductionUsed: 0 });
  assert.equal(val(unused, "total.simple").total, 8_850_000);
  assert.equal(val(unused, "total.sale").total, 9_401_500);
  assert.equal(val(unused, "best").id, "simple");

  const exhausted = ev("burdened-gift", 2, { ...base, priorDeductionUsed: 50_000_000 });
  assert.equal(val(exhausted, "gift.simple").totalDeduction, 0);
  assert.equal(val(exhausted, "gift.simple").finalTax, 9_700_000);
  assert.equal(val(exhausted, "total.simple").total, 13_700_000);
  assert.equal(val(exhausted, "best").id, "sale");

  // 일부 사용(3천만): 잔액 2천만 공제 → 과표 8천만 → 산출 800만 → 신고공제 후 7,760,000 + 취득 4,000,000 = 11,760,000
  const partial = ev("burdened-gift", 2, { ...base, priorDeductionUsed: 30_000_000 });
  assert.equal(val(partial, "gift.simple").totalDeduction, 20_000_000);
  assert.equal(val(partial, "total.simple").total, 11_760_000);

  // 미입력은 0으로 가정하지 않고 입력 필요
  const missing = ev("burdened-gift", 2, { ...base, priorDeductionUsed: undefined });
  assert.equal(st(missing, "gift.simple"), "need_input");
  assert.equal(st(missing, "best"), "need_input");

  // 그룹 공제 한도(5천만) 초과 입력은 입력 필요(혼인·출산 공제 제외)
  const over = ev("burdened-gift", 2, { ...base, priorDeductionUsed: 60_000_000 });
  assert.equal(st(over, "gift.simple"), "need_input");
  assert.match(over.items["gift.simple"].reason, /법정 공제 한도/);
});

test("P1-F4: 일시적 2주택 등 유상취득세 중과 제외 특례 확인·적용·차단(지방세법 §13조의2 · 시행령 §28조의2·§28조의5)", () => {
  // 01 두 번째 사례(조정 12억·85㎡ 이하)에서 수증자 기존 1주택: 특례 확인 미선택 시 유상취득세 입력 필요(단순증여는 유지)
  const unasked = ev("burdened-gift", 1, { doneePriorHomes: 1 });
  assert.equal(st(unasked, "acq.sale"), "need_input");
  assert.equal(st(unasked, "acq.burdened"), "need_input");
  assert.equal(st(unasked, "acq.simple"), "ok");
  assert.equal(st(unasked, "best"), "need_input");

  // 일시적 2주택 해당: 일반세율 3.3% 적용 → 12억 × 3.3% = 39,600,000원(칼럼과 1원 일치)
  const temp2 = ev("burdened-gift", 1, { doneePriorHomes: 1, acqPaidHeavyExempt: "일시적2주택" });
  assert.equal(val(temp2, "acq.sale").total, 39_600_000);
  assert.equal(val(temp2, "acq.paidRates").tempTwoHome, true);
  assert.match(alertsText(temp2), /일시적 2주택 유상취득세 일반세율/);

  // 해당 없음: 8.4% 중과 → 100,800,000원
  const heavy = ev("burdened-gift", 1, { doneePriorHomes: 1, acqPaidHeavyExempt: "해당없음" });
  assert.equal(val(heavy, "acq.sale").total, 100_800_000);

  // 기타 중과 제외 / 불확실: 유상취득세와 합계·비교 차단, 단순증여는 유지
  const other = ev("burdened-gift", 1, { doneePriorHomes: 1, acqPaidHeavyExempt: "기타제외" });
  assert.equal(st(other, "acq.sale"), "out_of_scope");
  assert.equal(st(other, "total.sale"), "out_of_scope");
  assert.equal(st(other, "acq.burdened"), "out_of_scope");
  assert.equal(st(other, "best"), "out_of_scope");
  assert.equal(st(other, "total.simple"), "ok");

  // 기존 2주택 이상에서는 일시적 2주택 선택 불가(need_input)
  const invalidTemp2 = ev("burdened-gift", 1, { doneePriorHomes: 2, acqPaidHeavyExempt: "일시적2주택" });
  assert.equal(st(invalidTemp2, "acq.sale"), "need_input");
});

test("P1-F5: 개인 건보 가입 유형(건보법 §6②·시행령 §9)과 소규모 임대법인 인원(법인령 §42②④) 분리", () => {
  // 비친족 상시근로자 0명이지만 친족·단기 근로자 고용으로 직장가입자인 경우: 재산보험료 0 + 법인은 소규모 판정용 0명 유지
  const base = { regionalPropertyBase: 1_000_000_000, setupCosts: 313_000_000 };
  const reg = ev("corp-conversion", 0, { ...base, ceoHealthType: "지역가입자", nonFamilyEmployees: 0 });
  const wp0 = ev("corp-conversion", 0, { ...base, ceoHealthType: "직장가입자", maxEmployeeMonthlyWage: 4_000_000, nonFamilyEmployees: 0 });
  assert.equal(val(reg, "ind").workplace, false);
  assert.equal(val(reg, "payback").fiveYearNet, 1_981_175);
  assert.equal(val(wp0, "ind").workplace, true);
  assert.equal(val(wp0, "ind").healthProp, 0);
  assert.equal(val(wp0, "payback").fiveYearNet, -2_628_165);

  // 임대업에서 비친족 상시근로자 0명 + 직장가입자 → 개인은 직장가입자, 법인은 여전히 소규모 임대법인(20% 단일)
  const rentalWp = ev("corp-conversion", 1, { ceoHealthType: "직장가입자", maxEmployeeMonthlyWage: 4_000_000, nonFamilyEmployees: 0 });
  assert.equal(val(rentalWp, "ind").workplace, true);
  assert.equal(val(rentalWp, "corp").isSmallRentalCorp, true);

  // 비친족 상시근로자 1명 + 지역가입자 조합은 개인 부담을 강제 전환하지 않고 경고 안내
  const warnCombo = ev("corp-conversion", 0, { ceoHealthType: "지역가입자", nonFamilyEmployees: 1 });
  assert.equal(val(warnCombo, "ind").workplace, false);
  assert.match(alertsText(warnCombo), /개인사업자 건강보험 가입 유형 확인 필요/);

  // 기타(겸업·피부양자)는 개인 부담 계산 범위 밖
  const other = ev("corp-conversion", 0, { ceoHealthType: "기타" });
  assert.equal(st(other, "ind"), "out_of_scope");
  assert.equal(st(other, "corp"), "ok");
  assert.equal(st(other, "payback"), "out_of_scope");
});

test("P1-F6: 배우자 단독상속 시 공제 한도(30억)와 실제 취득재산(순재산 전액, 장례비 미차감) 분리(상증세법 §19·§21② · 시행령 §17①2호)", () => {
  // 상속재산 40억, 공과금·채무 1.95억, 장례비 500만 → 과세가액 38억, 실제 취득 38.05억(장례비 미차감), 유증 0, 금융재산 5억(공제 1억)
  const r = ev("unlisted-stock", 2);
  assert.equal(st(r, "inh.p1"), "na"); // 단독상속에서는 배우자 몫 0 분할안 성립 불가
  assert.equal(val(r, "inh.p2").spouseShare, 3_805_000_000);
  assert.equal(val(r, "inh.p2").spouseDed, 3_000_000_000);
  assert.equal(val(r, "inh.p2").finalTax, 87_300_000);
  assert.equal(val(r, "inh.p2").combined12, 1_244_025_000);
  assert.equal(val(r, "inh.p3").spouseShare, 3_805_000_000);
  assert.equal(val(r, "inh.p3").spouseDed, 3_000_000_000);
  assert.equal(val(r, "inh.p3").finalTax, 87_300_000);
  assert.equal(val(r, "inh.p3").combined12, 1_244_025_000);
  // 기한 내 미등기(분할기한 미준수) 시: 1차 공제는 5억(1,008,800,000원), 실제 취득재산은 여전히 38.05억(2차 1,156,725,000원)
  const undiv = ev("unlisted-stock", 2, { spouseDividedInTime: false });
  assert.equal(val(undiv, "inh.p2").spouseDed, 500_000_000);
  assert.equal(val(undiv, "inh.p2").finalTax, 1_008_800_000);
  assert.equal(val(undiv, "inh.p2").sec2Tax, 1_156_725_000);
  assert.equal(val(undiv, "inh.p3").finalTax, 87_300_000);
});

test("P1-M1: 증여자·수증자 주택 수 질문이 1세대 기준(배우자·동일세대 합산)임을 명시한다", () => {
  const donorSpec = E.FIELD_SPECS["burdened-gift"].find((s) => s.name === "donorHomes");
  const doneeSpec = E.FIELD_SPECS["burdened-gift"].find((s) => s.name === "doneePriorHomes");
  assert.match(donorSpec.label, /1세대/);
  assert.match(donorSpec.label, /배우자·동일세대/);
  assert.match(doneeSpec.label, /1세대/);
  assert.match(doneeSpec.label, /이 주택 제외/);
  // 배우자 간 거래에서 1세대 주택 수 불일치 시 경고 안내
  const mismatch = ev("burdened-gift", 1, { relationship: "배우자", donorHomes: 2, doneePriorHomes: 0 });
  assert.match(alertsText(mismatch), /배우자 간 거래: 1세대 주택 수 일치 여부 확인/);
});

test("P1-M2: 법인전환 취득세 50% 감면 요건(부동산 공급업·소비성서비스업·조특법 §32) 확인·차단(지특법 §57조의2④)", () => {
  const base = { operatingProfit: 135_000_000, controllingShareRatio: 0.45 };
  // 충족: 2.7% → 5년 순절감 +9,447,905원 (법인 유리)
  const ok = ev("corp-conversion", 0, { ...base, acqReliefQualified: "충족" });
  assert.equal(val(ok, "init").acqTax, 27_000_000);
  assert.equal(val(ok, "payback").fiveYearNet, 9_447_905);
  assert.equal(val(ok, "payback").outcome, "corp");

  // 미충족(부동산 공급업 또는 조특법 §32 요건 미충족): 4.6% → 5년 순절감 -9,552,095원 (개인 유지 유리)
  const no = ev("corp-conversion", 0, { ...base, acqReliefQualified: "미충족" });
  assert.equal(val(no, "init").acqTax, 46_000_000);
  assert.equal(val(no, "payback").fiveYearNet, -9_552_095);
  assert.equal(val(no, "payback").outcome, "ind");
  assert.match(alertsText(no), /취득세 50% 감면 미적용/);

  // 불확실: 초기비용·손익분기 차단
  const unsure = ev("corp-conversion", 0, { ...base, acqReliefQualified: "불확실" });
  assert.equal(st(unsure, "init"), "out_of_scope");
  assert.equal(st(unsure, "payback"), "out_of_scope");

  // 미선택: 입력 필요
  const missing = ev("corp-conversion", 0, { ...base, acqReliefQualified: undefined });
  assert.equal(st(missing, "init"), "need_input");
  assert.equal(st(missing, "payback"), "need_input");
});

/* ==========================================================================
 * P2 18건 (F7~F17, M3~M9)
 * ========================================================================== */

test("P2-F7: app.js 복사 함수가 결과 동일성·순번을 대체 복사 전후로 검사한다", () => {
  const app = src("app.js");
  const fn = app.slice(app.indexOf("async function copySummary()"), app.indexOf("function failVersionMismatch()"));
  assert.match(fn, /const targetResult = state\.lastResult/);
  assert.match(fn, /const targetSeq = state\.resultSeq/);
  const checks = fn.match(/if \(!isStillCurrent\(\)\) return;/g) || [];
  assert.ok(checks.length >= 2, "대체 복사 전과 안내 문구 출력 전 최소 2회 검사해야 한다");
  assert.ok(fn.indexOf("if (!isStillCurrent()) return;") < fn.indexOf('document.execCommand("copy")'));
});

test("P2-F8 & P2-M6: 연부연납 신청 불가(2천만↓)·기간 단축 필요(매회·마지막 회차 1천만↓) 시 가산금 미출력(상증세법 §71①② · 시행령 §68①)", () => {
  // F8: 납부세액 4,850,000원 (≤ 2,000만) → na, 가산금(751,750원)·총납부액(5,601,750원) 출력 금지
  const low = ev("unlisted-stock", 1, { estateTotal: 1_055_000_000, debtsAndTaxes: 0, funeralExpense: 5_000_000, spouseActualShare: 500_000_000, netFinancialAssets: 0 });
  assert.equal(val(low, "inh.p2").finalTax, 4_850_000);
  assert.equal(st(low, "inst"), "na");
  assert.ok(!shownText(low).includes("751,750"));
  assert.ok(!shownText(low).includes("5,601,750"));

  // M6: 납부세액 110,000,005원, 일반 10년(11회) → 11회 모두 1천만 원 초과 불가(최소 110,000,011원 필요) → out_of_scope
  const edgeFail = ev("unlisted-stock", 1, { spouseAlive: false, estateTotal: 1_083_006_892, debtsAndTaxes: 0, funeralExpense: 5_000_000, netFinancialAssets: 0, installmentType: "일반(10년)" });
  assert.equal(val(edgeFail, "inh.p2").finalTax, 110_000_005);
  assert.equal(st(edgeFail, "inst"), "out_of_scope");
  assert.ok(!shownText(edgeFail).includes("연부연납 가능"));
  assert.match(edgeFail.items.inst.reason, /기간 단축 필요/);

  // 경계 통과: 납부세액이 정확히 110,000,011원 이상(상속재산 +18원 → 과표 578,006,910 → 산출 113,402,073 → 97% = 110,000,011원)이면 11회 모두 10,000,001원 > 10,000,000원
  const edgeOk = ev("unlisted-stock", 1, { spouseAlive: false, estateTotal: 1_083_006_910, debtsAndTaxes: 0, funeralExpense: 5_000_000, netFinancialAssets: 0, installmentType: "일반(10년)" });
  assert.equal(val(edgeOk, "inh.p2").finalTax, 110_000_011);
  assert.equal(st(edgeOk, "inst"), "ok");
  assert.equal(val(edgeOk, "inst").baseInstallment, 10_000_001);
  assert.equal(val(edgeOk, "inst").minPay, 10_000_001);
});

test("P2-F9: 공동상속인인 직계존속의 10년 내 사전증여 입력·계산 및 자녀 있을 때의 차단(상증세법 §13①1·§53)", () => {
  const base = { childrenCount: 0, ascendantsCount: 1, estateTotal: 2_005_000_000, debtsAndTaxes: 0, funeralExpense: 5_000_000, spouseActualShare: 1_200_000_000, netFinancialAssets: 0 };
  const none = ev("unlisted-stock", 2, base);
  assert.equal(val(none, "inh.p2").finalTax, 48_500_000);

  // 직계존속 1명에게 2억 사전증여(공제 5천만 → 과표 1.5억 → 산출세액 2,000만):
  // 과세가액 22억 − (일괄 5억 + 배우자 12억) = 과표 5억 → 산출 9,000만 − 증여세액공제 2,000만 = 7,000만 → 신고공제 3% 후 67,900,000
  const withAsc = ev("unlisted-stock", 2, { ...base, hasPriorGifts: true, priorGifts: [{ relation: "직계존속", amount: 200_000_000 }] });
  assert.equal(st(withAsc, "inh.p2"), "ok");
  assert.equal(val(withAsc, "inh.p2").finalTax, 67_900_000);

  // 직계존속 행 수가 ascendantsCount(1)를 초과하면 need_input
  const tooMany = ev("unlisted-stock", 2, { ...base, hasPriorGifts: true, priorGifts: [{ relation: "직계존속", amount: 100_000_000 }, { relation: "직계존속", amount: 100_000_000 }] });
  assert.equal(st(tooMany, "inh.p2"), "need_input");

  // 자녀가 있는데 직계존속 사전증여 행을 넣으면 상속인이 아니므로 안내하며 need_input
  const withChild = ev("unlisted-stock", 0, { priorGifts: [{ relation: "직계존속", amount: 200_000_000 }] });
  assert.equal(st(withChild, "inh.p2"), "need_input");
});

test("P2-F10 & P2-M4: 동거주택+순금융재산 > 상속재산, 담보채무 > 전체 채무 모순 차단(상증세법 §14·§22·§23조의2)", () => {
  const base = { spouseAlive: false, childrenCount: 2, estateTotal: 1_600_000_000, debtsAndTaxes: 0, funeralExpense: 5_000_000, cohabitingApply: true, cohabitingHouseValue: 1_100_000_000, cohabitingHouseDebt: 0, hasPriorGifts: false, priorGifts: undefined };
  // F10: 11억 + 5억 = 16억 → ok (66,930,000원)
  const ok = ev("unlisted-stock", 0, { ...base, netFinancialAssets: 500_000_000 });
  assert.equal(val(ok, "inh.p2").finalTax, 66_930_000);
  // F10: 11억 + 10억 = 21억 > 16억 → need_input
  const overNfa = ev("unlisted-stock", 0, { ...base, netFinancialAssets: 1_000_000_000 });
  assert.equal(st(overNfa, "inh.p2"), "need_input");
  assert.ok(!shownText(overNfa).includes("47,530,000"));
  // 순금융재산 단독으로 상속재산 총액 초과 → need_input
  assert.equal(st(ev("unlisted-stock", 0, { ...base, cohabitingApply: false, netFinancialAssets: 1_700_000_000 }), "inh.p2"), "need_input");

  // M4: 담보채무 8억 > 전체 공과금·채무(0원) → need_input (173,145,000원 출력 금지)
  const overDebt = ev("unlisted-stock", 0, { ...base, cohabitingHouseDebt: 800_000_000, netFinancialAssets: 0 });
  assert.equal(st(overDebt, "inh.p2"), "need_input");
  assert.ok(!shownText(overDebt).includes("173,145,000"));
  // 전체 채무에 담보채무 포함(8억 + 장례비 500만) → ok (세액 0)
  const fixedDebt = ev("unlisted-stock", 0, { ...base, debtsAndTaxes: 800_000_000, funeralExpense: 5_000_000, cohabitingHouseDebt: 800_000_000, netFinancialAssets: 0 });
  assert.equal(val(fixedDebt, "inh.p2").finalTax, 0);
});

test("P2-F11: 대가 지급 미증명·일부·미입력 시 경보가 채무 인수분 유상 중과를 안내하지 않는다", () => {
  for (const pay of ["아니오", "일부", undefined]) {
    const r = ev("burdened-gift", 1, { doneePriorHomes: 1, acqPaidHeavyExempt: "해당없음", acqPayProven: pay });
    assert.ok(!/채무 인수분[^|]*유상 중과/.test(alertsText(r)), `acqPayProven=${pay}: 채무분 유상 중과 안내 금지`);
    assert.match(alertsText(r), /일반매매\(③안\)에 유상 중과세율이 적용됩니다/);
  }
  // 대가 지급 '예'일 때만 채무 인수분과 일반매매 모두 안내
  const yes = ev("burdened-gift", 1, { doneePriorHomes: 1, acqPaidHeavyExempt: "해당없음", acqPayProven: "예" });
  assert.match(alertsText(yes), /채무 인수분과 일반매매\(③안\)에 유상 중과세율이 적용됩니다/);
});

test("P2-F12: 부담부증여와 일반양도의 단기세율/중과 분기가 다를 때 표와 경보가 양쪽을 구분 설명한다", () => {
  const r = ev("burdened-gift", 1, { holdingYears: 1, donorHomes: 3 });
  assert.equal(val(r, "xfer.burdened").shortTermApplied, true);
  assert.equal(val(r, "xfer.sale").shortTermApplied, false);
  const rowNote = r.view.tables[0].rows[0].cells[0].note;
  assert.match(rowNote, /부담부:.*단기세율 60%/);
  assert.match(rowNote, /일반양도:.*중과 \+30%p/);
  assert.match(alertsText(r), /부담부증여 채무분은.*단기세율 60%.*일반양도는.*중과 \+30%p/);
});

test("P2-F13: app.js가 입력 반올림으로 표시값과 내부값을 어긋나게 두지 않는다", () => {
  const app = src("app.js");
  assert.match(app, /maximumFractionDigits:\s*10/);
  assert.match(app, /const synced = toEngine\(formatted, ui\);/);
});

test("P2-F14: 차량 유지비(감가 포함)가 취득가 5년 정액 감가상각비보다 작으면 모순 차단(법인령 §50조의2)", () => {
  const r = ev("corp-conversion", 0, { carAcqPrice: 70_000_000, carAnnualExpense: 1_000_000, carLogKept: true, carBizUseRatio: 1, carIncludesDepr: true });
  assert.equal(st(r, "corp"), "need_input");
  assert.match(r.items.corp.reason, /5년 정액 감가상각비/);
  assert.ok(!shownText(r).includes("6,000,000원"));
  // 감가 점검을 '아니오'로 바꾸면 정상 계산되고 불산입 0
  const noDepr = ev("corp-conversion", 0, { carAcqPrice: 70_000_000, carAnnualExpense: 1_000_000, carLogKept: true, carBizUseRatio: 1, carIncludesDepr: false });
  assert.equal(val(noDepr, "corp").carDisallowed, 0);
});

test("P2-F15: 최대주주 20% 할증 시 구법 대비 주당 차이도 할증 후 기준으로 일치한다", () => {
  const r = ev("unlisted-stock", 1, { companySize: "일반", isMajorShareholder: true, majorPremiumExempt: "해당없음", heldOverOneYear: true });
  const v = val(r, "val");
  assert.equal(v.finalPricePerShare, 87_199); // floor(72,666 × 1.2) = 87,199
  assert.equal(v.oldFinalPricePerShare, 60_000);
  assert.equal(v.reformDiffPerShare, 27_199);
  assert.match(r.view.headline, /주당 27,199원 상승/);
  assert.match(alertsText(r), /60,000원/);
});

test("P2-F16: 사업개시 3년 미만·청산·휴폐업 법인은 80% 개정 산식 경보를 내지 않는다(상증령 §54④1·2호)", () => {
  const r = ev("unlisted-stock", 1, { under3YearsOrLiquidating: true });
  assert.equal(val(r, "val").finalPricePerShare, 50_000);
  assert.equal(val(r, "val").is80Applied, false);
  assert.ok(!/MAX\(가중평균, 순자산가치\)가 적용/.test(alertsText(r)));
  assert.match(alertsText(r), /순자산가치 100% 단독 평가 대상/);
});

test("P2-F17: 채무 전액 무상취득(대가 미증명) 시 단일 과세표준으로 계산해 단순증여 취득세와 1원 단위 일치", () => {
  const r = ev("burdened-gift", 1, { debt: 400_000_125, acqPayProven: "아니오" });
  assert.equal(val(r, "acq.burdened").total, 148_800_000);
  assert.equal(val(r, "acq.simple").total, 148_800_000);
});

test("P2-M3: 연두색 번호판 8,000만 원 '이상' 경계 및 법인전환 칼럼 문구 일치(국토부 고시 §1조의2 5호)", () => {
  const colHtml = fs.readFileSync(path.join(REPO, "columns/corporate-conversion-breakeven/index.html"), "utf8");
  assert.match(colHtml, /취득가액 8,000만 원 이상 업무용승용차는 <strong>연두색 전용 번호판<\/strong>/);
  assert.ok(!/취득가액 8,000만 원 초과/.test(colHtml));
  assert.equal(val(ev("corp-conversion", 0, { carAcqPrice: 79_999_999, greenPlateAttached: false }), "corp").carAllDisallowed, false);
  assert.equal(val(ev("corp-conversion", 0, { carAcqPrice: 80_000_000, greenPlateAttached: false }), "corp").carAllDisallowed, true);
  assert.equal(val(ev("corp-conversion", 0, { carAcqPrice: 80_000_001, greenPlateAttached: false }), "corp").carAllDisallowed, true);
});

test("P2-M5: 법인 순자산가액 > 총자산가액 모순 차단(상증령 §55①)", () => {
  const r = ev("unlisted-stock", 1, { netAssetValue: 12_000_000_000 });
  assert.equal(st(r, "val"), "need_input");
  assert.equal(st(r, "opt1"), "need_input");
  assert.equal(st(r, "inh.p2"), "ok"); // 상속세는 독립 유지
  assert.ok(!shownText(r).includes("120,000원"));
});

test("P2-M7: 5년 누적 순절감액 정확히 0원일 때 표·배지·제목·요약 판정 일치", () => {
  const r = ev("corp-conversion", 0, { setupCosts: 311_754_635 });
  const pb = val(r, "payback");
  assert.equal(pb.fiveYearNet, 0);
  assert.equal(pb.outcome, "tie");
  assert.equal(pb.schedule[5].statusText, "손익분기 도달 (동일)");
  assert.match(pb.label, /5년 누적 부담 동일/);
  assert.ok(!/개인사업자 유지 유리/.test(shownText(r)));
  assert.ok(!/5년 내 미회수/.test(shownText(r)));
});

test("P2-M8: 기증여 '예' 또는 미입력 시 결과 요약이 '기증여가 없다'고 쓰지 않는다", () => {
  for (const pg of [true, undefined]) {
    const r = ev("burdened-gift", 2, { hasPriorGift: pg });
    assert.ok(!/기증여가 없다는|기증여와.*없다는/.test(r.view.summary), `hasPriorGift=${pg}: 모순 요약 금지`);
    assert.match(r.view.summary, /증여세와 해당 합계는 계산하지 않았습니다/);
  }
});

test("P2-M9: 과세표준 200억 초과(22%)·3,000억 초과(25%) 법인에 20% 단일세율로 안내하지 않는다(법인세법 §55①)", () => {
  const r22 = ev("corp-conversion", 1, { operatingProfit: 30_000_000_000 });
  assert.equal(val(r22, "corp").corpTopRate, 0.22);
  assert.ok(!/단일 20%|20% 단일/.test(r22.view.summary));
  assert.ok(!/단일 20%|20% 단일/.test(r22.view.alerts[0].title));
  assert.match(r22.view.summary, /200억 초과 22% 구간/);
  assert.match(r22.view.alerts[0].title, /200억 초과 22% 구간/);

  const r25 = ev("corp-conversion", 1, { operatingProfit: 350_000_000_000 });
  assert.equal(val(r25, "corp").corpTopRate, 0.25);
  assert.match(r25.view.summary, /3,000억 초과 25% 구간/);
});
