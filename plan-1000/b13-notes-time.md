# Batch 13 — Time, dates & everyday conversions: notes (cluster: time)

Module: `js/tools-b13-time.js` · Fragment: `plan-1000/frag-b13-time.json` · Tests: `plan-1000/b13-tests-time.txt`
No shared files were edited (tools.json, build.mjs, tests/smoke.mjs, README.md, PROGRESS.md untouched).

## Built tools (12 of 12 planned — none flagged as duplicates, none unbuildable)

All in category `utilities` (the catalogue's "Utilities & Calculators" bucket is where
age-calculator, date-difference, week-number-calculator, timezone-converter, dice-roller and
random-picker already live, so this whole cluster belongs beside them; no other category fit
better — the two typing tools could arguably sit in `study`, but they are everyday speed
checks rather than study material, and keeping the cluster in one category keeps the
fragment consistent).

| id | What it does |
|---|---|
| semester-week-finder | Teaching week + day from a semester start date, skipping break days before the target date; reports "on a break" inside a break |
| exam-age-eligibility-checker | Age on a user-entered cutoff date vs user-entered min/max age rules → Eligible / Not eligible + margin in days |
| days-until-birthday-calculator | Days from an explicit as-of date to the next birthday, with date, weekday and turning age |
| time-zone-meeting-planner | Meeting set in participant 1's zone → local start/end table for all participants, each scored Good/Okay/Hard + overall score |
| shoe-size-converter | US / UK / EU / foot-length-cm conversion, men + women charts |
| clothing-size-converter | Letter / EU / US / UK / chest-or-bust-cm conversion for tops, men + women charts |
| paper-size-guide-finder | Paper lookup by name (A0–A8, B4–B6, Letter, Legal, Tabloid) or by mm dimensions (exact or flagged nearest) |
| typing-speed-tester | Net + gross WPM, accuracy and errors from target text, typed text and elapsed seconds |
| words-per-minute-reading-and-typing | Combined assessor: timed reading passage (WPM + pace label) AND typing test (net WPM + accuracy) + simple average |
| countdown-poster-data-maker | Poster-ready lines (days to go / since, weeks+days, calendar months+days, hours) from two explicit dates, copyable text block |
| random-team-maker | Seeded, skill-balanced teams via snake draft; seed only breaks equal-skill ties |
| dice-and-coin-fairness-tester | Chi-square goodness-of-fit on recorded counts (coin df 1, die df 5) with 5% critical values and a plain verdict |

Every tool: formula/working and assumptions stated in its on-page note, a realistic
prefilled example that renders a result immediately, and clear validation errors that
name the offending field/value. All date logic runs from explicit input dates only —
no tool reads the system date — so every result is deterministic.

## Overlap checks (inspected in tools.json + implementation files before building)

- **age-calculator** (js/tools-calc.js) — only reports an age. The eligibility checker is
  differentiated exactly as required: age ON a user-entered cutoff date compared against
  user-entered min/max rules, returning eligible/not plus days-to/days-over margins. BUILT.
- **week-number-calculator** — ISO week of the year. Semester Week Finder anchors to a
  semester start date and subtracts break days; a date inside a break has no teaching
  week. Different function. BUILT.
- **timezone-converter** — one-to-one zone conversion. The Meeting Planner takes 2+
  participants, builds a full local-time table from an explicit date/time in the first
  participant's zone, and scores friendliness per person. Different function. BUILT.
- **word-counter / reading-time / reading-time-estimator** — counts or estimates from
  text, no timed performance. **reading-speed-tester** (js/tools-b6-reading.js) times
  reading only. The combined Words Per Minute tool is differentiated (separate reading
  timing + typing scoring in one report), BUT honest flag: its typing half reuses the
  same scoring as the new Typing Speed Tester in this same cluster — the two new tools
  overlap each other on typing scoring by design of the plan (one is the standalone
  tester, the other the combined assessor). Recommendation: keep both; the fragment
  descriptions cross-reference all three tools so users land on the right one.
- **Typing tools search** — no English typing-speed tester existed; only
  hindi-typing-practice-sheet (a practice sheet, no scoring). BUILT without overlap.
- **dice-roller, dice-probability-calculator, coin-toss-probability-calculator** — roll
  dice / give theoretical chances. The Fairness Tester runs chi-square goodness-of-fit
  on entered counts of actual rolls with stated critical values. Genuinely different. BUILT.
- **random-picker, random-sample-picker, class-debate-teams-maker** — pure chance picks,
  seeded sampling, and For/Against debate roles respectively. Random Team Maker is
  differentiated: skill inputs + snake draft balancing + seeded tie-breaking. BUILT.
- **Paper-size search** — no paper-size guide existed in Design/Image (nearest neighbours:
  dpi-print-size, which converts pixels+DPI to a print size, and pdf-page-size-orientation,
  which reads sizes inside a PDF file; the fragment description names the difference). BUILT.
- **countdown-timer / exam-countdown-calculator** — a live ticking timer and a
  study-specific days-left calculator. The Poster Data Maker produces static poster
  text/numbers for any event from two explicit dates. Different function. BUILT.
- **date-difference** — raw days/weeks between two dates. Days Until Birthday adds
  next-birthday rollover, turning age and weekday. Different function. BUILT.

No planned tool was skipped: nothing in the cluster turned out to be the same function
as an existing tool once the required differentiators above were implemented.

## Hard-coded tables / constants and their basis (everything else is a user input)

- **Shoe charts** (in code as SHOE_MEN / SHOE_WOMEN): the standard published
  US/UK/EU/foot-length-cm chart in common use by major footwear brands.
  Men US 6–13 (UK 5.5–12.5, EU 38.5–47.5, 23.7–29.5 cm); Women US 5–11 (UK 3–9,
  EU 35.5–43, 22.0–26.9 cm). Foot-length input picks the first row whose chart cm is
  at least the entered length (the usual fit rule). Brands vary by a few mm — the UI
  says the result is the size to try first.
- **Clothing charts** (CLOTH_MEN / CLOTH_WOMEN): standard published letter-size chart.
  Men XS–XXL = EU 44–54, chest 86–117 cm in the bands shown in code; Women XS–XXL =
  US 0-2…20-22, UK 4-6…24-26, EU 32–52 (chart steps 32/36/40/44/48/52; in-between EU
  values map to the nearest row by gap midpoint), bust 78–122 cm. **Brand-variable
  guidance only** — stated in the UI, the fragment description and here.
- **Paper sizes**: ISO 216 A series (A0 841×1189 … A8 52×74 mm) and B4–B6, plus
  Letter 216×279, Legal 216×356, Tabloid 279×432 mm. Ratio = long ÷ short (≈1.414 for
  the A series).
- **Chi-square critical values at 5% significance**: df 1 = 3.841, df 5 = 11.070 —
  from the standard chi-square distribution table (the values tabulated in standard
  statistics references for the 0.05 level). Only df 1 and df 5 are needed because the
  tool accepts exactly a coin (2 counts) or a die (6 counts).
- **Meeting friendliness bands** (judgement call, stated in the UI): Good = local start
  09:00–18:00 (100 pts), Okay = 07:00–09:00 or 18:00–22:00 (60 pts), Hard = otherwise
  (20 pts); overall = mean of participant points.
- **Typing convention**: 1 word = 5 characters (the standard typing-test convention);
  accuracy is position-by-position, stated in the UI including its early-slip effect.
- **Reading pace labels**: <150 steady, 150–250 typical, 250–400 fast, >400 skimming —
  the same bands the existing reading-speed-tester uses, for consistency.

## Judgement calls

- **Exam max-age rule**: maxAge is treated as a hard cap on exact age (candidate must
  not have passed the maxAge-th birthday by the cutoff). Real exam notices phrase age
  limits several ways; the assumption is stated in the UI with "the official notice is
  the final word". marginDays for an eligible candidate = days to the nearest limit.
- **Leap-day birthdays** are observed on 28 February in non-leap years (stated in UI);
  the same clamp is used in addYears for eligibility thresholds.
- **Semester breaks** are whole inclusive date ranges; overlapping breaks are an error
  (merge them), and break days are counted only strictly before the target date.
- **Time-zone conversion** uses the browser's Intl/IANA data for the exact meeting
  date entered (so the January vs July test cases differ by DST correctly); no zone
  offsets are hard-coded.
- **Countdown poster months** are calendar months+days (same YMD arithmetic as the age
  tools), not days÷30.
- **Team maker**: with distinct skills the seed has no effect (snake draft of the
  skill-sorted list); the seeded mulberry32 shuffle runs first and only reorders
  equal-skill members. Deterministic either way.

## Verification

- `node --check js/tools-b13-time.js` — passes.
- Standalone logic harness (stub TK registry, no DOM): **51/51 assertions passed**,
  covering every hand-computed case in the test file (fixed dates, size conversions,
  chi-square statistics 0 / 12 / 4 / 0.16, seeded team output, DST pair) plus validation
  errors. Four initial harness mismatches were expectation errors in the harness itself
  (verified against the code by hand); one real bug found and fixed: the paper ratio
  was double-rounded (now a true 3-decimal round, A4 = 1.414).
- Render harness (jsdom, stub TK shell): all 12 render functions mount and show a
  non-error result from their prefilled examples — 0 failures.
- Fragment JSON validated with a JSON parser: 12 entries, ids match the registered ids.
- **Test file assertion count: 56 `check(...)` calls** in plan-1000/b13-tests-time.txt
  (12 blocks, one per tool, in tests/smoke.mjs style using logicOf / check / close).
  The test blocks were NOT inserted into tests/smoke.mjs, per instructions.

## Files created

- js/tools-b13-time.js
- plan-1000/frag-b13-time.json
- plan-1000/b13-tests-time.txt
- plan-1000/b13-notes-time.md (this file)
