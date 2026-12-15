import { useState } from "react";
import { createReview } from "../api/reviews.js";
import Dialog from "./Dialog.jsx";
import { ErrorMessage } from "./Status.jsx";


export default function ReviewDialog({ booking, onClose, onDone }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!rating) { setError({ message: "Choose a rating from 1 to 5 stars." }); return; }
    setBusy(true);
    setError(null);
    try {
      await createReview({ bookingId: booking.id, rating, comment });
      onDone();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Leave a review"
      onClose={onClose}
      actions={<>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn" onClick={submit} disabled={busy}>{busy ? "Sending…" : "Post review"}</button>
      </>}
    >
      <p className="muted small">{booking.experience?.title || `Booking #${booking.id}`}</p>
      <div className="star-input" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            className={n <= rating ? "on" : ""}
            onClick={() => setRating(n)}
          >★</button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="review-comment">Comment (optional)</label>
        <textarea id="review-comment" maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What did you enjoy?" />
      </div>
      <ErrorMessage error={error} />
    </Dialog>
  );
}