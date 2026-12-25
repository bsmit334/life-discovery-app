-- 055: tracking goals through the year on a 2027 board (/2027), alone or with friends. Needs 053 first.
-- year_goals gets how a goal is tracked; year_logs holds each time someone adds progress.
-- Run once in the Supabase SQL editor. Safe to run twice. Until it runs, the version of /2027 that needs it stays hidden.
alter table year_goals drop constraint if exists year_goals_target_check;
alter table year_goals alter column target type double precision;
alter table year_goals alter column count type double precision;
alter table year_goals add constraint year_goals_target_check check (target >= 0 and target <= 100000000);
-- total: count up to target (or just done, with no target). week: target times a week. reach: get a number from start_at to target.
alter table year_goals add column if not exists kind text not null default 'total' check (kind in ('total','week','reach'));
alter table year_goals add column if not exists unit text not null default '';
alter table year_goals add column if not exists start_at double precision;
alter table year_goals add column if not exists by_day date;
alter table year_goals add column if not exists only_me boolean not null default false;
create table if not exists year_logs (
  id text primary key,
  goal_id text not null references year_goals(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  on_day date not null,
  amount double precision not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists year_logs_goal_idx on year_logs(goal_id, on_day);
create index if not exists year_logs_user_idx on year_logs(user_id);
alter table year_logs enable row level security;
grant select, insert, update, delete on year_logs to app_server;
drop policy if exists app_server_all on year_logs;
create policy app_server_all on year_logs for all to app_server using (true) with check (true);
