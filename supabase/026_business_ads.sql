-- 026: businesses paying to promote (all switched off until Brenden turns them on in Admin > Revenue).
--  - first-timer offers: a deal marked first_timer gets a claim code per person; businesses mark it redeemed;
--    Lively counts claims per month to bill them.
--  - Lively Picks: free editorial cards an admin chooses (never paid).
--  - paid event boosts: a partner event that paid shows "Sponsored" instead of "Lively partner".
--  - ad orders: what a business bought (Sponsored spot, Pro, event boost), its Stripe ids and review status.
alter table business_deals add column if not exists first_timer boolean not null default false;
create table if not exists offer_claims (
  id text primary key,
  deal_id text not null references business_deals(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  code text not null,
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  unique (deal_id, user_id)
);
create index if not exists offer_claims_deal_idx on offer_claims(deal_id, created_at);
create table if not exists lively_picks (
  id text primary key,
  activity_id text not null references activities(id) on delete cascade,
  city text,
  note text not null default '',
  starts_on date,
  ends_on date,
  created_by text references users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table city_events add column if not exists partner_paid boolean not null default false;
create table if not exists ad_orders (
  id text primary key,
  user_id text references users(id) on delete set null,
  product text not null check (product in ('sponsored','pro','event_boost')),
  activity_id text references activities(id) on delete set null,
  event_id text,
  interests jsonb not null default '[]',
  starts_on date,
  amount_cents int not null,
  billing text not null check (billing in ('month','once')),
  status text not null default 'pending_payment' check (status in ('pending_payment','requested','in_review','active','rejected','cancelled')),
  stripe_session_id text,
  stripe_customer_id text,
  stripe_subscription_id text,
  placement_id text,
  agreement_version text,
  note text not null default '',
  review_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ad_orders_status_idx on ad_orders(status, created_at desc);
create unique index if not exists ad_orders_session_idx on ad_orders(stripe_session_id);
alter table business_subscriptions add column if not exists stripe_customer_id text;
alter table business_subscriptions add column if not exists stripe_subscription_id text;
alter table offer_claims enable row level security;
alter table lively_picks enable row level security;
alter table ad_orders enable row level security;
grant select, insert, update, delete on offer_claims, lively_picks, ad_orders to app_server;
drop policy if exists app_server_all on offer_claims;
create policy app_server_all on offer_claims for all to app_server using (true) with check (true);
drop policy if exists app_server_all on lively_picks;
create policy app_server_all on lively_picks for all to app_server using (true) with check (true);
drop policy if exists app_server_all on ad_orders;
create policy app_server_all on ad_orders for all to app_server using (true) with check (true);
