// 2026-12-26 법령 대조 지적 반영 시험 — 비상장주식 평가·가지급금·자기주식 진단(unlisted-stock-check)
// 기대값은 엔진 코드를 쓰지 않고 조문·판결 산식에서 따로 계산한다. 시험 이름 앞의 번호는 지적 fid(unlisted-stock-check#번호)다.
// 실행: node --test scripts/unlisted-stock-check-tests/law-audit-1226.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const TOOL = path.resolve(here, "../../unlisted-stock-check");
const E = require(path.join(TOOL, "calc-engine.js"));
const ENGINE_SRC = readFileSync(path.join(TOOL, "calc-engine.js"), "utf8");
const UI_SRC = readFileSync(path.join(TOOL, "ui.js"), "utf8");
const HTML = readFileSync(path.join(TOOL, "index.html"), "utf8");
const JSONLD = JSON.parse(HTML.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const FAQ = JSONLD["@graph"].find((x) => x["@type"] === "FAQPage").mainEntity;
const DISCLAIMER = HTML.slice(HTML.indexOf('<aside class="disclaimer-box"'), HTML.indexOf("</aside>"));

const base = {
  totalIssuedShares: 10_000, treasuryShares: 0, targetShares: 1,
  netProfitY1: 0, netProfitY2: 0, netProfitY3: 0,
  netAssetValue: 1_000_000_000, totalAssets: 2_000_000_000, realEstateAssets: 0, otherStockAssets: 0,
  companyCondition: "normal", rule80Mode: "2026_proviso", companyScale: "sme",
  isMajorShareholder: false, has3YrTaxDeficit: false,
  gajigeupAvgBalance: 0, gajigeupReceivedInterest: 0, deemedInterestRateBps: 460,
  totalBorrowingAvgBalance: 0, annualInterestExpense: 0, corpTaxBaseBeforeGajigeup: 0,
  isSmallRentalCorp: false, ceoOtherIncomeTaxBase: 0,
  treasuryActionShares: 0, acqCostPerShare: 0, customTradePricePerShare: null,
  isCgtMajorShareholder: true, heldUnder1Year: false, dividendYear: 2026, distributableProfitLimit: 0,
};
const run = (o) => {
  const r = E.diagnoseUnlistedStock({ ...base, ...o });
  assert.ok(r.ok, JSON.stringify(r.errors));
  return r;
};
const preset = (id) => E.PRESETS.find((p) => p.id === id).inputs;

// 소득세법 §55① 세율표 — 구간을 차례로 쌓는다(누진공제표를 쓰지 않음)
const PIT = [[14_000_000n, 6n], [50_000_000n, 15n], [88_000_000n, 24n], [150_000_000n, 35n], [300_000_000n, 38n], [500_000_000n, 40n], [1_000_000_000n, 42n], [null, 45n]];
function pit(b) {
  b = BigInt(b);
  if (b <= 0n) return 0n;
  let t = 0n, prev = 0n;
  for (const [up, pct] of PIT) {
    const top = up === null || b < up ? b : up;
    if (top > prev) t += (top - prev) * pct;
    if (up === null || b <= up) break;
    prev = up;
  }
  return t / 100n;
}
// 법인세법 §55① — 2억 10%, 200억 20%
const cit = (b) => (BigInt(b) <= 200_000_000n ? (BigInt(b) * 10n) / 100n : 20_000_000n + ((BigInt(b) - 200_000_000n) * 20n) / 100n);
// 소득세법 §14③6호·§17③·§56·§62 — 의제배당(다른 금융소득 없음, 법인세 과세된 이익잉여금 재원)
function lawDeemedDividendNat(gain, other, grossUpPct) {
  gain = BigInt(gain); other = BigInt(other);
  if (gain <= 0n) return 0n;
  if (gain <= 20_000_000n) return (gain * 14n) / 100n;
  const ex = gain - 20_000_000n;
  const gu = (ex * BigInt(grossUpPct)) / 100n;
  const m1 = pit(other + ex + gu) + 2_800_000n;
  const m2 = pit(other) + (gain * 14n) / 100n;
  const calc = m1 > m2 ? m1 : m2;
  const cap = m1 > m2 ? m1 - m2 : 0n;
  const credit = gu < cap ? gu : cap;
  return calc - credit - pit(other);
}

/* ---------- 화면(ui.js)을 가짜 DOM에서 실제로 돌려 본다 ---------- */
function renderWith(inputs) {
  const els = new Map();
  const mk = (tag) => {
    const el = {
      tagName: tag, value: "", checked: false, textContent: "", hidden: false, className: "", dataset: {}, children: [], attrs: {},
      classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); } },
      replaceChildren(...kids) { el.children = kids; },
      appendChild(k) { el.children.push(k); return k; },
      append(...kids) { el.children.push(...kids); },
      setAttribute(k, v) { el.attrs[k] = v; },
      addEventListener(type, fn) { (el.listeners[type] ||= []).push(fn); },
      listeners: {},
    };
    return el;
  };
  const document = {
    readyState: "complete",
    body: mk("body"),
    getElementById(id) { if (!els.has(id)) els.set(id, mk("div")); return els.get(id); },
    createElement: mk,
    addEventListener() {},
  };
  const window = { UnlistedStockEngine: { ...E, PRESETS: [{ id: "t", label: "t", summary: "t", inputs }] }, location: { search: "" }, print() {} };
  let copied = null;
  const navigator = { clipboard: { writeText: async (t) => { copied = t; } } };
  vm.runInNewContext(UI_SRC, { window, document, navigator, URLSearchParams, console, setTimeout: () => 0, clearTimeout() {} });
  const textOf = (el) => (el.textContent || "") + el.children.map(textOf).join(" ");
  const id = (x) => textOf(document.getElementById(x));
  const copySummary = async () => {
    for (const fn of document.getElementById("btn-copy").listeners.click || []) await fn({ preventDefault() {} });
    return copied;
  };
  return { id, copySummary, all: ["verdict-headline", "verdict-summary", "verdict-meta", "kpi-grid", "val-tbody", "gaji-tbody", "treasury-tbody", "alert-list", "form-error"].map(id).join("\n") };
}

/* ---------- C8 ---------- */
test("C8 FAQ: 부동산등 비율과 주식등 비율은 합치지 않고 각각 80% 판정", () => {
  const text = FAQ[0].acceptedAnswer.text;
  assert.ok(!text.includes("부동산 및 타법인 주식 합계 비율"), "합계 비율 문구가 남아 있다");
  assert.ok(text.includes("부동산등 비율이 80% 이상이거나 주식등 비율이 80% 이상"));
  assert.ok(text.includes("각각 판정"));
  assert.ok(!HTML.includes("부동산 및 타법인 주식 합계 비율"));
});
test("C8 계산: 부동산 45% + 주식 40%(합계 85%)는 §54④ 대상이 아니다 → 3:2 가중 58,000 < 80% 하한 80,000", () => {
  // 상증령 §54④3호·5호 각각 판정. 순손익가치 = 3천만 ÷ 1만주 ÷ 10% = 30,000, 순자산가치 100,000
  const r = run({ netProfitY1: 30_000_000, netProfitY2: 30_000_000, netProfitY3: 30_000_000, realEstateAssets: 900_000_000, otherStockAssets: 800_000_000 });
  const wa = (30_000 * 3 + 100_000 * 2) / 5;
  assert.equal(wa, 58_000);
  assert.equal(r.valuation.prePremiumPerShare, 80_000);
  assert.equal(r.valuation.methodCode, "STANDARD_FLOOR_80");
});

/* ---------- C9 ---------- */
test("C9 화면: 부동산과다 타법인 주식의 환산분을 부동산등 가액에 더하라는 안내", () => {
  assert.ok(HTML.includes("부동산 비율 50% 이상인 타법인 주식은 주식가액×그 법인 부동산 비율을 더해 입력"));
});
test("C9 입력: 환산분 때문에 부동산등 가액 + 주식등 가액이 자산총액을 넘어도 받는다(각각은 자산총액 이내)", () => {
  // 자산 100억이 전부 부동산 90% 보유 자회사 주식인 지주회사: 주식 100억, 부동산등(환산분) 90억
  const r = E.diagnoseUnlistedStock({ ...base, netAssetValue: 5_000_000_000, totalAssets: 10_000_000_000, realEstateAssets: 9_000_000_000, otherStockAssets: 10_000_000_000 });
  assert.ok(r.ok, JSON.stringify(r.errors));
  assert.equal(r.valuation.isRealEstate80, true);
  assert.equal(r.valuation.isStock80, true);
  const bad = E.diagnoseUnlistedStock({ ...base, realEstateAssets: 2_000_000_001 });
  assert.equal(bad.ok, false, "부동산등 가액이 자산총액을 넘으면 여전히 오류");
});

/* ---------- C11 ---------- */
test("C11 대법원 2025두33647 사실관계: 처분 목적 자기주식이면 192,109원, 소각 목적이면 분모 제외", () => {
  const facts = { totalIssuedShares: 23_543, treasuryShares: 19_056, netAssetValue: 1_992_701_205, totalAssets: 1_992_701_205 };
  // 판결 산식 X = {자기주식 외 순자산 + 자기주식수 × X} ÷ 발행주식총수 × 80% 를 반복 대입으로 푼다
  let X = 0;
  for (let k = 0; k < 500; k++) X = ((1_992_701_205 + 19_056 * X) / 23_543) * 0.8;
  assert.equal(Math.floor(X), 192_109, "판결문 192,109원");
  const disp = run({ ...facts, treasuryHoldingPurpose: "disposal" });
  assert.equal(disp.valuation.finalPerShare, 192_109);
  assert.equal(disp.valuation.effectiveShares, 23_543, "분모는 발행주식총수");
  assert.equal(disp.valuation.treasuryAsAsset, true);
  assert.equal(disp.valuation.treasuryAssetValue, 19_056 * 192_109);
  // 소각·감자 목적(기본값): 발행주식총수에서 제외 → 순자산 ÷ 4,487주 × 80%
  const navps = Math.floor(1_992_701_205 / (23_543 - 19_056));
  const cancel = run({ ...facts, treasuryHoldingPurpose: "cancel" });
  assert.equal(cancel.valuation.finalPerShare, Math.floor(navps * 0.8));
  assert.equal(run(facts).valuation.finalPerShare, cancel.valuation.finalPerShare, "입력이 없으면 소각 목적");
});
test("C11 처분 목적 + 가중평균 구간(프리셋1): 자기주식 가액 = 평가액이 되는 값(78,750원)", () => {
  const p = { ...preset("sme-mfg-gajigeup"), treasuryHoldingPurpose: "disposal" };
  const r = run(p);
  // 순손익가치 = (4.5억×3 + 3.6억×2 + 2.7억) ÷ 6 ÷ 50,000주 ÷ 10% = 78,000
  const e = (450e6 * 3 + 360e6 * 2 + 270e6) / 6 / 50_000 / 0.1;
  assert.equal(e, 78_000);
  // X = 0.6 × e + 0.4 × (36억 + 5,000 × X) ÷ 50,000 을 반복 대입
  let X = 0;
  for (let k = 0; k < 200; k++) X = 0.6 * e + (0.4 * (3_600_000_000 + 5_000 * X)) / 50_000;
  assert.equal(Math.round(X), 78_750);
  assert.equal(r.valuation.prePremiumPerShare, 78_750);
  assert.equal(r.valuation.earningsValuePerShare, 78_000, "1주당 순손익가치도 발행주식총수 기준");
  // 80% 하한에 걸리지 않는지: 순자산가치 (36억 + 5,000 × 78,750) ÷ 50,000 = 79,875 → 80% = 63,900 < 78,750
  assert.equal(r.valuation.navPerShare, 79_875);
  assert.equal(r.valuation.floor80Triggered, false);
  // 소각 목적이면 종전 값(분모 45,000주, 84,000원에서 순손익가치 원 미만 절사로 1원 차이)
  const c = run(preset("sme-mfg-gajigeup"));
  assert.ok(Math.abs(c.valuation.prePremiumPerShare - 84_000) <= 1);
  assert.equal(c.valuation.effectiveShares, 45_000);
});
test("C11 처분 목적 + 순자산 100% 구간: X = (A + T·X) ÷ N → A ÷ (N − T)", () => {
  const r = run({ ...preset("sme-mfg-gajigeup"), treasuryHoldingPurpose: "disposal", companyCondition: "under_3yr" });
  assert.equal(r.valuation.prePremiumPerShare, 3_600_000_000 / 45_000);
  assert.equal((3_600_000_000 + 5_000 * 80_000) / 50_000, 80_000);
});
test("C11 처분 목적 + 부동산·주식 80% 단서: 가중평균과 순자산가치 중 큰 값", () => {
  const common = { totalIssuedShares: 10_000, treasuryShares: 2_000, netAssetValue: 1_000_000_000, totalAssets: 2_000_000_000, realEstateAssets: 1_800_000_000, treasuryHoldingPurpose: "disposal" };
  // 순손익 0 → 가중평균(2:3) < 순자산가치 → 순자산 100%: 10억 ÷ (10,000 − 2,000) = 125,000
  const low = run(common);
  assert.equal(low.valuation.methodCode, "ASSET_80_PROVISO_NAV100");
  assert.equal(low.valuation.prePremiumPerShare, 125_000);
  // 순손익 연 3억 → 순손익가치 300,000. X = 0.4×300,000 + 0.6×(10억 + 2,000X)/10,000 → X = 180,000 ÷ 0.88 = 204,545.45
  const high = run({ ...common, netProfitY1: 300_000_000, netProfitY2: 300_000_000, netProfitY3: 300_000_000 });
  let X = 0;
  for (let k = 0; k < 200; k++) X = 0.4 * 300_000 + (0.6 * (1_000_000_000 + 2_000 * X)) / 10_000;
  assert.equal(high.valuation.methodCode, "ASSET_80_PROVISO_WEIGHTED");
  assert.equal(high.valuation.prePremiumPerShare, Math.floor(X));
  assert.equal(Math.floor(X), 204_545);
});
test("C11 문구: 자기주식을 무조건 분모에서 뺀다는 설명과 '2026.2.27 개정령 반영' 표기가 없다", () => {
  assert.ok(!ENGINE_SRC.includes("순자산가치 100%, 자기주식 분모 제외)"));
  assert.ok(!HTML.includes("자기주식은 유효 발행주식수 분모에서 제외되며"));
  assert.ok(!HTML.includes("(분모 차감)"));
  assert.ok(!/80%↑ 단서, 자기주식 차감/.test(HTML), "개정령 내용으로 자기주식 차감을 적지 않는다");
  assert.ok(HTML.includes('<select id="treasuryHoldingPurpose">'));
  assert.ok(HTML.includes('<option value="disposal">'));
  assert.ok(DISCLAIMER.includes("대법원 2025두33647") && DISCLAIMER.includes("사전-2019-법령해석재산-0633"));
  assert.ok(!E.PRESETS[0].summary.includes("· 자기주식 분모 제외"));
  const bad = E.diagnoseUnlistedStock({ ...base, treasuryHoldingPurpose: "x" });
  assert.equal(bad.ok, false);
});
test("C11 화면: 처분 목적이면 '발행주식총수(처분 목적 자기주식 포함)'로 보여 준다", () => {
  const disp = renderWith({ ...preset("sme-mfg-gajigeup"), treasuryHoldingPurpose: "disposal" });
  assert.ok(disp.id("val-tbody").includes("발행주식총수 (처분 목적 자기주식 포함)"));
  assert.ok(disp.id("val-tbody").includes("50,000주"));
  assert.ok(disp.id("verdict-headline").includes("78,750원"));
  const canc = renderWith(preset("sme-mfg-gajigeup"));
  assert.ok(canc.id("val-tbody").includes("소각 목적 자기주식 차감"));
  assert.ok(canc.id("val-tbody").includes("45,000주"));
});

/* ---------- C16 ---------- */
test("C16 휴·폐업·존속기한 3년 이내(청산 확정 아님) + 일반기업 최대주주 → 순자산 100% + 20% 할증", () => {
  // 상증령 §53⑧6호는 신고기한 내 '청산이 확정된 경우'만 할증 제외. 순자산 10억 ÷ 1만주 = 100,000 → 120,000
  const r = run({ companyCondition: "liquidation", companyScale: "general_large", isMajorShareholder: true });
  assert.equal(r.valuation.prePremiumPerShare, 100_000);
  assert.equal(r.valuation.controlPremiumApplies, true);
  assert.equal(r.valuation.finalPerShare, 120_000);
});
test("C16 신고기한 내 청산 확정 → 순자산 100%, 할증 제외", () => {
  const r = run({ companyCondition: "liquidation_confirmed", companyScale: "general_large", isMajorShareholder: true });
  assert.equal(r.valuation.methodCode, "NAV_100_LIQUIDATION");
  assert.equal(r.valuation.controlPremiumApplies, false);
  assert.equal(r.valuation.finalPerShare, 100_000);
  assert.ok(r.valuation.premiumExclusionReason.includes("청산 확정") && r.valuation.premiumExclusionReason.includes("§53⑧6호"));
  assert.ok(HTML.includes('<option value="liquidation_confirmed">'));
  assert.ok(!ENGINE_SRC.includes("청산 확정 등 할증 배제"));
});

/* ---------- C17 ---------- */
test("C17 사업개시 3년 이내 할증 제외는 영업이익 기준임을 결과와 유의사항에 밝힌다", () => {
  const r = run({ companyCondition: "under_3yr", companyScale: "general_large", isMajorShareholder: true, netProfitY1: -1, netProfitY2: 0, netProfitY3: 0 });
  assert.equal(r.valuation.controlPremiumApplies, false);
  assert.ok(r.valuation.premiumExclusionReason.includes("영업이익"));
  assert.ok(r.valuation.premiumExclusionReason.includes("순손익액으로 추정"));
  assert.ok(DISCLAIMER.includes("기업회계기준 영업이익이 모두 0 이하"));
  assert.ok(!ENGINE_SRC.includes("전 사업연도 결손 할증 배제"));
});

/* ---------- C20 ---------- */
test("C20 순자산가액에서 빼는 것은 비용으로 확정된 선급비용과 법인세법 시행령 §24①2호바목 무형자산", () => {
  assert.ok(!HTML.includes("선급비용·무형자산 차감"));
  assert.ok(DISCLAIMER.includes("비용으로 확정된 선급비용과 법인세법 시행령 §24①2호바목 무형자산 차감"));
  assert.ok(DISCLAIMER.includes("퇴직급여추계액 전액 부채 가산"));
});

/* ---------- C34 ---------- */
test("C34 FAQ: 양도소득·증권거래세 필요경비 설명은 2026.12.31까지 회사 취득분, 2027.1.1 이후는 목적 무관 의제배당", () => {
  const text = FAQ[1].acceptedAnswer.text;
  assert.ok(text.startsWith("2026.12.31까지 회사가 취득한 자기주식은"));
  assert.ok(text.includes("2027.1.1 이후 회사가 주주에게서 직접 사들이는 자기주식은 취득 목적과 관계없이 주주의 차익이 의제배당으로 과세됩니다(소득세법 제17조제2항제1호의2, 2026.12.22 개정)"));
  assert.ok(text.includes("처분 목적 양도소득 비교는 2026.12.31까지 회사가 취득한 경우에만 해당합니다."));
  assert.ok(DISCLAIMER.includes("소득세법 제17조제2항제1호의2, 2026.12.22 개정"));
  for (const m of HTML.matchAll(/<meta (?:name|property)="(?:og:)?description" content="([^"]+)"/g)) {
    assert.ok(m[1].includes("2027.1.1 이후 회사 취득분"), "메타 설명에 적용 시점");
  }
});

/* ---------- C35 ---------- */
test("C35 2027.1.1 이후 회사 취득(귀속 2027): 양도소득 경로·차액·가산세 추정을 내지 않고 의제배당만", () => {
  const p = preset("sme-mfg-gajigeup");
  assert.equal(p.dividendYear, 2027);
  const r = run(p);
  const t = r.treasuryStock;
  assert.equal(t.transferPathApplicable, false);
  assert.equal(t.transferCgt.applicable, false);
  for (const k of ["transferGainAfterStt", "cgtTaxBase", "nationalTax", "localTax", "securitiesTxTax", "totalTax", "netAfterTaxProceeds"]) {
    assert.equal(t.transferCgt[k], null, k);
  }
  assert.equal(t.diagnostics.taxDiffDeemedMinusTransfer, null);
  assert.equal(t.diagnostics.underreportPenalty10Pct, null);
  // 의제배당: 대가 = 5,000주 × 평가액, 취득가액 5천만, 다른 과표 9,500만, 배당가산 11%(2027.1.1 이후 지급분)
  const gain = BigInt(5_000 * r.valuation.finalPerShare - 50_000_000);
  const nat = lawDeemedDividendNat(gain, 95_000_000, 11);
  assert.equal(BigInt(t.deemedDividend.nationalTax), nat);
  assert.equal(BigInt(t.deemedDividend.totalTax), nat + nat / 10n);
});
test("C35 2026.12.31까지 회사 취득(귀속 2026): 종전처럼 의제배당 대 양도소득을 비교한다", () => {
  const r = run({ ...preset("sme-mfg-gajigeup"), dividendYear: 2026 });
  const t = r.treasuryStock;
  assert.equal(t.transferPathApplicable, true);
  // 증권거래세 0.35% → 필요경비, 기본공제 250만, 중소기업 대주주 3억 이하 20%·초과 25%
  const proceeds = BigInt(5_000 * r.valuation.finalPerShare), cost = 50_000_000n;
  const stt = (proceeds * 35n) / 10_000n;
  const tb = proceeds - cost - stt - 2_500_000n;
  const nat = tb <= 300_000_000n ? (tb * 20n) / 100n : 60_000_000n + ((tb - 300_000_000n) * 25n) / 100n;
  assert.equal(BigInt(t.transferCgt.securitiesTxTax), stt);
  assert.equal(BigInt(t.transferCgt.cgtTaxBase), tb);
  assert.equal(BigInt(t.transferCgt.nationalTax), nat);
  const dd = lawDeemedDividendNat(proceeds - cost, 95_000_000, 10);
  assert.equal(BigInt(t.deemedDividend.nationalTax), dd);
  assert.equal(BigInt(t.diagnostics.taxDiffDeemedMinusTransfer), dd + dd / 10n - (nat + nat / 10n + stt));
});
test("C35 화면: 2027 귀속이면 ②열은 '해당 없음', 양도 추징 경보·세액 차이 카드가 없다", () => {
  const y27 = renderWith(preset("sme-mfg-gajigeup"));
  assert.ok(y27.id("treasury-tbody").includes("해당 없음"));
  assert.ok(!y27.all.includes("처분양도세"));
  assert.ok(!y27.all.includes("의제배당 추징 리스크"));
  assert.ok(!y27.id("kpi-grid").includes("소각 vs 양도 세액 차이"));
  assert.ok(y27.id("kpi-grid").includes("자기주식 취득 의제배당 세액 (2027.1.1 이후 회사 취득분)"));
  assert.ok(y27.id("alert-list").includes("소득세법 제17조제2항제1호의2, 2026.12.22 개정"));
  assert.ok(!/NaN|null|undefined/.test(y27.all));
  const y26 = renderWith({ ...preset("sme-mfg-gajigeup"), dividendYear: 2026 });
  assert.ok(!y26.id("treasury-tbody").includes("해당 없음"));
  assert.ok(y26.id("kpi-grid").includes("소각 vs 양도 세액 차이"));
  assert.ok(y26.id("alert-list").includes("의제배당 추징 리스크"));
  assert.ok(!/NaN|null|undefined/.test(y26.all));
  assert.ok(HTML.includes('<option value="2027">2027.1.1 이후 회사 취득 (목적 무관 의제배당 · 배당가산율 11%)</option>'));
  assert.ok(HTML.includes("② 처분 전제 자산거래 (양도소득 · 2026.12.31까지 회사 취득분)"));
});

test("C35 요약 복사: 2027 귀속이면 양도세 비교 문장 대신 의제배당만 적는다", async () => {
  const y27 = await renderWith(preset("sme-mfg-gajigeup")).copySummary();
  assert.ok(y27.includes("2027.1.1 이후 회사 취득분은 취득 목적과 관계없이 의제배당"));
  assert.ok(!y27.includes("처분 양도·거래세"));
  assert.ok(!/NaN|null|undefined/.test(y27));
  const y26 = await renderWith({ ...preset("sme-mfg-gajigeup"), dividendYear: 2026 }).copySummary();
  assert.ok(y26.includes("처분 양도·거래세"));
  assert.ok(!/NaN|null|undefined/.test(y26));
});

/* ---------- C37 ---------- */
test("C37 의제배당 2천만원 분리과세는 다른 이자·배당소득이 없다는 가정임을 유의사항에 밝힌다", () => {
  assert.ok(DISCLAIMER.includes("의제배당 세액은 그해 다른 이자·배당소득이 없고"));
  assert.ok(DISCLAIMER.includes("다른 이자·배당소득과 합쳐 판정, 소득세법 §14③6호"));
});

/* ---------- C47 ---------- */
test("C47 상법 §341의4(2026.3.6 시행: 1년 내 소각, 보유·처분은 매년 주주총회 승인)를 경보와 유의사항에 넣는다", () => {
  assert.ok(DISCLAIMER.includes("2026.3.6부터 자기주식은 취득일부터 1년 안에 소각"));
  assert.ok(DISCLAIMER.includes("자기주식보유처분계획을 매년 주주총회에서 승인") && DISCLAIMER.includes("상법 §341의4"));
  const r = renderWith(preset("sme-mfg-gajigeup"));
  assert.ok(r.id("alert-list").includes("상법 제341조의4 자기주식 소각의무 (2026.3.6 시행)"));
  assert.ok(r.id("alert-list").includes("취득일부터 1년 안에 소각"));
  const none = renderWith({ ...preset("sme-mfg-gajigeup"), treasuryShares: 0, treasuryActionShares: 0 });
  assert.ok(!none.id("alert-list").includes("제341조의4"), "자기주식이 없으면 경보도 없다");
});

/* ---------- C50 ---------- */
test("C50 증여세(상증세법 §35) 기준은 '30% 또는 3억원 이상'", () => {
  assert.ok(!UI_SRC.includes("3억원 초과 시 증여세"));
  assert.ok(UI_SRC.includes("30% 또는 3억원 이상이면 증여세(§35) 발동"));
  // 시가 100,000원 × 1,000주 = 1억. 차액 5%(부당행위)만 넘고 30%에는 못 미치는 단가 90,000원
  const r = renderWith({ ...base, companyCondition: "under_3yr", treasuryActionShares: 1_000, customTradePricePerShare: 90_000 });
  assert.ok(r.id("alert-list").includes("30% 또는 3억원 이상이면 증여세(§35) 발동"));
  // 정확히 30%(70,000원)는 해당, 70,001원은 비해당 — 법 §35① '기준금액 이상'
  assert.equal(run({ companyCondition: "under_3yr", treasuryActionShares: 1_000, customTradePricePerShare: 70_000 }).treasuryStock.diagnostics.giftTax35Triggered, true);
  assert.equal(run({ companyCondition: "under_3yr", treasuryActionShares: 1_000, customTradePricePerShare: 70_001 }).treasuryStock.diagnostics.giftTax35Triggered, false);
});

/* ---------- C51 ---------- */
test("C51 의제배당 추징 경보의 근거는 대법원 2008두19628·2016두49525 (2025두33647은 평가 산식 근거로만)", () => {
  assert.ok(!UI_SRC.includes("2025두33647 · 2016두49525"));
  assert.ok(UI_SRC.includes("의제배당 추징 리스크 (대법원 2008두19628 · 2016두49525)"));
  const r = renderWith({ ...preset("sme-mfg-gajigeup"), dividendYear: 2026 });
  const alerts = r.id("alert-list");
  const at = alerts.indexOf("의제배당 추징 리스크");
  assert.ok(at >= 0);
  assert.ok(!alerts.slice(at, at + 400).includes("2025두33647"));
});

/* ---------- C53 ---------- */
test("C53 엔진 주석: 1원 미만 절사 근거는 국고금 관리법 제47조제2항", () => {
  assert.ok(!ENGINE_SRC.includes("국고금 관리법 제47조제1항"));
  assert.ok(ENGINE_SRC.includes("국고금 관리법 제47조제2항(국세 과세표준 1원 미만"));
});

/* ---------- N1 ---------- */
test("N1 인정이자: 받은 이자와의 차액이 3억원 이상이거나 시가 이자의 5% 이상일 때만 익금산입", () => {
  // 법인세법 시행령 §88①6호·③. 가지급금 1억 × 4.6% = 시가 이자 4,600,000원
  const law = (bal, recv) => {
    const market = (BigInt(bal) * 46n) / 1000n;
    const gap = market > BigInt(recv) ? market - BigInt(recv) : 0n;
    return gap > 0n && (gap >= 300_000_000n || gap * 100n >= market * 5n) ? gap : 0n;
  };
  const cases = [
    [100_000_000, 4_400_000, 0n],            // 차액 20만원 = 4.35%
    [100_000_000, 4_370_000, 230_000n],      // 정확히 5%
    [100_000_000, 4_370_001, 0n],            // 5%에 1원 미달
    [100_000_000, 0, 4_600_000n],
    [300_000_000, 13_200_000, 0n],           // 프리셋 잔액, 4.35%
    [200_000_000_000, 8_900_000_000, 300_000_000n], // 차액 3억(3.26%) — 3억 기준 해당
    [200_000_000_000, 8_900_000_001, 0n],    // 3억에 1원 미달
    [100_000_000, 5_000_000, 0n],            // 시가보다 많이 받음
  ];
  for (const [bal, recv, expected] of cases) {
    assert.equal(law(bal, recv), expected, "법 계산 점검");
    const r = run({ gajigeupAvgBalance: bal, gajigeupReceivedInterest: recv, corpTaxBaseBeforeGajigeup: 300_000_000, ceoOtherIncomeTaxBase: 100_000_000 });
    assert.equal(BigInt(r.gajigeup.deemedInterestBonus), expected, `잔액 ${bal} 수령 ${recv}`);
    // 추가 법인세(지방소득세 포함)·대표 소득세도 익금산입액만큼만
    const corp = cit(300_000_000n + expected) - cit(300_000_000n);
    assert.equal(BigInt(r.gajigeup.extraCorpTax), corp + corp / 10n);
    const ceo = pit(100_000_000n + expected) - pit(100_000_000n);
    assert.equal(BigInt(r.gajigeup.extraCeoBonusTax), ceo + ceo / 10n);
  }
});
test("N1 화면: 기준에 못 미치면 익금산입하지 않는다고 적고, 유의사항에 기준을 둔다", () => {
  const r = renderWith({ ...base, gajigeupAvgBalance: 100_000_000, gajigeupReceivedInterest: 4_400_000 });
  assert.ok(r.id("gaji-tbody").includes("3억원 미만이고 인정이자의 5% 미만이라 익금산입하지 않음 (법인세법 시행령 §88③)"));
  assert.ok(DISCLAIMER.includes("차액이 3억원 이상이거나 인정이자의 5% 이상일 때만 익금산입합니다(법인세법 시행령 §88③)"));
});

/* ---------- N2 ---------- */
test("N2 부동산 비율 판정(50%·80%)의 자산총액·부동산등 가액은 장부가액 기준이라고 입력란에 적는다", () => {
  assert.ok(!HTML.includes("부동산 및 부동산권리 평가액 합계"));
  assert.ok(HTML.includes("부동산 및 부동산권리 가액 합계 (장부가액 기준)"));
  // 확인자 지적 V1: 이 칸은 부동산 비율의 분모다(주식 비율은 평가액 기준 자산총액을 따로 받는다)
  assert.ok(HTML.includes("자산총액 (부동산 비율 분모 · 장부가액 기준)"));
  assert.ok(!HTML.includes("자산총액 (비율 판정 분모 · 장부가액 기준)"));
  assert.ok(HTML.includes("토지·건물은 기준시가가 장부가액보다 크면 기준시가 (소득세법 시행령 §158④)"));
  assert.ok(DISCLAIMER.includes("평가액이 아니라 장부가액(토지·건물은 기준시가가 더 크면 기준시가) 기준"));
  assert.ok(DISCLAIMER.includes("소득세법 시행령 §158④·⑤"));
});
test("N2 입력: 평가액 기준 순자산가액이 장부가액 기준 자산총액보다 커도 받는다", () => {
  // 장부가액 자산총액 30억(부동산 12억 = 40%), 상증세법 평가 순자산 50억 → 3:2 가중
  // 순손익가치 = 8억 ÷ 1만주 ÷ 10% = 800,000, 순자산가치 500,000 → 0.6×800,000 + 0.4×500,000 = 680,000
  const r = E.diagnoseUnlistedStock({ ...base, netProfitY1: 800_000_000, netProfitY2: 800_000_000, netProfitY3: 800_000_000, netAssetValue: 5_000_000_000, totalAssets: 3_000_000_000, realEstateAssets: 1_200_000_000 });
  assert.ok(r.ok, JSON.stringify(r.errors));
  assert.equal(r.valuation.isRealEstate50, false);
  assert.equal(r.valuation.prePremiumPerShare, 680_000);
});

/* ---------- 확인자 지적 V1 (N2 후속): 주식 비율은 자산총액·주식 가액 모두 상증세법 평가액 기준 ---------- */
// 기획재정부 재산세제과-943(2020.10.27): 상증령 §54④5호의 '자산총액'과 '주식등의 가액'은 상증세법 §60~§66 평가액.
// 부동산 비율(§54④3호)은 소득세법 시행령 §158④ 장부가액(기획재정부 조세법령운용과-1086).
// 사례: 10만주, 순손익 매년 3억, 순자산 140억. 순손익가치 = 3억 ÷ 10만주 ÷ 10% = 30,000, 순자산가치 140,000
//   3:2 가중 = (30,000×3 + 140,000×2) ÷ 5 = 74,000 < 80% 하한 112,000 → 112,000
//   2:3 가중 = (30,000×2 + 140,000×3) ÷ 5 = 96,000 < 112,000 → 112,000
//   §54④ 단서 = max(가중평균, 순자산가치 140,000) = 140,000
const holding = {
  totalIssuedShares: 100_000, targetShares: 1_000,
  netProfitY1: 300_000_000, netProfitY2: 300_000_000, netProfitY3: 300_000_000,
  netAssetValue: 14_000_000_000,
};
test("V1 장부 자산총액 100억·평가 자산총액 160억·보유 주식 평가액 90억 → 주식 비율 56.25%(80% 미만), 1주 112,000원", () => {
  const r = run({ ...holding, totalAssets: 10_000_000_000, totalAssetsAppraised: 16_000_000_000, otherStockAssets: 9_000_000_000 });
  assert.equal(r.valuation.otherStockRatioBps, 5625); // 90억 ÷ 160억
  assert.equal(r.valuation.isStock80, false);
  assert.equal(r.valuation.methodCode, "STANDARD_FLOOR_80");
  assert.equal(r.valuation.finalPerShare, 112_000);
  assert.equal(r.valuation.stockRatioBasis, "appraised");
  assert.equal(r.valuation.stockRatioTotalAssets, 16_000_000_000);
  assert.equal(r.inputs.totalAssetsAppraised, 16_000_000_000);
});
test("V1 평가액 자산총액을 비우면 자산총액 칸 값을 분모로 쓴다 — 90억 ÷ 100억 = 90% → 순자산가치 95,000원", () => {
  for (const blank of [undefined, null, "", "   "]) {
    // 순자산 95억 ≤ 자산총액 100억. 가중평균 (30,000×3 + 95,000×2) ÷ 5 = 56,000 < 순자산가치 95,000
    const r = run({ ...holding, netAssetValue: 9_500_000_000, totalAssets: 10_000_000_000, totalAssetsAppraised: blank, otherStockAssets: 9_000_000_000 });
    assert.equal(r.valuation.otherStockRatioBps, 9000);
    assert.equal(r.valuation.isStock80, true);
    assert.equal(r.valuation.methodCode, "ASSET_80_PROVISO_NAV100");
    assert.equal(r.valuation.finalPerShare, 95_000);
    assert.equal(r.valuation.stockRatioBasis, "same_as_total_assets");
    assert.equal(r.valuation.stockRatioTotalAssets, 10_000_000_000);
    assert.equal(r.inputs.totalAssetsAppraised, null);
  }
});
test("V1 부동산 비율은 평가액 자산총액을 넣어도 장부가액 기준 자산총액으로 판정한다 (60억 ÷ 100억 = 60% → 2:3)", () => {
  const r = run({ ...holding, totalAssets: 10_000_000_000, totalAssetsAppraised: 16_000_000_000, realEstateAssets: 6_000_000_000 });
  assert.equal(r.valuation.realEstateRatioBps, 6000); // 평가액 160억을 썼다면 3750
  assert.equal(r.valuation.isRealEstate50, true);
  assert.equal(r.valuation.weightedAvgPerShare, 96_000);
  assert.equal(r.valuation.methodCode, "REAL_ESTATE_50_FLOOR_80");
  assert.equal(r.valuation.finalPerShare, 112_000);
});
test("V1 주식 비율 80% 경계는 평가액 자산총액으로 가른다 (정확히 80% → 단서 적용, 1원 모자라면 미적용)", () => {
  const at = run({ ...holding, totalAssets: 10_000_000_000, totalAssetsAppraised: 20_000_000_000, otherStockAssets: 16_000_000_000 });
  assert.equal(at.valuation.isStock80, true);
  assert.equal(at.valuation.finalPerShare, 140_000);
  const below = run({ ...holding, totalAssets: 10_000_000_000, totalAssetsAppraised: 20_000_000_000, otherStockAssets: 15_999_999_999 });
  assert.equal(below.valuation.isStock80, false);
  assert.equal(below.valuation.finalPerShare, 112_000);
  // 거꾸로: 장부가액 기준으로는 80% 미만이어도 평가액 기준으로 80% 이상이면 단서 적용 (70억 ÷ 장부 100억 = 70%, ÷ 평가 80억 = 87.5%)
  const up = run({ ...holding, netAssetValue: 7_500_000_000, totalAssets: 10_000_000_000, totalAssetsAppraised: 8_000_000_000, otherStockAssets: 7_000_000_000 });
  assert.equal(up.valuation.otherStockRatioBps, 8750);
  assert.equal(up.valuation.isStock80, true);
});
test("V1 입력: 주식 평가액이 장부 자산총액보다 커도 평가액 자산총액을 넣으면 받는다", () => {
  const stock = 11_000_000_000;
  const noAppraised = E.diagnoseUnlistedStock({ ...base, ...holding, totalAssets: 10_000_000_000, otherStockAssets: stock });
  assert.equal(noAppraised.ok, false);
  assert.equal(noAppraised.errors.length, 1);
  assert.ok(noAppraised.errors[0].includes("주식 비율용 자산총액(평가액 기준)"), noAppraised.errors[0]);
  const ok = run({ ...holding, totalAssets: 10_000_000_000, totalAssetsAppraised: 16_000_000_000, otherStockAssets: stock });
  assert.equal(ok.valuation.otherStockRatioBps, 6875); // 110억 ÷ 160억
  assert.equal(ok.valuation.isStock80, false);
  const over = E.diagnoseUnlistedStock({ ...base, ...holding, netAssetValue: 9_000_000_000, totalAssets: 20_000_000_000, totalAssetsAppraised: 10_000_000_000, otherStockAssets: stock });
  assert.equal(over.ok, false);
  assert.deepEqual(over.errors, ["타법인 주식등 가액은 주식 비율용 자산총액(평가액 기준)을 초과할 수 없습니다."]);
  for (const bad of ["abc", "-1", "1.5", 1.5, true]) {
    const r = E.diagnoseUnlistedStock({ ...base, ...holding, totalAssets: 10_000_000_000, totalAssetsAppraised: bad });
    assert.equal(r.ok, false, String(bad));
    assert.ok(r.errors.some((e) => e.includes("주식 비율용 자산총액(평가액 기준)")), String(bad));
  }
});
test("V1 화면: 평가액 기준 자산총액 칸과 안내가 있고, 결과표에 주식 비율의 분모를 적는다", () => {
  assert.ok(HTML.includes('<label for="totalAssetsAppraised">주식 비율용 자산총액 (평가액 기준 · 선택)</label>'));
  assert.ok(HTML.includes('id="totalAssetsAppraised" value="" placeholder="비우면 위 자산총액 사용"'));
  assert.ok(HTML.includes("주식 비율은 자산총액·주식 가액 모두 상증세법 §60~§66 평가액 기준 (기획재정부 재산세제과-943)"));
  assert.ok(HTML.includes("평가액 기준 자산총액 대비 80% 이상 시 상증령 §54④5호"));
  assert.ok(DISCLAIMER.includes("주식 비율(80%)은 자산총액과 주식등 가액을 모두 상증세법 제60조~제66조 평가액으로 판정하므로(기획재정부 재산세제과-943)"));
  assert.ok(ENGINE_SRC.includes("재산세제과-943"));
  // 화면에서 넣은 값이 엔진까지 간다: 90억 ÷ 160억 = 56.25%
  const withAppraised = renderWith({ ...base, ...holding, totalAssets: 10_000_000_000, totalAssetsAppraised: 16_000_000_000, otherStockAssets: 9_000_000_000 });
  assert.ok(withAppraised.id("val-tbody").includes("주식 56.25%"), withAppraised.id("val-tbody"));
  assert.ok(withAppraised.id("val-tbody").includes("주식 비율 분모 = 평가액 기준 자산총액 16,000,000,000원"));
  assert.ok(!withAppraised.id("alert-list").includes("제54조제4항 단서 적용 법인"));
  // 비우면 자산총액 칸 값으로 계산했다고 밝힌다: 90억 ÷ 100억 = 90%
  const blank = renderWith({ ...base, ...holding, netAssetValue: 9_500_000_000, totalAssets: 10_000_000_000, otherStockAssets: 9_000_000_000 });
  assert.ok(blank.id("val-tbody").includes("주식 90.00%"));
  assert.ok(blank.id("val-tbody").includes("주식 비율 분모 = 자산총액 칸 값 10,000,000,000원 (평가액 기준 자산총액 미입력)"));
  // 타법인 주식이 없으면 분모 설명을 붙이지 않는다
  const noStock = renderWith({ ...base, ...holding, totalAssets: 10_000_000_000 });
  assert.ok(!noStock.id("val-tbody").includes("주식 비율 분모"));
  for (const shown of [withAppraised, blank, noStock]) assert.ok(!/NaN|null|undefined/.test(shown.all));
});

/* ---------- 확인자 지적 V2 (C16 후속): 첫 선택지는 청산이 확정되지 않은 경우로 한정 ---------- */
test("V2 법인 상태 선택지: '청산 진행'을 할증 적용 선택지에 두지 않고, 청산 확정은 둘째 선택지로 모은다", () => {
  const opt = (v) => HTML.match(new RegExp(`<option value="${v}">([^<]*)</option>`))[1];
  const first = opt("liquidation");
  const second = opt("liquidation_confirmed");
  assert.ok(!first.includes("청산 진행") && !first.includes("청산절차"), first);
  assert.ok(first.includes("청산 확정 전") && first.includes("휴폐업") && first.includes("존속기한 3년 이내") && first.includes("할증은 적용"), first);
  assert.ok(second.includes("신고기한 내 청산 확정") && second.includes("청산절차 진행 중 포함") && second.includes("할증 배제 §53⑧6호"), second);
  // 계산은 그대로: 순자산 10억 ÷ 1만주 = 100,000 → 확정 전 120,000(할증), 확정 100,000
  const o = { companyScale: "general_large", isMajorShareholder: true };
  assert.equal(run({ ...o, companyCondition: "liquidation" }).valuation.finalPerShare, 120_000);
  assert.equal(run({ ...o, companyCondition: "liquidation_confirmed" }).valuation.finalPerShare, 100_000);
});

/* ---------- 확인자 지적 V3 (C35 후속): 배당가산율 10%는 2026.12.31까지 지급받은 배당 ---------- */
test("V3 2026 선택지는 대금도 2026년 안에 받는 경우임을 적고, 걸친 경우(2026 취득·2027 지급)는 11%라고 계산 가정에 밝힌다", () => {
  const opt = HTML.match(/<option value="2026">([^<]*)<\/option>/)[1];
  assert.ok(opt.includes("2026.12.31까지 회사 취득·대금 수령") && opt.includes("배당가산율 10%"), opt);
  const assume = DISCLAIMER.slice(DISCLAIMER.indexOf("<b>계산 가정:</b>"));
  assert.ok(assume.includes("배당가산율 10%는 2026.12.31까지 지급받은 배당에 적용"));
  assert.ok(assume.includes("대금을 2027.1.1 이후 받으면 종전 규정 비교에 가산율 11%가 적용됩니다(법률 제21221호 부칙 §14)"));
  assert.ok(assume.includes("이 도구의 2026 선택은 대금도 2026년 안에 받는 경우로 계산합니다"));
  // 엔진: 2026 선택 = 10%, 2027 선택 = 11% (소득세법 §17③, 법률 제21221호 부칙 §14)
  const p = preset("sme-mfg-gajigeup");
  const r26 = run({ ...p, dividendYear: 2026 });
  const r27 = run({ ...p, dividendYear: 2027 });
  assert.equal(r26.treasuryStock.grossUpRatePct, 10);
  assert.equal(r27.treasuryStock.grossUpRatePct, 11);
  // 걸친 경우에 11%로 따로 계산한 세액은 2026 선택(10%) 결과와 다르다 — 안내가 필요한 이유
  const gain = BigInt(5_000 * r26.valuation.finalPerShare - 50_000_000);
  assert.equal(BigInt(r26.treasuryStock.deemedDividend.nationalTax), lawDeemedDividendNat(gain, 95_000_000, 10));
  assert.notEqual(lawDeemedDividendNat(gain, 95_000_000, 11), lawDeemedDividendNat(gain, 95_000_000, 10));
  assert.equal(BigInt(r27.treasuryStock.deemedDividend.nationalTax), lawDeemedDividendNat(gain, 95_000_000, 11));
});

/* ---------- 확인자 지적 V4: 법령 기준일은 반영한 개정(2026.12.22 공포)보다 뒤여야 한다 ---------- */
test("V4 법령 기준일 표기는 2026-12-26 (엔진·화면·결과·요약 복사)", async () => {
  assert.equal(E.AS_OF_DATE, "2026-12-26");
  assert.equal(E.CONSTANTS.AS_OF_DATE, "2026-12-26");
  assert.ok(E.AS_OF_DATE >= "2026-12-22"); // 법률 제22151호 공포일
  assert.ok(!ENGINE_SRC.includes("2026-12-20"));
  assert.ok(!HTML.includes("2026-12-20") && !HTML.includes("12월 20일"));
  assert.ok(HTML.includes("2026년 12월 26일 기준 예시 계산입니다."));
  assert.ok(HTML.includes("<div>법령 기준일 2026-12-26 (사전 진단 참고용)</div>"));
  assert.ok(HTML.includes("<span>2026-12-26 현행 상증령 §54(2026.2.27 개정)"));
  assert.ok(HTML.includes("<span>법령 기준일: 2026-12-26</span>"));
  assert.ok(HTML.includes("법령 적용 범위 및 면책 고지 (기준일: 2026-12-26)"));
  const p = preset("sme-mfg-gajigeup");
  assert.equal(run(p).asOfDate, "2026-12-26");
  const shown = renderWith(p);
  assert.ok(shown.id("verdict-meta").includes("법령 기준일 2026-12-26"));
  assert.ok((await shown.copySummary()).includes("(기준일 2026-12-26)"));
});

/* ---------- 공통 ---------- */
test("공통: 고친 파일을 새 버전 값으로 부르고 JSON-LD가 유효하다", () => {
  assert.ok(HTML.includes("./calc-engine.js?v=deabc096-1e7e5d"));
  assert.ok(HTML.includes("./ui.js?v=e801931a-1e7e5d"));
  assert.equal(FAQ.length, 2);
  assert.equal(JSONLD["@graph"][0]["@type"], "WebApplication");
});
test("공통: 화면이 쓰는 요소 id가 모두 index.html에 있다", () => {
  const ids = new Set([...HTML.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  for (const m of UI_SRC.matchAll(/\$\("([^"]+)"\)/g)) assert.ok(ids.has(m[1]), `id ${m[1]}`);
});
test("공통: 대표 사례 4건이 오류 없이 계산되고 화면에 깨진 값이 없다", () => {
  for (const p of E.PRESETS) {
    const r = E.diagnoseUnlistedStock(p.inputs);
    assert.ok(r.ok, p.id);
    const shown = renderWith(p.inputs);
    assert.ok(!/NaN|null|undefined/.test(shown.all), p.id);
    assert.equal(shown.id("form-error"), "", p.id);
  }
});

/* ---------- 2026-12-26 교차리뷰 지적 F3·M2·M5·F9 ---------- */
// 처분 목적 자기주식의 평가액 X 를 조문대로 반복 계산으로 구한다(엔진의 닫힌 산식을 쓰지 않는다).
//   1주당 순자산가치 = max(0, 자기주식 외 순자산 + T·X) ÷ N (상증령 §55①의 0원 하한은 자기주식을 더한 뒤), X = max(가중평균, 순자산가치 × 80%)
function solveTreasuryPrice({ N, T, A, W, we = 3, wn = 2 }) {
  let x = 0;
  for (let i = 0; i < 4000; i++) {
    const nav = Math.max(0, A + T * x) / N;
    const earn = Math.max(0, W) / 6 / N / 0.1;
    x = Math.max((we * earn + wn * nav) / 5, nav * 0.8);
  }
  return x;
}
test("교차리뷰 F3 음수 순자산 + 처분 목적 자기주식: 0원 하한은 자기주식 가액을 더한 뒤 적용한다 (12,500원 아님 12,000원)", () => {
  const o = { totalIssuedShares: 50_000, treasuryShares: 5_000, treasuryHoldingPurpose: "disposal", netProfitY1: 100_000_000, netProfitY2: 100_000_000, netProfitY3: 100_000_000, netAssetValue: -500_000_000 };
  // 순손익가치 = 1억 ÷ 5만주 ÷ 10% = 20,000. 자기주식 5천주 × 12,000 = 6천만 < 5억 → 순자산가치 0 → 20,000 × 3 ÷ 5 = 12,000
  const v = run(o).valuation;
  assert.equal(v.finalPerShare, 12_000);
  assert.equal(v.navPerShare, 0);
  assert.equal(v.weightedAvgPerShare, 12_000);
  const ui = renderWith({ ...base, ...o });
  assert.match(ui.id("val-tbody"), /자기주식 외 순자산가액\(-500,000,000원\) \+ 자기주식 가액\(60,000,000원\)\} ÷ 발행주식총수, 합계가 0원 이하이면 0원/);
  // 순자산이 조금만 음수라 자기주식을 더하면 양수가 되는 경우: (3 × 10억 + 2 × (−1천만)) ÷ (5 × 5만 − 2 × 5천) = 12,416원
  const small = run({ ...o, netAssetValue: -10_000_000 }).valuation;
  assert.equal(small.finalPerShare, 12_416);
  assert.equal(small.navPerShare, Math.floor((5_000 * 12_416 - 10_000_000) / 50_000));
  // 순자산이 0원이면 종전 값 12,500원, 순손익도 없으면 0원
  assert.equal(run({ ...o, netAssetValue: 0 }).valuation.finalPerShare, 12_500);
  assert.equal(run({ ...o, netProfitY1: 0, netProfitY2: 0, netProfitY3: 0 }).valuation.finalPerShare, 0);
});
test("교차리뷰 F3 여러 조합에서 엔진 값이 조문대로 반복 계산한 값과 1원 이내로 같다", () => {
  for (const A of [-3_000_000_000, -500_000_000, -61_000_000, -60_000_000, -59_000_000, -1_000_000, 0, 1_000_000, 700_000_000, 9_000_000_000])
    for (const T of [500, 5_000, 20_000])
      for (const P of [0, 30_000_000, 100_000_000, 900_000_000]) {
        const v = run({ totalIssuedShares: 50_000, treasuryShares: T, treasuryHoldingPurpose: "disposal", netProfitY1: P, netProfitY2: P, netProfitY3: P, netAssetValue: A, totalAssets: 20_000_000_000 }).valuation;
        const x = solveTreasuryPrice({ N: 50_000, T, A, W: P * 6 });
        assert.ok(Math.abs(v.finalPerShare - x) <= 1, `A=${A} T=${T} P=${P}: ${v.finalPerShare} vs ${x}`);
      }
});
test("교차리뷰 M2 순자산가액이 평가액 기준 자산총액보다 크면 계산하지 않고 입력을 다시 확인하게 한다", () => {
  const r = E.diagnoseUnlistedStock({ ...base, ...holding, totalAssets: 10_000_000_000, totalAssetsAppraised: 8_000_000_000, otherStockAssets: 7_000_000_000 });
  assert.equal(r.ok, false); // 순자산 140억 > 평가액 자산총액 80억
  assert.deepEqual(r.errors, ["순자산가액(자산 평가액 − 부채)이 주식 비율용 자산총액(평가액 기준)보다 큽니다. 두 금액을 같은 평가 기준으로 다시 확인해 주세요."]);
  // 같으면(부채 없음) 받고, 장부가액 기준 자산총액보다 큰 것은 막지 않는다(기준이 다르다)
  assert.equal(E.diagnoseUnlistedStock({ ...base, ...holding, totalAssets: 10_000_000_000, totalAssetsAppraised: 14_000_000_000 }).ok, true);
  assert.equal(E.diagnoseUnlistedStock({ ...base, ...holding, totalAssets: 10_000_000_000 }).ok, true);
});
test("교차리뷰 M5 평가액이 0원이어도 거래금액과의 차액이 있으면 괴리 경보를 낸다 (법인세법 시행령 §88③ · 상증세법 시행령 §26②)", () => {
  // 순자산·순손익 0 → 평가액 0원. 자기주식 5,000주 × 60,000원 = 3억 차이
  const zero = { netAssetValue: 0, treasuryActionShares: 5_000 };
  const d = run({ ...zero, customTradePricePerShare: 60_000 }).treasuryStock.diagnostics;
  assert.equal(d.priceGapAbs, 300_000_000);
  assert.equal(d.unfairTxTriggered, true);
  assert.equal(d.giftTax35Triggered, true);
  // 시가가 0원이면 5%·30%도 0원이라 차액이 1원만 있어도 기준에 걸리고, 차액이 없으면 걸리지 않는다
  assert.equal(run({ ...zero, customTradePricePerShare: 1 }).treasuryStock.diagnostics.unfairTxTriggered, true);
  assert.equal(run({ ...zero, customTradePricePerShare: 0 }).treasuryStock.diagnostics.unfairTxTriggered, false);
  assert.equal(run({ ...zero, treasuryActionShares: 0, customTradePricePerShare: 60_000 }).treasuryStock.diagnostics.unfairTxTriggered, false);
  assert.match(renderWith({ ...base, ...zero, customTradePricePerShare: 60_000 }).id("alert-list"), /300,000,000원 차이 납니다/);
});
test("교차리뷰 F9 청산·3년 미만 법인은 부동산 80% 이상이어도 80% 단서 적용으로 표시하지 않는다", () => {
  // 순손익가치 200,000 · 순자산가치 100,000. 부동산 90%라 부동산과다(2:3) → 단서를 적용하면 가중평균 (200,000×2 + 100,000×3) ÷ 5 = 140,000
  // 청산·3년 미만은 §54④1·2호 → 순자산가치 100,000
  const o = { netProfitY1: 200_000_000, netProfitY2: 200_000_000, netProfitY3: 200_000_000, realEstateAssets: 1_800_000_000 };
  for (const companyCondition of ["liquidation", "liquidation_confirmed", "under_3yr"]) {
    const r = run({ ...o, companyCondition });
    assert.equal(r.valuation.finalPerShare, 100_000, companyCondition);
    const ui = renderWith({ ...base, ...o, companyCondition });
    assert.ok(!ui.id("alert-list").includes("제54조제4항 단서 적용 법인"), companyCondition);
    assert.ok(!ui.id("val-tbody").includes("개정 단서) 적용"), companyCondition);
    assert.match(ui.id("val-tbody"), /80% 이상이지만 위 법인 상태에 따라 순자산가치 100%로 평가/);
  }
  // 계속기업이면 종전대로 단서 적용으로 표시한다
  const normal = renderWith({ ...base, ...o });
  assert.equal(run(o).valuation.finalPerShare, 140_000);
  assert.match(normal.id("alert-list"), /가중평균액\(140,000원\)이 1주당 순자산가치\(100,000원\)보다 높아/);
  // 구법 비교를 고르면 '가중평균이 낮아서 순자산가치'라고 하지 않고 비교값임을 밝힌다
  const legacy = renderWith({ ...base, ...o, rule80Mode: "pure_nav100" });
  assert.ok(!legacy.id("alert-list").includes("가중평균액이 순자산가치 이하이므로"));
  assert.match(legacy.id("alert-list"), /2026\.2\.27 개정 전 구법 비교값/);
});

/* ---------- 2026-12-26 재검토 지적 M3: 비운 평가액 자산총액을 장부가액으로 대신할 때도 순자산가액과 맞는지 본다 ---------- */
test("재검토 M3 순자산가액이 장부 자산총액보다 큰데 그 자산총액으로 주식 80%가 나오면 평가액 자산총액을 요구한다", () => {
  // 1만주, 순손익 0, 평가 순자산 20억, 장부 자산총액 10억, 타법인 주식 8억. 평가액 기준 자산총액은 적어도 20억이라 비율은 40% 이하 → 순자산가치 80% 하한 160,000원
  const o = { totalIssuedShares: 10_000, treasuryShares: 0, targetShares: 1_000, netProfitY1: 0, netProfitY2: 0, netProfitY3: 0, netAssetValue: 2_000_000_000, totalAssets: 1_000_000_000, realEstateAssets: 0, otherStockAssets: 800_000_000 };
  const blank = E.diagnoseUnlistedStock({ ...base, ...o });
  assert.equal(blank.ok, false);
  assert.equal(blank.errors.length, 1);
  assert.match(blank.errors[0], /'주식 비율용 자산총액\(평가액 기준\)'을 입력해 주세요/);
  const filled = run({ ...o, totalAssetsAppraised: 2_000_000_000 });
  assert.equal(filled.valuation.isStock80, false);
  assert.equal(filled.valuation.finalPerShare, 160_000);
  // 장부 자산총액으로도 80% 미만이면 결론이 같으므로 종전처럼 계산한다 (7억9천9백만 ÷ 10억 = 79.9%)
  const below = run({ ...o, otherStockAssets: 799_000_000 });
  assert.equal(below.valuation.isStock80, false);
  assert.equal(below.valuation.finalPerShare, 160_000);
  // 주식 비율과 관계없이 순자산가치로 평가하는 법인(3년 미만)은 막지 않는다
  assert.equal(run({ ...o, companyCondition: "under_3yr" }).valuation.finalPerShare, 200_000);
  // 순자산이 자산총액 이하이면 종전 그대로
  assert.equal(run({ ...o, netAssetValue: 1_000_000_000 }).valuation.finalPerShare, 100_000);
});

/* ---------- 2026-12-26 재검토 지적 F4: 처분 목적 자기주식을 자산에 더하면 주식 비율의 결론이 바뀔 수 있다 ---------- */
test("재검토 F4 처분 목적 자기주식을 넣는지에 따라 80% 이상 여부가 갈리면 하나로 계산하지 않고 이유를 알린다", () => {
  // 1만주 중 처분 목적 자기주식 2천주, 자기주식 외 순자산 10억, 평가 자산총액 10억, 타법인 주식 8억
  // 빼면 8 ÷ 10 = 80%, 자산총액에만 넣으면 8 ÷ 12.5 = 64%, 둘 다 넣으면 10.5 ÷ 12.5 = 84%
  const o = { totalIssuedShares: 10_000, treasuryShares: 2_000, treasuryHoldingPurpose: "disposal", targetShares: 1_000, netProfitY1: 0, netProfitY2: 0, netProfitY3: 0, netAssetValue: 1_000_000_000, totalAssets: 1_000_000_000, totalAssetsAppraised: 1_000_000_000, realEstateAssets: 0, otherStockAssets: 800_000_000 };
  const r = E.diagnoseUnlistedStock({ ...base, ...o });
  assert.equal(r.ok, false);
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0], /빼면 80\.00%, 자산총액에만 넣으면 64\.00%, 자산총액과 주식 가액에 모두 넣으면 84\.00%/);
  assert.match(r.errors[0], /세무 검토를 받아 주세요/);
  // 어느 쪽으로 보아도 80% 미만이면 계산한다: 4억 → 40%·32%·52%, 80% 하한 8×10억 ÷ (10×1만 − 8×2천) = 95,238원
  const low = run({ ...o, otherStockAssets: 400_000_000 }).valuation;
  assert.equal(low.isStock80, false);
  assert.equal(low.finalPerShare, 95_238);
  // 어느 쪽으로 보아도 80% 이상이면 계산한다: 자기주식 100주, 9억 9천만 → 99%·98.0%·99.0%, 순자산 100% 10억 ÷ 9,900주 = 101,010원
  const high = run({ ...o, treasuryShares: 100, otherStockAssets: 990_000_000 }).valuation;
  assert.equal(high.isStock80, true);
  assert.equal(high.finalPerShare, 101_010);
  // 소각 목적이면 이 문제가 없고, 타법인 주식이 없으면 자기주식만으로는 80%에 이르지 않는다
  assert.equal(E.diagnoseUnlistedStock({ ...base, ...o, treasuryHoldingPurpose: "cancel" }).ok, true);
  assert.equal(E.diagnoseUnlistedStock({ ...base, ...o, otherStockAssets: 0 }).ok, true);
});
test("재검토 F4 화면: 처분 목적이면 평가액 기준 자산총액도 자기주식을 뺀 금액이라고 적고, 결과표에도 밝힌다", () => {
  assert.ok(HTML.includes("처분 목적이면 순자산가액과 평가액 기준 자산총액은 자기주식을 뺀 금액으로 입력 (대법원 2025두33647 산식으로 가산)"));
  const o = { totalIssuedShares: 10_000, treasuryShares: 2_000, treasuryHoldingPurpose: "disposal", targetShares: 1_000, netAssetValue: 1_000_000_000, totalAssets: 1_000_000_000, totalAssetsAppraised: 1_000_000_000, otherStockAssets: 300_000_000 };
  const shown = renderWith({ ...base, ...o });
  assert.ok(shown.id("val-tbody").includes("처분 목적 자기주식은 뺀 비율"));
  const cancel = renderWith({ ...base, ...o, treasuryHoldingPurpose: "cancel" });
  assert.ok(!cancel.id("val-tbody").includes("처분 목적 자기주식은 뺀 비율"));
});

/* ---------- 2026-12-26 재검토(3차 실행) 지적 F1·M1: 자기주식의 80% 경계는 판결 사안과 같은 결론이어야 한다 ---------- */
test("재검토2 F1 타법인 주식이 0원이든 1원이든 판결 사안은 192,109원이고, 결론이 끊기지 않는다", () => {
  // 대법원 2025두33647: 2020.1.1. 평가, 자기주식 81%인 회사를 §54① 단서(80% 하한)로 평가했다
  const facts = { totalIssuedShares: 23_543, treasuryShares: 19_056, treasuryHoldingPurpose: "disposal", netAssetValue: 1_992_701_205, totalAssets: 1_992_701_205, totalAssetsAppraised: 1_992_701_205, realEstateAssets: 0 };
  for (const otherStockAssets of [0, 1, 1_000_000]) assert.equal(run({ ...facts, otherStockAssets }).valuation.finalPerShare, 192_109, String(otherStockAssets));
  // 1만주 중 8천주, 자기주식 외 순자산 10억: 8 × 10억 ÷ (10 × 1만 − 8 × 8천) = 222,222원
  const o = { ...facts, totalIssuedShares: 10_000, treasuryShares: 8_000, targetShares: 1_000, netProfitY1: 0, netProfitY2: 0, netProfitY3: 0, netAssetValue: 1_000_000_000, totalAssets: 1_000_000_000, totalAssetsAppraised: 1_000_000_000 };
  for (const otherStockAssets of [0, 1]) assert.equal(run({ ...o, otherStockAssets }).valuation.finalPerShare, 222_222, String(otherStockAssets));
});
test("재검토2 F1 뺀 비율이 80% 미만이어도 자기주식을 넣으면 80% 이상이 되면 하나로 계산하지 않는다", () => {
  const o = { totalIssuedShares: 10_000, treasuryShares: 2_000, treasuryHoldingPurpose: "disposal", targetShares: 1_000, netProfitY1: 0, netProfitY2: 0, netProfitY3: 0, netAssetValue: 1_000_000_000, totalAssets: 1_000_000_000, totalAssetsAppraised: 1_000_000_000, realEstateAssets: 0, otherStockAssets: 790_000_000 };
  const r = E.diagnoseUnlistedStock({ ...base, ...o });
  assert.equal(r.ok, false);
  // 자기주식 2천주 × 95,238원 = 190,476,000원. (7.9 + 1.905) ÷ (10 + 1.905) = 82.4%
  assert.match(r.errors[0], /약 190,476,000원/);
  assert.match(r.errors[0], /빼면 79\.00%, 자산총액에만 넣으면 66\.36%, 자산총액과 주식 가액에 모두 넣으면 82\.35%/);
  // 순손익가치가 커서 두 방법의 평가액이 같으면(가중평균 > 순자산가치) 어느 쪽이든 같은 금액이므로 계산한다
  const rich = { ...o, netProfitY1: 500_000_000, netProfitY2: 500_000_000, netProfitY3: 500_000_000 };
  const low = run(rich).valuation;
  const over = run({ ...rich, otherStockAssets: 800_000_000 }).valuation;
  assert.equal(low.isStock80, false);
  assert.equal(over.isStock80, true);
  assert.equal(low.finalPerShare, over.finalPerShare);
});
test("재검토2 M1 평가액 자산총액을 비워도 순자산가액보다 작을 수 없으므로, 80%에 이를 수 없는 입력은 계산한다", () => {
  const o = { totalIssuedShares: 10_000, treasuryShares: 2_000, treasuryHoldingPurpose: "disposal", targetShares: 1_000, netProfitY1: 0, netProfitY2: 0, netProfitY3: 0, netAssetValue: 2_000_000_000, totalAssets: 1_000_000_000, realEstateAssets: 0, otherStockAssets: 790_000_000 };
  // 8 × 20억 ÷ (10 × 1만 − 8 × 2천) = 190,476원
  for (const totalAssetsAppraised of ["", 2_000_000_000, 3_000_000_000]) assert.equal(run({ ...o, totalAssetsAppraised }).valuation.finalPerShare, 190_476, String(totalAssetsAppraised));
  // 순자산가액을 넣어 보아도 80%에 이를 수 있으면 평가액 기준 자산총액을 입력하라고 알린다
  const r = E.diagnoseUnlistedStock({ ...base, ...o, netAssetValue: 1_010_000_000, totalAssetsAppraised: "" });
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /빼면 78\.21%/);
  assert.match(r.errors[0], /'주식 비율용 자산총액\(평가액 기준\)'을 입력하면 결론이 정해질 수 있습니다/);
});
