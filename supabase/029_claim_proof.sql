-- 029: proof that a business claim is real, and official accounts on locations.
-- Run once in the Supabase SQL editor, before the matching version of the site goes live. Safe to run twice.
-- No new tables: the existing grants and policies on listing_claims cover these columns.

alter table listing_claims
  add column if not exists site_code text,                 -- goes on the business's own website
  add column if not exists phone_code text,                -- read out when we call the number on the listing
  add column if not exists site_verified_at timestamptz,
  add column if not exists site_method text,               -- 'tag', 'file' or 'text'
  add column if not exists email_verified_at timestamptz,
  add column if not exists email_code_hash text,
  add column if not exists email_code_expires_at timestamptz,
  add column if not exists email_code_tries int not null default 0,
  add column if not exists phone_verified_at timestamptz,
  add column if not exists review_note text not null default '';

-- Claims already waiting get their codes too.
update listing_claims set
    site_code = 'lively-verify-' || substr(md5(gen_random_uuid()::text), 1, 12),
    phone_code = lpad(floor(random() * 1000000)::int::text, 6, '0')
  where status = 'pending' and site_code is null;

-- 'revoked' = it was approved, and later removed by an admin or given up by the business.
alter table listing_claims drop constraint if exists listing_claims_status_check;
alter table listing_claims add constraint listing_claims_status_check check (status in ('pending','approved','rejected','revoked'));
create index if not exists listing_claims_activity_idx on listing_claims(activity_id) where status = 'approved';
create index if not exists listing_claims_user_idx on listing_claims(user_id);
