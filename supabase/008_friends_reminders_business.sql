-- 008: doing things with friends, gentle reminders, the business dashboard and "My first" cards.
-- Run once in the Supabase SQL editor. Until it runs, these features say they aren't switched on yet
-- and the rest of the app keeps working.

-- plans with friends: one plan, the people invited, and who's in
create table if not exists group_plans (
  id text primary key,
  owner_id text not null references users(id) on delete cascade,
  activity_id text references activities(id) on delete set null,
  title text not null,
  plan_date date,
  time_text text not null default '',
  note text not null default '',
  invite_code text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists group_plans_owner_idx on group_plans(owner_id);
create table if not exists plan_members (
  plan_id text not null references group_plans(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  status text not null default 'invited' check (status in ('invited','in','maybe','out')),
  invited_by text references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (plan_id, user_id)
);
create index if not exists plan_members_user_idx on plan_members(user_id);

-- shared boards: a board a few friends fill together, with "I'm keen" votes
create table if not exists shared_boards (
  id text primary key,
  owner_id text not null references users(id) on delete cascade,
  title text not null,
  invite_code text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists shared_board_members (
  board_id text not null references shared_boards(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (board_id, user_id)
);
create index if not exists shared_board_members_user_idx on shared_board_members(user_id);
create table if not exists shared_board_items (
  id text primary key,
  board_id text not null references shared_boards(id) on delete cascade,
  activity_id text references activities(id) on delete set null,
  title text not null,
  note text not null default '',
  added_by text references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists shared_board_items_board_idx on shared_board_items(board_id);
create table if not exists shared_board_votes (
  item_id text not null references shared_board_items(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (item_id, user_id)
);

-- in-app notifications and reminder settings (email is opt-in)
create table if not exists notifications (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null default '',
  url text,
  dedupe_key text,
  emailed boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications(user_id, created_at desc);
create unique index if not exists notifications_dedupe_idx on notifications(user_id, dedupe_key);
create table if not exists reminder_settings (
  user_id text primary key references users(id) on delete cascade,
  weekly_picks boolean not null default true,
  plan_reminders boolean not null default true,
  friend_activity boolean not null default true,
  email boolean not null default false,
  updated_at timestamptz not null default now()
);

-- business dashboard: claim a listing, post deals
create table if not exists listing_claims (
  id text primary key,
  activity_id text not null references activities(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  business_name text not null,
  role_title text not null default '',
  contact_email text not null default '',
  phone text not null default '',
  note text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists listing_claims_status_idx on listing_claims(status, created_at desc);
create table if not exists business_deals (
  id text primary key,
  activity_id text not null references activities(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  title text not null,
  detail text not null default '',
  url text,
  ends_on date,
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now()
);
create index if not exists business_deals_activity_idx on business_deals(activity_id);

-- "My first ___" cards: created only when someone chooses to share one
create table if not exists first_cards (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  activity_id text references activities(id) on delete set null,
  label text not null,
  show_name boolean not null default false,
  tried_on date not null,
  created_at timestamptz not null default now()
);
create index if not exists first_cards_user_idx on first_cards(user_id);

alter table group_plans enable row level security;
alter table plan_members enable row level security;
alter table shared_boards enable row level security;
alter table shared_board_members enable row level security;
alter table shared_board_items enable row level security;
alter table shared_board_votes enable row level security;
alter table notifications enable row level security;
alter table reminder_settings enable row level security;
alter table listing_claims enable row level security;
alter table business_deals enable row level security;
alter table first_cards enable row level security;

-- the website's limited login
grant select, insert, update, delete on group_plans to app_server;
grant select, insert, update, delete on plan_members to app_server;
grant select, insert, update, delete on shared_boards to app_server;
grant select, insert, update, delete on shared_board_members to app_server;
grant select, insert, update, delete on shared_board_items to app_server;
grant select, insert, update, delete on shared_board_votes to app_server;
grant select, insert, update, delete on notifications to app_server;
grant select, insert, update, delete on reminder_settings to app_server;
grant select, insert, update, delete on listing_claims to app_server;
grant select, insert, update, delete on business_deals to app_server;
grant select, insert, update, delete on first_cards to app_server;
create policy app_server_all on group_plans for all to app_server using (true) with check (true);
create policy app_server_all on plan_members for all to app_server using (true) with check (true);
create policy app_server_all on shared_boards for all to app_server using (true) with check (true);
create policy app_server_all on shared_board_members for all to app_server using (true) with check (true);
create policy app_server_all on shared_board_items for all to app_server using (true) with check (true);
create policy app_server_all on shared_board_votes for all to app_server using (true) with check (true);
create policy app_server_all on notifications for all to app_server using (true) with check (true);
create policy app_server_all on reminder_settings for all to app_server using (true) with check (true);
create policy app_server_all on listing_claims for all to app_server using (true) with check (true);
create policy app_server_all on business_deals for all to app_server using (true) with check (true);
create policy app_server_all on first_cards for all to app_server using (true) with check (true);
