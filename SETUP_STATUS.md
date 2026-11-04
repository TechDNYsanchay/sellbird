# Harvey setup status (cloud session, 2026-11-04)

## Done in this session
- Cloned `ethanplusai/harvey` to `/home/user/harvey`.
- Created `.venv` with Python 3.13.18 and ran `pip install -e .` (the `harvey` CLI works).
- Copied `.env.example` to `.env` (all keys still empty).
- Confirmed the free signal set: `harvey signals --confirm free` -> 26 signals confirmed.
  Paid ones left off: SERP_RANK, MAPS_RANK, EMAIL_STATUS.
- Reviewed `harvey discover --providers` (OpenStreetMap is free and needs no key).
- `data/harvey.db` was created by the signals step.

## Blocked here, do on your own computer
Harvey is designed to run locally. Three things could not run in this cloud container:

1. **Training** (`harvey train https://dnyhospitality.com`): Harvey's brain calls
   `claude -p --dangerously-skip-permissions`, which this session's permission
   mode refuses, and dnyhospitality.com is not reachable from this container's
   network. Nothing about your business was guessed; `harvey.yaml` still holds
   the template values ("Your Company").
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

### Day 1: train on your website
```bash
harvey train https://dnyhospitality.com
```
This writes `harvey.local.yaml` (wins over `harvey.yaml`) plus
`skills/product_knowledge.md` and `skills/competitive_intel.md`. Open
`harvey.local.yaml` and check: what you sell, who you sell to, pricing, main
benefits, competitive advantage, objections and answers, and the goal
(`product.offer.goal`: book_call / start_trial / get_reply). Also set
`persona.name`, `persona.email` (your outreach mailbox) and
`compliance.postal_address`.

### Day 2: ICP
Edit the `icp:` block in `harvey.local.yaml`. Keep it narrow: one niche, one or
two cities. Illustrative shape only (replace with your real targets):

```yaml
icp:
  industries:
    - "Boutique hotels"
    - "Restaurant groups"
  company_size: "10-200 employees"
  titles:
    - "Owner"
    - "General Manager"
    - "Director of Operations"
  geography:
    - "New York, NY"
  hiring_signals: []
```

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
