// 2026-12-26 법령 대조 지적 반영 시험 (corp-convert-sim)
// 기대값은 법령 수치에서 이 파일 안에서 따로 계산한다. 엔진의 계산 함수는 불러 쓰지 않고 결과만 견준다.
// 실행: node --test scripts/corp-convert-sim-tests/*.test.mjs  (폴더 경로만 주면 Node 26에서 시험이 돌지 않는다)
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const TOOL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../corp-convert-sim");
const Engine = require(path.join(TOOL_DIR, "calc-engine.js"));
const engineSrc = readFileSync(path.join(TOOL_DIR, "calc-engine.js"), "utf8");
const uiSrc = readFileSync(path.join(TOOL_DIR, "ui.js"), "utf8");
const html = readFileSync(path.join(TOOL_DIR, "index.html"), "utf8");

const fl = Math.floor;

// ───────── 법령 계산기 (엔진과 독립) ─────────
// 소득세법 §55① 종합소득 세율
const IT_BRACKETS = [
  [14_000_000, 0, 6, 0],
  [50_000_000, 840_000, 15, 14_000_000],
  [88_000_000, 6_240_000, 24, 50_000_000],
  [150_000_000, 15_360_000, 35, 88_000_000],
  [300_000_000, 37_060_000, 38, 150_000_000],
  [500_000_000, 94_060_000, 40, 300_000_000],
  [1_000_000_000, 174_060_000, 42, 500_000_000],
  [Infinity, 384_060_000, 45, 1_000_000_000],
];
function incomeTax(base) {
  if (base <= 0) return 0;
  const [, acc, rate, lower] = IT_BRACKETS.find(([upper]) => base <= upper);
  return acc + fl(((base - lower) * rate) / 100);
}
// 법인세법 §55① + 지방세법 §103의20① (200억 이하 구간만)
function corpTaxTotal(base, rental) {
  if (base <= 0) return 0;
  if (rental) return fl((base * 20) / 100) + fl((base * 20) / 1000);
  if (base <= 200_000_000) return fl(base / 10) + fl(base / 100);
  return 20_000_000 + fl(((base - 200_000_000) * 20) / 100) + 2_000_000 + fl(((base - 200_000_000) * 20) / 1000);
}
// 소득세법 §47① 근로소득공제
function earnedDeduction(s) {
  let d;
  if (s <= 5_000_000) d = s * 0.7;
  else if (s <= 15_000_000) d = 3_500_000 + (s - 5_000_000) * 0.4;
  else if (s <= 45_000_000) d = 7_500_000 + (s - 15_000_000) * 0.15;
  else if (s <= 100_000_000) d = 12_000_000 + (s - 45_000_000) * 0.05;
  else d = 14_750_000 + (s - 100_000_000) * 0.02;
  return Math.min(fl(d), 20_000_000);
}
// 소득세법 §59①② 근로소득세액공제
function earnedCredit(s, t) {
  if (s <= 0 || t <= 0) return 0;
  const raw = t <= 1_300_000 ? fl(t * 0.55) : 715_000 + fl((t - 1_300_000) * 0.3);
  let cap;
  if (s <= 33_000_000) cap = 740_000;
  else if (s <= 70_000_000) cap = Math.max(660_000, 740_000 - fl(((s - 33_000_000) * 8) / 1000));
  else if (s <= 120_000_000) cap = Math.max(500_000, 660_000 - fl((s - 70_000_000) / 2));
  else cap = Math.max(200_000, 500_000 - fl((s - 120_000_000) / 2));
  return Math.min(raw, cap, t);
}
// 국민건강보험법 시행령 §44① 1만분의 719, 월별 보험료 상한 4,591,740원(엔진 기존 상수와 같은 고시값)
const HEALTH_CAP_MONTH = 4_591_740;
const healthMonthly = (monthlyIncome) => fl((monthlyIncome * 719) / 10000);
// 노인장기요양보험법 §9①: 비율 0.9448/7.19 = 0.131404… → 소수점 이하 다섯째자리에서 반올림 = 0.1314
const LTC_RATIO_NUM = Math.round((0.9448 / 7.19) * 10000); // 1314
const ltc = (health) => fl((health * LTC_RATIO_NUM) / 10000);
// 국민건강보험법 시행령 별표 4 제3호 (2026-12-26 법제처 원문 조회) — [재산금액 상한(만원), 점수]
const PROPERTY_GRADES = [
  [450, 22], [900, 44], [1350, 66], [1800, 97], [2250, 122], [2700, 146], [3150, 171], [3600, 195], [4050, 219], [4500, 244],
  [5020, 268], [5590, 294], [6220, 320], [6930, 344], [7710, 365], [8590, 386], [9570, 412], [10700, 439], [11900, 465], [13300, 490],
  [14800, 516], [16400, 535], [18300, 559], [20400, 586], [22700, 611], [25300, 637], [28100, 659], [31300, 681], [34900, 706], [38800, 731],
  [43200, 757], [48100, 785], [53600, 812], [59700, 841], [66500, 881], [74000, 921], [82400, 961], [91800, 1001], [103000, 1041], [114000, 1091],
  [127000, 1141], [142000, 1191], [158000, 1241], [176000, 1291], [196000, 1341], [218000, 1391], [242000, 1451], [270000, 1511], [300000, 1571], [330000, 1641],
  [363000, 1711], [399300, 1781], [439230, 1851], [483153, 1921], [531468, 1991], [584615, 2061], [643077, 2131], [707385, 2201], [778124, 2271], [Infinity, 2341],
];
function propertyPoints(taxBase) {
  const net = taxBase - 100_000_000; // 별표 4 제1호 기본공제 1억원
  if (net <= 0) return 0;
  return PROPERTY_GRADES.find(([upperMan]) => net <= upperMan * 10_000)[1];
}
const propertyAnnual = (taxBase) => propertyPoints(taxBase) * 211.5 * 12; // 시행령 §44② 점수당 211.5원

const BASE = {
  annualOperatingProfit: 250_000_000,
  annualGrowthRateBps: 0,
  bizType: "general",
  soleHealthType: "regional",
  regionalPropertyBase: 0,
  familyDeductionCount: 1,
  otherFinancialIncome: 0,
  ceoAnnualSalary: 84_000_000,
  dividendPayoutRatioBps: 0,
  transferPropertyValue: 0,
  acqTaxMode: "none",
  overcrowdedRegHeavy: false,
  capitalAmount: 50_000_000,
  setupFee: 0,
  annualExtraCorpCost: 0,
  taxScheduleMode: "2027_2031_phased",
};
const run = (inp) => {
  const r = Engine.simulateCorpConversion(inp, { includeSensitivity: false });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  return r;
};

// ───────── 화면 스크립트(ui.js)를 가짜 DOM 에서 돌려 실제 표시 문구를 읽는다 ─────────
function loadUi() {
  class El {
    constructor(id) {
      this.id = id; this.value = ""; this.textContent = ""; this.children = []; this.hidden = false; this.className = "";
      this.dataset = {}; this.attrs = {}; this.listeners = {}; this.checked = false; this.disabled = false; this.subs = {};
      const cls = new Set();
      this.classList = { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) };
    }
    replaceChildren(...c) { this.children = [...c]; }
    append(...c) { this.children.push(...c); }
    appendChild(c) { this.children.push(c); return c; }
    setAttribute(k, v) { this.attrs[k] = v; }
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
    querySelector(sel) { return (this.subs[sel] ||= new El(sel)); }
  }
  const els = new Map();
  const document = {
    getElementById(id) { if (!els.has(id)) els.set(id, new El(id)); return els.get(id); },
    createElement: (tag) => new El(tag),
    body: new El("body"),
    readyState: "complete",
    addEventListener() {},
  };
  const window = { CorpConvertEngine: Engine, location: { search: "" }, print() {} };
  vm.runInNewContext(uiSrc, { window, document, URLSearchParams, navigator: {} });
  const $ = (id) => document.getElementById(id);
  const text = (el) => (el.children.length ? el.children.map(text).join("") : el.textContent);
  return {
    $,
    calc(inp) {
      $("annualOperatingProfit").value = String(inp.annualOperatingProfit);
      $("annualGrowthRatePct").value = (inp.annualGrowthRateBps / 100).toFixed(2);
      $("bizType").value = inp.bizType;
      $("taxScheduleMode").value = inp.taxScheduleMode;
      $("soleHealthType").value = inp.soleHealthType;
      $("regionalPropertyBase").value = String(inp.regionalPropertyBase);
      $("familyDeductionCount").value = String(inp.familyDeductionCount);
      $("otherFinancialIncome").value = String(inp.otherFinancialIncome);
      $("ceoAnnualSalary").value = String(inp.ceoAnnualSalary);
      $("dividendPayoutPct").value = (inp.dividendPayoutRatioBps / 100).toFixed(2);
      $("transferPropertyValue").value = String(inp.transferPropertyValue);
      $("acqTaxMode").value = inp.acqTaxMode;
      $("capitalAmount").value = String(inp.capitalAmount);
      $("setupFee").value = String(inp.setupFee);
      $("annualExtraCorpCost").value = String(inp.annualExtraCorpCost);
      $("overcrowdedRegHeavy").checked = Boolean(inp.overcrowdedRegHeavy);
      for (const fn of $("corp-form").listeners.submit) fn({ preventDefault() {} });
      return {
        badge: $("verdict-badge").textContent,
        badgeClass: $("verdict-badge").className,
        kpiCards: $("kpi-grid").children.map((card) => ({ label: card.children[0].textContent, highlight: card.className.split(" ").includes("is-highlight") })),
        headline: $("verdict-headline").textContent,
        meta: $("verdict-meta").textContent,
        summary: $("verdict-summary").textContent,
        alerts: $("alert-list").children.map(text),
        summaryRows: $("summary-tbody").children.map((tr) => tr.children.map((td) => td.textContent)),
        sensRows: $("sens-tbody").children.map((tr) => tr.children.map((td) => td.textContent)),
        errors: text($("form-error")),
      };
    },
  };
}

// ───────── C15: 기본 스케줄 2027~2031, 2026 요율은 지난 기준 ─────────
test("corp-convert-sim#C15 기본 스케줄이 2027~2031이고 1년차부터 배당가산 11%·연금 10.0%를 쓴다", () => {
  const { taxScheduleMode, ...withoutMode } = BASE;
  const r = run(withoutMode);
  assert.equal(r.inputs.taxScheduleMode, "2027_2031_phased");
  // 소득세법 §17③(2027.1.1 시행) 100분의 11, 국민연금법 부칙 제20903호 §4①: 2027년 1만분의 500 … 2031년 1만분의 600 (노사 각각)
  const pensionHalfBps = [500, 525, 550, 575, 600];
  r.years.forEach((y, i) => {
    assert.equal(y.calendarYear, 2027 + i);
    assert.equal(y.grossUpBps, 1100);
    assert.equal(y.pensionTotalBps, pensionHalfBps[i] * 2);
  });
  // 급여 8,400만원(월 700만원 > 기준소득월액 상한 659만원): 2027년 사용자 부담 연금 = 6,590,000 × 5% × 12
  const pension2027 = fl((6_590_000 * 500) / 10000) * 12;
  const health = fl((7_000_000 * 3595) / 100000) * 12;
  assert.equal(r.years[0].corp.corpSocialEmployer, pension2027 + health + ltc(health));
  for (const p of Engine.PRESETS) assert.equal(p.inputs.taxScheduleMode, "2027_2031_phased", p.id);
});

test("corp-convert-sim#C15 화면 선택지·기준일이 2027 기준으로 바뀌고 2026 요율은 지난 기준으로 표시된다", () => {
  const select = html.slice(html.indexOf('<select id="taxScheduleMode"'), html.indexOf("</select>", html.indexOf('<select id="taxScheduleMode"')));
  const options = [...select.matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)].map((m) => [m[1], m[2]]);
  assert.equal(options[0][0], "2027_2031_phased");
  assert.match(options.find(([v]) => v === "2026_2030_phased")[1], /지난 기준.*2026\.12\.31까지 지급분/);
  assert.match(options.find(([v]) => v === "2026_fixed")[1], /지난 기준/);
  assert.ok(!html.includes("2026년 현행 요율 5년 고정"));
  assert.ok(!html.includes("2026-12-20") && !html.includes("12월 20일"));
  assert.equal(Engine.AS_OF_DATE, "2026-12-26");
  assert.ok(html.includes(`법령 기준일: ${Engine.AS_OF_DATE}`));
  const ui = loadUi();
  const past = ui.calc({ ...BASE, taxScheduleMode: "2026_fixed" });
  assert.ok(past.alerts.some((a) => a.includes("지난 기준 요율") && a.includes("2026.12.31까지")));
  const now = ui.calc(BASE);
  assert.ok(!now.alerts.some((a) => a.includes("지난 기준 요율")));
});

// ───────── C19: 15.4% 기준과 일시 회수 기준을 함께 보여 준다 ─────────
// 국민건강보험법 §71①·시행령 §41④: (연간 보수 외 소득 − 2,000만원) ÷ 12, 배당은 배당소득금액(가산액 포함)
function extraPremium(tf, gu) {
  if (tf <= 20_000_000) return 0;
  const h = Math.min(healthMonthly(fl((tf + gu - 20_000_000) / 12)), HEALTH_CAP_MONTH) * 12;
  return h + ltc(h);
}
// 대표 개인 세액: 소득세법 §62 비교과세 + §17③ 배당가산 + §56 배당세액공제 + §52① 보험료 공제(보수 외 소득월액보험료 포함, 근로소득금액 한도)
// + 근로소득이 없으면 §59의4⑨2호 나목 표준세액공제(§61②·시행령 §119조의3②: 원천징수세율분 산출세액 제외), 지방소득세 10%
function ceoTaxExpected({ salary, dividend, otherFin, familyCount, pension, healthLtc, grossUpPct }) {
  const tf = otherFin + dividend;
  const ex = Math.max(tf - 20_000_000, 0);
  const gu = fl((Math.min(dividend, ex) * grossUpPct) / 100);
  const extra = extraPremium(tf, gu);
  const ei0 = salary - earnedDeduction(salary);
  const ei = ei0 - Math.min(healthLtc + extra, ei0);
  const ded = 1_500_000 * familyCount + pension;
  const salTax = incomeTax(Math.max(ei - ded, 0));
  const credit = earnedCredit(salary, salTax);
  let nat;
  if (tf <= 20_000_000) nat = Math.max(salTax - credit, 0) + fl((tf * 14) / 100);
  else {
    const t1 = incomeTax(Math.max(ei + ex + gu - ded, 0)) + 2_800_000;
    const t2 = salTax + fl((tf * 14) / 100);
    const dc = Math.min(gu, Math.max(t1 - t2, 0));
    const std = salary === 0 && t1 > t2 ? Math.min(70_000, fl((t1 * (ex + gu)) / (tf + gu))) : 0;
    nat = Math.max(Math.max(t1, t2) - dc - credit - std, 0);
  }
  return { total: nat + fl(nat / 10), extra };
}
// 2031년(5년차) 연금보험료율은 노사 각 6.0%, 기준소득월액 상한 659만원. 건강보험료는 근로자 부담 3.595%
const pensionHalfAnnual = (salary, bps) => fl((Math.min(fl(salary / 12), 6_590_000) * bps) / 10000) * 12;
const healthLtcHalfAnnual = (salary) => {
  const h = Math.min(fl((fl(salary / 12) * 3595) / 100000), HEALTH_CAP_MONTH) * 12;
  return h + ltc(h);
};
function lumpExitExpected({ retained, salary, otherFin, familyCount }) {
  const common = { salary, otherFin, familyCount, pension: pensionHalfAnnual(salary, 600), healthLtc: healthLtcHalfAnnual(salary), grossUpPct: 11 };
  const a = ceoTaxExpected({ ...common, dividend: retained }), b = ceoTaxExpected({ ...common, dividend: 0 });
  return { incomeTaxIncr: a.total - b.total, healthIncr: a.extra - b.extra };
}

test("corp-convert-sim#C19 유보금 일시 회수 기준 세액·건보료가 소득세법 §62·건보법 §71① 계산과 일치한다", () => {
  for (const inp of [BASE, { ...BASE, otherFinancialIncome: 10_000_000, familyDeductionCount: 3, dividendPayoutRatioBps: 4000, annualOperatingProfit: 500_000_000, ceoAnnualSalary: 120_000_000 }]) {
    const r = run(inp);
    const s = r.summary;
    const exp = lumpExitExpected({
      retained: s.corp5YrRetainedEquity,
      salary: inp.ceoAnnualSalary,
      otherFin: inp.otherFinancialIncome,
      familyCount: inp.familyDeductionCount,
    });
    assert.equal(s.corp5YrRetainedLumpExitTax, exp.incomeTaxIncr);
    assert.equal(s.corp5YrRetainedLumpExitHealth, exp.healthIncr);
    assert.equal(s.corp5YrRetainedLumpExitTotal, exp.incomeTaxIncr + exp.healthIncr);
    assert.equal(s.corp5YrTotalWealthAfterLumpExit, s.corp5YrPersonalCashAfterSetup + s.corp5YrRetainedEquity - exp.incomeTaxIncr - exp.healthIncr);
    assert.equal(s.advantageAfterLumpExit, s.corp5YrTotalWealthAfterLumpExit - s.sole5YrNetCash);
    assert.equal(s.verdictLumpExit, s.advantageAfterLumpExit > 0 ? "corp_better" : s.advantageAfterLumpExit < 0 ? "sole_better" : "even");
    // 수억원을 한 해에 받으면 15.4%보다 훨씬 많다
    assert.ok(s.corp5YrRetainedLumpExitTotal > s.corp5YrRetainedExitTax154);
    // 15.4% 기준 판정·금액은 그대로 남는다
    assert.equal(s.corp5YrRetainedExitTax154, fl((s.corp5YrRetainedEquity * 154) / 1000));
  }
});

test("corp-convert-sim#C19 유보금이 2천만원 이하이면 일시 회수 기준도 15.4%와 같다", () => {
  // 영업이익이 급여·보험료를 조금만 넘겨 5년 유보금이 2천만원에 못 미치는 사례
  const r = run({ ...BASE, annualOperatingProfit: 95_000_000 });
  const s = r.summary;
  assert.ok(s.corp5YrRetainedEquity > 0 && s.corp5YrRetainedEquity <= 20_000_000, String(s.corp5YrRetainedEquity));
  assert.equal(s.corp5YrRetainedLumpExitTax, s.corp5YrRetainedExitTax154); // 소득세법 §14③6호: 2천만원 이하는 원천징수로 끝남
  assert.equal(s.corp5YrRetainedLumpExitHealth, 0);
  assert.equal(s.advantageAfterLumpExit, s.advantageAfterExit);
});

test("corp-convert-sim#C19 화면이 '보수적'이라 부르지 않고 두 기준의 판정을 함께 보여 준다", () => {
  assert.ok(!html.includes("보수적") && !uiSrc.includes("보수적"));
  assert.ok(html.includes("기존 금융소득까지 합쳐 매년 2,000만원 이하로 나눠 받을 때만 끝나는 부담입니다"));
  const ui = loadUi();
  // 프리셋 2(제조·도소매 현물출자): 15.4% 기준은 법인 유리, 일시 회수 기준은 개인 유리 → 배지가 한쪽으로 단정하지 않는다
  const p2 = Engine.PRESETS.find((p) => p.id === "general-prop-500m");
  const e2 = run(p2.inputs).summary;
  assert.equal(e2.verdict, "corp_better");
  assert.equal(e2.verdictLumpExit, "sole_better");
  const v2 = ui.calc(p2.inputs);
  assert.match(v2.badge, /회수 방식에 따라 달라짐/);
  assert.match(v2.headline, /나눠 받으면 법인전환이 .*유리하지만, 한 해에 모두 받으면 개인사업자 유지가 .*유리합니다/);
  assert.match(v2.meta, /매년 2천만원 이하로 나눠 받을 때 내는 세금/);
  assert.match(v2.summary, /한 해에 모두 배당받으면 종합과세/);
  assert.ok(v2.summaryRows.some((r) => r[0].includes("일시 회수 기준")));
  assert.ok(v2.alerts.some((a) => a.includes("15.4%와 한 번에 받을 때") && a.includes("보다 부담이 큽니다")));
  assert.equal(v2.sensRows[0].length, 6);
  // 프리셋 1(무부동산 IT): 두 기준 모두 법인 유리 → 기존 배지 유지 + 일시 회수 금액 병기
  const p1 = Engine.PRESETS[0];
  const v1 = ui.calc(p1.inputs);
  assert.match(v1.badge, /^법인전환 유리/);
  assert.match(v1.headline, /한 해에 모두 받아도/);
});

test("corp-convert-sim#C19 두 기준의 판정이 갈리면 배지가 중립이고 KPI 카드도 어느 쪽도 강조하지 않는다", () => {
  const ui = loadUi();
  const highlighted = (v) => v.kpiCards.filter((c) => c.highlight).map((c) => c.label);
  let split = 0, corpBoth = 0, sole = 0;
  for (const p of Engine.PRESETS) {
    const s = run(p.inputs).summary;
    const v = ui.calc(p.inputs);
    assert.equal(v.kpiCards.length, 3, p.id);
    if (s.verdict === "corp_better" && s.verdictLumpExit !== "corp_better") {
      // 나눠 받으면 법인 유리, 한 번에 받으면 아님 → 배지 중립, 강조 카드 없음
      split += 1;
      assert.equal(v.badgeClass, "verdict-badge tone-neutral", p.id);
      assert.deepEqual(highlighted(v), [], p.id);
    } else if (s.verdict === "corp_better") {
      corpBoth += 1;
      assert.equal(v.badgeClass, "verdict-badge tone-ok", p.id);
      assert.deepEqual(highlighted(v), ["법인전환 5개년 통합 순자산 (회수세후)"], p.id);
    } else if (s.verdict === "sole_better") {
      sole += 1;
      assert.equal(v.badgeClass, "verdict-badge tone-warn", p.id);
      assert.deepEqual(highlighted(v), ["개인사업자 5개년 세후 순현금"], p.id);
    }
  }
  // 프리셋 4종이 세 경우를 모두 지나가는지 확인한다(프리셋 2·3이 갈리는 경우)
  assert.equal(split, 2);
  assert.ok(corpBoth >= 1 && sole >= 1);
  assert.deepEqual(
    Engine.PRESETS.filter((p) => { const s = run(p.inputs).summary; return s.verdict === "corp_better" && s.verdictLumpExit !== "corp_better"; }).map((p) => p.id),
    ["general-prop-500m", "rental-nonmetro-300m"],
  );
});

test("머리말에 적힌 실행 명령이 시험 파일을 직접 가리킨다(폴더 경로만 적지 않는다)", () => {
  const self = readFileSync(fileURLToPath(import.meta.url), "utf8");
  const runLine = self.split("\n").slice(0, 6).find((line) => line.startsWith("// 실행:"));
  assert.ok(runLine, "머리말에 실행 방법이 있어야 한다");
  const target = runLine.match(/node --test (\S+)/)[1];
  assert.equal(target, "scripts/corp-convert-sim-tests/*.test.mjs");
  assert.match(path.basename(fileURLToPath(import.meta.url)), /\.test\.mjs$/);
});

// ───────── C21: 본인 부담 건강보험료 전액 필요경비 ─────────
test("corp-convert-sim#C21 지역가입자 보험료는 금융소득 때문에 늘어난 부분까지 전액 필요경비로 뺀다", () => {
  // 영업이익 4,000만원, 금융소득 1,200만원(1천만원 초과 → 합산), 재산세 과세표준 5억원, 2027년
  const inp = { ...BASE, annualOperatingProfit: 40_000_000, ceoAnnualSalary: 24_000_000, regionalPropertyBase: 500_000_000, otherFinancialIncome: 12_000_000 };
  const y = run(inp).years[0];
  const incomeHealth = healthMonthly(fl((40_000_000 + 12_000_000) / 12)) * 12; // 311,566 × 12
  assert.equal(incomeHealth, 3_738_792);
  const health = incomeHealth + propertyAnnual(500_000_000); // 757점 × 211.5 × 12 = 1,921,266
  assert.equal(health, 5_660_058);
  const premium = health + ltc(health);
  assert.equal(premium, 6_403_789);
  assert.equal(y.sole.healthAndLtc, premium);
  // 소득세법 시행령 §55①11의3: 지역가입자로서 부담하는 보험료 전액 필요경비
  const pension = fl((fl(40_000_000 / 12) * 1000) / 10000) * 12; // 2027년 10.0%
  const base = 40_000_000 - premium - 1_500_000 - pension;
  const nat = incomeTax(base) - 70_000 + fl(12_000_000 * 0.14);
  assert.equal(y.sole.businessTaxBase, base);
  assert.equal(y.sole.taxTotal, nat + fl(nat / 10));
  assert.equal(y.sole.taxTotal, 5_020_875);
});

test("corp-convert-sim#C21 직장가입자 사용자의 보수 외 소득월액보험료도 필요경비로 뺀다", () => {
  // 영업이익 1억원, 금융소득 3,000만원(보수 외 소득 2천만원 초과), 2027년
  const inp = { ...BASE, soleHealthType: "workplace", annualOperatingProfit: 100_000_000, ceoAnnualSalary: 50_000_000, otherFinancialIncome: 30_000_000 };
  const y = run(inp).years[0];
  const h = healthMonthly(fl(100_000_000 / 12)) * 12;
  const xh = healthMonthly(fl(10_000_000 / 12)) * 12;
  const premium = h + ltc(h) + xh + ltc(xh);
  assert.equal(y.sole.healthAndLtc, premium);
  const pension = fl((6_590_000 * 1000) / 10000) * 12;
  const biz = 100_000_000 - premium; // 소득세법 시행령 §55①11의2
  const ded = 1_500_000 + pension;
  const t1 = incomeTax(biz + 10_000_000 - ded) + 2_800_000;
  const t2 = incomeTax(biz - ded) + fl(30_000_000 * 0.14);
  const nat = Math.max(t1, t2) - 70_000;
  assert.equal(y.sole.taxTotal, nat + fl(nat / 10));
});

// ───────── C22·C38·C47: 주석의 조문 인용 ─────────
test("corp-convert-sim#C22 지역가입자 1천만원 합산 기준의 근거를 시행규칙 제44조제1항 단서로 적는다", () => {
  assert.ok(!engineSrc.includes("시행령 §42①1호"));
  assert.ok(engineSrc.includes("시행규칙 §44① 단서"));
  // 경계값: 1,000만원은 합산하지 않고 1,000만 1원부터 전액 합산
  const at = (F) => run({ ...BASE, annualOperatingProfit: 60_000_000, ceoAnnualSalary: 36_000_000, otherFinancialIncome: F }).years[0].sole.healthAndLtc;
  const h0 = healthMonthly(fl(60_000_000 / 12)) * 12;
  const h1 = healthMonthly(fl(70_000_001 / 12)) * 12;
  assert.equal(at(10_000_000), h0 + ltc(h0));
  assert.equal(at(10_000_001), h1 + ltc(h1));
});

test("corp-convert-sim#C38 과밀 중과 9.4%의 내역을 취득세 8.0%+지방교육세 1.2%+농특세 0.2%로 적는다", () => {
  assert.ok(engineSrc.includes("9.4% (취득세 8.0% + 지방교육세 1.2% + 농특세 0.2%)"));
  assert.ok(!engineSrc.includes("지방교육세 0.4% + 농특세 1.0%"));
  // 지방세법 §13②: 4%×3 − 2%×2 = 8%, §151①1호 가목: (4%−2%)×20%×3 = 1.2%, 농특세법 §5①6호: (2%×3 − 2%×2)×10% = 0.2%
  const V = 1_500_000_000;
  const expected = V * (0.04 * 3 - 0.02 * 2) + V * (0.04 - 0.02) * 0.2 * 3 + V * (0.02 * 3 - 0.02 * 2) * 0.1;
  assert.equal(run({ ...BASE, transferPropertyValue: V, acqTaxMode: "overcrowded_94" }).setup.acqTax, Math.round(expected));
});

test("corp-convert-sim#C47 끝수 처리 근거를 국고금 관리법 제47조제2항·제1항으로 적고 삭제된 지방세징수법 제24조를 뺀다", () => {
  assert.ok(engineSrc.includes("국고금 관리법 제47조제2항(과세표준 1원 미만 끝수 절사)·제1항(세액 등 국고금 수입 10원 미만 끝수 절사)"));
  assert.ok(!engineSrc.includes("지방세징수법"));
});

// ───────── C25: 장기요양보험료 비율 0.1314 ─────────
test("corp-convert-sim#C25 장기요양보험료는 건강보험료에 반올림한 비율 0.1314를 곱한다", () => {
  assert.equal(LTC_RATIO_NUM, 1314);
  // 급여 1억 2천만원: 월 1,000만원 × 3.595% = 359,500원 × 12 = 4,314,000원 → 장기요양 566,859원(반올림 전 비율이면 566,878원)
  const y = run({ ...BASE, annualOperatingProfit: 500_000_000, ceoAnnualSalary: 120_000_000 }).years[0];
  const pension = fl((6_590_000 * 500) / 10000) * 12;
  assert.equal(ltc(4_314_000), 566_859);
  assert.equal(y.corp.corpSocialEmployer, pension + 4_314_000 + 566_859);
  assert.equal(y.corp.corpSocialEmployer, 8_834_859);
  // 상한(월 4,591,740원)에 닿는 보수 외 소득월액보험료: 55,100,880원 × 0.1314 = 7,240,255원
  const big = run({ ...BASE, annualOperatingProfit: 3_000_000_000, ceoAnnualSalary: 120_000_000, dividendPayoutRatioBps: 10000 }).years[0];
  assert.equal(big.corp.ceoExtraFinSocial, 55_100_880 + 7_240_255);
  assert.ok(!engineSrc.includes("9448n) / 71900n"));
});

// ───────── C27: 보수 외 소득에 배당가산액 포함 ─────────
test("corp-convert-sim#C27 보수 외 소득월액보험료는 배당가산액을 더한 배당소득금액으로 계산한다", () => {
  // 영업이익 5억·급여 1.2억·배당성향 100%·2027년(가산율 11%)
  const y = run({ ...BASE, annualOperatingProfit: 500_000_000, ceoAnnualSalary: 120_000_000, dividendPayoutRatioBps: 10000 }).years[0];
  const employer = 8_834_859; // C25 시험에서 법령으로 계산한 값
  const pre = 500_000_000 - 120_000_000 - employer;
  const dividend = pre - corpTaxTotal(pre, false);
  assert.equal(dividend, 311_508_811);
  assert.equal(y.corp.dividend, dividend);
  const grossUp = fl(((dividend - 20_000_000) * 11) / 100);
  assert.equal(grossUp, 32_065_969);
  assert.equal(y.corp.ceoDivGrossUp, grossUp);
  // 시행규칙 §44①2호·대법원 2015두38337: (배당 + 가산액 − 2,000만원) ÷ 12 × 7.19%
  const h = healthMonthly(fl((dividend + grossUp - 20_000_000) / 12)) * 12;
  assert.equal(h, 23_265_024);
  assert.equal(y.corp.ceoExtraFinSocial, h + ltc(h));
  assert.equal(y.corp.ceoExtraFinSocial, 26_322_048);
  // 가산액을 빼고 계산한 옛 값보다 크다
  const hOld = healthMonthly(fl((dividend - 20_000_000) / 12)) * 12;
  assert.ok(y.corp.ceoExtraFinSocial > hOld + ltc(hOld));
});

test("corp-convert-sim#C27 금융소득이 2천만원 이하이면 보수 외 소득월액보험료가 없다", () => {
  // 급여 6,000만원·배당성향 30%에서 배당이 2천만원에 못 미치는 사례
  const y = run({ ...BASE, annualOperatingProfit: 120_000_000, ceoAnnualSalary: 60_000_000, dividendPayoutRatioBps: 3000 }).years[0];
  assert.ok(y.corp.dividend > 0 && y.corp.dividend <= 20_000_000);
  assert.equal(y.corp.ceoDivGrossUp, 0);
  assert.equal(y.corp.ceoExtraFinSocial, 0);
});

// ───────── C31: 재산보험료 별표 4 등급표 ─────────
test("corp-convert-sim#C31 재산보험료를 별표 4 등급표(1억원 공제, 점수당 211.5원)로 계산한다", () => {
  const cases = [
    [0, 0], [100_000_000, 0], [100_000_001, 22], [104_500_000, 22], [104_500_001, 44],
    [200_000_000, 439], [500_000_000, 757], [800_000_000, 921], [2_000_000_000, 1341],
    [7_881_240_000, 2271], [7_881_240_001, 2341], [10_000_000_000, 2341],
  ];
  for (const [base, points] of cases) {
    assert.equal(propertyPoints(base), points, `시험 계산기 ${base}`);
    const r = Engine.calcRegionalPropertyPremium(base);
    assert.equal(r.points, points, `점수 ${base}`);
    assert.equal(r.annualPremium, points * 211.5 * 12, `연액 ${base}`);
  }
  // 지적에 적힌 법령 값: 2억 1,114,182원 · 5억 1,921,266원 · 8억 2,337,498원 · 20억 3,403,458원
  assert.equal(Engine.calcRegionalPropertyPremium(200_000_000).annualPremium, 1_114_182);
  assert.equal(Engine.calcRegionalPropertyPremium(500_000_000).annualPremium, 1_921_266);
  assert.equal(Engine.calcRegionalPropertyPremium(800_000_000).annualPremium, 2_337_498);
  assert.equal(Engine.calcRegionalPropertyPremium(2_000_000_000).annualPremium, 3_403_458);
});

test("corp-convert-sim#C31 개인사업자 지역보험료에 등급표 재산보험료가 반영되고 과표 1억원 이하는 0원이다", () => {
  const at = (pb) => run({ ...BASE, annualOperatingProfit: 100_000_000, ceoAnnualSalary: 50_000_000, regionalPropertyBase: pb }).years[0].sole.healthAndLtc;
  const incomeHealth = healthMonthly(fl(100_000_000 / 12)) * 12;
  assert.equal(at(0), incomeHealth + ltc(incomeHealth));
  assert.equal(at(100_000_000), at(0));
  for (const pb of [200_000_000, 800_000_000, 1_000_000_000]) {
    const h = incomeHealth + propertyAnnual(pb);
    assert.equal(at(pb), h + ltc(h), `과표 ${pb}`);
  }
  assert.ok(!html.includes("0.14%"));
  assert.ok(html.includes("1억원 공제 후 등급별 점수 × 211.5원"));
});

test("corp-convert-sim#C31 재산보험료를 더해도 월 상한(4,591,740원)을 넘지 않는다", () => {
  const y = run({ ...BASE, annualOperatingProfit: 2_000_000_000, ceoAnnualSalary: 120_000_000, regionalPropertyBase: 5_000_000_000 }).years[0];
  const cap = HEALTH_CAP_MONTH * 12;
  assert.equal(y.sole.healthAndLtc, cap + ltc(cap));
});

// ───────── C34: 소규모 부동산임대법인 이월결손금 80% 한도 ─────────
test("corp-convert-sim#C34 소규모 부동산임대법인은 이월결손금을 각 사업연도 소득의 80%까지만 공제한다", () => {
  // 영업이익 4천만원에서 매년 2배, 급여 1억원, 2026년 요율 고정(지적 사례 S11 과 같은 입력)
  const inp = { ...BASE, bizType: "small_rental", annualOperatingProfit: 40_000_000, annualGrowthRateBps: 10000, ceoAnnualSalary: 100_000_000, taxScheduleMode: "2026_fixed" };
  const r = run(inp);
  // 사용자 부담 4대보험: 연금 6,590,000×4.75%×12 + 건보 8,333,333×3.595%×12 + 장기요양
  const health = fl((fl(100_000_000 / 12) * 3595) / 100000) * 12;
  const employer = fl((6_590_000 * 475) / 10000) * 12 + health + ltc(health);
  assert.equal(employer, 7_823_678);
  let loss = 0;
  const expected = [];
  [40_000_000, 80_000_000, 160_000_000, 320_000_000, 640_000_000].forEach((profit) => {
    const pre = profit - 100_000_000 - employer;
    let used = 0, base = 0;
    if (pre <= 0) loss += -pre;
    else {
      used = Math.min(loss, fl((pre * 80) / 100)); // 법인세법 §13① 단서: 100분의 80
      loss -= used;
      base = pre - used;
    }
    expected.push({ pre, used, base, tax: corpTaxTotal(base, true), loss });
  });
  assert.equal(expected[2].base, 10_435_265); // 3년차: 소득 52,176,322원 − 80% 한도 41,741,057원
  assert.equal(expected[2].tax, 2_295_758);
  r.years.forEach((y, i) => {
    assert.equal(y.corp.corpPreTaxIncome, expected[i].pre, `${i + 1}년차 소득`);
    assert.equal(y.corp.lossUsed, expected[i].used, `${i + 1}년차 공제액`);
    assert.equal(y.corp.corpTaxBase, expected[i].base, `${i + 1}년차 과세표준`);
    assert.equal(y.corp.corpTaxTotal, expected[i].tax, `${i + 1}년차 세액`);
    assert.equal(y.corp.endingLossCarryforward, expected[i].loss, `${i + 1}년차 이월결손금 잔액`);
  });
});

test("corp-convert-sim#C34 일반 중소법인은 종전대로 100% 공제하고 안내 문구가 유형별로 갈린다", () => {
  const inp = { ...BASE, annualOperatingProfit: 40_000_000, annualGrowthRateBps: 10000, ceoAnnualSalary: 100_000_000, taxScheduleMode: "2026_fixed" };
  const r = run(inp);
  assert.equal(r.years[2].corp.corpPreTaxIncome, 52_176_322);
  assert.equal(r.years[2].corp.lossUsed, 52_176_322); // 중소기업 100분의 100
  assert.equal(r.years[2].corp.corpTaxBase, 0);
  assert.ok(!uiSrc.includes("§13①1호") && !engineSrc.includes("제13조제1항제1호(중소기업"));
  const ui = loadUi();
  const general = ui.calc(inp);
  assert.ok(general.alerts.some((a) => a.includes("중소기업 이월결손금 100% 공제 반영 (법인세법 §13① 단서)")));
  const rental = ui.calc({ ...inp, bizType: "small_rental" });
  assert.ok(rental.alerts.some((a) => a.includes("이월결손금 80% 한도 공제 반영 (법인세법 §13① 단서)")));
  assert.ok(!rental.alerts.some((a) => a.includes("100% 공제")));
});

// ───────── C39: 과밀억제권역 중과 + 50% 감면 ─────────
test("corp-convert-sim#C39 과밀억제권역 중과와 50% 감면이 함께 적용되는 선택지는 실효 5.5%다", () => {
  const V = 1_500_000_000;
  const acq = V * 0.08 * 0.5; // 지방세법 §13② 8% × 지특법 §57의2④ 50%
  const edu = V * (0.04 - 0.02) * 0.2 * 3 * 0.5; // 지방세법 §151①1호 가목(300%)·라목(감면율로 감면하고 남은 금액)
  const ruralBase = V * (0.02 * 3 - 0.02 * 2) * 0.5 * 0.1; // 농특세법 §5①6호: 표준세율 2% 기준 취득세액의 10%
  const ruralRelief = acq * 0.2; // 농특세법 §5①1호: 감면세액(= 8%의 50%)의 20%
  const expected = acq + edu + ruralBase + ruralRelief;
  assert.equal(expected, 82_500_000);
  const r = run({ ...BASE, transferPropertyValue: V, acqTaxMode: "overcrowded_relief50_55" });
  assert.equal(r.setup.acqTax, expected);
  assert.equal(r.setup.acqRateBps, 550);
  // 기존 세 선택지는 그대로
  assert.equal(run({ ...BASE, transferPropertyValue: V, acqTaxMode: "sec32_relief50" }).setup.acqTax, 40_500_000);
  assert.equal(run({ ...BASE, transferPropertyValue: V, acqTaxMode: "general_46" }).setup.acqTax, 69_000_000);
  assert.equal(run({ ...BASE, transferPropertyValue: V, acqTaxMode: "overcrowded_94" }).setup.acqTax, 141_000_000);
});

test("corp-convert-sim#C39 화면에 5.5% 선택지와 대도시 중과 제외 업종 안내가 있다", () => {
  assert.match(html, /<option value="overcrowded_relief50_55">[^<]*중과 \+ 적격전환 50% 감면 \(실효 5\.5%\)<\/option>/);
  assert.ok(html.includes("대도시 중과 제외 업종(지방세법 §13② 단서)은 과밀억제권역이라도 2.7%·4.6% 선택"));
  const ui = loadUi();
  const v = ui.calc({ ...BASE, transferPropertyValue: 1_500_000_000, acqTaxMode: "overcrowded_relief50_55" });
  assert.ok(v.alerts.some((a) => a.includes("5.5%") && a.includes("82,500,000원")));
});

// ───────── C46·C49: 문구 ─────────
test("corp-convert-sim#C46 배당 한도에 이익준비금을 반영하지 않았음을 밝힌다", () => {
  assert.ok(html.includes("이익준비금 적립액(상법 §458, 배당액의 10분의 1)은 빼지 않았습니다"));
});

test("corp-convert-sim#C49 조특법 §6·§7·§29의8 을 세액감면·세액공제로 적는다", () => {
  assert.ok(!html.includes("업종별 세액감면"));
  assert.equal(html.split("세액감면·세액공제(조특법 §6·§7·§29의8)").length - 1, 2);
});

// ───────── N1: 무보수 대표 건강보험 안내 ─────────
test("corp-convert-sim#N1 대표 급여 0원이면 지역가입자 건강보험료 안내가 나온다", () => {
  const ui = loadUi();
  const zero = ui.calc({ ...BASE, annualOperatingProfit: 200_000_000, ceoAnnualSalary: 0, dividendPayoutRatioBps: 6000, regionalPropertyBase: 500_000_000 });
  assert.equal(zero.errors, "");
  const notice = zero.alerts.find((a) => a.includes("무보수 대표"));
  assert.ok(notice, "무보수 대표 안내 없음");
  assert.match(notice, /직장가입자가 되지 않아\(국민건강보험법 §3·§6\) 지역가입자로/);
  assert.match(notice, /실제 건강보험료가 더 나올 수 있습니다/);
  const paid = ui.calc(BASE);
  assert.ok(!paid.alerts.some((a) => a.includes("무보수 대표")));
});

// ───────── N2: 감면 제외 업종은 '부동산 임대 및 공급업' ─────────
test("corp-convert-sim#N2 취득세 감면 제외 업종을 법문대로 '부동산 임대 및 공급업'으로 적는다", () => {
  assert.ok(html.includes("부동산 임대 및 공급업(한국표준산업분류)은 지특법 §57의2④ 감면 제외"));
  assert.ok(html.includes("한국표준산업분류상 부동산 임대 및 공급업이 제외되며"));
  assert.ok(!html.includes("부동산임대업은 지특법") && !html.includes("부동산임대업이 제외") && !html.includes("임대업 제외)"));
  assert.ok(!engineSrc.includes("임대업 제외 4.6%"));
  for (const mode of ["sec32_relief50", "overcrowded_relief50_55"]) {
    const r = Engine.simulateCorpConversion({ ...BASE, bizType: "small_rental", transferPropertyValue: 100_000_000, acqTaxMode: mode });
    assert.equal(r.ok, false);
    assert.ok(r.errors.some((e) => e.includes("부동산 임대 및 공급업(한국표준산업분류)은 지방세특례제한법 제57조의2제4항")));
  }
});

// ───────── 공통: JSON-LD·캐시 값 ─────────
test("index.html 의 JSON-LD 가 올바른 JSON 이고 고친 스크립트의 ?v= 값이 최신 캐시 꼬리다", () => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length, 1);
  const data = JSON.parse(blocks[0][1]);
  const faq = data["@graph"].find((g) => g["@type"] === "FAQPage");
  assert.equal(faq.mainEntity.length, 2);
  assert.ok(html.includes("./calc-engine.js?v=da5300de-5885b3") && html.includes("./ui.js?v=9d53605e-5885b3"));
});

// ───────── 2026-12-26 교차리뷰 지적 (F1·F7·F8) ─────────
test("교차리뷰 F1: 배당 때문에 생기는 건강보험료를 대표 근로소득에서 공제한다(소득세법 §52①)", () => {
  for (const inp of [
    { ...BASE, taxScheduleMode: "2026_fixed", annualOperatingProfit: 400_000_000, ceoAnnualSalary: 120_000_000, dividendPayoutRatioBps: 5000 },
    { ...BASE, annualOperatingProfit: 300_000_000, ceoAnnualSalary: 48_000_000, dividendPayoutRatioBps: 10000, otherFinancialIncome: 15_000_000 },
    { ...BASE, annualOperatingProfit: 200_000_000, ceoAnnualSalary: 6_000_000, dividendPayoutRatioBps: 10000 }, // 보험료가 근로소득금액보다 큰 경우
  ]) {
    const y = run(inp).years[0].corp;
    const fixed = inp.taxScheduleMode === "2026_fixed";
    const exp = ceoTaxExpected({
      salary: inp.ceoAnnualSalary, dividend: y.dividend, otherFin: inp.otherFinancialIncome, familyCount: inp.familyDeductionCount,
      pension: pensionHalfAnnual(inp.ceoAnnualSalary, fixed ? 475 : 500), healthLtc: healthLtcHalfAnnual(inp.ceoAnnualSalary), grossUpPct: fixed ? 10 : 11,
    });
    assert.ok(y.dividend > 20_000_000 && exp.extra > 0, "금융소득이 2천만원을 넘는 사례여야 한다");
    assert.equal(y.ceoExtraFinSocial, exp.extra);
    assert.equal(y.ceoPersonalTaxTotal, exp.total);
    // 보험료를 공제하지 않은 세액보다 적다
    const without = ceoTaxExpected({ salary: inp.ceoAnnualSalary, dividend: y.dividend, otherFin: inp.otherFinancialIncome, familyCount: inp.familyDeductionCount,
      pension: pensionHalfAnnual(inp.ceoAnnualSalary, fixed ? 475 : 500), healthLtc: healthLtcHalfAnnual(inp.ceoAnnualSalary) - exp.extra, grossUpPct: fixed ? 10 : 11 });
    assert.ok(y.ceoPersonalTaxTotal <= without.total);
  }
});

test("교차리뷰 F1: 급여 1억2천만원·배당 1억원·2026년 요율의 대표 세액은 45,177,678원이다(통합 진단 45,177,653원과 절사 차이뿐)", () => {
  // 이 파일의 독립 계산으로 금액을 고정한다. 엔진과의 일치는 위 시험이 확인한다
  const t = ceoTaxExpected({ salary: 120_000_000, dividend: 100_000_000, otherFin: 0, familyCount: 1, pension: pensionHalfAnnual(120_000_000, 475), healthLtc: healthLtcHalfAnnual(120_000_000), grossUpPct: 10 });
  assert.equal(t.extra, 7_158_585);
  assert.equal(t.total, 45_177_678);
});

test("교차리뷰 F8: 급여가 없는 대표는 종합과세되는 배당 세액에서 표준세액공제 7만원을 뺀다", () => {
  const inp = { ...BASE, taxScheduleMode: "2026_fixed", annualOperatingProfit: 400_000_000, ceoAnnualSalary: 0, dividendPayoutRatioBps: 6000 };
  const y = run(inp).years[0].corp;
  const exp = ceoTaxExpected({ salary: 0, dividend: y.dividend, otherFin: 0, familyCount: 1, pension: 0, healthLtc: 0, grossUpPct: 10 });
  assert.equal(y.ceoPersonalTaxTotal, exp.total);
  // 배당 2억원·인적공제 150만원: 통합 진단 N1 시험과 같은 43,406,000원
  assert.equal(ceoTaxExpected({ salary: 0, dividend: 200_000_000, otherFin: 0, familyCount: 1, pension: 0, healthLtc: 0, grossUpPct: 10 }).total, 43_406_000);
  // 원천징수세율(14%)이 더 큰 구간에서는 표준세액공제가 없다: 배당 3천만원이면 소득세 420만원 + 지방소득세 42만원
  assert.equal(ceoTaxExpected({ salary: 0, dividend: 30_000_000, otherFin: 0, familyCount: 1, pension: 0, healthLtc: 0, grossUpPct: 10 }).total, 4_620_000);
  const small = run({ ...inp, annualOperatingProfit: 40_000_000, dividendPayoutRatioBps: 10000 }).years[0].corp;
  assert.ok(small.dividend > 20_000_000 && small.dividend < 40_000_000);
  assert.equal(small.ceoPersonalTaxTotal, fl((small.dividend * 14) / 100) + fl(fl((small.dividend * 14) / 100) / 10));
});

test("교차리뷰 F7: 기존 금융소득이 이미 연 2천만원 이상이면 '나눠 받으면 15.4%'로 안내하지 않는다", () => {
  const ui = loadUi();
  const p2 = Engine.PRESETS.find((p) => p.id === "general-prop-500m").inputs;
  // 기존 금융소득이 없으면 종전 안내 그대로
  assert.match(ui.calc({ ...p2, otherFinancialIncome: 0 }).headline, /^유보금을 매년 2천만원 이하로 나눠 받으면/);
  // 1천만원이 있으면 합친 금액이 기준이고 남은 한도를 알려 준다
  const mid = ui.calc({ ...p2, otherFinancialIncome: 10_000_000 });
  assert.match(mid.meta, /기존 금융소득과 합쳐 매년 2천만원 이하로 나눠 받을 때 내는 세금/);
  assert.ok(mid.alerts.some((a) => a.includes("해마다 10,000,000원까지")));
  // 2천만원 이상이면 나눠 받기로 15.4%에 끝낼 수 없다
  for (const other of [20_000_000, 30_000_000]) {
    const v = ui.calc({ ...p2, otherFinancialIncome: other });
    const all = [v.badge, v.headline, v.meta, v.summary, ...v.alerts].join(" ");
    assert.doesNotMatch(all, /나눠 받으면 법인/);
    assert.doesNotMatch(v.meta, /이하로 나눠 받을 때/);
    assert.match(v.meta, /나눠 받아도 15\.4%로 끝나지 않으며, 실제 부담은 대개 이보다 큼/);
    assert.ok(v.alerts.some((a) => a.includes("나눠 받아도 유보금 배당은 종합과세와 건강보험료 대상")));
    const s = run({ ...p2, otherFinancialIncome: other }).summary;
    if (s.verdict === "corp_better" && s.verdictLumpExit !== "corp_better") assert.match(v.headline, /15\.4%로 끝나지 않습니다/);
  }
});

// ───────── 2026-12-26 재검토 지적 F5: 한 번에 받는 부담이 15.4%보다 작아 판정이 반대로 갈리는 경우 ─────────
// 영업이익 1억·증가율 0%·대표 급여 0·기본공제 1명·기존 금융소득 8,110만·배당성향 99.9%·추가 관리비 0·설립 제비용 1,058만원
const LUMP_LOWER = { ...Engine.PRESETS[0].inputs, annualOperatingProfit: 100_000_000, annualGrowthRateBps: 0, ceoAnnualSalary: 0, familyDeductionCount: 1, otherFinancialIncome: 81_100_000, dividendPayoutRatioBps: 9990, annualExtraCorpCost: 0, setupFee: 10_580_000 };

test("재검토 F5: 유보금을 한 번에 받는 부담이 15.4%보다 작을 수 있고, 금액이 직접 계산과 같다", () => {
  const s = run(LUMP_LOWER).summary;
  assert.equal(s.corp5YrRetainedEquity, 445_000);
  assert.equal(s.corp5YrRetainedExitTax154, 68_530);
  // 배당 전에는 14% 원천징수세율 방식, 배당 뒤에는 종합과세 방식이 더 커져 표준세액공제가 붙는다 → 소득세는 오히려 8,470원 준다
  const exp = lumpExitExpected({ retained: 445_000, salary: 0, otherFin: 81_100_000, familyCount: 1 });
  assert.equal(exp.incomeTaxIncr, -8_470);
  assert.equal(exp.healthIncr, 40_188);
  assert.equal(s.corp5YrRetainedLumpExitTotal, 31_718);
  assert.equal(s.verdict, "sole_better");
  assert.equal(s.advantageAfterExit, -12_995);
  assert.equal(s.verdictLumpExit, "corp_better");
  assert.equal(s.advantageAfterLumpExit, 23_817);
});

test("재검토 F5: 15.4%로는 개인 유리, 한 번에 받으면 법인 유리로 갈리면 화면이 개인 유리로 단정하지 않는다", () => {
  const v = loadUi().calc(LUMP_LOWER);
  assert.equal(v.errors, "");
  assert.equal(v.badgeClass, "verdict-badge tone-neutral");
  assert.equal(v.badge, "유보금 회수 부담에 따라 달라짐 (15.4%만 내면 개인 유리 · 한 번에 받으면 법인 유리)");
  assert.deepEqual(v.kpiCards.filter((c) => c.highlight), []);
  assert.match(v.headline, /15\.4%만 뺀 금액으로는 개인사업자 유지가 12,995원 유리하지만, 한 해에 모두 받으면 법인전환이 23,817원 유리합니다\.$/);
  assert.match(v.summary, /한 해에 모두 배당받으면 종합과세.* 31,718원이 빠져/);
  const note = v.alerts.find((a) => a.includes("15.4%와 한 번에 받을 때"));
  assert.match(note, /소득세·지방소득세는 8,470원 줄고 건강·장기요양보험료 40,188원이 늘어 모두 31,718원이 되고, 15\.4% 기준\(68,530원\)보다 부담이 작습니다/);
  assert.match(note, /표준세액공제\(§59의4⑨\)/);
  const all = [v.badge, v.headline, v.meta, v.summary, ...v.alerts].join(" ");
  assert.doesNotMatch(all, /최저 부담|이보다 더 내는/);
  assert.ok(!html.includes("최저 부담") && !uiSrc.includes("최저 부담"));
});

test("재검토 F5: 판정이 같아도 한 번에 받는 부담이 15.4%보다 작으면 그대로 알린다", () => {
  // 급여 6천만원·기존 금융소득 3천만원: 늘어난 건강보험료가 근로소득에서 공제되어(§52①) 세금이 15.4%보다 적다
  const inp = { ...Engine.PRESETS[0].inputs, annualOperatingProfit: 100_000_000, annualGrowthRateBps: 0, ceoAnnualSalary: 60_000_000, familyDeductionCount: 1, otherFinancialIncome: 30_000_000, dividendPayoutRatioBps: 9990, annualExtraCorpCost: 0 };
  const s = run(inp).summary;
  assert.equal(s.verdict, s.verdictLumpExit);
  assert.ok(s.corp5YrRetainedLumpExitTotal < s.corp5YrRetainedExitTax154);
  const v = loadUi().calc(inp);
  assert.ok(v.alerts.some((a) => a.includes("보다 부담이 작습니다") && a.includes("보험료 공제(소득세법 §52①)")));
  assert.match(v.summary, /한 해에 모두 배당받으면/);
});

// ───────── 2026-12-26 재검토(3차 실행) 지적 F2: 보험료가 그대로여도 표준세액공제로 세금이 줄 수 있다 ─────────
test("재검토2 F2: 보험료가 늘지 않아도 줄어든 세금을 15.4%로 덮어쓰지 않는다", () => {
  const inp = { ...Engine.PRESETS[0].inputs, annualOperatingProfit: 30_000, annualGrowthRateBps: 0, ceoAnnualSalary: 0, familyDeductionCount: 1, otherFinancialIncome: 81_199_850, dividendPayoutRatioBps: 9990, annualExtraCorpCost: 0, setupFee: 14_200_000 };
  const s = run(inp).summary;
  assert.equal(s.corp5YrRetainedEquity, 135);
  const exp = lumpExitExpected({ retained: 135, salary: 0, otherFin: 81_199_850, familyCount: 1 });
  assert.equal(exp.healthIncr, 0);
  assert.equal(exp.incomeTaxIncr, -76_980);
  assert.equal(s.corp5YrRetainedLumpExitTax, -76_980);
  assert.equal(s.corp5YrRetainedLumpExitHealth, 0);
  assert.equal(s.advantageAfterLumpExit, 51_983);
  assert.equal(s.verdictLumpExit, "corp_better");
  const v = loadUi().calc(inp);
  assert.equal(v.errors, "");
  assert.match(v.summary, /세액공제가 붙어 부담이 오히려 76,980원 줄어 통합/);
  assert.ok(v.alerts.some((a) => a.includes("소득세·지방소득세는 76,980원 줄고 건강·장기요양보험료는 그대로여서 15.4% 기준(20원)보다 부담이 작습니다")));
  assert.doesNotMatch([v.summary, ...v.alerts].join(" "), /-76,980원|보험료 0원/);
});
test("재검토2 F2: 2천만원 이하로 끝나는 회수는 원 단위 절사 차이 없이 15.4%와 같다", () => {
  for (const retainedLike of [40_000_000, 41_234_567, 43_333_333]) {
    const s = run({ ...Engine.PRESETS[0].inputs, annualOperatingProfit: retainedLike, annualGrowthRateBps: 0, ceoAnnualSalary: 36_000_000, otherFinancialIncome: 0, dividendPayoutRatioBps: 0, annualExtraCorpCost: 0 }).summary;
    if (s.corp5YrRetainedEquity > 0 && s.corp5YrRetainedEquity <= 20_000_000) assert.equal(s.corp5YrRetainedLumpExitTotal, s.corp5YrRetainedExitTax154);
  }
});
