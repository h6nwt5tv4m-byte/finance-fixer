import * as E from "./engine.js?v=20261226a";

const UI_SCHEMA_VERSION = "20261222a";
const VERSION_MESSAGE = "새 판본이 배포되어 화면과 계산 엔진의 판본이 일치하지 않습니다. 페이지를 새로고침한 뒤 다시 실행해 주세요.";

const FIELD_UI = {
  recipientType: { full: true, hint: "지방자치단체가 직접 수행하는 사업은 외부 검증·감사에서 제외되나, 민간 간접보조사업자에게 재교부한 사업은 하위 기관 기준으로 판정합니다. 공기업·준정부기관 등은 검증 기준 금액이 고시로 달리 정해질 수 있고, 공공기관·지방공기업은 결산서 등으로 검증을 갈음할 수 있어 교부 부처 확인이 필요합니다." },
  orgVatStatus: { full: true, hint: "노동조합·협회·사단법인이라도 수익사업 개시로 '부가가치세 일반과세자'인 경우 과세사업자를 선택해야 공제 가능 부가세가 정확히 역산됩니다. 과세사업자라도 보조사업이 면세·비과세(고유목적)사업이면 매입세액이 공제되지 않으므로 실제 공제·환급 여부로 판단하세요." },
  isConsortium: { full: true, hint: "컨소시엄·재교부 사업은 전체 사업비와 우리 기관 배정액을 분리하여 판정합니다." },
  consortiumRole: { hint: "주관 보조사업자와 참여 간접보조사업자 각각의 법정 의무를 점검합니다." },
  leadIncludesIndirectInReport: { hint: "주관기관이 하위 간접보조사업 내역을 포함해 일괄 검증을 받는지 선택하세요." },
  nationalProject: { unit: "원", placeholder: "예: 200,000,000", hint: "단위 사업 전체 국고(간접)보조금 교부액 (없으면 0). 지자체를 거쳐 국비+지방비를 함께 받은 사업은 합계액이 1억 원 기준일 수 있어 교부기관 확인 필요" },
  localProject: { unit: "원", placeholder: "예: 0", hint: "단위 사업 전체 지방보조금 교부액 (국비 매칭 지방비 포함, 없으면 0)" },
  selfBurdenProject: { unit: "원", placeholder: "예: 50,000,000", hint: "단위 사업 전체 자기부담금 (없으면 0)" },
  myNationalShare: { unit: "원", placeholder: "예: 150,000,000", hint: "컨소시엄 중 우리 기관 배정 국고보조금" },
  myLocalShare: { unit: "원", placeholder: "예: 0", hint: "컨소시엄 중 우리 기관 배정 지방보조금" },
  mySelfBurdenShare: { unit: "원", placeholder: "예: 30,000,000", hint: "컨소시엄 중 우리 기관 배정 자기부담금" },
  nationalOrgTotal: { unit: "원", placeholder: "예: 200,000,000", hint: "같은 회계연도 우리 기관의 모든 국고보조사업 교부 총액 (연 10억↑ 특정사업자 회계감사 기준)" },
  localOrgTotal: { unit: "원", placeholder: "예: 0", hint: "같은 회계연도 우리 기관의 모든 지방보조사업 교부 총액 (연 10억↑ 특정지방보조사업자 회계감사 기준)" },
  nationalVerificationCoverage: { full: true, hint: "지방보조금법 §17② 단서: 해당 지방보조사업 내용이 포함된 국고보조사업 정산보고서 검증을 '이미 받은 경우'에만 중복 검증이 제외됩니다." },
  prior2YrNationalAuditSubmitted: { hint: "보조금법 §27조의2① 단서: 2년 이상 계속 교부 + 직전 연도 감사보고서 제출 시 당해 생략 가능" },
  prior2YrLocalAuditSubmitted: { hint: "지방보조금법 §18① 단서: 2년 이상 계속 교부 + 직전 연도 감사보고서 제출 시 당해 생략 가능" },
  existingAuditStatus: { full: true, hint: "동일 감사인이 회계감사와 정산검증을 함께 수행할 때 기장·정산서 대리 작성 등 독립성 훼손 업무는 엄격히 금지됩니다(외감법 §6⑥·공인회계사법 §21②). 지방보조금 정산검증은 검증 기간 중 같은 감사인의 외부회계감사가 제한되어 지방자치단체의 장 승인이 필요할 수 있습니다(지방보조금 관리기준 §22①)." },
  feeMode: {full:true, hint:"검토할 사업장의 범위를 고르세요."},
  siteCount: {unit:"곳",placeholder:"예시 12",hint:"검토 대상 수를 적어 주세요."},

  p01_taxableVatIncludedSpend: { unit: "원", placeholder: "예: 33,000,000", hint: "일반과세 거래처 세금계산서·카드 결제분 중 부가세를 빼지 않고 집행한 총액(공급대가 × 1/11 역산). 매입세액을 공제·환급받지 못하는 지출(면세·비과세 사업분, 승용차 임차·기업업무추진비 등)은 빼고 입력" },
  p02_simplifiedTaxpayerSpend: { unit: "원", placeholder: "예: 1,650,000", hint: "결제일 당시 세금계산서 미발급 간이과세자 거래분 — 매입세액공제 불가로 전액 정상 인정(0원 불인정)" },
  p03_unapprovedRelatedVendorSpend: { unit: "원", placeholder: "예: 0", hint: "교부기관 승인 없는 대표·임원·가족 특수관계 업체 수의계약 금액" },
  p03_cardOrWithholdingSelfNameSpend: { unit: "원", placeholder: "예: 4,500,000", hint: "전용카드 자기계좌 결제정산·원천세 예수·급여계좌 경유 수당으로 거래처가 본인 명의인 정상 집행액(오탐 제외)" },
  p04_selfTransferSpend: { unit: "원", placeholder: "예: 0", hint: "전용카드·세금계산서·원천세·수당·공과금이 아닌데 수행기관 본인 계좌로 직접 이체한 금액" },
  p05_noG2bContractSupplySpend: { unit: "원", placeholder: "예: 24,000,000", hint: "민간보조사업자 물품·용역 공급가액 2,000만 원 초과(동일 거래처 분할청구 합산 포함) 나라장터 미경유분. 지방보조금만 받은 사업은 교부조건에 붙은 지방계약법령 절차 기준" },
  p06_lecturerAllowancePaid: { unit: "원", placeholder: "예: 600,000", hint: "단가 한도 점검 대상 외부 강사·자문수당 본 지급액 (없으면 0)" },
  p06_lecturerHours: { unit: "시간", placeholder: "예: 2", hint: "해당 강의·자문 인정 시간 (정수)" },
  p06_lecturerHourlyCap: { unit: "원", placeholder: "예: 300,000", hint: "사업 지침상 시간당 단가 한도 (예: 300,000원)" },
  p06_separateWithholdingSpend: { unit: "원", placeholder: "예: 57,900", hint: "수당과 별도 행으로 집행한 원천세(기타소득 8.8% 등) — 세목 예산 안이면 한도초과 아님" },
  p06_withinSubitemBudget: { hint: "수당 본액이 시간당 단가에 맞고 세목 예산 안이면 별도 원천세 집행분을 초과로 보지 않습니다." },
  p06_internalStaffAllowanceSpend: { unit: "원", placeholder: "예: 0", hint: "수행기관 내부 임직원에게 지급한 강사·회의·발표수당 (전액 불인정)" },
  p07_mealSnackSpendBasis: { unit: "원", placeholder: "예: 300,000", hint: "단가 한도 점검 대상 식대·다과비 (과세사업자의 과세거래는 공급가액 기준)" },
  p07_signedHeadcount: { unit: "명", placeholder: "예: 8", hint: "자필 서명 참석부 확인 인원 (영수증 인원수 갈음 불가 · 서명지 미구비 시 0)" },
  p07_perPersonCap: { unit: "원", placeholder: "예: 30,000", hint: "1인당 한도 (예: 식대 30,000원 / 다과 5,000원)" },
  p07_apply3PersonTolerance: { hint: "실무 정산 기준상 식대·다과는 서명 누락 3명 이내 오차를 소명 없이 인정 가능(숙박은 적용 불가)" },
  p07_cafeBakeryNoItemReceiptSpend: { unit: "원", placeholder: "예: 180,000", hint: "커피전문점·과일가게·떡·빵집 다과 한도 내 결제분 — 가맹점명으로 품목 영수증 갈음 인정" },
  p07_martRegisteredAsMealSpend: { unit: "원", placeholder: "예: 0", hint: "마트·편의점 결제를 식대로 올린 금액 — 식대 불가, 행사 회차·품목영수증 보완 필요" },
  p08_lodgingSupplyBasis: { unit: "원", placeholder: "예: 2,800,000", hint: "숙박비 공급가액 합계 (국고+자부담 전체 기준 · 초과분은 사업비 외 자부담 처리 필수)" },
  p08_verifiedLodgingPersons: { unit: "명", placeholder: "예: 40", hint: "실제 출석·서명 확인 투숙 인원 (숙박은 3명 오차 예외 없음)" },
  p08_lodgingNights: { unit: "박", placeholder: "예: 1", hint: "숙박 박수" },
  p08_lodgingCapPerNight: { unit: "원", placeholder: "예: 60,000", hint: "1인·1박 숙박 한도 (예: 60,000원)" },
  p09_outOfPeriodPerformanceSpend: { unit: "원", placeholder: "예: 0", hint: "협약 시작 전 또는 인정 수행기한 이후에 실제 행사·강의·물품공급이 이루어진 금액" },
  p09_inPeriodPerfLatePaySpend: { unit: "원", placeholder: "예: 1,200,000", hint: "수행·공급일이 협약기간 내임이 증빙으로 확인되나 계좌이체·결제일만 기한 뒤인 금액(인정 대상)" },
  p10_unapprovedSubitemTransferSpend: { unit: "원", placeholder: "예: 400,000", hint: "사전 사업계획 변경승인 없이 세목 예산을 초과 집행한 금액(타 세목 잔액 상계 금지). 비목 간 전용이거나 사업 지침이 세목 단위 승인을 요구하는 경우만 입력(경미한 변경으로 정해진 조정은 제외)" },
  p10_programDetailDiffWithinSubitemSpend: { unit: "원", placeholder: "예: 500,000", hint: "세목 총액 예산 안이지만 세부 프로그램 산출내역과 다르거나 예산서 산출내역이 공란·미기재인 집행액" },
  p10_agencyEnforcesProgramQuota: { hint: "세목 총액만 확인되면 예산서 산출내역 공란·미기재는 재요청 금지('아니오' = 0원 불인정), 프로그램별 몫 별도 강제 시에만 '예'" },
  p11_fundSourceMismatchSpend: { unit: "원", placeholder: "예: 144,000", hint: "계획상 자부담 항목을 국고로 집행(또는 반대)했으나 세목 총액과 증빙이 적정한 금액(구분 차이만으로는 불인정 아님 · 재원별 반납액은 달라질 수 있음)" },
  p12_unapprovedCarRentalSpend: { unit: "원", placeholder: "예: 156,490", hint: "버스 외 승용차(쏘카·렌터카) 임차료 중 전담·교부기관 승인 공문이 아직 없는 금액" },
  p13_generatedInterest: { unit: "원", placeholder: "예: 168,520", hint: "보조금 전용계좌 예치 발생이자 총액" },
  p13_unreturnedInterest: { unit: "원", placeholder: "예: 0", hint: "발생이자 중 정산 반납에서 누락한 금액 (법정 반납 대상)" },
  p13_reportedRevenue: { unit: "원", placeholder: "예: 148,348", hint: "정산보고서 수익금 칸 기재액 (발생이자 이하면 '0원 정정' 요구 없이 통과, 초과 시 수동 확인)" },
  p14_ineligibleAssetOrVoucherSpend: { unit: "원", placeholder: "예: 0", hint: "승인 없는 노트북·태블릿 등 범용성 자산, 상품권 등 교부목적 외 집행액" },
  p15_systemVerifiedNoPaperSpend: { unit: "원", placeholder: "예: 12,000,000", hint: "e나라도움 이체·전용카드·반기납부 수당의 종이 이체확인증·카드전표·원천세영수증 미첨부 및 예산서 산출내역 공란 건(0원 불인정)" },
};

const FORM_SECTIONS = [
  {
    title: "1단계 · 수행기관 유형 · 재원 구성 · 컨소시엄 분담",
    note: "모든 금액은 원 단위 정수 입력 (해당 없으면 0 입력)",
    fields: [
      "recipientType",
      "orgVatStatus",
      "isConsortium",
      "consortiumRole",
      "leadIncludesIndirectInReport",
      "nationalProject",
      "localProject",
      "selfBurdenProject",
      "myNationalShare",
      "myLocalShare",
      "mySelfBurdenShare",
      "nationalOrgTotal",
      "localOrgTotal",
    ],
  },
  {
    title: "2단계 · 중복 검증 면제 · 특정사업자 감사 특례 · 사업장 범위",
    note: "법정 기한 및 감사인 독립성 경보 연동",
    fields: [
      "nationalVerificationCoverage",
      "prior2YrNationalAuditSubmitted",
      "prior2YrLocalAuditSubmitted",
      "existingAuditStatus",
      "feeMode",
      "siteCount",
    ],
  },
  {
    title: "3단계 · 15대 정산 불인정 리스크 역산 & 오탐 방어 정밀 진단",
    note: "부가세·특관·조달·수당·식대·숙박·기간·세목전용·재원구분·승용차·이자·증빙",
    fields: [
      "p01_taxableVatIncludedSpend",
      "p02_simplifiedTaxpayerSpend",
      "p03_unapprovedRelatedVendorSpend",
      "p03_cardOrWithholdingSelfNameSpend",
      "p04_selfTransferSpend",
      "p05_noG2bContractSupplySpend",
      "p06_lecturerAllowancePaid",
      "p06_lecturerHours",
      "p06_lecturerHourlyCap",
      "p06_separateWithholdingSpend",
      "p06_withinSubitemBudget",
      "p06_internalStaffAllowanceSpend",
      "p07_mealSnackSpendBasis",
      "p07_signedHeadcount",
      "p07_perPersonCap",
      "p07_apply3PersonTolerance",
      "p07_cafeBakeryNoItemReceiptSpend",
      "p07_martRegisteredAsMealSpend",
      "p08_lodgingSupplyBasis",
      "p08_verifiedLodgingPersons",
      "p08_lodgingNights",
      "p08_lodgingCapPerNight",
      "p09_outOfPeriodPerformanceSpend",
      "p09_inPeriodPerfLatePaySpend",
      "p10_unapprovedSubitemTransferSpend",
      "p10_programDetailDiffWithinSubitemSpend",
      "p10_agencyEnforcesProgramQuota",
      "p11_fundSourceMismatchSpend",
      "p12_unapprovedCarRentalSpend",
      "p13_generatedInterest",
      "p13_unreturnedInterest",
      "p13_reportedRevenue",
      "p14_ineligibleAssetOrVoucherSpend",
      "p15_systemVerifiedNoPaperSpend",
    ],
  },
];

const SPEC_MAP = Object.fromEntries(E.FIELD_SPECS.map((s) => [s.name, s]));

const RISK_ZERO_DEFAULTS = {
  p01_taxableVatIncludedSpend: 0,
  p02_simplifiedTaxpayerSpend: 0,
  p03_unapprovedRelatedVendorSpend: 0,
  p03_cardOrWithholdingSelfNameSpend: 0,
  p04_selfTransferSpend: 0,
  p05_noG2bContractSupplySpend: 0,
  p06_lecturerAllowancePaid: 0,
  p06_lecturerHours: 0,
  p06_lecturerHourlyCap: 300_000,
  p06_separateWithholdingSpend: 0,
  p06_withinSubitemBudget: true,
  p06_internalStaffAllowanceSpend: 0,
  p07_mealSnackSpendBasis: 0,
  p07_signedHeadcount: 0,
  p07_perPersonCap: 30_000,
  p07_apply3PersonTolerance: true,
  p07_cafeBakeryNoItemReceiptSpend: 0,
  p07_martRegisteredAsMealSpend: 0,
  p08_lodgingSupplyBasis: 0,
  p08_verifiedLodgingPersons: 0,
  p08_lodgingNights: 0,
  p08_lodgingCapPerNight: 60_000,
  p09_outOfPeriodPerformanceSpend: 0,
  p09_inPeriodPerfLatePaySpend: 0,
  p10_unapprovedSubitemTransferSpend: 0,
  p10_programDetailDiffWithinSubitemSpend: 0,
  p10_agencyEnforcesProgramQuota: false,
  p11_fundSourceMismatchSpend: 0,
  p12_unapprovedCarRentalSpend: 0,
  p13_generatedInterest: 0,
  p13_unreturnedInterest: 0,
  p13_reportedRevenue: 0,
  p14_ineligibleAssetOrVoucherSpend: 0,
  p15_systemVerifiedNoPaperSpend: 0,
};

const state = {
  values: {},
  lastResult: null,
  resultSeq: 0,
};

const $ = (id) => document.getElementById(id);
const htmlVersion = document.documentElement?.dataset?.schemaVersion || null;
const resultTemplate = $("result-template");
const templateVersion = resultTemplate?.dataset?.schemaVersion || null;
const VERSION_OK =
  E.SCHEMA_VERSION === UI_SCHEMA_VERSION &&
  htmlVersion === UI_SCHEMA_VERSION &&
  templateVersion === UI_SCHEMA_VERSION &&
  Boolean(resultTemplate);

const els = {
  presetList: $("preset-list"),
  form: $("sim-form"),
  formFields: $("form-fields"),
  formError: $("form-error"),
  btnEvaluate: $("btn-evaluate"),
  btnZeroRisks: $("btn-zero-risks"),
  btnReset: $("btn-reset"),
  resultSection: $("result-section"),
  resBadge: null,
  resMeta: null,
  resHeadline: null,
  resSummary: null,
  btnCopy: null,
  btnPrint: null,
  copyFeedback: null,
  resKpis: null,
  resTables: null,
  resAlerts: null,
  resStatutes: null,
  resCautions: null,
};

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = String(v);
    else if (k === "dataset") {
      for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = String(dv);
    } else node.setAttribute(k, String(v));
  }
  for (const ch of children) {
    if (ch !== null && ch !== undefined) {
      node.append(typeof ch === "string" ? document.createTextNode(ch) : ch);
    }
  }
  return node;
}

function hydrateResultTemplate() {
  if (!els.resultSection || !resultTemplate) return false;
  els.resultSection.replaceChildren(resultTemplate.content.cloneNode(true));
  els.resBadge = $("res-badge");
  els.resMeta = $("res-meta");
  els.resHeadline = $("res-headline");
  els.resSummary = $("res-summary");
  els.btnCopy = $("btn-copy");
  els.btnPrint = $("btn-print");
  els.copyFeedback = $("copy-feedback");
  els.resKpis = $("res-kpis");
  els.resTables = $("res-tables");
  els.resAlerts = $("res-alerts");
  els.resStatutes = $("res-statutes");
  els.resCautions = $("res-cautions");
  return Boolean(
    els.resBadge && els.resMeta && els.resHeadline && els.resSummary &&
    els.btnCopy && els.btnPrint && els.copyFeedback &&
    els.resKpis && els.resTables && els.resAlerts && els.resStatutes && els.resCautions
  );
}

function toDisplayInt(val) {
  if (val === null || val === undefined || val === "") return "";
  if (typeof val === "number" && Number.isFinite(val)) return val.toLocaleString("ko-KR");
  return String(val);
}

function parseRawInt(rawStr) {
  const cleaned = String(rawStr ?? "").replace(/[,\s_]/g, "");
  if (cleaned === "") return null;
  if (!/^-?\d+$/.test(cleaned)) return rawStr;
  const num = Number(cleaned);
  if (!Number.isSafeInteger(num)) return rawStr;
  return num;
}

function previewFor(spec, val) {
  if (spec.kind === "money" && typeof val === "number" && Number.isFinite(val) && val > 0) {
    return `= ${E.formatManwonShort(val)}`;
  }
  return "";
}

/** 입력이 하나라도 바뀌면 이전 결과 DOM·인쇄·복사 상태를 즉시 무효화 */
function invalidateResult() {
  state.resultSeq += 1;
  state.lastResult = null;
  if (document.body) document.body.classList.remove("has-result");
  if (els.resultSection) els.resultSection.hidden = true;
  if (els.copyFeedback) els.copyFeedback.textContent = "";
  if (els.btnCopy) els.btnCopy.disabled = true;
  if (els.btnPrint) els.btnPrint.disabled = true;
  if (els.resBadge) {
    els.resBadge.textContent = "";
    els.resBadge.className = "verdict-badge";
  }
  if (els.resMeta) els.resMeta.textContent = "";
  if (els.resHeadline) els.resHeadline.textContent = "";
  if (els.resSummary) els.resSummary.textContent = "";
  if (els.resKpis) els.resKpis.replaceChildren();
  if (els.resTables) els.resTables.replaceChildren();
  if (els.resAlerts) els.resAlerts.replaceChildren();
  if (els.resStatutes) els.resStatutes.replaceChildren();
  if (els.resCautions) els.resCautions.replaceChildren();
}

function showError(messages) {
  els.formError.textContent = messages.join(" ");
  els.formError.hidden = false;
}

function clearError() {
  els.formError.textContent = "";
  els.formError.hidden = true;
}

function onInputChanged() {
  invalidateResult();
  clearError();
  updateVisibility();
}

function updateVisibility() {
  const active = new Set(E.activeFieldNames(state.values));
  els.formFields.querySelectorAll("[data-field]").forEach((node) => {
    node.hidden = !active.has(node.dataset.field);
  });
  els.formFields.querySelectorAll(".form-section").forEach((sec) => {
    sec.hidden = !sec.querySelector("[data-field]:not([hidden])");
  });
}

function buildChoiceField(spec, ui, fieldId) {
  const group = el("div", { class: ui.full ? "field-group full" : "field-group", dataset: { field: spec.name } });
  group.append(el("span", { class: "field-label", id: `${fieldId}-label`, text: spec.label }));
  const seg = el("div", { class: "seg-group", role: "group", "aria-labelledby": `${fieldId}-label` });
  const buttons = [];
  for (const opt of spec.options) {
    const btn = el("button", {
      type: "button",
      class: "seg-btn",
      "aria-pressed": state.values[spec.name] === opt.value ? "true" : "false",
      text: opt.label,
    });
    btn.addEventListener("click", () => {
      state.values[spec.name] = opt.value;
      buttons.forEach((b, i) => b.setAttribute("aria-pressed", spec.options[i].value === opt.value ? "true" : "false"));
      onInputChanged();
    });
    buttons.push(btn);
    seg.append(btn);
  }
  group.append(seg);
  if (ui.hint) group.append(el("span", { class: "field-hint", text: ui.hint }));
  return group;
}

function buildNumericField(spec, ui, fieldId) {
  const group = el("div", { class: ui.full ? "field-group full" : "field-group", dataset: { field: spec.name } });
  group.append(el("label", { class: "field-label", for: fieldId, text: spec.label }));
  const input = el("input", {
    type: "text",
    inputmode: "numeric",
    id: fieldId,
    name: spec.name,
    placeholder: ui.placeholder || "0",
    autocomplete: "off",
  });
  input.value = toDisplayInt(state.values[spec.name]);
  const preview = el("span", { class: "field-preview", text: previewFor(spec, state.values[spec.name]) });

  input.addEventListener("input", () => {
    const parsed = parseRawInt(input.value);
    state.values[spec.name] = parsed;
    preview.textContent = previewFor(spec, parsed);
    onInputChanged();
  });

  input.addEventListener("blur", () => {
    const parsed = parseRawInt(input.value);
    if (typeof parsed === "number") {
      input.value = toDisplayInt(parsed);
    }
  });

  group.append(
    el("div", { class: "input-wrap" }, [
      input,
      ui.unit ? el("span", { class: "input-unit", text: ui.unit }) : null,
    ]),
    el("div", { class: "field-hint-row" }, [
      el("span", { class: "field-hint", text: ui.hint || "" }),
      preview,
    ])
  );
  return group;
}

function renderFormFields() {
  els.formFields.replaceChildren();
  for (const sec of FORM_SECTIONS) {
    const grid = el("div", { class: "form-grid" });
    for (const name of sec.fields) {
      const spec = SPEC_MAP[name];
      const ui = FIELD_UI[name] || {};
      const fieldId = `field-${name}`;
      if (spec.kind === "choice" || spec.kind === "yesno") {
        grid.append(buildChoiceField(spec, ui, fieldId));
      } else {
        grid.append(buildNumericField(spec, ui, fieldId));
      }
    }
    const header = el("h3", { class: "sub-section-title" }, [
      document.createTextNode(sec.title),
      sec.note ? el("small", { text: sec.note }) : null,
    ]);
    els.formFields.append(el("div", { class: "form-section" }, [header, grid]));
  }
  updateVisibility();
}

function renderPresets() {
  els.presetList.replaceChildren();
  E.PRESETS.forEach((p, idx) => {
    const btn = el("button", { type: "button", class: "preset-btn", id: `preset-${idx}` }, [
      el("strong", { text: p.label }),
      el("span", { text: p.summary }),
    ]);
    btn.addEventListener("click", () => {
      state.values = E.clonePresetValues(idx);
      renderFormFields();
      runEvaluation({ scroll: true });
    });
    els.presetList.append(btn);
  });
}

function buildTableBlock(table) {
  const theadRow = el("tr");
  table.headers.forEach((h) => {
    theadRow.append(el("th", { scope: "col", class: h.num ? "num" : undefined, text: h.label }));
  });
  const tbody = el("tbody");
  for (const r of table.rows) {
    const tr = el("tr", { class: r.rowClass || undefined });
    r.cells.forEach((cell, ci) => {
      const h = table.headers[ci] || {};
      const isObj = cell && typeof cell === "object";
      tr.append(
        el("td", {
          class: h.num ? "num" : undefined,
          dataset: ci > 0 ? { label: h.label || "" } : undefined,
        }, [
          document.createTextNode(isObj ? cell.text : String(cell)),
          isObj && cell.note ? el("span", { class: "cell-note", text: cell.note }) : null,
        ])
      );
    });
    tbody.append(tr);
  }
  return el("div", { class: "result-block" }, [
    el("h3", { text: table.title }),
    el("div", { class: "table-wrap" }, [
      el("table", { class: "ledger-table", id: table.id || undefined }, [
        el("thead", {}, [theadRow]),
        tbody,
      ]),
    ]),
  ]);
}

function buildAlertNode(a) {
  return el("article", { class: `alert-item level-${a.level}` }, [
    el("div", { class: "alert-head" }, [
      el("span", { class: "alert-tag", text: a.tag }),
      el("span", { class: "alert-title", text: a.title }),
    ]),
    el("p", { class: "alert-body", text: a.body }),
  ]);
}

function renderResult(result, { scroll = true } = {}) {
  invalidateResult();
  if (!result || result.schemaVersion !== UI_SCHEMA_VERSION) {
    return showError([VERSION_MESSAGE]);
  }
  if (!result.valid) {
    return showError(result.errors);
  }
  clearError();

  const view = result.view;
  const kpiNodes = view.kpis.map((c) => {
    const cls = ["kpi-card"];
    if (c.tone === "optimal") cls.push("is-optimal");
    else if (c.tone === "highlight") cls.push("is-highlight");
    else if (c.tone === "warn") cls.push("is-warn");
    return el("article", { class: cls.join(" ") }, [
      el("div", { class: "kpi-head" }, [
        el("span", { class: "kpi-label", text: c.label }),
        c.tag ? el("span", { class: "kpi-tag", text: c.tag }) : null,
      ]),
      el("div", { class: "kpi-value", text: c.value }),
      c.sub ? el("div", { class: "kpi-sub", text: c.sub }) : null,
    ]);
  });

  const badge = view.badge || { text: "진단 완료", tone: "ok" };
  els.resBadge.className = badge.tone === "ok" ? "verdict-badge" : `verdict-badge tone-${badge.tone}`;
  els.resBadge.textContent = badge.text;
  els.resMeta.textContent = `${result.basisLabel} · 브라우저 로컬 연산`;
  els.resHeadline.textContent = view.headline;
  els.resSummary.textContent = view.summary;

  els.resKpis.replaceChildren(...kpiNodes);
  els.resTables.replaceChildren(...view.tables.map(buildTableBlock));
  els.resAlerts.replaceChildren(...view.alerts.map(buildAlertNode));
  els.resStatutes.replaceChildren(...result.statutes.map((s) => el("li", { text: s })));
  els.resCautions.replaceChildren(...result.cautions.map((c) => el("li", { text: c })));

  state.resultSeq += 1;
  state.lastResult = result;
  els.btnCopy.disabled = false;
  els.btnPrint.disabled = false;
  els.resultSection.hidden = false;
  document.body.classList.add("has-result");
  if (scroll) els.resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function runEvaluation({ scroll = true } = {}) {
  invalidateResult();
  if (!VERSION_OK) return showError([VERSION_MESSAGE]);
  let result;
  try {
    result = E.evaluateSubsidyRisk({ ...state.values, schemaVersion: UI_SCHEMA_VERSION });
  } catch (err) {
    console.error(err);
    return showError(["계산 중 예기치 않은 오류가 발생했습니다. 입력값을 확인한 뒤 다시 시도해 주세요."]);
  }
  renderResult(result, { scroll });
}

async function copySummary() {
  const targetResult = state.lastResult;
  const targetSeq = state.resultSeq;
  if (!targetResult) return;
  const text = E.formatSummaryText(targetResult);
  if (!text) return;
  const isCurrent = () => state.lastResult === targetResult && state.resultSeq === targetSeq;

  let copied = false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch {
    copied = false;
  }
  if (!isCurrent()) return;
  if (!copied) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.className = "skip-link";
    document.body.append(ta);
    ta.select();
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    ta.remove();
  }
  if (!isCurrent()) return;
  els.copyFeedback.textContent = copied
    ? "진단 결과 요약이 클립보드에 복사되었습니다."
    : "클립보드 복사에 실패했습니다. 인쇄·PDF 저장을 이용해 주세요.";
}

function init() {
  if (!VERSION_OK || !hydrateResultTemplate()) {
    showError([VERSION_MESSAGE]);
    if (els.btnEvaluate) els.btnEvaluate.disabled = true;
    return;
  }
  document.documentElement.dataset.uiSchemaVersion = UI_SCHEMA_VERSION;
  document.documentElement.dataset.engineSchemaVersion = E.SCHEMA_VERSION;

  renderPresets();
  state.values = {};
  renderFormFields();
  invalidateResult();

  const params = new URLSearchParams(window.location.search);
  const presetParam = params.get("preset");
  if (presetParam !== null && /^\d+$/.test(presetParam) && E.PRESETS[Number(presetParam)]) {
    state.values = E.clonePresetValues(Number(presetParam));
    renderFormFields();
    runEvaluation({ scroll: false });
  }

  els.form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    runEvaluation({ scroll: true });
  });

  els.btnZeroRisks.addEventListener("click", () => {
    for (const [k, defVal] of Object.entries(RISK_ZERO_DEFAULTS)) {
      if (state.values[k] === undefined || state.values[k] === null || state.values[k] === "") {
        state.values[k] = defVal;
      }
    }
    renderFormFields();
    onInputChanged();
  });

  els.btnReset.addEventListener("click", () => {
    state.values = {};
    renderFormFields();
    clearError();
    invalidateResult();
  });

  els.btnCopy.addEventListener("click", copySummary);
  els.btnPrint.addEventListener("click", () => {
    if (state.lastResult) window.print();
  });

  window.__subsidyRiskState = () => ({
    asOfDate: E.AS_OF_DATE,
    schemaVersion: UI_SCHEMA_VERSION,
    values: JSON.parse(JSON.stringify(state.values)),
    lastResult: state.lastResult,
    summaryText: state.lastResult ? E.formatSummaryText(state.lastResult) : "",
  });
}

init();
