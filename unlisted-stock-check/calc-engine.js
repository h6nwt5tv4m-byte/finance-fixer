/**
 * 비상장주식 보충적 평가(상증세법 §63·시행령 §54~56) + 대표이사 가지급금(4.6%)·자기주식 세무 리스크 진단 엔진
 * 기준 법령: 2026-12-26 현행 대한민국 세법·상법·대법원 판례
 *  - 상속세 및 증여세법 제63조제1항제1호나목·제3항(최대주주 20% 할증 및 중소·중견·3년연속결손법인 할증 배제)
 *  - 상속세 및 증여세법 시행령 제53조제6항~제8항, 제54조제1항~제6항(2026.2.27 공포·시행 대통령령 제36131호 부칙 §1·§11 반영:
 *    일반 3:2, 부동산과다 >=50% 2:3, 순자산가치 80% 하한, 부동산/주식 >=80% §54④ 단서 max(가중평균, 순자산가치),
 *    사업개시 3년 미만·청산·휴폐업 순자산가치 100%)
 *  - 자기주식(시행령 문언은 '발행주식총수'이고 자기주식 규정은 없음 — 해석·판례로 구분):
 *    소각·감자 목적 자기주식은 발행주식총수에서 제외(국세청 사전-2019-법령해석재산-0633),
 *    처분 목적 일시 보유 자기주식은 발행주식총수에 넣고 자기주식을 자산으로 가산
 *    (대법원 2025.10.30. 선고 2025두33647: X = {자기주식 외 순자산가액 + 자기주식수 × X} ÷ 발행주식총수 × 80%.
 *     판결은 §54① 단서(80% 하한) 구간의 산식이고, 가중평균·순자산 100% 구간은 같은 원리로 푼 값)
 *  - 최대주주 할증 제외: 시행령 제53조제8항제5호(사업개시 3년 이내 + 기업회계기준 영업이익 모두 0 이하),
 *    제6호(신고기한 내 청산이 확정된 경우만 — 휴·폐업, 존속기한 3년 이내는 제외 사유 아님)
 *  - 부동산등 비율(50%·80%)의 자산총액·부동산등 가액: 소득세법 시행령 제158조제4항(장부가액, 토지·건물은 기준시가가 크면 기준시가,
 *    기획재정부 조세법령운용과-1086)
 *  - 주식등 비율(80%, 시행령 제54조제4항제5호)의 자산총액·주식등 가액: 상증세법 제60조~제66조 평가액(기획재정부 재산세제과-943, 2020.10.27).
 *    평가액 기준 자산총액(totalAssetsAppraised)을 따로 받고, 비우면 자산총액(totalAssets) 값을 그대로 쓴다.
 *  - 상속세 및 증여세법 시행령 제55조(순자산가액 0원 하한), 제56조(최근 3년 순손익액 3:2:1 가중평균, 음수 시 0원)
 *  - 상속세 및 증여세법 시행규칙 제17조(순손익가치환원율 연 10%)
 *  - 법인세법 제28조제1항제4호나목·시행령 제53조제2항(업무무관 가지급금 지급이자 손금불산입, 총차입금 한도)
 *  - 법인세법 제52조·시행령 제89조제3항·시행규칙 제43조제2항(당좌대출이자율 연 4.6% 인정이자 익금산입·대표 상여처분)
 *  - 법인세법 시행령 제88조제1항제6호·제3항(시가 이자와 받은 이자의 차액이 3억원 이상이거나 시가 이자의 5% 이상일 때만 적용)
 *  - 대법원 2026.8.12. 선고 2026두30419(1년 내 이자 미회수·특수관계 소멸 미회수 가지급금 익금산입·상여처분)
 *  - 소득세법 제17조제2항제1호(주식소각·감자 의제배당), 제17조제3항·부칙(제21221호) 제14조(배당가산율 2026년 10% / 2027년 11%),
 *    제56조(배당세액공제), 제62조(금융소득종합과세 비교과세), 제103조제1항제2호(주식 양도기본공제 250만원), 제104조제1항제11호(주식 양도세율)
 *  - 소득세법 제17조제2항제1호의2·제94조제1항제3호 후단(법률 제22151호, 2026.12.22 공포, 2027.1.1 시행):
 *    2027.1.1 이후 법인이 주주에게서 직접 취득하는 자기주식은 취득 목적과 관계없이 주주의 차익이 의제배당.
 *    처분 목적 양도소득 경로는 2026.12.31까지 법인이 취득한 경우에만 계산한다(dividendYear >= 2027 이면 계산하지 않음).
 *  - 증권거래세법 제8조제1항(비상장주식 증권거래세 0.35% = 1만분의 35), 상법 제341조(배당가능이익 한도 내 자기주식 취득),
 *    상법 제341조의4(2026.3.6 시행: 취득일부터 1년 내 소각, 보유·처분은 자기주식보유처분계획 주주총회 승인)
 *  - 국고금 관리법 제47조제2항(국세 과세표준 1원 미만 끝수 절사 — 모든 계산은 비음수 BigInt 정수 나눗셈)
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.UnlistedStockEngine = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const AS_OF_DATE = "2026-12-26";
  const ENGINE_VERSION = "2026.12.29-2027law";
  const MAX_VAL_KRW = 1_000_000_000_000_000n; // 1,000조 원
  const MAX_SHARES = 100_000_000_000n;        // 1,000억 주
  const MAX_SAFE_BIG = BigInt(Number.MAX_SAFE_INTEGER);

  const CONSTANTS = Object.freeze({
    AS_OF_DATE,
    ENGINE_VERSION,
    CAPITALIZATION_RATE_PCT: 10,
    NAV_FLOOR_PCT: 80,
    REAL_ESTATE_HEAVY_PCT: 50,
    ASSET_80_PCT: 80,
    CONTROL_PREMIUM_PCT: 20,
    OVERDRAFT_DEEMED_RATE_BPS: 460, // 연 4.6%
    STOCK_CGT_BASIC_DEDUCTION: 2_500_000,
    STT_UNLISTED_BPS10: 35,         // 0.35% (35 / 10000)
    FIN_COMP_THRESHOLD: 20_000_000,
  });

  const PRESETS = Object.freeze([
    {
      id: "sme-mfg-gajigeup",
      label: "일반 중소 제조법인 + 가지급금 3억 + 자기주식 5,000주",
      summary: "3:2 가중평가 · 소각 목적 자기주식 분모 제외 · 인정이자 4.6% · 2027 취득분 의제배당",
      inputs: {
        totalIssuedShares: 50_000,
        treasuryShares: 5_000,
        targetShares: 5_000,
        netProfitY1: 450_000_000,
        netProfitY2: 360_000_000,
        netProfitY3: 270_000_000,
        netAssetValue: 3_600_000_000,
        totalAssets: 6_000_000_000,
        realEstateAssets: 1_800_000_000,
        otherStockAssets: 0,
        companyCondition: "normal",
        rule80Mode: "2026_proviso",
        companyScale: "sme",
        isMajorShareholder: true,
        has3YrTaxDeficit: false,
        gajigeupAvgBalance: 300_000_000,
        gajigeupReceivedInterest: 0,
        deemedInterestRateBps: 460,
        totalBorrowingAvgBalance: 800_000_000,
        annualInterestExpense: 44_000_000,
        corpTaxBaseBeforeGajigeup: 350_000_000,
        isSmallRentalCorp: false,
        ceoOtherIncomeTaxBase: 95_000_000,
        treasuryActionShares: 5_000,
        acqCostPerShare: 10_000,
        customTradePricePerShare: null,
        isCgtMajorShareholder: true,
        heldUnder1Year: false,
        dividendYear: 2027,
        distributableProfitLimit: 1_200_000_000,
      },
    },
    {
      id: "realestate-82pct-reform",
      label: "부동산 82% 보유 고수익 법인 (2026.2.27 개정 상증령 §54④ 단서)",
      summary: "부동산 >=80% · 가중평균(2:3) > 순자산 100% 구간 · 구법 대비 평가액 상승 검증",
      inputs: {
        totalIssuedShares: 100_000,
        treasuryShares: 0,
        targetShares: 20_000,
        netProfitY1: 1_200_000_000,
        netProfitY2: 1_000_000_000,
        netProfitY3: 800_000_000,
        netAssetValue: 5_000_000_000,
        totalAssets: 10_000_000_000,
        realEstateAssets: 8_200_000_000,
        otherStockAssets: 0,
        companyCondition: "normal",
        rule80Mode: "2026_proviso",
        companyScale: "sme",
        isMajorShareholder: true,
        has3YrTaxDeficit: false,
        gajigeupAvgBalance: 200_000_000,
        gajigeupReceivedInterest: 2_000_000,
        deemedInterestRateBps: 460,
        totalBorrowingAvgBalance: 2_000_000_000,
        annualInterestExpense: 90_000_000,
        corpTaxBaseBeforeGajigeup: 900_000_000,
        isSmallRentalCorp: true,
        ceoOtherIncomeTaxBase: 120_000_000,
        treasuryActionShares: 10_000,
        acqCostPerShare: 5_000,
        customTradePricePerShare: null,
        isCgtMajorShareholder: true,
        heldUnder1Year: false,
        dividendYear: 2026,
        distributableProfitLimit: 2_000_000_000,
      },
    },
    {
      id: "nav-floor-80-large-premium",
      label: "일반 대기업 최대주주 할증(+20%) + 80% 순자산 하한 발동",
      summary: "적자 전환으로 순손익가치 저하 → 80% NAV 하한 적용 후 최대주주 20% 할증 가산",
      inputs: {
        totalIssuedShares: 200_000,
        treasuryShares: 0,
        targetShares: 50_000,
        netProfitY1: -300_000_000,
        netProfitY2: 100_000_000,
        netProfitY3: 200_000_000,
        netAssetValue: 20_000_000_000,
        totalAssets: 35_000_000_000,
        realEstateAssets: 19_000_000_000,
        otherStockAssets: 2_000_000_000,
        companyCondition: "normal",
        rule80Mode: "2026_proviso",
        companyScale: "general_large",
        isMajorShareholder: true,
        has3YrTaxDeficit: false,
        gajigeupAvgBalance: 500_000_000,
        gajigeupReceivedInterest: 0,
        deemedInterestRateBps: 460,
        totalBorrowingAvgBalance: 400_000_000,
        annualInterestExpense: 24_000_000,
        corpTaxBaseBeforeGajigeup: 1_500_000_000,
        isSmallRentalCorp: false,
        ceoOtherIncomeTaxBase: 200_000_000,
        treasuryActionShares: 10_000,
        acqCostPerShare: 20_000,
        customTradePricePerShare: null,
        isCgtMajorShareholder: true,
        heldUnder1Year: false,
        dividendYear: 2027,
        distributableProfitLimit: 500_000_000,
      },
    },
    {
      id: "startup-under3yr-violation",
      label: "설립 3년 미만 법인(순자산 100%) + 배당가능이익 초과 매입 경고",
      summary: "상증령 §54④2호 순자산 100% 평가 · 상법 §341 배당가능이익 초과 자기주식 무효 진단",
      inputs: {
        totalIssuedShares: 20_000,
        treasuryShares: 0,
        targetShares: 4_000,
        netProfitY1: 180_000_000,
        netProfitY2: -50_000_000,
        netProfitY3: 0,
        netAssetValue: 1_200_000_000,
        totalAssets: 2_500_000_000,
        realEstateAssets: 400_000_000,
        otherStockAssets: 0,
        companyCondition: "under_3yr",
        rule80Mode: "2026_proviso",
        companyScale: "sme",
        isMajorShareholder: true,
        has3YrTaxDeficit: false,
        gajigeupAvgBalance: 150_000_000,
        gajigeupReceivedInterest: 0,
        deemedInterestRateBps: 460,
        totalBorrowingAvgBalance: 500_000_000,
        annualInterestExpense: 25_000_000,
        corpTaxBaseBeforeGajigeup: 180_000_000,
        isSmallRentalCorp: false,
        ceoOtherIncomeTaxBase: 80_000_000,
        treasuryActionShares: 4_000,
        acqCostPerShare: 5_000,
        customTradePricePerShare: null,
        isCgtMajorShareholder: true,
        heldUnder1Year: false,
        dividendYear: 2027,
        distributableProfitLimit: 100_000_000,
      },
    },
  ]);

  function parseStrictBigInt(raw, opts) {
    const { field, min, max } = opts;
    if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object" || typeof raw === "symbol") {
      return { ok: false, error: `${field}: 유효한 정수 값을 입력해 주세요.` };
    }
    if (typeof raw === "bigint") {
      if (raw < min || raw > max) {
        return { ok: false, error: `${field}: 허용 범위(${min.toString()} ~ ${max.toString()})를 벗어났습니다.` };
      }
      return { ok: true, value: raw };
    }
    if (typeof raw === "number") {
      if (!Number.isFinite(raw) || !Number.isInteger(raw)) {
        return { ok: false, error: `${field}: 유한한 정수만 허용됩니다.` };
      }
      if (Math.abs(raw) > Number.MAX_SAFE_INTEGER) {
        return { ok: false, error: `${field}: 안전 정수 범위를 초과했습니다.` };
      }
      const b = BigInt(raw);
      if (b < min || b > max) {
        return { ok: false, error: `${field}: 허용 범위(${min.toString()} ~ ${max.toString()})를 벗어났습니다.` };
      }
      return { ok: true, value: b };
    }
    if (typeof raw === "string") {
      const cleaned = raw.replace(/,/g, "").trim();
      if (!/^[+-]?\d+$/.test(cleaned)) {
        return { ok: false, error: `${field}: 숫자(정수) 형식만 입력할 수 있습니다.` };
      }
      const b = BigInt(cleaned);
      if (b < min || b > max) {
        return { ok: false, error: `${field}: 허용 범위(${min.toString()} ~ ${max.toString()})를 벗어났습니다.` };
      }
      return { ok: true, value: b };
    }
    return { ok: false, error: `${field}: 지원하지 않는 입력 형식입니다.` };
  }

  function toSafeNum(b) {
    return Number(b);
  }

  function toSafeNumOrNull(b) {
    return b === null ? null : Number(b);
  }

  /**
   * 소득세법 제55조제1항 종합소득세 + 지방세법 제92조제1항 개인지방소득세(10%)
   */
  function calcIncomeTaxBig(base) {
    if (base <= 0n) return { nationalTax: 0n, localTax: 0n, totalTax: 0n };
    let nat = 0n;
    if (base <= 14_000_000n) nat = (base * 6n) / 100n;
    else if (base <= 50_000_000n) nat = 840_000n + ((base - 14_000_000n) * 15n) / 100n;
    else if (base <= 88_000_000n) nat = 6_240_000n + ((base - 50_000_000n) * 24n) / 100n;
    else if (base <= 150_000_000n) nat = 15_360_000n + ((base - 88_000_000n) * 35n) / 100n;
    else if (base <= 300_000_000n) nat = 37_060_000n + ((base - 150_000_000n) * 38n) / 100n;
    else if (base <= 500_000_000n) nat = 94_060_000n + ((base - 300_000_000n) * 40n) / 100n;
    else if (base <= 1_000_000_000n) nat = 174_060_000n + ((base - 500_000_000n) * 42n) / 100n;
    else nat = 384_060_000n + ((base - 1_000_000_000n) * 45n) / 100n;
    const loc = nat / 10n;
    return { nationalTax: nat, localTax: loc, totalTax: nat + loc };
  }

  /**
   * 법인세법 제55조제1항 (2026.1.1 시행) + 지방세법 제103조의20제1항 법인지방소득세
   */
  function calcCorpTaxBig(base, isSmallRental) {
    if (base <= 0n) return { nationalTax: 0n, localTax: 0n, totalTax: 0n };
    let nat = 0n;
    let loc = 0n;
    if (isSmallRental) {
      if (base <= 20_000_000_000n) {
        nat = (base * 20n) / 100n;
        loc = (base * 20n) / 1000n;
      } else if (base <= 300_000_000_000n) {
        nat = 4_000_000_000n + ((base - 20_000_000_000n) * 22n) / 100n;
        loc = 400_000_000n + ((base - 20_000_000_000n) * 22n) / 1000n;
      } else {
        nat = 65_600_000_000n + ((base - 300_000_000_000n) * 25n) / 100n;
        loc = 6_560_000_000n + ((base - 300_000_000_000n) * 25n) / 1000n;
      }
    } else {
      if (base <= 200_000_000n) {
        nat = (base * 10n) / 100n;
        loc = (base * 10n) / 1000n;
      } else if (base <= 20_000_000_000n) {
        nat = 20_000_000n + ((base - 200_000_000n) * 20n) / 100n;
        loc = 2_000_000n + ((base - 200_000_000n) * 20n) / 1000n;
      } else if (base <= 300_000_000_000n) {
        nat = 3_980_000_000n + ((base - 20_000_000_000n) * 22n) / 100n;
        loc = 398_000_000n + ((base - 20_000_000_000n) * 22n) / 1000n;
      } else {
        nat = 65_580_000_000n + ((base - 300_000_000_000n) * 25n) / 100n;
        loc = 6_558_000_000n + ((base - 300_000_000_000n) * 25n) / 1000n;
      }
    }
    return { nationalTax: nat, localTax: loc, totalTax: nat + loc };
  }

  /**
   * 입력 스키마 전체 검증
   */
  function validateStockInputs(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return { ok: false, code: "INVALID_PAYLOAD", errors: ["입력 객체가 올바르지 않습니다."] };
    }
    const errors = [];
    const getBig = (key, label, min, max, defVal) => {
      const val = raw[key] === undefined && defVal !== undefined ? defVal : raw[key];
      const res = parseStrictBigInt(val, { field: label, min, max });
      if (!res.ok) {
        errors.push(res.error);
        return 0n;
      }
      return res.value;
    };

    const totalIssuedShares = getBig("totalIssuedShares", "발행주식총수", 1n, MAX_SHARES);
    const treasuryShares = getBig("treasuryShares", "자기주식 수", 0n, MAX_SHARES, 0n);

    if (treasuryShares >= totalIssuedShares) {
      errors.push("유효 발행주식수(발행주식총수 − 자기주식 수)는 최소 1주 이상이어야 합니다.");
    }
    // 자기주식 보유 목적: cancel = 소각·감자 목적(발행주식총수에서 제외), disposal = 처분 목적 일시 보유(자산 가산)
    const treasuryHoldingPurpose = raw.treasuryHoldingPurpose === undefined ? "cancel" : raw.treasuryHoldingPurpose;
    if (!["cancel", "disposal"].includes(treasuryHoldingPurpose)) {
      errors.push("자기주식 보유 목적(treasuryHoldingPurpose)은 'cancel' 또는 'disposal' 이어야 합니다.");
    }
    const effectiveShares = totalIssuedShares > treasuryShares ? totalIssuedShares - treasuryShares : 1n;

    const targetShares = getBig("targetShares", "평가대상 주식수", 1n, MAX_SHARES, 1n);
    if (targetShares > effectiveShares) {
      errors.push("평가대상 주식수는 유효 발행주식수(발행주식총수 − 자기주식)를 초과할 수 없습니다.");
    }

    const netProfitY1 = getBig("netProfitY1", "직전 1년 순손익액", -MAX_VAL_KRW, MAX_VAL_KRW);
    const netProfitY2 = getBig("netProfitY2", "직전 2년 순손익액", -MAX_VAL_KRW, MAX_VAL_KRW);
    const netProfitY3 = getBig("netProfitY3", "직전 3년 순손익액", -MAX_VAL_KRW, MAX_VAL_KRW);
    const netAssetValue = getBig("netAssetValue", "순자산가액", -MAX_VAL_KRW, MAX_VAL_KRW);
    const totalAssets = getBig("totalAssets", "자산총액", 0n, MAX_VAL_KRW);
    const realEstateAssets = getBig("realEstateAssets", "부동산등 자산가액", 0n, MAX_VAL_KRW, 0n);
    const otherStockAssets = getBig("otherStockAssets", "타법인 주식등 가액", 0n, MAX_VAL_KRW, 0n);

    // 주식등 비율(상증령 §54④5호)은 자산총액·주식등 가액 모두 상증세법 §60~§66 평가액 기준(기획재정부 재산세제과-943)이라
    // 평가액 기준 자산총액을 따로 받는다. 비우면 위 자산총액(장부가액 기준 칸) 값을 그대로 쓴다.
    let totalAssetsAppraised = null;
    const rawAppraised = typeof raw.totalAssetsAppraised === "string" ? raw.totalAssetsAppraised.trim() : raw.totalAssetsAppraised;
    if (rawAppraised !== null && rawAppraised !== undefined && rawAppraised !== "") {
      const ap = parseStrictBigInt(rawAppraised, { field: "주식 비율용 자산총액(평가액 기준)", min: 0n, max: MAX_VAL_KRW });
      if (!ap.ok) errors.push(ap.error);
      else totalAssetsAppraised = ap.value;
    }
    const stockRatioTotalAssets = totalAssetsAppraised !== null ? totalAssetsAppraised : totalAssets;

    // 부동산등 가액에는 부동산과다 타법인 주식의 환산분(소득세법 §94①4호다목2))이 들어가 주식등 가액과 겹칠 수 있고,
    // 자산총액은 장부가액 기준(소득세법 시행령 §158④)이라 평가액 기준 순자산가액보다 작을 수 있어 각각만 비교한다.
    // 부동산등 가액은 장부가액 기준 자산총액과, 주식등 가액은 주식 비율에 쓰는 자산총액(평가액 기준)과 비교한다.
    if (realEstateAssets > totalAssets) {
      errors.push("부동산등 자산가액은 자산총액을 초과할 수 없습니다.");
    }
    // 순자산가액 = 상증세법 평가액 기준 자산 − 부채(상증령 §55①)라서, 같은 평가액 기준으로 받은 자산총액보다 클 수 없다.
    if (totalAssetsAppraised !== null && netAssetValue > totalAssetsAppraised) {
      errors.push("순자산가액(자산 평가액 − 부채)이 주식 비율용 자산총액(평가액 기준)보다 큽니다. 두 금액을 같은 평가 기준으로 다시 확인해 주세요.");
    }
    if (otherStockAssets > stockRatioTotalAssets) {
      errors.push(
        totalAssetsAppraised !== null
          ? "타법인 주식등 가액은 주식 비율용 자산총액(평가액 기준)을 초과할 수 없습니다."
          : "타법인 주식등 가액은 자산총액을 초과할 수 없습니다. 평가액 기준 자산총액이 장부가액 기준과 다르면 '주식 비율용 자산총액(평가액 기준)'에 입력해 주세요."
      );
    }

    const companyCondition = raw.companyCondition === undefined ? "normal" : raw.companyCondition;
    if (!["normal", "under_3yr", "liquidation", "liquidation_confirmed", "remaining_3yr", "consecutive_losses_nav100"].includes(companyCondition)) {
      errors.push("법인 상태 구분(companyCondition)이 올바르지 않습니다.");
    }

    if (raw.includeGoodwill !== undefined && typeof raw.includeGoodwill !== "boolean") {
      errors.push("영업권 자동 합산 여부(includeGoodwill)는 불리언이어야 합니다.");
    }
    const includeGoodwill = Boolean(raw.includeGoodwill);
    let equityForGoodwill = null;
    const rawEqGw = typeof raw.equityForGoodwill === "string" ? raw.equityForGoodwill.trim() : raw.equityForGoodwill;
    if (rawEqGw !== null && rawEqGw !== undefined && rawEqGw !== "") {
      const eqRes = parseStrictBigInt(rawEqGw, { field: "영업권 산정용 자기자본(자본총계)", min: -MAX_VAL_KRW, max: MAX_VAL_KRW });
      if (!eqRes.ok) errors.push(eqRes.error);
      else equityForGoodwill = eqRes.value;
    }

    const rule80Mode = raw.rule80Mode === undefined ? "2026_proviso" : raw.rule80Mode;
    if (!["2026_proviso", "pure_nav100"].includes(rule80Mode)) {
      errors.push("부동산·주식 80% 이상 평가 모드(rule80Mode)가 올바르지 않습니다.");
    }

    const companyScale = raw.companyScale === undefined ? "sme" : raw.companyScale;
    if (!["sme", "mid_under_500b", "general_large"].includes(companyScale)) {
      errors.push("기업 규모(companyScale)는 'sme', 'mid_under_500b', 'general_large' 중 하나여야 합니다.");
    }

    if (raw.isMajorShareholder !== undefined && typeof raw.isMajorShareholder !== "boolean") {
      errors.push("최대주주 해당 여부(isMajorShareholder)는 불리언이어야 합니다.");
    }
    if (raw.has3YrTaxDeficit !== undefined && typeof raw.has3YrTaxDeficit !== "boolean") {
      errors.push("3년 연속 결손금 여부(has3YrTaxDeficit)는 불리언이어야 합니다.");
    }

    // Part 2: 가지급금
    const gajigeupAvgBalance = getBig("gajigeupAvgBalance", "가지급금 평균잔액", 0n, MAX_VAL_KRW, 0n);
    const gajigeupReceivedInterest = getBig("gajigeupReceivedInterest", "약정 수령이자", 0n, MAX_VAL_KRW, 0n);
    const deemedInterestRateBps = getBig("deemedInterestRateBps", "인정이자율(bps)", 0n, 5000n, 460n);
    const totalBorrowingAvgBalance = getBig("totalBorrowingAvgBalance", "총차입금 평균잔액", 0n, MAX_VAL_KRW, 0n);
    const annualInterestExpense = getBig("annualInterestExpense", "연간 차입금 지급이자", 0n, MAX_VAL_KRW, 0n);
    const corpTaxBaseBeforeGajigeup = getBig("corpTaxBaseBeforeGajigeup", "가지급금 조정 전 법인세 과표", 0n, MAX_VAL_KRW, 0n);
    const ceoOtherIncomeTaxBase = getBig("ceoOtherIncomeTaxBase", "대표이사 기존 종합소득 과표", 0n, MAX_VAL_KRW, 0n);

    if (raw.isSmallRentalCorp !== undefined && typeof raw.isSmallRentalCorp !== "boolean") {
      errors.push("소규모 임대법인 여부(isSmallRentalCorp)는 불리언이어야 합니다.");
    }

    // Part 3: 자기주식 소각 vs 양도
    const treasuryActionShares = getBig("treasuryActionShares", "자기주식 거래·소각 주식수", 0n, MAX_SHARES, 0n);
    if (treasuryActionShares > effectiveShares) {
      errors.push("자기주식 거래·소각 주식수는 유효 발행주식수를 초과할 수 없습니다.");
    }
    const acqCostPerShare = getBig("acqCostPerShare", "1주당 취득가액", 0n, MAX_VAL_KRW, 0n);
    let customTradePricePerShare = null;
    if (raw.customTradePricePerShare !== null && raw.customTradePricePerShare !== undefined && raw.customTradePricePerShare !== "") {
      const cp = parseStrictBigInt(raw.customTradePricePerShare, {
        field: "1주당 약정 매매·소각 단가",
        min: 0n,
        max: MAX_VAL_KRW,
      });
      if (!cp.ok) errors.push(cp.error);
      else customTradePricePerShare = cp.value;
    }

    if (raw.isCgtMajorShareholder !== undefined && typeof raw.isCgtMajorShareholder !== "boolean") {
      errors.push("양도세 대주주 여부(isCgtMajorShareholder)는 불리언이어야 합니다.");
    }
    if (raw.heldUnder1Year !== undefined && typeof raw.heldUnder1Year !== "boolean") {
      errors.push("1년 미만 보유 여부(heldUnder1Year)는 불리언이어야 합니다.");
    }

    const dividendYear = getBig("dividendYear", "배당·소각 귀속연도", 2026n, 2035n, 2027n);
    const distributableProfitLimit = getBig("distributableProfitLimit", "상법 §341 배당가능이익 한도", 0n, MAX_VAL_KRW, 0n);
    if (raw.untaxedSourceNonCancel !== undefined && typeof raw.untaxedSourceNonCancel !== "boolean") {
      errors.push("비과세 재원 비소각 자기주식 Gross-up 제외 여부(untaxedSourceNonCancel)는 불리언이어야 합니다.");
    }
    const untaxedSourceNonCancel = Boolean(raw.untaxedSourceNonCancel);

    if (errors.length > 0) {
      return { ok: false, code: "VALIDATION_ERROR", errors };
    }

    // 총자산*주식수 곱셈도 BigInt 이므로 오버플로우 없으나 결과 직렬화 안전 확인
    return {
      ok: true,
      data: {
        totalIssuedShares,
        treasuryShares,
        treasuryHoldingPurpose,
        effectiveShares,
        targetShares,
        netProfitY1,
        netProfitY2,
        netProfitY3,
        netAssetValue,
        totalAssets,
        totalAssetsAppraised,
        stockRatioTotalAssets,
        realEstateAssets,
        otherStockAssets,
        companyCondition,
        includeGoodwill,
        equityForGoodwill,
        rule80Mode,
        companyScale,
        isMajorShareholder: Boolean(raw.isMajorShareholder),
        has3YrTaxDeficit: Boolean(raw.has3YrTaxDeficit),
        gajigeupAvgBalance,
        gajigeupReceivedInterest,
        deemedInterestRateBps,
        totalBorrowingAvgBalance,
        annualInterestExpense,
        corpTaxBaseBeforeGajigeup,
        isSmallRentalCorp: Boolean(raw.isSmallRentalCorp),
        ceoOtherIncomeTaxBase,
        treasuryActionShares,
        acqCostPerShare,
        customTradePricePerShare,
        isCgtMajorShareholder: raw.isCgtMajorShareholder === undefined ? true : Boolean(raw.isCgtMajorShareholder),
        heldUnder1Year: Boolean(raw.heldUnder1Year),
        dividendYear,
        distributableProfitLimit,
        untaxedSourceNonCancel,
      },
    };
  }

  /**
   * Part 1: 상증세법 제63조·시행령 제54조~제56조 비상장주식 보충적 평가 (BigInt 정밀 연산)
   */
  function evaluateValuationBig(v) {
    // 자기주식 보유 목적에 따른 주식수(분모):
    //  - 소각·감자 목적(cancel): 발행주식총수 − 자기주식 (국세청 사전-2019-법령해석재산-0633)
    //  - 처분 목적 일시 보유(disposal): 발행주식총수 그대로 + 자기주식을 자산으로 가산 (대법원 2025두33647)
    const T = v.treasuryShares;
    const treasuryAsAsset = v.treasuryHoldingPurpose === "disposal" && T > 0n;
    const N = treasuryAsAsset ? v.totalIssuedShares : v.effectiveShares;

    // 1) 1주당 최근 3년간 순손익액 가중평균액 (1:2:3, 음수 시 0원) 및 순손익가치(10% 환원)
    const weightedProfitSum = v.netProfitY1 * 3n + v.netProfitY2 * 2n + v.netProfitY3;
    const weightedProfitPerShare = weightedProfitSum <= 0n ? 0n : weightedProfitSum / (6n * N);
    const earningsValuePerShare = weightedProfitSum <= 0n ? 0n : (weightedProfitSum * 10n) / (6n * N);

    // 2) 부동산등 비율 / 주식등 비율 정확한 정수 교차곱 경계 판정 (<50% vs >=50% vs >=80%)
    //    부동산등 비율: 장부가액 기준 자산총액(소득세법 시행령 §158④)
    //    주식등 비율: 상증세법 §60~§66 평가액 기준 자산총액(기획재정부 재산세제과-943) — 입력이 없으면 자산총액 칸 값
    const stockTotalAssets = v.stockRatioTotalAssets;
    const isRealEstate50 = v.totalAssets > 0n && v.realEstateAssets * 100n >= v.totalAssets * 50n;
    const isRealEstate80 = v.totalAssets > 0n && v.realEstateAssets * 100n >= v.totalAssets * 80n;
    const isStock80 = stockTotalAssets > 0n && v.otherStockAssets * 100n >= stockTotalAssets * 80n;
    const isAsset80Special = isRealEstate80 || isStock80;

    // 2-1) 상증세법 시행령 §55③·§59②·시행규칙 §16② 영업권 평가액 자동 합산 (선택 시)
    //      제외 사유(§55③ 단서): ① §54④1호(청산 등)·§54④3호(부동산등 80%↑) ② §54④2호(사업개시 3년 미만·휴폐업) ③ 직전 3년 계속 법인세법상 결손법인
    //      (※ §54④5호 주식등 80%↑ 법인 및 §54④6호 잔여 존속기한 3년 이내 법인은 영업권 합산 제외 사유가 아님)
    //      산식: max(0, 최근 3년 순손익 가중평균액 × 50% − max(0, 자기자본) × 10%) × (610510 / 161051) 원 미만 절사 (기본통칙 63-59…2 자기자본 0원 하한)
    const goodwillExcludedReasons = [];
    if (v.companyCondition === "under_3yr") {
      goodwillExcludedReasons.push("사업개시 3년 미만 법인(상증령 §55③2호·§54④2호)");
    } else if (v.companyCondition === "liquidation" || v.companyCondition === "liquidation_confirmed") {
      goodwillExcludedReasons.push("청산·휴폐업 등 법인(상증령 §55③1·2호·§54④1·2호)");
    }
    if (isRealEstate80) {
      goodwillExcludedReasons.push("부동산등 비율 80% 이상 법인(상증령 §55③1호·§54④3호)");
    }
    if (v.has3YrTaxDeficit || v.companyCondition === "consecutive_losses_nav100") {
      goodwillExcludedReasons.push("직전 3년 계속 결손법인(상증령 §55③3호)");
    }

    const goodwillEquityRaw = v.equityForGoodwill !== null ? v.equityForGoodwill : v.netAssetValue;
    const goodwillEquityFloored = goodwillEquityRaw > 0n ? goodwillEquityRaw : 0n;
    let goodwillAmount = 0n;
    if (v.includeGoodwill && goodwillExcludedReasons.length === 0 && weightedProfitSum > 0n) {
      // (weightedProfitSum / 6) * (1/2) - goodwillEquityFloored * (1/10) = (5 * weightedProfitSum - 6 * goodwillEquityFloored) / 60
      const excessScaled60 = 5n * weightedProfitSum - 6n * goodwillEquityFloored;
      if (excessScaled60 > 0n) {
        goodwillAmount = (excessScaled60 * 610510n) / (60n * 161051n);
      }
    }

    const effectiveNetAsset = v.netAssetValue + goodwillAmount;

    // 3) 1주당 순자산가치 (영업권 합산 후 음수 순자산 시 0원 하한 — 상증령 §55①·③) 및 80% 순자산 하한
    const flooredNetAsset = effectiveNetAsset <= 0n ? 0n : effectiveNetAsset;
    let navPerShare = flooredNetAsset / N;
    let navFloor80PerShare = (navPerShare * 80n) / 100n;

    // 표시용 bps (소수 둘째자리 = 1 bps 단위 정수 절사: ratio * 10000 / 자산총액)
    const realEstateRatioBps = v.totalAssets > 0n ? (v.realEstateAssets * 10000n) / v.totalAssets : 0n;
    const otherStockRatioBps = stockTotalAssets > 0n ? (v.otherStockAssets * 10000n) / stockTotalAssets : 0n;

    // 4) 가중평균액 (일반 3:2, 부동산과다 >=50% 2:3)
    const earningsWeight = isRealEstate50 ? 2n : 3n;
    const navWeight = isRealEstate50 ? 3n : 2n;
    let weightedAvgPerShare = (earningsValuePerShare * earningsWeight + navPerShare * navWeight) / 5n;

    // 5) 할증 전 1주당 평가액 판정
    let waBeatsNav = weightedAvgPerShare > navPerShare; // §54④ 단서: 가중평균이 순자산가치보다 큰가
    let floorWins = weightedAvgPerShare < navFloor80PerShare; // §54① 단서: 가중평균이 순자산가치 80%보다 낮은가
    let nav100PerShare = navPerShare; // 순자산가치 100%로 평가할 때의 1주당 가액
    let proviso2026PerShare = waBeatsNav ? weightedAvgPerShare : navPerShare;
    let standardFlooredPerShare = floorWins ? navFloor80PerShare : weightedAvgPerShare;

    if (treasuryAsAsset) {
      // 처분 목적 자기주식: 자기주식 1주의 가액 = 평가액 X (대법원 2025두33647 "자기주식의 가액과 그 외 발행주식의 가액은 서로 같아야")
      //   1주당 순자산가치 = (자기주식 외 순자산가액 A + T × X) ÷ 발행주식총수 N
      //   80% 하한 구간:   X = 0.8 × (A + T·X) ÷ N                        →  X = 8A ÷ (10N − 8T)      [판결 산식]
      //   가중평균 구간:   X = {we × 순손익가치 + wn × (A + T·X) ÷ N} ÷ 5  →  X = (we·E + wn·A) ÷ (5N − wn·T), E = 가중순손익 × 10 ÷ 6
      //   순자산 100% 구간: X = (A + T·X) ÷ N                             →  X = A ÷ (N − T)
      // 세 식 모두 기울기가 1보다 작아 max(가중평균, 하한)의 해는 각 해의 큰 값과 같다. 비교는 분수 교차곱으로 한다.
      // 0원 하한(상증령 §55①)은 자기주식 가액까지 더한 순자산가액에 적용한다. 자기주식 외 순자산가액이 음수면 음수 그대로 넣는다.
      //   하한·순자산 100% 구간의 해는 0, 가중평균 구간은 자기주식을 더해도 0 이하이면 순손익가치만 남아 X = we·E ÷ 5N (두 해 중 큰 값).
      const A = effectiveNetAsset;
      const W = weightedProfitSum <= 0n ? 0n : weightedProfitSum;
      let waNum = earningsWeight * W * 10n + 6n * navWeight * A;
      let waDen = 6n * (5n * N - navWeight * T);
      if (A < 0n) {
        const earnNum = earningsWeight * W * 10n;
        const earnDen = 30n * N;
        if (earnNum * waDen >= waNum * earnDen) {
          waNum = earnNum;
          waDen = earnDen;
        }
      }
      const flNum = A > 0n ? 8n * A : 0n;
      const flDen = 10n * N - 8n * T;
      const nvNum = A > 0n ? A : 0n;
      const nvDen = N - T;
      const xWa = waNum / waDen;
      const xFloor = flNum / flDen;
      const xNav = nvNum / nvDen;
      waBeatsNav = waNum * nvDen > nvNum * waDen;
      floorWins = waNum * flDen < flNum * waDen;
      nav100PerShare = xNav;
      proviso2026PerShare = waBeatsNav ? xWa : xNav;
      standardFlooredPerShare = floorWins ? xFloor : xWa;
    }

    // 4-1) 주식등 비율 80% 이상 여부(§54④5호)를 입력만으로 가를 수 없으면 계산하지 않고 이유를 알린다.
    //      청산·3년 미만 등(§54④1·2·6호)이나 부동산 80% 이상이면 주식 비율과 관계없이 평가 방법이 정해지므로 따지지 않는다.
    if (v.companyCondition === "normal" && !isRealEstate80) {
      // (가) 평가액 기준 자산총액을 비워 장부가액으로 대신했는데 순자산가액이 그보다 크면, 평가액 기준 자산총액은 적어도 순자산가액 이상이다.
      //      대신 쓴 값으로 80% 이상이 나와도 실제 비율은 그보다 낮으므로 평가액 기준 금액을 받아야 한다(80% 미만이면 결론이 같아 그대로 둔다).
      if (isStock80 && v.totalAssetsAppraised === null && v.netAssetValue > v.totalAssets) {
        return {
          ok: false,
          error:
            "순자산가액(자산 평가액 − 부채)이 자산총액(장부가액 기준)보다 커서, 장부가액 기준 자산총액으로는 주식 비율이 80% 이상인지 가릴 수 없습니다. '주식 비율용 자산총액(평가액 기준)'을 입력해 주세요.",
        };
      }
      // (나) 처분 목적 자기주식은 자산으로 더하지만(대법원 2025두33647) 주식등 비율의 분모·분자에도 넣는지는 확인된 해석이 없다.
      //      입력은 모두 자기주식을 뺀 금액이다. 자기주식을 넣어 보아도 80% 결론이 그대로이거나, 두 방법의 평가액이 같을 때만 계산한다.
      //      자기주식 값은 '뺀 비율'로 고른 방법의 평가액으로 매긴다. 위 판결 사안(2020.1.1. 평가, 자기주식 19,056주/23,543주)도 §54① 단서로 평가했는데,
      //      그 평가액 192,109원으로 매긴 자기주식은 자산의 64.8%라 80% 미만이다(순자산 100% 값으로 매기면 80.9%가 되어 판결과 어긋난다).
      const specialPerShare = v.rule80Mode === "pure_nav100" ? nav100PerShare : proviso2026PerShare;
      if (treasuryAsAsset && specialPerShare !== standardFlooredPerShare) {
        const S = v.otherStockAssets;
        const treasuryValue = T * (isStock80 ? specialPerShare : standardFlooredPerShare);
        // 평가액 기준 자산총액을 비웠어도 순자산가액보다 작을 수는 없다(위 입력 검증과 같은 관계). 장부가액이 더 작으면 순자산가액을 넣어 본다.
        const navStandsIn = v.totalAssetsAppraised === null && v.netAssetValue > stockTotalAssets;
        const baseAssets = navStandsIn ? v.netAssetValue : stockTotalAssets;
        const D = baseAssets + treasuryValue;
        // 80% 이상이던 비율은 분모에만 넣을 때, 80% 미만이던 비율은 분모·분자에 모두 넣을 때 결론이 바뀔 수 있다
        const flips = isStock80 ? S * 100n < D * 80n : D > 0n && (S + treasuryValue) * 100n >= D * 80n;
        if (flips) {
          const pct = (a, b) => (b > 0n ? `${(Number((a * 10000n) / b) / 100).toFixed(2)}%` : "계산 불가");
          return {
            ok: false,
            error:
              `처분 목적 자기주식(약 ${treasuryValue.toLocaleString("ko-KR")}원)을 주식 비율에 넣는지에 따라 80% 이상인지가 갈려 평가액을 하나로 계산할 수 없습니다` +
              `(빼면 ${pct(S, baseAssets)}, 자산총액에만 넣으면 ${pct(S, D)}, 자산총액과 주식 가액에 모두 넣으면 ${pct(S + treasuryValue, D)}). ` +
              (navStandsIn
                ? "평가액 기준 자산총액이 비어 있어 순자산가액을 대신 넣은 비율이니, '주식 비율용 자산총액(평가액 기준)'을 입력하면 결론이 정해질 수 있습니다. "
                : "") +
              "이에 관한 유권해석이 확인되지 않으니 세무 검토를 받아 주세요.",
          };
        }
      }
    }

    let prePremiumPerShare = standardFlooredPerShare;
    let methodCode = "STANDARD_3_2";
    let methodLabel = "일반법인 가중평균(순손익 3 : 순자산 2)";
    let floor80Triggered = false;

    let valuedAtNav100 = true;
    if (v.companyCondition === "under_3yr") {
      prePremiumPerShare = nav100PerShare;
      methodCode = "NAV_100_UNDER_3YR";
      methodLabel = "사업개시 3년 미만 순자산가치 100% (상증령 §54④2호)";
    } else if (v.companyCondition === "liquidation" || v.companyCondition === "liquidation_confirmed") {
      prePremiumPerShare = nav100PerShare;
      methodCode = "NAV_100_LIQUIDATION";
      methodLabel = "청산·휴폐업 등 순자산가치 100% (상증령 §54④1·2·6호)";
    } else if (v.companyCondition === "remaining_3yr") {
      prePremiumPerShare = nav100PerShare;
      methodCode = "NAV_100_REMAINING_3YR";
      methodLabel = "정관상 잔여 존속기한 3년 이내 순자산가치 100% (상증령 §54④6호)";
    } else if (v.companyCondition === "consecutive_losses_nav100") {
      prePremiumPerShare = nav100PerShare;
      methodCode = "NAV_100_CONSECUTIVE_LOSS";
      methodLabel = "[구법 비교용·2018.2 삭제] 3년 연속결손 순자산 100% (2026 현행은 일반 계속법인 80% 하한 + 결손 할증배제)";
    } else if (isAsset80Special) {
      if (v.rule80Mode === "pure_nav100") {
        prePremiumPerShare = nav100PerShare;
        methodCode = "NAV_100_ASSET_80_LEGACY";
        methodLabel = "부동산·주식 80% 이상 순자산 100% (2026.2.27 개정 전 구법 비교)";
      } else {
        prePremiumPerShare = proviso2026PerShare;
        valuedAtNav100 = !waBeatsNav;
        methodCode = waBeatsNav ? "ASSET_80_PROVISO_WEIGHTED" : "ASSET_80_PROVISO_NAV100";
        methodLabel = waBeatsNav
          ? "부동산·주식 80% 이상 — 2026 개정 단서 가중평균 적용 [max(가중평균, 순자산 100%)]"
          : "부동산·주식 80% 이상 — 순자산가치 100% [가중평균 ≤ 순자산, 상증령 §54④ 단서]";
      }
    } else {
      valuedAtNav100 = false;
      floor80Triggered = floorWins;
      prePremiumPerShare = standardFlooredPerShare;
      if (isRealEstate50) {
        methodCode = floor80Triggered ? "REAL_ESTATE_50_FLOOR_80" : "REAL_ESTATE_50_2_3";
        methodLabel = floor80Triggered
          ? "부동산과다보유(50%↑, 2:3) → 순자산가치 80% 하한 적용 (상증령 §54① 단서)"
          : "부동산과다보유법인 가중평균(순손익 2 : 순자산 3, 상증령 §54①)";
      } else {
        methodCode = floor80Triggered ? "STANDARD_FLOOR_80" : "STANDARD_3_2";
        methodLabel = floor80Triggered
          ? "일반법인(3:2) → 순자산가치 80% 하한 적용 (상증령 §54① 단서)"
          : "일반법인 가중평균(순손익 3 : 순자산 2, 상증령 §54①)";
      }
    }

    // 5-1) 처분 목적 자기주식: 확정된 평가액 X로 자기주식 가액을 자산에 더한 표시값을 다시 만든다
    let treasuryAssetValue = 0n;
    if (treasuryAsAsset) {
      treasuryAssetValue = T * prePremiumPerShare;
      const navRaw = effectiveNetAsset + treasuryAssetValue;
      const navTotal = navRaw > 0n ? navRaw : 0n;
      const W = weightedProfitSum <= 0n ? 0n : weightedProfitSum;
      navPerShare = navTotal / N;
      navFloor80PerShare = (navTotal * 8n) / (10n * N);
      weightedAvgPerShare = (earningsWeight * W * 10n + 6n * navWeight * navTotal) / (30n * N);
      // 채택된 산식의 표시값은 원 미만 절사 차이가 나지 않도록 평가액과 맞춘다
      if (valuedAtNav100) navPerShare = prePremiumPerShare;
      else if (floor80Triggered) navFloor80PerShare = prePremiumPerShare;
      else weightedAvgPerShare = prePremiumPerShare;
      methodLabel += " · 처분 목적 자기주식 자산 가산(대법원 2025두33647)";
    }

    // 6) 최대주주등 20% 할증평가 (상증세법 §63③ · 시행령 §53⑥~⑧)
    //    제8항제6호는 신고기한 내 '청산이 확정된 경우'만 할증 제외 — 청산이 확정되지 않은 휴폐업·존속기한 3년 이내 등(liquidation)은 할증 적용,
    //    청산이 확정된 법인(청산절차가 진행 중이어도 확정됐으면 포함)은 liquidation_confirmed 로 받는다
    //    제8항제5호는 기업회계기준 영업이익 기준 — 이 엔진은 입력된 순손익액 3개 연도로 대신 판정(화면에 가정 고지)
    let controlPremiumApplies = false;
    let premiumExclusionReason = null;
    if (!v.isMajorShareholder) {
      premiumExclusionReason = "비최대주주(일반 소액주주 지분)";
    } else if (v.companyScale === "sme") {
      premiumExclusionReason = "중소기업 최대주주 할증 배제 (상증세법 §63③·시행령 §53⑥)";
    } else if (v.companyScale === "mid_under_500b") {
      premiumExclusionReason = "직전 3년 평균매출 5,000억 미만 중견기업 할증 배제 (상증령 §53⑦)";
    } else if (v.has3YrTaxDeficit || v.companyCondition === "consecutive_losses_nav100") {
      premiumExclusionReason = "3년 연속 결손금 법인 할증 배제 (상증세법 §63③·시행령 §53⑧1호)";
    } else if (v.companyCondition === "liquidation_confirmed") {
      premiumExclusionReason = "신고기한 내 청산 확정 할증 배제 (상증령 §53⑧6호)";
    } else if (
      v.companyCondition === "under_3yr" &&
      v.netProfitY1 <= 0n &&
      v.netProfitY2 <= 0n &&
      v.netProfitY3 <= 0n
    ) {
      premiumExclusionReason = "사업개시 3년 이내·영업이익 0 이하 할증 배제 (상증령 §53⑧5호 — 입력한 순손익액으로 추정, 영업이익 확인 필요)";
    } else {
      controlPremiumApplies = true;
    }

    const finalPerShare = controlPremiumApplies ? (prePremiumPerShare * 120n) / 100n : prePremiumPerShare;
    const premiumAmountPerShare = finalPerShare - prePremiumPerShare;
    const legacyPre2026FinalPerShare = isAsset80Special
      ? controlPremiumApplies
        ? (nav100PerShare * 120n) / 100n
        : nav100PerShare
      : finalPerShare;

    const totalTargetValue = finalPerShare * v.targetShares;
    if (totalTargetValue > MAX_SAFE_BIG) {
      return { ok: false, error: "평가총액이 안전 정수 표현 한도를 초과했습니다." };
    }

    return {
      ok: true,
      effectiveShares: N,
      treasuryAsAsset,
      treasuryAssetValue,
      goodwillIncluded: v.includeGoodwill && goodwillExcludedReasons.length === 0 && goodwillAmount > 0n,
      goodwillAmount,
      goodwillEquityFloored,
      goodwillExcludedReasons,
      effectiveNetAsset,
      weightedProfitPerShare,
      earningsValuePerShare,
      flooredNetAsset,
      navPerShare,
      navFloor80PerShare,
      isRealEstate50,
      isRealEstate80,
      isStock80,
      realEstateRatioBps,
      otherStockRatioBps,
      stockRatioTotalAssets: stockTotalAssets,
      stockRatioBasis: v.totalAssetsAppraised !== null ? "appraised" : "same_as_total_assets",
      earningsWeight,
      navWeight,
      weightedAvgPerShare,
      floor80Triggered,
      methodCode,
      methodLabel,
      prePremiumPerShare,
      controlPremiumApplies,
      premiumExclusionReason,
      premiumAmountPerShare,
      finalPerShare,
      legacyPre2026FinalPerShare,
      reform2026DeltaPerShare: finalPerShare - legacyPre2026FinalPerShare,
      totalTargetValue,
      committeeBandLow70: (finalPerShare * 70n) / 100n,
      committeeBandHigh130: (finalPerShare * 130n) / 100n,
    };
  }

  /**
   * Part 2: 대표이사 업무무관 가지급금 리스크 진단 (인정이자 4.6% + 지급이자 손금불산입 + 상여처분 소득세)
   */
  function evaluateGajigeupBig(v) {
    const grossDeemedInterest = (v.gajigeupAvgBalance * v.deemedInterestRateBps) / 10000n;
    // 법인세법 시행령 §88①6호·③: 시가 이자(인정이자)와 받은 이자의 차액이 3억원 이상이거나 시가 이자의 5% 이상일 때만 익금산입
    const interestGap =
      grossDeemedInterest > v.gajigeupReceivedInterest ? grossDeemedInterest - v.gajigeupReceivedInterest : 0n;
    const deemedInterestApplies =
      interestGap > 0n && (interestGap >= 300_000_000n || interestGap * 100n >= grossDeemedInterest * 5n);
    const deemedInterestBonus = deemedInterestApplies ? interestGap : 0n;

    let disallowedInterest = 0n;
    let disallowRatioBps = 0n;
    if (v.gajigeupAvgBalance > 0n && v.totalBorrowingAvgBalance > 0n && v.annualInterestExpense > 0n) {
      const cappedGaji =
        v.gajigeupAvgBalance < v.totalBorrowingAvgBalance ? v.gajigeupAvgBalance : v.totalBorrowingAvgBalance;
      disallowedInterest = (v.annualInterestExpense * cappedGaji) / v.totalBorrowingAvgBalance;
      disallowRatioBps = (cappedGaji * 10000n) / v.totalBorrowingAvgBalance;
    }

    const corpTaxBefore = calcCorpTaxBig(v.corpTaxBaseBeforeGajigeup, v.isSmallRentalCorp);
    const corpBaseAfter = v.corpTaxBaseBeforeGajigeup + deemedInterestBonus + disallowedInterest;
    const corpTaxAfter = calcCorpTaxBig(corpBaseAfter, v.isSmallRentalCorp);
    const extraCorpTax = corpTaxAfter.totalTax - corpTaxBefore.totalTax;

    const ceoTaxBefore = calcIncomeTaxBig(v.ceoOtherIncomeTaxBase);
    const ceoTaxAfterBonus = calcIncomeTaxBig(v.ceoOtherIncomeTaxBase + deemedInterestBonus);
    const extraCeoBonusTax = ceoTaxAfterBonus.totalTax - ceoTaxBefore.totalTax;

    const totalAnnualTaxLeak = extraCorpTax + extraCeoBonusTax;

    // 대법원 2026두30419 경고: 특수관계 소멸 시까지 원금+인정이자 미회수 시 원금 전체 상여처분 세액 폭탄
    const ceoTaxIfPrincipalDisposed = calcIncomeTaxBig(
      v.ceoOtherIncomeTaxBase + v.gajigeupAvgBalance + deemedInterestBonus
    );
    const unrecoveredPrincipalTaxBomb = ceoTaxIfPrincipalDisposed.totalTax - ceoTaxBefore.totalTax;

    return {
      grossDeemedInterest,
      interestGap,
      deemedInterestBelowThreshold: interestGap > 0n && !deemedInterestApplies,
      deemedInterestBonus,
      disallowedInterest,
      disallowRatioBps,
      extraCorpTax,
      extraCeoBonusTax,
      totalAnnualTaxLeak,
      unrecoveredPrincipalTaxBomb,
    };
  }

  /**
   * Part 3: 자기주식 소각 목적(의제배당) vs 처분 전제(양도소득) 세무 리스크 진단
   * 2027.1.1 이후 법인이 주주에게서 직접 취득하는 자기주식(dividendYear >= 2027)은 취득 목적과 관계없이
   * 의제배당(소득세법 §17②1호의2)이고 양도소득에서 빠지므로(§94①3호 후단) 양도소득 경로·차액·가산세 추정을 계산하지 않는다.
   */
  function evaluateTreasuryRiskBig(v, finalPerShare) {
    const unitPrice = v.customTradePricePerShare !== null ? v.customTradePricePerShare : finalPerShare;
    const grossProceeds = v.treasuryActionShares * unitPrice;
    const totalAcqCost = v.treasuryActionShares * v.acqCostPerShare;
    const gain = grossProceeds > totalAcqCost ? grossProceeds - totalAcqCost : 0n;

    // 1) 의제배당 (2026.12.31까지 법인 취득분: 소각·자본환급 목적 §17②1호 / 2027.1.1 이후 법인 취득분: 목적 무관 §17②1호의2 · ③, §56, §62)
    //    배당가산(§17③)은 법인세가 과세된 이익잉여금을 재원으로 취득하는 경우를 전제한다(§17③1호의2 제외 요건 미해당).
    //    배당가산율은 지급 시기로 갈린다(법률 제21221호 부칙 §14: 2026.12.31 이전에 지급받은 배당은 10%, 그 뒤는 11%).
    //    dividendYear 2026 = 법인 취득과 대금 지급이 모두 2026.12.31 이전인 경우(10%). 2026년 취득·2027년 지급(종전 규정 + 11%)은
    //    따로 계산하지 않고 화면 유의사항 '계산 가정'에 밝힌다.
    const THRESHOLD = 20_000_000n;
    // 소득세법 §17③1호의2(2027.1.1 시행): 법인세가 과세되지 아니한 재원(가목)이면서 이익잉여금을 재원으로 한 소각 목적 취득이 아닌 경우(나목) 배당가산(11%) 제외
    const grossUpExcludedBy17_3 = v.dividendYear >= 2027n && v.untaxedSourceNonCancel;
    const grossUpRatePct = grossUpExcludedBy17_3 ? 0n : v.dividendYear >= 2027n ? 11n : 10n;
    let deemedDivNatTax = 0n;
    let deemedDivGrossUp = 0n;
    let deemedDivCredit = 0n;

    if (gain > 0n) {
      if (gain <= THRESHOLD) {
        deemedDivNatTax = (gain * 14n) / 100n;
      } else {
        const excess = gain - THRESHOLD;
        deemedDivGrossUp = (excess * grossUpRatePct) / 100n;
        const baseTaxAlone = calcIncomeTaxBig(v.ceoOtherIncomeTaxBase).nationalTax;
        const combinedNat = calcIncomeTaxBig(v.ceoOtherIncomeTaxBase + excess + deemedDivGrossUp).nationalTax;

        const method1Full = combinedNat + 2_800_000n; // 2,000만 × 14%
        const method2Full = baseTaxAlone + (gain * 14n) / 100n;
        const compCalc = method1Full > method2Full ? method1Full : method2Full;
        const creditCap = method1Full > method2Full ? method1Full - method2Full : 0n;
        deemedDivCredit = deemedDivGrossUp < creditCap ? deemedDivGrossUp : creditCap;

        const totalWithDiv = compCalc > deemedDivCredit ? compCalc - deemedDivCredit : 0n;
        deemedDivNatTax = totalWithDiv > baseTaxAlone ? totalWithDiv - baseTaxAlone : 0n;
      }
    }
    const deemedDivLocalTax = deemedDivNatTax / 10n;
    const deemedDivTotalTax = deemedDivNatTax + deemedDivLocalTax;

    // 2) 처분 전제 일시 보유 자산거래 — 양도소득세 + 증권거래세 (소득세법 §97①3호·§104①11호)
    //    2026.12.31까지 법인이 취득한 경우에만 해당한다. 2027.1.1 이후 취득분은 아래 값을 결과에 싣지 않는다.
    const transferPathApplicable = v.dividendYear < 2027n;
    // 소득세법 §97①3호·시행령 §163⑤1호가목: 납부한 증권거래세(0.35%)를 양도비(필요경비)로 먼저 공제 후 기본공제 250만원 차감
    const securitiesTxTax = (grossProceeds * 35n) / 10000n; // 비상장 0.35%
    const transferGainAfterStt = gain > securitiesTxTax ? gain - securitiesTxTax : 0n;
    const cgtBase = transferGainAfterStt > 2_500_000n ? transferGainAfterStt - 2_500_000n : 0n;
    let cgtNatTax = 0n;
    if (cgtBase > 0n) {
      if (v.isCgtMajorShareholder) {
        if (v.companyScale !== "sme" && v.heldUnder1Year) {
          cgtNatTax = (cgtBase * 30n) / 100n;
        } else if (cgtBase <= 300_000_000n) {
          cgtNatTax = (cgtBase * 20n) / 100n;
        } else {
          cgtNatTax = 60_000_000n + ((cgtBase - 300_000_000n) * 25n) / 100n;
        }
      } else {
        const ratePct = v.companyScale === "sme" ? 10n : 20n;
        cgtNatTax = (cgtBase * ratePct) / 100n;
      }
    }
    const cgtLocalTax = cgtNatTax / 10n;
    const transferTotalTax = cgtNatTax + cgtLocalTax + securitiesTxTax;

    // 3) 세무조사 시 양도 → 의제배당 재과세 리스크 및 상법 §341 한도 위반·시가 괴리 진단
    const taxDiffDeemedMinusTransfer = transferPathApplicable ? deemedDivTotalTax - transferTotalTax : null;
    const underreportPenalty10Pct = !transferPathApplicable
      ? null
      : deemedDivNatTax > cgtNatTax
      ? ((deemedDivNatTax - cgtNatTax) * 10n) / 100n
      : 0n;

    const exceedsDistributableLimit = grossProceeds > v.distributableProfitLimit;
    const excessOverDistributable = exceedsDistributableLimit ? grossProceeds - v.distributableProfitLimit : 0n;

    // 부당행위계산부인(시가 5% 또는 3억) 및 저가·고가양도 증여세(시가 30% 또는 3억) 괴리 점검
    const benchTotal = finalPerShare * v.treasuryActionShares;
    const priceGapAbs = grossProceeds >= benchTotal ? grossProceeds - benchTotal : benchTotal - grossProceeds;
    // 평가액이 0원이면 5%·30% 기준금액도 0원이라 차액이 조금만 있어도 기준에 걸린다(법인세법 시행령 §88③ · 상증세법 시행령 §26②).
    const unfairTxTriggered =
      v.treasuryActionShares > 0n &&
      priceGapAbs > 0n &&
      (priceGapAbs >= 300_000_000n || priceGapAbs * 100n >= benchTotal * 5n);
    const giftTax35Triggered =
      v.treasuryActionShares > 0n &&
      priceGapAbs > 0n &&
      (priceGapAbs >= 300_000_000n || priceGapAbs * 100n >= benchTotal * 30n);

    if (grossProceeds > MAX_SAFE_BIG || benchTotal > MAX_SAFE_BIG) {
      return { ok: false, error: "자기주식 거래금액이 안전 정수 표현 한도를 초과했습니다." };
    }

    return {
      ok: true,
      unitPrice,
      grossProceeds,
      totalAcqCost,
      gain,
      grossUpRatePct,
      grossUpExcludedBy17_3,
      deemedDividend: {
        grossUpAmount: deemedDivGrossUp,
        dividendTaxCredit: deemedDivCredit,
        nationalTax: deemedDivNatTax,
        localTax: deemedDivLocalTax,
        totalTax: deemedDivTotalTax,
        netAfterTaxProceeds: grossProceeds - deemedDivTotalTax,
      },
      transferPathApplicable,
      transferCgt: transferPathApplicable
        ? {
            applicable: true,
            transferGainAfterStt,
            cgtTaxBase: cgtBase,
            nationalTax: cgtNatTax,
            localTax: cgtLocalTax,
            securitiesTxTax,
            totalTax: transferTotalTax,
            netAfterTaxProceeds: grossProceeds - transferTotalTax,
          }
        : {
            applicable: false,
            transferGainAfterStt: null,
            cgtTaxBase: null,
            nationalTax: null,
            localTax: null,
            securitiesTxTax: null,
            totalTax: null,
            netAfterTaxProceeds: null,
          },
      diagnostics: {
        taxDiffDeemedMinusTransfer,
        underreportPenalty10Pct,
        exceedsDistributableLimit,
        excessOverDistributable,
        priceGapAbs,
        unfairTxTriggered,
        giftTax35Triggered,
        // 2027.1.1 시행 상증세법 §39③(자기주식 처분 시 증자 이익 증여 준용) · §39의2②(자기주식 취득 시 대금지급일 기준 감자 이익 증여 준용)
        treasuryCapGift2027Applicable: v.dividendYear >= 2027n && v.treasuryActionShares > 0n,
        treasuryCapGift2027PriceGap: v.dividendYear >= 2027n && v.treasuryActionShares > 0n && priceGapAbs > 0n,
        corpTreasuryGainNonInclusion2027: v.dividendYear >= 2027n,
      },
    };
  }

  function diagnoseUnlistedStock(rawInput) {
    const validated = validateStockInputs(rawInput);
    if (!validated.ok) return validated;
    const v = validated.data;

    const valRes = evaluateValuationBig(v);
    if (!valRes.ok) return { ok: false, code: "OVERFLOW_GUARD", errors: [valRes.error] };

    const gajiRes = evaluateGajigeupBig(v);
    const treaRes = evaluateTreasuryRiskBig(v, valRes.finalPerShare);
    if (!treaRes.ok) return { ok: false, code: "OVERFLOW_GUARD", errors: [treaRes.error] };

    return {
      ok: true,
      asOfDate: AS_OF_DATE,
      engineVersion: ENGINE_VERSION,
      inputs: {
        totalIssuedShares: toSafeNum(v.totalIssuedShares),
        treasuryShares: toSafeNum(v.treasuryShares),
        treasuryHoldingPurpose: v.treasuryHoldingPurpose,
        effectiveShares: toSafeNum(v.effectiveShares),
        targetShares: toSafeNum(v.targetShares),
        netProfitY1: toSafeNum(v.netProfitY1),
        netProfitY2: toSafeNum(v.netProfitY2),
        netProfitY3: toSafeNum(v.netProfitY3),
        netAssetValue: toSafeNum(v.netAssetValue),
        totalAssets: toSafeNum(v.totalAssets),
        totalAssetsAppraised: toSafeNumOrNull(v.totalAssetsAppraised),
        realEstateAssets: toSafeNum(v.realEstateAssets),
        otherStockAssets: toSafeNum(v.otherStockAssets),
        companyCondition: v.companyCondition,
        includeGoodwill: v.includeGoodwill,
        equityForGoodwill: toSafeNumOrNull(v.equityForGoodwill),
        rule80Mode: v.rule80Mode,
        companyScale: v.companyScale,
        isMajorShareholder: v.isMajorShareholder,
        has3YrTaxDeficit: v.has3YrTaxDeficit,
        gajigeupAvgBalance: toSafeNum(v.gajigeupAvgBalance),
        gajigeupReceivedInterest: toSafeNum(v.gajigeupReceivedInterest),
        deemedInterestRateBps: toSafeNum(v.deemedInterestRateBps),
        totalBorrowingAvgBalance: toSafeNum(v.totalBorrowingAvgBalance),
        annualInterestExpense: toSafeNum(v.annualInterestExpense),
        corpTaxBaseBeforeGajigeup: toSafeNum(v.corpTaxBaseBeforeGajigeup),
        isSmallRentalCorp: v.isSmallRentalCorp,
        ceoOtherIncomeTaxBase: toSafeNum(v.ceoOtherIncomeTaxBase),
        treasuryActionShares: toSafeNum(v.treasuryActionShares),
        acqCostPerShare: toSafeNum(v.acqCostPerShare),
        customTradePricePerShare: v.customTradePricePerShare === null ? null : toSafeNum(v.customTradePricePerShare),
        isCgtMajorShareholder: v.isCgtMajorShareholder,
        heldUnder1Year: v.heldUnder1Year,
        dividendYear: toSafeNum(v.dividendYear),
        distributableProfitLimit: toSafeNum(v.distributableProfitLimit),
        untaxedSourceNonCancel: v.untaxedSourceNonCancel,
      },
      valuation: {
        effectiveShares: toSafeNum(valRes.effectiveShares),
        treasuryAsAsset: valRes.treasuryAsAsset,
        treasuryAssetValue: toSafeNum(valRes.treasuryAssetValue),
        goodwillIncluded: valRes.goodwillIncluded,
        goodwillAmount: toSafeNum(valRes.goodwillAmount),
        goodwillEquityFloored: toSafeNum(valRes.goodwillEquityFloored),
        goodwillExcludedReasons: valRes.goodwillExcludedReasons,
        effectiveNetAsset: toSafeNum(valRes.effectiveNetAsset),
        weightedProfitPerShare: toSafeNum(valRes.weightedProfitPerShare),
        earningsValuePerShare: toSafeNum(valRes.earningsValuePerShare),
        flooredNetAsset: toSafeNum(valRes.flooredNetAsset),
        navPerShare: toSafeNum(valRes.navPerShare),
        navFloor80PerShare: toSafeNum(valRes.navFloor80PerShare),
        isRealEstate50: valRes.isRealEstate50,
        isRealEstate80: valRes.isRealEstate80,
        isStock80: valRes.isStock80,
        realEstateRatioBps: toSafeNum(valRes.realEstateRatioBps),
        otherStockRatioBps: toSafeNum(valRes.otherStockRatioBps),
        stockRatioTotalAssets: toSafeNum(valRes.stockRatioTotalAssets),
        stockRatioBasis: valRes.stockRatioBasis,
        earningsWeight: toSafeNum(valRes.earningsWeight),
        navWeight: toSafeNum(valRes.navWeight),
        weightedAvgPerShare: toSafeNum(valRes.weightedAvgPerShare),
        floor80Triggered: valRes.floor80Triggered,
        methodCode: valRes.methodCode,
        methodLabel: valRes.methodLabel,
        prePremiumPerShare: toSafeNum(valRes.prePremiumPerShare),
        controlPremiumApplies: valRes.controlPremiumApplies,
        premiumExclusionReason: valRes.premiumExclusionReason,
        premiumAmountPerShare: toSafeNum(valRes.premiumAmountPerShare),
        finalPerShare: toSafeNum(valRes.finalPerShare),
        legacyPre2026FinalPerShare: toSafeNum(valRes.legacyPre2026FinalPerShare),
        reform2026DeltaPerShare: toSafeNum(valRes.reform2026DeltaPerShare),
        totalTargetValue: toSafeNum(valRes.totalTargetValue),
        committeeBandLow70: toSafeNum(valRes.committeeBandLow70),
        committeeBandHigh130: toSafeNum(valRes.committeeBandHigh130),
      },
      gajigeup: {
        grossDeemedInterest: toSafeNum(gajiRes.grossDeemedInterest),
        interestGap: toSafeNum(gajiRes.interestGap),
        deemedInterestBelowThreshold: gajiRes.deemedInterestBelowThreshold,
        deemedInterestBonus: toSafeNum(gajiRes.deemedInterestBonus),
        disallowedInterest: toSafeNum(gajiRes.disallowedInterest),
        disallowRatioBps: toSafeNum(gajiRes.disallowRatioBps),
        extraCorpTax: toSafeNum(gajiRes.extraCorpTax),
        extraCeoBonusTax: toSafeNum(gajiRes.extraCeoBonusTax),
        totalAnnualTaxLeak: toSafeNum(gajiRes.totalAnnualTaxLeak),
        unrecoveredPrincipalTaxBomb: toSafeNum(gajiRes.unrecoveredPrincipalTaxBomb),
      },
      treasuryStock: {
        unitPrice: toSafeNum(treaRes.unitPrice),
        grossProceeds: toSafeNum(treaRes.grossProceeds),
        totalAcqCost: toSafeNum(treaRes.totalAcqCost),
        gain: toSafeNum(treaRes.gain),
        grossUpRatePct: toSafeNum(treaRes.grossUpRatePct),
        grossUpExcludedBy17_3: treaRes.grossUpExcludedBy17_3,
        deemedDividend: {
          grossUpAmount: toSafeNum(treaRes.deemedDividend.grossUpAmount),
          dividendTaxCredit: toSafeNum(treaRes.deemedDividend.dividendTaxCredit),
          nationalTax: toSafeNum(treaRes.deemedDividend.nationalTax),
          localTax: toSafeNum(treaRes.deemedDividend.localTax),
          totalTax: toSafeNum(treaRes.deemedDividend.totalTax),
          netAfterTaxProceeds: toSafeNum(treaRes.deemedDividend.netAfterTaxProceeds),
        },
        transferPathApplicable: treaRes.transferPathApplicable,
        transferCgt: {
          applicable: treaRes.transferCgt.applicable,
          transferGainAfterStt: toSafeNumOrNull(treaRes.transferCgt.transferGainAfterStt),
          cgtTaxBase: toSafeNumOrNull(treaRes.transferCgt.cgtTaxBase),
          nationalTax: toSafeNumOrNull(treaRes.transferCgt.nationalTax),
          localTax: toSafeNumOrNull(treaRes.transferCgt.localTax),
          securitiesTxTax: toSafeNumOrNull(treaRes.transferCgt.securitiesTxTax),
          totalTax: toSafeNumOrNull(treaRes.transferCgt.totalTax),
          netAfterTaxProceeds: toSafeNumOrNull(treaRes.transferCgt.netAfterTaxProceeds),
        },
        diagnostics: {
          taxDiffDeemedMinusTransfer: toSafeNumOrNull(treaRes.diagnostics.taxDiffDeemedMinusTransfer),
          underreportPenalty10Pct: toSafeNumOrNull(treaRes.diagnostics.underreportPenalty10Pct),
          exceedsDistributableLimit: treaRes.diagnostics.exceedsDistributableLimit,
          excessOverDistributable: toSafeNum(treaRes.diagnostics.excessOverDistributable),
          priceGapAbs: toSafeNum(treaRes.diagnostics.priceGapAbs),
          unfairTxTriggered: treaRes.diagnostics.unfairTxTriggered,
          giftTax35Triggered: treaRes.diagnostics.giftTax35Triggered,
          treasuryCapGift2027Applicable: treaRes.diagnostics.treasuryCapGift2027Applicable,
          treasuryCapGift2027PriceGap: treaRes.diagnostics.treasuryCapGift2027PriceGap,
          corpTreasuryGainNonInclusion2027: treaRes.diagnostics.corpTreasuryGainNonInclusion2027,
        },
      },
    };
  }

  return Object.freeze({
    AS_OF_DATE,
    ENGINE_VERSION,
    CONSTANTS,
    PRESETS,
    validateStockInputs,
    diagnoseUnlistedStock,
  });
});
