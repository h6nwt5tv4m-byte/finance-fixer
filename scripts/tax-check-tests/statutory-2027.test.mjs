import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { E, ev, st, val, shownText } from "./_load.mjs";

const require = createRequire(import.meta.url);
const CCS = require("../../corp-convert-sim/calc-engine.js");

test("WCA-03a · WCA-09 (Tab 1): 2027이후 모드 활성, 조부모→손자녀 세대생략 할증(30%·40%·대습 제외), 제3자 매각 2,500만 공제 및 시행령 경계 문구", () => {
  // 1) 조부모→미성년손자녀: 시가 20억(30% 할증) vs 시가 20억 1원(40% 할증) vs 대습(0% 할증)
  const at2B = ev("burdened-gift", 0, {
    marketPrice: 2_000_000_000,
    relationship: "조부모→미성년손자녀",
    skipHeirSubstitute: false,
  });
  const over2B = ev("burdened-gift", 0, {
    marketPrice: 2_000_000_001,
    relationship: "조부모→미성년손자녀",
    skipHeirSubstitute: false,
  });
  const sub = ev("burdened-gift", 0, {
    marketPrice: 2_000_000_001,
    relationship: "조부모→미성년손자녀",
    skipHeirSubstitute: true,
  });
  assert.equal(val(at2B, "gift.burdened").surchargeRate, 0.3);
  assert.equal(val(over2B, "gift.burdened").surchargeRate, 0.4);
  assert.equal(val(sub, "gift.burdened").surchargeRate, 0);

  // 2) 2027이후 + 제3자 매각 비교(15억, 10년 거주, 지분 100%): ③안 양도세 3,283,500원 → 303,600원, ①안 가족 부담부증여는 250만 공제 유지
  const r2026 = ev("burdened-gift", 0);
  const r2027Third = ev("burdened-gift", 0, { timing: "2027이후", saleToThirdParty2027: true });
  const r2027Joint = ev("burdened-gift", 0, {
    timing: "2027이후",
    saleToThirdParty2027: true,
    ownershipShareRatio2027: 0.5,
  });
  assert.equal(val(r2026, "xfer.sale").totalTax, 3_283_500);
  assert.equal(val(r2027Third, "xfer.sale").basicDeduction, 25_000_000);
  assert.equal(val(r2027Third, "xfer.sale").totalTax, 382_800);
  assert.equal(val(r2027Third, "xfer.burdened").basicDeduction, 2_500_000);
  assert.equal(val(r2027Joint, "xfer.sale").basicDeduction, 12_500_000);
  assert.ok(shownText(r2027Third).includes("시행령 공포 전 법률 본문 기준 시산"));
});

test("WCA-03a · WCA-06a · WCA-10a (Tab 2): 건보령 별표 4 60등급 정밀 산식이 corp-convert-sim 과 0원 일치하고 2027 연금 10%·Gross-up 11%·차량 700/1000만 반영", () => {
  // tax-check 의 regionalPropertyBase 는 1억 공제 후 과표 → 3억 입력 시 corp-convert-sim 의 4억(1억 공제 전)과 0원 일치(681점 = 1,728,378원)
  const ccs = CCS.calcRegionalPropertyPremium(400_000_000);
  assert.equal(ccs.points, 681);
  assert.equal(ccs.annualPremium, 1_728_378);

  const tcExact = ev("corp-conversion", 0, { regionalPropertyExactGrade: true });
  assert.equal(val(tcExact, "ind").propGradePoints, 681);
  assert.equal(val(tcExact, "ind").healthProp, 1_728_378);

  // 2027이후 모드: 별표 4 기본 적용 + 연금 10.0%(상한 월 659만 × 10% × 12 = 7,908,000원) + 차량 일반 700만 / 전기수소 1,000만 / 종전 800만
  const tc27Gen = ev("corp-conversion", 0, { timing: "2027이후", ceoDividend: 50_000_000 });
  const tc27Ev = ev("corp-conversion", 0, {
    timing: "2027이후",
    ceoDividend: 50_000_000,
    carDeprRegime2027: "2027이후_전기수소1000",
  });
  const tc27Pre = ev("corp-conversion", 0, {
    timing: "2027이후",
    ceoDividend: 50_000_000,
    carDeprRegime2027: "2026이전_800",
  });
  assert.equal(val(tc27Gen, "ind").pension, 7_908_000); // 6,590,000 × 10% × 12 (2026은 7,512,600원)
  assert.equal(val(tc27Gen, "corp").carDeprLimit, 7_000_000);
  assert.equal(val(tc27Ev, "corp").carDeprLimit, 10_000_000);
  assert.equal(val(tc27Pre, "corp").carDeprLimit, 8_000_000);
  assert.ok(val(tc27Ev, "corp").carDisallowed < val(tc27Pre, "corp").carDisallowed);
  assert.ok(val(tc27Pre, "corp").carDisallowed < val(tc27Gen, "corp").carDisallowed);
});

test("WCA-03a · WCA-08 (Tab 3): 2027이후 모드에서 의제배당 Gross-up 11% 및 §17③1호의2 비과세 재원 제외(0%)가 작동하고 처분양도(opt2)는 차단된다", () => {
  const r26 = ev("unlisted-stock", 0);
  const r27 = ev("unlisted-stock", 0, { timing: "2027이후" });
  const r27Untaxed = ev("unlisted-stock", 0, { timing: "2027이후", untaxedSourceNonCancel2027: true });

  assert.equal(r27.status, "partial"); // opt2 만 out_of_scope, 나머지(val, opt1, opt3, inh, inst)는 ok
  assert.equal(st(r27, "val"), "ok");
  assert.equal(st(r27, "opt1"), "ok");
  assert.equal(st(r27, "opt2"), "out_of_scope");
  assert.equal(st(r27, "inh.p2"), "ok");

  assert.equal(val(r26, "opt1").total, 151_488_018); // Gross-up 10%
  assert.equal(val(r27, "opt1").grossUpRate, 0.11);
  assert.equal(val(r27, "opt1").total, 148_872_282); // Gross-up 11%
  assert.equal(val(r27Untaxed, "opt1").grossUpRate, 0);
  assert.ok(val(r27Untaxed, "opt1").total > val(r27, "opt1").total);
});

test("W15B JS_PY_SEAM_02 · JS_PY_SEAM_03a · JS_PY_SEAM_03b: tax-check 산출세액 원 미만 절사(19,999,999원), 증여 신고세액공제(1,915,396,290원), 처분 자기주식 연립산식(477,115원) 0원 일치", () => {
  // 1) JS_PY_SEAM_03b: 법인세 과세표준 199,999,999원 × 10% = floor(19,999,999.9) = 19,999,999원 (반올림 20,000,000원 아님)
  assert.equal(E.calcCorpTax(199_999_999, false).tax, 19_999_999);
  assert.equal(E.calcCorpTax(199_999_999, false).tax, CCS.calcCorpTax(199_999_999, false).nationalTax);
  assert.equal(E.calcCorpTax(200_000_000, false).tax, 20_000_000);
  assert.equal(E.calcCorpTax(200_000_001, false).tax, 20_000_000);
  assert.equal(E.calcIncomeTax(13_999_999).tax, Math.floor((13_999_999 * 6) / 100));
  assert.equal(E.calcGiftInheritanceTax(99_999_999).tax, 9_999_999);

  // 2) JS_PY_SEAM_02: 증여세 산출세액 T = 1,974,635,350원 → 신고공제 floor(0.03 × T) = 59,239,060원 → 납부 1,915,396,290원
  const gSeam02 = ev("burdened-gift", 0, {
    marketPrice: 5_639_630_000,
    assessedValue: 3_500_000_000,
    acqPrice: 3_000_000_000,
    expenses: 50_000_000,
    debt: 620_359_300,
    relationship: "조부모→성년손자녀",
    marriageBirth: "전액적용",
    skipHeirSubstitute: true,
  });
  assert.equal(val(gSeam02, "gift.burdened").reportCredit, 59_239_060);
  assert.equal(val(gSeam02, "gift.burdened").finalTax, 1_915_396_290);

  // 3) JS_PY_SEAM_03a: 처분 목적 자기주식 가중평균 연립산식 477,115원/주 & 일반 45,000주 83,999원/주
  const sSeam03a = ev("unlisted-stock", 0, {
    totalShares: 33_333,
    hasTreasuryShares: true,
    treasuryShares: 1_666,
    treasuryHoldingPurpose: "처분목적",
    heldShares: 10_000,
    tradeShares: 1_000,
    netIncome1: 3_157_472_925,
    netIncome2: 1_036_683_870,
    netIncome3: 1_052_857_801,
    netAssetValue: 11_712_810_619,
    totalAssetValue: 20_000_000_000,
    bookAssetTotal: 20_000_000_000,
    realEstateValue: 15_800_000_000,
    otherStockValue: 0,
  });
  assert.equal(val(sSeam03a, "val").finalPricePerShare, 477_115);

  const s45k = ev("unlisted-stock", 0, {
    totalShares: 45_000,
    heldShares: 20_000,
    tradeShares: 1_000,
    netIncome1: 450_000_000,
    netIncome2: 360_000_000,
    netIncome3: 270_000_000,
    netAssetValue: 3_600_000_000,
    totalAssetValue: 8_000_000_000,
    bookAssetTotal: 8_000_000_000,
    realEstateValue: 2_000_000_000,
    otherStockValue: 0,
  });
  assert.equal(val(s45k, "val").finalPricePerShare, 83_999);
});
