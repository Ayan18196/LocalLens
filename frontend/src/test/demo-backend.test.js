import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "../api/mock/db.js";
import { mockRequest, resetDb } from "../api/mock/index.js";

const CUSTOMER = "mock-5";
const OTHER_CUSTOMER = "mock-6";
const HOST = "mock-2";
const PENDING_HOST = "mock-4";
const ADMIN = "mock-1";

const call = (method, url, token, body) => mockRequest({ method, url, token, body });
const slot = (id) => getDb().time_slots.find((s) => s.id === id);
const futureSlotOf = (experienceId) => getDb().time_slots.find((s) => s.experience_id === experienceId && new Date(s.start_time) > new Date() && s.remaining_places > 1);

describe("demo backend", () => {
  beforeEach(() => resetDb());

  it("lists only approved listings of approved hosts", async () => {
    const { json } = await call("GET", "/experiences?per_page=50");
    const ids = json.data.map((e) => e.id);
    expect(ids.includes(7)).toBe(false); // pending listing
    expect(ids.includes(8)).toBe(false); // listing of a pending host
    expect(json.meta.total).toBe(6);
  });

  it("filters with the backend's names: category and max_price", async () => {
    const { json } = await call("GET", "/experiences?category=food&max_price=50");
    expect(json.data.map((e) => e.title)).toEqual(["Baku Street Food Crawl"]);
  });

  it("rejects per_page above 100 like experiences.py", async () => {
    const { status, json } = await call("GET", "/experiences?per_page=101");
    expect(status).toBe(400);
    expect(json.error.code).toBe("VALIDATION_ERROR");
  });

  it("profile: only the name can change", async () => {
    expect((await call("PUT", "/users/me", CUSTOMER, { name: "New Name" })).json.data.name).toBe("New Name");
    expect((await call("PUT", "/users/me", CUSTOMER, { name: "X", email: "x@x.az" })).status).toBe(400);
  });

  it("booking reduces remaining places, cancelling restores exactly one", async () => {
    const s = futureSlotOf(1);
    const before = s.remaining_places;
    const created = await call("POST", "/bookings", CUSTOMER, { slotId: s.id });
    expect(created.status).toBe(201);
    expect(slot(s.id).remaining_places).toBe(before - 1);

    const id = created.json.data.id;
    expect((await call("DELETE", `/bookings/${id}`, CUSTOMER)).json.data).toBe(null);
    expect(slot(s.id).remaining_places).toBe(before);
    await call("DELETE", `/bookings/${id}`, CUSTOMER); // second cancel must not add another place
    expect(slot(s.id).remaining_places).toBe(before);
  });

  it("returns 409 when no places are left", async () => {
    const full = getDb().time_slots.find((s) => s.remaining_places === 0 && new Date(s.start_time) > new Date());
    expect((await call("POST", "/bookings", CUSTOMER, { slotId: full.id })).status).toBe(409);
  });

  it("moving a booking releases the old place and takes a new one", async () => {
    const [a, b] = getDb().time_slots.filter((s) => s.experience_id === 3 && new Date(s.start_time) > new Date());
    const created = await call("POST", "/bookings", CUSTOMER, { slotId: a.id });
    const aBefore = slot(a.id).remaining_places;
    const bBefore = slot(b.id).remaining_places;
    await call("PUT", `/bookings/${created.json.data.id}`, CUSTOMER, { slotId: b.id });
    expect(slot(a.id).remaining_places).toBe(aBefore + 1);
    expect(slot(b.id).remaining_places).toBe(bBefore - 1);
  });

  it("users cannot see or change other users' bookings; admin can", async () => {
    const created = await call("POST", "/bookings", CUSTOMER, { slotId: futureSlotOf(1).id });
    const id = created.json.data.id;
    expect((await call("GET", `/bookings/${id}`, OTHER_CUSTOMER)).status).toBe(403);
    expect((await call("DELETE", `/bookings/${id}`, OTHER_CUSTOMER)).status).toBe(403);
    expect((await call("GET", `/bookings/${id}`, ADMIN)).status).toBe(200);
    expect((await call("GET", "/bookings")).status).toBe(401);
  });

  it("reviews: booking_id, only the owner, only after the end, only once", async () => {
    
    expect((await call("POST", "/reviews", OTHER_CUSTOMER, { booking_id: 1, rating: 5 })).status).toBe(403);
    expect((await call("POST", "/reviews", CUSTOMER, { booking_id: 1, rating: 6 })).status).toBe(400);
    expect((await call("POST", "/reviews", CUSTOMER, { booking_id: 1, rating: 5, comment: "Great" })).status).toBe(201);
    expect((await call("POST", "/reviews", CUSTOMER, { booking_id: 1, rating: 4 })).status).toBe(409);
    
    expect((await call("POST", "/reviews", CUSTOMER, { booking_id: 2, rating: 5 })).status).toBe(400);
  });

  it("new listings start pending and are public only after admin approval", async () => {
    const body = { title: "Tea", description: "Tea time with jam", category: "food", location: "Old City", meeting_point: "Gate", price: 10, duration_minutes: 60, language: "English", image_url: null };
    const created = await call("POST", "/experiences", HOST, body);
    expect(created.status).toBe(201);
    expect(created.json.data.approvalStatus).toBe("pending");
    const id = created.json.data.id;
    expect((await call("GET", `/experiences/${id}`)).status).toBe(404);
    expect((await call("GET", "/admin/experiences", ADMIN)).json.data.some((e) => e.id === id)).toBe(true);
    await call("PUT", `/admin/experiences/${id}/approval`, ADMIN, { approvalStatus: "approved" });
    expect((await call("GET", `/experiences/${id}`)).status).toBe(200);
    expect((await call("PUT", `/admin/experiences/${id}/approval`, HOST, { approvalStatus: "approved" })).status).toBe(403);
  });

  it("listings reject camelCase fields, like experience_schemas.py", async () => {
    const body = { title: "Tea", description: "Tea time with jam", category: "food", location: "Old City", meetingPoint: "Gate", price: 10, durationMinutes: 60, language: "English" };
    expect((await call("POST", "/experiences", HOST, body)).status).toBe(400);
  });

  it("host routes are only for approved hosts", async () => {
    expect((await call("GET", "/host/experiences", PENDING_HOST)).status).toBe(403);
    expect((await call("GET", "/host/experiences", HOST)).status).toBe(200);
    expect((await call("GET", "/host/slots", HOST)).json.data.length > 0).toBe(true);
  });

  it("time slots need a timezone and a future start", async () => {
    const create = (body) => call("POST", "/experiences/1/slots", HOST, body);
    expect((await create({ start_time: "2030-01-20T15:00:00+04:00", end_time: "2030-01-20T16:00:00+04:00", capacity: 5 })).status).toBe(201);
    expect((await create({ start_time: "2030-01-20T15:00:00", end_time: "2030-01-20T16:00:00", capacity: 5 })).status).toBe(400);
    expect((await create({ start_time: "2020-01-20T15:00:00+04:00", end_time: "2020-01-20T16:00:00+04:00", capacity: 5 })).status).toBe(400);
  });

  it("admin lists only pending hosts", async () => {
    const { json } = await call("GET", "/admin/hosts", ADMIN);
    expect(json.data.map((h) => h.email)).toEqual(["elvin@locallens.az"]);
    await call("PUT", "/admin/hosts/4/approval", ADMIN, { approvalStatus: "approved" });
    expect((await call("GET", "/admin/hosts", ADMIN)).json.data.length).toBe(0);
  });
});