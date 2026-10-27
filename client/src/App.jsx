import { useEffect, useMemo, useState } from "react";
import { games } from "./data/games.js";
import "./App.css";

const filters = [
  { value: "all", label: "All games" },
  { value: "playing", label: "Playing" },
  { value: "backlog", label: "Backlog" },
  { value: "completed", label: "Completed" },
];

function readRoute() {
  const hash = window.location.hash.replace(/^#\/?/, "");
  const [page, id] = hash.split("/");
  if (page === "account") return { page: "account" };
  if (page === "game") return { page: "game", id: Number(id) || 1 };
  return { page: "library" };
}

function Icon({ name }) {
  if (name === "search") return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>;
  if (name === "library") return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></svg>;
  if (name === "discover") return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="m15.7 8.3-2.1 5.3-5.3 2.1 2.1-5.3z" /></svg>;
  if (name === "activity") return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5V12M10 19.5V5M16 19.5v-9M22 19.5H2" /></svg>;
  if (name === "profile") return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.3" /><path d="M5.5 20c.5-3.3 2.8-5 6.5-5s6 1.7 6.5 5" /></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>;
}

function Brand() {
  return <a className="brand" href="#/" aria-label="Game Shelf home">
    <span className="brand-mark" aria-hidden="true"><span /><span /><span /><span /></span>
    <span>game<span className="brand-accent">shelf</span></span>
  </a>;
}

function CoverWordmark({ game, details = false }) {
  return <div className={details ? "details-art-wordmark" : "cover-wordmark"}>
    {!details && <span className="cover-kicker">{game.kicker}</span>}
    {game.wordmark.split("<br>").map((line) => <span className="cover-wordmark-line" key={line}>{line}</span>)}
    {details && <span className="details-art-kicker">{game.kicker}</span>}
  </div>;
}

function Navigation({ current, notify }) {
  return <nav className="bottom-nav" aria-label="Main navigation">
    <a className={current === "library" || current === "game" ? "nav-item is-current" : "nav-item"} href="#/" aria-current={current === "library" ? "page" : undefined}><Icon name="library" /><span>Library</span></a>
    <button className="nav-item" type="button" onClick={() => notify("Discover will have its own screen later.")}><Icon name="discover" /><span>Discover</span></button>
    <button className="nav-item" type="button" onClick={() => notify("Your gaming activity will live here later.")}><Icon name="activity" /><span>Activity</span></button>
    <a className={current === "account" ? "nav-item is-current" : "nav-item"} href="#/account" aria-current={current === "account" ? "page" : undefined}><Icon name="profile" /><span>Profile</span></a>
  </nav>;
}

function Header() {
  return <header className="topbar">
    <Brand />
    <a className="avatar-button" href="#/account" aria-label="Open your account">M</a>
  </header>;
}

function LibraryPage() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const selectedFilter = filters.find((item) => item.value === filter) || filters[0];
  const visibleGames = useMemo(() => games.filter((game) => {
    const matchesFilter = filter === "all" || game.status.toLowerCase() === filter;
    const searchText = [game.title, game.libraryTitle || game.title, game.platform, game.status].join(" ").toLowerCase();
    return matchesFilter && searchText.includes(query.trim().toLowerCase());
  }), [filter, query]);
  const playingCount = games.filter((game) => game.status === "Playing").length;

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === "Escape") setFilterOpen(false);
      if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
        event.preventDefault();
        document.querySelector("#game-search")?.focus();
      }
    }
    function onClick(event) {
      if (!event.target.closest(".filter-dropdown")) setFilterOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("click", onClick);
    };
  }, []);

  return <>
    <section className="welcome">
      <p className="eyebrow"><span className="status-dot" /> YOUR PERSONAL COLLECTION</p>
      <h1 id="welcome-title">Your games,<br /><span>all on one shelf.</span></h1>
      <p className="welcome-copy">Every adventure in one place. What are we playing today?</p>
    </section>

    <form className="search-bar" role="search" onSubmit={(event) => event.preventDefault()}>
      <Icon name="search" />
      <label className="sr-only" htmlFor="game-search">Search your library</label>
      <input id="game-search" type="search" placeholder="Search your library..." autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} />
      <kbd>/</kbd>
    </form>

    <section className="library-summary" aria-label="Library overview">
      <div className="summary-copy"><span className="summary-label">IN YOUR LIBRARY</span><strong>{String(games.length).padStart(2, "0")} <span>games</span></strong></div>
      <div className="summary-divider" />
      <div className="summary-copy"><span className="summary-label">CURRENTLY PLAYING</span><strong>{String(playingCount).padStart(2, "0")} <span>games</span></strong></div>
      <div className="summary-icon" aria-hidden="true">↗</div>
    </section>

    <section className="library-section" aria-labelledby="library-title">
      <div className="section-heading"><div><p className="eyebrow">THE COLLECTION</p><h2 id="library-title">My library <span className="heading-count">{String(visibleGames.length).padStart(2, "0")}</span></h2></div></div>
      <div className="filter-control">
        <span className="filter-label">SHOWING</span>
        <div className="filter-dropdown">
          <button className="filter-toggle" type="button" aria-haspopup="true" aria-expanded={filterOpen} aria-controls="filter-menu" onClick={() => setFilterOpen((open) => !open)}><span>{selectedFilter.label}</span><Icon name="chevron" /></button>
          {filterOpen && <div className="filter-menu" id="filter-menu" role="group" aria-label="Filter games">
            {filters.map((item) => <button className={item.value === filter ? "filter-option is-selected" : "filter-option"} type="button" key={item.value} aria-pressed={item.value === filter} onClick={() => { setFilter(item.value); setFilterOpen(false); }}>
              {item.label}{item.value === "all" && <span>{String(games.length).padStart(2, "0")}</span>}
            </button>)}
          </div>}
        </div>
      </div>
      {visibleGames.length > 0 ? <div className="game-grid" aria-live="polite">
        {visibleGames.map((game) => <a className="game-card" href={`#/game/${game.id}`} aria-label={`View details for ${game.title}`} key={game.id}>
          <div className="game-art" style={{ "--cover-bg": game.cover }}>
            <span className="game-status" data-status={game.status}>{game.status}</span>
            <span className="cover-symbol" aria-hidden="true">{game.symbol}</span>
            <CoverWordmark game={game} />
          </div>
          <div className="game-info">
            <h3 className="game-title" title={game.libraryTitle || game.title}>{game.libraryTitle || game.title}</h3>
            <div className="game-platform">{game.platform}</div>
            <div className="game-meta"><span className="game-rating"><span aria-hidden="true">★</span> {game.rating}</span><span className="game-year">{game.year}</span></div>
          </div>
        </a>)}
      </div> : <p className="empty-state">No games found. Try another search.</p>}
      <div className="load-more">That's your whole shelf <span>✦</span></div>
    </section>
  </>;
}

function AccountPage() {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then(async (response) => {
        if (response.status === 401) return null;
        if (!response.ok) throw new Error("Couldn't check your session. Please try again.");
        const data = await response.json();
        return data.user;
      })
      .then((currentUser) => { if (active) setUser(currentUser); })
      .catch(() => { if (active) setError("Couldn't connect to GameShelf. Please check your connection and try again."); })
      .finally(() => { if (active) setCheckingSession(false); });
    return () => { active = false; };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = response.status === 204 ? {} : await response.json();
      if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
      if (mode === "register") {
        setMode("login");
        setMessage("Account created! Sign in with your email and password.");
      } else {
        setUser(data.user);
        setPassword("");
        setMessage("You're signed in. Welcome to GameShelf!");
      }
    } catch (requestError) {
      setError(requestError.message || "Couldn't connect to GameShelf. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      if (!response.ok) throw new Error("Couldn't sign out. Please try again.");
      setUser(null);
      setMessage("You've been signed out.");
      setPassword("");
    } catch (requestError) {
      setError(requestError.message || "Couldn't connect to GameShelf. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return <main className="account-page">
    <section className="account-intro" aria-labelledby="account-title">
      <p className="eyebrow"><span className="status-dot" /> YOUR SPACE</p>
      <h1 id="account-title">{user ? "Welcome back" : "Your account"}<span>.</span></h1>
      <p className="welcome-copy">{user ? "Your GameShelf account is ready. Your personal collection will be connected here as we build it out." : "Sign in to your GameShelf account, or create one to get started."}</p>
    </section>

    {checkingSession ? <section className="account-auth-card" aria-live="polite"><p>Checking your session…</p></section> : user ? <>
      <section className="account-profile-card" aria-label="Account profile">
        <div className="account-avatar" aria-hidden="true">{user.email?.charAt(0)?.toUpperCase() || "G"}</div>
        <div className="account-profile-copy"><h2>{user.email}</h2><p>Signed in to GameShelf</p></div>
      </section>
      <section className="account-section" aria-labelledby="details-title">
        <p className="eyebrow">PROFILE</p><h2 id="details-title">Account details</h2>
        <div className="account-detail-list">
          <div className="account-detail"><div className="account-detail-copy"><strong>Email address</strong><span>{user.email}</span></div><span className="account-detail-status">Connected</span></div>
          <div className="account-detail"><div className="account-detail-copy"><strong>Sign-in &amp; security</strong><span>Your account is protected by your password.</span></div><span className="account-detail-status">Active</span></div>
        </div>
        <button className="primary-action account-submit account-logout" type="button" onClick={handleLogout} disabled={loading}>{loading ? "Signing out…" : "Sign out"}</button>
      </section>
    </> : <section className="account-auth-card" aria-labelledby="auth-form-title">
      <div className="account-auth-tabs" role="tablist" aria-label="Account access">
        <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "is-active" : ""} onClick={() => { setMode("login"); setError(""); setMessage(""); }}>Sign in</button>
        <button type="button" role="tab" aria-selected={mode === "register"} className={mode === "register" ? "is-active" : ""} onClick={() => { setMode("register"); setError(""); setMessage(""); }}>Create account</button>
      </div>
      <h2 id="auth-form-title">{mode === "login" ? "Good to see you again" : "Join GameShelf"}</h2>
      <p className="account-auth-copy">{mode === "login" ? "Pick up where your gaming life belongs." : "One account for your gaming collection."}</p>
      <form className="account-auth-form" onSubmit={handleSubmit}>
        <label htmlFor="account-email">Email address</label>
        <input id="account-email" type="email" name="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
        <label htmlFor="account-password">Password</label>
        <input id="account-password" type="password" name="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 12 : 1} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === "register" ? "At least 12 characters" : "Your password"} />
        {mode === "register" && <p className="account-field-hint">Use at least 12 characters.</p>}
        {error && <p className="account-feedback is-error" role="alert">{error}</p>}
        {message && <p className="account-feedback is-success" role="status">{message}</p>}
        <button className="primary-action account-submit" type="submit" disabled={loading}>{loading ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
      </form>
      {!error && !message && <p className="account-privacy-note">Your password is never displayed in your profile.</p>}
    </section>}
    {user && message && <p className="account-feedback is-success" role="status">{message}</p>}
    {user && error && <p className="account-feedback is-error" role="alert">{error}</p>}
    <p className="account-note"><strong>Your shelf, wherever you play.</strong> Account access is now connected. Your library is still using preview data for now; we'll connect personal game collections in a later step.</p>
  </main>;
}

function GameDetailsPage({ game, notify }) {
  const [added, setAdded] = useState(game.status !== "Backlog");
  const statusCopy = game.status === "Backlog" ? "Waiting in your backlog for your next adventure." : game.status === "Playing" ? "Currently part of your active rotation." : "Marked complete on your shelf.";
  useEffect(() => { document.title = `${game.title} — Game Shelf`; return () => { document.title = "Game Shelf — Your collection, together"; }; }, [game.title]);
  return <main className="details-page">
    <a className="back-link" href="#/"> <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6M9 12h11" /></svg> Back to library</a>
    <section className="details-hero" aria-labelledby="details-title">
      <div className="details-art" style={{ "--cover-bg": game.cover }} aria-label={`${game.title} cover art`}>
        <span className="details-art-symbol">{game.symbol}</span><CoverWordmark game={game} details />
      </div>
      <div className="details-heading">
        <p className="eyebrow"><span className="status-dot" /> GAME DETAILS</p>
        <h1 id="details-title">{game.title}</h1>
        <p className="details-subtitle">{game.platform} · Released {game.year}</p>
        <div className="details-badges"><span className="details-rating"><span aria-hidden="true">★</span> {game.rating} <span className="rating-label">community rating</span></span><span className="details-year">{game.year}</span></div>
        <button className={added ? "primary-action is-added" : "primary-action"} type="button" onClick={() => { setAdded(true); notify(game.status === "Backlog" ? "Library actions will be connected when Game Shelf is built out." : "This game is already in your preview library."); }}>{added ? "✓ In my library" : "＋ Add to my library"}</button>
      </div>
    </section>
    <section className="details-content">
      <div className="details-main">
        <section className="details-panel" aria-labelledby="about-title"><p className="eyebrow">THE STORY</p><h2 id="about-title">About this game</h2><p className="details-description">{game.description}</p></section>
        <section className="details-panel" aria-labelledby="genres-title"><p className="eyebrow">THE VIBE</p><h2 id="genres-title">Genres</h2><div className="genre-list">{game.genres.map((genre) => <span className="genre-chip" key={genre}>{genre}</span>)}</div></section>
      </div>
      <aside className="details-sidebar">
        <section className="details-panel" aria-labelledby="info-title"><p className="eyebrow">AT A GLANCE</p><h2 id="info-title">Game info</h2><dl className="game-facts">
          {[["Release year", game.year], ["Developer", game.developer], ["Publisher", game.publisher], ["Platforms", game.platforms.join(", ")], ["Your playtime", game.playtime]].map(([label, value]) => <div className="game-fact" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl></section>
        <section className="details-panel library-status-panel" aria-labelledby="shelf-status-title"><p className="eyebrow">YOUR SHELF</p><h2 id="shelf-status-title">Your status</h2><p>{statusCopy}</p><span className="game-status" data-status={game.status}>{game.status}</span></section>
      </aside>
    </section>
  </main>;
}

function App() {
  const [route, setRoute] = useState(readRoute);
  const [toast, setToast] = useState("");
  useEffect(() => {
    const onHashChange = () => setRoute(readRoute());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 2500);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const notify = (message) => setToast(message);
  const game = route.page === "game" ? games.find((item) => item.id === route.id) || games[0] : null;
  return <div className={`app-shell ${route.page === "account" ? "account-page-shell" : route.page === "game" ? "details-page-shell" : ""}`}>
    <Header />
    {route.page === "account" ? <AccountPage /> : route.page === "game" ? <GameDetailsPage key={game.id} game={game} notify={notify} /> : <main><LibraryPage /></main>}
    <Navigation current={route.page} notify={notify} />
    <div className={toast ? "toast is-visible" : "toast"} role="status" aria-live="polite">{toast}</div>
  </div>;
}

export default App;
