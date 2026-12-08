# ToolKaro

**Free online tools that run 100% in your browser.** Merge PDFs, compress images, format JSON, generate invoices, encrypt files and more — with zero uploads. Your files never leave your device: no servers, no signup, no watermarks, no daily limits, and everything works offline after the first load.

> Working brand name. The name lives in exactly one place — `js/config.js` (`TK_BRAND.name`). Change it there, bump `CACHE_VERSION` in `sw.js`, re-run `node build.mjs`, and the whole site rebrands.

## What's inside

787 tools across 16 categories (Batch 1: 63, Batch 2: +184, Batch 3: +226, Batch 4: +69, Batch 5: +5, plus pink/brown noise variants: +2, Batch 6: +60, Batch 7: +70, Batch 8: +55, Batch 9: +53):

| Category | Tools | Highlights |
|---|---|---|
| PDF Tools | 54 | Merge, split, rotate, extract/delete/reverse pages, images ↔ PDF, page numbers, metadata, PDF → text, text → PDF, PDF Studio workspace, PDF Editor (text/highlight/stamp edits, rotate/delete pages) |
| Image Tools | 87 | Compress, resize, convert, crop, rotate/flip, watermark, favicon set, Base64, grayscale/sepia/invert/threshold/pixelate, dimensions, SVG → PNG |
| Data Tools | 25 | JSON ↔ CSV, CSV → HTML, TSV/delimiter converters, duplicate rows, CSV analyser, statistics/SD/percentile, CSV → SQL, mock data |
| Developer Tools | 153 | JSON family (format/minify/sort/flatten/schema/TypeScript/diff), Base64/32, hex, ASCII, Unicode, SQL/XML/CSS/HTML formatters, YAML ⇄ JSON, cron, chmod, subnet, Nano ID, SemVer, URL tools, regex tools, git helpers, HTTP status + MIME references, CORS-aware HTTP tester, plus the Batch 9 CS-lab expansion: number systems with working shown, IEEE 754, data-structure visualisers, classical ciphers, subnet/IP practice, normal-form checker and assignment utilities |
| Text Tools | 59 | Counters (word/character/sentence/line/paragraph/reading-time), extractors (URLs, emails, numbers, hashtags, mentions, phones), case variants incl. camel/Pascal/CONSTANT/dot/path, fancy Unicode text, Morse, ROT13, Caesar, Markdown ⇄ HTML, diff, find & replace |
| Design Tools | 31 | Colour converter + shades, gradient/box-shadow/text-shadow generators, palette, contrast checker, border radius, glassmorphism, CSS buttons, aspect ratio, px ⇄ rem, type scale, placeholder images, font pairings + preview, SVG viewer/optimizer/inspector, neumorphism + neo-brutalism, blob/noise/clamp() generators, mesh gradients, SVG + CSS pattern generators, colour-blindness checker |
| Business Tools | 25 | Invoice, receipt + quotation generators (print/PDF), QR + Code 39 barcodes, margin/markup/break-even/commission/ROI, CTR/CPM/CPC, freelance rate |
| Utilities & Calculators | 77 | Per-family converters (length, weight, temperature, speed, area, volume, data, time, pressure, energy) + age, EMI, mortgage, GST, FD/RD/SIP, CAGR, compound/simple interest, BMI, TDEE calories, maths suite (GCD/LCM, factorial, primes, fractions, quadratic, logs, Roman, number-to-words), timers, world clock, dice |
| Privacy & Security | 17 | Password + passphrase + PIN generators, strength checker, AES-256-GCM file encryption, secret keys, MD5, TOTP authenticator codes, text redactor, EXIF viewer/remover, AES-GCM text encryption, WebCrypto key pairs (PEM/JWK), RSA + OpenSSH SSH key generators |
| File Tools | 12 | ZIP creator/extractor, file inspector, SHA-256 checksum, file compare, duplicate file finder |
| Media Tools | 42 | Audio trimmer, inspector, waveform + spectrogram, volume/fade/reverse/normalize/silence-removal, stereo↔mono, WAV converter, joiner, speed + keep-pitch tempo (WSOLA) + pitch shifter, sweep/binaural/DTMF generators, white/pink/brown noise, video metadata/thumbnails, video→GIF + GIF frame extractor, trim/crop/resize/compress/rotate/speed video, WebM/MP4 converter, screen/webcam/voice recorders, webcam photo |
| Social Media Tools | 17 | Platform character counter, caption formatter, hashtag formatter, thread splitter, LinkedIn text formatter, social image maker + resizer at exact platform sizes (Instagram post/story, X post/header, LinkedIn post/banner, YouTube thumbnail/banner, Open Graph), profile picture maker |
| Career Tools | 3 | ATS resume keyword checker, resume bullet scorer, cover-letter audit |
| Study & Learning | 60 | Study/session planners, revision timetables, exam countdown, spaced repetition, flashcards (maker, CSV import, Anki export, print sheets), Cornell notes, quiz/worksheet makers, citation generators (APA 7, MLA 9, Chicago, Harvard, Vancouver, IEEE, BibTeX), reading-speed and Flesch difficulty tools, assignment/presentation planners, group-study and classroom tools |
| Maths Lab | 70 | Step-by-step solvers that show their working: quadratic/cubic/simultaneous equations, inequalities, logs, surds, AP/GP; area/perimeter/volume for 14 shapes incl. sector & segment and Pythagoras; trigonometry (ratios, sine/cosine rules with the ambiguous case, bearings, elevation); number theory (primes, HCF/LCM, BigInt-exact factorials, modular arithmetic, Roman numerals); fractions/ratios/proportions; statistics & probability (quartiles, normal distribution, z-scores, correlation); matrices, vectors and straight-line graphs |
| Science Lab | 55 | Formula subjects with the working shown and constants stated (g = 9.81, c = 3×10⁸, R = 0.0821): physics mechanics (motion, Newton, energies, friction, projectile, pendulum, pressure), electricity/waves/light (Ohm, series/parallel, lens & mirror equations, Snell with total internal reflection, decibels), chemistry (moles, molar mass with bracket formulas, molarity, dilution, pH, ideal gas, empirical formulas, oxidation numbers, a full 118-element periodic table, an exact-fraction equation balancer, stoichiometry, limiting reagent, half-life, bond predictor), biology & earth science (Punnett squares, DNA complement, codon translation, CDC-method child BMI percentiles, heart-rate zones, carbon-footprint estimator, water-cycle worksheet and rock-cycle quiz makers with separated answer keys, lat/long DMS conversion, photosynthesis explorer), and science units (scientific notation, significant figures, SI prefixes, density, temperature with absolute-zero guard, energy units incl. eV) |

## Architecture

- **Zero-upload by design.** There is no backend. Every tool executes locally using native web platform APIs — HTML5 Canvas (images), Web Crypto (hashing, AES-GCM), Web Audio (audio trimming), the File API — plus three vendored open-source libraries in `vendor/`: [PDF-lib](https://pdf-lib.js.org/) (PDF editing), [PDF.js](https://mozilla.github.io/pdf.js/) (PDF rendering) and [JSZip](https://stuk.github.io/jszip/) (archives), and a small QR library. Because the libraries are vendored, the site makes **zero network calls during tool use** — open DevTools' Network tab and check, or load a tool and switch off Wi-Fi.
- **Pre-rendered static pages.** `tools.json` is the single catalogue (id, name, category, description, keywords, accepted file kinds). `node build.mjs` generates real static HTML for the home page, 16 category hubs, one page per tool, an A–Z directory, an about page, `sitemap.xml`, PWA icons and the service worker's precache list. Pages use relative paths throughout, so the site works from any static host root or sub-path (GitHub Pages project sites included).
- **Offline PWA.** `sw.js` precaches every page and asset (cache-first, versioned by `CACHE_VERSION`); `manifest.webmanifest` + icons make it installable.
- **Command-palette search.** Ctrl/Cmd+K opens a fuzzy search across the whole catalogue; the home page also accepts a dropped file and suggests tools that can handle its type.

### Repository layout

```
tools.json          ← the catalogue (single source of truth)
build.mjs           ← static site generator: node build.mjs
js/config.js        ← brand config (rename the product here)
js/core.js          ← registry + shared UI scaffolds (dropzone, text tool, calculator)
js/catalog.js       ← GENERATED from tools.json — do not edit
js/tools-*.js       ← tool implementations, grouped by area
js/app.js           ← search palette, drop-a-file suggestions, tool mounting, SW registration
vendor/             ← PDF-lib, PDF.js, JSZip, QR (pinned, local — no CDN)
styles.css          ← the design system
tests/smoke.mjs     ← HTTP + jsdom render + logic test suite
index.html, category/, tools/, directory/, about/   ← GENERATED pages
```

### Adding a new tool (drop-in)

1. Add one entry to `tools.json` (id, name, `cat`, one-line `desc`, search `kw`, optional `accept` list for home-page file suggestions).
2. Add one implementation file — or extend the matching `js/tools-*.js` — calling:
   ```js
   TK.register("my-tool-id", function render(root) { /* build UI with TK helpers */ },
               optionalPureLogic /* exposed for tests */);
   ```
   Reuse the scaffolds in `js/core.js`: `TK.dropzone()` for file input, `TK.textTool()` for text-in/text-out tools, `TK.calcTool()` for calculators, `TK.download()` for results.
3. If you created a new JS file, add it to the `SCRIPTS` list in `build.mjs`.
4. Run `node build.mjs`, then `node tests/smoke.mjs`.

### Running locally

```bash
node build.mjs                 # (re)generate the site
python3 -m http.server 8000    # or any static server
node tests/smoke.mjs           # 630 checks: HTTP 200s, jsdom renders, logic assertions
```

### Deploying (GitHub Pages)

This repo is designed to be served from its own repository root:

1. Create an empty public repo named **`toolkaro`** (under `Manojstars`).
2. Push this folder as the repo root.
3. In the repo: Settings → Pages → deploy from branch `main`, folder `/ (root)`.
4. The site goes live at `https://manojstars.github.io/toolkaro/` — all paths are relative, so no further configuration is needed. (If you later attach a custom domain, rebuild the sitemap with `TK_BASE_URL=https://your-domain/ node build.mjs`.)

## Roadmap to 566 — see BATCH-PLAN-566.md

`BATCH-PLAN-566.md` maps **all 566** entries of the reference catalogue (factual names + categories from recon, 2026-12-07) to a ToolKaro status: 55 covered by Batch 1, 202 covered by Batch 2, 228 covered by Batch 3, 70 covered by Batch 4, 5 covered by Batch 5 (incl. the HTTP tester) — **560 of 566 entries covered, 6 honest skips** (PDF password/permissions ×4, Office→PDF ×2).

- **Batch 3 — DONE (+226 tools → 473):** image batch/filter/effects suite and per-format converters, PDF compress/sign/annotate/N-up/booklet/page-ops, data studio pieces (charts, cleaner, column tools, JSONPath, JSON ⇄ SQL), remaining developer generators/references and code-gen helpers, remaining utility calculators (scientific, time, unit-price, weighted average…), business documents (proforma, credit note, purchase order, expense report, packing slip). Smoke tests: 1299/1299 pass (493 HTTP + 473 render + 333 logic assertions).
- **Batch 4 — DONE (+69 tools):** device tools (screen/webcam/voice recorders, webcam photo — real device APIs with capability messaging), key-pair generators (WebCrypto RSA/EC/Ed25519, genuine OpenSSH SSH keys), EXIF viewer/remover, social image makers at exact platform sizes, design generators (mesh/pattern/blob/clamp/noise, CVD checker, SVG suite), the full audio-effects suite and play-through video processors with a local GIF codec.
- **Batch 5 — DONE (+5 tools, final):** PDF Studio + PDF Editor, keep-pitch tempo and pitch shifting on a verified WSOLA engine, and the HTTP tester as an explicitly CORS-aware tool. **Roadmap complete: 549 tools; 560/566 reference entries covered; the only skips are the 6 documented engine limits.** Smoke tests: 1512/1512 pass (569 HTTP + 549 render + 394 logic assertions).

## Road to 1,000 — see plan-1000/

The approved Road-to-1,000 plan (Version 2, general-public + Quality Charter edition) lives in `plan-1000/` (`plan_data.py` is its machine-readable source; progress is tracked in `plan-1000/PROGRESS.md`). It adds Batches 6–14 (451 tools) on top of the 549 above.

- **Batch 6 — DONE (+60 tools → 609):** the new **Study & Learning** category — study planning & time (spaced repetition, revision timetables, exam countdown), flashcards & memory (incl. real Anki TSV export), notes & revision material (Cornell templates, quiz makers with separated answer keys, glossary, concept maps), citations & referencing (APA 7 / MLA 9 / Chicago / Harvard / Vancouver / IEEE / BibTeX formatters verified byte-for-byte against worked examples), reading & comprehension (real Flesch formulas, reading-speed tester), assignment & presentation help, and group-study/classroom tools. Smoke tests: **1697/1697 pass** (630 HTTP + 609 render + 458 logic assertions).
- **Batch 7 — DONE (+70 tools → 679):** the new **Maths Lab** category — every solver shows its working (formula → substitution → steps → answer) with a pre-filled worked example. Algebra (quadratic, linear, simultaneous 2- and 3-variable by Cramer, cubic by Cardano/trigonometric deflation, inequalities with the sign-flip step, log rules, exponents, surds, AP/GP, polynomial remainder), geometry (14 area/perimeter/volume tools incl. sector & segment, Heron, Pythagoras both modes), trigonometry (ratios, inverse, sine rule with the ambiguous case stated, cosine rule, bearings, angle of elevation), number theory (primes, factorisation, HCF/LCM by Euclid, BigInt-exact factorial/permutation/nCr, modular arithmetic, digital root, perfect/Armstrong/palindrome checks, Roman numerals), fractions & ratios (recurring-decimal detection by long division, mixed numbers, proportion, percentage change), statistics & probability (mean/median/mode, exclusive-method quartiles with the method stated, dice/coin probability, normal distribution, z-scores, Pearson correlation), and matrices/vectors/graphs (add/multiply, determinant & inverse for 2×2/3×3 with the scope stated, dot product with angle, line equations, gradient/midpoint). Smoke tests: **1963/1963 pass** (701 HTTP + 679 render + 583 logic assertions, incl. ~125 new Batch 7 known-answer assertions covering all 70 tools).
- **Batch 8 — DONE (+55 tools → 734):** the new **Science Lab** category — every calculator shows its working (formula → substitution with units → answer) with constants stated on the page. Physics mechanics (suvat motion, Newton solve-one-null family, friction with the moves-or-not verdict, projectile, pendulum, pressure), electricity/waves/light (Ohm, series/parallel, lens & mirror equations under a stated real-is-positive convention, Snell's law incl. total internal reflection, sound levels from I₀ = 10⁻¹² W/m²), chemistry (formula parser with brackets/nesting, moles & molar mass, molarity/dilution, pH/pOH at 25 °C, ideal gas with R = 0.0821, percentage composition, empirical formulas, atom/electron counting, rule-based oxidation numbers with the peroxide exception), periodic table & reactions (all 118 elements with IUPAC-abridged masses, exact-fraction equation balancer verified on KMnO4 + HCl → [2,16,2,2,8,5], stoichiometry, limiting reagent, percentage yield, half-life, Pauling bond predictor), biology & earth science (Punnett squares to the 9:3:3:1 dihybrid, DNA complement, full codon table, child BMI-for-age percentiles by the CDC LMS method — abridged table, on-page "approximate, not medical advice" note — Karvonen heart-rate zones, exponential population growth, a student carbon-footprint estimator with stated DEFRA/CEA-style factors, water-cycle worksheet and rock-cycle quiz makers with separated answer keys, DMS lat/long conversion, photosynthesis explorer), and science units (string-exact scientific notation and significant-figure rounding, SI prefixes, density, temperature with an absolute-zero guard, energy units incl. the electron-volt). Smoke tests: **2200/2200 pass** (757 HTTP + 734 render + 709 logic assertions, incl. 126 new Batch 8 known-answer assertions covering all 55 tools).
- **Batch 9 — DONE (+53 tools → 787):** Developer & Coding Expansion — no new category; Developer grows 100 → 153. Number systems & CS maths (binary/decimal/octal/hex converters with positional or repeated-division working, binary addition & multiplication with carry/partial-product rows, one's & two's complement with ranges, IEEE 754 binary32 explorer verified against DataView, bitwise & shift calculators on fixed-width patterns, boolean expression evaluator with precedence), data structures & algorithms (step-through sorting and binary-search visualisers, stack/queue/linked-list simulators, binary-tree traversals, Big-O cheatsheet maker, recursion trace worksheet with separated practice answers, pseudocode → flowchart outline for a stated school subset, truth table generator), web & coding practice (HTML colour picker with all 148 named colours, multi-unit CSS converter with root/parent/viewport context, shortcut/regex/Linux reference makers, git command generator, SQL practice worksheet with honestly-labelled pattern checking, and a real database normal-form checker — closure, candidate keys, 2NF/3NF/BCNF verdicts), encoding/crypto/networks (Caesar Cipher Lab with brute-force table, Vigenère, Playfair verified on the classic textbook vector, rail fence, IPv4→IPv6 format mapper, seeded subnet practice generator, binary IP calculator, MAC formatter, port reference, HTTP status quiz), and code utilities for assignments (brace-based indentation fixer with its limits stated, variable-name/comment-header generators, code line counter, heuristic readability scorer, flowchart symbol reference, ER/DFD planners, test-case/lab-index/viva/synopsis/demo-script makers). **Two plan tools were flagged, not cloned:** JavaScript Key Code Finder (same function as the existing Keyboard Inspector) and ASCII Table Explorer (same deliverable as the existing ASCII Table) — see plan-1000/PROGRESS.md. Smoke tests: **2458/2458 pass** (810 HTTP + 787 render + 861 logic assertions, incl. 152 new Batch 9 known-answer assertions covering all 53 tools).
- **Honest skips (no placeholder pages, ever):** PDF password add/remove/change and permission restriction (needs a qpdf-class encryption engine PDF-lib doesn't have — our AES-256-GCM file encryption is the shipped alternative), and Word/PowerPoint → PDF (needs an Office-grade rendering engine; a text-only approximation would misrepresent the tool).

## An honest note on the competitive picture

This product concept — a huge free catalogue of browser-local tools — was inspired by the viral success of JellyKit. The durable moat in this category is **not any single tool** (each one is a few hundred lines); it is catalogue breadth, search visibility across hundreds of long-tail tool pages, the zero-upload trust story, and launch distribution. Batch 1 wins on architecture and trust; batches 2–3 win on breadth. All code, copy and design in this repository are original.

## License

MIT — see `LICENSE`. (Placeholder copyright holder; update the name in `LICENSE` when the brand is finalised.)
