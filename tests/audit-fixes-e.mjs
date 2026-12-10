// Audit fixes — Builder E (Utilities + Business) regression tests.
// Standalone: node tests/audit-fixes-e.mjs  (exit 0 = all pass)
// Loads js/core.js + Builder E's modules into jsdom and probes
// TK.tools[id].logic with hand-computed known answers, including every
// probe value from audit/judge-e-utilities-business.md.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { webcrypto } from "node:crypto";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "dangerously", pretendToBeVisual: true });
const { window } = dom;
if (!window.crypto || !window.crypto.subtle) Object.defineProperty(window, "crypto", { value: webcrypto });
window.URL.createObjectURL = () => "blob:stub";
window.URL.revokeObjectURL = () => {};
window.print = () => {};
window.HTMLCanvasElement.prototype.getContext = function () {
  return new Proxy({}, { get(t, p) { if (p === "measureText") return () => ({ width: 42 }); if (p === "canvas") return null; return t[p] !== undefined ? t[p] : (() => {}); }, set(t, p, v) { t[p] = v; return true; } });
};
window.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new window.Blob(["png"], { type: "image/png" })); };

for (const f of ["vendor/qrcode.min.js", "js/core.js", "js/tools-calc.js", "js/tools-business.js", "js/tools-batch2.js",
  "js/tools-b3-util.js", "js/tools-b13-food.js", "js/tools-b13-money.js", "js/tools-b13-time.js", "js/tools-b13-travel.js",
  "js/tools-b14-home.js", "js/tools-b14-indiamoney.js", "js/tools-b14-careerplus.js"]) {
  window.eval(readFileSync(join(ROOT, f), "utf8"));
}
const TK = window.TK;
let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; } else { failed++; console.log("FAIL: " + name + (extra ? " — " + extra : "")); }
}
function throws(name, fn) { try { fn(); check(name, false, "did not throw"); } catch (e) { check(name, true); } }
function approx(name, got, want, tol) { check(name, Math.abs(got - want) <= (tol || 0.01), "got " + got + ", want " + want); }
const L = id => TK.tools[id].logic;

// ── P0: age calculator (canonical anniversary algorithm) ──
// Judge probe: 2000-01-31 -> 2000-03-01. Jan 31 + 1 month clamps to
// 29 Feb 2000 (leap year); 1 day remains to 1 Mar => 0y 1m 1d, and
// the total span is 30 days. (The old code printed -1 days.)
{
  const a = L("age-calculator")("2000-01-31", new window.Date("2000-03-01T00:00:00"));
  check("age month-end clamp", a.years === 0 && a.months === 1 && a.days === 1, JSON.stringify(a));
  check("age total days", a.totalDays === 30, String(a.totalDays));
  const b = L("age-calculator")("2000-01-15", new window.Date("2026-01-14T00:00:00"));
  check("age smoke case", b.years === 25 && b.months === 11 && b.days === 30, JSON.stringify(b));
}
// ── P0: percentage change from 0 must throw, not print Infinity ──
throws("percentage change from 0 throws", () => L("percentage-calculator")("change", 0, 50));
approx("percentage change 100->125", L("percentage-calculator")("change", 100, 125), 25);
// ── P0: fraction zero denominator ──
throws("fraction 1/0 throws", () => L("fraction-calculator")(1, 0, 1, 3, "add"));
{
  const r = L("fraction-calculator")(1, 2, 1, 3, "add");
  check("fraction 1/2+1/3=5/6", r.n === 5 && r.d === 6 && Math.abs(r.decimal - 5 / 6) < 1e-9, JSON.stringify(r));
}
// ── P0: CAGR guards ──
throws("cagr 0 years throws", () => L("cagr-calculator")(100, 200, 0));
throws("cagr 0 start throws", () => L("cagr-calculator")(0, 200, 5));
throws("cagr negative end throws", () => L("cagr-calculator")(100, -5, 5));
approx("cagr 100->121 in 2y = 10%", L("cagr-calculator")(100, 121, 2), 10);
// ── P0: ratio decimal simplification ──
check("ratio 2.5:5 = 1:2", L("ratio-calculator")(2.5, 5).simplified === "1 : 2", L("ratio-calculator")(2.5, 5).simplified);
check("ratio 4:6 = 2:3", L("ratio-calculator")(4, 6).simplified === "2 : 3");
// ── P0: running pace carry (59.99 min / 10 km must not print 5:60) ──
{
  const p = L("running-pace-calculator")(59.99, 10);
  check("pace carry 59.99/10 = 6:00", p.pace === "6:00", p.pace);
  const p2 = L("running-pace-calculator")(55, 10);
  check("pace 55/10 = 5:30", p2.pace === "5:30", p2.pace);
}
// ── P0: part-time tax estimator, judge probe at ₹20L ──
// Correct old-regime tax on ₹20,00,000 = 12,500 + 1,00,000 + 3,00,000
// = ₹4,12,500 + 4% cess = ₹4,29,000 (old defaults gave ₹3,25,000).
{
  const slabs = "0,250000,0\n250000,500000,5\n500000,1000000,20\n1000000,,30"; // the shipped default table
  const r = L("part-time-income-tax-estimator")({ income: 2000000, deductions: 0, cessPct: 4, slabs });
  approx("tax estimator ₹20L total", r.total, 429000, 0.01);
  approx("tax estimator ₹20L tax pre-cess", r.tax, 412500, 0.01);
}
// ── P0: CTC to in-hand — new-regime FY2024-25 slabs + PF ceiling ──
// ₹12L CTC, 40% basic: PF at the ₹15,000/mo ceiling = ₹21,600/yr/side.
// Taxable = gross 11,78,400 − 75,000 std deduction = 11,03,400.
// New-regime tax = 20,000 (3–7L) + 30,000 (7–10L) + 15%×1,03,400
// = 65,510; +4% cess = 68,130.40.
{
  const slabs = "0,300000,0\n300000,700000,5\n700000,1000000,10\n1000000,1200000,15\n1200000,1500000,20\n1500000,,30";
  const r = L("ctc-to-inhand-salary-calculator")({ ctc: 1200000, basicPct: 40, hraPctOfBasic: 50, professionalTaxMonthly: 200, deductions: 75000, cessPct: 4, slabs });
  approx("ctc PF ceiling employer", r.employerPF, 21600, 0.01);
  approx("ctc PF ceiling employee", r.employeePF, 21600, 0.01);
  approx("ctc taxable", r.taxable, 1103400, 0.01);
  approx("ctc tax total incl cess", r.taxTotal, 68130.40, 0.01);
  const full = L("ctc-to-inhand-salary-calculator")({ ctc: 1200000, basicPct: 40, hraPctOfBasic: 50, professionalTaxMonthly: 200, deductions: 75000, cessPct: 4, slabs, pfOnCeiling: false });
  approx("ctc PF full-basic basis", full.employerPF, 57600, 0.01);
}
// ── P0: roman numeral strict validation ──
throws("roman IC rejected", () => L("roman-numeral-converter")("IC", false));
throws("roman IIII rejected", () => L("roman-numeral-converter")("IIII", false));
check("roman MMXXVI = 2026", L("roman-numeral-converter")("MMXXVI", false) === 2026);
check("roman 2026 -> MMXXVI", L("roman-numeral-converter")(2026, true) === "MMXXVI");
// ── P0: world clock renders times, not the .out null error ──
{
  const root = window.document.createElement("div");
  TK.tools["world-clock"].render(root);
  const txt = root.textContent;
  check("world-clock renders zones", /Kolkata/.test(txt) && /\d{1,2}:\d{2}/.test(txt), txt.slice(0, 120));
  check("world-clock no error text", !/Cannot set properties|hit a problem/.test(txt), txt.slice(0, 120));
}
// ── P1: receipt / quote rebuilds (shared doc engine) ──
{
  const t = L("receipt-generator")([{ qty: 2, rate: 500 }, { qty: 1, rate: 250 }], 18);
  check("receipt totals", t.subtotal === 1250 && t.tax === 225 && t.total === 1475, JSON.stringify(t));
  const rRoot = window.document.createElement("div");
  TK.tools["receipt-generator"].render(rRoot);
  check("receipt has number/date/payment", /REC-001/.test(rRoot.textContent) && /Payment method/.test(rRoot.innerHTML) && /type="date"/.test(rRoot.innerHTML));
  check("receipt has qty items", rRoot.querySelectorAll(".item-row").length >= 2);
  check("receipt no popup print", !/window\.open/.test(TK.tools["receipt-generator"].render.toString()));
  const qRoot = window.document.createElement("div");
  TK.tools["quote-generator"].render(qRoot);
  check("quote has validity + terms", /Valid until/.test(qRoot.innerHTML) && /Terms/.test(qRoot.innerHTML) && /QUO-001/.test(qRoot.textContent));
}
// ── P1: invoice generator — GSTIN / HSN / CGST-SGST split ──
{
  const root = window.document.createElement("div");
  TK.tools["invoice-generator"].render(root);
  check("invoice has GSTIN + HSN + split", /GSTIN/.test(root.innerHTML) && /HSN\/SAC/.test(root.innerHTML) && /CGST/.test(root.innerHTML) && /Due/.test(root.innerHTML), root.innerHTML.slice(0, 200));
}
// ── P1: GST IGST mode + BMI range + unit conventions ──
{
  const g = L("gst-calculator")(10000, 18, "igst-add");
  check("gst igst", g.igst === 1800 && g.cgst === 0 && g.total === 11800, JSON.stringify(g));
  const b = L("bmi-calculator")(70, 170);
  approx("bmi healthy low", b.healthyLow, 53.465, 0.01);
  approx("bmi healthy high", b.healthyHigh, 71.961, 0.01);
  check("unit data decimal labelled 1000", L("unit-converter")("data", 1, "GB", "MB") === 1000);
  approx("unit pressure psi->Pa", L("unit-converter")("pressure", 1, "psi", "Pa"), 6894.757, 0.001);
  approx("data-storage binary 1024 MiB = 1 GiB", L("data-storage-converter")(1024, "Mebibytes (MiB)", "Gibibytes (GiB)"), 1, 1e-9);
  approx("area gaj: 1 sq yd = 9 sq ft", L("area-converter")(1, "Sq yards (gaj)", "Sq feet"), 9, 0.01);
}
// ── P1: QR scanner jsQR fallback is present and actually decodes ──
{
  const caps = L("qr-code-scanner").capabilities();
  check("scanner reports jsQR fallback", caps.jsQR === true && caps.any === true, JSON.stringify(caps));
  // Build a pixel array from the vendored QR generator's module matrix
  // and decode it with the vendored jsQR — a real round-trip.
  const qr = window.qrcode(0, "M"); qr.addData("HELLO-TOOLKARO"); qr.make();
  const n = qr.getModuleCount(), scale = 4, quiet = 4, size = (n + quiet * 2) * scale;
  const data = new window.Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < data.length; i += 4) { data[i] = data[i + 1] = data[i + 2] = 255; data[i + 3] = 255; }
  for (let r2 = 0; r2 < n; r2++) for (let c2 = 0; c2 < n; c2++) if (qr.isDark(r2, c2))
    for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) {
      const idx = (((r2 + quiet) * scale + y) * size + (c2 + quiet) * scale + x) * 4;
      data[idx] = data[idx + 1] = data[idx + 2] = 0;
    }
  const decoded = window.jsQR(data, size, size);
  check("jsQR decodes a generated QR", decoded && decoded.data === "HELLO-TOOLKARO", decoded && decoded.data);
}
// ── P2/P3: gratuity relabel, PPF cap, EPF split + projection ──
{
  const g = L("gratuity-calculator")({ monthlySalary: 30000, years: 10, months: 0 });
  approx("gratuity 15/26 x 30k x 10y", g.gratuity, 173076.92, 0.01);
  const big = L("gratuity-calculator")({ monthlySalary: 200000, years: 20, months: 0 });
  approx("gratuity above 20L paid in full", big.payable, 2307692.31, 0.01);
  approx("gratuity taxable excess", big.taxableExcess, 307692.31, 0.01);
  const ppf = L("ppf-calculator")({ annualDeposit: 150000, ratePct: 7.1, years: 15 });
  approx("ppf maturity at cap", ppf.maturity, 4068209, 2);
  check("ppf over-cap flag", L("ppf-calculator")({ annualDeposit: 500000, ratePct: 7.1, years: 15 }).overCap === true);
  const epf = L("epf-calculator")({ monthlyWage: 50000 });
  approx("epf employee at ceiling wage 15k", epf.employee, 1800, 0.01);
  approx("epf EPS", epf.eps, 1249.50, 0.01);
  approx("epf employer EPF", epf.employerEPF, 550.50, 0.01);
  const proj = L("epf-calculator")({ monthlyWage: 15000, projectionYears: 10, projectionRatePct: 8.25 });
  check("epf projection corpus > contributions", proj.projection && proj.projection.corpus > proj.projection.contributed, JSON.stringify(proj.projection));
}
// ── P2: mortgage rebuild, commission slabs, average stats ──
{
  const m = L("mortgage-calculator")(6250000, 20, 8.5, 20, 6, 10000);
  approx("mortgage down payment", m.down, 1250000, 0.01);
  approx("mortgage loan", m.loan, 5000000, 0.01);
  approx("mortgage stamp duty", m.stampDuty, 375000, 0.01);
  approx("mortgage LTV", m.ltv, 80, 0.01);
  const c = L("commission-calculator")(1000000, [{ upTo: 500000, rate: 3 }, { upTo: null, rate: 5 }], 30000);
  approx("commission slabbed", c.commission, 40000, 0.01);
  approx("commission total with base", c.total, 70000, 0.01);
  const s = L("average-calculator")([2, 4, 4, 4, 5, 5, 7, 9]);
  check("average mean/median/mode/std", s.mean === 5 && s.median === 4.5 && s.mode.join() === "4" && Math.abs(s.stdDev - 2) < 1e-9, JSON.stringify(s));
}
// ── P2: duration headline rounding (rendered) ──
{
  const root = window.document.createElement("div");
  TK.tools["duration-calculator"].render(root);
  check("duration headline rounded", !/2\.3541666666666665/.test(root.textContent) && /2\.35 days/.test(root.textContent), root.textContent.slice(0, 100));
}
// ── P2: weather feels-like, pet-age cat chart, meal diet, tracker formulas ──
{
  const w = L("weather-clothing-guide-maker")({ tempC: 0, condition: "dry", windKmh: 30 });
  approx("wind chill feels-like", w.feelsLikeC, -6.5, 0.3);
  check("wind chill band from feels-like", w.band === "Freezing", w.band);
  const cat = L("pet-age-calculator")({ species: "cat", ageYears: 3 });
  approx("cat 3y = 29 human (15+10+4)", cat.humanYears, 29, 0.01);
  const dog = L("pet-age-calculator")({ species: "dog", size: "medium", ageYears: 3 });
  approx("dog 3y medium = 29 human", dog.humanYears, 29, 0.01);
  const veg = L("exam-week-meal-planner")({ days: 3, dailyKcal: 2200, diet: "veg" });
  check("meal plan veg has no egg", !/egg/i.test(JSON.stringify(veg.rows)), JSON.stringify(veg.rows[2]));
  const nv = L("exam-week-meal-planner")({ days: 2, dailyKcal: 2200, diet: "nonveg" });
  check("meal plan nonveg has chicken", /chicken/i.test(JSON.stringify(nv.rows)));
  const sheet = L("daily-spending-tracker-sheet-maker")({ month: "2026-01", monthlyBudget: 3100, categories: "Food,Travel" });
  check("tracker embeds SUM formulas", sheet.csv.includes("=SUM(C2:D2)") && sheet.csv.includes("=B2-E2"), sheet.csv.split("\n")[1]);
}

console.log(`audit-fixes-e: ${passed} passed, ${failed} failed`);
window.close();
process.exit(failed ? 1 : 0);
