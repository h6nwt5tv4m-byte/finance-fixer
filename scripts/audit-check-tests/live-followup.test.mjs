// node --test scripts/audit-check-tests/live-followup.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evaluateTrack, formatSummaryText } from "../../audit-check/engine.js";

function check(track, input) {
  const r = evaluateTrack(track, input);
  const copy = formatSummaryText(r);
  assert.notEqual(r.verdict, "invalid");
  for (const text of [r.headline, r.summary, ...r.checklist]) assert.ok(copy.includes(text));
  return { ...r, copy, item: (id) => r.items.find((i) => i.id === id) };
}

const subsidy = {
  recipientType: "private", nationalProjectAmount: 1, nationalOrgTotal: 1,
  localProjectAmount: 2, localOrgTotal: 2, nationalVerificationCoverage: "done",
};
test("검증 완료 사업은 기존 보고서를 제출하고, 별도 회계감사 의무는 유지한다", () => {
  for (const amount of [0, 2, 2.99, 3]) {
    const r = check("subsidy", { ...subsidy, localProjectAmount: amount, localOrgTotal: amount, nationalOrgTotal: 10 });
    assert.equal(r.item("verify_loc").status, amount < 3 ? "not_applicable" : "excluded");
    assert.doesNotMatch(r.copy, /조기 선정/);
    assert.match(r.checklist.join(" "), /이미 받은.*검증보고서.*제출/);
    assert.equal(r.item("specific_audit").status, "confirmed");
    assert.match(r.checklist.join(" "), /감사인을 선임/);
  }
});
test("국고 사업별 금액을 모르면 별도 의뢰를 확정하지 않는다", () => {
  for (const coverage of ["done", "planned"]) {
    const r = check("subsidy", { ...subsidy, nationalProjectAmount: "", localProjectAmount: 3, localOrgTotal: 3, nationalVerificationCoverage: coverage });
    assert.equal(r.item("verify_loc").status, "undetermined");
    assert.doesNotMatch(r.copy, /조기 선정/);
    assert.match(r.checklist.join(" "), /국고 사업별 금액/);
  }
  const r = check("subsidy", { ...subsidy, nationalProjectAmount: 0.99, localProjectAmount: 3, localOrgTotal: 3 });
  assert.equal(r.item("verify_loc").status, "confirmed");
  assert.match(r.checklist.join(" "), /검증보고서를 받으세요/);
});
test("지방 별도 검증이 제외되면 입력 기록만 보존하고 추가 의무 확인을 요구하지 않는다", () => {
  const r = check("subsidy", { ...subsidy, localProjectAmount: "", localOrgTotal: 4 });
  assert.deepEqual(r.missingFields, ["단위 사업별 지방보조금 총액"]);
  assert.equal(r.item("verify_loc").status, "excluded");
  assert.doesNotMatch(r.copy, /미입력 칸[:(]|추가 의무 여부/);
});
test("업종 특례는 직전 네 금액을 다시 요구하지 않으며 당기 수치가 필요한 경우는 남긴다", () => {
  for (const entityType of ["religious", "school_k12"]) {
    const r = check("nonprofit", { entityType, currAssets: 5, stock5pctStatus: "unknown" });
    assert.equal(r.missingFields.length, 1);
    assert.match(r.missingFields[0], /제38조제20항/);
    assert.deepEqual(r.item("ext_audit").requiredInputs, r.missingFields);
  }
  for (const unspecifiedDonors of [true, false]) {
    const r = check("nonprofit", { entityType: "religious", stock5pctStatus: "unknown", unspecifiedDonors, prevAssetsBook: 100, prevAssetsEval: 100, prevRevenue: 0, prevContribution: 0 });
    assert.equal(r.item("tax_check").status, unspecifiedDonors ? "excluded" : "undetermined");
    assert.equal(/미입력 칸[^\n]*당기 말 총자산/.test(r.copy), !unspecifiedDonors);
    if (unspecifiedDonors) assert.doesNotMatch(r.copy, /비워 둔 당기 칸/);
  }
});
test("외부감사 제외 회사에 규모 조합으로 대상이라고 안내하지 않는다", () => {
  for (const companyType of ["llc", "stock"]) {
    const r = check("oegam", { companyType, exemptReason: "other_exempt", assets: 130, revenue: 150, employees: 120 });
    assert.equal(r.item("ext_audit").status, "excluded");
    assert.doesNotMatch(r.checklist.join(" "), /조합으로 대상/);
  }
});
test("생략 검토 단지와 비의무관리 단지에 확정형 선정 지시를 하지 않는다", () => {
  for (const recommendRequestOneTenth of [true, false]) {
    for (const households of [80, 300]) {
      const r = check("apt", { households, waiverConsent: households === 300, recommendRequestOneTenth });
      assert.equal(r.item("audit").status, households === 300 ? "conditional" : "not_applicable");
      assert.doesNotMatch(r.checklist.join(" "), /선정하세요|일정을 확정/);
      assert.doesNotMatch(r.deadlines.join(" "), /수감 기한/);
      if (households === 80) assert.doesNotMatch(r.copy, /입주자대표회의가 선정|추천받은 자 중에서 선정해야/);
      else assert.match(r.item("recommend").detail, /감사를 받게 되면/);
    }
  }
  assert.match(check("apt", { households: 300 }).deadlines.join(" "), /9개월/);
});
test("감사보고서 첨부를 판정하는 중에도 결산서 제출 의무는 별도로 표시한다", () => {
  for (const input of [{ orgType: "invested", assets: 500 }, { orgType: "contributed", assetsBook: 1 }]) {
    const r = check("local_entity", input);
    assert.equal(r.item("settle").status, "confirmed");
    assert.match(r.summary, /결산을 마치고 지체 없이 지자체장에게 결산서/);
  }
});
test("조건부 기한과 확정된 부수 의무를 구분한다", () => {
  const conditional = check("jiphap", { units: 95, managementFee: 3, repairReserve: 0 });
  assert.doesNotMatch(conditional.deadlines.join(" "), /9개월/);
  assert.match(conditional.notes.join(" "), /대상이 되는 경우[^\n]*9개월/);
  const welfare = check("nonprofit", { entityType: "welfare", currAssets: 5 });
  assert.match(welfare.summary, /결산보고서/);
});
test("HTML과 화면 모듈이 같은 버전의 스타일과 엔진을 요청한다", () => {
  const read = (file) => readFileSync(new URL("../../audit-check/" + file, import.meta.url), "utf8");
  const html = read("index.html");
  const version = html.match(/src="\.\/app\.js\?v=(\w+)"/)?.[1];
  assert.ok(version);
  assert.ok(html.includes(`href="./tool.css?v=${version}"`));
  assert.ok(read("app.js").includes(`from "./engine.js?v=${version}"`));
});

test("업종 특례 확정 시 외감 규모 점검을 지시하지 않고 별도 학교 의무를 명시한다", () => {
  const current = { stock5pctStatus: "no", currAssets: 0, currRevenuePlusContrib: 0 };
  for (const entityType of ["religious", "school_k12"]) {
    const r = check("nonprofit", { entityType, ...current });
    assert.equal(r.item("ext_audit").status, "excluded");
    assert.doesNotMatch(r.checklist.join(" "), /차기 외부감사 기준|총자산 문턱/);
    assert.match(r.checklist.join(" "), /주식 특례/);
    if (entityType === "school_k12") {
      assert.match(r.headline, /사립학교법 내부감사 · 결산공시 대상/);
      assert.match(r.summary, /내부감사/);
    }
  }
  const ordinary = check("nonprofit", { entityType: "public_corp", ...current, prevAssetsBook: 1, prevAssetsEval: 1, prevRevenue: 0, prevContribution: 0 });
  assert.match(ordinary.checklist.join(" "), /차기 외부감사 기준/);
});

test("직전 자산이 90억이고 당기 금액이 비면 공시 안내가 한 번만 나온다", () => {
  const r = check("nonprofit", { entityType: "public_corp", stock5pctStatus: "no", prevAssetsBook: 90, prevAssetsEval: 90, prevRevenue: 0, prevContribution: 0 });
  assert.equal(r.verdict, "insufficient");
  assert.equal(r.summary.split("홈택스 결산서류 공시").length - 1, 1);
});

test("제외가 확정된 회사에 규모 재판정을 지시하지 않는다", () => {
  for (const companyType of ["llc", "stock"]) {
    const r = check("oegam", { companyType, exemptReason: "other_exempt" });
    assert.match(r.checklist.join(" "), /제외 사유의 적용 기간/);
    assert.doesNotMatch(r.checklist.join(" "), /기준 초과 여부|축.*수치를 재확인/);
  }
});
