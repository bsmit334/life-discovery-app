-- 006: What's on. Dated events and promotions (curated list, official feeds, member posts),
-- RSVPs, member notes on events, reports, and the list of feed sources. Run once in the Supabase SQL editor.
-- what's on: dated events and promotions from the curated list, official feeds and members
create table if not exists city_events (
  id text primary key,
  title text not null,
  summary text not null default '',
  kind text not null default 'event' check (kind in ('event','promotion','class')),
  category text not null,
  tags jsonb not null default '[]',
  starts_on date not null,
  ends_on date,
  time_text text not null default '',
  venue text not null default '',
  address text,
  lat double precision,
  lng double precision,
  url text,
  image_url text,
  price_text text not null default '',
  source text not null check (source in ('curated','feed','member')),
  source_id text,
  external_id text,
  verification text not null default '',
  activity_id text references activities(id) on delete set null,
  submitted_by text references users(id) on delete set null,
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists city_events_ext_idx on city_events(source_id, external_id);
create index if not exists city_events_when_idx on city_events(status, starts_on);
create table if not exists city_event_rsvps (
  user_id text not null references users(id) on delete cascade,
  event_id text not null references city_events(id) on delete cascade,
  state text not null check (state in ('going','interested')),
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);
create index if not exists city_event_rsvps_event_idx on city_event_rsvps(event_id);
create table if not exists city_event_notes (
  id text primary key,
  event_id text not null references city_events(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  kind text not null check (kind in ('tip','meetup','link','deal')),
  text text not null default '',
  url text,
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now()
);
create index if not exists city_event_notes_event_idx on city_event_notes(event_id);
create table if not exists city_event_reports (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  event_id text not null references city_events(id) on delete cascade,
  note_id text references city_event_notes(id) on delete cascade,
  reason text not null default '',
  status text not null default 'open',
  created_at timestamptz not null default now()
);
create table if not exists event_sources (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('ics','rss','ticketmaster','eventbrite','jsonld')),
  url text not null default '',
  category text,
  enabled boolean not null default true,
  last_run_at timestamptz,
  last_status text not null default '',
  last_count int not null default 0,
  created_at timestamptz not null default now()
);
alter table city_events enable row level security;
alter table city_event_rsvps enable row level security;
alter table city_event_notes enable row level security;
alter table city_event_reports enable row level security;
alter table event_sources enable row level security
;
grant select, insert, update, delete on city_events to app_server;
create policy app_server_all on city_events for all to app_server using (true) with check (true);
grant select, insert, update, delete on city_event_rsvps to app_server;
create policy app_server_all on city_event_rsvps for all to app_server using (true) with check (true);
grant select, insert, update, delete on city_event_notes to app_server;
create policy app_server_all on city_event_notes for all to app_server using (true) with check (true);
grant select, insert, update, delete on city_event_reports to app_server;
create policy app_server_all on city_event_reports for all to app_server using (true) with check (true);
grant select, insert, update, delete on event_sources to app_server;
create policy app_server_all on event_sources for all to app_server using (true) with check (true);
