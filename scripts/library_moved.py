#!/usr/bin/env python3
"""성경·북웜·논어 읽기 화면은 library.finance-fixer.net 으로 옮겼다(2026-12-08).

이 저장소의 bible/ bookworm/ hanja/ 에는 옛 주소를 새 주소로 넘기는 '이동 안내'만 둔다.
  python3 scripts/library_moved.py --write   # 목록(library-moved.txt)대로 안내를 만든다
  python3 scripts/library_moved.py --check   # 배포 전 검사(워크플로가 돌린다)
검사는 세 폴더에 목록 밖의 파일이 있거나 안내와 다른 내용이 있으면 실패한다.
생성기나 옛 작업 사본이 옛 자리에 본문을 다시 올리는 것을 막기 위한 것이다.
검색 목록(robots.txt 가 가리키는 sitemap 전부)과 홈 메뉴에 읽을거리가 돌아오는 것도 막는다.
본문 정본과 생성 도구의 출력 위치는 library-site 저장소다.
"""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOST = "https://library.finance-fixer.net"
SECTIONS = ("bible", "bookworm", "hanja")
LIST = Path(__file__).with_name("library-moved.txt")
PAGES = 65   # 2026-12-08 에 옮긴 HTML 쪽수. 안내 파일과 목록의 줄이 함께 빠지는 것을 막는다.
# 책장(books)·읽기 사이트(library)로 가는 링크: 홈 맨 아래 '읽을거리' 하나까지만(내려도 된다).
SHELF_LINKS = {"index.html": 1}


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


def plain(target):
    """저장소 안에서 링크를 거치지 않는 보통 경로인지(링크를 따라 다른 파일을 덮어쓰지 않게)."""
    current = target
    while current != ROOT:
        if current.is_symlink():
            return False
        current = current.parent
    return True


def files(section):
    """그 폴더의 파일(저장소 기준 경로). git 이 무시하는 파일(.DS_Store 등)은 세지 않는다 — 배포 러너에는 추적 파일만 있다."""
    try:
        listed = subprocess.run(["git", "-C", str(ROOT), "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", section],
                                capture_output=True, check=True).stdout.decode("utf-8")
        return {name for name in listed.split("\0") if name}
    except (OSError, subprocess.CalledProcessError):
        folder = ROOT / section
        return {p.relative_to(ROOT).as_posix() for p in folder.rglob("*") if p.is_file() or p.is_symlink()} if folder.exists() else set()


def main():
    mode = sys.argv[1] if len(sys.argv) == 2 else ""
    if mode not in ("--write", "--check"):
        sys.exit(__doc__)
    paths = moved()
    if not paths or any(p.split("/")[0] not in SECTIONS or not p.endswith(".html") or ".." in p for p in paths):
        sys.exit("library-moved.txt 가 비었거나 세 폴더 밖의 경로가 들어 있습니다.")
    if len(paths) != PAGES or len(set(paths)) != PAGES:
        sys.exit(f"library-moved.txt 는 {PAGES}줄이어야 합니다(지금 {len(paths)}줄, 겹침 {len(paths) - len(set(paths))}줄).")
    if mode == "--write":
        linked = [path for path in paths if not plain(ROOT / path)]
        if linked:
            sys.exit("링크를 거치는 경로에는 쓰지 않습니다: " + ", ".join(linked[:5]))
        for path in paths:
            target = ROOT / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(page(path), encoding="utf-8")
        print(f"이동 안내 {len(paths)}쪽을 썼습니다.")
        return
    problems = []
    wanted = set(paths)
    for section in SECTIONS:
        for extra in sorted(files(section) - wanted)[:20]:
            problems.append(f"{extra}: 이동 안내 목록에 없는 파일(본문은 library-site 저장소에 둔다)")
    for path in paths:
        target = ROOT / path
        if target.is_symlink() or not target.is_file():
            problems.append(f"{path}: 이동 안내가 없음")
        elif target.read_text(encoding="utf-8") != page(path):
            problems.append(f"{path}: 이동 안내와 내용이 다름")
    # 검색엔진에 내는 주소 목록에는 옮긴 화면도, 책장·읽기 사이트도 올리지 않는다(robots.txt 가 가리키는 목록 전부).
    old = re.compile(r"finance-fixer\.net/(?:bible|bookworm|hanja)(?:/|<)|(?:books|library)\.finance-fixer\.net")
    robots = (ROOT / "robots.txt").read_text(encoding="utf-8")
    maps = {"sitemap.xml", "tools-sitemap.xml"} | set(re.findall(r"(?m)^Sitemap:\s*https://finance-fixer\.net/(\S+)", robots))
    for name in sorted(maps):
        if (ROOT / name).is_file() and old.search((ROOT / name).read_text(encoding="utf-8")):
            problems.append(f"{name}: 읽을거리 주소가 들어 있음")
    # 홈 메뉴·공용 메뉴·FAQ 틀·게시판 머리에는 읽을거리로 가는 링크를 다시 두지 않는다.
    # 링크·스크립트 주소만 센다. 메뉴를 '지우는' 코드의 선택자(a[href="…"])는 세지 않는다.
    link = re.compile(r"""(?<!\[)(?:href|src)=["'](?:(?:https?:)?//(?:www\.)?finance-fixer\.net)?/(?:bible|bookworm|hanja)/""", re.I)
    shelf = re.compile(r"""(?<!\[)(?:href|src)=["'](?:https?:)?//(?:books|library)\.finance-fixer\.net""", re.I)
    for name in ("index.html", "nav.js", "faq/build_faq.py", "board-service/templates/site_header.html"):
        text = (ROOT / name).read_text(encoding="utf-8")
        if link.search(text):
            problems.append(f"{name}: 옮긴 읽기 화면으로 가는 메뉴·스크립트가 들어 있음")
        count, allowed = len(shelf.findall(text)), SHELF_LINKS.get(name, 0)
        if count > allowed:
            problems.append(f"{name}: 책장·읽기 사이트로 가는 링크 {count}개(많아야 {allowed}개 — 홈 맨 아래 '읽을거리' 하나만)")
    for line in problems[:40]:
        print(line)
    if problems:
        sys.exit(f"옛 읽기 화면 자리 검사 실패 {len(problems)}건")
    print(f"이동 안내 {len(paths)}쪽 확인")


if __name__ == "__main__":
    main()
