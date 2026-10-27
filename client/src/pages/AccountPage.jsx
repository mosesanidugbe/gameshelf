import { useEffect, useState } from "react";
import { getCurrentUser, loginAccount, logoutAccount, registerAccount } from "../services/auth.js";

export default function AccountPage() {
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
    getCurrentUser()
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
      const data = mode === "register"
        ? await registerAccount({ email, password })
        : await loginAccount({ email, password });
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
      await logoutAccount();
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

