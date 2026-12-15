import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { cancelBooking, changeBookingSlot, listBookings, rememberSlotDetails } from "../api/bookings.js";
import { getExperienceSlots } from "../api/experiences.js";
import Dialog from "../components/Dialog.jsx";
import Pagination from "../components/Pagination.jsx";
import ReviewDialog from "../components/ReviewDialog.jsx";
import SlotPicker from "../components/SlotPicker.jsx";
import { Empty, ErrorMessage, Loading } from "../components/Status.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useApi } from "../hooks/useApi.js";
import { formatDateTime } from "../utils/format.js";

const PER_PAGE = 10;


export function bookingPhase(booking, now = new Date()) {
  if (booking.status === "cancelled") return "cancelled";
  if (!booking.slot?.startTime) return "unknown";
  if (booking.slot.endTime && new Date(booking.slot.endTime) <= now) return "completed";
  return "upcoming";
}


export default function CustomerDashboard() {
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [notice, setNotice] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [moving, setMoving] = useState(null);
  const [reviewing, setReviewing] = useState(null);

  const { data, error, loading, reload } = useApi(() => listBookings({ page, perPage: PER_PAGE }), [page]);

  const done = (message) => { setNotice(message); reload(); };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{isAdmin ? "All bookings" : "My bookings"}</h1>
          <p>{isAdmin ? "Every customer booking, newest first." : "Upcoming and past experiences you booked."}</p>
        </div>
        {!isAdmin && <Link className="btn btn-secondary" to="/experiences">Book something new</Link>}
      </div>

      {notice && <div className="alert alert-ok" role="status">{notice}</div>}
      {loading && <Loading label="Loading bookings…" />}
      {!loading && error && <ErrorMessage error={error} onRetry={reload} />}
      {!loading && data && data.items.length === 0 && (
        <Empty title="No bookings yet">
          <p>Find something you like and book a place. No payment is needed online.</p>
          <Link className="btn" to="/experiences">Browse experiences</Link>
        </Empty>
      )}
      {!loading && data && data.items.length > 0 && (
        <>
          <table className="table">
            <thead>
              <tr>
                <th>Experience</th>
                <th>When (Baku)</th>
                {isAdmin && <th>Customer</th>}
                <th>Status</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((b) => {
                const phase = bookingPhase(b);
                return (
                  <tr key={b.id}>
                    <td data-label="Experience">
                      {b.experience ? <Link to={`/experiences/${b.experience.id}`}>{b.experience.title}</Link> : `Time slot #${b.slotId}`}
                      <div className="small muted">Booking #{b.id}</div>
                    </td>
                    <td data-label="When">{b.slot ? formatDateTime(b.slot.startTime) : "-"}</td>
                    {isAdmin && <td data-label="Customer">{b.customerName || `User ${b.ownerId}`}</td>}
                    <td data-label="Status">
                      <span className={`badge badge-${b.status}`}>{b.status}</span>
                      {phase === "completed" && <span className="badge" style={{ marginLeft: 4 }}>completed</span>}
                    </td>
                    <td className="actions">
                      {(phase === "upcoming" || phase === "unknown") && (
                        <>
                          {b.experience?.id && (
                            <button className="btn btn-ghost btn-sm" onClick={() => setMoving(b)}>Change time</button>
                          )}
                          <button className="btn btn-ghost btn-sm" onClick={() => setCancelling(b)}>Cancel</button>
                        </>
                      )}
                      {(phase === "completed" || phase === "unknown") && !isAdmin && !b.reviewed && (
                        <button className="btn btn-secondary btn-sm" onClick={() => setReviewing(b)}>Leave review</button>
                      )}
                      {phase === "completed" && b.reviewed && <span className="small muted">Reviewed ✓</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Pagination page={data.page} perPage={data.perPage} total={data.total} onChange={(p) => setParams({ page: String(p) })} />
        </>
      )}

      {cancelling && (
        <CancelDialog booking={cancelling} onClose={() => setCancelling(null)} onDone={() => { setCancelling(null); done("Booking cancelled. Your place was released."); }} />
      )}
      {reviewing && (
        <ReviewDialog booking={reviewing} onClose={() => setReviewing(null)} onDone={() => { setReviewing(null); done("Thanks! Your review is published."); }} />
      )}
      {moving && (
        <MoveDialog booking={moving} onClose={() => setMoving(null)} onDone={() => { setMoving(null); done("Booking moved to the new time."); }} />
      )}
    </>
  );
}

function CancelDialog({ booking, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function confirm() {
    setBusy(true);
    try { await cancelBooking(booking.id); onDone(); } catch (err) { setError(err); setBusy(false); }
  }
  return (
    <Dialog
      title="Cancel this booking?"
      onClose={onClose}
      actions={<>
        <button className="btn btn-ghost" onClick={onClose}>Keep it</button>
        <button className="btn btn-danger" onClick={confirm} disabled={busy}>{busy ? "Cancelling…" : "Cancel booking"}</button>
      </>}
    >
      <p>{booking.experience?.title || `Slot #${booking.slotId}`}{booking.slot ? `, ${formatDateTime(booking.slot.startTime)}` : ""}</p>
      <p className="muted small">Your place will be released for someone else.</p>
      <ErrorMessage error={error} />
    </Dialog>
  );
}

function MoveDialog({ booking, onClose, onDone }) {
  const slots = useApi(() => getExperienceSlots(booking.experience.id), [booking.experience.id]);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function confirm() {
    setBusy(true);
    try {
      await changeBookingSlot(booking.id, selected.id);
      rememberSlotDetails(selected, booking.experience);
      onDone();
    } catch (err) { setError(err); setBusy(false); slots.reload(); }
  }
  const options = (slots.data || []).filter((s) => s.id !== booking.slotId);
  return (
    <Dialog
      title="Choose a new time"
      onClose={onClose}
      actions={<>
        <button className="btn btn-ghost" onClick={onClose}>Close</button>
        <button className="btn" onClick={confirm} disabled={!selected || busy}>{busy ? "Saving…" : "Move booking"}</button>
      </>}
    >
      <p className="small muted">{booking.experience.title}. Your current place is released only if the move succeeds.</p>
      {slots.loading ? <Loading /> : <SlotPicker slots={options} selectedId={selected?.id} onSelect={setSelected} />}
      <ErrorMessage error={error || slots.error} />
    </Dialog>
  );
}