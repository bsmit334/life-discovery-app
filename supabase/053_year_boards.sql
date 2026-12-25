-- 053: 2027 boards with friends (/2027). A board, the people on it, everyone's goals, and cheers.
-- Only the people on a board can read it. token is its invite link, which the person who made it can turn off.
-- Run once in the Supabase SQL editor. Safe to run twice. Until it runs, 2027 boards stay hidden.
create table if not exists year_boards (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  year int not null default 2027,
  name text not null,
  token text not null unique,
  link_on boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists year_boards_user_idx on year_boards(user_id);
create table if not exists year_people (
  board_id text not null references year_boards(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  status text not null default 'invited' check (status in ('invited','in')),
  invited_by text references users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (board_id, user_id)
);
create index if not exists year_people_user_idx on year_people(user_id);
create table if not exists year_goals (
  id text primary key,
  board_id text not null references year_boards(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  together boolean not null default false,
  title text not null,
  target int check (target between 2 and 100000),
  count int not null default 0 check (count >= 0),
  done_on date,
  activity_id text references activities(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists year_goals_board_idx on year_goals(board_id, created_at);
create index if not exists year_goals_user_idx on year_goals(user_id);
create table if not exists year_cheers (
  goal_id text not null references year_goals(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  word text not null,
  created_at timestamptz not null default now(),
  primary key (goal_id, user_id)
);
create index if not exists year_cheers_user_idx on year_cheers(user_id);
alter table year_boards enable row level security;
grant select, insert, update, delete on year_boards to app_server;
drop policy if exists app_server_all on year_boards;
create policy app_server_all on year_boards for all to app_server using (true) with check (true);
alter table year_people enable row level security;
grant select, insert, update, delete on year_people to app_server;
drop policy if exists app_server_all on year_people;
create policy app_server_all on year_people for all to app_server using (true) with check (true);
alter table year_goals enable row level security;
grant select, insert, update, delete on year_goals to app_server;
drop policy if exists app_server_all on year_goals;
create policy app_server_all on year_goals for all to app_server using (true) with check (true);
alter table year_cheers enable row level security;
grant select, insert, update, delete on year_cheers to app_server;
drop policy if exists app_server_all on year_cheers;
create policy app_server_all on year_cheers for all to app_server using (true) with check (true);
