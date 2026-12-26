import * as E from "./engine.js?v=20261226a";

const UI_SCHEMA_VERSION = "20261226a";
const VERSION_MESSAGE = "새 판본이 배포되어 화면과 계산 엔진의 판본이 일치하지 않습니다. 페이지를 새로고침한 뒤 다시 실행해 주세요.";

const FIELD_UI = {
  periodInputMode: { full: true, hint: "달력 날짜를 입력하면 2011.12.31 및 2019.12.31 경계를 기준으로 3개 구간 월수·일수가 자동 분할됩니다." },
  hireDate: { placeholder: "예: 2016-01-01", hint: "임원 취임일 (직원에서 임원 승진 시 퇴직금 중간정산을 받았다면 임원 취임일부터 기산, 서면-2024-원천-1030)" },
  retireDate: { placeholder: "예: 2026-12-31", hint: "현실적 퇴직일 (양편 산입 · 초일 산입)" },
  pre2012FullMonths: { unit: "개월", placeholder: "예: 0", hint: "2011.12.31 이전 만 근무개월수" },
  pre2012RemDays: { unit: "일", placeholder: "예: 0", hint: "1개월 미만 일수(1일 이상 시 소득세법 §22④1호에 따라 1개월로 절상)" },
  p1219FullMonths: { unit: "개월", placeholder: "예: 48", hint: "2012.01.01 ~ 2019.12.31 만 근무개월수 (최대 96개월)" },
  p1219RemDays: { unit: "일", placeholder: "예: 0", hint: "2012~2019 구간 1개월 미만 잔여일수 (0~30일)" },
  post2020FullMonths: { unit: "개월", placeholder: "예: 84", hint: "2020.01.01 이후 만 근무개월수" },
  post2020RemDays: { unit: "일", placeholder: "예: 0", hint: "2020.01.01 이후 1개월 미만 잔여일수 (0~30일)" },
  excludedMonths: { unit: "개월", placeholder: "예: 0", hint: "퇴직급여 산정에서 제외되는 기간(없으면 0). 소득세법 시행령 §105① 단서에 따라 퇴직소득세 근속연수에서만 빼고, 임원 한도 근무기간·법인 1배수 근속연수는 줄이지 않습니다." },

  pre2012Method: { full: true, hint: "2011.12.31 이전 취임 임원만 해당합니다. 2012.01.01 이후 신설된 정관 규정은 2011.12.31 퇴직 가정 선택법에 사용할 수 없습니다(원천세과-60)." },
  pre2012HypotheticalWon: { unit: "원", placeholder: "예: 150,000,000", hint: "2011.12.31 당시 이미 유효했던 정관·위임규정에 따라 2011.12.31 퇴직 가정 시 받을 금액" },

  salaryInputBasis: { full: true, hint: "구간 근무기간이 3년(36개월) 미만인 경우 '총급여 합계 입력'을 고르면 무보수 기간을 포함한 실제 근무월수(절상)로 나누어 정확히 연평균 환산합니다(서면-2023-법규소득-2095)." },
  pay2012_2019Input: { unit: "원", placeholder: "예: 120,000,000", hint: "2019.12.31 소급 3년(2017~2019) 연평균 총급여 또는 합계액 (2020년 이후 취임 시 0 입력)" },
  pay2020_plusInput: { unit: "원", placeholder: "예: 180,000,000", hint: "퇴직일 소급 3년 연평균 총급여 또는 합계액 (비과세 근로소득 및 법인령 §43 손금불산입 상여 제외)" },
  last1YrTotalSalaryWon: { unit: "원", placeholder: "예: 200,000,000", hint: "퇴직일 소급 직전 1년간 지급한 총급여 (정관 미비 시 법인령 §44④2호 1배수 손금한도 산정 기준)" },
  retireYearRegularSalaryWon: { unit: "원", placeholder: "예: 200,000,000", hint: "퇴직하는 과세연도(1.1~퇴직일) 기본 총급여 — 한도 초과 근로소득 전환분과 합산하여 한계세율을 계산합니다." },

  plannedSeveranceWon: { unit: "원", placeholder: "예: 660,000,000", hint: "주주총회·정관 규정에 따라 실제 지급하려는 임원 퇴직금 총액" },
  bylawStatus: { full: true, hint: "적격 정관을 선택해도 시뮬레이터 표에서 '정관 미비·부인 시 페널티(시나리오 ③)'가 항상 나란히 비교됩니다." },
  hasCustomBylawCap: { full: true, hint: "정관 규정상 계산된 한도보다 더 많은 퇴직위로금을 지급하는 경우 '예'를 선택해 정관 초과분 손금불산입을 함께 계산합니다." },
  customBylawCapWon: { unit: "원", placeholder: "예: 550,000,000", hint: "적격 정관·위임 규정 산식에 따른 법인세 손금산입 한도액" },

  personalDeductionWon: { unit: "원", placeholder: "예: 1,500,000", hint: "본인 기본공제 1,500,000원 + 부양가족·국민연금 등 종합소득공제 합계" },
  otherTaxCreditsWon: { unit: "원", placeholder: "예: 0", hint: "근로소득세액공제(자동 계산) 외 추가 세액공제 합계 (없으면 0)" },
  corpTaxableBeforeWon: { unit: "원", placeholder: "예: 300,000,000", hint: "퇴직금 손금불산입 가산 전 법인 과세표준 (2억 원 경계 등 누진세율 구간 교차 정밀 반영)" },
  isSmallRentalCorp: { full: true, hint: "소규모 부동산임대법인은 2억 원 이하 10% 구간 없이 200억 원 이하 단일 20%(지방세 포함 22%)가 적용됩니다." },
  isRealisticRetirement: { full: true, hint: "법정 사유 없는 재직 중 임원 중간정산은 가지급금(인정이자·지급이자 불산입) 중대 리스크 경보를 발동합니다." },
  roundingMode: { full: true, hint: "재무해결사 표준 원단위 반올림과 국고금관리법 §47 원천징수 서식 절사(결정세액 10원 미만 절사)를 모두 지원합니다." },
};

const FORM_SECTIONS = [
  {
    title: "1단계 · 임원 근무기간 및 2011년 말 이전 구간 설정",
    note: "소득세법 §22④1호(월 절상) · §48①(연 절상) · 법인규칙 §22⑤(월 미만 절사) 자동 분리",
    fields: [
      "periodInputMode",
      "hireDate",
      "retireDate",
      "pre2012FullMonths",
      "pre2012RemDays",
      "p1219FullMonths",
      "p1219RemDays",
      "post2020FullMonths",
      "post2020RemDays",
      "excludedMonths",
      "pre2012Method",
      "pre2012HypotheticalWon",
    ],
  },
  {
    title: "2단계 · 구간별 소급 3년 총급여 및 퇴직연도 급여",
    note: "모든 금액은 원 단위 정수 입력 (해당 구간 근무 없으면 0)",
    fields: [
      "salaryInputBasis",
      "pay2012_2019Input",
      "pay2020_plusInput",
      "last1YrTotalSalaryWon",
      "retireYearRegularSalaryWon",
    ],
  },
  {
    title: "3단계 · 지급예정 퇴직금 · 정관 규정 · 법인세 과세표준 설정",
    note: "정관 구비 vs 정관 미비 3대 시나리오 동시 대조",
    fields: [
      "plannedSeveranceWon",
      "bylawStatus",
      "hasCustomBylawCap",
      "customBylawCapWon",
      "personalDeductionWon",
      "otherTaxCreditsWon",
      "corpTaxableBeforeWon",
      "isSmallRentalCorp",
      "isRealisticRetirement",
      "roundingMode",
    ],
  },
];

const SPEC_MAP = Object.fromEntries(E.FIELD_SPECS.map((s) => [s.name, s]));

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

/** 입력 변경 시 결과 즉시 무효화 (stale 결과 노출 원천 차단) */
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

function buildDateField(spec, ui, fieldId) {
  const group = el("div", { class: ui.full ? "field-group full" : "field-group", dataset: { field: spec.name } });
  group.append(el("label", { class: "field-label", for: fieldId, text: spec.label }));
  const input = el("input", {
    type: "text",
    inputmode: "numeric",
    id: fieldId,
    name: spec.name,
    placeholder: ui.placeholder || "YYYY-MM-DD",
    autocomplete: "off",
  });
  input.value = state.values[spec.name] ?? "";
  input.addEventListener("input", () => {
    state.values[spec.name] = input.value.trim();
    onInputChanged();
  });
  group.append(
    el("div", { class: "input-wrap" }, [
      input,
      el("span", { class: "input-unit", text: "YYYY-MM-DD" }),
    ]),
    el("div", { class: "field-hint-row" }, [
      el("span", { class: "field-hint", text: ui.hint || "" }),
    ])
  );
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
      } else if (spec.kind === "date") {
        grid.append(buildDateField(spec, ui, fieldId));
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

  const badge = view.badge || { text: "계산 완료", tone: "ok" };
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
    result = E.evaluateRetirePaySim({ ...state.values, schemaVersion: UI_SCHEMA_VERSION });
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
    ? "시뮬레이션 요약이 클립보드에 복사되었습니다."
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

  window.__retirePaySimState = () => ({
    asOfDate: E.AS_OF_DATE,
    schemaVersion: UI_SCHEMA_VERSION,
    values: JSON.parse(JSON.stringify(state.values)),
    lastResult: state.lastResult,
    summaryText: state.lastResult ? E.formatSummaryText(state.lastResult) : "",
  });
}

init();
