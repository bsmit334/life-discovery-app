// Database schema. Idempotent: safe to run on every start.
// Row level security is switched on for every table with NO policies, so the
// Supabase public API (anon/publishable key) can read or write nothing. The app
// talks to the database only from the server, and lib/services.ts enforces who
// may see and change what.
export const SCHEMA_SQL = `
create table if not exists users (
  id text primary key,
  email text not null unique,
  name text not null,
  password_hash text not null,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  token text primary key,
  user_id text not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists preferences (
  user_id text primary key references users(id) on delete cascade,
  onboarded boolean not null default false,
  interests jsonb not null default '[]',
  curious_about text not null default '',
  typical_day text not null default '',
  budget text not null default 'any',
  energy text not null default 'any',
  social text not null default 'either',
  time_window text not null default 'flexible',
  learned jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create table if not exists businesses (
  id text primary key,
  name text not null,
  contact_email text not null default '',
  website text,
  owner_user_id text references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists activities (
  id text primary key,
  title text not null,
  summary text not null,
  category text not null,
  tags jsonb not null default '[]',
  cost_tier int not null default 1,
  cost_text text not null default '',
  time_text text not null default '',
  skill_level text not null default 'beginner',
  energy text not null default 'medium',
  social text not null default 'either',
  location text,
  how_to_begin jsonb not null default '[]',
  booking_url text,
  media jsonb not null,
  source_url text,
  permission text not null,
  business_id text references businesses(id) on delete set null,
  submitted_by text references users(id) on delete set null,
  status text not null default 'pending' check (status in ('published','pending','rejected','hidden')),
  is_demo boolean not null default false,
  accessibility text,
  quality real not null default 0.7,
  created_at timestamptz not null default now()
);
create table if not exists feedback (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  activity_id text not null references activities(id) on delete cascade,
  action text not null check (action in ('interested','want_to_try','not_for_me')),
  created_at timestamptz not null default now()
);
create index if not exists feedback_user_idx on feedback(user_id);
create table if not exists board_items (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  activity_id text references activities(id) on delete set null,
  title text not null,
  state text not null,
  theme text not null default '',
  notes text not null default '',
  links jsonb not null default '[]',
  plan_date text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists board_user_idx on board_items(user_id);
create table if not exists reflections (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  board_item_id text,
  activity_id text,
  enjoyment int not null check (enjoyment between 1 and 5),
  would_do_again boolean not null default false,
  text text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists reflections_user_idx on reflections(user_id);
create table if not exists reports (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  activity_id text not null references activities(id) on delete cascade,
  reason text not null default '',
  status text not null default 'open',
  created_at timestamptz not null default now()
);
-- social: public profiles, posts (photo or video), follows, likes, post reports
alter table users add column if not exists username text;
alter table users add column if not exists bio text not null default '';
alter table users add column if not exists avatar_url text;
alter table users add column if not exists website text;
alter table users add column if not exists account_type text not null default 'person';
alter table users add column if not exists is_demo boolean not null default false;
create unique index if not exists users_username_idx on users(username);
create table if not exists posts (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  media_kind text not null check (media_kind in ('image','video')),
  media_url text not null,
  storage_path text,
  caption text not null default '',
  activity_id text references activities(id) on delete set null,
  archived boolean not null default false,
  status text not null default 'published' check (status in ('published','hidden')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists posts_user_idx on posts(user_id);
create index if not exists posts_created_idx on posts(created_at desc);
create table if not exists follows (
  follower_id text not null references users(id) on delete cascade,
  followee_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index if not exists follows_followee_idx on follows(followee_id);
create table if not exists post_likes (
  user_id text not null references users(id) on delete cascade,
  post_id text not null references posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists post_likes_post_idx on post_likes(post_id);
create table if not exists post_reports (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  post_id text not null references posts(id) on delete cascade,
  reason text not null default '',
  status text not null default 'open',
  created_at timestamptz not null default now()
);
alter table board_items add column if not exists post_id text references posts(id) on delete set null;
-- real places: map location and contact details
alter table activities add column if not exists address text;
alter table activities add column if not exists lat double precision;
alter table activities add column if not exists lng double precision;
alter table activities add column if not exists website text;
alter table activities add column if not exists place_kind text;
-- analytics: first-party product events (no IP, device, location or search text)
create table if not exists events (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  type text not null,
  activity_id text references activities(id) on delete cascade,
  slot text,
  created_at timestamptz not null default now()
);
create index if not exists events_user_idx on events(user_id, created_at desc);
create index if not exists events_type_idx on events(type, created_at desc);
-- website preview photos for real places (og:image), credited and linked back, and admins can hide any
create table if not exists site_photos (
  activity_id text primary key references activities(id) on delete cascade,
  image text,
  status text not null default 'none',
  hidden boolean not null default false,
  fetched_at timestamptz not null default now(),
  credit text, -- Wikimedia Commons photos: author and licence (supabase/012)
  credit_url text
);
-- career roadmaps: one per user and career, with the chosen type (specialty), target date and ticked steps
create table if not exists career_plans (
  user_id text not null references users(id) on delete cascade,
  career_id text not null,
  specialty_id text,
  target_date text,
  done jsonb not null default '[]',
  notes text not null default '',
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, career_id)
);
-- vision and goals on the Life Board: what you want your life to look like, short and long-term goals, inspirations
create table if not exists life_goals (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  kind text not null check (kind in ('vision','short','long','inspiration')),
  area text not null default '',
  title text not null,
  detail text not null default '',
  url text,
  target_date text,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists life_goals_user_idx on life_goals(user_id, created_at);
alter table users enable row level security;
alter table sessions enable row level security;
alter table preferences enable row level security;
alter table businesses enable row level security;
alter table activities enable row level security;
alter table feedback enable row level security;
alter table board_items enable row level security;
alter table reflections enable row level security;
alter table reports enable row level security;
alter table posts enable row level security;
alter table follows enable row level security;
alter table post_likes enable row level security;
alter table post_reports enable row level security;
alter table events enable row level security;
alter table site_photos enable row level security;
-- what's on: dated events and promotions from the curated list, official feeds and members
create table if not exists city_events (
  id text primary key,
  title text not null,
  summary text not null default '',
  kind text not null default 'event' check (kind in ('event','promotion','class')),
  category text not null,
  tags jsonb not null default '[]',
  starts_on date not null,
  ends_on date,
  time_text text not null default '',
  venue text not null default '',
  address text,
  lat double precision,
  lng double precision,
  url text,
  image_url text,
  price_text text not null default '',
  source text not null check (source in ('curated','feed','member')),
  source_id text,
  external_id text,
  verification text not null default '',
  activity_id text references activities(id) on delete set null,
  submitted_by text references users(id) on delete set null,
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists city_events_ext_idx on city_events(source_id, external_id);
create index if not exists city_events_when_idx on city_events(status, starts_on);
create table if not exists city_event_rsvps (
  user_id text not null references users(id) on delete cascade,
  event_id text not null references city_events(id) on delete cascade,
  state text not null check (state in ('going','interested')),
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);
create index if not exists city_event_rsvps_event_idx on city_event_rsvps(event_id);
create table if not exists city_event_notes (
  id text primary key,
  event_id text not null references city_events(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  kind text not null check (kind in ('tip','meetup','link','deal')),
  text text not null default '',
  url text,
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now()
);
create index if not exists city_event_notes_event_idx on city_event_notes(event_id);
create table if not exists city_event_reports (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  event_id text not null references city_events(id) on delete cascade,
  note_id text references city_event_notes(id) on delete cascade,
  reason text not null default '',
  status text not null default 'open',
  created_at timestamptz not null default now()
);
create table if not exists event_sources (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('ics','rss','ticketmaster','eventbrite','jsonld')),
  url text not null default '',
  category text,
  enabled boolean not null default true,
  last_run_at timestamptz,
  last_status text not null default '',
  last_count int not null default 0,
  created_at timestamptz not null default now()
);
alter table city_events enable row level security;
alter table city_event_rsvps enable row level security;
alter table city_event_notes enable row level security;
alter table city_event_reports enable row level security;
alter table event_sources enable row level security;
alter table career_plans enable row level security;
alter table life_goals enable row level security;
-- trust basics and pilot survey (supabase/009_trust_survey.sql)
create table if not exists user_trust (
  user_id text primary key references users(id) on delete cascade,
  adult_confirmed_at timestamptz,
  terms_version text,
  terms_accepted_at timestamptz,
  email_verified_at timestamptz,
  updated_at timestamptz not null default now()
);
create table if not exists auth_tokens (
  token_hash text primary key,
  user_id text not null references users(id) on delete cascade,
  kind text not null check (kind in ('verify','reset')),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists auth_tokens_user_idx on auth_tokens(user_id, kind, created_at);
create table if not exists pilot_surveys (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  miss text not null check (miss in ('very','somewhat','not')),
  usefulness int not null check (usefulness between 1 and 5),
  tried_new text not null check (tried_new in ('yes','planning','no')),
  main_benefit text not null default '',
  improve text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists pilot_surveys_user_idx on pilot_surveys(user_id, created_at);
insert into user_trust (user_id, email_verified_at) select id, created_at from users where is_demo or role = 'admin' on conflict do nothing;
alter table user_trust enable row level security;
alter table auth_tokens enable row level security;
alter table pilot_surveys enable row level security;
-- how each person's Life Board looks: title, theme, layout, cover, tile order, sizes and photos (private to the user)
create table if not exists board_styles (
  user_id text primary key references users(id) on delete cascade,
  style jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
alter table board_styles enable row level security;
-- more Life Boards: your own extra boards, each with a name, a look and an audience (020)
create table if not exists life_boards (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  name text not null,
  visibility text not null default 'private' check (visibility in ('private','friends','public')),
  style jsonb not null default '{}',
  item_ids jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists life_boards_user_idx on life_boards(user_id, created_at);
alter table life_boards enable row level security;
-- people the owner invited to edit one of their boards with them
create table if not exists life_board_members (
  board_id text not null references life_boards(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  added_by text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (board_id, user_id)
);
create index if not exists life_board_members_user_idx on life_board_members(user_id);
alter table life_board_members enable row level security;
-- plan pieces on a board: flow charts, bookings, links, lists, budgets, goals, notes (030)
create table if not exists board_blocks (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  board_id text references life_boards(id) on delete set null,
  section text not null default '',
  kind text not null check (kind in ('flow','booking','link','list','budget','tracker','note','board')),
  data jsonb not null default '{}',
  position double precision not null default 0,
  shared boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists board_blocks_user_idx on board_blocks(user_id, board_id);
create index if not exists board_blocks_board_idx on board_blocks(board_id) where shared;
alter table board_blocks enable row level security;
-- your own photos in a section of the board: memories, a trip, progress (038)
create table if not exists board_photos (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  board_id text references life_boards(id) on delete set null,
  section text not null default '',
  caption text not null default '',
  taken_on date,
  w int not null default 0,
  h int not null default 0,
  bytes int not null default 0,
  shared boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists board_photos_user_idx on board_photos(user_id, board_id);
create index if not exists board_photos_board_idx on board_photos(board_id) where shared;
alter table board_photos enable row level security;
-- your own photos and videos on Journey entries (private to the user)
create table if not exists journey_photos (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  reflection_id text not null references reflections(id) on delete cascade,
  url text not null,
  kind text not null check (kind in ('image','video')),
  storage_path text not null,
  created_at timestamptz not null default now()
);
create index if not exists journey_photos_user_idx on journey_photos(user_id, created_at);
alter table journey_photos enable row level security;
-- friends, reminders, business dashboard, first cards (supabase/008)

-- plans with friends: one plan, the people invited, and who's in
create table if not exists group_plans (
  id text primary key,
  owner_id text not null references users(id) on delete cascade,
  activity_id text references activities(id) on delete set null,
  title text not null,
  plan_date date,
  time_text text not null default '',
  note text not null default '',
  invite_code text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists group_plans_owner_idx on group_plans(owner_id);
create table if not exists plan_members (
  plan_id text not null references group_plans(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  status text not null default 'invited' check (status in ('invited','in','maybe','out')),
  invited_by text references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (plan_id, user_id)
);
create index if not exists plan_members_user_idx on plan_members(user_id);

-- shared boards: a board a few friends fill together, with "I'm keen" votes
create table if not exists shared_boards (
  id text primary key,
  owner_id text not null references users(id) on delete cascade,
  title text not null,
  invite_code text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists shared_board_members (
  board_id text not null references shared_boards(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (board_id, user_id)
);
create index if not exists shared_board_members_user_idx on shared_board_members(user_id);
create table if not exists shared_board_items (
  id text primary key,
  board_id text not null references shared_boards(id) on delete cascade,
  activity_id text references activities(id) on delete set null,
  title text not null,
  note text not null default '',
  added_by text references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists shared_board_items_board_idx on shared_board_items(board_id);
create table if not exists shared_board_votes (
  item_id text not null references shared_board_items(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (item_id, user_id)
);

-- in-app notifications and reminder settings (email is opt-in)
create table if not exists notifications (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null default '',
  url text,
  dedupe_key text,
  emailed boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications(user_id, created_at desc);
create unique index if not exists notifications_dedupe_idx on notifications(user_id, dedupe_key);
create table if not exists reminder_settings (
  user_id text primary key references users(id) on delete cascade,
  weekly_picks boolean not null default true,
  plan_reminders boolean not null default true,
  friend_activity boolean not null default true,
  email boolean not null default false,
  updated_at timestamptz not null default now()
);

-- business dashboard: claim a listing, post deals
create table if not exists listing_claims (
  id text primary key,
  activity_id text not null references activities(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  business_name text not null,
  role_title text not null default '',
  contact_email text not null default '',
  phone text not null default '',
  note text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists listing_claims_status_idx on listing_claims(status, created_at desc);
create table if not exists business_deals (
  id text primary key,
  activity_id text not null references activities(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  title text not null,
  detail text not null default '',
  url text,
  ends_on date,
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now()
);
create index if not exists business_deals_activity_idx on business_deals(activity_id);

-- "My first ___" cards: created only when someone chooses to share one
create table if not exists first_cards (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  activity_id text references activities(id) on delete set null,
  label text not null,
  show_name boolean not null default false,
  tried_on date not null,
  created_at timestamptz not null default now()
);
create index if not exists first_cards_user_idx on first_cards(user_id);

alter table group_plans enable row level security;
alter table plan_members enable row level security;
alter table shared_boards enable row level security;
alter table shared_board_members enable row level security;
alter table shared_board_items enable row level security;
alter table shared_board_votes enable row level security;
alter table notifications enable row level security;
alter table reminder_settings enable row level security;
alter table listing_claims enable row level security;
alter table business_deals enable row level security;
alter table first_cards enable row level security;
-- creators (supabase/011)
alter table posts add column if not exists sponsored boolean not null default false;
alter table posts add column if not exists rights_confirmed_at timestamptz;
alter table post_reports add column if not exists kind text not null default 'other';
create table if not exists post_views (
  post_id text not null references posts(id) on delete cascade,
  viewer_id text not null references users(id) on delete cascade,
  day date not null,
  primary key (post_id, viewer_id, day)
);
create index if not exists post_views_post_idx on post_views(post_id, day);
alter table post_views enable row level security;
alter table city_events add column if not exists image_credit text;
alter table city_events add column if not exists image_checked_at timestamptz;
-- Instagram-style posting (supabase/013)
alter table posts add column if not exists format text not null default 'post';
alter table posts add column if not exists aspect text;
alter table posts add column if not exists slides jsonb not null default '[]'::jsonb;
-- revenue: referral clicks, featured placements, business Pro (supabase/014)
create table if not exists app_flags (
  key text primary key,
  enabled boolean not null default false,
  updated_by text references users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create table if not exists outbound_clicks (
  id text primary key,
  day date not null,
  program text,
  host text not null,
  src text,
  activity_id text,
  affiliated boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists outbound_clicks_day_idx on outbound_clicks(day);
create table if not exists affiliate_payouts (
  id text primary key,
  program text not null,
  month text not null,
  amount_cents int not null,
  note text not null default '',
  created_by text references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists placements (
  id text primary key,
  activity_id text references activities(id) on delete cascade,
  post_id text references posts(id) on delete set null,
  owner_user_id text references users(id) on delete set null,
  advertiser text not null default '',
  label text not null default 'Featured',
  surfaces jsonb not null default '["home","explore"]',
  interests jsonb not null default '[]',
  city text,
  starts_on date not null,
  ends_on date not null,
  status text not null default 'active' check (status in ('requested','active','paused','ended')),
  fee_cents int not null default 0,
  notes text not null default '',
  created_by text references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists placements_live_idx on placements(status, starts_on, ends_on);
create table if not exists placement_stats (
  placement_id text not null references placements(id) on delete cascade,
  day date not null,
  surface text not null,
  impressions int not null default 0,
  clicks int not null default 0,
  primary key (placement_id, day, surface)
);
create table if not exists business_subscriptions (
  user_id text primary key references users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','pro')),
  status text not null default 'active' check (status in ('active','trial','comp','cancelled')),
  started_at timestamptz not null default now(),
  ends_at timestamptz,
  note text not null default '',
  granted_by text references users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table app_flags enable row level security;
alter table outbound_clicks enable row level security;
alter table affiliate_payouts enable row level security;
alter table placements enable row level security;
alter table placement_stats enable row level security;
alter table business_subscriptions enable row level security;
create table if not exists activity_ratings (
  user_id text not null references users(id) on delete cascade,
  activity_id text not null references activities(id) on delete cascade,
  stars int not null check (stars between 1 and 5),
  text text not null default '',
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, activity_id)
);
create index if not exists activity_ratings_activity_idx on activity_ratings(activity_id);
create table if not exists rating_reports (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  activity_id text not null references activities(id) on delete cascade,
  author_id text not null references users(id) on delete cascade,
  reason text not null default '',
  status text not null default 'open',
  created_at timestamptz not null default now()
);
alter table activity_ratings enable row level security;
alter table rating_reports enable row level security;
-- going out: "I'm going" plans for a night, who can see them, blocks and account reports (017)
create table if not exists night_plans (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  activity_id text not null references activities(id) on delete cascade,
  night date not null,
  visibility text not null default 'friends' check (visibility in ('friends','public','private')),
  created_at timestamptz not null default now(),
  unique (user_id, activity_id, night)
);
create index if not exists night_plans_night_idx on night_plans(night, activity_id);
create index if not exists night_plans_user_idx on night_plans(user_id, night);
alter table city_event_rsvps add column if not exists visibility text not null default 'friends';
alter table users add column if not exists board_visibility text not null default 'private';
create table if not exists user_blocks (
  blocker_id text not null references users(id) on delete cascade,
  blocked_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
create index if not exists user_blocks_blocked_idx on user_blocks(blocked_id);
create table if not exists user_reports (
  id text primary key,
  reporter_id text not null references users(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  kind text not null default 'other',
  reason text not null default '',
  status text not null default 'open',
  created_at timestamptz not null default now()
);
alter table night_plans enable row level security;
alter table user_blocks enable row level security;
alter table user_reports enable row level security;
-- direct messages (supabase/016), blocking uses user_blocks above
create table if not exists conversations (
  id text primary key,
  user_a text not null references users(id) on delete cascade,
  user_b text not null references users(id) on delete cascade,
  status text not null default 'active' check (status in ('request','active')),
  started_by text references users(id) on delete set null,
  a_read_at timestamptz,
  b_read_at timestamptz,
  a_cleared_at timestamptz,
  b_cleared_at timestamptz,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (user_a < user_b),
  unique (user_a, user_b)
);
create index if not exists conversations_a_idx on conversations(user_a, last_message_at desc);
create index if not exists conversations_b_idx on conversations(user_b, last_message_at desc);
create table if not exists messages (
  id text primary key,
  conversation_id text not null references conversations(id) on delete cascade,
  sender_id text not null references users(id) on delete cascade,
  body text not null default '',
  share jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists messages_conversation_idx on messages(conversation_id, created_at);
create index if not exists messages_sender_idx on messages(sender_id, created_at);
create table if not exists message_reports (
  id text primary key,
  message_id text not null references messages(id) on delete cascade,
  reporter_id text not null references users(id) on delete cascade,
  reason text not null default '',
  status text not null default 'open' check (status in ('open','dismissed','removed')),
  created_at timestamptz not null default now(),
  unique (message_id, reporter_id)
);
create table if not exists message_settings (
  user_id text primary key references users(id) on delete cascade,
  allow_requests boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table conversations enable row level security;
alter table messages enable row level security;
alter table message_reports enable row level security;
alter table message_settings enable row level security;
alter table users add column if not exists links jsonb not null default '[]';
alter table users add column if not exists earning_ids jsonb not null default '{}';
alter table outbound_clicks add column if not exists creator_id text references users(id) on delete cascade;
alter table outbound_clicks add column if not exists post_id text;
alter table outbound_clicks add column if not exists link_index int;
create index if not exists outbound_clicks_creator_idx on outbound_clicks(creator_id, day);
create table if not exists page_visits (
  kind text not null check (kind in ('profile','post','guide')),
  target_id text not null,
  day date not null,
  guests int not null default 0,
  members int not null default 0,
  primary key (kind, target_id, day)
);
alter table page_visits enable row level security;
-- 018: growth. Invite codes and who invited whom, an optional school or community, public share
-- links (Life Board, plans), growth counts, and hosted "Lively Firsts" events with a cap on spots.
alter table users add column if not exists invite_code text;
create unique index if not exists users_invite_code_idx on users(invite_code);
alter table users add column if not exists invited_by text references users(id) on delete set null;
create index if not exists users_invited_by_idx on users(invited_by);
alter table users add column if not exists community text;
alter table users add column if not exists community_note text not null default '';
create table if not exists share_links (
  token text primary key,
  user_id text not null references users(id) on delete cascade,
  kind text not null check (kind in ('board','plan')),
  target_id text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists share_links_target_idx on share_links(user_id, kind, target_id);
create table if not exists growth_events (
  id text primary key,
  type text not null check (type in ('share','share_view','invite_open','campus_open','signup','partner_view')),
  user_id text references users(id) on delete set null,
  ref_user_id text references users(id) on delete set null,
  target text,
  created_at timestamptz not null default now()
);
create index if not exists growth_events_when_idx on growth_events(type, created_at desc);
create index if not exists growth_events_ref_idx on growth_events(ref_user_id);
alter table city_events add column if not exists hosted boolean not null default false;
alter table city_events add column if not exists capacity int;
alter table city_events add column if not exists partner text;
alter table city_events add column if not exists partner_until date;
alter table share_links enable row level security;
alter table growth_events enable row level security;
-- the social loop: stories, reactions, comments, tags (019)
create table if not exists stories (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  media_kind text not null check (media_kind in ('image','video')),
  media_url text not null,
  storage_path text,
  caption text not null default '',
  activity_id text references activities(id) on delete set null,
  audience text not null default 'followers' check (audience in ('followers','friends')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists stories_user_idx on stories(user_id, expires_at);
create index if not exists stories_expires_idx on stories(expires_at);
create table if not exists story_views (
  story_id text not null references stories(id) on delete cascade,
  viewer_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);
create table if not exists reactions (
  user_id text not null references users(id) on delete cascade,
  target_kind text not null check (target_kind in ('story','post','going','board')),
  target_id text not null,
  owner_id text not null references users(id) on delete cascade,
  reaction text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_kind, target_id)
);
create index if not exists reactions_target_idx on reactions(target_kind, target_id);
create table if not exists post_comments (
  id text primary key,
  post_id text not null references posts(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  text text not null,
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now()
);
create index if not exists post_comments_post_idx on post_comments(post_id, created_at);
create table if not exists post_tags (
  post_id text not null references posts(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists post_tags_user_idx on post_tags(user_id);
alter table stories enable row level security;
alter table story_views enable row level security;
alter table reactions enable row level security;
alter table post_comments enable row level security;
alter table post_tags enable row level security;

-- opt-in phone notifications (web push): devices, which kinds, and server-only values
create table if not exists push_subscriptions (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  session_token text not null references sessions(token) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on push_subscriptions(user_id);
create index if not exists push_subscriptions_session_idx on push_subscriptions(session_token);
create table if not exists push_settings (
  user_id text primary key references users(id) on delete cascade,
  messages boolean not null default true,
  plans boolean not null default true,
  weekend boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists app_state (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table push_subscriptions enable row level security;
alter table push_settings enable row level security;
alter table app_state enable row level security;
create table if not exists creator_guides (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  title text not null,
  intro text not null default '',
  kind text not null default 'list' check (kind in ('list','day')),
  city text not null default 'any',
  stops jsonb not null default '[]',
  sponsored boolean not null default false,
  status text not null default 'draft' check (status in ('draft','published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists creator_guides_user_idx on creator_guides(user_id, updated_at);
create table if not exists guide_saves (
  guide_id text not null references creator_guides(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (guide_id, user_id)
);
alter table page_visits drop constraint if exists page_visits_kind_check;
alter table page_visits add constraint page_visits_kind_check check (kind in ('profile','post','guide'));
alter table creator_guides enable row level security;
alter table guide_saves enable row level security;

-- security and legal safeguards (supabase/025)
create table if not exists rate_limits (
  key text primary key,
  count int not null default 0,
  resets_at timestamptz not null
);
alter table users add column if not exists suspended_at timestamptz;
alter table message_reports add column if not exists snapshot text;
create table if not exists contact_requests (
  id text primary key,
  user_id text references users(id) on delete set null,
  kind text not null,
  name text not null default '',
  email text not null,
  link text not null default '',
  message text not null,
  good_faith boolean not null default false,
  status text not null default 'open' check (status in ('open','done')),
  resolution text not null default '',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
alter table rate_limits enable row level security;
alter table contact_requests enable row level security;

-- proof for business claims, and official accounts (supabase/029)
alter table listing_claims
  add column if not exists site_code text,
  add column if not exists phone_code text,
  add column if not exists site_verified_at timestamptz,
  add column if not exists site_method text,
  add column if not exists email_verified_at timestamptz,
  add column if not exists email_code_hash text,
  add column if not exists email_code_expires_at timestamptz,
  add column if not exists email_code_tries int not null default 0,
  add column if not exists phone_verified_at timestamptz,
  add column if not exists review_note text not null default '';
update listing_claims set
    site_code = 'lively-verify-' || substr(md5(gen_random_uuid()::text), 1, 12),
    phone_code = lpad(floor(random() * 1000000)::int::text, 6, '0')
  where status = 'pending' and site_code is null;
alter table listing_claims drop constraint if exists listing_claims_status_check;
alter table listing_claims add constraint listing_claims_status_check check (status in ('pending','approved','rejected','revoked'));
create index if not exists listing_claims_activity_idx on listing_claims(activity_id) where status = 'approved';
create index if not exists listing_claims_user_idx on listing_claims(user_id);

-- profile banner, pinned posts, grid order and highlights (supabase/028)
alter table users add column if not exists profile_style jsonb not null default '{}'::jsonb;
create table if not exists highlights (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  title text not null,
  cover jsonb,
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists highlights_user_idx on highlights(user_id, created_at);
alter table highlights enable row level security;

-- moderated comments and real accounts (supabase/027)
alter table post_comments drop constraint if exists post_comments_status_check;
alter table post_comments add constraint post_comments_status_check check (status in ('published','hidden','held'));
alter table post_comments add column if not exists parent_id text references post_comments(id) on delete cascade;
alter table post_comments add column if not exists hold_reason text not null default '';
alter table post_comments add column if not exists pinned_at timestamptz;
create index if not exists post_comments_held_idx on post_comments(created_at) where status = 'held';
create index if not exists post_comments_parent_idx on post_comments(parent_id);
create table if not exists comment_likes (
  comment_id text not null references post_comments(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
create table if not exists comment_reports (
  id text primary key,
  comment_id text not null,
  post_id text not null,
  reporter_id text not null references users(id) on delete cascade,
  author_id text not null references users(id) on delete cascade,
  kind text not null default 'other',
  snapshot text not null,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  unique (comment_id, reporter_id)
);
create table if not exists moderation_strikes (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  place text not null,
  reason text not null,
  text text not null,
  created_at timestamptz not null default now()
);
create index if not exists moderation_strikes_user_idx on moderation_strikes(user_id, created_at);
create table if not exists comment_settings (
  user_id text primary key references users(id) on delete cascade,
  hidden_words jsonb not null default '[]',
  updated_at timestamptz not null default now()
);
alter table users add column if not exists comments_paused_until timestamptz;
alter table posts add column if not exists comments_from text not null default 'everyone';
alter table posts add column if not exists topic text;
alter table users add column if not exists review_status text not null default 'ok';
alter table users alter column review_status set default 'new';
create index if not exists users_review_idx on users(created_at) where review_status = 'new';
alter table comment_likes enable row level security;
alter table comment_reports enable row level security;
alter table moderation_strikes enable row level security;
alter table comment_settings enable row level security;
-- planning a night out: stops, spots to choose from, votes (supabase/031)
alter table group_plans add column if not exists settled_at timestamptz;   -- the group's choices are locked in
alter table group_plans add column if not exists area text not null default '';

-- kind 'when' is the vote on which night to go (its options are dates).
create table if not exists plan_stops (
  id text primary key,
  plan_id text not null references group_plans(id) on delete cascade,
  kind text not null check (kind in ('when','food','activity','drinks','dance','sweet','other')),
  time_text text not null default '',
  position int not null default 0,
  picked_option text,
  created_at timestamptz not null default now()
);
create index if not exists plan_stops_plan_idx on plan_stops(plan_id, position);
create table if not exists plan_options (
  id text primary key,
  stop_id text not null references plan_stops(id) on delete cascade,
  activity_id text references activities(id) on delete cascade,
  event_id text references city_events(id) on delete cascade,
  title text not null,
  added_by text references users(id) on delete set null,
  suggested boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists plan_options_stop_idx on plan_options(stop_id);
create unique index if not exists plan_options_activity_idx on plan_options(stop_id, activity_id) where activity_id is not null;
create unique index if not exists plan_options_event_idx on plan_options(stop_id, event_id) where event_id is not null;
create table if not exists plan_votes (
  option_id text not null references plan_options(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (option_id, user_id)
);
create index if not exists plan_votes_user_idx on plan_votes(user_id);

alter table plan_stops enable row level security;
alter table plan_options enable row level security;
alter table plan_votes enable row level security;

-- business page sections: schedule, events, products, featured (supabase/034)
create table if not exists page_sections (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  kind text not null check (kind in ('schedule','events','products','featured')),
  title text not null,
  position int not null default 0,
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists page_sections_user_idx on page_sections(user_id, position);
create table if not exists page_items (
  id text primary key,
  section_id text not null references page_sections(id) on delete cascade,
  title text not null,
  detail text not null default '',
  url text,
  price_text text not null default '',
  image_path text,
  image_url text,
  item_date date,
  start_time text,
  end_time text,
  venue text not null default '',
  activity_id text references activities(id) on delete set null,
  side text check (side in ('home','away')),
  result text not null default '',
  position int not null default 0,
  status text not null default 'published' check (status in ('published','cancelled','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists page_items_section_idx on page_items(section_id, item_date);
create index if not exists page_items_date_idx on page_items(item_date);
create table if not exists page_section_follows (
  section_id text not null references page_sections(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (section_id, user_id)
);
create index if not exists page_section_follows_user_idx on page_section_follows(user_id);
-- A plan with friends that was made from a game or event.
alter table group_plans add column if not exists page_item_id text references page_items(id) on delete set null;
create index if not exists group_plans_page_item_idx on group_plans(page_item_id) where page_item_id is not null;

alter table page_sections enable row level security;
alter table page_items enable row level security;
alter table page_section_follows enable row level security;

-- group chats (supabase/032)
create table if not exists group_chats (
  id text primary key,
  title text not null default '',
  created_by text references users(id) on delete set null,
  plan_id text unique references group_plans(id) on delete set null,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table if not exists group_chat_members (
  chat_id text not null references group_chats(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  status text not null default 'active' check (status in ('active','invited','declined','left','removed')),
  added_by text references users(id) on delete set null,
  muted boolean not null default false,
  read_at timestamptz,
  visible_from timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (chat_id, user_id)
);
create index if not exists group_chat_members_user_idx on group_chat_members(user_id, status);
create index if not exists group_chat_members_added_idx on group_chat_members(added_by, joined_at) where status = 'invited';
alter table messages alter column conversation_id drop not null;
alter table messages add column if not exists group_id text references group_chats(id) on delete cascade;
alter table messages add column if not exists event jsonb;
alter table messages drop constraint if exists messages_one_chat_check;
alter table messages add constraint messages_one_chat_check check (num_nonnulls(conversation_id, group_id) = 1);
create index if not exists messages_group_idx on messages(group_id, created_at) where group_id is not null;
-- photos, voice, polls, reactions and replies in chats (supabase/044)
alter table messages add column if not exists reply_to text references messages(id) on delete set null;
alter table messages add column if not exists extra jsonb;
alter table messages add column if not exists edited_at timestamptz;
alter table messages add column if not exists pinned_at timestamptz;
alter table messages add column if not exists changed_at timestamptz;
create index if not exists messages_reply_idx on messages(reply_to) where reply_to is not null;
create table if not exists chat_files (
  id text primary key,
  user_id text references users(id) on delete set null,
  message_id text references messages(id) on delete set null,
  kind text not null check (kind in ('photo','video','voice')),
  type text not null,
  path text not null,
  small_path text,
  w int not null default 0,
  h int not null default 0,
  seconds int not null default 0,
  peaks jsonb,
  bytes int not null default 0,
  sent boolean not null default false,
  gone boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists chat_files_message_idx on chat_files(message_id);
create index if not exists chat_files_user_idx on chat_files(user_id);
create index if not exists chat_files_loose_idx on chat_files(created_at) where message_id is null;
create table if not exists message_reactions (
  message_id text not null references messages(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create index if not exists message_reactions_user_idx on message_reactions(user_id);
create table if not exists poll_votes (
  message_id text not null references messages(id) on delete cascade,
  option_id text not null,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (message_id, option_id, user_id)
);
create index if not exists poll_votes_user_idx on poll_votes(user_id);
alter table chat_files enable row level security;
alter table message_reactions enable row level security;
alter table poll_votes enable row level security;
alter table group_chats enable row level security;
alter table group_chat_members enable row level security;
-- stories like Instagram's (035)
alter table stories add column if not exists stickers jsonb not null default '[]'::jsonb;
alter table stories add column if not exists look jsonb not null default '{}'::jsonb;
alter table stories add column if not exists keep boolean not null default false;
alter table stories drop constraint if exists stories_audience_check;
alter table stories add constraint stories_audience_check check (audience in ('followers','friends','close'));
create table if not exists story_people (
  user_id text not null references users(id) on delete cascade,
  other_id text not null references users(id) on delete cascade,
  kind text not null check (kind in ('close','hidden','muted')),
  created_at timestamptz not null default now(),
  primary key (user_id, other_id, kind)
);
create table if not exists story_settings (
  user_id text primary key references users(id) on delete cascade,
  replies text not null default 'everyone' check (replies in ('everyone','friends','off')),
  archive boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists story_mentions (
  story_id text not null references stories(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  primary key (story_id, user_id)
);
create index if not exists story_mentions_user_idx on story_mentions(user_id);
create table if not exists story_answers (
  story_id text not null references stories(id) on delete cascade,
  sticker_id text not null,
  user_id text not null references users(id) on delete cascade,
  choice int,
  body text,
  created_at timestamptz not null default now(),
  primary key (story_id, sticker_id, user_id)
);
alter table story_people enable row level security;
alter table story_settings enable row level security;
alter table story_mentions enable row level security;
alter table story_answers enable row level security;

-- poster invites: answers from friends without an account (supabase/036)
create table if not exists plan_guests (
  id text primary key,
  plan_id text not null references group_plans(id) on delete cascade,
  key_hash text not null,
  name text not null,
  status text not null check (status in ('in','maybe','out')),
  removed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (plan_id, key_hash)
);
alter table plan_guests enable row level security;
alter table share_links add column if not exists look text not null default 'photo';

-- your own recipes and fitness plans, and the food diary (supabase/039)
create table if not exists own_guides (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  kind text not null check (kind in ('recipe','program')),
  title text not null,
  data jsonb not null default '{}',
  shared boolean not null default false,
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists own_guides_user_idx on own_guides(user_id, kind);
create index if not exists own_guides_shared_idx on own_guides(kind, updated_at) where shared;
create table if not exists food_entries (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  day date not null,
  meal text not null check (meal in ('breakfast','lunch','dinner','snack')),
  name text not null,
  amount text not null default '',
  kcal int,
  protein double precision,
  carbs double precision,
  fat double precision,
  created_at timestamptz not null default now()
);
create index if not exists food_entries_day_idx on food_entries(user_id, day);
create table if not exists food_settings (
  user_id text primary key references users(id) on delete cascade,
  numbers boolean not null default true,
  macros boolean not null default false,
  goal int,
  updated_at timestamptz not null default now()
);
-- an age range someone chose to share (supabase/057)
alter table preferences add column if not exists age_range text;
-- daily protein, carbs and fat targets (supabase/054)
alter table food_settings add column if not exists protein_goal int;
alter table food_settings add column if not exists carbs_goal int;
alter table food_settings add column if not exists fat_goal int;
alter table own_guides enable row level security;
alter table food_entries enable row level security;
alter table food_settings enable row level security;
-- a plan at someone's home: the address, kept apart from the plan (supabase/037)
create table if not exists plan_homes (
  plan_id text primary key references group_plans(id) on delete cascade,
  address text not null,
  detail text not null default '',
  shown jsonb not null default '[]',
  updated_at timestamptz not null default now()
);
alter table plan_homes enable row level security;
-- businesses paying to promote (supabase/026)
alter table business_deals add column if not exists first_timer boolean not null default false;
create table if not exists offer_claims (
  id text primary key,
  deal_id text not null references business_deals(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  code text not null,
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  unique (deal_id, user_id)
);
create index if not exists offer_claims_deal_idx on offer_claims(deal_id, created_at);
create table if not exists lively_picks (
  id text primary key,
  activity_id text not null references activities(id) on delete cascade,
  city text,
  note text not null default '',
  starts_on date,
  ends_on date,
  created_by text references users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table city_events add column if not exists partner_paid boolean not null default false;
create table if not exists ad_orders (
  id text primary key,
  user_id text references users(id) on delete set null,
  product text not null check (product in ('sponsored','pro','event_boost')),
  activity_id text references activities(id) on delete set null,
  event_id text,
  interests jsonb not null default '[]',
  starts_on date,
  amount_cents int not null,
  billing text not null check (billing in ('month','once')),
  status text not null default 'pending_payment' check (status in ('pending_payment','requested','in_review','active','rejected','cancelled')),
  stripe_session_id text,
  stripe_customer_id text,
  stripe_subscription_id text,
  placement_id text,
  agreement_version text,
  note text not null default '',
  review_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ad_orders_status_idx on ad_orders(status, created_at desc);
create unique index if not exists ad_orders_session_idx on ad_orders(stripe_session_id);
alter table business_subscriptions add column if not exists stripe_customer_id text;
alter table business_subscriptions add column if not exists stripe_subscription_id text;
alter table offer_claims enable row level security;
alter table lively_picks enable row level security;
alter table ad_orders enable row level security;
-- skills on videos (supabase/040)
create table if not exists post_skills (
  post_id text not null references posts(id) on delete cascade,
  skill text not null,
  kind text not null default 'doing' check (kind in ('lesson','song','doing')),
  created_at timestamptz not null default now(),
  primary key (post_id, skill)
);
create index if not exists post_skills_skill_idx on post_skills(skill, created_at desc);
alter table post_skills enable row level security;
-- where a save is, in the member's own words (supabase/042)
alter table board_items add column if not exists place jsonb;
-- a night out: named stops, notes, and any address as a spot (supabase/041)
alter table plan_stops add column if not exists label text not null default '';
alter table plan_stops add column if not exists note text not null default '';
create table if not exists plan_spots (
  option_id text primary key references plan_options(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  address text not null,
  unit text not null default '',
  detail text not null default '',
  home boolean not null default true,
  lat double precision,
  lng double precision,
  shown jsonb not null default '[]',
  updated_at timestamptz not null default now()
);
create index if not exists plan_spots_user_idx on plan_spots(user_id);
alter table plan_spots enable row level security;
-- your usual spots: a private tally kept after a night's plan is deleted (supabase/045)
create table if not exists usual_spots (
  user_id text not null references users(id) on delete cascade,
  activity_id text not null references activities(id) on delete cascade,
  times int not null default 0,
  last_night date,
  hidden boolean not null default false,
  primary key (user_id, activity_id)
);
alter table usual_spots enable row level security;
-- swiping through things to do (supabase/043)
create table if not exists swipe_seen (
  user_id text not null references users(id) on delete cascade,
  card text not null,
  mix text not null default 'all',
  yes boolean not null,
  created_at timestamptz not null default now(),
  primary key (user_id, card)
);
create index if not exists swipe_seen_day_idx on swipe_seen(user_id, created_at desc);
create table if not exists swipe_stacks (
  id text primary key,
  owner_id text not null references users(id) on delete cascade,
  title text not null default '',
  code text not null,
  cards jsonb not null,
  plans jsonb not null default '{}',
  created_at timestamptz not null default now(),
  ends_at timestamptz not null
);
create index if not exists swipe_stacks_owner_idx on swipe_stacks(owner_id, created_at desc);
create table if not exists swipe_people (
  id text primary key,
  stack_id text not null references swipe_stacks(id) on delete cascade,
  user_id text references users(id) on delete cascade,
  guest_key text,
  guest_name text not null default '',
  done_at timestamptz,
  created_at timestamptz not null default now(),
  check ((user_id is null) <> (guest_key is null)),
  unique (stack_id, user_id),
  unique (stack_id, guest_key)
);
create index if not exists swipe_people_user_idx on swipe_people(user_id);
create table if not exists swipe_answers (
  person_id text not null references swipe_people(id) on delete cascade,
  stack_id text not null references swipe_stacks(id) on delete cascade,
  card text not null,
  yes boolean not null,
  created_at timestamptz not null default now(),
  primary key (person_id, card)
);
create index if not exists swipe_answers_stack_idx on swipe_answers(stack_id, card);
alter table swipe_seen enable row level security;
alter table swipe_stacks enable row level security;
alter table swipe_people enable row level security;
alter table swipe_answers enable row level security;
-- trips you can shape yourself (supabase/046)
create table if not exists trips (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  activity_id text references activities(id) on delete set null,
  title text not null,
  place text not null default '',
  start_date date,
  data jsonb not null,
  version int not null default 1,
  invite_code text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists trips_user_idx on trips(user_id);
create table if not exists trip_members (
  trip_id text not null references trips(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create index if not exists trip_members_user_idx on trip_members(user_id);
alter table trips enable row level security;
alter table trip_members enable row level security;
-- asking someone out (supabase/047)
create table if not exists date_asks (
  plan_id text primary key references group_plans(id) on delete cascade,
  to_name text not null default '',
  ideas jsonb not null,
  days jsonb not null default '[]',
  time_text text not null default '',
  status text not null default 'waiting' check (status in ('waiting','yes','later','no','off')),
  by_key text,
  by_user text references users(id) on delete set null,
  name text not null default '',
  idea int,
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create index if not exists date_asks_by_user_idx on date_asks(by_user) where by_user is not null;
alter table date_asks enable row level security;
-- "See more" on posts (supabase/049)
create table if not exists post_more (
  post_id text primary key references posts(id) on delete cascade,
  data jsonb not null,
  opens int not null default 0,
  taps jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table post_more enable row level security;
-- calendar connection (supabase/050)
create table if not exists calendar_feeds (
  user_id text primary key references users(id) on delete cascade,
  token text not null unique,
  include jsonb not null default '{}',
  readers jsonb not null default '{}',
  created_at timestamptz not null default now()
);
alter table calendar_feeds enable row level security;
-- journals on the Life Board (supabase/051)
create table if not exists journal_entries (
  id text primary key,
  journal_id text not null references board_blocks(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  every text not null check (every in ('day','week')),
  day date not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (journal_id, every, day)
);
create index if not exists journal_entries_user_idx on journal_entries(user_id, day);
alter table journal_entries enable row level security;
-- workout plans, cookbooks and collections on the Life Board (supabase/052)
create table if not exists workout_logs (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  plan_id text references board_blocks(id) on delete set null,
  day date not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists workout_logs_user_idx on workout_logs(user_id, day desc);
create index if not exists workout_logs_plan_idx on workout_logs(plan_id);
alter table workout_logs enable row level security;
alter table board_blocks drop constraint if exists board_blocks_kind_check;
alter table board_blocks add constraint board_blocks_kind_check check (kind in ('flow','booking','link','list','budget','tracker','note','board','recipe','program','records','journal','workout','cookbook','collection'));
-- 2027 boards with friends (supabase/053)
create table if not exists year_boards (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  year int not null default 2027,
  name text not null,
  token text not null unique,
  link_on boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists year_boards_user_idx on year_boards(user_id);
create table if not exists year_people (
  board_id text not null references year_boards(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  status text not null default 'invited' check (status in ('invited','in')),
  invited_by text references users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (board_id, user_id)
);
create index if not exists year_people_user_idx on year_people(user_id);
create table if not exists year_goals (
  id text primary key,
  board_id text not null references year_boards(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  together boolean not null default false,
  title text not null,
  target double precision check (target >= 0 and target <= 100000000),
  count double precision not null default 0 check (count >= 0),
  done_on date,
  activity_id text references activities(id) on delete set null,
  created_at timestamptz not null default now(),
  kind text not null default 'total' check (kind in ('total','week','reach')),
  unit text not null default '',
  start_at double precision,
  by_day date,
  only_me boolean not null default false
);
create table if not exists year_logs (
  id text primary key,
  goal_id text not null references year_goals(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  on_day date not null,
  amount double precision not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists year_logs_goal_idx on year_logs(goal_id, on_day);
create index if not exists year_logs_user_idx on year_logs(user_id);
create index if not exists year_goals_board_idx on year_goals(board_id, created_at);
create index if not exists year_goals_user_idx on year_goals(user_id);
create table if not exists year_cheers (
  goal_id text not null references year_goals(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  word text not null,
  created_at timestamptz not null default now(),
  primary key (goal_id, user_id)
);
create index if not exists year_cheers_user_idx on year_cheers(user_id);
alter table year_boards enable row level security;
alter table year_people enable row level security;
alter table year_goals enable row level security;
alter table year_logs enable row level security;
alter table year_cheers enable row level security;
-- the AI helper (supabase/056)
create table if not exists helper_settings (
  user_id text primary key references users(id) on delete cascade,
  food boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists helper_changes (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting','saving','saved','undone','dropped')),
  area text not null check (area in ('board','fitness','recipe','food')),
  target text,
  title text not null,
  lines jsonb not null default '[]',
  note text not null default '',
  href text not null default '',
  ops jsonb not null,
  undo jsonb,
  created_at timestamptz not null default now(),
  saved_at timestamptz
);
create index if not exists helper_changes_user_idx on helper_changes(user_id, created_at desc);
create table if not exists helper_spend (
  day date primary key,
  calls int not null default 0,
  micros bigint not null default 0
);
alter table helper_settings enable row level security;
alter table helper_changes enable row level security;
alter table helper_spend enable row level security;
`;
