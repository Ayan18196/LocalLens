import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { PASSWORD_MAX, PASSWORD_MIN } from "../api/auth.js";
import Field from "../components/Field.jsx";
import { ErrorMessage } from "../components/Status.jsx";
import { homeFor, useAuth } from "../context/AuthContext.jsx";


export function validateRegistration(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = "Enter your name.";
  else if (form.name.trim().length > 100) errors.name = "Use at most 100 characters.";
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = "Enter a valid email address.";
  if (form.password.length < PASSWORD_MIN) errors.password = `Use at least ${PASSWORD_MIN} characters.`;
  else if (form.password.length > PASSWORD_MAX) errors.password = `Use at most ${PASSWORD_MAX} characters.`;
  if (form.confirm !== form.password) errors.confirm = "Passwords do not match.";
  if (!["customer", "host"].includes(form.role)) errors.role = "Choose an account type.";
  return errors;
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "", role: "customer" });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const next = validateRegistration(form);
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    setApiError(null);
    try {
      const user = await register({ name: form.name.trim(), email: form.email.trim(), password: form.password, role: form.role });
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
        <h1>Create an account</h1>
        <ErrorMessage error={apiError} />
        <form className="form" onSubmit={submit} noValidate>
          <fieldset className="field">
            <legend>I want to</legend>
            <div className="checks">
              <label className="check">
                <input type="radio" name="role" value="customer" checked={form.role === "customer"} onChange={set("role")} />
                Book experiences
              </label>
              <label className="check">
                <input type="radio" name="role" value="host" checked={form.role === "host"} onChange={set("role")} />
                Host experiences
              </label>
            </div>
            {form.role === "host" && (
              <span className="hint">Host accounts are reviewed by an admin before your listings go public.</span>
            )}
          </fieldset>
          <Field label="Full name" autoComplete="name" value={form.name} onChange={set("name")} error={errors.name} />
          <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={set("email")} error={errors.email} />
          <Field
            label="Password" type="password" autoComplete="new-password" value={form.password} onChange={set("password")}
            error={errors.password} hint={`At least ${PASSWORD_MIN} characters. A short sentence works well.`}
          />
          <Field label="Confirm password" type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} error={errors.confirm} />
          <button className="btn" type="submit" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
        </form>
        <p className="small" style={{ marginTop: "1rem" }}>
          Already have an account? <Link to="/login" state={location.state}>Log in</Link>
        </p>
      </div>
    </div>
  );
}