-- 032: group chats. A chat between several members, or everyone in a plan. Messages live in the same table as
-- one-to-one messages (016), so unsending, reporting and account deletion work the same way for both.
-- Run once in the Supabase SQL editor. Safe to run twice.
create table if not exists group_chats (
  id text primary key,
  title text not null default '',
  created_by text references users(id) on delete set null,
  plan_id text unique references group_plans(id) on delete set null,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
-- status: active = in the chat; invited = asked, hasn't said yes; declined = said no (can't be asked again);
-- left = left by choice; removed = taken out, or no longer in the plan.
create table if not exists group_chat_members (
  chat_id text not null references group_chats(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  status text not null default 'active' check (status in ('active','invited','declined','left','removed')),
  added_by text references users(id) on delete set null,
  muted boolean not null default false,
  read_at timestamptz,
  visible_from timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (chat_id, user_id)
);
create index if not exists group_chat_members_user_idx on group_chat_members(user_id, status);
create index if not exists group_chat_members_added_idx on group_chat_members(added_by, joined_at) where status = 'invited';
alter table messages alter column conversation_id drop not null;
alter table messages add column if not exists group_id text references group_chats(id) on delete cascade;
alter table messages add column if not exists event jsonb;
alter table messages drop constraint if exists messages_one_chat_check;
alter table messages add constraint messages_one_chat_check check (num_nonnulls(conversation_id, group_id) = 1);
create index if not exists messages_group_idx on messages(group_id, created_at) where group_id is not null;
alter table group_chats enable row level security;
alter table group_chat_members enable row level security;
grant select, insert, update, delete on group_chats, group_chat_members to app_server;
drop policy if exists app_server_all on group_chats;
create policy app_server_all on group_chats for all to app_server using (true) with check (true);
drop policy if exists app_server_all on group_chat_members;
create policy app_server_all on group_chat_members for all to app_server using (true) with check (true);
