-- 022: opt-in phone notifications (web push).
-- push_subscriptions: one row per phone or browser that turned alerts on. It is tied to the login
-- session on that device, so logging out, or resetting the password, stops alerts there.
-- push_settings: which kinds of alerts someone wants on their phone.
-- app_state: small server-only values: the key pair that signs alerts (created by the app the first
-- time it is needed) and which day the daily reminders last ran.
create table if not exists push_subscriptions (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  session_token text not null references sessions(token) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on push_subscriptions(user_id);
create index if not exists push_subscriptions_session_idx on push_subscriptions(session_token);
create table if not exists push_settings (
  user_id text primary key references users(id) on delete cascade,
  messages boolean not null default true,
  plans boolean not null default true,
  weekend boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists app_state (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table push_subscriptions enable row level security;
alter table push_settings enable row level security;
alter table app_state enable row level security;
grant select, insert, update, delete on push_subscriptions, push_settings, app_state to app_server;
drop policy if exists app_server_all on push_subscriptions;
create policy app_server_all on push_subscriptions for all to app_server using (true) with check (true);
drop policy if exists app_server_all on push_settings;
create policy app_server_all on push_settings for all to app_server using (true) with check (true);
drop policy if exists app_server_all on app_state;
create policy app_server_all on app_state for all to app_server using (true) with check (true);
revoke all on push_subscriptions, push_settings, app_state from anon, authenticated;
