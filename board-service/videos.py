"""Operator MP4 uploads. Keep videos in the board snapshot with their parent posts."""
from contextlib import closing
import json
import math
import re
import sqlite3
import subprocess
from tempfile import TemporaryDirectory
from pathlib import Path

from flask import Response, abort, request
from werkzeug.exceptions import RequestedRangeNotSatisfiable

MAX_VIDEO = 32 * 1024**2
VIDEO_STORAGE = 256 * 1024**2
CHUNK = 256 * 1024


class VideoUnavailable(RuntimeError):
    """The server cannot inspect uploads at the moment."""


def complete_segment_index(data, start, end, boundaries):
    """Check the bytes promised by an ISO BMFF segment index, even at an intact box boundary."""
    version = data[start:start + 1]
    if version not in (b"\x00", b"\x01"):
        return False
    width = 4 if version == b"\x00" else 8
    offset_at = start + 12 + width
    entries = offset_at + width + 4
    if entries > end:
        return False
    count = int.from_bytes(data[entries-2:entries], "big")
    table_end = entries + count * 12
    if table_end > end:
        return False
    referenced_end = end + int.from_bytes(data[offset_at:offset_at+width], "big")
    for entry in range(entries, table_end, 12):
        boundaries.add(referenced_end)
        referenced_end += int.from_bytes(data[entry:entry+4], "big") & 0x7fffffff
        boundaries.add(referenced_end)
    return referenced_end <= len(data)


def complete_boxes(data):
    """A regular box declares its full extent; a zero size extends to EOF."""
    boundaries = set()
    offset = 0
    while offset < len(data):
        boundaries.discard(offset)
        header = 8
        if offset + header > len(data):
            return False
        size = int.from_bytes(data[offset:offset + 4], "big")
        if size == 0:
            size = len(data) - offset
        elif size == 1:
            header = 16
            size = int.from_bytes(data[offset + 8:offset + header], "big")
        if size < header or size > len(data) - offset:
            return False
        if data[offset+4:offset+8] == b"sidx" and not complete_segment_index(data, offset + header, offset + size, boundaries):
            return False
        offset += size
    boundaries.discard(offset)
    return not boundaries


def read_mp4(stream):
    data = stream.read(MAX_VIDEO + 1)
    if len(data) > MAX_VIDEO:
        raise ValueError("동영상은 32MB까지 올릴 수 있습니다.")
    invalid = "H.264 영상과 AAC 소리를 담은 MP4를 선택해 주세요. 무음 영상도 올릴 수 있습니다."
    if len(data) < 16 or data[4:8] != b"ftyp" or data[8:12] == b"qt  " or not complete_boxes(data):
        raise ValueError(invalid)
    with TemporaryDirectory() as folder:
        path = Path(folder) / "upload.mp4"
        path.write_bytes(data)
        try:
            result = subprocess.run([
                "ffprobe", "-v", "error", "-protocol_whitelist", "file", "-f", "mov", "-ignore_editlist", "1", "-count_packets",
                "-show_entries", "format=duration:stream=codec_type,codec_name,pix_fmt,nb_read_packets,nb_frames:stream_disposition=attached_pic",
                "-of", "json", str(path)
            ], capture_output=True, check=True, timeout=8)
            # Decode the selected tracks to check packet contents as well as their lengths.
            # FFmpeg 6 can log decoder errors and still return success.
            with (Path(folder) / "decode-errors").open("wb") as errors:
                subprocess.run([
                    "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-threads", "2", "-protocol_whitelist", "file",
                    "-f", "mov", "-ignore_editlist", "1", "-i", str(path), "-map", "0:V", "-map", "0:a?",
                    "-enc_time_base:v", "demux", "-f", "null", "-"
                ], stdout=subprocess.DEVNULL, stderr=errors, check=True, timeout=24)
                if errors.tell():
                    raise ValueError(invalid)
            info = json.loads(result.stdout)
            duration = float(info.get("format", {}).get("duration", "0"))
        except OSError as exc:
            raise VideoUnavailable("동영상을 확인하는 도구를 실행할 수 없습니다. 잠시 뒤 다시 시도해 주세요.") from exc
        except subprocess.TimeoutExpired as exc:
            raise ValueError("동영상 확인 시간이 초과됐습니다. 길이나 해상도를 줄여 다시 시도해 주세요.") from exc
        except (ValueError, subprocess.CalledProcessError) as exc:
            raise ValueError(invalid) from exc
    videos = [s for s in info.get("streams", [])
              if s.get("codec_type") == "video" and not s.get("disposition", {}).get("attached_pic")]
    sound = [s for s in info.get("streams", []) if s.get("codec_type") == "audio"]
    if result.stderr:
        raise ValueError(invalid)
    for media in videos + sound:
        packets = media.get("nb_read_packets", "0")
        frames = media.get("nb_frames", "0")
        if not packets.isdecimal() or int(packets) == 0 or (frames.isdecimal() and int(frames) > int(packets)):
            raise ValueError(invalid)
    if (not math.isfinite(duration) or duration <= 0 or len(videos) != 1
            or videos[0].get("codec_name") != "h264"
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
    header = request.headers.get("Range", "")
    # A player may request multiple disjoint ranges in any order. Serve a whole
    # representation for multipart or unknown units, without parsing their members.
    single_bytes = header.partition("=")[0].strip().lower() == "bytes" and "," not in header
    if request.method == "GET" and single_bytes and "If-Range" not in request.headers:
        if re.fullmatch(r"bytes\s*=\s*-0+", header.strip(), re.IGNORECASE):
            raise RequestedRangeNotSatisfiable(length=size)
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
