// [분류 2] 검토 반례 시험 — design-review-codex-20261220.md 의 재현 입력.
// 각 시험은 "틀린 세액이 금액으로 나오지 않는다(차단 또는 올바른 값)"를 화면 글과 요약 글 양쪽에서 확인한다.
import test from "node:test";
import assert from "node:assert/strict";
import { E, ev, evRaw, st, val, shownText, amountsIn, won } from "./_load.mjs";

const notShown = (r, ...nums) => {
  const text = shownText(r);
  for (const n of nums) assert.ok(!text.includes(won(n)), `${won(n)} 이 화면·요약에 나오면 안 된다`);
};
const blockedOrInput = (r, ...ids) => {
  for (const id of ids) assert.ok(["out_of_scope", "need_input", "na"].includes(st(r, id)), `${id} 는 계산되면 안 된다 (${st(r, id)})`);
};

/* ---------- P1-1 표 7행 + 상속세 과세최저한 ---------- */

test("P1-1 ①행: 증여세 과세표준 40만 원 — 38,800원이 아니라 0원", () => {
  const r = ev("burdened-gift", 0, { debt: 1_449_600_000 });
  assert.equal(val(r, "gift.burdened").finalTax, 0);
  notShown(r, 38_800);
});

test("P1-1 ②·③행: 이월과세 비교는 보유기간을 어떻게 넣어도 계산하지 않는다", () => {
  for (const patch of [{}, { holdingYears: 2, residenceYears: 2 }, { holdingYears: 11, residenceYears: 11 }]) {
    const r = ev("burdened-gift", 0, patch);
    assert.equal(st(r, "carryover"), "out_of_scope");
    notShown(r, 213_072_200, 208_560_000, 155_092_666, 74_833_000, 170_727_333);
    assert.match(E.formatSummaryText(r), /이월과세 비교: 계산 범위 밖 — 상담 필요/);
  }
  // 옛 화면의 이월과세 칸(예상 매도가·수증자 보유기간)을 넣어도 읽지 않는다
  const legacy = ev("burdened-gift", 0, { futureSalePrice: 1_800_000_000, doneeHoldingYears: 11, donorDeceasedAtSale: false });
  assert.equal(st(legacy, "carryover"), "out_of_scope");
  assert.deepEqual(val(legacy, "total.burdened"), val(ev("burdened-gift", 0), "total.burdened"));
});

test("P1-1 ④행: 조정지역 주택의 공시가격 빈칸은 0으로 바꾸지 않고 입력 필요", () => {
  const r = ev("burdened-gift", 0, { donorHomes: 2, heavyTaxExempt: false, assessedValue: undefined });
  blockedOrInput(r, "acq.burdened", "acq.simple", "acq.sale", "total.burdened", "total.simple", "total.sale", "best");
  assert.equal(st(r, "acq.simple"), "need_input");
  assert.match(r.items["acq.simple"].reason, /시가표준액/);
  notShown(r, 54_500_000);
  // 공시가격 0을 직접 넣어도 조정지역 주택이면 다시 묻는다
  assert.equal(st(ev("burdened-gift", 0, { donorHomes: 2, heavyTaxExempt: false, assessedValue: 0 }), "acq.simple"), "need_input");
});

test("P1-1 ⑤·⑥행: 사전증여 과세표준·세액을 직접 넣는 칸이 없고, 옛 합계 칸은 읽지 않는다", () => {
  // ⑤ 사전증여 없음 + 옛 '배우자 과표 4.5억' 칸 → 197,880,000 (277,697,143 아님)
  const none = ev("unlisted-stock", 0, { hasPriorGifts: false, priorGifts: undefined, priorGiftSpouseBase: 450_000_000, priorGiftTotalBase: 0, priorGiftPaidTax: 0, priorGiftHeirs10yr: 0 });
  assert.equal(val(none, "inh.p2").finalTax, 197_880_000);
  notShown(none, 277_697_143);
  // ⑥ 자녀 1명·1회 5억 + 옛 '전체 과표 1억·세액 1,000만' 칸 → 엔진 계산값 302,640,000 (370,540,000 아님)
  const one = ev("unlisted-stock", 0, { priorGiftTotalBase: 100_000_000, priorGiftPaidTax: 10_000_000 });
  assert.equal(val(one, "inh.p2").finalTax, 302_640_000);
  notShown(one, 370_540_000);
  assert.ok(!E.FIELD_SPECS["unlisted-stock"].some((s) => /priorGift(TotalBase|PaidTax|SpouseBase|Heirs10yr|NonHeir5yr)/.test(s.name)));
});

test("P1-1 ⑦행: 거래주식 0주면 자기주식 3안은 해당 없음 — 과거 배우자 증여에 세금이 생기지 않는다", () => {
  const r = ev("unlisted-stock", 0, { tradeShares: 0, spousePriorGift10yr: 700_000_000, spousePriorGift: true });
  for (const id of ["trade", "opt1", "opt2", "opt3", "opt3risk", "cmp12"]) assert.equal(st(r, id), "na", id);
  notShown(r, 9_700_000);
  assert.equal(st(r, "val"), "ok");
  assert.equal(st(r, "inh.p2"), "ok");
});

test("P1-1 추가: 상속세 과세표준 40만 원 — 38,800원이 아니라 0원", () => {
  const r = evRaw("unlisted-stock", {
    timing: "기준일", estateTotal: 1_200_400_000, debtsAndTaxes: 195_000_000, funeralExpense: 5_000_000, bequestToNonHeir: 0, spouseAlive: true,
    childrenCount: 1, hasPredeceasedChild: false, hasOtherPersonalDed: false, spouseActualShare: 500_000_000, spouseDividedInTime: true,
    netFinancialAssets: 0, cohabitingApply: false, hasPriorGifts: false, priorGiftSpecial: false, installmentType: "일반(10년)",
  });
  assert.equal(val(r, "inh.p2").finalTax, 0);
  notShown(r, 38_800);
});

/* ---------- P1-2 의존 경로 ---------- */

test("P1-2: 01 증여세가 막히면 합계·실효율·절세액·최저안·현금 소요가 함께 막힌다", () => {
  const r = ev("burdened-gift", 0, { hasPriorGift: true });
  for (const id of ["gift.burdened", "gift.simple", "total.burdened", "total.simple", "cmp.saving", "best"]) assert.equal(st(r, id), "out_of_scope", id);
  for (const id of ["xfer.burdened", "xfer.sale", "acq.burdened", "acq.simple", "acq.sale", "total.sale"]) assert.equal(st(r, id), "ok", id);
  const ok = ev("burdened-gift", 0);
  notShown(r, val(ok, "total.burdened").total, val(ok, "total.simple").total, val(ok, "gift.simple").finalTax, val(ok, "gift.burdened").finalTax, val(ok, "cmp.saving"));
  assert.ok(!/절세됩니다|유리합니다/.test(shownText(r)), "비교·추천 문장이 없어야 한다");
  assert.match(E.formatSummaryText(r), /최저 세부담 판정: 계산 범위 밖 — 상담 필요/);
  assert.equal(r.status, "partial");
});

test("P1-2: 01 취득세(일부 증명)가 막히면 부담부증여 합계와 비교가 막히고 다른 안은 남는다", () => {
  const r = ev("burdened-gift", 1, { acqPayProven: "일부" });
  for (const id of ["acq.burdened", "total.burdened", "cmp.saving", "best"]) assert.equal(st(r, id), "out_of_scope", id);
  for (const id of ["xfer.burdened", "gift.burdened", "acq.simple", "total.simple", "total.sale"]) assert.equal(st(r, id), "ok", id);
  // 148,800,000원은 단순증여 취득세(12억 × 12.4%)로 정당하게 남는다. 부담부증여 쪽 취득세·합계만 없어야 한다.
  notShown(r, 112_400_000, val(ev("burdened-gift", 1), "total.burdened").total);
  assert.match(E.formatSummaryText(r), /수증자 취득세: 계산 범위 밖 — 상담 필요/);
});

test("P1-2: 01 양도세 조건이 비면 부담부·일반양도 합계와 최저안이 입력 필요", () => {
  const r = ev("burdened-gift", 1, { donorHomes: undefined });
  for (const id of ["xfer.burdened", "xfer.sale", "total.burdened", "total.sale", "best"]) assert.equal(st(r, id), "need_input", id);
  // 요약 글에 남는 금액은 주택 수와 무관한 증여세(160,050,000원)뿐이다
  assert.deepEqual(amountsIn(E.formatSummaryText(r)), [won(val(r, "gift.burdened").finalTax)]);
  const ok = ev("burdened-gift", 1);
  notShown(r, val(ok, "total.burdened").total, val(ok, "total.simple").total, val(ok, "total.sale").total, val(ok, "xfer.sale").totalTax);
});

test("P1-2: 채무 인수를 증명하지 못하면 부담부증여 안은 해당 없음, 나머지 두 안으로만 비교", () => {
  const r = ev("burdened-gift", 0, { debtAssumptionProven: false });
  for (const id of ["xfer.burdened", "gift.burdened", "acq.burdened", "total.burdened", "cmp.saving"]) assert.equal(st(r, id), "na", id);
  assert.equal(st(r, "best"), "ok");
  assert.equal(val(r, "best").id, "sale");
});

test("P1-2: 02 차량 2대 이상이면 법인 세부담·순절감·손익분기·누적표·추천이 막힌다", () => {
  const r = ev("corp-conversion", 0, { carCount: "2대 이상" });
  for (const id of ["corp", "saving", "payback"]) assert.equal(st(r, id), "out_of_scope", id);
  assert.equal(st(r, "ind"), "ok");
  assert.equal(st(r, "init"), "ok");
  notShown(r, 53_575_328, 68_038_927, 296_754_635);
  assert.ok(!/법인전환 유리|개인사업자 유지 유리|유리합니다/.test(shownText(r)));
});

test("P1-2: 02 초기비용이 막히면 손익분기·누적표·추천이 막히고 연간 비교는 남는다", () => {
  const r = ev("corp-conversion", 1);
  for (const id of ["init", "payback"]) assert.equal(st(r, id), "out_of_scope", id);
  for (const id of ["ind", "corp", "saving"]) assert.equal(st(r, id), "ok", id);
  assert.ok(!/법인전환 유리|개인사업자 유지 유리|회수 완료|미달성/.test(shownText(r)));
});

test("P1-2: 03 평가가 막히면 거래가액·자기주식 3안이 막히고 상속세는 남는다", () => {
  const r = ev("unlisted-stock", 0, { netAssetValue: undefined });
  for (const id of ["val", "trade", "opt1", "opt2", "opt3", "opt3risk", "cmp12"]) assert.equal(st(r, id), "need_input", id);
  assert.equal(val(r, "inh.p2").finalTax, 302_640_000);
});

test("P1-2: 03 배우자 10년 내 증여가 있으면 배우자 증여안과 추징 추정액이 막힌다", () => {
  const r = ev("unlisted-stock", 1, { spousePriorGift: true });
  for (const id of ["opt3", "opt3risk"]) assert.equal(st(r, id), "out_of_scope", id);
  for (const id of ["opt1", "opt2", "cmp12"]) assert.equal(st(r, id), "ok", id);
  notShown(r, 14_872_040, 272_413_104);
});

test("P1-2: 03 상속세가 막히면 3안·2차 합산·연부연납(원금·이자·판정)이 함께 막힌다", () => {
  const r = ev("unlisted-stock", 0, { priorGiftSpecial: true });
  for (const id of ["inh.common", "inh.p1", "inh.p2", "inh.p3", "inst"]) assert.equal(st(r, id), "out_of_scope", id);
  assert.equal(st(r, "val"), "ok");
  assert.equal(st(r, "opt1"), "ok");
  notShown(r, 574_240_000, 302_640_000, 141_065_714, 46_909_200, 448_140_000, 423_751_429);
  assert.ok(!/연부연납 가능|신청 불가|기간 단축 필요/.test(shownText(r)));
});

test("P1-2·P1-7: 2026년 중 지난 날짜 거래를 고르면 탭 전체에 금액이 없다(2027이후는 2027 확정 세법 계산)", () => {
  for (const tab of ["burdened-gift", "corp-conversion", "unlisted-stock"]) {
    for (const timing of ["2026지난날짜"]) {
      const r = ev(tab, 0, { timing });
      assert.equal(r.status, "blocked", `${tab} ${timing}`);
      assert.ok(Object.values(r.items).every((it) => it.status === "out_of_scope"), `${tab} ${timing}`);
      assert.equal(amountsIn(shownText(r)).length, 0, `${tab} ${timing}: 금액이 나오면 안 된다`);
    }
    const r2027 = ev(tab, 0, { timing: "2027이후" });
    assert.notEqual(r2027.status, "blocked", `${tab} 2027이후`);
    assert.equal(ev(tab, 0, { timing: undefined }).status, "blocked");
    assert.ok(Object.values(ev(tab, 0, { timing: undefined }).items).every((it) => it.status === "need_input"));
  }
});

/* ---------- P1-3 결과 일부가 없을 때 화면·요약 ---------- */

test("P1-3: 증여세·손익분기·상속세가 없는 결과에서도 요약 글이 만들어지고 금액 대신 상태 문구가 들어간다", () => {
  const cases = [
    [ev("burdened-gift", 0, { hasPriorGift: true }), /1\) 부담부증여 총 세부담: 계산 범위 밖 — 상담 필요/],
    [ev("corp-conversion", 1), /손익분기: 계산 범위 밖 — 상담 필요/],
    [ev("unlisted-stock", 0, { priorGiftSpecial: true }), /3\) 상속세 배우자 분할 3안: 최소공제 5억안 계산 범위 밖 — 상담 필요/],
  ];
  for (const [r, re] of cases) {
    let text;
    assert.doesNotThrow(() => { text = E.formatSummaryText(r); });
    assert.match(text, re);
    assert.match(text, /계산하지 않은 항목/);
    assert.ok(!/undefined|NaN|null/.test(shownText(r)));
  }
  // 손익분기가 없으면 '개인사업자 유지 유리' 분기로 들어가지 않는다
  assert.equal(ev("corp-conversion", 1).view.badge.text, "일부 항목만 계산");
});

/* ---------- P1-6 동거주택 반례 2종 ---------- */

test("P1-6 반례 1: 배우자 20억 + 유증 8억 + 동거주택 10억 > 상속재산 35억 — 실제안은 계산하지 않는다", () => {
  const r = ev("unlisted-stock", 0, { spouseActualShare: 2_000_000_000, bequestToNonHeir: 800_000_000 });
  assert.equal(st(r, "inh.p2"), "out_of_scope");
  assert.match(r.items["inh.p2"].reason, /동거주택/);
  assert.equal(st(r, "inst"), "out_of_scope");
  notShown(r, 502_182_857);
  assert.match(E.formatSummaryText(r), /입력한 실제 분할안 계산 범위 밖 — 상담 필요/);
  // 법정최대안(배우자 12.88억(장례비 미차감) + 유증 8억 + 주택 10억 ≤ 35억)은 성립하고 268,551,428원은 그 안의 값으로만 나온다
  assert.equal(st(r, "inh.p3"), "ok");
  assert.equal(val(r, "inh.p3").finalTax, 268_551_428);
  assert.equal(st(r, "inh.p1"), "ok");
});

test("P1-6 반례 2: 동거주택 20억이면 법정최대안(배우자 16.31억)과 함께 배분할 수 없다", () => {
  const r = ev("unlisted-stock", 0, { cohabitingHouseValue: 2_000_000_000 });
  assert.equal(st(r, "inh.p3"), "out_of_scope");
  assert.equal(st(r, "inh.p2"), "ok"); // 실제안 12억 + 20억 ≤ 35억
  notShown(r, 140_442_143);
});

test("P1-6 추가: 배우자 분할액만 33억으로 올리면 실제안이 막힌다(동거주택 6억 공제가 남지 않는다)", () => {
  const r = ev("unlisted-stock", 0, { spouseActualShare: 3_300_000_000 });
  assert.equal(st(r, "inh.p2"), "out_of_scope");
  notShown(r, 140_442_143 + 1); // 실제안 자리에 법정최대안과 같은 금액이 나오지 않는다
  assert.ok(!E.formatSummaryText(r).includes("입력한 실제 분할안 140,442,143원"));
});

test("P1-6: 직계비속이 주택을 받지 않거나 자녀가 없으면 동거주택 공제를 계산하지 않는다", () => {
  assert.equal(st(ev("unlisted-stock", 0, { cohabitingHeirConfirmed: false }), "inh.p2"), "need_input");
  // 자녀 0명이면 동거주택 칸이 비활성 — 남아 있던 값은 읽지 않는다
  const noChild = ev("unlisted-stock", 0, { childrenCount: 0, ascendantsCount: 0, hasPriorGifts: false, priorGifts: undefined });
  assert.equal(val(noChild, "inh.common").cohabitingDeduction, 0);
});

test("P1-6: 안①은 배우자가 받지 않거나 5억 미만인 경우 — 2차 상속 참고액을 내지 않는다", () => {
  const r = ev("unlisted-stock", 0);
  assert.equal(val(r, "inh.p1").spouseShare, 0);
  assert.equal(val(r, "inh.p1").combined12, null);
  assert.equal(val(r, "inh.p2").combined12, 448_140_000);
});

/* ---------- M1·M2 입력 상태와 모순 ---------- */

test("M1: 빈 입력은 0이나 기본값으로 바뀌지 않는다 — 전부 입력 필요, 금액 없음", () => {
  for (const tab of ["burdened-gift", "corp-conversion", "unlisted-stock"]) {
    const r = evRaw(tab, {});
    assert.equal(r.status, "blocked");
    assert.ok(Object.values(r.items).every((it) => it.status === "need_input"), tab);
    assert.equal(amountsIn(shownText(r)).length, 0);
  }
  // 세액을 좌우하는 선택 하나만 비워도 그 항목은 입력 필요
  assert.equal(st(ev("burdened-gift", 0, { hasPriorGift: undefined }), "gift.simple"), "need_input");
  assert.equal(st(ev("burdened-gift", 0, { debtAssumptionProven: undefined }), "total.burdened"), "need_input");
  assert.equal(st(ev("corp-conversion", 0, { carLogKept: undefined }), "corp"), "need_input");
  assert.equal(st(ev("unlisted-stock", 0, { spouseDividedInTime: undefined }), "inh.p2"), "need_input");
  // 명시적 0은 입력으로 받는다
  assert.equal(st(ev("burdened-gift", 2, { expenses: 0 }), "xfer.sale"), "ok");
  // 알 수 없는 선택값·옛 불리언은 기본값으로 바꾸지 않는다
  assert.equal(st(ev("burdened-gift", 0, { relationship: "사촌" }), "gift.simple"), "need_input");
  assert.equal(st(ev("unlisted-stock", 0, { companySize: true }), "val"), "need_input");
});

test("M2 모순: 수치 관계가 어긋나면 계산 전에 입력 필요", () => {
  assert.equal(st(ev("burdened-gift", 0, { residenceYears: 11 }), "xfer.sale"), "need_input"); // 거주 > 보유
  assert.equal(st(ev("burdened-gift", 0, { donorHomes: 0 }), "xfer.sale"), "need_input"); // 주택인데 주택 수 0
  assert.equal(st(ev("burdened-gift", 0, { debt: 1_600_000_000 }), "total.simple"), "need_input"); // 채무 > 시가
  assert.equal(st(ev("corp-conversion", 0, { propertyMarketValue: 0 }), "init"), "need_input"); // 부동산 이전인데 시가 0
  assert.equal(st(ev("corp-conversion", 0, { propertyMarketValue: undefined }), "init"), "need_input");
  assert.equal(st(ev("unlisted-stock", 0, { tradeShares: 60_000 }), "trade"), "need_input"); // 거래 > 보유
  assert.equal(st(ev("unlisted-stock", 0, { heldShares: 200_000 }), "val"), "need_input"); // 보유 > 발행
  // 부동산 비율(장부가액 기준 자산총액)과 주식 비율(상증세법 평가액 총자산)은 분모가 달라 각각 비교한다(law-audit-1226-b: tax-check-4#N1)
  assert.equal(st(ev("unlisted-stock", 0, { realEstateValue: 9_000_000_000 }), "val"), "need_input"); // 부동산 등 가액 > 부동산 비율용 자산총액
  assert.equal(st(ev("unlisted-stock", 0, { otherStockValue: 9_000_000_000 }), "val"), "need_input"); // 타법인 주식 > 총자산(상증 평가액)
  assert.equal(st(ev("unlisted-stock", 0, { cohabitingHouseValue: 0 }), "inh.p2"), "need_input"); // 공제 체크인데 주택가액 0
  // 같은 사람을 두 행으로 나눌 수 없게: 배우자 행 2개, 자녀 수보다 많은 자녀 행
  const two = [{ relation: "배우자", amount: 700_000_000 }, { relation: "배우자", amount: 100_000_000 }];
  assert.equal(st(ev("unlisted-stock", 0, { priorGifts: two }), "inh.p2"), "need_input");
  const kids = [1, 2, 3].map(() => ({ relation: "성년자녀", amount: 100_000_000 }));
  assert.equal(st(ev("unlisted-stock", 0, { priorGifts: kids }), "inh.p2"), "need_input");
  assert.equal(st(ev("unlisted-stock", 0, { priorGifts: [...kids, ...kids] }), "inh.p2"), "out_of_scope"); // 4명 이상
  assert.equal(st(ev("unlisted-stock", 0, { priorGifts: [{ relation: "성년자녀", amount: null }] }), "inh.p2"), "need_input");
});

test("M2 과잉 차단 완화: 화면에서 숨겨진 칸의 옛 값은 계산에 쓰지 않는다", () => {
  // 상가인데 주택 칸 값이 남아 있어도 결과가 같다
  const clean = ev("burdened-gift", 2);
  const stale = ev("burdened-gift", 2, { donorHomes: 0, residenceYears: 50, regulatedArea: true, assessedValue: 0, heavyTaxExempt: true, over85Sqm: true });
  assert.deepEqual(val(stale, "total.burdened"), val(clean, "total.burdened"));
  assert.equal(E.activeFieldNames("burdened-gift", E.clonePresetValues("burdened-gift", 2)).includes("donorHomes"), false);
  // 채무가 없으면 증명 칸은 묻지 않고, 단순증여·일반양도는 계산된다
  const noDebt = ev("burdened-gift", 0, { debt: 0, debtAssumptionProven: undefined, acqPayProven: undefined });
  assert.equal(st(noDebt, "total.burdened"), "na");
  assert.equal(st(noDebt, "total.simple"), "ok");
  assert.equal(st(noDebt, "best"), "ok");
  // 배우자가 없으면 남아 있는 분할액은 읽지 않는다
  const a = ev("unlisted-stock", 1, { spouseAlive: false });
  const b = ev("unlisted-stock", 1, { spouseAlive: false, spouseActualShare: undefined, spouseDividedInTime: undefined });
  assert.deepEqual(val(a, "inh.p2"), val(b, "inh.p2"));
  // 이전 부동산이 없으면 과밀억제권역이어도 초기비용이 계산된다
  assert.equal(st(ev("corp-conversion", 2), "payback"), "ok");
  // 상속세가 막혀도 평가·자기주식은 독립적으로 남는다
  const blocked = ev("unlisted-stock", 0, { hasPredeceasedChild: true });
  assert.equal(st(blocked, "inh.p2"), "out_of_scope");
  assert.equal(st(blocked, "val"), "ok");
  assert.equal(st(blocked, "opt2"), "ok");
});

/* ---------- M3·M4·M5 ---------- */

test("M3: 과밀억제권역 + 부동산 이전은 업종·중과 제외 선택과 무관하게 초기비용·손익분기를 내지 않는다", () => {
  for (const patch of [{}, { businessType: "일반", passiveIncomeRatio: 0 }, { businessType: "일반", passiveIncomeRatio: 0, metroExemptBusiness: true }, { metroExemptBusiness: true }]) {
    const r = ev("corp-conversion", 1, patch);
    assert.equal(st(r, "init"), "out_of_scope");
    assert.equal(st(r, "payback"), "out_of_scope");
    notShown(r, 141_000_000, 69_000_000, 168_200_000, 68_215_630);
    assert.ok(!/3\.56년|3\.59년|1\.95년/.test(shownText(r)));
  }
  assert.equal(st(ev("corp-conversion", 0, { propertyType: "주택" }), "init"), "out_of_scope");
  assert.equal(st(ev("corp-conversion", 0, { propertyType: "여러건" }), "init"), "out_of_scope");
});

test("M4: 프리셋은 깊은 복사 — 행을 고친 뒤 같은 프리셋을 다시 고르면 처음 수치가 돌아온다", () => {
  const first = E.clonePresetValues("unlisted-stock", 0);
  first.priorGifts[0].amount = 1;
  first.priorGifts.push({ relation: "배우자", amount: 700_000_000 });
  first.estateTotal = 1;
  const again = E.clonePresetValues("unlisted-stock", 0);
  assert.deepEqual(again.priorGifts, [{ relation: "성년자녀", amount: 500_000_000 }]);
  assert.equal(val(ev("unlisted-stock", 0), "inh.p2").finalTax, 302_640_000);
  // 계산 결과에 담긴 입력을 고쳐도 프리셋 원본은 그대로
  const r = ev("unlisted-stock", 0);
  r.input.priorGifts[0].amount = 2;
  assert.equal(E.TAB_MAP["unlisted-stock"].presets[0].values.priorGifts[0].amount, 500_000_000);
});

test("M5: 구조 버전이 다른 입력(옛 화면)은 계산하지 않고 새로고침을 안내한다", () => {
  const old = { assetType: "주택", marketPrice: 1_500_000_000, debt: 500_000_000, priorGiftAmount: 0, holdingYears: 10 };
  for (const input of [old, { ...old, schemaVersion: "20261218" }, undefined, null]) {
    const r = E.evaluateTab("burdened-gift", input);
    assert.equal(r.valid, false);
    assert.equal(r.status, "version_mismatch");
    assert.match(r.errors.join(" "), /새로고침/);
    assert.equal(r.items, undefined);
    assert.equal(E.formatSummaryText(r), "");
  }
});
