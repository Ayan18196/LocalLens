import { describe, expect, it } from "vitest";
import { ApiError, buildQuery, parseEnvelope } from "../api/client.js";
import { normalizeBooking, normalizeExperience, normalizeReview, normalizeSlot } from "../api/normalize.js";

describe("API client", () => {
  it("builds query strings and skips empty filters", () => {
    expect(buildQuery({ category: "food", available_date: "", max_price: 30, page: 1 })).toBe("?category=food&max_price=30&page=1");
    expect(buildQuery({})).toBe("");
  });

  it("returns the envelope on success", async () => {
    const json = { success: true, message: "OK", data: { id: 1 } };
    expect(await parseEnvelope(200, json)).toEqual(json);
  });

  it("turns an error envelope into an ApiError with field errors", async () => {
    const json = {
      success: false,
      error: { code: "VALIDATION_ERROR", message: "Check the submitted fields.", details: [{ field: "slotId", message: "Input should be greater than 0" }] },
    };
    let caught;
    try { await parseEnvelope(400, json); } catch (e) { caught = e; }
    expect(caught instanceof ApiError).toBe(true);
    expect(caught.status).toBe(400);
    expect(caught.code).toBe("VALIDATION_ERROR");
    expect(caught.fieldErrors()).toEqual({ slotId: "Input should be greater than 0" });
  });

  it("keeps the message of a plain backend error (HTTP_409)", async () => {
    let caught;
    try { await parseEnvelope(409, { success: false, error: { code: "HTTP_409", message: "No available places" } }); } catch (e) { caught = e; }
    expect(caught.status).toBe(409);
    expect(caught.message).toBe("No available places");
  });
});

describe("normalizers accept the backend's names", () => {
  it("time slots (snake_case from the database)", () => {
    const fromDb = normalizeSlot({ id: 1, experience_id: 2, start_time: "a", end_time: "b", capacity: 5, remaining_places: 3 });
    const fromApi = normalizeSlot({ id: 1, experienceId: 2, startTime: "a", endTime: "b", capacity: 5, remainingPlaces: 3 });
    expect(fromDb).toEqual(fromApi);
  });

  it("experiences", () => {
    const e = normalizeExperience({ id: 1, host_id: 2, meeting_point: "Gate", duration_minutes: 90, image_url: "x", price: "25.00", approval_status: "approved" });
    expect(e.meetingPoint).toBe("Gate");
    expect(e.durationMinutes).toBe(90);
    expect(e.price).toBe(25);
    expect(e.approvalStatus).toBe("approved");
  });

  it("bookings from /bookings and the flat ones from /host/bookings", () => {
    expect(normalizeBooking({ id: 1, slotId: 2, ownerId: 5, status: "confirmed" }).ownerId).toBe(5);
    const host = normalizeBooking({ id: 8, customer_id: 5, experience_id: 3, experience_title: "Tour", slot_id: 11, start_time: "2026-12-20T06:00:00+00:00", end_time: "x", status: "confirmed" });
    expect(host.ownerId).toBe(5);
    expect(host.slotId).toBe(11);
    expect(host.experience.title).toBe("Tour");
    expect(host.slot.startTime).toBe("2026-12-20T06:00:00+00:00");
  });

  it("reviews use customer_name for the author", () => {
    expect(normalizeReview({ id: 1, customer_name: "Leyla", rating: 4, created_at: "x" }).authorName).toBe("Leyla");
  });
});