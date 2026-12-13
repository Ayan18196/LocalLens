import { api } from "./client.js";
import { normalizeExperience, normalizeList, normalizeReview, normalizeSlot } from "./normalize.js";


export async function listExperiences({ category, language, maxPrice, date, page, perPage } = {}) {
  const json = await api("/experiences", {
    query: { category, language, max_price: maxPrice, available_date: date, page, per_page: perPage },
    auth: false,
  });
  return normalizeList(json, normalizeExperience);
}

export async function getExperience(id) {
  const json = await api(`/experiences/${id}`, { auth: false });
  return normalizeExperience(json.data);
}

export async function getExperienceSlots(id) {
  const json = await api(`/experiences/${id}/slots`, { auth: false });
  return (json.data || []).map(normalizeSlot);
}

export async function getExperienceReviews(id) {
  const json = await api(`/experiences/${id}/reviews`, { auth: false });
  return (json.data || []).map(normalizeReview);
}