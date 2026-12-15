import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getExperience, getExperienceReviews, getExperienceSlots } from "../api/experiences.js";
import ExperienceImage from "../components/ExperienceImage.jsx";
import ReviewList from "../components/ReviewList.jsx";
import SlotPicker from "../components/SlotPicker.jsx";
import Stars from "../components/Stars.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../hooks/useApi.js";
import { categoryLabel, formatDateTime, formatDuration, formatPrice } from "../utils/format.js";
import NotFound from "./NotFound.jsx";


export default function ExperienceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);

  const { data, error, loading, reload } = useApi(async () => {
    const [experience, slots, reviews] = await Promise.all([
      getExperience(id), getExperienceSlots(id), getExperienceReviews(id),
    ]);
    return { experience, slots, reviews };
  }, [id]);

  if (loading) return <Loading label="Loading experience…" />;
  if (error?.status === 404 || error?.status === 400) return <NotFound message="This experience does not exist or is not published." />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;

  const { experience: e, slots, reviews } = data;
 
  const reviewCount = e.reviewCount ?? reviews.length;
  const averageRating = e.averageRating ?? (reviews.length
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : undefined);

  return (
    <article>
      <p className="small"><Link to="/experiences">← All experiences</Link></p>
      <div className="two-col">
        <div className="stack">
          <ExperienceImage experience={e} className="detail-image" />
          <div>
            <div className="row">
              <span className="badge">{categoryLabel(e.category)}</span>
              <Stars value={averageRating} count={reviewCount} />
            </div>
            <h1 style={{ marginTop: "0.75rem" }}>{e.title}</h1>
            <p className="muted">Hosted by <strong>{e.hostName || "a local host"}</strong></p>
          </div>
          <dl className="facts">
            <div><dt>Price</dt><dd>{formatPrice(e.price)} <span className="small muted">per person</span></dd></div>
            <div><dt>Duration</dt><dd>{formatDuration(e.durationMinutes)}</dd></div>
            <div><dt>Language</dt><dd>{e.language}</dd></div>
            <div><dt>Area</dt><dd>{e.location}</dd></div>
            <div className="facts-wide"><dt>Meeting point</dt><dd>{e.meetingPoint}</dd></div>
          </dl>
          <section>
            <h2>About this experience</h2>
            <p className="pre-line">{e.description}</p>
          </section>
          <section>
            <h2>Reviews</h2>
            <ReviewList reviews={reviews} />
          </section>
        </div>

        <aside className="card booking-panel" aria-labelledby="dates-title">
          <h2 id="dates-title">Choose a time</h2>
          <p className="small muted">Times are in Baku time. One booking = one place.</p>
          <SlotPicker slots={slots} selectedId={selected?.id} onSelect={setSelected} />
          <div className="booking-panel-foot">
            {selected ? (
              <p className="small">Selected: <strong>{formatDateTime(selected.startTime)}</strong></p>
            ) : (
              <p className="small muted">Select a time to continue.</p>
            )}
            <button
              className="btn"
              disabled={!selected}
              onClick={() => navigate(`/book/${selected.id}`, { state: { experience: e, slot: selected } })}
            >
              Book · {formatPrice(e.price)}
            </button>
          </div>
        </aside>
      </div>
    </article>
  );
}