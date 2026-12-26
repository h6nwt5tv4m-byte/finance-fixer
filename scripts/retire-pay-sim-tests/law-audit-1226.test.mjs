// 임원 퇴직금 계산기(retire-pay-sim) — 2026-12-26 법령 대조 지적 반영 시험.
// 실행: node --test scripts/retire-pay-sim-tests/law-audit-1226.test.mjs
// RETIRE_PAY_SIM_DIR 로 다른 판본의 retire-pay-sim 폴더를 지정할 수 있다(기본: 이 저장소).
//
// 기대값은 엔진 코드를 베끼지 않고 아래 조문에서 직접 계산한다(원문 재조회 2026-12-26).
//  - 국세기본법 §4 → 민법 §157 단서(0시 기산이면 초일 산입)·§160②(해당일 전일 만료)·③(해당일 없으면 말일 만료)
//  - 소득세법 §22③·④(임원 한도: 2012~2019 3배·2020 이후 2배, 1개월 미만은 1개월)
//  - 소득세법 §48①(근속연수공제·환산급여공제, 1년 미만은 1년)·§55①②(세율·연분연승)
//  - 소득세법 §47①(근로소득공제 2천만 원 한도)·§59①②(근로소득세액공제)
//  - 소득세법 시행령 §105① 단서(퇴직급여 산정 제외기간은 근속연수에서 제외)
//  - 법인세법 시행령 §44④2호·시행규칙 §22⑤(정관 미비 1배수: 1개월 미만 불산입)·법인세법 §55①1호
//  - 지방세법 §92④·§103조의13①(원천징수 소득세의 10% 특별징수)
// 세액의 끝수는 계산기 기본값(원 단위 반올림)과 같은 가정으로 둔다.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const DIR = process.env.RETIRE_PAY_SIM_DIR || path.resolve(here, "..", "..", "retire-pay-sim");
const E = await import(pathToFileURL(path.join(DIR, "engine.js")).href);
const src = (name) => fs.readFileSync(path.join(DIR, name), "utf8");

/* ------------------------------------------------------------------ *
 * 법령에서 직접 옮긴 기대값 계산(엔진과 무관)
 * ------------------------------------------------------------------ */
const DAY = 86400000;
const ser = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY);
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const ymd = (s) => s.split("-").map(Number);
const toStr = (n) => new Date(n * DAY).toISOString().slice(0, 10);

// 기산일부터 n개월이 끝나는 날(민법 §160②③)
function civilExpiry([y, m, d], n) {
  const t = y * 12 + (m - 1) + n;
  const ty = Math.floor(t / 12);
  const tm = (t % 12) + 1;
  if (d <= lastDay(ty, tm)) return ser(ty, tm, d) - 1; // ②항: 해당일의 전일
  return ser(ty, tm, lastDay(ty, tm)); // ③항: 해당일이 없으면 그 달 말일
}
// 취임일(초일 산입)~퇴직일(포함)의 [만 개월수, 남는 일수]
function civilMonthsDays(startStr, endStr) {
  const s = ymd(startStr);
  const end = ser(...ymd(endStr));
  let n = 0;
  while (civilExpiry(s, n + 1) <= end) n += 1;
  return [n, end - civilExpiry(s, n)];
}
const later = (a, b) => (a > b ? a : b);
const earlier = (a, b) => (a < b ? a : b);
// 구간별 [만 개월수, 남는 일수] (2012~2019, 2020 이후) — 이 시험의 사례는 모두 2012년 이후 취임
function eraMonths(hire, retire) {
  const out = { mid: [0, 0], post: [0, 0], total: civilMonthsDays(hire, retire) };
  if (hire <= "2019-12-31" && retire >= "2012-01-01") out.mid = civilMonthsDays(later(hire, "2012-01-01"), earlier(retire, "2019-12-31"));
  if (retire >= "2020-01-01") out.post = civilMonthsDays(later(hire, "2020-01-01"), retire);
  return out;
}
const ceilMonths = ([m, d]) => m + (d > 0 ? 1 : 0); // 소득세법 §22④1호

const r = Math.round;
function incomeTax(base) { // 소득세법 §55① 표
  if (base <= 0) return 0;
  if (base <= 14_000_000) return r(base * 0.06);
  if (base <= 50_000_000) return 840_000 + r((base - 14_000_000) * 0.15);
  if (base <= 88_000_000) return 6_240_000 + r((base - 50_000_000) * 0.24);
  if (base <= 150_000_000) return 15_360_000 + r((base - 88_000_000) * 0.35);
  if (base <= 300_000_000) return 37_060_000 + r((base - 150_000_000) * 0.38);
  if (base <= 500_000_000) return 94_060_000 + r((base - 300_000_000) * 0.40);
  if (base <= 1_000_000_000) return 174_060_000 + r((base - 500_000_000) * 0.42);
  return 384_060_000 + r((base - 1_000_000_000) * 0.45);
}
function retirementTax(income, years) { // 소득세법 §48①②·§55② + 지방소득세 10%
  if (income <= 0) return 0;
  let d1;
  if (years <= 5) d1 = 1_000_000 * years;
  else if (years <= 10) d1 = 5_000_000 + 2_000_000 * (years - 5);
  else if (years <= 20) d1 = 15_000_000 + 2_500_000 * (years - 10);
  else d1 = 40_000_000 + 3_000_000 * (years - 20);
  d1 = Math.min(d1, income); // §48②
  const conv = r(((income - d1) * 12) / years);
  let d2;
  if (conv <= 8_000_000) d2 = conv;
  else if (conv <= 70_000_000) d2 = 8_000_000 + r((conv - 8_000_000) * 0.6);
  else if (conv <= 100_000_000) d2 = 45_200_000 + r((conv - 70_000_000) * 0.55);
  else if (conv <= 300_000_000) d2 = 61_700_000 + r((conv - 100_000_000) * 0.45);
  else d2 = 151_700_000 + r((conv - 300_000_000) * 0.35);
  const nat = r((incomeTax(conv - d2) * years) / 12);
  return nat + r(nat * 0.1);
}
function earnedTax(gross, personalDed) { // 소득세법 §47①·§55①·§59①② + 지방소득세 10%
  if (gross <= 0) return 0;
  let ded;
  if (gross <= 5_000_000) ded = r(gross * 0.7);
  else if (gross <= 15_000_000) ded = 3_500_000 + r((gross - 5_000_000) * 0.4);
  else if (gross <= 45_000_000) ded = 7_500_000 + r((gross - 15_000_000) * 0.15);
  else if (gross <= 100_000_000) ded = 12_000_000 + r((gross - 45_000_000) * 0.05);
  else ded = 14_750_000 + r((gross - 100_000_000) * 0.02);
  ded = Math.min(ded, 20_000_000, gross);
  const calc = incomeTax(Math.max(0, gross - ded - personalDed));
  let credit = calc <= 1_300_000 ? r(calc * 0.55) : 715_000 + r((calc - 1_300_000) * 0.3);
  let cap;
  if (gross <= 33_000_000) cap = 740_000;
  else if (gross <= 70_000_000) cap = Math.max(660_000, 740_000 - r((gross - 33_000_000) * 0.008));
  else if (gross <= 120_000_000) cap = Math.max(500_000, 660_000 - r((gross - 70_000_000) / 2));
  else cap = Math.max(200_000, 500_000 - r((gross - 120_000_000) / 2));
  credit = Math.min(credit, cap);
  const nat = Math.max(0, calc - credit);
  return nat + r(nat * 0.1);
}
function corpTax(base) { // 법인세법 §55①1호 + 법인지방소득세 10%
  if (base <= 0) return 0;
  let nat;
  if (base <= 200_000_000) nat = r(base * 0.1);
  else if (base <= 20_000_000_000) nat = 20_000_000 + r((base - 200_000_000) * 0.2);
  else if (base <= 300_000_000_000) nat = 3_980_000_000 + r((base - 20_000_000_000) * 0.22);
  else nat = 65_580_000_000 + r((base - 300_000_000_000) * 0.25);
  return nat + r(nat * 0.1);
}
/**
 * 법령 기준 합계 세금(2012년 이후 취임·연평균 급여 직접 입력).
 *  limitMid/limitPost: 한도 근무월수(§22④1호), years: 근속연수(§48①), corpMonths: 법인 1배수 근속월수(규칙 §22⑤)
 *  bylaw=true 면 정관 한도 = 지급액(손금불산입 없음), false 면 1배수 초과분 손금불산입·상여.
 */
function lawTotal({ payout, avgMid, avgPost, limitMid, limitPost, years, corpMonths, last1Yr, regularSalary, personalDed, corpBase, bylaw }) {
  const corpCap = bylaw ? payout : r((last1Yr * corpMonths) / 120);
  const allowed = Math.min(payout, corpCap);
  const bonus = payout - allowed;
  const sec22Cap = r((avgMid * limitMid * 3) / 120) + r((avgPost * limitPost * 2) / 120);
  const excess = Math.max(0, allowed - sec22Cap);
  const retIncome = allowed - excess;
  const converted = bonus + excess;
  const ret = retirementTax(retIncome, years);
  const earn = converted > 0 ? earnedTax(regularSalary + converted, personalDed) - earnedTax(regularSalary, personalDed) : 0;
  const corp = bonus > 0 ? corpTax(corpBase + bonus) - corpTax(corpBase) : 0;
  return { corpCap, sec22Cap, retIncome, converted, ret, earn, corp, total: ret + earn + corp };
}

/* ------------------------------------------------------------------ *
 * 엔진 입력
 * ------------------------------------------------------------------ */
const BASE = {
  periodInputMode: "dates", hireDate: "2016-01-01", retireDate: "2026-12-31", excludedMonths: 0,
  pre2012Method: "pro_rata", salaryInputBasis: "annual_avg",
  pay2012_2019Input: 120_000_000, pay2020_plusInput: 180_000_000,
  last1YrTotalSalaryWon: 200_000_000, retireYearRegularSalaryWon: 200_000_000,
  plannedSeveranceWon: 660_000_000, bylawStatus: "valid_bylaw", hasCustomBylawCap: false,
  personalDeductionWon: 1_500_000, otherTaxCreditsWon: 0, corpTaxableBeforeWon: 300_000_000,
  isSmallRentalCorp: false, isRealisticRetirement: "realistic", roundingMode: "standard_round",
};
function run(patch = {}) {
  const res = E.evaluateRetirePaySim({ ...BASE, ...patch, schemaVersion: E.SCHEMA_VERSION });
  assert.equal(res.valid, true, JSON.stringify(res.errors));
  return res;
}
const md = (h, t) => {
  const d = E.diffInclusiveMonthsDays(E.parseYmd(h), E.parseYmd(t));
  return [d.fullMonths, d.remDays];
};
// 화면에 나가는 글 전부(헤드라인·요약·KPI·표·경보·근거·유의사항)
function shownStrings(res) {
  const out = [];
  const walk = (o) => {
    if (typeof o === "string") out.push(o);
    else if (o && typeof o === "object") Object.values(o).forEach(walk);
  };
  walk(res.view);
  walk(res.statutes);
  walk(res.cautions);
  out.push(E.formatSummaryText(res));
  return out;
}

/* ================================================================== *
 * C35 — 취임일 29~31일 + 짧은 달 말일 퇴직: 남는 일수 1일이 생기면 안 된다
 * ================================================================== */
test("retire-pay-sim#C35 월수: 해당일이 없는 달은 말일에 기간이 끝난다(민법 §160③)", () => {
  // 03-31 기산 63개월의 해당일(2026-06-31)이 없으므로 06-30에 만료 → 정확히 63개월
  assert.deepEqual(md("2021-03-31", "2026-06-30"), [63, 0]);
  // 2016-02-29 기산 10년: 2026-02-29가 없으므로 02-28 만료 → 정확히 120개월
  assert.deepEqual(md("2016-02-29", "2026-02-28"), [120, 0]);
  // 01-30 기산 1개월: 02-30이 없으므로 02-28 만료 → 1개월 0일
  assert.deepEqual(md("2026-01-30", "2026-02-28"), [1, 0]);
  assert.deepEqual(md("2025-01-31", "2026-02-28"), [13, 0]);
  assert.deepEqual(md("2024-01-31", "2026-04-30"), [27, 0]);
  // 윤년 2월: 2023-12-31 기산 2개월은 2024-02-29 만료(02-28 퇴직이면 1개월 29일)
  assert.deepEqual(md("2023-12-31", "2024-02-29"), [2, 0]);
  assert.deepEqual(md("2023-12-31", "2024-02-28"), [1, 29]);
});

test("retire-pay-sim#C35 2021-03-31~2026-06-30 1.9억: 한도 월수 63개월 → 한도 1억8,900만 원, 합계 29,131,740원", () => {
  const res = run({ hireDate: "2021-03-31", retireDate: "2026-06-30", pay2012_2019Input: 0, pay2020_plusInput: 180_000_000, plannedSeveranceWon: 190_000_000 });
  // 법령: 63개월 0일 → 한도 월수 63, 근속연수 6년(5년 3개월 → 절상)
  assert.equal(res.periods.m3Sec22, 63);
  assert.equal(res.periods.serviceYearsSec48, 6);
  // 1억8천만 × 1/10 × 63/12 × 2 = 189,000,000
  assert.equal(res.caps.cap20PlusWon, 189_000_000);
  const law = lawTotal({ payout: 190_000_000, avgMid: 0, avgPost: 180_000_000, limitMid: 0, limitPost: 63, years: 6, corpMonths: 63, last1Yr: 200_000_000, regularSalary: 200_000_000, personalDed: 1_500_000, corpBase: 300_000_000, bylaw: true });
  assert.equal(law.total, 29_131_740);
  assert.equal(res.scenarioB_withBylaw.sec22ExcessEarnedWon, 1_000_000);
  assert.equal(res.scenarioB_withBylaw.totalCombinedTaxWon, 29_131_740);
});

test("retire-pay-sim#C35 2016-02-29~2026-02-28 3억: 근속연수 10년(11년 아님) → 합계 42,889,000원", () => {
  const res = run({ hireDate: "2016-02-29", retireDate: "2026-02-28", plannedSeveranceWon: 300_000_000 });
  assert.equal(res.periods.serviceYearsSec48, 10);
  assert.deepEqual([res.periods.raw.total.fullMonths, res.periods.raw.total.remDays], [120, 0]);
  // 한도 월수: 2012~2019 구간 2016-02-29~2019-12-31 = 46개월 2일 → 47, 2020 이후 2020-01-01~2026-02-28 = 74개월
  const law = lawTotal({ payout: 300_000_000, avgMid: 120_000_000, avgPost: 180_000_000, limitMid: 47, limitPost: 74, years: 10, corpMonths: 120, last1Yr: 200_000_000, regularSalary: 200_000_000, personalDed: 1_500_000, corpBase: 300_000_000, bylaw: true });
  assert.equal(law.sec22Cap, 141_000_000 + 222_000_000);
  assert.equal(law.total, 42_889_000);
  assert.equal(res.periods.m2Sec22, 47);
  assert.equal(res.periods.m3Sec22, 74);
  assert.equal(res.scenarioB_withBylaw.totalCombinedTaxWon, 42_889_000);
});

test("retire-pay-sim#C35 2026-01-30~2026-02-28 300만: 1개월(2개월 아님) → 한도 200만 원, 합계 418,440원", () => {
  const res = run({ hireDate: "2026-01-30", retireDate: "2026-02-28", pay2012_2019Input: 0, pay2020_plusInput: 120_000_000, plannedSeveranceWon: 3_000_000, last1YrTotalSalaryWon: 120_000_000 });
  assert.equal(res.periods.m3Sec22, 1);
  assert.equal(res.caps.cap20PlusWon, 2_000_000); // 1억2천만 × 1/10 × 1/12 × 2
  const law = lawTotal({ payout: 3_000_000, avgMid: 0, avgPost: 120_000_000, limitMid: 0, limitPost: 1, years: 1, corpMonths: 1, last1Yr: 120_000_000, regularSalary: 200_000_000, personalDed: 1_500_000, corpBase: 300_000_000, bylaw: true });
  assert.equal(law.total, 418_440);
  assert.equal(res.scenarioB_withBylaw.totalCombinedTaxWon, 418_440);
});

test("retire-pay-sim#C35 재검증 추가 사례 2건: 13개월·27개월", () => {
  // 2025-01-31~2026-02-28: 13개월 → 한도 1억2천만 × 1/10 × 13/12 × 2 = 2,600만, 3,000만 지급(정관 구비) 합계 3,332,560원
  const a = run({ hireDate: "2025-01-31", retireDate: "2026-02-28", pay2012_2019Input: 0, pay2020_plusInput: 120_000_000, last1YrTotalSalaryWon: 120_000_000, plannedSeveranceWon: 30_000_000, bylawStatus: "no_bylaw" });
  assert.equal(a.caps.cap20PlusWon, 26_000_000);
  const lawA = lawTotal({ payout: 30_000_000, avgMid: 0, avgPost: 120_000_000, limitMid: 0, limitPost: 13, years: 2, corpMonths: 13, last1Yr: 120_000_000, regularSalary: 200_000_000, personalDed: 1_500_000, corpBase: 300_000_000, bylaw: true });
  assert.equal(lawA.total, 3_332_560);
  assert.equal(a.scenarioB_withBylaw.totalCombinedTaxWon, 3_332_560);
  // 2024-01-31~2026-04-30: 27개월 → 한도 1억8천만 × 1/10 × 27/12 × 2 = 8,100만, 1억 지급 합계 18,612,110원
  const b = run({ hireDate: "2024-01-31", retireDate: "2026-04-30", pay2012_2019Input: 0, plannedSeveranceWon: 100_000_000 });
  assert.equal(b.caps.cap20PlusWon, 81_000_000);
  const lawB = lawTotal({ payout: 100_000_000, avgMid: 0, avgPost: 180_000_000, limitMid: 0, limitPost: 27, years: 3, corpMonths: 27, last1Yr: 200_000_000, regularSalary: 200_000_000, personalDed: 1_500_000, corpBase: 300_000_000, bylaw: true });
  assert.equal(lawB.total, 18_612_110);
  assert.equal(b.scenarioB_withBylaw.totalCombinedTaxWon, 18_612_110);
});

/* ================================================================== *
 * N1 — 만료일 하루 전 퇴직을 만 개월로 세면 안 된다
 * ================================================================== */
test("retire-pay-sim#N1 월수: 만료일 하루 전 퇴직은 만 개월에 못 미친다", () => {
  // 03-31 기산 63개월은 06-30 만료 → 06-29 퇴직은 62개월 + 30일(05-31~06-29)
  assert.deepEqual(md("2021-03-31", "2026-06-29"), [62, 30]);
  // 01-31 기산 1개월은 02-28 만료 → 02-27 퇴직은 0개월 28일
  assert.deepEqual(md("2025-01-31", "2025-02-27"), [0, 28]);
  // 01-30 기산 25개월은 2026-02-28 만료 → 02-27 퇴직은 24개월 + 29일(01-30~02-27)
  assert.deepEqual(md("2024-01-30", "2026-02-27"), [24, 29]);
  assert.deepEqual(md("2025-01-29", "2025-02-27"), [0, 30]);
  assert.deepEqual(md("2025-03-31", "2025-04-29"), [0, 30]);
});

test("retire-pay-sim#N1 2021-03-31~2026-06-29 정관 미비 1.5억: 1배수 근속 62개월 → 한도 1억2,400만 원, 합계 29,438,640원", () => {
  const res = run({ hireDate: "2021-03-31", retireDate: "2026-06-29", pay2012_2019Input: 0, pay2020_plusInput: 180_000_000, last1YrTotalSalaryWon: 240_000_000, plannedSeveranceWon: 150_000_000, bylawStatus: "no_bylaw" });
  // 법인세법 시행규칙 §22⑤: 1개월 미만 불산입 → 62개월. 2억4천만 × 1/10 × 62/12 = 124,000,000
  assert.equal(res.periods.corpRule22Months, 62);
  assert.equal(res.caps.noBylawCorpCapWon, 124_000_000);
  // 한도 월수(절상)·근속연수는 63개월·6년 그대로
  assert.equal(res.periods.m3Sec22, 63);
  assert.equal(res.periods.serviceYearsSec48, 6);
  const law = lawTotal({ payout: 150_000_000, avgMid: 0, avgPost: 180_000_000, limitMid: 0, limitPost: 63, years: 6, corpMonths: 62, last1Yr: 240_000_000, regularSalary: 200_000_000, personalDed: 1_500_000, corpBase: 300_000_000, bylaw: false });
  assert.deepEqual([law.ret, law.earn, law.corp, law.total], [13_068_000, 10_650_640, 5_720_000, 29_438_640]);
  const c = res.scenarioC_noBylaw;
  assert.equal(c.corpDisallowedBonusWon, 26_000_000);
  assert.deepEqual([c.retTax.totalTaxWon, c.incEarnedTotalWon, c.incCorpTotalWon, c.totalCombinedTaxWon], [13_068_000, 10_650_640, 5_720_000, 29_438_640]);
});

test("retire-pay-sim#N1 2025-01-31~2025-02-27 정관 미비: 1개월 미만이라 1배수 한도 0원", () => {
  const res = run({ hireDate: "2025-01-31", retireDate: "2025-02-27", pay2012_2019Input: 0, last1YrTotalSalaryWon: 240_000_000, plannedSeveranceWon: 150_000_000, bylawStatus: "no_bylaw" });
  assert.equal(res.periods.corpRule22Months, 0);
  assert.equal(res.caps.noBylawCorpCapWon, 0);
  assert.equal(res.periods.m3Sec22, 1); // 소득세법 한도 월수는 1개월 미만 절상
});

test("retire-pay-sim#C35·N1 대조군: 15일 취임은 종전과 같다", () => {
  assert.deepEqual(md("2021-03-15", "2026-06-14"), [63, 0]);
  assert.deepEqual(md("2021-03-15", "2026-06-13"), [62, 30]);
  assert.deepEqual(md("2016-01-01", "2026-12-31"), [132, 0]);
  assert.deepEqual(md("2008-05-15", "2026-08-20"), [219, 6]);
  assert.deepEqual(md("2024-04-10", "2026-10-25"), [30, 16]);
});

test("retire-pay-sim#C35·N1 전수 대조: 엔진 월수 = 민법 §160 월수(취임 2023-12-01~2025-03-31 × 퇴직 800일)", () => {
  let pairs = 0;
  for (let a = ser(2023, 12, 1); a <= ser(2025, 3, 31); a++) {
    const h = toStr(a);
    for (let b = a; b <= a + 800; b++) {
      const t = toStr(b);
      const got = md(h, t);
      const want = civilMonthsDays(h, t);
      if (got[0] !== want[0] || got[1] !== want[1]) assert.fail(`${h}~${t}: 엔진 ${got} / 민법 ${want}`);
      pairs += 1;
    }
  }
  assert.ok(pairs > 380_000);
});

test("retire-pay-sim#C35·N1 구간 분할: 엔진의 구간별 월수 = 민법 월수(29~31일 취임 포함)", () => {
  for (const [h, t] of [["2016-02-29", "2026-02-28"], ["2018-08-31", "2026-06-29"], ["2019-10-31", "2026-02-27"], ["2015-05-31", "2019-11-30"], ["2021-03-31", "2026-06-30"]]) {
    const res = run({ hireDate: h, retireDate: t, plannedSeveranceWon: 100_000_000 });
    const law = eraMonths(h, t);
    assert.equal(res.periods.m2Sec22, ceilMonths(law.mid), `${h}~${t} 2012~2019`);
    assert.equal(res.periods.m3Sec22, ceilMonths(law.post), `${h}~${t} 2020 이후`);
    assert.equal(res.periods.corpRule22Months, law.total[0], `${h}~${t} 법인 근속월수`);
    assert.equal(res.periods.serviceYearsSec48, Math.max(1, Math.ceil(ceilMonths(law.total) / 12)), `${h}~${t} 근속연수`);
  }
});

/* ================================================================== *
 * C34 — 제외월수는 퇴직소득세 근속연수(영 §105① 단서)에만 반영
 * ================================================================== */
const S12 = { pay2012_2019Input: 150_000_000, pay2020_plusInput: 150_000_000, plannedSeveranceWon: 400_000_000 };

test("retire-pay-sim#C34 제외월수 12개월: 한도 근무월수·법인 1배수 근속월수는 그대로, 근속연수만 10년", () => {
  const res = run({ ...S12, excludedMonths: 12 });
  // 2016-01-01~2026-12-31: 2012~2019 구간 48개월, 2020 이후 84개월, 전체 132개월
  assert.equal(res.periods.m2Sec22, 48);
  assert.equal(res.periods.m3Sec22, 84);
  assert.equal(res.periods.corpRule22Months, 132);
  // 근속연수: (132 − 12)개월 = 10년
  assert.equal(res.periods.serviceYearsSec48, 10);
  // 한도: 1.5억 × 1/10 × 48/12 × 3 + 1.5억 × 1/10 × 84/12 × 2 = 1.8억 + 2.1억 = 3.9억
  assert.equal(res.caps.cap1219Won, 180_000_000);
  assert.equal(res.caps.cap20PlusWon, 210_000_000);
  assert.equal(res.caps.optimalCapPayoutWon, 390_000_000);
  // 정관 미비 1배수: 2억 × 1/10 × 132/12 = 2.2억
  assert.equal(res.caps.noBylawCorpCapWon, 220_000_000);
  const law = lawTotal({ payout: 400_000_000, avgMid: 150_000_000, avgPost: 150_000_000, limitMid: 48, limitPost: 84, years: 10, corpMonths: 132, last1Yr: 200_000_000, regularSalary: 200_000_000, personalDed: 1_500_000, corpBase: 300_000_000, bylaw: true });
  assert.equal(law.total, 71_438_400);
  assert.equal(res.scenarioB_withBylaw.totalCombinedTaxWon, 71_438_400);
  const lawC = lawTotal({ payout: 400_000_000, avgMid: 150_000_000, avgPost: 150_000_000, limitMid: 48, limitPost: 84, years: 10, corpMonths: 132, last1Yr: 200_000_000, regularSalary: 200_000_000, personalDed: 1_500_000, corpBase: 300_000_000, bylaw: false });
  assert.equal(res.scenarioC_noBylaw.totalCombinedTaxWon, lawC.total);
});

test("retire-pay-sim#C34 제외월수를 넣어도 한도·1배수는 제외월수 0일 때와 같고 근속연수만 줄어든다", () => {
  const zero = run({ ...S12, excludedMonths: 0 });
  const ex = run({ ...S12, excludedMonths: 12 });
  assert.deepEqual(ex.caps, zero.caps);
  assert.deepEqual([ex.periods.m1Sec22, ex.periods.m2Sec22, ex.periods.m3Sec22, ex.periods.mTotSec22, ex.periods.corpRule22Months],
    [zero.periods.m1Sec22, zero.periods.m2Sec22, zero.periods.m3Sec22, zero.periods.mTotSec22, zero.periods.corpRule22Months]);
  assert.equal(zero.periods.serviceYearsSec48, 11);
  assert.equal(ex.periods.serviceYearsSec48, 10);
  // 1개월만 빼도 11년 미만이 아니므로(131개월 → 10년 11개월) 근속연수 11년 그대로
  assert.equal(run({ ...S12, excludedMonths: 1 }).periods.serviceYearsSec48, 11);
  // 수동 구간 입력에서도 같다: 10개월20일/96개월/80개월20일, 제외 24개월
  const manual = { periodInputMode: "manual_periods", pre2012FullMonths: 10, pre2012RemDays: 20, p1219FullMonths: 96, p1219RemDays: 0, post2020FullMonths: 80, post2020RemDays: 20, plannedSeveranceWon: 800_000_000 };
  const m0 = run({ ...manual, excludedMonths: 0 });
  const m24 = run({ ...manual, excludedMonths: 24 });
  assert.deepEqual(m24.caps, m0.caps);
  assert.equal(m24.periods.m3Sec22, 81);
  // 전체 187개월 10일 → 근속 16년, 24개월 제외 163개월 10일 → 14년
  assert.equal(m0.periods.serviceYearsSec48, 16);
  assert.equal(m24.periods.serviceYearsSec48, 14);
});

test("retire-pay-sim#C34 화면이 제외월수 처리 범위를 밝힌다", () => {
  const ex = run({ ...S12, excludedMonths: 12 });
  const caution = ex.cautions.find((c) => c.includes("제외월수 12개월"));
  assert.ok(caution, "제외월수 유의사항이 있어야 한다");
  assert.match(caution, /소득세법 시행령 제105조제1항 단서/);
  assert.match(caution, /근속연수에서만/);
  assert.match(caution, /소득세법 제22조제4항제1호/);
  assert.match(caution, /법인세법 시행규칙 제22조제5항/);
  assert.ok(shownStrings(ex).some((s) => s.includes("제외월수 12개월 차감(영 §105① 단서)")), "표 1 근속연수 주석");
  const zero = run({ ...S12, excludedMonths: 0 });
  assert.ok(!zero.cautions.some((c) => c.includes("제외월수")), "제외월수 0이면 문구를 붙이지 않는다");
  assert.equal(zero.cautions.length, 3);
  // 입력 칸 도움말
  const ui = src("ui.js");
  const hint = /excludedMonths:\s*\{[^}]*hint:\s*"([^"]*)"/.exec(ui)[1];
  assert.match(hint, /소득세법 시행령 §105① 단서/);
  assert.match(hint, /근속연수에서만/);
  assert.match(hint, /줄이지 않습니다/);
  assert.ok(!src("engine.js").includes("최신 구간부터 차감"));
});

/* ================================================================== *
 * C21 · C33 — 조문 번호
 * ================================================================== */
test("retire-pay-sim#C21 퇴직소득 지방소득세 근거는 지방세법 §92④·§103조의13①(§103조의3 아님)", () => {
  const res = run();
  const row7 = res.view.tables.find((t) => t.id === "retirement-step-table").rows[6];
  assert.equal(row7.cells[2], "소득세법 §55② · 지방세법 §92④·§103조의13①");
  for (const s of shownStrings(res)) assert.ok(!/103조의3(?!\d)/.test(s), s);
  const engine = src("engine.js");
  assert.ok(!/103조의3(?!\d)/.test(engine), "engine.js 에 지방세법 제103조의3(양도소득 세율)이 남아 있으면 안 된다");
  assert.match(engine, /지방세법 제92조제4항·제103조의13제1항/);
  // 계산값은 그대로: 지방소득세 = 원천징수 소득세의 10%
  assert.equal(res.activeScenario.retTax.localTaxWon, Math.round(res.activeScenario.retTax.natTaxWon * 0.1));
});

test("retire-pay-sim#C33 지방세 끝수 근거는 지방세기본법 §59(없는 조문 §20의2 삭제)", () => {
  for (const name of ["engine.js", "ui.js", "index.html"]) {
    const text = src(name);
    assert.ok(!/20조?의2/.test(text), `${name} 에 지방세기본법 제20조의2가 남아 있으면 안 된다`);
  }
  const engine = src("engine.js");
  assert.match(engine, /지방세기본법 제59조/);
  assert.match(engine, /지방세기본법 §59/);
});

/* ================================================================== *
 * C28 · C29 — 임의 중간정산 문구
 * ================================================================== */
test("retire-pay-sim#C28 임의 중간정산: '퇴직소득 0원'을 단정하지 않고 소득세법 시행령 §43②를 따로 안내한다", () => {
  const res = run({ isRealisticRetirement: "non_realistic_interim" });
  assert.match(res.view.headline, /당기 법인 손금 인정 0원/);
  assert.ok(!res.view.headline.includes("퇴직소득·손금 인정 0원"));
  assert.match(res.view.summary, /소득세법 시행령 제43조제2항/);
  assert.match(res.view.summary, /근로자퇴직급여 보장법 시행령 제3조제1항/);
  assert.match(res.view.summary, /퇴직연금제도 폐지/);
  assert.match(res.view.summary, /임원도 지급받은 날 퇴직한 것으로 보아 퇴직소득/);
  assert.match(res.view.summary, /법인세법 시행령 제44조제1항·제2항 및 시행규칙 제22조제2항·제3항/);
  const kpi = res.view.kpis.find((k) => k.label.includes("가지급금 전환액"));
  assert.equal(kpi.tag, "당기 법인 손금 0원");
  const alert = res.view.alerts.find((a) => a.tag === "가지급금 중대 경보");
  assert.match(alert.body, /소득세법 시행령 제43조제2항/);
  for (const s of shownStrings(res)) {
    assert.ok(!s.includes("당기 퇴직소득 및 법인 손금으로 전혀 인정되지"), s);
    assert.ok(!s.includes("손금·퇴직소득 0원"), s);
    assert.ok(!s.includes("퇴직소득·손금 인정 0원"), s);
  }
  // 요약 복사 글에도 같은 헤드라인이 나간다
  assert.match(E.formatSummaryText(res), /당기 법인 손금 인정 0원/);
});

test("retire-pay-sim#C29 인정이자: 연 4.6%는 가중평균차입이자율 원칙과 함께만 나온다", () => {
  const res = run({ isRealisticRetirement: "non_realistic_interim" });
  const with46 = shownStrings(res).filter((s) => s.includes("4.6%"));
  assert.ok(with46.length >= 1, "당좌대출이자율 4.6% 설명은 남아 있어야 한다");
  for (const s of with46) {
    assert.match(s, /가중평균차입이자율이 원칙/);
    assert.match(s, /당좌대출이자율 연 4\.6%/);
    assert.match(s, /법인세법 시행령 제89조제3항/);
  }
  for (const s of shownStrings(res)) {
    assert.ok(!s.includes("연 4.6% 인정이자"), s);
    assert.ok(!s.includes("인정이자 연 4.6%"), s);
  }
  const engine = src("engine.js");
  assert.ok(!engine.includes("연 4.6% 인정이자"));
  assert.ok(!engine.includes("인정이자 연 4.6%"));
});

/* ================================================================== *
 * C30 · C31 — 배수 급조 인상 규정(대법원 2015두50153)
 * ================================================================== */
test("retire-pay-sim#C30 유의사항: 부당행위계산·전액이 아니라 영 §44④1호·⑤ 규정 불해당 → 1배수 초과분 손금불산입", () => {
  const res = run();
  const c = res.cautions.find((x) => x.includes("배수를 급격히 인상"));
  assert.ok(c);
  assert.match(c, /법인세법 시행령 제44조제4항제1호·제5항의 임원 퇴직급여 규정으로 인정되지 않아/);
  assert.match(c, /제2호의 1배수 산식 금액을 넘는 부분이 손금불산입될 수 있습니다/);
  assert.match(c, /대법원 2016\.2\.18\. 선고 2015두50153 판결/);
  assert.ok(!c.includes("부당행위"));
  assert.ok(!c.includes("전액 손금불산입"));
});

test("retire-pay-sim#C30 유의사항: 1배수 산식은 '같은 조 제4항제2호'로 가리킨다(호가 없는 제5항을 받는 '같은 항 제2호' 아님)", () => {
  // 법인세법 시행령 제44조: 1배수 산식은 제4항제2호, 제5항에는 호가 없다.
  for (const patch of [{}, { bylawStatus: "no_bylaw" }, { isRealisticRetirement: "non_realistic_interim" }]) {
    const res = run(patch);
    const c = res.cautions.find((x) => x.includes("배수를 급격히 인상"));
    assert.ok(c);
    assert.ok(
      c.includes("법인세법 시행령 제44조제4항제1호·제5항의 임원 퇴직급여 규정으로 인정되지 않아, 같은 조 제4항제2호의 1배수 산식 금액을 넘는 부분이 손금불산입될 수 있습니다(대법원 2016.2.18. 선고 2015두50153 판결)."),
      c,
    );
    for (const s of shownStrings(res)) assert.ok(!s.includes("같은 항 제2호"), s);
  }
  for (const name of ["engine.js", "ui.js", "index.html"]) assert.ok(!src(name).includes("같은 항 제2호"), name);
});

test("retire-pay-sim#C31 정관 규정 점검 경보: '부당행위계산으로 부인' 문구가 없다", () => {
  const res = run({ bylawStatus: "no_bylaw" });
  const alert = res.view.alerts.find((a) => a.tag === "정관 규정 점검");
  assert.ok(alert);
  assert.match(alert.body, /법인세법 시행령 제44조제4항제1호·제5항의 퇴직급여 규정으로 인정되지 않아 같은 1배수 한도가 적용될 수 있습니다/);
  for (const patch of [{}, { bylawStatus: "no_bylaw" }, { isRealisticRetirement: "non_realistic_interim" }]) {
    for (const s of shownStrings(run(patch))) assert.ok(!s.includes("부당행위"), s);
  }
  for (const name of ["engine.js", "ui.js", "index.html"]) assert.ok(!src(name).includes("부당행위"), name);
});

/* ================================================================== *
 * 판본 값·JSON-LD·대표 사례
 * ================================================================== */
test("판본 값이 한 벌로 맞고 JSON-LD 가 올바른 JSON 이다", () => {
  const html = src("index.html");
  const ui = src("ui.js");
  assert.equal(E.SCHEMA_VERSION, "20261226a");
  assert.match(ui, /const UI_SCHEMA_VERSION = "20261226a";/);
  assert.match(ui, /from "\.\/engine\.js\?v=20261226a"/);
  assert.match(html, /src="\.\/ui\.js\?v=20261226a"/);
  const versions = [...html.matchAll(/data-schema-version="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(versions, ["20261226a", "20261226a", "20261226a"]);
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(ld.length, 1);
  const graph = JSON.parse(ld[0][1])["@graph"];
  assert.ok(graph.some((g) => g["@type"] === "FAQPage"));
});

test("대표 사례 3건(취임일 1·15·10일, 제외월수 0)의 결과는 수정 전과 같다", () => {
  // 수정 전 엔진(사본)에서 뽑은 값: [한도 맞춤 지급액, ① 합계, ② 합계, ③ 합계]
  const before = [
    [396_000_000, 64_838_400, 176_966_900, 310_392_500],
    [800_000_000, 141_534_800, 217_326_450, 433_775_375],
    [45_000_000, 3_412_200, 77_833_580, 130_459_450],
  ];
  // 첫 사례는 법령 계산으로도 같은 값이 나온다(2016-01-01~2026-12-31: 48개월 + 84개월, 근속 11년, 법인 132개월)
  const args = { payout: 660_000_000, avgMid: 120_000_000, avgPost: 180_000_000, limitMid: 48, limitPost: 84, years: 11, corpMonths: 132, last1Yr: 200_000_000, regularSalary: 200_000_000, personalDed: 1_500_000, corpBase: 300_000_000 };
  assert.equal(lawTotal({ ...args, bylaw: true }).total, before[0][2]);
  assert.equal(lawTotal({ ...args, bylaw: false }).total, before[0][3]);
  assert.equal(lawTotal({ ...args, payout: 396_000_000, bylaw: true }).total, before[0][1]);
  E.PRESETS.forEach((p, i) => {
    const res = E.evaluateRetirePaySim({ ...E.clonePresetValues(i), schemaVersion: E.SCHEMA_VERSION });
    assert.equal(res.valid, true);
    assert.deepEqual(
      [res.caps.optimalCapPayoutWon, res.scenarioA_limitFit.totalCombinedTaxWon, res.scenarioB_withBylaw.totalCombinedTaxWon, res.scenarioC_noBylaw.totalCombinedTaxWon],
      before[i],
      p.id,
    );
  });
});

/* ================================================================== *
 * 2026-12-26 교차리뷰 지적 F4 — 직접 입력도 30일은 1개월 미만
 * ================================================================== */
test("교차리뷰 F4 직접 입력 62개월 30일: 날짜 입력(2021-03-31~2026-06-29)과 같은 62개월로 1배수 한도를 계산한다", () => {
  const common = { pay2012_2019Input: 0, pay2020_plusInput: 180_000_000, last1YrTotalSalaryWon: 200_000_000, plannedSeveranceWon: 110_000_000, bylawStatus: "no_bylaw" };
  const dates = run({ hireDate: "2021-03-31", retireDate: "2026-06-29", ...common });
  const manual = run({ periodInputMode: "manual_periods", pre2012FullMonths: 0, pre2012RemDays: 0, p1219FullMonths: 0, p1219RemDays: 0, post2020FullMonths: 62, post2020RemDays: 30, ...common });
  assert.deepEqual([manual.periods.raw.total.fullMonths, manual.periods.raw.total.remDays], [62, 30]);
  assert.equal(manual.periods.corpRule22Months, 62);
  // 법인세법 시행령 §44④2호·시행규칙 §22⑤: 2억 × 1/10 × 62/12 = 103,333,333
  assert.equal(manual.caps.noBylawCorpCapWon, 103_333_333);
  assert.deepEqual(manual.caps, dates.caps);
  assert.equal(manual.scenarioC_noBylaw.totalCombinedTaxWon, dates.scenarioC_noBylaw.totalCombinedTaxWon);
});

test("교차리뷰 F4 구간을 나눠 직접 입력해도 달력으로 센 전체 개월 수와 같다 (구간이 12월 31일에 끊겨 꽉 찬 1개월은 31일)", () => {
  const p2 = (n) => String(n).padStart(2, "0");
  let checked = 0;
  for (const hy of [2006, 2010, 2011, 2013, 2019, 2021]) for (const hm of [1, 2, 6, 10, 12]) for (const hd of [1, 15, 17, 28, 30, 31])
    for (const [ry, rm, rd] of [[2026, 1, 15], [2026, 2, 28], [2026, 5, 16], [2026, 6, 20], [2026, 6, 29], [2026, 6, 30], [2026, 12, 31]]) {
      if (hd > new Date(hy, hm, 0).getDate()) continue;
      const d = E.computeServicePeriods({ periodInputMode: "dates", hireDateStr: `${hy}-${p2(hm)}-${p2(hd)}`, retireDateStr: `${ry}-${p2(rm)}-${p2(rd)}` });
      const r = d.raw;
      const m = E.computeServicePeriods({
        periodInputMode: "manual_periods",
        pre2012FullMonths: r.pre2012.fullMonths, pre2012RemDays: r.pre2012.remDays,
        p1219FullMonths: r.p2012_2019.fullMonths, p1219RemDays: r.p2012_2019.remDays,
        post2020FullMonths: r.post2020.fullMonths, post2020RemDays: r.post2020.remDays,
      });
      assert.equal(m.corpRule22Months, d.corpRule22Months, `${hy}-${hm}-${hd} ~ ${ry}-${rm}-${rd}`);
      checked++;
    }
  assert.ok(checked > 1000);
});

/* ================================================================== *
 * 2026-12-26 재검토 지적 F3·M2 — 직접 입력도 말일에 시작·끝나는 기간을 날짜 입력과 똑같이 센다 (민법 §160③)
 * ================================================================== */
const manualOf = (raw) => ({
  periodInputMode: "manual_periods",
  pre2012FullMonths: raw.pre2012.fullMonths, pre2012RemDays: raw.pre2012.remDays,
  p1219FullMonths: raw.p2012_2019.fullMonths, p1219RemDays: raw.p2012_2019.remDays,
  post2020FullMonths: raw.post2020.fullMonths, post2020RemDays: raw.post2020.remDays,
});

test("재검토 F3 취임 2016-02-29·퇴직 2026-02-28: 46개월 3일 + 74개월을 직접 넣어도 근속 10년(120개월)이다", () => {
  const dates = run({ hireDate: "2016-02-29", retireDate: "2026-02-28" });
  // 2016-02-29 기산 120개월은 최종 월에 29일이 없어 2026-02-28(말일)에 만료한다 → 딱 10년
  assert.deepEqual(dates.periods.raw.total, { fullMonths: 120, remDays: 0 });
  assert.deepEqual([dates.periods.raw.p2012_2019, dates.periods.raw.post2020], [{ fullMonths: 46, remDays: 3 }, { fullMonths: 74, remDays: 0 }]);
  const manual = run(manualOf(dates.periods.raw));
  assert.equal(manual.periods.serviceYearsSec48, 10);
  assert.deepEqual(manual.periods, dates.periods);
  assert.deepEqual(manual.caps, dates.caps);
  assert.equal(manual.activeScenario.totalCombinedTaxWon, dates.activeScenario.totalCombinedTaxWon);
  assert.equal(manual.periods.totalIsSum, false);
});

test("재검토 M2 취임 2008-03-31·퇴직 2026-06-30: 세 구간을 직접 넣어도 전체 월수·한도가 날짜 입력과 같다", () => {
  const dates = run({ hireDate: "2008-03-31", retireDate: "2026-06-30" });
  assert.deepEqual(dates.periods.raw.total, { fullMonths: 219, remDays: 0 }); // 03-31 기산 219개월 → 06월에 31일이 없어 06-30 만료
  const manual = run(manualOf(dates.periods.raw));
  assert.equal(manual.periods.mTotSec22, 219);
  assert.deepEqual(manual.periods, dates.periods);
  assert.deepEqual(manual.caps, dates.caps);
  assert.equal(manual.activeScenario.totalCombinedTaxWon, dates.activeScenario.totalCombinedTaxWon);
});

test("재검토 F3·M2 말일·윤일을 포함한 날짜 조합에서 직접 입력과 날짜 입력이 모두 같다", () => {
  const p2 = (n) => String(n).padStart(2, "0");
  const ends = [];
  for (const y of [2008, 2011, 2012, 2016, 2019, 2020, 2026, 2028]) for (let m = 1; m <= 12; m++) {
    const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
    for (const d of new Set([1, 2, 15, 28, 29, 30, dim])) if (d <= dim) ends.push([y, m, d]);
  }
  let checked = 0;
  for (const h of ends) for (const r of ends) {
    if (h[0] * 1e4 + h[1] * 100 + h[2] > r[0] * 1e4 + r[1] * 100 + r[2]) continue;
    const f = ([y, m, d]) => `${y}-${p2(m)}-${p2(d)}`;
    const d = E.computeServicePeriods({ periodInputMode: "dates", hireDateStr: f(h), retireDateStr: f(r) });
    const m = E.computeServicePeriods(manualOf(d.raw));
    assert.deepEqual(m, d, `${f(h)} ~ ${f(r)}`);
    checked++;
  }
  assert.ok(checked > 100_000, String(checked));
});

test("재검토 F3·M2 이어진 날짜로 되살릴 수 없는 구간 값이면 합계로 계산하고 그 사실을 알린다", () => {
  const tag = (r) => r.view.alerts.filter((a) => a.tag === "근무기간 확인");
  // 가운데 구간이 60개월뿐인데 앞뒤 구간에 모두 근무기간이 있다
  const gap = run({ ...manualOf({ pre2012: { fullMonths: 10, remDays: 0 }, p2012_2019: { fullMonths: 60, remDays: 0 }, post2020: { fullMonths: 12, remDays: 0 } }) });
  assert.equal(gap.periods.totalIsSum, true);
  assert.deepEqual(gap.periods.raw.total, { fullMonths: 82, remDays: 0 });
  assert.equal(tag(gap).length, 1);
  assert.match(tag(gap)[0].body, /전체 82개월 0일로 보았으므로/);
  // 10개월 1일은 2월 31일에 시작해야 하므로 달력에 없다
  const impossible = run({ ...manualOf({ pre2012: { fullMonths: 0, remDays: 0 }, p2012_2019: { fullMonths: 10, remDays: 1 }, post2020: { fullMonths: 12, remDays: 0 } }) });
  assert.equal(impossible.periods.totalIsSum, true);
  assert.equal(tag(impossible).length, 1);
  // 구간이 하나뿐이면 그 구간이 곧 전체라 알림이 없다
  const single = run({ ...manualOf({ pre2012: { fullMonths: 0, remDays: 0 }, p2012_2019: { fullMonths: 0, remDays: 0 }, post2020: { fullMonths: 62, remDays: 30 } }) });
  assert.equal(single.periods.totalIsSum, false);
  assert.equal(tag(single).length, 0);
});
