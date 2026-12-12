"""Private consultation intake and the office's follow-up queue."""
import json
import re
import secrets
import time
from datetime import datetime, timedelta, timezone

from flask import abort, flash, redirect, render_template, request, session, url_for
from itsdangerous import BadData, URLSafeTimedSerializer

from mail_protocol import address
from storage import CONSULTATION_RETENTION, reserve, write

TOPICS = ("기장·세무 신고", "세무 상담", "회계감사·검토", "기타 문의")
SOURCES = ("naver_blog", "board", "linkedin")
# Title words that suggest a consultation topic for the blog's "상담 신청" link; first match wins.
TOPIC_HINTS = (("기장·세무 신고", re.compile(r"기장")),
               ("회계감사·검토", re.compile(r"외감|감사(?!원|합니다|드립니다)")),
               ("세무 상담", re.compile(r"세금|세무|소득세|부가세|부가가치세|법인세|양도세|증여|상속|연말정산|종합소득|원천징수|원천세|가산세|경비율|감면|공제|접대비|운행기록|경비(?!원|실|비(?!율)|용역|업체)")))


def topic_for(title):
    """A preselected topic, or None when the title gives no clear hint (the visitor then chooses)."""
    return next((topic for topic, pattern in TOPIC_HINTS if pattern.search(title or "")), None)
KST = timezone(timedelta(hours=9))


def source_week(now):
    """Monday (KST) of the week containing the Unix time."""
    day = datetime.fromtimestamp(now, KST).date()
    return (day - timedelta(days=day.weekday())).isoformat()
STATES = ("접수", "회신", "상담", "수임", "종결")
NOTICE = "2026-11-24"


VISIT_NOTICE = "2026-12-12"
PUBLIC_PATH = re.compile(
    r"/(?:|(?:about|services|people|contact|db|oegam|rates|public-audit|privacy|terms|faq|accounting-firms(?:/firm)?)/"
    r"|columns/(?:grant-settlement|collective-buildings|apartment-reserve)/"
    r"|faq/[sw][0-9]{1,8}\.html|accounting-firms/firm/[0-9]{8}\.html)"
)


def visit_pages(raw, now):
    try:
        items = json.loads(raw) if len(raw) <= 8192 else []
    except (ValueError, RecursionError):
        return []
    if not isinstance(items, list):
        return []
    minute = now // 60
    return [[item[0], minute-item[1]] for item in items[-30:] if isinstance(item, list) and len(item) == 2
            and isinstance(item[0], str) and PUBLIC_PATH.fullmatch(item[0])
            and type(item[1]) is int and 0 <= item[1] < 60]


def install(app, db, is_admin, network):
    forms = URLSafeTimedSerializer(app.secret_key, salt="consultation-form-" + NOTICE)
    app.jinja_env.globals["consultation_sources"] = SOURCES

    @app.route("/consultation", methods=["GET", "POST"])
    def consultation_form(renew_csrf=False):
        generation = db().execute("SELECT value FROM settings WHERE name='consultation-ticket-generation'").fetchone()
        epoch = generation[0] if generation else ""
        def new_ticket():
            return forms.dumps([epoch, secrets.token_hex(16)])
        if request.method != "POST":
            # Links from the blog may preselect a topic and mark the inflow channel; anything else is ignored.
            preset = {k: v for k, v, allowed in (("topic", request.args.get("topic", ""), TOPICS),
                                                 ("src", request.args.get("src", ""), SOURCES)) if v in allowed}
            return render_template("consultation_form.html", topics=TOPICS, values=preset,
                                   token=new_ticket())
        values = request.form
        token = values.get("ticket", "")
        if renew_csrf:
            return render_template("consultation_form.html", topics=TOPICS, values=values,
                                   token=token or new_ticket(), renew=True,
                                   error="신청 화면이 갱신되었습니다. 작성한 내용을 확인하고 다시 접수해 주세요."), 400
        try:
            payload, issued = forms.loads(token, return_timestamp=True)
            token_epoch, inquiry_id = payload if isinstance(payload, list) else ("", payload)
        except BadData:
            # A stale recovery generation needs a fresh consent and ticket.
            return render_template("consultation_form.html", topics=TOPICS, values=values,
                                   token=new_ticket(), renew=True,
                                   error="신청 화면을 갱신했습니다. 내용을 확인하고 다시 접수해 주세요."), 400
        topic = values.get("topic", "")
        note = values.get("note", "").replace("\r\n", "\n").replace("\r", "\n").strip()
        error = None
        try:
            email = address(values.get("email", "").strip())
        except (UnicodeError, ValueError):
            error = "회신받을 이메일 주소를 확인해 주세요."
        if not error and topic not in TOPICS:
            error = "상담 주제를 선택해 주세요."
        if not error and (len(note) > 1000 or "\x00" in note):
            error = "상담 내용은 일반 텍스트로 1,000자 이내로 작성해 주세요."
        if not error and values.get("consent") != "yes":
            error = "접수하려면 개인정보 수집·이용에 동의해 주세요."
        if error:
            return render_template("consultation_form.html", topics=TOPICS, values=values,
                                   token=token, error=error), 400

        now = int(time.time())
        conn = db()
        with write(conn):
            if conn.execute("SELECT 1 FROM erased_consultations WHERE id=?", (inquiry_id,)).fetchone():
                abort(410, description="이미 삭제된 신청입니다. 새 상담은 홈페이지 문의에서 신청해 주세요.")
            existing = conn.execute("SELECT email,topic,note,created FROM consultations WHERE id=?", (inquiry_id,)).fetchone()
            if existing and existing["created"] <= now - CONSULTATION_RETENTION:
                abort(410, description="보관 기간이 지난 상담입니다. 새 상담은 홈페이지 문의에서 신청해 주세요.")
            if existing and tuple(existing)[:3] != (email, topic, note):
                return render_template("consultation_form.html", topics=TOPICS, values=values,
                                       token=new_ticket(), renew=True,
                                       error="이 신청서는 이미 접수되었습니다. 별도 상담이라면 다시 확인해 접수해 주세요."), 409
            if existing and values.get("share_pages") != "yes":
                conn.execute("DELETE FROM consultation_journeys WHERE inquiry=?", (inquiry_id,))
            if not existing:
                if token_epoch != epoch or not 0 <= now - int(issued.timestamp()) <= 86400:
                    return render_template("consultation_form.html", topics=TOPICS, values=values,
                                           token=new_ticket(), renew=True,
                                           error="신청서가 만료되었습니다. 내용을 확인하고 다시 접수해 주세요."), 400
                if not reserve(conn, "consultation", [(network(), 3600, 10)], now):
                    abort(429, description="잠시 후 다시 신청하거나 홈페이지의 전화·이메일로 문의해 주세요.")
                conn.execute("""INSERT INTO consultations(id,email,topic,note,created,notice)
                                VALUES (?,?,?,?,?,?)""", (inquiry_id, email, topic, note, now, NOTICE))
                # Weekly counts per inflow channel, never stored with the inquiry itself.
                source = values.get("src", "") if values.get("src", "") in SOURCES else "direct"
                conn.execute("""INSERT INTO consultation_sources(week,source,n) VALUES (?,?,1)
                                ON CONFLICT(week,source) DO UPDATE SET n=n+1""", (source_week(now), source))
            if values.get("share_pages") == "yes" and (not existing or now-existing["created"] <= 3600):
                created = existing["created"] if existing else now
                pages = [row for row in visit_pages(values.get("visit_pages", ""), now)
                         if created//60 - 59 <= row[1] <= created//60]
                conn.execute("INSERT OR IGNORE INTO consultation_journeys(inquiry,notice,pages) VALUES (?,?,?)",
                             (inquiry_id, VISIT_NOTICE, json.dumps(pages)))
        session["consultation_received"] = True
        params = {"office":"1"} if request.args.get("office") == "1" else {}
        return redirect(url_for("consultation_received", **params), code=303)

    @app.get("/consultation/received")
    def consultation_received():
        if not session.get("consultation_received"):
            return redirect(url_for("consultation_form", **({"office":"1"} if request.args.get("office") == "1" else {})))
        return render_template("consultation_received.html")

    @app.get("/consultations")
    def consultations():
        if not is_admin():
            abort(404)
        cutoff = int(time.time()) - CONSULTATION_RETENTION
        conn = db()
        total = conn.execute("SELECT COUNT(*) FROM consultations WHERE restore_pending=0 AND created>?", (cutoff,)).fetchone()[0]
        last = max(1, (total + 19) // 20)
        page = min(last, max(1, request.args.get("page", 1, type=int)))
        rows = conn.execute("""SELECT id,topic,created,state,email FROM consultations WHERE restore_pending=0 AND created>?
                               ORDER BY created DESC,id DESC LIMIT 20 OFFSET ?""",
                            (cutoff, (page - 1) * 20)).fetchall()
        return render_template("consultations.html", rows=rows, page=page, last=last, total=total)

    @app.route("/consultations/<inquiry_id>", methods=["GET", "POST"])
    def consultation_detail(inquiry_id):
        if not is_admin():
            abort(404)
        conn = db()
        cutoff = int(time.time()) - CONSULTATION_RETENTION
        if request.method == "POST":
            state = request.form.get("state")
            revision = request.form.get("revision", "")
            if state not in STATES or not revision.isascii() or not revision.isdigit() or len(revision) > 15:
                abort(400)
            with write(conn):
                if not is_admin():
                    abort(404)
                cutoff = int(time.time()) - CONSULTATION_RETENTION
                row = conn.execute("SELECT state,revision FROM consultations WHERE id=? AND restore_pending=0 AND created>?",
                                   (inquiry_id, cutoff)).fetchone()
                if row is None:
                    abort(404)
                if state != row["state"]:
                    if int(revision) != row["revision"]:
                        abort(409, description="다른 화면에서 상태를 변경했습니다. 상담 관리에서 최신 상태를 확인해 주세요.")
                    conn.execute("UPDATE consultations SET state=?, revision=revision+1 WHERE id=?",
                                 (state, inquiry_id))
                    conn.execute("""INSERT INTO consultation_updates(inquiry,revision,state,changed)
                                    VALUES (?,?,?,?)""", (inquiry_id, row["revision"]+1, state, int(time.time())))
            flash("진행 상태를 저장했습니다.")
            return redirect(url_for("consultation_detail", inquiry_id=inquiry_id), code=303)
        rows = conn.execute("""SELECT c.*, u.state AS recorded_state, u.changed
                               FROM consultations c LEFT JOIN consultation_updates u ON u.inquiry=c.id
                               WHERE c.id=? AND c.restore_pending=0 AND c.created>? ORDER BY u.revision""",
                            (inquiry_id, cutoff)).fetchall()
        if not rows:
            abort(404)
        history = [row for row in rows if row["changed"] is not None]
        journey = conn.execute("SELECT pages FROM consultation_journeys WHERE inquiry=?", (inquiry_id,)).fetchone()
        visits = [(path, datetime.fromtimestamp(at * 60, KST).strftime("%m.%d %H:%M"))
                  for path, at in json.loads(journey["pages"])] if journey else None
        return render_template("consultation_detail.html", item=rows[0], states=STATES, history=history, visits=visits)

    @app.post("/consultations/<inquiry_id>/delete")
    def consultation_delete(inquiry_id):
        if not is_admin():
            abort(404)
        revision = request.form.get("revision", "")
        if (request.form.get("confirm") != "yes" or not revision.isascii()
                or not revision.isdigit() or len(revision)>15):
            abort(400)
        conn = db()
        with write(conn):
            if not is_admin():
                abort(404)
            now = int(time.time())
            row = conn.execute("SELECT revision FROM consultations WHERE id=? AND restore_pending=0 AND created>?",
                               (inquiry_id, now-CONSULTATION_RETENTION)).fetchone()
            if row is None:
                abort(404)
            if row["revision"] != int(revision):
                abort(409, description="진행 기록이 바뀌었습니다. 최신 내용을 확인한 뒤 다시 삭제해 주세요.")
            deleted = conn.execute("DELETE FROM consultations WHERE id=?", (inquiry_id,))
            if deleted.rowcount != 1:
                abort(404)
            conn.execute("INSERT INTO erased_consultations(id,erased) VALUES (?,?)", (inquiry_id, now))
        flash("상담 신청과 진행 기록을 삭제했습니다.")
        return redirect(url_for("consultations"), code=303)
