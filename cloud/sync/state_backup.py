"""Back up or restore Sellbird's local state in a private Supabase Storage bucket.

The files that never go to git (config, product knowledge, database) live only
on the machine running Sellbird. This keeps a copy so a new machine can resume.

    python cloud/sync/state_backup.py push   # upload
    python cloud/sync/state_backup.py pull   # download (keeps a .bak of any local file)

Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, as for the sync.
"""
import os
import shutil
import sqlite3
import sys
import tempfile
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[2]
BUCKET = "sellbird-state"
FILES = ["sellbird.local.yaml", "skills/product_knowledge.md", "skills/competitive_intel.md", "data/sellbird.db"]


def client():
    url, key = os.environ.get("SUPABASE_URL"), os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        sys.exit("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.")
    return url.rstrip("/") + "/storage/v1", httpx.Client(
        timeout=120, headers={"apikey": key, "Authorization": f"Bearer {key}"})


def push():
    base, c = client()
    r = c.post(f"{base}/bucket", json={"id": BUCKET, "name": BUCKET, "public": False})
    if r.status_code not in (200, 201) and "already exists" not in r.text.lower() and r.status_code != 409:
        sys.exit(f"bucket: HTTP {r.status_code} {r.text[:200]}")
    for rel in FILES:
        path = ROOT / rel
        if not path.exists():
            continue
        src = path
        if rel.endswith(".db"):  # consistent snapshot even while Sellbird runs
            tmp = Path(tempfile.mkdtemp()) / "snapshot.db"
            with sqlite3.connect(f"file:{path}?mode=ro", uri=True) as live, sqlite3.connect(tmp) as out:
                live.backup(out)
            src = tmp
        r = c.post(f"{base}/object/{BUCKET}/{rel}", content=src.read_bytes(),
                   headers={"x-upsert": "true", "Content-Type": "application/octet-stream"})
        print(f"{'saved' if r.status_code < 300 else f'FAILED {r.status_code}'}: {rel} ({src.stat().st_size // 1024} KB)")


def pull():
    base, c = client()
    for rel in FILES:
        r = c.get(f"{base}/object/{BUCKET}/{rel}")
        if r.status_code != 200:
            print(f"not in backup: {rel}")
            continue
        path = ROOT / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        if path.exists():
            shutil.copy2(path, path.with_name(path.name + ".bak"))
        path.write_bytes(r.content)
        print(f"restored: {rel}")


if __name__ == "__main__":
    {"push": push, "pull": pull}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: sys.exit(__doc__))()
