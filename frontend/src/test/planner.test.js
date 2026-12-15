import { beforeEach, describe, expect, it, vi } from "vitest";
import { createItinerary, getItinerary, getRecommendations, toTripPayload } from "../api/ai.js";
import * as client from "../api/client.js";
import { getDb } from "../api/mock/db.js";
import { mockRequest, resetDb } from "../api/mock/index.js";
import { bakuDateKey } from "../utils/format.js";
import { validateTripForm } from "../pages/TripPlanner.jsx";

const CUSTOMER = "mock-5";
const OTHER_CUSTOMER = "mock-6";
const call = (method, url, token, body) => mockRequest({ method, url, token, body });
const day = (n) => bakuDateKey(new Date(Date.now() + n * 86400000).toISOString());
const trip = (extra = {}) => ({ interests: [], location: "Icherisheher", budget: 500, startDate: day(0), endDate: day(14), availableHoursPerDay: 8, ...extra });

describe("AI planner form", () => {
  it("sends the fields of ai_schemas.py TripPreferences", () => {
    const body = toTripPayload({ interests: [" food ", ""], location: " Icherisheher ", budget: "80", startDate: "2027-01-10", endDate: "2027-01-12", hoursPerDay: "5.5" });
    expect(body).toEqual({ interests: ["food"], location: "Icherisheher", budget: 80, startDate: "2027-01-10", endDate: "2027-01-12", availableHoursPerDay: 5.5 });
  });

  it("checks dates, budget, hours and area", () => {
    const ok = { interests: ["food"], location: "Yasamal", budget: "50", startDate: "2027-01-10", endDate: "2027-01-12", hoursPerDay: "6" };
    expect(validateTripForm(ok, "2027-01-01")).toEqual({});
    const bad = validateTripForm({ ...ok, location: " ", budget: "-1", endDate: "2027-01-09", hoursPerDay: "25" }, "2027-01-01");
    expect(Object.keys(bad).sort()).toEqual(["budget", "endDate", "hoursPerDay", "location"]);
  });
});

describe("AI fallback replies", () => {
  it("keeps the fallback label for suggestions and saved itineraries", async () => {
    const form = { ...trip(), hoursPerDay: 8 };
    const plan = { id: 5, days: [], estimatedCost: 0, source: "fallback" };
    const api = vi.spyOn(client, "api")
      .mockResolvedValueOnce({ data: [], meta: { source: "fallback" } })
      .mockResolvedValueOnce({ data: plan })
      .mockResolvedValueOnce({ data: plan });
    try {
      expect(await getRecommendations(form)).toEqual({ items: [], fallback: true });
      expect(await createItinerary(form)).toMatchObject({ id: 5, fallback: true });
      expect(await getItinerary(5)).toMatchObject({ id: 5, fallback: true });
    } finally {
      api.mockRestore();
    }
  });
});

describe("demo AI routes", () => {
  beforeEach(() => resetDb());

  it("need a signed-in user and valid preferences", async () => {
    expect((await call("POST", "/recommendations", null, trip())).status).toBe(401);
    expect((await call("POST", "/itineraries", CUSTOMER, trip({ endDate: day(-1), startDate: day(1) }))).status).toBe(400);
    expect((await call("POST", "/itineraries", CUSTOMER, trip({ hours: 3 }))).status).toBe(400);
  });

  it("recommend only listings in the area, within budget and matching interests", async () => {
    const { json } = await call("POST", "/recommendations", CUSTOMER, trip({ interests: ["culture"] }));
    expect(json.data.map((r) => r.experienceId)).toEqual([4]);
    const cheap = await call("POST", "/recommendations", CUSTOMER, trip({ budget: 30 }));
    expect(cheap.json.data.map((r) => r.experienceId)).toEqual([1]);
  });

  it("plans within the total budget and daily hours, without overlaps", async () => {
    const { status, json } = await call("POST", "/itineraries", CUSTOMER, trip({ budget: 60, availableHoursPerDay: 2 }));
    expect(status).toBe(201);
    const activities = json.data.days.flatMap((d) => d.activities);
    expect(activities.length > 0).toBe(true);
    expect(json.data.estimatedCost <= 60).toBe(true);
    const slots = getDb().time_slots;
    for (const a of activities) {
      const s = slots.find((x) => x.id === a.slotId);
      expect((new Date(s.end_time) - new Date(s.start_time)) / 3600000 <= 2).toBe(true);
    }
  });

  it("saved plans are visible only to their owner", async () => {
    const { json } = await call("POST", "/itineraries", CUSTOMER, trip());
    expect((await call("GET", `/itineraries/${json.data.id}`, CUSTOMER)).json.data.id).toBe(json.data.id);
    expect((await call("GET", `/itineraries/${json.data.id}`, OTHER_CUSTOMER)).status).toBe(404);
  });

  it("returns an empty plan when nothing fits", async () => {
    const { json } = await call("POST", "/itineraries", CUSTOMER, trip({ location: "Nowhere" }));
    expect(json.data.days).toEqual([]);
    expect(json.data.estimatedCost).toBe(0);
  });
});