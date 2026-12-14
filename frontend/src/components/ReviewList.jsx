import { formatDate } from "../utils/format.js";
import Stars from "./Stars.jsx";

export default function ReviewList({ reviews }) {
  if (!reviews.length) return <p className="muted">No reviews yet. Be the first after your visit.</p>;
  return (
    <ul className="review-list">
      {reviews.map((r) => (
        <li key={r.id} className="review">
          <div className="row">
            <Stars value={r.rating} />
            <span className="small muted">{r.authorName || "Guest"} · {formatDate(r.createdAt)}</span>
          </div>
          {r.comment && <p>{r.comment}</p>}
        </li>
      ))}
    </ul>
  );
}