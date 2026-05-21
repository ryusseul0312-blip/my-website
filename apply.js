/**
 * apply.js  –  신청 방법 안내 페이지 체크리스트 인터랙션
 */
document.addEventListener('DOMContentLoaded', () => {

  const checkboxes   = document.querySelectorAll('.checklist input[type="checkbox"]');
  const progressFill = document.getElementById('check-progress-fill');
  const progressText = document.getElementById('check-progress-text');
  const total        = checkboxes.length;

  // 로컬스토리지에서 저장된 상태 복원
  checkboxes.forEach((cb, i) => {
    const saved = localStorage.getItem(`apply-check-${i}`);
    if (saved === 'true') {
      cb.checked = true;
      cb.closest('label').classList.add('checked-item');
    }
  });

  updateProgress();

  checkboxes.forEach((cb, i) => {
    cb.addEventListener('change', () => {
      const label = cb.closest('label');
      if (cb.checked) {
        label.classList.add('checked-item');
      } else {
        label.classList.remove('checked-item');
      }
      localStorage.setItem(`apply-check-${i}`, cb.checked);
      updateProgress();
    });
  });

  function updateProgress() {
    const checked = [...checkboxes].filter(cb => cb.checked).length;
    const pct     = total > 0 ? Math.round((checked / total) * 100) : 0;

    if (progressFill) progressFill.style.width = pct + '%';
    if (progressText) progressText.textContent  = `${checked} / ${total}`;

    // 완료 시 색상 변경
    if (progressFill) {
      if (pct === 100) {
        progressFill.style.background = 'linear-gradient(90deg, #0d6f56, #065f46)';
      } else {
        progressFill.style.background = 'linear-gradient(90deg, #3b6fd4, #0d6f56)';
      }
    }

    // 완료 축하 메시지
    if (pct === 100 && checked === total) {
      showCompleteMessage();
    }
  }

  function showCompleteMessage() {
    // 이미 메시지가 있으면 스킵
    if (document.getElementById('complete-msg')) return;

    const section = document.querySelector('.checklist-section');
    if (!section) return;

    const msg = document.createElement('div');
    msg.id = 'complete-msg';
    msg.innerHTML = `
      <div style="
        margin-top: 16px;
        padding: 16px 20px;
        background: linear-gradient(90deg, #e6f7f3, #d1fae5);
        border: 1px solid #6ee7b7;
        border-radius: 10px;
        display: flex;
        align-items: center;
        gap: 12px;
        animation: slideInUp .4s ease;
      ">
        <span style="font-size:1.8rem">🎉</span>
        <div>
          <strong style="color:#065f46; font-size:.95rem;">모든 항목을 완료했습니다!</strong><br/>
          <span style="color:#047857; font-size:.85rem;">지역약사회에 서류를 제출하고 자문약사로 활동을 시작하세요.</span>
        </div>
      </div>`;
    section.appendChild(msg);
  }

  // 스무스 스크롤 (내부 앵커)
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const target = document.querySelector(a.getAttribute('href'));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

});
