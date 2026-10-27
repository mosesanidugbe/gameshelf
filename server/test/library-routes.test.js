import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';

const userId = '11111111-1111-4111-8111-111111111111';
const gameId = '22222222-2222-4222-8222-222222222222';
const entryId = '33333333-3333-4333-8333-333333333333';
const sessionToken = 'library-test-session';
const tokenHash = createHash('sha256').update(sessionToken).digest('hex');

let server;
let baseUrl;
let entries;
let game;

before(async () => {
  entries = [];
  game = null;
  const pool = {
    async query(sql, values = []) {
      if (sql.includes('SELECT u.id, u.username FROM user_sessions')) {
        return values[0] === tokenHash ? { rows: [{ id: userId, username: 'PlayerOne' }] } : { rows: [] };
      }
      if (sql.includes('SELECT le.id AS entry_id')) {
        return { rows: entries.filter((entry) => entry.user_id === values[0]).map((entry) => ({
          entry_id: entry.id, status: entry.status, added_at: entry.added_at,
          started_at: entry.started_at, completed_at: entry.completed_at,
          personal_rating: null, notes: null, game_id: game.id, provider: game.provider,
          provider_game_id: game.provider_game_id, title: game.title, cover_url: game.cover_url,
          release_date: game.release_date, metadata: game.metadata,
        })) };
      }
      if (sql.includes('INSERT INTO games')) {
        game = { id: gameId, provider: values[0], provider_game_id: values[1], title: values[2], cover_url: values[3], release_date: values[4], metadata: JSON.parse(values[5]) };
        return { rows: [{ id: gameId }] };
      }
      if (sql.includes('INSERT INTO library_entries')) {
        if (entries.some((entry) => entry.user_id === values[0] && entry.game_id === values[1])) return { rows: [] };
        const entry = { id: entryId, user_id: values[0], game_id: values[1], status: 'backlog', added_at: new Date().toISOString(), started_at: null, completed_at: null };
        entries.push(entry);
        return { rows: [{ id: entry.id, status: entry.status, added_at: entry.added_at }] };
      }
      if (sql.includes('UPDATE library_entries SET status')) {
        const entry = entries.find((item) => item.id === values[1] && item.user_id === values[2]);
        if (!entry) return { rows: [] };
        entry.status = values[0];
        if (entry.status === 'playing' && !entry.started_at) entry.started_at = new Date().toISOString();
        if (entry.status === 'completed') entry.completed_at = new Date().toISOString();
        else entry.completed_at = null;
        return { rows: [{ entry_id: entry.id, status: entry.status, added_at: entry.added_at, started_at: entry.started_at, completed_at: entry.completed_at }] };
      }
      if (sql.includes('DELETE FROM library_entries')) {
        const index = entries.findIndex((item) => item.id === values[0] && item.user_id === values[1]);
        if (index < 0) return { rows: [] };
        const [removed] = entries.splice(index, 1);
        return { rows: [{ id: removed.id }] };
      }
      throw new Error(`Unexpected query: ${sql}`);
    },
  };
  server = createApp({ pool }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

const cookie = `gameshelf_session=${sessionToken}`;

test('library endpoints reject requests without an authenticated session', async () => {
  const response = await fetch(`${baseUrl}/api/library`);
  assert.equal(response.status, 401);
});

test('an authenticated user can list, add, update, and remove their library games', async () => {
  const headers = { cookie, 'content-type': 'application/json' };
  const list = await fetch(`${baseUrl}/api/library`, { headers });
  assert.equal(list.status, 200);
  assert.deepEqual((await list.json()).games, []);

  const payload = {
    provider: 'rawg',
    provider_game_id: '3498',
    title: 'Grand Theft Auto V',
    cover_url: 'https://example.com/cover.jpg',
    release_date: '2013-09-17',
    metadata: { rating: 4.5 },
  };
  const add = await fetch(`${baseUrl}/api/library`, { method: 'POST', headers, body: JSON.stringify(payload) });
  assert.equal(add.status, 201);
  assert.equal((await add.json()).game.title, payload.title);

  const duplicate = await fetch(`${baseUrl}/api/library`, { method: 'POST', headers, body: JSON.stringify(payload) });
  assert.equal(duplicate.status, 409);

  const update = await fetch(`${baseUrl}/api/library/${entryId}`, { method: 'PATCH', headers, body: JSON.stringify({ status: 'playing' }) });
  assert.equal(update.status, 200);
  assert.equal((await update.json()).entry.status, 'playing');

  const remove = await fetch(`${baseUrl}/api/library/${entryId}`, { method: 'DELETE', headers });
  assert.equal(remove.status, 204);
  assert.equal(entries.length, 0);
});

test('an authenticated user cannot update another user’s library entry', async () => {
  entries.push({ id: entryId, user_id: '44444444-4444-4444-8444-444444444444', game_id: gameId, status: 'backlog', added_at: new Date().toISOString() });
  const response = await fetch(`${baseUrl}/api/library/${entryId}`, {
    method: 'PATCH',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ status: 'completed' }),
  });
  assert.equal(response.status, 404);
  assert.equal(entries[0].status, 'backlog');
});


test('game details endpoint rejects invalid RAWG game IDs', async () => {
  const response = await fetch(`${baseUrl}/api/library/details/not-a-game-id`);
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, 'Choose a valid game from the catalogue.');
});
