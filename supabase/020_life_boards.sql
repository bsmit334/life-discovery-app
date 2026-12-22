-- 020: more than one Life Board. Your personal board stays as it is (private unless you change it);
-- these are extra boards, each with its own name, look (style), the saves on it (item_ids, ids of
-- your own board_items) and who can see it: only you, friends (mutual follows) or everyone signed in.
-- New boards are private. Run once in the Supabase SQL editor; until then extra boards stay off.
create table if not exists life_boards (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  name text not null,
  visibility text not null default 'private' check (visibility in ('private','friends','public')),
  style jsonb not null default '{}',
  item_ids jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists life_boards_user_idx on life_boards(user_id, created_at);
alter table life_boards enable row level security;
grant select, insert, update, delete on life_boards to app_server;
drop policy if exists app_server_all on life_boards;
create policy app_server_all on life_boards for all to app_server using (true) with check (true);
