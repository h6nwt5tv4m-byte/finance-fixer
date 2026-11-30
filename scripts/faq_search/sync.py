"""Reconcile the FAQ sitemap with the index actually served by GitHub Pages."""
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
import json
import re
import subprocess
import tempfile
import time
from xml.etree import ElementTree as ET

import requests


BASE = "https://finance-fixer.net"
ORIGIN = "https://github.com/h6nwt5tv4m-byte/finance-fixer.git"
SITEMAP = "faq/sitemap.xml"
NS = "http://www.sitemaps.org/schemas/sitemap/0.9"


class Articles(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = []

    def handle_starttag(self, tag, attrs):
        href = dict(attrs).get("href", "")
        if tag == "a" and re.fullmatch(r"/faq/[a-z0-9_-]+\.html", href) and href != "/faq/index.html":
            self.paths.append(href)


def parse_index(body):
    links = Articles()
    links.feed(body.decode("utf-8"))
    if not links.paths or len(set(links.paths)) != len(links.paths):
        raise ValueError("공개 FAQ 목록이 비었거나 주소가 중복됩니다")
    return sorted(links.paths)


def render(paths):
    xml = ET.Element("urlset", xmlns=NS)
    for path in paths:
        ET.SubElement(ET.SubElement(xml, "url"), "loc").text = BASE + path
    return ET.tostring(xml, encoding="utf-8", xml_declaration=True)


def get(path, params=None):
    response = requests.get(BASE + path, params=params, timeout=(10, 25))
    response.raise_for_status()
    if response.url.split("?", 1)[0] != BASE + path:
        raise ValueError("공개 주소가 리디렉션되었습니다: " + path)
    return response.content


def git(repo, *args):
    return subprocess.check_output(["git", "-C", str(repo), *args])


def sync():
    index = get("/faq/")
    paths = parse_index(index)
    target = render(paths)
    if get("/" + SITEMAP) == target:
        print(f"공개 FAQ {len(paths)}개와 사이트맵 일치", flush=True)
        return
    with tempfile.TemporaryDirectory() as tmp:
        repo = Path(tmp)
        git(repo, "init", "-q")
        git(repo, "remote", "add", "origin", ORIGIN)
        git(repo, "fetch", "--depth=1", "--filter=blob:none", "origin", "main")
        git(repo, "sparse-checkout", "set", "--no-cone", "/faq/index.html", "/" + SITEMAP)
        git(repo, "checkout", "--detach", "-q", "FETCH_HEAD")
        head = git(repo, "rev-parse", "HEAD").decode().strip()
        if (repo / "faq/index.html").read_bytes() != index:
            raise ValueError("운영 FAQ 목록과 최신 main의 배포 시점이 다릅니다")
        current = (repo / SITEMAP).read_bytes()
        if current != target:
            # Compare the exact live bytes of every newly listed article against the same commit.
            previous = {node.text for node in ET.fromstring(current).findall("{*}url/{*}loc")}
            added = [p for p in paths if BASE + p not in previous]
            expected = {p: git(repo, "show", "HEAD:" + p.lstrip("/")) for p in added}
            def check(path):
                if get(path, {"release": head}) != expected[path]:
                    raise ValueError("새 글의 운영 본문과 main 불일치: " + path)
            with ThreadPoolExecutor(max_workers=4) as pool:
                list(pool.map(check, added))
            (repo / SITEMAP).write_bytes(target)
            git(repo, "add", "--", SITEMAP)
            git(repo, "-c", "user.name=재무해결사 검색 목록", "-c", "user.email=faq-search@users.noreply.github.com",
                "commit", "-qm", "운영에 공개된 세금 FAQ 검색 목록 갱신")
            git(repo, "-c", "credential.helper=", "-c", "credential.helper=!/opt/homebrew/bin/gh auth git-credential",
                "push", "origin", "HEAD:refs/heads/main")
        else:
            if get("/" + SITEMAP, {"release": head}) == target:
                print(f"공개 FAQ {len(paths)}개 반영 확인 {head}", flush=True)
                return
            # A previous push may have succeeded while its Pages build failed.
            if git(repo, "ls-remote", "origin", "refs/heads/main").decode().split()[0] != head:
                raise RuntimeError("다른 배포가 시작되어 다음 회차에 다시 확인합니다")
            builds = "repos/h6nwt5tv4m-byte/finance-fixer/pages/builds"
            latest = json.loads(subprocess.check_output(["gh", "api", builds + "/latest"]))
            if latest.get("status") not in ("queued", "building"):
                subprocess.run(["gh", "api", "-X", "POST", builds], check=True, stdout=subprocess.DEVNULL)
        release = git(repo, "rev-parse", "HEAD").decode().strip()
        for attempt in range(25):
            if get("/" + SITEMAP, {"release": release, "check": attempt}) == target:
                print(f"공개 FAQ {len(paths)}개 반영 확인 {release}", flush=True)
                return
            if attempt < 24:
                time.sleep(12)
        raise RuntimeError("운영 사이트맵 반영 대기 중")


if __name__ == "__main__":
    sync()
