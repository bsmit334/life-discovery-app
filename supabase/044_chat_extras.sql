-- 044: more to send in chats: photos, videos, voice messages, polls, stickers, replies, reactions, pinned and edited messages.
-- Files go in their own private storage bucket ("chat"). They have no public address: the app checks that you're in the
-- chat, then hands out a link that stops working after an hour.
-- Run once in the Supabase SQL editor. Safe to run twice. Until it runs, chats keep working with text and shared cards.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat', 'chat', false, 26214400, array['image/jpeg','image/gif','video/mp4','video/quicktime','video/webm','audio/mp4','audio/webm','audio/ogg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

alter table messages add column if not exists reply_to text references messages(id) on delete set null;
alter table messages add column if not exists extra jsonb;
alter table messages add column if not exists edited_at timestamptz;
alter table messages add column if not exists pinned_at timestamptz;
alter table messages add column if not exists changed_at timestamptz;
create index if not exists messages_reply_idx on messages(reply_to) where reply_to is not null;

create table if not exists chat_files (
  id text primary key,
  user_id text references users(id) on delete set null,
  message_id text references messages(id) on delete set null,
  kind text not null check (kind in ('photo','video','voice')),
  type text not null,
  path text not null,
  small_path text,
  w int not null default 0,
  h int not null default 0,
  seconds int not null default 0,
  peaks jsonb,
  bytes int not null default 0,
  sent boolean not null default false,
  gone boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists chat_files_message_idx on chat_files(message_id);
create index if not exists chat_files_user_idx on chat_files(user_id);
create index if not exists chat_files_loose_idx on chat_files(created_at) where message_id is null;

create table if not exists message_reactions (
  message_id text not null references messages(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create index if not exists message_reactions_user_idx on message_reactions(user_id);

create table if not exists poll_votes (
  message_id text not null references messages(id) on delete cascade,
  option_id text not null,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (message_id, option_id, user_id)
);
create index if not exists poll_votes_user_idx on poll_votes(user_id);

alter table chat_files enable row level security;
alter table message_reactions enable row level security;
alter table poll_votes enable row level security;
grant select, insert, update, delete on chat_files, message_reactions, poll_votes to app_server;
drop policy if exists app_server_all on chat_files;
create policy app_server_all on chat_files for all to app_server using (true) with check (true);
drop policy if exists app_server_all on message_reactions;
create policy app_server_all on message_reactions for all to app_server using (true) with check (true);
drop policy if exists app_server_all on poll_votes;
create policy app_server_all on poll_votes for all to app_server using (true) with check (true);
