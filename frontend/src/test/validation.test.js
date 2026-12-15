import { describe, expect, it } from "vitest";
import { toExperiencePayload, toSlotPayload } from "../api/host.js";
import { validateExperienceForm } from "../components/ExperienceForm.jsx";
import { validateSlotForm } from "../components/SlotManager.jsx";
import { bookingPhase } from "../pages/CustomerDashboard.jsx";
import { validateRegistration } from "../pages/Register.jsx";

describe("form validation", () => {
  it("registration follows auth.py rules (15+ character password, customer/host only)", () => {
    const ok = { name: "Fatima", email: "f@ada.edu.az", password: "a long enough password", confirm: "a long enough password", role: "customer" };
    expect(validateRegistration(ok)).toEqual({});
    const bad = validateRegistration({ ...ok, password: "short", confirm: "other", role: "admin", email: "nope" });
    expect(Object.keys(bad).sort()).toEqual(["confirm", "email", "password", "role"]);
  });

  it("experience form uses the limits of experience_schemas.py", () => {
    const errors = validateExperienceForm({ title: "ab", description: "short", location: "", meetingPoint: "", price: "-1", durationMinutes: "1.5", imageUrl: "ftp://x" });
    expect(Object.keys(errors).sort()).toEqual(["description", "durationMinutes", "imageUrl", "location", "meetingPoint", "price", "title"]);
    expect(validateExperienceForm({ title: "Tea", description: "Tea with jam.", location: "L", meetingPoint: "M", price: "0", durationMinutes: "60", imageUrl: "" })).toEqual({});
  });

  it("time slot must end after it starts, be in the future and have places", () => {
    const now = new Date("2026-12-06T12:00:00+04:00");
    expect(validateSlotForm({ start: "2026-12-10T10:00", end: "2026-12-10T12:00", capacity: "8" }, now)).toEqual({});
    const e = validateSlotForm({ start: "2026-12-01T10:00", end: "2026-12-01T09:00", capacity: "0" }, now);
    expect(Object.keys(e).sort()).toEqual(["capacity", "endTime", "startTime"]);
  });

  it("booking phase: upcoming, completed, cancelled or unknown", () => {
    const now = new Date("2026-12-06T12:00:00Z");
    expect(bookingPhase({ status: "cancelled" }, now)).toBe("cancelled");
    expect(bookingPhase({ status: "confirmed", slot: null }, now)).toBe("unknown");
    expect(bookingPhase({ status: "confirmed", slot: { startTime: "2026-12-05T08:00:00Z", endTime: "2026-12-05T10:00:00Z" } }, now)).toBe("completed");
    expect(bookingPhase({ status: "confirmed", slot: { startTime: "2026-12-07T08:00:00Z", endTime: "2026-12-07T10:00:00Z" } }, now)).toBe("upcoming");
  });
});

describe("request bodies match the backend schemas", () => {
  it("a listing is sent with the snake_case fields of experience_schemas.py", () => {
    const body = toExperiencePayload({ title: " Tea ", description: "Tea with jam.", category: "food", location: "Old City", meetingPoint: "Gate", price: "10", durationMinutes: "60", language: "English", imageUrl: "" });
    expect(Object.keys(body).sort()).toEqual(["category", "description", "duration_minutes", "image_url", "language", "location", "meeting_point", "price", "title"]);
    expect(body.title).toBe("Tea");
    expect(body.price).toBe(10);
    expect(body.image_url).toBe(null);
  });

  it("a time slot is sent as start_time, end_time and capacity", () => {
    expect(toSlotPayload({ startTime: "2027-01-20T15:00:00+04:00", endTime: "2027-01-20T16:00:00+04:00", capacity: "8" }))
      .toEqual({ start_time: "2027-01-20T15:00:00+04:00", end_time: "2027-01-20T16:00:00+04:00", capacity: 8 });
  });
});