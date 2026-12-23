-- 049: "See more" on posts and reels: extra notes, a recipe, and products or links, in a sheet you pull up.
-- opens and taps are totals. Who opened or tapped is never kept.
-- Run once in the Supabase SQL editor. Safe to run twice. Until it runs, "See more" stays hidden.
create table if not exists post_more (
  post_id text primary key references posts(id) on delete cascade,
  data jsonb not null,
  opens int not null default 0,
  taps jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table post_more enable row level security;
grant select, insert, update, delete on post_more to app_server;
drop policy if exists app_server_all on post_more;
create policy app_server_all on post_more for all to app_server using (true) with check (true);
