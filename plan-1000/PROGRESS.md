# Road to 1,000 — Progress

Plan source: `plan_data.py` in this folder (Batches 6–14, 451 tools, on top of the 549 live tools).

## Batch 6 — Student Essentials: BUILT (2026-12-08)

- **+60 tools → grand total 609**, in the NEW category **Study & Learning** (`study`, 📚) — wired through the generated homepage grid, category hub, A–Z directory and sitemap; service-worker cache bumped to `toolkaro-v5`.
- Built by cluster: Study planning & time 8 · Flashcards & memory 8 · Notes & revision material 10 · Citations & referencing 10 · Reading & comprehension 8 · Assignment & presentation help 8 · Group study & classroom 8.
- New modules: `js/tools-b6-study.js`, `js/tools-b6-flashcards.js`, `js/tools-b6-notes.js`, `js/tools-b6-citations.js`, `js/tools-b6-reading.js`, `js/tools-b6-classroom.js` (all registered in `build.mjs` SCRIPTS).
- **Tests: 1697 passed, 0 failed** (`tests/smoke.mjs`: 630 HTTP checks + 609 render checks + 458 logic assertions, incl. ~64 new Batch 6 assertions — citation formatters asserted byte-for-byte for the shared worked example in all six styles + BibTeX, SM-2-lite spaced-repetition dates, countdown/syllabus/slide/speech maths, Flesch values for a fixed sentence, quiz answer-key separation, Anki TSV bytes, deterministic debate-team dealing).
- Quality Charter applied: pre-filled realistic examples in every tool, plain-language copy, forgiving inline errors, quiz makers emit a clearly separated answer key, flashcard exports are real downloadable files (CSV / Anki TSV / print sheets).
- Status: built and verified locally; **not pushed** (parent agent pushes and verifies live).

## Batch 7 — Maths Lab: BUILT (2026-12-08)

- **+70 tools → grand total 679**, in the NEW category **Maths Lab** (`maths`, ➗) — wired exactly like `study` (generated homepage grid, category hub, A–Z directory, sitemap); service-worker cache bumped to `toolkaro-v6`.
- Built by cluster: Algebra solvers 12 · Geometry — area, perimeter, volume 14 · Trigonometry & triangles 8 · Number theory & arithmetic 12 · Fractions, ratios & percentages 8 · Statistics & probability 8 · Matrices, vectors & graphs 8.
- New modules: `js/tools-b7-algebra.js`, `js/tools-b7-geometry.js`, `js/tools-b7-trig.js`, `js/tools-b7-number.js`, `js/tools-b7-fractions.js`, `js/tools-b7-stats.js`, `js/tools-b7-matrices.js` (all registered in `build.mjs` SCRIPTS); build spec kept at `plan-1000/b7-spec.md`, catalogue fragments at `plan-1000/frag-maths-*.json`.
- **Tests: 1963 passed, 0 failed** (`tests/smoke.mjs`: 701 HTTP checks + 679 render checks + 583 logic assertions, incl. ~125 new Batch 7 known-answer assertions covering all 70 tools — quadratic roots 3 & 2, Pythagoras 3-4-5, HCF/LCM 6/36, matrix products and inverse worked by hand, mean/median/mode of a fixed set, Φ(1.5) = 0.933193, recurring decimal 5/6 = 0.8(3), BigInt factorial(20) exact).
- Quality Charter applied: every solver shows its working (formula → substitution → steps → answer) with a pre-filled worked example; scope limits stated on-page (linear-only inequalities, regular-polygon angles, 2×2/3×3 determinant & inverse, sine-rule ambiguous case, exclusive quartile method); forgiving plain-language errors for division by zero, negative roots, out-of-domain inputs.
- Corrections/judgement calls recorded: the build spec's Heron example semiperimeter was an arithmetic slip — s(3,4,5) = 6 (area 6 is only consistent with s = 6), implemented and tested as 6. Cubic with three real roots returns them largest-first (trigonometric method order). Display names drop the plan's "(Maths)"/"(Maths Lab)" suffixes; the IDs keep the distinct suffixes (`radian-degree-converter-maths`, `fraction-to-decimal-converter-maths`, `percentage-change-maths-lab`, `number-to-roman-maths-lab`).
- Status: built and verified locally; **not pushed** (parent agent pushes and verifies live).
