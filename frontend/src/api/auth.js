import { api } from "./client.js";
import { normalizeUser } from "./normalize.js";


export async function register({ name, email, password, role }) {
  const json = await api("/auth/register", { method: "POST", body: { name, email, password, role }, auth: false });
  return normalizeUser(json.data);
}

export async function login({ email, password }) {
  const json = await api("/auth/login", { method: "POST", body: { email, password }, auth: false });
  return { accessToken: json.data.accessToken, user: normalizeUser(json.data.user) };
}

export async function getMe() {
  const json = await api("/users/me");
  return normalizeUser(json.data);
}

export async function updateMe(changes) {
  const json = await api("/users/me", { method: "PUT", body: changes });
  return normalizeUser(json.data);
}


export const PASSWORD_MIN = 15;
export const PASSWORD_MAX = 128;