-- 016: direct messages. One-to-one chats between members, message requests from people
-- who don't follow you, blocking, and reporting a message to the curators.
-- Curators only ever see a message someone reported, never whole chats.
create table if not exists conversations (
  id text primary key,
  user_a text not null references users(id) on delete cascade,
  user_b text not null references users(id) on delete cascade,
  status text not null default 'active' check (status in ('request','active')),
  started_by text references users(id) on delete set null,
  a_read_at timestamptz,
  b_read_at timestamptz,
  a_cleared_at timestamptz,
  b_cleared_at timestamptz,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (user_a < user_b),
  unique (user_a, user_b)
);
create index if not exists conversations_a_idx on conversations(user_a, last_message_at desc);
create index if not exists conversations_b_idx on conversations(user_b, last_message_at desc);
create table if not exists messages (
  id text primary key,
  conversation_id text not null references conversations(id) on delete cascade,
  sender_id text not null references users(id) on delete cascade,
  body text not null default '',
  share jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists messages_conversation_idx on messages(conversation_id, created_at);
create index if not exists messages_sender_idx on messages(sender_id, created_at);
create table if not exists user_blocks (
  blocker_id text not null references users(id) on delete cascade,
  blocked_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
create index if not exists user_blocks_blocked_idx on user_blocks(blocked_id);
create table if not exists message_reports (
  id text primary key,
  message_id text not null references messages(id) on delete cascade,
  reporter_id text not null references users(id) on delete cascade,
  reason text not null default '',
  status text not null default 'open' check (status in ('open','dismissed','removed')),
  created_at timestamptz not null default now(),
  unique (message_id, reporter_id)
);
create table if not exists message_settings (
  user_id text primary key references users(id) on delete cascade,
  allow_requests boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table conversations enable row level security;
alter table messages enable row level security;
alter table user_blocks enable row level security;
alter table message_reports enable row level security;
alter table message_settings enable row level security;
