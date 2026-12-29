import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import * as TC from "../../tax-check/engine.js";

const require = createRequire(import.meta.url);
const USC = require("../../unlisted-stock-check/calc-engine.js");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const USC_UI = fs.readFileSync(path.resolve(HERE, "../../unlisted-stock-check/ui.js"), "utf8");

const tcStock = (idx, patch = {}) =>
  TC.evaluateTab("unlisted-stock", {
    ...TC.clonePresetValues("unlisted-stock", idx),
    ...patch,
    schemaVersion: TC.SCHEMA_VERSION,
  });

const USC_EQ_P0 = {
  ...USC.PRESETS[0].inputs,
  totalIssuedShares: 100_000,
  treasuryShares: 0,
  targetShares: 50_000,
  treasuryActionShares: 10_000,
  acqCostPerShare: 5_000,
  ceoOtherIncomeTaxBase: 100_000_000,
  netProfitY1: 600_000_000,
  netProfitY2: 500_000_000,
  netProfitY3: 400_000_000,
  netAssetValue: 4_000_000_000,
  totalAssets: 8_000_000_000,
  totalAssetsAppraised: 8_000_000_000,
  realEstateAssets: 2_000_000_000,
  otherStockAssets: 0,
};

test("WCA-02: unlisted-stock-check 와 tax-check 의 동일 입력 주당 평가액이 0원 오차로 일치한다(47,999원 · 72,666원)", () => {
  const usc0 = USC.diagnoseUnlistedStock(USC_EQ_P0);
  const tc0 = tcStock(0);
  assert.equal(usc0.ok, true);
  assert.equal(usc0.valuation.finalPerShare, 47_999);
  assert.equal(tc0.items.val.value.finalPricePerShare, 47_999);

  const usc1 = USC.diagnoseUnlistedStock(USC.PRESETS[1].inputs);
  const tc1 = tcStock(1);
  assert.equal(usc1.ok, true);
  assert.equal(usc1.valuation.finalPerShare, 72_666);
  assert.equal(tc1.items.val.value.finalPricePerShare, 72_666);
});

test("WCA-04: 영업권(상증령 §55③·§59②·시행규칙 §16② 610510/161051) 및 자본잠식 0원 하한(기본통칙 63-59…2) 0원 일치", () => {
  // 자본잠식 법인: 순자산 -5억, 자기자본 -3억(0원 하한 적용), 순손익 6·5·4억(가중합 32억), 10만주
  // 영업권 = floor((5 × 32억 - 0) × 610510 / (60 × 161051)) = 1,010,876,471원
  // 합산 순자산 = -500,000,000 + 1,010,876,471 = +510,876,471원 → 주당 순자산 5,108원(미합산 시 0원)
  const expectedGoodwill = Number((5n * 3_200_000_000n * 610510n) / (60n * 161051n));
  assert.equal(expectedGoodwill, 1_010_876_471);

  const usc = USC.diagnoseUnlistedStock({
    ...USC_EQ_P0,
    netAssetValue: -500_000_000,
    includeGoodwill: true,
    equityForGoodwill: -300_000_000,
    realEstateAssets: 0,
  });
  const tc = tcStock(0, {
    netAssetValue: -500_000_000,
    realEstateValue: 0,
    includeGoodwill: true,
    equityForGoodwill: -300_000_000,
  });

  assert.equal(usc.ok, true);
  assert.equal(usc.valuation.goodwillAmount, 1_010_876_471);
  assert.equal(tc.items.val.value.goodwillAmount, 1_010_876_471);
  assert.equal(usc.valuation.navPerShare, 5_108);
  assert.equal(tc.items.val.value.navPerShare, 5_108);
  assert.equal(usc.valuation.finalPerShare, tc.items.val.value.finalPricePerShare);
});

test("WCA-04: 영업권 합산 제외 게이트 — 부동산 80%↑·3년 미만·청산·3년 결손은 제외, 주식 80%↑ 및 잔여 존속기한 3년 이내는 합산", () => {
  // 1) 부동산 80%↑(§54④3호) → 영업권 0원 제외
  const re80Usc = USC.diagnoseUnlistedStock({
    ...USC.PRESETS[1].inputs,
    includeGoodwill: true,
    equityForGoodwill: 1_000_000_000,
  });
  const re80Tc = tcStock(1, { includeGoodwill: true, equityForGoodwill: 1_000_000_000 });
  assert.equal(re80Usc.valuation.goodwillAmount, 0);
  assert.equal(re80Tc.items.val.value.goodwillAmount, 0);

  // 2) 주식 80%↑(§54④5호) → 영업권 제외 사유가 아니므로 정상 합산 & 양 엔진 0원 일치
  const st80Usc = USC.diagnoseUnlistedStock({
    ...USC_EQ_P0,
    realEstateAssets: 0,
    totalAssets: 8_000_000_000,
    totalAssetsAppraised: 8_000_000_000,
    otherStockAssets: 6_800_000_000,
    includeGoodwill: true,
    equityForGoodwill: 1_000_000_000,
  });
  const st80Tc = tcStock(0, {
    realEstateValue: 0,
    totalAssetValue: 8_000_000_000,
    bookAssetTotal: 8_000_000_000,
    otherStockValue: 6_800_000_000,
    includeGoodwill: true,
    equityForGoodwill: 1_000_000_000,
  });
  assert.ok(st80Usc.valuation.goodwillAmount > 0);
  assert.equal(st80Usc.valuation.goodwillAmount, st80Tc.items.val.value.goodwillAmount);
  assert.equal(st80Usc.valuation.finalPerShare, st80Tc.items.val.value.finalPricePerShare);

  // 3) 정관상 잔여 존속기한 3년 이내(§54④6호): 순자산 100% 평가이되 영업권은 합산 가능
  const rem3Usc = USC.diagnoseUnlistedStock({
    ...USC_EQ_P0,
    realEstateAssets: 0,
    companyCondition: "remaining_3yr",
    includeGoodwill: true,
    equityForGoodwill: 1_000_000_000,
  });
  const rem3Tc = tcStock(0, {
    realEstateValue: 0,
    under3YearsOrLiquidating: true,
    isRemaining3YrCharter: true,
    includeGoodwill: true,
    equityForGoodwill: 1_000_000_000,
  });
  assert.ok(rem3Usc.valuation.goodwillAmount > 0);
  assert.equal(rem3Usc.valuation.goodwillAmount, rem3Tc.items.val.value.goodwillAmount);
  assert.equal(rem3Usc.valuation.finalPerShare, rem3Tc.items.val.value.finalPricePerShare);
});

test("WCA-05: 처분 목적 자기주식 연립산식(192,109원 · 115,687원) 및 소각 목적 차감이 두 계산기에서 0원 오차로 일치한다", () => {
  // 사례 A (80% 하한 구간): 총발행 23,543주, 처분목적 자기주식 19,056주, 순자산 1,992,701,205원, 순손익 0 → 192,109원
  const uscFloor = USC.diagnoseUnlistedStock({
    ...USC.PRESETS[0].inputs,
    totalIssuedShares: 23_543,
    treasuryShares: 19_056,
    treasuryHoldingPurpose: "disposal",
    targetShares: 1_000,
    treasuryActionShares: 100,
    netProfitY1: 0,
    netProfitY2: 0,
    netProfitY3: 0,
    netAssetValue: 1_992_701_205,
    totalAssets: 5_000_000_000,
    realEstateAssets: 0,
    otherStockAssets: 0,
  });
  const tcFloor = tcStock(0, {
    totalShares: 23_543,
    hasTreasuryShares: true,
    treasuryShares: 19_056,
    treasuryHoldingPurpose: "처분목적",
    heldShares: 1_000,
    tradeShares: 100,
    netIncome1: 0,
    netIncome2: 0,
    netIncome3: 0,
    netAssetValue: 1_992_701_205,
    totalAssetValue: 5_000_000_000,
    bookAssetTotal: 5_000_000_000,
    realEstateValue: 0,
    otherStockValue: 0,
  });
  assert.equal(uscFloor.valuation.finalPerShare, 192_109);
  assert.equal(tcFloor.items.val.value.finalPricePerShare, 192_109);

  // 소각 목적(cancel / 소각목적): 분모 23,543 - 19,056 = 4,487주 → floor(1,992,701,205 / 4,487) = 444,105 → × 80% = 355,284원 0원 일치
  const uscCancel = USC.diagnoseUnlistedStock({
    ...USC.PRESETS[0].inputs,
    totalIssuedShares: 23_543,
    treasuryShares: 19_056,
    treasuryHoldingPurpose: "cancel",
    targetShares: 1_000,
    treasuryActionShares: 100,
    netProfitY1: 0,
    netProfitY2: 0,
    netProfitY3: 0,
    netAssetValue: 1_992_701_205,
    totalAssets: 5_000_000_000,
    realEstateAssets: 0,
    otherStockAssets: 0,
  });
  const tcCancel = tcStock(0, {
    totalShares: 23_543,
    hasTreasuryShares: true,
    treasuryShares: 19_056,
    treasuryHoldingPurpose: "소각목적",
    heldShares: 1_000,
    tradeShares: 100,
    netIncome1: 0,
    netIncome2: 0,
    netIncome3: 0,
    netAssetValue: 1_992_701_205,
    totalAssetValue: 5_000_000_000,
    bookAssetTotal: 5_000_000_000,
    realEstateValue: 0,
    otherStockValue: 0,
  });
  assert.equal(uscCancel.valuation.finalPerShare, 355_284);
  assert.equal(tcCancel.items.val.value.finalPricePerShare, 355_284);

  // 사례 B (3:2 가중평균 구간): 총발행 100,000주, 처분목적 자기주식 20,000주, 순손익 12·10·8억(가중합 64억), 순자산 100억
  // X = floor((3×64억×10 + 6×2×100억) / (6×(5×100,000 − 2×20,000))) = floor(3,120억 / 2,760,000) = 113,043원
  const uscWa = USC.diagnoseUnlistedStock({
    ...USC.PRESETS[0].inputs,
    totalIssuedShares: 100_000,
    treasuryShares: 20_000,
    treasuryHoldingPurpose: "disposal",
    targetShares: 50_000,
    netProfitY1: 1_200_000_000,
    netProfitY2: 1_000_000_000,
    netProfitY3: 800_000_000,
    netAssetValue: 10_000_000_000,
    totalAssets: 20_000_000_000,
    realEstateAssets: 0,
  });
  const tcWa = tcStock(0, {
    totalShares: 100_000,
    hasTreasuryShares: true,
    treasuryShares: 20_000,
    treasuryHoldingPurpose: "처분목적",
    heldShares: 50_000,
    netIncome1: 1_200_000_000,
    netIncome2: 1_000_000_000,
    netIncome3: 800_000_000,
    netAssetValue: 10_000_000_000,
    totalAssetValue: 20_000_000_000,
    bookAssetTotal: 20_000_000_000,
    realEstateValue: 0,
  });
  assert.equal(uscWa.valuation.finalPerShare, 113_043);
  assert.equal(tcWa.items.val.value.finalPricePerShare, 113_043);
});

test("WCA-08: 2027 자기주식 비과세 재원 Gross-up 제외(소득세법 §17③1호의2) 및 2027 자본거래 개정 경보", () => {
  const normal2027 = USC.diagnoseUnlistedStock({
    ...USC.PRESETS[0].inputs,
    dividendYear: 2027,
    untaxedSourceNonCancel: false,
  });
  const untaxed2027 = USC.diagnoseUnlistedStock({
    ...USC.PRESETS[0].inputs,
    dividendYear: 2027,
    untaxedSourceNonCancel: true,
  });
  assert.equal(normal2027.treasuryStock.grossUpRatePct, 11);
  assert.equal(untaxed2027.treasuryStock.grossUpRatePct, 0);
  assert.equal(untaxed2027.treasuryStock.grossUpExcludedBy17_3, true);
  assert.equal(untaxed2027.treasuryStock.deemedDividend.grossUpAmount, 0);
  assert.ok(untaxed2027.treasuryStock.deemedDividend.totalTax > normal2027.treasuryStock.deemedDividend.totalTax);
  assert.equal(normal2027.treasuryStock.diagnostics.corpTreasuryGainNonInclusion2027, true);

  assert.match(USC_UI, /§39③·§39의2②|제39조제3항/);
  assert.match(USC_UI, /법인세법 §17①7|처분손익/);
  assert.match(USC_UI, /상증세법 §63②4|해외/);
});

test("W15B JS_PY_SEAM_03a: 2025두33647 처분 목적 자기주식 가중평균 연립산식이 원 미만 절사 순손익가치(ev_per_share)를 대입해 oegam-guard·capital_tx_2027 과 477,115원/주 0원 일치", () => {
  // 발행주식 33,333주, 처분목적 자기주식 1,666주, 순자산 11,712,810,619원, 3개년 순손익 3,157,472,925 / 1,036,683,870 / 1,052,857,801원, 부동산 79%(2:3)
  // 가중순손익 합 W = 12,598,644,316 → 1주당 순손익가치 E = floor(125,986,443,160 / 199,998) = 629,938원
  // X = floor((2 × 33,333 × 629,938 + 3 × 11,712,810,619) / (5 × 33,333 − 3 × 1,666)) = floor(77,133,978,605 / 161,667) = 477,115원 (미절사 477,116원 아님)
  const uscSeam03a = USC.diagnoseUnlistedStock({
    ...USC.PRESETS[0].inputs,
    totalIssuedShares: 33_333,
    treasuryShares: 1_666,
    treasuryHoldingPurpose: "disposal",
    targetShares: 10_000,
    treasuryActionShares: 1_000,
    netProfitY1: 3_157_472_925,
    netProfitY2: 1_036_683_870,
    netProfitY3: 1_052_857_801,
    netAssetValue: 11_712_810_619,
    totalAssets: 20_000_000_000,
    totalAssetsAppraised: 20_000_000_000,
    realEstateAssets: 15_800_000_000, // 79% -> 2:3
    otherStockAssets: 0,
  });
  const tcSeam03a = tcStock(0, {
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

  assert.equal(uscSeam03a.ok, true);
  assert.equal(uscSeam03a.valuation.earningsValuePerShare, 629_938);
  assert.equal(uscSeam03a.valuation.finalPerShare, 477_115);
  assert.equal(tcSeam03a.items.val.value.incomeValuePerShare, 629_938);
  assert.equal(tcSeam03a.items.val.value.finalPricePerShare, 477_115);
});
