-- 037: your own recipes and fitness plans, and the food diary.
-- own_guides: private to the person who made it unless they share it. A curator can hide a shared one.
-- food_entries and food_settings: only ever read by the person they belong to. Nothing here feeds
-- recommendations, activity records, boards or profiles. All of it goes when the account is deleted.
-- The last part lets a recipe or a fitness plan sit on a Life Board as a piece.
-- Run once in the Supabase SQL editor. Until it runs, these pages say they aren't switched on yet.
create table if not exists own_guides (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  kind text not null check (kind in ('recipe','program')),
  title text not null,
  data jsonb not null default '{}',
  shared boolean not null default false,
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists own_guides_user_idx on own_guides(user_id, kind);
create index if not exists own_guides_shared_idx on own_guides(kind, updated_at) where shared;
create table if not exists food_entries (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  day date not null,
  meal text not null check (meal in ('breakfast','lunch','dinner','snack')),
  name text not null,
  amount text not null default '',
  kcal int,
  protein double precision,
  carbs double precision,
  fat double precision,
  created_at timestamptz not null default now()
);
create index if not exists food_entries_day_idx on food_entries(user_id, day);
create table if not exists food_settings (
  user_id text primary key references users(id) on delete cascade,
  numbers boolean not null default true,
  macros boolean not null default false,
  goal int,
  updated_at timestamptz not null default now()
);
alter table own_guides enable row level security;
alter table food_entries enable row level security;
alter table food_settings enable row level security;
grant select, insert, update, delete on own_guides, food_entries, food_settings to app_server;
drop policy if exists app_server_all on own_guides;
create policy app_server_all on own_guides for all to app_server using (true) with check (true);
drop policy if exists app_server_all on food_entries;
create policy app_server_all on food_entries for all to app_server using (true) with check (true);
drop policy if exists app_server_all on food_settings;
create policy app_server_all on food_settings for all to app_server using (true) with check (true);
alter table board_blocks drop constraint if exists board_blocks_kind_check;
alter table board_blocks add constraint board_blocks_kind_check check (kind in ('flow','booking','link','list','budget','tracker','note','board','recipe','program','records'));
