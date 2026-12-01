import { lastCode, lockIn, myGuys, redrafts, tradeCourt, yearsOf } from "@/lib/core/extras";
import type { Dataset } from "@/lib/core/types";

/**
 * The advent calendar (owner's call 2026-12-01): 24 doors, each hiding a fact from the league's own history.
 * Pure: every gift is worked out from the dataset; a gift the league can't support (no trades yet, no finished
 * season...) falls back to a spare so every door always has something behind it.
 */

/** How the gift is revealed once the door swings open. */
export type Reveal = "countup" | "slot" | "stamp" | "flip" | "scratch" | "unwrap" | "globe" | "burst";

export type GiftItem = { label: string; sub?: string; who?: string; pid?: string };
export type Gift = {
  day: number;
  reveal: Reveal;
  /** Small label over the title ("The heist"). */
  tag: string;
  title: string;
  /** The big number or name the reveal lands on. */
  big: string;
  unit?: string;
  line: string;
  /** Managers (ids) and players (pids) to picture. */
  who?: string[];
  pids?: string[];
  /** Slot machine: the names that spin before landing on `big`. */
  reel?: string[];
  /** Unwrap: the items that rise out of the box. */
  items?: GiftItem[];
  /** From Sleeper's weekly lineups (shown with "per Sleeper"). */
  perSleeper?: boolean;
  /** What's behind the door: a league moment, a mini-game, trivia, a fortune cookie, an ugly sweater or the Secret Santa draw. */
  kind?: Kind;
  game?: { skin: Skin; seconds: number; speed: number };
  trivia?: { q: string; options: string[]; answer: number; fact: string };
  /** Sweater: the league's teams to knit for. */
  teams?: { id: string; team: string }[];
  /** Snowball fight: the managers who pop up from the snow forts. */
  cast?: { id: string; nick: string }[];
};
export type Kind = "stat" | "game" | "trivia" | "fortune" | "sweater" | "santa";
export type Skin = "ornaments" | "snowballs" | "presents" | "stars" | "fight";

/** "A", "A and B", "A, B and C". */
const and = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const round = (x: number) => Math.round(x).toLocaleString("en-US");
const one = (x: number) => (Math.round(x * 10) / 10).toLocaleString("en-US");

/** `start`: what a week in the starting lineup is called in this league ("lock-in", "start"). */
export function adventGifts(d: Dataset, start = "lock-in"): Gift[] {
  const nick = (id: string) => d.league.managers.find((m) => m.id === id)?.nick ?? "Someone";
  const pname = (pid: string) => d.extras.players[pid]?.[0] ?? "A mystery player";
  const years = yearsOf(d);
  const nicks = d.league.managers.map((m) => m.nick);
  const reel = (winner: string) => [...nicks.filter((n) => n !== winner).slice(0, 7), winner];
  const done = d.league.seasons.filter((s) => s.status === "complete");
  const champs = d.league.seasons.filter((s) => s.champion);
  const court = tradeCourt(d);
  const lock = lockIn(d);
  const guys = myGuys(d);
  const drafts = redrafts(d).filter((r) => !r.live);
  const starts = `${start}s`;

  type Make = (day: number) => Omit<Gift, "day"> | null;
  const makers: Make[] = [
    // 1
    () => ({
      reveal: "countup",
      tag: "Opening night",
      title: "The league in numbers",
      big: String(d.league.seasons.length),
      unit: d.league.seasons.length === 1 ? "season" : "seasons",
      line: `${d.league.managers.length} managers, ${d.league.totals.trades.toLocaleString("en-US")} trades and ${new Set(champs.map((s) => s.champion)).size || "no"} different champions so far. Twenty-three more doors to go.`,
    }),
    // 2
    () => {
      let best: { who: string; pid: string; pts: number; code: string; week: string } | null = null;
      for (const s of d.extras.seasons)
        for (const [week, w] of Object.entries(s.weekly ?? {}))
          for (const [who, pid, pts] of w.top) if (!best || pts > best.pts) best = { who, pid, pts, code: s.code, week };
      return best
        ? {
            reveal: "burst",
            tag: "Biggest night",
            title: `The best ${start} ever`,
            big: one(best.pts),
            unit: "points",
            line: `${pname(best.pid)} for ${nick(best.who)}, ${years[best.code]} week ${best.week}. Nobody has topped it.`,
            who: [best.who],
            pids: [best.pid],
            perSleeper: true,
          }
        : null;
    },
    // 3
    () => {
      const t = court.trades.filter((x) => x.winner).sort((a, b) => b.margin - a.margin)[0];
      if (!t) return null;
      const win = t.sides.find((s) => s.who === t.winner)!;
      const lose = t.sides.find((s) => s.who !== t.winner);
      return {
        reveal: "slot",
        tag: "The heist",
        title: "Who won the most lopsided trade?",
        big: nick(win.who),
        line: `${years[t.code]}, week ${t.week}: got ${and(win.got.filter((p) => !p.startsWith("pick:")).map(pname)) || "picks"}${lose ? ` from ${nick(lose.who)}` : ""} and won it by ${round(t.margin)}.`,
        who: [win.who],
        pids: win.got.filter((p) => !p.startsWith("pick:")).slice(0, 2),
        reel: reel(nick(win.who)),
        perSleeper: true,
      };
    },
    // 4
    () => {
      const c = lock.crimes[0];
      return c
        ? {
            reveal: "stamp",
            tag: "Exhibit A",
            title: "The worst bench crime",
            big: round(c.opt - c.act),
            unit: "points left on the bench",
            line: `${nick(c.id)}, ${c.years} week ${c.week}: scored ${round(c.act)} when the best lineup was ${round(c.opt)}.`,
            who: [c.id],
            perSleeper: true,
          }
        : null;
    },
    // 5
    () =>
      champs.length
        ? {
            reveal: "unwrap",
            tag: "Banners",
            title: "Every champion",
            big: String(champs.length),
            unit: champs.length === 1 ? "title" : "titles",
            line: "Every ring this league has handed out, oldest first.",
            items: champs.map((s) => ({ label: nick(s.champion!), sub: s.years, who: s.champion! })),
            who: champs.map((s) => s.champion!),
          }
        : null,
    // 6
    () => {
      const s = drafts.map((r) => ({ ...r.steal, years: r.years })).sort((a, b) => b.no - b.redo - (a.no - a.redo))[0];
      return s && s.no > s.redo
        ? {
            reveal: "flip",
            tag: "Draft steal",
            title: "The best value pick ever",
            big: pname(s.pid),
            line: `${nick(s.by)} took him at pick ${s.no} in ${s.years}. Redone by what everyone scored, he goes ${ordinal(s.redo)}.`,
            who: [s.by],
            pids: [s.pid],
          }
        : null;
    },
    // 7
    () => {
      const b = drafts.map((r) => ({ ...r.bust, years: r.years })).sort((a, b) => b.redo - b.no - (a.redo - a.no))[0];
      return b && b.redo > b.no
        ? {
            reveal: "scratch",
            tag: "Lump of coal",
            title: "The biggest draft bust",
            big: pname(b.pid),
            line: `${nick(b.by)} spent pick ${b.no} on him in ${b.years}. Redone, he goes ${ordinal(b.redo)}.`,
            who: [b.by],
            pids: [b.pid],
          }
        : null;
    },
    // 8
    () => {
      let best: { who: string; pid: string; weeks: number; seasons: number } | null = null;
      for (const g of guys) for (const x of g.most) if (!best || x.weeks > best.weeks) best = { who: g.id, pid: x.pid, weeks: x.weeks, seasons: x.seasons.length };
      return best
        ? {
            reveal: "globe",
            tag: "Ride or die",
            title: "The longest relationship",
            big: `${round(best.weeks)}`,
            unit: "weeks together",
            line: `${nick(best.who)} and ${pname(best.pid)}, across ${best.seasons} season${best.seasons === 1 ? "" : "s"}. Nobody has kept anyone longer.`,
            who: [best.who],
            pids: [best.pid],
          }
        : null;
    },
    // 9
    () => {
      let best: { who: string; pid: string; pts: number; code: string; week: string } | null = null;
      for (const s of d.extras.seasons)
        for (const [week, w] of Object.entries(s.weekly ?? {}))
          for (const [who, pid, pts] of w.adds) if (!best || pts > best.pts) best = { who, pid, pts, code: s.code, week };
      return best && best.pts > 0
        ? {
            reveal: "burst",
            tag: "Waiver wire gold",
            title: "The best pickup week",
            big: pname(best.pid),
            line: `Picked up by ${nick(best.who)} in ${years[best.code]} week ${best.week} and put up ${one(best.pts)} right away.`,
            who: [best.who],
            pids: [best.pid],
            perSleeper: true,
          }
        : null;
    },
    // 10
    () => {
      const rows = done.flatMap((s) => s.standings.map((r) => ({ ...r, years: s.years })));
      const top = rows.sort((a, b) => b.pf - a.pf)[0];
      return top
        ? {
            reveal: "countup",
            tag: "Points machine",
            title: "The highest-scoring season",
            big: round(top.pf),
            unit: "points for",
            line: `${nick(top.manager)} in ${top.years}, official points for. Went ${top.w}-${top.l}${top.t ? `-${top.t}` : ""}.`,
            who: [top.manager],
          }
        : null;
    },
    // 11
    () => {
      const r = lock.rows.filter((x) => x.weeks >= 8)[0];
      return r
        ? {
            reveal: "stamp",
            tag: "Sniper",
            title: "The best lineup setter",
            big: `${one(r.eff * 100)}%`,
            unit: "of the best possible lineup",
            line: `${nick(r.id)}, all time. ${r.perfect} near-perfect week${r.perfect === 1 ? "" : "s"}.`,
            who: [r.id],
            perSleeper: true,
          }
        : null;
    },
    // 12
    () => {
      const m = [...d.league.managers].sort((a, b) => b.trades - a.trades)[0];
      return m && m.trades > 0
        ? {
            reveal: "slot",
            tag: "Can't stop dealing",
            title: "Who has made the most trades?",
            big: m.nick,
            line: `${m.trades} trades and counting. Their phone is always on.`,
            who: [m.id],
            reel: reel(m.nick),
          }
        : null;
    },
    // 13
    () => {
      // Champions first (the best ringless manager gets the next door).
      const pool = d.league.managers.filter((x) => x.seasons.length >= 1);
      const m = [...(pool.some((x) => x.titles.length) ? pool.filter((x) => x.titles.length) : pool)].sort((a, b) => b.pct - a.pct)[0];
      return m
        ? {
            reveal: "countup",
            tag: "Winningest",
            title: champs.length ? "The best record of any champion" : "The best record of all time",
            big: `${one(m.pct * 100)}%`,
            unit: "wins",
            line: `${m.nick}: ${m.w}-${m.l}${m.t ? `-${m.t}` : ""} over ${m.seasons.length} season${m.seasons.length === 1 ? "" : "s"}${m.titles.length ? `, ${m.titles.length} title${m.titles.length === 1 ? "" : "s"}` : ""}.`,
            who: [m.id],
          }
        : null;
    },
    // 14
    () => {
      const m = [...d.league.managers].filter((x) => !x.titles.length && x.seasons.length >= 2).sort((a, b) => b.pct - a.pct)[0];
      return m && champs.length
        ? {
            reveal: "scratch",
            tag: "Still waiting",
            title: "The best manager without a ring",
            big: m.nick,
            line: `${one(m.pct * 100)}% wins, ${m.playoffs} playoff trip${m.playoffs === 1 ? "" : "s"}, zero titles. Santa, please.`,
            who: [m.id],
          }
        : null;
    },
    // 15
    () => {
      const p = [...(d.league.partners ?? [])].sort((a, b) => b.n - a.n)[0];
      return p && p.n > 1
        ? {
            reveal: "globe",
            tag: "Besties",
            title: "The favourite trade partners",
            big: String(p.n),
            unit: "trades with each other",
            line: `${nick(p.a)} and ${nick(p.b)}. Get a room.`,
            who: [p.a, p.b],
          }
        : null;
    },
    // 16
    () => {
      let best: { who: string; n: number; code: string } | null = null;
      for (const s of d.extras.seasons) for (const [who, n] of Object.entries(s.adds ?? {})) if (!best || n > best.n) best = { who, n, code: s.code };
      return best && best.n > 0
        ? {
            reveal: "slot",
            tag: "Waiver addict",
            title: "Most pickups in one season",
            big: nick(best.who),
            line: `${best.n} pickups in ${years[best.code]}. The waiver wire knows them by name.`,
            who: [best.who],
            reel: reel(nick(best.who)),
          }
        : null;
    },
    // 17
    () => {
      let best: { who: string; pid: string; pts: number; starts: number } | null = null;
      for (const g of guys) for (const x of g.best) if (!best || x.pts > best.pts) best = { who: g.id, pid: x.pid, pts: x.pts, starts: x.starts };
      return best
        ? {
            reveal: "flip",
            tag: "Franchise player",
            title: "The most points for one manager",
            big: pname(best.pid),
            line: `${round(best.pts)} points in ${nick(best.who)}'s lineup over ${best.starts} ${best.starts === 1 ? start : starts}.`,
            who: [best.who],
            pids: [best.pid],
            perSleeper: true,
          }
        : null;
    },
    // 18
    () => {
      const r = [...lock.rows].sort((a, b) => b.perfect - a.perfect)[0];
      return r && r.perfect > 0
        ? {
            reveal: "countup",
            tag: "Flawless",
            title: "Most near-perfect weeks",
            big: String(r.perfect),
            unit: "weeks at 97%+ of the best lineup",
            line: `${nick(r.id)} keeps getting it right.`,
            who: [r.id],
            perSleeper: true,
          }
        : null;
    },
    // 19
    () => {
      const s = d.league.seasons.find((x) => x.code === lastCode(d));
      const hot = (s?.standings ?? [])
        .map((r) => ({ ...r, n: /^W(\d+)$/.test(r.streak ?? "") ? Number(r.streak!.slice(1)) : 0 }))
        .sort((a, b) => b.n - a.n)[0];
      return hot && hot.n >= 2
        ? {
            reveal: "burst",
            tag: "On fire",
            title: "The hottest team right now",
            big: `${hot.n} straight`,
            unit: "wins",
            line: `${nick(hot.manager)} is ${hot.w}-${hot.l}${hot.t ? `-${hot.t}` : ""} in ${s!.years}. Somebody cool them off.`,
            who: [hot.manager],
          }
        : null;
    },
    // 20
    () => {
      const m = [...d.league.managers].sort((a, b) => b.playoffs - a.playoffs)[0];
      return m && m.playoffs > 0
        ? {
            reveal: "unwrap",
            tag: "Always there",
            title: "Most playoff trips",
            big: String(m.playoffs),
            unit: "playoff trips",
            line: `${m.nick} shows up every spring.`,
            items: m.seasons.filter((s) => /champion|runner|final/i.test(s.finish)).map((s) => ({ label: years[s.code] ?? s.code, sub: s.finish, who: m.id })),
            who: [m.id],
          }
        : null;
    },
    // 21
    () => {
      const rows = done.flatMap((s) => s.standings.map((r) => ({ ...r, years: s.years }))).filter((r) => r.pf > 0);
      const low = rows.sort((a, b) => a.pf - b.pf)[0];
      return low
        ? {
            reveal: "scratch",
            tag: "Coal",
            title: "The lowest-scoring season",
            big: nick(low.manager),
            line: `${round(low.pf)} official points for in ${low.years}, ${low.w}-${low.l}${low.t ? `-${low.t}` : ""}. We don't talk about it.`,
            who: [low.manager],
          }
        : null;
    },
    // 22
    () => {
      const n = new Map<string, number>();
      for (const s of d.extras.seasons) for (const t of s.trades) for (const ps of Object.values(t.sides)) for (const p of ps) if (!p.startsWith("pick:")) n.set(p, (n.get(p) ?? 0) + 1);
      const top = [...n].sort((a, b) => b[1] - a[1])[0];
      return top && top[1] > 1
        ? {
            reveal: "flip",
            tag: "Passport stamps",
            title: "The most traded player",
            big: pname(top[0]),
            line: `Traded ${top[1]} times. Never unpack.`,
            pids: [top[0]],
          }
        : null;
    },
    // 23
    () => {
      const by = new Map<string, Set<string>>();
      for (const s of d.extras.seasons) for (const [who, ps] of Object.entries(s.guys ?? {})) for (const p of Object.keys(ps)) (by.get(p) ?? by.set(p, new Set()).get(p)!).add(who);
      const top = [...by].sort((a, b) => b[1].size - a[1].size)[0];
      return top && top[1].size > 2
        ? {
            reveal: "globe",
            tag: "Journeyman",
            title: "On the most different teams",
            big: pname(top[0]),
            line: `Rostered by ${top[1].size} different managers. Everybody's had a turn.`,
            pids: [top[0]],
            who: [...top[1]].slice(0, 5),
          }
        : null;
    },
    // 24
    () => {
      const tot = new Map<string, number>();
      for (const s of d.extras.seasons) for (const ps of Object.values(s.guys ?? {})) for (const [p, [, , pts]] of Object.entries(ps)) tot.set(p, (tot.get(p) ?? 0) + pts);
      const top = [...tot].sort((a, b) => b[1] - a[1])[0];
      return top
        ? {
            reveal: "burst",
            tag: "Christmas Eve",
            title: "The league's all-time MVP",
            big: pname(top[0]),
            line: `${round(top[1])} points in this league's starting lineups, more than anyone, ever. Merry Christmas.`,
            pids: [top[0]],
            perSleeper: true,
          }
        : null;
    },
  ];

  // Spares for league moments a league can't fill yet.
  const spare: Omit<Gift, "day"> = { reveal: "burst", tag: "Snow day", title: "A day off", big: "❄", line: "Nothing to dig up here yet. Go play today's games instead." };
  const stat = (i: number, day: number): Omit<Gift, "day"> => {
    try {
      return { kind: "stat", ...(makers[i](day) ?? spare) };
    } catch {
      return { kind: "stat", ...spare };
    }
  };
  // History doors (index into makers): heist 2, bench crime 3, champions 4, draft bust 6, ride or die 7, franchise 16, MVP 23.
  const nba = d.sport !== "nfl";
  const bank = nba ? [...NBA_TRIVIA, ...HOLIDAY_TRIVIA] : [...NFL_TRIVIA, ...HOLIDAY_TRIVIA];
  let tq = 0;
  const trivia = (): Omit<Gift, "day"> => {
    const t = bank[tq++ % bank.length];
    return { kind: "trivia", reveal: "flip", tag: "Holiday trivia", title: t.q, big: t.options[t.answer], line: t.fact, trivia: t };
  };
  let fq = 0;
  const active = d.league.seasons.at(-1)?.standings.map((r) => r.manager).filter((id) => d.league.managers.some((m) => m.id === id)) ?? [];
  const fortune = (named: boolean, day: number): Omit<Gift, "day"> => {
    const pool = named && active.length ? NAMED_FORTUNES : FORTUNES;
    const f = pool[(day * 7 + fq++) % pool.length];
    const who = active.length ? active[(day * 5) % active.length] : null;
    return { kind: "fortune", reveal: "burst", tag: named ? "The league's fortune" : "Fortune cookie", title: "Crack it open", big: "🥠", line: who ? f.replace("{name}", nick(who)) : f.replace("{name}", "Someone"), ...(named && who ? { who: [who] } : {}) };
  };
  const game = (skin: Skin, seconds: number, speed: number, title: string): Omit<Gift, "day"> => ({
    kind: "game",
    reveal: "burst",
    tag: "Mini-game",
    title,
    big: "▶",
    line: skin === "snowballs" ? "Pop the snowballs before they hit the ground. Don't touch the coal." : `Tap the falling ${skin} to catch them. Don't touch the coal.`,
    game: { skin, seconds, speed },
  });
  const fight = (seconds: number, speed: number, title: string): Omit<Gift, "day"> =>
    active.length >= 2
      ? {
          kind: "game",
          reveal: "burst",
          tag: "Snowball fight",
          title,
          big: "❄",
          line: "The league is hiding behind the snow forts. Peg whoever pops up. Hit Santa and you're on the naughty list.",
          game: { skin: "fight", seconds, speed },
          cast: active.map((id) => ({ id, nick: nick(id) })),
        }
      : game("snowballs", seconds, speed, "Snowball pop");
  const teams = active.map((id) => ({ id, team: d.league.seasons.at(-1)?.standings.find((r) => r.manager === id)?.team || nick(id) }));
  const sweater = (): Omit<Gift, "day"> =>
    teams.length ? { kind: "sweater", reveal: "unwrap", tag: "Ugly sweater", title: "Knit one for your team", big: "🧶", line: "Pick a team and the elves get knitting. Screenshot it for the group chat.", teams } : trivia();
  const santa = (): Omit<Gift, "day"> => {
    if (active.length < 3) return trivia();
    // A seeded shuffle where nobody draws themselves (each gives to the next one around the circle).
    const order = [...active].sort((a, b) => hash(`santa|${a}`) - hash(`santa|${b}`));
    const items = order.map((id, i) => ({ label: nick(id), sub: `gives to ${nick(order[(i + 1) % order.length])}`, who: id }));
    return { kind: "santa", reveal: "unwrap", tag: "Secret Santa", title: "The draw is in", big: "🎅", line: "Names out of the hat, the whole league. No take-backs.", items };
  };
  const plan: ((day: number) => Omit<Gift, "day">)[] = [
    () => fight(20, 1, "Snowball fight"),
    () => trivia(),
    (n) => stat(2, n),
    (n) => fortune(false, n),
    () => sweater(),
    () => trivia(),
    (n) => stat(3, n),
    () => game("snowballs", 15, 1.2, "Snowball pop"),
    () => santa(),
    () => trivia(),
    (n) => fortune(true, n),
    (n) => stat(4, n),
    () => game("presents", 15, 1.35, "Present grab"),
    () => trivia(),
    (n) => stat(6, n),
    (n) => fortune(true, n),
    () => trivia(),
    () => game("stars", 15, 1.5, "Catch the stars"),
    (n) => stat(7, n),
    () => trivia(),
    (n) => fortune(false, n),
    (n) => stat(16, n),
    () => fight(20, 1.6, "The rematch"),
    (n) => stat(23, n),
  ];
  return plan.map((make, i) => ({ day: i + 1, ...make(i + 1) }));
}

function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

type Trivia = { q: string; options: string[]; answer: number; fact: string };
/** NBA on Christmas: only facts that are settled history. */
const NBA_TRIVIA: Trivia[] = [
  { q: "Who has scored the most points on Christmas Day in NBA history?", options: ["Kobe Bryant", "LeBron James", "Oscar Robertson", "Kevin Durant"], answer: 1, fact: "LeBron passed Kobe in 2022 and has kept adding to it." },
  { q: "Which team has played the most Christmas Day games?", options: ["Lakers", "Celtics", "Knicks", "Warriors"], answer: 2, fact: "The Knicks have been on the Christmas slate since the very first one." },
  { q: "Who has the highest-scoring Christmas Day game ever?", options: ["Wilt Chamberlain", "Bernard King", "Kobe Bryant", "Russell Westbrook"], answer: 1, fact: "Bernard King dropped 60 for the Knicks against the Nets in 1984." },
  { q: "What year was the first NBA game played on Christmas Day?", options: ["1947", "1960", "1971", "1985"], answer: 0, fact: "The Knicks beat the Providence Steamrollers in 1947." },
];
const NFL_TRIVIA: Trivia[] = [
  { q: "Which streaming service showed the NFL's Christmas Day games in 2024?", options: ["Amazon Prime", "Netflix", "YouTube", "Peacock"], answer: 1, fact: "Netflix streamed both games, with Beyoncé at halftime of Ravens-Texans." },
];
const HOLIDAY_TRIVIA: Trivia[] = [
  { q: "How many reindeer pull Santa's sleigh in 'Twas the Night Before Christmas'?", options: ["6", "8", "9", "12"], answer: 1, fact: "Eight. Rudolph showed up later, in 1939." },
  { q: "What year did Mariah Carey's 'All I Want for Christmas Is You' come out?", options: ["1989", "1994", "1999", "2004"], answer: 1, fact: "1994. It hit number one in the US for the first time in 2019." },
  { q: "In 'Home Alone', where are the McCallisters flying when they leave Kevin?", options: ["London", "Rome", "Paris", "Miami"], answer: 2, fact: "Paris. Kevin gets Chicago to himself." },
  { q: "What's the best-selling single of all time?", options: ["White Christmas", "Candle in the Wind 1997", "Jingle Bell Rock", "Last Christmas"], answer: 0, fact: "Bing Crosby's 'White Christmas', with an estimated 50 million copies." },
  { q: "In the song, what's given on the fifth day of Christmas?", options: ["Five gold rings", "Five calling birds", "Five swans", "Five French hens"], answer: 0, fact: "Five gold rings. Everyone sings that one loudest." },
];

const FORTUNES = [
  "The player you just dropped will score 60 next week.",
  "A trade offer is coming. Read it twice before you laugh.",
  "Your bench will outscore your starters. Again.",
  "Lucky numbers: your opponent's injury report.",
  "The waiver wire holds a gift. Check it before your rival does.",
  "You will set the perfect lineup exactly once this season. Enjoy it.",
  "A rookie on your roster is about to make you look like a genius.",
  "Patience. The trade you want gets cheaper next week.",
  "Someone in this league is about to fleece you. Probably a friend.",
  "The group chat will remember this week. For better or worse.",
];
const NAMED_FORTUNES = [
  "{name} will propose a trade so bad the league votes on it.",
  "{name} is one waiver move away from greatness. Or disaster.",
  "{name} will check their lineup at 3 a.m. and still get it wrong.",
  "{name} will win a week by under a point and talk about it until spring.",
  "{name} has a bench full of points this week. Nobody tell them.",
  "{name} will finally win the trade everyone else laughed at.",
];

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/** Which doors can open on an ET calendar day ("YYYY-MM-DD"): 0 before December, 1-24 in December, all from the 24th. */
export function openUpTo(day: string): number {
  const [, m, dd] = day.split("-").map(Number);
  if (m !== 12) return 0;
  return Math.min(24, dd);
}
