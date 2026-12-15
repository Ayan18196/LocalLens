import { nextId } from "../db.js";
import { MockError, conflict, forbidden, invalid, notFound, ok, positiveInt, requireRole, requireUser, route } from "../server.js";
import { experienceOut, reviewOut, slotOut } from "../serialize.js";

const EXPERIENCE_FIELDS = ["title", "description", "category", "location", "meeting_point", "price", "duration_minutes", "language", "image_url"];


class MockErrorLike extends MockError {
  constructor(status, message) { super(status, `HTTP_${status}`, message); }
}


function approvedHost(user) {
  requireRole(user, "host");
  if (user.approval_status !== "approved") throw forbidden("HTTP_403", "Only approved hosts can manage experiences");
  return user;
}

function rejectExtraFields(body, allowed) {
  const extra = Object.keys(body).filter((k) => !allowed.includes(k));
  if (extra.length) throw invalid(extra.map((field) => ({ field, message: "Extra inputs are not permitted" })));
}

function validateExperience(body) {
  rejectExtraFields(body, EXPERIENCE_FIELDS);
  const e = [];
  const text = (key, min, max) => {
    const v = String(body[key] ?? "").trim();
    if (v.length < min) e.push({ field: key, message: `String should have at least ${min} characters` });
    else if (max && v.length > max) e.push({ field: key, message: `String should have at most ${max} characters` });
    return v;
  };
  const row = {
    title: text("title", 3, 150),
    description: text("description", 10),
    category: text("category", 1, 50),
    location: text("location", 1, 200),
    meeting_point: text("meeting_point", 1, 200),
    language: text("language", 1, 50),
    price: Number(body.price),
    duration_minutes: Number(body.duration_minutes),
    image_url: body.image_url ? String(body.image_url).trim() : null,
  };
  if (!(row.price >= 0)) e.push({ field: "price", message: "Input should be greater than or equal to 0" });
  if (!(Number.isInteger(row.duration_minutes) && row.duration_minutes > 0)) e.push({ field: "duration_minutes", message: "Input should be greater than 0" });
  if (e.length) throw invalid(e);
  row.price = row.price.toFixed(2);
  return row;
}

function ownExperience(db, user, rawId) {
  const id = positiveInt(rawId, "id");
  const exp = db.experiences.find((x) => x.id === id);
  if (!exp) throw notFound("HTTP_404", "Experience not found");
  if (exp.host_id !== user.id) throw forbidden("HTTP_403", "You can manage only your own experiences");
  return exp;
}


function validateSlot(body, booked = 0) {
  rejectExtraFields(body, ["start_time", "end_time", "capacity"]);
  const hasZone = (v) => /([+-]\d{2}:\d{2}|Z)$/.test(String(v || ""));
  const start = new Date(body.start_time);
  const end = new Date(body.end_time);
  const capacity = Number(body.capacity);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw invalid([{ field: "start_time", message: "Input should be a valid datetime" }]);
  if (!hasZone(body.start_time) || !hasZone(body.end_time)) throw new MockErrorLike(400, "Timezone is required");
  if (end <= start) throw new MockErrorLike(400, "End time must be after start time");
  if (start <= new Date()) throw new MockErrorLike(400, "Start time must be in the future");
  if (!(Number.isInteger(capacity) && capacity > 0)) throw invalid([{ field: "capacity", message: "Input should be greater than 0" }]);
  if (capacity < booked) throw new MockErrorLike(400, "Capacity cannot be less than booked places");
  return { start_time: start.toISOString(), end_time: end.toISOString(), capacity };
}

route("GET", "/host/experiences", ({ db, user }) => {
  approvedHost(user);
  const own = db.experiences.filter((e) => e.host_id === user.id);
  return ok(own.map((e) => experienceOut(db, e)), "Host experiences retrieved");
});

route("GET", "/host/slots", ({ db, user }) => {
  approvedHost(user);
  const ownIds = new Set(db.experiences.filter((e) => e.host_id === user.id).map((e) => e.id));
  const slots = db.time_slots
    .filter((s) => ownIds.has(s.experience_id))
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
  return ok(slots.map(slotOut), "Host time slots retrieved");
});


route("GET", "/host/bookings", ({ db, user }) => {
  approvedHost(user);
  const now = new Date();
  const rows = [];
  for (const b of db.bookings) {
    const slot = db.time_slots.find((s) => s.id === b.slot_id);
    const exp = slot && db.experiences.find((e) => e.id === slot.experience_id);
    if (!slot || !exp || exp.host_id !== user.id || b.status !== "confirmed" || new Date(slot.start_time) <= now) continue;
    rows.push({
      id: b.id, customer_id: b.customer_id, experience_id: exp.id, experience_title: exp.title,
      slot_id: slot.id, start_time: slot.start_time, end_time: slot.end_time, status: b.status,
    });
  }
  rows.sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
  return ok(rows, "Host bookings retrieved");
});

route("POST", "/experiences", ({ db, user, body }) => {
  approvedHost(user);
  const row = { id: nextId(db.experiences), host_id: user.id, ...validateExperience(body), approval_status: "pending", created_at: new Date().toISOString() };
  db.experiences.push(row);
  return ok(experienceOut(db, row), "Experience created successfully", { status: 201 });
});


route("PUT", "/experiences/:id", ({ db, user, params, body }) => {
  approvedHost(user);
  const exp = ownExperience(db, user, params.id);
  Object.assign(exp, validateExperience(body), { approval_status: "pending" });
  return ok(experienceOut(db, exp), "Experience updated successfully");
});

route("DELETE", "/experiences/:id", ({ db, user, params }) => {
  approvedHost(user);
  const exp = ownExperience(db, user, params.id);
  const slotIds = new Set(db.time_slots.filter((s) => s.experience_id === exp.id).map((s) => s.id));
  if (db.bookings.some((b) => slotIds.has(b.slot_id))) throw conflict("HTTP_409", "Experience has related records and cannot be deleted");
  db.time_slots = db.time_slots.filter((s) => s.experience_id !== exp.id);
  db.experiences = db.experiences.filter((e) => e.id !== exp.id);
  return ok(null, "Experience deleted successfully");
});

route("POST", "/experiences/:id/slots", ({ db, user, params, body }) => {
  approvedHost(user);
  const exp = ownExperience(db, user, params.id);
  const v = validateSlot(body);
  const slot = { id: nextId(db.time_slots), experience_id: exp.id, ...v, remaining_places: v.capacity };
  db.time_slots.push(slot);
  return ok(slotOut(slot), "Time slot created successfully", { status: 201 });
});

function ownSlot(db, user, rawId) {
  const id = positiveInt(rawId, "id");
  const slot = db.time_slots.find((s) => s.id === id);
  if (!slot) throw notFound("HTTP_404", "Time slot not found");
  ownExperience(db, user, slot.experience_id);
  return slot;
}

route("PUT", "/slots/:id", ({ db, user, params, body }) => {
  approvedHost(user);
  const slot = ownSlot(db, user, params.id);
  const booked = slot.capacity - slot.remaining_places;
  const v = validateSlot(body, booked);
  const sameTimes = v.start_time === new Date(slot.start_time).toISOString() && v.end_time === new Date(slot.end_time).toISOString();
  if (booked > 0 && !sameTimes) throw conflict("HTTP_409", "Cannot change dates of a booked slot");
  Object.assign(slot, v, { remaining_places: v.capacity - booked });
  return ok(slotOut(slot), "Time slot updated successfully");
});

route("DELETE", "/slots/:id", ({ db, user, params }) => {
  approvedHost(user);
  const slot = ownSlot(db, user, params.id);
  if (db.bookings.some((b) => b.slot_id === slot.id)) throw conflict("HTTP_409", "Time slot has bookings and cannot be deleted");
  db.time_slots = db.time_slots.filter((s) => s.id !== slot.id);
  return ok(null, "Time slot deleted successfully");
});


route("POST", "/reviews", ({ db, user, body }) => {
  requireUser(user);
  if (user.role !== "customer") throw forbidden("HTTP_403", "Only customers can write reviews");
  rejectExtraFields(body, ["booking_id", "rating", "comment"]);
  const bookingId = positiveInt(body.booking_id, "booking_id");
  const rating = Number(body.rating);
  if (!(Number.isInteger(rating) && rating >= 1 && rating <= 5)) throw invalid([{ field: "rating", message: "Input should be between 1 and 5" }]);
  const comment = body.comment == null ? null : String(body.comment).slice(0, 2000);
  const booking = db.bookings.find((b) => b.id === bookingId);
  if (!booking) throw notFound("HTTP_404", "Booking not found");
  if (booking.customer_id !== user.id) throw forbidden("HTTP_403", "You can review only your own bookings");
  if (booking.status !== "confirmed") throw new MockErrorLike(400, "Only confirmed bookings can be reviewed");
  const slot = db.time_slots.find((s) => s.id === booking.slot_id);
  if (!slot) throw notFound("HTTP_404", "Time slot not found");
  if (new Date(slot.end_time) > new Date()) throw new MockErrorLike(400, "The experience has not ended yet");
  if (db.reviews.some((r) => r.booking_id === bookingId)) throw conflict("HTTP_409", "You already reviewed this booking");
  const review = { id: nextId(db.reviews), booking_id: bookingId, rating, comment, created_at: new Date().toISOString() };
  db.reviews.push(review);
  return ok(reviewOut(db, review), "Review created successfully", { status: 201 });
});