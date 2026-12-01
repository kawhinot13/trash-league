import { describe, expect, it } from "vitest";
import { adventGifts, openUpTo } from "@/lib/core/advent";
import { TRASH } from "@/lib/extras";

describe("advent calendar", () => {
  const gifts = adventGifts(TRASH);
  it("has 24 doors, each with a gift", () => {
    expect(gifts).toHaveLength(24);
    expect(gifts.map((g) => g.day)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
    for (const g of gifts) {
      expect(g.title.length).toBeGreaterThan(0);
      expect(g.big.length).toBeGreaterThan(0);
      expect(g.line).not.toMatch(/undefined|NaN/);
    }
  });
  it("uses at least six different reveals", () => {
    expect(new Set(gifts.map((g) => g.reveal)).size).toBeGreaterThanOrEqual(6);
  });
  it("slot machines land on their answer", () => {
    for (const g of gifts.filter((x) => x.reveal === "slot")) expect(g.reel?.at(-1)).toBe(g.big);
  });
  it("an empty league still fills every door", () => {
    const empty = { ...TRASH, league: { ...TRASH.league, seasons: TRASH.league.seasons.map((s) => ({ ...s, champion: null, trades: [] })), managers: [], partners: [] }, extras: { ...TRASH.extras, seasons: [] } };
    const g = adventGifts(empty as typeof TRASH);
    expect(g).toHaveLength(24);
    for (const x of g) expect(x.big.length).toBeGreaterThan(0);
  });
  it("is a mix: games, trivia, fortunes, a sweater, Secret Santa and league moments", () => {
    const kinds = new Set(gifts.map((g) => g.kind));
    for (const k of ["game", "trivia", "fortune", "sweater", "santa", "stat"]) expect(kinds.has(k as never)).toBe(true);
    // League history is a minority of the doors.
    expect(gifts.filter((g) => g.kind === "stat").length).toBeLessThanOrEqual(8);
    // Trivia answers are one of the options.
    for (const g of gifts.filter((x) => x.kind === "trivia")) expect(g.trivia!.options[g.trivia!.answer]).toBe(g.big);
  });
  it("Secret Santa: everyone gives once and nobody draws themselves", () => {
    const s = gifts.find((g) => g.kind === "santa")!;
    const givers = s.items!.map((i) => i.label);
    const gets = s.items!.map((i) => i.sub!.replace("gives to ", ""));
    expect(new Set(givers).size).toBe(givers.length);
    expect(new Set(gets).size).toBe(gets.length);
    givers.forEach((g, i) => expect(gets[i]).not.toBe(g));
  });
  it("opens doors by the December date (Eastern)", () => {
    expect(openUpTo("2026-11-30")).toBe(0);
    expect(openUpTo("2026-12-01")).toBe(1);
    expect(openUpTo("2026-12-13")).toBe(13);
    expect(openUpTo("2026-12-28")).toBe(24);
  });
});
