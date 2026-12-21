-- 011: creators. Post view counts (one per viewer per day, totals only), a "paid partnership" label,
-- a record that the poster confirmed they own the footage and audio, and report reasons so copyright
-- and privacy takedowns can be told apart. Run once in the Supabase SQL editor.
alter table posts add column if not exists sponsored boolean not null default false;
alter table posts add column if not exists rights_confirmed_at timestamptz;
alter table post_reports add column if not exists kind text not null default 'other';
create table if not exists post_views (
  post_id text not null references posts(id) on delete cascade,
  viewer_id text not null references users(id) on delete cascade,
  day date not null,
  primary key (post_id, viewer_id, day)
);
create index if not exists post_views_post_idx on post_views(post_id, day);
alter table post_views enable row level security;
grant select, insert, update, delete on post_views to app_server;
create policy app_server_all on post_views for all to app_server using (true) with check (true);
