async function request(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'include',
    ...options,
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

export async function fetchLibrary() {
  const data = await request('/api/library');
  return data.games;
}

export async function searchCatalogue(query) {
  const data = await request(`/api/library/search?q=${encodeURIComponent(query)}`);
  return data.games;
}

export async function fetchGameDetails(providerGameId) {
  const data = await request(`/api/library/details/${encodeURIComponent(providerGameId)}`);
  return data.game;
}

export async function addGameToLibrary(game) {
  const data = await request('/api/library', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: game.provider,
      provider_game_id: game.provider_game_id,
      title: game.title,
      cover_url: game.cover_url,
      release_date: game.release_date,
      metadata: { rating: game.rating, platforms: game.platforms, slug: game.slug },
    }),
  });
  return data.game;
}

export async function updateLibraryStatus(entryId, status) {
  const data = await request(`/api/library/${encodeURIComponent(entryId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  return data.entry;
}

export async function removeGameFromLibrary(entryId) {
  return request(`/api/library/${encodeURIComponent(entryId)}`, { method: 'DELETE' });
}
