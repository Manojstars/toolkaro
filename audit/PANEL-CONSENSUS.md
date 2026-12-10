# ToolKaro Full Quality Audit — PANEL CONSENSUS

**Panel:** 8 independent judges (A–H), each blind to the others, every one of the 1,035 tools scored hands-on (logic exercised in jsdom harnesses, outputs checked against ground truth). Judge files: `judge-a-pdf-file.md`, `judge-b-image.md`, `judge-c-design-media.md`, `judge-d-developer.md`, `judge-e-utilities-business.md`, `judge-f-maths-science.md`, `judge-g-text-data-security.md`, `judge-h-study-exam-language.md`.

**Coordinator verification:** the headline defects below were re-verified independently by the coordinator before acceptance — function-graph-plotter logic throws "Maximum call stack size exceeded" on `1+2+3`; world-clock render throws "Cannot set properties of null"; password-strength rates `aaaaaaaaaaaa` as "Fair · 83 days"; age-calculator returns −1 days for 2000-01-31 → 2000-03-01; pdf-to-word calls `makeDocx(pages, "")` so no heading style is ever emitted. All confirmed real.

## Scores

| Slice | Judge | Tools | Avg /10 |
|---|---|---|---|
| PDF | A | 62 | 5.9 |
| File | A | 34 | 6.0 |
| Image | B | 96 | 5.47 |
| Design | C | 47 | 5.81 |
| Media | C | 51 | 6.27 |
| Developer | D | 157 | 6.06 |
| Utilities | E | 134 | 6.56 |
| Business | E | 25 | 6.12 |
| Maths | F | 71 | 8.31 |
| Science | F | 55 | 8.18 |
| Text | G | 59 | 5.10 |
| Data | G | 44 | 5.66 |
| Security | G | 17 | 6.06 |
| Social | G | 27 | 5.26 |
| Career | G | 6 | 5.50 |
| Study | H | 61 | 6.28 |
| Exam | H | 40 | 7.05 |
| Language | H | 49 | 6.39 |
| **Overall** | | **1,035** | **≈ 6.3** |

## Verdict counts (panel-agreed)

| Verdict | Count |
|---|---|
| keep | 578 |
| fix | 405 |
| rebuild | 35 |
| remove | 17 |
| **Total** | **1,035** |

## Removals (17) — duplicates/fakes, removed from the catalogue

pdf-version-checker, pdf-color-space-inspector, pdf-presentation-mode, zip-extractor, viva-file-contents-maker (A) · pixelate-image, image-flipper (B) · responsive-font-calculator (C) · base64-encoder, base64-decoder, url-encoder-tool, url-decoder-tool, html-encoder-tool, html-decoder-tool, markdown-preview-tool (D) · uppercase-converter, lowercase-converter (G).

## Rebuilds (35)

pdf-to-word, pdf-to-excel (A) · blur-image, rounded-corners-image, gif-maker, blur-redact-image, color-extractor + 3 more per Judge B (B) · noise-generator, remove-silence, flowchart-image-maker (C) · sql-formatter, css-minifier-formatter, html-minifier, base-converter, cron-explainer + 3 more per Judge D (D) · world-clock, receipt-generator, quote-generator (E) · function-graph-plotter (F) · 6 per Judge G incl. password-strength, passphrase-generator, csv-delimiter-converter (G) · blood-relations-practice-maker, verb-conjugation-table-maker, roman-hindi-converter, english-to-hindi-transliteration-tool (H).

## Cross-judge agreed themes (flagged independently by 2+ judges)

1. **Preset-clone count inflation** (B, C, D, E, G): one engine wearing many URLs — 10 factory image converters, 4 rotate/flip tools, encoder triplication in Developer, one-division ad metrics, case-converter splits. The 17 removals are the agreed duplicates; surviving cluster members get differentiated or consolidated UX per judge notes.
2. **Shared-helper bugs propagate**: the `seen = {}` prototype bug silently corrupts 5 text/data tools (G); the broken silence-range helper poisons both remove-silence and audio-inspector (C); the whole PDF→X family inherits one weak paragraph reconstruction (A); duplicated private range parsers disagree (A, E).
3. **Validation vacuum in the oldest layer** (Batch 2 / tools-calc): Infinity%, NaN, 1/0 accepted, negative days of age (E) — the same root cause as the regex formatters corrupting string literals (D) and unicode-unsafe text tools (G): inputs are trusted, outputs never checked.
4. **Honesty is mostly good — with dangerous exceptions**: pdf-editor's "redact" is a visual cover that leaves text extractable (A); text-redactor does not redact PAN at all (G); password tools give false reassurance (G); CTC calculator's slab caption mislabels old-regime slabs as new-regime (E). These are safety fixes, not polish.
5. **Platform tax**: every page loads every tool's JS (~90 files) (E). Agreed as the single biggest UX tax; a build-level change (per-page script loading) — attempted only after per-tool fixes are green, as a separate verified step.

## Priority order for implementation

- **P0 — broken / wrong / dangerous:** world-clock, function-graph-plotter, pdf-editor redact label, text-redactor PAN, password-strength, passphrase-generator, Judge D's 15 wrong-output tools, Judge E's wrong-maths list (age, fraction, percentage, CAGR, ratio, pace, tax estimator, CTC), Judge H's wrong-content list (blood-relations keys, verb conjugation, transliteration ×2, singular-plural, articles, syllable splitter, rhyme checker, text-difficulty), child-BMI LMS data + mirror-equation text (F), the `seen{}` prototype bug + CSV corruption (G), file-type-detector false alarms + text-to-pdf non-ASCII (A).
- **P1 — the 35 rebuilds** (panel spec in each judge file; for pdf-to-word the minimum viable rebuild is Judge A §4 items 1–5: column segmentation, font-size heading detection, real `<w:tbl>` tables, list styles, body-mode paragraph splitting).
- **P2 — deep-dive fixes** for every tool scored ≤6 (each judge file specifies the fix).
- **P3 — named-defect fixes** on tools scored 7+ (e.g. PPF ₹1.5L cap warning, gratuity ₹20L relabel, EPF projection).

## What the panel says is genuinely good (for the record)

Maths/Science is flagship-adjacent (8.2–8.3): correct formulas, working shown, constants stated, equation balancer 10/10, periodic data fully verified. Exam tools label estimates honestly and recompute 100% correct. The media DSP core (pitch/tempo/DTMF), HRA/Electricity/Concrete/Brick calculators (9/10, formula + substitution + editable statutory inputs), subnet/JWT/hash developer cluster, and file-encryption's AES-256-GCM/PBKDF2 core are all verified solid. The slop is real but concentrated: the oldest calculator layer, the reconstruction converters, the rule-based language generators, and preset-clone clusters.

---

## Completion note (2026-12-10, coordinator)

All panel-agreed fixes above were implemented, including the mop-up list (file-type detector OOXML refinement, batch2 PDF/image items, 61-code quiz bank, bundled Caveat font for text-to-handwriting) and the EFF 7,776-word passphrase list. 17 condemned tools removed → **1,018 tools**. Verification: `node build.mjs` clean; full smoke suite **4049/4049**; nine audit suites (`tests/audit-fixes-{a,b,c,d,e,f,g,h,mopup}.mjs`) **786 assertions, all passing**. Smoke assertions that enshrined condemned behaviour (17-code quiz bank, 2-chapter YouTube lists, uncapped-PF CTC figures, invented Vancouver journal abbreviation, raw >100 Flesch score, etc.) were updated to the panel-agreed behaviour — each change is listed in the coordinator's report. Not done / deferred, honestly: per-page script loading (platform item, after per-tool fixes), OCR Hindi data file, drag-rectangle image UIs, porting override registrations back into their home files.
