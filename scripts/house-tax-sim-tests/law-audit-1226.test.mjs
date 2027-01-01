// 2026-12-26 법령 대조 지적 반영 시험 (house-tax-sim)
// 기대값은 엔진 코드가 아니라 조문에서 직접 손계산한 값이다.
//  - 소득세법 §55① 누진세율: 3억 초과 5억 이하 40% − 2,594만, 1.5억 초과 3억 이하 38% − 1,994만,
//    5억 초과 10억 이하 42% − 3,594만, 1,400만 초과 5,000만 이하 15% − 126만
//  - 소득세법 §103① 기본공제 250만 원, §104⑦ 조정대상지역 2주택 +20%p(장기보유특별공제 배제 §95②)
//  - 지방세법 §103조의3 개인지방소득세 = 국세의 10%
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const toolDir = path.resolve(here, "../../house-tax-sim");
const { calculateHouseTax, validateHouseTaxInput, PRESETS, ENGINE_VERSION } = await import(
  path.join(toolDir, "calc-engine.js")
);
const engineSrc = readFileSync(path.join(toolDir, "calc-engine.js"), "utf8");
const uiSrc = readFileSync(path.join(toolDir, "ui.js"), "utf8");
const html = readFileSync(path.join(toolDir, "index.html"), "utf8");

const base = {
  marketPrice: 500_000_000, assessedValue: 350_000_000, acqPrice: 400_000_000, expenses: 0, debt: 0,
  relationship: "non_relative", priorDeductionUsed: 0, marriageChildbirthDeduction: false, applyFilingCredit: true,
  regulatedZone: false, regulatedAtAcq: false, over85Sqm: false, donorHomes: 2, donorTempTwoHome: false,
  cgtHeavyExempt: false, holdingYears: 5, residenceYears: 0, acquirerPriorHomes: 0, acquirerTempTwoHome: false,
  priorHomeRegulated: false, debtAssumptionProven: true, acquirerDebtProof: true,
};
const P = Object.fromEntries(PRESETS.map((p) => [p.id, p.input]));
const run = (input) => {
  const r = calculateHouseTax(input);
  assert.equal(r.valid, true, JSON.stringify(r.errors));
  return r;
};
const tags = (r) => r.warnings.map((w) => w.tag);
const warn = (r, tag) => r.warnings.filter((w) => w.tag === tag);
const allWarnText = (r) => r.warnings.map((w) => `${w.title} ${w.body}`).join("\n");

// ───────────────────────── N3: 일시적 2주택 + §154① 요건 미충족 → 중과 ─────────────────────────
const n3 = {
  ...base, donorHomes: 2, donorTempTwoHome: true, regulatedZone: true, regulatedAtAcq: true,
  marketPrice: 1_000_000_000, acqPrice: 600_000_000, assessedValue: 700_000_000, holdingYears: 5, residenceYears: 0,
};

test("house-tax-sim#N3 일시적 2주택을 골라도 거주 2년 요건을 못 채운 조정 2주택은 +20%p 중과", () => {
  // 차익 4억, 중과라 장기보유특별공제 0 → 과표 4억 − 250만 = 397,500,000
  // 기본세율 397,500,000 × 40% − 25,940,000 = 133,060,000, 가산 397,500,000 × 20% = 79,500,000
  const c = run(n3).strategies.sale.cgt;
  assert.equal(c.oneHomeExempt, false);
  assert.equal(c.heavyApplied, true);
  assert.equal(c.heavyAddRatePct, 20);
  assert.equal(c.ltRatePct, 0);
  assert.equal(c.taxBase, 397_500_000);
  assert.equal(c.nationalTax, 212_560_000);
  assert.equal(c.localIncomeTax, 21_256_000);
  assert.equal(c.totalCgt, 233_816_000);
});

test("house-tax-sim#N3 같은 입력에서 일시적 2주택을 끈 결과와 같다", () => {
  const on = run(n3).strategies.sale.cgt;
  const off = run({ ...n3, donorTempTwoHome: false }).strategies.sale.cgt;
  assert.equal(on.totalCgt, off.totalCgt);
});

test("house-tax-sim#N3 요건을 채운 일시적 2주택(거주 2년 / 취득 당시 비조정)은 12억 이하 비과세 그대로", () => {
  assert.equal(run({ ...n3, residenceYears: 2 }).strategies.sale.cgt.totalCgt, 0);
  assert.equal(run({ ...n3, regulatedAtAcq: false }).strategies.sale.cgt.totalCgt, 0);
});

test("house-tax-sim#N3 비조정지역이면 요건 미충족이어도 중과 없이 일반세율 + 표1 10%", () => {
  // 차익 4억 − 표1 10%(보유 5년) 4,000만 = 3.6억 − 250만 = 357,500,000 → × 40% − 25,940,000 = 117,060,000
  const c = run({ ...n3, regulatedZone: false }).strategies.sale.cgt;
  assert.equal(c.heavyApplied, false);
  assert.equal(c.ltRatePct, 10);
  assert.equal(c.nationalTax, 117_060_000);
});

test("house-tax-sim#N3 요건 미충족 중과라도 중과배제 주택을 고르면 일반세율", () => {
  const c = run({ ...n3, cgtHeavyExempt: true }).strategies.sale.cgt;
  assert.equal(c.heavyApplied, false);
  assert.equal(c.nationalTax, 117_060_000);
});

test("house-tax-sim#N3 요건 미충족 경고가 뜨고, 요건을 채우면 뜨지 않는다", () => {
  const r = run(n3);
  assert.equal(warn(r, "특례요건").length, 1);
  assert.match(warn(r, "특례요건")[0].body, /중과/);
  assert.ok(tags(r).includes("양도중과"));
  assert.equal(warn(run({ ...n3, residenceYears: 2 }), "특례요건").length, 0);
});

test("house-tax-sim#N3 화면 안내와 조문 목록에 요건이 적혀 있다", () => {
  assert.match(html, /보유 2년\(취득 당시 조정대상지역이면 원칙적으로 거주 2년\) 요건을 못 채우면 비과세와 중과 제외 모두 적용되지 않습니다/);
  assert.match(uiSrc, /일시적 2주택은 제154조제1항 요건을 채운 주택만 중과 제외/);
});

// ───────────────────────── C19: 같은 세대원에게 넘기면 일시적 2주택 특례 없음 ─────────────────────────
const c19 = {
  ...base, relationship: "lineal_ascendant_adult", donorHomes: 2, donorTempTwoHome: true, regulatedZone: true,
  regulatedAtAcq: false, marketPrice: 1_000_000_000, acqPrice: 600_000_000, assessedValue: 700_000_000,
  debt: 400_000_000, holdingYears: 5, residenceYears: 0, priorHomeRegulated: true,
};

test("house-tax-sim#C19 별도 세대 성년 자녀(기본값)는 일시적 2주택 비과세 그대로", () => {
  const r = run(c19);
  assert.equal(r.strategies.sale.cgt.totalCgt, 0);
  assert.equal(r.strategies.burdened.cgt.totalCgt, 0);
  assert.equal(r.input.recipientSameHousehold, false);
  // 같은 세대이면 적용되지 않는다는 경고는 가족에게 넘길 때 항상 띄운다
  assert.equal(warn(r, "세대확인").length, 1);
  assert.match(warn(r, "세대확인")[0].body, /같은 세대원에게 넘기면 일시적 2주택 비과세가 적용되지 않으니/);
});

test("house-tax-sim#C19 같은 세대 성년 자녀이면 특례를 빼고 조정 2주택 중과로 계산", () => {
  const r = run({ ...c19, recipientSameHousehold: true });
  // A안: 과표 397,500,000 → 133,060,000 + 79,500,000 = 212,560,000, 지방 21,256,000
  assert.equal(r.strategies.sale.cgt.nationalTax, 212_560_000);
  assert.equal(r.strategies.sale.cgt.totalCgt, 233_816_000);
  // C안: 양도가액 4억, 취득가 6억 × 4/10 = 2.4억, 차익 1.6억, 과표 157,500,000
  //      157,500,000 × 38% − 19,940,000 = 39,910,000, 가산 157,500,000 × 20% = 31,500,000 → 71,410,000, 지방 7,141,000
  assert.equal(r.strategies.burdened.cgt.taxBase, 157_500_000);
  assert.equal(r.strategies.burdened.cgt.nationalTax, 71_410_000);
  assert.equal(r.strategies.burdened.cgt.totalCgt, 78_551_000);
  const w = warn(r, "특례배제");
  assert.equal(w.length, 1);
  assert.match(w[0].title, /같은 세대원에게 이전/);
  assert.equal(warn(r, "세대확인").length, 0);
});

test("house-tax-sim#C19 친족 외 타인은 세대 구성원이 될 수 없어 입력을 무시한다", () => {
  const a = run({ ...c19, relationship: "non_relative", recipientSameHousehold: true });
  const b = run({ ...c19, relationship: "non_relative" });
  assert.equal(a.strategies.sale.cgt.totalCgt, 0);
  assert.equal(a.strategies.sale.totalTax, b.strategies.sale.totalTax);
  assert.equal(warn(a, "세대확인").length, 0);
});

test("house-tax-sim#C19 같은 세대 여부는 선택 입력이고 boolean 만 받는다", () => {
  assert.equal(validateHouseTaxInput({ ...c19 }).valid, true);
  assert.equal(validateHouseTaxInput({ ...c19, recipientSameHousehold: "true" }).valid, false);
  // 일시적 2주택을 고르지 않았으면 결과에 영향이 없다
  const a = run({ ...P["regulated-2home-trap"], recipientSameHousehold: true });
  const b = run(P["regulated-2home-trap"]);
  assert.equal(a.strategies.sale.totalTax, b.strategies.sale.totalTax);
  assert.equal(a.strategies.burdened.totalTax, b.strategies.burdened.totalTax);
});

test("house-tax-sim#C19 화면에 같은 세대 선택 칸이 있고 ui.js 가 엔진으로 넘긴다", () => {
  assert.match(html, /id="grp-recipientSameHousehold"[^>]*hidden/);
  assert.match(html, /id="seg-recipientSameHousehold"/);
  assert.match(html, /같은 세대원에게 넘기면 세대의 2주택 상태가 그대로여서 일시적 2주택 비과세가 적용되지 않습니다/);
  assert.match(uiSrc, /recipientSameHousehold: effSameHousehold/);
  assert.match(uiSrc, /bindSegGroup\("seg-recipientSameHousehold"/);
});

// ── 확인자 지적 V1: 미성년 자녀는 같은 세대가 기본값(소득세법 §88 6호·시행령 §152조의3 3호 단서) ──
// 조정 2주택(+20%p, 장기보유특별공제 0), 시가 8억·취득 3억·채무 3억, 보유 5·거주 3
//  A안: 차익 5억 − 250만 = 497,500,000 → ×40% − 25,940,000 = 173,060,000, 가산 ×20% = 99,500,000
//       국세 272,560,000 + 지방 27,256,000 = 299,816,000
//  C안: 양도가액 3억, 취득가 3억 × 3/8 = 112,500,000, 차익 187,500,000 − 250만 = 185,000,000
//       ×38% − 19,940,000 = 50,360,000, 가산 37,000,000 → 국세 87,360,000 + 지방 8,736,000 = 96,096,000
const minorTemp = {
  ...base, relationship: "lineal_ascendant_minor", donorHomes: 2, donorTempTwoHome: true, regulatedZone: true,
  regulatedAtAcq: true, marketPrice: 800_000_000, assessedValue: 560_000_000, acqPrice: 300_000_000,
  debt: 300_000_000, holdingYears: 5, residenceYears: 3, priorHomeRegulated: true,
};

test("house-tax-sim#C19(V1) 미성년 자녀는 입력이 없으면 같은 세대로 보고 일시적 2주택 특례를 뺀다", () => {
  const r = run(minorTemp);
  assert.equal(r.input.recipientSameHousehold, true);
  assert.equal(r.strategies.sale.cgt.nationalTax, 272_560_000);
  assert.equal(r.strategies.sale.cgt.totalCgt, 299_816_000);
  assert.equal(r.strategies.burdened.cgt.taxBase, 185_000_000);
  assert.equal(r.strategies.burdened.cgt.totalCgt, 96_096_000);
  // '같은 세대'를 직접 고른 결과와 같다
  const same = run({ ...minorTemp, recipientSameHousehold: true });
  assert.equal(same.strategies.sale.totalTax, r.strategies.sale.totalTax);
  assert.equal(same.strategies.burdened.totalTax, r.strategies.burdened.totalTax);
  assert.equal(same.comparison.bestLabel, r.comparison.bestLabel);
});

test("house-tax-sim#C19(V1) 미성년 자녀 기본 결과에는 '별도 세대로 계산' 경고가 없고 경고끼리 어긋나지 않는다", () => {
  const r = run(minorTemp);
  assert.equal(warn(r, "세대확인").length, 0);
  const w = warn(r, "특례배제");
  assert.equal(w.length, 1);
  assert.match(w[0].title, /같은 세대원에게 이전/);
  assert.match(w[0].body, /미성년 자녀는 따로 1세대를 구성할 수 없어 같은 세대로 보았습니다\(소득세법 시행령 §152조의3\)/);
  assert.match(w[0].body, /양도·증여자와 세대가 다르면 '별도 세대'를 선택/);
  // 미성년세대 경고(취득세 주택 수 합산)는 그대로 함께 뜨고, 취득세 안내는 한 곳에만 둔다
  assert.equal(warn(r, "미성년세대").length, 1);
  assert.doesNotMatch(w[0].body, /취득세 주택 수도/);
  assert.doesNotMatch(allWarnText(r), /별도 세대라고 보고 계산했습니다/);
});

test("house-tax-sim#C19(V1) 미성년 자녀라도 '별도 세대'를 직접 고르면(조부모가 따로 사는 손자녀 등) 특례를 적용하고 그 전제를 알린다", () => {
  const r = run({ ...minorTemp, recipientSameHousehold: false });
  assert.equal(r.input.recipientSameHousehold, false);
  assert.equal(r.strategies.sale.cgt.totalCgt, 0);
  assert.equal(r.strategies.burdened.cgt.totalCgt, 0);
  const w = warn(r, "세대확인");
  assert.equal(w.length, 1);
  assert.match(w[0].body, /받는 미성년 자녀가 양도·증여자와 별도 세대라고 보고 계산했습니다/);
  assert.match(w[0].body, /조부모가 따로 사는 손자녀에게 넘기는 경우처럼/);
  assert.match(w[0].body, /부모가 함께 사는 자녀에게 넘기는 경우에는 '같은 세대'를 선택/);
  assert.equal(warn(r, "특례배제").length, 0);
});

test("house-tax-sim#C19(V1) 기본값은 미성년 자녀만 바뀐다(성년 자녀·기타 친족은 별도 세대, 일시적 2주택이 아니면 금액 그대로)", () => {
  for (const relationship of ["lineal_ascendant_adult", "lineal_descendant", "other_relative"]) {
    const r = run({ ...minorTemp, relationship });
    assert.equal(r.input.recipientSameHousehold, false, relationship);
    assert.equal(r.strategies.sale.cgt.totalCgt, 0, relationship);
  }
  const a = run({ ...minorTemp, donorTempTwoHome: false });
  const b = run({ ...minorTemp, donorTempTwoHome: false, recipientSameHousehold: false });
  assert.equal(a.strategies.sale.totalTax, b.strategies.sale.totalTax);
  assert.equal(a.strategies.burdened.totalTax, b.strategies.burdened.totalTax);
  assert.equal(warn(a, "특례배제").length, 0);
});

test("house-tax-sim#C19(V1) 화면 안내에 미성년 자녀 기본값이 적혀 있고 ui.js 가 관계에 따라 기본값을 맞춘다", () => {
  assert.match(html, /미성년 자녀는 따로 1세대를 구성할 수 없어 '같은 세대'가 기본이며/);
  assert.match(uiSrc, /function syncSameHouseholdDefault\(\)/);
  assert.match(uiSrc, /addEventListener\("change", \(\) => \{\s*syncSameHouseholdDefault\(\);/);
});

// ── 확인자 지적 V2: 같은 세대 선택 시 취득세 주택 수 점검 안내(지방세법 시행령 §28조의3①·§28조의4) ──
//  취득자 기존 0주택: 8억 → 표준세율 (8억 × 2/3억 − 3)% = 2.33%, 18,640,000 + 지방교육세 0.233% 1,864,000 = 20,504,000
//  취득자 기존 1주택(조정대상지역 2주택째): 8% + 지방교육세 0.4% = 8.4% → 67,200,000 (85㎡ 이하 농어촌특별세 비과세)
const adultSame = { ...minorTemp, relationship: "lineal_ascendant_adult", recipientSameHousehold: true };

test("house-tax-sim#C19(V2) 같은 세대인데 취득자 기존 주택 수가 양도자 세대의 남은 주택보다 적으면 확인 안내를 덧붙인다", () => {
  const r0 = run({ ...adultSame, acquirerPriorHomes: 0 });
  assert.equal(r0.strategies.sale.acquisition.totalAcqTax, 20_504_000);
  const w0 = warn(r0, "특례배제");
  assert.equal(w0.length, 1);
  assert.match(w0[0].body, /취득세 주택 수도 취득자의 1세대\(원칙적으로 세대별 주민등록표에 함께 적힌 가족\) 기준으로 세므로/);
  assert.match(w0[0].body, /양도자 세대가 계속 보유하는 1주택을 넣었는지 확인해 주세요\(지방세법 시행령 §28조의3①·§28조의4\)/);
  // 계산은 입력대로 둔다(자동으로 바꾸지 않는다)
  assert.equal(r0.input.acquirerPriorHomes, 0);
  const other = warn(run({ ...adultSame, relationship: "other_relative", acquirerPriorHomes: 0 }), "특례배제");
  assert.match(other[0].body, /취득세 주택 수도/);
});

test("house-tax-sim#C19(V2) 취득자 기존 주택 수를 맞게 넣었거나 별도 세대이면 안내가 없다", () => {
  const r1 = run({ ...adultSame, acquirerPriorHomes: 1 });
  assert.equal(r1.strategies.sale.acquisition.totalAcqTax, 67_200_000);
  assert.doesNotMatch(warn(r1, "특례배제")[0].body, /취득세 주택 수도/);
  assert.doesNotMatch(warn(run({ ...adultSame, acquirerPriorHomes: 2 }), "특례배제")[0].body, /취득세 주택 수도/);
  const sep = run({ ...adultSame, recipientSameHousehold: false, acquirerPriorHomes: 0 });
  assert.doesNotMatch(allWarnText(sep), /취득세 주택 수도/);
});

// ───────────────────────── C8: 2027년 양도분 중과 가산세율 인하(계산은 그대로, 안내) ─────────────────────────
const C8_PHRASES = [/2026\.5\.10~12\.31 양도분 중 2027\.1\.1 이후 예정·확정신고분 포함/, /\+5%p\(입주권·분양권을 합쳐 3주택 이상이면 \+10%p\)/, /\+10%p\(\+15%p\)/, /소득세법 제104조제8항, 2026\.12\.22 개정/];

const LOCAL_PHRASE = /개인지방소득세 가산세율도 지방세법 시행령이 정하는 주택이면 2027년 양도분\(2026\.5\.10~12\.31 양도분 중 2027\.1\.1 이후 예정·확정신고분 포함\)은 \+0\.5%p\(입주권·분양권을 합쳐 3주택 이상이면 \+1%p\), 2028년 양도분은 \+1%p\(\+1\.5%p\)로 낮아집니다\(지방세법 제103조의3제11항·부칙 제10조, 2026\.12\.31 개정\)\. 보유 2년 미만이면 낮아진 중과세율로 계산한 세액과 단기세율\(양도소득세 60%·70%, 지방소득세 6%·7%\)로 계산한 세액 중 큰 금액을 내므로 세금이 줄지 않을 수 있습니다\(소득세법 제104조제9항, 지방세법 제103조의3제12항\)\./;

test("house-tax-sim#C8 2026년 양도 계산(+20%p·+30%p)은 그대로", () => {
  // 조정 2주택 12억·취득 6억·경비 2천만: 차익 5.8억, 과표 577,500,000
  // 577,500,000 × 42% − 35,940,000 = 206,610,000, 가산 20% 115,500,000 → 322,110,000
  const two = run(P["regulated-2home-trap"]).strategies.sale.cgt;
  assert.equal(two.nationalTax, 322_110_000);
  // 3주택: 가산 30% 173,250,000 → 379,860,000
  const three = run({ ...P["regulated-2home-trap"], donorHomes: 3 }).strategies.sale.cgt;
  assert.equal(three.heavyAddRatePct, 30);
  assert.equal(three.nationalTax, 379_860_000);
});

test("house-tax-sim#C8 중과가 적용된 결과의 경고에 2027년 개정 안내가 들어 있다", () => {
  const w = warn(run(P["regulated-2home-trap"]), "양도중과");
  assert.equal(w.length, 1);
  for (const re of C8_PHRASES) assert.match(w[0].body, re);
  assert.match(w[0].body, /대상 주택 범위는 시행령 확정 뒤 반영/);
  assert.match(w[0].body, LOCAL_PHRASE);
  for (const src of [engineSrc, uiSrc, html]) assert.ok(!/지방세법 개정 확인|개정 여부도 별도 확인/.test(src));
});

test("house-tax-sim#C8 메타 설명·JSON-LD·면책 고지·유의사항에 2027년 개정 안내가 있다", () => {
  const metas = [...html.matchAll(/<meta (?:name|property)="(?:og:)?description" content="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(metas.length, 2);
  for (const m of metas) assert.match(m, /2027년 양도분은 시행령이 정하는 주택 \+5·10%p로 인하 예정/);
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const faq = ld["@graph"].find((g) => g["@type"] === "FAQPage").mainEntity;
  for (const re of C8_PHRASES) assert.match(faq[0].acceptedAnswer.text, re);
  const disclaimer = html.match(/<aside class="disclaimer-box"[\s\S]*?<\/aside>/)[0];
  for (const re of C8_PHRASES) assert.match(disclaimer, re);
  // 지방세법 §103조의3⑪(2026-12-31 공포): 국세 가산세율의 10분의 1
  assert.match(faq[0].acceptedAnswer.text, LOCAL_PHRASE);
  assert.match(disclaimer, LOCAL_PHRASE);
  assert.match(uiSrc, /개인지방소득세는 지방세법 시행령이 정하는 주택이면 같은 양도분이 \+0\.5%p\(\+1%p\), 2028년 양도분이 \+1%p\(\+1\.5%p\)로 지방세법 제103조의3제11항·부칙 제10조/);
  for (const re of C8_PHRASES.slice(0, 3)) assert.match(uiSrc, re);
});

test("house-tax-sim#C8 보유 2년 미만 비교과세 근거를 제104조제9항으로 안내한다", () => {
  const r = run({ ...base, holdingYears: 1, regulatedZone: true, donorHomes: 3 });
  const w = warn(r, "단기보유");
  assert.equal(w.length, 1);
  assert.match(w[0].body, /제104조제7항 후단이며 2027\.1\.1부터 같은 조 제9항/);
  assert.match(uiSrc, /2027\.1\.1부터 제8항 대상 주택 가산세율 인하·제9항 보유 2년 미만 비교과세/);
});

// ───────────────────────── C12: 2027.1.1 이후 장기거주주택 기본공제 2,500만 원(안내) ─────────────────────────
const c12 = {
  ...base, donorHomes: 1, marketPrice: 1_500_000_000, acqPrice: 700_000_000, assessedValue: 1_000_000_000,
  holdingYears: 10, residenceYears: 10,
};

test("house-tax-sim#C12 2026년 양도 계산(기본공제 250만 원)은 그대로이고 2027년 안내가 뜬다", () => {
  // 차익 8억 × (15억 − 12억)/15억 = 1.6억, 표2 80% 공제 후 3,200만 − 250만 = 2,950만
  // 2,950만 × 15% − 126만 = 3,165,000, 지방 316,500
  const r = run(c12);
  assert.equal(r.strategies.sale.cgt.basicDeduction, 2_500_000);
  assert.equal(r.strategies.sale.cgt.totalCgt, 3_481_500);
  const w = warn(r, "기본공제");
  assert.equal(w.length, 1);
  assert.match(w[0].title, /2027\.1\.1 이후 양도하면 장기거주주택 기본공제 2,500만 원/);
  assert.match(w[0].body, /10년 이상 거주하고 양도가액이 30억 원 이하/);
  assert.match(w[0].body, /특수관계인이 아닌 사람/);
});

test("house-tax-sim#C12 거주 10년 미만·30억 초과·가족 양도·다주택에는 안내가 뜨지 않는다", () => {
  assert.equal(warn(run({ ...c12, residenceYears: 9 }), "기본공제").length, 0);
  assert.equal(warn(run({ ...c12, marketPrice: 3_100_000_000, acqPrice: 1_000_000_000, assessedValue: 2_000_000_000 }), "기본공제").length, 0);
  assert.equal(warn(run({ ...c12, marketPrice: 3_000_000_000 }), "기본공제").length, 1); // 30억 이하
  assert.equal(warn(run({ ...c12, relationship: "lineal_ascendant_adult" }), "기본공제").length, 0);
  assert.equal(warn(run({ ...c12, donorHomes: 2 }), "기본공제").length, 0);
  // 일시적 2주택은 시행령 확정 전이라 안내하지 않는다(양도세 계산은 12억 초과분 과세 그대로)
  const temp2 = run({ ...c12, donorHomes: 2, donorTempTwoHome: true });
  assert.equal(temp2.strategies.sale.cgt.totalCgt, 3_481_500);
  assert.equal(warn(temp2, "기본공제").length, 0);
});

test("house-tax-sim#C12 조문 목록·유의사항·면책 고지에 적용 시점이 적혀 있다", () => {
  assert.match(uiSrc, /제103조\(기본공제 250만 원, 2027\.1\.1 이후 양도하는 장기거주주택은 2,500만 원\)/);
  assert.match(uiSrc, /기본공제가 2,500만 원입니다\(제103조제1항 단서\. 기준 연도를 2027년으로 고르면 일반양도\(A안\)에 반영하고, 가산세율 인하는 반영하지 않습니다\)/);
  assert.match(html, /양도소득 기본공제가 250만 원에서 2,500만 원으로 늘고\(제103조제1항 단서\)/);
});

test("house-tax-sim 안내 문구와 계산이 같다: 2027년을 고르면 기본공제 2,500만 원만 반영하고 가산세율은 인하 전 그대로", () => {
  const one = { ...base, donorHomes: 1, residenceYears: 10, holdingYears: 10, marketPrice: 1_500_000_000, acqPrice: 500_000_000, saleToNonRelatedParty: true };
  assert.equal(run({ ...one, transferYear: 2026 }).strategies.sale.cgt.basicDeduction, 2_500_000);
  assert.equal(run({ ...one, transferYear: 2027 }).strategies.sale.cgt.basicDeduction, 25_000_000);
  // 조정 2주택 10억·취득 5억·보유 5년: 과표 497,500,000 × (40% + 20%) − 25,940,000 = 272,560,000(2027년을 골라도 인하 전 가산세율)
  const two = { ...base, donorHomes: 2, regulatedZone: true, regulatedAtAcq: true, marketPrice: 1_000_000_000, acqPrice: 500_000_000, assessedValue: 700_000_000, saleToNonRelatedParty: true };
  for (const transferYear of [2026, 2027]) assert.equal(run({ ...two, transferYear }).strategies.sale.cgt.nationalTax, 272_560_000);
  assert.match(html, /이 가운데 장기거주 1주택 기본공제 2,500만 원만 기준 연도를 2027년으로 고를 때 \(A\) 일반양도에 반영하고, 가산세율 인하와 2028년 장기거주 소득공제는 계산에 반영되어 있지 않습니다\./);
  for (const s of [html, uiSrc]) assert.ok(!/본 계산은 2026년 양도 기준입니다|이 세 가지는 계산에 반영되어 있지 않습니다/.test(s));
});

// ───────────────────────── N1: 2028.1.1 이후 장기거주 소득공제(안내) ─────────────────────────
test("house-tax-sim#N1 2027년까지 양도분 계산(표1 최대 30%)은 그대로", () => {
  // 비조정 2주택 10억·취득 5억·보유 16년: 차익 5억 − 30% = 3.5억 − 250만 = 347,500,000 → × 40% − 25,940,000 = 113,060,000
  const c = run({ ...base, marketPrice: 1_000_000_000, acqPrice: 500_000_000, assessedValue: 700_000_000, holdingYears: 16 }).strategies.sale.cgt;
  assert.equal(c.ltRatePct, 30);
  assert.equal(c.nationalTax, 113_060_000);
});

test("house-tax-sim#N1 유의사항·조문 목록·면책 고지에 2028년 개편 안내가 있다", () => {
  assert.match(uiSrc, /2028\.1\.1 이후 양도하는 주택은 장기보유특별공제가 장기거주 소득공제로 바뀝니다\(소득세법 제95조\)/);
  assert.match(uiSrc, /보유\(최대 15%\)와 거주\(최대 30%\) 중 높은 공제율/);
  assert.match(uiSrc, /보유\(최대 20%\)와 거주\(최대 60%\)의 합계/);
  assert.match(uiSrc, /2029년부터는 거주기간만으로 계산합니다\(일반 주택 최대 30%, 1세대 1주택 최대 80%, 공제 한도 10억 원·2028년은 20억 원\)/);
  assert.match(uiSrc, /표1 최대 30%·표2 최대 80%, 2027\.12\.31까지 양도분/);
  assert.match(html, /2028\.1\.1 이후 양도하는 주택은 장기보유특별공제가 거주기간 중심의 장기거주 소득공제로 바뀝니다\(제95조\)/);
});

// ───────────────────────── N2: 시가표준액 1억 원 이하 주택 증여 과세표준 선택(안내) ─────────────────────────
const n2 = { ...base, relationship: "lineal_ascendant_adult", marketPrice: 150_000_000, assessedValue: 90_000_000, acqPrice: 100_000_000 };

test("house-tax-sim#N2 계산은 시가 기준 그대로이고 시가표준액 선택 안내가 뜬다", () => {
  // 1.5억 × (3.5% + 지방교육세 0.3%) = 5,250,000 + 450,000
  const r = run(n2);
  assert.equal(r.strategies.gift.acquisition.totalAcqTax, 5_700_000);
  const w = warn(r, "과세표준");
  assert.equal(w.length, 1);
  assert.match(w[0].body, /시가인정액과 시가표준액 중 납세자가 정하는 가액/);
  assert.match(w[0].body, /이 계산은 시가\(시가인정액\)를 기준/);
});

test("house-tax-sim#N2 시가표준액 1억 원까지 안내, 1억 1원부터·미입력(0)은 안내 없음", () => {
  assert.equal(warn(run({ ...n2, assessedValue: 100_000_000 }), "과세표준").length, 1);
  assert.equal(warn(run({ ...n2, assessedValue: 100_000_001 }), "과세표준").length, 0);
  assert.equal(warn(run({ ...n2, assessedValue: 0 }), "과세표준").length, 0);
  // 시가표준액이 시가 이상이면 고를 실익이 없어 안내하지 않는다
  assert.equal(warn(run({ ...n2, marketPrice: 90_000_000, acqPrice: 80_000_000 }), "과세표준").length, 0);
});

test("house-tax-sim#N2 입력 칸 안내와 조문 목록에 선택 규정이 적혀 있다", () => {
  assert.match(html, /1억 원 이하 주택은 증여 취득세를 시가표준액으로 신고할 수 있으나 이 계산은 시가 기준입니다\(§10조의2②\)/);
  assert.match(uiSrc, /제10조의2\(무상취득 시가인정액, 시가표준액 1억 원 이하 주택은 시가표준액 선택 가능/);
});

// ───────────────────────── C16: 처분기한 2년/3년 안내 ─────────────────────────
test("house-tax-sim#C16 양도자 쪽 처분기한은 입력으로 단정하지 않는다", () => {
  // 양도자만 일시적 2주택: 현재 조정대상지역 + '종전주택 조정' 입력이 켜져 있어도 2년으로 단정하지 않는다
  const r = run({ ...n3, residenceYears: 2, priorHomeRegulated: true });
  const w = warn(r, "처분기한");
  assert.equal(w.length, 1);
  assert.doesNotMatch(w[0].title, /처분기한 [23]년 확인/);
  assert.match(w[0].body, /양도세는 신규 주택 취득일 현재 기준/);
  assert.match(w[0].body, /양도자 쪽과 취득자 쪽을 따로 판정/);
  assert.match(w[0].body, /양도자 쪽은 이 주택이 종전주택이므로/);
  assert.doesNotMatch(w[0].body, /취득자 쪽은 입력대로라면/);
  assert.match(w[0].body, /2026\.8\.3 이전 취득·계약금 지급분/);
  assert.match(w[0].body, /취득세는 종전주택을 가진 상태에서 2026\.8\.26까지 신규 주택을 계약하고 계약금을 낸 사실이 증명되는 경우가 3년/);
  assert.doesNotMatch(w[0].body, /입주권·분양권/); // 취득자 쪽 특례가 없으면 취득세 권리 예외는 적지 않는다
});

test("house-tax-sim#C16(V3) 3년이 유지되는 경우를 '공고일 이전 취득 또는 계약 + 계약금 지급'으로 적는다", () => {
  // 소득세법 시행령 §155①1호 괄호: 조정대상지역의 공고가 있은 날 이전에 취득하거나 매매계약을 체결하고 계약금을 지급한 경우는 제외
  const body = warn(run({ ...n3, residenceYears: 2 }), "처분기한")[0].body;
  assert.match(body, /양도세는 조정대상지역 공고일 이전에 신규 주택을 취득했거나 계약하고 계약금을 지급한 경우와 2026\.8\.3 이전 취득·계약금 지급분이/);
  assert.doesNotMatch(body, /공고 전에/);
  assert.doesNotMatch(body, /취득·계약한 경우/);
  assert.doesNotMatch(engineSrc, /조정대상지역 공고 전에/);
});

test("house-tax-sim#C16 취득자 쪽은 종전주택 지역 입력으로 2년/3년을 가늠한다", () => {
  const acq = { ...base, relationship: "lineal_ascendant_adult", regulatedZone: true, acquirerPriorHomes: 1, acquirerTempTwoHome: true, cgtHeavyExempt: true };
  const both = warn(run({ ...acq, priorHomeRegulated: true }), "처분기한")[0].body;
  assert.match(both, /취득자 쪽은 입력대로라면 종전주택과 이 주택\(신규 주택\)이 모두 조정대상지역이어서 2년/);
  assert.doesNotMatch(both, /양도자 쪽은 이 주택이 종전주택/);
  const one = warn(run({ ...acq, priorHomeRegulated: false }), "처분기한")[0].body;
  assert.match(one, /취득자 쪽은 입력대로라면 종전주택이 비조정지역이어서 3년/);
});

test("house-tax-sim#C16 화면 문구가 신규 주택 취득일 기준·취득자 종전주택으로 적혀 있다", () => {
  assert.match(html, /처분기한\(신규 주택 취득일 현재 양쪽 모두 조정대상지역이면 2년 \/ 그 외 3년\)/);
  assert.match(html, /취득자 종전주택 조정대상지역 여부/);
  assert.doesNotMatch(html, /일시적 2주택 시 종전주택 조정대상지역 여부/);
});

// ───────────────────────── 조문 인용·문구 정정 ─────────────────────────
test("house-tax-sim#C14 엔진 머리말의 부담부증여 근거가 제88조제1호로 적혀 있다", () => {
  assert.doesNotMatch(engineSrc, /§88①/);
  assert.match(engineSrc, /§88 1호\(부담부증여 채무액 양도\)/);
});

test("house-tax-sim#C17 배우자 동일 세대 근거가 소득세법 제88조제6호로 적혀 있다", () => {
  for (const src of [html, engineSrc, uiSrc]) {
    assert.doesNotMatch(src, /제154조제6항/);
    assert.doesNotMatch(src, /§154⑥/);
  }
  assert.match(html, /배우자는 소득세법 제88조제6호 및 지방세법 시행령 제28조의3제1항에 따라/);
  const r = run({ ...P["spouse-2home-surcharge"], donorTempTwoHome: true });
  const w = warn(r, "특례배제");
  assert.equal(w.length, 1);
  assert.match(w[0].title, /소득세법 §88 6호·같은 법 시행령 §155①/);
});

test("house-tax-sim#C28 85㎡ 이하 농특세 비과세 근거가 제4조제11호·시행령 제4조제5항으로 적혀 있다", () => {
  for (const src of [html, engineSrc, uiSrc]) {
    assert.doesNotMatch(src, /§4④/);
    assert.doesNotMatch(src, /제4조제4항/);
  }
  assert.match(html, /농어촌특별세법 §4 11호·시행령 §4⑤\(85㎡ 이하 비과세\), §5①6호\(85㎡ 초과 세율\)/);
  assert.match(engineSrc, /농어촌특별세법 §4 11호 및 같은 법 시행령 §4⑤/);
  assert.match(uiSrc, /농어촌특별세법 제4조제11호 및 같은 법 시행령 제4조제5항\(전용 85㎡ 이하 서민주택 비과세\), 제5조제1항제6호/);
});

test("house-tax-sim#C25 증여취득세 12% 중과 제외 대상을 배우자·직계존비속으로 적는다", () => {
  assert.doesNotMatch(html, /다주택·비직계/);
  assert.doesNotMatch(engineSrc, /가족 외 수증자/);
  assert.match(html, /1세대 1주택자가 배우자·직계존비속에게 증여하는 경우만 제외/);
  const w = warn(run(P["regulated-2home-trap"]), "증여취득중과");
  assert.equal(w.length, 1);
  assert.match(w[0].body, /1세대 1주택자가 배우자·직계존비속에게 증여하는 경우만 제외/);
  // 계산: 1주택자 → 배우자, 조정 공시 7억은 중과 제외(3.5% + 0.3%), 1주택자 → 기타친족은 12% 중과
  const spouse = run({ ...base, relationship: "spouse", donorHomes: 1, regulatedZone: true, marketPrice: 1_000_000_000, acqPrice: 600_000_000, assessedValue: 700_000_000, residenceYears: 5 });
  assert.equal(spouse.strategies.gift.acquisition.totalAcqTax, 38_000_000);
  const other = run({ ...base, donorHomes: 1, relationship: "other_relative", regulatedZone: true, assessedValue: 350_000_000 });
  assert.equal(other.rates.freeHeavy, true);
});

test("house-tax-sim#C38 사전증여 입력 칸 옆에 합산 미반영 안내가 있다", () => {
  const hint = html.match(/id="hint-priorDeductionUsed">([^<]+)</)[1];
  assert.match(hint, /10년 내 같은 사람에게 받은 증여가 공제액을 넘었다면 그 금액이 이번 과세가액에 합산/);
  assert.match(hint, /상증세법 §47②/);
  assert.match(hint, /이 계산기는 합산하지 않습니다/);
});

// ───────────────────────── 파일 정합 ─────────────────────────
test("house-tax-sim JSON-LD 가 JSON 으로 읽히고 캐시 값·엔진 판이 맞는다", () => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length, 1);
  const ld = JSON.parse(blocks[0][1]);
  assert.equal(ld["@graph"].length, 2);
  assert.match(html, /src="\.\/ui\.js\?v=20270102a"/);
  assert.match(uiSrc, /from "\.\/calc-engine\.js\?v=20270102a"/);
  assert.equal(html.match(/data-engine-version="([^"]+)"/)[1], ENGINE_VERSION);
});

test("house-tax-sim 화면에 있는 선택 칸 id 를 ui.js 가 모두 찾는다", () => {
  const segIds = [...uiSrc.matchAll(/bindSegGroup\("([^"]+)"/g)].map((m) => m[1]);
  assert.ok(segIds.length >= 14);
  for (const id of segIds) assert.ok(html.includes(`id="${id}"`), id);
  const grpIds = [...uiSrc.matchAll(/\$\("(grp-[^"]+)"\)/g)].map((m) => m[1]);
  for (const id of new Set(grpIds)) assert.ok(html.includes(`id="${id}"`), id);
});

// ───────── 2026-12-26 교차리뷰 지적 M3: 단기세율이 채택된 안을 '중과로 계산'이라고 안내하지 않는다 ─────────
test("교차리뷰 M3 보유 1년 조정 2주택: 두 안 모두 단기세율 60%가 커서 경고도 단기세율로 계산했다고 적는다", () => {
  // 일반양도 과표 397,500,000 × 60% = 238,500,000 > 중과(위 N3) 212,560,000
  // 부담부증여 차익 4억 × 4억/10억 = 1.6억 → 과표 157,500,000 × 60% = 94,500,000 > 중과 157,500,000 × 38% − 19,940,000 + 20% = 71,410,000
  const r = run({ ...n3, holdingYears: 1, residenceYears: 0, debt: 400_000_000 });
  assert.equal(r.strategies.sale.cgt.nationalTax, 238_500_000);
  assert.equal(r.strategies.burdened.cgt.nationalTax, 94_500_000);
  const heavy = warn(r, "양도중과")[0];
  assert.match(heavy.body, /보유 2년 미만이라 단기세율\(60%\) 세액이 더 큰 경우여서 단기세율 세액을 적용했습니다/);
  const req = r.warnings.find((w) => /조정대상지역 2주택 중과\(\+20%p\)/.test(w.body));
  assert.ok(req, "특례 요건 미충족 안내가 있어야 한다");
  assert.match(req.body, /중과\(\+20%p\) 세액과 단기세율\(60%\) 세액 중 큰 단기세율 세액으로 계산했습니다/);
  assert.doesNotMatch(allWarnText(r), /장기보유특별공제 배제\)로 계산했습니다/);
});

test("교차리뷰 M3 3주택·보유 1년에서 안마다 적용 세율이 갈리면 '단기세율이 더 큰 안'만 따로 적는다", () => {
  // 시가 10억·취득 4억·채무 4억. 일반양도 과표 597,500,000: 중과 72% − 35,940,000 = 394,260,000 > 60% 358,500,000 → 중과
  // 부담부증여 차익 2.4억 → 과표 237,500,000: 중과 68% − 19,940,000 = 141,560,000 < 60% 142,500,000 → 단기
  const r = run({ ...n3, donorHomes: 3, donorTempTwoHome: false, holdingYears: 1, residenceYears: 0, acqPrice: 400_000_000, debt: 400_000_000 });
  assert.equal(r.strategies.sale.cgt.nationalTax, 394_260_000);
  assert.equal(r.strategies.sale.cgt.shortTermApplied, false);
  assert.equal(r.strategies.burdened.cgt.nationalTax, 142_500_000);
  assert.equal(r.strategies.burdened.cgt.shortTermApplied, true);
  assert.match(warn(r, "양도중과")[0].body, /단기세율\(60%\) 세액이 더 큰 안은 단기세율 세액을 적용했습니다/);
});

test("교차리뷰 M3 보유 2년 이상이면 중과 안내 문구는 종전과 같다", () => {
  const r = run(n3);
  assert.match(warn(r, "양도중과")[0].body, /배제가 적용되었습니다\. 2027\.1\.1 이후 양도분/);
  assert.match(allWarnText(r), /조정대상지역 2주택 중과\(\+20%p · 장기보유특별공제 배제\)로 계산했습니다/);
});

// ───────── 2026-12-26 교차리뷰 지적 F2: 같은 세대 안의 이전에는 취득세 일시적 2주택(지방세법 시행령 §28조의5①)이 없다 ─────────
test("교차리뷰 F2 엔진: 같은 세대이면 배우자가 아니어도 유상취득 8% 중과, 별도 세대이면 일반세율", () => {
  const i = { ...base, marketPrice: 800_000_000, assessedValue: 560_000_000, acqPrice: 300_000_000, regulatedZone: true, regulatedAtAcq: true,
    acquirerPriorHomes: 1, acquirerTempTwoHome: true, relationship: "lineal_ascendant_minor" };
  const same = run({ ...i, recipientSameHousehold: true });
  assert.equal(same.strategies.sale.acquisition.totalAcqTax, 67_200_000); // 8억 × 8.4%
  assert.ok(warn(same, "특례배제").some((w) => /지방세법 시행령 §28조의3·§28조의5①/.test(w.title)));
  assert.equal(warn(same, "처분기한").length, 0);
  const separate = run({ ...i, recipientSameHousehold: false });
  assert.equal(separate.strategies.sale.acquisition.totalAcqTax, 20_504_000); // 8억 × 2.563%
  assert.ok(!warn(separate, "특례배제").some((w) => /§28조의5①/.test(w.title)));
  // 별도 세대라는 전제와, 30세 미만 미혼 자녀는 따로 살아도 같은 세대라는 원칙(§28조의3①)을 알린다
  assert.ok(warn(separate, "세대확인").some((w) => /30세 미만 미혼 자녀는 따로 살아도 원칙적으로 부모와 같은 세대/.test(w.body)));
  assert.equal(warn(run({ ...i, relationship: "non_relative" }), "세대확인").length, 0);
});

// ───────── 2026-12-26 재검토 지적 F1: 양도세와 취득세는 세대를 따로 판정한다 ─────────
// 65세 이상 부모를 모시려고 합친 30세 이상 자녀: 양도세는 같은 세대(소득세법 §88 6호), 취득세는 별도 세대(지방세법 시행령 §28조의3②2호)
test("재검토 F1 엔진: 양도세는 같은 세대·취득세는 별도 세대이면 양도세 특례만 빠지고 취득세 특례는 남는다", () => {
  const i = { ...P["regulated-2home-trap"], marketPrice: 800_000_000, assessedValue: 560_000_000, acqPrice: 300_000_000,
    holdingYears: 5, residenceYears: 3, donorTempTwoHome: true, acquirerPriorHomes: 1, acquirerTempTwoHome: true };
  const both = run({ ...i, recipientSameHousehold: true });
  assert.equal(both.input.recipientSameHouseholdAcq, true); // 취득세 기준을 안 넘기면 양도세 기준 값을 따른다
  assert.equal(both.strategies.sale.acquisition.totalAcqTax, 67_200_000);
  const split = run({ ...i, recipientSameHousehold: true, recipientSameHouseholdAcq: false });
  assert.equal(split.strategies.sale.acquisition.totalAcqTax, 20_504_000); // 8억 × 2.563%
  assert.equal(split.strategies.sale.cgt.totalCgt, both.strategies.sale.cgt.totalCgt);
  assert.ok(split.strategies.sale.cgt.totalCgt > 0);
  assert.ok(warn(split, "특례배제").some((w) => /양도세 특례 미적용/.test(w.title)));
  assert.ok(!warn(split, "특례배제").some((w) => /취득세 특례 미적용/.test(w.title)));
  // 반대로 갈리는 경우(양도세 별도 세대·취득세 같은 세대)도 세목별로 따로 적용한다
  const reverse = run({ ...i, recipientSameHousehold: false, recipientSameHouseholdAcq: true });
  assert.equal(reverse.strategies.sale.cgt.totalCgt, 0);
  assert.equal(reverse.strategies.sale.acquisition.totalAcqTax, 67_200_000);
});

test("재검토 F1 엔진: 배우자·타인은 취득세 기준 입력과 무관하고, 예/아니오가 아닌 값은 거절한다", () => {
  const i = { ...base, marketPrice: 800_000_000, assessedValue: 560_000_000, acqPrice: 300_000_000, regulatedZone: true,
    acquirerPriorHomes: 1, acquirerTempTwoHome: true };
  assert.equal(run({ ...i, relationship: "spouse", recipientSameHouseholdAcq: false }).strategies.sale.acquisition.totalAcqTax, 67_200_000);
  assert.equal(run({ ...i, relationship: "non_relative", recipientSameHouseholdAcq: true }).strategies.sale.acquisition.totalAcqTax, 20_504_000);
  assert.equal(validateHouseTaxInput({ ...i, recipientSameHouseholdAcq: "false" }).valid, false);
});

test("재검토 F1 취득세 세대 안내에 동거봉양 합가·60일 안 세대분리(§28조의3②)가 적혀 있다", () => {
  const i = { ...base, marketPrice: 800_000_000, assessedValue: 560_000_000, acqPrice: 300_000_000, regulatedZone: true,
    relationship: "lineal_ascendant_adult", acquirerPriorHomes: 1, acquirerTempTwoHome: true };
  const w = warn(run({ ...i, recipientSameHouseholdAcq: true }), "특례배제").find((x) => /취득세 특례 미적용/.test(x.title));
  assert.match(w.body, /65세 이상 부모를 모시려고 30세 이상이거나 결혼한 자녀가 합친 경우/);
  assert.match(w.body, /취득한 날부터 60일 안에 세대를 나누어 그 집으로 주소를 옮기는 경우/);
  assert.match(html, /id="grp-recipientSameHouseholdAcq"[^>]*hidden/);
  assert.match(html, /지방세법 시행령 §28조의3\)<\/span>/);
});

// ───────── 2026-12-26 재검토 지적 M1: 공고 전 계약·무주택 세대는 거주요건이 없다(소득세법 시행령 §154① 단서 5호) ─────────
test("재검토 M1 거주 2년만 모자라면 예외와 '거주요건 없음' 선택을 안내하고, 그 선택으로 비과세가 된다", () => {
  const short = run(n3);
  assert.equal(short.strategies.sale.cgt.nationalTax, 212_560_000);
  assert.match(warn(short, "특례요건")[0].body, /조정대상지역 공고일 이전에 매매계약을 맺고 계약금을 낸 사실이 증빙으로 확인되고 계약금을 낸 날 무주택 세대였다면 거주요건이 없습니다/);
  assert.match(warn(short, "특례요건")[0].body, /'거주요건 없음'을 선택해 다시 계산해 주세요/);
  const free = run({ ...n3, regulatedAtAcq: false });
  assert.equal(free.strategies.sale.cgt.totalCgt, 0);
  assert.equal(warn(free, "특례요건").length, 0);
  assert.match(html, />거주요건 없음 \(취득 시 비조정·예외 해당\)<\/button>/);
  assert.match(html, /계약금을 낸 날 무주택 세대였다면 '거주요건 없음'을 고르세요\(같은 항 단서 5호\)/);
});

test("재검토 M1 보유 2년도 모자라면 거주 예외를 안내하지 않는다", () => {
  assert.doesNotMatch(warn(run({ ...n3, holdingYears: 1 }), "특례요건")[0].body, /거주요건이 없습니다/);
});

test("재검토 M1 1주택자가 거주 2년만 모자라 과세되는 경우에도 이유와 예외를 알린다", () => {
  const one = { ...n3, donorHomes: 1, donorTempTwoHome: false };
  const w = warn(run(one), "거주요건");
  assert.equal(w.length, 1);
  assert.match(w[0].body, /단서 5호/);
  assert.equal(warn(run({ ...one, residenceYears: 2 }), "거주요건").length, 0);
  assert.equal(warn(run({ ...one, regulatedAtAcq: false }), "거주요건").length, 0);
  assert.equal(warn(run({ ...one, holdingYears: 1 }), "거주요건").length, 0);
});

// ───────── 2026-12-26 재검토(3차 실행) 지적 F3·M2·F5·M3·M4 ─────────
test("재검토2 F3 60일 안 세대분리는 따로 세대를 이룰 수 있는 사람만 별도 세대라고 적는다(지방세법 시행령 §28조의3②4호)", () => {
  const i = { ...base, marketPrice: 800_000_000, assessedValue: 560_000_000, acqPrice: 300_000_000, regulatedZone: true,
    relationship: "lineal_ascendant_adult", acquirerPriorHomes: 1, acquirerTempTwoHome: true };
  const w = warn(run({ ...i, recipientSameHouseholdAcq: true }), "특례배제").find((x) => /취득세 특례 미적용/.test(x.title));
  const want = /따로 세대를 이룰 수 있는 사람\(30세 미만 미혼이면 소득 요건을 갖춘 성년\)이 취득한 날부터 60일 안에/;
  assert.match(w.body, want);
  assert.match(html, want);
});
test("재검토2 M2 조정대상지역 유상취득 중과에는 지정고시일 이전 계약 예외(지방세법 §13조의2④)를 알린다", () => {
  const i = { ...base, marketPrice: 800_000_000, assessedValue: 560_000_000, acqPrice: 300_000_000, regulatedZone: true, acquirerPriorHomes: 1, relationship: "lineal_ascendant_adult" };
  const heavy = warn(run(i), "유상취득중과");
  assert.equal(heavy.length, 1);
  assert.match(heavy[0].body, /지정고시일 이전에 매매계약을 맺고 계약금을 낸 사실 등이 증빙으로 확인되면 취득세에서는 지정되기 전에 취득한 것으로 봅니다\(지방세법 §13조의2④\)/);
  assert.match(heavy[0].body, /따로 반영하지 않으니/);
  // 비조정 3주택 중과에는 지정고시일이 없다
  const non = warn(run({ ...i, regulatedZone: false, acquirerPriorHomes: 2 }), "유상취득중과");
  assert.equal(non.length, 1);
  assert.doesNotMatch(non[0].body, /지정고시일/);
});
test("재검토2 F5·M3·M4 취득세 처분기한: 입주권·분양권의 기산점·신규 주택 처분과 경과규정의 종전주택 보유 요건을 적는다", () => {
  const i = { ...base, marketPrice: 800_000_000, assessedValue: 560_000_000, acqPrice: 300_000_000, regulatedZone: true,
    relationship: "lineal_ascendant_adult", acquirerPriorHomes: 1, acquirerTempTwoHome: true, recipientSameHouseholdAcq: false };
  const body = warn(run(i), "처분기한")[0].body;
  assert.match(body, /종전 자산이 입주권·분양권이면 그 권리에 따른 주택을 취득한 날부터 기간을 세고/);
  assert.match(body, /종전 자산이 입주권·분양권이거나 신규 주택을 입주권·분양권으로 취득했으면 신규 주택을 처분해도 됩니다/);
  assert.match(body, /종전주택을 가진 상태에서 2026\.8\.26까지 신규 주택을 계약/);
  assert.match(html, /종전주택을 가진 상태에서 2026\.8\.26까지 계약하고 계약금을 낸 사실이 증명되면 3년/);
});
