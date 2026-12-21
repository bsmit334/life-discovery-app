-- 019: the social loop. 24-hour "Out now" stories (stories, story_views), word reactions on stories,
-- posts, nights out and shared board picks (reactions), comments on posts, and tagging friends in posts.
-- Run once in the Supabase SQL editor. Until it runs, these features say they aren't switched on yet.
create table if not exists stories (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  media_kind text not null check (media_kind in ('image','video')),
  media_url text not null,
  storage_path text,
  caption text not null default '',
  activity_id text references activities(id) on delete set null,
  audience text not null default 'followers' check (audience in ('followers','friends')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists stories_user_idx on stories(user_id, expires_at);
create index if not exists stories_expires_idx on stories(expires_at);
create table if not exists story_views (
  story_id text not null references stories(id) on delete cascade,
  viewer_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);
create table if not exists reactions (
  user_id text not null references users(id) on delete cascade,
  target_kind text not null check (target_kind in ('story','post','going','board')),
  target_id text not null,
  owner_id text not null references users(id) on delete cascade,
  reaction text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_kind, target_id)
);
create index if not exists reactions_target_idx on reactions(target_kind, target_id);
create table if not exists post_comments (
  id text primary key,
  post_id text not null references posts(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  text text not null,
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now()
);
create index if not exists post_comments_post_idx on post_comments(post_id, created_at);
create table if not exists post_tags (
  post_id text not null references posts(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists post_tags_user_idx on post_tags(user_id);
alter table stories enable row level security;
alter table story_views enable row level security;
alter table reactions enable row level security;
alter table post_comments enable row level security;
alter table post_tags enable row level security;
grant select, insert, update, delete on stories, story_views, reactions, post_comments, post_tags to app_server;
