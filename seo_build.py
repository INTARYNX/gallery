#!/usr/bin/env python3
"""SEO build for Intarynx's Gallery.

Injects an indexable head + visible text block into every artworks/*.html,
regenerates the static (crawlable) gallery in index.html, and writes
sitemap.xml + robots.txt.

Idempotent: re-running replaces the previously injected blocks.

Usage:  python seo_build.py
"""
import html
import json
import re
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ARTWORKS_DIR = ROOT / "artworks"
SCREENSHOTS_DIR = ROOT / "screenshots"
JSON_FILE = ROOT / "artworks.json"
INDEX_FILE = ROOT / "index.html"

SITE = "https://gallery.intarynx.com"
SITE_NAME = "Intarynx's Gallery"

HEAD_START = "<!-- ix-seo-head:start -->"
HEAD_END = "<!-- ix-seo-head:end -->"
BODY_START = "<!-- ix-seo-body:start -->"
BODY_END = "<!-- ix-seo-body:end -->"
GAL_START = "<!-- gallery:start -->"
GAL_END = "<!-- gallery:end -->"


# -- helpers ---------------------------------------------------------------
def esc(text: str) -> str:
    """HTML-escape and force pure ASCII output (numeric entities)."""
    out = html.escape(text, quote=True)
    return "".join(ch if ord(ch) < 128 else "&#%d;" % ord(ch) for ch in out)


def load_artworks():
    return json.loads(JSON_FILE.read_text(encoding="utf-8"))


def read_raw(path: Path) -> str:
    return path.read_bytes().decode("utf-8", errors="surrogateescape")


def write_raw(path: Path, text: str) -> None:
    path.write_bytes(text.encode("utf-8", errors="surrogateescape"))


def strip_block(text: str, start: str, end: str) -> str:
    pattern = re.compile(re.escape(start) + r".*?" + re.escape(end), re.S)
    return pattern.sub("", text)


def generic_description(title: str, total: int) -> str:
    return (
        f"{title} is a generative canvas artwork by Intarynx. It runs live in the "
        f"browser: every frame is computed by code, with no video and no image file. "
        f"It is one of {total} generative canvases in Intarynx's Gallery."
    )


# -- head / body blocks ----------------------------------------------------
def head_block(art_id: str, title: str, desc: str, shot: bool) -> str:
    url = f"{SITE}/artworks/{art_id}.html"
    img = f"{SITE}/screenshots/{art_id}.png" if shot else f"{SITE}/intarynx.jpg"
    graph = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "VisualArtwork",
                "name": title,
                "url": url,
                "image": img,
                "description": desc,
                "artform": "Generative art",
                "artMedium": "JavaScript, HTML5 canvas",
                "creator": {
                    "@type": "Person",
                    "name": "Intarynx",
                    "url": f"{SITE}/",
                },
                "isPartOf": {
                    "@type": "CollectionPage",
                    "name": SITE_NAME,
                    "url": f"{SITE}/",
                },
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {
                        "@type": "ListItem",
                        "position": 1,
                        "name": SITE_NAME,
                        "item": f"{SITE}/",
                    },
                    {"@type": "ListItem", "position": 2, "name": title, "item": url},
                ],
            },
        ],
    }
    ld = json.dumps(graph, ensure_ascii=True, indent=2)
    t = esc(title)
    d = esc(desc)
    return f"""{HEAD_START}
<title>{t} &mdash; generative canvas by Intarynx</title>
<meta name="description" content="{d}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<meta name="author" content="Intarynx">
<link rel="canonical" href="{url}">
<meta property="og:type" content="article">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{t} &mdash; generative canvas by Intarynx">
<meta property="og:description" content="{d}">
<meta property="og:image" content="{img}">
<meta property="og:image:alt" content="{t} &mdash; generative canvas artwork by Intarynx">
<meta property="og:site_name" content="{esc(SITE_NAME)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{t} &mdash; generative canvas by Intarynx">
<meta name="twitter:description" content="{d}">
<meta name="twitter:image" content="{img}">
<link rel="icon" type="image/x-icon" href="/favicon.ico">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<script type="application/ld+json">
{ld}
</script>
{HEAD_END}"""


BODY_CSS = """

/* ── Size system ── */
:root{
--sp-1:4px;--sp-2:8px;--sp-3:12px;--sp-4:16px;--sp-5:24px;
--fs-bar:12px;--fs-title:16px;--fs-desc:11px;--fs-link:12px;
--bar-pad:8px 12px;--bar-gap:14px;--bar-thumb-w:56px;--bar-thumb-h:42px;
--bar-close:26px;--bar-rule:2px;--bar-max-desc:78ch;--bar-max-title:80%;
--bar-line-clamp:2;--bar-stretch:1.25
}
#ix-seo-bar{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;display:flex;
align-items:center;gap:var(--bar-gap);background:#fff;color:#000;border-top:var(--bar-rule) solid #000;
padding:var(--bar-pad);font-family:'Courier New',Courier,monospace;font-size:var(--fs-bar);line-height:1.35}
#ix-seo-bar *{box-sizing:border-box}
#ix-seo-bar .ix-bar-thumb{width:var(--bar-thumb-w);height:var(--bar-thumb-h);object-fit:cover;border:var(--bar-rule) solid #000;
flex:0 0 auto;background:#eee;display:block}
#ix-seo-bar .ix-bar-text{flex:1 1 auto;min-width:0}
#ix-seo-bar .ix-bar-title{margin:0;font-family:'Helvetica Neue',Arial,sans-serif;
font-weight:800;font-size:var(--fs-title);letter-spacing:.02em;text-transform:uppercase;
transform:scaleX(var(--bar-stretch));transform-origin:left center;white-space:nowrap;overflow:hidden;
text-overflow:ellipsis;max-width:var(--bar-max-title)}
#ix-seo-bar .ix-bar-desc{margin:var(--sp-1) 0 0;font-size:var(--fs-desc);color:#000;max-width:var(--bar-max-desc);
overflow:hidden;display:-webkit-box;-webkit-line-clamp:var(--bar-line-clamp);-webkit-box-orient:vertical}
#ix-seo-bar .ix-bar-link{flex:0 0 auto;color:#000;text-decoration:underline;
font-weight:700;white-space:nowrap}
#ix-seo-bar .ix-bar-close{flex:0 0 auto;background:#fff;color:#000;border:var(--bar-rule) solid #000;
width:var(--bar-close);height:var(--bar-close);font-size:var(--fs-bar);line-height:1;cursor:pointer;padding:0}
#ix-seo-bar .ix-bar-close:hover{background:#000;color:#fff}
@media (max-width:600px){#ix-seo-bar .ix-bar-thumb{display:none}
#ix-seo-bar .ix-bar-title{font-size:var(--fs-bar)}}
""".strip()


def bar_html(art_id: str, title: str, desc: str, shot: bool) -> str:
    t = esc(title)
    d = esc(desc)
    thumb = (
        f'<img class="ix-bar-thumb" src="/screenshots/{art_id}.png" '
        f'alt="{t} &mdash; generative canvas artwork by Intarynx" '
        f'width="800" height="600" loading="lazy">'
        if shot
        else ""
    )
    return (
        f'<aside id="ix-seo-bar" class="ix-bar" aria-label="About this artwork">'
        f"{thumb}"
        f'<div class="ix-bar-text"><h1 class="ix-bar-title">{t}</h1>'
        f'<p class="ix-bar-desc">{d}</p></div>'
        f'<a class="ix-bar-link" href="{SITE}/">&larr; All works</a>'
        f'<button class="ix-bar-close" type="button" aria-label="Hide this bar">&times;</button>'
        f"</aside>"
    )


def body_block(art_id: str, title: str, desc: str, shot: bool, guard: bool) -> str:
    guard_js = ""
    if guard:
        # \/ keeps a literal </script> from closing the inline script element
        head_html = json.dumps(head_block(art_id, title, desc, shot)).replace(
            "</script>", "<\\/script>"
        )
        bar_json = json.dumps(bar_html(art_id, title, desc, shot))
        guard_js = f"""
<script>
/* Some artworks rewrite body/head at runtime; restore the SEO blocks if wiped. */
(function(){{
  var HEAD_HTML={head_html}, BAR_HTML={bar_json};
  function bind(){{
    var b=document.getElementById('ix-seo-bar');if(!b)return;
    var c=b.querySelector('.ix-bar-close');
    if(c)c.onclick=function(){{b.style.display='none';}};
  }}
  function ensure(){{
    if(document.head && !document.querySelector('link[rel="canonical"]')){{
      var d=document.createElement('div');d.innerHTML=HEAD_HTML;
      while(d.firstChild)document.head.appendChild(d.firstChild);
    }}
    if(document.body && !document.getElementById('ix-seo-bar')){{
      var w=document.createElement('div');w.innerHTML=BAR_HTML;
      while(w.firstChild)document.body.appendChild(w.firstChild);
      bind();
    }}
  }}
  bind();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ensure);
  ensure();
  window.addEventListener('load',ensure);
}})();
</script>"""
    return f"""{BODY_START}
<style>{BODY_CSS}</style>
{bar_html(art_id, title, desc, shot)}
<script>
/* Hide the info bar in automated captures (screenshot pipeline). */
(function(){{
  var b=document.getElementById('ix-seo-bar');if(!b)return;
  if(navigator.webdriver||window.parent!==window){{b.style.display='none';return;}}
  var c=b.querySelector('.ix-bar-close');
  if(c)c.addEventListener('click',function(){{b.style.display='none';}});
}})();
</script>{guard_js}
{BODY_END}"""


# -- injection -------------------------------------------------------------
BODYISH = re.compile(r"<(canvas|div|img|svg|main|section|video|iframe)\b", re.I)


def inject(path: Path, art_id: str, title: str, desc: str, shot: bool) -> bool:
    original = read_raw(path)
    text = original

    text = strip_block(text, HEAD_START, HEAD_END)
    text = strip_block(text, BODY_START, BODY_END)
    text = re.sub(r"<title>.*?</title>", "", text, flags=re.S | re.I)

    if not re.match(r"\s*<!doctype", text, re.I):
        text = "<!DOCTYPE html>\n" + text

    m = re.search(r"<html\b[^>]*>", text, re.I)
    if m:
        tag = m.group(0)
        if "lang=" not in tag.lower():
            text = text[: m.start()] + tag[:-1] + ' lang="en">' + text[m.end() :]
    else:
        doctype_end = text.index(">") + 1
        text = (
            text[:doctype_end]
            + "\n<html lang=\"en\">\n<head>\n</head>\n<body>\n"
            + text[doctype_end:].lstrip("\n")
            + "\n</body>\n</html>"
        )

    if not re.search(r"<head\b", text, re.I):
        m = re.search(r"<html\b[^>]*>", text, re.I)
        pos = m.end()
        if re.search(r"<body\b", text, re.I):
            text = text[:pos] + "\n<head>\n</head>" + text[pos:]
        else:
            m2 = BODYISH.search(text, pos)
            if m2:
                p = m2.start()
                text = (
                    text[:pos]
                    + "\n<head>\n</head>\n<body>\n"
                    + text[pos:p]
                    + "\n"
                    + text[p:]
                    + "\n</body>"
                )
            else:
                text = text[:pos] + "\n<head>\n</head>\n<body>\n" + text[pos:] + "\n</body>"

    if re.search(r"<html\b", text, re.I) and not re.search(r"</html>", text, re.I):
        text = text.rstrip() + "\n</html>\n"

    head = head_block(art_id, title, desc, shot)
    text = re.sub(r"</head>", lambda _m: head + "\n</head>", text, count=1, flags=re.I)

    needs_guard = bool(re.search(r"(body|head)\.innerHTML", text))
    body = body_block(art_id, title, desc, shot, needs_guard)
    m = re.search(r"</body>", text, re.I)
    if m:
        text = text[: m.start()] + body + "\n" + text[m.start() :]
    else:
        m = re.search(r"</html>", text, re.I)
        if m:
            text = text[: m.start()] + body + "\n" + text[m.start() :]
        else:
            text = text.rstrip() + "\n" + body + "\n"

    if text != original:
        write_raw(path, text)
        return True
    return False


# -- index gallery + sitemap + robots --------------------------------------
def build_index_gallery(artworks) -> bool:
    if not INDEX_FILE.exists():
        return False
    text = read_raw(INDEX_FILE)
    if GAL_START not in text:
        return False
    total = len(artworks)
    cards = []
    for idx, art in enumerate(artworks):
        art_id = art["id"]
        title = art["title"]
        n = total - idx
        shot = (SCREENSHOTS_DIR / f"{art_id}.png").exists()
        img = (
            f'<img src="screenshots/{art_id}.png" alt="{esc(title)} &mdash; generative '
            f'canvas by Intarynx" width="800" height="600" loading="lazy" decoding="async">'
            if shot
            else '<span class="art-thumb-empty">No preview</span>'
        )
        cards.append(
            f'<a class="art-card" href="artworks/{art_id}.html" data-id="{art_id}" '
            f'data-title="{esc(title.lower())}">'
            f'<span class="art-thumb">{img}</span>'
            f'<span class="art-info"><span class="art-title">{esc(title)}</span>'
            f'<span class="art-index">#{n:03d}</span></span></a>'
        )
    block = GAL_START + "\n" + "\n".join(cards) + "\n" + GAL_END
    new = re.sub(
        re.escape(GAL_START) + r".*?" + re.escape(GAL_END),
        lambda _m: block,
        text,
        flags=re.S,
    )
    if new != text:
        write_raw(INDEX_FILE, new)
        return True
    return False


def build_sitemap(artworks) -> None:
    def lastmod(p: Path) -> str:
        ts = datetime.fromtimestamp(p.stat().st_mtime, tz=timezone.utc)
        return ts.strftime("%Y-%m-%d")

    urls = [
        "  <url>\n    <loc>" + SITE + "/</loc>\n"
        "    <lastmod>" + lastmod(INDEX_FILE) + "</lastmod>\n"
        "    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>"
    ]
    for art in artworks:
        p = ARTWORKS_DIR / f"{art['id']}.html"
        if not p.exists():
            continue
        urls.append(
            "  <url>\n    <loc>" + SITE + "/artworks/" + art["id"] + ".html</loc>\n"
            "    <lastmod>" + lastmod(p) + "</lastmod>\n"
            "    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>"
        )
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(urls)
        + "\n</urlset>\n"
    )
    (ROOT / "sitemap.xml").write_text(xml, encoding="utf-8")


def build_robots() -> None:
    (ROOT / "robots.txt").write_text(
        "User-agent: *\nAllow: /\n\nSitemap: " + SITE + "/sitemap.xml\n",
        encoding="utf-8",
    )


# -- main ------------------------------------------------------------------
def build_all(verbose: bool = True) -> dict:
    artworks = load_artworks()
    total = len(artworks)
    changed = 0
    missing_shots = []
    for art in artworks:
        art_id = art["id"]
        path = ARTWORKS_DIR / f"{art_id}.html"
        if not path.exists():
            continue
        title = art["title"]
        desc = art.get("description") or generic_description(title, total)
        shot = (SCREENSHOTS_DIR / f"{art_id}.png").exists()
        if not shot:
            missing_shots.append(art_id)
        if inject(path, art_id, title, desc, shot):
            changed += 1
    index_changed = build_index_gallery(artworks)
    build_sitemap(artworks)
    build_robots()
    report = {
        "artworks": total,
        "injected_or_updated": changed,
        "index_gallery_updated": index_changed,
        "missing_screenshots": missing_shots,
    }
    if verbose:
        print(f"[SEO] {total} artworks, {changed} files updated")
        print(f"[SEO] index gallery updated: {index_changed}")
        print("[SEO] sitemap.xml + robots.txt written")
        if missing_shots:
            print("[SEO] missing screenshots: " + ", ".join(missing_shots))
    return report


if __name__ == "__main__":
    build_all()
