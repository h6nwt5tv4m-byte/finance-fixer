"""Insert the board's shared, script-free footer into the assembled Pages artifact."""
from pathlib import Path
import re
import shutil
import sys

BOARD = Path(__file__).resolve().parents[1] / "board-service"
FOOTER = re.compile(r'<footer class="(?:ff-foot|site-footer)">.*?</footer>', re.DOTALL)
STYLESHEET = '<link rel="stylesheet" href="/brand/site-footer.css">'
ACCOUNT_SCRIPT = '<script defer src="/account.js"></script>'


def assemble(site):
    footer = (BOARD / "templates/site_footer.html").read_text().rstrip()
    shutil.copyfile(BOARD / "static/site-footer.css", site / "brand/site-footer.css")
    count = 0
    for page in sorted(site.rglob("*.html")):
        html = page.read_text()
        # The personal English profile, reading redirects and verification files have no company navigation.
        if '<header class="ff-bar">' not in html and not FOOTER.search(html):
            continue
        if len(FOOTER.findall(html)) != 1 or html.count("</head>") != 1:
            raise ValueError(f"Expected one company footer and head in {page}")
        updated = FOOTER.sub(lambda _: footer, html).replace(ACCOUNT_SCRIPT, "")
        if STYLESHEET not in updated:
            updated = updated.replace("</head>", STYLESHEET + "\n</head>")
        if updated != html:
            page.write_text(updated)
        count += 1
    if not count:
        raise ValueError("No company pages found in the Pages artifact")
    print(f"Shared footer on {count} company pages")


if __name__ == "__main__":
    assemble(Path(sys.argv[1]))
