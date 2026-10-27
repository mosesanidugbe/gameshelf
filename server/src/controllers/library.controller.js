import { createHash } from 'node:crypto';

const SESSION_COOKIE = 'gameshelf_session';
const STATUSES = new Set(['backlog', 'playing', 'completed', 'on_hold', 'dropped']);
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

function readCookie(header, name) {
  for (const part of (header || '').split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === name) {
      try { return decodeURIComponent(part.slice(separator + 1).trim()); } catch { return null; }
    }
  }
  return null;
}

async function getAuthenticatedUser(req, pool) {
  const token = readCookie(req.headers.cookie, SESSION_COOKIE);
  if (!token) return null;
  const result = await pool.query(
    'SELECT u.id, u.username FROM user_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > NOW() LIMIT 1',
    [hashToken(token)],
  );
  return result.rows[0] ?? null;
}

function validHttpUrl(value) {
  if (value == null || value === '') return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function searchGames(req, res, next) {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (query.length < 2 || query.length > 100) {
    res.status(400).json({ error: 'Search terms must be between 2 and 100 characters.' });
    return;
  }
  const apiKey = process.env.RAWG_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: 'Game search is not configured yet. The server needs a RAWG API key.' });
    return;
  }

  try {
    const url = new URL('https://api.rawg.io/api/games');
    url.searchParams.set('key', apiKey);
    url.searchParams.set('search', query);
    url.searchParams.set('page_size', '12');
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) {
      res.status(502).json({ error: 'The game catalogue is temporarily unavailable. Please try again.' });
      return;
    }
    const data = await response.json();
    const results = (Array.isArray(data.results) ? data.results : []).map((game) => ({
      provider: 'rawg',
      provider_game_id: String(game.id),
      title: String(game.name || 'Untitled game'),
      cover_url: validHttpUrl(game.background_image) ? game.background_image || null : null,
      release_date: /^\d{4}-\d{2}-\d{2}$/.test(game.released || '') ? game.released : null,
      rating: Number.isFinite(Number(game.rating)) ? Number(game.rating) : null,
      platforms: Array.isArray(game.platforms) ? game.platforms.map((item) => item.platform?.name).filter(Boolean) : [],
      slug: typeof game.slug === 'string' ? game.slug : '',
    }));
    res.status(200).json({ games: results });
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      res.status(504).json({ error: 'The game catalogue took too long to respond. Please try again.' });
      return;
    }
    next(error);
  }
}

export async function getGameDetails(req, res, next) {
  const providerGameId = typeof req.params.providerGameId === 'string' ? req.params.providerGameId.trim() : '';
  if (!/^\\d{1,20}$/.test(providerGameId)) {
    res.status(400).json({ error: 'Choose a valid game from the catalogue.' });
    return;
  }
  const apiKey = process.env.RAWG_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: 'Game details are not configured yet. The server needs a RAWG API key.' });
    return;
  }

  try {
    const url = new URL(`https://api.rawg.io/api/games/${encodeURIComponent(providerGameId)}`);
    url.searchParams.set('key', apiKey);
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (response.status === 404) {
      res.status(404).json({ error: 'Game details could not be found.' });
      return;
    }
    if (!response.ok) {
      res.status(502).json({ error: 'Game details are temporarily unavailable. Please try again.' });
      return;
    }
    const game = await response.json();
    res.status(200).json({ game: {
      provider: 'rawg',
      provider_game_id: String(game.id),
      title: String(game.name || 'Untitled game'),
      cover_url: validHttpUrl(game.background_image) ? game.background_image || null : null,
      release_date: /^\\d{4}-\\d{2}-\\d{2}$/.test(game.released || '') ? game.released : null,
      rating: Number.isFinite(Number(game.rating)) ? Number(game.rating) : null,
      ratings_count: Number.isFinite(Number(game.ratings_count)) ? Number(game.ratings_count) : null,
      metacritic: Number.isFinite(Number(game.metacritic)) ? Number(game.metacritic) : null,
      description: typeof game.description_raw === 'string' ? game.description_raw : '',
      genres: Array.isArray(game.genres) ? game.genres.map((item) => item.name).filter(Boolean) : [],
      platforms: Array.isArray(game.platforms) ? game.platforms.map((item) => item.platform?.name).filter(Boolean) : [],
      developers: Array.isArray(game.developers) ? game.developers.map((item) => item.name).filter(Boolean) : [],
      publishers: Array.isArray(game.publishers) ? game.publishers.map((item) => item.name).filter(Boolean) : [],
      website: validHttpUrl(game.website) ? game.website || null : null,
      slug: typeof game.slug === 'string' ? game.slug : '',
    } });
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      res.status(504).json({ error: 'Game details took too long to load. Please try again.' });
      return;
    }
    next(error);
  }
}

export async function getLibrary(req, res, next) {
  try {
    const user = await getAuthenticatedUser(req, res.locals.pool);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const result = await res.locals.pool.query(
      `SELECT le.id AS entry_id, le.status, le.added_at, le.started_at, le.completed_at,
              le.personal_rating, le.notes, g.id AS game_id, g.provider, g.provider_game_id,
              g.title, g.cover_url, g.release_date, g.metadata
       FROM library_entries le
       JOIN games g ON g.id = le.game_id
       WHERE le.user_id = $1
       ORDER BY le.added_at DESC`,
      [user.id],
    );
    res.status(200).json({ games: result.rows });
  } catch (error) {
    next(error);
  }
}

export async function addGame(req, res, next) {
  const provider = typeof req.body?.provider === 'string' ? req.body.provider.trim().toLowerCase() : '';
  const providerGameId = typeof req.body?.provider_game_id === 'string' ? req.body.provider_game_id.trim() : '';
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const coverUrl = req.body?.cover_url ?? null;
  const releaseDate = req.body?.release_date ?? null;
  const metadata = req.body?.metadata && typeof req.body.metadata === 'object' && !Array.isArray(req.body.metadata)
    ? req.body.metadata : {};

  if (provider !== 'rawg' || !providerGameId || providerGameId.length > 80 || !title || title.length > 300 ||
      !validHttpUrl(coverUrl) || (releaseDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(releaseDate))) {
    res.status(400).json({ error: 'Game details are invalid. Please choose a game from search results.' });
    return;
  }

  try {
    const user = await getAuthenticatedUser(req, res.locals.pool);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const pool = res.locals.pool;
    const gameResult = await pool.query(
      `INSERT INTO games (provider, provider_game_id, title, cover_url, release_date, metadata)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)
       ON CONFLICT (provider, provider_game_id) DO UPDATE SET
         title = EXCLUDED.title, cover_url = EXCLUDED.cover_url,
         release_date = EXCLUDED.release_date, metadata = EXCLUDED.metadata, updated_at = NOW()
       RETURNING id`,
      [provider, providerGameId, title, coverUrl, releaseDate, JSON.stringify(metadata)],
    );
    const gameId = gameResult.rows[0].id;
    const entryResult = await pool.query(
      `INSERT INTO library_entries (user_id, game_id, status)
       VALUES ($1, $2, 'backlog')
       ON CONFLICT (user_id, game_id) DO NOTHING
       RETURNING id, status, added_at`,
      [user.id, gameId],
    );
    if (!entryResult.rows[0]) {
      res.status(409).json({ error: 'That game is already in your library.' });
      return;
    }
    res.status(201).json({
      game: {
        entry_id: entryResult.rows[0].id,
        status: entryResult.rows[0].status,
        added_at: entryResult.rows[0].added_at,
        game_id: gameId,
        provider,
        provider_game_id: providerGameId,
        title,
        cover_url: coverUrl,
        release_date: releaseDate,
        metadata,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateLibraryEntry(req, res, next) {
  const entryId = req.params.entryId;
  const status = req.body?.status;
  if (!/^[0-9a-f-]{36}$/i.test(entryId) || !STATUSES.has(status)) {
    res.status(400).json({ error: 'Choose a valid library entry and status.' });
    return;
  }
  try {
    const user = await getAuthenticatedUser(req, res.locals.pool);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const result = await res.locals.pool.query(
      `UPDATE library_entries SET status = $1,
         started_at = CASE WHEN $1 = 'playing' AND started_at IS NULL THEN NOW() ELSE started_at END,
         completed_at = CASE WHEN $1 = 'completed' AND completed_at IS NULL THEN NOW() WHEN $1 <> 'completed' THEN NULL ELSE completed_at END,
         updated_at = NOW()
       WHERE id = $2 AND user_id = $3
       RETURNING id AS entry_id, status, added_at, started_at, completed_at`,
      [status, entryId, user.id],
    );
    if (!result.rows[0]) {
      res.status(404).json({ error: 'Library entry not found.' });
      return;
    }
    res.status(200).json({ entry: result.rows[0] });
  } catch (error) {
    next(error);
  }
}

export async function removeLibraryEntry(req, res, next) {
  const entryId = req.params.entryId;
  if (!/^[0-9a-f-]{36}$/i.test(entryId)) {
    res.status(400).json({ error: 'Invalid library entry.' });
    return;
  }
  try {
    const user = await getAuthenticatedUser(req, res.locals.pool);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const result = await res.locals.pool.query(
      'DELETE FROM library_entries WHERE id = $1 AND user_id = $2 RETURNING id',
      [entryId, user.id],
    );
    if (!result.rows[0]) {
      res.status(404).json({ error: 'Library entry not found.' });
      return;
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
}
