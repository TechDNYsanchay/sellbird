-- Read-only mirror of Sellbird's pipeline for the cloud dashboard.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- The sync script writes with the service-role key (bypasses RLS).
-- Signed-in users can only READ, and only if their email is in cloud_team.

create table if not exists public.cloud_team (
  email text primary key,
  added_at timestamptz not null default now()
);

create or replace function public.is_team_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.cloud_team
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create table if not exists public.sb_companies (
  id text primary key, name text, domain text, website text, industry text,
  company_size text, location text, phone text, source text, description text,
  signals jsonb, tech_stack jsonb, created_at timestamptz, updated_at timestamptz
);

create table if not exists public.sb_prospects (
  id text primary key, company_id text, first_name text, last_name text,
  email text, email_status text, phone text, title text, company text,
  industry text, status text, stage text, stage_changed_at timestamptz,
  score integer, lead_source text, deal_value integer, next_step text,
  created_at timestamptz, updated_at timestamptz
);

create table if not exists public.sb_campaigns (
  id text primary key, name text, channel text, status text,
  prospect_count integer, created_at timestamptz
);

create table if not exists public.sb_outbox (
  id text primary key, campaign_id text, prospect_id text, step integer,
  kind text, to_email text, subject text, body text, status text,
  send_at timestamptz, sent_at timestamptz, error text,
  created_at timestamptz, updated_at timestamptz
);

create table if not exists public.sb_conversations (
  id text primary key, prospect_id text, campaign_id text, channel text,
  intent text, stage text, status text, message_count integer,
  last_message text, last_from text,
  created_at timestamptz, updated_at timestamptz
);

create table if not exists public.sb_meetings (
  id text primary key, prospect_id text, starts_at timestamptz, note text,
  status text, created_at timestamptz
);

create table if not exists public.sb_runs (
  id text primary key, stage text, status text, provider text, records integer,
  cost_usd double precision, error text, started_at timestamptz, ended_at timestamptz
);

create table if not exists public.sb_sync_status (
  id text primary key, synced_at timestamptz not null, counts jsonb, host text
);

do $$
declare t text;
begin
  foreach t in array array['sb_companies','sb_prospects','sb_campaigns','sb_outbox',
                           'sb_conversations','sb_meetings','sb_runs','sb_sync_status','cloud_team']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists team_read on public.%I', t);
    execute format('create policy team_read on public.%I for select to authenticated using (public.is_team_member())', t);
  end loop;
end $$;

create index if not exists sb_prospects_stage on public.sb_prospects (stage);
create index if not exists sb_outbox_status on public.sb_outbox (status);
create index if not exists sb_conversations_updated on public.sb_conversations (updated_at desc);

-- Add your team (edit and run):
-- insert into public.cloud_team (email) values ('you@example.com') on conflict do nothing;
