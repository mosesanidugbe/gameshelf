-- Restrict direct Supabase Data API access to GameShelf's application tables.
-- GameShelf authenticates users in its Node.js API using server-side sessions;
-- it does not use Supabase Auth, so auth.uid()-based client policies would not
-- match the application's identity model. The browser should use the API only.
--
-- The backend connects with DATABASE_URL and must keep that credential server-side.
-- RLS is defense in depth; application authorization checks are still required.

REVOKE ALL PRIVILEGES ON TABLE
  public.users,
  public.games,
  public.library_entries,
  public.user_sessions,
  public.account_tokens,
  public.schema_migrations
FROM anon, authenticated;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schema_migrations ENABLE ROW LEVEL SECURITY;
