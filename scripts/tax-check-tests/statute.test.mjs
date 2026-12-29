// [분류 1] 조문 손계산 시험 — 계산 정본. 기대값은 조문과 손계산으로 정한 값이며 주석에 산식을 적는다.
import test from "node:test";
import assert from "node:assert/strict";
import { E, ev, evRaw, st, val } from "./_load.mjs";

const T = "기준일";
// 상속세만 보는 최소 입력(배우자 있음, 자녀·직계존속 0, 나머지 0)
const inh = (over) => evRaw("unlisted-stock", {
  timing: T, estateTotal: 2_005_000_000, debtsAndTaxes: 0, funeralExpense: 5_000_000, bequestToNonHeir: 0, spouseAlive: true, childrenCount: 0,
  hasPredeceasedChild: false, ascendantsCount: 0, hasOtherPersonalDed: false, spouseActualShare: 1_200_000_000, spouseDividedInTime: true,
  netFinancialAssets: 0, hasPriorGifts: false, priorGiftSpecial: false, installmentType: "일반(10년)", ...over,
});

test("과세최저한(상증세법 §55②): 증여세 과세표준 50만 원 미만이면 증여세 0", () => {
  // 15억 주택, 채무 14억 4,960만 → 순증여 5,040만 − 공제 5,000만 = 과표 40만 < 50만
  const r = ev("burdened-gift", 0, { debt: 1_449_600_000 });
  const g = val(r, "gift.burdened");
  assert.equal(g.taxBase, 400_000);
  assert.equal(g.belowFloor, true);
  assert.equal(g.finalTax, 0);
  // 과표가 정확히 50만 원이면 과세: 50만 × 10% = 5만, 신고공제 3% 1,500 → 48,500
  const at = val(ev("burdened-gift", 0, { debt: 1_449_500_000 }), "gift.burdened");
  assert.equal(at.taxBase, 500_000);
  assert.equal(at.finalTax, 48_500);
});

test("과세최저한(상증세법 §25②): 상속세 과세표준 50만 원 미만이면 상속세 0", () => {
  // 상속재산 12억 40만 − (공과금·채무 1.95억 + 장례비 500만) = 10억 40만, 배우자공제 5억 + 일괄공제 5억 → 과표 40만
  const r = inh({ estateTotal: 1_200_400_000, debtsAndTaxes: 195_000_000, funeralExpense: 5_000_000, childrenCount: 1, cohabitingApply: false, spouseActualShare: 500_000_000 });
  assert.equal(val(r, "inh.p2").taxBase, 400_000);
  assert.equal(val(r, "inh.p2").finalTax, 0);
  assert.equal(val(r, "inh.p1").finalTax, 0);
});

test("단기 보유(소득세법 §104①2·3호): 2년 미만이면 단기세율 세액과 기본세율 세액 중 큰 금액", () => {
  // 비조정 상가 10억, 채무 4억, 취득가 5억, 경비 2천만. 채무분 차익 4억 − 2억 − 800만 = 1.92억, 과표 1.895억
  // 기본세율 ×38% − 1,994만 = 52,070,000 / 1~2년 40% = 75,800,000(+지방세 83,380,000) / 1년 미만 50% = 94,750,000(104,225,000)
  const y1 = val(ev("burdened-gift", 2, { holdingYears: 1 }), "xfer.burdened");
  assert.equal(y1.taxBase, 189_500_000);
  assert.equal(y1.nationalTax, 75_800_000);
  assert.equal(y1.totalTax, 83_380_000);
  const y0 = val(ev("burdened-gift", 2, { holdingYears: 0 }), "xfer.burdened");
  assert.equal(y0.nationalTax, 94_750_000);
  assert.equal(y0.totalTax, 104_225_000);
  assert.equal(val(ev("burdened-gift", 2, { holdingYears: 2 }), "xfer.burdened").nationalTax, 52_070_000);
});

test("단기 보유 + 다주택 중과(§104⑦ 후단): 조정 2주택 1년 보유는 60% 단기세액이 더 크다", () => {
  // 과표 190,833,333. 기본+중과 58% − 1,994만 = 90,743,333.14 < 60% 114,499,999.8 → 10원 미만 버림(국고금 관리법 §47①) 114,499,990
  const x = val(ev("burdened-gift", 1, { holdingYears: 1 }), "xfer.burdened");
  assert.equal(x.taxBase, 190_833_333);
  assert.equal(x.nationalTax, 114_499_990);
  assert.equal(x.shortTermApplied, true);
});

test("1주택 비과세 거주요건은 취득 당시 조정대상지역 기준(소득세법 시행령 §154①)", () => {
  // 15억 1주택, 보유 3년·거주 0년, 채무 5억.
  // 취득 당시 비조정: 12억 초과분 20%만 과세 — 차익 256,666,667×20% = 51,333,333, 장특공 6% 3,080,000, 과표 45,753,333×15% − 126만 = 5,602,999.95 → 국세 5,602,990 + 지방소득세 560,290(각 10원 미만 버림, 국고금 관리법 §47① · 지방세기본법 §59) = 6,163,280
  // 취득 당시 조정: 거주 2년 미달로 전액 과세 — 과표 238,766,667×38% − 1,994만 = 70,791,333.46 → 국세 70,791,330 + 지방소득세 7,079,130 = 77,870,460
  const base = { holdingYears: 3, residenceYears: 0 };
  assert.equal(val(ev("burdened-gift", 0, { ...base, regulatedAtAcquisition: false }), "xfer.burdened").totalTax, 6_163_280);
  assert.equal(val(ev("burdened-gift", 0, { ...base, regulatedAtAcquisition: true }), "xfer.burdened").totalTax, 77_870_460);
});

test("가족 간 부담부증여 채무분 취득세(지방세법 §7⑪⑫): 대가 지급 증명 시 유상, 미증명 시 무상세율", () => {
  // 조정 2주택자가 자녀에게 12억 주택, 채무 4억, 시가표준 8.4억, 85㎡ 이하.
  // 증명: 4억 × (3% + 0.3%) = 13,200,000 + 순증여 8억 × 12.4% = 99,200,000 → 112,400,000 / 미증명: 12억 × 12.4% = 148,800,000
  assert.equal(val(ev("burdened-gift", 1), "acq.burdened").total, 112_400_000);
  const un = ev("burdened-gift", 1, { acqPayProven: "아니오" });
  assert.equal(val(un, "acq.burdened").total, 148_800_000);
  assert.equal(val(un, "acq.burdened").debtIsPaid, false);
  // 기타친족은 증명 칸이 없고 채무분은 유상
  const other = ev("burdened-gift", 1, { relationship: "기타친족" });
  assert.equal(val(other, "acq.burdened").total, 112_400_000);
  // 조정 2주택, 공시가격 10.5억, 15억·채무 5억: 5억 × 3.3% = 16,500,000 + 10억 × 12.4% = 124,000,000 → 140,500,000
  assert.equal(val(ev("burdened-gift", 0, { donorHomes: 2, heavyTaxExempt: false }), "acq.burdened").total, 140_500_000);
});

test("가입자 구분(국민건강보험법 §6② · 시행령 §9): 직장가입자 여부와 비친족 상시근로자 수를 분리한다", () => {
  // 영업이익 3억, 직장가입자(근로자 1명 이상 고용 — 비친족 0명이어도 친족·단기 고용 시 직장가입자, 최고 보수월액 400만):
  // 건보 3억×7.19% = 21,570,000, 장기요양 3억×0.9448% = 2,834,400, 연금 659만×9.5%×12 = 7,512,600
  const w = val(ev("corp-conversion", 0, { ceoHealthType: "직장가입자", maxEmployeeMonthlyWage: 4_000_000, nonFamilyEmployees: 0 }), "ind");
  assert.equal(w.workplace, true);
  assert.equal(w.healthProp, 0);
  assert.equal(w.healthIncome, 21_570_000);
  assert.equal(w.longTermCare, 2_834_400);
  assert.equal(w.pension, 7_512_600);
  assert.equal(w.socialTotal, 31_917_000);
  // 지역가입자: 재산분 3억 × 0.14% = 420,000
  assert.equal(val(ev("corp-conversion", 0), "ind").healthProp, 420_000);
  // 영업이익 15억: 직장 월 1.25억×7.19% = 8,987,500(상한 9,183,480 미만) → 107,850,000 / 지역 상한 4,591,740×12 = 55,100,880
  assert.equal(val(ev("corp-conversion", 0, { operatingProfit: 1_500_000_000, ceoHealthType: "직장가입자", maxEmployeeMonthlyWage: 4_000_000 }), "ind").healthIncome, 107_850_000);
  assert.equal(val(ev("corp-conversion", 0, { operatingProfit: 1_500_000_000 }), "ind").healthIncome, 55_100_880);
});

test("연두색 번호판(법인령 §50조의2④ · 법인규칙 §27조의2② · 국토부 고시 §1조의2 5호): 취득가 8,000만 원 '이상' 미부착이면 전액 손금불산입", () => {
  const at = ev("corp-conversion", 0, { carAcqPrice: 80_000_000, greenPlateAttached: false });
  assert.equal(val(at, "corp").carAllDisallowed, true);
  assert.equal(val(at, "corp").carDisallowed, 18_000_000);
  const above = ev("corp-conversion", 0, { carAcqPrice: 80_000_001, greenPlateAttached: false });
  assert.equal(val(above, "corp").carAllDisallowed, true);
  assert.equal(val(above, "corp").carDisallowed, 18_000_000);
  // 79,999,999원 이하이면 번호판 칸이 비활성 — 법인령 §50조의2⑦·⑩: 비업무사용분 300만 + 업무사용 감가(16,000,000×15/18=13,333,333) 한도초과 5,333,333 = 8,333,333
  const below = ev("corp-conversion", 0, { carAcqPrice: 79_999_999, greenPlateAttached: false });
  assert.equal(val(below, "corp").carAllDisallowed, false);
  assert.equal(val(below, "corp").carDisallowed, 8_333_333);
});

test("주식 양도세율(소득세법 §104①11호 · 시행령 §163⑤1호가목)과 최대주주 할증(상증세법 §63③)", () => {
  // 1주당 floor((53,333×3 + 40,000×2)/5) = 47,999원 → 거래가 479,990,000, 증권거래세 1,679,965(필요경비 공제), 차익 429,990,000 − 1,679,965 − 250만 = 과표 425,810,035
  assert.equal(val(ev("unlisted-stock", 0), "opt2").natTax, 91_452_509); // 대주주: 3억×20% + 초과 25%
  assert.equal(val(ev("unlisted-stock", 0, { isLargeStockholder: false }), "opt2").natTax, 42_581_004); // 중소 소액 10%
  const mid = ev("unlisted-stock", 0, { isLargeStockholder: false, companySize: "중견" });
  assert.equal(val(mid, "opt2").natTax, 85_162_007); // 중견 소액 20%
  assert.equal(val(mid, "val").premiumApplied, false); // 중견은 할증 제외
  const big = ev("unlisted-stock", 0, { isLargeStockholder: false, companySize: "일반", isMajorShareholder: true, majorPremiumExempt: "해당없음" });
  assert.equal(val(big, "val").finalPricePerShare, 57_598); // floor(47,999 × 1.2) = 57,598
  // 거래가 575,980,000, 증권거래세 2,015,930 → 과표 521,464,070 × 20% = 104,292,814
  assert.equal(val(big, "opt2").natTax, 104_292_814);
});

test("의제배당(소득세법 §17·§62, Gross-up 10%): 차익 429,990,000 → 151,488,018", () => {
  const r = ev("unlisted-stock", 0);
  assert.equal(val(r, "trade").tradeGain, 429_990_000);
  assert.equal(val(r, "opt1").total, 151_488_018);
});

test("상속인 구성(민법 §1000·§1003, 상증세법 §19·§21② · 시행령 §17①2호): 배우자+직계존속, 배우자 단독", () => {
  // 상속재산 20억 500만(장례비 500만 → 과세가액 20억, 배우자 한도 기준 A = 20억 500만), 배우자 실제 12억.
  // 직계존속 1명: 한도 20.05억×1.5/2.5 = 12.03억 ≥ 12억, 일괄 5억 → 과표 3억 → 5,000만 → 48,500,000
  assert.equal(val(inh({ ascendantsCount: 1 }), "inh.p2").finalTax, 48_500_000);
  // 직계존속 2명: 한도 20.05억×1.5/3.5 = 859,285,714 → 과표 640,714,286×30% − 6,000만 = floor(132,214,285.8) = 132,214,285 → 128,247,856
  assert.equal(val(inh({ ascendantsCount: 2 }), "inh.p2").finalTax, 128_247_856);
  // 배우자 단독(상속재산 38억 500만, 장례비 500만 → 과세가액 38억, 실제 취득 38.05억, 유증 0):
  // 1차: 기초공제 2억 + 배우자공제 상한 30억 → 과표 6억 → 산출 1.2억 → 116,400,000
  // 2차: 실제 취득재산 38.05억 − 5억 = 33.05억 → 11억 9,250만 × 97% = 1,156,725,000 → 합산 1,273,125,000
  const sole = inh({ estateTotal: 3_805_000_000 });
  assert.equal(val(sole, "inh.common").isSpouseSoleHeir, true);
  assert.equal(st(sole, "inh.p1"), "na");
  assert.equal(val(sole, "inh.p2").spouseShare, 3_805_000_000);
  assert.equal(val(sole, "inh.p2").spouseDed, 3_000_000_000);
  assert.equal(val(sole, "inh.p2").finalTax, 116_400_000);
  assert.equal(val(sole, "inh.p2").combined12, 1_273_125_000);
  assert.equal(val(sole, "inh.p3").finalTax, 116_400_000);
  assert.equal(val(sole, "inh.p3").combined12, 1_273_125_000);
});

test("상속인 아닌 자 유증(상증세법 §19①·§24 1호 · 시행령 §17①2호)", () => {
  // 대표 사례 ①(채무 1.95억 + 장례비 500만)에 유증 3억: 과세가액 38억, 배우자 한도 (33.05−3+5)억×1.5/3.5 = 1,502,142,857, §24 한도 30.5억
  // 안③: 공제 5+15.02142857+1.2+6 = 2,722,142,857, 과표 1,077,857,143 → 산출 271,142,857 − 증여세액 8,000만 = 191,142,857 × 97% = 185,408,571
  const r = ev("unlisted-stock", 0, { bequestToNonHeir: 300_000_000 });
  const c = val(r, "inh.common");
  assert.equal(c.taxableEstate, 3_800_000_000);
  assert.equal(c.spouseLegalCap, 1_502_142_857);
  assert.equal(c.sec24Cap, 3_050_000_000);
  assert.equal(val(r, "inh.p3").finalTax, 185_408_571);
});

test("증여세액공제(상증세법 §28): 증여 당시 산출세액, 과세가액 5억 이하는 공제 없음", () => {
  // 대표 사례 ①: 자녀 5억 1회 증여 → 과표 4.5억, 산출세액 4.5억×20% − 1,000만 = 8,000만
  const c = val(ev("unlisted-stock", 0), "inh.common");
  assert.deepEqual(c.gifts.map((g) => [g.taxBase, g.tax]), [[450_000_000, 80_000_000]]);
  assert.equal(val(ev("unlisted-stock", 0), "inh.p2").priorCredit, 80_000_000);
  // 배우자 없음·자녀 1명, 상속재산 3억 500만(장례비 500만, 2억 유증), 자녀 사전증여 2억(과표 1.5억·산출 2,000만):
  // 과세가액 5억, §24 한도 3억, 과표 2억 → 3,000만, 증여세액공제 없음, 신고공제 90만 → 29,100,000
  const r = inh({ spouseAlive: false, childrenCount: 1, estateTotal: 305_000_000, bequestToNonHeir: 200_000_000, cohabitingApply: false, hasPriorGifts: true, priorGifts: [{ relation: "성년자녀", amount: 200_000_000 }] });
  assert.equal(val(r, "inh.common").taxableEstate, 500_000_000);
  assert.equal(val(r, "inh.common").sec24Cap, 300_000_000);
  assert.equal(val(r, "inh.p2").calcTax, 30_000_000);
  assert.equal(val(r, "inh.p2").priorCredit, 0);
  assert.equal(val(r, "inh.p2").finalTax, 29_100_000);
  assert.equal(st(r, "inh.p1"), "na"); // 배우자가 없으면 분할안 비교 없음
});

test("사전증여 행 계산: 배우자 6억·성년 5천만·미성년 2천만·직계존속 5천만 공제, 과표 50만 미만은 세액 0", () => {
  const rows = E.calcPriorGiftRows([
    { relation: "배우자", amount: 700_000_000 }, // 과표 1억 → 1,000만
    { relation: "성년자녀", amount: 50_400_000 }, // 과표 40만 → 과세최저한 0
    { relation: "미성년자녀", amount: 120_000_000 }, // 과표 1억 → 1,000만
    { relation: "직계존속", amount: 200_000_000 }, // 과표 1.5억 → 2,000만
  ]);
  assert.deepEqual(rows.map((g) => [g.taxBase, g.tax]), [[100_000_000, 10_000_000], [400_000, 0], [100_000_000, 10_000_000], [150_000_000, 20_000_000]]);
});
