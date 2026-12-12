"""Use the board's host-only session for first-party site pages and book bookmarks."""
import hmac
from pathlib import Path
import re
import time
from urllib.parse import parse_qs, unquote, urlencode, urlsplit

from flask import abort, jsonify, request, send_from_directory

from storage import write

HOME = {"https://finance-fixer.net", "https://www.finance-fixer.net"}
# The reading pages moved to their own host. The old pages stay allowed while open tabs remain.
LIBRARY = "https://library.finance-fixer.net"
READER = HOME | {LIBRARY}
TOOLS = {f"https://{name}.finance-fixer.net" for name in
         ("aptfee", "bench", "econ", "gamsain", "jiwon", "jobs", "sangkwon")}
SITE = HOME | TOOLS | {LIBRARY}
OZ_SCENES = (6, 6, 6, 5, 7, 5, 6, 7, 5, 7, 13, 13, 4, 7, 10, 3, 4, 4, 4, 5, 3, 3, 4, 1)
BOOK_SCENES = {"oz": OZ_SCENES, "holmes": (25, 26, 20, 28, 21, 27, 23, 28, 24, 23, 28, 29)}


def return_page(value):
    if not value or len(value) > 2048 or "\\" in value or any(ord(c) < 32 for c in value):
        return None
    try:
        url = urlsplit(value)
    except ValueError:
        return None
    origin = f"{url.scheme}://{url.netloc}"
    if origin not in SITE or url.path.startswith("//"):
        return None
    # Public tools may put searches in their query strings. Retain only the reading intent.
    query = "?read=1" if url.query == "read=1" and url.path.startswith("/bookworm/") else ""
    home = origin in HOME
    if home and url.path == "/public-audit/":
        values = parse_qs(url.query)
        kept = {key: values[key][0] for key, pattern in (("year", r"[0-9]{4}"), ("id", r"[A-Z]-[A-Z0-9]{1,24}"))
                if key in values and re.fullmatch(pattern, values[key][0])}
        query = "?" + urlencode(kept) if kept else ""
    scene = url.path.startswith("/bookworm/") and re.fullmatch(r"scene-\d{1,2}", url.fragment)
    landing = url.path.removesuffix("index.html") if url.path.endswith("/index.html") else url.path
    section_id = unquote(url.fragment)
    section = ((landing == "/" and section_id in {"services", "method", "people", "tools", "contact", "videos", "db", "guide", "audit", "bookkeeping"})
               or (landing == "/contact/" and section_id in {"contact", "audit", "bookkeeping"})
               or (landing == "/services/" and section_id in {"services", "method", "tools", "videos", "db"}))
    # Home sections stay a home-only exception. A reading scene returns on either reader host.
    fragment = "#" + section_id if home and section else ""
    if origin in READER and scene:
        fragment = "#" + url.fragment
    return f"https://{url.netloc}{url.path or '/'}{query}{fragment}"


def bookworm_shelf(target):
    """The scene-free shelf of the reader host that a book page belongs to, else None."""
    if not target:
        return None
    url = urlsplit(target)
    origin = f"{url.scheme}://{url.netloc}"
    if origin not in READER or not url.path.startswith("/bookworm/"):
        return None
    return (LIBRARY if origin == LIBRARY else "https://finance-fixer.net") + "/bookworm/"


def install(app, db, viewer, label, digest, token):
    app.config.setdefault("BOOKWORM_MEDIA", "/opt/finance-board/media/bookworm")

    @app.after_request
    def site_headers(response):
        if request.endpoint in {"site_session", "book_position"}:
            origin = request.headers.get("Origin", "")
            bookmark = request.endpoint == "book_position"
            allowed = READER if bookmark else SITE
            response.vary.add("Origin")
            response.vary.add("Cookie")
            if origin in allowed:
                response.headers["Access-Control-Allow-Origin"] = origin
                response.headers["Access-Control-Allow-Credentials"] = "true"
                if request.method == "OPTIONS":
                    response.headers["Access-Control-Allow-Methods"] = "GET, PUT" if bookmark else "GET"
                    response.headers["Access-Control-Allow-Headers"] = "Content-Type, X-Bookworm-CSRF"
        if request.endpoint == "book_audio" and response.status_code in (200, 206, 304):
            for name in ("Cache-Control", "CDN-Cache-Control", "Cloudflare-CDN-Cache-Control"):
                response.headers[name] = "public, max-age=31536000, immutable, no-transform"
        return response

    @app.get("/site/session")
    def site_session():
        if request.headers.get("Origin") not in SITE:
            abort(403)
        uid = viewer()
        return jsonify(label=label(uid) if uid else None)

    @app.route("/site/bookworm/<book>", methods=["GET", "PUT"])
    def book_position(book):
        if book not in BOOK_SCENES:
            abort(404)
        scenes = BOOK_SCENES[book]
        if request.headers.get("Origin") not in READER:
            abort(403)
        def result(uid):
            row = db().execute("SELECT chapter,scene,ms,revision,chosen_at,choice_id FROM reading_bookmarks WHERE owner=? AND book=?", (uid, book)).fetchone()
            return {"scope": digest("book-cache", uid)[:24], "csrf": token(), "server_us": time.time_ns() // 1000,
                    "bookmark": dict(row) if row else None}

        if request.method in {"GET", "HEAD"}:
            uid = viewer()
            return jsonify(result(uid)) if uid else (jsonify(guest=True), 401)

        with write(db()):
            uid = viewer()
            if not uid:
                return jsonify(guest=True), 401
            csrf = request.headers.get("X-Bookworm-CSRF", "")
            if not csrf.isascii() or not hmac.compare_digest(csrf, token()):
                # Let the trusted reader distinguish a new login from a different member
                # even if a follow-up request loses its connection.
                return jsonify(scope=digest("book-cache", uid)[:24]), 403
            data = request.get_json(silent=True)
            if not isinstance(data, dict) or not all(type(data.get(k)) is int for k in ("chapter", "scene", "ms", "revision")):
                abort(400)
            ch, scene, ms, rev = (data[k] for k in ("chapter", "scene", "ms", "revision"))
            if not (1 <= ch <= len(scenes) and 1 <= scene <= scenes[ch-1] and 0 <= ms <= 86400000 and 0 <= rev < 2**53):
                abort(400)
            state = result(uid)
            old = state["bookmark"]
            chosen = data.get("chosen_at", 0)
            if type(chosen) is not int or not 0 <= chosen <= state["server_us"] + 5_000_000:
                abort(400)
            # Set only on an offline recovery copy when the latest bookmark deletion state was lost.
            cutoff = db().execute("SELECT value FROM settings WHERE name='bookworm-restore-after-us'").fetchone()
            if cutoff and chosen <= int(cutoff[0]):
                return jsonify(state), 409
            previous = old["chosen_at"] if old else 0
            marker = data.get("choice_id", "")
            if not isinstance(marker, str) or not re.fullmatch(r"[a-zA-Z0-9/_:-]{0,96}", marker):
                abort(400)
            current_rev = old["revision"] if old else 0
            previous_id = old["choice_id"] if old else ""
            different = bool(chosen and marker and marker != previous_id)
            claim = data.get("claim") is True and different
            if chosen and (chosen < previous or (chosen == previous and different and not claim)):
                return jsonify(state), 409
            if marker and marker == previous_id and chosen == previous and data.get("claim") is True and rev < current_rev:
                # A different tab can replay a selection that has already advanced in this session.
                return jsonify(state)
            if old and (old["chapter"], old["scene"], old["ms"]) == (ch, scene, ms) and chosen <= previous and not different:
                return jsonify(state)
            if rev != current_rev and not (rev < current_rev and claim and chosen > previous):
                return jsonify(state), 409
            db().execute("""INSERT INTO reading_bookmarks(owner,book,chapter,scene,ms,revision,chosen_at,choice_id)
                            VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(owner,book) DO UPDATE SET
                            chapter=excluded.chapter,scene=excluded.scene,ms=excluded.ms,revision=excluded.revision,chosen_at=excluded.chosen_at,choice_id=excluded.choice_id""",
                         (uid, book, ch, scene, ms, current_rev+1, chosen or state["server_us"], marker))
            return jsonify(result(uid))

    @app.get("/bookworm-audio/<name>")
    def book_audio(name):
        if not re.fullmatch(r"(?:oz|holmes)-[0-9]{2}-[0-9]{2}-[0-9a-f]{12}\.mp3", name):
            abort(404)
        return send_from_directory(Path(app.config["BOOKWORM_MEDIA"]), name, mimetype="audio/mpeg", conditional=True)
