-- 021: collaborative boards. The owner of one of their extra Life Boards can invite friends
-- (mutual follows) to edit it with them: add their own saves, words and photos, and change the look.
-- Who can see the board stays the owner's own setting; only the owner renames, deletes or invites.
-- Each person's notes, dates and links on their saves stay private to them.
create table if not exists life_board_members (
  board_id text not null references life_boards(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  added_by text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (board_id, user_id)
);
create index if not exists life_board_members_user_idx on life_board_members(user_id);
alter table life_board_members enable row level security;
grant select, insert, update, delete on life_board_members to app_server;
drop policy if exists app_server_all on life_board_members;
create policy app_server_all on life_board_members for all to app_server using (true) with check (true);
