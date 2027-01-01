/**
 * 재무해결사 무료 세무 시뮬레이터 3종 계산 엔진 (순수 ES 모듈, 외부 의존성 0개)
 *
 * 구조(2026-12-20 재구성)
 *  - 입력: 칸 명세(FIELD_SPECS)가 종류·필수·활성 조건을 정한다. 비활성 칸의 값은 읽지 않는다.
 *          미입력(null) / 명시적 0 / 아니오 / 해당없음(비활성)을 구분한다. 빈칸을 0이나 기본값으로 바꾸지 않는다.
 *  - 계산: 항목마다 상태(ok / out_of_scope / need_input / na)를 둔다.
 *          선행 항목이 모두 ok일 때만 산식을 실행한다. 계산한 뒤 값을 지우는 방식은 쓰지 않는다.
 *  - 표시: 화면·복사 요약·경보·인쇄는 result.view 하나에서만 만든다. ok가 아닌 항목은 금액·비교·추천 문장이 없다.
 *  - 기준: 기준일 현재 시행 법령, 모든 거래일을 기준일로 가정한다. 그 밖의 시점은 계산하지 않는다.
 *
 * 1. burdened-gift  : 부담부증여 vs 단순증여 vs 일반양도 3세목 비교 (10년 내 양도 이월과세 비교는 계산 범위 밖)
 * 2. corp-conversion: 개인사업자 vs 법인전환 연간 세부담·4대보험·전환비용·손익분기
 * 3. unlisted-stock : 비상장주식 보충적 평가 · 자기주식 3안 · 상속세 배우자 분할 · 연부연납
 */

export const AS_OF_DATE = "2026-12-26";
export const SCHEMA_VERSION = "20270102a";
// 기준일(2026-12-26) 모드는 2027.1.1 이후 달라지는 규정을 반영하지 않고, "2027이후" 모드는 2026.12.22 공포 확정 세법 본문을 반영한다.
export const BASIS_LABEL = `기준일 ${AS_OF_DATE} 현재 시행 법령 · 모든 거래일을 기준일로 가정(2027.1.1 이후 달라지는 규정 미반영)`;
export const BASIS_LABEL_2027 =
  "2027.1.1 시행 확정 세법 기준(2026.12.22 공포 법률 반영 · 시행령 위임 항목은 법률 본문 기준 시산)";
/** 2027.1.1부터 달라지는 주요 규정 목록. 원문 확인 2026-12-26:
 *  소득세법 §17③(법률 제21221호 부칙 §14) · 국민연금법 부칙 제20903호 §4 · 법인세법 §27조의2③(2026.12.22 개정) ·
 *  소득세법 §104⑧·§17②1호의2(법률 제22151호, 2026.12.22 개정) */
export const NEXT_YEAR_CHANGES =
  "배당 Gross-up 11%(2027.1.1 이후 지급분), 국민연금 10.0%(사업장 본인·회사 각 5.0%), 업무용승용차 감가상각비 한도 700만 원(전기·수소차 1,000만 원), 조정대상지역 다주택 양도세 가산세율 인하(시행령이 정하는 주택 +5%p·3주택 이상 +10%p), 회사가 주주에게서 직접 사들이는 자기주식의 의제배당 과세";

export const STATUS_TEXT = {
  ok: "",
  out_of_scope: "계산 범위 밖 — 상담 필요",
  need_input: "입력 필요",
  na: "해당 없음",
};

const MAX_WON = 1e13; // 10조 원 (IEEE-754 정수 정밀도 안전 범위)
const MAX_SHARES = 1e11;

/** Excel ROUND(value, digits) 호환 반올림 (0에서 먼 쪽으로 반올림 + 15자리 유효숫자 보정) */
export function excelRound(value, digits = 0) {
  if (!Number.isFinite(value) || value === 0) return 0;
  const sign = value < 0 ? -1 : 1;
  const abs = Number(Math.abs(value).toPrecision(15));
  if (digits === 0) {
    const res = Math.floor(abs + 0.5);
    return res === 0 ? 0 : sign * res;
  }
  const factor = Math.pow(10, digits);
  const scaled = Math.floor(Number((abs * factor).toPrecision(15)) + 0.5);
  return scaled === 0 ? 0 : (sign * scaled) / factor;
}

/**
 * 세목별 납부세액의 끝수 처리: 10원 미만은 버린다(국고금 관리법 §47① · 지방세기본법 §59 준용).
 * 과세표준(원 미만 버림, 같은 조 ②) × 정수 분자 ÷ 정수 분모를 정수 연산으로 정확히 계산한 뒤 버리므로 부동소수 오차가 없다.
 * minus 는 분자에서 빼는 값(누진공제액 × 분모 배수 등)이다. 시뮬레이터 01(부담부증여)의 세목별 세액에만 쓴다.
 */
function truncTax10(base, numerator, denominator, minus = 0) {
  if (!Number.isFinite(base) || base <= 0) return 0;
  const n = BigInt(Math.floor(base)) * BigInt(numerator) - BigInt(minus);
  if (n <= 0n) return 0;
  return Number((n / (BigInt(denominator) * 10n)) * 10n);
}
/** 세율을 정수(1/unit 단위)로 바꾼다. 0.06 → 6(unit 100), 0.0233 → 2330(unit 100000) */
const rateInt = (rate, unit) => Math.round(Number((rate * unit).toPrecision(12)));

export function formatKrw(amount) {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return "-";
  return `${excelRound(amount, 0).toLocaleString("ko-KR")}원`;
}

export function formatSignedKrw(amount) {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return "-";
  const rounded = excelRound(amount, 0);
  return rounded > 0 ? `+${rounded.toLocaleString("ko-KR")}원` : `${rounded.toLocaleString("ko-KR")}원`;
}

export function formatPct(ratio, digits = 1) {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return "-";
  return `${(ratio * 100).toFixed(digits)}%`;
}

export function formatManwonShort(amount) {
  if (!Number.isFinite(amount)) return "-";
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs === 0) return "0원";
  if (abs >= 1e8) {
    const eok = Math.floor(abs / 1e8);
    const man = excelRound((abs % 1e8) / 1e4, 0);
    if (man === 0) return `${sign}${eok.toLocaleString("ko-KR")}억 원`;
    return `${sign}${eok.toLocaleString("ko-KR")}억 ${man.toLocaleString("ko-KR")}만 원`;
  }
  if (abs >= 1e4) return `${sign}${excelRound(abs / 1e4, 0).toLocaleString("ko-KR")}만 원`;
  return `${sign}${excelRound(abs, 0).toLocaleString("ko-KR")}원`;
}

/* ==========================================================================
 * 세율표 및 고정 상수 (법령 원문 확인분)
 * ========================================================================== */

// 소득세법 §55① (종합·양도소득세 기본세율, 8단계)
export const INCOME_TAX_BRACKETS = [
  { max: 14_000_000, rate: 0.06, deduction: 0 },
  { max: 50_000_000, rate: 0.15, deduction: 1_260_000 },
  { max: 88_000_000, rate: 0.24, deduction: 5_760_000 },
  { max: 150_000_000, rate: 0.35, deduction: 15_440_000 },
  { max: 300_000_000, rate: 0.38, deduction: 19_940_000 },
  { max: 500_000_000, rate: 0.4, deduction: 25_940_000 },
  { max: 1_000_000_000, rate: 0.42, deduction: 35_940_000 },
  { max: Infinity, rate: 0.45, deduction: 65_940_000 },
];

// 상증세법 §26·§56 (상속·증여세 누진세율, 5단계)
export const GIFT_INHERITANCE_BRACKETS = [
  { max: 100_000_000, rate: 0.1, deduction: 0 },
  { max: 500_000_000, rate: 0.2, deduction: 10_000_000 },
  { max: 1_000_000_000, rate: 0.3, deduction: 60_000_000 },
  { max: 3_000_000_000, rate: 0.4, deduction: 160_000_000 },
  { max: Infinity, rate: 0.5, deduction: 460_000_000 },
];

// 법인세법 §55① (2026.1.1 시행 +1%p 인상)
export const CORP_TAX_BRACKETS_GENERAL = [
  { max: 200_000_000, rate: 0.1, deduction: 0 },
  { max: 20_000_000_000, rate: 0.2, deduction: 20_000_000 },
  { max: 300_000_000_000, rate: 0.22, deduction: 420_000_000 },
  { max: Infinity, rate: 0.25, deduction: 9_420_000_000 },
];

// 법인세법 §55①·§60조의2①1·시행령 §42② (소규모 부동산임대법인 200억 이하 단일 20%)
export const CORP_TAX_BRACKETS_SMALL_RENTAL = [
  { max: 200_000_000, rate: 0.2, deduction: 0 },
  { max: 20_000_000_000, rate: 0.2, deduction: 0 },
  { max: 300_000_000_000, rate: 0.22, deduction: 400_000_000 },
  { max: Infinity, rate: 0.25, deduction: 9_400_000_000 },
];

export const GIFT_DEDUCTIONS = {
  배우자: 600_000_000,
  성년직계비속: 50_000_000,
  미성년직계비속: 20_000_000,
  직계존속: 50_000_000,
  기타친족: 10_000_000,
};

function giftDeductionOf(rel) {
  if (rel === "조부모→성년손자녀") return GIFT_DEDUCTIONS.성년직계비속;
  if (rel === "조부모→미성년손자녀") return GIFT_DEDUCTIONS.미성년직계비속;
  return GIFT_DEDUCTIONS[rel];
}

// 국민건강보험법 시행령 별표 4 제3호 재산등급별 점수(1억 원 공제 후 과세표준 상한 만 원 단위 → 점수, 60등급 초과 2,341점)
const REGIONAL_PROPERTY_GRADES = [
  [450, 22], [900, 44], [1350, 66], [1800, 97], [2250, 122], [2700, 146], [3150, 171], [3600, 195], [4050, 219], [4500, 244],
  [5020, 268], [5590, 294], [6220, 320], [6930, 344], [7710, 365], [8590, 386], [9570, 412], [10700, 439], [11900, 465], [13300, 490],
  [14800, 516], [16400, 535], [18300, 559], [20400, 586], [22700, 611], [25300, 637], [28100, 659], [31300, 681], [34900, 706], [38800, 731],
  [43200, 757], [48100, 785], [53600, 812], [59700, 841], [66500, 881], [74000, 921], [82400, 961], [91800, 1001], [103000, 1041], [114000, 1091],
  [127000, 1141], [142000, 1191], [158000, 1241], [176000, 1291], [196000, 1341], [218000, 1391], [242000, 1451], [270000, 1511], [300000, 1571], [330000, 1641],
  [363000, 1711], [399300, 1781], [439230, 1851], [483153, 1921], [531468, 1991], [584615, 2061], [643077, 2131], [707385, 2201], [778124, 2271],
];
const REGIONAL_PROPERTY_TOP_POINTS = 2341;

export function calcRegionalPropertyGradePoints(netAfter100mWon) {
  if (!Number.isFinite(netAfter100mWon) || netAfter100mWon <= 0) return 0;
  for (const [upperMan, pts] of REGIONAL_PROPERTY_GRADES) {
    if (netAfter100mWon <= upperMan * 10_000) return pts;
  }
  return REGIONAL_PROPERTY_TOP_POINTS;
}

export function calcRegionalPropertyGradeAnnual(netAfter100mWon) {
  const pts = calcRegionalPropertyGradePoints(netAfter100mWon);
  return Math.floor((pts * 2115 * 12) / 10);
}

export const RATES_2026 = {
  localIncomeTaxRate: 0.1,
  transferBasicDeduction: 2_500_000,
  oneHomeHighPriceThreshold: 1_200_000_000,
  reportCreditRate: 0.03,
  marriageBirthDeduction: 100_000_000,
  // 상증세법 §25②·§55②: 과세표준 50만 원 미만이면 상속세·증여세를 부과하지 않는다
  giftInheritanceTaxFloor: 500_000,
  healthRateTotal: 0.0719,
  healthRateHalf: 0.03595,
  longTermCareIncomeRate: 0.009448,
  healthMonthlyCap: 4_591_740,
  // 국민연금법 부칙 <제20903호> §4: 2026년 사업장 각 1만분의 475(지역 1천분의 95). 2027년은 각 1만분의 500(지역 1천분의 100) — 이 판은 계산하지 않는다.
  pensionRateTotal: 0.095,
  pensionRateHalf: 0.0475,
  pensionMonthlyIncomeCap: 6_590_000,
  // 간편 추정률(연액). 법정 산식은 건보령 별표 4 재산등급 점수 × 211.5원(§44②) × 12개월이며,
  // 이 추정은 과표(1억 공제 후) 1억~10억 원에서 법정 금액의 약 1/2~1/8, 1억 원 미만에서 약 1/8 이하로 낮다
  // (법정 연액: 5,000만 68만·1억 111만·3억 173만·10억 264만·30억 399만 원).
  regionalPropertyApproxRate: 0.0014,
  divSeparateThreshold: 20_000_000,
  divWithholdingRate: 0.14,
  // 소득세법 §17③: 2026.12.31 이전 지급분 100분의 10. 2027.1.1 이후 지급분은 100분의 11(법률 제21221호 부칙 §14) — 이 판은 계산하지 않는다.
  divGrossUpRate: 0.1,
  personalStdCredit: 70_000,
  carNoLogGeneral: 15_000_000,
  carNoLogSmallRental: 5_000_000,
  // 법인세법 §27조의2③·⑤(기준일 현재): 800만 원 · 소규모 임대법인 400만 원.
  // 2027.1.1 시행 개정(2026.12.22)은 700만 원(전기·수소전기자동차 1,000만 원)이며 이 판은 계산하지 않는다.
  carDeprGeneral: 8_000_000,
  carDeprSmallRental: 4_000_000,
  // 법인세법 시행령 §50조의2④ 단서 · 시행규칙 §27조의2② · 자동차 등록번호판 등의 기준에 관한 고시(국토교통부고시 제2025-676호) §1조의2 5호: 취득가액 8,000만 원 '이상'
  greenPlateThreshold: 80_000_000,
  corpAcqCommercialGeneral: 0.046,
  corpAcqCommercialRelief50: 0.027,
  regTaxRateGeneral: 0.0048,
  regTaxRateOvercrowded: 0.0144,
  regTaxMinGeneral: 135_000,
  regTaxMinOvercrowded: 405_000,
  capitalizationRate: 0.1,
  navFloorRate: 0.8,
  realEstateExcessRatio: 0.5,
  reform2026RatioThreshold: 0.8,
  majorShareholderPremium: 0.2,
  sttUnlistedRate: 0.0035,
  stockLargeRateLow: 0.2,
  stockLargeRateHigh: 0.25,
  stockSmallSmeRate: 0.1,
  stockSmallNonSmeRate: 0.2,
  spouseGiftDeduction: 600_000_000,
  lumpSumDeduction: 500_000_000,
  basicInheritanceDeduction: 200_000_000,
  childDeductionEach: 50_000_000,
  spouseInhMin: 500_000_000,
  spouseInhMax: 3_000_000_000,
  financialDedRate: 0.2,
  financialDedCap: 200_000_000,
  cohabitingDedCap: 600_000_000,
  installmentInterestRate: 0.031,
  // 상증세법 §71①(납부세액 2천만 원 초과)·§71② 단서·시행령 §68①(각 회분 분할납부 세액 1천만 원 초과)
  installmentMinTax: 20_000_000,
  installmentMinEach: 10_000_000,
  installmentYearsGeneral: 10,
  installmentYearsFamilyBiz: 20,
  underreportPenaltyRate: 0.1,
};

function calcProgressive(taxBase, brackets) {
  if (!Number.isFinite(taxBase) || taxBase <= 0) return { rate: 0, progressiveDeduction: 0, tax: 0 };
  const baseFloor = Math.floor(taxBase);
  if (baseFloor <= 0) return { rate: 0, progressiveDeduction: 0, tax: 0 };
  const baseBig = BigInt(baseFloor);
  const b = brackets.find((row) => baseFloor <= row.max) || brackets[brackets.length - 1];
  const ratePctBig = BigInt(rateInt(b.rate, 100));
  const grossBig = (baseBig * ratePctBig) / 100n;
  const dedBig = BigInt(b.deduction);
  const taxBig = grossBig > dedBig ? grossBig - dedBig : 0n;
  return { rate: b.rate, progressiveDeduction: b.deduction, tax: Number(taxBig) };
}

export function calcIncomeTax(taxBase) {
  return calcProgressive(taxBase, INCOME_TAX_BRACKETS);
}

/** 상속세·증여세 산출세액. 과세표준이 50만 원 미만이면 0(과세최저한). */
export function calcGiftInheritanceTax(taxBase) {
  if (Number.isFinite(taxBase) && taxBase > 0 && taxBase < RATES_2026.giftInheritanceTaxFloor) {
    return { rate: 0, progressiveDeduction: 0, tax: 0, belowFloor: true };
  }
  return { ...calcProgressive(taxBase, GIFT_INHERITANCE_BRACKETS), belowFloor: false };
}

export function calcCorpTax(taxBase, isSmallRentalCorp = false) {
  return calcProgressive(taxBase, isSmallRentalCorp ? CORP_TAX_BRACKETS_SMALL_RENTAL : CORP_TAX_BRACKETS_GENERAL);
}

// 소득세법 §104⑧·⑨(신설 2026.12.22, 2027.1.1 시행) · 부칙 <제22151호> §14: 이 판은 기준일 세율(+20%p·+30%p)만 계산하고 아래 문구로 알린다.
// 대상 주택은 대통령령에 위임되어 있어 판정·계산하지 않는다(2027-01-02 현재 시행령 공포 전).
// 지방세법 §103조의3⑪(신설 2026.12.31) · 부칙 <제22177호> §10: 개인지방소득세 가산세율도 국세의 10분의 1 폭으로 낮아지고(대상 주택은 지방세법 시행령에 따로 위임), 2026.5.10~12.31 양도분을 2027.1.1 이후 신고하는 경우도 같다.
export const HEAVY_TAX_2027_NOTE =
  "2027.1.1 이후 양도분(2026.5.10~12.31 양도분 중 2027.1.1 이후 예정·확정신고분 포함)은 시행령이 정하는 주택이면 가산세율이 +5%p(입주권·분양권을 합쳐 3주택 이상이면 +10%p), 2028년 양도분은 +10%p(+15%p)로 낮아집니다(소득세법 제104조제8항, 2026.12.22 개정). 개인지방소득세 가산세율도 지방세법 시행령이 정하는 주택이면 2027년 양도분(2026.5.10~12.31 양도분 중 2027.1.1 이후 예정·확정신고분 포함)은 +0.5%p(입주권·분양권을 합쳐 3주택 이상이면 +1%p), 2028년 양도분은 +1%p(+1.5%p)로 낮아집니다(지방세법 제103조의3제11항·부칙 제10조, 2026.12.31 개정). 보유 2년 미만이면 낮아진 중과세율로 계산한 세액과 단기세율(양도소득세 60%·70%, 지방소득세 6%·7%)로 계산한 세액 중 큰 금액을 내므로 세금이 줄지 않을 수 있습니다(소득세법 제104조제9항, 지방세법 제103조의3제12항). 대상 주택 범위는 시행령 확정 뒤 반영합니다.";

// 소득세법 §104①2호·3호: 보유 1년 미만 50%(주택 70%), 1년 이상 2년 미만 40%(주택 60%). years 는 만 연수.
function shortTermRateFor(years, isHousing) {
  if (years < 1) return isHousing ? 0.7 : 0.5;
  if (years < 2) return isHousing ? 0.6 : 0.4;
  return 0;
}

// 배당소득 국세(소득세법 §62 비교과세, Gross-up 10% — 2026.12.31 이전 지급분. 2027.1.1 이후 지급분은 11%, 소득세법 §17③1호의2 비과세 재원 분은 0%)
// otherBase 는 다른 종합소득금액에서 종합소득공제를 뺀 값으로, 공제가 더 크면 음수로 넘긴다(소득세법 §14② · §62 1호 가목:
// 남은 공제는 종합과세되는 2,000만 원 초과분에서 뺀다). otherTax 는 다른 종합소득만의 산출세액(§62 2호 나목).
function calcDividendNatTax(dividend, otherBase, otherTax, grossUpRate = RATES_2026.divGrossUpRate) {
  if (dividend <= 0) return 0;
  if (dividend <= RATES_2026.divSeparateThreshold) return excelRound(dividend * RATES_2026.divWithholdingRate, 0);
  const excess = dividend - RATES_2026.divSeparateThreshold;
  const grossUp = excelRound(excess * grossUpRate, 0);
  const combinedTax = calcIncomeTax(Math.max(0, otherBase + excess + grossUp)).tax;
  const compA =
    combinedTax - otherTax + excelRound(RATES_2026.divSeparateThreshold * RATES_2026.divWithholdingRate, 0) - grossUp;
  const compB = excelRound(dividend * RATES_2026.divWithholdingRate, 0);
  return Math.max(compA, compB);
}

// 소득세법 §59의4⑨2호나목 표준세액공제(연 7만 원) — 배당 외 다른 종합소득이 없는 사람. 배당에서 뺄 공제는 deduction.
// §61② · 시행령 §119조의3②: 한도(공제기준산출세액)는 §62에 따라 원천징수세율을 적용받는 배당의 산출세액을 뺀 금액이다.
// §62 2호가 적용되면 배당 전액이 원천징수세율이라 한도가 0원이고, 1호가 적용되면 2,000만 원분만 비율로 뺀다.
function dividendOnlyStdCredit(dividend, deduction, grossUpRate = RATES_2026.divGrossUpRate) {
  const R = RATES_2026;
  if (dividend <= R.divSeparateThreshold) return 0;
  const excess = dividend - R.divSeparateThreshold;
  const income = dividend + excelRound(excess * grossUpRate, 0);
  const tax1 = calcIncomeTax(Math.max(0, income - R.divSeparateThreshold - deduction)).tax + excelRound(R.divSeparateThreshold * R.divWithholdingRate, 0);
  const tax2 = excelRound(dividend * R.divWithholdingRate, 0);
  if (tax1 <= tax2) return 0;
  return Math.min(R.personalStdCredit, Math.floor(tax1 * (1 - R.divSeparateThreshold / income)));
}

/* ==========================================================================
 * 탭 메타데이터 및 대표 프리셋
 * ========================================================================== */

export const RELATED_COLUMNS = {
  burdenedGift: {
    href: "/columns/burdened-gift-vs-direct-gift/",
    title: "전세·대출 낀 아파트, 부담부증여가 무조건 유리할까? 양도·증여·취득세 3세목 비교와 함정",
    tag: "부동산 승계 실무 칼럼",
  },
  multiHomeAcq: {
    href: "/columns/multi-home-acquisition-tax-2026/",
    title: "2026 다주택 취득세 중과·제외 특례 총정리 (유상 8·12% / 무상 증여 12% 함정)",
    tag: "취득세 중과 실무 칼럼",
  },
  auditCheck: {
    href: "/audit-check/",
    title: "우리 기관·법인 회계감사·정산검증 의무 통합 자가진단기 (6개 분야)",
    tag: "무료 자가진단 도구",
  },
};

const T = "기준일";

export const TABS = [
  {
    id: "burdened-gift",
    code: "01",
    shortName: "부담부증여 · 단순증여 · 양도",
    title: "부담부증여 vs 단순증여 vs 일반양도 3세목 통합 비교",
    subtitle: "양도소득세(채무안분·12억 안분·다주택 중과·단기세율) + 증여세 + 유상/무상 취득세를 한 번에 비교합니다. 10년 내 양도 이월과세 비교와 기증여 합산은 계산하지 않고 상담으로 안내합니다.",
    lawShort: "소득세법 §88·§95·§104 · 상증세법 §47·§53·§55② · 지방세법 §7⑪⑫·§11·§13조의2",
    relatedColumns: [RELATED_COLUMNS.burdenedGift, RELATED_COLUMNS.multiHomeAcq],
    presets: [
      {
        label: "조정 1주택 (15억 · 채무 5억)",
        summary: "보유·거주 10년 · 무주택 자녀 · 1주택 12억 안분 적용",
        values: {
          timing: T, assetType: "주택", marketPrice: 1_500_000_000, acqPrice: 700_000_000, expenses: 30_000_000,
          debt: 500_000_000, relationship: "성년직계비속", holdingYears: 10, residenceYears: 10, donorHomes: 1,
          regulatedAtAcquisition: true, regulatedArea: true, assessedValue: 1_050_000_000, doneePriorHomes: 0,
          over85Sqm: false, debtAssumptionProven: true, acqPayProven: "예", hasPriorGift: false,
          priorDeductionUsed: 0, marriageBirth: "미적용",
        },
      },
      {
        label: "조정 2주택 함정 (12억 · 채무 4억)",
        summary: "양도 +20%p 중과·장특공 0% + 무상취득세 12.4% 동시 발동 · 2027년 양도분은 시행령이 정하는 주택이면 +5%p",
        values: {
          timing: T, assetType: "주택", marketPrice: 1_200_000_000, acqPrice: 600_000_000, expenses: 20_000_000,
          debt: 400_000_000, relationship: "성년직계비속", holdingYears: 8, residenceYears: 0, donorHomes: 2,
          regulatedArea: true, heavyTaxExempt: false, assessedValue: 840_000_000, doneePriorHomes: 0,
          over85Sqm: false, debtAssumptionProven: true, acqPayProven: "예", hasPriorGift: false,
          priorDeductionUsed: 0, marriageBirth: "미적용",
        },
      },
      {
        label: "비조정 상가 (10억 · 채무 4억)",
        summary: "보유 10년 장특공 20% · 유상 4.6% / 무상 4.0% 분할",
        values: {
          timing: T, assetType: "상가·토지", marketPrice: 1_000_000_000, acqPrice: 500_000_000, expenses: 20_000_000,
          debt: 400_000_000, relationship: "성년직계비속", holdingYears: 10,
          debtAssumptionProven: true, acqPayProven: "예", hasPriorGift: false,
          priorDeductionUsed: 0, marriageBirth: "미적용",
        },
      },
    ],
  },
  {
    id: "corp-conversion",
    code: "02",
    shortName: "개인 → 법인전환 손익분기",
    title: "개인사업자 법인전환 세무·4대보험·손익분기 시뮬레이터",
    subtitle: "2026 법인세(+1%p)·소규모 임대법인 단일 20%·2026 확정 건보 7.19%/연금 9.5%(2027.1.1부터 10.0% — 미반영)·취득세 50% 감면을 반영한 손익분기 분석입니다. 과밀억제권역으로 부동산을 옮기는 경우의 초기비용은 계산하지 않고 상담으로 안내합니다.",
    lawShort: "법인세법 §27조의2·§55① · 법인령 §42② · 조특법 §32 · 지특법 §57조의2④ · 건보법 §6② · 건보령 §44",
    relatedColumns: [RELATED_COLUMNS.multiHomeAcq, RELATED_COLUMNS.burdenedGift, RELATED_COLUMNS.auditCheck],
    presets: [
      {
        label: "일반 제조·서비스 (영업이익 3억 · 비과밀)",
        summary: "상가 10억 50% 감면(2.7%) · 근로자 없는 지역가입자 전제 · 손익분기 0.64년",
        values: {
          timing: T, businessType: "일반", operatingProfit: 300_000_000, ceoHealthType: "지역가입자", nonFamilyEmployees: 0,
          personalDeduction: 1_500_000, regionalPropertyBase: 300_000_000, ceoSalary: 100_000_000,
          ceoDividend: 20_000_000, controllingShareRatio: 1.0, passiveIncomeRatio: 0, carCount: "1대",
          carAcqPrice: 60_000_000, carAnnualExpense: 18_000_000, carBizInsurance: "전기간", carLogKept: false, carIncludesDepr: true,
          propertyType: "상가·토지", propertyMarketValue: 1_000_000_000, overcrowdedZone: false,
          acqReliefQualified: "충족", capital: 300_000_000, setupCosts: 15_000_000, sincereFilingSubject: false,
        },
      },
      {
        label: "부동산임대 · 과밀 (영업이익 3억 · 1인)",
        summary: "소규모 임대법인 20% 단일 + 차량 500/400 · 과밀 취득세·손익분기는 계산 범위 밖",
        values: {
          timing: T, businessType: "부동산임대업", operatingProfit: 300_000_000, ceoHealthType: "지역가입자", nonFamilyEmployees: 0,
          personalDeduction: 1_500_000, regionalPropertyBase: 500_000_000, ceoSalary: 80_000_000,
          ceoDividend: 20_000_000, controllingShareRatio: 1.0, carCount: "1대",
          carAcqPrice: 70_000_000, carAnnualExpense: 15_000_000, carBizInsurance: "전기간", carLogKept: false, carIncludesDepr: true,
          propertyType: "상가·토지", propertyMarketValue: 1_500_000_000, overcrowdedZone: true,
          capital: 500_000_000, setupCosts: 20_000_000, sincereFilingSubject: true,
        },
      },
      {
        label: "IT·컨설팅 무부동산 (영업이익 5억 · SW)",
        summary: "이전 부동산 없음 · 대도시 중과 제외 업종 · 손익분기 0.05년",
        values: {
          timing: T, businessType: "일반", operatingProfit: 500_000_000, ceoHealthType: "지역가입자", nonFamilyEmployees: 0,
          personalDeduction: 1_500_000, regionalPropertyBase: 200_000_000, ceoSalary: 150_000_000,
          ceoDividend: 20_000_000, controllingShareRatio: 1.0, passiveIncomeRatio: 0, carCount: "1대",
          carAcqPrice: 60_000_000, carAnnualExpense: 15_000_000, carBizInsurance: "전기간", carLogKept: false, carIncludesDepr: true,
          propertyType: "없음", overcrowdedZone: true, metroExemptBusiness: true,
          capital: 100_000_000, setupCosts: 5_000_000, sincereFilingSubject: true,
        },
      },
    ],
  },
  {
    id: "unlisted-stock",
    code: "03",
    shortName: "비상장주식 평가 · 이익소각 · 상속",
    title: "비상장주식 보충적 평가(2026.2.27 개정) · 이익소각 · 상속분할",
    subtitle: "부동산·주식 80%↑ 법인 2026 개정 평가, 자기주식 의제배당 vs 양도 vs 배우자증여 비교(회사가 2026.12.31까지 취득하는 경우 — 2027.1.1 이후 주주에게서 직접 사들이는 자기주식은 취득 목적과 관계없이 의제배당), 상속세 배우자 분할 및 연부연납(연 3.1%)을 산출합니다. 사전증여는 수증자별 1회 증여만 받습니다.",
    lawShort: "상증세법 §19·§21②·§23조의2·§24·§25②·§28·§63③·§71 · 상증령 §54④(2026.2.27) · 국기규칙 §19조의3",
    relatedColumns: [RELATED_COLUMNS.burdenedGift, RELATED_COLUMNS.multiHomeAcq, RELATED_COLUMNS.auditCheck],
    presets: [
      {
        label: "일반 중소제조 + 1만주 소각 + 상속 35억",
        summary: "1주당 47,999원 · 의제배당 vs 처분양도(2026.12.31까지 취득분) · 배우자+자녀2 동거주택",
        values: {
          timing: T, netIncome1: 600_000_000, netIncome2: 500_000_000, netIncome3: 400_000_000,
          totalShares: 100_000, heldShares: 50_000, netAssetValue: 4_000_000_000, totalAssetValue: 8_000_000_000, bookAssetTotal: 8_000_000_000,
          realEstateValue: 2_000_000_000, otherStockValue: 0, under3YearsOrLiquidating: false, companySize: "중소",
          tradeShares: 10_000, acqPricePerShare: 5_000, otherIncomeBase: 100_000_000, isLargeStockholder: true,
          spousePriorGift: false, estateTotal: 3_500_000_000, debtsAndTaxes: 195_000_000, funeralExpense: 5_000_000, bequestToNonHeir: 0,
          spouseAlive: true, childrenCount: 2, hasPredeceasedChild: false, hasOtherPersonalDed: false, spouseActualShare: 1_200_000_000,
          spouseDividedInTime: true, netFinancialAssets: 600_000_000, cohabitingApply: true,
          cohabitingHouseValue: 1_000_000_000, cohabitingHouseDebt: 100_000_000, cohabitingHeirConfirmed: true,
          hasPriorGifts: true, priorGifts: [{ relation: "성년자녀", amount: 500_000_000 }], priorGiftSpecial: false,
          installmentType: "일반(10년)",
        },
      },
      {
        label: "부동산 82% 보유 법인 (2026.2.27 개정 직격)",
        summary: "구법 50,000원 → 현행 72,666원/주 (+45.3%) · 1만주 소각 비교",
        values: {
          timing: T, netIncome1: 1_200_000_000, netIncome2: 1_000_000_000, netIncome3: 800_000_000,
          totalShares: 100_000, heldShares: 60_000, netAssetValue: 5_000_000_000, totalAssetValue: 10_000_000_000, bookAssetTotal: 10_000_000_000,
          realEstateValue: 8_200_000_000, otherStockValue: 0, under3YearsOrLiquidating: false, companySize: "중소",
          tradeShares: 10_000, acqPricePerShare: 5_000, otherIncomeBase: 100_000_000, isLargeStockholder: true,
          spousePriorGift: false, estateTotal: 5_000_000_000, debtsAndTaxes: 295_000_000, funeralExpense: 5_000_000, bequestToNonHeir: 0,
          spouseAlive: true, childrenCount: 2, hasPredeceasedChild: false, hasOtherPersonalDed: false, spouseActualShare: 1_800_000_000,
          spouseDividedInTime: true, netFinancialAssets: 400_000_000, cohabitingApply: false,
          hasPriorGifts: false, priorGiftSpecial: false, installmentType: "일반(10년)",
        },
      },
      {
        label: "상속인이 배우자뿐 (자녀·직계존속 없음 · 가업 20년)",
        summary: "일괄공제 5억 배제(기초 2억만) · 순재산 38.05억 단독상속(장례비 미차감 · 공제 상한 30억) · 20년 분납 회당 한도 점검",
        values: {
          timing: T, netIncome1: 800_000_000, netIncome2: 700_000_000, netIncome3: 600_000_000,
          totalShares: 100_000, heldShares: 80_000, netAssetValue: 3_000_000_000, totalAssetValue: 6_000_000_000, bookAssetTotal: 6_000_000_000,
          realEstateValue: 1_500_000_000, otherStockValue: 0, under3YearsOrLiquidating: false, companySize: "중소",
          tradeShares: 10_000, acqPricePerShare: 10_000, otherIncomeBase: 150_000_000, isLargeStockholder: true,
          spousePriorGift: false, estateTotal: 4_000_000_000, debtsAndTaxes: 195_000_000, funeralExpense: 5_000_000, bequestToNonHeir: 0,
          spouseAlive: true, childrenCount: 0, hasPredeceasedChild: false, ascendantsCount: 0, hasOtherPersonalDed: false,
          spouseDividedInTime: true, netFinancialAssets: 500_000_000,
          hasPriorGifts: false, priorGiftSpecial: false, installmentType: "가업(20년)",
          familyBizInstallmentQualified: "충족", familyBizAssetValue: 3_500_000_000,
        },
      },
    ],
  },
];

export const TAB_MAP = Object.fromEntries(TABS.map((t) => [t.id, t]));

export function parseTabParam(raw) {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(TAB_MAP, cleaned) ? cleaned : null;
}

export function normalizeTabId(raw) {
  return parseTabParam(raw) || "burdened-gift";
}

export function buildContactUrl(tabId, extra = {}) {
  const safeTab = normalizeTabId(tabId);
  const params = new URLSearchParams();
  params.set("topic", "세무 상담");
  params.set("tab", safeTab);
  params.set("utm_source", extra.utmSource || "taxcheck");
  if (extra.utmCampaign) params.set("utm_campaign", String(extra.utmCampaign).slice(0, 64));
  return `/contact/apply/?${params.toString()}`;
}

/** 프리셋 값의 깊은 복사(행 배열 포함). 화면이 값을 고쳐도 프리셋 원본이 바뀌지 않는다. */
export function clonePresetValues(tabId, presetIdx = 0) {
  return JSON.parse(JSON.stringify(TAB_MAP[normalizeTabId(tabId)].presets[presetIdx].values));
}

/* ==========================================================================
 * 입력 칸 명세 (종류 · 필수 · 활성 조건) — 화면과 엔진이 같이 쓴다
 * ========================================================================== */

const YES_NO = [
  { value: true, label: "예" },
  { value: false, label: "아니오" },
];
const yesno = (name, label, extra = {}) => ({ name, kind: "yesno", label, options: YES_NO, ...extra });
const money = (name, label, extra = {}) => ({ name, kind: "money", label, ...extra });
const int = (name, label, extra = {}) => ({ name, kind: "int", label, min: 0, max: 100, ...extra });
const decimal = (name, label, extra = {}) => ({ name, kind: "decimal", label, min: 0, max: 100_000, ...extra });
const choice = (name, label, options, extra = {}) => ({
  name,
  kind: "choice",
  label,
  options: options.map((o) => (typeof o === "string" ? { value: o, label: o } : o)),
  ...extra,
});

const TIMING_FIELD = choice("timing", "거래 시점", [
  { value: "기준일", label: `기준일(${AS_OF_DATE}) 현재 거래로 가정` },
  { value: "2026지난날짜", label: "2026년 중 이미 지난 날짜의 거래" },
  { value: "2027이후", label: "2027년 이후 거래 (2027.1.1 시행 확정 세법)" },
]);

const isGrandchildRel = (rel) => rel === "조부모→성년손자녀" || rel === "조부모→미성년손자녀";
const isImmediateFamily = (rel) =>
  rel === "배우자" || rel === "성년직계비속" || rel === "미성년직계비속" || rel === "직계존속" || isGrandchildRel(rel);
const isDescendantRel = (rel) => rel === "성년직계비속" || rel === "미성년직계비속" || isGrandchildRel(rel);
const isHouse = (v) => v.assetType === "주택";
const isPaidAcqHeavyCandidate = (v) =>
  isHouse(v) &&
  typeof v.doneePriorHomes === "number" &&
  ((v.regulatedArea === true && v.doneePriorHomes >= 1) || (v.regulatedArea === false && v.doneePriorHomes >= 2));
const isSoleSpouse = (v) =>
  v.spouseAlive === true && v.childrenCount === 0 && v.hasPredeceasedChild === false && v.ascendantsCount === 0;

export const PRIOR_GIFT_RELATIONS = [
  { value: "배우자", label: "배우자 (공제 6억)", deduction: GIFT_DEDUCTIONS.배우자 },
  { value: "성년자녀", label: "성년 자녀 (공제 5천만)", deduction: GIFT_DEDUCTIONS.성년직계비속 },
  { value: "미성년자녀", label: "증여 당시 미성년 자녀 (공제 2천만)", deduction: GIFT_DEDUCTIONS.미성년직계비속 },
  // 상증세법 §53 3호 · 민법 §1000①2호: 자녀 없을 때 공동상속인이 되는 직계존속(부모·조부모)
  { value: "직계존속", label: "상속인인 직계존속 — 부모·조부모 (공제 5천만)", deduction: GIFT_DEDUCTIONS.직계존속 },
];
export const PRIOR_GIFT_MAX_ROWS = 3;

export const FIELD_SPECS = {
  "burdened-gift": [
    TIMING_FIELD,
    choice("assetType", "자산 유형", [
      { value: "주택", label: "주택 (아파트·단독·다가구)" },
      { value: "상가·토지", label: "상가 · 토지 · 비주거용 (비사업용 토지·농지 제외)" },
    ]),
    money("marketPrice", "증여·양도 시가 (평가액)"),
    money("acqPrice", "증여자 당초 취득가액"),
    money("expenses", "증여자 필요경비 합계"),
    money("debt", "인수 채무액 (대출·전세보증금)"),
    choice("relationship", "증여자 → 수증자 관계", [
      { value: "성년직계비속", label: "성년 자녀 (5천만)" },
      { value: "미성년직계비속", label: "미성년 자녀 (2천만)" },
      { value: "조부모→성년손자녀", label: "조부모 → 성년 손자녀 (5천만 · 30% 할증)" },
      { value: "조부모→미성년손자녀", label: "조부모 → 미성년 손자녀 (2천만 · 30%/20억↑ 40% 할증)" },
      { value: "배우자", label: "배우자 (6억)" },
      { value: "직계존속", label: "직계존속 (5천만)" },
      { value: "기타친족", label: "기타친족 (1천만)" },
    ]),
    yesno("skipHeirSubstitute", "수증자의 부모(최근친 직계비속)가 사망하여 대습으로 증여받나요 (세대생략 할증 제외 · 상증세법 §57① 단서)", {
      when: (v) => isGrandchildRel(v.relationship),
    }),
    int("holdingYears", "증여자 보유기간 (만 연수, 개월은 버림)"),
    int("residenceYears", "증여자 거주기간 (만 연수)", { when: isHouse }),
    // 소득세법 §89①3호·§104⑦, 지방세법 §13조의2② 모두 개인이 아닌 1세대 기준
    int("donorHomes", "증여자 1세대 보유 주택 수 (배우자·동일세대 합산 · 이 주택 포함)", { when: isHouse, max: 99 }),
    yesno("regulatedAtAcquisition", "취득 당시 조정대상지역이었나요 (비과세 거주 2년 요건 대상)", {
      when: (v) => isHouse(v) && v.donorHomes === 1,
    }),
    yesno("saleToThirdParty2027", "③ 일반양도(매매) 비교 대상을 친족 외 제3자 매각으로 볼까요 (2027 장기거주 1주택 2,500만 공제 시산)", {
      when: (v) => v.timing === "2027이후" && isHouse(v) && v.donorHomes === 1,
      required: false,
    }),
    {
      name: "ownershipShareRatio2027",
      kind: "ratio",
      label: "공동명의 시 증여자 지분율 (단독명의 100% · 소득세법 §103④ 장기거주 2,500만 공제 지분 안분)",
      when: (v) => v.timing === "2027이후" && isHouse(v) && v.donorHomes === 1 && v.saleToThirdParty2027 === true,
      required: false,
    },
    yesno("regulatedArea", "지금 조정대상지역인가요", { when: isHouse }),
    // 소득세법 시행령 §167조의10①(2주택)·§167조의3①(3주택 이상) 각 호. 해당 여부는 사용자가 고르고 엔진은 판정하지 않는다.
    yesno("heavyTaxExempt", "다주택 양도세 중과 제외 주택 해당 (장기임대·상속 5년 내·일시적 2주택 등)", {
      when: (v) => isHouse(v) && v.regulatedArea === true && v.donorHomes >= 2,
    }),
    money("assessedValue", "시가표준액 (공시가격)", { when: (v) => isHouse(v) && v.regulatedArea === true }),
    // 지방세법 §13조의2① · 시행령 §28조의3: 수증자 1세대 기준(이 주택 제외)
    int("doneePriorHomes", "수증자 1세대의 취득 전 보유 주택 수 (이 주택 제외 · 배우자·동일세대 합산)", { when: isHouse, max: 99 }),
    // 지방세법 §13조의2①2호 · 시행령 §28조의2·§28조의5: 일시적 2주택 및 중과 제외 특례 확인
    choice(
      "acqPaidHeavyExempt",
      "수증자 유상취득세 중과 제외 특례 해당 여부 (일시적 2주택 · 저가주택 등)",
      [
        { value: "해당없음", label: "해당 없음 (다주택 중과 8·12% 적용)" },
        { value: "일시적2주택", label: "일시적 2주택 해당 (기한 내 종전주택 처분 → 일반세율 1~3%)" },
        { value: "기타제외", label: "그 밖의 중과 제외 특례 해당 또는 불확실 (시가표준액 1억·2억 이하·농어촌·소형 비아파트 등)" },
      ],
      { when: isPaidAcqHeavyCandidate }
    ),
    yesno("over85Sqm", "전용면적 85㎡ 초과", { when: isHouse }),
    yesno("debtAssumptionProven", "채무 인수를 객관적 자료로 증명할 수 있나요", {
      when: (v) => v.debt > 0 && isImmediateFamily(v.relationship),
    }),
    choice(
      "acqPayProven",
      "수증자가 자기 소득·재산으로 채무를 갚는 것을 증명할 수 있나요 (취득세)",
      [
        { value: "예", label: "예 (전부 증명)" },
        { value: "아니오", label: "아니오" },
        { value: "일부", label: "일부만 증명" },
      ],
      { when: (v) => v.debt > 0 && isImmediateFamily(v.relationship) && v.debtAssumptionProven === true }
    ),
    yesno("hasPriorGift", "10년 안에 같은 증여자(직계존속이면 그 배우자 포함)에게서 받은 증여가 있나요"),
    // 상증세법 §53: 동일 증여자 합산(§47②)과 별개로 같은 친족 그룹(조부모·다른 자녀·다른 친족 등) 10년 공제 한도 차감
    money("priorDeductionUsed", "10년 내 같은 친족 그룹에서 이미 사용한 증여재산공제액 (없으면 0)", {
      when: (v) => v.hasPriorGift === false,
    }),
    choice(
      "marriageBirth",
      "혼인·출산 증여재산공제 1억 원 (상증세법 §53조의2)",
      [
        { value: "미적용", label: "적용 안 함" },
        { value: "전액적용", label: "적용 (요건 충족·처음 사용)" },
        { value: "일부사용", label: "이미 일부 썼거나 요건 불확실" },
      ],
      { when: (v) => isDescendantRel(v.relationship) }
    ),
  ],
  "corp-conversion": [
    TIMING_FIELD,
    choice("businessType", "업종 구분", [
      { value: "일반", label: "일반 (제조·도소매·서비스·IT 등)" },
      { value: "부동산임대업", label: "부동산임대업" },
    ]),
    money("operatingProfit", "연간 영업이익 (대표 급여 차감 전)"),
    // 국민건강보험법 §6② · 시행령 §9 1·4호: 비상근 근로자·월 60시간 미만 단시간근로자만 고용한 사업주는 지역가입자
    choice("ceoHealthType", "현재 개인사업자 대표의 건강보험 가입 유형", [
      { value: "지역가입자", label: "지역가입자 (상근·월 60시간 이상 근로자 없음 — 비상근·60시간 미만만 고용 포함)" },
      { value: "직장가입자", label: "직장가입자 (상근·월 60시간 이상 근로자 1명 이상 고용 — 친족·단기 포함)" },
      { value: "기타", label: "다른 직장 겸업 · 피부양자 등 기타" },
    ]),
    // 국민건강보험법 시행령 §38③1호: 직장가입 개인사업장 대표 보수월액 하한 = 사업장 최고 보수월액 근로자의 보수월액
    money("maxEmployeeMonthlyWage", "사업장 근로자 중 최고 보수월액 (월 급여, 건보령 §38③1호)", {
      when: (v) => v.ceoHealthType === "직장가입자",
    }),
    money("personalDeduction", "개인 종합소득 인적공제 등"),
    money("regionalPropertyBase", "[추정] 지역건보 재산과표 (1억 공제 후)", { when: (v) => v.ceoHealthType === "지역가입자" }),
    yesno("regionalPropertyExactGrade", "지역건보 재산보험료를 법정 60등급표(건보령 별표 4 · 점수당 211.5원)로 정밀 계산할까요", {
      when: (v) => v.ceoHealthType === "지역가입자",
      required: false,
    }),
    money("ceoSalary", "법인전환 시 대표자 연 급여"),
    money("ceoDividend", "법인전환 시 대표자 연 배당금"),
    // 법인세법 시행령 §42②3호·④·⑤ · 조특령 §26조의4③: 매월 말 상시근로자 수 평균(소수 허용, 0.01 미만 버림; 연속 갱신 총 1년↑ 포함)
    decimal("nonFamilyEmployees", "법인전환 후 비친족 월평균 상시근로자 수 (소규모 임대법인 판정용)", { max: 100_000 }),
    { name: "controllingShareRatio", kind: "ratio", label: "지배주주 등 지분율 합계" },
    { name: "passiveIncomeRatio", kind: "ratio", label: "임대·이자·배당 매출 비중", when: (v) => v.businessType === "일반" },
    choice("carCount", "업무용승용차 대수", ["없음", "1대", "2대 이상"]),
    money("carAcqPrice", "업무용승용차 취득가액", { when: (v) => v.carCount === "1대" }),
    money("carAnnualExpense", "업무용승용차 연간 유지비 (감가 포함)", { when: (v) => v.carCount === "1대" }),
    // 법인세법 시행령 §50조의2④·⑨: 전 기간 가입 / 일부 기간 가입(일수 안분 → 상담) / 전 기간 미가입(전액 불산입)
    choice(
      "carBizInsurance",
      "업무전용자동차보험 가입 여부 (법인령 §50조의2④·⑨)",
      [
        { value: "전기간", label: "예 — 사업연도 전체 기간 가입" },
        { value: "일부기간", label: "일부 기간만 가입 (중도 가입 · 공백 있음 → 일수 안분 필요)" },
        { value: "미가입", label: "아니오 — 전 기간 미가입 (전액 손금불산입)" },
      ],
      { when: (v) => v.carCount === "1대" }
    ),
    yesno("carLogKept", "차량 운행기록부를 작성하나요", { when: (v) => v.carCount === "1대" }),
    // 법인세법 시행령 §50조의2④·⑤: 운행기록부 작성 시 실제 업무사용비율(사적 사용분 불산입)
    { name: "carBizUseRatio", kind: "ratio", label: "운행기록부상 업무사용비율 (총 주행거리 중 업무용)", when: (v) => v.carCount === "1대" && v.carBizInsurance === "전기간" && v.carLogKept === true },
    yesno("carIncludesDepr", "감가상각비(5년 정액) 한도 초과분도 점검할까요", { when: (v) => v.carCount === "1대" }),
    choice(
      "carDeprRegime2027",
      "업무용승용차 취득·임차 시기 및 차종 (법인세법 §27조의2③~⑤ · 부칙 §7)",
      [
        { value: "2026이전_800", label: "2026.12.31 이전 취득·임차분 (종전 한도 연 800만 / 소규모임대 400만)" },
        { value: "2027이후_일반700", label: "2027.1.1 이후 취득·임차 일반차량 (연 700만 / 소규모임대 400만)" },
        { value: "2027이후_전기수소1000", label: "2027.1.1 이후 취득·임차 전기·수소차 (연 1,000만 / 소규모임대 400만)" },
      ],
      { when: (v) => v.timing === "2027이후" && v.carCount === "1대" && v.carIncludesDepr === true, required: false }
    ),
    yesno("greenPlateAttached", "연두색 번호판을 부착하나요 (취득가 8,000만 원 이상)", {
      when: (v) => v.carCount === "1대" && typeof v.carAcqPrice === "number" && v.carAcqPrice >= RATES_2026.greenPlateThreshold,
    }),
    choice("propertyType", "법인으로 옮기는 부동산", [
      { value: "없음", label: "없음" },
      { value: "상가·토지", label: "상가·토지 1건" },
      { value: "주택", label: "주택" },
      { value: "여러건", label: "여러 건 · 유형 혼재" },
    ]),
    money("propertyMarketValue", "이전 부동산 시가 (취득세 과세표준)", { when: (v) => v.propertyType === "상가·토지" }),
    yesno("overcrowdedZone", "수도권 과밀억제권역(대도시)인가요"),
    yesno("metroExemptBusiness", "대도시 중과 제외 업종인가요 (지방세법 시행령 §26① 각 호)", {
      when: (v) => v.overcrowdedZone === true && v.propertyType === "없음" && v.businessType === "일반",
    }),
    // 지방세특례제한법 §57조의2④ · 조세특례제한법 §32: 부동산 임대·공급업 및 소비성서비스업 제외, 순자산가액 이상 출자 요건 확인
    choice(
      "acqReliefQualified",
      "취득세 50% 감면 요건을 모두 충족하나요 (조특법 §32 · 지특법 §57조의2④)",
      [
        { value: "충족", label: "예 — 현물출자·포괄양수도 요건 충족 (순자산↑ 출자 · 부동산 공급업·소비성서비스업 아님) → 2.7%" },
        { value: "미충족", label: "아니오 — 부동산 공급업·소비성서비스업이거나 조특법 §32 요건 미충족 → 일반 4.6%" },
        { value: "불확실", label: "모름 · 요건 확인 필요" },
      ],
      { when: (v) => v.propertyType === "상가·토지" && v.overcrowdedZone === false && v.businessType === "일반" }
    ),
    money("capital", "신설 법인 납입 자본금"),
    money("setupCosts", "설립·감정평가·법무·회계 비용"),
    yesno("sincereFilingSubject", "전환 전 성실신고확인대상자인가요 (안내용, 세액과 무관)", { required: false }),
  ],
  "unlisted-stock": [
    TIMING_FIELD,
    // 상증세법 시행령 §54④ 1·2·6호: 청산·사업개시 3년 미만·휴폐업·정관상 잔여 존속기한 3년 이내 법인(순손익 칸 활성 조건보다 먼저 읽어야 함)
    yesno("under3YearsOrLiquidating", "사업개시 3년 미만 · 청산 진행 · 휴폐업 · 정관상 잔여 존속기한 3년 이내 법인인가요"),
    yesno("isRemaining3YrCharter", "위 단독평가 사유가 정관상 잔여 존속기한 3년 이내(상증령 §54④6호)인가요 (영업권 합산 가능)", {
      when: (v) => v.under3YearsOrLiquidating === true,
      required: false,
    }),
    yesno("includeGoodwill", "순자산가액에 영업권 평가액(상증령 §55③·§59②)을 자동 계산해 합산할까요", { required: false }),
    money("equityForGoodwill", "영업권 산정용 자기자본 (자본총계, 자본잠식은 음수)", {
      allowNegative: true,
      when: (v) => v.includeGoodwill === true,
    }),
    yesno("has3YrTaxDeficitForGoodwill", "직전 3년 계속 법인세법상 결손법인인가요 (영업권 합산 제외 · 상증령 §55③3호)", {
      when: (v) => v.includeGoodwill === true,
      required: false,
    }),
    // 순자산 100% 단독평가 법인은 과거 3년 순손익액이 없거나 사용하지 않으므로 비활성(단, §54④6호 잔여 존속기한 3년 이내 법인이 영업권을 계산할 때는 활성)
    money("netIncome1", "직전 1차연도(N-1) 순손익액", {
      allowNegative: true,
      when: (v) => v.under3YearsOrLiquidating !== true || (v.isRemaining3YrCharter === true && v.includeGoodwill === true),
    }),
    money("netIncome2", "직전 2차연도(N-2) 순손익액", {
      allowNegative: true,
      when: (v) => v.under3YearsOrLiquidating !== true || (v.isRemaining3YrCharter === true && v.includeGoodwill === true),
    }),
    money("netIncome3", "직전 3차연도(N-3) 순손익액", {
      allowNegative: true,
      when: (v) => v.under3YearsOrLiquidating !== true || (v.isRemaining3YrCharter === true && v.includeGoodwill === true),
    }),
    int("totalShares", "발행주식총수", { min: 1, max: MAX_SHARES }),
    yesno("hasTreasuryShares", "법인이 보유 중인 자기주식이 있나요", { required: false }),
    int("treasuryShares", "법인 보유 자기주식 수", {
      min: 1,
      max: MAX_SHARES,
      when: (v) => v.hasTreasuryShares === true,
    }),
    choice(
      "treasuryHoldingPurpose",
      "자기주식 보유 목적 (상증령 §54②·§55①)",
      [
        { value: "소각목적", label: "소각·감자 목적 (발행주식총수에서 차감)" },
        { value: "처분목적", label: "처분 목적 일시 보유 (발행주식총수 포함 · 자기주식 자산 가산 연립산식)" },
      ],
      { when: (v) => v.hasTreasuryShares === true }
    ),
    int("heldShares", "평가대상 보유주식수", { max: MAX_SHARES }),
    money("netAssetValue", "법인 순자산가액 (시가 평가차액 반영)", { allowNegative: true }),
    // 상증세법 시행령 §54①·④3호·5호: 부동산 비율(50%·80%)의 자산총액·부동산등 가액은 소득세법 시행령 §158④의 장부가액 기준
    // (기획재정부 조세법령운용과-1086, 2022.9.30), 주식 비율(80%)의 자산총액·주식등 가액은 상증세법 평가액 기준(재산세제과-943, 2020.10.27)
    money("totalAssetValue", "법인 총자산가액 (상증세법 평가기준)"),
    money("bookAssetTotal", "부동산 비율 판정용 자산총액 (세무상 장부가액 기준)"),
    money("realEstateValue", "보유 부동산 등 가액 (장부가액 기준)"),
    money("otherStockValue", "보유 타법인 주식등 가액 (상증세법 평가액)"),
    choice("companySize", "기업 규모", [
      { value: "중소", label: "중소기업" },
      { value: "중견", label: "중견기업 (직전 3년 평균 매출 5천억 원 미만)" },
      { value: "일반", label: "그 밖의 기업" },
    ]),
    yesno("isMajorShareholder", "최대주주 및 특수관계인 보유 주식인가요 (20% 할증)", {
      when: (v) => v.companySize === "일반",
    }),
    // 상증세법 시행령 §53⑧ 1·5·6호 등: 3년 계속 법인세법상 결손, 신고기한 내 청산 확정 등 최대주주 할증 배제
    choice(
      "majorPremiumExempt",
      "최대주주 20% 할증 배제 사유에 해당하나요 (상증령 §53⑧ — 3년 계속 세법상 결손 · 신고기한 내 청산 확정 등)",
      [
        { value: "해당없음", label: "해당 없음 (20% 할증 적용)" },
        { value: "배제해당", label: "할증 배제 해당 (3년 계속 법인세법상 결손 · 신고기한 내 청산 확정 등 → 할증 없음)" },
        { value: "불확실", label: "모름 · 법인세법상 결손금/청산 확정 여부 확인 필요" },
      ],
      { when: (v) => v.companySize === "일반" && v.isMajorShareholder === true }
    ),
    int("tradeShares", "거래(소각·양도·증여) 대상 주식수 (없으면 0)", { max: MAX_SHARES }),
    money("acqPricePerShare", "1주당 당초 취득가액", { when: (v) => v.tradeShares > 0 }),
    money("otherIncomeBase", "주주의 타 종합소득 과세표준", { when: (v) => v.tradeShares > 0 }),
    // 소득세법 시행령 §167조의8①2호: 직전 사업연도 종료일 현재 주주 1인과 기타주주 합계. 40억 원은 자본시장법 시행령 §178①에 따라 거래되는 벤처기업 주식만.
    yesno("isLargeStockholder", "비상장 대주주인가요 (직전 사업연도 종료일 현재 본인·특수관계인 합산 지분 4% 이상 또는 시가총액 10억 원 이상 — 자본시장법 시행령 §178①에 따라 거래되는 벤처기업 주식만 40억 원)", {
      when: (v) => v.tradeShares > 0,
    }),
    yesno("heldOverOneYear", "이 주식을 1년 이상 보유했나요", {
      when: (v) => v.tradeShares > 0 && v.isLargeStockholder === true && (v.companySize === "중견" || v.companySize === "일반"),
    }),
    yesno("spousePriorGift", "10년 안에 배우자에게 증여한 재산이 있나요", { when: (v) => v.tradeShares > 0 }),
    yesno(
      "untaxedSourceNonCancel2027",
      "소각·감자 외 사유의 자기주식 의제배당 중 법인세 비과세 재원(감액배당 등) 분인가요 (Gross-up 11% 제외 · 소득세법 §17③1호의2)",
      { when: (v) => v.timing === "2027이후" && v.tradeShares > 0, required: false }
    ),
    money("estateTotal", "상속재산 총액 (부동산·주식·금융, 유증 재산 포함)"),
    // 상증세법 §14 · 시행령 §9②·§17①2호: 공과금·채무와 장례비용 분리(배우자 법정상속분 한도에서 장례비 미차감, 장례비 최저 500만)
    money("debtsAndTaxes", "공과금 · 채무 합계 (장례비 제외 · 동거주택 담보채무 포함)"),
    money("funeralExpense", "장례비용 공제액 (최소 500만 · 최대 1,500만 원, 상증령 §9②)"),
    money("bequestToNonHeir", "상속인이 아닌 사람에게 유증·사인증여한 재산"),
    yesno("spouseAlive", "배우자가 살아 있나요"),
    int("childrenCount", "자녀 수 (상속을 포기한 자녀 포함)", { max: 50 }),
    yesno("hasPredeceasedChild", "먼저 사망했거나 상속결격인 자녀가 있나요 (대습상속)"),
    int("ascendantsCount", "상속인이 되는 직계존속 수 (촌수가 가장 가까운 분만)", {
      max: 8,
      when: (v) => v.childrenCount === 0 && v.hasPredeceasedChild === false,
    }),
    // 상증세법 §20① · §21①②: 미성년자·65세 이상(배우자 제외)·장애인 추가 인적공제 반영
    yesno("hasOtherPersonalDed", "상속인·동거가족 중 미성년자·65세 이상(배우자 제외)·장애인이 있나요 (상증세법 §20①)"),
    money("otherPersonalDedAmount", "미성년자·연로자·장애인 추가 인적공제 합계액 (자녀 기본공제 5천만/명 제외)", {
      when: (v) => v.hasOtherPersonalDed === true,
    }),
    // 배우자 단독상속이면 공동상속인이 없어 순재산(유증 제외) 전액이 배우자 몫이므로 분할액 칸을 숨긴다
    money("spouseActualShare", "배우자 실제 분할상속액", { when: (v) => v.spouseAlive === true && !isSoleSpouse(v) }),
    yesno("spouseDividedInTime", "배우자 분할기한 안에 등기·신고를 마치나요", { when: (v) => v.spouseAlive === true }),
    // 상증세법 §22②: 최대주주·최대출자자 보유주식 제외 명시
    money("netFinancialAssets", "순금융재산가액 (금융자산 − 금융채무 · 최대주주 보유주식 제외)"),
    // 상증세법 §23조의2①1·3호: 미성년 동거기간 제외 10년 이상, 무주택 또는 피상속인과 공동 1세대 1주택 직계비속
    yesno("cohabitingApply", "동거주택 상속공제를 적용하나요 (미성년 기간 제외 10년 이상 1세대 1주택 동거 · 무주택 또는 공동소유 직계비속)", {
      when: (v) => v.childrenCount >= 1,
    }),
    money("cohabitingHouseValue", "동거 상속주택가액 (공동소유 시 피상속인 지분가액만 입력)", { when: (v) => v.cohabitingApply === true }),
    money("cohabitingHouseDebt", "동거주택 담보채무 (공동소유 시 피상속인 부담분만 입력)", { when: (v) => v.cohabitingApply === true }),
    yesno("cohabitingHeirConfirmed", "그 주택을 요건을 갖춘 직계비속(무주택자 또는 피상속인과 공동 1세대 1주택 보유자, 미성년 제외 10년 동거)이 상속받나요", {
      when: (v) => v.cohabitingApply === true,
    }),
    yesno("hasPriorGifts", "10년 안에 상속인(배우자·자녀·상속인인 직계존속)에게 증여한 재산이 있나요"),
    { name: "priorGifts", kind: "rows", label: "사전증여 (수증자별 1회 증여)", when: (v) => v.hasPriorGifts === true },
    yesno(
      "priorGiftSpecial",
      "다음 중 하나라도 해당하나요: 같은 사람이 10년 안에 두 번 이상 받음 · 다른 증여로 증여재산공제를 이미 씀 · 손자녀 등 세대를 건너뛴 증여 · 창업자금·가업승계·혼인출산 등 특례 증여 · 수증자 4명 이상 · 상속인이 아닌 사람에게 5년 안에 증여"
    ),
    choice("installmentType", "연부연납 기간 구분", ["일반(10년)", "가업(20년)"]),
    // 상증세법 §71②1호가목 · 시행령 §68②~④: 가업상속공제(§18조의2) 적용과 단순 연부연납 요건 미확인을 분리한다
    choice(
      "familyBizInstallmentQualified",
      "가업상속공제 적용 및 20년 연부연납 요건 (상증세법 §18조의2 · 시행령 §68③)",
      [
        { value: "충족", label: "가업상속공제 없이 중소·중견 20년 연부연납 요건 충족" },
        { value: "요건미확인", label: "가업상속공제 미적용 · 20년 연부연납 요건 미충족 또는 확인 필요" },
        { value: "가업상속공제적용", label: "가업상속공제(§18조의2)를 함께 적용 예정 (상속세·연부연납 별도 산정)" },
      ],
      { when: (v) => v.installmentType === "가업(20년)" }
    ),
    money("familyBizAssetValue", "가업 20년 연부연납 적격 기업상속재산가액 (사업무관자산 제외, 상증령 §68④)", {
      when: (v) => v.installmentType === "가업(20년)" && v.familyBizInstallmentQualified === "충족",
    }),
  ],
};

const LABELS = Object.fromEntries(
  Object.entries(FIELD_SPECS).map(([tab, specs]) => [tab, Object.fromEntries(specs.map((s) => [s.name, s.label]))])
);

function parseNumber(raw, spec) {
  if (raw === null || raw === undefined || raw === "") return { missing: true };
  let n;
  if (typeof raw === "string") {
    const cleaned = raw.replace(/[,\s_]/g, "");
    if (cleaned === "") return { missing: true };
    n = Number(cleaned);
  } else if (typeof raw === "number") {
    n = raw;
  } else {
    return { error: `${spec.label}에는 숫자만 입력해 주세요.` };
  }
  if (!Number.isFinite(n)) return { error: `${spec.label}에 올바른 숫자를 입력해 주세요.` };
  let min = 0;
  let max = MAX_WON;
  if (spec.kind === "money") min = spec.allowNegative ? -MAX_WON : 0;
  if (spec.kind === "int" || spec.kind === "decimal") {
    min = spec.min ?? 0;
    max = spec.max ?? 100;
  }
  if (spec.kind === "ratio") max = 1;
  if (n < min) {
    return { error: `${spec.label}은(는) ${min === 0 ? "0" : min.toLocaleString("ko-KR")} 이상으로 입력해 주세요.` };
  }
  if (n > max) return { error: `${spec.label}은(는) ${max.toLocaleString("ko-KR")} 이하로 입력해 주세요.` };
  if (spec.kind === "int" && !Number.isInteger(n)) return { error: `${spec.label}은(는) 정수로 입력해 주세요.` };
  return { value: n };
}

function parseField(spec, raw) {
  if (spec.kind === "yesno") {
    if (raw === true || raw === "예") return { value: true };
    if (raw === false || raw === "아니오") return { value: false };
    return { missing: true };
  }
  if (spec.kind === "choice") {
    return spec.options.some((o) => o.value === raw) ? { value: raw } : { missing: true };
  }
  if (spec.kind === "rows") {
    if (!Array.isArray(raw) || raw.length === 0) return { missing: true };
    const rows = [];
    for (const r of raw) {
      const rel = r && PRIOR_GIFT_RELATIONS.find((o) => o.value === r.relation);
      const amt = parseNumber(r ? r.amount : null, { kind: "money", label: "사전증여 가액" });
      if (amt.error) return { error: amt.error };
      if (!rel || amt.missing) return { missing: true };
      rows.push({ relation: rel.value, amount: amt.value });
    }
    return { value: rows };
  }
  return parseNumber(raw, spec);
}

function readInputs(tabId, raw) {
  const v = {};
  const missing = new Set();
  const errors = [];
  const active = [];
  const src = raw && typeof raw === "object" ? raw : {};
  for (const spec of FIELD_SPECS[tabId]) {
    if (spec.when && !spec.when(v)) {
      v[spec.name] = undefined; // 해당없음: 화면에 없는 칸의 값은 읽지 않는다
      continue;
    }
    active.push(spec.name);
    const r = parseField(spec, src[spec.name]);
    if (r.error) {
      errors.push(r.error);
      v[spec.name] = null;
    } else if (r.missing) {
      v[spec.name] = null;
      if (spec.required !== false) missing.add(spec.name);
    } else {
      v[spec.name] = r.value;
    }
  }
  return { v, missing, errors, active };
}

/** 지금 입력값에서 화면에 보여야 하는(계산에 쓰이는) 칸 이름 목록 */
export function activeFieldNames(tabId, raw) {
  return readInputs(normalizeTabId(tabId), raw).active;
}

/* ==========================================================================
 * 항목 실행기: 선행 항목이 모두 ok일 때만 산식을 실행한다
 * ========================================================================== */

const RANK = { need_input: 3, out_of_scope: 2, na: 1 };
const needInput = (reason) => ({ status: "need_input", reason });
const outOfScope = (reason) => ({ status: "out_of_scope", reason });
const notApplicable = (reason) => ({ status: "na", reason });

function createRun(tabId, missing) {
  const items = {};
  const order = [];
  const labels = LABELS[tabId];
  function put(id, label, obj) {
    items[id] = { id, label, reason: "", ...obj };
    order.push(id);
    return items[id];
  }
  /** 필수 칸이 비었으면 need_input 판정을 돌려준다 */
  function req(names) {
    const lack = names.filter((n) => missing.has(n));
    return lack.length ? needInput(`입력 필요: ${lack.map((n) => labels[n]).join(", ")}`) : null;
  }
  function inherit(deps, naOk) {
    let worst = null;
    for (const d of deps) {
      const it = items[d];
      if (!it) throw new Error(`정의되지 않은 선행 항목: ${d}`);
      if (it.status === "ok") continue;
      if (it.status === "na" && naOk.includes(d)) continue;
      if (!worst || RANK[it.status] > RANK[worst.status]) worst = it;
    }
    return worst;
  }
  /** 판정 항목: fn 이 need_input/out_of_scope/na 를 돌려주면 그 상태, 아니면 ok */
  function gate(id, label, deps, fn) {
    const worst = inherit(deps, []);
    if (worst) return put(id, label, { status: worst.status, reason: worst.reason, cause: worst.cause || worst.id });
    const r = fn();
    if (r && r.status && r.status !== "ok") return put(id, label, { status: r.status, reason: r.reason || "" });
    return put(id, label, { status: "ok", value: true });
  }
  /** 계산 항목: 선행이 모두 ok 일 때만 fn 을 부른다(naOk 로 지정한 선행은 na 여도 건너뛴다) */
  function calc(id, label, deps, fn, { naOk = [] } = {}) {
    const worst = inherit(deps, naOk);
    if (worst) return put(id, label, { status: worst.status, reason: worst.reason, cause: worst.cause || worst.id });
    const get = (d) => (items[d].status === "ok" ? items[d].value : undefined);
    const r = fn(get);
    if (r && typeof r === "object" && r.status && r.status !== "ok" && RANK[r.status]) {
      return put(id, label, { status: r.status, reason: r.reason || "" });
    }
    return put(id, label, { status: "ok", value: r });
  }
  return { items, order, req, gate, calc };
}

function timingCheck(run, v) {
  const m = run.req(["timing"]);
  if (m) return m;
  if (v.timing !== "기준일" && v.timing !== "2027이후") {
    return outOfScope("2026년 중 이미 지난 날짜의 거래는 그 날짜에 시행되던 규정(2026.2.27 평가 개정, 2026.5.9 중과 유예 종료 전후)을 가려야 해 계산하지 않습니다.");
  }
  return null;
}

/* 표시 도구: ok 가 아닌 항목은 금액 대신 상태 문구만 낸다 */
function viewTools(items) {
  const ok = (...ids) => ids.every((id) => items[id] && items[id].status === "ok");
  const val = (id) => items[id].value;
  const txt = (id, fmt) => (ok(id) ? fmt(val(id)) : STATUS_TEXT[items[id].status]);
  const krw = (id, pick = (x) => x) => txt(id, (x) => formatKrw(pick(x)));
  const note = (ids, fn) => (ok(...ids) ? fn(...ids.map(val)) : "");
  const blocked = (ids) => {
    const out = [];
    const seen = new Set();
    for (const id of ids) {
      const it = items[id];
      if (!it || it.status === "ok") continue;
      const key = `${it.status}|${it.reason}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ id, label: it.label, status: it.status, statusText: STATUS_TEXT[it.status], reason: it.reason });
    }
    return out;
  };
  return { ok, val, txt, krw, note, blocked };
}

function finish(tabId, v, run, view, keyIds, statutes, cautions) {
  const tab = TAB_MAP[tabId];
  const basisLabel = v.timing === "2027이후" ? BASIS_LABEL_2027 : BASIS_LABEL;
  const okCount = keyIds.filter((id) => run.items[id].status === "ok").length;
  const status = okCount === keyIds.length ? "ok" : okCount === 0 ? "blocked" : "partial";
  if (status !== "ok" && !view.badge) view.badge = { text: status === "blocked" ? "계산하지 않음" : "일부 항목만 계산", tone: "warn" };
  return {
    valid: true,
    schemaVersion: SCHEMA_VERSION,
    tabId,
    tabTitle: tab.title,
    asOfDate: AS_OF_DATE,
    basisLabel,
    status,
    input: v,
    items: run.items,
    order: run.order,
    view,
    alerts: view.alerts,
    statutes,
    cautions,
    relatedColumns: tab.relatedColumns,
    contactUrl: buildContactUrl(tabId),
  };
}

function invalidResult(tabId, errors, status = "invalid") {
  const tab = TAB_MAP[normalizeTabId(tabId)];
  return {
    valid: false,
    schemaVersion: SCHEMA_VERSION,
    tabId: tab.id,
    tabTitle: tab.title,
    asOfDate: AS_OF_DATE,
    basisLabel: BASIS_LABEL,
    status,
    errors,
    contactUrl: buildContactUrl(tab.id),
    relatedColumns: tab.relatedColumns,
  };
}

const row = (cells, rowClass) => ({ cells, rowClass });

/* ==========================================================================
 * 시뮬레이터 01: 부담부증여 vs 단순증여 vs 일반양도
 * ========================================================================== */

function evaluateBurdenedGift(v, missing) {
  const run = createRun("burdened-gift", missing);
  const { gate, calc, req, items } = run;
  const house = v.assetType === "주택";
  const immediate = isImmediateFamily(v.relationship);

  gate("g.base", "기본 입력", [], () => {
    const t = timingCheck(run, v);
    if (t) return t;
    const m = req(["assetType", "marketPrice", "acqPrice", "expenses", "debt", "relationship", "holdingYears"]);
    if (m) return m;
    if (v.marketPrice <= 0) return needInput("증여·양도 시가는 0보다 커야 합니다.");
    if (v.debt > v.marketPrice) return needInput("인수 채무액은 증여·양도 시가 이하로 입력해 주세요.");
    return null;
  });

  gate("g.transfer", "양도소득세 계산 조건", ["g.base"], () => {
    if (!house) return null;
    const m = req(["residenceYears", "donorHomes", "regulatedArea", "regulatedAtAcquisition", "heavyTaxExempt"]);
    if (m) return m;
    if (v.donorHomes < 1) return needInput("주택을 증여·양도하므로 증여자 보유 주택 수는 이 주택을 포함해 1 이상이어야 합니다.");
    if (v.residenceYears > v.holdingYears) return needInput("거주기간이 보유기간보다 깁니다. 두 기간을 다시 확인해 주세요.");
    return null;
  });

  gate("g.debt", "부담부증여(채무 인수) 성립", ["g.base"], () => {
    if (v.debt === 0) return notApplicable("인수 채무가 0이면 부담부증여는 단순증여와 같습니다.");
    if (!immediate) return null;
    const m = req(["debtAssumptionProven"]);
    if (m) return m;
    if (v.debtAssumptionProven === false) {
      return notApplicable("배우자·직계존비속 사이에서는 채무 인수를 객관적 자료로 증명하지 못하면 채무를 빼지 않고 전체를 증여로 봅니다(상증세법 §47③). 단순증여 안을 보세요.");
    }
    return null;
  });

  gate("g.gift", "증여세 계산 조건", ["g.base"], () => {
    const m = req(["hasPriorGift", "priorDeductionUsed", "marriageBirth", "skipHeirSubstitute"]);
    if (m) return m;
    if (v.hasPriorGift === true) {
      return outOfScope("10년 안에 같은 증여자에게서 받은 증여가 있으면 합산과세와 기납부세액공제(상증세법 §47②·§58)를 증여 건별 자료로 계산해야 합니다.");
    }
    const groupLimit = giftDeductionOf(v.relationship);
    if (v.priorDeductionUsed > groupLimit) {
      return needInput(`10년 내 같은 친족 그룹에서 이미 사용한 증여재산공제액이 이 관계의 법정 공제 한도(${formatKrw(groupLimit)}, 상증세법 §53)를 넘습니다. 혼인·출산 공제는 제외하고 입력해 주세요.`);
    }
    if (v.marriageBirth === "일부사용") {
      return outOfScope("혼인·출산 증여재산공제를 이미 일부 썼거나 요건이 불확실하면 남은 공제액을 확인해야 합니다.");
    }
    return null;
  });

  const spouseHomeMismatch = house && v.relationship === "배우자" && v.donorHomes >= 1
    && Number.isInteger(v.doneePriorHomes) && v.doneePriorHomes !== v.donorHomes - 1;
  gate("g.acq", "취득세 계산 조건", ["g.base"], () => {
    if (!house) return null;
    const m = req(["regulatedArea", "donorHomes", "doneePriorHomes", "over85Sqm", "assessedValue"]);
    if (m) return m;
    if (v.donorHomes < 1) return needInput("주택을 증여·양도하므로 증여자 1세대 보유 주택 수는 이 주택을 포함해 1 이상이어야 합니다.");
    if (spouseHomeMismatch) return outOfScope("배우자 간 주택 수가 맞지 않습니다. 세목별 주택 수 산입 차이를 확인하기 전에는 취득세와 총 세부담을 비교할 수 없습니다.");
    if (v.regulatedArea === true && v.assessedValue <= 0) return needInput("조정대상지역 주택은 시가표준액(공시가격)이 무상취득세 중과 판정에 쓰입니다. 0보다 큰 값을 입력해 주세요.");
    return null;
  });

  // 지방세법 §13조의2① · 시행령 §28조의2·§28조의5: 다주택 유상취득 중과 제외(일시적 2주택 등) 판정
  gate("g.acqPaid", "유상취득세 중과 제외 조건", ["g.acq"], () => {
    if (!isPaidAcqHeavyCandidate(v)) return null;
    const m = req(["acqPaidHeavyExempt"]);
    if (m) return m;
    if (v.acqPaidHeavyExempt === "일시적2주택" && !(v.regulatedArea === true && v.doneePriorHomes === 1)) {
      return needInput("일시적 2주택 중과 제외(지방세법 시행령 §28조의5)는 수증자 1세대가 기존 1주택을 보유한 상태에서 조정대상지역 주택을 추가 취득할 때만 해당합니다. 기존 2주택 이상이면 '해당 없음' 또는 '그 밖의 중과 제외'를 선택해 주세요.");
    }
    // 시행령 §28조의5①: 1개를 가진 1세대가 '다른 1주택을 추가로 취득'한 경우만 해당한다. 같은 세대 안의 이전은 세대의 주택 수가 그대로다(§28조의3).
    if (v.acqPaidHeavyExempt === "일시적2주택" && v.relationship === "배우자") {
      return needInput("배우자는 주소가 달라도 항상 같은 1세대라 세대의 주택 수가 그대로이므로 일시적 2주택(지방세법 시행령 §28조의5)이 될 수 없습니다. '해당 없음'을 선택해 주세요.");
    }
    if (v.acqPaidHeavyExempt === "일시적2주택" && v.relationship === "미성년직계비속") {
      return outOfScope("미성년 자녀는 부모와 항상 같은 1세대라 부모에게서 받으면 일시적 2주택(지방세법 시행령 §28조의3·§28조의5)이 될 수 없습니다. 부모에게서 받으면 '해당 없음'을 선택하고, 따로 사는 조부모에게서 받는 경우는 상담으로 확인해 주세요.");
    }
    if (v.acqPaidHeavyExempt === "기타제외") {
      return outOfScope("일시적 2주택 외의 취득세 중과 제외 특례(지방세법 시행령 §28조의2·§28조의4 저가주택·농어촌·소형 비아파트 등)는 개별 물건 요건을 확인해야 해 유상취득세를 계산하지 않습니다.");
    }
    return null;
  });

  gate("g.acqPay", "채무분 유상취득 인정", ["g.base", "g.debt"], () => {
    if (!immediate) return null;
    const m = req(["acqPayProven"]);
    if (m) return m;
    if (v.acqPayProven === "일부") {
      return outOfScope("대가 지급을 일부만 증명하면 증명된 금액만 유상취득으로 보므로(지방세법 §7⑪⑫) 금액별 자료가 필요합니다.");
    }
    return null;
  });

  // ---- 양도소득세 ----
  const transferCalc = (isFullSale) => () => {
    const oneHomeExempt =
      house && v.donorHomes === 1 && v.holdingYears >= 2 && (!v.regulatedAtAcquisition || v.residenceYears >= 2);
    const highPriceTaxRatio = oneHomeExempt
      ? v.marketPrice <= RATES_2026.oneHomeHighPriceThreshold
        ? 0
        : (v.marketPrice - RATES_2026.oneHomeHighPriceThreshold) / v.marketPrice
      : 1;
    const heavyApplied = house && v.regulatedArea === true && v.donorHomes >= 2 && v.heavyTaxExempt !== true;
    const heavyAddRate = heavyApplied ? (v.donorHomes >= 3 ? 0.3 : 0.2) : 0;
    let ltRate = 0;
    if (!heavyApplied && v.holdingYears >= 3) {
      ltRate =
        house && v.donorHomes === 1 && v.residenceYears >= 2
          ? Math.min(0.4, v.holdingYears * 0.04) + Math.min(0.4, v.residenceYears * 0.04)
          : Math.min(0.3, v.holdingYears * 0.02);
    }
    const shortTermRate = shortTermRateFor(v.holdingYears, house);
    const ratio = isFullSale ? 1 : v.debt / v.marketPrice;
    const saleAmount = isFullSale ? v.marketPrice : v.debt;
    const acqPart = isFullSale ? v.acqPrice : excelRound(v.acqPrice * ratio, 0);
    const expPart = isFullSale ? v.expenses : excelRound(v.expenses * ratio, 0);
    const totalGain = Math.max(0, saleAmount - acqPart - expPart);
    const taxableGain = excelRound(totalGain * highPriceTaxRatio, 0);
    const ltDeduction = excelRound(taxableGain * ltRate, 0);
    const incomeAmount = Math.max(0, taxableGain - ltDeduction);
    const shareRatio2027 = typeof v.ownershipShareRatio2027 === "number" ? v.ownershipShareRatio2027 : 1;
    const longResidenceDedEligible =
      isFullSale &&
      v.timing === "2027이후" &&
      v.saleToThirdParty2027 === true &&
      oneHomeExempt &&
      v.residenceYears >= 10 &&
      v.marketPrice <= 3_000_000_000;
    const basicDeductionLimit = longResidenceDedEligible
      ? Math.max(RATES_2026.transferBasicDeduction, Math.floor(25_000_000 * shareRatio2027))
      : RATES_2026.transferBasicDeduction;
    const basicDeduction = incomeAmount > 0 ? Math.min(incomeAmount, basicDeductionLimit) : 0;
    const taxBase = Math.max(0, incomeAmount - basicDeduction);
    const basic = calcIncomeTax(taxBase);
    // 소득세법 §104① 후단·⑦ 후단: 단기세율 산출세액과 기본세율(+중과) 산출세액 중 큰 금액.
    // 세율(%)과 누진공제가 정수이므로 과세표준 × % − 누진공제 × 100 을 '원의 1/100' 정수로 비교한다.
    const baseWon = Math.max(0, Math.floor(taxBase));
    const progressivePct = rateInt(basic.rate, 100) + rateInt(heavyAddRate, 100);
    const shortTermPct = rateInt(shortTermRate, 100);
    const progressiveCents = Math.max(0, baseWon * progressivePct - basic.progressiveDeduction * 100);
    const shortTermCents = baseWon * shortTermPct;
    const shortTermApplied = shortTermCents > progressiveCents;
    // 국세·지방소득세 각각 10원 미만 버림(국고금 관리법 §47① · 지방세기본법 §59).
    // 지방소득세는 지방세법 §103조의3 세율(기준일 현재 소득세 세율의 10분의 1, 중과 가산 1천분의 20·30)을 과세표준에 적용한 금액이다.
    // 2027.1.1 이후 소득세법 §104⑧ 대상 주택은 지방세법 §103조의3⑪에 따라 지방소득세 가산세율도 1천분의 5·10(2028년 1천분의 10·15)으로 낮아진다. 대상 주택 시행령이 공포되면 두 세율을 함께 반영한다.
    const usePct = shortTermApplied ? shortTermPct : progressivePct;
    const useMinus = shortTermApplied ? 0 : basic.progressiveDeduction;
    const nationalTax = truncTax10(baseWon, usePct, 100, useMinus * 100);
    const localTax = truncTax10(baseWon, usePct, 1000, useMinus * 100);
    return {
      oneHomeExempt, highPriceTaxRatio, heavyApplied, heavyAddRate, ltRate, shortTermRate, shortTermApplied,
      saleAmount, acqPart, expPart, totalGain, taxableGain, ltDeduction, basicDeduction, longResidenceDedEligible, taxBase,
      nationalTax, localTax, totalTax: nationalTax + localTax,
    };
  };
  calc("xfer.burdened", "부담부증여 채무분 양도소득세", ["g.transfer", "g.debt"], transferCalc(false));
  calc("xfer.sale", "일반양도 양도소득세", ["g.transfer"], transferCalc(true));

  // ---- 증여세 (동일 증여자 10년 내 기증여 없음, 같은 친족 그룹 기사용 공제 차감 — 상증세법 §53, 세대생략 할증 — §57) ----
  const giftCalc = (isBurdened) => () => {
    const netGiftValue = Math.max(0, v.marketPrice - (isBurdened ? v.debt : 0));
    const remainingGroupDed = Math.max(0, giftDeductionOf(v.relationship) - v.priorDeductionUsed);
    const marriageBirthDed = v.marriageBirth === "전액적용" ? RATES_2026.marriageBirthDeduction : 0;
    const totalDeduction = Math.min(netGiftValue, remainingGroupDed + marriageBirthDed);
    const taxBase = Math.max(0, netGiftValue - totalDeduction);
    const c = calcGiftInheritanceTax(taxBase);
    // 상증세법 §57① · 시행령 §46조의3: 세대생략 증여 할증(30%, 미성년자이면서 증여재산가액 — 채무 차감 전 시가 — 20억 초과 시 40%, 대습 제외)
    const surchargePct =
      isGrandchildRel(v.relationship) && v.skipHeirSubstitute !== true
        ? v.relationship === "조부모→미성년손자녀" && v.marketPrice > 2_000_000_000
          ? 40
          : 30
        : 0;
    const baseTaxBig = c.belowFloor ? 0n : BigInt(c.tax);
    const surchargeTaxBig = c.belowFloor ? 0n : (baseTaxBig * BigInt(surchargePct)) / 100n;
    const totalCalcBig = baseTaxBig + surchargeTaxBig;
    // 상증세법 §69② · 별지 제10호 서식 · 국고금 관리법 §47①: T = 산출세액 + 세대생략 가산액에서 신고세액공제 floor(0.03 × T) 차감 후 10원 미만 버림
    const reportCreditPctBig = BigInt(rateInt(RATES_2026.reportCreditRate, 100));
    const rawReportCreditBig = c.belowFloor ? 0n : (totalCalcBig * reportCreditPctBig) / 100n;
    const afterCreditBig = totalCalcBig > rawReportCreditBig ? totalCalcBig - rawReportCreditBig : 0n;
    const finalTaxBig = (afterCreditBig / 10n) * 10n;
    const surchargeTax = Number(surchargeTaxBig);
    const calculatedTaxWithSurcharge = Number(totalCalcBig);
    const reportCredit = Number(rawReportCreditBig);
    const finalTax = Number(finalTaxBig);
    return {
      netGiftValue, remainingGroupDed, totalDeduction, taxBase,
      calculatedTax: c.tax, surchargeRate: surchargePct / 100, surchargeTax, calculatedTaxWithSurcharge,
      belowFloor: c.belowFloor, reportCredit, finalTax,
    };
  };
  calc("gift.burdened", "부담부증여 증여세", ["g.gift", "g.debt"], giftCalc(true));
  calc("gift.simple", "단순증여 증여세", ["g.gift"], giftCalc(false));

  // ---- 취득세 (무상취득세율과 유상취득세율을 분리해 유상 특례 차단이 단순증여를 막지 않게 한다) ----
  // 취득세·지방교육세·농어촌특별세를 세목별로 따로 계산해 각각 10원 미만을 버린다(지방세기본법 §59 · 국고금 관리법 §47①).
  // 세율은 10만분율 정수(예: 2.33% → 2,330)로 바꿔 정수 연산한다.
  const taxOn = (base, r, kind) =>
    ["Base", "Edu", "Agri"].reduce((sum, part) => sum + truncTax10(base, rateInt(r[`${kind}${part}Rate`], 100000), 100000), 0);

  calc("acq.freeRates", "무상취득세율", ["g.acq"], () => {
    // 지방세법 §13조의2②: 조정대상지역 시가표준액 3억 이상 주택 무상취득 12%(단, 1세대 1주택자 → 배우자·직계존비속 제외)
    const freeHeavy = house && v.regulatedArea === true && v.assessedValue >= 300_000_000 && !(v.donorHomes === 1 && immediate);
    const freeBaseRate = freeHeavy ? 0.12 : 0.035;
    const freeEduRate = freeBaseRate >= 0.12 ? 0.004 : 0.003;
    const freeAgriRate = !house ? 0.002 : !v.over85Sqm ? 0 : freeBaseRate >= 0.12 ? 0.01 : 0.002;
    return { freeHeavy, freeBaseRate, freeEduRate, freeAgriRate, freeEffectiveRate: freeBaseRate + freeEduRate + freeAgriRate };
  });

  calc("acq.paidRates", "유상취득세율", ["g.acqPaid"], () => {
    const doneeAfterHomes = house ? v.doneePriorHomes + 1 : 0;
    const tempTwoHome = isPaidAcqHeavyCandidate(v) && v.acqPaidHeavyExempt === "일시적2주택";
    let paidBaseRate;
    if (!house) paidBaseRate = 0.04;
    else if (!tempTwoHome && ((v.regulatedArea && doneeAfterHomes >= 3) || (!v.regulatedArea && doneeAfterHomes >= 4))) paidBaseRate = 0.12;
    else if (!tempTwoHome && ((v.regulatedArea && doneeAfterHomes === 2) || (!v.regulatedArea && doneeAfterHomes === 3))) paidBaseRate = 0.08;
    else if (v.marketPrice <= 600_000_000) paidBaseRate = 0.01;
    else if (v.marketPrice > 900_000_000) paidBaseRate = 0.03;
    else paidBaseRate = excelRound(((v.marketPrice * 2) / 300_000_000 - 3) / 100, 4);
    const paidEduRate = !house || paidBaseRate > 0.03 ? 0.004 : excelRound(paidBaseRate * 0.1, 5);
    let paidAgriRate;
    if (!house) paidAgriRate = 0.002;
    else if (!v.over85Sqm) paidAgriRate = 0;
    else if (paidBaseRate >= 0.12) paidAgriRate = 0.01;
    else if (paidBaseRate >= 0.08) paidAgriRate = 0.006;
    else paidAgriRate = 0.002;
    return { doneeAfterHomes, tempTwoHome, paidBaseRate, paidEduRate, paidAgriRate, paidEffectiveRate: paidBaseRate + paidEduRate + paidAgriRate };
  });

  calc("acq.burdened", "부담부증여 취득세", ["acq.freeRates", "g.debt", "g.acqPay"], (get) => {
    const fr = get("acq.freeRates");
    // 지방세법 §7⑪⑫: 배우자·직계존비속 사이의 채무분은 대가 지급을 증명해야 유상취득으로 본다.
    // 미증명 시 전체를 하나의 무상취득으로 보므로 분할 반올림하지 않고 전체 시가 단일 과세표준으로 계산한다.
    const debtIsPaid = !immediate || v.acqPayProven === "예";
    if (!debtIsPaid) {
      const total = taxOn(v.marketPrice, fr, "free");
      return { debtIsPaid: false, paidPart: 0, freePart: total, total };
    }
    const paidItem = items["acq.paidRates"];
    if (paidItem.status !== "ok") return { status: paidItem.status, reason: paidItem.reason };
    const pr = paidItem.value;
    const paidPart = taxOn(v.debt, pr, "paid");
    const freePart = taxOn(v.marketPrice - v.debt, fr, "free");
    return { debtIsPaid: true, paidPart, freePart, total: paidPart + freePart };
  });
  calc("acq.simple", "단순증여 취득세", ["acq.freeRates"], (get) => ({ total: taxOn(v.marketPrice, get("acq.freeRates"), "free") }));
  calc("acq.sale", "일반양도 취득세", ["acq.paidRates"], (get) => ({ total: taxOn(v.marketPrice, get("acq.paidRates"), "paid") }));

  // ---- 3안 합계 · 비교 ----
  const totalOf = (label, xfer, gift, acq) => (get) => {
    const transfer = xfer ? get(xfer).totalTax : 0;
    const giftTax = gift ? get(gift).finalTax : 0;
    const acqTax = get(acq).total;
    const total = transfer + giftTax + acqTax;
    return { label, total, effRate: total / v.marketPrice, doneeCash: giftTax + acqTax };
  };
  calc("total.burdened", "① 부담부증여 총 세부담", ["xfer.burdened", "gift.burdened", "acq.burdened"], totalOf("부담부증여", "xfer.burdened", "gift.burdened", "acq.burdened"));
  calc("total.simple", "② 단순증여 총 세부담", ["gift.simple", "acq.simple"], totalOf("단순증여", null, "gift.simple", "acq.simple"));
  calc("total.sale", "③ 일반양도 총 세부담", ["xfer.sale", "acq.sale"], totalOf("일반양도", "xfer.sale", null, "acq.sale"));
  calc("cmp.saving", "단순증여 대비 부담부증여 절세액", ["total.burdened", "total.simple"], (get) => get("total.simple").total - get("total.burdened").total);
  calc(
    "best",
    "최저 세부담 판정",
    ["total.burdened", "total.simple", "total.sale"],
    (get) => {
      const cands = [
        ["burdened", get("total.burdened"), "부담부증여 최저"],
        ["simple", get("total.simple"), "단순증여 최저"],
        ["sale", get("total.sale"), "일반양도 최저 (자금출처 필수)"],
      ].filter((c) => c[1]);
      let pick = cands[0];
      for (const c of cands) if (c[1].total < pick[1].total) pick = c;
      return { id: pick[0], label: pick[2], total: pick[1].total };
    },
    { naOk: ["total.burdened"] }
  );
  gate("carryover", "증여 후 10년 내 양도 시 이월과세 비교", ["g.base"], () =>
    outOfScope("취득일·증여일·예상 양도일을 날짜로 받기 전까지 이월과세(소득세법 §97조의2) 비교는 계산하지 않습니다. 보유기간을 연 단위로 합치면 단기세율·장기보유특별공제 판정이 달라질 수 있습니다.")
  );

  // ---- 표시 ----
  const t = viewTools(items);
  const best = t.ok("best") ? t.val("best") : null;
  const tag = (id, key) => (best && best.id === key ? "최저 세부담" : t.note([id], (x) => `실효 ${formatPct(x.effRate, 1)}`));
  const xferDesc = (x) =>
    x.shortTermApplied
      ? `보유 2년 미만 단기세율 ${formatPct(x.shortTermRate, 0)} 적용`
      : x.heavyApplied
      ? `조정 다주택 중과 +${formatPct(x.heavyAddRate, 0)}p · 장특공 0%`
      : `장특공 ${formatPct(x.ltRate, 0)} 적용`;
  const xferRowNote = () => {
    const hasB = t.ok("xfer.burdened");
    const hasS = t.ok("xfer.sale");
    if (hasB && hasS) {
      const b = t.val("xfer.burdened");
      const s = t.val("xfer.sale");
      if (b.shortTermApplied === s.shortTermApplied && b.heavyApplied === s.heavyApplied && b.ltRate === s.ltRate) {
        return xferDesc(s);
      }
      return `부담부: ${xferDesc(b)} / 일반양도: ${xferDesc(s)}`;
    }
    if (hasS) return xferDesc(t.val("xfer.sale"));
    if (hasB) return xferDesc(t.val("xfer.burdened"));
    return "";
  };
  const giftRowNote = () => {
    const hasB = t.ok("gift.burdened");
    const hasS = t.ok("gift.simple");
    if (hasB && hasS) {
      const b = t.val("gift.burdened");
      const s = t.val("gift.simple");
      if (b.belowFloor && s.belowFloor) return "과세표준 50만 원 미만 — 과세최저한";
      if (b.belowFloor) return `부담부 과세표준 50만 원 미만(과세최저한) · 단순증여 공제 ${formatKrw(s.totalDeduction)}`;
      if (b.totalDeduction !== s.totalDeduction) return `부담부 공제 ${formatKrw(b.totalDeduction)} / 단순증여 공제 ${formatKrw(s.totalDeduction)}`;
      return `공제 합계 ${formatKrw(s.totalDeduction)}`;
    }
    if (hasS) {
      const s = t.val("gift.simple");
      return s.belowFloor ? "과세표준 50만 원 미만 — 과세최저한" : `공제 합계 ${formatKrw(s.totalDeduction)}`;
    }
    return "";
  };
  const burdenedAcq = t.ok("acq.burdened") ? t.val("acq.burdened") : null;
  // 세액을 원 단위로 버리기 전의 과세표준으로 무상분 존재 여부를 구분한다.
  const allPaid = burdenedAcq?.debtIsPaid && v.debt === v.marketPrice;
  const freeTarget = !burdenedAcq || allPaid ? "② 단순증여 전액"
    : burdenedAcq.debtIsPaid ? "① 순증여분과 ② 단순증여 전액" : "① 부담부증여 전액과 ② 단순증여 전액";
  const acqRowNote = () => {
    const parts = [];
    if (t.ok("acq.freeRates")) parts.push(`${freeTarget} 무상 ${formatPct(t.val("acq.freeRates").freeEffectiveRate, 2)}`);
    if (t.ok("acq.paidRates")) {
      const scope = allPaid ? "① 전액 유상 · ③ 일반양도 유상" : burdenedAcq?.debtIsPaid ? "① 채무 인수분과 ③ 일반양도 유상" : "③ 일반양도 유상";
      parts.push(`${scope} ${formatPct(t.val("acq.paidRates").paidEffectiveRate, 2)}`);
    }
    return parts.join(" / ");
  };
  const giftPremise = t.ok("g.gift")
    ? v.priorDeductionUsed > 0
      ? `동일 증여자 10년 내 기증여가 없고, 같은 친족 그룹 기사용 공제 ${formatKrw(v.priorDeductionUsed)}을 차감한 전제입니다.`
      : "동일 증여자 10년 내 기증여와 같은 친족 그룹 기사용 공제가 없다는 전제입니다."
    : items["g.gift"].status === "out_of_scope"
    ? "10년 내 기증여 또는 혼인·출산 공제 확인이 필요해 증여세와 해당 합계는 계산하지 않았습니다."
    : "증여세 계산 조건 입력이 끝나지 않아 증여세와 해당 합계는 계산하지 않았습니다.";
  const housePremise = house && t.ok("g.acq") ? ` (증여자 1세대 ${v.donorHomes}주택 · 수증자 1세대 기존 ${v.doneePriorHomes}주택 기준)` : "";
  const view = {
    badge: best ? { text: best.label, tone: best.id === "burdened" ? "ok" : "warn" } : null,
    headline: t.ok("cmp.saving")
      ? t.val("cmp.saving") > 0
        ? `부담부증여가 단순증여보다 ${formatKrw(t.val("cmp.saving"))} 절세됩니다`
        : t.val("cmp.saving") === 0
        ? "부담부증여와 단순증여의 총 세부담이 같습니다"
        : `단순증여가 부담부증여보다 ${formatKrw(-t.val("cmp.saving"))} 유리합니다`
      : best
      ? `계산된 안 가운데 ${best.label} (${formatKrw(best.total)})`
      : "일부 항목은 계산하지 않았습니다. 아래 이유를 확인해 주세요.",
    summary: t.ok("g.base")
      ? `시가 ${formatKrw(v.marketPrice)} · 인수채무 ${formatKrw(v.debt)}${housePremise} 기준입니다. ${giftPremise} 증여 후 10년 내 양도 시 이월과세는 계산하지 않습니다.`
      : "",
    kpis: [
      { label: "① 부담부증여 총 세부담", value: t.krw("total.burdened", (x) => x.total), tag: tag("total.burdened", "burdened"), tone: best && best.id === "burdened" ? "optimal" : undefined,
        sub: t.note(["xfer.burdened", "gift.burdened", "acq.burdened"], (a, b, c) => `양도 ${formatManwonShort(a.totalTax)} + 증여 ${formatManwonShort(b.finalTax)} + 취득 ${formatManwonShort(c.total)}`) },
      { label: "② 단순증여 총 세부담", value: t.krw("total.simple", (x) => x.total), tag: tag("total.simple", "simple"), tone: best && best.id === "simple" ? "optimal" : undefined,
        sub: t.note(["gift.simple", "acq.simple"], (b, c) => `증여 ${formatManwonShort(b.finalTax)} + 취득 ${formatManwonShort(c.total)}`) },
      { label: "③ 일반양도(매매) 총 세부담", value: t.krw("total.sale", (x) => x.total), tag: best && best.id === "sale" ? "최저 · 자금출처 필수" : tag("total.sale", "sale"), tone: best && best.id === "sale" ? "highlight" : undefined,
        sub: t.note(["xfer.sale", "acq.sale"], (a, c) => `양도 ${formatManwonShort(a.totalTax)} + 취득 ${formatManwonShort(c.total)}`) },
    ],
    tables: [
      {
        title: "거래유형별 3세목 총 세부담 비교",
        headers: [{ label: "세목 구분" }, { label: "① 부담부증여", num: true }, { label: "② 단순증여", num: true }, { label: "③ 일반양도", num: true }],
        rows: [
          row([
            { text: "증여자 양도소득세 (지방세 포함)", note: xferRowNote() },
            t.krw("xfer.burdened", (x) => x.totalTax), "해당 없음", t.krw("xfer.sale", (x) => x.totalTax),
          ]),
          row([
            { text: "수증자 증여세 (신고공제 3% 후)", note: giftRowNote() },
            t.krw("gift.burdened", (x) => x.finalTax), t.krw("gift.simple", (x) => x.finalTax), "해당 없음",
          ]),
          row([
            { text: "수증자 취득세 (교육·농특세 포함)", note: acqRowNote() },
            t.krw("acq.burdened", (x) => x.total), t.krw("acq.simple", (x) => x.total), t.krw("acq.sale", (x) => x.total),
          ]),
          row(["총 세부담 합계", t.krw("total.burdened", (x) => x.total), t.krw("total.simple", (x) => x.total), t.krw("total.sale", (x) => x.total)], "row-total"),
          row(["시가 대비 실효세부담률", t.txt("total.burdened", (x) => formatPct(x.effRate, 1)), t.txt("total.simple", (x) => formatPct(x.effRate, 1)), t.txt("total.sale", (x) => formatPct(x.effRate, 1))], "row-sub"),
          row(["수증자 현금 소요 (증여세+취득세)", t.krw("total.burdened", (x) => x.doneeCash), t.krw("total.simple", (x) => x.doneeCash), t.krw("total.sale", (x) => x.doneeCash)], "row-sub"),
        ],
      },
    ],
    blocked: t.blocked(["total.burdened", "total.simple", "total.sale", "xfer.burdened", "gift.burdened", "acq.burdened", "gift.simple", "acq.simple", "xfer.sale", "acq.sale", "carryover"]),
    alerts: [],
    lines: [
      `최저 세부담 판정: ${t.txt("best", (x) => x.label)}`,
      `1) 부담부증여 총 세부담: ${t.krw("total.burdened", (x) => x.total)}`,
      `   - 증여자 양도세: ${t.krw("xfer.burdened", (x) => x.totalTax)} / 수증자 증여세: ${t.krw("gift.burdened", (x) => x.finalTax)} / 수증자 취득세: ${t.krw("acq.burdened", (x) => x.total)}`,
      `2) 단순증여 총 세부담: ${t.krw("total.simple", (x) => x.total)}`,
      `3) 일반양도 총 세부담: ${t.krw("total.sale", (x) => x.total)}`,
      ...(acqRowNote() ? [`취득세율(교육·농특세 포함) ${acqRowNote()}`] : []),
      `단순증여 대비 부담부증여 절세액: ${t.txt("cmp.saving", formatSignedKrw)}`,
      `증여 후 10년 내 양도 시 이월과세 비교: ${STATUS_TEXT[items.carryover.status]}`,
    ],
  };

  const al = view.alerts;
  if (t.ok("xfer.sale") || t.ok("xfer.burdened")) {
    const xb = t.ok("xfer.burdened") ? t.val("xfer.burdened") : null;
    const xs = t.ok("xfer.sale") ? t.val("xfer.sale") : null;
    if (xb && xs && xb.shortTermApplied !== xs.shortTermApplied) {
      al.push({
        level: "danger",
        tag: "경보",
        title: "안별 양도세 적용 세율이 다릅니다 — 부담부증여 vs 일반양도 (소득세법 §104①·⑦ 후단, 2027.1.1부터 ⑨)",
        body: `보유 2년 미만은 단기세율과 기본세율(다주택 중과 포함) 중 큰 세액을 적용합니다. 과세표준 크기 차이로 부담부증여 채무분은 ${xferDesc(xb)}, 일반양도는 ${xferDesc(xs)}이(가) 선택되었습니다.${[xb, xs].some((x) => x.heavyApplied && !x.shortTermApplied) ? ` ${HEAVY_TAX_2027_NOTE}` : ""}`,
      });
    } else {
      const x = xs || xb;
      if (x.shortTermApplied) {
        al.push({ level: "danger", tag: "경보", title: `보유 2년 미만 단기세율 ${formatPct(x.shortTermRate, 0)} 적용 (소득세법 §104①)`, body: "보유기간이 2년 미만이면 단기세율로 계산한 세액과 기본세율(다주택 중과 포함)로 계산한 세액 중 큰 금액을 냅니다. 보유기간은 만 연수(개월 버림)로 입력해야 합니다." });
      } else if (x.heavyApplied) {
        al.push({ level: "danger", tag: "경보", title: "조정대상지역 다주택 양도세 중과 적용", body: `기본세율에 ${formatPct(x.heavyAddRate, 0)}p 가산 및 장기보유특별공제 0%가 적용됩니다(소득세법 §104⑦ · 시행령 ${v.donorHomes >= 3 ? "§167조의3" : "§167조의10"}). ${HEAVY_TAX_2027_NOTE}` });
      } else {
        // 보유 2년은 채웠고 거주 2년만 모자라 비과세가 빠진 경우: 이유와 거주요건 예외(소득세법 시행령 §154① 단서 5호)를 알린다
        if (isHouse(v) && !x.oneHomeExempt && v.donorHomes === 1 && v.holdingYears >= 2 && v.regulatedAtAcquisition === true && v.residenceYears < 2) {
          al.push({ level: "warn", tag: "거주요건", title: "거주 2년 미충족으로 1세대 1주택 비과세를 적용하지 않음 (소득세법 시행령 §154①)", body: "취득 당시 조정대상지역 주택은 보유기간 중 2년 이상 거주해야 비과세됩니다. 다만 조정대상지역 공고일 이전에 매매계약을 맺고 계약금을 낸 사실이 증빙으로 확인되고 계약금을 낸 날 무주택 세대였다면 거주요건이 없습니다(같은 항 단서 5호). 해당하면 취득 당시 조정대상지역 질문을 '아니오'로 바꿔 다시 계산해 주세요. 상생임대주택 요건과 양도기한을 갖춘 경우에도 거주기간 제한을 받지 않지만(같은 영 §155조의3①), 이 계산에는 반영하지 않으니 상담으로 확인해 주세요." });
        }
        al.push({ level: "ok", tag: "적용", title: x.oneHomeExempt ? "1세대 1주택 비과세 · 12억 초과 안분 적용" : "일반 누진세율(6~45%) 적용", body: x.oneHomeExempt ? `전체 시가 대비 12억 초과 비율(${formatPct(x.highPriceTaxRatio, 1)})만 과세되며, 장기보유특별공제 ${formatPct(x.ltRate, 0)}가 반영되었습니다. 1세대 요건과 거주요건은 따로 확인해야 합니다.` : `장기보유특별공제 ${formatPct(x.ltRate, 0)} 및 일반 누진세율(6~45%)이 적용되었습니다.` });
      }
    }
  }
  if (t.ok("acq.freeRates")) {
    const fr = t.val("acq.freeRates");
    if (fr.freeBaseRate >= 0.12) {
      al.push({ level: "danger", tag: "경보", title: `${freeTarget} 무상취득세 12% 중과 (실효 ${formatPct(fr.freeEffectiveRate, 1)})`, body: "조정대상지역 시가표준액 3억 원 이상 주택의 무상취득분에 적용했습니다(지방세법 §13조의2②)." });
    }
  }
  if (t.ok("acq.paidRates")) {
    const pr = t.val("acq.paidRates");
    const burdenedUsesPaid = t.ok("acq.burdened") && t.val("acq.burdened").debtIsPaid;
    const saleUsesPaid = t.ok("acq.sale");
    if (pr.paidBaseRate >= 0.08 && (burdenedUsesPaid || saleUsesPaid)) {
      const targetText =
        burdenedUsesPaid && saleUsesPaid
          ? "채무 인수분과 일반매매(③안)"
          : saleUsesPaid
          ? "일반매매(③안)"
          : "채무 인수분";
      al.push({ level: "danger", tag: "경보", title: `수증자 유상취득세 다주택 중과 (본세 ${formatPct(pr.paidBaseRate, 0)}, 실효 ${formatPct(pr.paidEffectiveRate, 1)})`, body: `수증자 1세대 취득 후 ${pr.doneeAfterHomes}주택 기준으로 ${targetText}에 유상 중과세율이 적용됩니다.` });
    }
    if (pr.tempTwoHome && (burdenedUsesPaid || saleUsesPaid)) {
      al.push({ level: "warn", tag: "처분기한", title: `일시적 2주택 유상취득세 일반세율 적용 (실효 ${formatPct(pr.paidEffectiveRate, 2)}, 지방세법 시행령 §28조의5)`, body: "신규 주택을 취득한 날부터 3년(종전·신규 모두 조정대상지역이면 2년) 이내에 종전 주택을 처분해야 합니다. 모두 조정대상지역이어도 종전 주택을 가진 상태에서 2026.8.26까지 신규 주택을 계약하고 계약금을 낸 사실이 증명되면 3년입니다. 종전 자산이 입주권·분양권이면 그 권리에 따른 주택을 취득한 날부터 기간을 세고, 종전 자산이 입주권·분양권이거나 신규 주택을 입주권·분양권으로 취득했으면 신규 주택을 처분해도 됩니다. 기간 안에 처분하지 못하면 그 기간이 지난 날부터 60일 안에 8% 중과세율과의 차액을 신고·납부해야 하며, 하지 않으면 가산세가 붙습니다(지방세법 §20②, 같은 법 시행령 §34 9호). 받는 사람이 주는 사람과 별도 세대라고 보고 계산했습니다. 같은 세대이면 세대의 주택 수가 그대로여서 해당하지 않으니 '해당 없음'(8%)으로 다시 계산해 주세요. 30세 미만 미혼 자녀는 따로 살아도 원칙적으로 부모와 같은 세대입니다(같은 영 §28조의3)." });
    }
    if (house && v.regulatedArea === true && v.assessedValue <= 100_000_000 && v.acqPaidHeavyExempt === "해당없음") {
      al.push({ level: "info", tag: "확인", title: "시가표준액 1억 원 이하 주택의 유상 중과 제외 여부 확인 (지방세법 시행령 §28조의2 1호)", body: "정비구역·사업시행구역 외의 수도권 시가표준액 1억 원(비수도권 2억 원) 이하 주택은 유상취득 중과에서 제외될 수 있습니다. 해당하면 중과 제외 특례를 '그 밖의 중과 제외'로 선택해 상담받으세요." });
    }
  }
  if (t.ok("g.base") && spouseHomeMismatch) {
    al.push({ level: "warn", tag: "세대확인", title: "배우자 간 거래: 1세대 주택 수 일치 여부 확인 (지방세법 시행령 §28조의3①)", body: `배우자는 주민등록 분리 여부와 무관하게 같은 1세대입니다. 세목별 주택 수가 다를 수 있어 취득세와 세부담 비교를 보류했습니다. 오피스텔·저가주택 등 세목별 주택 수 산입 차이가 없다면 수증자 1세대 기존 주택 수는 증여자 1세대 주택 수에서 이 주택을 뺀 ${Math.max(0, v.donorHomes - 1)}주택과 같아야 합니다.` });
  }
  if (t.ok("acq.burdened") && !t.val("acq.burdened").debtIsPaid) {
    al.push({ level: "warn", tag: "주의", title: "채무분도 증여 취득세율로 계산했습니다", body: "배우자·직계존비속 사이의 부담부증여는 수증자가 자기 소득·재산으로 대가를 지급한 사실을 증명하지 못하면 채무분도 증여로 취득한 것으로 봅니다(지방세법 §7⑪⑫)." });
  }
  if (t.ok("g.gift") && isGrandchildRel(v.relationship)) {
    const gs = t.val("gift.simple");
    if (v.skipHeirSubstitute === true) {
      al.push({ level: "info", tag: "대습예외", title: "부모 사망에 따른 대습 증여 — 세대생략 할증(30%·40%) 제외 (상증세법 §57① 단서)", body: "수증자의 최근친인 직계비속(부모)이 사망하여 그 직계비속인 손자녀에게 증여하는 경우 세대생략 할증과세를 적용하지 않습니다." });
    } else if (gs.surchargeRate > 0) {
      al.push({ level: "danger", tag: "세대생략", title: `조부모 → 손자녀 세대생략 증여세 ${formatPct(gs.surchargeRate, 0)} 할증 적용 (상증세법 §57① · 시행령 §46조의3)`, body: `증여세 산출세액에 ${formatPct(gs.surchargeRate, 0)}를 가산한 뒤 신고세액공제(3%, 상증세법 §69②)를 적용했습니다.${gs.surchargeRate >= 0.4 ? " 수증자가 미성년자이고 채무 차감 전 증여재산가액이 20억 원을 초과하여 40% 할증이 적용되었습니다." : ""}` });
    }
  }
  if (v.timing === "2027이후" && house && t.ok("xfer.sale")) {
    const xs = t.val("xfer.sale");
    if (xs.longResidenceDedEligible) {
      al.push({ level: "info", tag: "2027개정", title: `③ 일반양도(제3자 매각 비교): 장기거주 1주택 기본공제 ${formatKrw(xs.basicDeduction)} 반영 (시행령 공포 전 법률 본문 기준 시산)`, body: "2027.1.1 이후 양도분부터 보유 중 10년 이상 거주한 양도가액 30억 원 이하 1세대 1주택을 친족 등 특수관계인이 아닌 제3자에게 양도할 때 적용되는 양도소득 기본공제(연 2,500만 원 · 공동명의 시 지분율 안분, 소득세법 §103① 단서·④·⑤)를 ③안에 반영했습니다(시행령 공포 전 법률 본문 기준 시산 — 세부 주택·특수관계인 범위는 대통령령 위임). 가족 간 이전인 ① 부담부증여 채무분은 연 250만 원 기본공제를 유지합니다." });
    } else if (v.donorHomes === 1) {
      al.push({ level: "info", tag: "2027개정", title: "2027 장기거주 1주택 2,500만 원 기본공제 적용 기준 안내 (시행령 공포 전 법률 본문 기준 시산)", body: "소득세법 §103① 단서(2027.1.1 시행)의 연 2,500만 원 기본공제는 10년 이상 거주 · 양도가액 30억 원 이하 · 1세대 1주택 비과세 대상 주택을 특수관계인 외 제3자에게 양도할 때만 적용됩니다(시행령 공포 전 법률 본문 기준 시산). 가족 간 부담부증여·양도에는 연 250만 원이 적용됩니다." });
    }
  }
  if (t.ok("g.base") && house && v.debt > 0) {
    al.push({ level: "warn", tag: "주의", title: "생애최초 주택 취득세 감면 원천 배제 (지특법 §36조의3①)", body: "부담부증여는 명문상 생애최초 취득세 감면이 배제됩니다. 감면 한도는 200만 원이고, 전용 60㎡ 이하이면서 취득가액 3억 원(수도권 6억 원) 이하인 아파트 외 공동주택·도시형 생활주택·다가구주택의 호수(건축물대장에 호수별 전용면적이 구분된 경우)와 인구감소지역 주택은 300만 원입니다. 일반 단독주택은 이 소형주택에 들어가지 않습니다. 2027.1.1 이후 취득은 오피스텔도 대상이며, 같은 면적·가액 요건을 갖추거나 인구감소지역에 있는 오피스텔과 40세 미만이 취득하는 주택·오피스텔도 한도가 300만 원입니다. " + (v.relationship === "미성년직계비속" || v.relationship === "조부모→미성년손자녀"
      ? "받는 사람이 미성년자이면 일반 유상매매(③안)로 사더라도 감면 대상이 아닙니다."
      : "사는 사람이 성년인 대한민국 국민이고 본인과 배우자 모두 집을 소유한 적이 없는 등 요건을 갖추면, 일반 유상매매(③안)에서만 12억 이하 주택의 감면을 검토할 수 있습니다.") });
  }
  if (t.ok("g.base") && v.debt > 0 && immediate) {
    al.push({ level: "warn", tag: "사후관리", title: "배우자·직계존비속 부담부증여 채무 비인수 추정 (상증세법 §47③)", body: "배우자·직계존비속 간 부담부증여는 수증자가 채무를 인수하지 않은 것으로 추정되므로, 금융기관 부채증명·확정일자 임대차계약서·명의변경 약정 등 객관적 자료로 인수 사실을 입증해야 합니다. 인수한 채무의 이자·원금·보증금을 수증자가 자기 자금으로 갚는지도 이후 확인 대상이 될 수 있습니다." });
  }

  const activeBasisLabel = v.timing === "2027이후" ? BASIS_LABEL_2027 : BASIS_LABEL;
  const statutes = [
    "소득세법 제88조·제89조제1항제3호(1세대 1주택)·제95조·제103조(제1항 단서·제4항·제5항 2027.1.1 장기거주 1주택 2,500만 원 기본공제)·제104조제1항제2호·제3호(단기 보유 세율)·제7항(다주택 중과 — 2027.1.1부터 제8항 가산세율 인하·제9항 단기 보유 비교)",
    "소득세법 시행령 제154조제1항(취득 당시 조정대상지역 2년 거주)·제160조제1항(1세대 1주택 12억 초과 안분)·제167조의10(2주택 중과 범위)·제167조의3(3주택 이상 중과 범위)",
    "상속세 및 증여세법 제26조·제47조(채무 공제·10년 동일인 합산)·제53조(10년 친족 그룹별 공제 한도)·제53조의2(혼인·출산 1억 추가공제)·제55조제2항(과세최저한 50만 원)·제56조·제57조(세대생략 증여 30%·40% 할증)·제69조제2항(신고공제 3%) · 시행령 제46조의3",
    "지방세법 제7조제11항·제12항(가족 간 부담부증여 채무분)·제11조·제13조의2·제151조 · 시행령 제28조의2·제28조의3(세대 기준)·제28조의5(일시적 2주택) · 지방세특례제한법 제36조의3 · 농어촌특별세법 제4조·제5조",
    "국고금 관리법 제47조제1항 · 지방세기본법 제59조(세목별 세액의 10원 미만 버림)",
  ];
  const cautions = [
    "시가 우선 원칙: 평가기준일 전 6개월~후 3개월 내 매매사례가액·감정평가액이 기준시가보다 우선 적용됩니다.",
    "일반양도(③안)는 세액이 낮더라도 가족 간 저가양도 부당행위계산부인(5%·3억 기준)과 수증자 매수대금 전액 자금출처 입증이 필수입니다.",
    "10년 내 동일 증여자 기증여 합산과 증여 후 10년 내 양도 시 이월과세는 이 도구가 계산하지 않습니다(조부모→손자녀 세대생략 30%·40% 할증은 관계에서 선택 시 반영).",
    ...(house && v.donorHomes >= 2
      ? ["증여자 1세대가 2주택 이상이면 1세대 1주택 비과세 없이 계산합니다. 일시적 2주택·상속·혼인·동거봉양 등 1세대 1주택 특례(소득세법 제89조제1항제3호나목 · 시행령 제155조)에 해당하면 12억 원 이하분 비과세와 중과 제외(시행령 제167조의10제1항제15호 · 제167조의3제1항제13호)가 될 수 있으나 이 도구는 판정하지 않습니다."]
      : []),
    ...(v.assetType === "상가·토지"
      ? ["상가·일반 토지 기준으로 계산합니다. 비사업용 토지(기본세율 +10%p, 소득세법 제104조제1항제8호)와 농지(유상취득세 3%, 지방세법 제11조제1항제7호가목)는 계산하지 않습니다."]
      : []),
    ...(house
      ? [
          v.timing === "2027이후" && v.saleToThirdParty2027 === true
            ? "2027.1.1 이후 양도분부터 보유 중 10년 이상 거주한 양도가액 30억 원 이하 1세대 1주택(시행령이 정하는 주택)은 양도소득 기본공제가 연 2,500만 원으로 늘지만, 시행령이 정하는 특수관계인에게 양도하면 제외됩니다(소득세법 제103조제1항 단서, 2026.12.22 개정) — 시행령 공포 전 법률 본문 기준 시산. 가족 사이의 이전인 ①안은 연 250만 원으로 계산하고, 제3자 매각 비교를 선택한 ③안에만 요건 충족 시 반영했습니다."
            : "2027.1.1 이후 양도분부터 보유 중 10년 이상 거주한 양도가액 30억 원 이하 1세대 1주택(시행령이 정하는 주택)은 양도소득 기본공제가 연 2,500만 원으로 늘지만, 시행령이 정하는 특수관계인에게 양도하면 제외됩니다(소득세법 제103조제1항 단서, 2026.12.22 개정) — 시행령 공포 전 법률 본문 기준 시산. 이 도구는 가족 사이의 이전을 비교하므로 연 250만 원으로 계산합니다(2027년 이후 모드에서 제3자 매각 비교 선택 시 ③안 반영).",
        ]
      : []),
    "2028.1.1 이후 양도분부터 주택의 장기보유특별공제는 거주기간 중심으로 바뀝니다(소득세법 제95조, 2026.12.22 개정 — 1세대 1주택은 2028년 보유 최대 20% + 거주 최대 60%, 2029년부터 거주기간만 최대 80%). 토지·상가는 6~30% 그대로(비사업용 토지는 공제 배제)이며, 이 도구는 기준일 공제율만 계산합니다.",
    `본 계산은 ${activeBasisLabel} 사전 시뮬레이션이며, 신고 확정용이 아니므로 등기·신고 전 회계사 개별 검토가 필요합니다.`,
  ];
  return finish("burdened-gift", v, run, view, ["total.burdened", "total.simple", "total.sale"], statutes, cautions);
}

/* ==========================================================================
 * 시뮬레이터 02: 개인사업자 법인전환 손익분기
 * ========================================================================== */

function evaluateCorpConversion(v, missing) {
  const run = createRun("corp-conversion", missing);
  const { gate, calc, req, items } = run;
  const R = RATES_2026;
  const ltcRatio = R.longTermCareIncomeRate / R.healthRateTotal;

  gate("g.timing", "거래 시점", [], () => timingCheck(run, v));
  gate("g.ind", "개인사업자 유지 계산 조건", ["g.timing"], () => {
    const m = req(["operatingProfit", "ceoHealthType", "maxEmployeeMonthlyWage", "personalDeduction", "regionalPropertyBase"]);
    if (m) return m;
    if (v.ceoHealthType === "기타") {
      return outOfScope("다른 직장 겸업·피부양자 등 특수 건강보험 자격은 보수월액 합산과 자격 변동을 별도로 계산해야 해 개인사업자 유지 부담을 계산하지 않습니다.");
    }
    if (v.ceoHealthType === "직장가입자") {
      if (v.maxEmployeeMonthlyWage <= 0) {
        return needInput("직장가입 개인사업장은 고용 중인 상근 근로자의 최고 보수월액이 0보다 커야 합니다(국민건강보험법 시행령 §38③1호).");
      }
      if (v.operatingProfit <= 0) {
        return outOfScope("대표 확인소득이 0 이하인 직장가입 개인사업주는 사업장 근로자 평균 보수월액을 적용하므로(건보령 §38③2호나목) 별도 확인이 필요합니다.");
      }
    }
    return null;
  });
  gate("g.corp", "법인전환 계산 조건", ["g.timing"], () => {
    const m = req(["businessType", "operatingProfit", "nonFamilyEmployees", "personalDeduction", "ceoSalary", "ceoDividend", "controllingShareRatio", "passiveIncomeRatio", "carCount", "carAcqPrice", "carAnnualExpense", "carBizInsurance", "carLogKept", "carBizUseRatio", "carIncludesDepr", "greenPlateAttached"]);
    if (m) return m;
    if (v.carCount === "2대 이상") return outOfScope("업무용승용차가 2대 이상이면 차량별 손금불산입 한도를 따로 계산해야 해 법인 쪽 세부담과 비교를 계산하지 않습니다.");
    if (v.carCount === "1대" && v.carBizInsurance === "일부기간") {
      return outOfScope("업무전용자동차보험에 일부 기간만 가입한 경우 가입일수 비율(실제 가입일수 ÷ 의무가입일수, 법인령 §50조의2⑨)로 안분해야 해 법인 쪽 세부담과 손익분기를 계산하지 않습니다.");
    }
    // 법인세법 시행령 §50조의2②·③: 감가상각비(5년 정액) 포함 비용이 연간 감가상각비보다 작으면 모순
    if (v.carCount === "1대" && v.carIncludesDepr === true) {
      const annualDepr = excelRound(v.carAcqPrice / 5, 0);
      if (v.carAnnualExpense < annualDepr) {
        return needInput(`감가상각비 한도 점검을 '예'로 선택했으나, 입력한 연간 차량 유지비(감가 포함 ${formatKrw(v.carAnnualExpense)})가 취득가 5년 정액 감가상각비(${formatKrw(annualDepr)})보다 작습니다. 감가상각비를 포함한 연간 금액을 입력하거나, 감가상각이 끝난 차량·유지비만 점검하는 경우 감가 점검을 '아니오'로 바꿔 주세요.`);
      }
    }
    return null;
  });
  gate("g.init", "초기 전환비용 계산 조건", ["g.timing"], () => {
    const m = req(["businessType", "propertyType", "propertyMarketValue", "overcrowdedZone", "metroExemptBusiness", "acqReliefQualified", "capital", "setupCosts"]);
    if (m) return m;
    if (v.propertyType === "주택") return outOfScope("주택은 양도세 이월과세가 되지 않고(조특법 §32① 단서) 법인 주택 취득세 중과가 함께 걸려 초기비용을 계산하지 않습니다.");
    if (v.propertyType === "여러건") return outOfScope("부동산이 여러 건이거나 유형이 섞여 있으면 건별 취득세를 따로 계산해야 합니다.");
    if (v.propertyType === "상가·토지" && v.overcrowdedZone === true) {
      return outOfScope("과밀억제권역으로 부동산을 옮기는 경우 취득세 중과(지방세법 §13②)와 감면 제외 여부를 업종·설립 경과·부동산 용도로 따로 판정해야 해 초기비용·손익분기를 계산하지 않습니다.");
    }
    if (v.propertyType === "상가·토지" && v.propertyMarketValue <= 0) return needInput("이전 부동산 시가는 0보다 커야 합니다.");
    if (v.propertyType === "상가·토지" && v.overcrowdedZone === false && v.businessType === "일반" && v.acqReliefQualified === "불확실") {
      return outOfScope("법인전환 취득세 50% 감면(지특법 §57조의2④ · 조특법 §32) 요건 충족 여부에 따라 취득세가 2.7%와 4.6%로 크게 달라지므로 요건 확인 후 계산해야 합니다.");
    }
    return null;
  });

  const is2027 = v.timing === "2027이후";
  const pensionRateTotal = is2027 ? 0.1 : R.pensionRateTotal;
  const pensionRateHalf = is2027 ? 0.05 : R.pensionRateHalf;
  const divGrossUpRate = is2027 ? 0.11 : R.divGrossUpRate;
  const useExactPropGrade = v.regionalPropertyExactGrade === true || (is2027 && v.regionalPropertyExactGrade !== false);

  calc("ind", "개인사업자 유지 연간 총부담", ["g.ind"], () => {
    // 국민건강보험법 §6② · 시행령 §9 1·4호 · §38③1호: 상근·월 60시간 이상 근로자를 1명 이상 고용한 개인사업장 대표는 직장가입자.
    // 대표 확인소득 월환산액이 사업장 최고 보수월액 근로자보다 낮으면 최고 보수월액 근로자의 보수월액을 하한으로 적용한다.
    const workplace = v.ceoHealthType === "직장가입자";
    const monthlyCap = workplace ? R.healthMonthlyCap * 2 : R.healthMonthlyCap;
    const ceoMonthlyHealthBase = workplace ? Math.max(v.operatingProfit / 12, v.maxEmployeeMonthlyWage) : v.operatingProfit / 12;
    const wageFloorApplied = workplace && v.maxEmployeeMonthlyWage > v.operatingProfit / 12;
    const pension = excelRound(Math.min(v.operatingProfit / 12, R.pensionMonthlyIncomeCap) * pensionRateTotal, 0) * 12;
    const healthIncome = excelRound(Math.min(ceoMonthlyHealthBase * R.healthRateTotal, monthlyCap), 0) * 12;
    const rawPropAnnual = useExactPropGrade
      ? calcRegionalPropertyGradeAnnual(v.regionalPropertyBase)
      : excelRound(v.regionalPropertyBase * R.regionalPropertyApproxRate, 0);
    const propGradePoints = !workplace && useExactPropGrade ? calcRegionalPropertyGradePoints(v.regionalPropertyBase) : null;
    const healthProp = workplace
      ? 0
      : excelRound(Math.max(0, Math.min(R.healthMonthlyCap * 12 - healthIncome, rawPropAnnual)), 0);
    const healthSub = healthIncome + healthProp;
    const longTermCare = excelRound(healthSub * ltcRatio, 0);
    const socialTotal = pension + healthSub + longTermCare;
    const bizIncome = Math.max(0, v.operatingProfit - healthSub - longTermCare);
    const taxBase = Math.max(0, bizIncome - (v.personalDeduction + pension));
    const c = calcIncomeTax(taxBase);
    const natTax = Math.max(0, c.tax - Math.min(c.tax, R.personalStdCredit));
    const localTax = excelRound(natTax * R.localIncomeTaxRate, 0);
    const taxTotal = natTax + localTax;
    return { workplace, wageFloorApplied, useExactPropGrade, propGradePoints, pension, healthIncome, healthProp, longTermCare, socialTotal, taxBase, natTax, localTax, taxTotal, total: taxTotal + socialTotal };
  });

  calc("corp", "법인전환 연간 총부담 (법인+대표)", ["g.corp"], () => {
    // 법인세법 시행령 §42②·⑤ · 조특령 §26조의4③: 월평균 상시근로자 수는 소수점 둘째 자리 미만(1/100 미만) 버림 후 5명 미만 판정
    const avgEmployees = Math.floor(v.nonFamilyEmployees * 100 + 1e-9) / 100;
    const isSmallRentalCorp =
      v.controllingShareRatio > 0.5 && (v.businessType === "부동산임대업" || v.passiveIncomeRatio >= 0.5) && avgEmployees < 5;
    const carNoLogLimit = isSmallRentalCorp ? R.carNoLogSmallRental : R.carNoLogGeneral;
    const carRegime = is2027 ? (v.carDeprRegime2027 || "2027이후_일반700") : "2026이전_800";
    const carDeprLimit = isSmallRentalCorp
      ? R.carDeprSmallRental
      : carRegime === "2027이후_전기수소1000"
      ? 10_000_000
      : carRegime === "2027이후_일반700"
      ? 7_000_000
      : R.carDeprGeneral;
    let carDisallowed = 0;
    let carNonBizDisallowed = 0;
    let carDeprExcess = 0;
    let carAllDisallowed = false;
    let carAllReason = "";
    if (v.carCount === "1대") {
      // 법인세법 시행령 §50조의2④ 단서 및 2호: 연두색 번호판 미부착 또는 업무전용자동차보험 전 기간 미가입 시 전액 불산입
      if (v.carAcqPrice >= R.greenPlateThreshold && v.greenPlateAttached === false) {
        carDisallowed = v.carAnnualExpense;
        carNonBizDisallowed = v.carAnnualExpense;
        carAllDisallowed = true;
        carAllReason = "greenPlate";
      } else if (v.carBizInsurance === "미가입") {
        carDisallowed = v.carAnnualExpense;
        carNonBizDisallowed = v.carAnnualExpense;
        carAllDisallowed = true;
        carAllReason = "insurance";
      } else {
        // 법인세법 시행령 §50조의2⑤·⑦·⑩·⑮:
        // 1) 업무사용비율 결정: 운행기록부 작성 시 입력 비율, 미작성 시 MIN(1, 한도 ÷ 관련비용)
        // 2) 비업무사용분(§27조의2②) + 업무사용분 감가상각비 한도초과액(§50조의2⑩) 합산 불산입
        const bizUseRatio = v.carLogKept
          ? v.carBizUseRatio
          : v.carAnnualExpense > carNoLogLimit
          ? carNoLogLimit / v.carAnnualExpense
          : 1;
        carNonBizDisallowed = v.carLogKept
          ? v.carAnnualExpense - excelRound(v.carAnnualExpense * bizUseRatio, 0)
          : Math.max(0, v.carAnnualExpense - carNoLogLimit);
        const carDepr = v.carIncludesDepr ? excelRound(v.carAcqPrice / 5, 0) : 0;
        const bizDepr = excelRound(carDepr * bizUseRatio, 0);
        carDeprExcess = Math.max(0, bizDepr - carDeprLimit);
        carDisallowed = Math.min(v.carAnnualExpense, carNonBizDisallowed + carDeprExcess);
      }
    }
    const pensionEmployer = excelRound(Math.min(v.ceoSalary / 12, R.pensionMonthlyIncomeCap) * pensionRateHalf, 0) * 12;
    const healthEmployer = excelRound(Math.min((v.ceoSalary / 12) * R.healthRateHalf, R.healthMonthlyCap), 0) * 12;
    const ltcEmployer = excelRound(healthEmployer * ltcRatio, 0);
    const socialEmployer = pensionEmployer + healthEmployer + ltcEmployer;
    const socialEmployee = socialEmployer;
    let extraSocialDiv = 0;
    if (v.ceoDividend > R.divSeparateThreshold) {
      // 국민건강보험법 §71① · 시행령 §41④ · 시행규칙 §44①2호·②1호: 보수 외 소득의 배당은 소득세법 §17③에 따라 산정한
      // 배당소득금액(2,000만 원 초과분에 Gross-up 가산)이며, (그 금액 − 2,000만 원) ÷ 12 를 소득월액으로 한다.
      const divGrossUp = excelRound((v.ceoDividend - R.divSeparateThreshold) * divGrossUpRate, 0);
      const h = excelRound(Math.min(((v.ceoDividend + divGrossUp - R.divSeparateThreshold) / 12) * R.healthRateTotal, R.healthMonthlyCap), 0) * 12;
      extraSocialDiv = h + excelRound(h * ltcRatio, 0);
    }
    const corpTaxBase = Math.max(0, v.operatingProfit - v.ceoSalary - socialEmployer + carDisallowed);
    const corpCalc = calcCorpTax(corpTaxBase, isSmallRentalCorp);
    const corpNatTax = corpCalc.tax;
    const corpTopRate = corpCalc.rate;
    const corpTaxTotal = corpNatTax + excelRound(corpNatTax * R.localIncomeTaxRate, 0);

    const s = v.ceoSalary;
    let earnedDeduction;
    if (s <= 5_000_000) earnedDeduction = excelRound(s * 0.7, 0);
    else if (s <= 15_000_000) earnedDeduction = 3_500_000 + excelRound((s - 5_000_000) * 0.4, 0);
    else if (s <= 45_000_000) earnedDeduction = 7_500_000 + excelRound((s - 15_000_000) * 0.15, 0);
    else if (s <= 100_000_000) earnedDeduction = 12_000_000 + excelRound((s - 45_000_000) * 0.05, 0);
    else earnedDeduction = 14_750_000 + excelRound((s - 100_000_000) * 0.02, 0);
    earnedDeduction = Math.min(20_000_000, earnedDeduction);
    // 소득세법 §52①: 근로자 본인이 내는 건강·장기요양보험료(배당으로 생기는 보수 외 소득월액보험료 포함 — 서면-2015-소득-0953)는
    // 근로소득금액에서 공제하고, 근로소득금액을 넘는 부분은 다른 소득에서 공제하지 않는다(소득세과-3745, 2008.10.16).
    const earnedIncome = Math.max(0, s - earnedDeduction);
    const healthDeducted = Math.min(healthEmployer + ltcEmployer + extraSocialDiv, earnedIncome);
    // 소득세법 §14② · §50 · §51의3: 인적공제·연금보험료공제는 종합소득금액에서 공제한다. 근로소득에서 다 빼지 못한 금액(음수)은
    // 종합과세되는 배당(2,000만 원 초과분)에서 뺀다(§62 1호 가목).
    const ceoBaseRaw = earnedIncome - healthDeducted - (v.personalDeduction + pensionEmployer);
    const ceoSalaryBase = Math.max(0, ceoBaseRaw);
    const salaryCalcTax = calcIncomeTax(ceoSalaryBase).tax;
    const creditRaw = salaryCalcTax <= 1_300_000 ? excelRound(salaryCalcTax * 0.55, 0) : 715_000 + excelRound((salaryCalcTax - 1_300_000) * 0.3, 0);
    let creditCap;
    if (s <= 33_000_000) creditCap = 740_000;
    else if (s <= 70_000_000) creditCap = Math.max(660_000, 740_000 - excelRound((s - 33_000_000) * 0.008, 0));
    else if (s <= 120_000_000) creditCap = Math.max(500_000, 660_000 - excelRound((s - 70_000_000) * 0.5, 0));
    else creditCap = Math.max(200_000, 500_000 - excelRound((s - 120_000_000) * 0.5, 0));
    const salaryNatTax = Math.max(0, salaryCalcTax - Math.min(salaryCalcTax, Math.min(creditRaw, creditCap)));
    const ceoSalaryTotalTax = salaryNatTax + excelRound(salaryNatTax * R.localIncomeTaxRate, 0);
    const divCalcTax = calcDividendNatTax(v.ceoDividend, ceoBaseRaw, salaryCalcTax, divGrossUpRate);
    // 근로소득이 없는 대표의 표준세액공제(§62 1호가 적용될 때만). 급여가 0이면 ceoBaseRaw = −(인적공제·연금보험료공제)
    const divNatTax = s === 0 ? Math.max(0, divCalcTax - dividendOnlyStdCredit(v.ceoDividend, -ceoBaseRaw, divGrossUpRate)) : divCalcTax;
    const divTotalTax = divNatTax + excelRound(divNatTax * R.localIncomeTaxRate, 0);

    const allTaxes = corpTaxTotal + ceoSalaryTotalTax + divTotalTax;
    const allSocial = socialEmployer + socialEmployee + extraSocialDiv;
    return {
      isSmallRentalCorp, corpTopRate, carNoLogLimit, carDeprLimit, carDisallowed, carNonBizDisallowed, carDeprExcess, carAllDisallowed, carAllReason, socialEmployer, extraSocialDiv,
      corpTaxBase, corpTaxTotal, ceoSalaryTotalTax, divTotalTax, allTaxes, allSocial, total: allTaxes + allSocial,
      retainedEarnings: v.operatingProfit - v.ceoSalary - socialEmployer - corpTaxTotal - v.ceoDividend,
    };
  });

  calc("saving", "연간 순절감액", ["ind", "corp"], (get) => get("ind").total - get("corp").total);

  calc("init", "초기 법인전환 비용", ["g.init"], () => {
    let acqRate = 0;
    let acqKind = "이전 부동산 없음";
    let reliefApplied = false;
    if (v.propertyType === "상가·토지") {
      if (v.businessType === "부동산임대업") {
        acqRate = R.corpAcqCommercialGeneral;
        acqKind = "임대업 감면 제외 4.6%";
      } else if (v.acqReliefQualified === "충족") {
        acqRate = R.corpAcqCommercialRelief50;
        acqKind = "50% 감면 2.7%";
        reliefApplied = true;
      } else {
        acqRate = R.corpAcqCommercialGeneral;
        acqKind = "감면 요건 미충족 일반 4.6%";
      }
    }
    const acqTax = v.propertyType === "상가·토지" ? excelRound(v.propertyMarketValue * acqRate, 0) : 0;
    const regHeavy = v.overcrowdedZone === true && v.metroExemptBusiness !== true;
    const regTax = Math.max(regHeavy ? R.regTaxMinOvercrowded : R.regTaxMinGeneral, excelRound(v.capital * (regHeavy ? R.regTaxRateOvercrowded : R.regTaxRateGeneral), 0));
    return { acqRate, acqKind, reliefApplied, acqTax, regHeavy, regTax, setupCosts: v.setupCosts, total: acqTax + regTax + v.setupCosts };
  });

  calc("payback", "손익분기 · 5년 누적", ["saving", "init", "ind", "corp"], (get) => {
    const saving = get("saving");
    const init = get("init").total;
    const ind = get("ind").total;
    const corp = get("corp");
    const paybackYears = saving <= 0 ? null : init <= 0 ? 0 : excelRound(init / saving, 2);
    const schedule = [];
    for (let y = 0; y <= 5; y += 1) {
      const netCum = y * ind - (init + y * corp.total);
      schedule.push({
        label: y === 0 ? "0년차 (전환시점)" : `${y}년차`,
        indCum: y * ind,
        corpCum: init + y * corp.total,
        netCum,
        statusText:
          y === 0
            ? netCum > 0
              ? "즉시 유리"
              : netCum === 0
              ? "초기비용 없음"
              : "초기비용 발생"
            : netCum > 0
            ? "회수 완료"
            : netCum === 0
            ? "손익분기 도달 (동일)"
            : "미달성",
        retainedCum: y * corp.retainedEarnings,
      });
    }
    const fiveYearNet = schedule[5].netCum;
    const outcome = fiveYearNet > 0 ? "corp" : fiveYearNet === 0 ? "tie" : "ind";
    const label =
      outcome === "corp"
        ? `법인전환 유리 (손익분기 ${paybackYears !== null ? `${paybackYears.toFixed(2)}년` : "-"})`
        : outcome === "tie"
        ? paybackYears !== null
          ? `5년 누적 부담 동일 (손익분기 ${paybackYears.toFixed(2)}년)`
          : "5년 누적 부담 동일 (연간 부담·초기비용 동일)"
        : "개인사업자 유지 유리 (5년 내 미회수)";
    return {
      paybackYears,
      schedule,
      fiveYearNet,
      outcome,
      corpWins: outcome === "corp",
      label,
    };
  });

  const t = viewTools(items);
  const pb = t.ok("payback") ? t.val("payback") : null;
  const corpRateBracketText = (c) => {
    if (c.isSmallRentalCorp) {
      if (c.corpTaxBase <= 20_000_000_000) return "소규모 부동산임대법인(200억 이하 단일 20% · 차량 500/400)";
      if (c.corpTaxBase <= 300_000_000_000) return "소규모 부동산임대법인(200억 이하 20% · 200억 초과 22% 구간 적용 · 차량 500/400)";
      return "소규모 부동산임대법인(200억 이하 20% · 200억~3,000억 22% · 3,000억 초과 25% 구간 적용 · 차량 500/400)";
    }
    if (c.corpTaxBase <= 20_000_000_000) return "2026년 일반 법인세율(2억 이하 10% · 2~200억 20%)";
    if (c.corpTaxBase <= 300_000_000_000) return "2026년 일반 법인세율(2억 이하 10% · 2~200억 20% · 200억 초과 22% 구간 적용)";
    return "2026년 일반 법인세율(10/20/22% · 3,000억 초과 25% 구간 적용)";
  };
  const view = {
    badge: pb ? { text: pb.label, tone: pb.outcome === "corp" ? "ok" : pb.outcome === "tie" ? "info" : "warn" } : null,
    headline: pb
      ? pb.outcome === "corp"
        ? `연간 ${formatKrw(t.val("saving"))} 절감, 5년 누적 순절감액 ${formatKrw(pb.fiveYearNet)}`
        : pb.outcome === "tie"
        ? pb.paybackYears !== null
          ? "초기 전환비용을 5년차에 정확히 회수하여 5년 누적 부담이 같습니다 (0원)"
          : "개인사업자 유지와 법인전환의 연간 부담 및 5년 누적 부담이 같습니다 (0원)"
        : `초기 전환비용 대비 5년 누적 ${formatSignedKrw(pb.fiveYearNet)} — 개인사업자 유지가 유리합니다`
      : t.ok("saving")
      ? `연간 세금·보험 부담 차이는 ${formatSignedKrw(t.val("saving"))}(개인 − 법인)입니다. 초기 전환비용과 손익분기는 계산하지 않았습니다.`
      : "일부 항목은 계산하지 않았습니다. 아래 이유를 확인해 주세요.",
    summary: t.note(["ind", "corp"], (a, c) =>
      `영업이익 ${formatKrw(v.operatingProfit)} · 대표 급여 ${formatKrw(v.ceoSalary)} · 배당 ${formatKrw(v.ceoDividend)} 전제입니다. 개인 쪽은 ${a.workplace ? `직장가입자(상근·월 60시간 이상 근로자 고용 사업장${a.wageFloorApplied ? " · 최고 보수월액 하한 적용" : ""})` : "지역가입자(상근·월 60시간 이상 근로자 없음)"}로, 법인 쪽은 ${corpRateBracketText(c)}로 계산했습니다.`),
    kpis: [
      { label: "개인사업자 유지 (연간)", value: t.krw("ind", (x) => x.total), tag: pb && pb.outcome === "ind" ? "유리" : "세금+사회보험", tone: pb && pb.outcome === "ind" ? "optimal" : undefined,
        sub: t.note(["ind"], (x) => `종소세 ${formatManwonShort(x.taxTotal)} + ${x.workplace ? "직장" : "지역"} 보험 ${formatManwonShort(x.socialTotal)}`) },
      { label: "법인전환 (연간 법인+대표)", value: t.krw("corp", (x) => x.total), tag: t.ok("saving") && t.val("saving") > 0 ? `연 ${formatManwonShort(t.val("saving"))} 절감` : "세금+4대보험", tone: pb && pb.outcome === "corp" ? "optimal" : undefined,
        sub: t.note(["corp"], (x) => `법인·근로·배당세 ${formatManwonShort(x.allTaxes)} + 4대보험 ${formatManwonShort(x.allSocial)}`) },
      { label: "초기 전환비 / 손익분기", value: t.krw("init", (x) => x.total), tag: pb ? (pb.paybackYears !== null ? `손익분기 ${pb.paybackYears.toFixed(2)}년` : pb.outcome === "tie" ? "차이 없음" : "회수 불가") : STATUS_TEXT[items.payback.status],
        sub: t.note(["init"], (x) => `취득세 ${formatManwonShort(x.acqTax)} (${x.acqKind}) + 등록·부대비 ${formatManwonShort(x.regTax + x.setupCosts)}`) },
    ],
    tables: [
      {
        title: "연간 세금·4대보험 비교",
        headers: [{ label: "구분" }, { label: "개인사업자 유지", num: true }, { label: "법인전환 (법인+대표)", num: true }],
        rows: [
          row(["세금 (소득세·법인세·지방소득세)", t.krw("ind", (x) => x.taxTotal), t.krw("corp", (x) => x.allTaxes)]),
          row(["국민연금·건강보험·장기요양", t.krw("ind", (x) => x.socialTotal), t.krw("corp", (x) => x.allSocial)]),
          row(["연간 총부담", t.krw("ind", (x) => x.total), t.krw("corp", (x) => x.total)], "row-total"),
          row(["연간 순절감액 (개인 − 법인)", "", t.txt("saving", formatSignedKrw)], "row-sub"),
          row(["법인 유보금 (배당 후, 연간)", "", t.krw("corp", (x) => x.retainedEarnings)], "row-sub"),
        ],
      },
      {
        title: "초기 법인전환 비용",
        headers: [{ label: "항목" }, { label: "금액", num: true }],
        rows: [
          row([{ text: "부동산 취득세", note: t.note(["init"], (x) => x.acqKind) }, t.krw("init", (x) => x.acqTax)]),
          row([{ text: "등록면허세", note: t.note(["init"], (x) => (x.regHeavy ? "대도시 3배 중과 1.44%" : "0.48%")) }, t.krw("init", (x) => x.regTax)]),
          row(["설립·감정·법무 비용", t.krw("init", (x) => x.setupCosts)]),
          row(["초기 전환비용 합계", t.krw("init", (x) => x.total)], "row-total"),
        ],
      },
      {
        title: "5년 누적 손익분기 (2026년 요율·세율이 5년간 그대로라고 가정)",
        headers: [{ label: "연차" }, { label: "개인 누적", num: true }, { label: "법인 누적 (전환비 포함)", num: true }, { label: "누적 순절감", num: true }, { label: "판정" }],
        rows: pb
          ? pb.schedule.map((s) => row([s.label, formatKrw(s.indCum), formatKrw(s.corpCum), formatSignedKrw(s.netCum), s.statusText]))
          : [row(["0~5년차", STATUS_TEXT[items.payback.status], STATUS_TEXT[items.payback.status], STATUS_TEXT[items.payback.status], ""])],
      },
    ],
    blocked: t.blocked(["ind", "corp", "init", "payback"]),
    alerts: [],
    lines: [
      `판정: ${t.txt("payback", (x) => x.label)}`,
      `1) 개인사업자 유지 연간 총 부담: ${t.krw("ind", (x) => x.total)}`,
      `2) 법인전환 연간 총 부담: ${t.krw("corp", (x) => x.total)}`,
      `연간 순절감액: ${t.txt("saving", formatSignedKrw)}`,
      `초기 법인전환 비용: ${t.krw("init", (x) => x.total)}`,
      `손익분기: ${t.txt("payback", (x) => (x.paybackYears !== null ? `${x.paybackYears.toFixed(2)}년` : x.outcome === "tie" ? "차이 없음" : "회수 불가(개인 유리)"))}`,
      `5년 누적 순절감액(전환비 차감 후, 2026년 요율 고정 가정): ${t.txt("payback", (x) => formatSignedKrw(x.fiveYearNet))}`,
    ],
  };

  const al = view.alerts;
  if (t.ok("ind") && t.val("ind").wageFloorApplied) {
    al.push({ level: "info", tag: "보수하한", title: `직장가입 개인사업자 대표 보수월액 하한 적용 (월 ${formatKrw(v.maxEmployeeMonthlyWage)})`, body: "대표 확인소득의 월 환산액이 사업장 최고 보수월액 근로자보다 낮아, 국민건강보험법 시행령 §38③1호에 따라 사업장 최고 보수월액 근로자의 보수월액을 하한으로 개인 건강보험료를 계산했습니다." });
  }
  if (t.ok("ind") && !t.val("ind").workplace && t.val("ind").useExactPropGrade) {
    al.push({ level: "info", tag: "별표4정밀", title: `지역건보 재산보험료 법정 60등급표 적용 (${t.val("ind").propGradePoints}점 · 연 ${formatKrw(t.val("ind").healthProp)})`, body: "국민건강보험법 시행령 §44② 및 별표 4 재산등급 점수(1억 원 공제 후 재산과표 기준 점수 × 211.5원 × 12개월, 월 상한 반영)로 산출했습니다." });
  }
  if (is2027 && t.ok("corp")) {
    al.push({ level: "info", tag: "2027개정", title: `2027.1.1 시행 기준 적용: 국민연금 10.0% · 배당 Gross-up 11% · 차량 감가한도 ${formatManwonShort(t.val("corp").carDeprLimit)}`, body: "2027.1.1 시행 국민연금 보험료율(총 10.0%, 사업장 본인·회사 각 5.0%), 배당가산율 11%(소득세법 §17③), 업무용승용차 감가상각비 한도(2027.1.1 이후 취득·임차 일반 700만 원·전기·수소차 1,000만 원, 종전 취득분 800만 원, 소규모 임대법인 400만 원 — 법인세법 §27조의2③~⑤·부칙 §7)를 반영했습니다. 참고로 2027년부터 중소기업 특별세액감면 졸업 후 3년 점감제(조특법 §7①·③)와 인적용역 사업소득 원천징수세율 인하(3.3% → 2.2%, 의료·의약·보험모집·방문판매·음료배달 제외, 소득세법 §129①3)가 시행됩니다." });
  }
  if (t.ok("corp")) {
    const c = t.val("corp");
    if (c.isSmallRentalCorp) {
      const upperNote =
        c.corpTaxBase > 300_000_000_000
          ? "과세표준 3,000억 원 초과 25% 구간까지 누진 적용됩니다(200억 이하 20% · 200억~3,000억 22% · 3,000억 초과 25%, 법인세법 §55①2호)."
          : c.corpTaxBase > 20_000_000_000
          ? "과세표준 200억 원 초과분에는 22% 구간이 누진 적용됩니다(200억 이하 20% · 200억~3,000억 22%, 법인세법 §55①2호)."
          : "2억 이하 10% 특례가 배제되고 200억 이하 구간에 단일 20%(지방세 포함 22%)가 적용됩니다(법인세법 §55①2호).";
      const rateTag =
        c.corpTaxBase > 300_000_000_000
          ? "200억 이하 20% · 22% · 25% 구간"
          : c.corpTaxBase > 20_000_000_000
          ? "200억 이하 20% · 200억 초과 22% 구간"
          : "200억 이하 단일 20%";
      al.push({ level: "danger", tag: "경보", title: `소규모 부동산임대법인 해당 (${rateTag} + 차량 500/400 축소)`, body: `법인령 §42② 3요건(지배주주 50% 초과 · 임대/이자/배당 50%↑ · 비친족 근로자 5명 미만) 충족으로 ${upperNote} 매년 법인 성실신고확인서 제출 의무가 적용됩니다.` });
    } else {
      const rateTag =
        c.corpTaxBase > 300_000_000_000
          ? "10/20/22% · 3,000억 초과 25% 구간"
          : c.corpTaxBase > 20_000_000_000
          ? "10/20% · 200억 초과 22% 구간"
          : "2억 이하 10% · 2~200억 20%";
      al.push({ level: "ok", tag: "적용", title: `2026 일반 법인세율 적용 (${rateTag})`, body: "2026.1.1 시행 개정 세율(+1%p, 법인세법 §55①1호)이 과세표준 구간에 맞게 반영되었습니다." });
    }
    if (t.ok("ind") && !t.val("ind").workplace && v.nonFamilyEmployees >= 1) {
      al.push({ level: "warn", tag: "가입확인", title: "개인사업자 건강보험 가입 유형 확인 필요 (국민건강보험법 §6② · 시행령 §9)", body: `개인사업자는 지역가입자(상근·월 60시간 이상 근로자 없음)로, 법인은 비친족 월평균 상시근로자 ${v.nonFamilyEmployees}명으로 입력하셨습니다. 개인사업자 단계에서도 상근·월 60시간 이상 근로자(친족·단기 포함, 비상근 제외)를 고용 중이라면 가입 유형을 '직장가입자'로 선택해야 합니다.` });
    }
    if (v.ceoDividend > R.divSeparateThreshold) {
      al.push({ level: "danger", tag: "경보", title: `연 배당 2,000만 원 초과 → 금융소득종합과세 + 보수외 건보료 ${formatKrw(c.extraSocialDiv)} 추가`, body: `배당이 연 2,000만 원을 초과하면 대표 급여와 합산 과세(Gross-up 10% — 2027.1.1 이후 지급분은 11%)되며, Gross-up을 더한 배당소득금액 중 2,000만 원 초과분에 7.19% 건보료 및 장기요양보험료가 추가 부과됩니다(국민건강보험법 §71 · 시행규칙 §44①2호).${v.ceoSalary > 0 ? " 이 보험료는 대표 근로소득금액에서 공제해 계산했습니다(소득세법 §52①)." : " 이 금액은 직장가입자 기준이며, 대표 급여가 0원이면 달라질 수 있습니다(아래 '대표 급여 0원' 안내)."}` });
    }
    // N2(tc3) 국민건강보험법 §3 1호 · §6②③: 보수를 받지 않는 대표는 직장가입자 요건인 '근로자'가 아니다
    if (v.ceoSalary === 0) {
      const divOver = v.ceoDividend > R.divSeparateThreshold;
      al.push({ level: "warn", tag: "가입확인", title: `대표 급여 0원 — 법인 쪽 건강보험료가 ${divOver ? "실제와 다를" : "빠져 있을"} 수 있습니다`, body: `보수를 받지 않는 법인 대표는 직장가입자 요건인 '근로자'(보수를 받아 생활하는 사람, 국민건강보험법 §3 1호)가 아니어서 지역가입자로 남을 수 있습니다(피부양자·다른 직장 가입 제외). 그 경우 재산과 배당소득(연 1,000만 원 초과 시 전액)에 지역 건강보험료가 ${divOver ? `붙습니다. 이 계산은 배당 2,000만 원 초과분에 직장가입자 방식 보험료 ${formatKrw(c.extraSocialDiv)}만 넣었으므로, 지역가입자라면 이 금액 대신 재산과 배당 전액을 기준으로 다시 계산해야 합니다.` : "붙는데, 이 계산의 법인 쪽 부담에는 들어 있지 않습니다."}` });
    }
    if (c.carDisallowed > 0) {
      const carBody =
        c.carAllReason === "greenPlate"
          ? "취득가 8,000만 원 이상 법인차량에 연두색 번호판을 부착하지 않아 차량 관련비용 전액이 손금불산입됩니다(법인령 §50조의2④ · 법인규칙 §27조의2② · 자동차 등록번호판 등의 기준에 관한 고시 §1조의2 5호)."
          : c.carAllReason === "insurance"
          ? "업무전용자동차보험에 전 기간 가입하지 않아 차량 관련비용 전액이 손금불산입됩니다(법인령 §50조의2④2호)."
          : v.carLogKept
          ? `운행기록부 업무사용비율(${formatPct(v.carBizUseRatio, 1)}) 기준 사적 사용분 불산입 ${formatKrw(c.carNonBizDisallowed)} + 업무사용분 감가상각비 한도(${formatManwonShort(c.carDeprLimit)}) 초과 ${formatKrw(c.carDeprExcess)} 합계입니다(법인령 §50조의2⑤·⑩·⑮).`
          : `운행기록부 미작성 한도(${formatManwonShort(c.carNoLogLimit)}) 초과 비업무사용분 불산입 ${formatKrw(c.carNonBizDisallowed)} + 업무사용분 감가상각비 한도(${formatManwonShort(c.carDeprLimit)}) 초과 ${formatKrw(c.carDeprExcess)} 합계입니다(법인령 §50조의2⑦·⑩·⑮).`;
      al.push({ level: "warn", tag: "차량주의", title: `업무용승용차 손금불산입 ${formatKrw(c.carDisallowed)} 발생`, body: carBody });
    }
    if (v.sincereFilingSubject === true || c.isSmallRentalCorp) {
      al.push({ level: "info", tag: "성실신고", title: c.isSmallRentalCorp ? "법인 성실신고확인서 매년 제출 의무 (법인세법 §60조의2①1)" : "성실신고확인대상 개인 전환 시 전환 후 3년간 법인 성실신고확인서 제출 의무 (§60조의2①2)", body: "성실신고확인서 미제출 시 법인세 산출세액의 5%와 수입금액의 0.02%(1만분의 2) 중 큰 금액이 가산세로 부과되며(산출세액이 없어도 적용, 법인세법 §75①·③) 세무조사 선정 위험이 있습니다. 신고기한은 사업연도 종료 후 4개월 이내로 연장됩니다." });
    }
  }
  if (t.ok("init")) {
    const i = t.val("init");
    if (v.propertyType === "상가·토지" && v.businessType === "부동산임대업") {
      al.push({ level: "warn", tag: "주의", title: "부동산임대업은 법인전환 취득세 50% 감면 제외 (실효 4.6% 전액 납부)", body: "지특법 §57조의2④에 따라 부동산 임대 및 공급업은 취득세 50% 감면 대상에서 제외됩니다." });
    } else if (v.propertyType === "상가·토지" && i.reliefApplied) {
      al.push({ level: "ok", tag: "감면가능", title: "비과밀 일반 업종 취득세 50% 감면 적용 (실효 2.7%, 감면분 농특세 포함)", body: "2027.12.31까지 현물출자·사업양수도 전환 요건(조특법 §32)을 갖추고 부동산 임대·공급업 및 소비성서비스업이 아닌 경우의 세율입니다. 감면 부동산을 취득일부터 5년 내에 처분하거나 임대할 경우 취득세 추징 요건과 예외를 확인하세요." });
    } else if (v.propertyType === "상가·토지") {
      al.push({ level: "warn", tag: "감면제외", title: "취득세 50% 감면 미적용 — 일반 세율 4.6% 전액 납부로 계산했습니다", body: "부동산 공급업·소비성서비스업이거나 조특법 §32 요건(순자산가액 이상 출자, 현물출자·포괄사업양수도)을 충족하지 못하면 지특법 §57조의2④ 취득세 50% 감면이 배제되어 4.6%가 부과됩니다." });
    }
    if (i.regHeavy) al.push({ level: "warn", tag: "주의", title: "대도시 법인 설립 등록면허세 3배 중과 (1.44%)", body: "과밀억제권역 안에서 법인을 설립하면 설립 등기 등록면허세가 3배로 중과됩니다. 중과 제외 업종(지방세법 시행령 §26① 각 호)은 제외됩니다." });
  }
  if (v.propertyType === "상가·토지") {
    al.push({ level: "info", tag: "이월과세", title: "양도소득세 이월과세를 신청한 경우", body: "이월과세를 적용받았다면 법인 설립 후 5년 내 사업 폐지나 주식 처분에 따른 납부 요건과 예외를 별도로 확인하세요. 이 계산에는 이월과세를 반영하지 않았습니다." });
  }
  al.push({ level: "warn", tag: "유보금", title: "법인 유보금 인출 시 세금 확인", body: "법인에 쌓인 유보금을 나중에 배당·퇴직금·청산 등으로 인출하면 추가 세금이 발생할 수 있습니다." });

  const statutes = [
    "법인세법 제27조의2(업무용승용차 — 감가상각비 한도 800만 원. 2027.1.1 이후 취득·임차분은 700만 원·전기·수소전기차 1,000만 원, 부칙 <제22148호> 제7조)·제55조제1항(2026.1.1 +1%p 인상)·제60조의2·제75조(미제출 가산세 5%·수입금액 0.02% 중 큰 금액) · 시행령 제42조②④⑤(조특령 §26조의4③ 준용)·제50조의2 · 시행규칙 제27조의2 · 자동차 등록번호판 등의 기준에 관한 고시 제1조의2제5호(8,000만 원 이상)",
    "소득세법 제14조·제17조제3항(Gross-up 10% — 2026.12.31 이전 지급분. 2027.1.1 이후 지급분은 11%, 법률 제21221호 부칙 제14조)·제47조·제50조·제51조의3·제52조제1항(건강보험료 공제)·제55조·제59조·제59조의4제9항·제61조제2항(특별세액공제 한도)·제62조(금융소득종합과세 비교산출)",
    "조세특례제한법 제32조(현물출자·사업양수도 양도세 이월과세, 주택·소비성서비스업 제외) · 지방세특례제한법 제57조의2제4항(50% 감면 ~2027.12.31, 부동산 임대 및 공급업 제외)",
    "지방세법 제28조(등록면허세) · 국민건강보험법 제3조제1호·제6조제2항·제71조(보수 외 소득월액) · 시행령 제9조(비상근·60시간 미만 제외)·제38조③1호(최고 보수월액 하한)·제41조④(2,000만 원)·제44조(7.19% · 점수당 211.5원) · 시행규칙 제44조(배당소득금액) · 장요령 제4조(0.9448%) · 국민연금법 제88조 · 부칙 <제20903호> 제4조(2026년 9.5%, 2027년 10.0%)",
  ];
  const corpBasisLabel = is2027 ? BASIS_LABEL_2027 : BASIS_LABEL;
  const cautions = [
    useExactPropGrade
      ? "지역가입자 재산건강보험료는 1억 원 공제 후 재산과표에 국민건강보험법 시행령 별표 4(60등급) 점수×211.5원×12개월을 적용해 계산했습니다. 건강보험료 월 하한(2026년 20,160원)은 반영하지 않았습니다."
      : "[추정] 지역가입자 재산건강보험료는 재산과표(1억 공제 후)×0.14% 간편 추정입니다. 실제 보험료는 재산등급 점수×211.5원×12개월(국민건강보험법 시행령 §44② · 별표 4)이라 과표 10억 원 이하에서는 추정보다 크게 나옵니다(과표 3억 원: 추정 42만 원, 실제 약 173만 원). 건강보험료 월 하한(2026년 20,160원)도 반영하지 않았습니다.",
    is2027
      ? "5년 누적표는 2027.1.1 시행 요율(국민연금 10.0%, 배당 Gross-up 11%, 선택한 업무용승용차 감가상각비 한도)이 5년간 유지된다고 가정한 시산입니다(2028년 이후 국민연금 단계적 인상분 미반영)."
      : "5년 누적표는 2026년 요율·세율이 5년간 그대로라고 가정한 값입니다. 2027년부터 달라지는 국민연금 보험료율(9.5% → 10.0%), 배당 Gross-up(2027.1.1 이후 지급분 11%), 업무용승용차 감가상각비 한도(2027.1.1 이후 취득·임차분 700만 원, 전기·수소전기차 1,000만 원 — 그 전 취득·임차분은 800만 원)는 반영하지 않았습니다.",
    "업무용승용차 손금불산입은 법인 쪽에만 반영했습니다. 복식부기의무자인 개인사업자에게도 같은 규제(소득세법 §33조의2)가 있지만 개인 쪽에는 넣지 않았고, 감가상각비 한도초과액을 이월해 손금에 넣는 효과와 업무 외 사용분의 귀속자 소득처분에 따른 세금도 계산하지 않았습니다.",
    "부동산을 법인으로 옮길 때의 양도소득세(이월과세 포함)와 과밀억제권역 취득세 중과는 이 도구가 계산하지 않습니다.",
    `본 계산은 ${corpBasisLabel} 의사결정 보조 시뮬레이션이며, 실제 법인전환 전 순자산가액·과밀억제권역 해당 여부·5년 출구전략을 회계사와 최종 검토하세요.`,
  ];
  return finish("corp-conversion", v, run, view, ["ind", "corp", "init", "payback"], statutes, cautions);
}

/* ==========================================================================
 * 시뮬레이터 03: 비상장주식 보충적 평가 · 자기주식 3안 · 상속세 분할 · 연부연납
 * ========================================================================== */

/** 사전증여 행별 과세표준·산출세액(수증자별 1회 증여, 일반 증여재산공제 전액 사용 가능, 특례 없음 가정) */
export function calcPriorGiftRows(rows) {
  return rows.map((r) => {
    const rel = PRIOR_GIFT_RELATIONS.find((o) => o.value === r.relation);
    const taxBase = Math.max(0, r.amount - rel.deduction);
    return { relation: r.relation, amount: r.amount, deduction: rel.deduction, taxBase, tax: calcGiftInheritanceTax(taxBase).tax };
  });
}

function evaluateUnlistedStock(v, missing) {
  const run = createRun("unlisted-stock", missing);
  const { gate, calc, req, items } = run;
  const R = RATES_2026;

  gate("g.timing", "거래 시점", [], () => timingCheck(run, v));

  const is2027 = v.timing === "2027이후";

  // ---- A. 보충적 평가 ----
  gate("g.val", "비상장주식 평가 조건", ["g.timing"], () => {
    const m = req([
      "netIncome1", "netIncome2", "netIncome3", "totalShares", "heldShares",
      "netAssetValue", "totalAssetValue", "bookAssetTotal", "realEstateValue", "otherStockValue",
      "under3YearsOrLiquidating", "companySize", "isMajorShareholder", "majorPremiumExempt",
      "treasuryShares", "treasuryHoldingPurpose", "equityForGoodwill",
    ]);
    if (m) return m;
    const tShares = v.hasTreasuryShares === true ? v.treasuryShares : 0;
    if (tShares >= v.totalShares) {
      return needInput("법인 보유 자기주식 수는 발행주식총수보다 작아야 합니다(유효 발행주식수 최소 1주).");
    }
    if (v.heldShares > v.totalShares - tShares) {
      return needInput(
        tShares > 0
          ? "평가대상 보유주식수가 유효 발행주식수(발행주식총수 − 자기주식 수)보다 많습니다."
          : "평가대상 보유주식수가 발행주식총수보다 많습니다."
      );
    }
    // 상증세법 시행령 §55①: 순자산가액 = 총자산가액 − 부채총액(≥0)이므로 순자산가액이 총자산가액을 넘을 수 없다
    if (v.netAssetValue > v.totalAssetValue) return needInput("법인 순자산가액(총자산 − 부채)이 총자산가액보다 큽니다. 두 금액을 다시 확인해 주세요.");
    // 부동산 비율과 주식 비율은 기준이 달라(장부가액 / 상증세법 평가액) 각각의 분모와 따로 비교한다
    if (v.realEstateValue > v.bookAssetTotal) return needInput("보유 부동산 등 가액이 부동산 비율 판정용 자산총액보다 큽니다. 두 금액을 같은 기준(세무상 장부가액, 토지·건물은 기준시가가 더 크면 기준시가)으로 다시 확인해 주세요.");
    if (v.otherStockValue > v.totalAssetValue) return needInput("보유 타법인 주식등 가액이 총자산가액(상증세법 평가액)보다 큽니다.");
    if (v.companySize === "일반" && v.isMajorShareholder === true && v.majorPremiumExempt === "불확실") {
      return outOfScope("일반기업 최대주주 할증 배제 여부(상증령 §53⑧ — 3년 계속 법인세법상 결손·신고기한 내 청산 확정 등)는 법인세 신고서와 청산 결의로 확인해야 해 평가액을 계산하지 않습니다.");
    }
    return null;
  });
  calc("val", "1주당 보충적 평가액", ["g.val"], () => {
    const liquidating = v.under3YearsOrLiquidating === true;
    const isRemaining3Yr = liquidating && v.isRemaining3YrCharter === true;
    const hasIncomeInputs =
      typeof v.netIncome1 === "number" && typeof v.netIncome2 === "number" && typeof v.netIncome3 === "number";
    const tSharesBig = BigInt(v.hasTreasuryShares === true ? v.treasuryShares : 0);
    const totalSharesBig = BigInt(v.totalShares);
    const effectiveSharesBig = totalSharesBig - tSharesBig;
    const treasuryAsAsset = v.hasTreasuryShares === true && v.treasuryHoldingPurpose === "처분목적" && tSharesBig > 0n;
    const denomSharesBig = treasuryAsAsset ? totalSharesBig : effectiveSharesBig;

    const wSumBig = hasIncomeInputs
      ? BigInt(Math.trunc(v.netIncome1)) * 3n + BigInt(Math.trunc(v.netIncome2)) * 2n + BigInt(Math.trunc(v.netIncome3))
      : 0n;
    const weightedNetIncome = !liquidating && hasIncomeInputs ? Number(wSumBig / 6n) : null;
    // 국고금 관리법 §47② · 별지 서식: 1주당 순손익가치 = (가중합계 ÷ (6 × 주식수)) ÷ 환원율(10%), 원 미만 버림(중간 반올림 없음)
    const incomeValueBig = !liquidating && hasIncomeInputs && wSumBig > 0n ? (wSumBig * 10n) / (6n * denomSharesBig) : 0n;
    const incomeValuePerShare = !liquidating && hasIncomeInputs ? Number(incomeValueBig) : null;

    // 부동산 비율: 장부가액 기준 자산총액(소득세법 시행령 §158④) / 주식 비율: 상증세법 평가액 기준 총자산
    const bookAssetBig = BigInt(Math.trunc(v.bookAssetTotal));
    const realEstateBig = BigInt(Math.trunc(v.realEstateValue));
    const totalAssetBig = BigInt(Math.trunc(v.totalAssetValue));
    const otherStockBig = BigInt(Math.trunc(v.otherStockValue));
    const is80RealEstate = bookAssetBig > 0n && realEstateBig * 100n >= bookAssetBig * 80n;
    const is80Stock = totalAssetBig > 0n && otherStockBig * 100n >= totalAssetBig * 80n;
    const is80Rule = is80RealEstate || is80Stock;
    const is50RealEstate = bookAssetBig > 0n && realEstateBig * 100n >= bookAssetBig * 50n;
    const realEstateRatio = v.bookAssetTotal > 0 ? v.realEstateValue / v.bookAssetTotal : 0;
    const otherStockRatio = v.totalAssetValue > 0 ? v.otherStockValue / v.totalAssetValue : 0;

    // 상증세법 시행령 §55③·§59②·시행규칙 §16②: 영업권 평가액 자동 합산 (선택 시)
    // 제외 사유: §54④1·2호(3년 미만·청산·휴폐업, 단 §54④6호 잔여 존속기한 3년 이내는 제외 사유 아님), §54④3호(부동산 80%↑, 단 §54④5호 주식 80%↑는 제외 사유 아님), 직전 3년 계속 결손
    const goodwillExcluded =
      (liquidating && !isRemaining3Yr) || is80RealEstate || v.has3YrTaxDeficitForGoodwill === true;
    let goodwillAmountBig = 0n;
    if (v.includeGoodwill === true && !goodwillExcluded && hasIncomeInputs && wSumBig > 0n) {
      const eqRawBig = BigInt(Math.trunc(v.equityForGoodwill));
      const eqFlooredBig = eqRawBig > 0n ? eqRawBig : 0n; // 상증세법 기본통칙 63-59…2: 자기자본 음수 시 0원 하한
      const excessScaled60 = 5n * wSumBig - 6n * eqFlooredBig;
      if (excessScaled60 > 0n) {
        goodwillAmountBig = (excessScaled60 * 610510n) / (60n * 161051n);
      }
    }
    const effectiveNavBig = BigInt(Math.trunc(v.netAssetValue)) + goodwillAmountBig;
    const flooredNavBig = effectiveNavBig > 0n ? effectiveNavBig : 0n;

    let navPerShareBig = flooredNavBig / denomSharesBig;
    let nav80FloorBig = (navPerShareBig * 80n) / 100n;
    const earnWeight = is50RealEstate ? 2n : 3n;
    const navWeight = is50RealEstate ? 3n : 2n;
    let weightedAvgBig = !liquidating && hasIncomeInputs
      ? (incomeValueBig * earnWeight + navPerShareBig * navWeight) / 5n
      : 0n;
    let nav100Big = navPerShareBig;
    let proviso80Big = weightedAvgBig > navPerShareBig ? weightedAvgBig : navPerShareBig;
    let standardFlooredBig = weightedAvgBig < nav80FloorBig ? nav80FloorBig : weightedAvgBig;
    let waBeatsNav = weightedAvgBig > navPerShareBig;
    let floorWins = weightedAvgBig < nav80FloorBig;

    if (treasuryAsAsset) {
      // 처분 목적 일시 보유 자기주식: 발행주식총수를 분모로 두고 보유 자기주식 가액(자기주식 수 × 1주당 평가액)을 자산에 가산하는 연립산식(상증령 §54②·§55① · 원 미만 절사 순손익가치 대입)
      const A = effectiveNavBig;
      const E = !liquidating && hasIncomeInputs ? incomeValueBig : 0n;
      let waNum = earnWeight * totalSharesBig * E + navWeight * A;
      let waDen = 5n * totalSharesBig - navWeight * tSharesBig;
      if (A < 0n) {
        const earnNum = earnWeight * E;
        const earnDen = 5n;
        if (earnNum * waDen >= waNum * earnDen) {
          waNum = earnNum;
          waDen = earnDen;
        }
      }
      if (waNum < 0n) {
        waNum = 0n;
      }
      const flNum = A > 0n ? 8n * A : 0n;
      const flDen = 10n * totalSharesBig - 8n * tSharesBig;
      const nvNum = A > 0n ? A : 0n;
      const nvDen = totalSharesBig - tSharesBig;
      const xWa = waNum / waDen;
      const xFloor = flNum / flDen;
      const xNav = nvNum / nvDen;
      waBeatsNav = waNum * nvDen > nvNum * waDen;
      floorWins = waNum * flDen < flNum * waDen;
      nav100Big = xNav;
      proviso80Big = waBeatsNav ? xWa : xNav;
      standardFlooredBig = floorWins ? xFloor : xWa;

      // 처분 목적 자기주식을 주식등 비율(80%) 산식에 포함하는지에 따라 80% 경계가 뒤집히고 평가액도 달라지면 차단
      if (!liquidating && !is80RealEstate && proviso80Big !== standardFlooredBig) {
        const candPrice = is80Stock ? proviso80Big : standardFlooredBig;
        const tVal = tSharesBig * candPrice;
        const D = totalAssetBig + tVal;
        const flips = is80Stock
          ? otherStockBig * 100n < D * 80n
          : D > 0n && (otherStockBig + tVal) * 100n >= D * 80n;
        if (flips) {
          return outOfScope("처분 목적 자기주식 가액을 타법인 주식등 보유비율(80%) 산식에 포함하는지에 따라 평가 산식이 달라져 세무 검토가 필요합니다.");
        }
      }
    }

    // 상증세법 시행령 §54④ 1·2·6호(3년 미만·청산·휴폐업·잔여 존속기한 3년 이내)는 단서(제3호·제5호) 적용 대상이 아니라 순자산가치 100% 단독 평가
    const is80Applied = !liquidating && is80Rule;
    const valuationType = liquidating ? "순자산100%(3년미만/청산/존속기한)" : is80Rule ? "2026개정 80%↑[MAX(가중,순자산)]" : is50RealEstate ? "부동산과다50%↑(2:3)" : "일반법인(3:2)";
    const prePremiumBig = liquidating ? nav100Big : is80Rule ? proviso80Big : standardFlooredBig;
    const prePremiumOldBig = liquidating || is80Rule ? nav100Big : standardFlooredBig;

    if (treasuryAsAsset) {
      const tVal = tSharesBig * prePremiumBig;
      const navRaw = effectiveNavBig + tVal;
      const navTot = navRaw > 0n ? navRaw : 0n;
      navPerShareBig = navTot / totalSharesBig;
      nav80FloorBig = (navTot * 8n) / (10n * totalSharesBig);
      weightedAvgBig = !liquidating && hasIncomeInputs
        ? (earnWeight * incomeValueBig + navWeight * navPerShareBig) / 5n
        : 0n;
      if (liquidating || (is80Rule && !waBeatsNav)) navPerShareBig = prePremiumBig;
      else if (!is80Rule && floorWins) nav80FloorBig = prePremiumBig;
      else if (!liquidating) weightedAvgBig = prePremiumBig;
    }

    const navPerShare = Number(navPerShareBig);
    const weightedAvgPerShare = !liquidating && hasIncomeInputs ? Number(weightedAvgBig) : null;
    const prePremium = Number(prePremiumBig);
    const prePremiumOld = Number(prePremiumOldBig);
    // 상증세법 §63③ · 시행령 §53⑧: 중소·중견기업과 3년 계속 법인세법상 결손·청산 확정 등 배제 사유 해당 법인은 최대주주 할증 제외
    const premiumApplied = v.companySize === "일반" && v.isMajorShareholder === true && v.majorPremiumExempt === "해당없음";
    const finalPriceBig = premiumApplied ? (prePremiumBig * 120n) / 100n : prePremiumBig;
    const oldFinalPriceBig = premiumApplied ? (prePremiumOldBig * 120n) / 100n : prePremiumOldBig;
    const finalPricePerShare = Number(finalPriceBig);
    const oldFinalPricePerShare = Number(oldFinalPriceBig);
    return {
      weightedNetIncome, incomeValuePerShare, navPerShare, goodwillAmount: Number(goodwillAmountBig), goodwillExcluded,
      treasuryShares: Number(tSharesBig), treasuryAsAsset, effectiveShares: Number(effectiveSharesBig),
      realEstateRatio, otherStockRatio, is80Rule, liquidating, is80Applied, valuationType,
      weightedAvgPerShare, prePremium, prePremiumOld, oldFinalPricePerShare, reformDiffPerShare: finalPricePerShare - oldFinalPricePerShare, premiumApplied,
      finalPricePerShare, heldTotalValue: finalPricePerShare * v.heldShares,
      committeeLow: Number((finalPriceBig * 70n) / 100n), committeeHigh: Number((finalPriceBig * 130n) / 100n),
    };
  });

  // ---- B. 자기주식 3안 ----
  gate("g.trade", "자기주식 거래 조건", ["g.timing"], () => {
    const m0 = req(["tradeShares"]);
    if (m0) return m0;
    if (v.tradeShares === 0) return notApplicable("거래 대상 주식수가 0이면 자기주식 3안은 계산하지 않습니다.");
    const m = req(["acqPricePerShare", "otherIncomeBase", "isLargeStockholder", "heldShares"]);
    if (m) return m;
    if (v.tradeShares > v.heldShares) return needInput("거래 대상 주식수가 평가대상 보유주식수보다 많습니다.");
    return null;
  });
  calc("trade", "자기주식 거래가액", ["g.trade", "val"], (get) => {
    const tradeAmount = v.tradeShares * get("val").finalPricePerShare;
    const origCost = v.tradeShares * v.acqPricePerShare;
    return { tradeAmount, origCost, tradeGain: Math.max(0, tradeAmount - origCost) };
  });
  calc("opt1", "① 소각목적 (의제배당)", ["trade"], (get) => {
    const { tradeGain, tradeAmount } = get("trade");
    const grossRate = is2027 ? (v.untaxedSourceNonCancel2027 === true ? 0 : 0.11) : R.divGrossUpRate;
    const natTax = calcDividendNatTax(tradeGain, v.otherIncomeBase, calcIncomeTax(v.otherIncomeBase).tax, grossRate);
    const total = natTax + excelRound(natTax * R.localIncomeTaxRate, 0);
    return { natTax, total, grossUpRate: grossRate, effRate: tradeAmount > 0 ? total / tradeAmount : 0 };
  });
  gate("g.opt2", "처분목적 양도 세율 조건", ["g.trade"], () => {
    if (is2027) {
      return outOfScope("2027.1.1 이후 회사가 주주에게서 직접 사들이는 자기주식은 취득 목적과 관계없이 자기주식의 의제배당 과세 대상(소득세법 §17②1호의2)이므로 처분양도 비교를 계산하지 않습니다.");
    }
    const m = req(["companySize", "heldOverOneYear"]);
    if (m) return m;
    if (v.heldOverOneYear === false) return outOfScope("대주주가 중소기업이 아닌 법인의 주식을 1년 미만 보유하고 양도하면 세율이 달라(소득세법 §104①11호) 이 도구로 계산하지 않습니다.");
    return null;
  });
  calc("opt2", "② 처분목적 (양도소득 — 회사가 2026.12.31까지 취득한 경우)", ["trade", "g.opt2"], (get) => {
    const { tradeGain, tradeAmount } = get("trade");
    const stt = excelRound(tradeAmount * R.sttUnlistedRate, 0);
    // 소득세법 §97①3호 · 시행령 §163⑤1호가목: 증빙이 있는 납부 증권거래세는 양도 필요경비로 차감
    const taxBase = Math.max(0, tradeGain - stt - R.transferBasicDeduction);
    let natTax;
    if (v.isLargeStockholder) {
      natTax = taxBase <= 300_000_000 ? excelRound(taxBase * R.stockLargeRateLow, 0) : 60_000_000 + excelRound((taxBase - 300_000_000) * R.stockLargeRateHigh, 0);
    } else {
      // 소득세법 §104①11호 나목: 대주주 아닌 자 — 중소기업 주식 10%, 그 외(중견 포함) 20%
      natTax = excelRound(taxBase * (v.companySize === "중소" ? R.stockSmallSmeRate : R.stockSmallNonSmeRate), 0);
    }
    const total = natTax + excelRound(natTax * R.localIncomeTaxRate, 0) + stt;
    return { taxBase, natTax, stt, total, effRate: tradeAmount > 0 ? total / tradeAmount : 0 };
  });
  gate("g.opt3", "배우자 증여 조건", ["g.trade"], () => {
    const m = req(["spousePriorGift"]);
    if (m) return m;
    if (v.spousePriorGift === true) return outOfScope("10년 안에 배우자에게 증여한 재산이 있으면 합산과세와 기납부세액공제를 증여 건별 자료로 계산해야 합니다.");
    return null;
  });
  calc("opt3", "③ 배우자 증여(6억 공제) 후 소각 — 증여세", ["trade", "g.opt3"], (get) => {
    const { tradeAmount } = get("trade");
    const giftBase = Math.max(0, tradeAmount - R.spouseGiftDeduction);
    const c = calcGiftInheritanceTax(giftBase);
    const total = Math.max(0, c.tax - excelRound(c.tax * R.reportCreditRate, 0));
    return { giftBase, total, effRate: tradeAmount > 0 ? total / tradeAmount : 0 };
  });
  calc("opt3risk", "배우자 증여 후 소각이 의제배당으로 다시 과세될 때의 추정액", ["opt1", "g.opt3"], (get) => {
    const o = get("opt1");
    return o.total + excelRound(o.natTax * R.underreportPenaltyRate, 0);
  });
  calc("cmp12", "의제배당과 처분양도(2026.12.31까지 취득분)의 세액 차이", ["opt1", "opt2"], (get) => get("opt1").total - get("opt2").total);

  // ---- C. 상속세 ----
  gate("g.inh", "상속세 계산 조건", ["g.timing"], () => {
    // 가업상속공제(상증세법 §18조의2) 적용 예정이면 상속세 과세표준 자체가 달라지므로 상속세·연부연납 모두 차단한다
    if (v.installmentType === "가업(20년)" && v.familyBizInstallmentQualified === "가업상속공제적용") {
      return outOfScope("가업상속공제(상증세법 §18조의2)를 함께 적용하는 경우 상속세 과세표준과 연부연납 대상 세액이 모두 달라지므로 별도 계산이 필요합니다.");
    }
    const m = req(["estateTotal", "debtsAndTaxes", "funeralExpense", "bequestToNonHeir", "spouseAlive", "childrenCount", "hasPredeceasedChild", "ascendantsCount", "hasOtherPersonalDed", "otherPersonalDedAmount", "spouseActualShare", "spouseDividedInTime", "netFinancialAssets", "cohabitingApply", "cohabitingHouseValue", "cohabitingHouseDebt", "cohabitingHeirConfirmed", "hasPriorGifts", "priorGifts", "priorGiftSpecial"]);
    if (m) return m;
    if (v.estateTotal <= 0) return needInput("상속재산 총액은 0보다 커야 합니다.");
    // 상증세법 시행령 §9②: 거주자 장례비용 공제는 직접 장례비 500만~1,000만 원 + 봉안·자연장지 최대 500만 원(합계 500만~1,500만 원)
    if (v.funeralExpense < 5_000_000 || v.funeralExpense > 15_000_000) {
      return needInput("거주자 상속의 장례비용 공제액(상증령 §9②)은 최소 500만 원(실비 500만 원 미만 시 500만 원) 이상, 최대 1,500만 원(장례비 1,000만 + 봉안·자연장지 500만) 이하로 입력해 주세요.");
    }
    if (v.hasPredeceasedChild === true) return outOfScope("먼저 사망했거나 상속결격인 자녀가 있으면 대습상속(민법 §1001·§1003②)으로 상속인 구성과 법정상속분이 달라져 계산하지 않습니다.");
    if (v.spouseAlive === false && v.childrenCount === 0 && !(v.ascendantsCount > 0)) return outOfScope("배우자·자녀·직계존속이 모두 없으면 형제자매 등이 상속인이 되어 공제 구성이 달라집니다.");
    if (v.priorGiftSpecial === true) return outOfScope("재차증여·공제 기사용·세대 생략·특례 증여·수증자 4명 이상·상속인 아닌 사람에 대한 사전증여는 증여 건별 신고 자료로 계산해야 합니다.");
    if (v.debtsAndTaxes > v.estateTotal) return outOfScope("공과금·채무 합계가 상속재산보다 크면 한정승인·상속포기 검토가 먼저입니다.");
    if (v.bequestToNonHeir > v.estateTotal) return needInput("상속인이 아닌 사람에게 유증한 재산이 상속재산 총액보다 큽니다.");
    // 상증세법 §22: 순금융재산가액(금융자산 − 금융채무)은 상속재산 총액을 넘을 수 없다
    if (v.netFinancialAssets > v.estateTotal) return needInput("순금융재산가액이 상속재산 총액보다 큽니다.");
    // 상증세법 시행령 §17①2호: 배우자 법정상속분 한도 기준 재산은 공과금·채무만 차감(장례비 미차감)
    const spouseEstateA = v.estateTotal - v.debtsAndTaxes;
    if (v.spouseAlive === true && !isSoleSpouse(v)) {
      if (v.spouseActualShare + v.bequestToNonHeir > v.estateTotal) return needInput("배우자 실제 분할상속액과 상속인 아닌 사람에 대한 유증의 합이 상속재산 총액보다 큽니다.");
      if (v.spouseActualShare > spouseEstateA) return needInput("배우자 실제 분할상속액(채무 차감 순액 기준)이 공과금·채무 차감 후 상속재산보다 큽니다.");
    }
    if (v.cohabitingApply === true) {
      if (v.cohabitingHeirConfirmed === false) return needInput("동거주택 상속공제는 요건을 갖춘 직계비속 상속인이 그 주택을 상속받아야 합니다(상증세법 §23조의2). 그렇지 않으면 공제 적용을 '아니오'로 바꿔 주세요.");
      if (v.cohabitingHouseValue <= 0) return needInput("동거주택 상속공제를 적용하려면 동거 상속주택가액이 0보다 커야 합니다.");
      if (v.cohabitingHouseDebt > v.cohabitingHouseValue) return needInput("동거주택 담보채무가 주택가액보다 큽니다.");
      // 상증세법 §14·§23조의2①: 주택 담보채무는 전체 공과금·채무 합계(장례비 제외)에 포함되어야 한다
      if (v.cohabitingHouseDebt > v.debtsAndTaxes) return needInput("동거주택 담보채무는 전체 '공과금 · 채무 합계(장례비 제외)' 안에 포함되어야 합니다. 담보채무가 전체 공과금·채무 합계보다 큽니다.");
      // 상증세법 §22·§23조의2: 동거주택(부동산)과 순금융재산(금융자산 − 금융채무)은 서로 다른 구성재산이므로 합계가 총상속재산을 넘을 수 없다
      if (v.cohabitingHouseValue + v.netFinancialAssets > v.estateTotal) return needInput("동거주택 가액과 순금융재산가액의 합이 상속재산 총액보다 큽니다. 재산 구성을 다시 확인해 주세요.");
    }
    if (v.hasPriorGifts === true) {
      const rows = v.priorGifts;
      if (rows.length > PRIOR_GIFT_MAX_ROWS) return outOfScope("사전증여 수증자가 4명 이상이면 계산하지 않습니다.");
      if (rows.some((r) => r.amount <= 0)) return needInput("사전증여 가액은 0보다 커야 합니다.");
      const spouseRows = rows.filter((r) => r.relation === "배우자").length;
      const childRows = rows.filter((r) => r.relation === "성년자녀" || r.relation === "미성년자녀").length;
      const ascRows = rows.filter((r) => r.relation === "직계존속").length;
      if (spouseRows > 1) return needInput("사전증여 행은 서로 다른 사람이어야 합니다. 배우자 행은 1개만 넣을 수 있습니다.");
      if (spouseRows === 1 && v.spouseAlive === false) return needInput("배우자가 없는데 배우자 사전증여 행이 있습니다.");
      if (childRows > v.childrenCount) return needInput("사전증여 행은 서로 다른 사람이어야 합니다. 자녀 행 수가 자녀 수보다 많습니다.");
      if (ascRows > 0 && v.childrenCount > 0) return needInput("자녀가 있으면 직계존속(부모 등)은 법정상속인이 아니므로 5년 내 상속인 외 사전증여에 해당합니다. 아래 특수 사전증여 질문에서 '예'를 선택해 주세요.");
      if (ascRows > (v.ascendantsCount || 0)) return needInput("사전증여 행은 서로 다른 사람이어야 합니다. 직계존속 행 수가 상속인인 직계존속 수보다 많습니다.");
    }
    return null;
  });

  calc("inh.common", "상속세 과세가액·공제 한도", ["g.inh"], () => {
    const gifts = v.hasPriorGifts === true ? calcPriorGiftRows(v.priorGifts) : [];
    const giftAmountSum = gifts.reduce((s, g) => s + g.amount, 0);
    const giftBaseSum = gifts.reduce((s, g) => s + g.taxBase, 0);
    const giftTaxSum = gifts.reduce((s, g) => s + g.tax, 0);
    const spouseGiftBase = gifts.filter((g) => g.relation === "배우자").reduce((s, g) => s + g.taxBase, 0);
    // 상증세법 §13① 후단: 제14조 공과금·장례비·채무 합계가 상속재산을 넘으면 초과액은 0으로 본다
    const netEstate = Math.max(0, v.estateTotal - v.debtsAndTaxes - v.funeralExpense);
    const taxableEstate = netEstate + giftAmountSum; // 상증세법 §13①1호: 상속인 10년 내 사전증여 가산
    // 민법 §1000·§1003·§1009②: 배우자는 직계비속(없으면 직계존속)과 공동상속, 상속분 5할 가산
    const coHeirs = v.childrenCount > 0 ? v.childrenCount : v.ascendantsCount || 0;
    const spouseAlive = v.spouseAlive === true;
    const spouseLegalRatio = spouseAlive ? 1.5 / (1.5 + coHeirs) : 0;
    // 상증세법 §19①1호 · 시행령 §17①2호: A = 상속재산 − 공과금·채무(장례비용 미차감), 한도 = (A − B + C) × D − E
    const spouseEstateA = Math.max(0, v.estateTotal - v.debtsAndTaxes);
    const spouseLegalCap = spouseAlive ? Math.max(0, excelRound((spouseEstateA - v.bequestToNonHeir + giftAmountSum) * spouseLegalRatio, 0) - spouseGiftBase) : 0;
    // 상증세법 §20① · §21①② · 기본통칙 21-0…1: 기초 2억 + 그 밖의 인적공제(자녀 + 미성년·연로·장애인) vs 일괄공제 5억(배우자 단독은 기초+인적만)
    const isSpouseSoleHeir = spouseAlive && coHeirs === 0;
    const extraPersonalDed = v.hasOtherPersonalDed === true ? v.otherPersonalDedAmount : 0;
    const itemizedPersonal = R.basicInheritanceDeduction + R.childDeductionEach * v.childrenCount + extraPersonalDed;
    const lumpSumOrBasic = isSpouseSoleHeir ? itemizedPersonal : Math.max(R.lumpSumDeduction, itemizedPersonal);
    const nfa = v.netFinancialAssets;
    const financialDeduction = nfa <= 20_000_000 ? nfa : nfa <= 100_000_000 ? 20_000_000 : Math.min(excelRound(nfa * R.financialDedRate, 0), R.financialDedCap);
    const cohab = v.cohabitingApply === true;
    const cohabitingDeduction = cohab ? Math.min(v.cohabitingHouseValue - v.cohabitingHouseDebt, R.cohabitingDedCap) : 0;
    // 상증세법 §24: 1호 상속인 아닌 자 유증, 3호(과세가액 5억 초과 시) 가산한 증여재산의 과세표준
    const sec24Cap = taxableEstate <= 500_000_000 ? Math.max(0, taxableEstate - v.bequestToNonHeir) : Math.max(0, taxableEstate - v.bequestToNonHeir - giftBaseSum);
    return {
      gifts, giftAmountSum, giftBaseSum, giftTaxSum, netEstate, spouseEstateA, taxableEstate, spouseAlive, spouseLegalRatio, spouseLegalCap,
      isSpouseSoleHeir, itemizedPersonal, lumpSumOrBasic, financialDeduction, cohabitingDeduction, sec24Cap,
      houseValue: cohab ? v.cohabitingHouseValue : 0,
      giftCreditExcluded: taxableEstate <= 500_000_000, // 상증세법 §28① 단서
    };
  });

  const planCalc = (kind) => (get) => {
    const c = get("inh.common");
    if (!c.spouseAlive && kind !== "actual") return notApplicable("배우자가 없으면 배우자 분할안을 비교하지 않습니다.");
    let spouseDed = 0;
    let spouseShare = 0; // 그 안에서 배우자가 실제로 취득하는 순상속재산 (공제 한도 30억과 구분)
    if (c.spouseAlive) {
      if (c.isSpouseSoleHeir) {
        // 민법 §1003① · 상증세법 §19①: 배우자 단독상속이면 다른 상속인이 없어 순재산(유증 제외) 전액을 배우자가 취득한다.
        // 공제는 §19①2호의 30억 원 한도를 적용하되, 실제 취득재산(2차 상속 기준)은 30억으로 자르지 않는다.
        if (kind === "min") {
          return notApplicable("배우자 단독상속은 공동상속인이 없어 배우자 몫을 5억 원 미만으로 줄이는 분할안이 성립하지 않습니다. 분할기한 내 등기·신고 미이행 시 5억 공제만 적용되는 경우는 '분할기한 내 등기·신고'를 '아니오'로 선택해 확인하세요.");
        }
        const soleNetShare = Math.max(0, c.spouseEstateA - v.bequestToNonHeir);
        spouseShare = soleNetShare;
        spouseDed =
          kind === "actual" && v.spouseDividedInTime === false
            ? R.spouseInhMin
            : Math.max(R.spouseInhMin, Math.min(soleNetShare, c.spouseLegalCap, R.spouseInhMax));
      } else if (kind === "min") {
        spouseDed = R.spouseInhMin;
      } else if (kind === "actual") {
        spouseShare = v.spouseActualShare;
        spouseDed = v.spouseDividedInTime === true ? Math.max(R.spouseInhMin, Math.min(spouseShare, c.spouseLegalCap, R.spouseInhMax)) : R.spouseInhMin;
      } else {
        // 공동상속인 법정상속분 최대안: 공제 상한(30억)과 실제 배분 가능 재산 범위에서 배우자 공제를 최대화하는 분할
        spouseShare = Math.min(c.spouseLegalCap, R.spouseInhMax, Math.max(0, c.spouseEstateA - v.bequestToNonHeir));
        spouseDed = Math.max(R.spouseInhMin, Math.min(spouseShare, c.spouseLegalCap, R.spouseInhMax));
      }
    }
    // 안별 배분 가능성: 배우자 몫 + 상속인 아닌 자 유증 + (동거주택 공제 시) 주택가액이 상속재산을 넘으면 그 안은 성립하지 않는다
    if (spouseShare + v.bequestToNonHeir + c.houseValue > v.estateTotal) {
      return outOfScope(c.houseValue > 0
        ? "이 안의 배우자 몫, 상속인 아닌 사람에 대한 유증, 직계비속이 받는 동거주택 가액의 합이 상속재산 총액을 넘어 동거주택 상속공제와 함께 성립하지 않습니다."
        : "이 안의 배우자 몫과 상속인 아닌 사람에 대한 유증의 합이 상속재산 총액을 넘습니다.");
    }
    const dedSum = c.lumpSumOrBasic + spouseDed + c.financialDeduction + c.cohabitingDeduction;
    const finalDed = Math.min(dedSum, c.sec24Cap);
    const taxBase = Math.max(0, c.taxableEstate - finalDed);
    const calcTax = calcGiftInheritanceTax(taxBase);
    let priorCredit = 0;
    if (c.gifts.length > 0 && !c.giftCreditExcluded && taxBase > 0 && calcTax.tax > 0) {
      // 상증세법 §28②: 총액 한도와 수증자별 한도(상증령 §20의4·§3① — 산출세액 × 각자 증여 과세표준 ÷ 총 과세표준)
      const totalCap = Math.min(c.giftTaxSum, excelRound(calcTax.tax * Math.min(1, c.giftBaseSum / taxBase), 0));
      const perRow = c.gifts.reduce((s, g) => s + Math.min(g.tax, excelRound(calcTax.tax * Math.min(1, g.taxBase / taxBase), 0)), 0);
      if (Math.abs(totalCap - perRow) > c.gifts.length) {
        return outOfScope("사전증여 수증자별 증여세액공제 한도(상증세법 §28② 후단)가 총액 한도와 달라 상속인별 자료로 계산해야 합니다.");
      }
      priorCredit = Math.min(totalCap, perRow);
    }
    const reportCredit = excelRound(Math.max(0, calcTax.tax - priorCredit) * R.reportCreditRate, 0);
    const finalTax = Math.max(0, calcTax.tax - priorCredit - reportCredit);
    // (참고) 2차 상속: 배우자가 받은 재산만 남기고 사망, 일괄공제 5억, 다른 공제·재산 변동 없음 가정
    let sec2Tax = null;
    if (c.spouseAlive && kind !== "min") {
      const raw2 = calcGiftInheritanceTax(Math.max(0, spouseShare - R.lumpSumDeduction)).tax;
      sec2Tax = Math.max(0, raw2 - excelRound(raw2 * R.reportCreditRate, 0));
    }
    return {
      spouseDed, spouseShare, dedSum, finalDed, capTrimmed: Math.max(0, dedSum - finalDed), taxBase,
      calcTax: calcTax.tax, belowFloor: calcTax.belowFloor, priorCredit, reportCredit, finalTax,
      sec2Tax, combined12: sec2Tax === null ? null : finalTax + sec2Tax,
    };
  };
  calc("inh.p1", "안① 배우자 최소공제 5억 (배우자가 받지 않거나 5억 미만)", ["inh.common"], planCalc("min"));
  calc("inh.p2", "안② 입력한 실제 분할", ["inh.common"], planCalc("actual"));
  calc("inh.p3", "안③ 배우자 법정상속분 최대", ["inh.common"], planCalc("max"));

  gate("g.inst", "연부연납 조건", ["g.timing", "g.inh"], () => {
    const m = req(["installmentType", "familyBizInstallmentQualified", "familyBizAssetValue"]);
    if (m) return m;
    if (v.installmentType === "가업(20년)") {
      if (v.familyBizInstallmentQualified === "요건미확인") {
        return outOfScope("중소·중견기업 20년 연부연납 요건(상증령 §68③)을 충족하지 못하거나 확인이 필요한 경우 가업 20년 연부연납을 계산하지 않습니다. 일반 10년 연부연납으로 비교하거나 요건 확인 후 계산하세요.");
      }
      if (v.familyBizInstallmentQualified === "가업상속공제적용") {
        return outOfScope("가업상속공제(상증세법 §18조의2)를 함께 적용하는 경우 상속세 과세표준과 연부연납 대상 세액이 모두 달라지므로 별도 계산이 필요합니다.");
      }
      if (v.familyBizAssetValue <= 0) {
        return needInput("가업 20년 연부연납을 계산하려면 적격 기업상속재산가액이 0보다 커야 합니다(상증령 §68②~④).");
      }
      if (v.familyBizAssetValue > v.estateTotal) {
        return needInput("적격 기업상속재산가액은 상속재산 총액 이하로 입력해 주세요.");
      }
      if (v.familyBizAssetValue + v.bequestToNonHeir > v.estateTotal) {
        return needInput("적격 기업상속재산가액과 상속인 아닌 사람에 대한 유증의 합이 상속재산 총액을 넘습니다.");
      }
      if (v.cohabitingApply === true && v.familyBizAssetValue + v.cohabitingHouseValue + v.bequestToNonHeir > v.estateTotal) {
        return needInput("적격 기업상속재산가액, 동거주택 가액, 상속인 아닌 사람에 대한 유증의 합이 상속재산 총액을 넘습니다.");
      }
    }
    return null;
  });
  calc("inst", "연부연납 (안② 기준)", ["inh.p2", "inh.common", "g.inst"], (get) => {
    const totalTax = get("inh.p2").finalTax;
    const isFamilyBiz = v.installmentType === "가업(20년)";
    const years = isFamilyBiz ? R.installmentYearsFamilyBiz : R.installmentYearsGeneral;
    const count = years + 1;
    // 상증세법 §71①: 납부세액 2,000만 원 초과 시에만 연부연납 신청 가능
    if (totalTax <= R.installmentMinTax) {
      return notApplicable(`안② 상속세 납부세액(${formatKrw(totalTax)})이 2,000만 원 이하라 연부연납 신청 대상이 아닙니다(상증세법 §71①).`);
    }
    // 상증세법 시행령 §68②~④ · 시행규칙 별지 제11호서식 부표 작성방법 7번:
    // 가업 20년 연부연납 대상 세액 = 상속세 납부세액 × 기업상속재산가액 ÷ 총 상속재산가액(§13 가산 사전증여 포함, 가업상속공제 0원 전제)
    const instDenominator = v.estateTotal + get("inh.common").giftAmountSum;
    const bizRatio = isFamilyBiz ? v.familyBizAssetValue / instDenominator : 1;
    const principal = isFamilyBiz ? excelRound(totalTax * bizRatio, 0) : totalTax;
    const generalPrincipal = totalTax - principal;
    if (principal <= R.installmentMinTax) {
      return outOfScope(
        `가업 20년 대상 세액(안② 세액 × 기업재산 비율 ${formatPct(bizRatio, 1)} = ${formatKrw(principal)}, 상증령 §68②)이 2,000만 원 이하라 가업 20년 연부연납 대상이 되지 않습니다. 일반 10년 연부연납으로 비교해 보세요.`
      );
    }
    // 상증세법 §71② 단서 · 시행령 §68①: 각 회분(첫 회~마지막 회 전부) 분할납부 세액이 1,000만 원을 초과해야 한다.
    const baseInstallment = Math.floor(principal / count);
    if (baseInstallment <= R.installmentMinEach) {
      const maxCount = Math.floor(principal / (R.installmentMinEach + 1));
      const maxYears = Math.max(1, Math.min(years - 1, maxCount - 1));
      return outOfScope(
        `${isFamilyBiz ? `가업 20년 대상 세액(${formatKrw(principal)}, 기업재산 비율 ${formatPct(bizRatio, 1)})` : `안② 납부세액(${formatKrw(principal)})`}을 ${v.installmentType}(${count}회)로 나누면 매회 분할납부 세액이 1,000만 원 이하가 되어 상증세법 §71② 단서 요건을 충족하지 않습니다(가능 최장 기간 ${maxYears}년 · ${maxYears + 1}회 이하 — 기간 단축 필요).`
      );
    }
    let prevBeg = principal;
    let prevPay = 0;
    let totalPaid = 0;
    let totalInterest = 0;
    let minPay = Infinity;
    for (let y = 0; y <= years; y += 1) {
      const begBal = y === 0 ? principal : Math.max(0, prevBeg - prevPay);
      const payPrincipal = y === years ? begBal : baseInstallment;
      if (payPrincipal < minPay) minPay = payPrincipal;
      const interest = y === 0 ? 0 : excelRound(begBal * R.installmentInterestRate, 0);
      totalPaid += payPrincipal + interest;
      totalInterest += interest;
      prevBeg = begBal;
      prevPay = payPrincipal;
    }
    if (minPay <= R.installmentMinEach) {
      return outOfScope(`분할 회차 중 1,000만 원 이하 회차가 발생하여 상증세법 §71② 단서 요건을 충족하지 않습니다(기간 단축 필요).`);
    }
    const status = isFamilyBiz && generalPrincipal > 0
      ? `가업 20년 가능 (대상 ${formatManwonShort(principal)} · 비율 ${formatPct(bizRatio, 1)})`
      : "연부연납 가능 (납세담보 필수)";
    return { principal, totalTax, bizRatio, generalPrincipal, years, count, baseInstallment, minPay, status, totalInterest, totalPaid };
  });

  // ---- 표시 ----
  const t = viewTools(items);
  const val = t.ok("val") ? t.val("val") : null;
  const missedDeadline = v.spouseAlive === true && v.spouseDividedInTime === false;
  const maxPlanLabel = missedDeadline ? "법정상속분 최대안 (기한 내 등기·신고 가정)" : "법정상속분 최대안";
  const pf = (x) => formatKrw(x.finalTax);
  const view = {
    badge: val ? { text: val.valuationType, tone: val.reformDiffPerShare > 0 ? "danger" : "ok" } : null,
    headline: val
      ? val.reformDiffPerShare > 0
        ? `최종 1주당 ${formatKrw(val.finalPricePerShare)} — 2026.2.27 개정으로 주당 ${formatKrw(val.reformDiffPerShare)} 상승`
        : `최종 1주당 보충적 평가액 ${formatKrw(val.finalPricePerShare)} (보유지분 ${formatKrw(val.heldTotalValue)})`
      : "일부 항목은 계산하지 않았습니다. 아래 이유를 확인해 주세요.",
    summary: [
      t.note(["trade", "opt1", "opt2"], (tr, a, b) => `자기주식 ${v.tradeShares.toLocaleString("ko-KR")}주(${formatKrw(tr.tradeAmount)}) 거래 시 의제배당 ${formatKrw(a.total)} vs 처분양도 ${formatKrw(b.total)}입니다(처분양도는 회사가 2026.12.31까지 취득한 경우만 해당).`),
      t.note(["inh.p2"], (p) => `상속세(입력한 실제 분할안)는 ${formatKrw(p.finalTax)}입니다.`),
    ].filter(Boolean).join(" "),
    kpis: [
      { label: "최종 1주당 보충적 평가액", value: t.krw("val", (x) => x.finalPricePerShare), tone: val ? (val.reformDiffPerShare > 0 ? "warn" : "optimal") : undefined,
        tag: t.note(["val"], (x) => (x.reformDiffPerShare > 0 ? `구법 대비 +${formatKrw(x.reformDiffPerShare)}` : x.premiumApplied ? "최대주주 +20%" : "할증 배제")),
        sub: t.note(["val"], (x) => `${x.incomeValuePerShare === null ? "순자산 단독평가" : `순손익 ${formatKrw(x.incomeValuePerShare)} / `}순자산 ${formatKrw(x.navPerShare)} (심의위 ${formatKrw(x.committeeLow)}~${formatKrw(x.committeeHigh)})`) },
      { label: "자기주식 세부담 (의제배당 / 처분양도 — 2026.12.31까지 취득분)", value: `${t.krw("opt1", (x) => x.total)} / ${t.krw("opt2", (x) => x.total)}`, tone: "highlight",
        tag: t.note(["cmp12"], (d) => (d >= 0 ? "처분양도 저세부담" : "의제배당 저세부담")),
        sub: t.note(["opt3"], (x) => `배우자증여 형식 ${formatManwonShort(x.total)}`) },
      { label: "상속세 (입력한 실제 분할안)", value: t.krw("inh.p2", (x) => x.finalTax),
        tag: t.note(["inst"], (x) => x.status),
        sub: t.ok("inh.p1") && t.ok("inh.p3")
          ? `최소공제안 ${formatManwonShort(t.val("inh.p1").finalTax)} / ${missedDeadline ? "기한 내 등기·신고 가정" : "법정최대안"} ${formatManwonShort(t.val("inh.p3").finalTax)}`
          : t.ok("inh.p2") && t.ok("inh.common") && t.val("inh.common").isSpouseSoleHeir
          ? `단독상속 취득 ${formatManwonShort(t.val("inh.p2").spouseShare)} · 배우자공제 ${formatManwonShort(t.val("inh.p2").spouseDed)}`
          : "" },
    ],
    tables: [
      {
        title: "비상장주식 보충적 평가",
        headers: [{ label: "항목" }, { label: "값", num: true }],
        rows: [
          row(["평가 유형", t.txt("val", (x) => x.valuationType)]),
          row(["1주당 순손익가치", t.txt("val", (x) => (x.incomeValuePerShare === null ? "해당 없음 (순자산 단독평가)" : formatKrw(x.incomeValuePerShare)))]),
          row(["1주당 순자산가치", t.krw("val", (x) => x.navPerShare)]),
          row([{ text: "최종 1주당 평가액", note: t.note(["val"], (x) => (x.premiumApplied ? "최대주주 할증 20% 포함" : "최대주주 할증 없음")) }, t.krw("val", (x) => x.finalPricePerShare)], "row-total"),
          row(["구법 대비 차이 (1주당)", t.txt("val", (x) => formatSignedKrw(x.reformDiffPerShare))], "row-sub"),
          row(["보유 지분 총 평가액", t.krw("val", (x) => x.heldTotalValue)], "row-sub"),
        ],
      },
      {
        title: "자기주식 3안 세부담 비교",
        headers: [{ label: "항목" }, { label: "① 소각목적 (의제배당)", num: true }, { label: "② 처분목적 (양도소득 — 2026.12.31까지 취득분)", num: true }, { label: "③ 배우자증여 후 소각", num: true }],
        rows: [
          row([{ text: "거래 당시 세액", note: t.note(["trade"], (x) => `거래가액 ${formatKrw(x.tradeAmount)}`) }, t.krw("opt1", (x) => x.total), t.krw("opt2", (x) => x.total), t.krw("opt3", (x) => x.total)], "row-total"),
          row(["거래가액 대비 세부담률", t.txt("opt1", (x) => formatPct(x.effRate, 1)), t.txt("opt2", (x) => formatPct(x.effRate, 1)), t.txt("opt3", (x) => formatPct(x.effRate, 1))], "row-sub"),
          row([{ text: "의제배당으로 다시 과세될 때", note: "실질과세로 재구성되는 경우의 추정액 (과소신고가산세 10%만 포함 · 납부지연가산세와 부정행위 시 40% 가산세 제외)" }, "—", t.krw("opt1", (x) => x.total), t.krw("opt3risk")], "row-sub"),
        ],
      },
      {
        title: "상속세 배우자 분할 3안",
        headers: [{ label: "항목" }, { label: "안① 최소공제 5억", num: true }, { label: "안② 입력한 실제 분할", num: true }, { label: missedDeadline ? "안③ " + maxPlanLabel : "안③ 법정상속분 최대", num: true }],
        rows: [
          row(["배우자 상속공제", t.krw("inh.p1", (x) => x.spouseDed), t.krw("inh.p2", (x) => x.spouseDed), t.krw("inh.p3", (x) => x.spouseDed)]),
          row(["상속세 과세표준", t.krw("inh.p1", (x) => x.taxBase), t.krw("inh.p2", (x) => x.taxBase), t.krw("inh.p3", (x) => x.taxBase)]),
          row(["증여세액공제 (사전증여)", t.krw("inh.p1", (x) => x.priorCredit), t.krw("inh.p2", (x) => x.priorCredit), t.krw("inh.p3", (x) => x.priorCredit)]),
          row([{ text: "1차 상속세 (신고공제 3% 후)", note: t.note(["inh.common"], (c) => `과세가액 ${formatKrw(c.taxableEstate)}`) }, t.txt("inh.p1", pf), t.txt("inh.p2", pf), t.txt("inh.p3", pf)], "row-total"),
          row([{ text: "(참고) 1차 + 2차(배우자 사망 시) 합산", note: "배우자가 받은 재산만 남는다고 본 단순 가정치" }, t.ok("inh.p1") ? "해당 없음" : STATUS_TEXT[items["inh.p1"].status], t.txt("inh.p2", (x) => (x.combined12 === null ? "해당 없음" : formatKrw(x.combined12))), t.txt("inh.p3", (x) => (x.combined12 === null ? "해당 없음" : formatKrw(x.combined12)))], "row-sub"),
          row([{ text: "연부연납 (안② 기준 · 연 3.1%)", note: t.note(["inst"], (x) => x.status) }, t.txt("inst", (x) => `회당 원금 ${formatKrw(x.baseInstallment)}`), t.txt("inst", (x) => `총 가산금 ${formatKrw(x.totalInterest)}`), t.txt("inst", (x) => `총 납부액 ${formatKrw(x.totalPaid)}`)]),
        ],
      },
    ],
    blocked: t.blocked(["val", "trade", "opt1", "opt2", "opt3", "opt3risk", "inh.p1", "inh.p2", "inh.p3", "inst"]),
    alerts: [],
    lines: [
      `1) 비상장주식 보충적 평가: 최종 1주당 ${t.krw("val", (x) => x.finalPricePerShare)} (${t.txt("val", (x) => x.valuationType)})`,
      `   - 보유 지분 총 평가액: ${t.krw("val", (x) => x.heldTotalValue)}`,
      `2) 자기주식 3안: 의제배당(소각) ${t.krw("opt1", (x) => x.total)} / 처분목적 양도(회사가 2026.12.31까지 취득한 경우) ${t.krw("opt2", (x) => x.total)} / 배우자증여 형식 ${t.krw("opt3", (x) => x.total)} (의제배당 재과세 추정 ${t.krw("opt3risk")})`,
      `3) 상속세 배우자 분할 3안: 최소공제 5억안 ${t.txt("inh.p1", pf)} / 입력한 실제 분할안 ${t.txt("inh.p2", pf)} / ${maxPlanLabel} ${t.txt("inh.p3", pf)}`,
      `4) 연부연납(안② 기준, 연 3.1%): ${t.txt("inst", (x) => `${x.status} / 총 가산금 ${formatKrw(x.totalInterest)}`)}`,
    ],
  };

  const al = view.alerts;
  if (val) {
    if (val.is80Applied) {
      al.push({ level: val.reformDiffPerShare > 0 ? "danger" : "warn", tag: "2026개정", title: `부동산/주식 80%↑ 법인 — 2026.2.27 개정 상증령 §54④ 단서 적용 (${formatSignedKrw(val.reformDiffPerShare)}/주)`, body: val.reformDiffPerShare > 0 ? `구법 평가액(${formatKrw(val.oldFinalPricePerShare)}, 순자산 100%${val.premiumApplied ? " + 최대주주 20% 할증" : ""}) 대신 MAX(가중평균, 순자산가치)${val.premiumApplied ? "에 최대주주 20% 할증" : ""}이 적용되어 주당 평가액이 ${formatKrw(val.reformDiffPerShare)} 상승했습니다.` : "부동산·주식 비율 80% 이상 법인으로 MAX(가중평균, 순자산가치)가 적용됩니다." });
    } else {
      const liqNote = val.liquidating && val.is80Rule ? " 사업개시 3년 미만·청산·휴폐업·잔여 존속기한 3년 이내 법인(상증령 §54④1·2·6호)은 80% 보유비율 개정 단서(제3호·제5호)와 무관하게 순자산가치 100% 단독 평가 대상입니다." : "";
      al.push({ level: "ok", tag: "평가유형", title: `${val.valuationType} · 최종 1주당 ${formatKrw(val.finalPricePerShare)}`, body: `${val.incomeValuePerShare === null ? "순자산 단독평가 · " : `순손익가치 ${formatKrw(val.incomeValuePerShare)} · `}순자산가치 ${formatKrw(val.navPerShare)} · 평가심의위 신청 가능 범위(70~130%) ${formatKrw(val.committeeLow)} ~ ${formatKrw(val.committeeHigh)}.${liqNote}` });
    }
    if (val.goodwillAmount > 0) {
      al.push({ level: "info", tag: "영업권합산", title: `영업권 평가액 ${formatKrw(val.goodwillAmount)} 순자산 합산 (상증령 §55③·§59②)`, body: "최근 3년 순손익 가중평균액의 50%에서 자기자본(자본잠식 시 0원 하한, 상증세법 기본통칙 63-59…2)의 10%를 뺀 초과이익에 3년 연금현가계수(10%, 610510/161051)를 적용하여 순자산가액에 더했습니다." });
    } else if (v.includeGoodwill === true && val.goodwillExcluded) {
      al.push({ level: "info", tag: "영업권제외", title: "영업권 평가액 합산 제외 대상 법인 (상증령 §55③ 단서)", body: "사업개시 3년 미만·청산·휴폐업 법인(§54④1·2호), 부동산등 비율 80% 이상 법인(§54④3호), 또는 직전 3년 계속 법인세법상 결손법인은 순자산가액에 영업권 평가액을 합산하지 않습니다." });
    }
    if (val.treasuryShares > 0) {
      al.push({
        level: "info",
        tag: "자기주식",
        title: val.treasuryAsAsset
          ? `처분 목적 자기주식 ${val.treasuryShares.toLocaleString("ko-KR")}주 자산 가산 연립산식 적용`
          : `소각·감자 목적 자기주식 ${val.treasuryShares.toLocaleString("ko-KR")}주 발행주식수 차감 (유효 ${val.effectiveShares.toLocaleString("ko-KR")}주)`,
        body: val.treasuryAsAsset
          ? "일시 보유 후 처분 예정인 자기주식은 발행주식총수를 분모로 유지하고 자기주식 평가액을 법인 자산에 가산하는 연립산식으로 1주당 가액을 계산했습니다(상증령 §54②·§55①)."
          : "소각·자본감소 목적 자기주식은 발행주식총수에서 차감하고 자산가액에도 포함하지 않아 유효 발행주식수를 기준으로 계산했습니다.",
      });
    }
    if (is2027) {
      al.push({
        level: "warn",
        tag: "2027개정",
        title: "2027.1.1 시행 자기주식·자본거래·상장특례 개정 안내",
        body: "① 2027.1.1 이후 회사가 주주에게서 직접 취득하는 자기주식은 취득 목적과 무관하게 의제배당으로 과세되며(소득세법 §17②1호의2, Gross-up 11% · 단 소각·감자 외 비과세 재원 분은 Gross-up 제외 §17③1호의2, 원가 산정 §17④), 법인의 자기주식 처분손익은 익금·손금에서 제외됩니다(법인세법 §17①7호·§20제3호·부칙 §3). ② 자기주식 처분·소각 거래에 증자·감자 불균등 증여의제 규정이 준용됩니다(상증세법 §39③·§39의2②). ③ 해외 증권시장 상장 준비 주식 평가특례가 추가되었습니다(상증세법 §63②4호).",
      });
    }
    const all3Loss = !val.liquidating && v.netIncome1 < 0 && v.netIncome2 < 0 && v.netIncome3 < 0;
    if (val.premiumApplied && (val.liquidating || all3Loss)) {
      const premBody = all3Loss
        ? "직전 3년 순손익이 모두 음수입니다. 법인세법 §14②상 직전 3개 사업연도 계속 결손에 해당하면 최대주주 20% 할증이 배제되므로(상증령 §53⑧1호) '할증 배제 사유' 선택을 확인하세요."
        : "순자산 단독평가 대상(사업개시 3년 미만·청산·휴폐업·잔여 존속기한 3년 이내)으로 선택하셨습니다. 이 중 법정 신고기한 내 청산 확정(상증령 §53⑧6호)이나, 평가기준일 전 3년 이내에 사업을 개시했고 직전 사업연도까지 각 사업연도의 기업회계기준상 영업이익이 모두 0 이하인 경우(§53⑧5호)에 해당하면 20% 할증이 배제되므로 해당 여부를 확인하세요(단순 잔여 존속기한 3년 이내는 별도 배제 사유가 없으면 할증 대상).";
      al.push({ level: "warn", tag: "할증확인", title: "일반기업 최대주주 20% 할증 배제 요건 재확인 (상증령 §53⑧1·5·6호)", body: premBody });
    }
  }
  if (t.ok("trade")) {
    al.push({ level: "danger", tag: "거래리스크", title: t.ok("opt3risk") ? `자기주식 거래 리스크: 배우자 증여 후 단기 소각 적출 시 추징 추정 ${formatKrw(t.val("opt3risk"))}` : "자기주식 거래 리스크: 회사의 취득 시기·목적과 실질에 따라 과세가 달라집니다", body: "① 회사가 소각(자본감소)하려고 사들이는 자기주식의 대가는 의제배당이고(소득세법 §17②1호), 매매로 신고했더라도 취득 뒤 처분 실체가 없으면 거래의 실질에 따라 의제배당으로 다시 과세될 수 있습니다(국세기본법 §14). 2027.1.1 이후 회사가 주주에게서 직접 사들이는 자기주식은 취득 목적과 관계없이 주주의 차익이 의제배당으로 과세됩니다(소득세법 제17조제2항제1호의2, 2026.12.22 개정). 처분 목적 양도소득 비교는 2026.12.31까지 회사가 취득한 경우에만 해당합니다. ② 자기주식 취득은 배당가능이익 한도와 상법 §341의 절차를 지켜야 하고, 취득한 자기주식은 취득일부터 1년 이내에 소각하는 것이 원칙입니다(상법 §341조의4①). 계속 보유하거나 처분하려면 법이 정한 사유(주주 균등 처분, 임직원 보상, 우리사주, 법령상 활용, 정관에 정한 경영상 목적)에 해당하고 자기주식보유처분계획을 매년 주주총회에서 승인받아야 하므로(같은 조 ②·③), 승인된 계획이 없으면 ②안의 처분 목적 전제가 성립하지 않습니다. 절차를 어긴 취득은 효력이 문제되어 지급 대금의 세무상 처리(업무무관 가지급금 해당 여부 등)를 따로 검토해야 합니다. ③ 배우자에게 증여한 뒤 곧바로 소각하는 거래는 실질과세(국세기본법 §14)로 당초 주주의 의제배당으로 재구성될 수 있고, 증여 후 1년 내 양도분에는 주식 이월과세(소득세법 §97조의2)가 적용됩니다. 추징 추정액에는 과소신고가산세 10%만 넣었고, 납부지연가산세와 부정행위 시 40% 가산세는 들어 있지 않습니다(국세기본법 §47조의3① · §47조의4①)." });
  }
  if (t.ok("inh.common")) {
    const c = t.val("inh.common");
    if (c.isSpouseSoleHeir) {
      const soleDedTitle =
        c.itemizedPersonal > R.basicInheritanceDeduction
          ? `상속인이 배우자 한 명뿐 — 일괄공제 5억 원 배제 (기초 2억 + 추가 인적공제 = ${formatManwonShort(c.itemizedPersonal)} 적용)`
          : "상속인이 배우자 한 명뿐 — 일괄공제 5억 원 배제 (기초공제 2억 원만 적용)";
      al.push({ level: "danger", tag: "경보", title: soleDedTitle, body: "자녀 0명·직계존속 0명은 상속인이 배우자 한 명뿐인 경우로 계산합니다. 이때는 일괄공제 5억 원을 고를 수 없고 기초공제 2억 원과 그 밖의 인적공제만 적용됩니다(상증세법 §21② · 기본통칙 21-0…1). 자녀가 있는데 상속을 포기해 배우자가 단독으로 받게 된 경우는 여기에 해당하지 않아 일괄공제(5억 원)를 선택할 수 있으므로, 자녀 수에 상속을 포기한 자녀까지 넣어 다시 계산하세요. 부모 등 직계존속이 상속인이면 '직계존속 수'에 넣어 계산하고, 대습상속인이 있는 경우는 계산 범위 밖입니다." });
    }
    if (c.gifts.length > 0) {
      al.push({ level: "info", tag: "사전증여", title: `사전증여 ${c.gifts.length}건 — 과세표준 합계 ${formatKrw(c.giftBaseSum)}, 증여 당시 산출세액 합계 ${formatKrw(c.giftTaxSum)}`, body: `각 행을 서로 다른 사람이 한 번 받은 증여로 보고 일반 증여재산공제를 전액 적용해 계산했습니다(상증세법 §28① — 증여 당시 산출세액). 증여세액공제는 총액 한도와 수증자별 한도(산출세액 × 각자 증여 과세표준 ÷ 총 과세표준)가 같을 때만 계산합니다.${c.giftCreditExcluded ? " 상속세 과세가액이 5억 원 이하라 증여세액공제는 적용하지 않았습니다(§28① 단서)." : ""}` });
    }
  }
  if (t.ok("inh.p2")) {
    const p = t.val("inh.p2");
    if (p.capTrimmed > 0) al.push({ level: "warn", tag: "한도주의", title: `상증세법 §24 상속공제 종합한도 초과로 ${formatKrw(p.capTrimmed)} 차감`, body: "사전증여 합산액·비상속인 유증으로 인해 상속공제 합계가 종합한도에서 깎였습니다." });
    if (p.belowFloor) al.push({ level: "info", tag: "과세최저한", title: "상속세 과세표준 50만 원 미만 — 상속세를 부과하지 않습니다", body: "상증세법 §25②에 따라 과세표준이 50만 원 미만이면 상속세가 없습니다." });
    if (missedDeadline) al.push({ level: "warn", tag: "기한주의", title: "안②는 분할기한 미준수로 배우자 공제 5억 원을 적용했습니다", body: "상속공제 종합한도 적용 전 금액입니다. 안③은 기한 안에 등기·신고를 마쳤다고 가정한 비교용입니다. 부득이한 사유로 기한을 연장할 수 있는지는 별도로 확인하세요." });
  }
  if (t.ok("inst")) {
    const i = t.val("inst");
    const splitNote = i.generalPrincipal > 0 ? ` (가업 20년 대상 ${formatKrw(i.principal)} · 비율 ${formatPct(i.bizRatio, 1)}; 나머지 일반재산분 ${formatKrw(i.generalPrincipal)}은 일반 10년 한도로 별도 검토)` : "";
    al.push({ level: "info", tag: "연부연납", title: `연부연납 판정: ${i.status} (연 3.1%, ${v.installmentType})`, body: `대상 세액 ${formatKrw(i.principal)} 기준 ${i.count}회 분할 시 총 가산금 ${formatKrw(i.totalInterest)}, 총 납부액 ${formatKrw(i.totalPaid)}입니다.${splitNote}` });
  }

  const statutes = [
    "상속세 및 증여세법 제63조제3항(중소·중견 최대주주 할증 배제) · 시행령 제53조제7항·제8항(3년 계속 결손 · 사업개시 3년 이내 영업이익 0 이하 · 청산 확정 할증 배제)·제54조(2026.2.27 개정 80%↑ MAX · 1·2·6호 단독평가)·제55조·제56조(③·⑤ 증자·감자 시 환산주식수·순손익 조정) · 시행규칙 제17조(환원율 10%)·제17조의3 · 소득세법 시행령 제158조제4항(부동산 비율의 자산총액 — 장부가액 기준, 기획재정부 조세법령운용과-1086) · 기획재정부 재산세제과-943(주식 비율 — 상증세법 평가액)",
    "소득세법 제17조제2항제1호(소각·감자 의제배당)·제1호의2(자기주식 취득 의제배당 — 2027.1.1 이후 회사 취득분, 부칙 <제22151호> 제4조)·제3항(Gross-up 10% — 2026.12.31 이전 지급분. 2027.1.1 이후 지급분은 11%, 법률 제21221호 부칙 제14조)·제94조제1항제3호·제97조·제97조의2·제104조제1항11호 · 시행령 제163조제5항제1호가목(증권거래세 필요경비)·제167조의8(대주주: 본인·특수관계인 합산 4%·10억 원) · 증권거래세법 제8조(0.35%) · 상법 제341조·제341조의4(자기주식 1년 내 소각 원칙 · 보유처분계획 주주총회 승인) · 국세기본법 제14조·제47조의3·제47조의4",
    "상속세 및 증여세법 제13조·제14조·제19조(배우자공제)·제20조제1항(추가 인적공제)·제21조·제22조(금융 2억, 최대주주 주식 제외)·제23조의2(동거주택 6억)·제24조(종합한도)·제25조제2항(과세최저한 50만 원)·제28조(증여세액공제) · 시행령 제3조·제9조②(장례비 500만~1,500만)·제17조(배우자 한도 장례비 미차감)·제20조의4",
    "상속세 및 증여세법 제71조·제72조 · 시행령 제68조(매회 1천만 원 초과 분할 · 가업 20년 기업재산 비율 안분) · 국세기본법 시행규칙 제19조의3(연부연납 가산금 연 3.1%) · 민법 제1000조·제1003조·제1009조",
  ];
  const stockBasisLabel = is2027 ? BASIS_LABEL_2027 : BASIS_LABEL;
  const cautions = [
    "시가 우선 원칙: 평가기준일 전후 6개월(증여 전6~후3월) 내 비상장주식 매매사례가액이 있으면 보충적 평가액보다 우선 적용됩니다.",
    "순자산가액 입력 시 법인 보유 부동산의 시가 평가 차액 및 영업권 평가액(상증령 §59 — 위 자동 계산 선택 가능) 반영 여부를 별도 정밀 검토해야 합니다.",
    "부동산 비율(50%·80%)은 세무상 장부가액 기준 자산총액과 부동산 등 가액(토지·건물은 기준시가가 더 크면 기준시가)으로, 주식 비율(80%)은 상증세법 평가액으로 판정합니다(소득세법 시행령 §158④ · 기획재정부 조세법령운용과-1086 · 재산세제과-943). 다른 기준의 금액을 넣으면 평가 유형이 달라질 수 있습니다.",
    "3개 사업연도 순손익액을 현재 발행주식총수(소각 목적 자기주식 차감 후) 하나로 나눕니다. 최근 3년 안에 증자·감자가 있었으면 각 사업연도 말 주식수를 환산주식수로 바꾸고(상증령 §56③ · 시행규칙 §17조의3⑤) 유상증자·유상감자 금액의 이자율 상당액을 순손익액에 더하거나 빼야 해(상증령 §56⑤) 이 계산과 달라집니다.",
    "사전증여는 수증자별 1회 증여·일반 증여재산공제 전액 사용 가능·특례 없음을 전제로 엔진이 과세표준과 산출세액을 계산합니다. 신고서 금액과 다르면 상담이 필요합니다.",
    is2027
      ? "2차 상속 참고액은 배우자가 받은 재산만 남기고 사망하며 일괄공제 5억 원만 적용된다고 본 단순 가정치입니다. 의제배당에 따른 건강보험료는 별도 확인이 필요합니다(2027년 이후 모드에서는 Gross-up 11% 및 §17③1호의2 제외 선택 반영)."
      : "2차 상속 참고액은 배우자가 받은 재산만 남기고 사망하며 일괄공제 5억 원만 적용된다고 본 단순 가정치입니다. 의제배당에 따른 건강보험료, 2027년 이후 지급 배당(Gross-up 11%)은 기준일 모드에서 계산하지 않습니다.",
    `본 계산은 ${stockBasisLabel} 사전 시뮬레이션이며 신고 확정용이 아닙니다.`,
  ];
  return finish("unlisted-stock", v, run, view, ["val", "opt1", "opt2", "opt3", "inh.p1", "inh.p2", "inh.p3", "inst"], statutes, cautions);
}

/* ==========================================================================
 * 진입점
 * ========================================================================== */

/**
 * @param {string} tabId
 * @param {object} input 화면 입력값. input.schemaVersion 이 엔진의 SCHEMA_VERSION 과 같아야 한다.
 */
export function evaluateTab(tabId, input = {}) {
  const id = normalizeTabId(tabId);
  if (!input || input.schemaVersion !== SCHEMA_VERSION) {
    return invalidResult(id, ["화면과 계산 엔진의 판이 서로 다릅니다. 페이지를 새로고침한 뒤 다시 계산해 주세요."], "version_mismatch");
  }
  const { v, missing, errors } = readInputs(id, input);
  if (errors.length > 0) return invalidResult(id, errors);
  if (id === "corp-conversion") return evaluateCorpConversion(v, missing);
  if (id === "unlisted-stock") return evaluateUnlistedStock(v, missing);
  return evaluateBurdenedGift(v, missing);
}

/** 결과 요약 글(복사용). 화면과 같은 view 에서만 만든다. */
export function formatSummaryText(result) {
  if (!result || !result.valid || !result.view) return "";
  const view = result.view;
  const lines = [
    `[재무해결사 세무 시뮬레이션 결과 요약 | ${result.basisLabel}]`,
    `구분: ${result.tabTitle}`,
    "",
    ...view.lines,
  ];
  if (view.blocked.length > 0) {
    lines.push("", "계산하지 않은 항목");
    for (const b of view.blocked) lines.push(`- ${b.label}: ${b.statusText}${b.reason ? ` (${b.reason})` : ""}`);
  }
  lines.push(
    "",
    `주의: 본 결과는 ${result.basisLabel} 사전 시뮬레이션이며 신고 확정용이 아닙니다. 개별 거래·신고 전 회계사 검토가 필요합니다.`,
    "재무해결사 · https://finance-fixer.net/tax-check/"
  );
  return lines.join("\n");
}
