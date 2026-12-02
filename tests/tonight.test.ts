import { describe, expect, it } from "vitest";
import { overlap, tonightPickups, type BoxRow } from "@/lib/core/tonight";

// One team, 10 games. Guard "S" plays 32 minutes (a starter), sits games 3, 6 and 9, and is Out tonight.
// Bench guard "B" plays 14 minutes normally and starts with 32 when S sits. Bench center "K" plays 15 minutes and
// had one big night. "R" is rostered in the league.
const day = (i: number) => `2026-11-${String(i + 1).padStart(2, "0")}`;
function team(opts: { starInjury?: string | null; starRecent?: boolean } = {}) {
  const rows: BoxRow[] = [];
  for (let i = 0; i < 10; i++) {
    const sits = i === 2 || i === 5 || i === 8 || (opts.starRecent === false && i >= 6);
    const inj = i === 9 ? (opts.starInjury === undefined ? "Out" : opts.starInjury) : null;
    rows.push({ pid: "S", date: day(i), team: "LAL", min: sits ? 0 : 32, fga: sits ? 0 : 18, fp: sits ? 0 : 45, inj, name: "Star", pos: ["SG"], q1: sits ? 0 : 600 });
    rows.push({ pid: "B", date: day(i), team: "LAL", min: sits ? 32 : 14, fga: sits ? 16 : 5, fp: sits ? 42 : 14, inj: null, name: "Bench", pos: ["PG", "SG"], q1: sits ? 560 : 120 });
    rows.push({ pid: "K", date: day(i), team: "LAL", min: i === 2 ? 29 : 15, fga: i === 2 ? 10 : 4, fp: i === 2 ? 48 : 14, inj: null, name: "Backup C", pos: ["C"], q1: 100 });
    rows.push({ pid: "R", date: day(i), team: "LAL", min: 30, fga: 12, fp: 30, inj: null, name: "Rostered", pos: ["PF"], q1: 600 });
  }
  return rows;
}
const tonight = new Map([["LAL", "BOS"]]);

describe("tonight's pickups", () => {
  it("finds the bench guard who starts when the star guard sits, from the real 'without' games", () => {
    const picks = tonightPickups(team(), tonight, new Set(["R"]));
    expect(picks.map((p) => p.name)).toEqual(["Bench"]);
    const [p] = picks;
    expect(p.without).toEqual({ n: 3, min: 32, fga: 16, fp: 42, starts: 3 });
    expect(p.projMin).toBe(32);
    expect(p.proj).toBeGreaterThan(30); // close to his 42 without the star, not his 14 with him
    expect(p.nextUp).toBe(true);
    expect(p.outs[0].name).toBe("Star");
    expect(p.opp).toBe("BOS");
  });
  it("a backup center's one big night with a guard out isn't an opening (positions)", () => {
    expect(tonightPickups(team(), tonight, new Set(["R"])).some((p) => p.name === "Backup C")).toBe(false);
    expect(overlap(["C"], ["SG"])).toBe(0.1);
    expect(overlap(["SF", "SG"], ["PG"])).toBe(1);
    expect(overlap(["PF"], ["C"])).toBe(0.45);
  });
  it("skips rostered players and teams with nobody missing", () => {
    expect(tonightPickups(team(), tonight, new Set(["R", "B"]))).toHaveLength(0);
    expect(tonightPickups(team({ starInjury: null }), tonight, new Set(["R"]))).toHaveLength(0);
  });
  it("no listing when tonight isn't better than his usual night", () => {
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
