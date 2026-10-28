-- Least-privilege privilege group for the GameShelf API runtime.
--
-- GameShelf uses its own cookie-backed sessions rather than Supabase Auth.
-- The current API performs user ownership checks in Node.js, while migration
-- 005 enables RLS without user-scoped policies. This role is a NOLOGIN group;
-- it cannot independently authenticate and it does not grant BYPASSRLS.
--
-- A separate login role must be provisioned securely and deliberately granted
-- membership in this group before the Render DATABASE_URL is changed.
CREATE ROLE gameshelf_app
  NOLOGIN
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE
  NOREPLICATION
  NOBYPASSRLS;

GRANT USAGE ON SCHEMA public TO gameshelf_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.users,
  public.games,
  public.library_entries,
  public.user_sessions,
  public.account_tokens
TO gameshelf_app;
