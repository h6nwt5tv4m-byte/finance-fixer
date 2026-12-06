"""One-time import of the tax shorts and the column, and the YouTube player on those posts."""
from contextlib import closing
from datetime import datetime, timedelta, timezone
import hashlib
import html
import json
from pathlib import Path
import re
import sqlite3
import tempfile
import time
import unittest

import archive
from app import ORIGIN, create_app
from maintenance import backup
from storage import connect, initialize

SITE = Path(__file__).resolve().parent.parent
KST = timezone(timedelta(hours=9))
HELD = ("2qe6gIj1K28", "EZog7yo8bc4")            # 설명란 오류로 보류한 두 편
FRAME = "frame-src https://www.youtube-nocookie.com"


def dump(path):
    """Every row of every table, so a before/after comparison cannot miss a table."""
    with closing(sqlite3.connect(path)) as db:
        tables = [r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")]
        return {t: sorted(hashlib.sha256(repr(tuple(row)).encode()).hexdigest() for row in db.execute(f"SELECT * FROM {t}"))
                for t in tables}


class ArchiveTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "board.sqlite"
        initialize(self.path)
        self.sent = {}
        self.app = create_app(b"test-only", self.path, ["admin@example.com"], self.sent.__setitem__)
        self.app.testing = True
        self.guest = self.app.test_client()
        self.rows = archive.load()

    def get(self, client, url):
        return client.get(url, base_url=ORIGIN)

    def send(self, client, url, data):
        form = self.get(client, "/login").get_data(as_text=True)
        csrf = re.search(r'name="csrf" value="([^"]+)"', form)[1]
        return client.post(url, base_url=ORIGIN, headers={"Origin": ORIGIN, "CF-Connecting-IP": "192.0.2.1"},
                           data=dict(csrf=csrf, **data))

    def account(self, email):
        client = self.app.test_client()
        self.assertEqual(self.send(client, "/login/request", {"email": email}).status_code, 303)
        self.assertEqual(self.send(client, "/login/confirm", {"code": self.sent[email]}).status_code, 303)
        return client

    def sql(self, statement, args=()):
        with closing(connect(self.path)) as db:
            return db.execute(statement, args).fetchall()

    def legacy(self, email, table, **row):
        """Members wrote posts and comments until 2026-12-06; their rows stay in the database."""
        import secrets
        from mail_protocol import account_owner, address
        row = dict(id=secrets.token_hex(12), owner=account_owner(b"test-only", address(email)), created=int(time.time()), **row)
        with closing(connect(self.path)) as db:
            db.execute(f"INSERT INTO {table}({','.join(row)}) VALUES ({','.join('?' * len(row))})", tuple(row.values()))
        return row["id"]

    def short(self, video="ZYntMg6DL8g"):
        return archive.post_id("short-" + video)

    # ---- 합격 기준 4·6: 13편 + 칼럼 1편, 제목·문장 그대로, 날짜는 공개일 ----

    def test_fourteen_entries_match_the_home_page_and_the_column(self):
        # 서버의 릴리스 폴더에는 홈페이지 파일이 없다 — 있을 때만 원문과 대조한다.
        home = (SITE / "index.html").read_text(encoding="utf-8") if (SITE / "index.html").exists() else ""
        self.assertEqual(archive.bring(self.path), (14, 0))
        posts = {r["id"]: r for r in self.sql("SELECT * FROM posts WHERE owner='editorial'")}
        players = dict(self.sql("SELECT post,video FROM youtube"))
        self.assertEqual(len(players), 13)
        self.assertFalse(set(players.values()) & set(HELD))
        lede = "사업하면서 놓치기 쉬운 세금을 30초 안팎의 쇼츠로 정리했습니다. 근거 조문은 각 영상 설명란에 적었습니다."
        for pid, video in players.items():
            post = posts[pid]
            self.assertEqual(pid, self.short(video))
            if "const POOL" in home:                       # 홈에서 영상 칸을 뺀 뒤에는 원문이 없다
                self.assertIn(f"'{video}': '{post['title']}'", home)
                self.assertIn(lede, home)
            self.assertEqual(post["body"], lede)
            self.assertEqual(post["source_url"], "https://www.youtube.com/shorts/" + video)
            self.assertIsInstance(post["created"], int)
            day = datetime.fromtimestamp(post["created"], KST).date().isoformat()
            self.assertEqual(day, post["source_date"])
            self.assertTrue("2026-09-24" <= day <= "2026-10-09")
        column = posts[archive.post_id("column-collective-buildings")]
        self.assertEqual(column["title"], "두 번의 ‘자료 없음’ 끝에 나온 57건")
        source = SITE / "columns/collective-buildings/index.html"
        if source.exists():
            text = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", source.read_text(encoding="utf-8"))))
            for line in column["body"].split("\n\n"):     # 칼럼 문장은 한 글자도 바꾸지 않는다
                self.assertIn(line, text)
        lines = column["body"].split("\n\n")
        self.assertEqual(len(lines), 13)
        self.assertEqual(lines[:2], ["오피스텔·지식산업센터 관리 기록을 수도권 67곳에 물었다", "이형준 공인회계사 · 2026년 11월 25일"])   # 부제·작성자 줄도 원문 그대로
        self.assertEqual(column["source_url"], "https://finance-fixer.net/columns/collective-buildings/")
        self.assertEqual((column["source_date"], datetime.fromtimestamp(column["created"], KST).hour), ("2026-11-25", 14))
        self.assertNotIn(column["id"], players)

    def test_running_again_adds_nothing(self):
        archive.bring(self.path)
        before = dump(self.path)
        self.assertEqual(archive.bring(self.path), (0, 14))
        initialize(self.path)                              # 서비스가 다시 떠도 마찬가지
        self.assertEqual(dump(self.path), before)

    # ---- 합격 기준 7: 기존 글·댓글·회원 자료 불변 ----

    def test_existing_member_data_is_untouched(self):
        self.account("member@example.com")
        mine = self.legacy("member@example.com", "posts", title="회원 글", body="본문", private=0)
        self.account("other@example.com")
        self.legacy("other@example.com", "comments", post=mine, body="댓글")
        with closing(connect(self.path)) as db:
            db.execute("""INSERT INTO posts(id,owner,title,body,private,created,source_date,source_url)
                          VALUES ('50979288e2687104d1fceab5','admin-owner','드라마 〈아파트〉의 178억, 회계사는 어디부터 볼까?','본문',0,1795500000,NULL,
                                  'https://finance-fixer.net/columns/apartment-reserve/')""")
            db.execute("INSERT INTO posts(id,owner,title,body,private,created) VALUES ('secret0001','other-owner','비밀 글','본문',1,1795400000)")
            db.execute("INSERT INTO images(id,post,seq,width,height,size,created,data) VALUES ('img1',?,1,2,2,3,1,x'010203')", (mine,))
            db.execute("INSERT INTO videos(post,size,data) VALUES (?,4,x'00010203')", (mine,))
            db.execute("INSERT INTO blocked VALUES ('someone')")
            db.execute("INSERT INTO pinned VALUES (1,?)", (mine,))
        before = dump(self.path)
        self.assertTrue(before["sessions"] and before["comments"] and before["images"] and before["videos"])
        self.assertEqual(archive.bring(self.path), (14, 0))
        after = dump(self.path)
        for table in before:
            if table not in ("posts", "youtube", "seeded"):
                self.assertEqual(after[table], before[table], table)
        self.assertEqual(sorted(set(after["posts"]) & set(before["posts"])), before["posts"])     # 기존 글 행은 그대로
        self.assertEqual((len(after["posts"]) - len(before["posts"]), len(after["youtube"]),
                          len(after["seeded"]) - len(before["seeded"])), (14, 13, 14))
        self.assertEqual(len(self.sql("SELECT 1 FROM posts WHERE title LIKE '드라마 〈아파트〉%'")), 1)   # 178억 글은 하나로 유지

    def test_all_or_nothing(self):
        clash = self.rows[-1]
        with closing(connect(self.path)) as db:            # 마지막 항목의 글 번호가 이미 쓰이고 있는 상황
            db.execute("INSERT INTO posts(id,owner,title,body,private,created) VALUES (?,'x','t','b',0,1)", (clash[1],))
        before = dump(self.path)
        with self.assertRaises(sqlite3.IntegrityError):
            archive.bring(self.path)
        self.assertEqual(dump(self.path), before)          # 앞선 13건과 표식도 전부 취소

    def test_edited_hidden_and_deleted_entries_stay_that_way(self):
        archive.bring(self.path)
        edited, hidden, deleted = self.short("ZYntMg6DL8g"), self.short("dHcKolUioYY"), self.short("KSD3IdU6cRk")
        self.legacy("member@example.com", "comments", post=deleted, body="지워질 글의 댓글")
        with closing(connect(self.path)) as db:
            db.execute("UPDATE posts SET title='운영자가 고친 제목' WHERE id=?", (edited,))
            db.execute("UPDATE posts SET hidden=1 WHERE id=?", (hidden,))
            db.execute("DELETE FROM posts WHERE id=?", (deleted,))
        before = dump(self.path)
        self.assertEqual(archive.bring(self.path), (0, 14))
        initialize(self.path)
        self.assertEqual(dump(self.path), before)
        self.assertEqual(self.sql("SELECT 1 FROM posts WHERE id=?", (deleted,)), [])
        self.assertEqual(self.sql("SELECT 1 FROM youtube WHERE post=?", (deleted,)), [])           # 영상 연결도 글과 함께 사라진다

    def test_hidden_import_for_a_restored_copy_shows_nothing_to_strangers(self):
        reader_client = self.account("casual-reader@example.test")
        """복구본에서는 숨김으로 넣어, 그사이의 숨김·삭제를 대조하기 전에 공개되지 않게 한다."""
        self.assertEqual(archive.bring(self.path, hidden=True), (14, 0))
        self.assertEqual(self.sql("SELECT COUNT(*) FROM posts WHERE hidden=1")[0][0], 14)
        listing = "".join(self.get(reader_client, f"/?page={n}").get_data(as_text=True) for n in range(1, 4))
        self.assertNotIn("57건", listing)
        self.assertNotIn(">영상<", listing)
        gone = self.get(reader_client, f"/p/{self.short()}")
        self.assertEqual(gone.status_code, 404)
        self.assertNotIn("frame-src", gone.headers["Content-Security-Policy"])
        self.assertEqual(archive.bring(self.path), (0, 14))    # 숨김으로 넣은 뒤 다시 돌려도 공개로 바뀌지 않는다
        self.assertEqual(self.sql("SELECT COUNT(*) FROM posts WHERE hidden=1")[0][0], 14)

    def test_refuses_a_database_from_before_this_release(self):
        with closing(connect(self.path)) as db:
            db.execute("DROP TABLE youtube")
        before = dump(self.path)
        with self.assertRaises(RuntimeError):
            archive.bring(self.path)
        self.assertEqual(dump(self.path), before)

    def test_archive_file_rejects_bad_entries(self):
        good = json.loads((Path(archive.ROOT) / "archive.json").read_text(encoding="utf-8"))[0]
        for change in ({"youtube": "short"}, {"title": "가" * 101}, {"created": "2026-10-01T10:00:00"},
                       {"source_date": "2026-01-01"}, {"source_url": "http://example.com"}):
            bad = Path(self.tmp.name) / "bad.json"
            bad.write_text(json.dumps([dict(good, **change)]), encoding="utf-8")
            with self.assertRaises(ValueError):
                archive.load(bad)
        bad.write_text(json.dumps([good, good]), encoding="utf-8")
        with self.assertRaises(ValueError):
            archive.load(bad)

    # ---- 합격 기준 4: 글을 열면 그 자리에서 재생, 그 글에만 프레임 허용 ----

    def test_player_and_frame_permission_only_on_the_readable_video_post(self):
        reader_client = self.account("casual-reader@example.test")
        archive.bring(self.path)
        pid = self.short()
        page = self.get(reader_client, f"/p/{pid}")
        body = page.get_data(as_text=True)
        self.assertEqual(page.status_code, 200)
        self.assertIn('<iframe src="https://www.youtube-nocookie.com/embed/ZYntMg6DL8g"', body)
        self.assertIn('referrerpolicy="strict-origin-when-cross-origin"', body)
        self.assertIn("https://www.youtube.com/shorts/ZYntMg6DL8g", body)             # 유튜브 직접 링크도 남긴다
        self.assertIn("10월 부가세 신고 안 해도", body)
        self.assertTrue(page.headers["Content-Security-Policy"].endswith("; " + FRAME))
        self.assertIn("script-src 'none'", page.headers["Content-Security-Policy"])
        self.assertIn("no-store", page.headers["Cache-Control"])
        self.assertEqual(page.headers["CDN-Cache-Control"], "no-store")
        column = archive.post_id("column-collective-buildings")
        admin = self.account("admin@example.com")
        for client, url in ((reader_client, "/"), (reader_client, f"/p/{column}"), (reader_client, "/login"), (reader_client, "/p/none"),
                            (reader_client, f"/p/{pid}/video.mp4"), (admin, "/moderation"), (admin, "/write")):
            other = self.get(client, url)
            self.assertNotIn("frame-src", other.headers["Content-Security-Policy"], url)
            self.assertNotIn("<iframe", other.get_data(as_text=True), url)

    def test_hidden_video_post_gives_strangers_nothing(self):
        reader_client = self.account("casual-reader@example.test")
        archive.bring(self.path)
        pid = self.short()
        admin = self.account("admin@example.com")
        with closing(connect(self.path)) as db:
            db.execute("UPDATE posts SET hidden=1 WHERE id=?", (pid,))
        seen = self.get(admin, f"/p/{pid}")                # 운영자는 숨긴 글을 본다
        self.assertEqual(seen.status_code, 200)
        self.assertIn(FRAME, seen.headers["Content-Security-Policy"])
        gone = self.get(reader_client, f"/p/{pid}")           # 바로 이어서 같은 주소를 연 일반 회원
        self.assertEqual(gone.status_code, 404)
        self.assertNotIn("frame-src", gone.headers["Content-Security-Policy"])
        self.assertNotIn("ZYntMg6DL8g", gone.get_data(as_text=True))
        self.assertIn("no-store", gone.headers["Cache-Control"])
        listing = "".join(self.get(reader_client, f"/?page={n}").get_data(as_text=True) for n in range(1, 5))
        self.assertNotIn("10월 부가세 신고 안 해도", listing)

    def test_list_marks_video_posts_in_date_order(self):
        reader_client = self.account("casual-reader@example.test")
        archive.bring(self.path)
        pages = "".join(self.get(reader_client, f"/?page={n}").get_data(as_text=True) for n in range(1, 5))   # 38개 글, 쪽당 12개
        self.assertEqual(pages.count('<span class="reply-count">영상</span>'), 13)
        first = self.get(reader_client, "/").get_data(as_text=True)
        self.assertNotIn(">영상<", first.split("두 번의 ‘자료 없음’")[0])   # 최근 글 위에 영상이 몰려 올라오지 않는다
        order = [m for m in re.findall(r"<strong>([^<]+)</strong>", pages)]
        self.assertLess(order.index("두 번의 ‘자료 없음’ 끝에 나온 57건"), order.index("거래처 접대비 50만원, 대표 개인카드 전표만 있으면 회사 비용 0원"))
        self.assertLess(order.index("거래처 접대비 50만원, 대표 개인카드 전표만 있으면 회사 비용 0원"),
                        order.index("종소세 신고 까먹은 A씨, 세금 100만원에 무신고가산세만 20만원"))

    def test_backup_keeps_the_player_link(self):
        archive.bring(self.path)
        folder = Path(self.tmp.name) / "backups"
        backup(self.path, folder)
        copies = list(folder.glob("*.sqlite"))
        self.assertEqual(len(copies), 1)
        with closing(sqlite3.connect(copies[0])) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM youtube").fetchone()[0], 13)
            self.assertEqual(db.execute("SELECT video FROM youtube WHERE post=?", (self.short(),)).fetchone()[0], "ZYntMg6DL8g")


if __name__ == "__main__":
    unittest.main()
