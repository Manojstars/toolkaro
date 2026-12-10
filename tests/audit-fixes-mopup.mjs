// ToolKaro audit fixes — MOP-UP builder verification tests.
// Standalone: node tests/audit-fixes-mopup.mjs  (exit 0 = all checks pass)
// Covers the cross-file fixes no single-slice builder could land:
//   file-type-detector ZIP refinement (b3-util), batch2 PDF/image/file
//   tools, zip-creator (misc), file-inspector (misc), the 61-code quiz
//   bank (b9-nets), and the bundled Caveat handwriting font (b14).
// Loads one built tool page in jsdom (same stub pattern as tests/smoke.mjs)
// — every page loads every tool module, so all logics are reachable.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, statSync } from "node:fs";
import { extname, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";
import { webcrypto } from "node:crypto";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".xml": "application/xml", ".txt": "text/plain", ".webmanifest": "application/manifest+json" };
const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (path.endsWith("/")) path += "index.html";
    const file = join(ROOT, path);
    if (!existsSync(file)) { res.writeHead(404); res.end("nf"); return; }
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": MIME[extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch { res.writeHead(500); res.end("err"); }
});
await new Promise(r => server.listen(0, r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

let passed = 0, failed = 0;
const failures = [];
function check(name, cond, extra) {
  if (cond) { passed++; console.log("  ✓ " + name); }
  else { failed++; failures.push(name + (extra ? " — " + extra : "")); console.log("  ✗ " + name + (extra ? " — " + extra : "")); }
}

function stubWindow(window) {
  if (!window.crypto || !window.crypto.subtle) Object.defineProperty(window, "crypto", { value: webcrypto });
  window.URL.createObjectURL = () => "blob:stub";
  window.URL.revokeObjectURL = () => {};
  window.setImmediate = (fn, ...args) => setTimeout(() => fn(...args), 0);
  window.clearImmediate = (id) => clearTimeout(id);
  if (typeof window.structuredClone !== "function") window.structuredClone = (v) => structuredClone(v);
  if (typeof window.ReadableStream !== "function") window.ReadableStream = ReadableStream;
  if (typeof window.WritableStream !== "function") window.WritableStream = WritableStream;
  if (typeof window.TransformStream !== "function") window.TransformStream = TransformStream;
  window.navigator.clipboard = { writeText: () => Promise.resolve() };
  window.print = () => {};
  const fakeCtx = new Proxy({}, {
    get(t, prop) {
      if (prop === "measureText") return () => ({ width: 42 });
      if (prop === "canvas") return null;
      if (typeof prop === "string") return t[prop] !== undefined ? t[prop] : (() => {});
      return undefined;
    },
    set(t, prop, v) { t[prop] = v; return true; }
  });
  window.HTMLCanvasElement.prototype.getContext = () => fakeCtx;
  window.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new window.Blob(["png"], { type: "image/png" })); };
  window.HTMLCanvasElement.prototype.toDataURL = () => "data:image/png;base64,AA==";
}

const vc = new VirtualConsole();
vc.on("jsdomError", () => {});
const dom = await JSDOM.fromURL(`${BASE}tools/file-type-detector/`, {
  runScripts: "dangerously", resources: "usable", pretendToBeVisual: true,
  virtualConsole: vc, beforeParse: stubWindow
});
await new Promise(r => {
  if (dom.window.document.readyState === "complete") r();
  else dom.window.addEventListener("load", r);
  setTimeout(r, 5000);
});
await new Promise(r => setTimeout(r, 120));
const win = dom.window;
const L = id => win.TK.tools[id] && win.TK.tools[id].logic;
check("harness: TK + JSZip + PDFLib loaded", !!(win.TK && win.JSZip && win.PDFLib));

// ── 1. file-type-detector: synthetic DOCX zip → Word document, match ──
win.__docx = win.eval(`(async () => {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", "<Types/>");
  zip.file("word/document.xml", "<w:document/>");
  const bytes = await zip.generateAsync({ type: "uint8array" });
  const logic = window.TK.tools["file-type-detector"].logic;
  const r = await logic.detectAsync(bytes, "report.docx");
  const wrong = await logic.detectAsync(bytes, "report.zip");
  const xlsxZip = new JSZip(); xlsxZip.file("xl/workbook.xml", "<workbook/>");
  const xb = await xlsxZip.generateAsync({ type: "uint8array" });
  const xr = await logic.detectAsync(xb, "book.xlsx");
  const plainZip = new JSZip(); plainZip.file("a.txt", "hi");
  const pb = await plainZip.generateAsync({ type: "uint8array" });
  const pr = await logic.detectAsync(pb, "bundle.zip");
  return { r, wrong, xr, pr };
})()`);
const dx = await win.__docx;
check("detector: docx zip identified as Word document", dx.r.type === "Word document (.docx)", dx.r.type);
check("detector: docx extension matches (no false alarm)", dx.r.match === true, JSON.stringify(dx.r));
check("detector: docx bytes named .zip DO mismatch", dx.wrong.match === false);
check("detector: xlsx zip identified as Excel", /Excel/.test(dx.xr.type) && dx.xr.match === true, dx.xr.type);
check("detector: plain zip stays ZIP archive", dx.pr.type === "ZIP archive" && dx.pr.match === true, dx.pr.type);
const DET = L("file-type-detector");
check("detector: refineZip epub", !!(DET.refineZip && DET.refineZip(["META-INF/container.xml", "OEBPS/content.opf"]) || {}).ext === "epub" || /EPUB/.test((DET.refineZip(["META-INF/container.xml", "OEBPS/content.opf"]) || {}).type || ""));
check("detector: interpret names the format", /PDF document/.test(DET.interpret(new Uint8Array([0x25, 0x50, 0x44, 0x46]), "x.pdf")));

// ── 2. batch-rename collision: suffix BEFORE extension ──
const REN = L("batch-rename");
const deduped = REN.dedupe(["photo.jpg", "photo.jpg", "photo.jpg"]);
check("batch-rename: collision becomes 'photo (2).jpg'", deduped[1].name === "photo (2).jpg", deduped[1].name);
check("batch-rename: third collision 'photo (3).jpg', first untouched", deduped[2].name === "photo (3).jpg" && deduped[0].name === "photo.jpg" && deduped[0].collided === false);
check("batch-rename: tokens still work", REN.applyPattern("photo.jpg", "img-{n:3}{ext}", 7, "2026-06-15") === "img-007.jpg");

// ── 3. zip-creator name dedupe (tools-misc) ──
const zipNames = L("zip-creator");
check("zip-creator: duplicates suffixed before extension",
  typeof zipNames === "function" && JSON.stringify(zipNames([{ name: "report.pdf" }, { name: "report.pdf" }, { name: "a.txt" }])) === JSON.stringify(["report.pdf", "report (2).pdf", "a.txt"]));

// ── 4. text-to-pdf: WinAnsi cleaning preserves é / “ ” ──
const TTP = L("text-to-pdf");
const cleaned = TTP.cleanForPdf("Café “quoted” – dash ₹5");
check("text-to-pdf: é preserved", cleaned.includes("é"), cleaned);
check("text-to-pdf: curly quotes preserved", cleaned.includes("“") && cleaned.includes("”"), cleaned);
check("text-to-pdf: en-dash preserved, rupee mapped", cleaned.includes("–") && cleaned.includes("Rs.5"), cleaned);
check("text-to-pdf: empty input throws", (() => { try { TTP.buildPdf("   "); return false; } catch (e) { return true; } })());
win.__pdf = win.eval(`window.TK.tools["text-to-pdf"].logic.buildPdf("Café line one").then(b => ({ n: b.length, head: String.fromCharCode(b[0], b[1], b[2], b[3]) }))`);
const pdfBytes = await win.__pdf;
check("text-to-pdf: buildPdf returns a real PDF", pdfBytes.head === "%PDF" && pdfBytes.n > 200, JSON.stringify(pdfBytes));

// ── 5. pdf-to-text: line structure from items ──
const itemsToText = L("pdf-to-text");
const item = (str, y) => ({ str, transform: [1, 0, 0, 1, 72, y] });
const fixture = [item("Hello", 700), item("world", 700), item("second line", 686), item("third line", 672), item("new para", 600)];
const extracted = itemsToText(fixture);
check("pdf-to-text: items on one baseline join into one line", extracted.split("\n")[0] === "Hello world", JSON.stringify(extracted));
check("pdf-to-text: distinct baselines become distinct lines", extracted.includes("second line\nthird line"), JSON.stringify(extracted));
check("pdf-to-text: big gap becomes a blank line", extracted.includes("third line\n\nnew para"), JSON.stringify(extracted));

// ── 6. delete-pdf-pages spec parser ──
const parseSpec = L("delete-pdf-pages");
const plan = parseSpec("2, 4-6, 99", 5);
check("delete-pdf-pages: in-range pages parsed", JSON.stringify(plan.remove) === JSON.stringify([2, 4, 5]), JSON.stringify(plan));
check("delete-pdf-pages: out-of-range pages reported", JSON.stringify(plan.outOfRange) === JSON.stringify([6, 99]), JSON.stringify(plan.outOfRange));
check("delete-pdf-pages: bad token throws", (() => { try { parseSpec("x", 5); return false; } catch (e) { return true; } })());

// ── 7. Image tools: strength / threshold / Otsu / svg ──
const IMG = win.TKB2.IMG;
function fakeData(pixels) { return { data: new Uint8ClampedArray(pixels) }; }
const gHalf = fakeData([100, 150, 200, 255]);
IMG.grayscale(gHalf, 0.5);
const lum = 0.299 * 100 + 0.587 * 150 + 0.114 * 200;
check("grayscale: 50% strength blends halfway", Math.abs(gHalf.data[0] - (100 + (lum - 100) * 0.5)) < 1.5, String(gHalf.data[0]));
const sHalf = fakeData([100, 150, 200, 255]);
IMG.sepia(sHalf, 0);
check("sepia: 0% strength leaves pixels untouched", sHalf.data[0] === 100 && sHalf.data[1] === 150 && sHalf.data[2] === 200);
const thr = fakeData([200, 200, 200, 255, 100, 100, 100, 255]);
IMG.threshold(thr, 180);
check("threshold: cutoff parameter honoured", thr.data[0] === 255 && thr.data[4] === 0, String(thr.data[0]) + "/" + String(thr.data[4]));
const bimodal = fakeData([].concat(...Array.from({ length: 50 }, () => [10, 10, 10, 255]), ...Array.from({ length: 50 }, () => [240, 240, 240, 255])));
const otsuT = IMG.otsu(bimodal);
check("threshold: Otsu splits a bimodal image between the modes", otsuT >= 10 && otsuT < 240, String(otsuT));
const svgSize = L("svg-to-png");
check("svg-to-png: viewBox parsed when no width/height", svgSize('<svg viewBox="0 0 24 24"></svg>').width === 24 && svgSize('<svg viewBox="0 0 24 24"></svg>').height === 24);
check("svg-to-png: intrinsic size wins when present", svgSize('<svg width="100" height="50" viewBox="0 0 24 24"></svg>').width === 100);

// ── 8. File tools: hash compare, text diff, duplicate planning, hex, archive ──
const HASH = L("file-hash-checksum");
check("file-hash: expected-hash compare is case/space-insensitive", HASH.hashesMatch("AB CD 12", "abcd12") === true && HASH.hashesMatch("abcd12", "abcd13") === false);
check("file-hash: SHA family offered", HASH.algorithms.includes("SHA-512") && HASH.algorithms.includes("SHA-1"));
const diff = L("file-compare");
const d = diff("a\nb\nb\nc", "a\nb\nc\nc");
check("file-compare: multiset line diff counts repeats", d.onlyInA === 1 && d.onlyInB === 1 && d.identical === false, JSON.stringify(d));
const DUP = L("duplicate-file-finder");
const groups = DUP.sizeGroups([{ name: "a", size: 5 }, { name: "b", size: 5 }, { name: "c", size: 9 }]);
check("duplicate-finder: only same-size files are hash candidates", Object.keys(groups).length === 1 && groups[5].length === 2);
check("duplicate-finder: reclaimable space computed", DUP.reclaimable([{ size: 100, files: [1, 2, 3] }]) === 200);
const ARCH = L("archive-browser");
check("archive-browser: binary guard flags replacement-char soup", ARCH.looksBinary("�".repeat(50) + "text") === true && ARCH.looksBinary("plain text entry") === false);

// ── 9. HTTP status quiz: full bank, agrees with the reference ──
const quiz = L("http-status-practice-quiz");
check("quiz: bank has at least 40 codes", quiz.STATUS_QUIZ.length >= 40, String(quiz.STATUS_QUIZ.length));
const refCodes = new Set(L("http-status-reference").codes.map(c => c[0]));
check("quiz: every quiz code exists in the reference set", quiz.STATUS_QUIZ.every(q => refCodes.has(q.code)));
check("quiz: reference set is the full 61", refCodes.size === 61, String(refCodes.size));
const qs = quiz.makeStatusQuiz(3, 10);
check("quiz: seeded quiz builds with valid answer keys", qs.length === 10 && qs.every(q => q.options[q.answerIndex] && q.options.length === 4));

// ── 10. Handwriting: bundled Caveat font is really there and wired ──
const fontPath = join(ROOT, "vendor", "fonts", "Caveat.ttf");
check("handwriting: Caveat.ttf bundled in vendor/fonts", existsSync(fontPath) && statSync(fontPath).size > 100000);
check("handwriting: OFL license note bundled", existsSync(join(ROOT, "vendor", "fonts", "Caveat-OFL.txt")));
const b14src = await readFile(join(ROOT, "js", "tools-b14-careerplus.js"), "utf8");
check("handwriting: tool wires @font-face to the bundled font", b14src.includes('font-family: "Caveat"') && b14src.includes("vendor/fonts/Caveat.ttf"));
check("handwriting: canvas renders in Caveat", b14src.includes('"Caveat", "Segoe Script"'));

console.log(`\nMOP-UP: ${passed} passed, ${failed} failed`);
if (failures.length) { console.log("FAILURES:\n - " + failures.join("\n - ")); }
server.close();
process.exit(failed ? 1 : 0);
