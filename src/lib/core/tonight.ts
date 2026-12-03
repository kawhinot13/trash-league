/**
 * Tonight's pickups (owner's call 2026-12-02): free agents likely to have a big night because a teammate who plays
 * real minutes is out. Pure: works from this season's box scores (one row per player per team game, including the
 * games he sat out, with his current injury status), tonight's schedule and who's rostered in the league.
 *
 * Owner's call 2026-12-02 (v2, "Kornet had one big game with Castle out: make it positional"):
 *  - Out tonight: an Out/Doubtful player who averages 24+ minutes, has 4+ games, and played in at least one of the
 *    team's last 6 games, at least twice (a long absence is already in everyone's numbers, so it isn't a new opening).
 *  - Freed minutes at HIS spot: every missing player's minutes, weighted by position overlap (same group G/F/C 1,
 *    guard-forward or forward-center 0.45, guard-center 0.1), summed over everyone out.
 *  - Starts: Sleeper's per-game rows have no "started" flag, so a game counts as a start when he played 6.5+ of the
 *    first quarter's 12 minutes (starters play most of the first quarter; the bench comes in late).
 *    "Next man up": the bench player (not a regular starter) with the most minutes at the missing player's spot,
 *    rostered players included, so we never claim a free agent jumps a rostered guy.
 *  - His games WITHOUT those players ("when Reaves sat, Grimes played 34 and took 16 shots") and his big-minute games
 *    (top quarter, 28+; two or more, one big game is a fluke).
 *  - Minutes: the "without" average (2+ games), else his average + freed minutes x (0.5 if next man up, else 0.25),
 *    capped at his season high + 2 and 36. Projection = points per minute (18+ minute games) x minutes, blended toward
 *    his real "without" average (n/(n+2)).
 *  - Listed only with evidence (2+ "without" games, or 10+ freed minutes at his spot and he's next up or started
 *    without them) and a real bump (beats his usual night by 10% + 1.5). Ranked 70% projection + 30% big-minute
 *    average, plus a nudge for a likely start; two per team, eight total.
 */
export type BoxRow = { pid: string; date: string; team: string; min: number; fga: number; fp: number; inj: string | null; name: string; pos: string[]; q1: number };
export type TonightPick = {
  pid: string;
  name: string;
  pos: string;
  team: string;
  opp: string;
  proj: number;
  /** Ranking: 70% tonight's projection, 30% his big-minute upside, plus a nudge for a likely start. */
  score: number;
  projMin: number;
  projShots: number;
  /** His best game this season (league scoring). */
  ceiling: number;
  season: { g: number; mpg: number; fp: number; starts: number };
  /** Games this season without tonight's missing teammates (and how many of them he started). */
  without: { n: number; min: number; fga: number; fp: number; starts: number } | null;
  /** His big-minute games (top quarter, 28+ minutes, at least two). */
  big: { n: number; min: number; fga: number; fp: number } | null;
  /** Missing minutes at his position tonight (weighted by position overlap). */
  freed: number;
  /** First in line for the open spot among the team's bench players. */
  nextUp: boolean;
  outs: { name: string; mpg: number; status: string; pos: string }[];
  /** A questionable starter could also sit (more upside, less certain). */
  maybe: { name: string; mpg: number }[];
};

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const r1 = (x: number) => Math.round(x * 10) / 10;
const OUT = new Set(["Out", "Doubtful", "Suspension", "Suspended"]);
/** A first quarter is 720 seconds; 6.5+ minutes of it means he started. */
export const START_Q1 = 390;
const group = (p: string) => (p === "PG" || p === "SG" || p === "G" ? "G" : p === "C" ? "C" : "F");
const groups = (ps: string[]) => new Set((ps.length ? ps : ["F"]).map(group));
/** How much of a missing player's minutes reach a player, by position (best overlap of their groups). */
export function overlap(a: string[], b: string[]) {
  const W: Record<string, number> = { GG: 1, FF: 1, CC: 1, GF: 0.45, FG: 0.45, FC: 0.45, CF: 0.45, GC: 0.1, CG: 0.1 };
  let w = 0;
  for (const x of groups(a)) for (const y of groups(b)) w = Math.max(w, W[x + y]);
  return w;
}

/** `relaxed`: the "closest calls" for a quiet night: any bump over his usual night, 8+ freed minutes. */
export function tonightPickups(rows: BoxRow[], tonight: Map<string, string>, owned: Set<string>, limit = 8, relaxed = false): TonightPick[] {
  const bump = relaxed ? (u: number) => u + 0.5 : (u: number) => u * 1.1 + 1.5;
  const minFreed = relaxed ? 8 : 10;
  const latest = new Map<string, BoxRow>();
  for (const r of [...rows].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) latest.set(r.pid, r);
  const games = new Map<string, Map<string, BoxRow>>(); // team|date -> pid -> row
  const dates = new Map<string, string[]>(); // team -> dates
  for (const r of rows) {
    const k = `${r.team}|${r.date}`;
    if (!games.has(k)) {
      games.set(k, new Map());
      (dates.get(r.team) ?? dates.set(r.team, []).get(r.team)!).push(r.date);
    }
    games.get(k)!.set(r.pid, r);
  }
  // Only games that were played: Sleeper lists the week's upcoming games too, with empty rows for everyone,
  // which would read as "everyone sat out" (owner's report 2026-12-03: the board went blank mid-week).
  for (const [team, ds] of dates) {
    const real = ds.filter((d) => [...games.get(`${team}|${d}`)!.values()].some((r) => r.min > 0)).sort();
    dates.set(team, real);
  }
  const played = new Map<string, BoxRow[]>();
  for (const r of rows) if (r.min > 0) (played.get(r.pid) ?? played.set(r.pid, []).get(r.pid)!).push(r);
  const mpg = (pid: string) => avg((played.get(pid) ?? []).map((x) => x.min));
  const startRate = (pid: string) => avg((played.get(pid) ?? []).map((x) => (x.q1 >= START_Q1 ? 1 : 0)));
  const out: TonightPick[] = [];

  for (const [team, opp] of tonight) {
    const ds = dates.get(team) ?? [];
    const recent = ds.slice(-6);
    const roster = [...latest.values()].filter((l) => l.team === team);
    const regular = (pid: string) => (played.get(pid)?.length ?? 0) >= 4 && mpg(pid) >= 24;
    // In the rotation lately: played 2+ of the team's last 6 games (someone out for weeks isn't a new opening).
    const playedRecently = (pid: string) => recent.filter((d) => (games.get(`${team}|${d}`)?.get(pid)?.min ?? 0) > 0).length >= 2;
    const outs = roster.filter((l) => OUT.has(l.inj ?? "") && regular(l.pid) && playedRecently(l.pid));
    const maybe = roster.filter((l) => l.inj === "Questionable" && regular(l.pid));
    if (!outs.length) continue;
    const healthy = roster.filter((l) => !OUT.has(l.inj ?? "") && (played.get(l.pid)?.length ?? 0) >= 3);
    // Next man up for each missing player: the bench player (not a regular starter) with the most minutes at his spot.
    const nextUp = new Set<string>();
    for (const o of outs) {
      const bench = healthy.filter((l) => startRate(l.pid) < 0.5 && overlap(l.pos, o.pos) >= 1).sort((a, b) => mpg(b.pid) - mpg(a.pid));
      if (bench[0]) nextUp.add(bench[0].pid);
    }
    for (const c of healthy) {
      if (owned.has(c.pid)) continue;
      const g = played.get(c.pid) ?? [];
      const cm = avg(g.map((x) => x.min));
      if (cm >= 33) continue; // already a big-minute starter: his number is his number
      const freed = outs.reduce((t, o) => t + mpg(o.pid) * overlap(c.pos, o.pos), 0);
      const busy = g.filter((x) => x.min >= 18);
      const mins = busy.reduce((t, x) => t + x.min, 0);
      const fpm = mins ? busy.reduce((t, x) => t + x.fp, 0) / mins : avg(g.map((x) => x.fp)) / Math.max(1, cm);
      const fgam = mins ? busy.reduce((t, x) => t + x.fga, 0) / mins : avg(g.map((x) => x.fga)) / Math.max(1, cm);
      // Team games this season where a missing player at an overlapping spot sat and he played.
      const relevant = outs.filter((o) => overlap(c.pos, o.pos) >= 0.45);
      const wo = ds
        .map((d) => games.get(`${team}|${d}`)!)
        .filter((gm) => relevant.some((o) => (gm.get(o.pid)?.min ?? 0) === 0) && (gm.get(c.pid)?.min ?? 0) > 0)
        .map((gm) => gm.get(c.pid)!);
      const woStarts = wo.filter((x) => x.q1 >= START_Q1).length;
      const up = nextUp.has(c.pid);
      // Evidence, not one lucky night: real "without" games, or a clear opening at his spot he's in line for.
      if (wo.length < 2 && !(freed >= minFreed && (up || woStarts > 0))) continue;
      const sorted = [...g].sort((a, b) => b.min - a.min);
      const cut = Math.max(28, sorted[Math.floor(sorted.length / 4)]?.min ?? 99);
      const bigG = g.filter((x) => x.min >= cut);
      const big = bigG.length >= 2 ? bigG : [];
      const projMin = wo.length >= 2 ? avg(wo.map((x) => x.min)) : Math.min(sorted[0].min + 2, cm + freed * (up ? 0.5 : 0.25), 36);
      if (projMin < 20) continue;
      let proj = fpm * projMin;
      const woAvg = wo.length >= 2 ? avg(wo.map((x) => x.fp)) : 0;
      if (wo.length >= 2) proj = (wo.length / (wo.length + 2)) * woAvg + (2 / (wo.length + 2)) * proj;
      const usual = avg(g.map((x) => x.fp));
      if (Math.max(proj, woAvg) < bump(usual)) continue;
      const upside = big.length ? avg(big.map((x) => x.fp)) : proj;
      const likelyStart = up || (wo.length >= 2 && woStarts / wo.length >= 0.5);
      out.push({
        pid: c.pid,
        name: c.name,
        pos: c.pos[0] ?? "",
        team,
        opp,
        proj: r1(proj),
        score: 0.7 * proj + 0.3 * Math.max(proj, upside) + (likelyStart ? 3 : 0),
        projMin: Math.round(projMin),
        projShots: r1(fgam * projMin),
        ceiling: r1(Math.max(...g.map((x) => x.fp))),
        season: { g: g.length, mpg: r1(cm), fp: r1(usual), starts: g.filter((x) => x.q1 >= START_Q1).length },
        without: wo.length ? { n: wo.length, min: r1(avg(wo.map((x) => x.min))), fga: r1(avg(wo.map((x) => x.fga))), fp: r1(avg(wo.map((x) => x.fp))), starts: woStarts } : null,
        big: big.length ? { n: big.length, min: r1(avg(big.map((x) => x.min))), fga: r1(avg(big.map((x) => x.fga))), fp: r1(avg(big.map((x) => x.fp))) } : null,
        freed: Math.round(freed),
        nextUp: up,
        outs: outs.map((o) => ({ name: o.name, mpg: r1(mpg(o.pid)), status: o.inj ?? "Out", pos: o.pos[0] ?? "" })),
        maybe: maybe.map((o) => ({ name: o.name, mpg: r1(mpg(o.pid)) })),
      });
    }
  }
  // At most two per team, so one injury doesn't fill the list.
  const per = new Map<string, number>();
  return out
    .sort((a, b) => b.score - a.score)
    .filter((p) => {
      const n = (per.get(p.team) ?? 0) + 1;
      per.set(p.team, n);
      return n <= 2;
    })
    .slice(0, limit);
}
