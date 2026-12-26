// Called only on the public homepage and its dedicated consultation bridge.
(() => {
  if (location.origin !== 'https://finance-fixer.net') return;
  const key = 'ff-consult-public-pages-v1';
  const board = 'https://board.finance-fixer.net';
  const minute = () => Math.floor(Date.now() / 60000);
  const office = /^\/(?:|(?:about|services|people|contact|db|oegam|audit-check|tax-check|house-tax-sim|corp-convert-sim|unlisted-stock-check|subsidy-risk-check|retire-pay-sim|rates|public-audit|privacy|terms|faq|accounting-firms(?:\/firm)?)\/|columns\/(?:grant-settlement|collective-buildings|apartment-reserve|jiphap-building-audit|first-external-audit-thresholds|burdened-gift-vs-direct-gift|multi-home-acquisition-tax-2026|mingan-wuitak-settlement-audit|private-university-audit-guide|vc-fund-audit-checklist|national-subsidy-verification-thresholds|local-public-entity-audit|corporate-conversion-breakeven|unlisted-stock-valuation-treasury|apt-audit-selection-guide|first-external-audit-preparation-timeline|nonprofit-welfare-audit-disclosure-guide|local-subsidy-settlement-audit-guide|corp-ceo-bonus-retirement-tax-limit|apt-long-term-repair-reserve-misc-income-audit|urban-redevelopment-housing-coop-audit|national-rnd-project-settlement-audit|corporate-rehab-simple-investigator-checklist|ceo-provisional-payment-deemed-interest-disallow|family-real-estate-low-price-transfer-tax|spouse-inheritance-deduction-deadline-cap-trap|integrated-employment-investment-tax-credit-2026|transfer-pricing-master-local-file-thresholds|subsidy-vat-input-tax-disallowance-apportionment)\/|faq\/[sw][0-9]{1,8}\.html|accounting-firms\/firm\/[0-9]{8}\.html)$/;
  function recent() {
    try {
      const items = JSON.parse(sessionStorage.getItem(key) || '[]');
      return items.filter(([path, at]) => office.test(path) && Number.isInteger(at) && at >= minute()-59 && at <= minute()).slice(-30);
    } catch { return []; }
  }
  if (window !== window.top) return;
  if (location.pathname === '/contact/apply/' || location.pathname === '/contact/apply/index.html') {
    const form = document.createElement('iframe');
    const url = new URL('/consultation?office=1', board);
    const query = new URLSearchParams(location.search);
    if (['naver_blog','board','linkedin'].includes(query.get('src'))) url.searchParams.set('src', query.get('src'));
    if (['기장·세무 신고','세무 상담','회계감사·검토','기타 문의'].includes(query.get('topic'))) url.searchParams.set('topic', query.get('topic'));
    const direct = new URL(url.href);
    direct.searchParams.delete('office');
    direct.searchParams.set('direct', '1');
    const directLink = document.getElementById('direct-form');
    if (directLink) directLink.href = direct.href;
    form.title = '상담 신청서';
    form.src = url.href;
    window.addEventListener('message', event => {
      if (event.origin === board && event.source === form.contentWindow && event.data === 'read-consult-pages') {
        form.contentWindow.postMessage({type:'consult-pages', pages:recent()}, board);
      }
    });
    document.body.append(form);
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
