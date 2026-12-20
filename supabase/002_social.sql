-- 002: social features (profiles, posts, follows, likes, post reports) + media storage bucket.
-- Run once in the Supabase SQL editor after setup.sql (already applied to the pilot project).
-- social: public profiles, posts (photo or video), follows, likes, post reports
alter table users add column if not exists username text;
alter table users add column if not exists bio text not null default '';
alter table users add column if not exists avatar_url text;
alter table users add column if not exists website text;
alter table users add column if not exists account_type text not null default 'person';
alter table users add column if not exists is_demo boolean not null default false;
create unique index if not exists users_username_idx on users(username);
create table if not exists posts (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  media_kind text not null check (media_kind in ('image','video')),
  media_url text not null,
  storage_path text,
  caption text not null default '',
  activity_id text references activities(id) on delete set null,
  archived boolean not null default false,
  status text not null default 'published' check (status in ('published','hidden')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists posts_user_idx on posts(user_id);
create index if not exists posts_created_idx on posts(created_at desc);
create table if not exists follows (
  follower_id text not null references users(id) on delete cascade,
  followee_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index if not exists follows_followee_idx on follows(followee_id);
create table if not exists post_likes (
  user_id text not null references users(id) on delete cascade,
  post_id text not null references posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists post_likes_post_idx on post_likes(post_id);
create table if not exists post_reports (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  post_id text not null references posts(id) on delete cascade,
  reason text not null default '',
  status text not null default 'open',
  created_at timestamptz not null default now()
);
alter table board_items add column if not exists post_id text references posts(id) on delete set null;
alter table posts enable row level security;
alter table follows enable row level security;
alter table post_likes enable row level security;
alter table post_reports enable row level security;
grant select, insert, update, delete on posts, follows, post_likes, post_reports to app_server;
create policy app_server_all on posts for all to app_server using (true) with check (true);
create policy app_server_all on follows for all to app_server using (true) with check (true);
create policy app_server_all on post_likes for all to app_server using (true) with check (true);
create policy app_server_all on post_reports for all to app_server using (true) with check (true);
-- Public bucket for uploaded photos and videos. Files are written only by the app
-- server (with the secret key, via signed upload URLs); anyone with a link can view.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800, array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm'])
on conflict (id) do nothing;
