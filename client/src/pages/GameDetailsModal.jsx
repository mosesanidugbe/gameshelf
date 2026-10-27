import { useEffect } from 'react';

function displayDate(date) {
  if (!date) return 'Not available';
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? date : parsed.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

function DetailList({ label, values }) {
  if (!values?.length) return null;
  return <div className="game-detail-field"><dt>{label}</dt><dd>{values.join(', ')}</dd></div>;
}

export default function GameDetailsModal({ game, details, loading, error, onClose }) {
  useEffect(() => {
    const onKeyDown = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const item = details || game;
  return <div className="game-details-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="game-details-dialog" role="dialog" aria-modal="true" aria-labelledby="game-details-title">
      <button type="button" className="game-details-close" onClick={onClose} aria-label="Close game details">×</button>
      <div className="game-details-content">
        {item.cover_url ? <img className="game-details-cover" src={item.cover_url} alt={`${item.title} cover`} /> : <div className="game-details-cover game-details-cover-empty" aria-hidden="true">✦</div>}
        <div className="game-details-main">
          <p className="eyebrow">GAME DETAILS</p>
          <h2 id="game-details-title">{item.title}</h2>
          <p className="game-details-release">Released: {displayDate(item.release_date)}</p>
          {item.rating != null && <p className="game-details-rating">★ {Number(item.rating).toFixed(1)}{item.ratings_count ? ` · ${item.ratings_count.toLocaleString()} ratings` : ''}</p>}
          {item.metacritic != null && <p className="game-details-metacritic">Metacritic: {item.metacritic}</p>}
          {loading && <p role="status">Loading more details…</p>}
          {error && <p className="library-feedback is-error" role="alert">{error}</p>}
          {!loading && !error && details && <>
            {details.description && <div className="game-details-description"><h3>About</h3><p>{details.description}</p></div>}
            <dl className="game-details-fields">
              <DetailList label="Genres" values={details.genres} />
              <DetailList label="Platforms" values={details.platforms} />
              <DetailList label="Developers" values={details.developers} />
              <DetailList label="Publishers" values={details.publishers} />
            </dl>
            {details.website && <p><a href={details.website} target="_blank" rel="noopener noreferrer">Official game website</a></p>}
          </>}
          <p className="rawg-attribution">Game data and images provided by <a href="https://rawg.io/" target="_blank" rel="noopener noreferrer">RAWG</a>.</p>
        </div>
      </div>
    </section>
  </div>;
}
