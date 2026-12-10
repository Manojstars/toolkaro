# ToolKaro Quality Audit — Judge F: Maths (71) + Science (55) = 126 tools

**Method:** Every tool's pure logic (`TK.tools[id].logic`) was loaded directly in Node and exercised against ground truth computed independently (known roots, known determinants/inverses, IUPAC atomic weights, Pauling electronegativities, CDC LMS reference values, hand-computed physics). Edge cases were probed deliberately: zero/negative/impossible inputs, singular matrices, ambiguous sine-rule cases, total internal reflection, peroxide/fluoride oxidation exceptions, unbalanced equations, ions, recurring decimals, boundary percentiles. Render spot-checks in jsdom confirmed the "Working" steps actually display on the page (quadratic solver, child BMI, balancer, graph plotter). Periodic-table data was checked element-by-element against IUPAC abridged weights for 30+ elements and all 118 entries counted.

**Headline verdict:** This slice is NOT the slop the owner fears — with two exceptions. The calculator core is unusually honest: correct formulas, full worked steps returned by the logic and shown on the page, stated constants (g = 9.81, c = 3×10⁸ school value, R = 0.0821, 22.4 L/mol "school convention", pH + pOH = 14 "at 25 °C"), and domain errors that throw plain-language guidance instead of crashing. The two genuine scandals are the **Function Graph Plotter, which crashes on its own default expression**, and the **Child BMI tool, whose abridged LMS table is wrong enough to flip a CDC weight category**. Everything else below flagship is thinness or a disclosed limitation, not fakery.

**Category averages: Maths 8.31 / 10 · Science 8.18 / 10**

---

## 1. Full score table — Maths (71)

| id | score | verdict | one-line reason |
|---|---|---|---|
| quadratic-equation-solver | 9 | keep | Roots, complex and linear-degenerate cases all correct; full discriminant working shown (verified in live render). |
| linear-equation-solver | 9 | keep | No-solution and infinite-solution cases correctly identified with notes. |
| simultaneous-equations-two-variable | 7 | fix | Correct Cramer working, but coincident lines (infinite solutions) lumped with parallel as "no unique solution". |
| simultaneous-equations-three-variable | 7 | fix | Same defect in 3D: D=Dx=Dy=Dz=0 (infinite solutions) not distinguished from inconsistent. |
| cubic-equation-solver | 9 | keep | Cardano/trig method verified on roots 1,2,3, double root (1,1,2) and triple root (1,1,1). |
| inequality-solver | 9 | keep | Sign-flip on negative divisor and a=0 "true for all x / no solution" cases both handled correctly. |
| log-rules-worksheet | 8 | keep | log₂10 = 3.321928 etc. correct; product/quotient/power rules demonstrated with the user's own numbers. It is a calculator, not a worksheet — name oversells slightly. |
| exponent-calculator | 9 | keep | (−2, ½) rejected with a correct real-number explanation; 0^0 and overflow guarded. |
| surd-simplifier | 8 | keep | √72 = 6√2, √48 = 4√3 correct; whole-number-only scope is stated in its errors. |
| arithmetic-progression-calculator | 9 | keep | Negative difference and n=1 verified; nth term, sum and term list all shown. |
| geometric-progression-calculator | 9 | keep | r = 1, r = −2, r = 0 all correct with the r=1 case explained in words. |
| polynomial-remainder-calculator | 9 | keep | Synthetic division verified incl. constant polynomial; quotient and remainder both returned. |
| triangle-area-calculator | 9 | keep | Base-height and Heron correct; impossible triangle (1,2,10) rejected with guidance. |
| circle-area-and-circumference-calculator | 9 | keep | r=7 values exact to 6 dp with formula working. |
| trapezium-area-calculator | 8 | keep | Correct single-formula tool with substitution working; thin but honest. |
| parallelogram-area-calculator | 8 | keep | Area and perimeter correct. |
| sector-and-segment-calculator | 9 | keep | Verified at 60°, 180° and 360° (segment correctly collapses to sector); arc length included. |
| cube-surface-area-and-volume | 8 | keep | Correct, fully worked; a one-formula tool. |
| cuboid-surface-area-and-volume | 8 | keep | Correct, fully worked. |
| cylinder-surface-area-and-volume | 9 | keep | Volume, curved and total surface area all correct and separately worked. |
| cone-surface-area-and-volume | 9 | keep | Slant height derived and used correctly (3-4-5 case exact). |
| sphere-surface-area-and-volume | 8 | keep | Correct formulas and working. |
| pyramid-volume-calculator | 7 | keep | Correct ⅓·base·height, but takes base *area* as input — no square-pyramid dimensions, no surface area. Thin, honestly labelled. |
| prism-volume-calculator | 7 | keep | Same: correct cross-section × length, but the user must supply the cross-section area themselves. Thin, honest. |
| polygon-interior-angle-calculator | 8 | keep | Sum, interior and exterior angles correct for regular polygons; n<3 rejected. |
| pythagoras-theorem-solver | 9 | keep | Both modes correct; leg ≥ hypotenuse rejected with guidance. |
| sine-cosine-tangent-calculator | 9 | keep | tan(90°)/tan(270°) correctly undefined with divide-by-zero explanation; negative angles fine. |
| inverse-trigonometric-calculator | 8 | keep | Domain errors ([−1,1]) enforced; minor: tan⁻¹(10¹⁰) displays as exactly 90° after 6-dp rounding. |
| sine-rule-solver | 9 | keep | Ambiguous case returns both angles; impossible case (sin B = 2) rejected with a clear "no such triangle". |
| cosine-rule-solver | 9 | keep | Side and angle modes verified (5-3-4 → 90°); non-triangle sides rejected. |
| triangle-angle-finder | 8 | keep | Third angle + acute/right/obtuse classification correct; sums ≥ 180° rejected. |
| radian-degree-converter-maths | 8 | keep | Both directions exact; simple but correct with working. |
| bearing-calculator | 8 | keep | Back bearings and turns wrap correctly (350°+30° → 020°); out-of-range inputs normalised. |
| angle-of-elevation-calculator | 8 | keep | All three modes (angle/height/distance) correct; degenerate angles rejected. |
| prime-number-checker | 9 | keep | Correct incl. Carmichael 561 (factor 3 found) and 2³¹−1 prime in ~1 ms; explains the √n bound. |
| prime-factorisation-tool | 9 | keep | 360 = 2³×3²×5 and 2,147,483,646 factorised correctly and instantly. |
| hcf-and-lcm-calculator | 9 | keep | Full Euclid working shown step-by-step for (123456, 7890) → HCF 6. |
| divisibility-checker | 7 | fix | Correct for positives, but negative dividends use truncated remainder (−100 = 7×−14 + −2) instead of the school convention 0 ≤ r < divisor. |
| factorial-and-permutation-calculator | 9 | keep | BigInt-exact: 171! printed in full, 0! = 1, r > n rejected. |
| combination-ncr-calculator | 9 | keep | C(52,5) and C(100,50) exact as integer strings with cancellation working. |
| modular-arithmetic-tool | 7 | fix | (−3) mod 5 = 2 correct, but the tool is only a mod m despite the name promising "Remainder Theorem and Modular Arithmetic" — no powers, no inverses, no remainder-theorem mode. |
| digital-root-calculator | 8 | keep | Correct incl. 0 → 0; iteration steps shown. |
| perfect-number-checker | 9 | keep | 8128 and 28-class cases correct with full divisor list and abundant/deficient classification. |
| armstrong-number-checker | 9 | keep | 1634/9474 verified with digit-power working. |
| palindrome-number-checker | 8 | keep | Correct; negative input explained rather than crashing. |
| number-to-roman-maths-lab | 9 | keep | 3999 = MMMCMXCIX; range 1–3999 enforced with the reason stated. |
| fraction-simplifier | 9 | keep | Sign normalised correctly ((−6,−9) → 2/3); 0/5 handled; zero denominator rejected. |
| fraction-addition-calculator | 9 | keep | LCD method with working; ⅓ − ½ = −⅙ correct. |
| fraction-to-decimal-converter-maths | 9 | keep | Genuine long-division engine: 1/7 → 3.(142857)-class cycle detection, recurring cycle and percentage shown. Flagship-grade pedagogy. |
| mixed-number-converter | 9 | keep | Both directions correct incl. negatives, with the sign convention explained in the steps. |
| ratio-simplifier | 6 | fix | Whole numbers only — the common school case 1.5 : 3 throws "must be a whole number" instead of giving 1 : 2. |
| ratio-split-calculator | 9 | keep | Shows rounded shares AND exact fractions (10 in 1:1:1 → 3.33 each, "exactly 10/3") — exemplary rounding honesty. |
| proportion-solver | 9 | keep | Solves any one missing value with cross-multiplication working. |
| percentage-change-maths-lab | 9 | keep | −20% case correct; change-from-0 rejected as undefined with the reason. |
| mean-median-mode-calculator | 9 | keep | Bimodal and no-mode cases handled in words; accepts arrays or comma text. |
| range-and-quartile-calculator | 9 | keep | Quartile method is named in the output ("median-of-halves, exclusive method") and applied consistently for even/odd n. |
| probability-calculator | 9 | keep | Fraction reduced, percentage shown; favourable > total rejected. |
| dice-probability-calculator | 9 | keep | Enumerates the actual pairs; sum 7 → 6/36 = 1/6. |
| coin-toss-probability-calculator | 9 | keep | Exact binomial: C(10,3)/1024 = 15/128 = 11.72%. |
| normal-distribution-calculator | 7 | keep | Φ values correct (z=−1 → 0.158655), but only one value at a time — no P(a < X < b), no inverse/percentile lookup. Solid but thin vs flagship. |
| z-score-calculator | 8 | keep | Correct with plain-English interpretation of the result. |
| correlation-coefficient-calculator | 9 | keep | r and r² correct incl. perfect negative; zero-variance list rejected with explanation. |
| matrix-addition-calculator | 8 | keep | Entry-by-entry working for every cell; size mismatch error states both shapes. (Addition only — no subtraction mode.) |
| matrix-multiplication-calculator | 9 | keep | Non-square 2×3 · 3×2 verified; incompatibility error explains the inner-dimension rule. |
| matrix-determinant-calculator | 7 | fix | 2×2/3×3 values verified, but 1×1 and 4×4 are refused — a determinant tool that cannot do det [[7]] or a 4×4 is below flagship. Limit is disclosed in the error. |
| matrix-inverse-calculator | 7 | fix | 2×2 and 3×3 inverses verified exactly (incl. the [[1,2,3],[0,1,4],[5,6,0]] → −24… case); singular rejected. Same 2×2/3×3 ceiling as determinant. |
| vector-magnitude-calculator | 6 | fix | Throws on the zero vector ("no unit vector") — but the magnitude of (0,0) is 0, a legitimate answer this tool refuses to give. |
| dot-product-calculator | 8 | keep | Correct incl. mixed-sign vectors; dimension mismatch explained. No angle-between-vectors mode. |
| straight-line-equation-finder | 9 | keep | Vertical (x = 2) and horizontal (y = 3) lines both handled as equations, not crashes. |
| gradient-and-midpoint-calculator | 9 | keep | Vertical and same-point cases return gradient = null with an explanation, plus midpoint and distance. |
| function-graph-plotter | 2 | rebuild | **Broken on its own default expression** — see deep dive D1. Parser is good; the evaluator closure bug kills any 3-term expression. |

**Maths average: 8.31** (algebra 8.50 · geometry 8.29 · trig 8.38 · number theory 8.50 · fractions 8.63 · statistics 8.63 · matrices/vectors 7.88 · graph plotter 2.00)

## 2. Full score table — Science (55)

| id | score | verdict | one-line reason |
|---|---|---|---|
| speed-velocity-acceleration-calculator | 8 | keep | All four SUVAT-lite modes verified (s=ut+½at² = 39 case exact); negative distance rejected. |
| newton-second-law-calculator | 8 | keep | Solves for any of F/m/a from an object input; correct rearrangement working. |
| kinetic-energy-calculator | 8 | keep | KE and v = √(2KE/m) modes both verified. |
| potential-energy-calculator | 8 | keep | mgh with g = 9.81 stated in the working; no custom-g option. |
| momentum-calculator | 8 | keep | p = mv and rearrangements correct. |
| force-and-friction-calculator | 9 | keep | Uses g = 9.81, computes normal force and max friction (μ=0.5, m=10 → 49.05 N), and honestly declines a moves/doesn't-move verdict when no applied force is given. |
| projectile-motion-calculator | 9 | keep | Range 35.311943 m, height 5.09684 m, time 2.038736 s for 20 m/s @ 30° — all exact at g = 9.81, stated in step 1. |
| pendulum-period-calculator | 9 | keep | T = 2π√(L/g) verified (L=1 → 2.006067 s); inverse mode and frequency included; g overridable. |
| work-and-power-calculator | 8 | keep | W = Fd and P = W/t correct; time = 0 rejected with the divide-by-zero reason. Assumes force along motion — stated in the UI note. |
| pressure-calculator | 8 | keep | Solve-any-of-three correct; units explained. |
| ohm-law-calculator | 9 | keep | Solve-one-blank design with a self-check step ("Check: I × R = …"); giving all three or two blanks is rejected with guidance. |
| electrical-power-calculator | 9 | keep | Derives R and cross-checks P = I²R and P = V²/R — flagship-style verification inside the answer. |
| series-resistance-calculator | 8 | keep | Correct addition with working; simple by nature. |
| parallel-resistance-calculator | 9 | keep | Reciprocal working shown plus the "smaller than the smallest resistor" sanity note; 0 Ω rejected. |
| wave-speed-calculator | 8 | keep | v = fλ solve-any correct. |
| frequency-and-wavelength-calculator | 8 | keep | Uses c = 3×10⁸ m/s and *says so* ("the school value"); period included. |
| lens-equation-calculator | 7 | fix | Equation and virtual-image cases correct, but magnification uses m = v/u with no sign for an inverted real image — see deep dive D8. |
| mirror-equation-calculator | 6 | fix | Numbers correct, but the working text copied from the lens tool says a real image "forms on the opposite side" — false for a mirror. See D7. |
| refractive-index-calculator | 9 | keep | n = c/v with c stated; Snell mode handles total internal reflection properly, including computing the critical angle (41.81°). |
| sound-intensity-level-calculator | 9 | keep | β = 10 log₁₀(I/I₀) with I₀ = 10⁻¹² W/m² stated; both directions verified (10⁻⁶ W/m² ↔ 60 dB). |
| mole-calculator | 9 | keep | Mass/particles/gas-volume modes correct; 22.4 L/mol explicitly labelled "school convention (0 °C, 1 atm)". |
| molar-mass-calculator | 9 | keep | Verified against IUPAC: H₂O 18.015, Ca(OH)₂ 74.092, C₆H₁₂O₆ 180.156, Fe₂(SO₄)₃ 399.858; nested brackets parsed; bad symbols rejected by name. |
| concentration-and-molarity-calculator | 9 | keep | Solve mode and from-mass mode both correct with two-step working. |
| dilution-calculator | 8 | keep | M₁V₁ = M₂V₂ solve-any correct (2 M, 50 → 0.5 M gives V₂ = 200). |
| ph-calculator | 9 | keep | All three modes correct; from-OH mode states "At 25 °C, pH + pOH = 14" instead of smuggling the assumption. |
| ideal-gas-law-calculator | 8 | keep | R = 0.0821 L·atm/(mol·K) stated and used consistently (1 mol, 273.15 K, 1 atm → 22.426 L); Kelvin warning in the working. Single unit system only. |
| percentage-composition-calculator | 9 | keep | H₂O → H 11.19% / O 88.81% with per-element working. |
| empirical-formula-calculator | 9 | keep | Handles the ×2 ratio-rescue correctly (Fe 69.9% / O 30.1% → Fe₂O₃; ethanol percentages → C₂H₆O) and rejects percentages summing to 120. |
| atom-and-electron-counter | 6 | fix | Neutral species are perfect (H₂SO₄ → 50 protons/50 electrons), but ions — the main reason to count electrons — are rejected. See D6. |
| oxidation-number-calculator | 6 | fix | Impressively handles peroxide (−1) and OF₂ (+2) exceptions, but cannot accept any charged species (NH₄⁺, SO₄²⁻). See D5. |
| periodic-table-explorer | 8 | keep | All 118 elements; every spot-checked mass matches IUPAC abridged (Fe 55.845, Au 196.96657, U 238.02891, Cl 35.45…); isotope-mass elements flagged as such. Lookup-only depth. |
| element-quick-facts-finder | 8 | keep | Same verified data; neutron count explicitly labelled an approximation from the most common isotope. |
| chemical-equation-balancer | 10 | keep | Exact-fraction solving balances hard redox (2KMnO₄ + 16HCl → 2KCl + 2MnCl₂ + 8H₂O + 5Cl₂; 4FeS₂ + 11O₂ → 2Fe₂O₃ + 8SO₂), verifies every element afterwards, and refuses unbalanceable input with the reason. Flagship class. |
| stoichiometry-calculator | 7 | fix | Arithmetic correct, but never checks the equation is balanced while its steps assert "From the balanced equation…". See D9. |
| limiting-reagent-finder | 7 | fix | Extent/leftover/produced all correct on balanced input; same unverified-balance flaw as stoichiometry. See D9. |
| percentage-yield-calculator | 9 | keep | Correct, and a >100% yield triggers an explanation (wet/impure product) instead of a bare number. |
| half-life-calculator | 9 | keep | Remaining, λ = ln2/t½ and age modes all verified. |
| bond-type-predictor | 8 | keep | Pauling values correct (Na 0.93, Cl 3.16, O 3.44); thresholds (0.5 / 1.7) stated in every answer, so the convention is auditable. |
| punnett-square-generator | 9 | keep | Monohybrid 1:2:1 and dihybrid grids both correct; gamete construction explained; mismatched allele pairs rejected. |
| dna-base-complement-finder | 9 | keep | Complement, reverse complement, base counts and GC% all correct; U in DNA rejected with the reason. |
| codon-table-lookup | 9 | keep | AUG = Met/start, UAA = stop verified; DNA input (T) transparently converted to mRNA with a step saying so. |
| bmi-for-children-and-teens-calculator | 5 | fix | Correct LMS *method* and an honest disclaimer, but the abridged LMS values deviate from CDC enough to flip categories near the 95th percentile. See D2. |
| heart-rate-zone-calculator-science | 8 | keep | 220 − age and Karvonen both correct; the ±10 bpm crudeness of 220 − age is stated in the UI note. |
| population-growth-calculator | 8 | keep | Continuous e^(rt) model used and named in the working; doubling time consistent with the same model; logistic caveat in the UI note. |
| carbon-footprint-estimator-student | 7 | keep | Factors (India grid 0.82 kg/kWh, car 0.19, bus 0.10, flight 0.15 kg/passenger-km) are printed on the page and arithmetic verified; bus factor is at the high end of DEFRA-style ranges and there is no heating/diet scope — acceptable for a labelled student estimator. |
| water-cycle-diagram-label-maker | 7 | keep | Six stages (evaporation, transpiration, condensation, precipitation, runoff, collection) all scientifically correct with a printable worksheet + answer key; it is a worksheet, not a calculator — honestly presented as one. |
| rock-cycle-quiz-maker | 7 | keep | All 8 quiz answers independently verified correct (marble ← limestone, slate metamorphic, etc.); only 8 questions, so depth is thin. |
| latitude-longitude-converter-geography | 9 | keep | DMS ↔ decimal round-trips exactly (51.5074 ↔ 51° 30′ 26.64″ N); hemisphere and ±90°/±180° validation correct. |
| photosynthesis-equation-explorer | 9 | keep | Mole scaling with masses and a full atom-balance check (C/H/O in = out) displayed. |
| scientific-notation-converter | 9 | keep | Both directions correct incl. negative exponents; accepts e-notation and ×10^ forms. |
| significant-figures-counter | 9 | keep | Rules stated up front; the ambiguous 1000 case is answered (1 sf) *with the convention explained*, and round-to mode warns when 999 → "1000" hides its own precision. |
| si-prefix-converter | 8 | keep | Symbol-based (k, M, µ, n…) conversions correct with power-of-ten working; symbol-only input is a minor UX narrowing, explained in its error. |
| density-calculator-science | 8 | keep | Solve-any-of-three correct and adds the g/cm³ → kg/m³ SI conversion unprompted. |
| temperature-conversion-science-lab | 9 | keep | All scale pairs correct; below-absolute-zero input rejected with the physical reason. |
| energy-unit-converter-science | 7 | fix | Results correct (1 kWh = 3.6×10⁶ J, 1 cal = 4.184 J), but the working leaks raw floating point: "100 cal = 418.40000000000003 J". See D10. |

**Science average: 8.18** (mechanics 8.30 · electricity & optics 8.20 · chemistry core 8.20 · reactions & data 8.25 · biology 7.91 · units 8.33)

---

## 3. Deep dives — every tool scored ≤ 6, or verdicted fix / rebuild / remove

### D1. function-graph-plotter — 2/10, REBUILD (the one true slop in this slice)
**Defect (numeric evidence):** The page's own default first function is `x^2 - 3x + 2`. Exercising the registered logic:
- `evaluate("1+2+3", x)` → **throws "Maximum call stack size exceeded"** (should be 6)
- `evaluate("x^2 - 3x + 2", 3)` → **throws** (should be 2)
- `evaluate("x-3-2", 3)` → **throws** (should be −2)
- `evaluate("2*x-3+1", 3)` → **throws** (should be 4)
- Single-operation expressions work: `x^2` = 9, `3x` = 9, `2(x+1)` = 8, `sin(x)+x^2` works — which is exactly how this survived smoke testing.
- Confirmed in a real jsdom page render: the plotter loads displaying **"⚠ f1: Maximum call stack size exceeded"** before the user types anything.

**Root cause (in `js/tools-b15-text.js`, `compileExpr`/`parseExpr`):** the additive loop builds closures over `var` variables declared inside the loop:
```js
var op = next().t, right = parseTerm(), l = left;
left = op === "+" ? function (x) { return l(x) + right(x); } : ...
```
`l` and `right` are function-scoped (`var`), so on the second iteration `l = left` **rebinds the variable the first closure reads** — the first closure now calls itself forever. Any expression with ≥ 2 additive terms (or ≥ 2 multiplicative factors via the same pattern in `parseTerm`) self-recurses.
**Fix (no re-investigation needed):** in `parseExpr` and `parseTerm`, capture per-iteration copies — declare the loop body with `const`/`let` (block-scoped) or wrap closure creation in a helper `function makeBin(op, l, r) { return function (x) { return op === "+" ? l(x) + r(x) : l(x) - r(x); }; }`. Then add regression cases `1+2+3`, `x^2-3x+2`, `2*x*3` to the smoke assertions. The parser underneath (precedence, implicit multiplication, −x² = −(x²), discontinuity segmentation in `sampleSegments`) is genuinely good — this is a one-bug rebuild of the evaluator wiring, not a rewrite.

### D2. bmi-for-children-and-teens-calculator — 5/10, FIX (flag re-verified: the concern is real)
**What is right:** the LMS formula z = ((BMI/M)^L − 1)/(L·S), the Φ(z) percentile (Abramowitz–Stegun erf), the CDC category cut-offs (5/85/95), the 2–19 age gate, and the disclaimer — the page states percentiles are "approximate, from abridged CDC growth-chart values — for school projects and learning, not a medical assessment", and every answer names the whole-year row used ("no interpolation — a stated simplification"). That honesty is why this is 5 and not 3.
**What is wrong (numeric evidence):** the abridged table's L (and S) values deviate materially from the CDC bmiagerev LMS parameters, worst for boys around age 10–12 where the real L plunges but the tool's table plateaus:
- Boy, age 10 — tool row: **L = −2.15, M = 16.60, S = 0.113**. Real CDC row (120.5 months): **L = −2.7656, M = 16.6461, S = 0.1201**.
- Consequence 1: boy age 10, BMI 17.9 → tool percentile **73.1**; CDC method **70.2** (z = 0.53). ~3 percentile points of drift in mid-range.
- Consequence 2 (category flip): boy age 10, BMI 21.5 → tool z = 1.756 → **96.0th percentile → "Obese"**. Real CDC: z = 1.528 → **93.7th percentile → "Overweight"**. The tool's implied 95th-percentile BMI at this age is 21.05 vs the real 22.16 — over a full BMI unit low, so a band of genuinely "overweight" boys is labelled obese.
- M values are close to CDC throughout (e.g. boy 5: 15.30 ✓, boy 10: 16.60 vs 16.646); the fabrication is concentrated in L (tool range −1.35…−2.16 vs real ≈ −1.8…−2.9 for boys) and, secondarily, S.
**Fix:** replace the 36-row whole-year table with the real CDC bmiagerev LMS values (public-domain CSV, 219 rows per sex by half-month) with linear interpolation on age in months — the same data structure, ~440 rows. If file size is a hard constraint, the minimum honest fix is correcting L and S per whole year from the CDC file (boy 10 → −2.77/0.120, etc.) and keeping the existing disclaimer. Also add the CDC extended-BMI handling or an explicit "percentiles above the 95th are compressed by the LMS method" note, since LMS z is capped and the tool currently prints percentiles like 99.906 without that caveat.

### D3. vector-magnitude-calculator — 6/10, FIX
**Evidence:** `logic([0, 0])` → throws "The zero vector has no direction, so it has no unit vector." But this tool's headline job is magnitude: |0| = 0 is a valid, common textbook answer. The logic conflates the magnitude result with the unit-vector extra and refuses the whole question.
**Fix:** return `{ magnitude: 0, unit: null }` with a step "Magnitude = 0. A zero vector has no direction, so there is no unit vector." Reserve the throw for wrong component counts (already handled).

### D4. ratio-simplifier — 6/10, FIX
**Evidence:** `logic([1.5, 3])` → throws "Part 1 must be a whole number." Decimal ratios (1.5 : 3, 0.5 : 2.5, ₹-and-paise style school problems) are routine; flagship ratio tools scale decimals to integers first.
**Fix:** accept finite decimals; multiply all parts by 10^k (k = max decimal places, cap k at 6) to integers, then run the existing HCF reduction, showing the scaling step ("× 10 → 15 : 30, HCF 15 → 1 : 2").

### D5. oxidation-number-calculator — 6/10, FIX
**Evidence:** `logic("NH4+", "N")` → throws "'＋' is not allowed in a chemical formula"; `logic("SO4^2-", "S")` → throws on "^". Yet the tool's own first step says oxidation numbers "add up to its overall charge (0 here)" — charge is hardcoded to 0, so the single most common school use case (polyatomic ions: find S in SO₄²⁻ = +6, N in NH₄⁺ = −3) is impossible, and the error message falsely implies ions aren't formulas. (Credit where due: neutral-species work is excellent — H₂O₂ oxygen correctly −1 via an explicit peroxide exception, OF₂ oxygen correctly +2, Fe₂O₃ Fe = +3.)
**Fix:** extend the shared formula parser to accept a trailing charge token (`+`, `-`, `2+`, `^2-` styles), pass the charge into the sum equation ("…add up to its overall charge (−2 here)"), and update the error copy. The parser is shared with the atom counter (D6), so one fix serves both.

### D6. atom-and-electron-counter — 6/10, FIX
**Evidence:** `logic("Fe3+")`, `logic("SO4^2-")`, `logic("NH4+")` all throw on the charge characters. For neutral species the tool is exact (H₂SO₄ → 7 atoms, 50 protons, 50 electrons; Fe → 26/26). But electron counting only becomes *interesting* for ions (Fe³⁺ has 23 electrons, SO₄²⁻ has 50 + 2 = 52) — the tool named "Atom **and Electron** Counter" refuses precisely those inputs.
**Fix:** same parser extension as D5; electrons = protons − charge (charge signed), with a step showing the adjustment ("2− charge means 2 extra electrons: 50 + 2 = 52").

### D7. mirror-equation-calculator — 6/10, FIX
**Evidence:** `solve({f: 10, u: 30, v: null})` returns the right numbers (v = 15) but its step text — copied verbatim from the lens tool — reads "v is positive, so the image is real (it forms on the **opposite side** / on a screen)". For a mirror a real image forms **in front of the mirror, on the same side as the object**; "opposite side" is physically wrong and will teach a wrong fact. The lens tool's identical sentence is fine for lenses.
**Fix:** give the mirror logic its own final step: "v is positive, so the image is real — it forms in front of the mirror, on the same side as the object, and can be caught on a screen." (The `imageNature: "real and inverted"` field is already correct.)

### D8. lens-equation-calculator — 7/10, FIX
**Evidence:** for f = 10, u = 30 the tool returns v = 15 with "Magnification m = v ÷ u = 0.5" and image type "real". Under the Cartesian convention used by NCERT/CBSE (the obvious audience for a real-is-positive *labelled* tool — and the tool does state its convention), a convex-lens real image is inverted with **m = −v/u = −0.5**; the tool's unsigned 0.5 paired with no mention of inversion in the lens output (the mirror tool does say "real and inverted") invites students to write the wrong sign in exams.
**Fix:** either (a) report magnification as −v/u with a step "negative because the image is inverted", or (b) keep |m| but label it "Magnification (size ratio) = 0.5×, image inverted" whenever v > 0. Option (a) matches the syllabus; do the same in the mirror tool for consistency.

### D9. stoichiometry-calculator & limiting-reagent-finder — 7/10, FIX (both)
**Evidence:** `stoichiometry.moles("H2 + O2 -> H2O", "H2", 1, "H2O")` happily returns 1 mol with step 1: "**From the balanced equation**, the mole ratio is H2 : H2O = 1 : 1" — the equation given is *not* balanced, and nothing checks it. `limiting-reagent-finder` on the same unbalanced equation returns a full limiting/extent/leftover analysis built on the wrong coefficients. The UI notes do say "The equation must already be balanced", which is why this is 7 and not lower — but the *working itself* asserts a false premise, and the site already owns a proven balancer (10/10 above) whose balance-check can be reused.
**Fix:** before computing, run the balancer's element-count check on the parsed equation; if unbalanced, either auto-balance and say so ("Equation balanced first: 2H₂ + O₂ → 2H₂O") or throw "This equation is not balanced — H: 2 left, 2 right; O: 2 left, 1 right. Balance it first (try the Chemical Equation Balancer)." Change step 1's wording to match whichever path is taken.

### D10. energy-unit-converter-science — 7/10, FIX
**Evidence:** `convert(100, "cal", "J")` result is correct (418.4 J) but the displayed working reads "100 cal = **418.40000000000003** J" — the intermediate is formatted with raw JS number stringification while every other tool in this slice rounds intermediates to 6 dp via its `fmt` helper. Pure copy/pedagogy blemish, but it is exactly the kind of unpolished output that reads as slop next to Wolfram-class tools.
**Fix:** pass intermediates through the same `fmt()` used elsewhere in tools-b8-units.js before interpolating into steps.

### D11. simultaneous-equations-two-variable (7) & simultaneous-equations-three-variable (7) — FIX
**Evidence:** two-variable `(1, 1, 5, 2, 2, 10)` — the *same line twice*, infinitely many solutions — returns `note: "no unique solution"` with steps "the two lines are parallel or the same line". Three-variable with D = Dx = Dy = Dz = 0 (dependent system) likewise reports only "no unique solution". A student asked "does this system have no solution or infinitely many?" gets a non-answer from a tool whose whole promise is showing the working.
**Fix:** when D = 0, compare the determinant ratios: if Dx = Dy = Dz = 0 (3-var) / the rows are proportional including constants (2-var), report "infinitely many solutions — the equations describe the same line/plane"; otherwise "no solution — parallel lines / inconsistent planes". The determinants are already computed; this is a branch and two sentences.

### D12. divisibility-checker — 7/10, FIX
**Evidence:** `logic(-100, 7)` → quotient −14, remainder **−2**, step "−100 = 7 × −14 + −2". Arithmetically consistent (truncated division), but school mathematics (and the tool's own audience) defines the remainder as 0 ≤ r < divisor: −100 = 7 × (−15) + **5**. The digit-rule content for positive numbers is correct.
**Fix:** use floor division for the quotient/remainder pair when the dividend is negative (q = Math.floor(n/d) for d > 0), so the identity shown always has a non-negative remainder; or explicitly label the truncated convention. Floor division is the one-line correct choice here.

### D13. modular-arithmetic-tool — 7/10, FIX
**Evidence:** the logic is a single a mod m (verified: (−3, 5) → 2, with quotient/remainder working). The catalogue name is "Remainder Theorem and Modular Arithmetic Tool" — there is no remainder-theorem (polynomial) mode, no modular addition/multiplication tables, no power mod, no inverse. What exists is correct; the name promises roughly three tools and delivers one.
**Fix (either):** rename to "Modular Arithmetic (a mod m) Calculator", or add the two cheap modes the name implies: aᵏ mod m (repeated squaring, steps shown) and modular inverse via extended Euclid (the HCF tool already implements Euclid steps to crib from).

### D14. matrix-determinant-calculator (7) & matrix-inverse-calculator (7) — FIX
**Evidence:** both refuse anything outside 2×2/3×3 with an honest message ("This tool covers 2×2 and 3×3 matrices only (the school and college sizes) — this matrix is 1×1."). Within that range everything verified exactly, including a 3×3 inverse with integer entries. But det [[7]] = 7 and a 4×4 diagonal determinant are undergraduate-routine, and Omni/Wolfram-class tools take any n.
**Fix:** implement cofactor expansion (determinant) and Gauss–Jordan (inverse) generically for n ≤ 5 with the same step narration; keep the friendly size error above 5. The 2×2/3×3 fast paths and their steps can stay as-is.

---

## 4. Category averages & 10 worst

| Category slice | Average |
|---|---|
| Maths — fractions & ratio | 8.63 |
| Maths — statistics & probability | 8.63 |
| Maths — algebra | 8.50 |
| Maths — number theory | 8.50 |
| Maths — trigonometry | 8.38 |
| Maths — geometry | 8.29 |
| Maths — matrices & vectors | 7.88 |
| Maths — graph plotter | 2.00 |
| **Maths overall (71)** | **8.31** |
| Science — units & notation | 8.33 |
| Science — mechanics | 8.30 |
| Science — reactions & element data | 8.25 |
| Science — electricity & optics | 8.20 |
| Science — chemistry core | 8.20 |
| Science — biology & earth | 7.91 |
| **Science overall (55)** | **8.18** |

**10 worst, ranked:**
1. **function-graph-plotter (2)** — crashes with "Maximum call stack size exceeded" on its own default expression `x^2 - 3x + 2`; any 3-term expression fails.
2. **bmi-for-children-and-teens-calculator (5)** — abridged CDC LMS L/S values wrong enough to flip Obese/Overweight at the boundary (boy, 10, BMI 21.5: tool 96.0th "Obese" vs CDC 93.7th "Overweight").
3. **vector-magnitude-calculator (6)** — refuses the zero vector instead of answering magnitude 0.
4. **ratio-simplifier (6)** — rejects decimal ratios like 1.5 : 3 outright.
5. **mirror-equation-calculator (6)** — working text claims a real mirror image forms "on the opposite side" — physically false copy.
6. **atom-and-electron-counter (6)** — cannot count electrons for ions, the main reason the tool exists.
7. **oxidation-number-calculator (6)** — rejects every charged species (NH₄⁺, SO₄²⁻) while claiming charge-based working.
8. **simultaneous-equations-two-variable (7)** — cannot tell "no solution" from "infinitely many".
9. **simultaneous-equations-three-variable (7)** — same lumping in 3D despite already computing Dx, Dy, Dz.
10. **divisibility-checker (7)** — negative dividends get a negative remainder, against the school convention the tool teaches.

## 5. Wrong formulas / constants — top-priority list

Only three items in 126 tools are actually *wrong* (as opposed to thin or limited):

1. **function-graph-plotter — broken evaluator** (not a formula error; a closure bug that makes most real expressions throw). Evidence in D1.
2. **bmi-for-children-and-teens-calculator — wrong LMS data.** Boy age-10 row L = −2.15 / S = 0.113 vs CDC L = −2.7656 / S = 0.1201; category flip demonstrated in D2. The *method* and disclaimer are right; the *table* is not.
3. **mirror-equation-calculator — wrong physical statement in the working** ("real image forms on the opposite side" — that is lens geometry, not mirror geometry). Numbers are right; the taught fact is wrong. D7.

**Explicitly checked and found CORRECT** (so nobody re-litigates these): all geometry/trig formulas incl. sector-segment at 360°; matrix determinant/inverse values (2×2, 3×3); BigInt factorial/nCr; quartile method (named, consistent); g = 9.81 in mechanics/friction/projectile/pendulum; c = 3×10⁸ (stated as school value) in wave/refractive tools; R = 0.0821 L·atm/(mol·K); 22.4 L/mol (labelled school convention); pH + pOH = 14 (labelled 25 °C); I₀ = 10⁻¹² W/m²; **all 118 periodic-table entries present and every spot-checked atomic mass matches IUPAC abridged values**; Pauling electronegativities (Na 0.93, Cl 3.16, H 2.20, O 3.44); molar masses of H₂O, Ca(OH)₂, glucose and Fe₂(SO₄)₃; balancer output on four equations incl. two hard redox systems; codon table (start/stop verified); CDC BMI category cut-offs and LMS formula structure.

## 6. Verdict counts

| Verdict | Maths | Science | Total |
|---|---|---|---|
| keep | 62 | 47 | 109 |
| fix | 8 | 8 | 16 |
| rebuild | 1 | 0 | 1 |
| remove | 0 | 0 | 0 |

Nothing in this slice deserves removal. Sixteen fixes are all small, localised, and specified above; one rebuild (graph plotter evaluator wiring) is a single-bug repair of an otherwise well-built parser. The owner's "cheap AI slop" charge does not survive contact with this slice's maths and chemistry core — but the graph plotter shipping broken on its own default input, and a children's health tool printing "Obese" where the CDC says "Overweight", are exactly the two exhibits that would make a reviewer believe it. Fix those two first.
