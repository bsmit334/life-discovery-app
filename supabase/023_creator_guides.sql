-- 023: creator guides. A creator's list or day plan built from Lively places, each stop with their
-- own note (and optionally their own photo). guide_saves records that someone saved a guide, so the
-- creator sees a total (never who). page_visits also counts guide page visits.
create table if not exists creator_guides (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  title text not null,
  intro text not null default '',
  kind text not null default 'list' check (kind in ('list','day')),
  city text not null default 'any',
  stops jsonb not null default '[]',
  sponsored boolean not null default false,
  status text not null default 'draft' check (status in ('draft','published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists creator_guides_user_idx on creator_guides(user_id, updated_at);
create table if not exists guide_saves (
  guide_id text not null references creator_guides(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (guide_id, user_id)
);
alter table page_visits drop constraint if exists page_visits_kind_check;
alter table page_visits add constraint page_visits_kind_check check (kind in ('profile','post','guide'));
alter table creator_guides enable row level security;
alter table guide_saves enable row level security;
grant select, insert, update, delete on creator_guides, guide_saves to app_server;
drop policy if exists app_server_all on creator_guides;
create policy app_server_all on creator_guides for all to app_server using (true) with check (true);
drop policy if exists app_server_all on guide_saves;
create policy app_server_all on guide_saves for all to app_server using (true) with check (true);
