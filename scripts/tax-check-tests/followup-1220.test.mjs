import test from "node:test";
import assert from "node:assert/strict";
import { E, ev, st, val, shownText } from "./_load.mjs";

const gift = (patch) => ev("burdened-gift", 1, patch);
const freeWarning = (r) => r.view.alerts.find(a => a.title.includes("무상취득세 12%"));

test("채무가 시가 전액이고 대가를 입증한 경우 무상 중과는 단순증여에만 표시", () => {
  const r = gift({ debt: 1_200_000_000 });
  assert.equal(val(r, "acq.burdened").freePart, 0);
  assert.match(freeWarning(r).title, /② 단순증여 전액/);
  assert.doesNotMatch(freeWarning(r).title, /①/);
  assert.match(shownText(r), /① 전액 유상/);
  assert.match(E.formatSummaryText(r), /② 단순증여 전액/);
});

test("대가 미입증·일부 입증·순증여분 1원의 경보가 실제 계산 범위를 따른다", () => {
  const no = gift({ debt: 1_200_000_000, acqPayProven: "아니오" });
  assert.equal(val(no, "acq.burdened").paidPart, 0);
  assert.match(freeWarning(no).title, /① 부담부증여 전액/);
  const part = gift({ acqPayProven: "일부" });
  assert.equal(st(part, "acq.burdened"), "out_of_scope");
  assert.doesNotMatch(freeWarning(part).title, /①/);
  assert.match(freeWarning(gift({ debt: 1_199_999_999 })).title, /① 순증여분/);
});

test("배우자 주택 수 불일치 시 취득세·합계·비교는 보류하고 독립 세목은 유지", () => {
  const p = { relationship: "배우자", donorHomes: 2, doneePriorHomes: 0 };
  const r = gift(p);
  for (const id of ["acq.burdened", "acq.simple", "acq.sale", "total.burdened", "total.simple", "total.sale", "cmp.saving", "best"]) {
    assert.equal(st(r, id), "out_of_scope", id);
  }
  assert.equal(st(r, "gift.simple"), "ok");
  assert.equal(r.view.badge.text, "계산하지 않음");
  assert.match(E.formatSummaryText(r), /세목별 주택 수/);
  assert.equal(st(gift({ ...p, doneePriorHomes: 1 }), "g.acq"), "ok");
  assert.equal(st(gift({ ...p, doneePriorHomes: undefined }), "g.acq"), "need_input");
  assert.equal(st(gift({ ...p, donorHomes: 0 }), "g.acq"), "need_input");
  assert.equal(st(gift({ ...p, donorHomes: 1, regulatedAtAcquisition: false }), "best"), "ok");
  assert.equal(st(gift({ ...p, relationship: "성년직계비속" }), "g.acq"), "ok");
});

test("취득세 감면 추징 안내는 실제 감면을 적용한 경우에 한해 표시", () => {
  const corp = (i, patch) => ev("corp-conversion", i, patch);
  for (const r of [corp(2), corp(0, { acqReliefQualified: "미충족" }), corp(0, { businessType: "부동산임대업" })]) {
    assert.equal(val(r, "init").reliefApplied, false);
    assert.doesNotMatch(shownText(r), /감면 취득세가 추징|감면 부동산.*추징|이월 양도세 및/);
    assert.match(shownText(r), /유보금/);
  }
  assert.match(shownText(corp(0)), /감면 부동산.*추징/);
});

test("기한 미준수 시 ③은 기한 내 등기·신고를 가정한 값으로 화면과 복사본에 명시", () => {
  for (const i of [0, 2]) {
    const r = ev("unlisted-stock", i, { spouseDividedInTime: false });
    assert.equal(val(r, "inh.p2").spouseDed, 500_000_000);
    assert.ok(r.view.tables.some(t => t.headers.some(h => /안③.*기한.*가정/.test(h.label))));
    assert.match(E.formatSummaryText(r), /법정상속분 최대안.*기한.*가정/);
    if (i === 0) assert.ok(r.view.kpis.some(k => /기한.*가정/.test(k.sub)));
    assert.doesNotMatch(shownText(ev("unlisted-stock", i)), /기한 내 등기·신고 가정/);
  }
});
