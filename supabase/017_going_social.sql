-- 017: going out and social sharing.
-- "I'm going" plans for a night at a place (night_plans), who can see your name on event RSVPs,
-- who can see your Life Board, blocking and reporting accounts.
-- Run once in the Supabase SQL editor. Until it runs, these features say they aren't switched on yet.
create table if not exists night_plans (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  activity_id text not null references activities(id) on delete cascade,
  night date not null,
  visibility text not null default 'friends' check (visibility in ('friends','public','private')),
  created_at timestamptz not null default now(),
  unique (user_id, activity_id, night)
);
create index if not exists night_plans_night_idx on night_plans(night, activity_id);
create index if not exists night_plans_user_idx on night_plans(user_id, night);
alter table city_event_rsvps add column if not exists visibility text not null default 'friends';
alter table users add column if not exists board_visibility text not null default 'private';
create table if not exists user_blocks (
  blocker_id text not null references users(id) on delete cascade,
  blocked_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
create index if not exists user_blocks_blocked_idx on user_blocks(blocked_id);
create table if not exists user_reports (
  id text primary key,
  reporter_id text not null references users(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  kind text not null default 'other',
  reason text not null default '',
  status text not null default 'open',
  created_at timestamptz not null default now()
);
alter table night_plans enable row level security;
alter table user_blocks enable row level security;
alter table user_reports enable row level security;
grant select, insert, update, delete on night_plans, user_blocks, user_reports to app_server;
