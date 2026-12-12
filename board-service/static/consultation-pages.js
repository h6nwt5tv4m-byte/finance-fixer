(() => {
  const option = document.querySelector('[name="share_pages"]');
  const field = document.querySelector('[name="visit_pages"]');
  const status = document.getElementById('visit-status');
  const origin = 'https://finance-fixer.net';
  let records = [];
  let timer, pending = false, waiting = false;
  function clear() {
    clearTimeout(timer);
    records = [];
    field.value = '';
    pending = false;
    status.textContent = '';
  }
  function finish(pages) {
    pending = false;
    clearTimeout(timer);
    records = pages;
    field.value = '';
    status.textContent = pages.length ? '공유할 페이지 ' + pages.length + '건' : '확인 가능한 경로가 없습니다. 그대로 신청할 수 있습니다.';
    if (waiting) { waiting = false; option.form.requestSubmit(); }
  }
  if (window !== parent) {
    for (const el of document.querySelectorAll('form, a[href]')) el.target = '_top';
  }
  option.addEventListener('change', () => {
    clear();
    if (!option.checked) {
      if (waiting) { waiting = false; option.form.requestSubmit(); }
      return;
    }
    pending = true;
    status.textContent = '이 탭의 방문 경로 확인 중…';
    if (window === parent) { finish([]); return; }
    parent.postMessage('read-consult-pages', origin);
    timer = setTimeout(() => finish([]), 2200);
  });
  window.addEventListener('message', event => {
    if (option.checked && window !== parent && event.origin === origin && event.source === parent &&
        event.data?.type === 'consult-pages' && Array.isArray(event.data.pages)) finish(event.data.pages.slice(-30));
  });
  option.form.addEventListener('submit', event => {
    if (option.checked && pending) { event.preventDefault(); waiting = true; }
    const minute = Math.floor(Date.now()/60000);
    const ages = records.map(([path, at]) => [path, minute-at]).filter(([,age]) => Number.isInteger(age) && age>=0 && age<60);
    field.value = option.checked ? JSON.stringify(ages) : '';
  });
  option.checked = false;
  window.addEventListener('pageshow', event => {
    if (event.persisted) { waiting = false; option.checked = false; clear(); }
  });
})();
