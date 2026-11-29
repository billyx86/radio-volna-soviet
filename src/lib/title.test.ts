import { describe, expect, it } from "vitest";
import { STATIONS } from "../data/stations";
import { BASE_TITLE, formatTitle } from "./title";

describe("formatTitle", () => {
  const volna1 = STATIONS[0]!;
  const kosmos = STATIONS[2]!;

  it("exports the expected BASE_TITLE constant", () => {
    expect(BASE_TITLE).toBe("Радио Волна · Soviet Internet Radio");
  });

  it("returns the powered-off suffix whenever powered is false", () => {
    expect(formatTitle(volna1, "idle", false)).toBe(`${BASE_TITLE} · ВЫКЛ`);
    expect(formatTitle(volna1, "paused", false)).toBe(`${BASE_TITLE} · ВЫКЛ`);
    expect(formatTitle(kosmos, "playing", false)).toBe(`${BASE_TITLE} · ВЫКЛ`);
  });

  it("returns BASE_TITLE when idle and powered", () => {
    expect(formatTitle(volna1, "idle", true)).toBe(BASE_TITLE);
  });

  it("formats playing status with station name", () => {
    expect(formatTitle(volna1, "playing", true)).toBe(
      `▶ ${volna1.nameRu} · Радио Волна`,
    );
  });

  it("formats paused status with station name", () => {
    expect(formatTitle(volna1, "paused", true)).toBe(
      `⏸ ${volna1.nameRu} · Радио Волна`,
    );
  });

  it("formats tuning and buffering statuses with ellipsis", () => {
    expect(formatTitle(volna1, "tuning", true)).toBe(
      `… ${volna1.nameRu} · Радио Волна`,
    );
    expect(formatTitle(volna1, "buffering", true)).toBe(
      `… ${volna1.nameRu} · Радио Волна`,
    );
  });

  it("formats error status with cross symbol", () => {
    expect(formatTitle(volna1, "error", true)).toBe(
      `✕ ${volna1.nameRu} · Радио Волна`,
    );
  });

  it("interpolates distinct station names accurately", () => {
    expect(formatTitle(volna1, "playing", true)).toBe(
      "▶ ВОЛНА-1 · Классика · Радио Волна",
    );
    expect(formatTitle(kosmos, "playing", true)).toBe(
      "▶ КОСМОС · Радио Волна",
    );
    expect(formatTitle(kosmos, "error", true)).toBe("✕ КОСМОС · Радио Волна");
  });
});
