/**
 * 재무해결사 · 유월공인회계사감사반(제550호)
 * 국고·지방보조금 정산 불인정 리스크 & 검증·회계감사 의무 자가진단기
 * 순수 ES 모듈 (외부 의존성 0개, 브라우저 및 Node.js 겸용, BigInt 0원 오차 정수 연산)
 *
 * 법령 기준일: 2026-12-26 (국가법령정보센터 현행 법령 원문 검증)
 *  - 보조금 관리에 관한 법률 제22조·제27조·제27조의2·제30조·제31조·제33조의2 (시행 2026-06-02)
 *  - 보조금 관리에 관한 법률 시행령 제12조·제12조의2·제12조의3 (시행 2026-12-03)
 *  - 지방자치단체 보조금 관리에 관한 법률 제17조·제18조 (시행 2026-10-20)
 *  - 지방자치단체 보조금 관리에 관한 법률 시행령 제10조·제11조 (시행 2026-11-17)
 *  - 국고보조금 통합관리지침 제21조 (2,000만 원 초과 물품·용역 나라장터·조달 계약)
 *  - 주식회사 등의 외부감사에 관한 법률 제2조제7호·제6조제6항 · 공인회계사법 제21조제2항
 *
 * 2026-12-26 법령 원문 대조 반영 (판정 금액 기준·불인정 산식은 그대로, 안내 문구와 판정 표시만 보완)
 *  - 보조금법 시행령 제12조의2제2항 단서 · 통합관리지침 제28조제1항 단서 (공기업·준정부기관 고시 금액, 공공기관·지방공기업 결산서 갈음)
 *  - 보조금법 제27조의2제1항 단서·제2항 · 지방보조금법 제18조제1항 단서·제2항 (10억 원 이상이면 생략·갈음이어도 특정사업자)
 *  - 지방보조금법 시행령 제9조제1항 (지방보조금 실적보고 2개월 — 지방자치단체 예외 없음)
 *  - 지방보조금 관리기준(행정안전부예규) 제8조제4항·제14조·제22조제1항 (지방 전용 사업 계약 절차, 검증 감사인의 외부회계감사 제한)
 *  - 보조금법 제2조제4호 (간접보조금 = 보조금을 재원의 전부 또는 일부로 한 급부금)
 *  - 통합관리지침 제23조·제26조제3항 (자기부담금 우선 집행, 집행잔액은 재원별 사용금액 잔액 기준)
 *  - 보조사업 실적보고서 및 정산보고서 작성지침 제6조 · 보조금법 제23조 · 지방보조금법 제14조 (경비 배분 변경 승인과 경미한 사항)
 *  - 부가가치세법 제39조제1항 (면세사업등·비영업용 승용차·기업업무추진비 관련 매입세액 불공제)
 */

export const AS_OF_DATE = "2026-12-26";
export const SCHEMA_VERSION = "20261222a";
export const BASIS_LABEL = `법령 기준일 ${AS_OF_DATE} · 국고·지방보조금 현행 법령 및 실무 정산검증 기준`;

export const MAX_WON = 10_000_000_000_000; // 10조 원
export const MAX_SITES = 5_000;
export const MAX_COUNT = 1_000_000;

export const THRESHOLDS = Object.freeze({
  NATIONAL_VERIFY_WON: 100_000_000,      // 사업별 국고(간접)보조금 1억 원 이상 → 정산보고서 검증 (보조금법 §27②·영 §12조의2②)
  LOCAL_VERIFY_WON: 300_000_000,         // 사업별 지방보조금 3억 원 이상 → 정산보고서 검증 (지방보조금법 §17②)
  SPECIFIC_AUDIT_WON: 1_000_000_000,     // 회계연도 기관 합산 10억 원 이상 → 특정(지방)보조사업자 회계감사 (보조금법 §27조의2①·지방보조금법 §18①)
  G2B_PROCUREMENT_WON: 20_000_000,       // 민간보조사업자 물품·용역 추정가격 2,000만 원 초과 → 조달·나라장터 (통합관리지침 §21)
  APPROACHING_RATIO_NUM: 85n,            // 85% 이상 근접 경보
});

/** 음이 아닌 정수 나눗셈 사사오입: round_half_up(num / den) */
export function roundHalfUpDivBig(num, den) {
  if (den <= 0n) throw new RangeError("Denominator must be positive");
  if (num <= 0n) return 0n;
  return (2n * num + den) / (2n * den);
}

export function formatKrw(amount) {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return "-";
  return `${Math.round(amount).toLocaleString("ko-KR")}원`;
}

export function formatManwonShort(amount) {
  if (!Number.isFinite(amount)) return "-";
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);
  const sign = rounded < 0 ? "-" : "";
  if (abs === 0) return "0원";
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

export function formatPct(ratio, digits = 1) {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return "-";
  return `${(ratio * 100).toFixed(digits)}%`;
}

function parseIntField(val, label, { min = 0, max = MAX_WON, required = true, defaultValue = null } = {}) {
  if (val === undefined || val === null || val === "") {
    if (!required && defaultValue !== null) return { ok: true, value: defaultValue };
    return { ok: false, error: `「${label}」 값을 입력해 주세요 (해당 금액이 없으면 0을 입력).` };
  }
  if (typeof val === "boolean" || typeof val === "object") {
    return { ok: false, error: `「${label}」에는 유한한 정수 금액(또는 수량)만 입력할 수 있습니다.` };
  }
  if (typeof val === "string" && !/^-?(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(val.trim())) {
    return { ok: false, error: `「${label}」에는 소수점이나 지수 표기 없는 10진수 정수를 입력해 주세요.` };
  }
  const num = typeof val === "number" ? val : Number(String(val).replace(/[,\s_]/g, ""));
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return { ok: false, error: `「${label}」에는 소수점 없는 유효한 정수를 입력해 주세요.` };
  }
  if (num < min) {
    return { ok: false, error: `「${label}」 값은 ${min.toLocaleString("ko-KR")} 이상이어야 합니다.` };
  }
  if (num > max) {
    return { ok: false, error: `「${label}」 값이 허용 한도(${max.toLocaleString("ko-KR")})를 초과했습니다.` };
  }
  return { ok: true, value: num };
}

function parseEnumField(val, label, allowed, defaultValue = null) {
  const v = (val === undefined || val === null || val === "") ? defaultValue : val;
  if (!allowed.includes(v)) {
    return { ok: false, error: `「${label}」 선택값이 올바르지 않습니다.` };
  }
  return { ok: true, value: v };
}

function parseBoolField(val, label, defaultValue = null) {
  if (val === undefined || val === null || val === "") {
    if (defaultValue !== null) return { ok: true, value: defaultValue };
    return { ok: false, error: `「${label}」 항목을 선택해 주세요.` };
  }
  if (typeof val !== "boolean") {
    return { ok: false, error: `「${label}」 선택값이 올바르지 않습니다.` };
  }
  return { ok: true, value: val };
}

export const FIELD_SPECS = Object.freeze([
  // 1. 수행기관 · 과세유형 · 컨소시엄 · 재원 구성
  {
    name: "recipientType",
    label: "보조사업 수행기관 유형",
    kind: "choice",
    options: [
      { value: "private", label: "민간 보조·간접보조사업자 (법인·단체·조합·기업)" },
      { value: "public_corp", label: "공기업·준정부·지방공기업·출자출연기관" },
      { value: "local_gov", label: "지방자치단체 (외부 검증·회계감사 법정 제외)" },
    ],
  },
  {
    name: "orgVatStatus",
    label: "수행기관 부가가치세 과세유형",
    kind: "choice",
    options: [
      { value: "taxable_general", label: "과세사업자 (일반법인·개인·수익사업 일반과세 등록 비영리)" },
      { value: "exempt_unique_public", label: "면세사업자 · 고유번호 비영리단체(수익사업 없음) · 공공기관 면세귀속" },
    ],
  },
  {
    name: "isConsortium",
    label: "단독 수행 / 컨소시엄(재교부) 구분",
    kind: "choice",
    options: [
      { value: "single", label: "단독 수행" },
      { value: "consortium", label: "컨소시엄 · 주관/참여(간접보조) 분담" },
    ],
  },
  {
    name: "consortiumRole",
    label: "컨소시엄 내 우리 기관 역할",
    kind: "choice",
    when: (v) => v.isConsortium === "consortium",
    options: [
      { value: "lead", label: "주관 보조사업자 (상위 교부·재교부)" },
      { value: "participant", label: "참여 간접보조사업자 (배정분 수행)" },
    ],
  },
  {
    name: "leadIncludesIndirectInReport",
    label: "주관기관 정산보고서에 하위 간접보조사업 내역 통합 검증 여부",
    kind: "yesno",
    when: (v) => v.isConsortium === "consortium" && v.consortiumRole === "lead",
    options: [
      { value: true, label: "예 (전체 사업비 통합 정산검증)" },
      { value: false, label: "아니오 (기관별 배정액 분리 검증)" },
    ],
  },
  { name: "nationalProject", label: "단위 사업 전체 국고보조금", kind: "money" },
  { name: "localProject", label: "단위 사업 전체 지방보조금", kind: "money" },
  { name: "selfBurdenProject", label: "단위 사업 전체 자기부담금", kind: "money" },
  {
    name: "myNationalShare",
    label: "우리 기관 배정 국고(간접)보조금",
    kind: "money",
    when: (v) => v.isConsortium === "consortium",
  },
  {
    name: "myLocalShare",
    label: "우리 기관 배정 지방(간접)보조금",
    kind: "money",
    when: (v) => v.isConsortium === "consortium",
  },
  {
    name: "mySelfBurdenShare",
    label: "우리 기관 배정 자기부담금",
    kind: "money",
    when: (v) => v.isConsortium === "consortium",
  },
  { name: "nationalOrgTotal", label: "당해 회계연도 기관 합산 국고보조금 총액", kind: "money" },
  { name: "localOrgTotal", label: "당해 회계연도 기관 합산 지방보조금 총액", kind: "money" },

  // 2. 중복 검증 면제 · 회계감사 생략 특례 · 감사인 독립성
  {
    name: "nationalVerificationCoverage",
    label: "지방보조사업 내역의 국고보조금 정산검증 포함 상태 (지방보조금법 §17② 단서)",
    kind: "choice",
    options: [
      { value: "none", label: "해당 없음 (별도 사업)" },
      { value: "planned", label: "국고 검증에 포함 예정 (아직 검증 전)" },
      { value: "done", label: "국고 검증 이미 완료 (중복 검증 제외)" },
    ],
  },
  {
    name: "prior2YrNationalAuditSubmitted",
    label: "국고 특정사업자(10억↑) 2년 이상 계속 교부 및 직전 회계연도 감사보고서 제출 여부",
    kind: "yesno",
    options: [
      { value: false, label: "아니오 (신규 또는 미제출)" },
      { value: true, label: "예 (보조금법 §27조의2① 단서 생략 요건)" },
    ],
  },
  {
    name: "prior2YrLocalAuditSubmitted",
    label: "지방 특정사업자(10억↑) 2년 이상 계속 교부 및 직전 회계연도 감사보고서 제출 여부",
    kind: "yesno",
    options: [
      { value: false, label: "아니오 (신규 또는 미제출)" },
      { value: true, label: "예 (지방보조금법 §18① 단서 생략 요건)" },
    ],
  },
  {
    name: "existingAuditStatus",
    label: "외감법 등 타 법률에 따른 재무제표 회계감사 수감 현황 및 감사인 일치 여부",
    kind: "choice",
    options: [
      { value: "none", label: "타법 회계감사 미수감" },
      { value: "same_cpa", label: "현재 외부감사인에게 보조금 검증·감사도 동시 의뢰 예정" },
      { value: "different_cpa", label: "타 감사인이 외감법 등 회계감사 수행 중 (보조사업 의견 포함 갈음 검토)" },
    ],
  },

  // 3. 검토 범위
  {
    name: "feeMode",
    label: "정산검증·회계감사 업무 범위",
    kind: "choice",
    options: [
      { value: "single_recipient", label: "개별 보조사업자 단독 검증·감사" },
      { value: "agency_multi_site", label: "전담·주관기관 다수 사업장 일괄 정산검증" },
    ],
  },
  {
    name: "siteCount",
    label: "일괄 검증 대상 사업장(수행기관) 수",
    kind: "int",
    when: (v) => v.feeMode === "agency_multi_site",
  },

  // 4. 15대 정산 불인정 · 오탐 방지 정밀 진단 입력
  { name: "p01_taxableVatIncludedSpend", label: "[01] 일반과세 거래처에 부가세 포함(공급대가)으로 집행한 총액", kind: "money" },
  { name: "p02_simplifiedTaxpayerSpend", label: "[02] 결제일 기준 세금계산서 발급불가 간이과세자 부가세 포함 결제액", kind: "money" },
  { name: "p03_unapprovedRelatedVendorSpend", label: "[03-A] 교부기관 사전승인 없는 대표·임원·특수관계 업체 수의계약 집행액", kind: "money" },
  { name: "p03_cardOrWithholdingSelfNameSpend", label: "[03-B] 전용카드 대금정산·원천세 예수·수당 지급으로 거래처가 본인 명의인 집행액", kind: "money" },
  { name: "p04_selfTransferSpend", label: "[04] 카드·세금계산서·원천세·수당 외 수행기관 본인 계좌 직접 이체(자기송금) 금액", kind: "money" },
  { name: "p05_noG2bContractSupplySpend", label: "[05] 추정가격(공급가액) 2,000만 원 초과 물품·용역 중 나라장터 미경유·분할계약 금액", kind: "money" },
  { name: "p06_lecturerAllowancePaid", label: "[06-A] 외부 강사·자문수당 본 지급액 (단가 한도 검산 대상 건)", kind: "money" },
  { name: "p06_lecturerHours", label: "[06-B] 해당 강사·자문 인정 강의시간", kind: "int" },
  { name: "p06_lecturerHourlyCap", label: "[06-C] 지침상 시간당 강사수당 단가 한도", kind: "money" },
  { name: "p06_separateWithholdingSpend", label: "[06-D] 강사수당 외 원천징수세액을 별도 행으로 집행한 금액", kind: "money" },
  {
    name: "p06_withinSubitemBudget",
    label: "[06-E] 강사수당+원천세 합계가 해당 세목 총액 예산 범위 안인지 여부",
    kind: "yesno",
    options: [
      { value: true, label: "예 (세목 예산 내 — 원천세 별도집행 한도초과 제외)" },
      { value: false, label: "아니오 (세목 예산 초과)" },
    ],
  },
  { name: "p06_internalStaffAllowanceSpend", label: "[06-F] 수행기관 내부 소속 임직원에게 지급한 강사·토론·발표수당", kind: "money" },
  { name: "p07_mealSnackSpendBasis", label: "[07-A] 식대·다과비 집행액 (과세사업자의 일반과세 거래는 공급가액 기준)", kind: "money" },
  { name: "p07_signedHeadcount", label: "[07-B] 자필 서명 참석부로 확인된 인원 (서명지 미구비 시 0 입력)", kind: "int" },
  { name: "p07_perPersonCap", label: "[07-C] 1인당 식대·다과 지침 한도 (예: 식대 3만 / 다과 5천)", kind: "money" },
  {
    name: "p07_apply3PersonTolerance",
    label: "[07-D] 식대·다과 미서명 참석자 3명 이내 실무 오차폭 적용 여부",
    kind: "yesno",
    options: [
      { value: true, label: "예 (식대·다과 3명 이내 오차 인정 기준)" },
      { value: false, label: "아니오 (서명 인원 엄격 일치)" },
    ],
  },
  { name: "p07_cafeBakeryNoItemReceiptSpend", label: "[07-E] 카페·과일가게·떡·빵집 다과 중 한도 내 품목영수증 미첨부 결제액", kind: "money" },
  { name: "p07_martRegisteredAsMealSpend", label: "[07-F] 대형마트·편의점 다품목 결제를 품목 확인 없이 '식대'로 등록한 금액", kind: "money" },
  { name: "p08_lodgingSupplyBasis", label: "[08-A] 숙박비 집행액 (공급가액 기준 · 3명 오차 예외 없음)", kind: "money" },
  { name: "p08_verifiedLodgingPersons", label: "[08-B] 실제 출석·서명 확인 투숙 인원", kind: "int" },
  { name: "p08_lodgingNights", label: "[08-C] 숙박 박수", kind: "int" },
  { name: "p08_lodgingCapPerNight", label: "[08-D] 1인·1박 숙박비 지침 한도 (예: 6만 원)", kind: "money" },
  { name: "p09_outOfPeriodPerformanceSpend", label: "[09-A] 협약 시작 전 또는 인정 수행기한 이후에 실제 행사·구매가 이루어진 금액", kind: "money" },
  { name: "p09_inPeriodPerfLatePaySpend", label: "[09-B] 실제 수행·공급일은 사업기간 내 확인되나 대금 이체일만 기한 후인 금액", kind: "money" },
  { name: "p10_unapprovedSubitemTransferSpend", label: "[10-A] 사전 변경승인 없이 세목 총액 예산을 초과해 타 세목 잔액으로 전용한 금액", kind: "money" },
  { name: "p10_programDetailDiffWithinSubitemSpend", label: "[10-B] 세목 총액 예산 안이나 세부 프로그램 산출내역과만 다른 집행액", kind: "money" },
  {
    name: "p10_agencyEnforcesProgramQuota",
    label: "[10-C] 교부·전담기관이 프로그램별 세부 몫 대조를 별도 강제하는 사업인지 여부",
    kind: "yesno",
    options: [
      { value: false, label: "아니오 (세목 총액 대조 기준 — 프로그램 차이 인정)" },
      { value: true, label: "예 (프로그램별 몫 변경예산서 요구 사업)" },
    ],
  },
  { name: "p11_fundSourceMismatchSpend", label: "[11] 세목 예산·증빙은 적정하나 계획서상 국고↔자부담 재원 구분만 다르게 집행한 금액", kind: "money" },
  { name: "p12_unapprovedCarRentalSpend", label: "[12] 교부·전담기관 사전 승인 공문 없는 승용차·카셰어링(쏘카 등) 임차료", kind: "money" },
  { name: "p13_generatedInterest", label: "[13-A] 보조금 전용계좌 발생이자 총액", kind: "money" },
  { name: "p13_unreturnedInterest", label: "[13-B] 발생이자 중 미반납(정산 누락) 금액", kind: "money" },
  { name: "p13_reportedRevenue", label: "[13-C] 정산보고서 '수익금 발생/반환' 칸에 기재한 금액", kind: "money" },
  { name: "p14_ineligibleAssetOrVoucherSpend", label: "[14] 승인 없는 범용성 장비(노트북·태블릿)·상품권 등 교부목적 외 집행액", kind: "money" },
  { name: "p15_systemVerifiedNoPaperSpend", label: "[15] e나라도움 계좌이체·전용카드·반기납부 수당 중 종이 이체증/전표/원천세영수증 미첨부 금액", kind: "money" },
]);

export function activeFieldNames(values = {}) {
  return FIELD_SPECS.filter((s) => !s.when || s.when(values)).map((s) => s.name);
}

export const PRESETS = Object.freeze([
  {
    id: "vat_and_lodging_trap",
    label: "민간기업 국고 2억 (부가세·숙박 초과 + 오탐 방어)",
    summary: "과세법인 매입세액 역산·숙박 한도초과 검출 + 간이과세·재원차이 0원 방어",
    values: {
      recipientType: "private",
      orgVatStatus: "taxable_general",
      isConsortium: "single",
      nationalProject: 200_000_000,
      localProject: 0,
      selfBurdenProject: 50_000_000,
      nationalOrgTotal: 200_000_000,
      localOrgTotal: 0,
      nationalVerificationCoverage: "none",
      prior2YrNationalAuditSubmitted: false,
      prior2YrLocalAuditSubmitted: false,
      existingAuditStatus: "same_cpa",
      feeMode: "single_recipient",
      p01_taxableVatIncludedSpend: 33_000_000,
      p02_simplifiedTaxpayerSpend: 1_650_000,
      p03_unapprovedRelatedVendorSpend: 0,
      p03_cardOrWithholdingSelfNameSpend: 4_500_000,
      p04_selfTransferSpend: 0,
      p05_noG2bContractSupplySpend: 24_000_000,
      p06_lecturerAllowancePaid: 600_000,
      p06_lecturerHours: 2,
      p06_lecturerHourlyCap: 300_000,
      p06_separateWithholdingSpend: 57_900,
      p06_withinSubitemBudget: true,
      p06_internalStaffAllowanceSpend: 0,
      p07_mealSnackSpendBasis: 300_000,
      p07_signedHeadcount: 8,
      p07_perPersonCap: 30_000,
      p07_apply3PersonTolerance: true,
      p07_cafeBakeryNoItemReceiptSpend: 180_000,
      p07_martRegisteredAsMealSpend: 0,
      p08_lodgingSupplyBasis: 2_800_000,
      p08_verifiedLodgingPersons: 40,
      p08_lodgingNights: 1,
      p08_lodgingCapPerNight: 60_000,
      p09_outOfPeriodPerformanceSpend: 0,
      p09_inPeriodPerfLatePaySpend: 1_200_000,
      p10_unapprovedSubitemTransferSpend: 400_000,
      p10_programDetailDiffWithinSubitemSpend: 500_000,
      p10_agencyEnforcesProgramQuota: false,
      p11_fundSourceMismatchSpend: 144_000,
      p12_unapprovedCarRentalSpend: 156_490,
      p13_generatedInterest: 168_520,
      p13_unreturnedInterest: 0,
      p13_reportedRevenue: 148_348,
      p14_ineligibleAssetOrVoucherSpend: 0,
      p15_systemVerifiedNoPaperSpend: 12_000_000,
    },
  },
  {
    id: "dual_10eok_consortium",
    label: "컨소시엄 주관 국고·지방 복합 (연 12억 특정사업자)",
    summary: "국고 1.5억+지방 3.5억 중복면제 판정 · 기관합산 12억 회계감사 · 특관 적발",
    values: {
      recipientType: "private",
      orgVatStatus: "exempt_unique_public",
      isConsortium: "consortium",
      consortiumRole: "lead",
      leadIncludesIndirectInReport: false,
      nationalProject: 250_000_000,
      localProject: 250_000_000,
      selfBurdenProject: 100_000_000,
      myNationalShare: 150_000_000,
      myLocalShare: 250_000_000,
      mySelfBurdenShare: 60_000_000,
      nationalOrgTotal: 1_200_000_000,
      localOrgTotal: 1_050_000_000,
      nationalVerificationCoverage: "planned",
      prior2YrNationalAuditSubmitted: false,
      prior2YrLocalAuditSubmitted: false,
      existingAuditStatus: "none",
      feeMode: "single_recipient",
      p01_taxableVatIncludedSpend: 22_000_000,
      p02_simplifiedTaxpayerSpend: 880_000,
      p03_unapprovedRelatedVendorSpend: 5_500_000,
      p03_cardOrWithholdingSelfNameSpend: 2_200_000,
      p04_selfTransferSpend: 1_500_000,
      p05_noG2bContractSupplySpend: 0,
      p06_lecturerAllowancePaid: 900_000,
      p06_lecturerHours: 2,
      p06_lecturerHourlyCap: 300_000,
      p06_separateWithholdingSpend: 0,
      p06_withinSubitemBudget: true,
      p06_internalStaffAllowanceSpend: 400_000,
      p07_mealSnackSpendBasis: 450_000,
      p07_signedHeadcount: 10,
      p07_perPersonCap: 30_000,
      p07_apply3PersonTolerance: true,
      p07_cafeBakeryNoItemReceiptSpend: 95_000,
      p07_martRegisteredAsMealSpend: 100_000,
      p08_lodgingSupplyBasis: 1_020_000,
      p08_verifiedLodgingPersons: 16,
      p08_lodgingNights: 1,
      p08_lodgingCapPerNight: 60_000,
      p09_outOfPeriodPerformanceSpend: 850_000,
      p09_inPeriodPerfLatePaySpend: 552_169,
      p10_unapprovedSubitemTransferSpend: 0,
      p10_programDetailDiffWithinSubitemSpend: 0,
      p10_agencyEnforcesProgramQuota: false,
      p11_fundSourceMismatchSpend: 300_000,
      p12_unapprovedCarRentalSpend: 0,
      p13_generatedInterest: 85_000,
      p13_unreturnedInterest: 85_000,
      p13_reportedRevenue: 0,
      p14_ineligibleAssetOrVoucherSpend: 1_800_000,
      p15_systemVerifiedNoPaperSpend: 8_000_000,
    },
  },
  {
    id: "agency_example",
    label: "전담기관 일괄 정산검증 (가상 12개 사업장)",
    summary: "여러 사업장의 검증 대상과 증빙 확인 사항 비교",
    values: {
      recipientType: "public_corp",
      orgVatStatus: "exempt_unique_public",
      isConsortium: "single",
      nationalProject: 1_300_000_000,
      localProject: 0,
      selfBurdenProject: 250_000_000,
      nationalOrgTotal: 1_300_000_000,
      localOrgTotal: 0,
      nationalVerificationCoverage: "none",
      prior2YrNationalAuditSubmitted: true,
      prior2YrLocalAuditSubmitted: false,
      existingAuditStatus: "different_cpa",
      feeMode: "agency_multi_site",
      siteCount: 12,
      p01_taxableVatIncludedSpend: 16_500_000,
      p02_simplifiedTaxpayerSpend: 3_300_000,
      p03_unapprovedRelatedVendorSpend: 0,
      p03_cardOrWithholdingSelfNameSpend: 18_000_000,
      p04_selfTransferSpend: 0,
      p05_noG2bContractSupplySpend: 0,
      p06_lecturerAllowancePaid: 1_200_000,
      p06_lecturerHours: 4,
      p06_lecturerHourlyCap: 300_000,
      p06_separateWithholdingSpend: 115_800,
      p06_withinSubitemBudget: true,
      p06_internalStaffAllowanceSpend: 0,
      p07_mealSnackSpendBasis: 54_819,
      p07_signedHeadcount: 8,
      p07_perPersonCap: 5_000,
      p07_apply3PersonTolerance: true,
      p07_cafeBakeryNoItemReceiptSpend: 47_656,
      p07_martRegisteredAsMealSpend: 0,
      p08_lodgingSupplyBasis: 2_607_273,
      p08_verifiedLodgingPersons: 44,
      p08_lodgingNights: 1,
      p08_lodgingCapPerNight: 60_000,
      p09_outOfPeriodPerformanceSpend: 0,
      p09_inPeriodPerfLatePaySpend: 2_000_000,
      p10_unapprovedSubitemTransferSpend: 0,
      p10_programDetailDiffWithinSubitemSpend: 1_200_000,
      p10_agencyEnforcesProgramQuota: false,
      p11_fundSourceMismatchSpend: 500_000,
      p12_unapprovedCarRentalSpend: 0,
      p13_generatedInterest: 48_120,
      p13_unreturnedInterest: 0,
      p13_reportedRevenue: 45_745,
      p14_ineligibleAssetOrVoucherSpend: 0,
      p15_systemVerifiedNoPaperSpend: 45_000_000,
    },
  },
]);

export function clonePresetValues(index) {
  const p = PRESETS[index];
  if (!p) return {};
  return JSON.parse(JSON.stringify(p.values));
}

function invalid(errors) {
  return {
    valid: false,
    schemaVersion: SCHEMA_VERSION,
    asOfDate: AS_OF_DATE,
    basisLabel: BASIS_LABEL,
    errors,
  };
}

/**
 * 업무 범위 확인 계산 (0원 오차 정수 산출)
 */
export function computeFeeEstimate({feeMode}) {
  return {mode:feeMode, customQuote:true, tierLabel:"과업 범위에 따라 개별 협의"};
}

export function evaluateSubsidyRisk(rawInput = {}) {
  if (!rawInput || typeof rawInput !== "object") {
    return invalid(["입력 데이터 형식이 올바르지 않습니다."]);
  }
  if (rawInput.schemaVersion !== undefined && rawInput.schemaVersion !== SCHEMA_VERSION) {
    return invalid(["화면과 계산 엔진의 판본이 서로 다릅니다. 새로고침 후 다시 실행해 주세요."]);
  }

  const errors = [];
  const take = (res) => {
    if (!res.ok) errors.push(res.error);
    return res.value;
  };

  const recipientType = take(parseEnumField(rawInput.recipientType, "보조사업 수행기관 유형", ["private", "public_corp", "local_gov"]));
  const orgVatStatus = take(parseEnumField(rawInput.orgVatStatus, "수행기관 부가가치세 과세유형", ["taxable_general", "exempt_unique_public"]));
  const isConsortium = take(parseEnumField(rawInput.isConsortium, "단독 수행 / 컨소시엄 구분", ["single", "consortium"]));

  const nationalProject = take(parseIntField(rawInput.nationalProject, "단위 사업 전체 국고보조금"));
  const localProject = take(parseIntField(rawInput.localProject, "단위 사업 전체 지방보조금"));
  const selfBurdenProject = take(parseIntField(rawInput.selfBurdenProject, "단위 사업 전체 자기부담금"));

  let consortiumRole = "lead";
  let leadIncludesIndirectInReport = true;
  let myNationalShare = nationalProject;
  let myLocalShare = localProject;
  let mySelfBurdenShare = selfBurdenProject;

  if (isConsortium === "consortium") {
    consortiumRole = take(parseEnumField(rawInput.consortiumRole, "컨소시엄 내 우리 기관 역할", ["lead", "participant"]));
    if (consortiumRole === "lead") {
      leadIncludesIndirectInReport = take(parseBoolField(rawInput.leadIncludesIndirectInReport, "하위 간접보조사업 통합 검증 여부"));
    } else {
      leadIncludesIndirectInReport = false;
    }
    myNationalShare = take(parseIntField(rawInput.myNationalShare, "우리 기관 배정 국고(간접)보조금"));
    myLocalShare = take(parseIntField(rawInput.myLocalShare, "우리 기관 배정 지방(간접)보조금"));
    mySelfBurdenShare = take(parseIntField(rawInput.mySelfBurdenShare, "우리 기관 배정 자기부담금"));
  }

  const nationalOrgTotal = take(parseIntField(rawInput.nationalOrgTotal, "당해 회계연도 기관 합산 국고보조금 총액"));
  const localOrgTotal = take(parseIntField(rawInput.localOrgTotal, "당해 회계연도 기관 합산 지방보조금 총액"));

  const nationalVerificationCoverage = take(parseEnumField(rawInput.nationalVerificationCoverage, "국고 정산검증 포함 상태", ["none", "planned", "done"]));
  const prior2YrNationalAuditSubmitted = take(parseBoolField(rawInput.prior2YrNationalAuditSubmitted, "국고 특정사업자 직전 연도 감사보고서 제출 여부"));
  const prior2YrLocalAuditSubmitted = take(parseBoolField(rawInput.prior2YrLocalAuditSubmitted, "지방 특정사업자 직전 연도 감사보고서 제출 여부"));
  const existingAuditStatus = take(parseEnumField(rawInput.existingAuditStatus, "타법 회계감사 수감 현황", ["none", "same_cpa", "different_cpa"]));

  const feeMode = take(parseEnumField(rawInput.feeMode, "업무 범위", ["single_recipient", "agency_multi_site"]));
  let siteCount = 1;
  if (feeMode === "agency_multi_site") {
    siteCount = take(parseIntField(rawInput.siteCount, "일괄 검증 대상 사업장 수", { min: 1, max: MAX_SITES }));
  }

  // 15대 리스크 입력 검증 (미입력 시 오류 — 빈칸을 임의로 0으로 가정하지 않음; 단 API 직접 호출 시 0을 명시 전달)
  const p01_taxableVatIncludedSpend = take(parseIntField(rawInput.p01_taxableVatIncludedSpend, "[01] 일반과세 부가세 포함 집행액"));
  const p02_simplifiedTaxpayerSpend = take(parseIntField(rawInput.p02_simplifiedTaxpayerSpend, "[02] 세금계산서 미발급 간이과세자 결제액"));
  const p03_unapprovedRelatedVendorSpend = take(parseIntField(rawInput.p03_unapprovedRelatedVendorSpend, "[03-A] 무승인 특수관계 업체 집행액"));
  const p03_cardOrWithholdingSelfNameSpend = take(parseIntField(rawInput.p03_cardOrWithholdingSelfNameSpend, "[03-B] 전용카드·원천세·수당 본인명의 집행액"));
  const p04_selfTransferSpend = take(parseIntField(rawInput.p04_selfTransferSpend, "[04] 본인 계좌 임의 자기송금 금액"));
  const p05_noG2bContractSupplySpend = take(parseIntField(rawInput.p05_noG2bContractSupplySpend, "[05] 2,000만 원 초과 나라장터 미경유 금액"));
  const p06_lecturerAllowancePaid = take(parseIntField(rawInput.p06_lecturerAllowancePaid, "[06-A] 외부 강사·자문수당 지급액"));
  const p06_lecturerHours = take(parseIntField(rawInput.p06_lecturerHours, "[06-B] 인정 강의시간", { min: 0, max: MAX_COUNT }));
  const p06_lecturerHourlyCap = take(parseIntField(rawInput.p06_lecturerHourlyCap, "[06-C] 시간당 강사수당 한도"));
  const p06_separateWithholdingSpend = take(parseIntField(rawInput.p06_separateWithholdingSpend, "[06-D] 원천세 별도 행 집행액"));
  const p06_withinSubitemBudget = take(parseBoolField(rawInput.p06_withinSubitemBudget, "[06-E] 강사수당 세목 예산 내 여부"));
  const p06_internalStaffAllowanceSpend = take(parseIntField(rawInput.p06_internalStaffAllowanceSpend, "[06-F] 내부 임직원 수당 지급액"));
  const p07_mealSnackSpendBasis = take(parseIntField(rawInput.p07_mealSnackSpendBasis, "[07-A] 식대·다과비 집행액"));
  const p07_signedHeadcount = take(parseIntField(rawInput.p07_signedHeadcount, "[07-B] 자필 서명 확인 인원", { min: 0, max: MAX_COUNT }));
  const p07_perPersonCap = take(parseIntField(rawInput.p07_perPersonCap, "[07-C] 1인당 식대·다과 한도"));
  const p07_apply3PersonTolerance = take(parseBoolField(rawInput.p07_apply3PersonTolerance, "[07-D] 식대·다과 3명 오차폭 적용 여부"));
  const p07_cafeBakeryNoItemReceiptSpend = take(parseIntField(rawInput.p07_cafeBakeryNoItemReceiptSpend, "[07-E] 카페·과일·빵집 품목영수증 미첨부액"));
  const p07_martRegisteredAsMealSpend = take(parseIntField(rawInput.p07_martRegisteredAsMealSpend, "[07-F] 마트 결제 식대 등록액"));
  const p08_lodgingSupplyBasis = take(parseIntField(rawInput.p08_lodgingSupplyBasis, "[08-A] 숙박비 공급가액"));
  const p08_verifiedLodgingPersons = take(parseIntField(rawInput.p08_verifiedLodgingPersons, "[08-B] 실제 출석·서명 투숙 인원", { min: 0, max: MAX_COUNT }));
  const p08_lodgingNights = take(parseIntField(rawInput.p08_lodgingNights, "[08-C] 숙박 박수", { min: 0, max: 366 }));
  const p08_lodgingCapPerNight = take(parseIntField(rawInput.p08_lodgingCapPerNight, "[08-D] 1인·1박 숙박비 한도"));
  const p09_outOfPeriodPerformanceSpend = take(parseIntField(rawInput.p09_outOfPeriodPerformanceSpend, "[09-A] 사업기간 외 실제 수행 금액"));
  const p09_inPeriodPerfLatePaySpend = take(parseIntField(rawInput.p09_inPeriodPerfLatePaySpend, "[09-B] 사업기간 내 수행·기한 후 이체 금액"));
  const p10_unapprovedSubitemTransferSpend = take(parseIntField(rawInput.p10_unapprovedSubitemTransferSpend, "[10-A] 무승인 세목 간 임의 전용 금액"));
  const p10_programDetailDiffWithinSubitemSpend = take(parseIntField(rawInput.p10_programDetailDiffWithinSubitemSpend, "[10-B] 세목 내 프로그램 산출내역 차이 금액"));
  const p10_agencyEnforcesProgramQuota = take(parseBoolField(rawInput.p10_agencyEnforcesProgramQuota, "[10-C] 프로그램별 세부 몫 강제 여부"));
  const p11_fundSourceMismatchSpend = take(parseIntField(rawInput.p11_fundSourceMismatchSpend, "[11] 국고↔자부담 재원 구분 불일치 금액"));
  const p12_unapprovedCarRentalSpend = take(parseIntField(rawInput.p12_unapprovedCarRentalSpend, "[12] 무승인 승용차·카셰어링 임차료"));
  const p13_generatedInterest = take(parseIntField(rawInput.p13_generatedInterest, "[13-A] 보조금 계좌 발생이자 총액"));
  const p13_unreturnedInterest = take(parseIntField(rawInput.p13_unreturnedInterest, "[13-B] 발생이자 미반납액"));
  const p13_reportedRevenue = take(parseIntField(rawInput.p13_reportedRevenue, "[13-C] 정산보고서 수익금 기재액"));
  const p14_ineligibleAssetOrVoucherSpend = take(parseIntField(rawInput.p14_ineligibleAssetOrVoucherSpend, "[14] 범용성 장비·상품권 목적 외 집행액"));
  const p15_systemVerifiedNoPaperSpend = take(parseIntField(rawInput.p15_systemVerifiedNoPaperSpend, "[15] 시스템 확인 가능 종이증빙 미첨부액"));

  if (errors.length > 0) return invalid(errors);

  // 교차 정합성 검증
  const totalProjectCost = nationalProject + localProject + selfBurdenProject;
  if (totalProjectCost > MAX_WON) {
    return invalid(["단위 사업 총사업비(국고+지방+자부담 합계)가 허용 한도(10조 원)를 초과했습니다."]);
  }
  if (recipientType !== "local_gov" && nationalProject + localProject <= 0) {
    return invalid(["국고보조금 또는 지방보조금 중 하나 이상은 0원보다 커야 합니다."]);
  }

  if (isConsortium === "consortium") {
    if (myNationalShare > nationalProject) {
      errors.push("우리 기관 배정 국고(간접)보조금은 전체 사업 국고보조금을 초과할 수 없습니다.");
    }
    if (myLocalShare > localProject) {
      errors.push("우리 기관 배정 지방(간접)보조금은 전체 사업 지방보조금을 초과할 수 없습니다.");
    }
    if (mySelfBurdenShare > selfBurdenProject) {
      errors.push("우리 기관 배정 자기부담금은 전체 사업 자기부담금을 초과할 수 없습니다.");
    }
    if (myNationalShare + myLocalShare <= 0 && recipientType !== "local_gov") {
      errors.push("컨소시엄 내 우리 기관 배정 보조금(국고+지방비)이 0원보다 커야 합니다.");
    }
  }

  const myOwnNational = isConsortium === "consortium" ? myNationalShare : nationalProject;
  const myOwnLocal = isConsortium === "consortium" ? myLocalShare : localProject;

  if (nationalOrgTotal < myOwnNational) {
    errors.push("당해 회계연도 기관 합산 국고보조금은 우리 기관의 해당 사업 국고보조금 이상이어야 합니다.");
  }
  if (localOrgTotal < myOwnLocal) {
    errors.push("당해 회계연도 기관 합산 지방보조금은 우리 기관의 해당 사업 지방보조금 이상이어야 합니다.");
  }
  if (p13_unreturnedInterest > p13_generatedInterest) {
    errors.push("[13-B] 발생이자 미반납액은 [13-A] 발생이자 총액을 초과할 수 없습니다.");
  }
  if (p07_mealSnackSpendBasis > 0 && p07_signedHeadcount > 0 && p07_perPersonCap <= 0) {
    errors.push("[07-C] 식대·다과비 인원 한도 검산을 위해 1인당 한도(원)에 1원 이상의 금액을 입력해 주세요.");
  }
  if (p08_lodgingSupplyBasis > 0 && p08_verifiedLodgingPersons > 0 && p08_lodgingNights <= 0) {
    errors.push("[08-C] 숙박비 집행액과 투숙 인원이 있는 경우 숙박 박수에 1박 이상을 입력해 주세요.");
  }
  if (p08_lodgingSupplyBasis > 0 && p08_verifiedLodgingPersons > 0 && p08_lodgingNights > 0 && p08_lodgingCapPerNight <= 0) {
    errors.push("[08-D] 숙박비 한도 검산을 위해 1인·1박 한도(원)에 1원 이상의 금액을 입력해 주세요.");
  }
  if (p06_lecturerAllowancePaid > 0 && p06_lecturerHours <= 0) {
    errors.push("[06-B] 외부 강사·자문수당 지급액이 있는 경우 인정 강의시간에 1시간 이상을 입력해 주세요.");
  }
  if (p06_lecturerAllowancePaid > 0 && p06_lecturerHours > 0 && p06_lecturerHourlyCap <= 0) {
    errors.push("[06-C] 강사수당 시간당 단가 한도(원)에 1원 이상의 금액을 입력해 주세요.");
  }

  if (errors.length > 0) return invalid(errors);

  // 1) 정산보고서 검증 기준 금액 결정 (컨소시엄 주관 통합검증 vs 기관별 분리검증)
  const useWholeProjectForVerify = isConsortium === "single" || (consortiumRole === "lead" && leadIncludesIndirectInReport);
  const effectiveNationalProject = useWholeProjectForVerify ? nationalProject : myNationalShare;
  const effectiveLocalProject = useWholeProjectForVerify ? localProject : myLocalShare;
  const effectiveSelfBurden = useWholeProjectForVerify ? selfBurdenProject : mySelfBurdenShare;
  const effectiveTotalProjectCost = effectiveNationalProject + effectiveLocalProject + effectiveSelfBurden;

  const subPartnerNationalRemainder = isConsortium === "consortium" && consortiumRole === "lead"
    ? nationalProject - myNationalShare
    : 0;
  const subPartnerLocalRemainder = isConsortium === "consortium" && consortiumRole === "lead"
    ? localProject - myLocalShare
    : 0;

  // 2) 법정 정산검증 · 특정사업자 회계감사 판정
  const isLocalGov = recipientType === "local_gov";
  const natVerifyRequired = !isLocalGov && effectiveNationalProject >= THRESHOLDS.NATIONAL_VERIFY_WON;
  const locVerifyRaw = !isLocalGov && effectiveLocalProject >= THRESHOLDS.LOCAL_VERIFY_WON;
  // 지방보조금법 §17② 단서: 국고보조금법 §27② 후단에 따른 검증 대상(국고 1억↑)으로서 "이미 검증을 받은 경우(done)"에만 중복 제외
  const locDupExempted = locVerifyRaw && natVerifyRequired && nationalVerificationCoverage === "done";
  const locDupPlannedConditional = locVerifyRaw && natVerifyRequired && nationalVerificationCoverage === "planned";
  const locVerifyRequired = locVerifyRaw && !locDupExempted;

  const natAuditRaw = !isLocalGov && nationalOrgTotal >= THRESHOLDS.SPECIFIC_AUDIT_WON;
  const locAuditRaw = !isLocalGov && localOrgTotal >= THRESHOLDS.SPECIFIC_AUDIT_WON;

  const otherLawSubstitutable = existingAuditStatus === "same_cpa" || existingAuditStatus === "different_cpa";
  const natAuditExempt2Yr = natAuditRaw && prior2YrNationalAuditSubmitted;
  const locAuditExempt2Yr = locAuditRaw && prior2YrLocalAuditSubmitted;
  const natAuditSubOtherLaw = natAuditRaw && !natAuditExempt2Yr && otherLawSubstitutable;
  const locAuditSubOtherLaw = locAuditRaw && !locAuditExempt2Yr && otherLawSubstitutable;

  const natAuditActive = natAuditRaw && !natAuditExempt2Yr && !natAuditSubOtherLaw;
  const locAuditActive = locAuditRaw && !locAuditExempt2Yr && !locAuditSubOtherLaw;

  // 독립성 및 동시수임 제한 경고 판정 (보조사업 정산보고서 검증지침 §6 · 외부감사법 §6⑥ · 공인회계사법 §21②)
  const bothVerifyAndSpecificAuditActive = (natVerifyRequired || locVerifyRequired) && (natAuditActive || locAuditActive);
  const dualVerifyAndAudit = (natVerifyRequired || locVerifyRequired) && (natAuditSubOtherLaw || locAuditSubOtherLaw);
  const sameCpaIndependenceWarning = existingAuditStatus === "same_cpa" || bothVerifyAndSpecificAuditActive;
  // 지방보조금 관리기준 §22①2호: 지방보조금 검증 감사인은 검증 기간 중 같은 지방보조사업자의 외부회계감사 불가(지방자치단체의 장 승인 시 예외)
  const localVerifyExternalAuditRestriction = locVerifyRequired && existingAuditStatus === "same_cpa";
  // 영 §12조의2② 단서 · 통합관리지침 §28① 단서: 공기업·준정부기관 고시 금액, 공공기관·지방공기업 결산서 갈음
  const publicCorpVerifyNote = recipientType === "public_corp" && effectiveNationalProject > 0;
  // 보조금법 §2 4호: 지자체가 국비에 지방비를 더해 교부한 간접보조금은 합계액이 기준 금액이 될 수 있음(판정은 바꾸지 않고 확인 대상으로만 표시)
  // 국고 기준(보조금법 §27②·§27조의2①)과 지방 기준(지방보조금법 §17②·§18①)은 근거 법과 제출처가 달라 따로 판단한다.
  // 지방 칸만으로 이미 지방 검증(3억)·지방 감사(10억) 대상이어도 국고 쪽 의무는 따로 남을 수 있으므로 합산 확인 안내를 그대로 붙인다
  const natVerifyCombinedCheck = !isLocalGov && !natVerifyRequired
    && effectiveNationalProject > 0 && effectiveLocalProject > 0
    && effectiveNationalProject + effectiveLocalProject >= THRESHOLDS.NATIONAL_VERIFY_WON;
  const natAuditCombinedCheck = !isLocalGov && !natAuditRaw
    && nationalOrgTotal > 0 && localOrgTotal > 0
    && nationalOrgTotal + localOrgTotal >= THRESHOLDS.SPECIFIC_AUDIT_WON;

  // 3) 업무 범위 확인 계산
  const feeEstimate = computeFeeEstimate({feeMode});

  // 4) 15대 불인정 리스크 & 세이프가드(오탐 방지) 정밀 계산 (BigInt)
  const points = [];

  // P01: 매입세액공제 가능 부가세 역산
  let p01Hard = 0n;
  let p01Safe = 0n;
  let p01Status = "clean";
  let p01Note = "";
  if (p01_taxableVatIncludedSpend > 0) {
    const gross = BigInt(p01_taxableVatIncludedSpend);
    if (orgVatStatus === "taxable_general") {
      const supply = roundHalfUpDivBig(gross * 10n, 11n);
      p01Hard = gross - supply;
      p01Status = "disallow";
      p01Note = `과세사업자 매입세액공제 가능분 역산(공급가액 ${formatKrw(Number(supply))}, 부가세 ${formatKrw(Number(p01Hard))}) — 부가세액 집행취소 또는 자부담 외 복원 대상. 다만 과세유형이 아니라 실제 공제·환급 여부로 갈리므로, 보조사업이 면세·비과세(고유목적)사업에 속하거나 승용차 임차·유지, 기업업무추진비 등 불공제 지출이면 공제받지 못한 부가세는 집행액에 포함될 수 있음(부가가치세법 §39①, 사업별 지침이 달리 정하면 그 지침 우선)`;
    } else {
      p01Safe = gross;
      p01Status = "safeharbor";
      p01Note = "면세·고유번호 비영리(수익사업 미등록)·공공기관 면세귀속 사업장은 매입세액 불공제 대상이므로 부가세 포함 전액 인정 (단, 노조·협회 중 일반과세 등록 단체는 제외)";
    }
  } else {
    p01Note = "일반과세 부가세 포함 집행 내역 없음";
  }
  points.push({
    code: "01",
    title: "매입세액공제 가능 부가가치세 보조금 집행분 역산 (E14)",
    inputWon: p01_taxableVatIncludedSpend,
    hardDisallowedWon: Number(p01Hard),
    conditionalWon: 0,
    safeHarborWon: Number(p01Safe),
    status: p01Status,
    note: p01Note,
  });

  // P02: 간이과세자(세금계산서 발급불가) 부가세 포함 결제 — 세이프가드
  const p02Safe = BigInt(p02_simplifiedTaxpayerSpend);
  points.push({
    code: "02",
    title: "세금계산서 미발급 간이과세자 부가세 포함 결제분 (오탐 방지)",
    inputWon: p02_simplifiedTaxpayerSpend,
    hardDisallowedWon: 0,
    conditionalWon: 0,
    safeHarborWon: Number(p02Safe),
    status: p02_simplifiedTaxpayerSpend > 0 ? "safeharbor" : "clean",
    note: p02_simplifiedTaxpayerSpend > 0
      ? "결제일(카드 승인일) 당시 세금계산서 발급불가 간이과세자 거래는 매입세액공제가 불가능하므로 부가세 포함 전액 정상 인정(0원 불인정)"
      : "해당 거래 없음",
  });

  // P03: 특수관계자 무승인 수의계약 vs 전용카드·원천세 본인명의 오탐 분리
  const p03Hard = BigInt(p03_unapprovedRelatedVendorSpend);
  const p03Safe = BigInt(p03_cardOrWithholdingSelfNameSpend);
  points.push({
    code: "03",
    title: "특수관계자 무승인 수의계약 적발 및 전용카드·원천세 본인명의 오탐 분리 (E11)",
    inputWon: p03_unapprovedRelatedVendorSpend + p03_cardOrWithholdingSelfNameSpend,
    hardDisallowedWon: Number(p03Hard),
    conditionalWon: 0,
    safeHarborWon: Number(p03Safe),
    status: p03Hard > 0n ? "disallow" : p03Safe > 0n ? "safeharbor" : "clean",
    note: p03Hard > 0n
      ? `무승인 특수관계 거래 ${formatKrw(Number(p03Hard))} 불인정 위험` + (p03Safe > 0n ? ` / 전용카드·원천세·수당 본인명의 ${formatKrw(Number(p03Safe))}은 정상 정산구조로 특관 제외` : "")
      : p03Safe > 0n
        ? "전용카드 대금 자기계좌 결제·원천세 예수·수당 급여계좌 경유로 거래처가 본인 명의인 건은 특수관계 거래가 아님(특관 소명 요구 금지)"
        : "특수관계 의심 거래 없음",
  });

  // P04: 본인 계좌 임의 자기송금
  const p04Hard = BigInt(p04_selfTransferSpend);
  points.push({
    code: "04",
    title: "전용카드·세금계산서·원천세·수당 외 본인계좌 직접 이체 (자기송금)",
    inputWon: p04_selfTransferSpend,
    hardDisallowedWon: Number(p04Hard),
    conditionalWon: 0,
    safeHarborWon: 0,
    status: p04Hard > 0n ? "disallow" : "clean",
    note: p04Hard > 0n
      ? "보조금 전용카드 또는 거래처 직접 계좌이체 원칙 위반(임의 자기정산 송금) — 집행취소 후 정당 증빙 재집행 또는 불인정 대상"
      : "임의 자기송금 내역 없음",
  });

  // P05: 2,000만 원 초과 물품·용역 나라장터 미경유 (통합관리지침 §21)
  let p05Cond = 0n;
  let p05Note = "추정가격 2,000만 원 초과 조달 미경유 해당 없음";
  // 통합관리지침 §21은 국고보조·간접보조사업 규정 — 지방보조금만 받은 사업은 지방보조금 관리기준 §14·§8④(교부조건의 지방계약법령 절차)
  const p05LocalOnly = recipientType === "private" && nationalProject === 0 && localProject > 0
    && p05_noG2bContractSupplySpend > THRESHOLDS.G2B_PROCUREMENT_WON;
  if (p05_noG2bContractSupplySpend > 0) {
    if (p05LocalOnly) {
      p05Cond = BigInt(p05_noG2bContractSupplySpend);
      p05Note = "지방보조금만 받은 민간 사업의 2,000만 원 초과 물품·용역(동일 거래처 분할합산 포함) — 국고보조금 통합관리지침 §21이 아니라 지방보조금 관리기준 §14·§8④에 따라 교부조건에 붙은 지방계약법령 절차를 따름(자비 부담률 50% 이상 등은 제외). 즉시 불인정 단정 전 교부조건 확인·교부 지자체 질의 필수"
        + (selfBurdenProject * 2 >= totalProjectCost ? " — 이 사업은 자비 부담률이 50% 이상이어서 그 교부조건 대상에서 빠질 수 있음" : "");
    } else if (recipientType === "private" && p05_noG2bContractSupplySpend > THRESHOLDS.G2B_PROCUREMENT_WON) {
      p05Cond = BigInt(p05_noG2bContractSupplySpend);
      p05Note = "민간보조사업자 추정가격(공급가액) 2,000만 원 초과 물품·용역(동일 거래처 분할합산 포함) — 즉시 불인정 단정 전 대관·임차 해당 여부 및 중앙관서 예외승인 소명·교부기관 질의 필수(통합관리지침 §21, 2020.1.2부터 2천만 기준)";
    } else if (recipientType !== "private") {
      p05Note = "공공기관·지자체는 자체 계약법령(국가·지방계약법 등) 적용 대상";
    } else {
      p05Note = "추정가격 2,000만 원 이하 자체 계약 범위 내";
    }
  }
  points.push({
    code: "05",
    title: p05LocalOnly
      ? "단일·분할 물품·용역 2,000만 원 초과 계약 절차 점검 (지방보조금 관리기준 §14 · 교부조건)"
      : "단일·분할 물품·용역 추정가격 2,000만 원 초과 나라장터·조달 절차 점검 (§21)",
    inputWon: p05_noG2bContractSupplySpend,
    hardDisallowedWon: 0,
    conditionalWon: Number(p05Cond),
    safeHarborWon: 0,
    status: p05Cond > 0n ? "conditional" : "clean",
    note: p05Note,
  });

  // P06: 강사·자문수당 시간당 단가 한도 + 원천세 별도집행 세이프가드(세목 예산 안 & 수당이 시간 단가에 맞을 때만 보호) + 내부직원 지급 금지
  const lecturerCapTotal = BigInt(p06_lecturerHours) * BigInt(p06_lecturerHourlyCap);
  const lecPaidBig = BigInt(p06_lecturerAllowancePaid);
  const whSepBig = BigInt(p06_separateWithholdingSpend);
  const lecturerHourlyExcess = lecPaidBig > 0n
    ? (lecPaidBig > lecturerCapTotal ? lecPaidBig - lecturerCapTotal : 0n)
    : 0n;
  let p06Safe = 0n;
  let withholdingExcess = 0n;
  if (whSepBig > 0n) {
    if (!p06_withinSubitemBudget || lecPaidBig === 0n || lecturerCapTotal === 0n) {
      p06Safe = 0n;
      withholdingExcess = whSepBig;
    } else if (lecPaidBig <= lecturerCapTotal) {
      p06Safe = whSepBig;
      withholdingExcess = 0n;
    } else {
      // 수당 본액이 시간당 단가 한도를 초과한 경우: 한도 내 수당에 비례하는 원천세만 보호하고 초과분 원천세는 함께 불인정
      p06Safe = roundHalfUpDivBig(whSepBig * lecturerCapTotal, lecPaidBig);
      withholdingExcess = whSepBig - p06Safe;
    }
  }
  const p06Hard = lecturerHourlyExcess + withholdingExcess + BigInt(p06_internalStaffAllowanceSpend);
  let p06Note = "강사수당 단가 한도 및 내부직원 지급 위반 없음 (강사료는 참석자 서명지·원천세 납부영수증 미첨부만으로 불인정하지 않음)";
  if (p06Hard > 0n) {
    const parts = [];
    if (lecturerHourlyExcess > 0n) parts.push(`시간당 단가 한도 초과 ${formatKrw(Number(lecturerHourlyExcess))}`);
    if (withholdingExcess > 0n) parts.push(`한도·예산 초과 귀속 원천세 집행분 ${formatKrw(Number(withholdingExcess))}`);
    if (p06_internalStaffAllowanceSpend > 0) parts.push(`내부 소속 임직원 수당 지급 ${formatKrw(p06_internalStaffAllowanceSpend)}`);
    p06Note = parts.join(" + ") + " 불인정 대상";
    if (p06Safe > 0n) p06Note += ` (단가 한도 내 수당 귀속 원천세 ${formatKrw(Number(p06Safe))}은 정상 인정)`;
  } else if (p06Safe > 0n) {
    p06Note = `수당 본액이 시간당 한도 내이고 세목 예산 범위 안이므로 별도 집행한 원천세(${formatKrw(Number(p06Safe))})는 한도 초과로 보지 않음`;
  }
  points.push({
    code: "06",
    title: "강사·회의수당 시간당 단가 한도, 내부직원 지급 및 원천세 별도집행 점검 (E06)",
    inputWon: p06_lecturerAllowancePaid + p06_separateWithholdingSpend + p06_internalStaffAllowanceSpend,
    hardDisallowedWon: Number(p06Hard),
    conditionalWon: 0,
    safeHarborWon: Number(p06Safe),
    status: p06Hard > 0n ? "disallow" : p06Safe > 0n ? "safeharbor" : "clean",
    note: p06Note,
  });

  // P07: 식대·다과 인원 한도 & 3명 오차 허용 & 카페 가맹점명 갈음 & 마트 식대 불가
  let p07Hard = 0n;
  let p07Cond = BigInt(p07_martRegisteredAsMealSpend);
  let p07Safe = BigInt(p07_cafeBakeryNoItemReceiptSpend);
  const p07Notes = [];
  if (p07_mealSnackSpendBasis > 0) {
    const spendBig = BigInt(p07_mealSnackSpendBasis);
    if (p07_signedHeadcount === 0) {
      p07Cond += spendBig;
      p07Notes.push(`자필 서명 참석부 미구비 ${formatKrw(p07_mealSnackSpendBasis)} 보완요청 필수(식당 영수증 인원수만으로 인정 불가)`);
    } else {
      const strictCap = BigInt(p07_signedHeadcount) * BigInt(p07_perPersonCap);
      const tolCap = BigInt(p07_signedHeadcount + 3) * BigInt(p07_perPersonCap);
      if (spendBig > strictCap) {
        if (p07_apply3PersonTolerance && spendBig <= tolCap) {
          const tolDiff = spendBig - strictCap;
          p07Safe += tolDiff;
          p07Notes.push(`서명 ${p07_signedHeadcount}명 대비 3명 이내 미서명 오차 범위(${formatKrw(Number(tolDiff))}) 실무 인정`);
        } else {
          p07Hard = spendBig - strictCap;
          p07Notes.push(`서명 ${p07_signedHeadcount}명 한도(${formatKrw(Number(strictCap))}) 초과분 ${formatKrw(Number(p07Hard))} 사업비 외 자부담 전환 대상`);
        }
      } else {
        p07Notes.push(`서명 ${p07_signedHeadcount}명 단가 한도 이내 적정`);
      }
    }
  }
  if (p07_cafeBakeryNoItemReceiptSpend > 0) {
    p07Notes.push(`카페·과일·떡·빵집 다과 ${formatKrw(p07_cafeBakeryNoItemReceiptSpend)} 가맹점명으로 품목영수증 갈음 인정`);
  }
  if (p07_martRegisteredAsMealSpend > 0) {
    p07Notes.push(`마트 결제 식대 등록분 ${formatKrw(p07_martRegisteredAsMealSpend)} 식대 불인정(사용 행사일·품목영수증 보완 후 간식비 요건 재검토)`);
  }
  points.push({
    code: "07",
    title: "식대·다과 자필 서명 인원 한도(3명 오차폭) · 카페 품목갈음 · 마트 식대 점검",
    inputWon: p07_mealSnackSpendBasis + p07_cafeBakeryNoItemReceiptSpend + p07_martRegisteredAsMealSpend,
    hardDisallowedWon: Number(p07Hard),
    conditionalWon: Number(p07Cond),
    safeHarborWon: Number(p07Safe),
    status: p07Hard > 0n ? "disallow" : p07Cond > 0n ? "conditional" : p07Safe > 0n ? "safeharbor" : "clean",
    note: p07Notes.length > 0 ? p07Notes.join(" / ") : "식대·다과 한도 위반 없음",
  });

  // P08: 숙박비 1인·1박 한도 (3명 오차 예외 없음, 항상 공급가액 기준, 초과분은 사업비 외 자부담)
  let p08Hard = 0n;
  let p08Note = "숙박비 단가 한도 위반 없음";
  if (p08_lodgingSupplyBasis > 0) {
    const lodgSpend = BigInt(p08_lodgingSupplyBasis);
    const lodgCap = BigInt(p08_verifiedLodgingPersons) * BigInt(p08_lodgingNights) * BigInt(p08_lodgingCapPerNight);
    if (lodgSpend > lodgCap) {
      p08Hard = lodgSpend - lodgCap;
      p08Note = `출석 확인 ${p08_verifiedLodgingPersons}명×${p08_lodgingNights}박 한도(${formatKrw(Number(lodgCap))}) 초과분 ${formatKrw(Number(p08Hard))} — 숙박비는 미서명 오차 예외가 없으며 사업 내 자부담으로도 충당 불가(사업비 외 자부담 제외 필수)`;
    } else {
      p08Note = `공급가액 기준 ${p08_verifiedLodgingPersons}명×${p08_lodgingNights}박 한도(${formatKrw(Number(lodgCap))}) 이내 적정`;
    }
  }
  points.push({
    code: "08",
    title: "숙박비 출석인원×박수 단가 한도 엄격 검산 (공급가액 기준 · 사업비 외 자부담)",
    inputWon: p08_lodgingSupplyBasis,
    hardDisallowedWon: Number(p08Hard),
    conditionalWon: 0,
    safeHarborWon: 0,
    status: p08Hard > 0n ? "disallow" : "clean",
    note: p08Note,
  });

  // P09: 사업기간 외 실제 수행 vs 기간 내 수행·기한 후 지급 분리 (E15)
  const p09Hard = BigInt(p09_outOfPeriodPerformanceSpend);
  const p09Safe = BigInt(p09_inPeriodPerfLatePaySpend);
  points.push({
    code: "09",
    title: "협약기간 외 수행(발생일) vs 사업기간 내 수행·기한 후 대금지급 분리 (E15)",
    inputWon: p09_outOfPeriodPerformanceSpend + p09_inPeriodPerfLatePaySpend,
    hardDisallowedWon: Number(p09Hard),
    conditionalWon: 0,
    safeHarborWon: Number(p09Safe),
    status: p09Hard > 0n ? "disallow" : p09Safe > 0n ? "safeharbor" : "clean",
    note: p09Hard > 0n
      ? `협약기간 밖 실제 수행분 ${formatKrw(Number(p09Hard))} 불인정` + (p09Safe > 0n ? ` / 기간 내 수행·공급 완료 후 대금만 늦게 지급된 ${formatKrw(Number(p09Safe))}은 수행일 증빙 확인 시 인정(회계연도 마감 전 정리 확인)` : "")
      : p09Safe > 0n
        ? "실제 수행·물품 공급일이 사업기간 내로 확인된 건은 대금 이체·카드결제 지연만으로 불인정 단정 금지(시스템 자동보류 시 수동 확인)"
        : "기간 외 집행 리스크 없음",
  });

  // P10: 예산 세목 간 임의 전용 vs 프로그램 산출내역 차이·산출내역 공란 세이프가드 (E13)
  const p10Hard = BigInt(p10_unapprovedSubitemTransferSpend);
  const p10Cond = p10_agencyEnforcesProgramQuota ? BigInt(p10_programDetailDiffWithinSubitemSpend) : 0n;
  const p10Safe = p10_agencyEnforcesProgramQuota ? 0n : BigInt(p10_programDetailDiffWithinSubitemSpend);
  points.push({
    code: "10",
    title: "예산 세목 간 임의 전용 금지 및 프로그램 산출내역 차이·산출내역 공란 점검 (E13)",
    inputWon: p10_unapprovedSubitemTransferSpend + p10_programDetailDiffWithinSubitemSpend,
    hardDisallowedWon: Number(p10Hard),
    conditionalWon: Number(p10Cond),
    safeHarborWon: Number(p10Safe),
    status: p10Hard > 0n ? "disallow" : p10Cond > 0n ? "conditional" : p10Safe > 0n ? "safeharbor" : "clean",
    note: p10Hard > 0n
      ? `사전 변경승인 없는 세목 초과·전용 ${formatKrw(Number(p10Hard))} 불인정(타 세목 여유잔액과 임의 상계 불가) — 비목 간 전용이거나 교부조건·사업 지침이 세목 단위 승인을 요구하는 경우 기준이며, 경미한 사항으로 정해진 같은 비목 안 세목 조정은 제외`
      : p10Cond > 0n
        ? `프로그램별 몫 강제 사업으로 변경예산서 승인 확인 필요(${formatKrw(Number(p10Cond))})`
        : p10Safe > 0n
          ? "세목별 예산 총액이 확인되고 그 범위 안이면 세부 프로그램 산출내역 차이 또는 예산서 산출내역 공란·미기재만으로 재요청·보완·불인정하지 않음"
          : "세목 예산 초과 없음 (세목 총액 확인 시 예산서 산출내역 공란·미기재는 보완·불인정 사유 아님)",
  });

  // P11: 국고 ↔ 자부담 재원 배분 계획 불일치 (규칙 #23 세이프가드)
  const p11Safe = BigInt(p11_fundSourceMismatchSpend);
  points.push({
    code: "11",
    title: "계획 대비 국고↔자부담 재원 구분 불일치 (구분 차이만으로는 불인정 아님)",
    inputWon: p11_fundSourceMismatchSpend,
    hardDisallowedWon: 0,
    conditionalWon: 0,
    safeHarborWon: Number(p11Safe),
    status: p11Safe > 0n ? "safeharbor" : "clean",
    note: p11Safe > 0n
      ? "증빙·한도·세목 총액 예산에 문제가 없다면 개별 건의 국고/자부담 재원 배분 차이만으로는 보완요청·불인정 사유가 아님. 다만 보조금시스템 사업은 재원별 사용금액 잔액이 반납액을 정하고 자기부담금을 확보·집행하지 못하면 반납·감액될 수 있으며(통합관리지침 §23·§26③), 총 재원비율 정산은 교부조건·사업 지침이 그렇게 정한 경우에 한함"
      : "재원 구분 불일치 없음",
  });

  // P12: 승용차·카셰어링(쏘카 등) 임차료 재단 승인 공문 확인
  const p12Cond = BigInt(p12_unapprovedCarRentalSpend);
  points.push({
    code: "12",
    title: "승용차·카셰어링(쏘카·렌터카) 임차료 교부기관 사전승인 공문 점검",
    inputWon: p12_unapprovedCarRentalSpend,
    hardDisallowedWon: 0,
    conditionalWon: Number(p12Cond),
    safeHarborWon: 0,
    status: p12Cond > 0n ? "conditional" : "clean",
    note: p12Cond > 0n
      ? "단체 버스 임차가 아닌 승용차 임차는 이용내역서 전에 '승용차 임차 승인 교부·전담기관 공문' 1차 보완요청 필수(기한 내 미제출 시 불인정 전환)"
      : "무승인 승용차 임차 내역 없음",
  });

  // P13: 보조금 예치이자 미반납 및 수익금 칸 기재 점검
  const interestReturnBig = BigInt(p13_unreturnedInterest);
  const revExcessBig = p13_reportedRevenue > p13_generatedInterest
    ? BigInt(p13_reportedRevenue - p13_generatedInterest)
    : 0n;
  const revInterestLikeSafe = (p13_reportedRevenue > 0 && p13_reportedRevenue <= p13_generatedInterest)
    ? BigInt(p13_reportedRevenue)
    : 0n;
  let p13Note = "발생이자 반납 및 수익금 기재 이상 없음";
  if (interestReturnBig > 0n || revExcessBig > 0n) {
    const msgs = [];
    if (interestReturnBig > 0n) msgs.push(`보조금 계좌 발생이자 미반납액 ${formatKrw(p13_unreturnedInterest)} 정산 반납 필수(보조금법 §31)`);
    if (revExcessBig > 0n) msgs.push(`발생이자를 초과한 수익금 기재(${formatKrw(p13_reportedRevenue)}) — 검증회계사 수동 대조 확인 후 보고서 발행('0원으로 고치라'는 일률적 정정 요구 금지)`);
    p13Note = msgs.join(" / ");
  } else if (revInterestLikeSafe > 0n) {
    p13Note = `수익금 기재액(${formatKrw(p13_reportedRevenue)})이 발생이자(${formatKrw(p13_generatedInterest)}) 이하(예치·자기이자 자진 반납 기재 유형) — '0원 정정' 요구 없이 금액 대조 일치 시 정상 발행 가능`;
  }
  points.push({
    code: "13",
    title: "보조금 발생이자 반납 누락 및 정산보고서 수익금 기재 적정성 (§31)",
    inputWon: p13_generatedInterest + p13_reportedRevenue,
    hardDisallowedWon: 0,
    conditionalWon: Number(revExcessBig),
    safeHarborWon: Number(revInterestLikeSafe),
    interestReturnWon: p13_unreturnedInterest,
    status: interestReturnBig > 0n ? "disallow" : revExcessBig > 0n ? "conditional" : revInterestLikeSafe > 0n ? "safeharbor" : "clean",
    note: p13Note,
  });

  // P14: 범용성 장비·상품권 목적 외 집행
  const p14Hard = BigInt(p14_ineligibleAssetOrVoucherSpend);
  points.push({
    code: "14",
    title: "교부목적 외 범용성 자산(노트북·태블릿)·현금성 상품권 집행 (§22·§30)",
    inputWon: p14_ineligibleAssetOrVoucherSpend,
    hardDisallowedWon: Number(p14Hard),
    conditionalWon: 0,
    safeHarborWon: 0,
    status: p14Hard > 0n ? "disallow" : "clean",
    note: p14Hard > 0n
      ? "교부결정 승인 없는 범용성 자산·상품권 집행 전액 불인정 및 용도 외 사용 시 교부결정 취소·최대 5배 제재부가금 위험(보조금법 §33조의2)"
      : "범용성 자산·상품권 부적정 집행 없음",
  });

  // P15: 불필요 종이증빙 및 예산서 산출내역 공란 요구 금지 (이체확인증·카드전표·원천세영수증·산출내역 미기재 오탐 방어)
  const p15Safe = BigInt(p15_systemVerifiedNoPaperSpend);
  points.push({
    code: "15",
    title: "시스템 확인 가능 종이증빙(이체확인증·카드전표·원천세영수증) 및 예산서 산출내역 공란 (오탐 방어)",
    inputWon: p15_systemVerifiedNoPaperSpend,
    hardDisallowedWon: 0,
    conditionalWon: 0,
    safeHarborWon: Number(p15Safe),
    status: p15Safe > 0n ? "safeharbor" : "clean",
    note: p15Safe > 0n
      ? "e나라도움 이체내역·전용카드 매입API·전자세금계산서·반기납부 수당 영수내역(양식5) 확인 건의 종이 이체확인증·카드전표·원천세 납부영수증 미첨부, 그리고 세목 총액이 확인되는 예산서 산출내역 공란·미기재는 보완·불인정 사유가 아님(0원 불인정)"
      : "해당 내역 없음 (종이 이체확인증·카드전표·원천세영수증 및 세목 총액 확인 시 예산서 산출내역 공란 재요청 금지)",
  });

  // 집계 합산
  const hardDisallowedBig = p01Hard + p03Hard + p04Hard + p06Hard + p07Hard + p08Hard + p09Hard + p10Hard + p14Hard;
  const conditionalReviewBig = p05Cond + p07Cond + p10Cond + p12Cond + revExcessBig;
  const safeHarborProtectedBig = p01Safe + p02Safe + p03Safe + p06Safe + p07Safe + p09Safe + p10Safe + p11Safe + revInterestLikeSafe + p15Safe;

  const subsidyNumer = BigInt(effectiveNationalProject + effectiveLocalProject);
  const costDenom = BigInt(effectiveTotalProjectCost);
  const subsidyRatio = effectiveTotalProjectCost > 0
    ? (effectiveNationalProject + effectiveLocalProject) / effectiveTotalProjectCost
    : 0;

  const rawSubsidyClawbackBig = costDenom > 0n
    ? roundHalfUpDivBig(hardDisallowedBig * subsidyNumer, costDenom)
    : 0n;
  const clawbackCappedAtPrincipal = rawSubsidyClawbackBig > subsidyNumer;
  const subsidyClawbackFromDisallowedBig = clawbackCappedAtPrincipal ? subsidyNumer : rawSubsidyClawbackBig;
  const totalDirectReturnAndClawbackBig = subsidyClawbackFromDisallowedBig + interestReturnBig;

  const hardDisallowedTotal = Number(hardDisallowedBig);
  const conditionalReviewTotal = Number(conditionalReviewBig);
  const safeHarborProtectedTotal = Number(safeHarborProtectedBig);
  const subsidyClawbackFromDisallowed = Number(subsidyClawbackFromDisallowedBig);
  const unreturnedInterestTotal = p13_unreturnedInterest;
  const totalDirectReturnAndClawback = Number(totalDirectReturnAndClawbackBig);

  // 판정 배지 및 헤드라인 구성
  const activeMandates = [];
  if (natVerifyRequired) {
    activeMandates.push(publicCorpVerifyNote ? "국고 정산보고서 검증(1억↑ · 공공기관 특례 확인)" : "국고 정산보고서 검증(1억↑)");
  }
  if (locVerifyRequired) {
    activeMandates.push(locDupPlannedConditional ? "지방 정산검증(3억↑ · 국고 통합검증 완료 시 면제)" : "지방 정산보고서 검증(3억↑)");
  }
  if (natAuditActive) activeMandates.push("국고 특정사업자 회계감사(연 10억↑)");
  if (locAuditActive) activeMandates.push("지방 특정사업자 회계감사(연 10억↑)");

  // 10억 원 이상이면 생략·갈음에 해당해도 특정사업자 지위는 유지된다(보조금법 §27조의2① 단서·② · 지방보조금법 §18① 단서·②)
  const specificStatusNotes = [];
  if (natAuditExempt2Yr) specificStatusNotes.push("국고 특정사업자(연 10억↑ · 해당 연도 감사보고서 생략 가능)");
  if (natAuditSubOtherLaw) specificStatusNotes.push("국고 특정사업자(연 10억↑ · 타법 감사 관련 보고서로 갈음 제출, 보조사업 감사의견 포함)");
  if (locAuditExempt2Yr) specificStatusNotes.push("특정지방보조사업자(연 10억↑ · 해당 연도 감사보고서 생략 가능)");
  if (locAuditSubOtherLaw) specificStatusNotes.push("특정지방보조사업자(연 10억↑ · 타법 감사 관련 보고서로 갈음 제출, 지방보조사업 감사의견 포함)");
  const hasSubstituteReport = natAuditSubOtherLaw || locAuditSubOtherLaw;

  // 지자체 경유 국비+지방비 합산 기준 확인 대상(판정 자체는 국고 칸 기준 그대로)
  const combinedCheckNotes = [];
  if (natVerifyCombinedCheck) combinedCheckNotes.push("지자체 경유 사업이면 국비+지방비 합산 1억↑ 여부 교부기관 확인");
  if (natAuditCombinedCheck) combinedCheckNotes.push("지자체 경유분이면 기관 합산 국비+지방비 10억↑ 여부 교부기관 확인");

  const hasDisallowanceRisk = hardDisallowedTotal > 0 || unreturnedInterestTotal > 0;
  const hasConditionalRisk = conditionalReviewTotal > 0;

  let badge = { text: "법정 의무 없음 · 정산 양호", tone: "ok" };
  if (hasDisallowanceRisk) {
    badge = { text: "불인정·반납 리스크 검출", tone: "danger" };
  } else if (activeMandates.length > 0) {
    badge = { text: "법정 검증·감사 대상", tone: "warn" };
  } else if (specificStatusNotes.length > 0) {
    badge = { text: hasSubstituteReport ? "특정사업자 · 갈음 보고서 제출 대상" : "특정사업자 · 해당 연도 감사보고서 생략 가능", tone: "warn" };
  } else if (hasConditionalRisk) {
    badge = { text: "보완·소명 확인 필요", tone: "warn" };
  } else if (combinedCheckNotes.length > 0) {
    badge = { text: "검증·감사 대상 여부 확인 필요", tone: "warn" };
  }

  // 지방자치단체 실적보고 기한: 국고(간접)보조금 3개월(보조금법 시행령 §12①), 지방보조금 2개월(지방보조금법 시행령 §9① — 지자체 예외 없음)
  const localGovReportDeadline = effectiveNationalProject > 0 && effectiveLocalProject === 0
    ? "3개월"
    : effectiveLocalProject > 0 && effectiveNationalProject === 0
      ? "2개월"
      : "국고 3개월·지방보조금 2개월";

  let mandateHeadline;
  if (isLocalGov) {
    mandateHeadline = `지방자치단체 수행분(외부 검증·감사 제외, 실적보고 ${localGovReportDeadline} 내)`;
  } else if (activeMandates.length > 0) {
    mandateHeadline = `${activeMandates.join(" + ")} 대상`
      + (specificStatusNotes.length > 0 ? ` · ${specificStatusNotes.join(" · ")}` : "");
  } else if (specificStatusNotes.length > 0) {
    mandateHeadline = specificStatusNotes.join(" + ");
  } else {
    mandateHeadline = "법정 외부 정산검증·특정사업자 회계감사 기준 미만";
  }
  if (!isLocalGov && combinedCheckNotes.length > 0) {
    mandateHeadline += ` (${combinedCheckNotes.join(" · ")})`;
  }

  const headline = `${mandateHeadline} — 예상 불인정·제외액 ${formatKrw(hardDisallowedTotal)} (보조금 환수·이자반납 추정 ${formatKrw(totalDirectReturnAndClawback)})`;

  const summaryParts = [
    `검증 판정 기준 사업비 ${formatKrw(effectiveTotalProjectCost)}(국고 ${formatKrw(effectiveNationalProject)} · 지방비 ${formatKrw(effectiveLocalProject)} · 자부담 ${formatKrw(effectiveSelfBurden)}, 보조금 비율 ${formatPct(subsidyRatio, 1)})을 분석했습니다.`,
    `15개 정산 리스크 진단 결과 즉시 정정·자부담 외 전환이 필요한 불인정 예상 위험액은 ${formatKrw(hardDisallowedTotal)}, 소명·승인공문 확인 대상은 ${formatKrw(conditionalReviewTotal)}이며, 예외 요건을 확인할 금액은 ${formatKrw(safeHarborProtectedTotal)}입니다.`,
  ];
  // 경보 목록 생성
  const alerts = [];
  if (bothVerifyAndSpecificAuditActive) {
    // 국고 검증은 검증지침 §6 2호(중앙관서의 장 승인), 지방보조금 검증은 지방보조금 관리기준 §22① 2호(지방자치단체의 장 승인)
    const natBasisText = "기획예산처 「보조사업 정산보고서 검증지침」 제6조제2호(시행 2024-10-22)에 따라 정산보고서 검증기관은 검증 수행 기간 중 동일 보조(간접보조)사업자에 대한 「보조사업자 회계감사 세부기준」상 특정사업자 회계감사를 동시에 수행할 수 없습니다(중앙관서의 장의 사전 승인을 받은 경우만 예외).";
    const locBasisText = "행정안전부 「지방보조금 관리기준」 제22조제1항제2호(시행 2026-08-18)에 따라 지방보조금 정산보고서 검증 감사인은 검증업무 수행 기간 중 같은 지방보조사업자에 대한 외부회계감사를 수행할 수 없습니다(지방보조사업자가 해당 지방자치단체의 장의 승인을 받은 경우만 예외).";
    // 검증지침 §6 2호는 「보조사업자 회계감사 세부기준」상 회계감사(국고 특정사업자 감사)만 가리킨다. 국고 검증과 함께 있는 감사가
    // 지방보조금법 §18 감사뿐이면 2호·5호(이해상충 업무) 해당 여부가 문언으로 확정되지 않으므로 금지로 단정하지 않고 확인 대상으로 적는다
    const natLocalAuditCheckText = "기획예산처 「보조사업 정산보고서 검증지침」 제6조(시행 2024-10-22)는 국고 정산보고서 검증기관이 검증 수행 기간 중 같은 보조(간접보조)사업자에 대하여 「보조사업자 회계감사 세부기준」에서 규정하고 있는 회계감사(제2호)와 그 밖에 검증업무와 이해상충의 소지가 있는 업무(제5호)를 수행할 수 없게 합니다(중앙관서의 장의 승인을 받은 경우만 예외). 지방보조금법 제18조에 따른 특정지방보조사업자 회계감사가 여기에 해당하는지는 문언만으로 확정되지 않으므로, 국고 정산검증과 이 감사를 같은 감사인에게 맡기려면 교부 부처에 먼저 확인하세요.";
    const splitText = "따라서 원칙적으로 '정산검증 감사인'과 '특정사업자 회계감사인'을 서로 다른 회계법인·감사반으로 분리 선임해야 합니다.";
    let concurrentLevel = "danger";
    let concurrentTag = "동시수임 금지 원칙";
    let concurrentTitle = "동일 감사인의 정산보고서 검증(1억↑) + 특정사업자 회계감사(10억↑) 동시수임 제한 (검증지침 제6조제2호)";
    let concurrentBody = `${natBasisText} ${splitText}`;
    if (locVerifyRequired && !natVerifyRequired) {
      concurrentTitle = "동일 감사인의 지방보조금 정산검증(3억↑) + 특정사업자 회계감사(10억↑) 동시수임 제한 (지방보조금 관리기준 제22조제1항)";
      concurrentBody = `${locBasisText} ${splitText}`;
    } else if (locVerifyRequired && natVerifyRequired && natAuditActive) {
      concurrentTitle = "동일 감사인의 정산보고서 검증(국고 1억↑·지방 3억↑) + 특정사업자 회계감사(10억↑) 동시수임 제한 (검증지침 제6조제2호 · 지방보조금 관리기준 제22조제1항)";
      concurrentBody = `${natBasisText} ${locBasisText} ${splitText}`;
    } else if (locVerifyRequired && natVerifyRequired) {
      // 국고·지방 검증 + 지방 감사만: 지방 검증 쪽 제한(관리기준 §22①2호)은 그대로, 국고 검증 쪽은 확인 대상
      concurrentTitle = "동일 감사인의 정산보고서 검증(국고 1억↑·지방 3억↑) + 특정지방보조사업자 회계감사(10억↑) 동시수임 제한 (지방보조금 관리기준 제22조제1항 · 국고 검증은 교부 부처 확인)";
      concurrentBody = `${locBasisText} ${splitText} ${natLocalAuditCheckText}`;
    } else if (!natAuditActive) {
      // 국고 검증 + 지방 감사만
      concurrentLevel = "warn";
      concurrentTag = "동시수임 제한 확인";
      concurrentTitle = "국고 정산보고서 검증(1억↑)과 특정지방보조사업자 회계감사(10억↑)를 같은 감사인에게 맡기려면 교부 부처 확인이 필요합니다 (검증지침 제6조제2호·제5호)";
      concurrentBody = natLocalAuditCheckText;
    }
    alerts.push({
      level: concurrentLevel,
      tag: concurrentTag,
      title: concurrentTitle,
      body: concurrentBody,
    });
  }
  if (localVerifyExternalAuditRestriction) {
    alerts.push({
      level: "danger",
      tag: "지방보조금 동시수임 제한",
      title: "지방보조금 정산검증(3억↑)을 현재 외부감사인에게 맡기려면 지방자치단체의 장 승인이 필요할 수 있습니다 (지방보조금 관리기준 제22조제1항)",
      body: "행정안전부 「지방보조금 관리기준」 제22조제1항제2호(시행 2026-08-18)에 따라 지방보조금 정산보고서 검증 감사인은 검증업무 수행 기간 중 같은 지방보조사업자에 대한 외부회계감사를 수행할 수 없습니다(지방보조사업자가 해당 지방자치단체의 장의 승인을 받은 경우만 예외). 외감법 등 다른 법률에 따른 회계감사를 맡고 있는 현재 감사인에게 지방보조금 정산검증을 함께 의뢰하려면 교부 지자체에 승인 필요 여부를 먼저 확인하세요.",
    });
  }
  if (publicCorpVerifyNote) {
    alerts.push({
      level: "warn",
      tag: "공공기관 검증 특례",
      title: "공기업·준정부기관·지방공기업은 정산검증 기준 금액과 갈음 서류가 민간과 다를 수 있습니다",
      body: "공기업·준정부기관 등은 1억 원 대신 기획예산처장관이 정하여 고시하는 금액이 검증 기준이 될 수 있고(보조금법 시행령 제12조의2제2항 단서), 공기업 등 공공기관과 지방공기업은 해당 법령에 따른 결산서 또는 회계감사 보고서로 정산보고서 검증을 갈음할 수 있습니다(국고보조금 통합관리지침 제28조제1항 단서). 지방 출자·출연기관은 갈음 규정에 적혀 있지 않아 1억 원 기준이 그대로 적용될 수 있습니다. 이 진단은 1억 원 기준으로 판정했으므로 교부 부처에 적용 기준을 확인하세요.",
    });
  }
  if (natVerifyCombinedCheck || natAuditCombinedCheck) {
    const combinedParts = [
      "간접보조금은 국가 외의 자가 국고보조금을 재원의 전부 또는 일부로 하여 다시 교부하는 급부금이므로(보조금법 제2조제4호), 지방자치단체가 국비에 지방비를 더해 교부한 사업이라면 그 합계가 기준 금액이 될 수 있습니다.",
    ];
    if (natVerifyCombinedCheck) {
      combinedParts.push(`이 사업의 국비와 지방비 합계(${formatKrw(effectiveNationalProject + effectiveLocalProject)})는 1억 원 이상이어서 정산보고서 검증 대상이 될 수 있습니다(보조금법 시행령 제12조의2제2항).`);
    }
    if (natAuditCombinedCheck) {
      combinedParts.push(`같은 회계연도 기관 합산 국비와 지방비 합계(${formatKrw(nationalOrgTotal + localOrgTotal)})는 10억 원 이상이어서 특정사업자 회계감사 대상이 될 수 있습니다(보조금법 제27조의2제1항).`);
    }
    if ((natVerifyCombinedCheck && locVerifyRaw) || (natAuditCombinedCheck && locAuditRaw)) {
      combinedParts.push("지방보조금 기준의 검증·감사 의무가 이미 있어도 국고보조금 기준의 의무는 근거 법이 달라 따로 판단합니다.");
    }
    combinedParts.push("이 진단은 국고 칸 금액만으로 판정했고 합산 여부를 명시한 유권해석은 확인하지 못했으므로, 교부기관에 기준 금액을 확인하세요.");
    alerts.push({
      level: "warn",
      tag: "국비·지방비 합산 기준",
      title: "지자체를 거쳐 국비와 지방비를 함께 받은 사업은 합계액으로 검증·감사 기준을 판정할 수 있습니다",
      body: combinedParts.join(" "),
    });
  }
  if (sameCpaIndependenceWarning) {
    alerts.push({
      level: "danger",
      tag: "감사인 독립성 경보",
      title: "감사·검증 대상 기관에 대한 기장·재무제표 및 정산서 작성·회계자문·분개 대행 엄격 금지",
      body: "외부감사법 제6조제6항, 공인회계사법 제21조제2항, 「보조사업 정산보고서 검증지침」 제6조제1·3·4호 및 「보조사업자 회계감사 세부기준」 제12조제3항에 따라 감사인·검증기관은 피감사·피검증 기관의 회계기록·재무제표·정산보고서 대리 작성, 회계처리 자문 및 분개 대행, 내부감사 대행, 재무정보체제 구축·운영을 수행할 수 없습니다. 또한 서울시 등 일부 지자체 지방보조금(3억↑)은 감사인 풀 배정제가 적용될 수 있으므로 교부조건을 먼저 확인하세요.",
    });
  }
  if (dualVerifyAndAudit) {
    alerts.push({
      level: "warn",
      tag: "이중 의무 및 갈음 주석",
      title: "타법 회계감사(10억↑ 갈음) 시 보조사업 필수 주석 2종 기재 및 사업별 정산검증(1억·3억↑) 별도 이행 필수",
      body: "외감법 등 타법 회계감사보고서로 특정사업자 회계감사를 갈음할 때에는 보조사업 감사의견과 함께 「보조사업자 회계감사 세부기준」 제3조제3항·제4조에 따른 필수 주석(①보조사업별 세부내용·증감내역 ②보조사업별 유·무형자산 내역)을 반드시 포함해야 합니다. 또한 재무제표 회계감사를 받아도 단위 사업별 정산보고서 검증(보조금법 §27②·지방보조금법 §17②)은 면제되지 않습니다.",
    });
  }
  if ((natAuditActive || locAuditActive) && isConsortium === "consortium" && consortiumRole === "lead") {
    alerts.push({
      level: "warn",
      tag: "재교부 특정사업자 특례",
      title: "대부분 재교부 후 직접 집행액이 5억 원 미만인 경우 중앙관서장 회계감사 제외 협의 가능",
      body: "보조금법 제27조의2제3항 및 「보조사업자 회계감사 세부기준」 제3조제2항제2호에 따라 교부받은 보조금의 대부분을 하위 간접보조사업자에게 재교부하여 주관기관이 직접 집행하는 금액이 5억 원 미만인 경우, 중앙관서의 장(기획예산처 협의)이 회계감사 대상에서 제외할 수 있으므로 교부 부처에 사전 확인하시기 바랍니다.",
    });
  }
  if (subPartnerNationalRemainder >= THRESHOLDS.NATIONAL_VERIFY_WON || subPartnerLocalRemainder >= THRESHOLDS.LOCAL_VERIFY_WON) {
    alerts.push({
      level: "warn",
      tag: "컨소시엄 하위 감독",
      title: "참여(간접보조)기관 배정분이 법정 정산검증 기준 이상입니다",
      body: `하위 간접보조사업자 배정 보조금(국고 잔여 ${formatKrw(subPartnerNationalRemainder)} · 지방 잔여 ${formatKrw(subPartnerLocalRemainder)})이 단위 기관별로 국고 1억 원(또는 지방 3억 원) 이상이면 해당 간접보조사업자도 감사인 정산검증 의무가 발생합니다(보조금법 §27②·지방보조금법 §17②).`,
    });
  }
  if (orgVatStatus === "exempt_unique_public" && p01_taxableVatIncludedSpend > 0) {
    alerts.push({
      level: "warn",
      tag: "비영리 과세유형 주의",
      title: "노동조합·협회·사단법인 명칭만으로 고유번호(부가세 인정)로 단정하지 마세요",
      body: "비영리 명칭을 쓰는 노동조합 연맹·지부나 업종 협회 중에도 수익사업 개시로 국세청에 '부가가치세 일반과세자'로 등록된 곳이 실제로 존재합니다. 반드시 사업자등록번호 과세유형 조회로 고유번호/면세 여부를 확인한 뒤 부가세 포함 집행을 인정받아야 합니다.",
    });
  }
  if (hardDisallowedTotal > 0) {
    alerts.push({
      level: "danger",
      tag: "정산 마감 전 조치",
      title: `불인정 예상 위험액 ${formatKrw(hardDisallowedTotal)}은 실적보고 제출 전 집행취소 또는 '사업비 외 자부담' 전환이 필요합니다`,
      body: "단가 한도 초과분이나 공제 가능 매입세액은 협약 예산 안의 '사업 내 자부담'으로 메울 수 없으며, 사업비 총액 바깥의 자체 자금(사업비 외 자부담)으로 분리 정산해야 환수·제재부가금을 예방할 수 있습니다.",
    });
  }
  if (clawbackCappedAtPrincipal || hardDisallowedBig > costDenom) {
    alerts.push({
      level: "warn",
      tag: "원금 환수 상한 적용",
      title: `입력된 불인정 위험 집행액이 사업비를 초과하여 보조금 원금 환수 추정액은 실제 교부 보조금(${formatKrw(Number(subsidyNumer))})을 상한으로 적용했습니다`,
      body: "정산 불인정에 따른 보조금 원금 반환액은 실제 교부받은 보조금 총액을 넘지 않으나, 허위·부정수급 또는 교부목적 외 사용으로 판정될 경우 원금 반환과 별도로 보조금법 제33조의2(지방보조금법 제35조)에 따라 최대 5배의 제재부가금과 이자가 추가 징수될 수 있습니다.",
    });
  }
  if (safeHarborProtectedTotal > 0) {
    alerts.push({
      level: "ok",
      tag: "오탐 방어 세이프가드",
      title: `실무 정산 기준상 정상 인정 대상 ${formatKrw(safeHarborProtectedTotal)}을 불인정 오탐에서 제외했습니다`,
      body: "세금계산서 미발급 간이과세자 부가세, 전용카드·원천세 본인명의 정산행, 세목 예산 내 적정 단가 강사 원천세 별도집행, 국고↔자부담 재원 배분 차이, 세목 총액 확인 시 예산서 산출내역 공란·미기재, e나라도움 시스템 확인 가능 건의 종이 이체확인증·카드전표·원천세영수증 미첨부는 불인정·보완 사유가 아닙니다.",
    });
  }

  // 법정 의무 판정 대조표
  const mandateRows = [
    {
      cells: [
        "단위 사업 국고보조금 정산검증",
        formatKrw(effectiveNationalProject),
        "사업별 국고(간접) 1억 원 이상",
        isLocalGov
          ? "법정 제외(지자체)"
          : natVerifyRequired
            ? (publicCorpVerifyNote ? "검증 의무 대상(공공기관은 고시 금액·결산서 갈음 확인)" : "검증 의무 대상")
            : (natVerifyCombinedCheck
              ? "국고만으로는 기준 미만 · 국비+지방비 합산 시 1억↑(교부기관 확인)"
              : (BigInt(effectiveNationalProject) * 100n >= BigInt(THRESHOLDS.NATIONAL_VERIFY_WON) * THRESHOLDS.APPROACHING_RATIO_NUM ? "기준 근접(85%↑)" : "해당 없음"))
              + (publicCorpVerifyNote ? " (공공기관 고시 금액 확인)" : ""),
        "보조금법 §27② · 영 §12조의2② (완료 후 2개월 내 제출)",
      ],
      rowClass: natVerifyRequired ? "row-warn" : natVerifyCombinedCheck ? "row-sub" : "",
    },
    {
      cells: [
        "단위 사업 지방보조금 정산검증",
        formatKrw(effectiveLocalProject),
        "사업별 지방보조금 3억 원 이상",
        isLocalGov
          ? "법정 제외(지자체)"
          : locDupExempted
            ? "중복 면제(국고 검증 완료)"
            : locDupPlannedConditional
              ? "조건부 면제(국고 검증 완료 시)"
              : locVerifyRequired
                ? "검증 의무 대상"
                : "해당 없음",
        "지방보조금법 §17② · 영 §10",
      ],
      rowClass: locVerifyRequired ? "row-warn" : "",
    },
    {
      cells: [
        "특정사업자 회계감사 (국고 합산)",
        formatKrw(nationalOrgTotal),
        "같은 회계연도 기관 합산 10억 원 이상",
        isLocalGov
          ? "법정 제외(지자체)"
          : natAuditActive
            ? "회계감사 의무 대상"
            : natAuditExempt2Yr
              ? "생략 가능(2년 계속+직전 제출)"
              : natAuditSubOtherLaw
                ? "타법 감사보고서 갈음 가능(보조사업 의견 필수)"
                : natAuditCombinedCheck
                  ? "국고만으로는 기준 미만 · 국비+지방비 합산 시 10억↑(교부기관 확인)"
                  : "해당 없음",
        "보조금법 §27조의2 · 영 §12조의3 (교부통지 3개월 내 선임 · 종료 4개월 내 제출)",
      ],
      rowClass: natAuditActive ? "row-warn" : natAuditCombinedCheck ? "row-sub" : "",
    },
    {
      cells: [
        "특정지방보조사업자 회계감사 (지방 합산)",
        formatKrw(localOrgTotal),
        "같은 회계연도 기관 합산 10억 원 이상",
        isLocalGov
          ? "법정 제외(지자체)"
          : locAuditActive
            ? "회계감사 의무 대상"
            : locAuditExempt2Yr
              ? "생략 가능(2년 계속+직전 제출)"
              : locAuditSubOtherLaw
                ? "타법 감사보고서 갈음 가능(보조사업 의견 필수)"
                : "해당 없음",
        "지방보조금법 §18 · 영 §11 (교부통지 3개월 내 선정 · 종료 4개월 내 제출)",
      ],
      rowClass: locAuditActive ? "row-warn" : "",
    },
  ];

  // 업무 범위 확인 표 (내부 단가 비노출, 법정 의무 판정 결과와 정합화)
  const verifyScopeText = isLocalGov
    ? "지방자치단체 직접 수행 제외"
    : (natVerifyRequired || locVerifyRequired
      ? "법정 검증 대상 (과업 범위별 개별 협의)"
      : (natVerifyCombinedCheck ? "국비+지방비 합산 기준 확인 필요 (개별 협의)" : "법정 기준 미만 (임의검증 개별 협의)"));
  const auditScopeText = isLocalGov
    ? "지방자치단체 직접 수행 제외"
    : (natAuditActive || locAuditActive
      ? "특정사업자 감사 대상 (과업 범위별 개별 협의)"
      : (natAuditSubOtherLaw || locAuditSubOtherLaw
        ? "타법 외부감사 갈음 (필수 주석 2종 협의)"
        : (natAuditExempt2Yr || locAuditExempt2Yr
          ? "특정사업자 · 해당 연도 감사보고서 생략 가능"
          : (natAuditCombinedCheck ? "국비+지방비 합산 기준 확인 필요" : "해당 없음"))));
  const feeRows = [
    {
      cells: [
        feeMode === "agency_multi_site" ? "전담·주관기관 다수 사업장 일괄 정산검증" : "단일 보조사업자 정산검증·회계감사",
        feeMode === "agency_multi_site" ? `${siteCount.toLocaleString("ko-KR")}곳` : "단일 기관",
        verifyScopeText,
        auditScopeText,
      ],
      rowClass: "row-sub",
    },
  ];

  // 15개 항목 진단 상세 표
  const pointRows = points.map((pt) => {
    const statusLabel = pt.status === "disallow"
      ? "불인정·반납 위험"
      : pt.status === "conditional"
        ? "보완·소명 확인"
        : pt.status === "safeharbor"
          ? "예외 요건 확인"
          : "이상 없음";
    const impactWon = pt.hardDisallowedWon + (pt.interestReturnWon || 0);
    return {
      cells: [
        { text: `[${pt.code}] ${pt.title}`, note: pt.note },
        formatKrw(pt.inputWon),
        statusLabel,
        formatKrw(impactWon),
        formatKrw(pt.conditionalWon),
        formatKrw(pt.safeHarborWon),
      ],
      rowClass: pt.status === "disallow" ? "row-warn" : pt.status === "conditional" ? "row-sub" : "",
    };
  });
  pointRows.push({
    cells: [
      "15개 정산 리스크 진단 합계 (불인정 예상 + 미반납이자 / 보완소명 / 오탐방어)",
      "-",
      hasDisallowanceRisk ? "사전 정정 필수" : hasConditionalRisk ? "증빙 보완 확인" : "적정",
      formatKrw(hardDisallowedTotal + unreturnedInterestTotal),
      formatKrw(conditionalReviewTotal),
      formatKrw(safeHarborProtectedTotal),
    ],
    rowClass: "row-total",
  });

  const mandateSubParts = [...activeMandates, ...specificStatusNotes, ...combinedCheckNotes];
  const kpis = [
    {
      label: "법정 검증·회계감사 판정",
      tag: isLocalGov
        ? "지자체 제외"
        : activeMandates.length > 0
          ? `${activeMandates.length}건 해당`
          : specificStatusNotes.length > 0
            ? "특정사업자 해당"
            : combinedCheckNotes.length > 0 ? "확인 필요" : "0건 해당",
      value: activeMandates.length > 0
        ? `${activeMandates.length}개 법정 의무`
        : specificStatusNotes.length > 0
          ? (hasSubstituteReport ? "갈음 보고서 제출" : "감사보고서 생략 가능")
          : combinedCheckNotes.length > 0 ? "합산 기준 확인" : "법정 의무 없음",
      sub: isLocalGov
        ? `실적보고서는 ${localGovReportDeadline} 내 제출 필수`
        : mandateSubParts.length > 0
          ? mandateSubParts.join(" · ")
          : "실적보고서(2개월 내) 및 잔액·이자 반납은 동일 적용",
      tone: mandateSubParts.length > 0 ? "highlight" : "optimal",
    },
    {
      label: "불인정 예상 + 미반납이자 (환수 추정)",
      tag: hasDisallowanceRisk ? "집행취소·제외 대상" : "0원",
      value: formatKrw(hardDisallowedTotal + unreturnedInterestTotal),
      sub: `보조금 지분(${formatPct(subsidyRatio, 1)}) 비례 환수·이자반납 추정 ${formatKrw(totalDirectReturnAndClawback)} · 보완소명 ${formatKrw(conditionalReviewTotal)}`,
      tone: hasDisallowanceRisk ? "warn" : "optimal",
    },
    {
      label: "검토 범위",
      tag: "정산보고서",
      value: feeMode === "agency_multi_site" ? siteCount.toLocaleString("ko-KR")+"곳" : "단일 기관",
      sub: "사업별 지침과 교부조건을 먼저 확인하세요.",
      tone: "highlight",
    },
  ];

  const statutes = [
    "보조금 관리에 관한 법률 제27조제2항 · 시행령 제12조·제12조의2제2항 (사업별 국고·간접보조금 1억 원 이상 정산보고서 검증[공기업·준정부기관 등은 기획예산처장관이 고시로 달리 정하면 그 금액, 공공기관·지방공기업은 통합관리지침 제28조제1항 단서에 따라 결산서·회계감사 보고서 갈음 가능], 사유 발생일 2개월·지자체 3개월 내 제출, 지연 시 차기 보조금 10·20·50% 이내 삭감)",
    "보조금 관리에 관한 법률 제27조의2 · 시행령 제12조의3 · 보조사업자 회계감사 세부기준 제3조·제4조·제6조·제8조·제12조·제14조 (연 합산 10억 원 이상 특정사업자 회계감사: 교부통지 3개월 내 선임·계약 후 1개월 내 보고·사업연도 종료 3개월 내 재무제표 감사인 제출·4개월 내 중앙관서 제출)",
    "보조사업 정산보고서 검증지침 제6조제1~4호 (시행 2024-10-22: 중앙관서장 승인 없는 한 동일 검증기관의 특정사업자 회계감사 동시수임 금지, 회계기록·재무제표 작성·내부감사 대행·재무정보체제 구축 금지) · 지방보조금 관리기준 제22조제1항 (시행 2026-08-18: 지방자치단체의 장 승인 없는 한 지방보조금 검증 감사인의 외부회계감사 등 금지)",
    "지방자치단체 보조금 관리에 관한 법률 제17조·제18조 · 시행령 제9조·제10조·제11조 (사업별 지방보조금 3억 원 이상 정산검증[국고 검증 기완료분 중복 제외], 연 합산 10억 원 이상 특정지방보조사업자 회계감사, 지방보조금 실적보고서는 사유 발생일 2개월 내 제출 — 지방자치단체도 같음)",
    "국고보조금 통합관리지침 제21조 (민간보조사업자 추정가격 2,000만 원 초과 물품·용역 조달청·지자체 위탁 또는 나라장터 계약 및 분할계약 금지) · 지방보조금 관리기준 제8조제4항·제14조 (지방보조금만 받은 사업은 교부조건에 붙은 지방계약법령 절차)",
    "보조금 관리에 관한 법률 제31조·제33조의2 · 외부감사법 제2조제7호·제6조제6항 · 공인회계사법 제21조제2항 (집행잔액·발생이자 반납, 최대 5배 제재부가금 및 감사인 독립성)",
  ];

  const cautions = [
    "본 진단의 15개 불인정·오탐 방어 기준은 국고보조금 통합관리지침과 e나라도움 일반 실무 기준을 반영한 사전 점검용이며, 개별 부처·전담기관·지자체의 세부 집행지침 및 협약 특약이 우선합니다.",
    "지방보조금(3억 원 이상)의 경우 서울특별시 등 일부 지자체는 조례·내부 방침에 따라 감사인 풀(Pool) 배정제를 운영하여 보조사업자의 임의 외부 선임이 제한될 수 있으므로 교부기관 담당자에게 선임 방식을 먼저 확인하시기 바랍니다.",
    "보조금 환수 추정액은 불인정액에 보조금 비율을 곱한 값입니다. 보조금시스템(e나라도움) 사업은 재원별 사용금액 잔액을 기준으로 반납하므로(국고보조금 통합관리지침 제26조제3항) 실제 반납액은 추정과 다를 수 있고, 불인정 건이 국고 재원으로 집행됐으면 그 전액이 반납 대상이 될 수 있습니다.",
  ];

  return {
    valid: true,
    schemaVersion: SCHEMA_VERSION,
    asOfDate: AS_OF_DATE,
    basisLabel: BASIS_LABEL,
    inputs: {
      recipientType,
      orgVatStatus,
      isConsortium,
      consortiumRole,
      leadIncludesIndirectInReport,
      nationalProject,
      localProject,
      selfBurdenProject,
      totalProjectCost,
      effectiveNationalProject,
      effectiveLocalProject,
      effectiveSelfBurden,
      effectiveTotalProjectCost,
      nationalOrgTotal,
      localOrgTotal,
      feeMode,
      siteCount,
    },
    mandates: {
      isLocalGov,
      natVerifyRequired,
      locVerifyRaw,
      locDupExempted,
      locDupPlannedConditional,
      locVerifyRequired,
      natAuditRaw,
      locAuditRaw,
      natAuditExempt2Yr,
      locAuditExempt2Yr,
      natAuditSubOtherLaw,
      locAuditSubOtherLaw,
      natAuditActive,
      locAuditActive,
      dualVerifyAndAudit,
      sameCpaIndependenceWarning,
      localVerifyExternalAuditRestriction,
      publicCorpVerifyNote,
      natVerifyCombinedCheck,
      natAuditCombinedCheck,
      activeMandates,
      specificStatusNotes,
    },
    feeEstimate,
    riskSummary: {
      hardDisallowedTotal,
      unreturnedInterestTotal,
      hardPlusInterestTotal: hardDisallowedTotal + unreturnedInterestTotal,
      conditionalReviewTotal,
      safeHarborProtectedTotal,
      subsidyRatio,
      subsidyClawbackFromDisallowed,
      totalDirectReturnAndClawback,
    },
    points,
    statutes,
    cautions,
    view: {
      badge,
      headline,
      summary: summaryParts.join(" "),
      kpis,
      tables: [
        {
          id: "mandate-table",
          title: "1. 국고·지방보조금 정산검증 및 특정사업자 회계감사 의무 판정표",
          headers: [
            { label: "법정 의무 항목" },
            { label: "판정 기준 금액", num: true },
            { label: "법령상 기준값" },
            { label: "판정 결과" },
            { label: "근거 법령 및 기한" },
          ],
          rows: mandateRows,
        },
        {
          id: "fee-table",
          title: "2. 정산보고서 검증 · 특정사업자 회계감사 업무 범위 확인",
          headers: [
            { label: "검토 구분" },
            { label: "대상 범위" },
            { label: "정산검증 협의" },
            { label: "회계감사 협의" },
          ],
          rows: feeRows,
        },
        {
          id: "risk-15-table",
          title: "3. 15대 정산 불인정 리스크 역산 및 오탐 방어(세이프가드) 정밀 진단표",
          headers: [
            { label: "진단 항목 및 실무 판정 근거" },
            { label: "검토 대상액", num: true },
            { label: "진단 구분" },
            { label: "불인정·반납액", num: true },
            { label: "보완·소명 확인액", num: true },
            { label: "정상인정(오탐방어)", num: true },
          ],
          rows: pointRows,
        },
      ],
      alerts,
    },
  };
}

export function formatSummaryText(result) {
  if (!result || !result.valid) return "";
  const lines = [
    `[재무해결사 보조금 정산 리스크 & 검증·감사 의무 진단 요약]`,
    `- 기준: ${result.basisLabel}`,
    `- 종합 판정: ${result.view.headline}`,
    `- 판정 기준 사업비: ${formatKrw(result.inputs.effectiveTotalProjectCost)} (국고 ${formatKrw(result.inputs.effectiveNationalProject)} / 지방비 ${formatKrw(result.inputs.effectiveLocalProject)} / 자부담 ${formatKrw(result.inputs.effectiveSelfBurden)})`,
    `- 불인정 예상 위험액: ${formatKrw(result.riskSummary.hardDisallowedTotal)} (미반납 발생이자 ${formatKrw(result.riskSummary.unreturnedInterestTotal)} 별도)`,
    `- 보조금 지분 환수·이자반납 추정액: ${formatKrw(result.riskSummary.totalDirectReturnAndClawback)}`,
    `- 보완·소명 확인 대상액: ${formatKrw(result.riskSummary.conditionalReviewTotal)}`,
    `- 오탐 방어 정상 인정액: ${formatKrw(result.riskSummary.safeHarborProtectedTotal)}`,
    `※ 본 결과는 사전 참고용이며 최종 정산 판정 및 감사·검증 보수는 교부조건과 원문 증빙 검토를 통해 확정됩니다.`,
  ];
  return lines.join("\n");
}
