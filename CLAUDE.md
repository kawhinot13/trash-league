@AGENTS.md

# Trash League website (Next.js): how to build here

The homepage is the official site of the Trash fantasy basketball league (Sleeper).
Data: `src/data/league.json` (built by `scripts/build-league-data.py` from ../mdv-video/data/raw);
live Season 4 table via `liveStandings()` in `src/lib/league.ts` ('use cache', minutes). In this cloud
sandbox run `next dev`/`next build` with `NODE_USE_ENV_PROXY=1` so server fetches reach Sleeper.
Head-to-head data is from Sleeper's weekly scores and is unreliable: always label it "per Sleeper".

## Data
- `src/data/extras.json` is rebuilt by `python3 scripts/build-extras.py <cache-dir> src/data/extras.json` (Sleeper lineups, box scores, transactions, live player bios). A daily scheduled task reruns it and pushes to `main`.
- Rosterdle/Trashle and The Lineup: from 2026-11-16 every league of a sport (Trash included) gets the same player each
  day, from `src/data/daily-pool.json` (append-only; `scripts/build-daily-pool.py`; `core/daily-pool.ts`, The Lineup
  walks its own order). Each league keeps its own history clues ("never" when nobody there rostered him). The
  daily extras build refreshes pool teams with `--refresh-only`. Never reorder or remove pool entries.
- Dumpster Dive has a written calendar (`Calendar` in `core/dive.ts`, `extendCalendar`): days already written never
  change; the next 30 are planned from the data. Trash: `src/data/dive-calendar.json`, extended by `npm run calendar`
  in the daily refresh. Rafterlore: `Dataset.diveCalendar`, extended in the grade step (jobs.ts). Saved games keep
  their questions (`qs`). Never edit a past or current day; hand-picked days go in `PINNED` before they're written.
  Pack leagues on Rafterlore (Trash) plan AND show questions through `packDataset` (packs/view.ts: nicknames + the
  pack's `leagueName`, flag `diveNames: 2`), so planned texts always match what the page builds; a text mismatch
  silently swaps questions (that broke the 2026-11-18 picks). `PINNED` texts must exist in Trash's pool
  (tests/dive-calendar.test.ts, also checks no repeats). From `BROAD_FROM` (2026-11-20) planned days have one NBA-team
  question and at most `MAX_WHO` (2) manager questions (owner: broad over who-owned-whom); v4 types Positions and
  Season rosters plan only from then; `OVERUSED` shapes rest 10 days after RESTART. NBA-team questions count every team a player
  has played for in the league's seasons (box scores record each game's team: `weekTeams`, `extras.teamsPlayed`,
  built in the grade step; Rafterlore only) plus his team today. From `BIG_NIGHT_FROM` (2026-11-20): the season-average
  question uses a lower bar (25+ answers) and "Big nights" asks for one N+ start (lock-in leagues: "had an N+ lock-in";
  bar = highest with 100+ answers, Trash 80+; `extras.bigNights` from Sleeper's starter points, Rafterlore only).
  Roster questions (Locker room, Season rosters, NBA teams, Positions, Waiver wire, Cut list) also count pickups the
  weekly rosters miss (dropped mid-week, or picked up in the week in progress): `RawSeason.added` (dataset.ts, Rafterlore).
  100-point answers are spread (owner's call 2026-11-20): `spreadKrillions` gives each prompt's 100 to its deepest
  answer (top 20%, 5+) not already a 100 elsewhere; `distinctTops` makes one day's five 100s all different.
  One-off day resets (owner's call): `RESETS` in `lib/app/game-resets.ts` deletes that day's scores once and PlayGate
  clears each browser's saved game (`resets` in `/api/l/[id]/scores?who=1`). 2026-11-20: Trash's Dive, then
  Trash's Starting Nine (redone grid); 2026-11-21: Trash's Starting Nine again (remade, roomier).
  One-manager redos (owner's call): `REDOS` in game-resets.ts keeps the first N answers of that manager's day
  (`redosFor`: finished score removed once; PlayGate `applyRedos` trims the browser's save once per token).
  2026-11-21: KawhiNot, Dive prompt 4.
  Saved dives were re-scored once per league with the current boards (`rescoreDiveOnce`, `rescorePicks`, marker
  `rescore-dive2-b` in `game_resets`); PlayGate's restore then puts the new scores in each browser.
  Prompts can carry `from`/`to` days so planned days switch questions without touching written ones. The owner cares about Rafterlore; the Trash site is now
  titled "Test Trash Fantasy" (test copy).
- Starting Nine (Rafterlore home, basketball; `core/grid.ts`, `components/trash/grid.tsx`, game id "grid"): daily 3x3,
  six categories of six different kinds, broad first (labels say Trash vs NBA: "First-round pick in a Trash draft";
  MIN_CELL 6..MAX_CELL 80; no elite tiers: big lock-ins 50-80, starts to 40, points to 1,000, avg to 50, NBA
  15/20 PPG etc.; owner 2026-11-21): at most ONE "whose team" square (`OWN_KINDS`: rostered by /
  drafted by / title / runner-up team), on ~40% of days (FNV coin per day), owner's call 2026-11-20 (too hard to
  recall); no clashing pairs (`CLASH`). Kinds include
  (NBA team, conference, big-lock-in tiers 50+..., starts / points / avg tiers, waivers, trades, first-round, late
  round, positions, journeymen, playoff starters, never started, one season, every season, real NBA averages from
  `extras.nbaSeasons` (grade step): PPG/RPG/APG/3s/steals/blocks/minutes tiers, 40/50-point games). The day's grid
  is chosen ONLY from finished seasons (`gateIds`; MIN_CELL 3..MAX_CELL 60 per square), so this season's answers can
  grow but the grid never changes mid-day; a started game also pins its grid (`ids`). 9 guesses, player once.
  Scoring is RARITY, lower is better (owner's call 2026-11-21): each right answer = its estimated share of picks
  (`cellRarity`: rank by fame among the square's finished-season answers, then a log-scale spread (exponent RARITY_CURVE
  1.15) from RARITY_TOP 60% (most obvious only; others cap at 56) to RARITY_FLOOR 0.2% for the deepest, each middle
  answer nudged 0.78-1.28x by a per-player FNV wobble, hundredths under 1%; owner 2026-11-21: common players read high, rare ones spread like the Dive; fame from
  finished seasons, newcomers by draft slot, so stable all season), empty = 100, total 0..900. Board id "nine" ("grid"
  and "grid2" are dead: grid2 never saved, the API capped scores at 1,000; "nine" allows 9,000); posted as
  `rarityToScore` (9000 - rarity x 10); the Leaderboard marks a score posted only once the server keeps it so the shared API's higher-is-better math holds; `Leaderboard
  rarity` shows rarity and averages. Finish show once per day per browser (`grid-shown:<day>`): lights down, squares
  flip in order while the counter drops from 900, then `FinalCard` (GSAP timeline + SplitText tier name, elastic
  slam, gold sweep), confetti at 200 or lower; guesses: `PickReveal` over the grid (GSAP: card flips up, rarity counts down from 100%, `rarityName` label in SplitText,
  ring + shine, drops away; tap to skip), deep cuts (<5%) burst; misses shake. The card must not clip (no overflow-hidden on
  the game card: it cut off the name suggestions on phones). Top right shows squares filled, not rarity. After the game, tapping any square opens a sheet (portal; bottom sheet on
  phones) with that square's right answers, most named first, and their rarity; no long answer list under the game.
  Today's (2026-11-21) Starting Nine scores were re-posted once with the new spread (`REPOSTS` in game-resets.ts empties
  the day's board once; Leaderboard `postAs="v2"` makes each browser post again, answers kept). Never call it Immaculate Grid or copy its look.
- Advent calendar (Rafterlore league home, December; owner's call 2026-12-01: "a good mix, not just league history"):
  `core/advent.ts` (`adventGifts`, pure, tests/advent.test.ts) + `components/trash/advent.tsx`. Opens by itself once a
  day Dec 1-25 per browser (`advent:seen`), gift button bottom right all December (`openUpTo`: doors 1..date, ET).
  24 doors in a shuffled wall, ornament tree fills as doors open (star lights at 24). Mix (`plan`): mini-games (catch
  ornaments/snowballs/presents/stars, dodge coal; best per day in the browser), holiday + NBA (or NFL) trivia (settled
  facts only), fortune cookies (some name a manager), ugly sweater per team, Secret Santa draw (seeded circle, nobody
  draws themselves) and 7 league moments (heist, bench crime, champions, draft bust, ride or die, franchise player,
  Christmas Eve MVP) with GSAP reveals (slot, stamp, flip, scratch-off, unwrap, globe, burst, count-up). Every door
  swings open on its hinge first. State in the browser only (no database).
  Look (owner's call 2026-12-01, v2): a wooden frame with string lights, doors wrapped in different papers (`PAPER`)
  with gold foil number tags and ribbons, mixed sizes (`SPAN`) in a gap-free order (`ORDER`, found by simulating the
  4-column dense grid; re-check if spans change); opened doors swing ajar. Day 1 and 23 are a Snowball fight
  (`SnowFight`: the league's managers pop up from six snow forts, Santa costs 3). Storage keys are `advent2:*`
  (everyone was reset once on 2026-12-01); bump the prefix again to reset everyone.
- Daily-game leaderboards live in Redis via `/api/scores` (env `KV_REST_API_URL` + `KV_REST_API_TOKEN`, or the `UPSTASH_REDIS_REST_*` pair). Without them the boards stay hidden.

## Rafterlore (multi-league app: `/l`, `/privacy`, `/terms`; own domain rafterlore.com)
- rafterlore.com serves the same deployment: `next.config.ts` rewrites its `/` to `/l` and redirects Trash pages
  there (host-matched, so the Trash site is unaffected).
- Product name: Rafterlore (`src/lib/app/brand.ts`). Any Sleeper NBA or NFL head-to-head points league. Sport is
  per league (`src/lib/core/sport.ts`, `FamilyView.sport`, `brand.sport`, `LiveSource.sport`); basketball is the
  default everywhere so Trash is untouched. Football replays weeks from matchup `players_points` (no box scores).
  No player photos on Rafterlore: designed badges (`brand.headshots = "badge"`, `PlayerBadge`); Trash keeps photos.
  Exception (owner's call 2026-11-17): Trash's own league on Rafterlore (pack "trash") shows Sleeper headshots; never
  other leagues, never use it as Rafterlore's public demo, and switch it back to badges if Rafterlore ever earns money. Pages live in
  `src/app/(rafterlore)/` with their own shell; the Trash site lives in `src/app/(trash)/`. Rafterlore never imports Trash
  data or chrome. League pages: overview, this week (live, per Sleeper), waivers, rivals, managers + profiles.
- Shared features: `src/lib/core/` holds every league feature as pure functions over a `Dataset` (Trash's
  league.json + extras.json shape) or a `LiveSource`. Trash's `src/lib/*.ts` are thin wrappers passing Trash's data;
  Rafterlore builds each league's dataset in the grade step (`src/lib/app/dataset.ts`, stored in `analyses`).
  Shared UI in `src/components/trash/` takes a brand (`brand.tsx`: photos, links, names, storage keys, leaderboard,
  holiday) whose defaults are Trash's, so Trash renders identically. Change shared code only if Trash's HTML stays
  the same (verify by diffing prerendered pages before/after).
- Rafterlore code: `src/lib/app/` (Sleeper client + throttle, caches, discovery, replay, grading, store, jobs, live
  features, rate limits, validation, redaction). League pages under `src/app/(rafterlore)/l/[leagueId]/`: home
  (games), live, waivers, managers (+ profiles), rivals, history, stats, front-office. `gate.tsx` loads a league, handles not
  found / limited / removed / error and wraps pages in the league's brand.
- Logo: the ribbon R (owner's design), one traced path in `components/app/mark-path.ts` (`RMark`, `RLoader` in
  `mark.tsx`; green #013825). Assets in `public/brand/` (adaptive tab SVG, PNG tiles, .ico, webmanifest);
  rafterlore.com's `/favicon.ico` is rewritten to the R. Trash keeps its own favicon (`public/favicon.ico`).
- Look: identical to the Trash site (same palette, GlassNav, Hero with the league name centered, PageIntro, footer).
  Holiday decor follows the same `HOLIDAY` switch as Trash (snow, lights, santa hat, countdown, "Merry Christmas"),
  but never the Trash song (`music={false}`) or "Trashmas".
- Speed: league pages are pre-built and served from the cache (ISR): no `connection()`, headers, cookies or
  `Date.now()` in their render path. They read `storedLeague()` (`'use cache: remote'`, tagged `family:<id>` and
  `league:<id>`), never the database directly. Unstored leagues render `<Importer>`, which calls the rate-limited
  import API; the client pings `/api/l/[id]/refresh` for in-season Sleeper refreshes and regrades. Call
  `invalidateFamily()` whenever stored data changes (`saveFamily` also drops `league:<id>`). Routine updates use
  "soon" (stale-while-revalidate, nobody waits); "now" only for first import/grade, removal and restore. Live features use the remote cache too.
- "Your leagues" (Rafterlore home): every league opened through Rafterlore, kept until removed (×); searching is
  behind "Add a league". Saved in the browser (`rl:my-leagues`), or on the account when signed in (moved on sign-in).
- Accounts (optional, Sign in with Google; `src/lib/app/account.ts`, `/api/auth/*`, `/api/me`): remember a Sleeper
  username and your leagues. Stores Google's account id, first name, that username and up to 30 leagues;
  no email or password. Needs `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_SECRET` (32+ chars) in Vercel; without
  them sign-in is hidden. Sessions are HMAC-signed cookies with a per-account version (sign-out ends every session).
  Read only in API routes and the browser (`useMe`), never in page renders, so pages stay pre-built.
- Daily-game standings (Rafterlore): with sign-in on, only signed-in accounts post (`/api/l/[id]/scores`). Each account
  links to one Sleeper user (`sleeper_links`, unique both ways). No code (owner's call), but an account can only be
  the manager whose username is saved on it (`accounts.sleeper`, saved on search, or set by tapping your team in the gate: with no saved username,
  `PlayGate` shows the league's managers to pick, claimed ones greyed out; typing stays as a fallback). Before a
  game starts, `PlayGate` (uses `/api/l/[id]/scores?who=1`) asks "Who are you?" once (first game only), and in leagues
  that manager isn't in it shows "You're not in this league" instead of the game. First account to claim a manager keeps them. One try a day on any device: the finished game (answers) is saved with the score (`game_scores.state`) and
  `PlayGate` restores it before the game mounts; older scores without it show "You already played today".
  Games in progress sync to the account too (`game_progress`, POST `{progress:true}` to the scores API every 15
  seconds while changed; `who=1` returns `progress`; the further one wins, `progressOf`, never moves back), so
  phone and computer play ONE game. Resets/redos also clear that progress. Today / This week / All time / High scores (scores kept ~a year; boards refresh every 2 min while the tab is visible and in use). With sign-in
  on, Rafterlore's daily games require signing in (`PlayGate` in components/app/play-gate.tsx; client-side, pages stay
  pre-built; without the auth env everyone plays). Trash keeps its honor-system board (no `viewer` in its API).
- Recreational use: Rafterlore is a history/analytics/entertainment site with no link to betting. First import of a
  league requires the acknowledgement (`use-ack.ts`; import API returns 428 without it); stored as version + time on
  `families` only, and in the browser (`rl:use-ack`). Terms have "Recreational and informational use"; footer line says
  "independent ... for recreational and informational use only". Never mention the owner's personal circumstances.
- Admin (`/l/admin`, per request, noindex): owner dashboard of totals and league-level facts, never individual
  people. Admin = Google-verified email listed in `ADMIN_EMAILS` (Vercel env; never in the repo), checked at each
  sign-in; the email is not stored (only `accounts.is_admin`). Others get not-found. "People" = unique Sleeper usernames
  that searched and opened a league (`finder_people`: keyed HMAC of the lowercased username only, never the name;
  `/api/l/find/opened`, sent by the Finder on open). Plus 8-week series, accounts, proven managers, Yahoo, plays.
- Traffic: Vercel Web Analytics (`<Analytics />` in the root layout; cookieless; enable in the Vercel dashboard).
- Database: Postgres via `DATABASE_URL` (Neon in production); schema created on first use (`db.ts`).
  Neon's free plan bills compute time while the database is awake, so let it sleep (owner's call 2026-11-28, after the
  quota ran out): browser polls go through `pollWhileActive` (`lib/client/poll.ts`: only while the tab is visible AND
  used in the last 10 min; `BOARD_POLL_MS` 2 min for standings + market; `PROGRESS_SYNC_MS` 15 s, changed games only,
  plus on hide); in-season catch-up regrades at most every 2 hours per league (`CATCH_UP_MS`). Never add a timer that
  hits the database without it. The build only pre-builds the example league if the database answers
  (`l/[leagueId]/layout.tsx` pings it, 8 s); otherwise it uses a stand-in id so a database outage never fails a deploy.
  Vercel's free plan has a small monthly image-resizing allowance: remote photos (Sleeper CDN headshots and
  avatars) are `unoptimized` (served straight from Sleeper, already small); only local files go through next/image.
- Sleeper calls: always through `sleeper()` in `sleeper.ts`. It goes through `throttle.ts` (500 calls/min shared across
  instances via Postgres, 8/s per instance, shared backoff on 429). The player list (daily) and box-score weeks are
  cached in `sleeper_cache` (`sleeper-cache.ts`). Never call Sleeper with raw `fetch`.
- Safety: per-network limits (`ratelimit.ts`: 4 new leagues/hour, 10/day; lookups; removals), only salted IP hashes,
  kept 2 days. At most 2 import jobs run at once. Validate every id/username (`validate.ts`). Log errors with
  `logError`/`safeMessage` (`safe.ts`), never raw errors; visitors only see plain messages. Secrets stay server-side.
- Legal: free and non-commercial (Sleeper's API terms). No payments, ads or paywalls; no Sleeper logo; footer says
  "works with Sleeper leagues, not affiliated with or endorsed by Sleeper". Store only public league data
  (`sanitizeBundle` in `family.ts` strips everything else). Optional `RAFTERLORE_CONTACT_EMAIL` shows on /privacy and /terms.
  Exception: Yahoo leagues (private) are stored for, and shown only to, their own managers (below).
- Yahoo Fantasy football (`src/lib/yahoo/`, `/api/yahoo/*`, `/l/yahoo`, `/y/[key]/*`): official Yahoo API, non-commercial,
  text credit "League data from Yahoo Fantasy", no Yahoo logo. Needs `YAHOO_CLIENT_ID` + `YAHOO_CLIENT_SECRET` (+ optional
  `YAHOO_REDIRECT_URI`) and Google sign-in; hidden otherwise. A signed-in account connects Yahoo (OAuth; tokens AES-GCM
  sealed in `yahoo_links`). Import is per member request, one season per step (`import.ts`), converted to Sleeper-shaped
  bundles (`adapter.ts`, players mapped to Sleeper ids via Sleeper's `yahoo_id`) so `analyse`/`buildDataset` and every
  shared feature run unchanged. `/y/*` pages are MEMBERS ONLY, rendered per request (`YahooGate`: signed in + Yahoo
  linked + guid in league members, else notFound), noindex, never cached for others. Brand `source: "Yahoo"` makes shared
  copy say Yahoo (`<Src />`). Head-to-head points leagues only; no Live/Front office for Yahoo (those use Sleeper live data).
- No league removal (owner's call, 2026-11-17): there is no remove page or API; privacy/terms say leagues stay once
  brought in and Rafterlore may remove one at its discretion (by hand, in the database). Leagues removed before that
  stay hidden and are purged by the nightly job as before. `removal.ts` remains only for the old team-name code proof.
- Background jobs: `jobs` table, started after an import, by the page's progress poll, `/api/jobs/tick` and the
  nightly cron. Grading output is versioned (`ANALYSIS_VERSION`); older results regrade on the next visit.
- Nightly cron (`vercel.json`, 10:17 UTC, needs `CRON_SECRET`): housekeeping and purges, refresh every league, save
  official points for into `pf_snapshots`, queue the incremental import. Each run is logged in `cron_runs`;
  `/l/status` shows whether last night ran and failures.
- Exact weekly team scores = change in official points for between saved totals, kept only when it equals the
  opponent's change in points against (`core/official.ts`, earliest capture per week). Never estimate a missing one.
- Numbers: season efficiency uses official totals; anything from weekly matchups (H2H, live, single weeks) says "per Sleeper".
  Words follow the lineup type (`brand.lineup`, `lineupTerms` in `core/lineup-terms.ts`): a "start" is a week in
  the starting lineup, so lock-in leagues say "lock-ins" (Lock-In Index), daily ones "weeks in the lineup" and
  football "starts" (both "Lineup Index"). Never hard-code Trash's years or lineup size in shared copy.
  No live in-week scores for basketball (Sleeper's are wrong; owner's rule: only show scoring that's verified).
  Football live scores are shown: weekly matchup scores sum to the official totals (checked).
- Trade finder / analyzer (`lib/fo-analysis.ts`): stars over depth (owner's call 2026-11-20): a side never gives the
  deal's best player unless it gets back someone within 90% of him (`keepsStar`, `STAR_KEEP`), whatever the totals.
  When someone in a deal is hurt, the analyzer shows a "Right now" (`avail`) / "Fully healthy" (`fullStrength`) toggle.
- Trade court grades (Rafterlore; owner's call 2026-11-23: two depth pieces shouldn't beat a star): VALUE OVER
  REPLACEMENT (`core/trade-value.ts`, used in `analysis.ts`). Waiver line = the Nth best average lock-in (2+ lock-ins),
  N = teams x median roster size, i.e. the best player left once every roster spot is filled (not the last starter:
  lock-in averages bunch, so that line zeroed real starters); early in a season with too few qualifiers, last
  season's line. Each player-week on the roster with games earns max(0, his season average - line). Even = 1.5 x
  (average starter lock-in - line), seasons averaged (Trash: 22). In-season trades under `EARLY_WEEKS` (3) weeks old
  are "Too early to call" (`early`). Dataset carries `extras.tradeScale` {even, repl}, so every `tradeCourt(d)` and
  the GM rating use it; copy `tradeRuleVor`. The Trash site keeps its old raw grades (extras.json has no tradeScale).
- Tonight's pickups (Rafterlore Waivers, basketball, a "Tonight" tab next to All/Guards/Forwards/Centers (`WaiverWire tonight` prop; Trash passes none); owner's call 2026-12-02: "guys who step up when
  the starter is out"): `core/tonight.ts` (`tonightPickups`, pure, tests/tonight.test.ts), fetched in `tonight()`
  (live-features: Sleeper only, no database, 15-minute cache). Out = Out/Doubtful, 24+ mpg, 4+ games, played 2+ of the
  team's last 6 (long absences don't count). v2 (owner, "Kornet's one big night with Castle out"): POSITIONAL: freed
  minutes weighted by position overlap (`overlap`: same G/F/C 1, G-F/F-C 0.45, G-C 0.1), summed over everyone out;
  starts inferred from first-quarter minutes (`START_Q1` 6.5 of 12; Sleeper has no per-game start flag); "next man
  up" = top-minutes non-starter at the spot (rostered players count); listed only with 2+ "without" games or 10+ freed
  minutes at his spot and next up / started without them. Per free agent on a team playing tonight: games WITHOUT those
  players, big-minute games (top quarter, 28+), points/shots per minute; minutes = "without" average (2+ games) else
  average + 30% of the freed minutes (capped at his high); projection blended toward the real "without" average
  (n/(n+2)); listed only if it beats his usual night by 10% + 1.5; ranked 70% projection + 30% big-minute average (2+
  games); two per team, eight total. UI `components/trash/tonight.tsx`. Questionable starters shown as upside only. Only PLAYED games count as team
  games (Sleeper lists the week's upcoming games with empty rows; reading them as "sat out" blanked the board on
  2026-12-03). Quiet night: up to 3 "Closest calls" (`relaxed`: any bump, 8+ freed minutes), labelled long shots.
  Sleeper's whole-team rows (fantasy position TEAM) are skipped.
- The forecast (Live page, Rafterlore; `core/forecast.ts`, `forecastLive` in live-features, `components/trash/forecast.tsx`):
  title line = lowest official scoring index of any champion (`titleLine`); projection = league ppw x blend of official
  scoring index (+ last 3 proven weeks as form, 25%) and best healthy lineup index (results weight games/(games+5));
  rest of the schedule (`scheduleWeeks`) + bracket (league's playoff size, seeded by record then PF) simulated 5,000
  times, seeded; weekly spread = league's median CV from weekly scores (per Sleeper). Says "chances", never "odds".
- GM rating (Rafterlore Stats page, right after the Trapezoid (owner); `core/gm-rating.ts`, `components/trash/gm-rating.tsx`): all-time grade per
  active manager, z-scored vs the league (50 = average): draft 20% (spots gained, rounds 1-6, finished seasons),
  waivers 20% (starter points from pickups a season), trades 20% (trade court net a season), lineups 15% (efficiency),
  results 25% (win rate + rings a season). Trades and lineups are per Sleeper.
- Boom index (Front office "Boom or bust" tab, both sites; `core/boom.ts`, set in `frontOffice`): big-game line = 90th
  percentile of rostered players' games this season; `boom` = share of a player's games over it, `ceil` = average of
  his best quarter (5+ games to rank). Ceilings matter because each slot keeps one game a week.
- Stats page (`/stats`, `/l/[id]/stats`; split from History, which keeps the story): Trapezoid of Excellence,
  Playoff report, trade court, re-draft (+ best pickups on Rafterlore).
- Trapezoid of Excellence + Playoff report (Stats page, both sites): pure math in `core/trapezoid.ts`, UI in
  `components/trash/trapezoid.tsx` / `playoff-report.tsx`. Win % = W/(W+L+T); PF = official regular-season PF /
  weeks (median leagues: games/2); Scoring Index = avg / league avg x 100 (all-time weighted by weeks). Window from the
  league's own champions, only seasons BEFORE the one charted (no leakage); config in `TRAP_CONFIG`. Playoff scores are
  per Sleeper (weekly) and compared only with per-Sleeper regular weeks. Never move the window to fit champions.
- Custom packs (`src/packs/`): league-only features for one league. The Trash pack loads only for Trash's seasons.
  Never put league-specific features in the generic components.
- The Trash Exchange (`/l/[id]/market`, Trash pack only; `src/packs/trash/market/`, `/api/l/[id]/market`): play-money
  market on Trash's teams. Bushy Bucks (cash, 1,000 to start), Perren Coin (per share per official win: opponent's value ÷
  winner's value before the result, 0.5 to 3, `upset`/`payoutPerShare`; ½ for a tie; pairings from Sleeper's schedule only;
  buy at 40 BB a coin, cash in at 30 (`COIN_BACK`); net worth counts coin at 30), Xan Purple Hoodies (bought with coin, never sold, each sold raises the next; standings rank
  hoodies, then net worth). Price = fair value from official PF + record (`fairValues`) x (1 + 0.4% per share held
  league-wide); buy/sell along the same curve, so a round trip is exact. Money in hundredths; orders and dividends run
  under a per-league lock. Managers only, as their linked Sleeper user (PlayGate); nobody can buy their own team. Other leagues: 404 / disabled.
  Coin goes only to shares owned before the paid week's Monday 7 PM ET (`market_lots`); sells take the newest first. Every transaction (buys, sells, swaps, hoodies, payouts) is public in "The ledger"; tapping a name (standings or
  ledger) opens that manager's public portfolio (`portfolios`: cash, coin, hoodies, holdings, shorts at today's values).
  Nothing can be bought with or cashed out for real money; keep it that way. Resets each season (keyed by league id).
  Player stocks (owner's call 2026-11-18, play money only, no entry fee/prizes, Trash only): asset id `p:<pid>`, price =
  60% last-5-games average (`RECENT_GAMES`) + 40% season average (Trash scoring on Sleeper box scores, `playerBoard`, `formFair`;
  under 5 games it starts from last season's points per game (`priorLevels`, 10+ games), else 15 (rookies); injured players hold, since no new games); NO coin/dividends; same curve and lots; you CAN buy players on your own roster (owner's call), never your own team. Board lists
  every active NBA player (on an NBA team, 1+ game; NBA free agents out), plus rostered and held players (dropped stay sellable); computed outside the order lock.
  Player charts are daily, always redrawn with the current formula from box scores (from game 1 with a last-season level, a rookie's from his 5th; saved closing
  prices are not used for players, so a formula change can't leave fake dips);
  Player trades made before the last-5 formula were re-priced once as if it had always applied (`repriceOnce`,
  `repriceTrades`: that day's value from box scores + holdings at the time; differences refunded or charged, shares
  given back if cash runs short; ledger "reprice"). If the player formula ever changes again, do the same: add a key to `REPRICES`.
  every chart (teams too) ends on today's live price.
  The Great Storm (asset `storm`, ticker STORM; owner's lore: Junkyard Dog + KawhiNot warned the league before Season 4):
  value = average of the two team values (`stormFair`), coin = average of their per-share payouts, x1.5 when both win
  (`stormPayout`, ledger "Storm week"); same lots/curve; the two members can't buy it (`STORM_MEMBERS` usernames).
  NBA team stocks (owner's call 2026-11-19, play money, price only, NO coin for real wins): asset `nba:<ABBR>`, all 30
  teams, "NBA teams" tab. Strength = half win %, half Pythagorean (exp 14) from points for/against; 80% season + 20%
  last 10 (`NBA_RECENT_WEIGHT`, less recency than players: records swing more); under 10 games blends from last
  season's strength (`nbaPrior`). Price = 10 + 80 x strength (`nbaFair`). Results only from Sleeper's schedule finals,
  checked (`nbaResults`: finals = quarter sums, W-L = Sleeper's record within 1 game for the NBA Cup final; throws
  otherwise). Trade daily like players (`isDaily`), lock while their game is on, shortable; Mix counts them in "NBA".
  Shorts (teams + players, not STORM; owner's call 2026-11-19): `market_shorts`, collateral = stats-only fair value
  (not spot, so buying can't set one up), close pays `shortValue` = 2x entry - value now, clamped 0..2x; no coin;
  not your own team or own-roster players; player shorts obey the game lock; counted in net worth.
  Team stocks (teams + STORM/companies) trade Mondays only (owner's call 2026-11-19): every team order (buy, sell,
  short, close) works only Monday ET before 7 PM once last week's results posted (`teamWindowOpen`,
  `market_teams.result_at`); closed the rest of the week, no waiting orders (any were refunded once,
  `refundWaitingOnce`). Coin counts shares owned before Monday 7 PM of the paid week (`GAME_TIME_MS`). Team buys/shorts
  from Nov 16-19 were backdated to that Monday 6:59 PM (`backdateOnce`, `market_meta`). Player stocks stay daily.
  Tickers: made from nicknames, except owner-chosen ones in `TICKERS` (by Sleeper username): JYD, DILL, LAZ, JRIV, LINR.
  Desk shows holdings, then a "Portfolio mix" donut (`Mix`: Bushy Bucks, Teams, Players, Perren Coin at 30,
  Companies, Shorts; fixed slot order, palette validated on --bin-2 with the dataviz validator; hoodies not counted).
  Over/under-performing (Teams tab panel + "expected N wins" per row): `expectedWins` = Pythagorean (exponent 14)
  from official PF and PA; luck = actual wins minus expected. Official totals only.
  Player trading locks while his NBA team plays (`lockedTeams`: from tip-off per Sleeper's schedule, or 7 PM ET on a
  game day, until 6 AM ET next day; fails closed if the schedule can't be read). Trading is otherwise any time, daily.
  Charts (sparkline per row, full chart with 1W/1M/All + crosshair when a team is open): `priceHistory` = market
  closing prices, and before the market opened each night's fair value from `pf_snapshots` (full nights only). Weeks
  before the first saved night are rebuilt (`weeklyBackfill`) only if every team's weekly scores sum exactly to that
  night's official total; they don't for Trash Season 4, so its charts start at the first saved night (2026-11-14).
- Tests (`tests/*.test.ts`, Vitest, `npm test`): the math behind the numbers (official weekly scores, lineup and
  trade finder, team analyzer, Trapezoid, Dumpster Dive prompts, saved daily games). `npm run build` runs them first,
  so a failing test stops the Vercel deploy. Add a test with every math change or bug fix; pure functions only.
- Local testing: Postgres binaries in `/usr/lib/postgresql/16/bin`; run `DATABASE_URL=... NODE_USE_ENV_PROXY=1 next dev`.

## Workflow (memory, agents, hooks)
- Memory: read `docs/memory/status.md` at the start of a task instead of re-exploring; update it and
  `docs/memory/decisions.md` (dated, why + rejected options) when significant work ships. Public repo:
  never put secrets or personal data there.
- Agents (`.claude/agents/`): `mobile-qa` (Haiku) only after layout/visual changes, on the touched pages;
  `rules-reviewer` (Sonnet) only after significant changes. Never for trivial edits; no background agents.
- Hooks (`.claude/settings.json`): a guard blocks reading .env/key files and printing secret env vars;
  a Stop hook typechecks + lints changed TypeScript and blocks with the errors.
- Models: project default is Sonnet (`.claude/settings.json`); Haiku for simple delegated checks; switch to
  Opus with `/model` only for hard architecture or debugging. Claude Code's own connection only: no routing
  proxies, external providers, paid services or cloud memory (see decisions.md).

## Shipping
- The owner wants finished work live: after committing, always push it to `main` too (the site deploys from `main`). No need to ask first.

## Taste
- Premium pro-franchise feel for a joke league: arena banners, hardwood, evidence lockers. Never generic AI-template looks.
- Motion should feel smooth and intentional, never overdone. Respect `prefers-reduced-motion`.
- Must work well on mobile: check phone width, no horizontal scroll, touch-friendly.
- Use the `frontend-design`, `impeccable`, `emil-design-eng` and `gsap-animation` skills when designing or animating.

## Stack conventions
- GSAP: always import from `@/lib/gsap` (plugins ScrollTrigger + SplitText + useGSAP are registered there). Use `useGSAP` with `gsap.matchMedia()` for reduced-motion handling.
- Scrolling is native. Lenis was removed after profiling: together with `backdrop-blur` it caused most dropped frames. Don't add smooth-scroll libraries or scroll pinning/scroll-jacking.
- Text is never cut off: no `truncate` on names/labels (wrap with `break-words`, `flex-wrap` on flex rows); the only
  exception is the league name in the nav. Section-title masks (`.reveal-line-mask`) leave room for descenders.
- Performance: no `backdrop-blur` on content cards (only the fixed nav and mobile menu). Animate transform/opacity only. The hero trophy is a still render (`public/trophy.webp`), not live WebGL; keep heavy 3D off the critical path.
- Motion (Framer Motion): `import { motion } from "motion/react"` for hover, tap, enter/exit and in-view fades.
- 3D: the three.js / react-three-fiber stack was removed (it was the heaviest thing on the site). If 3D ever comes back, load it with `next/dynamic` + `ssr: false` and keep it off the critical path.
- Palette tokens in `globals.css`: `--bin` (dumpster green page), `--bin-2/3`, `--paper`, `--muted`, `--gold` (champions only), `--wood` (the court), `--ticket` (scandals only). Fonts: Big Shoulders (`font-display`), Archivo (`font-sans`).

## Design resources (use these for every UI change)
- **UI UX Pro Max** skill (`.claude/skills/ui-ux-pro-max`): run
  `python3 .claude/skills/ui-ux-pro-max/scripts/search.py "<query>" --domain <style|ux|gsap|typography|color>`
  for targeted guidance and the pre-delivery checklist. Its `--design-system` output is generic
  (it suggested red sports colors); keep this site's palette and only adopt results that fit the brief.
  Sister skills installed alongside: design, design-system, ui-styling, brand, banner-design, slides.
- **21st.dev**: research components at `https://21st.dev/s/<category>` (navbar, background, text, number...).
  Installing from 21st.dev needs an API key; most popular items originate from Magic UI / Aceternity /
  React Bits, so install those originals via the registries below. The 21st.dev Magic MCP was removed
  from `.mcp.json` (no API key, it failed every session); add it back only once `TWENTY_FIRST_API_KEY` is set.
- **SVGL** (real brand logos): `curl "https://api.svgl.app?search=<brand>"`, then download the `route` SVG.
  No Sleeper or NBA logos exist there; never fake brand marks.
- **Visual reference: frax.com** (inspiration only, never copy): cinematic full-bleed hero, rim-lit
  horizon glow, translucent glass layers, floating 3D objects, slim sticky dark nav.

## Component sources (shadcn MCP + registries in components.json)
- `npx shadcn@latest add @magicui/<name>` (Magic UI: animated text, shimmer buttons, marquees, particles)
- `npx shadcn@latest add @aceternity/<name>` (Aceternity: spotlight, 3D cards, background beams)
- `npx shadcn@latest add @react-bits/<Name>-TS-TW` (React Bits: cursor effects, backgrounds, text effects)
Restyle pulled components to the editorial palette; don't ship their default look.

## Video
The Remotion project lives next door in `../mdv-video` (separate repo, its own Remotion skills).
