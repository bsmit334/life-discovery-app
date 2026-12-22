-- 034: sections on business pages (schedule, events, products, featured), and following a schedule.
-- Run once in the Supabase SQL editor. Safe to run twice. Additive only: nothing is changed or deleted.
create table if not exists page_sections (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  kind text not null check (kind in ('schedule','events','products','featured')),
  title text not null,
  position int not null default 0,
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists page_sections_user_idx on page_sections(user_id, position);
create table if not exists page_items (
  id text primary key,
  section_id text not null references page_sections(id) on delete cascade,
  title text not null,
  detail text not null default '',
  url text,
  price_text text not null default '',
  image_path text,
  image_url text,
  item_date date,
  start_time text,
  end_time text,
  venue text not null default '',
  activity_id text references activities(id) on delete set null,
  side text check (side in ('home','away')),
  result text not null default '',
  position int not null default 0,
  status text not null default 'published' check (status in ('published','cancelled','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists page_items_section_idx on page_items(section_id, item_date);
create index if not exists page_items_date_idx on page_items(item_date);
create table if not exists page_section_follows (
  section_id text not null references page_sections(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (section_id, user_id)
);
create index if not exists page_section_follows_user_idx on page_section_follows(user_id);
-- A plan with friends that was made from a game or event.
alter table group_plans add column if not exists page_item_id text references page_items(id) on delete set null;
create index if not exists group_plans_page_item_idx on group_plans(page_item_id) where page_item_id is not null;

alter table page_sections enable row level security;
alter table page_items enable row level security;
alter table page_section_follows enable row level security;
grant select, insert, update, delete on page_sections, page_items, page_section_follows to app_server;
drop policy if exists app_server_all on page_sections;
create policy app_server_all on page_sections for all to app_server using (true) with check (true);
drop policy if exists app_server_all on page_items;
create policy app_server_all on page_items for all to app_server using (true) with check (true);
drop policy if exists app_server_all on page_section_follows;
create policy app_server_all on page_section_follows for all to app_server using (true) with check (true);
