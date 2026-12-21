-- 015: creator links. Profile links (link in bio), creators' own referral IDs, which creator a
-- referral tap belongs to, and visit counts for creator pages and posts from people outside Lively.
-- Counts are totals per day only: never who.
alter table users add column if not exists links jsonb not null default '[]';
alter table users add column if not exists earning_ids jsonb not null default '{}';
alter table outbound_clicks add column if not exists creator_id text references users(id) on delete cascade;
alter table outbound_clicks add column if not exists post_id text;
alter table outbound_clicks add column if not exists link_index int;
create index if not exists outbound_clicks_creator_idx on outbound_clicks(creator_id, day);
create table if not exists page_visits (
  kind text not null check (kind in ('profile','post')),
  target_id text not null,
  day date not null,
  guests int not null default 0,
  members int not null default 0,
  primary key (kind, target_id, day)
);
alter table page_visits enable row level security;
grant select, insert, update, delete on page_visits to app_server;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'page_visits' and policyname = 'app_server_all') then
    create policy app_server_all on page_visits for all to app_server using (true) with check (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'outbound_clicks' and policyname = 'app_server_all') then
    create policy app_server_all on outbound_clicks for all to app_server using (true) with check (true);
  end if;
end $$;
