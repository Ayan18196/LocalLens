import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMe } from "../api/auth.js";
import { createExperience, deleteExperience, listHostBookings, listHostExperiences, updateExperience } from "../api/host.js";
import Dialog from "../components/Dialog.jsx";
import ExperienceForm from "../components/ExperienceForm.jsx";
import Pagination from "../components/Pagination.jsx";
import SlotManager from "../components/SlotManager.jsx";
import { Empty, ErrorMessage, Loading } from "../components/Status.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useApi } from "../hooks/useApi.js";
import { categoryLabel, formatDateTime, formatDuration, formatPrice } from "../utils/format.js";


export default function HostDashboard() {
  const { user, updateUser } = useAuth();
  const [tab, setTab] = useState("listings");

  
  useEffect(() => { getMe().then(updateUser).catch(() => {}); }, [updateUser]);
  const approved = user.approvalStatus === "approved";

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Host dashboard</h1>
          <p>Manage your listings, their times and the guests who booked.</p>
        </div>
      </div>
      {!approved && (
        <div className="alert alert-warn">
          Your host account is <strong>{user.approvalStatus}</strong>. An admin must approve it before you can add
          listings, times and see bookings here.
        </div>
      )}
      {approved && (<>
      <div className="tabs" role="tablist">
        <button className="tab" role="tab" aria-selected={tab === "listings"} onClick={() => setTab("listings")}>My listings</button>
        <button className="tab" role="tab" aria-selected={tab === "bookings"} onClick={() => setTab("bookings")}>Upcoming bookings</button>
      </div>
      {tab === "listings" ? <Listings /> : <HostBookings />}
      </>)}
    </>
  );
}

function Listings() {
  const { data, error, loading, reload } = useApi(() => listHostExperiences(), []);
  const [mode, setMode] = useState(null); // null | "new" | experience being edited
  const [openSlots, setOpenSlots] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState(null);

  const changed = (message) => { setNotice(message); reload(); };

  if (mode) {
    const editing = mode !== "new";
    return (
      <div className="card form-card">
        <h2>{editing ? `Edit “${mode.title}”` : "New listing"}</h2>
        {!editing && <p className="small muted">New listings are reviewed by an admin before they are published.</p>}
        <ExperienceForm
          initial={editing ? mode : null}
          submitLabel={editing ? "Save changes" : "Submit for review"}
          onCancel={() => setMode(null)}
          onSubmit={async (form) => {
            if (editing) await updateExperience(mode.id, form);
            else await createExperience(form);
            setMode(null);
            changed(editing
              ? "Listing updated. It goes back to admin review before it is public again."
              : "Listing submitted. It will be public once an admin approves it.");
          }}
        />
      </div>
    );
  }

  return (
    <>
      <div className="row" style={{ marginBottom: "1rem" }}>
        <span className="spacer" />
        <button className="btn" onClick={() => setMode("new")}>+ New listing</button>
      </div>
      {notice && <div className="alert alert-ok" role="status">{notice}</div>}
      {loading && <Loading label="Loading your listings…" />}
      {!loading && error && <ErrorMessage error={error} onRetry={reload} />}
      {!loading && data?.length === 0 && (
        <Empty title="No listings yet"><p>Create your first experience to start welcoming guests.</p></Empty>
      )}
      {!loading && data?.length > 0 && (
        <div className="stack">
          {data.map((e) => (
            <article key={e.id} className="card host-listing">
              <div className="host-listing-head">
                <div>
                  <div className="row">
                    <h3 style={{ margin: 0 }}>{e.title}</h3>
                    <span className={`badge badge-${e.approvalStatus}`}>{e.approvalStatus}</span>
                  </div>
                  <p className="small muted" style={{ margin: "0.25rem 0 0" }}>
                    {categoryLabel(e.category)} · {e.location} · {formatDuration(e.durationMinutes)} · {formatPrice(e.price)} · {e.language}
                  </p>
                </div>
                <div className="row">
                  {e.approvalStatus === "approved" && <Link className="btn btn-ghost btn-sm" to={`/experiences/${e.id}`}>View public page</Link>}
                  <button className="btn btn-ghost btn-sm" onClick={() => setMode(e)}>Edit</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setDeleting(e)}>Delete</button>
                </div>
              </div>
              <button className="linklike small" aria-expanded={openSlots === e.id} onClick={() => setOpenSlots(openSlots === e.id ? null : e.id)}>
                {openSlots === e.id ? "▾ Hide times" : `▸ Manage times (${e.slots ? e.slots.filter((s) => new Date(s.startTime) > new Date()).length : 0} upcoming)`}
              </button>
              {openSlots === e.id && <SlotManager experience={e} onChanged={changed} />}
            </article>
          ))}
        </div>
      )}
      {deleting && (
        <DeleteDialog experience={deleting} onClose={() => setDeleting(null)} onDone={() => { setDeleting(null); changed("Listing deleted."); }} />
      )}
    </>
  );
}

function DeleteDialog({ experience, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  return (
    <Dialog
      title="Delete this listing?"
      onClose={onClose}
      actions={<>
        <button className="btn btn-ghost" onClick={onClose}>Keep it</button>
        <button className="btn btn-danger" disabled={busy} onClick={async () => {
          setBusy(true);
          try { await deleteExperience(experience.id); onDone(); } catch (err) { setError(err); setBusy(false); }
        }}>{busy ? "Deleting…" : "Delete"}</button>
      </>}
    >
      <p>“{experience.title}” and its times will be removed. Listings with bookings cannot be deleted.</p>
      <ErrorMessage error={error} />
    </Dialog>
  );
}

function HostBookings() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi(() => listHostBookings({ page, perPage: 10 }), [page]);
  if (loading) return <Loading label="Loading bookings…" />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data.items.length) return <Empty title="No upcoming bookings"><p>When guests book your experiences they appear here.</p></Empty>;
  return (
    <>
      <table className="table">
        <thead><tr><th>When (Baku)</th><th>Experience</th><th>Guest</th><th>Booking</th></tr></thead>
        <tbody>
          {data.items.map((b) => (
            <tr key={b.id}>
              <td data-label="When">{b.slot ? formatDateTime(b.slot.startTime) : `Slot #${b.slotId}`}</td>
              <td data-label="Experience">{b.experience?.title || "-"}</td>
              <td data-label="Guest">{b.customerName || `Customer #${b.ownerId}`}</td>
              <td data-label="Booking">#{b.id} <span className={`badge badge-${b.status}`}>{b.status}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination page={data.page} perPage={data.perPage} total={data.total} onChange={setPage} />
    </>
  );
}