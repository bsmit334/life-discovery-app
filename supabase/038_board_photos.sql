-- 038: your own photos in a section of the Life Board: memories, a trip, progress photos.
-- They are kept in a private storage bucket that has no public addresses: the app hands each one over
-- only after checking who is asking. Private to the person who added it; on a board edited with
-- friends they can choose to share one with the people editing it. Visitors never get them.
-- Run once in the Supabase SQL editor. Until it runs, photo albums stay hidden.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('private', 'private', false, 4194304, array['image/jpeg'])
on conflict (id) do update set public = false;

create table if not exists board_photos (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  board_id text references life_boards(id) on delete set null,
  section text not null default '',
  caption text not null default '',
  taken_on date,
  w int not null default 0,
  h int not null default 0,
  bytes int not null default 0,
  shared boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists board_photos_user_idx on board_photos(user_id, board_id);
create index if not exists board_photos_board_idx on board_photos(board_id) where shared;
alter table board_photos enable row level security;
grant select, insert, update, delete on board_photos to app_server;
drop policy if exists app_server_all on board_photos;
create policy app_server_all on board_photos for all to app_server using (true) with check (true);
