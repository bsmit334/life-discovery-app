-- 030: plan pieces on the Life Board: flow charts, bookings, links, checklists, budgets, progress
-- goals, notes, and boards inside boards. They live in their own table, never in the board's look,
-- because the look is sent to visitors of a shared board. Each piece is private to the person who
-- made it; on a board edited with friends they can choose to share one with the people editing it.
-- Deleting a board keeps your pieces: they move to your personal board.
-- Run once in the Supabase SQL editor. Until it runs, plan pieces stay hidden and the board works as before.
create table if not exists board_blocks (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  board_id text references life_boards(id) on delete set null,
  section text not null default '',
  kind text not null check (kind in ('flow','booking','link','list','budget','tracker','note','board')),
  data jsonb not null default '{}',
  position double precision not null default 0,
  shared boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists board_blocks_user_idx on board_blocks(user_id, board_id);
create index if not exists board_blocks_board_idx on board_blocks(board_id) where shared;
alter table board_blocks enable row level security;
grant select, insert, update, delete on board_blocks to app_server;
drop policy if exists app_server_all on board_blocks;
create policy app_server_all on board_blocks for all to app_server using (true) with check (true);
