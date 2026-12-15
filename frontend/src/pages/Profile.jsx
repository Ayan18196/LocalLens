import { useEffect, useState } from "react";
import { getMe, updateMe } from "../api/auth.js";
import Field from "../components/Field.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useAuth } from "../context/AuthContext.jsx";


export default function Profile() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user.name || "");
  const [loading, setLoading] = useState(true);
  const [nameError, setNameError] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    getMe()
      .then((me) => { if (active) { updateUser(me); setName(me.name); } })
      .catch((err) => { if (active) setApiError(err); })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [updateUser]);

  async function submit(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) { setNameError("Enter your name."); return; }
    if (trimmed.length > 100) { setNameError("Use at most 100 characters."); return; }
    setNameError(null);
    setBusy(true);
    setApiError(null);
    try {
      const me = await updateMe({ name: trimmed });
      updateUser(me);
      setSaved(true);
    } catch (err) {
      setApiError(err);
      setNameError(err.fieldErrors?.().name || null);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading label="Loading profile…" />;

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <h1>My profile</h1>
        <p className="row">
          <span className="badge">{user.role}</span>
          {user.role === "host" && <span className={`badge badge-${user.approvalStatus}`}>{user.approvalStatus}</span>}
        </p>
        {user.role === "host" && user.approvalStatus === "pending" && (
          <div className="alert alert-warn">Your host account is waiting for admin approval. After approval you can add listings.</div>
        )}
        {user.role === "host" && user.approvalStatus === "rejected" && (
          <div className="alert alert-error">Your host account was not approved. Contact the LocalLens team for details.</div>
        )}
        {saved && <div className="alert alert-ok" role="status">Profile saved.</div>}
        <ErrorMessage error={apiError} />
        <form className="form" onSubmit={submit} noValidate>
          <Field label="Full name" value={name} onChange={(e) => { setSaved(false); setName(e.target.value); }} error={nameError} autoComplete="name" />
          <Field label="Email" type="email" value={user.email || ""} readOnly hint="Email cannot be changed." />
          <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
        </form>
      </div>
    </div>
  );
}