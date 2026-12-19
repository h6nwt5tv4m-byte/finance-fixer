import {
  AS_OF_DATE,
  TABS,
  TAB_MAP,
  parseTabParam,
  buildContactUrl,
  evaluateTab,
  formatKrw,
  formatSignedKrw,
  formatPct,
  formatManwonShort,
  formatSummaryText,
} from "./engine.js";

/* ==========================================================================
 * 3개 탭 입력 폼 스키마 (scale: 10000 = 만 원 입력 → 원 변환, 0.01 = % → 소수)
 * ========================================================================== */

const FORM_SECTIONS = {
  "burdened-gift": [
    {
      title: "기본 물건 · 채무 · 보유 현황",
      note: "금액은 만 원 단위로 입력 (예: 15억 = 150,000)",
      fields: [
        {
          type: "segment",
          name: "assetType",
          label: "자산 유형",
          full: true,
          options: [
            { value: "주택", label: "주택 (아파트·단독·다가구)" },
            { value: "상가·토지", label: "상가 · 토지 · 비주거용" },
          ],
        },
        {
          type: "number",
          name: "marketPrice",
          label: "증여·양도 시가 (평가액)",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 150000",
          hint: "매매사례가·감정평가액 등 상증세법상 시가",
        },
        {
          type: "number",
          name: "assessedValue",
          label: "시가표준액 (공시가격)",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 105000",
          hint: "조정지역 3억↑ 무상취득세 12% 중과 판정 기준",
        },
        {
          type: "number",
          name: "acqPrice",
          label: "증여자 당초 취득가액",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 70000",
          hint: "실지거래가액 기준",
        },
        {
          type: "number",
          name: "expenses",
          label: "증여자 필요경비 합계",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 3000",
          hint: "취득세·중개보수·자본적 지출 합계",
        },
        {
          type: "number",
          name: "debt",
          label: "인수 채무액 (대출·전세보증금)",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 50000",
          hint: "당해 자산 담보 대출 및 확정일자 임대보증금 (시가 이하)",
        },
        {
          type: "segment",
          name: "relationship",
          label: "증여자 → 수증자 관계",
          full: true,
          options: [
            { value: "성년직계비속", label: "성년 자녀 (5천만)" },
            { value: "미성년직계비속", label: "미성년 자녀 (2천만)" },
            { value: "배우자", label: "배우자 (6억)" },
            { value: "직계존속", label: "직계존속 (5천만)" },
            { value: "기타친족", label: "기타친족 (1천만)" },
          ],
        },
        {
          type: "number",
          name: "holdingYears",
          label: "증여자 보유기간",
          unit: "년",
          scale: 1,
          integer: true,
          placeholder: "예: 10",
          hint: "3년 이상 장특공 · 1주택 2년 이상 비과세 요건",
        },
        {
          type: "number",
          name: "residenceYears",
          label: "증여자 거주기간",
          unit: "년",
          scale: 1,
          integer: true,
          placeholder: "예: 10",
          hint: "조정 1주택 비과세 2년↑ · 1주택 장특공 최대 80%",
          showWhen: (v) => v.assetType === "주택",
        },
        {
          type: "number",
          name: "donorHomes",
          label: "증여자 보유 주택 수",
          unit: "주택",
          scale: 1,
          integer: true,
          placeholder: "예: 1",
          hint: "조정 2주택 +20%p · 3주택↑ +30%p 중과",
          showWhen: (v) => v.assetType === "주택",
        },
        {
          type: "number",
          name: "doneePriorHomes",
          label: "수증자 취득 전 주택 수",
          unit: "주택",
          scale: 1,
          integer: true,
          placeholder: "예: 0",
          hint: "취득 후 주택 수 기준으로 유상취득세 중과 판정",
          showWhen: (v) => v.assetType === "주택",
        },
        {
          type: "segment",
          name: "regulatedArea",
          label: "조정대상지역 여부",
          asBool: true,
          options: [
            { value: "true", label: "예 (조정대상지역)" },
            { value: "false", label: "아니오 (비조정)" },
          ],
        },
        {
          type: "segment",
          name: "over85Sqm",
          label: "전용면적 85㎡ 초과 여부",
          asBool: true,
          showWhen: (v) => v.assetType === "주택",
          options: [
            { value: "false", label: "85㎡ 이하 (농특세 비과세)" },
            { value: "true", label: "85㎡ 초과 (농특세 과세)" },
          ],
        },
      ],
    },
    {
      title: "추가 옵션 · 혼인·출산 공제 · 10년 기증여 · 이월과세 설정",
      collapsible: true,
      fields: [
        {
          type: "checkbox",
          name: "marriageBirthDeduction",
          label: "혼인·출산 추가공제 1억 원 적용 (상증세법 §53조의2)",
          hint: "직계존속 → 직계비속 증여 시 혼인 전후 2년 또는 출생 2년 내 1억 원 추가 공제",
          full: true,
        },
        {
          type: "checkbox",
          name: "heavyTaxExempt",
          label: "다주택 양도세 중과배제 특례 해당 (민간매입임대 등)",
          hint: "2026.5.9 일반 유예 만료 이후 민간매입임대(2027.12.31) 등 예외 특례 시 선택",
          full: true,
          showWhen: (v) => v.assetType === "주택",
        },
        {
          type: "number",
          name: "priorGiftAmount",
          label: "10년 내 동일인 기증여 과세가액",
          unit: "만 원",
          scale: 10_000,
          placeholder: "0",
          hint: "없으면 0 (상증세법 §47② 합산)",
        },
        {
          type: "number",
          name: "priorGiftTax",
          label: "기납부 증여세액 (산출세액 기준)",
          unit: "만 원",
          scale: 10_000,
          placeholder: "0",
          hint: "기증여 신고 시 산출세액",
        },
        {
          type: "number",
          name: "futureSalePrice",
          label: "[이월과세] 10년 내 예상 매도가액",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 180000",
          hint: "증여 후 10년 이내 수증자 매도 시뮬레이션",
        },
        {
          type: "number",
          name: "doneeHoldingYears",
          label: "[이월과세] 수증자 보유기간",
          unit: "년",
          scale: 1,
          integer: true,
          placeholder: "예: 3",
          hint: "채무 유상분 및 이월과세 미적용 시 장특공 기산",
        },
        {
          type: "checkbox",
          name: "donorDeceasedAtSale",
          label: "[이월과세] 양도 당시 증여자 사망 (2026.1.1 개정 이월과세 배제)",
          hint: "2026년부터 배우자·직계존비속 증여자가 양도 시점에 사망한 경우 이월과세가 배제됩니다.",
          full: true,
        },
      ],
    },
  ],

  "corp-conversion": [
    {
      title: "사업 수익 · 대표자 급여/배당 · 부동산 이전 전제",
      note: "금액은 만 원 단위로 입력 (예: 3억 = 30,000)",
      fields: [
        {
          type: "segment",
          name: "businessType",
          label: "업종 구분",
          full: true,
          options: [
            { value: "일반", label: "일반 (제조·도소매·서비스·IT)" },
            { value: "부동산임대업", label: "부동산임대업 (감면 제외 · 소규모 20% 판정)" },
          ],
        },
        {
          type: "number",
          name: "operatingProfit",
          label: "연간 영업이익 (대표 급여 차감 전)",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 30000",
          hint: "법인전환 전 개인사업자 순이익 (건보료 차감 전 기준)",
        },
        {
          type: "number",
          name: "ceoSalary",
          label: "법인전환 시 대표자 연 급여",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 10000",
          hint: "법인 손금산입 + 대표자 근로소득·직장 4대보험 기준",
        },
        {
          type: "number",
          name: "ceoDividend",
          label: "법인전환 시 대표자 연 배당금",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 2000",
          hint: "2,000만 원 이하 15.4% 분리 / 초과 시 종합과세+보수외 건보",
        },
        {
          type: "number",
          name: "nonFamilyEmployees",
          label: "비친족 상시근로자 수",
          unit: "명",
          scale: 1,
          integer: true,
          placeholder: "예: 6",
          hint: "5명 미만 시 소규모 부동산임대법인 요건 충족 가능",
        },
        {
          type: "segment",
          name: "propertyType",
          label: "법인 이전 부동산 유형",
          full: true,
          options: [
            { value: "상가·토지", label: "상가 · 토지 (사업용)" },
            { value: "없음", label: "이전 부동산 없음" },
            { value: "주택", label: "주택 (이월과세 불가 · 13.4% 중과)" },
          ],
        },
        {
          type: "number",
          name: "propertyMarketValue",
          label: "이전 부동산 시가 (취득세 과세표준)",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 100000",
          hint: "현물출자·포괄양수도 감정평가액",
          showWhen: (v) => v.propertyType !== "없음",
        },
        {
          type: "number",
          name: "propertyAcqValue",
          label: "이전 부동산 당초 취득가액",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 60000",
          hint: "양도세 이월과세 참고 추정용",
          showWhen: (v) => v.propertyType !== "없음",
        },
        {
          type: "segment",
          name: "overcrowdedZone",
          label: "수도권 과밀억제권역(대도시) 여부",
          asBool: true,
          options: [
            { value: "false", label: "비과밀 지역" },
            { value: "true", label: "과밀억제권역 (취득 9.4%·등록 3배)" },
          ],
        },
        {
          type: "segment",
          name: "metroExemptBusiness",
          label: "대도시 중과 제외 업종 (SW·벤처 등)",
          asBool: true,
          showWhen: (v) => v.overcrowdedZone === true,
          options: [
            { value: "false", label: "해당 없음" },
            { value: "true", label: "중과 제외 업종 해당" },
          ],
        },
        {
          type: "number",
          name: "capital",
          label: "신설 법인 납입 자본금",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 30000",
          hint: "조특법 §32: 개인 순자산가액 이상 출자 필수",
        },
        {
          type: "number",
          name: "setupCosts",
          label: "설립·감정평가·법무·회계 비용",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 1500",
          hint: "현물출자 법원인가·감정·등기 실비",
        },
      ],
    },
    {
      title: "추가 옵션 · 지분율 · 업무용승용차 · 지역건보 재산분 · 성실신고",
      collapsible: true,
      fields: [
        {
          type: "number",
          name: "controllingShareRatio",
          label: "지배주주 등 지분율 합계",
          unit: "%",
          scale: 0.01,
          placeholder: "100",
          hint: "50% 초과 시 소규모 임대법인 1차 요건",
        },
        {
          type: "number",
          name: "passiveIncomeRatio",
          label: "임대·이자·배당 매출 비중",
          unit: "%",
          scale: 0.01,
          placeholder: "0",
          hint: "50% 이상 시 소규모 임대법인 2차 요건",
        },
        {
          type: "number",
          name: "carAcqPrice",
          label: "업무용승용차 취득가액",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 6000",
          hint: "8,000만 원 초과 시 연두색 번호판 미부착이면 전액 불산입",
        },
        {
          type: "number",
          name: "carAnnualExpense",
          label: "업무용승용차 연간 유지비 (감가 포함)",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 1800",
          hint: "미작성 한도 일반 1,500만 / 소규모 임대 500만",
        },
        {
          type: "checkbox",
          name: "carLogKept",
          label: "차량 운행기록부 작성 (업무사용비율 입증)",
          hint: "미작성 시 일반 1,500만 / 소규모 임대 500만 한도 적용",
        },
        {
          type: "checkbox",
          name: "greenPlateAttached",
          label: "8,000만 원 초과 법인차 연두색 번호판 부착",
          hint: "미부착 시 차량 관련비용 전액 손금불산입 (법인령 §50조의2④)",
        },
        {
          type: "checkbox",
          name: "carIncludesDepr",
          label: "차량 연간 감가상각비(5년 정액) 한도 추가 점검",
          hint: "일반 연 800만 / 소규모 임대 연 400만 초과분 불산입",
        },
        {
          type: "checkbox",
          name: "sincereFilingSubject",
          label: "전환 전 개인사업자 성실신고확인대상자 해당",
          hint: "해당 시 법인전환 후 3년간 법인 성실신고확인서 제출 의무 (법인세법 §60조의2①2)",
        },
        {
          type: "number",
          name: "personalDeduction",
          label: "개인 종합소득 인적공제 등",
          unit: "만 원",
          scale: 10_000,
          placeholder: "150",
          hint: "기본 본인 150만 원 (부양가족 추가 가능)",
        },
        {
          type: "number",
          name: "regionalPropertyBase",
          label: "[추정] 지역건보 재산과표 (1억 공제 후)",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 30000",
          hint: "개인 유지 시 지역건보 재산분 간편추정용 (없으면 0)",
        },
      ],
    },
  ],

  "unlisted-stock": [
    {
      title: "A. 비상장주식 보충적 평가 (2026.2.27 개정 상증령 §54④)",
      note: "금액은 만 원 단위 · 결손/자본잠식은 음수(-) 입력 가능",
      fields: [
        {
          type: "number",
          name: "netIncome1",
          label: "직전 1차연도(N-1) 순손익액",
          unit: "만 원",
          scale: 10_000,
          allowNegative: true,
          placeholder: "예: 60000",
          hint: "가중치 3 (법인세 세무조정 후)",
        },
        {
          type: "number",
          name: "netIncome2",
          label: "직전 2차연도(N-2) 순손익액",
          unit: "만 원",
          scale: 10_000,
          allowNegative: true,
          placeholder: "예: 50000",
          hint: "가중치 2",
        },
        {
          type: "number",
          name: "netIncome3",
          label: "직전 3차연도(N-3) 순손익액",
          unit: "만 원",
          scale: 10_000,
          allowNegative: true,
          placeholder: "예: 40000",
          hint: "가중치 1",
        },
        {
          type: "number",
          name: "totalShares",
          label: "발행주식총수",
          unit: "주",
          scale: 1,
          integer: true,
          placeholder: "예: 100000",
          hint: "1주 이상 정수 입력",
        },
        {
          type: "number",
          name: "heldShares",
          label: "평가대상 보유주식수",
          unit: "주",
          scale: 1,
          integer: true,
          placeholder: "예: 50000",
          hint: "보유 지분 총 평가액 산출용",
        },
        {
          type: "number",
          name: "netAssetValue",
          label: "법인 순자산가액 (시가 평가차액 반영)",
          unit: "만 원",
          scale: 10_000,
          allowNegative: true,
          placeholder: "예: 400000",
          hint: "상증령 §55 순자산가액 (영업권 별도 검토)",
        },
        {
          type: "number",
          name: "totalAssetValue",
          label: "법인 총자산가액 (상증세법 평가기준)",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 800000",
          hint: "부동산·주식 비율 분모",
        },
        {
          type: "number",
          name: "realEstateValue",
          label: "보유 부동산 등 가액",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 200000",
          hint: "50%↑ 2:3 / 80%↑ 2026 개정 MAX(가중, 순자산)",
        },
        {
          type: "number",
          name: "otherStockValue",
          label: "보유 타법인 주식등 가액",
          unit: "만 원",
          scale: 10_000,
          placeholder: "0",
          hint: "80%↑ 시 2026 개정 MAX(가중, 순자산) 적용",
        },
        {
          type: "segment",
          name: "isSmeOrMidsize",
          label: "중소·중견기업 해당 여부",
          asBool: true,
          options: [
            { value: "true", label: "중소·중견기업 (할증 배제)" },
            { value: "false", label: "대기업 등 (최대주주 +20%)" },
          ],
        },
        {
          type: "checkbox",
          name: "isMajorShareholder",
          label: "최대주주 및 특수관계인 보유 주식",
          hint: "비중소·비중견기업일 때만 20% 할증 적용 (상증세법 §63③)",
        },
        {
          type: "checkbox",
          name: "under3YearsOrLiquidating",
          label: "사업개시 3년 미만 · 청산 · 휴폐업 법인",
          hint: "해당 시 순자산가치 100% 단독 적용 (상증령 §54④1·2·6호)",
        },
      ],
    },
    {
      title: "B. 자기주식 이익소각 vs 처분양도 vs 배우자증여 비교",
      note: "위에서 계산된 최종 1주당 평가액이 자동 연동됩니다",
      fields: [
        {
          type: "number",
          name: "tradeShares",
          label: "거래(소각·양도·증여) 대상 주식수",
          unit: "주",
          scale: 1,
          integer: true,
          placeholder: "예: 10000",
          hint: "자기주식 취득 또는 배우자 증여 대상 주수",
        },
        {
          type: "number",
          name: "acqPricePerShare",
          label: "1주당 당초 취득가액 (액면가 등)",
          unit: "원/주",
          scale: 1,
          placeholder: "예: 5000",
          hint: "주당 취득원가 (원 단위 직접 입력)",
        },
        {
          type: "number",
          name: "otherIncomeBase",
          label: "주주의 타 종합소득 과세표준",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 10000",
          hint: "의제배당 금융소득종합과세 합산 한계세율 산출용",
        },
        {
          type: "number",
          name: "spousePriorGift10yr",
          label: "배우자 10년 내 기증여 과세가액",
          unit: "만 원",
          scale: 10_000,
          placeholder: "0",
          hint: "배우자 공제 6억 원 잔여한도 판정용",
        },
        {
          type: "segment",
          name: "isLargeStockholder",
          label: "비상장 대주주 여부 (지분 4%↑ 또는 50억↑)",
          asBool: true,
          full: true,
          options: [
            { value: "true", label: "대주주 (양도세 20~25%)" },
            { value: "false", label: "소액주주 (중소 10% · 비중소 20%)" },
          ],
        },
      ],
    },
    {
      title: "C. 상속세 배우자 분할 · 동거주택 · 연부연납 (연 3.1%) 설정",
      collapsible: true,
      defaultOpen: true,
      fields: [
        {
          type: "number",
          name: "estateTotal",
          label: "상속재산 총액 (부동산·주식·금융 포함)",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 350000",
          hint: "상속개시일 시가 평가 총액",
        },
        {
          type: "number",
          name: "debtsAndFuneral",
          label: "공과금 · 장례비 · 채무 합계",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 20000",
          hint: "상증세법 §14 공제 합계",
        },
        {
          type: "segment",
          name: "spouseAlive",
          label: "배우자 생존 여부",
          asBool: true,
          options: [
            { value: "true", label: "생존 (배우자공제 5~30억)" },
            { value: "false", label: "사망 (배우자공제 0원)" },
          ],
        },
        {
          type: "number",
          name: "childrenCount",
          label: "자녀 수 (상속을 포기한 자녀 포함)",
          unit: "명",
          scale: 1,
          integer: true,
          placeholder: "예: 2",
          hint: "상속을 포기한 자녀도 셉니다(자녀의 상속포기는 일괄공제 배제 사유가 아님). 배우자가 있고 자녀가 0명이면 상속인이 배우자뿐인 경우로 계산하며, 자녀 없이 부모 등 다른 상속인이 있는 경우는 계산 범위 밖입니다",
        },
        {
          type: "number",
          name: "spouseActualShare",
          label: "배우자 실제 분할상속액",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 120000",
          hint: "신고기한+9개월 내 등기·명의개서 분할액",
          showWhen: (v) => v.spouseAlive === true,
        },
        {
          type: "segment",
          name: "installmentType",
          label: "연부연납 기간 구분 (2026 확정 연 3.1%)",
          options: [
            { value: "일반(10년)", label: "일반 10년 (11회)" },
            { value: "가업(20년)", label: "가업·중소중견 20년 (21회)" },
          ],
        },
        {
          type: "checkbox",
          name: "spouseDividedInTime",
          label: "배우자 분할기한 내 등기·신고 완료",
          hint: "미분할 시 실제 상속액과 무관하게 최소 5억 원만 공제",
          showWhen: (v) => v.spouseAlive === true,
        },
        {
          type: "checkbox",
          name: "cohabitingEligible",
          label: "동거주택 상속공제 요건 충족 (10년↑ 동거 · 무주택 직계비속)",
          hint: "(상속주택가액 - 담보채무) × 100%, 최대 6억 원 한도",
        },
        {
          type: "number",
          name: "cohabitingHouseValue",
          label: "동거 상속주택가액",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 100000",
          hint: "1세대 1주택 시가",
          showWhen: (v) => v.cohabitingEligible === true,
        },
        {
          type: "number",
          name: "cohabitingHouseDebt",
          label: "동거주택 담보채무",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 10000",
          hint: "주택 근저당·전세보증금",
          showWhen: (v) => v.cohabitingEligible === true,
        },
        {
          type: "number",
          name: "netFinancialAssets",
          label: "순금융재산가액 (금융자산 - 금융채무)",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 60000",
          hint: "20% 공제, 최대 2억 원 한도 (최대주주 주식 제외)",
        },
        {
          type: "number",
          name: "priorGiftHeirs10yr",
          label: "10년 내 상속인 사전증여재산 합산액",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 50000",
          hint: "상속개시 전 10년 내 상속인 증여 당시 평가액",
        },
        {
          type: "number",
          name: "priorGiftTotalBase",
          label: "합산 사전증여 과세표준 합계 (공제 후)",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 45000",
          hint: "§24 공제 종합한도 및 기납부세액 공제 기준",
        },
        {
          type: "number",
          name: "priorGiftPaidTax",
          label: "합산 사전증여재산의 증여세 산출세액 (증여 당시)",
          unit: "만 원",
          scale: 10_000,
          placeholder: "예: 8000",
          hint: "신고세액공제를 빼기 전 산출세액(상증세법 §28①). 예: 자녀 5억 증여(과표 4.5억) 8,000만 원",
        },
        {
          type: "number",
          name: "priorGiftSpouseBase",
          label: "중 배우자 사전증여 과세표준",
          unit: "만 원",
          scale: 10_000,
          placeholder: "0",
          hint: "배우자 법정상속분 한도 차감 항목",
        },
        {
          type: "number",
          name: "priorGiftNonHeir5yr",
          label: "5년 내 비상속인 사전증여 · 유증액",
          unit: "만 원",
          scale: 10_000,
          placeholder: "0",
          hint: "손주·사위·며느리 5년 내 증여 또는 비상속인 유증",
        },
      ],
    },
  ],
};

/* ==========================================================================
 * 앱 상태 및 DOM 캐시
 * ========================================================================== */

function clonePresetValues(tabId, presetIdx = 0) {
  return { ...TAB_MAP[tabId].presets[presetIdx].values };
}

function emptyValuesFor(tabId) {
  const base = clonePresetValues(tabId, 0);
  const out = {};
  for (const sec of FORM_SECTIONS[tabId]) {
    for (const f of sec.fields) {
      if (f.type === "number") {
        out[f.name] = f.name === "totalShares" ? 100_000 : 0;
      } else {
        out[f.name] = base[f.name];
      }
    }
  }
  return out;
}

const state = {
  tabId: "burdened-gift",
  valuesByTab: {
    "burdened-gift": clonePresetValues("burdened-gift", 0),
    "corp-conversion": clonePresetValues("corp-conversion", 0),
    "unlisted-stock": clonePresetValues("unlisted-stock", 0),
  },
  rawOverrides: {
    "burdened-gift": {},
    "corp-conversion": {},
    "unlisted-stock": {},
  },
  lastResult: null,
  incomingUtmSource: null,
  incomingUtmCampaign: null,
};

const els = {
  tabList: document.getElementById("tab-list"),
  heading: document.getElementById("active-tab-heading"),
  sub: document.getElementById("active-tab-sub"),
  deeplinkBanner: document.getElementById("deeplink-banner"),
  presetList: document.getElementById("preset-list"),
  form: document.getElementById("sim-form"),
  formFields: document.getElementById("form-fields"),
  formError: document.getElementById("form-error"),
  btnReset: document.getElementById("btn-reset"),
  resultSection: document.getElementById("result-section"),
  resBadge: document.getElementById("res-badge"),
  resMeta: document.getElementById("res-meta"),
  resHeadline: document.getElementById("res-headline"),
  resSummary: document.getElementById("res-summary"),
  btnCopy: document.getElementById("btn-copy"),
  btnPrint: document.getElementById("btn-print"),
  btnContact: document.getElementById("btn-contact"),
  ctaContact: document.getElementById("cta-contact"),
  copyFeedback: document.getElementById("copy-feedback"),
  resKpis: document.getElementById("res-kpis"),
  resTables: document.getElementById("res-tables"),
  resAlerts: document.getElementById("res-alerts"),
  resStatutes: document.getElementById("res-statutes"),
  resCautions: document.getElementById("res-cautions"),
  resRelated: document.getElementById("res-related"),
};

/* ==========================================================================
 * 헬퍼: 숫자 표시/파싱 및 안전한 DOM 생성
 * ========================================================================== */

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = String(v);
    else if (k === "dataset") {
      for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = String(dv);
    } else {
      node.setAttribute(k, String(v));
    }
  }
  for (const ch of children) {
    if (ch !== null && ch !== undefined) {
      node.append(typeof ch === "string" ? document.createTextNode(ch) : ch);
    }
  }
  return node;
}

function engineValueToDisplay(val, field) {
  if (val === null || val === undefined || val === "") return "";
  if (typeof val === "string") return val;
  if (!Number.isFinite(val)) return "";
  const scaled = field.scale === 10_000 ? val / 10_000 : field.scale === 0.01 ? val * 100 : val;
  const rounded = Number(scaled.toPrecision(12));
  return rounded.toLocaleString("ko-KR", { maximumFractionDigits: 4 });
}

function displayToEngineValue(rawStr, field) {
  const cleaned = String(rawStr ?? "").replace(/[,\s_]/g, "");
  if (cleaned === "") return 0;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return rawStr; // 검증 오류 메시지 트리거
  if (field.scale === 10_000) return Math.round(num * 10_000);
  if (field.scale === 0.01) return num / 100;
  return num;
}

function previewTextFor(val, field) {
  if (field.scale !== 10_000) return "";
  if (typeof val !== "number" || !Number.isFinite(val)) return "";
  return `= ${formatManwonShort(val)}`;
}

/* ==========================================================================
 * 탭 · 프리셋 · 폼 렌더링
 * ========================================================================== */

function renderTabs() {
  els.tabList.replaceChildren();
  for (const tab of TABS) {
    const selected = tab.id === state.tabId;
    const btn = el(
      "button",
      {
        type: "button",
        id: `tab-${tab.id}`,
        class: "track-tab",
        role: "tab",
        "aria-selected": selected ? "true" : "false",
        "aria-controls": "workspace-panel",
        tabindex: selected ? "0" : "-1",
      },
      [
        el("span", { class: "track-code", text: `시뮬레이터 ${tab.code}` }),
        el("span", { class: "track-name", text: tab.shortName }),
        el("span", { class: "track-law", text: tab.lawShort }),
      ]
    );
    btn.addEventListener("click", () => selectTab(tab.id, { updateUrl: true }));
    btn.addEventListener("keydown", (ev) => {
      const idx = TABS.findIndex((t) => t.id === tab.id);
      if (ev.key === "ArrowRight") {
        ev.preventDefault();
        selectTab(TABS[(idx + 1) % TABS.length].id, { updateUrl: true, focusTab: true });
      } else if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        selectTab(TABS[(idx - 1 + TABS.length) % TABS.length].id, { updateUrl: true, focusTab: true });
      } else if (ev.key === "Home") {
        ev.preventDefault();
        selectTab(TABS[0].id, { updateUrl: true, focusTab: true });
      } else if (ev.key === "End") {
        ev.preventDefault();
        selectTab(TABS[TABS.length - 1].id, { updateUrl: true, focusTab: true });
      }
    });
    els.tabList.append(btn);
  }
}

function renderPresets() {
  els.presetList.replaceChildren();
  const tab = TAB_MAP[state.tabId];
  tab.presets.forEach((preset, idx) => {
    const btn = el("button", { type: "button", class: "preset-btn", id: `preset-${state.tabId}-${idx}` }, [
      el("strong", { text: preset.label }),
      el("span", { text: preset.summary }),
    ]);
    btn.addEventListener("click", () => {
      state.valuesByTab[state.tabId] = { ...preset.values };
      state.rawOverrides[state.tabId] = {};
      renderFormFields();
      runEvaluation({ scroll: true });
    });
    els.presetList.append(btn);
  });
}

function buildFieldNode(field, values, overrides) {
  if (field.showWhen && !field.showWhen(values)) return null;

  const group = el("div", { class: field.full ? "field-group full" : "field-group" });
  const fieldId = `field-${state.tabId}-${field.name}`;

  if (field.type === "segment") {
    group.append(el("span", { class: "field-label", id: `${fieldId}-label`, text: field.label }));
    const segGroup = el("div", {
      class: "seg-group",
      role: "group",
      "aria-labelledby": `${fieldId}-label`,
    });
    const curVal = field.asBool ? String(Boolean(values[field.name])) : String(values[field.name] ?? "");
    for (const opt of field.options) {
      const pressed = curVal === opt.value;
      const btn = el("button", {
        type: "button",
        class: "seg-btn",
        "aria-pressed": pressed ? "true" : "false",
        text: opt.label,
      });
      btn.addEventListener("click", () => {
        values[field.name] = field.asBool ? opt.value === "true" : opt.value;
        renderFormFields();
      });
      segGroup.append(btn);
    }
    group.append(segGroup);
    if (field.hint) group.append(el("span", { class: "field-hint", text: field.hint }));
    return group;
  }

  if (field.type === "checkbox") {
    const chk = el("input", { type: "checkbox", id: fieldId });
    chk.checked = Boolean(values[field.name]);
    chk.addEventListener("change", () => {
      values[field.name] = chk.checked;
      renderFormFields();
    });
    const labelWrap = el("label", { class: "check-item", for: fieldId }, [
      chk,
      el("span", {}, [
        document.createTextNode(field.label),
        field.hint ? el("small", { text: field.hint }) : null,
      ]),
    ]);
    group.append(labelWrap);
    return group;
  }

  // Number input
  group.append(el("label", { class: "field-label", for: fieldId, text: field.label }));
  const input = el("input", {
    type: "text",
    id: fieldId,
    name: field.name,
    inputmode: field.allowNegative ? "text" : field.integer ? "numeric" : "decimal",
    placeholder: field.placeholder || "",
    autocomplete: "off",
  });
  const hasRaw = Object.prototype.hasOwnProperty.call(overrides, field.name);
  input.value = hasRaw ? overrides[field.name] : engineValueToDisplay(values[field.name], field);

  const previewSpan = el("span", {
    class: "field-preview",
    text: previewTextFor(values[field.name], field),
  });

  input.addEventListener("input", () => {
    overrides[field.name] = input.value;
    const converted = displayToEngineValue(input.value, field);
    values[field.name] = converted;
    previewSpan.textContent = previewTextFor(converted, field);
  });

  input.addEventListener("blur", () => {
    const converted = displayToEngineValue(input.value, field);
    if (typeof converted === "number" && Number.isFinite(converted)) {
      delete overrides[field.name];
      values[field.name] = converted;
      input.value = engineValueToDisplay(converted, field);
      previewSpan.textContent = previewTextFor(converted, field);
    }
  });

  const wrap = el("div", { class: "input-wrap" }, [
    input,
    field.unit ? el("span", { class: "input-unit", text: field.unit }) : null,
  ]);
  group.append(wrap);

  if (field.hint || field.scale === 10_000) {
    group.append(
      el("div", { class: "field-hint-row" }, [
        el("span", { class: "field-hint", text: field.hint || "" }),
        previewSpan,
      ])
    );
  }
  return group;
}

function renderFormFields() {
  // 기존 <details> 열림 상태 보존
  const openStates = new Map();
  els.formFields.querySelectorAll("details[data-sec-idx]").forEach((d) => {
    openStates.set(d.dataset.secIdx, d.open);
  });

  els.formFields.replaceChildren();
  const sections = FORM_SECTIONS[state.tabId];
  const values = state.valuesByTab[state.tabId];
  const overrides = state.rawOverrides[state.tabId];

  sections.forEach((sec, idx) => {
    const grid = el("div", { class: "form-grid" });
    for (const f of sec.fields) {
      const node = buildFieldNode(f, values, overrides);
      if (node) grid.append(node);
    }

    if (sec.collapsible) {
      const details = el("details", { class: "adv-details", dataset: { secIdx: String(idx) } }, [
        el("summary", { text: sec.title }),
        el("div", { class: "adv-body" }, [grid]),
      ]);
      const prevOpen = openStates.get(String(idx));
      details.open = prevOpen !== undefined ? prevOpen : Boolean(sec.defaultOpen);
      els.formFields.append(el("div", { class: "form-section" }, [details]));
    } else {
      const titleEl = el("h3", { class: "sub-section-title" }, [
        document.createTextNode(sec.title),
        sec.note ? el("small", { text: sec.note }) : null,
      ]);
      els.formFields.append(el("div", { class: "form-section" }, [titleEl, grid]));
    }
  });
}

/* ==========================================================================
 * 결과 테이블 · KPI 카드 · 경보 · 관련 칼럼 렌더링
 * ========================================================================== */

function renderKpis(cards) {
  els.resKpis.replaceChildren();
  for (const c of cards) {
    const cls = ["kpi-card"];
    if (c.tone === "optimal") cls.push("is-optimal");
    else if (c.tone === "highlight") cls.push("is-highlight");
    else if (c.tone === "warn") cls.push("is-warn");

    els.resKpis.append(
      el("article", { class: cls.join(" ") }, [
        el("div", { class: "kpi-head" }, [
          el("span", { class: "kpi-label", text: c.label }),
          c.tag ? el("span", { class: "kpi-tag", text: c.tag }) : null,
        ]),
        el("div", { class: "kpi-value", text: c.value }),
        c.sub ? el("div", { class: "kpi-sub", text: c.sub }) : null,
      ])
    );
  }
}

function buildTableBlock(title, headers, rows) {
  const theadRow = el("tr");
  headers.forEach((h) => {
    theadRow.append(el("th", { scope: "col", class: h.num ? "num" : undefined, text: h.label }));
  });

  const tbody = el("tbody");
  for (const r of rows) {
    const tr = el("tr", { class: r.rowClass || undefined });
    r.cells.forEach((cell, ci) => {
      const h = headers[ci];
      const isObj = cell && typeof cell === "object";
      const text = isObj ? cell.text : String(cell);
      const note = isObj ? cell.note : null;
      const td = el(
        "td",
        {
          class: h.num ? "num" : undefined,
          dataset: ci > 0 ? { label: h.label } : undefined,
        },
        [document.createTextNode(text), note ? el("span", { class: "cell-note", text: note }) : null]
      );
      tr.append(td);
    });
    tbody.append(tr);
  }

  return el("div", { class: "result-block" }, [
    el("h3", { text: title }),
    el("div", { class: "table-wrap" }, [
      el("table", { class: "ledger-table" }, [el("thead", {}, [theadRow]), tbody]),
    ]),
  ]);
}

function renderBurdenedGiftResult(r) {
  const s = r.summary;
  els.resBadge.className = s.optimalId === "burdened" ? "verdict-badge" : "verdict-badge tone-warn";
  els.resBadge.textContent = s.optimalLabel;
  els.resHeadline.textContent =
    s.savingsVsSimple > 0
      ? `부담부증여가 단순증여보다 ${formatKrw(s.savingsVsSimple)} 절세됩니다`
      : s.savingsVsSimple === 0
      ? "부담부증여와 단순증여의 총 세부담이 동일합니다"
      : `단순증여가 부담부증여보다 ${formatKrw(-s.savingsVsSimple)} 유리합니다`;
  els.resSummary.textContent =
    `시가 ${formatKrw(r.input.marketPrice)} · 인수채무 ${formatKrw(r.input.debt)} (채무비율 ${formatPct(r.derived.debtRatio, 1)}) 기준 3세목 합산 결과입니다. ` +
    (s.optimalId === "sale"
      ? "세부담만으로는 일반양도가 최저이나, 수증자의 매수대금 전액 자금출처 입증 및 저가양도 부당행위 검토가 필수입니다."
      : "채무 승계 입증 및 국세청 연 2회 채무 자력 상환 사후관리 요건을 함께 점검하세요.");

  renderKpis([
    {
      label: "① 부담부증여 총 세부담",
      tag: s.optimalId === "burdened" ? "최저 세부담" : `실효 ${formatPct(s.burdenedEffRate, 1)}`,
      value: formatKrw(s.burdenedTotal),
      sub: `양도 ${formatManwonShort(r.transfer.burdened.totalTax)} + 증여 ${formatManwonShort(r.gift.burdened.finalTax)} + 취득 ${formatManwonShort(r.acquisition.burdened.total)}`,
      tone: s.optimalId === "burdened" ? "optimal" : undefined,
    },
    {
      label: "② 단순증여 총 세부담",
      tag: s.optimalId === "simple" ? "최저 세부담" : `실효 ${formatPct(s.simpleEffRate, 1)}`,
      value: formatKrw(s.simpleTotal),
      sub: `증여 ${formatManwonShort(r.gift.simple.finalTax)} + 취득 ${formatManwonShort(r.acquisition.simple.total)} (단순 대비 부담부 ${formatSignedKrw(-s.savingsVsSimple)})`,
      tone: s.optimalId === "simple" ? "optimal" : undefined,
    },
    {
      label: "③ 일반양도(매매) 총 세부담",
      tag: s.optimalId === "sale" ? "최저 · 자금출처 필수" : `실효 ${formatPct(s.directSaleEffRate, 1)}`,
      value: formatKrw(s.directSaleTotal),
      sub: `양도 ${formatManwonShort(r.transfer.directSale.totalTax)} + 취득 ${formatManwonShort(r.acquisition.directSale.total)}`,
      tone: s.optimalId === "sale" ? "highlight" : undefined,
    },
  ]);

  els.resTables.replaceChildren(
    buildTableBlock(
      "거래유형별 3세목 총 세부담 비교",
      [
        { label: "세목 구분" },
        { label: "① 부담부증여", num: true },
        { label: "② 단순증여", num: true },
        { label: "③ 일반양도", num: true },
        { label: "부담부 vs 단순", num: true },
      ],
      [
        {
          cells: [
            { text: "증여자 양도소득세 (지방세 포함)", note: r.derived.heavyApplied ? `조정 다주택 중과 +${formatPct(r.derived.heavyAddRate, 0)}p · 장특공 0%` : `장특공 ${formatPct(r.derived.ltRate, 0)} 적용` },
            formatKrw(r.transfer.burdened.totalTax),
            formatKrw(0),
            formatKrw(r.transfer.directSale.totalTax),
            formatSignedKrw(r.transfer.burdened.totalTax),
          ],
        },
        {
          cells: [
            { text: "수증자 증여세 (신고공제 3% 후)", note: `공제 합계 ${formatKrw(r.gift.burdened.totalDeduction)}` },
            formatKrw(r.gift.burdened.finalTax),
            formatKrw(r.gift.simple.finalTax),
            formatKrw(0),
            formatSignedKrw(r.gift.burdened.finalTax - r.gift.simple.finalTax),
          ],
        },
        {
          cells: [
            { text: "수증자 취득세 (교육·농특세 포함)", note: `유상 ${formatPct(r.acquisition.rates.paidEffectiveRate, 2)} / 무상 ${formatPct(r.acquisition.rates.freeEffectiveRate, 2)}` },
            formatKrw(r.acquisition.burdened.total),
            formatKrw(r.acquisition.simple.total),
            formatKrw(r.acquisition.directSale.total),
            formatSignedKrw(r.acquisition.burdened.total - r.acquisition.simple.total),
          ],
        },
        {
          rowClass: "row-total",
          cells: [
            "총 세부담 합계",
            formatKrw(s.burdenedTotal),
            formatKrw(s.simpleTotal),
            formatKrw(s.directSaleTotal),
            formatSignedKrw(s.burdenedTotal - s.simpleTotal),
          ],
        },
        {
          rowClass: "row-sub",
          cells: [
            "시가 대비 실효세부담률",
            formatPct(s.burdenedEffRate, 1),
            formatPct(s.simpleEffRate, 1),
            formatPct(s.directSaleEffRate, 1),
            `${((s.burdenedEffRate - s.simpleEffRate) * 100).toFixed(1)}%p`,
          ],
        },
        {
          cells: [
            { text: "수증자 초기 현금 소요 (증여+취득세)", note: "일반양도는 매수대금 전액 자금출처 별도" },
            formatKrw(s.doneeCashBurdened),
            formatKrw(s.doneeCashSimple),
            formatKrw(s.doneeCashSale),
            formatSignedKrw(s.doneeCashBurdened - s.doneeCashSimple),
          ],
        },
      ]
    ),
    buildTableBlock(
      "세목별 주요 산출 근거 · 10년 이월과세 비교",
      [
        { label: "산출 항목" },
        { label: "부담부증여 기준", num: true },
        { label: "비교 기준", num: true },
        { label: "비고" },
      ],
      [
        {
          cells: [
            "양도세 과세대상 차익 / 과세표준",
            `${formatKrw(r.transfer.burdened.taxableGain)} / ${formatKrw(r.transfer.burdened.taxBase)}`,
            `일반양도 과표 ${formatKrw(r.transfer.directSale.taxBase)}`,
            r.derived.oneHomeExempt ? `1주택 12억 초과 비율 ${formatPct(r.derived.highPriceTaxRatio, 1)}` : "일반 과세",
          ],
        },
        {
          cells: [
            "증여세 과세표준 / 한계세율",
            `${formatKrw(r.gift.burdened.taxBase)} (${formatPct(r.gift.burdened.marginalRate, 0)})`,
            `단순증여 과표 ${formatKrw(r.gift.simple.taxBase)} (${formatPct(r.gift.simple.marginalRate, 0)})`,
            `관계: ${r.input.relationship}`,
          ],
        },
        {
          cells: [
            "취득세 이원 세율 (유상 / 무상)",
            `유상 ${formatPct(r.acquisition.rates.paidEffectiveRate, 2)}`,
            `무상 ${formatPct(r.acquisition.rates.freeEffectiveRate, 2)}`,
            `수증자 취득 후 ${r.derived.doneeAfterHomes}주택`,
          ],
        },
        {
          rowClass: r.carryover.extraBurden > 0 ? "row-warn" : undefined,
          cells: [
            `10년 내 ${formatManwonShort(r.carryover.futureSalePrice)} 매도 시 양도세`,
            `최종 ${formatKrw(r.carryover.finalTax)}`,
            `미적용 ${formatKrw(r.carryover.caseBTax)} (차이 ${formatSignedKrw(r.carryover.extraBurden)})`,
            r.carryover.donorDeceasedAtSale ? "2026 증여자 사망 이월과세 배제" : "소득세법 §97조의2 비교과세",
          ],
        },
      ]
    )
  );
}

function renderCorpConversionResult(r) {
  const s = r.summary;
  const corpWins = s.optimalId === "corp";
  els.resBadge.className = corpWins ? "verdict-badge" : "verdict-badge tone-warn";
  els.resBadge.textContent = s.optimalLabel;
  els.resHeadline.textContent = corpWins
    ? `연간 ${formatKrw(s.annualSaving)} 절감, 5년 누적 순절감액 ${formatKrw(s.fiveYearNetSaving)}`
    : `초기 전환비용 대비 5년 누적 ${formatSignedKrw(s.fiveYearNetSaving)} — 개인사업자 유지가 유리합니다`;
  els.resSummary.textContent =
    `영업이익 ${formatKrw(r.input.operatingProfit)} · 대표 급여 ${formatKrw(r.input.ceoSalary)} · 배당 ${formatKrw(r.input.ceoDividend)} 전제 결과입니다. ` +
    (r.flags.isSmallRentalCorp
      ? "소규모 부동산임대법인(법인세 20% 단일 · 차량 500/400 축소) 기준이 자동 적용되었습니다."
      : "2026년 개정 일반 법인세율(10/20%)과 2026 확정 4대보험 요율이 반영되었습니다.");

  renderKpis([
    {
      label: "개인사업자 유지 (연간)",
      tag: !corpWins ? "유리" : "세금+사회보험",
      value: formatKrw(s.indTotalBurden),
      sub: `종소세 ${formatManwonShort(r.individual.taxTotal)} + 지역4대보험 ${formatManwonShort(r.individual.socialTotal)}`,
      tone: !corpWins ? "optimal" : undefined,
    },
    {
      label: "법인전환 (연간 법인+대표)",
      tag: corpWins ? `연 ${formatManwonShort(s.annualSaving)} 절감` : "세금+4대보험",
      value: formatKrw(s.corpTotalBurden),
      sub: `법인·근로·배당세 ${formatManwonShort(r.corporate.allTaxes)} + 4대보험 ${formatManwonShort(r.corporate.allSocial)}`,
      tone: corpWins ? "optimal" : undefined,
    },
    {
      label: "초기 전환비 / 손익분기",
      tag: s.paybackYears !== null ? `Payback ${s.paybackYears.toFixed(2)}년` : "회수 불가",
      value: formatKrw(s.initialConversionCost),
      sub: `취득세 ${formatManwonShort(r.transition.acqTaxTotal)} (${formatPct(r.transition.acqRateTotal, 1)}) + 등록·부대비 ${formatManwonShort(r.transition.regTax + r.transition.setupCosts)}`,
      tone: s.paybackYears !== null && s.paybackYears <= 2 ? "highlight" : "warn",
    },
  ]);

  els.resTables.replaceChildren(
    buildTableBlock(
      "개인사업자 유지 vs 법인전환 연간 세부담 · 4대보험 비교",
      [
        { label: "구분 항목" },
        { label: "개인사업자 유지", num: true },
        { label: "법인전환 (법인+대표)", num: true },
        { label: "연간 절감액", num: true },
      ],
      [
        {
          cells: [
            { text: "소득세 / 법인·근로·배당세 (지방세 포함)", note: `법인세 ${formatKrw(r.corporate.corpTaxTotal)} · 근로세 ${formatKrw(r.corporate.ceoSalaryTotalTax)} · 배당세 ${formatKrw(r.corporate.divTotalTax)}` },
            formatKrw(r.individual.taxTotal),
            formatKrw(r.corporate.allTaxes),
            formatSignedKrw(r.individual.taxTotal - r.corporate.allTaxes),
          ],
        },
        {
          cells: [
            { text: "국민연금·건보·장기요양 (2026 확정)", note: `개인 지역재산분[추정] ${formatKrw(r.individual.healthProp)} · 법인 보수외건보 ${formatKrw(r.corporate.extraSocialDiv)}` },
            formatKrw(r.individual.socialTotal),
            formatKrw(r.corporate.allSocial),
            formatSignedKrw(r.individual.socialTotal - r.corporate.allSocial),
          ],
        },
        {
          rowClass: "row-total",
          cells: [
            "연간 총 부담액 합계 (세금+사회보험)",
            formatKrw(s.indTotalBurden),
            formatKrw(s.corpTotalBurden),
            formatSignedKrw(s.annualSaving),
          ],
        },
        {
          cells: [
            { text: "초기 법인전환 일회성 비용", note: `부동산 취득세 ${formatPct(r.transition.acqRateTotal, 1)} + 등록면허세 ${formatKrw(r.transition.regTax)} + 부대비 ${formatKrw(r.transition.setupCosts)}` },
            formatKrw(0),
            formatKrw(s.initialConversionCost),
            formatSignedKrw(-s.initialConversionCost),
          ],
        },
        {
          rowClass: "row-sub",
          cells: [
            { text: "5년 누적 총 부담액 (초기비용 포함)", note: `5년 누적 법인 유보잉여금 ${formatKrw(s.fiveYearRetained)}` },
            formatKrw(s.fiveYearIndCum),
            formatKrw(s.fiveYearCorpCum),
            formatSignedKrw(s.fiveYearNetSaving),
          ],
        },
        {
          cells: [
            { text: "[참고] 법인차 손금불산입 / 부동산 이월양도세[추정]", note: "법인차 불산입은 법인 과표 가산 · 이월양도세는 35% 참고 추정" },
            "-",
            `차량불산입 ${formatKrw(r.corporate.carDisallowed)}`,
            `이월양도세[추정] ${formatKrw(r.transition.estCarryoverTax)}`,
          ],
        },
      ]
    ),
    buildTableBlock(
      "0년차 ~ 5년차 연차별 누적 손익분기(Payback) 추이",
      [
        { label: "경과 연차" },
        { label: "개인 누적 부담", num: true },
        { label: "법인 누적 부담", num: true },
        { label: "누적 순절감액", num: true },
        { label: "회수 상태" },
      ],
      r.schedule.map((row) => ({
        rowClass: row.year === 5 ? "row-total" : undefined,
        cells: [
          row.label,
          formatKrw(row.indCum),
          formatKrw(row.corpCum),
          formatSignedKrw(row.netCum),
          row.statusText,
        ],
      }))
    )
  );
}

function renderUnlistedStockResult(r) {
  const v = r.valuation;
  const b = r.buyback;
  const inh = r.inheritance;
  const inst = r.installment;

  els.resBadge.className = v.reformDiffPerShare > 0 ? "verdict-badge tone-danger" : "verdict-badge";
  els.resBadge.textContent = v.valuationType;
  els.resHeadline.textContent =
    v.reformDiffPerShare > 0
      ? `최종 1주당 ${formatKrw(v.finalPricePerShare)} — 2026.2.27 개정으로 주당 ${formatKrw(v.reformDiffPerShare)} 상승`
      : `최종 1주당 보충적 평가액 ${formatKrw(v.finalPricePerShare)} (보유지분 ${formatKrw(v.heldTotalValue)})`;
  els.resSummary.textContent =
    `자기주식 ${b.tradeShares.toLocaleString("ko-KR")}주(${formatKrw(b.tradeAmount)}) 거래 시 의제배당 ${formatKrw(b.option1.total)} vs 처분양도 ${formatKrw(b.option2.total)}이며, ` +
    `상속세(입력 실제 분할안)는 ${formatKrw(inh.actual.finalTax)}(${r.input.installmentType} 연부연납 총 가산금 ${formatKrw(inst.totalInterest)})입니다.`;

  renderKpis([
    {
      label: "최종 1주당 보충적 평가액",
      tag: v.reformDiffPerShare > 0 ? `구법 대비 +${formatKrw(v.reformDiffPerShare)}` : (v.premiumApplied ? "최대주주 +20%" : "할증 배제"),
      value: formatKrw(v.finalPricePerShare),
      sub: `순손익 ${formatKrw(v.incomeValuePerShare)} / 순자산 ${formatKrw(v.navPerShare)} (심의위 ${formatKrw(v.committeeLow)}~${formatKrw(v.committeeHigh)})`,
      tone: v.reformDiffPerShare > 0 ? "warn" : "optimal",
    },
    {
      label: `자기주식 ${b.tradeShares.toLocaleString("ko-KR")}주 세부담`,
      tag: b.option2.total <= b.option1.total ? "처분양도 저세부담" : "의제배당 저세부담",
      value: formatKrw(Math.min(b.option1.total, b.option2.total)),
      sub: `의제배당 ${formatManwonShort(b.option1.total)} vs 처분양도 ${formatManwonShort(b.option2.total)} / 배우자증여 형식 ${formatManwonShort(b.option3.total)}`,
      tone: "highlight",
    },
    {
      label: "1차 상속세 (입력 실제안)",
      tag: `최소안 대비 ${formatManwonShort(inh.savingActualVsMin5)} 절감`,
      value: formatKrw(inh.actual.finalTax),
      sub: `최소 5억안 ${formatManwonShort(inh.min5.finalTax)} / 법정최대안 ${formatManwonShort(inh.legalMax.finalTax)}`,
      tone: "optimal",
    },
  ]);

  els.resTables.replaceChildren(
    buildTableBlock(
      "1) 비상장주식 보충적 평가 상세 (2026.2.27 개정 상증령 §54④)",
      [
        { label: "평가 항목" },
        { label: "산출 결과", num: true },
        { label: "적용 기준 및 근거" },
      ],
      [
        {
          cells: [
            "최근 3개년 가중평균 순손익액 (3:2:1) / 주당 순손익가치",
            `${formatKrw(v.weightedNetIncome)} / ${formatKrw(v.incomeValuePerShare)}`,
            "상증령 §56① · 환원율 10% (시행규칙 §17)",
          ],
        },
        {
          cells: [
            "1주당 순자산가치 / 일반 80% 하한",
            `${formatKrw(v.navPerShare)} / ${formatKrw(v.nav80Floor)}`,
            `부동산 비율 ${formatPct(v.realEstateRatio, 1)} · 타법인주식 비율 ${formatPct(v.otherStockRatio, 1)}`,
          ],
        },
        {
          cells: [
            "구법(2026.2.26 이전) vs 2026 개정 할증 전 주당가",
            `${formatKrw(v.prePremiumOld)} → ${formatKrw(v.prePremium2026)}`,
            `개정 변동액 ${formatSignedKrw(v.reformDiffPerShare)}/주 (${v.valuationType})`,
          ],
        },
        {
          rowClass: "row-total",
          cells: [
            "최종 1주당 보충적 평가액 / 보유지분 총 평가액",
            `${formatKrw(v.finalPricePerShare)} / ${formatKrw(v.heldTotalValue)}`,
            v.premiumApplied ? "최대주주 20% 할증 적용" : "중소·중견기업 최대주주 할증 배제(§63③)",
          ],
        },
      ]
    ),
    buildTableBlock(
      `2) 자기주식 ${b.tradeShares.toLocaleString("ko-KR")}주 (${formatKrw(b.tradeAmount)}) 처리 3안 비교`,
      [
        { label: "구분 항목" },
        { label: "① 소각 (의제배당)", num: true },
        { label: "② 처분목적 양도", num: true },
        { label: "③ 배우자증여(6억) 후 소각", num: true },
      ],
      [
        {
          cells: [
            "과세 차익 / 증여가액",
            formatKrw(b.tradeGain),
            formatKrw(b.tradeGain),
            formatKrw(b.tradeAmount),
          ],
        },
        {
          cells: [
            "국세 본세 + 지방소득세(10%)",
            formatKrw(b.option1.natTax + b.option1.localTax),
            formatKrw(b.option2.natTax + b.option2.localTax),
            formatKrw(b.option3.natTax),
          ],
        },
        {
          cells: [
            "증권거래세 (0.35%)",
            formatKrw(0),
            formatKrw(b.option2.stt),
            formatKrw(0),
          ],
        },
        {
          rowClass: "row-total",
          cells: [
            "형식상 총 세부담 합계 (실효세율)",
            `${formatKrw(b.option1.total)} (${formatPct(b.option1.effRate, 1)})`,
            `${formatKrw(b.option2.total)} (${formatPct(b.option2.effRate, 1)})`,
            `${formatKrw(b.option3.total)} (${formatPct(b.option3.effRate, 1)})`,
          ],
        },
        {
          cells: [
            "(참고) 보수외 건보·장기요양 추가액",
            formatKrw(b.option1.extraHealth),
            formatKrw(0),
            formatKrw(0),
          ],
        },
        {
          rowClass: "row-warn",
          cells: [
            "(경고) 실질과세(국기법 §14) 적출 시 추징 추정",
            formatKrw(b.option1.riskTax),
            formatKrw(b.option2.riskTax),
            formatKrw(b.option3.riskTax),
          ],
        },
      ]
    ),
    buildTableBlock(
      `3) 상속세 배우자 분할 3안 및 연부연납 (${r.input.installmentType}, 연 3.1%)`,
      [
        { label: "상속세 항목" },
        { label: "안① 배우자 최소(5억)", num: true },
        { label: "안② 입력 실제안", num: true },
        { label: "안③ 법정상속분 최대", num: true },
      ],
      [
        {
          cells: [
            { text: "상속세 과세가액", note: `순상속 ${formatKrw(inh.netEstate)} + 사전증여 합산 ${formatKrw(inh.priorGiftSum)}` },
            formatKrw(inh.taxableEstate),
            formatKrw(inh.taxableEstate),
            formatKrw(inh.taxableEstate),
          ],
        },
        {
          cells: [
            { text: "최종 상속공제 (§24 한도 적용 후)", note: `일괄/기초 ${formatManwonShort(inh.lumpSumOrBasic)} · 금융 ${formatManwonShort(inh.financialDeduction)} · 동거 ${formatManwonShort(inh.cohabitingDeduction)}` },
            formatKrw(inh.min5.finalDed),
            formatKrw(inh.actual.finalDed),
            formatKrw(inh.legalMax.finalDed),
          ],
        },
        {
          cells: [
            "상속세 과세표준 / 한계세율",
            `${formatKrw(inh.min5.taxBase)} (${formatPct(inh.min5.marginalRate, 0)})`,
            `${formatKrw(inh.actual.taxBase)} (${formatPct(inh.actual.marginalRate, 0)})`,
            `${formatKrw(inh.legalMax.taxBase)} (${formatPct(inh.legalMax.marginalRate, 0)})`,
          ],
        },
        {
          rowClass: "row-total",
          cells: [
            "1차 상속세 최종 납부세액 (신고공제 3% 후)",
            formatKrw(inh.min5.finalTax),
            formatKrw(inh.actual.finalTax),
            formatKrw(inh.legalMax.finalTax),
          ],
        },
        {
          rowClass: "row-sub",
          cells: [
            { text: "(참고) 1차 + 2차(배우자 사망 시) 합산 상속세", note: "10년 후 사망 · 일괄 5억 단순 추정" },
            formatKrw(inh.min5.combined12),
            formatKrw(inh.actual.combined12),
            formatKrw(inh.legalMax.combined12),
          ],
        },
        {
          cells: [
            { text: `연부연납 요약 (안② ${inst.count}회 분할 · 연 3.1%)`, note: inst.status },
            `회당 원금 ${formatKrw(inst.baseInstallment)}`,
            `총 가산금 ${formatKrw(inst.totalInterest)}`,
            `총 납부액 ${formatKrw(inst.totalPaid)}`,
          ],
        },
      ]
    )
  );
}

function renderAlerts(alerts) {
  els.resAlerts.replaceChildren();
  for (const a of alerts) {
    els.resAlerts.append(
      el("article", { class: `alert-item level-${a.level}` }, [
        el("div", { class: "alert-head" }, [
          el("span", { class: "alert-tag", text: a.tag }),
          el("span", { class: "alert-title", text: a.title }),
        ]),
        el("p", { class: "alert-body", text: a.body }),
      ])
    );
  }
}

function fillList(ul, items) {
  ul.replaceChildren();
  for (const text of items) {
    ul.append(el("li", { text }));
  }
}

function renderRelated(columns) {
  els.resRelated.replaceChildren();
  els.resRelated.classList.toggle("cols-3", columns.length === 3);
  for (const col of columns) {
    els.resRelated.append(
      el("a", { class: "related-card", href: col.href }, [
        el("span", { class: "related-tag", text: col.tag }),
        el("span", { class: "related-title", text: col.title }),
      ])
    );
  }
}

function showError(errors) {
  els.formError.textContent = errors.join(" ");
  els.formError.hidden = false;
  els.resultSection.hidden = true;
}

function clearError() {
  els.formError.textContent = "";
  els.formError.hidden = true;
}

function renderResult(result, { scroll = true } = {}) {
  if (!result.valid) {
    state.lastResult = null;
    showError(result.errors);
    return;
  }

  clearError();
  state.lastResult = result;
  els.resMeta.textContent = `법령 기준일 ${result.asOfDate} · 브라우저 로컬 계산`;
  els.copyFeedback.textContent = "";

  const contactHref = buildContactUrl(result.tabId, {
    utmSource: state.incomingUtmSource || "taxcheck",
    utmCampaign: state.incomingUtmCampaign || undefined,
  });
  els.btnContact.setAttribute("href", contactHref);
  els.ctaContact.setAttribute("href", contactHref);

  if (result.tabId === "burdened-gift") {
    renderBurdenedGiftResult(result);
  } else if (result.tabId === "corp-conversion") {
    renderCorpConversionResult(result);
  } else {
    renderUnlistedStockResult(result);
  }

  renderAlerts(result.alerts);
  fillList(els.resStatutes, result.statutes);
  fillList(els.resCautions, result.cautions);
  renderRelated(result.relatedColumns);

  els.resultSection.hidden = false;
  if (scroll) {
    els.resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function runEvaluation({ scroll = true } = {}) {
  const input = state.valuesByTab[state.tabId];
  const result = evaluateTab(state.tabId, input);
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
  const valid = parseTabParam(tabId) || "burdened-gift";
  state.tabId = valid;
  const tab = TAB_MAP[valid];

  els.heading.textContent = tab.title;
  els.sub.textContent = `${tab.subtitle} (${tab.lawShort})`;

  if (deeplinkNote) {
    els.deeplinkBanner.textContent = deeplinkNote;
    els.deeplinkBanner.hidden = false;
  } else {
    els.deeplinkBanner.hidden = true;
  }

  renderTabs();
  renderPresets();
  renderFormFields();
  clearError();
  els.resultSection.hidden = true;
  els.copyFeedback.textContent = "";
  state.lastResult = null;

  if (updateUrl) syncUrlTab(valid);
  if (focusTab) {
    const tabBtn = document.getElementById(`tab-${valid}`);
    if (tabBtn) tabBtn.focus();
  }
}

async function copySummary() {
  if (!state.lastResult) return;
  const text = formatSummaryText(state.lastResult);
  if (!text) return;

  let copied = false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch {
    copied = false;
  }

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

  els.copyFeedback.textContent = copied
    ? "계산 결과 요약이 클립보드에 복사되었습니다."
    : "복사에 실패했습니다. 인쇄·PDF 저장 기능을 이용해 주세요.";
}

function init() {
  const params = new URLSearchParams(window.location.search);
  const rawTab = params.get("tab") || params.get("track");
  const utmSource = params.get("utm_source");
  const utmCampaign = params.get("utm_campaign");
  const presetParam = params.get("preset");

  state.incomingUtmSource = utmSource;
  state.incomingUtmCampaign = utmCampaign;

  const parsedTab = parseTabParam(rawTab);
  const initialTab = parsedTab || "burdened-gift";
  let deeplinkNote = "";
  if (parsedTab) {
    const t = TAB_MAP[initialTab];
    deeplinkNote = utmSource
      ? `안내 링크(${utmSource})로 「${t.shortName}」 시뮬레이터가 바로 열렸습니다. 아래 대표 사례를 누르거나 수치를 입력해 비교해 보세요.`
      : `바로가기 링크로 「${t.shortName}」 시뮬레이터가 바로 열렸습니다.`;
  }

  selectTab(initialTab, { updateUrl: false, deeplinkNote });

  if (presetParam !== null && /^\d+$/.test(presetParam)) {
    const idx = Number(presetParam);
    const presets = TAB_MAP[initialTab].presets;
    if (presets[idx]) {
      state.valuesByTab[initialTab] = { ...presets[idx].values };
      state.rawOverrides[initialTab] = {};
      renderFormFields();
      runEvaluation({ scroll: false });
    }
  }

  els.form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    runEvaluation({ scroll: true });
  });

  els.btnReset.addEventListener("click", () => {
    state.valuesByTab[state.tabId] = emptyValuesFor(state.tabId);
    state.rawOverrides[state.tabId] = {};
    renderFormFields();
    clearError();
    els.resultSection.hidden = true;
    els.copyFeedback.textContent = "";
    state.lastResult = null;
  });

  els.btnCopy.addEventListener("click", copySummary);
  els.btnPrint.addEventListener("click", () => window.print());

  // 테스트·검수용 읽기 전용 헬퍼
  window.__taxCheckState = () => ({
    asOfDate: AS_OF_DATE,
    tabId: state.tabId,
    lastResult: state.lastResult,
    summaryText: state.lastResult ? formatSummaryText(state.lastResult) : "",
  });
}

init();
