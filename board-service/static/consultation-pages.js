(() => {
  const option = document.querySelector('[name="share_pages"]');
  const field = document.querySelector('[name="visit_pages"]');
  const status = document.getElementById('visit-status');
  const origin = 'https://finance-fixer.net';
  let frame, timer, pending = false, waiting = false;
  function clear() {
    frame?.remove();
    frame = null;
    clearTimeout(timer);
    field.value = '';
    pending = false;
    status.textContent = '';
  }
  function finish(pages) {
    pending = false;
    clearTimeout(timer);
    frame?.remove();
    frame = null;
    field.value = JSON.stringify(pages);
    status.textContent = pages.length ? '공유할 페이지 ' + pages.length + '건' : '확인 가능한 경로가 없습니다. 그대로 신청할 수 있습니다.';
    if (waiting) { waiting = false; option.form.requestSubmit(); }
  }
  option.addEventListener('change', () => {
    clear();
    if (!option.checked) {
      if (waiting) { waiting = false; option.form.requestSubmit(); }
      return;
    }
    pending = true;
    status.textContent = '이 탭의 방문 경로 확인 중…';
    frame = document.createElement('iframe');
    frame.hidden = true;
    frame.title = '방문 경로 확인';
    frame.referrerPolicy = 'no-referrer';
    frame.src = origin + '/contact/visit-bridge.html';
    const active = frame;
    active.addEventListener('load', () => {
      if (option.checked && frame === active) active.contentWindow.postMessage('read-consult-pages', origin);
    });
    document.body.append(active);
    timer = setTimeout(() => finish([]), 2200);
  });
  window.addEventListener('message', event => {
    if (pending && option.checked && frame && event.origin === origin && event.source === frame.contentWindow &&
        event.data?.type === 'consult-pages' && Array.isArray(event.data.pages)) finish(event.data.pages.slice(-30));
  });
  option.form.addEventListener('submit', event => {
    if (option.checked && pending) { event.preventDefault(); waiting = true; }
    if (!option.checked) field.value = '';
  });
  window.addEventListener('pageshow', () => { waiting = false; option.checked = false; clear(); });
})();
