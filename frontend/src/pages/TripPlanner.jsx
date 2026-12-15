import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { createItinerary, getItinerary, getRecommendations } from "../api/ai.js";
import Field from "../components/Field.jsx";
import { Empty, ErrorMessage, Loading } from "../components/Status.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { CATEGORIES, bakuDateKey, categoryLabel, formatDate, formatPrice, formatTime } from "../utils/format.js";

const AREAS = ["Icherisheher", "City centre", "Seaside Boulevard", "Yasamal", "Narimanov", "Surakhani"];

function addDays(day, n) {
  return bakuDateKey(new Date(new Date(`${day}T12:00:00+04:00`).getTime() + n * 86400000).toISOString());
}

export function validateTripForm(f, today = bakuDateKey(new Date().toISOString())) {
  const e = {};
  if (f.interests.length > 20) e.interests = "Choose at most 20 interests.";
  else if (f.interests.some((i) => i.trim().length > 80)) e.interests = "Keep each interest under 80 characters.";
  if (!f.location.trim()) e.location = "Enter an area, e.g. Icherisheher.";
  if (f.budget === "" || !(Number(f.budget) >= 0)) e.budget = "Enter your total budget (0 or more).";
  if (!f.startDate) e.startDate = "Choose the first day.";
  if (!f.endDate) e.endDate = "Choose the last day.";
  else if (f.startDate && f.endDate < f.startDate) e.endDate = "The last day can't be before the first.";
  else if (f.endDate < today) e.endDate = "Choose dates from today on.";
  const h = Number(f.hoursPerDay);
  if (!(h > 0 && h <= 24)) e.hoursPerDay = "Enter between 0.5 and 24 hours.";
  return e;
}

// Interests = ticked categories + anything typed, comma separated.
function interestList(ticked, other) {
  const typed = other.split(",").map((s) => s.trim()).filter(Boolean);
  return [...new Set([...ticked, ...typed])];
}

// The backend reports its own field names; show them on the right input.
const BACKEND_FIELDS = { availableHoursPerDay: "hoursPerDay", body: "endDate" };
function formErrors(err) {
  const out = {};
  for (const [field, message] of Object.entries(err.fieldErrors?.() || {})) out[BACKEND_FIELDS[field] || field] = message;
  return out;
}

// FR-11 / FR-12: AI suggestions and a saved day-by-day plan.
export default function TripPlanner() {
  const [params, setParams] = useSearchParams();
  const savedId = params.get("itinerary");
  const today = bakuDateKey(new Date().toISOString());
  const [form, setForm] = useState({ location: "", budget: "100", startDate: today, endDate: addDays(today, 2), hoursPerDay: "6" });
  const [ticked, setTicked] = useState([]);
  const [other, setOther] = useState("");
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null); // { kind: "plan" | "ideas", data }
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null); // "plan" | "ideas" | "load"

  // Open a saved plan from the link (?itinerary=ID).
  useEffect(() => {
    if (!savedId || result?.data?.id === Number(savedId)) return;
    setBusy("load");
    setError(null);
    getItinerary(savedId)
      .then((data) => setResult({ kind: "plan", data }))
      .catch(setError)
      .finally(() => setBusy(null));
  }, [savedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const toggle = (value) => setTicked((t) => (t.includes(value) ? t.filter((x) => x !== value) : [...t, value]));

  async function run(kind) {
    const full = { ...form, interests: interestList(ticked, other) };
    const next = validateTripForm(full, today);
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(kind);
    setError(null);
    setResult(null);
    try {
      if (kind === "plan") {
        const data = await createItinerary(full);
        setResult({ kind, data });
        setParams({ itinerary: String(data.id) });
      } else {
        setResult({ kind, data: await getRecommendations(full) });
        if (savedId) setParams({});
      }
    } catch (err) {
      setError(err);
      setErrors(formErrors(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>AI trip planner</h1>
          <p>Tell us what you like and when you're free. The AI only picks real times that still have places.</p>
        </div>
      </div>

      <form className="card form planner-form" onSubmit={(e) => { e.preventDefault(); run("plan"); }} noValidate>
        <fieldset className={`field interest-field${errors.interests ? " has-error" : ""}`}>
          <legend>What do you enjoy?</legend>
          <div className="interest-chips">
            {CATEGORIES.map((c) => (
              <label key={c.value} className={`chip${ticked.includes(c.value) ? " on" : ""}`}>
                <input type="checkbox" checked={ticked.includes(c.value)} onChange={() => toggle(c.value)} />
                {c.label}
              </label>
            ))}
          </div>
          {errors.interests && <span className="error-text">{errors.interests}</span>}
        </fieldset>
        <Field label="Other interests (optional)" value={other} onChange={(e) => setOther(e.target.value)} placeholder="e.g. music, history, tea" hint="Separate with commas." />
        <div className="form-grid">
          <Field label="Area of Baku" value={form.location} onChange={set("location")} error={errors.location} list="planner-areas" placeholder="e.g. Icherisheher" />
          <Field label="Total budget (AZN)" type="number" min="0" step="1" value={form.budget} onChange={set("budget")} error={errors.budget} />
          <Field label="Hours free per day" type="number" min="0.5" max="24" step="0.5" value={form.hoursPerDay} onChange={set("hoursPerDay")} error={errors.hoursPerDay} />
        </div>
        <datalist id="planner-areas">{AREAS.map((a) => <option key={a} value={a} />)}</datalist>
        <div className="form-grid">
          <Field label="First day" type="date" min={today} value={form.startDate} onChange={set("startDate")} error={errors.startDate} />
          <Field label="Last day" type="date" min={form.startDate || today} value={form.endDate} onChange={set("endDate")} error={errors.endDate} />
        </div>
        <div className="row">
          <button className="btn" type="submit" disabled={!!busy}>{busy === "plan" ? "Planning…" : "Build my itinerary"}</button>
          <button className="btn btn-secondary" type="button" disabled={!!busy} onClick={() => run("ideas")}>
            {busy === "ideas" ? "Thinking…" : "Just suggest experiences"}
          </button>
        </div>
      </form>

      <section className="planner-results" aria-live="polite">
        {busy && <Loading label={busy === "load" ? "Opening your plan…" : "Asking the AI planner… this can take a few seconds."} />}
        {!busy && <ErrorMessage error={error} />}
        {!busy && result?.data.fallback && (
          <p className="alert alert-info">Gemini is unavailable. The planner is using available LocalLens listings.</p>
        )}
        {!busy && result?.kind === "plan" && <Itinerary plan={result.data} />}
        {!busy && result?.kind === "ideas" && <Ideas items={result.data.items} />}
      </section>
    </>
  );
}

function NothingFound() {
  return (
    <Empty title="Nothing fits these choices yet">
      <p>Try another area, more days, a bigger budget or more free hours.</p>
    </Empty>
  );
}

function Itinerary({ plan }) {
  const { user } = useAuth();
  const canBook = user?.role === "customer";
  if (!plan.days.length) return <NothingFound />;
  return (
    <div className="stack">
      <div className="row plan-summary">
        <h2 style={{ margin: 0 }}>Your plan</h2>
        <span className="badge">Plan #{plan.id}</span>
        <span className="spacer" />
        <strong>Estimated total: {formatPrice(plan.estimatedCost)}</strong>
      </div>
      <p className="small muted">
        The plan is saved: bookmark this page to come back to it. It does not reserve places, so book each activity you want.
      </p>
      {plan.days.map((day) => (
        <article key={day.date} className="card plan-day">
          <h3>{formatDate(`${day.date}T12:00:00+04:00`)}</h3>
          <ol className="plan-activities">
            {day.activities.map((a) => {
              const e = a.experience;
              return (
                <li key={a.slotId} className="plan-activity">
                  <span className="plan-time">{formatTime(a.startAt)}–{formatTime(a.endAt)}</span>
                  <div className="plan-what">
                    {e ? <Link to={`/experiences/${e.id}`}>{e.title}</Link> : `Experience #${a.experienceId}`}
                    {e && <div className="small muted">{categoryLabel(e.category)} · {e.location} · meet at {e.meetingPoint}</div>}
                  </div>
                  <span className="plan-cost">{formatPrice(a.estimatedCost)}</span>
                  {canBook && (
                    <Link
                      className="btn btn-sm"
                      to={`/book/${a.slotId}`}
                      state={{ experience: e, slot: { id: a.slotId, startTime: a.startAt, endTime: a.endAt } }}
                    >Book</Link>
                  )}
                </li>
              );
            })}
          </ol>
        </article>
      ))}
      {!canBook && <p className="small muted">Only customer accounts can book places.</p>}
    </div>
  );
}

function Ideas({ items }) {
  if (!items.length) return <NothingFound />;
  return (
    <div className="stack">
      <h2>Suggested for you</h2>
      <div className="grid">
        {items.map(({ experienceId, reason, experience: e }) => (
          <article key={experienceId} className="card idea-card">
            <h3>{e ? e.title : `Experience #${experienceId}`}</h3>
            {e && <p className="small muted">{categoryLabel(e.category)} · {e.location} · {formatPrice(e.price)}</p>}
            <p className="idea-reason">{reason}</p>
            <Link className="btn btn-secondary btn-sm" to={`/experiences/${experienceId}`}>See times</Link>
          </article>
        ))}
      </div>
    </div>
  );
}