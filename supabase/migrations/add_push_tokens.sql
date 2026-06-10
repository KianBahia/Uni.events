-- Run this in the Supabase SQL Editor (or as a migration via Supabase CLI)
-- to add push notification support.

-- 1. Push tokens table — one row per device per user
CREATE TABLE IF NOT EXISTS push_tokens (
  id           uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id      uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  token        text NOT NULL,
  platform     text NOT NULL DEFAULT 'expo',  -- 'expo' | 'apns' | 'fcm'
  updated_at   timestamptz DEFAULT now(),
  UNIQUE(token)
);

-- Index for fast lookup by user
CREATE INDEX IF NOT EXISTS push_tokens_user_id_idx ON push_tokens(user_id);

-- Row-level security: users can only see/modify their own tokens
ALTER TABLE push_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own tokens"
  ON push_tokens FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Allow the edge function (service role) to read all tokens
CREATE POLICY "Service role reads all tokens"
  ON push_tokens FOR SELECT
  USING (true);


-- 2. Notification preferences columns on the users table
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS notif_new_events   boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notif_friends       boolean NOT NULL DEFAULT true;
