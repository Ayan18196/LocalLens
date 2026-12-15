import { nextId } from "../db.js";
import { MockError, conflict, invalid, ok, requireUser, route } from "../server.js";
import { userOut } from "../serialize.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

route("POST", "/auth/register", ({ db, body }) => {
  const errors = [];
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!name || name.length > 100) errors.push({ field: "name", message: "Name must be 1 to 100 characters." });
  if (!EMAIL.test(email)) errors.push({ field: "email", message: "value is not a valid email address" });
  if (password.length < 15 || password.length > 128) errors.push({ field: "password", message: "String should have at least 15 characters" });
  if (!["customer", "host"].includes(body.role)) errors.push({ field: "role", message: "Input should be 'customer' or 'host'" });
  if (errors.length) throw invalid(errors);
  if (db.users.some((u) => u.email === email)) throw conflict("CONFLICT", "An account with this email already exists.");

  const user = {
    id: nextId(db.users), name, email, role: body.role,
    approval_status: body.role === "host" ? "pending" : "approved",
    password_hash: `mock:${password}`, created_at: new Date().toISOString(),
  };
  db.users.push(user);
  return ok(userOut(user), "Account created.", { status: 201 });
});

route("POST", "/auth/login", ({ db, body }) => {
  const email = String(body.email ?? "").trim().toLowerCase();
  const user = db.users.find((u) => u.email === email);
  if (!user || user.password_hash !== `mock:${body.password}`) {
    throw new MockError(401, "UNAUTHORIZED", "Email or password is incorrect.");
  }
  return ok({ accessToken: `mock-${user.id}`, tokenType: "bearer", user: userOut(user) }, "Signed in.");
});

route("GET", "/users/me", ({ user }) => ok(userOut(requireUser(user)), "Profile retrieved."));

route("PUT", "/users/me", ({ user, body }) => {
  
  requireUser(user);
  const extra = Object.keys(body).filter((k) => k !== "name");
  if (extra.length) throw invalid(extra.map((field) => ({ field, message: "Extra inputs are not permitted" })));
  const name = String(body.name ?? "").trim();
  if (!name || name.length > 100) throw invalid([{ field: "name", message: "Name must be 1 to 100 characters." }]);
  user.name = name;
  return ok(userOut(user), "Profile updated.");
});