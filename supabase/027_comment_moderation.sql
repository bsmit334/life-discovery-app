-- 027: moderated comments and real accounts. Additive: nothing is deleted.
-- Comments can wait for a curator ('held'), be replies, be pinned, and be liked (no counts are shown).
alter table post_comments drop constraint if exists post_comments_status_check;
alter table post_comments add constraint post_comments_status_check check (status in ('published','hidden','held'));
alter table post_comments add column if not exists parent_id text references post_comments(id) on delete cascade;
alter table post_comments add column if not exists hold_reason text not null default '';
alter table post_comments add column if not exists pinned_at timestamptz;
create index if not exists post_comments_held_idx on post_comments(created_at) where status = 'held';
create index if not exists post_comments_parent_idx on post_comments(parent_id);
create table if not exists comment_likes (
  comment_id text not null references post_comments(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
-- The words are kept with the report, so deleting the comment can't hide it.
create table if not exists comment_reports (
  id text primary key,
  comment_id text not null,
  post_id text not null,
  reporter_id text not null references users(id) on delete cascade,
  author_id text not null references users(id) on delete cascade,
  kind text not null default 'other',
  snapshot text not null,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  unique (comment_id, reporter_id)
);
-- What someone tried to post that was refused. Kept 90 days, for curators and for pausing repeat offenders.
create table if not exists moderation_strikes (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  place text not null,
  reason text not null,
  text text not null,
  created_at timestamptz not null default now()
);
create index if not exists moderation_strikes_user_idx on moderation_strikes(user_id, created_at);
-- Words a member never wants to see under their own posts.
create table if not exists comment_settings (
  user_id text primary key references users(id) on delete cascade,
  hidden_words jsonb not null default '[]',
  updated_at timestamptz not null default now()
);
alter table users add column if not exists comments_paused_until timestamptz;
alter table posts add column if not exists comments_from text not null default 'everyone';
alter table posts add column if not exists topic text;
-- New accounts get one look before their posts reach Reels and other people's suggestions.
-- Everyone who is already here counts as checked; only accounts made from now on start as 'new'.
alter table users add column if not exists review_status text not null default 'ok';
alter table users alter column review_status set default 'new';
create index if not exists users_review_idx on users(created_at) where review_status = 'new';
alter table comment_likes enable row level security;
alter table comment_reports enable row level security;
alter table moderation_strikes enable row level security;
alter table comment_settings enable row level security;
grant select, insert, update, delete on comment_likes, comment_reports, moderation_strikes, comment_settings to app_server;
drop policy if exists app_server_all on comment_likes;
create policy app_server_all on comment_likes for all to app_server using (true) with check (true);
drop policy if exists app_server_all on comment_reports;
create policy app_server_all on comment_reports for all to app_server using (true) with check (true);
drop policy if exists app_server_all on moderation_strikes;
create policy app_server_all on moderation_strikes for all to app_server using (true) with check (true);
drop policy if exists app_server_all on comment_settings;
create policy app_server_all on comment_settings for all to app_server using (true) with check (true);
