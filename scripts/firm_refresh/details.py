"""Publish crawlable firm records from the same rows as the comparison table."""
from decimal import Decimal, ROUND_HALF_UP
from html import escape
from pathlib import Path
import re
from xml.etree import ElementTree as ET


BASE = "https://finance-fixer.net/accounting-firms/firm/"
DART = "https://dart.fss.or.kr/dsaf001/main.do?rcpNo="
PENSION = "https://www.data.go.kr/data/15083277/fileData.do"


def page(title, description, url, body):
    return f"""<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{escape(title)} | 재무해결사</title>
  <meta name="description" content="{escape(description)}">
  <link rel="canonical" href="{url}">
  <link rel="icon" href="/favicon.png">
  <link rel="stylesheet" href="/styles.css">
  <link rel="stylesheet" href="/accounting-firms/firms.css">
<link rel="stylesheet" href="/brand/library.css">
</head>
<body class="ff-public">
<header class="ff-bar">
  <a class="ff-wordmark" href="/">재무해결사</a>
  <nav aria-label="주요 메뉴"><a href="/about/">회사소개</a><a href="/services/">하는 일</a><a href="/people/">사람들</a><a href="/contact/">문의</a><a href="https://board.finance-fixer.net/resources">자료실</a></nav>
</header>
  <main class="firm-page detail-page">
    <nav class="crumbs" aria-label="현재 위치"><a href="/">재무해결사</a> › <a href="/accounting-firms/">회계법인 비교</a></nav>
    {body}
  </main>
  <script defer src="/ga.js"></script>
<footer class="ff-foot">
  <span>재무해결사</span>
  <nav aria-label="하단 메뉴"><a href="/services/">하는 일</a><a href="https://board.finance-fixer.net/">재무해결사 블로그</a>
    <a href="/privacy/">개인정보처리방침</a><a href="/terms/">이용약관</a>
    <a data-site-account href="https://board.finance-fixer.net/account">로그인</a></nav>
</footer>
<script defer src="/account.js"></script>
</body>
</html>
"""


def firm_page(row, first, last, observed):
    name = escape(row["name"])
    code, receipt = row["code"], row["receipt"]
    if not re.fullmatch(r"[0-9]{14}", receipt):
        raise ValueError(f"공시 접수번호 오류: {code}")
    months = row["months"]
    if months != len(observed) or any(month < first or month > last for month in observed):
        raise ValueError(f"관측월 불일치: {code}")
    observed_note = ""
    if 0 < months < 12:
        observed_note = "<p>실제 관측월 " + ", ".join(sorted(observed)) + "</p>"
    average = "미관측"
    if months:
        value = (Decimal(row["personMonths"]) / months).quantize(Decimal(".1"), rounding=ROUND_HALF_UP)
        average = f"{value:,}명"
    gained = f"{row['gained']:,}건" if months else "미관측"
    lost = f"{row['lost']:,}건" if months else "미관측"
    revenue = f"{row['revenue']:,}원"
    title = f"{row['name']} 매출과 국민연금 가입 변동"
    description = f"{row['name']}의 {row['end']} 결산 공시 매출은 {revenue}입니다. 국민연금 가입 변동과 공시 원문을 확인하세요."
    body = f"""<h1>{name} 매출과 국민연금 가입 변동</h1>
    <section><h2>공시 매출</h2>
      <p class="detail-value">{revenue}</p>
      <p>사업연도 {escape(row['start'])} ~ {escape(row['end'])} · 당기 영업수익</p>
      <p><a href="{DART}{receipt}">DART 사업보고서 원문</a></p>
    </section>
    <section><h2>국민연금 가입 변동</h2>
      <p>집계 기간 {first} ~ {last} · 자료가 확인된 달 {months}개월</p>{observed_note}
      <dl><dt>관측월 평균 가입자</dt><dd>{average}</dd><dt>신규취득 합계</dt><dd>{gained}</dd><dt>상실 합계</dt><dd>{lost}</dd></dl>
      <p>공개 사업장 기록을 합산했습니다. 상실에는 납부예외와 사업장 간 이동도 포함될 수 있습니다.</p>
      <p><a href="{PENSION}">국민연금공단 월별 자료</a> · <a href="../#sources">자료와 계산 기준</a></p>
    </section>
    <p><a href="./">전체 법인 목록</a></p>"""
    return page(title, description, BASE + code + ".html", body)


def write_details(site: Path, rows, first, last, observed_by_code):
    directory = site / "firm"
    directory.mkdir(exist_ok=True)
    files = set()
    links = []
    sitemap = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    ET.SubElement(ET.SubElement(sitemap, "url"), "loc").text = BASE
    for row in sorted(rows, key=lambda r: r["name"]):
        code = row["code"]
        if not re.fullmatch(r"[0-9]{8}", code) or code in files:
            raise ValueError(f"DART 법인코드 오류: {code}")
        files.add(code)
        filename = code + ".html"
        (directory / filename).write_text(firm_page(row, first, last, observed_by_code[code]), encoding="utf-8")
        links.append(f'<li><a href="{filename}">{escape(row["name"])}</a></li>')
        ET.SubElement(ET.SubElement(sitemap, "url"), "loc").text = BASE + filename
    if not files:
        raise ValueError("공개할 법인 자료가 없습니다")
    title = "회계법인별 매출과 국민연금 가입 변동 목록"
    body = f'<h1>{title}</h1><p>법인 {len(files)}곳 · 국민연금 자료 {first} ~ {last}</p>'
    body += '<ul class="firm-links">\n' + "\n".join(links) + "\n</ul>"
    (directory / "index.html").write_text(page(title, title, BASE, body), encoding="utf-8")
    ET.indent(sitemap)
    ET.ElementTree(sitemap).write(site / "sitemap.xml", encoding="utf-8", xml_declaration=True)
    for path in directory.glob("*.html"):
        if re.fullmatch(r"[0-9]{8}", path.stem) and path.stem not in files:
            path.unlink()
