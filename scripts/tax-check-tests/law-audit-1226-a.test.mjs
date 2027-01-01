// 2026-12-26 법령 원문 대조 지적(묶음 tax-check-A) 반영 시험.
// 기대 금액은 엔진 출력이 아니라 조문으로 직접 손계산한 값이다(주석에 산식).
// 실행: node --test scripts/tax-check-tests/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { E, ev, src, shownText, val } from "./_load.mjs";

const app = src("app.js");
const engine = src("engine.js");
const html = src("index.html");
const jsonLd = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const faq = jsonLd["@graph"].find((g) => g["@type"] === "FAQPage").mainEntity;
const faqText = (q) => faq.find((x) => x.name.includes(q)).acceptedAnswer.text;
const hintOf = (name) => {
  const line = app.split("\n").find((l) => l.trimStart().startsWith(`${name}: {`));
  assert.ok(line, `app.js 에 ${name} 도움말 줄이 있어야 한다`);
  return line;
};
const field = (tab, name) => E.FIELD_SPECS[tab].find((s) => s.name === name);
const alertText = (r) => r.view.alerts.map((a) => `${a.title} ${a.body}`).join("\n");
/** 정수 과세표준 × 분자 ÷ 분모 − 공제, 10원 미만 버림(국고금 관리법 §47①) — 시험용 손계산 도구 */
const trunc10 = (base, numer, denom, minus = 0n) => Number(((BigInt(base) * BigInt(numer) - minus) / (BigInt(denom) * 10n)) * 10n);

/* ---------- 판본 ---------- */
test("판본: 고친 파일을 부르는 ?v= 값과 구조 버전이 20270102a 다", () => {
  assert.equal(E.SCHEMA_VERSION, "20270102a");
  assert.ok(app.includes('from "./engine.js?v=20270102a"'));
  assert.ok(html.includes('src="./app.js?v=20270102a"'));
  assert.ok(html.includes('href="./tax-check.css?v=20270102a"'));
  assert.ok(!html.includes("20261220e") && !app.includes("20261220e") && !engine.includes("20261220e"));
});

/* ---------- 기준 시점 · 2027년 개정 ---------- */
test("tax-check-1#C1: 기준일 모드 문구와 2027년 이후 확정 세법 계산 모드가 다섯 규정을 정확히 구분한다", () => {
  assert.match(E.BASIS_LABEL, /2027\.1\.1 이후 달라지는 규정 미반영/);
  assert.match(E.BASIS_LABEL_2027, /2027\.1\.1 시행 확정 세법 기준/);
  const list = E.NEXT_YEAR_CHANGES;
  for (const re of [/Gross-up 11%/, /국민연금 10\.0%/, /감가상각비 한도 700만 원\(전기·수소차 1,000만 원\)/, /다주택 양도세 가산세율 인하/, /자기주식의 의제배당 과세/]) assert.match(list, re);
  // 특수관계인 양도에는 적용되지 않는 '장기거주 1주택 기본공제'는 목록에 넣지 않는다
  assert.ok(!/기본공제/.test(list));
  for (const tab of ["burdened-gift", "corp-conversion", "unlisted-stock"]) {
    const r = ev(tab, 0, { timing: "2027이후" });
    assert.notEqual(r.status, "blocked", `${tab}: 2027이후 계산 활성`);
    assert.equal(r.basisLabel, E.BASIS_LABEL_2027);
    assert.ok(E.formatSummaryText(ev(tab, 0)).includes("2027.1.1 이후 달라지는 규정 미반영"), `${tab}: 기준일 요약 글`);
  }
  assert.match(hintOf("timing"), /2027\.1\.1 시행 확정 세법\(\$\{E\.NEXT_YEAR_CHANGES\}\) 모드를 선택해 계산합니다/);
  assert.match(faqText("세금 신고나 등기"), /2027\.1\.1 시행 확정 세법\(2027년 이후 모드: 배당 Gross-up 11%, 국민연금 10\.0%, 업무용승용차 감가상각비 한도 700만 원·전기·수소차 1,000만 원/);
  const box = html.slice(html.indexOf('class="disclaimer-box"'));
  assert.match(box, /2027\.1\.1 시행 확정 세법\(2027년 이후 모드: 배당 Gross-up 11%/);
});

test("tax-check-1#C16 · tax-check-1#C76: 국민연금 2027.1.1 10.0%(사업장 각 5.0%)를 고정 문구에 함께 적고 기준일 2026년 계산은 그대로다", () => {
  // 국민연금법 부칙 <제20903호> §4①: 2026년 1만분의 475, 2027년 1만분의 500(각각)
  assert.equal(E.RATES_2026.pensionRateHalf, 475 / 10000);
  assert.equal(E.RATES_2026.pensionRateTotal, (475 * 2) / 10000);
  assert.match(E.TAB_MAP["corp-conversion"].subtitle, /연금 9\.5%\(2027\.1\.1부터 10\.0% — 미반영\)/);
  assert.match(faqText("법인전환 시 법인세와 4대보험"), /국민연금 9\.5%\(2027\.1\.1부터 10\.0%, 사업장 본인·회사 각 5\.0% — 이 도구에는 미반영\)/);
  assert.match(html, /연금 9\.5%\(2027년 10\.0% 선택 반영\)/);
  assert.ok(!/연금 9\.5% · 연부연납/.test(html), "머리말에 2027년 요율 없이 9.5%만 적은 옛 문구");
  assert.match(engine, /2027년은 각 1만분의 500/);
});

test("tax-check-1#C20: 배당 가산율 11%는 2027.1.1 이후 지급분이라고 밝히고 기준일 계산은 10%다", () => {
  assert.equal(E.RATES_2026.divGrossUpRate, 0.1);
  assert.match(E.NEXT_YEAR_CHANGES, /배당 Gross-up 11%\(2027\.1\.1 이후 지급분\)/);
  assert.match(engine, /2027\.1\.1 이후 지급분은 100분의 11\(법률 제21221호 부칙 §14\)/);
  assert.match(engine, /Gross-up 10% — 2026\.12\.31 이전 지급분\. 2027\.1\.1 이후 지급분은 11%/);
});

test("tax-check-1#C24: 업무용승용차 감가상각비 한도 2027.1.1 700만 원(전기·수소차 1,000만 원)을 밝히고 기준일 한도는 800만 원이다", () => {
  assert.equal(E.RATES_2026.carDeprGeneral, 8_000_000);
  assert.equal(E.RATES_2026.carDeprSmallRental, 4_000_000);
  assert.match(E.NEXT_YEAR_CHANGES, /업무용승용차 감가상각비 한도 700만 원\(전기·수소차 1,000만 원\)/);
  assert.match(engine, /2027\.1\.1 시행 개정\(2026\.12\.22\)은 700만 원\(전기·수소전기자동차 1,000만 원\)/);
  assert.match(hintOf("carIncludesDepr"), /2027\.1\.1 시행 개정 한도\(일반 700만 · 전기·수소차 1,000만/);
  // NEXT_YEAR_CHANGES 요약 목록에는 경과조치를 줄여 넣지 않고 부칙 §7은 입력 안내에 원문대로 적는다
  assert.ok(!/종전 취득분|시행 전 취득/.test(E.NEXT_YEAR_CHANGES));
});

test("tax-check-1#C47: 자기주식 '의제배당 vs 처분양도' 비교는 회사가 2026.12.31까지 취득한 경우로 한정해 적는다", () => {
  const tab = E.TAB_MAP["unlisted-stock"];
  assert.match(tab.subtitle, /회사가 2026\.12\.31까지 취득하는 경우 — 2027\.1\.1 이후 주주에게서 직접 사들이는 자기주식은 취득 목적과 관계없이 의제배당/);
  assert.match(tab.presets[0].summary, /의제배당 vs 처분양도\(2026\.12\.31까지 취득분\)/);
  assert.match(hintOf("tradeShares"), /2027\.1\.1 이후 회사가 주주에게서 직접 사들이는 자기주식은 취득 목적과 관계없이 주주의 차익이 의제배당으로 과세됩니다\(소득세법 제17조제2항제1호의2, 2026\.12\.22 개정\)\. 처분 목적 양도소득 비교는 2026\.12\.31까지 회사가 취득한 경우에만 해당합니다\./);
});

test("tax-check-1#C66: 비상장 대주주 40억 원은 자본시장법 시행령 §178① 거래 벤처기업 주식만, 판정은 직전 사업연도 종료일 현재 합산", () => {
  const label = field("unlisted-stock", "isLargeStockholder").label;
  assert.match(label, /직전 사업연도 종료일 현재 본인·특수관계인 합산 지분 4% 이상 또는 시가총액 10억 원 이상/);
  assert.match(label, /자본시장법 시행령 §178①에 따라 거래되는 벤처기업 주식만 40억 원/);
  assert.match(hintOf("isLargeStockholder"), /양도일이 속하는 사업연도의 직전 사업연도 종료일 현재 본인과 특수관계 주주의 합계로 판정합니다/);
  // V-A5: 시행령 §167조의8①2호가목 후단 — 기중 취득으로 4% 이상이 되면 취득일 이후 대주주
  assert.match(hintOf("isLargeStockholder"), /직전 사업연도 종료일에 4% 미만이어도 그 뒤 주식을 취득해 합계가 4% 이상이 되면 취득일부터 대주주입니다/);
});

test("tax-check-1#C18 · V-A3 · B-V3: 지역건보 재산분 0.14% 추정이 법정 산식보다 과표 1억~10억 원 약 2~8배, 1억 원 미만 약 8배 이상 낮다고 입력 칸에 밝힌다", () => {
  // 건보령 §44② 211.5원 · 별표 4: 9,570만 초과~1억 700만 이하 439점, 9억 1,800만 초과~10억 3,000만 이하 1,041점
  const legal1 = 439 * 211.5 * 12; // 1,114,182원
  const legal10 = 1041 * 211.5 * 12; // 2,642,058원
  assert.equal(legal1, 1_114_182);
  assert.equal(legal10, 2_642_058);
  assert.equal(E.RATES_2026.regionalPropertyApproxRate, 0.0014);
  assert.equal(Math.round(legal1 / (100_000_000 * 0.0014)), 8);
  assert.equal(Math.round(legal10 / (1_000_000_000 * 0.0014)), 2);
  // 별표 4 재산등급표(1억 원 미만 1~17등급): [상한 만원, 점수]. 등급 상한에서 배수가 가장 작다.
  const under1 = [[450, 22], [900, 44], [1350, 66], [1800, 97], [2250, 122], [2700, 146], [3150, 171], [3600, 195], [4050, 219], [4500, 244], [5020, 268], [5590, 294], [6220, 320], [6930, 344], [7710, 365], [8590, 386], [9570, 412]];
  for (const [cap, p] of under1) assert.ok(Math.round((p * 211.5 * 12) / (cap * 10_000 * 0.0014)) >= 8, `과표 ${cap}만 원`);
  // 4,500만 초과~5,020만 이하 268점: 과표 5,000만 원 680,184원 ÷ 추정 70,000원 = 9.7배
  assert.equal(268 * 211.5 * 12, 680_184);
  const hint = hintOf("regionalPropertyBase");
  assert.match(hint, /실제 보험료는 재산등급 점수×211\.5원×12개월\(건보령 §44② · 별표 4\)이라 과표 1억~10억 원에서는 이 추정의 약 2~8배, 1억 원 미만에서는 약 8배 이상입니다/);
  assert.ok(!hint.includes("10억 원 이하에서는"), "1억 원 미만까지 2~8배로 묶은 옛 표기가 없다");
  assert.ok(!engine.includes("10억 원 이하에서는 이 추정이 법정 금액의 1/2~1/8"));
});

/* ---------- 시뮬레이터 01: 다주택 중과 ---------- */
test("tax-check-2#C18 · tax-check-1#C39: 중과 결과와 고정 문구가 2027년 가산세율 인하(§104⑧)를 알리고 기준일 세율(+20%p·+30%p)은 그대로 계산한다", () => {
  const r2 = ev("burdened-gift", 1); // 조정 2주택
  const x = val(r2, "xfer.sale");
  assert.equal(x.heavyAddRate, 0.2);
  // 일반양도 과표 12억 − 6억 − 2천만 − 250만 = 577,500,000. (42% + 20%p) − 누진공제 3,594만 = 322,110,000
  assert.equal(x.taxBase, 577_500_000);
  assert.equal(x.nationalTax, 577_500_000 * 0.62 - 35_940_000);
  assert.equal(val(ev("burdened-gift", 1, { donorHomes: 3 }), "xfer.sale").heavyAddRate, 0.3);
  const note = E.HEAVY_TAX_2027_NOTE;
  assert.match(note, /2027\.1\.1 이후 양도분\(2026\.5\.10~12\.31 양도분 중 2027\.1\.1 이후 예정·확정신고분 포함\)은 시행령이 정하는 주택이면 가산세율이 \+5%p\(입주권·분양권을 합쳐 3주택 이상이면 \+10%p\), 2028년 양도분은 \+10%p\(\+15%p\)로 낮아집니다\(소득세법 제104조제8항, 2026\.12\.22 개정\)/);
  assert.match(note, /대상 주택 범위는 시행령 확정 뒤 반영/);
  assert.ok(alertText(r2).includes(note), "중과가 적용된 결과 경보에 2027년 안내");
  assert.ok(!alertText(ev("burdened-gift", 0)).includes("제104조제8항"), "중과가 없는 결과에는 붙이지 않는다");
  assert.match(E.TAB_MAP["burdened-gift"].presets[1].summary, /\+20%p 중과·장특공 0% \+ 무상취득세 12\.4% 동시 발동 · 2027년 양도분은 시행령이 정하는 주택이면 \+5%p/);
  assert.match(hintOf("donorHomes"), /2027년 양도분과 2027\.1\.1 이후 예정·확정신고하는 2026\.5\.10~12\.31 양도분은 시행령이 정하는 주택이면 \+5%p · \+10%p/);
  assert.match(r2.statutes.join("\n"), /제7항\(다주택 중과 — 2027\.1\.1부터 제8항 가산세율 인하·제9항 단기 보유 비교\)/);
  // 보유 2년 미만 비교과세 근거: 2027.1.1부터 §104⑨
  const mixed = engine.match(/title: "안별 양도세 적용 세율이 다릅니다[^"]*"/)[0];
  assert.match(mixed, /소득세법 §104①·⑦ 후단, 2027\.1\.1부터 ⑨/);
});

test("tax-check-2#C19 · tax-check-1#C75: FAQ(JSON-LD)의 다주택 중과 문장에 2027년 가산세율 인하를 함께 적는다", () => {
  const t = faqText("부담부증여가 단순증여보다");
  assert.match(t, /\+20%p·\+30%p 중과/);
  assert.match(t, /2027\.1\.1 이후 양도분\(2026\.5\.10~12\.31 양도분 중 2027\.1\.1 이후 예정·확정신고분 포함\)은 시행령이 정하는 주택이면 가산세율이 \+5%p\(입주권·분양권을 합쳐 3주택 이상이면 \+10%p\), 2028년 양도분은 \+10%p\(\+15%p\)로 낮아집니다\(소득세법 제104조제8항, 2026\.12\.22 개정\)\. 개인지방소득세 가산세율도 지방세법 시행령이 정하는 주택이면 2027년 양도분\(2026\.5\.10~12\.31 양도분 중 2027\.1\.1 이후 예정·확정신고분 포함\)은 \+0\.5%p\(입주권·분양권을 합쳐 3주택 이상이면 \+1%p\), 2028년 양도분은 \+1%p\(\+1\.5%p\)로 낮아집니다\(지방세법 제103조의3제11항·부칙 제10조, 2026\.12\.31 개정\)\. 보유 2년 미만이면 낮아진 중과세율로 계산한 세액과 단기세율\(양도소득세 60%·70%, 지방소득세 6%·7%\)로 계산한 세액 중 큰 금액을 내므로 세금이 줄지 않을 수 있습니다\(소득세법 제104조제9항, 지방세법 제103조의3제12항\)\. 대상 주택 범위는 시행령 확정 뒤 반영합니다\./);
});

test("tax-check-2#N1: 지방소득세는 국세 × 10%가 아니라 지방세법 세율을 과세표준에 적용한 금액이고, 2027·2028년 가산세율 인하(지방세법 §103의3⑪)를 함께 알린다", () => {
  assert.ok(!/nationalTax \* RATES_2026\.localIncomeTaxRate/.test(engine), "국세 × 10% 식이 남아 있다");
  // 지방세법 §103조의3: 과표 577,500,000 × (4.2% + 중과 1천분의 20) − 누진공제 3,594,000 = 32,211,000
  const x = val(ev("burdened-gift", 1), "xfer.sale");
  assert.equal(x.localTax, 577_500_000 * 0.062 - 3_594_000);
  assert.equal(x.localTax, 32_211_000);
  assert.match(E.HEAVY_TAX_2027_NOTE, /개인지방소득세 가산세율도 지방세법 시행령이 정하는 주택이면 2027년 양도분\(2026\.5\.10~12\.31 양도분 중 2027\.1\.1 이후 예정·확정신고분 포함\)은 \+0\.5%p\(입주권·분양권을 합쳐 3주택 이상이면 \+1%p\), 2028년 양도분은 \+1%p\(\+1\.5%p\)로 낮아집니다\(지방세법 제103조의3제11항·부칙 제10조, 2026\.12\.31 개정\)\. 보유 2년 미만이면 낮아진 중과세율로 계산한 세액과 단기세율\(양도소득세 60%·70%, 지방소득세 6%·7%\)로 계산한 세액 중 큰 금액을 내므로 세금이 줄지 않을 수 있습니다\(소득세법 제104조제9항, 지방세법 제103조의3제12항\)\./);
  // 2026-12-31 공포로 확정됐으므로 '개정 확인 뒤' 문구는 어느 화면에도 남지 않는다
  for (const src of [engine, app, html]) assert.ok(!/지방세법 개정 확인|지방세법 미개정|대응 개정이 없다/.test(src));
});

test("tax-check-2#C22: 중과 근거 시행령은 2주택 §167조의10, 3주택 이상 §167조의3 이다", () => {
  const two = alertText(ev("burdened-gift", 1));
  assert.match(two, /소득세법 §104⑦ · 시행령 §167조의10\)/);
  assert.ok(!/시행령 §167조의3\)/.test(two));
  const three = alertText(ev("burdened-gift", 1, { donorHomes: 3 }));
  assert.match(three, /소득세법 §104⑦ · 시행령 §167조의3\)/);
  assert.match(ev("burdened-gift", 1).statutes.join("\n"), /제167조의10\(2주택 중과 범위\)·제167조의3\(3주택 이상 중과 범위\)/);
  assert.ok(!engine.includes("§167의3"), "옛 인용(§167의3 단독)");
});

test("tax-check-2#C16: 증여자 1세대 2주택 이상이면 시행령 §155 특례를 판정하지 않는다고 결과와 입력 칸에 밝힌다", () => {
  const two = ev("burdened-gift", 1).cautions.join("\n");
  assert.match(two, /일시적 2주택·상속·혼인·동거봉양 등 1세대 1주택 특례\(소득세법 제89조제1항제3호나목 · 시행령 제155조\)/);
  assert.match(two, /중과 제외\(시행령 제167조의10제1항제15호 · 제167조의3제1항제13호\)가 될 수 있으나 이 도구는 판정하지 않습니다/);
  assert.ok(!ev("burdened-gift", 0).cautions.join("\n").includes("제155조"), "1주택 결과에는 붙이지 않는다");
  assert.ok(!ev("burdened-gift", 2).cautions.join("\n").includes("제155조"), "상가 결과에는 붙이지 않는다");
  assert.match(hintOf("donorHomes"), /2주택 이상이면 일시적 2주택·상속·혼인·동거봉양 특례\(소득세법 시행령 §155\)는 판정하지 않고 비과세 없이 계산합니다/);
});

test("tax-check-2#C21: 중과 제외 칸이 주택 수에서 빠지는 주택과 중과 제외 주택을 안내한다", () => {
  const label = field("burdened-gift", "heavyTaxExempt").label;
  assert.match(label, /중과 제외 주택 해당 \(장기임대·상속 5년 내·일시적 2주택 등\)/);
  const hint = hintOf("heavyTaxExempt");
  for (const re of [/장기임대주택/, /상속 5년 내 주택/, /일시적 2주택 등 1세대 1주택 특례 주택/, /소형 신축·지방 미분양·인구감소지역 주택/, /수도권·광역시·특별자치시 밖 기준시가 3억 원 이하 등으로 주택 수에서 빠질 때는, 빼고 남는 주택이 이 주택 1채뿐이면 '예', 빼고도 2채 이상이면 '아니오'입니다/, /3주택에서 1채가 빠져 2주택이 되면 \+30%p가 아니라 \+20%p 중과이므로 상담으로 확인/, /소득세법 시행령 §167조의10① · §167조의3①/, /불확실해도 상담으로 확인하세요/]) assert.match(hint, re);
  assert.ok(!/민간매입임대 등 중과 제외 특례에 해당하면/.test(app));
  assert.ok(!/이하여서 주택 수에서 빠지면/.test(app), "남는 주택 수를 묻지 않는 옛 문구가 없다");
});

test("V-A1: 3주택에서 1채가 빠져 2주택이 되면 +20%p 중과이고, '예'를 고르면 중과가 통째로 빠져 세액이 크게 낮아진다", () => {
  // 소득세법 시행령 §167조의10①(제1호 주택은 주택 수에 넣지 않고 2개 소유 = 1세대 2주택) · 소득세법 §104⑦1호
  // 과표 577,500,000 × 62% − 35,940,000 = 322,110,000 · 지방 577,500,000 × 6.2% − 3,594,000 = 32,211,000 → 354,321,000
  assert.equal(val(ev("burdened-gift", 1, { donorHomes: 2, heavyTaxExempt: false }), "xfer.sale").totalTax, 354_321_000);
  // 보유 8년 장특공 16%: 과표 5.8억 × 84% − 250만 = 484,700,000 × 40% − 25,940,000 = 167,940,000 · 지방 16,794,000 → 184,734,000
  const exempt = val(ev("burdened-gift", 1, { donorHomes: 3, heavyTaxExempt: true }), "xfer.sale");
  assert.equal(exempt.heavyApplied, false);
  assert.equal(exempt.totalTax, 184_734_000);
});

test("V-A2: 두 안의 세율 종류가 갈려도 한쪽이 중과세율이면 경보에 2027년 가산세율 안내를 붙인다", () => {
  const mixedOf = (patch) => ev("burdened-gift", 1, patch).view.alerts.find((a) => a.title.startsWith("안별 양도세 적용 세율이 다릅니다"));
  const r = ev("burdened-gift", 1, { donorHomes: 3, holdingYears: 1 });
  const b = val(r, "xfer.burdened");
  const s = val(r, "xfer.sale");
  assert.equal(b.shortTermApplied, true);
  assert.equal(s.shortTermApplied, false);
  assert.equal(s.nationalTax, 577_500_000 * 0.72 - 35_940_000); // 42% + 30%p
  assert.ok(mixedOf({ donorHomes: 3, holdingYears: 1 }).body.endsWith(E.HEAVY_TAX_2027_NOTE));
  // 중과 제외를 고르면 두 안 모두 단기세율이라 이 경보도 2027년 안내도 없다
  assert.equal(mixedOf({ donorHomes: 3, holdingYears: 1, heavyTaxExempt: true }), undefined);
  assert.ok(!alertText(ev("burdened-gift", 1, { donorHomes: 3, holdingYears: 1, heavyTaxExempt: true })).includes("제104조제8항"));
});

/* ---------- 시뮬레이터 01: 장기보유특별공제 2028 ---------- */
test("tax-check-2#C24 · tax-check-2#C25 · tax-check-1#N1: 2028.1.1 장기보유특별공제 개편을 유의사항에 알리고 기준일 공제율은 그대로다", () => {
  for (const idx of [0, 1, 2]) {
    assert.match(ev("burdened-gift", idx).cautions.join("\n"), /2028\.1\.1 이후 양도분부터 주택의 장기보유특별공제는 거주기간 중심으로 바뀝니다\(소득세법 제95조, 2026\.12\.22 개정 — 1세대 1주택은 2028년 보유 최대 20% \+ 거주 최대 60%, 2029년부터 거주기간만 최대 80%\)\. 토지·상가는 6~30% 그대로\(비사업용 토지는 공제 배제\)이며, 이 도구는 기준일 공제율만 계산합니다\./);
  }
  // 기준일(소득세법 §95② 표): 1세대 1주택 보유 10년 40% + 거주 10년 40%, 그 밖 보유 10년 20%
  assert.equal(val(ev("burdened-gift", 0), "xfer.sale").ltRate, 0.8);
  assert.equal(val(ev("burdened-gift", 2), "xfer.sale").ltRate, 0.2);
});

/* ---------- 시뮬레이터 01: 그 밖의 문구 ---------- */
test("tax-check-2#C14: 취득가액을 확인할 수 없을 때 0이 아니라 매매사례가액·감정가액·환산취득가액 순으로 넣도록 안내한다", () => {
  const hint = hintOf("acqPrice");
  assert.match(hint, /확인할 수 없으면 0이 아니라 매매사례가액·감정가액·환산취득가액 순으로 넣습니다\(소득세법 §97①1호\)/);
  assert.ok(!/없으면 0을 직접 입력/.test(app));
});

test("tax-check-2#C31: '상가·토지'는 비사업용 토지·농지를 계산하지 않는다고 선택지·도움말·유의사항에 밝힌다", () => {
  const opt = field("burdened-gift", "assetType").options.find((o) => o.value === "상가·토지");
  assert.match(opt.label, /비사업용 토지·농지 제외/);
  assert.match(hintOf("assetType"), /비사업용 토지\(기본세율 \+10%p\)와 농지\(유상취득세 3%\)는 계산하지 않습니다/);
  const c = ev("burdened-gift", 2).cautions.join("\n");
  assert.match(c, /비사업용 토지\(기본세율 \+10%p, 소득세법 제104조제1항제8호\)와 농지\(유상취득세 3%, 지방세법 제11조제1항제7호가목\)는 계산하지 않습니다/);
  assert.ok(!ev("burdened-gift", 0).cautions.join("\n").includes("비사업용 토지(기본세율 +10%p"), "주택 결과에는 붙이지 않는다");
});

test("tax-check-2#C50: 생애최초 취득세 감면 한도는 200만 원, 소형 비아파트·인구감소지역 주택은 300만 원이고 2027년 확대분을 함께 적는다", () => {
  const t = alertText(ev("burdened-gift", 0));
  // 지특법 §36의3①1호 가~바목(2026-12-31 공포, 시행 이후 납세의무 성립분): 소형은 전용 60㎡와 취득가액 3억 원(수도권 6억 원)을 함께 갖춰야 하고, 인구감소지역·40세 미만은 면적·가액 조건이 없다
  assert.match(t, /생애최초 취득세 감면이 배제됩니다\. 감면 한도는 200만 원이고, 전용 60㎡ 이하이면서 취득가액 3억 원\(수도권 6억 원\) 이하인 아파트 외 공동주택·도시형 생활주택·다가구주택의 호수\(건축물대장에 호수별 전용면적이 구분된 경우\)와 인구감소지역 주택은 300만 원입니다\./);
  // 가~다목은 공동주택(아파트 제외)·도시형 생활주택·호수가 구분된 다가구주택만 들고, 일반 단독주택은 들지 않는다
  assert.match(t, /일반 단독주택은 이 소형주택에 들어가지 않습니다\./);
  assert.ok(!t.includes("이하인 비아파트"));
  assert.match(t, /2027\.1\.1 이후 취득은 오피스텔도 대상이며, 같은 면적·가액 요건을 갖추거나 인구감소지역에 있는 오피스텔과 40세 미만이 취득하는 주택·오피스텔도 한도가 300만 원입니다\./);
  assert.ok(!engine.includes("최대 200만 원"));
});

test("생애최초 감면: 받는 사람이 미성년이면 매매로 사도 감면 대상이 아니라고 적고, 성년이면 성년·국적·무주택 요건을 함께 적는다(지특법 §36의3① 단서)", () => {
  for (const rel of ["미성년직계비속", "조부모→미성년손자녀"]) for (const timing of ["기준일", "2027이후"]) {
    const t = alertText(ev("burdened-gift", 0, { relationship: rel, timing }));
    assert.match(t, /받는 사람이 미성년자이면 일반 유상매매\(③안\)로 사더라도 감면 대상이 아닙니다\./, rel);
    assert.ok(!/감면을 검토할 수 있습니다|감면 검토가 가능합니다/.test(t), rel);
  }
  const t = alertText(ev("burdened-gift", 0, { relationship: "성년직계비속" }));
  assert.match(t, /사는 사람이 성년인 대한민국 국민이고 본인과 배우자 모두 집을 소유한 적이 없는 등 요건을 갖추면, 일반 유상매매\(③안\)에서만 12억 이하 주택의 감면을 검토할 수 있습니다\./);
  assert.ok(!t.includes("감면 대상이 아닙니다"));
});

/* ---------- 시뮬레이터 01: 끝수 처리 ---------- */
test("tax-check-2#N2: 양도소득세·지방소득세는 각각 10원 미만을 버린다(국고금 관리법 §47① · 지방세기본법 §59)", () => {
  // 조정 2주택 부담부(채무 4억/시가 12억): 취득가 2억·경비 6,666,667 → 차익 193,333,333, 과표 190,833,333
  // 국세 190,833,333 × 58% − 19,940,000 = 90,743,333.14 → 90,743,330
  // 지방 190,833,333 × 5.8% − 1,994,000 = 9,074,333.314 → 9,074,330
  const x = val(ev("burdened-gift", 1), "xfer.burdened");
  assert.equal(x.taxBase, 190_833_333);
  const national = trunc10(190_833_333, 58, 100, 19_940_000n * 100n);
  const local = trunc10(190_833_333, 58, 1000, 19_940_000n * 100n);
  assert.equal(national, 90_743_330);
  assert.equal(local, 9_074_330);
  assert.equal(x.nationalTax, national);
  assert.equal(x.localTax, local);
  assert.equal(x.totalTax, 99_817_660); // 옛 값 99,817,667(세목별 원 단위 반올림)
  // 단기세율: 190,833,333 × 60% = 114,499,999.8 → 114,499,990 (반올림 114,500,000 아님), 지방 11,449,999.98 → 11,449,990
  const s = val(ev("burdened-gift", 1, { holdingYears: 1 }), "xfer.burdened");
  assert.equal(s.shortTermApplied, true);
  assert.equal(s.nationalTax, 114_499_990);
  assert.equal(s.localTax, 11_449_990);
});

test("tax-check-2#N2: 증여세 납부세액과 취득세·지방교육세·농어촌특별세는 세목별로 10원 미만을 버린다", () => {
  // 비주택 시가 123,456,789원 단순증여(성년 자녀 공제 5천만)
  const r = ev("burdened-gift", 2, { marketPrice: 123_456_789, acqPrice: 50_000_000, expenses: 0, debt: 0 });
  // 증여세: 과표 73,456,789 × 10% = 7,345,678.9, 신고세액공제 3% 후 7,125,308.533 → 7,125,300
  const g = val(r, "gift.simple");
  assert.equal(g.taxBase, 73_456_789);
  assert.equal(g.finalTax, trunc10(73_456_789, 10 * 97, 10000));
  assert.equal(g.finalTax, 7_125_300);
  // 무상취득: 취득세 3.5% 4,320,987.6 → 4,320,980 / 지방교육세 0.3% 370,370.3 → 370,370 / 농어촌특별세 0.2% 246,913.5 → 246,910
  const parts = [trunc10(123_456_789, 3500, 100000), trunc10(123_456_789, 300, 100000), trunc10(123_456_789, 200, 100000)];
  assert.deepEqual(parts, [4_320_980, 370_370, 246_910]);
  assert.equal(val(r, "acq.simple").total, 4_938_260); // 옛 값 4,938,272
  // 유상취득(일반양도): 취득세 4% 4,938,271.5 → 4,938,270 / 지방교육세 0.4% 493,827.1 → 493,820 / 농어촌특별세 0.2% 246,910
  assert.equal(val(r, "acq.sale").total, 4_938_270 + 493_820 + 246_910);
  assert.equal(val(r, "total.simple").total, 7_125_300 + 4_938_260);
});

test("tax-check-2#N2: 끝수가 없는 사례의 금액은 그대로이고, 세목별 세액은 항상 10원 단위다", () => {
  // 조정 1주택(15억·채무 5억) 대표 사례: 종전 고정값과 같다
  const r0 = ev("burdened-gift", 0);
  assert.equal(val(r0, "total.burdened").total, 273_262_600);
  assert.equal(val(r0, "total.simple").total, 464_400_000);
  assert.equal(val(r0, "total.sale").total, 52_783_500);
  for (const idx of [0, 1, 2]) {
    for (const debt of [123_456_789, 333_333_333, 77_777_777]) {
      const r = ev("burdened-gift", idx, { debt });
      for (const id of ["xfer.burdened", "xfer.sale"]) {
        if (r.items[id].status !== "ok") continue;
        assert.equal(val(r, id).nationalTax % 10, 0, `${idx} ${debt} ${id} 국세`);
        assert.equal(val(r, id).localTax % 10, 0, `${idx} ${debt} ${id} 지방소득세`);
      }
      for (const id of ["gift.burdened", "gift.simple"]) if (r.items[id].status === "ok") assert.equal(val(r, id).finalTax % 10, 0, `${idx} ${debt} ${id}`);
      for (const id of ["acq.burdened", "acq.simple", "acq.sale"]) if (r.items[id].status === "ok") assert.equal(val(r, id).total % 10, 0, `${idx} ${debt} ${id}`);
      assert.ok(!/undefined|NaN/.test(shownText(r)));
    }
  }
  assert.match(ev("burdened-gift", 0).statutes.join("\n"), /국고금 관리법 제47조제1항 · 지방세기본법 제59조\(세목별 세액의 10원 미만 버림\)/);
});

/* ---------- 2026-12-26 교차리뷰 지적 M1·F5 ---------- */
test("교차리뷰 M1: 배우자·미성년 자녀에게는 취득세 일시적 2주택(지방세법 시행령 §28조의5)을 적용하지 않는다", () => {
  // 조정 2주택 예시(12억·채무 4억), 기존 1주택 수증자. 중과 8.4%: 12억 × 8.4% = 100,800,000
  // 부담부증여: 채무 4억 × 8.4% = 33,600,000 + 증여분 8억 × 12.4% = 99,200,000 → 132,800,000 (house-tax-sim 과 같은 값)
  const spouse = { relationship: "배우자", doneePriorHomes: 1 };
  const temp = ev("burdened-gift", 1, { ...spouse, acqPaidHeavyExempt: "일시적2주택" });
  for (const id of ["acq.sale", "acq.burdened", "total.sale"]) assert.equal(temp.items[id].status, "need_input", id);
  assert.match(temp.items["acq.sale"].reason, /배우자는 주소가 달라도 항상 같은 1세대/);
  assert.equal(temp.items["total.simple"].status, "ok"); // 단순증여는 무상취득이라 그대로 계산
  const heavy = ev("burdened-gift", 1, { ...spouse, acqPaidHeavyExempt: "해당없음" });
  assert.equal(val(heavy, "acq.sale").total, 100_800_000);
  assert.equal(val(heavy, "acq.burdened").total, 132_800_000);
  const minor = ev("burdened-gift", 1, { relationship: "미성년직계비속", doneePriorHomes: 1, acqPaidHeavyExempt: "일시적2주택" });
  assert.equal(minor.items["acq.sale"].status, "out_of_scope");
  assert.match(minor.items["acq.sale"].reason, /미성년 자녀는 부모와 항상 같은 1세대/);
  // 성년 자녀는 별도 세대일 수 있어 그대로 계산하되, 별도 세대 전제를 밝힌다
  const adult = ev("burdened-gift", 1, { doneePriorHomes: 1, acqPaidHeavyExempt: "일시적2주택" });
  assert.equal(val(adult, "acq.sale").total, 39_600_000);
  assert.match(alertText(adult), /받는 사람이 주는 사람과 별도 세대라고 보고 계산했습니다/);
  assert.match(alertText(adult), /30세 미만 미혼 자녀는 따로 살아도 원칙적으로 부모와 같은 세대입니다/);
  // 지방세법 제21조제1항제3호(추징)는 2025.12.31 삭제 — 지금은 제20조제2항·시행령 제34조제9호의 60일 내 차액 신고
  assert.match(alertText(adult), /그 기간이 지난 날부터 60일 안에 8% 중과세율과의 차액을 신고·납부/);
  assert.doesNotMatch(alertText(adult), /차액 및 가산세가 추징/);
  // 지방세법 시행령 부칙(제36736호) 제2조제2항: 2026.8.26 이전 계약·계약금 지급분은 종전 규정(3년)
  assert.match(alertText(adult), /모두 조정대상지역이면 2년\) 이내에 종전 주택을 처분해야 합니다/);
  assert.match(alertText(adult), /종전 주택을 가진 상태에서 2026\.8\.26까지 신규 주택을 계약하고 계약금을 낸 사실이 증명되면 3년입니다/);
  // 재검토2 F5·M4: 지방세법 시행령 §28조의5①·② — 입주권·분양권이면 기산점과 처분 대상이 다르다
  assert.match(alertText(adult), /종전 자산이 입주권·분양권이면 그 권리에 따른 주택을 취득한 날부터 기간을 세고/);
  assert.match(alertText(adult), /신규 주택을 입주권·분양권으로 취득했으면 신규 주택을 처분해도 됩니다/);
  assert.match(hintOf("acqPaidHeavyExempt"), /배우자나 함께 사는 자녀처럼 주는 사람과 같은 세대이면 세대의 주택 수가 그대로여서 해당하지 않습니다/);
});

test("교차리뷰 F5: 중과 제외 도움말의 일시적 2주택에 보유 2년·거주 2년 요건을 적는다(소득세법 시행령 §167조의10①15호)", () => {
  const hint = hintOf("heavyTaxExempt");
  assert.match(hint, /보유 2년, 취득 당시 조정대상지역이면 보유 중 거주 2년까지 모두 채운 경우만/);
  assert.match(hint, /같은 세대원에게 넘기면 해당하지 않음, 시행령 §154① 단서 5호·§167조의10①15호/);
});

// 소득세법 시행령 §154① 단서 5호: 공고일 이전 계약·계약금 지급 + 계약금 지급일 현재 무주택 세대이면 거주기간의 제한을 받지 않는다
test("재검토 F2: 거주 2년 요건의 예외(공고 전 계약·무주택 세대)를 도움말과 결과에 적고, 그대로 고르면 비과세·중과 제외가 된다", () => {
  assert.match(hintOf("heavyTaxExempt"), /공고일 이전에 계약하고 계약금을 낸 사실이 증빙으로 확인되고 계약금을 낸 날 무주택 세대였거나, 상생임대주택 요건과 양도기한을 갖췄다면 거주 2년은 필요 없음\(시행령 §155조의3①\)/);
  assert.match(hintOf("regulatedAtAcquisition"), /계약금을 낸 날 무주택 세대였다면 거주요건이 없으므로 '아니오'를 고르세요\(소득세법 시행령 §154① 단서 5호\)/);
  // 1주택·보유 5·거주 0·취득 당시 조정: 비과세가 빠진 이유와 예외를 알린다
  const one = { donorHomes: 1, holdingYears: 5, residenceYears: 0, regulatedAtAcquisition: true };
  const short = ev("burdened-gift", 0, one);
  const tag = (r) => r.view.alerts.filter((a) => a.tag === "거주요건");
  assert.equal(tag(short).length, 1);
  assert.match(tag(short)[0].body, /계약금을 낸 날 무주택 세대였다면 거주요건이 없습니다\(같은 항 단서 5호\)/);
  assert.match(tag(short)[0].body, /상생임대주택 요건과 양도기한을 갖춘 경우에도 거주기간 제한을 받지 않지만\(같은 영 §155조의3①\)/); // 재검토2 F4
  assert.equal(val(short, "xfer.burdened").oneHomeExempt, false);
  const free = ev("burdened-gift", 0, { ...one, regulatedAtAcquisition: false });
  assert.equal(tag(free).length, 0);
  assert.equal(val(free, "xfer.burdened").oneHomeExempt, true);
  // 보유 2년도 모자라거나 거주 2년을 채웠으면 뜨지 않는다
  assert.equal(tag(ev("burdened-gift", 0, { ...one, holdingYears: 1 })).length, 0);
  assert.equal(tag(ev("burdened-gift", 0, { ...one, residenceYears: 2 })).length, 0);
  // 2주택(두 번째 예시)·보유 5·거주 0에서 중과 제외를 고르면 중과가 빠진다(양도세 354,321,000 → 200,475,000원)
  const two = { holdingYears: 5, residenceYears: 0 };
  assert.equal(val(ev("burdened-gift", 1, { ...two, heavyTaxExempt: false }), "xfer.sale").totalTax, 354_321_000);
  assert.equal(val(ev("burdened-gift", 1, { ...two, heavyTaxExempt: true }), "xfer.sale").totalTax, 200_475_000);
});

test("2027년 장기거주 1주택 기본공제 2,500만 원은 가족 사이의 이전에는 적용되지 않는다고 유의사항에 적는다", () => {
  const c = ev("burdened-gift", 0).cautions.find((x) => x.includes("2,500만 원"));
  assert.ok(c, "주택이면 유의사항이 있어야 한다");
  assert.match(c, /시행령이 정하는 특수관계인에게 양도하면 제외됩니다\(소득세법 제103조제1항 단서, 2026\.12\.22 개정\)/);
  assert.match(c, /가족 사이의 이전을 비교하므로 연 250만 원으로 계산합니다/);
  const land = E.TABS[0].presets.findIndex((p) => p.values.assetType === "상가·토지");
  if (land >= 0) assert.equal(ev("burdened-gift", land).cautions.find((x) => x.includes("2,500만 원")), undefined);
});
