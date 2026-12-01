"""Operator MP4 uploads. Keep videos in the board snapshot with their parent posts."""
from contextlib import closing
import json
import math
import sqlite3
import subprocess
from tempfile import TemporaryDirectory
from pathlib import Path

from flask import Response, abort, request
from werkzeug.exceptions import RequestedRangeNotSatisfiable

MAX_VIDEO = 32 * 1024**2
VIDEO_STORAGE = 256 * 1024**2
CHUNK = 256 * 1024


def read_mp4(stream):
    data = stream.read(MAX_VIDEO + 1)
    if len(data) > MAX_VIDEO:
        raise ValueError("동영상은 32MB까지 올릴 수 있습니다.")
    invalid = "H.264 영상과 AAC 소리를 담은 MP4를 선택해 주세요. 무음 영상도 올릴 수 있습니다."
    if len(data) < 16 or data[4:8] != b"ftyp" or data[8:12] == b"qt  ":
        raise ValueError(invalid)
    with TemporaryDirectory() as folder:
        path = Path(folder) / "upload.mp4"
        path.write_bytes(data)
        try:
            result = subprocess.run([
                "ffprobe", "-v", "error", "-protocol_whitelist", "file", "-f", "mov",
                "-show_entries", "format=duration:stream=codec_type,codec_name,pix_fmt:stream_disposition=attached_pic",
                "-of", "json", str(path)
            ], capture_output=True, check=True, timeout=8)
            info = json.loads(result.stdout)
            duration = float(info.get("format", {}).get("duration", "0"))
        except (ValueError, subprocess.CalledProcessError, subprocess.TimeoutExpired) as exc:
            raise ValueError(invalid) from exc
    videos = [s for s in info.get("streams", []) if s.get("codec_type") == "video"]
    sound = [s for s in info.get("streams", []) if s.get("codec_type") == "audio"]
    if (not math.isfinite(duration) or duration <= 0 or len(videos) != 1
            or videos[0].get("codec_name") != "h264" or videos[0].get("disposition", {}).get("attached_pic")
            or videos[0].get("pix_fmt") not in {"yuv420p", "yuvj420p"}
            or any(s.get("codec_name") != "aac" for s in sound)):
        raise ValueError(invalid)
    return data


def save_video(db, post, data):
    used = db.execute("SELECT COALESCE(SUM(size), 0) FROM videos").fetchone()[0]
    if used + len(data) > VIDEO_STORAGE:
        raise ValueError("동영상 저장 공간이 부족합니다. 기존 영상을 정리한 뒤 다시 시도해 주세요.")
    db.execute("INSERT INTO videos(post, size, data) VALUES (?, ?, ?)", (post, len(data), data))


def video_response(db, database, pid):
    """Called only after the same visibility check used for the HTML post."""
    row = db.execute("SELECT id, size FROM videos WHERE post=?", (pid,)).fetchone()
    if not row:
        abort(404)
    ident, size = row
    start, stop, status = 0, size, 200
    headers = {"Accept-Ranges": "bytes"}
    if request.method == "GET" and "Range" in request.headers and "If-Range" not in request.headers:
        ranges = request.range
        bounds = ranges.range_for_length(size) if ranges else None
        if ranges and ranges.units == "bytes" and len(ranges.ranges) == 1 and ranges.ranges[0][0] <= -size:
            bounds = (0, size)
        if bounds is None:
            raise RequestedRangeNotSatisfiable(length=size)
        start, stop = bounds
        status = 206
        headers["Content-Range"] = f"bytes {start}-{stop - 1}/{size}"

    def chunks():
        # Release the SQLite read transaction before yielding to a slow client.
        # AUTOINCREMENT prevents a deleted video's rowid being reused mid-stream.
        with closing(sqlite3.connect(database)) as conn:
            for offset in range(start, stop, CHUNK):
                with conn.blobopen("videos", "data", ident, readonly=True) as blob:
                    blob.seek(offset)
                    part = blob.read(min(CHUNK, stop - offset))
                yield part

    response = Response(chunks() if request.method == "GET" else None, status=status,
                        headers=headers, mimetype="video/mp4")
    response.content_length = stop - start
    return response
