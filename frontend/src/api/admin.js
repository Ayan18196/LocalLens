import { api } from "./client.js";
import { normalizeExperience, normalizeList, normalizeUser } from "./normalize.js";



export async function listPendingHosts() {
  const json = await api("/admin/hosts");
  return normalizeList(json, normalizeUser);
}

export async function listPendingExperiences() {
  const json = await api("/admin/experiences");
  return normalizeList(json, normalizeExperience);
}

export async function setHostApproval(id, approvalStatus) {
  const json = await api(`/admin/hosts/${id}/approval`, { method: "PUT", body: { approvalStatus } });
  return normalizeUser(json.data);
}

export async function setExperienceApproval(id, approvalStatus) {
  const json = await api(`/admin/experiences/${id}/approval`, { method: "PUT", body: { approvalStatus } });
  return normalizeExperience(json.data);
}