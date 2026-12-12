"""Initialize board data and take a private, consistent daily snapshot."""
from datetime import date, datetime, timedelta, timezone
import fcntl
import hashlib
import os
from contextlib import closing
from pathlib import Path
import sqlite3
import secrets
import shutil
import sys
import time
from resource_email_store import purge as purge_resource_email
from storage import CONSULTATION_RETENTION, connect, expire, initialize, write

EXCLUDES_CONSULTATION_JOURNEYS = True
DATABASE = Path("/var/lib/finance-board/board.sqlite")

def backup(database, directory):
    directory.mkdir(mode=0o700,parents=True,exist_ok=True)
    with (directory/".snapshot.lock").open("a") as lock:
        fcntl.flock(lock,fcntl.LOCK_EX)
        prune_backups(directory)
        save_snapshot(database,directory)

def prune_backups(directory):
    now = datetime.now(timezone.utc)
    today = now.date()
    last_due = (now - timedelta(hours=18, minutes=35)).date()
    for item in directory.glob("*.sqlite"):
        if item.is_symlink() or not item.is_file():
            print(f"Unexpected snapshot entry {item.name!r}", file=sys.stderr)
            continue
        modified = datetime.fromtimestamp(item.stat().st_mtime, timezone.utc).date()
        try:
            retention_day = last_due
            created = date.fromisoformat(item.stem)
            if created.isoformat() != item.stem or created > modified:
                raise ValueError("noncanonical snapshot date")
        except ValueError:
            # The directory is reserved for snapshots. A malformed date must not block all backups.
            retention_day = today
            created = modified
            print(f"Invalid snapshot date {item.name!r}; using modification date for retention", file=sys.stderr)
        if (retention_day-created).days >= 7:
            item.unlink(missing_ok=True)
    work = directory / "restore-work"
    if work.is_dir() and not work.is_symlink():
        for item in work.iterdir():
            if (len(item.name)==10 and item.name.isascii() and item.name.isdigit()
                    and int(item.name)<=int(time.time())-86400 and not item.is_symlink() and item.is_dir()):
                shutil.rmtree(item)

def save_snapshot(database,directory):
    pending=directory/".snapshot.pending"
    pending.unlink(missing_ok=True)
    source=sqlite3.connect(f"file:{database}?mode=ro",uri=True)
    try:
        # SQLite owns and unlinks this unnamed temporary database. Named backup files
        # only ever receive the sanitized snapshot, including after an interrupted run.
        with closing(sqlite3.connect("")) as clean:
            capture_ns = time.time_ns()
            target = directory/f"{datetime.fromtimestamp(capture_ns // 1_000_000_000, timezone.utc).date()}.sqlite"
            source.backup(clean)
            clean.execute("PRAGMA secure_delete=ON")
            with clean:
                clean.execute("INSERT OR REPLACE INTO settings VALUES ('offsite-capture-start-ns',?)",
                              (str(capture_ns),))
                clean.execute("DELETE FROM sessions")
                clean.execute("DELETE FROM challenges")
                if clean.execute("SELECT 1 FROM sqlite_master WHERE name='resource_email_preferences'").fetchone():
                    clean.execute("DROP TABLE resource_email_preferences")
                if clean.execute("SELECT 1 FROM sqlite_master WHERE name='fiction_codes'").fetchone():
                    clean.execute("DELETE FROM fiction_codes")
                if clean.execute("SELECT 1 FROM sqlite_master WHERE name='consultation_journeys'").fetchone():
                    clean.execute("DELETE FROM consultation_journeys")
                clean.execute("UPDATE consultations SET restore_pending=1")
                clean.execute("""INSERT OR REPLACE INTO settings SELECT 'consultation-restore-pending','1'
                                 WHERE EXISTS(SELECT 1 FROM consultations) OR EXISTS(SELECT 1 FROM erased_consultations)
                                 OR EXISTS(SELECT 1 FROM settings WHERE name='consultation-discard-through')""")
                clean.execute("INSERT OR REPLACE INTO settings VALUES ('consultation-ticket-generation',?)",
                              (secrets.token_hex(16),))
            with closing(sqlite3.connect(pending)) as dest:
                clean.backup(dest)
                if dest.execute("PRAGMA integrity_check").fetchone()[0]!="ok":
                    raise RuntimeError("invalid snapshot")
        pending.chmod(0o600)
        pending.replace(target)
    finally:
        source.close()
        pending.unlink(missing_ok=True)

def recovery_reference(database, output):
    """Create a current deletion-ledger reference without persisting any visit paths."""
    from tempfile import NamedTemporaryFile
    with closing(sqlite3.connect(database.resolve().as_uri()+"?mode=ro",uri=True)) as src, closing(sqlite3.connect("")) as clean:
        src.backup(clean)
        clean.execute("PRAGMA secure_delete=ON")
        with clean:
            if clean.execute("SELECT 1 FROM sqlite_master WHERE name='consultation_journeys'").fetchone():
                clean.execute("DELETE FROM consultation_journeys")
        clean.execute("VACUUM")
        with NamedTemporaryFile(dir=output.parent) as f:
            with closing(sqlite3.connect(f.name)) as dest:
                clean.backup(dest)
                if dest.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                    raise RuntimeError("invalid recovery reference")
            os.link(f.name,output)


def reconcile_consultations(candidate, latest):
    """Activate private rows only in an offline restore copy, using the current erasure register."""
    candidate = Path(candidate).resolve(strict=True)
    if (candidate == DATABASE.resolve() or candidate.stat().st_nlink != 1
            or candidate.parent == Path("/var/lib/finance-board-backup")):
        raise ValueError("복구용 별도 작업 사본을 지정하세요.")
    with closing(connect(candidate)) as target, write(target):
        if target.execute("SELECT 1 FROM sqlite_master WHERE name='consultation_journeys'").fetchone():
            target.execute("DELETE FROM consultation_journeys")
        pending = target.execute("SELECT 1 FROM settings WHERE name='consultation-restore-pending'").fetchone()
        if not pending:
            # The first intake schema had neither a restore flag nor an erasure lineage.
            lineage = target.execute("SELECT 1 FROM settings WHERE name='consultation-ledger-id'").fetchone()
            table = target.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='consultations'").fetchone()
            if latest is not None or lineage or not table:
                raise ValueError("상담 복구 대기 상태의 사본만 처리할 수 있습니다.")
            target.execute("DELETE FROM consultations")
            target.execute("INSERT OR REPLACE INTO settings VALUES ('consultation-discard-through',?)", (str(int(time.time())),))
            target.execute("INSERT OR REPLACE INTO settings VALUES ('consultation-ticket-generation',?)", (secrets.token_hex(16),))
            return
        cutoff_sql = "SELECT value FROM settings WHERE name='consultation-discard-through'"
        current_cutoff = target.execute(cutoff_sql).fetchone()
        discard_through = int(current_cutoff[0]) if current_cutoff else 0
        if latest is None:
            # Make a discarded copy safe even if it becomes the source of another offline restore.
            target.execute("INSERT OR REPLACE INTO settings VALUES ('resource-email-epoch',?)", (secrets.token_hex(16),))
            target.execute("INSERT OR REPLACE INTO settings VALUES ('resource-email-ledger-version','1')")
            target.execute("INSERT OR REPLACE INTO settings VALUES ('resource-email-restore-floor',?)", (str(time.time_ns()),))
            target.execute("""INSERT OR REPLACE INTO settings SELECT 'resource-email-restore-reviewed',value
                FROM settings WHERE name='offsite-capture-start-ns'""")
            discard_through = max(discard_through, int(time.time()))
            target.execute("DELETE FROM consultations")
        else:
            latest = Path(latest).resolve(strict=True)
            if candidate.samefile(latest):
                raise ValueError("검증된 최신 삭제 기록이 필요합니다.")
            with closing(sqlite3.connect(latest.as_uri()+"?mode=ro", uri=True)) as source:
                if source.execute("SELECT 1 FROM settings WHERE name='consultation-restore-pending'").fetchone():
                    raise ValueError("미검증 백업은 최신 삭제 기록으로 사용할 수 없습니다.")
                fingerprint = "SELECT value FROM settings WHERE name='identity-key'"
                key = target.execute(fingerprint).fetchone()
                if not key or source.execute(fingerprint).fetchone() != (key[0],):
                    raise ValueError("같은 설치의 최신 삭제 기록을 지정하세요.")
                lineage_sql = "SELECT value FROM settings WHERE name='consultation-ledger-id'"
                lineage = target.execute(lineage_sql).fetchone()
                if not lineage or source.execute(lineage_sql).fetchone() != (lineage[0],):
                    raise ValueError("상담 삭제 기록의 연속성을 확인할 수 없습니다. --discard로 복구하세요.")
                past_cutoff = source.execute(cutoff_sql).fetchone()
                if past_cutoff:
                    discard_through = max(discard_through, int(past_cutoff[0]))
                verified_ledger = source.execute("""SELECT 1 FROM settings WHERE name='resource-email-ledger-version'
                    AND NOT EXISTS (SELECT 1 FROM settings AS capture WHERE capture.name='offsite-capture-start-ns'
                    AND NOT EXISTS (SELECT 1 FROM settings AS examined WHERE examined.name='resource-email-restore-reviewed'
                                    AND examined.value=capture.value))""").fetchone()
                epoch = source.execute("SELECT value FROM settings WHERE name='resource-email-epoch'").fetchone()
                if verified_ledger and epoch:
                    target.execute("INSERT OR REPLACE INTO settings VALUES ('resource-email-epoch',?)", (epoch[0],))
                    target.execute("INSERT OR REPLACE INTO settings VALUES ('resource-email-ledger-version','1')")
                    marks = source.execute("""SELECT name,value FROM settings WHERE
                        name GLOB 'resource-email-forget:*' OR name IN ('resource-email-restore-floor','resource-email-last-event')""")
                    target.executemany("""INSERT INTO settings(name,value) VALUES (?,?)
                        ON CONFLICT(name) DO UPDATE SET value=excluded.value
                        WHERE CAST(excluded.value AS INTEGER)>CAST(settings.value AS INTEGER)""", marks)
                    target.execute("""INSERT OR REPLACE INTO settings SELECT 'resource-email-restore-reviewed',value
                        FROM settings WHERE name='offsite-capture-start-ns'""")
                erased = source.execute("SELECT id,erased FROM erased_consultations")
                target.executemany("INSERT OR REPLACE INTO erased_consultations(id,erased) VALUES (?,?)", erased)
            target.execute("DELETE FROM consultations WHERE id IN (SELECT id FROM erased_consultations)")
            target.execute("UPDATE consultations SET restore_pending=0 WHERE restore_pending=1")
        if discard_through:
            target.execute("DELETE FROM consultations WHERE created<=?", (discard_through,))
            target.execute("INSERT OR REPLACE INTO settings VALUES ('consultation-discard-through',?)", (str(discard_through),))
        expire(target, int(time.time()))
        target.execute("DELETE FROM settings WHERE name='consultation-restore-pending'")


def check_reader_identity(database, key):
    with closing(sqlite3.connect(Path(database).as_uri()+"?mode=ro", uri=True)) as db:
        identity = db.execute("SELECT value FROM settings WHERE name='identity-key'").fetchone()
        pending = db.execute("SELECT 1 FROM settings WHERE name='consultation-restore-pending'").fetchone()
        if not key or identity != (hashlib.sha256(key).hexdigest(),) or pending:
            raise RuntimeError("Check the restored board database and matching identity key.")


def count_consultations(database, since, until):
    """Read-only weekly inflow counts for the blog report. Weeks are Monday dates (KST), inclusive."""
    with closing(sqlite3.connect(f"file:{database}?mode=ro", uri=True)) as db:
        rows=db.execute("SELECT source,SUM(n) FROM consultation_sources WHERE week BETWEEN ? AND ? GROUP BY source",
                        (date.fromisoformat(since).isoformat(), date.fromisoformat(until).isoformat())).fetchall()
    return {source:total for source,total in rows}


def consultation_page_counts(database, since, until):
    """One count per consenting inquiry and public path, without inquiry identifiers."""
    from collections import Counter
    import json
    from zoneinfo import ZoneInfo
    tz = ZoneInfo("Asia/Seoul")
    start = datetime.combine(date.fromisoformat(since), datetime.min.time(), tz)
    end = datetime.combine(date.fromisoformat(until)+timedelta(days=1), datetime.min.time(), tz)
    if start >= end:
        raise ValueError("기간을 확인하세요.")
    paths = Counter()
    total = with_pages = 0
    with closing(sqlite3.connect(database.resolve().as_uri()+"?mode=ro", uri=True)) as db:
        rows = db.execute("""SELECT j.pages FROM consultations c JOIN consultation_journeys j ON j.inquiry=c.id
            WHERE c.restore_pending=0 AND c.created>? AND c.created>=? AND c.created<?""",
            (int(time.time())-CONSULTATION_RETENTION, start.timestamp(), end.timestamp()))
        for (payload,) in rows:
            total += 1
            seen = {path for path, _ in json.loads(payload)}
            with_pages += bool(seen)
            paths.update(seen)
    return {"since": since, "until": until, "consented": total, "with_pages": with_pages,
            "inquiries_per_page": dict(paths.most_common()), "retention_days": 90}


if __name__=="__main__":
    os.umask(0o077)
    if sys.argv[1]=="initialize":
        key=(Path(os.environ["CREDENTIALS_DIRECTORY"])/"identity-key").read_bytes()
        initialize(DATABASE,key)
    elif sys.argv[1]=="check-reader-identity":
        key=(Path(os.environ["CREDENTIALS_DIRECTORY"])/"identity-key").read_bytes()
        check_reader_identity(DATABASE,key)
    elif sys.argv[1]=="expire":
        db=connect(DATABASE)
        try:
            with write(db):
                expire(db,int(time.time()))
        finally:
            db.close()
        try:
            purge_resource_email(DATABASE)
        except sqlite3.Error as exc:
            print("자료실 수신 주소 정리 실패:", type(exc).__name__, file=sys.stderr)
    elif sys.argv[1]=="recovery-reference" and len(sys.argv)==3:
        recovery_reference(DATABASE, Path(sys.argv[2]))
    elif sys.argv[1]=="restore-consultations" and len(sys.argv)==4:
        reconcile_consultations(sys.argv[2], None if sys.argv[3]=="--discard" else sys.argv[3])
    elif sys.argv[1]=="count-consultations" and len(sys.argv)==4:
        import json
        print(json.dumps(count_consultations(DATABASE,sys.argv[2],sys.argv[3])))
    elif sys.argv[1]=="consultation-page-counts" and len(sys.argv)==4:
        import json
        print(json.dumps(consultation_page_counts(DATABASE, sys.argv[2], sys.argv[3]), ensure_ascii=False))
    elif sys.argv[1]=="prune-backups":
        prune_backups(Path("/var/lib/finance-board-backup"))
    elif sys.argv[1]=="backup":
        backup(DATABASE,Path("/var/lib/finance-board-backup"))
    else:
        raise SystemExit(2)
