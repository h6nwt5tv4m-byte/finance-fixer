"""Delegate a live homepage login to one of three registered reader services."""
import base64
import hashlib
import hmac
import re
import secrets
import time
from urllib.parse import urlencode

from flask import abort, jsonify, redirect, request, url_for
from itsdangerous import BadData, URLSafeSerializer
from storage import write

BOARD = "https://board.finance-fixer.net"
SITES = {"train": "https://read.finance-fixer.net", "tide": "https://books.finance-fixer.net",
         "lost": "https://novel.finance-fixer.net"}

def login_return(value):
    if value and re.fullmatch(re.escape(BOARD) + r"/fiction/start/(train|tide|lost)\?challenge=[A-Za-z0-9_-]{43}", value):
        return value

def install(app, db, viewer, login_token, digest, editor):
    grants = URLSafeSerializer(app.secret_key, salt="reader-service-session-v1")

    @app.get("/fiction/start/<work>")
    def fiction_start(work):
        challenge = request.args.get("challenge", "")
        if work not in SITES or not re.fullmatch(r"[A-Za-z0-9_-]{43}", challenge):
            abort(400)
        if not viewer():
            back = BOARD + url_for("fiction_start", work=work, challenge=challenge)
            return redirect(url_for("login", return_to=back), 303)
        now = int(time.time())
        code = secrets.token_urlsafe(32)
        with write(db()):
            db().execute("DELETE FROM fiction_codes WHERE expires<=?", (now,))
            db().execute("INSERT INTO fiction_codes VALUES(?,?,?,?,?)", (
                digest("fiction-code", code), work, challenge, digest("session", login_token()), now+90))
        response = redirect(SITES[work]+"/member/finish?"+urlencode({"code":code,"challenge":challenge}), 303)
        return response

    @app.get("/fiction/exchange/<work>")
    def fiction_exchange(work):
        # Back-channel credentials travel in a header, never in a server log or a URL.
        if request.method!="GET": abort(405)
        auth = request.headers.get("Authorization","").split()
        if work not in SITES or len(auth)!=3 or auth[0]!="FictionCode" or not all(re.fullmatch(r"[A-Za-z0-9_-]{43}",v) for v in auth[1:]):
            abort(401)
        proof = base64.urlsafe_b64encode(hashlib.sha256(auth[2].encode()).digest()).rstrip(b"=").decode()
        with write(db()):
            key = digest("fiction-code",auth[1])
            row = db().execute("SELECT fc.challenge,fc.session FROM fiction_codes fc JOIN sessions s ON s.id=fc.session WHERE fc.id=? AND fc.work=? AND MIN(fc.expires,s.expires)>? AND NOT EXISTS(SELECT 1 FROM blocked b WHERE b.owner=s.owner)",
                               (key, work, int(time.time()))).fetchone()
            if not row or not hmac.compare_digest(row["challenge"], proof):
                abort(401)
            db().execute("DELETE FROM fiction_codes WHERE id=?", (key,))
        return jsonify(grant=grants.dumps([work, row["session"]]))

    @app.get("/fiction/reader/<work>")
    def fiction_reader(work):
        auth = request.headers.get("Authorization","").split()
        if work not in SITES or len(auth)!=2 or auth[0]!="Bearer" or len(auth[1])>512:
            abort(401)
        try:
            saved_work, session_id = grants.loads(auth[1])
        except (BadData,ValueError,TypeError):
            abort(401)
        if saved_work != work:
            abort(401)
        row=db().execute("""SELECT owner FROM sessions WHERE id=? AND expires>?
          AND NOT EXISTS(SELECT 1 FROM blocked WHERE blocked.owner=sessions.owner)""",(session_id,int(time.time()))).fetchone()
        if not row:
            abort(401)
        return jsonify(member=digest("fiction-owner",row["owner"]), unlimited=editor(row["owner"]))
