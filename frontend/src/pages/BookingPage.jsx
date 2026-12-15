import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { createBooking, rememberSlotDetails } from "../api/bookings.js";
import { ErrorMessage } from "../components/Status.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { formatDateTime, formatDuration, formatPrice } from "../utils/format.js";


export default function BookingPage() {
  const { slotId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [booking, setBooking] = useState(null);

  const experience = state?.experience;
  const slot = state?.slot;

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const created = await createBooking(slotId);
      if (slot) rememberSlotDetails({ ...slot, id: Number(slotId) }, experience);
      setBooking(created);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  if (booking) {
    return (
      <div className="auth-page">
        <div className="card auth-card">
          <div className="success-mark" aria-hidden="true">✓</div>
          <h1>You're booked!</h1>
          <p>Booking <strong>#{booking.id}</strong> is <span className="badge badge-confirmed">{booking.status}</span>.</p>
          {experience && (
            <p className="muted">
              {experience.title}, {slot ? formatDateTime(slot.startTime) : `slot #${slotId}`}. Meet at {experience.meetingPoint}.
              Pay the host on the day: {formatPrice(experience.price)}.
            </p>
          )}
          <div className="row">
            <Link className="btn" to="/dashboard">See my bookings</Link>
            <Link className="btn btn-ghost" to="/experiences">Keep exploring</Link>
          </div>
        </div>
      </div>
    );
  }

  const slotFull = error?.status === 409;

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <h1>Confirm your booking</h1>
        {experience ? (
          <dl className="summary">
            <div><dt>Experience</dt><dd>{experience.title}</dd></div>
            <div><dt>When</dt><dd>{slot ? formatDateTime(slot.startTime) : `Slot #${slotId}`} (Baku time)</dd></div>
            <div><dt>Duration</dt><dd>{formatDuration(experience.durationMinutes)}</dd></div>
            <div><dt>Meeting point</dt><dd>{experience.meetingPoint}</dd></div>
            <div><dt>Places</dt><dd>1</dd></div>
            <div><dt>Price</dt><dd>{formatPrice(experience.price)} <span className="small muted">(paid to the host, no online payment)</span></dd></div>
            <div><dt>Name</dt><dd>{user.name}</dd></div>
          </dl>
        ) : (
          <p>You are booking one place on time slot <strong>#{slotId}</strong>.</p>
        )}

        {slotFull ? (
          <div className="alert alert-error" role="alert">
            <strong>This time can't be booked.</strong> {error.message}
            {experience && (
              <div style={{ marginTop: "0.5rem" }}>
                <Link to={`/experiences/${experience.id}`}>Choose another time</Link>
              </div>
            )}
          </div>
        ) : (
          <ErrorMessage error={error} />
        )}

        <div className="row">
          <button className="btn" onClick={confirm} disabled={busy || slotFull}>{busy ? "Booking…" : "Confirm booking"}</button>
          <button className="btn btn-ghost" onClick={() => navigate(-1)}>Back</button>
        </div>
      </div>
    </div>
  );
}