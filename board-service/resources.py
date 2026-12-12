"""Public resource directory and withdrawal of existing email consents."""
import json
from pathlib import Path
import secrets
import sqlite3
import time

from flask import abort, flash, g, redirect, render_template, request, url_for

from resource_email_store import RETENTION, initialize, store_path
from storage import connect, write

ELIGIBLE = """ FROM resource_mail.preferences AS p
    WHERE p.expires > ? AND p.epoch=(SELECT value FROM main.settings WHERE name='resource-email-epoch')
    AND p.changed > COALESCE((SELECT CAST(value AS INTEGER) FROM main.settings
        WHERE name='resource-email-restore-floor'),0) AND NOT EXISTS (
        SELECT 1 FROM main.settings WHERE name='resource-email-forget:' || p.member_key
        AND CAST(value AS INTEGER) >= p.changed)
    AND NOT EXISTS (SELECT 1 FROM main.blocked WHERE resource_member_key(owner)=p.member_key)"""


def install(app, database, db, viewer, editor, preference_key):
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
        key = preference_key(uid)
        if request.method != "POST":
            stored = store().execute(
                "SELECT 1 FROM preferences WHERE member_key=? AND email IS NOT NULL", (key,)
            ).fetchone()
            return render_template("resource_preference.html", has_address=bool(stored),
                                   back="https://board.finance-fixer.net/resources")

        action = request.form.get("action")
        if action in {"subscribe", "decline"}:
            abort(410, description="자료실 홍보 이메일 신규 신청이 종료되었습니다.")
        if action != "withdraw":
            abort(400)

        with write(store()), write(db()):
            if viewer() != uid:
                abort(403)
            receipt = store().execute(
                """UPDATE preferences SET email=NULL, changed=MAX(changed+1, ?), revision=?
                   WHERE member_key=? AND email IS NOT NULL RETURNING changed""",
                (time.time_ns(), secrets.token_hex(16), key)
            ).fetchone()
        if receipt:
            processed = receipt["changed"] // 1_000_000_000
            today = time.strftime("%Y-%m-%d", time.gmtime(processed + 9 * 3600))
            flash(f"재무해결사 · {today} · 수신 동의를 철회하고 홍보 이메일 주소를 삭제했습니다.")
        else:
            flash("철회할 수신 동의가 없습니다.")
        return redirect(url_for("resource_preference"), 303)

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
