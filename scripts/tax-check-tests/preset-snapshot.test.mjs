// [분류 4] 프리셋 스냅샷 — 대표 사례의 입력·전제·출력과 칼럼 HTML 의 해당 위치 숫자를 한 파일(preset-snapshot.json)에 고정한다.
// 칼럼 대조는 "그 숫자가 문서 어딘가에 있다"가 아니라 지정한 표의 행·칸 또는 목록 항목의 지정 문구 바로 뒤를 본다.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { E, REPO, ev, shownText, won } from "./_load.mjs";

const SNAP = JSON.parse(fs.readFileSync(path.join(REPO, "scripts", "tax-check-tests", "preset-snapshot.json"), "utf8"));
const strip = (html) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const htmlCache = new Map();
const html = (file) => {
  if (!htmlCache.has(file)) htmlCache.set(file, fs.readFileSync(path.join(REPO, file), "utf8"));
  return htmlCache.get(file);
};

/** 칼럼 HTML 의 지정 위치 글. table-row: 첫 칸이 row 로 시작하는 유일한 행의 cell 번째 칸 / list-item: item 으로 시작하는 유일한 목록 항목 */
function columnText(pos) {
  const doc = html(pos.file);
  if (pos.kind === "table-row") {
    const rows = [...doc.matchAll(/<tr>([\s\S]*?)<\/tr>/g)]
      .map((m) => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => strip(c[1])))
      .filter((cells) => cells.length > 0 && cells[0].startsWith(pos.row));
    assert.equal(rows.length, 1, `${pos.file}: '${pos.row}' 행이 정확히 1개여야 한다 (${rows.length})`);
    assert.ok(pos.cell >= 1 && pos.cell < rows[0].length, `${pos.file}: '${pos.row}' 행에 ${pos.cell}번째 칸이 없다`);
    return rows[0][pos.cell];
  }
  const items = [...doc.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => strip(m[1])).filter((t) => t.startsWith(pos.item));
  assert.equal(items.length, 1, `${pos.file}: '${pos.item}' 목록 항목이 정확히 1개여야 한다 (${items.length})`);
  const at = items[0].indexOf(pos.before);
  assert.ok(at >= 0, `${pos.file}: '${pos.item}' 항목에 '${pos.before}' 문구가 없다`);
  return items[0].slice(at + pos.before.length);
}

const outputOf = (r, pathStr) => {
  const [id, key] = pathStr.split("#");
  const it = r.items[id];
  if (it.status !== "ok") return { status: it.status };
  return key ? it.value[key] : it.value;
};
/** 엔진 값이 칼럼에 찍히는 모양 */
const shownAs = (pathStr, value) => {
  if (pathStr.endsWith("#paybackYears")) return `${value.toFixed(2)}년`;
  if (pathStr.endsWith("#fiveYearNet")) return `${value >= 0 ? "+" : "-"}${won(Math.abs(value))}`;
  return won(value);
};

test("스냅샷 판본: 구조 버전·기준일이 엔진과 같고 프리셋 9종을 모두 담는다", () => {
  assert.equal(SNAP.schemaVersion, E.SCHEMA_VERSION);
  assert.equal(SNAP.asOfDate, E.AS_OF_DATE);
  const expected = E.TABS.flatMap((t) => t.presets.map((_, i) => `${t.id}:${i}`));
  assert.deepEqual(SNAP.presets.map((p) => `${p.tab}:${p.index}`), expected);
});

for (const p of SNAP.presets) {
  const name = `${p.tab} ${p.index + 1}번 (${p.label})`;

  test(`스냅샷 입력·전제: ${name}`, () => {
    assert.deepEqual(E.clonePresetValues(p.tab, p.index), p.inputs);
    assert.equal(E.TAB_MAP[p.tab].presets[p.index].label, p.label);
    assert.ok(p.premise && p.premise.length > 10);
    if (p.tab === "corp-conversion") assert.equal(p.inputs.nonFamilyEmployees, 0, "칼럼 전제(근로자 없는 지역가입자)와 같아야 한다");
  });

  test(`스냅샷 출력: ${name}`, () => {
    const r = ev(p.tab, p.index);
    assert.equal(r.status, p.status);
    for (const [pathStr, expected] of Object.entries(p.outputs)) assert.deepEqual(outputOf(r, pathStr), expected, pathStr);
    assert.ok(!/undefined|NaN/.test(shownText(r)));
  });

  if (p.column.length > 0) {
    test(`칼럼 위치 대조: ${name}`, () => {
      for (const pos of p.column) {
        const text = columnText(pos);
        assert.ok(text.startsWith(pos.text), `${pos.file} [${pos.row || pos.item}] 기대 '${pos.text}', 실제 '${text.slice(0, 40)}'`);
        // 칼럼에 고정한 글자는 스냅샷 출력값을 그대로 찍은 것이어야 한다
        assert.equal(pos.text, shownAs(pos.from, p.outputs[pos.from]), `${pos.from}`);
      }
    });
  }

  if (p.columnOnly.length > 0) {
    test(`칼럼에만 있는 값(도구는 금액을 내지 않음): ${name}`, () => {
      const r = ev(p.tab, p.index);
      for (const pos of p.columnOnly) {
        const text = columnText(pos);
        assert.ok(text.startsWith(pos.text), `${pos.file} [${pos.row || pos.item}] 기대 '${pos.text}', 실제 '${text.slice(0, 40)}'`);
        assert.ok(pos.note);
        if (pos.derive === "interest10y") {
          // 11회 균등 분납의 잔액 이자: 원금 × 3.1% × (10+9+…+1)/11
          assert.equal(pos.text, won(Math.round((p.outputs[pos.from] * 0.031 * 55) / 11)));
        } else {
          assert.equal(r.items[pos.from].status, "out_of_scope", pos.from);
        }
        assert.ok(!shownText(r).includes(pos.text.replace(/^\+/, "")), `${pos.text} 이 도구 화면·요약에 나오면 안 된다`);
      }
    });
  }
}

test("칼럼 ②(과밀 임대) 가정값 고지: 표 주석이 가정값임과 계산기가 계산하지 않음을 밝힌다", () => {
  const note = strip(html("columns/corporate-conversion-breakeven/index.html").match(/<p class="col-table-note">※ <a href="\/tax-check\/\?tab=corp-conversion[\s\S]*?<\/p>/)[0]);
  assert.match(note, /①은 취득세 50% 감면, ②는 대도시 중과 9\.4%를 가정했습니다/);
  assert.match(note, /②와 같은 경우 계산기는 초기 비용과 회수 기간 대신 상담을 안내합니다/);
  assert.match(note, /전환 전에는 근로자가 없는 지역가입자로 가정했습니다/);
});
