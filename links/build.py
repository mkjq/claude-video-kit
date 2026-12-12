#!/usr/bin/env python3
"""Build the links hub into links/_site.

    python3 links/build.py            # uses config.json
    python3 links/build.py --check    # validate links.json only

Output: index.html (search page), 404.html (any unknown short path
redirects or searches), <slug>/index.html (redirect to the direct link),
fonts/, and CNAME when config.json has a domain.
No network, no dependencies: standard library only.
"""
import html
import json
import re
import shutil
import sys
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / "_site"
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
RESERVED = {"fonts", "index", "404", "cname", "assets"}
FIELDS = {"slug", "title", "desc", "url", "date", "tags"}


def load_links():
    data = json.loads((HERE / "links.json").read_text(encoding="utf-8"))
    if not isinstance(data, list):
        sys.exit("links.json: must be a list")
    seen = set()
    for n, it in enumerate(data, 1):
        where = f"links.json entry {n}"
        extra = set(it) - FIELDS
        if extra:
            sys.exit(f"{where}: unknown fields {sorted(extra)}")
        for key in ("slug", "title", "url", "date"):
            if not isinstance(it.get(key), str) or not it[key].strip():
                sys.exit(f"{where}: '{key}' is required")
        slug = it["slug"]
        if not SLUG_RE.match(slug) or slug in RESERVED:
            sys.exit(f"{where}: slug '{slug}' must be lowercase a-z, 0-9 and dashes")
        if slug in seen:
            sys.exit(f"{where}: slug '{slug}' is used twice")
        seen.add(slug)
        if not it["url"].startswith("https://"):
            sys.exit(f"{where}: url must start with https://")
        date.fromisoformat(it["date"])
        tags = it.get("tags", [])
        if not isinstance(tags, list) or not all(isinstance(t, str) for t in tags):
            sys.exit(f"{where}: tags must be a list of words")
    return data


def json_for_html(obj):
    # Safe inside <script type="application/json">
    return (json.dumps(obj, ensure_ascii=False)
            .replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026"))


def redirect_page(it, base, site_name):
    url = html.escape(it["url"], quote=True)
    title = html.escape(it["title"])
    return f"""<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url={url}">
<link rel="canonical" href="{url}">
<title>{title} | {html.escape(site_name)}</title>
<style>body{{margin:0;min-height:100vh;display:grid;place-items:center;background:#151414;color:#f4ede1;font-family:"Segoe UI",Tahoma,system-ui,sans-serif;text-align:center;padding:24px}}a{{color:#e5383b;font-weight:700}}</style>
</head>
<body>
<p>جاري فتح {title}…<br><a href="{url}" rel="noopener">إذا ما فتح، اضغط هون</a><br><br><a href="{html.escape(base)}">كل الروابط</a></p>
<script>location.replace({json_for_html(it["url"])});</script>
</body>
</html>
"""


def main():
    links = load_links()
    if "--check" in sys.argv:
        print(f"ok: {len(links)} links")
        return
    cfg = json.loads((HERE / "config.json").read_text(encoding="utf-8"))
    domain = (cfg.get("domain") or "").strip()
    base = "/" if domain else cfg.get("repo_path", "/")
    host = domain if domain else "mkjq.github.io"
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    shutil.copytree(HERE / "fonts", OUT / "fonts")

    tpl = (HERE / "template.html").read_text(encoding="utf-8")
    public = [{k: it[k] for k in ("slug", "title", "desc", "url", "date", "tags") if k in it} for it in links]

    def page(mode):
        out = tpl
        for k, v in {
            "{{TITLE}}": html.escape(f"روابط {cfg['site_name']}"),
            "{{TAGLINE}}": html.escape(cfg["tagline"]),
            "{{SITE_NAME}}": html.escape(cfg["site_name"]),
            "{{ROBOTS}}": '<meta name="robots" content="noindex">' if mode == "404" else "",
            "{{BASE}}": base,
            "{{HOST}}": host,
            "{{MODE}}": mode,
            "{{DATA}}": json_for_html(public),
        }.items():
            out = out.replace(k, v)
        return out

    (OUT / "index.html").write_text(page("index"), encoding="utf-8")
    (OUT / "404.html").write_text(page("404"), encoding="utf-8")
    for it in links:
        d = OUT / it["slug"]
        d.mkdir()
        (d / "index.html").write_text(redirect_page(it, base, cfg["site_name"]), encoding="utf-8")
    (OUT / ".nojekyll").write_text("", encoding="utf-8")
    if domain:
        (OUT / "CNAME").write_text(domain + "\n", encoding="utf-8")
    print(f"built {len(links)} links -> {OUT} (base {base}{', domain ' + domain if domain else ''})")


if __name__ == "__main__":
    main()
