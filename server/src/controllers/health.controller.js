export function getApiHealth(_req, res) {
  res.status(200).json({ status: 'ok', service: 'gameshelf-api' });
}

export async function getDatabaseHealth(_req, res) {
  try {
    await res.locals.pool.query('SELECT 1');
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (_error) {
    res.status(503).json({ status: 'error', database: 'unavailable' });
  }
}
