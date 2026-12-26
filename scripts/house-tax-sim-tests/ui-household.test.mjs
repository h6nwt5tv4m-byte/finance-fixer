// 화면 스크립트(ui.js)를 가짜 DOM 위에서 실제로 돌려 '같은 세대' 기본값을 확인한다 (2026-12-26 확인자 지적 V1).
// 미성년 자녀는 따로 1세대를 구성할 수 없으므로(소득세법 §88 6호·시행령 §152조의3 3호 단서) '같은 세대'가 기본값이다.
// 기대 세액은 law-audit-1226.test.mjs 의 손계산과 같다: A안 양도세 299,816,000원, C안 96,096,000원.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const toolDir = path.resolve(here, "../../house-tax-sim");
const html = readFileSync(path.join(toolDir, "index.html"), "utf8");

class FakeEl {
  constructor(tag = "div") {
    this.tagName = tag.toUpperCase();
    this.id = "";
    this.value = "";
    this.hidden = false;
    this.className = "";
    this._text = "";
    this.dataset = {};
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.style = {};
    this.parent = null;
    const self = this;
    const names = () => self.className.split(/\s+/).filter(Boolean);
    this.classList = {
      add: (...c) => { self.className = [...new Set([...names(), ...c])].join(" "); },
      remove: (...c) => { self.className = names().filter((x) => !c.includes(x)).join(" "); },
      contains: (c) => names().includes(c),
      toggle: (c, on) => { (on ?? !names().includes(c)) ? self.classList.add(c) : self.classList.remove(c); },
    };
  }
  get textContent() { return this._text + this.children.map((c) => (typeof c === "string" ? c : c.textContent)).join(""); }
  set textContent(v) { this._text = String(v); this.children = []; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  removeEventListener() {}
  dispatch(type, extra = {}) {
    const ev = { type, target: this, currentTarget: this, preventDefault() {}, stopPropagation() {}, ...extra };
    for (const fn of this.listeners[type] || []) fn(ev);
  }
  setAttribute(k, v) { this.attributes[k] = String(v); if (k === "id") this.id = String(v); }
  getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; }
  removeAttribute(k) { delete this.attributes[k]; }
  hasAttribute(k) { return k in this.attributes; }
  appendChild(c) { if (c && typeof c === "object") c.parent = this; this.children.push(c); return c; }
  append(...cs) { for (const c of cs) this.appendChild(c); }
  replaceChildren(...cs) { this.children = []; this._text = ""; for (const c of cs) this.appendChild(c); }
  remove() {}
  focus() {}
  select() {}
  scrollIntoView() {}
  closest(sel) {
    const cls = sel.startsWith(".") ? sel.slice(1) : null;
    let n = this;
    while (n) { if (cls && n.classList.contains(cls)) return n; n = n.parent; }
    return null;
  }
  querySelectorAll(sel) {
    const cls = sel.startsWith(".") ? sel.slice(1) : null;
    const acc = [];
    const walk = (n) => { for (const c of n.children) if (typeof c === "object") { if (cls && c.classList.contains(cls)) acc.push(c); walk(c); } };
    walk(this);
    return acc;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}

// index.html 에서 id 가 있는 요소와 선택 버튼(seg-btn)을 읽어 가짜 DOM 을 만든다
const byId = new Map();
for (const m of html.matchAll(/<([a-z0-9]+)\b([^>]*)\sid="([^"]+)"([^>]*)>/g)) {
  const e = new FakeEl(m[1]);
  e.id = m[3];
  const attrs = ` ${m[2]} ${m[4]} `;
  if (/\shidden(\s|=)/.test(attrs)) e.hidden = true;
  const val = attrs.match(/\svalue="([^"]*)"/);
  if (val) e.value = val[1];
  byId.set(e.id, e);
}
for (const m of html.matchAll(/<div class="seg-group[^"]*"[^>]*\sid="([^"]+)"[^>]*>([\s\S]*?)<\/div>/g)) {
  const group = byId.get(m[1]);
  for (const b of m[2].matchAll(/<button[^>]*class="seg-btn[^"]*"([^>]*)>([\s\S]*?)<\/button>/g)) {
    const btn = new FakeEl("button");
    btn.className = "seg-btn";
    const dv = b[1].match(/data-val="([^"]*)"/);
    const du = b[1].match(/data-unit="([^"]*)"/);
    if (dv) btn.dataset.val = dv[1];
    if (du) btn.dataset.unit = du[1];
    const ap = b[1].match(/aria-pressed="([^"]*)"/);
    if (ap) btn.attributes["aria-pressed"] = ap[1];
    btn._text = b[2].trim();
    group.appendChild(btn);
  }
}
byId.get("sel-relationship").value = "lineal_ascendant_adult"; // 첫 번째 option

globalThis.document = {
  getElementById: (id) => byId.get(id) || null,
  createElement: (t) => new FakeEl(t),
  createTextNode: (t) => String(t),
  querySelectorAll: () => [],
  body: new FakeEl("body"),
  documentElement: { dataset: {} },
};
globalThis.window = { location: { search: "" }, print() {}, addEventListener() {} };

await import(pathToFileURL(path.join(toolDir, "ui.js")).href);
const api = globalThis.window.__houseTaxSim;

const $ = (id) => byId.get(id);
const setVal = (id, v, ev = "input") => { $(id).value = v; $(id).dispatch(ev); };
const clickSeg = (groupId, val) => {
  const g = $(groupId);
  const btn = g.children.find((b) => b.dataset.val === String(val));
  assert.ok(btn, `${groupId} 에 data-val=${val} 버튼이 있어야 한다`);
  g.dispatch("click", { target: btn });
};
const pressed = (groupId) => $(groupId).children.find((b) => b.getAttribute("aria-pressed") === "true").dataset.val;
const submit = () => {
  $("sim-form").dispatch("submit");
  const r = api.getState().lastResult;
  assert.ok(r, `계산 결과가 있어야 한다: ${$("form-error") ? $("form-error").textContent : ""}`);
  return r;
};
const tags = (r) => r.warnings.map((w) => w.tag);

/** 조정 2주택, 8억·취득 3억·채무 3억, 보유 5·거주 3, 일시적 2주택 선택 (만 원 단위 입력) */
function fillTempTwoHome(relationship) {
  $("btn-reset").dispatch("click");
  setVal("inp-marketPrice", "80000");
  setVal("inp-assessedValue", "56000");
  setVal("inp-acqPrice", "30000");
  setVal("inp-expenses", "0");
  setVal("inp-debt", "30000");
  setVal("inp-priorDeductionUsed", "0");
  setVal("inp-holdingYears", "5");
  setVal("inp-residenceYears", "3");
  setVal("sel-relationship", relationship, "change");
  clickSeg("seg-donorHomes", 2);
  clickSeg("seg-donorTempTwoHome", true);
}

test("house-tax-sim#C19(V1) 화면: 미성년 자녀를 고르면 '같은 세대'가 기본으로 눌려 있고 특례를 뺀 세액이 나온다", () => {
  assert.ok(api, "ui.js 가 가짜 DOM 에서 초기화되어야 한다");
  fillTempTwoHome("lineal_ascendant_minor");
  assert.equal($("grp-recipientSameHousehold").hidden, false);
  assert.equal(pressed("seg-recipientSameHousehold"), "true");
  // 같은 세대이면 특례가 빠지므로 중과배제 주택 선택 칸이 보인다
  assert.equal($("grp-cgtHeavyExempt").hidden, false);
  const r = submit();
  assert.equal(r.input.recipientSameHousehold, true);
  assert.equal(r.strategies.sale.cgt.totalCgt, 299_816_000);
  assert.equal(r.strategies.burdened.cgt.totalCgt, 96_096_000);
  assert.ok(tags(r).includes("특례배제"));
  assert.ok(!tags(r).includes("세대확인"));
  assert.match($("result-section").textContent, /미성년 자녀는 따로 1세대를 구성할 수 없어 같은 세대로 보았습니다/);
  assert.doesNotMatch($("result-section").textContent, /별도 세대라고 보고 계산했습니다/);
});

test("house-tax-sim#C19(V1) 화면: 미성년 자녀에서 '별도 세대'를 직접 고르면 특례를 적용하고 전제를 알린다", () => {
  fillTempTwoHome("lineal_ascendant_minor");
  clickSeg("seg-recipientSameHousehold", false);
  const r = submit();
  assert.equal(r.input.recipientSameHousehold, false);
  assert.equal(r.strategies.sale.cgt.totalCgt, 0);
  assert.ok(tags(r).includes("세대확인"));
  assert.match($("result-section").textContent, /받는 미성년 자녀가 양도·증여자와 별도 세대라고 보고 계산했습니다/);
});

test("house-tax-sim#C19(V1) 화면: 미성년 자녀에서 다른 관계로 바꾸면 '별도 세대' 기본값으로 돌아가고, 그 밖의 관계끼리는 선택을 둔다", () => {
  fillTempTwoHome("lineal_ascendant_minor");
  assert.equal(pressed("seg-recipientSameHousehold"), "true");
  setVal("sel-relationship", "lineal_ascendant_adult", "change");
  assert.equal(pressed("seg-recipientSameHousehold"), "false");
  let r = submit();
  assert.equal(r.strategies.sale.cgt.totalCgt, 0);
  // 성년 자녀에서 고른 '같은 세대'는 기타 친족으로 바꿔도 남는다
  clickSeg("seg-recipientSameHousehold", true);
  setVal("sel-relationship", "other_relative", "change");
  assert.equal(pressed("seg-recipientSameHousehold"), "true");
  // 다시 미성년 자녀로 바꾸면 '별도 세대'를 골랐던 적이 있어도 '같은 세대'로 맞춘다
  clickSeg("seg-recipientSameHousehold", false);
  setVal("sel-relationship", "lineal_ascendant_minor", "change");
  assert.equal(pressed("seg-recipientSameHousehold"), "true");
  r = submit();
  assert.equal(r.strategies.sale.cgt.totalCgt, 299_816_000);
});

test("house-tax-sim#C19(V1) 화면: 타인·배우자로 바꾸면 미성년 자녀 기본값이 따라가지 않고, 초기화하면 처음 상태로 돌아간다", () => {
  fillTempTwoHome("lineal_ascendant_minor");
  setVal("sel-relationship", "non_relative", "change");
  assert.equal($("grp-recipientSameHousehold").hidden, true);
  const r = submit();
  assert.equal(r.input.recipientSameHousehold, false);
  assert.equal(r.strategies.sale.cgt.totalCgt, 0);
  $("btn-reset").dispatch("click");
  assert.equal($("sel-relationship").value, "lineal_ascendant_adult");
  assert.equal(pressed("seg-recipientSameHousehold"), "false");
  assert.equal($("grp-recipientSameHousehold").hidden, true);
});

test("house-tax-sim#C19(V2) 화면: 같은 세대 성년 자녀 + 취득자 기존 0주택이면 취득세 주택 수 확인 안내가 그려진다", () => {
  fillTempTwoHome("lineal_ascendant_adult");
  clickSeg("seg-recipientSameHousehold", true);
  let r = submit();
  assert.equal(r.strategies.sale.acquisition.totalAcqTax, 20_504_000);
  assert.match($("result-section").textContent, /양도자 세대가 계속 보유하는 1주택을 넣었는지 확인해 주세요/);
  clickSeg("seg-acquirerPriorHomes", 1);
  r = submit();
  assert.equal(r.strategies.sale.acquisition.totalAcqTax, 67_200_000);
  assert.doesNotMatch($("result-section").textContent, /양도자 세대가 계속 보유하는 1주택을 넣었는지 확인해 주세요/);
});

// ───────── 2026-12-26 교차리뷰 지적 F2: 같은 세대 안의 이전에는 취득세 일시적 2주택 특례도 없다 ─────────
// 8억·85㎡ 이하: 1~3% 구간세율 (2×8억−9억)/300만 = 2.3333% → 소수점 넷째자리 2.33% + 교육세 0.233% = 2.563% → 20,504,000원, 중과 8.4% → 67,200,000원
test("교차리뷰 F2 화면: 같은 세대 미성년 자녀는 취득자 일시적 2주택을 골라도 8% 중과로 계산한다", () => {
  fillTempTwoHome("lineal_ascendant_minor");
  clickSeg("seg-acquirerPriorHomes", 1);
  clickSeg("seg-acquirerTempTwoHome", true);
  let r = submit();
  assert.equal(r.input.acquirerTempTwoHome, true);
  assert.equal(r.input.recipientSameHousehold, true);
  assert.equal(r.strategies.sale.acquisition.totalAcqTax, 67_200_000);
  assert.equal(r.strategies.burdened.acquisition.totalAcqTax, 87_200_000);
  assert.match($("result-section").textContent, /같은 세대원에게 이전 — 일시적 2주택 취득세 특례 미적용/);
  assert.ok(!tags(r).includes("처분기한"));
  // 양도자 쪽 특례를 고르지 않아도 취득세 기준 칸은 보이고 결과가 같다
  clickSeg("seg-donorTempTwoHome", false);
  assert.equal($("grp-recipientSameHousehold").hidden, true);
  assert.equal($("grp-recipientSameHouseholdAcq").hidden, false);
  assert.equal(pressed("seg-recipientSameHouseholdAcq"), "true");
  r = submit();
  assert.equal(r.strategies.sale.acquisition.totalAcqTax, 67_200_000);
  // 조부모가 따로 사는 손자녀처럼 별도 세대이면 특례를 적용한다
  clickSeg("seg-recipientSameHouseholdAcq", false);
  r = submit();
  assert.equal(r.strategies.sale.acquisition.totalAcqTax, 20_504_000);
  assert.doesNotMatch($("result-section").textContent, /취득세 특례 미적용/);
});

test("교차리뷰 F2 화면: 성년 자녀는 별도 세대가 기본이라 특례가 그대로이고, 같은 세대를 고르면 빠진다", () => {
  fillTempTwoHome("lineal_ascendant_adult");
  clickSeg("seg-donorTempTwoHome", false);
  assert.equal($("grp-recipientSameHouseholdAcq").hidden, true);
  clickSeg("seg-acquirerPriorHomes", 1);
  assert.equal($("grp-recipientSameHouseholdAcq").hidden, true);
  clickSeg("seg-acquirerTempTwoHome", true);
  assert.equal($("grp-recipientSameHouseholdAcq").hidden, false);
  assert.equal($("grp-recipientSameHousehold").hidden, true); // 양도세 기준은 양도자 쪽 특례를 고를 때만 묻는다
  let r = submit();
  assert.equal(r.strategies.sale.acquisition.totalAcqTax, 20_504_000);
  clickSeg("seg-recipientSameHouseholdAcq", true);
  r = submit();
  assert.equal(r.strategies.sale.acquisition.totalAcqTax, 67_200_000);
  assert.match($("result-section").textContent, /·취득세 기준 같은 세대/);
  // 타인에게는 세대를 묻지 않고 특례를 그대로 적용한다
  setVal("sel-relationship", "non_relative", "change");
  assert.equal($("grp-recipientSameHouseholdAcq").hidden, true);
  r = submit();
  assert.equal(r.input.recipientSameHouseholdAcq, false);
  assert.equal(r.strategies.sale.acquisition.totalAcqTax, 20_504_000);
});

// ───────── 2026-12-26 재검토 지적 F1: 양도세·취득세 세대를 화면에서 따로 고른다 ─────────
test("재검토 F1 화면: 부모를 모시려고 합친 자녀(양도세 같은 세대·취득세 별도 세대)를 그대로 넣어 계산할 수 있다", () => {
  fillTempTwoHome("lineal_ascendant_adult");
  clickSeg("seg-acquirerPriorHomes", 1);
  clickSeg("seg-acquirerTempTwoHome", true);
  assert.equal($("grp-recipientSameHousehold").hidden, false);
  assert.equal($("grp-recipientSameHouseholdAcq").hidden, false);
  clickSeg("seg-recipientSameHousehold", true);
  assert.equal(pressed("seg-recipientSameHouseholdAcq"), "false"); // 한쪽을 바꿔도 다른 쪽 선택은 그대로다
  const r = submit();
  assert.equal(r.strategies.sale.cgt.totalCgt, 299_816_000);
  assert.equal(r.strategies.sale.acquisition.totalAcqTax, 20_504_000);
  const text = $("result-section").textContent;
  assert.match(text, /·양도세 기준 같은 세대/);
  assert.match(text, /일시적 2주택 양도세 특례 미적용/);
  assert.doesNotMatch(text, /취득세 특례 미적용/);
});

test("재검토 F1 화면: 두 기준 모두 같은 세대이면 '·같은 세대'로 적고, 초기화하면 둘 다 별도 세대로 돌아간다", () => {
  fillTempTwoHome("lineal_ascendant_minor");
  clickSeg("seg-acquirerPriorHomes", 1);
  clickSeg("seg-acquirerTempTwoHome", true);
  submit();
  assert.match($("result-section").textContent, /미성년[^(]*·같은 세대/);
  $("btn-reset").dispatch("click");
  assert.equal(pressed("seg-recipientSameHousehold"), "false");
  assert.equal(pressed("seg-recipientSameHouseholdAcq"), "false");
  assert.equal($("grp-recipientSameHouseholdAcq").hidden, true);
});
