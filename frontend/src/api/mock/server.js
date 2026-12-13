import { getDb, saveDb } from "./db.js";

const routes = [];

export class MockError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function route(method, pattern, handler) {
  const keys = [];
  const source = pattern.replace(/:(\w+)/g, (_, key) => { keys.push(key); return "([^/]+)"; });
  routes.push({ method, regex: new RegExp(`^${source}$`), keys, handler });
}

export const ok = (data, message = "OK.", { status = 200, meta } = {}) => ({
  status,
  json: { success: true, message, data, ...(meta ? { meta } : {}) },
});

export const notFound = (code = "NOT_FOUND", message = "Not found.") => new MockError(404, code, message);
export const forbidden = (code = "FORBIDDEN", message = "You do not have permission to do this.") => new MockError(403, code, message);
export const conflict = (code = "CONFLICT", message = "This conflicts with existing data.") => new MockError(409, code, message);
export const invalid = (details) => new MockError(400, "VALIDATION_ERROR", "Check the submitted fields.", details);

export function userFromToken(token) {
  const match = /^mock-(\d+)$/.exec(token || "");
  if (!match) return null;
  return getDb().users.find((u) => u.id === Number(match[1])) || null;
}

export function requireUser(user) {
  if (!user) throw new MockError(401, "UNAUTHORIZED", "A valid bearer token is required.");
  return user;
}

export function requireRole(user, ...roles) {
  requireUser(user);
  if (!roles.includes(user.role)) throw forbidden();
  return user;
}

export function positiveInt(value, field) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw invalid([{ field, message: "Input should be greater than 0" }]);
  return n;
}


export function paginate(items, query, max = 50) {
  const page = query.page === undefined ? 1 : positiveInt(query.page, "page");
  const rawPerPage = query.perPage ?? query.per_page;
  const perPage = rawPerPage === undefined ? 10 : positiveInt(rawPerPage, "perPage");
  if (perPage > max) throw invalid([{ field: "perPage", message: `Input should be less than or equal to ${max}` }]);
  const start = (page - 1) * perPage;
  return { items: items.slice(start, start + perPage), meta: { total: items.length, page, perPage } };
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

export async function mockRequest({ method, url, body, token }) {
  await delay(120); // feel like a network
  const [path, search = ""] = url.split("?");
  const query = Object.fromEntries(new URLSearchParams(search));
  let pathMatched = false;

  for (const r of routes) {
    const m = r.regex.exec(path);
    if (!m) continue;
    pathMatched = true;
    if (r.method !== method) continue;
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    try {
      const db = getDb();
      const result = r.handler({ params, query, body: body ?? {}, user: userFromToken(token), db });
      saveDb();
      return result;
    } catch (e) {
      if (!(e instanceof MockError)) throw e;
      return { status: e.status, json: { success: false, error: { code: e.code, message: e.message, ...(e.details ? { details: e.details } : {}) } } };
    }
  }
  if (pathMatched) return { status: 405, json: { success: false, error: { code: "HTTP_405", message: "Method Not Allowed" } } };
  return { status: 404, json: { success: false, error: { code: "NOT_FOUND", message: "Not Found" } } };
}