// Previously shared home links now lead to independent pages. The links also work without JavaScript.
function openLegacySection() {
  let fragment;
  try { fragment = decodeURIComponent(location.hash.slice(1)); } catch { return; }
  const link = document.getElementById(fragment);
  if (!link || !link.closest('.legacy-links')) return;
  const target = new URL(link.href);
  const previous = document.referrer && new URL(document.referrer);
  const incoming = new URLSearchParams(location.search);
  if (incoming.get('v') === '20261212-people' && previous && previous.origin === target.origin && previous.pathname === '/people/' &&
      previous.searchParams.get('v') === 'office-pages' && target.pathname === '/people/') return;
  for (const name of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id']) {
    if (incoming.has(name)) target.searchParams.set(name, incoming.get(name));
  }
  location.replace(target.href);
}
addEventListener('hashchange', openLegacySection);
openLegacySection();
