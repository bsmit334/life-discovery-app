-- 054: daily protein, carbs and fat targets for the food diary, in grams. Blank unless someone sets them.
-- Safe to run twice. Until it runs, macros can be logged and added up, and the target boxes stay hidden.
alter table food_settings add column if not exists protein_goal int;
alter table food_settings add column if not exists carbs_goal int;
alter table food_settings add column if not exists fat_goal int;
