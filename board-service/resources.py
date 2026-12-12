"""Member resource directory and separately optional marketing email preferences."""
import json
from pathlib import Path
import secrets
import sqlite3
import time

from flask import abort, flash, g, redirect, render_template, request, url_for

from mail_protocol import address
from resource_email_store import RETENTION, initialize, store_path
from storage import connect, write

NOTICE = "2026-12-12-v2"
ELIGIBLE = """ FROM resource_mail.preferences AS p
    WHERE p.expires > ? AND p.epoch=(SELECT value FROM main.settings WHERE name='resource-email-epoch')
    AND p.changed > COALESCE((SELECT CAST(value AS INTEGER) FROM main.settings
        WHERE name='resource-email-restore-floor'),0) AND NOT EXISTS (
        SELECT 1 FROM main.settings WHERE name='resource-email-forget:' || p.member_key
        AND CAST(value AS INTEGER) >= p.changed)
    AND NOT EXISTS (SELECT 1 FROM main.blocked WHERE resource_member_key(owner)=p.member_key)"""


def install(app, database, db, viewer, editor, verified_mailbox, preference_key):
    def store():
        if "resource_email_store" not in g:
            try:
                initialize(database)
                g.resource_reader = connect(database)
                g.resource_reader.execute("ATTACH DATABASE ? AS resource_mail", (str(store_path(database)),))
                g.resource_reader.create_function("resource_member_key", 1, preference_key, deterministic=True)
                g.resource_email_store = connect(store_path(database))
            except sqlite3.Error:
                abort(503, description="이메일 수신 설정을 잠시 열 수 없습니다.")
        return g.resource_email_store

    @app.teardown_appcontext
    def close_store(_):
        for name in ("resource_email_store", "resource_reader"):
            connection = g.pop(name, None)
            if connection is not None:
                connection.close()

    def event_order():
        # The account write transaction serializes consent and moderation even if NTP steps backwards.
        row = db().execute("SELECT COALESCE(MAX(CAST(value AS INTEGER)),0) FROM settings WHERE name IN ('resource-email-last-event','resource-email-restore-floor')").fetchone()
        value = max(time.time_ns(), int(row[0]) + 1 if row else 0)
        db().execute("INSERT OR REPLACE INTO settings VALUES ('resource-email-last-event',?)", (str(value),))
        return value

    def forget(uid):
        # A dated revocation cannot cancel a later consent after a board backup restore.
        db().execute("INSERT OR REPLACE INTO settings(name,value) VALUES (?,?)",
                     ("resource-email-forget:" + preference_key(uid), str(event_order())))

    app.config.setdefault("RESOURCE_CATALOG", Path(__file__).with_name("resource-catalog.json"))

    def login_for(endpoint):
        return redirect(url_for("login", return_to="https://board.finance-fixer.net" + url_for(endpoint)), 303)

    def preference(uid):
        store()
        return g.resource_reader.execute("SELECT p.*" + ELIGIBLE + " AND p.member_key=?",
                            (int(time.time()), preference_key(uid))).fetchone()

    @app.get("/resources")
    def resources():
        try:
            categories = json.loads(Path(app.config["RESOURCE_CATALOG"]).read_text(encoding="utf-8"))
        except (OSError, ValueError):
            abort(503, description="자료실을 준비하고 있습니다. 잠시 뒤 다시 열어 주세요.")
        return render_template("resources.html", categories=categories)

    @app.route("/resources/preferences", methods=["GET", "POST"])
    def resource_preference():
        uid = viewer()
        if not uid:
            if request.method == "POST":
                abort(403)
            return login_for("resource_preference")
        if request.method != "POST":
            return render_template("resource_preference.html", back="https://board.finance-fixer.net/resources", pref=preference(uid), verified=verified_mailbox())

        action = request.form.get("action")
        if action not in {"subscribe", "decline", "withdraw"}:
            abort(400)
        email = None
        if action == "subscribe":
            if not (request.form.get("use_email") == "yes" and request.form.get("receive_ads") == "yes"):
                abort(400, description="두 동의 항목을 선택하거나, 수신하지 않고 자료실로 이동해 주세요.")
            try:
                email = address(request.form.get("email", "").strip())
            except (ValueError, UnicodeError):
                abort(400, description="로그인에 사용한 이메일 주소를 입력해 주세요.")
            if not verified_mailbox(email):
                abort(400, description="로그인에 사용한 이메일 주소를 입력해 주세요.")

        # Lock the recipient store before the account. An unavailable store cannot hold up consultations.
        with write(store()), write(db()):
            timestamp = event_order()
            now = int(time.time())
            if viewer() != uid:
                abort(403)
            old = preference(uid)
            if action == "subscribe" and request.form.get("revision") != (old["revision"] if old else "new"):
                abort(409, description="수신 설정이 바뀌었습니다. 자료실에서 현재 설정을 확인해 주세요.")
            epoch = db().execute("SELECT value FROM settings WHERE name='resource-email-epoch'").fetchone()[0]
            store().execute("""INSERT INTO preferences
                (member_key,email,changed,expires,notice,revision,epoch) VALUES (?,?,?,?,?,?,?)
                ON CONFLICT(member_key) DO UPDATE SET email=excluded.email,changed=excluded.changed,
                expires=excluded.expires,notice=excluded.notice,revision=excluded.revision,epoch=excluded.epoch""",
                (preference_key(uid), email, timestamp, now + RETENTION, NOTICE, secrets.token_hex(16), epoch))
        result = {"subscribe": "광고성 이메일 수신에 동의했습니다.", "withdraw": "광고성 이메일 수신 동의를 철회하고 주소를 삭제했습니다.",
                  "decline": "광고성 이메일을 받지 않는 것으로 저장했습니다."}
        flash("재무해결사 · " + time.strftime("%Y-%m-%d", time.gmtime(now + 9 * 3600)) + " · " + result[action])
        return redirect(url_for("resources"), 303)

    @app.get("/resources/subscribers")
    def resource_subscribers():
        if not editor(viewer()):
            abort(403)
        store()
        subscribers = g.resource_reader.execute("SELECT p.email,(p.expires - ?) AS changed,p.notice" + ELIGIBLE +
                                   " AND p.email IS NOT NULL ORDER BY p.changed DESC",
                                   (RETENTION, int(time.time()))).fetchall()
        return render_template("resource_subscribers.html", back="https://board.finance-fixer.net/resources", subscribers=subscribers)

    return forget
