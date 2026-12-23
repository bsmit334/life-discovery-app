-- Swiping through things to do (/swipe), alone and with friends.
-- swipe_seen: what someone answered on their own stack, so a card doesn't come back for a while. Private.
-- swipe_stacks: a stack sent to friends. swipe_people: who joined it, members or friends with only a first name.
-- swipe_answers: their answers. Nobody is ever shown who skipped what: the app only reads out matches.
-- Run once in the Supabase SQL editor. Safe to run twice. Until it runs, swiping alone works and this device
-- remembers today's answers; swiping with friends stays hidden.
create table if not exists swipe_seen (
  user_id text not null references users(id) on delete cascade,
  card text not null,
  mix text not null default 'all',
  yes boolean not null,
  created_at timestamptz not null default now(),
  primary key (user_id, card)
);
create index if not exists swipe_seen_day_idx on swipe_seen(user_id, created_at desc);
create table if not exists swipe_stacks (
  id text primary key,
  owner_id text not null references users(id) on delete cascade,
  title text not null default '',
  code text not null,
  cards jsonb not null,
  plans jsonb not null default '{}',
  created_at timestamptz not null default now(),
  ends_at timestamptz not null
);
create index if not exists swipe_stacks_owner_idx on swipe_stacks(owner_id, created_at desc);
create table if not exists swipe_people (
  id text primary key,
  stack_id text not null references swipe_stacks(id) on delete cascade,
  user_id text references users(id) on delete cascade,
  guest_key text,
  guest_name text not null default '',
  done_at timestamptz,
  created_at timestamptz not null default now(),
  check ((user_id is null) <> (guest_key is null)),
  unique (stack_id, user_id),
  unique (stack_id, guest_key)
);
create index if not exists swipe_people_user_idx on swipe_people(user_id);
create table if not exists swipe_answers (
  person_id text not null references swipe_people(id) on delete cascade,
  stack_id text not null references swipe_stacks(id) on delete cascade,
  card text not null,
  yes boolean not null,
  created_at timestamptz not null default now(),
  primary key (person_id, card)
);
create index if not exists swipe_answers_stack_idx on swipe_answers(stack_id, card);
alter table swipe_seen enable row level security;
alter table swipe_stacks enable row level security;
alter table swipe_people enable row level security;
alter table swipe_answers enable row level security;
grant select, insert, update, delete on swipe_seen to app_server;
drop policy if exists app_server_all on swipe_seen;
create policy app_server_all on swipe_seen for all to app_server using (true) with check (true);
grant select, insert, update, delete on swipe_stacks to app_server;
drop policy if exists app_server_all on swipe_stacks;
create policy app_server_all on swipe_stacks for all to app_server using (true) with check (true);
grant select, insert, update, delete on swipe_people to app_server;
drop policy if exists app_server_all on swipe_people;
create policy app_server_all on swipe_people for all to app_server using (true) with check (true);
grant select, insert, update, delete on swipe_answers to app_server;
drop policy if exists app_server_all on swipe_answers;
create policy app_server_all on swipe_answers for all to app_server using (true) with check (true);
