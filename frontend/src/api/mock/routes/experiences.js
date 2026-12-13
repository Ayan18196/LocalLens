import { bakuDateKey } from "../../../utils/format.js";
import { invalid, notFound, ok, paginate, positiveInt, route } from "../server.js";
import { experienceOut, isPublic, reviewOut, slotOut } from "../serialize.js";

const CATEGORIES = ["food", "walking", "workshop", "culture"];

function findPublic(db, rawId) {
  const id = positiveInt(rawId, "id");
  const e = db.experiences.find((x) => x.id === id);
  if (!e || !isPublic(db, e)) throw notFound("NOT_FOUND", "Experience not found.");
  return e;
}

route("GET", "/experiences", ({ db, query }) => {
  const { category, language, available_date: date } = query;
  const errors = [];
  if (category && !CATEGORIES.includes(category)) errors.push({ field: "category", message: `Must be one of: ${CATEGORIES.join(", ")}` });
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push({ field: "available_date", message: "Use the format YYYY-MM-DD." });
  const maxPrice = query.max_price === undefined ? undefined : Number(query.max_price);
  if (maxPrice !== undefined && !(maxPrice >= 0)) errors.push({ field: "max_price", message: "Must be 0 or more." });
  if (errors.length) throw invalid(errors);

  const now = new Date();
  let items = db.experiences.filter((e) => isPublic(db, e));
  if (category) items = items.filter((e) => e.category === category);
  if (language) items = items.filter((e) => e.language.toLowerCase() === language.toLowerCase());
  if (maxPrice !== undefined) items = items.filter((e) => Number(e.price) <= maxPrice);
  if (date) {
    items = items.filter((e) => db.time_slots.some((s) =>
      s.experience_id === e.id && new Date(s.start_time) > now && bakuDateKey(s.start_time) === date));
  }
  const page = paginate(items, query, 100);
  return ok(page.items.map((e) => experienceOut(db, e)), "Experiences retrieved.", { meta: page.meta });
});

route("GET", "/experiences/:id", ({ db, params }) => ok(experienceOut(db, findPublic(db, params.id)), "Experience retrieved."));

// Upcoming slots only, earliest first.
route("GET", "/experiences/:id/slots", ({ db, params }) => {
  const e = findPublic(db, params.id);
  const now = new Date();
  const slots = db.time_slots
    .filter((s) => s.experience_id === e.id && new Date(s.start_time) > now)
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
  return ok(slots.map(slotOut), "Slots retrieved.");
});

route("GET", "/experiences/:id/reviews", ({ db, params }) => {
  const e = findPublic(db, params.id);
  const slotIds = new Set(db.time_slots.filter((s) => s.experience_id === e.id).map((s) => s.id));
  const bookingIds = new Set(db.bookings.filter((b) => slotIds.has(b.slot_id)).map((b) => b.id));
  const reviews = db.reviews.filter((r) => bookingIds.has(r.booking_id)).sort((a, b) => b.id - a.id);
  return ok(reviews.map((r) => reviewOut(db, r)), "Reviews retrieved.");
});