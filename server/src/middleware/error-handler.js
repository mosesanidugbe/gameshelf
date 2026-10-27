export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'Not found' });
}

export function errorHandler(error, _req, res, _next) {
  if (error.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Request body must be valid JSON.' });
    return;
  }
  if (error.type === 'entity.too.large') {
    res.status(413).json({ error: 'Request body is too large.' });
    return;
  }
  if (error.message === 'Origin not allowed by CORS') {
    res.status(403).json({ error: 'Origin not allowed.' });
    return;
  }
  res.status(500).json({ error: 'Internal server error.' });
}
