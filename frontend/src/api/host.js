import { api } from "./client.js";
import { normalizeBooking, normalizeExperience, normalizeList, normalizeSlot } from "./normalize.js";


export function toExperiencePayload(form) {
  return {
    title: form.title.trim(),
    description: form.description.trim(),
    category: form.category,
    location: form.location.trim(),
    meeting_point: form.meetingPoint.trim(),
    price: Number(form.price),
    duration_minutes: Number(form.durationMinutes),
    language: form.language,
    image_url: form.imageUrl.trim() || null,
  };
}

export function toSlotPayload({ startTime, endTime, capacity }) {
  return { start_time: startTime, end_time: endTime, capacity: Number(capacity) };
}


export async function listHostExperiences() {
  const [experiencesJson, slotsJson] = await Promise.all([
    api("/host/experiences"),
    api("/host/slots"),
  ]);
  const slots = (slotsJson.data || []).map(normalizeSlot);
  return (experiencesJson.data || []).map((raw) => {
    const experience = normalizeExperience(raw);
    return { ...experience, slots: slots.filter((s) => s.experienceId === experience.id) };
  });
}


export async function listHostBookings({ page = 1, perPage = 10 } = {}) {
  const json = await api("/host/bookings", { query: { page, perPage } });
  return normalizeList(json, normalizeBooking);
}

export async function createExperience(form) {
  const json = await api("/experiences", { method: "POST", body: toExperiencePayload(form) });
  return normalizeExperience(json.data);
}


export async function updateExperience(id, form) {
  const json = await api(`/experiences/${id}`, { method: "PUT", body: toExperiencePayload(form) });
  return normalizeExperience(json.data);
}

export async function deleteExperience(id) {
  await api(`/experiences/${id}`, { method: "DELETE" });
}

export async function createSlot(experienceId, slot) {
  const json = await api(`/experiences/${experienceId}/slots`, { method: "POST", body: toSlotPayload(slot) });
  return normalizeSlot(json.data);
}

export async function updateSlot(slotId, slot) {
  const json = await api(`/slots/${slotId}`, { method: "PUT", body: toSlotPayload(slot) });
  return normalizeSlot(json.data);
}

export async function deleteSlot(slotId) {
  await api(`/slots/${slotId}`, { method: "DELETE" });
}