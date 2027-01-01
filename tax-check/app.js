import * as E from "./engine.js?v=20270102a";

/* ==========================================================================
 * 화면 판본. index.html(data-schema-version·#result-template) → app.js → engine.js
 * 모두 같은 문자열이어야만 화면을 활성화하고 계산을 실행한다.
 * ========================================================================== */
const APP_SCHEMA_VERSION = "20270102a";
const VERSION_MESSAGE = "새 판이 배포되어 화면과 계산 엔진의 판이 서로 다릅니다. 페이지를 새로고침한 뒤 다시 계산해 주세요.";

/* ==========================================================================
 * 입력 화면 배치. 칸의 종류·선택지·활성 조건은 엔진의 FIELD_SPECS 가 정본이고
 * 여기는 단위·도움말·묶음만 정한다. (scale: 10000 = 만 원 입력 → 원, 0.01 = % → 소수)
 * ========================================================================== */
const MAN = { unit: "만 원", scale: 10_000 };
const YEAR = { unit: "년", scale: 1 };

const FIELD_UI = {
  timing: { full: true, hint: `기준일 현재 거래 또는 2027.1.1 시행 확정 세법(${E.NEXT_YEAR_CHANGES}) 모드를 선택해 계산합니다. 2026년 중 이미 지난 날짜는 상담으로 안내합니다.` },
  // 01
  assetType: { full: true, hint: "상가·토지는 사업용 상가·일반 토지 기준입니다. 비사업용 토지(기본세율 +10%p)와 농지(유상취득세 3%)는 계산하지 않습니다" },
  marketPrice: { ...MAN, placeholder: "예: 150000", hint: "매매사례가·감정평가액 등 상증세법상 시가" },
  acqPrice: { ...MAN, placeholder: "예: 70000", hint: "실지거래가액 기준. 확인할 수 없으면 0이 아니라 매매사례가액·감정가액·환산취득가액 순으로 넣습니다(소득세법 §97①1호)" },
  expenses: { ...MAN, placeholder: "예: 3000", hint: "취득세·중개보수·자본적 지출 합계 (없으면 0)" },
  debt: { ...MAN, placeholder: "예: 50000", hint: "당해 자산 담보 대출 및 임대보증금 (없으면 0)" },
  relationship: { full: true, hint: "조부모 → 손자녀 증여 선택 시 세대생략 할증(30%, 미성년자이면서 채무 차감 전 시가 20억 원 초과 시 40%, 상증세법 §57①)을 반영합니다" },
  skipHeirSubstitute: { full: true, hint: "수증자의 부모(최근친 직계비속)가 먼저 사망하여 대습으로 증여받는 경우 세대생략 할증이 제외됩니다(상증세법 §57① 단서)" },
  holdingYears: { ...YEAR, placeholder: "예: 10", hint: "1년 11개월이면 1. 2년 미만은 단기세율, 3년 이상은 장기보유특별공제" },
  residenceYears: { ...YEAR, placeholder: "예: 10", hint: "1주택 비과세 거주요건·장특공 거주 공제율" },
  donorHomes: { unit: "주택", scale: 1, placeholder: "예: 1", hint: "증여자 개인이 아니라 1세대 전체 합산(배우자·동일세대 가족, 입주권·분양권 포함). 조정 2주택 +20%p · 3주택↑ +30%p 중과(2027년 양도분과 2027.1.1 이후 예정·확정신고하는 2026.5.10~12.31 양도분은 시행령이 정하는 주택이면 +5%p · +10%p)와 무상취득세 12% 예외 판정에 씁니다. 2주택 이상이면 일시적 2주택·상속·혼인·동거봉양 특례(소득세법 시행령 §155)는 판정하지 않고 비과세 없이 계산합니다" },
  regulatedAtAcquisition: { hint: "취득 당시 조정대상지역이면 1세대 1주택 비과세에 2년 거주가 필요합니다. 다만 공고일 이전에 계약하고 계약금을 낸 사실이 증빙으로 확인되고 계약금을 낸 날 무주택 세대였다면 거주요건이 없으므로 '아니오'를 고르세요(소득세법 시행령 §154① 단서 5호). 상생임대주택과 수용·해외이주·취학·근무 등 다른 예외는 계산하지 않으니 상담으로 확인하세요" },
  saleToThirdParty2027: { full: true, hint: "2027.1.1 이후 양도분부터 10년 이상 거주 · 양도가액 30억 원 이하 1세대 1주택을 특수관계인 외 제3자에게 매각하면 기본공제 연 2,500만 원이 적용됩니다(소득세법 §103① 단서 · 시행령 공포 전 법률 본문 기준 시산). 가족 간 부담부증여(①안)는 250만 원을 유지합니다" },
  ownershipShareRatio2027: { unit: "%", scale: 0.01, placeholder: "예: 100", hint: "공동명의 주택은 2,500만 원에 소유지분율을 곱해 한도를 계산합니다(최소 250만 원 보장, 소득세법 §103④). 단독명의는 100 입력" },
  regulatedArea: { hint: "양도세 다주택 중과와 취득세 중과 판정에 씁니다" },
  heavyTaxExempt: { full: true, hint: "양도 주택이 장기임대주택, 상속 5년 내 주택, 일시적 2주택 등 1세대 1주택 특례 주택(보유 2년, 취득 당시 조정대상지역이면 보유 중 거주 2년까지 모두 채운 경우만. 공고일 이전에 계약하고 계약금을 낸 사실이 증빙으로 확인되고 계약금을 낸 날 무주택 세대였거나, 상생임대주택 요건과 양도기한을 갖췄다면 거주 2년은 필요 없음(시행령 §155조의3①). 같은 세대원에게 넘기면 해당하지 않음, 시행령 §154① 단서 5호·§167조의10①15호), 소형 신축·지방 미분양·인구감소지역 주택이면 '예'. 다른 주택이 수도권·광역시·특별자치시 밖 기준시가 3억 원 이하 등으로 주택 수에서 빠질 때는, 빼고 남는 주택이 이 주택 1채뿐이면 '예', 빼고도 2채 이상이면 '아니오'입니다(소득세법 시행령 §167조의10① · §167조의3①). 3주택에서 1채가 빠져 2주택이 되면 +30%p가 아니라 +20%p 중과이므로 상담으로 확인하세요. 그 밖에 불확실해도 상담으로 확인하세요" },
  assessedValue: { ...MAN, placeholder: "예: 105000", hint: "조정지역 3억 원 이상이면 무상취득세 12% 중과 판정" },
  doneePriorHomes: { unit: "주택", scale: 1, placeholder: "예: 0", hint: "수증자 1세대 기준(지방세법 시행령 §28조의3: 배우자·미혼 30세 미만 등 합산, 입주권·분양권·주거용 오피스텔 포함; 단 미혼 30세 미만이라도 주민등록이 분리되고 직전 12개월 소득이 기준 중위소득 40% 이상 등으로 독립생계를 유지하면 별도 세대, §28조의3②1호)에서 이 주택을 뺀 기존 주택 수" },
  acqPaidHeavyExempt: { full: true, hint: "일시적 2주택(지방세법 시행령 §28조의5)은 일반세율(1~3%) 적용. 종전 자산에는 입주권·분양권·주거용 오피스텔도 들어갑니다. 배우자나 함께 사는 자녀처럼 주는 사람과 같은 세대이면 세대의 주택 수가 그대로여서 해당하지 않습니다. 조정대상지역 지정고시일 이전에 계약하고 계약금을 낸 경우(지방세법 §13조의2④)와 그 밖의 중과 제외 특례(§28조의2·§28조의4)는 상담으로 안내합니다" },
  over85Sqm: {},
  debtAssumptionProven: { full: true, hint: "금융기관 부채증명·확정일자 임대차계약 등. 증명하지 못하면 채무를 빼지 않고 전체를 증여로 봅니다(상증세법 §47③)" },
  acqPayProven: { full: true, hint: "증명하지 못한 채무분은 증여 취득세율이 적용됩니다(지방세법 §7⑪⑫)" },
  hasPriorGift: { full: true, hint: "있으면 합산과세 계산이 필요해 증여세와 합계를 계산하지 않습니다" },
  priorDeductionUsed: { ...MAN, placeholder: "예: 0", hint: "조부모·다른 자녀·다른 친족 등 같은 공제 그룹(상증세법 §53)에서 10년 내 이미 공제받은 금액(혼인·출산 공제 제외). 없으면 0" },
  marriageBirth: { full: true },
  // 02
  businessType: { full: true },
  operatingProfit: { ...MAN, placeholder: "예: 30000", hint: "법인전환 전 개인사업자 순이익 (건보료 차감 전)" },
  ceoHealthType: { full: true, hint: "상근·월 60시간 이상 근로자(친족·단기 포함)를 1명 이상 고용한 개인사업장 대표는 직장가입자입니다. 비상근 근로자나 월 60시간 미만 단시간근로자만 고용한 사업주는 제외(지역가입자, 국민건강보험법 §6② · 시행령 §9 1·4호)" },
  maxEmployeeMonthlyWage: { ...MAN, placeholder: "예: 400", hint: "대표 확인소득의 월 환산액이 사업장 최고 보수월액 근로자보다 낮으면 이 금액을 하한으로 건강보험료를 계산합니다(건보령 §38③1호)" },
  nonFamilyEmployees: { unit: "명", scale: 1, placeholder: "예: 0", hint: "매월 말 비친족 상시근로자 수 평균(소수 둘째 자리까지 허용, 0.01 미만 버림 — 법인령 §42⑤ · 조특령 §26조의4③). 친족·단시간·1년 미만 계약자는 제외하되 연속 갱신으로 총 1년 이상인 계약자는 포함합니다(법인령 §42④3호). 5명 미만은 소규모 임대법인 판정에만 쓰며 개인 건보 가입 유형과 별개입니다" },
  personalDeduction: { ...MAN, placeholder: "예: 150", hint: "본인 기본공제 150만 원 (부양가족 추가 가능)" },
  regionalPropertyBase: { ...MAN, placeholder: "예: 30000", hint: "지역건보 재산분 간편 추정용(과표×0.14%, 없으면 0). 실제 보험료는 재산등급 점수×211.5원×12개월(건보령 §44② · 별표 4)이라 과표 1억~10억 원에서는 이 추정의 약 2~8배, 1억 원 미만에서는 약 8배 이상입니다" },
  regionalPropertyExactGrade: { full: true, hint: "'예'를 고르거나 2027년 이후 거래 모드를 고르면 1억 원 공제 후 재산과표에 건보령 별표 4(60등급) 점수×211.5원×12개월을 적용합니다" },
  ceoSalary: { ...MAN, placeholder: "예: 10000", hint: "법인 손금산입 + 대표자 근로소득·직장 4대보험 기준" },
  ceoDividend: { ...MAN, placeholder: "예: 2000", hint: "2,000만 원 이하 15.4% 분리 / 초과 시 종합과세+보수외 건보" },
  controllingShareRatio: { unit: "%", scale: 0.01, placeholder: "예: 100", hint: "50% 초과 시 소규모 임대법인 1차 요건" },
  passiveIncomeRatio: { unit: "%", scale: 0.01, placeholder: "예: 0", hint: "50% 이상 시 소규모 임대법인 2차 요건" },
  carCount: { full: true, hint: "2대 이상이면 법인 쪽 세부담을 계산하지 않습니다" },
  carAcqPrice: { ...MAN, placeholder: "예: 6000", hint: "8,000만 원 이상이면 연두색 번호판 부착 여부를 묻습니다 (국토부 고시 §1조의2 5호)" },
  carAnnualExpense: { ...MAN, placeholder: "예: 1800", hint: "감가 점검 '예'일 때는 연간 감가상각비(취득가÷5) 이상이어야 합니다. 운행기록부 미작성 시 한도(일반 1,500만 / 소규모 임대 500만) 초과분과 업무사용분 감가상각 한도 초과분을 합산 불산입합니다(법인령 §50조의2⑦·⑩·⑮)" },
  carBizInsurance: { full: true, hint: "전 기간 미가입 시 전액 불산입(법인령 §50조의2④2호), 일부 기간 가입은 가입일수 비율 안분이 필요해(§50조의2⑨) 계산하지 않고 상담으로 안내합니다" },
  carLogKept: {},
  carBizUseRatio: { unit: "%", scale: 0.01, placeholder: "예: 100", hint: "총 주행거리 중 업무용 사용거리 비율. 사적 사용분은 손금불산입됩니다(법인령 §50조의2④·⑤)" },
  carIncludesDepr: { hint: "업무사용분 감가상각비 중 기준일 모드는 일반 연 800만 / 소규모 임대 연 400만 초과분 불산입(법인령 §50조의2⑩)을 적용하고, 2027년 이후 거래 모드는 2027.1.1 시행 개정 한도(일반 700만 · 전기·수소차 1,000만 · 소규모 임대 400만 원, 법인세법 §27조의2③~⑤)를 선택해 반영합니다. 새 한도는 2027.1.1 이후 취득·임차하는 차량부터이고 그 전 취득·임차분은 800만 원 그대로입니다(부칙 <제22148호> §7)" },
  carDeprRegime2027: { full: true, hint: "2027.1.1 이후 취득·임차하는 업무용승용차부터 일반 700만 원·전기·수소전기자동차 1,000만 원 한도가 적용되며, 2026.12.31 이전 취득·임차분은 종전 800만 원 한도가 유지됩니다(부칙 <제22148호> §7). 소규모 임대법인은 모두 400만 원입니다" },
  greenPlateAttached: { hint: "취득가 8,000만 원 이상 미부착 시 차량 관련비용 전액 손금불산입 (법인령 §50조의2④ · 고시 §1조의2 5호)" },
  propertyType: { full: true },
  propertyMarketValue: { ...MAN, placeholder: "예: 100000", hint: "현물출자·포괄양수도 감정평가액" },
  overcrowdedZone: { hint: "부동산을 옮기는 경우 과밀억제권역이면 초기비용을 계산하지 않습니다" },
  metroExemptBusiness: { hint: "해당하면 설립 등록면허세 3배 중과에서 제외됩니다" },
  acqReliefQualified: { full: true, hint: "지특법 §57조의2④ 감면은 조특법 §32 요건(순자산 이상 출자, 소비성서비스업 제외)을 갖추고 부동산 임대·공급업이 아닌 경우에만 적용됩니다" },
  capital: { ...MAN, placeholder: "예: 30000", hint: "조특법 §32: 개인 순자산가액 이상 출자 필수" },
  setupCosts: { ...MAN, placeholder: "예: 1500", hint: "현물출자 법원인가·감정·등기 실비 (없으면 0)" },
  sincereFilingSubject: {},
  // 03
  netIncome1: { ...MAN, placeholder: "예: 60000", hint: "가중치 3 (결손은 음수)" },
  netIncome2: { ...MAN, placeholder: "예: 50000", hint: "가중치 2" },
  netIncome3: { ...MAN, placeholder: "예: 40000", hint: "가중치 1" },
  totalShares: { unit: "주", scale: 1, placeholder: "예: 100000", hint: "1주 이상 정수. 3개 연도 순손익을 모두 이 주식수로 나누므로, 최근 3년 안에 증자·감자가 있었으면 환산주식수·순손익 조정(상증령 §56③·⑤)이 필요해 이 계산과 달라집니다" },
  heldShares: { unit: "주", scale: 1, placeholder: "예: 50000", hint: "보유 지분 총 평가액 산출용" },
  netAssetValue: { ...MAN, placeholder: "예: 400000", hint: "상증령 §55 순자산가액 (자본잠식은 음수)" },
  totalAssetValue: { ...MAN, placeholder: "예: 800000", hint: "상증세법 평가액 기준 총자산. 주식 비율(80%) 분모입니다(기획재정부 재산세제과-943)" },
  bookAssetTotal: { ...MAN, placeholder: "예: 800000", hint: "부동산 비율(50%·80%) 분모. 세무상 장부가액 기준이며 토지·건물은 기준시가가 더 크면 기준시가로 넣습니다. 일부 무형자산(법인세법 시행령 §24①2호바목·사목)과 1년 내 차입·증자로 늘어난 현금·대여금·금융재산은 뺍니다(소득세법 시행령 §158④ · 기획재정부 조세법령운용과-1086)" },
  realEstateValue: { ...MAN, placeholder: "예: 200000", hint: "장부가액 기준(토지·건물은 기준시가가 더 크면 기준시가). 부동산 과다 자회사 주식 가액에 그 법인의 부동산 보유비율을 곱한 금액도 포함합니다. 50%↑ 2:3 / 80%↑ MAX(가중, 순자산) (없으면 0)" },
  otherStockValue: { ...MAN, placeholder: "예: 0", hint: "상증세법 평가액 기준. 80%↑ 시 MAX(가중, 순자산) (없으면 0)" },
  under3YearsOrLiquidating: { hint: "사업개시 3년 미만·청산·휴폐업·정관상 잔여 존속기한 3년 이내(상증령 §54④1·2·6호)이면 순자산가치 100% 단독 적용" },
  isRemaining3YrCharter: { full: true, hint: "정관상 잔여 존속기한 3년 이내 법인(상증령 §54④6호)은 순자산 100%로 평가하되 영업권 합산 제외 대상(§55③ 단서: 1·2·3호 및 3년 결손)이 아니므로 영업권 자동 계산을 함께 쓸 수 있습니다" },
  includeGoodwill: { full: true, hint: "상증령 §55③·§59②·시행규칙 §16②: max(0, 최근 3년 순손익 가중평균×50% − max(0, 자기자본)×10%) × 3년 연금현가계수(10%, 610510/161051) 원 미만 버림 합산. 부동산 80%↑·3년 미만·청산·휴폐업·3년 결손은 자동 제외" },
  equityForGoodwill: { ...MAN, placeholder: "예: 300000", hint: "재무상태표상 자본총계(세무조정 유보 반영 자기자본). 자본잠식(음수)이어도 0원을 하한으로 계산합니다(상증세법 기본통칙 63-59…2)" },
  has3YrTaxDeficitForGoodwill: { full: true, hint: "법인세법 §14②상 직전 3년 계속 결손법인은 영업권을 순자산에 합산하지 않습니다(상증령 §55③3호)" },
  hasTreasuryShares: { full: true, hint: "법인이 자기주식을 보유 중이면 보유 목적(소각·감자 vs 처분 목적 일시 보유)에 따라 분모 주식수와 자산 가산 여부가 달라집니다" },
  treasuryShares: { unit: "주", scale: 1, placeholder: "예: 10000", hint: "발행주식총수 미만 정수. 평가대상 보유주식수는 유효 발행주식수(발행주식총수 − 자기주식 수) 이하여야 합니다" },
  treasuryHoldingPurpose: { full: true, hint: "소각·감자 목적은 발행주식총수에서 차감하고, 처분 목적 일시 보유는 발행주식총수를 분모로 두고 자기주식 평가액을 자산에 더하는 연립산식으로 계산합니다(상증령 §54②·§55①)" },
  companySize: { full: true, hint: "중소·중견기업은 최대주주 할증 제외. 소액주주 양도세율은 중소기업만 10%" },
  isMajorShareholder: {},
  majorPremiumExempt: { full: true, hint: "법인세법 §14②상 직전 3개 사업연도 계속 결손(1호), 사업개시 3년 이내이면서 각 사업연도의 기업회계기준상 영업이익이 모두 0 이하(5호), 법정 신고기한 내 청산 확정(6호) 등에 해당하면 최대주주 20% 할증이 배제됩니다(상증령 §53⑧)" },
  tradeShares: { unit: "주", scale: 1, placeholder: "예: 10000", hint: "0이면 자기주식 3안은 계산하지 않습니다. 처분양도 시 증빙 있는 납부 증권거래세(0.35%)는 양도 필요경비로 차감합니다(소득세법 시행령 §163⑤1호가목). 2027.1.1 이후 회사가 주주에게서 직접 사들이는 자기주식은 취득 목적과 관계없이 주주의 차익이 의제배당으로 과세됩니다(소득세법 제17조제2항제1호의2, 2026.12.22 개정). 처분 목적 양도소득 비교는 2026.12.31까지 회사가 취득한 경우에만 해당합니다." },
  acqPricePerShare: { unit: "원/주", scale: 1, placeholder: "예: 5000", hint: "주당 취득원가 (원 단위)" },
  otherIncomeBase: { ...MAN, placeholder: "예: 10000", hint: "의제배당 종합과세 합산용 (없으면 0)" },
  isLargeStockholder: { full: true, hint: "양도일이 속하는 사업연도의 직전 사업연도 종료일 현재 본인과 특수관계 주주의 합계로 판정합니다. 직전 사업연도 종료일에 4% 미만이어도 그 뒤 주식을 취득해 합계가 4% 이상이 되면 취득일부터 대주주입니다. 40억 원 기준은 자본시장법 시행령 §178①에 따라 거래되는 벤처기업 주식만 해당합니다 (소득세법 시행령 §167조의8①2호)" },
  heldOverOneYear: {},
  spousePriorGift: { hint: "있으면 배우자 증여안을 계산하지 않습니다" },
  untaxedSourceNonCancel2027: { full: true, hint: "2027.1.1 이후 소각·감자 외 사유로 취득한 자기주식 의제배당 중 법인세 과세되지 않은 재원(자본준비금 감액배당 등) 분은 Gross-up(11%)을 적용하지 않습니다(소득세법 §17③1호의2)" },
  estateTotal: { ...MAN, placeholder: "예: 350000", hint: "상속개시일 시가 평가 총액" },
  debtsAndTaxes: { ...MAN, placeholder: "예: 19500", hint: "장례비를 제외한 공과금·채무 합계 (동거주택 담보채무 포함 · 없으면 0)" },
  funeralExpense: { ...MAN, placeholder: "예: 500", hint: "거주자 장례비용은 실비가 500만 원 미만이어도 500만 원 공제(직접 장례비 500~1,000만 + 봉안·자연장지 최대 500만, 상증령 §9②). 배우자 법정상속분 한도에서는 차감하지 않습니다(상증령 §17①2호)" },
  bequestToNonHeir: { ...MAN, placeholder: "예: 0", hint: "손자녀·사위·며느리 등에게 유언으로 주는 재산 (없으면 0)" },
  spouseAlive: {},
  childrenCount: { unit: "명", scale: 1, placeholder: "예: 2", hint: "상속을 포기한 자녀도 셉니다 (없으면 0)" },
  hasPredeceasedChild: { hint: "있으면 대습상속이라 상속세를 계산하지 않습니다" },
  ascendantsCount: { unit: "명", scale: 1, placeholder: "예: 0", hint: "부모가 계시면 부모만, 없으면 조부모 (없으면 0)" },
  hasOtherPersonalDed: { full: true, hint: "상속인·동거가족 중 미성년자·65세 이상(배우자 제외)·장애인이 있으면 '예'를 선택해 추가 인적공제를 합산합니다" },
  otherPersonalDedAmount: { ...MAN, placeholder: "예: 15000", hint: "미성년자 1천만×(19세까지 연수), 65세↑(배우자 제외) 5천만/명, 장애인 1천만×기대여명 합계(상증세법 §20① · 1년 미만은 1년). 자녀 기본공제 5천만/명은 자동 반영" },
  spouseActualShare: { ...MAN, placeholder: "예: 120000", hint: "신고기한+9개월 내 등기·명의개서 분할액 (승계 공과금·채무 차감 순액, 장례비 미차감)" },
  spouseDividedInTime: { hint: "미분할이면 실제 상속액과 무관하게 5억 원만 공제" },
  netFinancialAssets: { ...MAN, placeholder: "예: 60000", hint: "금융자산 − 금융채무의 20%(2천만 이하 전액, 1억 이하 2천만, 최대 2억 원 · 없으면 0). 최대주주·최대출자자 보유주식은 제외합니다(상증세법 §22②)" },
  cohabitingApply: { full: true, hint: "피상속인과 미성년 기간 제외 10년 이상 1세대 1주택 동거하고, 상속개시일 현재 무주택자이거나 피상속인과 공동으로 1세대 1주택을 보유한 직계비속이 상속받는 경우 적용(상증세법 §23조의2①1·3호)" },
  cohabitingHouseValue: { ...MAN, placeholder: "예: 100000", hint: "1세대 1주택 시가 중 피상속인이 보유해 상속받는 지분가액만 입력 (공동소유 시 상속인 기존 보유지분 제외, 상증세법 §23조의2①)" },
  cohabitingHouseDebt: { ...MAN, placeholder: "예: 10000", hint: "상속받는 주택 지분에 대응하는 피상속인 담보채무·임대보증금만 입력 (없으면 0)" },
  cohabitingHeirConfirmed: { full: true },
  hasPriorGifts: { full: true },
  priorGifts: { full: true, hint: "행마다 서로 다른 상속인(배우자·자녀·상속인인 직계존속)이 한 번 받은 증여를 넣습니다. 과세표준과 산출세액은 일반 증여재산공제를 전액 적용해 자동 계산합니다. 배우자 행은 1개, 최대 3행." },
  priorGiftSpecial: { full: true, hint: "하나라도 해당하면 신고서 자료가 필요해 상속세를 계산하지 않습니다" },
  installmentType: {},
  familyBizInstallmentQualified: { full: true, hint: "가업상속공제(§18조의2)를 함께 적용 예정이면 상속세·연부연납 모두 상담 안내, 공제 없이 20년 요건만 불확실하면 연부연납만 상담 안내합니다" },
  familyBizAssetValue: { ...MAN, placeholder: "예: 350000", hint: "상증령 §68②~④: 사업무관자산을 제외한 적격 기업상속재산가액. 총 상속재산(사전증여 포함) 중 이 비율에 해당하는 세액만 20년 분납 대상입니다" },
};

const FORM_SECTIONS = {
  "burdened-gift": [
    { title: "계산 기준", fields: ["timing"] },
    { title: "기본 물건 · 채무 · 관계", note: "금액은 만 원 단위로 입력 (예: 15억 = 150,000). 빈칸은 0으로 보지 않습니다.", fields: ["assetType", "marketPrice", "acqPrice", "expenses", "debt", "relationship", "skipHeirSubstitute", "holdingYears"] },
    { title: "주택 요건 (양도세 · 취득세 · 1세대 기준)", fields: ["residenceYears", "donorHomes", "regulatedAtAcquisition", "saleToThirdParty2027", "ownershipShareRatio2027", "regulatedArea", "heavyTaxExempt", "assessedValue", "doneePriorHomes", "acqPaidHeavyExempt", "over85Sqm"] },
    { title: "채무 인수 증명 · 기증여 · 혼인출산 공제", fields: ["debtAssumptionProven", "acqPayProven", "hasPriorGift", "priorDeductionUsed", "marriageBirth"] },
  ],
  "corp-conversion": [
    { title: "계산 기준", fields: ["timing"] },
    { title: "개인사업자 유지", note: "금액은 만 원 단위로 입력 (예: 3억 = 30,000). 빈칸은 0으로 보지 않습니다.", fields: ["businessType", "operatingProfit", "ceoHealthType", "maxEmployeeMonthlyWage", "personalDeduction", "regionalPropertyBase", "regionalPropertyExactGrade"] },
    { title: "법인전환 후 급여 · 배당 · 지분 · 차량", fields: ["ceoSalary", "ceoDividend", "nonFamilyEmployees", "controllingShareRatio", "passiveIncomeRatio", "carCount", "carAcqPrice", "carAnnualExpense", "carBizInsurance", "carLogKept", "carBizUseRatio", "carIncludesDepr", "carDeprRegime2027", "greenPlateAttached"] },
    { title: "초기 전환비용", fields: ["propertyType", "propertyMarketValue", "overcrowdedZone", "metroExemptBusiness", "acqReliefQualified", "capital", "setupCosts", "sincereFilingSubject"] },
  ],
  "unlisted-stock": [
    { title: "계산 기준", fields: ["timing"] },
    { title: "A. 비상장주식 보충적 평가", note: "금액은 만 원 단위 · 결손/자본잠식은 음수(-) 입력. 빈칸은 0으로 보지 않습니다.", fields: ["under3YearsOrLiquidating", "isRemaining3YrCharter", "includeGoodwill", "equityForGoodwill", "has3YrTaxDeficitForGoodwill", "netIncome1", "netIncome2", "netIncome3", "totalShares", "hasTreasuryShares", "treasuryShares", "treasuryHoldingPurpose", "heldShares", "netAssetValue", "totalAssetValue", "bookAssetTotal", "realEstateValue", "otherStockValue", "companySize", "isMajorShareholder", "majorPremiumExempt"] },
    { title: "B. 자기주식 이익소각 vs 처분양도 vs 배우자증여", note: "A에서 계산한 1주당 평가액을 씁니다", fields: ["tradeShares", "acqPricePerShare", "otherIncomeBase", "isLargeStockholder", "heldOverOneYear", "spousePriorGift", "untaxedSourceNonCancel2027"] },
    { title: "C. 상속세 배우자 분할 · 동거주택 · 사전증여 · 연부연납", fields: ["estateTotal", "debtsAndTaxes", "funeralExpense", "bequestToNonHeir", "spouseAlive", "childrenCount", "hasPredeceasedChild", "ascendantsCount", "hasOtherPersonalDed", "otherPersonalDedAmount", "spouseActualShare", "spouseDividedInTime", "netFinancialAssets", "cohabitingApply", "cohabitingHouseValue", "cohabitingHouseDebt", "cohabitingHeirConfirmed", "hasPriorGifts", "priorGifts", "priorGiftSpecial", "installmentType", "familyBizInstallmentQualified", "familyBizAssetValue"] },
  ],
};

const SPEC = Object.fromEntries(
  Object.entries(E.FIELD_SPECS || {}).map(([tab, specs]) => [tab, Object.fromEntries(specs.map((s) => [s.name, s]))])
);

/* ==========================================================================
 * 상태. 값은 엔진 단위(원·소수)로 두고, 미입력은 null 이다.
 * ========================================================================== */
const state = {
  tabId: "burdened-gift",
  valuesByTab: { "burdened-gift": {}, "corp-conversion": {}, "unlisted-stock": {} },
  lastResult: null,
  resultSeq: 0,
  incomingUtmSource: null,
  incomingUtmCampaign: null,
};

const $ = (id) => document.getElementById(id);
const htmlVersion = document.documentElement?.dataset?.schemaVersion || null;
const resultTemplate = $("result-template");
const templateVersion = resultTemplate?.dataset?.schemaVersion || null;
const VERSION_OK =
  E.SCHEMA_VERSION === APP_SCHEMA_VERSION &&
  htmlVersion === APP_SCHEMA_VERSION &&
  templateVersion === APP_SCHEMA_VERSION &&
  Boolean(resultTemplate);

const els = {
  tabList: $("tab-list"), heading: $("active-tab-heading"), sub: $("active-tab-sub"), deeplinkBanner: $("deeplink-banner"),
  presetList: $("preset-list"), form: $("sim-form"), formFields: $("form-fields"), formError: $("form-error"),
  btnEvaluate: $("btn-evaluate"), btnReset: $("btn-reset"), resultSection: $("result-section"), resBadge: null,
  resMeta: null, resHeadline: null, resSummary: null, btnCopy: null,
  btnPrint: null, btnContact: null, ctaContact: null, copyFeedback: null,
  resBlocked: null, resKpis: null, resTables: null, resAlerts: null,
  resStatutes: null, resCautions: null, resRelated: null,
};

function hydrateResultTemplate() {
  if (!els.resultSection || !resultTemplate) return false;
  if (resultTemplate.content && typeof resultTemplate.content.cloneNode === "function") {
    els.resultSection.replaceChildren(resultTemplate.content.cloneNode(true));
  } else if (resultTemplate.children && resultTemplate.children.length > 0) {
    els.resultSection.replaceChildren(...Array.from(resultTemplate.children, (n) => n.cloneNode(true)));
  } else {
    return false;
  }
  els.resBadge = $("res-badge");
  els.resMeta = $("res-meta");
  els.resHeadline = $("res-headline");
  els.resSummary = $("res-summary");
  els.btnCopy = $("btn-copy");
  els.btnPrint = $("btn-print");
  els.btnContact = $("btn-contact");
  els.ctaContact = $("cta-contact");
  els.copyFeedback = $("copy-feedback");
  els.resBlocked = $("res-blocked");
  els.resKpis = $("res-kpis");
  els.resTables = $("res-tables");
  els.resAlerts = $("res-alerts");
  els.resStatutes = $("res-statutes");
  els.resCautions = $("res-cautions");
  els.resRelated = $("res-related");
  return Boolean(
    els.resBadge && els.resMeta && els.resHeadline && els.resSummary && els.btnCopy && els.btnPrint &&
    els.btnContact && els.ctaContact && els.copyFeedback && els.resBlocked && els.resKpis &&
    els.resTables && els.resAlerts && els.resStatutes && els.resCautions && els.resRelated
  );
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = String(v);
    else if (k === "dataset") for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = String(dv);
    else node.setAttribute(k, String(v));
  }
  for (const ch of children) {
    if (ch !== null && ch !== undefined) node.append(typeof ch === "string" ? document.createTextNode(ch) : ch);
  }
  return node;
}

function toDisplay(val, ui) {
  if (val === null || val === undefined || val === "") return "";
  if (typeof val === "string") return val;
  if (!Number.isFinite(val)) return "";
  const scaled = ui.scale === 10_000 ? val / 10_000 : ui.scale === 0.01 ? val * 100 : val;
  return Number(scaled.toPrecision(12)).toLocaleString("ko-KR", { maximumFractionDigits: 10 });
}

/** 빈칸은 null(미입력). 숫자가 아니면 원문 문자열을 그대로 두어 엔진이 오류를 내게 한다. */
function toEngine(rawStr, ui) {
  const cleaned = String(rawStr ?? "").replace(/[,\s_]/g, "");
  if (cleaned === "") return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return rawStr;
  if (ui.scale === 10_000) return Math.round(num * 10_000);
  if (ui.scale === 0.01) return num / 100;
  return num;
}

const previewText = (val, ui) => (ui.scale === 10_000 && typeof val === "number" && Number.isFinite(val) ? `= ${E.formatManwonShort(val)}` : "");

/* ==========================================================================
 * 결과 무효화: 입력이 하나라도 바뀌면 화면·인쇄 DOM·복사·인쇄를 즉시 전부 지운다
 * ========================================================================== */
function invalidateResult() {
  state.resultSeq += 1;
  state.lastResult = null;
  if (document.body) document.body.classList.remove("has-result");
  if (els.resultSection) els.resultSection.hidden = true;
  if (els.copyFeedback) els.copyFeedback.textContent = "";
  if (els.btnCopy) els.btnCopy.disabled = true;
  if (els.btnPrint) els.btnPrint.disabled = true;
  if (els.resBadge) {
    els.resBadge.textContent = "";
    els.resBadge.className = "verdict-badge";
  }
  if (els.resMeta) els.resMeta.textContent = "";
  if (els.resHeadline) els.resHeadline.textContent = "";
  if (els.resSummary) els.resSummary.textContent = "";
  if (els.resBlocked) {
    els.resBlocked.replaceChildren();
    els.resBlocked.hidden = true;
  }
  if (els.resKpis) els.resKpis.replaceChildren();
  if (els.resTables) els.resTables.replaceChildren();
  if (els.resAlerts) els.resAlerts.replaceChildren();
  if (els.resStatutes) els.resStatutes.replaceChildren();
  if (els.resCautions) els.resCautions.replaceChildren();
  if (els.resRelated) els.resRelated.replaceChildren();
}

function showError(messages) {
  els.formError.textContent = messages.join(" ");
  els.formError.hidden = false;
}

function clearError() {
  els.formError.textContent = "";
  els.formError.hidden = true;
}

function onInputChanged() {
  invalidateResult();
  clearError();
  updateVisibility();
}

/* ==========================================================================
 * 탭 · 프리셋 · 입력 칸
 * ========================================================================== */
function renderTabs() {
  els.tabList.replaceChildren();
  for (const tab of E.TABS) {
    const selected = tab.id === state.tabId;
    const btn = el("button", { type: "button", id: `tab-${tab.id}`, class: "track-tab", role: "tab", "aria-selected": selected ? "true" : "false", "aria-controls": "workspace-panel", tabindex: selected ? "0" : "-1" }, [
      el("span", { class: "track-code", text: `시뮬레이터 ${tab.code}` }),
      el("span", { class: "track-name", text: tab.shortName }),
      el("span", { class: "track-law", text: tab.lawShort }),
    ]);
    btn.addEventListener("click", () => selectTab(tab.id, { updateUrl: true }));
    btn.addEventListener("keydown", (ev) => {
      const idx = E.TABS.findIndex((x) => x.id === tab.id);
      const go = { ArrowRight: (idx + 1) % E.TABS.length, ArrowLeft: (idx - 1 + E.TABS.length) % E.TABS.length, Home: 0, End: E.TABS.length - 1 }[ev.key];
      if (go === undefined) return;
      ev.preventDefault();
      selectTab(E.TABS[go].id, { updateUrl: true, focusTab: true });
    });
    els.tabList.append(btn);
  }
}

function applyPreset(idx, { scroll }) {
  state.valuesByTab[state.tabId] = E.clonePresetValues(state.tabId, idx); // 깊은 복사
  renderFormFields();
  runEvaluation({ scroll });
}

function renderPresets() {
  els.presetList.replaceChildren();
  E.TAB_MAP[state.tabId].presets.forEach((preset, idx) => {
    const btn = el("button", { type: "button", class: "preset-btn", id: `preset-${state.tabId}-${idx}` }, [
      el("strong", { text: preset.label }),
      el("span", { text: preset.summary }),
    ]);
    btn.addEventListener("click", () => applyPreset(idx, { scroll: true }));
    els.presetList.append(btn);
  });
}

function buildChoiceField(spec, ui, values, fieldId) {
  const group = el("div", { class: ui.full ? "field-group full" : "field-group", dataset: { field: spec.name } });
  group.append(el("span", { class: "field-label", id: `${fieldId}-label`, text: spec.label }));
  const seg = el("div", { class: "seg-group", role: "group", "aria-labelledby": `${fieldId}-label` });
  const buttons = [];
  for (const opt of spec.options) {
    const btn = el("button", { type: "button", class: "seg-btn", "aria-pressed": values[spec.name] === opt.value ? "true" : "false", text: opt.label });
    btn.addEventListener("click", () => {
      values[spec.name] = opt.value;
      buttons.forEach((b, i) => b.setAttribute("aria-pressed", spec.options[i].value === opt.value ? "true" : "false"));
      onInputChanged();
    });
    buttons.push(btn);
    seg.append(btn);
  }
  group.append(seg);
  if (ui.hint) group.append(el("span", { class: "field-hint", text: ui.hint }));
  return group;
}

function buildNumberInput(ui, getVal, setVal, attrs = {}) {
  const input = el("input", { type: "text", inputmode: "text", placeholder: ui.placeholder || "", autocomplete: "off", ...attrs });
  input.value = toDisplay(getVal(), ui);
  const preview = el("span", { class: "field-preview", text: previewText(getVal(), ui) });
  input.addEventListener("input", () => {
    const converted = toEngine(input.value, ui);
    setVal(converted);
    preview.textContent = previewText(converted, ui);
    onInputChanged();
  });
  input.addEventListener("blur", () => {
    const converted = toEngine(input.value, ui);
    if (typeof converted === "number") {
      const formatted = toDisplay(converted, ui);
      input.value = formatted;
      // 표시 문자열과 내부 계산값이 어긋나지 않도록 표시된 값으로 내부 값을 동기화한다
      const synced = toEngine(formatted, ui);
      if (synced !== converted) {
        setVal(synced);
        preview.textContent = previewText(synced, ui);
        onInputChanged();
      }
    }
  });
  return { input, preview };
}

function buildNumberField(spec, ui, values, fieldId) {
  const group = el("div", { class: ui.full ? "field-group full" : "field-group", dataset: { field: spec.name } });
  group.append(el("label", { class: "field-label", for: fieldId, text: spec.label }));
  const { input, preview } = buildNumberInput(ui, () => values[spec.name], (x) => { values[spec.name] = x; }, { id: fieldId, name: spec.name });
  group.append(el("div", { class: "input-wrap" }, [input, ui.unit ? el("span", { class: "input-unit", text: ui.unit }) : null]));
  group.append(el("div", { class: "field-hint-row" }, [el("span", { class: "field-hint", text: ui.hint || "" }), preview]));
  return group;
}

function buildRowsField(spec, ui, values) {
  const group = el("div", { class: "field-group full", dataset: { field: spec.name } });
  group.append(el("span", { class: "field-label", text: spec.label }));
  const list = el("div", { class: "gift-rows" });
  const addBtn = el("button", { type: "button", class: "btn-secondary gift-row-add", text: "행 추가" });
  function draw() {
    if (!Array.isArray(values[spec.name])) values[spec.name] = [];
    const rows = values[spec.name];
    list.replaceChildren();
    rows.forEach((r, idx) => {
      const select = el("select", { class: "gift-row-rel", "aria-label": `사전증여 ${idx + 1}행 수증자 관계` }, [
        el("option", { value: "", text: "수증자 관계 선택" }),
        ...E.PRIOR_GIFT_RELATIONS.map((o) => el("option", { value: o.value, text: o.label })),
      ]);
      select.value = r.relation || "";
      select.addEventListener("change", () => {
        r.relation = select.value || null;
        onInputChanged();
      });
      const { input, preview } = buildNumberInput({ ...MAN, placeholder: "증여 당시 가액" }, () => r.amount, (x) => { r.amount = x; }, { "aria-label": `사전증여 ${idx + 1}행 증여 당시 가액(만 원)` });
      const del = el("button", { type: "button", class: "btn-secondary gift-row-del", text: "삭제" });
      del.addEventListener("click", () => {
        rows.splice(idx, 1);
        draw();
        onInputChanged();
      });
      list.append(el("div", { class: "gift-row" }, [select, el("div", { class: "input-wrap" }, [input, el("span", { class: "input-unit", text: "만 원" })]), preview, del]));
    });
    addBtn.disabled = rows.length >= E.PRIOR_GIFT_MAX_ROWS;
  }
  addBtn.addEventListener("click", () => {
    values[spec.name].push({ relation: null, amount: null });
    draw();
    onInputChanged();
  });
  draw();
  group.append(list, addBtn);
  if (ui.hint) group.append(el("span", { class: "field-hint", text: ui.hint }));
  return group;
}

function renderFormFields() {
  els.formFields.replaceChildren();
  const values = state.valuesByTab[state.tabId];
  for (const sec of FORM_SECTIONS[state.tabId]) {
    const grid = el("div", { class: "form-grid" });
    for (const name of sec.fields) {
      const spec = SPEC[state.tabId][name];
      const ui = FIELD_UI[name] || {};
      const fieldId = `field-${state.tabId}-${name}`;
      if (spec.kind === "choice" || spec.kind === "yesno") grid.append(buildChoiceField(spec, ui, values, fieldId));
      else if (spec.kind === "rows") grid.append(buildRowsField(spec, ui, values));
      else grid.append(buildNumberField(spec, ui, values, fieldId));
    }
    const titleEl = el("h3", { class: "sub-section-title" }, [document.createTextNode(sec.title), sec.note ? el("small", { text: sec.note }) : null]);
    els.formFields.append(el("div", { class: "form-section" }, [titleEl, grid]));
  }
  updateVisibility();
}

/** 엔진과 같은 활성 조건으로 칸을 숨긴다. 숨긴 칸의 값은 엔진도 읽지 않는다. */
function updateVisibility() {
  const active = new Set(E.activeFieldNames(state.tabId, state.valuesByTab[state.tabId]));
  els.formFields.querySelectorAll("[data-field]").forEach((node) => {
    node.hidden = !active.has(node.dataset.field);
  });
  els.formFields.querySelectorAll(".form-section").forEach((sec) => {
    sec.hidden = !sec.querySelector("[data-field]:not([hidden])");
  });
}

/* ==========================================================================
 * 결과 화면: 엔진이 만든 view 만 그린다. 새 화면을 떼어 놓고 끝까지 만든 뒤 한 번에 바꾼다.
 * ========================================================================== */
function buildTableBlock(table) {
  const theadRow = el("tr");
  table.headers.forEach((h) => theadRow.append(el("th", { scope: "col", class: h.num ? "num" : undefined, text: h.label })));
  const tbody = el("tbody");
  for (const r of table.rows) {
    const tr = el("tr", { class: r.rowClass || undefined });
    r.cells.forEach((cell, ci) => {
      const h = table.headers[ci] || {};
      const isObj = cell && typeof cell === "object";
      tr.append(el("td", { class: h.num ? "num" : undefined, dataset: ci > 0 ? { label: h.label || "" } : undefined }, [
        document.createTextNode(isObj ? cell.text : String(cell)),
        isObj && cell.note ? el("span", { class: "cell-note", text: cell.note }) : null,
      ]));
    });
    tbody.append(tr);
  }
  return el("div", { class: "result-block" }, [
    el("h3", { text: table.title }),
    el("div", { class: "table-wrap" }, [el("table", { class: "ledger-table" }, [el("thead", {}, [theadRow]), tbody])]),
  ]);
}

function alertNode(a) {
  return el("article", { class: `alert-item level-${a.level}` }, [
    el("div", { class: "alert-head" }, [el("span", { class: "alert-tag", text: a.tag }), el("span", { class: "alert-title", text: a.title })]),
    el("p", { class: "alert-body", text: a.body }),
  ]);
}

function buildResultParts(result, contactHref) {
  const view = result.view;
  const kpis = view.kpis.map((c) => {
    const cls = ["kpi-card"];
    if (c.tone === "optimal") cls.push("is-optimal");
    else if (c.tone === "highlight") cls.push("is-highlight");
    else if (c.tone === "warn") cls.push("is-warn");
    return el("article", { class: cls.join(" ") }, [
      el("div", { class: "kpi-head" }, [el("span", { class: "kpi-label", text: c.label }), c.tag ? el("span", { class: "kpi-tag", text: c.tag }) : null]),
      el("div", { class: "kpi-value", text: c.value }),
      c.sub ? el("div", { class: "kpi-sub", text: c.sub }) : null,
    ]);
  });
  const blocked = view.blocked.map((b) =>
    el("article", { class: `alert-item blocked-item ${b.status === "na" ? "level-info" : "level-warn"}`, dataset: { status: b.status } }, [
      el("div", { class: "alert-head" }, [el("span", { class: "alert-tag", text: b.statusText }), el("span", { class: "alert-title", text: b.label })]),
      el("p", { class: "alert-body" }, [
        document.createTextNode(b.reason ? `${b.reason} ` : ""),
        b.status === "out_of_scope" ? el("a", { href: contactHref, text: "상담 신청" }) : null,
      ]),
    ])
  );
  return {
    kpis,
    blocked,
    tables: view.tables.map(buildTableBlock),
    alerts: view.alerts.map(alertNode),
    statutes: result.statutes.map((text) => el("li", { text })),
    cautions: result.cautions.map((text) => el("li", { text })),
    related: result.relatedColumns.map((col) => el("a", { class: "related-card", href: col.href }, [el("span", { class: "related-tag", text: col.tag }), el("span", { class: "related-title", text: col.title })])),
  };
}

function renderResult(result, { scroll = true } = {}) {
  invalidateResult();
  if (!result || result.schemaVersion !== APP_SCHEMA_VERSION) return showError([VERSION_MESSAGE]);
  if (!result.valid) return showError(result.errors);
  clearError();

  const contactHref = E.buildContactUrl(result.tabId, { utmSource: state.incomingUtmSource || "taxcheck", utmCampaign: state.incomingUtmCampaign || undefined });
  try {
    // 새 화면을 떼어 놓고 끝까지 만든 뒤 한 번에 바꾼다. 도중에 실패하면 화면에는 아무 결과도 남기지 않는다.
    const parts = buildResultParts(result, contactHref);
    const view = result.view;
    const badge = view.badge || { text: "계산 완료", tone: "ok" };
    els.resBadge.className = badge.tone === "ok" ? "verdict-badge" : `verdict-badge tone-${badge.tone}`;
    els.resBadge.textContent = badge.text;
    els.resMeta.textContent = `${result.basisLabel} · 브라우저 로컬 계산`;
    els.resHeadline.textContent = view.headline;
    els.resSummary.textContent = view.summary;
    els.btnContact.setAttribute("href", contactHref);
    els.ctaContact.setAttribute("href", contactHref);
    els.resBlocked.replaceChildren(...parts.blocked);
    els.resBlocked.hidden = parts.blocked.length === 0;
    els.resKpis.replaceChildren(...parts.kpis);
    els.resTables.replaceChildren(...parts.tables);
    els.resAlerts.replaceChildren(...parts.alerts);
    els.resStatutes.replaceChildren(...parts.statutes);
    els.resCautions.replaceChildren(...parts.cautions);
    els.resRelated.replaceChildren(...parts.related);
    els.resRelated.classList.toggle("cols-3", parts.related.length === 3);
  } catch (err) {
    console.error(err);
    invalidateResult();
    return showError(["결과 화면을 만드는 중 오류가 발생했습니다. 페이지를 새로고침한 뒤 다시 계산해 주세요."]);
  }

  state.resultSeq += 1;
  state.lastResult = result; // 화면을 끝까지 만든 뒤에만 확정
  els.btnCopy.disabled = false;
  els.btnPrint.disabled = false;
  els.resultSection.hidden = false;
  if (document.body) document.body.classList.add("has-result");
  if (scroll) els.resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function runEvaluation({ scroll = true } = {}) {
  invalidateResult();
  if (!VERSION_OK) return showError([VERSION_MESSAGE]);
  let result;
  try {
    result = E.evaluateTab(state.tabId, { ...state.valuesByTab[state.tabId], schemaVersion: APP_SCHEMA_VERSION });
  } catch (err) {
    console.error(err);
    return showError(["계산 중 오류가 발생했습니다. 페이지를 새로고침한 뒤 다시 계산해 주세요."]);
  }
  renderResult(result, { scroll });
}

/* ==========================================================================
 * 탭 전환 · 딥링크 · 복사 · 인쇄 · 초기화
 * ========================================================================== */
function syncUrlTab(tabId) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tabId);
    url.searchParams.delete("track");
    window.history.replaceState(null, "", url.toString());
  } catch {
    // file:// 환경 등 미지원 시 무시
  }
}

function selectTab(tabId, { updateUrl = false, focusTab = false, deeplinkNote = "" } = {}) {
  const valid = E.parseTabParam(tabId) || "burdened-gift";
  state.tabId = valid;
  const tab = E.TAB_MAP[valid];
  els.heading.textContent = tab.title;
  els.sub.textContent = `${tab.subtitle} (${tab.lawShort})`;
  els.deeplinkBanner.textContent = deeplinkNote;
  els.deeplinkBanner.hidden = !deeplinkNote;
  renderTabs();
  renderPresets();
  renderFormFields();
  clearError();
  invalidateResult();
  if (updateUrl) syncUrlTab(valid);
  if (focusTab) {
    const tabBtn = document.getElementById(`tab-${valid}`);
    if (tabBtn) tabBtn.focus();
  }
}

async function copySummary() {
  const targetResult = state.lastResult;
  const targetSeq = state.resultSeq;
  if (!targetResult) return;
  const text = E.formatSummaryText(targetResult);
  if (!text) return;
  const isStillCurrent = () => state.lastResult === targetResult && state.resultSeq === targetSeq;

  let copied = false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch {
    copied = false;
  }
  // 비동기 클립보드 대기 중 결과가 무효화되거나 새 결과로 바뀌었으면 대체 복사·안내를 실행하지 않는다
  if (!isStillCurrent()) return;

  if (!copied) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.className = "skip-link";
    document.body.append(ta);
    ta.select();
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    ta.remove();
  }
  if (!isStillCurrent()) return;
  els.copyFeedback.textContent = copied ? "계산 결과 요약이 클립보드에 복사되었습니다." : "복사에 실패했습니다. 인쇄·PDF 저장 기능을 이용해 주세요.";
}

function failVersionMismatch() {
  if (els.resultSection) {
    els.resultSection.hidden = true;
    els.resultSection.replaceChildren();
  }
  if (document.body) document.body.classList.remove("has-result");
  if (els.btnEvaluate) els.btnEvaluate.disabled = true;
  if (els.btnReset) els.btnReset.disabled = true;
  if (els.tabList) els.tabList.replaceChildren();
  if (els.presetList) els.presetList.replaceChildren();
  if (els.formFields) els.formFields.replaceChildren();
  if (els.form) {
    els.form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      ev.stopImmediatePropagation();
    }, true);
  }
  if (els.formError) showError([VERSION_MESSAGE]);
  window.__taxCheckState = () => ({
    asOfDate: E.AS_OF_DATE || null,
    schemaVersion: APP_SCHEMA_VERSION,
    tabId: state.tabId,
    values: {},
    lastResult: null,
    summaryText: "",
    versionMismatch: true,
  });
}

function init() {
  const params = new URLSearchParams(window.location.search);
  const rawTab = params.get("tab") || params.get("track");
  const utmSource = params.get("utm_source");
  const presetParam = params.get("preset");
  state.incomingUtmSource = utmSource;
  state.incomingUtmCampaign = params.get("utm_campaign");

  if (!VERSION_OK || !hydrateResultTemplate()) {
    failVersionMismatch();
    return;
  }

  document.documentElement.dataset.appSchemaVersion = APP_SCHEMA_VERSION;
  document.documentElement.dataset.engineSchemaVersion = E.SCHEMA_VERSION;

  const parsedTab = E.parseTabParam(rawTab);
  const initialTab = parsedTab || "burdened-gift";
  let deeplinkNote = "";
  if (parsedTab) {
    const tab = E.TAB_MAP[initialTab];
    deeplinkNote = utmSource
      ? `안내 링크(${utmSource})로 「${tab.shortName}」 시뮬레이터가 바로 열렸습니다. 아래 대표 사례를 누르거나 수치를 입력해 비교해 보세요.`
      : `바로가기 링크로 「${tab.shortName}」 시뮬레이터가 바로 열렸습니다.`;
  }
  selectTab(initialTab, { updateUrl: false, deeplinkNote });

  if (presetParam !== null && /^\d+$/.test(presetParam) && E.TAB_MAP[initialTab].presets[Number(presetParam)]) {
    applyPreset(Number(presetParam), { scroll: false });
  }

  els.form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    runEvaluation({ scroll: true });
  });
  els.btnReset.addEventListener("click", () => {
    state.valuesByTab[state.tabId] = {}; // 전부 미입력·미선택
    renderFormFields();
    clearError();
    invalidateResult();
  });
  els.btnCopy.addEventListener("click", copySummary);
  els.btnPrint.addEventListener("click", () => {
    if (state.lastResult) window.print();
  });

  // 테스트·검수용 읽기 전용 헬퍼
  window.__taxCheckState = () => ({
    asOfDate: E.AS_OF_DATE,
    schemaVersion: APP_SCHEMA_VERSION,
    tabId: state.tabId,
    values: JSON.parse(JSON.stringify(state.valuesByTab[state.tabId])),
    lastResult: state.lastResult,
    summaryText: state.lastResult ? E.formatSummaryText(state.lastResult) : "",
  });
}

init();
