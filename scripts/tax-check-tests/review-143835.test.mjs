// [분류 7] 재검토 20261220-143835-6f050906e4 지적 전수 회귀시험 — P1 1건(M1) + P2 6건(F1~F3, M2~M4)
import test from "node:test";
import assert from "node:assert/strict";
import { E, ev, st, val, src, shownText } from "./_load.mjs";

const alertsText = (r) => r.view.alerts.map((a) => `${a.tag} ${a.title} ${a.body}`).join(" | ");

test("R2-P1-M1: 가업상속공제 적용 예정 선택 시 상속세와 연부연납 모두 계산 범위 밖으로 차단한다(상증세법 §18조의2)", () => {
  // 리뷰 재현 사례: 상속재산 50억, 장례비 500만, 배우자 없음, 자녀 1명, 가업 20년 + 가업상속공제 적용 예정
  const withDed = ev("unlisted-stock", 1, {
    estateTotal: 5_000_000_000, debtsAndTaxes: 0, funeralExpense: 5_000_000, spouseAlive: false, childrenCount: 1,
    netFinancialAssets: 0, cohabitingApply: false, hasPriorGifts: false,
    installmentType: "가업(20년)", familyBizInstallmentQualified: "가업상속공제적용",
  });
  assert.equal(st(withDed, "inh.p2"), "out_of_scope");
  assert.equal(st(withDed, "inst"), "out_of_scope");
  assert.ok(!shownText(withDed).includes("1,733,875,000원"), "가업상속공제 미반영 세액이 노출되면 안 된다");
  assert.match(withDed.items["inh.p2"].reason, /가업상속공제/);

  // 공제 미적용 · 20년 요건만 미확인이면 상속세는 유지하고 연부연납만 차단
  const onlyInstUnsure = ev("unlisted-stock", 1, {
    estateTotal: 5_000_000_000, debtsAndTaxes: 0, funeralExpense: 5_000_000, spouseAlive: false, childrenCount: 1,
    netFinancialAssets: 0, cohabitingApply: false, hasPriorGifts: false,
    installmentType: "가업(20년)", familyBizInstallmentQualified: "요건미확인",
  });
  assert.equal(st(onlyInstUnsure, "inh.p2"), "ok");
  assert.equal(val(onlyInstUnsure, "inh.p2").finalTax, 1_733_875_000);
  assert.equal(st(onlyInstUnsure, "inst"), "out_of_scope");
});

test("R2-P2-F1: 공동소유 동거주택의 피상속인 지분가액·대응 채무만 입력하도록 라벨과 도움말에 명시(상증세법 §23조의2①)", () => {
  const valSpec = E.FIELD_SPECS["unlisted-stock"].find((s) => s.name === "cohabitingHouseValue");
  const debtSpec = E.FIELD_SPECS["unlisted-stock"].find((s) => s.name === "cohabitingHouseDebt");
  assert.match(valSpec.label, /공동소유 시 피상속인 지분가액만 입력/);
  assert.match(debtSpec.label, /공동소유 시 피상속인 부담분만 입력/);
  assert.match(src("app.js"), /공동소유 시 상속인 기존 보유지분 제외/);
});

test("R2-P2-F2: 업무전용자동차보험 일부 기간 가입을 전 기간 미가입과 분리해 계산 범위 밖으로 안내(법인령 §50조의2④·⑨)", () => {
  const partial = ev("corp-conversion", 0, {
    carAcqPrice: 40_000_000, carAnnualExpense: 12_000_000, carBizInsurance: "일부기간", carLogKept: true, carIncludesDepr: true,
  });
  assert.equal(st(partial, "corp"), "out_of_scope");
  assert.equal(st(partial, "saving"), "out_of_scope");
  assert.equal(st(partial, "payback"), "out_of_scope");
  assert.match(partial.items.corp.reason, /일부 기간만 가입/);
  assert.match(partial.items.corp.reason, /법인령 §50조의2⑨/);

  // 전 기간 미가입은 전액 불산입 유지
  const none = ev("corp-conversion", 0, {
    carAcqPrice: 40_000_000, carAnnualExpense: 12_000_000, carBizInsurance: "미가입", carLogKept: false, carIncludesDepr: true,
  });
  assert.equal(st(none, "corp"), "ok");
  assert.equal(val(none, "corp").carDisallowed, 12_000_000);
});

test("R2-P2-F3: 배우자 단독상속에서 추가 인적공제 입력 시 경보 제목과 프리셋 설명이 실제 적용액과 일치한다", () => {
  // 추가 인적공제 2억 적용 시: 기초 2억 + 추가 2억 = 4억, 경보 제목이 '기초공제 2억 원만 적용'으로 고정되지 않는다
  const withExtra = ev("unlisted-stock", 2, { hasOtherPersonalDed: true, otherPersonalDedAmount: 200_000_000 });
  assert.equal(val(withExtra, "inh.p2").finalTax, 48_500_000);
  const soleAlert = withExtra.view.alerts.find((a) => a.tag === "경보");
  assert.match(soleAlert.title, /기초 2억 \+ 추가 인적공제 = 4억 원 적용/);
  assert.ok(!soleAlert.title.includes("기초공제 2억 원만 적용"));

  // 추가 인적공제 없으면 기존 제목 유지 + 프리셋 2 요약은 38.05억으로 일치
  const plain = ev("unlisted-stock", 2);
  assert.match(plain.view.alerts.find((a) => a.tag === "경보").title, /기초공제 2억 원만 적용/);
  assert.match(E.TAB_MAP["unlisted-stock"].presets[2].summary, /38\.05억/);
});

test("R2-P2-M2: 사업개시 3년 미만·순자산 단독평가 법인은 과거 3년 순손익 없이도 평가액과 자기주식을 계산한다(상증령 §54④)", () => {
  // 리뷰 재현: under3YearsOrLiquidating=true, netIncome1/2/3 미입력 → 주당 40,000원 산출, 순손익 칸 비활성
  const r = ev("unlisted-stock", 0, {
    under3YearsOrLiquidating: true, netIncome1: undefined, netIncome2: undefined, netIncome3: undefined,
  });
  assert.equal(st(r, "val"), "ok");
  assert.equal(val(r, "val").finalPricePerShare, 40_000);
  assert.equal(val(r, "val").incomeValuePerShare, null);
  assert.equal(st(r, "opt2"), "ok");
  assert.ok(!/undefined|NaN|null/.test(shownText(r)));
  const active = E.activeFieldNames("unlisted-stock", { under3YearsOrLiquidating: true });
  assert.equal(active.includes("netIncome1"), false);
  assert.equal(active.includes("netIncome2"), false);
  assert.equal(active.includes("netIncome3"), false);
});

test("R2-P2-M3: 흑자 일반기업의 순자산 단독평가 시 결손·청산으로 단정하지 않고 배제 사유 해당 여부를 정확히 안내한다", () => {
  const r = ev("unlisted-stock", 0, {
    companySize: "일반", isMajorShareholder: true, under3YearsOrLiquidating: true, majorPremiumExempt: "해당없음", heldOverOneYear: true,
  });
  assert.equal(val(r, "val").finalPricePerShare, 48_000);
  const warn = r.view.alerts.find((a) => a.tag === "할증확인");
  assert.ok(warn);
  assert.ok(!/직전 3년 순손익이 모두 음수이거나/.test(warn.body));
  assert.match(warn.body, /단순 잔여 존속기한 3년 이내는 별도 배제 사유가 없으면 할증 대상/);
});

test("R2-P2-M4: 운행기록부 작성 차량의 손금불산입 경보에 미작성 한도(1,500만/500만) 문구가 섞이지 않는다", () => {
  const withLog = ev("corp-conversion", 0, {
    carAcqPrice: 100_000_000, greenPlateAttached: true, carAnnualExpense: 24_000_000,
    carBizInsurance: "전기간", carLogKept: true, carBizUseRatio: 0.75, carIncludesDepr: true,
  });
  assert.equal(val(withLog, "corp").carNonBizDisallowed, 6_000_000);
  const logAlert = withLog.view.alerts.find((a) => a.tag === "차량주의");
  assert.match(logAlert.body, /운행기록부 업무사용비율\(75\.0%\) 기준 사적 사용분 불산입 6,000,000원/);
  assert.ok(!logAlert.body.includes("1,500만"), "운행기록부 작성 차량 경보에 미작성 한도가 나오면 안 된다");

  const noLog = ev("corp-conversion", 0, {
    carAcqPrice: 100_000_000, greenPlateAttached: true, carAnnualExpense: 24_000_000,
    carBizInsurance: "전기간", carLogKept: false, carIncludesDepr: true,
  });
  assert.equal(val(noLog, "corp").carNonBizDisallowed, 9_000_000);
  const noLogAlert = noLog.view.alerts.find((a) => a.tag === "차량주의");
  assert.match(noLogAlert.body, /운행기록부 미작성 한도\(1,500만 원\) 초과/);
});
