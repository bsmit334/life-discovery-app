-- One-time setup for the online database (already applied to the pilot project).
-- Creates the tables, locks them away from the public API with row level security,
-- and creates the limited "app_server" role the website connects as.

create table if not exists users (
  id text primary key,
  email text not null unique,
  name text not null,
  password_hash text not null,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  token text primary key,
  user_id text not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists preferences (
  user_id text primary key references users(id) on delete cascade,
  onboarded boolean not null default false,
  interests jsonb not null default '[]',
  curious_about text not null default '',
  typical_day text not null default '',
  budget text not null default 'any',
  energy text not null default 'any',
  social text not null default 'either',
  time_window text not null default 'flexible',
  learned jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create table if not exists businesses (
  id text primary key,
  name text not null,
  contact_email text not null default '',
  website text,
  owner_user_id text references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists activities (
  id text primary key,
  title text not null,
  summary text not null,
  category text not null,
  tags jsonb not null default '[]',
  cost_tier int not null default 1,
  cost_text text not null default '',
  time_text text not null default '',
  skill_level text not null default 'beginner',
  energy text not null default 'medium',
  social text not null default 'either',
  location text,
  how_to_begin jsonb not null default '[]',
  booking_url text,
  media jsonb not null,
  source_url text,
  permission text not null,
  business_id text references businesses(id) on delete set null,
  submitted_by text references users(id) on delete set null,
  status text not null default 'pending' check (status in ('published','pending','rejected','hidden')),
  is_demo boolean not null default false,
  accessibility text,
  quality real not null default 0.7,
  created_at timestamptz not null default now()
);
create table if not exists feedback (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  activity_id text not null references activities(id) on delete cascade,
  action text not null check (action in ('interested','want_to_try','not_for_me')),
  created_at timestamptz not null default now()
);
create index if not exists feedback_user_idx on feedback(user_id);
create table if not exists board_items (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  activity_id text references activities(id) on delete set null,
  title text not null,
  state text not null,
  theme text not null default '',
  notes text not null default '',
  links jsonb not null default '[]',
  plan_date text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists board_user_idx on board_items(user_id);
create table if not exists reflections (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  board_item_id text,
  activity_id text,
  enjoyment int not null check (enjoyment between 1 and 5),
  would_do_again boolean not null default false,
  text text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists reflections_user_idx on reflections(user_id);
create table if not exists reports (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  activity_id text not null references activities(id) on delete cascade,
  reason text not null default '',
  status text not null default 'open',
  created_at timestamptz not null default now()
);
alter table users enable row level security;
alter table sessions enable row level security;
alter table preferences enable row level security;
alter table businesses enable row level security;
alter table activities enable row level security;
alter table feedback enable row level security;
alter table board_items enable row level security;
alter table reflections enable row level security;
alter table reports enable row level security;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'app_server') then
    create role app_server login password 'CHOOSE-A-STRONG-PASSWORD';
  end if;
end $$;
grant usage on schema public to app_server;
grant select, insert, update, delete on all tables in schema public to app_server;
create policy app_server_all on users for all to app_server using (true) with check (true);
create policy app_server_all on sessions for all to app_server using (true) with check (true);
create policy app_server_all on preferences for all to app_server using (true) with check (true);
create policy app_server_all on businesses for all to app_server using (true) with check (true);
create policy app_server_all on activities for all to app_server using (true) with check (true);
create policy app_server_all on feedback for all to app_server using (true) with check (true);
create policy app_server_all on board_items for all to app_server using (true) with check (true);
create policy app_server_all on reflections for all to app_server using (true) with check (true);
create policy app_server_all on reports for all to app_server using (true) with check (true);
