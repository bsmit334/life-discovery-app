-- 035: stories that work like Instagram's. Additive only: nothing is deleted.
-- stickers: text, mentions, places, links, polls and questions placed on the story (lib/storyStickers.ts).
-- look: how a video is framed, filtered and trimmed. keep: goes to the owner's private archive after 24 hours.
alter table stories add column if not exists stickers jsonb not null default '[]'::jsonb;
alter table stories add column if not exists look jsonb not null default '{}'::jsonb;
alter table stories add column if not exists keep boolean not null default false;
alter table stories drop constraint if exists stories_audience_check;
alter table stories add constraint stories_audience_check check (audience in ('followers','friends','close'));
-- Close friends, people a story is hidden from, and people whose stories are muted. All private to user_id.
create table if not exists story_people (
  user_id text not null references users(id) on delete cascade,
  other_id text not null references users(id) on delete cascade,
  kind text not null check (kind in ('close','hidden','muted')),
  created_at timestamptz not null default now(),
  primary key (user_id, other_id, kind)
);
create table if not exists story_settings (
  user_id text primary key references users(id) on delete cascade,
  replies text not null default 'everyone' check (replies in ('everyone','friends','off')),
  archive boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists story_mentions (
  story_id text not null references stories(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  primary key (story_id, user_id)
);
create index if not exists story_mentions_user_idx on story_mentions(user_id);
-- Poll votes (choice) and answers to a question (body).
create table if not exists story_answers (
  story_id text not null references stories(id) on delete cascade,
  sticker_id text not null,
  user_id text not null references users(id) on delete cascade,
  choice int,
  body text,
  created_at timestamptz not null default now(),
  primary key (story_id, sticker_id, user_id)
);
alter table story_people enable row level security;
alter table story_settings enable row level security;
alter table story_mentions enable row level security;
alter table story_answers enable row level security;
grant select, insert, update, delete on story_people to app_server;
drop policy if exists app_server_all on story_people;
create policy app_server_all on story_people for all to app_server using (true) with check (true);
grant select, insert, update, delete on story_settings to app_server;
drop policy if exists app_server_all on story_settings;
create policy app_server_all on story_settings for all to app_server using (true) with check (true);
grant select, insert, update, delete on story_mentions to app_server;
drop policy if exists app_server_all on story_mentions;
create policy app_server_all on story_mentions for all to app_server using (true) with check (true);
grant select, insert, update, delete on story_answers to app_server;
drop policy if exists app_server_all on story_answers;
create policy app_server_all on story_answers for all to app_server using (true) with check (true);
