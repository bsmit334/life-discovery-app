-- 041: making a night out your own. Stops can have their own name and a note, and a spot can be any address,
-- with a unit number and how to get in.
-- Addresses sit in their own table so they are never read along with the plan, its public invite or its poster.
-- A spot marked as someone's home shows its address only to the person who added it, whoever made the plan,
-- friends that person invited, and anyone they say yes to ("shown" holds those ids).
-- Addresses are deleted 7 days after the plan's day (60 days after they were last changed when no day was set).
-- Run once in the Supabase SQL editor. Safe to run twice. Until it runs, spots can be typed in by name only.
alter table plan_stops add column if not exists label text not null default '';
alter table plan_stops add column if not exists note text not null default '';
create table if not exists plan_spots (
  option_id text primary key references plan_options(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  address text not null,
  unit text not null default '',
  detail text not null default '',
  home boolean not null default true,
  lat double precision,
  lng double precision,
  shown jsonb not null default '[]',
  updated_at timestamptz not null default now()
);
create index if not exists plan_spots_user_idx on plan_spots(user_id);
alter table plan_spots enable row level security;
grant select, insert, update, delete on plan_spots to app_server;
drop policy if exists app_server_all on plan_spots;
create policy app_server_all on plan_spots for all to app_server using (true) with check (true);
