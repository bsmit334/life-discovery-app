-- 012: photos for What's on events, found on each event's own page (its og:image), with the site credited.
-- image_checked_at stops the refresh from re-checking a page that had no photo more than once a month.
alter table city_events add column if not exists image_credit text;
alter table city_events add column if not exists image_checked_at timestamptz;
