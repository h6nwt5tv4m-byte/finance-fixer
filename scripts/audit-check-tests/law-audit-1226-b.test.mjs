// node --test scripts/audit-check-tests/law-audit-1226-b.test.mjs
// 2026-12-26 법령 대조 지적(묶음 audit-check-B: 지방 출자·출연기관·집합건물·공동주택) 수정 확인.
// 계산이 바뀐 지적의 기대값은 엔진 코드를 옮기지 않고 조문에서 직접 적는다(각 시험 위 주석의 조문).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  evaluateLocalEntity,
  evaluateJiphap,
  evaluateApt,
  evaluateTrack,
  formatSummaryText,
  FIELD_HINTS,
  TRACK_MAP,
} from "../../audit-check/engine.js";

const appSource = readFileSync(new URL("../../audit-check/app.js", import.meta.url), "utf8");
const item = (r, id) => r.items.find((i) => i.id === id);
const all = (r) => formatSummaryText(r);

// ───────────────────────── 지방 출자·출연기관 ─────────────────────────
// 출자기관: 자산 210억·부채 85억·매출 135억(외감령 §5①3호 가·나·다목 3개 충족) → 영 §14조의2 1호 기준 해당
const invested = (o) => ({ orgType: "invested", assets: 210, liabilities: 85, revenue: 135, employees: 62, ...o });
// 출연기관: 수익 28억(영 §14조의2 2호나목 10억 원 이상) → 기준 해당
const contributed = (o) => ({ orgType: "contributed", assetsBook: 45, assetsEval: 45, annualRevenue: 28, ...o });

// 법 §2③: 지자체 지분 50% 미만 출자기관에는 제17조·제19조 등을 적용하지 않는다(각 호 해당 시 예외).
// 법률 제12507호 부칙 §4①: 법 시행 전 설립·최초 지정 출자기관에는 §2③ 단서를 적용하지 않는다.
test("audit-check-localentity#C7 지분 50% 미만 출자기관(법 §2③ 각 호 미해당)에는 제19조 결산서 제출·감사보고서 첨부를 확정하지 않는다", () => {
  // 기본값(지분 50% 이상 또는 각 호 해당): 종전과 같이 제19조 적용
  const major = evaluateLocalEntity(invested());
  assert.equal(major.verdict, "required");
  assert.equal(item(major, "attach").status, "confirmed");
  assert.equal(item(major, "settle").status, "confirmed");
  assert.ok(major.criteria.some((c) => /지자체 지분/.test(c.name) && c.statusLabel === "제19조 적용"));
  assert.ok(major.limits.some((t) => /지분 50% 미만/.test(t) && /제19조가 적용되지 않으므로/.test(t) && /부칙 §4①/.test(t)));
  assert.deepEqual(evaluateLocalEntity(invested({ equityStatus: "majority" })).verdict, "required");

  // 지분 50% 미만·각 호 미해당: 제19조 미적용 → 두 의무 모두 제외, 기한·제재 없음
  const minor = evaluateLocalEntity(invested({ equityStatus: "minority" }));
  assert.equal(minor.verdict, "not_required");
  assert.equal(item(minor, "attach").status, "excluded");
  assert.equal(item(minor, "settle").status, "excluded");
  assert.match(minor.headline, /제19조\(결산서 제출·회계감사보고서 첨부\)가 적용되지 않습니다/);
  assert.match(minor.summary, /지방출자출연법 §2③/);
  assert.match(minor.summary, /부칙 §4①/);
  assert.match(minor.summary, /외부감사법에 따른 외부감사 대상입니다\(외감법 §4①3호\)/);
  assert.deepEqual(minor.deadlines, []);
  assert.deepEqual(minor.sanctions, []);
  assert.doesNotMatch(all(minor), /결산서를 제출해야 합니다|회계감사보고서를 첨부해야 합니다/);
  // 수치를 넣지 않아도 판정된다(제19조 적용 여부는 수치와 무관)
  assert.equal(evaluateLocalEntity({ orgType: "invested", equityStatus: "minority" }).verdict, "not_required");
  assert.equal(evaluateLocalEntity(invested({ equityStatus: "nope" })).verdict, "invalid");
  // 출연기관에는 지분 선택이 영향을 주지 않는다
  assert.equal(evaluateLocalEntity(contributed({ equityStatus: "minority" })).verdict, "required");

  // 화면: 지분 선택 칸과 설명
  assert.match(appSource, /name: "equityStatus"/);
  assert.match(appSource, /value: "minority"/);
  assert.match(FIELD_HINTS.local_entity.equityStatus, /제2조제3항 각 호/);
  assert.match(FIELD_HINTS.local_entity.equityStatus, /부칙 §4①/);
});

// 법 §2①: 제5조에 따라 지정·고시된 출자·출연기관에 적용, 출자기관은 지분 10% 이상. §2②: 지방공기업·공공기관·민법상 사단법인 등 제외.
test("audit-check-localentity#C8 지정·고시된 출자·출연기관만 대상이고 지방공기업·사단법인은 제외임을 입력 화면에 적는다", () => {
  const hint = FIELD_HINTS.local_entity.orgType;
  assert.match(hint, /제5조에 따라 행정안전부장관이 지정·고시한/);
  assert.match(hint, /지분 10% 이상/);
  assert.match(hint, /지방공사·공단/);
  assert.match(hint, /민법상 사단법인/);
  assert.match(appSource, /hint: FIELD_HINTS\.local_entity\.orgType/);
});

// 외감법 §10①: 사업연도 개시일부터 45일 이내, §10②: 직전 사업연도 미수감이면 4개월 이내, §11①2호: 선임기간 내 미선임 → 감사인 지정.
test("audit-check-localentity#C13 출자기관에는 외감법 §10 감사인 선임 기한(45일·4개월)을 안내하고 '전년도 11월~1월 중순' 권장은 출연기관에만 쓴다", () => {
  const inv = evaluateLocalEntity(invested());
  const invDeadlines = inv.deadlines.join("\n");
  assert.match(invDeadlines, /사업연도 개시일부터 45일 이내\([^)]*직전 사업연도에 회계감사를 받지 않았으면 4개월 이내\)/);
  assert.match(invDeadlines, /외감법 §10①②/);
  assert.match(invDeadlines, /외감법 §11①2호/);
  assert.doesNotMatch(all(inv), /전년도 11월/);
  assert.match(inv.checklist.join("\n"), /45일 이내\([^)]*직전 사업연도에 회계감사를 받지 않았으면 4개월 이내\)에 감사인을 선임/);

  const con = evaluateLocalEntity(contributed());
  assert.match(con.deadlines.join("\n"), /실무 감사인 선임 권장 시점\(출연기관\): 2월 말 결산 마감 역산 시 전년도 11월 ~ 당해 1월 중순/);
  assert.doesNotMatch(all(con), /45일 이내/);
});

// 법 §24는 해산 요청, §20②는 §24 해당 기관 재정 지원 금지 — 결산 지연·미첨부와 무관. 이 법에 벌칙·과태료 장 없음. 관련 조문은 §26(검사·보고)·§28(경영실적 평가).
test("audit-check-localentity#C14 결산서 지연·감사보고서 미첨부 제재를 §20·§24 재정지원 제약·시정명령으로 적지 않는다", () => {
  for (const r of [evaluateLocalEntity(invested()), evaluateLocalEntity(contributed()), evaluateLocalEntity(contributed({ annualRevenue: 1 }))]) {
    assert.doesNotMatch(all(r), /§20·§24·§28|시정명령|재정지원 제약|경영실적평가 감점/);
    assert.ok(r.sanctions.some((t) => /결산서 제출 지연/.test(t) && /벌칙·과태료 규정은 없습니다/.test(t) && /법 §26/.test(t) && /법 §28③/.test(t)));
  }
  const r = evaluateLocalEntity(contributed());
  assert.ok(r.sanctions.some((t) => /회계감사보고서 미첨부/.test(t) && /벌칙·과태료 규정은 없으나/.test(t) && /법 §26/.test(t) && /법 §28/.test(t)));
});

// 영 §15: 별도 계좌 대상은 출자금·출연금·보조금. 영 §16: 대행사업비는 자금집행계획 제출·종료 후 정산.
test("audit-check-localentity#C16 대행사업비를 별도 계좌(영 §15) 대상으로 적지 않고 자금집행계획·정산(영 §16)으로 나눠 적는다", () => {
  for (const r of [evaluateLocalEntity(invested()), evaluateLocalEntity(contributed())]) {
    const checklist = r.checklist.join("\n");
    assert.match(checklist, /출자금·출연금·보조금의 별도 계좌 사용\(시행령 §15\)/);
    assert.match(checklist, /대행사업비의 자금집행계획 제출·종료 후 정산\(시행령 §16\)/);
    assert.doesNotMatch(all(r), /대행사업비의 별도 계좌/);
  }
});

// 지방계약령 §25①5호나목: 2천만 원 이하 용역. 마목: 2천만 원 초과 1억 원 이하 중 특수한 지식·기술·자격을 요구하는 용역
// (행정안전부예규 지방자치단체 입찰 및 계약집행기준 제5장 제9절 2.가.4)바): 법률자문, 회계, 감정평가 등 특정 자격을 필요로 하는 용역 — 상대방 유형 무관).
// §30①2호 본문: 2천만 원 이하 1인 견적. → 2천만 초과~1억 이하는 2인 이상 견적 수의계약 가능, 1억 초과는 금액 기준 수의계약 불가.
test("audit-check-localentity#C18 회계감사 용역은 2천만 원 초과 1억 원 이하이면 계약상대자 유형과 무관하게 2인 이상 견적 수의계약 가능으로 표시한다", () => {
  const expected = [
    [0, "1인 수의 가능"],
    [2000, "1인 수의 가능"],
    [2000.01, "2인 이상 전자견적"],
    [5000, "2인 이상 전자견적"],
    [5001, "2인 이상 전자견적"],
    [9999.99, "2인 이상 전자견적"],
    [10000, "2인 이상 전자견적"],
    [10001, "경쟁입찰"],
  ];
  for (const [fee, label] of expected) {
    const r = evaluateLocalEntity(contributed({ estimatedFee: fee }));
    const contract = item(r, "contract");
    assert.equal(contract.statusLabel, label, `추정가격 ${fee}만 원`);
    assert.equal(r.criteria.find((c) => /계약 방식/.test(c.name)).statusLabel, label, `추정가격 ${fee}만 원(기준표)`);
    assert.doesNotMatch(all(r), /요건에 해당하지 않으면 경쟁입찰|요건에 해당할 때 지정정보처리장치|5,000만 원 초과로 원칙적 경쟁입찰/);
    if (label === "2인 이상 전자견적") {
      assert.match(contract.detail, /계약상대자 유형\(소기업·소상공인 여부 등\)과 무관하게/);
      assert.match(contract.detail, /지방계약령 §25①5호마목/);
      assert.match(contract.detail, /경쟁입찰을 택할 수도 있습니다/);
    }
    if (label === "경쟁입찰") assert.match(contract.detail, /1억 원 초과로 금액 기준 수의계약\(지방계약령 §25①5호\) 대상이 아니어서/);
  }
  // 추정가격을 넣지 않은 기본 안내도 같은 기준
  const blank = evaluateLocalEntity(contributed());
  assert.ok(blank.notes.some((t) => /2,000만 원 초과 1억 원 이하는/.test(t) && /계약상대자 유형과 무관하게/.test(t) && /1억 원 초과는/.test(t)));
  assert.doesNotMatch(all(blank), /2인 이상 전자견적 수의계약 또는 경쟁입찰로 갈립니다/);
  assert.match(FIELD_HINTS.local_entity.estimatedFee, /1억 원 이하 → 2인 이상 견적 수의계약 가능/);
  assert.doesNotMatch(TRACK_MAP.local_entity.subtitle, /2천만 수의계약$/);
});

// 지방계약령 §30①2호 단서: 청년창업·여성·장애인기업(가목), 사회적기업 등(나목, 취약계층 고용비율 충족)과 계약하면 5천만 원 이하까지 1인 견적.
test("audit-check-localentity#C19 청년창업·여성·장애인기업 등은 5천만 원 이하까지 1인 견적이 가능하다는 단서를 적는다", () => {
  const clause = /청년창업기업·여성기업·장애인기업\(취약계층 고용비율을 충족한 사회적기업·사회적협동조합·자활기업·마을기업 포함\)이면 5,000만 원 이하까지 1인 견적 수의계약이 가능합니다\(지방계약령 §30①2호 단서\)/;
  // 단서가 의미 있는 구간: 2천만 원 초과 5천만 원 이하
  for (const fee of [2000.01, 2400, 5000]) assert.match(item(evaluateLocalEntity(contributed({ estimatedFee: fee })), "contract").detail, clause);
  // 2천만 원 이하(이미 1인 견적)·5천만 원 초과(단서 범위 밖)에는 붙이지 않는다
  for (const fee of [2000, 5001, 10000]) assert.doesNotMatch(item(evaluateLocalEntity(contributed({ estimatedFee: fee })), "contract").detail, clause);
  assert.ok(evaluateLocalEntity(contributed()).notes.some((t) => clause.test(t)));
  assert.match(FIELD_HINTS.local_entity.estimatedFee, /여성·장애인·청년창업기업 등과 계약하면 5,000만 원 이하/);
});

// 영 §12②: 지원금이 총 수입액의 1/2 미만인 출연기관에는 §12①(지방계약법 준용) 미적용(임원 임명 관여·예산 승인 기관은 적용).
// 법 §2③: 지분 50% 미만 출자기관에는 제17조(계약) 미적용.
test("audit-check-localentity#C21 지방계약법 준용 예외(영 §12② 출연기관 · 법 §2③ 출자기관)를 적는다", () => {
  const con = evaluateLocalEntity(contributed({ estimatedFee: 2400 }));
  assert.ok(con.notes.some((t) => /총 수입액의 2분의 1 미만인 출연기관/.test(t) && /기관 자체 계약규정/.test(t) && /지방출자출연령 §12②/.test(t) && /예산·사업계획을 승인하는 기관은 준용 대상/.test(t)));
  const inv = evaluateLocalEntity(invested({ estimatedFee: 2400 }));
  assert.ok(inv.notes.some((t) => /지분 50% 미만 출자기관/.test(t) && /제17조\(계약\)가 적용되지 않아/.test(t) && /지방출자출연법 §2③/.test(t)));
  // 지분 50% 미만 출자기관으로 고르면 지방계약법 준용 기준 대신 자체 계약규정으로 안내한다
  const minor = evaluateLocalEntity(invested({ equityStatus: "minority", estimatedFee: 2400 }));
  assert.equal(item(minor, "contract").statusLabel, "자체 계약규정");
  assert.match(item(minor, "contract").detail, /지방계약법 시행령 준용 대상이 아닙니다/);
  assert.doesNotMatch(all(minor), /2인 이상 전자견적/);
});

// ───────────────────────── 집합건물 ─────────────────────────
// 민간임대주택법 시행령 §41②: 열거 13개 호에 공동주택관리법 §26 없음. 시행규칙 §22⑦: 임차인 과반수 결의·임차인대표회의 요구 시 회계감사.
// 공공주택 특별법 시행령 §53①·시행규칙 §37: 공공임대에는 §22⑦~⑨ 준용 안 함.
test("audit-check-jiphap#C9 임대주택에는 공동주택관리법 §26 일정·아파트 탭 안내를 붙이지 않고 임대주택 법령으로 안내한다", () => {
  const rental = evaluateJiphap({ excludedBuilding: "rental_housing" });
  assert.equal(rental.verdict, "not_required");
  assert.equal(item(rental, "annual").status, "excluded");
  assert.equal(item(rental, "requested").status, "excluded");
  assert.doesNotMatch(all(rental), /K-apt|9개월 이내 감사|「공동주택\(아파트\)」/);
  assert.match(rental.summary, /임대주택은 집합건물법 제26조의2 회계감사 적용 제외 대상입니다\(§26조의2⑦\)/);
  assert.match(rental.summary, /공동주택관리법 제26조의 매년 회계감사도 적용되지 않습니다/);
  assert.match(rental.summary, /민간임대주택법 §51① · 시행령 §41①②/);
  assert.match(rental.summary, /임차인 과반수 결의 또는 임차인대표회의의 요구/);
  assert.match(rental.summary, /시행규칙 §22⑦/);
  assert.match(rental.summary, /공공임대주택에는 이 요구 감사 규정도 준용되지 않습니다\(공공주택 특별법 §50① · 시행령 §53① · 시행규칙 §37\)/);

  // 의무관리대상 공동주택에만 아파트 탭·공동주택관리법 §26 일정을 안내한다
  const apt = evaluateJiphap({ excludedBuilding: "mandatory_apt" });
  assert.match(apt.summary, /「공동주택\(아파트\)」 탭에서 의무를 확인하세요/);
  assert.match(apt.deadlines.join("\n"), /공동주택관리법 제26조\(종료 후 9개월 이내 감사·완료 후 1개월 내 K-apt 공개\)/);
  assert.equal(apt.criteria[0].input, "의무관리대상 공동주택");
  assert.doesNotMatch(apt.summary, /임대주택/);

  assert.match(appSource, /value: "mandatory_apt", label: "의무관리대상 공동주택"/);
  assert.match(appSource, /value: "rental_housing", label: "임대주택/);
  assert.equal(evaluateJiphap({ excludedBuilding: "something" }).verdict, "invalid");
});

// 집합건물법 §26조의5①: 보고·자료제출 명령은 전유부분 50개 이상 건물의 관리인만 대상. §66②1호의2: 300만 원 이하 과태료.
test("audit-check-jiphap#C18 지자체 자료제출 명령 과태료는 전유부분 50개 이상 건물에만 적는다", () => {
  for (const units of [1, 42, 49]) {
    const r = evaluateJiphap({ units, managementFee: 5, repairReserve: 5 });
    assert.doesNotMatch(all(r), /자료제출 명령/, `${units}호`);
  }
  for (const units of [50, 95, 149, 150, 180]) {
    const r = evaluateJiphap({ units, managementFee: 5, repairReserve: 5 });
    assert.ok(
      r.sanctions.some((t) => /지자체 보고·자료제출 명령 위반\(전유부분 50개 이상 건물, 법 §26조의5①\): 300만 원 이하 과태료 \(집합건물법 §66②1호의2\)/.test(t)),
      `${units}호`
    );
  }
});

// 집합건물법 §26①: 매년 1회 이상 사무보고(모든 건물). §26②: 월별 장부 작성·증빙 5년 보관은 전유부분 50개 이상 건물.
test("audit-check-jiphap#C20 전유부분 50개 미만 건물에 장부 작성·보관 의무가 유지된다고 적지 않는다", () => {
  for (const units of [10, 42]) {
    const r = evaluateJiphap({ units, managementFee: 1, repairReserve: 0 });
    assert.equal(r.verdict, "not_required");
    assert.match(r.summary, /관리인의 매년 1회 이상 사무보고 의무\(법 §26①\)는 유지됩니다/);
    assert.match(r.summary, /월별 장부 작성·증빙서류 5년 보관 의무\(법 §26②\)는 전유부분 50개 이상 건물부터 적용됩니다/);
    assert.doesNotMatch(all(r), /회계장부 작성·보관 및 연 1회 사무보고 의무/);
  }
});

// 집합건물법 §52: §51(단지관리단)의 경우 §26조의2 등을 준용.
test("audit-check-jiphap#C26 단지관리단이 여러 동을 함께 관리하면 단지 전체 기준으로도 판정하도록 안내한다", () => {
  assert.match(FIELD_HINTS.jiphap.units, /단지관리단이 함께 관리하면 그 단지 전체의 전유부분 수·관리비·수선적립금/);
  assert.match(FIELD_HINTS.jiphap.units, /법 §51·§52 준용/);
  for (const input of [{ units: 42, managementFee: 1, repairReserve: 0 }, { units: 180, managementFee: 6.5, repairReserve: 1.8 }]) {
    const r = evaluateJiphap(input);
    assert.ok(r.checklist.some((t) => /단지관리단\(법 §51\)이 함께 관리하면 제26조의2가 준용되므로\(법 §52\)/.test(t) && /단지 전체의 전유부분 수·관리비·수선적립금/.test(t)));
  }
});

// ───────────────────────── 공동주택(아파트) ─────────────────────────
// 민간임대주택법 §51①·시행령 §41①②: 민간건설임대·전체 매입임대에는 공동주택관리법 중 열거 규정만 적용(§26 없음). 공공임대는 공공주택 특별법 §50①로 준용.
test("audit-check-apt#C26 임대주택 단지는 이 판정 대상이 아님을 결과와 입력 설명에 밝힌다", () => {
  assert.match(FIELD_HINTS.apt.households, /분양 공동주택 기준\(임대주택 단지는 이 판정 대상이 아님\)/);
  for (const input of [{ households: 500, hasElevator: true }, { households: 180, hasElevator: true }, { households: 340, waiverConsent: true }, { households: 80 }, { households: 260 }]) {
    const r = evaluateApt(input);
    const limit = r.limits.find((t) => /^임대주택 단지:/.test(t));
    assert.ok(limit, JSON.stringify(input));
    assert.match(limit, /민간건설임대주택, 사업주체가 건설한 주택 전체를 매입한 민간매입임대주택, 공공임대주택 단지에는 공동주택관리법 제26조\(매년 회계감사\)가 적용되지 않아 이 판정 대상이 아닙니다/);
    assert.match(limit, /민간임대주택법 §51① · 시행령 §41①②/);
    assert.match(limit, /임차인 과반수 결의 또는 임차인대표회의의 요구/);
    assert.match(limit, /시행규칙 §22⑦/);
    assert.match(limit, /공공주택 특별법 시행령 §53① · 시행규칙 §37/);
    assert.ok(all(r).includes(limit));
  }
});

// 집합건물법 §26조의2⑦: 적용 제외는 의무관리대상 공동주택·임대주택·대규모점포뿐 → 의무관리대상이 아닌 분양 공동주택에는 §26조의2①③ 적용.
// §26조의2①·영 §6조의2①: 전유 150개 이상 + 관리비 또는 수선적립금 3억 원 이상 → 매년. ③·영 §6조의2②: 50~149개 + 같은 금액(3년 미수감 1억 원) + 1/5 요구. §66①: 500만 원 이하 과태료.
test("audit-check-apt#N1 비의무관리대상 공동주택에 '법정 회계감사 의무가 없다'고 단정하지 않고 집합건물법 제26조의2 확인을 안내한다", () => {
  const notRequired = [{ households: 200 }, { households: 120, hasElevator: true, recommendRequestOneTenth: true }, { households: 60 }, { households: 254 }];
  const approaching = [{ households: 149, hasElevator: true }, { households: 255 }, { households: 299 }];
  for (const input of [...notRequired, ...approaching]) {
    const r = evaluateApt(input);
    const text = all(r);
    assert.equal(r.verdict, notRequired.includes(input) ? "not_required" : "approaching", JSON.stringify(input));
    assert.doesNotMatch(text, /법정 회계감사 의무가 없습니다|법정 회계감사 대상이 아닙니다|법정 회계감사 대상이 아니므로/);
    assert.doesNotMatch(text, /임의 감사는 가능|의무관리대상이 아니어도 입주자등이 원하면 임의로/);
    assert.match(r.summary, /집합건물법 제26조의2/);
    assert.match(r.summary, /「집합건물」 탭에서/);
    assert.match(r.badgeText, /집합건물법 대상 여부 별도 확인/);
    const guide = item(r, "jiphap_audit");
    assert.ok(guide);
    assert.equal(guide.statusLabel, "별도 확인");
    assert.match(guide.detail, /전유부분이 150개 이상이고 직전 연도 관리비\(전기·수도 등 사용료 포함\) 또는 수선적립금이 3억 원 이상이면 매년/);
    assert.match(guide.detail, /50개 이상 150개 미만이고 같은 금액 요건\(3년 이상 회계감사를 받지 않았으면 1억 원 이상\)에 해당하면 구분소유자 1\/5 이상이 연서로 요구할 때/);
    assert.match(guide.detail, /500만 원 이하 과태료/);
    assert.match(guide.detail, /단지관리단은 준용/);
    assert.ok(r.checklist.some((t) => /「집합건물」 탭에서 집합건물법 제26조의2 회계감사 대상 여부를 확인하세요/.test(t)));
    assert.ok(r.statutes.some((t) => /집합건물의 소유 및 관리에 관한 법률 제26조의2/.test(t)));
  }
  assert.equal(evaluateApt({ households: 200 }).headline, "비의무관리대상 공동주택으로 공동주택관리법상 회계감사 의무는 없습니다.");

  // 의무관리대상(공동주택관리법 §26 적용 → 집합건물법 §26조의2⑦ 제외)에는 이 안내를 붙이지 않는다
  for (const input of [{ households: 300 }, { households: 180, hasElevator: true }, { households: 80, convertedMandatory: true }]) {
    const r = evaluateApt(input);
    assert.equal(item(r, "jiphap_audit"), undefined);
    assert.doesNotMatch(r.badgeText, /집합건물법/);
  }

  // 같은 건물을 집합건물 탭에 넣으면 조문대로 대상이 된다(탭 간 결론이 어긋나지 않게 안내가 이어지는지 확인)
  // 전유 200개·관리비 3.5억 → §26조의2① 매년 / 전유 120개·관리비 3.2억·1/5 요구 → §26조의2③ 요구 감사
  assert.equal(evaluateTrack("jiphap", { units: 200, managementFee: 3.5, repairReserve: 0 }).verdict, "required");
  assert.equal(evaluateTrack("jiphap", { units: 120, managementFee: 3.2, repairReserve: 0, ownerRequestOneFifth: true }).verdict, "required");
  // 집합건물 탭: '일반 집합건물' 선택지에 의무관리대상이 아닌 공동주택이 들어감을 밝히고, 의무관리대상 선택 결과에도 적는다
  assert.match(appSource, /value: "none", label: "일반 집합건물 \([^"]*의무관리대상이 아닌 공동주택[^"]*\)"/);
  assert.ok(evaluateJiphap({ excludedBuilding: "mandatory_apt" }).limits.some((t) => /의무관리대상이 아닌 분양 공동주택/.test(t) && /'일반 집합건물'을 선택해 다시 판정/.test(t)));
  assert.match(TRACK_MAP.jiphap.subtitle, /비의무관리 공동주택/);
});

// ───────────────────────── 독립 확인 후 보완 ─────────────────────────
// 집합건물법 §26조의2① 단서: 구분소유자 2/3 이상 및 의결권 2/3 이상이 받지 않기로 결의한 연도에는 받지 않는다.
test("audit-check-B:B-V1 아파트 탭의 집합건물법 안내에 관리단집회 결의 예외를 적는다", () => {
  const text = item(evaluateApt({ households: 200 }), "jiphap_audit");
  assert.match(
    JSON.stringify(text),
    /이상이면 매년\(관리단집회에서 구분소유자 3분의 2 이상 및 의결권 3분의 2 이상이 받지 않기로 결의한 연도는 제외\), 50개 이상 150개 미만/
  );
});

// 외감법 §10① 본문 괄호: 감사위원회를 설치하여야 하는 회사는 매 사업연도 개시일 이전에 선임한다.
test("audit-check-B:B-V2 출자기관 감사인 선임 기한에 감사위원회 설치 의무 회사의 예외를 적는다", () => {
  const r = evaluateLocalEntity(invested({ assets: 6000, specialStatus: "financial" }));
  const before = /감사위원회를 설치해야 하는 회사는 매 사업연도 개시일 이전/;
  assert.match(r.deadlines.find((t) => /감사인 선임 기한\(출자기관\)/.test(t)), before);
  assert.match(r.deadlines.join("\n"), /외감법 §10① 괄호/);
  assert.match(r.checklist.find((t) => /45일 이내/.test(t)), before);
  // 출연기관에는 외감법 선임 기한을 적용하지 않는다.
  assert.doesNotMatch(all(evaluateLocalEntity(contributed())), before);
});

// 공동주택관리법 §2①2호 라목(주택 150세대 이상 주상복합)·마목(입주자등 동의로 정한 단지)
test("audit-check-B:B-V3 의무관리대상이 아닌 예에서 주상복합과 동의 전환 단지를 뺀다", () => {
  const text = evaluateJiphap({ excludedBuilding: "mandatory_apt" }).limits.join("\n");
  assert.match(text, /승강기·중앙\/지역난방이 없고 주상복합도 아닌 300세대 미만 단지/);
  assert.match(text, /입주자등의 동의로 의무관리대상으로 전환한 단지는 여기에 해당하지 않음/);
});
