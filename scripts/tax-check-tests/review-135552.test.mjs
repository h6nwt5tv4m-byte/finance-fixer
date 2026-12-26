// [분류 6] 교차리뷰 20261220-135552-59cd2ea3ae 지적 전수 회귀시험 — P1 5건(F1~F4, M1) + P2 14건(F5~F11, M2~M8)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { E, REPO, ev, evRaw, st, val, src, shownText } from "./_load.mjs";

const alertsText = (r) => r.view.alerts.map((a) => `${a.tag} ${a.title} ${a.body}`).join(" | ");

/* ==========================================================================
 * P1 5건 (F1~F4, M1)
 * ========================================================================== */

test("P1-F1: 운행기록 미작성 시 비업무사용분과 업무사용 감가상각 한도 초과분을 합산 불산입(법인령 §50조의2⑦·⑩·⑮)", () => {
  // 첫 프리셋: 차량비 1,800만, 취득가 6,000만(감가 1,200만), 업무사용비율 1500/1800=5/6
  // 비업무사용분 300만 + 업무사용 감가(1,000만) 한도(800만) 초과 200만 = 500만 (종전 400만 아님)
  const p0 = ev("corp-conversion", 0);
  assert.equal(val(p0, "corp").carNonBizDisallowed, 3_000_000);
  assert.equal(val(p0, "corp").carDeprExcess, 2_000_000);
  assert.equal(val(p0, "corp").carDisallowed, 5_000_000);
  assert.equal(val(p0, "corp").total, 53_575_328);

  // 리뷰 반례 재현: 설립비 3억 1,200만이면 5년 순절감 -245,365원(개인 유지 유리, 종전 +304,635원 아님)
  const flip = ev("corp-conversion", 0, { setupCosts: 312_000_000 });
  assert.equal(val(flip, "payback").fiveYearNet, -245_365);
  assert.equal(val(flip, "payback").outcome, "ind");

  // 두 번째 프리셋(소규모 임대법인): 한도 500/400만, 차량비 1,500만, 취득가 7,000만(감가 1,400만)
  // 비업무사용분 1,000만 + 업무사용 감가(1,400만×1/3=4,666,667) 한도(400만) 초과 666,667 = 10,666,667
  const p1 = ev("corp-conversion", 1);
  assert.equal(val(p1, "corp").carNonBizDisallowed, 10_000_000);
  assert.equal(val(p1, "corp").carDeprExcess, 666_667);
  assert.equal(val(p1, "corp").carDisallowed, 10_666_667);
  assert.equal(val(p1, "corp").total, 74_662_168);
});

test("P1-F2: 가업 20년 연부연납은 기업상속재산 비율 안분 세액만 대상(상증령 §68②~④ · 별지 제11호서식 부표)", () => {
  // 리뷰 반례 재현: 상속재산 50억, 장례비 500만, 배우자 없음, 자녀 1명, 적격 기업재산 5억(10%)
  // 납부세액 1,733,875,000원 × 10% = 173,387,500원 → 21회 분납 시 회당 8,256,547원 ≤ 1,000만 → 기간 단축 필요(out_of_scope)
  const smallBiz = ev("unlisted-stock", 1, {
    estateTotal: 5_000_000_000, debtsAndTaxes: 0, funeralExpense: 5_000_000, spouseAlive: false, childrenCount: 1,
    netFinancialAssets: 0, cohabitingApply: false, hasPriorGifts: false,
    installmentType: "가업(20년)", familyBizInstallmentQualified: "충족", familyBizAssetValue: 500_000_000,
  });
  assert.equal(val(smallBiz, "inh.p2").finalTax, 1_733_875_000);
  assert.equal(st(smallBiz, "inst"), "out_of_scope");
  assert.match(smallBiz.items.inst.reason, /173,387,500원/);
  assert.match(smallBiz.items.inst.reason, /기간 단축 필요/);

  // 기업재산 25억(50%): 대상 세액 866,937,500원, 일반재산분 866,937,500원, 회당 41,282,738원 > 1,000만 → ok
  const halfBiz = ev("unlisted-stock", 1, {
    estateTotal: 5_000_000_000, debtsAndTaxes: 0, funeralExpense: 5_000_000, spouseAlive: false, childrenCount: 1,
    netFinancialAssets: 0, cohabitingApply: false, hasPriorGifts: false,
    installmentType: "가업(20년)", familyBizInstallmentQualified: "충족", familyBizAssetValue: 2_500_000_000,
  });
  assert.equal(st(halfBiz, "inst"), "ok");
  assert.equal(val(halfBiz, "inst").principal, 866_937_500);
  assert.equal(val(halfBiz, "inst").generalPrincipal, 866_937_500);
  assert.equal(val(halfBiz, "inst").baseInstallment, 41_282_738);
  assert.match(alertsText(halfBiz), /나머지 일반재산분/);

  // 별지 제11호서식 부표 작성방법 7번: 사전증여재산 가산 시 총 상속재산가액 분모에 사전증여 포함
  const withGift = ev("unlisted-stock", 1, {
    estateTotal: 4_000_000_000, debtsAndTaxes: 0, funeralExpense: 5_000_000, spouseAlive: false, childrenCount: 1,
    netFinancialAssets: 0, cohabitingApply: false, hasPriorGifts: true,
    priorGifts: [{ relation: "성년자녀", amount: 1_000_000_000 }],
    installmentType: "가업(20년)", familyBizInstallmentQualified: "충족", familyBizAssetValue: 2_500_000_000,
  });
  assert.equal(st(withGift, "inst"), "ok");
  assert.equal(val(withGift, "inst").bizRatio, 0.5); // 25억 / (40억 + 10억) = 50%

  // 가업상속공제 미적용 · 20년 요건 미확인이면 연부연납만 out_of_scope
  const unqual = ev("unlisted-stock", 2, { familyBizInstallmentQualified: "요건미확인" });
  assert.equal(st(unqual, "inst"), "out_of_scope");
  assert.equal(st(unqual, "inh.p2"), "ok");

  // 기업상속재산 + 유증 > 상속재산 총액 모순 차단
  const badMix = ev("unlisted-stock", 2, { bequestToNonHeir: 1_000_000_000, familyBizAssetValue: 3_500_000_000 });
  assert.equal(st(badMix, "inst"), "need_input");
});

test("P1-F3: 연속 갱신 총 1년 이상 계약자는 상시근로자에 포함됨을 app.js와 칼럼에 명시(법인령 §42④3호)", () => {
  assert.match(src("app.js"), /연속 갱신으로 총 1년 이상인 계약자는 포함합니다\(법인령 §42④3호\)/);
  const colHtml = fs.readFileSync(path.join(REPO, "columns/corporate-conversion-breakeven/index.html"), "utf8");
  assert.match(colHtml, /계약기간이 1년 미만이면 제외하되 연속 갱신으로 총 1년 이상이면 기간 요건을 충족합니다\(법인령 §42\)/);
});

test("P1-F4: 처분목적 비상장주식 양도세 과세표준에서 증권거래세를 필요경비 공제(소득세법 시행령 §163⑤1호가목)", () => {
  // 첫 프리셋: 거래가 479,980,000, 차익 429,980,000, 거래세 1,679,930 → 과표 425,800,070, 총부담 102,274,950 (종전 102,736,930 아님)
  const p0 = val(ev("unlisted-stock", 0), "opt2");
  assert.equal(p0.stt, 1_679_930);
  assert.equal(p0.taxBase, 425_800_070);
  assert.equal(p0.natTax, 91_450_018);
  assert.equal(p0.total, 102_274_950);

  // 두 번째 프리셋: 거래가 726,680,000, 거래세 2,543,380 → 과표 671,636,620, 총부담 170,743,451 (종전 171,442,880 아님)
  const p1 = val(ev("unlisted-stock", 1), "opt2");
  assert.equal(p1.stt, 2_543_380);
  assert.equal(p1.taxBase, 671_636_620);
  assert.equal(p1.total, 170_743_451);
});

test("P1-M1: 비친족 월평균 상시근로자 수 소수 입력 허용 및 0.01명 미만 버림(법인령 §42⑤ · 조특령 §26조의4③)", () => {
  const base = { carCount: "없음", sincereFilingSubject: false };
  // 4.5명 입력 허용 + 소규모 임대법인 해당
  const emp45 = ev("corp-conversion", 1, { ...base, nonFamilyEmployees: 4.5 });
  assert.equal(emp45.valid, true);
  assert.equal(val(emp45, "corp").isSmallRentalCorp, true);
  assert.equal(val(emp45, "corp").corpTaxTotal, 46_857_751);

  // 4.999명 → 0.01 미만 버림 = 4.99명 < 5 → 여전히 소규모 임대법인
  const emp4999 = ev("corp-conversion", 1, { ...base, nonFamilyEmployees: 4.999 });
  assert.equal(val(emp4999, "corp").isSmallRentalCorp, true);

  // 5.0명 → 소규모 임대법인 제외(법인세·지방세 2,200만 원 절감)
  const emp5 = ev("corp-conversion", 1, { ...base, nonFamilyEmployees: 5 });
  assert.equal(val(emp5, "corp").isSmallRentalCorp, false);
  assert.equal(val(emp5, "corp").corpTaxTotal, 24_857_751);
});

/* ==========================================================================
 * P2 14건 (F5~F11, M2~M8)
 * ========================================================================== */

test("P2-F5: 배우자 법정상속분 공제한도와 단독상속 실제 취득액에서 장례비를 차감하지 않는다(상증령 §17①2호)", () => {
  // 리뷰 반례 재현: 상속재산 20억, 공과금·채무 0, 장례비 500만, 자녀 1명, 배우자 실제 분할 12억
  // 과세가액 19.95억, 배우자 한도 = 20억 × 1.5/2.5 = 12억(종전 11.97억 아님), 과표 2.95억 → 47,530,000원(종전 48,112,000원 아님)
  const r = evRaw("unlisted-stock", {
    timing: "기준일", estateTotal: 2_000_000_000, debtsAndTaxes: 0, funeralExpense: 5_000_000, bequestToNonHeir: 0,
    spouseAlive: true, childrenCount: 1, hasPredeceasedChild: false, hasOtherPersonalDed: false,
    spouseActualShare: 1_200_000_000, spouseDividedInTime: true, netFinancialAssets: 0,
    cohabitingApply: false, hasPriorGifts: false, priorGiftSpecial: false, installmentType: "일반(10년)",
  });
  assert.equal(val(r, "inh.common").spouseLegalCap, 1_200_000_000);
  assert.equal(val(r, "inh.p2").spouseDed, 1_200_000_000);
  assert.equal(val(r, "inh.p2").finalTax, 47_530_000);

  // 배우자 단독상속: 상속재산 30억 500만, 채무 0, 장례비 1,000만 → 실제 취득재산 30.05억(장례비 미차감), 공제 30억 상한 전액 적용
  const sole = evRaw("unlisted-stock", {
    timing: "기준일", estateTotal: 3_005_000_000, debtsAndTaxes: 0, funeralExpense: 10_000_000, bequestToNonHeir: 0,
    spouseAlive: true, childrenCount: 0, hasPredeceasedChild: false, ascendantsCount: 0, hasOtherPersonalDed: false,
    spouseDividedInTime: true, netFinancialAssets: 0, hasPriorGifts: false, priorGiftSpecial: false, installmentType: "일반(10년)",
  });
  assert.equal(val(sole, "inh.p2").spouseShare, 3_005_000_000);
  assert.equal(val(sole, "inh.p2").spouseDed, 3_000_000_000);
});

test("P2-F6: 거주자 장례비용 공제액 500만~1,500만 원 범위 검증(상증령 §9②)", () => {
  // 500만 원 미만(0원·499만 원) 또는 1,500만 원 초과 → need_input
  for (const bad of [0, 4_999_999, 15_000_001]) {
    const r = ev("unlisted-stock", 0, { funeralExpense: bad });
    assert.equal(st(r, "inh.p2"), "need_input", `funeralExpense=${bad}`);
  }
  // 리뷰 사례: 상속재산 5억 500만, 공과금·채무 0, 장례비 500만, 배우자 없음, 자녀 1명 → 과표 0, 세액 0원
  const zeroTax = evRaw("unlisted-stock", {
    timing: "기준일", estateTotal: 505_000_000, debtsAndTaxes: 0, funeralExpense: 5_000_000, bequestToNonHeir: 0,
    spouseAlive: false, childrenCount: 1, hasPredeceasedChild: false, hasOtherPersonalDed: false,
    netFinancialAssets: 0, cohabitingApply: false, hasPriorGifts: false, priorGiftSpecial: false, installmentType: "일반(10년)",
  });
  assert.equal(val(zeroTax, "inh.p2").finalTax, 0);
  // 1,500만 원(최대: 직접 1,000만 + 봉안 500만) 정상 허용
  assert.equal(st(ev("unlisted-stock", 0, { funeralExpense: 15_000_000 }), "inh.p2"), "ok");
});

test("P2-F7: 미성년자·연로자·장애인 추가 인적공제를 반영해 일괄공제 5억과 비교(상증세법 §20① · §21①)", () => {
  // 리뷰 사례: 상속재산 8억 500만, 장례비 500만, 배우자 없음, 만 4세 자녀 2명(미성년 공제 1천만×15×2=3억)
  // 기초 2억 + 자녀 1억 + 미성년 3억 = 6억 > 일괄 5억 → 과표 2억 → 산출 3,000만 → 29,100,000원(종전 48,500,000원 아님)
  const r = evRaw("unlisted-stock", {
    timing: "기준일", estateTotal: 805_000_000, debtsAndTaxes: 0, funeralExpense: 5_000_000, bequestToNonHeir: 0,
    spouseAlive: false, childrenCount: 2, hasPredeceasedChild: false,
    hasOtherPersonalDed: true, otherPersonalDedAmount: 300_000_000,
    netFinancialAssets: 0, cohabitingApply: false, hasPriorGifts: false, priorGiftSpecial: false, installmentType: "일반(10년)",
  });
  assert.equal(val(r, "inh.common").itemizedPersonal, 600_000_000);
  assert.equal(val(r, "inh.common").lumpSumOrBasic, 600_000_000);
  assert.equal(val(r, "inh.p2").finalTax, 29_100_000);

  // 배우자 단독 + 장애인 추가 인적공제 2억 → 기초 2억 + 장애인 2억 = 4억 반영
  const soleDisabled = ev("unlisted-stock", 2, { hasOtherPersonalDed: true, otherPersonalDedAmount: 200_000_000 });
  assert.equal(val(soleDisabled, "inh.common").lumpSumOrBasic, 400_000_000);
});

test("P2-F8 & P2-M7: 일반기업 최대주주 20% 할증 배제(청산 확정·3년 계속 세법상 결손, 상증령 §53⑧1·6호)", () => {
  // F8: 두 번째 프리셋, 일반기업·최대주주·청산 확정 → 배제해당 시 50,000원(30억), 해당없음 시 60,000원(36억)
  const liqExempt = ev("unlisted-stock", 1, {
    companySize: "일반", isMajorShareholder: true, under3YearsOrLiquidating: true, majorPremiumExempt: "배제해당", heldOverOneYear: true,
  });
  assert.equal(val(liqExempt, "val").premiumApplied, false);
  assert.equal(val(liqExempt, "val").finalPricePerShare, 50_000);
  assert.equal(val(liqExempt, "val").heldTotalValue, 3_000_000_000);

  const liqNormal = ev("unlisted-stock", 1, {
    companySize: "일반", isMajorShareholder: true, under3YearsOrLiquidating: true, majorPremiumExempt: "해당없음", heldOverOneYear: true,
  });
  assert.equal(val(liqNormal, "val").finalPricePerShare, 60_000);
  assert.match(alertsText(liqNormal), /할증 배제 요건 재확인/);

  // M7: 첫 프리셋, 일반기업·최대주주·3년 계속 결손(-1억×3) → 배제해당 시 32,000원(16억), 해당없음 시 38,400원(19.2억)
  const lossExempt = ev("unlisted-stock", 0, {
    companySize: "일반", isMajorShareholder: true, netIncome1: -100_000_000, netIncome2: -100_000_000, netIncome3: -100_000_000,
    majorPremiumExempt: "배제해당", heldOverOneYear: true,
  });
  assert.equal(val(lossExempt, "val").finalPricePerShare, 32_000);
  assert.equal(val(lossExempt, "val").heldTotalValue, 1_600_000_000);

  const lossNormal = ev("unlisted-stock", 0, {
    companySize: "일반", isMajorShareholder: true, netIncome1: -100_000_000, netIncome2: -100_000_000, netIncome3: -100_000_000,
    majorPremiumExempt: "해당없음", heldOverOneYear: true,
  });
  assert.equal(val(lossNormal, "val").finalPricePerShare, 38_400);
  assert.match(alertsText(lossNormal), /직전 3개 사업연도 계속 결손/);

  // 불확실 시 평가 차단(out_of_scope)
  const unsure = ev("unlisted-stock", 0, { companySize: "일반", isMajorShareholder: true, majorPremiumExempt: "불확실", heldOverOneYear: true });
  assert.equal(st(unsure, "val"), "out_of_scope");
});

test("P2-F9: 직장가입 개인사업자 대표 보수월액 하한(사업장 최고 보수월액 근로자, 건보령 §38③1호)", () => {
  // 리뷰 사례: 영업이익 2,400만(월 200만), 직장가입자, 최고 보수월액 400만 → 건보료 400만×7.19%×12 = 3,451,200원(종전 1,725,600원 아님)
  const r = ev("corp-conversion", 0, { operatingProfit: 24_000_000, ceoHealthType: "직장가입자", maxEmployeeMonthlyWage: 4_000_000 });
  assert.equal(val(r, "ind").wageFloorApplied, true);
  assert.equal(val(r, "ind").healthIncome, 3_451_200);
  assert.match(alertsText(r), /보수월액 하한 적용/);

  // 최고 보수월액 0 이하 → need_input / 대표 확인소득 0 이하 → out_of_scope(건보령 §38③2호나목)
  assert.equal(st(ev("corp-conversion", 0, { ceoHealthType: "직장가입자", maxEmployeeMonthlyWage: 0 }), "ind"), "need_input");
  assert.equal(st(ev("corp-conversion", 0, { operatingProfit: 0, ceoHealthType: "직장가입자", maxEmployeeMonthlyWage: 4_000_000 }), "ind"), "out_of_scope");
});

test("P2-F10: 업무전용자동차보험 미가입 차량은 운행기록 여부와 무관하게 전액 손금불산입(법인령 §50조의2④2호)", () => {
  for (const logKept of [false, true]) {
    const r = ev("corp-conversion", 0, {
      carAcqPrice: 40_000_000, carAnnualExpense: 12_000_000, carBizInsurance: "미가입", carLogKept: logKept, carIncludesDepr: true,
    });
    assert.equal(val(r, "corp").carAllDisallowed, true, `carLogKept=${logKept}`);
    assert.equal(val(r, "corp").carAllReason, "insurance");
    assert.equal(val(r, "corp").carDisallowed, 12_000_000);
    assert.match(alertsText(r), /업무전용자동차보험에 전 기간 가입하지 않아/);
  }
});

test("P2-F11: 성실신고확인서 미제출 가산세 경보에 수입금액 0.02% 기준과 무산출세액 적용을 명시(법인세법 §75①·③)", () => {
  const r = ev("corp-conversion", 1, { operatingProfit: 80_000_000, ceoSalary: 80_000_000, ceoDividend: 0, carCount: "없음" });
  assert.equal(val(r, "corp").corpTaxTotal, 0);
  assert.match(alertsText(r), /산출세액의 5%와 수입금액의 0\.02%\(1만분의 2\) 중 큰 금액/);
  assert.match(alertsText(r), /산출세액이 없어도 적용, 법인세법 §75①·③/);
});

test("P2-M2: 비상근·월 60시간 미만 근로자만 고용한 사업주는 직장가입 제외 안내(건보령 §9 1·4호)", () => {
  const spec = E.FIELD_SPECS["corp-conversion"].find((s) => s.name === "ceoHealthType");
  assert.match(spec.options[0].label, /비상근·60시간 미만만 고용 포함/);
  assert.match(src("app.js"), /비상근 근로자나 월 60시간 미만 단시간근로자만 고용한 사업주는 제외/);
});

test("P2-M3: 운행기록부 작성 시 실제 업무사용비율로 사적 사용분 불산입(법인령 §50조의2④·⑤)", () => {
  // 리뷰 사례: 취득가 4,000만, 연간 비용 1,200만, 보험 가입, 운행기록 작성, 업무사용비율 50% → 불산입 600만(법인세·지방세 +66만)
  const r50 = ev("corp-conversion", 0, {
    carAcqPrice: 40_000_000, carAnnualExpense: 12_000_000, carBizInsurance: "전기간", carLogKept: true, carBizUseRatio: 0.5, carIncludesDepr: true,
  });
  const r100 = ev("corp-conversion", 0, {
    carAcqPrice: 40_000_000, carAnnualExpense: 12_000_000, carBizInsurance: "전기간", carLogKept: true, carBizUseRatio: 1, carIncludesDepr: true,
  });
  assert.equal(val(r50, "corp").carDisallowed, 6_000_000);
  assert.equal(val(r100, "corp").carDisallowed, 0);
  assert.equal(val(r50, "corp").corpTaxTotal - val(r100, "corp").corpTaxTotal, 660_000);

  // 사적 사용분 + 업무사용 감가 한도 초과 합산: 취득가 1억(감가 2,000만), 유지비 2,400만, 비율 70% → 사적 720만 + 감가초과(1,400-800=600만) = 1,320만
  const both = ev("corp-conversion", 0, {
    carAcqPrice: 100_000_000, greenPlateAttached: true, carAnnualExpense: 24_000_000, carBizInsurance: "전기간", carLogKept: true, carBizUseRatio: 0.7, carIncludesDepr: true,
  });
  assert.equal(val(both, "corp").carNonBizDisallowed, 7_200_000);
  assert.equal(val(both, "corp").carDeprExcess, 6_000_000);
  assert.equal(val(both, "corp").carDisallowed, 13_200_000);
});

test("P2-M4: 금융재산 상속공제에서 최대주주 보유주식 제외를 라벨·도움말에 명시(상증세법 §22②)", () => {
  const spec = E.FIELD_SPECS["unlisted-stock"].find((s) => s.name === "netFinancialAssets");
  assert.match(spec.label, /최대주주 보유주식 제외/);
  assert.match(src("app.js"), /최대주주·최대출자자 보유주식은 제외합니다\(상증세법 §22②\)/);
});

test("P2-M5: 동거주택 공제 질문·도움말에 공동소유 예외와 미성년 기간 제외를 명시(상증세법 §23조의2①1·3호)", () => {
  const spec = E.FIELD_SPECS["unlisted-stock"].find((s) => s.name === "cohabitingApply");
  const heirSpec = E.FIELD_SPECS["unlisted-stock"].find((s) => s.name === "cohabitingHeirConfirmed");
  assert.match(spec.label, /미성년 기간 제외 10년/);
  assert.match(spec.label, /무주택 또는 공동소유/);
  assert.match(heirSpec.label, /공동 1세대 1주택/);
  assert.match(src("app.js"), /상증세법 §23조의2①1·3호/);
});

test("P2-M6: 정관상 잔여 존속기한 3년 이내 법인 순자산 100% 단독평가 반영(상증령 §54④6호)", () => {
  const spec = E.FIELD_SPECS["unlisted-stock"].find((s) => s.name === "under3YearsOrLiquidating");
  assert.match(spec.label, /정관상 잔여 존속기한 3년 이내/);
  assert.match(src("app.js"), /상증령 §54④1·2·6호/);
  // 리뷰 사례: 첫 주식 프리셋에서 잔여 존속기한 3년 이내 해당 → 47,998원이 아니라 순자산가치 40,000원(보유 20억)
  const r = ev("unlisted-stock", 0, { under3YearsOrLiquidating: true });
  assert.equal(val(r, "val").finalPricePerShare, 40_000);
  assert.equal(val(r, "val").heldTotalValue, 2_000_000_000);
  assert.ok(!shownText(r).includes("47,998원"));
});

test("P2-M8: 미혼 30세 미만 독립생계 세대 분리 예외를 수증자 주택 수 도움말에 명시(지방세법 시행령 §28조의3②1호)", () => {
  assert.match(src("app.js"), /독립생계를 유지하면 별도 세대, §28조의3②1호/);
});
