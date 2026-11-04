# Harvey setup status (cloud session, 2026-11-04, updated after training)

## Done in this session
- Cloned `ethanplusai/harvey` to `/home/user/harvey`.
- Created `.venv` with Python 3.13.18 and ran `pip install -e .` (the `harvey` CLI works).
- Copied `.env.example` to `.env` (all keys still empty).
- Confirmed the free signal set: `harvey signals --confirm free` -> 26 signals confirmed.
  Paid ones left off: SERP_RANK, MAPS_RANK, EMAIL_STATUS.
- Reviewed `harvey discover --providers` (OpenStreetMap is free and needs no key).
- `data/harvey.db` was created by the signals step.
- **Training done by hand** (the `harvey train` crawler refuses proxies by design, so it
  cannot crawl from a cloud container). The website was read directly and these
  gitignored files were written and validated with Harvey's config loader:
  - `harvey.local.yaml`: company, services, benefits, objections, offer (goal: book a
    call), ICP (QSRs, cloud kitchens, cafes, chains, bakery brands; owner/founder
    titles; Mumbai and Pune to start), Gmail provider with approval on, send window
    09:00-18:00 weekdays in the recipient's zone, quiet hours in Asia/Kolkata,
    the published postal address.
  - `skills/product_knowledge.md`: what we sell, proof points, pain points, triggers,
    disqualifiers, tone, all taken from the site.
  - No `skills/competitive_intel.md`: the site names no competitors.
  Still to fill in `harvey.local.yaml`: `persona.name` and `persona.email` (the real
  sender), `product.offer.entry` and `meeting_owner`, `compliance.do_not_contact`
  (existing clients), and `warmup.start_date`.

## Blocked here, do on your own computer
Harvey is designed to run locally. Three things could not run in this cloud container:

1. **Automated training**: done by hand instead (see above). Re-run `harvey train`
   locally later if you want Claude's own extraction; it keeps your settings.
2. **Discovery** (`harvey discover`): OpenStreetMap geocoding returned 403 through
   the proxy. The estimate itself works ($0.00 for the free provider).
3. **Email, dashboard, run**: need your Gmail OAuth credentials, a browser, and a
   machine that stays on for the 15-minute heartbeat.

## Remaining steps, in order (run in a terminal on your Mac/PC)
Clone fresh there, or copy this folder. Then:

```bash
cd harvey
python3.13 -m venv .venv && source .venv/bin/activate
pip install -e .
cp .env.example .env            # skip if you copied this folder (already done)
harvey signals --confirm free   # skip if you copied this folder (already done)
```

### Day 1-2: review the trained config
`harvey.local.yaml` and `skills/product_knowledge.md` are written (copy them over
with the folder; they are gitignored, so a fresh clone will not have them). Open
`harvey.local.yaml` and fill the values marked CHANGE / FILL, then tighten the
`icp:` block if you want a different first city or format.

### Day 3: first small discovery batch
```bash
harvey discover --estimate
harvey discover                  # free OpenStreetMap source
harvey profile                   # reads the discovered sites, free, no Claude
harvey dashboard                 # Companies / Signals tabs to review results
```

### Day 4: connect the outreach mailbox (Gmail)
1. Google Cloud Console: create a project, enable the Gmail API.
2. Create OAuth credentials, application type "Desktop app".
3. Put `GMAIL_CLIENT_ID` and `GMAIL_CLIENT_SECRET` in `.env`.
4. Keep `channels.email.provider: "gmail"` and `require_approval: true`.
5. Run:
```bash
harvey gmail auth
harvey gmail test
harvey warmup                    # checks SPF, DKIM, DMARC on the sending domain
```
Use a dedicated mailbox on a secondary domain, warmed for 2-4 weeks first
(set `channels.email.warmup.start_date`). Add at least one verifier key
(`REOON_API_KEY` has the best free tier) or found emails stay "guess" and are
never sent. Microsoft 365: see `docs/microsoft365.md`.

### Day 5: approval-based campaign
```bash
harvey run                       # heartbeat every 15 min, respects quiet hours
harvey outbox                    # review drafts; --approve <id> / --reject <id>
```
Approve only a handful of checked emails first. Watch replies, bounces and
opt-outs in the dashboard at http://127.0.0.1:5555 (use the tokened link that
`harvey dashboard` prints).

## Compliance reminders from the guide
Accurate sender info, a postal address, a clear opt-out line (already in
`compliance.opt_out_line`), a do-not-contact list, no unverified addresses, and
no LinkedIn browser automation.
