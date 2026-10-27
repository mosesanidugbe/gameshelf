import pg from "pg";

const { Pool } = pg;

const databaseUrl = process.env.DATABASE_URL;
const useSsl = process.env.DATABASE_SSL === "true";

export const pool = new Pool({
  ...(databaseUrl ? { connectionString: databaseUrl } : {}),
  ...(useSsl ? { ssl: { rejectUnauthorized: true } } : {}),
  connectionTimeoutMillis: 3_000,
  idleTimeoutMillis: 30_000,
  max: 10,
});

pool.on("error", (error) => {
  // Idle client errors must not crash the process or expose connection details.
  console.error("Unexpected error from an idle PostgreSQL client.", error.message);
});
