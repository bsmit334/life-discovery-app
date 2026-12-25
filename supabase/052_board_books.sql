-- 052: workout plans, cookbooks and your own lists on the Life Board. Each one is a plan piece (board_blocks).
-- workout_logs is what a person did in a workout: only ever read by them, even when friends share the plan.
-- Deleting a plan keeps the workouts done with it; deleting the account deletes them.
-- Run once in the Supabase SQL editor. Safe to run twice. Until it runs, these three stay hidden.
create table if not exists workout_logs (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  plan_id text references board_blocks(id) on delete set null,
  day date not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists workout_logs_user_idx on workout_logs(user_id, day desc);
create index if not exists workout_logs_plan_idx on workout_logs(plan_id);
alter table workout_logs enable row level security;
grant select, insert, update, delete on workout_logs to app_server;
drop policy if exists app_server_all on workout_logs;
create policy app_server_all on workout_logs for all to app_server using (true) with check (true);
alter table board_blocks drop constraint if exists board_blocks_kind_check;
alter table board_blocks add constraint board_blocks_kind_check check (kind in ('flow','booking','link','list','budget','tracker','note','board','recipe','program','records','journal','workout','cookbook','collection'));
