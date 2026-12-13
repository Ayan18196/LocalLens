export function userOut(u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, approvalStatus: u.approval_status };
}

export function isPublic(db, e) {
  const host = db.users.find((u) => u.id === e.host_id);
  return e.approval_status === "approved" && host?.approval_status === "approved";
}

function reviewsFor(db, experienceId) {
  const slotIds = new Set(db.time_slots.filter((s) => s.experience_id === experienceId).map((s) => s.id));
  const bookingIds = new Set(db.bookings.filter((b) => slotIds.has(b.slot_id)).map((b) => b.id));
  return db.reviews.filter((r) => bookingIds.has(r.booking_id));
}

export function experienceOut(db, e) {
  const host = db.users.find((u) => u.id === e.host_id);
  const reviews = reviewsFor(db, e.id);
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : null;
  return {
    id: e.id,
    hostId: e.host_id,
    hostName: host?.name,
    title: e.title,
    description: e.description,
    category: e.category,
    location: e.location,
    meetingPoint: e.meeting_point,
    price: e.price,
    durationMinutes: e.duration_minutes,
    language: e.language,
    imageUrl: e.image_url,
    approvalStatus: e.approval_status,
    createdAt: e.created_at,
    averageRating: avg === null ? null : Math.round(avg * 10) / 10,
    reviewCount: reviews.length,
  };
}

export function slotOut(s) {
  return {
    id: s.id,
    experienceId: s.experience_id,
    startTime: s.start_time,
    endTime: s.end_time,
    capacity: s.capacity,
    remainingPlaces: s.remaining_places,
  };
}

export function reviewOut(db, r) {
  const booking = db.bookings.find((b) => b.id === r.booking_id);
  const author = db.users.find((u) => u.id === booking?.customer_id);
  return { id: r.id, bookingId: r.booking_id, rating: r.rating, comment: r.comment, authorName: author?.name, createdAt: r.created_at };
}