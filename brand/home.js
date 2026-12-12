const cover = document.querySelector('.cover');
const photo = cover.querySelector('.cover-image');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let scheduled = false;
function paint() {
  const shift = Math.round(Math.min(cover.clientHeight, Math.max(0, scrollY)) * .55);
  photo.style.transform = motion.matches ? 'none' : 'translateY(' + shift + 'px)';
  scheduled = false;
}
function schedule() {
  if (!scheduled) { scheduled = true; requestAnimationFrame(paint); }
}
addEventListener('scroll', schedule, {passive: true});
addEventListener('resize', schedule);
if (motion.addEventListener) motion.addEventListener('change', schedule);
else if (motion.addListener) motion.addListener(schedule);
paint();

function showTopic(hash) {
  if (!['#guide', '#bookkeeping', '#audit'].includes(hash)) return;
  for (const item of document.querySelectorAll('.choices details')) item.open = '#' + item.id === hash;
}
function followFragment() {
  // The old profile URL uses a different fragment to avoid looping on cached homepages.
  if (location.hash === '#accountants' && document.getElementById('accountants')) {
    const home = new URL(location.href);
    if (home.searchParams.get('v') === '20261212-people') home.searchParams.delete('v');
    home.hash = 'people';
    history.replaceState(history.state, '', home.href);
  }
  const destination = document.querySelector('[data-old-section][id="' + CSS.escape(location.hash.slice(1)) + '"]');
  if (destination) {
    const next = new URL(destination.href);
    const query = new URLSearchParams(location.search);
    for (const name of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id']) {
      if (query.has(name)) next.searchParams.set(name, query.get(name));
    }
    location.replace(next.href);
    return;
  }
  showTopic(location.hash);
}
for (const link of document.querySelectorAll('.paths a')) {
  link.addEventListener('click', () => showTopic(link.hash));
}
// Native summary activation also chooses a consultation, including keyboard activation.
for (const summary of document.querySelectorAll('.choices summary')) {
  summary.addEventListener('click', () => {
    requestAnimationFrame(() => {
      const topic = summary.parentElement;
      if (topic.open) showTopic('#' + topic.id);
      const active = document.querySelector('.choices details[open]');
      history.replaceState(history.state, '', active ? '#' + active.id : '#guide');
    });
  });
}
addEventListener('hashchange', followFragment);
followFragment();
