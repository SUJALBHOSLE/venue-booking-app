-- ============================================================================
-- Vidyalankar Dnyanpeeth Trust (VDT) - Venue Booking Portal
-- Supabase Schema Setup for Authentication Traces, Users & Bookings Sync
-- Run this once in your Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Authentication & Login Trace Audit Table
CREATE TABLE IF NOT EXISTS public.auth_logs (
  id BIGSERIAL PRIMARY KEY,
  event_type TEXT NOT NULL,            -- USER_REGISTER, USER_LOGIN, ADMIN_LOGIN, USER_LOGIN_FAILED, ADMIN_LOGIN_FAILED, USER_LOGOUT, SSO_LOGIN
  username TEXT,
  email TEXT NOT NULL,
  full_name TEXT,
  role TEXT DEFAULT 'faculty',
  auth_method TEXT DEFAULT 'media_hub_fallback',
  status TEXT DEFAULT 'success',       -- success | failed
  details TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Registered Portal Users Table (Salted Scrypt Password Hash, Never Plaintext)
CREATE TABLE IF NOT EXISTS public.portal_users (
  email TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  password_hash TEXT,
  full_name TEXT,
  first_name TEXT,
  last_name TEXT,
  role TEXT DEFAULT 'faculty',
  auth_method TEXT DEFAULT 'portal_auth',
  last_login_at TIMESTAMPTZ DEFAULT NOW(),
  login_count INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.portal_users ADD COLUMN IF NOT EXISTS password_hash TEXT;

-- 3. Enable RLS & Allow Portal Read/Write Policies for Auth Logs & Portal Users
ALTER TABLE public.auth_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow portal insert auth_logs" ON public.auth_logs;
CREATE POLICY "Allow portal insert auth_logs"
  ON public.auth_logs FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow portal select auth_logs" ON public.auth_logs;
CREATE POLICY "Allow portal select auth_logs"
  ON public.auth_logs FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow portal insert portal_users" ON public.portal_users;
CREATE POLICY "Allow portal insert portal_users"
  ON public.portal_users FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow portal update portal_users" ON public.portal_users;
CREATE POLICY "Allow portal update portal_users"
  ON public.portal_users FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow portal select portal_users" ON public.portal_users;
CREATE POLICY "Allow portal select portal_users"
  ON public.portal_users FOR SELECT
  TO anon, authenticated
  USING (true);

-- 3b. Access Control List (User Roles Registry) Table
CREATE TABLE IF NOT EXISTS public.user_roles (
  email TEXT PRIMARY KEY,
  role TEXT NOT NULL DEFAULT 'faculty',
  name TEXT,
  is_master_admin BOOLEAN DEFAULT false,
  department TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow portal select user_roles" ON public.user_roles;
CREATE POLICY "Allow portal select user_roles"
  ON public.user_roles FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow portal upsert user_roles" ON public.user_roles;
CREATE POLICY "Allow portal upsert user_roles"
  ON public.user_roles FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow portal update user_roles" ON public.user_roles;
CREATE POLICY "Allow portal update user_roles"
  ON public.user_roles FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow portal delete user_roles" ON public.user_roles;
CREATE POLICY "Allow portal delete user_roles"
  ON public.user_roles FOR DELETE
  TO anon, authenticated
  USING (true);

-- 4. Allow Bookings Insert/Update/Select for Portal Users (including Fallback Auth)
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow portal read bookings" ON public.bookings;
CREATE POLICY "Allow portal read bookings"
  ON public.bookings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow portal insert bookings" ON public.bookings;
CREATE POLICY "Allow portal insert bookings"
  ON public.bookings FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow portal update bookings" ON public.bookings;
CREATE POLICY "Allow portal update bookings"
  ON public.bookings FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- 5. Allow Venues Read/Write for Admin Venue Registry
ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow portal read venues" ON public.venues;
CREATE POLICY "Allow portal read venues"
  ON public.venues FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow portal insert venues" ON public.venues;
CREATE POLICY "Allow portal insert venues"
  ON public.venues FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow portal delete venues" ON public.venues;
CREATE POLICY "Allow portal delete venues"
  ON public.venues FOR DELETE
  TO anon, authenticated
  USING (true);
