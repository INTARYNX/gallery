#!/usr/bin/env python3
"""SEO build for Intarynx's Gallery.

- artworks/*.html: title, description, canonical, sharing tags and structured data in the
  head; a small link back to the gallery at the end of the body, with the title and the
  description for screen readers. The artwork itself is never changed: no doctype, no
  tag and no style is added around it, and the link removes itself inside the gallery's
  viewer and in the screenshot pipeline (file://).
- index.html: every canvas as a real link, readable without JavaScript.
- sitemap.xml and robots.txt.

Titles and descriptions come from artworks.json. Idempotent: running it again replaces the
blocks written before. The pipeline runs it on its own.

Usage:  python seo_build.py
"""
import html
import json
import re
import subprocess
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ARTWORKS_DIR = ROOT / "artworks"
SCREENSHOTS_DIR = ROOT / "screenshots"
JSON_FILE = ROOT / "artworks.json"
INDEX_FILE = ROOT / "index.html"

SITE = "https://gallery.intarynx.com"
SITE_NAME = "Intarynx's Gallery"
SUFFIX = "Generative art in JavaScript by Intarynx, running live in your browser."

HEAD = ("<!-- ix-seo-head:start -->", "<!-- ix-seo-head:end -->")
BODY = ("<!-- ix-seo-body:start -->", "<!-- ix-seo-body:end -->")


# -- helpers ---------------------------------------------------------------
def esc(text: str) -> str:
    """HTML-escape, in pure ASCII: some artworks do not declare their encoding."""
    out = html.escape(text, quote=True)
    return "".join(ch if ord(ch) < 128 else f"&#{ord(ch)};" for ch in out)


def read_raw(path: Path) -> str:
    return path.read_bytes().decode("utf-8", errors="surrogateescape")


def write_if_changed(path: Path, text: str) -> bool:
    data = text.encode("utf-8", errors="surrogateescape")
    if path.exists() and path.read_bytes().replace(b"\r\n", b"\n") == data.replace(b"\r\n", b"\n"):
        return False
    path.write_bytes(data)
    return True


def strip_block(text: str, marks) -> str:
    return re.sub(re.escape(marks[0]) + r".*?" + re.escape(marks[1]) + r"\r?\n?", "", text, flags=re.S)


def json_ld(graph) -> str:
    data = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=True)
    return '<script type="application/ld+json">' + data.replace("<", "\\u003c") + "</script>"


# -- artworks --------------------------------------------------------------
def head_block(art_id: str, title: str, desc: str) -> str:
    url = f"{SITE}/artworks/{art_id}.html"
    shot = (SCREENSHOTS_DIR / f"{art_id}.png").exists()
    img = f"{SITE}/screenshots/{art_id}.png" if shot else f"{SITE}/social.jpg"
    full = f"{desc} {SUFFIX}"
    t, d = esc(f"{title}: generative art by Intarynx"), esc(full)
    ld = json_ld([
        {
            "@type": "VisualArtwork", "name": title, "url": url, "image": img, "description": full,
            "artform": "Generative art", "artMedium": "JavaScript, HTML canvas",
            "creator": {"@type": "Person", "name": "Intarynx", "url": "https://www.intarynx.com/"},
            "isPartOf": {"@type": "CollectionPage", "name": SITE_NAME, "url": f"{SITE}/"},
        },
        {
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": SITE_NAME, "item": f"{SITE}/"},
                {"@type": "ListItem", "position": 2, "name": title, "item": url},
            ],
        },
    ])
    return f"""{HEAD[0]}
<title>{t}</title>
<meta name="description" content="{d}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="{url}">
<meta property="og:type" content="article">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{t}">
<meta property="og:description" content="{d}">
<meta property="og:image" content="{img}">
<meta property="og:image:alt" content="{esc(desc)}">
<meta property="og:site_name" content="{esc(SITE_NAME)}">
<meta name="twitter:card" content="summary_large_image">
{ld}
{HEAD[1]}
"""


LINK_CSS = (
    "all:initial;position:fixed;left:10px;bottom:10px;z-index:2147483000;padding:7px 10px;"
    "font:700 12px/1 'Courier New',monospace;color:#fff;background:rgba(0,0,0,.6);"
    "opacity:.7;cursor:pointer;text-decoration:none"
)
READER_CSS = (
    "all:initial;position:fixed;left:0;bottom:0;width:1px;height:1px;overflow:hidden;"
    "clip-path:inset(50%);white-space:nowrap"
)


def body_block(title: str, desc: str) -> str:
    return (
        f'{BODY[0]}\n<aside id="ix-about" lang="en" style="all:initial;position:fixed" aria-label="About this artwork">'
        f'<div style="{READER_CSS}"><h1>{esc(title)}</h1><p>{esc(desc)} {SUFFIX}</p></div>'
        f'<a href="/#canvases" style="{LINK_CSS}">&larr; {esc(SITE_NAME)}</a></aside>'
        "<script>if(window.top!==window||location.protocol==='file:')"
        f"document.getElementById('ix-about').remove();</script>\n{BODY[1]}\n"
    )


def inject(path: Path, title: str, desc: str) -> bool:
    text = strip_block(strip_block(read_raw(path), HEAD), BODY)
    eol = "\r\n" if "\r\n" in text else "\n"

    # Head: after the encoding and the viewport, where the page's own title was.
    end = re.search(r"</head>", text, re.I)
    if end:
        head = re.sub(r"[ \t]*<title\b[^>]*>.*?</title>[ \t]*(\r?\n)?", "", text[: end.start()], flags=re.S | re.I)
        text, at = head + text[end.start():], len(head)
    else:
        # No head tag: the parser opens it for whatever comes first after these.
        m = re.match(r"\s*(<!doctype[^>]*>)?\s*(<html\b[^>]*>)?\s*(<head\b[^>]*>)?\s*(<meta\b[^>]*>\s*)*", text, re.I)
        at = m.end()
        text = text[:at] + re.sub(r"<title\b[^>]*>.*?</title>", "", text[at:], count=1, flags=re.S | re.I)
    art_id = path.stem
    text = text[:at] + head_block(art_id, title, desc).replace("\n", eol) + text[at:]

    ends = [m.start() for m in re.finditer(r"</body>", text, re.I)] or [m.start() for m in re.finditer(r"</html>", text, re.I)]
    at = ends[-1] if ends else len(text)
    text = text[:at] + body_block(title, desc).replace("\n", eol) + text[at:]
    return write_if_changed(path, text)


# -- index, sitemap, robots ------------------------------------------------
def fill(text: str, name: str, content: str) -> str:
    start, end = f"<!-- {name}:start -->", f"<!-- {name}:end -->"
    if start not in text or end not in text:
        raise RuntimeError(f"index.html: the {name} marks are missing")
    return re.sub(re.escape(start) + r".*?" + re.escape(end), lambda _m: f"{start}{content}{end}", text, flags=re.S)


def build_index(artworks) -> bool:
    canvases = [a for a in artworks if a["id"] != "aperture"]
    total = len(canvases)
    cards = "\n".join(
        f'<a class="art-card" href="artworks/{a["id"]}.html"><div class="art-thumb">'
        f'<img src="thumbs/{a["id"]}.webp?v=3" alt="{esc(a["description"])}" width="800" height="600" loading="lazy" decoding="async"></div>'
        f'<div class="art-info"><div class="art-title">{esc(a["title"])}</div><div class="art-index">#{total - i:03d}</div></div></a>'
        for i, a in enumerate(canvases)
    )
    ld = json_ld([
        {"@type": "WebSite", "name": SITE_NAME, "url": f"{SITE}/", "inLanguage": "en"},
        {
            "@type": "CollectionPage", "name": SITE_NAME, "url": f"{SITE}/", "image": f"{SITE}/social.jpg",
            "creator": {
                "@type": "Person", "name": "Intarynx", "url": "https://www.intarynx.com/", "image": f"{SITE}/intarynx.jpg",
                "jobTitle": "Generative Artist", "sameAs": ["https://bsky.app/profile/intarynx.bsky.social"],
                "knowsAbout": ["Generative Art", "Creative Coding", "Algorithmic Art", "Canvas Art"],
            },
            "mainEntity": {
                "@type": "ItemList", "numberOfItems": total,
                "itemListElement": [
                    {"@type": "ListItem", "position": i + 1, "name": a["title"], "url": f'{SITE}/artworks/{a["id"]}.html'}
                    for i, a in enumerate(canvases)
                ],
            },
        },
    ])
    text = read_raw(INDEX_FILE)
    text = fill(text, "gallery", f"\n{cards}\n")
    text = fill(text, "total", str(total))
    text = fill(text, "ld", f"\n{ld}\n")
    # Rounded down, so that search results stay true as the gallery grows.
    text = re.sub(r"\b\d+\+ generative", f"{total // 10 * 10}+ generative", text)
    return write_if_changed(INDEX_FILE, text)


def last_changes() -> dict:
    """Date of the last commit of each file; today for what is not committed yet."""
    git = lambda *a: subprocess.run(["git", "-C", str(ROOT), *a], capture_output=True, text=True, check=True).stdout
    dates, day = {}, ""
    for line in git("log", "--format=@%cs", "--name-only", "--", "artworks", "index.html").splitlines():
        if line.startswith("@"):
            day = line[1:]
        elif line:
            dates.setdefault(line, day)
    for line in git("status", "--porcelain", "-uall", "--", "artworks", "index.html").splitlines():
        dates[line[3:].strip('"')] = date.today().isoformat()
    return dates


def build_sitemap(artworks) -> None:
    dates = last_changes()
    today = date.today().isoformat()
    rows = [(f"{SITE}/", "index.html")] + [(f'{SITE}/artworks/{a["id"]}.html', f'artworks/{a["id"]}.html') for a in artworks]
    xml = "\n".join(f"  <url><loc>{url}</loc><lastmod>{dates.get(path, today)}</lastmod></url>" for url, path in rows)
    write_if_changed(ROOT / "sitemap.xml", (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + xml + "\n</urlset>\n"
    ))
    write_if_changed(ROOT / "robots.txt", f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n")


# -- main ------------------------------------------------------------------
def build_all() -> int:
    artworks = [a for a in json.loads(JSON_FILE.read_text(encoding="utf-8")) if (ARTWORKS_DIR / f'{a["id"]}.html').exists()]
    changed = 0
    for art in artworks:
        if not art.get("description"):
            print(f'[SEO] {art["id"]}: no description in artworks.json, a generic one is used')
            art["description"] = f'{art["title"]}, a generative canvas.'
        changed += inject(ARTWORKS_DIR / f'{art["id"]}.html', art["title"], art["description"])
    index = build_index(artworks)
    build_sitemap(artworks)
    print(f"[SEO] {len(artworks)} artworks, {changed} page(s) rewritten, index {'rewritten' if index else 'unchanged'}")
    return changed


if __name__ == "__main__":
    build_all()
