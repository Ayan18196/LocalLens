import { invalid, notFound, ok, positiveInt, requireRole, route } from "../server.js";
import { userOut } from "../serialize.js";

function decision(body) {
  const extra = Object.keys(body).filter((k) => k !== "approvalStatus");
  if (extra.length || !["approved", "rejected"].includes(body.approvalStatus)) {
    throw invalid([{ field: "approvalStatus", message: "Input should be 'approved' or 'rejected'" }]);
  }
  return body.approvalStatus;
}


function experienceForReview(e) {
  return {
    id: e.id, hostId: e.host_id, title: e.title, description: e.description, category: e.category,
    location: e.location, meetingPoint: e.meeting_point, price: e.price, durationMinutes: e.duration_minutes,
    language: e.language, imageUrl: e.image_url, approvalStatus: e.approval_status,
  };
}

route("GET", "/admin/hosts", ({ db, user }) => {
  requireRole(user, "admin");
  const hosts = db.users.filter((u) => u.role === "host" && u.approval_status === "pending");
  return ok(hosts.map(userOut));
});

route("PUT", "/admin/hosts/:id/approval", ({ db, user, params, body }) => {
  requireRole(user, "admin");
  const id = positiveInt(params.id, "id");
  const host = db.users.find((u) => u.id === id && u.role === "host");
  if (!host) throw notFound("HTTP_404", "Host not found.");
  host.approval_status = decision(body);
  return ok(userOut(host));
});

route("GET", "/admin/experiences", ({ db, user }) => {
  requireRole(user, "admin");
  return ok(db.experiences.filter((e) => e.approval_status === "pending").map(experienceForReview));
});

route("PUT", "/admin/experiences/:id/approval", ({ db, user, params, body }) => {
  requireRole(user, "admin");
  const id = positiveInt(params.id, "id");
  const exp = db.experiences.find((e) => e.id === id);
  if (!exp) throw notFound("HTTP_404", "Experience not found.");
  exp.approval_status = decision(body);
  return ok(experienceForReview(exp));
});