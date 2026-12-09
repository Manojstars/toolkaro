# Batch 13 — Food, health & fitness cluster: notes

Module: `js/tools-b13-food.js` · Fragment: `plan-1000/frag-b13-food.json` · Tests: `plan-1000/b13-tests-food.txt`
Category slug used in the fragment: **`food`** (new category "Food, health & fitness" — it does not exist in `tools.json` yet; the parent build must add the category entry with that slug, or rename the slug here to match).

## Built tools (8 of 8 planned — no overlaps blocked any build)

| # | id | name | What it does differently |
|---|----|------|--------------------------|
| 1 | `recipe-quantity-scaler` | Recipe Quantity Scaler | Multiplies every ingredient quantity by servings-wanted ÷ servings-in-recipe. Parses whole/decimal/fraction/mixed quantities and ranges (2-3); results written back as kitchen fractions (denominators 2, 3, 4, 6, 8) when within 0.01. No recipe tool existed before. |
| 2 | `calorie-needs-for-students-calculator` | Calorie Needs for Students Calculator | **Meal-budget splitter, NOT a BMR/TDEE calculator** (see overlap section). Takes a daily kcal target as an input and splits it across a student day by pattern: hostel 25/30/10/30/5, home 25/30/15/30, exam 20/25/20/25/10. Rounding difference is added to the largest meal so rows sum exactly to the target. |
| 3 | `water-intake-calculator` | Water Intake Calculator | Weight × ml-per-kg (user input, default 35) + exercise minutes ÷ 30 × ml-per-30-min (user input, default 350). Total rounded to nearest 10 ml; also shown in litres and in the user's glass size. No water-intake tool existed before. |
| 4 | `sleep-cycle-calculator` | Sleep Cycle Calculator | 90-minute cycles from an explicit time input only (wake mode counts back, bed mode counts forward), with a user fall-asleep allowance (default 15 min). Returns 3/4/5/6-cycle options with day offsets. No sleep tool existed before; no hidden "today" is used. |
| 5 | `step-distance-calculator` | Step Distance Calculator | Steps × stride → km/miles + walking time. Stride is typed directly or estimated as height × factor (default 0.415, user input). No step tool existed before. |
| 6 | `exam-week-meal-planner` | Exam Week Meal Planner | Deterministic rotation of built-in example meals over 1–14 days, each meal carrying a kcal budget from the daily target (25/30/10/30/5). CSV download. No meal planner existed before. |
| 7 | `caffeine-intake-tracker` | Caffeine Intake Tracker | Sums user-entered drinks (name, mg/serving, servings) against a user-set daily limit (default 400 mg). mg values are always user inputs; the UI sample lines are labelled typical values the user can edit. No caffeine tool existed before. |
| 8 | `study-break-stretch-timer` | Study Break Stretch Timer | Deterministic plan logic: rounds of study + break, break seconds split as evenly as possible across a fixed 6-stretch sequence (leftover seconds go to the first stretches). Live countdown UI walks the plan and is secondary to the plan logic. |

## Overlap check (catalogue inspected before building)

- **`calorie-calculator` (utilities)** — computes BMR/TDEE via Mifflin-St Jeor (`C.tdee` in `js/tools-batch2.js`) with activity factors 1.2–1.9 and lose/gain targets. This was the known major risk. The student tool was built **only** in the differentiated form the brief allowed: it never asks for weight/height/age/sex, never computes BMR or TDEE, and its UI and fragment description explicitly send the user to the Calorie Calculator for the target, then split that target across hostel mess meals + snacks with stated percentages. Recommendation: keep both; the cross-reference is written into both the tool note and the fragment `desc`.
- **`bmi-calculator` / `bmi-for-children-and-teens-calculator`** — body-mass index only; no functional overlap with any tool here.
- **`pomodoro-timer` (utilities)** — plain focus sprints with short/long breaks. The stretch timer's difference is the *content of the break*: a deterministic stretch sequence that exactly fills the break. Stated in its UI note and fragment desc. Recommendation: keep both.
- **`countdown-timer` / `stopwatch` (utilities)** — generic timers; the stretch timer is a structured study/break plan, not a generic countdown.
- **`running-pace-calculator` (utilities)** — pace from a timed run distance. The step calculator starts from a step count and stride; cross-referenced in its UI note.
- **`unit-converter` / `weight-converter` (utilities)** — generic unit conversion; neither scales ingredient lists, so the recipe scaler is not a duplicate.
- **No existing** recipe, water-intake, sleep, step-count, meal-planner, caffeine or stretch tool was found in `tools.json` or the JS modules.

Nothing was flagged as unbuildable; no planned tool was dropped.

## Hard-coded constants / formulas / assumptions (all stated in each tool's UI too)

| Tool | Constant / formula | Basis |
|------|--------------------|-------|
| Recipe scaler | factor = to ÷ from servings; fraction denominators {2,3,4,6,8}, tolerance 0.01 | Pure arithmetic; fraction set = common kitchen measures (judgement call). |
| Student budget | Pattern splits hostel 25/30/10/30/5, home 25/30/15/30, exam 20/25/20/25/10 (all sum to 100) | Planning defaults chosen for this tool — labelled as such in the UI, **not** a dietary guideline. Target range validated 800–6000 kcal. |
| Water | default 35 ml/kg (validated 10–60); default +350 ml per 30 min exercise; total rounded to nearest 10 ml; glass default 250 ml | 30–35 ml/kg/day is a commonly used planning rule; the UI states the range and that the factor is changeable. Not medical advice (stated). |
| Sleep | cycle = 90 min; fall-asleep default 15 min (validated 0–120); options shown for 3–6 cycles | ~90 min is the standard average sleep-cycle length used by sleep calculators; UI calls it a rough guide. |
| Steps | stride ≈ height × 0.415 (factor validated 0.2–0.6); miles = km × 0.621371; default speed 5 km/h | 0.415 is a widely used stride-estimate factor; labelled an estimate, overridable by a measured stride. 0.621371 is the exact km→mile factor. |
| Meal planner | split 25/30/10/30/5; template lists (5 breakfasts, 5 lunches, 5 dinners, 4 snacks), dinner offset by one day so lunch/dinner never repeat the same index | Templates are original example meals written for this tool, explicitly labelled "swap with your real mess menu". Rotation offsets are a judgement call for variety. |
| Caffeine | default limit 400 mg (user-changeable); UI sample typical values: filter coffee 95, instant coffee 62, black tea 47, cola 34, energy drink 80 mg | 400 mg/day is the commonly cited reference for healthy adults (e.g. FDA/EFSA public guidance); UI states brands vary, values are editable, and lower limits apply in pregnancy etc. The logic itself contains **no** mg values — all come from user input. |
| Stretch timer | 6 named stretches (neck rolls, shoulder shrugs, chest opener, seated spinal twist, wrist/finger, standing hip-flexor); split = floor division, remainder seconds to earliest stretches | Stretch list is original and generic; split rule is deterministic arithmetic. Study 5–180 min, break 1–30 min, rounds 1–12 are validation bounds (judgement call). |

Every health tool carries a "general information, not medical advice" line in its UI note where a health figure is involved (water, sleep, caffeine, meal planner, student budget).

## Judgement calls

1. **Category slug `food`** — the "Food, health & fitness" category is not in `tools.json` yet, so the fragment assumes slug `food`. If the parent batch plan picks a different slug, only the fragment's `cat` fields change.
2. **Student calorie tool built, not flagged** — the differentiation is real in the logic (pattern-based meal split of an externally supplied target; no anthropometric inputs at all), so it was built rather than flagged against `calorie-calculator`.
3. **Recipe ranges** — "2-3 cloves" scales both ends instead of being passed through or mis-parsed; unicode fractions (½) and volume-unit conversion (cups↔grams) are intentionally out of scope and noted as a limitation by omission in the tool note (seasoning warning included instead).
4. **Meal-planner dinner offset (+1)** — dinners rotate one step ahead of lunches so a day never pairs the same template index twice; deterministic and covered by tests.
5. **Stretch timer UI** — Start/Pause/Reset countdown is implemented minimally over the plan; the plan logic (`stretchPlan`, `stretchSplit`) is the tested surface, per the brief.
6. **Utilities preferred** — all 8 are pure client-side utilities in the established `TK.register` pattern; no alternative tool types were needed, so no substitution justification applies.

## Verification

- `node --check js/tools-b13-food.js` — pass.
- Standalone logic harness (stub `TK`, all 8 logics, 30 spot checks incl. every hand-computed value used in the tests) — **all pass**.
- The full tests file was executed against the real module with a smoke-style runner (`logicOf`/`check` shim): **66 assertions, 66 passed, 0 failed**. The tests were *not* inserted into `tests/smoke.mjs` (per brief).
- Fragment JSON validated with a JSON parser: 8 entries, ids match the registered tool ids exactly.
- Shared files (`tools.json`, `build.mjs`, `tests/smoke.mjs`, `README.md`, `PROGRESS.md`) were not edited.

**Assertion count: 66** (recipe 11, student budget 8, water 7, sleep 8, steps 8, meal planner 7, caffeine 9, stretch 8).

## Files created

- `js/tools-b13-food.js`
- `plan-1000/frag-b13-food.json`
- `plan-1000/b13-tests-food.txt`
- `plan-1000/b13-notes-food.md`
