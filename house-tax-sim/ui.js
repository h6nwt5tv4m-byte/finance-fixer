import {
  AS_OF_DATE,
  ENGINE_VERSION,
  MAX_SAFE_KRW,
  PRESETS,
  RELATIONSHIP_SPECS,
  calculateHouseTax,
  computeDebtSensitivity,
  divRoundHalfUp,
  formatBp5Pct,
  formatKoreanShort,
  formatKrw,
  formatSignedKrw,
} from "./calc-engine.js?v=20270102a";

const MONEY_KEYS = ["marketPrice", "assessedValue", "acqPrice", "expenses", "debt", "priorDeductionUsed"];

const STATUTE_LIST = [
  "지방세법 제7조제11항·제12항(배우자·직계존비속 부담부증여 유·무상 구분), 제10조의2(무상취득 시가인정액, 시가표준액 1억 원 이하 주택은 시가표준액 선택 가능 — 계산은 시가 기준), 제11조제1항제2호·제8호(무상 3.5% · 주택 유상 1~3%), 제13조의2제1항·제2항(다주택 유상 8·12% 및 조정지역 공시가 3억 이상 증여 12% 중과), 제151조제1항제1호(지방교육세)",
  "지방세법 시행령 제28조의3(1세대 기준), 제28조의4(주택 수 산정), 제28조의5(일시적 2주택 2년/3년 처분기한, 2026.9.30 개정·10.1 시행), 제28조의6(1세대 1주택자 배우자·직계 증여 중과 제외)",
  "농어촌특별세법 제4조제11호 및 같은 법 시행령 제4조제5항(전용 85㎡ 이하 서민주택 비과세), 제5조제1항제6호(85㎡ 초과 0.2%·0.6%·1.0%)",
  "소득세법 제55조제1항(6~45% 누진세율), 제88조제1호(부담부증여 채무액 양도)·제6호(1세대), 제89조제1항제3호(1세대 1주택 12억 비과세), 제95조제2항(장기보유특별공제 표1 최대 30%·표2 최대 80%, 2027.12.31까지 양도분), 제103조(기본공제 250만 원, 2027.1.1 이후 양도하는 장기거주주택은 2,500만 원), 제104조제1항·제7항(단기 60·70% 및 조정 다주택 +20·30%p 중과, 2027.1.1부터 제8항 대상 주택 가산세율 인하·제9항 보유 2년 미만 비교과세), 지방세법 제103조의3(개인지방소득세 10%, 2027.1.1부터 제11항 대상 주택 가산세율 인하)",
  "소득세법 시행령 제154조제1항(거주요건), 제155조제1항(일시적 2주택 2년/3년, 2026.10.1 시행), 제159조제1항(부담부증여 취득가액 안분), 제160조제1항(고가주택 안분), 제167조의3·제167조의10(다주택 중과 유예 2026.5.9 종료, 일시적 2주택은 제154조제1항 요건을 채운 주택만 중과 제외)",
  "상속세 및 증여세법 제26조·제56조(10~50% 증여세율), 제44조(양도 증여추정), 제47조제1항·제3항(채무 공제 및 가족 간 비인수 추정), 제53조(친족 증여재산공제), 제53조의2(혼인·출산 1억 공제), 제55조제2항(과세표준 50만 원 미만 과세최저한), 제69조제2항(신고세액공제 3%)",
];

const CAUTION_LIST = [
  "신고기한: 부담부증여는 취득세·양도소득세 예정신고·증여세 신고기한이 모두 취득일(증여일)이 속하는 달의 말일부터 3개월 이내(단, 일반 유상매매 취득세는 잔금일부터 60일 이내, 양도세 예정신고는 양도일 속한 달 말일부터 2개월 이내)입니다.",
  "사후관리: 가족 간 부담부증여는 등기 이후에도 국세청이 매년 채무 원리금·이자·월세 계좌 및 보증금 반환 자금출처를 사후 검증하므로 반드시 수증자 본인 소득·계좌로 관리해야 합니다.",
  "이월과세: 배우자·직계존비속으로부터 증여(부담부증여 순증여분 포함)받은 뒤 10년 이내 제3자에게 양도하면 증여자의 당초 취득가액으로 양도차익을 계산합니다(소득세법 §97조의2, 2026.1.1 이후 증여자 사망 시 배제 예외 확인).",
  "단수 처리: 본 도구는 조문 산식에 따라 1원 단위 사사오입 정수로 비교하며, 실제 납부서에서는 세목별로 10원 미만 끝수가 절사됩니다(국고금 관리법 §47① · 지방세기본법 §59).",
  "2027년 양도분 개정(소득세법 2026.12.22·지방세법 2026.12.31 공포): 양도·증여 기준 연도를 2026년으로 두면 2026년 양도 기준으로 계산합니다. 2027.1.1 이후 양도분(2026.5.10~12.31 양도분 중 2027.1.1 이후 예정·확정신고분 포함)은 조정대상지역 다주택 중 시행령이 정하는 주택이면 가산세율이 +5%p(입주권·분양권을 합쳐 3주택 이상이면 +10%p), 2028년 양도분은 +10%p(+15%p)로 낮아지고(소득세법 제104조제8항, 개인지방소득세는 지방세법 시행령이 정하는 주택이면 같은 양도분이 +0.5%p(+1%p), 2028년 양도분이 +1%p(+1.5%p)로 지방세법 제103조의3제11항·부칙 제10조, 대상 주택 범위는 시행령 확정 뒤 반영), 1세대 1주택으로 10년 이상 거주한 양도가액 30억 원 이하 주택을 2027.1.1 이후 특수관계인이 아닌 사람에게 양도하면 기본공제가 2,500만 원입니다(제103조제1항 단서. 기준 연도를 2027년으로 고르면 일반양도(A안)에 반영하고, 가산세율 인하는 반영하지 않습니다).",
  "2028년 양도분 개정(2026.12.22 공포): 2028.1.1 이후 양도하는 주택은 장기보유특별공제가 장기거주 소득공제로 바뀝니다(소득세법 제95조). 2028년 양도분은 일반 주택이 보유(최대 15%)와 거주(최대 30%) 중 높은 공제율, 1세대 1주택이 보유(최대 20%)와 거주(최대 60%)의 합계이고, 2029년부터는 거주기간만으로 계산합니다(일반 주택 최대 30%, 1세대 1주택 최대 80%, 공제 한도 10억 원·2028년은 20억 원). 본 계산의 표1·표2 공제율은 2027.12.31까지 양도분 기준입니다.",
];

const state = {
  unitScale: 10_000, // 기본 만 원 단위 (10,000원), 1로 전환 시 원 단위
  segValues: {
    transferYear: 2026,
    roundingMode: "standard_round",
    saleToNonRelatedParty: false,
    skipSurchargeExempt: false,
    regulatedZone: true,
    over85Sqm: false,
    donorHomes: 1,
    regulatedAtAcq: true,
    donorTempTwoHome: false,
    recipientSameHousehold: false,
    recipientSameHouseholdAcq: false,
    cgtHeavyExempt: false,
    marriageChildbirthDeduction: false,
    applyFilingCredit: true,
    acquirerPriorHomes: 0,
    acquirerTempTwoHome: false,
    priorHomeRegulated: true,
    debtAssumptionProven: true,
    acquirerDebtProof: true,
  },
  lastRelationship: "lineal_ascendant_adult",
  lastResult: null,
  lastSummaryText: "",
  renderSeq: 0,
};

const MINOR_CHILD_REL = "lineal_ascendant_minor";

const $ = (id) => document.getElementById(id);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

/**
 * 숫자 문자열 엄격 파싱 (쉼표·공백만 제거 후 순수 십진 정수만 허용 — 음수·소수·지수·HTML 태그 즉시 거부)
 */
function parseStrictUint(rawStr) {
  if (typeof rawStr !== "string") return { empty: true };
  const cleaned = rawStr.replace(/[,\s]/g, "");
  if (cleaned === "") return { empty: true };
  if (!/^\d+$/.test(cleaned)) {
    return { error: "숫자(0 이상의 정수)만 입력해 주세요." };
  }
  try {
    return { big: BigInt(cleaned) };
  } catch {
    return { error: "유효한 정수가 아닙니다." };
  }
}

function formatInputWithCommas(bigVal) {
  return bigVal.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function updateMoneyReadout(key) {
  const inp = $(`inp-${key}`);
  const out = $(`read-${key}`);
  if (!inp || !out) return;
  const parsed = parseStrictUint(inp.value);
  if (parsed.empty || parsed.error) {
    out.textContent = "";
    return;
  }
  const krwBig = parsed.big * BigInt(state.unitScale);
  if (krwBig > BigInt(MAX_SAFE_KRW)) {
    out.textContent = "입력 한도 초과";
    return;
  }
  const krwNum = Number(krwBig);
  out.textContent = krwNum === 0 ? "0원" : `= ${formatKoreanShort(krwNum)} (${formatKrw(krwNum)})`;
}

function setSegGroupValue(groupId, stateKey, value, parseFn) {
  const group = $(groupId);
  if (!group) return;
  state.segValues[stateKey] = value;
  for (const btn of group.querySelectorAll(".seg-btn")) {
    const btnVal = parseFn(btn.dataset.val);
    btn.setAttribute("aria-pressed", String(btnVal === value));
  }
}

/**
 * 관계가 미성년 자녀로 바뀌면 양도세·취득세 모두 '같은 세대'를 기본값으로 둔다
 * (미성년자는 따로 1세대를 구성할 수 없다 — 소득세법 시행령 §152조의3, 지방세법 시행령 §28조의3②1호 단서).
 * 미성년 자녀에서 다른 관계로 바뀌면 '별도 세대' 기본값으로 되돌린다. 그 밖의 관계끼리 바꿀 때는 사용자의 선택을 둔다.
 */
function syncSameHouseholdDefault() {
  const rel = $("sel-relationship").value;
  const isMinor = rel === MINOR_CHILD_REL;
  const wasMinor = state.lastRelationship === MINOR_CHILD_REL;
  if (isMinor !== wasMinor) {
    setSegGroupValue("seg-recipientSameHousehold", "recipientSameHousehold", isMinor, (v) => v === "true");
    setSegGroupValue("seg-recipientSameHouseholdAcq", "recipientSameHouseholdAcq", isMinor, (v) => v === "true");
  }
  state.lastRelationship = rel;
}

/**
 * 결과에 붙이는 세대 표시. 양도세(소득세법 §88 6호)와 취득세(지방세법 시행령 §28조의3)는 세대를 따로 판정하므로 갈리면 세목을 밝힌다.
 */
function sameHouseholdLabel(inp) {
  if (inp.recipientSameHousehold && inp.recipientSameHouseholdAcq) return "·같은 세대";
  if (inp.recipientSameHousehold) return "·양도세 기준 같은 세대";
  if (inp.recipientSameHouseholdAcq) return "·취득세 기준 같은 세대";
  return "";
}

/** 보유·거주기간 입력 칸의 현재 값(0~100 정수). 비었거나 잘못된 값이면 null */
function readYearField(key) {
  const node = $(`inp-${key}`);
  if (!node) return null;
  const parsed = parseStrictUint(node.value);
  if (parsed.empty || parsed.error || parsed.big > 100n) return null;
  return Number(parsed.big);
}

/** 1세대 1주택 비과세의 보유·거주 요건(소득세법 시행령 §154①) 충족 여부 */
function meetsOneHomeYearTest(holdingYears, residenceYears, regulatedAtAcq) {
  if (holdingYears === null || residenceYears === null) return false;
  return holdingYears >= 2 && (!regulatedAtAcq || residenceYears >= 2);
}

function syncConditionalFields() {
  const rel = $("sel-relationship").value;
  const relSpec = RELATIONSHIP_SPECS[rel] || RELATIONSHIP_SPECS.lineal_ascendant_adult;
  const isSpouse = rel === "spouse";
  const sv = state.segValues;

  // 배우자는 항상 동일 1세대이므로 세대 내 이전에서 일시적 2주택 양도세·취득세 특례가 성립할 수 없다
  const showDonorTemp2 = !isSpouse && sv.donorHomes === 2;
  $("grp-donorTempTwoHome").hidden = !showDonorTemp2;

  const showAcqTemp2 = !isSpouse && sv.regulatedZone && sv.acquirerPriorHomes === 1;
  // 같은 세대원에게 넘기면 일시적 2주택 특례가 적용되지 않는다(친족 외 타인은 세대 구성원이 될 수 없어 묻지 않는다).
  // 양도세와 취득세는 세대 판정 기준이 달라 세목별로 따로 묻는다.
  const showSameHousehold = rel !== "non_relative" && showDonorTemp2 && sv.donorTempTwoHome;
  $("grp-recipientSameHousehold").hidden = !showSameHousehold;
  $("grp-recipientSameHouseholdAcq").hidden = !(rel !== "non_relative" && showAcqTemp2 && sv.acquirerTempTwoHome);

  // 일시적 2주택은 비과세 요건(보유 2년, 취득 당시 조정대상지역이면 원칙적으로 거주 2년)을 채운 경우에만 중과에서 빠진다
  const donorTemp2Exempt =
    showDonorTemp2 &&
    sv.donorTempTwoHome &&
    !(showSameHousehold && sv.recipientSameHousehold) &&
    meetsOneHomeYearTest(readYearField("holdingYears"), readYearField("residenceYears"), sv.regulatedAtAcq);
  const showCgtExempt = sv.regulatedZone && sv.donorHomes >= 2 && !donorTemp2Exempt;
  $("grp-cgtHeavyExempt").hidden = !showCgtExempt;

  $("grp-marriageDed").hidden = !relSpec.allowsMarriageDeduction;
  if ($("grp-skipSurchargeExempt")) {
    $("grp-skipSurchargeExempt").hidden = !relSpec.isGenerationSkip;
  }
  if ($("grp-saleToNonRelatedParty")) {
    $("grp-saleToNonRelatedParty").hidden = !(sv.transferYear === 2027 && rel !== "non_relative" && sv.donorHomes === 1);
  }

  $("grp-acquirerTempTwoHome").hidden = !showAcqTemp2;

  // 종전주택 지역 입력은 취득자 쪽 처분기한 안내에만 쓴다(양도자 쪽은 이 주택이 종전주택)
  $("grp-priorHomeRegulated").hidden = !(showAcqTemp2 && sv.acquirerTempTwoHome);

  $("grp-debtProven").hidden = !relSpec.isImmediateFamily;
  $("grp-acquirerDebtProof").hidden = !(relSpec.isImmediateFamily && sv.debtAssumptionProven);
}

/**
 * 입력 변경 시 기존 계산 결과를 즉시 무효화하고 결과 DOM을 완전히 삭제하여 화면·인쇄 유출을 원천 차단한다.
 */
function invalidateResult(showStaleNotice = true) {
  const hadResult = state.lastResult !== null;
  state.lastResult = null;
  state.lastSummaryText = "";
  state.renderSeq += 1;

  const resSec = $("result-section");
  if (resSec) {
    resSec.hidden = true;
    resSec.replaceChildren();
  }
  document.body.classList.remove("has-result");

  const errBox = $("form-error");
  if (errBox) {
    errBox.hidden = true;
    errBox.replaceChildren();
  }

  const stale = $("stale-banner");
  if (stale) {
    stale.hidden = !(showStaleNotice && hadResult);
  }
}

function showFormErrors(errors) {
  const errBox = $("form-error");
  errBox.replaceChildren();
  if (!errors || errors.length === 0) {
    errBox.hidden = true;
    return;
  }
  const ul = el("ul");
  for (const msg of errors) {
    ul.appendChild(el("li", null, msg));
  }
  errBox.appendChild(ul);
  errBox.hidden = false;
}

function collectFormInput() {
  const errors = [];
  const moneyValues = {};
  const labels = {
    marketPrice: "시가 · 거래(평가)가액",
    assessedValue: "시가표준액(공시가격)",
    acqPrice: "당초 취득가액",
    expenses: "자본적지출 · 필요경비 합계",
    debt: "수증자 인수 채무액",
    priorDeductionUsed: "10년 내 기사용 증여재산공제액",
  };

  for (const key of MONEY_KEYS) {
    const raw = $(`inp-${key}`).value;
    const parsed = parseStrictUint(raw);
    if (parsed.empty) {
      errors.push(`${labels[key]} 칸을 입력해 주세요 (없으면 0 입력).`);
      continue;
    }
    if (parsed.error) {
      errors.push(`${labels[key]}: ${parsed.error}`);
      continue;
    }
    const krwBig = parsed.big * BigInt(state.unitScale);
    if (krwBig > BigInt(MAX_SAFE_KRW)) {
      errors.push(`${labels[key]}: 계산 허용 최대 금액을 초과했습니다.`);
      continue;
    }
    moneyValues[key] = Number(krwBig);
  }

  const yearFields = [
    ["holdingYears", "보유기간(만 연수)"],
    ["residenceYears", "실거주기간(만 연수)"],
  ];
  const yearValues = {};
  for (const [key, label] of yearFields) {
    const parsed = parseStrictUint($(`inp-${key}`).value);
    if (parsed.empty) {
      errors.push(`${label} 칸을 입력해 주세요 (1년 미만이면 0 입력).`);
      continue;
    }
    if (parsed.error) {
      errors.push(`${label}: ${parsed.error}`);
      continue;
    }
    if (parsed.big > 100n) {
      errors.push(`${label}: 0 이상 100 이하의 정수로 입력해 주세요.`);
      continue;
    }
    yearValues[key] = Number(parsed.big);
  }

  const sv = state.segValues;
  if (errors.length === 0 && sv.regulatedZone && moneyValues.assessedValue <= 0) {
    errors.push("조정대상지역 주택은 증여취득세 12% 중과 판정(공시가격 3억 이상)을 위해 시가표준액(공시가격)을 0보다 크게 입력해 주세요.");
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const rel = $("sel-relationship").value;
  const relSpec = RELATIONSHIP_SPECS[rel];
  if (!relSpec) {
    return { ok: false, errors: ["관계 구분을 다시 선택해 주세요."] };
  }

  const isSpouse = rel === "spouse";
  const effDonorTemp2 = !isSpouse && sv.donorHomes === 2 ? sv.donorTempTwoHome : false;
  const effAcqTemp2 = !isSpouse && sv.regulatedZone && sv.acquirerPriorHomes === 1 ? sv.acquirerTempTwoHome : false;
  // 화면에 보이는 칸의 값만 넘긴다(숨은 칸에 남은 선택은 계산·표시에 쓰지 않는다).
  // 취득세 기준을 묻지 않은 경우에는 값을 비워 엔진이 양도세 기준 답을 따르게 한다(취득세 주택 수 확인 안내에만 쓰인다).
  const effSameHousehold = effDonorTemp2 && rel !== "non_relative" ? sv.recipientSameHousehold : false;
  const effSameHouseholdAcq = effAcqTemp2 && rel !== "non_relative" ? sv.recipientSameHouseholdAcq : undefined;
  const donorTemp2Exempt =
    effDonorTemp2 &&
    !effSameHousehold &&
    meetsOneHomeYearTest(yearValues.holdingYears, yearValues.residenceYears, sv.regulatedAtAcq);

  const payload = {
    marketPrice: moneyValues.marketPrice,
    assessedValue: moneyValues.assessedValue,
    acqPrice: moneyValues.acqPrice,
    expenses: moneyValues.expenses,
    debt: moneyValues.debt,
    relationship: rel,
    priorDeductionUsed: moneyValues.priorDeductionUsed,
    marriageChildbirthDeduction: relSpec.allowsMarriageDeduction ? sv.marriageChildbirthDeduction : false,
    applyFilingCredit: sv.applyFilingCredit,
    regulatedZone: sv.regulatedZone,
    regulatedAtAcq: sv.regulatedAtAcq,
    over85Sqm: sv.over85Sqm,
    donorHomes: sv.donorHomes,
    donorTempTwoHome: effDonorTemp2,
    recipientSameHousehold: effSameHousehold,
    recipientSameHouseholdAcq: effSameHouseholdAcq,
    cgtHeavyExempt:
      sv.regulatedZone && sv.donorHomes >= 2 && !donorTemp2Exempt
        ? sv.cgtHeavyExempt
        : false,
    holdingYears: yearValues.holdingYears,
    residenceYears: yearValues.residenceYears,
    acquirerPriorHomes: sv.acquirerPriorHomes,
    acquirerTempTwoHome: effAcqTemp2,
    priorHomeRegulated: sv.priorHomeRegulated,
    debtAssumptionProven: relSpec.isImmediateFamily ? sv.debtAssumptionProven : true,
    acquirerDebtProof: relSpec.isImmediateFamily && sv.debtAssumptionProven ? sv.acquirerDebtProof : true,
    transferYear: sv.transferYear,
    roundingMode: sv.roundingMode,
    saleToNonRelatedParty: sv.transferYear === 2027 && rel !== "non_relative" && sv.donorHomes === 1 ? sv.saleToNonRelatedParty : false,
    skipSurchargeExempt: relSpec.isGenerationSkip ? sv.skipSurchargeExempt : false,
  };

  return { ok: true, payload };
}

function buildPlainSummary(res) {
  const inp = res.input;
  const relSpec = RELATIONSHIP_SPECS[inp.relationship];
  const sA = res.strategies.sale;
  const sB = res.strategies.gift;
  const sC = res.strategies.burdened;
  const cmp = res.comparison;

  const lines = [
    `[재무해결사 다주택 3세목 비교 요약 | 법령 기준일 ${res.asOfDate}]`,
    `- 조건: 시가 ${formatKrw(inp.marketPrice)} / 공시가 ${formatKrw(inp.assessedValue)} / 취득가 ${formatKrw(inp.acqPrice)} / 인수채무 ${formatKrw(inp.debt)}`,
    `- 세대: ${inp.regulatedZone ? "조정대상지역" : "비조정지역"} / ${inp.over85Sqm ? "85㎡ 초과" : "85㎡ 이하"} / 양도자 ${inp.donorHomes >= 3 ? "3주택+" : `${inp.donorHomes}주택`}(보유 ${inp.holdingYears}년·거주 ${inp.residenceYears}년) → ${relSpec.shortLabel}${sameHouseholdLabel(inp)}(기존 ${inp.acquirerPriorHomes >= 3 ? "3주택+" : `${inp.acquirerPriorHomes}주택`})`,
    `- 판정: ${cmp.bestLabel} (최저 총세액 ${formatKrw(cmp.minTotalTax)})`,
    `  (A) 일반양도(매매): 총 ${formatKrw(sA.totalTax)} (양도세 ${formatKrw(sA.cgt.totalCgt)} + 취득세 ${formatKrw(sA.acquisition.totalAcqTax)})`,
    `  (B) 단순증여      : 총 ${formatKrw(sB.totalTax)} (증여세 ${formatKrw(sB.giftTax.finalGiftTax)} + 취득세 ${formatKrw(sB.acquisition.totalAcqTax)})`,
    `  (C) 부담부증여    : 총 ${formatKrw(sC.totalTax)} (양도세 ${formatKrw(sC.cgt.totalCgt)} + 증여세 ${formatKrw(sC.giftTax.finalGiftTax)} + 취득세 ${formatKrw(sC.acquisition.totalAcqTax)})`,
    `- 단순증여 대비 부담부증여 절세액: ${formatSignedKrw(cmp.burdenedVsGiftSaving)}`,
    `※ 본 결과는 2026-12-26 시행 법령 기준 사전 시뮬레이션이며 세무신고 확정용이 아닙니다.`,
  ];
  return lines.join("\n");
}

function createLedgerTable(headers, rowsData) {
  const wrap = el("div", "table-wrap");
  const table = el("table", "ledger-table");
  const thead = el("thead");
  const trHead = el("tr");
  for (const h of headers) {
    const th = el("th", h.num ? "num" : "", h.label);
    th.scope = "col";
    trHead.appendChild(th);
  }
  thead.appendChild(trHead);
  table.appendChild(thead);

  const tbody = el("tbody");
  for (const r of rowsData) {
    const tr = el("tr", r.rowClass || "");
    r.cells.forEach((cell, idx) => {
      const isNum = headers[idx]?.num;
      const td = el("td", isNum ? "num" : "");
      if (idx > 0 && headers[idx]?.label) {
        td.setAttribute("data-label", headers[idx].label);
      }
      if (cell && typeof cell === "object" && !Array.isArray(cell)) {
        td.appendChild(document.createTextNode(String(cell.text ?? "")));
        if (cell.note) {
          td.appendChild(el("span", "cell-note", cell.note));
        }
      } else {
        td.textContent = String(cell ?? "");
      }
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  wrap.appendChild(table);
  return wrap;
}

function applyInputObjectToForm(inp) {
  for (const key of MONEY_KEYS) {
    const valBig = BigInt(inp[key]);
    const scaled =
      state.unitScale === 10_000 && valBig % 10_000n === 0n ? valBig / 10_000n : valBig;
    if (state.unitScale === 10_000 && valBig % 10_000n !== 0n) {
      setUnitMode(1, false);
      $(`inp-${key}`).value = formatInputWithCommas(valBig);
    } else {
      $(`inp-${key}`).value = formatInputWithCommas(scaled);
    }
    updateMoneyReadout(key);
  }
  $("inp-holdingYears").value = String(inp.holdingYears);
  $("inp-residenceYears").value = String(inp.residenceYears);
  $("sel-relationship").value = inp.relationship;
  state.lastRelationship = inp.relationship;

  setSegGroupValue("seg-regulatedZone", "regulatedZone", inp.regulatedZone, (v) => v === "true");
  setSegGroupValue("seg-over85Sqm", "over85Sqm", inp.over85Sqm, (v) => v === "true");
  setSegGroupValue("seg-donorHomes", "donorHomes", Math.min(3, inp.donorHomes), Number);
  setSegGroupValue("seg-regulatedAtAcq", "regulatedAtAcq", inp.regulatedAtAcq, (v) => v === "true");
  setSegGroupValue("seg-donorTempTwoHome", "donorTempTwoHome", inp.donorTempTwoHome, (v) => v === "true");
  setSegGroupValue(
    "seg-recipientSameHousehold",
    "recipientSameHousehold",
    // 입력에 없으면 엔진과 같은 기본값(미성년 자녀는 같은 세대, 그 밖은 별도 세대)
    inp.recipientSameHousehold === undefined
      ? inp.relationship === MINOR_CHILD_REL
      : inp.recipientSameHousehold === true,
    (v) => v === "true"
  );
  setSegGroupValue(
    "seg-recipientSameHouseholdAcq",
    "recipientSameHouseholdAcq",
    // 입력에 없으면 엔진과 같이 양도세 기준 값을 따른다
    inp.recipientSameHouseholdAcq === undefined
      ? state.segValues.recipientSameHousehold
      : inp.recipientSameHouseholdAcq === true,
    (v) => v === "true"
  );
  setSegGroupValue("seg-cgtHeavyExempt", "cgtHeavyExempt", inp.cgtHeavyExempt, (v) => v === "true");
  setSegGroupValue(
    "seg-marriageDed",
    "marriageChildbirthDeduction",
    inp.marriageChildbirthDeduction,
    (v) => v === "true"
  );
  setSegGroupValue("seg-filingCredit", "applyFilingCredit", inp.applyFilingCredit, (v) => v === "true");
  setSegGroupValue("seg-acquirerPriorHomes", "acquirerPriorHomes", Math.min(3, inp.acquirerPriorHomes), Number);
  setSegGroupValue("seg-acquirerTempTwoHome", "acquirerTempTwoHome", inp.acquirerTempTwoHome, (v) => v === "true");
  setSegGroupValue("seg-priorHomeRegulated", "priorHomeRegulated", inp.priorHomeRegulated, (v) => v === "true");
  setSegGroupValue("seg-debtProven", "debtAssumptionProven", inp.debtAssumptionProven, (v) => v === "true");
  setSegGroupValue("seg-acquirerDebtProof", "acquirerDebtProof", inp.acquirerDebtProof, (v) => v === "true");
  setSegGroupValue("seg-transferYear", "transferYear", inp.transferYear === 2027 ? 2027 : 2026, Number);
  setSegGroupValue("seg-roundingMode", "roundingMode", inp.roundingMode === "nts_trunc" ? "nts_trunc" : "standard_round", String);
  setSegGroupValue("seg-saleToNonRelatedParty", "saleToNonRelatedParty", inp.saleToNonRelatedParty === true, (v) => v === "true");
  setSegGroupValue("seg-skipSurchargeExempt", "skipSurchargeExempt", inp.skipSurchargeExempt === true, (v) => v === "true");

  syncConditionalFields();
}

function renderResult(res) {
  const resSec = $("result-section");
  resSec.replaceChildren();
  $("stale-banner").hidden = true;
  showFormErrors([]);

  state.lastResult = res;
  state.lastSummaryText = buildPlainSummary(res);
  state.renderSeq += 1;
  const currentSeq = state.renderSeq;

  const inp = res.input;
  const relSpec = RELATIONSHIP_SPECS[inp.relationship];
  const sA = res.strategies.sale;
  const sB = res.strategies.gift;
  const sC = res.strategies.burdened;
  const cmp = res.comparison;

  // 1. 상단 판정 배지 · 헤드라인
  const top = el("div", "verdict-top");
  const badge = el("span", cmp.isTie ? "verdict-badge tie" : "verdict-badge", cmp.bestLabel);
  const meta = el("span", "verdict-meta", `법령 기준일 ${res.asOfDate} · 엔진 ${res.engineVersion}`);
  top.append(badge, meta);

  let headlineText;
  if (inp.debt === 0) {
    headlineText =
      sA.totalTax < sB.totalTax
        ? `채무 0원 기준 일반양도(A안)가 단순증여보다 ${formatKrw(sB.totalTax - sA.totalTax)} 낮습니다`
        : sB.totalTax < sA.totalTax
        ? `채무 0원 기준 단순증여(B안)가 일반양도보다 ${formatKrw(sA.totalTax - sB.totalTax)} 낮습니다`
        : "일반양도(A안)와 단순증여(B안)의 총 세부담이 같습니다";
  } else if (cmp.burdenedVsGiftSaving > 0) {
    headlineText = `부담부증여(C안)가 단순증여(B안)보다 ${formatKrw(cmp.burdenedVsGiftSaving)} 절세됩니다`;
  } else if (cmp.burdenedVsGiftSaving < 0) {
    headlineText = `단순증여(B안)가 부담부증여(C안)보다 ${formatKrw(-cmp.burdenedVsGiftSaving)} 유리합니다`;
  } else {
    headlineText = "부담부증여(C안)와 단순증여(B안)의 총 세부담이 정확히 같습니다";
  }

  const headline = el("h2", "verdict-headline", headlineText);
  const summary = el(
    "p",
    "verdict-summary",
    `3전략 중 최저 총 세부담은 ${formatKrw(cmp.minTotalTax)}(${cmp.bestLabel})입니다. 일반양도(A안) 선택 시 매수자의 자금출처 및 실거래 대금 이체 증빙이 필요하며, 부담부증여(C안)는 수증자의 채무 자력 상환 사후관리가 뒤따릅니다.`
  );

  // 확정 입력 스냅샷 바
  const snap = el("div", "snapshot-bar");
  const snapItems = [
    `시가 ${formatKrw(inp.marketPrice)}`,
    `공시가 ${formatKrw(inp.assessedValue)}`,
    `취득가 ${formatKrw(inp.acqPrice)} (경비 ${formatKrw(inp.expenses)})`,
    `인수채무 ${formatKrw(inp.debt)}`,
    `${inp.regulatedZone ? "조정대상지역" : "비조정지역"} · ${inp.over85Sqm ? "85㎡ 초과" : "85㎡ 이하"}`,
    `양도자 ${inp.donorHomes >= 3 ? "3주택+" : `${inp.donorHomes}주택`}(보유 ${inp.holdingYears}년·거주 ${inp.residenceYears}년)`,
    `수증·매수자 ${relSpec.shortLabel}${sameHouseholdLabel(inp)}(기존 ${inp.acquirerPriorHomes >= 3 ? "3주택+" : `${inp.acquirerPriorHomes}주택`})`,
  ];
  for (const txt of snapItems) {
    snap.appendChild(el("span", null, txt));
  }

  // 액션 버튼
  const actions = el("div", "result-actions");
  const btnCopy = el("button", "btn-secondary", "결과 요약 복사");
  btnCopy.type = "button";
  btnCopy.id = "btn-copy-summary";
  const btnPrint = el("button", "btn-secondary", "인쇄 · PDF 결과서 저장");
  btnPrint.type = "button";
  btnPrint.id = "btn-print-result";
  const copyFeedback = el("span", "copy-feedback");
  copyFeedback.id = "copy-feedback";
  copyFeedback.setAttribute("role", "status");

  btnCopy.addEventListener("click", async () => {
    const textToCopy = state.lastSummaryText;
    if (!textToCopy || state.renderSeq !== currentSeq) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      if (state.renderSeq === currentSeq) {
        copyFeedback.textContent = "클립보드에 요약이 복사되었습니다.";
      }
    } catch {
      if (state.renderSeq === currentSeq) {
        copyFeedback.textContent = "브라우저 권한으로 자동 복사가 제한되어 인쇄·PDF 저장을 이용해 주세요.";
      }
    }
  });

  btnPrint.addEventListener("click", () => {
    if (state.renderSeq === currentSeq && state.lastResult) {
      window.print();
    }
  });

  const btnContact = el("a", "btn-brass", "재무해결사 세무 상담 연결");
  btnContact.id = "btn-contact";
  btnContact.href = "/contact/apply/?topic=%EC%84%B8%EB%AC%B4+%EC%83%81%EB%8B%B4&utm_source=house-tax-sim";

  actions.append(btnCopy, btnPrint, btnContact, copyFeedback);
  resSec.append(top, headline, summary, snap, actions);

  // 2. 3대 전략 비교 요약 카드
  const cardBlock = el("div", "result-block");
  cardBlock.appendChild(el("h3", null, "3대 전략 총 세부담 요약 카드"));
  const cardGrid = el("div", "strategy-grid");

  const cardConfigs = [
    {
      strat: sA,
      title: "(A) 일반양도 · 유상매매",
      sub: `양도자 양도세 ${formatKoreanShort(sA.cgt.totalCgt)} + 매수자 취득세 ${formatKoreanShort(sA.acquisition.totalAcqTax)}`,
    },
    {
      strat: sB,
      title: "(B) 단순증여",
      sub: `수증자 증여세 ${formatKoreanShort(sB.giftTax.finalGiftTax)} + 수증자 취득세 ${formatKoreanShort(sB.acquisition.totalAcqTax)}`,
    },
    {
      strat: sC,
      title: "(C) 부담부증여",
      sub: `양도 ${formatKoreanShort(sC.cgt.totalCgt)} + 증여 ${formatKoreanShort(sC.giftTax.finalGiftTax)} + 취득 ${formatKoreanShort(sC.acquisition.totalAcqTax)}`,
    },
  ];

  for (const cfg of cardConfigs) {
    const isOpt = cmp.bestStrategyIds.includes(cfg.strat.id);
    const card = el("article", isOpt ? "strategy-card optimal" : "strategy-card");
    const head = el("div", "strategy-card-head");
    head.appendChild(el("span", "strategy-title", cfg.title));
    const effPct = (cfg.strat.effectiveRateBp / 100).toFixed(2);
    head.appendChild(el("span", "strategy-tag", isOpt ? `최저 · 실효 ${effPct}%` : `실효 ${effPct}%`));
    card.appendChild(head);
    card.appendChild(el("div", "strategy-value", formatKrw(cfg.strat.totalTax)));
    card.appendChild(el("div", "strategy-sub", cfg.sub));
    cardGrid.appendChild(card);
  }
  cardBlock.appendChild(cardGrid);
  resSec.appendChild(cardBlock);

  // 3. 세목별 상세 산출 명세 비교표
  const tableBlock = el("div", "result-block");
  tableBlock.appendChild(el("h3", null, "세목별 상세 과세표준 · 세액 산출 비교표"));

  const cgtRateNote = (c) => {
    if (c.transferValue === 0) return "채무인수 없음";
    if (c.oneHomeExempt && c.taxableGain === 0) return "1세대 1주택 12억 이하 비과세";
    if (c.shortTermApplied) return `단기보유 ${c.shortTermRatePct}% 적용`;
    if (c.heavyApplied) return `다주택 중과(기본+${c.heavyAddRatePct}%p · 장특공 0%)`;
    return `${c.oneHomeExempt ? "12억 초과 안분 · " : ""}장특공 ${c.ltRatePct}% · 기본 ${c.bracketRatePct}%`;
  };

  const detailHeaders = [
    { label: "산출 항목" },
    { label: "(A) 일반양도(매매)", num: true },
    { label: "(B) 단순증여", num: true },
    { label: "(C) 부담부증여", num: true },
  ];

  const detailRows = [
    {
      cells: [
        { text: "양도대가 (유상 이전분)", note: "부담부증여는 인정 채무인수액" },
        formatKrw(sA.cgt.transferValue),
        "해당 없음",
        formatKrw(sC.cgt.transferValue),
      ],
    },
    {
      cells: [
        { text: "과세대상 양도차익", note: sA.cgt.oneHomeExempt ? "1세대 1주택 비과세(12억 초과분 안분) 반영" : "양도가액 − 안분 취득가·필요경비" },
        formatKrw(sA.cgt.taxableGain),
        "해당 없음",
        formatKrw(sC.cgt.taxableGain),
      ],
    },
    {
      cells: [
        { text: "장기보유특별공제액", note: sA.cgt.heavyApplied ? "조정 다주택 중과로 0% 배제" : `적용 공제율 ${sA.cgt.ltRatePct}% (${sA.cgt.ltTable === "table2" ? "표2" : sA.cgt.ltTable === "table1" ? "표1" : "미해당"})` },
        formatKrw(sA.cgt.ltDeduction),
        "해당 없음",
        formatKrw(sC.cgt.ltDeduction),
      ],
    },
    {
      cells: [
        {
          text: "양도소득세 합계 (국세 + 지방소득세 10%)",
          note: `A안: ${cgtRateNote(sA.cgt)} / C안: ${cgtRateNote(sC.cgt)}`,
        },
        { text: formatKrw(sA.cgt.totalCgt), note: `국세 ${formatKrw(sA.cgt.nationalTax)} + 지방 ${formatKrw(sA.cgt.localIncomeTax)}` },
        "0원",
        { text: formatKrw(sC.cgt.totalCgt), note: `국세 ${formatKrw(sC.cgt.nationalTax)} + 지방 ${formatKrw(sC.cgt.localIncomeTax)}` },
      ],
    },
    {
      cells: [
        { text: "증여세 과세가액 (순증여분)", note: "시가 − 인정 채무인수액 (상증세법 §47①)" },
        "해당 없음",
        formatKrw(sB.giftTax.taxableGiftValue),
        formatKrw(sC.giftTax.taxableGiftValue),
      ],
    },
    {
      cells: [
        {
          text: "증여재산공제 합계",
          note: `${relSpec.shortLabel} 잔여공제 ${formatKoreanShort(sB.giftTax.remainingRelDeduction)}${sB.giftTax.marriageDeduction > 0 ? ` + 혼인·출산 ${formatKoreanShort(sB.giftTax.marriageDeduction)}` : ""}`,
        },
        "해당 없음",
        formatKrw(sB.giftTax.totalDeduction),
        formatKrw(sC.giftTax.totalDeduction),
      ],
    },
    {
      cells: [
        {
          text: "결정 증여세 (신고세액공제 반영 후)",
          note: inp.applyFilingCredit ? "산출세액 − 기한 내 신고세액공제 3% (과표 50만 미만 비과세)" : "신고세액공제 미적용",
        },
        "0원",
        {
          text: formatKrw(sB.giftTax.finalGiftTax),
          note: sB.giftTax.belowTaxFloor
            ? "과세최저한(50만 미만)"
            : `과표 ${formatKoreanShort(sB.giftTax.taxBase)} · 세율 ${sB.giftTax.bracketRatePct}%${sB.giftTax.skipSurchargeRatePct > 0 ? ` · 세대생략 +${sB.giftTax.skipSurchargeRatePct}%` : ""}`,
        },
        {
          text: formatKrw(sC.giftTax.finalGiftTax),
          note: sC.giftTax.belowTaxFloor
            ? "과세최저한(50만 미만)"
            : `과표 ${formatKoreanShort(sC.giftTax.taxBase)} · 세율 ${sC.giftTax.bracketRatePct}%${sC.giftTax.skipSurchargeRatePct > 0 ? ` · 세대생략 +${sC.giftTax.skipSurchargeRatePct}%` : ""}`,
        },
      ],
    },
    {
      cells: [
        {
          text: "취득세 본세",
          note: `유상 ${formatBp5Pct(res.rates.paidBaseBp5)} / 무상 ${formatBp5Pct(res.rates.freeBaseBp5)}`,
        },
        formatKrw(sA.acquisition.acqTax),
        formatKrw(sB.acquisition.acqTax),
        {
          text: formatKrw(sC.acquisition.acqTax),
          note: sC.debtPaidRecognized
            ? `유상분 ${formatKrw(sC.acquisition.paidPortion.acqTax)} + 무상분 ${formatKrw(sC.acquisition.freePortion.acqTax)}`
            : "전액 무상세율 적용",
        },
      ],
    },
    {
      cells: [
        {
          text: "지방교육세 + 농어촌특별세",
          note: `교육세(유상 ${formatBp5Pct(res.rates.paidEduBp5)}/무상 ${formatBp5Pct(res.rates.freeEduBp5)}) · 농특세(${inp.over85Sqm ? `유상 ${formatBp5Pct(res.rates.paidRuralBp5)}/무상 ${formatBp5Pct(res.rates.freeRuralBp5)}` : "85㎡ 이하 비과세"})`,
        },
        formatKrw(sA.acquisition.localEduTax + sA.acquisition.ruralSpecialTax),
        formatKrw(sB.acquisition.localEduTax + sB.acquisition.ruralSpecialTax),
        formatKrw(sC.acquisition.localEduTax + sC.acquisition.ruralSpecialTax),
      ],
    },
    {
      cells: [
        {
          text: "취득세 등 소계 (본세 + 교육세 + 농특세)",
          note: `실효 유상 ${formatBp5Pct(res.rates.paidTotalBp5)} / 무상 ${formatBp5Pct(res.rates.freeTotalBp5)}`,
        },
        formatKrw(sA.acquisition.totalAcqTax),
        formatKrw(sB.acquisition.totalAcqTax),
        formatKrw(sC.acquisition.totalAcqTax),
      ],
      rowClass: "row-sub",
    },
    {
      cells: [
        "3세목 총 세부담 합계",
        formatKrw(sA.totalTax),
        formatKrw(sB.totalTax),
        formatKrw(sC.totalTax),
      ],
      rowClass: "row-total",
    },
    {
      cells: [
        "시가 대비 실효세부담률",
        `${(sA.effectiveRateBp / 100).toFixed(2)}%`,
        `${(sB.effectiveRateBp / 100).toFixed(2)}%`,
        `${(sC.effectiveRateBp / 100).toFixed(2)}%`,
      ],
      rowClass: "row-sub",
    },
    {
      cells: [
        "취득·수증자 납부 세금 합계 (증여세 + 취득세)",
        formatKrw(sA.acquirerTax),
        formatKrw(sB.acquirerTax),
        formatKrw(sC.acquirerTax),
      ],
      rowClass: "row-sub",
    },
  ];

  tableBlock.appendChild(createLedgerTable(detailHeaders, detailRows));
  resSec.appendChild(tableBlock);

  // 4. 인수채무 민감도 슬라이더 및 구간 비교표
  const sensData = computeDebtSensitivity(inp, 10);
  if (sensData.valid) {
    const sensBlock = el("div", "result-block");
    sensBlock.appendChild(el("h3", null, "인수채무 비율별 부담부증여 민감도 탐색 · 최적 채무 구간"));

    const sensBox = el("div", "sensitivity-box");
    const sliderHead = el("div", "slider-head");
    const sliderLabel = el("label", null, "탐색 채무인수액 슬라이더 (0원 ~ 시가 100% 실시간 시뮬레이션)");
    sliderLabel.htmlFor = "debt-sensitivity-slider";
    const sliderReadout = el("span", "slider-value");
    sliderHead.append(sliderLabel, sliderReadout);

    const slider = document.createElement("input");
    slider.type = "range";
    slider.id = "debt-sensitivity-slider";
    slider.className = "slider-input";
    slider.min = "0";
    slider.max = "1000";
    const initPermil =
      inp.marketPrice > 0 ? Number(divRoundHalfUp(BigInt(inp.debt) * 1000n, BigInt(inp.marketPrice))) : 0;
    slider.value = String(initPermil);

    const metricsDl = el("dl", "slider-metrics");
    const mCgtDd = el("dd");
    const mGiftDd = el("dd");
    const mAcqDd = el("dd");
    const mTotDd = el("dd");

    const metricSpecs = [
      ["채무분 양도소득세", mCgtDd],
      ["순증여분 증여세", mGiftDd],
      ["유·무상 취득세 합계", mAcqDd],
      ["부담부증여 총 세액 (단순증여 대비)", mTotDd],
    ];
    for (const [dtLabel, ddNode] of metricSpecs) {
      const wrapDiv = el("div", "slider-metric");
      wrapDiv.append(el("dt", null, dtLabel), ddNode);
      metricsDl.appendChild(wrapDiv);
    }

    const updateSliderProbe = (probeDebt) => {
      const probeRes = calculateHouseTax({ ...inp, debt: probeDebt });
      if (!probeRes.valid) return;
      const b = probeRes.strategies.burdened;
      const pctStr = ((probeDebt / inp.marketPrice) * 100).toFixed(1);
      sliderReadout.textContent = `채무 ${formatKrw(probeDebt)} (${pctStr}%)`;
      slider.setAttribute("aria-valuetext", `채무 ${formatKrw(probeDebt)}, 총 세액 ${formatKrw(b.totalTax)}`);
      mCgtDd.textContent = formatKrw(b.cgt.totalCgt);
      mGiftDd.textContent = formatKrw(b.giftTax.finalGiftTax);
      mAcqDd.textContent = formatKrw(b.acquisition.totalAcqTax);
      const diff = probeRes.comparison.burdenedVsGiftSaving;
      mTotDd.textContent = `${formatKrw(b.totalTax)} (${diff >= 0 ? `${formatKoreanShort(diff)} 절세` : `${formatKoreanShort(-diff)} 불리`})`;
    };

    slider.addEventListener("input", () => {
      const permil = BigInt(slider.value);
      const probeDebt =
        permil === 1000n
          ? inp.marketPrice
          : Number(divRoundHalfUp(BigInt(inp.marketPrice) * permil, 1000n));
      updateSliderProbe(probeDebt);
    });
    updateSliderProbe(inp.debt);
    sensBox.append(sliderHead, slider, metricsDl);

    if (sensData.optimalCandidate) {
      const opt = sensData.optimalCandidate;
      const optHint = el("div", "optimal-hint");
      const optText = el(
        "span",
        null,
        `탐색 구간 내 부담부증여 최저 세액 지점: 인수채무 ${formatKrw(opt.debt)} (총 세액 ${formatKrw(opt.totalTax)}, 단순증여 대비 ${formatSignedKrw(opt.savingVsDirectGift)})`
      );
      optHint.appendChild(optText);
      if (opt.debt !== inp.debt) {
        const applyOptBtn = el("button", "btn-brass", "이 최적 채무액으로 재계산");
        applyOptBtn.type = "button";
        applyOptBtn.addEventListener("click", () => {
          applyInputObjectToForm({ ...inp, debt: opt.debt });
          const nextRes = calculateHouseTax({ ...inp, debt: opt.debt });
          if (nextRes.valid) renderResult(nextRes);
        });
        optHint.appendChild(applyOptBtn);
      }
      sensBox.appendChild(optHint);
    }

    sensBlock.appendChild(sensBox);

    const sensHeaders = [
      { label: "채무 비율" },
      { label: "인수 채무액", num: true },
      { label: "양도소득세", num: true },
      { label: "증여세", num: true },
      { label: "취득세 합계", num: true },
      { label: "부담부 총 세액", num: true },
      { label: "단순증여 대비 절세", num: true },
    ];
    const sensRows = sensData.rows.map((r) => {
      const isNearCurrent = Math.abs(r.debt - inp.debt) <= Math.max(1, Math.round(inp.marketPrice * 0.02));
      return {
        rowClass: isNearCurrent ? "row-current" : "",
        cells: [
          `${r.ratioPct}%${r.debt === inp.debt ? " (현재)" : ""}`,
          formatKrw(r.debt),
          formatKrw(r.cgt),
          formatKrw(r.giftTax),
          formatKrw(r.acqTax),
          formatKrw(r.totalTax),
          formatSignedKrw(r.savingVsDirectGift),
        ],
      };
    });
    sensBlock.appendChild(createLedgerTable(sensHeaders, sensRows));
    resSec.appendChild(sensBlock);
  }

  // 5. 세무 함정 및 실무 경보
  if (res.warnings.length > 0) {
    const warnBlock = el("div", "result-block");
    warnBlock.appendChild(el("h3", null, "2026 세무 함정 진단 · 실무 경보"));
    const warnList = el("div", "alert-list");
    for (const w of res.warnings) {
      const item = el("article", `alert-item ${w.level}`);
      const head = el("div", "alert-head");
      head.append(el("span", "alert-tag", w.tag), el("span", "alert-title", w.title));
      item.append(head, el("p", "alert-body", w.body));
      warnList.appendChild(item);
    }
    warnBlock.appendChild(warnList);
    resSec.appendChild(warnBlock);
  }

  // 6. 법령 근거 및 신고 유의사항
  const lawBlock = el("div", "result-block");
  lawBlock.appendChild(el("h3", null, "적용 법령 근거 및 신고 전 필수 확인사항"));
  const infoGrid = el("div", "info-grid");

  const cardStatutes = el("article", "info-card");
  cardStatutes.appendChild(el("h4", null, "2026-12-26 시행 적용 조문"));
  const ulStat = el("ul");
  for (const s of STATUTE_LIST) ulStat.appendChild(el("li", null, s));
  cardStatutes.appendChild(ulStat);

  const cardCautions = el("article", "info-card");
  cardCautions.appendChild(el("h4", null, "신고기한 · 사후관리 · 이월과세 유의"));
  const ulCaut = el("ul");
  for (const c of CAUTION_LIST) ulCaut.appendChild(el("li", null, c));
  cardCautions.appendChild(ulCaut);

  infoGrid.append(cardStatutes, cardCautions);
  lawBlock.appendChild(infoGrid);
  resSec.appendChild(lawBlock);

  const ctaBlock = el("div", "result-block no-print");
  const ctaStrip = el("div", "cta-strip");
  const ctaText = el("div");
  ctaText.append(
    el("strong", null, "등기·증여계약 체결 전, 등기부·매매사례가액·채무상환 재원으로 최종 세액을 확정하세요"),
    el("p", null, "10년 내 사전증여 합산, 조정대상지역 경과규정, 가족 간 부담부증여 채무 상환 입증 여부에 따라 실제 세액이 크게 달라질 수 있습니다.")
  );
  const ctaLink = el("a", "btn-brass", "공인회계사 세무 상담 신청");
  ctaLink.id = "cta-contact";
  ctaLink.href = "/contact/apply/?topic=%EC%84%B8%EB%AC%B4+%EC%83%81%EB%8B%B4&utm_source=house-tax-sim";
  ctaStrip.append(ctaText, ctaLink);
  ctaBlock.appendChild(ctaStrip);
  resSec.appendChild(ctaBlock);

  resSec.hidden = false;
  document.body.classList.add("has-result");
}

const UNIT_CONVERSION_ERROR_MSG = "단위를 바꾸지 않았습니다. 원 단위 금액이 유지되도록 입력 형식과 만 원 미만 금액을 확인하세요.";

function setUnitMode(newScale, invalidate = true) {
  if (newScale !== 1 && newScale !== 10_000) return;
  const oldScale = state.unitScale;
  if (oldScale === newScale) return;
  if (invalidate) {
    for (const key of MONEY_KEYS) {
      const parsed = parseStrictUint($(`inp-${key}`).value);
      if (parsed.error || (!parsed.empty && newScale === 10_000 && parsed.big % 10_000n !== 0n)) {
        showFormErrors([UNIT_CONVERSION_ERROR_MSG]);
        return;
      }
    }
    const errBox = $("form-error");
    if (errBox && !errBox.hidden && errBox.textContent.includes(UNIT_CONVERSION_ERROR_MSG)) {
      showFormErrors([]);
    }
  }

  for (const key of MONEY_KEYS) {
    const inp = $(`inp-${key}`);
    const parsed = parseStrictUint(inp.value);
    if (!parsed.empty && !parsed.error) {
      const krwBig = parsed.big * BigInt(oldScale);
      const nextVal = newScale === 10_000 ? divRoundHalfUp(krwBig, 10_000n) : krwBig;
      inp.value = formatInputWithCommas(nextVal);
    }
  }

  state.unitScale = newScale;
  const unitText = newScale === 10_000 ? "만 원" : "원";
  for (const span of document.querySelectorAll("[data-money-unit]")) {
    span.textContent = unitText;
  }
  for (const btn of $("seg-unit-mode").querySelectorAll(".seg-btn")) {
    btn.setAttribute("aria-pressed", String(Number(btn.dataset.unit) === newScale));
  }
  for (const key of MONEY_KEYS) {
    updateMoneyReadout(key);
  }
  if (invalidate) {
    invalidateResult(true);
  }
}

function bindSegGroup(groupId, stateKey, parseFn) {
  const group = $(groupId);
  if (!group) return;
  group.addEventListener("click", (ev) => {
    const btn = ev.target.closest(".seg-btn");
    if (!btn) return;
    const nextVal = parseFn(btn.dataset.val);
    if (state.segValues[stateKey] === nextVal) return;
    setSegGroupValue(groupId, stateKey, nextVal, parseFn);
    syncConditionalFields();
    invalidateResult(true);
  });
}

function initPresets() {
  const grid = $("preset-grid");
  grid.replaceChildren();
  PRESETS.forEach((p, idx) => {
    const btn = el("button", "preset-btn");
    btn.type = "button";
    btn.id = `preset-btn-${idx}`;
    btn.dataset.presetId = p.id;
    btn.append(el("strong", null, p.title), el("span", null, p.subtitle));
    btn.addEventListener("click", () => {
      setUnitMode(10_000, false);
      applyInputObjectToForm(p.input);
      const res = calculateHouseTax(p.input);
      if (res.valid) {
        renderResult(res);
      }
    });
    grid.appendChild(btn);
  });
}

function resetForm() {
  invalidateResult(false);
  for (const key of [...MONEY_KEYS, "holdingYears", "residenceYears"]) {
    const inp = $(`inp-${key}`);
    if (inp) inp.value = "";
  }
  for (const key of MONEY_KEYS) {
    updateMoneyReadout(key);
  }
  $("sel-relationship").value = "lineal_ascendant_adult";
  state.lastRelationship = "lineal_ascendant_adult";
  setSegGroupValue("seg-regulatedZone", "regulatedZone", true, (v) => v === "true");
  setSegGroupValue("seg-over85Sqm", "over85Sqm", false, (v) => v === "true");
  setSegGroupValue("seg-donorHomes", "donorHomes", 1, Number);
  setSegGroupValue("seg-regulatedAtAcq", "regulatedAtAcq", true, (v) => v === "true");
  setSegGroupValue("seg-donorTempTwoHome", "donorTempTwoHome", false, (v) => v === "true");
  setSegGroupValue("seg-recipientSameHousehold", "recipientSameHousehold", false, (v) => v === "true");
  setSegGroupValue("seg-recipientSameHouseholdAcq", "recipientSameHouseholdAcq", false, (v) => v === "true");
  setSegGroupValue("seg-cgtHeavyExempt", "cgtHeavyExempt", false, (v) => v === "true");
  setSegGroupValue("seg-marriageDed", "marriageChildbirthDeduction", false, (v) => v === "true");
  setSegGroupValue("seg-filingCredit", "applyFilingCredit", true, (v) => v === "true");
  setSegGroupValue("seg-acquirerPriorHomes", "acquirerPriorHomes", 0, Number);
  setSegGroupValue("seg-acquirerTempTwoHome", "acquirerTempTwoHome", false, (v) => v === "true");
  setSegGroupValue("seg-priorHomeRegulated", "priorHomeRegulated", true, (v) => v === "true");
  setSegGroupValue("seg-debtProven", "debtAssumptionProven", true, (v) => v === "true");
  setSegGroupValue("seg-acquirerDebtProof", "acquirerDebtProof", true, (v) => v === "true");
  setSegGroupValue("seg-transferYear", "transferYear", 2026, Number);
  setSegGroupValue("seg-roundingMode", "roundingMode", "standard_round", String);
  setSegGroupValue("seg-saleToNonRelatedParty", "saleToNonRelatedParty", false, (v) => v === "true");
  setSegGroupValue("seg-skipSurchargeExempt", "skipSurchargeExempt", false, (v) => v === "true");
  syncConditionalFields();
}

function applySafeUrlParams() {
  let params;
  try {
    params = new URLSearchParams(window.location.search);
  } catch {
    return;
  }
  const unitParam = params.get("unit");
  if (unitParam === "1" || unitParam === "10000") {
    setUnitMode(Number(unitParam), false);
  }
  const presetParam = params.get("preset");
  if (presetParam) {
    const found = PRESETS.find((p) => p.id === presetParam);
    if (found) {
      applyInputObjectToForm(found.input);
      const res = calculateHouseTax(found.input);
      if (res.valid) renderResult(res);
      return;
    }
  }
  // 개별 숫자 파라미터도 순수 십진 정수(/^\d+$/)일 때만 안전하게 텍스트로 반영(XSS 페이로드 완전 무시)
  for (const key of [...MONEY_KEYS, "holdingYears", "residenceYears"]) {
    const v = params.get(key);
    if (v !== null && /^\d{1,16}$/.test(v)) {
      const inp = $(`inp-${key}`);
      if (inp) inp.value = formatInputWithCommas(BigInt(v));
      if (MONEY_KEYS.includes(key)) updateMoneyReadout(key);
    }
  }
  syncConditionalFields();
}

function init() {
  document.documentElement.dataset.uiEngineVersion = ENGINE_VERSION;
  initPresets();
  syncSameHouseholdDefault(); // 브라우저가 관계 선택을 복원한 채 열렸을 때도 기본값을 맞춘다
  syncConditionalFields();

  $("seg-unit-mode").addEventListener("click", (ev) => {
    const btn = ev.target.closest(".seg-btn");
    if (!btn) return;
    setUnitMode(Number(btn.dataset.unit), true);
  });

  for (const key of MONEY_KEYS) {
    const inp = $(`inp-${key}`);
    inp.addEventListener("input", () => {
      updateMoneyReadout(key);
      invalidateResult(true);
    });
    inp.addEventListener("blur", () => {
      const parsed = parseStrictUint(inp.value);
      if (!parsed.empty && !parsed.error) {
        inp.value = formatInputWithCommas(parsed.big);
        updateMoneyReadout(key);
      }
    });
  }

  for (const key of ["holdingYears", "residenceYears"]) {
    $(`inp-${key}`).addEventListener("input", () => {
      syncConditionalFields(); // 보유·거주 요건에 따라 중과배제 선택 칸 표시가 달라진다
      invalidateResult(true);
    });
  }

  $("sel-relationship").addEventListener("change", () => {
    syncSameHouseholdDefault();
    syncConditionalFields();
    invalidateResult(true);
  });

  bindSegGroup("seg-regulatedZone", "regulatedZone", (v) => v === "true");
  bindSegGroup("seg-over85Sqm", "over85Sqm", (v) => v === "true");
  bindSegGroup("seg-donorHomes", "donorHomes", Number);
  bindSegGroup("seg-regulatedAtAcq", "regulatedAtAcq", (v) => v === "true");
  bindSegGroup("seg-donorTempTwoHome", "donorTempTwoHome", (v) => v === "true");
  bindSegGroup("seg-recipientSameHousehold", "recipientSameHousehold", (v) => v === "true");
  bindSegGroup("seg-recipientSameHouseholdAcq", "recipientSameHouseholdAcq", (v) => v === "true");
  bindSegGroup("seg-cgtHeavyExempt", "cgtHeavyExempt", (v) => v === "true");
  bindSegGroup("seg-marriageDed", "marriageChildbirthDeduction", (v) => v === "true");
  bindSegGroup("seg-filingCredit", "applyFilingCredit", (v) => v === "true");
  bindSegGroup("seg-acquirerPriorHomes", "acquirerPriorHomes", Number);
  bindSegGroup("seg-acquirerTempTwoHome", "acquirerTempTwoHome", (v) => v === "true");
  bindSegGroup("seg-priorHomeRegulated", "priorHomeRegulated", (v) => v === "true");
  bindSegGroup("seg-debtProven", "debtAssumptionProven", (v) => v === "true");
  bindSegGroup("seg-acquirerDebtProof", "acquirerDebtProof", (v) => v === "true");
  bindSegGroup("seg-transferYear", "transferYear", Number);
  bindSegGroup("seg-roundingMode", "roundingMode", String);
  bindSegGroup("seg-saleToNonRelatedParty", "saleToNonRelatedParty", (v) => v === "true");
  bindSegGroup("seg-skipSurchargeExempt", "skipSurchargeExempt", (v) => v === "true");

  $("sim-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const collected = collectFormInput();
    if (!collected.ok) {
      invalidateResult(false);
      showFormErrors(collected.errors);
      return;
    }
    const res = calculateHouseTax(collected.payload);
    if (!res.valid) {
      invalidateResult(false);
      showFormErrors(res.errors);
      return;
    }
    renderResult(res);
  });

  $("btn-reset").addEventListener("click", () => resetForm());

  applySafeUrlParams();

  window.__houseTaxSim = {
    engineVersion: ENGINE_VERSION,
    asOfDate: AS_OF_DATE,
    calculateHouseTax,
    getState: () => ({
      unitScale: state.unitScale,
      hasResult: state.lastResult !== null,
      renderSeq: state.renderSeq,
      lastResult: state.lastResult,
    }),
  };
}

init();
