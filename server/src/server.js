import "dotenv/config";
import app from "./app.js";
import { pool } from "./db/pool.js";

const port = Number.parseInt(process.env.PORT ?? "3000", 10);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid TCP port between 1 and 65535.");
}

const server = app.listen(port, () => {
  console.log(`GameShelf API listening on port ${port}.`);
});

async function shutdown(signal) {
  console.log(`${signal} received. Shutting down GameShelf API.`);

  server.close(async () => {
    await pool.end();
    process.exit(0);
  });

  setTimeout(() => {
    console.error("Graceful shutdown timed out.");
    process.exit(1);
  }, 10_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
