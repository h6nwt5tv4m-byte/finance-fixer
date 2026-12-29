import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HTML_PATH = path.resolve(HERE, "../../oegam/index.html");
const html = fs.readFileSync(HTML_PATH, "utf8");

function loadOegamApp() {
  const inlineBlocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(inlineBlocks.length, 1, "oegam/index.html inline script block");
  const nodes = new Map();
  const makeEl = (id = "") => ({
    id,
    value: "",
    hidden: true,
    className: "",
    textContent: "",
    innerHTML: "",
    dataset: {},
    children: [],
    setAttribute() {},
    addEventListener() {},
    append(...cs) {
      this.children.push(...cs);
    },
    replaceChildren(...cs) {
      this.children = [...cs];
    },
    scrollIntoView() {},
  });
  const getEl = (id) => {
    if (!nodes.has(id)) nodes.set(id, makeEl(id));
    return nodes.get(id);
  };
  const windowObj = {};
  const documentObj = {
    getElementById: getEl,
    createElement: (tag) => makeEl(tag),
  };
  vm.runInNewContext(inlineBlocks[0], {
    window: windowObj,
    document: documentObj,
    Date,
    Number,
    String,
    Set,
    Math,
  });
  return { windowObj, getEl };
}

test("WCA-01: 2026~2029 외부감사인 선임기한이 법정공휴일(2028-05-02 부처님오신날 · 2029-02-12~14 설날 등)을 정확히 이월한다", () => {
  const { windowObj } = loadOegamApp();
  const { __deadlines: deadlines } = windowObj;

  // 2026: 2/14(토) → 2/19(목) [2/16~18 설 연휴], 4/30(목) → 4/30(목)
  const d2026 = deadlines(2026);
  assert.equal(d2026.contIso, "2026-02-19");
  assert.equal(d2026.firstIso, "2026-04-30");

  // 2027: 2/14(일) → 2/15(월), 4/30(금) → 4/30(금)
  const d2027 = deadlines(2027);
  assert.equal(d2027.contIso, "2027-02-15");
  assert.equal(d2027.firstIso, "2027-04-30");

  // 2028: 2/14(월) → 2/14(월); 4/30(일) + 5/1(월, 노동절) + 5/2(화, 부처님오신날) → 2028-05-03(수)
  const d2028 = deadlines(2028);
  assert.equal(d2028.contIso, "2028-02-14");
  assert.equal(d2028.firstIso, "2028-05-03");

  // 2029: 2/14(수, 설날 연휴 2/12~2/14) → 2029-02-15(목); 4/30(월) → 2029-04-30(월)
  const d2029 = deadlines(2029);
  assert.equal(d2029.contIso, "2029-02-15");
  assert.equal(d2029.firstIso, "2029-04-30");
});

test("WCA-01: 주식회사·유한회사·전환 5년 특례 판정 및 내부회계관리제도 예외(종업원 6명 미만·유한회사·1,000억원 집단) 명시", () => {
  const { windowObj } = loadOegamApp();
  const { __judge: judge } = windowObj;
  const EOK = 1e8;

  // 주식회사 4개 중 2개 충족 → 대상
  const s1 = judge("stock", 125 * EOK, 80 * EOK, 50 * EOK, 10, null, null, 2027);
  assert.equal(s1.subject, true);
  assert.match(s1.basis, /4개 중 2개/);

  // 유한회사 5개 중 2개만 충족 → 비대상, 3개 충족 → 대상
  const l1 = judge("ltd", 125 * EOK, 80 * EOK, 50 * EOK, 10, 10, null, 2027);
  assert.equal(l1.subject, false);
  const l2 = judge("ltd", 125 * EOK, 80 * EOK, 50 * EOK, 10, 50, null, 2027);
  assert.equal(l2.subject, true);

  // 2024-06-01 주식→유한 전환 법인의 2027 사업연도(5년 이내) → 주식회사 기준(2개 충족 시 대상)
  const conv = judge("ltd", 125 * EOK, 80 * EOK, 50 * EOK, 10, 10, "2024-06-01", 2027);
  assert.equal(conv.subject, true);
  assert.equal(conv.converted, true);

  // 내부회계관리제도 면제·적용 경계 법령 문구 검증
  assert.match(html, /종업원 6명 미만/);
  assert.match(html, /외감규정 제6조의2|시행령 제9조제1항/);
  assert.match(html, /유한회사/);
  assert.match(html, /1,000억원/);
});
