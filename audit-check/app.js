import {
  AS_OF_DATE,
  DISCLAIMER_TEXT,
  FIELD_HINTS,
  VERDICT,
  VERDICT_META,
  TRACKS,
  TRACK_MAP,
  parseTrackParam,
  buildContactUrl,
  evaluateTrack,
  buildResultBlocks,
  formatSummaryText,
} from "./engine.js?v=20261226a";

const FORM_SCHEMA = {
  oegam: [
    {
      type: "segment",
      name: "companyType",
      label: "회사 형태",
      defaultValue: "stock",
      options: [
        { value: "stock", label: "주식회사" },
        { value: "llc", label: "유한회사" },
      ],
    },
    {
      type: "segment",
      name: "priorAudited",
      label: "직전 사업연도 외부감사 수감 여부",
      defaultValue: "false",
      asBool: true,
      options: [
        { value: "false", label: "미수감 (첫 외부감사 · 4개월 내 선임)" },
        { value: "true", label: "수감 (계속 감사 · 45일 내 선임)" },
      ],
    },
    {
      type: "number",
      name: "assets",
      label: "직전 사업연도 말 자산총액",
      unit: "억 원",
      placeholder: "예: 130",
      hint: FIELD_HINTS.oegam.assets,
    },
    {
      type: "number",
      name: "liabilities",
      label: "직전 사업연도 말 부채총액",
      unit: "억 원",
      placeholder: "예: 60",
      hint: FIELD_HINTS.oegam.liabilities,
    },
    {
      type: "number",
      name: "revenue",
      label: "직전 사업연도 매출액",
      unit: "억 원",
      placeholder: "예: 110",
      hint: FIELD_HINTS.oegam.revenue,
    },
    {
      type: "number",
      name: "employees",
      label: "직전 사업연도 말 종업원 수",
      unit: "명",
      inputMode: "numeric",
      placeholder: "예: 65",
      hint: FIELD_HINTS.oegam.employees,
    },
    {
      type: "number",
      name: "members",
      label: "직전 사업연도 말 사원 수 (유한회사)",
      unit: "명",
      inputMode: "numeric",
      placeholder: "예: 55",
      hint: FIELD_HINTS.oegam.members,
      showWhen: (s) => s.companyType === "llc" && !s.convertedWithin5yr,
    },
    {
      type: "segment",
      name: "specialStatus",
      label: "회사 지위 (기업집단 · 사업보고서 · 금융회사)",
      defaultValue: "general",
      options: [
        { value: "general", label: "일반 비상장회사 (대형·내부회계 5천억↑)" },
        { value: "large_group_or_report", label: "공시대상기업집단 · 사업보고서 제출법인 (1천억↑)" },
        { value: "financial", label: "금융회사 (은행·보험·증권·저축은행 등 — 감사인은 회계법인만)" },
      ],
    },
    {
      type: "checkbox",
      name: "isFinancial",
      label: "공시대상기업집단·사업보고서 제출법인이면서 금융회사이기도 함",
      hint: FIELD_HINTS.oegam.isFinancial,
      showWhen: (s) => s.specialStatus === "large_group_or_report",
    },
    {
      type: "segment",
      name: "exemptReason",
      label: "외부감사 제외 특례 해당 여부",
      defaultValue: "none",
      options: [
        { value: "none", label: "해당 없음" },
        { value: "newly_established", label: "당해 최초 설립등기 회사 (분할·합병·조직변경 신설은 예외 있음)" },
        { value: "other_exempt", label: "비상장 공기업·준정부기관·지방공기업 · 투자회사·유동화전문회사 등 · 해산/청산/1년↑ 휴업 등" },
      ],
    },
    {
      type: "checkbox",
      name: "convertedWithin5yr",
      label: "2019-11-01 이후 주식회사에서 유한회사로 조직변경 후 5년 이내",
      hint: FIELD_HINTS.oegam.convertedWithin5yr,
      showWhen: (s) => s.companyType === "llc",
    },
  ],

  subsidy: [
    {
      type: "segment",
      name: "recipientType",
      label: "보조사업 수행기관 유형",
      defaultValue: "private",
      options: [
        { value: "private", label: "민간 법인·단체·대학·복지기관 등" },
        { value: "public_corp", label: "공기업·준정부기관·지방공기업" },
        { value: "local_gov", label: "지방자치단체" },
      ],
    },
    {
      type: "number",
      name: "nationalProjectAmount",
      label: "단위 사업별 국고보조금 총액",
      unit: "억 원",
      placeholder: "예: 4.5",
      hint: FIELD_HINTS.subsidy.nationalProjectAmount,
      showWhen: (s) => s.recipientType !== "local_gov",
    },
    {
      type: "number",
      name: "nationalOrgTotal",
      label: "같은 회계연도 기관 합산 국고보조금 총액",
      unit: "억 원",
      placeholder: "예: 12",
      hint: FIELD_HINTS.subsidy.nationalOrgTotal,
      showWhen: (s) => s.recipientType !== "local_gov",
    },
    {
      type: "number",
      name: "localProjectAmount",
      label: "단위 사업별 지방보조금 총액",
      unit: "억 원",
      placeholder: "예: 2.0",
      hint: FIELD_HINTS.subsidy.localProjectAmount,
      showWhen: (s) => s.recipientType !== "local_gov",
    },
    {
      type: "number",
      name: "localOrgTotal",
      label: "같은 회계연도 기관 합산 지방보조금 총액",
      unit: "억 원",
      placeholder: "예: 2.0",
      hint: FIELD_HINTS.subsidy.localOrgTotal,
      showWhen: (s) => s.recipientType !== "local_gov",
    },
    {
      type: "number",
      name: "singleContractAmount",
      label: "단일 물품·용역 계약 추정가격 (선택)",
      unit: "만 원",
      inputMode: "numeric",
      placeholder: "예: 2800",
      hint: FIELD_HINTS.subsidy.singleContractAmount,
      showWhen: (s) => s.recipientType !== "local_gov",
    },
    {
      type: "segment",
      name: "nationalVerificationCoverage",
      label: "지방보조금이 국고보조금 정산검증에 포함되는지 여부",
      defaultValue: "none",
      hint: FIELD_HINTS.subsidy.nationalVerificationCoverage,
      options: [
        { value: "none", label: "없음 (별도 사업)" },
        { value: "planned", label: "포함 예정 (국고 검증 전)" },
        { value: "done", label: "이미 검증 받음 (국고 검증 완료)" },
      ],
      showWhen: (s) => s.recipientType !== "local_gov",
    },
    {
      type: "checkbox",
      name: "otherLawAudited",
      label: "외감법 등 다른 법률에 따른 회계감사를 받고 있음",
      hint: FIELD_HINTS.subsidy.otherLawAudited,
      showWhen: (s) => s.recipientType !== "local_gov",
    },
    {
      type: "checkbox",
      name: "priorSpecificAuditSubmitted",
      label: "2년 이상 계속 교부 특정사업자로 직전 회계연도 감사보고서를 이미 제출함",
      hint: FIELD_HINTS.subsidy.priorSpecificAuditSubmitted,
      showWhen: (s) => s.recipientType !== "local_gov",
    },
  ],

  nonprofit: [
    {
      type: "segment",
      name: "entityType",
      label: "비영리·공익법인 유형",
      defaultValue: "public_corp",
      options: [
        { value: "public_corp", label: "일반 공익법인 (재단·사단·장학·의료)" },
        { value: "welfare", label: "사회복지법인" },
        { value: "school_univ", label: "사립학교법인 (대학교육기관)" },
        { value: "school_k12", label: "사립학교법인 (초·중·고·유치원)" },
        { value: "religious", label: "종교단체" },
      ],
    },
    {
      type: "number",
      name: "prevAssetsBook",
      label: "직전 사업연도 말 장부상 총자산",
      unit: "억 원",
      placeholder: "예: 80",
      hint: FIELD_HINTS.nonprofit.prevAssetsBook,
    },
    {
      type: "number",
      name: "prevAssetsEval",
      label: "부동산 상증법 평가액 반영 총자산",
      unit: "억 원",
      placeholder: "예: 115",
      hint: FIELD_HINTS.nonprofit.prevAssetsEval,
    },
    {
      type: "number",
      name: "prevRevenue",
      label: "직전 사업연도 수입금액",
      unit: "억 원",
      placeholder: "예: 12",
      hint: FIELD_HINTS.nonprofit.prevRevenue,
    },
    {
      type: "number",
      name: "prevContribution",
      label: "직전 사업연도 출연받은 재산가액",
      unit: "억 원",
      placeholder: "예: 5",
      hint: FIELD_HINTS.nonprofit.prevContribution,
    },
    {
      type: "number",
      name: "currAssets",
      label: "당기 말 총자산 (세무확인·공시 판정용)",
      unit: "억 원",
      placeholder: "예: 36",
      hint: FIELD_HINTS.nonprofit.currAssets,
    },
    {
      type: "number",
      name: "currRevenuePlusContrib",
      label: "당기 (수입금액 + 출연재산) 합계",
      unit: "억 원",
      placeholder: "예: 18",
      hint: FIELD_HINTS.nonprofit.currRevenuePlusContrib,
    },
    {
      type: "segment",
      name: "stock5pctStatus",
      label: "상증령 제38조제20항에 해당하는 공익법인(상증법 제48조제11항 각 호의 요건을 모두 갖춰 5% 초과 주식 출연·취득·보유가 과세 제외된 법인)입니까?",
      defaultValue: "no",
      hint: FIELD_HINTS.nonprofit.stock5pctStatus,
      options: [
        { value: "no", label: "아니오" },
        { value: "yes", label: "예 (해당)" },
        { value: "unknown", label: "모름" },
      ],
    },
    {
      type: "checkbox",
      name: "unspecifiedDonors",
      label: "불특정다수인으로부터 출연받은 공익법인 (1인+특수관계인 5% 미만)",
      hint: FIELD_HINTS.nonprofit.unspecifiedDonors,
    },
    {
      type: "checkbox",
      name: "baiAudited",
      label: "국가·지자체 출연 공익법인으로 당해 연도 감사원 회계검사 수감",
      hint: FIELD_HINTS.nonprofit.baiAudited,
    },
  ],

  local_entity: [
    {
      type: "segment",
      name: "orgType",
      label: "지방 공공기관 유형",
      defaultValue: "contributed",
      options: [
        { value: "contributed", label: "출연기관 (문화·복지·장학재단·연구원 등)" },
        { value: "invested", label: "출자기관 (지자체 출자 주식회사 등)" },
      ],
      hint: FIELD_HINTS.local_entity.orgType,
    },
    {
      type: "segment",
      name: "equityStatus",
      label: "지자체 지분 (출자기관)",
      defaultValue: "majority",
      options: [
        { value: "majority", label: "50% 이상, 또는 50% 미만이지만 법 §2③ 각 호 해당" },
        { value: "minority", label: "50% 미만 (법 §2③ 각 호 미해당 · 법 시행 전 설립 최초 지정 기관)" },
      ],
      hint: FIELD_HINTS.local_entity.equityStatus,
      showWhen: (s) => s.orgType === "invested",
    },
    {
      type: "number",
      name: "assetsBook",
      label: "직전 회계연도 말 장부상 총자산가액",
      unit: "억 원",
      placeholder: "예: 45",
      hint: FIELD_HINTS.local_entity.assetsBook,
      showWhen: (s) => s.orgType === "contributed",
    },
    {
      type: "number",
      name: "assetsEval",
      label: "부동산 상증법 평가액 반영 총자산",
      unit: "억 원",
      placeholder: "예: 110",
      hint: FIELD_HINTS.local_entity.assetsEval,
      showWhen: (s) => s.orgType === "contributed",
    },
    {
      type: "number",
      name: "annualRevenue",
      label: "직전 회계연도 결산서상 수익금액",
      unit: "억 원",
      placeholder: "예: 28",
      hint: FIELD_HINTS.local_entity.annualRevenue,
      showWhen: (s) => s.orgType === "contributed",
    },
    {
      type: "number",
      name: "assets",
      label: "직전 연도 말 자산총액 (출자기관)",
      unit: "억 원",
      placeholder: "예: 210",
      hint: FIELD_HINTS.local_entity.assets,
      showWhen: (s) => s.orgType === "invested",
    },
    {
      type: "number",
      name: "liabilities",
      label: "직전 연도 말 부채총액 (출자기관)",
      unit: "억 원",
      placeholder: "예: 85",
      hint: FIELD_HINTS.local_entity.liabilities,
      showWhen: (s) => s.orgType === "invested",
    },
    {
      type: "number",
      name: "revenue",
      label: "직전 연도 매출액 (출자기관)",
      unit: "억 원",
      placeholder: "예: 135",
      hint: FIELD_HINTS.local_entity.revenue,
      showWhen: (s) => s.orgType === "invested",
    },
    {
      type: "number",
      name: "employees",
      label: "직전 연도 말 종업원 수 (출자기관)",
      unit: "명",
      inputMode: "numeric",
      placeholder: "예: 62",
      hint: FIELD_HINTS.local_entity.employees,
      showWhen: (s) => s.orgType === "invested",
    },
    {
      type: "segment",
      name: "specialStatus",
      label: "출자기관 지위 (기업집단 · 사업보고서 · 금융회사)",
      defaultValue: "general",
      options: [
        { value: "general", label: "일반 출자기관 (대형비상장 5천억↑)" },
        { value: "large_group_or_report", label: "공시대상기업집단 · 사업보고서 제출법인 (1천억↑)" },
        { value: "financial", label: "금융회사 (감사인은 회계법인만)" },
      ],
      showWhen: (s) => s.orgType === "invested",
    },
    {
      type: "checkbox",
      name: "isFinancial",
      label: "공시대상기업집단·사업보고서 제출법인이면서 금융회사이기도 함",
      hint: FIELD_HINTS.local_entity.isFinancial,
      showWhen: (s) => s.orgType === "invested" && s.specialStatus === "large_group_or_report",
    },
    {
      type: "number",
      name: "estimatedFee",
      label: "예상 감사보수 추정가격 (부가세 별도, 선택)",
      unit: "만 원",
      inputMode: "numeric",
      placeholder: "예: 1200",
      hint: FIELD_HINTS.local_entity.estimatedFee,
    },
  ],

  jiphap: [
    {
      type: "segment",
      name: "excludedBuilding",
      label: "타법 적용 제외 건물 여부",
      defaultValue: "none",
      options: [
        { value: "none", label: "일반 집합건물 (지식산업센터·오피스텔·상가·의무관리대상이 아닌 공동주택 등)" },
        { value: "mandatory_apt", label: "의무관리대상 공동주택" },
        { value: "rental_housing", label: "임대주택 (민간임대·공공임대)" },
        { value: "large_store", label: "유통산업발전법 대규모·준대규모점포 (관리자 신고 완료)" },
      ],
    },
    {
      type: "number",
      name: "units",
      label: "전유부분 수 (총 호실 수)",
      unit: "개",
      inputMode: "numeric",
      placeholder: "예: 180",
      hint: FIELD_HINTS.jiphap.units,
      showWhen: (s) => s.excludedBuilding === "none",
    },
    {
      type: "number",
      name: "managementFee",
      label: "직전 회계연도 징수 관리비 (전기·수도 등 사용료 포함)",
      unit: "억 원",
      placeholder: "예: 6.5",
      hint: FIELD_HINTS.jiphap.managementFee,
      showWhen: (s) => s.excludedBuilding === "none",
    },
    {
      type: "number",
      name: "repairReserve",
      label: "직전 회계연도 말 수선적립금 잔액",
      unit: "억 원",
      placeholder: "예: 1.8",
      hint: FIELD_HINTS.jiphap.repairReserve,
      showWhen: (s) => s.excludedBuilding === "none",
    },
    {
      type: "checkbox",
      name: "hasManagementCommittee",
      label: "관리위원회가 구성되어 있음",
      hint: FIELD_HINTS.jiphap.hasManagementCommittee,
      showWhen: (s) => s.excludedBuilding === "none",
    },
    {
      type: "checkbox",
      name: "waiverResolved",
      label: "당해 연도 관리단집회에서 회계감사 미실시 결의 완료 (150호↑)",
      hint: FIELD_HINTS.jiphap.waiverResolved,
      showWhen: (s) => s.excludedBuilding === "none",
    },
    {
      type: "checkbox",
      name: "unAudited3Years",
      label: "직전 회계연도 포함 3년 이상 외부 회계감사를 받지 않음 (50~149호)",
      hint: FIELD_HINTS.jiphap.unAudited3Years,
      showWhen: (s) => s.excludedBuilding === "none",
    },
    {
      type: "checkbox",
      name: "ownerRequestOneFifth",
      label: "구분소유자 1/5 이상(점유자 대리 연서 포함)이 회계감사를 연서 요구함 (50~149호)",
      hint: FIELD_HINTS.jiphap.ownerRequestOneFifth,
      showWhen: (s) => s.excludedBuilding === "none",
    },
  ],

  apt: [
    {
      type: "number",
      name: "households",
      label: "공동주택 총 세대수",
      unit: "세대",
      inputMode: "numeric",
      placeholder: "예: 520",
      hint: FIELD_HINTS.apt.households,
    },
    {
      type: "checkbox",
      name: "hasElevator",
      label: "승강기 설치 단지 (150~299세대 의무관리대상 판정)",
      hint: FIELD_HINTS.apt.hasElevator,
    },
    {
      type: "checkbox",
      name: "hasCentralHeating",
      label: "중앙집중식 또는 지역난방 단지 (150~299세대 의무관리대상 판정)",
      hint: FIELD_HINTS.apt.hasCentralHeating,
    },
    {
      type: "checkbox",
      name: "isMixedUse",
      label: "주상복합 (건축법상 주택+주택 외 시설 동일 건축물, 주택 150세대↑)",
      hint: FIELD_HINTS.apt.isMixedUse,
    },
    {
      type: "checkbox",
      name: "convertedMandatory",
      label: "입주자등 동의로 의무관리대상 전환 신고 완료 (비의무 규모 단지)",
      hint: FIELD_HINTS.apt.convertedMandatory,
    },
    {
      type: "checkbox",
      name: "waiverConsent",
      label: "당해 연도 회계감사 생략 서면동의 확보 (300세대↑ 2/3 · 미만 과반수)",
      hint: FIELD_HINTS.apt.waiverConsent,
    },
    {
      type: "checkbox",
      name: "recommendRequestOneTenth",
      label: "입주자등 1/10 이상 연서로 감사인 추천 요구가 접수됨",
      hint: FIELD_HINTS.apt.recommendRequestOneTenth,
    },
  ],
};

function defaultValuesFor(trackId) {
  const fields = FORM_SCHEMA[trackId] || [];
  const obj = {};
  for (const f of fields) {
    if (f.type === "segment") {
      obj[f.name] = f.asBool ? f.defaultValue === "true" : f.defaultValue;
    } else if (f.type === "checkbox") {
      obj[f.name] = false;
    } else {
      obj[f.name] = "";
    }
  }
  return obj;
}

function normalizePresetValues(trackId, presetValues) {
  const merged = { ...defaultValuesFor(trackId), ...presetValues };
  if (trackId === "subsidy" && !("nationalVerificationCoverage" in presetValues) && "includedInNationalVerification" in presetValues) {
    merged.nationalVerificationCoverage = presetValues.includedInNationalVerification ? "done" : "none";
  }
  if (trackId === "nonprofit" && !("stock5pctStatus" in presetValues) && "over5pctStock" in presetValues) {
    merged.stock5pctStatus = presetValues.over5pctStock ? "yes" : "no";
  }
  return merged;
}

function getActiveInput(trackId) {
  const fields = FORM_SCHEMA[trackId] || [];
  const values = state.valuesByTrack[trackId];
  const active = {};
  for (const field of fields) {
    if (field.showWhen && !field.showWhen(values)) continue;
    active[field.name] = values[field.name];
  }
  return active;
}

const state = {
  trackId: "oegam",
  valuesByTrack: Object.fromEntries(TRACKS.map((t) => [t.id, defaultValuesFor(t.id)])),
  lastResult: null,
  lastBlocks: [],
  resultVersion: 0,
  incomingUtmSource: null,
  incomingUtmCampaign: null,
};

const els = {
  tablist: document.getElementById("track-tablist"),
  heading: document.getElementById("active-track-heading"),
  sub: document.getElementById("active-track-sub"),
  deeplinkBanner: document.getElementById("deeplink-banner"),
  presetList: document.getElementById("preset-list"),
  form: document.getElementById("diag-form"),
  formFields: document.getElementById("form-fields"),
  formError: document.getElementById("form-error"),
  formTypeNotices: document.getElementById("form-type-notices"),
  btnReset: document.getElementById("btn-reset"),
  resultSection: document.getElementById("result-section"),
  resBadge: document.getElementById("res-badge"),
  resMeta: document.getElementById("res-meta"),
  resHeadline: document.getElementById("res-headline"),
  resSummary: document.getElementById("res-summary"),
  resMissing: document.getElementById("res-missing"),
  btnCopy: document.getElementById("btn-copy"),
  btnPrint: document.getElementById("btn-print"),
  btnContact: document.getElementById("btn-contact"),
  copyFeedback: document.getElementById("copy-feedback"),
  resDuties: document.getElementById("res-duties"),
  resCriteria: document.getElementById("res-criteria"),
  resLimitsBlock: document.getElementById("res-limits-block"),
  resLimits: document.getElementById("res-limits"),
  resScheduleBlock: document.getElementById("res-schedule-block"),
  resDeadlinesCard: document.getElementById("res-deadlines-card"),
  resDeadlines: document.getElementById("res-deadlines"),
  resSanctionsCard: document.getElementById("res-sanctions-card"),
  resSanctions: document.getElementById("res-sanctions"),
  resChecklistBlock: document.getElementById("res-checklist-block"),
  resChecklist: document.getElementById("res-checklist"),
  resNotesBox: document.getElementById("res-notes-box"),
  resNotes: document.getElementById("res-notes"),
  resStatutesCard: document.getElementById("res-statutes-card"),
  resStatutes: document.getElementById("res-statutes"),
  resDisclaimer: document.getElementById("res-disclaimer"),
  printHeader: document.getElementById("print-header"),
  printDate: document.getElementById("print-date"),
};

function dropPresetParam() {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("preset")) return;
    url.searchParams.delete("preset");
    window.history.replaceState(null, "", url.toString());
  } catch {
    // file:// 환경 등 history.replaceState 미지원 시 무시
  }
}

function syncUrlTrack(trackId) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("track", trackId);
    url.searchParams.delete("preset");
    window.history.replaceState(null, "", url.toString());
  } catch {
    // file:// 환경 등 history.replaceState 미지원 시 무시
  }
}

function syncUrlPreset(idx) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("track", state.trackId);
    url.searchParams.set("preset", String(idx));
    window.history.replaceState(null, "", url.toString());
  } catch {
    // file:// 환경 등 history.replaceState 미지원 시 무시
  }
}

function invalidateResult({ dropPreset = false } = {}) {
  state.resultVersion += 1;
  state.lastResult = null;
  state.lastBlocks = [];

  els.resultSection.hidden = true;
  delete els.resultSection.dataset.verdict;

  els.resBadge.className = "verdict-badge";
  els.resBadge.textContent = "";
  els.resMeta.textContent = "";
  els.resHeadline.textContent = "";
  els.resSummary.textContent = "";
  els.resMissing.replaceChildren();
  els.resMissing.hidden = true;

  els.resDuties.replaceChildren();
  els.resCriteria.replaceChildren();
  els.resLimits.replaceChildren();
  els.resLimitsBlock.hidden = true;
  els.resDeadlines.replaceChildren();
  els.resSanctions.replaceChildren();
  els.resChecklist.replaceChildren();
  els.resNotes.replaceChildren();
  els.resNotesBox.hidden = true;
  els.resStatutes.replaceChildren();

  els.copyFeedback.textContent = "";
  els.printDate.textContent = "";
  if (els.printHeader) els.printHeader.hidden = true;
  els.btnContact.setAttribute("href", buildContactUrl(state.trackId));

  if (dropPreset) dropPresetParam();
}

function renderTabs() {
  els.tablist.replaceChildren();
  TRACKS.forEach((track, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "track-tab";
    btn.id = `tab-${track.id}`;
    btn.dataset.track = track.id;
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-controls", "workspace-panel");
    btn.setAttribute("aria-selected", String(track.id === state.trackId));
    btn.tabIndex = track.id === state.trackId ? 0 : -1;

    const code = document.createElement("span");
    code.className = "track-code";
    code.textContent = track.code;

    const name = document.createElement("span");
    name.className = "track-name";
    name.textContent = track.shortTitle;

    const law = document.createElement("span");
    law.className = "track-law";
    law.textContent = track.lawShort;

    btn.append(code, name, law);
    btn.addEventListener("click", () => selectTrack(track.id, { updateUrl: true }));
    btn.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowRight" || ev.key === "ArrowDown") {
        ev.preventDefault();
        const next = TRACKS[(idx + 1) % TRACKS.length];
        selectTrack(next.id, { updateUrl: true, focusTab: true });
      } else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") {
        ev.preventDefault();
        const prev = TRACKS[(idx - 1 + TRACKS.length) % TRACKS.length];
        selectTrack(prev.id, { updateUrl: true, focusTab: true });
      }
    });
    els.tablist.append(btn);
  });
}

function renderPresets() {
  const track = TRACK_MAP[state.trackId];
  els.presetList.replaceChildren();
  track.presets.forEach((preset, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-btn";
    btn.dataset.presetIndex = String(idx);

    const strong = document.createElement("strong");
    strong.textContent = preset.label;
    const span = document.createElement("span");
    span.textContent = preset.desc;

    btn.append(strong, span);
    btn.addEventListener("click", () => {
      state.valuesByTrack[state.trackId] = normalizePresetValues(state.trackId, preset.values);
      syncUrlPreset(idx);
      renderFormFields();
      runEvaluation({ scroll: false });
    });
    els.presetList.append(btn);
  });
}

function renderFormFields() {
  const fields = FORM_SCHEMA[state.trackId] || [];
  const values = state.valuesByTrack[state.trackId];
  els.formFields.replaceChildren();

  const segmentsWrap = document.createElement("div");
  segmentsWrap.className = "form-grid";
  const checksWrap = document.createElement("div");
  checksWrap.className = "check-list";

  let hasGridFields = false;
  let hasChecks = false;

  for (const field of fields) {
    if (field.showWhen && !field.showWhen(values)) continue;

    if (field.type === "segment") {
      hasGridFields = true;
      const group = document.createElement("div");
      group.className = "field-group full";

      const label = document.createElement("span");
      label.className = "field-label";
      label.textContent = field.label;

      const seg = document.createElement("div");
      seg.className = "seg-group";
      seg.setAttribute("role", "group");
      seg.setAttribute("aria-label", field.label);

      for (const opt of field.options) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "seg-btn";
        const currentStr = String(values[field.name]);
        btn.setAttribute("aria-pressed", String(currentStr === opt.value));
        btn.dataset.field = field.name;
        btn.dataset.value = opt.value;
        btn.textContent = opt.label;
        btn.addEventListener("click", () => {
          values[field.name] = field.asBool ? opt.value === "true" : opt.value;
          invalidateResult({ dropPreset: true });
          renderFormFields();
          clearError();
        });
        seg.append(btn);
      }

      group.append(label, seg);
      if (field.hint) {
        const hint = document.createElement("span");
        hint.className = "field-hint";
        hint.textContent = field.hint;
        group.append(hint);
      }
      segmentsWrap.append(group);
    } else if (field.type === "number") {
      hasGridFields = true;
      const group = document.createElement("div");
      group.className = "field-group";

      const inputId = `field-${state.trackId}-${field.name}`;
      const label = document.createElement("label");
      label.className = "field-label";
      label.htmlFor = inputId;
      label.textContent = field.label;

      const wrap = document.createElement("div");
      wrap.className = "input-wrap";

      const input = document.createElement("input");
      input.type = "text";
      input.id = inputId;
      input.name = field.name;
      input.inputMode = field.inputMode || "decimal";
      input.autocomplete = "off";
      input.placeholder = field.placeholder || "";
      const v = values[field.name];
      input.value = v === null || v === undefined ? "" : String(v);
      input.addEventListener("input", () => {
        values[field.name] = input.value;
        invalidateResult({ dropPreset: true });
        clearError();
      });

      const unit = document.createElement("span");
      unit.className = "input-unit";
      unit.textContent = field.unit || "";

      wrap.append(input, unit);
      group.append(label, wrap);

      if (field.hint) {
        const hint = document.createElement("span");
        hint.className = "field-hint";
        hint.textContent = field.hint;
        group.append(hint);
      }
      segmentsWrap.append(group);
    } else if (field.type === "checkbox") {
      hasChecks = true;
      const item = document.createElement("label");
      item.className = "check-item";

      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.name = field.name;
      cb.id = `field-${state.trackId}-${field.name}`;
      cb.checked = Boolean(values[field.name]);
      cb.addEventListener("change", () => {
        values[field.name] = cb.checked;
        invalidateResult({ dropPreset: true });
        renderFormFields();
        clearError();
      });

      const body = document.createElement("span");
      body.textContent = field.label;
      if (field.hint) {
        const small = document.createElement("small");
        small.textContent = field.hint;
        body.append(small);
      }

      item.append(cb, body);
      checksWrap.append(item);
    }
  }

  if (hasGridFields) els.formFields.append(segmentsWrap);
  if (hasChecks) {
    checksWrap.style.marginTop = hasGridFields ? "1rem" : "0";
    els.formFields.append(checksWrap);
  }
}

function clearError() {
  els.formError.hidden = true;
  els.formError.textContent = "";
  if (els.formTypeNotices) {
    els.formTypeNotices.hidden = true;
    els.formTypeNotices.replaceChildren();
  }
}

function showError(msg, typeNotices = []) {
  els.formError.textContent = msg;
  els.formError.hidden = false;
  if (els.formTypeNotices) {
    els.formTypeNotices.replaceChildren();
    if (typeNotices && typeNotices.length > 0) {
      for (const notice of typeNotices) {
        const p = document.createElement("p");
        p.textContent = notice;
        els.formTypeNotices.append(p);
      }
      els.formTypeNotices.hidden = false;
    } else {
      els.formTypeNotices.hidden = true;
    }
  }
}

function fillBlockList(ul, items) {
  ul.replaceChildren();
  for (const item of items) {
    const li = document.createElement("li");
    li.dataset.line = "";
    li.textContent = item;
    ul.append(li);
  }
}

function renderDuties(items) {
  els.resDuties.replaceChildren();
  for (const it of items) {
    const li = document.createElement("li");
    li.className = `duty-item duty-${it.kind} st-item-${it.status}`;
    li.dataset.line = "";

    const tag = document.createElement("span");
    tag.className = `status-tag st-item-${it.status}`;
    tag.textContent = `[${it.statusLabel}]`;

    const title = document.createElement("strong");
    title.className = "duty-title";
    title.textContent = it.title;

    const detail = document.createElement("span");
    detail.className = "duty-detail";
    detail.textContent = it.detail;

    li.append(tag, " ", title, " — ", detail);

    if (it.cite) {
      const cite = document.createElement("span");
      cite.className = "duty-cite";
      cite.textContent = ` (${it.cite})`;
      li.append(cite);
    }

    if (it.requiredInputs && it.requiredInputs.length > 0) {
      const req = document.createElement("span");
      req.className = "duty-req";
      req.textContent = ` · 확인에 필요한 입력: ${it.requiredInputs.join(" · ")}`;
      li.append(req);
    }

    els.resDuties.append(li);
  }
}

function renderResult(result, { scroll = false } = {}) {
  if (result.verdict === VERDICT.INVALID) {
    invalidateResult({ dropPreset: false });
    showError(result.errors.join(" "), result.typeNotices);
    return;
  }

  clearError();
  state.resultVersion += 1;
  state.lastResult = result;
  const blocks = buildResultBlocks(result);
  state.lastBlocks = blocks;
  const blockMap = Object.fromEntries(blocks.map((b) => [b.id, b]));

  els.copyFeedback.textContent = "";

  const meta = VERDICT_META[result.verdict] || VERDICT_META[VERDICT.NOT_REQUIRED];
  els.resultSection.dataset.verdict = result.verdict;
  els.resBadge.className = `verdict-badge tone-${meta.tone}`;
  els.resBadge.textContent = result.badgeText || result.verdictLabel;
  els.resMeta.textContent = `${result.trackTitle} · 기준일 ${result.asOfDate}`;
  els.resHeadline.textContent = result.headline;
  els.resSummary.textContent = result.summary;

  const missing = result.displayMissingFields ?? result.missingFields;
  els.resMissing.replaceChildren();
  if (missing && missing.length > 0) {
    const p = document.createElement("p");
    p.dataset.line = "";
    p.textContent = `미입력 칸: ${missing.join(" · ")}`;
    els.resMissing.append(p);
    els.resMissing.hidden = false;
  } else {
    els.resMissing.hidden = true;
  }

  els.printDate.textContent = `${result.trackTitle} | 기준일 ${result.asOfDate}`;
  if (els.printHeader) els.printHeader.hidden = false;

  // 상담 연결 버튼 URL 설정 (폼 전송 없이 링크 이동만)
  const contactUrl = buildContactUrl(result.trackId);
  els.btnContact.href = contactUrl;

  // 의무·확인 항목 블록
  renderDuties(result.items || []);

  // 기준별 체크 표
  els.resCriteria.replaceChildren();
  for (const row of result.criteria) {
    const tr = document.createElement("tr");

    const tdName = document.createElement("td");
    tdName.append(row.name);
    if (row.cite) {
      const cite = document.createElement("span");
      cite.className = "criteria-cite";
      cite.textContent = row.cite;
      tdName.append("\n", cite);
    }

    const tdIn = document.createElement("td");
    tdIn.dataset.label = "입력 현황";
    tdIn.textContent = row.input;

    const tdBase = document.createElement("td");
    tdBase.dataset.label = "법정 기준값";
    tdBase.textContent = row.threshold;

    const tdStatus = document.createElement("td");
    tdStatus.dataset.label = "판정";
    const tag = document.createElement("span");
    tag.className = `status-tag st-${row.status}`;
    tag.textContent = row.statusLabel;
    tdStatus.append(tag);

    tr.append(tdName, tdIn, tdBase, tdStatus);
    els.resCriteria.append(tr);
  }

  // 이 진단이 확정하지 않은 것 (제한 블록)
  const limitLines = blockMap.limits ? blockMap.limits.lines : [];
  fillBlockList(els.resLimits, limitLines);
  els.resLimitsBlock.hidden = limitLines.length === 0;

  // 주요 마감 기한 · 미이행 제재
  const deadlineLines = blockMap.deadlines ? blockMap.deadlines.lines : [];
  const sanctionLines = blockMap.sanctions ? blockMap.sanctions.lines : [];
  fillBlockList(els.resDeadlines, deadlineLines);
  fillBlockList(els.resSanctions, sanctionLines);
  els.resDeadlinesCard.hidden = deadlineLines.length === 0;
  els.resSanctionsCard.hidden = sanctionLines.length === 0;
  els.resScheduleBlock.hidden = deadlineLines.length === 0 && sanctionLines.length === 0;

  // 다음 실행 체크리스트
  const checklistLines = blockMap.checklist ? blockMap.checklist.lines : [];
  fillBlockList(els.resChecklist, checklistLines);
  els.resChecklistBlock.hidden = checklistLines.length === 0;

  // 참고 · 적용 법령
  const noteLines = result.notes || [];
  const statuteLines = (result.statutes || []).map((st) => `적용 법령: ${st}`);
  fillBlockList(els.resNotes, noteLines);
  els.resNotesBox.hidden = noteLines.length === 0;
  fillBlockList(els.resStatutes, statuteLines);
  els.resStatutesCard.hidden = statuteLines.length === 0;

  els.resultSection.hidden = false;
  if (scroll) {
    els.resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function runEvaluation({ scroll = true } = {}) {
  const input = getActiveInput(state.trackId);
  const result = evaluateTrack(state.trackId, input);
  renderResult(result, { scroll });
}

function selectTrack(trackId, { updateUrl = false, focusTab = false, deeplinkNote = "" } = {}) {
  const valid = parseTrackParam(trackId) || "oegam";
  state.trackId = valid;
  const track = TRACK_MAP[valid];

  els.heading.textContent = track.title;
  els.sub.textContent = `${track.subtitle} (${track.lawShort})`;

  if (deeplinkNote) {
    els.deeplinkBanner.textContent = deeplinkNote;
    els.deeplinkBanner.hidden = false;
  } else {
    els.deeplinkBanner.hidden = true;
  }

  renderTabs();
  renderPresets();
  renderFormFields();
  clearError();
  invalidateResult({ dropPreset: updateUrl });

  if (updateUrl) syncUrlTrack(valid);
  if (focusTab) {
    const tab = document.getElementById(`tab-${valid}`);
    if (tab) tab.focus();
  }
}

async function copySummary() {
  const ver = state.resultVersion;
  const res = state.lastResult;
  if (!res) return;
  const text = formatSummaryText(res);
  if (!text) return;

  let copied = false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      if (state.resultVersion !== ver || state.lastResult !== res) return;
      copied = true;
    }
  } catch {
    copied = false;
  }

  if (state.resultVersion !== ver || state.lastResult !== res) return;

  if (!copied) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.append(ta);
    ta.select();
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    ta.remove();
  }

  if (state.resultVersion !== ver || state.lastResult !== res) return;

  els.copyFeedback.textContent = copied
    ? "진단 결과 요약이 클립보드에 복사되었습니다."
    : "복사에 실패했습니다. 인쇄·PDF 저장 기능을 이용해 주세요.";
}

function init() {
  if (els.resDisclaimer) {
    els.resDisclaimer.textContent = DISCLAIMER_TEXT;
  }

  const params = new URLSearchParams(window.location.search);
  const rawTrack = params.get("track");
  const utmSource = params.get("utm_source");
  const utmCampaign = params.get("utm_campaign");
  const presetParam = params.get("preset");

  state.incomingUtmSource = utmSource;
  state.incomingUtmCampaign = utmCampaign;

  const initialTrack = parseTrackParam(rawTrack) || "oegam";
  let deeplinkNote = "";
  if (parseTrackParam(rawTrack)) {
    const t = TRACK_MAP[initialTrack];
    deeplinkNote = utmSource
      ? `안내 링크(${utmSource})로 「${t.title}」 진단 화면이 바로 열렸습니다. 아래 대표 사례를 누르거나 수치를 입력해 바로 확인하세요.`
      : `바로가기 링크로 「${t.title}」 진단 화면이 바로 열렸습니다.`;
  }

  selectTrack(initialTrack, { updateUrl: false, deeplinkNote });

  if (presetParam !== null && /^\d+$/.test(presetParam)) {
    const idx = Number(presetParam);
    const presets = TRACK_MAP[initialTrack].presets;
    if (presets[idx]) {
      state.valuesByTrack[initialTrack] = normalizePresetValues(initialTrack, presets[idx].values);
      renderFormFields();
      runEvaluation({ scroll: false });
    }
  }

  els.form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    runEvaluation({ scroll: true });
  });

  els.btnReset.addEventListener("click", () => {
    state.valuesByTrack[state.trackId] = defaultValuesFor(state.trackId);
    invalidateResult({ dropPreset: true });
    renderFormFields();
    clearError();
  });

  els.btnCopy.addEventListener("click", copySummary);
  els.btnPrint.addEventListener("click", () => {
    if (!state.lastResult || els.resultSection.hidden) return;
    window.print();
  });

  // 테스트·검수용 읽기 전용 헬퍼
  window.__selfcheckState = () => ({
    asOfDate: AS_OF_DATE,
    trackId: state.trackId,
    lastResult: state.lastResult,
    blocks: state.lastBlocks,
    summaryText: state.lastResult ? formatSummaryText(state.lastResult) : "",
  });
}

init();
