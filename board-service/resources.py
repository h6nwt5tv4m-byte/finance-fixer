"""Member resource directory and separately optional marketing email preferences."""
import hmac
import json
from pathlib import Path
import secrets
import time

from flask import abort, flash, g, redirect, render_template, request, url_for

from mail_protocol import address
from resource_email_store import RETENTION, initialize, store_path
from storage import connect, write

NOTICE = "2026-12-12-v1"


def install(app, database, db, viewer, editor, owner_id, preference_key):
    initialize(database)

    def store():
        if "resource_email_store" not in g:
            g.resource_email_store = connect(store_path(database))
        return g.resource_email_store

    @app.teardown_appcontext
    def close_store(_):
        connection = g.pop("resource_email_store", None)
        if connection is not None:
            connection.close()

    def forget(uid):
        store().execute("DELETE FROM preferences WHERE member_key=?", (preference_key(uid),))

    app.config.setdefault("RESOURCE_CATALOG", Path(__file__).with_name("resource-catalog.json"))

    def login_for(endpoint):
        return redirect(url_for("login", return_to="https://board.finance-fixer.net" + url_for(endpoint)), 303)

    def preference(uid):
        return store().execute(
            "SELECT * FROM preferences WHERE member_key=? AND expires>?",
            (preference_key(uid), int(time.time())),
        ).fetchone()

    @app.get("/resources")
    def resources():
        uid = viewer()
        if not uid:
            return login_for("resources")
        if not preference(uid):
            return redirect(url_for("resource_preference"), 303)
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
            return render_template("resource_preference.html", pref=preference(uid))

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
            if not hmac.compare_digest(owner_id(email), uid):
                abort(400, description="로그인에 사용한 이메일 주소를 입력해 주세요.")

        now = int(time.time())
        with write(db()), write(store()):
            if viewer() != uid:
                abort(403)
            old = preference(uid)
            if action == "subscribe" and request.form.get("revision") != (old["revision"] if old else "new"):
                abort(409, description="수신 설정이 바뀌었습니다. 자료실에서 현재 설정을 확인해 주세요.")
            store().execute("""INSERT INTO preferences
                (member_key,email,changed,expires,notice,revision) VALUES (?,?,?,?,?,?)
                ON CONFLICT(member_key) DO UPDATE SET email=excluded.email,changed=excluded.changed,
                expires=excluded.expires,notice=excluded.notice,revision=excluded.revision""",
                (preference_key(uid), email, now, now + RETENTION, NOTICE, secrets.token_hex(16)))
        result = {"subscribe": "광고성 이메일 수신에 동의했습니다.", "withdraw": "광고성 이메일 수신 동의를 철회하고 주소를 삭제했습니다.",
                  "decline": "광고성 이메일을 받지 않는 것으로 저장했습니다."}
        flash("재무해결사 · " + time.strftime("%Y-%m-%d", time.gmtime(now + 9 * 3600)) + " · " + result[action])
        return redirect(url_for("resources"), 303)

    @app.get("/resources/subscribers")
    def resource_subscribers():
        if not editor(viewer()):
            abort(403)
        subscribers = store().execute("""SELECT email,changed,notice FROM preferences
            WHERE email IS NOT NULL AND expires>? ORDER BY changed DESC""", (int(time.time()),)).fetchall()
        return render_template("resource_subscribers.html", subscribers=subscribers)

    return forget
