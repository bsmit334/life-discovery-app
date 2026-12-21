-- 014: revenue. Referral (affiliate) link clicks, recorded payouts, on/off switches,
-- featured placements for businesses, and the business Pro plan.
-- Featured placements and Pro are built but switched OFF (app_flags) until Brenden turns them on.
-- Click rows never hold who clicked: only the day, the program, the site and which page it came from.
create table if not exists app_flags (
  key text primary key,
  enabled boolean not null default false,
  updated_by text references users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create table if not exists outbound_clicks (
  id text primary key,
  day date not null,
  program text,
  host text not null,
  src text,
  activity_id text,
  affiliated boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists outbound_clicks_day_idx on outbound_clicks(day);
create table if not exists affiliate_payouts (
  id text primary key,
  program text not null,
  month text not null,
  amount_cents int not null,
  note text not null default '',
  created_by text references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists placements (
  id text primary key,
  activity_id text references activities(id) on delete cascade,
  post_id text references posts(id) on delete set null,
  owner_user_id text references users(id) on delete set null,
  advertiser text not null default '',
  label text not null default 'Featured',
  surfaces jsonb not null default '["home","explore"]',
  interests jsonb not null default '[]',
  city text,
  starts_on date not null,
  ends_on date not null,
  status text not null default 'active' check (status in ('requested','active','paused','ended')),
  fee_cents int not null default 0,
  notes text not null default '',
  created_by text references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists placements_live_idx on placements(status, starts_on, ends_on);
create table if not exists placement_stats (
  placement_id text not null references placements(id) on delete cascade,
  day date not null,
  surface text not null,
  impressions int not null default 0,
  clicks int not null default 0,
  primary key (placement_id, day, surface)
);
create table if not exists business_subscriptions (
  user_id text primary key references users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','pro')),
  status text not null default 'active' check (status in ('active','trial','comp','cancelled')),
  started_at timestamptz not null default now(),
  ends_at timestamptz,
  note text not null default '',
  granted_by text references users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table app_flags enable row level security;
alter table outbound_clicks enable row level security;
alter table affiliate_payouts enable row level security;
alter table placements enable row level security;
alter table placement_stats enable row level security;
alter table business_subscriptions enable row level security;
grant select, insert, update, delete on app_flags, outbound_clicks, affiliate_payouts, placements, placement_stats, business_subscriptions to app_server;
