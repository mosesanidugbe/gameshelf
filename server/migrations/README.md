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
