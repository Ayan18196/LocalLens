import { describe, expect, it } from "vitest";
import { bakuDateKey, formatDuration, formatPrice, isoToLocalInput, localInputToIso } from "../utils/format.js";

describe("format helpers", () => {
  it("formats AZN prices with two decimals", () => {
    expect(formatPrice(25)).toBe("25.00 AZN");
    expect(formatPrice("60.5")).toBe("60.50 AZN");
    expect(formatPrice("abc")).toBe("-");
  });

  it("formats durations in hours and minutes", () => {
    expect(formatDuration(90)).toBe("1 h 30 min");
    expect(formatDuration(120)).toBe("2 h");
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(0)).toBe("-");
  });

  it("uses Baku time (UTC+4) for dates", () => {
    
    expect(bakuDateKey("2026-12-07T22:30:00Z")).toBe("2026-12-08");
  });

  it("round-trips datetime-local values with the +04:00 offset", () => {
    const iso = localInputToIso("2026-12-20T15:00");
    expect(iso).toBe("2026-12-20T15:00:00+04:00");
    expect(isoToLocalInput(iso)).toBe("2026-12-20T15:00");
  });
});