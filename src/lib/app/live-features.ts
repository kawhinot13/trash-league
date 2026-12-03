import "server-only";
import { earliestTotals, verifiedWeeks, type OfficialSnap } from "@/lib/core/official";
import { cacheLife } from "next/cache";
import { db, hasDb } from "@/lib/app/db";
import { sleeper } from "@/lib/app/sleeper";
import * as coreFO from "@/lib/core/front-office";
import * as coreLive from "@/lib/core/live";
import * as corePower from "@/lib/core/power";
import * as coreForecast from "@/lib/core/forecast";
import { healthy, profile } from "@/lib/fo-analysis";
import * as coreStandings from "@/lib/core/standings";
import { tonightPickups, type BoxRow } from "@/lib/core/tonight";
import type { LiveSource } from "@/lib/core/live-source";
import type { Sport } from "@/lib/core/sport";
import type { Dataset, Standing } from "@/lib/core/types";

/**
 * The Trash site's live features for any Rafterlore league: the live table, this week's pairings,
 * the waiver wire, the front office and power rankings. Every Sleeper call goes through the
 * shared throttle; league-independent responses (box scores, projections, trending players) are
 * shared between leagues for a few minutes, so ten leagues don't fetch the same stats ten times.
 */
const SHARED = /^\/(stats|projections|schedule)\/|^\/v1\/players\/(nba|nfl)\/trending|^\/v1\/state\//;
const memo = new Map<string, { at: number; p: Promise<unknown> }>();
const get = <T,>(path: string): Promise<T> => {
  if (!SHARED.test(path)) return sleeper<T>(path);
  const hit = memo.get(path);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.p as Promise<T>;
  const p = sleeper<T>(path);
  p.catch(() => memo.delete(path));
  memo.set(path, { at: Date.now(), p });
  while (memo.size > 40) memo.delete(memo.keys().next().value!);
  return p;
};
const source = (leagueId: string, sport: Sport = "nba"): LiveSource => ({ leagueId, get, idOf: (u) => u.user_id, sport });

/** The nightly official snapshots, per manager. */
async function officialSnaps(leagueId: string): Promise<OfficialSnap[]> {
  "use cache: remote";
  cacheLife("minutes");
  if (!hasDb()) return [];
  const sql = await db();
  const rows = await sql<{ owner_id: string | null; roster_id: number; weeks_done: number; pf: string; pa: string | null; taken_on: Date | string }[]>`
    select owner_id, roster_id, weeks_done, pf, pa, taken_on from pf_snapshots where league_id = ${leagueId}`;
  return rows.map((r) => ({
    key: r.owner_id ?? `r${r.roster_id}`,
    weeksDone: r.weeks_done,
    pf: Number(r.pf),
    pa: r.pa === null ? null : Number(r.pa),
    day: typeof r.taken_on === "string" ? r.taken_on : r.taken_on.toISOString().slice(0, 10),
  }));
}

/** Official points-for totals after k finished weeks, per manager (earliest snapshot of each). */
async function snapshotTotals(leagueId: string): Promise<Record<number, Record<string, number>>> {
  const out: Record<number, Record<string, number>> = {};
  for (const [k, m] of earliestTotals(await officialSnaps(leagueId))) for (const [key, s] of m) (out[k] ??= {})[key] = s.pf;
  return out;
}

export async function liveTable(leagueId: string, fallback: Standing[], sport: Sport = "nba") {
  "use cache: remote";
  cacheLife("minutes");
  const totals = await snapshotTotals(leagueId).catch(() => ({}) as Record<number, Record<string, number>>);
  return coreStandings.liveStandings(source(leagueId, sport), fallback, (k) => totals[k] ?? null);
}

export async function pairings(leagueId: string, sport: Sport = "nba") {
  "use cache: remote";
  cacheLife("minutes");
  return coreLive.weekPairings(source(leagueId, sport));
}

export async function waivers(leagueId: string, sport: Sport = "nba") {
  "use cache: remote";
  cacheLife("minutes");
  return coreLive.waiverIntel(source(leagueId, sport));
}

export async function frontOffice(leagueId: string, sport: Sport = "nba") {
  "use cache: remote";
  cacheLife("hours");
  return coreFO.frontOffice(source(leagueId, sport));
}

/** Power rankings: live table + front office + this season's lineups + exact weekly scores. */
export async function power(leagueId: string, d: Dataset, sport: Sport = "nba") {
  const cur = d.league.seasons[d.league.seasons.length - 1];
  const [{ rows: table, week }, fo, snaps] = await Promise.all([
    liveTable(leagueId, cur.standings, sport),
    frontOffice(leagueId, sport),
    officialSnaps(leagueId).catch(() => [] as OfficialSnap[]),
  ]);
  // Only proven weekly scores (core/official.ts); a week with any team unproven sits out.
  const verified = verifiedWeeks(snaps);
  const officialWeek = (w: number) => {
    const m = verified.get(w);
    return m && m.size === table.length ? m : null;
  };
  const lines = d.extras.seasons[d.extras.seasons.length - 1]?.lineups ?? {};
  const nick = (id: string) => d.league.managers.find((m) => m.id === id)?.nick ?? id;
  return corePower.powerRankings({ table, week, fo, lines, officialWeek, nick });
}

/** The season's remaining schedule (static once set, so kept for hours). */
async function schedule(leagueId: string, from: number, to: number, sport: Sport) {
  "use cache: remote";
  cacheLife("hours");
  return coreLive.scheduleWeeks(source(leagueId, sport), from, to);
}

/** The Forecast (core/forecast.ts): title line from history, strength now, the season played out. */
export async function forecastLive(leagueId: string, d: Dataset, sport: Sport = "nba") {
  "use cache: remote";
  cacheLife({ stale: 300, revalidate: 1800, expire: 86_400 });
  const cur = d.league.seasons[d.league.seasons.length - 1];
  const [{ rows: table }, fo, snaps] = await Promise.all([
    liveTable(leagueId, cur.standings, sport),
    frontOffice(leagueId, sport),
    officialSnaps(leagueId).catch(() => [] as OfficialSnap[]),
  ]);
  if (!table.length || !fo?.teams.length) return null;
  const perWeek = cur.median ? 2 : 1;
  const done = Math.max(0, ...table.map((r) => (r.w + r.l + r.t) / perWeek));
  const regWeeks = cur.regWeeks ?? Math.max(done, 1);
  const playoffTeams = cur.playoffTeams ?? Math.min(6, table.length);
  const games = await schedule(leagueId, done + 1, regWeeks, sport);
  const lineup = new Map(fo.teams.map((t) => [t.id, profile(t, fo.players, fo.slots, sport, healthy).lineup.total]));
  // Current form: the last three proven weekly scores (core/official.ts), only when every team has them.
  const verified = verifiedWeeks(snaps);
  const recentWeeks = [...verified.keys()].filter((w) => w <= done && verified.get(w)!.size === table.length).sort((a, b) => b - a).slice(0, 3);
  const recent = recentWeeks.length
    ? new Map(table.map((r) => [r.manager, recentWeeks.reduce((s, w) => s + (verified.get(w)!.get(r.manager) ?? 0), 0) / recentWeeks.length]))
    : undefined;
  const line = coreForecast.titleLine(d);
  const f = coreForecast.forecast({ table, lineup, schedule: games, regWeeks, playoffTeams, median: cur.median, recent, line });
  return { ...f, line, done, regWeeks, playoffTeams, recentWeeks: recentWeeks.length };
}

type StatRow = { player_id: string; date: string | null; team?: string; stats: Record<string, number> | null; player?: { first_name?: string; last_name?: string; fantasy_positions?: string[]; injury_status?: string | null } };

/**
 * Tonight's pickups (basketball): free agents on teams playing tonight whose regular-minutes teammate is out
 * (core/tonight.ts). Sleeper's box scores carry a row for every player in every game, sat out or not, with his
 * current injury status. Straight from Sleeper (no database), refreshed every 15 minutes as injury news lands.
 */
export async function tonight(leagueId: string, sport: Sport = "nba") {
  "use cache: remote";
  cacheLife({ stale: 300, revalidate: 900, expire: 3600 });
  if (sport !== "nba") return null;
  const state = await get<{ week: number; season: string }>(`/v1/state/nba`);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
  const [lg, rosters, schedule, ...weeks] = await Promise.all([
    get<{ scoring_settings: Record<string, number> }>(`/v1/league/${leagueId}`),
    get<{ players: string[] | null }[]>(`/v1/league/${leagueId}/rosters`),
    get<{ date: string; status: string; home?: { team?: string }; away?: { team?: string } }[]>(`/schedule/nba/regular/${state.season}`),
    ...Array.from({ length: Math.max(1, state.week) }, (_, i) => get<StatRow[] | null>(`/stats/nba/${state.season}/${i + 1}?season_type=regular`).catch(() => null)),
  ]);
  const games = new Map<string, string>();
  for (const g of schedule ?? [])
    if (g.date === today && g.status !== "complete" && g.home?.team && g.away?.team) {
      games.set(g.home.team, g.away.team);
      games.set(g.away.team, g.home.team);
    }
  if (!games.size) return { today, games: 0, picks: [], close: [] };
  const sc = lg.scoring_settings ?? {};
  const fp = (st: Record<string, number>) => Object.entries(sc).reduce((t, [k, w]) => t + (st[k] ?? 0) * w, 0);
  const rows: BoxRow[] = [];
  for (const wk of weeks)
    for (const r of wk ?? []) {
      if (!r.date || !r.team || r.player_id.startsWith("TEAM") || r.player?.fantasy_positions?.includes("TEAM")) continue;
      const st = r.stats ?? {};
      rows.push({
        pid: r.player_id,
        date: r.date,
        team: r.team,
        min: st.min ?? 0,
        fga: st.fga ?? 0,
        fp: fp(st),
        inj: r.player?.injury_status ?? null,
        name: `${r.player?.first_name ?? ""} ${r.player?.last_name ?? ""}`.trim(),
        pos: r.player?.fantasy_positions ?? [],
        q1: st.q1_sp ?? 0,
      });
    }
  const owned = new Set(rosters.flatMap((r) => r.players ?? []));
  const picks = tonightPickups(rows, games, owned);
  // A quiet night: show the closest calls (lower bar, labelled as long shots) instead of an empty card.
  const close = picks.length ? [] : tonightPickups(rows, games, owned, 3, true);
  return { today, games: games.size / 2, picks, close };
}
