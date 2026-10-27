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
        if (users.some((user) => user.email === values[0])) {
          const error = new Error('duplicate email');
          error.code = '23505';
          throw error;
        }
        const user = {
          id: `user-${users.length + 1}`,
          email: values[0],
          password_hash: values[1],
          created_at: new Date().toISOString(),
        };
        users.push(user);
        return { rows: [{ id: user.id, email: user.email, created_at: user.created_at }] };
      }
      if (sql.includes('SELECT id, email, password_hash, created_at FROM users')) {
        return { rows: users.filter((user) => user.email === values[0]) };
      }
      if (sql.includes('INSERT INTO user_sessions')) {
        sessions.push({ user_id: values[0], token_hash: values[1] });
        return { rows: [] };
      }
      if (sql.includes('SELECT u.id, u.email, u.created_at FROM user_sessions')) {
        const session = sessions.find((item) => item.token_hash === values[0]);
        const user = users.find((item) => item.id === session?.user_id);
        return { rows: user ? [{ id: user.id, email: user.email, created_at: user.created_at }] : [] };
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
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test('registration normalizes email and never returns the password hash', async () => {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: '  Player@Example.com ', password: 'a long secure password' }),
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.user.email, 'player@example.com');
  assert.equal('password_hash' in body.user, false);
  assert.match(users[0].password_hash, /^scrypt\$/);
});

test('registration rejects invalid email and weak passwords', async () => {
  const invalidEmail = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'not-an-email', password: 'a long secure password' }),
  });
  assert.equal(invalidEmail.status, 400);

  const weakPassword = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'new@example.com', password: 'short' }),
  });
  assert.equal(weakPassword.status, 400);
});

test('duplicate email is rejected case-insensitively by normalized registration', async () => {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'PLAYER@example.com', password: 'another secure password' }),
  });
  assert.equal(response.status, 409);
});

test('login issues an HttpOnly cookie and /me returns the current user', async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'PLAYER@example.com', password: 'a long secure password' }),
  });
  assert.equal(response.status, 200);
  const cookie = response.headers.get('set-cookie');
  assert.match(cookie, /gameshelf_session=/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.equal((await response.json()).user.email, 'player@example.com');

  const me = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: cookie.split(';')[0] } });
  assert.equal(me.status, 200);
  assert.equal((await me.json()).user.email, 'player@example.com');
});

test('incorrect login and unauthenticated /me are rejected', async () => {
  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'player@example.com', password: 'wrong secure password' }),
  });
  assert.equal(login.status, 401);

  const me = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(me.status, 401);
});

test('logout revokes the session and clears its cookie', async () => {
  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'player@example.com', password: 'a long secure password' }),
  });
  const cookie = login.headers.get('set-cookie').split(';')[0];

  const logout = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { cookie },
  });
  assert.equal(logout.status, 204);

  const me = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie } });
  assert.equal(me.status, 401);
});
