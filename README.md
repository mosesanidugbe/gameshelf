# GameShelf

A personal video game library built with React, Express and PostgreSQL.

## Project structure

- `client/` — React + Vite frontend.
- `server/src/app.js` — configures Express middleware and mounts routers.
- `server/src/server.js` — starts the HTTP server and handles shutdown.
- `server/src/routes/` — endpoint definitions, grouped by resource.
- `server/src/controllers/` — request handling and API responses.
- `server/src/middleware/` — shared request/error middleware.
- `server/src/db/` — PostgreSQL pool and migration runner.
- `server/src/auth.js` — password hashing, session-token and cookie helpers.
- `server/src/email.js` — transactional email delivery.
- `server/migrations/` — ordered SQL schema migrations.
- `server/test/` — backend unit and route tests.

## Backend setup

1. Install Node.js 22 and PostgreSQL.
2. Create a PostgreSQL database for GameShelf.
3. Copy `server/.env.example` to `server/.env` and set `DATABASE_URL`.
4. Set `CLIENT_ORIGIN` to the exact frontend origin.
5. Run migrations and tests from `server/`:

   ```sh
   npm ci
   npm run migrate
   npm test
   npm run dev
   ```

The API listens on port 3000 by default. Never commit `.env` files or production credentials.

## Authentication API

All authentication endpoints are prefixed with `/api/auth`.

- `POST /register` — JSON body: `{ "username": "...", "password": "...", "email": "optional" }`. Username and password are required; password must be 8–128 characters.
- `POST /login` — JSON body: `{ "username": "...", "password": "..." }`. Username matching is case-insensitive; successful login sets a seven-day, HttpOnly session cookie.
- `GET /me` — returns the signed-in user when a valid session cookie is present.
- `PATCH /username` — changes the signed-in user's username, subject to case-insensitive uniqueness and a seven-day cooldown.
- `POST /email-verification` — signed-in user requests a verification email for a recovery address.
- `POST /verify-email` — confirms the single-use, 24-hour email verification token.
- `POST /logout` — revokes the current server-side session and clears the cookie.

Usernames must be 3–20 characters and use letters, numbers, or underscores. Passwords are stored as salted scrypt hashes, never plaintext. Session tokens and email verification tokens are random; only token hashes are stored in PostgreSQL. Recovery email is optional, and it is only marked verified after the owner follows the confirmation link. Accounts without a verified recovery email currently have no self-service password recovery.

Configure `RESEND_API_KEY`, `EMAIL_FROM`, and `APP_BASE_URL` to enable verification email delivery through Resend. Configure the exact deployed frontend origin in `CLIENT_ORIGIN`; production requests with an Origin header are rejected when it is unset or mismatched. The frontend must send credentialed requests to use cookie sessions.

Apply database migrations to the target database before deploying the API. Migrations `003_usernames.sql` and `004_pending_email.sql` extend the account schema while preserving existing user IDs and library relationships. The frontend still uses preview game data; persistent personal libraries are a later step.

## Checks

GitHub Actions runs frontend lint/build checks and backend tests for pushes and pull requests targeting `main`.
