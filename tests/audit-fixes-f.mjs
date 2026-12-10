// Audit fixes — Builder F (Maths + Science) regression tests.
// Standalone: loads the owned tool files into a jsdom window with a minimal
// TK stub (same eval pattern as smoke.mjs, without serving the site).
// Run: node tests/audit-fixes-f.mjs   (exit 0 = all pass)
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "dangerously", pretendToBeVisual: true });
const win = dom.window;

// Minimal TK stub: register() records logic; el()/esc() support renders.
win.TK = {
  tools: {},
  register(id, render, logic) { this.tools[id] = { render, logic }; },
  esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  },
  el(html) {
    const t = win.document.createElement("template");
    t.innerHTML = String(html).trim();
    return t.content.firstElementChild;
  },
  fmtBytes(n) { return n + " B"; },
  download() {},
  dropzone() { return win.document.createElement("div"); }
};
// Canvas stub (same approach as smoke.mjs) so the plotter render can draw.
const fakeCtx = new Proxy({}, {
  get(t, prop) {
    if (prop === "measureText") return () => ({ width: 42 });
    if (prop === "canvas") return null;
    if (typeof prop === "string") return t[prop] !== undefined ? t[prop] : (() => {});
    return undefined;
  },
  set(t, prop, v) { t[prop] = v; return true; }
});
win.HTMLCanvasElement.prototype.getContext = () => fakeCtx;

const FILES = [
  "js/tools-b7-algebra.js", "js/tools-b7-fractions.js", "js/tools-b7-matrices.js",
  "js/tools-b7-number.js", "js/tools-b8-biology.js", "js/tools-b8-chemistry.js",
  "js/tools-b8-electricity.js", "js/tools-b8-reactions.js", "js/tools-b8-units.js",
  "js/tools-b15-text.js"
];
for (const f of FILES) win.eval(readFileSync(join(ROOT, f), "utf8"));

let passed = 0, failed = 0;
const failures = [];
function check(name, cond, extra) {
  if (cond) passed++;
  else { failed++; failures.push(name + (extra ? " — " + extra : "")); }
}
function approx(name, got, want, tol) {
  check(name, typeof got === "number" && Math.abs(got - want) <= tol, "got " + got + ", want ≈" + want);
}
function throws(name, fn) {
  let threw = false;
  try { fn(); } catch { threw = true; }
  check(name, threw, "did not throw");
}
const logic = id => win.TK.tools[id].logic;

/* ── D1: function graph plotter ─────────────────────────── */
{
  const evaluate = logic("function-graph-plotter");
  check("plotter 1+2+3", evaluate("1+2+3", 0) === 6, evaluate("1+2+3", 0));
  approx("plotter x^2-3x+2 @3", evaluate("x^2 - 3x + 2", 3), 2, 1e-9);
  approx("plotter x^2-3x+2 @0", evaluate("x^2 - 3x + 2", 0), 2, 1e-9);
  approx("plotter x^2-3x+2 @1", evaluate("x^2 - 3x + 2", 1), 0, 1e-9);
  approx("plotter x^2-3x+2 @2", evaluate("x^2 - 3x + 2", 2), 0, 1e-9);
  approx("plotter x-3-2 @3", evaluate("x-3-2", 3), -2, 1e-9);
  approx("plotter 2*x-3+1 @3", evaluate("2*x-3+1", 3), 4, 1e-9);
  approx("plotter 2*x*3 @2", evaluate("2*x*3", 2), 12, 1e-9);
  approx("plotter -x^2 @3 = -(x^2)", evaluate("-x^2", 3), -9, 1e-9);
  approx("plotter 2(x+1) @3", evaluate("2(x+1)", 3), 8, 1e-9);
  approx("plotter 3x @3", evaluate("3x", 3), 9, 1e-9);
  approx("plotter sin(x)+x^2 @0", evaluate("sin(x)+x^2", 0), 0, 1e-9);
  approx("plotter 2^-2", evaluate("2^-2", 0), 0.25, 1e-9);
  const segs = evaluate.sampleSegments("x^2 - 3x + 2", -10, 10, 200);
  check("plotter segments render", Array.isArray(segs) && segs.length >= 1 && segs[0].length > 10, JSON.stringify(segs && segs.length));
  // Full render (mount + draw) must not throw — this is what shipped broken.
  const root = win.document.createElement("div");
  let renderErr = null;
  try { win.TK.tools["function-graph-plotter"].render(root); } catch (e) { renderErr = e; }
  check("plotter page render does not throw", renderErr === null && root.querySelector(".stat").textContent.indexOf("Maximum call stack") === -1,
    renderErr ? renderErr.message : root.querySelector(".stat")?.textContent);
}

/* ── D2: child BMI with corrected CDC LMS rows ──────────── */
{
  const bmi = logic("bmi-for-children-and-teens-calculator");
  const r = bmi(21.5, 100, 10, "boy"); // BMI exactly 21.5
  approx("childBMI boy10 BMI", r.bmi, 21.5, 1e-9);
  approx("childBMI boy10 BMI 21.5 percentile ≈93.7", r.percentile, 93.7, 0.6);
  check("childBMI boy10 BMI 21.5 category", r.category === "Overweight", r.category);
  const med = bmi(16.6461, 100, 10, "boy"); // BMI = CDC median M for boy 10
  approx("childBMI boy10 median percentile ≈50", med.percentile, 50, 0.6);
  check("childBMI boy10 median category", med.category === "Healthy weight", med.category);
  const g = bmi(16.8623, 100, 10, "girl"); // CDC median M for girl 10
  approx("childBMI girl10 median percentile ≈50", g.percentile, 50, 0.6);
}

/* ── D3: zero vector ────────────────────────────────────── */
{
  const mag = logic("vector-magnitude-calculator");
  const z = mag([0, 0]);
  check("zero vector magnitude 0", z.magnitude === 0 && z.unitVector === null, JSON.stringify(z));
  check("zero vector step text", z.steps.join(" ").includes("Magnitude = 0. A zero vector has no direction"), z.steps.join(" | "));
  check("zero vector 3D magnitude 0", mag([0, 0, 0]).magnitude === 0);
  approx("vector 3-4 magnitude", mag([3, 4]).magnitude, 5, 1e-9);
}

/* ── D4: ratio simplifier decimals ──────────────────────── */
{
  const ratio = logic("ratio-simplifier");
  check("ratio 1.5:3 → 1:2", JSON.stringify(ratio([1.5, 3]).parts) === "[1,2]", JSON.stringify(ratio([1.5, 3]).parts));
  check("ratio scaling step shown", ratio([1.5, 3]).steps.join(" ").includes("× 10"), ratio([1.5, 3]).steps.join(" | "));
  check("ratio 0.5:2.5 → 1:5", JSON.stringify(ratio([0.5, 2.5]).parts) === "[1,5]");
  check("ratio 12:18 → 2:3", JSON.stringify(ratio([12, 18]).parts) === "[2,3]");
}

/* ── D5: oxidation numbers for ions ─────────────────────── */
{
  const ox = logic("oxidation-number-calculator");
  approx("oxidation N in NH4+ = -3", ox("NH4+", "N").oxidationNumber, -3, 1e-9);
  approx("oxidation S in SO4^2- = +6", ox("SO4^2-", "S").oxidationNumber, 6, 1e-9);
  approx("oxidation S in H2SO4 = +6", ox("H2SO4", "S").oxidationNumber, 6, 1e-9);
  approx("oxidation O in H2O2 = -1 (peroxide)", ox("H2O2", "O").oxidationNumber, -1, 1e-9);
  check("oxidation step names the charge", ox("SO4^2-", "S").steps[0].includes("-2"), ox("SO4^2-", "S").steps[0]);
}

/* ── D6: atom & electron counter for ions ───────────────── */
{
  const count = logic("atom-and-electron-counter");
  const so4 = count("SO4^2-");
  check("SO4^2- protons 48", so4.totalProtons === 48, so4.totalProtons);
  check("SO4^2- electrons 50", so4.totalElectrons === 50, so4.totalElectrons);
  check("SO4^2- charge step", so4.steps.join(" ").includes("extra electron"), so4.steps.join(" | "));
  check("Fe3+ electrons 23", count("Fe3+").totalElectrons === 23, count("Fe3+").totalElectrons);
  check("NH4+ electrons 10", count("NH4+").totalElectrons === 10);
  check("H2SO4 neutral electrons 50", count("H2SO4").totalElectrons === 50);
}

/* ── D7 + D8: mirror text / signed magnification ────────── */
{
  const mirror = logic("mirror-equation-calculator");
  const m = mirror.solve({ f: 10, u: 30, v: null });
  approx("mirror v", m.v, 15, 1e-9);
  const mText = m.steps.join(" ");
  check("mirror real image text corrected", mText.includes("in front of the mirror") && mText.includes("same side as the object"), mText);
  check("mirror text has no 'opposite side'", !mText.includes("opposite side"), mText);
  approx("mirror magnification signed -0.5", m.magnification, -0.5, 1e-9);
  const lens = logic("lens-equation-calculator");
  const l = lens.solve({ f: 10, u: 30, v: null });
  approx("lens v", l.v, 15, 1e-9);
  approx("lens magnification signed -0.5", l.magnification, -0.5, 1e-9);
  check("lens image type inverted", l.imageType === "real and inverted", l.imageType);
  check("lens step explains inversion", l.steps.join(" ").includes("inverted"), l.steps.join(" | "));
}

/* ── D9: stoichiometry / limiting balance check ─────────── */
{
  const stoich = logic("stoichiometry-calculator");
  const auto = stoich.moles("H2 + O2 -> H2O", "H2", 1, "H2O");
  approx("stoich auto-balanced moles", auto.toMoles, 1, 1e-9);
  check("stoich says it balanced first", auto.steps.join(" ").includes("balanced first") && auto.steps.join(" ").includes("2H2 + O2"), auto.steps.join(" | "));
  approx("stoich balanced input unchanged", stoich.moles("2H2 + O2 -> 2H2O", "H2", 4, "H2O").toMoles, 4, 1e-9);
  const lim = logic("limiting-reagent-finder");
  const lr = lim("H2 + O2 -> H2O", { H2: 3, O2: 2 });
  check("limiting auto-balanced limiting reagent", lr.limiting === "H2", lr.limiting);
  approx("limiting auto-balanced produced H2O", lr.produced.H2O, 3, 1e-9);
  approx("limiting auto-balanced leftover O2", lr.remaining.O2, 0.5, 1e-9);
  throws("stoich unbalanceable throws", () => stoich.moles("H2 + O2 -> CO2", "H2", 1, "CO2"));
}

/* ── D10: energy converter formatting ───────────────────── */
{
  const energy = logic("energy-unit-converter-science");
  const e = energy(100, "cal", "J");
  approx("energy 100 cal in J", e.result, 418.4, 1e-9);
  check("energy steps have no raw float leak", !e.steps.join(" ").includes("418.40000000000003") && e.steps.join(" ").includes("418.4 J"), e.steps.join(" | "));
  approx("energy 1 kWh in J", energy(1, "kWh", "J").result, 3600000, 1e-6);
}

/* ── D11: simultaneous equations ────────────────────────── */
{
  const s2 = logic("simultaneous-equations-two-variable");
  check("sim2 coincident → infinitely many", s2(1, 1, 5, 2, 2, 10).note === "infinitely many solutions", s2(1, 1, 5, 2, 2, 10).note);
  check("sim2 parallel → no solution", s2(1, 1, 5, 1, 1, 6).note === "no solution", s2(1, 1, 5, 1, 1, 6).note);
  const ok2 = s2(1, 1, 5, 1, -1, 1);
  check("sim2 normal solve", ok2.x === 3 && ok2.y === 2, JSON.stringify(ok2));
  const s3 = logic("simultaneous-equations-three-variable");
  check("sim3 dependent → infinitely many", s3([[1, 1, 1, 6], [2, 2, 2, 12], [1, -1, 0, 0]]).note === "infinitely many solutions",
    s3([[1, 1, 1, 6], [2, 2, 2, 12], [1, -1, 0, 0]]).note);
  check("sim3 inconsistent → no solution", s3([[1, 1, 1, 6], [1, 1, 1, 7], [1, -1, 0, 0]]).note === "no solution",
    s3([[1, 1, 1, 6], [1, 1, 1, 7], [1, -1, 0, 0]]).note);
}

/* ── D12: divisibility floor division ───────────────────── */
{
  const div = logic("divisibility-checker");
  const neg = div(-100, 7);
  check("divisibility -100/7 quotient -15", neg.quotient === -15, neg.quotient);
  check("divisibility -100/7 remainder 5", neg.remainder === 5, neg.remainder);
  check("divisibility identity holds", 7 * neg.quotient + neg.remainder === -100);
  const pos = div(100, 7);
  check("divisibility 100/7", pos.quotient === 14 && pos.remainder === 2, JSON.stringify(pos));
}

/* ── D13: modular power + inverse modes ─────────────────── */
{
  const mod = logic("modular-arithmetic-tool");
  check("mod -3 mod 5 = 2", mod(-3, 5).remainder === 2);
  check("mod power 2^10 mod 1000 = 24", mod.power(2, 10, 1000).result === 24, mod.power(2, 10, 1000).result);
  check("mod power 3^4 mod 5 = 1", mod.power(3, 4, 5).result === 1);
  check("mod inverse 3 mod 7 = 5", mod.inverse(3, 7).inverse === 5, mod.inverse(3, 7).inverse);
  throws("mod inverse 2 mod 4 does not exist", () => mod.inverse(2, 4));
}

/* ── D14: determinant / inverse 1×1 and 4×4 ─────────────── */
{
  const det = logic("matrix-determinant-calculator");
  approx("det [[7]] = 7", det([[7]]).det, 7, 1e-9);
  approx("det diag(1,2,3,4) = 24", det([[1, 0, 0, 0], [0, 2, 0, 0], [0, 0, 3, 0], [0, 0, 0, 4]]).det, 24, 1e-9);
  approx("det 2x2 unchanged", det([[1, 2], [3, 4]]).det, -2, 1e-9);
  approx("det 4x4 identity = 1", det([[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]).det, 1, 1e-9);
  throws("det 6x6 refused", () => det([[1, 0, 0, 0, 0, 0], [0, 1, 0, 0, 0, 0], [0, 0, 1, 0, 0, 0], [0, 0, 0, 1, 0, 0], [0, 0, 0, 0, 1, 0], [0, 0, 0, 0, 0, 1]]));
  const inv = logic("matrix-inverse-calculator");
  approx("inverse [[7]] = 1/7", inv([[7]]).inverse[0][0], 1 / 7, 1e-6);
  const inv4 = inv([[2, 0, 0, 0], [0, 2, 0, 0], [0, 0, 2, 0], [0, 0, 0, 2]]);
  approx("inverse 4x4 diag(2) entry", inv4.inverse[0][0], 0.5, 1e-9);
  approx("inverse 2x2 known", inv([[1, 2], [3, 4]]).inverse[0][0], -2, 1e-9);
  throws("inverse singular throws", () => inv([[1, 2], [2, 4]]));
}

/* ── Judge H (b15-text): readability clamping ───────────── */
{
  const read = logic("readability-checker");
  const easy = read("The cat sat on the mat. The dog ran to the park. Sam has a red ball. We all like to play.");
  check("readability FRE clamped to 100", easy.fleschReadingEase === 100 && easy.fleschReadingEase <= 100, easy.fleschReadingEase);
  check("readability raw FRE kept (>100 proves clamping)", easy.fleschReadingEaseRaw > 100, easy.fleschReadingEaseRaw);
  check("readability grades floored at 0", Object.values(easy.grades).every(g => g >= 0), JSON.stringify(easy.grades));
  check("readability consensus grade >= 0", easy.consensusGrade >= 0, easy.consensusGrade);
}

console.log(`audit-fixes-f: ${passed} passed, ${failed} failed`);
if (failures.length) { console.log(failures.map(f => "  ✗ " + f).join("\n")); process.exit(1); }
win.close();
