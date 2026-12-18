#!/usr/bin/env python3
"""OPS-102: generate the frozen 667 missing coach recordings and merge indexes.

Reads the frozen list `ops-102-audio-manifest.json` (same directory): 44 lessons,
667 references = 667 new clips (speaker+text all unique, zero overlap with the
existing 3203 entries / 2773 clips). Existing clips are never overwritten:
a target file that already exists and probes valid is skipped, and new audio is
written to a temp file then renamed only if the target is still absent.

Voices/prosody match the existing platform config (manifest.json `voices`):
Xiaoxiao zh-CN-XiaoxiaoNeural (opening +2%/+2Hz, error -6%/-3Hz, else -4%/-2Hz),
Xiaoyi zh-CN-XiaoyiNeural (completion +6%/+5Hz, else +2%/+3Hz), volume +0%.
Clip hash/file naming matches ops-059: sha256(text\\nspeaker\\nvoice\\nrate\\npitch
\\nops-059-v1), file /audio/coach/v1/<hash[:24]>.mp3.

Usage (from repo root or anywhere):
  python3 apps/web/scripts/ops-102-generate-audio.py --check     # read-only audit
  python3 apps/web/scripts/ops-102-generate-audio.py             # generate + merge
  python3 apps/web/scripts/ops-102-generate-audio.py --limit=5   # smoke test
  python3 apps/web/scripts/ops-102-generate-audio.py --verify    # verify merged state

Deps: edge-tts (pip), ffmpeg/ffprobe. Behind an HTTP(S) proxy whose CONNECT
tunnel mangles aiohttp's WebSocket upgrade, set OPS102_PROXY (or https_proxy)
and SSL_CERT_FILE to a CA bundle that verifies the proxy chain; the script
then uses a manual CONNECT tunnel + `websockets` transport (pip install
websockets) with the same edge-tts protocol helpers. Without a proxy it uses
edge_tts.Communicate directly (the OPS-099 Claude environment path).
productionApproved stays false; usage stays internal-acceptance-only.
"""
import argparse
import asyncio
import base64
import collections
import hashlib
import json
import os
import re
import socket
import ssl
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

SCRIPT_DIR = Path(__file__).resolve().parent
APP_ROOT = SCRIPT_DIR.parent
FROZEN = SCRIPT_DIR / "ops-102-audio-manifest.json"
PUBLIC_DIR = APP_ROOT / "public"
MANIFEST_PATH = PUBLIC_DIR / "audio/coach/manifest.json"
INDEX_PATH = APP_ROOT / "src/features/lessons/voice/coach-audio-index.json"
REPORT_PATH = PUBLIC_DIR / "audio/coach/generation-report-ops102.json"


def load_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def speakable(text):
    text = re.sub(r"[\U0001F300-\U0001FAFF\u2600-\u27BF\uFE0F]", "", text)
    text = re.sub(r"（第\s*\d\s*层）", "", text)
    text = text.replace("→", "，然后")
    return re.sub(r"\s+", " ", text).strip()


def audio_hash(entry):
    payload = "\n".join([entry["text"], entry["speaker"], entry["voice"],
                         entry["rate"], entry["pitch"], "ops-059-v1"])
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def probe(path):
    """Full decode + duration/bytes/non-silence. Returns dict or raises."""
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration,size",
         "-of", "json", str(path)], capture_output=True, text=True)
    if out.returncode != 0:
        raise ValueError(f"ffprobe failed: {out.stderr.strip()}")
    fmt = json.loads(out.stdout).get("format", {})
    seconds = float(fmt.get("duration") or 0)
    size = int(fmt.get("size") or 0)
    if seconds <= 0.2 or size < 1000:
        raise ValueError(f"too short/small: {seconds}s {size}B")
    dec = subprocess.run(
        ["ffmpeg", "-v", "info", "-i", str(path), "-af", "volumedetect",
         "-f", "null", "-"], capture_output=True, text=True)
    if dec.returncode != 0:
        raise ValueError("ffmpeg decode failed")
    m = re.search(r"mean_volume:\s*(-?[\d.]+) dB", dec.stderr)
    mean_db = float(m.group(1)) if m else None
    if mean_db is None or mean_db <= -50:
        raise ValueError(f"silent or unmeasurable: mean_volume={mean_db}")
    data = Path(path).read_bytes()
    return {"durationSeconds": round(seconds, 2), "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(), "meanVolumeDb": mean_db}


def audit(frozen, manifest):
    entries = frozen["entries"]
    problems = []
    if len(entries) != 667:
        problems.append(f"frozen count {len(entries)} != 667")
    if len({e['audioKey'] for e in entries}) != len(entries):
        problems.append("duplicate audioKey in frozen list")
    if len({e['hash'] for e in entries}) != len(entries):
        problems.append("duplicate hash in frozen list")
    existing_keys = {e["audioKey"] for e in manifest["entries"]}
    existing_texts = {(e["speaker"], e["text"]) for e in manifest["entries"]}
    for e in entries:
        if speakable(e["text"]) != e["text"]:
            problems.append(f"{e['audioKey']}: text not speakable-normalized")
        if audio_hash(e) != e["hash"] or e["file"] != f"/audio/coach/v1/{e['hash'][:24]}.mp3":
            problems.append(f"{e['audioKey']}: hash/file mismatch")
        if e["audioKey"] in existing_keys and e["audioKey"] not in {
                x["audioKey"] for x in manifest["entries"] if x.get("family") == "ops-102"}:
            problems.append(f"{e['audioKey']}: collides with pre-OPS-102 entry")
        if (e["speaker"], e["text"]) in existing_texts and e["audioKey"] not in existing_keys:
            problems.append(f"{e['audioKey']}: text already recorded under another key")
    present = sum(1 for e in entries if (PUBLIC_DIR / e["file"].lstrip("/")).exists())
    return problems, present


def verify_consistency(frozen, manifest, index, report, public_dir=PUBLIC_DIR,
                       check_files=True):
    """Cross-check frozen list, generation report, manifest, runtime index
    and the actual MP3 files. Returns a list of problems (empty = pass).

    Catches a swapped/replaced recording (file sha256/bytes vs report),
    a wrong runtime-index mapping (index file/text vs manifest), and any
    drift between the four records. Read-only; never regenerates audio.
    """
    problems = []
    entries = frozen["entries"]
    if len(entries) != 667:
        problems.append(f"frozen count {len(entries)} != 667")
    man = {}
    for e in manifest["entries"]:
        if e["audioKey"] in man:
            problems.append(f"manifest duplicate audioKey {e['audioKey']}")
        man[e["audioKey"]] = e
    idx = {}
    for e in index["entries"]:
        if e["audioKey"] in idx:
            problems.append(f"index duplicate audioKey {e['audioKey']}")
        idx[e["audioKey"]] = e
    clips = {c["audioKey"]: c for c in report.get("clips", [])}
    if len(clips) != len(report.get("clips", [])):
        problems.append("generation report duplicate audioKey")
    if report.get("failed"):
        problems.append(f"generation report has failures: {report['failed'][:3]}")

    # Whole-index mapping must mirror the manifest exactly (all 3870).
    if set(idx) != set(man):
        problems.append(
            f"index/manifest key sets differ: "
            f"index-only={sorted(set(idx) - set(man))[:5]} "
            f"manifest-only={sorted(set(man) - set(idx))[:5]}")
    for key, ie in idx.items():
        me = man.get(key)
        if me and (ie["file"] != me["file"] or ie["text"] != me["text"]
                   or ie["speaker"] != me["speaker"]
                   or ie["category"] != me["category"]):
            problems.append(f"{key}: index mapping != manifest")

    ops102 = [e for e in manifest["entries"] if e.get("family") == "ops-102"]
    if len(ops102) != 667:
        problems.append(f"manifest ops-102 entries {len(ops102)} != 667")
    for e in entries:
        key = e["audioKey"]
        me = man.get(key)
        if me is None:
            problems.append(f"{key}: missing from manifest")
            continue
        for field in ("lessonId", "category", "speaker", "text", "voice",
                      "rate", "pitch", "hash", "file"):
            if me.get(field) != e[field]:
                problems.append(f"{key}: manifest {field} != frozen list")
        if me.get("family") != "ops-102" or me.get("available") is not True:
            problems.append(f"{key}: manifest family/available wrong")
        clip = clips.get(key)
        if clip is None:
            problems.append(f"{key}: missing from generation report")
            continue
        if clip.get("bytes") != me.get("bytes"):
            problems.append(f"{key}: report bytes != manifest bytes")
        if check_files:
            target = public_dir / e["file"].lstrip("/")
            if not target.exists():
                problems.append(f"{key}: missing file {e['file']}")
                continue
            data = target.read_bytes()
            if len(data) != clip.get("bytes"):
                problems.append(f"{key}: file bytes {len(data)} != report {clip.get('bytes')}")
            if hashlib.sha256(data).hexdigest() != clip.get("sha256"):
                problems.append(f"{key}: file sha256 != generation report (replaced recording?)")

    summary = manifest.get("summary", {})
    unique_files = {e["file"] for e in manifest["entries"]}
    expected = {"occurrences": len(manifest["entries"]),
                "uniqueClips": len(unique_files)}
    for field, want in expected.items():
        if summary.get(field) != want:
            problems.append(f"manifest summary {field}={summary.get(field)} != {want}")
    if check_files:
        missing = [f for f in unique_files
                   if not (public_dir / f.lstrip("/")).exists()]
        if summary.get("missingClips") != len(missing):
            problems.append(
                f"manifest summary missingClips={summary.get('missingClips')} "
                f"!= actual {len(missing)}")
        if summary.get("availableClips") != len(unique_files) - len(missing):
            problems.append("manifest summary availableClips != actual")
    return problems


async def synth_direct(entry):
    import edge_tts
    comm = edge_tts.Communicate(entry["text"], entry["voice"], rate=entry["rate"],
                                pitch=entry["pitch"], volume=entry.get("volume", "+0%"))
    chunks = bytearray()
    async for chunk in comm.stream():
        if chunk["type"] == "audio":
            chunks += chunk["data"]
    return bytes(chunks)


def _tunnel(proxy_url, host, port=443):
    p = urlparse(proxy_url)
    sock = socket.create_connection((p.hostname, p.port), timeout=30)
    lines = [f"CONNECT {host}:{port} HTTP/1.1", f"Host: {host}:{port}"]
    if p.username:
        auth = base64.b64encode(f"{p.username}:{p.password or ''}".encode()).decode()
        lines.append(f"Proxy-Authorization: Basic {auth}")
    sock.sendall(("\r\n".join(lines) + "\r\n\r\n").encode())
    resp = b""
    while b"\r\n\r\n" not in resp:
        part = sock.recv(4096)
        if not part:
            raise ConnectionError("proxy closed during CONNECT")
        resp += part
    if b" 200 " not in resp.split(b"\r\n")[0]:
        raise ConnectionError(f"CONNECT rejected: {resp.splitlines()[0]!r}")
    return sock


async def synth_tunnel(entry, proxy_url):
    """edge-tts protocol over a manual CONNECT tunnel (aiohttp proxy fallback)."""
    import websockets
    from edge_tts.config import TTSConfig
    from edge_tts.constants import SEC_MS_GEC_VERSION, WSS_HEADERS, WSS_URL
    from edge_tts.drm import DRM
    from edge_tts.protocol import (connect_id, date_to_string,
                                   get_headers_and_data, mkssml,
                                   ssml_headers_plus_data)
    url = (f"{WSS_URL}&ConnectionId={connect_id()}"
           f"&Sec-MS-GEC={DRM.generate_sec_ms_gec()}"
           f"&Sec-MS-GEC-Version={SEC_MS_GEC_VERSION}")
    host = urlparse(url).hostname
    sock = _tunnel(proxy_url, host)
    cafile = os.environ.get("SSL_CERT_FILE")
    ctx = ssl.create_default_context(cafile=cafile) if cafile else ssl.create_default_context()
    headers = {k: v for k, v in DRM.headers_with_muid(WSS_HEADERS).items()
               if k not in ("Sec-WebSocket-Version", "Accept-Encoding")}
    audio = bytearray()
    async with websockets.connect(url, sock=sock, ssl=ctx, server_hostname=host,
                                  additional_headers=headers, max_size=None) as ws:
        await ws.send(
            f"X-Timestamp:{date_to_string()}\r\n"
            "Content-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n"
            '{"context":{"synthesis":{"audio":{"metadataoptions":'
            '{"sentenceBoundaryEnabled":"true","wordBoundaryEnabled":"false"},'
            '"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}')
        cfg = TTSConfig(voice=entry["voice"], rate=entry["rate"],
                        volume=entry.get("volume", "+0%"), pitch=entry["pitch"],
                        boundary="SentenceBoundary")
        # Communicate escapes text before mkssml; mirror that here so texts
        # containing <, > or & stay valid SSML.
        from xml.sax.saxutils import escape as xml_escape
        await ws.send(ssml_headers_plus_data(connect_id(), date_to_string(),
                                             mkssml(cfg, xml_escape(entry["text"]))))
        async for msg in ws:
            if isinstance(msg, str):
                data = msg.encode("utf-8")
                params, _ = get_headers_and_data(data, data.find(b"\r\n\r\n"))
                if params.get(b"Path") == b"turn.end":
                    break
            else:
                header_len = int.from_bytes(msg[:2], "big")
                params, data = get_headers_and_data(msg, header_len)
                if params.get(b"Path") == b"audio":
                    audio += data
    if not audio:
        raise ValueError("no audio received")
    return bytes(audio)


async def generate_one(entry, proxy_url, retries=2):
    target = PUBLIC_DIR / entry["file"].lstrip("/")
    if target.exists():
        info = probe(target)  # raises if corrupt; never overwrite
        return {"audioKey": entry["audioKey"], "status": "skipped-existing", **info}
    last = None
    for _ in range(retries + 1):
        try:
            data = await (synth_tunnel(entry, proxy_url) if proxy_url
                          else synth_direct(entry))
            target.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile(dir=target.parent, suffix=".tmp",
                                             delete=False) as fh:
                fh.write(data)
                tmp = Path(fh.name)
            try:
                info = probe(tmp)
                if target.exists():  # raced with another writer; keep existing
                    tmp.unlink()
                    return {"audioKey": entry["audioKey"],
                            "status": "skipped-existing", **probe(target)}
                tmp.rename(target)
            except BaseException:
                tmp.unlink(missing_ok=True)
                raise
            return {"audioKey": entry["audioKey"], "status": "generated", **info}
        except Exception as exc:  # noqa: BLE001 - reported, retried, then surfaced
            last = exc
            await asyncio.sleep(2)
    raise RuntimeError(f"{entry['audioKey']}: {last}")


def merge(frozen, results):
    """Append OPS-102 entries to manifest + runtime index, preserving existing."""
    manifest = load_json(MANIFEST_PATH)
    index = load_json(INDEX_PATH)
    by_key = {r["audioKey"]: r for r in results}
    existing_keys = {e["audioKey"] for e in manifest["entries"]}
    added = 0
    for e in frozen["entries"]:
        if e["audioKey"] in existing_keys:
            continue
        r = by_key[e["audioKey"]]
        manifest["entries"].append({
            "audioKey": e["audioKey"], "lessonId": e["lessonId"],
            "lessonTitle": e["lessonTitle"], "category": e["category"],
            "speaker": e["speaker"], "text": e["text"], "voice": e["voice"],
            "rate": e["rate"], "pitch": e["pitch"], "hash": e["hash"],
            "file": e["file"], "available": True, "bytes": r["bytes"],
            "durationSeconds": r["durationSeconds"], "family": "ops-102",
        })
        index["entries"].append({
            "audioKey": e["audioKey"], "speaker": e["speaker"],
            "category": e["category"], "text": e["text"], "file": e["file"],
        })
        added += 1
    # lessons summary: add new lessons / extend counts, never drop existing rows
    lessons = {row["lessonId"]: row for row in manifest["lessons"]}
    for e in frozen["entries"]:
        row = lessons.get(e["lessonId"])
        if row is None:
            row = {"lessonId": e["lessonId"], "title": e["lessonTitle"],
                   "steps": 0, "counts": {}}
            manifest["lessons"].append(row)
            lessons[e["lessonId"]] = row
    # recount only OPS-102 lesson rows from manifest entries to stay idempotent
    counts = collections.defaultdict(collections.Counter)
    for e in manifest["entries"]:
        counts[e["lessonId"]][e["category"]] += 1
    for lesson_id in {e["lessonId"] for e in frozen["entries"]}:
        lessons[lesson_id]["counts"] = dict(counts[lesson_id])
    # summary totals count unique clips, matching the ops-059 generator
    unique = {}
    for e in manifest["entries"]:
        unique[e["file"]] = (e["bytes"], e["durationSeconds"])
    manifest["summary"] = {
        "lessons": len(manifest["lessons"]),
        "steps": sum(row.get("steps", 0) for row in manifest["lessons"]),
        "occurrences": len(manifest["entries"]),
        "uniqueClips": len(unique),
        "availableClips": sum(1 for f in unique if (PUBLIC_DIR / f.lstrip("/")).exists()),
        "missingClips": sum(1 for f in unique if not (PUBLIC_DIR / f.lstrip("/")).exists()),
        "totalBytes": sum(v[0] for v in unique.values()),
        "totalDurationSeconds": round(sum(v[1] for v in unique.values()), 2),
    }
    manifest["generatedAt"] = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    index["generatedAt"] = manifest["generatedAt"]
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
                             encoding="utf-8")
    INDEX_PATH.write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n",
                          encoding="utf-8")
    return added, manifest["summary"]


async def main_async(args):
    frozen = load_json(FROZEN)
    manifest = load_json(MANIFEST_PATH)
    problems, present = audit(frozen, manifest)
    print(f"frozen={len(frozen['entries'])} present={present} "
          f"existingEntries={len(manifest['entries'])} problems={len(problems)}")
    for p in problems[:20]:
        print("PROBLEM", p)
    if problems:
        return 1
    if args.check:
        return 0
    if args.verify:
        bad = verify_consistency(frozen, manifest, load_json(INDEX_PATH),
                                 load_json(REPORT_PATH))
        for e in frozen["entries"]:
            target = PUBLIC_DIR / e["file"].lstrip("/")
            if not target.exists():
                continue  # already reported by verify_consistency
            try:
                probe(target)
            except Exception as exc:  # noqa: BLE001
                bad.append(f"{e['audioKey']}: {exc}")
        print(f"verify bad={len(bad)}")
        for b in bad[:20]:
            print("BAD", b)
        return 1 if bad else 0
    proxy_url = os.environ.get("OPS102_PROXY") or os.environ.get("https_proxy") \
        or os.environ.get("HTTPS_PROXY") or ""
    todo = frozen["entries"][:args.limit] if args.limit else frozen["entries"]
    sem = asyncio.Semaphore(args.concurrency)
    results, failures = [], []

    async def worker(entry):
        async with sem:
            try:
                r = await generate_one(entry, proxy_url, retries=args.retries)
                results.append(r)
                if len(results) % 50 == 0:
                    print(f"progress {len(results)}/{len(todo)}", flush=True)
            except Exception as exc:  # noqa: BLE001
                failures.append(str(exc))
                print("FAIL", exc, flush=True)

    await asyncio.gather(*(worker(e) for e in todo))
    results.sort(key=lambda r: r["audioKey"])
    report = {"taskId": "OPS-102",
              "generatedAt": datetime.now(timezone.utc).isoformat(),
              "requested": len(todo),
              "generated": sum(1 for r in results if r["status"] == "generated"),
              "skippedExisting": sum(1 for r in results if r["status"] == "skipped-existing"),
              "failed": failures, "clips": results}
    REPORT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n",
                           encoding="utf-8")
    print(f"generated={report['generated']} skipped={report['skippedExisting']} "
          f"failed={len(failures)} report={REPORT_PATH}")
    if failures:
        return 1
    if not args.limit:
        added, summary = merge(frozen, results)
        print(f"merged added={added} summary={summary}")
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--check", action="store_true", help="read-only audit")
    ap.add_argument("--verify", action="store_true", help="verify files + index")
    ap.add_argument("--limit", type=int, default=0, help="only first N (smoke)")
    ap.add_argument("--concurrency", type=int, default=4)
    ap.add_argument("--retries", type=int, default=2)
    sys.exit(asyncio.run(main_async(ap.parse_args())))


if __name__ == "__main__":
    main()
