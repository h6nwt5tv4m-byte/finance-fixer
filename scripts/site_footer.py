"""Refresh checked-in company footers with --write, or verify Pages ships them byte-for-byte."""
import argparse
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
BOARD = ROOT / "board-service"
FOOTER = re.compile(r'<footer class="(?:ff-foot|site-footer)">.*?</footer>', re.DOTALL)
STYLESHEET = '<link rel="stylesheet" href="/brand/site-footer.css">'


def company_pages(root):
    pages = {}
    for path in root.rglob("*.html"):
        rel = path.relative_to(root)
        if rel.parts[0] == "board-service" or rel.as_posix() == "en/index.html":
            continue
        raw = path.read_bytes()
        # Independent profiles, reading redirects and domain verification files have no company shell.
        if b'<body class="ff-public' in raw or b'<footer class="site-footer">' in raw or b'<footer class="ff-foot">' in raw:
            pages[rel] = raw
    return pages


def sync(site, write):
    footer = (BOARD / "templates/site_footer.html").read_text().rstrip()
    css = (BOARD / "static/site-footer.css").read_bytes()
    target = site / "brand/site-footer.css"
    if not target.exists() or target.read_bytes() != css:
        if not write:
            raise ValueError(f"Stale footer stylesheet: {target}")
        target.write_bytes(css)

    pages = company_pages(site)
    if not write and site.resolve() != ROOT:
        expected = company_pages(ROOT)
        if pages != expected:
            changed = sorted(rel for rel in pages.keys() | expected.keys() if pages.get(rel) != expected.get(rel))
            raise ValueError(f"Pages artifact differs from source: {changed[0]}")

    for rel, raw in pages.items():
        html = raw.decode("utf-8")
        if len(FOOTER.findall(html)) != 1 or html.count("</head>") != 1:
            raise ValueError(f"Expected one company footer and head in {rel}")
        updated = FOOTER.sub(lambda _: footer, html)
        updated = updated.replace('<script defer src="/account.js"></script>\n', '')
        if STYLESHEET not in updated:
            updated = updated.replace("</head>", STYLESHEET + "\n</head>")
        if updated != html:
            if not write:
                raise ValueError(f"Stale company footer: {rel}")
            (site / rel).write_text(updated)
    if not pages:
        raise ValueError("No company pages found")
    print(f"Shared footer on {len(pages)} company pages")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", nargs="?", type=Path, default=ROOT)
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    sync(args.site, args.write)
