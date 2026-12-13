// The only place the frontend talks to the backend.
import { getToken } from "./session.js";
import { mockRequest } from "./mock/index.js";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api/v1").replace(/\/$/, "");

export const USE_FIXTURES = import.meta.env.VITE_USE_FIXTURES === "true";

export class ApiError extends Error {
  constructor(status, error = {}) {
    super(error.message || "Something went wrong. Please try again.");
    this.name = "ApiError";
    this.status = status;
    this.code = error.code || `HTTP_${status}`;
    this.details = Array.isArray(error.details) ? error.details : [];
  }

  // Field errors from a 400 VALIDATION_ERROR, as { fieldName: message }.
  fieldErrors() {
    const out = {};
    for (const d of this.details) if (d.field && !out[d.field]) out[d.field] = d.message;
    return out;
  }
}

const unauthorizedListeners = new Set();

// AuthContext subscribes so that an expired token logs the user out.
export function onUnauthorized(listener) {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

export function buildQuery(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export async function parseEnvelope(status, json) {
  if (status >= 200 && status < 300 && json && json.success !== false) return json;
  const error = json?.error || {
    code: `HTTP_${status}`,
    message: json?.detail ? String(json.detail) : undefined,
  };
  if (status === 401) unauthorizedListeners.forEach((fn) => fn(error));
  throw new ApiError(status, error);
}

export async function api(path, { method = "GET", body, query, auth = true } = {}) {
  const url = path + buildQuery(query);
  const token = auth ? getToken() : null;

  if (USE_FIXTURES) {
    const { status, json } = await mockRequest({ method, url, body, token });
    return parseEnvelope(status, json);
  }

  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(BASE_URL + url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, { code: "NETWORK_ERROR", message: "Cannot reach the LocalLens server. Is the backend running?" });
  }

  const json = await response.json().catch(() => null);
  return parseEnvelope(response.status, json);
}