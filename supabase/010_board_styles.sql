-- 010: how each person's Life Board looks (title, theme, layout, background, cover, tile order, sizes, photos),
-- and your own photos and videos on Journey entries.
-- Private to each user. Run once in the Supabase SQL editor. Until it runs, the board keeps
-- the board's look on the device, Journey photos stay off, and everything else works as before.
create table if not exists board_styles (
  user_id text primary key references users(id) on delete cascade,
  style jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
alter table board_styles enable row level security;
grant select, insert, update, delete on board_styles to app_server;
create policy app_server_all on board_styles for all to app_server using (true) with check (true);

create table if not exists journey_photos (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  reflection_id text not null references reflections(id) on delete cascade,
  url text not null,
  kind text not null check (kind in ('image','video')),
  storage_path text not null,
  created_at timestamptz not null default now()
);
create index if not exists journey_photos_user_idx on journey_photos(user_id, created_at);
alter table journey_photos enable row level security;
grant select, insert, update, delete on journey_photos to app_server;
create policy app_server_all on journey_photos for all to app_server using (true) with check (true);
