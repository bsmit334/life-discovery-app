-- 009: trust basics and pilot survey.
--  * user_trust: 18+ confirmation, which terms/privacy version was accepted, email verified.
--    We never store a date of birth: signup checks it and keeps only the confirmation time.
--  * auth_tokens: one-time links for email verification and password reset (only a hash is kept).
--  * pilot_surveys: in-app "would you miss Lively?" answers, shown to admins in Analytics.
-- Run once in the Supabase SQL editor. Until it runs, signup and login keep working, and the
-- new screens say they aren't switched on yet.
create table if not exists user_trust (
  user_id text primary key references users(id) on delete cascade,
  adult_confirmed_at timestamptz,
  terms_version text,
  terms_accepted_at timestamptz,
  email_verified_at timestamptz,
  updated_at timestamptz not null default now()
);
create table if not exists auth_tokens (
  token_hash text primary key,
  user_id text not null references users(id) on delete cascade,
  kind text not null check (kind in ('verify','reset')),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists auth_tokens_user_idx on auth_tokens(user_id, kind, created_at);
create table if not exists pilot_surveys (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  miss text not null check (miss in ('very','somewhat','not')),
  usefulness int not null check (usefulness between 1 and 5),
  tried_new text not null check (tried_new in ('yes','planning','no')),
  main_benefit text not null default '',
  improve text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists pilot_surveys_user_idx on pilot_surveys(user_id, created_at);
-- Accounts that existed before this change count as verified, so nobody is nagged retroactively.
insert into user_trust (user_id, email_verified_at) select id, created_at from users on conflict do nothing;
alter table user_trust enable row level security;
alter table auth_tokens enable row level security;
alter table pilot_surveys enable row level security;
grant select, insert, update, delete on user_trust, auth_tokens, pilot_surveys to app_server;
create policy app_server_all on user_trust for all to app_server using (true) with check (true);
create policy app_server_all on auth_tokens for all to app_server using (true) with check (true);
create policy app_server_all on pilot_surveys for all to app_server using (true) with check (true);
