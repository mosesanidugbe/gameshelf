# GameShelf

A personal video game library built with React, Express and PostgreSQL.

## Project structure

- `client/` — React + Vite frontend.
- `server/` — Express API and PostgreSQL connection pool.
- `prototype/` — original static HTML prototype retained for reference.

## Frontend development

```bash
cd client
npm install
npm run dev
```

## Backend development

Use Node.js 20 or newer and have PostgreSQL available for database health checks.

1. Create a PostgreSQL database named `gameshelf` (or choose another database name).
2. Copy `server/.env.example` to `server/.env` and set `DATABASE_URL` to your local or hosted PostgreSQL connection string.
3. Install and start the API:

```bash
cd server
npm install
npm run dev
```

The API listens on port `3000` by default. Configure `PORT` to change it. Set `CLIENT_ORIGIN` to the comma-separated frontend origins allowed by CORS. For a local Vite server, the default is `http://localhost:5173`.

### API health check

Request `GET http://localhost:3000/api/health`.

- `200 OK` means the API is running and PostgreSQL answered the connection check.
- `503 Service Unavailable` means the API is running, but the database is unconfigured or unavailable.

The health response does not include connection strings or database error details.

### Tests

```bash
cd server
npm test
```

The current tests exercise the health endpoint's missing-database response, unknown routes, and malformed JSON handling. They do not require a running PostgreSQL instance.

## Environment variables

See `server/.env.example` for the backend configuration template. Never commit `server/.env` or real credentials. `DATABASE_SSL=true` enables TLS certificate verification for PostgreSQL connections; use the setting required by your database provider.

## Current scope

This backend foundation includes Express middleware, a PostgreSQL connection pool, a health endpoint, and basic tests. User authentication, session storage, database schema/migrations, and game-library API routes are not implemented yet.
