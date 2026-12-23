-- 051: journals on the Life Board. The journal itself is a plan piece (board_blocks); its pages are here, one per
-- day or per week. Only ever read by the person who wrote them. Deleting a journal or an account deletes its pages.
-- Run once in the Supabase SQL editor. Safe to run twice. Until it runs, journals stay hidden.
create table if not exists journal_entries (
  id text primary key,
  journal_id text not null references board_blocks(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  every text not null check (every in ('day','week')),
  day date not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (journal_id, every, day)
);
create index if not exists journal_entries_user_idx on journal_entries(user_id, day);
alter table journal_entries enable row level security;
grant select, insert, update, delete on journal_entries to app_server;
drop policy if exists app_server_all on journal_entries;
create policy app_server_all on journal_entries for all to app_server using (true) with check (true);
alter table board_blocks drop constraint if exists board_blocks_kind_check;
alter table board_blocks add constraint board_blocks_kind_check check (kind in ('flow','booking','link','list','budget','tracker','note','board','recipe','program','records','journal'));
