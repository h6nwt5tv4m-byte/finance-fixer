// Use the same account entry on pages and tools that load this shared navigation.
if (!document.querySelector('script[data-finance-account]')) {
  const account = document.createElement('script');
  account.src = new URL('account.js', document.currentScript.src).href;
  account.dataset.financeAccount = '';
  document.head.append(account);
}
// 방문 통계: 메뉴 코드와 따로 돈다(둘 중 하나가 실패해도 다른 쪽은 영향 없음). 내용은 /ga.js 한 곳.
try {
  if (document.documentElement.dataset.analytics !== 'off') {
    const g = document.createElement('script');
    g.async = true;
    g.src = 'https://finance-fixer.net/ga.js';
    document.head.appendChild(g);
  }
} catch (e) { /* 통계 실패는 메뉴에 영향 없음 */ }
(() => {
  const navigation = document.querySelector('header.top nav');
  const contact = navigation?.querySelector(':scope > a[href$="/#contact"], :scope > .nav-account-links');
  if (contact) {
    const english = document.documentElement.lang === 'en';
    for (const [href, label] of [
      ['https://board.finance-fixer.net/', english ? 'Community' : '자유게시판'],
      ['https://books.finance-fixer.net/', english ? 'Interactive fiction' : '참여형 웹소설'],
    ]) {
      if (navigation.querySelector(`:scope > a[href="${href}"]`)) continue;
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      contact.before(link);
    }
  }
  // 도구 메뉴: '도구'를 누르면 홈의 도구 섹션으로 이동하고, 마우스를 올리면 목록 패널이 열린다.
  // 키보드로 '도구'에 들어오면 패널을 열어 Tab으로 항목을 고를 수 있게 한다.
  const wrap = document.querySelector('.nav-drop');
  // 공통 메뉴를 쓰는 기존 페이지·서브도메인에도 학습 공간을 연결한다.
  // 자바스크립트가 꺼진 경우 '도구'가 가리키는 홈 목록에서 진입할 수 있다.
  const panel = wrap && wrap.querySelector('.drop');
  if (panel && !panel.querySelector('a[href$="/accounting-firms/"]')) {
    const link = document.createElement('a');
    link.href = 'https://finance-fixer.net/accounting-firms/';
    const label = document.createElement('b');
    label.textContent = document.documentElement.lang === 'en' ? 'Accounting firms' : '회계법인 비교';
    const description = document.createElement('span');
    description.textContent = document.documentElement.lang === 'en' ? 'Revenue and pension enrollment by firm (Korean)' : '법인별 매출과 국민연금 가입 변동';
    link.append(label, description);
    const audit = panel.querySelector('a[href$="/public-audit/"]');
    if (audit) audit.before(link);
    else (panel.querySelector('.drop-inner') || panel).append(link);
  }
  if (panel && !panel.querySelector('a[href="/bible/"], a[href="https://finance-fixer.net/bible/"]')) {
    const link = document.createElement('a');
    link.href = 'https://finance-fixer.net/bible/';
    const label = document.createElement('b'); label.textContent = '성경으로 영어 공부';
    const detail = document.createElement('span'); detail.textContent = 'BSB 영어와 개역한글을 한 절씩 함께 읽기';
    link.append(label, detail);
    const hanja = panel.querySelector('a[href="/hanja/"], a[href="https://finance-fixer.net/hanja/"]');
    if (hanja) hanja.after(link); else panel.append(link);
  }
  if (panel && !panel.querySelector('a[href="/bookworm/"], a[href="https://finance-fixer.net/bookworm/"]')) {
    const link = document.createElement('a');
    link.href = 'https://finance-fixer.net/bookworm/';
    const label = document.createElement('b');
    label.textContent = '북웜 고전 영어';
    const detail = document.createElement('span');
    detail.textContent = '고전소설 원문을 읽고 AI 낭독 듣기';
    link.append(label, detail);
    const bible = panel.querySelector('a[href="/bible/"], a[href="https://finance-fixer.net/bible/"]');
    if (bible) bible.after(link);
    else (panel.querySelector('.drop-inner') || panel).append(link);
  }
  if (panel && !panel.querySelector('a[href="/g2b/"], a[href="https://finance-fixer.net/g2b/"]')) {
    const link = document.createElement('a');
    link.href = 'https://finance-fixer.net/g2b/';
    const name = document.createElement('b');
    name.textContent = '나라장터 소기업 수주분석';
    const detail = document.createElement('span');
    detail.textContent = '회계용역의 업체별 낙찰 비중과 사업 이력';
    link.append(name, detail);
    const audit = panel.querySelector('a[href="/public-audit/"], a[href="https://finance-fixer.net/public-audit/"]');
    if (audit) audit.after(link);
    else (panel.querySelector('.drop-inner') || panel).append(link);
  }
  // 예전 정적 메뉴도 새 설명 페이지로 연결한다. 상대주소는 현재 호스트를 유지한다.
  // JS가 꺼져 있거나 옛 파일이 캐시에 남아도 /#db의 소개 링크로 들어갈 수 있다.
  try {
    wrap.querySelectorAll('a[href="/#db"], a[href="https://finance-fixer.net/#db"]').forEach((a) => {
      const old = a.getAttribute('href');
      a.setAttribute('href', old === '/#db' ? '/db/' : 'https://finance-fixer.net/db/');
      const detail = a.querySelector('span');
      if (detail) detail.textContent = '상담·검토에 쓰는 근거 자료와 활용 방식';
    });
  } catch (e) { /* 소개 링크 변환 실패는 기존 메뉴 동작에 영향 없음 */ }
  const btn = wrap.querySelector('.drop-btn');
  const set = (open) => { wrap.classList.toggle('open', open); btn.setAttribute('aria-expanded', open); };
  let t;
  let escaped = false;
  // 패널로 비스듬히 옮겨 가는 동안 닫히지 않게 잠깐 기다린다
  wrap.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { clearTimeout(t); set(true); } });
  wrap.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') t = setTimeout(() => set(false), 350); });
  btn.addEventListener('focus', () => { if (!escaped && btn.matches(':focus-visible')) set(true); });
  btn.addEventListener('click', () => set(false));
  wrap.addEventListener('focusout', (e) => { if (!wrap.contains(e.relatedTarget)) { set(false); escaped = false; } });
  document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) set(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && wrap.classList.contains('open')) { escaped = true; set(false); btn.focus(); }
  });
  wrap.querySelectorAll('.drop a').forEach((a) => a.addEventListener('click', () => set(false)));

  // 고정 헤더 높이만큼 앵커 위치를 내리고, 스크롤 위치에 맞는 탭을 표시한다
  const header = document.querySelector('.top');
  const fit = () => { document.documentElement.style.scrollPaddingTop = (header.offsetHeight + 16) + 'px'; };
  // 홈에서만: 탭의 #앵커가 이 페이지에 있으면 스크롤 위치에 맞춰 표시
  const path = location.pathname;
  const host = location.hostname;
  const mainSite = host === 'finance-fixer.net' || host === 'www.finance-fixer.net' || host === 'localhost' || host === '';
  const onHome = mainSite && (path === '/' || path === '/index.html' || /\/finance-fixer\/index\.html$/.test(path));
  const tabs = [...document.querySelectorAll('.top nav > a')]
    .map((a) => { const u = new URL(a.href, location.href); return { el: a, sec: onHome && u.hash ? document.getElementById(u.hash.slice(1)) : null }; })
    .concat([{ el: btn, sec: document.getElementById('tools') }])
    .filter((x) => x.sec);
  let raf = 0;
  const spy = () => {
    raf = 0;
    const line = header.offsetHeight + window.innerHeight * 0.25;
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    let cur = null;
    for (const x of tabs) {
      const top = x.sec.getBoundingClientRect().top;
      if (top <= line && (!cur || top > cur.sec.getBoundingClientRect().top)) cur = x;
    }
    if (atEnd) cur = tabs.reduce((m, x) => (!m || x.sec.offsetTop > m.sec.offsetTop ? x : m), null);
    tabs.forEach((x) => x.el.classList.toggle('active', x === cur));
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(spy); };
  if (onHome) addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', () => { fit(); if (onHome) queue(); });
  // 하위 페이지: 지금 페이지에 해당하는 탭을 표시
  if (!onHome) document.querySelectorAll('.top nav > a').forEach((a) => {
    const p = new URL(a.href, location.href).pathname;
    if (mainSite && new URL(a.href, location.href).hostname === host && p !== '/' && path.startsWith(p)) a.classList.add('active');
  });
  // 도구 하위 페이지와 도구 서브도메인(aptfee·gamsain·sangkwon·econ·jobs·jiwon)에서는 '도구'를 표시
  if (!onHome && (!mainSite || /^\/(oegam|rates|related-party|public-audit|accounting-firms|g2b|hanja|db|bible|bookworm)\//.test(path))) btn.classList.add('active');
  header.classList.add('stuck');
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(header);
  fit(); if (onHome) spy();
})();
