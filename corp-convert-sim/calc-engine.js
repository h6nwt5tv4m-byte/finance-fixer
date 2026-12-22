/**
 * 개인사업자 vs 법인전환 5개년 세후 순현금흐름·유보순자산 시뮬레이터 계산 엔진
 * 기준 법령: 2026-12-20 현행 대한민국 세법·사회보험법령
 *  - 법인세법 제55조제1항(2025.12.23 개정, 2026.1.1 이후 개시 사업연도 10%·20%·22%·25%, 소규모 임대법인 §60의2①1호 200억 이하 20%)
 *  - 법인세법 제13조제1항제1호(중소기업 이월결손금 각 사업연도 소득의 100% 공제)
 *  - 지방세법 제103조의20제1항(법인지방소득세 표준세율 1%·2%·2.2%·2.5%, 소규모 임대법인 2%·2.2%·2.5%)
 *  - 소득세법 제55조제1항(종합소득세 6%~45% 8단계 누진세율), 지방세법 제92조제1항(개인지방소득세 10%)
 *  - 소득세법 제47조제1항(근로소득공제, 2,000만원 한도), 제50조(기본공제 인당 150만원), 제51조의3(연금보험료공제), 제52조제1항(건강보험료 공제)
 *  - 소득세법 제59조제1항·제2항(근로소득세액공제 및 총급여 구간별 한도), 제59조의4제9항(성실외 사업자 표준세액공제 7만원)
 *  - 소득세법 제14조제3항제6호(금융소득종합과세 기준금액 2,000만원), 제17조제3항·부칙(제21221호, 2025.12.23) 제1조제2호·제14조
 *    (배당가산율: 2026.12.31 이전 지급분 10%, 2027.1.1 이후 지급분 11%), 제56조(배당세액공제), 제62조(비교과세), 제129조제1항제2호(원천징수 14%)
 *  - 국민건강보험법 제71조·시행령 제41조제4항·제44조제1항(2026 건강보험료율 7.19%, 직장 보수외 소득 2,000만원 초과분 7.19%)
 *  - 노인장기요양보험법 제9조제1항·시행령 제4조(2026 소득대비 장기요양보험료율 0.9448%)
 *  - 국민연금법 제88조·부칙(제20903호, 2025.4.2) 제4조(2026년 9.5% → 매년 +0.5%p → 2031년 12.0%)
 *  - 조세특례제한법 제32조·지방세특례제한법 제57조의2제4항(일반업종 적격 법인전환 상가·토지 취득세 50% 감면 실효 2.7%, 임대업 제외 4.6%)
 *  - 지방세법 제11조·제13조제2항(과밀억제권역 신설법인 부동산 취득 중과 9.4%), 제28조제1항제6호가목·제2항(설립 등록면허세 0.48%/중과 1.44%, 최저 13.5만/40.5만)
 *  - 국고금 관리법 제47조제1항·지방세징수법 제24조(1원 미만 단수 절사 — 모든 나눗셈은 비음수 BigInt 정수 나눗셈으로 0원 오차 보장)
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CorpConvertEngine = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const AS_OF_DATE = "2026-12-20";
  const ENGINE_VERSION = "2026.12.20-wave3";
  const MAX_SIM_KRW = 1_000_000_000_000_000n; // 1,000조 원 (합산 시 안전 정수 범위 별도 검사)
  const MAX_SAFE_BIG = BigInt(Number.MAX_SAFE_INTEGER);

  const CONSTANTS = Object.freeze({
    AS_OF_DATE,
    ENGINE_VERSION,
    MAX_SIM_KRW_NUM: Number(MAX_SIM_KRW),
    FINANCIAL_COMP_THRESHOLD: 20_000_000,
    PERSONAL_DEDUCTION_PER_PERSON: 1_500_000,
    SOLE_STANDARD_TAX_CREDIT: 70_000,
    EARNED_DEDUCTION_CAP: 20_000_000,
    HEALTH_RATE_TOTAL_BPS: 719,          // 7.19%
    HEALTH_RATE_HALF_BPS10: 3595,        // 3.595% (3595 / 100000)
    LTC_INCOME_RATE_PPM: 9448,           // 0.9448% (9448 / 1000000) => 건보료 × 9448 / 71900
    HEALTH_MONTHLY_HALF_CAP: 4_591_740,  // 직장 본인부담 / 지역 월 상한 근사기준
    PENSION_MONTHLY_INCOME_CAP: 6_590_000,
    REG_TAX_MIN_GENERAL: 135_000,        // 112,500 + 지방교육세 22,500
    REG_TAX_MIN_OVERCROWDED: 405_000,    // 337,500 + 지방교육세 67,500
  });

  const PRESETS = Object.freeze([
    {
      id: "general-it-250m",
      label: "일반 서비스·IT (영업이익 2.5억)",
      summary: "무부동산 · 대표 급여 8,400만 · 배당성향 30% · 2026~2030 법정 스케줄",
      inputs: {
        annualOperatingProfit: 250_000_000,
        annualGrowthRateBps: 500,
        bizType: "general",
        soleHealthType: "regional",
        regionalPropertyBase: 200_000_000,
        familyDeductionCount: 2,
        otherFinancialIncome: 0,
        ceoAnnualSalary: 84_000_000,
        dividendPayoutRatioBps: 3000,
        transferPropertyValue: 0,
        acqTaxMode: "none",
        overcrowdedRegHeavy: false,
        capitalAmount: 50_000_000,
        setupFee: 2_000_000,
        annualExtraCorpCost: 1_800_000,
        taxScheduleMode: "2026_2030_phased",
      },
    },
    {
      id: "general-prop-500m",
      label: "제조·도소매 현물출자 (영업이익 5억 · 상가 10억)",
      summary: "조특법 §32 취득세 50% 감면(2.7%) · 급여 1.2억 · 배당 40%(종합과세 구간)",
      inputs: {
        annualOperatingProfit: 500_000_000,
        annualGrowthRateBps: 300,
        bizType: "general",
        soleHealthType: "workplace",
        regionalPropertyBase: 0,
        familyDeductionCount: 3,
        otherFinancialIncome: 10_000_000,
        ceoAnnualSalary: 120_000_000,
        dividendPayoutRatioBps: 4000,
        transferPropertyValue: 1_000_000_000,
        acqTaxMode: "sec32_relief50",
        overcrowdedRegHeavy: false,
        capitalAmount: 300_000_000,
        setupFee: 6_500_000,
        annualExtraCorpCost: 2_400_000,
        taxScheduleMode: "2026_2030_phased",
      },
    },
    {
      id: "rental-nonmetro-300m",
      label: "비과밀 소규모 부동산임대 (영업이익 3억 · 상가 15억)",
      summary: "법인세 단일 20%(§55①2호) · 취득세 감면 배제(4.6%) · 무배당 법인 유보",
      inputs: {
        annualOperatingProfit: 300_000_000,
        annualGrowthRateBps: 200,
        bizType: "small_rental",
        soleHealthType: "regional",
        regionalPropertyBase: 800_000_000,
        familyDeductionCount: 1,
        otherFinancialIncome: 5_000_000,
        ceoAnnualSalary: 60_000_000,
        dividendPayoutRatioBps: 0,
        transferPropertyValue: 1_500_000_000,
        acqTaxMode: "general_46",
        overcrowdedRegHeavy: false,
        capitalAmount: 500_000_000,
        setupFee: 7_000_000,
        annualExtraCorpCost: 3_000_000,
        taxScheduleMode: "2026_fixed",
      },
    },
    {
      id: "rental-overcrowded-trap",
      label: "과밀억제권역 임대법인 전환 함정 (영업이익 2.2억 · 상가 15억)",
      summary: "과밀 취득세 중과 9.4%(1.41억) + 법인세 20% 단일세율 → 5년 내 회수 실패 사례",
      inputs: {
        annualOperatingProfit: 220_000_000,
        annualGrowthRateBps: 0,
        bizType: "small_rental",
        soleHealthType: "regional",
        regionalPropertyBase: 800_000_000,
        familyDeductionCount: 1,
        otherFinancialIncome: 0,
        ceoAnnualSalary: 60_000_000,
        dividendPayoutRatioBps: 5000,
        transferPropertyValue: 1_500_000_000,
        acqTaxMode: "overcrowded_94",
        overcrowdedRegHeavy: true,
        capitalAmount: 500_000_000,
        setupFee: 8_000_000,
        annualExtraCorpCost: 3_000_000,
        taxScheduleMode: "2026_2030_phased",
      },
    },
  ]);

  /**
   * 엄격한 정수 입력 파싱 및 검증 (NaN, Infinity, XSS 문자열, 소수, 범위 초과 전면 차단)
   */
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

  class MoneyRangeError extends RangeError {}

  function toSafeNum(b) {
    if (b <= MAX_SAFE_BIG && b >= -MAX_SAFE_BIG) {
      return Number(b);
    }
    throw new MoneyRangeError("원 단위 계산 범위 초과");
  }

  /**
   * 소득세법 제55조제1항 종합소득 산출세액 (비음수 BigInt, 1원 미만 절사)
   */
  function calcIncomeTaxBig(base) {
    if (base <= 0n) {
      return { taxBase: 0n, rateBps: 0n, progressiveDeduction: 0n, nationalTax: 0n, localTax: 0n, totalTax: 0n };
    }
    let nat = 0n;
    let rateBps = 600n;
    let ded = 0n;
    if (base <= 14_000_000n) {
      rateBps = 600n;
      ded = 0n;
      nat = (base * 6n) / 100n;
    } else if (base <= 50_000_000n) {
      rateBps = 1500n;
      ded = 1_260_000n;
      nat = 840_000n + ((base - 14_000_000n) * 15n) / 100n;
    } else if (base <= 88_000_000n) {
      rateBps = 2400n;
      ded = 5_760_000n;
      nat = 6_240_000n + ((base - 50_000_000n) * 24n) / 100n;
    } else if (base <= 150_000_000n) {
      rateBps = 3500n;
      ded = 15_440_000n;
      nat = 15_360_000n + ((base - 88_000_000n) * 35n) / 100n;
    } else if (base <= 300_000_000n) {
      rateBps = 3800n;
      ded = 19_940_000n;
      nat = 37_060_000n + ((base - 150_000_000n) * 38n) / 100n;
    } else if (base <= 500_000_000n) {
      rateBps = 4000n;
      ded = 25_940_000n;
      nat = 94_060_000n + ((base - 300_000_000n) * 40n) / 100n;
    } else if (base <= 1_000_000_000n) {
      rateBps = 4200n;
      ded = 35_940_000n;
      nat = 174_060_000n + ((base - 500_000_000n) * 42n) / 100n;
    } else {
      rateBps = 4500n;
      ded = 65_940_000n;
      nat = 384_060_000n + ((base - 1_000_000_000n) * 45n) / 100n;
    }
    const loc = nat / 10n;
    return { taxBase: base, rateBps, progressiveDeduction: ded, nationalTax: nat, localTax: loc, totalTax: nat + loc };
  }

  function calcIncomeTax(rawBase) {
    const p = parseStrictBigInt(rawBase, { field: "taxBase", min: 0n, max: MAX_SAFE_BIG });
    if (!p.ok) return p;
    const r = calcIncomeTaxBig(p.value);
    return {
      ok: true,
      taxBase: toSafeNum(r.taxBase),
      rateBps: toSafeNum(r.rateBps),
      progressiveDeduction: toSafeNum(r.progressiveDeduction),
      nationalTax: toSafeNum(r.nationalTax),
      localTax: toSafeNum(r.localTax),
      totalTax: toSafeNum(r.totalTax),
    };
  }

  /**
   * 법인세법 제55조제1항 (2026.1.1 이후 개시 사업연도) + 지방세법 제103조의20제1항 법인지방소득세
   */
  function calcCorpTaxBig(base, isSmallRental) {
    if (base <= 0n) {
      return { taxBase: 0n, rateBps: 0n, progressiveDeduction: 0n, nationalTax: 0n, localTax: 0n, totalTax: 0n };
    }
    let nat = 0n;
    let loc = 0n;
    let rateBps = 1000n;
    let ded = 0n;
    if (isSmallRental) {
      if (base <= 20_000_000_000n) {
        rateBps = 2000n;
        ded = 0n;
        nat = (base * 20n) / 100n;
        loc = (base * 20n) / 1000n;
      } else if (base <= 300_000_000_000n) {
        rateBps = 2200n;
        ded = 400_000_000n;
        nat = 4_000_000_000n + ((base - 20_000_000_000n) * 22n) / 100n;
        loc = 400_000_000n + ((base - 20_000_000_000n) * 22n) / 1000n;
      } else {
        rateBps = 2500n;
        ded = 9_400_000_000n;
        nat = 65_600_000_000n + ((base - 300_000_000_000n) * 25n) / 100n;
        loc = 6_560_000_000n + ((base - 300_000_000_000n) * 25n) / 1000n;
      }
    } else {
      if (base <= 200_000_000n) {
        rateBps = 1000n;
        ded = 0n;
        nat = (base * 10n) / 100n;
        loc = (base * 10n) / 1000n;
      } else if (base <= 20_000_000_000n) {
        rateBps = 2000n;
        ded = 20_000_000n;
        nat = 20_000_000n + ((base - 200_000_000n) * 20n) / 100n;
        loc = 2_000_000n + ((base - 200_000_000n) * 20n) / 1000n;
      } else if (base <= 300_000_000_000n) {
        rateBps = 2200n;
        ded = 420_000_000n;
        nat = 3_980_000_000n + ((base - 20_000_000_000n) * 22n) / 100n;
        loc = 398_000_000n + ((base - 20_000_000_000n) * 22n) / 1000n;
      } else {
        rateBps = 2500n;
        ded = 9_420_000_000n;
        nat = 65_580_000_000n + ((base - 300_000_000_000n) * 25n) / 100n;
        loc = 6_558_000_000n + ((base - 300_000_000_000n) * 25n) / 1000n;
      }
    }
    return { taxBase: base, rateBps, progressiveDeduction: ded, nationalTax: nat, localTax: loc, totalTax: nat + loc };
  }

  function calcCorpTax(rawBase, isSmallRental = false) {
    const p = parseStrictBigInt(rawBase, { field: "taxBase", min: 0n, max: MAX_SAFE_BIG });
    if (!p.ok) return p;
    const r = calcCorpTaxBig(p.value, Boolean(isSmallRental));
    return {
      ok: true,
      taxBase: toSafeNum(r.taxBase),
      rateBps: toSafeNum(r.rateBps),
      progressiveDeduction: toSafeNum(r.progressiveDeduction),
      nationalTax: toSafeNum(r.nationalTax),
      localTax: toSafeNum(r.localTax),
      totalTax: toSafeNum(r.totalTax),
    };
  }

  /**
   * 소득세법 제47조제1항 근로소득공제 (2,000만원 한도)
   */
  function calcEarnedIncomeDeductionBig(s) {
    if (s <= 0n) return 0n;
    let ded = 0n;
    if (s <= 5_000_000n) {
      ded = (s * 70n) / 100n;
    } else if (s <= 15_000_000n) {
      ded = 3_500_000n + ((s - 5_000_000n) * 40n) / 100n;
    } else if (s <= 45_000_000n) {
      ded = 7_500_000n + ((s - 15_000_000n) * 15n) / 100n;
    } else if (s <= 100_000_000n) {
      ded = 12_000_000n + ((s - 45_000_000n) * 5n) / 100n;
    } else {
      ded = 14_750_000n + ((s - 100_000_000n) * 2n) / 100n;
    }
    return ded > 20_000_000n ? 20_000_000n : ded;
  }

  function calcEarnedIncomeDeduction(rawSalary) {
    const p = parseStrictBigInt(rawSalary, { field: "grossSalary", min: 0n, max: MAX_SAFE_BIG });
    if (!p.ok) return p;
    return { ok: true, deduction: toSafeNum(calcEarnedIncomeDeductionBig(p.value)) };
  }

  /**
   * 소득세법 제59조제1항·제2항 근로소득세액공제 및 한도
   */
  function calcEarnedIncomeTaxCreditBig(grossSalary, salaryCalcTax) {
    if (salaryCalcTax <= 0n || grossSalary <= 0n) {
      return { rawCredit: 0n, cap: 0n, credit: 0n };
    }
    let raw = 0n;
    if (salaryCalcTax <= 1_300_000n) {
      raw = (salaryCalcTax * 55n) / 100n;
    } else {
      raw = 715_000n + ((salaryCalcTax - 1_300_000n) * 30n) / 100n;
    }
    let cap = 740_000n;
    if (grossSalary <= 33_000_000n) {
      cap = 740_000n;
    } else if (grossSalary <= 70_000_000n) {
      const reduction = ((grossSalary - 33_000_000n) * 8n) / 1000n;
      cap = reduction >= 80_000n ? 660_000n : 740_000n - reduction;
    } else if (grossSalary <= 120_000_000n) {
      const reduction = (grossSalary - 70_000_000n) / 2n;
      cap = reduction >= 160_000n ? 500_000n : 660_000n - reduction;
    } else {
      const reduction = (grossSalary - 120_000_000n) / 2n;
      cap = reduction >= 300_000n ? 200_000n : 500_000n - reduction;
    }
    const capped = raw < cap ? raw : cap;
    const credit = capped < salaryCalcTax ? capped : salaryCalcTax;
    return { rawCredit: raw, cap, credit };
  }

  function calcEarnedIncomeTaxCredit(rawSalary, rawCalcTax) {
    const ps = parseStrictBigInt(rawSalary, { field: "grossSalary", min: 0n, max: MAX_SAFE_BIG });
    if (!ps.ok) return ps;
    const pt = parseStrictBigInt(rawCalcTax, { field: "salaryCalcTax", min: 0n, max: MAX_SAFE_BIG });
    if (!pt.ok) return pt;
    const r = calcEarnedIncomeTaxCreditBig(ps.value, pt.value);
    return { ok: true, rawCredit: toSafeNum(r.rawCredit), cap: toSafeNum(r.cap), credit: toSafeNum(r.credit) };
  }

  /**
   * 법인전환 초기 일회성 비용 (취득세 + 법인설립 등록면허세·지방교육세 + 설립 제비용)
   */
  function calcConversionSetupCostsBig(params) {
    const { transferPropertyValue, acqTaxMode, overcrowdedRegHeavy, capitalAmount, setupFee } = params;
    let acqTax = 0n;
    let acqRateBps = 0n;
    if (transferPropertyValue > 0n && acqTaxMode !== "none") {
      if (acqTaxMode === "sec32_relief50") {
        acqRateBps = 270n; // 2.7% (취득세 2.0% + 지방교육세 0.2% + 농특세 0.5%)
      } else if (acqTaxMode === "general_46") {
        acqRateBps = 460n; // 4.6% (취득세 4.0% + 지방교육세 0.4% + 농특세 0.2%)
      } else if (acqTaxMode === "overcrowded_94") {
        acqRateBps = 940n; // 9.4% (취득세 8.0% + 지방교육세 0.4% + 농특세 1.0%)
      }
      acqTax = (transferPropertyValue * acqRateBps) / 10000n;
    }

    let regTax = 0n;
    if (overcrowdedRegHeavy) {
      const rawReg = (capitalAmount * 144n) / 10000n; // 1.2% + 지방교육세 0.24% = 1.44%
      regTax = rawReg < 405_000n ? 405_000n : rawReg;
    } else {
      const rawReg = (capitalAmount * 48n) / 10000n; // 0.4% + 지방교육세 0.08% = 0.48%
      regTax = rawReg < 135_000n ? 135_000n : rawReg;
    }

    const total = acqTax + regTax + setupFee;
    return { acqTax, acqRateBps, regTax, setupFee, total };
  }

  /**
   * 입력 전체 스키마 검증
   */
  function validateCorpInputs(raw) {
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

    const annualOperatingProfit = getBig("annualOperatingProfit", "연간 영업이익", 0n, MAX_SIM_KRW);
    const annualGrowthRateBps = getBig("annualGrowthRateBps", "연간 이익 증감률(bps)", -5000n, 10000n, 0n);
    const regionalPropertyBase = getBig("regionalPropertyBase", "지역건보 재산과표", 0n, MAX_SIM_KRW, 0n);
    const familyDeductionCount = getBig("familyDeductionCount", "기본공제 대상 인원", 1n, 20n, 1n);
    const otherFinancialIncome = getBig("otherFinancialIncome", "기존 연간 금융소득", 0n, MAX_SIM_KRW, 0n);
    const ceoAnnualSalary = getBig("ceoAnnualSalary", "대표이사 연간 총급여", 0n, MAX_SIM_KRW);
    const dividendPayoutRatioBps = getBig("dividendPayoutRatioBps", "배당성향(bps)", 0n, 10000n, 0n);
    const transferPropertyValue = getBig("transferPropertyValue", "이전 사업용 부동산 가액", 0n, MAX_SIM_KRW, 0n);
    const capitalAmount = getBig("capitalAmount", "설립 자본금", 100n, MAX_SIM_KRW, 50_000_000n);
    const setupFee = getBig("setupFee", "설립 제비용", 0n, MAX_SIM_KRW, 2_000_000n);
    const annualExtraCorpCost = getBig("annualExtraCorpCost", "법인 연간 추가 관리비용", 0n, MAX_SIM_KRW, 0n);

    const bizType = raw.bizType;
    if (bizType !== "general" && bizType !== "small_rental") {
      errors.push("법인 유형(bizType)은 'general' 또는 'small_rental'이어야 합니다.");
    }

    const soleHealthType = raw.soleHealthType === undefined ? "regional" : raw.soleHealthType;
    if (soleHealthType !== "regional" && soleHealthType !== "workplace") {
      errors.push("개인사업자 건강보험 구분(soleHealthType)은 'regional' 또는 'workplace'여야 합니다.");
    }

    const acqTaxMode = raw.acqTaxMode === undefined ? (transferPropertyValue > 0n ? "general_46" : "none") : raw.acqTaxMode;
    if (!["none", "sec32_relief50", "general_46", "overcrowded_94"].includes(acqTaxMode)) {
      errors.push("취득세 적용 구분(acqTaxMode)이 올바르지 않습니다.");
    }

    if (bizType === "small_rental" && acqTaxMode === "sec32_relief50" && transferPropertyValue > 0n) {
      errors.push("부동산임대업은 지방세특례제한법 제57조의2제4항 취득세 50% 감면 대상에서 제외됩니다(4.6% 또는 과밀 9.4% 선택).");
    }

    if (transferPropertyValue > 0n && acqTaxMode === "none") {
      errors.push("이전 사업용 부동산 가액이 0원보다 크면 취득세 적용 구분(2.7% / 4.6% / 9.4%)을 선택해야 합니다.");
    }

    const taxScheduleMode = raw.taxScheduleMode === undefined ? "2026_2030_phased" : raw.taxScheduleMode;
    if (!["2026_fixed", "2026_2030_phased", "2027_2031_phased"].includes(taxScheduleMode)) {
      errors.push("세법 연도 스케줄(taxScheduleMode)이 올바르지 않습니다.");
    }

    if (raw.overcrowdedRegHeavy !== undefined && typeof raw.overcrowdedRegHeavy !== "boolean") {
      errors.push("과밀억제권역 등록면허세 중과 여부(overcrowdedRegHeavy)는 불리언이어야 합니다.");
    }
    const overcrowdedRegHeavy = Boolean(raw.overcrowdedRegHeavy);

    if (errors.length > 0) {
      return { ok: false, code: "VALIDATION_ERROR", errors };
    }

    return {
      ok: true,
      data: {
        annualOperatingProfit,
        annualGrowthRateBps,
        bizType,
        soleHealthType,
        regionalPropertyBase,
        familyDeductionCount,
        otherFinancialIncome,
        ceoAnnualSalary,
        dividendPayoutRatioBps,
        transferPropertyValue,
        acqTaxMode,
        overcrowdedRegHeavy,
        capitalAmount,
        setupFee,
        annualExtraCorpCost,
        taxScheduleMode,
      },
    };
  }

  /**
   * 연도별 법정 요율 스케줄 (배당가산율 & 국민연금 요율)
   */
  function getYearStatutoryRates(taxScheduleMode, yearIndex) {
    const idx = BigInt(yearIndex);
    if (taxScheduleMode === "2026_fixed") {
      return {
        calendarYear: 2026,
        yearLabel: `${yearIndex + 1}년차 (2026 기준)`,
        grossUpBps: 1000n,      // 10%
        pensionHalfBps: 475n,   // 4.75%
        pensionTotalBps: 950n,  // 9.50%
      };
    }
    if (taxScheduleMode === "2026_2030_phased") {
      const calYear = 2026 + yearIndex;
      const pensionHalfBps = 475n + idx * 25n; // 2026: 4.75% -> 2030: 5.75%
      return {
        calendarYear: calYear,
        yearLabel: `${yearIndex + 1}년차 (${calYear}년)`,
        grossUpBps: calYear >= 2027 ? 1100n : 1000n,
        pensionHalfBps,
        pensionTotalBps: pensionHalfBps * 2n,
      };
    }
    // 2027_2031_phased
    const calYear = 2027 + yearIndex;
    const pensionHalfBps = 500n + idx * 25n; // 2027: 5.00% -> 2031: 6.00%
    return {
      calendarYear: calYear,
      yearLabel: `${yearIndex + 1}년차 (${calYear}년)`,
      grossUpBps: 1100n,
      pensionHalfBps,
      pensionTotalBps: pensionHalfBps * 2n,
    };
  }

  /**
   * 단일 연도 대표이사 개인 소득세(근로소득 + 배당소득 원천징수/종합과세 비교과세)
   */
  function calcCeoPersonalTaxesBig(params) {
    const {
      grossSalary,
      dividend,
      otherFinancialIncome,
      personalDeduction,
      employeeSocialDeduction,
      grossUpBps,
    } = params;

    const earnedDed = calcEarnedIncomeDeductionBig(grossSalary);
    const earnedIncome = grossSalary - earnedDed;
    const ceoDeductions = personalDeduction + employeeSocialDeduction;
    const salaryTaxBase = earnedIncome > ceoDeductions ? earnedIncome - ceoDeductions : 0n;
    const salaryCalcTax = calcIncomeTaxBig(salaryTaxBase).nationalTax;
    const earnedCreditObj = calcEarnedIncomeTaxCreditBig(grossSalary, salaryCalcTax);
    const earnedCredit = earnedCreditObj.credit;

    const totalFin = otherFinancialIncome + dividend;
    const THRESHOLD = 20_000_000n;

    let ceoNatTax = 0n;
    let divGrossUpAmount = 0n;
    let divTaxCredit = 0n;
    let isComprehensiveFin = false;
    let sec62Method = "separate_withholding";

    if (totalFin <= THRESHOLD) {
      const salaryNat = salaryCalcTax > earnedCredit ? salaryCalcTax - earnedCredit : 0n;
      const finNat = (totalFin * 14n) / 100n;
      ceoNatTax = salaryNat + finNat;
    } else {
      isComprehensiveFin = true;
      const excessFin = totalFin - THRESHOLD;
      // 소득세법 시행령 §116조의2: 이자·비배당가산 금융소득을 먼저 2,000만원에 채우고 초과 배당분에만 배당가산
      const grossUpTargetDiv = dividend < excessFin ? dividend : excessFin;
      divGrossUpAmount = (grossUpTargetDiv * grossUpBps) / 10000n;

      const totalCompIncome1 = earnedIncome + excessFin + divGrossUpAmount;
      const compTaxBase1 = totalCompIncome1 > ceoDeductions ? totalCompIncome1 - ceoDeductions : 0n;

      const method1Tax = calcIncomeTaxBig(compTaxBase1).nationalTax + 2_800_000n; // 2,000만 × 14%
      const method2Tax = salaryCalcTax + (totalFin * 14n) / 100n;

      let compCalcTax = method1Tax;
      if (method2Tax > method1Tax) {
        compCalcTax = method2Tax;
        sec62Method = "sec62_clause2_withholding_floor";
      } else {
        sec62Method = "sec62_clause1_progressive";
      }

      const creditCap = method1Tax > method2Tax ? method1Tax - method2Tax : 0n;
      divTaxCredit = divGrossUpAmount < creditCap ? divGrossUpAmount : creditCap;

      const totalCredits = earnedCredit + divTaxCredit;
      ceoNatTax = compCalcTax > totalCredits ? compCalcTax - totalCredits : 0n;
    }

    const ceoLocalTax = ceoNatTax / 10n;
    return {
      earnedDeduction: earnedDed,
      earnedIncome,
      salaryTaxBase,
      salaryCalcTax,
      earnedTaxCredit: earnedCredit,
      totalFinancialIncome: totalFin,
      isComprehensiveFin,
      sec62Method,
      divGrossUpAmount,
      divTaxCredit,
      nationalTax: ceoNatTax,
      localTax: ceoLocalTax,
      totalTax: ceoNatTax + ceoLocalTax,
    };
  }

  /**
   * 5개년 전체 시뮬레이션 실행 (BigInt 정밀 계산 후 안전 정수 직렬화)
   */
  function simulateCoreBig(v) {
    const isSmallRental = v.bizType === "small_rental";
    const personalDeduction = v.familyDeductionCount * 1_500_000n;
    const PENSION_CAP = 6_590_000n;
    const HEALTH_HALF_CAP = 4_591_740n;
    const THRESHOLD = 20_000_000n;

    const setup = calcConversionSetupCostsBig(v);

    let currentProfit = v.annualOperatingProfit;
    let lossCarryforward = 0n;
    let cumRetainedEquity = 0n;

    let soleCumNetCash = 0n;
    let soleCumTaxes = 0n;
    let soleCumSocial = 0n;

    let corpCumPersonalCashBeforeSetup = 0n;
    let corpCumCorpTaxes = 0n;
    let corpCumPersonalTaxes = 0n;
    let corpCumAllSocial = 0n;
    let corpCumDividends = 0n;

    let paybackYear = null;
    const years = [];

    for (let i = 0; i < 5; i += 1) {
      if (i > 0) {
        currentProfit = (currentProfit * (10000n + v.annualGrowthRateBps)) / 10000n;
      }
      const P_t = currentProfit;
      const rates = getYearStatutoryRates(v.taxScheduleMode, i);

      // ---- Path A: 개인사업자 유지 ----
      // 국민건강보험법 §71①·시행령 §41④(직장 보수외 2천만 초과) 및 §72·시행령 §42①1호(지역 이자·배당 1천만 초과 합산) 대칭 반영
      const mIncBiz = P_t / 12n;
      const solePensionBase = mIncBiz < PENSION_CAP ? mIncBiz : PENSION_CAP;
      const solePension = ((solePensionBase * rates.pensionTotalBps) / 10000n) * 12n;

      let soleHealth = 0n;
      let soleLtc = 0n;
      let soleExtraFinSocial = 0n;
      let bizExpenseDed = 0n;

      if (v.soleHealthType === "workplace") {
        const soleHealthMonthCap = HEALTH_HALF_CAP * 2n;
        const rawSoleHealthM = (mIncBiz * 719n) / 10000n;
        const soleHealthBiz = (rawSoleHealthM < soleHealthMonthCap ? rawSoleHealthM : soleHealthMonthCap) * 12n;
        const soleLtcBiz = (soleHealthBiz * 9448n) / 71900n;
        bizExpenseDed = soleHealthBiz + soleLtcBiz;

        if (v.otherFinancialIncome > THRESHOLD) {
          const mExFinSole = (v.otherFinancialIncome - THRESHOLD) / 12n;
          const rawExHSole = (mExFinSole * 719n) / 10000n;
          const exHealthSole = (rawExHSole < HEALTH_HALF_CAP ? rawExHSole : HEALTH_HALF_CAP) * 12n;
          const exLtcSole = (exHealthSole * 9448n) / 71900n;
          soleExtraFinSocial = exHealthSole + exLtcSole;
        }
        soleHealth = soleHealthBiz;
        soleLtc = soleLtcBiz;
      } else {
        // 지역가입자: 사업소득 귀속분(필요경비 산입 한도)과 금융소득(>1,000만원 시 합산, 시행령 §42①1호) 증분 분리
        const rawBizHealthM = (mIncBiz * 719n) / 10000n;
        const soleHealthIncomeBiz = (rawBizHealthM < HEALTH_HALF_CAP ? rawBizHealthM : HEALTH_HALF_CAP) * 12n;
        let soleHealthPropBiz = 0n;
        if (v.regionalPropertyBase > 0n) {
          const rawPropAnnual = (v.regionalPropertyBase * 14n) / 10000n;
          const remCapBiz = HEALTH_HALF_CAP * 12n > soleHealthIncomeBiz ? HEALTH_HALF_CAP * 12n - soleHealthIncomeBiz : 0n;
          soleHealthPropBiz = rawPropAnnual < remCapBiz ? rawPropAnnual : remCapBiz;
        }
        const soleHealthBizOnly = soleHealthIncomeBiz + soleHealthPropBiz;
        const soleLtcBizOnly = (soleHealthBizOnly * 9448n) / 71900n;
        bizExpenseDed = soleHealthBizOnly + soleLtcBizOnly;

        const regCombinedAnnual = v.otherFinancialIncome > 10_000_000n ? P_t + v.otherFinancialIncome : P_t;
        const mRegTotal = regCombinedAnnual / 12n;
        const rawRegHealthM = (mRegTotal * 719n) / 10000n;
        const soleHealthIncome = (rawRegHealthM < HEALTH_HALF_CAP ? rawRegHealthM : HEALTH_HALF_CAP) * 12n;
        let soleHealthProp = 0n;
        if (v.regionalPropertyBase > 0n) {
          const rawPropAnnual = (v.regionalPropertyBase * 14n) / 10000n;
          const remCap = HEALTH_HALF_CAP * 12n > soleHealthIncome ? HEALTH_HALF_CAP * 12n - soleHealthIncome : 0n;
          soleHealthProp = rawPropAnnual < remCap ? rawPropAnnual : remCap;
        }
        soleHealth = soleHealthIncome + soleHealthProp;
        soleLtc = (soleHealth * 9448n) / 71900n;
        const totalRegHealthAndLtc = soleHealth + soleLtc;
        soleExtraFinSocial = totalRegHealthAndLtc > bizExpenseDed ? totalRegHealthAndLtc - bizExpenseDed : 0n;
      }

      const soleSocialTotal = solePension + (
        v.soleHealthType === "workplace" ? soleHealth + soleLtc + soleExtraFinSocial : soleHealth + soleLtc
      );

      // 개인사업자 종합소득세 (사업소득 귀속 건보·장기요양만 필요경비 차감 + 기본공제·국민연금공제)
      const bizIncome = P_t > bizExpenseDed ? P_t - bizExpenseDed : 0n;
      const soleDeductions = personalDeduction + solePension;
      const baseBizOnly = bizIncome > soleDeductions ? bizIncome - soleDeductions : 0n;

      let soleNatTax = 0n;
      if (v.otherFinancialIncome <= THRESHOLD) {
        const bizCalc = calcIncomeTaxBig(baseBizOnly).nationalTax;
        const bizNat = bizCalc > 70_000n ? bizCalc - 70_000n : 0n;
        const finNat = (v.otherFinancialIncome * 14n) / 100n;
        soleNatTax = bizNat + finNat;
      } else {
        const exFin = v.otherFinancialIncome - THRESHOLD;
        const compSum = bizIncome + exFin;
        const compBase1 = compSum > soleDeductions ? compSum - soleDeductions : 0n;
        const t1 = calcIncomeTaxBig(compBase1).nationalTax + 2_800_000n;
        const t2 = calcIncomeTaxBig(baseBizOnly).nationalTax + (v.otherFinancialIncome * 14n) / 100n;
        const maxT = t1 > t2 ? t1 : t2;
        soleNatTax = maxT > 70_000n ? maxT - 70_000n : 0n;
      }
      const soleLocalTax = soleNatTax / 10n;
      const soleTaxTotal = soleNatTax + soleLocalTax;
      const soleNetCash = P_t + v.otherFinancialIncome - soleTaxTotal - soleSocialTotal;

      soleCumNetCash += soleNetCash;
      soleCumTaxes += soleTaxTotal;
      soleCumSocial += soleSocialTotal;

      // ---- Path B: 법인전환 운영 ----
      const S = v.ceoAnnualSalary;
      const mSal = S / 12n;
      let pensionHalf = 0n;
      let healthHalf = 0n;
      let ltcHalf = 0n;
      if (S > 0n) {
        const salPenBase = mSal < PENSION_CAP ? mSal : PENSION_CAP;
        pensionHalf = ((salPenBase * rates.pensionHalfBps) / 10000n) * 12n;
        const rawSalHealthM = (mSal * 3595n) / 100000n;
        healthHalf = (rawSalHealthM < HEALTH_HALF_CAP ? rawSalHealthM : HEALTH_HALF_CAP) * 12n;
        ltcHalf = (healthHalf * 9448n) / 71900n;
      }
      const corpSocialEmployer = pensionHalf + healthHalf + ltcHalf;
      const ceoSocialEmployee = corpSocialEmployer;

      const corpPreTaxIncome = P_t - S - corpSocialEmployer - v.annualExtraCorpCost;
      let lossUsed = 0n;
      let corpTaxBase = 0n;
      if (corpPreTaxIncome <= 0n) {
        lossCarryforward += -corpPreTaxIncome;
        corpTaxBase = 0n;
      } else {
        lossUsed = lossCarryforward < corpPreTaxIncome ? lossCarryforward : corpPreTaxIncome;
        lossCarryforward -= lossUsed;
        corpTaxBase = corpPreTaxIncome - lossUsed;
      }

      const corpTaxObj = calcCorpTaxBig(corpTaxBase, isSmallRental);
      const corpAfterTaxIncome = corpPreTaxIncome - corpTaxObj.totalTax;

      // 상법 제462조 배당가능이익 한도 내에서만 배당 집행
      const cumulativeBeforeDiv = cumRetainedEquity + corpAfterTaxIncome;
      let distributableBase = 0n;
      if (corpAfterTaxIncome > 0n && cumulativeBeforeDiv > 0n) {
        distributableBase = corpAfterTaxIncome < cumulativeBeforeDiv ? corpAfterTaxIncome : cumulativeBeforeDiv;
      }
      const dividend = (distributableBase * v.dividendPayoutRatioBps) / 10000n;
      const retainedDelta = corpAfterTaxIncome - dividend;
      cumRetainedEquity += retainedDelta;

      // 대표이사 개인 소득세·지방소득세 및 보수 외 소득월액 건보료(>2,000만원)
      const ceoTaxObj = calcCeoPersonalTaxesBig({
        grossSalary: S,
        dividend,
        otherFinancialIncome: v.otherFinancialIncome,
        personalDeduction,
        employeeSocialDeduction: ceoSocialEmployee,
        grossUpBps: rates.grossUpBps,
      });

      let ceoExtraFinSocial = 0n;
      const totalFin = v.otherFinancialIncome + dividend;
      if (totalFin > THRESHOLD) {
        const mExFin = (totalFin - THRESHOLD) / 12n;
        const rawExH = (mExFin * 719n) / 10000n;
        const exHealth = (rawExH < HEALTH_HALF_CAP ? rawExH : HEALTH_HALF_CAP) * 12n;
        const exLtc = (exHealth * 9448n) / 71900n;
        ceoExtraFinSocial = exHealth + exLtc;
      }

      const corpPersonalNetCash = S + dividend + v.otherFinancialIncome - ceoTaxObj.totalTax - ceoSocialEmployee - ceoExtraFinSocial;
      const yearAllSocial = corpSocialEmployer + ceoSocialEmployee + ceoExtraFinSocial;
      const yearAllTaxes = corpTaxObj.totalTax + ceoTaxObj.totalTax;

      corpCumPersonalCashBeforeSetup += corpPersonalNetCash;
      corpCumCorpTaxes += corpTaxObj.totalTax;
      corpCumPersonalTaxes += ceoTaxObj.totalTax;
      corpCumAllSocial += yearAllSocial;
      corpCumDividends += dividend;

      const corpCumPersonalCashAfterSetup = corpCumPersonalCashBeforeSetup - setup.total;
      const corpCumTotalWealthNominal = corpCumPersonalCashAfterSetup + cumRetainedEquity;
      const retainedExitTax154 = cumRetainedEquity > 0n ? (cumRetainedEquity * 154n) / 1000n : 0n;
      const corpCumTotalWealthAfterExit = corpCumPersonalCashAfterSetup + (cumRetainedEquity - retainedExitTax154);

      const wealthAdvantageNominal = corpCumTotalWealthNominal - soleCumNetCash;
      const wealthAdvantageAfterExit = corpCumTotalWealthAfterExit - soleCumNetCash;

      if (paybackYear === null && wealthAdvantageAfterExit >= 0n) {
        paybackYear = i + 1;
      }

      years.push({
        yearIndex: i + 1,
        calendarYear: rates.calendarYear,
        yearLabel: rates.yearLabel,
        operatingProfit: toSafeNum(P_t),
        grossUpBps: toSafeNum(rates.grossUpBps),
        pensionTotalBps: toSafeNum(rates.pensionTotalBps),
        sole: {
          businessTaxBase: toSafeNum(baseBizOnly),
          nationalTax: toSafeNum(soleNatTax),
          localTax: toSafeNum(soleLocalTax),
          taxTotal: toSafeNum(soleTaxTotal),
          pension: toSafeNum(solePension),
          healthAndLtc: toSafeNum(soleSocialTotal - solePension),
          extraFinSocial: toSafeNum(soleExtraFinSocial),
          socialTotal: toSafeNum(soleSocialTotal),
          netCash: toSafeNum(soleNetCash),
          cumNetCash: toSafeNum(soleCumNetCash),
        },
        corp: {
          ceoSalary: toSafeNum(S),
          corpSocialEmployer: toSafeNum(corpSocialEmployer),
          corpPreTaxIncome: toSafeNum(corpPreTaxIncome),
          lossUsed: toSafeNum(lossUsed),
          endingLossCarryforward: toSafeNum(lossCarryforward),
          corpTaxBase: toSafeNum(corpTaxBase),
          corpNationalTax: toSafeNum(corpTaxObj.nationalTax),
          corpLocalTax: toSafeNum(corpTaxObj.localTax),
          corpTaxTotal: toSafeNum(corpTaxObj.totalTax),
          corpAfterTaxIncome: toSafeNum(corpAfterTaxIncome),
          dividend: toSafeNum(dividend),
          retainedDelta: toSafeNum(retainedDelta),
          cumRetainedEquity: toSafeNum(cumRetainedEquity),
          ceoPersonalTaxTotal: toSafeNum(ceoTaxObj.totalTax),
          ceoIsComprehensiveFin: ceoTaxObj.isComprehensiveFin,
          ceoDivGrossUp: toSafeNum(ceoTaxObj.divGrossUpAmount),
          ceoDivTaxCredit: toSafeNum(ceoTaxObj.divTaxCredit),
          ceoSocialEmployee: toSafeNum(ceoSocialEmployee),
          ceoExtraFinSocial: toSafeNum(ceoExtraFinSocial),
          yearAllTaxes: toSafeNum(yearAllTaxes),
          yearAllSocial: toSafeNum(yearAllSocial),
          personalNetCash: toSafeNum(corpPersonalNetCash),
          cumPersonalCashAfterSetup: toSafeNum(corpCumPersonalCashAfterSetup),
          cumTotalWealthNominal: toSafeNum(corpCumTotalWealthNominal),
          cumTotalWealthAfterExit: toSafeNum(corpCumTotalWealthAfterExit),
        },
        diff: {
          wealthAdvantageNominal: toSafeNum(wealthAdvantageNominal),
          wealthAdvantageAfterExit: toSafeNum(wealthAdvantageAfterExit),
        },
      });
    }

    const corp5YrPersonalCashAfterSetup = corpCumPersonalCashBeforeSetup - setup.total;
    const corp5YrTotalWealthNominal = corp5YrPersonalCashAfterSetup + cumRetainedEquity;
    const exitTaxOnRetained154 = cumRetainedEquity > 0n ? (cumRetainedEquity * 154n) / 1000n : 0n;
    const corp5YrRetainedAfterExit = cumRetainedEquity - exitTaxOnRetained154;
    const corp5YrTotalWealthAfterExit = corp5YrPersonalCashAfterSetup + corp5YrRetainedAfterExit;

    const advantageNominal = corp5YrTotalWealthNominal - soleCumNetCash;
    const advantageAfterExit = corp5YrTotalWealthAfterExit - soleCumNetCash;
    const totalBurdenSole = soleCumTaxes + soleCumSocial;
    const totalBurdenCorp = corpCumCorpTaxes + corpCumPersonalTaxes + corpCumAllSocial + setup.total;

    let verdict = "even";
    if (advantageAfterExit > 0n) verdict = "corp_better";
    else if (advantageAfterExit < 0n) verdict = "sole_better";

    return {
      setup: {
        acqTax: toSafeNum(setup.acqTax),
        acqRateBps: toSafeNum(setup.acqRateBps),
        regTax: toSafeNum(setup.regTax),
        setupFee: toSafeNum(setup.setupFee),
        total: toSafeNum(setup.total),
      },
      summary: {
        verdict,
        paybackYear,
        sole5YrNetCash: toSafeNum(soleCumNetCash),
        sole5YrTaxes: toSafeNum(soleCumTaxes),
        sole5YrSocial: toSafeNum(soleCumSocial),
        sole5YrTotalBurden: toSafeNum(totalBurdenSole),
        corp5YrPersonalCashBeforeSetup: toSafeNum(corpCumPersonalCashBeforeSetup),
        corp5YrPersonalCashAfterSetup: toSafeNum(corp5YrPersonalCashAfterSetup),
        corp5YrRetainedEquity: toSafeNum(cumRetainedEquity),
        corp5YrRetainedExitTax154: toSafeNum(exitTaxOnRetained154),
        corp5YrRetainedAfterExit: toSafeNum(corp5YrRetainedAfterExit),
        corp5YrTotalWealthNominal: toSafeNum(corp5YrTotalWealthNominal),
        corp5YrTotalWealthAfterExit: toSafeNum(corp5YrTotalWealthAfterExit),
        corp5YrCorpTaxes: toSafeNum(corpCumCorpTaxes),
        corp5YrPersonalTaxes: toSafeNum(corpCumPersonalTaxes),
        corp5YrAllSocial: toSafeNum(corpCumAllSocial),
        corp5YrDividends: toSafeNum(corpCumDividends),
        corp5YrTotalBurdenWithSetup: toSafeNum(totalBurdenCorp),
        advantageNominal: toSafeNum(advantageNominal),
        advantageAfterExit: toSafeNum(advantageAfterExit),
      },
      years,
    };
  }

  /**
   * 대표 급여·배당성향 민감도 비교표 자동 생성 (동일 영업이익 하 4가지 인출 전략 비교)
   */
  function buildSensitivityGrid(v) {
    const candidates = [
      { label: "저급여(4,800만) · 무배당(0% 유보)", salary: 48_000_000n, divBps: 0n },
      { label: "중급여(8,400만) · 배당 25%", salary: 84_000_000n, divBps: 2500n },
      { label: "고급여(1.32억) · 배당 50%", salary: 132_000_000n, divBps: 5000n },
      { label: "현재 입력 전략", salary: v.ceoAnnualSalary, divBps: v.dividendPayoutRatioBps },
    ];
    return candidates.map((c) => {
      const sim = simulateCoreBig({ ...v, ceoAnnualSalary: c.salary, dividendPayoutRatioBps: c.divBps });
      return {
        label: c.label,
        ceoSalary: toSafeNum(c.salary),
        dividendPayoutRatioBps: toSafeNum(c.divBps),
        personalCash5Yr: sim.summary.corp5YrPersonalCashAfterSetup,
        retainedEquity5Yr: sim.summary.corp5YrRetainedEquity,
        totalWealthAfterExit5Yr: sim.summary.corp5YrTotalWealthAfterExit,
        advantageAfterExit5Yr: sim.summary.advantageAfterExit,
      };
    });
  }

  function simulateCorpConversion(rawInput, options = {}) {
    try {
      return simulateCheckedConversion(rawInput, options);
    } catch (err) {
      if (!(err instanceof MoneyRangeError)) throw err;
      return {ok:false,code:"MONEY_RANGE",errors:["5개년 계산 범위를 넘었습니다. 금액과 성장률을 확인하세요."]};
    }
  }

  function simulateCheckedConversion(rawInput, options) {
    const validated = validateCorpInputs(rawInput);
    if (!validated.ok) return validated;
    const core = simulateCoreBig(validated.data);
    const includeSensitivity = options.includeSensitivity !== false;
    return {
      ok: true,
      asOfDate: AS_OF_DATE,
      engineVersion: ENGINE_VERSION,
      inputs: {
        annualOperatingProfit: toSafeNum(validated.data.annualOperatingProfit),
        annualGrowthRateBps: toSafeNum(validated.data.annualGrowthRateBps),
        bizType: validated.data.bizType,
        soleHealthType: validated.data.soleHealthType,
        regionalPropertyBase: toSafeNum(validated.data.regionalPropertyBase),
        familyDeductionCount: toSafeNum(validated.data.familyDeductionCount),
        otherFinancialIncome: toSafeNum(validated.data.otherFinancialIncome),
        ceoAnnualSalary: toSafeNum(validated.data.ceoAnnualSalary),
        dividendPayoutRatioBps: toSafeNum(validated.data.dividendPayoutRatioBps),
        transferPropertyValue: toSafeNum(validated.data.transferPropertyValue),
        acqTaxMode: validated.data.acqTaxMode,
        overcrowdedRegHeavy: validated.data.overcrowdedRegHeavy,
        capitalAmount: toSafeNum(validated.data.capitalAmount),
        setupFee: toSafeNum(validated.data.setupFee),
        annualExtraCorpCost: toSafeNum(validated.data.annualExtraCorpCost),
        taxScheduleMode: validated.data.taxScheduleMode,
      },
      ...core,
      sensitivity: includeSensitivity ? buildSensitivityGrid(validated.data) : [],
    };
  }

  return Object.freeze({
    AS_OF_DATE,
    ENGINE_VERSION,
    CONSTANTS,
    PRESETS,
    validateCorpInputs,
    calcIncomeTax,
    calcCorpTax,
    calcEarnedIncomeDeduction,
    calcEarnedIncomeTaxCredit,
    simulateCorpConversion,
  });
});
