import test from "node:test";
import assert from "node:assert/strict";
import * as HTS from "../../house-tax-sim/calc-engine.js";
import * as TC from "../../tax-check/engine.js";

const tcGift = (idx, patch = {}) =>
  TC.evaluateTab("burdened-gift", {
    ...TC.clonePresetValues("burdened-gift", idx),
    ...patch,
    schemaVersion: TC.SCHEMA_VERSION,
  });

test("WCA-07: house-tax-sim 기본값은 standard_round 를 유지하고, nts_trunc 선택 시 tax-check 와 전 세목 0원 오차로 일치한다", () => {
  // 1) 기본값 보존
  const defRes = HTS.calculateHouseTax(HTS.PRESETS[0].input);
  assert.equal(defRes.valid, true);
  assert.equal(defRes.input.roundingMode, "standard_round");

  // 2) Preset 0 (15억 · 채무 5억 · 조정 1주택) nts_trunc vs tax-check 0원 일치
  const trunc0 = HTS.calculateHouseTax({ ...HTS.PRESETS[0].input, roundingMode: "nts_trunc" });
  const tc0 = tcGift(0);
  assert.equal(trunc0.strategies.burdened.totalTax, tc0.items["total.burdened"].value.total);
  assert.equal(trunc0.strategies.gift.totalTax, tc0.items["total.simple"].value.total);
  assert.equal(trunc0.strategies.sale.totalTax, tc0.items["total.sale"].value.total);

  // 3) 85㎡ 초과 비정수 시가(1,533,333,330원 · 공시가 1,073,333,330원 · 채무 511,111,110원) 세목별 10원 절사 0원 일치
  const nonRoundHts = HTS.calculateHouseTax({
    ...HTS.PRESETS[1].input,
    marketPrice: 1_533_333_330,
    assessedValue: 1_073_333_330,
    acqPrice: 712_345_670,
    expenses: 23_456_780,
    debt: 511_111_110,
    over85Sqm: true,
    roundingMode: "nts_trunc",
  });
  const nonRoundTc = tcGift(1, {
    marketPrice: 1_533_333_330,
    assessedValue: 1_073_333_330,
    acqPrice: 712_345_670,
    expenses: 23_456_780,
    debt: 511_111_110,
    over85Sqm: true,
  });
  assert.equal(nonRoundHts.strategies.burdened.cgt.totalCgt, nonRoundTc.items["xfer.burdened"].value.totalTax);
  assert.equal(nonRoundHts.strategies.burdened.giftTax.finalGiftTax, nonRoundTc.items["gift.burdened"].value.finalTax);
  assert.equal(nonRoundHts.strategies.burdened.acquisition.totalAcqTax, nonRoundTc.items["acq.burdened"].value.total);
  assert.equal(nonRoundHts.strategies.burdened.totalTax, nonRoundTc.items["total.burdened"].value.total);
  assert.equal(nonRoundHts.strategies.gift.totalTax, nonRoundTc.items["total.simple"].value.total);
  assert.equal(nonRoundHts.strategies.sale.totalTax, nonRoundTc.items["total.sale"].value.total);
});

test("WCA-09a: 조부모 → 손자녀 세대생략 증여 할증(30% / 미성년 20억 초과 40% / 대습 면제, 상증세법 §57①·§69②) 경계 및 양 엔진 0원 일치", () => {
  // 1) 미성년 손자녀 시가 정확히 20억(2,000,000,000원) → 20억 '초과'가 아니므로 30% 할증
  const minorAt2B = HTS.calculateHouseTax({
    ...HTS.PRESETS[0].input,
    marketPrice: 2_000_000_000,
    debt: 600_000_000,
    relationship: "grandchild_minor",
    roundingMode: "nts_trunc",
  });
  assert.equal(minorAt2B.strategies.burdened.giftTax.skipSurchargeRatePct, 30);
  assert.equal(minorAt2B.strategies.gift.giftTax.skipSurchargeRatePct, 30);

  // 2) 미성년 손자녀 시가 2,000,000,001원(채무 6억을 빼면 순증여재산은 14억이지만 채무 차감 전 증여재산가액이 20억 초과!) → 40% 할증
  const minorOver2B = HTS.calculateHouseTax({
    ...HTS.PRESETS[0].input,
    marketPrice: 2_000_000_001,
    debt: 600_000_000,
    relationship: "grandchild_minor",
    roundingMode: "nts_trunc",
  });
  const tcMinorOver2B = tcGift(0, {
    marketPrice: 2_000_000_001,
    debt: 600_000_000,
    relationship: "조부모→미성년손자녀",
    skipHeirSubstitute: false,
  });
  assert.equal(minorOver2B.strategies.burdened.giftTax.skipSurchargeRatePct, 40);
  assert.equal(minorOver2B.strategies.burdened.giftTax.finalGiftTax, tcMinorOver2B.items["gift.burdened"].value.finalTax);
  assert.equal(minorOver2B.strategies.gift.giftTax.finalGiftTax, tcMinorOver2B.items["gift.simple"].value.finalTax);

  // 3) 성년 손자녀는 25억이어도 30% 할증, 대습상속(부모 사망)은 0% 할증
  const adultOver2B = HTS.calculateHouseTax({
    ...HTS.PRESETS[0].input,
    marketPrice: 2_500_000_000,
    relationship: "grandchild_adult",
  });
  assert.equal(adultOver2B.strategies.gift.giftTax.skipSurchargeRatePct, 30);

  const subExempt = HTS.calculateHouseTax({
    ...HTS.PRESETS[0].input,
    marketPrice: 2_500_000_000,
    relationship: "grandchild_minor",
    skipSurchargeExempt: true,
  });
  assert.equal(subExempt.strategies.gift.giftTax.skipSurchargeRatePct, 0);
});

test("WCA-09b: 2027 장기거주 1주택 제3자 매각 2,500만 원 기본공제(소득세법 §103① 단서·④·⑤) 및 필수 시행령 경계 문구 검증", () => {
  // Preset 0 (15억, 취득 7억, 경비 3천만, 10년 보유·거주 80% 장특공): 과세양도차익 154,000,000 → 양도소득금액 30,800,000
  // 2026(250만 공제): 과표 28,300,000 → 국세 2,985,000 + 지방세 298,500 = 3,283,500원
  // 2027 제3자 매각(2,500만 공제): 과표 5,800,000 × 6% = 국세 348,000 + 지방세 34,800 = 382,800원
  const sale2026 = HTS.calculateHouseTax({
    ...HTS.PRESETS[0].input,
    transferYear: 2026,
    saleToNonRelatedParty: true,
    roundingMode: "nts_trunc",
  });
  const sale2027 = HTS.calculateHouseTax({
    ...HTS.PRESETS[0].input,
    transferYear: 2027,
    saleToNonRelatedParty: true,
    roundingMode: "nts_trunc",
  });
  assert.equal(sale2026.strategies.sale.cgt.basicDeduction, 2_500_000);
  assert.equal(sale2026.strategies.sale.cgt.totalCgt, 3_283_500);
  assert.equal(sale2027.strategies.sale.cgt.basicDeduction, 25_000_000);
  assert.equal(sale2027.strategies.sale.cgt.totalCgt, 382_800);
  // 가족 간 부담부증여(C안)는 2027년에도 특수관계인 이전이므로 250만 원 유지!
  assert.equal(sale2027.strategies.burdened.cgt.basicDeduction, 2_500_000);

  // 필수 시행령 경계 문구('시행령 공포 전 법률 본문 기준 시산') 포함 확인 (#146 필수 요건)
  const allWarnings = sale2027.warnings.map((w) => `${w.title} ${w.body}`).join("\n");
  assert.ok(allWarnings.includes("시행령 공포 전 법률 본문 기준 시산"));

  // 공동명의 지분 50%(5000bp) → 1,250만 원 기본공제 (§103④), 시가 30억 1원 또는 거주 9년 → 250만 원
  const joint50 = HTS.calculateHouseTax({
    ...HTS.PRESETS[0].input,
    transferYear: 2027,
    saleToNonRelatedParty: true,
    ownershipShareRatioBp: 5000,
  });
  assert.equal(joint50.strategies.sale.cgt.basicDeduction, 12_500_000);

  const over3B = HTS.calculateHouseTax({
    ...HTS.PRESETS[0].input,
    marketPrice: 3_000_000_001,
    transferYear: 2027,
    saleToNonRelatedParty: true,
  });
  assert.equal(over3B.strategies.sale.cgt.basicDeduction, 2_500_000);

  const res9Yr = HTS.calculateHouseTax({
    ...HTS.PRESETS[0].input,
    residenceYears: 9,
    transferYear: 2027,
    saleToNonRelatedParty: true,
  });
  assert.equal(res9Yr.strategies.sale.cgt.basicDeduction, 2_500_000);
});

test("W15B JS_PY_SEAM_02: 상증세법 §69② 신고세액공제 3%가 별지 제10호 서식 trunc10(T - floor(0.03 * T)) 산식으로 1,915,396,290원 0원 일치", () => {
  // 재현 벡터: 시가 5,639,630,000원, 채무 620,359,300원, 성년 손자녀, 혼인공제 1억, 대습 할증제외
  // 순증여 5,019,270,700 − 공제 1.5억 = 과표 4,869,270,700 → 산출세액 T = 1,974,635,350원
  // 신고세액공제 floor(T × 3%) = 59,239,060원 → 차감납부세액 trunc10(1,974,635,350 − 59,239,060) = 1,915,396,290원 (여집합 97% 1,915,396,280원 아님)
  const htsRes = HTS.calculateHouseTax({
    ...HTS.PRESETS[0].input,
    marketPrice: 5_639_630_000,
    assessedValue: 3_500_000_000,
    acqPrice: 3_000_000_000,
    expenses: 50_000_000,
    debt: 620_359_300,
    relationship: "grandchild_adult",
    marriageChildbirthDeduction: true,
    skipSurchargeExempt: true,
    roundingMode: "nts_trunc",
  });
  const tcRes = tcGift(0, {
    marketPrice: 5_639_630_000,
    assessedValue: 3_500_000_000,
    acqPrice: 3_000_000_000,
    expenses: 50_000_000,
    debt: 620_359_300,
    relationship: "조부모→성년손자녀",
    marriageBirth: "전액적용",
    skipHeirSubstitute: true,
  });

  assert.equal(htsRes.strategies.burdened.giftTax.calculatedTax, 1_974_635_350);
  assert.equal(htsRes.strategies.burdened.giftTax.filingCredit, 59_239_060);
  assert.equal(htsRes.strategies.burdened.giftTax.finalGiftTax, 1_915_396_290);
  assert.equal(tcRes.items["gift.burdened"].value.calculatedTaxWithSurcharge, 1_974_635_350);
  assert.equal(tcRes.items["gift.burdened"].value.reportCredit, 59_239_060);
  assert.equal(tcRes.items["gift.burdened"].value.finalTax, 1_915_396_290);

  // 3T mod 100 != 0 이면서 (T - floor(0.03T)) mod 10 == 0 인 경계 전수 점검(0원 오차)
  for (const extraWon of [0, 100, 350, 700, 1_050]) {
    const mp = 5_639_630_000 + extraWon;
    const h = HTS.calculateHouseTax({
      ...HTS.PRESETS[0].input,
      marketPrice: mp,
      debt: 620_359_300,
      relationship: "grandchild_adult",
      marriageChildbirthDeduction: true,
      skipSurchargeExempt: true,
      roundingMode: "nts_trunc",
    }).strategies.burdened.giftTax;
    const t = tcGift(0, {
      marketPrice: mp,
      debt: 620_359_300,
      relationship: "조부모→성년손자녀",
      marriageBirth: "전액적용",
      skipHeirSubstitute: true,
    }).items["gift.burdened"].value;
    const T = BigInt(h.calculatedTax);
    const expectedFinal = Number(((T - (T * 3n) / 100n) / 10n) * 10n);
    assert.equal(h.finalGiftTax, expectedFinal);
    assert.equal(t.finalTax, expectedFinal);
  }
});
