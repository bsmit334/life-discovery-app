-- 003: real places (address, map location, website). Applied to the pilot project Dec 20, 2026.
alter table activities add column if not exists address text;
alter table activities add column if not exists lat double precision;
alter table activities add column if not exists lng double precision;
alter table activities add column if not exists website text;
alter table activities add column if not exists place_kind text;
