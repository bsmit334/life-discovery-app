-- 018: growth and sharing. Run once in the Supabase SQL editor (safe to run again).
-- Invite codes and who invited whom, an optional school or community, public share links for
-- Life Boards and plans, growth counts for the admin dashboard, and hosted "Lively Firsts".
alter table users add column if not exists invite_code text;
create unique index if not exists users_invite_code_idx on users(invite_code);
alter table users add column if not exists invited_by text references users(id) on delete set null;
create index if not exists users_invited_by_idx on users(invited_by);
alter table users add column if not exists community text;
alter table users add column if not exists community_note text not null default '';

create table if not exists share_links (
  token text primary key,
  user_id text not null references users(id) on delete cascade,
  kind text not null check (kind in ('board','plan')),
  target_id text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists share_links_target_idx on share_links(user_id, kind, target_id);

-- No IP, device or location. Link-preview robots are not counted.
create table if not exists growth_events (
  id text primary key,
  type text not null check (type in ('share','share_view','invite_open','campus_open','signup','partner_view')),
  user_id text references users(id) on delete set null,
  ref_user_id text references users(id) on delete set null,
  target text,
  created_at timestamptz not null default now()
);
create index if not exists growth_events_when_idx on growth_events(type, created_at desc);
create index if not exists growth_events_ref_idx on growth_events(ref_user_id);

alter table city_events add column if not exists hosted boolean not null default false;
alter table city_events add column if not exists capacity int;
alter table city_events add column if not exists partner text;
alter table city_events add column if not exists partner_until date;

alter table share_links enable row level security;
alter table growth_events enable row level security;
grant select, insert, update, delete on share_links, growth_events to app_server;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'share_links' and policyname = 'app_server_all') then
    create policy app_server_all on share_links for all to app_server using (true) with check (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'growth_events' and policyname = 'app_server_all') then
    create policy app_server_all on growth_events for all to app_server using (true) with check (true);
  end if;
end $$;
