// ToolKaro smoke tests.
// 1) Serves the built site locally and asserts every page returns HTTP 200.
// 2) Loads every tool page in jsdom, mounts the tool, and asserts it renders.
// 3) Runs functional assertions against the pure logic of ~30 tools.
// Run: node smoke.mjs
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";
import { webcrypto } from "node:crypto";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(await readFile(join(ROOT, "tools.json"), "utf8"));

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
const PORT = server.address().port;
const BASE = `http://127.0.0.1:${PORT}/`;

let passed = 0, failed = 0;
const failures = [];
function check(name, cond, extra) {
  if (cond) { passed++; }
  else { failed++; failures.push(name + (extra ? " — " + extra : "")); }
}

// ── 1) HTTP 200 for every generated page + core assets ──────
const urls = ["", "directory/", "about/", "styles.css", "sw.js", "manifest.webmanifest", "sitemap.xml",
  ...catalog.categories.map(c => `category/${c.slug}/`),
  ...catalog.tools.map(t => `tools/${t.id}/`)];
for (const u of urls) {
  const res = await fetch(BASE + u);
  check("HTTP 200 " + (u || "(home)"), res.status === 200, "got " + res.status);
}

// ── 2+3) jsdom render + logic tests ─────────────────────────
function stubWindow(window) {
  if (!window.crypto || !window.crypto.subtle) {
    Object.defineProperty(window, "crypto", { value: webcrypto });
  }
  window.URL.createObjectURL = () => "blob:stub";
  window.URL.revokeObjectURL = () => {};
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

async function loadTool(id) {
  const vc = new VirtualConsole();
  const errors = [];
  vc.on("jsdomError", e => {
    const msg = String(e.detail && e.detail.message || e.message || e);
    // Ignore known-benign jsdom gaps (workers, media, image decoding).
    if (/worker|Could not load|Not implemented: HTMLMediaElement|Not implemented: navigation/i.test(msg)) return;
    errors.push(msg);
  });
  const dom = await JSDOM.fromURL(`${BASE}tools/${id}/`, {
    runScripts: "dangerously", resources: "usable", pretendToBeVisual: true,
    virtualConsole: vc, beforeParse: stubWindow
  });
  await new Promise(r => {
    if (dom.window.document.readyState === "complete") r();
    else dom.window.addEventListener("load", r);
    setTimeout(r, 4000);
  });
  await new Promise(r => setTimeout(r, 60));
  return { dom, errors };
}

const catResults = {};
for (const t of catalog.tools) {
  catResults[t.cat] = catResults[t.cat] || { pass: 0, total: 0 };
  catResults[t.cat].total++;
  let dom, errors;
  try {
    ({ dom, errors } = await loadTool(t.id));
  } catch (e) {
    check(`render ${t.id}`, false, "load failed: " + e.message);
    continue;
  }
  const root = dom.window.document.getElementById("toolRoot");
  const rendered = root && root.children.length > 0;
  const scriptErr = errors.find(m => /tools-|core\.js|app\.js/.test(m));
  check(`render ${t.id}`, rendered && !scriptErr, scriptErr || (rendered ? "" : "empty tool root"));
  if (rendered && !scriptErr) catResults[t.cat].pass++;
  dom.window.close();
}

// Functional logic assertions (run inside one page context per tool).
async function logicOf(id) {
  const { dom } = await loadTool(id);
  const logic = dom.window.TK && dom.window.TK.tools[id] && dom.window.TK.tools[id].logic;
  const win = dom.window;
  return { logic, win, close: () => win.close() };
}

{ // Text tools
  const { logic, close } = await logicOf("word-counter");
  const s = logic("Hello world. Hello again, world!");
  check("word-counter counts", s.words === 5 && s.sentences === 2, JSON.stringify(s));
  close();
}
{
  const { logic, close } = await logicOf("case-converter");
  check("case title", logic("hello world", "title") === "Hello World");
  check("case snake", logic("Hello World!", "snake") === "hello_world");
  check("case camel", logic("hello world", "camel") === "helloWorld");
  close();
}
{
  const { logic, close } = await logicOf("remove-duplicate-lines");
  check("dedupe", logic("a\nb\na\nC\nc", false) === "a\nb\nC");
  close();
}
{
  const { logic, close } = await logicOf("sort-lines");
  check("sort az", logic("banana\napple\ncherry", "az") === "apple\nbanana\ncherry");
  close();
}
{
  const { logic, close } = await logicOf("slug-generator");
  check("slug", logic("Héllo Wörld! 2026") === "hello-world-2026", logic("Héllo Wörld! 2026"));
  close();
}
{
  const { logic, close } = await logicOf("lorem-ipsum");
  check("lorem paragraphs", logic(2, "paragraphs").split("\n\n").length === 2);
  check("lorem words", logic(5, "words").split(" ").length === 5);
  close();
}
{
  const { logic, close } = await logicOf("binary-converter");
  check("binary roundtrip", logic.binaryToText(logic.textToBinary("Hi!")) === "Hi!");
  close();
}
{ // Developer tools
  const { logic, close } = await logicOf("json-formatter");
  check("json format", logic('{"a":1}', 2) === '{\n  "a": 1\n}');
  close();
}
{
  const { logic, close } = await logicOf("base64-tool");
  check("base64 roundtrip", logic.decode(logic.encode("Grüße, Welt ✓")) === "Grüße, Welt ✓");
  close();
}
{
  const { logic, close } = await logicOf("uuid-generator");
  check("uuid shape", /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(logic()));
  close();
}
{
  const { logic, close } = await logicOf("hash-generator");
  const h = await logic("SHA-256", "abc");
  check("sha256 known vector", h === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", h);
  close();
}
{
  const { logic, close } = await logicOf("jwt-decoder");
  const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
  const tok = `${b64({ alg: "HS256" })}.${b64({ sub: "42", exp: 9999999999 })}.sig`;
  const d = logic(tok);
  check("jwt decode", d.header.alg === "HS256" && d.payload.sub === "42");
  close();
}
{
  const { logic, close } = await logicOf("timestamp-converter");
  check("timestamp epoch", logic(0).getTime() === 0);
  check("timestamp s→ms", logic(1765000000).getTime() === 1765000000000);
  close();
}
{
  const { logic, close } = await logicOf("base-converter");
  check("base dec→hex", logic("255", 10, 16) === "FF");
  check("base bin→dec", logic("11111111", 2, 10) === "255");
  close();
}
{
  const { logic, close } = await logicOf("html-entities");
  check("html escape", logic('<a href="x">&') === "&lt;a href=&quot;x&quot;&gt;&amp;");
  close();
}
{ // Data tools
  const { logic, close } = await logicOf("json-to-csv");
  check("json→csv", logic('[{"a":1,"b":"x,y"}]') === 'a,b\n1,"x,y"', logic('[{"a":1,"b":"x,y"}]'));
  close();
}
{
  const { logic, close } = await logicOf("csv-to-json");
  const out = JSON.parse(logic("name,age\nAsha,31"));
  check("csv→json", out[0].name === "Asha" && out[0].age === 31);
  close();
}
{
  const { logic, close } = await logicOf("csv-to-html");
  check("csv→html", logic("a,b\n1,2").includes("<table>") && logic("a,b\n1,2").includes("<th>a</th>"));
  close();
}
{ // Design
  const { logic, close } = await logicOf("color-converter");
  const rgb = logic.hexToRgb("#FF5C38");
  check("hex→rgb", rgb.r === 255 && rgb.g === 92 && rgb.b === 56);
  check("rgb→hex roundtrip", logic.rgbToHex(rgb.r, rgb.g, rgb.b) === "#FF5C38");
  const hsl = logic.rgbToHsl(255, 92, 56);
  const back = logic.hslToRgb(hsl.h, hsl.s, hsl.l);
  check("hsl roundtrip ≈", Math.abs(back.r - 255) <= 2 && Math.abs(back.g - 92) <= 2);
  close();
}
{
  const { logic, close } = await logicOf("palette-generator");
  const p = logic();
  check("palette gives 5 hex colours", p.length === 5 && p.every(c => /^#[0-9A-F]{6}$/.test(c)));
  close();
}
{ // Calculators (fixed dates for determinism)
  const { logic, close } = await logicOf("age-calculator");
  const a = logic("2000-01-15", new Date("2026-01-14T00:00:00"));
  check("age calc", a.years === 25 && a.months === 11 && a.days === 30, JSON.stringify(a));
  close();
}
{
  const { logic, close } = await logicOf("emi-calculator");
  const e = logic(120000, 0, 12);
  check("emi zero-rate", Math.abs(e.emi - 10000) < 0.01 && Math.abs(e.interest) < 0.01);
  const e2 = logic(500000, 9, 60);
  check("emi 9% plausible", e2.emi > 10000 && e2.emi < 10700, String(e2.emi));
  close();
}
{
  const { logic, close } = await logicOf("gst-calculator");
  const g = logic(10000, 18, "add");
  check("gst add", g.tax === 1800 && g.total === 11800);
  const g2 = logic(11800, 18, "remove");
  check("gst remove", Math.abs(g2.base - 10000) < 0.01);
  close();
}
{
  const { logic, close } = await logicOf("percentage-calculator");
  check("pct of", logic("of", 15, 200) === 30);
  check("pct is", Math.abs(logic("is", 30, 200) - 15) < 1e-9);
  check("pct change", Math.abs(logic("change", 100, 125) - 25) < 1e-9);
  close();
}
{
  const { logic, close } = await logicOf("bmi-calculator");
  const b = logic(70, 175);
  check("bmi", Math.abs(b.value - 22.86) < 0.05 && b.category === "Healthy", JSON.stringify(b));
  close();
}
{
  const { logic, close } = await logicOf("sip-calculator");
  const s = logic(10000, 12, 15);
  check("sip", s.invested === 1800000 && s.value > 3000000 && s.value < 5500000, String(s.value));
  close();
}
{
  const { logic, close } = await logicOf("date-difference");
  const d = logic("2026-01-01", "2026-01-31");
  check("date diff", d.days === 30 && d.weeks === 4 && d.remDays === 2);
  close();
}
{
  const { logic, close } = await logicOf("unit-converter");
  check("unit km→m", logic("length", 1, "km", "m") === 1000);
  check("unit C→F", logic("temperature", 100, "C", "F") === 212);
  check("unit kg→g", logic("weight", 2, "kg", "g") === 2000);
  close();
}
{ // Security
  const { logic, close } = await logicOf("password-generator");
  const pw = logic(24, { lower: true, upper: true, digits: true, symbols: false });
  check("password length", pw.length === 24);
  close();
}
{
  const { logic, close } = await logicOf("password-strength");
  const weak = logic("abc");
  const strong = logic("X9$kQ!mZ2#pL8&vR4@");
  check("password strength ordering", strong.entropy > weak.entropy && strong.label === "Excellent", JSON.stringify({ weak, strong }));
  close();
}
{
  const { logic, close } = await logicOf("file-encryption");
  const data = new TextEncoder().encode("secret payload ✓");
  const enc = await logic.encrypt(data.buffer, "hunter2-hunter2");
  const dec = new Uint8Array(await logic.decrypt(enc, "hunter2-hunter2"));
  check("AES-GCM roundtrip", new TextDecoder().decode(dec) === "secret payload ✓");
  let threw = false;
  try { await logic.decrypt(enc, "wrong-password"); } catch { threw = true; }
  check("AES-GCM wrong password fails", threw);
  close();
}
{ // Business
  const { logic, close } = await logicOf("barcode-generator");
  check("code39 wraps asterisks", logic("ABC-123") === "*ABC-123*");
  let threw = false;
  try { logic("bad@char"); } catch { threw = true; }
  check("code39 rejects bad char", threw);
  close();
}
{ // Career
  const { logic, close } = await logicOf("ats-checker");
  const r = logic("Built dashboards in Python and SQL. Led a team.", "Looking for Python, SQL, Kubernetes and Docker experience. Python required.");
  check("ats finds matches", r.matched.includes("python") && r.missing.includes("kubernetes") && r.score > 0 && r.score < 100, JSON.stringify(r));
  close();
}

console.log("\n── Per-category render results ──");
for (const c of catalog.categories) {
  const r = catResults[c.slug] || { pass: 0, total: 0 };
  console.log(`${c.name.padEnd(26)} ${r.pass}/${r.total} tools render`);
}
console.log(`\nTOTAL: ${passed} passed, ${failed} failed (${urls.length} HTTP checks, ${catalog.tools.length} render checks, plus logic assertions)`);
if (failures.length) {
  console.log("\nFAILURES:");
  failures.forEach(f => console.log("  ✗ " + f));
}
server.close();
process.exit(failed ? 1 : 0);
