-- 005: website preview photos (og:image) for real places. Credited and linked back; admins can hide any.
create table if not exists site_photos (
  activity_id text primary key references activities(id) on delete cascade,
  image text,
  status text not null default 'none',
  hidden boolean not null default false,
  fetched_at timestamptz not null default now()
);
alter table site_photos enable row level security;
grant select, insert, update, delete on site_photos to app_server;
create policy app_server_all on site_photos for all to app_server using (true) with check (true);
