"""Preferences stay outside the board database and its scheduled backup."""
from contextlib import closing
from pathlib import Path
import time

from storage import connect

RETENTION = 365 * 86400


def store_path(database):
    return Path(str(database) + ".resource-email.sqlite")


def initialize(database):
    with closing(connect(store_path(database))) as store:
        store.execute("""CREATE TABLE IF NOT EXISTS preferences (
            member_key TEXT PRIMARY KEY, email TEXT, changed INTEGER NOT NULL, expires INTEGER NOT NULL,
            notice TEXT NOT NULL, revision TEXT NOT NULL, epoch TEXT)""")


def purge(database):
    path = store_path(database)
    if path.is_file():
        with closing(connect(database)) as accounts:
            revocations = [(row["name"].split(":", 1)[1], int(row["value"])) for row in
                           accounts.execute("SELECT name,value FROM settings WHERE name GLOB 'resource-email-forget:*'")]
            epoch = accounts.execute("SELECT value FROM settings WHERE name='resource-email-epoch'").fetchone()
            floor = accounts.execute("SELECT value FROM settings WHERE name='resource-email-restore-floor'").fetchone()
        with closing(connect(path)) as store:
            store.execute("DELETE FROM preferences WHERE expires<=? OR changed<=? OR epoch IS NOT ?",
                          (int(time.time()), int(floor[0]) if floor else 0, epoch[0] if epoch else None))
            store.executemany("DELETE FROM preferences WHERE member_key=? AND changed<=?", revocations)
