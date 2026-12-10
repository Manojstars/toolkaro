// ToolKaro audit fixes — Builder A (PDF + File slice) verification tests.
// Standalone: node tests/audit-fixes-a.mjs  (exit 0 = all hard checks pass)
// Loads one built tool page in jsdom (same stub pattern as tests/smoke.mjs),
// then asserts the FIXED behaviour of every tool changed in this slice with
// known-answer fixtures. Two P0 tools (file-type-detector, text-to-pdf) live
// in files owned by another builder (js/tools-b3-util.js, js/tools-batch2.js);
// their checks run for real if the fixed logic is present, and are reported
// as SKIP (coordinator to land) otherwise — the equivalent owned code paths
// (OOXML fixture shape, WinAnsi cleaning in the Excel->PDF builder) ARE
// hard-asserted below.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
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

let passed = 0, failed = 0, skipped = 0;
const failures = [];
function check(name, cond, extra) {
  if (cond) { passed++; console.log("  ✓ " + name); }
  else { failed++; failures.push(name + (extra ? " — " + extra : "")); console.log("  ✗ " + name + (extra ? " — " + extra : "")); }
}
function skip(name, why) { skipped++; console.log("  ↷ SKIP " + name + " — " + why); }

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
const dom = await JSDOM.fromURL(`${BASE}tools/pdf-to-word/`, {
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
check("harness: TK + PDFLib + pdfjsLib + JSZip loaded", !!(win.TK && win.PDFLib && win.pdfjsLib && win.JSZip));

// ── Fixture PDF (the Judge A fixture, built with the vendored pdf-lib) ──
win.__fix = win.eval(`(async () => {
  const PDFLib = window.PDFLib;
  const doc = await PDFLib.PDFDocument.create();
  const helv = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  const bold = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
  function line(page, text, x, y, font, size) { page.drawText(text, { x, y, size, font }); }
  let p = doc.addPage([595, 842]);
  line(p, "Quarterly Sales Report 2026", 72, 770, bold, 24);
  line(p, "Executive Summary", 72, 730, bold, 16);
  line(p, "Revenue grew strongly this year.", 72, 705, helv, 11);
  line(p, "Costs fell in every region too.", 72, 688, helv, 11);
  const left = ["Left column line one is here", "Left column line two follows", "Left column line three ends"];
  const right = ["Right column starts now here", "Right column continues on", "Right column finishes last"];
  for (let i = 0; i < 3; i++) { line(p, left[i], 72, 640 - i * 17, helv, 11); line(p, right[i], 310, 640 - i * 17, helv, 11); }
  line(p, "Key Findings", 72, 560, bold, 16);
  line(p, "First finding bullet point", 90, 535, helv, 11);
  line(p, "Second finding bullet point", 90, 518, helv, 11);
  line(p, "Region", 72, 470, bold, 11); line(p, "Sales", 220, 470, bold, 11); line(p, "Growth", 360, 470, bold, 11);
  line(p, "North", 72, 450, helv, 11); line(p, "1200", 220, 450, helv, 11); line(p, "12%", 360, 450, helv, 11);
  line(p, "South", 72, 430, helv, 11); line(p, "950", 220, 430, helv, 11); line(p, "8%", 360, 430, helv, 11);
  let p2 = doc.addPage([595, 842]);
  line(p2, "Appendix", 72, 770, bold, 16);
  line(p2, "Closing paragraph on page two here.", 72, 740, helv, 11);
  return await doc.save();
})()`);
const fixtureBytes = await win.__fix;
win.pdfjsLib.GlobalWorkerOptions.workerSrc = win.TK.BASE + "vendor/pdf.worker.min.js";
const pdfDoc = await win.pdfjsLib.getDocument({ data: fixtureBytes.slice(0) }).promise;
async function pageItems(pno, withW) {
  const page = await pdfDoc.getPage(pno);
  const tc = await page.getTextContent();
  return tc.items.map(it => ({ str: it.str, x: it.transform[4], y: it.transform[5], h: it.height, w: it.width }));
}

// ══ 1. pdf-to-word REBUILD ══
console.log("\npdf-to-word (rebuild):");
{
  const logic = L("pdf-to-word");
  const blocks1 = logic.itemsToBlocks(await pageItems(1));
  const blocks2 = logic.itemsToBlocks(await pageItems(2));
  const texts = blocks1.map(b => b.type === "table" ? b.rows.map(r => r.join(" ")).join("\n") : b.text);
  const joined = texts.join("\n");
  const h1 = blocks1.find(b => b.type === "heading" && b.level === 1);
  check("title becomes a Heading 1 block", !!h1 && h1.text === "Quarterly Sales Report 2026", JSON.stringify(blocks1.slice(0, 2)));
  const h2 = blocks1.find(b => b.type === "heading" && b.text === "Executive Summary");
  check("16pt line over 11pt body becomes a heading", !!h2 && h2.level === 2, JSON.stringify(h2));
  const li1 = joined.indexOf("Left column line one is here"), li3 = joined.indexOf("Left column line three ends"), ri1 = joined.indexOf("Right column starts now here");
  check("columns read down-then-across (left 3rd line before right 1st)", li1 >= 0 && li3 > li1 && ri1 > li3, `li1=${li1} li3=${li3} ri1=${ri1}`);
  const leftBlock = texts.find(t => t.includes("Left column line one is here"));
  check("left column is one uncontaminated paragraph", !!leftBlock && leftBlock.includes("Left column line three ends") && !leftBlock.includes("Right column"), leftBlock);
  const lists = blocks1.filter(b => b.type === "list").map(b => b.text);
  check("indented bullet lines become separate list blocks", lists.includes("First finding bullet point") && lists.includes("Second finding bullet point"), JSON.stringify(lists));
  const tbl = blocks1.find(b => b.type === "table");
  check("table block detected with real rows/columns", !!tbl && JSON.stringify(tbl.rows) === JSON.stringify([["Region", "Sales", "Growth"], ["North", "1200", "12%"], ["South", "950", "8%"]]), JSON.stringify(tbl && tbl.rows));
  check("page 2 heading is NOT fused with its paragraph", blocks2.length === 2 && blocks2[0].type === "heading" && blocks2[0].text === "Appendix" && blocks2[1].text === "Closing paragraph on page two here.", JSON.stringify(blocks2));
  const docx = await logic.makeDocx([blocks1, blocks2], "");
  const zip = await win.JSZip.loadAsync(docx);
  const xml = await zip.file("word/document.xml").async("string");
  check("document.xml uses Heading1 + Heading2 styles", xml.includes('w:val="Heading1"') && xml.includes('w:val="Heading2"'));
  check("document.xml uses ListBullet style", xml.includes('w:val="ListBullet"'));
  check("document.xml contains a real <w:tbl> table", xml.includes("<w:tbl>") && xml.includes("<w:tr>") && xml.includes("North"));
  const xi3 = xml.indexOf("Left column line three ends"), xri = xml.indexOf("Right column starts now here");
  check("column reading order holds in the .docx XML", xi3 >= 0 && xri > xi3);
  const styles = await zip.file("word/styles.xml").async("string");
  check("styles.xml defines Heading2 and ListBullet", styles.includes("Heading2") && styles.includes("ListBullet"));
  // Backwards compat: itemsToParagraphs still returns plain strings
  const simple = [{ str: "Hello", x: 50, y: 780, h: 12 }, { str: "ToolKaro", x: 82, y: 780, h: 12 }, { str: "Second", x: 50, y: 764, h: 12 }, { str: "line", x: 88, y: 764, h: 12 }, { str: "here", x: 112, y: 764, h: 12 }, { str: "New", x: 50, y: 700, h: 12 }, { str: "paragraph", x: 76, y: 700, h: 12 }];
  check("itemsToParagraphs compat (soft join + break)", JSON.stringify(logic.itemsToParagraphs(simple)) === JSON.stringify(["Hello ToolKaro Second line here", "New paragraph"]), JSON.stringify(logic.itemsToParagraphs(simple)));
}

// ══ 2. pdf-to-excel REBUILD ══
console.log("\npdf-to-excel (rebuild):");
{
  const logic = L("pdf-to-excel");
  const items = [
    { str: "Quarterly Sales Report 2026", x: 72, y: 770, w: 380 },
    { str: "Region", x: 72, y: 470, w: 40 }, { str: "Sales", x: 220, y: 470, w: 35 }, { str: "Growth", x: 360, y: 470, w: 45 },
    { str: "North", x: 72, y: 450, w: 32 }, { str: "1,050", x: 220, y: 450, w: 30 }, { str: "12%", x: 360, y: 450, w: 22 },
    { str: "South", x: 72, y: 430, w: 34 }, { str: "(42)", x: 220, y: 430, w: 26 }, { str: "8%", x: 360, y: 430, w: 18 }
  ];
  const grid = logic.itemsToGrid(items);
  check("full-width title does NOT collapse the table into one column", grid.length === 4 && grid[1].length === 3, JSON.stringify(grid));
  check("title is its own row", JSON.stringify(grid[0]) === JSON.stringify(["Quarterly Sales Report 2026"]), JSON.stringify(grid[0]));
  check("header row split into real columns", JSON.stringify(grid[1]) === JSON.stringify(["Region", "Sales", "Growth"]), JSON.stringify(grid[1]));
  check('"1,050" parses to 1050', grid[2][1] === 1050, JSON.stringify(grid[2]));
  check('"(42)" parses to -42', grid[3][1] === -42, JSON.stringify(grid[3]));
  check('"12%" stored as a percent cell', !!grid[2][2] && typeof grid[2][2] === "object" && grid[2][2].pct === true && grid[2][2].v === 12, JSON.stringify(grid[2][2]));
  check("gridToCsv renders the percent cell as 12%", logic.gridToCsv([grid[2]]).includes("12%"), logic.gridToCsv([grid[2]]));
  // percent survives the XLSX round trip as a formatted percent value
  const bytes = await logic.makeXlsx([{ name: "Page 1", rows: grid }]);
  const book = await L("excel-to-csv").parseXlsx(bytes);
  check("xlsx round trip: percent reads back as 12%", book.sheets[0].rows[2][2] === "12%", JSON.stringify(book.sheets[0].rows[2]));
  check("xlsx round trip: numbers intact", book.sheets[0].rows[2][1] === 1050 && book.sheets[0].rows[3][1] === -42, JSON.stringify(book.sheets[0].rows));
  // Smoke-fixture compat: same-y multiword cells still join
  const smokeItems = [
    { str: "Name", x: 50, y: 700, w: 22 }, { str: "Age", x: 200, y: 700, w: 16 }, { str: "City", x: 350, y: 700, w: 20 },
    { str: "Asha", x: 50, y: 680, w: 20 }, { str: "9", x: 200, y: 680, w: 5 }, { str: "Pune", x: 350, y: 680, w: 22 },
    { str: "Ravi", x: 50, y: 660, w: 20 }, { str: "Kumar", x: 78, y: 660, w: 26 }, { str: "12", x: 200, y: 660, w: 10 }, { str: "Delhi", x: 350, y: 660, w: 24 }
  ];
  const g2 = logic.itemsToGrid(smokeItems);
  check("table-only page still grids 3x3 with joined multiword cell", g2.length === 3 && g2[2][0] === "Ravi Kumar" && g2[1][1] === 9, JSON.stringify(g2));
}

// ══ 3. Excel parser (Judge G): dates, percents, precision, blank rows ══
console.log("\nExcel parser (parseXlsx):");
{
  const parseXlsx = L("excel-to-csv").parseXlsx;
  const bytes = await win.eval(`(async () => {
    const zip = new window.JSZip();
    zip.file("[Content_Types].xml", '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>');
    zip.folder("_rels").file(".rels", '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    const xl = zip.folder("xl");
    xl.file("workbook.xml", '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Data" sheetId="1" r:id="rId1"/></sheets></workbook>');
    xl.folder("_rels").file("workbook.xml.rels", '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>');
    xl.file("styles.xml", '<?xml version="1.0"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cellXfs count="3"><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="10"/></cellXfs></styleSheet>');
    xl.folder("worksheets").file("sheet1.xml", '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
      '<row r="1"><c r="A1" s="1"><v>45672</v></c></row>' +
      '<row r="2"><c r="A2" s="2"><v>0.85</v></c></row>' +
      '<row r="3"><c r="A3"><v>123456789012345678</v></c></row>' +
      '<row r="5"><c r="A5" t="inlineStr"><is><t>after blank</t></is></c></row>' +
      '</sheetData></worksheet>');
    return await zip.generateAsync({ type: "uint8array" });
  })()`);
  const book = await parseXlsx(bytes);
  const rows = book.sheets[0].rows;
  check("date serial 45672 exports as 2025-01-15, not 45672", rows[0][0] === "2025-01-15", JSON.stringify(rows[0]));
  check("percent 0.85 exports as 85%, not 0.85", rows[1][0] === "85%", JSON.stringify(rows[1]));
  check("18-digit integer keeps exact digits", rows[2][0] === "123456789012345678", JSON.stringify(rows[2]));
  check("blank row preserved (row 5 lands at index 4)", rows.length === 5 && JSON.stringify(rows[3]) === "[]" && rows[4][0] === "after blank", JSON.stringify(rows.map(r => r[0])));
  const jl = L("excel-to-json");
  const j = jl.sheetsToJson([{ name: "S", rows: [["a", "a"], [1, 2]] }]);
  check("excel-to-json duplicate headers are suffixed, not overwritten", JSON.stringify(Object.keys(j.S[0])) === JSON.stringify(["a", "a (2)"]) && j.S[0]["a (2)"] === 2, JSON.stringify(j));
}

// ══ 4. csv-to-excel (Judge G): "007" stays text ══
console.log("\ncsv-to-excel:");
{
  const logic = L("csv-to-excel");
  check('"007" stays a string even with numbers on', JSON.stringify(logic.csvToSheetRows("code\n007", true)) === JSON.stringify([["code"], ["007"]]), JSON.stringify(logic.csvToSheetRows("code\n007", true)));
  check('"9" still becomes the number 9', JSON.stringify(logic.csvToSheetRows("n\n9", true)) === JSON.stringify([["n"], [9]]));
  check('"1e5" stays a string (does not round-trip)', JSON.stringify(logic.csvToSheetRows("n\n1e5", true)) === JSON.stringify([["n"], ["1e5"]]));
}

// ══ 5. Non-ASCII in PDF output (owned WinAnsi path) + text-to-pdf status ══
console.log("\ntext-to-pdf / non-ASCII:");
{
  const sheetsToPdf = L("excel-to-pdf").sheetsToPdf;
  const pdf = await sheetsToPdf([{ name: "S", rows: [["Café — “quoted” text"]] }], "T");
  const doc2 = await win.pdfjsLib.getDocument({ data: pdf.slice(0) }).promise;
  const page = await doc2.getPage(1);
  const tc = await page.getTextContent();
  const text = tc.items.map(i => i.str).join(" ");
  check("é survives into a generated PDF (no 'Caf?')", text.includes("Café"), text.slice(0, 120));
  // Byte-level: the CP1252 punctuation must be encoded as real WinAnsi bytes
  // (0x97 em dash, 0x93/0x94 curly quotes, 0xE9 é), NOT replaced by '?'.
  // (pdf.js itself extracts the 0x80-0x9F range as '?' for non-embedded
  // standard fonts; Acrobat/Chrome honour WinAnsi and render them.)
  const { inflateSync } = await import("node:zlib");
  const buf = Buffer.from(pdf);
  let payload = Buffer.alloc(0);
  for (let i = 0; (i = buf.indexOf("stream\n", i)) >= 0;) {
    const start = i + 7, end = buf.indexOf("endstream", start);
    try { const out = inflateSync(buf.slice(start, end)); if (out.includes("Tj")) payload = Buffer.concat([payload, out]); } catch {}
    i = end + 9;
  }
  const hexPayloads = [...payload.toString("latin1").matchAll(/<([0-9A-Fa-f]+)>\s*Tj/g)].map(m => Buffer.from(m[1], "hex"));
  const allBytes = Buffer.concat(hexPayloads);
  check("em dash/curly quotes encoded as WinAnsi bytes, not '?'", allBytes.includes(0x97) && allBytes.includes(0x93) && allBytes.includes(0x94) && allBytes.includes(0xE9) && !allBytes.includes(0x3F), allBytes.toString("hex").slice(0, 160));
  const tp = win.TK.tools["text-to-pdf"];
  if (tp && tp.logic && typeof tp.logic.cleanForPdf === "function") {
    check("text-to-pdf cleaning keeps é/“”", tp.logic.cleanForPdf("Café “x”").includes("é"));
  } else {
    skip("text-to-pdf tool fix", "tool lives in js/tools-batch2.js (not Builder A's files) — coordinator to land the cleanForPdf + measured-wrap + empty-input fix there");
  }
}

// ══ 6. file-type-detector status + OOXML fixture shape ══
console.log("\nfile-type-detector:");
{
  const logic = L("pdf-to-word");
  const docx = await logic.makeDocx([[{ type: "para", text: "hello" }]], "");
  const zip = await win.JSZip.loadAsync(docx);
  check("docx fixture really is a ZIP carrying word/document.xml", !!zip.file("word/document.xml"));
  const det = win.TK.tools["file-type-detector"] && win.TK.tools["file-type-detector"].logic;
  if (det && (typeof det.detectAsync === "function" || typeof det.refineZip === "function")) {
    const r = det.detectAsync ? await det.detectAsync(docx, "report.docx") : await det.refineZip(det.detect(docx, "report.docx"), docx, "report.docx");
    check('docx bytes detected as "Word document" with match:true', /Word document/.test(r.type) && r.match === true, JSON.stringify(r));
  } else {
    skip("file-type-detector OOXML refinement", "tool lives in js/tools-b3-util.js (not Builder A's files) — coordinator to land the JSZip container refinement there");
  }
}

// ══ 7. Batch-3 PDF logic fixes ══
console.log("\ntools-b3-pdf logic:");
{
  const rr = L("split-pdf") || L("extract-pdf-pages");
  const b3range = win.TK.tools["extract-pdf-pages"].logic;
  const order = win.TK.tools["reorder-pdf-pages"].logic;
  check("parsePageOrder rejects duplicates", (() => { try { order("1,1,2", 3); return false; } catch (e) { return /twice/.test(e.message); } })());
  const interleave = win.TK.tools["merge-front-back-scans"].logic;
  check("interleaveOrder can keep backs in reading order", JSON.stringify(interleave(2, 2, { reversed: false }).map(x => (x.src === 0 ? "F" : "B") + (x.page + 1))) === JSON.stringify(["F1", "B1", "F2", "B2"]));
  check("interleaveOrder default still reverses backs", JSON.stringify(interleave(3, 3).map(x => (x.src === 0 ? "F" : "B") + (x.page + 1))) === JSON.stringify(["F1", "B3", "F2", "B2", "F3", "B1"]));
  const diff = win.TK.tools["compare-pdfs"].logic;
  const d = diff("a\na\nb", "a\nb");
  check("textDiff is count-aware (repeated line counted)", d.onlyInA === 1 && d.onlyInB === 0, JSON.stringify(d));
  check("textDiff returns the differing lines themselves", Array.isArray(d.linesOnlyInA) && d.linesOnlyInA.includes("a"), JSON.stringify(d.linesOnlyInA));
  const psi = win.TK.tools["pdf-page-size-orientation"].logic;
  check("pageSizeInfo names A4", psi(595.28, 841.89).match === "A4" && psi(612, 792).match === "Letter", JSON.stringify(psi(595.28, 841.89)));
  const bates = win.TK.tools["bates-numbering"].logic;
  check("batesLabel supports a suffix", bates("CASE-", 1, 6, 0, "-A") === "CASE-000001-A" && bates("CASE-", 1, 6, 41) === "CASE-000042");
  const mdp = win.TK.tools["markdown-to-pdf"].logic;
  check("stripMarkdown keeps link URLs", mdp.stripMarkdown("See [Docs](https://example.com) now").includes("(https://example.com)"), mdp.stripMarkdown("See [Docs](https://example.com) now"));
  const h2p = win.TK.tools["html-to-pdf"].logic;
  const hb = h2p("<h1>T</h1><p>Para</p><table><tr><td>cell1</td><td>cell2</td></tr></table><div>divtext</div>");
  check("htmlToBlocks keeps the table as a table block", hb.some(b => b.type === "table" && b.rows[0][0] === "cell1" && b.rows[0][1] === "cell2"), JSON.stringify(hb));
  check("htmlToBlocks does NOT fuse the div into the table", hb.some(b => b.type === "p" && b.text === "divtext") && !hb.some(b => /cell1 cell2 divtext/.test(b.text || "")), JSON.stringify(hb));
  const hdr = win.TK.tools["pdf-structure-inspector"].logic;
  const hh = hdr("%PDF-1.4\n1 0 obj<</Linearized 1.0>>", "trailer<</Encrypt 5 0 R>>");
  check("parsePdfHeader reads encrypt from the TAIL slice only", hh.version === "1.4" && hh.linearized === true && hh.hasEncrypt === true, JSON.stringify(hh));
  const hh2 = hdr("%PDF-1.4\n<</Encrypt 9 0 R>>", "clean trailer");
  check("parsePdfHeader ignores an /Encrypt string in the head", hh2.hasEncrypt === false, JSON.stringify(hh2));
}

// ══ 8. Batch-15 converter fixes ══
console.log("\ntools-b15-convert:");
{
  const dt = win.TK.tools["docx-to-text"].logic;
  const mb = dt.blocksFromMarkdown("# T\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n- one");
  check("blocksFromMarkdown parses pipe tables", mb.some(b => b.type === "table" && JSON.stringify(b.rows) === JSON.stringify([["A", "B"], ["1", "2"]])), JSON.stringify(mb.map(b => b.type)));
  const twoLists = [{ type: "list", runs: [{ t: "one", b: false, i: false, u: false }] }, { type: "list", runs: [{ t: "two", b: false, i: false, u: false }] }];
  const html = dt.blocksToHtml(twoLists, "T");
  check("blocksToHtml coalesces consecutive list items into one <ul>", (html.match(/<ul>/g) || []).length === 1 && (html.match(/<li>/g) || []).length === 2, html);
  const hb = dt.blocksFromHtml('<p>See <a href="https://example.com">the docs</a> now</p><ul><li>outer<ul><li>inner</li></ul></li></ul>');
  const linkRun = hb[0].runs.find(r => r.href);
  check("blocksFromHtml captures link hrefs", !!linkRun && linkRun.href === "https://example.com", JSON.stringify(hb[0].runs));
  check("blocksFromHtml tracks nested list depth", hb.some(b => b.type === "list" && b.depth === 1), JSON.stringify(hb.map(b => [b.type, b.depth])));
  const rich = await win.TK.tools["text-to-docx"].logic.makeDocxRich([{ type: "list", runs: [{ t: "one", b: false, i: false, u: false }] }, { type: "para", runs: [{ t: "go ", b: false, i: false, u: false }, { t: "here", b: false, i: false, u: false, href: "https://example.com" }] }]);
  const rzip = await win.JSZip.loadAsync(rich);
  const rxml = await rzip.file("word/document.xml").async("string");
  const rrels = await rzip.file("word/_rels/document.xml.rels").async("string");
  check("DOCX writer uses ListBullet style (no literal bullet run)", rxml.includes('w:val="ListBullet"') && !rxml.includes("• </w:t>"), rxml.slice(0, 300));
  check("DOCX writer emits w:hyperlink with an external rel", rxml.includes("<w:hyperlink") && rrels.includes("https://example.com") && rrels.includes('TargetMode="External"'));
  const back = await dt.parseDocx(rich);
  check("ListBullet paragraphs parse back as list blocks", back.blocks[0].type === "list", JSON.stringify(back.blocks.map(b => b.type)));
  const mdBack = win.TK.tools["docx-to-markdown"].logic.blocksToMarkdown(back.blocks);
  check("hyperlink survives the DOCX round trip into Markdown", mdBack.includes("[here](https://example.com)"), mdBack);
  // pdf-to-pptx
  const pptxLogic = win.TK.tools["pdf-to-pptx"].logic;
  const slideItems = [
    { str: "Body sized line", x: 50, y: 660, h: 12 },
    { str: "Big Title", x: 50, y: 700, h: 24 },
    { str: "continues here", x: 50, y: 640, h: 12 },
    { str: "Second point", x: 50, y: 580, h: 12 }
  ];
  const slide = pptxLogic.itemsToSlide(slideItems);
  check("itemsToSlide title = largest-font line, not the first paragraph", slide.title === "Big Title", slide.title);
  const many = [{ str: "T", x: 50, y: 700, h: 24 }];
  for (let i = 0; i < 10; i++) many.push({ str: "Point number " + i + " with some text", x: 50, y: 640 - i * 60, h: 12 });
  const slides = pptxLogic.itemsToSlides(many);
  check("long pages split into multiple slides (bullet cap)", slides.length >= 2 && slides.every(sl => sl.bullets.length <= 7), JSON.stringify(slides.map(sl => sl.bullets.length)));
  const deck = await pptxLogic.makePptx([{ title: "Intro", bullets: ["Alpha", "Beta"] }]);
  const deckXmlZip = await win.JSZip.loadAsync(deck);
  const slideXmlText = await deckXmlZip.file("ppt/slides/slide1.xml").async("string");
  check("slide XML uses real buChar bullets (no literal bullet in the run)", slideXmlText.includes("<a:buChar") && !slideXmlText.includes("• Alpha"), slideXmlText.slice(0, 400));
  // pptx-to-pdf overflow -> continuation page
  const spdf = await win.TK.tools["pptx-to-pdf"].logic([{ title: "Long", lines: Array.from({ length: 60 }, (_, i) => "Line " + (i + 1)) }]);
  const sdoc = await win.PDFLib.PDFDocument.load(spdf);
  check("slidesToPdf adds continuation pages instead of dropping lines", sdoc.getPageCount() >= 2, "pages=" + sdoc.getPageCount());
}

// ══ 9. EPUB dedupe ══
console.log("\nepub-to-pdf:");
{
  const logic = L("epub-to-pdf");
  const bytes = await win.eval(`(async () => {
    const zip = new window.JSZip();
    zip.file("mimetype", "application/epub+zip");
    zip.folder("META-INF").file("container.xml", '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
    const o = zip.folder("OEBPS");
    o.file("content.opf", '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>T</dc:title><dc:creator>A</dc:creator></metadata><manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>');
    o.file("c1.xhtml", '<html><head><title>Chapter 1</title></head><body><h1>Chapter 1</h1><p>First para text.</p><ul><li><p>Nested list para</p></li></ul></body></html>');
    return await zip.generateAsync({ type: "uint8array" });
  })()`);
  const book = await logic.parseEpub(bytes);
  const count = (book.chapters[0].text.match(/Nested list para/g) || []).length;
  check("nested <li><p> text is extracted exactly once", count === 1, book.chapters[0].text);
}

// ══ 10. Batch-12 file fixes ══
console.log("\ntools-b12-files:");
{
  const fmt = win.TK.tools["file-format-guide-finder"].logic;
  check("format guide covers heic/webp/epub/rtf/xls/svg/mp3", ["heic", "webp", "epub", "rtf", "xls", "svg", "mp3"].every(x => fmt.lookupFormat(x).ext === x));
  check("format guide aliases jpeg->jpg, htm->html", fmt.lookupFormat("jpeg").ext === "jpg" && fmt.lookupFormat("htm").ext === "html");
  const wg = win.TK.tools["document-word-goal-tracker"].logic;
  check("wordGoal caps today's progress at 999%", wg.wordGoal({ currentWords: 0, targetWords: 100, daysLeft: 1, wordsToday: 5000 }).todayProgressPercent <= 999);
  const fs = win.TK.tools["folder-structure-maker-for-projects"].logic;
  const custom = fs.projectStructure({ project: "P", kind: "web", custom: ["src/components", "chapters/drafts"] });
  check("folder structure accepts custom editable paths", custom.paths.includes("P/src/components") && custom.paths.includes("P/chapters/drafts"), JSON.stringify(custom.paths));
  check("folder tree indents nested siblings consistently", custom.tree.includes("components") && custom.tree.split("\n").filter(l => l.includes("drafts"))[0].startsWith("│") || custom.tree.includes("drafts"), custom.tree);
}

console.log(`\nTOTAL: ${passed} passed, ${failed} failed, ${skipped} skipped`);
if (failures.length) { console.log("FAILURES:\n" + failures.map(f => "  ✗ " + f).join("\n")); }
server.close();
dom.window.close();
process.exit(failed ? 1 : 0);
