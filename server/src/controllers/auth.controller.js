import {
  createSessionToken,
  hashPassword,
  hashSessionToken,
  readCookie,
  verifyPassword,
} from '../auth.js';

const SESSION_COOKIE = 'gameshelf_session';
const SESSION_DAYS = 7;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function expiredSessionCookie() {
  return [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    process.env.NODE_ENV === 'production' ? 'Secure' : '',
    'Max-Age=0',
  ].filter(Boolean).join('; ');
}

function setSessionCookie(res, token) {
  const options = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    process.env.NODE_ENV === 'production' ? 'Secure' : '',
    `Max-Age=${SESSION_DAYS * 24 * 60 * 60}`,
  ].filter(Boolean);
  res.setHeader('Set-Cookie', options.join('; '));
}

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function validEmail(email) {
  return email.length <= 254 && EMAIL_PATTERN.test(email);
}

function validPassword(password) {
  return typeof password === 'string' && password.length >= 12 && password.length <= 128;
}

export async function register(req, res, next) {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;

  if (!validEmail(email)) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  if (!validPassword(password)) {
    res.status(400).json({ error: 'Password must be between 12 and 128 characters.' });
    return;
  }

  try {
    const passwordHash = await hashPassword(password);
    const result = await res.locals.pool.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, created_at',
      [email, passwordHash],
    );
    res.status(201).json({ user: result.rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      res.status(409).json({ error: 'An account with that email already exists.' });
      return;
    }
    next(error);
  }
}

export async function login(req, res, next) {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  if (!validEmail(email) || typeof password !== 'string' || password.length > 128) {
    res.status(400).json({ error: 'Enter a valid email address and password.' });
    return;
  }

  try {
    const result = await res.locals.pool.query(
      'SELECT id, email, password_hash, created_at FROM users WHERE lower(email) = $1 LIMIT 1',
      [email],
    );
    const user = result.rows[0];
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = createSessionToken();
    await res.locals.pool.query(
      'INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL \'7 days\')',
      [user.id, hashSessionToken(token)],
    );
    setSessionCookie(res, token);
    res.status(200).json({
      user: { id: user.id, email: user.email, created_at: user.created_at },
    });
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
      'SELECT u.id, u.email, u.created_at FROM user_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > NOW() LIMIT 1',
      [hashSessionToken(token)],
    );
    if (!result.rows[0]) {
      res.setHeader('Set-Cookie', expiredSessionCookie());
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    res.status(200).json({ user: result.rows[0] });
  } catch (error) {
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
