-- 046: trips you can shape yourself (/trip). Days, stops, ideas, lists and budget sit together in data.
-- Only the person who made a trip and the friends on it can read it; the server checks that on every request.
-- Run once in the Supabase SQL editor. Safe to run twice. Until it runs, trips keep the plain date button.
create table if not exists trips (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  activity_id text references activities(id) on delete set null,
  title text not null,
  place text not null default '',
  start_date date,
  data jsonb not null,
  version int not null default 1,
  invite_code text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists trips_user_idx on trips(user_id);
create table if not exists trip_members (
  trip_id text not null references trips(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create index if not exists trip_members_user_idx on trip_members(user_id);
alter table trips enable row level security;
alter table trip_members enable row level security;
grant select, insert, update, delete on trips to app_server;
drop policy if exists app_server_all on trips;
create policy app_server_all on trips for all to app_server using (true) with check (true);
grant select, insert, update, delete on trip_members to app_server;
drop policy if exists app_server_all on trip_members;
create policy app_server_all on trip_members for all to app_server using (true) with check (true);
