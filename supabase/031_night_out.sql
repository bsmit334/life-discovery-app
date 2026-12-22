-- 031: planning a night out together. A plan can have several stops, a few spots to choose from at
-- each stop, and votes. Run once in the Supabase SQL editor. Safe to run twice.

alter table group_plans add column if not exists settled_at timestamptz;   -- the group's choices are locked in
alter table group_plans add column if not exists area text not null default '';

-- kind 'when' is the vote on which night to go (its options are dates).
create table if not exists plan_stops (
  id text primary key,
  plan_id text not null references group_plans(id) on delete cascade,
  kind text not null check (kind in ('when','food','activity','drinks','dance','sweet','other')),
  time_text text not null default '',
  position int not null default 0,
  picked_option text,
  created_at timestamptz not null default now()
);
create index if not exists plan_stops_plan_idx on plan_stops(plan_id, position);
create table if not exists plan_options (
  id text primary key,
  stop_id text not null references plan_stops(id) on delete cascade,
  activity_id text references activities(id) on delete cascade,
  event_id text references city_events(id) on delete cascade,
  title text not null,
  added_by text references users(id) on delete set null,
  suggested boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists plan_options_stop_idx on plan_options(stop_id);
create unique index if not exists plan_options_activity_idx on plan_options(stop_id, activity_id) where activity_id is not null;
create unique index if not exists plan_options_event_idx on plan_options(stop_id, event_id) where event_id is not null;
create table if not exists plan_votes (
  option_id text not null references plan_options(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (option_id, user_id)
);
create index if not exists plan_votes_user_idx on plan_votes(user_id);

alter table plan_stops enable row level security;
alter table plan_options enable row level security;
alter table plan_votes enable row level security;

-- the website's limited login
grant select, insert, update, delete on plan_stops, plan_options, plan_votes to app_server;
drop policy if exists app_server_all on plan_stops;
drop policy if exists app_server_all on plan_options;
drop policy if exists app_server_all on plan_votes;
create policy app_server_all on plan_stops for all to app_server using (true) with check (true);
create policy app_server_all on plan_options for all to app_server using (true) with check (true);
create policy app_server_all on plan_votes for all to app_server using (true) with check (true);
