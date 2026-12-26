import os
import json
import hashlib
import shutil
import asyncio
import subprocess
from datetime import datetime
from fnmatch import fnmatch
from pathlib import Path
from playwright.async_api import async_playwright
import paramiko

import seo_build

NEW_DIR = Path("new")
ARTWORKS_DIR = Path("artworks")
SCREENSHOTS_DIR = Path("screenshots")
THUMBS_DIR = Path("thumbs")
FOUND_DIR = Path("found")
JSON_FILE = Path("artworks.json")
WAIT_SECONDS = 10
CLICK_DELAY = 1
VIEWPORT = {"width": 800, "height": 600}

# ── SSH config ──
SSH_HOST = "v2202609417117518741.happysrv.de"
SSH_PORT = 22
SSH_USER = "root"
SSH_KEY_PATH = os.path.expanduser("~/.ssh/id_ed25519")
REMOTE_DIR = "/opt/www/gallery_intarynx_com"
SYNC_PATHS = ["index.html", "style.css", "js", "artworks.json", "intarynx.jpg", "favicon.ico", "favicon-192.png", "favicon-512.png", "apple-touch-icon.png", "social.jpg", "robots.txt", "sitemap.xml", "aperture", "artworks", "screenshots", "thumbs"]

# Written on the server by the daily Aperture publish job: the local copies are
# older, uploading them would remove the latest pieces from the gallery.
SERVER_OWNED = ["aperture/published.json", "thumbs/aperture-*.webp"]

# ── Git config ──
GIT_ENABLED = True
GIT_BRANCH = "main"


def id_to_title(stem: str) -> str:
    return stem.replace("_", " ").replace("-", " ").title()


def load_json():
    if JSON_FILE.exists():
        return json.loads(JSON_FILE.read_text(encoding="utf-8"))
    return []


def save_json(data):
    JSON_FILE.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")


def import_new_files():
    if not NEW_DIR.exists():
        return []
    imported = []
    data = load_json()
    known_ids = {a["id"] for a in data}
    for f in NEW_DIR.glob("*.html"):
        stem = f.stem
        dest = ARTWORKS_DIR / f.name
        if dest.exists():
            print(f"[SKIP NEW] {f.name} already in artworks/")
            f.unlink()
            continue
        shutil.move(str(f), str(dest))
        if stem not in known_ids:
            entry = {"id": stem, "title": id_to_title(stem)}
            data.insert(0, entry)
            known_ids.add(stem)
            imported.append(stem)
            print(f"[NEW] {f.name} -> artworks/ + JSON")
        else:
            print(f"[MOVE] {f.name} -> artworks/ (already in JSON)")
    if imported:
        save_json(data)
    return imported


def move_orphans():
    FOUND_DIR.mkdir(exist_ok=True)
    data = load_json()
    known_ids = {a["id"] for a in data}
    for f in ARTWORKS_DIR.glob("*.html"):
        if f.stem not in known_ids:
            dest = FOUND_DIR / f.name
            shutil.move(str(f), str(dest))
            print(f"[ORPHAN] {f.name} -> found/")


async def capture(playwright, html_file: Path):
    out = SCREENSHOTS_DIR / f"{html_file.stem}.png"
    if html_file.stem == "aperture":
        print(f"[SKIP] {html_file.name} (rendered live on the gallery page)")
        return
    if out.exists():
        print(f"[SKIP] {html_file.name} (already exists)")
        return
    browser = await playwright.chromium.launch(
        headless=False,
        args=[
            "--use-gl=angle",
            "--enable-webgl",
            "--ignore-gpu-blocklist",
            "--enable-gpu-rasterization",
        ],
    )
    context = await browser.new_context(viewport=VIEWPORT)
    page = await context.new_page()
    await page.goto(html_file.resolve().as_uri())
    await asyncio.sleep(CLICK_DELAY)
    await page.mouse.click(VIEWPORT["width"] / 2, VIEWPORT["height"] / 2)
    await asyncio.sleep(WAIT_SECONDS)
    await page.screenshot(path=str(out), full_page=False)
    await browser.close()
    print(f"[OK] {html_file.name} -> {out}")


# ── Thumbnails (WebP) ──
def make_thumb(png: Path):
    """Build a lightweight WebP thumbnail for a screenshot."""
    try:
        from PIL import Image
    except ImportError:
        print("[WARN] Pillow not installed: thumbnails skipped (pip install pillow)")
        return
    out = THUMBS_DIR / f"{png.stem}.webp"
    if out.exists() and out.stat().st_mtime >= png.stat().st_mtime:
        return
    im = Image.open(png).convert("RGB")
    im.thumbnail((480, 480), Image.Resampling.LANCZOS)
    im.save(out, "WEBP", quality=72, method=4)
    print(f"[THUMB] {png.name} -> {out}")


def build_thumbs():
    THUMBS_DIR.mkdir(exist_ok=True)
    for png in SCREENSHOTS_DIR.glob("*.png"):
        make_thumb(png)


# ── SSH sync ──
def remote_exists(sftp, path):
    try:
        sftp.stat(path)
        return True
    except FileNotFoundError:
        return False


def remote_mkdirs(sftp, path):
    parts = path.replace("\\", "/").strip("/").split("/")
    cur = ""
    for p in parts:
        cur = f"{cur}/{p}" if cur else f"/{p}"
        if not remote_exists(sftp, cur):
            sftp.mkdir(cur)


def local_files():
    """(local path, remote-relative posix path) for every file under SYNC_PATHS."""
    files = []
    for entry in SYNC_PATHS:
        local = Path(entry)
        if not local.exists():
            print(f"[SKIP] {entry} does not exist locally")
            continue
        if local.is_file():
            files.append((local, entry))
        else:
            for child in sorted(local.rglob("*")):
                if child.is_file():
                    files.append((child, entry + "/" + child.relative_to(local).as_posix()))
    return [(local, rel) for local, rel in files
            if not any(fnmatch(rel, pattern) for pattern in SERVER_OWNED)]


def local_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def run_remote(client, command: str):
    _, stdout, stderr = client.exec_command(command)
    code = stdout.channel.recv_exit_status()
    out = stdout.read().decode("utf-8", "replace").strip()
    err = stderr.read().decode("utf-8", "replace").strip()
    return code, out, err


def remote_hashes(client):
    """SHA-256 of every remote file, so unchanged files are never re-uploaded
    (mtime is not reliable across a Windows checkout and the Linux server)."""
    code, out, err = run_remote(client, f"cd '{REMOTE_DIR}' && find . -type f -exec sha256sum {{}} +")
    if code != 0:
        raise RuntimeError(f"[DEPLOY] remote hash listing failed: {err or out}")
    hashes = {}
    for line in out.splitlines():
        if len(line) < 66 or line[64:66] not in ("  ", " *"):
            continue
        name = line[66:]
        if name.startswith("./"):
            name = name[2:]
        hashes[name] = line[:64]
    return hashes


def repair_remote(client):
    """Fix permissions and SELinux context after an upload (an upload that lost
    the context, e.g. through /tmp, makes nginx answer 403)."""
    quoted = f"'{REMOTE_DIR}'"
    for command, label in (
        (f"chmod -R a+rX {quoted}", "permissions"),
        (f"chcon -R --reference={quoted} {quoted}", "SELinux context"),
    ):
        code, out, err = run_remote(client, command)
        if code != 0:
            raise RuntimeError(f"[DEPLOY] {label} failed: {err or out}")


def verify_remote(client):
    quoted = f"'{REMOTE_DIR}'"
    code, out, err = run_remote(client, f"sudo -u nginx test -r {quoted}/index.html")
    if code != 0:
        raise RuntimeError(f"[DEPLOY] nginx cannot read {REMOTE_DIR}/index.html: {err or out}")
    code, out, err = run_remote(
        client,
        "curl -s -o /dev/null -w '%{http_code}' --resolve gallery.intarynx.com:443:127.0.0.1 https://gallery.intarynx.com/",
    )
    if code != 0 or out != "200":
        raise RuntimeError(f"[DEPLOY] https check failed (code={code}, http={out!r}, err={err})")
    print("[DEPLOY] nginx read + HTTP 200 verified")


def sync_to_server():
    print(f"\n=== Syncing to {SSH_USER}@{SSH_HOST}:{REMOTE_DIR} ===")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(SSH_HOST, port=SSH_PORT, username=SSH_USER, key_filename=SSH_KEY_PATH, allow_agent=False, look_for_keys=False)
    uploaded = 0
    unchanged = 0
    try:
        remote = remote_hashes(client)
        sftp = client.open_sftp()
        try:
            for local, rel in local_files():
                if remote.get(rel) == local_sha256(local):
                    unchanged += 1
                    continue
                remote_path = f"{REMOTE_DIR}/{rel}"
                remote_mkdirs(sftp, str(Path(remote_path).parent).replace("\\", "/"))
                # put() writes the target file directly (no tmp+mv): the inode
                # and its SELinux label are preserved.
                sftp.put(str(local), remote_path)
                print(f"[UP] {rel}")
                uploaded += 1
        finally:
            sftp.close()
        print(f"[DEPLOY] {uploaded} file(s) uploaded, {unchanged} unchanged")
        if uploaded:
            repair_remote(client)
        verify_remote(client)
    finally:
        client.close()
    print("=== Sync complete ===")


# ── Git sync ──
def git_sync() -> bool:
    """Commit and push, then make sure nothing is left ahead of origin."""
    if not GIT_ENABLED:
        return True
    print("\n=== Git sync ===")
    try:
        status = subprocess.run(["git", "status", "--porcelain"], capture_output=True, text=True, check=True)
        if status.stdout.strip():
            subprocess.run(["git", "add", "-A"], check=True)
            msg = f"Update gallery {datetime.now().strftime('%Y-%m-%d %H:%M')}"
            subprocess.run(["git", "commit", "-m", msg], check=True)
            subprocess.run(["git", "push", "origin", GIT_BRANCH], check=True)
            print(f"[GIT] Pushed: {msg}")
        else:
            print("[GIT] Nothing to commit")
        ahead = subprocess.run(
            ["git", "rev-list", "--count", f"origin/{GIT_BRANCH}..HEAD"],
            capture_output=True, text=True, check=True,
        )
        if ahead.stdout.strip() != "0":
            print("[GIT ERR] Local commits are not pushed to origin")
            return False
        return True
    except subprocess.CalledProcessError as e:
        print(f"[GIT ERR] {e}")
        return False
    except FileNotFoundError:
        print("[GIT ERR] git not found in PATH")
        return False


async def main():
    SCREENSHOTS_DIR.mkdir(exist_ok=True)
    THUMBS_DIR.mkdir(exist_ok=True)
    ARTWORKS_DIR.mkdir(exist_ok=True)

    print("\n=== Importing new files ===")
    import_new_files()

    print("\n=== Moving orphans ===")
    move_orphans()

    print("\n=== Capturing screenshots ===")
    files = list(ARTWORKS_DIR.glob("*.html"))
    if files:
        async with async_playwright() as p:
            for f in files:
                try:
                    await capture(p, f)
                except Exception as e:
                    print(f"[ERR] {f.name}: {e}")

    print("\n=== Building thumbnails ===")
    build_thumbs()

    print("\n=== Search engine tags ===")
    seo_build.build_all()

    # Commit and push first: what goes to production is always a pushed commit.
    if not git_sync():
        print("[STOP] Git sync failed; nothing was deployed.")
        raise SystemExit(1)

    sync_to_server()


if __name__ == "__main__":
    asyncio.run(main())