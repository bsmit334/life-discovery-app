-- 045: your usual spots. A private tally of how many nights someone said they were going to a place,
-- kept when the plan itself is deleted after the night. No dates except the latest, and only that person sees it.
-- Safe to run twice. Until it runs, usual spots only count plans made with friends.
create table if not exists usual_spots (
  user_id text not null references users(id) on delete cascade,
  activity_id text not null references activities(id) on delete cascade,
  times int not null default 0,
  last_night date,
  hidden boolean not null default false,
  primary key (user_id, activity_id)
);
alter table usual_spots enable row level security;
grant select, insert, update, delete on usual_spots to app_server;
drop policy if exists app_server_all on usual_spots;
create policy app_server_all on usual_spots for all to app_server using (true) with check (true);
