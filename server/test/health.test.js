import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import app from "../src/app.js";
import { pool } from "../src/db/pool.js";

let server;
let baseUrl;

before(async () => {
  // This test suite verifies the API's behavior without requiring a local database.
  delete process.env.DATABASE_URL;

  server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });

  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
  await pool.end();
});

test("health endpoint reports the API and missing database configuration", async () => {
  const response = await fetch(`${baseUrl}/api/health`);

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    status: "error",
    services: { api: "ok", database: "unconfigured" },
  });
});

test("unknown routes return a JSON 404", async () => {
  const response = await fetch(`${baseUrl}/api/not-a-route`);

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "Route not found" });
});

test("malformed JSON receives a JSON 400 response", async () => {
  const response = await fetch(`${baseUrl}/api/example`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:5173",
    },
    body: "{",
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "Invalid JSON request body" });
});
