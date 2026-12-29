// 2026-12-26 법령 원문 대조 지적(묶음 tax-check-B: 법인전환 · 비상장주식·자기주식) 반영 시험.
// 기대 금액은 엔진 출력이 아니라 조문으로 직접 손계산한 값이다(주석에 산식).
// 실행: node --test scripts/tax-check-tests/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { E, ev, src, shownText, st, val } from "./_load.mjs";

const app = src("app.js");
const engine = src("engine.js");
const html = src("index.html");
const jsonLd = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const faq = jsonLd["@graph"].find((g) => g["@type"] === "FAQPage").mainEntity;
const faqText = (q) => faq.find((x) => x.name.includes(q)).acceptedAnswer.text;
const hintOf = (name) => {
  const line = app.split("\n").find((l) => l.trimStart().startsWith(`${name}: {`));
  assert.ok(line, `app.js 에 ${name} 도움말 줄이 있어야 한다`);
  return line;
};
const field = (tab, name) => E.FIELD_SPECS[tab].find((s) => s.name === name);
const alertText = (r) => r.view.alerts.map((a) => `${a.title} ${a.body}`).join("\n");
const corp = (patch) => ev("corp-conversion", 0, patch);
const stock = (idx, patch) => ev("unlisted-stock", idx, patch);
const STD_TREASURY =
  "2027.1.1 이후 회사가 주주에게서 직접 사들이는 자기주식은 취득 목적과 관계없이 주주의 차익이 의제배당으로 과세됩니다(소득세법 제17조제2항제1호의2, 2026.12.22 개정). 처분 목적 양도소득 비교는 2026.12.31까지 회사가 취득한 경우에만 해당합니다.";

/* ====================================================================
 * 02 법인전환 (tax-check-3)
 * ==================================================================== */

test("tax-check-3#C24: 보수 외 소득월액보험료는 Gross-up 을 더한 배당소득금액에서 2,000만 원을 뺀 금액으로 계산한다", () => {
  // 국민건강보험법 §71① · 시행령 §41④(2,000만 원) · 시행규칙 §44①2호(배당 = 소득세법 §17③ 배당소득금액)
  // 배당 1억: Gross-up = (1억 − 2,000만) × 10% = 800만 → 보수 외 소득 1억 800만
  // 소득월액 = (1억 800만 − 2,000만) ÷ 12 = 7,333,333.33… → 월 건보료 × 7.19% = 527,267원 → 연 6,327,204원
  // 장기요양 = 6,327,204 × 0.9448 ÷ 7.19 = 831,425원 → 합계 7,158,629원 (종전 지급액 기준 6,507,835원)
  const s05 = val(corp({ operatingProfit: 500_000_000, ceoSalary: 120_000_000, ceoDividend: 100_000_000 }), "corp");
  assert.equal(s05.extraSocialDiv, 7_158_629);
  // 급여 6,000만 · 배당 5,000만: Gross-up 300만 → (5,300만 − 2,000만) ÷ 12 = 2,750,000 × 7.19% = 197,725 → 연 2,372,700 + 장기요양 311,784 = 2,684,484
  assert.equal(val(corp({ ceoSalary: 60_000_000, ceoDividend: 50_000_000 }), "corp").extraSocialDiv, 2_684_484);
  // 상한(월 4,591,740원 — 고시 제2025-222호 §2 2호)에 닿으면 그대로: 4,591,740 × 12 = 55,100,880 + 장기요양 7,240,516 = 62,341,396
  assert.equal(val(corp({ operatingProfit: 2_000_000_000, ceoSalary: 120_000_000, ceoDividend: 1_200_000_000 }), "corp").extraSocialDiv, 62_341_396);
  // 배당 2,000만 원 이하는 보수 외 소득월액보험료가 없다(대표 사례 결과 유지, 국고금 관리법 §47② 산출세액 원 미만 절사)
  assert.equal(val(corp({}), "corp").extraSocialDiv, 0);
  assert.equal(val(corp({}), "corp").total, 53_575_327);
});

test("tax-check-3#C25: 배당으로 생기는 소득월액보험료도 대표 근로소득금액에서 공제해 소득세를 계산한다", () => {
  // 소득세법 §52① · 서면-2015-소득-0953. 급여 1.2억 · 배당 1억 · 인적공제 150만
  // 근로소득공제 1,475만 + (1.2억 − 1억) × 2% = 15,150,000 → 근로소득금액 104,850,000
  // 본인 건보 1,000만 × 3.595% = 359,500 × 12 = 4,314,000 · 장기요양 4,314,000 × 0.9448 ÷ 7.19 = 566,880
  // 연금 659만(상한) × 4.75% = 313,025 × 12 = 3,756,300 · 소득월액보험료 7,158,629(C24)
  // 과세표준 = 104,850,000 − 4,314,000 − 566,880 − 7,158,629 − 1,500,000 − 3,756,300 = 87,554,191
  // 산출세액 = 84만 + 540만 + (87,554,191 − 5,000만) × 24% = floor(15,253,005.84) = 15,253,005 · 근로소득세액공제 한도 50만 → 14,753,005 · 지방 1,475,301
  const c = val(corp({ operatingProfit: 500_000_000, ceoSalary: 120_000_000, ceoDividend: 100_000_000 }), "corp");
  assert.equal(c.ceoSalaryTotalTax, 14_753_005 + 1_475_301);
  // 배당: 초과 8,000만 + Gross-up 800만 → 합산 과세표준 175,554,191 → floor(37,060,000 + 25,554,191 × 38%) = 46,770,592
  // §62 1호: 46,770,592 − 15,253,005 + 280만 − 배당세액공제 800만 = 26,317,587 (2호 1,400만보다 큼) · 지방 2,631,759
  assert.equal(c.divTotalTax, 26_317_587 + 2_631_759);
  // 근로소득금액을 넘는 보험료는 다른 소득에서 공제하지 않는다(소득세과-3745): 급여 0이면 근로 과세표준·세액 0
  assert.equal(val(corp({ ceoSalary: 0, ceoDividend: 200_000_000 }), "corp").ceoSalaryTotalTax, 0);
  // 배당 2,000만 원 이하(소득월액보험료 없음)는 종전과 같다: 대표 사례 근로세 13,158,544
  assert.equal(val(corp({}), "corp").ceoSalaryTotalTax, 13_158_544);
  assert.match(alertText(corp({ ceoDividend: 100_000_000 })), /이 보험료는 대표 근로소득금액에서 공제해 계산했습니다\(소득세법 §52①\)/);
});

test("tax-check-3#N1: 근로소득에서 다 빼지 못한 인적공제·연금보험료는 종합과세되는 배당에서 뺀다", () => {
  // 소득세법 §14② · §50 · §51의3 · §62 1호 가목. 급여 0 · 배당 2억 · 인적공제 150만
  // 과세표준 = 초과 1.8억 + Gross-up 1,800만 − 150만 = 196,500,000 → 37,060,000 + 46,500,000 × 38% = 54,730,000
  // 54,730,000 + 280만 − 1,800만 = 39,530,000 → 표준세액공제 7만(§59의4⑨2호나목, 근로소득 없는 종합소득자 · 1호 적용) → 39,460,000 × 1.1 = 43,406,000
  assert.equal(val(corp({ ceoSalary: 0, ceoDividend: 200_000_000 }), "corp").divTotalTax, 43_406_000);
  // 인적공제 600만: 192,000,000 → 37,060,000 + 42,000,000 × 38% = 53,020,000 → 37,820,000 − 7만 = 37,750,000 × 1.1 = 41,525,000
  assert.equal(val(corp({ ceoSalary: 0, ceoDividend: 200_000_000, personalDeduction: 6_000_000 }), "corp").divTotalTax, 41_525_000);
  // 공제를 근로소득에서 다 쓰는 경우와 배당 2,000만 원(분리과세 14% + 지방 1.4%)은 그대로
  assert.equal(val(corp({}), "corp").divTotalTax, 3_080_000);
  assert.equal(val(corp({ ceoSalary: 0 }), "corp").divTotalTax, 3_080_000);
  // 급여 6,000만 · 배당 5,000만: 합산 37,775,076 + 3,300만 = 70,775,076 → 624만 + 20,775,076 × 24% = 11,226,018
  // 1호 11,226,018 − 4,406,261 + 280만 − 300만 = 6,619,757 < 2호 5,000만 × 14% = 7,000,000 → 7,700,000
  assert.equal(val(corp({ ceoSalary: 60_000_000, ceoDividend: 50_000_000 }), "corp").divTotalTax, 7_700_000);
});

test("B-V1: 표준세액공제 7만 원은 소득세법 §62 1호가 적용될 때만 뺀다(2호이면 공제기준산출세액 0원)", () => {
  // §59의4⑩ · §61② · 시행령 §119조의3②. 급여 0: 배당만 있으므로 2호가 적용되면 전액 원천징수세율(비율 100%) → 한도 0
  const div = (ceoDividend, personalDeduction = 1_500_000) => val(corp({ ceoSalary: 0, ceoDividend, personalDeduction }), "corp").divTotalTax;
  // 3,000만: 1호 (1,100만 − 150만) × 6% + 280만 = 3,370,000 < 2호 4,200,000 → 4,200,000 × 1.1
  assert.equal(div(30_000_000), 4_620_000);
  // 5,000만: 1호 31,500,000 × 15% − 126만 + 280만 = 6,265,000 < 2호 7,000,000
  assert.equal(div(50_000_000), 7_700_000);
  // 6,800만: 1호 51,300,000 × 24% − 576만 + 280만 = 9,352,000 < 2호 9,520,000
  assert.equal(div(68_000_000), 10_472_000);
  // 7,000만: 1호 53,500,000 × 24% − 576만 + 280만 = 9,880,000 > 2호 9,800,000 → 배당세액공제 뒤 9,800,000 − 7만 = 9,730,000 × 1.1
  assert.equal(div(70_000_000), 10_703_000);
  // 7,000만 · 인적공제 600만: 1호 49,000,000 × 15% − 126만 + 280만 = 8,890,000 < 2호 9,800,000
  assert.equal(div(70_000_000, 6_000_000), 10_780_000);
  // 2억은 1호 그대로 43,406,000, 2,000만 원 이하는 분리과세 그대로
  assert.equal(div(200_000_000), 43_406_000);
  assert.equal(div(20_000_000), 3_080_000);
  assert.match(corp({}).statutes.join("\n"), /제59조의4제9항·제61조제2항\(특별세액공제 한도\)/);
});

test("B-V2: 급여 0원·배당 2,000만 원 초과이면 두 경보가 같은 내용을 말하고, 근로소득금액 공제 문장은 급여가 있을 때만 붙인다", () => {
  const zero = alertText(corp({ ceoSalary: 0, ceoDividend: 50_000_000 }));
  assert.match(zero, /대표 급여 0원 — 법인 쪽 건강보험료가 실제와 다를 수 있습니다/);
  assert.match(zero, /이 계산은 배당 2,000만 원 초과분에 직장가입자 방식 보험료 2,684,484원만 넣었으므로, 지역가입자라면 이 금액 대신 재산과 배당 전액을 기준으로 다시 계산해야 합니다/);
  assert.match(zero, /이 금액은 직장가입자 기준이며, 대표 급여가 0원이면 달라질 수 있습니다/);
  assert.ok(!zero.includes("들어 있지 않습니다"));
  assert.ok(!zero.includes("근로소득금액에서 공제해 계산했습니다"));
  const paid = alertText(corp({ ceoSalary: 60_000_000, ceoDividend: 50_000_000 }));
  assert.match(paid, /이 보험료는 대표 근로소득금액에서 공제해 계산했습니다\(소득세법 §52①\)/);
  assert.ok(!paid.includes("대표 급여 0원"));
});

test("tax-check-3#N2: 대표 급여가 0원이면 지역가입자로 남을 수 있고 그 보험료는 계산에 없다고 알린다", () => {
  const zero = alertText(corp({ ceoSalary: 0 }));
  assert.match(zero, /대표 급여 0원 — 법인 쪽 건강보험료가 빠져 있을 수 있습니다/);
  assert.match(zero, /직장가입자 요건인 '근로자'\(보수를 받아 생활하는 사람, 국민건강보험법 §3 1호\)가 아니어서 지역가입자로 남을 수 있습니다\(피부양자·다른 직장 가입 제외\)/);
  assert.match(zero, /이 계산의 법인 쪽 부담에는 들어 있지 않습니다/);
  assert.ok(!alertText(corp({})).includes("대표 급여 0원"), "급여가 있으면 붙이지 않는다");
});

test("tax-check-3#C14: 배당 Gross-up 10%는 2026.12.31 이전 지급분이고 2027.1.1 이후 지급분은 11%라고 적는다", () => {
  assert.equal(E.RATES_2026.divGrossUpRate, 0.1); // 기준일 계산은 10%(소득세법 §17③, 법률 제21221호 부칙 §14)
  assert.match(alertText(corp({ ceoDividend: 100_000_000 })), /Gross-up 10% — 2027\.1\.1 이후 지급분은 11%/);
  assert.match(corp({}).statutes.join("\n"), /제17조제3항\(Gross-up 10% — 2026\.12\.31 이전 지급분\. 2027\.1\.1 이후 지급분은 11%, 법률 제21221호 부칙 제14조\)/);
  assert.match(corp({}).cautions.join("\n"), /배당 Gross-up\(2027\.1\.1 이후 지급분 11%\)/);
  assert.ok(!engine.includes("Gross-up 10%, 2026년 지급분"), "옛 표기가 남아 있지 않다");
  assert.ok(!engine.includes("합산 과세(Gross-up 10%)되며"));
});

test("tax-check-3#C19: 건강보험료 월 하한(2026년 20,160원)을 반영하지 않았다고 유의사항에 적는다", () => {
  // 월별 건강보험료액의 상한과 하한에 관한 고시(제2025-222호) §3: 직장 보수월액보험료·지역 월별 보험료 하한 20,160원
  assert.match(corp({}).cautions.join("\n"), /건강보험료 월 하한\(2026년 20,160원\)도 반영하지 않았습니다/);
});

test("tax-check-3#C22: 지역건보 재산분 0.14% 추정이 법정 산식보다 작게 나온다는 점을 결과 유의사항에 수치로 밝힌다", () => {
  // 건보령 §44② 211.5원 · 별표 4: 2억 8,100만 초과~3억 1,300만 이하 681점 → 681 × 211.5 × 12 = 1,728,378원(약 173만 원)
  assert.equal(681 * 211.5 * 12, 1_728_378);
  assert.equal(300_000_000 * E.RATES_2026.regionalPropertyApproxRate, 420_000); // 추정 42만 원
  const c = corp({}).cautions.join("\n");
  assert.match(c, /실제 보험료는 재산등급 점수×211\.5원×12개월\(국민건강보험법 시행령 §44② · 별표 4\)이라 과표 10억 원 이하에서는 추정보다 크게 나옵니다\(과표 3억 원: 추정 42만 원, 실제 약 173만 원\)/);
  assert.ok(!c.includes("실제 고지는 재산점수표로 산정됩니다."), "옛 문장은 없다");
});

test("tax-check-3#C26: 국민연금은 2026년 9.5%로 계산하고 2027년 10.0%(부칙 제20903호 §4)를 근거·유의사항에 적는다", () => {
  assert.equal(E.RATES_2026.pensionRateTotal, 0.095);
  assert.equal(E.RATES_2026.pensionRateHalf, 0.0475);
  const r = corp({});
  assert.match(r.statutes.join("\n"), /국민연금법 제88조 · 부칙 <제20903호> 제4조\(2026년 9\.5%, 2027년 10\.0%\)/);
  assert.match(r.cautions.join("\n"), /2027년부터 달라지는 국민연금 보험료율\(9\.5% → 10\.0%\)/);
  assert.ok(!engine.includes("국민연금법 부칙(9.5%)"));
  assert.ok(!r.cautions.join("\n").includes("참고·미검증"));
});

test("tax-check-3#C31: 업무용승용차 감가상각비 한도는 2027.1.1 이후 취득·임차분부터 700만 원(전기·수소전기차 1,000만 원)이라고 적는다", () => {
  assert.equal(E.RATES_2026.carDeprGeneral, 8_000_000); // 기준일(2026.12.31까지 취득·임차분) 한도
  assert.equal(E.RATES_2026.carDeprSmallRental, 4_000_000); // 소규모 임대법인 400만 원은 개정 뒤에도 같다(법인세법 §27조의2⑤)
  const r = corp({});
  assert.match(r.cautions.join("\n"), /업무용승용차 감가상각비 한도\(2027\.1\.1 이후 취득·임차분 700만 원, 전기·수소전기차 1,000만 원 — 그 전 취득·임차분은 800만 원\)는 반영하지 않았습니다/);
  assert.match(r.statutes.join("\n"), /2027\.1\.1 이후 취득·임차분은 700만 원·전기·수소전기차 1,000만 원, 부칙 <제22148호> 제7조/);
  assert.match(hintOf("carIncludesDepr"), /새 한도는 2027\.1\.1 이후 취득·임차하는 차량부터이고 그 전 취득·임차분은 800만 원 그대로입니다\(부칙 <제22148호> §7\)/);
});

test("tax-check-3#C34: 차량 손금불산입을 법인 쪽에만 넣었고 이월 손금·소득처분 세금은 뺐다고 유의사항에 적는다", () => {
  const c = corp({}).cautions.join("\n");
  assert.match(c, /업무용승용차 손금불산입은 법인 쪽에만 반영했습니다\. 복식부기의무자인 개인사업자에게도 같은 규제\(소득세법 §33조의2\)가 있지만 개인 쪽에는 넣지 않았고/);
  assert.match(c, /감가상각비 한도초과액을 이월해 손금에 넣는 효과와 업무 외 사용분의 귀속자 소득처분에 따른 세금도 계산하지 않았습니다/);
  // 계산은 그대로: 차량 불산입은 법인 과세표준에만 더한다
  const withCar = val(corp({}), "corp");
  const noCar = val(corp({ carCount: "없음" }), "corp");
  assert.equal(withCar.corpTaxBase - noCar.corpTaxBase, withCar.carDisallowed);
  assert.equal(val(corp({}), "ind").total, val(corp({ carCount: "없음" }), "ind").total);
});

test("tax-check-3#C48: FAQ·머리말·부제의 '연금 9.5%'에 2027년 10.0% 안내를 함께 적는다", () => {
  assert.match(faqText("법인전환 시 법인세와 4대보험"), /국민연금 9\.5%\(2027\.1\.1부터 10\.0%, 사업장 본인·회사 각 5\.0% — 이 도구에는 미반영\)/);
  assert.match(html, /연금 9\.5%\(2027년 10\.0% 선택 반영\)/);
  assert.match(E.TAB_MAP["corp-conversion"].subtitle, /연금 9\.5%\(2027\.1\.1부터 10\.0% — 미반영\)/);
  for (const text of [html, engine, app]) {
    for (const m of text.matchAll(/연금 9\.5%/g)) assert.match(text.slice(m.index, m.index + 40), /10\.0%/, "9.5% 표기마다 2027년 10.0% 안내가 붙는다");
  }
});

/* ====================================================================
 * 03 비상장주식 · 자기주식 (tax-check-4)
 * ==================================================================== */

test("tax-check-4#C4: 3년 안에 증자·감자가 있었으면 계산이 달라진다고 입력 안내와 유의사항에 적는다", () => {
  assert.match(hintOf("totalShares"), /최근 3년 안에 증자·감자가 있었으면 환산주식수·순손익 조정\(상증령 §56③·⑤\)이 필요해 이 계산과 달라집니다/);
  assert.match(stock(0).cautions.join("\n"), /최근 3년 안에 증자·감자가 있었으면 각 사업연도 말 주식수를 환산주식수로 바꾸고\(상증령 §56③ · 시행규칙 §17조의3⑤\) 유상증자·유상감자 금액의 이자율 상당액을 순손익액에 더하거나 빼야 해\(상증령 §56⑤\) 이 계산과 달라집니다/);
});

test("tax-check-4#C14: 사업개시 3년 이내 법인의 할증 배제 요건은 '결손'이 아니라 기업회계기준상 영업이익 0 이하다", () => {
  const r = stock(0, { under3YearsOrLiquidating: true, companySize: "일반", isMajorShareholder: true, majorPremiumExempt: "해당없음", heldOverOneYear: true });
  const a = alertText(r);
  assert.match(a, /평가기준일 전 3년 이내에 사업을 개시했고 직전 사업연도까지 각 사업연도의 기업회계기준상 영업이익이 모두 0 이하인 경우\(§53⑧5호\)/);
  assert.ok(!a.includes("사업개시 3년 미만으로서 결손"));
  assert.ok(!engine.includes("사업개시 3년 미만으로서 결손"));
  assert.match(hintOf("majorPremiumExempt"), /사업개시 3년 이내이면서 각 사업연도의 기업회계기준상 영업이익이 모두 0 이하\(5호\)/);
});

test("tax-check-4#C24 · #C42: 자기주식 근거 조문에 2027.1.1 시행 조문(제1호의2 · 11% · 제94조제1항제3호)을 적는다", () => {
  const s = stock(0).statutes.join("\n");
  assert.match(s, /제17조제2항제1호\(소각·감자 의제배당\)·제1호의2\(자기주식 취득 의제배당 — 2027\.1\.1 이후 회사 취득분, 부칙 <제22151호> 제4조\)/);
  assert.match(s, /제3항\(Gross-up 10% — 2026\.12\.31 이전 지급분\. 2027\.1\.1 이후 지급분은 11%, 법률 제21221호 부칙 제14조\)/);
  assert.match(s, /제94조제1항제3호/);
  assert.ok(!s.includes("법률 제22151호 부칙 제14조"), "11%는 법률 제21221호다");
  // 기준일 계산은 10% 그대로: 차익 429,990,000 → 의제배당 151,488,018(statute.test.mjs 손계산과 같은 값)
  assert.equal(val(stock(0), "opt1").total, 151_488_018);
});

test("tax-check-4#C27: '처분목적 양도소득' 안은 회사가 2026.12.31까지 취득하는 경우로 한정해 보여 준다", () => {
  const r = stock(0);
  assert.equal(r.items.opt2.label, "② 처분목적 (양도소득 — 회사가 2026.12.31까지 취득한 경우)");
  const text = shownText(r);
  assert.match(text, /자기주식 세부담 \(의제배당 \/ 처분양도 — 2026\.12\.31까지 취득분\)/);
  const headers = r.view.tables.find((t) => t.title === "자기주식 3안 세부담 비교").headers.map((h) => h.label);
  assert.deepEqual(headers.slice(1), ["① 소각목적 (의제배당)", "② 처분목적 (양도소득 — 2026.12.31까지 취득분)", "③ 배우자증여 후 소각"]);
  assert.match(text, /vs 처분양도 102,277,725원입니다\(처분양도는 회사가 2026\.12\.31까지 취득한 경우만 해당\)/);
  assert.match(text, /처분목적 양도\(회사가 2026\.12\.31까지 취득한 경우\) 102,277,725원/);
  assert.ok(alertText(r).includes(STD_TREASURY), "결과 경고문에 2027.1.1 이후 취득분 안내 문장이 그대로 들어 있다");
  // 결과 화면에서 '처분양도·처분목적'이 금액과 함께 나오는 줄에는 모두 취득 시기 한정이 붙는다
  for (const line of text.split("\n")) {
    if (/처분양도 \d|처분목적 양도|② 처분목적|\/ 처분양도/.test(line)) assert.match(line, /2026\.12\.31까지/, line.slice(0, 80));
  }
  // 2027년 이후 거래는 ②안을 계산하지 않고, 차단 이유에 자기주식 의제배당 개정이 들어 있다
  const next = stock(0, { timing: "2027이후" });
  assert.equal(st(next, "opt2"), "out_of_scope");
  assert.match(shownText(next), /자기주식의 의제배당 과세/);
  // 기준일(2026년 취득) 계산값은 그대로
  assert.equal(val(r, "opt2").total, 102_277_725);
});

test("tax-check-4#C33: 비상장 대주주는 본인·특수관계인 합산 4%·10억 원(장외 거래 벤처기업 주식만 40억 원)으로 묻는다", () => {
  const label = field("unlisted-stock", "isLargeStockholder").label;
  assert.match(label, /본인·특수관계인 합산 지분 4% 이상 또는 시가총액 10억 원 이상/);
  assert.match(label, /자본시장법 시행령 §178①에 따라 거래되는 벤처기업 주식만 40억 원/);
  assert.ok(!label.includes("벤처기업 40억 원)"), "벤처기업 전체가 40억 원이라는 옛 표기는 없다");
  assert.match(stock(0).statutes.join("\n"), /제167조의8\(대주주: 본인·특수관계인 합산 4%·10억 원\)/);
});

test("tax-check-4#C38: 추징 추정액은 과소신고가산세 10%만 넣은 값이고 납부지연·부정행위 40% 가산세는 빠져 있다고 밝힌다", () => {
  const r = stock(0);
  // 국세기본법 §47의3①2호(100분의 10): 의제배당 국세 137,716,380 × 10% = 13,771,638 → 151,488,018 + 13,771,638 = 165,259,656
  assert.equal(val(r, "opt1").natTax, 137_716_380);
  assert.equal(val(r, "opt3risk"), 165_259_656);
  assert.match(shownText(r), /실질과세로 재구성되는 경우의 추정액 \(과소신고가산세 10%만 포함 · 납부지연가산세와 부정행위 시 40% 가산세 제외\)/);
  assert.match(alertText(r), /추징 추정액에는 과소신고가산세 10%만 넣었고, 납부지연가산세와 부정행위 시 40% 가산세는 들어 있지 않습니다\(국세기본법 §47조의3① · §47조의4①\)/);
});

test("tax-check-4#C39: 거래 리스크 경고문이 2027.1.1 이후 취득분은 목적과 관계없이 의제배당이라고 알린다", () => {
  const r = stock(0);
  const a = alertText(r);
  assert.match(a, /① 회사가 소각\(자본감소\)하려고 사들이는 자기주식의 대가는 의제배당이고\(소득세법 §17②1호\)/);
  assert.match(a, /취득 목적과 관계없이 주주의 차익이 의제배당으로 과세됩니다\(소득세법 제17조제2항제1호의2, 2026\.12\.22 개정\)/);
  // 배우자 증여안을 계산하지 않을 때의 제목도 취득 시기를 언급한다
  const noGift = stock(0, { spousePriorGift: true });
  assert.match(alertText(noGift), /자기주식 거래 리스크: 회사의 취득 시기·목적과 실질에 따라 과세가 달라집니다/);
  assert.ok(!engine.includes("거래 목적과 실질에 따라 과세가 달라집니다"));
});

test("tax-check-4#N1: 부동산 비율(50%·80%)은 장부가액 기준 자산총액으로, 주식 비율(80%)은 상증세법 평가 총자산으로 따로 판정한다", () => {
  // 상증령 §54①·④3호 → 소득세법 시행령 §158④(장부가액, 기획재정부 조세법령운용과-1086) / ④5호 → 상증세법 평가액(재산세제과-943)
  // 순손익 3년 모두 6억, 10만 주 → 1주당 6,000원 ÷ 10% = 60,000원 · 순자산 40억 ÷ 10만 주 = 40,000원
  const base = { netIncome1: 600_000_000, netIncome2: 600_000_000, netIncome3: 600_000_000, otherStockValue: 0 };
  // (가) 상증 평가 총자산 80억 · 장부 기준 자산총액 30억 · 부동산 16억 → 16 ÷ 30 = 53.3% ≥ 50% → 2:3 = (60,000×2 + 40,000×3) ÷ 5 = 48,000
  const a = stock(0, { ...base, totalAssetValue: 8_000_000_000, bookAssetTotal: 3_000_000_000, realEstateValue: 1_600_000_000 });
  assert.equal(st(a, "val"), "ok"); // 장부 기준 자산총액이 상증 평가 순자산(40억)보다 작아도 계산한다
  assert.equal(val(a, "val").finalPricePerShare, 48_000);
  assert.equal(val(a, "val").valuationType, "부동산과다50%↑(2:3)");
  // (나) 같은 부동산 16억이라도 장부 기준 자산총액이 80억이면 20% → 3:2 = (60,000×3 + 40,000×2) ÷ 5 = 52,000
  const b = stock(0, { ...base, totalAssetValue: 3_000_000_000 + 1_000_000_000, netAssetValue: 4_000_000_000, bookAssetTotal: 8_000_000_000, realEstateValue: 1_600_000_000 });
  assert.equal(val(b, "val").finalPricePerShare, 52_000);
  // (다) 80% 경계: 순손익 3년 모두 2억 → 20,000원. 장부 기준 25억 ÷ 30억 = 83.3% ≥ 80% → MAX(2:3 가중 32,000, 순자산 40,000) = 40,000
  const low = { netIncome1: 200_000_000, netIncome2: 200_000_000, netIncome3: 200_000_000, otherStockValue: 0 };
  const c = stock(0, { ...low, totalAssetValue: 8_000_000_000, bookAssetTotal: 3_000_000_000, realEstateValue: 2_500_000_000 });
  assert.equal(val(c, "val").finalPricePerShare, 40_000);
  assert.equal(val(c, "val").is80Rule, true);
  // (라) 같은 부동산 25억이라도 장부 기준 자산총액 80억이면 31.25% → 3:2 가중 28,000 < 순자산 80% 32,000 → 32,000
  const d = stock(0, { ...low, totalAssetValue: 8_000_000_000, bookAssetTotal: 8_000_000_000, realEstateValue: 2_500_000_000 });
  assert.equal(val(d, "val").finalPricePerShare, 32_000);
  // (마) 주식 비율은 상증 평가 총자산이 분모: 65억 ÷ 80억 = 81.25% ≥ 80% → MAX(3:2 가중 28,000, 순자산 40,000) = 40,000 (장부 자산총액과 무관)
  const e = stock(0, { ...low, totalAssetValue: 8_000_000_000, bookAssetTotal: 20_000_000_000, realEstateValue: 0, otherStockValue: 6_500_000_000 });
  assert.equal(val(e, "val").finalPricePerShare, 40_000);
  const f = stock(0, { ...low, totalAssetValue: 8_000_000_000, bookAssetTotal: 20_000_000_000, realEstateValue: 0, otherStockValue: 6_300_000_000 }); // 78.75%
  assert.equal(val(f, "val").finalPricePerShare, 32_000);
  // 새 칸은 필수이고, 각 구성액은 자기 분모를 넘을 수 없다
  assert.equal(st(stock(0, { bookAssetTotal: undefined }), "val"), "need_input");
  assert.equal(st(stock(0, { realEstateValue: 9_000_000_000 }), "val"), "need_input");
  assert.equal(st(stock(0, { otherStockValue: 9_000_000_000 }), "val"), "need_input");
  // 부동산(장부)과 주식(상증 평가)의 합이 한쪽 분모를 넘어도 기준이 달라 막지 않는다
  assert.equal(st(stock(0, { realEstateValue: 7_000_000_000, otherStockValue: 2_000_000_000 }), "val"), "ok");
  // 입력 이름·안내
  assert.equal(field("unlisted-stock", "bookAssetTotal").label, "부동산 비율 판정용 자산총액 (세무상 장부가액 기준)");
  assert.equal(field("unlisted-stock", "realEstateValue").label, "보유 부동산 등 가액 (장부가액 기준)");
  assert.equal(field("unlisted-stock", "otherStockValue").label, "보유 타법인 주식등 가액 (상증세법 평가액)");
  assert.match(hintOf("bookAssetTotal"), /부동산 비율\(50%·80%\) 분모\. 세무상 장부가액 기준이며 토지·건물은 기준시가가 더 크면 기준시가로 넣습니다/);
  assert.match(hintOf("bookAssetTotal"), /소득세법 시행령 §158④ · 기획재정부 조세법령운용과-1086/);
  assert.match(hintOf("totalAssetValue"), /상증세법 평가액 기준 총자산\. 주식 비율\(80%\) 분모입니다\(기획재정부 재산세제과-943\)/);
  assert.match(hintOf("realEstateValue"), /부동산 과다 자회사 주식 가액에 그 법인의 부동산 보유비율을 곱한 금액도 포함합니다/);
  assert.ok(!app.includes('hint: "부동산·주식 비율 분모"'), "한 분모로 두 비율을 본다는 옛 안내는 없다");
  assert.match(stock(0).cautions.join("\n"), /부동산 비율\(50%·80%\)은 세무상 장부가액 기준 자산총액과 부동산 등 가액\(토지·건물은 기준시가가 더 크면 기준시가\)으로, 주식 비율\(80%\)은 상증세법 평가액으로 판정합니다/);
  // 대표 사례는 두 분모를 같은 값으로 두어 원 미만 절사 기준 평가액과 같다: 47,999원 · 72,666원
  assert.equal(val(stock(0), "val").finalPricePerShare, 47_999);
  assert.equal(val(stock(1), "val").finalPricePerShare, 72_666);
});

test("tax-check-4#N2: 취득한 자기주식은 1년 내 소각이 원칙이고 보유·처분에는 매년 주주총회 승인 계획이 필요하다고 알린다", () => {
  const a = alertText(stock(0));
  assert.match(a, /취득한 자기주식은 취득일부터 1년 이내에 소각하는 것이 원칙입니다\(상법 §341조의4①\)/);
  assert.match(a, /법이 정한 사유\(주주 균등 처분, 임직원 보상, 우리사주, 법령상 활용, 정관에 정한 경영상 목적\)에 해당하고 자기주식보유처분계획을 매년 주주총회에서 승인받아야 하므로\(같은 조 ②·③\), 승인된 계획이 없으면 ②안의 처분 목적 전제가 성립하지 않습니다/);
  assert.match(stock(0).statutes.join("\n"), /상법 제341조·제341조의4\(자기주식 1년 내 소각 원칙 · 보유처분계획 주주총회 승인\)/);
});
