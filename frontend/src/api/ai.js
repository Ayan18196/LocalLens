import { api } from "./client.js";
import { getExperience } from "./experiences.js";


export function toTripPayload(form) {
  return {
    interests: form.interests.map((s) => s.trim()).filter(Boolean),
    location: form.location.trim(),
    budget: Number(form.budget),
    startDate: form.startDate,
    endDate: form.endDate,
    availableHoursPerDay: Number(form.hoursPerDay),
  };
}


async function experiencesById(ids) {
  const unique = [...new Set(ids)];
  const pairs = await Promise.all(
    unique.map((id) => getExperience(id).then((e) => [id, e]).catch(() => [id, null])),
  );
  return Object.fromEntries(pairs);
}

async function withDetails(plan) {
  const days = plan.days || [];
  const experiences = await experiencesById(days.flatMap((d) => d.activities.map((a) => a.experienceId)));
  return {
    id: plan.id,
    estimatedCost: Number(plan.estimatedCost) || 0,
    fallback: plan.source === "fallback",
    days: days.map((d) => ({
      date: d.date,
      activities: d.activities.map((a) => ({
        ...a,
        estimatedCost: Number(a.estimatedCost) || 0,
        experience: experiences[a.experienceId],
      })),
    })),
  };
}


export async function getRecommendations(form) {
  const json = await api("/recommendations", { method: "POST", body: toTripPayload(form) });
  const list = json.data || [];
  const experiences = await experiencesById(list.map((r) => r.experienceId));
  return {
    items: list.map((r) => ({ ...r, experience: experiences[r.experienceId] })),
    fallback: json.meta?.source === "fallback",
  };
}

// POST /itineraries: saves a plan and returns { id, days, estimatedCost }.
export async function createItinerary(form) {
  const json = await api("/itineraries", { method: "POST", body: toTripPayload(form) });
  return withDetails(json.data);
}

// GET /itineraries/{id}: one of your saved plans.
export async function getItinerary(id) {
  const json = await api(`/itineraries/${id}`);
  return withDetails(json.data);
}