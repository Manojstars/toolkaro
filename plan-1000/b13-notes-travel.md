# Batch 13 — Travel & daily life cluster: notes

## Built (10/10 planned tools, all category `utilities`)

All ten were built and registered in `js/tools-b13-travel.js`, with catalogue
entries in `plan-1000/frag-b13-travel.json` and smoke-style assertions in
`plan-1000/b13-tests-travel.txt`. Category is `utilities` for all: every tool
is a general-public daily-life calculator/planner, none is study-, business-
or data-specific enough to justify another category (the two exam/semester
tools are about travel timing and break dates, not study content).

| # | id | What it does differently |
|---|----|--------------------------|
| 1 | bus-pass-cost-calculator | Pass price vs pay-per-ride total, saving, cost/trip, break-even trips. No existing bus/pass tool in the catalogue. |
| 2 | fuel-cost-trip-splitter | **Allocates** a trip cost by km each passenger travelled × optional share weight (+ toll/parking). See overlap note below. |
| 3 | distance-fare-estimator | Fare from distance using **only user-entered rates** (base, per-km, minimum, waiting, toll). No invented fares. |
| 4 | travel-time-planner | Distance + realistic average speed + stops + buffer → arrival time and latest departure for a deadline. |
| 5 | packing-checklist-maker | Concrete tick-box sheet with quantities from printed rules (days, laundry, cold/rain, formal events, swimming). |
| 6 | weather-clothing-guide-maker | Clothing bands from **user-entered** temperature/condition/wind and printed thresholds. No live weather, no location claims. |
| 7 | laundry-schedule-planner | Dated wash plan: loads spread over wash days from an explicit start date + interval, machine capacity in items/load. |
| 8 | room-rent-split-calculator | Rent+utilities by room weight × days stayed; deposit by room weight alone. See overlap note below. |
| 9 | semester-break-countdown-maker | Break plan from three explicit dates: days to break, break length, halfway date, return date. See overlap note below. |
| 10 | exam-centre-route-time-planner | Backwards timeline from exam time: reporting gap + per-segment minutes + buffer → exact leave-home time and step-by-step clock times. |

## Overlap checks (inspected before building)

- **fuel-cost-calculator** (existing, `js/tools-batch2.js`): computes only
  litres and total trip cost from distance/mileage/price; logic is `null`.
  The splitter is differentiated exactly as required: its headline job is
  allocating a cost between passengers by distance travelled per person,
  with optional unequal weights; a `tripFuelCost` helper (distance ÷ mileage
  × price) is included only so users can derive a total to split.
  Recommendation: keep both; cross-link in descriptions (done in the
  fragment and on the tool page).
- **split-bill-calculator** (existing): splits one bill + tip **equally**
  among N people. Room Rent Split is differentiated: rent + deposit +
  utilities together, room/occupancy weights, and days-stayed (mid-month
  move-in) — none of which the generic splitter can express.
  Recommendation: keep both.
- **countdown-timer** (existing): a live ticking timer. Semester Break
  Countdown Maker is a static date-difference/academic-break planner from
  three explicit input dates; nothing ticks and no date is read
  automatically.
- **exam-countdown-calculator** (existing, `js/tools-b6-study.js`): days to
  an exam plus study days excluding a weekly rest day, and it seeds itself
  from a hidden "today". The semester tool instead measures a **break**
  (its length and halfway point) between semester-end and reopening, from
  explicit dates only. Recommendation: keep both; they answer different
  questions.
- **timezone-converter / world-clock / date-difference / duration-calculator
  / working-days-calculator**: none plans journey timing, route segments or
  a break, so Travel Time Planner, Exam Centre Route Time Planner and
  Semester Break Countdown do not duplicate them.
- **packing-slip-generator** (business): a shipping document for orders —
  unrelated to a personal travel packing checklist. No conflict.
- No existing bus-pass, distance-fare, laundry-schedule, weather-clothing or
  room-rent tool exists in `tools.json` (899 entries checked).

**Flagged overlaps: none required skipping a planned tool.** All ten were
genuinely differentiated as specified, so all ten were built.

## Hard-coded assumptions vs user inputs

User inputs (nothing invented):
- All fares/rates in Distance Fare Estimator: base fare, per-km rate,
  minimum fare, waiting minutes and per-minute waiting rate, toll — all
  typed by the user; the page tells them to copy rates from their operator.
- Fuel prices/mileage only enter via the user's own total (or the helper
  formula with their numbers). Bus pass price and single fare are user
  inputs. Rent, deposit, utilities are user inputs.
- Weather: temperature, condition and wind are user-entered; the tool
  fetches nothing.

Hard-coded rules (all printed on the tool pages, so they are transparent):
- Weather bands: ≥35 Very hot, 30–34 Hot, 20–29 Mild, 10–19 Cool,
  0–9 Cold, <0 Freezing; rain adds rain jacket/umbrella/waterproof
  footwear; snow adds waterproof boots; wind ≥15 adds a light wind layer,
  ≥30 a windcheater; ≥30 °C adds sunscreen + water bottle.
- Packing quantities: tops = days (cap 4 with laundry), bottoms =
  ceil(tops/2), underwear = days+1 (cap 5 with laundry), socks = bottoms,
  sleepwear = 1 (≤3 days) else 2, extras qty 1 each.
- Money splitting: shares rounded to paise (round2); the residual goes to
  the largest share so shares always sum exactly to the total.
- Deposit split ignores days stayed (documented: deposit is returned in
  the same weight proportion); monthly rent+utilities use weight × days.
- Defaults are realistic Indian examples (e.g. pass ₹1,200 vs ₹25 fare;
  rent ₹18,000 + ₹3,000 utilities, deposit ₹60,000) and are starting
  values only, not claimed market rates.

## Date/time handling

- Every date tool takes explicit date inputs only. Semester Break's
  "current date" is a user-filled date field (default 2026-12-01 as an
  example), never `new Date()`/today. Laundry dates derive solely from the
  entered start date + interval. Dates are parsed as UTC to avoid
  timezone drift.
- Times are 24-hour "HH:MM"; overnight arrivals/departures report a day
  offset in logic (`arrivalDayOffset`, `leaveDayOffset`).

## Judgement calls

- Fuel Splitter UI takes the trip cost as a number (with the
  distance÷mileage×price formula shown as a note) rather than embedding a
  second fuel-cost calculator — keeps the tool's job purely allocation.
- Travel Time Planner's arrival answer does **not** spend the buffer
  (buffer is spare); the latest-departure answer does count it.
- Exam Route's planned arrival = leave time + segment minutes, so the
  buffer shows up as arriving that many minutes before the reporting
  deadline.
- Packing/laundry/exam-route UIs use textarea line formats
  (`Name, km, weight` etc.) with strict per-line validation naming the
  offending person/segment, following the Batch 12 tables pattern.

## Verification

- `node --check js/tools-b13-travel.js` — passed.
- Standalone harness (stubbed `TK`/`window`, no DOM): loaded the module,
  confirmed all 10 ids registered, then executed every assertion block
  from `b13-tests-travel.txt` through the same `logicOf`/`check`/`close`
  interface the smoke suite uses.
- **Assertion count: 66 `check(...)` blocks, 66 passed, 0 failed.**
  Coverage: every built tool, with hand-computed exact cases plus
  validation-error cases. One harness run initially failed 5 exam-route
  checks because the *test expectations* were mis-added by hand
  (09:30 − 30 − 40 − 10 = 08:10, not 07:50); the expectations were
  corrected and independently re-verified — the implementation was right.
- Fragment JSON validated with a JSON parser: 10 entries, ids match the
  registered ids exactly.
- Shared files were not edited: `tools.json`, `build.mjs`,
  `tests/smoke.mjs`, `README.md`, `PROGRESS.md` untouched. The test blocks
  are delivered as a text file for the parent to merge into `smoke.mjs`.

## Unbuildable items

None. No live data, external service or invented rate was needed for any
of the ten tools.
