/**
 * 재무해결사 — 다주택 양도·증여·부담부증여 3세목 통합 시뮬레이터 계산 엔진
 * Standalone Pure ES Module (Browser & Node.js 100% 호환, 외부 의존성 0)
 *
 * 법령 기준일: 2026-12-20 (국가법령정보센터 현행 시행 법령 기준)
 *  - 지방세법 §7⑪⑫, §10조의2, §11①2호·8호, §13조의2①·②, §103조의3, §151①1호
 *  - 지방세법 시행령 §28조의3, §28조의4, §28조의5(2026.9.30 개정·10.1 시행 일시적 2주택 2년/3년), §28조의6
 *  - 농어촌특별세법 §5①6호 및 같은 법 시행령 §4④ (국민주택규모 85㎡ 이하 비과세)
 *  - 소득세법 §55①, §88①, §89①3호, §95②(표1·표2), §97, §103①, §104①·⑦
 *  - 소득세법 시행령 §154①, §155①(2026.9.30 개정·10.1 시행), §159①, §159조의4, §160①, §167조의3, §167조의10(2026.5.9 중과 유예 만료)
 *  - 상속세 및 증여세법 §26, §44, §47①③, §53, §53조의2(혼인·출산 1억), §55②(과세최저한 50만원), §56, §69②(신고세액공제 3%)
 *
 * 정밀도 규칙:
 *  - 모든 금액 연산은 IEEE-754 부동소수점 오차를 원천 배제하기 위해 BigInt 정확 유리수 연산으로 수행한다.
 *  - 원 미만 끝수는 각 산출 단계별로 사사오입(0.5 이상 올림, divRoundHalfUp)하여 1원 단위 정수로 산출한다.
 *    (실제 고지·자진납부서상의 세목별 10원 미만 절사는 국고금 관리법 §47①·지방세기본법 §59 고지 참조)
 */

export const ENGINE_VERSION = "2026.12.20-v1";
export const AS_OF_DATE = "2026-12-20";
export const MAX_SAFE_KRW = Number.MAX_SAFE_INTEGER; // 9,007,199,254,740,991

export const HIGH_PRICE_HOME_THRESHOLD = 1_200_000_000; // 소득세법 §89①3호 12억 원
export const CGT_BASIC_DEDUCTION = 2_500_000; // 소득세법 §103① 250만 원
export const GIFT_TAX_MIN_BASE = 500_000; // 상증세법 §55② 과세최저한 50만 원 미만 미부과
export const MARRIAGE_CHILDBIRTH_DEDUCTION = 100_000_000; // 상증세법 §53조의2 1억 원
export const REGULATED_GIFT_ACQ_ASSESSED_THRESHOLD = 300_000_000; // 지방세법 시행령 §28조의6① 시가표준액 3억 원

export const RELATIONSHIP_SPECS = Object.freeze({
  spouse: {
    id: "spouse",
    label: "배우자 (공제 6억 원)",
    shortLabel: "배우자",
    deduction: 600_000_000,
    isImmediateFamily: true,
    allowsMarriageDeduction: false,
  },
  lineal_ascendant_adult: {
    id: "lineal_ascendant_adult",
    label: "직계존속 → 성년 자녀 (공제 5천만 · 손자녀 세대생략 할증 별도)",
    shortLabel: "성년 자녀",
    deduction: 50_000_000,
    isImmediateFamily: true,
    allowsMarriageDeduction: true,
  },
  lineal_ascendant_minor: {
    id: "lineal_ascendant_minor",
    label: "직계존속 → 미성년 자녀 (공제 2천만 · 손자녀 세대생략 할증 별도)",
    shortLabel: "미성년 자녀",
    deduction: 20_000_000,
    isImmediateFamily: true,
    allowsMarriageDeduction: false,
  },
  lineal_descendant: {
    id: "lineal_descendant",
    label: "직계비속 → 부모·조부모 (공제 5천만 원)",
    shortLabel: "직계존속(수증)",
    deduction: 50_000_000,
    isImmediateFamily: true,
    allowsMarriageDeduction: false,
  },
  other_relative: {
    id: "other_relative",
    label: "기타친족 — 4촌 이내 혈족·3촌 이내 인척 (공제 1천만 원)",
    shortLabel: "기타친족",
    deduction: 10_000_000,
    isImmediateFamily: false,
    allowsMarriageDeduction: false,
  },
  non_relative: {
    id: "non_relative",
    label: "친족 외 타인 (공제 없음)",
    shortLabel: "타인(비친족)",
    deduction: 0,
    isImmediateFamily: false,
    allowsMarriageDeduction: false,
  },
});

// 소득세법 §55① (8단계 누진세율: ratePct = %, deduction = 원)
export const INCOME_TAX_BRACKETS = Object.freeze([
  { upTo: 14_000_000, ratePct: 6, deduction: 0 },
  { upTo: 50_000_000, ratePct: 15, deduction: 1_260_000 },
  { upTo: 88_000_000, ratePct: 24, deduction: 5_760_000 },
  { upTo: 150_000_000, ratePct: 35, deduction: 15_440_000 },
  { upTo: 300_000_000, ratePct: 38, deduction: 19_940_000 },
  { upTo: 500_000_000, ratePct: 40, deduction: 25_940_000 },
  { upTo: 1_000_000_000, ratePct: 42, deduction: 35_940_000 },
  { upTo: null, ratePct: 45, deduction: 65_940_000 },
]);

// 상증세법 §26·§56 (5단계 누진세율: ratePct = %, deduction = 원)
export const GIFT_TAX_BRACKETS = Object.freeze([
  { upTo: 100_000_000, ratePct: 10, deduction: 0 },
  { upTo: 500_000_000, ratePct: 20, deduction: 10_000_000 },
  { upTo: 1_000_000_000, ratePct: 30, deduction: 60_000_000 },
  { upTo: 3_000_000_000, ratePct: 40, deduction: 160_000_000 },
  { upTo: null, ratePct: 50, deduction: 460_000_000 },
]);

export const PRESETS = Object.freeze([
  {
    id: "seoul-1home-burdened",
    title: "조정 1주택 (시가 15억 · 채무 5억)",
    subtitle: "보유·거주 10년 · 성년자녀(무주택) · 12억 초과 안분 + 장특공 80%",
    input: {
      marketPrice: 1_500_000_000,
      assessedValue: 1_050_000_000,
      acqPrice: 700_000_000,
      expenses: 30_000_000,
      debt: 500_000_000,
      relationship: "lineal_ascendant_adult",
      priorDeductionUsed: 0,
      marriageChildbirthDeduction: false,
      applyFilingCredit: true,
      regulatedZone: true,
      regulatedAtAcq: true,
      over85Sqm: false,
      donorHomes: 1,
      donorTempTwoHome: false,
      cgtHeavyExempt: false,
      holdingYears: 10,
      residenceYears: 10,
      acquirerPriorHomes: 0,
      acquirerTempTwoHome: false,
      priorHomeRegulated: true,
      debtAssumptionProven: true,
      acquirerDebtProof: true,
    },
  },
  {
    id: "regulated-2home-trap",
    title: "조정 2주택 중과 함정 (시가 12억 · 채무 4억)",
    subtitle: "양도세 +20%p·장특공 0% + 무상취득세 12.4% 동시 적용 점검",
    input: {
      marketPrice: 1_200_000_000,
      assessedValue: 840_000_000,
      acqPrice: 600_000_000,
      expenses: 20_000_000,
      debt: 400_000_000,
      relationship: "lineal_ascendant_adult",
      priorDeductionUsed: 0,
      marriageChildbirthDeduction: false,
      applyFilingCredit: true,
      regulatedZone: true,
      regulatedAtAcq: true,
      over85Sqm: false,
      donorHomes: 2,
      donorTempTwoHome: false,
      cgtHeavyExempt: false,
      holdingYears: 8,
      residenceYears: 0,
      acquirerPriorHomes: 0,
      acquirerTempTwoHome: false,
      priorHomeRegulated: true,
      debtAssumptionProven: true,
      acquirerDebtProof: true,
    },
  },
  {
    id: "nonreg-midband-marriage",
    title: "비조정 2주택 · 6~9억 구간 (시가 8억 · 채무 3.5억)",
    subtitle: "유상 2.33% 선형세율 + 혼인·출산공제 1억 + 85㎡ 초과 농특세 반영",
    input: {
      marketPrice: 800_000_000,
      assessedValue: 560_000_000,
      acqPrice: 450_000_000,
      expenses: 15_000_000,
      debt: 350_000_000,
      relationship: "lineal_ascendant_adult",
      priorDeductionUsed: 0,
      marriageChildbirthDeduction: true,
      applyFilingCredit: true,
      regulatedZone: false,
      regulatedAtAcq: false,
      over85Sqm: true,
      donorHomes: 2,
      donorTempTwoHome: false,
      cgtHeavyExempt: false,
      holdingYears: 7,
      residenceYears: 3,
      acquirerPriorHomes: 0,
      acquirerTempTwoHome: false,
      priorHomeRegulated: false,
      debtAssumptionProven: true,
      acquirerDebtProof: true,
    },
  },
  {
    id: "spouse-2home-surcharge",
    title: "조정 2주택 · 배우자 승계 (시가 11억 · 채무 4.5억)",
    subtitle: "배우자 공제 6억 반영 · 동일 1세대 다주택 양도·취득 중과 비교",
    input: {
      marketPrice: 1_100_000_000,
      assessedValue: 780_000_000,
      acqPrice: 650_000_000,
      expenses: 18_000_000,
      debt: 450_000_000,
      relationship: "spouse",
      priorDeductionUsed: 0,
      marriageChildbirthDeduction: false,
      applyFilingCredit: true,
      regulatedZone: true,
      regulatedAtAcq: true,
      over85Sqm: false,
      donorHomes: 2,
      donorTempTwoHome: false,
      cgtHeavyExempt: false,
      holdingYears: 5,
      residenceYears: 4,
      acquirerPriorHomes: 1,
      acquirerTempTwoHome: false,
      priorHomeRegulated: true,
      debtAssumptionProven: true,
      acquirerDebtProof: true,
    },
  },
]);

/**
 * 음이 아닌 BigInt 분자(num >= 0n), 양의 BigInt 분모(den > 0n)에 대한 정확 사사오입(Half-Up) 나눗셈.
 * floor((2 * num + den) / (2 * den))
 */
export function divRoundHalfUp(num, den) {
  const n = BigInt(num);
  const d = BigInt(den);
  if (d <= 0n) {
    throw new RangeError("Denominator must be positive.");
  }
  if (n <= 0n) {
    return 0n;
  }
  return (2n * n + d) / (2n * d);
}

function isStrictSafeNonNegInt(v, max = MAX_SAFE_KRW) {
  return typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= max;
}

/**
 * 입력 객체 엄격 검증 (묵시적 형변환 금지 — NaN, Infinity, 음수, 부동소수점, 문자열/XSS 페이로드 차단)
 */
export function validateHouseTaxInput(raw) {
  const errors = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { valid: false, errorCode: "INVALID_PAYLOAD", errors: ["입력 데이터 형식이 올바르지 않습니다."] };
  }

  const moneyFields = [
    ["marketPrice", "시가(평가·거래가액)", 1],
    ["assessedValue", "시가표준액(공시가격)", 0],
    ["acqPrice", "당초 취득가액", 0],
    ["expenses", "필요경비 합계", 0],
    ["debt", "인수 채무액", 0],
    ["priorDeductionUsed", "10년 내 기사용 증여재산공제액", 0],
  ];

  for (const [key, label, minVal] of moneyFields) {
    const val = raw[key];
    if (typeof val !== "number" || !Number.isFinite(val) || !Number.isSafeInteger(val)) {
      errors.push(`${label}: 안전한 원 단위 정수(0 ~ ${MAX_SAFE_KRW.toLocaleString("ko-KR")})만 입력할 수 있습니다.`);
    } else if (val < minVal) {
      errors.push(`${label}: ${minVal.toLocaleString("ko-KR")}원 이상이어야 합니다.`);
    }
  }

  if (!Object.prototype.hasOwnProperty.call(RELATIONSHIP_SPECS, raw.relationship)) {
    errors.push("증여·양도 관계 구분이 올바르지 않습니다.");
  }

  const intFields = [
    ["donorHomes", "양도·증여자 1세대 주택 수", 1, 99],
    ["holdingYears", "보유기간(만 연수)", 0, 100],
    ["residenceYears", "거주기간(만 연수)", 0, 100],
    ["acquirerPriorHomes", "취득·수증자 기존 보유 주택 수", 0, 99],
  ];
  for (const [key, label, minVal, maxVal] of intFields) {
    const val = raw[key];
    if (!isStrictSafeNonNegInt(val, maxVal) || val < minVal) {
      errors.push(`${label}: ${minVal} 이상 ${maxVal} 이하의 정수를 입력해 주세요.`);
    }
  }

  const boolFields = [
    ["marriageChildbirthDeduction", "혼인·출산 증여재산공제 여부"],
    ["applyFilingCredit", "신고세액공제 적용 여부"],
    ["regulatedZone", "현재 조정대상지역 여부"],
    ["regulatedAtAcq", "취득 당시 조정대상지역 여부"],
    ["over85Sqm", "전용면적 85㎡ 초과 여부"],
    ["donorTempTwoHome", "양도자 일시적 2주택 특례 여부"],
    ["cgtHeavyExempt", "다주택 양도세 중과배제 여부"],
    ["acquirerTempTwoHome", "취득자 일시적 2주택 특례 여부"],
    ["priorHomeRegulated", "종전주택 조정대상지역 여부"],
    ["debtAssumptionProven", "채무 인수 입증 여부"],
    ["acquirerDebtProof", "수증자 채무 상환재원 입증 여부"],
  ];
  for (const [key, label] of boolFields) {
    if (typeof raw[key] !== "boolean") {
      errors.push(`${label}: 예/아니오(boolean) 값이어야 합니다.`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errorCode: "INVALID_TYPE_OR_RANGE", errors };
  }

  if (raw.debt > raw.marketPrice) {
    return {
      valid: false,
      errorCode: "DEBT_EXCEEDS_MARKET_PRICE",
      errors: ["인수 채무액은 시가(평가·거래가액)를 초과할 수 없습니다."],
    };
  }

  if (raw.residenceYears > raw.holdingYears) {
    return {
      valid: false,
      errorCode: "RESIDENCE_EXCEEDS_HOLDING",
      errors: ["거주기간은 보유기간보다 길 수 없습니다."],
    };
  }

  const relSpec = RELATIONSHIP_SPECS[raw.relationship];
  if (raw.priorDeductionUsed > relSpec.deduction) {
    return {
      valid: false,
      errorCode: "PRIOR_DEDUCTION_EXCEEDS_LIMIT",
      errors: [
        `10년 내 동일 친족 그룹 기사용 공제액이 해당 관계 한도(${relSpec.deduction.toLocaleString("ko-KR")}원, 상증세법 §53)를 초과합니다.`,
      ],
    };
  }

  return {
    valid: true,
    normalized: {
      marketPrice: raw.marketPrice + 0,
      assessedValue: raw.assessedValue + 0,
      acqPrice: raw.acqPrice + 0,
      expenses: raw.expenses + 0,
      debt: raw.debt + 0,
      relationship: raw.relationship,
      priorDeductionUsed: raw.priorDeductionUsed + 0,
      marriageChildbirthDeduction: raw.marriageChildbirthDeduction,
      applyFilingCredit: raw.applyFilingCredit,
      regulatedZone: raw.regulatedZone,
      regulatedAtAcq: raw.regulatedAtAcq,
      over85Sqm: raw.over85Sqm,
      donorHomes: raw.donorHomes + 0,
      donorTempTwoHome: raw.donorTempTwoHome,
      cgtHeavyExempt: raw.cgtHeavyExempt,
      holdingYears: raw.holdingYears + 0,
      residenceYears: raw.residenceYears + 0,
      acquirerPriorHomes: raw.acquirerPriorHomes + 0,
      acquirerTempTwoHome: raw.acquirerTempTwoHome,
      priorHomeRegulated: raw.priorHomeRegulated,
      debtAssumptionProven: raw.debtAssumptionProven,
      acquirerDebtProof: raw.acquirerDebtProof,
    },
  };
}

function calcProgressiveBig(taxBaseBig, brackets) {
  if (taxBaseBig <= 0n) {
    return { ratePct: 0, progressiveDeduction: 0n, tax: 0n };
  }
  for (const b of brackets) {
    if (b.upTo === null || taxBaseBig <= BigInt(b.upTo)) {
      const rateBig = BigInt(b.ratePct);
      const dedBig = BigInt(b.deduction);
      const gross = divRoundHalfUp(taxBaseBig * rateBig, 100n);
      const tax = gross > dedBig ? gross - dedBig : 0n;
      return { ratePct: b.ratePct, progressiveDeduction: dedBig, tax };
    }
  }
  const last = brackets[brackets.length - 1];
  const gross = divRoundHalfUp(taxBaseBig * BigInt(last.ratePct), 100n);
  const dedBig = BigInt(last.deduction);
  return { ratePct: last.ratePct, progressiveDeduction: dedBig, tax: gross > dedBig ? gross - dedBig : 0n };
}

/**
 * 양도소득세 + 개인지방소득세(10%) 계산
 * @param {object} inp 정규화된 입력
 * @param {boolean} isFullSale true=일반양도(전체 시가), false=부담부증여(인정 채무액 안분)
 * @param {bigint} effectiveDebtBig 부담부증여 시 인정 채무액
 */
function computeCgt(inp, isFullSale, effectiveDebtBig) {
  const M = BigInt(inp.marketPrice);
  const acqBig = BigInt(inp.acqPrice);
  const expBig = BigInt(inp.expenses);

  const isSpouse = inp.relationship === "spouse";
  const effectiveDonorTempTwoHome = !isSpouse && inp.donorHomes === 2 && inp.donorTempTwoHome;
  const treatedAsOneHome = inp.donorHomes === 1 || effectiveDonorTempTwoHome;
  const oneHomeExempt =
    treatedAsOneHome && inp.holdingYears >= 2 && (!inp.regulatedAtAcq || inp.residenceYears >= 2);
  const heavyApplied = inp.regulatedZone && !treatedAsOneHome && inp.donorHomes >= 2 && !inp.cgtHeavyExempt;
  const heavyAddRatePct = heavyApplied ? (inp.donorHomes >= 3 ? 30 : 20) : 0;

  let ltRatePct = 0;
  let ltTable = "none";
  if (!heavyApplied && inp.holdingYears >= 3) {
    if (treatedAsOneHome && inp.residenceYears >= 2) {
      const holdPct = Math.min(40, inp.holdingYears * 4);
      const resPct = Math.min(40, inp.residenceYears * 4);
      ltRatePct = holdPct + resPct;
      ltTable = "table2";
    } else {
      ltRatePct = Math.min(30, inp.holdingYears * 2);
      ltTable = "table1";
    }
  }

  const shortTermRatePct = inp.holdingYears < 1 ? 70 : inp.holdingYears < 2 ? 60 : 0;

  if (!isFullSale && effectiveDebtBig <= 0n) {
    return {
      transferValue: 0,
      allocatedAcqPrice: 0,
      allocatedExpenses: 0,
      rawGain: 0,
      oneHomeExempt,
      treatedAsOneHome,
      taxableGain: 0,
      ltTable,
      ltRatePct,
      ltDeduction: 0,
      incomeAmount: 0,
      basicDeduction: 0,
      taxBase: 0,
      bracketRatePct: 0,
      progressiveDeduction: 0,
      basicTax: 0,
      heavyApplied,
      heavyAddRatePct,
      heavySurchargeTax: 0,
      progressiveTotalTax: 0,
      shortTermRatePct,
      shortTermTax: 0,
      shortTermApplied: false,
      nationalTax: 0,
      localIncomeTax: 0,
      totalCgt: 0,
    };
  }

  const transferBig = isFullSale ? M : effectiveDebtBig;
  const allocAcqBig = isFullSale ? acqBig : divRoundHalfUp(acqBig * effectiveDebtBig, M);
  const allocExpBig = isFullSale ? expBig : divRoundHalfUp(expBig * effectiveDebtBig, M);
  const costSum = allocAcqBig + allocExpBig;
  const rawGainBig = transferBig > costSum ? transferBig - costSum : 0n;

  let taxableGainBig = rawGainBig;
  const highThresholdBig = BigInt(HIGH_PRICE_HOME_THRESHOLD);
  if (oneHomeExempt) {
    if (M <= highThresholdBig) {
      taxableGainBig = 0n;
    } else {
      taxableGainBig = divRoundHalfUp(rawGainBig * (M - highThresholdBig), M);
    }
  }

  const ltDeductionBig = divRoundHalfUp(taxableGainBig * BigInt(ltRatePct), 100n);
  const incomeAmountBig = taxableGainBig > ltDeductionBig ? taxableGainBig - ltDeductionBig : 0n;
  const basicDedCap = BigInt(CGT_BASIC_DEDUCTION);
  const basicDeductionBig = incomeAmountBig < basicDedCap ? incomeAmountBig : basicDedCap;
  const taxBaseBig = incomeAmountBig - basicDeductionBig;

  const prog = calcProgressiveBig(taxBaseBig, INCOME_TAX_BRACKETS);
  const heavySurchargeBig =
    taxBaseBig > 0n && heavyAddRatePct > 0 ? divRoundHalfUp(taxBaseBig * BigInt(heavyAddRatePct), 100n) : 0n;
  const progressiveTotalBig = prog.tax + heavySurchargeBig;

  const shortTermTaxBig =
    taxBaseBig > 0n && shortTermRatePct > 0 ? divRoundHalfUp(taxBaseBig * BigInt(shortTermRatePct), 100n) : 0n;
  const shortTermApplied = shortTermTaxBig > progressiveTotalBig;
  const nationalTaxBig = shortTermApplied ? shortTermTaxBig : progressiveTotalBig;
  const localIncomeTaxBig = divRoundHalfUp(nationalTaxBig, 10n);
  const totalCgtBig = nationalTaxBig + localIncomeTaxBig;

  return {
    transferValue: Number(transferBig),
    allocatedAcqPrice: Number(allocAcqBig),
    allocatedExpenses: Number(allocExpBig),
    rawGain: Number(rawGainBig),
    oneHomeExempt,
    treatedAsOneHome,
    taxableGain: Number(taxableGainBig),
    ltTable,
    ltRatePct,
    ltDeduction: Number(ltDeductionBig),
    incomeAmount: Number(incomeAmountBig),
    basicDeduction: Number(basicDeductionBig),
    taxBase: Number(taxBaseBig),
    bracketRatePct: prog.ratePct,
    progressiveDeduction: Number(prog.progressiveDeduction),
    basicTax: Number(prog.tax),
    heavyApplied,
    heavyAddRatePct,
    heavySurchargeTax: Number(heavySurchargeBig),
    progressiveTotalTax: Number(progressiveTotalBig),
    shortTermRatePct,
    shortTermTax: Number(shortTermTaxBig),
    shortTermApplied,
    nationalTax: Number(nationalTaxBig),
    localIncomeTax: Number(localIncomeTaxBig),
    totalCgt: Number(totalCgtBig),
  };
}

/**
 * 증여세 계산 (상증세법 §47, §53, §53조의2, §55② 과세최저한 50만 원, §56, §69② 신고세액공제 3%)
 */
function computeGiftTax(inp, recognizedDebtBig) {
  const M = BigInt(inp.marketPrice);
  const netGiftBig = M > recognizedDebtBig ? M - recognizedDebtBig : 0n;
  const relSpec = RELATIONSHIP_SPECS[inp.relationship];

  const groupLimitBig = BigInt(relSpec.deduction);
  const priorUsedBig = BigInt(inp.priorDeductionUsed);
  const remainingRelDedBig = groupLimitBig > priorUsedBig ? groupLimitBig - priorUsedBig : 0n;
  const marriageDedBig =
    relSpec.allowsMarriageDeduction && inp.marriageChildbirthDeduction ? BigInt(MARRIAGE_CHILDBIRTH_DEDUCTION) : 0n;
  const maxDedAvailBig = remainingRelDedBig + marriageDedBig;
  const totalDeductionBig = netGiftBig < maxDedAvailBig ? netGiftBig : maxDedAvailBig;
  const taxBaseBig = netGiftBig - totalDeductionBig;

  const belowTaxFloor = taxBaseBig > 0n && taxBaseBig < BigInt(GIFT_TAX_MIN_BASE);
  let bracketRatePct = 0;
  let progressiveDeductionBig = 0n;
  let calculatedTaxBig = 0n;

  if (taxBaseBig >= BigInt(GIFT_TAX_MIN_BASE)) {
    const prog = calcProgressiveBig(taxBaseBig, GIFT_TAX_BRACKETS);
    bracketRatePct = prog.ratePct;
    progressiveDeductionBig = prog.progressiveDeduction;
    calculatedTaxBig = prog.tax;
  }

  const filingCreditBig = inp.applyFilingCredit ? divRoundHalfUp(calculatedTaxBig * 3n, 100n) : 0n;
  const finalGiftTaxBig = calculatedTaxBig > filingCreditBig ? calculatedTaxBig - filingCreditBig : 0n;

  return {
    grossGiftValue: Number(M),
    recognizedDebt: Number(recognizedDebtBig),
    taxableGiftValue: Number(netGiftBig),
    remainingRelDeduction: Number(remainingRelDedBig),
    marriageDeduction: Number(marriageDedBig),
    totalDeduction: Number(totalDeductionBig),
    taxBase: Number(taxBaseBig),
    belowTaxFloor,
    bracketRatePct,
    progressiveDeduction: Number(progressiveDeductionBig),
    calculatedTax: Number(calculatedTaxBig),
    filingCredit: Number(filingCreditBig),
    finalGiftTax: Number(finalGiftTaxBig),
  };
}

/**
 * 유상·무상 취득세율 결정 (단위: bp5 = 1 / 100,000 = 0.001%)
 *  - 지방세법 §11①8호나목 6~9억 선형세율: 소수점 다섯째자리 반올림 → 소수점 넷째자리(bp4 = 1/10,000)
 *    paidBaseBp4 = roundHalfUp((2 * M - 900,000,000) / 3,000,000)
 *    paidBaseBp5 = paidBaseBp4 * 10, paidEduBp5 = paidBaseBp4 (정확히 본세의 10%)
 */
function resolveAcqRates(inp) {
  const M = BigInt(inp.marketPrice);
  const relSpec = RELATIONSHIP_SPECS[inp.relationship];
  const isSpouse = inp.relationship === "spouse";
  const acquirerPostHomes = inp.acquirerPriorHomes + 1;
  const effectiveAcquirerTempTwoHome =
    !isSpouse && inp.regulatedZone && inp.acquirerPriorHomes === 1 && inp.acquirerTempTwoHome;

  let paidBaseBp5;
  let paidEduBp5;
  let paidRuralBp5;
  let paidHeavyTier = "none";

  if ((inp.regulatedZone && acquirerPostHomes >= 3) || (!inp.regulatedZone && acquirerPostHomes >= 4)) {
    paidBaseBp5 = 12_000n; // 12.0%
    paidEduBp5 = 400n; // 0.4% (지방세법 §151①1호나목)
    paidRuralBp5 = inp.over85Sqm ? 1_000n : 0n; // 1.0% or 0%
    paidHeavyTier = "heavy12";
  } else if (
    (inp.regulatedZone && acquirerPostHomes === 2 && !effectiveAcquirerTempTwoHome) ||
    (!inp.regulatedZone && acquirerPostHomes === 3)
  ) {
    paidBaseBp5 = 8_000n; // 8.0%
    paidEduBp5 = 400n; // 0.4%
    paidRuralBp5 = inp.over85Sqm ? 600n : 0n; // 0.6% or 0%
    paidHeavyTier = "heavy8";
  } else {
    let paidBaseBp4;
    if (M <= 600_000_000n) {
      paidBaseBp4 = 100n; // 1.00%
    } else if (M > 900_000_000n) {
      paidBaseBp4 = 300n; // 3.00%
    } else {
      paidBaseBp4 = divRoundHalfUp(2n * M - 900_000_000n, 3_000_000n);
    }
    paidBaseBp5 = paidBaseBp4 * 10n;
    paidEduBp5 = paidBaseBp4; // 본세율 × 50% × 20% = 본세율 × 10%
    paidRuralBp5 = inp.over85Sqm ? 200n : 0n; // 0.2% or 0%
  }

  // 지방세법 §13조의2② · 시행령 §28조의6①·②: 조정대상지역 & 시가표준액 3억 이상 주택 무상취득 12% 중과
  // 단, 1세대 1주택자(실제 1주택)가 배우자·직계존비속에게 증여하는 경우는 제외(3.5%)
  const freeHeavy =
    inp.regulatedZone &&
    inp.assessedValue >= REGULATED_GIFT_ACQ_ASSESSED_THRESHOLD &&
    !(inp.donorHomes === 1 && relSpec.isImmediateFamily);

  const freeBaseBp5 = freeHeavy ? 12_000n : 3_500n;
  const freeEduBp5 = freeHeavy ? 400n : 300n;
  const freeRuralBp5 = !inp.over85Sqm ? 0n : freeHeavy ? 1_000n : 200n;

  return {
    acquirerPostHomes,
    effectiveAcquirerTempTwoHome,
    paidHeavyTier,
    paidBaseBp5,
    paidEduBp5,
    paidRuralBp5,
    paidTotalBp5: paidBaseBp5 + paidEduBp5 + paidRuralBp5,
    freeHeavy,
    freeBaseBp5,
    freeEduBp5,
    freeRuralBp5,
    freeTotalBp5: freeBaseBp5 + freeEduBp5 + freeRuralBp5,
  };
}

function computeAcqOnBase(baseBig, baseBp5, eduBp5, ruralBp5) {
  if (baseBig <= 0n) {
    return { taxBase: 0, acqTax: 0, localEduTax: 0, ruralSpecialTax: 0, totalAcqTax: 0 };
  }
  const acqTaxBig = divRoundHalfUp(baseBig * baseBp5, 100_000n);
  const eduTaxBig = divRoundHalfUp(baseBig * eduBp5, 100_000n);
  const ruralTaxBig = divRoundHalfUp(baseBig * ruralBp5, 100_000n);
  const totalBig = acqTaxBig + eduTaxBig + ruralTaxBig;
  return {
    taxBase: Number(baseBig),
    acqTax: Number(acqTaxBig),
    localEduTax: Number(eduTaxBig),
    ruralSpecialTax: Number(ruralTaxBig),
    totalAcqTax: Number(totalBig),
  };
}

function buildWarnings(inp, rates, cgtSale, cgtBurdened, debtRecognized, debtPaidRecognized) {
  const warnings = [];
  const relSpec = RELATIONSHIP_SPECS[inp.relationship];

  if (inp.debt > 0 && relSpec.isImmediateFamily && !inp.debtAssumptionProven) {
    warnings.push({
      level: "danger",
      tag: "채무불인정",
      title: "배우자·직계존비속 간 채무 인수 미입증 — 전액 단순증여로 과세 (상증세법 §47③)",
      body: "배우자·직계존비속 간 부담부증여는 채무가 인수되지 않은 것으로 추정됩니다. 금융기관 부채증명·임대차계약서·원리금/월세 수증자 자금 지급 증빙이 없으면 채무 공제가 부인되어 단순증여와 동일하게 과세됩니다.",
    });
  } else if (debtRecognized && relSpec.isImmediateFamily && !debtPaidRecognized) {
    warnings.push({
      level: "warn",
      tag: "취득세주의",
      title: "채무분 유상취득 대가지급 미입증 — 취득세 전액 무상세율 적용 (지방세법 §7⑪⑫)",
      body: "증여세·양도세에서 채무 인수가 인정되더라도, 수증자가 본인 소득·기과세 재산으로 채무를 상환할 능력을 입증하지 못하면 취득세는 전체 시가에 무상취득세율이 적용됩니다.",
    });
  }

  if (cgtSale.heavyApplied) {
    warnings.push({
      level: "danger",
      tag: "양도중과",
      title: `조정대상지역 다주택 양도세 중과 (+${cgtSale.heavyAddRatePct}%p · 장특공 0%, 소득세법 §104⑦)`,
      body: "다주택자 양도세 중과 한시 배제가 2026년 5월 9일 종료됨에 따라, 조정대상지역 내 다주택 양도(및 부담부증여 채무분)에 기본세율 가산(+20%p/+30%p)과 장기보유특별공제 배제가 적용되었습니다.",
    });
  }

  if (cgtSale.shortTermApplied || cgtBurdened.shortTermApplied) {
    warnings.push({
      level: "danger",
      tag: "단기보유",
      title: `보유 2년 미만 주택 단기양도세율(${cgtSale.shortTermRatePct}%) 비교과세 (소득세법 §104①2·3호)`,
      body: "보유 1년 미만 70%, 1년 이상 2년 미만 60% 세율로 계산한 산출세액과 기본세율(중과 포함) 산출세액 중 큰 금액을 적용했습니다.",
    });
  }

  if (rates.freeHeavy) {
    warnings.push({
      level: "danger",
      tag: "증여취득중과",
      title: `조정대상지역 공시가격 3억 이상 증여취득세 12% 중과 (실효 ${(Number(rates.freeTotalBp5) / 1000).toFixed(1)}%, 지방세법 §13조의2②)`,
      body: "다주택 세대(또는 가족 외 수증자)가 조정대상지역 내 시가표준액 3억 원 이상 주택을 증여하면 무상취득분 본세 12% 중과세율이 적용됩니다.",
    });
  }

  if (rates.paidHeavyTier !== "none") {
    warnings.push({
      level: "danger",
      tag: "유상취득중과",
      title: `취득·수증자 1세대 취득 후 ${rates.acquirerPostHomes}주택 유상취득세 중과 (실효 ${(Number(rates.paidTotalBp5) / 1000).toFixed(1)}%)`,
      body: "유상매매(A안) 전체 시가 및 부담부증여(C안) 유상 인정 채무분에 다주택 유상취득 중과세율(8% 또는 12%)이 적용되었습니다.",
    });
  }

  const isSpouse = inp.relationship === "spouse";
  const effectiveDonorTempTwoHome = !isSpouse && inp.donorHomes === 2 && inp.donorTempTwoHome;

  if (isSpouse && (inp.donorTempTwoHome || inp.acquirerTempTwoHome)) {
    warnings.push({
      level: "warn",
      tag: "특례배제",
      title: "배우자 간 동일 1세대 내 이전 — 일시적 2주택 양도세·취득세 특례 미적용 (소득세법 시행령 §154⑥·§155①, 지방세법 시행령 §28조의3①·§28조의5①)",
      body: "배우자는 주소 분리 여부와 무관하게 항상 동일 1세대이므로, 배우자에게 양도·부담부증여하더라도 세대의 2주택 상태가 해소되지 않으며 배우자 취득 또한 외부 추가 취득이 아니므로 일시적 2주택 양도세·취득세 특례를 모두 배제하고 계산했습니다.",
    });
  }

  if (rates.effectiveAcquirerTempTwoHome || effectiveDonorTempTwoHome) {
    const bothRegulated = inp.regulatedZone && inp.priorHomeRegulated;
    const years = bothRegulated ? 2 : 3;
    warnings.push({
      level: "warn",
      tag: "처분기한",
      title: `일시적 2주택 종전주택 처분기한 ${years}년 확인 (2026.10.1 시행 개정 시행령 반영)`,
      body: bothRegulated
        ? "종전주택과 신규주택이 모두 조정대상지역에 소재하므로 신규 취득일부터 2년 이내에 종전주택을 처분해야 합니다(지방세법 시행령 §28조의5① · 소득세법 시행령 §155①1호, 경과조치 계약분 제외)."
        : "종전주택과 신규주택 중 어느 하나 이상이 비조정지역이므로 신규 취득일부터 3년 이내에 종전주택을 처분해야 특례가 유지됩니다.",
    });
  }

  if (isSpouse && inp.acquirerPriorHomes !== Math.max(0, inp.donorHomes - 1)) {
    warnings.push({
      level: "warn",
      tag: "세대합산",
      title: "배우자 간 이전 시 1세대 주택 수 일치 여부 점검 (지방세법 시행령 §28조의3①)",
      body: `배우자는 주소 분리 여부와 무관하게 동일 1세대이므로, 세목별 산입 제외 주택 차이가 없다면 수증자 기존 주택 수는 증여자 주택 수에서 대상 주택을 뺀 ${Math.max(0, inp.donorHomes - 1)}주택이어야 합니다.`,
    });
  }

  if (
    inp.relationship === "lineal_ascendant_minor" &&
    (inp.acquirerPriorHomes < Math.max(0, inp.donorHomes - 1) || inp.donorTempTwoHome || inp.acquirerTempTwoHome)
  ) {
    warnings.push({
      level: "warn",
      tag: "미성년세대",
      title: "미성년 자녀 세대분리 불가 — 부모와 동일 1세대 주택 수 합산 확인 (지방세법 시행령 §28조의3②1호 단서)",
      body: "미성년자는 주민등록 분리나 소득 요건과 무관하게 부모와 별도 1세대를 구성할 수 없습니다. 부모가 미성년 자녀에게 이전하는 경우 부모의 잔여 주택 수가 자녀의 1세대 기존 주택 수에 합산되며 동일 세대 내 이전은 일시적 2주택 특례 대상이 아닙니다.",
    });
  }

  if (relSpec.isImmediateFamily) {
    warnings.push({
      level: "info",
      tag: "사후관리",
      title: "가족 간 매매 증여추정(상증세법 §44) 및 10년 이월과세(소득세법 §97조의2) 유의",
      body: "배우자·직계존비속에게 직접 양도(A안)할 때는 매수자의 자금출처와 실제 대금 이체 증빙이 필수이며, 증여·부담부증여(B·C안) 취득 후 10년 이내 제3자에게 재양도하면 당초 증여자 취득가액 기준 이월과세가 적용됩니다.",
    });
  }

  if (inp.debt > 0 && inp.marketPrice > 600_000_000) {
    warnings.push({
      level: "info",
      tag: "세율기준",
      title: "부담부증여 유상분 주택 취득세율 구간 판정 기준 (조심 2023지4991)",
      body: "부담부증여 채무인수분(유상분)의 1~3% 주택 유상거래 세율은 조세심판원 보수 기준(조심 2023지4991)에 따라 채무액 단독이 아닌 전체 주택 시가를 기준으로 산정했습니다.",
    });
  }

  return warnings;
}

/**
 * 핵심 3전략(A: 일반양도/유상매매, B: 단순증여, C: 부담부증여) 통합 계산
 */
export function calculateHouseTax(rawInput) {
  const check = validateHouseTaxInput(rawInput);
  if (!check.valid) {
    return check;
  }
  const inp = check.normalized;
  const M = BigInt(inp.marketPrice);
  const debtBig = BigInt(inp.debt);
  const relSpec = RELATIONSHIP_SPECS[inp.relationship];

  const debtRecognized = inp.debt > 0 && (!relSpec.isImmediateFamily || inp.debtAssumptionProven);
  const effectiveDebtBig = debtRecognized ? debtBig : 0n;
  const debtPaidRecognized = debtRecognized && (!relSpec.isImmediateFamily || inp.acquirerDebtProof);

  const rates = resolveAcqRates(inp);

  // Strategy A: Direct Sale / Purchase (일반양도 · 유상매매)
  const cgtA = computeCgt(inp, true, M);
  const acqA = computeAcqOnBase(M, rates.paidBaseBp5, rates.paidEduBp5, rates.paidRuralBp5);
  const totalTaxA = cgtA.totalCgt + acqA.totalAcqTax;

  // Strategy B: Direct Gift (단순증여)
  const giftB = computeGiftTax(inp, 0n);
  const acqB = computeAcqOnBase(M, rates.freeBaseBp5, rates.freeEduBp5, rates.freeRuralBp5);
  const totalTaxB = giftB.finalGiftTax + acqB.totalAcqTax;

  // Strategy C: Burdened Gift (부담부증여)
  const cgtC = computeCgt(inp, false, effectiveDebtBig);
  const giftC = computeGiftTax(inp, effectiveDebtBig);
  let acqCPaid;
  let acqCFree;
  let acqCTotal;
  if (!debtPaidRecognized) {
    // 지방세법 §7⑪⑫ 미입증 또는 채무 0: 전체 시가 단일 과세표준 무상취득(단순증여와 0원 오차 일치)
    acqCPaid = { taxBase: 0, acqTax: 0, localEduTax: 0, ruralSpecialTax: 0, totalAcqTax: 0 };
    acqCFree = computeAcqOnBase(M, rates.freeBaseBp5, rates.freeEduBp5, rates.freeRuralBp5);
    acqCTotal = acqCFree.totalAcqTax;
  } else {
    acqCPaid = computeAcqOnBase(effectiveDebtBig, rates.paidBaseBp5, rates.paidEduBp5, rates.paidRuralBp5);
    acqCFree = computeAcqOnBase(M - effectiveDebtBig, rates.freeBaseBp5, rates.freeEduBp5, rates.freeRuralBp5);
    acqCTotal = acqCPaid.totalAcqTax + acqCFree.totalAcqTax;
  }
  const totalTaxC = cgtC.totalCgt + giftC.finalGiftTax + acqCTotal;

  const effRateBp = (tax) => Number(divRoundHalfUp(BigInt(tax) * 10_000n, M)); // 0.01% 단위 정수 (예: 1822 = 18.22%)

  const strategies = {
    sale: {
      id: "sale",
      code: "A",
      name: "일반양도 (유상매매)",
      cgt: cgtA,
      giftTax: {
        grossGiftValue: 0,
        recognizedDebt: 0,
        taxableGiftValue: 0,
        remainingRelDeduction: 0,
        marriageDeduction: 0,
        totalDeduction: 0,
        taxBase: 0,
        belowTaxFloor: false,
        bracketRatePct: 0,
        progressiveDeduction: 0,
        calculatedTax: 0,
        filingCredit: 0,
        finalGiftTax: 0,
      },
      acquisition: {
        paidPortion: acqA,
        freePortion: { taxBase: 0, acqTax: 0, localEduTax: 0, ruralSpecialTax: 0, totalAcqTax: 0 },
        acqTax: acqA.acqTax,
        localEduTax: acqA.localEduTax,
        ruralSpecialTax: acqA.ruralSpecialTax,
        totalAcqTax: acqA.totalAcqTax,
      },
      sellerTax: cgtA.totalCgt,
      acquirerTax: acqA.totalAcqTax,
      totalTax: totalTaxA,
      effectiveRateBp: effRateBp(totalTaxA),
    },
    gift: {
      id: "gift",
      code: "B",
      name: "단순증여",
      cgt: {
        transferValue: 0,
        allocatedAcqPrice: 0,
        allocatedExpenses: 0,
        rawGain: 0,
        oneHomeExempt: cgtA.oneHomeExempt,
        treatedAsOneHome: cgtA.treatedAsOneHome,
        taxableGain: 0,
        ltTable: cgtA.ltTable,
        ltRatePct: cgtA.ltRatePct,
        ltDeduction: 0,
        incomeAmount: 0,
        basicDeduction: 0,
        taxBase: 0,
        bracketRatePct: 0,
        progressiveDeduction: 0,
        basicTax: 0,
        heavyApplied: cgtA.heavyApplied,
        heavyAddRatePct: cgtA.heavyAddRatePct,
        heavySurchargeTax: 0,
        progressiveTotalTax: 0,
        shortTermRatePct: cgtA.shortTermRatePct,
        shortTermTax: 0,
        shortTermApplied: false,
        nationalTax: 0,
        localIncomeTax: 0,
        totalCgt: 0,
      },
      giftTax: giftB,
      acquisition: {
        paidPortion: { taxBase: 0, acqTax: 0, localEduTax: 0, ruralSpecialTax: 0, totalAcqTax: 0 },
        freePortion: acqB,
        acqTax: acqB.acqTax,
        localEduTax: acqB.localEduTax,
        ruralSpecialTax: acqB.ruralSpecialTax,
        totalAcqTax: acqB.totalAcqTax,
      },
      sellerTax: 0,
      acquirerTax: totalTaxB,
      totalTax: totalTaxB,
      effectiveRateBp: effRateBp(totalTaxB),
    },
    burdened: {
      id: "burdened",
      code: "C",
      name: "부담부증여",
      debtRecognized,
      effectiveDebt: Number(effectiveDebtBig),
      debtPaidRecognized,
      cgt: cgtC,
      giftTax: giftC,
      acquisition: {
        paidPortion: acqCPaid,
        freePortion: acqCFree,
        acqTax: acqCPaid.acqTax + acqCFree.acqTax,
        localEduTax: acqCPaid.localEduTax + acqCFree.localEduTax,
        ruralSpecialTax: acqCPaid.ruralSpecialTax + acqCFree.ruralSpecialTax,
        totalAcqTax: acqCTotal,
      },
      sellerTax: cgtC.totalCgt,
      acquirerTax: giftC.finalGiftTax + acqCTotal,
      totalTax: totalTaxC,
      effectiveRateBp: effRateBp(totalTaxC),
    },
  };

  const ordered = [strategies.sale, strategies.gift, strategies.burdened];
  const minTotalTax = Math.min(totalTaxA, totalTaxB, totalTaxC);
  const bestList = ordered.filter((s) => s.totalTax === minTotalTax);
  const bestStrategyIds = bestList.map((s) => s.id);
  const isTie = bestStrategyIds.length > 1;
  const bestLabel = isTie
    ? `${bestList.map((s) => `${s.code}안(${s.name})`).join(" · ")} 동률 최저`
    : `${bestList[0].code}안 ${bestList[0].name} 최저`;

  const warnings = buildWarnings(inp, rates, cgtA, cgtC, debtRecognized, debtPaidRecognized);

  return {
    valid: true,
    engineVersion: ENGINE_VERSION,
    asOfDate: AS_OF_DATE,
    input: inp,
    rates: {
      acquirerPostHomes: rates.acquirerPostHomes,
      effectiveAcquirerTempTwoHome: rates.effectiveAcquirerTempTwoHome,
      paidHeavyTier: rates.paidHeavyTier,
      paidBaseBp5: Number(rates.paidBaseBp5),
      paidEduBp5: Number(rates.paidEduBp5),
      paidRuralBp5: Number(rates.paidRuralBp5),
      paidTotalBp5: Number(rates.paidTotalBp5),
      freeHeavy: rates.freeHeavy,
      freeBaseBp5: Number(rates.freeBaseBp5),
      freeEduBp5: Number(rates.freeEduBp5),
      freeRuralBp5: Number(rates.freeRuralBp5),
      freeTotalBp5: Number(rates.freeTotalBp5),
    },
    strategies,
    comparison: {
      minTotalTax,
      bestStrategyIds,
      isTie,
      bestLabel,
      burdenedVsGiftSaving: totalTaxB - totalTaxC,
      saleVsGiftSaving: totalTaxB - totalTaxA,
      burdenedVsSaleDiff: totalTaxC - totalTaxA,
    },
    warnings,
  };
}

/**
 * 인수채무 민감도 분석 (0% ~ 100% 등분점 + 세율·공제 경계 후보점 탐색)
 */
export function computeDebtSensitivity(validInput, steps = 10) {
  const check = validateHouseTaxInput(validInput);
  if (!check.valid) return check;
  const inp = check.normalized;
  const M = inp.marketPrice;
  const rows = [];
  const stepCount = Math.max(2, Math.min(20, Math.trunc(steps)));

  for (let i = 0; i <= stepCount; i++) {
    const ratioPct = Math.round((i * 100) / stepCount);
    const d = Number(divRoundHalfUp(BigInt(M) * BigInt(i), BigInt(stepCount)));
    const res = calculateHouseTax({ ...inp, debt: d });
    if (res.valid) {
      const b = res.strategies.burdened;
      rows.push({
        stepIndex: i,
        ratioPct,
        debt: d,
        cgt: b.cgt.totalCgt,
        giftTax: b.giftTax.finalGiftTax,
        acqTax: b.acquisition.totalAcqTax,
        totalTax: b.totalTax,
        savingVsDirectGift: res.comparison.burdenedVsGiftSaving,
      });
    }
  }

  // 세액 경계점(증여공제 한도, 과세최저한, 증여세 구간 경계) 추가 탐색하여 최적 채무 후보 도출
  const relSpec = RELATIONSHIP_SPECS[inp.relationship];
  const maxGiftDed =
    Math.max(0, relSpec.deduction - inp.priorDeductionUsed) +
    (relSpec.allowsMarriageDeduction && inp.marriageChildbirthDeduction ? MARRIAGE_CHILDBIRTH_DEDUCTION : 0);
  const candidateDebts = new Set(rows.map((r) => r.debt));
  candidateDebts.add(inp.debt);
  for (let pct = 0; pct <= 100; pct++) {
    candidateDebts.add(Number(divRoundHalfUp(BigInt(M) * BigInt(pct), 100n)));
  }
  for (const giftTarget of [0, GIFT_TAX_MIN_BASE - 1, 100_000_000, 500_000_000, 1_000_000_000, 3_000_000_000]) {
    const d = M - maxGiftDed - giftTarget;
    if (d >= 0 && d <= M) candidateDebts.add(d);
  }

  let optimalCandidate = null;
  for (const d of candidateDebts) {
    const res = calculateHouseTax({ ...inp, debt: d });
    if (!res.valid) continue;
    const b = res.strategies.burdened;
    if (
      !optimalCandidate ||
      b.totalTax < optimalCandidate.totalTax ||
      (b.totalTax === optimalCandidate.totalTax && d < optimalCandidate.debt)
    ) {
      optimalCandidate = {
        debt: d,
        cgt: b.cgt.totalCgt,
        giftTax: b.giftTax.finalGiftTax,
        acqTax: b.acquisition.totalAcqTax,
        totalTax: b.totalTax,
        savingVsDirectGift: res.comparison.burdenedVsGiftSaving,
      };
    }
  }

  return { valid: true, rows, optimalCandidate };
}

export function formatKrw(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return "-";
  return `${Math.round(amount).toLocaleString("ko-KR")}원`;
}

export function formatSignedKrw(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return "-";
  const r = Math.round(amount);
  return r > 0 ? `+${r.toLocaleString("ko-KR")}원` : `${r.toLocaleString("ko-KR")}원`;
}

export function formatKoreanShort(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return "-";
  const r = Math.round(amount);
  if (r === 0) return "0원";
  const sign = r < 0 ? "-" : "";
  const abs = Math.abs(r);
  if (abs >= 100_000_000) {
    const eok = Math.floor(abs / 100_000_000);
    const man = Math.round((abs % 100_000_000) / 10_000);
    if (man === 0) return `${sign}${eok.toLocaleString("ko-KR")}억 원`;
    if (man === 10_000) return `${sign}${(eok + 1).toLocaleString("ko-KR")}억 원`;
    return `${sign}${eok.toLocaleString("ko-KR")}억 ${man.toLocaleString("ko-KR")}만 원`;
  }
  if (abs >= 10_000) {
    return `${sign}${Math.round(abs / 10_000).toLocaleString("ko-KR")}만 원`;
  }
  return `${sign}${abs.toLocaleString("ko-KR")}원`;
}

export function formatBp5Pct(bp5, digits = 2) {
  if (typeof bp5 !== "number" || !Number.isFinite(bp5)) return "-";
  const pct = bp5 / 1000;
  return `${pct.toFixed(digits).replace(/\.?0+$/, "")}%`;
}
