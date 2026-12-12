#!/usr/bin/env python3
"""Add (or update) one entry in links/links.json, one entry per line.

From a video's script.json (needs top-level "direct_link" and "link"):
    python3 links/add.py --from-script studio/script.json

By hand:
    python3 links/add.py --slug chatgpt-astra --title "GPT-6.3 Astra" \
        --desc "سطر واحد بالعربي" --url https://chatgpt.com --tags "astra,استرا"

--date defaults to today in Amman. An existing slug is replaced only with --replace.
"""
import argparse
import json
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE / "links.json"


def today_amman():
    return (datetime.now(timezone.utc) + timedelta(hours=3)).date().isoformat()


def write(entries):
    lines = [json.dumps(e, ensure_ascii=False) for e in entries]
    DATA.write_text("[\n" + ",\n".join(lines) + "\n]\n", encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--from-script")
    ap.add_argument("--slug")
    ap.add_argument("--title")
    ap.add_argument("--desc", default="")
    ap.add_argument("--url")
    ap.add_argument("--tags", default="")
    ap.add_argument("--date", default=None)
    ap.add_argument("--replace", action="store_true")
    a = ap.parse_args()

    entry = {}
    if a.from_script:
        s = json.loads(Path(a.from_script).read_text(encoding="utf-8"))
        link = s.get("link") or {}
        entry = {
            "slug": link.get("slug"),
            "title": link.get("title"),
            "desc": link.get("desc", ""),
            "url": s.get("direct_link") or link.get("url"),
            "tags": link.get("tags", []),
        }
    for key in ("slug", "title", "url"):
        if getattr(a, key):
            entry[key] = getattr(a, key)
    if a.desc:
        entry["desc"] = a.desc
    if a.tags:
        entry["tags"] = [t.strip() for t in a.tags.split(",") if t.strip()]
    entry["date"] = a.date or entry.get("date") or today_amman()
    missing = [k for k in ("slug", "title", "url") if not entry.get(k)]
    if missing:
        sys.exit(f"missing: {', '.join(missing)}")
    entry = {k: entry[k] for k in ("slug", "title", "desc", "url", "date", "tags") if entry.get(k) not in (None, "", [])}

    entries = json.loads(DATA.read_text(encoding="utf-8"))
    idx = next((i for i, e in enumerate(entries) if e["slug"] == entry["slug"]), None)
    if idx is not None and not a.replace:
        sys.exit(f"slug '{entry['slug']}' already exists; pass --replace to update it")
    old = list(entries)
    if idx is None:
        entries.append(entry)
    else:
        entries[idx] = entry
    write(entries)
    check = subprocess.run([sys.executable, str(HERE / "build.py"), "--check"])
    if check.returncode:
        write(old)
        sys.exit("not saved: links.json would be invalid")
    print(("updated" if idx is not None else "added"), entry["slug"], "->", entry["url"])


if __name__ == "__main__":
    main()
