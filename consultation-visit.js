// Called only on the public homepage and its dedicated consultation bridge.
(() => {
  if (location.origin !== 'https://finance-fixer.net') return;
  const key = 'ff-consult-public-pages-v1';
  const board = 'https://board.finance-fixer.net';
  const minute = () => Math.floor(Date.now() / 60000);
  const office = /^\/(?:|(?:about|services|people|contact|db|oegam|rates|public-audit|en|privacy|terms|faq|accounting-firms)\/|columns\/(?:grant-settlement|collective-buildings|apartment-reserve)\/|faq\/[sw][0-9]{1,8}\.html|accounting-firms\/firm\/[0-9]{8}\.html)$/;
  function recent() {
    try {
      const items = JSON.parse(sessionStorage.getItem(key) || '[]');
      return items.filter(([path, at]) => office.test(path) && Number.isInteger(at) && at >= minute()-59 && at <= minute()).slice(-30);
    } catch { return []; }
  }
  if (window !== window.top) {
    if (location.pathname !== '/contact/visit-bridge.html') return;
    window.addEventListener('message', event => {
      if (event.origin === board && event.source === parent && event.data === 'read-consult-pages') {
        parent.postMessage({type:'consult-pages', pages:recent()}, board);
      }
    });
    return;
  }
  const path = location.pathname.replace(/\/index\.html$/, '/');
  if (!office.test(path) || window.__ffConsultVisit) return;
  window.__ffConsultVisit = true;
  function record() {
    try { sessionStorage.setItem(key, JSON.stringify([...recent(), [path, minute()]].slice(-30))); } catch {}
  }
  record();
  window.addEventListener('pageshow', event => { if (event.persisted) record(); });
})();
