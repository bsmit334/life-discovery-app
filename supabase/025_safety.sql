-- 025: security and legal safeguards. Additive only: nothing is deleted.
-- Sign-in and form limits. key is a one-way hash (never an email or IP address), kept for a day at most.
create table if not exists rate_limits (
  key text primary key,
  count int not null default 0,
  resets_at timestamptz not null
);
-- Suspended accounts can't sign in, and what they posted is hidden.
alter table users add column if not exists suspended_at timestamptz;
-- Keep the words of a reported message, so unsending it can't destroy the evidence.
alter table message_reports add column if not exists snapshot text;
-- Contact form: takedown requests, privacy requests, listing corrections and safety concerns. No account needed.
create table if not exists contact_requests (
  id text primary key,
  user_id text references users(id) on delete set null,
  kind text not null,
  name text not null default '',
  email text not null,
  link text not null default '',
  message text not null,
  good_faith boolean not null default false,
  status text not null default 'open' check (status in ('open','done')),
  resolution text not null default '',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
alter table rate_limits enable row level security;
alter table contact_requests enable row level security;
grant select, insert, update, delete on rate_limits, contact_requests to app_server;
drop policy if exists app_server_all on rate_limits;
create policy app_server_all on rate_limits for all to app_server using (true) with check (true);
drop policy if exists app_server_all on contact_requests;
create policy app_server_all on contact_requests for all to app_server using (true) with check (true);
