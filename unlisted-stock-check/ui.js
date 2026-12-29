(function () {
  "use strict";

  const Engine = window.UnlistedStockEngine;
  if (!Engine) return;

  const $ = (id) => document.getElementById(id);

  let currentResult = null;
  let activePresetId = Engine.PRESETS[0].id;
  let isProgrammaticFill = false;

  const INT_FIELD_IDS = [
    "totalIssuedShares",
    "treasuryShares",
    "targetShares",
    "netProfitY1",
    "netProfitY2",
    "netProfitY3",
    "netAssetValue",
    "totalAssets",
    "realEstateAssets",
    "otherStockAssets",
    "totalAssetsAppraised",
    "equityForGoodwill",
    "gajigeupAvgBalance",
    "gajigeupReceivedInterest",
    "totalBorrowingAvgBalance",
    "annualInterestExpense",
    "corpTaxBaseBeforeGajigeup",
    "ceoOtherIncomeTaxBase",
    "treasuryActionShares",
    "acqCostPerShare",
    "customTradePricePerShare",
    "distributableProfitLimit",
  ];

  function fmtWon(n) {
    if (typeof n !== "number" || !Number.isFinite(n)) return "-";
    return `${n.toLocaleString("ko-KR")}원`;
  }

  function fmtSignedWon(n) {
    if (typeof n !== "number" || !Number.isFinite(n)) return "-";
    return n > 0 ? `+${n.toLocaleString("ko-KR")}원` : `${n.toLocaleString("ko-KR")}원`;
  }

  function fmtShares(n) {
    if (typeof n !== "number" || !Number.isFinite(n)) return "-";
    return `${n.toLocaleString("ko-KR")}주`;
  }

  function parsePctToBps(rawStr, label, minBps, maxBps) {
    const s = String(rawStr || "").replace(/,/g, "").trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(s)) {
      return { ok: false, error: `${label}: 0 이상의 숫자(소수 둘째자리까지) 형식으로 입력해 주세요.` };
    }
    const parts = s.split(".");
    const whole = parseInt(parts[0], 10);
    const frac = parseInt((parts[1] || "").padEnd(2, "0"), 10);
    const bps = whole * 100 + frac;
    if (bps < minBps || bps > maxBps) {
      return {
        ok: false,
        error: `${label}: ${(minBps / 100).toFixed(2)}% ~ ${(maxBps / 100).toFixed(2)}% 범위로 입력해 주세요.`,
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
    $("val-tbody").replaceChildren();
    $("gaji-tbody").replaceChildren();
    $("treasury-tbody").replaceChildren();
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

  function applyInputsToForm(inp) {
    isProgrammaticFill = true;
    try {
      $("totalIssuedShares").value = Number(inp.totalIssuedShares).toLocaleString("ko-KR");
      $("treasuryShares").value = Number(inp.treasuryShares || 0).toLocaleString("ko-KR");
      $("treasuryHoldingPurpose").value = inp.treasuryHoldingPurpose || "cancel";
      $("targetShares").value = Number(inp.targetShares || 1).toLocaleString("ko-KR");
      $("netProfitY1").value = Number(inp.netProfitY1 || 0).toLocaleString("ko-KR");
      $("netProfitY2").value = Number(inp.netProfitY2 || 0).toLocaleString("ko-KR");
      $("netProfitY3").value = Number(inp.netProfitY3 || 0).toLocaleString("ko-KR");
      $("netAssetValue").value = Number(inp.netAssetValue || 0).toLocaleString("ko-KR");
      $("totalAssets").value = Number(inp.totalAssets || 0).toLocaleString("ko-KR");
      $("realEstateAssets").value = Number(inp.realEstateAssets || 0).toLocaleString("ko-KR");
      $("otherStockAssets").value = Number(inp.otherStockAssets || 0).toLocaleString("ko-KR");
      $("totalAssetsAppraised").value =
        inp.totalAssetsAppraised === null || inp.totalAssetsAppraised === undefined || inp.totalAssetsAppraised === ""
          ? ""
          : Number(inp.totalAssetsAppraised).toLocaleString("ko-KR");
      $("companyCondition").value = inp.companyCondition || "normal";
      $("includeGoodwill").checked = Boolean(inp.includeGoodwill);
      $("equityForGoodwill").value =
        inp.equityForGoodwill === null || inp.equityForGoodwill === undefined || inp.equityForGoodwill === ""
          ? ""
          : Number(inp.equityForGoodwill).toLocaleString("ko-KR");
      $("rule80Mode").value = inp.rule80Mode || "2026_proviso";
      $("companyScale").value = inp.companyScale || "sme";
      $("isMajorShareholder").checked = Boolean(inp.isMajorShareholder);
      $("has3YrTaxDeficit").checked = Boolean(inp.has3YrTaxDeficit);

      $("gajigeupAvgBalance").value = Number(inp.gajigeupAvgBalance || 0).toLocaleString("ko-KR");
      $("gajigeupReceivedInterest").value = Number(inp.gajigeupReceivedInterest || 0).toLocaleString("ko-KR");
      $("deemedInterestRatePct").value = (Number(inp.deemedInterestRateBps ?? 460) / 100).toFixed(1);
      $("totalBorrowingAvgBalance").value = Number(inp.totalBorrowingAvgBalance || 0).toLocaleString("ko-KR");
      $("annualInterestExpense").value = Number(inp.annualInterestExpense || 0).toLocaleString("ko-KR");
      $("corpTaxBaseBeforeGajigeup").value = Number(inp.corpTaxBaseBeforeGajigeup || 0).toLocaleString("ko-KR");
      $("ceoOtherIncomeTaxBase").value = Number(inp.ceoOtherIncomeTaxBase || 0).toLocaleString("ko-KR");
      $("isSmallRentalCorp").checked = Boolean(inp.isSmallRentalCorp);

      $("treasuryActionShares").value = Number(inp.treasuryActionShares || 0).toLocaleString("ko-KR");
      $("acqCostPerShare").value = Number(inp.acqCostPerShare || 0).toLocaleString("ko-KR");
      $("customTradePricePerShare").value =
        inp.customTradePricePerShare === null || inp.customTradePricePerShare === undefined
          ? ""
          : Number(inp.customTradePricePerShare).toLocaleString("ko-KR");
      $("distributableProfitLimit").value = Number(inp.distributableProfitLimit || 0).toLocaleString("ko-KR");
      $("dividendYear").value = String(inp.dividendYear || 2027);
      $("untaxedSourceNonCancel").checked = Boolean(inp.untaxedSourceNonCancel);
      $("isCgtMajorShareholder").checked = inp.isCgtMajorShareholder !== false;
      $("heldUnder1Year").checked = Boolean(inp.heldUnder1Year);
    } finally {
      isProgrammaticFill = false;
    }
  }

  function collectFormPayload() {
    const preErrors = [];
    const rateRes = parsePctToBps($("deemedInterestRatePct").value, "적용 인정이자율", 0, 5000);
    if (!rateRes.ok) preErrors.push(rateRes.error);

    const customRaw = $("customTradePricePerShare").value.trim();
    const appraisedRaw = $("totalAssetsAppraised").value.trim();
    const eqGwRaw = $("equityForGoodwill").value.trim();

    const payload = {
      totalIssuedShares: $("totalIssuedShares").value,
      treasuryShares: $("treasuryShares").value,
      treasuryHoldingPurpose: $("treasuryHoldingPurpose").value,
      targetShares: $("targetShares").value,
      netProfitY1: $("netProfitY1").value,
      netProfitY2: $("netProfitY2").value,
      netProfitY3: $("netProfitY3").value,
      netAssetValue: $("netAssetValue").value,
      totalAssets: $("totalAssets").value,
      realEstateAssets: $("realEstateAssets").value,
      otherStockAssets: $("otherStockAssets").value,
      totalAssetsAppraised: appraisedRaw === "" ? null : appraisedRaw,
      companyCondition: $("companyCondition").value,
      includeGoodwill: $("includeGoodwill").checked,
      equityForGoodwill: eqGwRaw === "" ? null : eqGwRaw,
      rule80Mode: $("rule80Mode").value,
      companyScale: $("companyScale").value,
      isMajorShareholder: $("isMajorShareholder").checked,
      has3YrTaxDeficit: $("has3YrTaxDeficit").checked,
      gajigeupAvgBalance: $("gajigeupAvgBalance").value,
      gajigeupReceivedInterest: $("gajigeupReceivedInterest").value,
      deemedInterestRateBps: rateRes.ok ? rateRes.value : 460,
      totalBorrowingAvgBalance: $("totalBorrowingAvgBalance").value,
      annualInterestExpense: $("annualInterestExpense").value,
      corpTaxBaseBeforeGajigeup: $("corpTaxBaseBeforeGajigeup").value,
      ceoOtherIncomeTaxBase: $("ceoOtherIncomeTaxBase").value,
      isSmallRentalCorp: $("isSmallRentalCorp").checked,
      treasuryActionShares: $("treasuryActionShares").value,
      acqCostPerShare: $("acqCostPerShare").value,
      customTradePricePerShare: customRaw === "" ? null : customRaw,
      distributableProfitLimit: $("distributableProfitLimit").value,
      dividendYear: $("dividendYear").value,
      untaxedSourceNonCancel: $("untaxedSourceNonCancel").checked,
      isCgtMajorShareholder: $("isCgtMajorShareholder").checked,
      heldUnder1Year: $("heldUnder1Year").checked,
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

  function renderResult(res) {
    currentResult = res;
    document.body.classList.add("has-result");
    $("stale-banner").hidden = true;
    $("copy-feedback").textContent = "";

    const val = res.valuation;
    const gaji = res.gajigeup;
    const trea = res.treasuryStock;

    const hasHighRisk =
      trea.diagnostics.exceedsDistributableLimit ||
      gaji.totalAnnualTaxLeak >= 10_000_000 ||
      trea.diagnostics.unfairTxTriggered;

    const badge = $("verdict-badge");
    badge.textContent = val.methodLabel;
    badge.className = hasHighRisk ? "verdict-badge tone-warn" : "verdict-badge tone-ok";

    const transferOk = trea.transferPathApplicable;
    const sharesBasisLabel = val.treasuryAsAsset ? "발행주식총수(처분 목적 자기주식 포함)" : "유효 발행주식수";
    $("verdict-meta").textContent = `법령 기준일 ${res.asOfDate} · ${sharesBasisLabel} ${fmtShares(val.effectiveShares)}`;
    $("verdict-headline").textContent =
      `1주당 보충적 평가액 ${fmtWon(val.finalPerShare)} · 평가대상(${fmtShares(res.inputs.targetShares)}) 총액 ${fmtWon(val.totalTargetValue)}`;
    $("verdict-summary").textContent =
      `순손익가치 ${fmtWon(val.earningsValuePerShare)} : 순자산가치 ${fmtWon(val.navPerShare)} (${val.earningsWeight}:${val.navWeight} 가중평균 ${fmtWon(val.weightedAvgPerShare)}, 80% 하한 ${fmtWon(val.navFloor80PerShare)}) · ` +
      `가지급금 연간 세금 유출 ${fmtWon(gaji.totalAnnualTaxLeak)} · ` +
      (transferOk
        ? `자기주식 소각 의제배당세 ${fmtWon(trea.deemedDividend.totalTax)} vs 처분양도세 ${fmtWon(trea.transferCgt.totalTax)}.`
        : `자기주식 취득 의제배당세 ${fmtWon(trea.deemedDividend.totalTax)} (2027.1.1 이후 회사 취득분은 취득 목적과 관계없이 의제배당).`);

    // KPI Grid
    const kpiGrid = $("kpi-grid");
    kpiGrid.replaceChildren();
    const kpis = [
      {
        label: "1주당 최종 보충적 평가액",
        value: fmtWon(val.finalPerShare),
        sub: val.controlPremiumApplies
          ? `할증 전 ${fmtWon(val.prePremiumPerShare)} + 최대주주 20% 할증(${fmtWon(val.premiumAmountPerShare)})`
          : `할증 배제: ${val.premiumExclusionReason}`,
        cls: "kpi-card is-highlight",
      },
      {
        label: "가지급금 연간 추가 세금 유출",
        value: fmtWon(gaji.totalAnnualTaxLeak),
        sub: `인정이자 상여 ${fmtWon(gaji.deemedInterestBonus)} + 지급이자 부인 ${fmtWon(gaji.disallowedInterest)}`,
        cls: gaji.totalAnnualTaxLeak > 0 ? "kpi-card is-warn" : "kpi-card",
      },
      transferOk
        ? {
            label: "자기주식 소각 vs 양도 세액 차이",
            value: fmtSignedWon(trea.diagnostics.taxDiffDeemedMinusTransfer),
            sub: `의제배당 ${fmtWon(trea.deemedDividend.totalTax)} vs 양도+거래세 ${fmtWon(trea.transferCgt.totalTax)}`,
            cls: trea.diagnostics.exceedsDistributableLimit ? "kpi-card is-warn" : "kpi-card",
          }
        : {
            label: "자기주식 취득 의제배당 세액 (2027.1.1 이후 회사 취득분)",
            value: fmtWon(trea.deemedDividend.totalTax),
            sub: "취득 목적과 관계없이 의제배당 · 처분 양도 비교는 2026.12.31까지 회사 취득분만 해당",
            cls: trea.diagnostics.exceedsDistributableLimit ? "kpi-card is-warn" : "kpi-card",
          },
    ];
    for (const k of kpis) {
      const card = document.createElement("div");
      card.className = k.cls;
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

    // Table 1: Valuation Breakdown
    const valTbody = $("val-tbody");
    valTbody.replaceChildren();
    const rePctText = `${(val.realEstateRatioBps / 100).toFixed(2)}%`;
    const stkPctText = `${(val.otherStockRatioBps / 100).toFixed(2)}%`;
    // 주식 비율의 분모(상증세법 평가액 기준 자산총액) — 타법인 주식이 있을 때만 어느 값을 썼는지 적는다
    const stkBasisText =
      res.inputs.otherStockAssets > 0
        ? (val.stockRatioBasis === "appraised"
            ? ` · 주식 비율 분모 = 평가액 기준 자산총액 ${fmtWon(val.stockRatioTotalAssets)}`
            : ` · 주식 비율 분모 = 자산총액 칸 값 ${fmtWon(val.stockRatioTotalAssets)} (평가액 기준 자산총액 미입력)`) +
          (val.treasuryAsAsset ? " · 처분 목적 자기주식은 뺀 비율" : "")
        : "";
    // 80% 이상 법인 특례(상증령 §54④3·5호)로 평가했는지는 비율이 아니라 엔진이 고른 평가 방법으로 가른다.
    // 청산·휴폐업·3년 미만 법인(§54④1·2·6호)은 비율이 80%를 넘어도 단서(가중평균 비교) 없이 순자산가치로 평가한다.
    const asset80Applied = ["ASSET_80_PROVISO_WEIGHTED", "ASSET_80_PROVISO_NAV100", "NAV_100_ASSET_80_LEGACY"].includes(val.methodCode);
    const valRows = [
      val.treasuryAsAsset
        ? [
            "발행주식총수 (처분 목적 자기주식 포함)",
            fmtShares(val.effectiveShares),
            `자기주식 ${fmtShares(res.inputs.treasuryShares)}는 분모에 넣고 1주당 평가액으로 자산에 가산 ${fmtWon(val.treasuryAssetValue)} (대법원 2025두33647)`,
            false,
          ]
        : [
            "유효 발행주식총수 (소각 목적 자기주식 차감)",
            fmtShares(val.effectiveShares),
            `발행총수 ${fmtShares(res.inputs.totalIssuedShares)} − 소각·감자 목적 자기주식 ${fmtShares(res.inputs.treasuryShares)} (분모 제외)`,
            false,
          ],
      [
        "1주당 최근 3년 가중평균 순손익액 (표시 절사값)",
        fmtWon(val.weightedProfitPerShare),
        `{(직전1년×3)+(직전2년×2)+(직전3년×1)} ÷ (6 × ${val.treasuryAsAsset ? "발행주식총수" : "유효주식수"}) 원 미만 절사 표시, 음수 시 0원 (상증령 §56①)`,
        false,
      ],
      [
        "1주당 순손익가치 (10% 환원)",
        fmtWon(val.earningsValuePerShare),
        `절사 전 원시 1주당 가중평균 순손익액을 환원율 10%(0.10)로 나눈 뒤 최종 1원 미만 절사 (상증령 §54① · 시행규칙 §17)`,
        false,
      ],
      ...(res.inputs.includeGoodwill
        ? [
            [
              "영업권 평가액 자동 합산 (상증령 §55③ · §59②)",
              fmtWon(val.goodwillAmount),
              val.goodwillExcludedReasons && val.goodwillExcludedReasons.length > 0
                ? `합산 제외: ${val.goodwillExcludedReasons.join(", ")}`
                : `최근 3년 가중평균 순손익 50% − 자기자본(0원 하한 ${fmtWon(val.goodwillEquityFloored)}, 기본통칙 63-59…2) 10% 초과이익 × 5년 10% 연금현가(610510/161051, 시행규칙 §16②) → 영업권 합산 후 순자산 ${fmtWon(val.effectiveNetAsset)}`,
              false,
            ],
          ]
        : []),
      [
        "1주당 순자산가치 (0원 하한)",
        fmtWon(val.navPerShare),
        val.treasuryAsAsset
          ? `{자기주식 외 순자산가액(${fmtWon(val.effectiveNetAsset)}) + 자기주식 가액(${fmtWon(val.treasuryAssetValue)})} ÷ 발행주식총수${
              val.effectiveNetAsset < 0 ? ", 합계가 0원 이하이면 0원" : ""
            } (상증령 §54② · §55① · 대법원 2025두33647)`
          : `순자산가액(${fmtWon(val.flooredNetAsset)}) ÷ 유효주식수 (상증령 §54② · §55①)`,
        false,
      ],
      [
        "부동산등 / 타법인주식 자산비율",
        `부동산 ${rePctText} / 주식 ${stkPctText}`,
        (val.isRealEstate80 || val.isStock80
          ? asset80Applied
            ? val.methodCode === "NAV_100_ASSET_80_LEGACY"
              ? "80% 이상 해당 → 2026.2.27 개정 전 구법(순자산 100%)으로 비교"
              : "80% 이상 해당 → 상증령 §54④(2026.2.27 개정 단서) 적용"
            : "80% 이상이지만 위 법인 상태에 따라 순자산가치 100%로 평가 (§54④ 단서의 가중평균 비교 없음)"
          : val.isRealEstate50
          ? "부동산 50% 이상(80% 미만) → 부동산과다보유법인(2:3 가중)"
          : "50% 미만 → 일반법인(3:2 가중)") + stkBasisText,
        false,
      ],
      [
        `가중평균액 (${val.earningsWeight}:${val.navWeight}) vs 80% 순자산 하한`,
        `${fmtWon(val.weightedAvgPerShare)} / 하한 ${fmtWon(val.navFloor80PerShare)}`,
        val.floor80Triggered ? "가중평균 < 80% NAV → 순자산 80% 하한 발동 (§54① 단서)" : val.methodLabel,
        false,
      ],
      [
        "할증 전 1주당 평가액",
        fmtWon(val.prePremiumPerShare),
        val.reform2026DeltaPerShare !== 0
          ? `2026.2.27 개정 전 구법(${fmtWon(val.legacyPre2026FinalPerShare)}) 대비 주당 ${fmtSignedWon(val.reform2026DeltaPerShare)}`
          : val.methodLabel,
        false,
      ],
      [
        "최대주주등 20% 할증평가 (§63③)",
        val.controlPremiumApplies ? `+${fmtWon(val.premiumAmountPerShare)} (+20%)` : "0원 (할증 배제)",
        val.controlPremiumApplies ? "일반·대기업 최대주주등 지분 20% 가산" : val.premiumExclusionReason,
        false,
      ],
      [
        `최종 1주당 평가액 / 대상(${fmtShares(res.inputs.targetShares)}) 총액`,
        `${fmtWon(val.finalPerShare)} / 총 ${fmtWon(val.totalTargetValue)}`,
        `평가심의위원회 심의 신청 가능 범위(70%~130%, §54⑥): ${fmtWon(val.committeeBandLow70)} ~ ${fmtWon(val.committeeBandHigh130)}`,
        true,
      ],
    ];
    for (const [col1, col2, col3, isTot] of valRows) {
      const tr = document.createElement("tr");
      if (isTot) tr.className = "row-total";
      tr.append(makeCell(col1, "", ""), makeCell(col2, "num", "산출 금액 / 비율"), makeCell(col3, "", "적용 산식 및 근거"));
      valTbody.appendChild(tr);
    }

    // Table 2: Gajigeup Breakdown
    const gajiTbody = $("gaji-tbody");
    gajiTbody.replaceChildren();
    const gajiRows = [
      [
        "인정이자 총액 (연평균 잔액 × 이자율)",
        fmtWon(gaji.grossDeemedInterest),
        `가지급금 ${fmtWon(res.inputs.gajigeupAvgBalance)} × ${(res.inputs.deemedInterestRateBps / 100).toFixed(2)}% (당좌대출이자율 4.6%, 시행규칙 §43②)`,
        false,
      ],
      [
        "인정이자 익금산입 · 대표이사 상여처분액",
        fmtWon(gaji.deemedInterestBonus),
        gaji.deemedInterestBelowThreshold
          ? `인정이자와 받은 이자 ${fmtWon(res.inputs.gajigeupReceivedInterest)}의 차액 ${fmtWon(gaji.interestGap)}이 3억원 미만이고 인정이자의 5% 미만이라 익금산입하지 않음 (법인세법 시행령 §88③)`
          : `인정이자 총액 − 실제 약정·수령이자 ${fmtWon(res.inputs.gajigeupReceivedInterest)} (차액이 3억원 이상이거나 인정이자의 5% 이상일 때 익금산입 · 법인세법 §52 · 시행령 §88③·§89③)`,
        false,
      ],
      [
        "차입금 지급이자 손금불산입액",
        fmtWon(gaji.disallowedInterest),
        `지급이자 ${fmtWon(res.inputs.annualInterestExpense)} × 차입금 대비 가지급금 비율 ${(gaji.disallowRatioBps / 100).toFixed(2)}% (100% 한도, 법인세법 §28①4호나목)`,
        false,
      ],
      [
        "법인세 + 법인지방소득세 추가 부담액",
        fmtWon(gaji.extraCorpTax),
        `과세표준 +${fmtWon(gaji.deemedInterestBonus + gaji.disallowedInterest)} 증가에 따른 2026 법인세 증분`,
        false,
      ],
      [
        "대표이사 상여처분 소득세 + 지방소득세 추가액",
        fmtWon(gaji.extraCeoBonusTax),
        `기존 과표 ${fmtWon(res.inputs.ceoOtherIncomeTaxBase)} 위에 인정이자 상여 합산 시 누진세율 증분`,
        false,
      ],
      [
        "가지급금 보유로 인한 연간 총 세금 유출액",
        fmtWon(gaji.totalAnnualTaxLeak),
        `특수관계 소멸 시까지 원금 미회수 시 일시 상여처분 예상 세금폭탄(대법원 2026두30419): ${fmtWon(gaji.unrecoveredPrincipalTaxBomb)}`,
        true,
      ],
    ];
    for (const [c1, c2, c3, isTot] of gajiRows) {
      const tr = document.createElement("tr");
      if (isTot) tr.className = "row-total";
      tr.append(makeCell(c1, "", ""), makeCell(c2, "num", "연간 금액"), makeCell(c3, "", "세무 처리 및 해설"));
      gajiTbody.appendChild(tr);
    }

    // Table 3: Treasury Stock Comparison
    const treaTbody = $("treasury-tbody");
    treaTbody.replaceChildren();
    const treaRows = [
      [
        `총 매입·소각 대금 (${fmtShares(res.inputs.treasuryActionShares)} × ${fmtWon(trea.unitPrice)})`,
        trea.grossProceeds,
        trea.grossProceeds,
        0,
        false,
      ],
      ["당초 취득원가 합계", trea.totalAcqCost, trea.totalAcqCost, 0, false],
      [
        "의제배당액 / 양도소득금액 (양도 시 증권거래세 0.35% 필요경비 차감 반영 · 소득세법 §97①3호)",
        trea.gain,
        trea.transferCgt.transferGainAfterStt,
        trea.gain - trea.transferCgt.transferGainAfterStt,
        false,
      ],
      [
        "양도소득 과세표준 (기본공제 250만원 차감 후 · 소득세법 §103①2호)",
        0,
        trea.transferCgt.cgtTaxBase,
        -trea.transferCgt.cgtTaxBase,
        false,
      ],
      [
        `국세 (종합·배당소득세[가산 ${trea.grossUpRatePct}%] vs 양도소득세)`,
        trea.deemedDividend.nationalTax,
        trea.transferCgt.nationalTax,
        trea.deemedDividend.nationalTax - trea.transferCgt.nationalTax,
        false,
      ],
      [
        "개인지방소득세 (10%)",
        trea.deemedDividend.localTax,
        trea.transferCgt.localTax,
        trea.deemedDividend.localTax - trea.transferCgt.localTax,
        false,
      ],
      [
        "증권거래세 (비상장 0.35%, 증권거래세법 §8①)",
        0,
        trea.transferCgt.securitiesTxTax,
        -trea.transferCgt.securitiesTxTax,
        false,
      ],
      [
        "총 납부세액 합계",
        trea.deemedDividend.totalTax,
        trea.transferCgt.totalTax,
        trea.diagnostics.taxDiffDeemedMinusTransfer,
        true,
      ],
      [
        "주주 세후 실수령 현금",
        trea.deemedDividend.netAfterTaxProceeds,
        trea.transferCgt.netAfterTaxProceeds,
        trea.deemedDividend.netAfterTaxProceeds - trea.transferCgt.netAfterTaxProceeds,
        true,
      ],
    ];
    for (const [label, v1, v2, diff, isTot] of treaRows) {
      const tr = document.createElement("tr");
      if (isTot) tr.className = "row-total";
      // 2027.1.1 이후 회사 취득분은 양도소득 경로가 없으므로 ②열과 차이를 금액으로 보여 주지 않는다
      tr.append(
        makeCell(label, "", ""),
        makeCell(fmtWon(v1), "num", transferOk ? "① 소각 목적 (의제배당)" : "① 의제배당 (취득 목적 무관)"),
        makeCell(transferOk ? fmtWon(v2) : "해당 없음", "num", "② 처분 전제 (양도소득 · 2026.12.31까지 회사 취득분)"),
        makeCell(transferOk ? fmtSignedWon(diff) : "-", "num", "차이 (① − ②)")
      );
      treaTbody.appendChild(tr);
    }

    // Alerts
    const alertList = $("alert-list");
    alertList.replaceChildren();
    const alerts = [];

    if (res.inputs.companyCondition === "consecutive_losses_nav100") {
      alerts.push({
        warn: true,
        title: "구 상증세법 시행령 §54④4호(3년 계속 결손법인 순자산 100%) 삭제 주의 (2018.2.13 대통령령 제28638호): ",
        body: "2026년 현행 세법상 계속기업인 3년 연속 결손법인은 순자산 100%가 아니라 '일반 계속법인(순자산가치 80% 하한, §54① 단서)' + '3년 연속 결손금 최대주주 20% 할증 배제(§53⑧1호)'를 적용합니다. 현행 신고용 평가 시 법인 상태를 '일반 계속법인'으로 변경하세요.",
      });
    }

    if (trea.diagnostics.exceedsDistributableLimit) {
      alerts.push({
        warn: true,
        title: "상법 제341조 배당가능이익 한도 초과 경보 (매매 무효·가지급금 전환 위험): ",
        body: `자기주식 취득대금(${fmtWon(trea.grossProceeds)})이 직전 결산기 배당가능이익 한도(${fmtWon(res.inputs.distributableProfitLimit)})를 ${fmtWon(trea.diagnostics.excessOverDistributable)} 초과합니다. 상법 §341 위반 취득은 무효가 되어 지급액 전액이 업무무관 가지급금으로 과세될 위험이 매우 높습니다.`,
      });
    }

    if (res.inputs.treasuryActionShares > 0 || res.inputs.treasuryShares > 0) {
      alerts.push({
        warn: true,
        title: "상법 제341조의4 자기주식 소각의무 (2026.3.6 시행): ",
        body: "회사가 취득한 자기주식은 취득일부터 1년 안에 소각해야 합니다. 처분 목적으로 보유하려면 법이 정한 사유(주주 균등 처분, 임직원 보상, 우리사주제도, 법령에 따른 활용, 정관에 정한 경영상 목적)에 해당하면서 자기주식보유처분계획을 매년 주주총회에서 승인받아야 합니다. 시행 전부터 보유한 자기주식도 시행일부터 6개월이 지난 날부터 1년 안에 소각 대상입니다.",
      });
    }

    if (!transferOk && res.inputs.treasuryActionShares > 0) {
      alerts.push({
        warn: true,
        title: "2027.1.1 이후 회사 취득 자기주식 — 취득 목적과 관계없이 의제배당: ",
        body:
          "2027.1.1 이후 회사가 주주에게서 직접 사들이는 자기주식은 취득 목적과 관계없이 주주의 차익이 의제배당으로 과세됩니다(소득세법 제17조제2항제1호의2, 2026.12.22 개정). 처분 목적 양도소득 비교는 2026.12.31까지 회사가 취득한 경우에만 해당합니다." +
          (trea.grossUpExcludedBy17_3
            ? " (선택 반영: 법인세 미과세 재원 + 비소각 목적 취득에 해당하여 소득세법 §17③1호의2에 따라 배당가산 11% 및 배당세액공제를 제외했습니다.)"
            : ""),
      });
      alerts.push({
        warn: trea.diagnostics.treasuryCapGift2027PriceGap,
        title: "2027.1.1 시행 자기주식 처분·취득 자본거래 증여세 및 법인세 개정 (상증세법 §39③·§39의2② · 법인세법 §17①7·§20제3): ",
        body:
          "2027.1.1 이후 법인이 자기주식을 저가·고가 처분할 때는 증자 이익 증여(상증세법 §39③), 불균등·저가·고가 취득할 때는 대금지급일을 증여일로 하여 감자 이익 증여(§39의2②) 규정이 준용되므로 일반 양수도 기준(§35, 30%·3억원) 미달만으로 증여세 무위험으로 판단하면 안 됩니다. 또한 법인 단계에서는 2027.1.1 이후 자기주식 처분이익 익금불산입·처분손실 손금불산입(법인세법 §17①7·§20제3, 부칙 §3②③에 따라 2026 사업연도 상법 §342 시가 처분분 일괄 조기적용 선택 가능)이 적용되며, 상법 §461조의2 자본준비금 감액배당도 비상장법인 주주는 주식 취득가액 초과분부터 배당소득 과세(소득세법 §17④)됩니다.",
      });
    }

    alerts.push({
      warn: false,
      title: "2027~2028 주식 평가특례 개정 참고 (상증세법 §63②4·§63④~⑥): ",
      body:
        "2027.1.1 이후 상속·증여분부터 대통령령으로 정하는 해외 증권시장 상장 신청 법인 주식도 상장 추진 평가특례 대상에 포함되며(상증세법 §63②4), 2028.1.1 이후에는 상장주식 최대주주 지분의 시가가 순자산가치의 80% 미만일 때 보충적 평가 하한 특례(§63④~⑥, 세부 범위는 대통령령 위임)가 시행될 예정입니다.",
    });

    if (transferOk && trea.diagnostics.taxDiffDeemedMinusTransfer > 0) {
      alerts.push({
        warn: true,
        title: "처분 목적 양도 신고 후 소각·장기 방치 시 의제배당 추징 리스크 (대법원 2008두19628 · 2016두49525): ",
        body: `실제 제3자·임직원 재처분 계획 없이 자본 환급·가지급금 상계 목적으로 취득하면 의제배당으로 재과세되어 세액 차액 ${fmtWon(trea.diagnostics.taxDiffDeemedMinusTransfer)} 및 과소신고가산세(약 ${fmtWon(trea.diagnostics.underreportPenalty10Pct)})·납부지연가산세가 추징될 수 있습니다.`,
      });
    }

    if (trea.diagnostics.unfairTxTriggered) {
      alerts.push({
        warn: true,
        title: "보충적 평가액 대비 매매단가 괴리 — 부당행위계산부인 / 증여세 경보: ",
        body: `약정 거래총액이 보충적 평가총액과 ${fmtWon(trea.diagnostics.priceGapAbs)} 차이 납니다. 시가 대비 5% 또는 3억원 이상 괴리 시 부당행위계산부인(법인세법 §52·소득세법 §101), ${
          trea.diagnostics.giftTax35Triggered ? "30% 또는 3억원 이상 괴리로 저가·고가양도 증여세(상증세법 §35)까지 동시 발동" : "30% 또는 3억원 이상이면 증여세(§35) 발동"
        } 대상입니다.`,
      });
    }

    if (asset80Applied) {
      const provisoWeighted = val.methodCode === "ASSET_80_PROVISO_WEIGHTED";
      alerts.push({
        warn: provisoWeighted || val.methodCode === "NAV_100_ASSET_80_LEGACY",
        title:
          val.methodCode === "NAV_100_ASSET_80_LEGACY"
            ? "2026.2.27 개정 전 구법 비교값: "
            : "2026.2.27 개정 상증세법 시행령 제54조제4항 단서 적용 법인: ",
        body:
          val.methodCode === "NAV_100_ASSET_80_LEGACY"
            ? "부동산 또는 주식 비율이 80% 이상인 법인을 순자산가치 100%로 평가하던 개정 전 방식입니다. 현행은 가중평균액이 1주당 순자산가치보다 높으면 가중평균액으로 평가하므로, 신고용 평가액은 현행 방식을 선택해 다시 계산해 주세요."
            : provisoWeighted
            ? `부동산 또는 주식 비율이 80% 이상이면서 가중평균액(${fmtWon(val.weightedAvgPerShare)})이 1주당 순자산가치(${fmtWon(val.navPerShare)})보다 높아, 개정 단서에 따라 가중평균 평가액이 채택되었습니다(구법 대비 주당 ${fmtSignedWon(val.reform2026DeltaPerShare)} 상승).`
            : `부동산 또는 주식 비율이 80% 이상이며 가중평균액이 순자산가치 이하이므로 1주당 순자산가치(100%)로 평가되었습니다.`,
      });
    }

    if (gaji.totalAnnualTaxLeak > 0) {
      alerts.push({
        warn: true,
        title: "업무무관 가지급금 1년 내 이자 회수 및 퇴임 전 정리 필수 (대법원 2026두30419): ",
        body: `매년 ${fmtWon(gaji.totalAnnualTaxLeak)}의 법인세·소득세가 유출되고 있으며, 이자 발생 사업연도 종료 후 1년 내 미회수 또는 퇴임·지분매각(특수관계 소멸) 시점까지 원금 미회수 시 최대 ${fmtWon(gaji.unrecoveredPrincipalTaxBomb)}의 상여처분 소득세가 일시 부과될 수 있습니다.`,
      });
    }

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
    const v = res.valuation;
    const g = res.gajigeup;
    const t = res.treasuryStock;
    return [
      `[재무해결사] 비상장주식 보충적 평가(§63) · 가지급금 · 자기주식 진단 요약 (기준일 ${res.asOfDate})`,
      `1. 비상장주식 평가: 1주당 ${fmtWon(v.finalPerShare)} (${v.methodLabel}) / 대상 ${fmtShares(res.inputs.targetShares)} 총액 ${fmtWon(v.totalTargetValue)}`,
      `   - ${v.treasuryAsAsset ? "발행주식총수(처분 목적 자기주식 포함)" : "유효주식수"} ${fmtShares(v.effectiveShares)} / 순손익가치 ${fmtWon(v.earningsValuePerShare)} / 순자산가치 ${fmtWon(v.navPerShare)} (80% 하한 ${fmtWon(v.navFloor80PerShare)})`,
      `2. 가지급금 리스크: 인정이자 상여처분 ${fmtWon(g.deemedInterestBonus)} + 지급이자 손금불산입 ${fmtWon(g.disallowedInterest)} → 연간 추가 세금 ${fmtWon(g.totalAnnualTaxLeak)}`,
      t.transferPathApplicable
        ? `3. 자기주식(${fmtShares(res.inputs.treasuryActionShares)}) 비교: 소각 의제배당세 ${fmtWon(t.deemedDividend.totalTax)} vs 처분 양도·거래세 ${fmtWon(t.transferCgt.totalTax)} (차액 ${fmtSignedWon(t.diagnostics.taxDiffDeemedMinusTransfer)})`
        : `3. 자기주식(${fmtShares(res.inputs.treasuryActionShares)}): 의제배당세 ${fmtWon(t.deemedDividend.totalTax)} (2027.1.1 이후 회사 취득분은 취득 목적과 관계없이 의제배당 · 처분 양도 비교는 2026.12.31까지 회사 취득분만 해당)`,
      `※ 본 결과는 사전 진단 참고용이며 세무 신고 확정 전 공인회계사의 개별 검토가 필요합니다.`,
    ].join("\n");
  }

  function runCalculation() {
    const { preErrors, payload } = collectFormPayload();
    const diag = Engine.diagnoseUnlistedStock(payload);
    if (preErrors.length > 0 || !diag.ok) {
      const merged = preErrors.concat(diag.ok ? [] : diag.errors || ["입력값 검증에 실패했습니다."]);
      showErrors(merged);
      return;
    }
    hideErrors();
    renderResult(diag);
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

    const directFields = ["totalIssuedShares", "treasuryShares", "netAssetValue", "totalAssets", "gajigeupAvgBalance"];
    for (const key of directFields) {
      if (params.has(key)) {
        $(key).value = params.get(key) || "";
      }
    }
    return false;
  }

  function init() {
    renderPresets();
    applyInputsToForm(Engine.PRESETS[0].inputs);
    const hadInvalidPreset = applySafeQueryParams();

    for (const id of INT_FIELD_IDS) {
      const el = $(id);
      el.addEventListener("blur", () => {
        const raw = el.value.replace(/,/g, "").trim();
        if (raw === "") return;
        if (/^[+-]?\d+$/.test(raw) && raw.length <= 16) {
          const n = Number(raw);
          if (Number.isSafeInteger(n)) {
            isProgrammaticFill = true;
            el.value = n.toLocaleString("ko-KR");
            isProgrammaticFill = false;
          }
        }
      });
    }

    const form = $("stock-form");
    form.addEventListener("input", invalidateStaleResult);
    form.addEventListener("change", invalidateStaleResult);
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
          $("copy-feedback").textContent = "클립보드에 진단 요약이 복사되었습니다.";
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
