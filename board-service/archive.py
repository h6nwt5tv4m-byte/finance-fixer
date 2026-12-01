"""Bring the home page's tax shorts and one column into the board, once.

The operator runs this after the release is live. Restarts never repeat it, and a post the
operator later hid or deleted is not created again: each entry leaves a marker in `seeded`.
Either every missing entry is added or none is.
"""
from datetime import datetime, timedelta, timezone
import hashlib
import json
from pathlib import Path
import re
import sys

from storage import connect, write

ROOT = Path(__file__).resolve().parent
KST = timezone(timedelta(hours=9))


def marker(key):
    return "archive:" + key


def post_id(key):
    return hashlib.sha256(marker(key).encode()).hexdigest()[:24]


def load(path=None):
    """Validated rows: (marker, post id, title, body, created, source day, source link, YouTube id or None)."""
    items = json.loads(Path(path or ROOT / "archive.json").read_text(encoding="utf-8"))
    rows, keys = [], set()
    for item in items:
        key, title, body = item["key"], item["title"], item["body"]
        if not re.fullmatch(r"[a-z][A-Za-z0-9_-]{2,60}", key) or key in keys:
            raise ValueError(f"Bad or repeated key: {key}")
        keys.add(key)
        if not (1 <= len(title) <= 100 and 1 <= len(body) <= 4000):
            raise ValueError(f"{key}: outside the board's title and body limits")
        created = datetime.fromisoformat(item["created"])
        if created.utcoffset() is None:
            raise ValueError(f"{key}: created needs a time zone")
        if created.astimezone(KST).date().isoformat() != item["source_date"]:
            raise ValueError(f"{key}: source_date is not the Korean day of created")
        video = item.get("youtube")
        if video is not None and not re.fullmatch(r"[A-Za-z0-9_-]{11}", video):
            raise ValueError(f"{key}: not a YouTube video id")
        if not item["source_url"].startswith("https://"):
            raise ValueError(f"{key}: source link must be https")
        rows.append((marker(key), post_id(key), title, body, int(created.timestamp()), item["source_date"],
                     item["source_url"], video))
    return rows


def bring(database, rows=None, hidden=False):
    """Add the entries that have no marker yet. Returns (added, already present).

    With hidden=True the new posts start hidden, for a restored copy whose later hides and
    deletions have not been compared yet."""
    rows = load() if rows is None else rows
    db = connect(database)
    try:
        if not db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='youtube'").fetchone():
            raise RuntimeError("Start the current release once so the schema is ready, then run this again.")
        added = already = 0
        with write(db):
            for seeded, pid, title, body, created, day, link, video in rows:
                if not db.execute("INSERT OR IGNORE INTO seeded VALUES (?)", (seeded,)).rowcount:
                    already += 1
                    continue
                db.execute("""INSERT INTO posts(id,owner,title,body,private,hidden,created,source_date,source_url)
                              VALUES (?,'editorial',?,?,0,?,?,?,?)""", (pid, title, body, int(bool(hidden)), created, day, link))
                if video:
                    db.execute("INSERT INTO youtube(post,video) VALUES (?,?)", (pid, video))
                added += 1
        return added, already
    finally:
        db.close()


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--hidden"]
    if len(args) != 1 or len(sys.argv) - len(args) > 2:
        sys.exit("usage: python3 archive.py [--hidden] /var/lib/finance-board/board.sqlite")
    done, present = bring(args[0], hidden="--hidden" in sys.argv[1:])
    print(json.dumps({"added": done, "already": present, "hidden": "--hidden" in sys.argv[1:]}))
