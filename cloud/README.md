# Cloud dashboard (Supabase + Vercel)

A team dashboard you can open from anywhere, showing what Sellbird is doing.
Sellbird itself keeps running on one always-on machine; this add-on copies its
pipeline into Supabase and shows it in a Next.js app on Vercel.

```
Sellbird (server or your computer) --sync every 5 min--> Supabase --> Vercel dashboard
```

The dashboard is **view only**. Approving and sending email stays in Sellbird's
own dashboard, so nothing is sent from a public web page.

## 1. Supabase (once)

1. Supabase -> SQL Editor -> New query. Paste `supabase/schema.sql` and run it.
2. Invite each teammate under Authentication -> Users -> Invite user (if new sign-ups
   are off), then add them to the team list (same SQL Editor):
   ```sql
   insert into public.cloud_team (email) values ('you@example.com') on conflict do nothing;
   ```
3. Authentication -> URL Configuration: set **Site URL** to your Vercel URL and add
   `https://<your-vercel-domain>/auth/callback` to **Redirect URLs**.
4. Project Settings -> API: note the **Project URL**, the **anon** key (for Vercel)
   and the **service_role** key (for the sync only; keep it secret).

## 2. Vercel (once)

1. Add New -> Project -> import this GitHub repository.
2. **Root Directory**: `cloud/web`. Framework: Next.js (detected).
3. Environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = anon key
4. Deploy. Never add the service-role key to Vercel.

## 3. Sync (on the machine running Sellbird)

```bash
source .venv/bin/activate
export SUPABASE_URL=https://<project>.supabase.co
export SUPABASE_SERVICE_ROLE_KEY=<service_role key>
python cloud/sync/sellbird_sync.py --dry-run     # check it reads Sellbird
python cloud/sync/sellbird_sync.py --every 300   # keep syncing
```

With Docker, run the same command in a second container or a cron job on the
host. Rows deleted in Sellbird are removed from Supabase on the next sync.

## Security notes

- Every table has row-level security: only signed-in users whose email is in
  `cloud_team` can read, and nobody can write except the sync's service key.
- The anon key in the browser is expected; it grants nothing without a team login.
- Prospect names and emails are stored in your Supabase project. Treat it like
  any customer database.

## 4. Back up and restore Sellbird's local state

The config (`sellbird.local.yaml`), product knowledge and database never go to
git. Keep a copy in a private Supabase Storage bucket (`sellbird-state`):

```bash
python cloud/sync/state_backup.py push   # after changes, or on a schedule
python cloud/sync/state_backup.py pull   # on a new machine, before starting Sellbird
```

Both need the same `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as the sync.
`pull` keeps a `.bak` copy of any local file it replaces.
