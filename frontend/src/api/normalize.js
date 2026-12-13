// Turns API objects into the shape the UI uses.

function pick(raw, ...keys) {
  for (const key of keys) if (raw?.[key] !== undefined && raw[key] !== null) return raw[key];
  return undefined;
}

const num = (v) => (v === undefined || v === "" ? undefined : Number(v));

export function normalizeUser(raw) {
  if (!raw) return null;
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    role: raw.role,
    approvalStatus: pick(raw, "approvalStatus", "approval_status"),
    createdAt: pick(raw, "createdAt", "created_at"),
  };
}

export function normalizeExperience(raw) {
  if (!raw) return null;
  const host = raw.host || {};
  return {
    id: raw.id,
    hostId: pick(raw, "hostId", "host_id") ?? host.id,
    hostName: pick(raw, "hostName", "host_name") ?? host.name,
    title: raw.title,
    description: raw.description,
    category: raw.category,
    location: raw.location,
    meetingPoint: pick(raw, "meetingPoint", "meeting_point"),
    price: num(raw.price),
    durationMinutes: num(pick(raw, "durationMinutes", "duration_minutes")),
    language: raw.language,
    imageUrl: pick(raw, "imageUrl", "image_url"),
    approvalStatus: pick(raw, "approvalStatus", "approval_status"),
    createdAt: pick(raw, "createdAt", "created_at"),
    averageRating: num(pick(raw, "averageRating", "average_rating")),
    reviewCount: num(pick(raw, "reviewCount", "review_count")),
  };
}

export function normalizeSlot(raw) {
  if (!raw) return null;
  return {
    id: raw.id,
    experienceId: pick(raw, "experienceId", "experience_id"),
    startTime: pick(raw, "startTime", "start_time"),
    endTime: pick(raw, "endTime", "end_time"),
    capacity: num(raw.capacity),
    remainingPlaces: num(pick(raw, "remainingPlaces", "remaining_places")),
  };
}

export function normalizeBooking(raw) {
  if (!raw) return null;
  return {
    id: raw.id,
    slotId: pick(raw, "slotId", "slot_id"),
    ownerId: pick(raw, "ownerId", "customerId", "customer_id", "owner_id"),
    customerName: pick(raw, "customerName", "customer_name"),
    status: raw.status,
    createdAt: pick(raw, "createdAt", "created_at"),
    // Optional extras: shown when the backend includes them.
    slot: raw.slot ? normalizeSlot(raw.slot) : null,
    experience: raw.experience ? normalizeExperience(raw.experience) : null,
    reviewed: Boolean(pick(raw, "reviewed", "hasReview", "has_review")),
  };
}

export function normalizeReview(raw) {
  if (!raw) return null;
  return {
    id: raw.id,
    bookingId: pick(raw, "bookingId", "booking_id"),
    rating: num(raw.rating),
    comment: raw.comment || "",
    authorName: pick(raw, "authorName", "author_name", "customerName"),
    createdAt: pick(raw, "createdAt", "created_at"),
  };
}

export function normalizeList(json, normalizeItem) {
  const items = Array.isArray(json.data) ? json.data.map(normalizeItem) : [];
  const meta = json.meta || {};
  return {
    items,
    total: num(meta.total) ?? items.length,
    page: num(meta.page) ?? 1,
    perPage: num(pick(meta, "perPage", "per_page")) ?? items.length,
  };
}