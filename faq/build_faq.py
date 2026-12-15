#!/usr/bin/env python3
"""세금 FAQ 정적 페이지 생성 — faq/data/*.json → faq/index.html + faq/<id>.html.

답변 JSON은 faq-pipeline(answer.py)이 회계사DB 검색으로 만든다. 이 스크립트는 사람이 승인한 JSON(파일이 data/에
있으면 승인된 것)만 페이지로 바꾼다. 판단·추천 문구는 넣지 않고, 작성 기준일과 [미확인] 표시를 그대로 둔다.

사용: python3 faq/build_faq.py   (레포 루트에서)
"""
from __future__ import annotations

import html
import json
import re
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
BASE = "https://finance-fixer.net/faq/"

HEAD = """<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{title} | 재무해결사 세금 FAQ</title>
  <meta name="description" content="{desc}" />
  <meta name="theme-color" content="#1c3b2e" />
  <link rel="icon" type="image/png" href="/favicon.png" />
  <link rel="canonical" href="{canonical}" />
  <meta property="og:title" content="{title}" />
  <meta property="og:description" content="{desc}" />
  <meta property="og:type" content="article" />
  <meta property="og:locale" content="ko_KR" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=IBM+Plex+Sans+KR:wght@300;400;500&display=swap" rel="stylesheet" />
  <style>
    :root {{ --paper:#f4f1ea; --paper-deep:#ece7dc; --ink:#1a1a17; --ink-soft:#4a4940; --ink-faint:#68645a; --green:#1c3b2e; --brass:#a8843f; --line:#d8d2c4; --warm:#9a3b26;
      --font-display:"Gowun Batang","Apple SD Gothic Neo",serif; --font-sans:"IBM Plex Sans KR","Apple SD Gothic Neo",system-ui,sans-serif; --measure:38rem; --gutter:clamp(1rem,5vw,3rem); }}
    * {{ margin:0; padding:0; box-sizing:border-box; }}
    body {{ font-family:var(--font-sans); font-weight:300; font-size:1rem; line-height:1.8; color:var(--ink); background:var(--paper); -webkit-font-smoothing:antialiased; word-break:keep-all; overflow-wrap:anywhere; }}
    a {{ color:var(--green); text-decoration:none; border-bottom:1px solid transparent; }} a:hover {{ border-bottom-color:var(--brass); }}
    .wrap {{ max-width:var(--measure); margin:0 auto; padding:0 var(--gutter); }}
    h1 {{ font-family:var(--font-display); font-weight:400; font-size:clamp(1.625rem,5vw,2.25rem); line-height:1.4; margin-top:1.5rem; }}
    h2 {{ font-family:var(--font-display); font-weight:400; font-size:1.25rem; color:var(--green); margin:2.5rem 0 .75rem; }}
    .muted {{ color:var(--ink-faint); font-size:.875rem; }} .crumb {{ font-size:.875rem; color:var(--ink-faint); }} .crumb a {{ color:inherit; }}
    .q {{ margin-top:1rem; padding:1rem 1.25rem; background:var(--paper-deep); border-radius:4px; color:var(--ink-soft); }}
    .answer p {{ margin:0 0 1.1rem; }} .answer .unverified {{ color:var(--warm); font-size:.8125rem; }}
    .refs {{ list-style:none; display:grid; gap:.4rem; font-size:.9375rem; }} .refs li span {{ color:var(--ink-faint); }}
    .caveats {{ padding-left:1.25rem; display:grid; gap:.4rem; }}
    .tag {{ display:inline-block; font-size:.75rem; padding:.05rem .5rem; background:var(--paper-deep); color:var(--ink-soft); border-radius:3px; margin-right:.3rem; }}
    .list {{ list-style:none; border-top:1px solid var(--line); }} .list li {{ padding:.9rem 0; border-bottom:1px solid var(--line); }} .list li a {{ color:var(--ink); font-size:1.0313rem; }} .list li a:hover {{ color:var(--green); }}
    .chips {{ display:flex; flex-wrap:wrap; gap:.5rem; margin:1rem 0 1.5rem; }} .chip {{ font-size:.8125rem; padding:.25rem .7rem; border:1px solid var(--line); border-radius:999px; color:var(--ink-soft); cursor:pointer; background:none; font-family:inherit; }} .chip.on {{ background:var(--green); border-color:var(--green); color:var(--paper); }}
    .note {{ margin-top:3rem; padding-top:1.5rem; border-top:1px solid var(--line); color:var(--ink-soft); font-size:.875rem; }}
    .foot {{ margin-top:3rem; padding:1.5rem 0 3rem; border-top:1px solid var(--line); display:flex; justify-content:space-between; gap:1rem; flex-wrap:wrap; font-size:.8125rem; color:var(--ink-faint); }} .foot a {{ color:inherit; }}
    .search {{ width:100%; font:inherit; font-size:1rem; padding:.7rem .9rem; background:#fbf9f4; border:1px solid var(--line); border-radius:4px; color:var(--ink); margin-top:1.25rem; }}
  </style>
  <link rel="stylesheet" href="/nav.css" />
<link rel="stylesheet" href="/brand/library.css">
<link rel="stylesheet" href="/brand/site-footer.css">
</head>
<body class="ff-public">
  <header class="ff-bar">
  <a class="ff-wordmark" href="/">재무해결사</a>
  <nav aria-label="주요 메뉴"><a href="/about/">회사소개</a><a href="/services/">하는 일</a><a href="/people/">사람들</a><a href="/contact/">문의</a><a href="https://board.finance-fixer.net/resources">자료실</a></nav>
</header>
  <div class="wrap">
    <main>
"""
SITE_FOOTER = (ROOT.parent / "board-service/templates/site_footer.html").read_text().rstrip()
FOOT = """    </main>
    <footer class="foot"><span>© 2026 재무해결사</span><span>법령 원문 기준 · 자문 아님</span><span><a href="https://finance-fixer.net/">finance-fixer.net</a></span></footer>
  </div>
<script async src="/ga.js"></script>
""" + SITE_FOOTER + """
</body>
</html>
"""
DISCLAIMER = ("이 답은 질문 시점의 법령과 공개 자료를 기준으로 쓴 일반 정보이며, 개별 사실관계에 따라 결론이 달라집니다. "
              "[미확인] 표시는 조문으로 확정하지 못한 부분입니다. 세무 신고나 거래 결정에는 반드시 전문가 확인이 필요합니다. "
              "오류를 발견하시면 <a href=\"mailto:info@finance-fixer.net\">info@finance-fixer.net</a>으로 알려 주세요.")


def esc(s) -> str:
    return html.escape(str(s or ""))


def para(text: str) -> str:
    out = []
    for p in re.split(r"\n\s*\n", (text or "").strip()):
        p = esc(p.strip()).replace("\n", "<br />")
        p = p.replace("[미확인]", '<span class="unverified">[미확인]</span>')
        out.append(f"<p>{p}</p>")
    return "\n".join(out)


# 같은 세목이 이름만 달라 필터 칩이 갈라지지 않게 한 이름으로 모은다.
SEMOK_ALIAS = {"양도소득세": "양도세", "상속·증여": "증여·상속", "증여세": "증여·상속", "상속세": "증여·상속", "종부세": "종합부동산세", "부가세": "부가가치세"}


def semok(item: dict) -> str:
    s = item.get("semok") or "기타"
    return SEMOK_ALIAS.get(s, s)


def source_label(item: dict) -> str:
    """질문 출처. W*=지식iN·카페 주간 수집, src=synth=회계사DB 보강 질문, 그 외=부동산 세금 오픈채팅."""
    if item.get("src") == "synth":
        return ""
    if item["id"].startswith("W"):
        return "네이버 지식iN·카카오 카페"
    return "부동산 세금 오픈채팅"


def slug(item: dict) -> str:
    return item["id"].lower()


# 제목이 바뀌거나 새 자료로 교체될 때 다른 글에 안내가 붙지 않게 원제도 확인한다.
# 원제, 상담 전에 정리할 항목, 함께 읽을 글, 선택적인 검색 제목·요약.
GUIDES = {
    "s039": ("개인 간 빌려준 돈의 이자, 세금 신고하나요?", "빌려준 시기와 이자를 받은 시기, 원천징수 여부", "w26101218 s042"),
    "s028": ("양도세, 기한 내 못 내면 늦출 수 있나요?", "양도일과 신고 여부, 납부기한과 남은 세액", "w26100804 s005",
              "양도소득세 납부기한을 넘기면? 분납·기한 연장·미납 가산세", "양도세 납부가 늦어질 때 분납과 납부기한 연장은 어떻게 다를까요? 신고와 납부를 구분하고 미납 가산세를 예시로 살펴봅니다."),
    "s023": ("임대사업자 사망 시 상속인이 승계하나요?", "임대주택의 등록 유형과 상속인 간 협의 상황", "s002 w26100810"),
    "s024": ("토허제 아파트 지분, 형제에게 팔면 실거주 필요?", "주택 소재 시군구와 지분 비율, 매매 예정 시기", "w26100808 s043"),
    "w26101210": ("가족 명의 차·승용차, 경비와 부가세 공제 되나요?", "차량 명의와 차종, 업무에 사용하는 방식", "w26121407 w26111614"),
    "w26101211": ("일용직 소득도 종합소득세 신고해야 하나요?", "근무 기간과 다른 소득의 종류", "w26100811 w26100813",
                  "일용직 근로자도 5월 종합소득세 신고를 해야 하나요?", "일당만 받은 경우와 다른 소득이 있는 경우를 나눠 일용직 소득의 신고 여부를 살펴봅니다."),
    "s005": ("분양권 취득 후 기존 집, 언제 팔아야 비과세?", "분양권과 기존 주택을 취득한 순서, 입주 일정", "w26100804 w26111603"),
    "s034": ("오피스텔 증여, 세무서가 통장도 보나요?", "오피스텔 취득 시기와 자금 출처, 증여 계획", "s035 s044"),
    "w26100812": ("건물 신축 시 부가세 조기환급 되나요?", "건물 용도와 공사 대금 지급 일정", "w26102603 w26101910"),
    "w26100811": ("일용직·근로자·프리랜서 세금 차이는?", "실제 근무 방식과 대금 지급 주기", "w26101211 w26100813",
                  "일용직과 프리랜서, 일반 근로자는 세금 신고가 어떻게 다른가요?", "급여나 일당을 받을 때 떼는 세금부터 연말정산과 종합소득세 신고까지, 일하는 형태에 따라 비교합니다."),
    "s26101202": ("보조금으로 산 자산, 부가세 공제 후 반납?", "지원사업 종류와 구입한 자산, 부가세 정산 상황", "s26112302 s26102601"),
    "w26101205": ("법인사업자는 어떤 세금을 언제 내나요?", "법인 결산월과 직원 급여 지급 여부", "w26101204 w26100813"),
    "s038": ("세입자 주민번호로 낸 세금계산서, 고쳐야 하나요?", "세금계산서 발급일과 임차인의 사업자등록 시기", "w26101215 w26102612",
             "세입자 주민등록번호로 발급한 세금계산서, 수정해야 하나요?", "임차인의 사업자등록 시기와 세금계산서 발급 시점을 기준으로 수정세금계산서가 필요한지 살펴봅니다."),
    "s041": ("타인에게 받은 1천만원도 공제되나요?", "돈을 준 사람과의 관계와 받은 시기", "s042 s035"),
    "s018": ("2017.8.2 전 원조합원, 거주 없이 비과세?", "주택 취득일과 정비사업 진행 단계, 거주 기간", "s019 w26100804"),
    "w26100816": ("전세사기 피해주택 취득, 취득세 감면되나요?", "피해자 결정 여부와 주택 취득 방식, 취득 시기", "w26110917"),
    "s035": ("현금 여러 번 받으면 마지막 입금일로 신고?", "증여자와의 관계 및 입금 횟수와 시기", "w26120705 w26100809"),
    "s043": ("재개발 상속주택 4형제 매도 시 양도세는?", "상속일과 지분 비율, 재개발 진행 단계", "s009 w26113005"),
    "s042": ("지인에게 받고 안 갚은 돈, 세금은?", "처음 돈을 받은 경위와 상환 약정 여부", "s041 s039"),
    "s002": ("등록임대 4년 후 중도말소해도 혜택 있나요?", "임대 등록일과 주택 유형, 말소 사유", "s012 s26101904"),
    "w26101215": ("사업자등록 정정, 홈택스로 어떻게 하나요?", "개인사업자 또는 법인 여부와 변경하려는 항목", "w26101203 w26101204",
                  "사업자등록 정정, 개인사업자 대표자 변경도 홈택스로 되나요?", "대표자 변경과 상호·주소·업종 변경을 구분하고, 개인사업자와 법인의 정정 절차가 어떻게 다른지 살펴봅니다."),
    "s033": ("베트남 회사 월급, 한국에 신고하나요?", "국내외 체류 기간과 급여 지급 국가, 해외 납세 여부", "w26110212"),
    "s014": ("1주택자 전세 놓으면 간주임대료 내나요?", "보유 주택 수와 임대 기간, 보증금 규모", "w26102612 s012"),
    "s012": ("임대빌라 먼저 팔면 거주주택 비과세될까?", "주택별 취득 시기와 거주 기간, 매도 순서", "s002 w26100804"),
    "w26100813": ("일용직 원천징수와 4대보험은?", "고용 기간과 월 근무 일수, 일당 지급 방식", "w26100811 w26101211"),
    "s044": ("증여받은 주택 취득세, 양도 시 경비 되나요?", "증여받은 시기와 취득세 납부 내역, 매도 계획", "s034 s028"),
    "w26100810": ("상속세 홈택스 셀프 신고, 얼마 내나요?", "상속 개시일과 재산 종류, 채무 여부", "s26121501 w26111608 w26110204"),
    "s26121501": ("상속재산 분할 전 상속세 신고는?", "상속 개시일과 재산 종류, 분할 협의 진행 상황", "w26100810 w26110204"),
    "w26100804": ("1주택 비과세, 몇 년 보유·거주해야 하나요?", "취득 시기와 실제 거주 기간, 매도 일정", "s005 s018"),
}


def display_title(item):
    guide = GUIDES.get(slug(item))
    if guide and guide[0] == item["title"] and len(guide) == 5:
        return guide[3]
    return item["title"]


def guidance(item, titles):
    guide = GUIDES.get(slug(item))
    if not guide or guide[0] != item["title"]:
        return ""
    links = "".join(f'<li><a href="/faq/{key}.html">{esc(titles[key])}</a></li>'
                    for key in guide[2].split() if key in titles)
    related = f'<h2>함께 읽을 질문</h2><ul class="caveats">{links}</ul>' if links else ""
    return (f'<aside class="note" aria-label="세무 상담 안내"><h2 style="margin-top:0">내 상황에 맞는 답이 필요하신가요?</h2>'
            f'<p>{esc(guide[1])} 등을 알려주시면 상담에 도움이 됩니다.</p>'
            '<p class="muted">주민등록번호나 계좌번호는 적지 마세요.</p>'
            '<a style="display:inline-block;margin-top:1rem;padding:.7rem 1.25rem;background:#194536;color:white;border-radius:.4rem" '
            'href="/contact/apply/?topic=세무%20상담">세무 상담 신청하기</a></aside>' + related)


def page(item: dict, titles: dict) -> str:
    title = item.get("title") or item.get("question", "")[:30]
    desc = (item.get("answer") or "").split("\n")[0][:150]
    guide = GUIDES.get(slug(item))
    if guide and guide[0] == title and len(guide) == 5:
        title, desc = guide[3:]
    body = [HEAD.format(title=esc(title), desc=esc(desc), canonical=BASE + slug(item) + ".html")]
    body.append(f'<div class="crumb"><a href="/faq/">세금 FAQ</a> › {esc(semok(item))}</div>')
    body.append(f"<h1>{esc(title)}</h1>")
    body.append('<p class="muted">' + " ".join(f'<span class="tag">{esc(t)}</span>' for t in item.get("tags") or [])
                + f' 기준일 {esc(item.get("basis_date") or item.get("generated"))}'
                + (f' · 확신도 {esc(item["confidence"])}' if item.get("confidence") else "") + "</p>")
    body.append(f'<div class="q">{esc(item.get("question"))}</div>')
    body.append(f'<div class="answer" style="margin-top:1.5rem">{para(item.get("answer"))}</div>')
    if item.get("refs"):
        body.append("<h2>근거</h2><ul class=\"refs\">")
        for r in item["refs"]:
            body.append(f"<li>{esc(r.get('law'))} {esc(r.get('article'))} <span>{esc(r.get('note'))}</span></li>")
        body.append("</ul>")
    if item.get("caveats"):
        body.append("<h2>달라지는 경우</h2><ul class=\"caveats\">" + "".join(f"<li>{esc(c)}</li>" for c in item["caveats"]) + "</ul>")
    if item.get("n_asked") and source_label(item):
        body.append(f'<p class="muted" style="margin-top:2rem">같은 주제의 질문이 {source_label(item)}에서 {int(item["n_asked"])}번 나왔습니다. 질문은 요지만 옮기고 질문자 정보는 담지 않습니다.</p>')
    panel = guidance(item, titles)
    if panel:
        body.append(panel)
        body.append(f'<div class="note"><p>{DISCLAIMER}</p></div>')
    else:
        body.append(f'<div class="note"><p>{DISCLAIMER}</p><p style="margin-top:.75rem">상담이 필요하시면 <a href="https://finance-fixer.net/contact/#contact">재무해결사</a>로 연락 주세요.</p></div>')
    body.append(FOOT)
    return "\n".join(body)


# 목록 페이지 나누기(11-02): 한 번에 10개, 검색·세목 결과 안에서 1페이지부터. 상태 정본=주소(?s=&q=&p=).
# JS가 없거나 중간에 실패하면 143개 전부 보인다. 스타일은 목록 페이지에만(상세 페이지 HEAD 공용이라 넣지 않음).
INDEX_STYLE = """<style>
  #count { margin-bottom:.5rem; } #count:focus { outline:none; }
  #empty { padding:1.5rem 0; color:var(--ink-soft); }
  .pager { display:flex; flex-wrap:wrap; justify-content:center; gap:.25rem; margin-top:1.5rem; }
  .pager button { min-width:2rem; height:2rem; padding:0 .5rem; font:inherit; font-size:.875rem; line-height:1; color:var(--ink-soft); background:none; border:1px solid var(--line); border-radius:4px; cursor:pointer; }
  .pager button:hover:not(:disabled) { border-color:var(--brass); }
  .pager button:focus-visible { outline:2px solid var(--brass); outline-offset:2px; }
  .pager button[aria-current] { background:var(--green); border-color:var(--green); color:var(--paper); }
  .pager button:disabled { opacity:.35; cursor:default; }
  .pager .gap { min-width:1rem; line-height:2rem; text-align:center; color:var(--ink-faint); }
</style>"""

INDEX_SCRIPT = """<script>
(() => {
  const q = document.getElementById('q'), chips = document.getElementById('chips'), list = document.getElementById('list');
  const count = document.getElementById('count'), empty = document.getElementById('empty'), pager = document.getElementById('pager');
  if (!q || !chips || !list || !count || !empty || !pager) return;
  const items = [...list.querySelectorAll('li')], PER = 10;
  const semoks = new Set([...chips.querySelectorAll('.chip')].map((c) => c.dataset.s));
  const norm = (t) => (t || '').toLowerCase().replace(/\\s+/g, '');
  const st = { s: '', k: '', p: 1 };
  const fromURL = () => {
    const u = new URLSearchParams(location.search);
    const s = u.get('s') || '';
    st.s = semoks.has(s) ? s : '';
    st.k = (u.get('q') || '').slice(0, 100);
    const p = Number(u.get('p'));
    st.p = Number.isInteger(p) && p >= 1 ? p : 1;
  };
  const toURL = () => {
    try {
      const u = new URLSearchParams();
      // 유입 꼬리표(utm_*)는 주소에 그대로 둔다 — 방문 통계가 읽는다
      new URLSearchParams(location.search).forEach((v, k) => { if (k.startsWith('utm_')) u.append(k, v); });
      if (st.s) u.set('s', st.s);
      if (st.k) u.set('q', st.k);
      if (st.p > 1) u.set('p', String(st.p));
      const qs = u.toString();
      history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    } catch (e) { /* 주소 갱신 실패는 화면에 영향 없음 */ }
  };
  const showAll = () => {
    items.forEach((li) => { li.style.display = ''; });
    count.textContent = ''; empty.hidden = true; pager.hidden = true; pager.textContent = '';
  };
  // 현재 페이지 양옆 번호 개수(sib): 1 … 5 6 7 … 15
  const pageList = (p, pages, sib) => {
    const lo = Math.max(2, p - sib), hi = Math.min(pages - 1, p + sib), out = [1];
    if (lo === 3) out.push(2); else if (lo > 3) out.push('…');
    for (let i = lo; i <= hi; i++) out.push(i);
    if (hi === pages - 2) out.push(pages - 1); else if (hi < pages - 2) out.push('…');
    if (pages > 1) out.push(pages);
    return out;
  };
  const button = (label, page, aria, current, disabled) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.dataset.p = String(page); b.setAttribute('aria-label', aria);
    if (current) b.setAttribute('aria-current', 'page');
    if (disabled) b.disabled = true;
    return b;
  };
  const render = (moved) => {
    try {
      const k = norm(st.k);
      const matched = items.filter((li) => (!st.s || li.dataset.s === st.s) && (!k || norm(li.dataset.t).includes(k)));
      const n = matched.length, pages = Math.max(1, Math.ceil(n / PER));
      if (st.p > pages) st.p = pages;
      const from = (st.p - 1) * PER, show = new Set(matched.slice(from, from + PER));
      items.forEach((li) => { li.style.display = show.has(li) ? '' : 'none'; });
      count.textContent = n ? n + '건 중 ' + (from + 1) + '–' + Math.min(from + PER, n) : '0건';
      empty.hidden = n > 0;
      pager.hidden = pages <= 1;
      pager.replaceChildren();
      // 한 줄에 들어갈 때까지 번호를 줄인다(화면 폭·글자 크기 모두 반영). 끝까지 안 되면 ‹ 7 / 15 ›
      if (pages > 1) for (const sib of [2, 1, 0, -1]) {
        const frag = document.createDocumentFragment();
        frag.append(button('‹', st.p - 1, '이전 페이지', false, st.p === 1));
        if (sib < 0) { const c = document.createElement('span'); c.className = 'gap'; c.textContent = st.p + ' / ' + pages; frag.append(c); }
        else for (const x of pageList(st.p, pages, sib)) {
          if (x === '…') { const g = document.createElement('span'); g.className = 'gap'; g.textContent = '…'; g.setAttribute('aria-hidden', 'true'); frag.append(g); }
          else frag.append(button(String(x), x, x + '페이지', x === st.p, false));
        }
        frag.append(button('›', st.p + 1, '다음 페이지', false, st.p === pages));
        pager.replaceChildren(frag);
        const k = pager.children;
        if (k[0].offsetTop === k[k.length - 1].offsetTop) break;
      }
      if (q.value !== st.k) q.value = st.k;
      chips.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c.dataset.s === st.s));
      toURL();
      if (moved) { q.scrollIntoView({ block: 'start' }); count.focus({ preventScroll: true }); }
    } catch (e) { showAll(); }
  };
  q.addEventListener('input', () => { st.k = q.value.slice(0, 100); st.p = 1; render(false); });
  chips.addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; st.s = b.dataset.s; st.p = 1; render(false); });
  pager.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; st.p = Number(b.dataset.p); render(true); });
  let w = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; render(false); } });
  // 글꼴이 늦게 받아져 글자 폭이 바뀌면 번호 줄을 다시 잰다
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => render(false)).catch(() => {});
  // 뒤로 가기(bfcache)로 돌아오면 주소 기준으로 다시 그린다
  addEventListener('pageshow', (e) => { if (e.persisted) { fromURL(); render(false); } });
  fromURL(); render(false);
})();
</script>"""


def index(items: list[dict]) -> str:
    semoks = sorted({semok(i) for i in items})
    body = [HEAD.format(title="세금 FAQ", desc="오픈채팅·지식iN·카페에서 실제로 많이 나온 세금 질문에 법령 원문을 찾아 답했습니다. 양도세·취득세·증여상속·임대사업자.", canonical=BASE)]
    body.append("<h1>자주 묻는 세금 질문,<br />조문을 찾아 답했습니다.</h1>")
    body.append(f'<p class="muted" style="margin-top:1rem">부동산 세금 오픈채팅과 네이버 지식iN·카카오 카페에서 실제로 나온 질문 가운데 많이 묻는 것부터. 답은 회계사DB(법령·해석례)를 검색해 쓰고 근거 조문을 붙였습니다. {len(items)}건 · 갱신 {date.today().isoformat()}</p>')
    body.append('<input class="search" id="q" type="search" autocomplete="off" placeholder="질문 검색 (예: 일시적 2주택, 상생임대)" aria-label="검색" />')
    body.append('<div class="chips" id="chips"><button class="chip on" data-s="">전체</button>' + "".join(f'<button class="chip" data-s="{esc(s)}">{esc(s)}</button>' for s in semoks) + "</div>")
    body.append('<p class="muted" id="count" aria-live="polite" tabindex="-1"></p>')
    body.append('<ul class="list" id="list">')
    for i in sorted(items, key=lambda x: (-(x.get("n_asked") or 0), x["id"])):
        body.append(f'<li data-s="{esc(semok(i))}" data-t="{esc((i.get("title") or "") + (" " + display_title(i) if display_title(i) != i["title"] else "") + " " + (i.get("question") or "") + " " + " ".join(i.get("tags") or []))}">'
                    f'<a href="/faq/{slug(i)}.html">{esc(display_title(i))}</a><div class="muted">{esc(semok(i))} · {esc(i.get("topic") or "")}</div></li>')
    body.append("</ul>")
    body.append('<p id="empty" hidden>찾는 질문이 없습니다. 다른 말로 검색하거나 세목을 \'전체\'로 바꿔 보세요.</p>')
    body.append('<nav class="pager" id="pager" aria-label="목록 페이지" hidden></nav>')
    body.append(INDEX_STYLE)
    body.append(f'<div class="note"><p>{DISCLAIMER}</p></div>')
    body.append(INDEX_SCRIPT)
    body.append(FOOT)
    return "\n".join(body)


def main() -> int:
    items = []
    for p in sorted(DATA.glob("*.json")):
        it = json.loads(p.read_text(encoding="utf-8"))
        if not it.get("answer") or not it.get("title"):
            continue
        items.append(it)
    for p in ROOT.glob("*.html"):
        p.unlink()
    titles = {slug(it): display_title(it) for it in items}
    for it in items:
        (ROOT / f"{slug(it)}.html").write_text(page(it, titles), encoding="utf-8")
    (ROOT / "index.html").write_text(index(items), encoding="utf-8")
    print(f"faq pages: {len(items)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
