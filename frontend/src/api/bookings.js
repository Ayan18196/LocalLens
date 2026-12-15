import { api } from "./client.js";
import { normalizeBooking, normalizeList } from "./normalize.js";


const DETAILS_KEY = "locallens.bookingDetails";

function readDetails() {
  try { return JSON.parse(localStorage.getItem(DETAILS_KEY)) || {}; } catch { return {}; }
}

export function rememberSlotDetails(slot, experience) {
  if (!slot?.id) return;
  const all = readDetails();
  all[slot.id] = {
    slot: { id: slot.id, startTime: slot.startTime, endTime: slot.endTime },
    experience: experience ? { id: experience.id, title: experience.title, meetingPoint: experience.meetingPoint } : null,
  };
  try { localStorage.setItem(DETAILS_KEY, JSON.stringify(all)); } catch { /* ignore */ }
}

function withDetails(booking) {
  if (booking.slot && booking.experience) return booking;
  const saved = readDetails()[booking.slotId];
  if (!saved) return booking;
  return { ...booking, slot: booking.slot || saved.slot, experience: booking.experience || saved.experience };
}

export async function listBookings({ page = 1, perPage = 10 } = {}) {
  const json = await api("/bookings", { query: { page, perPage } });
  const list = normalizeList(json, normalizeBooking);
  return { ...list, items: list.items.map(withDetails) };
}

export async function getBooking(id) {
  const json = await api(`/bookings/${id}`);
  return withDetails(normalizeBooking(json.data));
}

export async function createBooking(slotId) {
  const json = await api("/bookings", { method: "POST", body: { slotId: Number(slotId) } });
  return normalizeBooking(json.data);
}


export async function changeBookingSlot(id, slotId) {
  const json = await api(`/bookings/${id}`, { method: "PUT", body: { slotId: Number(slotId) } });
  return normalizeBooking(json.data);
}


export async function cancelBooking(id) {
  await api(`/bookings/${id}`, { method: "DELETE" });
}