(function () {
  "use strict";

  const Engine = window.CorpConvertEngine;
  if (!Engine) return;

  const $ = (id) => document.getElementById(id);

  let currentResult = null;
  let activePresetId = Engine.PRESETS[0].id;
  let isProgrammaticFill = false;

  const INT_FIELD_IDS = [
    "annualOperatingProfit",
    "maxEmployeeMonthlyWage",
    "regionalPropertyBase",
    "familyDeductionCount",
    "otherFinancialIncome",
    "ceoAnnualSalary",
    "transferPropertyValue",
    "capitalAmount",
    "setupFee",
    "annualExtraCorpCost",
    "carAcqPrice",
    "carAnnualExpense",
  ];

  function fmtWon(n) {
    if (typeof n !== "number" || !Number.isFinite(n)) return "-";
    return `${n.toLocaleString("ko-KR")}원`;
  }

  function fmtSignedWon(n) {
    if (typeof n !== "number" || !Number.isFinite(n)) return "-";
    return n > 0 ? `+${n.toLocaleString("ko-KR")}원` : `${n.toLocaleString("ko-KR")}원`;
  }

  function fmtEokShort(n) {
    if (typeof n !== "number" || !Number.isFinite(n)) return "-";
    const sign = n < 0 ? "-" : "";
    const abs = Math.abs(n);
    if (abs >= 100_000_000) {
      const eok = Math.floor(abs / 100_000_000);
      const man = Math.floor((abs % 100_000_000) / 10_000);
      return man > 0 ? `${sign}${eok.toLocaleString("ko-KR")}억 ${man.toLocaleString("ko-KR")}만원` : `${sign}${eok.toLocaleString("ko-KR")}억원`;
    }
    if (abs >= 10_000) {
      return `${sign}${Math.floor(abs / 10_000).toLocaleString("ko-KR")}만원`;
    }
    return `${sign}${abs.toLocaleString("ko-KR")}원`;
  }

  /**
   * 퍼센트 문자열(소수 최대 2자리) -> 정확한 정수 bps (부동소수점 오차 없이 문자열 파싱)
   */
  function parsePctToBps(rawStr, label, minBps, maxBps) {
    const s = String(rawStr || "").replace(/,/g, "").trim();
    if (!/^[+-]?\d+(?:\.\d{1,2})?$/.test(s)) {
      return { ok: false, error: `${label}: 숫자(소수 둘째자리까지) 형식으로 입력해 주세요.` };
    }
    const neg = s.startsWith("-");
    const unsigned = s.replace(/^[+-]/, "");
    const parts = unsigned.split(".");
    const whole = parseInt(parts[0], 10);
    const fracStr = (parts[1] || "").padEnd(2, "0");
    const frac = parseInt(fracStr, 10);
    const bps = (neg ? -1 : 1) * (whole * 100 + frac);
    if (bps < minBps || bps > maxBps) {
      return {
        ok: false,
        error: `${label}: ${(minBps / 100).toFixed(1)}% ~ ${(maxBps / 100).toFixed(1)}% 범위로 입력해 주세요.`,
      };
    }
    return { ok: true, value: bps };
  }

  function wipeResultDom() {
    document.body.classList.remove("has-result");
    $("verdict-badge").textContent = "";
    $("verdict-meta").textContent = "";
    $("verdict-headline").textContent = "";
    $("verdict-summary").textContent = "";
    $("kpi-grid").replaceChildren();
    $("summary-tbody").replaceChildren();
    $("yearly-tbody").replaceChildren();
    $("sens-tbody").replaceChildren();
    $("alert-list").replaceChildren();
  }

  function invalidateStaleResult() {
    if (isProgrammaticFill) return;
    if (currentResult !== null || !$("result-section").hidden || document.body.classList.contains("has-result")) {
      currentResult = null;
      wipeResultDom();
      $("result-section").hidden = true;
      $("stale-banner").hidden = false;
      $("copy-feedback").textContent = "";
    }
  }

  function syncConditionalFields() {
    const soleType = $("soleHealthType").value;
    const regInput = $("regionalPropertyBase");
    regInput.disabled = soleType === "workplace";
    if ($("maxEmployeeMonthlyWage")) {
      $("maxEmployeeMonthlyWage").disabled = soleType !== "workplace";
    }
    if ($("carMode")) {
      const carOff = $("carMode").value === "none";
      for (const id of ["carAcqPrice", "carAnnualExpense", "carLogKept", "carGreenPlate"]) {
        if ($(id)) $(id).disabled = carOff;
      }
      if ($("carBizUsePct")) {
        $("carBizUsePct").disabled = carOff || !($("carLogKept") && $("carLogKept").checked);
      }
    }

    const bizType = $("bizType").value;
    const acqSelect = $("acqTaxMode");
    for (const reliefValue of ["sec32_relief50", "overcrowded_relief50_55"]) {
      const reliefOpt = acqSelect.querySelector(`option[value="${reliefValue}"]`);
      if (reliefOpt) {
        reliefOpt.disabled = bizType === "small_rental";
      }
    }
    if (bizType === "small_rental" && acqSelect.value === "sec32_relief50") {
      acqSelect.value = "general_46";
    }
    if (bizType === "small_rental" && acqSelect.value === "overcrowded_relief50_55") {
      acqSelect.value = "overcrowded_94";
    }
  }

  function applyInputsToForm(inp) {
    isProgrammaticFill = true;
    try {
      $("annualOperatingProfit").value = Number(inp.annualOperatingProfit).toLocaleString("ko-KR");
      $("annualGrowthRatePct").value = (Number(inp.annualGrowthRateBps || 0) / 100).toFixed(1);
      $("bizType").value = inp.bizType || "general";
      $("taxScheduleMode").value = inp.taxScheduleMode || "2027_2031_phased";
      $("soleHealthType").value = inp.soleHealthType || "regional";
      if ($("maxEmployeeMonthlyWage")) {
        $("maxEmployeeMonthlyWage").value = Number(inp.maxEmployeeMonthlyWage || 0).toLocaleString("ko-KR");
      }
      $("regionalPropertyBase").value = Number(inp.regionalPropertyBase || 0).toLocaleString("ko-KR");
      $("familyDeductionCount").value = String(inp.familyDeductionCount || 1);
      $("otherFinancialIncome").value = Number(inp.otherFinancialIncome || 0).toLocaleString("ko-KR");
      $("ceoAnnualSalary").value = Number(inp.ceoAnnualSalary || 0).toLocaleString("ko-KR");
      $("dividendPayoutPct").value = (Number(inp.dividendPayoutRatioBps || 0) / 100).toFixed(1);
      $("transferPropertyValue").value = Number(inp.transferPropertyValue || 0).toLocaleString("ko-KR");
      $("acqTaxMode").value = inp.acqTaxMode || "none";
      $("capitalAmount").value = Number(inp.capitalAmount || 50_000_000).toLocaleString("ko-KR");
      $("setupFee").value = Number(inp.setupFee || 2_000_000).toLocaleString("ko-KR");
      $("annualExtraCorpCost").value = Number(inp.annualExtraCorpCost || 0).toLocaleString("ko-KR");
      $("overcrowdedRegHeavy").checked = Boolean(inp.overcrowdedRegHeavy);
      if ($("carMode")) $("carMode").value = inp.carMode || "none";
      if ($("carAcqPrice")) $("carAcqPrice").value = Number(inp.carAcqPrice || 0).toLocaleString("ko-KR");
      if ($("carAnnualExpense")) $("carAnnualExpense").value = Number(inp.carAnnualExpense || 0).toLocaleString("ko-KR");
      if ($("carLogKept")) $("carLogKept").checked = Boolean(inp.carLogKept);
      if ($("carBizUsePct")) $("carBizUsePct").value = (Number(inp.carBizUseRatioBps ?? 10000) / 100).toFixed(1);
      if ($("carGreenPlate")) $("carGreenPlate").checked = inp.carGreenPlate !== false;
      syncConditionalFields();
    } finally {
      isProgrammaticFill = false;
    }
  }

  function collectFormPayload() {
    const preErrors = [];
    const gRes = parsePctToBps($("annualGrowthRatePct").value, "영업이익 연평균 증감률", -5000, 10000);
    if (!gRes.ok) preErrors.push(gRes.error);
    const dRes = parsePctToBps($("dividendPayoutPct").value, "연간 현금배당 성향", 0, 10000);
    if (!dRes.ok) preErrors.push(dRes.error);
    const carModeVal = $("carMode") ? $("carMode").value : "none";
    let carUseBps = 10000;
    if (carModeVal !== "none" && $("carLogKept") && $("carLogKept").checked && $("carBizUsePct")) {
      const cRes = parsePctToBps($("carBizUsePct").value, "업무용승용차 업무사용비율", 0, 10000);
      if (!cRes.ok) preErrors.push(cRes.error);
      else carUseBps = cRes.value;
    }

    const propRaw = $("transferPropertyValue").value.replace(/,/g, "").trim();
    let acqMode = $("acqTaxMode").value;
    if (propRaw === "0" && acqMode !== "none") {
      acqMode = "none";
    }

    const payload = {
      annualOperatingProfit: $("annualOperatingProfit").value,
      annualGrowthRateBps: gRes.ok ? gRes.value : 0,
      bizType: $("bizType").value,
      soleHealthType: $("soleHealthType").value,
      maxEmployeeMonthlyWage:
        $("soleHealthType").value === "workplace" && $("maxEmployeeMonthlyWage")
          ? $("maxEmployeeMonthlyWage").value
          : "0",
      regionalPropertyBase: $("soleHealthType").value === "workplace" ? "0" : $("regionalPropertyBase").value,
      familyDeductionCount: $("familyDeductionCount").value,
      otherFinancialIncome: $("otherFinancialIncome").value,
      ceoAnnualSalary: $("ceoAnnualSalary").value,
      dividendPayoutRatioBps: dRes.ok ? dRes.value : 0,
      transferPropertyValue: $("transferPropertyValue").value,
      acqTaxMode: acqMode,
      overcrowdedRegHeavy: $("overcrowdedRegHeavy").checked,
      capitalAmount: $("capitalAmount").value,
      setupFee: $("setupFee").value,
      annualExtraCorpCost: $("annualExtraCorpCost").value,
      taxScheduleMode: $("taxScheduleMode").value,
      carMode: carModeVal,
      carAcqPrice: carModeVal === "none" || !$("carAcqPrice") ? "0" : $("carAcqPrice").value,
      carAnnualExpense: carModeVal === "none" || !$("carAnnualExpense") ? "0" : $("carAnnualExpense").value,
      carLogKept: carModeVal !== "none" && Boolean($("carLogKept") && $("carLogKept").checked),
      carBizUseRatioBps: carUseBps,
      carGreenPlate: $("carGreenPlate") ? $("carGreenPlate").checked : true,
    };

    return { preErrors, payload };
  }

  function showErrors(errors) {
    const box = $("form-error");
    box.replaceChildren();
    const title = document.createElement("strong");
    title.textContent = "입력값을 확인해 주세요:";
    box.appendChild(title);

    const ul = document.createElement("ul");
    for (const err of errors) {
      const li = document.createElement("li");
      li.textContent = String(err);
      ul.appendChild(li);
    }
    box.appendChild(ul);
    box.hidden = false;
    currentResult = null;
    wipeResultDom();
    $("stale-banner").hidden = true;
    $("result-section").hidden = true;
  }

  function hideErrors() {
    const box = $("form-error");
    box.replaceChildren();
    box.hidden = true;
  }

  function makeCell(text, className, dataLabel) {
    const td = document.createElement("td");
    if (className) td.className = className;
    if (dataLabel) td.setAttribute("data-label", dataLabel);
    td.textContent = text;
    return td;
  }

  /**
   * 15.4%로 끝나려면 기존 금융소득까지 합쳐 연 2천만원 이하여야 한다(소득세법 §14③6호).
   * 기존 금융소득만으로 2천만원 이상이면 나눠 받아도 종합과세·건강보험료 대상이라 '나눠 받으면 15.4%'로 안내하지 않는다.
   */
  function splitDividendText(otherFinancialIncome) {
    const LIMIT = 20_000_000;
    if (otherFinancialIncome >= LIMIT) {
      return {
        blocked: true,
        phrase: "",
        metaNote: "기존 금융소득이 연 2천만원 이상이라 나눠 받아도 15.4%로 끝나지 않으며, 실제 부담은 대개 이보다 큼",
        alertNote: `입력한 기존 금융소득 ${fmtWon(otherFinancialIncome)}만으로 이미 2,000만원 이상이므로, 나눠 받아도 유보금 배당은 종합과세와 건강보험료 대상입니다. `,
        copyNote: "기존 금융소득이 연 2천만원 이상이라 나눠 받아도 15.4%로 끝나지 않음",
      };
    }
    const phrase = otherFinancialIncome > 0 ? "기존 금융소득과 합쳐 매년 2천만원 이하로" : "매년 2천만원 이하로";
    return {
      blocked: false,
      phrase,
      metaNote: `${phrase} 나눠 받을 때 내는 세금`,
      alertNote: otherFinancialIncome > 0
        ? `기존 금융소득을 합친 금액이 기준이므로 나눠 받을 수 있는 배당은 해마다 ${fmtWon(LIMIT - otherFinancialIncome)}까지입니다. `
        : "",
      copyNote: `${phrase} 나눠 받는 기준`,
    };
  }

  /** 판정 하나를 '…이 N원 유리하다/같다'로 적는다. ending은 문장을 잇는 말("하지만, …")인지 끝맺는 말인지에 따라 고른다. */
  function verdictClause(verdict, advantage, isLast) {
    if (verdict === "even") return isLast ? "두 방식이 같습니다" : "두 방식이 같지만";
    const who = verdict === "corp_better" ? "법인전환이" : "개인사업자 유지가";
    return `${who} ${fmtWon(Math.abs(advantage))} ${isLast ? "유리합니다" : "유리하지만"}`;
  }

  function renderResult(res) {
    currentResult = res;
    document.body.classList.add("has-result");
    $("stale-banner").hidden = true;
    $("copy-feedback").textContent = "";

    const sum = res.summary;
    const badge = $("verdict-badge");
    // 15.4% 기준(매년 2천만원 이하로 나눠 받을 때)과 일시 회수 기준(종합과세+건보료)의 판정이 다르면 둘 다 보여 준다
    // 한 번에 받는 부담이 15.4%보다 작을 수도 있다(보험료 공제 §52①, 표준세액공제 §59의4⑨) → 어느 방향으로 갈려도 한쪽으로 단정하지 않는다
    const lumpFlips = sum.verdict !== sum.verdictLumpExit;
    // 유보금이 없거나 한 해에 받아도 2천만원 이하이면 두 기준이 같으므로 일시 회수 문구를 붙이지 않는다
    const lumpDiffers = sum.corp5YrRetainedLumpExitTotal !== sum.corp5YrRetainedExitTax154;
    const lumpCostsMore = sum.corp5YrRetainedLumpExitTotal > sum.corp5YrRetainedExitTax154;
    const split = splitDividendText(res.inputs.otherFinancialIncome);
    if (lumpFlips) {
      const short = { corp_better: "법인 유리", sole_better: "개인 유리", even: "같음" };
      badge.textContent =
        (split.blocked ? "유보금 회수 부담에 따라 달라짐 (15.4%만 내면 " : "유보금 회수 방식에 따라 달라짐 (나눠 받으면 ") +
        `${short[sum.verdict]} · 한 번에 받으면 ${short[sum.verdictLumpExit]})`;
      badge.className = "verdict-badge tone-neutral";
      $("verdict-headline").textContent =
        (split.blocked
          ? "기존 금융소득이 이미 연 2천만원 이상이라 유보금을 나눠 받아도 15.4%로 끝나지 않습니다. 15.4%만 뺀 금액으로는 "
          : `유보금을 ${split.phrase} 나눠 받으면 `) +
        `${verdictClause(sum.verdict, sum.advantageAfterExit, false)}, 한 해에 모두 받으면 ` +
        `${verdictClause(sum.verdictLumpExit, sum.advantageAfterLumpExit, true)}.`;
    } else if (sum.verdict === "corp_better") {
      badge.textContent = sum.paybackYear ? `법인전환 유리 (${sum.paybackYear}년차 전환비 회수)` : "법인전환 유리";
      badge.className = "verdict-badge tone-ok";
      $("verdict-headline").textContent =
        `5개년 통합 순자산 기준 법인전환이 ${fmtWon(sum.advantageAfterExit)} 유리합니다` +
        (lumpDiffers ? `(유보금을 한 해에 모두 받아도 ${fmtWon(sum.advantageAfterLumpExit)} 유리).` : ".");
    } else if (sum.verdict === "sole_better") {
      badge.textContent = "개인사업자 유지 유리 (5년 내 전환비·이중과세 미회수)";
      badge.className = "verdict-badge tone-warn";
      $("verdict-headline").textContent = `5개년 통합 순자산 기준 개인사업자 유지가 ${fmtWon(Math.abs(sum.advantageAfterExit))} 유리합니다.`;
    } else {
      badge.textContent = "5개년 통합 순자산 동일 (손익분기)";
      badge.className = "verdict-badge tone-neutral";
      $("verdict-headline").textContent = "5개년 누적 세후 순자산이 개인사업자 유지와 동일합니다.";
    }

    $("verdict-meta").textContent = `법령 기준일 ${res.asOfDate} · 유보금 15.4% 차감 기준(${split.metaNote})`;
    $("verdict-summary").textContent =
      `개인사업자 5년 세후 순현금 ${fmtWon(sum.sole5YrNetCash)} vs 법인전환 5년 대표 수중순현금(전환비 차감 후) ${fmtWon(sum.corp5YrPersonalCashAfterSetup)} + ` +
      `법인 유보잉여금 ${fmtWon(sum.corp5YrRetainedEquity)}(15.4% 회수세 차감 후 ${fmtWon(sum.corp5YrRetainedAfterExit)}) = 통합 ${fmtWon(sum.corp5YrTotalWealthAfterExit)}.` +
      (lumpDiffers
        ? ` 유보금을 한 해에 모두 배당받으면 ${
            sum.corp5YrRetainedLumpExitTotal < 0
              ? `종합과세(소득세법 §62)에서 세액공제가 붙어 부담이 오히려 ${fmtWon(-sum.corp5YrRetainedLumpExitTotal)} 줄어`
              : `종합과세(소득세법 §62)·건강보험료로 ${fmtWon(sum.corp5YrRetainedLumpExitTotal)}이 빠져`
          } 통합 ${fmtWon(sum.corp5YrTotalWealthAfterLumpExit)}, 개인 유지 대비 ${fmtSignedWon(sum.advantageAfterLumpExit)}입니다.`
        : "");

    // KPI Cards
    const kpiGrid = $("kpi-grid");
    kpiGrid.replaceChildren();
    const kpis = [
      {
        label: "개인사업자 5개년 세후 순현금",
        value: fmtWon(sum.sole5YrNetCash),
        sub: `종소세·지방세 ${fmtEokShort(sum.sole5YrTaxes)} + 건보·연금 ${fmtEokShort(sum.sole5YrSocial)}`,
        highlight: sum.verdict === "sole_better" && !lumpFlips,
      },
      {
        label: "법인전환 5개년 통합 순자산 (회수세후)",
        value: fmtWon(sum.corp5YrTotalWealthAfterExit),
        sub: `대표 수중현금 ${fmtEokShort(sum.corp5YrPersonalCashAfterSetup)} + 회수후 유보금 ${fmtEokShort(sum.corp5YrRetainedAfterExit)} (명목 ${fmtEokShort(sum.corp5YrTotalWealthNominal)} · 한 번에 회수 시 ${fmtEokShort(sum.corp5YrTotalWealthAfterLumpExit)})`,
        // 두 기준의 판정이 갈리면 배지가 중립이므로 카드도 한쪽을 강조하지 않는다
        highlight: sum.verdict === "corp_better" && !lumpFlips,
      },
      {
        label: "전환 초기비용 / 회수 연차",
        value: fmtWon(res.setup.total),
        sub: `취득세 ${fmtEokShort(res.setup.acqTax)} + 등기세 ${fmtEokShort(res.setup.regTax)} + 제비용 ${fmtEokShort(res.setup.setupFee)} · ${
          sum.paybackYear ? `${sum.paybackYear}년차 회수` : "5년 내 미회수"
        }`,
        highlight: false,
      },
    ];
    for (const k of kpis) {
      const card = document.createElement("div");
      card.className = k.highlight ? "kpi-card is-highlight" : "kpi-card";
      const l = document.createElement("div");
      l.className = "kpi-label";
      l.textContent = k.label;
      const v = document.createElement("div");
      v.className = "kpi-value";
      v.textContent = k.value;
      const s = document.createElement("div");
      s.className = "kpi-sub";
      s.textContent = k.sub;
      card.append(l, v, s);
      kpiGrid.appendChild(card);
    }

    // 1) Summary Table
    const sumTbody = $("summary-tbody");
    sumTbody.replaceChildren();
    const sumRows = [
      ["국세·지방세 총액 (법인세+소득세)", sum.sole5YrTaxes, sum.corp5YrCorpTaxes + sum.corp5YrPersonalTaxes, false],
      ["4대보험 총부담 (법인+대표 본인+보수외 건보)", sum.sole5YrSocial, sum.corp5YrAllSocial, false],
      ["전환 초기 일회성 비용 (취득세·등록면허세·설립비)", 0, res.setup.total, false],
      ["대표 개인 수중 세후 순현금 (전환비 차감 후)", sum.sole5YrNetCash, sum.corp5YrPersonalCashAfterSetup, false],
      ["5년 말 법인 내 세후 유보순자산 (명목)", 0, sum.corp5YrRetainedEquity, false],
      ["유보순자산 배당회수세(15.4%) 반영 실질 잔액", 0, sum.corp5YrRetainedAfterExit, false],
      ["유보순자산 일시 회수(종합과세+건보료) 반영 실질 잔액", 0, sum.corp5YrRetainedAfterLumpExit, false],
      ["5개년 통합 실질 순자산 (수중현금 + 15.4% 회수후 유보금)", sum.sole5YrNetCash, sum.corp5YrTotalWealthAfterExit, true],
      ["5개년 통합 실질 순자산 (유보금 일시 회수 기준)", sum.sole5YrNetCash, sum.corp5YrTotalWealthAfterLumpExit, true],
    ];
    for (const [title, aVal, bVal, isTotal] of sumRows) {
      const tr = document.createElement("tr");
      if (isTotal) tr.className = "row-total";
      tr.append(
        makeCell(title, "", ""),
        makeCell(fmtWon(aVal), "num", "개인사업자 유지 (A)"),
        makeCell(fmtWon(bVal), "num", "법인전환 운영 (B)"),
        makeCell(fmtSignedWon(bVal - aVal), "num", "차이 (B − A)")
      );
      sumTbody.appendChild(tr);
    }

    // 2) Yearly Table
    const yrTbody = $("yearly-tbody");
    yrTbody.replaceChildren();
    for (const y of res.years) {
      const tr = document.createElement("tr");
      tr.append(
        makeCell(y.yearLabel, "", ""),
        makeCell(fmtWon(y.operatingProfit), "num", "영업이익"),
        makeCell(fmtWon(y.sole.netCash), "num", "개인 세후현금"),
        makeCell(fmtWon(y.corp.corpTaxTotal), "num", "법인세(지방포함)"),
        makeCell(fmtWon(y.corp.personalNetCash), "num", "대표 수중현금"),
        makeCell(fmtWon(y.corp.cumRetainedEquity), "num", "법인 누적유보"),
        makeCell(fmtSignedWon(y.diff.wealthAdvantageAfterExit), "num", "누적 순우위(회수세후)")
      );
      yrTbody.appendChild(tr);
    }

    // 3) Sensitivity Table
    const sensTbody = $("sens-tbody");
    sensTbody.replaceChildren();
    for (const sRow of res.sensitivity) {
      const tr = document.createElement("tr");
      if (sRow.label === "현재 입력 전략") tr.className = "row-total";
      tr.append(
        makeCell(sRow.label, "", ""),
        makeCell(fmtWon(sRow.personalCash5Yr), "num", "5년 대표 수중현금"),
        makeCell(fmtWon(sRow.retainedEquity5Yr), "num", "5년 말 법인 유보금"),
        makeCell(fmtWon(sRow.totalWealthAfterExit5Yr), "num", "회수세후 통합순자산"),
        makeCell(fmtSignedWon(sRow.advantageAfterExit5Yr), "num", "개인 대비 순이득(15.4%)"),
        makeCell(fmtSignedWon(sRow.advantageAfterLumpExit5Yr), "num", "개인 대비 순이득(일시 회수)")
      );
      sensTbody.appendChild(tr);
    }

    // 4) Dynamic Statutory Alerts
    const alertList = $("alert-list");
    alertList.replaceChildren();
    const alerts = [];

    if (res.inputs.bizType === "small_rental") {
      alerts.push({
        warn: true,
        title: "소규모 부동산임대법인 단일 20% 세율 적용 (법인세법 §55①2호·§60의2①1호): ",
        body: "2억원 이하 10% 저율 구간이 배제되어 과세표준 200억원 이하 전체에 법인세 20%(지방소득세 포함 22%)가 적용되며, 업무용승용차·기업업무추진비 한도 축소 및 매년 성실신고확인서 제출 의무가 수반됩니다.",
      });
    } else {
      alerts.push({
        warn: false,
        title: "2026 개정 일반 법인세율 적용 (법인세법 §55①1호): ",
        body: "2026.1.1 이후 개시 사업연도부터 과세표준 2억원 이하 10%(지방세 포함 11%), 2억~200억원 20%(지방세 포함 22%) 누진세율이 적용됩니다.",
      });
    }

    const anyCompFin = res.years.some((y) => y.corp.ceoIsComprehensiveFin);
    if (anyCompFin) {
      alerts.push({
        warn: true,
        title: "금융소득종합과세(2,000만원 초과) 및 보수 외 소득 건강보험료 발동: ",
        body: "배당금과 기존 금융소득 합계가 연 2,000만원을 초과하여 종합소득 합산 비교과세(소득세법 §62), 배당가산(2026.12.31까지 지급분 10% / 2027.1.1 이후 지급분 11%, §17③·부칙 제21221호) 및 초과분 건강·장기요양보험료(건보법 §71①, 배당가산액 포함 — 시행규칙 §44①)가 반영되었습니다.",
      });
    }

    if (res.inputs.taxScheduleMode !== "2027_2031_phased") {
      alerts.push({
        warn: true,
        title: "지난 기준 요율 선택 (2026년 요율): ",
        body: "배당가산율 10%는 2026.12.31까지 실제 지급받은 배당에만(소득세법 부칙 제21221호 §14), 연금보험료율 9.5%는 2026년분에만 적용됩니다. 2027.1.1 이후 전환·배당이면 2027~2031 스케줄을 선택하세요.",
      });
    }

    if (res.inputs.ceoAnnualSalary === 0) {
      alerts.push({
        warn: true,
        title: "대표 급여 0원(무보수 대표) 건강보험 유의: ",
        body: "보수를 받지 않는 대표는 직장가입자가 되지 않아(국민건강보험법 §3·§6) 지역가입자로 배당(1,000만원 초과 시 전액)과 재산에 보험료가 부과될 수 있습니다. 이 계산은 금융소득 2,000만원 초과분에만 보험료를 매겼으므로 실제 건강보험료가 더 나올 수 있습니다(다른 직장의 직장가입자·피부양자인 경우 제외).",
      });
    }

    if (lumpDiffers) {
      const lumpTax = sum.corp5YrRetainedLumpExitTax;
      const lumpHealth = sum.corp5YrRetainedLumpExitHealth;
      const lumpTotal = sum.corp5YrRetainedLumpExitTotal;
      const lumpBurdenText =
        lumpHealth > 0
          ? (lumpTax < 0 ? `는 ${fmtWon(-lumpTax)} 줄고` : ` ${fmtWon(lumpTax)}(§62 종합과세, 배당가산 11%)과`) +
            ` 건강·장기요양보험료 ${fmtWon(lumpHealth)}이 늘어`
          : (lumpTax < 0 ? `는 ${fmtWon(-lumpTax)} 줄고` : ` ${fmtWon(lumpTax)}(§62 종합과세, 배당가산 11%)이 늘고`) +
            " 건강·장기요양보험료는 그대로여서";
      alerts.push({
        warn: lumpFlips,
        title: "유보금 회수 방식별 부담 (15.4%와 한 번에 받을 때): ",
        body:
          `15.4%는 금융소득을 매년 2,000만원 이하로 나눠 받을 때만 끝나는 부담입니다(소득세법 §14③6호). ${split.alertNote}5년 말 유보금 ${fmtWon(sum.corp5YrRetainedEquity)}을 한 해에 모두 배당받으면 소득세·지방소득세${lumpBurdenText} ` +
          (lumpCostsMore
            ? `15.4% 기준(${fmtWon(sum.corp5YrRetainedExitTax154)})보다 부담이 큽니다.`
            : `${lumpTotal > 0 && lumpHealth > 0 ? `모두 ${fmtWon(lumpTotal)}이 되고, ` : ""}15.4% 기준(${fmtWon(sum.corp5YrRetainedExitTax154)})보다 부담이 작습니다. 종합과세에서 늘어난 보험료 공제(소득세법 §52①)나 표준세액공제(§59의4⑨)가 적용되기 때문입니다.`),
      });
    }

    if (res.inputs.acqTaxMode === "sec32_relief50" && res.inputs.transferPropertyValue > 0) {
      alerts.push({
        warn: false,
        title: "조특법 §32 · 지특법 §57의2④ 사후관리 5년 주의: ",
        body: "취득세 50% 감면(실효 2.7%) 적용 후 5년 이내에 정당한 사유 없이 폐업하거나 해당 부동산을 처분(타인 임대 포함) 또는 전환 취득 주식의 50% 이상을 처분(증여 포함)하면 감면 취득세와 이월 양도세가 추징됩니다.",
      });
    } else if (res.inputs.acqTaxMode === "overcrowded_relief50_55" && res.inputs.transferPropertyValue > 0) {
      alerts.push({
        warn: true,
        title: "과밀억제권역 중과 + 50% 감면 동시 적용(5.5%, 지방세법 §13②·지특법 §57의2④): ",
        body: `취득세 등 ${fmtWon(res.setup.acqTax)}은 중과세율(8%)에 50% 감면을 적용한 금액입니다(취득세 4% + 지방교육세 0.6% + 농특세 0.9%). 5년 이내 폐업·부동산 처분(임대 포함)·주식 50% 이상 처분 시 감면분이 추징되고, 대도시 중과 제외 업종(지방세법 §13② 단서)이면 중과 없이 2.7%가 적용됩니다.`,
      });
    } else if (res.inputs.acqTaxMode === "overcrowded_94" && res.inputs.transferPropertyValue > 0) {
      alerts.push({
        warn: true,
        title: "수도권 과밀억제권역 법인 부동산 취득 중과(9.4%, 지방세법 §13②): ",
        body: `초기 취득세 등만 ${fmtWon(res.setup.acqTax)}이 즉시 현금 유출되어 법인전환 회수기간이 크게 늘어납니다.`,
      });
    }

    const anyLoss = res.years.some((y) => y.corp.corpPreTaxIncome < 0);
    if (anyLoss) {
      if (res.inputs.bizType === "small_rental") {
        alerts.push({
          warn: true,
          title: "법인 결손 및 이월결손금 80% 한도 공제 반영 (법인세법 §13① 단서): ",
          body: "소규모 부동산임대 등 법인은 중소기업에 해당하지 않아(조특령 §2①) 이월결손금을 이후 각 사업연도 소득의 80%까지만 공제했으며, 배당가능이익(상법 §462) 부족 연도에는 배당이 제한되었습니다.",
        });
      } else {
        alerts.push({
          warn: false,
          title: "법인 결손 및 중소기업 이월결손금 100% 공제 반영 (법인세법 §13① 단서): ",
          body: "대표 급여·4대보험·관리비 차감 후 발생한 법인 결손금은 이후 흑자 사업연도 과세표준에서 이월 공제되었으며, 배당가능이익(상법 §462) 부족 연도에는 배당이 제한되었습니다.",
        });
      }
    }

    const anyWageFloor = res.years.some((y) => y.sole.wageFloorApplied);
    if (anyWageFloor) {
      alerts.push({
        warn: false,
        title: `직장가입 개인사업주 보수월액 하한 적용 (월 ${fmtWon(res.inputs.maxEmployeeMonthlyWage)}, 건보령 §38③1호): `,
        body: "개인사업자의 월 환산 사업소득이 사업장 근로자 중 최고 보수월액보다 낮은 연차에는 국민건강보험법 시행령 제38조제3항제1호에 따라 해당 최고 보수월액을 하한으로 개인 건강보험료를 산출했습니다.",
      });
    }

    const anyCarDisallowed = res.years.some((y) => y.corp.carDisallowed > 0);
    if (anyCarDisallowed) {
      const y0Car = res.years[0].corp;
      alerts.push({
        warn: true,
        title: `업무용승용차 손금불산입 연 ${fmtWon(y0Car.carDisallowed)} 법인세 과세표준 반영 (법인세법 §27의2·부칙 §7): `,
        body: `감가상각비 한도 연 ${fmtWon(y0Car.carDeprLimit)}(2026.12.31 이전 취득·임차 일반 800만원 / 2027.1.1 이후 일반 700만원·전기수소차 1,000만원 / 소규모 임대 400만원) 및 운행기록·연두색 번호판 요건에 따른 손금불산입 세무조정액을 법인세 과세표준에 가산했습니다.`,
      });
    }

    alerts.push({
      warn: false,
      title: "2027 시행 조특법 §7 중소기업 특별세액감면 유예 신설 및 인적용역 원천세 인하 참고: ",
      body: "2027.1.1 시행 개정으로 중소기업 특별세액감면(조특법 §7①, 최저한세 7% 적용) 일몰이 2028.12.31까지 연장되고 규모 확대로 중소기업을 졸업한 후 3년간 감면 유예(§7③, 수도권 일부 제외)가 신설되었으며, 프리랜서·강사 등 인적용역(940 업종) 사업소득 원천징수세율은 2027.1.1 지급분부터 3.3% → 2.2%(의료보건·보험모집·방문판매·음료배달 3.3% 유지, 소득세법 §129①3)로 인하됩니다.",
    });

    for (const a of alerts) {
      const li = document.createElement("li");
      li.className = a.warn ? "alert-item alert-warn" : "alert-item";
      const b = document.createElement("b");
      b.textContent = a.title;
      const span = document.createElement("span");
      span.textContent = a.body;
      li.append(b, span);
      alertList.appendChild(li);
    }

    $("result-section").hidden = false;
  }

  function buildSummaryText(res) {
    const s = res.summary;
    return [
      `[재무해결사] 개인사업자 vs 법인전환 5개년 세후 현금흐름 검토 요약 (기준일 ${res.asOfDate})`,
      `- 1년차 영업이익: ${fmtWon(res.inputs.annualOperatingProfit)} (연 증감률 ${(res.inputs.annualGrowthRateBps / 100).toFixed(1)}%)`,
      `- 법인 설정: ${res.inputs.bizType === "small_rental" ? "소규모 부동산임대법인(단일 20%)" : "일반 중소법인(10%/20%)"} / 대표 급여 ${fmtWon(res.inputs.ceoAnnualSalary)} / 배당성향 ${(res.inputs.dividendPayoutRatioBps / 100).toFixed(1)}%`,
      `- 전환 초기비용: ${fmtWon(res.setup.total)} (취득세 ${fmtWon(res.setup.acqTax)} + 등록면허세 ${fmtWon(res.setup.regTax)} + 제비용 ${fmtWon(res.setup.setupFee)})`,
      `- [A] 개인사업자 5년 세후 순현금: ${fmtWon(s.sole5YrNetCash)}`,
      `- [B] 법인전환 5년 대표 수중순현금(전환비 차감): ${fmtWon(s.corp5YrPersonalCashAfterSetup)}`,
      `- [B] 5년 말 법인 유보순자산: ${fmtWon(s.corp5YrRetainedEquity)} (15.4% 배당회수세 차감 후 ${fmtWon(s.corp5YrRetainedAfterExit)})`,
      `- [판정] 15.4% 회수세후(${splitDividendText(res.inputs.otherFinancialIncome).copyNote}) 통합 순자산 차이(B-A): ${fmtSignedWon(s.advantageAfterExit)} (${s.paybackYear ? `${s.paybackYear}년차 전환비 회수` : "5년 내 미회수"})`,
      `- [참고] 유보금을 한 해에 모두 배당받는 기준(종합과세+건보료 ${s.corp5YrRetainedLumpExitTotal < 0 ? `${fmtWon(-s.corp5YrRetainedLumpExitTotal)} 감소` : fmtWon(s.corp5YrRetainedLumpExitTotal)}) 차이(B-A): ${fmtSignedWon(s.advantageAfterLumpExit)}`,
      `※ 본 결과는 사전 검토용 시뮬레이션이며 세무 신고 확정용이 아닙니다.`,
    ].join("\n");
  }

  function runCalculation() {
    const { preErrors, payload } = collectFormPayload();
    const sim = Engine.simulateCorpConversion(payload);
    if (preErrors.length > 0 || !sim.ok) {
      const merged = preErrors.concat(sim.ok ? [] : sim.errors || ["입력값 검증에 실패했습니다."]);
      showErrors(merged);
      return;
    }
    hideErrors();
    renderResult(sim);
  }

  function renderPresets() {
    const grid = $("preset-grid");
    grid.replaceChildren();
    Engine.PRESETS.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preset-btn";
      btn.dataset.presetId = p.id;
      btn.setAttribute("aria-pressed", String(p.id === activePresetId));
      const b = document.createElement("b");
      b.textContent = p.label;
      const span = document.createElement("span");
      span.textContent = p.summary;
      btn.append(b, span);
      btn.addEventListener("click", () => {
        activePresetId = p.id;
        for (const child of grid.children) {
          child.setAttribute("aria-pressed", String(child.dataset.presetId === activePresetId));
        }
        applyInputsToForm(p.inputs);
        runCalculation();
      });
      grid.appendChild(btn);
    });
  }

  function applySafeQueryParams() {
    const params = new URLSearchParams(window.location.search);
    if ([...params.keys()].length === 0) return false;

    const presetParam = params.get("preset");
    if (presetParam !== null) {
      const idx = /^\d+$/.test(presetParam) ? parseInt(presetParam, 10) : -1;
      const found =
        (idx >= 0 && idx < Engine.PRESETS.length ? Engine.PRESETS[idx] : null) ||
        Engine.PRESETS.find((p) => p.id === presetParam);
      if (found) {
        activePresetId = found.id;
        applyInputsToForm(found.inputs);
      } else {
        showErrors(["URL preset 파라미터가 유효하지 않아 무시되었습니다."]);
        return true;
      }
    }

    // 개별 필드 오버라이드 (XSS/비정상 문자열이 오면 안전하게 텍스트 에러로 차단)
    const directFields = ["annualOperatingProfit", "ceoAnnualSalary", "transferPropertyValue", "otherFinancialIncome"];
    for (const key of directFields) {
      if (params.has(key)) {
        const rawVal = params.get(key) || "";
        $(key).value = rawVal;
      }
    }
    return false;
  }

  function init() {
    renderPresets();
    applyInputsToForm(Engine.PRESETS[0].inputs);
    const hadInvalidPreset = applySafeQueryParams();

    // 포맷팅 및 입력 변경 시 즉시 stale 결과 무효화
    for (const id of INT_FIELD_IDS) {
      const el = $(id);
      el.addEventListener("blur", () => {
        const raw = el.value.replace(/,/g, "").trim();
        if (/^\d+$/.test(raw) && raw.length <= 16) {
          const n = Number(raw);
          if (Number.isSafeInteger(n)) {
            isProgrammaticFill = true;
            el.value = n.toLocaleString("ko-KR");
            isProgrammaticFill = false;
          }
        }
      });
    }

    const form = $("corp-form");
    form.addEventListener("input", () => {
      syncConditionalFields();
      invalidateStaleResult();
    });
    form.addEventListener("change", () => {
      syncConditionalFields();
      invalidateStaleResult();
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      runCalculation();
    });

    $("btn-reset").addEventListener("click", () => {
      activePresetId = Engine.PRESETS[0].id;
      for (const child of $("preset-grid").children) {
        child.setAttribute("aria-pressed", String(child.dataset.presetId === activePresetId));
      }
      applyInputsToForm(Engine.PRESETS[0].inputs);
      runCalculation();
    });

    $("btn-copy").addEventListener("click", async () => {
      if (!currentResult) return;
      const text = buildSummaryText(currentResult);
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
          $("copy-feedback").textContent = "클립보드에 요약이 복사되었습니다.";
        }
      } catch (_err) {
        $("copy-feedback").textContent = "복사 권한이 제한된 환경입니다.";
      }
    });

    $("btn-print").addEventListener("click", () => {
      if (!currentResult) return;
      window.print();
    });

    if (!hadInvalidPreset) {
      runCalculation();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
