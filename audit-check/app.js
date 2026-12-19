import {
  AS_OF_DATE,
  VERDICT,
  VERDICT_META,
  TRACKS,
  TRACK_MAP,
  parseTrackParam,
  buildContactUrl,
  evaluateTrack,
  formatSummaryText,
} from "./engine.js";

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
      hint: "재무상태표 총자산 (단독 500억 / 복수 120억)",
    },
    {
      type: "number",
      name: "liabilities",
      label: "직전 사업연도 말 부채총액",
      unit: "억 원",
      placeholder: "예: 60",
      hint: "복수 기준 70억 원 이상",
    },
    {
      type: "number",
      name: "revenue",
      label: "직전 사업연도 매출액",
      unit: "억 원",
      placeholder: "예: 110",
      hint: "12개월 미만 시 연환산 (단독 500억 / 복수 100억)",
    },
    {
      type: "number",
      name: "employees",
      label: "직전 사업연도 말 종업원 수",
      unit: "명",
      inputMode: "numeric",
      placeholder: "예: 65",
      hint: "일용·3개월 미만·파견 근로자 제외 (기준 100명)",
    },
    {
      type: "number",
      name: "members",
      label: "직전 사업연도 말 사원 수 (유한회사)",
      unit: "명",
      inputMode: "numeric",
      placeholder: "예: 55",
      hint: "정관 기재 사원 수 (기준 50명, 유한회사 5축 중 3축)",
      showWhen: (s) => s.companyType === "llc" && !s.convertedWithin5yr,
    },
    {
      type: "segment",
      name: "specialStatus",
      label: "기업집단 · 사업보고서 지위",
      defaultValue: "general",
      options: [
        { value: "general", label: "일반 비상장회사 (대형·내부회계 5천억↑)" },
        { value: "large_group_or_report", label: "공시대상기업집단 · 사업보고서 제출법인 (1천억↑)" },
      ],
    },
    {
      type: "segment",
      name: "exemptReason",
      label: "외부감사 제외 특례 해당 여부 (시행령 §5③)",
      defaultValue: "none",
      options: [
        { value: "none", label: "해당 없음" },
        { value: "newly_established", label: "당해 최초 설립등기 회사" },
        { value: "other_exempt", label: "비상장 지방공기업 · SPC · 해산/청산/1년↑ 휴업 등" },
      ],
    },
    {
      type: "checkbox",
      name: "convertedWithin5yr",
      label: "2019-11-01 이후 주식회사에서 유한회사로 조직변경 후 5년 이내",
      hint: "등기일로부터 5년간 주식회사 기준(4축 중 2개)을 그대로 적용합니다(외감령 §5② 단서).",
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
      hint: "간접보조금 포함 (사업별 1억 원 이상 → 정산보고서 검증 의무)",
      showWhen: (s) => s.recipientType !== "local_gov",
    },
    {
      type: "number",
      name: "nationalOrgTotal",
      label: "같은 회계연도 기관 합산 국고보조금 총액",
      unit: "억 원",
      placeholder: "예: 12",
      hint: "기관 합산 10억 원 이상 → 특정사업자 회계감사 의무 (비워두면 사업별 금액 사용)",
      showWhen: (s) => s.recipientType !== "local_gov",
    },
    {
      type: "number",
      name: "localProjectAmount",
      label: "단위 사업별 지방보조금 총액",
      unit: "억 원",
      placeholder: "예: 2.0",
      hint: "사업별 3억 원 이상 → 지방보조금 정산보고서 검증 의무",
      showWhen: (s) => s.recipientType !== "local_gov",
    },
    {
      type: "number",
      name: "localOrgTotal",
      label: "같은 회계연도 기관 합산 지방보조금 총액",
      unit: "억 원",
      placeholder: "예: 2.0",
      hint: "기관 합산 10억 원 이상 → 특정지방보조사업자 회계감사 의무 (비워두면 사업별 금액 사용)",
      showWhen: (s) => s.recipientType !== "local_gov",
    },
    {
      type: "number",
      name: "singleContractAmount",
      label: "단일 물품·용역 계약 추정가격 (선택)",
      unit: "만 원",
      inputMode: "numeric",
      placeholder: "예: 2800",
      hint: "추정가격 2,000만 원 초과 시 조달청·지자체 위탁 또는 나라장터(G2B) 계약 의무",
      showWhen: (s) => s.recipientType !== "local_gov",
    },
    {
      type: "checkbox",
      name: "includedInNationalVerification",
      label: "지방보조금이 국고보조금 정산검증 대상 사업에 이미 포함됨",
      hint: "포함된 경우 지방보조금 정산검증 중복이 면제됩니다(지방보조금법 §17② 단서).",
      showWhen: (s) => s.recipientType !== "local_gov",
    },
    {
      type: "checkbox",
      name: "otherLawAudited",
      label: "외감법 등 다른 법률 또는 조례에 따른 회계감사를 받고 있음",
      hint: "타법 감사보고서에 보조사업 감사의견을 포함해 제출하면 특정사업자 감사보고서를 갈음할 수 있습니다(§27조의2②).",
      showWhen: (s) => s.recipientType !== "local_gov",
    },
    {
      type: "checkbox",
      name: "priorSpecificAuditSubmitted",
      label: "2년 이상 계속 교부 특정사업자로 직전 회계연도 감사보고서를 이미 제출함",
      hint: "직전 회계연도 감사보고서를 제출한 경우 당해 연도 작성·제출 생략 가능(§27조의2① 단서).",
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
      hint: "외부감사 기준: 총자산 100억 원 이상 (상증령 §43③1호)",
    },
    {
      type: "number",
      name: "prevAssetsEval",
      label: "부동산 상증법 평가액 반영 총자산 (선택)",
      unit: "억 원",
      placeholder: "예: 115",
      hint: "보유 토지·건물의 기준시가·시가가 장부가보다 크면 큰 금액으로 판정",
    },
    {
      type: "number",
      name: "prevRevenue",
      label: "직전 사업연도 수입금액",
      unit: "억 원",
      placeholder: "예: 12",
      hint: "공익사업·수익사업 수입금액 (수입+출연 50억↑ 시 외부감사)",
    },
    {
      type: "number",
      name: "prevContribution",
      label: "직전 사업연도 출연받은 재산가액",
      unit: "억 원",
      placeholder: "예: 5",
      hint: "출연재산 단독 20억 원 이상 시 외부감사 의무",
    },
    {
      type: "number",
      name: "currAssets",
      label: "당기 말 총자산 (세무확인·공시 판정용, 선택)",
      unit: "억 원",
      placeholder: "비워두면 직전 총자산 적용",
      hint: "당기 총자산 5억↑ 또는 수입+출연 3억↑ 시 외부전문가 세무확인(2명↑)",
    },
    {
      type: "number",
      name: "currRevenuePlusContrib",
      label: "당기 (수입금액 + 출연재산) 합계 (선택)",
      unit: "억 원",
      placeholder: "비워두면 직전 합계 적용",
      hint: "표준서식 결산공시 및 외부전문가 세무확인 문턱(3억 원) 확인",
    },
    {
      type: "checkbox",
      name: "unspecifiedDonors",
      label: "불특정다수인으로부터 출연받은 공익법인 (1인+특수관계인 5% 미만)",
      hint: "외부전문가 세무확인 의무가 제외됩니다(상증령 §43②2호).",
    },
    {
      type: "checkbox",
      name: "baiAudited",
      label: "국가·지자체 출연 공익법인으로 당해 연도 감사원 회계검사 수감",
      hint: "감사원 회계검사를 받는 연도분은 외부전문가 세무확인이 제외됩니다(상증령 §43②3호).",
    },
    {
      type: "checkbox",
      name: "over5pctStock",
      label: "내국법인 의결권 주식 5% 초과 출연 공익법인 (상증령 §41조의2⑥)",
      hint: "해당 시 규모 미만·업종(종교·초중고) 외부감사 및 공시 제외 특례가 배제됩니다.",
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
    },
    {
      type: "number",
      name: "assetsBook",
      label: "직전 회계연도 말 장부상 총자산가액",
      unit: "억 원",
      placeholder: "예: 45",
      hint: "출연기관 기준: 총자산 100억 원 이상 (지방출자출연령 §14조의2)",
      showWhen: (s) => s.orgType === "contributed",
    },
    {
      type: "number",
      name: "assetsEval",
      label: "부동산 상증법 평가액 반영 총자산 (선택)",
      unit: "억 원",
      placeholder: "예: 110",
      hint: "보유 부동산의 상증세법 평가액이 장부가보다 크면 평가액 적용",
      showWhen: (s) => s.orgType === "contributed",
    },
    {
      type: "number",
      name: "annualRevenue",
      label: "직전 회계연도 결산서상 수익금액",
      unit: "억 원",
      placeholder: "예: 28",
      hint: "운영성과표 사업수익·손익계산서 영업수익 (기준 10억 원 이상)",
      showWhen: (s) => s.orgType === "contributed",
    },
    {
      type: "number",
      name: "assets",
      label: "직전 연도 말 자산총액 (출자기관)",
      unit: "억 원",
      placeholder: "예: 210",
      hint: "외감법 시행령 §5① 준용 (단독 500억 / 복수 120억)",
      showWhen: (s) => s.orgType === "invested",
    },
    {
      type: "number",
      name: "liabilities",
      label: "직전 연도 말 부채총액 (출자기관)",
      unit: "억 원",
      placeholder: "예: 85",
      hint: "복수 기준 70억 원 이상",
      showWhen: (s) => s.orgType === "invested",
    },
    {
      type: "number",
      name: "revenue",
      label: "직전 연도 매출액 (출자기관)",
      unit: "억 원",
      placeholder: "예: 135",
      hint: "단독 500억 / 복수 100억 원 이상",
      showWhen: (s) => s.orgType === "invested",
    },
    {
      type: "number",
      name: "employees",
      label: "직전 연도 말 종업원 수 (출자기관)",
      unit: "명",
      inputMode: "numeric",
      placeholder: "예: 62",
      hint: "복수 기준 100명 이상",
      showWhen: (s) => s.orgType === "invested",
    },
    {
      type: "number",
      name: "estimatedFee",
      label: "예상 감사보수 추정가격 (부가세 별도, 선택)",
      unit: "만 원",
      inputMode: "numeric",
      placeholder: "예: 1200",
      hint: "2,000만 원 이하 → 1인 견적 수의계약 가능(지방계약령 §30①2호)",
    },
  ],

  jiphap: [
    {
      type: "segment",
      name: "excludedBuilding",
      label: "타법 적용 제외 건물 여부 (집합건물법 §26조의2⑦)",
      defaultValue: "none",
      options: [
        { value: "none", label: "일반 집합건물 (지식산업센터·오피스텔·상가 등)" },
        { value: "mandatory_apt", label: "의무관리대상 공동주택·임대주택" },
        { value: "large_store", label: "유통산업발전법 대규모·준대규모점포" },
      ],
    },
    {
      type: "number",
      name: "units",
      label: "전유부분 수 (총 호실 수)",
      unit: "개",
      inputMode: "numeric",
      placeholder: "예: 180",
      hint: "150개 이상 매년 의무 / 50~149개 구분소유자 1/5 요구 시 의무",
      showWhen: (s) => s.excludedBuilding === "none",
    },
    {
      type: "number",
      name: "managementFee",
      label: "직전 회계연도 징수 관리비 (전기·수도 등 사용료 포함)",
      unit: "억 원",
      placeholder: "예: 6.5",
      hint: "사용료 포함 3억 원 이상(50~149호 3년 미수감 시 1억↑). 수선적립금과 각각 비교",
      showWhen: (s) => s.excludedBuilding === "none",
    },
    {
      type: "number",
      name: "repairReserve",
      label: "직전 회계연도 말 수선적립금 잔액",
      unit: "억 원",
      placeholder: "예: 1.8",
      hint: "잔액 3억 원 이상(50~149호 3년 미수감 시 1억↑). 관리비와 각각 비교",
      showWhen: (s) => s.excludedBuilding === "none",
    },
    {
      type: "checkbox",
      name: "hasManagementCommittee",
      label: "관리위원회가 구성되어 있음",
      hint: "관리위원회 구성 시 감사인 선임 및 추천 의뢰에 관리위원회 결의가 필수입니다(시행령 §6조의3①②).",
      showWhen: (s) => s.excludedBuilding === "none",
    },
    {
      type: "checkbox",
      name: "waiverResolved",
      label: "당해 연도 관리단집회에서 회계감사 미실시 결의 완료 (150호↑)",
      hint: "구분소유자 2/3 이상 및 의결권 2/3 이상 이중 결의 시 해당 연도에 한해 면제(법 §26조의2① 단서).",
      showWhen: (s) => s.excludedBuilding === "none",
    },
    {
      type: "checkbox",
      name: "unAudited3Years",
      label: "직전 회계연도 포함 3년 이상 외부 회계감사를 받지 않음 (50~149호)",
      hint: "50~149호에서 3년 이상 미수감 시 금액 기준이 3억 원에서 1억 원으로 낮아집니다(시행령 §6조의2②2호).",
      showWhen: (s) => s.excludedBuilding === "none",
    },
    {
      type: "checkbox",
      name: "ownerRequestOneFifth",
      label: "구분소유자 1/5 이상(점유자 대리 연서 포함)이 회계감사를 연서 요구함 (50~149호)",
      hint: "50~149호 요건 충족 건물에서 1/5 이상 연서 요구 시 회계감사 의무가 확정됩니다(법 §26조의2③).",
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
      hint: "300세대 이상, 또는 150세대 이상(승강기·중앙/지역난방·주상복합)은 의무관리대상",
    },
    {
      type: "checkbox",
      name: "hasElevator",
      label: "승강기 설치 단지 (150~299세대 의무관리대상 판정)",
      hint: "150세대 이상으로서 승강기가 설치된 공동주택은 의무관리대상입니다(법 §2①2호나목).",
    },
    {
      type: "checkbox",
      name: "hasCentralHeating",
      label: "중앙집중식 또는 지역난방 단지 (150~299세대 의무관리대상 판정)",
      hint: "150세대 이상 중앙·지역난방 단지는 의무관리대상입니다(법 §2①2호다목).",
    },
    {
      type: "checkbox",
      name: "isMixedUse",
      label: "주상복합 (건축법 §11 주택+주택 외 시설 동일 건축물, 주택 150세대↑)",
      hint: "주택이 150세대 이상인 주상복합은 의무관리대상입니다(법 §2①2호라목).",
    },
    {
      type: "checkbox",
      name: "convertedMandatory",
      label: "입주자등 동의로 의무관리대상 전환 신고 완료 (비의무 규모 단지)",
      hint: "150세대 미만 등도 입주자등 동의로 의무관리대상 전환 시 매년 회계감사 의무 적용(법 §2①2호마목).",
    },
    {
      type: "checkbox",
      name: "waiverConsent",
      label: "당해 연도 회계감사 생략 서면동의 확보 (300세대↑ 2/3 · 미만 과반수)",
      hint: "동의서에 미수감 사유를 명확히 기재하고 관리규약에 따라 보관해야 합니다(법 §26①·⑦·⑧).",
    },
    {
      type: "checkbox",
      name: "recommendRequestOneTenth",
      label: "입주자등 1/10 이상 연서로 감사인 추천 요구가 접수됨",
      hint: "입주자대표회의는 지자체장 또는 한국공인회계사회에 추천을 의뢰해 그중에서 선정해야 합니다(법 §26④).",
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

const state = {
  trackId: "oegam",
  valuesByTrack: Object.fromEntries(TRACKS.map((t) => [t.id, defaultValuesFor(t.id)])),
  lastResult: null,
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
  btnReset: document.getElementById("btn-reset"),
  resultSection: document.getElementById("result-section"),
  resBadge: document.getElementById("res-badge"),
  resMeta: document.getElementById("res-meta"),
  resHeadline: document.getElementById("res-headline"),
  resSummary: document.getElementById("res-summary"),
  btnCopy: document.getElementById("btn-copy"),
  btnPrint: document.getElementById("btn-print"),
  btnContact: document.getElementById("btn-contact"),
  copyFeedback: document.getElementById("copy-feedback"),
  resCriteria: document.getElementById("res-criteria"),
  resStatutes: document.getElementById("res-statutes"),
  resDeadlines: document.getElementById("res-deadlines"),
  resSanctions: document.getElementById("res-sanctions"),
  resNotesBox: document.getElementById("res-notes-box"),
  resNotes: document.getElementById("res-notes"),
  resChecklist: document.getElementById("res-checklist"),
  printDate: document.getElementById("print-date"),
};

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
      state.valuesByTrack[state.trackId] = {
        ...defaultValuesFor(state.trackId),
        ...preset.values,
      };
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
          renderFormFields();
          clearError();
        });
        seg.append(btn);
      }

      group.append(label, seg);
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
}

function showError(msg) {
  els.formError.textContent = msg;
  els.formError.hidden = false;
  els.resultSection.hidden = true;
}

function fillList(ul, items) {
  ul.replaceChildren();
  for (const item of items) {
    const li = document.createElement("li");
    li.textContent = item;
    ul.append(li);
  }
}

function renderResult(result, { scroll = false } = {}) {
  if (result.verdict === VERDICT.INVALID) {
    state.lastResult = null;
    showError(result.errors.join(" "));
    return;
  }

  clearError();
  state.lastResult = result;
  els.copyFeedback.textContent = "";

  const meta = VERDICT_META[result.verdict] || VERDICT_META[VERDICT.NOT_REQUIRED];
  els.resultSection.dataset.verdict = result.verdict;
  els.resBadge.className = `verdict-badge tone-${meta.tone}`;
  els.resBadge.textContent = result.verdictLabel;
  els.resMeta.textContent = `${result.trackTitle} · 기준일 ${result.asOfDate}`;
  els.resHeadline.textContent = result.headline;
  els.resSummary.textContent = result.summary;
  els.printDate.textContent = `${result.trackTitle} | 기준일 ${result.asOfDate}`;

  // 상담 연결 버튼 URL 설정 (폼 전송 없이 링크 이동만)
  const contactUrl = buildContactUrl(result.trackId);
  els.btnContact.href = contactUrl;

  // 기준별 체크 표
  els.resCriteria.replaceChildren();
  for (const row of result.criteria) {
    const tr = document.createElement("tr");

    const tdName = document.createElement("td");
    tdName.textContent = row.name;
    if (row.cite) {
      const cite = document.createElement("span");
      cite.className = "criteria-cite";
      cite.textContent = row.cite;
      tdName.append(cite);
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

  fillList(els.resStatutes, result.statutes);
  fillList(els.resDeadlines, result.deadlines);
  fillList(els.resSanctions, result.sanctions);

  if (result.notes && result.notes.length > 0) {
    fillList(els.resNotes, result.notes);
    els.resNotesBox.hidden = false;
  } else {
    els.resNotesBox.hidden = true;
  }

  fillList(els.resChecklist, result.checklist);

  els.resultSection.hidden = false;
  if (scroll) {
    els.resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function runEvaluation({ scroll = true } = {}) {
  const input = state.valuesByTrack[state.trackId];
  const result = evaluateTrack(state.trackId, input);
  renderResult(result, { scroll });
}

function syncUrlTrack(trackId) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("track", trackId);
    window.history.replaceState(null, "", url.toString());
  } catch {
    // file:// 환경 등 history.replaceState 미지원 시 무시
  }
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
  els.resultSection.hidden = true;
  els.copyFeedback.textContent = "";
  state.lastResult = null;

  if (updateUrl) syncUrlTrack(valid);
  if (focusTab) {
    const tab = document.getElementById(`tab-${valid}`);
    if (tab) tab.focus();
  }
}

async function copySummary() {
  if (!state.lastResult) return;
  const text = formatSummaryText(state.lastResult);
  if (!text) return;

  let copied = false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch {
    copied = false;
  }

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

  els.copyFeedback.textContent = copied
    ? "진단 결과 요약이 클립보드에 복사되었습니다."
    : "복사에 실패했습니다. 인쇄·PDF 저장 기능을 이용해 주세요.";
}

function init() {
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
      state.valuesByTrack[initialTrack] = {
        ...defaultValuesFor(initialTrack),
        ...presets[idx].values,
      };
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
    renderFormFields();
    clearError();
    els.resultSection.hidden = true;
    els.copyFeedback.textContent = "";
    state.lastResult = null;
  });

  els.btnCopy.addEventListener("click", copySummary);
  els.btnPrint.addEventListener("click", () => window.print());

  // 테스트·검수용 읽기 전용 헬퍼
  window.__selfcheckState = () => ({
    asOfDate: AS_OF_DATE,
    trackId: state.trackId,
    lastResult: state.lastResult,
    summaryText: state.lastResult ? formatSummaryText(state.lastResult) : "",
  });
}

init();
