// 세무 시뮬레이터 시험 공용 도구. 실행: node --test scripts/tax-check-tests/*.test.mjs
// TAXCHECK_DIR 로 다른 판본의 tax-check 폴더를 지정할 수 있다(기본: 이 저장소).
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";

const here = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(here, "..", "..");
export const DIR = process.env.TAXCHECK_DIR || path.join(REPO, "tax-check");
export const E = await import(pathToFileURL(path.join(DIR, "engine.js")).href);
export const src = (name) => fs.readFileSync(path.join(DIR, name), "utf8");

/** 프리셋(깊은 복사)에 patch 를 덮어 계산한다. patch 값이 undefined 이면 그 칸을 지운다(미입력). */
export function ev(tab, presetIdx, patch = {}) {
  const values = { ...E.clonePresetValues(tab, presetIdx), ...patch };
  for (const k of Object.keys(values)) if (values[k] === undefined) delete values[k];
  return E.evaluateTab(tab, { ...values, schemaVersion: E.SCHEMA_VERSION });
}
export const evRaw = (tab, values) => E.evaluateTab(tab, { ...values, schemaVersion: E.SCHEMA_VERSION });

/** 화면·복사에 나가는 모든 글(배지·문장·카드·표·차단 목록·경보·요약 글) */
export function shownText(r) {
  if (!r.view) return (r.errors || []).join("\n");
  const v = r.view;
  const cells = v.tables.flatMap((t) => [t.title, ...t.rows.flatMap((row) => row.cells.map((c) => (c && typeof c === "object" ? `${c.text} ${c.note || ""}` : String(c))))]);
  return [
    v.badge ? v.badge.text : "", v.headline, v.summary,
    ...v.kpis.map((k) => `${k.label} ${k.value} ${k.tag || ""} ${k.sub || ""}`),
    ...cells,
    ...v.blocked.map((b) => `${b.label} ${b.statusText} ${b.reason}`),
    ...v.alerts.map((a) => `${a.title} ${a.body}`),
    E.formatSummaryText(r),
  ].join("\n");
}
/** 글 안의 원 단위 금액(1,000원 이상) 목록 */
export const amountsIn = (text) => text.match(/\d{1,3}(?:,\d{3})+원/g) || [];
export const won = (n) => `${n.toLocaleString("ko-KR")}원`;
export const st = (r, id) => r.items[id].status;
export const val = (r, id) => r.items[id].value;
