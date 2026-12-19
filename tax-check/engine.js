/**
 * 재무해결사 무료 세무 시뮬레이터 3종 계산 엔진 (순수 ES 모듈, 외부 의존성 0개)
 * 법령 기준일: 2026-12-18 (법제처 국가법령정보센터 원문 및 엑셀 마스터 시뮬레이터 3종 1원 단위 일치)
 *
 * 1. burdened-gift  : 부담부증여 vs 단순증여 vs 일반양도 3세목 비교 + 10년 이월과세
 * 2. corp-conversion: 개인사업자 vs 법인전환 연간 세부담·2026 4대보험·전환비용·5년 손익분기
 * 3. unlisted-stock : 비상장주식 보충적 평가(2026.2.27 개정) · 자기주식 3안 · 상속분할 · 연부연납(연 3.1%)
 */

export const AS_OF_DATE = "2026-12-18";

const MAX_WON = 1e13; // 10조 원 (IEEE-754 정수 정밀도 안전 범위)
const MAX_SHARES = 1e11;

/**
 * Excel ROUND(value, digits) 호환 반올림 (0에서 먼 쪽으로 반올림 + 15자리 유효숫자 보정)
 */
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

export function formatKrw(amount) {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return "-";
  const rounded = excelRound(amount, 0);
  return `${rounded.toLocaleString("ko-KR")}원`;
}

export function formatSignedKrw(amount) {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return "-";
  const rounded = excelRound(amount, 0);
  if (rounded > 0) return `+${rounded.toLocaleString("ko-KR")}원`;
  return `${rounded.toLocaleString("ko-KR")}원`;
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
  if (abs >= 1e4) {
    return `${sign}${excelRound(abs / 1e4, 0).toLocaleString("ko-KR")}만 원`;
  }
  return `${sign}${excelRound(abs, 0).toLocaleString("ko-KR")}원`;
}

/* ==========================================================================
 * 2026-12-18 현행 세율표 및 고정 상수 (1차 법령 원문)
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

export const RATES_2026 = {
  // 공통
  localIncomeTaxRate: 0.1,
  transferBasicDeduction: 2_500_000,
  oneHomeHighPriceThreshold: 1_200_000_000,
  reportCreditRate: 0.03,
  marriageBirthDeduction: 100_000_000,
  // 2026 확정 4대보험·건보
  healthRateTotal: 0.0719,
  healthRateHalf: 0.03595,
  longTermCareIncomeRate: 0.009448,
  healthMonthlyCap: 4_591_740,
  pensionRateTotal: 0.095,
  pensionRateHalf: 0.0475,
  pensionMonthlyIncomeCap: 6_590_000,
  regionalPropertyApproxRate: 0.0014,
  // 배당·소득세
  divSeparateThreshold: 20_000_000,
  divWithholdingRate: 0.14,
  divGrossUpRate: 0.1,
  personalStdCredit: 70_000,
  // 법인차
  carNoLogGeneral: 15_000_000,
  carNoLogSmallRental: 5_000_000,
  carDeprGeneral: 8_000_000,
  carDeprSmallRental: 4_000_000,
  greenPlateThreshold: 80_000_000,
  // 법인전환 취득세·등록면허세
  corpAcqCommercialGeneral: 0.046,
  corpAcqCommercialRelief50: 0.027,
  corpAcqCommercialOvercrowded: 0.094,
  corpAcqHousingHeavy: 0.134,
  regTaxRateGeneral: 0.0048,
  regTaxRateOvercrowded: 0.0144,
  regTaxMinGeneral: 135_000,
  regTaxMinOvercrowded: 405_000,
  carryoverEstRate: 0.35,
  // 비상장평가·주식·상속·연부연납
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
  installmentMinTax: 20_000_000,
  installmentYearsGeneral: 10,
  installmentYearsFamilyBiz: 20,
  underreportPenaltyRate: 0.1,
};

function calcProgressive(taxBase, brackets) {
  if (!Number.isFinite(taxBase) || taxBase <= 0) {
    return { rate: 0, progressiveDeduction: 0, tax: 0 };
  }
  for (const b of brackets) {
    if (taxBase <= b.max) {
      return {
        rate: b.rate,
        progressiveDeduction: b.deduction,
        tax: excelRound(taxBase * b.rate - b.deduction, 0),
      };
    }
  }
  const last = brackets[brackets.length - 1];
  return {
    rate: last.rate,
    progressiveDeduction: last.deduction,
    tax: excelRound(taxBase * last.rate - last.deduction, 0),
  };
}

export function calcIncomeTax(taxBase) {
  return calcProgressive(taxBase, INCOME_TAX_BRACKETS);
}

export function calcGiftInheritanceTax(taxBase) {
  return calcProgressive(taxBase, GIFT_INHERITANCE_BRACKETS);
}

export function calcCorpTax(taxBase, isSmallRentalCorp = false) {
  return calcProgressive(
    taxBase,
    isSmallRentalCorp ? CORP_TAX_BRACKETS_SMALL_RENTAL : CORP_TAX_BRACKETS_GENERAL
  );
}

/* ==========================================================================
 * 탭 메타데이터 및 대표 프리셋 (엑셀 검증 시나리오 9종 정본)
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

export const TABS = [
  {
    id: "burdened-gift",
    code: "01",
    shortName: "부담부증여 · 단순증여 · 양도",
    title: "부담부증여 vs 단순증여 vs 일반양도 3세목 통합 비교",
    subtitle: "양도소득세(채무안분·12억 안분·다주택 중과) + 증여세 + 유상/무상 취득세 + 10년 이월과세를 한 번에 비교합니다.",
    lawShort: "소득세법 §88·§95·§97의2·§104⑦ · 상증세법 §47·§53 · 지방세법 §11·§13조의2",
    relatedColumns: [RELATED_COLUMNS.burdenedGift, RELATED_COLUMNS.multiHomeAcq],
    presets: [
      {
        label: "조정 1주택 (15억 · 채무 5억)",
        summary: "보유·거주 10년 · 무주택 자녀 · 1주택 12억 안분 적용",
        values: {
          assetType: "주택",
          marketPrice: 1_500_000_000,
          assessedValue: 1_050_000_000,
          acqPrice: 700_000_000,
          expenses: 30_000_000,
          debt: 500_000_000,
          holdingYears: 10,
          residenceYears: 10,
          over85Sqm: false,
          regulatedArea: true,
          donorHomes: 1,
          doneePriorHomes: 0,
          relationship: "성년직계비속",
          priorGiftAmount: 0,
          priorGiftTax: 0,
          marriageBirthDeduction: false,
          heavyTaxExempt: false,
          futureSalePrice: 1_800_000_000,
          donorDeceasedAtSale: false,
          doneeHoldingYears: 3,
        },
      },
      {
        label: "조정 2주택 함정 (12억 · 채무 4억)",
        summary: "양도 +20%p 중과·장특공 0% + 무상취득세 12.4% 동시 발동",
        values: {
          assetType: "주택",
          marketPrice: 1_200_000_000,
          assessedValue: 840_000_000,
          acqPrice: 600_000_000,
          expenses: 20_000_000,
          debt: 400_000_000,
          holdingYears: 8,
          residenceYears: 0,
          over85Sqm: false,
          regulatedArea: true,
          donorHomes: 2,
          doneePriorHomes: 0,
          relationship: "성년직계비속",
          priorGiftAmount: 0,
          priorGiftTax: 0,
          marriageBirthDeduction: false,
          heavyTaxExempt: false,
          futureSalePrice: 1_500_000_000,
          donorDeceasedAtSale: false,
          doneeHoldingYears: 3,
        },
      },
      {
        label: "비조정 상가 (10억 · 채무 4억)",
        summary: "보유 10년 장특공 20% · 유상 4.6% / 무상 4.0% 분할",
        values: {
          assetType: "상가·토지",
          marketPrice: 1_000_000_000,
          assessedValue: 700_000_000,
          acqPrice: 500_000_000,
          expenses: 20_000_000,
          debt: 400_000_000,
          holdingYears: 10,
          residenceYears: 0,
          over85Sqm: true,
          regulatedArea: false,
          donorHomes: 0,
          doneePriorHomes: 0,
          relationship: "성년직계비속",
          priorGiftAmount: 0,
          priorGiftTax: 0,
          marriageBirthDeduction: false,
          heavyTaxExempt: false,
          futureSalePrice: 1_300_000_000,
          donorDeceasedAtSale: false,
          doneeHoldingYears: 3,
        },
      },
    ],
  },
  {
    id: "corp-conversion",
    code: "02",
    shortName: "개인 → 법인전환 손익분기",
    title: "개인사업자 법인전환 세무·4대보험·손익분기 시뮬레이터",
    subtitle: "2026 법인세(+1%p)·소규모 임대법인 단일 20%·2026 확정 건보 7.19%/연금 9.5%·취득세 50% 감면/과밀 9.4%를 반영한 5년 Payback 분석입니다.",
    lawShort: "법인세법 §27조의2·§55① · 법인령 §42② · 조특법 §32 · 지특법 §57조의2④ · 건보령 §44",
    relatedColumns: [RELATED_COLUMNS.multiHomeAcq, RELATED_COLUMNS.burdenedGift, RELATED_COLUMNS.auditCheck],
    presets: [
      {
        label: "일반 제조·서비스 (영업이익 3억 · 비과밀)",
        summary: "상가 10억 50% 감면(2.7%) · 직원 6명 · 손익분기 0.64년",
        values: {
          businessType: "일반",
          operatingProfit: 300_000_000,
          ceoSalary: 100_000_000,
          ceoDividend: 20_000_000,
          controllingShareRatio: 1.0,
          passiveIncomeRatio: 0,
          nonFamilyEmployees: 6,
          overcrowdedZone: false,
          metroExemptBusiness: false,
          propertyType: "상가·토지",
          propertyMarketValue: 1_000_000_000,
          propertyAcqValue: 600_000_000,
          capital: 300_000_000,
          setupCosts: 15_000_000,
          carAcqPrice: 60_000_000,
          carAnnualExpense: 18_000_000,
          carLogKept: false,
          greenPlateAttached: true,
          personalDeduction: 1_500_000,
          regionalPropertyBase: 300_000_000,
          carIncludesDepr: true,
          sincereFilingSubject: false,
        },
      },
      {
        label: "부동산임대 · 과밀 함정 (영업이익 3억 · 1인)",
        summary: "소규모 임대법인 20% 단일 + 과밀 취득세 9.4% + 차량 500/400",
        values: {
          businessType: "부동산임대업",
          operatingProfit: 300_000_000,
          ceoSalary: 80_000_000,
          ceoDividend: 20_000_000,
          controllingShareRatio: 1.0,
          passiveIncomeRatio: 1.0,
          nonFamilyEmployees: 1,
          overcrowdedZone: true,
          metroExemptBusiness: false,
          propertyType: "상가·토지",
          propertyMarketValue: 1_500_000_000,
          propertyAcqValue: 900_000_000,
          capital: 500_000_000,
          setupCosts: 20_000_000,
          carAcqPrice: 70_000_000,
          carAnnualExpense: 15_000_000,
          carLogKept: false,
          greenPlateAttached: true,
          personalDeduction: 1_500_000,
          regionalPropertyBase: 500_000_000,
          carIncludesDepr: true,
          sincereFilingSubject: true,
        },
      },
      {
        label: "IT·컨설팅 무부동산 (영업이익 5억 · SW)",
        summary: "이전 부동산 없음 · 대도시 중과 제외 · 손익분기 0.05년",
        values: {
          businessType: "일반",
          operatingProfit: 500_000_000,
          ceoSalary: 150_000_000,
          ceoDividend: 20_000_000,
          controllingShareRatio: 1.0,
          passiveIncomeRatio: 0,
          nonFamilyEmployees: 4,
          overcrowdedZone: true,
          metroExemptBusiness: true,
          propertyType: "없음",
          propertyMarketValue: 0,
          propertyAcqValue: 0,
          capital: 100_000_000,
          setupCosts: 5_000_000,
          carAcqPrice: 60_000_000,
          carAnnualExpense: 15_000_000,
          carLogKept: false,
          greenPlateAttached: true,
          personalDeduction: 1_500_000,
          regionalPropertyBase: 200_000_000,
          carIncludesDepr: true,
          sincereFilingSubject: true,
        },
      },
    ],
  },
  {
    id: "unlisted-stock",
    code: "03",
    shortName: "비상장주식 평가 · 이익소각 · 상속",
    title: "비상장주식 보충적 평가(2026.2.27 개정) · 이익소각 · 상속분할",
    subtitle: "부동산·주식 80%↑ 법인 2026 개정 평가, 자기주식 의제배당 vs 양도 vs 배우자증여 비교, 상속세 배우자 분할 및 연부연납(연 3.1%)을 산출합니다.",
    lawShort: "상증세법 §19·§21②·§23조의2·§24·§63③·§71 · 상증령 §54④(2026.2.27) · 국기규칙 §19조의3",
    relatedColumns: [RELATED_COLUMNS.burdenedGift, RELATED_COLUMNS.multiHomeAcq, RELATED_COLUMNS.auditCheck],
    presets: [
      {
        label: "일반 중소제조 + 1만주 소각 + 상속 35억",
        summary: "1주당 47,998원 · 의제배당 vs 처분양도 · 배우자+자녀2 동거주택",
        values: {
          netIncome1: 600_000_000,
          netIncome2: 500_000_000,
          netIncome3: 400_000_000,
          totalShares: 100_000,
          heldShares: 50_000,
          netAssetValue: 4_000_000_000,
          totalAssetValue: 8_000_000_000,
          realEstateValue: 2_000_000_000,
          otherStockValue: 0,
          under3YearsOrLiquidating: false,
          isMajorShareholder: true,
          isSmeOrMidsize: true,
          tradeShares: 10_000,
          acqPricePerShare: 5_000,
          otherIncomeBase: 100_000_000,
          isLargeStockholder: true,
          spousePriorGift10yr: 0,
          estateTotal: 3_500_000_000,
          debtsAndFuneral: 200_000_000,
          cohabitingHouseValue: 1_000_000_000,
          cohabitingHouseDebt: 100_000_000,
          cohabitingEligible: true,
          netFinancialAssets: 600_000_000,
          priorGiftHeirs10yr: 500_000_000,
          priorGiftSpouseBase: 0,
          priorGiftTotalBase: 450_000_000,
          // 상증법 §28①: 증여 당시 산출세액(과표 4.5억 × 20% − 1,000만). 신고세액공제 후 납부세액(7,760만)이 아니다.
          priorGiftPaidTax: 80_000_000,
          priorGiftNonHeir5yr: 0,
          spouseAlive: true,
          childrenCount: 2,
          spouseActualShare: 1_200_000_000,
          spouseDividedInTime: true,
          installmentType: "일반(10년)",
        },
      },
      {
        label: "부동산 82% 보유 법인 (2026.2.27 개정 직격)",
        summary: "구법 50,000원 → 현행 72,668원/주 (+45.3%) · 1만주 소각 비교",
        values: {
          netIncome1: 1_200_000_000,
          netIncome2: 1_000_000_000,
          netIncome3: 800_000_000,
          totalShares: 100_000,
          heldShares: 60_000,
          netAssetValue: 5_000_000_000,
          totalAssetValue: 10_000_000_000,
          realEstateValue: 8_200_000_000,
          otherStockValue: 0,
          under3YearsOrLiquidating: false,
          isMajorShareholder: true,
          isSmeOrMidsize: true,
          tradeShares: 10_000,
          acqPricePerShare: 5_000,
          otherIncomeBase: 100_000_000,
          isLargeStockholder: true,
          spousePriorGift10yr: 0,
          estateTotal: 5_000_000_000,
          debtsAndFuneral: 300_000_000,
          cohabitingHouseValue: 0,
          cohabitingHouseDebt: 0,
          cohabitingEligible: false,
          netFinancialAssets: 400_000_000,
          priorGiftHeirs10yr: 0,
          priorGiftSpouseBase: 0,
          priorGiftTotalBase: 0,
          priorGiftPaidTax: 0,
          priorGiftNonHeir5yr: 0,
          spouseAlive: true,
          childrenCount: 2,
          spouseActualShare: 1_800_000_000,
          spouseDividedInTime: true,
          installmentType: "일반(10년)",
        },
      },
      {
        label: "상속인이 배우자뿐 (자녀·직계존속 없음 · 가업 20년)",
        summary: "일괄공제 5억 배제(기초 2억만) 경보 · 가업 20년 연부연납",
        values: {
          netIncome1: 800_000_000,
          netIncome2: 700_000_000,
          netIncome3: 600_000_000,
          totalShares: 100_000,
          heldShares: 80_000,
          netAssetValue: 3_000_000_000,
          totalAssetValue: 6_000_000_000,
          realEstateValue: 1_500_000_000,
          otherStockValue: 0,
          under3YearsOrLiquidating: false,
          isMajorShareholder: true,
          isSmeOrMidsize: true,
          tradeShares: 10_000,
          acqPricePerShare: 10_000,
          otherIncomeBase: 150_000_000,
          isLargeStockholder: true,
          spousePriorGift10yr: 0,
          estateTotal: 4_000_000_000,
          debtsAndFuneral: 200_000_000,
          cohabitingHouseValue: 0,
          cohabitingHouseDebt: 0,
          cohabitingEligible: false,
          netFinancialAssets: 500_000_000,
          priorGiftHeirs10yr: 0,
          priorGiftSpouseBase: 0,
          priorGiftTotalBase: 0,
          priorGiftPaidTax: 0,
          priorGiftNonHeir5yr: 0,
          spouseAlive: true,
          childrenCount: 0,
          spouseActualShare: 2_500_000_000,
          spouseDividedInTime: true,
          installmentType: "가업(20년)",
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
  if (extra.utmCampaign) {
    params.set("utm_campaign", String(extra.utmCampaign).slice(0, 64));
  }
  return `/contact/apply/?${params.toString()}`;
}

/* ==========================================================================
 * 입력 검증 유틸리티
 * ========================================================================== */

function parseNumberField(
  raw,
  {
    label,
    defaultValue = 0,
    min = 0,
    max = MAX_WON,
    integer = false,
  }
) {
  if (raw === null || raw === undefined || raw === "") {
    return { ok: true, value: defaultValue };
  }
  if (typeof raw === "boolean") {
    return { ok: false, error: `${label}에는 숫자만 입력해 주세요.` };
  }
  let n;
  if (typeof raw === "string") {
    const cleaned = raw.replace(/[,\s_]/g, "");
    if (cleaned === "") return { ok: true, value: defaultValue };
    n = Number(cleaned);
  } else if (typeof raw === "number") {
    n = raw;
  } else {
    return { ok: false, error: `${label}에는 숫자만 입력해 주세요.` };
  }

  if (!Number.isFinite(n)) {
    return { ok: false, error: `${label}에 올바른 숫자를 입력해 주세요.` };
  }
  if (n < min) {
    return {
      ok: false,
      error:
        min === 0
          ? `${label}은(는) 0 이상으로 입력해 주세요.`
          : `${label}은(는) ${min.toLocaleString("ko-KR")} 이상으로 입력해 주세요.`,
    };
  }
  if (n > max) {
    return {
      ok: false,
      error: `${label}은(는) ${max.toLocaleString("ko-KR")} 이하로 입력해 주세요.`,
    };
  }
  if (integer && !Number.isInteger(n)) {
    return { ok: false, error: `${label}은(는) 정수로 입력해 주세요.` };
  }
  return { ok: true, value: n };
}

function parseBoolField(raw, defaultValue = false) {
  if (typeof raw === "boolean") return raw;
  if (raw === "예" || raw === "true" || raw === "1" || raw === 1) return true;
  if (raw === "아니오" || raw === "false" || raw === "0" || raw === 0) return false;
  return defaultValue;
}

function invalidResult(tabId, errors) {
  const tab = TAB_MAP[normalizeTabId(tabId)];
  return {
    valid: false,
    tabId: tab.id,
    tabTitle: tab.title,
    asOfDate: AS_OF_DATE,
    errors,
    contactUrl: buildContactUrl(tab.id),
    relatedColumns: tab.relatedColumns,
  };
}

/* ==========================================================================
 * 시뮬레이터 01: 부담부증여 vs 단순증여 vs 일반양도 3세목 비교
 * ========================================================================== */

export function evaluateBurdenedGift(raw = {}) {
  const errors = [];
  const assetType = raw.assetType === "상가·토지" ? "상가·토지" : "주택";
  const relationship = Object.prototype.hasOwnProperty.call(GIFT_DEDUCTIONS, raw.relationship)
    ? raw.relationship
    : "성년직계비속";

  const fMarket = parseNumberField(raw.marketPrice, { label: "증여·양도 시가", defaultValue: 0 });
  const fAssessed = parseNumberField(raw.assessedValue, { label: "시가표준액(공시가격)", defaultValue: 0 });
  const fAcq = parseNumberField(raw.acqPrice, { label: "증여자 당초 취득가액", defaultValue: 0 });
  const fExp = parseNumberField(raw.expenses, { label: "증여자 필요경비 합계", defaultValue: 0 });
  const fDebt = parseNumberField(raw.debt, { label: "인수 채무액", defaultValue: 0 });
  const fHold = parseNumberField(raw.holdingYears, { label: "증여자 보유기간", defaultValue: 0, max: 100, integer: true });
  const fRes = parseNumberField(raw.residenceYears, { label: "증여자 거주기간", defaultValue: 0, max: 100, integer: true });
  const fDonorHomes = parseNumberField(raw.donorHomes, { label: "증여자 보유 주택 수", defaultValue: 1, max: 99, integer: true });
  const fDoneeHomes = parseNumberField(raw.doneePriorHomes, { label: "수증자 취득 전 주택 수", defaultValue: 0, max: 99, integer: true });
  const fPriorAmt = parseNumberField(raw.priorGiftAmount, { label: "10년 내 기증여 과세가액", defaultValue: 0 });
  const fPriorTax = parseNumberField(raw.priorGiftTax, { label: "기납부 증여세 산출세액", defaultValue: 0 });
  const fFutureSale = parseNumberField(raw.futureSalePrice, { label: "10년 내 예상 양도가액", defaultValue: 0 });
  const fDoneeHold = parseNumberField(raw.doneeHoldingYears, { label: "수증자 보유기간", defaultValue: 3, max: 100, integer: true });

  for (const r of [
    fMarket, fAssessed, fAcq, fExp, fDebt, fHold, fRes,
    fDonorHomes, fDoneeHomes, fPriorAmt, fPriorTax, fFutureSale, fDoneeHold,
  ]) {
    if (!r.ok) errors.push(r.error);
  }
  if (errors.length > 0) return invalidResult("burdened-gift", errors);

  const marketPrice = fMarket.value;
  const assessedValue = fAssessed.value;
  const acqPrice = fAcq.value;
  const expenses = fExp.value;
  const debt = fDebt.value;
  const holdingYears = fHold.value;
  const residenceYears = fRes.value;
  const donorHomes = fDonorHomes.value;
  const doneePriorHomes = fDoneeHomes.value;
  const priorGiftAmount = fPriorAmt.value;
  const priorGiftTax = fPriorTax.value;
  const futureSalePrice = fFutureSale.value;
  const doneeHoldingYears = fDoneeHold.value;

  const over85Sqm = parseBoolField(raw.over85Sqm, false);
  const regulatedArea = parseBoolField(raw.regulatedArea, true);
  const marriageBirthDeduction = parseBoolField(raw.marriageBirthDeduction, false);
  const heavyTaxExempt = parseBoolField(raw.heavyTaxExempt, false);
  const donorDeceasedAtSale = parseBoolField(raw.donorDeceasedAtSale, false);

  if (debt > marketPrice) {
    return invalidResult("burdened-gift", [
      "인수 채무액은 증여·양도 시가 이하로 입력해 주세요.",
    ]);
  }

  // 시트 1: 자동 검산 항목
  const netGift = Math.max(0, marketPrice - debt);
  const debtRatio = marketPrice > 0 ? debt / marketPrice : 0;
  const doneeAfterHomes = assetType === "주택" ? doneePriorHomes + 1 : doneePriorHomes;

  // 시트 2: 양도소득세 (채무안분 vs 일반양도 전액)
  const oneHomeExempt =
    assetType === "주택" &&
    donorHomes === 1 &&
    holdingYears >= 2 &&
    (!regulatedArea || residenceYears >= 2);

  const highPriceTaxRatio = oneHomeExempt
    ? marketPrice <= RATES_2026.oneHomeHighPriceThreshold
      ? 0
      : (marketPrice - RATES_2026.oneHomeHighPriceThreshold) / marketPrice
    : 1;

  const heavyApplied =
    assetType === "주택" && regulatedArea && donorHomes >= 2 && !heavyTaxExempt;

  const heavyAddRate = heavyApplied ? (donorHomes >= 3 ? 0.3 : 0.2) : 0;

  let ltRate = 0;
  if (!heavyApplied && holdingYears >= 3) {
    if (assetType === "주택" && donorHomes === 1 && residenceYears >= 2) {
      ltRate = Math.min(0.4, holdingYears * 0.04) + Math.min(0.4, residenceYears * 0.04);
    } else {
      ltRate = Math.min(0.3, holdingYears * 0.02);
    }
  }

  function calcTransfer(isFullSale) {
    const ratio = isFullSale ? 1 : debtRatio;
    const saleAmount = isFullSale ? marketPrice : debt;
    const acqPart = isFullSale ? acqPrice : excelRound(acqPrice * ratio, 0);
    const expPart = isFullSale ? expenses : excelRound(expenses * ratio, 0);
    const totalGain = Math.max(0, saleAmount - acqPart - expPart);
    const taxableGain = excelRound(totalGain * highPriceTaxRatio, 0);
    const ltDeduction = excelRound(taxableGain * ltRate, 0);
    const incomeAmount = Math.max(0, taxableGain - ltDeduction);
    const basicDeduction =
      incomeAmount > 0 ? Math.min(incomeAmount, RATES_2026.transferBasicDeduction) : 0;
    const taxBase = Math.max(0, incomeAmount - basicDeduction);
    const basic = calcIncomeTax(taxBase);
    const heavyTax = excelRound(taxBase * heavyAddRate, 0);
    const nationalTax = basic.tax + heavyTax;
    const localTax = excelRound(nationalTax * RATES_2026.localIncomeTaxRate, 0);
    const totalTax = nationalTax + localTax;

    return {
      ratio,
      saleAmount,
      acqPart,
      expPart,
      totalGain,
      taxableGain,
      ltRate,
      ltDeduction,
      incomeAmount,
      basicDeduction,
      taxBase,
      marginalRate: basic.rate,
      basicTax: basic.tax,
      heavyAddRate,
      heavyTax,
      nationalTax,
      localTax,
      totalTax,
    };
  }

  const transferBurdened = calcTransfer(false);
  const transferDirectSale = calcTransfer(true);

  // 시트 3: 증여세 (부담부 순증여 vs 단순증여 전액)
  const baseGiftDeduction = GIFT_DEDUCTIONS[relationship];
  const marriageBirthDed =
    marriageBirthDeduction &&
    (relationship === "성년직계비속" || relationship === "미성년직계비속")
      ? RATES_2026.marriageBirthDeduction
      : 0;

  function calcGift(isBurdened) {
    const deductedDebt = isBurdened ? debt : 0;
    const netGiftValue = Math.max(0, marketPrice - deductedDebt);
    const taxableValue = netGiftValue + priorGiftAmount;
    const totalDeduction = Math.min(taxableValue, baseGiftDeduction + marriageBirthDed);
    const taxBase = Math.max(0, taxableValue - totalDeduction);
    const calc = calcGiftInheritanceTax(taxBase);
    const priorCredit =
      taxableValue > 0
        ? Math.min(priorGiftTax, excelRound(calc.tax * (priorGiftAmount / taxableValue), 0))
        : 0;
    const reportCredit = excelRound(
      Math.max(0, calc.tax - priorCredit) * RATES_2026.reportCreditRate,
      0
    );
    const finalTax = Math.max(0, calc.tax - priorCredit - reportCredit);

    return {
      deductedDebt,
      netGiftValue,
      taxableValue,
      baseGiftDeduction,
      marriageBirthDed,
      totalDeduction,
      taxBase,
      marginalRate: calc.rate,
      calculatedTax: calc.tax,
      priorCredit,
      reportCredit,
      finalTax,
    };
  }

  const giftBurdened = calcGift(true);
  const giftSimple = calcGift(false);

  // 시트 4: 취득세 (유상 + 무상 이원 세율)
  let paidBaseRate;
  if (assetType !== "주택") {
    paidBaseRate = 0.04;
  } else if (
    (regulatedArea && doneeAfterHomes >= 3) ||
    (!regulatedArea && doneeAfterHomes >= 4)
  ) {
    paidBaseRate = 0.12;
  } else if (
    (regulatedArea && doneeAfterHomes === 2) ||
    (!regulatedArea && doneeAfterHomes === 3)
  ) {
    paidBaseRate = 0.08;
  } else if (marketPrice <= 600_000_000) {
    paidBaseRate = 0.01;
  } else if (marketPrice > 900_000_000) {
    paidBaseRate = 0.03;
  } else {
    paidBaseRate = excelRound((marketPrice * 2 / 300_000_000 - 3) / 100, 4);
  }

  let paidEduRate;
  if (assetType !== "주택") {
    paidEduRate = 0.004;
  } else if (paidBaseRate > 0.03) {
    paidEduRate = 0.004;
  } else {
    paidEduRate = excelRound(paidBaseRate * 0.1, 5);
  }

  let paidAgriRate;
  if (assetType !== "주택") {
    paidAgriRate = 0.002;
  } else if (!over85Sqm) {
    paidAgriRate = 0;
  } else if (paidBaseRate >= 0.12) {
    paidAgriRate = 0.01;
  } else if (paidBaseRate >= 0.08) {
    paidAgriRate = 0.006;
  } else {
    paidAgriRate = 0.002;
  }
  const paidEffectiveRate = paidBaseRate + paidEduRate + paidAgriRate;

  const isImmediateFamily =
    relationship === "배우자" ||
    relationship === "성년직계비속" ||
    relationship === "미성년직계비속" ||
    relationship === "직계존속";

  const isRegulatedGiftHeavy =
    assetType === "주택" &&
    regulatedArea &&
    assessedValue >= 300_000_000 &&
    !(donorHomes === 1 && isImmediateFamily);

  const freeBaseRate = isRegulatedGiftHeavy ? 0.12 : 0.035;
  const freeEduRate = freeBaseRate >= 0.12 ? 0.004 : 0.003;
  let freeAgriRate;
  if (assetType !== "주택") {
    freeAgriRate = 0.002;
  } else if (!over85Sqm) {
    freeAgriRate = 0;
  } else if (freeBaseRate >= 0.12) {
    freeAgriRate = 0.01;
  } else {
    freeAgriRate = 0.002;
  }
  const freeEffectiveRate = freeBaseRate + freeEduRate + freeAgriRate;

  const acqBurdenedPaidBase = excelRound(debt * paidBaseRate, 0);
  const acqBurdenedPaidEdu = excelRound(debt * paidEduRate, 0);
  const acqBurdenedPaidAgri = excelRound(debt * paidAgriRate, 0);
  const acqBurdenedFreeBase = excelRound(netGift * freeBaseRate, 0);
  const acqBurdenedFreeEdu = excelRound(netGift * freeEduRate, 0);
  const acqBurdenedFreeAgri = excelRound(netGift * freeAgriRate, 0);
  const acqBurdenedTotal =
    acqBurdenedPaidBase +
    acqBurdenedPaidEdu +
    acqBurdenedPaidAgri +
    acqBurdenedFreeBase +
    acqBurdenedFreeEdu +
    acqBurdenedFreeAgri;

  const acqSimpleFreeBase = excelRound(marketPrice * freeBaseRate, 0);
  const acqSimpleFreeEdu = excelRound(marketPrice * freeEduRate, 0);
  const acqSimpleFreeAgri = excelRound(marketPrice * freeAgriRate, 0);
  const acqSimpleTotal = acqSimpleFreeBase + acqSimpleFreeEdu + acqSimpleFreeAgri;

  const acqSalePaidBase = excelRound(marketPrice * paidBaseRate, 0);
  const acqSalePaidEdu = excelRound(marketPrice * paidEduRate, 0);
  const acqSalePaidAgri = excelRound(marketPrice * paidAgriRate, 0);
  const acqSaleTotal = acqSalePaidBase + acqSalePaidEdu + acqSalePaidAgri;

  // 3안 합계
  const burdenedTotal = transferBurdened.totalTax + giftBurdened.finalTax + acqBurdenedTotal;
  const simpleTotal = giftSimple.finalTax + acqSimpleTotal;
  const directSaleTotal = transferDirectSale.totalTax + acqSaleTotal;

  const savingsVsSimple = simpleTotal - burdenedTotal;
  const burdenedEffRate = marketPrice > 0 ? burdenedTotal / marketPrice : 0;
  const simpleEffRate = marketPrice > 0 ? simpleTotal / marketPrice : 0;
  const directSaleEffRate = marketPrice > 0 ? directSaleTotal / marketPrice : 0;

  let optimalId = "burdened";
  let optimalLabel = "부담부증여 최적";
  if (burdenedTotal <= simpleTotal && burdenedTotal <= directSaleTotal) {
    optimalId = "burdened";
    optimalLabel = "부담부증여 최저";
  } else if (simpleTotal <= directSaleTotal) {
    optimalId = "simple";
    optimalLabel = "단순증여 최저";
  } else {
    optimalId = "sale";
    optimalLabel = "일반양도 최저 (자금출처 필수)";
  }

  // 시트 5: 10년 이내 양도 시 이월과세 비교
  const coGiftSale = excelRound(futureSalePrice * (1 - debtRatio), 0);
  const coGiftAcqA = excelRound(acqPrice * (1 - debtRatio), 0);
  const coGiftExpA = excelRound(expenses * (1 - debtRatio), 0) + giftBurdened.finalTax;
  const coGiftGainA = Math.max(0, coGiftSale - coGiftAcqA - coGiftExpA);
  const coGiftLtRateA =
    holdingYears + doneeHoldingYears < 3
      ? 0
      : Math.min(0.3, (holdingYears + doneeHoldingYears) * 0.02);
  const coGiftIncA = Math.max(0, coGiftGainA - excelRound(coGiftGainA * coGiftLtRateA, 0));

  const coGiftAcqB = netGift;
  const coGiftGainB = Math.max(0, coGiftSale - coGiftAcqB);
  const coGiftLtRateB =
    doneeHoldingYears < 3 ? 0 : Math.min(0.3, doneeHoldingYears * 0.02);
  const coGiftIncB = Math.max(0, coGiftGainB - excelRound(coGiftGainB * coGiftLtRateB, 0));

  const coPaidSale = futureSalePrice - coGiftSale;
  const coPaidGain = Math.max(0, coPaidSale - debt);
  const coPaidLtRate = coGiftLtRateB;
  const coPaidInc = Math.max(0, coPaidGain - excelRound(coPaidGain * coPaidLtRate, 0));

  const coSumIncA = coGiftIncA + coPaidInc;
  const coSumIncB = coGiftIncB + coPaidInc;
  const coBaseA = Math.max(0, coSumIncA - RATES_2026.transferBasicDeduction);
  const coBaseB = Math.max(0, coSumIncB - RATES_2026.transferBasicDeduction);
  const coNatA = calcIncomeTax(coBaseA).tax;
  const coNatB = calcIncomeTax(coBaseB).tax;
  const coLocalA = excelRound(coNatA * RATES_2026.localIncomeTaxRate, 0);
  const coLocalB = excelRound(coNatB * RATES_2026.localIncomeTaxRate, 0);
  const coTotalA = coNatA + coLocalA;
  const coTotalB = coNatB + coLocalB;
  const coFinalTax =
    donorDeceasedAtSale || relationship === "기타친족"
      ? coTotalB
      : Math.max(coTotalA, coTotalB);
  const coExtraBurden = coFinalTax - coTotalB;

  // 세무함정 자동 경보
  const alerts = [];
  if (heavyApplied) {
    alerts.push({
      level: "danger",
      tag: "경보",
      title: "조정대상지역 다주택 양도세 중과 발동 (2026.5.9 한시배제 만료)",
      body: `기본세율에 ${formatPct(heavyAddRate, 0)}p 가산 및 장기보유특별공제 0%가 적용됩니다(소득세법 §104⑦ · 시행령 §167의3).`,
    });
  } else {
    alerts.push({
      level: "ok",
      tag: "적용",
      title: oneHomeExempt
        ? "1세대 1주택 비과세 · 12억 초과 안분 적용"
        : "일반 누진세율(6~45%) 적용",
      body: oneHomeExempt
        ? `전체 시가 대비 12억 초과 비율(${formatPct(highPriceTaxRatio, 1)})만 과세되며, 장기보유특별공제 ${formatPct(ltRate, 0)}가 반영되었습니다.`
        : `장기보유특별공제 ${formatPct(ltRate, 0)} 및 일반 누진세율(6~45%)이 적용되었습니다.`,
    });
  }

  if (freeBaseRate >= 0.12) {
    alerts.push({
      level: "danger",
      tag: "경보",
      title: `조정대상지역 무상취득세 12% 중과 함정 (실효 ${formatPct(freeEffectiveRate, 1)})`,
      body: "조정대상지역 시가표준액 3억 원 이상 주택을 다주택자(또는 1주택자라도 가족 외)가 증여하면 순증여분·단순증여 전액에 12% 중과가 적용됩니다(지방세법 §13조의2②).",
    });
  }

  if (paidBaseRate >= 0.08) {
    alerts.push({
      level: "danger",
      tag: "경보",
      title: `수증자 유상취득세 다주택 중과 (본세 ${formatPct(paidBaseRate, 0)}, 실효 ${formatPct(paidEffectiveRate, 1)})`,
      body: `수증자 취득 후 주택 수 ${doneeAfterHomes}주택 기준으로 채무 인수분·일반매매에 유상 중과세율이 적용됩니다.`,
    });
  }

  if (assetType === "주택" && debt > 0) {
    alerts.push({
      level: "warn",
      tag: "주의",
      title: "생애최초 주택 취득세 감면 원천 배제 (지특법 §36조의3①)",
      body: "부담부증여는 명문상 생애최초 취득세 감면(최대 200만 원)이 배제됩니다. 일반 유상매매(③안)에서만 12억 이하 요건 충족 시 감면 검토가 가능합니다.",
    });
  }

  if (assetType === "주택" && holdingYears < 2) {
    alerts.push({
      level: "danger",
      tag: "경보",
      title: "보유기간 2년 미만 단기양도 중과 별도 검토 필수 (소득세법 §104①)",
      body: "주택 보유기간 1년 미만 70% · 1~2년 미만 60% 단일세율 적용 여부를 신고 전 반드시 별도 산정해야 합니다.",
    });
  }

  if (debt > 0 && isImmediateFamily) {
    alerts.push({
      level: "warn",
      tag: "사후관리",
      title: "배우자·직계존비속 부담부증여 채무 비인수 추정 (상증세법 §47③)",
      body: "배우자·직계존비속 간 부담부증여는 수증자가 채무를 인수하지 않은 것으로 추정되므로, 금융기관 부채증명·확정일자 임대차계약서·명의변경 약정 등 객관적 자료로 인수 사실을 입증해야 합니다. 인수한 채무의 이자·원금·보증금을 수증자가 자기 자금으로 갚는지도 이후 확인 대상이 될 수 있습니다.",
    });
  }

  if (coExtraBurden > 0) {
    alerts.push({
      level: "warn",
      tag: "이월과세",
      title: `10년 내 ${formatManwonShort(futureSalePrice)} 매도 시 이월과세 추가 부담 ${formatKrw(coExtraBurden)}`,
      body: `이월과세 적용 시 양도세 ${formatKrw(coFinalTax)} vs 미적용(10년 후·사망배제) ${formatKrw(coTotalB)}. 2026.1.1 개정으로 양도 당시 증여자 사망 시 이월과세가 배제됩니다(소득세법 §97조의2).`,
    });
  }

  if (residenceYears > holdingYears) {
    alerts.push({
      level: "info",
      tag: "입력확인",
      title: "거주기간이 보유기간보다 크게 입력되었습니다",
      body: "거주기간은 일반적으로 보유기간 이하입니다. 장기보유특별공제 거주 공제율 산정 시 실제 주민등록·거주 기간을 재확인하세요.",
    });
  }

  const statutes = [
    "소득세법 제88조·제89조·제95조·제97조의2(2026.1.1 증여자 사망 시 이월과세 배제)·제103조·제104조제7항",
    "소득세법 시행령 제160조제1항 후단(1세대 1주택 12억 초과 안분)·제167조의3(2026.5.9 다주택 중과 배제 만료)",
    "상속세 및 증여세법 제26조·제47조(채무 공제·사후관리)·제53조·제53조의2(혼인·출산 1억 추가공제)·제56조·제69조제2항(신고공제 3%)",
    "지방세법 제11조·제13조의2·제151조 · 지방세특례제한법 제36조의3(생애최초 부담부증여 제외) · 농어촌특별세법 제4조·제5조",
  ];

  const cautions = [
    "시가 우선 원칙: 평가기준일 전 6개월~후 3개월 내 매매사례가액·감정평가액이 기준시가보다 우선 적용됩니다.",
    "일반양도(③안)는 세액이 낮더라도 가족 간 저가양도 부당행위계산부인(5%·3억 기준)과 수증자 매수대금 전액 자금출처 입증이 필수입니다.",
    "본 계산은 2026-12-18 현행 법령 기준 사전 시뮬레이션이며, 신고 확정용이 아니므로 등기·신고 전 회계사 개별 검토가 필요합니다.",
  ];

  return {
    valid: true,
    tabId: "burdened-gift",
    tabTitle: TAB_MAP["burdened-gift"].title,
    asOfDate: AS_OF_DATE,
    input: {
      assetType,
      marketPrice,
      assessedValue,
      acqPrice,
      expenses,
      debt,
      holdingYears,
      residenceYears,
      over85Sqm,
      regulatedArea,
      donorHomes,
      doneePriorHomes,
      relationship,
      priorGiftAmount,
      priorGiftTax,
      marriageBirthDeduction,
      heavyTaxExempt,
      futureSalePrice,
      donorDeceasedAtSale,
      doneeHoldingYears,
    },
    derived: {
      netGift,
      debtRatio,
      doneeAfterHomes,
      oneHomeExempt,
      highPriceTaxRatio,
      heavyApplied,
      heavyAddRate,
      ltRate,
      isRegulatedGiftHeavy,
    },
    transfer: {
      burdened: transferBurdened,
      directSale: transferDirectSale,
    },
    gift: {
      burdened: giftBurdened,
      simple: giftSimple,
    },
    acquisition: {
      rates: {
        paidBaseRate,
        paidEduRate,
        paidAgriRate,
        paidEffectiveRate,
        freeBaseRate,
        freeEduRate,
        freeAgriRate,
        freeEffectiveRate,
      },
      burdened: {
        paidBase: acqBurdenedPaidBase,
        paidEdu: acqBurdenedPaidEdu,
        paidAgri: acqBurdenedPaidAgri,
        freeBase: acqBurdenedFreeBase,
        freeEdu: acqBurdenedFreeEdu,
        freeAgri: acqBurdenedFreeAgri,
        total: acqBurdenedTotal,
      },
      simple: {
        freeBase: acqSimpleFreeBase,
        freeEdu: acqSimpleFreeEdu,
        freeAgri: acqSimpleFreeAgri,
        total: acqSimpleTotal,
      },
      directSale: {
        paidBase: acqSalePaidBase,
        paidEdu: acqSalePaidEdu,
        paidAgri: acqSalePaidAgri,
        total: acqSaleTotal,
      },
    },
    summary: {
      burdenedTotal,
      simpleTotal,
      directSaleTotal,
      savingsVsSimple,
      burdenedEffRate,
      simpleEffRate,
      directSaleEffRate,
      doneeCashBurdened: giftBurdened.finalTax + acqBurdenedTotal,
      doneeCashSimple: giftSimple.finalTax + acqSimpleTotal,
      doneeCashSale: acqSaleTotal,
      optimalId,
      optimalLabel,
    },
    carryover: {
      futureSalePrice,
      caseATax: coTotalA,
      caseBTax: coTotalB,
      finalTax: coFinalTax,
      extraBurden: coExtraBurden,
      donorDeceasedAtSale,
      giftSalePart: coGiftSale,
      paidSalePart: coPaidSale,
    },
    alerts,
    statutes,
    cautions,
    relatedColumns: TAB_MAP["burdened-gift"].relatedColumns,
    contactUrl: buildContactUrl("burdened-gift"),
  };
}

/* ==========================================================================
 * 시뮬레이터 02: 개인사업자 법인전환 손익분기
 * ========================================================================== */

export function evaluateCorpConversion(raw = {}) {
  const errors = [];
  const businessType = raw.businessType === "부동산임대업" ? "부동산임대업" : "일반";
  const propertyType =
    raw.propertyType === "없음" || raw.propertyType === "주택" ? raw.propertyType : "상가·토지";

  const fProfit = parseNumberField(raw.operatingProfit, { label: "연간 영업이익", defaultValue: 0 });
  const fSal = parseNumberField(raw.ceoSalary, { label: "대표자 연 급여", defaultValue: 0 });
  const fDiv = parseNumberField(raw.ceoDividend, { label: "대표자 연 배당금", defaultValue: 0 });
  const fShare = parseNumberField(raw.controllingShareRatio, {
    label: "지배주주 등 지분율",
    defaultValue: 1,
    min: 0,
    max: 1,
  });
  const fPassive = parseNumberField(raw.passiveIncomeRatio, {
    label: "임대·이자·배당 매출 비중",
    defaultValue: 0,
    min: 0,
    max: 1,
  });
  const fEmp = parseNumberField(raw.nonFamilyEmployees, {
    label: "비친족 상시근로자 수",
    defaultValue: 0,
    max: 100_000,
    integer: true,
  });
  const fPropVal = parseNumberField(raw.propertyMarketValue, { label: "이전 부동산 시가", defaultValue: 0 });
  const fPropAcq = parseNumberField(raw.propertyAcqValue, { label: "이전 부동산 취득가액", defaultValue: 0 });
  const fCap = parseNumberField(raw.capital, { label: "신설 법인 자본금", defaultValue: 0 });
  const fSetup = parseNumberField(raw.setupCosts, { label: "설립·감정·법무 부대비용", defaultValue: 0 });
  const fCarAcq = parseNumberField(raw.carAcqPrice, { label: "업무용승용차 취득가액", defaultValue: 0 });
  const fCarExp = parseNumberField(raw.carAnnualExpense, { label: "업무용승용차 연간 유지비", defaultValue: 0 });
  const fPersDed = parseNumberField(raw.personalDeduction, { label: "개인 종합소득 인적공제", defaultValue: 1_500_000 });
  const fRegProp = parseNumberField(raw.regionalPropertyBase, { label: "지역건보 재산과표", defaultValue: 0 });

  for (const r of [
    fProfit, fSal, fDiv, fShare, fPassive, fEmp,
    fPropVal, fPropAcq, fCap, fSetup, fCarAcq, fCarExp, fPersDed, fRegProp,
  ]) {
    if (!r.ok) errors.push(r.error);
  }
  if (errors.length > 0) return invalidResult("corp-conversion", errors);

  const operatingProfit = fProfit.value;
  const ceoSalary = fSal.value;
  const ceoDividend = fDiv.value;
  const controllingShareRatio = fShare.value;
  const passiveIncomeRatio = fPassive.value;
  const nonFamilyEmployees = fEmp.value;
  const propertyMarketValue = fPropVal.value;
  const propertyAcqValue = fPropAcq.value;
  const capital = fCap.value;
  const setupCosts = fSetup.value;
  const carAcqPrice = fCarAcq.value;
  const carAnnualExpense = fCarExp.value;
  const personalDeduction = fPersDed.value;
  const regionalPropertyBase = fRegProp.value;

  const overcrowdedZone = parseBoolField(raw.overcrowdedZone, false);
  const metroExemptBusiness = parseBoolField(raw.metroExemptBusiness, false);
  const carLogKept = parseBoolField(raw.carLogKept, false);
  const greenPlateAttached = parseBoolField(raw.greenPlateAttached, true);
  const carIncludesDepr = parseBoolField(raw.carIncludesDepr, true);
  const sincereFilingSubject = parseBoolField(raw.sincereFilingSubject, false);

  // 시트 1: 자동 요건 판정
  const isSmallRentalCorp =
    controllingShareRatio > 0.5 &&
    (businessType === "부동산임대업" || passiveIncomeRatio >= 0.5) &&
    nonFamilyEmployees < 5;
  const isOvercrowdedHeavy = overcrowdedZone && !metroExemptBusiness;
  const canGet50AcqRelief =
    propertyType === "상가·토지" && businessType !== "부동산임대업" && !isOvercrowdedHeavy;

  // 시트 2: 개인사업자 유지
  const indPension =
    excelRound(
      Math.min(operatingProfit / 12, RATES_2026.pensionMonthlyIncomeCap) *
        RATES_2026.pensionRateTotal,
      0
    ) * 12;
  const indHealthIncome =
    excelRound(
      Math.min(
        (operatingProfit / 12) * RATES_2026.healthRateTotal,
        RATES_2026.healthMonthlyCap
      ),
      0
    ) * 12;
  const indHealthProp = excelRound(
    Math.max(
      0,
      Math.min(
        RATES_2026.healthMonthlyCap * 12 - indHealthIncome,
        excelRound(regionalPropertyBase * RATES_2026.regionalPropertyApproxRate, 0)
      )
    ),
    0
  );
  const indHealthSub = indHealthIncome + indHealthProp;
  const indLongTermCare = excelRound(
    indHealthSub * (RATES_2026.longTermCareIncomeRate / RATES_2026.healthRateTotal),
    0
  );
  const indSocialTotal = indPension + indHealthSub + indLongTermCare;

  const indBizIncome = Math.max(0, operatingProfit - indHealthSub - indLongTermCare);
  const indIncomeDed = personalDeduction + indPension;
  const indTaxBase = Math.max(0, indBizIncome - indIncomeDed);
  const indIncomeCalc = calcIncomeTax(indTaxBase);
  const indStdCredit = Math.min(indIncomeCalc.tax, RATES_2026.personalStdCredit);
  const indNatTax = Math.max(0, indIncomeCalc.tax - indStdCredit);
  const indLocalTax = excelRound(indNatTax * RATES_2026.localIncomeTaxRate, 0);
  const indTaxTotal = indNatTax + indLocalTax;
  const indTotalBurden = indTaxTotal + indSocialTotal;
  const indNetCash = operatingProfit - indTotalBurden;

  // 시트 3: 법인전환 (법인 + 대표)
  // A. 업무용승용차
  const carNoLogLimit = isSmallRentalCorp
    ? RATES_2026.carNoLogSmallRental
    : RATES_2026.carNoLogGeneral;
  const carDeprLimit = isSmallRentalCorp
    ? RATES_2026.carDeprSmallRental
    : RATES_2026.carDeprGeneral;
  const carDepr = carIncludesDepr ? excelRound(carAcqPrice / 5, 0) : 0;
  let carDisallowed;
  if (carAcqPrice > RATES_2026.greenPlateThreshold && !greenPlateAttached) {
    carDisallowed = carAnnualExpense;
  } else {
    const noLogExcess = !carLogKept ? Math.max(0, carAnnualExpense - carNoLogLimit) : 0;
    const deprExcess = Math.max(0, carDepr - carDeprLimit);
    carDisallowed = Math.max(noLogExcess, deprExcess);
  }

  // B. 대표이사 4대보험
  const corpPensionEmployer =
    excelRound(
      Math.min(ceoSalary / 12, RATES_2026.pensionMonthlyIncomeCap) *
        RATES_2026.pensionRateHalf,
      0
    ) * 12;
  const corpHealthEmployer =
    excelRound(
      Math.min(
        (ceoSalary / 12) * RATES_2026.healthRateHalf,
        RATES_2026.healthMonthlyCap
      ),
      0
    ) * 12;
  const corpLtcEmployer = excelRound(
    corpHealthEmployer * (RATES_2026.longTermCareIncomeRate / RATES_2026.healthRateTotal),
    0
  );
  const corpSocialEmployer = corpPensionEmployer + corpHealthEmployer + corpLtcEmployer;
  const corpSocialEmployee = corpSocialEmployer;

  let extraHealthDiv = 0;
  let extraLtcDiv = 0;
  if (ceoDividend > RATES_2026.divSeparateThreshold) {
    extraHealthDiv =
      excelRound(
        Math.min(
          ((ceoDividend - RATES_2026.divSeparateThreshold) / 12) *
            RATES_2026.healthRateTotal,
          RATES_2026.healthMonthlyCap
        ),
        0
      ) * 12;
    extraLtcDiv = excelRound(
      extraHealthDiv * (RATES_2026.longTermCareIncomeRate / RATES_2026.healthRateTotal),
      0
    );
  }
  const extraSocialDiv = extraHealthDiv + extraLtcDiv;

  // C. 법인세
  const corpTaxBase = Math.max(0, operatingProfit - ceoSalary - corpSocialEmployer + carDisallowed);
  const corpCalc = calcCorpTax(corpTaxBase, isSmallRentalCorp);
  const corpNatTax = corpCalc.tax;
  const corpLocalTax = excelRound(corpNatTax * RATES_2026.localIncomeTaxRate, 0);
  const corpTaxTotal = corpNatTax + corpLocalTax;

  // D. 대표자 근로소득세
  let earnedDeduction;
  if (ceoSalary <= 5_000_000) {
    earnedDeduction = excelRound(ceoSalary * 0.7, 0);
  } else if (ceoSalary <= 15_000_000) {
    earnedDeduction = 3_500_000 + excelRound((ceoSalary - 5_000_000) * 0.4, 0);
  } else if (ceoSalary <= 45_000_000) {
    earnedDeduction = 7_500_000 + excelRound((ceoSalary - 15_000_000) * 0.15, 0);
  } else if (ceoSalary <= 100_000_000) {
    earnedDeduction = 12_000_000 + excelRound((ceoSalary - 45_000_000) * 0.05, 0);
  } else {
    earnedDeduction = 14_750_000 + excelRound((ceoSalary - 100_000_000) * 0.02, 0);
  }
  earnedDeduction = Math.min(20_000_000, earnedDeduction);

  const ceoIncomeDed = personalDeduction + corpSocialEmployee;
  const ceoSalaryBase = Math.max(0, ceoSalary - earnedDeduction - ceoIncomeDed);
  const ceoSalaryCalc = calcIncomeTax(ceoSalaryBase);

  const creditRaw =
    ceoSalaryCalc.tax <= 1_300_000
      ? excelRound(ceoSalaryCalc.tax * 0.55, 0)
      : 715_000 + excelRound((ceoSalaryCalc.tax - 1_300_000) * 0.3, 0);

  let creditCap;
  if (ceoSalary <= 33_000_000) {
    creditCap = 740_000;
  } else if (ceoSalary <= 70_000_000) {
    creditCap = Math.max(660_000, 740_000 - excelRound((ceoSalary - 33_000_000) * 0.008, 0));
  } else if (ceoSalary <= 120_000_000) {
    creditCap = Math.max(500_000, 660_000 - excelRound((ceoSalary - 70_000_000) * 0.5, 0));
  } else {
    creditCap = Math.max(200_000, 500_000 - excelRound((ceoSalary - 120_000_000) * 0.5, 0));
  }
  const ceoSalaryCredit = Math.min(ceoSalaryCalc.tax, Math.min(creditRaw, creditCap));
  const ceoSalaryNatTax = Math.max(0, ceoSalaryCalc.tax - ceoSalaryCredit);
  const ceoSalaryLocalTax = excelRound(ceoSalaryNatTax * RATES_2026.localIncomeTaxRate, 0);
  const ceoSalaryTotalTax = ceoSalaryNatTax + ceoSalaryLocalTax;

  // D-2. 대표자 배당소득세 (2천만 초과 시 소득세법 §62 비교과세 + Gross-up 10%)
  let divNatTax = 0;
  if (ceoDividend > 0) {
    if (ceoDividend <= RATES_2026.divSeparateThreshold) {
      divNatTax = excelRound(ceoDividend * RATES_2026.divWithholdingRate, 0);
    } else {
      const excess = ceoDividend - RATES_2026.divSeparateThreshold;
      const grossUp = excelRound(excess * RATES_2026.divGrossUpRate, 0);
      const combinedBase = ceoSalaryBase + excess + grossUp;
      const combinedTax = calcIncomeTax(combinedBase).tax;
      const compA =
        combinedTax -
        ceoSalaryCalc.tax +
        excelRound(RATES_2026.divSeparateThreshold * RATES_2026.divWithholdingRate, 0) -
        grossUp;
      const compB = excelRound(ceoDividend * RATES_2026.divWithholdingRate, 0);
      divNatTax = Math.max(compA, compB);
    }
  }
  const divLocalTax = excelRound(divNatTax * RATES_2026.localIncomeTaxRate, 0);
  const divTotalTax = divNatTax + divLocalTax;

  const corpAllTaxes = corpTaxTotal + ceoSalaryTotalTax + divTotalTax;
  const corpAllSocial = corpSocialEmployer + corpSocialEmployee + extraSocialDiv;
  const corpTotalBurden = corpAllTaxes + corpAllSocial;
  const corpRetainedEarnings =
    operatingProfit - ceoSalary - corpSocialEmployer - corpTaxTotal - ceoDividend;

  // 시트 4: 초기 법인전환 비용
  let acqRateTotal = 0;
  let acqRateBase = 0;
  let acqRateEdu = 0;
  let acqRateAgri = 0;
  if (propertyType === "없음") {
    acqRateTotal = 0;
  } else if (propertyType === "주택") {
    acqRateTotal = RATES_2026.corpAcqHousingHeavy;
    acqRateBase = 0.12;
    acqRateEdu = 0.004;
    acqRateAgri = 0.01;
  } else if (isOvercrowdedHeavy) {
    acqRateTotal = RATES_2026.corpAcqCommercialOvercrowded;
    acqRateBase = 0.08;
    acqRateEdu = 0.012;
    acqRateAgri = 0.002;
  } else if (businessType === "부동산임대업") {
    acqRateTotal = RATES_2026.corpAcqCommercialGeneral;
    acqRateBase = 0.04;
    acqRateEdu = 0.004;
    acqRateAgri = 0.002;
  } else {
    acqRateTotal = RATES_2026.corpAcqCommercialRelief50;
    acqRateBase = 0.02;
    acqRateEdu = 0.002;
    acqRateAgri = 0.005;
  }

  const acqTaxTotal = excelRound(propertyMarketValue * acqRateTotal, 0);
  const acqTaxBase = excelRound(propertyMarketValue * acqRateBase, 0);
  const acqTaxEdu = excelRound(propertyMarketValue * acqRateEdu, 0);
  const acqTaxAgri = excelRound(propertyMarketValue * acqRateAgri, 0);

  const regRate = isOvercrowdedHeavy
    ? RATES_2026.regTaxRateOvercrowded
    : RATES_2026.regTaxRateGeneral;
  const regMin = isOvercrowdedHeavy
    ? RATES_2026.regTaxMinOvercrowded
    : RATES_2026.regTaxMinGeneral;
  const regTax = Math.max(regMin, excelRound(capital * regRate, 0));
  const initialConversionCost = acqTaxTotal + regTax + setupCosts;

  const propertyGain =
    propertyType === "없음" ? 0 : Math.max(0, propertyMarketValue - propertyAcqValue);
  const estCarryoverTax = excelRound(propertyGain * RATES_2026.carryoverEstRate, 0);

  // 시트 5: 5년 누적 손익분기
  const annualSaving = indTotalBurden - corpTotalBurden;
  const paybackYears =
    annualSaving <= 0
      ? null
      : initialConversionCost <= 0
      ? 0
      : excelRound(initialConversionCost / annualSaving, 2);

  const schedule = [];
  for (let y = 0; y <= 5; y += 1) {
    const indCum = y * indTotalBurden;
    const corpCum = initialConversionCost + y * corpTotalBurden;
    const annualDiff = y === 0 ? -initialConversionCost : annualSaving;
    const netCum = indCum - corpCum;
    const retainedCum = y * corpRetainedEarnings;
    schedule.push({
      year: y,
      label: y === 0 ? "0년차 (전환시점)" : `${y}년차`,
      indCum,
      corpCum,
      annualDiff,
      netCum,
      achieved: netCum >= 0,
      statusText: y === 0 ? (netCum >= 0 ? "즉시 유리" : "초기비용 발생") : netCum >= 0 ? "회수 완료" : "미달성",
      retainedCum,
    });
  }

  const fiveYearNetSaving = schedule[5].netCum;
  const fiveYearRetained = schedule[5].retainedCum;
  const optimalId = fiveYearNetSaving > 0 ? "corp" : "individual";
  const optimalLabel =
    fiveYearNetSaving > 0
      ? `법인전환 유리 (손익분기 ${paybackYears !== null ? `${paybackYears.toFixed(2)}년` : "-"})`
      : "개인사업자 유지 유리 (5년 내 미회수)";

  // 세무함정 자동 경보
  const alerts = [];
  if (isSmallRentalCorp) {
    alerts.push({
      level: "danger",
      tag: "경보",
      title: "소규모 부동산임대법인 해당 (200억 이하 단일 20% + 차량 500/400 축소)",
      body: "법인령 §42② 3요건(지배주주 50% 초과 · 임대/이자/배당 50%↑ · 비친족 근로자 5명 미만) 충족으로 2억 이하 10% 특례가 배제되고 20%(지방세 포함 22%) 단일세율 및 매년 법인 성실신고확인서 제출 의무가 적용됩니다.",
    });
  } else {
    alerts.push({
      level: "ok",
      tag: "적용",
      title: "2026 일반 법인세율 적용 (2억 이하 10% · 2~200억 20%)",
      body: "2026.1.1 시행 개정 세율(+1%p)이 반영되었습니다. 대표이사 급여를 통한 법인·개인 한계세율 분산 효과를 확인하세요.",
    });
  }

  if (propertyType === "주택") {
    alerts.push({
      level: "danger",
      tag: "치명함정",
      title: "주택 법인전환: 양도세 이월과세 원천 불가 + 법인 취득세 12% 중과(실효 13.4%)",
      body: "조특법 §32① 단서로 주택·주택취득권리는 이월과세가 불가해 개인 양도세가 즉시 과세되며, 법인 주택 취득세 중과가 동시 부과됩니다.",
    });
  } else if (isOvercrowdedHeavy && propertyType !== "없음") {
    alerts.push({
      level: "danger",
      tag: "경보",
      title: "수도권 과밀억제권역 신설 법인 중과 (취득세 9.4% · 등록면허세 3배)",
      body: "대도시 중과 제외 업종(SW·벤처 등)에 해당하지 않으면 신설 법인의 부동산 취득세가 9.4%(본세 8%+교육세 1.2%+농특세 0.2%)로 중과되어 초기 전환비용이 크게 늘어납니다.",
    });
  } else if (businessType === "부동산임대업" && propertyType !== "없음") {
    alerts.push({
      level: "warn",
      tag: "주의",
      title: "부동산임대업은 법인전환 취득세 50% 감면 제외 (실효 4.6% 전액 납부)",
      body: "지특법 §57조의2④에 따라 부동산임대업은 취득세 50% 감면 대상에서 제외됩니다.",
    });
  } else if (canGet50AcqRelief) {
    alerts.push({
      level: "ok",
      tag: "감면가능",
      title: "비과밀 일반 중소기업 취득세 50% 감면 적용 (실효 2.7%, 감면분 농특세 0.4% 포함)",
      body: "2027.12.31까지 현물출자·포괄양수도 전환 시 50% 감면이 가능하나, 취득일로부터 5년 내 처분·임대 전환 시 추징됩니다.",
    });
  }

  if (ceoDividend > RATES_2026.divSeparateThreshold) {
    alerts.push({
      level: "danger",
      tag: "경보",
      title: `연 배당 2,000만 원 초과 → 금융소득종합과세 + 보수외 건보료 ${formatKrw(extraSocialDiv)} 추가`,
      body: "배당이 연 2,000만 원을 초과하면 대표 급여와 합산 과세(Gross-up 10%)되며 초과분에 7.19% 건보료 및 장기요양보험료가 추가 부과됩니다.",
    });
  }

  if (carDisallowed > 0) {
    alerts.push({
      level: "warn",
      tag: "차량주의",
      title: `업무용승용차 손금불산입 ${formatKrw(carDisallowed)} 발생`,
      body:
        carAcqPrice > RATES_2026.greenPlateThreshold && !greenPlateAttached
          ? "취득가 8,000만 원 초과 법인차량 연두색 번호판 미부착으로 차량 관련비용 전액이 손금불산입됩니다(법인령 §50조의2④)."
          : `운행기록부 미작성 한도(${formatManwonShort(carNoLogLimit)}) 또는 연간 감가상각비 한도(${formatManwonShort(carDeprLimit)})를 초과했습니다.`,
    });
  }

  if (sincereFilingSubject || isSmallRentalCorp) {
    alerts.push({
      level: "info",
      tag: "성실신고",
      title: isSmallRentalCorp
        ? "법인 성실신고확인서 매년 제출 의무 (법인세법 §60조의2①1)"
        : "성실신고확인대상 개인 전환 시 전환 후 3년간 법인 성실신고확인서 제출 의무 (§60조의2①2)",
      body: "성실신고확인서 미제출 시 산출세액 5% 가산세 및 세무조사 선정 위험이 있으며, 신고기한은 사업연도 종료 후 4개월 이내로 연장됩니다.",
    });
  }

  alerts.push({
    level: "warn",
    tag: "5년사후관리",
    title: "설립 후 5년 사후관리 및 법인 유보금 인출세금 유의",
    body: "5년 내 폐업·자산 1/2↑ 처분·주식 50%↑ 처분(가족 증여 포함)·감면부동산 임대 전환 시 이월 양도세 및 감면 취득세가 추징됩니다. 법인 누적 유보금은 추후 배당·퇴직금·청산 시 추가 세금이 발생합니다.",
  });

  const statutes = [
    "법인세법 제27조의2(업무용승용차)·제55조제1항(2026.1.1 +1%p 인상)·제60조의2 · 시행령 제42조제2항(소규모 임대법인 20%)·제50조의2",
    "소득세법 제14조·제17조제3항(Gross-up 10%)·제47조·제55조·제59조·제62조(금융소득종합과세 비교산출)",
    "조세특례제한법 제32조(현물출자·사업양수도 양도세 이월과세, 주택 제외) · 지방세특례제한법 제57조의2제4항(50% 감면 ~2027.12.31)",
    "지방세법 제13조제2항(과밀 9.4%)·제28조(등록면허세) · 건보령 제44조(7.19%) · 장요령 제4조(0.9448%) · 국민연금법 부칙 제4조(9.5%)",
  ];

  const cautions = [
    "[추정] 지역가입자 재산건강보험료는 재산과표(1억 공제 후)×0.14% 간편 추정이며, 실제 고지는 60등급 재산점수표×211.5원(2026 확정)으로 산정됩니다.",
    "[추정] 부동산 양도소득세 이월과세 참고액은 실효 35% 가정치이며, 법인 매각 시에는 개인의 장기보유특별공제(최대 30%)가 적용되지 않습니다.",
    "본 계산은 2026-12-18 현행 법령 기준 의사결정 보조 시뮬레이션이며, 실제 법인전환 전 순자산가액·과밀억제권역 해당 여부·5년 출구전략을 회계사와 최종 검토하세요.",
  ];

  return {
    valid: true,
    tabId: "corp-conversion",
    tabTitle: TAB_MAP["corp-conversion"].title,
    asOfDate: AS_OF_DATE,
    input: {
      businessType,
      operatingProfit,
      ceoSalary,
      ceoDividend,
      controllingShareRatio,
      passiveIncomeRatio,
      nonFamilyEmployees,
      overcrowdedZone,
      metroExemptBusiness,
      propertyType,
      propertyMarketValue,
      propertyAcqValue,
      capital,
      setupCosts,
      carAcqPrice,
      carAnnualExpense,
      carLogKept,
      greenPlateAttached,
      personalDeduction,
      regionalPropertyBase,
      carIncludesDepr,
      sincereFilingSubject,
    },
    flags: {
      isSmallRentalCorp,
      isOvercrowdedHeavy,
      canGet50AcqRelief,
    },
    individual: {
      pension: indPension,
      healthIncome: indHealthIncome,
      healthProp: indHealthProp,
      healthSub: indHealthSub,
      longTermCare: indLongTermCare,
      socialTotal: indSocialTotal,
      bizIncome: indBizIncome,
      incomeDed: indIncomeDed,
      taxBase: indTaxBase,
      marginalRate: indIncomeCalc.rate,
      calcTax: indIncomeCalc.tax,
      stdCredit: indStdCredit,
      natTax: indNatTax,
      localTax: indLocalTax,
      taxTotal: indTaxTotal,
      totalBurden: indTotalBurden,
      netCash: indNetCash,
    },
    corporate: {
      carNoLogLimit,
      carDeprLimit,
      carDepr,
      carDisallowed,
      pensionEmployer: corpPensionEmployer,
      healthEmployer: corpHealthEmployer,
      ltcEmployer: corpLtcEmployer,
      socialEmployer: corpSocialEmployer,
      socialEmployee: corpSocialEmployee,
      extraHealthDiv,
      extraLtcDiv,
      extraSocialDiv,
      corpTaxBase,
      corpMarginalRate: corpCalc.rate,
      corpNatTax,
      corpLocalTax,
      corpTaxTotal,
      earnedDeduction,
      ceoSalaryBase,
      ceoSalaryCalcTax: ceoSalaryCalc.tax,
      ceoSalaryCredit,
      ceoSalaryNatTax,
      ceoSalaryLocalTax,
      ceoSalaryTotalTax,
      divNatTax,
      divLocalTax,
      divTotalTax,
      allTaxes: corpAllTaxes,
      allSocial: corpAllSocial,
      totalBurden: corpTotalBurden,
      retainedEarnings: corpRetainedEarnings,
    },
    transition: {
      acqRateTotal,
      acqRateBase,
      acqRateEdu,
      acqRateAgri,
      acqTaxTotal,
      acqTaxBase,
      acqTaxEdu,
      acqTaxAgri,
      regRate,
      regTax,
      setupCosts,
      initialConversionCost,
      propertyGain,
      estCarryoverTax,
    },
    summary: {
      indTotalBurden,
      corpTotalBurden,
      annualSaving,
      initialConversionCost,
      paybackYears,
      fiveYearIndCum: schedule[5].indCum,
      fiveYearCorpCum: schedule[5].corpCum,
      fiveYearNetSaving,
      fiveYearRetained,
      optimalId,
      optimalLabel,
    },
    schedule,
    alerts,
    statutes,
    cautions,
    relatedColumns: TAB_MAP["corp-conversion"].relatedColumns,
    contactUrl: buildContactUrl("corp-conversion"),
  };
}

/* ==========================================================================
 * 시뮬레이터 03: 비상장주식 보충적 평가(2026.2.27) · 이익소각 · 상속분할 · 연부연납
 * ========================================================================== */

export function evaluateUnlistedStock(raw = {}) {
  const errors = [];
  const installmentType =
    raw.installmentType === "가업(20년)" ? "가업(20년)" : "일반(10년)";

  // 순손익액·순자산가액은 결손/자본잠식(음수) 허용
  const fNi1 = parseNumberField(raw.netIncome1, { label: "직전 1차연도(N-1) 순손익액", defaultValue: 0, min: -MAX_WON });
  const fNi2 = parseNumberField(raw.netIncome2, { label: "직전 2차연도(N-2) 순손익액", defaultValue: 0, min: -MAX_WON });
  const fNi3 = parseNumberField(raw.netIncome3, { label: "직전 3차연도(N-3) 순손익액", defaultValue: 0, min: -MAX_WON });
  const fTotalShares = parseNumberField(raw.totalShares, { label: "발행주식총수", defaultValue: 100_000, min: 1, max: MAX_SHARES, integer: true });
  const fHeldShares = parseNumberField(raw.heldShares, { label: "평가대상 보유주식수", defaultValue: 0, min: 0, max: MAX_SHARES, integer: true });
  const fNav = parseNumberField(raw.netAssetValue, { label: "순자산가액", defaultValue: 0, min: -MAX_WON });
  const fTotAsset = parseNumberField(raw.totalAssetValue, { label: "법인 총자산가액", defaultValue: 0 });
  const fRealEst = parseNumberField(raw.realEstateValue, { label: "보유 부동산 등 가액", defaultValue: 0 });
  const fOtherStock = parseNumberField(raw.otherStockValue, { label: "보유 타법인 주식등 가액", defaultValue: 0 });

  const fTradeShares = parseNumberField(raw.tradeShares, { label: "거래 대상 주식수", defaultValue: 0, min: 0, max: MAX_SHARES, integer: true });
  const fAcqPerShare = parseNumberField(raw.acqPricePerShare, { label: "1주당 당초 취득가액", defaultValue: 0 });
  const fOtherInc = parseNumberField(raw.otherIncomeBase, { label: "타 종합소득 과세표준", defaultValue: 0 });
  const fSpousePriorGift = parseNumberField(raw.spousePriorGift10yr, { label: "배우자 10년 내 기증여액", defaultValue: 0 });

  const fEstate = parseNumberField(raw.estateTotal, { label: "상속재산 총액", defaultValue: 0 });
  const fDebts = parseNumberField(raw.debtsAndFuneral, { label: "공과금·장례비·채무 합계", defaultValue: 0 });
  const fCohabVal = parseNumberField(raw.cohabitingHouseValue, { label: "동거 상속주택가액", defaultValue: 0 });
  const fCohabDebt = parseNumberField(raw.cohabitingHouseDebt, { label: "동거주택 담보채무", defaultValue: 0 });
  const fNetFin = parseNumberField(raw.netFinancialAssets, { label: "순금융재산가액", defaultValue: 0 });
  const fPriorHeirs = parseNumberField(raw.priorGiftHeirs10yr, { label: "10년 내 상속인 사전증여액", defaultValue: 0 });
  const fPriorSpouseBase = parseNumberField(raw.priorGiftSpouseBase, { label: "배우자 사전증여 과세표준", defaultValue: 0 });
  const fPriorTotBase = parseNumberField(raw.priorGiftTotalBase, { label: "전체 사전증여 과세표준 합계", defaultValue: 0 });
  const fPriorPaidTax = parseNumberField(raw.priorGiftPaidTax, { label: "합산 사전증여재산의 증여세 산출세액", defaultValue: 0 });
  const fPriorNonHeir = parseNumberField(raw.priorGiftNonHeir5yr, { label: "5년 내 비상속인 사전증여/유증액", defaultValue: 0 });
  const fChildren = parseNumberField(raw.childrenCount, { label: "자녀 수", defaultValue: 0, min: 0, max: 50, integer: true });
  const fSpouseActual = parseNumberField(raw.spouseActualShare, { label: "배우자 실제 분할상속액", defaultValue: 0 });

  for (const r of [
    fNi1, fNi2, fNi3, fTotalShares, fHeldShares, fNav, fTotAsset, fRealEst, fOtherStock,
    fTradeShares, fAcqPerShare, fOtherInc, fSpousePriorGift,
    fEstate, fDebts, fCohabVal, fCohabDebt, fNetFin,
    fPriorHeirs, fPriorSpouseBase, fPriorTotBase, fPriorPaidTax, fPriorNonHeir,
    fChildren, fSpouseActual,
  ]) {
    if (!r.ok) errors.push(r.error);
  }
  if (errors.length > 0) return invalidResult("unlisted-stock", errors);

  const netIncome1 = fNi1.value;
  const netIncome2 = fNi2.value;
  const netIncome3 = fNi3.value;
  const totalShares = fTotalShares.value;
  const heldShares = fHeldShares.value;
  const netAssetValue = fNav.value;
  const totalAssetValue = fTotAsset.value;
  const realEstateValue = fRealEst.value;
  const otherStockValue = fOtherStock.value;
  const under3YearsOrLiquidating = parseBoolField(raw.under3YearsOrLiquidating, false);
  const isMajorShareholder = parseBoolField(raw.isMajorShareholder, true);
  const isSmeOrMidsize = parseBoolField(raw.isSmeOrMidsize, true);

  const tradeShares = fTradeShares.value;
  const acqPricePerShare = fAcqPerShare.value;
  const otherIncomeBase = fOtherInc.value;
  const isLargeStockholder = parseBoolField(raw.isLargeStockholder, true);
  const spousePriorGift10yr = fSpousePriorGift.value;

  const estateTotal = fEstate.value;
  const debtsAndFuneral = fDebts.value;
  const cohabitingHouseValue = fCohabVal.value;
  const cohabitingHouseDebt = fCohabDebt.value;
  const cohabitingEligible = parseBoolField(raw.cohabitingEligible, false);
  const netFinancialAssets = fNetFin.value;
  const priorGiftHeirs10yr = fPriorHeirs.value;
  const priorGiftSpouseBase = fPriorSpouseBase.value;
  const priorGiftTotalBase = fPriorTotBase.value;
  const priorGiftPaidTax = fPriorPaidTax.value;
  const priorGiftNonHeir5yr = fPriorNonHeir.value;
  const spouseAlive = parseBoolField(raw.spouseAlive, true);
  const childrenCount = fChildren.value;
  const spouseActualShare = fSpouseActual.value;
  const spouseDividedInTime = parseBoolField(raw.spouseDividedInTime, true);

  // 시트 2: 보충적 평가 (2026.2.27 개정 상증령 §54④ 단서 반영)
  const weightedNetIncome = excelRound((netIncome1 * 3 + netIncome2 * 2 + netIncome3 * 1) / 6, 0);
  const epsWeighted = totalShares > 0 ? excelRound(weightedNetIncome / totalShares, 0) : 0;
  const incomeValuePerShare = Math.max(0, excelRound(epsWeighted / RATES_2026.capitalizationRate, 0));
  const navPerShare = totalShares > 0 ? Math.max(0, excelRound(netAssetValue / totalShares, 0)) : 0;
  const realEstateRatio = totalAssetValue > 0 ? realEstateValue / totalAssetValue : 0;
  const otherStockRatio = totalAssetValue > 0 ? otherStockValue / totalAssetValue : 0;
  const is80Rule =
    realEstateRatio >= RATES_2026.reform2026RatioThreshold ||
    otherStockRatio >= RATES_2026.reform2026RatioThreshold;
  const is50RealEstate = realEstateRatio >= RATES_2026.realEstateExcessRatio;

  let valuationType;
  if (under3YearsOrLiquidating) {
    valuationType = "순자산100%(3년미만/청산)";
  } else if (is80Rule) {
    valuationType = "2026개정 80%↑[MAX(가중,순자산)]";
  } else if (is50RealEstate) {
    valuationType = "부동산과다50%↑(2:3)";
  } else {
    valuationType = "일반법인(3:2)";
  }

  const weightedAvgPerShare = is50RealEstate
    ? excelRound((incomeValuePerShare * 2 + navPerShare * 3) / 5, 0)
    : excelRound((incomeValuePerShare * 3 + navPerShare * 2) / 5, 0);
  const nav80Floor = excelRound(navPerShare * RATES_2026.navFloorRate, 0);

  const prePremium2026 = under3YearsOrLiquidating
    ? navPerShare
    : is80Rule
    ? Math.max(weightedAvgPerShare, navPerShare)
    : Math.max(weightedAvgPerShare, nav80Floor);

  const prePremiumOld =
    under3YearsOrLiquidating || is80Rule
      ? navPerShare
      : Math.max(weightedAvgPerShare, nav80Floor);

  const reformDiffPerShare = prePremium2026 - prePremiumOld;
  const premiumApplied = isMajorShareholder && !isSmeOrMidsize;
  const finalPricePerShare = premiumApplied
    ? excelRound(prePremium2026 * (1 + RATES_2026.majorShareholderPremium), 0)
    : prePremium2026;
  const heldTotalValue = finalPricePerShare * heldShares;
  const committeeLow = excelRound(finalPricePerShare * 0.7, 0);
  const committeeHigh = excelRound(finalPricePerShare * 1.3, 0);

  // 시트 3: 자기주식 이익소각 vs 처분목적 양도 vs 배우자증여 후 소각
  const tradeAmount = tradeShares * finalPricePerShare;
  const origCost = tradeShares * acqPricePerShare;
  const tradeGain = Math.max(0, tradeAmount - origCost);

  // ① 소각목적 (의제배당)
  let opt1NatTax = 0;
  if (tradeGain > 0) {
    if (tradeGain <= RATES_2026.divSeparateThreshold) {
      opt1NatTax = excelRound(tradeGain * RATES_2026.divWithholdingRate, 0);
    } else {
      const excess = tradeGain - RATES_2026.divSeparateThreshold;
      const grossUp = excelRound(excess * RATES_2026.divGrossUpRate, 0);
      const combinedBase = otherIncomeBase + excess + grossUp;
      const combinedTax = calcIncomeTax(combinedBase).tax;
      const baseOtherTax = calcIncomeTax(otherIncomeBase).tax;
      const compA =
        combinedTax -
        baseOtherTax +
        excelRound(RATES_2026.divSeparateThreshold * RATES_2026.divWithholdingRate, 0) -
        grossUp;
      const compB = excelRound(tradeGain * RATES_2026.divWithholdingRate, 0);
      opt1NatTax = Math.max(compA, compB);
    }
  }
  const opt1LocalTax = excelRound(opt1NatTax * RATES_2026.localIncomeTaxRate, 0);
  const opt1Total = opt1NatTax + opt1LocalTax;
  let opt1ExtraHealth = 0;
  if (tradeGain > RATES_2026.divSeparateThreshold) {
    const h =
      excelRound(
        Math.min(
          ((tradeGain - RATES_2026.divSeparateThreshold) / 12) * RATES_2026.healthRateTotal,
          RATES_2026.healthMonthlyCap
        ),
        0
      ) * 12;
    const ltc = excelRound(h * (RATES_2026.longTermCareIncomeRate / RATES_2026.healthRateTotal), 0);
    opt1ExtraHealth = h + ltc;
  }

  // ② 처분목적 (양도소득)
  const opt2Base = Math.max(0, tradeGain - RATES_2026.transferBasicDeduction);
  let opt2NatTax = 0;
  if (opt2Base > 0) {
    if (isLargeStockholder) {
      opt2NatTax =
        opt2Base <= 300_000_000
          ? excelRound(opt2Base * RATES_2026.stockLargeRateLow, 0)
          : 60_000_000 + excelRound((opt2Base - 300_000_000) * RATES_2026.stockLargeRateHigh, 0);
    } else {
      opt2NatTax = isSmeOrMidsize
        ? excelRound(opt2Base * RATES_2026.stockSmallSmeRate, 0)
        : excelRound(opt2Base * RATES_2026.stockSmallNonSmeRate, 0);
    }
  }
  const opt2LocalTax = excelRound(opt2NatTax * RATES_2026.localIncomeTaxRate, 0);
  const opt2Stt = excelRound(tradeAmount * RATES_2026.sttUnlistedRate, 0);
  const opt2Total = opt2NatTax + opt2LocalTax + opt2Stt;

  // ③ 배우자 증여(6억 공제) 후 소각
  const opt3GiftBase = Math.max(
    0,
    tradeAmount + spousePriorGift10yr - RATES_2026.spouseGiftDeduction
  );
  const opt3GiftCalc = calcGiftInheritanceTax(opt3GiftBase).tax;
  const opt3ReportCredit = excelRound(opt3GiftCalc * RATES_2026.reportCreditRate, 0);
  const opt3FormalTax = Math.max(0, opt3GiftCalc - opt3ReportCredit);
  const opt3SubstanceRiskTax =
    opt1Total + excelRound(opt1NatTax * RATES_2026.underreportPenaltyRate, 0);

  // 시트 4: 상속세 · 배우자 분할 3안
  const netEstate = Math.max(0, estateTotal - debtsAndFuneral);
  const priorGiftSum = priorGiftHeirs10yr + priorGiftNonHeir5yr;
  const taxableEstate = netEstate + priorGiftSum;
  const spouseLegalRatio = !spouseAlive ? 0 : 1.5 / (1.5 + childrenCount);
  const spouseLegalCap = !spouseAlive
    ? 0
    : Math.max(
        0,
        excelRound(
          (netEstate - priorGiftNonHeir5yr + priorGiftHeirs10yr) * spouseLegalRatio,
          0
        ) - priorGiftSpouseBase
      );

  const isSpouseSoleHeir = spouseAlive && childrenCount === 0;
  const lumpSumOrBasic = isSpouseSoleHeir
    ? RATES_2026.basicInheritanceDeduction
    : Math.max(
        RATES_2026.lumpSumDeduction,
        RATES_2026.basicInheritanceDeduction + RATES_2026.childDeductionEach * childrenCount
      );

  let financialDeduction;
  if (netFinancialAssets <= 20_000_000) {
    financialDeduction = netFinancialAssets;
  } else if (netFinancialAssets <= 100_000_000) {
    financialDeduction = 20_000_000;
  } else {
    financialDeduction = Math.min(
      excelRound(netFinancialAssets * RATES_2026.financialDedRate, 0),
      RATES_2026.financialDedCap
    );
  }

  const cohabitingDeduction = cohabitingEligible
    ? Math.min(Math.max(0, cohabitingHouseValue - cohabitingHouseDebt), RATES_2026.cohabitingDedCap)
    : 0;

  const sec24Cap =
    taxableEstate <= 500_000_000
      ? Math.max(0, taxableEstate - priorGiftNonHeir5yr)
      : Math.max(0, taxableEstate - priorGiftNonHeir5yr - priorGiftTotalBase);

  function calcInheritanceScenario(spouseDed, spouseEstateFor2nd) {
    const dedSum = lumpSumOrBasic + spouseDed + financialDeduction + cohabitingDeduction;
    const finalDed = Math.min(dedSum, sec24Cap);
    const capTrimmed = Math.max(0, dedSum - finalDed);
    const taxBase = Math.max(0, taxableEstate - finalDed);
    const calc = calcGiftInheritanceTax(taxBase);
    const priorCredit = Math.min(
      priorGiftPaidTax,
      taxBase > 0 ? excelRound(calc.tax * Math.min(1, priorGiftTotalBase / taxBase), 0) : 0
    );
    const reportCredit = excelRound(
      Math.max(0, calc.tax - priorCredit) * RATES_2026.reportCreditRate,
      0
    );
    const finalTax = Math.max(0, calc.tax - priorCredit - reportCredit);

    // 2차 상속(배우자 사망 시) 참고 추정
    const base2 = Math.max(0, spouseEstateFor2nd - RATES_2026.lumpSumDeduction);
    const raw2 = calcGiftInheritanceTax(base2).tax;
    const sec2Tax = Math.max(0, raw2 - excelRound(raw2 * RATES_2026.reportCreditRate, 0));

    return {
      spouseDed,
      dedSum,
      finalDed,
      capTrimmed,
      taxBase,
      marginalRate: calc.rate,
      calcTax: calc.tax,
      priorCredit,
      reportCredit,
      finalTax,
      sec2Tax,
      combined12: finalTax + sec2Tax,
    };
  }

  const spDedMin5 = !spouseAlive ? 0 : RATES_2026.spouseInhMin;
  const spDedActual = !spouseAlive
    ? 0
    : !spouseDividedInTime
    ? RATES_2026.spouseInhMin
    : Math.max(
        RATES_2026.spouseInhMin,
        Math.min(spouseActualShare, spouseLegalCap, RATES_2026.spouseInhMax)
      );
  const spDedLegalMax = !spouseAlive
    ? 0
    : Math.max(RATES_2026.spouseInhMin, Math.min(spouseLegalCap, RATES_2026.spouseInhMax));

  const inhMin5 = calcInheritanceScenario(spDedMin5, spouseAlive ? 500_000_000 : 0);
  const inhActual = calcInheritanceScenario(spDedActual, spouseAlive ? spouseActualShare : 0);
  const inhLegalMax = calcInheritanceScenario(
    spDedLegalMax,
    spouseAlive ? Math.min(spouseLegalCap, RATES_2026.spouseInhMax) : 0
  );

  // 시트 5: 연부연납 현금흐름 (안② 실제 분할안 기준, 연 3.1%)
  const instPrincipal = inhActual.finalTax;
  const instYears =
    installmentType === "가업(20년)"
      ? RATES_2026.installmentYearsFamilyBiz
      : RATES_2026.installmentYearsGeneral;
  const instCount = instYears + 1;
  const instRate = RATES_2026.installmentInterestRate;
  const baseInstallment = excelRound(instPrincipal / instCount, 0);

  let instStatus;
  if (instPrincipal <= RATES_2026.installmentMinTax) {
    instStatus = "신청 불가 (납부세액 2,000만 원 이하)";
  } else if (baseInstallment <= 10_000_000) {
    instStatus = "기간 단축 필요 (회당 납부액 1,000만 원 이하)";
  } else {
    instStatus = "연부연납 가능 (납세담보 필수)";
  }

  const instSchedule = [];
  let prevBeg = instPrincipal;
  let prevPay = 0;
  let cumPaid = 0;
  let totalInterest = 0;

  for (let y = 0; y <= instYears; y += 1) {
    const begBal = y === 0 ? instPrincipal : Math.max(0, prevBeg - prevPay);
    const payPrincipal = y === instYears ? begBal : baseInstallment;
    const interest = y === 0 ? 0 : excelRound(begBal * instRate, 0);
    const total = payPrincipal + interest;
    cumPaid += total;
    totalInterest += interest;
    instSchedule.push({
      year: y,
      label: y === 0 ? "0년차 (신고납부)" : `${y}년차`,
      begBal,
      payPrincipal,
      interest,
      total,
      cumPaid,
    });
    prevBeg = begBal;
    prevPay = payPrincipal;
  }

  // 세무함정 자동 경보
  const alerts = [];
  if (is80Rule) {
    alerts.push({
      level: reformDiffPerShare > 0 ? "danger" : "warn",
      tag: "2026개정",
      title: `부동산/주식 80%↑ 법인 — 2026.2.27 개정 상증령 §54④ 단서 발동 (${formatSignedKrw(reformDiffPerShare)}/주)`,
      body:
        reformDiffPerShare > 0
          ? `구법 순자산 100%(${formatKrw(prePremiumOld)}) 대신 MAX(가중평균, 순자산가치)가 적용되어 주당 평가액이 ${formatKrw(reformDiffPerShare)} 상승했습니다.`
          : "부동산·주식 비율 80% 이상 법인으로 MAX(가중평균, 순자산가치)가 적용됩니다.",
    });
  } else {
    alerts.push({
      level: "ok",
      tag: "평가유형",
      title: `${valuationType} · 최종 1주당 ${formatKrw(finalPricePerShare)}`,
      body: `순손익가치 ${formatKrw(incomeValuePerShare)} · 순자산가치 ${formatKrw(navPerShare)} · 평가심의위 신청 가능 범위(70~130%) ${formatKrw(committeeLow)} ~ ${formatKrw(committeeHigh)}.`,
    });
  }

  if (tradeShares > 0) {
    alerts.push({
      level: "danger",
      tag: "거래리스크",
      title: `자기주식 거래 리스크: 배우자 증여 후 단기 소각 적출 시 추징 추정 ${formatKrw(opt3SubstanceRiskTax)}`,
      body: "① 회사가 소각(자본감소)하려고 사들이는 자기주식의 대가는 의제배당이고(소득세법 §17②1호), 매매로 신고했더라도 취득 뒤 처분 실체가 없으면 거래의 실질에 따라 의제배당으로 다시 과세될 수 있습니다(국세기본법 §14). ② 자기주식 취득은 배당가능이익 한도와 상법 §341의 절차를 지켜야 하며, 이를 어긴 취득은 효력이 문제되어 지급 대금의 세무상 처리(업무무관 가지급금 해당 여부 등)를 따로 검토해야 합니다. ③ 배우자에게 증여한 뒤 곧바로 소각하는 거래는 실질과세(국세기본법 §14)로 당초 주주의 의제배당으로 재구성될 수 있고, 증여 후 1년 내 양도분에는 주식 이월과세(소득세법 §97조의2)가 적용됩니다.",
    });
  }

  if (isSpouseSoleHeir) {
    alerts.push({
      level: "danger",
      tag: "경보",
      title: "상속인이 배우자 한 명뿐 — 일괄공제 5억 원 배제 (기초공제 2억 원만 적용)",
      body: "자녀 0명은 상속인이 배우자 한 명뿐인 경우로 계산합니다. 이때는 일괄공제 5억 원을 고를 수 없고 기초공제 2억 원과 그 밖의 인적공제만 적용됩니다(상증세법 §21② · 기본통칙 21-0…1). 자녀가 있는데 상속을 포기해 배우자가 단독으로 받게 된 경우는 여기에 해당하지 않아 일괄공제(5억 원)를 선택할 수 있으므로, 자녀 수에 상속을 포기한 자녀까지 넣어 다시 계산하세요. 자녀는 없지만 부모 등 직계존속이나 대습상속인(먼저 사망한 자녀의 자녀 등)이 있는 경우에도 일괄공제를 선택할 수 있으며, 이 계산기는 그 경우를 계산하지 않습니다.",
    });
  } else if (inhActual.capTrimmed > 0) {
    alerts.push({
      level: "warn",
      tag: "한도주의",
      title: `상증세법 §24 상속공제 종합한도 초과로 ${formatKrw(inhActual.capTrimmed)} 차감`,
      body: "사전증여 합산액·비상속인 유증으로 인해 상속공제 합계가 종합한도에서 깎였습니다. 사전증여 시점과 상속공제 효율을 함께 검토하세요.",
    });
  }

  if (spouseAlive && !spouseDividedInTime) {
    alerts.push({
      level: "warn",
      tag: "기한주의",
      title: "배우자 상속재산 미분할 → 실제 상속액 무관하게 5억 원만 공제",
      body: "상속세 신고기한으로부터 9개월(사망월 말일+15개월) 이내에 배우자 명의로 등기·명의개서 및 신고를 마쳐야 실제 분할 공제를 받을 수 있습니다.",
    });
  }

  alerts.push({
    level: "info",
    tag: "연부연납",
    title: `연부연납 판정: ${instStatus} (2026 확정 연 3.1%, ${installmentType})`,
    body: `안② 상속세 ${formatKrw(instPrincipal)} 기준 ${instCount}회 분할 시 총 가산금 ${formatKrw(totalInterest)}, 총 납부액 ${formatKrw(cumPaid)}입니다.`,
  });

  const statutes = [
    "상속세 및 증여세법 제63조제3항(중소·중견 최대주주 할증 배제) · 시행령 제54조(2026.2.27 개정 80%↑ MAX)·제55조·제56조 · 시행규칙 제17조(환원율 10%)",
    "소득세법 제17조제2항제1호(의제배당)·제3항(Gross-up 10%)·제97조의2(주식 1년 이월과세)·제104조제1항11호 · 증권거래세법 제8조(0.35%)",
    "상속세 및 증여세법 제13조·제19조(배우자공제)·제21조제2항(상속인이 배우자 한 명뿐이면 일괄공제 배제, 자녀의 상속포기는 제외)·제22조(금융 2억)·제23조의2(동거주택 6억)·제24조(종합한도)·제28조(증여세액공제: 증여 당시 산출세액)·제69조",
    "상속세 및 증여세법 제71조·제72조 · 국세기본법 시행규칙 제19조의3(2026.3.20 시행 연부연납 가산금 연 3.1%)",
  ];

  const cautions = [
    "시가 우선 원칙: 평가기준일 전후 6개월(증여 전6~후3월) 내 비상장주식 매매사례가액이 있으면 보충적 평가액보다 우선 적용됩니다.",
    "순자산가액 입력 시 법인 보유 부동산의 시가 평가 차액 및 영업권 평가액(상증령 §59) 반영 여부를 별도 정밀 검토해야 합니다.",
    "2차 상속세(배우자 사망 시)는 10년 후 사망·재상속공제 0원·일괄공제 5억 원 단순 가정치이며, 신고 확정 전 회계사 개별 자문이 필수입니다.",
  ];

  return {
    valid: true,
    tabId: "unlisted-stock",
    tabTitle: TAB_MAP["unlisted-stock"].title,
    asOfDate: AS_OF_DATE,
    input: {
      netIncome1,
      netIncome2,
      netIncome3,
      totalShares,
      heldShares,
      netAssetValue,
      totalAssetValue,
      realEstateValue,
      otherStockValue,
      under3YearsOrLiquidating,
      isMajorShareholder,
      isSmeOrMidsize,
      tradeShares,
      acqPricePerShare,
      otherIncomeBase,
      isLargeStockholder,
      spousePriorGift10yr,
      estateTotal,
      debtsAndFuneral,
      cohabitingHouseValue,
      cohabitingHouseDebt,
      cohabitingEligible,
      netFinancialAssets,
      priorGiftHeirs10yr,
      priorGiftSpouseBase,
      priorGiftTotalBase,
      priorGiftPaidTax,
      priorGiftNonHeir5yr,
      spouseAlive,
      childrenCount,
      spouseActualShare,
      spouseDividedInTime,
      installmentType,
    },
    valuation: {
      weightedNetIncome,
      epsWeighted,
      incomeValuePerShare,
      navPerShare,
      realEstateRatio,
      otherStockRatio,
      is80Rule,
      is50RealEstate,
      valuationType,
      weightedAvgPerShare,
      nav80Floor,
      prePremium2026,
      prePremiumOld,
      reformDiffPerShare,
      premiumApplied,
      finalPricePerShare,
      heldTotalValue,
      committeeLow,
      committeeHigh,
    },
    buyback: {
      tradeShares,
      tradeAmount,
      origCost,
      tradeGain,
      option1: {
        label: "소각목적 (의제배당)",
        natTax: opt1NatTax,
        localTax: opt1LocalTax,
        stt: 0,
        total: opt1Total,
        effRate: tradeAmount > 0 ? opt1Total / tradeAmount : 0,
        extraHealth: opt1ExtraHealth,
        riskTax: opt1Total,
      },
      option2: {
        label: "처분목적 (양도소득)",
        taxBase: opt2Base,
        natTax: opt2NatTax,
        localTax: opt2LocalTax,
        stt: opt2Stt,
        total: opt2Total,
        effRate: tradeAmount > 0 ? opt2Total / tradeAmount : 0,
        extraHealth: 0,
        riskTax: opt1Total,
      },
      option3: {
        label: "배우자증여(6억) 후 소각",
        giftBase: opt3GiftBase,
        natTax: opt3FormalTax,
        localTax: 0,
        stt: 0,
        total: opt3FormalTax,
        effRate: tradeAmount > 0 ? opt3FormalTax / tradeAmount : 0,
        extraHealth: 0,
        riskTax: opt3SubstanceRiskTax,
      },
      diffOpt1VsOpt2: opt1Total - opt2Total,
    },
    inheritance: {
      netEstate,
      priorGiftSum,
      taxableEstate,
      spouseLegalRatio,
      spouseLegalCap,
      isSpouseSoleHeir,
      lumpSumOrBasic,
      financialDeduction,
      cohabitingDeduction,
      sec24Cap,
      min5: inhMin5,
      actual: inhActual,
      legalMax: inhLegalMax,
      savingActualVsMin5: inhMin5.finalTax - inhActual.finalTax,
      savingLegalMaxVsMin5: inhMin5.finalTax - inhLegalMax.finalTax,
    },
    installment: {
      principal: instPrincipal,
      years: instYears,
      count: instCount,
      rate: instRate,
      baseInstallment,
      totalInterest,
      totalPaid: cumPaid,
      status: instStatus,
      schedule: instSchedule,
    },
    alerts,
    statutes,
    cautions,
    relatedColumns: TAB_MAP["unlisted-stock"].relatedColumns,
    contactUrl: buildContactUrl("unlisted-stock"),
  };
}

export function evaluateTab(tabId, input = {}) {
  switch (normalizeTabId(tabId)) {
    case "burdened-gift":
      return evaluateBurdenedGift(input);
    case "corp-conversion":
      return evaluateCorpConversion(input);
    case "unlisted-stock":
      return evaluateUnlistedStock(input);
    default:
      return evaluateBurdenedGift(input);
  }
}

/* ==========================================================================
 * 결과 요약 텍스트 포맷터 (클립보드 복사 · 고객 상담 전달용)
 * ========================================================================== */

export function formatSummaryText(result) {
  if (!result || !result.valid) return "";
  const lines = [
    `[재무해결사 세무 시뮬레이션 결과 요약 | 기준일 ${result.asOfDate}]`,
    `구분: ${result.tabTitle}`,
    "",
  ];

  if (result.tabId === "burdened-gift") {
    const s = result.summary;
    lines.push(
      `최저 세부담 판정: ${s.optimalLabel}`,
      `1) 부담부증여 총 세부담: ${formatKrw(s.burdenedTotal)} (실효 ${formatPct(s.burdenedEffRate, 1)})`,
      `   - 증여자 양도세: ${formatKrw(result.transfer.burdened.totalTax)} / 수증자 증여세: ${formatKrw(result.gift.burdened.finalTax)} / 수증자 취득세: ${formatKrw(result.acquisition.burdened.total)}`,
      `2) 단순증여 총 세부담: ${formatKrw(s.simpleTotal)} (실효 ${formatPct(s.simpleEffRate, 1)})`,
      `3) 일반양도 총 세부담: ${formatKrw(s.directSaleTotal)} (실효 ${formatPct(s.directSaleEffRate, 1)})`,
      `단순증여 대비 부담부증여 절세액: ${formatSignedKrw(s.savingsVsSimple)}`,
      `10년 내 매도 이월과세 적용 시 최종 양도세: ${formatKrw(result.carryover.finalTax)} (추가 부담 ${formatKrw(result.carryover.extraBurden)})`
    );
  } else if (result.tabId === "corp-conversion") {
    const s = result.summary;
    lines.push(
      `판정: ${s.optimalLabel}`,
      `1) 개인사업자 유지 연간 총 부담: ${formatKrw(s.indTotalBurden)} (세금 ${formatKrw(result.individual.taxTotal)} + 사회보험 ${formatKrw(result.individual.socialTotal)})`,
      `2) 법인전환 연간 총 부담: ${formatKrw(s.corpTotalBurden)} (세금 ${formatKrw(result.corporate.allTaxes)} + 4대보험 ${formatKrw(result.corporate.allSocial)})`,
      `연간 순절감액: ${formatSignedKrw(s.annualSaving)}`,
      `초기 법인전환 비용: ${formatKrw(s.initialConversionCost)} (부동산 취득세 ${formatKrw(result.transition.acqTaxTotal)} + 등록면허세 ${formatKrw(result.transition.regTax)} + 부대비 ${formatKrw(result.transition.setupCosts)})`,
      `손익분기(Payback): ${s.paybackYears !== null ? `${s.paybackYears.toFixed(2)}년` : "회수 불가(개인 유리)"}`,
      `5년 누적 순절감액(전환비 차감 후): ${formatSignedKrw(s.fiveYearNetSaving)}`
    );
  } else if (result.tabId === "unlisted-stock") {
    const v = result.valuation;
    const b = result.buyback;
    const inh = result.inheritance;
    const inst = result.installment;
    lines.push(
      `1) 비상장주식 보충적 평가 (${v.valuationType}): 최종 1주당 ${formatKrw(v.finalPricePerShare)} (구법 대비 ${formatSignedKrw(v.reformDiffPerShare)}/주)`,
      `   - 보유 ${result.input.heldShares.toLocaleString("ko-KR")}주 총 평가액: ${formatKrw(v.heldTotalValue)}`,
      `2) 자기주식 ${b.tradeShares.toLocaleString("ko-KR")}주 (${formatKrw(b.tradeAmount)}) 3안 비교`,
      `   - 의제배당(소각): ${formatKrw(b.option1.total)} / 처분목적 양도: ${formatKrw(b.option2.total)} / 배우자증여 형식: ${formatKrw(b.option3.total)} (실질과세 추징 추정 ${formatKrw(b.option3.riskTax)})`,
      `3) 상속세 배우자 분할 3안 (과세가액 ${formatKrw(inh.taxableEstate)})`,
      `   - 최소 5억안: ${formatKrw(inh.min5.finalTax)} / 입력 실제안: ${formatKrw(inh.actual.finalTax)} / 법정최대안: ${formatKrw(inh.legalMax.finalTax)}`,
      `4) 연부연납 (${result.input.installmentType}, 연 3.1%): ${inst.status} / 총 가산금 ${formatKrw(inst.totalInterest)}`
    );
  }

  lines.push(
    "",
    "주의: 본 결과는 2026-12-18 현행 법령 기준 사전 시뮬레이션이며 신고 확정용이 아닙니다. 개별 거래·신고 전 회계사 검토가 필요합니다.",
    "재무해결사 · https://finance-fixer.net/tax-check/"
  );
  return lines.join("\n");
}
