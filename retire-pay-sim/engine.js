/**
 * 재무해결사 · 유월공인회계사감사반(제550호)
 * 임원 퇴직금 한도(2011이전 안분 · 2012~2019 3배수 · 2020이후 2배수) & 퇴직소득세 vs 근로소득 전환·손금불산입 시뮬레이터
 * 순수 ES 모듈 (외부 의존성 0개, 브라우저 및 Node.js 겸용, BigInt 0원 오차 정수 연산)
 *
 * 법령 기준일: 2026-12-26 (국가법령정보센터 현행 원문 검증)
 *  - 소득세법 제20조제1항제3호·제22조제3항·제4항·제47조·제48조·제55조제1항·제2항·제59조 (시행 2026-07-01)
 *  - 소득세법 시행령 제42조의2제5항·제6항·제105조제1항 (시행 2026-12-03)
 *  - 법인세법 제26조·제55조제1항·제60조의2제1항 (2026 법인세율 10·20·22·25%, 소규모 임대법인 20%)
 *  - 법인세법 시행령 제44조제1항·제2항·제4항·제5항 (시행 2026-12-03)
 *  - 법인세법 시행규칙 제22조제2항·제3항·제5항 (시행 2026-07-01: 정관 미비 시 1년 미만 월할·1개월 미만 불산입)
 *  - 국고금 관리법 제47조 · 지방세기본법 제59조(끝수 계산: 국고금 관리법 제47조 준용)
 *  - 지방세법 제92조제4항·제103조의13제1항 (퇴직소득 개인지방소득세: 원천징수 소득세의 10% 특별징수)
 *  - 국세기본법 제4조 · 민법 제157조 단서·제160조제2항·제3항 (근무기간 월수: 초일 산입, 해당일 전일·말일 만료)
 */

export const AS_OF_DATE = "2026-12-26";
export const SCHEMA_VERSION = "20261226a";
export const BASIS_LABEL = `법령 기준일 ${AS_OF_DATE} · 소득세법 §22③·§48·§55② 및 법인세법 시행령 §44④ 현행 기준`;

export const MAX_WON = 10_000_000_000_000; // 10조 원
export const MAX_MONTHS = 1_200; // 100년

// 소득세법 §55① 종합소득·퇴직소득 환산과표 8단계 누진세율표 (BigInt)
export const INCOME_TAX_BRACKETS_BIG = Object.freeze([
  { max: 14_000_000n, ratePct: 6n, ded: 0n },
  { max: 50_000_000n, ratePct: 15n, ded: 1_260_000n },
  { max: 88_000_000n, ratePct: 24n, ded: 5_760_000n },
  { max: 150_000_000n, ratePct: 35n, ded: 15_440_000n },
  { max: 300_000_000n, ratePct: 38n, ded: 19_940_000n },
  { max: 500_000_000n, ratePct: 40n, ded: 25_940_000n },
  { max: 1_000_000_000n, ratePct: 42n, ded: 35_940_000n },
  { max: null, ratePct: 45n, ded: 65_940_000n },
]);

// 법인세법 §55① (2026 현행: 2억↓ 10%, 200억↓ 20%, 3000억↓ 22%, 초과 25%)
export const CORP_TAX_BRACKETS_GEN_BIG = Object.freeze([
  { max: 200_000_000n, ratePct: 10n, ded: 0n },
  { max: 20_000_000_000n, ratePct: 20n, ded: 20_000_000n },
  { max: 300_000_000_000n, ratePct: 22n, ded: 420_000_000n },
  { max: null, ratePct: 25n, ded: 9_420_000_000n },
]);

// 법인세법 §60조의2①1호 소규모 부동산임대법인 (200억↓ 단일 20%)
export const CORP_TAX_BRACKETS_RENTAL_BIG = Object.freeze([
  { max: 20_000_000_000n, ratePct: 20n, ded: 0n },
  { max: 300_000_000_000n, ratePct: 22n, ded: 400_000_000n },
  { max: null, ratePct: 25n, ded: 9_400_000_000n },
]);

/** 단수처리 방식별 나눗셈: standard_round(원 단위 사사오입) vs nts_trunc(국고금관리법 §47② 원 미만 절사) */
export function divStepBig(num, den, mode = "standard_round") {
  if (den <= 0n) throw new RangeError("Denominator must be positive");
  if (num <= 0n) return 0n;
  if (mode === "nts_trunc") return num / den;
  return (2n * num + den) / (2n * den);
}

/** 최종 납부할 결정세액 단수처리: nts_trunc 모드 시 10원 미만 절사(국고금관리법 §47①·지방세기본법 §59 준용) */
export function finalizeTax10Big(taxBig, mode = "standard_round") {
  if (taxBig <= 0n) return 0n;
  if (mode === "nts_trunc") return (taxBig / 10n) * 10n;
  return taxBig;
}

export function formatKrw(amount) {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return "-";
  return `${Math.round(amount).toLocaleString("ko-KR")}원`;
}

export function formatManwonShort(amount) {
  if (!Number.isFinite(amount)) return "-";
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);
  const sign = rounded < 0 ? "-" : "";
  if (abs === 0) return "0원";
  if (abs >= 100_000_000) {
    const eok = Math.floor(abs / 100_000_000);
    const man = Math.round((abs % 100_000_000) / 10_000);
    if (man === 0) return `${sign}${eok.toLocaleString("ko-KR")}억 원`;
    if (man === 10_000) return `${sign}${(eok + 1).toLocaleString("ko-KR")}억 원`;
    return `${sign}${eok.toLocaleString("ko-KR")}억 ${man.toLocaleString("ko-KR")}만 원`;
  }
  if (abs >= 10_000) {
    return `${sign}${Math.round(abs / 10_000).toLocaleString("ko-KR")}만 원`;
  }
  return `${sign}${abs.toLocaleString("ko-KR")}원`;
}

export function formatPct(ratio, digits = 2) {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return "-";
  return `${(ratio * 100).toFixed(digits)}%`;
}

/* ==========================================================================
 * 순수 그레고리력 날짜 연산 (타임존·DST 영향 0%, Python datetime.date와 100% 일치)
 * ========================================================================== */

export function isLeapYear(y) {
  return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
}

export function daysInMonth(y, m) {
  if (m === 2) return isLeapYear(y) ? 29 : 28;
  if (m === 4 || m === 6 || m === 9 || m === 11) return 30;
  return 31;
}

export function parseYmd(str) {
  if (typeof str !== "string") return null;
  const trimmed = str.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (y < 1950 || y > 2099 || m < 1 || m > 12) return null;
  const dim = daysInMonth(y, m);
  if (d < 1 || d > dim) return null;
  return { y, m, d };
}

/** 율리우스 통일일수(Rata Die 유사 정수 일수) 변환 — 정확한 일수 차이 계산용 */
export function toSerialDay({ y, m, d }) {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}

export function cmpYmd(a, b) {
  if (a.y !== b.y) return a.y - b.y;
  if (a.m !== b.m) return a.m - b.m;
  return a.d - b.d;
}

export function maxYmd(a, b) {
  return cmpYmd(a, b) >= 0 ? a : b;
}

export function minYmd(a, b) {
  return cmpYmd(a, b) <= 0 ? a : b;
}

export function addOneDay({ y, m, d }) {
  const dim = daysInMonth(y, m);
  if (d < dim) return { y, m, d: d + 1 };
  if (m < 12) return { y, m: m + 1, d: 1 };
  return { y: y + 1, m: 1, d: 1 };
}

export function addMonthsClamped({ y, m, d }, addM) {
  const totalM = y * 12 + (m - 1) + addM;
  const ty = Math.floor(totalM / 12);
  const tm = (totalM % 12) + 1;
  const td = Math.min(d, daysInMonth(ty, tm));
  return { y: ty, m: tm, d: td };
}

/**
 * 기산일(start, 초일 산입)부터 n개월 기간이 끝나는 날(그 날 24시에 만료)의 일련번호.
 * 국세기본법 §4 → 민법 §160:
 *  - ②항: 최후의 월에서 기산일에 해당한 날의 전일로 만료
 *  - ③항: 최종의 월에 해당일이 없으면 그 월의 말일로 만료
 * (예: 03-31 기산 3개월 → 06-30 만료, 02-29 기산 12개월 → 다음 해 02-28 만료)
 */
export function monthPeriodExpirySerial({ y, m, d }, n) {
  const totalM = y * 12 + (m - 1) + n;
  const ty = Math.floor(totalM / 12);
  const tm = (totalM % 12) + 1;
  const dim = daysInMonth(ty, tm);
  if (d > dim) return toSerialDay({ y: ty, m: tm, d: dim });
  return toSerialDay({ y: ty, m: tm, d }) - 1;
}

/**
 * 양편 산입([start, end] inclusive, 초일 산입) 역월 기준 만 개월수 + 잔여 일수 계산.
 * n개월의 만료일(monthPeriodExpirySerial)이 end 이하인 최대 정수 n 이 만 개월수이고,
 * 그 만료일 다음 날부터 end 까지의 일수가 잔여 일수다(민법 §160②③).
 */
export function diffInclusiveMonthsDays(start, end) {
  if (cmpYmd(start, end) > 0) return { fullMonths: 0, remDays: 0, totalDays: 0 };
  const endSerial = toSerialDay(end);
  const totalDays = endSerial - toSerialDay(start) + 1;
  let fullMonths = (end.y - start.y) * 12 + (end.m - start.m);
  if (fullMonths < 0) fullMonths = 0;
  while (fullMonths > 0 && monthPeriodExpirySerial(start, fullMonths) > endSerial) {
    fullMonths -= 1;
  }
  while (monthPeriodExpirySerial(start, fullMonths + 1) <= endSerial) {
    fullMonths += 1;
  }
  const remDays = endSerial - monthPeriodExpirySerial(start, fullMonths);
  return { fullMonths, remDays, totalDays };
}

const ERA1_END = Object.freeze({ y: 2011, m: 12, d: 31 });
const ERA2_START = Object.freeze({ y: 2012, m: 1, d: 1 });
const ERA2_END = Object.freeze({ y: 2019, m: 12, d: 31 });
const ERA3_START = Object.freeze({ y: 2020, m: 1, d: 1 });

/** 취임일~퇴직일을 세 구간과 전체의 (만 개월수, 잔여 일수)로 나눈다. */
function splitServicePeriod(hire, retire) {
  let e1 = { fullMonths: 0, remDays: 0 };
  let e2 = { fullMonths: 0, remDays: 0 };
  let e3 = { fullMonths: 0, remDays: 0 };
  const tot = diffInclusiveMonthsDays(hire, retire);
  if (cmpYmd(hire, ERA1_END) <= 0) {
    e1 = diffInclusiveMonthsDays(hire, minYmd(retire, ERA1_END));
  }
  if (cmpYmd(retire, ERA2_START) >= 0 && cmpYmd(hire, ERA2_END) <= 0) {
    e2 = diffInclusiveMonthsDays(maxYmd(hire, ERA2_START), minYmd(retire, ERA2_END));
  }
  if (cmpYmd(retire, ERA3_START) >= 0) {
    e3 = diffInclusiveMonthsDays(maxYmd(hire, ERA3_START), retire);
  }
  return { e1, e2, e3, tot };
}

/** 12월 31일(endYear)에 끝나는 기간이 (만 개월수, 잔여 일수)일 때의 기산일. 달력에 없는 날이면 null */
function startOfPeriodToDec31(endYear, { fullMonths, remDays }) {
  // 잔여 일수 r 이 있으면 12월에서 만 개월수만큼 앞선 달의 (32 − r)일, 없으면 그 다음 달 1일이 기산일이다
  const totalM = endYear * 12 + 11 - fullMonths + (remDays > 0 ? 0 : 1);
  const y = Math.floor(totalM / 12);
  const m = (totalM % 12) + 1;
  const d = remDays > 0 ? 32 - remDays : 1;
  return d <= daysInMonth(y, m) ? { y, m, d } : null;
}

/** 1월 1일(startYear)에 시작하는 기간이 (만 개월수, 잔여 일수)일 때의 끝나는 날. 달력에 없는 날이면 null */
function endOfPeriodFromJan1(startYear, { fullMonths, remDays }) {
  const totalM = startYear * 12 + fullMonths - (remDays > 0 ? 0 : 1);
  const y = Math.floor(totalM / 12);
  const m = (totalM % 12) + 1;
  const dim = daysInMonth(y, m);
  const d = remDays > 0 ? remDays : dim;
  return d <= dim ? { y, m, d } : null;
}

/**
 * 직접 입력한 구간별 월수·일수에서 취임일과 퇴직일을 되살린다.
 * 구간이 12월 31일과 1월 1일에 끊기므로 앞 구간 값으로 취임일이, 뒤 구간 값으로 퇴직일이 하나로 정해진다.
 * 구간 월수·일수를 그냥 더하면 말일에 시작하거나 끝나는 기간(예: 2016-02-29~2026-02-28)에서 민법 §160③의 만료일과 1개월까지 어긋난다.
 * 이어지지 않는 구간이거나 달력에 없는 날이 나오면 null.
 */
function restoreServiceDates(eras) {
  const has = eras.map((e) => e.fullMonths > 0 || e.remDays > 0);
  const first = has.indexOf(true);
  const last = has.lastIndexOf(true);
  if (first < 0 || first === last) return null;
  // 2011년 이전과 2020년 이후에 모두 근무했으면 가운데 구간은 96개월을 꽉 채워야 이어진 기간이다
  if (last - first === 2 && !(eras[1].fullMonths === 96 && eras[1].remDays === 0)) return null;
  const hire = startOfPeriodToDec31(first === 0 ? ERA1_END.y : ERA2_END.y, eras[first]);
  const retire = endOfPeriodFromJan1(last === 1 ? ERA2_START.y : ERA3_START.y, eras[last]);
  return hire && retire ? { hire, retire } : null;
}

/**
 * 날짜 또는 수동 구간 입력으로부터 3개 구간 및 3가지 세법상 근속기간 절상/절사 값을 산출한다.
 *  1) 소득세법 §22④1호·영 §42조의2⑥: 각 구간 개월 수 계산, 1개월 미만은 1개월로 절상
 *  2) 소득세법 §48①·§55②: 전체 근속연수 계산, 1년 미만은 1년으로 절상
 *  3) 법인세법 시행령 §44④2호·시행규칙 §22⑤: 정관 미비 시 1년 미만 월할, 1개월 미만은 불산입(버림)
 */
export function computeServicePeriods({
  periodInputMode,
  hireDateStr,
  retireDateStr,
  pre2012FullMonths = 0,
  pre2012RemDays = 0,
  p1219FullMonths = 0,
  p1219RemDays = 0,
  post2020FullMonths = 0,
  post2020RemDays = 0,
  excludedMonths = 0,
}) {
  let e1 = { fullMonths: 0, remDays: 0 };
  let e2 = { fullMonths: 0, remDays: 0 };
  let e3 = { fullMonths: 0, remDays: 0 };
  let tot = { fullMonths: 0, remDays: 0 };
  let totalIsSum = false; // 직접 입력한 구간이 하나의 이어진 기간으로 맞춰지지 않아 합계로 계산했는지

  if (periodInputMode === "dates") {
    const hire = parseYmd(hireDateStr);
    const retire = parseYmd(retireDateStr);
    if (!hire) return { ok: false, error: "「임원 취임일」을 YYYY-MM-DD 형식의 유효한 달력 날짜로 입력해 주세요." };
    if (!retire) return { ok: false, error: "「현실적 퇴직일」을 YYYY-MM-DD 형식의 유효한 달력 날짜로 입력해 주세요." };
    if (cmpYmd(hire, retire) > 0) return { ok: false, error: "「현실적 퇴직일」은 「임원 취임일」 이후여야 합니다." };

    ({ e1, e2, e3, tot } = splitServicePeriod(hire, retire));
  } else {
    if (p1219FullMonths > 96 || (p1219FullMonths === 96 && p1219RemDays > 0)) {
      return { ok: false, error: "2012.01.01~2019.12.31 구간 근무기간은 최대 96개월(8년)을 초과할 수 없습니다." };
    }
    e1 = { fullMonths: pre2012FullMonths, remDays: pre2012RemDays };
    e2 = { fullMonths: p1219FullMonths, remDays: p1219RemDays };
    e3 = { fullMonths: post2020FullMonths, remDays: post2020RemDays };
    const dates = restoreServiceDates([e1, e2, e3]);
    if (dates) {
      ({ e1, e2, e3, tot } = splitServicePeriod(dates.hire, dates.retire));
    } else {
      // 구간이 하나뿐이면 그 구간이 곧 전체다. 둘 이상인데 이어진 날짜로 되살릴 수 없으면 월수·일수를 더하고 남은 일수는 31일부터
      // 1개월로 본다(30일까지는 1개월 미만이라 법인 1배수 근속기간에 넣지 않는다 — 법인세법 시행규칙 §22⑤).
      const eras = [e1, e2, e3];
      const sumDays = e1.remDays + e2.remDays + e3.remDays;
      tot = {
        fullMonths: e1.fullMonths + e2.fullMonths + e3.fullMonths + Math.floor(sumDays / 31),
        remDays: sumDays % 31,
      };
      totalIsSum = eras.filter((e) => e.fullMonths > 0 || e.remDays > 0).length > 1;
    }
    if (tot.fullMonths === 0 && tot.remDays === 0) {
      return { ok: false, error: "총 임원 근무기간이 최소 1일 이상이어야 합니다." };
    }
  }

  // 제외월수(휴직 등 퇴직급여 산정 제외기간)는 소득세법 시행령 §105① 단서가 적용되는
  // 퇴직소득세 근속연수(법 §48①·§55②)에서만 뺀다. 임원 한도 근무기간(법 §22④1호)과
  // 법인 1배수 근속연수(법인세법 시행규칙 §22⑤)에는 제외 규정이 없어 줄이지 않는다.
  if (excludedMonths > tot.fullMonths || (excludedMonths === tot.fullMonths && tot.remDays === 0)) {
    return { ok: false, error: "「근속 제외 월수」는 전체 근무기간 미만이어야 합니다." };
  }

  const m1Full = e1.fullMonths;
  const m2Full = e2.fullMonths;
  const m3Full = e3.fullMonths;
  const d1Rem = e1.remDays;
  const d2Rem = e2.remDays;
  const d3Rem = e3.remDays;
  const sec48NetFullMonths = tot.fullMonths - excludedMonths;

  // 1) 소득세법 §22④1호 · 영 §42조의2⑥: 1개월 미만 1개월 절상
  const m1Sec22 = (m1Full === 0 && d1Rem === 0) ? 0 : m1Full + (d1Rem > 0 ? 1 : 0);
  const m2Sec22 = Math.min(96, (m2Full === 0 && d2Rem === 0) ? 0 : m2Full + (d2Rem > 0 ? 1 : 0));
  const m3Sec22 = (m3Full === 0 && d3Rem === 0) ? 0 : m3Full + (d3Rem > 0 ? 1 : 0);
  const rawTotCeil = Math.max(1, tot.fullMonths + (tot.remDays > 0 ? 1 : 0));
  const mTotSec22 = Math.max(m1Sec22, rawTotCeil);

  // 2) 소득세법 §48① · §55② · 영 §105①: 근속연수 (제외월수 차감 후 1년 미만 1년 절상)
  const fullYears = Math.floor(sec48NetFullMonths / 12);
  const hasPartialYear = (sec48NetFullMonths % 12) > 0 || tot.remDays > 0;
  const serviceYearsSec48 = Math.max(1, fullYears + (hasPartialYear ? 1 : 0));

  // 3) 법인세법 시행규칙 §22⑤: 정관 미비 시 1년 미만 월수 계산, 1개월 미만 불산입(절사)
  const corpRule22Months = tot.fullMonths;

  return {
    ok: true,
    raw: {
      pre2012: { fullMonths: m1Full, remDays: d1Rem },
      p2012_2019: { fullMonths: m2Full, remDays: d2Rem },
      post2020: { fullMonths: m3Full, remDays: d3Rem },
      total: { fullMonths: tot.fullMonths, remDays: tot.remDays },
    },
    totalIsSum,
    excludedMonths,
    sec48NetFullMonths,
    m1Sec22,
    m2Sec22,
    m3Sec22,
    mTotSec22,
    serviceYearsSec48,
    corpRule22Months,
  };
}

/* ==========================================================================
 * 세목별 BigInt 정밀 세액 계산기
 * ========================================================================== */

export function calcProgressiveBig(taxBaseBig, brackets, mode) {
  if (taxBaseBig <= 0n) return 0n;
  for (const b of brackets) {
    if (b.max === null || taxBaseBig <= b.max) {
      const raw = divStepBig(taxBaseBig * b.ratePct, 100n, mode);
      return raw > b.ded ? raw - b.ded : 0n;
    }
  }
  return 0n;
}

/** 소득세법 §48 · §55② 퇴직소득세 및 지방소득세(10%) */
export function calcRetirementTaxBig(retIncomeBig, serviceYearsInt, mode = "standard_round") {
  if (retIncomeBig <= 0n) {
    return {
      serviceDedWon: 0,
      convertedSalaryWon: 0,
      convertedDedWon: 0,
      taxBaseWon: 0,
      convertedTaxWon: 0,
      natTaxWon: 0,
      localTaxWon: 0,
      totalTaxWon: 0,
    };
  }
  const Y = BigInt(serviceYearsInt);
  let serviceDedRaw;
  if (Y <= 5n) serviceDedRaw = 1_000_000n * Y;
  else if (Y <= 10n) serviceDedRaw = 5_000_000n + 2_000_000n * (Y - 5n);
  else if (Y <= 20n) serviceDedRaw = 15_000_000n + 2_500_000n * (Y - 10n);
  else serviceDedRaw = 40_000_000n + 3_000_000n * (Y - 20n);

  const serviceDed = retIncomeBig <= serviceDedRaw ? retIncomeBig : serviceDedRaw;
  const afterService = retIncomeBig - serviceDed;
  const convertedSalary = divStepBig(afterService * 12n, Y, mode);

  let convertedDed;
  if (convertedSalary <= 8_000_000n) {
    convertedDed = convertedSalary;
  } else if (convertedSalary <= 70_000_000n) {
    convertedDed = 8_000_000n + divStepBig((convertedSalary - 8_000_000n) * 60n, 100n, mode);
  } else if (convertedSalary <= 100_000_000n) {
    convertedDed = 45_200_000n + divStepBig((convertedSalary - 70_000_000n) * 55n, 100n, mode);
  } else if (convertedSalary <= 300_000_000n) {
    convertedDed = 61_700_000n + divStepBig((convertedSalary - 100_000_000n) * 45n, 100n, mode);
  } else {
    convertedDed = 151_700_000n + divStepBig((convertedSalary - 300_000_000n) * 35n, 100n, mode);
  }

  const taxBase = convertedSalary > convertedDed ? convertedSalary - convertedDed : 0n;
  const convertedTax = calcProgressiveBig(taxBase, INCOME_TAX_BRACKETS_BIG, mode);
  const natTaxRaw = divStepBig(convertedTax * Y, 12n, mode);
  const natTax = finalizeTax10Big(natTaxRaw, mode);
  const localTax = finalizeTax10Big(divStepBig(natTax * 10n, 100n, mode), mode);

  return {
    serviceDedWon: Number(serviceDed),
    convertedSalaryWon: Number(convertedSalary),
    convertedDedWon: Number(convertedDed),
    taxBaseWon: Number(taxBase),
    convertedTaxWon: Number(convertedTax),
    natTaxWon: Number(natTax),
    localTaxWon: Number(localTax),
    totalTaxWon: Number(natTax + localTax),
  };
}

/** 소득세법 §47 · §55① · §59 근로소득세 및 지방소득세(10%) */
export function calcEarnedIncomeTaxBig(grossBig, personalDedBig, otherCreditsBig = 0n, mode = "standard_round") {
  if (grossBig <= 0n) {
    return { earnedDedWon: 0, taxBaseWon: 0, calcNatWon: 0, earnedCreditWon: 0, natTaxWon: 0, localTaxWon: 0, totalTaxWon: 0 };
  }
  let earnedDed;
  if (grossBig <= 5_000_000n) {
    earnedDed = divStepBig(grossBig * 70n, 100n, mode);
  } else if (grossBig <= 15_000_000n) {
    earnedDed = 3_500_000n + divStepBig((grossBig - 5_000_000n) * 40n, 100n, mode);
  } else if (grossBig <= 45_000_000n) {
    earnedDed = 7_500_000n + divStepBig((grossBig - 15_000_000n) * 15n, 100n, mode);
  } else if (grossBig <= 100_000_000n) {
    earnedDed = 12_000_000n + divStepBig((grossBig - 45_000_000n) * 5n, 100n, mode);
  } else {
    earnedDed = 14_750_000n + divStepBig((grossBig - 100_000_000n) * 2n, 100n, mode);
  }
  if (earnedDed > 20_000_000n) earnedDed = 20_000_000n;
  if (earnedDed > grossBig) earnedDed = grossBig;

  const earnedAmt = grossBig - earnedDed;
  const taxBase = earnedAmt > personalDedBig ? earnedAmt - personalDedBig : 0n;
  const calcNat = calcProgressiveBig(taxBase, INCOME_TAX_BRACKETS_BIG, mode);

  const creditRaw = calcNat <= 1_300_000n
    ? divStepBig(calcNat * 55n, 100n, mode)
    : 715_000n + divStepBig((calcNat - 1_300_000n) * 30n, 100n, mode);

  let creditCap;
  if (grossBig <= 33_000_000n) {
    creditCap = 740_000n;
  } else if (grossBig <= 70_000_000n) {
    const cut = divStepBig((grossBig - 33_000_000n) * 8n, 1000n, mode);
    creditCap = 740_000n > cut && (740_000n - cut) > 660_000n ? (740_000n - cut) : 660_000n;
  } else if (grossBig <= 120_000_000n) {
    const cut = divStepBig(grossBig - 70_000_000n, 2n, mode);
    creditCap = 660_000n > cut && (660_000n - cut) > 500_000n ? (660_000n - cut) : 500_000n;
  } else {
    const cut = divStepBig(grossBig - 120_000_000n, 2n, mode);
    creditCap = 500_000n > cut && (500_000n - cut) > 200_000n ? (500_000n - cut) : 200_000n;
  }
  const earnedCredit = creditRaw <= creditCap ? creditRaw : creditCap;
  const totalCredits = earnedCredit + otherCreditsBig;
  const natRaw = calcNat > totalCredits ? calcNat - totalCredits : 0n;
  const nat = finalizeTax10Big(natRaw, mode);
  const loc = finalizeTax10Big(divStepBig(nat * 10n, 100n, mode), mode);

  return {
    earnedDedWon: Number(earnedDed),
    taxBaseWon: Number(taxBase),
    calcNatWon: Number(calcNat),
    earnedCreditWon: Number(earnedCredit),
    natTaxWon: Number(nat),
    localTaxWon: Number(loc),
    totalTaxWon: Number(nat + loc),
  };
}

/** 법인세법 §55① · §60의2① 법인세 및 법인지방소득세(10%) */
export function calcCorpTaxBig(taxBaseBig, isSmallRentalCorp, mode = "standard_round") {
  if (taxBaseBig <= 0n) return { natWon: 0, locWon: 0, totalWon: 0 };
  const brackets = isSmallRentalCorp ? CORP_TAX_BRACKETS_RENTAL_BIG : CORP_TAX_BRACKETS_GEN_BIG;
  const natRaw = calcProgressiveBig(taxBaseBig, brackets, mode);
  const nat = finalizeTax10Big(natRaw, mode);
  const loc = finalizeTax10Big(divStepBig(nat * 10n, 100n, mode), mode);
  return { natWon: Number(nat), locWon: Number(loc), totalWon: Number(nat + loc) };
}

/* ==========================================================================
 * 입력 필드 명세 및 대표 프리셋
 * ========================================================================== */

export const FIELD_SPECS = Object.freeze([
  {
    name: "periodInputMode",
    label: "근무기간 입력 방식",
    kind: "choice",
    options: [
      { value: "dates", label: "취임일 ~ 퇴직일 달력 입력 (구간별 월수·일수 자동 분할)" },
      { value: "manual_periods", label: "3개 구간(2011이전 / 2012~2019 / 2020이후) 월수·일수 직접 입력" },
    ],
  },
  {
    name: "hireDate",
    label: "임원 취임일 (YYYY-MM-DD)",
    kind: "date",
    when: (v) => v.periodInputMode !== "manual_periods",
  },
  {
    name: "retireDate",
    label: "현실적 퇴직일 (YYYY-MM-DD)",
    kind: "date",
    when: (v) => v.periodInputMode !== "manual_periods",
  },
  {
    name: "pre2012FullMonths",
    label: "2011.12.31 이전 만 근무개월수",
    kind: "int",
    when: (v) => v.periodInputMode === "manual_periods",
  },
  {
    name: "pre2012RemDays",
    label: "2011.12.31 이전 1개월 미만 잔여일수 (0~30일)",
    kind: "int",
    when: (v) => v.periodInputMode === "manual_periods",
  },
  {
    name: "p1219FullMonths",
    label: "2012.01.01 ~ 2019.12.31 만 근무개월수 (최대 96개월)",
    kind: "int",
    when: (v) => v.periodInputMode === "manual_periods",
  },
  {
    name: "p1219RemDays",
    label: "2012~2019 구간 1개월 미만 잔여일수 (0~30일)",
    kind: "int",
    when: (v) => v.periodInputMode === "manual_periods",
  },
  {
    name: "post2020FullMonths",
    label: "2020.01.01 이후 만 근무개월수",
    kind: "int",
    when: (v) => v.periodInputMode === "manual_periods",
  },
  {
    name: "post2020RemDays",
    label: "2020.01.01 이후 1개월 미만 잔여일수 (0~30일)",
    kind: "int",
    when: (v) => v.periodInputMode === "manual_periods",
  },
  { name: "excludedMonths", label: "퇴직금 산정 제외 월수 (무급휴직 등 · 없으면 0)", kind: "int" },

  // 2011.12.31 이전 근무분 평가 방식
  {
    name: "pre2012Method",
    label: "2011.12.31 이전 근무분 퇴직소득 안분·선택 방식 (소득세법 시행령 §42조의2⑥)",
    kind: "choice",
    options: [
      { value: "pro_rata", label: "법정 근무월수 안분법 (손금인정 퇴직금 × 2011이전 월수 ÷ 전체 월수)" },
      { value: "hypothetical_2011", label: "2011.12.31 당시 유효 정관 규정에 따른 퇴직 가정 금액 선택" },
    ],
  },
  {
    name: "pre2012HypotheticalWon",
    label: "2011.12.31 당시 정관 규정상 퇴직 가정 금액",
    kind: "money",
    when: (v) => v.pre2012Method === "hypothetical_2011",
  },

  // 급여 입력
  {
    name: "salaryInputBasis",
    label: "구간별 소급 3년 급여 입력 기준 (소득세법 §22③)",
    kind: "choice",
    options: [
      { value: "annual_avg", label: "소급 3년 연평균 총급여 직접 입력" },
      { value: "period_total", label: "소급 최대 3년(3년 미만 근무 시 해당 근무월수) 총급여 합계 입력 → 자동 연환산" },
    ],
  },
  { name: "pay2012_2019Input", label: "2012~2019 구간(2017~2019 소급 3년) 총급여 기준액 (해당 구간 근무 없으면 0)", kind: "money" },
  { name: "pay2020_plusInput", label: "2020 이후 구간(퇴직일 소급 3년) 총급여 기준액 (해당 구간 근무 없으면 0)", kind: "money" },
  { name: "last1YrTotalSalaryWon", label: "퇴직일 소급 직전 1년간 총급여 (법인령 §44④2호 정관 미비 1배수 기준)", kind: "money" },
  { name: "retireYearRegularSalaryWon", label: "퇴직연도 대표·임원 연간 근로소득 총급여 (초과분 한계세율 합산 기준)", kind: "money" },

  // 정관 및 지급예정액
  { name: "plannedSeveranceWon", label: "지급(예정) 임원 퇴직금 총액", kind: "money" },
  {
    name: "bylawStatus",
    label: "정관(또는 정관 위임 임원퇴직급여지급규정) 적격 구비 여부 (법인령 §44④·⑤)",
    kind: "choice",
    options: [
      { value: "valid_bylaw", label: "적격 정관·위임 규정 구비 (주총 결의·전체 임원 공통 기준)" },
      { value: "no_bylaw", label: "정관 규정 미비 (또는 퇴직 직전 특정 임원 특혜 개정으로 부인 위험)" },
    ],
  },
  {
    name: "hasCustomBylawCap",
    label: "적격 정관상 퇴직금 한도액 별도 지정 여부",
    kind: "yesno",
    when: (v) => v.bylawStatus === "valid_bylaw",
    options: [
      { value: false, label: "아니오 (지급예정액 전액이 정관 규정 산출액 이내)" },
      { value: true, label: "예 (정관 한도액을 초과해 지급하는 경우 손금불산입 함께 검산)" },
    ],
  },
  {
    name: "customBylawCapWon",
    label: "정관 규정상 계산된 임원 퇴직금 한도액",
    kind: "money",
    when: (v) => v.bylawStatus === "valid_bylaw" && v.hasCustomBylawCap === true,
  },

  // 개인공제 · 법인세율 구간 · 단수처리
  { name: "personalDeductionWon", label: "퇴직연도 종합소득 인적·연금 등 소득공제 합계 (본인 기본공제 150만 원)", kind: "money" },
  { name: "otherTaxCreditsWon", label: "퇴직연도 기타 세액공제 합계 (없으면 0)", kind: "money" },
  { name: "corpTaxableBeforeWon", label: "손금불산입 반영 전 당기 법인세 과세표준 (구간별 한계법인세 계산용)", kind: "money" },
  {
    name: "isSmallRentalCorp",
    label: "법인 유형 (2026 법인세법 §55① · §60조의2①)",
    kind: "choice",
    options: [
      { value: false, label: "일반 내국법인 (2억 이하 10% · 2~200억 20% · 3,000억 이하 22% · 초과 25%)" },
      { value: true, label: "소규모 부동산임대법인 (지배주주 50%초과·임대 등 50%↑·상시 5인 미만 → 200억 이하 단일 20%)" },
    ],
  },
  {
    name: "isRealisticRetirement",
    label: "법인세법 시행령 §44② 현실적인 퇴직 사유 해당 여부",
    kind: "choice",
    options: [
      { value: "realistic", label: "현실적 퇴직 (실제 퇴임 · 법인 합병/분할 · 정관 위임 장기요양 등 법정 중간정산)" },
      { value: "non_realistic_interim", label: "재직 중 임의 중간정산 (법정 사유 미해당 — 업무무관 가지급금 경고)" },
    ],
  },
  {
    name: "roundingMode",
    label: "세액 단수처리 기준",
    kind: "choice",
    options: [
      { value: "standard_round", label: "재무해결사 표준 원단위 반올림 (예시 계산)" },
      { value: "nts_trunc", label: "원천징수영수증 서식 절사 (국고금관리법 §47 과표 원미만·결정세액 10원미만 절사)" },
    ],
  },
]);

export function activeFieldNames(values = {}) {
  return FIELD_SPECS.filter((s) => !s.when || s.when(values)).map((s) => s.name);
}

export const PRESETS = Object.freeze([
  {
    id: "casebook_2016_2026_3x",
    label: "계산 예시 (2016~2026 11년 · 정관 3배수 6.6억)",
    summary: "한도 3.96억(세금 6,483.8만) vs 3배수 6.6억(1.77억) vs 정관미비(3.10억) 3안 비교",
    values: {
      periodInputMode: "dates",
      hireDate: "2016-01-01",
      retireDate: "2026-12-31",
      excludedMonths: 0,
      pre2012Method: "pro_rata",
      salaryInputBasis: "annual_avg",
      pay2012_2019Input: 120_000_000,
      pay2020_plusInput: 180_000_000,
      last1YrTotalSalaryWon: 200_000_000,
      retireYearRegularSalaryWon: 200_000_000,
      plannedSeveranceWon: 660_000_000,
      bylawStatus: "valid_bylaw",
      hasCustomBylawCap: false,
      personalDeductionWon: 1_500_000,
      otherTaxCreditsWon: 0,
      corpTaxableBeforeWon: 300_000_000,
      isSmallRentalCorp: false,
      isRealisticRetirement: "realistic",
      roundingMode: "standard_round",
    },
  },
  {
    id: "founder_3_eras_2008_2026",
    label: "창업 대표 3개 구간 관통 (2008.05.15~2026.08.20 · 10억)",
    summary: "2011이전 한도미적용 안분 + 2012~2019 3배수 + 2020이후 2배수 & 일수 절상/절사 비교",
    values: {
      periodInputMode: "dates",
      hireDate: "2008-05-15",
      retireDate: "2026-08-20",
      excludedMonths: 0,
      pre2012Method: "pro_rata",
      salaryInputBasis: "annual_avg",
      pay2012_2019Input: 150_000_000,
      pay2020_plusInput: 210_000_000,
      last1YrTotalSalaryWon: 220_000_000,
      retireYearRegularSalaryWon: 150_000_000,
      plannedSeveranceWon: 1_000_000_000,
      bylawStatus: "valid_bylaw",
      hasCustomBylawCap: false,
      personalDeductionWon: 3_000_000,
      otherTaxCreditsWon: 0,
      corpTaxableBeforeWon: 500_000_000,
      isSmallRentalCorp: false,
      isRealisticRetirement: "realistic",
      roundingMode: "standard_round",
    },
  },
  {
    id: "no_bylaw_short_tenure_penalty",
    label: "정관 규정 미비 페널티 (2024.04.10~2026.10.25 · 2.5억)",
    summary: "3년 미만 근무 급여 연환산 + 정관 미비 손금불산입(법인세+상여처분 이중과세) 시뮬레이션",
    values: {
      periodInputMode: "dates",
      hireDate: "2024-04-10",
      retireDate: "2026-10-25",
      excludedMonths: 0,
      pre2012Method: "pro_rata",
      salaryInputBasis: "period_total",
      pay2012_2019Input: 0,
      pay2020_plusInput: 465_000_000,
      last1YrTotalSalaryWon: 180_000_000,
      retireYearRegularSalaryWon: 150_000_000,
      plannedSeveranceWon: 250_000_000,
      bylawStatus: "no_bylaw",
      hasCustomBylawCap: false,
      personalDeductionWon: 1_500_000,
      otherTaxCreditsWon: 0,
      corpTaxableBeforeWon: 180_000_000,
      isSmallRentalCorp: false,
      isRealisticRetirement: "realistic",
      roundingMode: "standard_round",
    },
  },
]);

export function clonePresetValues(index) {
  const p = PRESETS[index];
  if (!p) return {};
  return JSON.parse(JSON.stringify(p.values));
}

function invalid(errors) {
  return {
    valid: false,
    schemaVersion: SCHEMA_VERSION,
    asOfDate: AS_OF_DATE,
    basisLabel: BASIS_LABEL,
    errors,
  };
}

function parseIntField(val, label, { min = 0, max = MAX_WON } = {}) {
  if (val === undefined || val === null || val === "") {
    return { ok: false, error: `「${label}」 값을 입력해 주세요 (없으면 0을 입력).` };
  }
  if (typeof val === "boolean" || typeof val === "object") {
    return { ok: false, error: `「${label}」에는 유효한 정수만 입력할 수 있습니다.` };
  }
  if (typeof val === "string" && !/^-?(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(val.trim())) {
    return { ok: false, error: `「${label}」에는 소수점이나 지수 표기 없는 10진수 정수를 입력해 주세요.` };
  }
  const num = typeof val === "number" ? val : Number(String(val).replace(/[,\s_]/g, ""));
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return { ok: false, error: `「${label}」에는 소수점 없는 유효한 정수를 입력해 주세요.` };
  }
  if (num < min) return { ok: false, error: `「${label}」 값은 ${min.toLocaleString("ko-KR")} 이상이어야 합니다.` };
  if (num > max) return { ok: false, error: `「${label}」 값이 허용 한도(${max.toLocaleString("ko-KR")})를 초과했습니다.` };
  return { ok: true, value: num };
}

function parseEnumField(val, label, allowed) {
  if (!allowed.includes(val)) {
    return { ok: false, error: `「${label}」 항목을 선택해 주세요.` };
  }
  return { ok: true, value: val };
}

function parseBoolField(val, label) {
  if (typeof val !== "boolean") {
    return { ok: false, error: `「${label}」 항목을 선택해 주세요.` };
  }
  return { ok: true, value: val };
}

/**
 * 단일 지급액 P 와 법인세 손금한도 C_cap 에 대한 법인+개인 세부담 평가
 */
function evaluatePayoutScenario({
  payoutBig,
  corpCapBig,
  periods,
  pre2012Method,
  pre2012HypotheticalBig,
  post2011StatutoryCapBig,
  baseEarnedTax,
  retireYearRegularSalaryBig,
  personalDedBig,
  otherCreditsBig,
  corpTaxBefore,
  corpTaxableBeforeBig,
  isSmallRentalCorp,
  mode,
}) {
  // 1) 법인세법 시행령 §44④ 손금산입 vs 손금불산입(상여처분) 분리
  const corpAllowedRetBig = payoutBig <= corpCapBig ? payoutBig : corpCapBig;
  const corpDisallowedBonusBig = payoutBig - corpAllowedRetBig;

  // 2) 소득세법 §22③ 한도 판정 (법인 손금인정 퇴직금 범위 내에서만 퇴직소득 한도 계산)
  let pre2012ExemptBig = 0n;
  if (periods.m1Sec22 > 0 && corpAllowedRetBig > 0n) {
    if (pre2012Method === "hypothetical_2011") {
      pre2012ExemptBig = corpAllowedRetBig <= pre2012HypotheticalBig ? corpAllowedRetBig : pre2012HypotheticalBig;
    } else {
      pre2012ExemptBig = divStepBig(corpAllowedRetBig * BigInt(periods.m1Sec22), BigInt(periods.mTotSec22), mode);
      if (pre2012ExemptBig > corpAllowedRetBig) pre2012ExemptBig = corpAllowedRetBig;
    }
  }
  const post2011SubjectBig = corpAllowedRetBig - pre2012ExemptBig;
  const sec22ExcessEarnedBig = post2011SubjectBig > post2011StatutoryCapBig
    ? post2011SubjectBig - post2011StatutoryCapBig
    : 0n;
  const allowedRetIncomeBig = corpAllowedRetBig - sec22ExcessEarnedBig;
  const totalEarnedConvertedBig = corpDisallowedBonusBig + sec22ExcessEarnedBig;

  // 3) 퇴직소득세 + 지방소득세
  const retTax = calcRetirementTaxBig(allowedRetIncomeBig, periods.serviceYearsSec48, mode);

  // 4) 근로소득세 증분 + 지방소득세 증분
  let incEarnedNatWon = 0;
  let incEarnedLocWon = 0;
  let incEarnedTotalWon = 0;
  if (totalEarnedConvertedBig > 0n) {
    const combinedEarned = calcEarnedIncomeTaxBig(
      retireYearRegularSalaryBig + totalEarnedConvertedBig,
      personalDedBig,
      otherCreditsBig,
      mode
    );
    incEarnedNatWon = combinedEarned.natTaxWon - baseEarnedTax.natTaxWon;
    incEarnedLocWon = combinedEarned.localTaxWon - baseEarnedTax.localTaxWon;
    incEarnedTotalWon = combinedEarned.totalTaxWon - baseEarnedTax.totalTaxWon;
  }

  // 5) 법인세 증분 + 법인지방소득세 증분 (손금불산입액 발생 시)
  let incCorpNatWon = 0;
  let incCorpLocWon = 0;
  let incCorpTotalWon = 0;
  if (corpDisallowedBonusBig > 0n) {
    const corpAfter = calcCorpTaxBig(corpTaxableBeforeBig + corpDisallowedBonusBig, isSmallRentalCorp, mode);
    incCorpNatWon = corpAfter.natWon - corpTaxBefore.natWon;
    incCorpLocWon = corpAfter.locWon - corpTaxBefore.locWon;
    incCorpTotalWon = corpAfter.totalWon - corpTaxBefore.totalWon;
  }

  const payoutWon = Number(payoutBig);
  const totalIndivTaxWon = retTax.totalTaxWon + incEarnedTotalWon;
  const totalCombinedTaxWon = totalIndivTaxWon + incCorpTotalWon;
  const execNetCashWon = payoutWon - totalIndivTaxWon;
  const combinedNetBenefitWon = payoutWon - totalCombinedTaxWon;
  const effIndivRate = payoutWon > 0 ? totalIndivTaxWon / payoutWon : 0;
  const effCombinedRate = payoutWon > 0 ? totalCombinedTaxWon / payoutWon : 0;
  const excessMarginalRate = Number(totalEarnedConvertedBig) > 0
    ? (incEarnedTotalWon + incCorpTotalWon) / Number(totalEarnedConvertedBig)
    : 0;

  return {
    payoutWon,
    corpCapWon: Number(corpCapBig),
    corpAllowedRetWon: Number(corpAllowedRetBig),
    corpDisallowedBonusWon: Number(corpDisallowedBonusBig),
    pre2012ExemptWon: Number(pre2012ExemptBig),
    post2011SubjectWon: Number(post2011SubjectBig),
    allowedRetIncomeWon: Number(allowedRetIncomeBig),
    sec22ExcessEarnedWon: Number(sec22ExcessEarnedBig),
    totalEarnedConvertedWon: Number(totalEarnedConvertedBig),
    retTax,
    incEarnedNatWon,
    incEarnedLocWon,
    incEarnedTotalWon,
    incCorpNatWon,
    incCorpLocWon,
    incCorpTotalWon,
    totalIndivTaxWon,
    totalCombinedTaxWon,
    execNetCashWon,
    combinedNetBenefitWon,
    effIndivRate,
    effCombinedRate,
    excessMarginalRate,
  };
}

/**
 * 전액 퇴직소득으로 인정되는 최대 지급한도 P* 계산 (2011년 이전 안분 역산 고정점 해 포함)
 */
function solveMaxFullRetirementPayoutBig({
  periods,
  pre2012Method,
  pre2012HypotheticalBig,
  post2011StatutoryCapBig,
  validBylawCapBig,
  hasCustomBylawCap,
  mode,
}) {
  let maxFullBig;
  if (periods.m1Sec22 === 0) {
    maxFullBig = post2011StatutoryCapBig;
  } else if (pre2012Method === "hypothetical_2011") {
    maxFullBig = pre2012HypotheticalBig + post2011StatutoryCapBig;
  } else if (periods.m1Sec22 >= periods.mTotSec22) {
    // 2011.12.31 이전 퇴직 (100% 한도 미적용 구간)
    maxFullBig = validBylawCapBig;
  } else {
    const mTot = BigInt(periods.mTotSec22);
    const m1 = BigInt(periods.m1Sec22);
    const mPost = mTot - m1;
    // 단조 비감소 함수 postShare(cand) = cand - divStepBig(cand * m1, mTot, mode) 에 대한 정밀 이진 탐색
    let lo = 0n;
    let hi = ((post2011StatutoryCapBig + 2n) * mTot) / mPost + mTot + 10n;
    while (lo < hi) {
      const mid = (lo + hi + 1n) / 2n;
      const preShare = divStepBig(mid * m1, mTot, mode);
      const postShare = mid > preShare ? mid - preShare : 0n;
      if (postShare <= post2011StatutoryCapBig) {
        lo = mid;
      } else {
        hi = mid - 1n;
      }
    }
    maxFullBig = lo;
  }
  if (maxFullBig > BigInt(MAX_WON)) maxFullBig = BigInt(MAX_WON);
  if (hasCustomBylawCap && maxFullBig > validBylawCapBig) {
    maxFullBig = validBylawCapBig;
  }
  return maxFullBig;
}

/**
 * 메인 평가 함수
 */
export function evaluateRetirePaySim(rawInput = {}) {
  if (!rawInput || typeof rawInput !== "object") {
    return invalid(["입력 데이터 형식이 올바르지 않습니다."]);
  }
  if (rawInput.schemaVersion !== undefined && rawInput.schemaVersion !== SCHEMA_VERSION) {
    return invalid(["화면과 계산 엔진의 판본이 서로 다릅니다. 새로고침 후 다시 실행해 주세요."]);
  }

  const errors = [];
  const take = (res) => {
    if (!res.ok) errors.push(res.error);
    return res.value;
  };

  const periodInputMode = take(parseEnumField(rawInput.periodInputMode, "근무기간 입력 방식", ["dates", "manual_periods"]));
  const excludedMonths = take(parseIntField(rawInput.excludedMonths, "퇴직금 산정 제외 월수", { min: 0, max: MAX_MONTHS }));

  let pre2012FullMonths = 0;
  let pre2012RemDays = 0;
  let p1219FullMonths = 0;
  let p1219RemDays = 0;
  let post2020FullMonths = 0;
  let post2020RemDays = 0;
  if (periodInputMode === "manual_periods") {
    pre2012FullMonths = take(parseIntField(rawInput.pre2012FullMonths, "2011.12.31 이전 만 근무개월수", { min: 0, max: MAX_MONTHS }));
    pre2012RemDays = take(parseIntField(rawInput.pre2012RemDays, "2011.12.31 이전 잔여일수", { min: 0, max: 30 }));
    p1219FullMonths = take(parseIntField(rawInput.p1219FullMonths, "2012~2019 만 근무개월수", { min: 0, max: 96 }));
    p1219RemDays = take(parseIntField(rawInput.p1219RemDays, "2012~2019 잔여일수", { min: 0, max: 30 }));
    post2020FullMonths = take(parseIntField(rawInput.post2020FullMonths, "2020.01.01 이후 만 근무개월수", { min: 0, max: MAX_MONTHS }));
    post2020RemDays = take(parseIntField(rawInput.post2020RemDays, "2020.01.01 이후 잔여일수", { min: 0, max: 30 }));
  }

  const pre2012Method = take(parseEnumField(rawInput.pre2012Method, "2011.12.31 이전 근무분 평가 방식", ["pro_rata", "hypothetical_2011"]));
  let pre2012HypotheticalWon = 0;
  if (pre2012Method === "hypothetical_2011") {
    pre2012HypotheticalWon = take(parseIntField(rawInput.pre2012HypotheticalWon, "2011.12.31 당시 정관 퇴직 가정 금액"));
  }

  const salaryInputBasis = take(parseEnumField(rawInput.salaryInputBasis, "소급 3년 급여 입력 기준", ["annual_avg", "period_total"]));
  const pay2012_2019Input = take(parseIntField(rawInput.pay2012_2019Input, "2012~2019 구간 총급여 기준액"));
  const pay2020_plusInput = take(parseIntField(rawInput.pay2020_plusInput, "2020 이후 구간 총급여 기준액"));
  const last1YrTotalSalaryWon = take(parseIntField(rawInput.last1YrTotalSalaryWon, "퇴직일 소급 직전 1년간 총급여"));
  const retireYearRegularSalaryWon = take(parseIntField(rawInput.retireYearRegularSalaryWon, "퇴직연도 연간 근로소득 총급여"));

  const plannedSeveranceWon = take(parseIntField(rawInput.plannedSeveranceWon, "지급(예정) 임원 퇴직금 총액"));
  const bylawStatus = take(parseEnumField(rawInput.bylawStatus, "정관 적격 구비 여부", ["valid_bylaw", "no_bylaw"]));
  let hasCustomBylawCap = false;
  let customBylawCapWon = 0;
  if (bylawStatus === "valid_bylaw") {
    hasCustomBylawCap = take(parseBoolField(rawInput.hasCustomBylawCap, "적격 정관상 한도액 별도 지정 여부"));
    if (hasCustomBylawCap) {
      customBylawCapWon = take(parseIntField(rawInput.customBylawCapWon, "정관 규정상 임원 퇴직금 한도액"));
    }
  }

  const personalDeductionWon = take(parseIntField(rawInput.personalDeductionWon, "퇴직연도 종합소득 소득공제 합계"));
  const otherTaxCreditsWon = take(parseIntField(rawInput.otherTaxCreditsWon, "퇴직연도 기타 세액공제 합계"));
  const corpTaxableBeforeWon = take(parseIntField(rawInput.corpTaxableBeforeWon, "손금불산입 반영 전 법인세 과세표준"));
  const isSmallRentalCorp = take(parseBoolField(rawInput.isSmallRentalCorp, "소규모 부동산임대법인 해당 여부"));
  const isRealisticRetirement = take(parseEnumField(rawInput.isRealisticRetirement, "현실적 퇴직 사유 해당 여부", ["realistic", "non_realistic_interim"]));
  const roundingMode = take(parseEnumField(rawInput.roundingMode, "세액 단수처리 기준", ["standard_round", "nts_trunc"]));

  if (errors.length > 0) return invalid(errors);

  const periods = computeServicePeriods({
    periodInputMode,
    hireDateStr: rawInput.hireDate,
    retireDateStr: rawInput.retireDate,
    pre2012FullMonths,
    pre2012RemDays,
    p1219FullMonths,
    p1219RemDays,
    post2020FullMonths,
    post2020RemDays,
    excludedMonths,
  });
  if (!periods.ok) return invalid([periods.error]);

  // 구간별 연평균 환산 총급여 및 소득세법 §22③ 한도 산출
  let avgPay1219Big = 0n;
  let cap1219Big = 0n;
  if (periods.m2Sec22 > 0) {
    if (salaryInputBasis === "annual_avg") {
      avgPay1219Big = BigInt(pay2012_2019Input);
    } else {
      const winM = BigInt(Math.min(36, periods.m2Sec22));
      avgPay1219Big = divStepBig(BigInt(pay2012_2019Input) * 12n, winM, roundingMode);
    }
    cap1219Big = divStepBig(avgPay1219Big * BigInt(periods.m2Sec22) * 3n, 120n, roundingMode);
  }

  let avgPay20PlusBig = 0n;
  let cap20PlusBig = 0n;
  if (periods.m3Sec22 > 0) {
    if (salaryInputBasis === "annual_avg") {
      avgPay20PlusBig = BigInt(pay2020_plusInput);
    } else {
      const winM = BigInt(Math.min(36, periods.m3Sec22));
      avgPay20PlusBig = divStepBig(BigInt(pay2020_plusInput) * 12n, winM, roundingMode);
    }
    cap20PlusBig = divStepBig(avgPay20PlusBig * BigInt(periods.m3Sec22) * 2n, 120n, roundingMode);
  }

  const post2011StatutoryCapBig = cap1219Big + cap20PlusBig;

  // 법인세 손금한도: (A) 적격 정관 구비 시 vs (B) 정관 미비 시 1배수(시행규칙 §22⑤ 1개월 미만 절사 월할)
  const noBylawCorpCapBig = divStepBig(
    BigInt(last1YrTotalSalaryWon) * BigInt(periods.corpRule22Months),
    120n,
    roundingMode
  );
  const validBylawCapBig = hasCustomBylawCap ? BigInt(customBylawCapWon) : BigInt(plannedSeveranceWon);

  // 기본 근로소득세 및 손금불산입 전 기본 법인세
  const retireYearRegularSalaryBig = BigInt(retireYearRegularSalaryWon);
  const personalDedBig = BigInt(personalDeductionWon);
  const otherCreditsBig = BigInt(otherTaxCreditsWon);
  const corpTaxableBeforeBig = BigInt(corpTaxableBeforeWon);

  const baseEarnedTax = calcEarnedIncomeTaxBig(retireYearRegularSalaryBig, personalDedBig, otherCreditsBig, roundingMode);
  const corpTaxBefore = calcCorpTaxBig(corpTaxableBeforeBig, isSmallRentalCorp, roundingMode);

  // 전액 퇴직소득 인정 최대 지급한도 P* 역산
  const personalLimitBig = solveMaxFullRetirementPayoutBig({
    periods,
    pre2012Method,
    pre2012HypotheticalBig: BigInt(pre2012HypotheticalWon),
    post2011StatutoryCapBig,
    validBylawCapBig,
    hasCustomBylawCap,
    mode: roundingMode,
  });

  const optimalCapPayoutBig = bylawStatus === "no_bylaw" && personalLimitBig > noBylawCorpCapBig
    ? noBylawCorpCapBig : personalLimitBig;
  const commonCtx = {
    periods,
    pre2012Method,
    pre2012HypotheticalBig: BigInt(pre2012HypotheticalWon),
    post2011StatutoryCapBig,
    baseEarnedTax,
    retireYearRegularSalaryBig,
    personalDedBig,
    otherCreditsBig,
    corpTaxBefore,
    corpTaxableBeforeBig,
    isSmallRentalCorp,
    mode: roundingMode,
  };

  // 3개 핵심 비교 시나리오 + 현재 선택 상태 시나리오
  const scenarioA_limitFit = evaluatePayoutScenario({
    ...commonCtx,
    payoutBig: optimalCapPayoutBig,
    corpCapBig: bylawStatus === "no_bylaw" ? noBylawCorpCapBig : (hasCustomBylawCap ? validBylawCapBig : optimalCapPayoutBig),
  });

  const scenarioB_withBylaw = evaluatePayoutScenario({
    ...commonCtx,
    payoutBig: BigInt(plannedSeveranceWon),
    corpCapBig: validBylawCapBig,
  });

  const scenarioC_noBylaw = evaluatePayoutScenario({
    ...commonCtx,
    payoutBig: BigInt(plannedSeveranceWon),
    corpCapBig: noBylawCorpCapBig,
  });

  const activeScenario = bylawStatus === "valid_bylaw" ? scenarioB_withBylaw : scenarioC_noBylaw;
  const noBylawExtraTaxPenaltyWon = scenarioC_noBylaw.totalCombinedTaxWon - scenarioB_withBylaw.totalCombinedTaxWon;

  // 배지 및 헤드라인
  let badge = { text: "전액 퇴직소득 한도 이내", tone: "ok" };
  if (isRealisticRetirement === "non_realistic_interim") {
    badge = { text: "비현실적 퇴직 · 가지급금 위험", tone: "danger" };
  } else if (activeScenario.corpDisallowedBonusWon > 0) {
    badge = { text: "손금불산입 + 상여처분 이중과세", tone: "danger" };
  } else if (activeScenario.sec22ExcessEarnedWon > 0) {
    badge = { text: "소득세 한도 초과 · 근로소득 전환", tone: "warn" };
  }

  const isNonRealisticInterim = isRealisticRetirement === "non_realistic_interim";

  const headline = isNonRealisticInterim
    ? `법인세법상 현실적 퇴직 미충족(임의 중간정산) — 당기 법인 손금 인정 0원 (지급액 ${formatKrw(plannedSeveranceWon)} 전액 업무무관 가지급금 · 인정이자 상여처분 위험)`
    : bylawStatus === "no_bylaw"
      ? `정관 미비 1배수 손금한도 ${formatKrw(Number(noBylawCorpCapBig))} 적용 — 법인+개인 합산 세금 ${formatKrw(activeScenario.totalCombinedTaxWon)} (실효 ${formatPct(activeScenario.effCombinedRate, 2)})`
      : activeScenario.totalEarnedConvertedWon > 0
        ? `퇴직소득 인정한도 ${formatKrw(activeScenario.allowedRetIncomeWon)} · 초과 ${formatKrw(activeScenario.totalEarnedConvertedWon)} 과세전환 — 총 세금 ${formatKrw(activeScenario.totalCombinedTaxWon)} (실효 ${formatPct(activeScenario.effCombinedRate, 2)})`
        : `지급액 ${formatKrw(plannedSeveranceWon)} 전액 퇴직소득 인정 — 총 세금 ${formatKrw(activeScenario.totalCombinedTaxWon)} (실효 ${formatPct(activeScenario.effCombinedRate, 2)})`;

  const baseComparisonSummary = [
    `구간별 한도 산정 결과 2012~2019년(3배수, ${periods.m2Sec22}개월) ${formatKrw(Number(cap1219Big))} + 2020년 이후(2배수, ${periods.m3Sec22}개월) ${formatKrw(Number(cap20PlusBig))}` +
      (periods.m1Sec22 > 0 ? ` + 2011년 이전 안분·선택분(${periods.m1Sec22}개월)을 합산해 ` : "으로 ") +
      `전액 퇴직소득으로 인정받을 수 있는 최대 지급액은 ${formatKrw(Number(optimalCapPayoutBig))}입니다.`,
    `계획 지급액 ${formatKrw(plannedSeveranceWon)} 지급 시 적격 정관이 구비되면 합산 세금이 ${formatKrw(scenarioB_withBylaw.totalCombinedTaxWon)}(${formatPct(scenarioB_withBylaw.effCombinedRate, 2)})이나, 정관 위임 규정이 미비·부인되면 법인 손금불산입(${formatKrw(scenarioC_noBylaw.incCorpTotalWon)})과 대표 상여처분으로 총 세금이 ${formatKrw(scenarioC_noBylaw.totalCombinedTaxWon)}(${formatPct(scenarioC_noBylaw.effCombinedRate, 2)})까지 늘어납니다.`,
  ].join(" ");

  const summary = isNonRealisticInterim
    ? `법인세법 시행령 제44조제1항·제2항 및 시행규칙 제22조제2항·제3항에 따라 법정 사유 없는 재직 중 임원 중간정산은 현실적인 퇴직에 해당하지 않아 당기 법인 손금으로 인정되지 않으며(0원), 실제 퇴직 시까지 전액 업무무관 가지급금(인정이자 상여처분 + 차입금 지급이자 손금불산입)으로 봅니다. 소득세법상 퇴직소득 여부는 소득세법 시행령 제43조제2항으로 따로 판정합니다 — 근로자퇴직급여 보장법 시행령 제3조제1항 각 호의 사유나 퇴직연금제도 폐지로 미리 받은 경우에는 임원도 지급받은 날 퇴직한 것으로 보아 퇴직소득이 되고, 그 사유에도 해당하지 않을 때에만 당기 퇴직소득이 0원입니다. [참고: 향후 적법한 현실적 퇴직 사유를 갖추어 지급한다고 가정할 경우 — ${baseComparisonSummary}]`
    : baseComparisonSummary;

  // 실무 경보
  const alerts = [];
  if (isRealisticRetirement === "non_realistic_interim") {
    alerts.push({
      level: "danger",
      tag: "가지급금 중대 경보",
      title: "법정 사유 없는 임원 재직 중 퇴직금 중간정산은 전액 손금불산입 및 업무무관 가지급금으로 간주됩니다",
      body: "법인세법 시행령 제44조제2항제5호 및 시행규칙 제22조제2항·제3항에 따라 임원은 실제 퇴임하거나 정관에 위임된 법정 사유(3개월 이상 장기요양, 1년 이상 무주택 세대주의 3개월 내 주택 취득, 천재지변)가 아니면 중간정산이 손금으로 인정되지 않으며, 실제 퇴직 시까지 업무무관 가지급금(인정이자 상여처분 + 차입금 지급이자 손금불산입)으로 봅니다. 인정이자는 가중평균차입이자율이 원칙이고, 이를 적용할 수 없거나 대여기간이 5년을 넘는 경우·법인이 신고와 함께 선택한 경우에 당좌대출이자율 연 4.6%를 씁니다(법인세법 시행령 제89조제3항·시행규칙 제43조제2항). 소득세법상 퇴직소득 여부는 사유 범위가 다른 소득세법 시행령 제43조제2항으로 따로 확인해야 합니다.",
    });
  }
  if (noBylawExtraTaxPenaltyWon > 0) {
    alerts.push({
      level: bylawStatus === "no_bylaw" ? "danger" : "warn",
      tag: "정관 규정 점검",
      title: `정관(또는 주총 위임 규정) 미비·부인 시 법인+개인 세금이 ${formatKrw(noBylawExtraTaxPenaltyWon)} 추가 발생합니다`,
      body: `정관에 임원 퇴직급여 지급배수 근거가 없으면 법인세법 시행령 제44조제4항제2호(직전 1년 총급여×1/10×근속연수, 1개월 미만 버림) 1배수 한도인 ${formatKrw(Number(noBylawCorpCapBig))}만 손금 인정되고 초과분 ${formatKrw(scenarioC_noBylaw.corpDisallowedBonusWon)}은 법인세 추징(${formatKrw(scenarioC_noBylaw.incCorpTotalWon)})과 근로소득 상여처분을 동시에 받습니다. 퇴직 직전 특정 임원만을 위해 배수를 급히 올린 규정도 법인세법 시행령 제44조제4항제1호·제5항의 퇴직급여 규정으로 인정되지 않아 같은 1배수 한도가 적용될 수 있습니다.`,
    });
  }
  if (scenarioB_withBylaw.sec22ExcessEarnedWon > 0) {
    alerts.push({
      level: "warn",
      tag: "3배수 vs 2배수 이중구조",
      title: `적격 정관이 있어도 소득세법 §22③ 한도 초과분 ${formatKrw(scenarioB_withBylaw.sec22ExcessEarnedWon)}은 근로소득 한계세율(${formatPct(scenarioB_withBylaw.excessMarginalRate, 2)})로 과세됩니다`,
      body: "정관 지급배수는 '법인세 손금산입 한도'일 뿐이며, 개인 소득세는 2012~2019년 3배수·2020년 이후 2배수 한도를 초과하는 금액을 무조건 퇴직연도 근로소득으로 합산 과세합니다. 한도 초과분을 퇴직금으로 한꺼번에 받을지, 재직 중 적정 급여·배당으로 분산할지 사전 비교가 필요합니다.",
    });
  }
  if (periods.totalIsSum) {
    alerts.push({
      level: "warn",
      tag: "근무기간 확인",
      title: "직접 입력한 구간들이 하나의 이어진 근무기간으로 맞춰지지 않아 전체 기간을 합계로 계산했습니다",
      body: `가운데 구간(2012~2019)이 96개월보다 짧은데 앞뒤 구간에 모두 근무기간이 있거나, 입력한 월수·일수에 맞는 취임일·퇴직일이 달력에 없습니다. 구간별 월수와 남은 일수를 더해(31일을 1개월로) 전체 ${periods.raw.total.fullMonths}개월 ${periods.raw.total.remDays}일로 보았으므로 근속연수와 한도가 실제와 1개월 안팎 다를 수 있습니다. 취임일과 퇴직일을 아시면 달력 입력으로 다시 계산해 주세요.`,
    });
  }
  if (periods.raw.total.remDays > 0) {
    alerts.push({
      level: "ok",
      tag: "세법 3중 끝수 규칙 반영",
      title: `1개월 미만 잔여 일수(${periods.raw.total.remDays}일)에 대한 3가지 세법 조문별 절상·절사 차이를 모두 구분 반영했습니다`,
      body: `소득세법 §22④1호 임원한도 월수는 1개월 미만 절상(합계 구간월수 반영), 소득세법 §48① 퇴직소득공제 근속연수는 1년 미만 절상(${periods.serviceYearsSec48}년), 반면 정관 미비 시 법인세법 시행규칙 §22⑤ 1배수 손금한도는 1개월 미만을 버림(${periods.corpRule22Months}개월 = ${(periods.corpRule22Months / 12).toFixed(2)}년)으로 각각 정밀 적용했습니다.`,
    });
  }

  // 표 1: 구간별 근속기간 절상/절사 및 소득세법 §22③·법인세법 §44④ 한도 산출 명세
  const excludedNote = excludedMonths > 0 ? ` · 제외월수 ${excludedMonths}개월 차감(영 §105① 단서)` : "";
  const periodCapRows = [
    {
      cells: [
        { text: "① 2011.12.31 이전 근무분 (한도 미적용)", note: pre2012Method === "hypothetical_2011" ? "2011.12.31 당시 정관 규정 퇴직가정액 선택법" : `법정 월수 안분법 (${periods.m1Sec22}개월 / 전체 ${periods.mTotSec22}개월)` },
        `${periods.raw.pre2012.fullMonths}개월 ${periods.raw.pre2012.remDays}일 → 절상 ${periods.m1Sec22}개월`,
        "-",
        "한도 없음 (100% 퇴직소득)",
        formatKrw(activeScenario.pre2012ExemptWon),
      ],
      rowClass: "",
    },
    {
      cells: [
        { text: "② 2012.01.01 ~ 2019.12.31 근무분", note: "2019.12.31 소급 3년(3년 미만 시 해당 기간) 연평균 총급여 × 1/10 × 월수/12 × 3배" },
        `${periods.raw.p2012_2019.fullMonths}개월 ${periods.raw.p2012_2019.remDays}일 → 절상 ${periods.m2Sec22}개월`,
        formatKrw(Number(avgPay1219Big)),
        "3배수 (소득세법 §22③)",
        formatKrw(Number(cap1219Big)),
      ],
      rowClass: "",
    },
    {
      cells: [
        { text: "③ 2020.01.01 이후 근무분", note: "퇴직일 소급 3년(3년 미만 시 해당 기간) 연평균 총급여 × 1/10 × 월수/12 × 2배" },
        `${periods.raw.post2020.fullMonths}개월 ${periods.raw.post2020.remDays}일 → 절상 ${periods.m3Sec22}개월`,
        formatKrw(Number(avgPay20PlusBig)),
        "2배수 (소득세법 §22③)",
        formatKrw(Number(cap20PlusBig)),
      ],
      rowClass: "",
    },
    {
      cells: [
        {
          text: "전액(100%) 퇴직소득 인정 최대 지급한도 (근로소득 전환 0원 상한)",
          note: periods.m1Sec22 > 0 && pre2012Method === "pro_rata" && scenarioB_withBylaw.allowedRetIncomeWon !== Number(optimalCapPayoutBig)
            ? `퇴직소득공제 근속연수(법 §48①): ${periods.serviceYearsSec48}년${excludedNote} · 계획액(${formatKrw(plannedSeveranceWon)}) 지급 시에는 2011이전 안분액 증가로 퇴직소득 인정액이 ${formatKrw(scenarioB_withBylaw.allowedRetIncomeWon)}이 됨`
            : `퇴직소득공제 근속연수(1년 미만 절상, 법 §48①): ${periods.serviceYearsSec48}년${excludedNote}`,
        },
        `전체 ${periods.raw.total.fullMonths}개월 ${periods.raw.total.remDays}일`,
        "-",
        "근로소득 전환 0원 최대액",
        formatKrw(Number(optimalCapPayoutBig)),
      ],
      rowClass: "row-total",
    },
    {
      cells: [
        { text: "[비교] 정관 규정 미비 시 법인세 1배수 손금한도", note: "법인세법 시행령 §44④2호 · 시행규칙 §22⑤ (1년 미만 월할, 1개월 미만 불산입 절사)" },
        `절사 ${periods.corpRule22Months}개월 (${(periods.corpRule22Months / 12).toFixed(2)}년)`,
        formatKrw(last1YrTotalSalaryWon),
        "1배수 (초과분 손금불산입+상여)",
        formatKrw(Number(noBylawCorpCapBig)),
      ],
      rowClass: bylawStatus === "no_bylaw" ? "row-warn" : "row-sub",
    },
  ];

  // 표 2: 3개 시나리오 법인+개인 세부담 정밀 비교표
  const scenarioCompareRows = [
    {
      cells: [
        "지급 퇴직금 총액",
        formatKrw(scenarioA_limitFit.payoutWon),
        formatKrw(scenarioB_withBylaw.payoutWon),
        formatKrw(scenarioC_noBylaw.payoutWon),
      ],
      rowClass: "",
    },
    {
      cells: [
        "퇴직소득 과세 인정 금액",
        formatKrw(scenarioA_limitFit.allowedRetIncomeWon),
        formatKrw(scenarioB_withBylaw.allowedRetIncomeWon),
        formatKrw(scenarioC_noBylaw.allowedRetIncomeWon),
      ],
      rowClass: "",
    },
    {
      cells: [
        { text: "근로소득 과세 전환 · 상여처분 금액", note: "②는 §22③ 한도초과 전환(손금 인정) / ③은 법인 손금불산입 상여처분 포함" },
        formatKrw(scenarioA_limitFit.totalEarnedConvertedWon),
        formatKrw(scenarioB_withBylaw.totalEarnedConvertedWon),
        formatKrw(scenarioC_noBylaw.totalEarnedConvertedWon),
      ],
      rowClass: scenarioB_withBylaw.totalEarnedConvertedWon > 0 || scenarioC_noBylaw.totalEarnedConvertedWon > 0 ? "row-warn" : "",
    },
    {
      cells: [
        `퇴직소득세 (지방소득세 포함 · 근속 ${periods.serviceYearsSec48}년)`,
        formatKrw(scenarioA_limitFit.retTax.totalTaxWon),
        formatKrw(scenarioB_withBylaw.retTax.totalTaxWon),
        formatKrw(scenarioC_noBylaw.retTax.totalTaxWon),
      ],
      rowClass: "",
    },
    {
      cells: [
        { text: "근로소득세 증분 (지방소득세 포함)", note: `퇴직연도 기본 급여 ${formatKrw(retireYearRegularSalaryWon)}(기본 세액 ${formatKrw(baseEarnedTax.totalTaxWon)}) 합산 순증분` },
        formatKrw(scenarioA_limitFit.incEarnedTotalWon),
        formatKrw(scenarioB_withBylaw.incEarnedTotalWon),
        formatKrw(scenarioC_noBylaw.incEarnedTotalWon),
      ],
      rowClass: "",
    },
    {
      cells: [
        { text: "법인 손금불산입 추가 법인세 (지방세 포함)", note: isSmallRentalCorp ? "소규모 임대법인 세율(20%↑ + 지방 10%)" : "2026 일반법인 누진세율(10·20·22·25% + 지방 10%)" },
        formatKrw(scenarioA_limitFit.incCorpTotalWon),
        formatKrw(scenarioB_withBylaw.incCorpTotalWon),
        formatKrw(scenarioC_noBylaw.incCorpTotalWon),
      ],
      rowClass: scenarioC_noBylaw.incCorpTotalWon > 0 ? "row-warn" : "",
    },
    {
      cells: [
        "법인 + 개인 합산 총 세부담",
        formatKrw(scenarioA_limitFit.totalCombinedTaxWon),
        formatKrw(scenarioB_withBylaw.totalCombinedTaxWon),
        formatKrw(scenarioC_noBylaw.totalCombinedTaxWon),
      ],
      rowClass: "row-total",
    },
    {
      cells: [
        "지급액 대비 합산 실효세율",
        formatPct(scenarioA_limitFit.effCombinedRate, 2),
        formatPct(scenarioB_withBylaw.effCombinedRate, 2),
        formatPct(scenarioC_noBylaw.effCombinedRate, 2),
      ],
      rowClass: "row-sub",
    },
    {
      cells: [
        "대표·임원 개인 세후 실수령액 (법인 추가세금 차감 전)",
        formatKrw(scenarioA_limitFit.execNetCashWon),
        formatKrw(scenarioB_withBylaw.execNetCashWon),
        formatKrw(scenarioC_noBylaw.execNetCashWon),
      ],
      rowClass: "",
    },
    {
      cells: [
        "법인 추가 법인세까지 반영한 실질 순효익",
        formatKrw(scenarioA_limitFit.combinedNetBenefitWon),
        formatKrw(scenarioB_withBylaw.combinedNetBenefitWon),
        formatKrw(scenarioC_noBylaw.combinedNetBenefitWon),
      ],
      rowClass: "row-total",
    },
  ];

  // 표 3: 현재 선택 시나리오의 퇴직소득세(소득세법 §48·§55②) 산출 단계별 검산표
  const retStepRows = [
    {
      cells: ["1. 퇴직소득 인정 과세대상 금액", formatKrw(activeScenario.allowedRetIncomeWon), "법인 손금인정액 중 소득세법 §22③ 한도 내 금액"],
      rowClass: "",
    },
    {
      cells: [`2. 근속연수공제 (${periods.serviceYearsSec48}년 · 1년 미만 절상)`, formatKrw(activeScenario.retTax.serviceDedWon), "소득세법 §48①1호 (5년↓ 100만, 10년↓ +200만, 20년↓ +250만, 20년↑ +300만/년)"],
      rowClass: "",
    },
    {
      cells: ["3. 환산급여 [(1 - 2) × 12 ÷ 근속연수]", formatKrw(activeScenario.retTax.convertedSalaryWon), "연환산 기준 금액"],
      rowClass: "",
    },
    {
      cells: ["4. 환산급여공제", formatKrw(activeScenario.retTax.convertedDedWon), "소득세법 §48①2호 (800만↓ 100%, 7천만↓ +60%, 1억↓ +55%, 3억↓ +45%, 3억↑ +35%)"],
      rowClass: "",
    },
    {
      cells: ["5. 퇴직소득 과세표준 (3 - 4)", formatKrw(activeScenario.retTax.taxBaseWon), "소득세법 §55① 8단계 기본세율(6%~45%) 적용 기준"],
      rowClass: "row-sub",
    },
    {
      cells: ["6. 환산산출세액", formatKrw(activeScenario.retTax.convertedTaxWon), "퇴직소득 과세표준 × 기본세율 - 누진공제"],
      rowClass: "",
    },
    {
      cells: ["7. 퇴직소득 결정세액 (국세 = 6 ÷ 12 × 근속연수) + 지방소득세(10%)", `${formatKrw(activeScenario.retTax.natTaxWon)} + ${formatKrw(activeScenario.retTax.localTaxWon)} = ${formatKrw(activeScenario.retTax.totalTaxWon)}`, "소득세법 §55② · 지방세법 §92④·§103조의13①"],
      rowClass: "row-total",
    },
  ];

  const kpis = [
    {
      label: isNonRealisticInterim ? "[현실적 퇴직 가정] 최대 퇴직소득 한도" : "전액 퇴직소득 최대 지급한도 (전환 0원)",
      tag: `${periods.serviceYearsSec48}년 근속 기준`,
      value: formatKrw(Number(optimalCapPayoutBig)),
      sub: `현실적 퇴직 충족 시 한도 맞춤 세금 ${formatKrw(scenarioA_limitFit.totalCombinedTaxWon)} (실효 ${formatPct(scenarioA_limitFit.effCombinedRate, 2)})`,
      tone: isNonRealisticInterim ? "highlight" : "optimal",
    },
    isNonRealisticInterim
      ? {
        label: "비현실적 중간정산 가지급금 전환액",
        tag: "당기 법인 손금 0원",
        value: formatKrw(plannedSeveranceWon),
        sub: "실제 퇴직 전까지 전액 업무무관 가지급금(인정이자 상여) · 아래 비교표는 현실적 퇴직 가정 시 참고치",
        tone: "warn",
      }
      : {
        label: "현재 설정(계획액) 총 세부담",
        tag: bylawStatus === "valid_bylaw" ? "적격 정관 기준" : "정관 미비 기준",
        value: formatKrw(activeScenario.totalCombinedTaxWon),
        sub: `퇴직세 ${formatKrw(activeScenario.retTax.totalTaxWon)} + 근로세 ${formatKrw(activeScenario.incEarnedTotalWon)} + 법인세 ${formatKrw(activeScenario.incCorpTotalWon)}`,
        tone: activeScenario.totalEarnedConvertedWon > 0 ? "warn" : "optimal",
      },
    {
      label: "정관 미비·부인 시 추가 세금 리스크",
      tag: noBylawExtraTaxPenaltyWon > 0 ? "이중과세 경보" : "추가 위험 없음",
      value: formatKrw(noBylawExtraTaxPenaltyWon),
      sub: `정관 구비(${formatPct(scenarioB_withBylaw.effCombinedRate, 2)}) → 정관 미비(${formatPct(scenarioC_noBylaw.effCombinedRate, 2)})`,
      tone: noBylawExtraTaxPenaltyWon > 0 ? "highlight" : "optimal",
    },
  ];

  const statutes = [
    "소득세법 제22조제3항·제4항 · 시행령 제42조의2제5항·제6항 (임원 퇴직소득 한도: 2011.12.31 이전 근무분 안분/선택 차감 후 2012~2019년 3배수 + 2020년 이후 2배수, 1개월 미만 1개월 절상, 한도 초과분 근로소득 의제)",
    "소득세법 제48조제1항·제2항 · 제55조제1항·제2항 · 시행령 제105조제1항 (퇴직소득 근속연수 1년 미만 1년 절상, 근속연수공제, 12배수 환산급여 및 환산급여공제, 연분연승 산출세액)",
    "법인세법 제26조 · 시행령 제44조제1항·제2항·제4항·제5항 · 시행규칙 제22조제2항·제3항·제5항 (현실적 퇴직 요건, 정관·위임 규정 손금한도, 정관 미비 시 퇴직 소급 1년 총급여×1/10×근속연수[1년 미만 월할·1개월 미만 불산입] 초과분 손금불산입·상여처분)",
    "소득세법 제20조제1항제3호·제47조·제59조 (법인세법상 상여처분액의 근로소득 과세, 근로소득공제 2,000만 원 한도, 근로소득세액공제)",
    "법인세법 제55조제1항·제60조의2제1항 (2026 시행 법인세율 10%·20%·22%·25%, 소규모 부동산임대법인 200억 이하 20% 및 법인지방소득세 10%)",
  ];

  const cautions = [
    "근로소득 전환분 및 상여처분액에 대한 국민건강보험료·장기요양보험료 정산 증분(2026 직장 보수월액 상한 범위 내 부과)은 개인별 기존 보수월액에 따라 달라지므로 세금 합계와 별도로 확인하시기 바랍니다.",
    "정관 또는 정관 위임 임원퇴직급여지급규정이 형식상 존재하더라도, 퇴직에 임박해 특정 대표이사·지배주주만을 위해 배수를 급격히 인상한 경우에는 법인세법 시행령 제44조제4항제1호·제5항의 임원 퇴직급여 규정으로 인정되지 않아, 같은 조 제4항제2호의 1배수 산식 금액을 넘는 부분이 손금불산입될 수 있습니다(대법원 2016.2.18. 선고 2015두50153 판결).",
    "직원에서 임원으로 승진할 때 현실적 퇴직으로 퇴직금을 이미 정산받은 경우 임원 퇴직소득 한도 근무기간은 임원 취임일부터 기산합니다(국세청 서면-2024-원천-1030, 2024.12.19).",
  ];
  if (excludedMonths > 0) {
    cautions.push(`입력한 제외월수 ${excludedMonths}개월은 소득세법 시행령 제105조제1항 단서에 따라 퇴직소득세 근속연수에서만 뺐습니다. 임원 퇴직소득 한도의 근무기간(소득세법 제22조제4항제1호)과 정관 미비 시 법인 1배수 근속연수(법인세법 시행규칙 제22조제5항)에는 제외 규정이 없어 줄이지 않았으므로, 제외기간의 성격에 따라 달리 볼 여지가 있으면 개별 검토가 필요합니다.`);
  }

  return {
    valid: true,
    schemaVersion: SCHEMA_VERSION,
    asOfDate: AS_OF_DATE,
    basisLabel: BASIS_LABEL,
    periods,
    caps: {
      avgPay1219Won: Number(avgPay1219Big),
      avgPay20PlusWon: Number(avgPay20PlusBig),
      cap1219Won: Number(cap1219Big),
      cap20PlusWon: Number(cap20PlusBig),
      post2011StatutoryCapWon: Number(post2011StatutoryCapBig),
      personalSec22LimitWon: Number(personalLimitBig),
      optimalCapPayoutWon: Number(optimalCapPayoutBig),
      noBylawCorpCapWon: Number(noBylawCorpCapBig),
      validBylawCapWon: Number(validBylawCapBig),
    },
    baseEarnedTax,
    corpTaxBefore,
    activeScenario,
    scenarioA_limitFit,
    scenarioB_withBylaw,
    scenarioC_noBylaw,
    noBylawExtraTaxPenaltyWon,
    statutes,
    cautions,
    view: {
      badge,
      headline,
      summary,
      kpis,
      tables: [
        {
          id: "period-cap-table",
          title: "1. 구간별 근속기간 절상·절사 및 소득세법 §22③ · 법인세법 §44④ 한도 산출표",
          headers: [
            { label: "근무 구간 및 법령 기준" },
            { label: "법정 기간 산정 (끝수 처리)" },
            { label: "기준 연평균/연간 총급여", num: true },
            { label: "적용 배수" },
            { label: "구간별 한도 금액", num: true },
          ],
          rows: periodCapRows,
        },
        {
          id: "scenario-compare-table",
          title: "2. 퇴직금 지급 3대 시나리오 법인+개인 총 세부담 비교 (지방소득세 10% 포함)",
          headers: [
            { label: "비교 항목" },
            { label: "① 세법 한도 맞춤 지급 (전액 퇴직소득)", num: true },
            { label: "② 계획액 지급 (적격 정관 구비)", num: true },
            { label: "③ 계획액 지급 (정관 미비·부인 페널티)", num: true },
          ],
          rows: scenarioCompareRows,
        },
        {
          id: "retirement-step-table",
          title: `3. 현재 설정 기준 퇴직소득세(소득세법 §48·§55② · 근속 ${periods.serviceYearsSec48}년) 산출 검산표`,
          headers: [
            { label: "산출 단계" },
            { label: "산출 금액", num: true },
            { label: "적용 산식 및 조문" },
          ],
          rows: retStepRows,
        },
      ],
      alerts,
    },
  };
}

export function formatSummaryText(result) {
  if (!result || !result.valid) return "";
  const a = result.scenarioA_limitFit;
  const b = result.scenarioB_withBylaw;
  const c = result.scenarioC_noBylaw;
  return [
    `[재무해결사 임원 퇴직금 한도(3배수·2배수) & 세부담 시뮬레이션 요약]`,
    `- 기준: ${result.basisLabel}`,
    `- 종합 판정: ${result.view.headline}`,
    `- 구간별 한도: 2012~2019(3배수, ${result.periods.m2Sec22}개월) ${formatKrw(result.caps.cap1219Won)} + 2020이후(2배수, ${result.periods.m3Sec22}개월) ${formatKrw(result.caps.cap20PlusWon)} → 정관 조건을 반영한 지급 한도 ${formatKrw(result.caps.optimalCapPayoutWon)}`,
    `- ① 한도 맞춤(${formatKrw(a.payoutWon)}): 총 세금 ${formatKrw(a.totalCombinedTaxWon)} (실효 ${formatPct(a.effCombinedRate, 2)})`,
    `- ② 적격 정관 구비(${formatKrw(b.payoutWon)}): 퇴직세 ${formatKrw(b.retTax.totalTaxWon)} + 근로세 증분 ${formatKrw(b.incEarnedTotalWon)} + 법인세 ${formatKrw(b.incCorpTotalWon)} = 총 ${formatKrw(b.totalCombinedTaxWon)} (실효 ${formatPct(b.effCombinedRate, 2)})`,
    `- ③ 정관 미비 페널티(${formatKrw(c.payoutWon)}, 법인 1배수 한도 ${formatKrw(result.caps.noBylawCorpCapWon)}): 퇴직세 ${formatKrw(c.retTax.totalTaxWon)} + 근로세 증분 ${formatKrw(c.incEarnedTotalWon)} + 추가 법인세 ${formatKrw(c.incCorpTotalWon)} = 총 ${formatKrw(c.totalCombinedTaxWon)} (실효 ${formatPct(c.effCombinedRate, 2)})`,
    `※ 본 결과는 사전 검토용이며 실행 전 정관·주총 의사록·급여대장 원문에 대한 공인회계사의 개별 검토를 받으시기 바랍니다.`,
  ].join("\n");
}
