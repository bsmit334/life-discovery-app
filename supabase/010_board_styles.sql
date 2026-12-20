-- 010: how each person's Life Board looks (title, theme, layout, cover, tile order, sizes, photos).
-- Private to each user. Run once in the Supabase SQL editor. Until it runs, the board keeps
-- these choices on the device instead and everything else works as before.
create table if not exists board_styles (
  user_id text primary key references users(id) on delete cascade,
  style jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
alter table board_styles enable row level security;
grant select, insert, update, delete on board_styles to app_server;
create policy app_server_all on board_styles for all to app_server using (true) with check (true);
