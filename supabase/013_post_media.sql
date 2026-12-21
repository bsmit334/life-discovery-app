-- 013: Instagram-style posting. A post can hold up to 10 photos (a carousel) or one video,
-- is either a "post" or a "reel", and remembers its crop shape plus each slide's filter,
-- framing and video trim. Run once in the Supabase SQL editor. Existing posts keep working.
alter table posts add column if not exists format text not null default 'post';
alter table posts add column if not exists aspect text;
alter table posts add column if not exists slides jsonb not null default '[]'::jsonb;
