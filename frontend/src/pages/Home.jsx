import { Link } from "react-router-dom";
import { listExperiences } from "../api/experiences.js";
import ExperienceCard from "../components/ExperienceCard.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../hooks/useApi.js";
import { CATEGORIES } from "../utils/format.js";

const CATEGORY_TEXT = {
  food: "Cooking classes and tastings",
  walking: "Old City lanes and seaside walks",
  workshop: "Carpets, pottery and crafts",
  culture: "Music, history and traditions",
};

export default function Home() {
  const featured = useApi(() => listExperiences({ page: 1, perPage: 3 }), []);

  return (
    <>
      <section className="hero">
        <div>
          <p className="eyebrow">Local experiences · Baku</p>
          <h1>See Baku through the eyes of the people who live here.</h1>
          <p className="hero-lead">
            Book walking tours, cooking classes, craft workshops and cultural evenings
            with local hosts, or let our AI planner build your day.
          </p>
          <div className="row">
            <Link className="btn btn-accent" to="/experiences">Browse experiences</Link>
            <Link className="btn btn-secondary hero-secondary" to="/planner">Plan my day with AI</Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="cat-title" className="section">
        <h2 id="cat-title">Explore by category</h2>
        <div className="category-grid">
          {CATEGORIES.map((c) => (
            <Link key={c.value} to={`/experiences?category=${c.value}`} className={`category-tile exp-art-${c.value}`}>
              <strong>{c.label}</strong>
              <span>{CATEGORY_TEXT[c.value]}</span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="featured-title" className="section">
        <div className="page-head">
          <h2 id="featured-title">Popular right now</h2>
          <Link to="/experiences">See all →</Link>
        </div>
        {featured.loading && <Loading />}
        {featured.error && <ErrorMessage error={featured.error} onRetry={featured.reload} />}
        {featured.data && (
          <div className="grid">
            {featured.data.items.map((e) => <ExperienceCard key={e.id} experience={e} />)}
          </div>
        )}
      </section>
    </>
  );
}