// 2026-12-26 법령 원문 대조 지적 반영 확인 (subsidy-risk-check)
// 실행: node --test scripts/subsidy-risk-check-tests/law-audit-1226.test.mjs
// 기대값은 법령·지침 원문에서 직접 적었다(엔진 코드를 옮겨 적지 않는다).
//  - 보조금법 시행령 §12①: 실적보고 2개월(지방자치단체의 장은 3개월) / 지방보조금법 시행령 §9①: 2개월(지자체 예외 없음)
//  - 보조금법 §27조의2① 단서·②, 지방보조금법 §18① 단서·②: 10억 원 이상이면 생략·갈음이어도 특정사업자
//  - 보조금법 시행령 §12조의2② 단서, 통합관리지침 §28① 단서: 공기업·준정부기관 고시 금액, 공공기관·지방공기업 결산서 갈음
//  - 지방보조금 관리기준 §22①2호(외부회계감사 제한·지방자치단체의 장 승인), §14·§8④(지방계약법령 절차, 자비 부담률 50% 이상 제외)
//  - 보조금법 §2 4호(간접보조금 = 보조금을 재원의 전부 또는 일부로 한 급부금)
//  - 통합관리지침 §23·§26③, 작성지침 §6, 보조금법 §23, 부가가치세법 §39①
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOL = path.resolve(HERE, "../../subsidy-risk-check");
const E = await import(path.join(TOOL, "engine.js"));
const engineSrc = readFileSync(path.join(TOOL, "engine.js"), "utf8");
const uiSrc = readFileSync(path.join(TOOL, "ui.js"), "utf8");
const html = readFileSync(path.join(TOOL, "index.html"), "utf8");

const ZERO = Object.fromEntries(
  E.FIELD_SPECS.filter((s) => /^p\d/.test(s.name) && s.kind !== "yesno").map((s) => [s.name, 0]),
);
const BASE = {
  recipientType: "private", orgVatStatus: "taxable_general", isConsortium: "single",
  nationalProject: 0, localProject: 0, selfBurdenProject: 0, nationalOrgTotal: 0, localOrgTotal: 0,
  nationalVerificationCoverage: "none", prior2YrNationalAuditSubmitted: false, prior2YrLocalAuditSubmitted: false,
  existingAuditStatus: "none", feeMode: "single_recipient", ...ZERO,
  p06_withinSubitemBudget: true, p07_apply3PersonTolerance: false, p10_agencyEnforcesProgramQuota: false,
};
const run = (o) => {
  const r = E.evaluateSubsidyRisk({ ...BASE, ...o });
  assert.equal(r.valid, true, JSON.stringify(r.errors));
  return r;
};
const mandateCell = (r, row) => r.view.tables[0].rows[row].cells[3];
const feeCells = (r) => r.view.tables[1].rows[0].cells;
const alertByTag = (r, tag) => r.view.alerts.find((a) => a.tag === tag);
const point = (r, code) => r.points.find((p) => p.code === code);
const visibleText = (r) => JSON.stringify({ v: r.view, s: r.statutes, c: r.cautions, p: r.points });

// ───────────────────────── C2
test("subsidy-risk-check#C2 공기업 유형 국고 2억: 고시 금액·결산서 갈음 특례를 판정 결과에 밝힌다", () => {
  const r = run({ recipientType: "public_corp", orgVatStatus: "exempt_unique_public", nationalProject: 200_000_000, nationalOrgTotal: 200_000_000 });
  assert.equal(r.mandates.natVerifyRequired, true); // 1억 원 기준 판정 자체는 그대로
  const a = alertByTag(r, "공공기관 검증 특례");
  assert.ok(a, "공공기관 검증 특례 경보가 있어야 한다");
  assert.match(a.body, /기획예산처장관이 정하여 고시하는 금액/);
  assert.match(a.body, /시행령 제12조의2제2항 단서/);
  assert.match(a.body, /결산서 또는 회계감사 보고서로 정산보고서 검증을 갈음/);
  assert.match(a.body, /통합관리지침 제28조제1항 단서/);
  assert.match(a.body, /지방 출자·출연기관은 갈음 규정에 적혀 있지 않아/);
  assert.match(mandateCell(r, 0), /검증 의무 대상\(공공기관은 고시 금액·결산서 갈음 확인\)/);
  assert.match(r.view.headline, /공공기관 특례 확인/);
});

test("subsidy-risk-check#C2 공기업 유형 국고 5천만(1억 미만)에도 고시 금액 확인을 붙이고, 민간에는 붙이지 않는다", () => {
  const pub = run({ recipientType: "public_corp", orgVatStatus: "exempt_unique_public", nationalProject: 50_000_000, nationalOrgTotal: 50_000_000 });
  assert.ok(alertByTag(pub, "공공기관 검증 특례"));
  assert.match(mandateCell(pub, 0), /공공기관 고시 금액 확인/);
  const priv = run({ nationalProject: 200_000_000, nationalOrgTotal: 200_000_000 });
  assert.equal(alertByTag(priv, "공공기관 검증 특례"), undefined);
  assert.equal(mandateCell(priv, 0), "검증 의무 대상");
  // 입력 안내: 고시 금액은 '달리 정해질 수 있다'로, 갈음은 공공기관·지방공기업으로 나눠 적는다(확인자 지적 V1)
  assert.match(uiSrc, /공기업·준정부기관 등은 검증 기준 금액이 고시로 달리 정해질 수 있고, 공공기관·지방공기업은 결산서 등으로 검증을 갈음할 수 있어 교부 부처 확인이 필요합니다\./);
});

// ───────────────────────── C11
test("subsidy-risk-check#C11 기관 합산 12억 + 2년 계속 생략: '기준 미만·법정 의무 없음'이라고 하지 않는다", () => {
  const r = run({ nationalProject: 50_000_000, nationalOrgTotal: 1_200_000_000, prior2YrNationalAuditSubmitted: true });
  assert.doesNotMatch(r.view.headline, /기준 미만/);
  assert.match(r.view.headline, /국고 특정사업자\(연 10억↑ · 해당 연도 감사보고서 생략 가능\)/);
  assert.doesNotMatch(r.view.badge.text, /법정 의무 없음/);
  assert.equal(r.view.badge.text, "특정사업자 · 해당 연도 감사보고서 생략 가능");
  assert.notEqual(r.view.kpis[0].value, "법정 의무 없음");
  assert.notEqual(r.view.kpis[0].tag, "0건 해당");
  assert.equal(mandateCell(r, 2), "생략 가능(2년 계속+직전 제출)");
});

test("subsidy-risk-check#C11 기관 합산 12억 + 타법 감사 갈음: 갈음 보고서 제출 대상으로 표시한다", () => {
  const r = run({ nationalProject: 50_000_000, nationalOrgTotal: 1_200_000_000, existingAuditStatus: "different_cpa" });
  assert.doesNotMatch(r.view.headline, /기준 미만/);
  assert.match(r.view.headline, /타법 감사 관련 보고서로 갈음 제출, 보조사업 감사의견 포함/);
  assert.equal(r.view.badge.text, "특정사업자 · 갈음 보고서 제출 대상");
  assert.equal(r.view.kpis[0].value, "갈음 보고서 제출");
});

test("subsidy-risk-check#C11 지방 합산 12억 + 2년 계속 생략도 같은 방식이고, 10억 미만은 종전 표시 그대로다", () => {
  const loc = run({ localProject: 50_000_000, localOrgTotal: 1_200_000_000, prior2YrLocalAuditSubmitted: true });
  assert.doesNotMatch(loc.view.headline, /기준 미만/);
  assert.match(loc.view.headline, /특정지방보조사업자\(연 10억↑ · 해당 연도 감사보고서 생략 가능\)/);
  assert.doesNotMatch(loc.view.badge.text, /법정 의무 없음/);
  // 9억 9,999만 9,999원(10억 미만)은 특정사업자가 아니다
  const below = run({ nationalProject: 50_000_000, nationalOrgTotal: 999_999_999, prior2YrNationalAuditSubmitted: true });
  assert.match(below.view.headline, /^법정 외부 정산검증·특정사업자 회계감사 기준 미만 — /);
  assert.equal(below.view.badge.text, "법정 의무 없음 · 정산 양호");
  assert.equal(below.view.kpis[0].value, "법정 의무 없음");
});

// ───────────────────────── C12
test("subsidy-risk-check#C12 2년 계속 생략 대상의 업무 범위 표 회계감사 칸은 '해당 없음'이 아니다", () => {
  const nat = run({ nationalProject: 50_000_000, nationalOrgTotal: 1_200_000_000, prior2YrNationalAuditSubmitted: true });
  assert.equal(feeCells(nat)[3], "특정사업자 · 해당 연도 감사보고서 생략 가능");
  const loc = run({ localProject: 50_000_000, localOrgTotal: 1_200_000_000, prior2YrLocalAuditSubmitted: true });
  assert.equal(feeCells(loc)[3], "특정사업자 · 해당 연도 감사보고서 생략 가능");
  const none = run({ nationalProject: 50_000_000, nationalOrgTotal: 50_000_000 });
  assert.equal(feeCells(none)[3], "해당 없음");
});

// ───────────────────────── C14
test("subsidy-risk-check#C14 지방자치단체가 지방보조금만 받으면 실적보고 기한은 2개월이다", () => {
  const r = run({ recipientType: "local_gov", orgVatStatus: "exempt_unique_public", localProject: 500_000_000, localOrgTotal: 500_000_000 });
  assert.match(r.view.headline, /실적보고 2개월 내\)/);
  assert.doesNotMatch(r.view.headline, /3개월/);
  assert.equal(r.view.kpis[0].sub, "실적보고서는 2개월 내 제출 필수");
});

test("subsidy-risk-check#C14 지방자치단체가 국고보조금만 받으면 3개월, 둘 다 받으면 국고 3개월·지방보조금 2개월이다", () => {
  const nat = run({ recipientType: "local_gov", orgVatStatus: "exempt_unique_public", nationalProject: 500_000_000, nationalOrgTotal: 500_000_000 });
  assert.match(nat.view.headline, /실적보고 3개월 내\)/);
  assert.equal(nat.view.kpis[0].sub, "실적보고서는 3개월 내 제출 필수");
  const mix = run({ recipientType: "local_gov", orgVatStatus: "exempt_unique_public", nationalProject: 500_000_000, localProject: 500_000_000, nationalOrgTotal: 500_000_000, localOrgTotal: 500_000_000 });
  assert.match(mix.view.headline, /실적보고 국고 3개월·지방보조금 2개월 내\)/);
  assert.equal(mix.view.kpis[0].sub, "실적보고서는 국고 3개월·지방보조금 2개월 내 제출 필수");
  assert.ok(mix.statutes.some((s) => /지방보조금 실적보고서는 사유 발생일 2개월 내 제출 — 지방자치단체도 같음/.test(s)));
});

// ───────────────────────── C25
test("subsidy-risk-check#C25 하위 간접보조사업자 검증 의무 근거에 지방보조금법 §17②를 함께 적는다", () => {
  const r = run({
    isConsortium: "consortium", consortiumRole: "lead", leadIncludesIndirectInReport: false,
    nationalProject: 250_000_000, localProject: 400_000_000, myNationalShare: 100_000_000, myLocalShare: 50_000_000, mySelfBurdenShare: 0,
    nationalOrgTotal: 100_000_000, localOrgTotal: 50_000_000,
  });
  const a = alertByTag(r, "컨소시엄 하위 감독");
  assert.ok(a);
  assert.match(a.body, /\(보조금법 §27②·지방보조금법 §17②\)/);
  assert.doesNotMatch(engineSrc, /발생합니다\(보조금법 §27②\)/);
});

// ───────────────────────── C30
test("subsidy-risk-check#C30 과세사업자 부가세 역산: 금액은 공급대가의 10/110, 안내는 실제 공제·환급 여부 기준", () => {
  const r = run({ nationalProject: 200_000_000, nationalOrgTotal: 200_000_000, p01_taxableVatIncludedSpend: 33_000_000 });
  const p = point(r, "01");
  // 부가가치세 10%: 공급대가 33,000,000 = 공급가액 30,000,000 + 세액 3,000,000
  assert.equal(p.hardDisallowedWon, 3_000_000);
  assert.match(p.note, /과세유형이 아니라 실제 공제·환급 여부로 갈리므로/);
  assert.match(p.note, /면세·비과세\(고유목적\)사업/);
  assert.match(p.note, /승용차 임차·유지, 기업업무추진비/);
  assert.match(p.note, /부가가치세법 §39①/);
  assert.match(uiSrc, /과세사업자라도 보조사업이 면세·비과세\(고유목적\)사업이면 매입세액이 공제되지 않으므로 실제 공제·환급 여부로 판단/);
  assert.match(uiSrc, /매입세액을 공제·환급받지 못하는 지출\(면세·비과세 사업분, 승용차 임차·기업업무추진비 등\)은 빼고 입력/);
});

// ───────────────────────── C37
test("subsidy-risk-check#C37 환수 추정은 비례식 그대로 두고, 재원별 사용금액 잔액 기준이라는 한계를 유의사항에 적는다", () => {
  const r = run({
    nationalProject: 100_000_000, localProject: 300_000_000, selfBurdenProject: 100_000_000,
    nationalOrgTotal: 100_000_000, localOrgTotal: 300_000_000, p14_ineligibleAssetOrVoucherSpend: 1_000_001,
  });
  // 1,000,001 × (1억+3억)/(5억) = 800,000.8 → 사사오입 800,001
  assert.equal(r.riskSummary.subsidyClawbackFromDisallowed, 800_001);
  const c = r.cautions.find((x) => /재원별 사용금액 잔액/.test(x));
  assert.ok(c, "유의사항에 재원별 사용금액 잔액 기준 안내가 있어야 한다");
  assert.match(c, /통합관리지침 제26조제3항/);
  assert.match(c, /실제 반납액은 추정과 다를 수 있고/);
  assert.match(c, /국고 재원으로 집행됐으면 그 전액이 반납 대상/);
});

// ───────────────────────── C38
test("subsidy-risk-check#C38 재원 구분 차이: '총 재원비율로 자동 조정'이라고 일반화하지 않는다", () => {
  const r = run({ nationalProject: 200_000_000, selfBurdenProject: 50_000_000, nationalOrgTotal: 200_000_000, p11_fundSourceMismatchSpend: 144_000 });
  const p = point(r, "11");
  assert.equal(p.hardDisallowedWon, 0); // 구분 차이만으로는 불인정이 아니다
  assert.equal(p.safeHarborWon, 144_000);
  assert.doesNotMatch(p.title, /자동조정/);
  assert.doesNotMatch(p.note, /최종 정산 단계에서 총 재원비율로 정산/);
  assert.match(p.note, /재원별 사용금액 잔액이 반납액을 정하고/);
  assert.match(p.note, /자기부담금을 확보·집행하지 못하면 반납·감액/);
  assert.match(p.note, /통합관리지침 §23·§26③/);
  assert.match(p.note, /교부조건·사업 지침이 그렇게 정한 경우에 한함/);
  for (const [name, src] of [["engine.js", engineSrc], ["ui.js", uiSrc], ["index.html", html]]) {
    assert.doesNotMatch(src, /자동조정/, `${name} 에 '자동조정' 문구가 남아 있다`);
    assert.doesNotMatch(src, /총 재원비율로 조정되므로/, `${name} 에 옛 FAQ 문구가 남아 있다`);
    assert.doesNotMatch(src, /총 재원비율로 정산\)/, `${name} 에 옛 엔진 문구가 남아 있다`);
  }
});

test("subsidy-risk-check#C38 index.html JSON-LD 는 JSON 으로 읽히고 FAQ 답변이 고쳐져 있다", () => {
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(m);
  const ld = JSON.parse(m[1]);
  const faq = ld["@graph"].find((x) => x["@type"] === "FAQPage");
  const ans = faq.mainEntity[1].acceptedAnswer.text;
  assert.match(ans, /계획서와 달라도 그것만으로 불인정되지는 않습니다/);
  assert.match(ans, /재원별 사용금액 잔액을 기준으로 반납액을 정하고/);
  assert.match(ans, /교부조건이나 사업 지침이 그렇게 정한 경우/);
});

// ───────────────────────── N1
test("subsidy-risk-check#N1 지방 3억 검증을 현재 외부감사인에게 맡기면 지방보조금 관리기준 §22① 경보가 뜬다", () => {
  const a = run({ localProject: 300_000_000, localOrgTotal: 300_000_000, existingAuditStatus: "same_cpa" });
  const al = alertByTag(a, "지방보조금 동시수임 제한");
  assert.ok(al);
  assert.match(al.title, /지방자치단체의 장 승인이 필요할 수 있습니다 \(지방보조금 관리기준 제22조제1항\)/);
  assert.match(al.body, /제22조제1항제2호/);
  assert.match(al.body, /외부회계감사를 수행할 수 없습니다/);
  assert.match(al.body, /해당 지방자치단체의 장의 승인을 받은 경우만 예외/);
  // 지방 12억 타법 갈음(같은 감사인)도 같다
  const b = run({ localProject: 300_000_000, localOrgTotal: 1_200_000_000, existingAuditStatus: "same_cpa" });
  assert.ok(alertByTag(b, "지방보조금 동시수임 제한"));
  // 지방 2억 9,999만 9,999원(검증 대상 아님)·다른 감사인·국고 검증만 있는 경우에는 뜨지 않는다
  assert.equal(alertByTag(run({ localProject: 299_999_999, localOrgTotal: 299_999_999, existingAuditStatus: "same_cpa" }), "지방보조금 동시수임 제한"), undefined);
  assert.equal(alertByTag(run({ localProject: 300_000_000, localOrgTotal: 300_000_000, existingAuditStatus: "different_cpa" }), "지방보조금 동시수임 제한"), undefined);
  assert.equal(alertByTag(run({ nationalProject: 100_000_000, nationalOrgTotal: 100_000_000, existingAuditStatus: "same_cpa" }), "지방보조금 동시수임 제한"), undefined);
  assert.match(uiSrc, /지방자치단체의 장 승인이 필요할 수 있습니다\(지방보조금 관리기준 §22①\)/);
});

test("subsidy-risk-check#N1 지방보조금만 있는 사업의 동시수임 경보 근거는 검증지침이 아니라 지방보조금 관리기준이다", () => {
  const loc = run({ localProject: 300_000_000, localOrgTotal: 1_000_000_000 });
  const a = alertByTag(loc, "동시수임 금지 원칙");
  assert.ok(a);
  assert.match(a.title, /지방보조금 관리기준 제22조제1항/);
  assert.doesNotMatch(a.title, /검증지침 제6조제2호/);
  assert.match(a.body, /해당 지방자치단체의 장의 승인/);
  assert.doesNotMatch(a.body, /중앙관서의 장/);
  // 국고만: 종전대로 검증지침 제6조제2호·중앙관서의 장
  const nat = run({ nationalProject: 100_000_000, nationalOrgTotal: 1_000_000_000 });
  const n = alertByTag(nat, "동시수임 금지 원칙");
  assert.match(n.title, /\(검증지침 제6조제2호\)$/);
  assert.match(n.body, /중앙관서의 장/);
  assert.doesNotMatch(n.body, /지방보조금 관리기준/);
  // 국고 1억 + 지방 3억 검증 + 특정사업자 감사: 두 근거를 모두 적는다
  const both = run({ nationalProject: 100_000_000, localProject: 300_000_000, nationalOrgTotal: 1_000_000_000, localOrgTotal: 300_000_000 });
  const m = alertByTag(both, "동시수임 금지 원칙");
  assert.match(m.title, /검증지침 제6조제2호 · 지방보조금 관리기준 제22조제1항/);
  assert.match(m.body, /중앙관서의 장/);
  assert.match(m.body, /지방자치단체의 장/);
});

// ───────────────────────── N2
test("subsidy-risk-check#N2 국비 6천만 + 지방비 6천만: '법정 의무 없음'이 아니라 합산 기준 확인으로 표시한다", () => {
  const r = run({ nationalProject: 60_000_000, localProject: 60_000_000, nationalOrgTotal: 60_000_000, localOrgTotal: 60_000_000 });
  assert.equal(r.mandates.natVerifyRequired, false); // 판정은 국고 칸 기준 그대로
  assert.equal(r.mandates.natVerifyCombinedCheck, true); // 6천만 + 6천만 = 1억 2천만 ≥ 1억
  assert.notEqual(r.view.badge.text, "법정 의무 없음 · 정산 양호");
  assert.equal(r.view.badge.text, "검증·감사 대상 여부 확인 필요");
  assert.match(r.view.headline, /국비\+지방비 합산 1억↑ 여부 교부기관 확인/);
  assert.match(mandateCell(r, 0), /국비\+지방비 합산 시 1억↑\(교부기관 확인\)/);
  assert.notEqual(r.view.kpis[0].value, "법정 의무 없음");
  const a = alertByTag(r, "국비·지방비 합산 기준");
  assert.ok(a);
  assert.match(a.body, /재원의 전부 또는 일부로 하여 다시 교부하는 급부금이므로\(보조금법 제2조제4호\)/);
  assert.match(a.body, /합계\(120,000,000원\)는 1억 원 이상/);
  assert.match(a.body, /교부기관에 기준 금액을 확인하세요/);
});

test("subsidy-risk-check#N2 기관 합산 국비 6억 + 지방비 6억은 10억 기준도 확인 대상이고, 합계가 기준 미만이면 종전 그대로다", () => {
  const r = run({ nationalProject: 60_000_000, localProject: 60_000_000, nationalOrgTotal: 600_000_000, localOrgTotal: 600_000_000 });
  assert.equal(r.mandates.natAuditCombinedCheck, true); // 6억 + 6억 = 12억 ≥ 10억
  assert.match(mandateCell(r, 2), /국비\+지방비 합산 시 10억↑\(교부기관 확인\)/);
  assert.match(alertByTag(r, "국비·지방비 합산 기준").body, /합계\(1,200,000,000원\)는 10억 원 이상/);
  // 국비 9,999만 + 지방비 2억 9,999만: 합계 3억 9,998만 ≥ 1억
  const c = run({ nationalProject: 99_990_000, localProject: 299_990_000, nationalOrgTotal: 99_990_000, localOrgTotal: 299_990_000 });
  assert.notEqual(c.view.badge.text, "법정 의무 없음 · 정산 양호");
  // 국비 4천만 + 지방비 5,999만 9,999원: 합계 9,999만 9,999원 < 1억 → 종전 표시
  const below = run({ nationalProject: 40_000_000, localProject: 59_999_999, nationalOrgTotal: 40_000_000, localOrgTotal: 59_999_999 });
  assert.equal(below.view.badge.text, "법정 의무 없음 · 정산 양호");
  assert.equal(alertByTag(below, "국비·지방비 합산 기준"), undefined);
  // 국고만 6천만(지방비 0): 합산할 지방비가 없으므로 종전 표시
  const natOnly = run({ nationalProject: 60_000_000, nationalOrgTotal: 60_000_000 });
  assert.equal(natOnly.view.badge.text, "법정 의무 없음 · 정산 양호");
  assert.equal(mandateCell(natOnly, 0), "해당 없음");
  assert.match(uiSrc, /지자체를 거쳐 국비\+지방비를 함께 받은 사업은 합계액이 1억 원 기준일 수 있어 교부기관 확인 필요/);
});

// ───────────────────────── N3
test("subsidy-risk-check#N3 지방보조금만 받은 민간 사업의 2,000만 원 초과 계약은 지방 규정으로 안내한다", () => {
  const r = run({ localProject: 300_000_000, localOrgTotal: 300_000_000, p05_noG2bContractSupplySpend: 25_000_000 });
  const p = point(r, "05");
  assert.equal(p.conditionalWon, 25_000_000); // 확인 대상 금액은 그대로
  assert.equal(p.hardDisallowedWon, 0);
  assert.match(p.note, /지방보조금 관리기준 §14·§8④/);
  assert.match(p.note, /지방계약법령 절차/);
  assert.match(p.note, /자비 부담률 50% 이상 등은 제외/);
  assert.doesNotMatch(p.note, /중앙관서 예외승인/);
  assert.doesNotMatch(p.title, /\(§21\)/);
  // 지방 1억 + 자부담 2억: 자비 부담률 2/3 ≥ 50%
  const half = run({ localProject: 100_000_000, selfBurdenProject: 200_000_000, localOrgTotal: 100_000_000, p05_noG2bContractSupplySpend: 25_000_000 });
  assert.match(point(half, "05").note, /자비 부담률이 50% 이상이어서 그 교부조건 대상에서 빠질 수 있음/);
  assert.doesNotMatch(p.note, /자비 부담률이 50% 이상이어서/); // 자부담 0원인 사업에는 붙지 않는다
});

test("subsidy-risk-check#N3 국고가 들어간 사업은 종전대로 통합관리지침 §21 로 안내한다", () => {
  const r = run({ nationalProject: 300_000_000, nationalOrgTotal: 300_000_000, p05_noG2bContractSupplySpend: 25_000_000 });
  const p = point(r, "05");
  assert.equal(p.conditionalWon, 25_000_000);
  assert.match(p.note, /통합관리지침 §21/);
  assert.match(p.note, /중앙관서 예외승인/);
  assert.match(p.title, /\(§21\)$/);
  // 2,000만 원 정확히는 '초과'가 아니다(통합관리지침 §21③1호)
  const edge = run({ nationalProject: 300_000_000, nationalOrgTotal: 300_000_000, p05_noG2bContractSupplySpend: 20_000_000 });
  assert.equal(point(edge, "05").conditionalWon, 0);
});

// ───────────────────────── N4
test("subsidy-risk-check#N4 세목 초과 전용: 승인 대상 범위(비목 간 전용·지침이 요구하는 경우)와 경미한 사항 제외를 적는다", () => {
  const r = run({ nationalProject: 200_000_000, nationalOrgTotal: 200_000_000, p10_unapprovedSubitemTransferSpend: 400_000 });
  const p = point(r, "10");
  assert.equal(p.hardDisallowedWon, 400_000); // 입력 금액 집계는 그대로
  assert.match(p.note, /비목 간 전용이거나 교부조건·사업 지침이 세목 단위 승인을 요구하는 경우 기준/);
  assert.match(p.note, /경미한 사항으로 정해진 같은 비목 안 세목 조정은 제외/);
  assert.match(uiSrc, /비목 간 전용이거나 사업 지침이 세목 단위 승인을 요구하는 경우만 입력\(경미한 변경으로 정해진 조정은 제외\)/);
});

// ───────────────────────── 확인자 지적 V1~V4 (2026-12-26 재수정)
// 기대값의 근거(원문 직접 확인):
//  - 보조금법 시행령 §12조의2② 단서: "공기업 또는 준정부기관에 해당하는 경우 등으로서 … 달리 정할 필요가 있는 경우에는 기획예산처장관이 정하여 고시하는 금액"
//  - 통합관리지침 §28① 단서: "공기업 등 공공기관, … 지방공기업은 해당 법령에 따른 결산서 또는 회계감사 보고서로 갈음할 수 있다"
//  - 통합관리지침 §23⑥: "자기부담금을 확보하지 못한 경우 … 보조금을 반납하도록 하거나 차년도 예산 편성시 감액조치를 할 수 있다"
//  - 보조금법 §27조의2①(감사보고서는 중앙관서의 장에게 제출) / 지방보조금법 §18① 단서(지방자치단체의 장에게 내는 감사보고서의 생략)
//  - 검증지침 §6 2호 "「보조사업자 회계감사 세부기준」에서 규정하고 있는 회계감사", 5호 "그 밖에 보조사업비 검증업무와 이해상충의 소지가 있는 업무"
test("V1(C2) 근거 법령 목록·입력 안내: 고시 금액을 확정된 것처럼 적지 않고, 지방공기업을 고시 금액 대상처럼 적지 않는다", () => {
  const r = run({ nationalProject: 200_000_000, nationalOrgTotal: 200_000_000 });
  const line = r.statutes[0];
  assert.match(line, /공기업·준정부기관 등은 기획예산처장관이 고시로 달리 정하면 그 금액, 공공기관·지방공기업은 통합관리지침 제28조제1항 단서에 따라 결산서·회계감사 보고서 갈음 가능/);
  assert.doesNotMatch(line, /기획예산처장관 고시 금액,/);
  assert.doesNotMatch(uiSrc, /공기업·준정부기관·지방공기업은 검증 기준 금액\(고시\)/);
  // 같은 화면의 경보 본문은 종전 그대로 '될 수 있고'
  const pub = run({ recipientType: "public_corp", orgVatStatus: "exempt_unique_public", nationalProject: 200_000_000, nationalOrgTotal: 200_000_000 });
  assert.match(alertByTag(pub, "공공기관 검증 특례").body, /고시하는 금액이 검증 기준이 될 수 있고/);
});

test("V2(C38) JSON-LD FAQ 의 자기부담금 문구는 엔진 [11] 문구와 같이 '확보·집행하지 못하면'이다", () => {
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const ans = ld["@graph"].find((x) => x["@type"] === "FAQPage").mainEntity[1].acceptedAnswer.text;
  assert.match(ans, /자기부담금을 확보·집행하지 못하면 반납·감액될 수 있으며/);
  assert.doesNotMatch(ans, /자기부담금을 집행하지 못하면/);
  // 엔진 [11] 문구는 재원 구분 불일치 금액을 넣었을 때 나온다
  const r = run({ nationalProject: 200_000_000, selfBurdenProject: 50_000_000, nationalOrgTotal: 200_000_000, p11_fundSourceMismatchSpend: 1_000_000 });
  assert.match(point(r, "11").note, /자기부담금을 확보·집행하지 못하면 반납·감액될 수 있으며/);
});

test("V3(N2) 국비 6억 + 지방 10억(지방 감사 2년 계속 생략): 국고 칸에 국비+지방비 10억 합산 확인을 그대로 보여 준다", () => {
  const r = run({ nationalProject: 50_000_000, localProject: 50_000_000, nationalOrgTotal: 600_000_000, localOrgTotal: 1_000_000_000, prior2YrLocalAuditSubmitted: true });
  assert.equal(r.mandates.natAuditActive, false); // 판정은 국고 칸 기준 그대로
  assert.equal(r.mandates.natAuditCombinedCheck, true); // 6억 + 10억 = 16억 ≥ 10억
  assert.match(mandateCell(r, 2), /국비\+지방비 합산 시 10억↑\(교부기관 확인\)/);
  assert.equal(mandateCell(r, 3), "생략 가능(2년 계속+직전 제출)"); // 지방 쪽 표시는 그대로
  assert.match(r.view.headline, /특정지방보조사업자\(연 10억↑ · 해당 연도 감사보고서 생략 가능\)/);
  assert.match(r.view.headline, /기관 합산 국비\+지방비 10억↑ 여부 교부기관 확인/);
  const a = alertByTag(r, "국비·지방비 합산 기준");
  assert.match(a.body, /합계\(1,600,000,000원\)는 10억 원 이상이어서 특정사업자 회계감사 대상이 될 수 있습니다\(보조금법 제27조의2제1항\)/);
  assert.match(a.body, /교부기관에 기준 금액을 확인하세요/); // 단정하지 않는다
});

test("V3(N2)·교차리뷰 M4 지방 감사가 타법 갈음이어도, 실제 의무여도 국고 기준의 합산 확인을 보여 준다", () => {
  const sub = run({ nationalProject: 50_000_000, localProject: 50_000_000, nationalOrgTotal: 600_000_000, localOrgTotal: 1_000_000_000, existingAuditStatus: "different_cpa" });
  assert.equal(sub.mandates.natAuditCombinedCheck, true);
  assert.match(mandateCell(sub, 2), /국비\+지방비 합산 시 10억↑\(교부기관 확인\)/);
  assert.equal(mandateCell(sub, 3), "타법 감사보고서 갈음 가능(보조사업 의견 필수)");
  // 지방 10억 감사가 실제 의무여도 국고 특정사업자 감사(보조금법 §27조의2①)는 근거 법이 달라 따로 남는다
  const act = run({ nationalProject: 50_000_000, localProject: 50_000_000, nationalOrgTotal: 600_000_000, localOrgTotal: 1_000_000_000 });
  assert.equal(act.mandates.locAuditActive, true);
  assert.equal(act.mandates.natAuditCombinedCheck, true);
  assert.match(mandateCell(act, 2), /국비\+지방비 합산 시 10억↑\(교부기관 확인\)/);
  assert.equal(mandateCell(act, 3), "회계감사 의무 대상");
  assert.match(alertByTag(act, "국비·지방비 합산 기준").body, /지방보조금 기준의 검증·감사 의무가 이미 있어도 국고보조금 기준의 의무는 근거 법이 달라 따로 판단합니다/);
  // 국고만으로 이미 10억 이상이면 합산 안내 대상이 아니다
  const nat = run({ nationalProject: 50_000_000, localProject: 50_000_000, nationalOrgTotal: 1_000_000_000, localOrgTotal: 1_000_000_000, prior2YrLocalAuditSubmitted: true });
  assert.equal(nat.mandates.natAuditCombinedCheck, false);
  assert.equal(mandateCell(nat, 2), "회계감사 의무 대상");
});

test("교차리뷰 F6 국비 6천만 + 지방비 3억: 지방 검증이 의무여도 국고 쪽 합산 1억 확인을 함께 보여 준다", () => {
  const r = run({ nationalProject: 60_000_000, localProject: 300_000_000, nationalOrgTotal: 60_000_000, localOrgTotal: 300_000_000 });
  assert.equal(r.mandates.locVerifyRequired, true);
  assert.equal(r.mandates.natVerifyRequired, false); // 국고 칸만으로는 기준 미만
  assert.equal(r.mandates.natVerifyCombinedCheck, true); // 6천만 + 3억 = 3억 6천만 ≥ 1억
  assert.match(mandateCell(r, 0), /국비\+지방비 합산 시 1억↑\(교부기관 확인\)/);
  assert.equal(mandateCell(r, 1), "검증 의무 대상");
  assert.match(r.view.headline, /국비\+지방비 합산 1억↑ 여부 교부기관 확인/);
  const a = alertByTag(r, "국비·지방비 합산 기준");
  assert.match(a.body, /합계\(360,000,000원\)는 1억 원 이상/);
  assert.match(a.body, /근거 법이 달라 따로 판단합니다/);
  // 국비가 없는 순수 지방 사업이면 합산할 국고가 없으므로 붙이지 않는다
  const loc = run({ localProject: 300_000_000, localOrgTotal: 300_000_000 });
  assert.equal(loc.mandates.natVerifyCombinedCheck, false);
  assert.equal(alertByTag(loc, "국비·지방비 합산 기준"), undefined);
});

test("V4 국고 검증(1억↑) + 지방 특정지방보조사업자 감사만 있는 조합: 검증지침 제6조제2호 금지를 단정하지 않고 교부 부처 확인으로 적는다", () => {
  const r = run({ nationalProject: 100_000_000, nationalOrgTotal: 100_000_000, localOrgTotal: 1_000_000_000 });
  assert.equal(r.mandates.natVerifyRequired, true);
  assert.equal(r.mandates.natAuditActive, false);
  assert.equal(r.mandates.locAuditActive, true);
  assert.equal(alertByTag(r, "동시수임 금지 원칙"), undefined);
  const a = alertByTag(r, "동시수임 제한 확인");
  assert.ok(a, "확인 대상 경보가 있어야 한다");
  assert.equal(a.level, "warn");
  assert.match(a.title, /교부 부처 확인/);
  assert.match(a.body, /「보조사업자 회계감사 세부기준」에서 규정하고 있는 회계감사\(제2호\)/);
  assert.match(a.body, /이해상충의 소지가 있는 업무\(제5호\)/);
  assert.match(a.body, /지방보조금법 제18조에 따른 특정지방보조사업자 회계감사가 여기에 해당하는지는 문언만으로 확정되지 않으므로/);
  assert.match(a.body, /교부 부처에 먼저 확인하세요/);
  assert.doesNotMatch(a.body, /특정사업자 회계감사를 동시에 수행할 수 없습니다/);
  assert.doesNotMatch(a.body, /분리 선임해야 합니다/);
});

test("V4 국고 특정사업자 감사가 있으면 종전 문구 그대로이고, 국고·지방 검증 + 지방 감사만이면 지방 근거는 단정·국고 근거는 확인으로 적는다", () => {
  // 국고 검증 + 국고 특정사업자 감사(지방 감사도 함께 있어도): 검증지침 제6조제2호 문구 그대로
  for (const o of [
    { nationalProject: 100_000_000, nationalOrgTotal: 1_000_000_000 },
    { nationalProject: 100_000_000, nationalOrgTotal: 1_000_000_000, localOrgTotal: 1_000_000_000 },
  ]) {
    const n = alertByTag(run(o), "동시수임 금지 원칙");
    assert.equal(n.level, "danger");
    assert.match(n.title, /\(검증지침 제6조제2호\)$/);
    assert.match(n.body, /「보조사업자 회계감사 세부기준」상 특정사업자 회계감사를 동시에 수행할 수 없습니다\(중앙관서의 장의 사전 승인을 받은 경우만 예외\)/);
    assert.match(n.body, /분리 선임해야 합니다/);
  }
  // 국고 1억 + 지방 3억 검증 + 지방 합산 10억 감사만(국고 합산 4억)
  const mix = run({ nationalProject: 100_000_000, localProject: 300_000_000, nationalOrgTotal: 400_000_000, localOrgTotal: 1_000_000_000 });
  assert.equal(mix.mandates.natAuditActive, false);
  const m = alertByTag(mix, "동시수임 금지 원칙");
  assert.ok(m);
  assert.match(m.title, /지방보조금 관리기준 제22조제1항/);
  assert.doesNotMatch(m.title, /검증지침 제6조제2호 ·/);
  assert.match(m.body, /같은 지방보조사업자에 대한 외부회계감사를 수행할 수 없습니다/); // 관리기준 §22①2호는 그대로 단정
  assert.match(m.body, /문언만으로 확정되지 않으므로/);
  assert.doesNotMatch(m.body, /특정사업자 회계감사를 동시에 수행할 수 없습니다/);
});

// ───────────────────────── 공통
test("판본 표기: 고친 스크립트의 ?v= 값이 20261226a 이고 화면·엔진 판본 표기는 서로 일치한다", () => {
  assert.match(html, /src="\.\/ui\.js\?v=20261226a"/);
  assert.match(uiSrc, /from "\.\/engine\.js\?v=20261226a"/);
  const uiVer = uiSrc.match(/const UI_SCHEMA_VERSION = "([^"]+)"/)[1];
  assert.equal(E.SCHEMA_VERSION, uiVer);
  const htmlVers = [...html.matchAll(/data-schema-version="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(htmlVers.length >= 2);
  for (const v of htmlVers) assert.equal(v, uiVer);
});

test("대표 사례 3종은 모두 유효하고, 불인정·환수 금액은 수정 전과 같다", () => {
  // 수정 전 사본(/ops-artifacts/20261226-site-law-audit/snapshot)으로 뽑아 둔 값
  const expected = [
    { hard: 3_800_000, clawback: 3_040_000 },
    { hard: 10_560_000, clawback: 9_267_609 },
    { hard: 0, clawback: 0 },
  ];
  E.PRESETS.forEach((p, i) => {
    const r = E.evaluateSubsidyRisk(E.clonePresetValues(i));
    assert.equal(r.valid, true);
    assert.equal(r.riskSummary.hardDisallowedTotal, expected[i].hard, p.id);
    assert.equal(r.riskSummary.totalDirectReturnAndClawback, expected[i].clawback, p.id);
    assert.doesNotMatch(visibleText(r), /자동조정|총 재원비율로 정산\)/);
  });
});
