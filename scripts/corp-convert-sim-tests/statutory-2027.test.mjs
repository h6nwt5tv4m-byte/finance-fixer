import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import * as TC from "../../tax-check/engine.js";

const require = createRequire(import.meta.url);
const CCS = require("../../corp-convert-sim/calc-engine.js");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const CCS_UI = fs.readFileSync(path.resolve(HERE, "../../corp-convert-sim/ui.js"), "utf8");

test("WCA-06b: 직장가입 개인사업자 대표 보수월액 하한(건보령 §38③1호 — 최고 보수월액 근로자) 적용 및 경보 검증", () => {
  // 영업이익 2,400만(월 200만) < 근로자 최고 보수월액 400만
  // 건보료 = floor(4,000,000 × 7.19%) × 12 = 3,451,200원, 장기요양 = floor(3,451,200 × 0.1314) = 453,487원 → 합계 3,904,687원
  const noFloor = CCS.simulateCorpConversion({
    ...CCS.PRESETS[0].inputs,
    annualOperatingProfit: 24_000_000,
    annualGrowthRateBps: 0,
    ceoAnnualSalary: 24_000_000,
    soleHealthType: "workplace",
    maxEmployeeMonthlyWage: 0,
  });
  const withFloor = CCS.simulateCorpConversion({
    ...CCS.PRESETS[0].inputs,
    annualOperatingProfit: 24_000_000,
    annualGrowthRateBps: 0,
    ceoAnnualSalary: 24_000_000,
    soleHealthType: "workplace",
    maxEmployeeMonthlyWage: 4_000_000,
  });

  assert.equal(noFloor.ok, true);
  assert.equal(withFloor.ok, true);
  assert.equal(noFloor.years[0].sole.wageFloorApplied, false);
  assert.equal(withFloor.years[0].sole.wageFloorApplied, true);
  assert.equal(noFloor.years[0].sole.healthAndLtc, 1_952_343);
  assert.equal(withFloor.years[0].sole.healthAndLtc, 3_904_687);

  // tax-check Tab 2 와 동일 조건(직장가입 · 영업이익 2,400만 · 최고 보수월액 400만) 건보 본세 3,451,200원 일치
  const tc = TC.evaluateTab("corp-conversion", {
    ...TC.clonePresetValues("corp-conversion", 0),
    operatingProfit: 24_000_000,
    ceoHealthType: "직장가입자",
    maxEmployeeMonthlyWage: 4_000_000,
    schemaVersion: TC.SCHEMA_VERSION,
  });
  assert.equal(tc.items.ind.value.healthIncome, 3_451_200);
});

test("WCA-10b: 2027 업무용승용차 감가상각비 한도(법인세법 §27조의2③~⑤·부칙 §7: 종전 800만 / 2027 일반 700만 / 전기·수소 1,000만 / 소규모임대 400만)", () => {
  // 취득가 6,000만(5년 정액 연 감가 1,200만), 연간 유지비(감가 포함) 1,500만, 운행기록부 미작성(한도 1,500만이므로 업무사용비율 100%)
  const base = {
    ...CCS.PRESETS[0].inputs,
    annualGrowthRateBps: 0,
    carAcqPrice: 60_000_000,
    carAnnualExpense: 15_000_000,
    carLogKept: false,
  };
  const pre800 = CCS.simulateCorpConversion({ ...base, carMode: "pre2027_800" });
  const gen700 = CCS.simulateCorpConversion({ ...base, carMode: "post2027_gen700" });
  const ev1000 = CCS.simulateCorpConversion({ ...base, carMode: "post2027_ev1000" });
  const rental400 = CCS.simulateCorpConversion({
    ...base,
    bizType: "small_rental",
    carAnnualExpense: 5_000_000,
    carAcqPrice: 25_000_000,
    carMode: "post2027_ev1000",
  });

  assert.equal(pre800.years[0].corp.carDisallowed, 4_000_000); // 1,200만 - 800만
  assert.equal(gen700.years[0].corp.carDisallowed, 5_000_000); // 1,200만 - 700만
  assert.equal(ev1000.years[0].corp.carDisallowed, 2_000_000); // 1,200만 - 1,000만
  assert.equal(rental400.years[0].corp.carDisallowed, 1_000_000); // 소규모임대 500만(감가 500만) - 400만 = 100만

  // 2027 개정 세무 경보(조특법 §7①·③ 졸업 후 점감제, 소득세법 §129①3 인적용역 2.2%) UI 포함 검증
  assert.match(CCS_UI, /조특법 §7|점감/);
  assert.match(CCS_UI, /129|2\.2%/);
});
