import { Link } from "react-router-dom";
import { categoryLabel, formatDuration, formatPrice } from "../utils/format.js";
import ExperienceImage from "./ExperienceImage.jsx";
import Stars from "./Stars.jsx";

export default function ExperienceCard({ experience }) {
  const e = experience;
  return (
    <article className="exp-card">
      <Link to={`/experiences/${e.id}`} className="exp-card-link" aria-label={e.title}>
        <ExperienceImage experience={e} />
      </Link>
      <div className="exp-card-body">
        <div className="exp-card-meta">
          <span className="badge">{categoryLabel(e.category)}</span>
          <span className="small muted">{e.language}</span>
        </div>
        <h3><Link to={`/experiences/${e.id}`}>{e.title}</Link></h3>
        <p className="small muted">{e.location} · {formatDuration(e.durationMinutes)}</p>
        <div className="exp-card-foot">
          <Stars value={e.averageRating} count={e.reviewCount} />
          <strong className="price">{formatPrice(e.price)}</strong>
        </div>
      </div>
    </article>
  );
}