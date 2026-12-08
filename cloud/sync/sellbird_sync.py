"""Copy Sellbird's pipeline from its local SQLite database into Supabase.

Read-only on the Sellbird side: it opens the database in read-only mode and
never changes it. Run it on the same machine as Sellbird.

    export SUPABASE_URL=https://<project>.supabase.co
    export SUPABASE_SERVICE_ROLE_KEY=...      # keep secret; never in the web app
    python cloud/sync/sellbird_sync.py               # one sync
    python cloud/sync/sellbird_sync.py --every 300   # keep syncing every 5 min
    python cloud/sync/sellbird_sync.py --dry-run     # count rows, send nothing

Rows deleted in Sellbird are removed from Supabase on the next sync.
"""
from __future__ import annotations

import argparse
import json
import os
import socket
import sqlite3
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = ROOT / "data" / "sellbird.db"
BATCH = 500


def _json(value):
    if value in (None, ""):
        return None
    try:
        return json.loads(value)
    except (TypeError, ValueError):
        return None


def _ts(value):
    """SQLite timestamps are naive UTC strings; give Postgres an explicit zone."""
    if not value:
        return None
    text = str(value).replace(" ", "T")
    if text.endswith("Z") or "+" in text[10:] or "-" in text[10:]:
        return text
    return text + "+00:00"


def _rows(db: sqlite3.Connection, sql: str) -> list[dict]:
    try:
        return [dict(r) for r in db.execute(sql)]
    except sqlite3.OperationalError as exc:  # older/newer Sellbird schema
        print(f"  skipped: {exc}", file=sys.stderr)
        return []


def _last_message(thread_json):
    thread = _json(thread_json)
    if not isinstance(thread, list) or not thread:
        return 0, None, None
    last = thread[-1] if isinstance(thread[-1], dict) else {}
    body = last.get("body") or last.get("text") or last.get("content") or ""
    sender = last.get("from") or last.get("role") or last.get("direction")
    return len(thread), str(body)[:500] or None, sender


def collect(db: sqlite3.Connection) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}

    out["sb_companies"] = [
        {**{k: r[k] for k in ("id", "name", "domain", "website", "industry", "company_size",
                              "location", "phone", "source", "description")},
         "signals": _json(r["signals_json"]), "tech_stack": _json(r["tech_stack_json"]),
         "created_at": _ts(r["created_at"]), "updated_at": _ts(r["updated_at"])}
        for r in _rows(db, "select * from companies")
    ]
    out["sb_prospects"] = [
        {**{k: r.get(k) for k in ("id", "company_id", "first_name", "last_name", "email",
                                  "email_status", "phone", "title", "company", "industry",
                                  "status", "stage", "score", "lead_source", "deal_value",
                                  "next_step")},
         "stage_changed_at": _ts(r.get("stage_changed_at")),
         "created_at": _ts(r.get("created_at")), "updated_at": _ts(r.get("updated_at"))}
        for r in _rows(db, "select * from prospects")
    ]
    out["sb_campaigns"] = [
        {"id": r["id"], "name": r["name"], "channel": r["channel"], "status": r["status"],
         "prospect_count": len(_json(r["prospect_ids_json"]) or []),
         "created_at": _ts(r["created_at"])}
        for r in _rows(db, "select * from campaigns")
    ]
    out["sb_outbox"] = [
        {**{k: r.get(k) for k in ("id", "campaign_id", "prospect_id", "step", "kind",
                                  "to_email", "subject", "body", "status", "error")},
         **{k: _ts(r.get(k)) for k in ("send_at", "sent_at", "created_at", "updated_at")}}
        for r in _rows(db, "select * from outbox")
    ]
    convs = []
    for r in _rows(db, "select * from conversations"):
        count, last, sender = _last_message(r.get("thread_json"))
        convs.append({**{k: r.get(k) for k in ("id", "prospect_id", "campaign_id", "channel",
                                               "intent", "stage", "status")},
                      "message_count": count, "last_message": last, "last_from": sender,
                      "created_at": _ts(r.get("created_at")), "updated_at": _ts(r.get("updated_at"))})
    out["sb_conversations"] = convs
    out["sb_meetings"] = [
        {"id": r["id"], "prospect_id": r["prospect_id"], "starts_at": _ts(r["starts_at"]),
         "note": r["note"], "status": r["status"], "created_at": _ts(r["created_at"])}
        for r in _rows(db, "select * from meetings")
    ]
    out["sb_runs"] = [
        {**{k: r.get(k) for k in ("id", "stage", "status", "provider", "records", "cost_usd", "error")},
         "started_at": _ts(r.get("started_at")), "ended_at": _ts(r.get("ended_at"))}
        for r in _rows(db, "select * from runs")
    ]
    return out


class Supabase:
    def __init__(self, url: str, key: str):
        self.base = url.rstrip("/") + "/rest/v1"
        self.client = httpx.Client(timeout=60, headers={
            "apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json",
        })

    def upsert(self, table: str, rows: list[dict]) -> None:
        for i in range(0, len(rows), BATCH):
            r = self.client.post(f"{self.base}/{table}", params={"on_conflict": "id"},
                                 headers={"Prefer": "resolution=merge-duplicates,return=minimal"},
                                 content=json.dumps(rows[i:i + BATCH], default=str))
            if r.status_code >= 300:
                raise RuntimeError(f"{table}: HTTP {r.status_code} {r.text[:300]}")

    def prune(self, table: str, keep: set[str]) -> int:
        r = self.client.get(f"{self.base}/{table}", params={"select": "id"},
                            headers={"Range": "0-99999"})
        r.raise_for_status()
        stale = [row["id"] for row in r.json() if row["id"] not in keep]
        for i in range(0, len(stale), 100):
            ids = ",".join(json.dumps(x) for x in stale[i:i + 100])
            d = self.client.delete(f"{self.base}/{table}", params={"id": f"in.({ids})"})
            d.raise_for_status()
        return len(stale)


def sync_once(db_path: Path, dry_run: bool) -> dict[str, int]:
    if not db_path.exists():
        raise SystemExit(f"Sellbird database not found at {db_path}. Run Sellbird first.")
    db = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    try:
        data = collect(db)
    finally:
        db.close()
    counts = {t: len(rows) for t, rows in data.items()}
    if dry_run:
        return counts
    url, key = os.environ.get("SUPABASE_URL"), os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        raise SystemExit("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see cloud/README.md).")
    sb = Supabase(url, key)
    for table, rows in data.items():
        sb.upsert(table, rows)
        sb.prune(table, {r["id"] for r in rows})
    sb.upsert("sb_sync_status", [{"id": "sellbird", "synced_at": datetime.now(timezone.utc).isoformat(),
                                  "counts": counts, "host": socket.gethostname()}])
    return counts


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--db", type=Path, default=Path(os.environ.get("SELLBIRD_DB", DEFAULT_DB)))
    ap.add_argument("--every", type=int, default=0, help="repeat every N seconds (0 = once)")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    while True:
        try:
            counts = sync_once(args.db, args.dry_run)
            stamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            print(f"[{stamp}] {'counted' if args.dry_run else 'synced'}: "
                  + ", ".join(f"{k.removeprefix('sb_')}={v}" for k, v in counts.items()), flush=True)
        except (httpx.HTTPError, RuntimeError) as exc:
            print(f"sync failed: {exc}", file=sys.stderr, flush=True)
            if not args.every:
                sys.exit(1)
        if not args.every:
            break
        time.sleep(max(60, args.every))


if __name__ == "__main__":
    main()
