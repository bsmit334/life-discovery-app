-- 004: first-party analytics events (views, saves, plans, tries...). Run once in the Supabase SQL editor.
-- No IP address, device, location or search text is stored. Rows are deleted with the account
-- and the app purges events older than 180 days.
create table if not exists events (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  type text not null,
  activity_id text references activities(id) on delete cascade,
  slot text,
  created_at timestamptz not null default now()
);
create index if not exists events_user_idx on events(user_id, created_at desc);
create index if not exists events_type_idx on events(type, created_at desc);
alter table events enable row level security;
grant select, insert, update, delete on events to app_server;
create policy app_server_all on events for all to app_server using (true) with check (true);
