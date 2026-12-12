(() => {
  const option = document.querySelector('[name="share_pages"]');
  const field = document.querySelector('[name="visit_pages"]');
  const status = document.getElementById('visit-status');
  const origin = 'https://finance-fixer.net';
  const form = option.form;
  const touched = form.contains(document.activeElement) || form.elements.email.value || form.elements.note.value ||
    form.elements.consent.checked || option.checked || performance.now() > 1200 ||
    [...form.elements.topic.options].some((o,i) => o.selected !== (o.defaultSelected || (i === 0 && !form.elements.topic.value)));
  if (window === parent && !touched && form.dataset.officeStart === 'yes') {
    const office = new URL('/contact/apply/', origin);
    for (const name of ['src','topic']) {
      const value = option.form.elements.namedItem(name)?.value;
      if (value) office.searchParams.set(name, value);
    }
    location.replace(office.href);
    return;
  }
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
    if (waiting) resume();
  }
  function resume() {
    waiting = false;
    if (option.form.requestSubmit) option.form.requestSubmit();
    else if (option.form.checkValidity()) {
      prepareFields();
      HTMLFormElement.prototype.submit.call(option.form);
    }
  }
  option.addEventListener('change', () => {
    clear();
    if (!option.checked) {
      if (waiting) resume();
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
  function prepareFields() {
    const minute = Math.floor(Date.now()/60000);
    const ages = records.map(([path, at]) => [path, minute-at]).filter(([,age]) => Number.isInteger(age) && age>=0 && age<60);
    field.value = option.checked ? JSON.stringify(ages) : '';
  }
  option.form.addEventListener('submit', event => {
    if (option.checked && pending) { event.preventDefault(); waiting = true; }
    prepareFields();
  });
  option.checked = false;
  window.addEventListener('pageshow', event => {
    if (event.persisted) { waiting = false; option.checked = false; clear(); }
  });
})();
