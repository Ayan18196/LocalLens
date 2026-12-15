import { useState } from "react";
import { listPendingExperiences, listPendingHosts, setExperienceApproval, setHostApproval } from "../api/admin.js";
import { Empty, ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../hooks/useApi.js";
import { categoryLabel, formatDuration, formatPrice } from "../utils/format.js";


export default function AdminDashboard() {
  const [tab, setTab] = useState("hosts");
  const [notice, setNotice] = useState(null);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Approvals</h1>
          <p>Only approved listings of approved hosts are visible to guests.</p>
        </div>
      </div>
      <div className="tabs" role="tablist">
        <button className="tab" role="tab" aria-selected={tab === "hosts"} onClick={() => { setTab("hosts"); setNotice(null); }}>Hosts waiting</button>
        <button className="tab" role="tab" aria-selected={tab === "experiences"} onClick={() => { setTab("experiences"); setNotice(null); }}>Listings waiting</button>
      </div>
      {notice && <div className="alert alert-ok" role="status">{notice}</div>}
      {tab === "hosts" ? <HostQueue onNotice={setNotice} /> : <ExperienceQueue onNotice={setNotice} />}
    </>
  );
}

function DecisionButtons({ onDecide }) {
  const [busy, setBusy] = useState(false);
  const decide = async (value) => { setBusy(true); try { await onDecide(value); } finally { setBusy(false); } };
  return (
    <div className="row">
      <button className="btn btn-sm" disabled={busy} onClick={() => decide("approved")}>Approve</button>
      <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => decide("rejected")}>Reject</button>
    </div>
  );
}

function HostQueue({ onNotice }) {
  const { data, error, loading, reload } = useApi(() => listPendingHosts(), []);
  const [actionError, setActionError] = useState(null);
  if (loading) return <Loading label="Loading hosts…" />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data.items.length) return <Empty title="No hosts are waiting for approval" />;
  return (
    <>
      <ErrorMessage error={actionError} />
      <table className="table">
        <thead><tr><th>Host</th><th>Email</th><th>Status</th><th><span className="sr-only">Decision</span></th></tr></thead>
        <tbody>
          {data.items.map((h) => (
            <tr key={h.id}>
              <td data-label="Host">{h.name}</td>
              <td data-label="Email">{h.email}</td>
              <td data-label="Status"><span className={`badge badge-${h.approvalStatus}`}>{h.approvalStatus}</span></td>
              <td className="actions">
                <DecisionButtons onDecide={async (value) => {
                  setActionError(null);
                  try { await setHostApproval(h.id, value); onNotice(`${h.name} is now ${value}.`); reload(); } catch (err) { setActionError(err); }
                }} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function ExperienceQueue({ onNotice }) {
  const { data, error, loading, reload } = useApi(() => listPendingExperiences(), []);
  const [actionError, setActionError] = useState(null);
  const [open, setOpen] = useState(null);
  if (loading) return <Loading label="Loading listings…" />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data.items.length) return <Empty title="No listings are waiting for approval" />;
  return (
    <div className="stack">
      <ErrorMessage error={actionError} />
      {data.items.map((e) => (
        <article key={e.id} className="card host-listing">
          <div className="host-listing-head">
            <div>
              <div className="row">
                <h3 style={{ margin: 0 }}>{e.title}</h3>
                <span className={`badge badge-${e.approvalStatus}`}>{e.approvalStatus}</span>
              </div>
              <p className="small muted" style={{ margin: "0.25rem 0 0" }}>
                {e.hostName ? `by ${e.hostName}` : `host #${e.hostId}`} · {categoryLabel(e.category)} · {e.location} · {formatDuration(e.durationMinutes)} · {formatPrice(e.price)}
              </p>
            </div>
            <DecisionButtons onDecide={async (value) => {
              setActionError(null);
              try { await setExperienceApproval(e.id, value); onNotice(`“${e.title}” is now ${value}.`); reload(); } catch (err) { setActionError(err); }
            }} />
          </div>
          <button className="linklike small" aria-expanded={open === e.id} onClick={() => setOpen(open === e.id ? null : e.id)}>
            {open === e.id ? "▾ Hide details" : "▸ Show details"}
          </button>
          {open === e.id && (
            <div className="small">
              <p className="pre-line">{e.description}</p>
              <p><strong>Meeting point:</strong> {e.meetingPoint} · <strong>Language:</strong> {e.language}</p>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}