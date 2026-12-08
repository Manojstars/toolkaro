# Batch 8 (Science Lab) — shared build spec

You are building ONE module file for ToolKaro Batch 8 plus ONE catalogue fragment.
Study these existing files first to copy the patterns exactly:
- `js/core.js` — TK.register(id, renderFn, logic), TK.el, TK.esc, TK.calcTool, TK.textTool, TK.toast, TK.downloadText.
- `js/tools-b7-algebra.js` — the model module: IIFE, "use strict", pure logic object `F`, render functions with pre-filled worked-example defaults, live update on input, in-file helpers `statGrid`/`errHtml`/`working`/`bind`/`val`, logic passed as the 3rd argument to TK.register.
- `tools.json` — catalogue entry shape: {"id","name","cat","desc","kw"}.

## Hard rules
- ONLY create the two files assigned to you. Do NOT edit tools.json, build.mjs, tests, README or any other file.
- Plain JavaScript, no imports, no external libs. IIFE + "use strict". Original code and copy.
- Category for every tool in this batch: `"science"`.
- Every logic function is pure and deterministic, throws `new Error("plain-language message")` on invalid input (non-numeric, division by zero, negative absolute temperature, out-of-range) — never returns NaN/Infinity silently.
- Number formatting helper (define in your file): `fmt(n)` → if not finite, throw; round to 6 decimal places via parseFloat(n.toFixed(6)), return the number. Logic returns NUMBERS (rounded to 6dp where irrational) or the documented strings/objects, NOT formatted strings, except where the spec says a field is a string.
- Every logic result object includes `steps`: an array of human-readable working steps (strings) that show formula → substitution with units → result. The render must display the steps under a "Working" heading, plus the answer prominently (statGrid or equivalent).
- Renders: custom wrap like tools-b7-algebra.js (label.fld fields with the worked-example defaults from the spec, a `.tool-out` div, live update on "input"/"change", try/catch → errHtml). Pre-filled defaults MUST be the worked example given in the spec so the page opens already solved. For tools whose logic is an object of methods, the render uses a mode `<select>` (or clearly separated sections) — keep it simple and robust.
- Where the spec notes a scope limit or a constant, the render must show that note on the page (class "note"). Constants used (g, c, R, Nₐ, I₀, emission factors…) must be stated on the page.
- Fragment JSON: an array, in the order listed in your cluster section, of {"id","name","cat":"science","desc","kw"} — use the desc given in the spec verbatim; kw = space-separated search keywords (plain name words + common synonyms + formula words).
- Display names: where the plan name carries a suffix like "(Science)", the display name drops the suffix and the id keeps it (Batch 7 precedent). Your cluster section gives the exact id and display name for every tool — use them literally.

## Test contract
The parent will write tests against your logic using EXACTLY the signatures and return fields in your cluster section. Implement them literally — field names, types and rounding (6dp for irrational numbers) matter. If a spec example gives an expected value, your logic must reproduce it. Verify your logic yourself before finishing: stub `window`/`TK` minimally in node (TK = {register:(id,r,l)=>{TK.tools[id]={logic:l}}, el:()=>{throw 0}, esc:s=>s}), load your file, and run every expected value in your cluster section. Report any value you could not reproduce.

## Shared constants (use exactly these, state them on the page where relevant)
- g = 9.81 m/s² (Earth gravity, school value)
- c = 3 × 10⁸ m/s (speed of light in vacuum, school value) — waves/refraction tools
- Avogadro constant Nₐ = 6.022 × 10²³ /mol
- Molar gas volume at STP (0 °C, 1 atm) = 22.4 L/mol (school convention)
- Ideal gas constant R = 0.0821 L·atm/(mol·K) (NCERT school value)
- Reference sound intensity I₀ = 1 × 10⁻¹² W/m²
- 1 cal = 4.184 J exactly; 1 kWh = 3.6 × 10⁶ J; 1 eV = 1.602176634 × 10⁻¹⁹ J (exact SI)

## Shared atomic masses (standard atomic weights, IUPAC abridged — chemistry clusters use this table verbatim)
H 1.008, He 4.003, Li 6.94, Be 9.012, B 10.81, C 12.011, N 14.007, O 15.999, F 18.998, Ne 20.180, Na 22.990, Mg 24.305, Al 26.982, Si 28.085, P 30.974, S 32.06, Cl 35.45, Ar 39.948, K 39.098, Ca 40.078, Cr 51.996, Mn 54.938, Fe 55.845, Co 58.933, Ni 58.693, Cu 63.546, Zn 65.38, Br 79.904, Ag 107.87, I 126.90, Ba 137.33, Au 196.967, Hg 200.59, Pb 207.2

## Shared chemical formula parser (chemistry + reactions + photosynthesis tools need one)
Parse formulas like `H2O`, `Ca(OH)2`, `Fe2(SO4)3`, `C6H12O6`: element = [A-Z][a-z]?; optional count; parentheses groups with multiplier; nesting allowed. Return an object {elementSymbol: totalCount}. Throw a plain-language error on unbalanced parentheses, unknown characters, or an element symbol not in your mass table (for counting tools: not a real element — validate against the full 118-symbol list where the spec says so).

---

# Cluster A — Physics: mechanics (10 tools)
File: `js/tools-b8-mechanics.js` · Fragment: `plan-1000/frag-science-mechanics.json`
Most of these tools use the "solve for the missing one" pattern: the logic takes an object with exactly ONE of the fields null and returns all fields solved plus steps. The render shows one input per quantity (pre-filled with the worked example, the unknown left blank → blank means "solve for this"; render maps empty string to null). Throw if zero or ≥2 fields are null, or if a needed division is by zero.

1. **speed-velocity-acceleration-calculator** — "Speed Velocity Acceleration Calculator"
   desc: "Find speed, velocity, acceleration, final velocity or distance from the basic motion formulas, with every step of the working shown."
   Logic is an OBJECT with 4 methods, each returning {answer-field…, steps}:
   - `speed(distance, time)` → {speed, steps} — v = d ÷ t. Throw if time ≤ 0 or distance < 0. Test: speed(100, 20).speed === 5.
   - `acceleration(vInitial, vFinal, time)` → {acceleration, steps} — a = (v − u) ÷ t. Test: acceleration(0, 20, 4).acceleration === 5.
   - `finalVelocity(vInitial, acceleration, time)` → {finalVelocity, steps} — v = u + at. Test: finalVelocity(5, 2, 3).finalVelocity === 11.
   - `distanceTravelled(vInitial, acceleration, time)` → {distance, steps} — s = ut + ½at². Test: distanceTravelled(0, 10, 2).distance === 20.
   Render: mode select with the 4 modes; defaults = speed mode, 100 m, 20 s. Note on page: speed uses distance (always positive); velocity/acceleration can be negative when direction reverses; these formulas assume constant acceleration.

2. **newton-second-law-calculator** — "Newton Second Law Calculator"
   desc: "Use Newton's second law, F = m × a, to find force, mass or acceleration — enter any two and the third is worked out step by step."
   Logic: `solve({F, m, a})` (one null) → {F, m, a, steps}. Tests: solve({F:null,m:2,a:3}).F === 6; solve({F:10,m:2,a:null}).a === 5; solve({F:12,m:null,a:4}).m === 3. Defaults: m 2, a 3, F blank.

3. **kinetic-energy-calculator** — "Kinetic Energy Calculator"
   desc: "Calculate kinetic energy with KE = ½mv², or work backwards to mass or speed, with the substitution shown step by step."
   Logic: `solve({KE, m, v})` (one null) → {KE, m, v, steps}. v from KE: v = √(2KE÷m), throw if KE < 0. Tests: solve({KE:null,m:2,v:3}).KE === 9; solve({KE:100,m:2,v:null}).v === 10. Defaults: m 2, v 3, KE blank.

4. **potential-energy-calculator** — "Potential Energy Calculator"
   desc: "Calculate gravitational potential energy with PE = mgh using g = 9.81 m/s², or solve for mass or height, step by step."
   Logic: `solve({PE, m, h})` (one null) → {PE, m, h, steps}, g fixed 9.81 and stated in steps. Tests: solve({PE:null,m:2,h:10}).PE === 196.2; solve({PE:196.2,m:2,h:null}).h === 10. Defaults: m 2, h 10, PE blank.

5. **momentum-calculator** — "Momentum Calculator"
   desc: "Calculate momentum with p = m × v, or solve for mass or velocity, with units and working shown."
   Logic: `solve({p, m, v})` (one null) → {p, m, v, steps}. Test: solve({p:null,m:3,v:4}).p === 12. Defaults: m 3, v 4, p blank.

6. **force-and-friction-calculator** — "Force and Friction Calculator"
   desc: "Work out weight, normal force and friction (f = μN) on a flat surface, and whether a pushed object actually moves, step by step."
   Logic: `friction(mu, mass, appliedForce)` — appliedForce may be null. Returns {weight, normalForce, frictionForce, appliedForce, netForce, moves, steps}. Rules: weight = normalForce = m × 9.81 (flat horizontal surface — stated). frictionForce = μ × N is the MAXIMUM friction. If appliedForce is null: netForce null, moves null, steps end at friction force. If appliedForce ≤ frictionForce: actual friction matches the push, netForce = 0, moves = false. If appliedForce > frictionForce: friction = μN (same μ used for kinetic — stated simplification), netForce = appliedForce − frictionForce, moves = true. Throw if mu < 0 or mass ≤ 0. Tests: friction(0.5, 10, null) → weight 98.1, normalForce 98.1, frictionForce 49.05; friction(0.5, 10, 30).moves === false and netForce === 0; friction(0.5, 10, 100).netForce === 50.95 and moves === true. Defaults: μ 0.5, mass 10, applied 100.

7. **projectile-motion-calculator** — "Projectile Motion Calculator"
   desc: "Launch angle and speed in — range, maximum height and flight time out, from the projectile formulas with g = 9.81 m/s² and full working."
   Logic: `projectile(speed, angleDeg)` → {range, maxHeight, flightTime, vx, vy, steps}. Formulas: vx = u·cosθ, vy = u·sinθ, T = 2u·sinθ÷g, H = u²sin²θ÷(2g), R = u²sin(2θ)÷g. Throw if speed ≤ 0 or angle ≤ 0 or angle > 90. Note on page: launch and landing at the same height, no air resistance. Test: projectile(20, 45) → range 40.77472, maxHeight 10.19368, flightTime 2.883208, vx 14.142136, vy 14.142136. Defaults: 20 m/s, 45°.

8. **pendulum-period-calculator** — "Pendulum Period Calculator"
   desc: "Find a simple pendulum's period and frequency from its length with T = 2π√(L/g), or the length needed for a target period."
   Logic is an OBJECT: `period(length, g)` → {period, frequency, steps} (g defaults to 9.81 when omitted/null); `lengthForPeriod(period, g)` → {length, steps}. Throw if length ≤ 0 or period ≤ 0 or g ≤ 0. Note on page: small swings only (about 15° or less), string mass ignored. Tests: period(1).period === 2.006067, period(1).frequency === 0.498488; lengthForPeriod(2).length === 0.993961. Defaults: length 1 m.

9. **work-and-power-calculator** — "Work and Power Calculator"
   desc: "Calculate work done (W = F × d) and power (P = W ÷ t) from force, distance and time, with the working shown."
   Logic: `workPower(force, distance, time)` → {work, power, steps}. Throw if time ≤ 0 or any input < 0. Note: force is along the direction of movement. Test: workPower(10, 5, 2) → work 50, power 25. Defaults: 10 N, 5 m, 2 s.

10. **pressure-calculator** — "Pressure Calculator"
    desc: "Calculate pressure with P = F ÷ A, or solve for force or area, with pascals explained and the working shown step by step."
    Logic: `solve({P, F, A})` (one null) → {P, F, A, steps}. Test: solve({P:null,F:100,A:2}).P === 50. Defaults: F 100, A 2, P blank. (This is the physics formula tool; it is different from the unit converter elsewhere on the site — no note needed about that.)

---

# Cluster B — Physics: electricity, waves & light (10 tools)
File: `js/tools-b8-electricity.js` · Fragment: `plan-1000/frag-science-electricity.json`
Same solve-one-null pattern as Cluster A where stated.

1. **ohm-law-calculator** — "Ohm Law Calculator"
   desc: "Use Ohm's law, V = I × R, to find voltage, current or resistance — enter any two values and see the third worked out."
   Logic: `solve({V, I, R})` (one null) → {V, I, R, steps}. Tests: solve({V:null,I:2,R:5}).V === 10; solve({V:12,I:null,R:4}).I === 3; solve({V:12,I:3,R:null}).R === 4. Defaults: I 2, R 5, V blank.

2. **electrical-power-calculator** — "Electrical Power Calculator"
   desc: "Calculate electrical power with P = V × I, or solve for voltage or current, and see the equivalent I²R and V²/R forms."
   Logic: `solve({P, V, I})` (one null) → {P, V, I, steps} (steps also show P = I²R and P = V²/R equivalents when R can be derived: R = V÷I when both known). Test: solve({P:null,V:12,I:2}).P === 24. Defaults: V 12, I 2, P blank.

3. **series-resistance-calculator** — "Series Resistance Calculator"
   desc: "Add resistors in series: type the values and get the total resistance with the addition shown step by step."
   Logic: `series(resistors)` (array of ≥1 positive numbers) → {total, steps}. Throw on empty array or any value ≤ 0. Test: series([2,3,5]).total === 10. Render: one text field, values separated by commas/spaces; default "2, 3, 5".

4. **parallel-resistance-calculator** — "Parallel Resistance Calculator"
   desc: "Combine resistors in parallel with 1/R = 1/R₁ + 1/R₂ + …, worked through step by step including the reciprocals."
   Logic: `parallel(resistors)` → {total, reciprocalSum, steps}. Test: parallel([6,3]).total === 2; parallel([4,4]).total === 2. Default "6, 3".

5. **wave-speed-calculator** — "Wave Speed Calculator"
   desc: "Use v = f × λ to find wave speed, frequency or wavelength for any wave, with the substitution and units shown."
   Logic: `solve({v, f, lambda})` (one null) → {v, f, lambda, steps}. Test: solve({v:null,f:10,lambda:2}).v === 20. Defaults: f 10, λ 2, v blank.

6. **frequency-and-wavelength-calculator** — "Frequency and Wavelength Calculator"
   desc: "Convert between frequency and wavelength for light and other electromagnetic waves using c = 3 × 10⁸ m/s, with period included."
   Logic: `solve({f, lambda})` (one null) → {f, lambda, period, c: 300000000, steps} where period = 1÷f. Tests: solve({f:null,lambda:2}).f === 150000000; solve({f:100000000,lambda:null}).lambda === 3. Note on page: uses c = 3 × 10⁸ m/s (school value) and applies to electromagnetic waves in vacuum. Defaults: λ 2, f blank.

7. **lens-equation-calculator** — "Lens Equation Calculator"
   desc: "Solve the lens equation 1/f = 1/v + 1/u for focal length, object or image distance, with magnification and the real-is-positive convention explained."
   Logic: `solve({f, u, v})` (one null) → {f, u, v, magnification, imageType, steps}. magnification = v ÷ u (a NUMBER, fmt). imageType: "real" if v > 0 else "virtual" (string). Convention (stated on page): real-is-positive — distances to real images are positive; a negative v means a virtual image on the same side as the object. Throw if any given value is 0, or if solving needs 1/x where the result would divide by zero (e.g. u = f when solving for v → image at infinity: throw "The image forms at infinity — move the object away from the focal point."). Test: solve({f:10,u:30,v:null}) → v 15, magnification 0.5, imageType "real". Defaults: f 10, u 30, v blank.

8. **mirror-equation-calculator** — "Mirror Equation Calculator"
   desc: "Solve the mirror equation 1/f = 1/v + 1/u for curved mirrors, with magnification, image nature and the sign convention explained."
   Logic: `solve({f, u, v})` (one null) → {f, u, v, magnification, imageNature, steps}. Same real-is-positive convention as the lens tool (stated on page): concave mirror f positive, convex mirror f negative (virtual focus); magnification = v ÷ u; imageNature: "real and inverted" if v > 0, "virtual and upright" if v < 0 (string). Same infinity guard as lens. Test: solve({f:10,u:30,v:null}) → v 15, magnification 0.5, imageNature "real and inverted". Defaults: f 10, u 30, v blank.

9. **refractive-index-calculator** — "Refractive Index Calculator"
   desc: "Find refractive index from the speed of light in a material, the speed from an index, or bend light with Snell's law — including total internal reflection."
   Logic is an OBJECT:
   - `indexFromSpeed(speedInMaterial)` → {n, steps} — n = c ÷ v, c = 3e8. Throw if speed ≤ 0 or speed > c ("Nothing travels faster than light in vacuum…"). Test: indexFromSpeed(200000000).n === 1.5.
   - `speedFromIndex(n)` → {speed, steps}. Throw if n < 1. Test: speedFromIndex(1.5).speed === 200000000.
   - `snell(n1, n2, angle1Deg)` → {angle2, totalInternalReflection, steps} — sinθ₂ = sinθ₁ × n1 ÷ n2; if that exceeds 1 → {angle2: null, totalInternalReflection: true, steps explaining TIR and the critical angle}. Tests: snell(1, 1.5, 90).angle2 === 41.810315 with totalInternalReflection false; snell(1, 1.5, 60).angle2 === 35.26439; snell(1.5, 1, 60).totalInternalReflection === true and angle2 === null (sinθ₂ would be 1.299 — impossible, so the light reflects inside the material).
   Render: mode select (index from speed / speed from index / Snell's law). Defaults: speed mode, 2 × 10⁸ m/s (render the input as a plain number field with value 200000000).

10. **sound-intensity-level-calculator** — "Sound Intensity Level Calculator"
    desc: "Convert sound intensity to decibels with β = 10 log₁₀(I/I₀), or back from decibels to intensity, with I₀ = 10⁻¹² W/m² stated."
    Logic is an OBJECT: `level(intensity)` → {db, steps}; `intensity(db)` → {intensity, steps}. Throw if intensity ≤ 0. Tests: level(0.000001).db === 60; level(1e-12).db === 0; intensity(120).intensity === 1. Defaults: intensity 0.000001.

---

# Cluster C — Chemistry: moles, solutions & gases (10 tools)
File: `js/tools-b8-chemistry.js` · Fragment: `plan-1000/frag-science-chemistry.json`
Use the shared atomic-mass table and formula parser from the spec header. Embed both in this file.

1. **mole-calculator** — "Mole Calculator"
   desc: "Convert between mass and moles, count particles with Avogadro's constant, or find moles in a gas volume at STP — each route worked step by step."
   Logic is an OBJECT:
   - `fromMass(mass, molarMass)` → {moles, steps}. Test: fromMass(36, 18).moles === 2.
   - `fromParticles(particles)` → {moles, steps} — moles = particles ÷ 6.022e23. Test: fromParticles(1.2044e24).moles === 2.
   - `fromGasVolume(litres)` → {moles, steps} — moles = litres ÷ 22.4 (STP school convention, stated). Test: fromGasVolume(44.8).moles === 2.
   Throw on any input ≤ 0. Render: mode select; defaults mass mode 36 g, 18 g/mol.

2. **molar-mass-calculator** — "Molar Mass Calculator"
   desc: "Type a formula like Ca(OH)2 and get its molar mass, element by element, using standard atomic weights — brackets and multiples handled."
   Logic: `molarMass(formula)` → {molarMass, breakdown, steps} where breakdown is an array of {element, count, atomicMass, contribution} in order of first appearance. Tests: molarMass("H2O").molarMass === 18.015; molarMass("CO2").molarMass === 44.009; molarMass("Ca(OH)2").molarMass === 74.092. Default formula: H2O.

3. **concentration-and-molarity-calculator** — "Concentration and Molarity Calculator"
   desc: "Work with molarity M = moles ÷ litres: solve for any one of molarity, moles or volume, or start from a mass and molar mass."
   Logic is an OBJECT:
   - `solve(molarity, moles, volumeL)` — exactly one argument null → {molarity, moles, volumeL, steps}. Tests: solve(null, 0.5, 0.25).molarity === 2; solve(2, null, 0.25).moles === 0.5.
   - `fromMass(mass, molarMass, volumeL)` → {moles, molarity, steps}. Test: fromMass(9, 18, 0.25) → moles 0.5, molarity 2.
   Throw on non-positive volume/molar mass or negative amounts. Render defaults: solve mode, moles 0.5, volume 0.25, molarity blank. Note: volume must be in litres (1 L = 1000 cm³).

4. **dilution-calculator** — "Dilution Calculator"
   desc: "Dilute a stock solution with M₁V₁ = M₂V₂: leave one value blank and it is solved for you, with the working shown."
   Logic: `dilution(M1, V1, M2, V2)` — exactly one null → {M1, V1, M2, V2, missing, steps} where missing is the string name of the solved field ("M1"|"V1"|"M2"|"V2"). Test: dilution(2, 50, 0.5, null) → V2 200, missing "V2". Throw if zero/≥2 nulls or any given value ≤ 0. Defaults: M1 2, V1 50, M2 0.5, V2 blank.

5. **ph-calculator** — "pH Calculator"
   desc: "Find pH from hydrogen-ion concentration, from hydroxide concentration via pOH, or turn a pH back into a concentration — with the acid/alkali verdict."
   Logic is an OBJECT:
   - `fromH(h)` → {pH, type, steps} — pH = −log₁₀[H⁺]; type: "acidic" if pH < 7, "neutral" if exactly 7 (within 1e-9), "alkaline" if > 7. Tests: fromH(0.001).pH === 3, type "acidic"; fromH(0.01).pH === 2.
   - `fromOH(oh)` → {pOH, pH, type, steps} — pOH = −log₁₀[OH⁻], pH = 14 − pOH (at 25 °C — stated). Test: fromOH(0.0001) → pOH 4, pH 10, type "alkaline".
   - `hFromPH(pH)` → {h, steps} — h = 10^(−pH). Test: hFromPH(7).h === 1e-7 (compare with tolerance: fmt gives 1e-7 exactly? 10^-7 in floating point is 1.0000000000000001e-7 — fmt rounds to 6dp → parseFloat((1e-7).toFixed(6)) = 0. CAREFUL: fmt must not destroy tiny/huge numbers. For this tool return h as the raw number 10^(−pH) WITHOUT fmt (document: h is returned unrounded); the test compares Math.abs(h − 1e-7) < 1e-15. In steps, write concentrations in ×10ⁿ form.
   Throw if a concentration ≤ 0. Note on page: pH + pOH = 14 at 25 °C; strong acid/base assumed fully dissociated. Render defaults: fromH mode, 0.001 mol/L.

6. **ideal-gas-law-calculator** — "Ideal Gas Law Calculator"
   desc: "Solve PV = nRT for pressure, volume, moles or temperature with R = 0.0821 L·atm/(mol·K), leaving one value blank to solve for it."
   Logic: `solve({P, V, n, T})` — exactly one null → {P, V, n, T, steps}. Tests: solve({P:1,V:null,n:2,T:300}).V === 49.26; solve({P:2,V:24.63,n:1,T:null}).T === 600. Throw if any given value ≤ 0 (temperature must be kelvin — a step/note reminds users to add 273.15 to °C). Note on page: ideal-gas assumptions (point particles, no intermolecular forces) — real gases differ at high pressure/low temperature. Defaults: P 1, n 2, T 300, V blank.

7. **percentage-composition-calculator** — "Percentage Composition Calculator"
   desc: "Break a formula down by mass: each element's percentage of the total molar mass, worked element by element."
   Logic: `percentComposition(formula)` → {molarMass, elements, steps} where elements is an array of {element, count, mass, percent} (percent fmt'd 6dp). Test: percentComposition("H2O") → molarMass 18.015; H entry percent 11.190674; O entry percent 88.809326. Default: H2O.

8. **empirical-formula-calculator** — "Empirical Formula Calculator"
   desc: "Turn percentage composition into an empirical formula: percentages become moles, moles become the simplest whole-number ratio."
   Logic: `empirical(percentages)` — object {elementSymbol: percent} → {formula, moles, ratios, steps} where moles is {element: fmt'd moles per 100 g}, ratios is {element: integer ratio}, formula is the empirical formula string with elements in the input's order (numbers as plain digits, 1 omitted). Algorithm: moles = pct ÷ atomic mass; divide all by the smallest; find the smallest multiplier m in 1..6 making every ratio×m within 0.12 of a whole number; ratios = round(ratio×m). Throw if any percent ≤ 0 or > 100, if the percents sum outside 99–101, or if no multiplier works ("These percentages do not give a simple ratio — check the numbers."). Tests: empirical({C:40, H:6.67, O:53.33}).formula === "CH2O"; empirical({H:11.19, O:88.81}).formula === "H2O". Render: three pre-filled rows pattern — simpler: one text field "C 40, H 6.67, O 53.33" parsed by the render into the object; the LOGIC takes the object. Default text: "C 40, H 6.67, O 53.33".

9. **atom-and-electron-counter** — "Atom and Electron Counter"
   desc: "Count the atoms in any formula, element by element, plus the total protons and electrons in the neutral species."
   Logic: `count(formula)` → {counts, totalAtoms, totalProtons, totalElectrons, steps}. counts = parser output; totalProtons = Σ count × atomic number; totalElectrons = totalProtons (neutral species — stated). Needs atomic NUMBERS for the elements in the shared mass table — embed a symbol→Z map for those elements. Tests: count("H2O") → totalAtoms 3, totalElectrons 10; count("Ca(OH)2") → totalAtoms 5, totalElectrons 38. Default: H2O.

10. **oxidation-number-calculator** — "Oxidation Number Calculator"
    desc: "Find an element's oxidation number in a compound from the standard rules — fixed values for H, O, halogens and group 1 and 2 metals, charge balanced to zero."
    Logic: `oxidation(formula, element, charge)` — charge optional, default 0 → {oxidationNumber, steps}. Method: parse formula; the target element's oxidation number x satisfies count(x)·x + Σ(other counts × assumed values) = charge. Assumed values: H +1, O −2, F −1, Li/Na/K/Rb/Cs +1, Be/Mg/Ca/Sr/Ba +2, Al +3, Zn +2, Ag +1, Cl/Br/I −1. Exceptions (apply and mention in steps): (a) if the target is H and every other element is a group 1 or 2 metal → −1 (metal hydride); (b) if the target is O and F is present → +2; (c) if the target is O and the formula contains only H and O with equal counts (peroxide pattern like H2O2) → −1. If any OTHER element has no assumed value, or a halogen appears together with oxygen among the others, throw an honest error: "This needs more rules than this school-level tool uses — …". If x is not a whole number, still return it (fmt) with a step noting it is an average oxidation number (e.g. Fe in Fe3O4). Tests: oxidation("H2SO4","S").oxidationNumber === 6; oxidation("KMnO4","Mn").oxidationNumber === 7; oxidation("CO2","C").oxidationNumber === 4; oxidation("H2O2","O").oxidationNumber === -1. Note on page: school rules; peroxides/superoxides and other exceptions beyond the ones listed are out of scope. Render: formula text field + element text field + charge number field; defaults H2SO4, S, 0.

---

# Cluster D — Chemistry: periodic table & reactions (8 tools)
File: `js/tools-b8-reactions.js` · Fragment: `plan-1000/frag-science-reactions.json`

## Element dataset (embed verbatim; one row per element, Z is the row number starting at 1)
Format per row: Symbol | Name | Mass | Group (— for f-block) | Period | Category. Mass is the standard atomic weight (IUPAC abridged); for elements marked with * the mass is the mass number of the most common isotope (no standard atomic weight exists) — store `massIsIsotope: true` for those and say so in the facts output.
```
H|Hydrogen|1.008|1|1|nonmetal
He|Helium|4.003|18|1|noble gas
Li|Lithium|6.94|1|2|alkali metal
Be|Beryllium|9.012|2|2|alkaline earth metal
B|Boron|10.81|13|2|metalloid
C|Carbon|12.011|14|2|nonmetal
N|Nitrogen|14.007|15|2|nonmetal
O|Oxygen|15.999|16|2|nonmetal
F|Fluorine|18.998|17|2|halogen
Ne|Neon|20.180|18|2|noble gas
Na|Sodium|22.990|1|3|alkali metal
Mg|Magnesium|24.305|2|3|alkaline earth metal
Al|Aluminium|26.982|13|3|post-transition metal
Si|Silicon|28.085|14|3|metalloid
P|Phosphorus|30.974|15|3|nonmetal
S|Sulfur|32.06|16|3|nonmetal
Cl|Chlorine|35.45|17|3|halogen
Ar|Argon|39.948|18|3|noble gas
K|Potassium|39.098|1|4|alkali metal
Ca|Calcium|40.078|2|4|alkaline earth metal
Sc|Scandium|44.956|3|4|transition metal
Ti|Titanium|47.867|4|4|transition metal
V|Vanadium|50.942|5|4|transition metal
Cr|Chromium|51.996|6|4|transition metal
Mn|Manganese|54.938|7|4|transition metal
Fe|Iron|55.845|8|4|transition metal
Co|Cobalt|58.933|9|4|transition metal
Ni|Nickel|58.693|10|4|transition metal
Cu|Copper|63.546|11|4|transition metal
Zn|Zinc|65.38|12|4|transition metal
Ga|Gallium|69.723|13|4|post-transition metal
Ge|Germanium|72.630|14|4|metalloid
As|Arsenic|74.922|15|4|metalloid
Se|Selenium|78.971|16|4|nonmetal
Br|Bromine|79.904|17|4|halogen
Kr|Krypton|83.798|18|4|noble gas
Rb|Rubidium|85.468|1|5|alkali metal
Sr|Strontium|87.62|2|5|alkaline earth metal
Y|Yttrium|88.906|3|5|transition metal
Zr|Zirconium|91.224|4|5|transition metal
Nb|Niobium|92.906|5|5|transition metal
Mo|Molybdenum|95.95|6|5|transition metal
Tc|Technetium|98*|7|5|transition metal
Ru|Ruthenium|101.07|8|5|transition metal
Rh|Rhodium|102.91|9|5|transition metal
Pd|Palladium|106.42|10|5|transition metal
Ag|Silver|107.87|11|5|transition metal
Cd|Cadmium|112.41|12|5|transition metal
In|Indium|114.82|13|5|post-transition metal
Sn|Tin|118.71|14|5|post-transition metal
Sb|Antimony|121.76|15|5|metalloid
Te|Tellurium|127.60|16|5|metalloid
I|Iodine|126.90|17|5|halogen
Xe|Xenon|131.29|18|5|noble gas
Cs|Caesium|132.91|1|6|alkali metal
Ba|Barium|137.33|2|6|alkaline earth metal
La|Lanthanum|138.91|—|6|lanthanide
Ce|Cerium|140.12|—|6|lanthanide
Pr|Praseodymium|140.91|—|6|lanthanide
Nd|Neodymium|144.24|—|6|lanthanide
Pm|Promethium|145*|—|6|lanthanide
Sm|Samarium|150.36|—|6|lanthanide
Eu|Europium|151.96|—|6|lanthanide
Gd|Gadolinium|157.25|—|6|lanthanide
Tb|Terbium|158.93|—|6|lanthanide
Dy|Dysprosium|162.50|—|6|lanthanide
Ho|Holmium|164.93|—|6|lanthanide
Er|Erbium|167.26|—|6|lanthanide
Tm|Thulium|168.93|—|6|lanthanide
Yb|Ytterbium|173.05|—|6|lanthanide
Lu|Lutetium|174.97|—|6|lanthanide
Hf|Hafnium|178.49|4|6|transition metal
Ta|Tantalum|180.95|5|6|transition metal
W|Tungsten|183.84|6|6|transition metal
Re|Rhenium|186.21|7|6|transition metal
Os|Osmium|190.23|8|6|transition metal
Ir|Iridium|192.22|9|6|transition metal
Pt|Platinum|195.08|10|6|transition metal
Au|Gold|196.97|11|6|transition metal
Hg|Mercury|200.59|12|6|transition metal
Tl|Thallium|204.38|13|6|post-transition metal
Pb|Lead|207.2|14|6|post-transition metal
Bi|Bismuth|208.98|15|6|post-transition metal
Po|Polonium|209*|16|6|post-transition metal
At|Astatine|210*|17|6|halogen
Rn|Radon|222*|18|6|noble gas
Fr|Francium|223*|1|7|alkali metal
Ra|Radium|226*|2|7|alkaline earth metal
Ac|Actinium|227*|—|7|actinide
Th|Thorium|232.04|—|7|actinide
Pa|Protactinium|231.04|—|7|actinide
U|Uranium|238.03|—|7|actinide
Np|Neptunium|237*|—|7|actinide
Pu|Plutonium|244*|—|7|actinide
Am|Americium|243*|—|7|actinide
Cm|Curium|247*|—|7|actinide
Bk|Berkelium|247*|—|7|actinide
Cf|Californium|251*|—|7|actinide
Es|Einsteinium|252*|—|7|actinide
Fm|Fermium|257*|—|7|actinide
Md|Mendelevium|258*|—|7|actinide
No|Nobelium|259*|—|7|actinide
Lr|Lawrencium|266*|—|7|actinide
Rf|Rutherfordium|267*|4|7|transition metal
Db|Dubnium|268*|5|7|transition metal
Sg|Seaborgium|269*|6|7|transition metal
Bh|Bohrium|270*|7|7|transition metal
Hs|Hassium|277*|8|7|transition metal
Mt|Meitnerium|278*|9|7|transition metal
Ds|Darmstadtium|281*|10|7|transition metal
Rg|Roentgenium|282*|11|7|transition metal
Cn|Copernicium|285*|12|7|transition metal
Nh|Nihonium|286*|13|7|post-transition metal
Fl|Flerovium|289*|14|7|post-transition metal
Mc|Moscovium|290*|15|7|post-transition metal
Lv|Livermorium|293*|16|7|post-transition metal
Ts|Tennessine|294*|17|7|halogen
Og|Oganesson|294*|18|7|noble gas
```
Element object shape used by both periodic tools: {z, symbol, name, mass, group (number or null), period, block ("s"|"p"|"d"|"f" — derive: f for lanthanide/actinide categories, else by group/position: group 1–2 or He → s (He is s-block by configuration), groups 13–18 → p, transition metals → d), category, massIsIsotope}.

1. **periodic-table-explorer** — "Periodic Table Explorer"
   desc: "Explore all 118 elements in a full periodic table grid — click any element for its atomic number, mass, group, period and family."
   Logic is an OBJECT: {elements: [all 118 element objects in Z order], bySymbol(symbol), byNumber(z)}. bySymbol is case-insensitive on the symbol ("fe" works); byNumber takes 1–118. Throw a plain error for unknown symbol/number. Tests: elements.length === 118; bySymbol("O") → z 8, mass 15.999, group 16, period 2; byNumber(26).symbol === "Fe". Render: a CSS grid table (periods as rows, groups as columns; lanthanides/actinides as two extra rows offset below), each cell a button with symbol + Z; clicking sets a facts panel (use your bySymbol logic); also a search field. Colour-code cells by category with a legend. Keep the DOM light: build cells with innerHTML string, one delegated click listener. Default selected element: Oxygen.

2. **element-quick-facts-finder** — "Element Quick Facts Finder"
   desc: "Type a symbol, name or atomic number and get the element's key facts: mass, group, period, block, family and typical neutrons."
   Logic: `lookup(query)` — query may be a symbol ("Au"), a name ("gold", case-insensitive) or a number/atomic number ("79" or 79) → returns the element object PLUS {protons, electrons, neutrons} where protons = electrons = z and neutrons = round(mass) − z (state in steps/output that neutron count is for the most common isotope and is approximate for elements with several common isotopes). Also include `steps` (array) explaining the numbers. Tests: lookup("Au") → z 79, mass 196.97, neutrons 118; lookup("oxygen").symbol === "O"; lookup(26).symbol === "Fe". Throw for unknown queries. Shares the dataset with tool 1 (same file — define once). Default query: Au.

For tools 3–5 you need the shared formula parser AND an equation parser: an equation string is species separated by "+" on each side of "->" (also accept "→" and "=" as the arrow). Each species may carry a leading integer coefficient (stoichiometry/limiting tools); the balancer IGNORES given coefficients and solves fresh. Species formulas use the shared parser; validate every element against the 118-symbol list. Charges and hydrates (·) are not supported — throw a clear error if "^", "·", "+" inside a species, or state symbols like (aq)/(s) appear… simpler: strip state symbols (s), (l), (g), (aq) if present at the end of a species; throw on "^" or "·".

3. **chemical-equation-balancer** — "Chemical Equation Balancer"
   desc: "Balance chemical equations automatically: type the reactants and products and get the smallest whole-number coefficients, with the atom counts checked."
   Logic: `balance(equation)` → {coefficients, species, balancedEquation, steps}. coefficients = array of integers in species order (reactants then products); species = array of formula strings (no coefficients); balancedEquation = e.g. "2H2 + O2 -> 2H2O" (coefficient 1 omitted). Method: build the element×species matrix (products negative), solve the null space with exact fraction arithmetic (Gaussian elimination), scale to smallest positive integers, then VERIFY atom counts balance and include the per-element counts in steps. Throw if: fewer than 2 species, an element appears on only one side ("…can never balance"), no unique positive solution exists. Tests: balance("H2 + O2 -> H2O").coefficients deep-equals [2,1,2] and balancedEquation === "2H2 + O2 -> 2H2O"; balance("C3H8 + O2 -> CO2 + H2O").coefficients deep-equals [1,5,3,4]. Default input: "H2 + O2 -> H2O" in a text field with a Balance button (textTool-style custom render is fine — live-on-input also fine).

4. **stoichiometry-calculator** — "Stoichiometry Calculator"
   desc: "Use a balanced equation to convert between substances: moles of one reactant to moles or grams of a product, through the mole ratio."
   Logic is an OBJECT:
   - `moles(equation, fromSpecies, fromMoles, toSpecies)` → {toMoles, ratioFrom, ratioTo, steps} — equation must include coefficients (e.g. "2H2 + O2 -> 2H2O"); ratioFrom/ratioTo are the coefficients of the two species. Test: moles("2H2 + O2 -> 2H2O", "H2", 4, "H2O").toMoles === 4 with ratioFrom 2, ratioTo 2.
   - `mass(equation, fromSpecies, fromGrams, toSpecies)` → {fromMoles, toMoles, toGrams, steps} — uses molar masses from the shared atomic-mass table (spec header). Test: mass("2H2 + O2 -> 2H2O", "H2", 4, "H2O") → fromMoles 1.984127, toMoles 1.984127, toGrams 35.744048.
   Throw if a species is not in the equation, or amounts ≤ 0. Render: equation text field + from/to species text fields + amount; mode select moles/mass. Defaults: the H2 example above, 4.

5. **limiting-reagent-finder** — "Limiting Reagent Finder"
   desc: "Find which reactant runs out first: give the balanced equation and the moles of each reactant, and see the limiting reagent, what's left over and how much product forms."
   Logic: `limiting(equation, molesMap)` — molesMap {speciesFormula: moles} covering the reactants → {limiting, extent, remaining, produced, steps}. extent = min over reactants of moles ÷ coefficient (fmt). remaining = {reactant: fmt(moles − extent × coefficient)} for every reactant; produced = {product: fmt(extent × coefficient)} for every product. Tests: limiting("2H2 + O2 -> 2H2O", {H2:3, O2:2}) → limiting "H2", extent 1.5, remaining.O2 === 0.5, remaining.H2 === 0, produced.H2O === 3. Throw if a reactant is missing from molesMap or any amount ≤ 0. Render: equation field + one text field "H2 3, O2 2" parsed into the map. Defaults as in the test.

6. **percentage-yield-calculator** — "Percentage Yield Calculator"
   desc: "Compare actual and theoretical yield: percentage yield = actual ÷ theoretical × 100, with the working shown and losses explained."
   Logic: `percentYield(actual, theoretical)` → {percentYield, steps}. Throw if theoretical ≤ 0 or actual < 0. If actual > theoretical, still return the value but add a step noting a yield over 100% usually means the product is wet or impure. Test: percentYield(16, 20).percentYield === 80. Defaults: 16, 20 (same units — stated).

7. **half-life-calculator** — "Half-Life Calculator"
   desc: "Work with radioactive decay: how much remains after a time, the decay constant λ = ln2 ÷ t½, or the age of a sample from what is left."
   Logic is an OBJECT:
   - `remaining(initial, elapsed, halfLife)` → {remaining, halfLives, steps} — remaining = initial × (½)^(elapsed÷halfLife). Test: remaining(100, 10, 5) → remaining 25, halfLives 2.
   - `decayConstant(halfLife)` → {lambda, steps}. Test: decayConstant(5).lambda === 0.138629.
   - `age(initial, remainingAmount, halfLife)` → {age, halfLives, steps} — halfLives = log₂(initial÷remaining). Test: age(100, 25, 5).age === 10.
   Throw on non-positive inputs or remaining > initial in age(). Render: mode select. Defaults: remaining mode, 100, 10, 5.

8. **bond-type-predictor** — "Bond Type Predictor"
   desc: "Predict ionic, polar covalent or nonpolar covalent bonding from the electronegativity difference between two elements, on the Pauling scale."
   Electronegativities (Pauling, embed): H 2.20, Li 0.98, Be 1.57, B 2.04, C 2.55, N 3.04, O 3.44, F 3.98, Na 0.93, Mg 1.31, Al 1.61, Si 1.90, P 2.19, S 2.58, Cl 3.16, K 0.82, Ca 1.00, Cr 1.66, Mn 1.55, Fe 1.83, Co 1.88, Ni 1.91, Cu 1.90, Zn 1.65, Ga 1.81, Ge 2.01, As 2.18, Se 2.55, Br 2.96, Sr 0.95, Rb 0.82, Ag 1.93, Sn 1.96, Ba 0.89, I 2.66, Cs 0.79, Au 2.54, Hg 2.00, Pb 2.33, Ti 1.54.
   Logic is an OBJECT:
   - `bond(elA, elB)` → {enA, enB, difference, type, steps} — symbols case-insensitive; throw if an element is not in the EN table ("…not in this tool's electronegativity table").
   - `bondByEN(enA, enB)` → {difference, type, steps}.
   Type thresholds (state on page — conventions vary by textbook): difference < 0.5 → "nonpolar covalent"; 0.5 to 1.7 inclusive → "polar covalent"; > 1.7 → "ionic". Tests: bond("Na","Cl") → difference 2.23, type "ionic"; bond("H","Cl") → difference 0.96, type "polar covalent"; bond("H","H") → difference 0, type "nonpolar covalent". Defaults: Na, Cl.

---

# Cluster E — Biology & earth science (11 tools)
File: `js/tools-b8-biology.js` · Fragment: `plan-1000/frag-science-biology.json`

1. **punnett-square-generator** — "Punnett Square Generator"
   desc: "Cross two parents and see the full Punnett square: genotype ratios and phenotype ratios for one or two genes, worked cell by cell."
   Logic: `punnett(parentA, parentB)` — genotype strings of allele pairs, 1 or 2 genes ("Aa" or "AaBb"); both parents must carry the same gene letters (case-insensitive match per position pair). Returns {gametesA, gametesB, grid, genotypeCounts, phenotypeCounts, steps}. grid = 2D array of genotype strings (rows = gametesA, cols = gametesB), each cell's genotype written gene by gene with the capital allele first within each pair (e.g. "AaBb"). genotypeCounts = {genotype: count}. phenotypeCounts keyed by pattern string: for each gene, "A_" if any capital allele present else "aa" (lowercase letter twice) — e.g. AaBb × AaBb gives {"A_B_": 9, "A_bb": 3, "aaB_": 3, "aabb": 1}. Gametes: all 2^n combinations, in order: for "AaBb" → ["AB","Ab","aB","ab"]. Throw on mismatched genes, odd length, length > 4 (max 2 genes — stated), or non-letter characters. Tests: punnett("Aa","Aa") → genotypeCounts {AA:1, Aa:2, aa:1}, phenotypeCounts {A_:3, aa:1}; punnett("AaBb","AaBb").phenotypeCounts deep-equals the 9:3:3:1 object above. Render: two text fields + a rendered grid table + counts. Defaults: Aa × Aa.

2. **dna-base-complement-finder** — "DNA Base Complement Finder"
   desc: "Paste a DNA sequence and get its complement and reverse complement, base counts and GC percentage — A pairs with T, C with G."
   Logic: `analyse(sequence)` → {complement, reverseComplement, counts, gcPercent, length, steps}. Input case-insensitive, output uppercase; whitespace stripped; throw on any character other than A, C, G, T ("…is not a DNA base"). counts = {A, T, G, C} counts in the ORIGINAL sequence. gcPercent = fmt((G+C) ÷ length × 100). Test: analyse("ATGC") → complement "TACG", reverseComplement "GCAT", gcPercent 50, length 4. Default: ATGC.

3. **codon-table-lookup** — "Codon Table Lookup"
   desc: "Look up any codon in the standard genetic code, or translate a whole mRNA sequence into amino acids, including start and stop codons."
   Standard genetic code (embed by inverting this list):
   Phenylalanine Phe F: UUU UUC · Leucine Leu L: UUA UUG CUU CUC CUA CUG · Isoleucine Ile I: AUU AUC AUA · Methionine Met M: AUG (also the start codon) · Valine Val V: GUU GUC GUA GUG · Serine Ser S: UCU UCC UCA UCG AGU AGC · Proline Pro P: CCU CCC CCA CCG · Threonine Thr T: ACU ACC ACA ACG · Alanine Ala A: GCU GCC GCA GCG · Tyrosine Tyr Y: UAU UAC · Histidine His H: CAU CAC · Glutamine Gln Q: CAA CAG · Asparagine Asn N: AAU AAC · Lysine Lys K: AAA AAG · Aspartic acid Asp D: GAU GAC · Glutamic acid Glu E: GAA GAG · Cysteine Cys C: UGU UGC · Tryptophan Trp W: UGG · Arginine Arg R: CGU CGC CGA CGG AGA AGG · Glycine Gly G: GGU GGC GGA GGG · Stop: UAA UAG UGA.
   Logic is an OBJECT:
   - `codon(codonStr)` → {codon, aminoAcid, abbr3, abbr1, isStart, isStop, steps}. Accept T in place of U (convert, note it in steps). Tests: codon("AUG") → aminoAcid "Methionine", isStart true; codon("UAA").isStop === true with aminoAcid "Stop"; codon("UUU").aminoAcid === "Phenylalanine".
   - `translate(sequence)` → {aminoAcids, codons, stoppedAt, steps} — reads codons from position 0, stops AFTER including a stop codon (stoppedAt = its index) or at the end; aminoAcids = array of abbr3 strings ("Met", "Phe", …, "Stop"). Throw if length is not a multiple of 3 or contains invalid bases. Test: translate("AUGUUUUAA") → aminoAcids ["Met","Phe","Stop"], stoppedAt 2.
   Default input: AUG.

4. **bmi-for-children-and-teens-calculator** — "BMI for Children and Teens Calculator"
   desc: "BMI for ages 2 to 19 the right way: converted to a BMI-for-age percentile with the CDC LMS method, because adult BMI cut-offs do not apply to children."
   Logic: `childBMI(weightKg, heightCm, ageYears, sex)` — sex "boy"|"girl"; age may be decimal (e.g. 10.5); valid range 2 ≤ age < 20 (throw outside, and on non-positive weight/height). Returns {bmi, zScore, percentile, category, steps}. Method (state on page): BMI = kg ÷ m²; z-score by the CDC LMS formula z = ((BMI÷M)^L − 1) ÷ (L × S) using the table below at the nearest whole year (use Math.round(age) clamped to 2..19 — no interpolation, state this simplification); percentile = Φ(z) × 100 using the standard normal CDF (Abramowitz–Stegun erf approximation — the same technique as the Maths Lab normal-distribution tool); percentile fmt'd to 6dp in the field but displayed to 1dp. Categories (CDC): percentile < 5 "Underweight"; 5 ≤ p < 85 "Healthy weight"; 85 ≤ p < 95 "Overweight"; p ≥ 95 "Obese". Tests: a boy of exactly age 10 whose BMI equals the table M (16.6) → percentile 50, category "Healthy weight" (construct the test from weight/height giving BMI 16.6: height 150 cm, weight 37.35 kg → BMI = 37.35 ÷ 2.25 = 16.6); boy age 10, height 140 cm, weight 60 kg → BMI 30.612245 → category "Obese". LMS TABLE (CDC 2000 BMI-for-age, approximate abridged values — the page MUST carry the note: "Percentiles are approximate, from abridged CDC growth-chart values — for school projects and learning, not a medical assessment. For a clinical result use the official CDC charts or a doctor."):
   Boys (age: L, M, S): 2: -1.35, 16.58, 0.082 · 3: -1.42, 15.92, 0.080 · 4: -1.55, 15.53, 0.082 · 5: -1.70, 15.30, 0.086 · 6: -1.86, 15.32, 0.092 · 7: -1.99, 15.52, 0.098 · 8: -2.08, 15.83, 0.104 · 9: -2.13, 16.24, 0.109 · 10: -2.15, 16.60, 0.113 · 11: -2.16, 17.20, 0.117 · 12: -2.16, 17.90, 0.120 · 13: -2.14, 18.70, 0.122 · 14: -2.10, 19.60, 0.123 · 15: -2.05, 20.40, 0.123 · 16: -1.99, 21.10, 0.122 · 17: -1.93, 21.70, 0.121 · 18: -1.87, 22.20, 0.120 · 19: -1.81, 22.60, 0.119
   Girls (age: L, M, S): 2: -1.30, 16.40, 0.084 · 3: -1.38, 15.73, 0.083 · 4: -1.52, 15.34, 0.085 · 5: -1.68, 15.17, 0.090 · 6: -1.84, 15.30, 0.097 · 7: -1.97, 15.60, 0.104 · 8: -2.06, 16.03, 0.110 · 9: -2.12, 16.55, 0.115 · 10: -2.15, 17.10, 0.119 · 11: -2.16, 17.70, 0.122 · 12: -2.15, 18.40, 0.124 · 13: -2.12, 19.20, 0.125 · 14: -2.07, 20.00, 0.125 · 15: -2.01, 20.60, 0.124 · 16: -1.95, 21.10, 0.123 · 17: -1.89, 21.50, 0.121 · 18: -1.84, 21.80, 0.120 · 19: -1.79, 22.10, 0.119
   Render defaults: boy, age 10, 37.35 kg, 150 cm.

5. **heart-rate-zone-calculator-science** — "Heart Rate Zone Calculator" (display name drops the suffix; id keeps it)
   desc: "Find your five heart-rate training zones from your age with max HR = 220 − age, or use the Karvonen method with your resting heart rate."
   Logic is an OBJECT:
   - `zones(age)` → {maxHR, zones, steps} — maxHR = 220 − age; zones = array of 5 {name, lowPct, highPct, low, high} with names "Zone 1 (recovery)", "Zone 2 (fat burn)", "Zone 3 (aerobic)", "Zone 4 (threshold)", "Zone 5 (maximum)" and bands 50–60, 60–70, 70–80, 80–90, 90–100 % of maxHR; low/high are fmt'd bpm (round to whole numbers in display; in logic return fmt values — for age 20: maxHR 200, zone 3 low 140, high 160). Test: zones(20).maxHR === 200 and zones[2].low === 140 and zones[2].high === 160.
   - `karvonen(age, restingHR)` → {maxHR, heartRateReserve, zones, steps} — target = resting + pct × (maxHR − resting), same 5 bands/names. Test: karvonen(20, 60) → heartRateReserve 140, zones[2].low === 158 (60 + 0.70 × 140), zones[2].high === 172.
   Throw if age outside 5–100 or restingHR outside 30–120 or resting ≥ maxHR. Note on page: 220 − age is the classic school estimate; real maximum varies by roughly ±10 bpm. Defaults: age 20, resting 60.

6. **population-growth-calculator** — "Population Growth Calculator"
   desc: "Model exponential population growth P = P₀e^(rt): future size, and the doubling time for a growth rate, with the working shown."
   Logic is an OBJECT:
   - `growth(initial, ratePercent, years)` → {final, increase, steps} — final = P₀ × e^((rate÷100) × years). Test: growth(1000, 5, 10).final === 1648.721271.
   - `doublingTime(ratePercent)` → {doublingTime, steps} — ln2 ÷ (rate÷100). Throw if rate ≤ 0 for doublingTime. Test: doublingTime(5).doublingTime === 13.862944.
   Note on page: exponential growth assumes unlimited resources — real populations level off (logistic growth). Defaults: 1000, 5%, 10 years.

7. **carbon-footprint-estimator-student** — "Carbon Footprint Estimator" (id keeps the suffix)
   desc: "Estimate a student's yearly carbon footprint from electricity, travel and flights, using clearly stated typical emission factors."
   Emission factors (state on the page exactly like this: "Typical school-project factors, based on published DEFRA/CEA-style averages — your real footprint will differ"): electricity 0.82 kg CO₂ per kWh (Indian grid average); petrol car 0.19 kg CO₂ per km; bus 0.10 kg CO₂ per passenger-km; flights 0.15 kg CO₂ per passenger-km.
   Logic: `footprint({electricityKwhPerMonth, carKmPerMonth, busKmPerMonth, flightKmPerYear})` — any field may be omitted/null → treated as 0; all values ≥ 0 (throw on negative). Returns {perSource, totalKgPerYear, totalTonnesPerYear, steps} where perSource = {electricity, car, bus, flights} in kg per YEAR (monthly inputs × 12). Tests: footprint({electricityKwhPerMonth: 100}).perSource.electricity === 984 and totalKgPerYear === 984; footprint({carKmPerMonth: 100}).totalKgPerYear === 228. Defaults: electricity 100, car 100, bus 50, flights 0.

8. **water-cycle-diagram-label-maker** — "Water Cycle Diagram Label Maker"
   desc: "A labelled water-cycle diagram with a twist: print the blank version as a worksheet, label the stages, then check against the answer key."
   Logic: `worksheet()` (no arguments) → {stages, blanksText, answerKey, steps? no — return {stages, blanksText, answerKey}}. stages = array of 6 {n, label, description}: 1 Evaporation — "The Sun heats water in seas, lakes and rivers, turning it into water vapour." 2 Transpiration — "Plants release water vapour from their leaves." 3 Condensation — "Water vapour cools high in the sky and turns back into tiny droplets, forming clouds." 4 Precipitation — "Water falls back to Earth as rain, snow, sleet or hail." 5 Surface runoff — "Water flows over the land into streams and rivers." 6 Collection (accumulation) — "Water gathers in seas, lakes and underground stores (groundwater), ready to evaporate again." blanksText = a printable text worksheet listing "1. ______ — <description>" lines plus the word bank in scrambled (alphabetical) order; answerKey = "1. Evaporation" style lines, clearly headed "ANSWER KEY — teacher's copy". Test: stages.length === 6, stages[0].label === "Evaporation", answerKey includes "4. Precipitation", blanksText does NOT include the word "Evaporation" as a filled answer (it may appear in the word bank — the test only checks blanksText includes "______" and answerKey includes all six labels). Render: draw a simple SVG scene (sun, cloud, mountain, sea, arrows) with numbered circles 1–6 at sensible spots, show the descriptions, a Print worksheet button (window.print), and the answer key in a collapsed <details> element. Also offer Download .txt of blanksText and answerKey separately (two buttons). No inputs needed.

9. **rock-cycle-quiz-maker** — "Rock Cycle Quiz Maker"
   desc: "Generate a rock-cycle quiz with multiple-choice questions about igneous, sedimentary and metamorphic rocks — answers kept in a separate key."
   Logic: `quiz()` (no arguments) → {questions, quizText, answerKey}. Fixed bank of exactly these 8 questions (question, 4 options, correct option index):
   1. "What type of rock forms when magma or lava cools and solidifies?" [Sedimentary, Igneous, Metamorphic, Fossil] → 1
   2. "Which process turns sediment into sedimentary rock?" [Melting, Cooling, Compaction and cementation, Weathering] → 2
   3. "Marble is a metamorphic rock. What was it before heat and pressure changed it?" [Granite, Limestone, Sandstone, Basalt] → 1
   4. "What breaks rocks down into sediment at the Earth's surface?" [Weathering and erosion, Melting, Crystallisation, Cementation] → 0
   5. "If any rock melts underground, what does it become?" [Sediment, Magma, A metamorphic rock, A fossil] → 1
   6. "Sandstone is which type of rock?" [Igneous, Metamorphic, Sedimentary, Mineral] → 2
   7. "Heat and pressure deep underground turn shale into slate. Slate is…" [An igneous rock, A sedimentary rock, A metamorphic rock, Not a rock] → 2
   8. "Granite forms from magma that cools slowly underground. Granite is…" [An intrusive igneous rock, An extrusive igneous rock, A sedimentary rock, A metamorphic rock] → 0
   quizText = numbered questions with A–D options and NO answers; answerKey = "1. B — Igneous" style lines. Tests: questions.length === 8; quizText does not contain "ANSWER"; answerKey includes "1. B"; questions[0].answer === 1. Render: show quiz, Download quiz .txt and Download answer key .txt buttons, answer key also in a collapsed <details>.

10. **latitude-longitude-converter-geography** — "Latitude Longitude Converter" (id keeps the suffix)
    desc: "Convert coordinates between decimal degrees and degrees–minutes–seconds, with the hemisphere handled correctly for latitude and longitude."
    Logic is an OBJECT:
    - `toDMS(decimal, type)` — type "lat"|"lon" → {degrees, minutes, seconds, hemisphere, text, steps}. Validate: lat within ±90, lon within ±180 (throw otherwise). hemisphere: lat → "N"/"S", lon → "E"/"W" (0 → "N"/"E"). seconds fmt'd 6dp. text = e.g. "28° 36' 50.04\" N". Test: toDMS(28.6139, "lat") → degrees 28, minutes 36, seconds 50.04, hemisphere "N".
    - `toDecimal(degrees, minutes, seconds, hemisphere)` → {decimal, steps}. Validate minutes/seconds < 60, degrees ≤ 180, and degrees ≤ 90 when hemisphere is N/S. Sign: S/W negative. Test: toDecimal(28, 36, 50.04, "N").decimal === 28.6139.
    Defaults: decimal mode, 28.6139, lat (New Delhi — may say so).

11. **photosynthesis-equation-explorer** — "Photosynthesis Equation Explorer"
    desc: "Explore 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂: change the amount of carbon dioxide and see every other amount follow, with atom balance checked."
    Logic: `amounts(co2Moles)` → {co2, h2o, glucose, o2, masses, atomCheck, steps}. co2/h2o/glucose/o2 are moles (fmt): from the equation ratio 6:6:1:6, glucose = co2 ÷ 6, h2o = co2, o2 = co2. masses = {co2, h2o, glucose, o2} in grams using molar masses CO₂ 44.009, H₂O 18.015, C₆H₁₂O₆ 180.156, O₂ 31.998 (compute from the shared atomic-mass table: C 12.011, H 1.008, O 15.999 — embed the three-element table). atomCheck = {C: {in: 6k, out: 6k}, H: …, O: …} scaled to the chosen amount, expressed per the base equation scaled by co2÷6 — simplest: atomCheck computed for the actual amounts: C in = co2 moles × 1, out = glucose × 6 (equal); H in = h2o × 2, out = glucose × 12; O in = co2 × 2 + h2o × 1, out = glucose × 6 + o2 × 2. Include a `balanced: true` field after verifying equality. Tests: amounts(6) → glucose 1, o2 6, masses.glucose === 180.156, masses.co2 === 264.054, balanced true. Throw if co2Moles ≤ 0. Render: the equation displayed with subscripts, one input (moles of CO₂, default 6), stat grid of the four mole amounts and four masses, and a light-energy note: "Powered by sunlight; chlorophyll in leaves captures the light energy." Also show where each substance comes from/goes (CO₂ from air, H₂O from soil/roots, glucose stored, O₂ released).

---

# Cluster F — Units & scientific notation (Science) (6 tools)
File: `js/tools-b8-units.js` · Fragment: `plan-1000/frag-science-units.json`

1. **scientific-notation-converter** — "Scientific Notation Converter"
   desc: "Convert ordinary numbers into scientific notation (a × 10ⁿ) and back again, digit by digit so nothing is lost."
   Logic is an OBJECT working on STRINGS for exactness:
   - `toScientific(str)` → {mantissa, exponent, text, steps}. Input: a plain decimal string like "1234000" or "0.00056" (optional leading −, optional decimal point). mantissa is a STRING with one digit before the point, trailing zeros trimmed (but keep at least "1 digit" form, e.g. "5.6"); exponent is a NUMBER; text = mantissa + " × 10^" + exponent (for exponent 0, text is just the mantissa and a step explains 10⁰ = 1). Zero → {mantissa: "0", exponent: 0, text: "0"}. Tests: toScientific("1234000") → mantissa "1.234", exponent 6; toScientific("0.00056") → mantissa "5.6", exponent -4.
   - `toStandard(str)` → {standard, steps}. Input like "1.234e6", "1.234 × 10^6" or "1.234x10^6" (also accept "10^-4" style exponent signs). Output the full decimal string with no exponent. Tests: toStandard("1.234e6").standard === "1234000"; toStandard("5.6 × 10^-4").standard === "0.00056".
   Throw on malformed input with a plain message. Render: two mode sections or a mode select; defaults: toScientific mode with 1234000.

2. **significant-figures-counter** — "Significant Figures Counter"
   desc: "Count the significant figures in a measurement and round numbers to a chosen count, with the rules applied one by one."
   Rules (state on page — the school convention used here): leading zeros are never significant; zeros between nonzero digits are significant; trailing zeros ARE significant when the number shows a decimal point (e.g. 1.200, 1200.); trailing zeros in a whole number with no decimal point are NOT counted (1200 → 2).
   Logic is an OBJECT:
   - `count(str)` → {sigFigs, steps} — accept plain decimal strings and scientific notation ("1.20e3" → count the mantissa: 3). Tests: count("0.00456").sigFigs === 3; count("0.004560").sigFigs === 4; count("1200").sigFigs === 2; count("1200.").sigFigs === 4; count("1.200").sigFigs === 4; count("0.0001").sigFigs === 1; count("5.060").sigFigs === 4.
   - `roundTo(str, n)` → {rounded, steps} — round the decimal string to n significant figures, returning a plain decimal string (no exponent), keeping trailing zeros that are significant (roundTo("1.234", 2) → "1.2"; roundTo("3.456", 2) → "3.5"; roundTo("0.0045678", 2) → "0.0046"; roundTo("999", 2) → "1000" — note in steps that this shows as 1000; roundTo("1.200", 4) → "1.200"). Handle the carry case (999 → 1000) correctly by string/digit arithmetic or careful numeric use — inputs in tests are short; use digit-string arithmetic to avoid float artefacts. Throw if n < 1 or n > 15 or input malformed.
   Defaults: count mode, "0.004560".

3. **si-prefix-converter** — "SI Prefix Converter"
   desc: "Convert between SI prefixes — kilo, milli, micro and the rest — through the base unit, with the power of ten shown at each step."
   Prefix table (symbol → power of ten): T 12, G 9, M 6, k 3, h 2, da 1, (none) 0, d -1, c -2, m -3, µ -6 (accept "u" as micro too), n -9, p -12.
   Logic is an OBJECT:
   - `convert(value, fromPrefix, toPrefix)` → {result, steps} — result = value × 10^(fromPow − toPow), computed carefully (use fmt; for the tested magnitudes plain arithmetic is exact enough). Prefix arguments are the SYMBOLS above; "" means no prefix. Tests: convert(5, "k", "m").result === 5000000; convert(2500, "m", "").result === 2.5; convert(3, "", "k").result === 0.003.
   Throw on unknown prefix. Render: value + two prefix selects listing symbol and name (tera, giga, mega, kilo, hecto, deca, (base), deci, centi, milli, micro, nano, pico). Defaults: 5, k → m. Note: the unit itself (metre, gram, second…) doesn't change — only the prefix.

4. **density-calculator-science** — "Density Calculator" (id keeps the suffix)
   desc: "Calculate density with ρ = m ÷ V, or solve for mass or volume, in g/cm³ or kg/m³ with the unit conversion shown."
   Logic: `solve({density, mass, volume})` — exactly one null → {density, mass, volume, steps}. Values are in g and cm³ giving g/cm³; the render ALSO shows the kg/m³ equivalent (× 1000) in the output — logic returns just the solved trio in the input units; steps state the units. Tests: solve({density:null, mass:100, volume:20}).density === 5; solve({density:5, mass:null, volume:20}).mass === 100. Defaults: mass 100, volume 20, density blank. Note on page: density of water = 1 g/cm³ = 1000 kg/m³ — things less dense float.

5. **temperature-conversion-science-lab** — "Temperature Conversion" (id keeps the suffix)
   desc: "Convert between Celsius, Fahrenheit and Kelvin with the formula written out for every conversion, and absolute zero explained."
   Logic: `convert(value, from, to)` — from/to in {"C","F","K"} → {result, steps}. Formulas: C→F: ×9/5 + 32; F→C: (−32) ×5/9; C→K: +273.15; K→C: −273.15; F↔K via C. Same-unit → result = value with a step saying so. VALIDATE absolute zero: throw if the input is below absolute zero in its own scale (C < −273.15, F < −459.67, K < 0) with the message "That is below absolute zero (−273.15 °C) — the coldest possible temperature." Tests: convert(100, "C", "F").result === 212; convert(0, "C", "K").result === 273.15; convert(-40, "C", "F").result === -40; convert(-300, "C", "F") throws. Defaults: 100, C → F.

6. **energy-unit-converter-science** — "Energy Unit Converter" (id keeps the suffix)
   desc: "Convert energy between joules, kilojoules, calories, kilocalories, kilowatt-hours and electron-volts, with the conversion factor shown."
   Units and exact factors to joules: J 1, kJ 1000, cal 4.184, kcal 4184, kWh 3600000, eV 1.602176634e-19.
   Logic: `convert(value, from, to)` → {result, steps}. result via fmt — CAREFUL: fmt destroys tiny numbers (1 eV in J → toFixed(6) = 0). So: if |result| ≥ 1e-6 or result === 0, return fmt(result); otherwise return the raw number (tests compare with tolerance for the eV case: convert(1, "eV", "J") → Math.abs(result − 1.602176634e-19) < 1e-30). Document this in your code comment. Tests: convert(1, "kcal", "J").result === 4184; convert(1, "kWh", "J").result === 3600000; convert(4184, "J", "kcal").result === 1; convert(1, "kWh", "kJ").result === 3600. Throw on negative value or unknown unit. Defaults: 1, kcal → J. Steps show the factor used and the ÷/× path through joules.
