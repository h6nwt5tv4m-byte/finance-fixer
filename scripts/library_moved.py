#!/usr/bin/env python3
"""성경·북웜·논어 읽기 화면은 library.finance-fixer.net 으로 옮겼다(2026-12-08).

이 저장소의 bible/ bookworm/ hanja/ 에는 옛 주소를 새 주소로 넘기는 '이동 안내'만 둔다.
  python3 scripts/library_moved.py --write   # 목록(library-moved.txt)대로 안내를 만든다
  python3 scripts/library_moved.py --check   # 배포 전 검사(워크플로가 돌린다)
검사는 세 폴더에 목록 밖의 파일이 있거나 안내와 다른 내용이 있으면 실패한다.
생성기나 옛 작업 사본이 옛 자리에 본문을 다시 올리는 것을 막기 위한 것이다.
본문 정본과 생성 도구의 출력 위치는 library-site 저장소다.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOST = "https://library.finance-fixer.net"
SECTIONS = ("bible", "bookworm", "hanja")
LIST = Path(__file__).with_name("library-moved.txt")


def moved():
    return [line.strip() for line in LIST.read_text(encoding="utf-8").splitlines() if line.strip()]


def page(path):
    url = HOST + "/" + (path[:-len("index.html")] if path.endswith("/index.html") else path)
    # 스크립트가 경로·쿼리·해시를 그대로 넘긴다. 스크립트가 꺼진 경우에만 고정 주소로 넘긴다.
    return (
        '<!doctype html><html lang="ko"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
        '<title>이야기 책장으로 옮겼습니다</title>\n'
        f'<link rel="canonical" href="{url}">\n'
        f"<script>location.replace('{HOST}' + location.pathname + location.search + location.hash);</script>\n"
        f'<noscript><meta http-equiv="refresh" content="0; url={url}"></noscript>\n'
        f'</head><body><p>이 페이지는 <a href="{url}">{url}</a> 로 옮겼습니다.</p></body></html>\n'
    )


def main():
    mode = sys.argv[1] if len(sys.argv) == 2 else ""
    if mode not in ("--write", "--check"):
        sys.exit(__doc__)
    paths = moved()
    if not paths or any(p.split("/")[0] not in SECTIONS or not p.endswith(".html") or ".." in p for p in paths):
        sys.exit("library-moved.txt 가 비었거나 세 폴더 밖의 경로가 들어 있습니다.")
    if mode == "--write":
        for path in paths:
            target = ROOT / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(page(path), encoding="utf-8")
        print(f"이동 안내 {len(paths)}쪽을 썼습니다.")
        return
    problems = []
    wanted = set(paths)
    for section in SECTIONS:
        folder = ROOT / section
        found = {p.relative_to(ROOT).as_posix() for p in folder.rglob("*") if p.is_file() or p.is_symlink()} if folder.exists() else set()
        for extra in sorted(found - wanted)[:20]:
            problems.append(f"{extra}: 이동 안내 목록에 없는 파일(본문은 library-site 저장소에 둔다)")
    for path in paths:
        target = ROOT / path
        if target.is_symlink() or not target.is_file():
            problems.append(f"{path}: 이동 안내가 없음")
        elif target.read_text(encoding="utf-8") != page(path):
            problems.append(f"{path}: 이동 안내와 내용이 다름")
    # 검색엔진에 내는 주소 목록과 홈 메뉴에는 옮긴 화면을 다시 올리지 않는다.
    old = re.compile(r"finance-fixer\.net/(?:bible|bookworm|hanja)(?:/|<)")
    for name in ("sitemap.xml", "tools-sitemap.xml"):
        if old.search((ROOT / name).read_text(encoding="utf-8")):
            problems.append(f"{name}: 옮긴 읽기 화면 주소가 들어 있음")
    link = re.compile(r'(?:href|src)="(?:https://(?:www\.)?finance-fixer\.net)?/(?:bible|bookworm|hanja)/')
    for name in ("index.html", "nav.js", "faq/build_faq.py", "board-service/templates/site_header.html"):
        if link.search((ROOT / name).read_text(encoding="utf-8")):
            problems.append(f"{name}: 옮긴 읽기 화면으로 가는 메뉴·스크립트가 들어 있음")
    for line in problems[:40]:
        print(line)
    if problems:
        sys.exit(f"옛 읽기 화면 자리 검사 실패 {len(problems)}건")
    print(f"이동 안내 {len(paths)}쪽 확인")


if __name__ == "__main__":
    main()
