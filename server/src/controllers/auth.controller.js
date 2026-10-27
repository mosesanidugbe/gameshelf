import {
  createSessionToken,
  hashPassword,
  hashSessionToken,
  readCookie,
  verifyPassword,
} from '../auth.js';

const SESSION_COOKIE = 'gameshelf_session';
const SESSION_DAYS = 7;
const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
const USERNAME_COOLDOWN_DAYS = 7;

function expiredSessionCookie() {
  return [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax',
    process.env.NODE_ENV === 'production' ? 'Secure' : '', 'Max-Age=0'].filter(Boolean).join('; ');
}

function setSessionCookie(res, token) {
  res.setHeader('Set-Cookie', [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax',
    process.env.NODE_ENV === 'production' ? 'Secure' : '',
    `Max-Age=${SESSION_DAYS * 24 * 60 * 60}`,
  ].filter(Boolean).join('; '));
}

function normalizeUsername(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function validUsername(value) {
  return USERNAME_PATTERN.test(value);
}

function validEmail(value) {
  return value.length <= 254 && EMAIL_PATTERN.test(value);
}

function validPassword(value) {
  return typeof value === 'string' && value.length >= PASSWORD_MIN && value.length <= PASSWORD_MAX;
}

function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email ?? null,
    email_verified: Boolean(user.email_verified),
    email_verified_at: user.email_verified_at ?? null,
    username_changed_at: user.username_changed_at ?? null,
    created_at: user.created_at,
  };
}

export async function register(req, res, next) {
  const username = normalizeUsername(req.body?.username);
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;

  if (!validUsername(username)) {
    res.status(400).json({ error: 'Username must be 3–20 characters and contain only letters, numbers, or underscores.' });
    return;
  }
  if (req.body?.email != null && email && !validEmail(email)) {
    res.status(400).json({ error: 'Enter a valid email address or leave the field blank.' });
    return;
  }
  if (!validPassword(password)) {
    res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    return;
  }

  try {
    const passwordHash = await hashPassword(password);
    const result = await res.locals.pool.query(
      'INSERT INTO users (username, username_normalized, email, email_verified, password_hash) VALUES ($1, $2, $3, FALSE, $4) RETURNING id, username, email, email_verified, email_verified_at, username_changed_at, created_at',
      [username, username.toLowerCase(), email || null, passwordHash],
    );
    res.status(201).json({ user: publicUser(result.rows[0]) });
  } catch (error) {
    if (error.code === '23505') {
      const isEmailConflict = error.constraint?.includes('email');
      res.status(409).json({ error: isEmailConflict ? 'An account with that email already exists.' : 'That username is already taken.' });
      return;
    }
    next(error);
  }
}

export async function login(req, res, next) {
  const username = normalizeUsername(req.body?.username);
  const password = req.body?.password;
  if (!validUsername(username) || typeof password !== 'string' || password.length > PASSWORD_MAX) {
    res.status(400).json({ error: 'Enter a valid username and password.' });
    return;
  }

  try {
    const result = await res.locals.pool.query(
      'SELECT id, username, email, email_verified, email_verified_at, username_changed_at, password_hash, created_at FROM users WHERE username_normalized = $1 LIMIT 1',
      [username.toLowerCase()],
    );
    const user = result.rows[0];
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const token = createSessionToken();
    await res.locals.pool.query(
      "INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '7 days')",
      [user.id, hashSessionToken(token)],
    );
    setSessionCookie(res, token);
    res.status(200).json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
}

export async function getCurrentUser(req, res, next) {
  const token = readCookie(req.headers.cookie, SESSION_COOKIE);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  try {
    const result = await res.locals.pool.query(
      'SELECT u.id, u.username, u.email, u.email_verified, u.email_verified_at, u.username_changed_at, u.created_at FROM user_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > NOW() LIMIT 1',
      [hashSessionToken(token)],
    );
    if (!result.rows[0]) {
      res.setHeader('Set-Cookie', expiredSessionCookie());
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    res.status(200).json({ user: publicUser(result.rows[0]) });
  } catch (error) {
    next(error);
  }
}

export async function updateUsername(req, res, next) {
  const username = normalizeUsername(req.body?.username);
  if (!validUsername(username)) {
    res.status(400).json({ error: 'Username must be 3–20 characters and contain only letters, numbers, or underscores.' });
    return;
  }

  const token = readCookie(req.headers.cookie, SESSION_COOKIE);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  try {
    const session = await res.locals.pool.query(
      'SELECT u.id, u.username, u.username_changed_at FROM user_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > NOW() LIMIT 1',
      [hashSessionToken(token)],
    );
    const user = session.rows[0];
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (user.username.toLowerCase() === username.toLowerCase()) {
      res.status(400).json({ error: 'Choose a different username.' });
      return;
    }

    const update = await res.locals.pool.query(
      "UPDATE users SET username = $1, username_normalized = $2, username_changed_at = NOW(), updated_at = NOW() WHERE id = $3 AND (username_changed_at IS NULL OR username_changed_at <= NOW() - INTERVAL '7 days') RETURNING id, username, email, email_verified, email_verified_at, username_changed_at, created_at",
      [username, username.toLowerCase(), user.id],
    );
    if (!update.rows[0]) {
      const status = await res.locals.pool.query('SELECT username_changed_at FROM users WHERE id = $1', [user.id]);
      const changedAt = status.rows[0]?.username_changed_at;
      res.status(429).json({ error: 'You can change your username once every 7 days.', next_change_at: changedAt ? new Date(new Date(changedAt).getTime() + 7 * 86400000).toISOString() : null });
      return;
    }
    res.status(200).json({ user: publicUser(update.rows[0]) });
  } catch (error) {
    if (error.code === '23505') {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }
    next(error);
  }
}

export async function logout(req, res, next) {
  const token = readCookie(req.headers.cookie, SESSION_COOKIE);
  try {
    if (token) {
      await res.locals.pool.query('DELETE FROM user_sessions WHERE token_hash = $1', [hashSessionToken(token)]);
    }
    res.setHeader('Set-Cookie', expiredSessionCookie());
    res.status(204).end();
  } catch (error) {
    next(error);
  }
}
