import { nextId } from "../db.js";
import { conflict, forbidden, notFound, ok, paginate, positiveInt, requireRole, requireUser, route } from "../server.js";
import { experienceOut, slotOut } from "../serialize.js";

export function bookingOut(db, b) {
  const slot = db.time_slots.find((s) => s.id === b.slot_id);
  const experience = slot && db.experiences.find((e) => e.id === slot.experience_id);
  const customer = db.users.find((u) => u.id === b.customer_id);
  return {
    id: b.id,
    slotId: b.slot_id,
    ownerId: b.customer_id,
    customerName: customer?.name,
    status: b.status,
    createdAt: b.created_at,
    slot: slot ? slotOut(slot) : null,
    experience: experience ? experienceOut(db, experience) : null,
    reviewed: db.reviews.some((r) => r.booking_id === b.id),
  };
}

function findBooking(db, user, rawId) {
  const id = positiveInt(rawId, "id");
  const booking = db.bookings.find((b) => b.id === id);
  if (!booking) throw notFound("BOOKING_NOT_FOUND", "Booking not found.");
  if (user.role !== "admin" && booking.customer_id !== user.id) {
    throw forbidden("BOOKING_FORBIDDEN", "You can access only your own bookings.");
  }
  return booking;
}

function bookableSlot(db, slotId) {
  const slot = db.time_slots.find((s) => s.id === slotId);
  if (!slot) throw notFound("NOT_FOUND", "Time slot not found.");
  if (new Date(slot.start_time) <= new Date()) throw conflict("CONFLICT", "This time has already started.");
  if (slot.remaining_places <= 0) throw conflict("SLOT_FULL", "No places are available.");
  return slot;
}

route("GET", "/bookings", ({ db, user, query }) => {
  requireUser(user);
  const visible = (user.role === "admin" ? db.bookings : db.bookings.filter((b) => b.customer_id === user.id))
    .slice()
    .sort((a, b) => b.id - a.id);
  const page = paginate(visible, query);
  return ok(page.items.map((b) => bookingOut(db, b)), "Bookings retrieved.", { meta: page.meta });
});

route("GET", "/bookings/:id", ({ db, user, params }) => {
  requireUser(user);
  return ok(bookingOut(db, findBooking(db, user, params.id)), "Booking retrieved.");
});

route("POST", "/bookings", ({ db, user, body }) => {
  requireRole(user, "customer");
  const slotId = positiveInt(body.slotId, "slotId");
  const slot = bookableSlot(db, slotId);
  if (db.bookings.some((b) => b.slot_id === slotId && b.customer_id === user.id && b.status === "confirmed")) {
    throw conflict("CONFLICT", "You already have a booking for this time.");
  }
  slot.remaining_places -= 1;
  const booking = { id: nextId(db.bookings), customer_id: user.id, slot_id: slotId, status: "confirmed", created_at: new Date().toISOString() };
  db.bookings.push(booking);
  return ok(bookingOut(db, booking), "Booking created.", { status: 201 });
});

route("PUT", "/bookings/:id", ({ db, user, params, body }) => {
  requireUser(user);
  const booking = findBooking(db, user, params.id);
  const slotId = positiveInt(body.slotId, "slotId");
  if (booking.status !== "confirmed") throw conflict("CONFLICT", "Cancelled bookings cannot be changed.");
  if (slotId === booking.slot_id) return ok(bookingOut(db, booking), "Booking updated.");
  const next = bookableSlot(db, slotId);
  const prev = db.time_slots.find((s) => s.id === booking.slot_id);
  next.remaining_places -= 1;
  if (prev) prev.remaining_places = Math.min(prev.capacity, prev.remaining_places + 1);
  booking.slot_id = slotId;
  return ok(bookingOut(db, booking), "Booking updated.");
});

route("DELETE", "/bookings/:id", ({ db, user, params }) => {
  requireUser(user);
  const booking = findBooking(db, user, params.id);
  if (booking.status === "confirmed") {
    booking.status = "cancelled";
    const slot = db.time_slots.find((s) => s.id === booking.slot_id);
    if (slot) slot.remaining_places = Math.min(slot.capacity, slot.remaining_places + 1);
  }
  return ok(null, "Booking deleted.");
});