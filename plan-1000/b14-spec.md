# ToolKaro Batch 14 — Finale spec (coordinator copy)

Target: 939 + 40 plan + 21 top-up = **exactly 1,000 tools, 18 categories**.
New category (coordinator adds to tools.json): slug `exam`, name "Exam & Career Prep",
icon 🎓, blurb "Board and entrance exam readiness, results analysis, aptitude
practice and the first steps into a career — planners and worksheets with
their working shown."

## Shared module conventions (copy js/tools-b13-money.js)

- IIFE, `"use strict"`, header comment naming the batch + differentiation notes.
- Helpers: round2, inr (₹ en-IN), makeLogic(main, extra) — logic is a callable
  with named helpers attached; num(v,label,min) validation that throws
  plain-language Errors; parseRows; tableHTML; statGrid; toCSV; csvButtons.
- `TK.register(id, renderFn, makeLogic(mainFn, { ...namedFns }))` — third arg
  is the pure logic the smoke tests call via `logicOf(id)`.
- Renders use TK.calcTool for field calculators and a rowsShell-style custom
  shell (classes prefixed `b14-`) for row/maker tools. Every render runs once
  on load with the pre-filled sample so the page shows a worked example.
- Deterministic only: seeded RNG (mulberry32) where randomness is needed;
  dates are always explicit inputs, never a hidden "today".
- No external assets, no absolute URLs, no "subway-gymers" string anywhere.
- Fragment JSON: list of {id, name, cat, desc, kw}. desc states what the tool
  does, its assumptions, and how it differs from its nearest existing neighbour.
- Tests: smoke-format blocks `{ const { logic, close } = await logicOf("id");
  ...check("b14 ...", cond, extra); close(); }` saved to the cluster's
  b14-tests-*.txt; the worker self-verifies the same assertions in node with a
  minimal TK stub before finishing.

## Cluster files

| Worker | Module | Fragment | Tests | Tools |
|---|---|---|---|---|
| exam | js/tools-b14-exam.js | frag-b14-exam.json | b14-tests-exam.txt | plan A ×10, cat exam |
| aptitude | js/tools-b14-aptitude.js | frag-b14-aptitude.json | b14-tests-aptitude.txt | plan B ×10, cat exam |
| fresher | js/tools-b14-fresher.js | frag-b14-fresher.json | b14-tests-fresher.txt | plan C ×10, cat exam |
| competitive | js/tools-b14-competitive.js | frag-b14-competitive.json | b14-tests-competitive.txt | plan D ×10, cat exam |
| indiamoney | js/tools-b14-indiamoney.js | frag-b14-indiamoney.json | b14-tests-indiamoney.txt | top-up ×7, cat utilities |
| home | js/tools-b14-home.js | frag-b14-home.json | b14-tests-home.txt | top-up ×6, cat utilities |
| careerplus | js/tools-b14-careerplus.js | frag-b14-careerplus.json | b14-tests-careerplus.txt | top-up ×8, career ×3 / study ×1 / utilities ×4 |

## Ids (verified collision-free against the 939)

A: marks-percentage-and-grade-calculator, cgpa-to-percentage-converter,
sgpa-calculator, target-marks-planner, exam-hall-time-planner,
answer-sheet-word-budget-maker, negative-marking-impact-calculator,
rank-predictor-worksheet, cut-off-comparison-worksheet,
result-analysis-sheet-maker.
B: percentage-aptitude-practice-maker, profit-and-loss-practice-maker,
time-and-work-practice-maker, time-speed-distance-practice-maker,
simple-compound-interest-practice-maker, number-series-practice-maker,
blood-relations-practice-maker, direction-sense-practice-maker,
coding-decoding-practice-maker, calendar-aptitude-practice-maker.
C: fresher-resume-structure-maker, internship-application-tracker,
skills-gap-worksheet, linkedin-headline-maker-fresher,
cover-email-for-internships-maker, interview-answer-timer,
group-discussion-points-organiser, aptitude-test-score-tracker,
offer-comparison-worksheet, first-salary-budget-planner.
D: upsc-study-hours-planner, ssc-banking-exam-marks-planner,
jee-neet-rank-goal-planner, gate-score-goal-worksheet,
cat-percentile-goal-planner, state-psc-exam-calendar-maker,
scholarship-exam-finder-worksheet, olympiad-practice-score-tracker,
defence-exam-eligibility-checker, teaching-exam-eligibility-checker.
E (utilities): hra-calculator, gratuity-calculator, epf-calculator,
nps-returns-calculator, ppf-calculator, ctc-to-inhand-salary-calculator,
electricity-bill-calculator.
F (utilities): concrete-calculator, tile-calculator, paint-calculator,
brick-calculator, carpet-area-calculator, water-tank-capacity-calculator.
G: resume-builder (career), cover-letter-maker (career),
work-experience-calculator (career), text-to-handwriting-maker (study),
pregnancy-due-date-calculator (utilities), ovulation-calculator (utilities),
pet-age-calculator (utilities), ring-size-converter (utilities).
