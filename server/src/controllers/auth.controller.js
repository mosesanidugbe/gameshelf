import { createHash, randomBytes } from 'node:crypto';
import {
  createSessionToken,
  hashPassword,
  hashSessionToken,
  readCookie,
  verifyPassword,
} from '../auth.js';
import { sendTransactionalEmail } from '../email.js';

const SESSION_COOKIE = 'gameshelf_session';
const SESSION_DAYS = 7;
const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;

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

const normalizeUsername = (value) => typeof value === 'string' ? value.trim() : '';
const normalizeEmail = (value) => typeof value === 'string' ? value.trim().toLowerCase() : '';
const validUsername = (value) => USERNAME_PATTERN.test(value);
const validEmail = (value) => value.length <= 254 && EMAIL_PATTERN.test(value);
const validPassword = (value) => typeof value === 'string' && value.length >= PASSWORD_MIN && value.length <= PASSWORD_MAX;
const hashToken = (token) => createHash('sha256').update(token).digest('hex');
const publicUser = (user) => ({
  id: user.id,
  username: user.username,
  email: user.email ?? null,
  email_verified: Boolean(user.email_verified),
  email_verified_at: user.email_verified_at ?? null,
  username_changed_at: user.username_changed_at ?? null,
  created_at: user.created_at,
});

async function authenticatedUser(req, pool) {
  const token = readCookie(req.headers.cookie, SESSION_COOKIE);
  if (!token) return null;
  const result = await pool.query(
    'SELECT u.id, u.username FROM user_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > NOW() LIMIT 1',
    [hashSessionToken(token)],
  );
  return result.rows[0] ?? null;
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
      res.status(409).json({ error: error.constraint?.includes('email') ? 'An account with that email already exists.' : 'That username is already taken.' });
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
  try {
    const user = await authenticatedUser(req, res.locals.pool);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const current = await res.locals.pool.query('SELECT username, username_changed_at FROM users WHERE id = $1', [user.id]);
    if (current.rows[0].username.toLowerCase() === username.toLowerCase()) {
      res.status(400).json({ error: 'Choose a different username.' });
      return;
    }
    const update = await res.locals.pool.query(
      "UPDATE users SET username = $1, username_normalized = $2, username_changed_at = NOW(), updated_at = NOW() WHERE id = $3 AND (username_changed_at IS NULL OR username_changed_at <= NOW() - INTERVAL '7 days') RETURNING id, username, email, email_verified, email_verified_at, username_changed_at, created_at",
      [username, username.toLowerCase(), user.id],
    );
    if (!update.rows[0]) {
      const changedAt = current.rows[0].username_changed_at;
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

export async function requestEmailVerification(req, res, next) {
  const email = normalizeEmail(req.body?.email);
  if (!validEmail(email)) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  try {
    const user = await authenticatedUser(req, res.locals.pool);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const token = randomBytes(32).toString('hex');
    await res.locals.pool.query('UPDATE users SET pending_email = $1, updated_at = NOW() WHERE id = $2', [email, user.id]);
    await res.locals.pool.query("DELETE FROM account_tokens WHERE user_id = $1 AND purpose = 'verify_email' AND used_at IS NULL", [user.id]);
    await res.locals.pool.query(
      "INSERT INTO account_tokens (user_id, token_hash, purpose, expires_at) VALUES ($1, $2, 'verify_email', NOW() + INTERVAL '24 hours')",
      [user.id, hashToken(token)],
    );
    const baseUrl = process.env.APP_BASE_URL;
    if (!baseUrl) throw new Error('APP_BASE_URL is not configured.');
    const link = `${baseUrl.replace(/\/$/, '')}/#/account?verify=${encodeURIComponent(token)}`;
    await sendTransactionalEmail({
      to: email,
      subject: 'Verify your GameShelf email',
      text: `Confirm your recovery email for GameShelf: ${link}\nThis link expires in 24 hours.`,
      html: `<p>Confirm your recovery email for GameShelf.</p><p><a href="${link}">Verify email address</a></p><p>This link expires in 24 hours.</p>`,
    });
    res.status(202).json({ message: 'Verification email sent. Check your inbox.' });
  } catch (error) {
    next(error);
  }
}

export async function verifyEmail(req, res, next) {
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    res.status(400).json({ error: 'This verification link is invalid or has expired.' });
    return;
  }
  try {
    const result = await res.locals.pool.query(
      "UPDATE users SET email = pending_email, pending_email = NULL, email_verified = TRUE, email_verified_at = NOW(), updated_at = NOW() WHERE id = (SELECT user_id FROM account_tokens WHERE token_hash = $1 AND purpose = 'verify_email' AND used_at IS NULL AND expires_at > NOW()) AND pending_email IS NOT NULL RETURNING id",
      [hashToken(token)],
    );
    if (!result.rows[0]) {
      res.status(400).json({ error: 'This verification link is invalid or has expired.' });
      return;
    }
    await res.locals.pool.query("UPDATE account_tokens SET used_at = NOW() WHERE token_hash = $1", [hashToken(token)]);
    res.status(200).json({ message: 'Email verified successfully.' });
  } catch (error) {
    if (error.code === '23505') {
      res.status(409).json({ error: 'That email address is already linked to another account.' });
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
