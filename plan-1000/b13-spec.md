# Batch 13 — Everyday Utilities & Money: build spec & integration record

Plan source: `plan_data.py` BATCHES[7] — 40 tools, 4 clusters, NO new category.
All 40 tools were assigned to the existing **Utilities & Calculators** category
(`utilities`, 77 → 117). One cluster worker initially filed its 8 food/health
tools under a proposed new `food` slug; the coordinator corrected the fragment
to `utilities` before merging, per the batch instruction (no new category).

## Modules

- `js/tools-b13-money.js` — Money & budgeting for students (10)
- `js/tools-b13-travel.js` — Travel & daily life (10)
- `js/tools-b13-food.js` — Food, health & fitness (8)
- `js/tools-b13-time.js` — Time, dates & everyday conversions (12)

Catalogue fragments: `plan-1000/frag-b13-{money,travel,food,time}.json`.
Per-cluster test blocks: `plan-1000/b13-tests-{money,travel,food,time}.txt`
(merged into `tests/smoke.mjs`). Per-cluster audit notes:
`plan-1000/b13-notes-{money,travel,food,time}.md`.
Service-worker cache bumped `toolkaro-v11` → `toolkaro-v12` in `build.mjs`.

## Overlap policy applied

Every plan tool was checked against the existing implementation (code, not
names) before building. All 40 survived as materially different functions;
**zero tools were flagged/skipped this batch** — a first for Batches 9–13.
Closest calls, and the differentiator that justified building:

- Education Loan EMI Planner vs `emi-calculator`: course + extra moratorium,
  interest paid monthly or capitalised, EMI on the grown balance.
- Monthly/Hostel/Mess/Book splitters vs `split-bill-calculator` (equal split):
  weights + who-paid settlement; days stayed; meals eaten; days kept + resale.
- Savings Goal Calculator (Student) vs `savings-goal-calculator`: inverse
  problem (goal + deadline → required monthly saving). Least-differentiated
  tool in the batch; flagged in the money notes as droppable with least loss
  if a stricter line is ever wanted — but not a functional duplicate.
- Calorie Needs for Students vs `calorie-calculator`: takes a kcal target as
  an input and splits it across a student day; no BMR/TDEE computation.
- Fuel Cost Trip Splitter vs `fuel-cost-calculator`: allocation by km ×
  weight; the total-cost formula is only a helper.
- Exam Age Eligibility vs `age-calculator`; Semester Week vs
  `week-number-calculator` (ISO); Meeting Planner vs `timezone-converter`
  (1-to-1); Fairness Tester vs `dice-roller` (chi-square on recorded counts);
  Semester Break Countdown vs `countdown-timer`/`exam-countdown-calculator`
  (explicit dates only, no hidden "today").
- Within-batch: Typing Speed Tester vs the typing half of Words Per Minute
  Reading and Typing share scoring by plan design; descriptions cross-refer.

## Rates, slabs and constants policy

- **No tax law hard-coded.** The Part-Time Income Tax Estimator takes a fully
  user-editable slab table + user-entered cess %; its defaults are labelled
  "EXAMPLE ONLY — not a claim about current law" in the UI.
- **No fares hard-coded.** Distance Fare Estimator rates are all user inputs.
- Hard-coded planning defaults (all changeable inputs or stated on-page):
  pocket-money 50/30/20 starter split; water 35 ml/kg (validated 10–60) +
  350 ml per 30 min exercise; sleep cycle 90 min + 15 min fall-asleep
  allowance; stride ≈ height × 0.415; meal-pattern splits (hostel
  25/30/10/30/5 etc., labelled planning defaults, not dietary guidelines);
  caffeine default limit 400 mg (user-changeable; sample drink mg values are
  editable examples only — the logic holds no mg values); weather clothing
  bands and packing quantity rules (printed on the pages); meeting
  friendliness bands; typing 1 word = 5 characters.
- Hard-coded reference tables (standard published data): shoe size charts
  (men US 6–13, women US 5–11, with UK/EU/cm), clothing letter charts
  (marked brand-variable guidance in UI, fragment and notes), ISO 216 A/B
  paper sizes + Letter/Legal/Tabloid, chi-square 5% critical values
  (df 1 = 3.841, df 5 = 11.070, standard table). Time-zone offsets are never
  hard-coded — the browser's Intl/IANA data is used for the entered date.

## Dates

All date tools compute from explicit input dates only; nothing reads the
system date, so every result is deterministic and testable.

## Tests

245 new known-answer assertions (money 57, travel 66, food 66, time 56)
covering all 40 tools, incl. capitalised moratorium balance ₹1,02,010 on
₹1,00,000 @ 12% over 2 months; example-slab tax ₹22,500 + ₹900 cess; seeded
sample/team outputs; chi-square statistics 0 / 12 / 4 / 0.16; DST-sensitive
meeting times (January vs July); shoe US 9 → UK 8.5 / EU 42.5 / 26 cm.
Full suite: **3438 passed, 0 failed** (963 HTTP + 939 render + 1536 logic).
Note: in this environment the suite needs `NODE_OPTIONS=--max-old-space-size=5120`
to finish — at Node's default ~2 GB heap it runs out of memory part-way
through the 939 jsdom page loads (the suite has simply outgrown the default
heap; no test failed).
