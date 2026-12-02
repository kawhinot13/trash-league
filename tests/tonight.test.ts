import { describe, expect, it } from "vitest";
import { tonightPickups, type BoxRow } from "@/lib/core/tonight";

// One team, 10 games. Star "S" plays 32 minutes, sits games 3, 6 and 9, and is Out tonight.
// Bench guy "B" plays 14 minutes normally and 32 when S sits, with big nights.
const day = (i: number) => `2026-11-${String(i + 1).padStart(2, "0")}`;
function team(opts: { starInjury?: string | null; starRecent?: boolean } = {}) {
  const rows: BoxRow[] = [];
  for (let i = 0; i < 10; i++) {
    const sits = i === 2 || i === 5 || i === 8 || (opts.starRecent === false && i >= 6);
    const inj = i === 9 ? (opts.starInjury === undefined ? "Out" : opts.starInjury) : null;
    rows.push({ pid: "S", date: day(i), team: "LAL", min: sits ? 0 : 32, fga: sits ? 0 : 18, fp: sits ? 0 : 45, inj, name: "Star", pos: "SG" });
    rows.push({ pid: "B", date: day(i), team: "LAL", min: sits ? 32 : 14, fga: sits ? 16 : 5, fp: sits ? 42 : 14, inj: null, name: "Bench", pos: "SG" });
    rows.push({ pid: "R", date: day(i), team: "LAL", min: 30, fga: 12, fp: 30, inj: null, name: "Rostered", pos: "PF" });
  }
  return rows;
}
const tonight = new Map([["LAL", "BOS"]]);

describe("tonight's pickups", () => {
  it("finds the bench guy who steps up when the star sits, from the real 'without' games", () => {
    const [p] = tonightPickups(team(), tonight, new Set(["R"]));
    expect(p.name).toBe("Bench");
    expect(p.without).toEqual({ n: 3, min: 32, fga: 16, fp: 42 });
    expect(p.projMin).toBe(32);
    expect(p.proj).toBeGreaterThan(30); // close to his 42 without the star, not his 14 with him
    expect(p.outs[0].name).toBe("Star");
    expect(p.opp).toBe("BOS");
  });
  it("skips rostered players and teams with nobody missing", () => {
    expect(tonightPickups(team(), tonight, new Set(["R", "B"]))).toHaveLength(0);
    expect(tonightPickups(team({ starInjury: null }), tonight, new Set(["R"]))).toHaveLength(0);
  });
  it("no listing when tonight isn't better than his usual night", () => {
    // Bench guy plays the same 30 minutes either way: no opening.
    const rows = team().map((r) => (r.pid === "B" ? { ...r, min: 30, fga: 10, fp: 30 } : r));
    expect(tonightPickups(rows, tonight, new Set(["R"]))).toHaveLength(0);
  });
  it("at most two per team", () => {
    const extra = team().flatMap((r) => (r.pid === "B" ? [r, { ...r, pid: "B2", name: "Bench 2" }, { ...r, pid: "B3", name: "Bench 3" }] : [r]));
    expect(tonightPickups(extra, tonight, new Set(["R"]))).toHaveLength(2);
  });
  it("a season-long absence isn't a new opening", () => {
    expect(tonightPickups(team({ starRecent: false }), tonight, new Set(["R"]))).toHaveLength(0);
  });
  it("counts doubtful as out, questionable only as upside", () => {
    expect(tonightPickups(team({ starInjury: "Doubtful" }), tonight, new Set(["R"]))).toHaveLength(1);
    expect(tonightPickups(team({ starInjury: "Questionable" }), tonight, new Set(["R"]))).toHaveLength(0);
  });
});
