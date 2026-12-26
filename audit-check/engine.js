/**
 * 우리 기관·법인 회계감사·정산검증 의무 통합 자가진단기 — 순수 판정 엔진
 * 기준일: 2026-12-26 (국가법령정보센터 현행 법령 원문 대조)
 * 감사·검증 수행 주체 안내: 유월공인회계사감사반(제550호)
 *
 * 브라우저(<script type="module">) 및 Node.js ESM 양쪽에서 그대로 동작합니다.
 */

export const AS_OF_DATE = "2026-12-26";

export const VERDICT = Object.freeze({
  REQUIRED: "required",
  CONDITIONAL: "conditional",
  APPROACHING: "approaching",
  NOT_REQUIRED: "not_required",
  INSUFFICIENT: "insufficient",
  INVALID: "invalid",
});

export const VERDICT_META = Object.freeze({
  [VERDICT.REQUIRED]: {
    label: "의무 확정",
    shortLabel: "의무 확정",
    tone: "required",
  },
  [VERDICT.CONDITIONAL]: {
    label: "조건부 의무",
    shortLabel: "조건부 의무",
    tone: "conditional",
  },
  [VERDICT.APPROACHING]: {
    label: "임박·사전점검 권장",
    shortLabel: "임박·사전점검",
    tone: "approaching",
  },
  [VERDICT.NOT_REQUIRED]: {
    label: "해당 없음",
    shortLabel: "해당 없음",
    tone: "not_required",
  },
  [VERDICT.INSUFFICIENT]: {
    label: "입력 부족 — 판정 불가",
    shortLabel: "판정 불가",
    tone: "insufficient",
  },
  [VERDICT.INVALID]: {
    label: "입력 확인 필요",
    shortLabel: "입력 오류",
    tone: "invalid",
  },
});

export const DISCLAIMER_TEXT =
  `기준일 ${AS_OF_DATE}. 본 자가진단은 현행 법령의 대표 수치 기준을 반영한 참고용 도구이며, 최종 법정 의무 판정은 정관·재무제표·교부결정통지서·지자체 조례 등 원문 확인이 필요합니다. ` +
  `법정 회계감사·정산검증은 유월공인회계사감사반(제550호)이 수행하며, 감사업무 고객에게는 외부감사법 제6조제6항 및 공인회계사법 제21조제2항에 따라 기장·재무제표 작성·회계자문·재무정보체제 구축을 제공하지 않습니다. ` +
  `다만 외부감사법 제9조제1항에 따라 회계법인만 감사할 수 있는 회사(주권상장법인·대형비상장주식회사·금융회사)와 같은 법 제11조에 따라 감사인(회계법인)을 지정받은 회사의 외부감사는 감사반이 수행할 수 없습니다.`;

export const TRACKS = Object.freeze([
  {
    id: "oegam",
    code: "01",
    shortTitle: "비상장 외감",
    title: "비상장 주식회사·유한회사 외부감사",
    subtitle: "직전 사업연도 말 자산·부채·매출·종업원(유한회사 사원 수 포함) 기준",
    lawShort: "외부감사법 §4·§10 · 시행령 §4·§5·§9",
    presets: [
      {
        label: "자산 130억·매출 110억 제조법인",
        desc: "주식회사 2축 충족 · 첫 외감",
        values: {
          companyType: "stock",
          convertedWithin5yr: false,
          assets: 130,
          liabilities: 60,
          revenue: 110,
          employees: 65,
          members: "",
          priorAudited: false,
          exemptReason: "none",
          specialStatus: "general",
        },
      },
      {
        label: "매출 92억·부채 64억 임박 법인",
        desc: "경계 85~99% 구간 · 사전점검",
        values: {
          companyType: "stock",
          convertedWithin5yr: false,
          assets: 95,
          liabilities: 64,
          revenue: 92,
          employees: 48,
          members: "",
          priorAudited: false,
          exemptReason: "none",
          specialStatus: "general",
        },
      },
      {
        label: "자산 140억·사원 60명 유한회사",
        desc: "유한회사 5축 중 3축 충족",
        values: {
          companyType: "llc",
          convertedWithin5yr: false,
          assets: 140,
          liabilities: 55,
          revenue: 105,
          employees: 70,
          members: 60,
          priorAudited: false,
          exemptReason: "none",
          specialStatus: "general",
        },
      },
    ],
  },
  {
    id: "subsidy",
    code: "02",
    shortTitle: "보조금 정산",
    title: "국고·지방보조금 정산검증·회계감사",
    subtitle: "사업별 검증(국고 1억·지방 3억) 및 기관 합산 특정사업자 회계감사(10억)",
    lawShort: "보조금법 §27·§27의2 · 지방보조금법 §17·§18",
    presets: [
      {
        label: "국고 12억 복지관",
        desc: "정산검증 + 특정사업자 회계감사",
        values: {
          recipientType: "private",
          nationalProjectAmount: 4.5,
          nationalOrgTotal: 12,
          localProjectAmount: 2.0,
          localOrgTotal: 2.0,
          includedInNationalVerification: false,
          otherLawAudited: false,
          priorSpecificAuditSubmitted: false,
          singleContractAmount: 2800,
        },
      },
      {
        label: "국고 1.5억·지방 3.5억 협회",
        desc: "국고·지방 각 정산검증 의무",
        values: {
          recipientType: "private",
          nationalProjectAmount: 1.5,
          nationalOrgTotal: 1.5,
          localProjectAmount: 3.5,
          localOrgTotal: 3.5,
          includedInNationalVerification: false,
          otherLawAudited: false,
          priorSpecificAuditSubmitted: false,
          singleContractAmount: 1800,
        },
      },
      {
        label: "국고 0.9억 임박 소규모 사업",
        desc: "1억 문턱 직전 · 사전점검",
        values: {
          recipientType: "private",
          nationalProjectAmount: 0.9,
          nationalOrgTotal: 0.9,
          localProjectAmount: 0,
          localOrgTotal: 0,
          includedInNationalVerification: false,
          otherLawAudited: false,
          priorSpecificAuditSubmitted: false,
          singleContractAmount: 0,
        },
      },
    ],
  },
  {
    id: "nonprofit",
    code: "03",
    shortTitle: "공익·복지·사학",
    title: "공익법인·사회복지법인·사립학교",
    subtitle: "외부회계감사(100억/50억/20억) · 외부전문가 세무확인(5억/3억) · 결산공시",
    lawShort: "상증세법 §50·§50의3 · 사회복지사업법 §23 · 사립학교법 §31",
    presets: [
      {
        label: "장부 80억·공시가 115억 장학재단",
        desc: "부동산 평가액 반영으로 외부감사 확정",
        values: {
          entityType: "public_corp",
          prevAssetsBook: 80,
          prevAssetsEval: 115,
          prevRevenue: 12,
          prevContribution: 5,
          currAssets: 115,
          currRevenuePlusContrib: 17,
          unspecifiedDonors: false,
          baiAudited: false,
          over5pctStock: false,
        },
      },
      {
        label: "자산 35억·수입 18억 사회복지법인",
        desc: "외부감사 면제 · 세무확인·3/31 결산",
        values: {
          entityType: "welfare",
          prevAssetsBook: 35,
          prevAssetsEval: 35,
          prevRevenue: 15,
          prevContribution: 3,
          currAssets: 36,
          currRevenuePlusContrib: 18,
          unspecifiedDonors: false,
          baiAudited: false,
          over5pctStock: false,
        },
      },
      {
        label: "대학교육기관 설치 사립학교법인",
        desc: "규모 무관 사립학교법 외부감사 의무",
        values: {
          entityType: "school_univ",
          prevAssetsBook: 420,
          prevAssetsEval: 420,
          prevRevenue: 180,
          prevContribution: 8,
          currAssets: 420,
          currRevenuePlusContrib: 188,
          unspecifiedDonors: false,
          baiAudited: false,
          over5pctStock: false,
        },
      },
    ],
  },
  {
    id: "local_entity",
    code: "04",
    shortTitle: "출자·출연기관",
    title: "지방 출자·출연기관 결산감사",
    subtitle: "출연기관(자산 100억·수익 10억) · 출자기관(외감법 기준) · 감사 용역 수의계약(2천만 1인·1억 2인 견적)",
    lawShort: "지방출자출연법 §19 · 시행령 §14조의2 · 지방계약령 §30",
    presets: [
      {
        label: "수익 28억·보수 1,200만 문화재단",
        desc: "출연기관 감사 의무 · 1인 수의 가능",
        values: {
          orgType: "contributed",
          assetsBook: 45,
          assetsEval: 45,
          annualRevenue: 28,
          assets: "",
          liabilities: "",
          revenue: "",
          employees: "",
          estimatedFee: 1200,
        },
      },
      {
        label: "수익 9.2억·자산 30억 장학재단",
        desc: "수익 10억 문턱 임박 · 사전점검",
        values: {
          orgType: "contributed",
          assetsBook: 30,
          assetsEval: 30,
          annualRevenue: 9.2,
          assets: "",
          liabilities: "",
          revenue: "",
          employees: "",
          estimatedFee: 800,
        },
      },
      {
        label: "자산 210억·매출 135억 시 출자법인",
        desc: "출자기관 외감법 2축 충족",
        values: {
          orgType: "invested",
          assetsBook: "",
          assetsEval: "",
          annualRevenue: "",
          assets: 210,
          liabilities: 85,
          revenue: 135,
          employees: 62,
          estimatedFee: 2400,
        },
      },
    ],
  },
  {
    id: "jiphap",
    code: "05",
    shortTitle: "집합건물",
    title: "집합건물 관리단 법정 회계감사",
    subtitle: "지식산업센터·오피스텔·상가·비의무관리 공동주택 (150호·3억 / 50~149호 1/5 요구)",
    lawShort: "집합건물법 §26조의2·§66 · 시행령 §6조의2~§6조의4",
    presets: [
      {
        label: "180호 지식산업센터",
        desc: "관리비(사용료 포함) 6.5억 · 매년 의무",
        values: {
          units: 180,
          managementFee: 6.5,
          repairReserve: 1.8,
          excludedBuilding: "none",
          unAudited3Years: false,
          ownerRequestOneFifth: false,
          waiverResolved: false,
          hasManagementCommittee: true,
        },
      },
      {
        label: "95호 오피스텔 (관리비 3.4억)",
        desc: "50~149호 · 구분소유자 1/5 요구 시 의무",
        values: {
          units: 95,
          managementFee: 3.4,
          repairReserve: 0.9,
          excludedBuilding: "none",
          unAudited3Years: false,
          ownerRequestOneFifth: false,
          waiverResolved: false,
          hasManagementCommittee: false,
        },
      },
      {
        label: "160호 상가 (관리비 2.7억)",
        desc: "3억 문턱 임박 · 사용료 합산 재점검",
        values: {
          units: 160,
          managementFee: 2.7,
          repairReserve: 0.6,
          excludedBuilding: "none",
          unAudited3Years: false,
          ownerRequestOneFifth: false,
          waiverResolved: false,
          hasManagementCommittee: false,
        },
      },
    ],
  },
  {
    id: "apt",
    code: "06",
    shortTitle: "공동주택(아파트)",
    title: "공동주택(아파트) 외부회계감사",
    subtitle: "의무관리대상 공동주택(300세대↑·150세대↑ 승강기/난방/주상복합) 매년 의무",
    lawShort: "공동주택관리법 §2·§26·§99·§102 · 시행령 §27",
    presets: [
      {
        label: "520세대 아파트 단지",
        desc: "300세대↑ 의무관리대상 · 매년 의무",
        values: {
          households: 520,
          hasElevator: true,
          hasCentralHeating: false,
          isMixedUse: false,
          convertedMandatory: false,
          waiverConsent: false,
          recommendRequestOneTenth: false,
        },
      },
      {
        label: "180세대 승강기 아파트",
        desc: "300세대 미만 의무관리대상 · 매년 의무",
        values: {
          households: 180,
          hasElevator: true,
          hasCentralHeating: false,
          isMixedUse: false,
          convertedMandatory: false,
          waiverConsent: false,
          recommendRequestOneTenth: true,
        },
      },
      {
        label: "340세대 (2/3 서면동의 생략 검토)",
        desc: "당해 연도 생략 동의서 요건 확인",
        values: {
          households: 340,
          hasElevator: true,
          hasCentralHeating: true,
          isMixedUse: false,
          convertedMandatory: false,
          waiverConsent: true,
          recommendRequestOneTenth: false,
        },
      },
    ],
  },
]);

export const TRACK_MAP = Object.freeze(
  Object.fromEntries(TRACKS.map((t) => [t.id, t]))
);

export function parseTrackParam(raw) {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(TRACK_MAP, cleaned) ? cleaned : null;
}

export function normalizeTrackId(raw) {
  return parseTrackParam(raw) || "oegam";
}

export function buildContactUrl(trackId, extra = {}) {
  const safeTrack = normalizeTrackId(trackId);
  const params = new URLSearchParams();
  params.set("topic", "회계감사·검토");
  params.set("track", safeTrack);
  params.set("utm_source", extra.utmSource || "selfcheck");
  if (extra.utmCampaign) {
    params.set("utm_campaign", String(extra.utmCampaign).slice(0, 64));
  }
  return `https://finance-fixer.net/contact/apply/?${params.toString()}`;
}

export function parseNonNegativeNumber(
  raw,
  { allowFloat = true, max = 1e12, label = "입력값" } = {}
) {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  if (typeof raw === "boolean") {
    return { ok: false, error: `${label}에는 숫자만 입력해 주세요.` };
  }
  if (typeof raw === "string") {
    const trimmed = raw.replace(/,/g, "").trim();
    if (trimmed === "") return { ok: true, value: null };
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(trimmed)) {
      return { ok: false, error: `${label}에 올바른 숫자를 입력해 주세요.` };
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num)) {
      return { ok: false, error: `${label}에 유한한 숫자를 입력해 주세요.` };
    }
    if (num < 0) {
      return { ok: false, error: `${label}은(는) 0 이상이어야 합니다.` };
    }
    if (!allowFloat && !Number.isInteger(num)) {
      return { ok: false, error: `${label}은(는) 정수로 입력해 주세요.` };
    }
    if (num > max) {
      return { ok: false, error: `${label}이(가) 허용 범위를 초과했습니다.` };
    }
    return { ok: true, value: num };
  }
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) {
      return { ok: false, error: `${label}에 올바른 숫자를 입력해 주세요.` };
    }
    if (raw < 0) {
      return { ok: false, error: `${label}은(는) 0 이상이어야 합니다.` };
    }
    if (!allowFloat && !Number.isInteger(raw)) {
      return { ok: false, error: `${label}은(는) 정수로 입력해 주세요.` };
    }
    if (raw > max) {
      return { ok: false, error: `${label}이(가) 허용 범위를 초과했습니다.` };
    }
    return { ok: true, value: raw };
  }
  return { ok: false, error: `${label} 형식이 올바르지 않습니다.` };
}

// 표시용 반올림이 기준값과 모순되지 않게 한다(예: 0.999억을 "1억 원"으로 적고 "1억 원 이상 미충족"이라고 하면 안 된다).
// 정해진 자릿수로 반올림해도 값이 같으면 종전 표시 그대로, 달라지면 반올림하지 않고 입력한 자릿수 그대로 적는다.
function fmtNumberNoRounding(v, digits) {
  const n = Number(v);
  const factor = 10 ** digits;
  if (Math.round(n * factor) / factor === n) {
    return n.toLocaleString("ko-KR", { maximumFractionDigits: digits });
  }
  const plain = String(n);
  if (!/^\d+\.\d+$/.test(plain)) {
    return n.toLocaleString("ko-KR", { maximumFractionDigits: 20 });
  }
  const [intPart, fracPart] = plain.split(".");
  return `${Number(intPart).toLocaleString("ko-KR")}.${fracPart}`;
}

function fmtEok(v) {
  if (v === null || v === undefined) return "미입력";
  return `${fmtNumberNoRounding(v, 2)}억 원`;
}

function fmtMan(v) {
  if (v === null || v === undefined) return "미입력";
  return `${fmtNumberNoRounding(v, 0)}만 원`;
}

function fmtCount(v, unit) {
  if (v === null || v === undefined) return "미입력";
  return `${Number(v).toLocaleString("ko-KR")}${unit}`;
}

function isApproaching(val, threshold, ratio = 0.85) {
  return val !== null && val !== undefined && val >= threshold * ratio && val < threshold;
}

/*
 * 빈칸(미입력) 처리 — 빈칸을 0으로 보지 않는다.
 * 각 수치를 "가능한 범위(lo~hi)"로 두고 기준값과 비교해 3값(true/false/null)으로 판정한다.
 *  - true : 입력된 값만으로 기준 이상이 확정
 *  - false: 입력된 값만으로 기준 미만이 확정
 *  - null : 빈칸 때문에 확정할 수 없음(→ "입력 부족 — 판정 불가")
 * 0을 직접 입력하면 lo=hi=0 으로 확정값이 된다.
 */
function rangeOf(value, lo = 0, hi = Infinity) {
  return value === null || value === undefined
    ? { lo, hi, known: false }
    : { lo: value, hi: value, known: true };
}

function triGte(range, threshold) {
  if (range.lo >= threshold) return true;
  if (range.hi < threshold) return false;
  return null;
}

function triOr(...xs) {
  if (xs.some((x) => x === true)) return true;
  if (xs.every((x) => x === false)) return false;
  return null;
}

function triRow(tri, value, threshold, labels = {}) {
  if (tri === true) return { status: "met", statusLabel: labels.met || "충족" };
  if (tri === null) return { status: "missing", statusLabel: "미입력" };
  return isApproaching(value, threshold)
    ? { status: "approaching", statusLabel: "임박" }
    : { status: "unmet", statusLabel: labels.unmet || "미충족" };
}

const INSUFFICIENT_HEADLINE = "입력이 부족해 의무 여부를 판정할 수 없습니다.";

function insufficientSummary(missingFields, known = "") {
  return (
    `다음 칸을 입력하면 판정할 수 있습니다: ${missingFields.join(" · ")}. ` +
    "빈칸은 0으로 보지 않으므로, 해당 금액·인원이 없으면 0을 입력해 주세요." +
    (known ? ` ${known}` : "")
  );
}

function partialInputNote(missingFields) {
  return `미입력 칸(${missingFields.join(" · ")})은 판정에 반영하지 않았습니다. 이 칸을 입력하면 추가 의무 여부까지 확인할 수 있습니다(빈칸은 0으로 보지 않습니다).`;
}

function invalidResult(trackId, errors, typeNotices = []) {
  const track = TRACK_MAP[trackId] || TRACKS[0];
  return {
    items: [],
    badgeText: VERDICT_META[VERDICT.INVALID].label,
    limits: [],
    // 수치가 없어 판정은 못 하지만 법인 유형만으로 확정되는 안내(판정과 별도 줄로 보여준다)
    typeNotices,
    sentenceMeta: { deadlines: [], sanctions: [], checklist: [] },
    trackId: track.id,
    trackTitle: track.title,
    verdict: VERDICT.INVALID,
    verdictLabel: VERDICT_META[VERDICT.INVALID].label,
    headline: "입력값을 확인해 주세요.",
    summary: errors.join(" "),
    errors,
    missingFields: [],
    criteria: [],
    statutes: [track.lawShort],
    deadlines: [],
    sanctions: [],
    notes: [],
    checklist: [],
    contactUrl: buildContactUrl(track.id),
    asOfDate: AS_OF_DATE,
  };
}

/*
 * ───────── 결과 조립 공통부 (설계 메모 v2, 2026-12-20) ─────────
 * 분야별 판정기는 verdict·기준표·missingFields 를 종전대로 내고, 여기에 더해
 *  - items: 의무(duty)·속성(attribute)·독립 안내(info) — 개별 요건 계산 결과를 조합한 최종 결과
 *  - 적용 조건이 달린 기한·제재·체크리스트 문장
 * 을 낸다. finalize() 가 조건에 맞는 문장만 남기고 배지 글자를 만든다.
 * buildResultBlocks() 가 화면·복사·인쇄가 그대로 출력할 블록(판정→의무→기준표→제한→기한→제재→체크리스트→참고→공통 고지)을 만든다.
 */

// 법정 기준값 — 입력 힌트(FIELD_HINTS)와 결과 문장이 같은 값을 쓴다(단일 출처).
export const RULES = Object.freeze({
  oegam: Object.freeze({
    soloAssets: 500,
    soloRevenue: 500,
    multiAssets: 120,
    multiLiabilities: 70,
    multiRevenue: 100,
    multiEmployees: 100,
    llcMembers: 50,
    largeUnlisted: 5000, // 대형비상장주식회사(외감령 §4) — 주식회사만(외감법 §2 5호)
    largeUnlistedGroup: 1000, // 공시대상기업집단 소속·사업보고서 제출대상
    icfGeneral: 5000, // 내부회계관리제도(외감령 §9①3호) — 유한회사 제외(같은 항 1호)
    icfSpecial: 1000, // 공시대상기업집단·사업보고서 제출대상·금융회사
    icfMinEmployees: 6, // 직전 사업연도 말 종업원 6명 미만이면 내부회계관리제도 제외(외감령 §9①4호 · 외부감사규정 §6조의2)
  }),
  subsidy: Object.freeze({ nationalVerify: 1, localVerify: 3, specificAudit: 10, procurementOverMan: 2000 }),
  nonprofit: Object.freeze({ auditAssets: 100, auditSum: 50, auditContribution: 20, taxAssets: 5, taxSum: 3, periodicAssets: 1000 }),
  localEntity: Object.freeze({ contributedAssets: 100, contributedRevenue: 10 }),
  jiphap: Object.freeze({ annualUnits: 150, requestUnits: 50, amount: 3, amountUnaudited: 1 }),
  apt: Object.freeze({ households: 300, householdsWithFacility: 150 }),
});

const kr = (n) => Number(n).toLocaleString("ko-KR");

// 입력 칸 설명 — 화면(app.js)은 이 문구를 가져다 쓴다. 기준값은 RULES 에서 온다.
export const FIELD_HINTS = Object.freeze({
  oegam: Object.freeze({
    assets: `재무상태표 총자산 (단독 ${RULES.oegam.soloAssets}억 / 복수 ${RULES.oegam.multiAssets}억)`,
    liabilities: `복수 기준 ${RULES.oegam.multiLiabilities}억 원 이상`,
    revenue: `12개월 미만 시 연환산 (단독 ${RULES.oegam.soloRevenue}억 / 복수 ${RULES.oegam.multiRevenue}억)`,
    employees: `근로기준법상 근로자 기준(근로자가 아닌 임원 제외). 일용근로자(소득세법 시행령 §20①, 일반 업종 3개월 미만 계속 고용)·파견근로자 제외 (기준 ${RULES.oegam.multiEmployees}명)`,
    members: `정관 기재 사원 수 (기준 ${RULES.oegam.llcMembers}명, 유한회사 5축 중 3축)`,
    convertedWithin5yr: "등기일로부터 5년간 주식회사 기준(4축 중 2개)을 그대로 적용합니다(외감령 §5② 단서). 회사 형태는 유한회사 그대로이므로 대형비상장주식회사·내부회계관리제도는 적용되지 않습니다.",
    isFinancial: "공시대상기업집단 소속·사업보고서 제출대상이면서 금융회사이기도 하면 체크하세요. 금융회사의 감사인은 규모와 무관하게 회계법인만 가능합니다(외감법 §9①3호).",
  }),
  subsidy: Object.freeze({
    nationalProjectAmount: `간접보조금 포함 — 지자체를 거쳐 받는 사업은 국비와 매칭 지방비를 합친 간접보조금 총액(보조금법 §2 4호). 사업별 ${RULES.subsidy.nationalVerify}억 원 이상 → 정산보고서 검증 의무. 국고보조금이 없으면 0 입력`,
    nationalOrgTotal: `간접보조금은 매칭 지방비를 합친 총액으로 합산. 기관 합산 ${RULES.subsidy.specificAudit}억 원 이상 → 특정사업자 회계감사 의무 (이 사업뿐이면 사업별 금액과 같은 금액, 없으면 0 입력)`,
    localProjectAmount: `국비분은 빼고 지방비분만 입력(국고 칸에 합쳐 넣은 매칭 지방비도 여기에 다시 입력, 지방보조금법 §2 1호). 사업별 ${RULES.subsidy.localVerify}억 원 이상 → 지방보조금 정산보고서 검증 의무. 지방보조금이 없으면 0 입력`,
    localOrgTotal: `국비분은 빼고 지방비분만 합산(국고 칸에 합쳐 넣은 매칭 지방비도 포함, 지방보조금법 §2 1호). 기관 합산 ${RULES.subsidy.specificAudit}억 원 이상 → 특정지방보조사업자 회계감사 의무 (이 사업뿐이면 사업별 금액과 같은 금액, 없으면 0 입력)`,
    singleContractAmount: `추정가격 ${kr(RULES.subsidy.procurementOverMan)}만 원 초과 여부만 확인합니다. 국고보조사업 계약이면 조달청·지자체 위탁 또는 나라장터 계약 절차가 적용될 수 있습니다(통합관리지침 §21 — 재원·적용 대상·예외 인정은 교부기관에 확인).`,
    nationalVerificationCoverage: "지방보조금 검증이 제외되는 것은 지방보조사업 내용이 포함된 국고보조사업의 정산보고서 검증을 '이미 받은 경우'입니다(지방보조금법 §17② 단서). 아직 받기 전이면 '포함 예정'을 고르세요.",
    otherLawAudited: "타법 감사보고서에 보조사업 감사의견을 포함해 제출하면 특정사업자 감사보고서를 갈음할 수 있습니다(§27조의2②).",
    priorSpecificAuditSubmitted: "국고(보조금법 §27조의2① 단서)·지방(지방보조금법 §18① 단서)은 각각 별도 요건입니다. 올해 기관 합산 10억 원 이상인 바로 그 재원의 직전 회계연도 감사보고서를 제출한 경우에만 선택하세요.",
  }),
  nonprofit: Object.freeze({
    prevAssetsBook: `외부감사 기준: 총자산 ${RULES.nonprofit.auditAssets}억 원 이상 (상증령 §43③1호)`,
    prevAssetsEval: "보유 토지·건물을 장부가액과 상증법 평가액(기준시가·시가) 중 큰 금액으로 바꿔 계산한 총자산. 부동산이 없으면 장부상 총자산과 같은 금액 입력",
    prevRevenue: `법인세 과세대상 수익사업 관련 수입금액(소득세법 적용 단체는 해당 공익사업 관련 소득세법상 수입금액, 상증령 §43②1호). 받은 기부금·출연금은 출연재산 칸에 입력. 수입+출연 ${RULES.nonprofit.auditSum}억↑ 시 외부감사. 없으면 0 입력`,
    prevContribution: `출연재산 단독 ${RULES.nonprofit.auditContribution}억 원 이상 시 외부감사 의무. 없으면 0 입력`,
    currAssets: `당기 총자산 ${RULES.nonprofit.taxAssets}억↑ 또는 수입+출연 ${RULES.nonprofit.taxSum}억↑ 시 외부전문가 세무확인(2명↑). 부동산은 장부가액과 상증법 평가액 중 큰 금액으로 반영(직전 연도 수치로 대신 계산하지 않습니다)`,
    currRevenuePlusContrib: `표준서식 결산공시 및 외부전문가 세무확인 문턱(${RULES.nonprofit.taxSum}억 원) 확인. 수입금액은 법인세 과세대상 수익사업 관련 금액 기준. 없으면 0 입력(직전 연도 수치로 대신 계산하지 않습니다)`,
    unspecifiedDonors: "외부전문가 세무확인 의무가 제외됩니다(상증령 §43②2호).",
    baiAudited: "감사원 회계검사를 받는 연도분은 외부전문가 세무확인이 제외됩니다(상증령 §43②3호).",
    stock5pctStatus: "상증법 제48조제11항 각 호의 요건을 모두 갖춰 내국법인 주식 5% 초과 출연·취득·보유분이 증여세 과세에서 제외된 법인을 말합니다(국가·지자체 출연 법인 등 제외 사유 있음). 해당하면 규모 미만·업종(종교·초중고) 외부감사 및 공시 특례가 배제됩니다(상증령 §43③④·§43조의5①②). 5% 초과 주식을 출연받았다는 사실만으로는 정해지지 않으니, 확실하지 않으면 '모름'을 고르세요.",
  }),
  local_entity: Object.freeze({
    orgType: "지방출자출연법 제5조에 따라 행정안전부장관이 지정·고시한 출자·출연기관만 해당합니다(출자기관은 지자체 지분 10% 이상). 지방공사·공단 등 지방공기업, 공공기관, 민법상 사단법인은 이 법의 적용 대상이 아닙니다(법 §2①②).",
    equityStatus: "지분 50% 미만 출자기관은 법 제2조제3항 각 호(최대지분으로 기관 지배 가능 · 기관장 또는 이사 과반수 임명 관여 · 예산 또는 사업계획 승인)에 해당할 때만 제19조(결산)가 적용됩니다. 이 법 시행(2014-09-25) 전에 설립되어 최초로 지정된 출자기관은 지분 50% 미만이면 각 호에 해당해도 적용되지 않습니다(법률 제12507호 부칙 §4①).",
    assetsBook: `출연기관 기준: 총자산 ${RULES.localEntity.contributedAssets}억 원 이상 (지방출자출연령 §14조의2)`,
    assetsEval: "보유 부동산을 장부가액과 상증세법 평가액 중 큰 금액으로 바꿔 계산한 총자산. 부동산이 없으면 장부상 총자산가액과 같은 금액 입력",
    annualRevenue: `운영성과표 사업수익·손익계산서 영업수익 (기준 ${RULES.localEntity.contributedRevenue}억 원 이상)`,
    assets: `외감법 시행령 §5① 준용 (단독 ${RULES.oegam.soloAssets}억 / 복수 ${RULES.oegam.multiAssets}억)`,
    liabilities: `복수 기준 ${RULES.oegam.multiLiabilities}억 원 이상`,
    revenue: `단독 ${RULES.oegam.soloRevenue}억 / 복수 ${RULES.oegam.multiRevenue}억 원 이상`,
    employees: `복수 기준 ${RULES.oegam.multiEmployees}명 이상`,
    estimatedFee: "2,000만 원 이하 → 1인 견적 수의계약 가능(여성·장애인·청년창업기업 등과 계약하면 5,000만 원 이하), 1억 원 이하 → 2인 이상 견적 수의계약 가능(지방계약령 §25①5호마목 · §30①2호)",
    isFinancial: "공시대상기업집단 소속·사업보고서 제출대상이면서 금융회사이기도 하면 체크하세요. 금융회사의 감사인은 규모와 무관하게 회계법인만 가능합니다(외감법 §9①3호).",
  }),
  jiphap: Object.freeze({
    units: `${RULES.jiphap.annualUnits}개 이상 매년 감사 / ${RULES.jiphap.requestUnits}~${RULES.jiphap.annualUnits - 1}개 구분소유자 1/5 요구 시 감사. 여러 동을 단지관리단이 함께 관리하면 그 단지 전체의 전유부분 수·관리비·수선적립금으로도 판정해 보세요(법 §51·§52 준용)`,
    managementFee: `사용료 포함 ${RULES.jiphap.amount}억 원 이상(${RULES.jiphap.requestUnits}~${RULES.jiphap.annualUnits - 1}호 3년 미수감 시 ${RULES.jiphap.amountUnaudited}억↑). 수선적립금과 각각 비교. 없으면 0 입력`,
    repairReserve: `잔액 ${RULES.jiphap.amount}억 원 이상(${RULES.jiphap.requestUnits}~${RULES.jiphap.annualUnits - 1}호 3년 미수감 시 ${RULES.jiphap.amountUnaudited}억↑). 관리비와 각각 비교. 없으면 0 입력`,
    hasManagementCommittee: `관리위원회가 있으면 ① 전유부분 ${RULES.jiphap.annualUnits}개 이상 매년 감사 대상의 감사인 선임과 ② 소관청·한국공인회계사회에 감사인 추천을 의뢰할 때(요구에 따른 감사 포함) 관리위원회 결의를 거쳐야 합니다(시행령 §6조의3①②).`,
    waiverResolved: "구분소유자 2/3 이상 및 의결권 2/3 이상 이중 결의 시 해당 연도에 한해 면제(법 §26조의2① 단서).",
    unAudited3Years: `${RULES.jiphap.requestUnits}~${RULES.jiphap.annualUnits - 1}호에서 3년 이상 미수감 시 금액 기준이 ${RULES.jiphap.amount}억 원에서 ${RULES.jiphap.amountUnaudited}억 원으로 낮아집니다(시행령 §6조의2②2호).`,
    ownerRequestOneFifth: `${RULES.jiphap.requestUnits}~${RULES.jiphap.annualUnits - 1}호 요건 충족 건물에서 1/5 이상 연서 요구 시 회계감사를 받아야 합니다(법 §26조의2③).`,
  }),
  apt: Object.freeze({
    households: `분양 공동주택 기준(임대주택 단지는 이 판정 대상이 아님). ${RULES.apt.households}세대 이상, 또는 ${RULES.apt.householdsWithFacility}세대 이상(승강기·중앙/지역난방·주상복합)은 의무관리대상`,
    hasElevator: "150세대 이상으로서 승강기가 설치된 공동주택은 의무관리대상입니다(법 §2①2호나목).",
    hasCentralHeating: "150세대 이상 중앙·지역난방 단지는 의무관리대상입니다(법 §2①2호다목).",
    isMixedUse: "주택이 150세대 이상인 주상복합은 의무관리대상입니다(법 §2①2호라목).",
    convertedMandatory: "150세대 미만 등도 입주자등 동의로 의무관리대상 전환 시 매년 회계감사 의무 적용(법 §2①2호마목).",
    waiverConsent: "동의서에 미수감 사유를 명확히 기재하고 관리규약에 따라 보관해야 합니다(법 §26①·⑦·⑧).",
    recommendRequestOneTenth: "회계감사를 받는 연도에는 입주자대표회의가 지자체장 또는 한국공인회계사회에 추천을 의뢰해 그중에서 감사인을 선정해야 합니다(법 §26④ — 같은 조 제1항에 따른 회계감사의 감사인 선정 절차).",
  }),
});

export const ITEM_STATUS = Object.freeze({
  CONFIRMED: "confirmed",
  CONDITIONAL: "conditional",
  UNDETERMINED: "undetermined",
  APPROACHING: "approaching",
  NOT_APPLICABLE: "not_applicable",
  EXCLUDED: "excluded",
});
const IS = ITEM_STATUS;
const ITEM_STATUS_LABEL = Object.freeze({
  confirmed: "확정",
  conditional: "조건부",
  undetermined: "입력 부족",
  approaching: "임박",
  not_applicable: "미해당",
  excluded: "제외",
});
const RANK_ORDER = { main: 0, sub: 1, base: 2, proc: 3 };
const KIND_ORDER = { duty: 0, attribute: 1, info: 2 };
const isOn = (s) => s === IS.CONFIRMED || s === IS.CONDITIONAL;
const isMaybe = (s) => s === IS.UNDETERMINED || s === IS.APPROACHING;

// 3값(true/false/null) → 상태
const triStatus = (tri, onTrue = IS.CONFIRMED, onFalse = IS.NOT_APPLICABLE) =>
  tri === true ? onTrue : tri === null ? IS.UNDETERMINED : onFalse;

function mkItem(kind, rank, id, short, title, status, detail, cite = "", extra = {}) {
  return {
    id,
    kind,
    rank,
    short,
    title,
    status,
    statusLabel:
      extra.statusLabel || (kind !== "duty" && status === IS.UNDETERMINED ? "미확정" : ITEM_STATUS_LABEL[status]),
    detail,
    cite,
    requiredInputs: extra.requiredInputs || [],
    value: extra.value ?? null,
    badgeSuffix: extra.badgeSuffix || "",
  };
}
const duty = (rank, ...rest) => mkItem("duty", rank, ...rest);
const attr = (...rest) => mkItem("attribute", "proc", ...rest);
const info = (...rest) => mkItem("info", "proc", ...rest);
// 적용 조건이 달린 문장: W("문장", "의무 id", …) — 그 의무 중 하나가 확정일 때만 실행 안내로 출력한다.
const W = (text, ...when) => [text, when];

/*
 * 감사인 자격 공통 계산 — 외감 분야와 출자기관이 같이 쓴다.
 * legalForm(법적 회사 형태)은 필수 인자다. 규모 판정에 쓰는 기준(조직변경 5년 이내 유한회사 = 주식회사 기준)과 다르다.
 *  - 대형비상장주식회사: 주식회사만(외감법 §2 5호) → 유한회사는 조직변경 5년 이내여도 해당 없음
 *  - 내부회계관리제도: 유한회사 제외(외감령 §9①1호)
 *  - 금융회사: 회사 형태와 무관하게 회계법인만(외감법 §9①3호)·3개 사업연도 동일 감사인(§10③)
 * 반환값은 3값(true/false/null=자산총액 미입력으로 미확정).
 *  - 내부회계관리제도 종업원 예외(외감령 §9①4호 · 외부감사규정 §6조의2): 직전 사업연도 말 종업원 6명 미만이면
 *    자산 규모·기업집단·금융회사 여부와 무관하게 제외. employees 를 넘긴 호출(외감 분야)에만 적용한다
 *    (null=종업원 수 빈칸 → 자산이 기준 이상이면 미확정). employees 를 넘기지 않으면 종전대로 자산만 본다.
 *    icfAssetTri 는 자산 기준만 본 결과, icfNeedsEmployees 는 종업원 수 빈칸 때문에 미확정인지를 뜻한다.
 */
function auditorFacts({ legalForm, isFinancial, isGroup, assets, employees }) {
  if (legalForm !== "stock" && legalForm !== "llc") throw new Error("auditorFacts: legalForm 필수");
  const largeThreshold = isGroup ? RULES.oegam.largeUnlistedGroup : RULES.oegam.largeUnlisted;
  const icfThreshold = isGroup || isFinancial ? RULES.oegam.icfSpecial : RULES.oegam.icfGeneral;
  const largeTri = legalForm === "stock" ? triGte(rangeOf(assets), largeThreshold) : false;
  const icfAssetTri = legalForm === "stock" ? triGte(rangeOf(assets), icfThreshold) : false;
  const useEmployees = employees !== undefined;
  const icfFewEmployees = useEmployees && employees !== null && employees < RULES.oegam.icfMinEmployees;
  const icfNeedsEmployees = useEmployees && employees === null && icfAssetTri === true;
  const icfTri = icfAssetTri === false || icfFewEmployees ? false : icfNeedsEmployees ? null : icfAssetTri;
  const firmOnlyTri = isFinancial ? true : largeTri;
  return {
    largeThreshold,
    icfThreshold,
    largeTri,
    icfTri,
    icfAssetTri,
    icfFewEmployees: legalForm === "stock" && icfFewEmployees,
    icfNeedsEmployees,
    firmOnlyTri,
  };
}

const FIN_SCOPE_TEXT =
  "금융회사: 이 결과는 외부감사법의 수치 기준만 본 것입니다. 개별 금융업법·감독규정에 따른 감사 및 결산서류 제출 여부는 이 진단 범위 밖이므로 소관 감독기관 기준으로 별도 확인하세요.";

/*
 * 결과 마무리 — 조건에 맞는 문장만 남기고 배지 글자를 만든다.
 *  - 조건(when)의 의무가 확정 → 그대로 출력
 *  - 조건부·미확정·임박 → 기한·제재는 "「의무」 대상이 되는 경우: …" 로 참고에 옮긴다(체크리스트는 버린다)
 *  - 미해당·제외 → 버린다
 */
function finalize(base, { items = [], deadlines = [], sanctions = [], checklist = [], notes = [], limits = [] }) {
  const sorted = items
    .map((it, i) => [it, i])
    .sort(
      ([a, ai], [b, bi]) =>
        KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
        (a.kind === "duty" ? RANK_ORDER[a.rank] - RANK_ORDER[b.rank] : 0) ||
        ai - bi
    )
    .map(([it]) => it);
  const byId = Object.fromEntries(sorted.map((it) => [it.id, it]));
  const outNotes = [...notes];
  const sentenceMeta = {};
  const pick = (name, list) => {
    const texts = [];
    const whens = [];
    for (const entry of list) {
      const [text, when] = Array.isArray(entry) ? entry : [entry, []];
      const related = when.map((id) => byId[id]).filter(Boolean);
      if (!when.length || related.some((it) => it.status === IS.CONFIRMED)) {
        texts.push(text);
        whens.push(when);
      } else if (name !== "checklist") {
        const maybe = related.filter((it) => it.status === IS.CONDITIONAL || isMaybe(it.status));
        if (maybe.length) outNotes.push(`「${maybe.map((it) => it.title).join(" · ")}」 대상이 되는 경우: ${text}`);
      }
    }
    sentenceMeta[name] = whens;
    return texts;
  };
  const out = {
    ...base,
    deadlines: pick("deadlines", deadlines),
    sanctions: pick("sanctions", sanctions),
    checklist: pick("checklist", checklist),
  };
  // 배지: 의무를 상태별로 묶어 "대상 상태" 로 잇는다. 대상 없는 상태 단독 배지는 만들지 않는다.
  const duties = sorted.filter((it) => it.kind === "duty" && it.rank !== "proc");
  const anyMainOn = duties.some((it) => it.rank !== "base" && isOn(it.status));
  const groups = [];
  for (const it of duties) {
    if (it.rank === "base" && anyMainOn) continue;
    const label = ITEM_STATUS_LABEL[it.status];
    const g = groups.find((x) => x.label === label);
    if (g) g.names.push(it.short);
    else groups.push({ label, names: [it.short] });
  }
  const suffixes = [...new Set(sorted.map((it) => it.badgeSuffix).filter(Boolean))];
  out.badgeText = [...groups.map((g) => `${g.names.join("·")} ${g.label}`), ...suffixes].join(" · ");
  out.items = sorted;
  out.notes = outNotes;
  out.limits = limits;
  out.typeNotices = base.typeNotices || [];
  out.sentenceMeta = sentenceMeta;
  return out;
}

/**
 * 1. 비상장 주식회사·유한회사 외부감사 (외감법 §4·§10 · 시행령 §4·§5·§9)
 */
export function evaluateOegam(input = {}) {
  const companyType = input.companyType ?? "stock";
  if (companyType !== "stock" && companyType !== "llc") {
    return invalidResult("oegam", ["회사 형태는 주식회사 또는 유한회사만 선택할 수 있습니다."]);
  }
  const exemptReason = input.exemptReason ?? "none";
  if (!["none", "newly_established", "other_exempt"].includes(exemptReason)) {
    return invalidResult("oegam", ["제외 사유 선택값이 올바르지 않습니다."]);
  }
  const specialStatus = input.specialStatus ?? "general";
  if (!["general", "large_group_or_report", "financial"].includes(specialStatus)) {
    return invalidResult("oegam", ["특수 지위 선택값이 올바르지 않습니다."]);
  }
  // 금융회사(금융산업구조개선법 §2 1호 금융기관·농협은행·수협은행): 규모와 무관하게 감사인은 회계법인만(외감법 §9①3호)
  // '공시대상기업집단·사업보고서 제출대상'이면서 금융회사인 경우는 isFinancial 체크로 함께 받는다.
  const isFinancial = specialStatus === "financial" || input.isFinancial === true;
  const isGroup = specialStatus === "large_group_or_report";

  const convertedWithin5yr = Boolean(input.convertedWithin5yr);
  const priorAudited = Boolean(input.priorAudited);

  const pAssets = parseNonNegativeNumber(input.assets, { label: "자산총액(억 원)" });
  const pLiab = parseNonNegativeNumber(input.liabilities, { label: "부채총액(억 원)" });
  const pRev = parseNonNegativeNumber(input.revenue, { label: "매출액(억 원)" });
  const pEmp = parseNonNegativeNumber(input.employees, { allowFloat: false, label: "종업원 수(명)" });
  const pMem = parseNonNegativeNumber(input.members, { allowFloat: false, label: "사원 수(명)" });

  const errors = [pAssets, pLiab, pRev, pEmp, pMem].filter((x) => !x.ok).map((x) => x.error);
  if (errors.length) return invalidResult("oegam", errors);

  const assets = pAssets.value;
  const liabilities = pLiab.value;
  const revenue = pRev.value;
  const employees = pEmp.value;
  const members = companyType === "llc" ? pMem.value : null;

  const effectiveType = companyType === "llc" && !convertedWithin5yr ? "llc" : "stock";
  const convertedRuleApplied = companyType === "llc" && convertedWithin5yr;
  const needCount = effectiveType === "llc" ? 3 : 2;

  if (
    exemptReason === "none" &&
    assets === null &&
    liabilities === null &&
    revenue === null &&
    employees === null &&
    members === null
  ) {
    return invalidResult("oegam", ["직전 사업연도 자산·부채·매출·종업원 수 중 1개 이상을 입력해 주세요."]);
  }

  const criteria = [
    {
      name: "자산총액 500억 원 이상 (단독)",
      input: fmtEok(assets),
      threshold: "500억 원 이상",
      status:
        assets === null
          ? "missing"
          : assets >= 500
            ? "met"
            : isApproaching(assets, 500)
              ? "approaching"
              : "unmet",
      statusLabel:
        assets === null
          ? "미입력"
          : assets >= 500
            ? "충족"
            : isApproaching(assets, 500)
              ? "임박"
              : "미충족",
      cite: "외감령 §5①1호",
    },
    {
      name: "매출액 500억 원 이상 (단독)",
      input: fmtEok(revenue),
      threshold: "500억 원 이상",
      status:
        revenue === null
          ? "missing"
          : revenue >= 500
            ? "met"
            : isApproaching(revenue, 500)
              ? "approaching"
              : "unmet",
      statusLabel:
        revenue === null
          ? "미입력"
          : revenue >= 500
            ? "충족"
            : isApproaching(revenue, 500)
              ? "임박"
              : "미충족",
      cite: "외감령 §5①2호",
    },
    {
      name: "자산총액 120억 원 이상 (복수 요건)",
      input: fmtEok(assets),
      threshold: "120억 원 이상",
      status:
        assets === null
          ? "missing"
          : assets >= 120
            ? "met"
            : isApproaching(assets, 120)
              ? "approaching"
              : "unmet",
      statusLabel:
        assets === null
          ? "미입력"
          : assets >= 120
            ? "충족"
            : isApproaching(assets, 120)
              ? "임박"
              : "미충족",
      cite: effectiveType === "llc" ? "외감령 §5②2호가목" : "외감령 §5①3호가목",
    },
    {
      name: "부채총액 70억 원 이상 (복수 요건)",
      input: fmtEok(liabilities),
      threshold: "70억 원 이상",
      status:
        liabilities === null
          ? "missing"
          : liabilities >= 70
            ? "met"
            : isApproaching(liabilities, 70)
              ? "approaching"
              : "unmet",
      statusLabel:
        liabilities === null
          ? "미입력"
          : liabilities >= 70
            ? "충족"
            : isApproaching(liabilities, 70)
              ? "임박"
              : "미충족",
      cite: effectiveType === "llc" ? "외감령 §5②2호나목" : "외감령 §5①3호나목",
    },
    {
      name: "매출액 100억 원 이상 (복수 요건)",
      input: fmtEok(revenue),
      threshold: "100억 원 이상",
      status:
        revenue === null
          ? "missing"
          : revenue >= 100
            ? "met"
            : isApproaching(revenue, 100)
              ? "approaching"
              : "unmet",
      statusLabel:
        revenue === null
          ? "미입력"
          : revenue >= 100
            ? "충족"
            : isApproaching(revenue, 100)
              ? "임박"
              : "미충족",
      cite: effectiveType === "llc" ? "외감령 §5②2호다목" : "외감령 §5①3호다목",
    },
    {
      name: "종업원 수 100명 이상 (복수 요건)",
      input: fmtCount(employees, "명"),
      threshold: "100명 이상",
      status:
        employees === null
          ? "missing"
          : employees >= 100
            ? "met"
            : isApproaching(employees, 100)
              ? "approaching"
              : "unmet",
      statusLabel:
        employees === null
          ? "미입력"
          : employees >= 100
            ? "충족"
            : isApproaching(employees, 100)
              ? "임박"
              : "미충족",
      cite: effectiveType === "llc" ? "외감령 §5②2호라목" : "외감령 §5①3호라목",
    },
  ];

  if (effectiveType === "llc") {
    criteria.push({
      name: "사원 수 50명 이상 (유한회사 복수 요건)",
      input: fmtCount(members, "명"),
      threshold: "50명 이상",
      status:
        members === null
          ? "missing"
          : members >= 50
            ? "met"
            : isApproaching(members, 50)
              ? "approaching"
              : "unmet",
      statusLabel:
        members === null
          ? "미입력"
          : members >= 50
            ? "충족"
            : isApproaching(members, 50)
              ? "임박"
              : "미충족",
      cite: "외감령 §5②2호마목",
    });
  }

  const standaloneRows = criteria.slice(0, 2);
  const multiRows = criteria.slice(2);
  const standaloneMet = standaloneRows.filter((r) => r.status === "met");
  const standaloneNear = standaloneRows.filter((r) => r.status === "approaching");
  const multiMet = multiRows.filter((r) => r.status === "met");
  const multiNear = multiRows.filter((r) => r.status === "approaching");
  const multiMissing = multiRows.filter((r) => r.status === "missing");

  // 대형비상장주식회사(외감령 §4): 일반 5천억 · 공시대상기업집단/사업보고서 제출대상 1천억.
  // 내부회계관리제도(외감법 §8① 단서 · 외감령 §9①3호): 비상장은 1천억 미만 제외, 5천억 미만도 제외하되
  // 공시대상기업집단·사업보고서 제출대상·금융회사는 5천억 미만 제외에서 빠진다(→ 1천억부터 적용).
  // 법적 회사 형태(companyType)를 넘긴다 — 규모 판정용 effectiveType(조직변경 5년 이내 = 주식회사 기준)과 다르다.
  // 내부회계관리제도는 종업원 6명 미만이면 자산 규모와 무관하게 제외된다(외감령 §9①4호 · 외부감사규정 §6조의2) → 종업원 수를 함께 넘긴다.
  const facts = auditorFacts({ legalForm: companyType, isFinancial, isGroup, assets, employees });
  const largeThreshold = facts.largeThreshold;
  const largeUnlistedTri = facts.largeTri;
  const isLargeUnlisted = largeUnlistedTri === true;
  const icfTri = facts.icfTri;
  const icfFewEmployees = facts.icfFewEmployees && facts.icfAssetTri !== false; // 자산은 기준 이상(또는 미입력)인데 종업원 6명 미만이라 제외
  const icfNeedsEmployees = facts.icfNeedsEmployees; // 자산은 기준 이상인데 종업원 수 빈칸이라 미확정
  const isGroup8 = assets !== null && assets >= 1000;

  // 빈칸 때문에 판정이 갈리는지: 단독 기준(자산·매출 500억)은 해당 칸이 비면 확정 불가,
  // 복수 기준은 (충족 + 미입력) 이 필요 개수에 닿으면 확정 불가.
  const isRequired = standaloneMet.length > 0 || multiMet.length >= needCount;
  const standaloneUnknown = assets === null || revenue === null;
  const multiUndetermined =
    multiMet.length < needCount && multiMet.length + multiMissing.length >= needCount;
  const missingFields = [];
  if (exemptReason === "none") {
    if (!isRequired && (standaloneUnknown || multiUndetermined)) {
      if (assets === null) missingFields.push("자산총액");
      if (revenue === null) missingFields.push("매출액");
      if (multiUndetermined) {
        if (liabilities === null) missingFields.push("부채총액");
        if (employees === null) missingFields.push("종업원 수");
        if (effectiveType === "llc" && members === null) missingFields.push("사원 수");
      }
    } else if (isRequired && companyType === "stock" && assets === null && !(isFinancial && facts.icfFewEmployees)) {
      // 감사 대상은 확정됐지만 회계법인 한정 여부(대형비상장)·내부회계 적용 여부는 자산총액이 있어야 확인된다.
      // (금융회사이면서 종업원 6명 미만이면 감사인 자격·내부회계 제외가 모두 자산총액 없이 정해진다)
      missingFields.push("자산총액");
    } else if (isRequired && icfNeedsEmployees) {
      // 감사 대상은 확정됐고 자산은 내부회계 기준 이상이지만, 종업원 6명 미만 제외 여부는 종업원 수가 있어야 확인된다.
      missingFields.push("종업원 수");
    }
  }

  let verdict = VERDICT.NOT_REQUIRED;
  let headline = "";
  let summary = "";

  if (exemptReason !== "none") {
    verdict = VERDICT.NOT_REQUIRED;
    headline =
      exemptReason === "newly_established"
        ? "외부감사법 시행령 제5조제3항 제외 대상에 해당합니다."
        : "외부감사법 제4조제2항 · 시행령 제5조제3항 제외 대상에 해당합니다.";
    summary =
      exemptReason === "newly_established"
        ? "당해 사업연도에 최초로 상법 제172조 설립등기를 한 회사는 외부감사 대상에서 제외됩니다(시행령 §5③1호). 다만 규모 기준 외부감사 대상이던 회사가 사업연도 중 분할·합병·조직변경해 설립등기한 회사는, 설립등기일 기준 자산총액 500억 원 이상이거나 자산 120억 원↑·부채 70억 원↑·종업원 100명↑ 중 1개 이상(유한회사는 사원 50명↑을 더한 항목 중 2개 이상)이면 제외되지 않습니다(외부감사규정 §2②)."
        : "비상장 공기업·준정부기관(법 §4②1호)과, 감사인 선임기간 종료일 기준 비상장 지방공기업·투자회사·투자유한회사·투자목적회사·기업구조조정투자회사·유동화전문회사·유동화 목적으로 설립된 법인(채권·부동산 등을 기초로 증권을 발행하거나 자금을 차입할 목적의 법인으로서 법인세법 시행령 §10①4호 가~라목 요건을 모두 갖춘 경우, 외부감사규정 §2③3호)·해산/청산/파산 등기 또는 1년 이상 휴업·당해 합병소멸 예정 회사 등(시행령 §5③2호 · 외부감사규정 §2③)은 외부감사에서 제외됩니다. 위 어느 경우에도 해당하지 않는 특수목적회사(프로젝트금융투자회사·부동산투자회사 등)는 그 사유만으로 제외되지 않습니다.";
  } else if (isRequired) {
    verdict = VERDICT.REQUIRED;
    headline = priorAudited
      ? "계속 외부감사 의무 대상입니다."
      : "첫 외부감사(초도감사) 의무 대상입니다.";
    const axisDesc =
      standaloneMet.length > 0
        ? `단독 기준(${standaloneMet.map((r) => r.name.replace(" (단독)", "")).join(", ")})을 충족했습니다.`
        : `${multiRows.length}개 복수 지표 중 ${multiMet.length}개 충족(기준 ${needCount}개 이상)으로 외부감사 대상입니다.`;
    summary =
      axisDesc +
      (convertedRuleApplied
        ? " 2019-11-01 이후 주식회사에서 유한회사로 조직변경 후 5년 이내이므로 주식회사 기준(4축 중 2개)을 적용했습니다(시행령 §5② 단서)."
        : "");
  } else if (standaloneUnknown || multiUndetermined) {
    verdict = VERDICT.INSUFFICIENT;
    headline = INSUFFICIENT_HEADLINE;
    summary = insufficientSummary(
      missingFields,
      `현재 입력만으로는 복수 기준 ${multiRows.length}개 중 ${multiMet.length}개 충족(기준 ${needCount}개 이상)입니다.` +
        (standaloneUnknown
          ? " 자산총액 또는 매출액이 500억 원 이상이면 다른 항목과 무관하게 외부감사 대상이 됩니다(외감령 §5①1·2호)."
          : "")
    );
  } else if (
    standaloneNear.length > 0 ||
    (multiNear.length > 0 && multiMet.length + multiNear.length >= needCount)
  ) {
    verdict = VERDICT.APPROACHING;
    headline = "외부감사 진입 문턱(85~99%)에 근접했습니다.";
    summary =
      standaloneNear.length > 0
        ? `단독 기준 500억 원에 근접(${standaloneNear.map((r) => r.name.split(" ")[0]).join("·")})하여 당기 결산 수치에 따라 차기 외부감사 진입 가능성이 높습니다.`
        : `충족 ${multiMet.length}개 + 임박 ${multiNear.length}개로, 결산 확정 시 ${needCount}개 이상을 넘어 외부감사에 진입할 가능성이 높습니다.`;
  } else {
    verdict = VERDICT.NOT_REQUIRED;
    headline = isFinancial
      ? "외부감사법 수치 기준으로는 외부감사 의무 대상이 아닙니다(개별 금융업법은 별도 확인)."
      : "현행 수치 기준 외부감사 의무 대상이 아닙니다.";
    summary =
      `단독 기준(자산·매출 500억 원)에 미달하고, ${multiRows.length}개 복수 지표 중 ${multiMet.length}개만 충족합니다(기준 ${needCount}개 이상).` +
      (convertedRuleApplied
        ? " 유한회사 조직변경 5년 특례에 따라 주식회사 기준을 적용했습니다."
        : "");
  }
  // 상장 예정 회사(외감법 §4①2호)는 규모 기준(§4①3호)과 별개로 외부감사 대상이다. 입력받지 않으므로 규모 미달·임박 결과에 밝힌다.
  // 주권을 상장할 수 있는 것은 주식회사뿐이므로 유한회사 결과에는 붙이지 않는다.
  const listingCaveat = exemptReason === "none" && verdict !== VERDICT.REQUIRED && companyType === "stock";
  if (listingCaveat && verdict !== VERDICT.INSUFFICIENT) {
    summary += " 다만 해당 사업연도 또는 다음 사업연도 중 상장하려는 회사는 규모와 무관하게 외부감사 대상입니다(외감법 §4①2호).";
  }

  const deadlines = [
    priorAudited
      ? "계속 외부감사 선임기한: 매 사업연도 개시일부터 45일 이내 (12월 결산 기준 2월 14일, 외감법 §10①)"
      : "초도 외부감사(직전 미수감) 선임기한: 사업연도 개시일부터 4개월 이내 (12월 결산 기준 4월 30일, 외감법 §10②)",
    "감사위원회 의무 설치 회사는 매 사업연도 개시일 이전 선임(외감법 §10① 괄호)",
    "재무제표 감사인 제출: 정기주주총회 6주 전(외감법 §6② · 시행령 §8①)",
  ];

  const sanctions = [
    "기한 내 미선임: 증권선물위원회가 회계법인을 감사인으로 지정(3개 사업연도 범위, 외감법 §11①2호) 및 정당한 이유 없는 미선임 시 3년 이하 징역 또는 3천만 원 이하 벌금(외감법 §42 4호)",
    "감사인의 재무제표 대리 작성, 회계처리 자문 요구·수령: 증선위 감사인 지정(§11①5호). 이 중 재무제표 작성·작성 요구는 3년 이하 징역 또는 3천만 원 이하 벌금(§42 2호)",
    "내부회계관리제도 미구축(적용 대상 회사): 3천만 원 이하 과태료(외감법 §47②)",
  ];

  const auditConfirmed = verdict === VERDICT.REQUIRED;
  const notes = [];
  if (missingFields.length && verdict === VERDICT.REQUIRED) {
    notes.push(
      assets !== null
        ? `종업원 수 미입력: 외부감사 대상은 확정됐고 직전 자산총액도 내부회계관리제도 적용 기준(${kr(facts.icfThreshold)}억 원) 이상이지만, 직전 사업연도 말 종업원 수가 ${RULES.oegam.icfMinEmployees}명 미만이면 적용 대상에서 제외되므로(외감령 §9①4호 · 외부감사규정 §6조의2) 종업원 수를 입력해야 확인됩니다.`
        : isFinancial
        ? "자산총액 미입력: 외부감사 대상과 감사인 회계법인 한정(금융회사)은 확정됐지만, 내부회계관리제도 적용 여부(자산총액 1,000억 원 이상)는 자산총액을 입력해야 확인됩니다."
        : facts.icfFewEmployees
        ? "자산총액 미입력: 외부감사 대상은 확정됐지만, 대형비상장주식회사(감사인 회계법인 한정) 해당 여부는 자산총액을 입력해야 확인됩니다."
        : "자산총액 미입력: 외부감사 대상은 확정됐지만, 대형비상장주식회사(감사인 회계법인 한정) 해당 여부와 내부회계관리제도 적용 여부는 자산총액을 입력해야 확인됩니다."
    );
  }
  if (isFinancial) {
    // 3개 사업연도 동일 감사인·감사인선임위원회 문장은 외부감사 대상이 확정일 때만 확정형으로 쓴다.
    notes.push(
      auditConfirmed
        ? "금융회사 해당: 감사인은 회계법인만 선임할 수 있습니다(외감법 §9①3호 — 금융산업의 구조개선에 관한 법률 §2 1호 금융기관·농협은행·수협은행). 연속 3개 사업연도 동일 감사인 선임 의무와 감사인선임위원회 승인(감사위원회 미설치 시)도 적용됩니다(외감법 §10③④)."
        : "금융회사: 외부감사법상 외부감사 대상이 되는 경우 감사인은 회계법인만 선임할 수 있습니다(외감법 §9①3호 — 금융산업의 구조개선에 관한 법률 §2 1호 금융기관·농협은행·수협은행). 그 경우 연속 3개 사업연도 동일 감사인 선임과 감사인선임위원회 승인 규정(외감법 §10③④)도 함께 확인하세요."
    );
  }
  if (isLargeUnlisted && auditConfirmed) {
    notes.push(
      `대형비상장주식회사 해당(자산 ${largeThreshold.toLocaleString("ko-KR")}억 원↑): 감사인은 회계법인만 선임할 수 있고(외감법 §9①2호), 연속 3개 사업연도 동일 감사인 의무 및 감사인선임위원회 승인(감사위원회 미설치 시)이 적용됩니다(외감법 §10③④ · 시행령 §4).`
    );
  } else if (!isFinancial) {
    notes.push(
      `대형비상장주식회사(감사인 회계법인 한정, 외감법 §9①2호)·3년 동일감사인·감사인선임위원회 의무는 일반 비상장 자산 5,000억 원 이상(공시대상기업집단·사업보고서 제출법인 1,000억 원 이상)부터 적용됩니다(외감령 §4).`
    );
  }

  // 내부회계관리제도: 비상장회사는 직전 사업연도 말 자산 1천억 미만이면 제외(외감법 §8① 단서),
  // 5천억 미만도 공시대상기업집단 소속·사업보고서 제출대상·금융회사가 아니면 제외(외감령 §9①3호).
  // 종업원 6명 미만 회사는 자산 규모와 무관하게 제외된다(외감령 §9①4호 · 외부감사규정 §6조의2).
  if (companyType === "llc") {
    notes.push("유한회사는 내부회계관리제도 적용이 면제됩니다(외감령 §9①1호).");
  } else if (icfTri === true && exemptReason === "none") {
    notes.push(
      "내부회계관리제도 적용 대상입니다(외감법 §8① · 시행령 §9①3호). 내부회계관리규정 제정, 운영실태 보고 및 감사인 검토 절차를 준비하세요."
    );
  } else if (icfFewEmployees && exemptReason === "none") {
    notes.push(
      `내부회계관리제도: 직전 사업연도 말 종업원 수가 ${RULES.oegam.icfMinEmployees}명 미만인 회사는 자산 규모와 무관하게 적용 대상에서 제외됩니다(외감령 §9①4호 · 외부감사규정 §6조의2).`
    );
  } else if (icfNeedsEmployees && exemptReason === "none") {
    // 위 '종업원 수 미입력' 안내가 같은 내용을 담는다(자산이 기준 이상이면 외부감사 대상은 항상 확정) — 되풀이하지 않는다.
  } else if (isFinancial) {
    notes.push(
      "내부회계관리제도: 비상장 금융회사는 직전 사업연도 말 자산총액 1,000억 원 이상부터 적용되고(외감령 §9①3호 라목 — 5,000억 원 미만 제외 대상에서 금융회사는 빠짐), 1,000억 원 미만이면 적용 대상에서 제외됩니다(외감법 §8① 단서)."
    );
  } else if (specialStatus === "large_group_or_report") {
    notes.push(
      "내부회계관리제도: 공시대상기업집단 소속·사업보고서 제출대상 비상장회사는 직전 사업연도 말 자산총액 1,000억 원 이상부터 적용되고, 1,000억 원 미만이면 적용 대상에서 제외됩니다(외감법 §8① 단서 · 외감령 §9①3호)."
    );
  } else {
    notes.push(
      "내부회계관리제도: 비상장주식회사는 직전 사업연도 말 자산총액 1,000억 원 미만이면 적용 대상에서 제외되고(외감법 §8① 단서), 1,000억 원 이상 5,000억 원 미만이어도 공시대상기업집단 소속·사업보고서 제출대상·금융회사가 아니면 제외됩니다(외감령 §9①3호)."
    );
  }

  if (isGroup8 && auditConfirmed) {
    notes.push(
      "자산총액 1,000억 원 이상 구간은 한국공인회계사회 표준감사시간 적용 그룹 상향(그룹9 → 그룹8) 경계입니다(현저 미달 시 증선위 직권지정 사유, 외감법 §11①10호)."
    );
  }

  // 감사인 자격 안내: 금융회사(외감법 §9①3호)·대형비상장주식회사(§9①2호)는 회계법인만, 감사인 지정 회사는 지정 회계법인(§11①).
  const auditorChoice = isFinancial
    ? "회계법인(금융회사의 감사인은 회계법인만 가능, 외감법 §9①3호)"
    : isLargeUnlisted
    ? "회계법인(대형비상장주식회사의 감사인은 회계법인만 가능, 외감법 §9①2호)"
    : largeUnlistedTri === null
      ? `외부감사인(회계법인 또는 감사반 — 단, 직전 자산총액 ${largeThreshold.toLocaleString("ko-KR")}억 원 이상 대형비상장주식회사이면 회계법인만 가능(외감법 §9①2호), 금융회사도 회계법인만 가능(외감법 §9①3호 — 해당하면 '회사 지위'에서 금융회사 선택))`
      : "외부감사인(회계법인 또는 감사반 — 단, 증권선물위원회의 감사인 지정을 받은 회사는 지정된 회계법인(외감법 §11①), 금융회사는 회계법인만 가능(외감법 §9①3호 — 해당하면 '회사 지위'에서 금융회사 선택))";
  const checklist =
    verdict === VERDICT.REQUIRED
      ? [
          priorAudited
            ? `2월 14일(개시일+45일) 전 감사인 선임 계약 및 감사보수·시간·인력 문서화(외감법 §10⑤)를 완료하세요. 선임 대상: ${auditorChoice}.`
            : `4월 30일(개시일+4개월) 전 감사인을 선임하고 금융감독원 외부감사계약보고시스템에 보고하세요. 선임 대상: ${auditorChoice}.`,
          "초도감사라면 직전 연도 말 자체 재고자산 실사 집계표·사진·수불부를 확보해 기초재고 범위제한(한정의견)을 예방하세요.",
          "기존 기장·세무조정은 현 세무대리인과 유지하고, 감사인에게는 회계처리 자문·분개 대행을 요청하지 마세요(독립성 유지).",
          `결산일 기준 근로자 명부(근로기준법상 근로자 — 근로자가 아닌 임원과 일용근로자(소득세법 시행령 §20①, 일반 업종 3개월 미만 계속 고용)·파견근로자 제외)와 확정 재무제표로 ${
            effectiveType === "llc" ? "5축(자산·부채·매출·종업원·사원 수)" : "4축"
          } 수치를 최종 대조하세요.`,
        ]
      : verdict === VERDICT.INSUFFICIENT
        ? [
            `미입력 칸(${missingFields.join(" · ")})을 직전 사업연도 확정 재무제표·결산일 인사명부 기준으로 입력한 뒤 다시 판정하세요.`,
            "자산총액 또는 매출액이 500억 원 이상이면 다른 항목과 무관하게 외부감사 대상입니다(외감령 §5①1·2호).",
            "사업연도가 12개월 미만이면 매출액을 12개월로 연환산(1개월 미만은 1개월)해 입력하세요.",
          ]
      : verdict === VERDICT.APPROACHING
        ? [
            "당기 가결산 기준으로 4축(유한회사 5축) 수치를 매 분기 점검해 차기 외부감사 진입 여부를 조기에 확정하세요.",
            "차기 첫 외부감사가 유력하다면 올해 12월 말 기말 재고자산 실사 및 채권·채무 대사 기록을 반드시 남겨두세요.",
            "근로기준법상 근로자(근로자가 아닌 임원 제외) 중 일용근로자(소득세법 시행령 §20①, 일반 업종 3개월 미만 계속 고용)·파견근로자를 제외한 결산일 기준 종업원 수와 12개월 환산 매출액을 정확히 산정하세요.",
            "유한회사 전환은 등기일로부터 5년간 주식회사 기준이 유지되므로(외감령 §5② 단서) 조직변경으로 회피할 수 없음을 유의하세요.",
          ]
        : exemptReason !== "none"
          ? ["외부감사 제외 사유의 적용 기간을 확인하고 근거 자료를 보관하세요."]
          : [
              "정기 결산 확정 시 재무상태표·손익계산서와 결산일 인사명부로 4축(유한회사 5축) 수치를 재확인하세요.",
              "사업연도가 12개월 미만이면 매출액을 12개월로 연환산(1개월 미만은 1개월)해 기준 초과 여부를 점검하세요.",
              effectiveType === "llc"
                ? "자산 120억 미만이라도 부채 70억↑·매출 100억↑·종업원 100명↑·사원 50명↑ 중 3개 이상 조합으로 대상이 될 수 있으니 5개 축을 함께 확인하세요."
                : "자산 120억 미만이라도 부채 70억↑ + 매출 100억↑ 등 다른 2개 조합으로 대상이 될 수 있으니 전 축을 함께 확인하세요.",
            ];

  // ── 의무·속성·독립 안내 ─────────────────────────────────
  const auditStatus =
    exemptReason !== "none"
      ? IS.EXCLUDED
      : verdict === VERDICT.REQUIRED
        ? IS.CONFIRMED
        : verdict === VERDICT.INSUFFICIENT
          ? IS.UNDETERMINED
          : verdict === VERDICT.APPROACHING
            ? IS.APPROACHING
            : IS.NOT_APPLICABLE;
  const items = [
    duty(
      "main",
      "ext_audit",
      isFinancial ? "외부감사(외감법)" : "외부감사",
      "외부감사(주식회사 등의 외부감사에 관한 법률)",
      auditStatus,
      headline,
      "외감법 §4 · 외감령 §5",
      { requiredInputs: auditStatus === IS.UNDETERMINED ? missingFields : [] }
    ),
  ];
  const limits = [];
  if (auditConfirmed) {
    const needAssets = ["자산총액"];
    const firm = facts.firmOnlyTri;
    items.push(
      attr(
        "auditor",
        "감사인 자격",
        "감사인 자격(회계법인 한정 여부)",
        triStatus(firm),
        isFinancial
          ? "금융회사의 감사인은 회사 형태·규모와 무관하게 회계법인만 가능합니다."
          : firm === true
            ? `직전 자산총액 ${kr(largeThreshold)}억 원 이상 대형비상장주식회사의 감사인은 회계법인만 가능합니다.`
            : firm === null
              ? `직전 자산총액이 ${kr(largeThreshold)}억 원 이상이면 대형비상장주식회사로서 회계법인만 가능합니다. 자산총액을 입력해야 확정됩니다.`
              : companyType === "llc"
                ? "유한회사는 대형비상장주식회사(주식회사만 해당, 외감법 §2 5호)가 아니므로 회계법인 또는 감사반을 선임할 수 있습니다(감사인 지정을 받은 회사는 지정 회계법인)."
                : `직전 자산총액이 ${kr(largeThreshold)}억 원 미만이므로 회계법인 또는 감사반을 선임할 수 있습니다(감사인 지정을 받은 회사는 지정 회계법인).`,
        isFinancial ? "외감법 §9①3호" : "외감법 §9①2호 · 외감령 §4",
        {
          statusLabel: firm === true ? "회계법인만" : firm === null ? "미확정" : "회계법인·감사반",
          requiredInputs: firm === null ? needAssets : [],
          badgeSuffix: firm === null ? "감사인 자격 입력 필요" : "",
        }
      ),
      attr(
        "three_year",
        "3개 사업연도 동일 감사인",
        "연속 3개 사업연도 동일 감사인 선임·감사인선임위원회 승인",
        triStatus(firm),
        firm === true
          ? `${isFinancial ? "금융회사" : "대형비상장주식회사"}는 연속 3개 사업연도 동일 감사인 선임 의무와 감사인선임위원회 승인(감사위원회 미설치 시)이 적용됩니다.`
          : firm === null
            ? "대형비상장주식회사에 해당하면 적용됩니다. 자산총액을 입력해야 확정됩니다."
            : "주권상장법인·대형비상장주식회사·금융회사에만 적용되는 규정으로, 입력 기준으로는 해당하지 않습니다.",
        "외감법 §10③④",
        { statusLabel: firm === true ? "적용" : firm === null ? "미확정" : "미적용", requiredInputs: firm === null ? needAssets : [] }
      ),
      attr(
        "icf",
        "내부회계",
        "내부회계관리제도",
        triStatus(icfTri),
        companyType === "llc"
          ? "유한회사는 내부회계관리제도 적용 대상에서 제외됩니다(조직변경 5년 이내여도 같습니다)."
          : icfTri === true
            ? `직전 자산총액 ${kr(facts.icfThreshold)}억 원 이상으로 내부회계관리제도 적용 대상입니다.`
            : icfFewEmployees
              ? `직전 사업연도 말 종업원 수가 ${RULES.oegam.icfMinEmployees}명 미만이어서 자산 규모와 무관하게 적용 대상에서 제외됩니다.`
              : icfNeedsEmployees
                ? `직전 자산총액은 ${kr(facts.icfThreshold)}억 원 이상이지만, 직전 사업연도 말 종업원 수가 ${RULES.oegam.icfMinEmployees}명 미만이면 제외됩니다. 종업원 수를 입력해야 확정됩니다.`
                : icfTri === null
                  ? `직전 자산총액이 ${kr(facts.icfThreshold)}억 원 이상이면 적용됩니다. 자산총액을 입력해야 확정됩니다.`
                  : `직전 자산총액이 ${kr(facts.icfThreshold)}억 원 미만이어서 적용 대상에서 제외됩니다.`,
        companyType === "llc"
          ? "외감령 §9①1호"
          : icfFewEmployees || icfNeedsEmployees
            ? "외감법 §8① · 외감령 §9①3호·4호 · 외부감사규정 §6조의2"
            : "외감법 §8① · 외감령 §9①3호",
        {
          statusLabel: icfTri === true ? "적용" : icfTri === null ? "미확정" : "미적용",
          requiredInputs: icfTri === null ? (icfNeedsEmployees ? ["종업원 수"] : needAssets) : [],
          badgeSuffix: icfTri === null ? "내부회계 입력 필요" : "",
        }
      )
    );
    if (companyType === "stock" && icfTri !== false) {
      limits.push(
        "내부회계관리제도 제외 회사: 법인세법 제51조의2제1항 각 호의 회사(유동화전문회사·투자회사 등)와 조세특례제한법 제104조의31제1항의 회사(프로젝트금융투자회사)는 내부회계관리제도 적용 대상에서 제외됩니다(외감령 §9①2호). 이 진단은 해당 여부를 입력받지 않습니다."
      );
    }
  } else if (isFinancial) {
    // 금융회사가 외감법 수치 기준 미달·제외·미확정인 경우: 결론의 범위를 외감법으로 한정한다.
    items.push(
      info(
        "fin_scope",
        "개별 금융업법",
        "개별 금융업법·감독규정에 따른 감사·결산서류 제출",
        IS.UNDETERMINED,
        "이 진단 범위 밖입니다. 소관 감독기관 기준으로 별도 확인하세요.",
        "",
        { statusLabel: "별도 확인", badgeSuffix: "개별 금융업법 별도 확인" }
      )
    );
    limits.push(FIN_SCOPE_TEXT);
  }
  if (listingCaveat) {
    limits.push(
      "상장 예정 회사: 해당 사업연도 또는 다음 사업연도 중 주권상장법인이 되려는 회사(우회상장·기업인수목적회사 합병 포함)는 자산·매출 등 규모와 무관하게 외부감사 대상입니다(외감법 §4①2호 · 외부감사규정 §2①). 이 진단은 상장 예정 여부를 입력받지 않습니다."
    );
  }
  if (exemptReason === "newly_established") {
    limits.push(
      "신설 회사 제외의 예외: 이 진단은 분할·합병·조직변경으로 신설된 회사인지와 설립등기일 기준 수치를 입력받지 않습니다. 해당하면 외부감사규정 제2조제2항 기준으로 제외 여부를 다시 확인하세요."
    );
  }

  return finalize(
    {
    trackId: "oegam",
    trackTitle: TRACK_MAP.oegam.title,
    verdict,
    verdictLabel: VERDICT_META[verdict].label,
    headline,
    summary,
    errors: [],
    missingFields,
    criteria,
    statutes: [
      "주식회사 등의 외부감사에 관한 법률 제4조·제6조제6항·제8조·제9조·제10조·제11조·제42조·제47조 (시행 2025-04-01)",
      "주식회사 등의 외부감사에 관한 법률 시행령 제4조·제5조·제8조·제9조 (시행 2026-05-26)",
      "외부감사 및 회계 등에 관한 규정 제2조·제6조의2 (금융위원회고시 제2026-43호, 시행 2026-10-07)",
      "공인회계사법 제21조제2항 (감사인 직무제한·독립성)",
    ],
    contactUrl: buildContactUrl("oegam"),
    asOfDate: AS_OF_DATE,
    },
    {
      items,
      // 선임기한·제재는 외부감사 대상일 때, 내부회계 과태료는 내부회계관리제도 적용 대상일 때만 해당한다.
      deadlines: deadlines.map((t) => W(t, "ext_audit")),
      sanctions: sanctions.map((t, i) => W(t, i === 2 ? "icf" : "ext_audit")),
      checklist: checklist.map((t) => (auditConfirmed ? W(t, "ext_audit") : t)),
      notes,
      limits,
    }
  );
}

/**
 * 2. 국고·지방보조금 정산검증·회계감사 (보조금법 §27·§27의2 · 지방보조금법 §17·§18)
 */
export function evaluateSubsidy(input = {}) {
  const recipientType = input.recipientType ?? "private";
  if (!["private", "public_corp", "local_gov"].includes(recipientType)) {
    return invalidResult("subsidy", ["수행기관 유형 선택값이 올바르지 않습니다."]);
  }

  const pNatProj = parseNonNegativeNumber(input.nationalProjectAmount, {
    label: "사업별 국고보조금(억 원)",
  });
  const pNatOrg = parseNonNegativeNumber(input.nationalOrgTotal, {
    label: "기관 합산 국고보조금(억 원)",
  });
  const pLocProj = parseNonNegativeNumber(input.localProjectAmount, {
    label: "사업별 지방보조금(억 원)",
  });
  const pLocOrg = parseNonNegativeNumber(input.localOrgTotal, {
    label: "기관 합산 지방보조금(억 원)",
  });
  const pContract = parseNonNegativeNumber(input.singleContractAmount, {
    label: "단일 물품·용역 계약 추정가격(만 원)",
  });

  const errors = [pNatProj, pNatOrg, pLocProj, pLocOrg, pContract]
    .filter((x) => !x.ok)
    .map((x) => x.error);
  if (errors.length) return invalidResult("subsidy", errors);

  // 지방보조사업이 국고보조사업 정산보고서 검증 범위에 들어가는지: none(해당 없음) · planned(포함 예정 — 아직 검증 전) · done(이미 검증 받음)
  // 지방보조금법 §17② 단서는 "이미 정산보고서의 적정성에 대하여 검증을 받은 경우"만 제외한다. 종전 체크(true)는 done 과 같다.
  const coverage =
    input.nationalVerificationCoverage ?? (input.includedInNationalVerification ? "done" : "none");
  if (!["none", "planned", "done"].includes(coverage)) {
    return invalidResult("subsidy", ["국고 정산보고서 검증 포함 여부 선택값이 올바르지 않습니다."]);
  }
  const includedInNationalVerification = coverage === "done";
  const plannedCoverage = coverage === "planned";
  const otherLawAudited = Boolean(input.otherLawAudited);
  const priorSpecificAuditSubmitted = Boolean(input.priorSpecificAuditSubmitted);

  if (
    recipientType !== "local_gov" &&
    pNatProj.value === null &&
    pNatOrg.value === null &&
    pLocProj.value === null &&
    pLocOrg.value === null
  ) {
    return invalidResult("subsidy", ["국고보조금 또는 지방보조금 금액을 1개 이상 입력해 주세요."]);
  }

  if (
    pNatProj.value !== null &&
    pNatOrg.value !== null &&
    pNatOrg.value < pNatProj.value
  ) {
    return invalidResult("subsidy", [
      "같은 회계연도 기관 합산 국고보조금은 단위 사업별 국고보조금 이상이어야 합니다.",
    ]);
  }
  if (
    pLocProj.value !== null &&
    pLocOrg.value !== null &&
    pLocOrg.value < pLocProj.value
  ) {
    return invalidResult("subsidy", [
      "같은 회계연도 기관 합산 지방보조금은 단위 사업별 지방보조금 이상이어야 합니다.",
    ]);
  }

  // 빈칸은 0으로 보지 않는다. 기관 합산 ≥ 사업별 금액이라는 관계만 범위로 반영한다.
  const natProj = pNatProj.value;
  const natOrg = pNatOrg.value;
  const locProj = pLocProj.value;
  const locOrg = pLocOrg.value;
  const natProjRange = rangeOf(natProj, 0, natOrg ?? Infinity);
  const natOrgRange = rangeOf(natOrg, natProj ?? 0);
  const locProjRange = rangeOf(locProj, 0, locOrg ?? Infinity);
  const locOrgRange = rangeOf(locOrg, locProj ?? 0);
  const contractMan = pContract.value;

  if (recipientType === "local_gov") {
    return finalize(
      {
      trackId: "subsidy",
      trackTitle: TRACK_MAP.subsidy.title,
      verdict: VERDICT.NOT_REQUIRED,
      verdictLabel: VERDICT_META[VERDICT.NOT_REQUIRED].label,
      headline: "지방자치단체는 외부 정산검증 및 특정사업자 회계감사 제외 대상입니다.",
      summary:
        "보조사업자 또는 간접보조사업자가 지방자치단체인 경우 정산보고서 외부 검증(보조금법 §27②·지방보조금법 §17②)과 특정사업자 회계감사(보조금법 §27조의2①·지방보조금법 §18①)에서 제외됩니다.",
      errors: [],
      missingFields: [],
      criteria: [
        {
          name: "수행기관 유형 (지방자치단체 제외 특례)",
          input: "지방자치단체",
          threshold: "민간·공공기관 대상",
          status: "excluded",
          statusLabel: "제외",
          cite: "보조금법 §27② · §27조의2①",
        },
      ],
      statutes: [
        "보조금 관리에 관한 법률 제27조·제27조의2 (시행 2026-06-02, 기획예산처 소관)",
        "보조금 관리에 관한 법률 시행령 제12조 (시행 2026-12-03)",
        "지방자치단체 보조금 관리에 관한 법률 제17조·제18조 (시행 2026-10-20) · 시행령 제9조 (시행 2026-11-17)",
      ],
      contactUrl: buildContactUrl("subsidy"),
      asOfDate: AS_OF_DATE,
      },
      {
        items: [
          duty("main", "verify", "정산검증", "정산보고서 검증", IS.EXCLUDED, "지방자치단체인 보조사업자·간접보조사업자는 정산보고서 외부 검증에서 제외됩니다.", "보조금법 §27② · 지방보조금법 §17②"),
          duty("main", "specific_audit", "특정사업자 감사", "특정사업자 회계감사", IS.EXCLUDED, "지방자치단체는 특정사업자 회계감사에서 제외됩니다.", "보조금법 §27조의2① · 지방보조금법 §18①"),
          duty("base", "report", "실적보고", "실적보고서·정산보고서 제출", IS.CONFIRMED, "외부 검증 제외와 별개로 실적보고서는 제출해야 합니다(국고보조사업은 사유 발생일부터 3개월, 시·도비 등 지방보조사업은 2개월 이내).", "보조금법 §27① · 영 §12① · 지방보조금법 §17① · 영 §9①"),
        ],
        deadlines: [
          W("지방자치단체 국고보조사업 실적보고서 제출: 사유 발생일부터 3개월 이내(보조금령 §12① 괄호)", "report"),
          W("지방자치단체가 받은 지방보조금(시·도비 등) 실적보고서 제출: 사유 발생일부터 2개월 이내(지방보조금령 §9① — 지방자치단체 연장 규정 없음). 국고·지방비 매칭 사업을 보조금통합관리망(e나라도움)으로 실적보고하면 지방보조금 실적보고를 마친 것으로 볼 수 있습니다(지방보조금법 §17① 단서 · 영 §9②).", "report"),
        ],
        sanctions: [
          W("실적보고서 지연 제출 시 차기 최초 교부 보조금 삭감: 국고보조금은 지연기간 3개월 이상 10% 이하 · 6개월 이상 20% 이하 · 12개월 이상 50% 이하(보조금법 §27③ · 영 §12③), 지방보조금은 3개월 이상 6개월 미만 10% 이하 · 6개월 이상 12개월 미만 10% 초과 20% 이하 · 12개월 이상 20% 초과 50% 이하(지방보조금법 §17③ · 영 §9④)", "report"),
        ],
        notes: [
          "지자체가 민간 간접보조사업자에게 재교부한 사업은 하위 간접보조사업자 기준으로 검증·감사 의무가 별도 적용됩니다.",
        ],
        checklist: [
          W("실적보고서와 재원별 정산보고서를 국고보조사업(e나라도움)은 3개월, 시·도비 등 지방보조사업(보탬e)은 2개월 기한 내 제출하세요.", "report"),
          `재교부받은 민간 간접보조사업자(국고 ${RULES.subsidy.nationalVerify}억↑·지방 ${RULES.subsidy.localVerify}억↑)가 정산보고서 검증을 받았는지 감독하세요.`,
          "예산절감액·집행잔액·발생이자 처리 기준(보조금법 §31)을 확인하세요.",
        ],
      }
    );
  }

  // 3값 판정(true/false/null=빈칸 때문에 확정 불가)
  const natVerify = triGte(natProjRange, RULES.subsidy.nationalVerify);
  const natAuditRaw = triGte(natOrgRange, RULES.subsidy.specificAudit);
  const locVerifyRaw = triGte(locProjRange, RULES.subsidy.localVerify);
  const locAuditRaw = triGte(locOrgRange, RULES.subsidy.specificAudit);
  // 지방보조금법 §17② 단서: 국고 정산보고서가 보조금법 §27② 후단에 따라 "실제로 검증 대상"일 때만 중복 제외.
  // 국고가 검증 대상이 아니면(1억 미만) 지방보조금 기준대로 판정한다.
  // 국고가 검증 대상인지 확인되지 않으면(사업별 국고 금액 미입력) 정산보고서 검증이 필요하다는 것까지만 확정하고,
  // 지방보조금 쪽 검증을 따로 받아야 하는지는 미확정으로 둔다(국고가 1억 이상이면 중복 제외, 미만이면 별도 검증).
  const nationalDone = includedInNationalVerification && natVerify === true;
  const dupExcluded = nationalDone && locVerifyRaw === true;
  const dupClaimNotApplied =
    includedInNationalVerification && locVerifyRaw === true && natVerify === false;
  const dupUndetermined =
    includedInNationalVerification && locVerifyRaw === true && natVerify === null;
  const locVerify = dupExcluded ? false : locVerifyRaw;
  // '포함 예정': 국고 검증을 아직 받지 않았으므로 중복 제외를 확정하지 않는다(국고 검증을 먼저 받으면 제외).
  const plannedCond = plannedCoverage && locVerifyRaw === true && natVerify === true;
  const plannedUndetermined = plannedCoverage && locVerifyRaw === true && natVerify === null;
  const plannedNotApplied = plannedCoverage && locVerifyRaw === true && natVerify === false;

  const specialCase = priorSpecificAuditSubmitted || otherLawAudited;
  const auditRawKnown = natAuditRaw === true || locAuditRaw === true;
  const auditActive = auditRawKnown && !specialCase;
  const auditConditional = auditRawKnown && specialCase;

  const auditRow = (tri, value) =>
    tri === true
      ? specialCase
        ? { status: "conditional", statusLabel: priorSpecificAuditSubmitted ? "생략가능" : "타법갈음" }
        : { status: "met", statusLabel: "충족" }
      : triRow(tri, value, 10);
  const boundNote = (value, tri, lowText, highText) =>
    value !== null ? fmtEok(value) : tri === true ? `미입력 (${lowText})` : tri === false ? `미입력 (${highText})` : "미입력";

  const criteria = [
    {
      name: "사업별 국고보조금 정산보고서 검증",
      input: boundNote(natProj, natVerify, "", `기관 합산 ${fmtEok(natOrg)} 이하`),
      threshold: "1억 원 이상",
      ...triRow(natVerify, natProj, 1),
      cite: "보조금법 §27② · 영 §12조의2②",
    },
    {
      name: "기관 합산 국고보조금 회계감사 (특정사업자)",
      input: boundNote(natOrg, natAuditRaw, `사업별 ${fmtEok(natProj)} 이상`, ""),
      threshold: "10억 원 이상",
      ...auditRow(natAuditRaw, natOrg),
      cite: "보조금법 §27조의2 · 영 §12조의3",
    },
    {
      name: "사업별 지방보조금 정산보고서 검증",
      input: boundNote(locProj, locVerifyRaw, "", `기관 합산 ${fmtEok(locOrg)} 이하`),
      threshold: "3억 원 이상",
      ...(dupExcluded
        ? { status: "excluded", statusLabel: "중복제외" }
        : dupUndetermined || plannedUndetermined
          ? { status: "conditional", statusLabel: "별도검증 미확정" }
          : plannedCond
            ? { status: "conditional", statusLabel: "국고 검증 받으면 제외" }
            : triRow(locVerifyRaw, locProj, 3)),
      cite: "지방보조금법 §17② · 영 §10",
    },
    {
      name: "기관 합산 지방보조금 회계감사 (특정지방보조사업자)",
      input: boundNote(locOrg, locAuditRaw, `사업별 ${fmtEok(locProj)} 이상`, ""),
      threshold: "10억 원 이상",
      ...auditRow(locAuditRaw, locOrg),
      cite: "지방보조금법 §18 · 영 §11",
    },
  ];

  const procurementOver = contractMan !== null && contractMan > RULES.subsidy.procurementOverMan;
  if (contractMan !== null) {
    criteria.push({
      name: "단일 물품·용역 계약 나라장터·조달 위탁",
      input: fmtMan(contractMan),
      threshold: "추정가격 2,000만 원 초과",
      // 금액만으로는 의무를 확정할 수 없다(계약의 재원·적용 대상·중앙관서장 예외 인정이 입력에 없다, 통합관리지침 §21②).
      status: procurementOver ? "conditional" : isApproaching(contractMan, RULES.subsidy.procurementOverMan) ? "approaching" : "unmet",
      statusLabel: procurementOver ? "기준 초과 · 절차 확인" : isApproaching(contractMan, RULES.subsidy.procurementOverMan) ? "임박" : "자체계약",
      cite: "국고보조금 통합관리지침 §21③1호",
    });
  }

  const activeDuties = [];
  if (natVerify === true) activeDuties.push("국고보조금 정산보고서 검증");
  if (locVerify === true) {
    activeDuties.push(
      dupUndetermined || plannedUndetermined
        ? "보조금 정산보고서 검증(지방보조금 쪽 별도 검증 여부는 미확정)"
        : plannedCond
          ? "지방보조금 정산보고서 검증(국고 검증을 먼저 받으면 제외)"
          : "지방보조금 정산보고서 검증"
    );
  }
  if (natAuditRaw === true && auditActive) activeDuties.push("국고 특정사업자 회계감사");
  if (locAuditRaw === true && auditActive) activeDuties.push("지방 특정지방보조사업자 회계감사");

  // 빈칸 때문에 확정하지 못한 판정과, 그 판정에 필요한 칸
  const missingFields = [];
  if (natVerify === null) missingFields.push("단위 사업별 국고보조금 총액");
  if (natAuditRaw === null) missingFields.push("기관 합산 국고보조금 총액");
  if (locVerifyRaw === null) missingFields.push("단위 사업별 지방보조금 총액");
  if (locAuditRaw === null) missingFields.push("기관 합산 지방보조금 총액");

  let verdict = VERDICT.NOT_REQUIRED;
  let headline = "";
  let summary = "";

  const anyApproaching =
    isApproaching(natProj, 1) ||
    isApproaching(natOrg, 10) ||
    isApproaching(locProj, 3) ||
    isApproaching(locOrg, 10);

  if (activeDuties.length > 0) {
    verdict = VERDICT.REQUIRED;
    headline = auditConditional
      ? `${activeDuties.join(" · ")} 의무 대상 · 특정사업자 회계감사 특례(타법 갈음·직전 제출 생략) 확인이 필요합니다.`
      : `${activeDuties.join(" · ")} 의무 대상입니다.`;
    summary = nationalDone
      ? "이미 받은 국고 정산보고서 검증보고서를 기한 내 제출하세요." +
        (auditActive ? " 특정사업자 회계감사는 별도로 받아야 합니다." : "")
      : "외부감사법 제2조제7호에 따른 감사인(회계법인 또는 공인회계사 감사반)의 검증 또는 회계감사를 받아 기한 내 제출해야 합니다.";
    if (auditConditional) {
      summary += priorSpecificAuditSubmitted
        ? " 다만 2년 이상 계속 교부·직전 연도 감사보고서 제출 요건을 충족하면 당해 연도 특정사업자 회계감사보고서 제출을 생략할 수 있습니다(§27조의2① 단서·지방보조금법 §18① 단서)."
        : " 다만 타법(외감법 등)에 따른 회계감사보고서에 보조사업 감사의견을 포함해 제출하는 경우 특정사업자 감사보고서를 갈음할 수 있습니다(§27조의2②·지방보조금법 §18②).";
    }
    if (dupExcluded) {
      summary +=
        " 지방보조금(3억 원 이상)은 해당 지방보조사업 내용이 포함된 국고보조사업의 정산보고서 검증을 받으면 중복 검증이 면제됩니다(지방보조금법 §17② 단서).";
    }
    if (plannedCond) {
      summary +=
        " 지방보조사업 내용이 포함된 국고보조사업의 정산보고서 검증을 먼저 받으면 지방보조금 검증은 따로 받지 않아도 됩니다(지방보조금법 §17② 단서 — '이미 검증을 받은 경우'만 제외). 국고 검증을 받기 전에는 지방보조금 검증 제외를 확정하지 마세요.";
    }
    if (dupUndetermined || plannedUndetermined) {
      summary +=
        " 정산보고서 검증은 필요하지만, 지방보조금 쪽 검증을 따로 받아야 하는지는 단위 사업별 국고보조금 총액을 입력해야 확정됩니다: 국고가 사업별 1억 원 이상이어서 국고 정산보고서 검증을 받으면 지방보조금 검증은 중복 제외되고, 1억 원 미만이면 지방보조금 기준(3억 원 이상)대로 따로 검증을 받아야 합니다(지방보조금법 §17② 단서).";
    }
  } else if (auditConditional) {
    verdict = VERDICT.CONDITIONAL;
    headline = "특례(타법 감사 갈음·직전 연도 제출 생략) 요건 확인이 필요합니다.";
    summary = priorSpecificAuditSubmitted
      ? "기관 합산 보조금 10억 원 이상 특정사업자이나, 2년 이상 계속 교부 및 직전 회계연도 감사보고서 제출 요건을 충족하는 경우에 한해 당해 연도 회계감사보고서 제출을 생략할 수 있습니다."
      : "기관 합산 보조금 10억 원 이상 특정사업자이나, 다른 법률에 따른 회계감사보고서에 해당 보조사업에 관한 감사의견을 포함해 제출하면 갈음할 수 있습니다(보조금법 §27조의2②·지방보조금법 §18②).";
  } else if (missingFields.length > 0) {
    verdict = VERDICT.INSUFFICIENT;
    headline = INSUFFICIENT_HEADLINE;
    summary = insufficientSummary(
      missingFields,
      "해당 사업뿐이면 기관 합산 칸에 사업별 금액과 같은 금액을, 받지 않는 보조금은 0을 입력하세요. 입력된 칸만으로는 검증·회계감사 의무가 확정되지 않았습니다."
    );
  } else if (anyApproaching) {
    verdict = VERDICT.APPROACHING;
    headline = "보조금 검증 또는 특정사업자 감사 기준(85~99%)에 근접했습니다.";
    summary =
      "추경·변경교부·타 부처 보조금 합산으로 국고 1억(검증)·지방 3억(검증)·기관 합산 10억(회계감사) 문턱을 넘을 수 있으므로 교부결정 변경 내역을 수시 확인하세요.";
  } else {
    verdict = VERDICT.NOT_REQUIRED;
    headline = "외부 정산검증 및 특정사업자 회계감사 의무 기준 미만입니다.";
    summary =
      "외부 감사인의 정산검증·회계감사 법정 의무는 없으나, 보조사업 실적보고서·정산보고서 자체 제출(종료 후 2개월 이내)과 집행잔액·발생이자 반납 의무는 금액과 무관하게 적용됩니다.";
  }

  // 공기업·준정부기관·지방공기업: 국고 1억 원 이상이어도 결산서·회계감사보고서 갈음(통합관리지침 §28① 단서)과
  // 별도 고시 금액(보조금령 §12조의2② 단서) 때문에 국고 검증 의무가 달라질 수 있다 → 판정 요약에서 바로 알린다.
  if (recipientType === "public_corp" && natVerify === true && !nationalDone) {
    summary +=
      " 다만 공기업·준정부기관·지방공기업은 해당 법령에 따른 결산서·회계감사보고서로 국고 정산보고서 검증을 갈음할 수 있고(통합관리지침 §28① 단서) 별도 고시 금액이 적용될 수 있으므로(보조금령 §12조의2② 단서), 국고 검증 의무는 교부기관에 확인하세요.";
  }

  const displayMissingFields = nationalDone
    ? missingFields.filter((name) => name !== "단위 사업별 지방보조금 총액")
    : missingFields;
  const partialDetermined =
    displayMissingFields.length > 0 && (verdict === VERDICT.REQUIRED || verdict === VERDICT.CONDITIONAL);
  if (partialDetermined) {
    summary += ` 미입력 칸(${displayMissingFields.join(" · ")})은 판정에 반영하지 않았습니다.`;
  }

  const notes = [
    ...(partialDetermined ? [partialInputNote(displayMissingFields)] : []),
    ...(dupClaimNotApplied || plannedNotApplied
      ? [
          "중복 검증 제외 미적용: 국고보조금이 사업별 1억 원 미만이어서 국고 정산보고서 검증 대상이 아니므로, 지방보조금은 지방보조금법 기준(3억 원 이상)대로 검증을 받아야 합니다(지방보조금법 §17② 단서는 국고 검증을 실제로 받은 경우에만 적용).",
        ]
      : []),
    ...(dupUndetermined || plannedUndetermined
      ? [
          "중복 검증 제외 미확정: 단위 사업별 국고보조금 총액이 입력되지 않아 국고 정산보고서 검증 대상인지 확인되지 않았습니다. 국고가 사업별 1억 원 이상으로 검증을 받는 경우에만 지방보조금 검증이 제외되므로(지방보조금법 §17② 단서), 국고 금액을 확인하기 전에는 지방보조금 검증을 따로 의뢰할지 확정하지 마세요.",
        ]
      : []),
    "소관 부처: 국고보조금 법령 및 국고보조금 통합관리지침은 기획예산처 소관이며(2026-05-20 발령 제2026-108호), 지방보조금은 행정안전부·소관 지자체 기준을 따릅니다.",
    `조달·나라장터 기준(국고보조사업): 민간보조사업자 등이 추정가격 ${kr(RULES.subsidy.procurementOverMan)}만 원 초과 물품·용역(건설공사 2억·전문공사 1억·기타공사 8천만 초과) 계약을 체결하는 경우 조달청·지자체 위탁 또는 나라장터(G2B)로 계약하도록 정하고 있으며, 중앙관서의 장이 곤란하다고 인정하면 예외입니다. 계약서는 계약일부터 15일 이내 보조금시스템에 등록합니다(통합관리지침 §21②③⑤). 지방보조사업 계약은 지방보조금 관리기준과 교부조건을 확인하세요.`,
  ];
  if (recipientType === "public_corp") {
    notes.push(
      "공공기관·지방공기업은 결산서·회계감사보고서로 정산보고서 검증을 갈음할 수 있는지 교부기관에 사전 확인하세요(국고보조금 통합관리지침 §28①). 또한 공기업·준정부기관에 해당하는 경우 등으로서 보조사업 특성을 고려해 기획예산처장관이 별도로 정하여 고시하는 검증 기준 금액이 적용되는지(보조금법 시행령 제12조의2제2항 단서) 교부기관에 확인하세요."
    );
  }
  if (auditRawKnown) {
    notes.push(
      "다른 법률(외감법 등)에 따른 회계감사보고서로 갈음하려면 해당 감사보고서에 보조사업에 관한 감사의견이 반드시 포함되어야 합니다(보조금법 §27조의2②·지방보조금법 §18②)."
    );
    notes.push(
      "교부기관의 제외 인정: 기관 합산 10억 원 이상이어도 교부기관(중앙관서의 장·지방자치단체의 장)은 국제기구이거나, 보조금 대부분을 다시 교부·지급해 직접 집행하는 금액이 5억 원 미만이거나, 그 밖에 감사보고서 작성·제출이 적합하지 않다고 인정하는 경우 회계감사 대상에서 제외할 수 있습니다(보조금법 §27조의2③ · 보조사업자 회계감사 세부기준 §3② · 지방보조금법 §18③ · 지방보조금 관리기준 §25③)."
    );
  }

  // ── 의무·속성·독립 안내 ─────────────────────────────────
  const verifyTri = triOr(natVerify, locVerifyRaw); // 국고·지방 중 적어도 한 번의 정산보고서 검증
  const verifyStatus =
    verifyTri === true
      ? IS.CONFIRMED
      : verifyTri === null
        ? IS.UNDETERMINED
        : isApproaching(natProj, RULES.subsidy.nationalVerify) || isApproaching(locProj, RULES.subsidy.localVerify)
          ? IS.APPROACHING
          : IS.NOT_APPLICABLE;
  const needNat = natVerify === null ? ["단위 사업별 국고보조금 총액"] : [];
  const needLoc = locVerifyRaw === null ? ["단위 사업별 지방보조금 총액"] : [];
  // 지방보조금 쪽 별도 검증: 3억 원 이상이어도 국고 검증을 '이미 받은 경우'는 제외(지방보조금법 §17② 단서)
  const locStatus =
    locVerifyRaw === false
      ? IS.NOT_APPLICABLE
      : coverage === "none" || natVerify === false
        ? triStatus(locVerifyRaw)
        : coverage === "done"
          ? natVerify === true
            ? IS.EXCLUDED
            : IS.UNDETERMINED
          : locVerifyRaw === true && natVerify === true
            ? IS.CONDITIONAL
            : IS.UNDETERMINED;
  const auditStatus = auditRawKnown
    ? specialCase
      ? IS.CONDITIONAL
      : IS.CONFIRMED
    : natAuditRaw === null || locAuditRaw === null
      ? IS.UNDETERMINED
      : isApproaching(natOrg, RULES.subsidy.specificAudit) || isApproaching(locOrg, RULES.subsidy.specificAudit)
        ? IS.APPROACHING
        : IS.NOT_APPLICABLE;
  const methodUndetermined =
    verifyStatus === IS.CONFIRMED && (natVerify === null || locStatus === IS.UNDETERMINED);
  const items = [
    duty(
      "main",
      "verify",
      "정산검증",
      "정산보고서 검증",
      verifyStatus,
      verifyStatus === IS.CONFIRMED
        ? nationalDone
          ? "국고 정산보고서 검증을 이미 받았다고 입력했습니다. 기존 검증보고서를 제출하세요."
          : "감사인(회계법인·감사반)의 정산보고서 검증이 적어도 한 번 필요합니다. 국고·지방 재원별로 어느 쪽 검증을 받는지는 아래 두 항목을 보세요."
        : verifyStatus === IS.UNDETERMINED
          ? "사업별 보조금 총액이 입력돼야 검증 대상 여부를 확정할 수 있습니다."
          : `국고 사업별 ${RULES.subsidy.nationalVerify}억 원·지방 사업별 ${RULES.subsidy.localVerify}억 원 기준 미만입니다.`,
      "보조금법 §27② · 지방보조금법 §17②",
      { requiredInputs: verifyStatus === IS.UNDETERMINED ? [...needNat, ...needLoc] : [] }
    ),
    attr(
      "verify_nat",
      "재원별 방법",
      "국고보조금 정산보고서 검증 대상 여부",
      triStatus(natVerify),
      natVerify === true
        ? `단위 사업별 국고보조금 ${RULES.subsidy.nationalVerify}억 원 이상으로 국고 정산보고서 검증 대상입니다.`
        : natVerify === null
          ? `단위 사업별 국고보조금이 ${RULES.subsidy.nationalVerify}억 원 이상인지 입력해야 확정됩니다.`
          : `단위 사업별 국고보조금이 ${RULES.subsidy.nationalVerify}억 원 미만입니다.`,
      "보조금법 §27② · 영 §12조의2②",
      {
        statusLabel: natVerify === true ? "대상" : natVerify === null ? "미확정" : "미해당",
        requiredInputs: needNat,
        badgeSuffix: methodUndetermined ? "재원별 방법 미확정" : "",
      }
    ),
    attr(
      "verify_loc",
      "재원별 방법",
      "지방보조금 정산보고서 별도 검증 여부",
      locStatus,
      locStatus === IS.EXCLUDED
        ? "지방보조사업 내용이 포함된 국고보조사업의 정산보고서 검증을 이미 받았다고 입력했으므로 지방보조금 검증은 따로 받지 않아도 됩니다(3억 원 미만이면 애초에 대상이 아닙니다)."
        : locStatus === IS.CONDITIONAL
          ? "국고 정산보고서 검증을 먼저 받으면 지방보조금 검증은 제외됩니다. 받기 전에는 지방보조금 검증을 따로 받아야 하는 것으로 보세요."
          : locStatus === IS.UNDETERMINED
            ? "국고 정산보고서가 검증 대상인지(또는 지방보조금이 3억 원 이상인지) 확인돼야 지방보조금 검증을 따로 받는지 정해집니다."
            : locStatus === IS.CONFIRMED
              ? coverage !== "none"
                ? "국고보조금이 검증 대상이 아니어서 중복 제외가 적용되지 않습니다. 지방보조금 기준대로 검증을 받아야 합니다."
                : `단위 사업별 지방보조금 ${RULES.subsidy.localVerify}억 원 이상으로 지방보조금 정산보고서 검증을 받아야 합니다.`
              : `단위 사업별 지방보조금이 ${RULES.subsidy.localVerify}억 원 미만입니다.`,
      "지방보조금법 §17②",
      {
        statusLabel:
          locStatus === IS.EXCLUDED
            ? "중복 제외"
            : locStatus === IS.CONDITIONAL
              ? "국고 검증 받으면 제외"
              : locStatus === IS.UNDETERMINED
                ? "미확정"
                : locStatus === IS.CONFIRMED
                  ? "별도 검증 필요"
                  : "미해당",
        requiredInputs: locStatus === IS.UNDETERMINED ? [...needLoc, ...needNat] : [],
        badgeSuffix: methodUndetermined ? "재원별 방법 미확정" : "",
      }
    ),
    duty(
      "main",
      "specific_audit",
      "특정사업자 감사",
      "특정사업자 회계감사",
      auditStatus,
      auditStatus === IS.CONFIRMED
        ? `기관 합산 보조금 ${RULES.subsidy.specificAudit}억 원 이상으로 특정사업자 회계감사 대상입니다.`
        : auditStatus === IS.CONDITIONAL
          ? priorSpecificAuditSubmitted
            ? "기관 합산 10억 원 이상이나, 2년 이상 계속 교부·직전 연도 감사보고서 제출 요건을 충족하면 당해 연도 제출을 생략할 수 있습니다."
            : "기관 합산 10억 원 이상이나, 다른 법률에 따른 회계감사보고서에 보조사업 감사의견을 포함해 제출하면 갈음할 수 있습니다."
          : auditStatus === IS.UNDETERMINED
            ? "기관 합산 보조금 총액이 입력돼야 확정할 수 있습니다."
            : `기관 합산 보조금이 국고·지방 각각 ${RULES.subsidy.specificAudit}억 원 미만입니다.`,
      "보조금법 §27조의2 · 지방보조금법 §18",
      {
        requiredInputs:
          auditStatus === IS.UNDETERMINED
            ? [
                ...(natAuditRaw === null ? ["기관 합산 국고보조금 총액"] : []),
                ...(locAuditRaw === null ? ["기관 합산 지방보조금 총액"] : []),
              ]
            : [],
      }
    ),
    duty(
      "base",
      "report",
      "실적보고",
      "실적보고서·정산보고서 제출",
      IS.CONFIRMED,
      "외부 검증·회계감사 대상 여부와 무관하게 사업 완료·폐지·회계연도 종료 후 2개월 이내 제출해야 합니다.",
      "보조금법 §27① · 영 §12① · 지방보조금법 §17①"
    ),
  ];
  const limits = [];
  if (procurementOver) {
    items.push(
      info(
        "procurement",
        "계약 절차",
        "계약금액 기준 초과 · 적용 절차 확인",
        IS.UNDETERMINED,
        `입력한 계약 추정가격이 ${kr(RULES.subsidy.procurementOverMan)}만 원을 초과합니다. 해당 계약이 국고보조사업 계약인지, 조달청·지자체 위탁 또는 나라장터 계약 대상인지, 중앙관서장의 예외 인정이 있는지에 따라 적용 절차가 달라집니다.`,
        "국고보조금 통합관리지침 §21②③",
        { statusLabel: "확인 필요" }
      )
    );
    limits.push(
      "계약 절차: 이 진단은 계약 추정가격이 기준을 넘는지만 확인합니다. 계약의 재원(국고·지방)·적용 대상·예외 인정 여부는 입력받지 않으므로 조달·나라장터 계약 의무를 확정하지 않습니다. 교부기관과 교부조건으로 확인하세요."
    );
  }
  if (locStatus === IS.CONDITIONAL) {
    limits.push(
      "지방보조금 검증 제외는 국고보조사업 정산보고서 검증을 '이미 받은 경우'에만 적용됩니다(지방보조금법 §17② 단서). '포함 예정'으로 입력했으므로 제외를 확정하지 않았습니다."
    );
  }
  if (recipientType === "public_corp") {
    limits.push(
      "공기업·준정부기관·지방공기업 특례: 이 진단은 국고 정산검증 일반 기준(1억 원)으로 판정했습니다. 공기업·준정부기관에 기획예산처장관이 별도로 정하여 고시하는 금액이 적용되는 사업인지(보조금법 시행령 제12조의2제2항 단서)와 결산서·회계감사보고서 갈음 가능 여부(국고보조금 통합관리지침 §28①)에 따라 국고 검증 및 지방보조금 중복 제외 여부가 달라질 수 있으므로 교부기관에 확인하세요."
    );
  }
  if (auditRawKnown && priorSpecificAuditSubmitted) {
    limits.push(
      "직전 연도 감사보고서 제출 생략 특례: 이 입력은 국고·지방 재원을 구분하지 않고 선택받았습니다. 국고보조금(보조금법 §27조의2① 단서)과 지방보조금(지방보조금법 §18① 단서)의 생략 요건은 각각 별도이므로, 올해 기관 합산 10억 원 이상인 바로 그 재원의 직전 연도 감사보고서를 제출한 경우에만 해당 재원의 생략 요건을 검토할 수 있습니다."
    );
  }

  const deadlines = [
    W("실적보고서·정산보고서: 사업 완료·폐지·회계연도 종료일부터 2개월 이내 제출(보조금령 §12① · 지방보조금령 §9①)", "report"),
    W("정산보고서 검증: 검증 대상 사업은 위 정산보고서에 감사인의 검증보고서를 붙여 같은 기한 내 제출(보조금법 §27② · 지방보조금법 §17②)", "verify"),
    W("특정사업자 감사인 선임: 보조금 교부결정 통지일부터 3개월 이내(보조금령 §12조의3① · 지방보조금령 §11①)", "specific_audit"),
    W("특정사업자 회계감사보고서 제출: 회계연도 종료일부터 4개월 이내(보조금령 §12조의3② · 지방보조금령 §11④)", "specific_audit"),
  ];

  const sanctions = [
    W("실적·정산보고서 지연 제출 시 차기 최초 교부 보조금 삭감: 국고는 3개월 이상 10% 이하 · 6개월 이상 20% 이하 · 12개월 이상 50% 이하(보조금법 §27③·영 §12③), 지방보조금은 3개월 이상 6개월 미만 10% 이하 · 6개월 이상 12개월 미만 10% 초과 20% 이하 · 12개월 이상 20% 초과 50% 이하(지방보조금법 §17③·영 §9④)", "report"),
    "국고보조사업 기준: 승인 없는 경비 배분(비목) 변경(보조금법 §23)·사업기간 외 집행 등 교부결정 내용 위반(보조금법 §22·§30)은 교부결정 취소와 반환 대상이 될 수 있고(보조금법 §31), 자부담을 확보하지 못하면 보조금 반납 또는 차년도 예산 감액 조치를 받을 수 있으며(통합관리지침 §23⑥), 부가가치세 환급금은 세외수입 계상이 원칙입니다(같은 지침 §26②). 이해관계자 거래는 부정 사용으로 판단되면 불인정·환수될 수 있습니다(같은 지침 §21⑧).",
  ];

  const checklist = [
    "e나라도움(국고) 또는 보탬e(지방) 재원별 집행내역과 전용계좌 잔액·발생이자를 월별 대사하세요.",
    "과세사업자는 환급 가능한 부가가치세를 사업비에서 제외하고, 사전승인 항목(비목 변경·이월·3천만 원↑ 기자재)의 공문을 보관하세요.",
    procurementOver
      ? `추정가격 ${kr(RULES.subsidy.procurementOverMan)}만 원 초과 계약: 국고보조사업 계약인지, 조달청·지자체 위탁 또는 나라장터 계약 대상인지와 예외 인정 여부를 교부기관에 확인하세요(통합관리지침 §21).`
      : `물품·용역 계약 전에 추정가격 ${kr(RULES.subsidy.procurementOverMan)}만 원 초과 여부와 적용되는 계약 절차(국고보조사업은 통합관리지침 §21)를 확인하세요.`,
    ...(verdict === VERDICT.INSUFFICIENT
      ? [`미입력 칸(${missingFields.join(" · ")})을 교부결정통지서 기준으로 입력한 뒤 다시 판정하세요(받지 않는 보조금은 0).`]
      : []),
    W(
      nationalDone
        ? "정산보고서 검증: 이미 받은 국고보조사업 정산보고서 검증보고서를 정산보고서에 첨부해 사업 종료 후 2개월 안에 제출하고 사본을 보관하세요."
        : dupUndetermined
          ? `정산보고서 검증: 국고 사업별 금액을 먼저 확인하세요. ${RULES.subsidy.nationalVerify}억 원 이상이면 이미 받은 국고 검증보고서에 지방 사업이 포함됐는지 확인하고, ${RULES.subsidy.nationalVerify}억 원 미만이면 지방보조금 검증을 별도로 받으세요.`
          : plannedUndetermined
            ? "정산보고서 검증: 국고 사업별 금액과 검증 예정 범위를 확인한 뒤 지방보조금 별도 검증 여부를 정하세요."
            : "정산보고서 검증: 회계법인 또는 공인회계사 감사반을 조기 선정해 정산보고서 제출 기한(종료 후 2개월) 안에 검증보고서를 받으세요.",
      "verify"
    ),
    W("특정사업자 회계감사: 교부결정 통지일부터 3개월 이내 감사인을 선임하고 회계연도 종료 후 4개월 이내 감사보고서를 제출하세요.", "specific_audit"),
    W("발주처 개별 운영지침(단가 한도·증빙 서류)에 따라 사업 종료 후 2개월 이내 실적보고서·정산보고서를 제출하세요.", "report"),
  ];

  return finalize(
    {
    trackId: "subsidy",
    trackTitle: TRACK_MAP.subsidy.title,
    verdict,
    verdictLabel: VERDICT_META[verdict].label,
    headline,
    summary,
    errors: [],
    missingFields,
    displayMissingFields,
    criteria,
    statutes: [
      "보조금 관리에 관한 법률 제2조·제22조·제23조·제27조·제27조의2·제30조·제31조 (시행 2026-06-02) · 시행령 제12조·제12조의2·제12조의3 (시행 2026-12-03)",
      "지방자치단체 보조금 관리에 관한 법률 제2조·제17조·제18조 (시행 2026-10-20) · 시행령 제9조·제10조·제11조 (시행 2026-11-17)",
      "기획예산처 국고보조금 통합관리지침 제21조·제23조·제26조~제28조 (발령 2026-108, 시행 2026-05-20)",
      "보조사업자 회계감사 세부기준 제3조 (공고 제2023-242호, 시행 2024-01-02) · 지방보조금 관리기준 제25조 (행정안전부예규 제378호, 시행 2026-08-18)",
    ],
    contactUrl: buildContactUrl("subsidy"),
    asOfDate: AS_OF_DATE,
    },
    { items, deadlines, sanctions, checklist, notes, limits }
  );
}

/**
 * 3. 공익법인·사회복지법인·사립학교 (상증세법 §50·§50의3·영 §43 · 사회복지사업법 §23 · 사립학교법 §31)
 */
export function evaluateNonprofit(input = {}) {
  const entityType = input.entityType ?? "public_corp";
  if (!["public_corp", "welfare", "school_univ", "school_k12", "religious"].includes(entityType)) {
    return invalidResult("nonprofit", ["법인 유형 선택값이 올바르지 않습니다."]);
  }

  const pPrevBook = parseNonNegativeNumber(input.prevAssetsBook, {
    label: "직전 연도 말 장부 총자산(억 원)",
  });
  const pPrevEval = parseNonNegativeNumber(input.prevAssetsEval, {
    label: "부동산 상증법 평가액 반영 총자산(억 원)",
  });
  const pPrevRev = parseNonNegativeNumber(input.prevRevenue, {
    label: "직전 연도 수입금액(억 원)",
  });
  const pPrevContrib = parseNonNegativeNumber(input.prevContribution, {
    label: "직전 연도 출연재산가액(억 원)",
  });
  const pCurrAssets = parseNonNegativeNumber(input.currAssets, {
    label: "당기 말 총자산(억 원)",
  });
  const pCurrSum = parseNonNegativeNumber(input.currRevenuePlusContrib, {
    label: "당기 수입+출연재산 합계(억 원)",
  });

  const errors = [pPrevBook, pPrevEval, pPrevRev, pPrevContrib, pCurrAssets, pCurrSum]
    .filter((x) => !x.ok)
    .map((x) => x.error);
  if (errors.length) return invalidResult("nonprofit", errors);

  const unspecifiedDonors = Boolean(input.unspecifiedDonors);
  const baiAudited = Boolean(input.baiAudited);
  // 상증령 §41조의2⑥(→ §38⑳)에 해당하는 공익법인인지: yes · no · unknown(모름).
  // §38⑳은 "법 §48⑪ 각 호 요건을 모두 충족하여 … 부과대상에서 제외되는 공익법인등으로서" 5% 초과 출연·취득·보유 유형을 정하므로,
  // 5% 초과 주식을 출연받았다는 사실만으로는 해당 여부가 정해지지 않는다. 종전 체크(true)는 yes, 해제는 no 와 같다.
  const stock5Status = input.stock5pctStatus ?? (input.over5pctStock ? "yes" : "no");
  if (!["yes", "no", "unknown"].includes(stock5Status)) {
    return invalidResult("nonprofit", ["상증령 제38조제20항 해당 여부 선택값이 올바르지 않습니다."]);
  }
  const over5pctStock = stock5Status === "yes";
  const stock5Unknown = stock5Status === "unknown";
  const STOCK5_FIELD = "상증령 제38조제20항 해당 여부(주식 5% 초과 출연·취득·보유 공익법인)";

  const allBlank =
    pPrevBook.value === null &&
    pPrevEval.value === null &&
    pPrevRev.value === null &&
    pPrevContrib.value === null &&
    pCurrAssets.value === null &&
    pCurrSum.value === null;

  if (entityType !== "school_univ" && allBlank && !over5pctStock) {
    // 판정은 종전대로 '입력 오류'로 두고, 법인 유형만으로 확정되는 안내는 별도 줄(typeNotices)로 낸다.
    const typeNotices =
      entityType === "school_k12"
        ? [
            "초·중·고·유치원 학교법인: 수치와 무관하게 결산서를 관할청에 제출할 때 학교법인 감사 전원이 서명·날인한 감사보고서를 첨부해야 합니다(사립학교법 §31④).",
          ]
        : entityType === "welfare"
          ? [
              "사회복지법인: 수치와 무관하게 법인회계 결산보고서(감사보고서 첨부)를 다음 연도 3월 31일까지 시장·군수·구청장에게 제출해야 합니다(사회복지법인 및 사회복지시설 재무·회계 규칙 §19·§20). 상증세법상 외부회계감사 의무와는 별개입니다.",
            ]
          : [];
    return invalidResult(
      "nonprofit",
      ["직전 또는 당기 총자산·수입금액·출연재산가액 중 1개 이상을 입력해 주세요."],
      typeNotices
    );
  }

  // 빈칸은 0으로 보지 않는다(범위로 판정).
  // 직전 총자산은 부동산을 장부가액과 상증세법 평가액 중 큰 금액으로 반영한 금액이다(상증령 §43③1호).
  //  - 장부·평가액 반영 총자산이 모두 있으면 둘 중 큰 금액으로 확정.
  //  - 평가액 반영 총자산 칸이 비어 있으면 "장부 이상, 얼마인지는 모름"(0으로 대체하지 않는다).
  //  - 장부 총자산 칸이 비어 있으면 평가액 반영 총자산은 하한으로만 쓴다.
  const prevBook = pPrevBook.value;
  const prevEval = pPrevEval.value;
  const prevRev = pPrevRev.value;
  const prevContrib = pPrevContrib.value;
  const prevAssetsRange =
    prevBook !== null && prevEval !== null
      ? rangeOf(Math.max(prevBook, prevEval))
      : rangeOf(null, Math.max(prevBook ?? 0, prevEval ?? 0));
  // 평가액이 장부보다 크다는 말은 두 금액을 모두 입력해 비교한 경우에만 한다.
  const evalHigher = prevBook !== null && prevEval !== null && prevEval > prevBook;
  const evalOnly = prevBook === null && prevEval !== null;
  const effPrevAssets = prevAssetsRange.known ? prevAssetsRange.lo : null;
  const prevRevRange = rangeOf(prevRev);
  const prevContribRange = rangeOf(prevContrib);
  const prevSumRange = {
    lo: prevRevRange.lo + prevContribRange.lo,
    hi: prevRevRange.hi + prevContribRange.hi,
    known: prevRevRange.known && prevContribRange.known,
  };
  const prevSum = prevSumRange.known ? prevSumRange.lo : null;

  // 세무확인(상증령 §43②1호)·공시 서식(상증령 §43조의5②)은 당기 사업연도 종료일 수치로 판정한다.
  // 당기 칸이 비어 있으면 직전 연도 수치로 대신하지 않고 "모름"으로 둔다(직전 수치 가정 계산은 참고 주석으로만).
  const currAssets = pCurrAssets.value;
  const currSum = pCurrSum.value;
  const currAssetsRange = rangeOf(currAssets);
  const currSumRange = rangeOf(currSum);

  const sectorExemptible = entityType === "school_k12" || entityType === "religious";
  // 업종 특례 제외가 확정(§38⑳ 미해당)인 경우만 true. '모름'이면 특례 배제 여부가 미확정이다.
  const isExemptSectorFromTaxLawAudit = sectorExemptible && stock5Status === "no";
  const sectorExemptUnknown = sectorExemptible && stock5Unknown;

  const auditByAsset = triGte(prevAssetsRange, RULES.nonprofit.auditAssets);
  const auditBySum = triGte(prevSumRange, RULES.nonprofit.auditSum);
  const auditByContrib = triGte(prevContribRange, RULES.nonprofit.auditContribution);
  const sizeAudit = triOr(auditByAsset, auditBySum, auditByContrib);

  const univAuditRequired = entityType === "school_univ";
  // 3값: true=의무 확정, false=미해당 확정, null=빈칸 때문에 확정 불가
  const auditRequired = univAuditRequired
    ? true
    : isExemptSectorFromTaxLawAudit
      ? false
      : over5pctStock
        ? true
        : stock5Unknown
          ? // 모름: 규모 기준으로 독립 확정되는 외부감사는 그대로 확정, 특례에만 기대는 '미해당·제외'는 미확정
            !sectorExemptible && sizeAudit === true
            ? true
            : null
          : sizeAudit;

  const auditApproaching =
    auditRequired === false &&
    !isExemptSectorFromTaxLawAudit &&
    (isApproaching(effPrevAssets, 100) ||
      isApproaching(prevSum, 50) ||
      isApproaching(prevContrib, 20));

  const taxCheckSizeMet = triOr(
    triGte(currAssetsRange, RULES.nonprofit.taxAssets),
    triGte(currSumRange, RULES.nonprofit.taxSum)
  );
  const taxCheckWaived = unspecifiedDonors || baiAudited;
  const taxCheckRequired = taxCheckWaived ? false : taxCheckSizeMet;

  // 결산서류 공시: 종교단체(상증령 §12 1호)는 공시 대상에서 제외(상증령 §43조의5① 본문, 주식 5% 초과 §41조의2⑥ 해당은 공시 대상)
  const disclosureExempt = entityType === "religious" && stock5Status === "no";
  const disclosureUnknown = entityType === "religious" && stock5Unknown;
  const disclosureFormat = disclosureExempt
    ? "제외"
    : over5pctStock || taxCheckSizeMet === true
      ? "표준서식"
      : taxCheckSizeMet === false && !stock5Unknown
        ? "간편서식"
        : "서식 미정";

  // 표준·간편서식 구분이 당기 수치에 달려 있는데 그 수치가 비어 있는 경우
  const formatPendingCurr = !disclosureExempt && !over5pctStock && taxCheckSizeMet === null;
  // 서식 미정: 당기 수치가 비었거나, 당기 규모는 미달인데 §38⑳ 해당 여부를 모르는 경우(해당하면 표준서식)
  const formatUndetermined = formatPendingCurr || (!disclosureExempt && stock5Unknown && taxCheckSizeMet === false);

  // 판정에 필요한데 비어 있는 칸(판정을 바꿀 수 있는 칸만)
  const missingFields = [];
  if (auditRequired === null && !sectorExemptUnknown) {
    if (auditByAsset === null) {
      if (prevBook === null) missingFields.push("직전 사업연도 말 장부상 총자산");
      if (prevEval === null) missingFields.push("부동산 상증법 평가액 반영 총자산");
    }
    if (prevRev === null) missingFields.push("직전 사업연도 수입금액");
    if (prevContrib === null) missingFields.push("직전 사업연도 출연받은 재산가액");
  }
  if (stock5Unknown && (auditRequired === null || disclosureUnknown || formatUndetermined)) {
    missingFields.push(STOCK5_FIELD);
  }
  const currMissing = [];
  if (taxCheckSizeMet === null && (taxCheckRequired === null || formatUndetermined)) {
    if (currAssets === null) currMissing.push("당기 말 총자산");
    if (currSum === null) currMissing.push("당기 (수입금액 + 출연재산) 합계");
  }
  missingFields.push(...currMissing);
  const formatNeedsAmounts = formatPendingCurr && !disclosureUnknown;
  const displayMissingFields = disclosureUnknown && taxCheckWaived
    ? missingFields.filter((name) => !currMissing.includes(name))
    : missingFields;
  // 당기 수치가 있어야 확정되는 항목(세무확인 대상 여부·공시 서식)
  const missingSummary = (reason) =>
    displayMissingFields.length === 1 && displayMissingFields[0] === STOCK5_FIELD
      ? reason
      : insufficientSummary(displayMissingFields, reason);
  const pendingCurrText =
    taxCheckRequired === null && formatNeedsAmounts
      ? "외부전문가 세무확인 대상 여부와 결산서류 공시 서식(표준·간편)은"
      : taxCheckRequired === null
        ? "외부전문가 세무확인 대상 여부는"
        : formatNeedsAmounts
          ? "결산서류 공시 서식(표준·간편)은"
          : "";

  const criteria = [];
  if (univAuditRequired) {
    criteria.push({
      name: "대학교육기관 설치·경영 학교법인 외부감사",
      input: "대학교육기관 학교법인",
      threshold: "규모 무관 전수 의무",
      status: "met",
      statusLabel: "충족",
      cite: "사립학교법 §31④",
    });
  } else if (isExemptSectorFromTaxLawAudit || sectorExemptUnknown) {
    criteria.push({
      name: "상증세법 공익법인 외부감사 업종 특례",
      input: entityType === "religious" ? "종교단체" : "초·중·고·유치원 학교법인",
      threshold: "상증세법 외부감사 제외 (주식 5% 초과 출연 제외)",
      status: sectorExemptUnknown ? "missing" : "excluded",
      statusLabel: sectorExemptUnknown ? "특례 배제 미확인" : "제외",
      cite: "상증령 §43④ · §12 1·2호",
    });
  } else {
    criteria.push(
      {
        name: "외부감사 — 직전 총자산 (부동산 평가액 비교)",
        input:
          effPrevAssets !== null
            ? fmtEok(effPrevAssets) + (evalHigher ? " (평가액 적용)" : "")
            : evalOnly
              ? `장부 총자산 미입력 (평가액 반영 총자산 ${fmtEok(prevEval)} 이상)`
              : prevBook !== null
                ? `장부 ${fmtEok(prevBook)} 이상 (평가액 반영 총자산 미입력)`
                : "미입력",
        threshold: "100억 원 이상",
        ...triRow(auditByAsset, effPrevAssets, 100),
        cite: "상증법 §50③ · 영 §43③1호",
      },
      {
        name: "외부감사 — 직전 (수입금액 + 출연재산)",
        input:
          prevSum !== null
            ? fmtEok(prevSum)
            : prevRev !== null
              ? `수입 ${fmtEok(prevRev)} · 출연재산 미입력`
              : prevContrib !== null
                ? `수입금액 미입력 · 출연 ${fmtEok(prevContrib)}`
                : "미입력",
        threshold: "50억 원 이상",
        ...triRow(auditBySum, prevSum, 50),
        cite: "상증령 §43③2호",
      },
      {
        name: "외부감사 — 직전 출연재산가액",
        input: fmtEok(prevContrib),
        threshold: "20억 원 이상",
        ...triRow(auditByContrib, prevContrib, 20),
        cite: "상증령 §43③3호",
      }
    );
  }

  const currInputText = `당기 자산 ${fmtEok(currAssets)} · 수입+출연 ${fmtEok(currSum)}`;
  criteria.push(
    {
      name: "외부전문가 세무확인 (독립 전문가 2명 이상)",
      input: currInputText,
      threshold: "총자산 5억↑ 또는 (수입+출연) 3억↑",
      status:
        taxCheckRequired === true
          ? "met"
          : taxCheckWaived && taxCheckSizeMet !== false
            ? "excluded"
            : taxCheckSizeMet === null
              ? "missing"
              : "unmet",
      statusLabel:
        taxCheckRequired === true
          ? "의무"
          : taxCheckWaived && taxCheckSizeMet !== false
            ? "특례제외"
            : taxCheckSizeMet === null
              ? "미입력"
              : "미해당",
      cite: "상증법 §50①② · 영 §43②",
    },
    {
      name: "국세청 홈택스 결산서류등 공시",
      input: disclosureExempt
        ? "종교단체(제외)"
        : disclosureUnknown
          ? "종교단체(상증령 제38조제20항 해당 여부 미확인)"
          : disclosureFormat === "서식 미정"
            ? stock5Unknown && taxCheckSizeMet === false
              ? "공시 대상 (표준·간편서식은 상증령 제38조제20항 해당 여부 확인 후 결정)"
              : "공시 대상 (표준·간편서식은 당기 총자산·수입+출연 입력 후 확인)"
            : `${disclosureFormat} 공시 대상`,
      threshold: "종교단체 제외 모든 공익법인 (4개월 내)",
      status: disclosureExempt ? "excluded" : disclosureUnknown ? "missing" : "met",
      statusLabel: disclosureExempt ? "제외" : disclosureUnknown ? "대상 미확인" : disclosureFormat,
      cite: "상증법 §50조의3 · 영 §43조의5",
    }
  );

  let verdict = VERDICT.NOT_REQUIRED;
  let headline = "";
  let summary = "";

  const stock5Sentence = stock5Unknown
    ? " 상증령 제38조제20항에 해당하는 공익법인이면 규모·업종과 무관하게 외부회계감사와 표준서식 공시 대상이므로(상증령 §43③④·§43조의5①②), 해당 여부를 확인해 '예' 또는 '아니오'로 선택하세요."
    : "";
  const disclosureSentence = disclosureExempt
    ? "종교단체는 홈택스 결산서류 공시 대상에서 제외됩니다(상증령 §43조의5①)."
    : disclosureUnknown
      ? "종교단체의 홈택스 결산서류 공시 대상 여부는 상증령 제38조제20항 해당 여부에 따라 정해집니다(상증령 §43조의5①)."
    : disclosureFormat === "서식 미정"
      ? stock5Unknown && taxCheckSizeMet === false
        ? "홈택스 결산서류 공시(종료일 후 4개월 이내)는 대상이며, 표준·간편서식 구분은 상증령 제38조제20항 해당 여부 확인 후 결정됩니다."
        : "홈택스 결산서류 공시(종료일 후 4개월 이내)는 대상이며, 표준·간편서식 구분은 당기 총자산·수입+출연 입력 후 확인됩니다."
      : `홈택스 ${disclosureFormat} 결산서류 공시(종료일 후 4개월 이내)는 대상입니다.`;
  // 당기 수치 미입력으로 아직 확정하지 못한 항목 안내(확정된 항목과 섞지 않는다)
  // 근거 조문도 미확정 항목에 맞춘다(공시 제외·서식 확정이면 공시 조문을 붙이지 않는다).
  const pendingCurrCite =
    taxCheckRequired === null && formatNeedsAmounts
      ? "상증령 §43②1호·§43조의5②"
      : taxCheckRequired === null
        ? "상증령 §43②1호"
        : "상증령 §43조의5②";
  const pendingCurrSentence = pendingCurrText
    ? ` ${pendingCurrText} 미입력 칸(${currMissing.join(" · ")})을 입력해야 확인됩니다(당기 사업연도 종료일 기준, ${pendingCurrCite}).`
    : "";
  const auditBasisText = sectorExemptUnknown
    ? "종교단체·초중고 학교법인은 원칙적으로 상증세법상 외부회계감사 제외 업종이지만, 상증령 제38조제20항 해당 여부에 따라 제외 특례가 배제될 수 있어 해당 여부를 확인해야 외부회계감사 의무 여부를 확정할 수 있습니다(상증령 §43④ 단서)."
    : "외부회계감사는 직전 총자산 100억 원↑, (수입+출연재산) 50억 원↑, 출연재산 20억 원↑ 중 하나라도 해당하면 의무이므로 세 기준이 모두 확인돼야 '미해당'을 확정할 수 있습니다(상증령 §43③).";
  const evalBlankHint =
    auditRequired === null && !sectorExemptUnknown && auditByAsset === null && prevEval === null
      ? " 보유 부동산이 없으면 '부동산 상증법 평가액 반영 총자산' 칸에 장부상 총자산과 같은 금액을 입력하세요(부동산은 장부가액과 평가액 중 큰 금액으로 판정, 상증령 §43③1호)."
      : "";

  const confirmedExtras = [];
  if (entityType === "school_k12") confirmedExtras.push("사립학교법 내부감사");
  if (taxCheckRequired === true) confirmedExtras.push("외부전문가 세무확인(2명↑)");
  if (!disclosureExempt && !disclosureUnknown) confirmedExtras.push("결산공시");

  if (auditRequired === true) {
    verdict = VERDICT.REQUIRED;
    const baseHead = univAuditRequired
      ? "사립학교법상 외부회계감사 의무 대상"
      : over5pctStock && sizeAudit !== true
        ? "공익법인 외부회계감사 의무 대상(상증령 제38조제20항 해당)"
        : "공익법인 외부회계감사 의무 대상";
    headline = confirmedExtras.length > 0 ? `${baseHead} · ${confirmedExtras.join(" · ")} 대상입니다.` : `${baseHead}입니다.`;
    summary = univAuditRequired
      ? "대학교육기관을 설치·경영하는 학교법인은 결산서에 학교법인 감사 전원이 서명·날인한 감사보고서와 외부감사인(회계법인·감사반)의 외부감사보고서를 함께 첨부해야 합니다(사립학교법 §31④)."
      : over5pctStock && sizeAudit !== true
        ? "상증령 제38조제20항 해당 공익법인(상증령 §41조의2⑥)은 규모·업종 제외 특례가 배제되어 외부회계감사 의무가 적용됩니다."
        : "직전 사업연도 총자산 100억 원↑, (수입+출연재산) 50억 원↑, 또는 출연재산 20억 원↑ 기준을 충족해 외감법상 감사인(회계법인·감사반)의 외부감사를 받아야 합니다.";
    if (!univAuditRequired && auditByAsset === true) {
      if (evalHigher) {
        summary += " 보유 부동산의 상증세법 평가액이 장부가액보다 커 평가액 기준으로 산정했습니다(상증령 §43③1호).";
      } else if (evalOnly) {
        summary += " 장부상 총자산이 입력되지 않아, 입력한 평가액 반영 총자산만으로 100억 원 이상을 확인했습니다(상증령 §43③1호).";
      }
    }
    if (over5pctStock && taxCheckRequired === null) {
      // 주식 5% 초과 출연 공익법인은 규모와 무관하게 표준서식(상증령 §43조의5②) — 세무확인 미확정과 묶지 않는다.
      summary += " 홈택스 결산서류 공시는 표준서식 대상입니다(내국법인 주식 5% 초과 출연, 상증령 §43조의5②).";
    }
    summary += pendingCurrSentence;
    if (stock5Unknown && formatUndetermined && !formatPendingCurr) {
      summary += " 결산서류 공시 서식(표준·간편)은 상증령 제38조제20항 해당 여부를 확인해야 정해집니다(해당하면 표준서식, 상증령 §43조의5②).";
    }
  } else if (auditRequired === null && taxCheckRequired === true) {
    // 외부감사는 아직 판정할 수 없지만 세무확인·표준서식 공시는 확정 → 확정된 의무를 제목·요약에 남긴다.
    verdict = VERDICT.CONDITIONAL;
    const k12Prefix = entityType === "school_k12" ? "사립학교법 내부감사 · " : "";
    headline = disclosureUnknown
      ? `${k12Prefix}외부전문가 세무확인(2명↑) 의무 대상 · 외부회계감사·결산공시 여부는 입력 부족으로 미확정입니다.`
      : `${k12Prefix}외부전문가 세무확인(2명↑) 및 결산공시 의무 대상 · 외부회계감사 여부는 입력 부족으로 미확정입니다.`;
    summary =
      (disclosureUnknown
        ? "당기 총자산 5억 원↑ 또는 (수입+출연재산) 3억 원↑으로 독립된 외부전문가 2명 이상의 세무확인 보고가 필요합니다(상증령 §43②). "
        : "당기 총자산 5억 원↑ 또는 (수입+출연재산) 3억 원↑으로 독립된 외부전문가 2명 이상의 세무확인 보고 및 홈택스 표준서식 결산공시가 필요합니다(상증령 §43②·§43조의5②). ") +
      "외부회계감사 의무 여부는 아직 판정할 수 없습니다. " +
      missingSummary(auditBasisText) +
      stock5Sentence +
      evalBlankHint;
  } else if (auditRequired === null || taxCheckRequired === null || formatUndetermined) {
    verdict = VERDICT.INSUFFICIENT;
    headline = auditRequired !== null && taxCheckRequired !== null && !disclosureUnknown
      ? `${confirmedExtras.join(" · ")} 대상 · 결산공시 서식은 추가 확인이 필요합니다.`
      : confirmedExtras.length > 0
        ? `${confirmedExtras.join(" · ")} 대상 · 나머지 의무·서식은 입력 부족으로 판정할 수 없습니다.`
        : INSUFFICIENT_HEADLINE;
    summary =
      missingSummary(
        auditRequired === null
          ? auditBasisText
          : (isExemptSectorFromTaxLawAudit
              ? "외부회계감사는 업종 특례로 제외되지만, "
              : "외부회계감사는 직전 사업연도 수치 기준 대상이 아니지만, ") +
            (pendingCurrText
              ? `${pendingCurrText} 당기 수치(총자산 5억 원↑ 또는 수입+출연 3억 원↑)가 있어야 확인됩니다(${pendingCurrCite}).`
              : "결산서류 공시 서식(표준·간편)은 상증령 제38조제20항 해당 여부를 확인해야 정해집니다(상증령 §43조의5②).")
      ) +
      stock5Sentence +
      evalBlankHint +
      (auditRequired === null ? pendingCurrSentence : "") +
      ` ${disclosureSentence}`;
  } else if (auditApproaching) {
    verdict = VERDICT.APPROACHING;
    headline =
      confirmedExtras.length > 0
        ? `공익법인 외부회계감사 문턱(85~99%) 근접 · ${confirmedExtras.join(" · ")} 의무 대상입니다.`
        : "공익법인 외부회계감사 문턱(85~99%)에 근접했습니다.";
    summary =
      "직전 수치 기준 외부감사 문턱(총자산 100억·수입+출연 50억·출연 20억) 직전 구간입니다. 특히 보유 토지·건물의 공시지가 상승분 반영 시 100억을 넘을 수 있으니 사전 점검하세요." +
      (taxCheckRequired ? " 현재 외부전문가 세무확인(2명↑) 및 결산서류 표준서식 공시는 의무 대상입니다." : "");
  } else if (taxCheckRequired) {
    verdict = VERDICT.CONDITIONAL;
    headline =
      entityType === "school_k12"
        ? "상증세법 외부감사 제외 · 사립학교법 내부감사 · 외부전문가 세무확인(2명↑) 및 결산공시 의무 대상입니다."
        : disclosureExempt
          ? "외부회계감사 미해당 · 외부전문가 세무확인(2명↑) 의무 대상입니다."
          : "외부회계감사 미해당 · 외부전문가 세무확인(2명↑) 및 결산공시 의무 대상입니다.";
    summary = disclosureExempt
      ? "외부회계감사 기준에는 해당하지 않으나, 당기 총자산 5억 원↑ 또는 (수입+출연재산) 3억 원↑으로 독립된 외부전문가 2명 이상의 세무확인 보고가 필요합니다. 종교단체는 홈택스 결산서류 공시 대상에서 제외됩니다(상증령 §43조의5①)."
      : "외부회계감사 기준에는 해당하지 않으나, 당기 총자산 5억 원↑ 또는 (수입+출연재산) 3억 원↑으로 독립된 외부전문가 2명 이상의 세무확인 보고 및 홈택스 표준서식 결산공시가 필요합니다.";
  } else {
    verdict = VERDICT.NOT_REQUIRED;
    const auditReason = isExemptSectorFromTaxLawAudit ? "외부회계감사는 업종 특례로 제외" : "외부회계감사 기준 미만";
    const taxReason = taxCheckWaived && taxCheckSizeMet !== false ? "세무확인은 특례로 제외" : "세무확인 기준 미만";
    headline = [auditReason, taxReason, ...confirmedExtras].join(" · ") + (confirmedExtras.length ? " 대상입니다." : "");
    summary = disclosureExempt
      ? "종교단체(내국법인 주식 5% 초과 출연 제외)는 상증세법상 외부회계감사 및 홈택스 결산공시 대상에서 제외됩니다."
      : `외부회계감사·세무확인 의무는 없으나, ${disclosureSentence}`;
    if (entityType === "school_k12") summary += " 사립학교법에 따른 내부감사 의무는 유지됩니다.";
  }

  if (entityType === "welfare") summary += " 사회복지법인은 지자체에 결산보고서도 제출해야 합니다.";
  if (auditRequired === true || verdict === VERDICT.APPROACHING) {
    if (taxCheckRequired === true && !auditApproaching) summary += " 외부전문가 세무확인 보고도 필요합니다.";
    if ((auditRequired === true && taxCheckSizeMet === true) || (auditApproaching && taxCheckRequired !== true)) {
      summary += " " + disclosureSentence;
    }
  }

  // 참고 계산(판정에는 쓰지 않는다): 당기 칸이 비어 있을 때 직전 연도와 같다고 가정하면 어떻게 되는지
  const refCurrTri =
    currMissing.length > 0 && pendingCurrText
      ? triOr(
          triGte(currAssets === null ? prevAssetsRange : currAssetsRange, 5),
          triGte(currSum === null ? prevSumRange : currSumRange, 3)
        )
      : null;

  const notes = [
    "부동산 평가액 주의: 총자산 100억·5억 판정 시 보유 부동산은 장부가액과 상증세법(§60·§61·§66) 평가액 중 큰 금액을 적용합니다(상증령 §43②1·③1).",
    "감사인 자격: 공익법인 외부감사(상증법 §50③) 및 대학교육기관 학교법인 외부감사(사립학교법 §31④) 모두 외감법 §2 7호 감사인(회계법인·공인회계사 감사반)이 수임할 수 있습니다.",
  ];
  if (entityType === "welfare") {
    notes.push(
      "사회복지법인(사회복지사업법 §23 · 재무·회계 규칙 §19~§20): 상증세법 기준 외에 다음 연도 3월 31일까지 시장·군수·구청장에게 세입·세출 결산보고서(감사보고서 첨부)를 제출해야 합니다. 사회복지법인이 출자한 영리 주식회사는 일반 외감법 기준을 따릅니다."
    );
  }
  if (entityType === "school_univ") {
    notes.push(
      "사립대학 주기적 지정·감리: 교육부장관이 선정한 학교법인은 4년 자유선임 후 연속 2년 교육부장관 지정감사를 받으며(지정 다음 해 동일감사인 선임 금지, §31⑤⑥), 외부감사보고서는 교육부장관 감리(§31조의2) 대상이 될 수 있습니다."
    );
  } else if (entityType === "school_k12") {
    notes.push(
      "초·중·고·유치원 학교법인: 사립학교법 §31①④에 따라 학교법인 내부 감사 전원이 서명·날인한 감사보고서를 첨부해 회계연도 종료 후 3개월 이내 관할청 보고 및 홈페이지 1년간 공시가 필요합니다."
    );
  }
  if (refCurrTri !== null) {
    notes.push(
      `참고(판정에 반영하지 않음): 비워 둔 당기 칸이 직전 사업연도 수치와 같다고 가정하면 ${
        taxCheckRequired === null && formatNeedsAmounts
          ? "세무확인·표준서식"
          : taxCheckRequired === null
            ? "세무확인"
            : "표준서식"
      } 규모 기준(총자산 5억 원↑ 또는 수입+출연 3억 원↑)에 ${refCurrTri ? "해당합니다" : "미달합니다"}. 실제 판정은 당기 사업연도 종료일 수치를 입력해야 확정됩니다(${pendingCurrCite}).`
    );
  }
  // 주기적 감사인 지정은 '재무상태표상 총자산가액' 1,000억 원 이상이 기준이다(상증령 §43조의2① — §43③1호와 달리 부동산 평가액 괄호 없음).
  // 장부상 총자산 칸이 1,000억 원 이상으로 입력된 경우에만 안내한다(평가액 반영 총자산으로는 판단하지 않는다).
  // 대학 학교법인은 상증법 §50③ 회계감사에서 빠지지만(영 §43④ 본문 · §12 2호), 영 §41조의2⑥(→ §38⑳) 해당 법인은 빠지지 않아(영 §43④ 단서) 지정 대상도 될 수 있다.
  if (prevBook !== null && prevBook >= RULES.nonprofit.periodicAssets && (!univAuditRequired || over5pctStock) && !isExemptSectorFromTaxLawAudit) {
    notes.push(
      "공익법인 주기적 감사인 지정(상증법 §50④ · 영 §43조의2): 직전 과세연도 종료일 재무상태표상(장부) 총자산 1,000억 원 이상 공익법인은 연속 4년 자유감사 후 2년 지정감사 대상이 될 수 있습니다."
    );
  }

  // ── 의무·속성·독립 안내 ─────────────────────────────────
  const isSchool = entityType === "school_univ" || entityType === "school_k12";
  const prevNeed = missingFields.filter((f) => !currMissing.includes(f));
  const auditStatus =
    auditRequired === true
      ? IS.CONFIRMED
      : auditRequired === null
        ? IS.UNDETERMINED
        : isExemptSectorFromTaxLawAudit
          ? IS.EXCLUDED
          : auditApproaching
            ? IS.APPROACHING
            : IS.NOT_APPLICABLE;
  const taxStatus =
    taxCheckRequired === true
      ? IS.CONFIRMED
      : taxCheckRequired === null
        ? IS.UNDETERMINED
        : taxCheckWaived && taxCheckSizeMet !== false
          ? IS.EXCLUDED
          : IS.NOT_APPLICABLE;
  const disclosureStatus = disclosureExempt ? IS.EXCLUDED : disclosureUnknown ? IS.UNDETERMINED : IS.CONFIRMED;
  const formatValue = disclosureFormat === "표준서식" ? "standard" : disclosureFormat === "간편서식" ? "simple" : null;
  const items = [
    duty(
      "main",
      "ext_audit",
      "외부감사",
      univAuditRequired ? "외부회계감사(사립학교법 — 대학교육기관 학교법인)" : "외부회계감사(상증세법 공익법인)",
      auditStatus,
      auditStatus === IS.CONFIRMED
        ? univAuditRequired
          ? "규모와 무관하게 외부감사인(회계법인·감사반)의 감사보고서를 결산서에 첨부해야 합니다."
          : over5pctStock && sizeAudit !== true
            ? "상증령 제38조제20항 해당 공익법인은 규모·업종 특례가 배제되어 외부회계감사를 받아야 합니다."
            : `직전 총자산 ${RULES.nonprofit.auditAssets}억 원↑, (수입+출연재산) ${RULES.nonprofit.auditSum}억 원↑, 출연재산 ${RULES.nonprofit.auditContribution}억 원↑ 중 하나에 해당해 감사인(회계법인·감사반)의 외부감사를 받아야 합니다.`
        : auditStatus === IS.UNDETERMINED
          ? stock5Unknown && prevNeed.length === 1
            ? "직전 수치로는 규모 기준 미달(또는 업종 특례 대상)이지만, 상증령 제38조제20항에 해당하면 특례가 배제되어 대상이 됩니다."
            : "직전 사업연도 수치(또는 특례 배제 여부)가 확인돼야 판정할 수 있습니다."
          : auditStatus === IS.EXCLUDED
            ? "종교·초중고 교육사업 공익법인은 상증세법 외부회계감사에서 제외됩니다."
            : auditStatus === IS.APPROACHING
              ? "직전 수치가 외부감사 기준의 85% 이상입니다."
              : "직전 수치 기준 미만입니다.",
      univAuditRequired ? "사립학교법 §31④" : "상증법 §50③ · 영 §43③④",
      { requiredInputs: auditStatus === IS.UNDETERMINED ? prevNeed : [] }
    ),
    duty(
      "main",
      "tax_check",
      "세무확인",
      "외부전문가 세무확인(2명 이상)",
      taxStatus,
      taxStatus === IS.CONFIRMED
        ? `당기 총자산 ${RULES.nonprofit.taxAssets}억 원↑ 또는 (수입+출연재산) ${RULES.nonprofit.taxSum}억 원↑으로 독립된 외부전문가 2명 이상의 세무확인을 받아 보고해야 합니다.`
        : taxStatus === IS.UNDETERMINED
          ? "당기 사업연도 종료일 수치가 입력돼야 판정할 수 있습니다."
          : taxStatus === IS.EXCLUDED
            ? "불특정다수 출연 또는 감사원 회계검사 특례로 제외됩니다."
            : "당기 규모 기준 미만입니다.",
      "상증법 §50①② · 영 §43②",
      { requiredInputs: taxStatus === IS.UNDETERMINED ? currMissing : [] }
    ),
    duty(
      "sub",
      "disclosure",
      "결산공시",
      "홈택스 결산서류 공시",
      disclosureStatus,
      disclosureStatus === IS.CONFIRMED
        ? "사업연도 종료일부터 4개월 이내 국세청 홈택스에 결산서류를 공시해야 합니다."
        : disclosureStatus === IS.EXCLUDED
          ? "종교단체는 결산서류 공시 대상에서 제외됩니다."
          : "종교단체의 공시 대상 여부는 상증령 제38조제20항 해당 여부에 따라 정해집니다.",
      "상증법 §50조의3 · 영 §43조의5①",
      { requiredInputs: disclosureStatus === IS.UNDETERMINED ? [STOCK5_FIELD] : [] }
    ),
    attr(
      "stock5",
      "주식 5% 특례",
      "상증령 제38조제20항 해당 여부(주식 5% 초과 출연·취득·보유 공익법인)",
      over5pctStock ? IS.CONFIRMED : stock5Unknown ? IS.UNDETERMINED : IS.NOT_APPLICABLE,
      over5pctStock
        ? "해당한다고 입력했습니다. 규모 미만·업종(종교·초중고) 외부감사 특례와 공시 제외·간편서식 특례가 배제됩니다."
        : stock5Unknown
          ? "모름으로 입력했습니다. 해당하면 규모·업종 특례가 배제되므로, 특례에 기대는 항목은 확정하지 않았습니다."
          : "해당하지 않는다고 입력했습니다.",
      "상증령 §41조의2⑥ · §38⑳",
      {
        statusLabel: over5pctStock ? "해당" : stock5Unknown ? "미확인" : "미해당",
        badgeSuffix: missingFields.includes(STOCK5_FIELD) ? "주식 5% 특례 확인 필요" : "",
      }
    ),
  ];
  if (disclosureStatus === IS.CONFIRMED) {
    items.push(
      attr(
        "disclosure_format",
        "서식",
        "결산서류 공시 서식(표준·간편)",
        formatValue ? IS.CONFIRMED : IS.UNDETERMINED,
        formatValue === "standard"
          ? "표준서식으로 공시합니다."
          : formatValue === "simple"
            ? `당기 총자산 ${RULES.nonprofit.taxAssets}억 원 미만이고 (수입+출연재산) ${RULES.nonprofit.taxSum}억 원 미만이어서 간편서식으로 공시할 수 있습니다.`
            : formatPendingCurr
              ? "당기 총자산·(수입+출연재산)을 입력해야 표준·간편서식이 정해집니다."
              : "상증령 제38조제20항 해당 여부를 확인해야 정해집니다(해당하면 표준서식).",
        "상증령 §43조의5②④",
        {
          value: formatValue,
          statusLabel: formatValue === "standard" ? "표준서식" : formatValue === "simple" ? "간편서식" : "미정",
          requiredInputs: formatValue ? [] : formatPendingCurr ? currMissing : [STOCK5_FIELD],
          badgeSuffix: formatValue ? "" : "서식 입력 필요",
        }
      )
    );
  }
  if (isSchool) {
    items.push(
      duty(
        "base",
        "school_report",
        "학교법인 감사보고서",
        "학교법인 감사 전원 서명·날인 감사보고서 첨부",
        IS.CONFIRMED,
        entityType === "school_univ"
          ? "결산서를 제출할 때 학교법인 감사 전원이 서명·날인한 감사보고서를 첨부해야 하며, 대학교육기관 학교법인은 여기에 외부감사인의 감사보고서도 첨부합니다."
          : "결산서를 관할청에 제출할 때 학교법인 감사 전원이 서명·날인한 감사보고서를 첨부해야 합니다(외부감사인의 감사와는 다릅니다).",
        "사립학교법 §31④"
      )
    );
  }
  if (entityType === "welfare") {
    items.push(
      duty(
        "base",
        "welfare_report",
        "법인회계 결산보고",
        "사회복지법인 법인회계 결산보고서(감사보고서 첨부) 제출",
        IS.CONFIRMED,
        "법인회계 결산보고서에 감사보고서를 첨부해 다음 연도 3월 31일까지 시장·군수·구청장에게 제출해야 합니다. 상증세법상 외부회계감사(감사인의 감사) 의무와는 별개이며, 시설회계에는 별도 기준이 있습니다.",
        "사회복지법인 및 사회복지시설 재무·회계 규칙 §19·§20"
      )
    );
  }
  const limits = [];
  if (stock5Unknown) {
    limits.push(
      "주식 5% 특례: 상증령 제38조제20항 해당 여부를 '모름'으로 입력했습니다. 해당하면 규모 미만·업종 외부감사 특례와 공시 제외·간편서식 특례가 배제되므로(상증령 §43③④·§43조의5①②), 이 특례에 기대는 항목은 확정하지 않았습니다. 규모 기준으로 따로 확정되는 의무는 그대로 확정입니다."
    );
  }

  const deadlines = [];
  if (isSchool) {
    deadlines.push(
      W("사립학교법인 결산 보고·홈페이지 공시: 회계연도 종료 후 3개월 이내(사립학교법 시행령 §14①⑤, 2월 결산 기준 5월 31일)", "school_report")
    );
  }
  if (entityType === "welfare") {
    deadlines.push(
      W("사회복지법인 지자체 결산보고서 제출: 다음 연도 3월 31일까지(사회복지법인 및 사회복지시설 재무·회계 규칙 §19①)", "welfare_report")
    );
  }
  if (!univAuditRequired) {
    deadlines.push(
      W("공익법인 외부감사보고서 제출: 사업연도 종료일부터 4개월 이내 관할 세무서장에게 제출(12월 결산 기준 4월 30일, 상증령 §43⑦)", "ext_audit")
    );
  } else if (over5pctStock) {
    deadlines.push(
      W("공익법인 외부감사보고서 제출(상증령 제38조제20항 해당): 사업연도 종료일부터 4개월 이내 관할 세무서장에게 제출(12월 결산 기준 4월 30일, 상증령 §43⑦)", "ext_audit")
    );
  } else if (stock5Unknown) {
    notes.push(
      "「상증세법 외부회계감사(상증령 제38조제20항 해당 시)」 대상이 되는 경우: 사업연도 종료일부터 4개월 이내 관할 세무서장에게 외부감사보고서 제출(12월 결산 기준 4월 30일, 상증령 §43⑦)"
    );
  }
  deadlines.push(
    W("외부전문가 세무확인 보고: 사업연도 종료일부터 4개월 이내 관할 세무서장에게 보고(12월 결산 기준 4월 30일, 상증령 §43⑥)", "tax_check"),
    W("홈택스 결산서류 공시: 사업연도 종료일부터 4개월 이내(12월 결산 기준 4월 30일, 상증법 §50조의3①)", "disclosure")
  );
  if (disclosureExempt) {
    deadlines.push("종교단체는 홈택스 결산서류 공시 대상이 아닙니다(상증령 §43조의5①).");
  }

  // 장부 작성·비치 의무 미이행 가산세(상증법 §78⑤2호)는 세무확인 제외 대상(상증령 §43② 각 호)이면 적용하지 않는다(영 §80⑨1호).
  // 다만 상증령 §41조의2⑥(§38⑳) 해당 법인은 제외하지 않는다. 장부 작성·비치 의무(법 §51) 자체는 남는다.
  // true=적용, false=적용 제외 확정, null=세무확인 대상 여부 또는 §38⑳ 해당 여부를 몰라 미확정.
  const bookPenaltyTri =
    over5pctStock || taxCheckRequired === true ? true : stock5Unknown || taxCheckRequired === null ? null : false;
  // 전용계좌 개설·사용 의무(상증법 §50조의2①): 종교단체(영 §12 1호)는 제외, 영 §41조의2⑥ 해당 법인만 다시 대상(영 §43조의4①).
  // 결산서류 공시 제외(영 §43조의5①)와 문언이 같으므로 같은 조건을 쓴다.
  const dedicatedAccountExempt = disclosureExempt;
  const dedicatedAccountUnknown = disclosureUnknown;

  const sanctions = [
    ...(univAuditRequired
      ? [
          W("사립학교법상 외부회계감사 미이행·감사보고서 미첨부: 관할청(교육부) 시정요구·행정제재 및 500만 원 이하 과태료(사립학교법 §31④·§74②5호)", "ext_audit"),
          ...(over5pctStock
            ? [W("상증세법 외부감사 미이행(상증령 제38조제20항 해당): (수입금액 + 출연재산가액) × 0.07% 가산세(상증법 §78⑤)", "ext_audit")]
            : []),
        ]
      : [W("외부감사 미이행: (수입금액 + 출연재산가액) × 0.07% 가산세(상증법 §78⑤)", "ext_audit")]),
    W("외부전문가 세무확인 미이행·미보고: (수입금액 + 출연재산가액) × 0.07% 가산세(최소 100만 원, 상증법 §78⑤)", "tax_check"),
    bookPenaltyTri === true
      ? "장부 작성·비치 의무 미이행: (수입금액 + 출연재산가액) × 0.07% 가산세(상증법 §78⑤)"
      : bookPenaltyTri === false
        ? "장부 작성·비치 의무(상증법 §51)는 있으나, 세무확인 제외 대상이어서 그 가산세(0.07%)는 적용되지 않습니다(상증법 §78⑤ 단서 · 영 §80⑨1호)."
        : "장부 작성·비치 의무 미이행: (수입금액 + 출연재산가액) × 0.07% 가산세(상증법 §78⑤). 세무확인 제외 대상(상증령 §43② 각 호)이면서 상증령 제38조제20항 해당 법인이 아니면 적용되지 않습니다(영 §80⑨1호).",
    W("홈택스 결산서류 공시 시정요구(1개월) 불응: 해당 연도 말 자산총액 × 0.5% 가산세(상증법 §78⑪)", "disclosure"),
    dedicatedAccountExempt
      ? "출연재산 3년 미사용 증여세, 운용소득 80%·매각대금 연차별 미달 10% 가산세(상증법 §48·§78⑨). 종교단체는 전용계좌 개설·사용 의무 대상이 아닙니다(상증법 §50조의2① · 영 §43조의4①)."
      : dedicatedAccountUnknown
        ? "출연재산 3년 미사용 증여세, 운용소득 80%·매각대금 연차별 미달 10% 가산세, 전용계좌 미사용 0.5% 가산세(상증법 §48·§78⑨⑩). 종교단체의 전용계좌 의무는 상증령 제38조제20항에 해당하는 경우에만 적용됩니다(영 §43조의4①)."
        : "출연재산 3년 미사용 증여세, 운용소득 80%·매각대금 연차별 미달 10% 가산세, 전용계좌 미사용 0.5% 가산세(상증법 §48·§78⑨⑩)",
  ];
  if (univAuditRequired && stock5Unknown) {
    notes.push(
      "「상증세법 외부회계감사(상증령 제38조제20항 해당 시)」 대상이 되는 경우: 외부감사 미이행 시 (수입금액 + 출연재산가액) × 0.07% 가산세(상증법 §78⑤)"
    );
  }

  const checklist = [
    ...(displayMissingFields.length > 0
      ? [
          displayMissingFields.includes(STOCK5_FIELD)
            ? `미입력 칸(${displayMissingFields.join(" · ")})을 확인해 다시 판정하세요. 주식 특례는 해당 여부를 선택하세요.`
            : `미입력 칸(${displayMissingFields.join(" · ")})을 결산서 기준으로 입력한 뒤 다시 판정하세요(해당 금액이 없으면 0, 보유 부동산이 없으면 평가액 반영 총자산은 장부상 총자산과 같은 금액).`,
        ]
      : []),
    ...((!sectorExemptUnknown && !isExemptSectorFromTaxLawAudit) || taxCheckRequired === null || formatNeedsAmounts
      ? ["보유 부동산의 기준시가·공시지가를 확인해 장부가액보다 크다면 상증법 평가액으로 총자산 문턱을 재산정하세요."]
      : []),
    auditRequired === true
      ? W("회계법인 또는 공인회계사 감사반을 선임해 결산 기한(공익법인 4개월·사학 3개월) 내 외부감사보고서를 발급받으세요.", "ext_audit")
      : isExemptSectorFromTaxLawAudit
        ? "업종별 외부회계감사 제외 요건을 뒷받침할 자료를 보관하고, 주식 특례 해당 여부가 달라지는지 확인하세요."
        : sectorExemptUnknown
          ? "주식 특례 해당 여부에 따라 외부회계감사 제외 여부를 확인하세요."
          : "당기 출연재산 급증이나 공시가격 상승으로 차기 외부감사 기준(100억/50억/20억)을 넘지 않는지 사전 점검하세요.",
    taxCheckRequired === true
      ? W("이해관계가 없는 독립 외부전문가 2명 이상(상증령 §43①)을 선임해 4개월 내 관할 세무서에 세무확인 결과를 보고하세요.", "tax_check")
      : "불특정다수 출연(1인 5% 미만) 또는 감사원 검사 예외 해당 시 증빙 자료를 보관하세요.",
    disclosureExempt
      ? "출연재산 운용소득 80% 사용 요건을 점검하세요(종교단체는 홈택스 결산서류 공시와 전용계좌 개설·사용 의무 대상 제외)."
      : disclosureUnknown
        ? "상증령 제38조제20항 해당 여부를 확인해 홈택스 결산서류 공시와 전용계좌 사용 의무 대상인지 확정하고, 출연재산 운용소득 80% 사용 요건을 점검하세요."
        : W("홈택스 결산서류 공시(종료 후 4개월 내)와 출연재산 운용소득 80% 사용·전용계좌 사용 요건을 함께 점검하세요.", "disclosure"),
  ];

  return finalize(
    {
    trackId: "nonprofit",
    trackTitle: TRACK_MAP.nonprofit.title,
    verdict,
    verdictLabel: VERDICT_META[verdict].label,
    headline,
    summary,
    errors: [],
    missingFields,
    displayMissingFields,
    criteria,
    statutes: [
      "상속세 및 증여세법 제50조·제50조의2·제50조의3·제78조 (시행 2026-01-02 · 2027-01-01 시행 개정법(법률 제22150호)에서도 같은 내용) · 시행령 제12조·제38조·제41조의2·제43조·제43조의2·제43조의4·제43조의5·제80조 (시행 2026-10-01)",
      "사회복지사업법 제23조 (시행 2025-10-02) · 사회복지법인 및 사회복지시설 재무·회계 규칙 제19조·제20조",
      "사립학교법 제31조·제31조의2 (시행 2026-10-02) · 시행령 제14조 (시행 2026-10-02)",
    ],
    contactUrl: buildContactUrl("nonprofit"),
    asOfDate: AS_OF_DATE,
    },
    { items, deadlines, sanctions, checklist, notes, limits }
  );
}

/*
 * 지분 50% 미만 출자기관(법 §2③ 각 호 미해당) — 제19조(결산)·제17조(계약)가 적용되지 않는다.
 * 이 법 시행 전 설립·최초 지정 출자기관은 각 호에 해당해도 같다(법률 제12507호 부칙 §4①).
 * 외부감사법상 외부감사 대상 여부는 이 분야에서 판정하지 않고 외부감사 분야로 안내한다.
 */
function localEntityMinorityInvested(estimatedFee) {
  const criteria = [
    {
      name: "지자체 지분 (제19조 적용 여부)",
      input: "50% 미만 · 법 §2③ 각 호 미해당 (선택값)",
      threshold: "50% 이상, 또는 50% 미만이면서 법 §2③ 각 호 해당",
      status: "excluded",
      statusLabel: "제19조 미적용",
      cite: "지방출자출연법 §2③",
    },
  ];
  const items = [
    duty(
      "main",
      "attach",
      "감사보고서 첨부",
      "결산서 회계감사보고서 첨부",
      IS.EXCLUDED,
      "지분 50% 미만 출자기관(법 §2③ 각 호 미해당)에는 제19조가 적용되지 않습니다. 외부감사법에 따른 외부감사 대상 여부는 따로 확인하세요.",
      "지방출자출연법 §2③ · §19"
    ),
    duty(
      "base",
      "settle",
      "결산서 제출",
      "결산 완료·지자체장 결산서 제출",
      IS.EXCLUDED,
      "제19조(회계연도 종료 후 2개월 이내 결산 완료·지자체장 결산서 제출)가 적용되지 않습니다.",
      "지방출자출연법 §2③ · §19"
    ),
  ];
  if (estimatedFee !== null) {
    items.push(
      info(
        "contract",
        "계약 방식",
        "감사 용역 계약 방식",
        IS.EXCLUDED,
        "지분 50% 미만 출자기관(법 §2③ 각 호 미해당)에는 법 제17조(계약)가 적용되지 않아 지방계약법 시행령 준용 대상이 아닙니다. 기관 자체 계약규정에 따라 감사인을 선정하세요.",
        "지방출자출연법 §2③ · §17",
        { statusLabel: "자체 계약규정" }
      )
    );
  }
  return finalize(
    {
      trackId: "local_entity",
      trackTitle: TRACK_MAP.local_entity.title,
      verdict: VERDICT.NOT_REQUIRED,
      verdictLabel: VERDICT_META[VERDICT.NOT_REQUIRED].label,
      headline: "지분 50% 미만 출자기관에는 지방출자출연법 제19조(결산서 제출·회계감사보고서 첨부)가 적용되지 않습니다.",
      summary:
        "지방자치단체 지분이 100분의 50 미만이고 법 제2조제3항 각 호(최대지분으로 기관 지배 가능 · 기관장 또는 이사회 구성원 과반수 임명 관여 · 예산 또는 사업계획 승인)에 해당하지 않는 출자기관에는 제19조가 적용되지 않습니다(지방출자출연법 §2③). 이 법 시행(2014-09-25) 전에 설립되어 최초로 지정된 출자기관은 각 호에 해당해도 같습니다(법률 제12507호 부칙 §4①). 다만 출자기관은 상법상 주식회사이므로 외부감사법 시행령 제5조제1항 기준에 해당하면 외부감사법에 따른 외부감사 대상입니다(외감법 §4①3호) — 「비상장 외감」 탭에서 확인하세요.",
      errors: [],
      missingFields: [],
      criteria,
      statutes: [
        "지방자치단체 출자·출연 기관의 운영에 관한 법률 제2조(적용 대상)·제17조(계약)·제19조(결산)·제28조(경영실적 평가) (시행 2026-10-20)",
        "지방자치단체 출자·출연 기관의 운영에 관한 법률(법률 제12507호) 부칙 제4조",
        "주식회사 등의 외부감사에 관한 법률 제4조 (시행 2025-04-01)",
      ],
      contactUrl: buildContactUrl("local_entity"),
      asOfDate: AS_OF_DATE,
    },
    {
      items,
      notes: [
        "경영실적 평가 자료: 지자체 지분이 25% 이상인 기관은 경영실적 평가 대상이어서, 회계연도 종료 후 3개월 이내에 전년도 결산서 등 평가 자료를 지자체장에게 제출합니다(법 §28①2호·③).",
      ],
      limits: [
        "외부감사법상 외부감사: 이 분야는 지방출자출연법 제19조만 판정합니다. 출자기관(상법상 주식회사)의 외부감사법상 외부감사 대상 여부·감사인 선임 기한은 「비상장 외감」 탭에서 자산·부채·매출·종업원 수로 확인하세요.",
      ],
      checklist: [
        "출자지분율과 법 제2조제3항 각 호(최대지분·임원 임명 관여·예산 또는 사업계획 승인) 해당 여부, 최초 지정 시기를 정관·조례·지정 고시로 확인하세요.",
        "「비상장 외감」 탭에서 외부감사법상 외부감사 대상 여부를 확인하세요.",
      ],
    }
  );
}

/**
 * 4. 지방 출자·출연기관 결산감사 (지방출자출연법 §19 · 시행령 §14조의2 · 지방계약령 §30①2호)
 */
export function evaluateLocalEntity(input = {}) {
  const orgType = input.orgType ?? "contributed";
  if (orgType !== "contributed" && orgType !== "invested") {
    return invalidResult("local_entity", ["기관 유형은 출연기관 또는 출자기관만 선택할 수 있습니다."]);
  }

  const pFee = parseNonNegativeNumber(input.estimatedFee, {
    label: "감사보수 추정가격(만 원)",
  });
  if (!pFee.ok) return invalidResult("local_entity", [pFee.error]);
  const estimatedFee = pFee.value;

  const criteria = [];
  let verdict = VERDICT.NOT_REQUIRED;
  let headline = "";
  let summary = "";
  let evalHigher = false;
  const missingFields = [];
  // 출자기관(상법상 주식회사) 감사인 자격: true=회계법인만, false=감사반도 가능, null=자산총액 미입력으로 미확정
  let firmOnlyInvested = false;
  let investedAuditorNote = "";
  let investedLargeText = "";
  let contractMethodLabel = "";

  if (orgType === "contributed") {
    const pBook = parseNonNegativeNumber(input.assetsBook, { label: "장부 총자산가액(억 원)" });
    const pEval = parseNonNegativeNumber(input.assetsEval, {
      label: "부동산 상증법 평가액 반영 총자산(억 원)",
    });
    const pRev = parseNonNegativeNumber(input.annualRevenue, { label: "연간 수익금액(억 원)" });
    const errors = [pBook, pEval, pRev].filter((x) => !x.ok).map((x) => x.error);
    if (errors.length) return invalidResult("local_entity", errors);

    if (pBook.value === null && pEval.value === null && pRev.value === null) {
      return invalidResult("local_entity", [
        "출연기관의 직전 회계연도 총자산 또는 연간 수익금액을 입력해 주세요.",
      ]);
    }

    // 빈칸은 0으로 보지 않는다(범위로 판정).
    // 총자산가액은 부동산을 장부가액과 상증세법 평가액 중 큰 금액으로 반영한 금액이다(시행령 §14조의2 2호가목).
    //  - 장부·평가액 반영 총자산이 모두 있으면 둘 중 큰 금액으로 확정.
    //  - 평가액 반영 총자산 칸이 비어 있으면 "장부 이상, 얼마인지는 모름"(0으로 대체하지 않는다).
    //  - 장부 총자산 칸이 비어 있으면 평가액 반영 총자산은 하한으로만 쓴다.
    const book = pBook.value;
    const evalVal = pEval.value;
    const rev = pRev.value;
    const assetsRange =
      book !== null && evalVal !== null
        ? rangeOf(Math.max(book, evalVal))
        : rangeOf(null, Math.max(book ?? 0, evalVal ?? 0));
    const effAssets = assetsRange.known ? assetsRange.lo : null;
    // 평가액이 장부보다 크다는 말은 두 금액을 모두 입력해 비교한 경우에만 한다.
    evalHigher = book !== null && evalVal !== null && evalVal > book;
    const evalOnly = book === null && evalVal !== null;

    const hitAsset = triGte(assetsRange, RULES.localEntity.contributedAssets);
    const hitRev = triGte(rangeOf(rev), RULES.localEntity.contributedRevenue);
    const hit = triOr(hitAsset, hitRev);
    if (hit === null) {
      if (hitAsset === null) {
        if (book === null) missingFields.push("직전 회계연도 말 장부상 총자산가액");
        if (evalVal === null) missingFields.push("부동산 상증법 평가액 반영 총자산");
      }
      if (hitRev === null) missingFields.push("직전 회계연도 결산서상 수익금액");
    }

    criteria.push(
      {
        name: "출연기관 직전 말 총자산가액 (부동산 평가액 비교)",
        input:
          effAssets !== null
            ? fmtEok(effAssets) + (evalHigher ? " (평가액 적용)" : "")
            : evalOnly
              ? `장부 총자산 미입력 (평가액 반영 총자산 ${fmtEok(evalVal)} 이상)`
              : book !== null
                ? `장부 ${fmtEok(book)} 이상 (평가액 반영 총자산 미입력)`
                : "미입력",
        threshold: "100억 원 이상",
        ...triRow(hitAsset, effAssets, 100),
        cite: "지방출자출연령 §14조의2 2호가목",
      },
      {
        name: "출연기관 직전 연도 수익금액 (사업수익·영업수익)",
        input: fmtEok(rev),
        threshold: "10억 원 이상",
        ...triRow(hitRev, rev, 10),
        cite: "지방출자출연령 §14조의2 2호나목",
      }
    );

    if (hit === true) {
      verdict = VERDICT.REQUIRED;
      headline = "지방 출연기관 결산 회계감사보고서 첨부 의무 대상입니다.";
      summary =
        "직전 말 총자산 100억 원 이상 또는 직전 연도 수익금액 10억 원 이상에 해당해, 지자체장에게 결산서를 제출할 때 회계감사보고서를 첨부해야 합니다(회계연도 종료 후 2개월 이내 결산 완료, 완료 후 지체 없이 제출 — 지방출자출연법 §19 · 시행령 §14조의2)." +
        (evalHigher && hitAsset === true
          ? " 보유 부동산의 상증세법 평가액이 장부가액보다 커 평가액 기준으로 산정했습니다."
          : evalOnly && hitAsset === true
            ? " 장부상 총자산가액이 입력되지 않아, 입력한 평가액 반영 총자산만으로 100억 원 이상을 확인했습니다."
            : "");
    } else if (hit === null) {
      verdict = VERDICT.INSUFFICIENT;
      headline = INSUFFICIENT_HEADLINE;
      summary = insufficientSummary(
        missingFields,
        "출연기관은 직전 말 총자산 100억 원 이상 또는 직전 연도 수익금액 10억 원 이상 중 하나만 해당해도 대상이므로, 두 기준이 모두 확인돼야 '기준 미만'을 확정할 수 있습니다(시행령 §14조의2 2호)." +
          (hitAsset === null && evalVal === null
            ? " 보유 부동산이 없으면 '부동산 상증법 평가액 반영 총자산' 칸에 장부상 총자산가액과 같은 금액을 입력하세요(부동산은 장부가액과 평가액 중 큰 금액으로 판정)."
            : "")
      );
    } else if (isApproaching(effAssets, 100) || isApproaching(rev, 10)) {
      verdict = VERDICT.APPROACHING;
      headline = "출연기관 회계감사 문턱(85~99%)에 근접했습니다.";
      summary =
        "총자산 100억 원(부동산 상증법 평가액 포함) 또는 연간 수익 10억 원 직전 구간입니다. 지자체 출연금·대행사업수익·부동산 공시지가 변동에 따라 차기 의무 대상이 될 수 있습니다.";
    } else {
      verdict = VERDICT.NOT_REQUIRED;
      headline = "출연기관 회계감사보고서 첨부 의무 기준 미만입니다.";
      summary =
        "직전 총자산 100억 원 미만 및 연간 수익 10억 원 미만으로 법정 회계감사보고서 첨부 의무는 없으나, 회계연도 종료 후 2개월 이내 결산 완료 및 지자체장 결산서 제출 의무는 동일합니다(법 §19).";
    }
  } else {
    // 출자기관: 외감법 시행령 §5① 준용
    const specialStatus = input.specialStatus ?? "general";
    if (!["general", "large_group_or_report", "financial"].includes(specialStatus)) {
      return invalidResult("local_entity", ["출자기관 지위 선택값이 올바르지 않습니다."]);
    }
    const equityStatus = input.equityStatus ?? "majority";
    if (equityStatus !== "majority" && equityStatus !== "minority") {
      return invalidResult("local_entity", ["출자기관 지자체 지분 선택값이 올바르지 않습니다."]);
    }
    const pAssets = parseNonNegativeNumber(input.assets, { label: "자산총액(억 원)" });
    const pLiab = parseNonNegativeNumber(input.liabilities, { label: "부채총액(억 원)" });
    const pRev = parseNonNegativeNumber(input.revenue, { label: "매출액(억 원)" });
    const pEmp = parseNonNegativeNumber(input.employees, {
      allowFloat: false,
      label: "종업원 수(명)",
    });
    const errors = [pAssets, pLiab, pRev, pEmp].filter((x) => !x.ok).map((x) => x.error);
    if (errors.length) return invalidResult("local_entity", errors);

    // 지분 50% 미만 출자기관(법 §2③ 각 호 미해당)에는 제19조(결산)·제17조(계약)가 적용되지 않는다.
    // 이 법 시행 전 설립·최초 지정 출자기관은 각 호에 해당해도 같다(법률 제12507호 부칙 §4①).
    if (equityStatus === "minority") return localEntityMinorityInvested(estimatedFee);

    if (
      pAssets.value === null &&
      pLiab.value === null &&
      pRev.value === null &&
      pEmp.value === null
    ) {
      return invalidResult("local_entity", [
        "출자기관의 자산·부채·매출·종업원 수 중 1개 이상을 입력해 주세요.",
      ]);
    }

    const a = pAssets.value;
    const d = pLiab.value;
    const s = pRev.value;
    const e = pEmp.value;

    const rows = [
      {
        name: "출자기관 자산총액 500억 원 이상 (단독)",
        input: fmtEok(a),
        threshold: "500억 원 이상",
        status: a === null ? "missing" : a >= 500 ? "met" : isApproaching(a, 500) ? "approaching" : "unmet",
        statusLabel: a === null ? "미입력" : a >= 500 ? "충족" : isApproaching(a, 500) ? "임박" : "미충족",
        cite: "지방출자출연령 §14조의2 1호 · 외감령 §5①1호",
        single: true,
      },
      {
        name: "출자기관 매출액 500억 원 이상 (단독)",
        input: fmtEok(s),
        threshold: "500억 원 이상",
        status: s === null ? "missing" : s >= 500 ? "met" : isApproaching(s, 500) ? "approaching" : "unmet",
        statusLabel: s === null ? "미입력" : s >= 500 ? "충족" : isApproaching(s, 500) ? "임박" : "미충족",
        cite: "지방출자출연령 §14조의2 1호 · 외감령 §5①2호",
        single: true,
      },
      {
        name: "출자기관 자산총액 120억 원 이상",
        input: fmtEok(a),
        threshold: "120억 원 이상",
        status: a === null ? "missing" : a >= 120 ? "met" : isApproaching(a, 120) ? "approaching" : "unmet",
        statusLabel: a === null ? "미입력" : a >= 120 ? "충족" : isApproaching(a, 120) ? "임박" : "미충족",
        cite: "외감령 §5①3호가목",
      },
      {
        name: "출자기관 부채총액 70억 원 이상",
        input: fmtEok(d),
        threshold: "70억 원 이상",
        status: d === null ? "missing" : d >= 70 ? "met" : isApproaching(d, 70) ? "approaching" : "unmet",
        statusLabel: d === null ? "미입력" : d >= 70 ? "충족" : isApproaching(d, 70) ? "임박" : "미충족",
        cite: "외감령 §5①3호나목",
      },
      {
        name: "출자기관 매출액 100억 원 이상",
        input: fmtEok(s),
        threshold: "100억 원 이상",
        status: s === null ? "missing" : s >= 100 ? "met" : isApproaching(s, 100) ? "approaching" : "unmet",
        statusLabel: s === null ? "미입력" : s >= 100 ? "충족" : isApproaching(s, 100) ? "임박" : "미충족",
        cite: "외감령 §5①3호다목",
      },
      {
        name: "출자기관 종업원 수 100명 이상",
        input: fmtCount(e, "명"),
        threshold: "100명 이상",
        status: e === null ? "missing" : e >= 100 ? "met" : isApproaching(e, 100) ? "approaching" : "unmet",
        statusLabel: e === null ? "미입력" : e >= 100 ? "충족" : isApproaching(e, 100) ? "임박" : "미충족",
        cite: "외감령 §5①3호라목",
      },
    ];
    criteria.push({
      name: "지자체 지분 (제19조 적용 여부)",
      input: "50% 이상 또는 법 §2③ 각 호 해당 (선택값)",
      threshold: "50% 이상, 또는 50% 미만이면서 법 §2③ 각 호 해당",
      status: "met",
      statusLabel: "제19조 적용",
      cite: "지방출자출연법 §2③",
    });
    for (const r of rows) {
      criteria.push({
        name: r.name,
        input: r.input,
        threshold: r.threshold,
        status: r.status,
        statusLabel: r.statusLabel,
        cite: r.cite,
      });
    }

    const singleMet = rows.filter((r) => r.single && r.status === "met");
    const singleNear = rows.filter((r) => r.single && r.status === "approaching");
    const multiRows = rows.filter((r) => !r.single);
    const multiMet = multiRows.filter((r) => r.status === "met");
    const multiNear = multiRows.filter((r) => r.status === "approaching");
    const multiMissing = multiRows.filter((r) => r.status === "missing");

    // 외감령 §5① 준용: 단독 기준(자산·매출 500억)은 해당 칸이 비면 확정 불가,
    // 복수 기준은 (충족 + 미입력)이 2개에 닿으면 확정 불가.
    const investedRequired = singleMet.length > 0 || multiMet.length >= 2;
    const singleUnknown = a === null || s === null;
    const multiUndetermined = multiMet.length < 2 && multiMet.length + multiMissing.length >= 2;
    if (!investedRequired && (singleUnknown || multiUndetermined)) {
      if (a === null) missingFields.push("자산총액");
      if (s === null) missingFields.push("매출액");
      if (multiUndetermined) {
        if (d === null) missingFields.push("부채총액");
        if (e === null) missingFields.push("종업원 수");
      }
    }
    // 출자기관(주식회사) 감사인 자격 — 외감법 §9①: 대형비상장주식회사(외감령 §4: 직전 자산 5천억 원 이상,
    // 공시대상기업집단 소속·사업보고서 제출대상법인은 1천억 원 이상)와 금융회사는 회계법인만.
    // 출자기관은 상법상 주식회사(법적 형태 = 주식회사). '기업집단·사업보고서'이면서 금융회사인 경우는 isFinancial 로 함께 받는다.
    const investedIsFinancial = specialStatus === "financial" || input.isFinancial === true;
    const investedFacts = auditorFacts({
      legalForm: "stock",
      isFinancial: investedIsFinancial,
      isGroup: specialStatus === "large_group_or_report",
      assets: a,
    });
    const investedLargeThreshold = investedFacts.largeThreshold;
    investedLargeText = `${investedLargeThreshold.toLocaleString("ko-KR")}억 원`;
    // '일반'은 기본 선택값이므로, 회계법인 한정이 되는 다른 지위가 있다는 점을 함께 알린다.
    const investedStatusHint =
      specialStatus === "general"
        ? " 공시대상기업집단 소속·사업보고서 제출대상법인이면 자산 1,000억 원 이상부터, 금융회사이면 규모와 무관하게 회계법인만 가능하므로(외감법 §9① · 외감령 §4) 해당하면 위 '출자기관 지위'를 바꿔 다시 확인하세요."
        : "";
    firmOnlyInvested = investedFacts.firmOnlyTri;
    investedAuditorNote =
      investedIsFinancial
        ? "감사인 자격: 금융회사인 출자기관은 회계법인만 감사할 수 있습니다(외감법 §9①3호 — 금융산업의 구조개선에 관한 법률 §2 1호 금융기관·농협은행·수협은행)."
        : firmOnlyInvested === true
          ? `감사인 자격: 직전 자산총액 ${investedLargeText} 이상인 주식회사 출자기관은 외감법상 대형비상장주식회사에 해당해 회계법인만 감사할 수 있습니다(외감법 §9①2호 · 외감령 §4${
              specialStatus === "large_group_or_report" ? " — 공시대상기업집단 소속·사업보고서 제출대상법인은 1,000억 원 기준" : ""
            }).`
          : firmOnlyInvested === null
            ? `감사인 자격: 자산총액이 입력되지 않아 감사인 자격을 확정하지 못했습니다. 직전 자산총액이 ${investedLargeText} 이상이면 외감법상 대형비상장주식회사로서 회계법인만 감사할 수 있고(외감법 §9①2호 · 외감령 §4), 그 미만이어야 지방출자출연법 제19조 후단의 감사인(외감법 제2조제7호: 회계법인·감사반) 모두 수임 자격이 있습니다.${investedStatusHint}`
            : specialStatus === "large_group_or_report"
              ? "감사인 자격: 직전 자산총액이 1,000억 원 미만이므로 대형비상장주식회사(외감령 §4)에 해당하지 않아, 지방출자출연법 제19조 후단의 감사인(외감법 제2조제7호)인 회계법인뿐 아니라 공인회계사 감사반도 법령상 수임 자격이 있습니다(단 개별 공고·RFP의 자체 제한 여부 확인). 금융회사이기도 하면 규모와 무관하게 회계법인만 가능하므로(외감법 §9①3호) 해당하면 '금융회사에도 해당'을 체크해 다시 확인하세요."
              : `감사인 자격: 일반 출자기관으로 선택했고 직전 자산총액이 5,000억 원 미만이므로, 지방출자출연법 제19조 후단의 감사인(외감법 제2조제7호)인 회계법인뿐 아니라 공인회계사 감사반도 법령상 수임 자격이 있습니다(단 개별 공고·RFP의 자체 제한 여부 확인).${investedStatusHint}`;

    if (investedRequired) {
      verdict = VERDICT.REQUIRED;
      headline = "지방 출자기관 결산 회계감사보고서 첨부 의무 대상입니다.";
      summary =
        "출자기관에 준용되는 외부감사법 시행령 제5조제1항 기준을 충족하여, 결산서 제출 시 회계감사보고서를 첨부해야 합니다(지방출자출연법 §19 · 시행령 §14조의2 1호).";
    } else if (singleUnknown || multiUndetermined) {
      verdict = VERDICT.INSUFFICIENT;
      headline = INSUFFICIENT_HEADLINE;
      summary = insufficientSummary(
        missingFields,
        `현재 입력만으로는 외감법 시행령 §5① 복수 기준 4개 중 ${multiMet.length}개 충족(기준 2개 이상)입니다.` +
          (singleUnknown
            ? " 자산총액 또는 매출액이 500억 원 이상이면 다른 항목과 무관하게 대상이 됩니다(외감령 §5①1·2호 준용)."
            : "")
      );
    } else if (
      singleNear.length > 0 ||
      (multiNear.length > 0 && multiMet.length + multiNear.length >= 2)
    ) {
      verdict = VERDICT.APPROACHING;
      headline = "출자기관 회계감사 문턱(85~99%)에 근접했습니다.";
      summary = "외감법 시행령 제5조제1항 기준 직전 구간으로, 결산 확정 수치에 따라 회계감사 의무가 발생할 수 있습니다.";
    } else {
      verdict = VERDICT.NOT_REQUIRED;
      headline = "출자기관 법정 회계감사보고서 첨부 의무 기준 미만입니다.";
      summary =
        "외감법 시행령 제5조제1항 기준 미달이나, 회계연도 종료 후 2개월 이내 결산 완료 및 지자체장 결산서 제출 의무는 동일합니다.";
    }
  }

  if (verdict === VERDICT.INSUFFICIENT) headline = "회계감사보고서 첨부 의무 여부는 추가 입력이 필요합니다.";
  if (verdict !== VERDICT.NOT_REQUIRED && !(orgType === "contributed" && verdict === VERDICT.REQUIRED)) {
    summary += " 회계연도 종료 후 2개월 이내에 결산을 마치고 지체 없이 지자체장에게 결산서를 제출해야 합니다.";
  }

  // 감사 용역 계약 방식(지방계약법 시행령 준용 — 지방출자출연령 §12①)
  //  - 2,000만 원 이하: 1인 견적 수의계약(지방계약령 §25①5호나목 · §30①2호 본문)
  //  - 2,000만 원 초과 1억 원 이하: 회계감사는 '특정 자격을 필요로 하는 용역'(§25①5호마목 ·
  //    지방자치단체 입찰 및 계약집행기준 제5장 제9절 2.가.4)바))이어서 계약상대자 유형과 무관하게 2인 이상 견적 수의계약 가능
  //  - 1인 견적 5,000만 원 단서(§30①2호 단서): 청년창업·여성·장애인기업 등과 계약하는 경우
  //  - 1억 원 초과: 금액 기준 수의계약(§25①5호) 대상이 아님
  const SOLE_QUOTE_NOTE =
    "계약상대자가 청년창업기업·여성기업·장애인기업(취약계층 고용비율을 충족한 사회적기업·사회적협동조합·자활기업·마을기업 포함)이면 5,000만 원 이하까지 1인 견적 수의계약이 가능합니다(지방계약령 §30①2호 단서).";
  const OPTIONAL_NOTE = "수의계약은 '할 수 있는' 것이므로 기관이 경쟁입찰을 택할 수도 있습니다.";
  let contractGuide =
    `감사보수 추정가격 2,000만 원 이하(부가세 별도)는 1인 견적 수의계약이 가능합니다(지방계약법 시행령 §30①2호). 2,000만 원 초과 1억 원 이하는 회계감사가 특정 자격을 필요로 하는 용역이어서 계약상대자 유형과 무관하게 지정정보처리장치(나라장터 등) 2인 이상 견적 수의계약을 할 수 있고(지방계약령 §25①5호마목 · §30①②), 1억 원 초과는 금액 기준 수의계약 대상이 아니어서 경쟁입찰 대상입니다. ${SOLE_QUOTE_NOTE}`;
  if (estimatedFee !== null) {
    let methodLabel = "";
    let status = "met";
    if (estimatedFee <= 2000) {
      methodLabel = "1인 수의 가능";
      contractGuide = `입력 추정가격 ${fmtMan(estimatedFee)}(부가세 별도)은 2,000만 원 이하로 1인 견적 수의계약이 가능합니다(지방계약령 §30①2호).`;
    } else if (estimatedFee <= 10000) {
      methodLabel = "2인 이상 전자견적";
      status = "conditional";
      contractGuide =
        `입력 추정가격 ${fmtMan(estimatedFee)}(부가세 별도)은 2,000만 원 초과 1억 원 이하입니다. 회계감사는 특정 자격을 필요로 하는 용역이어서 계약상대자 유형(소기업·소상공인 여부 등)과 무관하게 지정정보처리장치(나라장터 등) 2인 이상 견적 수의계약을 할 수 있습니다(지방계약령 §25①5호마목 · §30①②, 지방자치단체 입찰 및 계약집행기준 제5장). ` +
        (estimatedFee <= 5000 ? `${SOLE_QUOTE_NOTE} ` : "") +
        OPTIONAL_NOTE;
    } else {
      methodLabel = "경쟁입찰";
      status = "conditional";
      contractGuide = `입력 추정가격 ${fmtMan(estimatedFee)}(부가세 별도)은 1억 원 초과로 금액 기준 수의계약(지방계약령 §25①5호) 대상이 아니어서 경쟁입찰 대상입니다.`;
    }
    contractMethodLabel = methodLabel;
    criteria.push({
      name: "감사 용역 계약 방식 (지방계약법 준용)",
      input: fmtMan(estimatedFee) + " (부가세 별도)",
      threshold: "2,000만 원 이하 1인 견적 · 1억 원 이하 2인 이상 견적 수의",
      status,
      statusLabel: methodLabel,
      cite: "지방출자출연령 §12① · 지방계약령 §25①5호 · §30①",
    });
  }
  // 지방계약법 시행령 준용 예외(C21): 출연기관은 영 §12②, 출자기관은 법 §2③(제17조 미적용)
  const contractScopeNote =
    orgType === "contributed"
      ? "지방계약법 준용 예외: 지자체 지원금이 총 수입액의 2분의 1 미만인 출연기관은 지방계약법 시행령 준용 대상이 아니어서 기관 자체 계약규정을 따릅니다. 다만 지자체가 기관장 또는 이사회 구성원 과반수의 임명에 관여하거나 예산·사업계획을 승인하는 기관은 준용 대상입니다(지방출자출연령 §12②)."
      : "지방계약법 준용 예외: 지분 50% 미만 출자기관(법 §2③ 각 호 해당 기관 제외)에는 법 제17조(계약)가 적용되지 않아 지방계약법 시행령 준용 대상이 아니며 기관 자체 계약규정을 따릅니다(지방출자출연법 §2③).";

  // ── 의무·속성·독립 안내 ─────────────────────────────────
  const attachStatus =
    verdict === VERDICT.REQUIRED
      ? IS.CONFIRMED
      : verdict === VERDICT.INSUFFICIENT
        ? IS.UNDETERMINED
        : verdict === VERDICT.APPROACHING
          ? IS.APPROACHING
          : IS.NOT_APPLICABLE;
  const attachConfirmed = attachStatus === IS.CONFIRMED;
  const items = [
    duty(
      "main",
      "attach",
      "감사보고서 첨부",
      "결산서 회계감사보고서 첨부",
      attachStatus,
      attachConfirmed
        ? "지자체장에게 결산서를 제출할 때 감사인의 회계감사보고서를 첨부해야 합니다."
        : attachStatus === IS.UNDETERMINED
          ? "미입력 칸이 채워져야 대상 여부를 확정할 수 있습니다."
          : attachStatus === IS.APPROACHING
            ? "기준의 85% 이상입니다. 결산 수치에 따라 대상이 될 수 있습니다."
            : "기준 미만으로 회계감사보고서 첨부 대상이 아닙니다.",
      "지방출자출연법 §19 후단 · 영 §14조의2",
      { requiredInputs: attachStatus === IS.UNDETERMINED ? missingFields : [] }
    ),
    duty(
      "base",
      "settle",
      "결산서 제출",
      "결산 완료·지자체장 결산서 제출",
      IS.CONFIRMED,
      "회계감사보고서 첨부 대상 여부와 무관하게 회계연도 종료 후 2개월 이내 결산을 마치고 지체 없이 지자체장에게 결산서를 제출해야 합니다.",
      "지방출자출연법 §19"
    ),
  ];
  if (attachConfirmed) {
    const firm = orgType === "invested" ? firmOnlyInvested : false;
    items.push(
      attr(
        "auditor",
        "감사인 자격",
        "감사인 자격(회계법인 한정 여부)",
        triStatus(firm),
        orgType === "invested"
          ? investedAuditorNote.replace(/^감사인 자격: /, "")
          : "지방출자출연법 제19조 후단의 감사인(외감법 제2조제7호)인 회계법인과 공인회계사 감사반 모두 수임 자격이 있습니다(개별 공고·RFP의 자체 제한 여부는 확인).",
        "지방출자출연법 §19 후단 · 외감법 §9①",
        {
          statusLabel: firm === true ? "회계법인만" : firm === null ? "미확정" : "회계법인·감사반",
          requiredInputs: firm === null ? ["자산총액"] : [],
          badgeSuffix: firm === null ? "감사인 자격 입력 필요" : "",
        }
      )
    );
  }
  if (estimatedFee !== null) {
    items.push(
      info("contract", "계약 방식", "감사 용역 계약 방식(지방계약법 준용)", IS.CONDITIONAL, contractGuide, "지방출자출연령 §12① · 지방계약령 §25①5호 · §30①", {
        statusLabel: contractMethodLabel,
      })
    );
  }
  // 회계감사보고서 첨부 대상이 확정되지 않았으면 감사인 자격 문장을 확정형으로 두지 않는다.
  const auditorNoteRaw =
    orgType === "invested"
      ? investedAuditorNote
      : "감사인 자격: 지방출자출연법 제19조 후단은 외감법 제2조제7호 감사인을 규정하므로 회계법인뿐 아니라 공인회계사 감사반도 법령상 수임 자격이 있습니다(단 개별 공고·RFP의 자체 제한 여부 확인, 외감법상 대형비상장주식회사인 출자기관은 회계법인만 가능 — 외감법 §9①2호).";
  const auditorNote = attachConfirmed
    ? auditorNoteRaw
    : auditorNoteRaw.replace(/^감사인 자격: /, "감사인 자격(회계감사보고서를 첨부하게 되는 경우): ");

  return finalize(
    {
      trackId: "local_entity",
      trackTitle: TRACK_MAP.local_entity.title,
      verdict,
      verdictLabel: VERDICT_META[verdict].label,
      headline,
      summary,
      errors: [],
      missingFields,
      criteria,
      statutes: [
        "지방자치단체 출자·출연 기관의 운영에 관한 법률 제2조(적용 대상)·제17조(계약)·제19조(결산)·제20조(재정 지원)·제26조(검사·보고)·제28조(경영실적 평가) (시행 2026-10-20)",
        "지방자치단체 출자·출연 기관의 운영에 관한 법률 시행령 제12조·제14조의2·제15조·제16조 (시행 2024-02-06)",
        "지방자치단체를 당사자로 하는 계약에 관한 법률 시행령 제25조제1항제5호·제30조 (시행 2026-11-24)",
        ...(orgType === "invested"
          ? ["주식회사 등의 외부감사에 관한 법률 제4조·제10조·제11조 (시행 2025-04-01)"]
          : []),
      ],
      contactUrl: buildContactUrl("local_entity"),
      asOfDate: AS_OF_DATE,
    },
    {
      items,
      deadlines: [
        W("결산 완료: 매 회계연도 종료 후 2개월 이내(12월 결산 기준 다음 해 2월 말). 결산을 마치면 지체 없이 지자체장에게 결산서를 제출(법 §19)", "settle"),
        W("회계감사보고서 첨부: 결산서를 제출할 때 감사인의 회계감사보고서를 함께 제출(법 §19 후단 · 시행령 §14조의2)", "attach"),
        orgType === "invested"
          ? W("감사인 선임 기한(출자기관): 출자기관은 상법상 주식회사로서 같은 기준으로 외부감사법상 외부감사 대상이기도 하므로(외감법 §4①3호 — 당해 설립등기 등 제외 사유가 없을 때), 감사받을 사업연도 개시일부터 45일 이내(감사위원회를 설치해야 하는 회사는 매 사업연도 개시일 이전, 외감법 §10① 괄호 · 직전 사업연도에 회계감사를 받지 않았으면 4개월 이내)에 감사인을 선임해야 합니다(외감법 §10①②). 기간 안에 선임하지 않으면 증권선물위원회가 지정하는 회계법인을 감사인으로 선임하도록 요구받을 수 있습니다(외감법 §11①2호).", "attach")
          : W("실무 감사인 선임 권장 시점(출연기관): 2월 말 결산 마감 역산 시 전년도 11월 ~ 당해 1월 중순", "attach"),
      ],
      sanctions: [
        W("결산서 제출 지연: 지방출자출연법에 직접적인 벌칙·과태료 규정은 없습니다. 다만 지자체장의 업무·회계·재산 검사와 보고 요구(법 §26) 대상이고, 결산서는 경영실적 평가 제출 자료(법 §28③)여서 감사 지적이나 평가상 불이익으로 이어질 수 있습니다.", "settle"),
        W("회계감사보고서 미첨부: 지방출자출연법에 직접적인 벌칙·과태료 규정은 없으나, 지자체장의 검사·보고 요구(법 §26)와 경영실적 평가(법 §28)에서 지적·불이익 사유가 될 수 있습니다.", "attach"),
        "출자·출연·보조금 별도계좌 미사용(시행령 §15) 및 대행사업비 미정산(§16)은 지자체 지도·감독 지적 사유",
      ],
      notes: [
        contractGuide,
        contractScopeNote,
        auditorNote,
        ...(orgType === "contributed"
          ? [
              "출연기관 부동산 평가액 주의: 총자산 100억 원 판정 시 보유 부동산은 장부가액과 상증세법(§60·§61·§66) 평가액 중 큰 금액을 적용합니다(시행령 §14조의2 2호가목).",
            ]
          : []),
      ],
      limits: [
        ...(orgType === "invested"
          ? [
              "지자체 지분: 이 결과는 위에서 고른 대로 지자체 지분이 50% 이상이거나 법 제2조제3항 각 호에 해당하는 출자기관을 전제로 합니다. 지분 50% 미만이고 각 호에 해당하지 않으면(이 법 시행 전에 설립되어 최초 지정된 출자기관은 각 호 해당 여부와 무관 — 법률 제12507호 부칙 §4①) 제19조가 적용되지 않으므로 '지자체 지분'을 바꿔 다시 확인하세요.",
            ]
          : []),
        ...(estimatedFee !== null && estimatedFee > 2000
          ? [
              "계약 방식: 이 진단은 감사보수 추정가격만 입력받으며, 지방계약법 시행령 준용 대상인지와 계약상대자의 기업 유형(1인 견적 5,000만 원 단서 — 지방계약령 §30①2호 단서), 기관 계약규정은 입력받지 않으므로 실제 발주 방식을 확정하지 않습니다. 지방계약법 시행령과 기관 계약규정으로 확인하세요.",
            ]
          : []),
      ],
      checklist: [
        ...(verdict === VERDICT.INSUFFICIENT
          ? [
              `미입력 칸(${missingFields.join(" · ")})을 직전 회계연도 결산서 기준으로 입력한 뒤 다시 판정하세요(해당 금액이 없으면 0${
                orgType === "contributed" ? ", 보유 부동산이 없으면 평가액 반영 총자산은 장부상 총자산가액과 같은 금액" : ""
              }).`,
            ]
          : []),
        "출자금·출연금·보조금의 별도 계좌 사용(시행령 §15), 지자체 대행사업비의 자금집행계획 제출·종료 후 정산(시행령 §16), 이월 승인서·반납 부채 계상을 결산 전 점검하세요.",
        ...(orgType === "contributed"
          ? ["보유 부동산의 공시가격·상증법 평가액을 확인해 출연기관 자산 100억 원 문턱 초과 여부를 재확인하세요."]
          : []),
        W("회계연도 종료 후 2개월 이내(2월 말) 결산을 마치고 지체 없이 지자체장에게 결산서를 제출하세요.", "settle"),
        W(
          estimatedFee !== null && estimatedFee > 10000
            ? "추정가격이 1억 원을 초과하므로 지방계약법상 경쟁입찰(일반·제한·협상) 및 개별 계약규정에 따라 발주 일정을 잡으세요."
            : "추정가격(2,000만 원 이하 1인 견적 · 1억 원 이하 2인 이상 전자견적, 지방계약령 §25①5호 · §30①)과 개별 계약규정을 확인해 수의계약 또는 경쟁입찰 발주 일정을 잡으세요.",
          "attach"
        ),
        orgType === "invested"
          ? W("사업연도 개시일부터 45일 이내(감사위원회를 설치해야 하는 회사는 매 사업연도 개시일 이전, 직전 사업연도에 회계감사를 받지 않았으면 4개월 이내)에 감사인을 선임하고(외감법 §10①②), 결산 완료 기한(2월 말)과 그 직후 지자체장 제출에 맞춰 결산 자료 제공을 조기 착수하세요.", "attach")
          : W("결산 완료 기한(2월 말)과 그 직후 지자체장 제출에 맞춰 감사인 선임과 결산 자료 제공을 조기 착수하세요.", "attach"),
      ],
    }
  );
}

/**
 * 5. 집합건물 관리단 법정 회계감사 (집합건물법 §26조의2·§66 · 시행령 §6조의2~§6조의4)
 */
export function evaluateJiphap(input = {}) {
  const excludedBuilding = input.excludedBuilding ?? "none";
  if (!["none", "mandatory_apt", "rental_housing", "large_store"].includes(excludedBuilding)) {
    return invalidResult("jiphap", ["적용 제외 건물 선택값이 올바르지 않습니다."]);
  }

  const pUnits = parseNonNegativeNumber(input.units, {
    allowFloat: false,
    label: "전유부분 수(호실)",
  });
  const pFee = parseNonNegativeNumber(input.managementFee, {
    label: "직전 연도 관리비·사용료(억 원)",
  });
  const pReserve = parseNonNegativeNumber(input.repairReserve, {
    label: "직전 연도 말 수선적립금(억 원)",
  });
  const errors = [pUnits, pFee, pReserve].filter((x) => !x.ok).map((x) => x.error);
  if (errors.length) return invalidResult("jiphap", errors);

  const unAudited3Years = Boolean(input.unAudited3Years);
  const ownerRequestOneFifth = Boolean(input.ownerRequestOneFifth);
  const waiverResolved = Boolean(input.waiverResolved);
  const hasManagementCommittee = Boolean(input.hasManagementCommittee);

  if (excludedBuilding !== "none") {
    // 적용 제외(법 §26조의2⑦): 의무관리대상 공동주택 · 임대주택 · 대규모점포등관리자가 신고된 대규모·준대규모점포.
    // 임대주택에는 공동주택관리법 제26조(매년 회계감사)가 적용되지 않으므로(민간임대주택법 시행령 §41②) 아파트 분야로 보내지 않는다.
    const EX = {
      mandatory_apt: {
        input: "의무관리대상 공동주택",
        summary:
          "공동주택관리법상 의무관리대상 공동주택은 집합건물법 제26조의2 회계감사 적용 제외 대상입니다(§26조의2⑦). 「공동주택(아파트)」 탭에서 의무를 확인하세요.",
        deadline: "공동주택관리법 제26조(종료 후 9개월 이내 감사·완료 후 1개월 내 K-apt 공개) 일정을 따릅니다.",
        checklist: "상단 탭에서 「공동주택(아파트)」 진단을 바로 실행하세요.",
        statutes: [],
        limits: [
          "의무관리대상이 아닌 공동주택: 집합건물법 제26조의2제7항의 적용 제외는 공동주택관리법상 의무관리대상 공동주택과 임대주택에 한합니다. 의무관리대상이 아닌 분양 공동주택(예: 승강기·중앙/지역난방이 없고 주상복합도 아닌 300세대 미만 단지, 150세대 미만 단지 — 입주자등의 동의로 의무관리대상으로 전환한 단지는 여기에 해당하지 않음)은 제외 대상이 아니므로 '일반 집합건물'을 선택해 다시 판정하세요.",
        ],
      },
      rental_housing: {
        input: "임대주택(민간임대·공공임대)",
        summary:
          "임대주택은 집합건물법 제26조의2 회계감사 적용 제외 대상입니다(§26조의2⑦). 공동주택관리법 제26조의 매년 회계감사도 적용되지 않습니다 — 민간건설임대주택과 사업주체가 건설한 주택 전체를 매입한 민간매입임대주택에는 공동주택관리법 중 열거된 규정만 적용되고 제26조는 그 안에 없습니다(민간임대주택법 §51① · 시행령 §41①②). 민간임대주택은 관리비·사용료에 다툼이 있을 때 임차인 과반수 결의 또는 임차인대표회의의 요구가 있으면 임대사업자가 공인회계사·회계법인의 회계감사를 받아야 하고(같은 법 시행규칙 §22⑦, 비용은 임차인 측 부담 §22⑨), 공공임대주택에는 이 요구 감사 규정도 준용되지 않습니다(공공주택 특별법 §50① · 시행령 §53① · 시행규칙 §37).",
        deadline: "임대주택에는 법정 정기 회계감사 일정이 없습니다. 민간임대주택은 임차인 과반수 결의 또는 임차인대표회의의 요구가 있을 때 회계감사를 받습니다(민간임대주택법 시행규칙 §22⑦).",
        checklist: "민간임대주택이면 관리비·사용료 장부와 증명자료의 작성·보관·열람(민간임대주택법 시행규칙 §22⑥), 임차인 측 회계감사 요구 여부를 확인하세요.",
        statutes: [
          "민간임대주택에 관한 특별법 제51조 (시행 2026-01-02) · 시행령 제41조 (시행 2026-10-27) · 시행규칙 제22조 (시행 2026-10-27)",
          "공공주택 특별법 제50조 (시행 2026-09-08) · 시행령 제53조 (시행 2026-12-03) · 시행규칙 제37조 (시행 2026-11-13)",
        ],
        limits: [
          "임대주택의 범위: 분양 공동주택 단지 안의 일부 세대만 임대주택인 경우는 단지 전체가 임대주택인 경우와 다릅니다. 그 단지가 의무관리대상이면 '의무관리대상 공동주택'을, 아니면 '일반 집합건물'을 선택해 다시 판정하세요.",
        ],
      },
      large_store: {
        input: "대규모점포·준대규모점포(신고 완료)",
        summary:
          "유통산업발전법에 따라 대규모점포등관리자가 신고된 대규모점포·준대규모점포는 집합건물법 제26조의2 적용 제외 대상입니다(§26조의2⑦).",
        deadline: "유통산업발전법상 대규모점포등관리자 회계감사 규정을 별도 확인하세요.",
        checklist: "대규모점포등관리자 신고필증 및 유통산업발전법상 회계감사 의무를 점검하세요.",
        statutes: [],
        limits: [
          "대규모점포 적용 제외 전제: 집합건물법 제26조의2제7항의 적용 제외는 유통산업발전법에 따라 대규모점포등관리자가 신고된 경우에 한합니다. 아직 관리자 신고가 완료되지 않았다면 제외 대상이 아니므로 '일반 집합건물'을 선택해 다시 판정하세요.",
        ],
      },
    }[excludedBuilding];
    const exDeadlines = [EX.deadline];
    const exSanctions = ["주상복합 등에서 아파트와 분리 운영되는 오피스텔·상가 관리단은 별도로 집합건물법이 적용될 수 있습니다."];
    const exNotes = ["주상복합 단지는 공동주택 부분(공동주택관리법)과 상가·오피스텔 관리단(집합건물법)의 분리 관리 여부를 확인하세요."];
    const exChecklist = ["건축물대장 및 관리단·입대의 분리 운영 여부를 확인하세요.", EX.checklist];
    return finalize(
      {
      trackId: "jiphap",
      trackTitle: TRACK_MAP.jiphap.title,
      verdict: VERDICT.NOT_REQUIRED,
      verdictLabel: VERDICT_META[VERDICT.NOT_REQUIRED].label,
      headline: "집합건물법 회계감사 적용 제외 건물입니다.",
      summary: EX.summary,
      errors: [],
      missingFields: [],
      criteria: [
        {
          name: "집합건물법 적용 제외 건물 여부",
          input: EX.input,
          threshold: "타법 적용 건물 제외",
          status: "excluded",
          statusLabel: "제외",
          cite: "집합건물법 §26조의2⑦",
        },
      ],
      statutes: [
        "집합건물의 소유 및 관리에 관한 법률 제26조의2제7항 (시행 2023-09-29)",
        ...EX.statutes,
      ],
      deadlines: exDeadlines,
      sanctions: exSanctions,
      notes: exNotes,
      checklist: exChecklist,
      contactUrl: buildContactUrl("jiphap"),
      asOfDate: AS_OF_DATE,
      },
      {
        items: [
          duty("main", "annual", "매년 회계감사", "집합건물법 매년 회계감사", IS.EXCLUDED, "다른 법률이 적용되는 건물로 집합건물법 제26조의2 회계감사 적용에서 제외됩니다.", "집합건물법 §26조의2⑦"),
          duty("main", "requested", "요구 회계감사", "구분소유자 요구에 따른 회계감사", IS.EXCLUDED, "집합건물법 제26조의2 적용 제외 건물입니다.", "집합건물법 §26조의2⑦"),
        ],
        deadlines: exDeadlines,
        sanctions: exSanctions,
        notes: exNotes,
        checklist: exChecklist,
        limits: EX.limits,
      }
    );
  }

  if (pUnits.value === null) {
    return invalidResult("jiphap", ["전유부분 수(호실 수)를 입력해 주세요."]);
  }
  if (pFee.value === null && pReserve.value === null) {
    return invalidResult("jiphap", ["직전 연도 징수 관리비(사용료 포함) 또는 수선적립금을 입력해 주세요."]);
  }

  const units = pUnits.value;
  // 빈칸은 0으로 보지 않는다. 관리비·수선적립금은 각각 비교하므로 한 칸이 비면 "모두 기준 미만"을 확정할 수 없다.
  const fee = pFee.value;
  const reserve = pReserve.value;
  const feeRange = rangeOf(fee);
  const reserveRange = rangeOf(reserve);

  const hit3 = triOr(triGte(feeRange, 3), triGte(reserveRange, 3));
  const hit1 = triOr(triGte(feeRange, 1), triGte(reserveRange, 1));
  const near3 = isApproaching(fee, 3) || isApproaching(reserve, 3);
  const near1 = isApproaching(fee, 1) || isApproaching(reserve, 1);

  const amountThreshold = units >= 50 && units < 150 && unAudited3Years ? 1 : 3;
  // 이 건물에 적용되는 금액 요건(3값): 150개↑·50~149개는 3억(3년 미수감 50~149개는 1억)
  const amountHit = amountThreshold === 1 ? triOr(hit3, hit1) : hit3;
  const missingFields = [];
  if (units >= 50 && amountHit === null) {
    if (fee === null) missingFields.push("직전 회계연도 징수 관리비(사용료 포함)");
    if (reserve === null) missingFields.push("직전 회계연도 말 수선적립금 잔액");
  }

  const criteria = [
    {
      name: "전유부분 수 (호실 수)",
      input: fmtCount(units, "개"),
      threshold: "150개↑ 매년 / 50~149개 요구 시",
      status:
        units >= 150
          ? "met"
          : units >= 50
            ? "conditional"
            : isApproaching(units, 50)
              ? "approaching"
              : "unmet",
      statusLabel:
        units >= 150
          ? "150개↑"
          : units >= 50
            ? "50~149개"
            : isApproaching(units, 50)
              ? "50개 임박"
              : "50개 미만",
      cite: "집합건물법 §26조의2①·③",
    },
    {
      name: "직전 연도 징수 관리비 (전기·수도 등 사용료 포함)",
      input: fmtEok(fee),
      threshold: `${amountThreshold}억 원 이상 (수선적립금과 각각 비교)`,
      ...triRow(triGte(feeRange, amountThreshold), fee, amountThreshold),
      cite: units >= 150 ? "집합건물령 §6조의2①1호" : "집합건물령 §6조의2②",
    },
    {
      name: "직전 연도 말 수선적립금 잔액",
      input: fmtEok(reserve),
      threshold: `${amountThreshold}억 원 이상 (관리비와 각각 비교)`,
      ...triRow(triGte(reserveRange, amountThreshold), reserve, amountThreshold),
      cite: units >= 150 ? "집합건물령 §6조의2①2호" : "집합건물령 §6조의2②",
    },
  ];

  let verdict = VERDICT.NOT_REQUIRED;
  let headline = "";
  let summary = "";

  const insufficientKnown =
    "관리비(사용료 포함)와 수선적립금은 합산하지 않고 각각 기준과 비교하므로, 두 칸이 모두 있어야 '기준 미만'을 확정할 수 있습니다(시행령 §6조의2).";

  if (units >= 150) {
    if (hit3 === true) {
      if (waiverResolved) {
        verdict = VERDICT.CONDITIONAL;
        headline = "해당 연도 회계감사 미실시 결의(면제) 적법성 확인이 필요합니다.";
        summary =
          "전유부분 150개 이상 및 관리비(사용료 포함) 또는 수선적립금 3억 원 이상으로 원칙적 매년 의무 대상이나, 관리단집회에서 구분소유자 2/3 이상 및 의결권 2/3 이상 결의 시 해당 연도에 한해 면제됩니다(법 §26조의2① 단서).";
      } else {
        verdict = VERDICT.REQUIRED;
        headline = "매년 법정 회계감사 의무 대상입니다.";
        summary =
          "전유부분 150개 이상이면서 직전 연도 징수 관리비(사용료 포함) 또는 수선적립금이 3억 원 이상이므로, 외감법 §2 7호 감사인(회계법인·감사반)의 회계감사를 매년 받아야 합니다.";
      }
    } else if (hit3 === null) {
      verdict = VERDICT.INSUFFICIENT;
      headline = INSUFFICIENT_HEADLINE;
      summary = insufficientSummary(missingFields, insufficientKnown);
    } else if (near3) {
      verdict = VERDICT.APPROACHING;
      headline = "관리비·수선적립금 3억 원 문턱(85~99%)에 근접했습니다.";
      summary =
        "전유부분 150개 이상이며 금액이 3억 원 직전입니다. 전기료·수도료 등 점유자 납부 사용료를 누락해 과소 집계하는 사례가 많으니 반드시 사용료 합산액으로 재확인하세요(시행령 §6조의2①1호).";
    } else {
      verdict = VERDICT.NOT_REQUIRED;
      headline = "현재 금액 기준 미만이나 사용료 합산 재확인이 필요합니다.";
      summary =
        "전유부분 150개 이상이나 관리비(사용료 포함)와 수선적립금이 모두 3억 원 미만입니다. 전기·수도·가스 등 공용·개별 사용료 징수분이 누락되지 않았는지 결산서를 확인하세요.";
    }
  } else if (units >= 50) {
    const eligible = amountHit;
    if (eligible === true) {
      if (ownerRequestOneFifth) {
        verdict = VERDICT.REQUIRED;
        headline = "구분소유자 1/5 이상 연서 요구로 회계감사 의무가 확정되었습니다.";
        summary =
          "50~149개 집합건물 금액 요건을 충족하고 구분소유자 1/5 이상(점유자 대리 연서 포함)이 요구하였으므로 법정 회계감사를 실시해야 합니다(법 §26조의2③).";
      } else {
        verdict = VERDICT.CONDITIONAL;
        headline = "구분소유자 1/5 이상 연서 요구 시 회계감사 의무가 발생합니다.";
        summary = unAudited3Years && hit3 !== true
          ? "전유부분 50~149개 및 직전 연도 포함 3년 이상 미수감 + 관리비 또는 수선적립금 1억 원 이상에 해당해, 구분소유자 1/5 이상(점유자 대리 연서 가능) 연서 요구 시 의무가 발생합니다."
          : "전유부분 50~149개 및 관리비 또는 수선적립금 3억 원 이상에 해당해, 구분소유자 1/5 이상(점유자 대리 연서 가능) 연서 요구 시 의무가 발생합니다.";
      }
    } else if (eligible === null) {
      verdict = VERDICT.INSUFFICIENT;
      headline = INSUFFICIENT_HEADLINE;
      summary = insufficientSummary(missingFields, insufficientKnown);
    } else if (
      near3 ||
      (unAudited3Years && near1) ||
      (isApproaching(units, 150) && near3)
    ) {
      verdict = VERDICT.APPROACHING;
      headline = "50~149호 요구감사 또는 150호 매년감사 문턱에 근접했습니다.";
      summary = "관리비(사용료 포함) 집계액과 최근 3년 수감 이력에 따라 요구감사 대상에 진입할 수 있으므로 사전 점검을 권장합니다.";
    } else {
      verdict = VERDICT.NOT_REQUIRED;
      headline = "현재 법정 회계감사 요건에 해당하지 않습니다.";
      summary = "50~149개 구간이나 금액 기준(3억 원, 또는 3년↑ 미수감 시 1억 원) 미달입니다. 단 50개 이상 건물의 관리인 선임신고(법 §24⑥) 및 회계장부 작성·보관 의무는 별도로 적용됩니다.";
    }
  } else {
    // 전유부분 50개 미만은 금액과 무관하게 법정 회계감사 대상이 아니다(법 §26조의2①·③).
    if (isApproaching(units, 50) && (hit3 === true || near3)) {
      verdict = VERDICT.APPROACHING;
      headline = "전유부분 50개 문턱에 근접했습니다.";
      summary = "건축물대장상 전유부분 분할·합병 여부로 50개 이상이 되면 관리인 선임신고 및 요구감사 대상이 될 수 있습니다.";
    } else {
      verdict = VERDICT.NOT_REQUIRED;
      headline = "전유부분 50개 미만으로 법정 회계감사 의무 대상이 아닙니다.";
      summary = "집합건물법 제26조의2 법정 회계감사 대상은 전유부분 50개 이상부터 적용됩니다. 다만 관리인의 매년 1회 이상 사무보고 의무(법 §26①)는 유지됩니다. 월별 장부 작성·증빙서류 5년 보관 의무(법 §26②)는 전유부분 50개 이상 건물부터 적용됩니다.";
    }
  }

  // ── 의무·속성·독립 안내 ─────────────────────────────────
  const byVerdict =
    verdict === VERDICT.REQUIRED
      ? IS.CONFIRMED
      : verdict === VERDICT.CONDITIONAL
        ? IS.CONDITIONAL
        : verdict === VERDICT.INSUFFICIENT
          ? IS.UNDETERMINED
          : verdict === VERDICT.APPROACHING
            ? IS.APPROACHING
            : IS.NOT_APPLICABLE;
  const annualStatus = units >= RULES.jiphap.annualUnits ? byVerdict : IS.NOT_APPLICABLE;
  const requestedStatus = units >= RULES.jiphap.annualUnits ? IS.NOT_APPLICABLE : byVerdict;
  const anyAuditOn = isOn(annualStatus) || isOn(requestedStatus);
  const anyAuditRelevant = anyAuditOn || isMaybe(annualStatus) || isMaybe(requestedStatus);
  const items = [
    duty(
      "main",
      "annual",
      "매년 회계감사",
      `매년 회계감사(전유부분 ${RULES.jiphap.annualUnits}개 이상)`,
      annualStatus,
      annualStatus === IS.CONFIRMED
        ? "감사인(회계법인·감사반)의 회계감사를 매년 받아야 합니다."
        : annualStatus === IS.CONDITIONAL
          ? "원칙적으로 매년 대상이나, 관리단집회의 미실시 결의(구분소유자·의결권 각 2/3 이상)가 적법하면 해당 연도에 한해 면제됩니다."
          : annualStatus === IS.UNDETERMINED
            ? "관리비(사용료 포함)·수선적립금이 모두 입력돼야 판정할 수 있습니다."
            : annualStatus === IS.APPROACHING
              ? "금액이 기준의 85% 이상입니다."
              : units >= RULES.jiphap.annualUnits
                ? "관리비(사용료 포함)와 수선적립금이 모두 기준 미만입니다."
                : `전유부분 ${RULES.jiphap.annualUnits}개 미만으로 매년 감사 대상이 아닙니다.`,
      "집합건물법 §26조의2① · 영 §6조의2①",
      { requiredInputs: annualStatus === IS.UNDETERMINED ? missingFields : [] }
    ),
    duty(
      "main",
      "requested",
      "요구 회계감사",
      `구분소유자 1/5 이상 요구에 따른 회계감사(전유부분 ${RULES.jiphap.requestUnits}~${RULES.jiphap.annualUnits - 1}개)`,
      requestedStatus,
      requestedStatus === IS.CONFIRMED
        ? "금액 요건을 충족하고 구분소유자 1/5 이상이 연서로 요구했으므로 회계감사를 받아야 합니다."
        : requestedStatus === IS.CONDITIONAL
          ? "금액 요건을 충족합니다. 구분소유자 1/5 이상이 연서로 요구하면 회계감사를 받아야 합니다."
          : requestedStatus === IS.UNDETERMINED
            ? "관리비(사용료 포함)·수선적립금이 모두 입력돼야 판정할 수 있습니다."
            : requestedStatus === IS.APPROACHING
              ? "전유부분 수 또는 금액이 기준에 근접했습니다."
              : units >= RULES.jiphap.annualUnits
                ? "전유부분 150개 이상 건물은 매년 회계감사 규정(제1항)이 적용됩니다."
                : "전유부분 수 또는 금액 요건에 해당하지 않습니다.",
      "집합건물법 §26조의2③ · 영 §6조의2②",
      { requiredInputs: requestedStatus === IS.UNDETERMINED ? missingFields : [] }
    ),
  ];
  if (anyAuditOn) {
    const reportStatus = annualStatus === IS.CONFIRMED || requestedStatus === IS.CONFIRMED ? IS.CONFIRMED : IS.CONDITIONAL;
    if (reportStatus === IS.CONFIRMED) summary += " 감사 후 구분소유자와 점유자에게 감사 결과를 보고해야 합니다.";
    items.push(
      duty(
        "proc",
        "result_report",
        "결과 보고",
        "회계감사 결과 보고",
        reportStatus,
        "회계감사를 받으면 감사보고서 수령일부터 1개월 이내 구분소유자·점유자에게 결과를 보고해야 합니다.",
        "집합건물법 §26조의2④ · 영 §6조의4"
      )
    );
  }

  const notes = [
    "금액 기준 주의: 시행령 §6조의2①은 '관리비(전기·수도 등 사용료 포함) 3억 원 이상' 또는 '수선적립금 3억 원 이상' 각각 판단하며, 두 항목의 합계가 아닙니다. 순수 일반관리비만 보고 사용료를 빼먹지 않도록 유의하세요.",
    "면제 결의 가능 여부: 150개 이상 의무 건물은 관리단집회에서 구분소유자 2/3 이상 및 의결권 2/3 이상 이중 결의로 해당 연도에 한해 면제할 수 있습니다(법 §26조의2① 단서, 점유자 참석·의결 가능 §26조의2②).",
    // 관리위원회 결의(시행령 §6조의3①②)는 회계감사를 받는(받을 수 있는) 건물에만 안내한다.
    ...(anyAuditRelevant
      ? [
          hasManagementCommittee
            ? units >= 150
              ? verdict === VERDICT.REQUIRED
                ? "관리위원회 구성 건물: 감사인 선임 및 소관청·한공회 추천 의뢰 시 반드시 관리위원회의 결의를 거쳐야 합니다(시행령 §6조의3①②)."
                : "관리위원회 구성 건물: 실제 회계감사를 받게 되는 경우 감사인 선임 및 소관청·한공회 추천 의뢰 시 관리위원회의 결의를 거칩니다(시행령 §6조의3①②)."
              : "관리위원회 구성 건물: 소관청·한공회에 감사인 추천을 의뢰할 때에는 관리위원회의 결의를 거쳐야 합니다(시행령 §6조의3②). 감사인 선임 시 관리위원회 결의 의무(시행령 §6조의3①)는 전유부분 150개 이상 매년 감사 대상에 적용됩니다."
            : units >= 150
              ? "관리위원회가 구성된 경우에는 감사인 선임 시 관리위원회 결의가 필수이며(시행령 §6조의3①), 아파트와 달리 K-apt 공시 의무는 없습니다."
              : "관리위원회가 구성된 경우 감사인 추천 의뢰에는 관리위원회 결의가 필요하며(시행령 §6조의3②), 아파트와 달리 K-apt 공시 의무는 없습니다.",
        ]
      : []),
    ...(annualStatus === IS.CONDITIONAL || isMaybe(annualStatus)
      ? [
          "「집합건물법 매년 회계감사」 대상이 되는 경우: 감사인 선임 기한(전유부분 150개 이상 매년 감사 대상, 법 §26조의2① 본문) — 회계연도 종료 후 3개월 이내(12월 결산 기준 다음 해 3월 31일, 시행령 §6조의3①)",
        ]
      : []),
    ...(!anyAuditOn && (isMaybe(annualStatus) || isMaybe(requestedStatus))
      ? [
          "「집합건물법 회계감사」 대상이 되는 경우: 감사결과 보고 기한(감사보고서 수령일부터 1개월 이내 구분소유자·점유자 서면 보고, 규약 정함 시 건물 게시·홈페이지 공개 갈음, 시행령 §6조의4) 및 결과 미보고·거짓 보고 시 300만 원 이하 과태료(집합건물법 §66②)",
        ]
      : []),
  ];

  const deadlines = [
    // 3개월 이내 선임 기한은 매년 감사 대상(법 §26조의2① 본문)이 확정일 때만 해당한다.
    ...(annualStatus === IS.CONFIRMED
      ? [W("감사인 선임 기한(전유부분 150개 이상 매년 감사 대상, 법 §26조의2① 본문): 회계연도 종료 후 3개월 이내 (12월 결산 기준 다음 해 3월 31일, 시행령 §6조의3①)", "annual")]
      : []),
    W("회계감사 수감 기한: 회계연도 종료 후 9개월 이내 (12월 결산 기준 다음 해 9월 30일, 시행령 §6조의3③)", "annual", "requested"),
    W("감사결과 보고 기한: 감사보고서 수령일부터 1개월 이내 구분소유자·점유자 서면 보고(규약 정함 시 건물 게시·홈페이지 공개 갈음, 시행령 §6조의4)", "result_report"),
  ];

  const sanctions = [
    W("회계감사 미실시 · 부정 수감 · 자료열람 방해: 500만 원 이하 과태료 (집합건물법 §66①)", "annual", "requested"),
    W("회계감사 결과 미보고 · 거짓 보고: 300만 원 이하 과태료 (집합건물법 §66②)", "result_report"),
    // 지자체의 보고·자료제출 명령은 전유부분 50개 이상 건물의 관리인만 대상이다(법 §26조의5①).
    ...(units >= RULES.jiphap.requestUnits
      ? ["지자체 보고·자료제출 명령 위반(전유부분 50개 이상 건물, 법 §26조의5①): 300만 원 이하 과태료 (집합건물법 §66②1호의2)"]
      : []),
    "50호↑ 관리인 선임 미신고(§24⑥) · 회계장부/증빙 미작성/미보관 · 열람 거부: 200만 원 이하 과태료 (집합건물법 §66③)",
  ];

  const checklist = [
    ...(verdict === VERDICT.INSUFFICIENT
      ? [`미입력 칸(${missingFields.join(" · ")})을 직전 회계연도 결산서 기준으로 입력한 뒤 다시 판정하세요(없으면 0).`]
      : []),
    "건축물대장 표제부로 정확한 전유부분 수와 공동주택·대규모점포 제외 여부를 확정하세요. 여러 동을 단지관리단(법 §51)이 함께 관리하면 제26조의2가 준용되므로(법 §52) 그 단지 전체의 전유부분 수·관리비·수선적립금으로도 판정해 보세요(동별 호수만 넣으면 낮게 판정될 수 있습니다).",
    "직전 연도 전기료·수도료 등 사용료를 모두 포함한 관리비 징수 총액과 수선적립금 잔액을 대조하세요.",
    ...(annualStatus === IS.CONFIRMED
      ? [W("회계연도 종료 후 3개월 이내(3월 31일)에 회계법인 또는 공인회계사 감사반을 선임하세요(관리위원회 있으면 결의 필수).", "annual")]
      : requestedStatus === IS.CONFIRMED
        ? [W("구분소유자 1/5 이상 연서 요구에 따른 회계감사(법 §26조의2③)는 회계법인 또는 공인회계사 감사반을 선임해 회계연도 종료 후 9개월 이내에 받으세요(시행령 §6조의3③). 3개월 이내 선임 기한(시행령 §6조의3①)은 전유부분 150개 이상 매년 감사 대상에만 적용됩니다.", "requested")]
        : anyAuditOn
          ? ["면제 결의 또는 1/5 연서 요구가 있는 경우 점유자 통지·의결권 산정·의사록 요건을 적법하게 보관하세요."]
          : []),
    ...(annualStatus === IS.CONFIRMED || requestedStatus === IS.CONFIRMED
      ? [W("감사보고서 수령 후 1개월 이내 구분소유자 및 점유자에게 서면 보고(또는 규약상 게시·공개)해 300만 원 과태료를 예방하세요.", "result_report")]
      : anyAuditOn
        ? ["실제 회계감사를 받게 되는 경우에는 보고서 수령일로부터 1개월 이내에 구분소유자 및 점유자에게 서면 보고(또는 규약상 게시·공개)해야 합니다(미보고 시 300만 원 이하 과태료)."]
        : []),
  ];

  return finalize(
    {
      trackId: "jiphap",
      trackTitle: TRACK_MAP.jiphap.title,
      verdict,
      verdictLabel: VERDICT_META[verdict].label,
      headline,
      summary,
      errors: [],
      missingFields,
      criteria,
      statutes: [
        "집합건물의 소유 및 관리에 관한 법률 제24조제6항·제26조·제26조의2·제26조의5·제52조·제66조 (시행 2023-09-29)",
        "집합건물의 소유 및 관리에 관한 법률 시행령 제6조의2·제6조의3·제6조의4 (시행 2023-09-29)",
      ],
      contactUrl: buildContactUrl("jiphap"),
      asOfDate: AS_OF_DATE,
    },
    { items, deadlines, sanctions, checklist, notes }
  );
}

// 의무관리대상이 아닌 분양 공동주택에 적용될 수 있는 집합건물법 회계감사 요건(법 §26조의2①③ · 영 §6조의2 · §66①)
const JIPHAP_GUIDE_TEXT =
  `건물(여러 동을 함께 관리하는 단지관리단은 준용) 기준 전유부분이 ${RULES.jiphap.annualUnits}개 이상이고 직전 연도 관리비(전기·수도 등 사용료 포함) 또는 수선적립금이 ${RULES.jiphap.amount}억 원 이상이면 매년(관리단집회에서 구분소유자 3분의 2 이상 및 의결권 3분의 2 이상이 받지 않기로 결의한 연도는 제외), ${RULES.jiphap.requestUnits}개 이상 ${RULES.jiphap.annualUnits}개 미만이고 같은 금액 요건(3년 이상 회계감사를 받지 않았으면 ${RULES.jiphap.amountUnaudited}억 원 이상)에 해당하면 구분소유자 1/5 이상이 연서로 요구할 때 회계감사를 받아야 하며, 받지 않으면 500만 원 이하 과태료 대상입니다(집합건물법 §26조의2①③ · §66① · 시행령 §6조의2)`;

/**
 * 6. 공동주택(아파트) 외부회계감사 (공동주택관리법 §2·§26·§99·§102 · 시행령 §27)
 */
export function evaluateApt(input = {}) {
  const pHouseholds = parseNonNegativeNumber(input.households, {
    allowFloat: false,
    label: "총 세대수",
  });
  if (!pHouseholds.ok) return invalidResult("apt", [pHouseholds.error]);
  if (pHouseholds.value === null) {
    return invalidResult("apt", ["공동주택 총 세대수를 입력해 주세요."]);
  }

  const households = pHouseholds.value;
  const hasElevator = Boolean(input.hasElevator);
  const hasCentralHeating = Boolean(input.hasCentralHeating);
  const isMixedUse = Boolean(input.isMixedUse);
  const convertedMandatory = Boolean(input.convertedMandatory);
  const waiverConsent = Boolean(input.waiverConsent);
  const recommendRequestOneTenth = Boolean(input.recommendRequestOneTenth);

  const is300 = households >= 300;
  const has150Facility = hasElevator || hasCentralHeating || isMixedUse;
  const is150Mandatory = households >= 150 && has150Facility;
  const isMandatory = is300 || is150Mandatory || convertedMandatory;

  const waiverRule = is300 ? "입주자등 2/3 이상 서면동의" : "입주자등 과반수 서면동의";
  const mandatoryReason = is300
    ? "300세대 이상"
    : is150Mandatory
      ? "150세대 이상(승강기·중앙/지역난방·주상복합)"
      : convertedMandatory
        ? "입주자등 동의 의무관리대상 전환"
        : "미해당";

  const criteria = [
    {
      name: "의무관리대상 공동주택 여부",
      input: `${fmtCount(households, "세대")} (${mandatoryReason})`,
      threshold: "300세대↑ 또는 150세대↑(승강기·난방·주상복합) 또는 전환",
      status: isMandatory
        ? "met"
        : isApproaching(households, 300) || (has150Facility && isApproaching(households, 150))
          ? "approaching"
          : "unmet",
      statusLabel: isMandatory
        ? "해당"
        : isApproaching(households, 300) || (has150Facility && isApproaching(households, 150))
          ? "임박"
          : "비의무",
      cite: "공동주택관리법 §2①2호",
    },
    {
      name: "당해 연도 회계감사 생략 서면동의",
      input: waiverConsent ? "서면동의 확보(검토)" : "미확보",
      threshold: isMandatory ? `${waiverRule} (사유 명시·보관 필수)` : "해당 없음",
      status: !isMandatory ? "unmet" : waiverConsent ? "conditional" : "met",
      statusLabel: !isMandatory ? "비해당" : waiverConsent ? "생략검토" : "수감대상",
      cite: is300 ? "공동주택관리법 §26①1호·⑦⑧" : "공동주택관리법 §26①2호·⑦⑧",
    },
    {
      name: "입주자등 1/10 이상 감사인 추천 요구",
      input: recommendRequestOneTenth ? "연서 요구 있음" : "없음",
      threshold: "요구 시 지자체장·한공회 추천 의뢰 후 선정 의무",
      // §26④은 "제1항에 따른 회계감사의 감사인" 선정 절차다 — 감사를 받는 단지에서만 추천 의뢰가 필수가 된다.
      status: recommendRequestOneTenth && isMandatory ? "conditional" : "unmet",
      statusLabel: !recommendRequestOneTenth
        ? "자율선정"
        : !isMandatory
          ? "비해당"
          : waiverConsent
            ? "감사 실시 시 추천 의뢰"
            : "추천의뢰필수",
      cite: "공동주택관리법 §26④",
    },
  ];

  let verdict = VERDICT.NOT_REQUIRED;
  let headline = "";
  let summary = "";

  if (isMandatory) {
    if (waiverConsent) {
      verdict = VERDICT.CONDITIONAL;
      headline = "당해 연도 회계감사 생략 서면동의 요건 확인이 필요합니다.";
      summary =
        `의무관리대상 공동주택(${mandatoryReason})은 원칙적 매년 회계감사 대상이나, ${waiverRule}를 받고 동의서에 미수감 사유를 명확히 기재(§26⑦)·관리규약에 따라 보관(§26⑧)한 경우 해당 연도에 한해 생략할 수 있습니다.`;
    } else {
      verdict = VERDICT.REQUIRED;
      headline = recommendRequestOneTenth
        ? "매년 외부회계감사 의무 대상 · 입주자등 1/10 요구에 따른 감사인 추천 의뢰 필수입니다."
        : "매년 외부회계감사 의무 대상입니다.";
      summary =
        `의무관리대상 공동주택(${mandatoryReason})에 해당하므로 입주자대표회의가 선정한 외부감사인(회계법인·감사반)으로부터 매년 1회 이상 회계감사를 받아야 합니다(공동주택관리법 §26①·④).`;
    }
  } else if (
    isApproaching(households, 300) ||
    (has150Facility && isApproaching(households, 150))
  ) {
    verdict = VERDICT.APPROACHING;
    headline = "의무관리대상 공동주택 기준에 근접한 규모입니다.";
    summary =
      "세대수·시설 요건 또는 입주자등 2/3 동의로 의무관리대상에 전환되면 매년 외부회계감사 의무가 발생하므로 관리규약·장부 체계를 사전 점검하세요. 지금은 공동주택관리법상 회계감사 의무가 없지만, 의무관리대상이 아닌 분양 공동주택에는 집합건물법 제26조의2가 적용될 수 있으니 「집합건물」 탭에서 대상 여부를 확인하세요.";
  } else {
    verdict = VERDICT.NOT_REQUIRED;
    headline = "비의무관리대상 공동주택으로 공동주택관리법상 회계감사 의무는 없습니다.";
    summary =
      "공동주택관리법 제26조제1항 외부회계감사 의무는 의무관리대상 공동주택에 적용됩니다. 다만 의무관리대상이 아닌 분양 공동주택은 집합건물법 제26조의2 적용 제외 대상(§26조의2⑦)이 아니므로, 같은 조에 따른 회계감사 대상인지 「집합건물」 탭에서 따로 확인하세요. 입주자등 동의로 의무관리대상으로 전환(§2①2호마목)할 수도 있습니다.";
  }

  const notes = [
    "현행 법령 핵심(2022.6.10 개정 이후): 과거 '300세대 미만은 1/10 요구 시 수감(구 §26②)' 규정은 삭제되었고, 현재는 300세대 미만이라도 의무관리대상 공동주택(150세대↑ 승강기·중앙/지역난방·주상복합·전환단지)이면 매년 의무이며 과반수 서면동의로만 당해 연도 생략할 수 있습니다.",
    ...(verdict === VERDICT.REQUIRED
      ? ["감사인 선정 주체: 관리사무소장이 아니라 반드시 입주자대표회의가 선정합니다(법 §26④). 입주자등 1/10 이상 연서 요구 시 시장·군수·구청장 또는 한국공인회계사회에 추천을 의뢰해 추천받은 자 중에서 선정해야 합니다."]
      : []),
    "장기수선충당금(사용검사일+1년 경과 달부터 적립) 예치금과 장부 잔액 일치 여부, 잡수입 구분, 소모품비 발생주의 회계처리가 주요 감사 포인트입니다.",
  ];

  // ── 의무·속성·독립 안내 ─────────────────────────────────
  const auditStatus =
    verdict === VERDICT.REQUIRED
      ? IS.CONFIRMED
      : verdict === VERDICT.CONDITIONAL
        ? IS.CONDITIONAL
        : verdict === VERDICT.APPROACHING
          ? IS.APPROACHING
          : IS.NOT_APPLICABLE;
  if (auditStatus === IS.CONFIRMED) summary += " 감사 후에는 입주자대표회의에 결과를 보고하고 단지에 공개해야 합니다.";
  const recommendStatus =
    recommendRequestOneTenth && isMandatory ? (waiverConsent ? IS.CONDITIONAL : IS.CONFIRMED) : IS.NOT_APPLICABLE;
  const items = [
    duty(
      "main",
      "audit",
      "회계감사",
      "외부회계감사(의무관리대상 공동주택)",
      auditStatus,
      auditStatus === IS.CONFIRMED
        ? "입주자대표회의가 선정한 감사인(회계법인·감사반)의 회계감사를 매년 1회 이상 받아야 합니다."
        : auditStatus === IS.CONDITIONAL
          ? `원칙적으로 매년 대상이나, ${waiverRule}가 적법하면 해당 연도에 한해 받지 않을 수 있습니다.`
          : auditStatus === IS.APPROACHING
            ? "의무관리대상 기준에 근접한 규모입니다."
            : "의무관리대상 공동주택이 아니어서 공동주택관리법 제26조의 회계감사 대상이 아닙니다(집합건물법 제26조의2 대상 여부는 따로 확인).",
      "공동주택관리법 §26①"
    ),
    attr(
      "recommend",
      "감사인 추천 의뢰",
      "입주자등 1/10 이상 요구에 따른 감사인 추천 의뢰",
      recommendStatus,
      recommendStatus === IS.CONFIRMED
        ? "회계감사를 받으므로, 시장·군수·구청장 또는 한국공인회계사회에 추천을 의뢰해 추천받은 자 중에서 감사인을 선정해야 합니다."
        : recommendStatus === IS.CONDITIONAL
          ? "생략 동의가 적법하면 해당 연도 감사가 없어 적용되지 않고, 감사를 받게 되면 추천을 의뢰해 추천받은 자 중에서 선정해야 합니다."
          : auditStatus === IS.CONFIRMED
            ? "연서 요구가 없으면 입주자대표회의가 감사인을 선정합니다(추천 의뢰는 선택)."
            : auditStatus === IS.CONDITIONAL
              ? "감사를 받게 되면 입주자대표회의가 감사인을 선정하며, 연서 요구가 없으면 추천 의뢰는 선택입니다."
              : "공동주택관리법 제26조의 회계감사 대상이 아니므로 제26조제4항의 추천 의뢰 절차는 적용되지 않습니다.",
      "공동주택관리법 §26④",
      {
        statusLabel:
          recommendStatus === IS.CONFIRMED
            ? "추천의뢰필수"
            : recommendStatus === IS.CONDITIONAL
              ? "감사 실시 시 추천 의뢰"
              : isMandatory
                ? (waiverConsent ? "감사 실시 시 자율선정" : "자율선정")
                : "비해당",
      }
    ),
  ];
  if (!isMandatory) {
    // 의무관리대상이 아닌 분양 공동주택은 집합건물법 §26조의2⑦의 적용 제외 대상이 아니다 — 같은 조 대상 여부는 집합건물 분야에서 판정한다.
    items.push(
      info(
        "jiphap_audit",
        "집합건물법 회계감사",
        "집합건물법 제26조의2 회계감사(의무관리대상이 아닌 분양 공동주택)",
        IS.CONDITIONAL,
        `${JIPHAP_GUIDE_TEXT}. 이 분야는 관리비·수선적립금을 입력받지 않으므로 「집합건물」 탭에서 '일반 집합건물'을 선택해 판정하세요.`,
        "집합건물법 §26조의2①③⑦ · §52 · §66①",
        { statusLabel: "별도 확인", badgeSuffix: "집합건물법 대상 여부 별도 확인" }
      )
    );
  }
  if (isOn(auditStatus)) {
    items.push(
      duty(
        "proc",
        "result_report",
        "결과 보고",
        "회계감사 결과 보고·공개",
        auditStatus,
        "회계감사를 받으면 결과를 제출받은 날부터 1개월 이내 입주자대표회의에 보고하고 단지 홈페이지·동별 게시판에 공개해야 합니다.",
        "공동주택관리법 §26③⑥"
      )
    );
  }

  const deadlines = [
    W("외부회계감사 수감 기한: 매 회계연도 종료 후 9개월 이내 (12월 결산 기준 다음 해 9월 30일, 시행령 §27①)", "audit"),
    W("감사인 제출·공개 기한: 회계감사 완료일부터 1개월 이내 관리주체 제출(영 §27⑥) + 관할 지자체 제출 및 K-apt 공개(법 §26⑥)", "result_report"),
    W("관리주체 단지 내 공개 기한: 보고서 수령일부터 1개월 이내 입대의 보고 + 홈페이지·동별 게시판 공개(법 §26③)", "result_report"),
  ];

  const sanctions = [
    W("회계감사 미실시 · 부정 수감 · 감사 방해: 1년 이하 징역 또는 1천만 원 이하 벌금 (공동주택관리법 §99 1·1의2호)", "audit"),
    W("감사결과 미보고 · 미제출 · 미공개 · 거짓 공개: 500만 원 이하 과태료 (공동주택관리법 §102③6·6의2호)", "result_report"),
  ];

  const checklist = [
    W("감사인 선정 주체가 관리사무소가 아닌 입주자대표회의임을 확인하고 입대의 의결로 회계법인 또는 감사반을 선정하세요.", "audit"),
    ...(recommendStatus === IS.CONFIRMED
      ? [W("입주자등 1/10 이상 연서 요구가 있으므로 지자체장 또는 한국공인회계사회에 감사인 추천을 의뢰해 그중에서 선정하세요.", "audit")]
      : recommendStatus === IS.CONDITIONAL
        ? ["생략 동의가 적법하지 않아 회계감사를 받게 되면, 입주자등 1/10 이상 연서 요구에 따라 감사인 추천을 의뢰한 뒤 추천받은 자 중에서 선정해야 합니다(법 §26④)."]
        : [W("매 회계연도 종료 후 9개월 이내(9월 30일)에 재무제표 4종 회계감사를 완료할 수 있도록 상반기에 일정을 확정하세요.", "audit")]),
    ...(waiverConsent && isMandatory
      ? [
          `생략 동의가 ${waiverRule} 요건을 충족하는지 확인하세요.`,
          "생략 동의서에 미수감 사유를 명확히 기재했는지 확인하세요(§26⑦).",
          "관리규약에 따라 동의서를 보관하세요(§26⑧).",
        ]
      : [W("감사 완료 후 1개월 내 감사인의 지자체 제출·K-apt 공개 및 관리주체의 입대의 보고·단지 게시까지 마감 일정을 확인하세요.", "result_report")]),
    W("장기수선충당금 예치금 잔액 대사, 관리규약상 잡수입 용도 구분, 도급비 4대보험·퇴직급여 정산 내역을 사전 정리하세요.", "audit"),
    ...(isMandatory
      ? []
      : [
          "세대수·승강기·난방 방식·주상복합 여부와 의무관리대상 전환 동의 여부를 관리규약·건축물대장으로 확인하세요.",
          "전유부분(세대) 수와 직전 연도 관리비(사용료 포함)·수선적립금으로 「집합건물」 탭에서 집합건물법 제26조의2 회계감사 대상 여부를 확인하세요.",
          "집합건물법상 대상도 아니면 입주자등이 원할 때 임의로 회계감사를 받을 수 있습니다.",
        ]),
  ];

  if (!isOn(auditStatus) && isMaybe(auditStatus)) {
    notes.push(
      "「공동주택 외부회계감사」 대상이 되는 경우: 감사 완료일부터 1개월 이내 관리주체·지자체 제출 및 K-apt 공개(법 §26⑥·영 §27⑥), 관리주체는 보고서 수령일부터 1개월 이내 입대의 보고 및 단지 내 공개(법 §26③), 위반 시 500만 원 이하 과태료(법 §102③6·6의2호)"
    );
  }

  return finalize(
    {
      trackId: "apt",
      trackTitle: TRACK_MAP.apt.title,
      verdict,
      verdictLabel: VERDICT_META[verdict].label,
      headline,
      summary,
      errors: [],
      missingFields: [],
      criteria,
      statutes: [
        "공동주택관리법 제2조제1항제2호·제26조·제99조·제102조제3항 (시행 2026-07-01)",
        "공동주택관리법 시행령 제27조 (시행 2026-07-01)",
        ...(isMandatory
          ? []
          : ["집합건물의 소유 및 관리에 관한 법률 제26조의2·제52조·제66조 (시행 2023-09-29) · 시행령 제6조의2 (시행 2023-09-29)"]),
        "민간임대주택에 관한 특별법 제51조 (시행 2026-01-02) · 시행령 제41조 (시행 2026-10-27) · 시행규칙 제22조 (시행 2026-10-27)",
        "공공주택 특별법 제50조 (시행 2026-09-08) · 시행령 제53조 (시행 2026-12-03) · 시행규칙 제37조 (시행 2026-11-13)",
      ],
      contactUrl: buildContactUrl("apt"),
      asOfDate: AS_OF_DATE,
    },
    {
      items,
      deadlines,
      sanctions,
      checklist,
      notes,
      limits: [
        "임대주택 단지: 이 판정은 분양 공동주택 기준이며 임대주택 단지인지는 입력받지 않습니다. 민간건설임대주택, 사업주체가 건설한 주택 전체를 매입한 민간매입임대주택, 공공임대주택 단지에는 공동주택관리법 제26조(매년 회계감사)가 적용되지 않아 이 판정 대상이 아닙니다(민간임대주택법 §51① · 시행령 §41①② · 공공주택 특별법 §50①). 민간임대주택은 관리비·사용료에 다툼이 있을 때 임차인 과반수 결의 또는 임차인대표회의의 요구가 있으면 임대사업자가 회계감사를 받고(같은 법 시행규칙 §22⑦), 공공임대주택에는 이 규정도 준용되지 않습니다(공공주택 특별법 시행령 §53① · 시행규칙 §37). 분양 단지 안의 일부 세대만 임대주택인 경우에는 이 판정을 그대로 따릅니다.",
      ],
    }
  );
}

export function evaluateTrack(trackId, input = {}) {
  switch (trackId) {
    case "oegam":
      return evaluateOegam(input);
    case "subsidy":
      return evaluateSubsidy(input);
    case "nonprofit":
      return evaluateNonprofit(input);
    case "local_entity":
      return evaluateLocalEntity(input);
    case "jiphap":
      return evaluateJiphap(input);
    case "apt":
      return evaluateApt(input);
    default:
      return invalidResult("oegam", [`알 수 없는 진단 트랙입니다: ${String(trackId)}`]);
  }
}

/**
 * 결과 블록 — 화면·복사·인쇄가 이 블록을 순서대로 출력만 한다.
 * 판정 → 의무·확인 항목 → 기준표 → 제한 → 기한 → 제재 → 체크리스트 → 참고 → 공통 고지
 */
export function buildResultBlocks(result) {
  if (!result || result.verdict === VERDICT.INVALID) return [];
  const missing = result.displayMissingFields ?? result.missingFields;
  const itemLine = (it) =>
    `[${it.statusLabel}] ${it.title} — ${it.detail}` +
    (it.cite ? ` (${it.cite})` : "") +
    (it.requiredInputs && it.requiredInputs.length ? ` · 확인에 필요한 입력: ${it.requiredInputs.join(" · ")}` : "");
  return [
    {
      id: "verdict",
      title: "판정",
      lines: [
        `판정 결과: ${result.badgeText} — ${result.headline}`,
        `요약: ${result.summary}`,
        ...(missing && missing.length
          ? [`미입력 칸: ${missing.join(" · ")}`]
          : []),
      ],
    },
    { id: "duties", title: "의무·확인 항목", lines: (result.items || []).map(itemLine) },
    {
      id: "criteria",
      title: "기준별 확인",
      lines: result.criteria.map(
        (c) => `- ${c.name}: ${c.input} (기준: ${c.threshold}) -> ${c.statusLabel} [${c.cite}]`
      ),
    },
    { id: "limits", title: "이 진단이 확정하지 않은 것", lines: [...(result.limits || [])] },
    { id: "deadlines", title: "주요 마감 기한", lines: [...result.deadlines] },
    { id: "sanctions", title: "미이행 제재", lines: [...result.sanctions] },
    { id: "checklist", title: "다음 실행 체크리스트", lines: [...result.checklist] },
    {
      id: "notes",
      title: "참고 · 적용 법령",
      lines: [...(result.notes || []), ...result.statutes.map((st) => `적용 법령: ${st}`)],
    },
    { id: "disclaimer", title: "공통 고지", lines: [DISCLAIMER_TEXT] },
  ];
}

/**
 * 진단 결과 요약 텍스트 생성 (클립보드 복사·메일/내부 보고용) — buildResultBlocks 의 블록을 순서대로 적는다.
 */
export function formatSummaryText(result) {
  const blocks = buildResultBlocks(result);
  if (!blocks.length) return "";
  const lines = [
    "[회계감사·정산검증 의무 자가진단 결과]",
    `기준일: ${result.asOfDate || AS_OF_DATE}`,
    `진단 분야: ${result.trackTitle}`,
  ];
  for (const b of blocks) {
    if (b.id === "verdict") {
      lines.push(...b.lines);
    } else if (b.id === "disclaimer") {
      lines.push("", `상담 연결: ${result.contactUrl}`, ...b.lines.map((l) => `안내: ${l}`));
    } else if (b.lines.length) {
      lines.push("", `[${b.title}]`);
      lines.push(...b.lines.map((l, idx) => (b.id === "checklist" ? `${idx + 1}. ${l}` : b.id === "criteria" ? l : `- ${l}`)));
    }
  }
  return lines.join("\n");
}
