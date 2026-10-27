import { useEffect, useState } from 'react';
import {
  addGameToLibrary,
  fetchLibrary,
  removeGameFromLibrary,
  searchCatalogue,
  fetchGameDetails,
  updateLibraryStatus,
} from '../services/library.js';
import './PersistentLibraryPage.css';
import GameDetailsModal from './GameDetailsModal.jsx';

const statuses = [
  { value: 'backlog', label: 'Backlog' },
  { value: 'playing', label: 'Playing' },
  { value: 'completed', label: 'Completed' },
  { value: 'on_hold', label: 'On hold' },
  { value: 'dropped', label: 'Dropped' },
];

function releaseYear(date) {
  return date && /^\d{4}/.test(date) ? date.slice(0, 4) : '—';
}

export default function PersistentLibraryPage({ user, checkingSession, notify }) {
  const [games, setGames] = useState([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [searchMessage, setSearchMessage] = useState('');
  const [selectedGame, setSelectedGame] = useState(null);
  const [gameDetails, setGameDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState('');

  useEffect(() => {
    if (!user) return undefined;

    let active = true;
    fetchLibrary()
      .then((library) => {
        if (!active) return;
        setGames(library);
        setError('');
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoadingLibrary(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  async function handleSearch(event) {
    event.preventDefault();
    const term = query.trim();
    if (term.length < 2) {
      setSearchMessage('Enter at least two characters to search.');
      setResults([]);
      return;
    }
    setSearching(true);
    setSearchMessage('');
    setError('');
    try {
      const found = await searchCatalogue(term);
      setResults(found);
      if (!found.length) setSearchMessage('No games found. Try a different title.');
    } catch (err) {
      setSearchMessage(err.message);
      setResults([]);
    } finally {
      setSearching(false);
    }
  }

  async function openGameDetails(game) {
    setSelectedGame(game);
    setGameDetails(null);
    setDetailsError('');
    setLoadingDetails(true);
    try {
      const details = await fetchGameDetails(game.provider_game_id);
      setGameDetails(details);
    } catch (err) {
      setDetailsError(err.message);
    } finally {
      setLoadingDetails(false);
    }
  }

  async function handleAdd(game) {
    setBusyId(game.provider_game_id);
    setSearchMessage('');
    try {
      const added = await addGameToLibrary(game);
      setGames((current) => [added, ...current]);
      setResults((current) => current.filter((item) => item.provider_game_id !== game.provider_game_id));
      notify(`${game.title} added to your library.`);
    } catch (err) {
      setSearchMessage(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function handleStatusChange(game, status) {
    setBusyId(game.entry_id);
    try {
      const updated = await updateLibraryStatus(game.entry_id, status);
      setGames((current) => current.map((item) => item.entry_id === game.entry_id ? { ...item, ...updated } : item));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function handleRemove(game) {
    if (!window.confirm(`Remove ${game.title} from your library?`)) return;
    setBusyId(game.entry_id);
    try {
      await removeGameFromLibrary(game.entry_id);
      setGames((current) => current.filter((item) => item.entry_id !== game.entry_id));
      notify(`${game.title} removed from your library.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  const playingCount = games.filter((game) => game.status === 'playing').length;

  return <div className="persistent-library">
    <section className="welcome">
      <p className="eyebrow"><span className="status-dot" /> YOUR PERSONAL COLLECTION</p>
      <h1 id="welcome-title">Your games,<br /><span>all on one shelf.</span></h1>
      <p className="welcome-copy">Every adventure in one place. What are we playing today?</p>
    </section>

    {!checkingSession && !user ? <section className="library-auth-prompt">
      <h2>Your shelf is waiting</h2>
      <p>Sign in or create an account to build a game library that follows you across devices.</p>
      <a className="primary-action" href="#/account">Sign in or create account</a>
    </section> : <>
      <section className="library-summary" aria-label="Library overview">
        <div className="summary-copy"><span className="summary-label">IN YOUR LIBRARY</span><strong>{String(games.length).padStart(2, '0')} <span>games</span></strong></div>
        <div className="summary-divider" />
        <div className="summary-copy"><span className="summary-label">CURRENTLY PLAYING</span><strong>{String(playingCount).padStart(2, '0')} <span>games</span></strong></div>
      </section>

      <section className="catalogue-section" aria-labelledby="catalogue-title">
        <div className="section-heading"><div><p className="eyebrow">GROW YOUR COLLECTION</p><h2 id="catalogue-title">Find a game</h2></div></div>
        <form className="catalogue-search" onSubmit={handleSearch} role="search">
          <label className="sr-only" htmlFor="catalogue-query">Search games</label>
          <input id="catalogue-query" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search games by title..." maxLength={100} />
          <button className="primary-action catalogue-search-button" type="submit" disabled={searching} aria-label={searching ? 'Searching games' : 'Search games'} title={searching ? 'Searching games' : 'Search games'}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
          </button>
        </form>
        {searchMessage && <p className="library-feedback" role="status">{searchMessage}</p>}
        {results.length > 0 && <div className="catalogue-results" aria-label="Search results">
          {results.map((game) => <article className="catalogue-result" key={game.provider_game_id}>
            {game.cover_url ? <img src={game.cover_url} alt="" loading="lazy" /> : <div className="catalogue-no-cover" aria-hidden="true">✦</div>}
            <div className="catalogue-result-info"><h3><button type="button" className="game-title-link" onClick={() => openGameDetails(game)}>{game.title}</button></h3><p>{releaseYear(game.release_date)}{game.platforms?.length ? ` · ${game.platforms.slice(0, 2).join(', ')}` : ''}</p>{game.rating != null && <span className="catalogue-rating">★ {game.rating.toFixed(1)}</span>}</div>
            <button type="button" className="catalogue-add" disabled={busyId === game.provider_game_id} onClick={() => handleAdd(game)}>{busyId === game.provider_game_id ? 'Adding…' : '+ Add'}</button>
          </article>)}
        </div>}
      </section>

      <section className="library-section" aria-labelledby="library-title">
        <div className="section-heading"><div><p className="eyebrow">THE COLLECTION</p><h2 id="library-title">My library <span className="heading-count">{String(games.length).padStart(2, '0')}</span></h2></div></div>
        {error && <p className="library-feedback is-error" role="alert">{error}</p>}
        {loadingLibrary ? <p className="empty-state">Loading your library…</p> : games.length ? <div className="persistent-game-grid">
          {games.map((game) => <article className="persistent-game-card" key={game.entry_id}>
            <button type="button" className="game-cover-button" onClick={() => openGameDetails(game)} aria-label={`View details for ${game.title}`}>{game.cover_url ? <img className="persistent-game-cover" src={game.cover_url} alt="" loading="lazy" /> : <div className="persistent-game-cover persistent-game-cover-empty" aria-hidden="true">✦</div>}</button>
            <div className="persistent-game-info">
              <h3 title={game.title}><button type="button" className="game-title-link" onClick={() => openGameDetails(game)}>{game.title}</button></h3>
              <p>{releaseYear(game.release_date)}</p>
              <label className="sr-only" htmlFor={`status-${game.entry_id}`}>Status for {game.title}</label>
              <select id={`status-${game.entry_id}`} value={game.status} disabled={busyId === game.entry_id} onChange={(event) => handleStatusChange(game, event.target.value)}>
                {statuses.map((status) => <option value={status.value} key={status.value}>{status.label}</option>)}
              </select>
              <button type="button" className="remove-game" disabled={busyId === game.entry_id} onClick={() => handleRemove(game)}>Remove</button>
            </div>
          </article>)}
        </div> : <div className="library-empty"><h3>Your shelf is empty — for now.</h3><p>Search for a game above and add it to start building your collection.</p></div>}
      </section>
      <footer className="rawg-attribution">Game data and images provided by <a href="https://rawg.io/" target="_blank" rel="noopener noreferrer">RAWG</a>.</footer>
    </>}
    {selectedGame && <GameDetailsModal game={selectedGame} details={gameDetails} loading={loadingDetails} error={detailsError} onClose={() => { setSelectedGame(null); setGameDetails(null); setDetailsError(''); }} />}
  </div>;
}
