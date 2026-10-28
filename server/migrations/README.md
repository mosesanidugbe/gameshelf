# Database migrations

Migrations are plain SQL files named with a numeric prefix, for example `001_initial_schema.sql`. The API tracks applied filenames in `schema_migrations` and runs each pending migration in filename order inside its own transaction.

## Run migrations

1. Configure `DATABASE_URL` in `server/.env` (see `.env.example`).
2. From the `server` directory, run:

   ```sh
   npm run migrate
   ```

Migrations are intended to be append-only. Once a migration has been applied in a shared environment, add a new numbered migration to change the schema rather than editing the old one.

The initial schema uses PostgreSQL's `gen_random_uuid()` function and creates:

- `users`: accounts, with case-insensitive unique email addresses and password hashes.
- `games`: shared catalogue records keyed by provider and provider game ID, with cached metadata.
- `library_entries`: each user's relationship to a game, including status, dates, rating, and notes.

The migration runner's tests use a fake database client, so the test suite does not require a running PostgreSQL instance. Applying the actual SQL schema does require PostgreSQL.

## Runtime database role

Migration `006_runtime_database_role.sql` creates a non-login role named `gameshelf_app` and grants it CRUD privileges on the application tables. It cannot log in, create databases or roles, or bypass RLS. The migration deliberately does not change the managed `postgres` role.

This is a privilege group, not a drop-in replacement for Render's `DATABASE_URL`. Do not change Render's connection string as part of applying this migration alone. A separate login role must be provisioned securely and granted membership in `gameshelf_app` before switching the application connection.

**RLS limitation:** GameShelf currently authenticates users through its own server-side sessions, not Supabase Auth. Migration `005` enables RLS but does not add user-scoped policies. The existing API queries rely on Node.js ownership checks. Consequently, a compatible runtime login may still need `BYPASSRLS` until database access is redesigned around user-scoped policies or another secure database-side authorization strategy. Such a login role can still be restricted from superuser, database-creation, and role-creation privileges, but this does not make RLS isolate GameShelf users from each other.

Before any production credential switch, provision and test the login role in a safe environment, confirm its effective privileges, and exercise registration, login, email verification, and library CRUD. Keep the administrative connection string for migrations separate from the runtime connection string. Never put passwords in migrations or source control.
