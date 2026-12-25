-- 057: an age range people can choose to share ('18-34', '35-54' or '55+'). Blank unless someone picks one.
-- We still never store a date of birth. Safe to run twice. Until it runs, the question stays hidden.
alter table preferences add column if not exists age_range text;
