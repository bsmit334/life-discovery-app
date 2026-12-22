-- 028: make your profile your own. Additive only: nothing is deleted.
-- profile_style holds the banner behind your photo, pronouns, category, pinned posts and the order of your grid.
alter table users add column if not exists profile_style jsonb not null default '{}'::jsonb;
-- Highlights: stories and posts kept on your profile, in named circles.
-- items is an ordered list of {t:'post',id} or {t:'story',id,path,url,kind,caption,audience,at}.
create table if not exists highlights (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  title text not null,
  cover jsonb,
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists highlights_user_idx on highlights(user_id, created_at);
alter table highlights enable row level security;
grant select, insert, update, delete on highlights to app_server;
drop policy if exists app_server_all on highlights;
create policy app_server_all on highlights for all to app_server using (true) with check (true);
