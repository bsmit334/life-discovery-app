-- A place on a Life Board save, in the member's own words: name, address and unit.
-- Private like their notes: only read by the member's own board (lib/services.ts) and their data export.
alter table board_items add column if not exists place jsonb;
