import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "../..");
const RATES_HTML = fs.readFileSync(path.join(REPO, "rates/index.html"), "utf8");
const RATES_DATA = JSON.parse(fs.readFileSync(path.join(REPO, "rates/rates-2025.json"), "utf8"));
const GRANT_HTML = fs.readFileSync(path.join(REPO, "grant-reader/index.html"), "utf8");
const GRANT_JS = fs.readFileSync(path.join(REPO, "grant-reader/reader.js"), "utf8");

function loadRatesVm() {
  const inlineBlocks = [...RATES_HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(inlineBlocks.length, 1);
  const els = new Map();
  const makeEl = (tag = "div") => {
    const classes = new Set();
    return {
      tagName: tag.toUpperCase(),
      value: "",
      textContent: "",
      innerHTML: "",
      className: "",
      dataset: {},
      style: {},
      children: [],
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        contains: (c) => classes.has(c),
      },
      setAttribute() {},
      addEventListener() {},
      append(...cs) {
        this.children.push(...cs);
      },
      replaceChildren(...cs) {
        this.children = [...cs];
      },
      scrollIntoView() {},
    };
  };
  const getEl = (id) => {
    if (!els.has(id)) els.set(id, makeEl(id));
    return els.get(id);
  };
  const windowObj = {};
  vm.runInNewContext(inlineBlocks[0], {
    window: windowObj,
    document: { getElementById: getEl, createElement: makeEl },
    fetch: () => Promise.resolve({ json: () => Promise.resolve(RATES_DATA) }),
    setTimeout,
    clearTimeout,
    Math,
    Number,
    String,
  });
  windowObj.__ratesTest.setRows(RATES_DATA.rows);
  return { api: windowObj.__ratesTest, getEl };
}

test("WCA-11: 경비율 추계 계산기가 1원 단위 정밀 금액과 2027 인적용역(940) 원천징수 2.2%(3.3% 유지 예외 포함)를 정확히 표시한다", () => {
  const { api, getEl } = loadRatesVm();

  // 940909 (그 외 인적용역 / IT 프리랜서 등): 수입 5,555만 원(55,550,000원)
  const humanRow = RATES_DATA.rows.find((r) => r.c.startsWith("940") && r.x != null);
  assert.ok(humanRow, "940 인적용역 코드 존재");
  api.pick(humanRow.c);
  getEl("rev").value = "5555";
  api.calc();

  const rev = 55_550_000;
  const exp = 40_000_000 * (humanRow.b / 100) + (rev - 40_000_000) * (humanRow.x / 100);
  const simple = Math.round(rev - exp);
  const std = Math.round(rev - rev * (humanRow.k / 100));

  assert.ok(getEl("r-simple").innerHTML.includes(`${simple.toLocaleString("ko-KR")}원`), "단순경비율 1원 정밀 표기");
  assert.ok(getEl("r-exp").innerHTML.includes(`${Math.round(exp).toLocaleString("ko-KR")}원`), "인정경비 1원 정밀 표기");
  assert.ok(getEl("r-std").innerHTML.includes(`${std.toLocaleString("ko-KR")}원`), "기준경비율 1원 정밀 표기");
  assert.match(getEl("r-note").textContent, /2\.2%/);
  // 계속적·반복적 인적용역 사업소득은 소액부징수 대상이 아니다(소득세법 §86 1호 괄호, 시행령 §149의3)
  assert.ok(!getEl("r-note").textContent.includes("5만원 미만"), "소액부징수 미징수 문구가 남아 있으면 안 됨");
  assert.match(getEl("r-note").textContent, /1,000원 미만이어도 원천징수합니다\(§86 1호·시행령 §149의3\)/);
  assert.ok(!RATES_HTML.includes("지급액 5만원 미만"), "안내 문단에도 미징수 문구가 없어야 함");
  assert.match(RATES_HTML, /원천징수세액이 1,000원 미만이어도 원천징수합니다\(소득세법 제86조제1호, 같은 법 시행령 제149조의3\)/);
  assert.match(getEl("r-note").textContent, /의료보건용역·보험모집·방문판매·음료품배달/);
  assert.match(getEl("r-note").textContent, /소득세법 §129①3·부칙 §16/);

  // 비인적용역 일반 업종에는 940 원천징수 안내가 붙지 않는다
  const nonHumanRow = RATES_DATA.rows.find((r) => !r.c.startsWith("940") && r.b > 0 && r.k > 0);
  assert.ok(nonHumanRow);
  api.pick(nonHumanRow.c);
  getEl("rev").value = "1234.5"; // 12,345,000원
  api.calc();
  const rev2 = 12_345_000;
  const simple2 = Math.round(rev2 - rev2 * (nonHumanRow.b / 100));
  assert.ok(getEl("r-simple").innerHTML.includes(`${simple2.toLocaleString("ko-KR")}원`));
  assert.ok(!getEl("r-note").textContent.includes("[2027 원천징수 개정]"));
});

test("WCA-03b: 보조금 공고 판독기가 2026~2027 단년도 민간 보조사업 범위를 지원하고 정산검증(1억/3억)·회계감사(10억) 기준을 유지한다", () => {
  assert.match(GRANT_HTML, /2026년 또는 2027년에 처음 교부결정을 받아 같은 회계연도에 종료하는/);
  assert.match(GRANT_HTML, /현행\(2026~2027 회계연도\) 법령 기준/);
  assert.match(GRANT_JS, /2026~2027 단년도 민간 단독사업 여부/);
  assert.ok(!GRANT_HTML.includes("2026년에 시작해 한 해 안에 끝나는"));
  assert.match(GRANT_JS, /fund==='national'\?100000000:300000000/);
  assert.match(GRANT_JS, /1000000000/);
});
