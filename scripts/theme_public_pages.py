"""Apply the office navigation to the published copy, after all page generators."""
import re
import shutil
import sys
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[1]
# These hosts and machine-driven routes have their own publishing contracts.
SKIP = {"bible", "bookworm", "hanja", "go", "library-handover.html"}
RETIRED = ("insight", "g2b", "related-party", "guides/enaradoom")
HEADER = '''<header class="ff-bar">
  <a class="ff-wordmark" href="/">재무해결사</a>
  <nav aria-label="주요 메뉴"><a href="/people/">회계사 소개</a><a href="/#guide">상담 안내</a></nav>
</header>'''
FOOTER = '''<footer class="ff-foot">
  <span>재무해결사</span>
  <nav aria-label="하단 메뉴"><a href="/services/">전체 업무·자료</a><a href="https://board.finance-fixer.net/">재무해결사 블로그</a>
    <a href="/privacy/">개인정보처리방침</a><a href="/terms/">이용약관</a>
    <a data-site-account href="https://board.finance-fixer.net/account">로그인</a></nav>
</footer>'''
STYLE = '<link rel="stylesheet" href="/brand/site.css">'
OLD_SCRIPT = '<script src="/nav.js"></script>'
ACCOUNT = '<script defer src="/account.js"></script>'
ANALYTICS = '<script async src="/ga.js"></script>'


def decorate(html, path):
    if STYLE in html:
        return html
    if '<body>' not in html or '</head>' not in html or '</body>' not in html:
        raise ValueError(f"Expected a complete public page in {path}")
    html = html.replace('</head>', STYLE + '\n</head>', 1)
    html = html.replace('<body>', '<body class="ff-public">', 1)
    if path.parts[0] == 'en':
        # The English biography has its own anchor navigation and return links.
        return html
    if OLD_SCRIPT in html:
        html, count = re.subn(r'<header class="top">.*?</header>', lambda _: HEADER, html, count=1, flags=re.S)
        if count != 1:
            raise ValueError(f"Shared navigation missing in {path}")
        html = html.replace(OLD_SCRIPT, ANALYTICS)
    else:
        html = html.replace('<body class="ff-public">', '<body class="ff-public">\n' + HEADER, 1)
    return html.replace('</body>', FOOTER + '\n' + ACCOUNT + '\n</body>', 1)


def assemble(site):
    if site.resolve() == SOURCE or not (site / 'index.html').is_file():
        raise ValueError("Pass the assembled Pages artifact, not the checkout")
    for retired in RETIRED:
        if (site / retired).exists():
            raise ValueError(f"Retired path in the artifact: {retired}")
    fonts = SOURCE / 'board-service/static/fonts'
    for src, dest in [('gowun-batang-korean-400-normal.woff2', 'gowun-batang.woff2'),
                      ('gowun-batang-LICENSE.txt', 'gowun-batang-LICENSE.txt')]:
        shutil.copyfile(fonts / src, site / 'brand' / dest)
    count = 0
    for file in sorted(site.rglob('*.html')):
        path = file.relative_to(site)
        if path.parts[0] in SKIP or path.name.startswith('naver') and path.parent == Path('.'):
            continue
        original = file.read_text(encoding='utf-8')
        themed = decorate(original, path)
        if themed != original:
            file.write_text(themed, encoding='utf-8')
        count += 1
    print(f"{count} public pages styled")


if __name__ == '__main__':
    assemble(Path(sys.argv[1]))
