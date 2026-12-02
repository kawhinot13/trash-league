/**
 * Tonight's pickups (owner's call 2026-12-02): free agents likely to have a big night because a teammate who plays
 * real minutes is out. Pure: works from this season's box scores (one row per player per team game, including the
 * games he sat out, with his current injury status), tonight's schedule and who's rostered in the league.
 *
 * For each team playing tonight:
 *  - Out tonight: an Out/Doubtful player who averages 24+ minutes, has 4+ games, and played in at least one of the
 *    team's last 4 games (a season-long absence is already in everyone's numbers, so it isn't a new opening).
 *  - Each free agent on that team: his games WITHOUT those players this season (the split that matters: "when
 *    Reaves sat, Grimes played 34 minutes and took 16 shots"), and his big-minute games (his top quarter, 28+).
 *  - Projected minutes: what he played in the "without" games (2+ of them), else his average plus a share of the
 *    freed minutes, capped at his season high. Projection = his points per minute (18+ minute games) x those
 *    minutes, blended with his actual "without" average (weight n/(n+2)).
 *  - Listed only if that (or his real "without" average) beats his usual night by 10% + 1.5 (a real opening),
 *    ranked 70% projection + 30% his big-minute average (2+ such games; lock-ins keep one big night a week),
 *    at most two per team.
 */
export type BoxRow = { pid: string; date: string; team: string; min: number; fga: number; fp: number; inj: string | null; name: string; pos: string };
export type TonightPick = {
  pid: string;
  name: string;
  pos: string;
  team: string;
  opp: string;
  proj: number;
  /** Ranking: 70% tonight's projection, 30% his big-minute upside. */
  score: number;
  projMin: number;
  projShots: number;
  /** His best game this season (league scoring). */
  ceiling: number;
  season: { g: number; mpg: number; fp: number };
  /** Games this season without tonight's missing teammates. */
  without: { n: number; min: number; fga: number; fp: number } | null;
  /** His big-minute games (top quarter, 28+ minutes). */
  big: { n: number; min: number; fga: number; fp: number } | null;
  outs: { name: string; mpg: number; status: string }[];
  /** A questionable starter could also sit (more upside, less certain). */
  maybe: { name: string; mpg: number }[];
};

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const OUT = new Set(["Out", "Doubtful", "Suspension", "Suspended"]);

export function tonightPickups(rows: BoxRow[], tonight: Map<string, string>, owned: Set<string>, limit = 8): TonightPick[] {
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
  for (const ds of dates.values()) ds.sort();
  const played = new Map<string, BoxRow[]>();
  for (const r of rows) if (r.min > 0) (played.get(r.pid) ?? played.set(r.pid, []).get(r.pid)!).push(r);
  const mpg = (pid: string) => avg((played.get(pid) ?? []).map((x) => x.min));
  const out: TonightPick[] = [];

  for (const [team, opp] of tonight) {
    const ds = dates.get(team) ?? [];
    const recent = ds.slice(-4);
    const roster = [...latest.values()].filter((l) => l.team === team);
    const regular = (pid: string) => (played.get(pid)?.length ?? 0) >= 4 && mpg(pid) >= 24;
    const playedRecently = (pid: string) => recent.some((d) => (games.get(`${team}|${d}`)?.get(pid)?.min ?? 0) > 0);
    const outs = roster.filter((l) => OUT.has(l.inj ?? "") && regular(l.pid) && playedRecently(l.pid));
    const maybe = roster.filter((l) => l.inj === "Questionable" && regular(l.pid));
    if (!outs.length) continue;
    const vacancy = outs.reduce((t, l) => t + mpg(l.pid), 0);
    for (const c of roster) {
      if (owned.has(c.pid) || OUT.has(c.inj ?? "")) continue;
      const g = played.get(c.pid) ?? [];
      if (g.length < 3) continue;
      const cm = avg(g.map((x) => x.min));
      if (cm >= 33) continue; // already a big-minute starter: his number is his number
      const busy = g.filter((x) => x.min >= 18);
      const mins = busy.reduce((t, x) => t + x.min, 0);
      const fpm = mins ? busy.reduce((t, x) => t + x.fp, 0) / mins : avg(g.map((x) => x.fp)) / Math.max(1, cm);
      const fgam = mins ? busy.reduce((t, x) => t + x.fga, 0) / mins : avg(g.map((x) => x.fga)) / Math.max(1, cm);
      // Team games this season where at least one of tonight's missing players sat and he played.
      const wo = ds
        .map((d) => games.get(`${team}|${d}`)!)
        .filter((gm) => outs.some((o) => (gm.get(o.pid)?.min ?? 0) === 0) && (gm.get(c.pid)?.min ?? 0) > 0)
        .map((gm) => gm.get(c.pid)!);
      const sorted = [...g].sort((a, b) => b.min - a.min);
      const cut = Math.max(28, sorted[Math.floor(sorted.length / 4)]?.min ?? 99);
      const big = g.filter((x) => x.min >= cut);
      const high = sorted[0].min;
      const projMin = wo.length >= 2 ? avg(wo.map((x) => x.min)) : Math.min(high, cm + 0.3 * vacancy, 36);
      if (projMin < 20) continue;
      let proj = fpm * projMin;
      if (wo.length >= 2) proj = (wo.length / (wo.length + 2)) * avg(wo.map((x) => x.fp)) + (2 / (wo.length + 2)) * proj;
      // Only a real opening counts: tonight has to beat his usual night clearly (a teammate out most of the
      // season leaves his usual night unchanged).
      const usual = avg(g.map((x) => x.fp));
      const woAvg = wo.length >= 2 ? avg(wo.map((x) => x.fp)) : 0;
      if (Math.max(proj, woAvg) < usual * 1.1 + 1.5) continue;
      // Lock-ins keep one big night, so rank by tonight's projection plus his big-minute upside.
      // One big game is a fluke, two is a pattern.
      const upside = big.length >= 2 ? avg(big.map((x) => x.fp)) : proj;
      out.push({
        pid: c.pid,
        name: c.name,
        pos: c.pos,
        team,
        opp,
        proj: Math.round(proj * 10) / 10,
        score: 0.7 * proj + 0.3 * Math.max(proj, upside),
        projMin: Math.round(projMin),
        projShots: Math.round(fgam * projMin * 10) / 10,
        ceiling: Math.round(Math.max(...g.map((x) => x.fp)) * 10) / 10,
        season: { g: g.length, mpg: Math.round(cm * 10) / 10, fp: Math.round(avg(g.map((x) => x.fp)) * 10) / 10 },
        without: wo.length ? { n: wo.length, min: r1(avg(wo.map((x) => x.min))), fga: r1(avg(wo.map((x) => x.fga))), fp: r1(avg(wo.map((x) => x.fp))) } : null,
        big: big.length ? { n: big.length, min: r1(avg(big.map((x) => x.min))), fga: r1(avg(big.map((x) => x.fga))), fp: r1(avg(big.map((x) => x.fp))) } : null,
        outs: outs.map((o) => ({ name: o.name, mpg: r1(mpg(o.pid)), status: o.inj ?? "Out" })),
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
const r1 = (x: number) => Math.round(x * 10) / 10;
