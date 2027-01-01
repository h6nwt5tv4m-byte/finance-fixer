/**
 * 재무해결사 — 다주택 양도·증여·부담부증여 3세목 통합 시뮬레이터 계산 엔진
 * Standalone Pure ES Module (Browser & Node.js 100% 호환, 외부 의존성 0)
 *
 * 법령 기준일: 2026-12-26 (국가법령정보센터 현행 시행 법령 기준)
 *  - 지방세법 §7⑪⑫, §10조의2, §11①2호·8호, §13조의2①·②, §103조의3, §151①1호
 *  - 지방세법 시행령 §28조의3, §28조의4, §28조의5(2026.9.30 개정·10.1 시행 일시적 2주택 2년/3년), §28조의6
 *  - 농어촌특별세법 §4 11호 및 같은 법 시행령 §4⑤ (국민주택규모 85㎡ 이하 비과세), §5①6호 (85㎡ 초과 세율)
 *  - 소득세법 §55①, §88 1호(부담부증여 채무액 양도)·6호(1세대), §89①3호, §95②(표1·표2), §97, §103①, §104①·⑦
 *  - 소득세법 시행령 §154①, §155①(2026.9.30 개정·10.1 시행), §159①, §159조의4, §160①, §167조의3, §167조의10(2026.5.9 중과 유예 만료, ①15호 일시적 2주택은 §154① 요건 충족 주택만 중과 제외)
 *  - 상속세 및 증여세법 §26, §44, §47①③, §53, §53조의2(혼인·출산 1억), §55②(과세최저한 50만원), §56, §69②(신고세액공제 3%)
 *
 * 시행 예정 개정(법률 제22151호, 2026.12.22 공포) — 계산에는 반영하지 않고 경고·유의사항으로만 안내한다:
 *  - 소득세법 §104⑧(2027.1.1 시행): 조정대상지역 다주택 중 대통령령으로 정하는 주택은 2027년 양도분 +5%p(입주권·분양권을 합쳐 3주택 이상이면 +10%p),
 *    2028년 양도분 +10%p(+15%p). 부칙 §14②: 2026.5.10~12.31 양도분도 2027.1.1 이후 예정·확정신고하면 +5%p(+10%p).
 *    대상 주택을 정하는 시행령은 2027-01-02 현재 공포 전. 보유 2년 미만 비교과세 근거는 §104⑦ 후단 → §104⑨.
 *  - 지방세법 §103조의3⑪(법률 제22177호, 2026.12.31 공포·2027.1.1 시행): 지방세법 시행령이 정하는 주택의 개인지방소득세 가산세율은 2027년 양도분 +0.5%p(입주권·분양권을 합쳐 3주택 이상이면 +1%p),
 *    2028년 양도분 +1%p(+1.5%p). 부칙 §10②: 2026.5.10~12.31 양도분도 2027.1.1 이후 예정·확정신고하면 +0.5%p(+1%p).
 *  - 소득세법 §103① 단서(2027.1.1 이후 양도): 장기거주주택(1세대 1주택·거주 10년 이상·양도가액 30억 이하·특수관계인 양도 제외) 기본공제 2,500만 원.
 *  - 소득세법 §95(2028.1.1 이후 양도): 장기보유특별공제 → 장기거주 소득공제(2029년부터 거주기간만 반영).
 *
 * 정밀도 규칙:
 *  - 모든 금액 연산은 IEEE-754 부동소수점 오차를 원천 배제하기 위해 BigInt 정확 유리수 연산으로 수행한다.
 *  - 원 미만 끝수는 각 산출 단계별로 사사오입(0.5 이상 올림, divRoundHalfUp)하여 1원 단위 정수로 산출한다.
 *    (실제 고지·자진납부서상의 세목별 10원 미만 절사는 국고금 관리법 §47①·지방세기본법 §59 고지 참조)
 */

export const ENGINE_VERSION = "2027.01.02-v1";
export const AS_OF_DATE = "2026-12-26";
export const MAX_SAFE_KRW = Number.MAX_SAFE_INTEGER; // 9,007,199,254,740,991

export const HIGH_PRICE_HOME_THRESHOLD = 1_200_000_000; // 소득세법 §89①3호 12억 원
export const CGT_BASIC_DEDUCTION = 2_500_000; // 소득세법 §103① 250만 원 (2027.1.1 이후 양도하는 장기거주주택은 단서에 따라 2,500만 원 — 계산 미반영, 안내만)
export const LONG_RESIDENCE_BASIC_DEDUCTION_2027 = 25_000_000; // 소득세법 §103① 단서(2026.12.22 개정, 2027.1.1 이후 양도분)
export const LONG_RESIDENCE_MIN_YEARS_2027 = 10; // 같은 단서: 보유기간 중 거주기간 10년 이상
export const LONG_RESIDENCE_MAX_PRICE_2027 = 3_000_000_000; // 같은 단서: 양도가액 30억 원 이하
export const GIFT_TAX_MIN_BASE = 500_000; // 상증세법 §55② 과세최저한 50만 원 미만 미부과
export const MARRIAGE_CHILDBIRTH_DEDUCTION = 100_000_000; // 상증세법 §53조의2 1억 원
export const REGULATED_GIFT_ACQ_ASSESSED_THRESHOLD = 300_000_000; // 지방세법 시행령 §28조의6① 시가표준액 3억 원
export const GIFT_ACQ_BASE_CHOICE_ASSESSED_MAX = 100_000_000; // 지방세법 §10조의2②2호·시행령 §14조의2 시가표준액 1억 원 이하: 시가인정액·시가표준액 중 선택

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
    isGenerationSkip: false,
    isMinor: true,
  },
  grandchild_adult: {
    id: "grandchild_adult",
    label: "조부모 → 성년 손자녀 (공제 5천만 · 세대생략 30% 할증, 상증세법 §57)",
    shortLabel: "성년 손자녀",
    deduction: 50_000_000,
    isImmediateFamily: true,
    allowsMarriageDeduction: true,
    isGenerationSkip: true,
    isMinor: false,
  },
  grandchild_minor: {
    id: "grandchild_minor",
    label: "조부모 → 미성년 손자녀 (공제 2천만 · 세대생략 30% / 20억 초과 40% 할증, 상증세법 §57)",
    shortLabel: "미성년 손자녀",
    deduction: 20_000_000,
    isImmediateFamily: true,
    allowsMarriageDeduction: false,
    isGenerationSkip: true,
    isMinor: true,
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

  // 선택 입력: 받는 사람이 양도·증여자와 같은 세대인지 (소득세법 §88 6호).
  // 없으면 '별도 세대'로 보되, 미성년 자녀는 따로 1세대를 구성할 수 없으므로(같은 법 시행령 §152조의3 3호 단서) '같은 세대'로 본다.
  if (raw.recipientSameHousehold !== undefined && typeof raw.recipientSameHousehold !== "boolean") {
    errors.push("받는 사람 같은 세대 여부: 예/아니오(boolean) 값이어야 합니다.");
  }
  // 선택 입력: 취득세 기준(지방세법 시행령 §28조의3)으로 같은 세대인지. 양도세와 취득세는 세대를 따로 판정한다.
  // 예) 65세 이상 부모를 모시려고 합친 30세 이상 자녀는 양도세로는 같은 세대지만 취득세로는 별도 세대다(같은 조 ②2호).
  // 없으면 위의 양도세 기준 값을 그대로 쓴다.
  if (raw.recipientSameHouseholdAcq !== undefined && typeof raw.recipientSameHouseholdAcq !== "boolean") {
    errors.push("취득세 기준 같은 세대 여부: 예/아니오(boolean) 값이어야 합니다.");
  }
  if (raw.roundingMode !== undefined && raw.roundingMode !== "standard_round" && raw.roundingMode !== "nts_trunc") {
    errors.push("단수 처리 방식(roundingMode)은 'standard_round' 또는 'nts_trunc'여야 합니다.");
  }
  if (raw.transferYear !== undefined && raw.transferYear !== 2026 && raw.transferYear !== 2027) {
    errors.push("양도·증여 연도(transferYear)는 2026 또는 2027이어야 합니다.");
  }
  if (raw.saleToNonRelatedParty !== undefined && typeof raw.saleToNonRelatedParty !== "boolean") {
    errors.push("A안 제3자(비특수관계인) 양도 비교 여부: 예/아니오(boolean) 값이어야 합니다.");
  }
  if (
    raw.ownershipShareRatioBp !== undefined &&
    (!isStrictSafeNonNegInt(raw.ownershipShareRatioBp, 10_000) || raw.ownershipShareRatioBp < 1)
  ) {
    errors.push("공동소유·분할양도 지분비율(ownershipShareRatioBp)은 1 ~ 10000 범위의 정수여야 합니다.");
  }
  if (raw.skipSurchargeExempt !== undefined && typeof raw.skipSurchargeExempt !== "boolean") {
    errors.push("세대생략 대습상속 할증 제외 여부(skipSurchargeExempt): 예/아니오(boolean) 값이어야 합니다.");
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

  const recipientSameHousehold =
    raw.recipientSameHousehold === undefined
      ? raw.relationship === "lineal_ascendant_minor"
      : raw.recipientSameHousehold;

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
      recipientSameHousehold,
      recipientSameHouseholdAcq:
        raw.recipientSameHouseholdAcq === undefined ? recipientSameHousehold : raw.recipientSameHouseholdAcq,
      cgtHeavyExempt: raw.cgtHeavyExempt,
      holdingYears: raw.holdingYears + 0,
      residenceYears: raw.residenceYears + 0,
      acquirerPriorHomes: raw.acquirerPriorHomes + 0,
      acquirerTempTwoHome: raw.acquirerTempTwoHome,
      priorHomeRegulated: raw.priorHomeRegulated,
      debtAssumptionProven: raw.debtAssumptionProven,
      acquirerDebtProof: raw.acquirerDebtProof,
      roundingMode: raw.roundingMode === undefined ? "standard_round" : raw.roundingMode,
      transferYear: raw.transferYear === undefined ? 2026 : raw.transferYear,
      saleToNonRelatedParty: raw.saleToNonRelatedParty === true,
      ownershipShareRatioBp: raw.ownershipShareRatioBp === undefined ? 10_000 : raw.ownershipShareRatioBp + 0,
      skipSurchargeExempt: raw.skipSurchargeExempt === true,
    },
  };
}

function trunc10Big(n) {
  return n <= 0n ? 0n : (n / 10n) * 10n;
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
 * 받는 사람이 양도·증여자와 같은 1세대인지 — 양도세 기준 (소득세법 §88 6호). 취득세 기준은 isSameHouseholdForAcqTax.
 * 배우자는 생계를 달리해도 항상 같은 세대이고, 친족 외 타인은 1세대(가족단위)에 들어갈 수 없으므로 입력을 무시한다.
 * 미성년 자녀는 입력이 없으면 같은 세대다(정규화 단계). 조부모가 따로 사는 손자녀에게 넘기는 경우처럼
 * 양도·증여자와 세대가 다를 때만 '별도 세대'를 명시해서 넘긴다.
 */
function isSameHouseholdTransfer(inp) {
  if (inp.relationship === "spouse") return true;
  if (inp.relationship === "non_relative") return false;
  return inp.recipientSameHousehold === true;
}

/**
 * 받는 사람이 양도·증여자와 같은 1세대인지 — 취득세 기준 (지방세법 시행령 §28조의3).
 * 세대별 주민등록표 기준이고, 동거봉양 합가·취득 후 60일 이내 세대분리 등(같은 조 ②항)은 별도 세대라 양도세 판정과 갈릴 수 있다.
 * 배우자는 늘 같은 세대(①항)이고 친족 외 타인은 가족이 아니므로 입력을 무시한다.
 */
function isSameHouseholdForAcqTax(inp) {
  if (inp.relationship === "spouse") return true;
  if (inp.relationship === "non_relative") return false;
  return inp.recipientSameHouseholdAcq === true;
}

/**
 * 양도자 일시적 2주택 특례(소득세법 시행령 §155①)를 계산에 쓸 수 있는지.
 * 종전주택을 같은 세대원에게 양도·부담부증여하면 특례가 적용되지 않는다(국세청 서면인터넷방문상담5팀-1191, 2007.4.11.).
 */
function isDonorTempTwoHomeEffective(inp) {
  return !isSameHouseholdTransfer(inp) && inp.donorHomes === 2 && inp.donorTempTwoHome;
}

/** 취득자 일시적 2주택(지방세법 시행령 §28조의5) 선택이 의미를 갖는 입력인지: 조정대상지역에서 1주택자가 2주택째를 취득할 때 */
function isAcquirerTempTwoHomeSelected(inp) {
  return inp.regulatedZone && inp.acquirerPriorHomes === 1 && inp.acquirerTempTwoHome;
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

  const effectiveDonorTempTwoHome = isDonorTempTwoHomeEffective(inp);
  const treatedAsOneHome = inp.donorHomes === 1 || effectiveDonorTempTwoHome;
  const oneHomeExempt =
    treatedAsOneHome && inp.holdingYears >= 2 && (!inp.regulatedAtAcq || inp.residenceYears >= 2);
  // 소득세법 시행령 §167조의10①15호: 일시적 2주택은 §154① 요건(보유 2년, 취득 당시 조정대상지역이면 원칙적으로 거주 2년)을
  // 모두 채운 주택만 중과에서 빠진다(종전주택을 따로 빼 주던 같은 항 8호는 2023.2.28 삭제).
  const heavyExcludedAsOneHome = inp.donorHomes === 1 || (effectiveDonorTempTwoHome && oneHomeExempt);
  const heavyApplied =
    inp.regulatedZone && !heavyExcludedAsOneHome && inp.donorHomes >= 2 && !inp.cgtHeavyExempt;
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
      longResidenceDed2027Applied: false,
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

  // 소득세법 §103① 단서·④·⑤ (2026.12.22 공포, 2027.1.1 이후 양도분 시행 — 시행령 공포 전 법률 본문 기준 시산):
  // 1세대 1주택(실제 1주택)으로서 보유기간 중 거주기간 10년 이상·양도가액 30억 원 이하 주택을 특수관계인이 아닌 자에게 양도할 때 연 2,500만 원 공제
  // (배우자 외 2인 이상 공동소유·분할양도는 보유지분·분할양도 비율 안분 §103④; 가족 간 부담부증여 채무분 및 친족 매매는 특수관계인 양도라 250만 원 유지)
  const isNonRelatedTransfer =
    inp.relationship === "non_relative" || (isFullSale && inp.saleToNonRelatedParty === true);
  const longResidenceDed2027Applied =
    inp.transferYear === 2027 &&
    isNonRelatedTransfer &&
    inp.donorHomes === 1 &&
    oneHomeExempt &&
    inp.residenceYears >= LONG_RESIDENCE_MIN_YEARS_2027 &&
    inp.marketPrice <= LONG_RESIDENCE_MAX_PRICE_2027;

  const base250Big = BigInt(CGT_BASIC_DEDUCTION);
  let basicDedCap = base250Big;
  if (longResidenceDed2027Applied) {
    const raw2500Scaled =
      inp.ownershipShareRatioBp === 10_000
        ? BigInt(LONG_RESIDENCE_BASIC_DEDUCTION_2027)
        : inp.roundingMode === "nts_trunc"
        ? (BigInt(LONG_RESIDENCE_BASIC_DEDUCTION_2027) * BigInt(inp.ownershipShareRatioBp)) / 10_000n
        : divRoundHalfUp(BigInt(LONG_RESIDENCE_BASIC_DEDUCTION_2027) * BigInt(inp.ownershipShareRatioBp), 10_000n);
    basicDedCap = raw2500Scaled > base250Big ? raw2500Scaled : base250Big;
  }
  const basicDeductionBig = incomeAmountBig < basicDedCap ? incomeAmountBig : basicDedCap;
  const taxBaseBig = incomeAmountBig - basicDeductionBig;

  const prog = calcProgressiveBig(taxBaseBig, INCOME_TAX_BRACKETS);
  const heavySurchargeBig =
    taxBaseBig > 0n && heavyAddRatePct > 0 ? divRoundHalfUp(taxBaseBig * BigInt(heavyAddRatePct), 100n) : 0n;
  const progressiveTotalBig = prog.tax + heavySurchargeBig;

  const shortTermTaxBig =
    taxBaseBig > 0n && shortTermRatePct > 0 ? divRoundHalfUp(taxBaseBig * BigInt(shortTermRatePct), 100n) : 0n;

  let shortTermApplied;
  let nationalTaxBig;
  let localIncomeTaxBig;
  if (inp.roundingMode === "nts_trunc") {
    // 국고금 관리법 §47① · 지방세법 §103조의3 · 지방세기본법 §59 (세목별 10원 미만 절사 — tax-check 0원 일치)
    const progPctBig = BigInt(prog.ratePct + heavyAddRatePct);
    const shortPctBig = BigInt(shortTermRatePct);
    const progCents =
      taxBaseBig > 0n && taxBaseBig * progPctBig > prog.progressiveDeduction * 100n
        ? taxBaseBig * progPctBig - prog.progressiveDeduction * 100n
        : 0n;
    const shortCents = taxBaseBig > 0n ? taxBaseBig * shortPctBig : 0n;
    shortTermApplied = shortCents > progCents;
    const chosenCents = shortTermApplied ? shortCents : progCents;
    nationalTaxBig = trunc10Big(chosenCents / 100n);
    localIncomeTaxBig = trunc10Big(chosenCents / 1000n);
  } else {
    shortTermApplied = shortTermTaxBig > progressiveTotalBig;
    nationalTaxBig = shortTermApplied ? shortTermTaxBig : progressiveTotalBig;
    localIncomeTaxBig = divRoundHalfUp(nationalTaxBig, 10n);
  }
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
    longResidenceDed2027Applied,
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
  let baseCalculatedTaxBig = 0n;

  // 상증세법 §57① · 시행령 §46조의3: 자녀가 아닌 직계비속(손자녀) 증여 시 산출세액의 30%(미성년자이면서 증여재산가액 20억 초과 시 40%) 가산
  // 단, 최근친 직계비속(자녀)이 사망하여 그 사망자의 최근친 직계비속이 증여받은 대습의 경우(skipSurchargeExempt)는 할증 제외
  const skipSurchargeRatePct =
    relSpec.isGenerationSkip && !inp.skipSurchargeExempt
      ? relSpec.isMinor && M > 2_000_000_000n
        ? 40
        : 30
      : 0;

  let skipSurchargeTaxBig = 0n;
  let calculatedTaxBig = 0n;
  let filingCreditBig = 0n;
  let finalGiftTaxBig = 0n;

  if (taxBaseBig >= BigInt(GIFT_TAX_MIN_BASE)) {
    const prog = calcProgressiveBig(taxBaseBig, GIFT_TAX_BRACKETS);
    bracketRatePct = prog.ratePct;
    progressiveDeductionBig = prog.progressiveDeduction;
    baseCalculatedTaxBig = prog.tax;

    if (inp.roundingMode === "nts_trunc") {
      // 국고금 관리법 §47①·② · 상증세법 §57① · §69② · 별지 제10호 서식:
      // 산출세액(원 미만 절사) + 세대생략 가산액(원 미만 절사) = T 에서 신고세액공제 floor(0.03 × T) 차감 후 10원 미만 절사
      const rawCents =
        taxBaseBig * BigInt(bracketRatePct) > progressiveDeductionBig * 100n
          ? taxBaseBig * BigInt(bracketRatePct) - progressiveDeductionBig * 100n
          : 0n;
      baseCalculatedTaxBig = rawCents / 100n;
      skipSurchargeTaxBig =
        skipSurchargeRatePct > 0 ? (baseCalculatedTaxBig * BigInt(skipSurchargeRatePct)) / 100n : 0n;
      calculatedTaxBig = baseCalculatedTaxBig + skipSurchargeTaxBig;
      filingCreditBig = inp.applyFilingCredit ? (calculatedTaxBig * 3n) / 100n : 0n;
      finalGiftTaxBig = trunc10Big(calculatedTaxBig > filingCreditBig ? calculatedTaxBig - filingCreditBig : 0n);
    } else {
      skipSurchargeTaxBig =
        skipSurchargeRatePct > 0 ? divRoundHalfUp(baseCalculatedTaxBig * BigInt(skipSurchargeRatePct), 100n) : 0n;
      calculatedTaxBig = baseCalculatedTaxBig + skipSurchargeTaxBig;
      filingCreditBig = inp.applyFilingCredit ? divRoundHalfUp(calculatedTaxBig * 3n, 100n) : 0n;
      finalGiftTaxBig = calculatedTaxBig > filingCreditBig ? calculatedTaxBig - filingCreditBig : 0n;
    }
  }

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
    baseCalculatedTax: Number(baseCalculatedTaxBig),
    skipSurchargeRatePct,
    skipSurchargeTax: Number(skipSurchargeTaxBig),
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
  const acquirerPostHomes = inp.acquirerPriorHomes + 1;
  // 지방세법 시행령 §28조의5①: 1개를 가진 1세대가 '다른 1주택을 추가로 취득'한 경우만 일시적 2주택이다.
  // 배우자·같은 세대원에게서 받으면 세대의 주택 수가 그대로여서 추가 취득이 아니다.
  const effectiveAcquirerTempTwoHome = isAcquirerTempTwoHomeSelected(inp) && !isSameHouseholdForAcqTax(inp);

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

function computeAcqOnBase(baseBig, baseBp5, eduBp5, ruralBp5, roundingMode = "standard_round") {
  if (baseBig <= 0n) {
    return { taxBase: 0, acqTax: 0, localEduTax: 0, ruralSpecialTax: 0, totalAcqTax: 0 };
  }
  const acqTaxBig =
    roundingMode === "nts_trunc"
      ? trunc10Big((baseBig * baseBp5) / 100_000n)
      : divRoundHalfUp(baseBig * baseBp5, 100_000n);
  const eduTaxBig =
    roundingMode === "nts_trunc"
      ? trunc10Big((baseBig * eduBp5) / 100_000n)
      : divRoundHalfUp(baseBig * eduBp5, 100_000n);
  const ruralTaxBig =
    roundingMode === "nts_trunc"
      ? trunc10Big((baseBig * ruralBp5) / 100_000n)
      : divRoundHalfUp(baseBig * ruralBp5, 100_000n);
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

  // 보유 2년 미만이면 단기세율 세액이 중과세율 세액보다 클 때 단기세율로 계산한다. 경고가 실제 적용 세율과 어긋나지 않게 안별로 가른다.
  const burdenedHasCgt = cgtBurdened.transferValue > 0;
  const shortTermAny = cgtSale.shortTermApplied || cgtBurdened.shortTermApplied;
  const shortTermAll = cgtSale.shortTermApplied && (!burdenedHasCgt || cgtBurdened.shortTermApplied);

  if (cgtSale.heavyApplied) {
    warnings.push({
      level: "danger",
      tag: "양도중과",
      title: `조정대상지역 다주택 양도세 중과 (+${cgtSale.heavyAddRatePct}%p · 장특공 0%, 소득세법 §104⑦)`,
      body: "다주택자 양도세 중과 한시 배제가 2026년 5월 9일 종료됨에 따라, 조정대상지역 내 다주택 양도(및 부담부증여 채무분)에 기본세율 가산(+20%p/+30%p)과 장기보유특별공제 배제가 적용되었습니다." +
        (shortTermAny
          ? ` 다만 보유 2년 미만이라 단기세율(${cgtSale.shortTermRatePct}%) 세액이 더 큰 ${shortTermAll ? "경우여서 단기세율 세액을 적용했습니다" : "안은 단기세율 세액을 적용했습니다"}.`
          : "") +
        " 2027.1.1 이후 양도분(2026.5.10~12.31 양도분 중 2027.1.1 이후 예정·확정신고분 포함)은 시행령이 정하는 주택이면 가산세율이 +5%p(입주권·분양권을 합쳐 3주택 이상이면 +10%p), 2028년 양도분은 +10%p(+15%p)로 낮아집니다(소득세법 제104조제8항, 2026.12.22 개정). 개인지방소득세 가산세율도 지방세법 시행령이 정하는 주택이면 2027년 양도분(2026.5.10~12.31 양도분 중 2027.1.1 이후 예정·확정신고분 포함)은 +0.5%p(입주권·분양권을 합쳐 3주택 이상이면 +1%p), 2028년 양도분은 +1%p(+1.5%p)로 낮아집니다(지방세법 제103조의3제11항·부칙 제10조, 2026.12.31 개정). 보유 2년 미만이면 낮아진 중과세율로 계산한 세액과 단기세율(양도소득세 60%·70%, 지방소득세 6%·7%)로 계산한 세액 중 큰 금액을 내므로 세금이 줄지 않을 수 있습니다(소득세법 제104조제9항, 지방세법 제103조의3제12항). 대상 주택 범위는 시행령 확정 뒤 반영합니다.",
    });
  }

  if (shortTermAny) {
    warnings.push({
      level: "danger",
      tag: "단기보유",
      title: `보유 2년 미만 주택 단기양도세율(${cgtSale.shortTermRatePct}%) 비교과세 (소득세법 §104①2·3호)`,
      body: `보유 1년 미만 70%, 1년 이상 2년 미만 60% 세율로 계산한 산출세액과 기본세율(중과 포함) 산출세액 중 큰 금액을 적용했습니다.${
        cgtSale.heavyApplied
          ? " 중과 주택의 비교과세 근거는 소득세법 제104조제7항 후단이며 2027.1.1부터 같은 조 제9항으로 옮겨 갑니다."
          : ""
      }`,
    });
  }

  if (rates.freeHeavy) {
    warnings.push({
      level: "danger",
      tag: "증여취득중과",
      title: `조정대상지역 공시가격 3억 이상 증여취득세 12% 중과 (실효 ${(Number(rates.freeTotalBp5) / 1000).toFixed(1)}%, 지방세법 §13조의2②)`,
      body: "조정대상지역 내 시가표준액 3억 원 이상 주택을 증여받으면 무상취득분 본세 12% 중과세율이 적용됩니다. 1세대 1주택자가 배우자·직계존비속에게 증여하는 경우만 제외됩니다(지방세법 시행령 §28조의6②1호).",
    });
  }

  if (rates.paidHeavyTier !== "none") {
    warnings.push({
      level: "danger",
      tag: "유상취득중과",
      title: `취득·수증자 1세대 취득 후 ${rates.acquirerPostHomes}주택 유상취득세 중과 (실효 ${(Number(rates.paidTotalBp5) / 1000).toFixed(1)}%)`,
      body: "유상매매(A안) 전체 시가 및 부담부증여(C안) 유상 인정 채무분에 다주택 유상취득 중과세율(8% 또는 12%)이 적용되었습니다." +
        (inp.regulatedZone
          ? " 다만 조정대상지역 지정고시일 이전에 매매계약을 맺고 계약금을 낸 사실 등이 증빙으로 확인되면 취득세에서는 지정되기 전에 취득한 것으로 봅니다(지방세법 §13조의2④). 이 계산은 그 경우를 따로 반영하지 않으니 해당하면 상담으로 확인해 주세요."
          : ""),
    });
  }

  const isSpouse = inp.relationship === "spouse";
  const isMinorChild = inp.relationship === "lineal_ascendant_minor";
  const effectiveDonorTempTwoHome = isDonorTempTwoHomeEffective(inp);
  const donorTempTwoHomeSelected = inp.donorHomes === 2 && inp.donorTempTwoHome;

  if (isSpouse && (inp.donorTempTwoHome || inp.acquirerTempTwoHome)) {
    warnings.push({
      level: "warn",
      tag: "특례배제",
      title: "배우자 간 동일 1세대 내 이전 — 일시적 2주택 양도세·취득세 특례 미적용 (소득세법 §88 6호·같은 법 시행령 §155①, 지방세법 시행령 §28조의3①·§28조의5①)",
      body: "배우자는 주소 분리 여부와 무관하게 항상 동일 1세대이므로, 배우자에게 양도·부담부증여하더라도 세대의 2주택 상태가 해소되지 않으며 배우자 취득 또한 외부 추가 취득이 아니므로 일시적 2주택 양도세·취득세 특례를 모두 배제하고 계산했습니다.",
    });
  }

  if (!isSpouse && donorTempTwoHomeSelected && isSameHouseholdTransfer(inp)) {
    // 미성년 자녀의 취득세 주택 수 합산은 아래 '미성년세대' 경고가 안내한다
    const remainingHomes = Math.max(0, inp.donorHomes - 1);
    const acqHomeCountNote =
      !isMinorChild && isSameHouseholdForAcqTax(inp) && inp.acquirerPriorHomes < remainingHomes
        ? ` 취득세 주택 수도 취득자의 1세대(원칙적으로 세대별 주민등록표에 함께 적힌 가족) 기준으로 세므로, 취득자 기존 주택 수에 양도자 세대가 계속 보유하는 ${remainingHomes}주택을 넣었는지 확인해 주세요(지방세법 시행령 §28조의3①·§28조의4).`
        : "";
    const minorNote = isMinorChild
      ? " 미성년 자녀는 따로 1세대를 구성할 수 없어 같은 세대로 보았습니다(소득세법 시행령 §152조의3). 조부모가 따로 사는 손자녀에게 넘기는 경우처럼 양도·증여자와 세대가 다르면 '별도 세대'를 선택해 다시 계산해 주세요."
      : "";
    warnings.push({
      level: "warn",
      tag: "특례배제",
      title: "같은 세대원에게 이전 — 일시적 2주택 양도세 특례 미적용 (소득세법 §88 6호·같은 법 시행령 §155①)",
      body: `종전주택을 같은 세대원에게 양도·부담부증여하면 세대의 2주택 상태가 그대로이므로 일시적 2주택 비과세 특례가 적용되지 않습니다(국세청 서면인터넷방문상담5팀-1191, 2007.4.11.). 일반 2주택으로 보아 양도세를 계산했습니다.${minorNote}${acqHomeCountNote}`,
    });
  }

  if (!isSpouse && isAcquirerTempTwoHomeSelected(inp) && isSameHouseholdForAcqTax(inp)) {
    warnings.push({
      level: "warn",
      tag: "특례배제",
      title: "같은 세대원에게 이전 — 일시적 2주택 취득세 특례 미적용 (지방세법 시행령 §28조의3·§28조의5①)",
      body: `같은 세대 안에서 집을 넘기면 세대의 주택 수가 그대로여서 '다른 주택을 추가로 취득한 경우'가 아닙니다. 유상취득분은 조정대상지역 2주택 중과세율(8%)로 계산했습니다.${
        isMinorChild
          ? " 조부모가 따로 사는 손자녀에게 넘기는 경우처럼 세대가 다르면 취득세 기준을 '별도 세대'로 바꿔 다시 계산해 주세요."
          : " 다만 65세 이상 부모를 모시려고 30세 이상이거나 결혼한 자녀가 합친 경우, 따로 세대를 이룰 수 있는 사람(30세 미만 미혼이면 소득 요건을 갖춘 성년)이 취득한 날부터 60일 안에 세대를 나누어 그 집으로 주소를 옮기는 경우 등은 취득세에서 별도 세대로 봅니다(같은 영 §28조의3②). 해당하면 취득세 기준을 '별도 세대'로 바꿔 다시 계산해 주세요."
      }`,
    });
  }

  if (effectiveDonorTempTwoHome && inp.relationship !== "non_relative") {
    warnings.push({
      level: "warn",
      tag: "세대확인",
      title: "받는 사람이 별도 세대일 때만 일시적 2주택 양도세 특례 적용 (소득세법 §88 6호·같은 법 시행령 §155①)",
      body: isMinorChild
        ? "받는 미성년 자녀가 양도·증여자와 별도 세대라고 보고 계산했습니다. 미성년자는 따로 1세대를 구성할 수 없어 부모와 같은 세대이므로(소득세법 시행령 §152조의3), 조부모가 따로 사는 손자녀에게 넘기는 경우처럼 양도·증여자와 세대가 다를 때만 해당합니다. 부모가 함께 사는 자녀에게 넘기는 경우에는 '같은 세대'를 선택해 다시 계산해 주세요."
        : "받는 사람이 양도·증여자와 별도 세대라고 보고 계산했습니다. 같은 주소에서 생계를 같이하는 자녀·부모·형제자매 등 같은 세대원에게 넘기면 일시적 2주택 비과세가 적용되지 않으니, 그런 경우 '같은 세대'를 선택해 다시 계산해 주세요.",
    });
  }

  if (rates.effectiveAcquirerTempTwoHome && inp.relationship !== "non_relative") {
    warnings.push({
      level: "warn",
      tag: "세대확인",
      title: "받는 사람이 별도 세대일 때만 일시적 2주택 취득세 특례 적용 (지방세법 시행령 §28조의3·§28조의5①)",
      body: "받는 사람이 양도·증여자와 별도 세대라고 보고 유상취득분을 일반세율로 계산했습니다. 취득세에서는 세대별 주민등록표에 함께 적힌 가족이 같은 세대이고, 30세 미만 미혼 자녀는 따로 살아도 원칙적으로 부모와 같은 세대입니다(소득 요건을 갖춰 독립 생계를 유지하는 성년 자녀는 예외). 해당하면 취득세 기준을 '같은 세대'로 바꿔 다시 계산해 주세요.",
    });
  }

  // 보유 2년은 채웠고 거주 2년만 모자란 경우. 공고일 이전 계약·계약금 지급 + 계약금 지급일 현재 무주택 세대면 거주요건이 없다(소득세법 시행령 §154① 단서 5호).
  const residenceOnlyShort =
    cgtSale.treatedAsOneHome && !cgtSale.oneHomeExempt && inp.holdingYears >= 2 && inp.regulatedAtAcq && inp.residenceYears < 2;
  const residenceExceptionNote =
    "조정대상지역 공고일 이전에 매매계약을 맺고 계약금을 낸 사실이 증빙으로 확인되고 계약금을 낸 날 무주택 세대였다면 거주요건이 없습니다(같은 항 단서 5호). 해당하면 '거주요건 없음'을 선택해 다시 계산해 주세요. 상생임대주택 요건과 양도기한을 갖춘 경우에도 거주기간 제한을 받지 않지만(같은 영 §155조의3①), 이 계산에는 반영하지 않으니 상담으로 확인해 주세요.";

  if (inp.donorHomes === 1 && residenceOnlyShort) {
    warnings.push({
      level: "warn",
      tag: "거주요건",
      title: "1세대 1주택 비과세 거주 2년 미충족으로 계산 (소득세법 시행령 §154①)",
      body: `취득 당시 조정대상지역 주택은 보유기간 중 2년 이상 거주해야 비과세되므로 비과세 없이 계산했습니다. ${residenceExceptionNote}`,
    });
  }

  if (effectiveDonorTempTwoHome && !cgtSale.oneHomeExempt) {
    warnings.push({
      level: "danger",
      tag: "특례요건",
      title: "일시적 2주택 선택 — 1세대 1주택 비과세 요건 미충족 (소득세법 시행령 §154①·§167조의10①15호)",
      body: `보유 2년(취득 당시 조정대상지역이면 원칙적으로 보유기간 중 거주 2년 포함) 요건을 채우지 못해 양도세 비과세를 적용하지 않았습니다. 일시적 2주택은 이 요건을 모두 채운 주택만 다주택 중과에서 빠지므로 ${
        cgtSale.heavyApplied
          ? shortTermAll
            ? `조정대상지역 2주택 중과(+${cgtSale.heavyAddRatePct}%p) 세액과 단기세율(${cgtSale.shortTermRatePct}%) 세액 중 큰 단기세율 세액으로 계산했습니다.`
            : shortTermAny
              ? `조정대상지역 2주택 중과(+${cgtSale.heavyAddRatePct}%p · 장기보유특별공제 배제)로 계산하고, 단기세율(${cgtSale.shortTermRatePct}%) 세액이 더 큰 안은 단기세율로 계산했습니다.`
              : `조정대상지역 2주택 중과(+${cgtSale.heavyAddRatePct}%p · 장기보유특별공제 배제)로 계산했습니다.`
          : "일반 2주택과 같은 방식으로 계산했습니다."
      }${residenceOnlyShort ? ` ${residenceExceptionNote}` : ""}`,
    });
  }

  if (rates.effectiveAcquirerTempTwoHome || effectiveDonorTempTwoHome) {
    // 2년/3년은 '신규 주택 취득일 현재' 종전·신규 주택의 조정대상지역 여부로 갈린다(소득세법 시행령 §155①1호).
    // 취득자 쪽은 이 주택이 신규 주택이라 입력(현재 지역·종전주택 지역)으로 가늠할 수 있지만,
    // 양도자 쪽은 이 주택이 종전주택이고 신규 주택의 취득일·소재지를 입력받지 않으므로 연수를 단정하지 않는다.
    const sides = [];
    if (rates.effectiveAcquirerTempTwoHome) {
      sides.push(
        inp.priorHomeRegulated
          ? "취득자 쪽은 입력대로라면 종전주택과 이 주택(신규 주택)이 모두 조정대상지역이어서 2년입니다."
          : "취득자 쪽은 입력대로라면 종전주택이 비조정지역이어서 3년입니다."
      );
    }
    if (effectiveDonorTempTwoHome) {
      sides.push(
        "양도자 쪽은 이 주택이 종전주택이므로, 양도자가 신규 주택을 취득한 날의 두 주택 소재지로 직접 확인해야 합니다."
      );
    }
    warnings.push({
      level: "warn",
      tag: "처분기한",
      title: "일시적 2주택 종전주택 처분기한 2년·3년 확인 (소득세법 시행령 §155① · 지방세법 시행령 §28조의5①)",
      body: `처분기한은 종전주택과 신규 주택이 모두 조정대상지역이면 2년, 그 밖에는 3년이고(양도세는 신규 주택 취득일 현재 기준), 양도자 쪽과 취득자 쪽을 따로 판정합니다. ${sides.join(
        " "
      )} 양도세는 조정대상지역 공고일 이전에 신규 주택을 취득했거나 계약하고 계약금을 지급한 경우와 2026.8.3 이전 취득·계약금 지급분이, 취득세는 종전주택을 가진 상태에서 2026.8.26까지 신규 주택을 계약하고 계약금을 낸 사실이 증명되는 경우가 3년입니다.${
        rates.effectiveAcquirerTempTwoHome
          ? " 취득세에서 종전 자산이 입주권·분양권이면 그 권리에 따른 주택을 취득한 날부터 기간을 세고, 종전 자산이 입주권·분양권이거나 신규 주택을 입주권·분양권으로 취득했으면 신규 주택을 처분해도 됩니다(같은 영 §28조의5①·②)."
          : ""
      }`,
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

  // 시가표준액이 시가보다 낮을 때만 선택의 실익이 있다
  if (
    inp.assessedValue > 0 &&
    inp.assessedValue <= GIFT_ACQ_BASE_CHOICE_ASSESSED_MAX &&
    inp.assessedValue < inp.marketPrice
  ) {
    warnings.push({
      level: "info",
      tag: "과세표준",
      title: "시가표준액 1억 원 이하 주택 증여 — 취득세 과세표준 선택 가능 (지방세법 §10조의2②2호)",
      body: "시가표준액이 1억 원 이하인 주택을 증여받으면 시가인정액과 시가표준액 중 납세자가 정하는 가액이 취득세 과세표준입니다(지방세법 시행령 §14조의2). 이 계산은 시가(시가인정액)를 기준으로 했으므로, 시가표준액으로 신고하면 단순증여(B안) 취득세가 이보다 적습니다. 부담부증여(C안) 무상분은 신고 전에 따로 확인하세요.",
    });
  }

  if (relSpec.isGenerationSkip && !inp.skipSurchargeExempt) {
    const surPct = relSpec.isMinor && inp.marketPrice > 2_000_000_000 ? 40 : 30;
    warnings.push({
      level: "warn",
      tag: "세대생략할증",
      title: `조부모 → 손자녀 세대생략 증여 할증과세 +${surPct}% 반영 (상증세법 §57① · 시행령 §46조의3)`,
      body: `수증자가 자녀가 아닌 직계비속이므로 증여세 산출세액에 ${surPct}%${
        surPct === 40 ? "(미성년자 & 채무 차감 전 증여재산가액 20억 원 초과)" : ""
      }를 가산한 뒤 신고세액공제(상증세법 §69②)를 적용했습니다. 증여자의 최근친 직계비속(자녀)이 먼저 사망하여 그 직계비속이 받는 대습 사유라면 할증이 제외됩니다.`,
    });
  }

  // 일시적 2주택이 단서의 '대통령령으로 정하는 1세대 1주택'에 드는지는 시행령 확정 전이라 1주택자에게만 계산·안내한다
  if (inp.transferYear === 2027) {
    if (cgtSale.longResidenceDed2027Applied) {
      warnings.push({
        level: "info",
        tag: "장기거주공제",
        title: "2027.1.1 이후 비특수관계인 양도 — 장기거주 1주택 기본공제 2,500만 원 적용 (시행령 공포 전 법률 본문 기준 시산 · 소득세법 §103① 단서·④·⑤)",
        body:
          `1세대 1주택으로 보유기간 중 10년 이상 거주하고 양도가액이 30억 원 이하인 주택을 2027.1.1 이후 특수관계인이 아닌 사람에게 양도하는 조건으로 일반양도(A안)에 양도소득 기본공제 ${cgtSale.basicDeduction.toLocaleString("ko-KR")}원을 적용했습니다(시행령 공포 전 법률 본문 기준 시산). ` +
          (inp.relationship !== "non_relative"
            ? "부담부증여(C안) 채무분은 친족(특수관계인) 간 이전이므로 연 250만 원 기본공제가 유지됩니다. "
            : "") +
          "대상 1세대 1주택·특수관계인의 세부 범위와 거주기간·지분안분 산식은 후속 대통령령에 위임되어 있으므로 시행령 공포 후 반드시 재확인해야 합니다.",
      });
    } else {
      warnings.push({
        level: "info",
        tag: "2027양도기준",
        title: "2027.1.1 이후 양도 선택 — 기본공제 250만 원 유지 및 다주택 가산세율 시행령 위임 안내 (시행령 공포 전 법률 본문 기준 시산)",
        body:
          "2027.1.1 이후 양도분 중 장기거주 1세대 1주택 기본공제 2,500만 원(소득세법 §103① 단서·④·⑤, 시행령 공포 전 법률 본문 기준 시산)은 1주택·거주 10년 이상·시가 30억 원 이하·비특수관계인 양도 요건을 모두 채운 일반양도(A안)에만 적용됩니다. 또한 조정대상지역 다주택 가산세율 인하(소득세법 §104⑧ +5%p/+10%p, 개인지방소득세는 지방세법 §103조의3⑪ +0.5%p/+1%p)는 대상 주택을 정하는 대통령령이 공포 전이므로 인하 전 세율로 계산했습니다.",
      });
    }
  } else if (
    inp.relationship === "non_relative" &&
    inp.donorHomes === 1 &&
    cgtSale.oneHomeExempt &&
    cgtSale.taxBase > 0 &&
    inp.residenceYears >= LONG_RESIDENCE_MIN_YEARS_2027 &&
    inp.marketPrice <= LONG_RESIDENCE_MAX_PRICE_2027
  ) {
    warnings.push({
      level: "info",
      tag: "기본공제",
      title: "2027.1.1 이후 양도하면 장기거주주택 기본공제 2,500만 원 (소득세법 §103① 단서, 2026.12.22 개정)",
      body: "1세대 1주택으로 보유기간 중 10년 이상 거주하고 양도가액이 30억 원 이하인 주택을 2027.1.1 이후 특수관계인이 아닌 사람에게 양도하면 양도소득 기본공제가 연 250만 원에서 2,500만 원으로 늘어납니다(250만 원 초과분은 그 주택의 양도소득금액 한도). 이 계산은 2026년 양도(250만 원) 기준이며, 상단 '양도·증여 연도'를 2027년으로 바꾸면 시행령 공포 전 법률 본문 기준 시산 세액을 바로 확인할 수 있습니다.",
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
  const acqA = computeAcqOnBase(M, rates.paidBaseBp5, rates.paidEduBp5, rates.paidRuralBp5, inp.roundingMode);
  const totalTaxA = cgtA.totalCgt + acqA.totalAcqTax;

  // Strategy B: Direct Gift (단순증여)
  const giftB = computeGiftTax(inp, 0n);
  const acqB = computeAcqOnBase(M, rates.freeBaseBp5, rates.freeEduBp5, rates.freeRuralBp5, inp.roundingMode);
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
    acqCFree = computeAcqOnBase(M, rates.freeBaseBp5, rates.freeEduBp5, rates.freeRuralBp5, inp.roundingMode);
    acqCTotal = acqCFree.totalAcqTax;
  } else {
    acqCPaid = computeAcqOnBase(effectiveDebtBig, rates.paidBaseBp5, rates.paidEduBp5, rates.paidRuralBp5, inp.roundingMode);
    acqCFree = computeAcqOnBase(M - effectiveDebtBig, rates.freeBaseBp5, rates.freeEduBp5, rates.freeRuralBp5, inp.roundingMode);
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
