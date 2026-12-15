import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { USE_FIXTURES } from "../api/client.js";
import { DEMO_PASSWORD, TEAM_DEMO_ACCOUNTS } from "../api/mock/db.js";
import Field from "../components/Field.jsx";
import { ErrorMessage } from "../components/Status.jsx";
import { homeFor, useAuth } from "../context/AuthContext.jsx";

const demoAccounts = [
  { role: "Customer", ...TEAM_DEMO_ACCOUNTS[5] },
  { role: "Host", ...TEAM_DEMO_ACCOUNTS[2] },
  { role: "Admin", ...TEAM_DEMO_ACCOUNTS[1] },
  { role: "Pending host", email: "elvin@locallens.az", password: DEMO_PASSWORD },
];

export default function Login() {
  const { login, sessionExpired, clearExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const next = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = "Enter a valid email address.";
    if (!form.password) next.password = "Enter your password.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    setApiError(null);
    try {
      const user = await login(form.email.trim(), form.password);
      clearExpired();
      navigate(location.state?.from || homeFor(user), { replace: true, state: location.state?.fromState });
    } catch (err) {
      setApiError(err);
      setErrors(err.fieldErrors?.() || {});
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <h1>Log in</h1>
        {sessionExpired && <div className="alert alert-warn">Your session expired. Please log in again.</div>}
        {location.state?.from && !sessionExpired && <div className="alert alert-info">Please log in to continue.</div>}
        <ErrorMessage error={apiError} />
        <form className="form" onSubmit={submit} noValidate>
          <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={set("email")} error={errors.email} />
          <Field label="Password" type="password" autoComplete="current-password" value={form.password} onChange={set("password")} error={errors.password} />
          <button className="btn" type="submit" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
        </form>
        <p className="small" style={{ marginTop: "1rem" }}>
          New to LocalLens? <Link to="/register" state={location.state}>Create an account</Link>
        </p>
        {USE_FIXTURES && (
          <details className="demo-accounts">
            <summary>Demo accounts (demo data mode)</summary>
            <ul className="small">
              {demoAccounts.map(({ role, email, password }) => (
                <li key={role}>{role}: <code>{email}</code> / <code>{password}</code></li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}