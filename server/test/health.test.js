'use strict';

const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { createApp } = require('../src/app');

let server;
let baseUrl;
let databaseAvailable = true;

before(async () => {
  const app = createApp({
    pool: {
      async query() {
        if (!databaseAvailable) {
          throw new Error('database unavailable');
        }
        return { rows: [{ '?column?': 1 }] };
      },
    },
  });

  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test('GET /api/health reports that the API is running', async () => {
  const response = await fetch(`${baseUrl}/api/health`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    status: 'ok',
    service: 'gameshelf-api',
  });
});

test('GET /api/health/db reports a successful database check', async () => {
  databaseAvailable = true;
  const response = await fetch(`${baseUrl}/api/health/db`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    status: 'ok',
    database: 'connected',
  });
});

test('GET /api/health/db returns 503 when the database check fails', async () => {
  databaseAvailable = false;
  const response = await fetch(`${baseUrl}/api/health/db`);

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    status: 'error',
    database: 'unavailable',
  });
});

test('unknown routes return a JSON 404 response', async () => {
  const response = await fetch(`${baseUrl}/api/not-a-route`);

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: 'Not found' });
});
