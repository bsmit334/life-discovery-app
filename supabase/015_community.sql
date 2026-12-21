-- 015: member contributions. Star ratings with short recommendations on any activity
-- or place, and reports on reviews. Member-added places, activities and skills reuse
-- the activities table (ids mbr_* / tor_mbr_*), so they need no new table.
create table if not exists activity_ratings (
  user_id text not null references users(id) on delete cascade,
  activity_id text not null references activities(id) on delete cascade,
  stars int not null check (stars between 1 and 5),
  text text not null default '',
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, activity_id)
);
create index if not exists activity_ratings_activity_idx on activity_ratings(activity_id);
create table if not exists rating_reports (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  activity_id text not null references activities(id) on delete cascade,
  author_id text not null references users(id) on delete cascade,
  reason text not null default '',
  status text not null default 'open',
  created_at timestamptz not null default now()
);
alter table activity_ratings enable row level security;
alter table rating_reports enable row level security;
grant select, insert, update, delete on activity_ratings, rating_reports to app_server;
