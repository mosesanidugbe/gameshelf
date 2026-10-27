import { useEffect, useState } from "react";
import { getCurrentUser, loginAccount, logoutAccount, registerAccount, requestEmailVerification, updateUsername, verifyEmail } from "../services/auth.js";

export default function AccountPage({ user, onUserChange, checkingSession }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newUsername, setNewUsername] = useState(null);
  const [recoveryEmail, setRecoveryEmail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const query = window.location.hash.split("?")[1];
    const token = query ? new URLSearchParams(query).get("verify") : null;
    if (!token) return;
    let active = true;
    verifyEmail(token)
      .then(() => {
        if (active) {
          setMessage("Email verified successfully. You can now use it for account recovery.");
          window.history.replaceState(null, "", window.location.pathname + window.location.search + "#/account");
          getCurrentUser().then((currentUser) => { if (active) {
            onUserChange(currentUser);
            setRecoveryEmail(currentUser?.email || "");
          } }).catch(() => {});
        }
      })
      .catch((requestError) => { if (active) setError(requestError.message || "This verification link is invalid or has expired."); });
    return () => { active = false; };
  }, [onUserChange]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (mode === "register" && password !== confirmPassword) {
      setError("Passwords do not match. Please make sure both password fields are identical.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "register") {
        await registerAccount({ username, email, password });
        setMode("login");
        setPassword("");
        setConfirmPassword("");
        setMessage("Account created! Sign in with your username and password.");
      } else {
        const data = await loginAccount({ username, password });
        onUserChange(data.user);
        setNewUsername(data.user.username);
        setRecoveryEmail(data.user.email || "");
        setPassword("");
        setMessage("You're signed in. Welcome to GameShelf!");
      }
    } catch (requestError) {
      setError(requestError.message || "Couldn't connect to GameShelf. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleUsernameUpdate(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const updatedUser = await updateUsername(newUsername);
      onUserChange(updatedUser);
      setNewUsername(updatedUser.username);
      setMessage("Username updated successfully.");
    } catch (requestError) {
      setError(requestError.message || "Couldn't update your username. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRecoveryEmail(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const result = await requestEmailVerification(recoveryEmail);
      setMessage(result.message || "Verification email sent. Check your inbox.");
    } catch (requestError) {
      setError(requestError.message || "Couldn't send the verification email. Please try again.");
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
      onUserChange(null);
      setPassword("");
      setMessage("You've been signed out.");
    } catch (requestError) {
      setError(requestError.message || "Couldn't connect to GameShelf. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const nextUsernameChange = user?.username_changed_at
    ? new Date(new Date(user.username_changed_at).getTime() + 7 * 24 * 60 * 60 * 1000)
    : null;
  const usernameChangeLocked = nextUsernameChange && nextUsernameChange > new Date();

  return <main className="account-page">
    <section className="account-intro" aria-labelledby="account-title">
      <p className="eyebrow"><span className="status-dot" /> YOUR SPACE</p>
      <h1 id="account-title">{user ? "Welcome back" : "Your account"}<span>.</span></h1>
      <p className="welcome-copy">{user ? "Your GameShelf account is ready. Your personal collection will be connected here as we build it out." : "Sign in to your GameShelf account, or create one to get started."}</p>
    </section>

    {checkingSession ? <section className="account-auth-card" aria-live="polite"><p>Checking your session…</p></section> : user ? <>
      <section className="account-profile-card" aria-label="Account profile">
        <div className="account-avatar" aria-hidden="true">{user.username?.charAt(0)?.toUpperCase() || "G"}</div>
        <div className="account-profile-copy"><h2>{user.username}</h2><p>Signed in to GameShelf</p></div>
      </section>
      <section className="account-section" aria-labelledby="details-title">
        <p className="eyebrow">PROFILE</p><h2 id="details-title">Account details</h2>
        <div className="account-detail-list">
          <div className="account-detail"><div className="account-detail-copy"><strong>Username</strong><span>{user.username}</span></div><span className="account-detail-status">Active</span></div>
          <div className="account-detail"><div className="account-detail-copy"><strong>Recovery email</strong><span>{user.email ? (user.email_verified ? user.email : "Verification required") : "No email added"}</span></div><span className="account-detail-status">{user.email_verified ? "Verified" : "Optional"}</span></div>
        </div>
        <form className="account-auth-form" onSubmit={handleUsernameUpdate}>
          <label htmlFor="new-username">Change username</label>
          <input id="new-username" name="username" autoComplete="username" required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" value={newUsername ?? user?.username ?? ""} onChange={(event) => setNewUsername(event.target.value)} disabled={Boolean(usernameChangeLocked) || loading} />
          <p className="account-field-hint">3–20 letters, numbers, or underscores. Usernames are case-insensitive.</p>
          {usernameChangeLocked && <p className="account-field-hint">You can change your username again on {nextUsernameChange.toLocaleString()}.</p>}
          <button className="primary-action account-submit" type="submit" disabled={loading || Boolean(usernameChangeLocked)}>{loading ? "Saving…" : "Save username"}</button>
        </form>
        <form className="account-auth-form" onSubmit={handleRecoveryEmail}>
          <label htmlFor="recovery-email">Add or update recovery email</label>
          <input id="recovery-email" type="email" name="email" autoComplete="email" required maxLength={254} value={recoveryEmail ?? user?.email ?? ""} onChange={(event) => setRecoveryEmail(event.target.value)} placeholder="you@example.com" disabled={loading || Boolean(user.email_verified && user.email)} />
          {user.email_verified && user.email
            ? <p className="account-field-hint">Your recovery email is verified. Changing it will be supported in a future update.</p>
            : <><p className="account-field-hint">We'll send a verification link. The email won't be used for recovery until verified.</p><button className="primary-action account-submit" type="submit" disabled={loading}>{loading ? "Sending…" : "Send verification email"}</button></>}
        </form>
        <p className="account-field-hint">Without a verified recovery email, forgetting your password may mean permanent account loss.</p>
        <button className="primary-action account-submit account-logout" type="button" onClick={handleLogout} disabled={loading}>{loading ? "Please wait…" : "Sign out"}</button>
      </section>
    </> : <section className="account-auth-card" aria-labelledby="auth-form-title">
      <div className="account-auth-tabs" role="tablist" aria-label="Account access">
        <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "is-active" : ""} onClick={() => { setMode("login"); setError(""); setMessage(""); }}>Sign in</button>
        <button type="button" role="tab" aria-selected={mode === "register"} className={mode === "register" ? "is-active" : ""} onClick={() => { setMode("register"); setError(""); setMessage(""); }}>Create account</button>
      </div>
      <h2 id="auth-form-title">{mode === "login" ? "Good to see you again" : "Join GameShelf"}</h2>
      <p className="account-auth-copy">{mode === "login" ? "Pick up where you left off." : "One account for your gaming collection."}</p>
      <form className="account-auth-form" onSubmit={handleSubmit}>
        <label htmlFor="account-username">Username</label>
        <input id="account-username" type="text" name="username" autoComplete="username" required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Choose a username" />
        {mode === "register" && <>
          <label htmlFor="account-email">Email address <span className="optional-label">(optional)</span></label>
          <input id="account-email" type="email" name="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
          <p className="account-field-hint">Add an email to enable account recovery after it has been verified.</p>
        </>}
        <label htmlFor="account-password">Password</label>
        <input id="account-password" type={showPassword ? "text" : "password"} name="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 8 : 1} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === "register" ? "At least 8 characters" : "Your password"} />
        {mode === "register" && <p className="account-field-hint">Use at least 8 characters.</p>}
        {mode === "register" && <>
          <label htmlFor="account-confirm-password">Confirm password</label>
          <input id="account-confirm-password" type={showPassword ? "text" : "password"} name="confirmPassword" autoComplete="new-password" required minLength={8} maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter your password again" />
        </>}
        <label className="account-show-password"><input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} /> Show password</label>
        {error && <p className="account-feedback is-error" role="alert">{error}</p>}
        {message && <p className="account-feedback is-success" role="status">{message}</p>}
        <button className="primary-action account-submit" type="submit" disabled={loading}>{loading ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
      </form>
    </section>}
    {user && message && <p className="account-feedback is-success" role="status">{message}</p>}
    {user && error && <p className="account-feedback is-error" role="alert">{error}</p>}
    <p className="account-note"><strong>Your shelf, wherever you play.</strong> Your library is still using preview data for now; we'll connect personal game collections in a later step.</p>
  </main>;
}
