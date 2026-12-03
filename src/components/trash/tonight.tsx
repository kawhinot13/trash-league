import type { TonightPick } from "@/lib/core/tonight";
import { LivePlayerPhoto } from "@/components/trash/brand";
import { Explain } from "./intel";

const n1 = (x: number) => (Math.round(x * 10) / 10).toLocaleString("en-US");
const nice = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

/** Tonight's pickups: free agents with a big opening because a regular-minutes teammate is out. */
export function TonightPickups({
  picks,
  close = [],
  today,
  games,
}: {
  picks: TonightPick[];
  close?: TonightPick[];
  today: string;
  games: number;
}) {
  return (
    <div className="rounded-[24px] border border-[var(--gold)]/30 bg-[linear-gradient(160deg,rgba(212,175,95,0.10),rgba(16,40,30,0.55)_40%)] p-4 sm:p-6 md:rounded-[28px] md:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-3xl leading-none font-black md:text-4xl">
          Tonight&apos;s pickups
        </h2>
        <p className="text-sm text-[var(--muted)]">
          {nice(today)} · {games} game{games === 1 ? "" : "s"}
        </p>
      </div>
      <p className="mt-2 max-w-2xl text-sm text-[var(--paper)]/80">
        Free agents with a door open tonight: a teammate who plays real minutes
        is out, and here&apos;s what each one has done this season when that
        happened. Projected in this league&apos;s scoring, ranked with a lean
        toward big-game upside (a lock-in only needs one big night).
      </p>
      {picks.length ? (
        <ol className="mt-5 grid gap-3 md:grid-cols-2">
          {picks.map((p, i) => (
            <Card key={p.pid} p={p} i={i} />
          ))}
        </ol>
      ) : (
        <>
          <p className="mt-5 rounded-2xl bg-black/20 px-4 py-3 text-sm text-[var(--muted)]">
            {games
              ? "Nobody clears the bar tonight: no regular-minutes player is out on a team with a free agent ready to step in. Check back as injury news comes in."
              : "No games tonight."}
          </p>
          {close.length ? (
            <>
              <h3 className="font-display mt-6 text-2xl font-black">
                Closest calls
              </h3>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Long shots: a smaller bump than a real pickup, but the best
                openings there are tonight.
              </p>
              <ol className="mt-3 grid gap-3 md:grid-cols-2">
                {close.map((p, i) => (
                  <Card key={p.pid} p={p} i={i} longShot />
                ))}
              </ol>
            </>
          ) : null}
        </>
      )}
      <Explain title="How tonight's pickups work">
        <p>
          For every team playing tonight, a player counts as <b>out</b> when
          he&apos;s listed Out or Doubtful, normally plays 24+ minutes and
          played in at least two of the team&apos;s last six games (a long
          injury is already in everyone&apos;s numbers). Questionable players
          are only flagged as extra upside.
        </p>
        <p>
          Minutes go to the same position first: a missing guard opens minutes
          for guards, some for forwards and almost none for centers, and every
          player out is added up. <b>Next man up</b> is the bench player with
          the most minutes at that spot; <b>likely starter</b> means he started
          most of the games without them (a start = 6.5+ minutes of the first
          quarter). For each free agent: his games this season <b>without</b>{" "}
          those players, his <b>big-minute games</b>
          (his top quarter, 28+ minutes, two or more) and his points per minute.
          One big night alone never gets anyone listed. Tonight&apos;s minutes
          are what he played in the games without them (with two or more),
          otherwise his average plus a share of the freed-up minutes. The
          projection is his points per minute times those minutes, leaning on
          his real &quot;without&quot; average the more of those games there
          are.
        </p>
        <p>
          From Sleeper&apos;s box scores and injury list, refreshed every 15
          minutes. A projection, not a promise: coaches do what coaches do.
        </p>
      </Explain>
    </div>
  );
}

function Card({
  p,
  i,
  longShot = false,
}: {
  p: TonightPick;
  i: number;
  longShot?: boolean;
}) {
  return (
    <li
      className={`rounded-2xl border p-4 ${i === 0 && !longShot ? "border-[var(--gold)]/50 bg-black/30" : "border-white/10 bg-black/20"}`}
    >
      <div className="flex items-start gap-3">
        <span className="font-display w-6 shrink-0 text-2xl leading-none font-black text-[var(--muted)] tabular-nums">
          {i + 1}
        </span>
        <LivePlayerPhoto
          pid={p.pid}
          name={p.name}
          pos={p.pos}
          width={48}
          height={48}
          unoptimized
          className="size-12 shrink-0 rounded-full bg-[var(--bin-3)] object-cover object-top"
        />
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-tight font-semibold break-words">
            {p.name}
          </p>
          {p.nextUp ||
          (p.without &&
            p.without.n >= 2 &&
            p.without.starts / p.without.n >= 0.5) ? (
            <span className="mt-0.5 mb-0.5 inline-block rounded-full bg-[#7fd49a]/20 px-2 py-0.5 text-[10px] font-black tracking-wider text-[#7fd49a] uppercase">
              {p.without &&
              p.without.n >= 2 &&
              p.without.starts / p.without.n >= 0.5
                ? "Likely starter"
                : "Next man up"}
            </span>
          ) : null}
          <p className="text-xs text-[var(--muted)]">
            {p.pos ? `${p.pos} · ` : ""}
            {p.team} vs {p.opp} · usually {n1(p.season.mpg)} min,{" "}
            {n1(p.season.fp)} pts
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-3xl leading-none font-black text-[var(--gold)] tabular-nums">
            {Math.round(p.proj)}
          </p>
          <p className="text-[10px] font-semibold tracking-wider text-[var(--muted)] uppercase">
            tonight
          </p>
        </div>
      </div>
      <p className="mt-3 text-sm">
        <span className="font-semibold text-[#ff8a80]">Out:</span>{" "}
        {p.outs.map((o, k) => (
          <span key={o.name}>
            {k ? ", " : ""}
            {o.name}{" "}
            <span className="text-[var(--muted)]">
              ({o.pos ? `${o.pos}, ` : ""}
              {n1(o.mpg)} min a game
              {o.status !== "Out" ? `, ${o.status.toLowerCase()}` : ""})
            </span>
          </span>
        ))}
      </p>
      <ul className="mt-2 grid gap-1.5 text-sm">
        <li className="flex flex-wrap gap-x-3 gap-y-1 rounded-lg bg-black/25 px-3 py-2">
          <span className="font-semibold">Tonight</span>
          <span>~{p.projMin} min</span>
          <span>~{n1(p.projShots)} shots</span>
          <span className="text-[var(--muted)]">
            ~{p.freed} min open at his spot
          </span>
          <span className="text-[var(--muted)]">best game {n1(p.ceiling)}</span>
        </li>
        {p.without ? (
          <li className="rounded-lg bg-black/25 px-3 py-2">
            <span className="font-semibold">
              Without{" "}
              {p.outs.length === 1
                ? p.outs[0].name.split(" ").slice(-1)[0]
                : "them"}
            </span>{" "}
            <span className="text-[var(--muted)]">
              ({p.without.n} game{p.without.n === 1 ? "" : "s"}):
            </span>{" "}
            {n1(p.without.min)} min, {n1(p.without.fga)} shots,{" "}
            <b>{n1(p.without.fp)} pts</b>
            {p.without.starts ? (
              <span className="text-[var(--muted)]">
                {" "}
                · started {p.without.starts} of {p.without.n}
              </span>
            ) : null}
          </li>
        ) : null}
        {p.big ? (
          <li className="rounded-lg bg-black/25 px-3 py-2">
            <span className="font-semibold">His big-minute games</span>{" "}
            <span className="text-[var(--muted)]">
              ({p.big.n}, {n1(p.big.min)} min):
            </span>{" "}
            {n1(p.big.fga)} shots, <b>{n1(p.big.fp)} pts</b>
          </li>
        ) : null}
      </ul>
      {p.maybe.length ? (
        <p className="mt-2 text-xs text-[var(--muted)]">
          Also questionable: {p.maybe.map((m) => m.name).join(", ")}. If they
          sit too, there&apos;s even more room.
        </p>
      ) : null}
    </li>
  );
}
