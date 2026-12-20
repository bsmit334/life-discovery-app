-- 007: career roadmaps and Life Board vision and goals, saved to the account (private to each user).
-- Run once in the Supabase SQL editor. Until it runs, the app keeps career plans on the device
-- and the vision and goals area says it isn't switched on yet.
create table if not exists career_plans (
  user_id text not null references users(id) on delete cascade,
  career_id text not null,
  specialty_id text,
  target_date text,
  done jsonb not null default '[]',
  notes text not null default '',
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, career_id)
);
create table if not exists life_goals (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  kind text not null check (kind in ('vision','short','long','inspiration')),
  area text not null default '',
  title text not null,
  detail text not null default '',
  url text,
  target_date text,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists life_goals_user_idx on life_goals(user_id, created_at);
alter table career_plans enable row level security;
alter table life_goals enable row level security;
grant select, insert, update, delete on career_plans to app_server;
grant select, insert, update, delete on life_goals to app_server;
create policy app_server_all on career_plans for all to app_server using (true) with check (true);
create policy app_server_all on life_goals for all to app_server using (true) with check (true);
