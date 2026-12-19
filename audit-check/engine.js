/**
 * 우리 기관·법인 회계감사·정산검증 의무 통합 자가진단기 — 순수 판정 엔진
 * 기준일: 2026-12-18 (국가법령정보센터 현행 법령 원문 대조)
 * 감사·검증 수행 주체 안내: 유월공인회계사감사반(제550호)
 *
 * 브라우저(<script type="module">) 및 Node.js ESM 양쪽에서 그대로 동작합니다.
 */

export const AS_OF_DATE = "2026-12-18";

export const VERDICT = Object.freeze({
  REQUIRED: "required",
  CONDITIONAL: "conditional",
  APPROACHING: "approaching",
  NOT_REQUIRED: "not_required",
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
  [VERDICT.INVALID]: {
    label: "입력 확인 필요",
    shortLabel: "입력 오류",
    tone: "invalid",
  },
});

export const DISCLAIMER_TEXT =
  `기준일 ${AS_OF_DATE}. 본 자가진단은 현행 법령의 대표 수치 기준을 반영한 참고용 도구이며, 최종 법정 의무 판정은 정관·재무제표·교부결정통지서·지자체 조례 등 원문 확인이 필요합니다. ` +
  `법정 회계감사·정산검증은 유월공인회계사감사반(제550호)이 수행하며, 감사업무 고객에게는 외부감사법 제6조제6항 및 공인회계사법 제21조제2항에 따라 기장·재무제표 작성·회계자문·재무정보체제 구축을 제공하지 않습니다.`;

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
          prevAssetsEval: "",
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
          prevAssetsEval: "",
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
    subtitle: "출연기관(자산 100억·수익 10억) · 출자기관(외감법 기준) · 2천만 수의계약",
    lawShort: "지방출자출연법 §19 · 시행령 §14조의2 · 지방계약령 §30",
    presets: [
      {
        label: "수익 28억·보수 1,200만 문화재단",
        desc: "출연기관 감사 의무 · 1인 수의 가능",
        values: {
          orgType: "contributed",
          assetsBook: 45,
          assetsEval: "",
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
          assetsEval: "",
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
    subtitle: "지식산업센터·오피스텔·상가 (150호·3억 / 50~149호 1/5 요구)",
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

function fmtEok(v) {
  if (v === null || v === undefined) return "미입력";
  return `${Number(v).toLocaleString("ko-KR", { maximumFractionDigits: 2 })}억 원`;
}

function fmtMan(v) {
  if (v === null || v === undefined) return "미입력";
  return `${Number(v).toLocaleString("ko-KR", { maximumFractionDigits: 0 })}만 원`;
}

function fmtCount(v, unit) {
  if (v === null || v === undefined) return "미입력";
  return `${Number(v).toLocaleString("ko-KR")}${unit}`;
}

function isApproaching(val, threshold, ratio = 0.85) {
  return val !== null && val !== undefined && val >= threshold * ratio && val < threshold;
}

function invalidResult(trackId, errors) {
  const track = TRACK_MAP[trackId] || TRACKS[0];
  return {
    trackId: track.id,
    trackTitle: track.title,
    verdict: VERDICT.INVALID,
    verdictLabel: VERDICT_META[VERDICT.INVALID].label,
    headline: "입력값을 확인해 주세요.",
    summary: errors.join(" "),
    errors,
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
  if (!["general", "large_group_or_report"].includes(specialStatus)) {
    return invalidResult("oegam", ["특수 지위 선택값이 올바르지 않습니다."]);
  }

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

  const largeThreshold = specialStatus === "large_group_or_report" ? 1000 : 5000;
  const isLargeUnlisted =
    companyType === "stock" && assets !== null && assets >= largeThreshold;
  const isIcfRequired =
    companyType === "stock" &&
    (specialStatus === "large_group_or_report" || (assets !== null && assets >= 5000));
  const isGroup8 = assets !== null && assets >= 1000;

  let verdict = VERDICT.NOT_REQUIRED;
  let headline = "";
  let summary = "";

  if (exemptReason !== "none") {
    verdict = VERDICT.NOT_REQUIRED;
    headline = "외부감사법 시행령 제5조제3항 제외 대상에 해당합니다.";
    summary =
      exemptReason === "newly_established"
        ? "당해 사업연도에 최초로 상법 제172조 설립등기를 한 회사는 외부감사 대상에서 제외됩니다(시행령 §5③1호)."
        : "지방공기업(비상장)·투자회사·유동화전문회사·해산/청산/1년 이상 휴업·당해 합병소멸 예정 회사는 감사인 선임기간 종료일 기준 해당 시 외부감사에서 제외됩니다(시행령 §5③2호).";
  } else if (standaloneMet.length > 0 || multiMet.length >= needCount) {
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
  } else if (multiMissing.length > 0 && multiMet.length + multiMissing.length >= needCount) {
    verdict = VERDICT.CONDITIONAL;
    headline = "미입력 항목 확인 후 외부감사 대상 여부가 확정됩니다.";
    summary = `현재 복수 기준 ${multiMet.length}개 충족 상태이며, 미입력 항목(${multiMissing
      .map((r) => r.name.split(" ")[0])
      .join("·")})에 따라 ${needCount}개 이상 충족 여부가 달라질 수 있습니다.`;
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
    headline = "현행 수치 기준 외부감사 의무 대상이 아닙니다.";
    summary =
      `단독 기준(자산·매출 500억 원)에 미달하고, ${multiRows.length}개 복수 지표 중 ${multiMet.length}개만 충족합니다(기준 ${needCount}개 이상).` +
      (convertedRuleApplied
        ? " 유한회사 조직변경 5년 특례에 따라 주식회사 기준을 적용했습니다."
        : "");
  }

  const deadlines = [
    priorAudited
      ? "계속 외부감사 선임기한: 매 사업연도 개시일부터 45일 이내 (12월 결산 기준 2월 14일, 외감법 §10①)"
      : "초도 외부감사(직전 미수감) 선임기한: 사업연도 개시일부터 4개월 이내 (12월 결산 기준 4월 30일, 외감법 §10②)",
    "감사위원회 의무 설치 회사는 매 사업연도 개시일 이전 선임(외감법 §10① 괄호)",
    "재무제표 감사인 제출: 정기주주총회 6주 전(외감법 §6② · 시행령 §8①)",
  ];

  const sanctions = [
    "기한 내 미선임: 증권선물위원회 감사인 지정(최대 3년, 외감법 §11①2호) 및 정당한 이유 없는 미선임 시 3년 이하 징역 또는 3천만 원 이하 벌금(외감법 §42 4호)",
    "감사인에게 재무제표 작성·회계처리 자문 요구: 증선위 감사인 지정(§11①5호) 및 3년 이하 징역 또는 3천만 원 이하 벌금(§42 2호)",
    "내부회계관리제도 미구축(적용 대상 회사): 3천만 원 이하 과태료(외감법 §47②)",
  ];

  const notes = [];
  if (isLargeUnlisted) {
    notes.push(
      `대형비상장주식회사 해당(자산 ${largeThreshold.toLocaleString("ko-KR")}억 원↑): 연속 3개 사업연도 동일 감사인 의무 및 감사인선임위원회 승인(감사위원회 미설치 시)이 적용됩니다(외감법 §10③④ · 시행령 §4).`
    );
  } else {
    notes.push(
      `대형비상장주식회사·3년 동일감사인·감사인선임위원회 의무는 일반 비상장 자산 5,000억 원 이상(공시대상기업집단·사업보고서 제출법인 1,000억 원 이상)부터 적용됩니다(외감령 §4).`
    );
  }

  if (isIcfRequired) {
    notes.push(
      "내부회계관리제도 적용 대상입니다(외감법 §8 · 시행령 §9①3호). 내부회계관리규정 제정, 운영실태 보고 및 감사인 검토 절차를 준비하세요."
    );
  } else {
    notes.push(
      companyType === "llc"
        ? "유한회사는 내부회계관리제도 적용이 면제됩니다(외감령 §9①1호)."
        : "일반 비상장주식회사(자산 5,000억 원 미만)는 내부회계관리제도 적용이 면제됩니다(외감령 §9①3호)."
    );
  }

  if (isGroup8) {
    notes.push(
      "자산총액 1,000억 원 이상 구간은 한국공인회계사회 표준감사시간 적용 그룹 상향(그룹9 → 그룹8) 경계입니다(현저 미달 시 증선위 직권지정 사유, 외감법 §11①10호)."
    );
  }

  const checklist =
    verdict === VERDICT.REQUIRED
      ? [
          priorAudited
            ? "2월 14일(개시일+45일) 전 감사인 선임 계약 및 감사보수·시간·인력 문서화(외감법 §10⑤)를 완료하세요."
            : "4월 30일(개시일+4개월) 전 외부감사인(회계법인 또는 감사반)을 선임하고 금융감독원 외부감사계약보고시스템에 보고하세요.",
          "초도감사라면 직전 연도 말 자체 재고자산 실사 집계표·사진·수불부를 확보해 기초재고 범위제한(한정의견)을 예방하세요.",
          "기존 기장·세무조정은 현 세무대리인과 유지하고, 감사인에게는 회계처리 자문·분개 대행을 요청하지 마세요(독립성 유지).",
          "결산일 기준 임직원 명부(일용·3개월 미만·파견 근로자 제외)와 확정 재무제표로 4축 수치를 최종 대조하세요.",
        ]
      : verdict === VERDICT.APPROACHING
        ? [
            "당기 가결산 기준으로 4축(유한회사 5축) 수치를 매 분기 점검해 차기 외부감사 진입 여부를 조기에 확정하세요.",
            "차기 첫 외부감사가 유력하다면 올해 12월 말 기말 재고자산 실사 및 채권·채무 대사 기록을 반드시 남겨두세요.",
            "일용·3개월 미만·파견 근로자를 제외한 결산일 기준 상시 종업원 수와 12개월 환산 매출액을 정확히 산정하세요.",
            "유한회사 전환은 등기일로부터 5년간 주식회사 기준이 유지되므로(외감령 §5② 단서) 조직변경으로 회피할 수 없음을 유의하세요.",
          ]
        : [
            "정기 결산 확정 시 재무상태표·손익계산서와 결산일 인사명부로 4축(유한회사 5축) 수치를 재확인하세요.",
            "사업연도가 12개월 미만이면 매출액을 12개월로 연환산(1개월 미만은 1개월)해 기준 초과 여부를 점검하세요.",
            "자산 120억 미만이라도 부채 70억↑ + 매출 100억↑ 등 다른 2개 조합으로 대상이 될 수 있으니 전 축을 함께 확인하세요.",
          ];

  return {
    trackId: "oegam",
    trackTitle: TRACK_MAP.oegam.title,
    verdict,
    verdictLabel: VERDICT_META[verdict].label,
    headline,
    summary,
    errors: [],
    criteria,
    statutes: [
      "주식회사 등의 외부감사에 관한 법률 제4조·제6조제6항·제8조·제10조·제11조·제42조·제47조 (시행 2025-04-01)",
      "주식회사 등의 외부감사에 관한 법률 시행령 제4조·제5조·제8조·제9조 (시행 2026-05-26)",
      "공인회계사법 제21조제2항 (감사인 직무제한·독립성)",
    ],
    deadlines,
    sanctions,
    notes,
    checklist,
    contactUrl: buildContactUrl("oegam"),
    asOfDate: AS_OF_DATE,
  };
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

  const includedInNationalVerification = Boolean(input.includedInNationalVerification);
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

  const natProj = pNatProj.value ?? 0;
  const natOrg = pNatOrg.value ?? natProj;
  const locProj = pLocProj.value ?? 0;
  const locOrg = pLocOrg.value ?? locProj;
  const contractMan = pContract.value;

  if (recipientType === "local_gov") {
    return {
      trackId: "subsidy",
      trackTitle: TRACK_MAP.subsidy.title,
      verdict: VERDICT.NOT_REQUIRED,
      verdictLabel: VERDICT_META[VERDICT.NOT_REQUIRED].label,
      headline: "지방자치단체는 외부 정산검증 및 특정사업자 회계감사 제외 대상입니다.",
      summary:
        "보조사업자 또는 간접보조사업자가 지방자치단체인 경우 정산보고서 외부 검증(보조금법 §27②·지방보조금법 §17②)과 특정사업자 회계감사(보조금법 §27조의2①·지방보조금법 §18①)에서 제외됩니다.",
      errors: [],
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
        "지방자치단체 보조금 관리에 관한 법률 제17조·제18조 (시행 2026-10-20)",
      ],
      deadlines: [
        "지방자치단체 국고보조사업 실적보고서 제출: 사유 발생일부터 3개월 이내(보조금령 §12① 괄호)",
      ],
      sanctions: [
        "기한 초과 제출 시 차기 최초 교부 보조금 삭감(3개월↑ 10% · 6개월↑ 20% · 12개월↑ 50% 이내, 보조금령 §12③)",
      ],
      notes: [
        "지자체가 민간 간접보조사업자에게 재교부한 사업은 하위 간접보조사업자 기준으로 검증·감사 의무가 별도 적용됩니다.",
      ],
      checklist: [
        "e나라도움·보탬e 실적보고서 및 재원별 정산보고서를 3개월 기한 내 제출하세요.",
        "민간 간접보조사업자(국고 1억↑·지방 3억↑)의 정산검증보고서 첨부 여부를 감독하세요.",
        "예산절감액·집행잔액·발생이자 처리 기준(보조금법 §31)을 확인하세요.",
      ],
      contactUrl: buildContactUrl("subsidy"),
      asOfDate: AS_OF_DATE,
    };
  }

  const natVerify = natProj >= 1;
  const natAuditRaw = natOrg >= 10;
  const locVerifyRaw = locProj >= 3;
  const locVerify = locVerifyRaw && !includedInNationalVerification;
  const locAuditRaw = locOrg >= 10;

  const auditRaw = natAuditRaw || locAuditRaw;
  const auditActive = auditRaw && !priorSpecificAuditSubmitted && !otherLawAudited;
  const auditConditional = auditRaw && (priorSpecificAuditSubmitted || otherLawAudited);

  const criteria = [
    {
      name: "사업별 국고보조금 정산보고서 검증",
      input: fmtEok(natProj),
      threshold: "1억 원 이상",
      status: natVerify ? "met" : isApproaching(natProj, 1) ? "approaching" : "unmet",
      statusLabel: natVerify ? "충족" : isApproaching(natProj, 1) ? "임박" : "미충족",
      cite: "보조금법 §27② · 영 §12조의2②",
    },
    {
      name: "기관 합산 국고보조금 회계감사 (특정사업자)",
      input: fmtEok(natOrg),
      threshold: "10억 원 이상",
      status: natAuditRaw
        ? priorSpecificAuditSubmitted || otherLawAudited
          ? "conditional"
          : "met"
        : isApproaching(natOrg, 10)
          ? "approaching"
          : "unmet",
      statusLabel: natAuditRaw
        ? priorSpecificAuditSubmitted
          ? "생략가능"
          : otherLawAudited
            ? "타법갈음"
            : "충족"
        : isApproaching(natOrg, 10)
          ? "임박"
          : "미충족",
      cite: "보조금법 §27조의2 · 영 §12조의3",
    },
    {
      name: "사업별 지방보조금 정산보고서 검증",
      input: fmtEok(locProj),
      threshold: "3억 원 이상",
      status: locVerify
        ? "met"
        : locVerifyRaw && includedInNationalVerification
          ? "excluded"
          : isApproaching(locProj, 3)
            ? "approaching"
            : "unmet",
      statusLabel: locVerify
        ? "충족"
        : locVerifyRaw && includedInNationalVerification
          ? "중복제외"
          : isApproaching(locProj, 3)
            ? "임박"
            : "미충족",
      cite: "지방보조금법 §17② · 영 §10",
    },
    {
      name: "기관 합산 지방보조금 회계감사 (특정지방보조사업자)",
      input: fmtEok(locOrg),
      threshold: "10억 원 이상",
      status: locAuditRaw
        ? priorSpecificAuditSubmitted || otherLawAudited
          ? "conditional"
          : "met"
        : isApproaching(locOrg, 10)
          ? "approaching"
          : "unmet",
      statusLabel: locAuditRaw
        ? priorSpecificAuditSubmitted
          ? "생략가능"
          : otherLawAudited
            ? "타법갈음"
            : "충족"
        : isApproaching(locOrg, 10)
          ? "임박"
          : "미충족",
      cite: "지방보조금법 §18 · 영 §11",
    },
  ];

  if (contractMan !== null) {
    criteria.push({
      name: "단일 물품·용역 계약 나라장터·조달 위탁",
      input: fmtMan(contractMan),
      threshold: "추정가격 2,000만 원 초과",
      status: contractMan > 2000 ? "met" : isApproaching(contractMan, 2000) ? "approaching" : "unmet",
      statusLabel: contractMan > 2000 ? "의무" : isApproaching(contractMan, 2000) ? "임박" : "자체계약",
      cite: "국고보조금 통합관리지침 §21③1호",
    });
  }

  const activeDuties = [];
  if (natVerify) activeDuties.push("국고보조금 정산보고서 검증");
  if (locVerify) activeDuties.push("지방보조금 정산보고서 검증");
  if (natAuditRaw && auditActive) activeDuties.push("국고 특정사업자 회계감사");
  if (locAuditRaw && auditActive) activeDuties.push("지방 특정지방보조사업자 회계감사");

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
    headline = `${activeDuties.join(" · ")} 의무 대상입니다.`;
    summary = "외부감사법 제2조제7호에 따른 감사인(회계법인 또는 공인회계사 감사반)의 검증 또는 회계감사를 받아 기한 내 제출해야 합니다.";
    if (auditConditional) {
      summary += priorSpecificAuditSubmitted
        ? " 다만 2년 이상 계속 교부·직전 연도 감사보고서 제출 요건을 충족하면 당해 연도 특정사업자 회계감사보고서 제출을 생략할 수 있습니다(§27조의2① 단서·지방보조금법 §18① 단서)."
        : " 다만 타법(외감법 등)에 따른 회계감사보고서에 보조사업 감사의견을 포함해 제출하는 경우 특정사업자 감사보고서를 갈음할 수 있습니다(§27조의2②·지방보조금법 §18②).";
    }
  } else if (auditConditional || (locVerifyRaw && includedInNationalVerification)) {
    verdict = VERDICT.CONDITIONAL;
    headline = "특례(타법 감사 갈음·직전 연도 제출 생략·중복 검증 제외) 요건 확인이 필요합니다.";
    summary = auditConditional
      ? priorSpecificAuditSubmitted
        ? "기관 합산 보조금 10억 원 이상 특정사업자이나, 2년 이상 계속 교부 및 직전 회계연도 감사보고서 제출 요건을 충족하는 경우에 한해 당해 연도 회계감사보고서 제출을 생략할 수 있습니다."
        : "기관 합산 보조금 10억 원 이상 특정사업자이나, 다른 법률에 따른 회계감사보고서에 해당 보조사업에 관한 감사의견을 포함해 제출하면 갈음할 수 있습니다(보조금법 §27조의2②·지방보조금법 §18②)."
      : "지방보조금 3억 원 이상이나 국고보조금 정산보고서 검증 대상 사업에 이미 포함된 경우 중복 검증이 면제됩니다(지방보조금법 §17② 단서).";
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

  const notes = [
    "소관 부처: 국고보조금 법령 및 국고보조금 통합관리지침은 기획예산처 소관이며(2026-05-20 발령 제2026-108호), 지방보조금은 행정안전부·소관 지자체 기준을 따릅니다.",
    "조달·나라장터 위탁 기준: 추정가격 2,000만 원 초과 물품·용역(건설공사 2억·전문공사 1억·기타공사 8천만 초과)은 조달청·지자체 위탁 또는 나라장터(G2B)로 계약하고 계약일로부터 15일 내 보조금시스템에 등록해야 합니다(통합관리지침 §21②③⑤).",
  ];
  if (recipientType === "public_corp") {
    notes.push(
      "공기업·준정부기관·지방공기업은 기획예산처장관 고시 기준에 따라 결산서·회계감사보고서로 정산검증을 갈음할 수 있는지 교부기관에 사전 확인하세요(보조금령 §12조의2② 단서)."
    );
  }
  if (natAuditRaw || locAuditRaw) {
    notes.push(
      "다른 법률(외감법 등) 또는 지자체 조례에 따른 위탁감사·회계감사보고서로 갈음하려면 해당 감사보고서에 보조사업에 관한 감사의견이 반드시 포함되어야 합니다(보조금법 §27조의2②·지방보조금법 §18②)."
    );
  }

  const deadlines = [
    "실적보고서·정산보고서(정산검증보고서 첨부): 사업 완료·폐지·회계연도 종료일부터 2개월 이내 제출(보조금령 §12① · 지방보조금령 §9①)",
    "특정사업자 감사인 선임: 보조금 교부결정 통지일부터 3개월 이내(보조금령 §12조의3① · 지방보조금령 §11①)",
    "특정사업자 회계감사보고서 제출: 회계연도 종료일부터 4개월 이내(보조금령 §12조의3② · 지방보조금령 §11④)",
  ];

  const sanctions = [
    "실적·정산보고서 지연 제출 시 차기 최초 교부 보조금 삭감: 3개월 이상 10% 이하 · 6개월 이상 20% 이하 · 12개월 이상 50% 이하(보조금법 §27③·영 §12③, 지방보조금법 §17③·영 §9④)",
    "사전승인 없는 비목 변경·사업기간 외 집행·부가세 환급분 미반납·자부담 비율 미달·이해관계자 거래는 정산 불인정 및 환수 대상(통합관리지침 §21·§26)",
  ];

  const checklist = [
    "e나라도움(국고) 또는 보탬e(지방) 재원별 집행내역과 전용계좌 잔액·발생이자를 월별 대사하세요.",
    "과세사업자는 환급 가능한 부가가치세를 사업비에서 제외하고, 사전승인 항목(비목 변경·이월·3천만 원↑ 기자재)의 공문을 보관하세요.",
    "추정가격 2,000만 원 초과 물품·용역 계약은 나라장터(G2B)·조달 위탁 절차를 준수하고 15일 내 시스템에 등록하세요.",
    verdict === VERDICT.REQUIRED || verdict === VERDICT.CONDITIONAL
      ? "회계법인 또는 공인회계사 감사반을 조기 선정해 정산검증(2개월 내) 및 특정사업자 감사(교부결정 3개월 내 선임·종료 후 4개월 내 제출) 일정을 맞추세요."
      : "발주처 개별 운영지침(단가 한도·증빙 서류)에 따라 사업 종료 후 2개월 이내 실적보고서를 제출하세요.",
  ];

  return {
    trackId: "subsidy",
    trackTitle: TRACK_MAP.subsidy.title,
    verdict,
    verdictLabel: VERDICT_META[verdict].label,
    headline,
    summary,
    errors: [],
    criteria,
    statutes: [
      "보조금 관리에 관한 법률 제27조·제27조의2 (시행 2026-06-02) · 시행령 제12조·제12조의2·제12조의3 (시행 2026-12-03)",
      "지방자치단체 보조금 관리에 관한 법률 제17조·제18조 (시행 2026-10-20) · 시행령 제9조·제10조·제11조 (시행 2026-11-17)",
      "기획예산처 국고보조금 통합관리지침 제21조·제26조~제28조 (발령 2026-108, 시행 2026-05-20)",
    ],
    deadlines,
    sanctions,
    notes,
    checklist,
    contactUrl: buildContactUrl("subsidy"),
    asOfDate: AS_OF_DATE,
  };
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
  const over5pctStock = Boolean(input.over5pctStock);

  const allBlank =
    pPrevBook.value === null &&
    pPrevEval.value === null &&
    pPrevRev.value === null &&
    pPrevContrib.value === null &&
    pCurrAssets.value === null &&
    pCurrSum.value === null;

  if (entityType !== "school_univ" && allBlank && !over5pctStock) {
    return invalidResult("nonprofit", [
      "직전 또는 당기 총자산·수입금액·출연재산가액 중 1개 이상을 입력해 주세요.",
    ]);
  }

  const prevBook = pPrevBook.value ?? 0;
  const prevEval = pPrevEval.value;
  const effPrevAssets = Math.max(prevBook, prevEval ?? 0);
  const evalHigher = prevEval !== null && prevEval > prevBook;
  const prevRev = pPrevRev.value ?? 0;
  const prevContrib = pPrevContrib.value ?? 0;
  const prevSum = prevRev + prevContrib;

  const effCurrAssets = pCurrAssets.value ?? effPrevAssets;
  const effCurrSum = pCurrSum.value ?? prevSum;

  const isExemptSectorFromTaxLawAudit =
    (entityType === "school_k12" || entityType === "religious") && !over5pctStock;

  const auditByAsset = effPrevAssets >= 100;
  const auditBySum = prevSum >= 50;
  const auditByContrib = prevContrib >= 20;

  const taxLawAuditRequired =
    !isExemptSectorFromTaxLawAudit &&
    (auditByAsset || auditBySum || auditByContrib || over5pctStock);
  const univAuditRequired = entityType === "school_univ";
  const auditRequired = univAuditRequired || taxLawAuditRequired;

  const auditApproaching =
    !auditRequired &&
    !isExemptSectorFromTaxLawAudit &&
    (isApproaching(effPrevAssets, 100) ||
      isApproaching(prevSum, 50) ||
      isApproaching(prevContrib, 20));

  const taxCheckSizeMet = effCurrAssets >= 5 || effCurrSum >= 3;
  const taxCheckRequired = taxCheckSizeMet && !unspecifiedDonors && !baiAudited;

  const disclosureExempt = entityType === "religious" && !over5pctStock;
  const disclosureFormat = disclosureExempt
    ? "제외"
    : effCurrAssets >= 5 || effCurrSum >= 3 || over5pctStock
      ? "표준서식"
      : "간편서식";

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
  } else if (isExemptSectorFromTaxLawAudit) {
    criteria.push({
      name: "상증세법 공익법인 외부감사 업종 특례",
      input: entityType === "religious" ? "종교단체" : "초·중·고·유치원 학교법인",
      threshold: "상증세법 외부감사 제외 (주식 5% 초과 출연 제외)",
      status: "excluded",
      statusLabel: "제외",
      cite: "상증령 §43④ · §12 1·2호",
    });
  } else {
    criteria.push(
      {
        name: "외부감사 — 직전 총자산 (부동산 평가액 비교)",
        input: fmtEok(effPrevAssets) + (evalHigher ? " (평가액 적용)" : ""),
        threshold: "100억 원 이상",
        status: auditByAsset
          ? "met"
          : isApproaching(effPrevAssets, 100)
            ? "approaching"
            : "unmet",
        statusLabel: auditByAsset
          ? "충족"
          : isApproaching(effPrevAssets, 100)
            ? "임박"
            : "미충족",
        cite: "상증법 §50③ · 영 §43③1호",
      },
      {
        name: "외부감사 — 직전 (수입금액 + 출연재산)",
        input: fmtEok(prevSum),
        threshold: "50억 원 이상",
        status: auditBySum ? "met" : isApproaching(prevSum, 50) ? "approaching" : "unmet",
        statusLabel: auditBySum ? "충족" : isApproaching(prevSum, 50) ? "임박" : "미충족",
        cite: "상증령 §43③2호",
      },
      {
        name: "외부감사 — 직전 출연재산가액",
        input: fmtEok(prevContrib),
        threshold: "20억 원 이상",
        status: auditByContrib
          ? "met"
          : isApproaching(prevContrib, 20)
            ? "approaching"
            : "unmet",
        statusLabel: auditByContrib ? "충족" : isApproaching(prevContrib, 20) ? "임박" : "미충족",
        cite: "상증령 §43③3호",
      }
    );
  }

  criteria.push(
    {
      name: "외부전문가 세무확인 (독립 전문가 2명 이상)",
      input: `당기 자산 ${fmtEok(effCurrAssets)} · 수입+출연 ${fmtEok(effCurrSum)}`,
      threshold: "총자산 5억↑ 또는 (수입+출연) 3억↑",
      status: taxCheckRequired ? "met" : taxCheckSizeMet ? "excluded" : "unmet",
      statusLabel: taxCheckRequired
        ? "의무"
        : taxCheckSizeMet
          ? "특례제외"
          : "미해당",
      cite: "상증법 §50①② · 영 §43②",
    },
    {
      name: "국세청 홈택스 결산서류등 공시",
      input: disclosureExempt ? "종교단체(제외)" : `${disclosureFormat} 공시 대상`,
      threshold: "종교단체 제외 모든 공익법인 (4개월 내)",
      status: disclosureExempt ? "excluded" : "met",
      statusLabel: disclosureExempt ? "제외" : disclosureFormat,
      cite: "상증법 §50조의3 · 영 §43조의5",
    }
  );

  let verdict = VERDICT.NOT_REQUIRED;
  let headline = "";
  let summary = "";

  if (auditRequired) {
    verdict = VERDICT.REQUIRED;
    headline = univAuditRequired
      ? "사립학교법상 외부회계감사 의무 대상입니다."
      : "공익법인 외부회계감사 의무 대상입니다.";
    summary = univAuditRequired
      ? "대학교육기관을 설치·경영하는 학교법인은 규모와 무관하게 외부감사인(회계법인·감사반)의 외부감사보고서를 결산서에 첨부해야 합니다(사립학교법 §31④)."
      : over5pctStock && !auditByAsset && !auditBySum && !auditByContrib
        ? "내국법인 의결권 주식 5% 초과 출연 공익법인(상증령 §41조의2⑥)은 규모·업종 제외 특례가 배제되어 외부회계감사 의무가 적용됩니다."
        : "직전 사업연도 총자산 100억 원↑, (수입+출연재산) 50억 원↑, 또는 출연재산 20억 원↑ 기준을 충족해 외감법상 감사인(회계법인·감사반)의 외부감사를 받아야 합니다.";
    if (evalHigher) {
      summary += " 보유 부동산의 상증세법 평가액이 장부가액보다 커 평가액 기준으로 산정했습니다(상증령 §43③1호).";
    }
  } else if (auditApproaching) {
    verdict = VERDICT.APPROACHING;
    headline = "공익법인 외부회계감사 문턱(85~99%)에 근접했습니다.";
    summary =
      "직전 수치 기준 외부감사 문턱(총자산 100억·수입+출연 50억·출연 20억) 직전 구간입니다. 특히 보유 토지·건물의 공시지가 상승분 반영 시 100억을 넘을 수 있으니 사전 점검하세요." +
      (taxCheckRequired ? " 현재 외부전문가 세무확인(2명↑) 및 결산서류 표준서식 공시는 의무 대상입니다." : "");
  } else if (taxCheckRequired) {
    verdict = VERDICT.CONDITIONAL;
    headline = "외부회계감사 미해당 · 외부전문가 세무확인(2명↑) 및 결산공시 의무 대상입니다.";
    summary =
      "외부회계감사 기준에는 해당하지 않으나, 당기 총자산 5억 원↑ 또는 (수입+출연재산) 3억 원↑으로 독립된 외부전문가 2명 이상의 세무확인 보고 및 홈택스 표준서식 결산공시가 필요합니다.";
  } else {
    verdict = VERDICT.NOT_REQUIRED;
    headline =
      entityType === "school_k12"
        ? "상증세법 외부감사 제외 · 사립학교법 내부감사 및 결산공시 대상입니다."
        : "외부회계감사 및 외부전문가 세무확인 의무 기준 미만입니다.";
    summary = disclosureExempt
      ? "종교단체(내국법인 주식 5% 초과 출연 제외)는 상증세법상 외부회계감사 및 홈택스 결산공시 대상에서 제외됩니다."
      : "외부회계감사·세무확인 의무는 없으나, 홈택스 간편서식 결산서류 공시(종료일 후 4개월 이내) 대상 여부를 확인하세요.";
  }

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
      "사립대학 주기적 지정·감리: 4년 자유선임 후 연속 2년 교육부장관 지정감사(지정 다음 해 동일감사인 선임 금지, §31⑤⑥) 및 교육부장관 외부감사보고서 감리(§31조의2)가 적용됩니다."
    );
  } else if (entityType === "school_k12") {
    notes.push(
      "초·중·고·유치원 학교법인: 사립학교법 §31①④에 따라 학교법인 내부 감사 전원이 서명·날인한 감사보고서를 첨부해 회계연도 종료 후 3개월 이내 관할청 보고 및 홈페이지 1년간 공시가 필요합니다."
    );
  }
  if (effPrevAssets >= 1000 && !univAuditRequired && !isExemptSectorFromTaxLawAudit) {
    notes.push(
      "공익법인 주기적 감사인 지정(상증법 §50④ · 영 §43조의2): 총자산 1,000억 원 이상 공익법인은 연속 4년 자유감사 후 2년 지정감사 대상이 될 수 있습니다."
    );
  }

  const deadlines = [];
  if (entityType === "school_univ" || entityType === "school_k12") {
    deadlines.push(
      "사립학교법인 결산 보고·홈페이지 공시: 회계연도 종료 후 3개월 이내(사립학교법 시행령 §14①⑤, 2월 결산 기준 5월 31일)"
    );
  }
  if (entityType === "welfare") {
    deadlines.push(
      "사회복지법인 지자체 결산보고서 제출: 다음 연도 3월 31일까지(사회복지법인 및 사회복지시설 재무·회계 규칙 §19①)"
    );
  }
  deadlines.push(
    "공익법인 외부감사보고서 제출 · 외부전문가 세무확인 보고 · 홈택스 결산서류 공시: 사업연도 종료일부터 4개월 이내(12월 결산 기준 4월 30일, 상증법 §50조의3① · 영 §43⑥⑦)"
  );

  const sanctions = [
    "외부감사·세무확인·장부 작성 미이행: (수입금액 + 출연재산가액) × 0.07% 가산세(세무확인 미보고 최소 100만 원, 상증법 §78⑤)",
    "홈택스 결산서류 공시 시정요구(1개월) 불응: 해당 연도 말 자산총액 × 0.5% 가산세(상증법 §78⑪)",
    "출연재산 3년 미사용 증여세, 운용소득 80%·매각대금 연차별 미달 10% 가산세, 전용계좌 미사용 0.5% 가산세(상증법 §48·§78⑨⑩)",
  ];

  const checklist = [
    "보유 부동산의 기준시가·공시지가를 확인해 장부가액보다 크다면 상증법 평가액으로 총자산 문턱을 재산정하세요.",
    auditRequired
      ? "회계법인 또는 공인회계사 감사반을 선임해 결산 기한(공익법인 4개월·사학 3개월) 내 외부감사보고서를 발급받으세요."
      : "당기 출연재산 급증이나 공시가격 상승으로 차기 외부감사 기준(100억/50억/20억)을 넘지 않는지 사전 점검하세요.",
    taxCheckRequired
      ? "이해관계가 없는 독립 외부전문가 2명 이상(상증령 §43①)을 선임해 4개월 내 관할 세무서에 세무확인 결과를 보고하세요."
      : "불특정다수 출연(1인 5% 미만) 또는 감사원 검사 예외 해당 시 증빙 자료를 보관하세요.",
    "홈택스 결산서류 공시(종료 후 4개월 내)와 출연재산 운용소득 80% 사용·전용계좌 사용 요건을 함께 점검하세요.",
  ];

  return {
    trackId: "nonprofit",
    trackTitle: TRACK_MAP.nonprofit.title,
    verdict,
    verdictLabel: VERDICT_META[verdict].label,
    headline,
    summary,
    errors: [],
    criteria,
    statutes: [
      "상속세 및 증여세법 제50조·제50조의3·제78조 (시행 2026-01-02) · 시행령 제12조·제43조·제43조의2·제43조의5 (시행 2026-10-01)",
      "사회복지사업법 제23조 (시행 2025-10-02) · 사회복지법인 및 사회복지시설 재무·회계 규칙 제19조·제20조",
      "사립학교법 제31조·제31조의2 (시행 2026-10-02) · 시행령 제14조 (시행 2026-10-02)",
    ],
    deadlines,
    sanctions,
    notes,
    checklist,
    contactUrl: buildContactUrl("nonprofit"),
    asOfDate: AS_OF_DATE,
  };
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

    const book = pBook.value ?? 0;
    const evalVal = pEval.value;
    const effAssets = Math.max(book, evalVal ?? 0);
    evalHigher = evalVal !== null && evalVal > book;
    const rev = pRev.value ?? 0;

    const hitAsset = effAssets >= 100;
    const hitRev = rev >= 10;

    criteria.push(
      {
        name: "출연기관 직전 말 총자산가액 (부동산 평가액 비교)",
        input: fmtEok(effAssets) + (evalHigher ? " (평가액 적용)" : ""),
        threshold: "100억 원 이상",
        status: hitAsset ? "met" : isApproaching(effAssets, 100) ? "approaching" : "unmet",
        statusLabel: hitAsset ? "충족" : isApproaching(effAssets, 100) ? "임박" : "미충족",
        cite: "지방출자출연령 §14조의2 2호가목",
      },
      {
        name: "출연기관 직전 연도 수익금액 (사업수익·영업수익)",
        input: fmtEok(rev),
        threshold: "10억 원 이상",
        status: hitRev ? "met" : isApproaching(rev, 10) ? "approaching" : "unmet",
        statusLabel: hitRev ? "충족" : isApproaching(rev, 10) ? "임박" : "미충족",
        cite: "지방출자출연령 §14조의2 2호나목",
      }
    );

    if (hitAsset || hitRev) {
      verdict = VERDICT.REQUIRED;
      headline = "지방 출연기관 결산 회계감사보고서 첨부 의무 대상입니다.";
      summary =
        "직전 말 총자산 100억 원 이상 또는 직전 연도 수익금액 10억 원 이상에 해당해, 회계연도 종료 후 2개월 내 지자체장 결산서 제출 시 회계감사보고서를 첨부해야 합니다(지방출자출연법 §19 · 시행령 §14조의2)." +
        (evalHigher
          ? " 보유 부동산의 상증세법 평가액이 장부가액보다 커 평가액 기준으로 산정했습니다."
          : "");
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
    const pAssets = parseNonNegativeNumber(input.assets, { label: "자산총액(억 원)" });
    const pLiab = parseNonNegativeNumber(input.liabilities, { label: "부채총액(억 원)" });
    const pRev = parseNonNegativeNumber(input.revenue, { label: "매출액(억 원)" });
    const pEmp = parseNonNegativeNumber(input.employees, {
      allowFloat: false,
      label: "종업원 수(명)",
    });
    const errors = [pAssets, pLiab, pRev, pEmp].filter((x) => !x.ok).map((x) => x.error);
    if (errors.length) return invalidResult("local_entity", errors);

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

    if (singleMet.length > 0 || multiMet.length >= 2) {
      verdict = VERDICT.REQUIRED;
      headline = "지방 출자기관 결산 회계감사보고서 첨부 의무 대상입니다.";
      summary =
        "출자기관에 준용되는 외부감사법 시행령 제5조제1항 기준을 충족하여, 결산서 제출 시 회계감사보고서를 첨부해야 합니다(지방출자출연법 §19 · 시행령 §14조의2 1호).";
    } else if (multiMissing.length > 0 && multiMet.length + multiMissing.length >= 2) {
      verdict = VERDICT.CONDITIONAL;
      headline = "출자기관 미입력 항목 확인 후 의무 여부가 확정됩니다.";
      summary = `외감법 시행령 §5① 4축 중 현재 ${multiMet.length}개 충족 상태이며, 미입력 항목을 채워야 2개 이상 충족 여부가 확정됩니다.`;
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

  let contractGuide =
    "감사보수 추정가격 2,000만 원 이하(부가세 별도)는 1인 견적 수의계약이 가능합니다(지방계약법 시행령 §30①2호, 여성·장애인·청년창업·사회적기업 등 특례는 5,000만 원 이하).";
  if (estimatedFee !== null) {
    let methodLabel = "";
    let status = "met";
    if (estimatedFee <= 2000) {
      methodLabel = "1인 수의 가능";
      contractGuide = `입력 추정가격 ${fmtMan(estimatedFee)}(부가세 별도)은 2,000만 원 이하로 1인 견적 수의계약이 가능합니다(지방계약령 §30①2호).`;
    } else if (estimatedFee <= 5000) {
      methodLabel = "2인 이상 전자견적";
      status = "conditional";
      contractGuide = `입력 추정가격 ${fmtMan(estimatedFee)}(부가세 별도)은 2,000만 원 초과~5,000만 원 이하로 지정정보처리장치(나라장터 등) 2인 이상 견적 대상입니다(지방계약령 §25①5호·§30①②).`;
    } else {
      methodLabel = "경쟁입찰";
      status = "conditional";
      contractGuide = `입력 추정가격 ${fmtMan(estimatedFee)}(부가세 별도)은 5,000만 원 초과로 일반·제한·협상 경쟁입찰 대상입니다(지방계약령 §13~§43).`;
    }
    criteria.push({
      name: "감사 용역 계약 방식 (지방계약법 준용)",
      input: fmtMan(estimatedFee) + " (부가세 별도)",
      threshold: "2,000만 원 이하 1인 수의",
      status,
      statusLabel: methodLabel,
      cite: "지방출자출연령 §12① · 지방계약령 §30①2호",
    });
  }

  return {
    trackId: "local_entity",
    trackTitle: TRACK_MAP.local_entity.title,
    verdict,
    verdictLabel: VERDICT_META[verdict].label,
    headline,
    summary,
    errors: [],
    criteria,
    statutes: [
      "지방자치단체 출자·출연 기관의 운영에 관한 법률 제19조(결산)·제20조(재정 지원) (시행 2026-10-20)",
      "지방자치단체 출자·출연 기관의 운영에 관한 법률 시행령 제12조·제14조의2·제15조 (시행 2024-02-06)",
      "지방자치단체를 당사자로 하는 계약에 관한 법률 시행령 제25조·제30조제1항제2호 (시행 2026-11-24)",
    ],
    deadlines: [
      "결산 완료 및 지자체장 결산서(회계감사보고서 첨부) 제출: 매 회계연도 종료 후 2개월 이내(12월 결산 기준 다음 해 2월 말, 법 §19)",
      "실무 감사인 선임 권장 시점: 2월 말 결산 마감 역산 시 전년도 11월 ~ 당해 1월 중순",
    ],
    sanctions: [
      "결산서·회계감사보고서 미첨부·지연 시 지자체 경영실적평가 감점, 시정명령·감사 지적 및 재정지원 제약(법 §20·§24·§28)",
      "출자·출연·보조금 별도계좌 미사용(시행령 §15) 및 대행사업비 미정산(§16)은 지자체 지도·감독 지적 사유",
    ],
    notes: [
      contractGuide,
      "감사인 자격: 지방출자출연법 제19조 후단은 외감법 제2조제7호 감사인을 규정하므로 회계법인뿐 아니라 공인회계사 감사반도 법령상 수임 자격이 있습니다(단 개별 공고·RFP의 자체 제한 여부 확인).",
      "출연기관 부동산 평가액 주의: 총자산 100억 원 판정 시 보유 부동산은 장부가액과 상증세법(§60·§61·§66) 평가액 중 큰 금액을 적용합니다(시행령 §14조의2 2호가목).",
    ],
    checklist: [
      "출연금·보조금·지자체 대행사업비의 별도 계좌(시행령 §15) 및 이월 승인서·반납 부채 계상을 결산 전 점검하세요.",
      "보유 부동산의 공시가격·상증법 평가액을 확인해 출연기관 자산 100억 원 문턱 초과 여부를 재확인하세요.",
      "추정가격 2,000만 원 이하 여부와 개별 계약규정을 확인해 1인 견적 수의 또는 전자견적 발주 일정을 잡으세요.",
      "회계연도 종료 후 2개월 이내(2월 말) 지자체장 제출 기한에 맞춰 감사인 선임과 결산 자료 제공을 조기 착수하세요.",
    ],
    contactUrl: buildContactUrl("local_entity"),
    asOfDate: AS_OF_DATE,
  };
}

/**
 * 5. 집합건물 관리단 법정 회계감사 (집합건물법 §26조의2·§66 · 시행령 §6조의2~§6조의4)
 */
export function evaluateJiphap(input = {}) {
  const excludedBuilding = input.excludedBuilding ?? "none";
  if (!["none", "mandatory_apt", "large_store"].includes(excludedBuilding)) {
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
    return {
      trackId: "jiphap",
      trackTitle: TRACK_MAP.jiphap.title,
      verdict: VERDICT.NOT_REQUIRED,
      verdictLabel: VERDICT_META[VERDICT.NOT_REQUIRED].label,
      headline: "집합건물법 회계감사 적용 제외 건물입니다.",
      summary:
        excludedBuilding === "mandatory_apt"
          ? "공동주택관리법상 의무관리대상 공동주택·임대주택은 집합건물법 제26조의2 회계감사 적용 제외 대상입니다(§26조의2⑦). 「공동주택(아파트)」 탭에서 의무를 확인하세요."
          : "유통산업발전법에 따라 대규모점포등관리자가 신고된 대규모점포·준대규모점포는 집합건물법 제26조의2 적용 제외 대상입니다(§26조의2⑦).",
      errors: [],
      criteria: [
        {
          name: "집합건물법 적용 제외 건물 여부",
          input:
            excludedBuilding === "mandatory_apt"
              ? "의무관리대상 공동주택·임대주택"
              : "대규모점포·준대규모점포(신고 완료)",
          threshold: "타법 적용 건물 제외",
          status: "excluded",
          statusLabel: "제외",
          cite: "집합건물법 §26조의2⑦",
        },
      ],
      statutes: [
        "집합건물의 소유 및 관리에 관한 법률 제26조의2제7항 (시행 2023-09-29)",
      ],
      deadlines: [
        excludedBuilding === "mandatory_apt"
          ? "공동주택관리법 제26조(종료 후 9개월 이내 감사·완료 후 1개월 내 K-apt 공개) 일정을 따릅니다."
          : "유통산업발전법상 대규모점포등관리자 회계감사 규정을 별도 확인하세요.",
      ],
      sanctions: ["주상복합 등에서 아파트와 분리 운영되는 오피스텔·상가 관리단은 별도로 집합건물법이 적용될 수 있습니다."],
      notes: ["주상복합 단지는 공동주택 부분(공동주택관리법)과 상가·오피스텔 관리단(집합건물법)의 분리 관리 여부를 확인하세요."],
      checklist: [
        "건축물대장 및 관리단·입대의 분리 운영 여부를 확인하세요.",
        excludedBuilding === "mandatory_apt"
          ? "상단 탭에서 「공동주택(아파트)」 진단을 바로 실행하세요."
          : "대규모점포등관리자 신고필증 및 유통산업발전법상 회계감사 의무를 점검하세요.",
      ],
      contactUrl: buildContactUrl("jiphap"),
      asOfDate: AS_OF_DATE,
    };
  }

  if (pUnits.value === null) {
    return invalidResult("jiphap", ["전유부분 수(호실 수)를 입력해 주세요."]);
  }
  if (pFee.value === null && pReserve.value === null) {
    return invalidResult("jiphap", ["직전 연도 징수 관리비(사용료 포함) 또는 수선적립금을 입력해 주세요."]);
  }

  const units = pUnits.value;
  const fee = pFee.value ?? 0;
  const reserve = pReserve.value ?? 0;

  const hit3 = fee >= 3 || reserve >= 3;
  const hit1 = fee >= 1 || reserve >= 1;
  const near3 = isApproaching(fee, 3) || isApproaching(reserve, 3);
  const near1 = isApproaching(fee, 1) || isApproaching(reserve, 1);

  const amountThreshold = units >= 50 && units < 150 && unAudited3Years ? 1 : 3;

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
      status:
        fee >= amountThreshold
          ? "met"
          : isApproaching(fee, amountThreshold)
            ? "approaching"
            : "unmet",
      statusLabel:
        fee >= amountThreshold
          ? "충족"
          : isApproaching(fee, amountThreshold)
            ? "임박"
            : "미충족",
      cite: units >= 150 ? "집합건물령 §6조의2①1호" : "집합건물령 §6조의2②",
    },
    {
      name: "직전 연도 말 수선적립금 잔액",
      input: fmtEok(reserve),
      threshold: `${amountThreshold}억 원 이상 (관리비와 각각 비교)`,
      status:
        reserve >= amountThreshold
          ? "met"
          : isApproaching(reserve, amountThreshold)
            ? "approaching"
            : "unmet",
      statusLabel:
        reserve >= amountThreshold
          ? "충족"
          : isApproaching(reserve, amountThreshold)
            ? "임박"
            : "미충족",
      cite: units >= 150 ? "집합건물령 §6조의2①2호" : "집합건물령 §6조의2②",
    },
  ];

  let verdict = VERDICT.NOT_REQUIRED;
  let headline = "";
  let summary = "";

  if (units >= 150) {
    if (hit3) {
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
    const eligible = hit3 || (unAudited3Years && hit1);
    if (eligible) {
      if (ownerRequestOneFifth) {
        verdict = VERDICT.REQUIRED;
        headline = "구분소유자 1/5 이상 연서 요구로 회계감사 의무가 확정되었습니다.";
        summary =
          "50~149개 집합건물 금액 요건을 충족하고 구분소유자 1/5 이상(점유자 대리 연서 포함)이 요구하였으므로 법정 회계감사를 실시해야 합니다(법 §26조의2③).";
      } else {
        verdict = VERDICT.CONDITIONAL;
        headline = "구분소유자 1/5 이상 연서 요구 시 회계감사 의무가 발생합니다.";
        summary = unAudited3Years && !hit3
          ? "전유부분 50~149개 및 직전 연도 포함 3년 이상 미수감 + 관리비 또는 수선적립금 1억 원 이상에 해당해, 구분소유자 1/5 이상(점유자 대리 연서 가능) 연서 요구 시 의무가 발생합니다."
          : "전유부분 50~149개 및 관리비 또는 수선적립금 3억 원 이상에 해당해, 구분소유자 1/5 이상(점유자 대리 연서 가능) 연서 요구 시 의무가 발생합니다.";
      }
    } else if (
      near3 ||
      (unAudited3Years && near1) ||
      (isApproaching(units, 150) && (hit3 || near3))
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
    if (isApproaching(units, 50) && (hit3 || near3)) {
      verdict = VERDICT.APPROACHING;
      headline = "전유부분 50개 문턱에 근접했습니다.";
      summary = "건축물대장상 전유부분 분할·합병 여부로 50개 이상이 되면 관리인 선임신고 및 요구감사 대상이 될 수 있습니다.";
    } else {
      verdict = VERDICT.NOT_REQUIRED;
      headline = "전유부분 50개 미만으로 법정 회계감사 의무 대상이 아닙니다.";
      summary = "집합건물법 제26조의2 법정 회계감사 대상은 전유부분 50개 이상부터 적용됩니다. 다만 관리인의 회계장부 작성·보관 및 연 1회 사무보고 의무(법 §26)는 유지됩니다.";
    }
  }

  const notes = [
    "금액 기준 주의: 시행령 §6조의2①은 '관리비(전기·수도 등 사용료 포함) 3억 원 이상' 또는 '수선적립금 3억 원 이상' 각각 판단하며, 두 항목의 합계가 아닙니다. 순수 일반관리비만 보고 사용료를 빼먹지 않도록 유의하세요.",
    "면제 결의 가능 여부: 150개 이상 의무 건물은 관리단집회에서 구분소유자 2/3 이상 및 의결권 2/3 이상 이중 결의로 해당 연도에 한해 면제할 수 있습니다(법 §26조의2① 단서, 점유자 참석·의결 가능 §26조의2②).",
    hasManagementCommittee
      ? "관리위원회 구성 건물: 감사인 선임 및 소관청·한공회 추천 의뢰 시 반드시 관리위원회의 결의를 거쳐야 합니다(시행령 §6조의3①②)."
      : "관리위원회가 구성된 경우에는 감사인 선임 시 관리위원회 결의가 필수이며(시행령 §6조의3①), 아파트와 달리 K-apt 공시 의무는 없습니다.",
  ];

  const deadlines = [
    "감사인 선임 기한: 회계연도 종료 후 3개월 이내 (12월 결산 기준 다음 해 3월 31일, 시행령 §6조의3①)",
    "회계감사 수감 기한: 회계연도 종료 후 9개월 이내 (12월 결산 기준 다음 해 9월 30일, 시행령 §6조의3③)",
    "감사결과 보고 기한: 감사보고서 수령일부터 1개월 이내 구분소유자·점유자 서면 보고(규약 정함 시 건물 게시·홈페이지 공개 갈음, 시행령 §6조의4)",
  ];

  const sanctions = [
    "회계감사 미실시 · 부정 수감 · 자료열람 방해: 500만 원 이하 과태료 (집합건물법 §66①)",
    "회계감사 결과 미보고 · 거짓 보고 · 지자체 자료제출 명령 위반: 300만 원 이하 과태료 (집합건물법 §66②)",
    "50호↑ 관리인 선임 미신고(§24⑥) · 회계장부/증빙 미작성/미보관 · 열람 거부: 200만 원 이하 과태료 (집합건물법 §66③)",
  ];

  const checklist = [
    "건축물대장 표제부로 정확한 전유부분 수와 공동주택·대규모점포 제외 여부를 확정하세요.",
    "직전 연도 전기료·수도료 등 사용료를 모두 포함한 관리비 징수 총액과 수선적립금 잔액을 대조하세요.",
    verdict === VERDICT.REQUIRED
      ? "회계연도 종료 후 3개월 이내(3월 31일)에 회계법인 또는 공인회계사 감사반을 선임하세요(관리위원회 있으면 결의 필수)."
      : "면제 결의 또는 1/5 연서 요구가 있는 경우 점유자 통지·의결권 산정·의사록 요건을 적법하게 보관하세요.",
    "감사보고서 수령 후 1개월 이내 구분소유자 및 점유자에게 서면 보고(또는 규약상 게시·공개)해 300만 원 과태료를 예방하세요.",
  ];

  return {
    trackId: "jiphap",
    trackTitle: TRACK_MAP.jiphap.title,
    verdict,
    verdictLabel: VERDICT_META[verdict].label,
    headline,
    summary,
    errors: [],
    criteria,
    statutes: [
      "집합건물의 소유 및 관리에 관한 법률 제24조제6항·제26조의2·제66조 (시행 2023-09-29)",
      "집합건물의 소유 및 관리에 관한 법률 시행령 제6조의2·제6조의3·제6조의4 (시행 2023-09-29)",
    ],
    deadlines,
    sanctions,
    notes,
    checklist,
    contactUrl: buildContactUrl("jiphap"),
    asOfDate: AS_OF_DATE,
  };
}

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
      status: recommendRequestOneTenth ? "conditional" : "unmet",
      statusLabel: recommendRequestOneTenth ? "추천의뢰필수" : "자율선정",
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
      headline = "매년 외부회계감사 의무 대상입니다.";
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
      "세대수·시설 요건 또는 입주자등 2/3 동의로 의무관리대상에 전환되면 매년 외부회계감사 의무가 발생하므로 관리규약·장부 체계를 사전 점검하세요.";
  } else {
    verdict = VERDICT.NOT_REQUIRED;
    headline = "비의무관리대상 공동주택으로 법정 회계감사 의무가 없습니다.";
    summary =
      "공동주택관리법 제26조제1항 외부회계감사 의무는 의무관리대상 공동주택에 적용됩니다. 다만 입주자등 동의로 의무관리대상 전환(§2①2호마목) 또는 임의 감사는 가능합니다.";
  }

  const notes = [
    "현행 법령 핵심(2022.6.10 개정 이후): 과거 '300세대 미만은 1/10 요구 시 수감(구 §26②)' 규정은 삭제되었고, 현재는 300세대 미만이라도 의무관리대상 공동주택(150세대↑ 승강기·중앙/지역난방·주상복합·전환단지)이면 매년 의무이며 과반수 서면동의로만 당해 연도 생략할 수 있습니다.",
    "감사인 선정 주체: 관리사무소장이 아니라 반드시 입주자대표회의가 선정합니다(법 §26④). 입주자등 1/10 이상 연서 요구 시 시장·군수·구청장 또는 한국공인회계사회에 추천을 의뢰해 추천받은 자 중에서 선정해야 합니다.",
    "장기수선충당금(사용검사일+1년 경과 달부터 적립) 예치금과 장부 잔액 일치 여부, 잡수입 구분, 소모품비 발생주의 회계처리가 주요 감사 포인트입니다.",
  ];

  const deadlines = [
    "외부회계감사 수감 기한: 매 회계연도 종료 후 9개월 이내 (12월 결산 기준 다음 해 9월 30일, 시행령 §27①)",
    "감사인 제출·공개 기한: 회계감사 완료일부터 1개월 이내 관리주체 제출(영 §27⑥) + 관할 지자체 제출 및 K-apt 공개(법 §26⑥)",
    "관리주체 단지 내 공개 기한: 보고서 수령일부터 1개월 이내 입대의 보고 + 홈페이지·동별 게시판 공개(법 §26③)",
  ];

  const sanctions = [
    "회계감사 미실시 · 부정 수감 · 감사 방해: 1년 이하 징역 또는 1천만 원 이하 벌금 (공동주택관리법 §99 1·1의2호)",
    "감사결과 미보고 · 미제출 · 미공개 · 거짓 공개: 500만 원 이하 과태료 (공동주택관리법 §102③6·6의2호)",
  ];

  const checklist = [
    "감사인 선정 주체가 관리사무소가 아닌 입주자대표회의임을 확인하고 입대의 의결로 회계법인 또는 감사반을 선정하세요.",
    recommendRequestOneTenth
      ? "입주자등 1/10 이상 연서 요구가 있으므로 지자체장 또는 한국공인회계사회에 감사인 추천을 의뢰해 그중에서 선정하세요."
      : "매 회계연도 종료 후 9개월 이내(9월 30일)에 재무제표 4종 회계감사를 완료할 수 있도록 상반기에 일정을 확정하세요.",
    waiverConsent
      ? `생략 동의서에 미수감 사유가 명확히 적혀 있는지(§26⑦)와 ${waiverRule} 충족·보관(§26⑧) 여부를 재점검하세요.`
      : "감사 완료 후 1개월 내 감사인의 지자체 제출·K-apt 공개 및 관리주체의 입대의 보고·단지 게시까지 마감 일정을 확인하세요.",
    "장기수선충당금 예치금 잔액 대사, 관리규약상 잡수입 용도 구분, 도급비 4대보험·퇴직급여 정산 내역을 사전 정리하세요.",
  ];

  return {
    trackId: "apt",
    trackTitle: TRACK_MAP.apt.title,
    verdict,
    verdictLabel: VERDICT_META[verdict].label,
    headline,
    summary,
    errors: [],
    criteria,
    statutes: [
      "공동주택관리법 제2조제1항제2호·제26조·제99조·제102조제3항 (시행 2026-07-01)",
      "공동주택관리법 시행령 제27조 (시행 2026-07-01)",
    ],
    deadlines,
    sanctions,
    notes,
    checklist,
    contactUrl: buildContactUrl("apt"),
    asOfDate: AS_OF_DATE,
  };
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
 * 진단 결과 요약 텍스트 생성 (클립보드 복사·메일/내부 보고용)
 */
export function formatSummaryText(result) {
  if (!result || result.verdict === VERDICT.INVALID) {
    return "";
  }
  const lines = [
    "[회계감사·정산검증 의무 자가진단 결과]",
    `기준일: ${result.asOfDate || AS_OF_DATE}`,
    `진단 분야: ${result.trackTitle}`,
    `판정 결과: ${result.verdictLabel} — ${result.headline}`,
    `요약: ${result.summary}`,
    "",
    "[기준별 확인]",
    ...result.criteria.map(
      (c) => `- ${c.name}: ${c.input} (기준: ${c.threshold}) -> ${c.statusLabel} [${c.cite}]`
    ),
    "",
    "[적용 법령]",
    ...result.statutes.map((s) => `- ${s}`),
    "",
    "[주요 마감 기한]",
    ...result.deadlines.map((d) => `- ${d}`),
    "",
    "[미이행 제재]",
    ...result.sanctions.map((s) => `- ${s}`),
    "",
    "[다음 실행 체크리스트]",
    ...result.checklist.map((c, idx) => `${idx + 1}. ${c}`),
    "",
    `상담 연결: ${result.contactUrl}`,
    `안내: ${DISCLAIMER_TEXT}`,
  ];
  return lines.join("\n");
}
