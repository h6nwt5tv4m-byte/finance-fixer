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
