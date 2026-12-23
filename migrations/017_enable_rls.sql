-- 017_enable_rls.sql
-- Close Supabase critical advisors: rls_disabled_in_public +
-- sensitive_columns_exposed (issues as of 2026-12-20, warned 2026-12-22).
--
-- Why this should not break syncink.site / the bot:
-- both connect with direct Postgres via DATABASE_URL (bot: database.py
-- asyncpg pool; dashboard: dashboard/src/lib/db.ts pg Pool), not the
-- Supabase anon/authenticated API keys. No Supabase JS/anon client exists
-- in the codebase. Direct postgres/service-role access bypasses RLS, so
-- enabling RLS with NO permissive policies denies anon/authenticated API
-- access while server-side direct access is unchanged.
--
-- Caveat: this assumes DATABASE_URL connects as the table owner / a
-- bypass-RLS role (the normal Supabase setup). If it ever connected as
-- anon/authenticated, this would lock the app out too.
--
-- Idempotent: safe to re-run. Role-guarded so it also runs cleanly on a
-- plain/local Postgres where the Supabase anon/authenticated roles do
-- not exist (an unguarded REVOKE would fail the whole migration and
-- block bot startup).
--
-- Note: tables created AFTER this migration (future migrations, or
-- dashboard runtime CREATE TABLE IF NOT EXISTS for a brand-new table)
-- will not have RLS enabled automatically; the default-privileges
-- revoke below still keeps the API roles from getting grants on them,
-- but enable RLS in the same migration that creates any new table.

DO $$
DECLARE
  t record;
  api_roles text;
BEGIN
  SELECT string_agg(quote_ident(rolname), ', ')
    INTO api_roles
    FROM pg_roles
   WHERE rolname IN ('anon', 'authenticated');

  FOR t IN
    SELECT tablename
      FROM pg_tables
     WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
    -- Belt and braces: remove direct API-role grants on the table too.
    IF api_roles IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %s', t.tablename, api_roles);
    END IF;
  END LOOP;

  -- Stop future tables being granted to the API roles by default
  -- (applies to objects created by the role running this migration,
  -- which is the same DATABASE_URL role the bot/dashboard use).
  IF api_roles IS NOT NULL THEN
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %s',
      api_roles
    );
  END IF;
END $$;

-- Verify: every public table should show rowsecurity = true.
SELECT tablename, rowsecurity
  FROM pg_tables
 WHERE schemaname = 'public'
 ORDER BY tablename;
