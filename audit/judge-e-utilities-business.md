# Judge E — Utilities (134) + Business (25) Quality Audit

**Scope & method.** All 159 tools were exercised, not just read: every page was loaded in jsdom (all 159 render without script errors — including, misleadingly, the broken one), every exposed `TK.tools[id].logic` function was probed with hand-computed ground-truth inputs, and the remaining render-only tools were verified against their default worked examples and source. Ground truth: statutory Indian formulas (HRA least-of-three, gratuity 15/26, EPF/EPS, Naegele), standard construction estimation practice, known constants (EAN/UPC test codes, ISO weeks), and hand-computed finance values.

**Headline verdict.** This is not uniformly slop. There are two different sites stitched together: the Batch 13/14 tools (India money, home construction, student splitters) are genuinely flagship-adjacent — formulas shown, assumptions labelled, CSV export — and the Batch 2 / tools-calc layer is a thin one-formula wrapper farm, mostly correct but shallow, with a handful of outright wrong answers and one completely broken tool. The owner's anger is justified at the bottom end, not the top.

**Averages: Utilities 6.56 / 10 · Business 6.12 / 10 · Combined 6.49 / 10.**
Verdicts: Utilities — keep 106, fix 27, rebuild 1. Business — keep 19, fix 4, rebuild 2. Remove: 0 (several merges recommended instead — see filler clusters).

**Wrong-maths list (top priority — these print incorrect numbers today):**
1. `world-clock` — broken entirely, prints an error message instead of times (score 1).
2. `age-calculator` — negative days: DOB 2000-01-31 at 2000-03-01 → "0 years, 1 months, **−1 days**".
3. `fraction-calculator` — zero denominator accepted: 1/0 + 1/3 → displays "1/0 = 0.0000".
4. `part-time-income-tax-estimator` — default slab table omits the 30% slab; ₹20L income → ₹3,25,000 estimated vs ₹4,29,000 correct (old regime, incl. 4% cess): **understates tax by ₹1,04,000**.
5. `percentage-calculator` — % change from 0 → **Infinity** printed as the answer.
6. `cagr-calculator` — years = 0 → **Infinity%** printed as the answer.
7. `ratio-calculator` — 2.5 : 5 not simplified (returns "2.5 : 5", should be 1 : 2).
8. `running-pace-calculator` — can display pace "5:60 /km" (seconds round to 60 without carrying).
9. `ctc-to-inhand-salary-calculator` — slab defaults captioned "new-regime FY 2024-25 shape" are in fact the **old-regime** slabs (0/2.5L/5L/10L); PF also charged at an uncapped 12% of basic with no statement of that assumption.
10. `roman-numeral-converter` — accepts invalid numerals ("IC" → 99, "IIII" → 4) as if valid.

---
## Utilities — all 134 tools

| id | score | verdict | reason |
|---|---|---|---|
| age-calculator | 5 | fix | Age arithmetic breaks at month-end: DOB 2000-01-31 → 2000-03-01 returns −1 days |
| emi-calculator | 6 | keep | EMI maths exact (₹1L @10%/12mo = ₹8,791.59) but no amortisation schedule or prepayment |
| gst-calculator | 6 | fix | Splits correct, but CGST/SGST only — no IGST mode for inter-state, and rate list omits 0%/3% |
| percentage-calculator | 5 | fix | % change from 0 returns Infinity — the zero-guard checks the wrong variable |
| bmi-calculator | 6 | keep | BMI correct (70kg/170cm = 24.2, Healthy) but no healthy weight range for the height |
| unit-converter | 6 | fix | Conversions exact, but data uses 1 GB = 1000 MB while Data Storage Converter uses 1024 — site contradicts itself, neither labelled |
| sip-calculator | 6 | keep | Annuity-due maths exact (₹10k @12%/15y = ₹50,45,760); no step-up SIP or inflation adjustment |
| date-difference | 6 | keep | Day counts exact across leap years; month/year figures are labelled approximations |
| compound-interest-calculator | 6 | fix | Maths correct incl. monthly additions, but compounding is hard-wired monthly and never stated on the page |
| simple-interest-calculator | 6 | keep | Correct P×R×T/100; nothing beyond the one formula |
| fd-calculator | 6 | keep | Quarterly compounding correct and stated; no tenure-in-months, senior-citizen rate or TDS note |
| rd-calculator | 7 | keep | Quarterly-compounded RD verified: ₹5,000/mo @6.5%/60mo = ₹3,54,954 |
| cagr-calculator | 5 | fix | Formula correct but zero validation: years = 0 returns Infinity and the UI prints it |
| mortgage-calculator | 5 | fix | A renamed clone of the EMI calculator — no property price, down payment or LTV |
| discount-calculator | 7 | keep | Stacked discounts handled correctly with effective % off shown |
| tip-calculator | 6 | keep | Correct; near-duplicate of Split Bill with a tip field |
| split-bill-calculator | 6 | keep | Correct equal split; near-duplicate of Tip Calculator |
| ratio-calculator | 5 | fix | Decimal ratios not simplified: 2.5 : 5 stays '2.5 : 5' instead of 1 : 2 (gcd taken on rounded values, applied to unrounded) |
| average-calculator | 5 | fix | Name promises average, delivers mean only — no median, mode or standard deviation |
| gcd-lcm-calculator | 7 | keep | Correct incl. 0 and negatives (gcd(−12,18)=6, lcm=36) |
| factorial-calculator | 7 | keep | BigInt-exact to 500!, clean range errors |
| prime-checker | 7 | keep | Correct primality, factorisation and next-prime (97 → prime, next 101) |
| roman-numeral-converter | 5 | fix | Parser accepts invalid numerals: 'IIII' → 4 and 'IC' → 99 with no complaint |
| number-to-words | 8 | keep | Proper Indian system (1,23,456 → 'one lakh twenty-three thousand…'), crore/lakh handled |
| fraction-calculator | 4 | fix | Zero denominator silently wrong: 1/0 + 1/3 displays '1/0 = 0.0000' instead of an error |
| quadratic-solver | 7 | keep | Real and complex roots both correct (x²+1 → ±i, discriminant shown) |
| logarithm-calculator | 7 | keep | Correct any-base log with ln/log₂ extras and base validation |
| inflation-calculator | 7 | keep | Both directions correct (₹1L @6%/10y → ₹1,79,085 future, ₹55,839 real) |
| rule-of-72 | 8 | keep | Rule plus exact log cross-check (12% → 6.0 vs 6.12 years) — honest depth |
| savings-goal-calculator | 6 | keep | Correct FV-of-annuity inversion; no existing-savings input |
| salary-converter | 6 | keep | Arithmetic correct; 52-week year assumption never stated |
| fuel-cost-calculator | 6 | keep | Correct litres/cost/₹-per-km; one-trip only, no round-trip toggle |
| electricity-cost-calculator | 6 | keep | Correct W→kWh maths (30-day month); flat rate only — slab users must use the Bill calculator |
| running-pace-calculator | 5 | fix | Pace seconds can round to 60: 59.99 min / 10 km displays '5:60 /km' |
| calorie-calculator | 7 | keep | Mifflin–St Jeor verified (70kg/175cm/30M → BMR 1,649, TDEE @1.55 = 2,556); no macro split |
| working-days-calculator | 6 | keep | Weekend counting correct and inclusive; no holiday calendar |
| add-subtract-days | 6 | keep | Correct date shifting with weekday shown; no business-day mode |
| week-number-calculator | 7 | keep | True ISO 8601 weeks (2021-01-01 → week 53; 2026-12-31 → week 53) |
| random-number-generator | 6 | keep | Crypto-random but modulo-biased and silently capped at 100 numbers |
| dice-roller | 6 | keep | Works, but every keystroke re-rolls everything including the coin flip; modulo bias on Uint8 |
| stopwatch | 6 | keep | Date.now-based (no drift) but only 0.1 s resolution and laps show cumulative time only, no splits |
| countdown-timer | 5 | fix | Counts by decrementing setInterval (drifts under throttling), no audible alarm — toast only |
| world-clock | 1 | rebuild | BROKEN for every user: renders '⚠ Cannot set properties of null (setting innerHTML)' — see deep dive |
| length-converter | 6 | keep | Exact factors; one of 10 preset clones of a single engine (see filler clusters) |
| weight-converter | 6 | keep | Exact factors incl. stone = 6.35029318 kg; preset clone |
| temperature-converter | 6 | keep | Exact (−40°C = −40°F verified); preset clone |
| speed-converter | 6 | keep | Exact factors; preset clone |
| area-converter | 5 | fix | No square inches / square yards / gaj — the units Indian property users actually need; preset clone |
| volume-converter | 6 | keep | Exact factors; US gallon only, no imperial gallon; preset clone |
| data-storage-converter | 6 | fix | Binary (1024) factors correct but unlabelled, and contradicts Unit Converter's decimal (1000) data table |
| time-duration-converter | 6 | keep | Correct; '1 year = 365.25 days' convention unlabelled; preset clone |
| pressure-converter | 6 | keep | Exact (1 PSI = 6,894.757 Pa); preset clone |
| energy-converter | 6 | keep | Exact (1 kWh = 3,600,000 J); preset clone |
| time-calculator | 7 | keep | HMS add/subtract with seconds/minutes/days breakdown — solid |
| timezone-converter | 7 | keep | Real IANA conversion via Intl; 14 zones only, no search |
| dpi-print-size | 7 | keep | Correct px↔print maths in in/cm/mm with DPI guidance |
| resolution-calculator | 6 | keep | MP/aspect/orientation correct; pixel count in Indian digit grouping ('20,73,600') will confuse non-Indian users |
| scientific-calculator | 8 | keep | Real parser: right-associative ^ (2^3^2 = 512), factorial, finite-result guards, clean errors |
| unit-price-comparison | 7 | keep | Ranks by unit price with % vs best — genuinely useful |
| weighted-average | 7 | keep | Correct value/weight line parser with validation |
| exponent-root-calculator | 6 | keep | Correct power/root/square/cube; a subset of the Scientific Calculator |
| modulo-calculator | 8 | keep | True modulo vs JS remainder explained with the −7 mod 3 = 2 example — teaches, not just computes |
| wifi-qr-code | 8 | keep | Correct WIFI: payload escaping, WPA/WEP/open, hidden SSID, PNG download |
| contact-qr-code | 7 | keep | Valid vCard QR; no address/photo fields |
| qr-code-scanner | 4 | fix | Dead on Firefox/Safari: BarcodeDetector only, no bundled decoder (jsQR) fallback |
| ean13-barcode | 8 | keep | Check digit verified (400638133393 → …1, the standard test code) and drawn correctly |
| upc-barcode | 8 | keep | Check digit verified (03600024145 → 7, the standard test code) |
| iso8601-formatter | 7 | keep | ISO/RFC/Unix/day-of-year all correct (15 Jun 2026 → day 166) |
| relative-time | 6 | keep | Parses 'in 3 days'/'2 hours ago' both ways; narrow phrase grammar, no weeks/months phrasing test coverage shown |
| duration-calculator | 5 | fix | Displays raw float '2.3541666666666665 days' — unrounded slop in the headline result |
| random-color-generator | 6 | keep | 5-colour palette with hex/rgb/hsl; no copy-on-click harmony rules |
| random-name-generator | 5 | fix | Tiny built-in name pool; flagship generators offer hundreds of names, origins and surnames |
| random-picker | 6 | keep | Pick/shuffle works; no weighted picks or history |
| viewport-unit-calculator | 7 | keep | px↔vw/vh/vmin/vmax correct with reverse check |
| grid-8px-calculator | 7 | keep | Snap modes plus full step table in px/rem — practical |
| golden-ratio-calculator | 7 | keep | φ pairs, split and shares all correct |
| pomodoro-timer | 6 | keep | Configurable focus/break cycles with session count; no sound or notification on phase change |
| pocket-money-budget-planner | 7 | keep | 50/30/20-style split with daily limit and formula shown |
| monthly-expense-splitter | 8 | keep | Weighted shares plus who-owes-whom settlement — real depth beyond equal split |
| part-time-income-tax-estimator | 4 | fix | Default slab table is missing the 30% slab: on ₹20L income it estimates ₹3,25,000 vs ₹4,29,000 correct old-regime tax — understates by ₹1,04,000 |
| scholarship-amount-planner | 7 | keep | Gap maths correct with monthly saving needed and formula shown |
| education-loan-emi-planner | 8 | keep | Moratorium handled properly: interest-paid vs capitalised paths, then EMI on the grown principal |
| hostel-fee-split-calculator | 8 | keep | Rent split by days stayed, one-time charges split equally — the fair split, with working |
| mess-bill-splitter | 8 | keep | Food by meals eaten, fixed costs equally — exactly how mess bills work, with working |
| book-cost-sharing-calculator | 7 | keep | Depreciated cost (price − resale) split by days kept — thoughtful and correct |
| student-savings-goal-calculator | 7 | keep | Inverse goal maths correct (existing savings grown, remainder ÷ months) |
| daily-spending-tracker-sheet-maker | 6 | keep | Generates a dated CSV tracker with daily limit; totals columns left blank for the user — no spreadsheet formulas embedded |
| bus-pass-cost-calculator | 8 | keep | Pass vs pay-per-ride with break-even trips (40) — correct and decisive |
| fuel-cost-trip-splitter | 8 | keep | Splits by distance each passenger travelled × weight — the fair version of fuel split |
| distance-fare-estimator | 7 | keep | Base + per-km with minimum-fare floor, waiting and tolls itemised |
| travel-time-planner | 8 | keep | Forward ETA and backwards 'leave by' planning with stops and buffer |
| packing-checklist-maker | 6 | keep | Sensible rule-based quantities (27 items for defaults); static rules, no weather/API input |
| weather-clothing-guide-maker | 5 | fix | A hardcoded threshold table wearing a 'weather guide' name — no forecast, thresholds are the entire product |
| laundry-schedule-planner | 7 | keep | Loads spread over wash days with dates — correct ceil/spread maths |
| room-rent-split-calculator | 8 | keep | Rent+utilities by room weight × days stayed, deposit by weight — correct settlement model |
| semester-break-countdown-maker | 6 | fix | Date maths correct but user must type 'today' manually — a countdown that refuses to read the clock |
| exam-centre-route-time-planner | 7 | keep | Backwards segment-by-segment leave-time from reporting time — practical and correct |
| recipe-quantity-scaler | 8 | keep | Parses fractions, mixed numbers and ranges (2-3) and scales both ends — real parsing depth |
| calorie-needs-for-students-calculator | 6 | keep | Honest splitter of an externally-supplied TDEE across mess meals; near-duplicate of Calorie Calculator by design, and says so |
| water-intake-calculator | 7 | keep | 35 ml/kg + exercise allowance, editable, with medical caveats |
| sleep-cycle-calculator | 7 | keep | 90-minute cycles both directions with fall-asleep allowance |
| step-distance-calculator | 7 | keep | Stride = height × 0.415 estimate, factor editable, time from speed |
| exam-week-meal-planner | 5 | fix | Static rotating menu with kcal % splits — content page, not a planner; no dietary preferences or generation |
| caffeine-intake-tracker | 7 | keep | Editable mg values, 400 mg comparison limit labelled as commonly-cited, not medical fact |
| study-break-stretch-timer | 6 | keep | Timed stretch sequence filling the break; niche companion to Pomodoro |
| semester-week-finder | 7 | keep | Teaching weeks net of break days — correctly distinct from ISO week |
| exam-age-eligibility-checker | 8 | keep | Age on cutoff date vs min/max with margin in days and official-notification caveat |
| days-until-birthday-calculator | 7 | keep | Next-birthday logic with stated Feb-29 → Feb-28 convention |
| time-zone-meeting-planner | 8 | keep | Multi-zone meeting table scored Good/Okay/Hard by local hour, DST from IANA data |
| shoe-size-converter | 7 | keep | US/UK/EU/cm chart with 'first size that fits' rule and brand-variation caveat |
| clothing-size-converter | 6 | keep | Standard letter/EU/US/UK chart; guidance-grade only, and says so |
| paper-size-guide-finder | 7 | keep | A/B/Letter/Legal lookup plus nearest-match by dimensions, √2 working shown |
| typing-speed-tester | 5 | fix | Does not time you: user must time themselves externally and type the seconds in — a WPM calculator mislabelled as a tester |
| words-per-minute-reading-and-typing | 5 | fix | Same self-timing flaw as Typing Speed Tester, plus an averaged 'score' the page itself admits is not a standard measure |
| countdown-poster-data-maker | 5 | fix | Formats countdown numbers for a poster — filler-grade 'maker' with no poster output |
| random-team-maker | 7 | keep | Skill-balanced snake draft with reproducible seed — better than pure random |
| dice-and-coin-fairness-tester | 7 | keep | Real chi-square goodness-of-fit with critical values at 5% |
| hra-calculator | 9 | keep | Statutory least-of-three exact (₹40k basic/₹20k HRA/₹15k rent metro → ₹11,000/mo exempt), binding limit named, full working |
| gratuity-calculator | 8 | keep | 15/26 formula, >6-month rounding and 4y8m eligibility all correct; ceiling conflates tax-free limit with payout cap (see deep dive) |
| epf-calculator | 8 | keep | 12%+12% with EPS 8.33% on ceiling wage exact (₹50k wage → EE ₹1,800, EPS ₹1,249.50, ER-EPF ₹550.50); monthly only — no corpus projection |
| nps-returns-calculator | 8 | keep | Corpus maths exact (₹5k/mo, 30y @10% → ₹1,13,02,440), 40% annuity rule enforced, assumptions labelled editable |
| ppf-calculator | 7 | fix | Year table correct (₹1.5L/yr @7.1%/15y → ₹40,68,209) but no ₹1.5L/year statutory deposit cap — ₹5L/yr computes silently |
| ctc-to-inhand-salary-calculator | 6 | fix | Breakup arithmetic consistent, but slab defaults labelled 'new-regime FY 2024-25 shape' are actually old-regime slabs; PF charged at uncapped 12% of basic without saying so; no §87A rebate |
| electricity-bill-calculator | 9 | keep | Telescopic slab engine verified (250 units → ₹1,050 energy + ₹50 fixed + 5% duty = ₹1,152.50), editable slabs, non-telescopic caveat stated |
| concrete-calculator | 9 | keep | Textbook estimation: dry factor 1.54, 1440 kg/m³, 10×10×0.5 ft M20 → 12 bags / 14 / 21 / 42 cft — all verified |
| tile-calculator | 8 | keep | Ceil rounding, wastage and skirting handled (100 sq ft, 2×2 tiles, 10% → 28 tiles, 6 boxes) |
| paint-calculator | 8 | keep | Wall/ceiling area minus doors/windows, primer + coats separated (395 sq ft → 3.95 L primer, 7.18 L paint) |
| brick-calculator | 9 | keep | 500 bricks/m³ modular with 10 mm joint, mortar 30% wet × 1.33 dry, 1:4 → 14 bags for 6 m³ — matches standard practice |
| carpet-area-calculator | 7 | keep | Carpet↔built-up↔super built-up with editable loading/wall %; loading applied on carpet-derived figure — a convention, stated |
| water-tank-capacity-calculator | 8 | keep | Rect/cylindrical volumes exact (4 ft Ø × 4 ft → 1,423 L) plus days-of-supply at CPWD 135 L/person |
| pregnancy-due-date-calculator | 8 | keep | Naegele verified both ways (LMP 1 Jan 2026 → EDD 8 Oct 2026), gestational age and trimester shown |
| ovulation-calculator | 7 | keep | Ovulation = next period − 14 days, fertile window shown; single-cycle model only |
| pet-age-calculator | 6 | keep | Stated 15/9/5 chart applied consistently (3y medium dog → 29); cats run through the same chart shape with size ignored |
| ring-size-converter | 7 | keep | All systems via circumference table; India ≈ circumference − 40 stated as approximation, bogus '+8.5' shortcut explicitly rejected |

## Business — all 25 tools

| id | score | verdict | reason |
|---|---|---|---|
| invoice-generator | 5 | fix | Clean print layout and correct totals (₹8,000 + 18% = ₹9,440) but not a usable Indian tax invoice: no GSTIN, no addresses, no HSN/SAC, no CGST/SGST split, no due date, no amount in words |
| qr-generator | 7 | keep | Real QR (vendored generator, EC level M) with PNG download; no colour/logo/size-beyond-preset options |
| barcode-generator | 6 | fix | Only Code 39 — the generic name 'Barcode Generator' overpromises; no Code 128 / EAN / UPC in this tool |
| utm-builder | 6 | fix | Builds source/medium/campaign only — no utm_term/utm_content, no URL validation or encoding check |
| profit-margin-calculator | 7 | keep | Margin and markup both correct and distinguished (cost 700/price 1000 → 30% / 42.86%) |
| markup-calculator | 6 | keep | Correct inverse of margin tool; the pair should be one tool |
| break-even-calculator | 7 | keep | Units and revenue break-even correct with contribution shown; no margin-of-safety |
| commission-calculator | 5 | fix | Flat % only — no slab/tiered commission, which is how most real plans work |
| roi-calculator | 7 | keep | ROI plus annualised (CAGR-form) return, correct for gains and losses |
| ctr-calculator | 5 | keep | One division (250/10,000 = 2.500%) — correct but filler-grade depth |
| cpm-calculator | 5 | keep | One division, correct; filler-grade |
| cpc-calculator | 5 | keep | One division, correct; filler-grade |
| receipt-generator | 3 | rebuild | Single item, no quantity, no receipt number control, no date field, no business address — an unpresentable one-line receipt (see deep dive) |
| quote-generator | 3 | rebuild | Same one-item engine relabelled 'Quotation' — no validity period, no terms, no line items; no customer would accept it |
| freelance-rate-calculator | 6 | keep | (Income + costs) ÷ billable time correct (₹13L/200d/6h → ₹1,083/hr); ignores tax on income and profit buffer |
| simple-bill-generator | 7 | keep | Shared doc engine: line items, tax, print + HTML download — the receipt/quote tools should have used it |
| expense-report | 7 | keep | Category totals verified (Meals ₹1,250, Travel ₹940, total ₹2,190); print + HTML download |
| packing-slip-generator | 7 | keep | Items/SKU/qty with totals and delivery note; no weight or order-value fields |
| revenue-calculator | 7 | keep | Monthly growth projection table verified (₹59,880 growing 10%/mo); simple model, labelled as projection |
| roas-calculator | 7 | keep | ROAS plus profit after product cost — more honest than ROAS alone |
| conversion-rate-calculator | 7 | keep | Three modes (rate / conversions / visitors needed) — real depth for a small tool |
| timesheet-to-invoice | 7 | keep | Hours × rate line items to invoice with totals verified (10 h → ₹15,000 + tax) |
| purchase-order-generator | 7 | keep | Vendor PO with line items, totals and acceptance wording |
| proforma-invoice-generator | 7 | keep | Correctly states 'not a tax invoice' on the document — honest |
| credit-note-generator | 7 | keep | Against-invoice reference and reason fields; totals correct |

---
## Deep dives — every tool scored ≤ 6, or verdicted fix / rebuild

### Broken and wrong (scores 1–4)

**world-clock — 1, rebuild.** Input: open the page. Got: "⚠ This tool hit a problem in your browser: Cannot set properties of null (setting 'innerHTML')" — for every user, every browser. Cause, in `tools-batch2.js`: the wrapper is created as `TK.el('<div class="stat-grid out"></div>')` and the code then does `wrap.querySelector(".out")`, which searches *descendants* — the wrapper itself is the `.out` element, so the result is `null` and `update()` throws on first call. The smoke suite passes it because the error message itself is child content in `#toolRoot`. Fix: `var out = wrap;` (one line) — plus add a render assertion that the result contains a time string, not just non-empty HTML. Verdict rebuild only because a dead tool needs re-verification end-to-end, not because the fix is large.

**receipt-generator — 3, rebuild.** Judged as a customer document: one item only, no quantity field, no date field (uses today), no receipt number the user controls (auto `REC-<last 6 digits of Date.now()>`), no business address/phone, no payment method. It also opens the print view in a popup window (`window.open`) — popup blockers will eat it. The site already owns a proper document engine (`tools-b3-data.js`: line items, tax, print stylesheet, HTML download) used by Simple Bill / Purchase Order. Fix: delete this implementation and register Receipt on that engine with fields: number, date, received-from, payment method, amount in words.

**quote-generator — 3, rebuild.** The identical one-item engine relabelled "Quotation" (`docGenerator(root, "Quotation")` — one shared function, two catalogue entries). A quotation with no validity date, no terms, no line items and no quote number control is not sendable. Fix: same shared-engine rebuild as Receipt, plus "Valid until" date and a terms block; the two tools should differ in their fields, not just their title string.

**fraction-calculator — 4, fix.** Probe: logic `(1, 0, 1, 3, 'add')` → `{n: 1, d: 0, decimal: 0}`; the UI therefore prints "Result: 1/0 = 0.0000". Should be: an error. The code guards only division *by a zero fraction* (`c === 0` in the div branch) but never validates input denominators `b`/`d`, and `decimal` silently falls back to 0 when `dn` is 0. Fix: throw if `b === 0 || d === 0` at entry, and drop the `dn ? … : 0` fallback.

**part-time-income-tax-estimator — 4, fix.** The engine is fine (slab-walking verified); the shipped defaults are not. Default table `0–2.5L @0%, 2.5–5L @5%, 5L+ @20%` has no 30% slab, so it matches neither regime above ₹10L. Probe with the tool's own defaults: income ₹20,00,000, deductions 0, cess 4% → got tax ₹3,12,500 + cess = **₹3,25,000**; correct old-regime tax on ₹20L = ₹12,500 + ₹1,00,000 + ₹3,00,000 = ₹4,12,500 + 4% cess = **₹4,29,000**. Understatement ₹1,04,000, delivered under an "EXAMPLE ONLY" label that excuses the *vintage* of a table, not a table that was never correct at any income. Fix: ship the complete old-regime table (add `1000000,,30`) or the complete new-regime table, and add §87A rebate handling or an explicit "rebate not applied" line. Note the sibling CTC tool ships a *different* default table (with the 30% slab) — the two tax tools on one site disagree with each other.

**qr-code-scanner — 4, fix.** The only decode path is the `BarcodeDetector` API. On Firefox and Safari (no BarcodeDetector) the page itself concedes: "QR codes cannot be decoded here." A scanner that cannot scan for a large share of visitors is a broken promise, however honest the message. Fix: bundle a pure-JS decoder (jsQR, ~100 KB, MIT) as fallback for both camera frames and dropped images; keep BarcodeDetector as the fast path.

### Wrong-at-the-edges (score 5, fix)

**age-calculator — 5.** Probe: `age('2000-01-31', 2000-03-01)` → `{years:0, months:1, days:-1}`; the UI prints "0 years, 1 months, -1 days old". Cause: when borrowing days it adds the length of the month *preceding* `now` (`new Date(y, m, 0)`) — correct only when the DOB day ≤ that month's length in a specific way; for DOB day 31 borrowing into March it adds February's 29 days against a 31-day debt. Fix: borrow from the month preceding the *anniversary* month, or compute via a canonical algorithm (e.g. iterate: years, then months from the year-anniversary, then remaining days via Date subtraction). Also thin vs flagship: no total hours/minutes, no next-birthday countdown (a separate tool sells that back to the user).

**percentage-calculator — 5.** Probe: `percentage('change', 0, 50)` → `Infinity` (JSON-null in the harness), and the UI prints "Change from 0 to 50 = Infinity%". The change branch guards `b === 0` ("Original value cannot be zero") but then divides by `a` — the guard is on the wrong variable. Fix: guard `a === 0` in the change branch. Depth is also minimal: three modes, no formula shown.

**cagr-calculator — 5.** Probe: `cagr(100, 200, 0)` → `Infinity`; UI prints "CAGR: Infinity% per year". No validation on years ≤ 0, start ≤ 0, or end < 0 (`Math.pow` of a negative ratio yields NaN, also printed). Fix: validate start > 0, end ≥ 0, years > 0 with the same error style used elsewhere.

**ratio-calculator — 5.** Probe: `ratio(2.5, 5)` → `simplified: "2.5 : 5"`. The gcd is computed from `Math.round(a), Math.round(b)` (gcd(3,5)=1 after rounding 2.5→3 — wait, gcd(2,5) with banker's? JS rounds 2.5→3, gcd(3,5)=1) and then applied to the *unrounded* inputs. Fix: scale decimals to integers first (multiply both by 10^k until integral), then gcd. Also no ratio→fraction/percentage outputs.

**roman-numeral-converter — 5.** Probes: `'IIII'` → 4, `'IC'` → 99 — both invalid Roman numerals, both silently "converted". The parser sums with a subtractive look-ahead and validates nothing. Fix: after parsing, re-encode the value canonically and reject if it doesn't match the input (round-trip validation — five lines).

**running-pace-calculator — 5.** Pace is `mins = floor(pace)`, `secs = round(frac×60)` with no carry: 59.99 min over 10 km → pace 5.999 → displays **5:60 /km**. Fix: round total seconds first (`totalSec = round(pace×60)`), then split. Also no target-time/race splits beyond a single marathon extrapolation.

**duration-calculator — 5.** Default output literally reads "Duration: 2.3541666666666665 days". The days figure is the raw float while hours/minutes/seconds beside it are clean. Fix: round days to 2 dp (or show "2 days 8:30:00" as the headline). One-line fix, but it's the headline number of the tool.

**area-converter — 5.** Correct factors, wrong unit list for this site's audience: no square inches, square yards, or **gaj** (the unit North-Indian property is actually quoted in) — while the site runs an entire property portal elsewhere. Fix: add sq in (0.00064516), sq yd (0.83612736), gaj = 1 sq yd, and sq ft↔gaj defaults.

**weather-clothing-guide-maker — 5.** The whole product is a threshold table (35°+ very hot … 0–9 cold) over three hand-typed inputs. It never sees weather; the name promises a guide the implementation doesn't deliver. Fix: rename to "What to wear for the temperature" and add wind-chill/heat-index adjustment, or fold it into the Packing Checklist as a section and remove the standalone page.

**exam-week-meal-planner — 5.** A fixed rotation of example meals with % kcal splits. Nothing is planned *for the user* beyond multiplying their calorie target by percentages — no veg/non-veg, no mess-vs-home, no export. Fix: add dietary preference + a printable day grid, or demote to a content block inside Calorie Needs for Students.

**typing-speed-tester — 5.** It does not time the typing. The instructions tell the user to time themselves with "a stopwatch, or the timer on your phone" and type the seconds in. Every flagship typing test starts timing on the first keystroke and stops on completion, live-highlighting errors. The WPM maths itself (chars÷5, position-wise accuracy) is correct and honestly caveated. Fix: add keystroke-driven timing (start on first input event, stop when input length = target length) — the site already has a working stopwatch pattern to copy.

**words-per-minute-reading-and-typing — 5.** Same self-timing flaw, duplicated: it re-implements the typing tester, adds a self-timed reading passage, and averages the two into a number the page itself admits "is just the mean … not a standard measure". Fix: merge into Typing Speed Tester as a reading tab with in-page timing; remove the standalone page or keep only with live timers.

**countdown-poster-data-maker — 5.** Produces countdown *numbers* ("words and numbers for a poster") — days, weeks+days, months+days, hours — as copyable text. No poster, no image, no design output. This is a Date Difference result screen wearing a "maker" name. Fix: generate an actual poster (canvas → PNG download, the QR/barcode tools already do canvas export) or remove and redirect to Date Difference.

**random-name-generator — 5.** A small hard-coded pool cycled at random; no surnames control, no origin/culture selection, no bulk count beyond a small list. Flagship generators (e.g. name-generator tools) ship hundreds of names per origin. Fix: expand pools (Indian + international first/last names are already sitting in the mock-data generator in `tools-batch2.js` — reuse and grow them) and add count + style options.

**mortgage-calculator — 5.** Byte-for-byte the EMI formula with a housing label: loan amount, rate, tenure → monthly payment. No property price, down payment %, LTV, stamp duty/registration (5–7% in most Indian states — the single biggest surprise cost), or processing fee. Fix: rebuild around property price − down payment, add stamp-duty % and fee inputs, show total cost of acquisition; or remove and let EMI Calculator carry a "home loan" preset.

**average-calculator — 5.** Parses numbers and returns count/sum/mean/min/max. A tool named "Average Calculator" without median and mode fails the flagship comparison (Calculator.net returns median, mode, range, quartiles, std dev — and the site already *has* a statistics engine in its developer tools, `D.stats`). Fix: reuse `D.stats` and print median/mode/range/std-dev alongside the mean.

**commission-calculator — 5 (business).** Flat rate × sales + base. Real commission plans are slabbed (e.g. 3% to ₹5L, 5% above) or margin-based; a single-rate tool is a percentage calculator with a salary field. Fix: add up to 3 editable slabs (the slab-table pattern already exists in the India-money tools) — or accept the shallowness and merge into a general "percentage of salary" preset.

**invoice-generator — 5 (business).** Totals verified (₹8,000 subtotal, 18% → ₹9,440). But judged as a document an Indian business would send: no GSTIN for either party, no business or client address, no HSN/SAC column, single blended tax rate (no CGST/SGST or IGST split — the GST Calculator on the same site knows better), no due date, no payment/bank details, no amount in words. It prints, and that is all. Fix: port it onto the `tools-b3-data.js` document engine (which already does line items + HTML download) and add GSTIN, addresses, per-item HSN + tax rate, CGST/SGST split, due date and amount-in-words (the Number to Words engine exists in `tools-calc.js` — wire it in).

### Correct but capped at 6 — the specific ceiling for each

- **emi-calculator (6)** — No amortisation schedule, no part-payment/prepayment modelling. Fix: year-wise table (principal/interest/balance) from the same formula; prepayment field reusing the SIP-style loop.
- **gst-calculator (6)** — Add IGST mode (inter-state = full rate as IGST, no split) and 0%/3% rates; the split logic already exists.
- **bmi-calculator (6)** — Add the healthy weight *range* for the entered height (18.5–24.9 × m²) — one multiplication away from flagship parity.
- **unit-converter (6)** — Reconcile the data table with Data Storage Converter (pick binary with "GiB-style" labels, or show both); add pressure/energy categories it currently lacks vs the standalone clones.
- **sip-calculator (6)** — Add step-up % and a year-wise table; every serious SIP calculator has both, the loop is trivial.
- **date-difference (6)** — Add inclusive/exclusive day counting and business days (the working-days engine exists in the same codebase).
- **compound-interest-calculator (6)** — State "compounded monthly" on the page and offer frequency (yearly/quarterly/monthly/daily); `C.compound` already takes `perYear` — the UI never exposes it.
- **simple-interest-calculator (6)** — Add tenure in months/days and a year-wise table; currently the thinnest money tool on the site.
- **fd-calculator (6)** — Add months tenure, senior-citizen toggle (+0.5% typical) and a TDS note above ₹40k/₹50k interest.
- **mortgage-adjacent tip/split pair (6, 6)** — tip-calculator and split-bill-calculator are one tool wearing two URLs (split-bill *is* tip with the tip field defaulted to 0). Merge: one "Split Bill & Tip" tool; keep both URLs, one implementation.
- **savings-goal-calculator (6)** — Add "already saved" (its student sibling has it) — currently assumes starting from zero.
- **salary-converter (6)** — State the 52-week assumption and add a weeks-per-year / leave adjustment.
- **fuel-cost-calculator (6)** — Add round-trip toggle and per-person split (the trip splitter exists separately; link them).
- **electricity-cost-calculator (6)** — Add days-per-month and a second appliance row set; link slab users to the Bill calculator (the Bill tool links back; this one doesn't).
- **working-days-calculator (6)** — Add a holiday list input (even free-text dates) — without it, Indian users must hand-subtract every festival.
- **add-subtract-days (6)** — Add business-days mode (skip Sat/Sun) using the working-days engine.
- **random-number-generator (6)** — Modulo bias (`x % range` on Uint32) and a silent 100-number cap. Fix: rejection sampling and label the cap.
- **dice-roller (6)** — Re-rolls on *every* field change, so editing the dice count re-rolls the coin too; add an explicit Roll button and per-die history. (The fairness tester elsewhere proves the site can do better.)
- **stopwatch (6)** — 0.1 s display and cumulative-only laps. Fix: hundredths display and split (lap delta) column.
- **countdown-timer (5→ listed above; also)** — Replace decrement-counting with an end-timestamp (`Date.now()` target) so background-tab throttling can't stretch it, and add an audible beep via WebAudio.
- **The 10 preset unit converters (6 each; area 5)** — One engine, ten URLs. The maths is exact everywhere (verified: mile→km 1.609344, stone→kg 6.35029318, PSI→Pa 6894.757, kWh→J 3,600,000, acre→sq ft 43,560, −40° crossover). The ceiling is depth: no formula shown ("1 mile = 1.609344 km" as a stated fact), no reverse-swap button, no favourites. Fix once in the shared engine: show the conversion factor and a swap button — all ten improve together.
- **data-storage-converter (6)** — Label the units as binary (KiB/MiB/GiB) or add an SI/IEC toggle; today it silently contradicts Unit Converter (1024 vs 1000 MB per GB).
- **time-duration-converter (6)** — Label the year as 365.25 days (Julian year) — astronomers' convention, surprising in a duration tool.
- **resolution-calculator (6)** — Use plain digit grouping for pixel counts outside the ₹ formatter; "20,73,600 pixels" reads as a typo to most of the world.
- **exponent-root-calculator (6)** — A four-button subset of the Scientific Calculator (which handles `2^0.5` natively). Keep the page, but it should say so and link across.
- **qr-code-scanner — see score-4 dive.**
- **relative-time (6)** — Works both directions but the phrase grammar is narrow and undocumented on-page; add example chips ("next Friday", "in 2 weeks") after verifying the parser handles them — currently untested phrases fail silently into a best guess.
- **random-color-generator (6)** — Random ≠ palette: no harmony modes (analogous/complementary), no click-to-copy on swatches.
- **random-picker (6)** — No "pick without replacement until exhausted" mode and no result history; fine as far as it goes.
- **pomodoro-timer (6)** — No completion sound/notification and no task label; the stretch-timer sibling shows the site can sequence phases with guidance — borrow it.
- **daily-spending-tracker-sheet-maker (6)** — The CSV's total columns are left for the user to formula themselves ("the last two columns are yours to total"). Embed `SUM` formulas in the CSV (Excel/Sheets evaluate CSV formulas on open) — that's the difference between a sheet and a template.
- **semester-break-countdown-maker (6)** — Requires typing "today" by hand ("nothing is read automatically" — stated, but still a countdown that won't count). Default the as-of field to today and let users override.
- **packing-checklist-maker (6)** — Quantities are sensible; add a check-off state and print view so it's a checklist, not a list.
- **calorie-needs-for-students-calculator (6)** — Honest about being a splitter, but two calorie tools with overlapping names will confuse search and users; rename to "Meal-wise Calorie Splitter".
- **study-break-stretch-timer (6)** — Sound concept; no audio cue on stretch change, so users must watch the screen during a *break from the screen*.
- **clothing-size-converter (6)** — Letter-size charts only for tops; no bottoms/waist conversion, the harder and more-searched problem.
- **pet-age-calculator (6)** — Cats are run through the dog-style 15/9/5 chart (size "ignored for cats" — but feline ageing charts differ: year 1 ≈ 15, year 2 ≈ +10, then ≈ +4/yr). At 3 years the tool's shape gives a cat 29; the common feline chart gives ≈ 28–29 — close here, diverging later (+5 vs +4/yr ⇒ at 10 years, 64 vs ≈ 57). Fix: separate cat rates.
- **utm-builder (6, business)** — Add utm_term and utm_content, lowercase/trim the values, and warn if the base URL already has a query string or fragment ordering issue.
- **barcode-generator (6, business)** — Rename to "Code 39 Barcode Generator" (its sibling EAN/UPC tools are honestly named) or add Code 128, the format most Indian courier/retail users actually need.
- **markup-calculator (6, business)** — Merge with Profit Margin Calculator into one two-way tool; today two URLs compute each other's inverse.
- **freelance-rate-calculator (6, business)** — Add tax % and profit-buffer % inputs; a rate that ignores income tax underprices every Indian freelancer who uses it.
- **ctr / cpm / cpc calculators (5, 5, 5, business)** — Each is a single division with a % sign. Individually correct, collectively filler: three catalogue slots for `a/b`. Fix: one "Ad Metrics Calculator" page computing CTR, CPC, CPM, CPA and ROAS from cost/impressions/clicks/conversions in a single form (ROAS already exists separately — merge all five).

### Score 7–9 tools with a named defect (fix verdicts only)

- **ppf-calculator (7, fix)** — No statutory cap: probe `annualDeposit: 500000` → maturity ₹1,35,60,697 computed without a murmur, though PPF deposits are capped at ₹1,50,000/year. Fix: hard-warn (not block — joint accounts aside, the cap is per person per year) when deposit > 150000, and note the ₹500 minimum. Everything else — start-of-year convention, annual compounding simplification — is honestly declared.
- **ctc-to-inhand-salary-calculator (6, fix)** — Three defects. (1) Copy: the slab table is captioned as following "the new-regime FY 2024-25 structure" but the defaults `0/250000/500000/1000000` at `0/5/20/30%` are the **old-regime** slabs; the actual FY 2024-25 new regime is 0–3L nil, 3–7L 5%, 7–10L 10%, 10–12L 15%, 12–15L 20%, >15L 30%. A user who trusts the caption files the wrong mental model. (2) PF: employer and employee PF are both charged at 12% of *full basic* with no wage-ceiling option — probe at ₹12L CTC / 40% basic gives PF ₹57,600/yr each side, vs ₹21,600/yr at the statutory ₹15,000 ceiling that most employers apply; the page never states which basis it used. (3) No §87A rebate and no standard deduction unless the user thinks to type them into "deductions". The engine itself (slab-walking, cess, itemised CSV) verified correct against a hand-worked new-regime table: tax ₹60,110 + cess ₹2,404.40 on taxable ₹10,67,400. Fix: correct the caption or the table, add a "PF on ceiling wage" toggle defaulting to ceiling, prefill standard deduction ₹75,000 for the new-regime table.
- **gratuity-calculator (8, keep — one copy fix)** — Formula, >6-month rounding and eligibility all verified (₹30,000 × 10y → ₹1,73,076.92; 4y7m → eligible:false, correctly, since 4.58 < 4⅔). One conflation: the ₹20L figure is the *tax-exemption* ceiling, but the tool applies it as a *payout* cap ("the payable figure shown is…"). Employers can and do pay above ₹20L; only the tax-free treatment stops there. Relabel to "amount above ₹20,00,000 is taxable" and stop capping the payable line.
- **epf-calculator (8, keep — depth note)** — The split is exactly right, including the subtle one: on the voluntary full-wage basis (₹50,000), EPS stays capped at the ceiling (₹1,249.50) while employer EPF absorbs the rest (₹4,750.50) — verified against the logic probe. Ceiling: it answers a monthly question only; flagship EPF tools project the corpus with interest (currently 8.25%). Add an optional projection tab reusing the NPS compounding loop.
- **carpet-area-calculator (7, keep — convention note)** — "Super built-up from carpet = carpet × (1 + loading)" and separately built-up = carpet ÷ (1 − wall%). Both directions verified arithmetically; the loading-on-carpet convention matches RERA-era practice and is labelled editable. Fine.

---
## Category summary

| Category | Tools | Average | Keep | Fix | Rebuild | Remove |
|---|---|---|---|---|---|---|
| Utilities | 134 | 6.56 | 106 | 27 | 1 | 0 |
| Business | 25 | 6.12 | 19 | 4 | 2 | 0 |
| **Total** | **159** | **6.49** | **125** | **31** | **3** | **0** |

Business averages lower for a structural reason: it holds both document generators done properly (the `tools-b3-data.js` family at 7) and the two worst documents on the site (Receipt/Quotation at 3), plus a trio of one-division ad metrics at 5.

## 10 worst tools, ranked

| # | Tool | Score | Why |
|---|---|---|---|
| 1 | world-clock | 1 | Broken for every visitor — prints a JS error instead of the time |
| 2 | receipt-generator | 3 | One-item, numberless, dateless receipt; popup-dependent printing |
| 3 | quote-generator | 3 | The receipt engine with the word "Quotation"; no validity, no terms |
| 4 | fraction-calculator | 4 | Accepts 1/0 and reports it as 0.0000 |
| 5 | part-time-income-tax-estimator | 4 | Default slabs understate tax by ₹1,04,000 at ₹20L income |
| 6 | qr-code-scanner | 4 | Cannot scan at all on Firefox/Safari |
| 7 | age-calculator | 5 | Prints negative days of age for month-end birthdays |
| 8 | percentage-calculator | 5 | Prints "Infinity%" as an answer |
| 9 | cagr-calculator | 5 | Prints "Infinity%" for 0 years; NaN for negative values |
| 10 | ratio-calculator | 5 | Cannot simplify a decimal ratio (2.5:5 stays 2.5:5) |

## Filler clusters (preset clones & duplicate pairs)

1. **The 10 preset unit converters** (length, weight, temperature, speed, area, volume, data-storage, time-duration, pressure, energy) — one `UNITS` config object + one shared render in `tools-batch2.js`, ten catalogue entries. The conversions are exact, so this is honest filler, but it is filler: each page is a config row. Plus the 11th, `unit-converter`, which re-implements six of the same families with a *different* data-storage convention. Consolidate the UX (factor shown, swap button), keep the URLs for SEO.
2. **tip-calculator ≈ split-bill-calculator** — same form, tip defaulted differently. One implementation, two URLs.
3. **profit-margin-calculator ≈ markup-calculator** — inverse views of one `C.margin` function.
4. **ctr + cpm + cpc (+ roas, conversion-rate)** — five ad-metric slots; three are single divisions. One combined Ad Metrics tool would be stronger than all five.
5. **emi-calculator ≈ mortgage-calculator ≈ education-loan-emi-planner** — the third is genuinely differentiated (moratorium); the second is the first with a housing label.
6. **receipt-generator ≈ quote-generator** — literally one function called twice with a different noun.
7. **simple-bill / invoice / timesheet-to-invoice / proforma / purchase-order / credit-note** — the healthy version of a cluster: one document engine, genuinely different document types and fields. This is how clusters should work; Receipt/Quotation should join it.
8. **typing-speed-tester ≈ words-per-minute-reading-and-typing** — the second contains the first, plus a reading passage, both self-timed.
9. **The student splitter family** (hostel-fee, mess-bill, room-rent, monthly-expense, book-cost, fuel-trip) — same rows-in/settlement-out skeleton, but each encodes a *different fairness rule* (days stayed, meals eaten, room weight, resale value, distance travelled). This cluster earns its pages; it is the anti-filler example.
10. **Catalogue copy filler** — dozens of tools.json descriptions are the same template ("…— free and private. Work out the numbers locally — nothing is sent anywhere." / "Instant answer in your browser, no signup and no waiting."), including for tools it doesn't describe (receipt-generator's description talks about working out numbers). Not a tool defect, but it is the cheapest-looking text on the site.

## Cross-cutting findings

- **Every page loads every tool's JS** (~90 script files including all other categories). Not scored per tool, but it is the single biggest UX tax on all 159 pages audited.
- **Validation culture is bimodal.** Batch 13/14 tools validate everything (whole numbers, caps, slab continuity) and explain; Batch 2/tools-calc tools validate almost nothing, which is exactly where every wrong-maths finding lives (Infinity, NaN, 1/0, negative days).
- **The smoke suite cannot see these defects.** It asserts pages render non-empty roots — the broken World Clock *passes*, because its error message is content. Every wrong-maths item above would also pass. The logic-probe pattern used in this audit (known input → known output per tool) is the missing test layer.
- **Where the site is good, it is really good.** HRA (9), Electricity Bill (9), Concrete (9) and Brick (9) show formula, substitution, result, assumptions and CSV export, with editable statutory inputs instead of silently hard-coded law. That template, applied to the Batch 2 layer, closes most of the gap this audit found.
