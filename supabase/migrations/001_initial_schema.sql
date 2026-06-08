-- ============================================================
-- 001_initial_schema.sql
-- Run in Supabase SQL editor (Dashboard → SQL Editor → New Query)
-- ============================================================

-- Universities (one row per supported university)
create table universities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email_domain text not null unique,  -- e.g. 'epfl.ch', 'ed.ac.uk'
  logo_url text,
  created_at timestamptz not null default now()
);

-- Seed initial universities
insert into universities (name, email_domain) values
  ('EPFL', 'epfl.ch'),
  ('ETH Zurich', 'ethz.ch'),
  ('University of Edinburgh', 'ed.ac.uk'),
  ('University of Cambridge', 'cam.ac.uk'),
  ('Imperial College London', 'imperial.ac.uk');

-- Users (extends Supabase auth.users)
create table users (
  id uuid primary key references auth.users(id) on delete cascade,
  university_id uuid not null references universities(id),
  email text not null unique,
  display_name text not null default '',
  photo_url text,
  role text not null default 'student'
    check (role in ('student', 'association_admin', 'app_admin')),
  created_at timestamptz not null default now()
);

-- Associations (student clubs/societies)
create table associations (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references universities(id),
  name text not null,
  description text not null default '',
  about text not null default '',
  category text not null default '',
  logo_url text,
  banner_url text,
  -- Social links: all nullable, only populate what the association has
  instagram_url  text,
  facebook_url   text,
  whatsapp_url   text,
  telegram_url   text,
  linkedin_url   text,
  discord_url    text,
  tiktok_url     text,
  youtube_url    text,
  website_url    text,
  email_contact  text,
  created_at timestamptz not null default now()
);

-- Events (posted by associations)
create table events (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references universities(id),
  association_id uuid not null references associations(id) on delete cascade,
  title text not null,
  description text not null default '',
  image_url text,
  category text not null default '',
  tags text[] not null default '{}',
  start_date timestamptz not null,
  end_date timestamptz,
  -- Location stored as flat columns so they are individually queryable
  location_name text,
  location_lat double precision,
  location_lng double precision,
  -- Price stored as flat columns (replaces the Kotlin Price class)
  price_type text not null default 'free'
    check (price_type in ('free', 'paid', 'donation')),
  price_amount double precision,       -- null when price_type = 'free'
  price_currency text default 'CHF',   -- null when price_type = 'free'
  created_at timestamptz not null default now()
);

-- Junction: users enrolled in events
create table event_attendees (
  event_id uuid not null references events(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- Junction: users subscribed to associations
create table user_association_subscriptions (
  user_id uuid not null references users(id) on delete cascade,
  association_id uuid not null references associations(id) on delete cascade,
  subscribed_at timestamptz not null default now(),
  primary key (user_id, association_id)
);

-- Junction: which users can admin which associations
create table association_admins (
  user_id uuid not null references users(id) on delete cascade,
  association_id uuid not null references associations(id) on delete cascade,
  granted_at timestamptz not null default now(),
  primary key (user_id, association_id)
);

-- Junction: user follows (for the ManageFriends feature)
create table user_follows (
  follower_id uuid not null references users(id) on delete cascade,
  following_id uuid not null references users(id) on delete cascade,
  followed_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
