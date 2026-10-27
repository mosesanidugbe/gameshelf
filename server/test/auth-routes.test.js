import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';

let server;
let baseUrl;
let users;
let sessions;

before(async () => {
  users = [];
  sessions = [];
  const pool = {
    async query(sql, values = []) {
      if (sql.includes('INSERT INTO users')) {
        if (users.some((user) => user.username_normalized === values[1])) {
          const error = new Error('duplicate username');
          error.code = '23505';
          error.constraint = 'users_username_normalized_unique';
          throw error;
        }
        if (values[2] && users.some((user) => user.email === values[2])) {
          const error = new Error('duplicate email');
          error.code = '23505';
          error.constraint = 'users_email_lower_unique';
          throw error;
        }
        const user = {
          id: `user-${users.length + 1}`,
          username: values[0],
          username_normalized: values[1],
          email: values[2],
          email_verified: false,
          email_verified_at: null,
          username_changed_at: null,
          password_hash: values[3],
          created_at: new Date().toISOString(),
        };
        users.push(user);
        return { rows: [user] };
      }
      if (sql.includes('SELECT id, username, email, email_verified, email_verified_at, username_changed_at, password_hash, created_at FROM users')) {
        return { rows: users.filter((user) => user.username_normalized === values[0]) };
      }
      if (sql.includes('INSERT INTO user_sessions')) {
        sessions.push({ user_id: values[0], token_hash: values[1] });
        return { rows: [] };
      }
      if (sql.includes('SELECT u.id, u.username, u.email, u.email_verified, u.email_verified_at, u.username_changed_at, u.created_at FROM user_sessions')) {
        const session = sessions.find((item) => item.token_hash === values[0]);
        const user = users.find((item) => item.id === session?.user_id);
        return { rows: user ? [user] : [] };
      }
      if (sql.includes('SELECT u.id, u.username FROM user_sessions')) {
        const session = sessions.find((item) => item.token_hash === values[0]);
        const user = users.find((item) => item.id === session?.user_id);
        return { rows: user ? [{ id: user.id, username: user.username }] : [] };
      }
      if (sql.includes('SELECT username, username_changed_at FROM users')) {
        const user = users.find((item) => item.id === values[0]);
        return { rows: user ? [{ username: user.username, username_changed_at: user.username_changed_at }] : [] };
      }
      if (sql.includes('UPDATE users SET username =')) {
        const user = users.find((item) => item.id === values[2]);
        if (!user || (user.username_changed_at && Date.now() - new Date(user.username_changed_at).getTime() < 7 * 86400000)) return { rows: [] };
        if (users.some((item) => item.id !== user.id && item.username_normalized === values[1])) {
          const error = new Error('duplicate username');
          error.code = '23505';
          throw error;
        }
        user.username = values[0];
        user.username_normalized = values[1];
        user.username_changed_at = new Date().toISOString();
        return { rows: [user] };
      }
      if (sql.includes('SELECT username_changed_at FROM users')) {
        const user = users.find((item) => item.id === values[0]);
        return { rows: user ? [{ username_changed_at: user.username_changed_at }] : [] };
      }
      if (sql.includes('DELETE FROM user_sessions')) {
        sessions = sessions.filter((item) => item.token_hash !== values[0]);
        return { rows: [] };
      }
      if (sql.includes('SELECT 1')) return { rows: [{ '?column?': 1 }] };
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

async function post(path, body, headers = {}) {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

test('registration accepts username and password without an email', async () => {
  const response = await post('/api/auth/register', { username: 'PlayerOne', password: 'password8' });
  const body = await response.json();
  assert.equal(response.status, 201);
  assert.equal(body.user.username, 'PlayerOne');
  assert.equal(body.user.email, null);
  assert.equal('password_hash' in body.user, false);
  assert.match(users[0].password_hash, /^scrypt\$/);
});

test('registration rejects case-insensitive duplicate usernames', async () => {
  const response = await post('/api/auth/register', { username: 'pLaYeRoNe', password: 'another8' });
  assert.equal(response.status, 409);
  assert.match((await response.json()).error, /username is already taken/i);
});

test('registration enforces username format and eight-character password minimum', async () => {
  const invalidUsername = await post('/api/auth/register', { username: 'bad name', password: 'password8' });
  assert.equal(invalidUsername.status, 400);
  const weakPassword = await post('/api/auth/register', { username: 'AnotherPlayer', password: 'short' });
  assert.equal(weakPassword.status, 400);
});

test('login is case-insensitive and issues an HttpOnly session cookie', async () => {
  const response = await post('/api/auth/login', { username: 'PLAYERONE', password: 'password8' });
  assert.equal(response.status, 200);
  const cookie = response.headers.get('set-cookie');
  assert.match(cookie, /gameshelf_session=/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.equal((await response.json()).user.username, 'PlayerOne');
  const me = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: cookie.split(';')[0] } });
  assert.equal(me.status, 200);
  assert.equal((await me.json()).user.username, 'PlayerOne');
});

test('incorrect login and unauthenticated /me are rejected', async () => {
  const login = await post('/api/auth/login', { username: 'playerone', password: 'incorrect8' });
  assert.equal(login.status, 401);
  const me = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(me.status, 401);
});

test('username update changes display casing and rejects same normalized username', async () => {
  const login = await post('/api/auth/login', { username: 'playerone', password: 'password8' });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const same = await fetch(`${baseUrl}/api/auth/username`, {
    method: 'PATCH', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'PLAYERONE' }),
  });
  assert.equal(same.status, 400);
  const updated = await fetch(`${baseUrl}/api/auth/username`, {
    method: 'PATCH', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'PixelQuest' }),
  });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).user.username, 'PixelQuest');
});

test('logout revokes the session and clears its cookie', async () => {
  const login = await post('/api/auth/login', { username: 'pixelquest', password: 'password8' });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const logout = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST', headers: { cookie } });
  assert.equal(logout.status, 204);
  const me = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie } });
  assert.equal(me.status, 401);
});
