// Previously shared home links now lead to independent pages. The links also work without JavaScript.
function openLegacySection() {
  let fragment;
  try { fragment = decodeURIComponent(location.hash.slice(1)); } catch { return; }
  const link = document.getElementById(fragment);
  if (!link || !link.closest('.legacy-links')) return;
  const target = new URL(link.href);
  const previous = document.referrer && new URL(document.referrer);
  const incoming = new URLSearchParams(location.search);
  if (incoming.get('v') === '20261212-people' && target.pathname === '/people/') {
    // The cached profile redirect always adds this marker. Some browsers omit its referrer.
    if (previous && previous.origin === target.origin && previous.pathname === '/people/' &&
        previous.searchParams.get('v') === 'office-pages') return;
    try {
      const now = Date.now();
      if (now - Number(sessionStorage.getItem('ff-legacy-profile-hop')) < 10000) return;
      sessionStorage.setItem('ff-legacy-profile-hop', String(now));
    } catch {
      // A manual link stays available without browser storage.
      return;
    }
  }
  for (const name of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id']) {
    if (incoming.has(name)) target.searchParams.set(name, incoming.get(name));
  }
  location.replace(target.href);
}
addEventListener('hashchange', openLegacySection);
openLegacySection();
