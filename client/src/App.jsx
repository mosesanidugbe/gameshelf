import { useEffect, useState } from "react";
import PersistentLibraryPage from "./pages/PersistentLibraryPage.jsx";
import AccountPage from "./pages/AccountPage.jsx";
import { getCurrentUser } from "./services/auth.js";
import "./App.css";

function readRoute() {
  const hash = window.location.hash.replace(/^#\/?/, "");
  const [page, id] = hash.split("/");
  if (page === "account") return { page: "account" };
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

function Navigation({ current, notify }) {
  return <nav className="bottom-nav" aria-label="Main navigation">
    <a className={current === "library" || current === "game" ? "nav-item is-current" : "nav-item"} href="#/" aria-current={current === "library" ? "page" : undefined}><Icon name="library" /><span>Library</span></a>
    <button className="nav-item" type="button" onClick={() => notify("Discover will have its own screen later.")}><Icon name="discover" /><span>Discover</span></button>
    <button className="nav-item" type="button" onClick={() => notify("Your gaming activity will live here later.")}><Icon name="activity" /><span>Activity</span></button>
    <a className={current === "account" ? "nav-item is-current" : "nav-item"} href="#/account" aria-current={current === "account" ? "page" : undefined}><Icon name="profile" /><span>Profile</span></a>
  </nav>;
}

function Header({ user }) {
  const initial = user?.username?.charAt(0)?.toUpperCase();
  return <header className="topbar">
    <Brand />
    <a className="avatar-button" href="#/account" aria-label={user ? `Open your account (${user.username})` : "Open your account"}>{initial || <Icon name="profile" />}</a>
  </header>;
}

function App() {
  const [route, setRoute] = useState(readRoute);
  const [toast, setToast] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((user) => { if (active) setCurrentUser(user); })
      .catch(() => { if (active) setCurrentUser(null); })
      .finally(() => { if (active) setCheckingSession(false); });
    return () => { active = false; };
  }, []);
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
  return <div className={`app-shell ${route.page === "account" ? "account-page-shell" : ""}`}>
    <Header user={currentUser} />
    {route.page === "account" ? <AccountPage user={currentUser} onUserChange={setCurrentUser} checkingSession={checkingSession} /> : <main><PersistentLibraryPage user={currentUser} checkingSession={checkingSession} notify={notify} /></main>}
    <Navigation current={route.page} notify={notify} />
    <div className={toast ? "toast is-visible" : "toast"} role="status" aria-live="polite">{toast}</div>
  </div>;
}

export default App;
