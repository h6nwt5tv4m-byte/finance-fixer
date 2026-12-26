// node --test scripts/audit-check-tests/law-audit-1226-a.test.mjs
// 2026-12-26 법령 대조 지적(묶음 audit-check-A: 외부감사·보조금·비영리) 수정 확인.
// 계산이 바뀐 지적의 기대값은 엔진 코드를 옮기지 않고 조문에서 직접 계산한다(각 시험 위 주석의 조문).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  evaluateOegam,
  evaluateSubsidy,
  evaluateNonprofit,
  formatSummaryText,
  FIELD_HINTS,
} from "../../audit-check/engine.js";

const appSource = readFileSync(new URL("../../audit-check/app.js", import.meta.url), "utf8");
const htmlSource = readFileSync(new URL("../../audit-check/index.html", import.meta.url), "utf8");
const item = (r, id) => r.items.find((i) => i.id === id);
const all = (r) => formatSummaryText(r);

// ───────────────────────── 외부감사 ─────────────────────────
const stock = (o) => ({ companyType: "stock", exemptReason: "none", specialStatus: "general", priorAudited: false, ...o });
const smallStock = stock({ assets: 50, liabilities: 10, revenue: 30, employees: 20 });

test("audit-check-oegam#C8 종업원은 근로기준법상 근로자 기준이고 임원 제외임을 입력 설명과 체크리스트에 적는다", () => {
  assert.match(FIELD_HINTS.oegam.employees, /근로기준법상 근로자/);
  assert.match(FIELD_HINTS.oegam.employees, /임원 제외/);
  // 자산 130억·부채 80억(복수 기준 2개 충족) → 대상 확정
  const required = evaluateOegam(stock({ assets: 130, liabilities: 80, revenue: 50, employees: 40 }));
  assert.equal(required.verdict, "required");
  assert.match(required.checklist.join("\n"), /근로자 명부\(근로기준법상 근로자/);
  assert.doesNotMatch(all(required), /임직원 명부/);
  // 자산 450억(단독 기준 500억의 90%) → 임박
  const near = evaluateOegam(stock({ assets: 450, liabilities: 10, revenue: 30, employees: 20 }));
  assert.equal(near.verdict, "approaching");
  assert.match(near.checklist.join("\n"), /근로기준법상 근로자\(근로자가 아닌 임원 제외\)/);
  assert.doesNotMatch(all(near), /상시 종업원 수/);
});

test("audit-check-oegam#C12 제외 사유에 비상장 공기업·준정부기관(법 §4②1호)을 넣고 SPC 를 열거된 회사로 한정한다", () => {
  const label = appSource.match(/value: "other_exempt", label: "([^"]+)"/)[1];
  assert.match(label, /공기업·준정부기관/);
  assert.match(label, /유동화전문회사/);
  assert.doesNotMatch(appSource, /SPC/);
  const r = evaluateOegam(stock({ exemptReason: "other_exempt", assets: 600, liabilities: 10, revenue: 30, employees: 20 }));
  assert.equal(item(r, "ext_audit").status, "excluded");
  assert.match(r.headline, /제4조제2항 · 시행령 제5조제3항/);
  assert.match(r.summary, /비상장 공기업·준정부기관\(법 §4②1호\)/);
  assert.match(r.summary, /투자회사·투자유한회사·투자목적회사·기업구조조정투자회사·유동화전문회사/);
  assert.match(r.summary, /프로젝트금융투자회사·부동산투자회사 등\)는 그 사유만으로 제외되지 않습니다/);
});

test("audit-check-oegam#C13 규모 미달·임박 결과에 상장 예정 회사는 규모와 무관하게 대상임을 밝힌다", () => {
  const notRequired = evaluateOegam(smallStock);
  assert.equal(notRequired.verdict, "not_required");
  assert.match(notRequired.summary, /상장하려는 회사는 규모와 무관하게 외부감사 대상입니다\(외감법 §4①2호\)/);
  assert.ok(notRequired.limits.some((t) => /상장 예정 회사/.test(t) && /우회상장·기업인수목적회사 합병 포함/.test(t)));
  const near = evaluateOegam(stock({ assets: 450, liabilities: 10, revenue: 30, employees: 20 }));
  assert.match(near.summary, /상장하려는 회사는 규모와 무관하게/);
  // 이미 대상이 확정된 회사·제외 회사·유한회사(주권 상장 불가)에는 붙이지 않는다.
  for (const input of [
    stock({ assets: 600, liabilities: 10, revenue: 30, employees: 20 }),
    stock({ exemptReason: "other_exempt", assets: 50, liabilities: 10, revenue: 30, employees: 20 }),
    stock({ companyType: "llc", assets: 50, liabilities: 10, revenue: 30, employees: 20, members: 3 }),
  ]) {
    assert.doesNotMatch(all(evaluateOegam(input)), /상장하려는 회사|상장 예정 회사/);
  }
});

test("audit-check-oegam#C29 벌칙(§42 2호)은 재무제표 작성·작성 요구에만 붙이고 자문 요구는 감사인 지정 사유로만 적는다", () => {
  const r = evaluateOegam(stock({ assets: 600, liabilities: 10, revenue: 30, employees: 20 }));
  const line = r.sanctions.find((t) => /§11①5호/.test(t));
  assert.ok(line);
  assert.match(line, /회계처리 자문 요구·수령: 증선위 감사인 지정\(§11①5호\)\./);
  assert.match(line, /이 중 재무제표 작성·작성 요구는 3년 이하 징역 또는 3천만 원 이하 벌금\(§42 2호\)/);
  assert.doesNotMatch(all(r), /회계처리 자문 요구: 증선위 감사인 지정\(§11①5호\) 및 3년 이하 징역/);
});

test("audit-check-oegam#N1 당해 설립등기 제외에 분할·합병·조직변경 신설 예외(외부감사규정 §2②)를 적는다", () => {
  assert.match(appSource, /value: "newly_established", label: "당해 최초 설립등기 회사 \(분할·합병·조직변경 신설은 예외 있음\)"/);
  const r = evaluateOegam(stock({ exemptReason: "newly_established", assets: 600, liabilities: 10, revenue: 30, employees: 20 }));
  assert.equal(item(r, "ext_audit").status, "excluded");
  assert.match(r.summary, /분할·합병·조직변경해 설립등기한 회사/);
  assert.match(r.summary, /자산총액 500억 원 이상이거나 자산 120억 원↑·부채 70억 원↑·종업원 100명↑ 중 1개 이상/);
  assert.match(r.summary, /외부감사규정 §2②/);
  assert.ok(r.limits.some((t) => /신설 회사 제외의 예외/.test(t)));
  // 다른 제외 사유에는 붙이지 않는다.
  const other = evaluateOegam(stock({ exemptReason: "other_exempt", assets: 600, liabilities: 10, revenue: 30, employees: 20 }));
  assert.doesNotMatch(all(other), /분할·합병·조직변경/);
});

// 외감법 §8① 단서: 비상장회사는 직전 사업연도 말 자산 1천억 원 미만이면 제외.
// 외감령 §9①: 1호 유한회사, 3호 자산 5천억 원 미만(공시대상기업집단 소속·사업보고서 제출대상·금융회사는 빠짐 → 1천억 원부터),
//             4호 + 외부감사규정 §6조의2: 직전 사업연도 말 종업원 수 6명 미만인 회사는 제외.
function icfByLaw({ companyType, group, financial, assets, employees }) {
  if (companyType === "llc") return false; // 영 §9①1호
  if (assets < (group || financial ? 1000 : 5000)) return false; // 법 §8① 단서 · 영 §9①3호
  if (employees === null) return null; // 6명 미만인지 알 수 없음
  return employees >= 6; // 영 §9①4호 · 규정 §6조의2
}

test("audit-check-oegam#N2 종업원 6명 미만 회사는 내부회계관리제도에서 제외하고, 종업원 수가 비면 확정하지 않는다", () => {
  const cases = [
    { name: "일반 6,000억·5명", companyType: "stock", assets: 6000, employees: 5 },
    { name: "일반 6,000억·6명", companyType: "stock", assets: 6000, employees: 6 },
    { name: "일반 6,000억·0명", companyType: "stock", assets: 6000, employees: 0 },
    { name: "일반 6,000억·빈칸", companyType: "stock", assets: 6000, employees: null },
    { name: "일반 4,000억·3명", companyType: "stock", assets: 4000, employees: 3 },
    { name: "일반 4,000억·빈칸", companyType: "stock", assets: 4000, employees: null },
    { name: "기업집단 1,000억·0명", companyType: "stock", group: true, assets: 1000, employees: 0 },
    { name: "기업집단 1,000억·6명", companyType: "stock", group: true, assets: 1000, employees: 6 },
    { name: "기업집단 999억·100명", companyType: "stock", group: true, assets: 999, employees: 100 },
    { name: "금융회사 1,000억·5명", companyType: "stock", financial: true, assets: 1000, employees: 5 },
    { name: "금융회사 1,000억·100명", companyType: "stock", financial: true, assets: 1000, employees: 100 },
    { name: "금융회사 1,000억·빈칸", companyType: "stock", financial: true, assets: 1000, employees: null },
    { name: "유한회사 6,000억·200명", companyType: "llc", assets: 6000, employees: 200 },
  ];
  const statusOf = { true: "confirmed", false: "not_applicable", null: "undetermined" };
  for (const c of cases) {
    const r = evaluateOegam({
      companyType: c.companyType,
      exemptReason: "none",
      specialStatus: c.group ? "large_group_or_report" : c.financial ? "financial" : "general",
      priorAudited: true,
      assets: c.assets,
      liabilities: 100,
      revenue: 100,
      employees: c.employees,
      ...(c.companyType === "llc" ? { members: 10 } : {}),
    });
    const expected = icfByLaw({ group: false, financial: false, ...c });
    assert.equal(r.verdict, "required", c.name);
    assert.equal(item(r, "icf").status, statusOf[String(expected)], c.name);
    // 내부회계 미구축 과태료는 적용 대상일 때만 확정 제재로 낸다.
    assert.equal(r.sanctions.some((t) => /내부회계관리제도 미구축/.test(t)), expected === true, c.name);
    if (expected === null) {
      assert.deepEqual(item(r, "icf").requiredInputs, ["종업원 수"], c.name);
      assert.ok(r.missingFields.includes("종업원 수"), c.name);
      assert.match(r.notes.join("\n"), /종업원 수 미입력/, c.name);
    } else {
      assert.ok(!r.missingFields.includes("종업원 수"), c.name);
    }
    if (c.companyType === "stock" && c.employees !== null && c.employees < 6 && c.assets >= (c.group || c.financial ? 1000 : 5000)) {
      assert.match(item(r, "icf").detail, /종업원 수가 6명 미만이어서 자산 규모와 무관하게 적용 대상에서 제외/, c.name);
      assert.doesNotMatch(all(r), /내부회계관리제도 적용 대상입니다/, c.name);
    }
  }
  const r = evaluateOegam(stock({ assets: 6000, liabilities: 100, revenue: 100, employees: 30 }));
  assert.ok(r.statutes.some((t) => /외부감사 및 회계 등에 관한 규정 제2조·제6조의2/.test(t)));
  // 영 §9①2호(유동화전문회사·프로젝트금융투자회사 등)는 입력받지 않으므로 한계에 적는다.
  assert.ok(r.limits.some((t) => /법인세법 제51조의2제1항/.test(t) && /조세특례제한법 제104조의31제1항/.test(t)));
});

test("audit-check-oegam#N2 자산총액이 비어도 종업원 6명 미만이면 내부회계 제외는 확정이다", () => {
  // 매출 600억(단독 기준) → 대상 확정. 자산 빈칸이어도 영 §9①4호는 자산 규모와 무관하다.
  const r = evaluateOegam(stock({ assets: null, liabilities: 100, revenue: 600, employees: 3 }));
  assert.equal(r.verdict, "required");
  assert.equal(item(r, "icf").status, "not_applicable");
  assert.equal(item(r, "auditor").status, "undetermined"); // 대형비상장 여부는 여전히 자산총액이 필요
  assert.doesNotMatch(r.notes.join("\n"), /내부회계관리제도 적용 여부는 자산총액을 입력해야/);
});

// ───────────────────────── 보조금 ─────────────────────────
const subsidy = (o) => ({ recipientType: "private", nationalProjectAmount: 2, nationalOrgTotal: 5, localProjectAmount: 0, localOrgTotal: 0, ...o });

test("audit-check-subsidy#C6 국고 칸은 매칭 지방비를 합친 간접보조금 총액, 지방 칸은 지방비분임을 입력 설명에 적는다", () => {
  assert.match(FIELD_HINTS.subsidy.nationalProjectAmount, /국비와 매칭 지방비를 합친 간접보조금 총액\(보조금법 §2 4호\)/);
  assert.match(FIELD_HINTS.subsidy.nationalOrgTotal, /간접보조금은 매칭 지방비를 합친 총액/);
  assert.match(FIELD_HINTS.subsidy.localProjectAmount, /국비분은 빼고 지방비분만 입력/);
});

test("audit-check-subsidy#C10 기관 합산 10억 원 이상이면 교부기관의 제외 인정 사유를 참고로 적는다", () => {
  const over = evaluateSubsidy(subsidy({ nationalOrgTotal: 12 }));
  assert.equal(item(over, "specific_audit").status, "confirmed");
  const note = over.notes.find((t) => /교부기관의 제외 인정/.test(t));
  assert.ok(note);
  assert.match(note, /국제기구/);
  assert.match(note, /직접 집행하는 금액이 5억 원 미만/);
  assert.match(note, /보조금법 §27조의2③/);
  assert.match(note, /지방보조금법 §18③/);
  const under = evaluateSubsidy(subsidy({ nationalOrgTotal: 5 }));
  assert.doesNotMatch(all(under), /교부기관의 제외 인정/);
});

test("audit-check-subsidy#C14 지방자치단체 실적보고 기한은 국고 3개월·지방보조금 2개월로 나눠 적는다", () => {
  // 보조금령 §12① 괄호: 지방자치단체는 3개월. 지방보조금령 §9①: 2개월(지방자치단체 연장 없음).
  const r = evaluateSubsidy(subsidy({ recipientType: "local_gov", localProjectAmount: 4, localOrgTotal: 4 }));
  const national = r.deadlines.find((t) => /국고보조사업 실적보고서/.test(t));
  const local = r.deadlines.find((t) => /지방보조금\(시·도비 등\) 실적보고서/.test(t));
  assert.match(national, /3개월 이내\(보조금령 §12① 괄호\)/);
  assert.match(local, /2개월 이내\(지방보조금령 §9①/);
  assert.match(local, /보조금통합관리망\(e나라도움\)으로 실적보고하면 지방보조금 실적보고를 마친 것으로 볼 수 있습니다/);
  assert.match(item(r, "report").detail, /국고보조사업은 사유 발생일부터 3개월, 시·도비 등 지방보조사업은 2개월 이내/);
  assert.match(r.checklist.join("\n"), /국고보조사업\(e나라도움\)은 3개월, 시·도비 등 지방보조사업\(보탬e\)은 2개월/);
  assert.doesNotMatch(all(r), /e나라도움·보탬e 실적보고서 및 재원별 정산보고서를 3개월 기한 내/);
});

test("audit-check-subsidy#C16 지연 제출 삭감률은 국고와 지방보조금 구간을 나눠 적는다", () => {
  const r = evaluateSubsidy(subsidy({}));
  const line = r.sanctions.find((t) => /지연 제출 시 차기 최초 교부 보조금 삭감/.test(t));
  // 보조금령 §12③: 3개월↑ 10% 이하, 6개월↑ 20% 이하, 12개월↑ 50% 이하
  assert.match(line, /국고는 3개월 이상 10% 이하 · 6개월 이상 20% 이하 · 12개월 이상 50% 이하\(보조금법 §27③·영 §12③\)/);
  // 지방보조금령 §9④: 3~6개월 10% 이하, 6~12개월 10% 초과 20% 이하, 12개월↑ 20% 초과 50% 이하
  assert.match(line, /지방보조금은 3개월 이상 6개월 미만 10% 이하 · 6개월 이상 12개월 미만 10% 초과 20% 이하 · 12개월 이상 20% 초과 50% 이하\(지방보조금법 §17③·영 §9④\)/);
});

test("audit-check-subsidy#C23 (보류 — 완화 문구) 공기업 등은 국고 검증 확정 요약에 갈음·고시 금액 확인을 덧붙인다", () => {
  const pub = evaluateSubsidy(subsidy({ recipientType: "public_corp" }));
  assert.match(pub.summary, /결산서·회계감사보고서로 국고 정산보고서 검증을 갈음할 수 있고\(통합관리지침 §28① 단서\)/);
  assert.match(pub.summary, /국고 검증 의무는 교부기관에 확인하세요/);
  // 민간 수행기관과, 국고 1억 원 미만인 공기업에는 붙이지 않는다.
  assert.doesNotMatch(evaluateSubsidy(subsidy({})).summary, /갈음할 수 있고/);
  assert.doesNotMatch(evaluateSubsidy(subsidy({ recipientType: "public_corp", nationalProjectAmount: 0.5 })).summary, /갈음할 수 있고/);
});

test("audit-check-subsidy#C26 불인정·환수 문장은 항목별 근거 조문으로 적고 이해관계자 거래를 단정하지 않는다", () => {
  const r = evaluateSubsidy(subsidy({}));
  assert.doesNotMatch(all(r), /이해관계자 거래는 정산 불인정 및 환수 대상/);
  assert.doesNotMatch(all(r), /통합관리지침 §21·§26\)/);
  const line = r.sanctions.find((t) => /국고보조사업 기준:/.test(t));
  assert.ok(line);
  assert.match(line, /경비 배분\(비목\) 변경\(보조금법 §23\)/);
  assert.match(line, /교부결정 내용 위반\(보조금법 §22·§30\)은 교부결정 취소와 반환 대상이 될 수 있고\(보조금법 §31\)/);
  assert.match(line, /통합관리지침 §23⑥/);
  assert.match(line, /부가가치세 환급금은 세외수입 계상이 원칙입니다\(같은 지침 §26②\)/);
  assert.match(line, /이해관계자 거래는 부정 사용으로 판단되면 불인정·환수될 수 있습니다\(같은 지침 §21⑧\)/);
});

// ───────────────────────── 비영리·공익법인 ─────────────────────────
const np = (o) => ({
  entityType: "public_corp", prevAssetsBook: 30, prevAssetsEval: 30, prevRevenue: 0, prevContribution: 5,
  currAssets: 30, currRevenuePlusContrib: 5, stock5pctStatus: "no", ...o,
});
const smallNp = (o) => np({ prevAssetsBook: 3, prevAssetsEval: 3, prevContribution: 1, currAssets: 3, currRevenuePlusContrib: 1, ...o });

test("audit-check-nonprofit#C8 입력 문항에서 폐지된 '성실공익법인' 표현을 쓰지 않는다", () => {
  assert.doesNotMatch(appSource, /성실공익법인/);
  assert.match(appSource, /상증법 제48조제11항 각 호의 요건을 모두 갖춰 5% 초과 주식 출연·취득·보유가 과세 제외된 법인/);
});

// 상증법 §78⑤ · 영 §80⑨1호: 장부 작성·비치(법 §78⑤2호) 가산세는 영 §43② 각 호(세무확인 제외) 법인이면 제외.
// 다만 영 §41조의2⑥(§38⑳) 해당 법인은 제외하지 않는다.
// 영 §43②: 1호 당기 총자산 5억 원 미만이면서 (수입+출연) 3억 원 미만, 2호 불특정다수 출연, 3호 감사원 회계검사.
function bookPenaltyByLaw({ currAssets, currSum, unspecified, bai, stock5 }) {
  const taxCheckExempt = (currAssets < 5 && currSum < 3) || unspecified || bai;
  if (stock5 === "yes") return true;
  if (!taxCheckExempt) return true;
  return stock5 === "no" ? false : null; // 모름이면 §38⑳ 해당 여부에 달림
}

test("audit-check-nonprofit#C19 장부 가산세(0.07%)는 세무확인 제외 대상이고 §38⑳ 미해당이면 적용 제외로 적는다", () => {
  const cases = [
    { name: "소규모·아니오", input: smallNp({}), law: { currAssets: 3, currSum: 1, stock5: "no" } },
    { name: "소규모·예", input: smallNp({ stock5pctStatus: "yes" }), law: { currAssets: 3, currSum: 1, stock5: "yes" } },
    { name: "소규모·모름", input: smallNp({ stock5pctStatus: "unknown" }), law: { currAssets: 3, currSum: 1, stock5: "unknown" } },
    { name: "30억·아니오", input: np({}), law: { currAssets: 30, currSum: 5, stock5: "no" } },
    { name: "30억·불특정다수 출연·아니오", input: np({ unspecifiedDonors: true }), law: { currAssets: 30, currSum: 5, unspecified: true, stock5: "no" } },
    { name: "30억·감사원 검사·아니오", input: np({ baiAudited: true }), law: { currAssets: 30, currSum: 5, bai: true, stock5: "no" } },
    { name: "30억·불특정다수 출연·예", input: np({ unspecifiedDonors: true, stock5pctStatus: "yes" }), law: { currAssets: 30, currSum: 5, unspecified: true, stock5: "yes" } },
    { name: "자산 5억(경계)·아니오", input: smallNp({ currAssets: 5 }), law: { currAssets: 5, currSum: 1, stock5: "no" } },
    { name: "수입+출연 3억(경계)·아니오", input: smallNp({ currRevenuePlusContrib: 3 }), law: { currAssets: 3, currSum: 3, stock5: "no" } },
  ];
  for (const c of cases) {
    const r = evaluateNonprofit(c.input);
    assert.notEqual(r.verdict, "invalid", c.name);
    const expected = bookPenaltyByLaw({ unspecified: false, bai: false, ...c.law });
    const line = r.sanctions.find((t) => /장부 작성·비치/.test(t));
    assert.ok(line, c.name);
    if (expected === true) {
      assert.equal(line, "장부 작성·비치 의무 미이행: (수입금액 + 출연재산가액) × 0.07% 가산세(상증법 §78⑤)", c.name);
    } else if (expected === false) {
      assert.doesNotMatch(line, /장부 작성·비치 의무 미이행/, c.name);
      assert.match(line, /가산세\(0\.07%\)는 적용되지 않습니다\(상증법 §78⑤ 단서 · 영 §80⑨1호\)/, c.name);
      assert.match(line, /장부 작성·비치 의무\(상증법 §51\)는 있으나/, c.name);
    } else {
      assert.match(line, /상증령 제38조제20항 해당 법인이 아니면 적용되지 않습니다\(영 §80⑨1호\)/, c.name);
    }
  }
});

// 상증령 §43조의2①: 주기적 감사인 지정은 직전 과세연도 종료일의 '재무상태표상 총자산가액' 1,000억 원 이상
// (§43③1호와 달리 부동산 평가액으로 바꾸는 괄호가 없다) + 법 §50③ 회계감사 대상.
test("audit-check-nonprofit#C22 주기적 감사인 지정 안내는 장부상 총자산이 1,000억 원 이상으로 입력된 경우에만 낸다", () => {
  const cases = [
    { name: "장부 900억·평가 1,100억", book: 900, evalAssets: 1100 },
    { name: "장부 1,000억·평가 1,000억", book: 1000, evalAssets: 1000 },
    { name: "장부 999.99억·평가 1,500억", book: 999.99, evalAssets: 1500 },
    { name: "장부 1,200억·평가 1,200억", book: 1200, evalAssets: 1200 },
    { name: "장부 빈칸·평가 1,100억", book: null, evalAssets: 1100 },
  ];
  for (const c of cases) {
    const r = evaluateNonprofit(np({ prevAssetsBook: c.book, prevAssetsEval: c.evalAssets, currAssets: c.evalAssets }));
    assert.equal(item(r, "ext_audit").status, "confirmed", c.name); // 100억 원 이상이라 회계감사 대상
    const expected = c.book !== null && c.book >= 1000;
    assert.equal(r.notes.some((t) => /주기적 감사인 지정/.test(t)), expected, c.name);
  }
  const shown = evaluateNonprofit(np({ prevAssetsBook: 1000, prevAssetsEval: 1000, currAssets: 1000 }));
  assert.match(shown.notes.join("\n"), /재무상태표상\(장부\) 총자산 1,000억 원 이상/);
  // 상증세법 회계감사 대상이 아닌 종교단체(§38⑳ 미해당)는 장부 1,200억 원이어도 안내하지 않는다.
  const religious = evaluateNonprofit(np({ entityType: "religious", prevAssetsBook: 1200, prevAssetsEval: 1200, currAssets: 1200 }));
  assert.doesNotMatch(all(religious), /주기적 감사인 지정/);
});

test("audit-check-nonprofit#C24 수입금액 칸은 법인세 과세대상 수익사업 관련 수입금액이고 기부금·출연금은 출연재산 칸임을 적는다", () => {
  assert.match(FIELD_HINTS.nonprofit.prevRevenue, /법인세 과세대상 수익사업 관련 수입금액/);
  assert.match(FIELD_HINTS.nonprofit.prevRevenue, /상증령 §43②1호/);
  assert.match(FIELD_HINTS.nonprofit.prevRevenue, /받은 기부금·출연금은 출연재산 칸에 입력/);
  assert.match(FIELD_HINTS.nonprofit.currRevenuePlusContrib, /수입금액은 법인세 과세대상 수익사업 관련 금액 기준/);
});

test("audit-check-nonprofit#C31 적용 법령 표기에 2027-01-01 시행 개정법에서도 같은 내용임을 적는다", () => {
  const r = evaluateNonprofit(np({}));
  const line = r.statutes.find((t) => /상속세 및 증여세법/.test(t));
  assert.match(line, /2027-01-01 시행 개정법\(법률 제22150호\)에서도 같은 내용/);
  assert.match(line, /제50조·제50조의2·제50조의3·제78조/);
});

// 상증법 §50조의2① · 영 §43조의4①: 영 §12 1호(종교) 사업 공익법인은 전용계좌 개설·사용 의무 제외.
// 다만 영 §41조의2⑥(§38⑳) 해당 법인은 다시 의무 대상.
test("audit-check-nonprofit#N1 종교단체(§38⑳ 미해당)에는 전용계좌 점검·가산세 문장을 내지 않는다", () => {
  const no = evaluateNonprofit(np({ entityType: "religious" }));
  assert.doesNotMatch(all(no), /전용계좌 미사용 0\.5% 가산세/);
  assert.doesNotMatch(all(no), /전용계좌 사용 요건/);
  assert.match(no.sanctions.join("\n"), /종교단체는 전용계좌 개설·사용 의무 대상이 아닙니다\(상증법 §50조의2① · 영 §43조의4①\)/);
  assert.match(no.checklist.join("\n"), /종교단체는 홈택스 결산서류 공시와 전용계좌 개설·사용 의무 대상 제외/);
  // §38⑳ 해당 종교단체는 의무 대상 → 가산세 문장을 그대로 낸다.
  const yes = evaluateNonprofit(np({ entityType: "religious", stock5pctStatus: "yes" }));
  assert.match(yes.sanctions.join("\n"), /전용계좌 미사용 0\.5% 가산세\(상증법 §48·§78⑨⑩\)$/m);
  assert.doesNotMatch(all(yes), /전용계좌 개설·사용 의무 대상이 아닙니다/);
  // 모름이면 §38⑳ 해당 여부에 달려 있음을 적는다.
  const unknown = evaluateNonprofit(np({ entityType: "religious", stock5pctStatus: "unknown" }));
  assert.match(unknown.sanctions.join("\n"), /종교단체의 전용계좌 의무는 상증령 제38조제20항에 해당하는 경우에만 적용됩니다\(영 §43조의4①\)/);
  // 종교단체가 아닌 공익법인은 그대로.
  const general = evaluateNonprofit(np({}));
  assert.match(general.sanctions.join("\n"), /전용계좌 미사용 0\.5% 가산세\(상증법 §48·§78⑨⑩\)$/m);
});

test("법령 대조 수정본은 화면·엔진을 같은 새 버전(20261226a)으로 부른다", () => {
  assert.match(htmlSource, /\.\/tool\.css\?v=20261226a/);
  assert.match(htmlSource, /\.\/app\.js\?v=20261226a/);
  assert.match(appSource, /\.\/engine\.js\?v=20261226a/);
});

// ───────────────────────── 독립 확인 후 보완 ─────────────────────────
// 외부감사규정 §2③3호: 유동화 목적 법인은 법인세법 시행령 §10①4호 가~라목(마목 제외)을 모두 갖추면 회계감사를 받지 않을 수 있다.
test("audit-check-A:A1 유동화 목적 법인을 제외 대상 열거에 넣고, 나머지 특수목적회사만 제외되지 않는다고 적는다", () => {
  const { summary } = evaluateOegam(stock({ exemptReason: "other_exempt", assets: 600 }));
  const [listed, rest] = summary.split("외부감사에서 제외됩니다.");
  assert.match(listed, /유동화 목적으로 설립된 법인\([^)]*법인세법 시행령 §10①4호 가~라목 요건을 모두 갖춘 경우, 외부감사규정 §2③3호\)/);
  assert.match(rest, /위 어느 경우에도 해당하지 않는 특수목적회사\(프로젝트금융투자회사·부동산투자회사 등\)는 그 사유만으로 제외되지 않습니다/);
  assert.doesNotMatch(summary, /여기에 열거되지 않은/);
});

// 보조금령 §12③(국고)과 지방보조금령 §9④ 각 호(3~6개월 10% 이하 · 6~12개월 10% 초과 20% 이하 · 12개월 이상 20% 초과 50% 이하)
test("audit-check-A:A2 지방자치단체 결과의 지연 제출 삭감을 국고·지방보조금으로 나눠 적는다", () => {
  const cut = evaluateSubsidy({ recipientType: "local_gov" }).sanctions.filter((t) => /삭감/.test(t));
  assert.equal(cut.length, 1);
  const [national, local] = cut[0].split("지방보조금은");
  assert.match(national, /국고보조금은 지연기간 3개월 이상 10% 이하 · 6개월 이상 20% 이하 · 12개월 이상 50% 이하\(보조금법 §27③ · 영 §12③\)/);
  assert.match(local, /3개월 이상 6개월 미만 10% 이하 · 6개월 이상 12개월 미만 10% 초과 20% 이하 · 12개월 이상 20% 초과 50% 이하\(지방보조금법 §17③ · 영 §9④\)/);
});

// 지방보조금법 §2 1호 단서(국고보조재원 제외) · §18①(지방보조금 총액 10억 원)
test("audit-check-A:A3 지방 기관 합산 칸에도 국비분을 빼고 지방비분만 합산하도록 적는다", () => {
  assert.match(FIELD_HINTS.subsidy.localOrgTotal, /^국비분은 빼고 지방비분만 합산\(국고 칸에 합쳐 넣은 매칭 지방비도 포함/);
  assert.match(FIELD_HINTS.subsidy.localOrgTotal, /기관 합산 10억 원 이상/);
});

// 상증령 §43④ 단서: §41조의2⑥(→ §38⑳) 해당 학교법인은 회계감사 제외가 배제된다. 상증법 §50④ · 영 §43조의2①: 장부 총자산 1,000억 원 이상.
test("audit-check-A:A4 대학 학교법인도 상증령 §38⑳ 해당·장부 총자산 1,000억 원 이상이면 주기적 감사인 지정을 안내한다", () => {
  const univ = (o) =>
    evaluateNonprofit({
      entityType: "school_univ", stock5pctStatus: "yes", prevAssetsBook: 1200, prevAssetsEval: 1200,
      prevRevenue: 10, prevContribution: 0, currAssets: 1200, currRevenuePlusContrib: 10, ...o,
    });
  const guided = (r) => r.notes.some((t) => /주기적 감사인 지정\(상증법 §50④/.test(t));
  assert.equal(guided(univ()), true);
  assert.equal(guided(univ({ prevAssetsBook: 1000 })), true);
  // 장부가 1,000억 원 미만이면 평가액이 넘어도 안내하지 않는다(영 §43조의2①에는 평가액 괄호가 없다).
  assert.equal(guided(univ({ prevAssetsBook: 999.9 })), false);
  // §38⑳ 미해당 대학은 상증법 §50③ 회계감사에서 빠지므로 종전과 같이 안내하지 않는다.
  assert.equal(guided(univ({ stock5pctStatus: "no" })), false);
});
