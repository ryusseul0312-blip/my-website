/**
 * 다제약물 관리서비스 수가 시뮬레이터
 * 국민건강보험공단 다제약물 관리서비스 수가 기준 (2026)
 */

// ========================
// 수가 기준 데이터 (2026년)
// ========================
const FEE = {
  visit1_1st:   84380,   // 가정방문상담 1차 (1인 약사)
  visit2_1st:  126570,   // 가정방문상담 1차 (2인 약사)
  visit_2nd:    76230,   // 가정방문상담 2차
  inner_1st:    43740,   // 약국내방상담 1차
  inner_2nd:    43740,   // 약국내방상담 2차 (내방 방문)
  wired:         5570,   // 유선상담 (필요시)
  monitoring:   12410,   // 유선모니터링 (2차 대체 가능 - 내방형)
  assistant:    20350,   // 보조인력 활동비 (1·2차 합산)
};

// ========================
// 모델 정의
// 내방형의 경우 inner_2nd_mode: 'visit' | 'monitoring' 으로 2차 방식 분기
// ========================
const MODELS = {
  visit1: {
    id: 'visit1',
    label: '가정방문모델 (1인 약사)',
    icon: 'fas fa-home',
    type: 'visit',
    baseFee: FEE.visit1_1st + FEE.wired + FEE.visit_2nd,  // 166,180
    items: [
      { name: '가정방문상담 1차 (1인)', fee: FEE.visit1_1st },
      { name: '유선상담',               fee: FEE.wired },
      { name: '가정방문상담 2차',        fee: FEE.visit_2nd },
    ],
  },
  visit2: {
    id: 'visit2',
    label: '가정방문모델 (2인 약사)',
    icon: 'fas fa-user-friends',
    type: 'visit',
    baseFee: FEE.visit2_1st + FEE.wired + FEE.visit_2nd,  // 208,170
    items: [
      { name: '가정방문상담 1차 (2인)', fee: FEE.visit2_1st },
      { name: '유선상담',               fee: FEE.wired },
      { name: '가정방문상담 2차',        fee: FEE.visit_2nd },
    ],
  },
  // 내방형 - 2차 약국내방 (기본)
  inner: {
    id: 'inner',
    label: '약국내방모델 (2차 내방)',
    icon: 'fas fa-store',
    type: 'inner',
    inner2ndMode: 'visit',
    get baseFee() { return FEE.inner_1st + FEE.wired + FEE.inner_2nd; }, // 92,050
    get items() {
      return [
        { name: '약국내방상담 1차', fee: FEE.inner_1st },
        { name: '유선상담',         fee: FEE.wired },
        { name: '약국내방상담 2차', fee: FEE.inner_2nd },
      ];
    },
  },
  // 내방형 - 2차 유선모니터링 대체
  inner_mon: {
    id: 'inner_mon',
    label: '약국내방모델 (2차 유선모니터링 대체)',
    icon: 'fas fa-phone-alt',
    type: 'inner',
    inner2ndMode: 'monitoring',
    get baseFee() { return FEE.inner_1st + FEE.wired + FEE.monitoring; }, // 61,720
    get items() {
      return [
        { name: '약국내방상담 1차',       fee: FEE.inner_1st },
        { name: '유선상담',               fee: FEE.wired },
        { name: '유선모니터링 (2차 대체)', fee: FEE.monitoring },
      ];
    },
  },
};

// ========================
// 포맷 유틸
// ========================
function fmt(num) {
  return num.toLocaleString('ko-KR') + '원';
}

// ========================
// DOM 레퍼런스
// ========================
const $monthlyCases      = document.getElementById('monthly-cases');
const $monthlyCasesRange = document.getElementById('monthly-cases-range');
const $months            = document.getElementById('months');
const $monthsRange       = document.getElementById('months-range');
const $incMonitoring     = document.getElementById('include-monitoring');
const $incAssistant      = document.getElementById('include-assistant');
const $monitoringDesc    = document.getElementById('monitoring-desc');
const $assistantDesc     = document.getElementById('assistant-desc');
const $btnCalculate      = document.getElementById('btn-calculate');
const $innerMonGroup     = document.getElementById('inner-mon-group');
const $incInnerMon       = document.getElementById('inner-2nd-monitoring');
const $innerMonDesc      = document.getElementById('inner-mon-desc');
const $innerMonNote      = document.getElementById('inner-mon-note');
const $monitoringGroup   = document.getElementById('monitoring-group');

const $resultModelName   = document.getElementById('result-model-name');
const $resultCasePrice   = document.getElementById('result-case-price');
const $monthlyBreakdown  = document.getElementById('monthly-breakdown');
const $monthlyTotal      = document.getElementById('monthly-total');
const $annualBreakdown   = document.getElementById('annual-breakdown');
const $annualTotal       = document.getElementById('annual-total');
const $detailBreakdown   = document.getElementById('detail-breakdown');

const $compareCases      = document.getElementById('compare-cases');
const $btnCompare        = document.getElementById('btn-compare');
const $compareTbody      = document.getElementById('compare-tbody');

// ========================
// 현재 선택된 모델 가져오기
// ========================
function getSelectedModelKey() {
  const radio = document.querySelector('input[name="model"]:checked');
  const base = radio ? radio.value : 'visit1';
  // 내방형이고 2차 유선모니터링 대체 체크된 경우
  if (base === 'inner' && $incInnerMon && $incInnerMon.checked) {
    return 'inner_mon';
  }
  return base;
}

// ========================
// 내방형 선택 시 UI 제어
// ========================
function updateInnerUI() {
  const radio = document.querySelector('input[name="model"]:checked');
  const isInner = radio && radio.value === 'inner';

  // 내방형 2차 대체 옵션 표시/숨김
  if ($innerMonGroup) {
    $innerMonGroup.style.display = isInner ? 'block' : 'none';
  }

  // 유선모니터링(추가) 토글: 내방형에서 2차 대체 ON이면 숨김 (이미 2차에 포함)
  if ($monitoringGroup) {
    const innerMonChecked = $incInnerMon && $incInnerMon.checked;
    if (isInner && innerMonChecked) {
      $monitoringGroup.style.display = 'none';
    } else {
      $monitoringGroup.style.display = 'block';
    }
  }
}

// ========================
// 수가 계산 함수
// ========================
function calculate({ modelKey, cases, months, monitoring, assistant }) {
  const model = MODELS[modelKey];
  const caseBaseFee   = model.baseFee;

  // 유선모니터링 추가: 내방형 2차 대체 모드에서는 이미 baseFee에 포함이므로 별도 추가 불필요
  const extraMonFee   = monitoring ? FEE.monitoring : 0;
  const assistantFee  = assistant  ? FEE.assistant  : 0;

  const perCaseFee    = caseBaseFee + extraMonFee + assistantFee;

  const monthlyBase        = caseBaseFee  * cases;
  const monthlyMonitoring  = extraMonFee  * cases;
  const monthlyAssistant   = assistantFee * cases;
  const monthlyTotal       = perCaseFee   * cases;

  return {
    model,
    modelKey,
    perCaseFee,
    cases,
    months,
    monthly: {
      base:       monthlyBase,
      monitoring: monthlyMonitoring,
      assistant:  monthlyAssistant,
      total:      monthlyTotal,
    },
    annual: {
      total: monthlyTotal * months,
    },
  };
}

// ========================
// 결과 렌더링
// ========================
function renderResult(r) {
  // 선택 모델 정보
  $resultModelName.textContent = r.model.label;
  $resultCasePrice.textContent = fmt(r.perCaseFee) + ' / 사례';

  // 모델 아이콘 업데이트
  const $icon = document.querySelector('#selected-model-info .model-icon i');
  if ($icon) {
    $icon.className = r.model.icon;
  }

  // 내방형 2차 대체 여부에 따른 배지 표시
  const $badge = document.getElementById('inner-mon-badge');
  if ($badge) {
    $badge.style.display = r.modelKey === 'inner_mon' ? 'inline-flex' : 'none';
  }

  // 월간 내역
  const itemRows = r.model.items.map(item => ({
    label: item.name,
    value: fmt(item.fee * r.cases),
    sub: `${fmt(item.fee)} × ${r.cases}명`,
  }));
  const monRow  = r.monthly.monitoring > 0
    ? { label: '유선모니터링 (추가)', value: fmt(r.monthly.monitoring), sub: `${fmt(FEE.monitoring)} × ${r.cases}명` }
    : null;
  const asstRow = r.monthly.assistant > 0
    ? { label: '보조인력 활동비', value: fmt(r.monthly.assistant), sub: `${fmt(FEE.assistant)} × ${r.cases}명` }
    : null;

  $monthlyBreakdown.innerHTML = buildBreakdownHTML(...itemRows, monRow, asstRow);
  $monthlyTotal.textContent = fmt(r.monthly.total);

  // 연간 내역
  $annualBreakdown.innerHTML = `
    <div class="breakdown-row">
      <span class="label">월간 수가 × ${r.months}개월</span>
      <span class="value">${fmt(r.monthly.total)} × ${r.months}</span>
    </div>
    <div class="breakdown-row">
      <span class="label">연간 관리 환자 수</span>
      <span class="value">${(r.cases * r.months).toLocaleString()}명</span>
    </div>
  `;
  $annualTotal.textContent = fmt(r.annual.total);

  // 상세 테이블
  renderDetailTable(r);

  // 차트
  updateFeeChart(r);
}

function buildBreakdownHTML(...rows) {
  return rows
    .filter(Boolean)
    .map(row => `
      <div class="breakdown-row">
        <span class="label">${row.label} <small style="color:#9ca3af">(${row.sub})</small></span>
        <span class="value">${row.value}</span>
      </div>`)
    .join('');
}

function renderDetailTable(r) {
  const rows = r.model.items.map(item => ({
    name: item.name,
    unit: fmt(item.fee),
    cases: r.cases,
    monthly: item.fee * r.cases,
    annual: item.fee * r.cases * r.months,
    note: r.modelKey === 'inner_mon' && item.name.includes('유선모니터링') ? '2차 대체' : '',
  }));

  if (r.monthly.monitoring > 0) {
    rows.push({
      name: '유선모니터링 (추가)',
      unit: fmt(FEE.monitoring),
      cases: r.cases,
      monthly: FEE.monitoring * r.cases,
      annual: FEE.monitoring * r.cases * r.months,
      note: '',
    });
  }

  if (r.monthly.assistant > 0) {
    rows.push({
      name: '보조인력 활동비',
      unit: fmt(FEE.assistant),
      cases: r.cases,
      monthly: FEE.assistant * r.cases,
      annual: FEE.assistant * r.cases * r.months,
      note: '1·2차 합산',
    });
  }

  $detailBreakdown.innerHTML = `
    <h4><i class="fas fa-list-alt"></i> 항목별 상세 내역</h4>
    <table class="detail-table">
      <thead>
        <tr>
          <th>항목</th>
          <th>단가</th>
          <th>환자 수</th>
          <th>월간 합계</th>
          <th>연간 합계</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map(row => `
          <tr>
            <td>${row.name}${row.note ? ` <span class="note-badge">${row.note}</span>` : ''}</td>
            <td class="amount-col">${row.unit}</td>
            <td class="amount-col">${row.cases}명</td>
            <td class="amount-col">${fmt(row.monthly)}</td>
            <td class="amount-col">${fmt(row.annual)}</td>
          </tr>
        `).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="3"><strong>합 계</strong></td>
          <td class="amount-col"><strong>${fmt(r.monthly.total)}</strong></td>
          <td class="amount-col"><strong>${fmt(r.annual.total)}</strong></td>
        </tr>
      </tfoot>
    </table>
  `;
}

// ========================
// 시뮬레이터 차트 (Chart.js)
// ========================
let feeChart = null;

function updateFeeChart(r) {
  const ctx = document.getElementById('fee-chart').getContext('2d');

  const labels        = [];
  const monthlyData   = [];

  for (let m = 1; m <= r.months; m++) {
    labels.push(`${m}월`);
    monthlyData.push(r.monthly.total);
  }

  const annualCumulative = monthlyData.map((_, i) => r.monthly.total * (i + 1));

  if (feeChart) feeChart.destroy();

  feeChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          type: 'bar',
          label: '월간 수가',
          data: monthlyData,
          backgroundColor: 'rgba(59,111,212,0.75)',
          borderRadius: 5,
          borderSkipped: false,
          yAxisID: 'y',
        },
        {
          type: 'line',
          label: '누적 연간 수가',
          data: annualCumulative,
          borderColor: '#0d6f56',
          backgroundColor: 'rgba(13,111,86,0.08)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointBackgroundColor: '#0d6f56',
          borderWidth: 2,
          yAxisID: 'y1',
        },
      ],
    },
    options: {
      responsive: true,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top', labels: { font: { family: 'Noto Sans KR', size: 12 } } },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.y.toLocaleString('ko-KR')}원`,
          },
        },
        title: {
          display: true,
          text: '월별 수가 및 누적 연간 수가',
          font: { family: 'Noto Sans KR', size: 13, weight: '600' },
          color: '#374151',
        },
      },
      scales: {
        y: {
          type: 'linear',
          position: 'left',
          ticks: {
            callback: v => (v / 10000).toFixed(0) + '만',
            font: { family: 'Noto Sans KR', size: 11 },
          },
          grid: { color: '#f3f4f6' },
          title: { display: true, text: '월간 수가', font: { size: 11 } },
        },
        y1: {
          type: 'linear',
          position: 'right',
          ticks: {
            callback: v => (v / 10000).toFixed(0) + '만',
            font: { family: 'Noto Sans KR', size: 11 },
          },
          grid: { drawOnChartArea: false },
          title: { display: true, text: '누적 수가', font: { size: 11 } },
        },
        x: {
          ticks: { font: { family: 'Noto Sans KR', size: 11 } },
          grid: { display: false },
        },
      },
    },
  });
}

// ========================
// 비교 테이블 & 차트
// ========================
let compareChart = null;

function renderCompare(cases) {
  // 비교: 내방형은 2차 내방 / 2차 유선 두 가지 모두 표시
  const rows = [
    { cls: 'row-visit1',   model: MODELS.visit1    },
    { cls: 'row-visit2',   model: MODELS.visit2    },
    { cls: 'row-inner',    model: MODELS.inner     },
    { cls: 'row-inner-mon',model: MODELS.inner_mon },
  ];

  $compareTbody.innerHTML = rows.map(({ cls, model }) => {
    const base     = model.baseFee * cases;
    const withMon  = base + FEE.monitoring * cases;
    const withAsst = base + FEE.assistant  * cases;
    const maxTotal = base + (FEE.monitoring + FEE.assistant) * cases;

    // 내방형 유선모니터링 대체 모델은 추가 유선모니터링 열 표시 다르게
    const isInnerMon = model.id === 'inner_mon';

    return `
      <tr class="${cls}">
        <td>
          ${model.label}
          ${isInnerMon ? '<span class="note-badge ml4">2차 대체</span>' : ''}
        </td>
        <td>${fmt(model.baseFee)}</td>
        <td>${fmt(base)}</td>
        <td>${isInnerMon ? '<span style="color:#9ca3af;font-size:.82rem">포함됨</span>' : fmt(withMon)}</td>
        <td>${fmt(withAsst)}</td>
        <td class="max-col">${isInnerMon ? fmt(base + FEE.assistant * cases) : fmt(maxTotal)}</td>
      </tr>
    `;
  }).join('');

  updateCompareChart(cases);
}

function updateCompareChart(cases) {
  const ctx = document.getElementById('compare-chart').getContext('2d');

  const modelList = [MODELS.visit1, MODELS.visit2, MODELS.inner, MODELS.inner_mon];
  const labels    = ['가정방문(1인)', '가정방문(2인)', '약국내방', '내방(2차유선대체)'];

  const baseData  = modelList.map(m => m.baseFee * cases);
  const asstData  = modelList.map(m => FEE.assistant * cases);
  // 내방 대체 모델은 유선모니터링이 이미 base에 포함되어 있으므로 추가분 0
  const monData   = modelList.map(m => m.id === 'inner_mon' ? 0 : FEE.monitoring * cases);

  if (compareChart) compareChart.destroy();

  compareChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: '기본 수가',
          data: baseData,
          backgroundColor: [
            'rgba(59,111,212,0.82)',
            'rgba(13,111,86,0.82)',
            'rgba(180,83,9,0.82)',
            'rgba(109,40,217,0.82)',
          ],
          borderRadius: 6,
          borderSkipped: false,
        },
        {
          label: '+ 유선모니터링 (추가)',
          data: monData,
          backgroundColor: 'rgba(109,40,217,0.40)',
          borderRadius: 4,
          borderSkipped: false,
        },
        {
          label: '+ 보조인력 활동비',
          data: asstData,
          backgroundColor: 'rgba(229,62,62,0.50)',
          borderRadius: 4,
          borderSkipped: false,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: 'top',
          labels: { font: { family: 'Noto Sans KR', size: 12 } },
        },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.y.toLocaleString('ko-KR')}원`,
          },
        },
        title: {
          display: true,
          text: `모델별 월간 수가 비교 (${cases}명 기준)`,
          font: { family: 'Noto Sans KR', size: 13, weight: '600' },
          color: '#374151',
        },
      },
      scales: {
        x: {
          stacked: true,
          ticks: { font: { family: 'Noto Sans KR', size: 11 } },
          grid: { display: false },
        },
        y: {
          stacked: true,
          ticks: {
            callback: v => (v / 10000).toFixed(0) + '만',
            font: { family: 'Noto Sans KR', size: 11 },
          },
          grid: { color: '#f3f4f6' },
        },
      },
    },
  });
}

// ========================
// 이벤트 바인딩
// ========================

function syncInputRange(input, range) {
  input.addEventListener('input', () => { range.value = input.value; });
  range.addEventListener('input', () => { input.value = range.value; });
}

syncInputRange($monthlyCases, $monthlyCasesRange);
syncInputRange($months, $monthsRange);

// 토글 텍스트
$incMonitoring.addEventListener('change', () => {
  $monitoringDesc.textContent = $incMonitoring.checked ? '포함' : '미포함';
  $monitoringDesc.style.color = $incMonitoring.checked ? 'var(--primary-dark)' : '';
});

$incAssistant.addEventListener('change', () => {
  $assistantDesc.textContent = $incAssistant.checked ? '포함' : '미포함';
  $assistantDesc.style.color = $incAssistant.checked ? 'var(--primary-dark)' : '';
});

// 내방형 2차 유선 대체 토글
if ($incInnerMon) {
  $incInnerMon.addEventListener('change', () => {
    const checked = $incInnerMon.checked;
    $innerMonDesc.textContent = checked ? '유선모니터링으로 대체' : '2차 내방 상담';
    $innerMonDesc.style.color = checked ? 'var(--inner-color)' : '';
    // 유선모니터링 추가 토글 숨김/표시
    updateInnerUI();
    // 체크 시 기존 유선모니터링 추가 옵션 해제
    if (checked && $incMonitoring.checked) {
      $incMonitoring.checked = false;
      $monitoringDesc.textContent = '미포함';
      $monitoringDesc.style.color = '';
    }
  });
}

// 모델 라디오 변경 시 UI 갱신
document.querySelectorAll('input[name="model"]').forEach(radio => {
  radio.addEventListener('change', () => {
    updateInnerUI();
    // 내방형 아닐 때 내방형 토글 초기화
    if (radio.value !== 'inner' && $incInnerMon) {
      $incInnerMon.checked = false;
      $innerMonDesc.textContent = '2차 내방 상담';
      $innerMonDesc.style.color = '';
    }
  });
});

// 계산 버튼
$btnCalculate.addEventListener('click', runCalculation);

function runCalculation() {
  const modelKey   = getSelectedModelKey();
  const cases      = parseInt($monthlyCases.value) || 10;
  const months     = parseInt($months.value)        || 12;
  // 내방형 2차 대체 모드에서는 유선모니터링 추가 불필요
  const monitoring = $incMonitoring.checked && modelKey !== 'inner_mon';
  const assistant  = $incAssistant.checked;

  const result = calculate({ modelKey, cases, months, monitoring, assistant });
  renderResult(result);

  $btnCalculate.innerHTML = '<i class="fas fa-check"></i> 계산 완료!';
  setTimeout(() => {
    $btnCalculate.innerHTML = '<i class="fas fa-calculator"></i> 수가 계산하기';
  }, 1500);
}

$btnCompare.addEventListener('click', () => {
  const cases = parseInt($compareCases.value) || 20;
  renderCompare(cases);
});

[$monthlyCases, $months].forEach(el => {
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter') runCalculation();
  });
});

// ========================
// 초기 실행
// ========================
window.addEventListener('DOMContentLoaded', () => {
  updateInnerUI();
  runCalculation();
  renderCompare(20);
});
