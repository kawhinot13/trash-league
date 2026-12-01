"use client";

import confetti from "canvas-confetti";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gsap, SplitText, useGSAP } from "@/lib/gsap";
import { openUpTo, type Gift } from "@/lib/core/advent";
import { MgrPhoto, PlayerPhoto, Src, useBrand } from "@/components/trash/brand";

/**
 * The advent calendar: opens by itself once a day in December (per browser), 24 doors in a shuffled
 * wall, today's glowing. Each door swings open on its hinge and plays one of eight reveals. A gift button
 * stays in the corner all month to come back to it.
 */

const todayET = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
// Real advent calendars hide the numbers around the board.
// Placed so the mixed door sizes fill the 4-column wall with no gaps (checked by simulating the grid).
const ORDER = [11, 8, 17, 10, 1, 3, 4, 13, 18, 14, 5, 7, 2, 20, 24, 16, 9, 21, 23, 6, 15, 12, 22, 19];
/** Door sizes, like a real calendar (4 columns: 24 doors + these spans fill 8 full rows). */
const SPAN: Record<number, string> = { 24: "col-span-2 row-span-2", 1: "col-span-2", 12: "row-span-2", 18: "col-span-2", 6: "row-span-2", 9: "col-span-2" };
/** Wrapping paper for the doors. */
const PAPER = [
  "repeating-linear-gradient(45deg,#b3261e 0 10px,#8e1b16 10px 20px)",
  "radial-gradient(#e9c46a 2px,transparent 2.6px) 0 0/14px 14px,#0f4a30",
  "repeating-linear-gradient(0deg,rgba(0,0,0,.22) 0 4px,transparent 4px 16px),repeating-linear-gradient(90deg,rgba(255,255,255,.14) 0 4px,transparent 4px 16px),#1f5c3f",
  "radial-gradient(circle,#fff 1px,transparent 1.6px) 0 0/12px 12px,#13284a",
  "repeating-linear-gradient(135deg,#f6f3ea 0 7px,#c62828 7px 14px)",
  "linear-gradient(135deg,#c9962e,#f3d98b 45%,#b8842a)",
  "radial-gradient(#f6f3ea 1.6px,transparent 2.2px) 0 0/10px 10px,#7a1f1f",
];
const GOLD = ["#e9c46a", "#f6f3ea", "#7fd49a", "#d64545"];
const ICON: Record<Gift["reveal"], string> = { countup: "📈", slot: "🎰", stamp: "🗂", flip: "🃏", scratch: "🪙", unwrap: "🎁", globe: "🔮", burst: "🎆" };
const KIND_ICON: Record<string, string> = { game: "🎮", trivia: "❓", fortune: "🥠", sweater: "🧶", santa: "🎅" };
const iconOf = (g: Gift) => (g.kind && KIND_ICON[g.kind]) || ICON[g.reveal];

function reduced() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function boom(y = 0.45, power = 1) {
  if (reduced()) return;
  confetti({ particleCount: Math.round(120 * power), spread: 90, startVelocity: 45, origin: { y }, colors: GOLD, scalar: 1.05, zIndex: 120 });
  confetti({ particleCount: Math.round(40 * power), spread: 360, startVelocity: 25, shapes: ["star"], origin: { y: y - 0.1 }, colors: ["#e9c46a", "#fff3c4"], zIndex: 120 });
}

export function AdventCalendar({ gifts, holiday }: { gifts: Gift[]; holiday: boolean }) {
  const brand = useBrand();
  const [day, setDay] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [opened, setOpened] = useState<number[]>([]);
  // "advent2": everyone's calendar was reset once on 2026-12-01 (new look, new day-1 game).
  const k = (s: string) => brand.key(`advent2:${s}`);

  useEffect(() => {
    const d = todayET();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDay(d);
    try {
      setOpened(JSON.parse(localStorage.getItem(k("opened")) ?? "[]") as number[]);
    } catch {}
    // Opens by itself once a day, December 1-25.
    const dd = Number(d.slice(8));
    if (!holiday || d.slice(5, 7) !== "12" || dd > 25) return;
    let seen = false;
    try {
      seen = localStorage.getItem(k("seen")) === d;
      localStorage.setItem(k("seen"), d);
    } catch {}
    if (!seen) {
      const t = setTimeout(() => setShow(true), 900);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holiday]);

  useEffect(() => {
    if (!show) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && (active ? setActive(null) : setShow(false));
    window.addEventListener("keydown", esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = prev;
    };
  }, [show, active]);

  const upTo = day ? openUpTo(day) : 0;
  const markOpen = (n: number) =>
    setOpened((o) => {
      if (o.includes(n)) return o;
      const next = [...o, n];
      try {
        localStorage.setItem(k("opened"), JSON.stringify(next));
      } catch {}
      return next;
    });
  // Only in December (and through New Year's Eve, to catch up).
  if (!holiday || !day || upTo === 0) return null;
  const waiting = Array.from({ length: upTo }, (_, i) => i + 1).filter((n) => !opened.includes(n)).length;

  return (
    <>
      <button
        type="button"
        onClick={() => setShow(true)}
        aria-label={`Open the advent calendar${waiting ? `, ${waiting} door${waiting === 1 ? "" : "s"} to open` : ""}`}
        className="advent-fab fixed right-4 bottom-24 z-[60] flex size-14 cursor-pointer items-center justify-center rounded-full border border-[var(--gold)]/50 bg-[#7a1f1f] text-2xl shadow-[0_10px_30px_rgba(0,0,0,0.45),0_0_0_4px_rgba(233,196,106,0.15)] transition-transform duration-150 active:scale-95 md:bottom-8"
      >
        <span aria-hidden className={waiting ? "advent-wiggle inline-block" : "inline-block"}>
          🎁
        </span>
        {waiting ? (
          <span className="absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-[var(--gold)] px-1 text-[11px] font-black text-[#10141a] tabular-nums">
            {waiting}
          </span>
        ) : null}
      </button>
      {show
        ? createPortal(
            <div role="dialog" aria-modal="true" aria-label="Advent calendar" className="fixed inset-0 z-[90] overflow-y-auto overscroll-contain bg-[radial-gradient(120%_80%_at_50%_0%,#1d4a35_0%,#0b2219_55%,#06140e_100%)]">
              <Flurries />
              {active ? (
                <Stage key={active} gift={gifts[active - 1]} onBack={() => setActive(null)} onOpen={() => markOpen(active)} next={nextDoor(active, upTo, opened)} goNext={(n) => setActive(n)} />
              ) : (
                <Wall gifts={gifts} upTo={upTo} opened={opened} name={brand.name} onPick={setActive} onClose={() => setShow(false)} />
              )}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function nextDoor(cur: number, upTo: number, opened: number[]) {
  for (let n = 1; n <= upTo; n++) if (n !== cur && !opened.includes(n)) return n;
  return null;
}

/* ── The wall of doors ─────────────────────────────────────── */
function Wall({ gifts, upTo, opened, name, onPick, onClose }: { gifts: Gift[]; upTo: number; opened: number[]; name: string; onPick: (n: number) => void; onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const split = new SplitText(".advent-title", { type: "words,chars" });
        gsap
          .timeline()
          .from(split.chars, { yPercent: 120, opacity: 0, rotate: () => gsap.utils.random(-25, 25), stagger: 0.025, duration: 0.6, ease: "back.out(2)" })
          .fromTo(".advent-door", { y: 40, opacity: 0, rotateX: -60, transformOrigin: "50% 0%" }, { y: 0, opacity: 1, rotateX: 0, stagger: { each: 0.03, from: "random" }, duration: 0.55, ease: "power3.out", clearProps: "transform,opacity" }, "-=0.35")
          .from(".advent-sub", { opacity: 0, y: 8, duration: 0.4 }, "-=0.4");
        return () => split.revert();
      });
    },
    { scope: root },
  );
  const shake = (el: HTMLElement) => {
    if (reduced()) return;
    gsap.fromTo(el, { x: 0 }, { x: 6, duration: 0.06, repeat: 5, yoyo: true, ease: "none", clearProps: "x" });
  };
  return (
    <div ref={root} className="relative mx-auto max-w-4xl px-4 pt-6 pb-16 md:pt-10">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="advent-sub text-xs font-bold tracking-[0.3em] text-[var(--gold)] uppercase">{name}</p>
          <h2 className="advent-title font-display mt-1 text-[2.6rem] leading-[0.9] font-black text-[var(--paper)] sm:text-6xl md:text-7xl">Advent calendar</h2>
          <p className="advent-sub mt-2 max-w-md text-sm text-[var(--paper)]/75">
            A door a day: mini-games, trivia, fortunes, a few league legends and a surprise or two. Today&apos;s is glowing.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the advent calendar"
          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 text-xl text-[var(--paper)] transition-colors hover:bg-white/20"
        >
          ×
        </button>
      </div>
      <Tree opened={opened} />
      {/* The calendar: a wooden frame, wrapped doors of different sizes, string lights across the top. */}
      <div className="relative mt-5 rounded-[26px] bg-[linear-gradient(160deg,#7a4d2a,#3b2412_60%,#2a180b)] p-2.5 shadow-[0_30px_60px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.15)] sm:p-3.5">
        <div aria-hidden className="pointer-events-none absolute inset-x-6 -top-2 z-10 flex justify-between">
          {Array.from({ length: 11 }, (_, i) => (
            <span key={i} className="advent-bulb block h-3.5 w-2.5 rounded-b-full rounded-t-[40%]" style={{ background: BAUBLE[i % 4], animationDelay: `${(i % 4) * 0.4}s` }} />
          ))}
        </div>
        <ol className="grid grid-flow-dense auto-rows-[86px] grid-cols-4 gap-1.5 rounded-[18px] bg-[radial-gradient(120%_100%_at_50%_0%,#3a1010,#1a0606)] p-1.5 [perspective:900px] sm:auto-rows-[118px] sm:gap-2 sm:p-2">
          {ORDER.map((n) => {
            const g = gifts[n - 1];
            const open = opened.includes(n);
            const can = n <= upTo;
            const today = can && !open;
            const paper = PAPER[(n * 3 + Math.floor(n / 7)) % PAPER.length];
            return (
              <li key={n} className={SPAN[n] ?? ""}>
                <button
                  type="button"
                  onClick={(e) => (can ? onPick(n) : shake(e.currentTarget))}
                  aria-label={can ? `Day ${n}${open ? `: ${g.tag}` : ""}` : `Day ${n}, opens December ${n}`}
                  className={`advent-door group relative size-full cursor-pointer rounded-[12px] text-left [transform-style:preserve-3d] ${today && n === upTo ? "advent-today z-[1]" : ""}`}
                >
                  {/* inside: what's waiting once it's open */}
                  <span className={`absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-[12px] bg-[radial-gradient(circle_at_50%_55%,#ffd98a55,#3a1a08_60%,#140802)] text-center ${open ? "" : "opacity-0"}`}>
                    <span aria-hidden className="text-3xl drop-shadow-[0_0_12px_rgba(255,217,138,0.8)]">
                      {iconOf(g)}
                    </span>
                    <span className="mt-1 px-1 text-[10px] leading-tight font-bold break-words text-[var(--gold)]">{g.tag}</span>
                  </span>
                  {/* the wrapped door (swung ajar once opened) */}
                  <span
                    className={`absolute inset-0 origin-left overflow-hidden rounded-[12px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18),0_4px_10px_rgba(0,0,0,0.45)] transition-transform duration-500 [backface-visibility:hidden] ${can ? "" : "grayscale-[55%]"}`}
                    style={{ background: paper, transform: open ? "rotateY(-68deg)" : undefined }}
                  >
                    {/* ribbon */}
                    <span aria-hidden className="absolute inset-y-0 left-1/2 w-2.5 -translate-x-1/2 bg-[linear-gradient(90deg,#b8842a,#f3d98b,#b8842a)] opacity-90" />
                    <span aria-hidden className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 bg-[linear-gradient(#b8842a,#f3d98b,#b8842a)] opacity-90" />
                    {/* gold foil number tag */}
                    <span className="font-display absolute top-1.5 left-1.5 z-[1] flex size-9 items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff3c4,#e9c46a_45%,#a8771f)] text-lg leading-none font-black text-[#3b2412] shadow-[0_2px_6px_rgba(0,0,0,0.5)] sm:size-11 sm:text-2xl">
                      {n}
                    </span>
                    {!can ? (
                      <span aria-hidden className="absolute inset-0 bg-[linear-gradient(160deg,rgba(255,255,255,0.35),rgba(200,225,255,0.12)_40%,transparent)]" />
                    ) : null}
                    {!can ? (
                      <span aria-hidden className="absolute right-1.5 bottom-1 text-sm opacity-80">
                        ❄
                      </span>
                    ) : null}
                    {today && n === upTo ? (
                      <span className="absolute inset-x-0 bottom-1.5 text-center">
                        <span className="inline-block rounded-full bg-[#10141a]/80 px-2 py-0.5 text-[10px] font-black tracking-wider text-[var(--gold)] uppercase">Open me</span>
                      </span>
                    ) : null}
                  </span>
                  {today && n === upTo ? (
                    <span aria-hidden className="absolute -top-3 left-1/2 z-[2] -translate-x-1/2 text-3xl drop-shadow-[0_3px_4px_rgba(0,0,0,0.5)]">
                      🎀
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

/* ── One door, opened ──────────────────────────────────────── */
function Stage({ gift, onBack, onOpen, next, goNext }: { gift: Gift; onBack: () => void; onOpen: () => void; next: number | null; goNext: (n: number) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"door" | "gift">("door");
  const [done, setDone] = useState(false);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap
          .timeline({ onComplete: () => setPhase("gift") })
          .from(".stage-door-wrap", { scale: 0.6, opacity: 0, duration: 0.45, ease: "back.out(1.6)" })
          .to(".stage-knob", { rotate: 60, duration: 0.18, yoyo: true, repeat: 1, ease: "power2.inOut" })
          .to(".stage-door", { x: -3, duration: 0.05, yoyo: true, repeat: 3 }, "<")
          .to(".stage-rays", { opacity: 1, scale: 1.25, duration: 0.5, ease: "power2.out" })
          .to(".stage-door", { rotateY: -112, duration: 0.85, ease: "power3.inOut" }, "<")
          .to(".stage-glow", { opacity: 1, duration: 0.4 }, "<0.2");
      });
      mm.add("(prefers-reduced-motion: reduce)", () => setPhase("gift"));
      onOpen();
    },
    { scope: root },
  );

  return (
    <div ref={root} className="relative mx-auto flex min-h-full max-w-xl flex-col px-4 pt-5 pb-16">
      <div className="flex items-center justify-between">
        <button type="button" onClick={onBack} className="h-11 cursor-pointer rounded-full bg-white/10 px-4 text-sm font-semibold text-[var(--paper)] transition-colors hover:bg-white/20">
          ← All doors
        </button>
        <p className="font-display text-2xl font-black text-[var(--gold)]">Day {gift.day}</p>
      </div>
      <div className="relative mt-6 flex flex-1 flex-col items-center">
        {phase === "door" ? (
          <div className="stage-door-wrap relative aspect-[3/4] w-[min(70vw,300px)] [perspective:1000px]">
            <div aria-hidden className="stage-rays pointer-events-none absolute -inset-[60%] scale-75 rounded-full opacity-0 [background:repeating-conic-gradient(from_0deg,rgba(233,196,106,0.35)_0deg_8deg,transparent_8deg_20deg)] [mask:radial-gradient(circle,black_20%,transparent_65%)]" />
            <div aria-hidden className="stage-glow absolute inset-0 rounded-2xl bg-[radial-gradient(circle,#fff3c4_0%,#e9c46a_35%,#7a4a12_100%)] opacity-0" />
            <div className="stage-door absolute inset-0 origin-left rounded-2xl border-2 border-[#3b2412] bg-[linear-gradient(160deg,#a16b3c,#6b4423)] shadow-2xl [backface-visibility:hidden] [transform-style:preserve-3d]">
              <span className="absolute inset-3 rounded-xl border border-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]" />
              <span className="font-display absolute inset-0 flex items-center justify-center text-8xl font-black text-[var(--paper)] drop-shadow-lg">{gift.day}</span>
              <span className="stage-knob absolute top-1/2 right-4 size-5 rounded-full bg-[radial-gradient(circle_at_35%_35%,#fff3c4,#c9962e)] shadow" />
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-4xl">🎀</span>
            </div>
          </div>
        ) : (
          <Reveal gift={gift} onDone={() => setDone(true)} />
        )}
      </div>
      {phase === "gift" ? (
        <div className={`mt-8 flex flex-wrap items-center justify-center gap-2 transition-opacity duration-500 ${done ? "opacity-100" : "pointer-events-none opacity-0"}`}>
          <button type="button" onClick={onBack} className="h-11 cursor-pointer rounded-full border border-white/20 px-5 font-semibold text-[var(--paper)] transition-colors hover:bg-white/10">
            Back to the calendar
          </button>
          {next ? (
            <button type="button" onClick={() => goNext(next)} className="font-display h-11 cursor-pointer rounded-full bg-[var(--gold)] px-5 text-lg font-black text-[#10141a] transition-transform active:scale-95">
              Open day {next} →
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/* ── Reveals ───────────────────────────────────────────────── */
function Reveal({ gift, onDone }: { gift: Gift; onDone: () => void }) {
  const R =
    gift.kind === "game" ? (gift.game?.skin === "fight" ? SnowFight : Game) : gift.kind === "trivia" ? Trivia : gift.kind === "fortune" ? Fortune : gift.kind === "sweater" ? Sweater : { countup: CountUp, slot: Slot, stamp: Stamp, flip: Flip, scratch: Scratch, unwrap: Unwrap, globe: Globe, burst: Burst }[gift.reveal];
  return (
    <div className="flex w-full flex-col items-center text-center">
      <p className="text-xs font-bold tracking-[0.3em] text-[var(--gold)] uppercase">{gift.tag}</p>
      <h3 className="font-display mt-1 text-3xl leading-tight font-black text-balance text-[var(--paper)] md:text-4xl">{gift.title}</h3>
      <div className="mt-6 w-full">
        <R gift={gift} onDone={onDone} />
      </div>
    </div>
  );
}

/** The sentence, faces and source under every reveal; fades in when the reveal lands. */
function After({ gift, show }: { gift: Gift; show: boolean }) {
  return (
    <div className={`mt-5 transition-all duration-500 ${show ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}>
      <Faces gift={gift} />
      <p className="mx-auto mt-3 max-w-md text-base text-[var(--paper)]/85">{gift.line}</p>
      {gift.perSleeper ? (
        <p className="mt-2 text-xs text-[var(--muted)]">
          From <Src />
          &apos;s weekly lineups (per <Src />
          ).
        </p>
      ) : null}
    </div>
  );
}

function Faces({ gift }: { gift: Gift }) {
  const ps = gift.pids ?? [];
  const ws = (gift.who ?? []).slice(0, 5);
  if (!ps.length && !ws.length) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {ps.map((p) => (
        <PlayerPhoto key={p} pid={p} alt="" width={56} height={56} className="size-14 rounded-full bg-[var(--bin-3)] object-cover object-top ring-2 ring-[var(--gold)]/60" />
      ))}
      {ws.map((w) => (
        <MgrPhoto key={w} id={w} alt="" width={44} height={44} className="size-11 rounded-full object-cover ring-2 ring-white/25" />
      ))}
    </div>
  );
}

type RP = { gift: Gift; onDone: () => void };

/** Parses "11,622", "87.6%", "152.5" into a number and how to print it. */
function numberOf(big: string) {
  const m = big.match(/^([\d,.]+)(%?)$/);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ""));
  const dec = (m[1].split(".")[1] ?? "").length;
  return { n, fmt: (x: number) => `${x.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec })}${m[2]}` };
}

function CountUp({ gift, onDone }: RP) {
  const root = useRef<HTMLDivElement>(null);
  const num = useRef<HTMLSpanElement>(null);
  const [show, setShow] = useState(false);
  const parsed = numberOf(gift.big);
  useGSAP(
    () => {
      const finish = () => {
        setShow(true);
        onDone();
      };
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const o = { v: 0 };
        gsap
          .timeline({ onComplete: finish })
          .from(".cu-card", { scale: 0.4, opacity: 0, rotate: -8, duration: 0.5, ease: "back.out(2)" })
          .to(o, {
            v: parsed?.n ?? 0,
            duration: 1.6,
            ease: "expo.out",
            onUpdate: () => {
              if (num.current && parsed) num.current.textContent = parsed.fmt(o.v);
            },
          })
          .add(() => boom(0.4))
          .fromTo(".cu-num", { scale: 1 }, { scale: 1.18, duration: 0.15, yoyo: true, repeat: 1, ease: "power2.out" }, "<");
      });
      mm.add("(prefers-reduced-motion: reduce)", finish);
    },
    { scope: root },
  );
  return (
    <div ref={root}>
      <div className="cu-card mx-auto inline-flex flex-col items-center rounded-3xl border border-[var(--gold)]/40 bg-black/30 px-8 py-6 shadow-[0_0_60px_rgba(233,196,106,0.25)]">
        <span ref={num} className="cu-num font-display text-7xl leading-none font-black text-[var(--gold)] tabular-nums md:text-8xl">
          {gift.big}
        </span>
        {gift.unit ? <span className="mt-2 text-sm font-semibold text-[var(--paper)]/80">{gift.unit}</span> : null}
      </div>
      <After gift={gift} show={show} />
    </div>
  );
}

function Slot({ gift, onDone }: RP) {
  const root = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  const names = useMemo(() => {
    const r = gift.reel?.length ? gift.reel : [gift.big];
    return [...r, ...r, ...r.slice(0, -1), gift.big];
  }, [gift]);
  useGSAP(
    () => {
      const finish = () => {
        setShow(true);
        onDone();
      };
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const h = root.current!.querySelector<HTMLElement>(".slot-row")!.offsetHeight;
        gsap
          .timeline({ onComplete: finish })
          .from(".slot-box", { y: 30, opacity: 0, duration: 0.4, ease: "power3.out" })
          .fromTo(".slot-reel", { y: 0 }, { y: -(names.length - 1) * h, duration: 2.8, ease: "power4.out" })
          .to(".slot-lever", { rotate: 35, duration: 0.2, yoyo: true, repeat: 1, transformOrigin: "50% 100%" }, 0.3)
          .add(() => boom(0.42))
          .fromTo(".slot-box", { boxShadow: "0 0 0 rgba(233,196,106,0)" }, { boxShadow: "0 0 70px rgba(233,196,106,0.7)", duration: 0.25, yoyo: true, repeat: 3 }, "<");
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        const h = root.current!.querySelector<HTMLElement>(".slot-row")!.offsetHeight;
        gsap.set(".slot-reel", { y: -(names.length - 1) * h });
        finish();
      });
    },
    { scope: root },
  );
  return (
    <div ref={root}>
      <div className="flex items-center justify-center gap-3">
        <div className="slot-box relative w-[min(78vw,340px)] overflow-hidden rounded-2xl border-4 border-[var(--gold)] bg-[linear-gradient(#0b0b0b,#1c1c1c_20%,#1c1c1c_80%,#0b0b0b)]">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 h-6 bg-gradient-to-b from-black to-transparent" />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-6 bg-gradient-to-t from-black to-transparent" />
          <div className="h-20 overflow-hidden">
            <div className="slot-reel">
              {names.map((n, i) => (
                <div key={i} className="slot-row font-display flex h-20 items-center justify-center px-3 text-4xl font-black break-words text-[var(--paper)]">
                  {n}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div aria-hidden className="slot-lever flex h-20 w-3 flex-col items-center">
          <span className="size-5 rounded-full bg-[#d64545] shadow" />
          <span className="w-1.5 flex-1 rounded-full bg-[#bbb]" />
        </div>
      </div>
      <After gift={gift} show={show} />
    </div>
  );
}

function Stamp({ gift, onDone }: RP) {
  const root = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useGSAP(
    () => {
      const finish = () => {
        setShow(true);
        onDone();
      };
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap
          .timeline({ onComplete: finish })
          .from(".st-file", { x: -260, rotate: -14, opacity: 0, duration: 0.6, ease: "power3.out" })
          .from(".st-big", { opacity: 0, y: 10, duration: 0.3 })
          .fromTo(".st-stamp", { scale: 3.2, opacity: 0, rotate: 10 }, { scale: 1, opacity: 1, rotate: -12, duration: 0.32, ease: "power4.in" })
          .to(".st-file", { x: "+=6", duration: 0.05, yoyo: true, repeat: 5, ease: "none" })
          .add(() => boom(0.5, 0.5), "<");
      });
      mm.add("(prefers-reduced-motion: reduce)", finish);
    },
    { scope: root },
  );
  return (
    <div ref={root}>
      <div className="st-file relative mx-auto w-[min(86vw,380px)] rounded-lg bg-[#efe6cf] p-5 text-left text-[#2a2118] shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
        <div className="flex items-center justify-between border-b-2 border-dashed border-[#2a2118]/30 pb-2 font-mono text-[11px] tracking-widest uppercase">
          <span>Case file</span>
          <span>Day {gift.day}</span>
        </div>
        <p className="st-big font-display mt-3 text-6xl leading-none font-black">{gift.big}</p>
        {gift.unit ? <p className="mt-1 text-sm font-semibold">{gift.unit}</p> : null}
        <span className="st-stamp font-display absolute right-4 bottom-4 rounded-md border-4 border-[#b3261e] px-2 py-0.5 text-2xl font-black tracking-wider text-[#b3261e] uppercase opacity-0 mix-blend-multiply">
          {gift.tag}
        </span>
      </div>
      <After gift={gift} show={show} />
    </div>
  );
}

function Flip({ gift, onDone }: RP) {
  const root = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  const pid = gift.pids?.[0];
  useGSAP(
    () => {
      const finish = () => {
        setShow(true);
        onDone();
      };
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap
          .timeline({ onComplete: finish })
          .from(".fl-card", { y: 80, rotate: 12, opacity: 0, duration: 0.5, ease: "back.out(1.6)" })
          .to(".fl-card", { y: -20, duration: 0.25, ease: "power2.out" })
          .to(".fl-inner", { rotateY: 180, duration: 0.8, ease: "back.inOut(1.4)" }, "<")
          .to(".fl-card", { y: 0, duration: 0.3, ease: "bounce.out" })
          .fromTo(".fl-shine", { xPercent: -150 }, { xPercent: 150, duration: 0.8, ease: "power2.inOut" }, "<")
          .add(() => boom(0.45, 0.7), "<");
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(".fl-inner", { rotateY: 180 });
        finish();
      });
    },
    { scope: root },
  );
  return (
    <div ref={root}>
      <div className="fl-card mx-auto aspect-[5/7] w-[min(60vw,240px)] [perspective:1000px]">
        <div className="fl-inner relative size-full [transform-style:preserve-3d]">
          <div className="absolute inset-0 flex items-center justify-center rounded-2xl border-4 border-[var(--gold)] bg-[repeating-linear-gradient(45deg,#7a1f1f_0_12px,#5a1414_12px_24px)] [backface-visibility:hidden]">
            <span className="font-display text-7xl font-black text-[var(--gold)]">?</span>
          </div>
          <div className="absolute inset-0 flex flex-col overflow-hidden rounded-2xl border-4 border-[var(--gold)] bg-[linear-gradient(170deg,#1d4a35,#0b2219)] [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <div className="relative flex-1">
              {pid ? (
                <PlayerPhoto pid={pid} alt="" fill sizes="240px" name={gift.big} className="object-cover object-top" />
              ) : (
                <span className="flex size-full items-center justify-center text-6xl">⭐</span>
              )}
              <span aria-hidden className="fl-shine pointer-events-none absolute inset-0 bg-[linear-gradient(105deg,transparent_35%,rgba(255,255,255,0.55)_50%,transparent_65%)]" />
            </div>
            <div className="bg-[var(--gold)] px-2 py-2 text-[#10141a]">
              <p className="font-display text-xl leading-tight font-black break-words">{gift.big}</p>
              <p className="text-[10px] font-bold tracking-widest uppercase">{gift.tag}</p>
            </div>
          </div>
        </div>
      </div>
      <After gift={{ ...gift, pids: gift.pids?.slice(1) }} show={show} />
    </div>
  );
}

function Scratch({ gift, onDone }: RP) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [left, setLeft] = useState(true);
  const fin = useRef(false);
  const finish = () => {
    if (fin.current) return;
    fin.current = true;
    if (canvas.current) gsap.to(canvas.current, { opacity: 0, duration: 0.4, onComplete: () => setLeft(false) });
    else setLeft(false);
    boom(0.45);
    onDone();
  };
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = r.width * dpr;
    c.height = r.height * dpr;
    const x = c.getContext("2d")!;
    x.scale(dpr, dpr);
    const g = x.createLinearGradient(0, 0, r.width, r.height);
    g.addColorStop(0, "#c9c9c9");
    g.addColorStop(0.5, "#f1f1f1");
    g.addColorStop(1, "#a9a9a9");
    x.fillStyle = g;
    x.fillRect(0, 0, r.width, r.height);
    x.fillStyle = "rgba(0,0,0,0.45)";
    x.font = "800 22px system-ui, sans-serif";
    x.textAlign = "center";
    x.fillText("SCRATCH ME", r.width / 2, r.height / 2 + 8);
    for (let i = 0; i < 90; i++) {
      x.fillStyle = `rgba(255,255,255,${Math.random() * 0.5})`;
      x.fillRect(Math.random() * r.width, Math.random() * r.height, 2, 2);
    }
    x.globalCompositeOperation = "destination-out";
    let down = false;
    let n = 0;
    const at = (e: PointerEvent) => {
      const b = c.getBoundingClientRect();
      x.beginPath();
      x.arc(e.clientX - b.left, e.clientY - b.top, 24, 0, Math.PI * 2);
      x.fill();
      if (++n % 12 === 0) {
        const d = x.getImageData(0, 0, c.width, c.height).data;
        let clear = 0;
        for (let i = 3; i < d.length; i += 64) if (d[i] === 0) clear++;
        if (clear / (d.length / 64) > 0.5) finish();
      }
    };
    const dn = (e: PointerEvent) => {
      down = true;
      c.setPointerCapture(e.pointerId);
      at(e);
    };
    const mv = (e: PointerEvent) => down && at(e);
    const up = () => (down = false);
    c.addEventListener("pointerdown", dn);
    c.addEventListener("pointermove", mv);
    c.addEventListener("pointerup", up);
    if (reduced()) finish();
    return () => {
      c.removeEventListener("pointerdown", dn);
      c.removeEventListener("pointermove", mv);
      c.removeEventListener("pointerup", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div>
      <div className="relative mx-auto w-[min(86vw,360px)] rounded-2xl border-4 border-[var(--gold)] bg-[linear-gradient(160deg,#7a1f1f,#3a0d0d)] p-6 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
        <p className="font-display text-4xl leading-tight font-black break-words text-[var(--paper)]">{gift.big}</p>
        {gift.unit ? <p className="mt-1 text-sm text-[var(--paper)]/80">{gift.unit}</p> : null}
        {left ? <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full cursor-crosshair touch-none rounded-xl" /> : null}
      </div>
      {left ? (
        <button type="button" onClick={finish} className="mt-3 cursor-pointer text-sm font-semibold text-[var(--paper)]/70 underline underline-offset-4">
          Just show me
        </button>
      ) : null}
      <After gift={gift} show={!left} />
    </div>
  );
}

function Unwrap({ gift, onDone }: RP) {
  const root = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  const items = gift.items?.length ? gift.items : [{ label: gift.big, sub: gift.unit }];
  useGSAP(
    () => {
      const finish = () => {
        setShow(true);
        onDone();
      };
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(".uw-item", { y: 60, opacity: 0, scale: 0.6 });
        gsap
          .timeline({ onComplete: finish })
          .from(".uw-box", { scale: 0.3, opacity: 0, duration: 0.45, ease: "back.out(2)" })
          .to(".uw-box", { rotate: 6, duration: 0.08, yoyo: true, repeat: 7, ease: "none" })
          .to(".uw-lid", { y: -140, x: 60, rotate: 40, opacity: 0, duration: 0.7, ease: "power3.out" })
          .add(() => boom(0.55, 0.8), "<")
          .to(".uw-item", { y: 0, opacity: 1, scale: 1, stagger: 0.18, duration: 0.55, ease: "back.out(1.8)" }, "<0.15")
          .to(".uw-box", { opacity: 0.25, duration: 0.4 }, "<");
      });
      mm.add("(prefers-reduced-motion: reduce)", finish);
    },
    { scope: root },
  );
  return (
    <div ref={root}>
      <div className="relative mx-auto w-full max-w-md">
        <div className="relative z-10 flex flex-wrap justify-center gap-2">
          {items.map((it, i) => (
            <div key={i} className="uw-item flex min-w-[120px] flex-col items-center rounded-b-[18px] border-x-4 border-b-4 border-[var(--gold)] bg-[linear-gradient(#7a1f1f,#4a1010)] px-3 pt-3 pb-4 shadow-lg">
              {it.who ? <MgrPhoto id={it.who} alt="" width={40} height={40} className="size-10 rounded-full object-cover ring-2 ring-[var(--gold)]" /> : null}
              <p className="font-display mt-1 text-xl leading-tight font-black break-words text-[var(--paper)]">{it.label}</p>
              {it.sub ? <p className="text-[11px] font-semibold text-[var(--gold)]">{it.sub}</p> : null}
            </div>
          ))}
        </div>
        <div aria-hidden className="uw-box pointer-events-none absolute inset-x-0 top-6 mx-auto h-36 w-44">
          <div className="uw-lid absolute -top-4 left-[-8px] z-10 h-8 w-[calc(100%+16px)] rounded-md bg-[#b3261e] shadow">
            <span className="absolute top-0 left-1/2 h-full w-5 -translate-x-1/2 bg-[var(--gold)]" />
            <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-4xl">🎀</span>
          </div>
          <div className="absolute inset-0 rounded-md bg-[#d64545]">
            <span className="absolute top-0 left-1/2 h-full w-5 -translate-x-1/2 bg-[var(--gold)]" />
          </div>
        </div>
      </div>
      {gift.items?.length ? <p className="font-display mt-4 text-2xl font-black text-[var(--gold)]">{`${gift.big} ${gift.unit ?? ""}`}</p> : null}
      <After gift={{ ...gift, who: gift.items?.length ? [] : gift.who }} show={show} />
    </div>
  );
}

function Globe({ gift, onDone }: RP) {
  const root = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  const flakes = useMemo(() => Array.from({ length: 34 }, (_, i) => ({ l: (i * 37) % 100, d: (i * 53) % 100, s: 3 + (i % 4) })), []);
  useGSAP(
    () => {
      const finish = () => {
        setShow(true);
        onDone();
      };
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(".gl-in", { opacity: 0, scale: 0.7 });
        gsap
          .timeline({ onComplete: finish })
          .from(".gl-globe", { y: 60, opacity: 0, duration: 0.45, ease: "back.out(1.6)" })
          .to(".gl-globe", { rotate: 14, duration: 0.12, yoyo: true, repeat: 7, ease: "sine.inOut" })
          .fromTo(".gl-flake", { y: () => gsap.utils.random(-40, 20), x: () => gsap.utils.random(-30, 30) }, { y: () => gsap.utils.random(150, 210), x: "+=0", duration: () => gsap.utils.random(1.4, 2.4), ease: "sine.in", stagger: 0.02 }, "<")
          .to(".gl-in", { opacity: 1, scale: 1, duration: 0.6, ease: "back.out(2)" }, "-=1")
          .add(() => boom(0.42, 0.6));
      });
      mm.add("(prefers-reduced-motion: reduce)", finish);
    },
    { scope: root },
  );
  return (
    <div ref={root}>
      <div className="gl-globe relative mx-auto w-[min(72vw,280px)]">
        <div className="relative aspect-square overflow-hidden rounded-full border-4 border-white/40 bg-[radial-gradient(circle_at_35%_30%,rgba(255,255,255,0.35),rgba(120,180,220,0.18)_45%,rgba(10,40,30,0.6))] shadow-[inset_0_-20px_40px_rgba(0,0,0,0.35),0_20px_50px_rgba(0,0,0,0.5)]">
          {flakes.map((f, i) => (
            <span key={i} aria-hidden className="gl-flake absolute rounded-full bg-white" style={{ left: `${f.l}%`, top: `${f.d * 0.4}%`, width: f.s, height: f.s, opacity: 0.9 }} />
          ))}
          <div className="gl-in absolute inset-0 flex flex-col items-center justify-center p-6">
            <p className="font-display text-5xl leading-none font-black break-words text-[var(--paper)] drop-shadow-lg">{gift.big}</p>
            {gift.unit ? <p className="mt-1 text-xs font-semibold text-[var(--paper)]/85">{gift.unit}</p> : null}
          </div>
          <span aria-hidden className="absolute top-[12%] left-[20%] h-[22%] w-[12%] rotate-[25deg] rounded-full bg-white/30 blur-[2px]" />
        </div>
        <div aria-hidden className="mx-auto -mt-3 h-10 w-[70%] rounded-b-2xl bg-[linear-gradient(#a16b3c,#5a3a1c)] shadow-lg" />
      </div>
      <After gift={gift} show={show} />
    </div>
  );
}

function Burst({ gift, onDone }: RP) {
  const root = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useGSAP(
    () => {
      const finish = () => {
        setShow(true);
        onDone();
      };
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const split = new SplitText(".bu-big", { type: "chars" });
        gsap
          .timeline({ onComplete: finish })
          .from(".bu-orb", { scale: 0, duration: 0.35, ease: "back.out(3)" })
          .to(".bu-orb", { scale: 9, opacity: 0, duration: 0.5, ease: "power2.out" })
          .add(() => {
            if (reduced()) return;
            [0.2, 0.5, 0.8].forEach((x, i) => setTimeout(() => confetti({ particleCount: 70, spread: 360, startVelocity: 30, origin: { x, y: 0.35 }, colors: GOLD, shapes: ["star", "circle"], zIndex: 120 }), i * 220));
          }, "<")
          .from(split.chars, { opacity: 0, scale: 0, y: () => gsap.utils.random(-120, 120), x: () => gsap.utils.random(-120, 120), rotate: () => gsap.utils.random(-180, 180), stagger: 0.03, duration: 0.7, ease: "back.out(1.7)" }, "<0.1")
          .from(".bu-unit", { opacity: 0, y: 10, duration: 0.3 });
        return () => split.revert();
      });
      mm.add("(prefers-reduced-motion: reduce)", finish);
    },
    { scope: root },
  );
  return (
    <div ref={root}>
      <div className="relative flex flex-col items-center py-4">
        <span aria-hidden className="bu-orb pointer-events-none absolute top-1/2 left-1/2 size-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,#fff3c4,#e9c46a_45%,transparent_70%)]" />
        <p className="bu-big font-display relative text-6xl leading-none font-black break-words text-[var(--gold)] drop-shadow-[0_0_25px_rgba(233,196,106,0.6)] md:text-7xl">{gift.big}</p>
        {gift.unit ? <p className="bu-unit relative mt-2 text-sm font-semibold text-[var(--paper)]/80">{gift.unit}</p> : null}
      </div>
      <After gift={gift} show={show} />
    </div>
  );
}

/** Slow snow behind the calendar. */
function Flurries() {
  const flakes = useMemo(() => Array.from({ length: 40 }, (_, i) => ({ l: (i * 61) % 100, dl: (i * 7) % 12, du: 9 + ((i * 13) % 9), s: 2 + (i % 3) })), []);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden motion-reduce:hidden">
      {flakes.map((f, i) => (
        <span key={i} className="advent-flake absolute -top-4 rounded-full bg-white/70" style={{ left: `${f.l}%`, width: f.s, height: f.s, animationDelay: `-${f.dl}s`, animationDuration: `${f.du}s` }} />
      ))}
    </div>
  );
}

/* ── The tree: every opened door hangs an ornament; all 24 light the star ── */
const SPOTS: [number, number][] = [
  [50, 22], [44, 32], [57, 33], [38, 44], [50, 45], [63, 43], [33, 56], [45, 57], [56, 56], [68, 55], [28, 68], [40, 69], [51, 68], [62, 69], [73, 67], [24, 80], [35, 81], [46, 80], [57, 81], [68, 80], [78, 79], [42, 90], [55, 90], [66, 90],
];
const BAUBLE = ["#d64545", "#e9c46a", "#7fd49a", "#9fc3ff", "#f6f3ea", "#c98a4b"];
function Tree({ opened }: { opened: number[] }) {
  const full = opened.length >= 24;
  return (
    <div className="mt-5 flex items-center gap-4 rounded-2xl border border-white/10 bg-black/20 p-3">
      <svg viewBox="0 0 100 100" className="h-28 w-28 shrink-0" aria-hidden>
        <polygon points="50,8 88,94 12,94" fill="#0f3b26" stroke="#1d5a3c" strokeWidth="1.5" />
        <rect x="45" y="94" width="10" height="5" fill="#6b4423" />
        <text x="50" y="12" textAnchor="middle" fontSize="12" style={{ filter: full ? "drop-shadow(0 0 4px #e9c46a)" : undefined, opacity: full ? 1 : 0.35 }}>
          ⭐
        </text>
        {SPOTS.map(([x, y], i) => {
          const on = opened.includes(i + 1);
          return <circle key={i} cx={x} cy={y} r={on ? 3.6 : 2.4} fill={on ? BAUBLE[i % BAUBLE.length] : "none"} stroke={on ? "rgba(255,255,255,0.6)" : "rgba(255,255,255,0.18)"} strokeWidth="0.8" className={on ? "advent-bauble" : undefined} style={{ animationDelay: `${(i % 6) * 0.3}s` }} />;
        })}
      </svg>
      <div className="min-w-0">
        <p className="font-display text-3xl leading-none font-black text-[var(--paper)] tabular-nums">
          {opened.length}
          <span className="text-lg text-[var(--muted)]">/24</span>
        </p>
        <p className="mt-1 text-sm text-[var(--paper)]/75">{full ? "The tree is lit. Merry Christmas." : "Every door hangs an ornament. Fill the tree and the star lights up on Christmas Eve."}</p>
      </div>
    </div>
  );
}

/* ── Mini-game: catch what falls, dodge the coal ─────────── */
function Item({ skin }: { skin: string }) {
  if (skin === "coal") return <span className="block size-11 rounded-[40%] bg-[radial-gradient(circle_at_35%_30%,#555,#111)] shadow-[0_0_0_2px_rgba(214,69,69,0.6)]" />;
  if (skin === "snowballs") return <span className="block size-12 rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff,#cfe3f0)] shadow-lg" />;
  if (skin === "presents") return <span className="block text-[44px] leading-none">🎁</span>;
  if (skin === "stars") return <span className="block text-[44px] leading-none drop-shadow-[0_0_10px_rgba(233,196,106,0.8)]">⭐</span>;
  const c = BAUBLE[0];
  return (
    <span className="relative block size-12">
      <span className="absolute top-0 left-1/2 h-2.5 w-3 -translate-x-1/2 rounded-sm bg-[#c9962e]" />
      <span className="absolute inset-x-0 top-2 bottom-0 rounded-full shadow-lg" style={{ background: `radial-gradient(circle at 35% 30%, #fff8, ${c} 40%, #0006 100%)` }} />
    </span>
  );
}
function Game({ gift, onDone }: RP) {
  const brand = useBrand();
  const g = gift.game!;
  const field = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"ready" | "play" | "over">("ready");
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(g.seconds);
  const [best, setBest] = useState<number | null>(null);
  const bestKey = brand.key(`advent2:best:${gift.day}`);
  const live = useRef<{ stop: () => void } | null>(null);
  useEffect(() => {
    try {
      const b = localStorage.getItem(bestKey);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (b) setBest(Number(b));
    } catch {}
    onDone();
    return () => live.current?.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const start = () => {
    const f = field.current!;
    setScore(0);
    setLeft(g.seconds);
    setState("play");
    let pts = 0;
    let t = g.seconds;
    const tweens = new Set<gsap.core.Tween>();
    const spawn = () => {
      const coal = Math.random() < 0.18;
      const el = document.createElement("button");
      el.type = "button";
      el.setAttribute("aria-label", coal ? "Coal" : "Catch");
      el.className = "absolute top-0 cursor-pointer touch-manipulation p-1";
      const w = f.clientWidth;
      el.style.left = `${Math.random() * (w - 60)}px`;
      f.appendChild(el);
      const holder = document.createElement("span");
      el.appendChild(holder);
      // Render the item with a tiny React-free fallback: copy a template node.
      const tpl = f.parentElement!.querySelector<HTMLElement>(`[data-tpl="${coal ? "coal" : g.skin}"]`);
      if (tpl) holder.innerHTML = tpl.innerHTML;
      // Ornaments come in every colour.
      if (!coal && g.skin === "ornaments") holder.style.filter = `hue-rotate(${Math.floor(Math.random() * 360)}deg)`;
      const tw = gsap.fromTo(el, { y: -60, rotate: gsap.utils.random(-30, 30) }, { y: f.clientHeight + 10, rotate: gsap.utils.random(-120, 120), duration: gsap.utils.random(2.2, 3.4) / g.speed, ease: "none", onComplete: () => el.remove() });
      tweens.add(tw);
      el.addEventListener(
        "pointerdown",
        (e) => {
          e.preventDefault();
          tw.kill();
          pts = Math.max(0, pts + (coal ? -3 : 1));
          setScore(pts);
          const pop = document.createElement("span");
          pop.textContent = coal ? "-3" : "+1";
          pop.className = `pointer-events-none absolute font-display text-3xl font-black ${coal ? "text-[#ff6b6b]" : "text-[var(--gold)]"}`;
          pop.style.left = el.style.left;
          pop.style.top = `${gsap.getProperty(el, "y")}px`;
          f.appendChild(pop);
          gsap.to(pop, { y: -50, opacity: 0, duration: 0.6, onComplete: () => pop.remove() });
          gsap.to(el, { scale: coal ? 0.6 : 1.8, opacity: 0, duration: 0.25, onComplete: () => el.remove() });
          if (coal) gsap.fromTo(f, { x: 0 }, { x: 8, duration: 0.05, repeat: 5, yoyo: true, clearProps: "x" });
        },
        { once: true },
      );
    };
    const sp = setInterval(spawn, 520 / g.speed);
    const tick = setInterval(() => {
      t -= 1;
      setLeft(t);
      if (t <= 0) stop(true);
    }, 1000);
    const stop = (end = false) => {
      clearInterval(sp);
      clearInterval(tick);
      tweens.forEach((x) => x.kill());
      f.querySelectorAll("button").forEach((b) => b.remove());
      live.current = null;
      if (!end) return;
      setState("over");
      setBest((b) => {
        const nb = Math.max(b ?? 0, pts);
        try {
          localStorage.setItem(bestKey, String(nb));
        } catch {}
        return nb;
      });
      boom(0.4, Math.min(1.5, 0.4 + pts / 20));
    };
    live.current = { stop };
    spawn();
  };
  return (
    <div>
      <div className="hidden">
        {(["ornaments", "snowballs", "presents", "stars", "coal"] as const).map((k) => (
          <span key={k} data-tpl={k}>
            <Item skin={k} />
          </span>
        ))}
      </div>
      <div className="mx-auto flex max-w-md items-center justify-between px-1 text-sm font-semibold text-[var(--paper)]">
        <span>
          Score <span className="font-display text-2xl font-black text-[var(--gold)] tabular-nums">{score}</span>
        </span>
        <span className="tabular-nums">{state === "play" ? `${left}s` : best !== null ? `Best ${best}` : `${g.seconds}s`}</span>
      </div>
      <div ref={field} className="relative mx-auto mt-2 h-[52vh] max-h-[440px] w-full max-w-md touch-none overflow-hidden rounded-2xl border border-white/15 bg-[linear-gradient(#0e2f22,#06150f)] select-none">
        {state !== "play" ? (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/35 p-6 text-center">
            {state === "over" ? (
              <>
                <p className="font-display text-6xl font-black text-[var(--gold)]">{score}</p>
                <p className="text-sm text-[var(--paper)]/85">{best !== null && score >= best ? "New best! Screenshot it." : `Your best today: ${best ?? score}`}</p>
              </>
            ) : (
              <p className="max-w-xs text-sm text-[var(--paper)]/85">{gift.line}</p>
            )}
            <button type="button" onClick={start} className="font-display h-12 cursor-pointer rounded-full bg-[var(--gold)] px-7 text-xl font-black text-[#10141a] transition-transform active:scale-95">
              {state === "over" ? "Play again" : "Start"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ── Trivia ───────────────────────────────────────────────── */
function Trivia({ gift, onDone }: RP) {
  const brand = useBrand();
  const t = gift.trivia!;
  const key = brand.key(`advent2:trivia:${gift.day}`);
  const root = useRef<HTMLDivElement>(null);
  const [pick, setPick] = useState<number | null>(null);
  useEffect(() => {
    try {
      const v = localStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (v !== null) setPick(Number(v));
    } catch {}
    onDone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".tv-opt", { y: 30, opacity: 0, rotateX: -50, stagger: 0.08, duration: 0.45, ease: "back.out(1.7)" });
      });
    },
    { scope: root },
  );
  const choose = (i: number, el: HTMLElement) => {
    if (pick !== null) return;
    setPick(i);
    try {
      localStorage.setItem(key, String(i));
    } catch {}
    if (i === t.answer) {
      boom(0.5);
      if (!reduced()) gsap.fromTo(el, { scale: 1 }, { scale: 1.08, duration: 0.15, yoyo: true, repeat: 1 });
    } else if (!reduced()) gsap.fromTo(el, { x: 0 }, { x: 10, duration: 0.05, repeat: 7, yoyo: true, clearProps: "x" });
  };
  return (
    <div ref={root} className="mx-auto max-w-md">
      <div className="grid gap-2 [perspective:800px]">
        {t.options.map((o, i) => {
          const state = pick === null ? "" : i === t.answer ? "border-[#7fd49a] bg-[#7fd49a]/20" : i === pick ? "border-[#ff6b6b] bg-[#ff6b6b]/15" : "opacity-50";
          return (
            <button key={o} type="button" onClick={(e) => choose(i, e.currentTarget)} disabled={pick !== null} className={`tv-opt flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-2xl border-2 border-white/15 bg-black/30 px-4 py-3 text-left text-lg font-semibold text-[var(--paper)] transition-colors ${state}`}>
              <span className="font-display flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-base font-black">{"ABCD"[i]}</span>
              <span className="break-words">{o}</span>
            </button>
          );
        })}
      </div>
      {pick !== null ? (
        <div className="mt-4">
          <p className="font-display text-3xl font-black" style={{ color: pick === t.answer ? "#7fd49a" : "#ff6b6b" }}>
            {pick === t.answer ? "Nailed it." : "Lump of coal."}
          </p>
          <p className="mt-1 text-[var(--paper)]/85">{t.fact}</p>
        </div>
      ) : null}
    </div>
  );
}

/* ── Fortune cookie: tap to crack ─────────────────────────── */
function Fortune({ gift, onDone }: RP) {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const lucky = useMemo(() => Array.from({ length: 4 }, (_, i) => ((gift.day * 31 + i * 17) % 89) + 1), [gift.day]);
  const crack = () => {
    if (open) return;
    setOpen(true);
    onDone();
    if (reduced()) return;
    requestAnimationFrame(() => {
      const split = new SplitText(".fc-text", { type: "words" });
      gsap
        .timeline()
        .to(".fc-left", { x: -90, rotate: -35, opacity: 0, duration: 0.6, ease: "power3.out" })
        .to(".fc-right", { x: 90, rotate: 35, opacity: 0, duration: 0.6, ease: "power3.out" }, "<")
        .fromTo(".fc-slip", { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: "back.out(1.6)" }, "<0.15")
        .from(split.words, { opacity: 0, y: 8, stagger: 0.05, duration: 0.3 })
        .add(() => boom(0.5, 0.6));
    });
  };
  return (
    <div ref={root} className="mx-auto max-w-md">
      <button type="button" onClick={crack} disabled={open} aria-label="Crack the fortune cookie" className="relative mx-auto block h-44 w-full cursor-pointer">
        <span className={`fc-left absolute top-6 left-1/2 -ml-24 text-[110px] leading-none ${open ? "" : "advent-wiggle"}`} style={{ clipPath: "inset(0 50% 0 0)" }}>
          🥠
        </span>
        <span className={`fc-right absolute top-6 left-1/2 -ml-24 text-[110px] leading-none ${open ? "" : "advent-wiggle"}`} style={{ clipPath: "inset(0 0 0 50%)" }}>
          🥠
        </span>
        {!open ? <span className="absolute inset-x-0 bottom-0 text-sm font-semibold text-[var(--paper)]/75">Tap to crack it</span> : null}
      </button>
      {open ? (
        <div className="fc-slip mx-auto -mt-20 origin-center rounded-md bg-[#fbf7ec] px-5 py-4 text-[#2a2118] shadow-xl">
          <p className="fc-text font-serif text-lg leading-snug italic">{gift.line}</p>
          <p className="mt-2 font-mono text-[11px] tracking-widest text-[#7a6a55] uppercase">Lucky numbers {lucky.join(" · ")}</p>
        </div>
      ) : null}
      {open ? <Faces gift={gift} /> : null}
    </div>
  );
}

/* ── Ugly sweater: knit one for any team ──────────────────── */
const PALETTES = [
  ["#b3261e", "#f6f3ea", "#1d5a3c"],
  ["#0f3b26", "#e9c46a", "#b3261e"],
  ["#1f3a6b", "#f6f3ea", "#9fc3ff"],
  ["#5a1414", "#7fd49a", "#f6f3ea"],
  ["#3b2412", "#e9c46a", "#d64545"],
];
function Sweater({ gift, onDone }: RP) {
  const [team, setTeam] = useState<{ id: string; team: string } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => onDone(), [onDone]);
  useEffect(() => {
    if (!team || !svg.current || reduced()) return;
    gsap.fromTo(svg.current.querySelectorAll(".sw-row"), { opacity: 0, scaleX: 0 }, { opacity: 1, scaleX: 1, transformOrigin: "50% 50%", stagger: 0.12, duration: 0.35, ease: "power2.out" });
    gsap.fromTo(svg.current, { rotate: -4, scale: 0.85 }, { rotate: 0, scale: 1, duration: 0.6, ease: "elastic.out(1, 0.5)", onComplete: () => boom(0.5, 0.6) });
  }, [team]);
  const h = team ? hashStr(team.team) : 0;
  const [base, a, b] = PALETTES[h % PALETTES.length];
  const motif = ["❄", "🦌", "🎄", "⭐", "🔔"][(h >> 3) % 5];
  return (
    <div className="mx-auto max-w-md">
      <div className="flex flex-wrap justify-center gap-1.5">
        {(gift.teams ?? []).map((t) => (
          <button key={t.id} type="button" onClick={() => setTeam(t)} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm font-semibold break-words transition-colors ${team?.id === t.id ? "border-[var(--gold)] bg-[var(--gold)] text-[#10141a]" : "border-white/20 text-[var(--paper)] hover:bg-white/10"}`}>
            {t.team}
          </button>
        ))}
      </div>
      {team ? (
        <svg ref={svg} viewBox="0 0 300 300" className="mx-auto mt-5 w-full max-w-[320px] drop-shadow-[0_20px_30px_rgba(0,0,0,0.5)]" role="img" aria-label={`An ugly sweater for ${team.team}`}>
          <defs>
            <pattern id="knit" width="8" height="8" patternUnits="userSpaceOnUse">
              <path d="M0 4 L4 0 L8 4 L4 8 Z" fill={base} stroke="rgba(0,0,0,0.12)" strokeWidth="0.6" />
            </pattern>
            <clipPath id="body">
              <path d="M95 30 L130 20 Q150 40 170 20 L205 30 L265 70 L245 125 L215 110 L215 285 L85 285 L85 110 L55 125 L35 70 Z" />
            </clipPath>
          </defs>
          <path d="M95 30 L130 20 Q150 40 170 20 L205 30 L265 70 L245 125 L215 110 L215 285 L85 285 L85 110 L55 125 L35 70 Z" fill="url(#knit)" stroke="rgba(0,0,0,0.35)" strokeWidth="3" />
          <g clipPath="url(#body)">
            {[60, 200, 255].map((y, i) => (
              <g key={y} className="sw-row">
                <rect x="0" y={y} width="300" height="16" fill={i % 2 ? b : a} />
                {Array.from({ length: 19 }, (_, k) => (
                  <path key={k} d={`M${k * 16} ${y + 16} l8 -8 l8 8`} fill="none" stroke={i % 2 ? a : b} strokeWidth="3" />
                ))}
              </g>
            ))}
            <g className="sw-row">
              {Array.from({ length: 6 }, (_, k) => (
                <text key={k} x={30 + k * 48} y="104" fontSize="26" textAnchor="middle">
                  {motif}
                </text>
              ))}
            </g>
            <g className="sw-row">
              <rect x="85" y="130" width="130" height="58" fill="rgba(0,0,0,0.18)" />
              <text x="150" y="160" textAnchor="middle" fontFamily="'Big Shoulders', 'Arial Narrow', sans-serif" fontWeight="900" fontSize="24" fill={a} {...(team.team.length > 9 ? { textLength: 120, lengthAdjust: "spacingAndGlyphs" } : {})}>
                {team.team.toUpperCase().slice(0, 22)}
              </text>
              <text x="150" y="180" textAnchor="middle" fontSize="16">
                {motif} {motif} {motif}
              </text>
            </g>
          </g>
          <path d="M130 20 Q150 40 170 20" fill="none" stroke={a} strokeWidth="6" />
        </svg>
      ) : (
        <p className="mt-6 text-sm text-[var(--paper)]/75">Pick a team above.</p>
      )}
    </div>
  );
}
function hashStr(s: string) {
  let x = 2166136261;
  for (const ch of s) x = Math.imul(x ^ ch.charCodeAt(0), 16777619) >>> 0;
  return x;
}

/* ── Snowball fight: the league pops up from snow forts ───── */
const clock = () => Date.now();
let floatId = 0;
type Pop = { who: { id: string; nick: string } | "santa"; key: number; hit: boolean } | null;
function SnowFight({ gift, onDone }: RP) {
  const brand = useBrand();
  const g = gift.game!;
  const cast = gift.cast ?? [];
  const bestKey = brand.key(`advent2:best:${gift.day}`);
  const [forts, setForts] = useState<Pop[]>(() => Array(6).fill(null));
  const [state, setState] = useState<"ready" | "play" | "over">("ready");
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(g.seconds);
  const [best, setBest] = useState<number | null>(null);
  const [top, setTop] = useState<[string, number] | null>(null);
  const [floats, setFloats] = useState<{ k: number; i: number; text: string; bad: boolean }[]>([]);
  const hits = useRef(new Map<string, number>());
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const field = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      const b = localStorage.getItem(bestKey);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (b) setBest(Number(b));
    } catch {}
    onDone();
    const t = timers.current;
    return () => t.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const later = (f: () => void, ms: number) => timers.current.push(setTimeout(f, ms));
  const start = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    hits.current = new Map();
    setScore(0);
    setFloats([]);
    setForts(Array(6).fill(null));
    setState("play");
    const end = clock() + g.seconds * 1000;
    let key = 0;
    const tick = () => {
      const remain = Math.max(0, Math.ceil((end - clock()) / 1000));
      setLeft(remain);
      if (remain <= 0) return finish();
      later(tick, 250);
    };
    const pop = () => {
      if (clock() >= end) return;
      const elapsed = 1 - (end - clock()) / (g.seconds * 1000);
      const up = Math.max(520, (1250 - elapsed * 500) / g.speed);
      setForts((f) => {
        const free = f.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0);
        if (!free.length) return f;
        const i = free[Math.floor(Math.random() * free.length)];
        const k = ++key;
        const who = Math.random() < 0.16 ? "santa" : cast[Math.floor(Math.random() * cast.length)];
        later(() => setForts((ff) => ff.map((x, j) => (j === i && x?.key === k ? null : x))), up);
        return f.map((x, j) => (j === i ? { who, key: k, hit: false } : x));
      });
      later(pop, Math.max(260, (700 - elapsed * 300) / g.speed));
    };
    later(pop, 400);
    tick();
  };
  const finish = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setForts(Array(6).fill(null));
    setTop([...hits.current].sort((a, b) => b[1] - a[1])[0] ?? null);
    setState("over");
    setScore((sc) => {
      setBest((b) => {
        const nb = Math.max(b ?? 0, sc);
        try {
          localStorage.setItem(bestKey, String(nb));
        } catch {}
        return nb;
      });
      boom(0.4, Math.min(1.5, 0.4 + sc / 20));
      return sc;
    });
  };
  const throwAt = (i: number) => {
    const f = forts[i];
    if (state !== "play" || !f || f.hit) return;
    const bad = f.who === "santa";
    const name = f.who === "santa" ? "Santa" : f.who.nick;
    if (f.who !== "santa") hits.current.set(f.who.nick, (hits.current.get(f.who.nick) ?? 0) + 1);
    setScore((sc) => Math.max(0, sc + (bad ? -3 : 1)));
    setForts((ff) => ff.map((x, j) => (j === i && x ? { ...x, hit: true } : x)));
    const k = ++floatId;
    setFloats((fl) => [...fl.slice(-6), { k, i, text: bad ? "Naughty list! -3" : `Got ${name}!`, bad }]);
    later(() => setFloats((fl) => fl.filter((x) => x.k !== k)), 800);
    later(() => setForts((ff) => ff.map((x, j) => (j === i && x?.key === f.key ? null : x))), 380);
    if (bad && field.current && !reduced()) gsap.fromTo(field.current, { x: 0 }, { x: 9, duration: 0.05, repeat: 5, yoyo: true, clearProps: "x" });
  };
  return (
    <div>
      <div className="mx-auto flex max-w-md items-center justify-between px-1 text-sm font-semibold text-[var(--paper)]">
        <span>
          Hits <span className="font-display text-2xl font-black text-[var(--gold)] tabular-nums">{score}</span>
        </span>
        <span className="tabular-nums">{state === "play" ? `${left}s` : best !== null ? `Best ${best}` : `${g.seconds}s`}</span>
      </div>
      <div ref={field} className="relative mx-auto mt-2 w-full max-w-md touch-manipulation overflow-hidden rounded-2xl border border-white/15 bg-[linear-gradient(#0b1f3a,#173a5e_55%,#dfeef8_56%,#f6fbff)] p-3 pt-6 select-none">
        <div className="grid grid-cols-3 gap-x-2 gap-y-4">
          {forts.map((f, i) => (
            <button key={i} type="button" aria-label={f ? (f.who === "santa" ? "Santa (don't hit)" : `Hit ${f.who.nick}`) : "Empty fort"} onPointerDown={() => throwAt(i)} className="relative h-28 cursor-pointer overflow-hidden sm:h-32">
              {/* who's popping up */}
              <span className={`absolute inset-x-0 bottom-6 flex flex-col items-center transition-transform duration-150 ease-out ${f ? "translate-y-0" : "translate-y-[120%]"}`}>
                {f ? (
                  f.who === "santa" ? (
                    <span className="text-5xl leading-none">🎅</span>
                  ) : (
                    <span className="relative">
                      <MgrPhoto id={f.who.id} alt="" width={64} height={64} className="size-16 rounded-full object-cover ring-[3px] ring-white" />
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-xl">🎅</span>
                    </span>
                  )
                ) : null}
                {f && f.who !== "santa" ? <span className="mt-0.5 max-w-full rounded bg-black/55 px-1 text-[10px] font-bold break-words text-white">{f.who.nick}</span> : null}
              </span>
              {f?.hit ? <span aria-hidden className="advent-splat absolute bottom-10 left-1/2 size-16 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,#fff_40%,rgba(255,255,255,0.6)_60%,transparent_72%)]" /> : null}
              {/* the snow fort */}
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-9 rounded-t-[50%] bg-[radial-gradient(circle_at_50%_0%,#fff,#d7e8f3)] shadow-[inset_0_-6px_10px_rgba(120,160,200,0.35)]" />
              {floats
                .filter((x) => x.i === i)
                .map((x) => (
                  <span key={x.k} className={`advent-float font-display pointer-events-none absolute inset-x-0 top-1 text-center text-lg font-black break-words ${x.bad ? "text-[#ff6b6b]" : "text-[var(--gold)]"} drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]`}>
                    {x.text}
                  </span>
                ))}
            </button>
          ))}
        </div>
        {state !== "play" ? (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#06140e]/70 p-6 text-center">
            {state === "over" ? (
              <>
                <p className="font-display text-6xl font-black text-[var(--gold)]">{score}</p>
                <p className="text-sm text-[var(--paper)]/90">
                  {top ? `You got ${top[0]} the most (${top[1]} time${top[1] === 1 ? "" : "s"}). ` : ""}
                  {best !== null && score >= best ? "New best!" : `Best: ${best ?? score}`}
                </p>
              </>
            ) : (
              <p className="max-w-xs text-sm text-[var(--paper)]/90">{gift.line}</p>
            )}
            <button type="button" onClick={start} className="font-display h-12 cursor-pointer rounded-full bg-[var(--gold)] px-7 text-xl font-black text-[#10141a] transition-transform active:scale-95">
              {state === "over" ? "Rematch" : "Start the fight"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
