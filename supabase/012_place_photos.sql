-- 012: photos of the actual place from Wikimedia Commons (freely licensed), stored next to website
-- photos with their credit line and a link to the file page. Run once in the Supabase SQL editor.
alter table site_photos add column if not exists credit text;
alter table site_photos add column if not exists credit_url text;
