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
- `server/migrations/` — ordered SQL schema migrations.
- `server/test/` — backend unit and route tests.

## Backend setup

1. Install Node.js 22 and PostgreSQL.
2. Create a PostgreSQL database for GameShelf.
3. Copy `server/.env.example` to `server/.env` and set `DATABASE_URL`.
4. Set `CLIENT_ORIGIN` to the exact frontend origin (for local development, `http://localhost:5173`).
5. Run the migrations and tests:

   ```sh
   cd server
   npm ci
   npm run migrate
   npm test
   npm run dev
   ```

The API listens on port 3000 by default. Never commit `.env` files or production credentials.

## Authentication API

All authentication endpoints are prefixed with `/api/auth`.

- `POST /register` — JSON body: `{ "email": "...", "password": "..." }`. Creates an account; password must be 12–128 characters.
- `POST /login` — validates credentials and sets a seven-day, HttpOnly session cookie.
- `GET /me` — returns the signed-in user when a valid session cookie is present.
- `POST /logout` — revokes the current server-side session and clears the cookie.

Health endpoints are `GET /api/health` and `GET /api/health/db`.

Emails are trimmed and normalized to lowercase. Passwords are stored as salted scrypt hashes, never plaintext. Session tokens are random, and only their SHA-256 hashes are stored in PostgreSQL. Cookies use `SameSite=Lax`; they are marked `Secure` when `NODE_ENV=production`. Configure `CLIENT_ORIGIN` to the exact deployed frontend origin in production; production requests with an Origin header are rejected when it is unset or mismatched. The frontend must send credentialed requests to use cookie sessions.

Apply database migrations to the target database before deploying the API. Migration `002_user_sessions.sql` adds the persistent session store. The frontend is still a prototype using hardcoded game data; authentication endpoints are not yet wired into its account screen.

## Checks

GitHub Actions runs frontend lint/build checks and backend tests for pushes and pull requests targeting `main`.
