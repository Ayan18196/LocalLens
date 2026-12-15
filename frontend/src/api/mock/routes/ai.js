// Demo version of the AI planning routes (ai_routes.py). It uses the same
// fields and checks, but a simple interest match stands in for Gemini.
import { nextId } from "../db.js";
import { MockError, invalid, ok, positiveInt, requireUser, route } from "../server.js";
import { isPublic } from "../serialize.js";
import { bakuDateKey, isoToLocalInput } from "../../../utils/format.js";

const FIELDS = ["interests", "location", "budget", "startDate", "endDate", "availableHoursPerDay"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Same rules as TripPreferences in ai_schemas.py.
function preferences(body) {
  const errors = [];
  const extra = Object.keys(body).filter((k) => !FIELDS.includes(k));
  extra.forEach((field) => errors.push({ field, message: "Extra inputs are not permitted" }));
  const interests = Array.isArray(body.interests) ? body.interests.map((s) => String(s).trim()) : null;
  if (!interests) errors.push({ field: "interests", message: "Input should be a valid list" });
  else if (interests.length > 20) errors.push({ field: "interests", message: "List should have at most 20 items" });
  else if (interests.some((s) => s.length < 1 || s.length > 80)) errors.push({ field: "interests", message: "Each interest should have 1 to 80 characters" });
  const location = String(body.location ?? "").trim();
  if (location.length < 1 || location.length > 200) errors.push({ field: "location", message: "String should have 1 to 200 characters" });
  const budget = Number(body.budget);
  if (body.budget === undefined || body.budget === null || !(budget >= 0)) errors.push({ field: "budget", message: "Input should be greater than or equal to 0" });
  if (!DATE.test(body.startDate || "")) errors.push({ field: "startDate", message: "Input should be a valid date" });
  if (!DATE.test(body.endDate || "")) errors.push({ field: "endDate", message: "Input should be a valid date" });
  const hours = Number(body.availableHoursPerDay);
  if (!(hours > 0 && hours <= 24)) errors.push({ field: "availableHoursPerDay", message: "Input should be greater than 0 and at most 24" });
  if (!errors.length && body.endDate < body.startDate) errors.push({ field: "body", message: "Value error, End date must be on or after start date." });
  if (errors.length) throw invalid(errors);
  return { interests, location, budget, startDate: body.startDate, endDate: body.endDate, hours };
}

const bakuIso = (iso) => `${isoToLocalInput(iso)}:00+04:00`;
const minutes = (a, b) => (new Date(b) - new Date(a)) / 60000;

function availableSlots(db, prefs) {
  const now = new Date();
  const from = Math.max(now.getTime(), new Date(`${prefs.startDate}T00:00:00+04:00`).getTime());
  const to = new Date(`${prefs.endDate}T23:59:59.999+04:00`).getTime();
  const area = prefs.location.toLowerCase();
  return db.time_slots
    .map((slot) => ({ slot, experience: db.experiences.find((e) => e.id === slot.experience_id) }))
    .filter(({ slot, experience }) =>
      experience && isPublic(db, experience) &&
      experience.location.toLowerCase().includes(area) &&
      Number(experience.price) <= prefs.budget &&
      new Date(slot.start_time).getTime() >= from &&
      new Date(slot.end_time).getTime() <= to &&
      slot.remaining_places > 0 &&
      minutes(slot.start_time, slot.end_time) <= prefs.hours * 60)
    .sort((a, b) => new Date(a.slot.start_time) - new Date(b.slot.start_time) || a.slot.id - b.slot.id);
}


function matches(experience, interests) {
  const text = `${experience.category} ${experience.title} ${experience.description}`.toLowerCase();
  return interests.filter((i) => text.includes(i.toLowerCase()));
}


function minutesByDay(startIso, endIso) {
  const out = {};
  let start = new Date(startIso);
  const end = new Date(endIso);
  while (start < end) {
    const day = bakuDateKey(start.toISOString());
    const next = new Date(new Date(`${day}T00:00:00+04:00`).getTime() + 86400000);
    const stop = next < end ? next : end;
    out[day] = (out[day] || 0) + (stop - start) / 60000;
    start = stop;
  }
  return out;
}


function makePlan(options, prefs) {
  const days = {};
  const used = {};
  let total = 0;
  let previousEnd = null;
  for (const { slot, experience } of options) {
    const price = Number(experience.price);
    if (previousEnd && new Date(slot.start_time) < previousEnd) continue;
    if (total + price > prefs.budget) continue;
    const byDay = minutesByDay(slot.start_time, slot.end_time);
    if (Object.entries(byDay).some(([day, m]) => (used[day] || 0) + m > prefs.hours * 60)) continue;
    Object.entries(byDay).forEach(([day, m]) => { used[day] = (used[day] || 0) + m; });
    const day = bakuDateKey(slot.start_time);
    (days[day] ||= []).push({
      experienceId: experience.id,
      slotId: slot.id,
      startAt: bakuIso(slot.start_time),
      endAt: bakuIso(slot.end_time),
      estimatedCost: price,
    });
    total += price;
    previousEnd = new Date(slot.end_time);
  }
  return {
    days: Object.entries(days).map(([date, activities]) => ({ date, activities })),
    estimatedCost: Math.round(total * 100) / 100,
  };
}

route("POST", "/recommendations", ({ db, user, body }) => {
  requireUser(user);
  const prefs = preferences(body);
  const seen = new Set();
  const data = [];
  for (const { experience } of availableSlots(db, prefs)) {
    if (seen.has(experience.id)) continue;
    seen.add(experience.id);
    const hits = matches(experience, prefs.interests);
    if (prefs.interests.length && !hits.length) continue;
    data.push({
      experienceId: experience.id,
      reason: hits.length
        ? `Matches your interest in ${hits.join(", ")}.`
        : `Has free places in ${experience.location} within your budget.`,
    });
  }
  return ok(data);
});

route("POST", "/itineraries", ({ db, user, body }) => {
  requireUser(user);
  const prefs = preferences(body);
  // The "AI" picks one time for each listing that matches the interests.
  const seen = new Set();
  const chosen = availableSlots(db, prefs).filter(({ experience }) => {
    if (seen.has(experience.id)) return false;
    if (prefs.interests.length && !matches(experience, prefs.interests).length) return false;
    seen.add(experience.id);
    return true;
  });
  const plan = makePlan(chosen, prefs);
  db.itineraries ||= [];
  const itinerary = { id: nextId(db.itineraries), owner_id: user.id, preferences: body, plan, created_at: new Date().toISOString() };
  db.itineraries.push(itinerary);
  return ok({ id: itinerary.id, ...plan }, "OK.", { status: 201 });
});

route("GET", "/itineraries/:id", ({ db, user, params }) => {
  requireUser(user);
  const id = positiveInt(params.id, "id");
  const itinerary = (db.itineraries || []).find((i) => i.id === id && i.owner_id === user.id);
  if (!itinerary) throw new MockError(404, "HTTP_404", "Itinerary not found.");
  return ok({ id: itinerary.id, ...itinerary.plan });
});