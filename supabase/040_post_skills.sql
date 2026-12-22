-- Skills on videos: "Gym, then Bench press" or "Music, then Guitar". A tagged video shows on that skill's page,
-- on the ideas and classes that teach it, and beside the exercise in training programs.
-- Skill ids live in the code (lib/skills.ts).
-- Run once in the Supabase SQL editor. Until it runs, videos post as before and can't be tagged.
create table if not exists post_skills (
  post_id text not null references posts(id) on delete cascade,
  skill text not null,
  kind text not null default 'doing' check (kind in ('lesson','song','doing')),
  created_at timestamptz not null default now(),
  primary key (post_id, skill)
);
create index if not exists post_skills_skill_idx on post_skills(skill, created_at desc);
alter table post_skills enable row level security;
grant select, insert, update, delete on post_skills to app_server;
drop policy if exists app_server_all on post_skills;
create policy app_server_all on post_skills for all to app_server using (true) with check (true);
