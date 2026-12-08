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

// ── Batch 2 logic assertions ────────────────────────────────
async function logicCheck(id, fn) {
  const { logic, close } = await logicOf(id);
  try { await fn(logic); } finally { close(); }
}
await logicCheck("extract-emails", l => check("b2 extract emails", l("write to a@b.co or x@y.org, again a@b.co") === "a@b.co\nx@y.org", l("a@b.co x@y.org a@b.co")));
await logicCheck("extract-urls", l => check("b2 extract urls", l("see https://a.com/x and http://b.org") === "https://a.com/x\nhttp://b.org"));
await logicCheck("remove-empty-lines", l => check("b2 remove empty lines", l("a\n\n\nb\n") === "a\nb"));
await logicCheck("camelcase-converter", l => check("b2 camelcase", l("hello brave world") === "helloBraveWorld", l("hello brave world")));
await logicCheck("constant-case-converter", l => check("b2 constant case", l("hello world") === "HELLO_WORLD"));
await logicCheck("fancy-bold-text", l => check("b2 fancy bold", l("Hi2") === "𝐇𝐢𝟐", l("Hi2")));
await logicCheck("fancy-text-to-plain", l => check("b2 fancy to plain", l("𝐇𝐢") === "Hi"));
await logicCheck("morse-code", l => { check("b2 morse encode", l("SOS", false) === "... --- ..."); check("b2 morse decode", l("... --- ...", true) === "SOS"); });
await logicCheck("rot13-cipher", l => check("b2 rot13", l("Hello") === "Uryyb" && l(l("Hello")) === "Hello"));
await logicCheck("caesar-cipher", l => check("b2 caesar", l("Abc", 3) === "Def" && l("Def", -3) === "Abc"));
await logicCheck("markdown-to-html", l => check("b2 md to html", l("# Hi\n\nSome **bold** text").includes("<h1>Hi</h1>") && l("a **b** c").includes("<strong>b</strong>")));
await logicCheck("html-to-markdown", l => check("b2 html to md", l("<h1>Hi</h1>").includes("# Hi")));
await logicCheck("word-frequency", l => check("b2 word frequency", l("b a b a b").startsWith("b: 3")));
await logicCheck("text-diff", l => check("b2 diff", l("a\nb", "a\nc") === "  a\n- b\n+ c", l("a\nb", "a\nc")));
await logicCheck("json-sort-keys", l => check("b2 json sort keys", JSON.stringify(l({ b: 1, a: { d: 4, c: 3 } })) === '{"a":{"c":3,"d":4},"b":1}'));
await logicCheck("json-flatten", l => check("b2 json flatten", JSON.stringify(l({ a: { b: 1 } })) === '{"a.b":1}'));
await logicCheck("json-to-typescript", l => check("b2 json to ts", l('{"name":"Asha","age":31}').includes("name: string;") && l('{"name":"Asha","age":31}').includes("age: number;")));
await logicCheck("hex-text-converter", l => check("b2 hex encode", l("Hi") === "48 69", l("Hi")));
await logicCheck("base32-tool", l => { check("b2 base32 encode", l("hello", false) === "NBSWY3DP"); check("b2 base32 roundtrip", l(l("hello", false), true) === "hello"); });
await logicCheck("ascii-code-converter", l => check("b2 ascii codes", l("Hi", false) === "72 105"));
await logicCheck("unicode-escape-converter", l => check("b2 unicode escape", l("é", false) === "\\u00e9", l("é", false)));
await logicCheck("sql-formatter", l => check("b2 sql format", l("select id from users").includes("\nFROM")));
await logicCheck("yaml-json-converter", l => check("b2 json to yaml", l({ a: 1, b: "x" }) === "a: 1\nb: x", l({ a: 1, b: "x" })));
await logicCheck("cron-explainer", l => { const r = l("*/15 9-17 * * 1-5"); check("b2 cron", r.next.length === 5 && r.summary.includes("every 15"), r.summary); });
await logicCheck("chmod-calculator", l => check("b2 chmod", l("755").symbolic === "rwxr-xr-x" && l("644").symbolic === "rw-r--r--"));
await logicCheck("subnet-calculator", l => { const r = l("192.168.1.0/24"); check("b2 subnet", r.network === "192.168.1.0" && r.broadcast === "192.168.1.255" && r.usableHosts === 254, JSON.stringify(r)); });
await logicCheck("semver-tool", l => { const r = l("1.2.3-beta.1+build"); check("b2 semver", r.major === 1 && r.minor === 2 && r.patch === 3 && r.prerelease === "beta.1"); });
await logicCheck("url-parser", l => { const r = l("https://example.com:8080/p?a=1#top"); check("b2 url parse", r.hostname === "example.com" && r.port === "8080" && r.query.a === "1"); });
await logicCheck("url-cleaner", l => check("b2 url cleaner", l("https://example.com/?utm_source=x&id=7") === "https://example.com/?id=7", l("https://example.com/?utm_source=x&id=7")));
await logicCheck("statistics-calculator", l => { const s = l([2, 4, 4, 4, 5, 5, 7, 9]); check("b2 stats mean/median", s.mean === 5 && s.median === 4.5 && Math.abs(s.stdDev - 2) < 1e-9, JSON.stringify(s)); });
await logicCheck("duplicate-row-finder", l => { const r = l("a\nb\na"); check("b2 dup rows", r.out === "a\nb"); });
await logicCheck("length-converter", l => check("b2 km to miles", Math.abs(l(1, "Kilometres", "Miles") - 0.621371) < 0.0001, String(l(1, "Kilometres", "Miles"))));
await logicCheck("temperature-converter", l => check("b2 C to F", l(100, "Celsius", "Fahrenheit") === 212 && l(32, "Fahrenheit", "Celsius") === 0));
await logicCheck("data-storage-converter", l => check("b2 MB to GB", l(1024, "Megabytes", "Gigabytes") === 1));
await logicCheck("factorial-calculator", l => check("b2 factorial", l(5) === "120" && l(0) === "1"));
await logicCheck("roman-numeral-converter", l => check("b2 roman", l(2026, true) === "MMXXVI" && l("MMXXVI", false) === 2026));
await logicCheck("number-to-words", l => check("b2 number words", l(42) === "forty-two" && l(100000) === "one lakh", l(100000)));
await logicCheck("fraction-calculator", l => { const r = l(1, 2, 1, 3, "add"); check("b2 fraction", r.n === 5 && r.d === 6); });
await logicCheck("quadratic-solver", l => { const r = l(1, -3, 2); check("b2 quadratic", r.real && r.x1 === 2 && r.x2 === 1); });
await logicCheck("gcd-lcm-calculator", l => { const r = l(12, 18); check("b2 gcd lcm", r.gcd === 6 && r.lcm === 36); });
await logicCheck("ratio-calculator", l => check("b2 ratio", l(4, 6).simplified === "2 : 3"));
await logicCheck("working-days-calculator", l => { const r = l("2026-01-01", "2026-01-31"); check("b2 working days", r.total === 31 && r.working === 22, JSON.stringify(r)); });
await logicCheck("week-number-calculator", l => { const r = l("2026-01-15"); check("b2 week number", r.week === 3 && r.dayOfYear === 15, JSON.stringify(r)); });
await logicCheck("calorie-calculator", l => { const r = l(70, 175, 30, "male", 1.55); check("b2 tdee", r.bmr === 1649 && r.tdee === 2556, JSON.stringify(r)); });
await logicCheck("compound-interest-calculator", l => { const r = l(10000, 10, 1, 1, 0); check("b2 compound", Math.abs(r.value - 11000) < 0.01, String(r.value)); });
await logicCheck("fd-calculator", l => { const r = l(100000, 0, 5); check("b2 fd zero rate", r.value === 100000); });
await logicCheck("profit-margin-calculator", l => { const r = l(700, 1000); check("b2 margin", r.profit === 300 && r.margin === 30); });
await logicCheck("break-even-calculator", l => check("b2 breakeven", l(200000, 500, 300).units === 1000));
await logicCheck("roi-calculator", l => check("b2 roi", Math.abs(l(145000, 100000, 0).roi - 45) < 1e-9));
await logicCheck("ctr-calculator", l => check("b2 ctr", l(250, 10000) === 2.5));
await logicCheck("contrast-checker", l => check("b2 contrast bw", l("#000000", "#ffffff").ratio === 21 && l("#000000", "#ffffff").aaa === true));
await logicCheck("color-shades-generator", l => { const r = l("#FF5C38"); check("b2 shades", r.tints.length === 5 && r.shades.length === 5); });
await logicCheck("aspect-ratio-calculator", l => check("b2 aspect", l(1920, 1080).ratio === "16:9"));
await logicCheck("px-rem-converter", l => check("b2 px rem", l(32, 16) === 2));
await logicCheck("passphrase-generator", l => check("b2 passphrase words", l(4).split("-").length === 4));
await logicCheck("pin-generator", l => check("b2 pin length", l(6).length === 6 && /^\d+$/.test(l(6))));
await logicCheck("secret-key-generator", l => { const k = l(32); check("b2 secret key", k.hex.length === 64 && k.base64url.indexOf("=") < 0); });
await logicCheck("md5-hash", l => check("b2 md5 abc", l("abc") === "900150983cd24fb0d6963f7d28e17f72", l("abc")));
await logicCheck("totp-generator", async l => { const code = await l("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59000); check("b2 totp RFC vector", code === "287082", code); });
await logicCheck("hashtag-formatter", l => check("b2 hashtags", l("travel india") === "#travel #india", l("travel india")));
await logicCheck("thread-splitter", l => check("b2 thread split", l("hello world", 280) === "hello world (1/1)", l("hello world", 280)));
await logicCheck("resume-bullet-scorer", l => check("b2 bullet scorer", l("Built dashboards and increased sales by 30% for the team").includes("Score: 100/100"), l("Built dashboards and increased sales by 30% for the team")));
await logicCheck("grayscale-image", l => { const d = { data: [255, 0, 0, 255] }; l(d); check("b2 grayscale pixel", Math.abs(d.data[0] - 76.245) < 0.01 && d.data[0] === d.data[1]); });
await logicCheck("cagr-calculator", l => check("b2 cagr", Math.abs(l(100, 121, 2) - 10) < 1e-9));
await logicCheck("logarithm-calculator", l => check("b2 log", Math.abs(l(100, 10) - 2) < 1e-12));
await logicCheck("rule-of-72", l => check("b2 rule of 72", l(12) === 6));

// ── Batch 3 logic assertions (/tmp/b3/data-tests.js) ──
// Batch 3 (data + text + business) logic assertions for tests/smoke.mjs.
// Verified locally against js/tools-b3-data.js before delivery.
await logicCheck("csv-studio", l => {
  check("b3 csv parse quotes+commas+newlines", JSON.stringify(l.parse('name,note\n"Asha, R.","said ""hi""\nbye"')) === JSON.stringify([["name", "note"], ["Asha, R.", 'said "hi"\nbye']]));
  check("b3 csv parse crlf", JSON.stringify(l.parse("a,b\r\n1,2\r\n")) === JSON.stringify([["a", "b"], ["1", "2"]]));
  check("b3 csv summary stats", l.summarize([["a", "b"], ["1", ""], ["x", "2"]]).numericCells === 2 && l.summarize([["a", "b"], ["1", ""], ["x", "2"]]).emptyCells === 1);
  check("b3 csv stringify quoting", l.stringify([["a", "x,y"]]) === 'a,"x,y"');
});
await logicCheck("csv-cleaner", l => check("b3 cleaner trim+dedupe+drop-empty", l("a , b\n 1 , 2 \n 1 , 2 \n,,\n", { trimCells: true, dedupeRows: true, dropEmptyRows: true }) === "a,b\n1,2", l("a , b\n 1 , 2 \n 1 , 2 \n,,\n", { trimCells: true, dedupeRows: true, dropEmptyRows: true })));
await logicCheck("column-splitter", l => check("b3 column split", l("id,full name\n1,Asha Rao", 1, " ") === "id,full,name\n1,Asha,Rao", l("id,full name\n1,Asha Rao", 1, " ")));
await logicCheck("column-merger", l => {
  check("b3 column merge", l("first,last,city\nAsha,Rao,Blr", [0, 1], " ") === "first last,city\nAsha Rao,Blr");
});
await logicCheck("column-splitter", l => check("b3 split expands one column into many", l("full name,city\nAsha Rao,Blr", 0, " ") === "full,name,city\nAsha,Rao,Blr", l("full name,city\nAsha Rao,Blr", 0, " ")));
await logicCheck("sort-filter-data", l => {
  check("b3 sort numeric desc", l.sort("n,s\na,10\nb,30\nc,20", 1, "desc") === "n,s\nb,30\nc,20\na,10");
  check("b3 sort text asc", l.sort("n,s\nbanana,1\napple,2", 0, "asc") === "n,s\napple,2\nbanana,1");
  check("b3 filter contains", l.filter("n,c\na,Blr\nb,Del", "blr") === "n,c\na,Blr");
});
await logicCheck("json-validator", l => {
  const bad = l('{\n  "a": 1,\n}');
  check("b3 json validate error position", bad.valid === false && bad.error.line === 3 && bad.error.column === 1, JSON.stringify(bad.error));
  check("b3 json validate ok", l('{"a": [1, 2, {"b": true}]}').valid === true);
});
await logicCheck("json-studio", l => check("b3 json paths", JSON.stringify(l.paths('{"a":{"b":1},"c":[true]}')) === JSON.stringify(["$.a.b = 1", "$.c[0] = true"])));
await logicCheck("json-viewer", l => check("b3 json viewer outline", JSON.stringify(l('{"a":1}')) === JSON.stringify(["$ (object, 1 keys)", "  a: 1 (number)"])));
await logicCheck("missing-value-analyzer", l => {
  const r = l("name,email\nAsha,\nRavi,NA\nMeera,m@x.in");
  check("b3 missing-value counts", r[1].column === "email" && r[1].missing === 2 && r[1].pct === 66.7 && r[0].missing === 0, JSON.stringify(r));
});
await logicCheck("csv-validator", l => {
  check("b3 csv validator row error", l("a,b\n1,2,3").valid === false && l("a,b\n1,2,3").errors.length === 1 && l("a,b\n1,2,3").errors[0].row === 2);
  check("b3 csv validator ok + quote balance", l("a,b\n1,2").valid === true && l('a,b\n"x,2').valid === false);
});
await logicCheck("csv-formatter", l => check("b3 csv formatter delimiter+quoting", l('a,b\n"x,y",2', { delimiter: ";", quoting: "all" }) === '"a";"b"\n"x,y";"2"', l('a,b\n"x,y",2', { delimiter: ";", quoting: "all" })));
await logicCheck("csv-charts", l => check("b3 chart data values", JSON.stringify(l.data("m,s\nJan,10\nFeb,20", 1).map(d => d.value)) === "[10,20]"));
await logicCheck("text-cleaner", l => check("b3 text cleaner combined", l("a  b\n\na\n\u201Cx\u201D  \n", { extraSpaces: true, emptyLines: true, duplicateLines: true, smartQuotes: true, trailingSpaces: true }) === 'a b\na\n"x"', l("a  b\n\na\n\u201Cx\u201D  \n", { extraSpaces: true, emptyLines: true, duplicateLines: true, smartQuotes: true, trailingSpaces: true })));
await logicCheck("markdown-toc-generator", l => check("b3 markdown toc nested", l("# Guide\n\n## Getting Started\n") === "- [Guide](#guide)\n  - [Getting Started](#getting-started)", l("# Guide\n\n## Getting Started\n")));
await logicCheck("markdown-link-extractor", l => check("b3 markdown links md+bare", JSON.stringify(l("See [Docs](https://a.com/d) and https://b.org/x.")) === JSON.stringify([{ text: "Docs", url: "https://a.com/d" }, { text: "https://b.org/x", url: "https://b.org/x" }]), JSON.stringify(l("See [Docs](https://a.com/d) and https://b.org/x."))));
await logicCheck("markdown-formatter", l => check("b3 markdown formatter headings+lists", l("#   Title\n* a\n* b") === "# Title\n\n- a\n- b", l("#   Title\n* a\n* b")));
await logicCheck("simple-bill-generator", l => {
  const t = l([{ qty: 2, rate: 500 }, { qty: 1, rate: 250 }], 18);
  check("b3 bill totals with tax", t.subtotal === 1250 && t.tax === 225 && t.total === 1475, JSON.stringify(t));
});
await logicCheck("expense-report", l => {
  const t = l([{ category: "Travel", amount: 300 }, { category: "Food", amount: 200 }, { category: "Travel", amount: 100 }]);
  check("b3 expense totals by category", t.total === 600 && t.byCategory.Travel === 400 && t.byCategory.Food === 200, JSON.stringify(t));
});
await logicCheck("packing-slip-generator", l => check("b3 packing totals", l([{ qty: 4 }, { qty: 2 }]).totalQty === 6 && l([{ qty: 4 }, { qty: 2 }]).lines === 2));
await logicCheck("timesheet-to-invoice", l => {
  const t = l([{ hours: 8, rate: 50 }, { hours: 4, rate: 50 }], 10);
  check("b3 timesheet totals", t.totalHours === 12 && t.subtotal === 600 && t.tax === 60 && t.total === 660, JSON.stringify(t));
});
await logicCheck("revenue-calculator", l => {
  check("b3 revenue price x units", l.revenue(250, 40) === 10000);
  check("b3 revenue growth projection", JSON.stringify(l.project(100, 100, 10, 3)) === "[10000,11000,12100]", JSON.stringify(l.project(100, 100, 10, 3)));
});
await logicCheck("roas-calculator", l => {
  const r = l(5000, 1000);
  check("b3 roas + profit", r.roas === 5 && r.roasPct === 500 && r.profit === 4000, JSON.stringify(r));
});
await logicCheck("conversion-rate-calculator", l => {
  check("b3 conversion rate", l.rate(50, 1000) === 5);
  check("b3 conversion reverse modes", l.conversionsFor(5, 1000) === 50 && l.visitorsFor(50, 5) === 1000);
});
await logicCheck("purchase-order-generator", l => check("b3 purchase order totals", l([{ qty: 3, rate: 100 }], 0).total === 300));
await logicCheck("credit-note-generator", l => check("b3 credit note totals", l([{ qty: 1, rate: 1800 }], 18).total === 2124));

// ── Batch 3 logic assertions (/tmp/b3/dev-tests.js) ──
// Batch 3 developer logic assertions — paste into tests/smoke.mjs after the Batch 2 block.
await logicCheck("base64-encoder", l => check("b3 base64 encode", l("hello") === "aGVsbG8=", l("hello")));
await logicCheck("base64-decoder", l => check("b3 base64 roundtrip", l("aGVsbG8=") === "hello"));
await logicCheck("url-encoder-tool", l => check("b3 url encode", l("a b&c") === "a%20b%26c", l("a b&c")));
await logicCheck("url-decoder-tool", l => check("b3 url decode", l("a%20b%26c") === "a b&c"));
await logicCheck("html-encoder-tool", l => check("b3 html encode", l('<a>&"') === "&lt;a&gt;&amp;&quot;", l('<a>&"')));
await logicCheck("html-decoder-tool", l => check("b3 html decode", l("&lt;a&gt;&amp;") === "<a>&"));
await logicCheck("text-binary-converter", l => check("b3 binary roundtrip", l.binaryToText(l.textToBinary("Hi")) === "Hi"));
await logicCheck("text-octal-converter", l => check("b3 octal roundtrip", l.octalToText(l.textToOctal("Hi")) === "Hi" && l.textToOctal("A") === "101", l.textToOctal("A")));
await logicCheck("jsonpath-tester", l => { const doc = { store: { book: [{ title: "A", price: 5 }, { title: "B", price: 15 }] } }; check("b3 jsonpath titles", JSON.stringify(l(doc, "$.store.book[*].title")) === '["A","B"]'); check("b3 jsonpath filter", l(doc, "$.store.book[?(@.price > 10)].title")[0] === "B"); check("b3 jsonpath recursive", JSON.stringify(l(doc, "$..title")) === '["A","B"]'); check("b3 jsonpath index", l(doc, "$.store.book[0].price")[0] === 5); });
await logicCheck("curl-converter", l => { const r = l.parse("curl https://api.example.com/users -H 'Accept: application/json'"); check("b3 curl parse", r.url === "https://api.example.com/users" && r.headers.Accept === "application/json"); check("b3 curl to fetch", l.fetch(r).includes("fetch('https://api.example.com/users'")); check("b3 curl build", l.build({ method: "POST", url: "https://x.com", headers: {}, data: "{}" }).includes("-X POST")); });
await logicCheck("conventional-commit-builder", l => check("b3 commit builder", l({ type: "feat", scope: "auth", description: "add login" }) === "feat(auth): add login", l({ type: "feat", scope: "auth", description: "add login" })));
await logicCheck("github-url-parser", l => { const r = l("https://github.com/facebook/react/blob/main/README.md"); check("b3 github parse", r.owner === "facebook" && r.repo === "react" && r.branch === "main" && r.path === "README.md", JSON.stringify(r)); });
await logicCheck("subnet-splitter-tool", l => { const r = l("192.168.1.0/24", 4); check("b3 subnet split", r.subnets.length === 4 && r.subnets[0] === "192.168.1.0/26" && r.subnets[1] === "192.168.1.64/26", JSON.stringify(r)); });
await logicCheck("ip-range-to-cidr", l => check("b3 range to cidr", JSON.stringify(l("192.168.1.0", "192.168.1.255")) === '["192.168.1.0/24"]', JSON.stringify(l("192.168.1.0", "192.168.1.255"))));
await logicCheck("ipv6-calculator-tool", l => { check("b3 ipv6 expand", l.expand("2001:db8::1") === "2001:0db8:0000:0000:0000:0000:0000:0001", l.expand("2001:db8::1")); check("b3 ipv6 compress", l.compress("2001:0db8:0000:0000:0000:0000:0000:0001") === "2001:db8::1", l.compress("2001:0db8:0000:0000:0000:0000:0000:0001")); check("b3 ipv6 loopback type", l.info("::1").type === "Loopback"); });
await logicCheck("ip-address-converter", l => check("b3 ip convert", l.convert("192.168.1.1").integer === 3232235777 && l.fromInteger(3232235777) === "192.168.1.1"));
await logicCheck("toml-json-converter", l => { const j = JSON.parse(l.toJson('title = "Demo"\nport = 8080\n')); check("b3 toml parse", j.title === "Demo" && j.port === 8080); const back = l.parse(l.fromJson('{"a":1,"b":"x"}')); check("b3 toml roundtrip", back.a === 1 && back.b === "x"); });
await logicCheck("graphql-formatter", l => { check("b3 graphql format", l.format("query{user{id}}").includes("user")); check("b3 graphql minify", !/\n/.test(l.minify("query {\n user {\n id\n }\n}")), l.minify("query {\n user {\n id\n }\n}")); });
await logicCheck("visual-cron-builder", l => check("b3 cron builder", l({ minute: "30", hour: "9", dom: "", month: "", dow: "1" }).expr === "30 9 * * 1", l({ minute: "30", hour: "9", dom: "", month: "", dow: "1" }).expr));
await logicCheck("ai-token-counter", l => check("b3 token estimate", l.estimate("Hello world, this is a test prompt.", "gpt").tokens > 0));
await logicCheck("env-validator-tool", l => { const r = l.parse("GOOD=1\nBAD LINE\nGOOD=2\n"); check("b3 env validator", r.errors.length >= 2, JSON.stringify(r.errors)); const d = l.diff("A=1\nB=2\n", "A=1\nC=3\n"); check("b3 env diff", d.added.includes("C") && d.removed.includes("B")); });
await logicCheck("jsonld-generator", l => { const r = l("Article", { headline: "Hello" }); check("b3 jsonld shape", r["@context"] === "https://schema.org" && r["@type"] === "Article" && r.headline === "Hello"); });
await logicCheck("meta-tag-previewer", l => check("b3 meta tags", l({ title: "T", description: "D", url: "https://x.com", image: "" }).includes('<meta property="og:title" content="T">')));
await logicCheck("unix-timestamp-tool", l => check("b3 timestamp", l(0).iso === "1970-01-01T00:00:00.000Z" && l(1765000000).ms === 1765000000000));
await logicCheck("yaml-formatter-tool", l => check("b3 yaml format", l.format("name:  Asha").includes("name: Asha"), l.format("name:  Asha")));
await logicCheck("user-agent-inspector", l => { const r = l("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"); check("b3 ua parse", r.browser === "Google Chrome" && r.device === "Desktop", JSON.stringify(r)); });
await logicCheck("json-to-sql-insert", l => check("b3 json to sql", l('[{"id":1,"name":"Asha"}]', "users") === "INSERT INTO users (id, name) VALUES (1, 'Asha');", l('[{"id":1,"name":"Asha"}]', "users")));
await logicCheck("sql-insert-generator", l => check("b3 sql insert gen", l("users", ["id", "name"], [[1, "Asha"]]).includes("'Asha'")));
await logicCheck("mock-csv-generator", l => check("b3 mock csv", l([{ name: "id", type: "id" }, { name: "city", type: "city" }], 3, 42).split("\n").length === 4));
await logicCheck("regex-splitter-tool", l => check("b3 regex split", JSON.stringify(l("a, b,c", "\\s*,\\s*")) === '["a","b","c"]'));
await logicCheck("jwt-signer-tool", l => { check("b3 jwt b64url", l.b64urlEncode('{"alg":"HS256"}').indexOf("=") < 0); check("b3 jwt header", typeof l.headerB64() === "string" && l.headerB64().length > 5); });
await logicCheck("ai-prompt-cleaner", l => check("b3 prompt cleaner", l("hello\u200B   world") === "hello world", JSON.stringify(l("hello\u200B   world"))));
await logicCheck("tailwind-color-scale", l => { const s = l.scale("#0EA5E9"); check("b3 tailwind scale", !!s[50] && !!s[500] && !!s[950] && s.base === "#0EA5E9", JSON.stringify(s)); });
await logicCheck("wcag-contrast-matrix", l => check("b3 contrast matrix", l.matrix(["#000000", "#FFFFFF"])[0][1].ratio === 21));
await logicCheck("markdown-table-generator", l => check("b3 md table", l.fromGrid([["Name", "City"], ["Asha", "Pune"]]).includes("| --- | --- |")));
await logicCheck("har-analyzer-tool", l => { const har = JSON.stringify({ log: { entries: [{ request: { url: "https://a.com/x", method: "GET" }, response: { status: 200, content: { size: 100 }, headersSize: 0 }, time: 50 }] } }); const r = l(har); check("b3 har analyze", r.count === 1 && r.statusCounts[200] === 1 && r.slowest[0].domain === "a.com", JSON.stringify(r)); });
await logicCheck("webp-avif-bandwidth-calculator", l => check("b3 bandwidth", l({ originalKB: 100, modernKB: 40, imagesPerPage: 10, pageviews: 1000 }).savedKB === 600000));
await logicCheck("svg-to-jsx-converter", l => check("b3 svg jsx", l('<svg stroke-width="2" class="i"></svg>').includes("strokeWidth") && l('<svg stroke-width="2"></svg>').includes("export default function")));
await logicCheck("robots-txt-generator", l => check("b3 robots", l({ Googlebot: true, GPTBot: false }, []).includes("User-agent: GPTBot")));
await logicCheck("css-grid-generator", l => check("b3 css grid", l({ cols: 3, rows: 2, gap: 12 }).includes("repeat(3, 1fr)")));
await logicCheck("ascii-table-tool", l => check("b3 ascii row", l(65).char === "A" && l(65).hex === "41" && l(97).dec === 97));

// ── Batch 3 logic assertions (/tmp/b3/imga-tests.js) ──
await logicCheck("photo-editor", l => { const d = { data: new Uint8ClampedArray([100, 100, 100, 255]), width: 1, height: 1 }; l(d, { brightness: 10 }); check("b3 photo editor brightness", d.data[0] === 110 && d.data[1] === 110); });
await logicCheck("image-metadata", l => check("b3 metadata mean", l({ data: new Uint8ClampedArray([255, 0, 0, 255]), width: 1, height: 1 }).meanHex === "#FF0000"));
await logicCheck("remove-image-metadata", l => { const d = { data: new Uint8ClampedArray([9, 8, 7, 255]), width: 1, height: 1 }; const o = l(d); check("b3 strip metadata copy", o.stripped === true && o.data !== d.data && o.data[0] === 9); });
await logicCheck("image-optimizer", l => check("b3 optimizer smallest", l([{ label: "PNG", bytes: 900 }, { label: "WebP q60", bytes: 200 }]).best.label === "WebP q60"));
await logicCheck("screenshot-studio", l => { const r = l({ width: 100, height: 50 }, { padding: 32 }); check("b3 screenshot layout", r.width === 182 && r.height === 168, JSON.stringify(r)); });
await logicCheck("pixelate-image-area", l => { const d = { data: new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]), width: 2, height: 1 }; l(d, null, 2); check("b3 pixelate area averages block", d.data[0] === 128 && d.data[4] === 128, String(d.data[0])); });
await logicCheck("image-splitter", l => { const t = l({ width: 101, height: 51 }, { rows: 2, cols: 2 }); check("b3 splitter tiles", t.length === 4 && t[3].w === 51 && t[3].h === 26); });
await logicCheck("image-combiner", l => { const r = l([{ w: 10, h: 20 }, { w: 30, h: 5 }], "horizontal"); check("b3 combiner layout", r.width === 40 && r.height === 20); });
await logicCheck("contact-sheet-maker", l => { const r = l(6, { cols: 3 }); check("b3 contact sheet layout", r.rows === 2 && r.width === 720 && r.height === 404, JSON.stringify(r)); });
await logicCheck("color-extractor", l => check("b3 colour extractor top", l({ data: new Uint8ClampedArray([255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255]), width: 3, height: 1 })[0].hex === "#FF0000"));
await logicCheck("palette-from-image", l => check("b3 palette from image", l({ data: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]), width: 2, height: 1 }).includes("#FF0000")));
await logicCheck("image-compare", l => { const r = l({ data: new Uint8ClampedArray([0, 0, 0, 255]), width: 1, height: 1 }, { data: new Uint8ClampedArray([255, 0, 0, 255]), width: 1, height: 1 }); check("b3 compare diff", r.sameSize === true && r.diffPercent === 100); });
await logicCheck("image-filters", l => { const d = { data: new Uint8ClampedArray([100, 100, 100, 255]), width: 1, height: 1 }; l(d, "warm"); check("b3 filter warm", d.data[0] === 118 && d.data[2] === 84); });
await logicCheck("image-effects", l => { const d = { data: new Uint8ClampedArray([10, 0, 0, 255, 40, 0, 0, 255]), width: 2, height: 1 }; l(d, "mirror"); check("b3 effect mirror", d.data[4] === 10); });
await logicCheck("duotone-effect", l => { const d = { data: new Uint8ClampedArray([0, 0, 0, 255]), width: 1, height: 1 }; l(d, "#1B2A4A", "#F5D67B"); check("b3 duotone shadow tone", d.data[0] === 27 && d.data[1] === 42 && d.data[2] === 74); });
await logicCheck("posterize-image", l => { const d = { data: new Uint8ClampedArray([128, 100, 30, 255]), width: 1, height: 1 }; l(d, 2); check("b3 posterize levels", d.data[0] === 255 && d.data[1] === 0); });
await logicCheck("edge-detection", l => { const d = { data: new Uint8ClampedArray([0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255, 255]), width: 3, height: 1 }; l(d); check("b3 sobel edge fires", d.data[4] === 255, String(d.data[4])); });
await logicCheck("photo-pencil-sketch", l => { const d = { data: new Uint8ClampedArray([255, 255, 255, 255]), width: 1, height: 1 }; l(d); check("b3 sketch white stays white", d.data[0] === 255); });
await logicCheck("colorize-image", l => { const d = { data: new Uint8ClampedArray([0, 0, 0, 255]), width: 1, height: 1 }; l(d, "#20304F", "#C96F2E", "#F7E8C3"); check("b3 colorize shadow stop", d.data[0] === 32 && d.data[1] === 48 && d.data[2] === 79); });
await logicCheck("vignette-effect", l => { const px = []; for (let i = 0; i < 9; i++) px.push(200, 200, 200, 255); const d = { data: new Uint8ClampedArray(px), width: 3, height: 3 }; l(d, 1); check("b3 vignette corners dark centre brighter", d.data[0] === 0 && d.data[16] > d.data[0], d.data[0] + "/" + d.data[16]); });
await logicCheck("film-grain", l => { const a = { data: new Uint8ClampedArray([100, 100, 100, 255]), width: 1, height: 1 }; const b = { data: new Uint8ClampedArray([100, 100, 100, 255]), width: 1, height: 1 }; l(a, 24, 42); l(b, 24, 42); check("b3 grain deterministic seed", a.data[0] === b.data[0] && a.data[0] !== 100, String(a.data[0])); });
await logicCheck("blur-image", l => { const d = { data: new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]), width: 2, height: 1 }; l(d, 1); check("b3 box blur mixes neighbours", d.data[0] >= 127 && d.data[0] <= 128, String(d.data[0])); });
await logicCheck("gamma-correction", l => { const d = { data: new Uint8ClampedArray([64, 64, 64, 255]), width: 1, height: 1 }; l(d, 2); check("b3 gamma brightens", d.data[0] > 120 && d.data[0] < 135, String(d.data[0])); });
await logicCheck("hue-shift", l => { const d = { data: new Uint8ClampedArray([255, 0, 0, 255]), width: 1, height: 1 }; l(d, 120); check("b3 hue shift red to green", d.data[1] === 255 && d.data[0] === 0, Array.from(d.data).join(",")); });
await logicCheck("solarize-image", l => { const d = { data: new Uint8ClampedArray([200, 10, 10, 255]), width: 1, height: 1 }; l(d, 128); check("b3 solarize inverts bright only", d.data[0] === 55 && d.data[1] === 10); });
await logicCheck("color-blindness-simulator", l => { const d = { data: new Uint8ClampedArray([255, 0, 0, 255]), width: 1, height: 1 }; l(d, "deuteranopia"); check("b3 deuteranopia matrix", d.data[0] === 159 && d.data[1] === 178, Array.from(d.data).join(",")); });
await logicCheck("image-viewer", l => { const r = l({ width: 100, height: 50 }, 2); check("b3 viewer zoom dims", r.width === 200 && r.height === 100); });
await logicCheck("image-flipper", l => { const d = { data: new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 255]), width: 2, height: 1 }; l(d, "horizontal"); check("b3 flipper swaps sides", d.data[0] === 40 && d.data[4] === 10); });
await logicCheck("image-border-frame", l => { const o = l({ data: new Uint8ClampedArray(16).fill(255), width: 2, height: 2 }, 2, "#000000"); check("b3 border grows canvas", o.width === 6 && o.height === 6 && o.data[0] === 0); });
await logicCheck("rounded-corners-image", l => { const px = []; for (let i = 0; i < 100; i++) px.push(255, 255, 255, 255); const d = { data: new Uint8ClampedArray(px), width: 10, height: 10 }; l(d, 5); check("b3 rounded corner transparent", d.data[3] === 0 && d.data[(5 * 10 + 5) * 4 + 3] === 255); });
await logicCheck("circle-crop", l => { const px = []; for (let i = 0; i < 16; i++) px.push(255, 255, 255, 255); const d = { data: new Uint8ClampedArray(px), width: 4, height: 4 }; l(d); check("b3 circle crop corner transparent", d.data[3] === 0); });

// ── Batch 3 logic assertions (/tmp/b3/imgb-tests.js) ──
// Batch 3 (imgb) logic assertions — paste into tests/smoke.mjs logic section.
await logicCheck("gif-maker", l => check("b3 gif header", String.fromCharCode.apply(null, Array.prototype.slice.call(l.encode(2, 2, [new Uint8Array([0, 85, 170, 255])], 10), 0, 6)) === "GIF89a"));
await logicCheck("gif-maker", l => check("b3 gif trailer + size", (function () { var g = l.encode(2, 2, [new Uint8Array([0, 85, 170, 255])], 10); return g[g.length - 1] === 0x3B && g.length > 800; })()));
await logicCheck("gif-maker", l => check("b3 gif quantize", l.quantize(255, 0, 0) === 224 && l.quantize(0, 0, 255) === 3 && l.palette().length === 768));
await logicCheck("image-to-ico", l => check("b3 ico header", (function () { var ico = l([{ size: 16, bytes: new Uint8Array([9, 9, 9]) }, { size: 32, bytes: new Uint8Array([1, 2]) }]); return ico[0] === 0 && ico[2] === 1 && (ico[4] | (ico[5] << 8)) === 2; })()));
await logicCheck("image-to-ico", l => check("b3 ico entries + length", (function () { var ico = l([{ size: 16, bytes: new Uint8Array([9, 9, 9]) }, { size: 256, bytes: new Uint8Array([1]) }]); return ico[6] === 16 && ico[22] === 0 && ico.length === 6 + 32 + 3 + 1; })()));
await logicCheck("remove-solid-background", l => check("b3 chroma key clears match", (function () { var px = { data: new Uint8ClampedArray([0, 255, 0, 255, 10, 10, 10, 255]) }; var n = l(px, { r: 0, g: 255, b: 0 }, 40); return n === 1 && px.data[3] === 0 && px.data[7] === 255; })()));
await logicCheck("remove-white-background", l => check("b3 white removal", (function () { var px = { data: new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]) }; var n = l(px, 40); return n === 1 && px.data[3] === 0 && px.data[7] === 255; })()));
await logicCheck("signature-extractor", l => check("b3 signature keeps ink only", (function () { var px = { data: new Uint8ClampedArray([20, 20, 20, 255, 250, 250, 250, 255]) }; var n = l(px, 180); return n === 1 && px.data[3] > 0 && px.data[7] === 0; })()));
await logicCheck("green-screen-remover", l => check("b3 green key + spill", (function () { var px = { data: new Uint8ClampedArray([0, 255, 0, 255, 100, 130, 90, 255]) }; var n = l(px, 30); return n === 1 && px.data[3] === 0 && px.data[5] <= 100; })()));
await logicCheck("image-to-ascii-art", l => check("b3 ascii dimensions + ramp", (function () { var px = { width: 4, height: 2, data: new Uint8ClampedArray(32) }; var art = l(px, 4); var lines = art.split("\n"); return lines.length === 1 && lines[0] === "@@@@"; })()));
await logicCheck("image-to-ascii-art", l => check("b3 ascii white is blank", (function () { var px = { width: 2, height: 2, data: new Uint8ClampedArray(16).fill(255) }; return l(px, 2).trim() === ""; })()));
await logicCheck("sprite-sheet-generator", l => check("b3 sprite layout", (function () { var s = l(5, 2, 10, 10, 0); return s.sheetWidth === 20 && s.sheetHeight === 30 && s.positions.length === 5 && s.positions[4].x === 0 && s.positions[4].y === 20; })()));
await logicCheck("batch-crop-to-ratio", l => check("b3 crop rect 16:9", (function () { var r = l(100, 100, 16, 9); return r.width === 100 && r.height === 56 && r.x === 0 && r.y === 22; })()));
await logicCheck("batch-rotate-images", l => check("b3 rotated bounds swap", l(100, 50, 90).width === 50 && l(100, 50, 90).height === 100 && l(100, 50, 180).width === 100));
await logicCheck("add-caption-to-image", l => check("b3 caption layout bottom", (function () { var c = l(200, 100, "Hi", "bottom", 20); return c.canvasHeight === 138 && c.bandY === 100 && c.textY === 119 && c.imageY === 0; })()));
await logicCheck("jpg-to-png", l => check("b3 conv jpg->png config", l.from === "jpeg" && l.to === "png" && l.mime === "image/png" && l.ext === "png" && l.needsBg === false));
await logicCheck("png-to-jpg", l => check("b3 conv png->jpg needs bg", l.from === "png" && l.to === "jpeg" && l.mime === "image/jpeg" && l.needsBg === true));
await logicCheck("avif-to-png", l => check("b3 conv avif->png config", l.from === "avif" && l.to === "png" && l.ext === "png"));
await logicCheck("batch-image-converter", l => check("b3 conv webp pair via config fn", l("webp-to-jpg").mime === "image/jpeg" && l("gif-to-png").from === "gif"));
await logicCheck("stitch-screenshots-vertical", l => check("b3 stitch vertical layout", (function () { var s = l([{ width: 10, height: 5 }, { width: 8, height: 7 }], 2); return s.width === 10 && s.height === 14 && s.offsets[1].y === 7; })()));
await logicCheck("stitch-images-side-by-side", l => check("b3 stitch horizontal layout", (function () { var s = l([{ width: 10, height: 5 }, { width: 8, height: 7 }], 0); return s.width === 18 && s.height === 7 && s.offsets[1].x === 10; })()));
await logicCheck("batch-image-processor", l => check("b3 fit size keeps ratio", l(2000, 1000, 1200, 0).width === 1200 && l(2000, 1000, 1200, 0).height === 600 && l(100, 50, 0, 0).width === 100));
await logicCheck("meme-generator", l => check("b3 meme wrap uppercases", JSON.stringify(l("hello brave new world", 11)) === JSON.stringify(["HELLO BRAVE", "NEW WORLD"])));
await logicCheck("app-icon-generator", l => check("b3 app icon sizes include pwa pair", l().indexOf(192) !== -1 && l().indexOf(512) !== -1 && l().length === 10));

// ── Batch 3 logic assertions (/tmp/b3/pdf-tests.js) ──
// ToolKaro Batch 3 — PDF pure-logic assertions.
// Drop into tests/smoke.mjs alongside the other logic checks; uses the
// logicCheck(id, fn) helper pattern (logic passed in as `l`, assert with check()).

await logicCheck("reorder-pdf-pages", l => check("b3 reorder parses order", JSON.stringify(l("3,1,2", 3)) === "[2,0,1]"));
await logicCheck("reorder-pdf-pages", l => check("b3 reorder rejects out-of-range", (() => { try { l("9", 3); return false; } catch (e) { return true; } })()));
await logicCheck("extract-odd-even-pages", l => check("b3 odd pages of 6", JSON.stringify(l(6, "odd")) === "[0,2,4]"));
await logicCheck("extract-odd-even-pages", l => check("b3 even pages of 6", JSON.stringify(l(6, "even")) === "[1,3,5]"));
await logicCheck("extract-odd-even-pages", l => check("b3 even pages of 1 is empty", JSON.stringify(l(1, "even")) === "[]"));
await logicCheck("duplicate-pdf-pages", l => check("b3 duplicate plan repeats in place", JSON.stringify(l([0, 2], 3)) === "[0,0,0,2,2,2]"));
await logicCheck("pdf-booklet-maker", l => check("b3 booklet order for 8 pages", JSON.stringify(l(8)) === "[8,1,2,7,6,3,4,5]"));
await logicCheck("pdf-booklet-maker", l => check("b3 booklet order pads 5 pages to 8 slots", JSON.stringify(l(5)) === "[0,1,2,0,0,3,4,5]"));
await logicCheck("pdf-booklet-maker", l => check("b3 booklet order for 4 pages", JSON.stringify(l(4)) === "[4,1,2,3]"));
await logicCheck("merge-front-back-scans", l => check("b3 interleave reverses backs", JSON.stringify(l(3, 3).map(s => (s.src === 0 ? "F" : "B") + (s.page + 1))) === '["F1","B3","F2","B2","F3","B1"]'));
await logicCheck("merge-front-back-scans", l => check("b3 interleave with missing back", JSON.stringify(l(2, 1).map(s => (s.src === 0 ? "F" : "B") + (s.page + 1))) === '["F1","B1","F2"]'));
await logicCheck("pdf-version-checker", l => check("b3 version parse 1.7", l("%PDF-1.7\n%âãÏÓ\n") === "1.7"));
await logicCheck("pdf-version-checker", l => check("b3 version parse rejects junk", l("not a pdf at all") === null));
await logicCheck("pdf-structure-inspector", l => check("b3 header parse flags linearized + version", (() => { const h = l("%PDF-1.4\n1 0 obj<</Linearized 1.0>>endobj"); return h.version === "1.4" && h.linearized === true && h.hasEncrypt === false; })()));
await logicCheck("n-up-pdf", l => check("b3 n-up 4 grid maths", (() => { const lay = l(4, 612, 792, 612, 792, 0, 0); return lay.cols === 2 && lay.rows === 2 && lay.cells.length === 4 && Math.abs(lay.scale - 0.5) < 1e-9; })()));
await logicCheck("n-up-pdf", l => check("b3 n-up first cell sits top-left", (() => { const lay = l(4, 612, 792, 612, 792, 0, 0); return lay.cells[0].x === 0 && lay.cells[0].y === 396; })()));
await logicCheck("n-up-pdf", l => check("b3 n-up rejects 3", (() => { try { l(3, 612, 792, 612, 792, 0, 0); return false; } catch (e) { return true; } })()));
await logicCheck("pdf-word-counter", l => check("b3 word count", (() => { const c = l("Hello world. Hello again, world!"); return c.words === 5 && c.charsNoSpaces === 28; })()));
await logicCheck("pdf-word-counter", l => check("b3 word count empty", l("").words === 0 && l("   ").words === 0));
await logicCheck("pdf-page-size-orientation", l => check("b3 A4 size maths", (() => { const i = l(595.28, 841.89); return i.mm.w === 210 && i.mm.h === 297 && i.orientation === "portrait" && i.inches.w === 8.27; })()));
await logicCheck("pdf-page-size-orientation", l => check("b3 landscape detection", l(842, 595).orientation === "landscape"));
await logicCheck("bates-numbering", l => check("b3 bates zero-pads", l("CASE-", 1, 6, 0) === "CASE-000001" && l("CASE-", 1, 6, 41) === "CASE-000042"));
await logicCheck("crop-pdf", l => check("b3 crop box maths", (() => { const b = l(612, 792, { top: 36, right: 36, bottom: 36, left: 36 }); return b.x === 36 && b.y === 36 && b.width === 540 && b.height === 720; })()));
await logicCheck("crop-pdf", l => check("b3 crop box rejects over-crop", (() => { try { l(100, 100, { top: 60, right: 0, bottom: 60, left: 0 }); return false; } catch (e) { return true; } })()));
await logicCheck("resize-pdf-pages", l => check("b3 fit scale", Math.abs(l(612, 792, 306, 792) - 0.5) < 1e-9 && l(100, 100, 400, 200) === 2));
await logicCheck("pdf-color-space-inspector", l => check("b3 colour spaces scanned", (() => { const f = l("x /DeviceRGB y /DeviceCMYK z /DeviceRGB"); return f.DeviceRGB === 2 && f.DeviceCMYK === 1 && !("ICCBased" in f); })()));
await logicCheck("compare-pdfs", l => check("b3 text diff counts", (() => { const d = l("a\nb\nc", "a\nx\nc"); return d.onlyInA === 1 && d.onlyInB === 1 && d.identical === false; })()));
await logicCheck("markdown-to-pdf", l => check("b3 markdown strip", l.stripMarkdown("## Hi **there** `code`") === "Hi there code"));
await logicCheck("markdown-to-pdf", l => check("b3 markdown blocks", (() => { const b = l.mdToBlocks("# Title\n\n- one\n- two"); return b[0].type === "h1" && b[1].type === "li" && b.length === 3; })()));
await logicCheck("html-to-pdf", l => check("b3 html blocks", (() => { const b = l("<h1>Head</h1><p>Para text</p><ul><li>Item</li></ul>"); return b[0].type === "h1" && b[0].text === "Head" && b.some(x => x.type === "li" && x.text === "Item"); })()));
await logicCheck("pdf-to-html", l => check("b3 pages to html", l(["Hello world", ""]).includes("<h2>Page 1</h2>") && l(["Hello world", ""]).includes("Hello world") && l(["x", "y"]).includes("<h2>Page 2</h2>")));
await logicCheck("compress-pdf", l => check("b3 compress dpi scale", l.dpiScale(144) === 2 && l.dpiScale(72) === 1));

// ── Batch 3 logic assertions (/tmp/b3/util-tests.js) ──
// Batch 3 (utilities + file) logic assertions — drop into tests/smoke.mjs
// alongside the other logicCheck blocks. All values verified against
// known answers (published barcode check digits, fixed-clock maths).
await logicCheck("ean13-barcode", l => { check("b3 ean13 check digit", l.checkDigit("400638133393") === 1, String(l.checkDigit("400638133393"))); check("b3 ean13 validate", l.validate("4006381333931") === true && l.validate("4006381333932") === false); check("b3 ean13 encode", l.encode("4006381333931").length === 95 && l.encode("4006381333931").startsWith("101")); });
await logicCheck("upc-barcode", l => { check("b3 upc check digit", l.checkDigit("03600024145") === 7, String(l.checkDigit("03600024145"))); check("b3 upc validate", l.validate("036000241457") === true && l.validate("036000241458") === false); check("b3 upc encode", l.encode("036000241457").length === 95); });
await logicCheck("time-calculator", l => { check("b3 time toSeconds", l.toSeconds(1, 30, 15) === 5415); check("b3 time format negative", l.format(-3661) === "-1:01:01", l.format(-3661)); check("b3 time add/subtract", l.add(3600, 1800) === 5400 && l.subtract(3600, 5400) === -1800); });
await logicCheck("timezone-converter", l => { check("b3 tz kolkata", l("2026-01-15T12:00:00Z", "Asia/Kolkata").includes("17:30"), l("2026-01-15T12:00:00Z", "Asia/Kolkata")); check("b3 tz utc", l("2026-01-15T12:00:00Z", "UTC").includes("12:00")); });
await logicCheck("weighted-average", l => check("b3 weighted average", l([80, 90], [3, 1]) === 82.5, String(l([80, 90], [3, 1]))));
await logicCheck("modulo-calculator", l => check("b3 modulo negatives", l(-7, 3) === 2 && l(7, -3) === -2 && l(7, 3) === 1));
await logicCheck("exponent-root-calculator", l => check("b3 exponent and root", l(2, 10) === 1024 && Math.abs(l.root(27, 3) - 3) < 1e-9));
await logicCheck("scientific-calculator", l => { check("b3 sci precedence", l("2+3*4") === 14 && l("(1+2)*(3+4)") === 21); check("b3 sci functions", l("sqrt(16)+2^3") === 12 && l("5!") === 120); });
await logicCheck("wifi-qr-code", l => check("b3 wifi payload", l({ ssid: "Home;Net", password: "p@ss", security: "WPA" }) === "WIFI:T:WPA;S:Home\\;Net;P:p@ss;;", l({ ssid: "Home;Net", password: "p@ss", security: "WPA" })));
await logicCheck("contact-qr-code", l => { const v = l({ name: "Asha Rao", phone: "+919999999999" }); check("b3 vcard format", v.startsWith("BEGIN:VCARD\r\nVERSION:3.0") && v.includes("FN:Asha Rao") && v.includes("END:VCARD"), v); });
await logicCheck("iso8601-formatter", l => { const r = l("2026-01-15T10:30:00.000Z"); check("b3 iso8601 output", r.iso === "2026-01-15T10:30:00.000Z" && r.unixSeconds === 1768473000 && r.dayOfYear === 15, JSON.stringify(r)); });
await logicCheck("relative-time", l => { const now = new Date("2026-06-15T12:00:00Z"); check("b3 relative future", l.format(new Date(now.getTime() + 3 * 86400000), now) === "in 3 days", l.format(new Date(now.getTime() + 3 * 86400000), now)); check("b3 relative past", l.format(new Date(now.getTime() - 2 * 3600000), now) === "2 hours ago"); check("b3 relative parse", l.parseRelative("in 3 days", now).getTime() === now.getTime() + 3 * 86400000 && l.parseRelative("2 hours ago", now).getTime() === now.getTime() - 7200000); });
await logicCheck("duration-calculator", l => { const r = l("2026-01-01T00:00:00Z", "2026-01-03T00:00:00Z"); check("b3 duration maths", r.days === 2 && r.hours === 48 && r.seconds === 172800, JSON.stringify(r)); });
await logicCheck("golden-ratio-calculator", l => { const r = l(100); check("b3 golden ratio", Math.abs(r.larger - 161.803) < 0.01 && Math.abs(r.smaller - 61.803) < 0.01 && Math.abs(r.phi - 1.618034) < 1e-6, JSON.stringify(r)); });
await logicCheck("viewport-unit-calculator", l => { const r = l(100, 1000, 500); check("b3 viewport units", r.vw === 10 && r.vh === 20 && r.vmin === 20 && r.vmax === 10 && l.toPx(10, "vw", 1000, 500) === 100, JSON.stringify(r)); });
await logicCheck("random-picker", l => { check("b3 picker seeded rng", JSON.stringify(l.shuffle([1, 2, 3, 4, 5], l.makeRng(42))) === JSON.stringify(l.shuffle([1, 2, 3, 4, 5], l.makeRng(42)))); check("b3 picker zero rng shuffle", JSON.stringify(l.shuffle([1, 2, 3], () => 0)) === "[2,3,1]", JSON.stringify(l.shuffle([1, 2, 3], () => 0))); });
await logicCheck("random-color-generator", l => check("b3 random color stub rng", l.generate(() => 0).hex === "#000000" && l.generate(() => 0.999).hex === "#FFFFFF" && l.palette(3, () => 0).length === 3));
await logicCheck("random-name-generator", l => check("b3 random names stub rng", l(3, "female", () => 0).join("|") === "Aanya Sharma|Aanya Sharma|Aanya Sharma", l(3, "female", () => 0).join("|")));
await logicCheck("unit-price-comparison", l => { const r = l([{ name: "A", price: 100, qty: 10 }, { name: "B", price: 90, qty: 10 }]); check("b3 unit price ranking", r[0].name === "B" && r[0].best === true && r[1].vsBestPct === 11.1, JSON.stringify(r)); });
await logicCheck("resolution-calculator", l => { const r = l(1920, 1080); check("b3 resolution", r.pixels === 2073600 && r.aspect === "16:9" && r.megapixels === 2.07, JSON.stringify(r)); });
await logicCheck("dpi-print-size", l => check("b3 dpi print size", l.printSize(3000, 300).inches === 10 && Math.abs(l.printSize(3000, 300).cm - 25.4) < 1e-9 && l.pixels(10, 300) === 3000));
await logicCheck("grid-8px-calculator", l => check("b3 8px snap and scale", l.snap(37) === 40 && l.snap(37, "floor") === 32 && JSON.stringify(l.scale(3)) === "[0,8,16,24]"));
await logicCheck("pomodoro-timer", l => check("b3 pomodoro phases", l.format(1500) === "25:00" && l.nextPhase("work", 1) === "shortBreak" && l.nextPhase("work", 4) === "longBreak" && l.nextPhase("shortBreak", 1) === "work"));
await logicCheck("qr-code-scanner", l => { const c = l.capabilities(); check("b3 scanner capabilities shape", typeof c.barcodeDetector === "boolean" && c.any === (c.barcodeDetector || c.camera) && l.extractValue({ rawValue: "hello" }) === "hello"); });
await logicCheck("file-type-detector", l => { check("b3 detect png", l.detect([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], "x.png").type === "PNG image"); check("b3 detect extension mismatch", l.detect([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], "x.jpg").match === false); });
await logicCheck("file-size-analyzer", l => { const r = l([{ name: "a.txt", size: 100 }, { name: "b.txt", size: 300 }, { name: "c.png", size: 200 }]); check("b3 size analyzer", r.total === 600 && r.largest.name === "b.txt" && r.byType.txt.count === 2, JSON.stringify(r)); });
await logicCheck("batch-rename", l => check("b3 batch rename tokens", l.applyPattern("photo.jpg", "img-{n:3}{ext}", 7, "2026-06-15") === "img-007.jpg" && l.buildMap(["a.txt", "b.txt"], "{name}-{n}{ext}", 1, "2026-06-15")[1].to === "b-2.txt", l.applyPattern("photo.jpg", "img-{n:3}{ext}", 7, "2026-06-15")));
await logicCheck("folder-overview", l => { const r = l([{ path: "root/a/b.txt", size: 10 }, { path: "root/c.txt", size: 20 }]); check("b3 folder overview", r.count === 2 && r.total === 30 && r.maxDepth === 2 && r.folderCount === 2, JSON.stringify(r)); });
await logicCheck("archive-browser", l => check("b3 archive filter and summary", l.filterEntries([{ name: "a.txt" }, { name: "b.png" }], "png").length === 1 && l.summarize([{ name: "a", size: 10, dir: false }, { name: "d", dir: true }]).files === 1));
await logicCheck("hex-viewer", l => { check("b3 hex dump line", l.dump([72, 105, 33], 0, 1).startsWith("00000000  48 69 21") && l.dump([72, 105, 33], 0, 1).includes("|Hi!|"), l.dump([72, 105, 33], 0, 1)); check("b3 hex paging", l.pageCount(1024, 32) === 2); });

// ── Batch 4 + 5 logic assertions ────────────────────────────
await logicCheck("font-pairing-finder", l => { check("b4 pairings count", l.pairings.length >= 8); check("b4 pairing css", l.cssFor(l.pairings[0]).includes("font-family:")); });
await logicCheck("font-preview-tool", l => check("b4 font preview css", l.cssFor({ family: "Georgia, serif", size: 40, weight: 700, spacing: 1, lineHeight: 1.4 }).includes("font-size: 40px")));
await logicCheck("svg-optimizer", l => { const r = l.optimize('<svg><!-- c --><rect width="10"  height="10"/></svg>'); check("b4 svg optimize", !r.out.includes("<!--") && r.after < r.before, r.out); });
await logicCheck("svg-viewer", l => { const i = l.info('<svg width="100" height="50" viewBox="0 0 100 50"><rect width="10" height="10"/></svg>'); check("b4 svg info", i.width === "100" && i.viewBox === "0 0 100 50" && i.elements.rect === 1, JSON.stringify(i)); });
await logicCheck("neumorphism-generator", l => { const r = l.shadowFor("#E0E5EC", 8, 16, 1, "flat"); check("b4 neumorphism css", r.css.includes("box-shadow:") && r.dark !== r.light); });
await logicCheck("neo-brutalism-generator", l => check("b4 brutalism css", l.cssFor({ bg: "#FFDC58", fg: "#111111", shadow: "#111111", offset: 6, border: 3, radius: 4 }).includes("box-shadow: 6px 6px 0 #111111")));
await logicCheck("css-blob-generator", l => { check("b4 blob deterministic", l.radius(7) === l.radius(7) && /% .* \/ .*%/.test(l.radius(7)), l.radius(7)); check("b4 blob path", l.path(7, 300).startsWith("M") && l.path(7, 300).endsWith("Z")); });
await logicCheck("css-noise-generator", l => check("b4 noise css", l.cssFor(0.8, 3, 0.5).includes("data:image/svg+xml") && l.cssFor(0.8, 3, 0.5).includes("feTurbulence")));
await logicCheck("css-clamp-generator", l => { check("b4 clamp endpoints", l.sizeAt({ minPx: 16, maxPx: 32, minVw: 360, maxVw: 1200 }, 360) === 16 && l.sizeAt({ minPx: 16, maxPx: 32, minVw: 360, maxVw: 1200 }, 1200) === 32); check("b4 clamp mid", Math.abs(l.sizeAt({ minPx: 16, maxPx: 32, minVw: 360, maxVw: 1200 }, 780) - 24) < 0.01); check("b4 clamp css", l.calc(16, 32, 360, 1200, 16).css.startsWith("clamp(1rem,")); });
await logicCheck("responsive-font-calculator", l => check("b4 responsive font clamps", l.sizeAt({ minPx: 16, maxPx: 32, minVw: 360, maxVw: 1200 }, 100) === 16 && l.sizeAt({ minPx: 16, maxPx: 32, minVw: 360, maxVw: 1200 }, 5000) === 32));
await logicCheck("color-blindness-checker", l => { const g = l.simulate("#FF0000", "achromatopsia"); check("b4 cvd achromatopsia gray", g[1] === g[3] && g[3] === g[5], g); check("b4 cvd types", l.types.length === 8 && l.simulate("#00FF00", "protanopia") !== "#00FF00"); });
await logicCheck("css-background-generator", l => check("b4 bg dots", l.cssFor("dots", "#000000", "#FFFFFF", 24).includes("radial-gradient") && l.cssFor("grid", "#000000", "#FFFFFF", 24).includes("background-size: 24px 24px")));
await logicCheck("mesh-gradient-generator", l => { check("b4 mesh deterministic", JSON.stringify(l.blobs(3)) === JSON.stringify(l.blobs(3)) && l.blobs(3).length === 6); check("b4 mesh css layers", (l.cssFor(l.blobs(3), "#000000").match(/radial-gradient/g) || []).length === 6); });
await logicCheck("pattern-generator", l => { const s = l.tile({ shape: "circle", fg: "#FF0000", bg: "#000000", size: 14, gap: 36, rotation: 0 }); check("b4 pattern tile", s.includes("<circle") && s.includes('width="36"'), s.slice(0, 120)); });
await logicCheck("noise-texture-generator", l => { const px = l.pixel(l.rng(1), "mono"); check("b4 noise pixel", px[0] === px[1] && px[1] === px[2] && px[3] === 255); check("b4 noise rng deterministic", l.rng(5)() === l.rng(5)()); });
await logicCheck("exif-viewer", l => {
  // Build a minimal JPEG EXIF block: Make=Canon, Orientation=1.
  const tiff = []; const p16 = v => tiff.push(v & 255, (v >> 8) & 255); const p32 = v => tiff.push(v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255); const ps = s => { for (const c of s) tiff.push(c.charCodeAt(0)); };
  ps("II"); p16(42); p32(8); p16(2);
  p16(0x010F); p16(2); p32(6); p32(38);
  p16(0x0112); p16(3); p32(1); p16(1); p16(0);
  p32(0); ps("Canon\0");
  const app1 = [0xFF, 0xD8, 0xFF, 0xE1, 0, 2 + 6 + tiff.length];
  for (const c of "Exif\0\0") app1.push(c.charCodeAt(0));
  const jpeg = new Uint8Array([...app1, ...tiff, 0xFF, 0xDA]);
  const info = l.parse(jpeg);
  check("b4 exif make", info && info.Make === "Canon", JSON.stringify(info));
  check("b4 exif orientation", info && info.Orientation === "1");
});
await logicCheck("exif-remover", l => {
  const jpeg = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE1, 0, 8, 65, 66, 67, 68, 69, 70, 0xFF, 0xDA, 1, 2]);
  const r = l.stripJpeg(jpeg);
  check("b4 strip jpeg", r.removed === 1 && r.bytes[2] === 0xFF && r.bytes[3] === 0xDA && l.parse(r.bytes) === null);
});
await logicCheck("encrypt-text", async l => {
  const tok = await l.encrypt("hello toolkaro", "pw123");
  check("b4 crypto token", tok.startsWith("TK1."));
  check("b4 crypto roundtrip", (await l.decrypt(tok, "pw123")) === "hello toolkaro");
  let threw = false; try { await l.decrypt(tok, "nope"); } catch (e) { threw = true; }
  check("b4 crypto wrong pw", threw);
});
await logicCheck("key-pair-generator", async l => {
  check("b4 pem shape", l.pem(new Uint8Array([1, 2, 3]), "PUBLIC KEY").startsWith("-----BEGIN PUBLIC KEY-----"));
  const fp = await l.fingerprint(new Uint8Array([1, 2, 3]).buffer);
  check("b4 fingerprint shape", /^[0-9A-F]{2}(:[0-9A-F]{2}){31}$/.test(fp), fp);
});
await logicCheck("ssh-key-generator", l => {
  const line = l.publicLine("ssh-ed25519", [new Uint8Array(32).fill(7)]);
  const raw = Buffer.from(line.split(" ")[1], "base64");
  check("b4 ssh pub blob", raw.readUInt32BE(0) === 11 && raw.toString("utf8", 4, 15) === "ssh-ed25519" && raw.length === 51, "len=" + raw.length);
});
await logicCheck("audio-inspector", l => { const s = new Float32Array(4410); for (let i = 0; i < s.length; i++) s[i] = Math.sin(2 * Math.PI * 440 * i / 44100); check("b4 audio peak/rms", Math.abs(l.peak(s) - 1) < 0.01 && Math.abs(l.rms(s) - Math.SQRT1_2) < 0.01); });
await logicCheck("waveform-viewer", l => { const s = new Float32Array(1000); for (let i = 0; i < 1000; i++) s[i] = Math.sin(i / 10); const p = l.peaks(s, 10); check("b4 waveform peaks", p.length === 10 && p.some(x => x.max > 0.9)); });
await logicCheck("audio-spectrogram", l => { const sr = 44100, s = new Float32Array(sr / 2); for (let i = 0; i < s.length; i++) s[i] = Math.sin(2 * Math.PI * 440 * i / sr); const frames = l.spectrogram(s, 2048, 1024); let best = 0; const fr = frames[Math.floor(frames.length / 2)]; for (let k = 1; k < fr.length; k++) if (fr[k] > fr[best]) best = k; check("b4 spectrogram peak bin", Math.abs(best - Math.round(440 / (sr / 2048))) <= 2, "bin=" + best); });
await logicCheck("change-audio-volume", l => { check("b4 gain", l.applyGain(new Float32Array([0.5, -0.25]), 2)[0] === 1); check("b4 db gain", Math.abs(l.dbToGain(6) - 1.9953) < 0.001); });
await logicCheck("audio-fade-in-out", l => { const s = new Float32Array(44100).fill(1); const f = l.fade(s, 44100, 0.5, 0.5, "linear"); check("b4 fade ends", Math.abs(f[0]) < 0.01 && Math.abs(f[f.length - 1]) < 0.01 && Math.abs(f[22050] - 1) < 0.01); });
await logicCheck("normalize-audio", l => { const out = l.normalize([new Float32Array([0.5, 0.25])], "peak", 0); check("b4 normalize peak", Math.abs(out[0][0] - 1) < 1e-6 && Math.abs(out[0][1] - 0.5) < 1e-6); });
await logicCheck("remove-silence", l => { const sr = 1000; const s = new Float32Array(3000); for (let i = 0; i < 500; i++) s[i] = 0.8; for (let i = 2000; i < 3000; i++) s[i] = 0.8; const kept = l.ranges(s, sr, -40, 0.1); check("b4 silence ranges", kept.length === 2, JSON.stringify(kept)); const out = l.remove([s], sr, -40, 0.1, 0); check("b4 silence removal shortens", out[0].length >= 1400 && out[0].length < 2600, "len=" + out[0].length); });
await logicCheck("stereo-mono-converter", l => check("b4 downmix", Math.abs(l.downmix(new Float32Array([0.5]), new Float32Array([0.25]))[0] - 0.375) < 1e-7));
await logicCheck("change-audio-speed", l => check("b4 speed resample", l.resample(new Float32Array(1000), 2).length === 500 && l.resample(new Float32Array(1000), 0.5).length === 2000));
await logicCheck("frequency-sweep-generator", l => { const s = l.sweep(44100, 1, 100, 1000, "log"); check("b4 sweep length/finite", s.length === 44100 && s.every(v => isFinite(v) && Math.abs(v) <= 0.71)); });
await logicCheck("binaural-beats-generator", l => { const [L, R] = l.binaural(44100, 1, 200, 10); check("b4 binaural channels", L.length === 44100 && R.length === 44100 && L[500] !== R[500]); });
await logicCheck("dtmf-generator", l => { const s = l.dtmf("5", 44100, 120, 80); check("b4 dtmf length", s.length === Math.round(44100 * 0.12) + Math.round(44100 * 0.08), "len=" + s.length); check("b4 dtmf freqs", l.freqs["5"][0] === 770 && l.freqs["5"][1] === 1336); check("b4 dtmf energy", s.some(v => Math.abs(v) > 0.1)); });
await logicCheck("pink-noise-generator", l => { const s = l.pink(44100, 7); let mean = 0; s.forEach(v => mean += v); mean /= s.length; check("b4 pink finite/centered", s.every(v => isFinite(v)) && Math.abs(mean) < 0.05, "mean=" + mean); });
await logicCheck("brown-noise-generator", l => { const s = l.brown(44100, 7); check("b4 brown finite", s.every(v => isFinite(v)) && s.some(v => Math.abs(v) > 0.05)); });
await logicCheck("tempo-changer-keep-pitch", l => { const sr = 44100, s = new Float32Array(sr / 2); for (let i = 0; i < s.length; i++) s[i] = Math.sin(2 * Math.PI * 440 * i / sr); const fast = l.wsola(s, 2); check("b5 wsola length", Math.abs(fast.length - s.length / 2) < s.length * 0.08, "len=" + fast.length); const zc = l.zeroCrossRate(fast.subarray(1000, fast.length - 1000), sr); check("b5 wsola pitch kept", Math.abs(zc - 440) < 60, "zc=" + zc.toFixed(1)); });
await logicCheck("pitch-shifter", l => { const sr = 44100, s = new Float32Array(sr / 2); for (let i = 0; i < s.length; i++) s[i] = Math.sin(2 * Math.PI * 220 * i / sr); const up = l.shift(s, 12); check("b5 pitch length", Math.abs(up.length - s.length) < s.length * 0.05, "len=" + up.length); const zc = l.zeroCrossRate(up.subarray(1500, up.length - 1500), sr); check("b5 pitch doubles", Math.abs(zc - 440) < 70, "zc=" + zc.toFixed(1)); });
await logicCheck("http-tester", l => { const h = l.parseHeaders("Accept: application/json\nX-Test: 1"); check("b5 http headers", h.Accept === "application/json" && h["X-Test"] === "1"); const r = l.buildRequest({ method: "post", url: "https://x.test", headers: "", body: "{}", contentType: "application/json" }); check("b5 http build", r.options.method === "POST" && r.options.headers["Content-Type"] === "application/json"); const g = l.buildRequest({ method: "GET", url: "https://x.test", headers: "", body: "ignored", contentType: "application/json" }); check("b5 http get no body", !("body" in g.options)); });
await logicCheck("video-to-gif", l => check("b4 gif quantize", l.quantize(255, 255, 255) === 255 && l.quantize(0, 0, 0) === 0 && typeof l.encode === "function"));
await logicCheck("gif-frame-extractor", l => { const W = 9, H = 7; const plane = new Uint8Array(W * H); for (let i = 0; i < plane.length; i++) plane[i] = (i * 13) % 256; const bytes = l.encode(W, H, [plane], 15); const g = l.parse(bytes); check("b4 gif roundtrip", g.width === W && g.frames.length === 1 && g.frames[0].indices.slice(0, W * H).every((v, i) => v === plane[i])); });
await logicCheck("social-image-maker", l => { check("b4 social sizes", l.sizes["instagram-post"][0] === 1080 && l.sizes["youtube-banner"][1] === 1440); const r = l.fit(100, 100, 1080, 1920, "cover"); check("b4 social cover fit", r.w === 1920 && r.h === 1920 && r.x === -420, JSON.stringify(r)); });
await logicCheck("screen-recorder", l => check("b4 recorder capability fn", typeof l.supported === "function" && typeof l.supported() === "boolean"));

// ── Batch 6 logic assertions (Study & Learning) ─────────────
const B6REF = { type: "journal", authors: [{ last: "Nair", first: "Priya" }, { last: "Osei", first: "Daniel" }], year: 2023, title: "Sleep and Memory in College Students", journal: "Journal of Learning Science", volume: 14, issue: 2, pages: "112-129", doi: "10.1234/jls.2023.014" };
await logicCheck("apa-citation-generator", l => check("b6 apa journal", l(B6REF) === "Nair, P., & Osei, D. (2023). Sleep and memory in college students. Journal of Learning Science, 14(2), 112–129. https://doi.org/10.1234/jls.2023.014", l(B6REF)));
await logicCheck("mla-citation-generator", l => check("b6 mla journal", l(B6REF) === "Nair, Priya, and Daniel Osei. \"Sleep and Memory in College Students.\" Journal of Learning Science, vol. 14, no. 2, 2023, pp. 112–129.", l(B6REF)));
await logicCheck("chicago-citation-generator", l => check("b6 chicago journal", l(B6REF) === "Nair, Priya, and Daniel Osei. 2023. \"Sleep and Memory in College Students.\" Journal of Learning Science 14 (2): 112–129.", l(B6REF)));
await logicCheck("harvard-citation-generator", l => check("b6 harvard journal", l(B6REF) === "Nair, P. and Osei, D. (2023) 'Sleep and memory in college students', Journal of Learning Science, 14(2), pp. 112–129.", l(B6REF)));
await logicCheck("vancouver-citation-generator", l => check("b6 vancouver journal", l(B6REF) === "Nair P, Osei D. Sleep and memory in college students. J Learn Sci. 2023;14(2):112-9.", l(B6REF)));
await logicCheck("ieee-citation-generator", l => check("b6 ieee journal", l(B6REF) === "[1] P. Nair and D. Osei, \"Sleep and memory in college students,\" Journal of Learning Science, vol. 14, no. 2, pp. 112–129, 2023.", l(B6REF)));
await logicCheck("bibtex-entry-generator", l => { const s = l(B6REF); check("b6 bibtex key+pages", s.includes("@article{nair2023sleep") && s.includes("pages = {112--129}") && s.includes("author = {Nair, Priya and Osei, Daniel}"), s); });
await logicCheck("doi-citation-builder", l => { check("b6 doi extract url", l.extractDOI("https://doi.org/10.1234/jls.2023.014") === "10.1234/jls.2023.014"); check("b6 doi extract prefix", l.extractDOI("doi:10.1234/jls.2023.014") === "10.1234/jls.2023.014"); check("b6 doi format apa", l.format(B6REF, "apa") === "Nair, P., & Osei, D. (2023). Sleep and memory in college students. Journal of Learning Science, 14(2), 112–129. https://doi.org/10.1234/jls.2023.014"); });
await logicCheck("reference-list-alphabetiser", l => { const r = l("[2] Banana paper\n[1] Apple study\nBanana paper"); check("b6 alphabetiser order", r.sorted.length === 3 && r.sorted[0].includes("Apple study") && r.sorted[2].includes("Banana paper"), JSON.stringify(r.sorted)); const d = l("Banana paper\nApple study\nBanana paper"); check("b6 alphabetiser dupes", Array.isArray(d.duplicates) && d.duplicates.length === 1, JSON.stringify(d.duplicates)); });
await logicCheck("website-citation-generator", l => { const s = l({ type: "website", authors: [{ last: "Sharma", first: "Ritu" }], year: 2024, title: "How to Revise", siteName: "StudyWell", url: "https://studywell.example/revise", accessDate: "2026-01-05" }, "apa"); check("b6 website apa", s.includes("Sharma, R.") && s.includes("How to revise") && s.includes("Studywell") && s.includes("https://studywell.example/revise"), s); });
await logicCheck("spaced-repetition-scheduler", l => { check("b6 sr good", JSON.stringify(l("2026-01-01", "Good")) === JSON.stringify(["2026-01-02", "2026-01-04", "2026-01-08", "2026-01-15", "2026-01-31", "2026-03-02"]), JSON.stringify(l("2026-01-01", "Good"))); check("b6 sr again/easy", l("2026-01-01", "Again")[1] === "2026-01-03" && l("2026-01-01", "Easy")[0] === "2026-01-04"); });
await logicCheck("exam-countdown-calculator", l => { const r = l("2026-01-01", "2026-01-22"); check("b6 countdown", r.days === 21 && r.wholeWeeks === 3 && r.totalHours === 504 && r.isPast === false, JSON.stringify(r)); check("b6 countdown past", l("2026-01-22", "2026-01-01").isPast === true); });
await logicCheck("syllabus-progress-tracker", l => { const r = l("Algebra\nx Geometry\n[x] Trigonometry\nCalculus"); check("b6 syllabus progress", r.total === 4 && r.done === 2 && r.pct === 50, JSON.stringify(r)); });
await logicCheck("study-session-planner", l => { const blocks = l(120, 25, 5); check("b6 session plan sums", blocks.reduce((a, b) => a + b.minutes, 0) === 120 && blocks[blocks.length - 1].type === "focus", JSON.stringify(blocks)); });
await logicCheck("revision-timetable-generator", l => { const s = l(["Maths", "English"], "2026-01-01", "2026-01-04", 2); check("b6 timetable rotation", s.length === 3 && s[0].subject === "Maths" && s[1].subject === "English" && s[2].subject === "Maths" && s[0].hours === 2, JSON.stringify(s)); });
await logicCheck("study-hours-tracker", l => { const r = l("2026-01-01, Maths, 2\n2026-01-01, English, 1.5\n2026-01-02, Maths, 1\nbad line"); check("b6 hours log", r.total === 4.5 && r.bySubject.Maths === 3 && r.errors.length === 1 && r.bestDay === "2026-01-01", JSON.stringify(r)); });
await logicCheck("daily-revision-checklist-maker", l => { const s = l("2026-01-05", ["Algebra", "Geometry"], 2); check("b6 checklist boxes", (s.match(/☐/g) || []).length === 4, s); });
await logicCheck("subject-priority-ranker", l => { const r = l([{ subject: "Maths", examDate: "2026-01-11", remaining: 50, weight: 2 }, { subject: "English", examDate: "2026-01-21", remaining: 50, weight: 1 }], "2026-01-01"); check("b6 priority rank", r[0].subject === "Maths" && r[0].score > r[1].score, JSON.stringify(r)); });
await logicCheck("text-difficulty-scorer", l => { const r = l("The cat sat on the mat."); check("b6 flesch counts", r.words === 6 && r.sentences === 1 && r.syllables === 6, JSON.stringify(r)); check("b6 flesch values", Math.abs(r.readingEase - 116.1) < 0.06 && Math.abs(r.grade - (-1.4)) < 0.06, JSON.stringify(r)); });
await logicCheck("reading-time-estimator", l => { const r = l(Array(400).fill("word").join(" "), 200); check("b6 reading time", r.words === 400 && r.seconds === 120, JSON.stringify(r)); });
await logicCheck("reading-speed-tester", l => { const r = l(200, 60); check("b6 wpm", r.wpm === 200 && r.label === "typical", JSON.stringify(r)); });
await logicCheck("book-reading-progress-tracker", l => { const r = l({ totalPages: 200, currentPage: 50, startISO: "2026-01-01", targetISO: "2026-01-21", todayISO: "2026-01-11" }); check("b6 book progress", r.pct === 25 && r.pagesLeft === 150 && r.perDayNeeded === 15 && r.projectedFinishISO === "2026-02-10", JSON.stringify(r)); });
await logicCheck("sq3r-reading-worksheet", l => { const s = l("Chapter 1", ["Introduction", "Methods"]); check("b6 sq3r stages", ["Survey", "Question", "Read", "Recite", "Review"].every(h => s.includes(h)), s.slice(0, 200)); });
await logicCheck("vocabulary-list-builder", l => { const v = l("the cat and the dog cat", { minLen: 1, hideCommon: false }); const cat = v.find(e => e.word === "cat"); check("b6 vocab counts", !!cat && cat.count === 2 && v[0].word === "and", JSON.stringify(v)); });
await logicCheck("unknown-words-highlighter", l => { const r = l("the quick brown fox", ["the", "fox"]); check("b6 unknown words", r.total === 4 && r.unknownCount === 2, JSON.stringify(r)); });
await logicCheck("cornell-notes-template-maker", l => { const s = l("Algebra", "2026-01-05"); check("b6 cornell sections", s.includes("Cues") && s.includes("Notes") && s.includes("Summary"), s.slice(0, 200)); });
await logicCheck("chapter-summary-worksheet", l => { const s = l("Chapter 3", 5); check("b6 summary rows", (s.match(/^\d+\./gm) || []).length === 5, s.slice(0, 300)); });
await logicCheck("key-terms-glossary-maker", l => { const r = l("Mitosis :: cell division\nAtom :: smallest unit\nbad line"); check("b6 glossary", r.entries.length === 2 && r.entries[0].term === "Atom" && r.skipped === 1, JSON.stringify(r)); });
await logicCheck("question-bank-maker", l => { const s = l("Fractions", { short: 2, long: 1, mcq: 1 }); check("b6 question bank count", (s.match(/^\d+\./gm) || []).length === 4, s.slice(0, 300)); });
await logicCheck("fill-in-the-blanks-quiz-maker", l => { const r = l("one two three four five six seven eight nine ten", 5); check("b6 blanks key", JSON.stringify(r.key) === JSON.stringify(["five", "ten"]) && r.quiz.includes("(1)____"), JSON.stringify(r)); });
await logicCheck("true-or-false-quiz-maker", l => { const r = l("T The sky is blue.\nF Water is dry."); check("b6 tf key", JSON.stringify(r.key) === JSON.stringify([true, false]), JSON.stringify(r.key)); });
await logicCheck("one-page-revision-sheet-maker", l => { const s = l("Maths", "2026-12-20", "2026-12-08", ["Algebra :: x+y"]); check("b6 revision sheet days", /Days to exam: 12/.test(s), s.slice(0, 300)); });
await logicCheck("concept-map-outline-maker", l => { const r = l("Solar System", ["Planets: Mercury, Venus"]); check("b6 concept map", r.tree.center === "Solar System" && r.tree.branches.length === 1 && r.tree.branches[0].points.length === 2, JSON.stringify(r.tree)); });
await logicCheck("notes-highlighter-planner", l => { const r = l("DNA: the code of life. RNA copies it, e.g. in cells. The MITOCHONDRIA is the powerhouse."); check("b6 highlighter counts", r.capsTerms >= 1 && r.definitions >= 1 && r.examples >= 1, JSON.stringify(r)); });
await logicCheck("flashcard-maker", l => { const cards = l("Q1 :: A1\nQ2 | A2\nbad line"); check("b6 parse cards", cards.length === 2 && cards[0].front === "Q1" && cards.errorCount === 1, "len=" + cards.length + " err=" + cards.errorCount); });
await logicCheck("flashcard-csv-importer", l => { const r = l("front,back\n\"Q, with comma\",A\nQ2,A2\nlonely"); check("b6 csv cards", r.cards.length === 2 && r.cards[0].front === "Q, with comma" && r.skipped === 1, JSON.stringify(r)); });
await logicCheck("anki-deck-exporter", l => { const s = l([{ front: "Q", back: "A" }], "Bio"); check("b6 anki tsv", s.startsWith("#deck: Bio") && s.includes("#separator:tab") && s.includes("Q\tA"), JSON.stringify(s)); });
await logicCheck("mnemonic-sentence-generator", l => { const r = l(["Mercury", "Venus", "Earth", "Mars"]); check("b6 mnemonic", r.initials === "MVEM" && r.sentence === "My Very Every My.", JSON.stringify(r)); });
await logicCheck("acronym-memory-maker", l => check("b6 acronym", l(["Red", "Orange", "Blue"]) === "ROB"));
await logicCheck("first-letter-memory-cue-maker", l => check("b6 first letters", l("The quick, brown fox.\nLazy dogs sleep") === "T q, b f.\nL d s", JSON.stringify(l("The quick, brown fox.\nLazy dogs sleep"))));
await logicCheck("memory-palace-planner", l => { const r = l(["Door", "Sofa"], ["Keys", "Book", "Pen"]); check("b6 palace cycle", r.length === 3 && r[2].station === "Door" && r[2].item === "Pen", JSON.stringify(r)); });
await logicCheck("flashcard-print-sheet-maker", l => { const cards = [1, 2, 3, 4].map(i => ({ front: "F" + i, back: "B" + i })); const g = l(cards); const backs = JSON.stringify(g.backsMirrored); check("b6 print grid mirror", g.fronts.length === 4 && backs.indexOf("B2") > -1 && backs.indexOf("B2") < backs.indexOf("B1"), backs); });
await logicCheck("essay-word-count-planner", l => { const r = l(1000, [{ name: "Introduction", pct: 10 }, { name: "Body", pct: 80 }, { name: "Conclusion", pct: 10 }]); check("b6 essay plan sums", r.reduce((a, s) => a + s.words, 0) === 1000 && r[1].words === 800, JSON.stringify(r)); });
await logicCheck("assignment-deadline-planner", l => { const r = l("2026-01-01", "2026-01-08", ["Research", "Draft", "Edit"]); check("b6 stage plan", r.length === 3 && r[0].endISO < r[1].endISO && r[1].endISO < r[2].endISO && r[2].endISO <= "2026-01-08", JSON.stringify(r)); });
await logicCheck("presentation-slide-timer", l => { const r = l(4, 60); check("b6 slide plan", r.length === 4 && r[0].startSec === 0 && r[0].endSec === 900 && r[3].endSec === 3600, JSON.stringify(r)); });
await logicCheck("speech-duration-calculator", l => { const r = l(Array(130).fill("word").join(" "), 130); check("b6 speech duration", r.words === 130 && r.seconds === 60, JSON.stringify(r)); });
await logicCheck("group-project-task-splitter", l => { const r = l(["Ana", "Ben"], [{ name: "A", effort: 5 }, { name: "B", effort: 3 }, { name: "C", effort: 3 }]); check("b6 task split loads", r.loads.Ana === 5 && r.loads.Ben === 6, JSON.stringify(r.loads)); });
await logicCheck("assignment-cover-page-maker", l => { const s = l({ title: "My Essay", student: "Asha", subject: "History" }); check("b6 cover page", s.includes("MY ESSAY") && s.includes("Asha") && s.includes("History"), s.slice(0, 200)); });
await logicCheck("table-of-contents-maker", l => { const s = l("Intro :: 1\n## Detail :: 2"); check("b6 toc leaders", s.includes("Intro") && /\.{3,}/.test(s), s); });
await logicCheck("bibliography-page-formatter", l => { const r = l("Zebra book\nApple book"); check("b6 biblio sort", r.entries[0] === "Apple book" && r.wrapped.includes("Apple book"), JSON.stringify(r.entries)); });
await logicCheck("group-study-session-planner", l => { const r = l(["Ana", "Ben"], ["Algebra", "Geometry"], 60); check("b6 session agenda", r.length === 2 && r.reduce((a, x) => a + x.minutes, 0) === 60 && r[0].explainer === "Ana" && r[1].explainer === "Ben", JSON.stringify(r)); });
await logicCheck("peer-quiz-exchange-maker", l => { const r = l("Capital of France? :: Paris"); check("b6 peer quiz split", !r.quiz.includes("Paris") && r.key.includes("Paris"), JSON.stringify(r)); });
await logicCheck("class-debate-teams-maker", l => { const r = l(["Zara", "Ana", "Mike", "Ben"], 2); check("b6 debate teams", r[0].members[0].name === "Ana" && r[0].members[0].role === "Speaker 1" && r[1].members[0].name === "Ben", JSON.stringify(r)); });
await logicCheck("seminar-attendance-tracker", l => { const r = l(["Ana", "Ben"], [{ date: "2026-01-05", present: ["Ana"] }]); const ana = r.find(x => x.name === "Ana"), ben = r.find(x => x.name === "Ben"); check("b6 attendance", ana.attended === 1 && ana.pct === 100 && ben.attended === 0 && ben.pct === 0, JSON.stringify(r)); });
await logicCheck("doubt-list-organiser", l => { const r = l("Algebra :: What is x?\nWhy is the sky blue?"); check("b6 doubts grouped", r.total === 2 && r.groups.Algebra.length === 1 && r.groups.Untagged.length === 1, JSON.stringify(r.groups)); });
await logicCheck("study-buddy-schedule-maker", l => { const r = l(["Mon 17:00-19:00"], ["Mon 18:00-20:00"]); check("b6 common slots", r.length === 1 && r[0].minutes === 60 && r[0].day === "Mon", JSON.stringify(r)); });
await logicCheck("class-notes-sharing-index-maker", l => { const r = l("Maths :: Algebra :: Asha :: notes.pdf\nBad line"); check("b6 notes index", r.subjects.Maths.length === 1 && r.flagged === 1, JSON.stringify(r)); });
await logicCheck("teacher-feedback-form-maker", l => { const s = l({ teacher: "Ms Rao", subject: "Maths", className: "8A" }); check("b6 feedback form", s.includes("Ms Rao") && s.includes("Clarity") && s.includes("Doubt-solving") && s.includes("Materials"), s.slice(0, 300)); });

// ── Batch 7 logic assertions (Maths Lab) ────────────────────
await logicCheck("quadratic-equation-solver", l => { const r = l(1, -5, 6); check("b7 quad roots", r.discriminant === 1 && r.nature === "two-real" && JSON.stringify(r.roots) === "[3,2]", JSON.stringify(r)); const c = l(1, 2, 5); check("b7 quad complex", c.nature === "complex" && c.roots[0] === "-1 + 2i", JSON.stringify(c)); const lin = l(0, 2, -8); check("b7 quad linear", lin.nature === "linear" && lin.roots[0] === 4, JSON.stringify(lin)); });
await logicCheck("linear-equation-solver", l => { check("b7 linear x", l(2, 3, 0, 11).x === 4); const none = l(1, 1, 1, 2); check("b7 linear none", none.x === null && String(none.note).includes("no solution"), JSON.stringify(none)); const inf = l(1, 2, 1, 2); check("b7 linear infinite", inf.x === null && String(inf.note).includes("infinite"), JSON.stringify(inf)); });
await logicCheck("simultaneous-equations-two-variable", l => { const r = l(1, 1, 5, 1, -1, 1); check("b7 sim2", r.x === 3 && r.y === 2 && r.determinant === -2, JSON.stringify(r)); });
await logicCheck("simultaneous-equations-three-variable", l => { const r = l([[1, 1, 1, 6], [2, -1, 1, 3], [1, 2, -1, 2]]); check("b7 sim3", r.x === 1 && r.y === 2 && r.z === 3 && r.determinant === 7, JSON.stringify(r)); });
await logicCheck("cubic-equation-solver", l => { const r = l(1, -6, 11, -6); const sorted = [...r.roots].sort((a, b) => a - b); check("b7 cubic roots", JSON.stringify(sorted) === "[1,2,3]", JSON.stringify(r.roots)); const c = l(1, 0, 0, -1); check("b7 cubic one real", c.roots[0] === 1 && String(c.roots[1]).includes("0.866025"), JSON.stringify(c.roots)); });
await logicCheck("inequality-solver", l => { const r = l(2, 3, "<", 11); check("b7 inequality", r.boundary === 4 && r.solution === "x < 4", JSON.stringify(r)); check("b7 inequality flip", l(-2, 0, ">", 6).solution === "x < -3"); });
await logicCheck("log-rules-worksheet", l => { const r = l(2, 8); check("b7 log2 8", r.result === 3 && r.ln === 2.079442 && r.log10 === 0.90309, JSON.stringify(r)); });
await logicCheck("exponent-calculator", l => { check("b7 exp 2^10", l(2, 10).result === 1024); check("b7 exp cube root", l(27, 1 / 3).result === 3); check("b7 exp negative", l(2, -2).result === 0.25); });
await logicCheck("surd-simplifier", l => { const r = l(72); check("b7 surd 72", r.outside === 6 && r.inside === 2, JSON.stringify(r)); const s = l(48); check("b7 surd 48", s.outside === 4 && s.inside === 3, JSON.stringify(s)); const p = l(49); check("b7 surd square", p.outside === 7 && p.inside === 1, JSON.stringify(p)); });
await logicCheck("arithmetic-progression-calculator", l => { const r = l(2, 3, 10); check("b7 ap", r.nthTerm === 29 && r.sum === 155 && r.terms.length === 10, JSON.stringify(r)); });
await logicCheck("geometric-progression-calculator", l => { const r = l(3, 2, 6); check("b7 gp", r.nthTerm === 96 && r.sum === 189, JSON.stringify(r)); check("b7 gp r=1", l(5, 1, 4).sum === 20); });
await logicCheck("polynomial-remainder-calculator", l => { const r = l([1, -6, 11, -6], 1); check("b7 remainder factor", r.remainder === 0 && JSON.stringify(r.quotient) === "[1,-5,6]", JSON.stringify(r)); const s = l([1, 0, -1], 3); check("b7 remainder value", s.remainder === 8 && JSON.stringify(s.quotient) === "[1,3]", JSON.stringify(s)); });
await logicCheck("triangle-area-calculator", l => { check("b7 triangle bh", l.baseHeight(10, 6).area === 30); const h = l.heron(3, 4, 5); check("b7 triangle heron", h.area === 6 && h.semiperimeter === 6, JSON.stringify(h)); });
await logicCheck("circle-area-and-circumference-calculator", l => { const r = l(7); check("b7 circle", r.area === 153.93804 && r.circumference === 43.982297 && r.diameter === 14, JSON.stringify(r)); });
await logicCheck("trapezium-area-calculator", l => check("b7 trapezium", l(8, 5, 4).area === 26));
await logicCheck("parallelogram-area-calculator", l => { const r = l(10, 6, 7); check("b7 parallelogram", r.area === 60 && r.perimeter === 34, JSON.stringify(r)); });
await logicCheck("sector-and-segment-calculator", l => { const r = l(10, 60); check("b7 sector", r.sectorArea === 52.359878 && r.segmentArea === 9.058608 && r.arcLength === 10.471976, JSON.stringify(r)); });
await logicCheck("cube-surface-area-and-volume", l => { const r = l(5); check("b7 cube", r.surfaceArea === 150 && r.volume === 125, JSON.stringify(r)); });
await logicCheck("cuboid-surface-area-and-volume", l => { const r = l(2, 3, 4); check("b7 cuboid", r.surfaceArea === 52 && r.volume === 24, JSON.stringify(r)); });
await logicCheck("cylinder-surface-area-and-volume", l => { const r = l(3, 5); check("b7 cylinder", r.volume === 141.371669 && r.curvedSurfaceArea === 94.24778 && r.totalSurfaceArea === 150.796447, JSON.stringify(r)); });
await logicCheck("cone-surface-area-and-volume", l => { const r = l(3, 4); check("b7 cone", r.slantHeight === 5 && r.volume === 37.699112 && r.curvedSurfaceArea === 47.12389 && r.totalSurfaceArea === 75.398224, JSON.stringify(r)); });
await logicCheck("sphere-surface-area-and-volume", l => { const r = l(3); check("b7 sphere", r.surfaceArea === 113.097336 && r.volume === 113.097336, JSON.stringify(r)); });
await logicCheck("pyramid-volume-calculator", l => check("b7 pyramid", l(36, 9).volume === 108));
await logicCheck("prism-volume-calculator", l => check("b7 prism", l(20, 10).volume === 200));
await logicCheck("polygon-interior-angle-calculator", l => { const r = l(6); check("b7 polygon", r.sumOfAngles === 720 && r.interiorAngle === 120 && r.exteriorAngle === 60, JSON.stringify(r)); });
await logicCheck("pythagoras-theorem-solver", l => { check("b7 pyth hyp", l("hypotenuse", 3, 4).result === 5); check("b7 pyth leg", l("leg", 3, 5).result === 4); });
await logicCheck("sine-cosine-tangent-calculator", l => { const r = l(30); check("b7 trig ratios", r.sin === 0.5 && r.cos === 0.866025 && r.tan === 0.57735, JSON.stringify(r)); check("b7 tan 90 undefined", l(90).tan === null); });
await logicCheck("inverse-trigonometric-calculator", l => { check("b7 asin", l("sin", 0.5).angle === 30); check("b7 acos", l("cos", 0.5).angle === 60); check("b7 atan", l("tan", 1).angle === 45); });
await logicCheck("sine-rule-solver", l => { check("b7 sine rule side", l.side(10, 30, 45).result === 14.142136); const a = l.angle(8, 10, 30); check("b7 sine rule angle", a.result === 38.682187 && a.alternate === 141.317813, JSON.stringify(a)); });
await logicCheck("cosine-rule-solver", l => { check("b7 cosine rule side", l.side(5, 7, 60).result === 6.244998); check("b7 cosine rule angle", l.angle(5, 3, 4).result === 90); });
await logicCheck("triangle-angle-finder", l => { const r = l(50, 60); check("b7 angle finder", r.third === 70 && r.type === "acute", JSON.stringify(r)); check("b7 angle finder right", l(90, 30).type === "right-angled"); check("b7 angle finder obtuse", l(100, 30).type === "obtuse"); });
await logicCheck("radian-degree-converter-maths", l => { check("b7 deg to rad", l(180, "deg").result === 3.141593); check("b7 rad to deg", l(Math.PI, "rad").result === 180); });
await logicCheck("bearing-calculator", l => { check("b7 back bearing", l.backBearing(50) === 230); check("b7 bearing cw", l.turn(50, 90, "cw").result === 140); check("b7 bearing ccw", l.turn(50, 90, "ccw").result === 320); });
await logicCheck("angle-of-elevation-calculator", l => { check("b7 elevation angle", l.angle(10, 10).result === 45); check("b7 elevation height", l.height(45, 20).result === 20); check("b7 elevation distance", l.distance(45, 20).result === 20); });
await logicCheck("prime-number-checker", l => { check("b7 prime 97", l(97).isPrime === true); const c = l(91); check("b7 prime 91", c.isPrime === false && c.smallestFactor === 7, JSON.stringify(c)); check("b7 prime 1", l(1).isPrime === false); });
await logicCheck("prime-factorisation-tool", l => { const r = l(360); check("b7 factorisation", JSON.stringify(r.factors) === "[[2,3],[3,2],[5,1]]" && r.expression === "2³ × 3² × 5", JSON.stringify(r)); });
await logicCheck("hcf-and-lcm-calculator", l => { const r = l(12, 18); check("b7 hcf lcm", r.hcf === 6 && r.lcm === 36, JSON.stringify(r)); });
await logicCheck("divisibility-checker", l => { const r = l(123456, 3); check("b7 divisibility", r.divisible === true && r.quotient === 41152 && r.remainder === 0, JSON.stringify(r)); const s = l(100, 7); check("b7 divisibility no", s.divisible === false && s.remainder === 2, JSON.stringify(s)); });
await logicCheck("factorial-and-permutation-calculator", l => { check("b7 factorial", l.factorial(5) === "120" && l.factorial(20) === "2432902008176640000"); check("b7 permutation", l.permutation(10, 3) === "720"); });
await logicCheck("combination-ncr-calculator", l => check("b7 ncr", l(10, 3).result === "120"));
await logicCheck("modular-arithmetic-tool", l => { const r = l(-7, 3); check("b7 mod negative", r.remainder === 2 && r.quotient === -3, JSON.stringify(r)); const s = l(17, 5); check("b7 mod", s.remainder === 2 && s.quotient === 3, JSON.stringify(s)); });
await logicCheck("digital-root-calculator", l => { const r = l(9875); check("b7 digital root", r.root === 2 && JSON.stringify(r.steps) === JSON.stringify(["9875 → 29", "29 → 11", "11 → 2"]), JSON.stringify(r)); });
await logicCheck("perfect-number-checker", l => { const r = l(28); check("b7 perfect", r.isPerfect === true && r.classification === "perfect" && r.sum === 28, JSON.stringify(r)); check("b7 abundant", l(12).classification === "abundant"); check("b7 deficient", l(8).classification === "deficient"); });
await logicCheck("armstrong-number-checker", l => { const r = l(153); check("b7 armstrong", r.isArmstrong === true && r.sum === 153 && r.power === 3, JSON.stringify(r)); check("b7 armstrong no", l(10).isArmstrong === false); });
await logicCheck("palindrome-number-checker", l => { const r = l(1221); check("b7 palindrome", r.isPalindrome === true && r.reversed === 1221, JSON.stringify(r)); const s = l(120); check("b7 palindrome no", s.isPalindrome === false && s.reversed === 21, JSON.stringify(s)); });
await logicCheck("number-to-roman-maths-lab", l => { check("b7 roman 2024", l(2024).roman === "MMXXIV"); check("b7 roman 49", l(49).roman === "XLIX"); check("b7 roman 1994", l(1994).roman === "MCMXCIV"); });
await logicCheck("fraction-simplifier", l => { const r = l(12, 18); check("b7 simplify", r.num === 2 && r.den === 3 && r.hcf === 6 && r.decimal === 0.666667, JSON.stringify(r)); const z = l(0, 5); check("b7 simplify zero", z.num === 0 && z.den === 1, JSON.stringify(z)); });
await logicCheck("fraction-addition-calculator", l => { const r = l(1, 2, 1, 3, "+"); check("b7 fraction add", r.num === 5 && r.den === 6 && r.lcd === 6, JSON.stringify(r)); const s = l(3, 4, 1, 4, "-"); check("b7 fraction sub", s.num === 1 && s.den === 2 && s.lcd === 4, JSON.stringify(s)); });
await logicCheck("fraction-to-decimal-converter-maths", l => { const r = l(1, 3); check("b7 frac dec third", r.decimalText === "0.(3)" && r.isRecurring === true && r.cycle === "3" && r.percentText === "33.33%", JSON.stringify(r)); const q = l(1, 4); check("b7 frac dec quarter", q.decimalText === "0.25" && q.isRecurring === false, JSON.stringify(q)); check("b7 frac dec 5/6", l(5, 6).decimalText === "0.8(3)"); check("b7 frac dec 7/3", l(7, 3).decimalText === "2.(3)"); });
await logicCheck("mixed-number-converter", l => { const m = l.toMixed(7, 3); check("b7 to mixed", m.whole === 2 && m.num === 1 && m.den === 3, JSON.stringify(m)); const i = l.toImproper(2, 1, 3); check("b7 to improper", i.num === 7 && i.den === 3, JSON.stringify(i)); });
await logicCheck("ratio-simplifier", l => { const r = l([12, 18]); check("b7 ratio", JSON.stringify(r.parts) === "[2,3]" && r.hcf === 6, JSON.stringify(r)); check("b7 ratio 3 parts", JSON.stringify(l([4, 6, 8]).parts) === "[2,3,4]"); });
await logicCheck("ratio-split-calculator", l => { const r = l(100, [2, 3]); check("b7 ratio split", JSON.stringify(r.shares) === "[40,60]" && r.unitValue === 20, JSON.stringify(r)); check("b7 ratio split halves", JSON.stringify(l(10, [1, 3]).shares) === "[2.5,7.5]"); });
await logicCheck("proportion-solver", l => { const r = l({ a: 2, b: 3, c: 4, d: null }); check("b7 proportion d", r.missing === "d" && r.value === 6, JSON.stringify(r)); const s = l({ a: null, b: 4, c: 3, d: 6 }); check("b7 proportion a", s.missing === "a" && s.value === 2, JSON.stringify(s)); });
await logicCheck("percentage-change-maths-lab", l => { const r = l(80, 100); check("b7 pct increase", r.change === 20 && r.percentChange === 25 && r.direction === "increase", JSON.stringify(r)); const s = l(100, 80); check("b7 pct decrease", s.change === -20 && s.percentChange === -20 && s.direction === "decrease", JSON.stringify(s)); });
await logicCheck("mean-median-mode-calculator", l => { const r = l([2, 4, 4, 6, 8]); check("b7 mean median mode", r.count === 5 && r.sum === 24 && r.mean === 4.8 && r.median === 4 && JSON.stringify(r.modes) === "[4]", JSON.stringify(r)); check("b7 no mode", JSON.stringify(l([1, 2, 3]).modes) === "[]"); });
await logicCheck("range-and-quartile-calculator", l => { const r = l([1, 2, 3, 4, 5, 6, 7, 8]); check("b7 quartiles even", r.q1 === 2.5 && r.median === 4.5 && r.q3 === 6.5 && r.iqr === 4 && r.range === 7, JSON.stringify(r)); const o = l([1, 2, 3, 4, 5]); check("b7 quartiles odd", o.q1 === 1.5 && o.median === 3 && o.q3 === 4.5, JSON.stringify(o)); });
await logicCheck("probability-calculator", l => { const r = l(3, 10); check("b7 probability", r.probability === 0.3 && r.fraction === "3/10" && r.percent === 30, JSON.stringify(r)); check("b7 probability reduced", l(5, 10).fraction === "1/2"); });
await logicCheck("dice-probability-calculator", l => { const r = l(7); check("b7 dice 7", r.ways === 6 && r.fraction === "1/6" && r.percent === 16.67, JSON.stringify(r)); const t = l(2); check("b7 dice 2", t.ways === 1 && t.fraction === "1/36", JSON.stringify(t)); });
await logicCheck("coin-toss-probability-calculator", l => { const r = l(3, 2); check("b7 coin", r.ways === 3 && r.totalOutcomes === 8 && r.fraction === "3/8" && r.percent === 37.5, JSON.stringify(r)); });
await logicCheck("normal-distribution-calculator", l => { const r = l(85, 70, 10); check("b7 normal", r.z === 1.5 && r.pBelow === 0.933193 && r.pAbove === 0.066807, JSON.stringify(r)); check("b7 normal mean", l(70, 70, 10).pBelow === 0.5); });
await logicCheck("z-score-calculator", l => { const r = l(85, 70, 10); check("b7 zscore", r.z === 1.5 && String(r.interpretation).includes("above the mean"), JSON.stringify(r)); });
await logicCheck("correlation-coefficient-calculator", l => { const r = l([1, 2, 3], [2, 4, 6]); check("b7 corr perfect", r.r === 1 && r.rSquared === 1 && r.strength === "very strong" && r.direction === "positive", JSON.stringify(r)); const s = l([1, 2, 3, 4], [2, 3, 5, 4]); check("b7 corr 0.8", s.r === 0.8 && s.rSquared === 0.64 && s.strength === "strong", JSON.stringify(s)); });
await logicCheck("matrix-addition-calculator", l => check("b7 matrix add", JSON.stringify(l([[1, 2], [3, 4]], [[5, 6], [7, 8]]).result) === "[[6,8],[10,12]]"));
await logicCheck("matrix-multiplication-calculator", l => check("b7 matrix multiply", JSON.stringify(l([[1, 2], [3, 4]], [[5, 6], [7, 8]]).result) === "[[19,22],[43,50]]"));
await logicCheck("matrix-determinant-calculator", l => { check("b7 det 2x2", l([[1, 2], [3, 4]]).det === -2); check("b7 det 3x3", l([[2, 0, 0], [0, 3, 0], [0, 0, 4]]).det === 24); });
await logicCheck("matrix-inverse-calculator", l => { const r = l([[1, 2], [3, 4]]); check("b7 inverse", r.determinant === -2 && JSON.stringify(r.inverse) === "[[-2,1],[1.5,-0.5]]", JSON.stringify(r)); });
await logicCheck("vector-magnitude-calculator", l => { const r = l([3, 4]); check("b7 magnitude", r.magnitude === 5 && JSON.stringify(r.unitVector) === "[0.6,0.8]", JSON.stringify(r)); });
await logicCheck("dot-product-calculator", l => { const r = l([1, 2, 3], [4, 5, 6]); check("b7 dot", r.result === 32 && r.angle === 12.933154, JSON.stringify(r)); });
await logicCheck("straight-line-equation-finder", l => { const r = l(0, 1, 2, 5); check("b7 line", r.gradient === 2 && r.intercept === 1 && r.equation === "y = 2x + 1" && r.vertical === false, JSON.stringify(r)); const v = l(3, 1, 3, 5); check("b7 line vertical", v.vertical === true && v.equation === "x = 3", JSON.stringify(v)); });
await logicCheck("gradient-and-midpoint-calculator", l => { const r = l(1, 2, 5, 6); check("b7 gradient midpoint", r.gradient === 1 && JSON.stringify(r.midpoint) === "[3,4]" && r.distance === 5.656854, JSON.stringify(r)); });

// ── Batch 8 logic assertions (Science Lab) ──────────────────
await logicCheck("speed-velocity-acceleration-calculator", l => { check("b8 speed", l.speed(100, 20).speed === 5); check("b8 acceleration", l.acceleration(0, 20, 4).acceleration === 5); check("b8 final velocity", l.finalVelocity(5, 2, 3).finalVelocity === 11); check("b8 suvat distance", l.distanceTravelled(0, 10, 2).distance === 20); });
await logicCheck("newton-second-law-calculator", l => { check("b8 newton F", l({ F: null, m: 2, a: 3 }).F === 6); check("b8 newton a", l({ F: 10, m: 2, a: null }).a === 5); check("b8 newton m", l({ F: 12, m: null, a: 4 }).m === 3); });
await logicCheck("kinetic-energy-calculator", l => { check("b8 KE", l({ KE: null, m: 2, v: 3 }).KE === 9); check("b8 KE solve v", l({ KE: 100, m: 2, v: null }).v === 10); });
await logicCheck("potential-energy-calculator", l => { check("b8 PE", l({ PE: null, m: 2, h: 10 }).PE === 196.2); check("b8 PE solve h", l({ PE: 196.2, m: 2, h: null }).h === 10); });
await logicCheck("momentum-calculator", l => check("b8 momentum", l({ p: null, m: 3, v: 4 }).p === 12));
await logicCheck("force-and-friction-calculator", l => { const r = l(0.5, 10, null); check("b8 friction basic", r.weight === 98.1 && r.normalForce === 98.1 && r.frictionForce === 49.05, JSON.stringify(r)); const s = l(0.5, 10, 30); check("b8 friction holds", s.moves === false && s.netForce === 0, JSON.stringify(s)); const m = l(0.5, 10, 100); check("b8 friction moves", m.moves === true && m.netForce === 50.95, JSON.stringify(m)); });
await logicCheck("projectile-motion-calculator", l => { const r = l(20, 45); check("b8 projectile", r.range === 40.77472 && r.maxHeight === 10.19368 && r.flightTime === 2.883208 && r.vx === 14.142136 && r.vy === 14.142136, JSON.stringify(r)); });
await logicCheck("pendulum-period-calculator", l => { const r = l.period(1); check("b8 pendulum", r.period === 2.006067 && r.frequency === 0.498488, JSON.stringify(r)); check("b8 pendulum length", l.lengthForPeriod(2).length === 0.993961); });
await logicCheck("work-and-power-calculator", l => { const r = l(10, 5, 2); check("b8 work power", r.work === 50 && r.power === 25, JSON.stringify(r)); });
await logicCheck("pressure-calculator", l => check("b8 pressure", l({ P: null, F: 100, A: 2 }).P === 50));
await logicCheck("ohm-law-calculator", l => { check("b8 ohm V", l({ V: null, I: 2, R: 5 }).V === 10); check("b8 ohm I", l({ V: 12, I: null, R: 4 }).I === 3); check("b8 ohm R", l({ V: 12, I: 3, R: null }).R === 4); });
await logicCheck("electrical-power-calculator", l => check("b8 elec power", l({ P: null, V: 12, I: 2 }).P === 24));
await logicCheck("series-resistance-calculator", l => check("b8 series R", l([2, 3, 5]).total === 10));
await logicCheck("parallel-resistance-calculator", l => { check("b8 parallel R", l([6, 3]).total === 2); check("b8 parallel R2", l([4, 4]).total === 2); });
await logicCheck("wave-speed-calculator", l => check("b8 wave speed", l({ v: null, f: 10, lambda: 2 }).v === 20));
await logicCheck("frequency-and-wavelength-calculator", l => { check("b8 freq from lambda", l({ f: null, lambda: 2 }).f === 150000000); check("b8 lambda from freq", l({ f: 100000000, lambda: null }).lambda === 3); });
await logicCheck("lens-equation-calculator", l => { const r = l({ f: 10, u: 30, v: null }); check("b8 lens", r.v === 15 && r.magnification === 0.5 && r.imageType === "real", JSON.stringify(r)); });
await logicCheck("mirror-equation-calculator", l => { const r = l({ f: 10, u: 30, v: null }); check("b8 mirror", r.v === 15 && r.magnification === 0.5 && r.imageNature === "real and inverted", JSON.stringify(r)); });
await logicCheck("refractive-index-calculator", l => { check("b8 refractive n", l.indexFromSpeed(200000000).n === 1.5); check("b8 refractive v", l.speedFromIndex(1.5).speed === 200000000); check("b8 snell 90", l.snell(1, 1.5, 90).angle2 === 41.810315); check("b8 snell 60", l.snell(1, 1.5, 60).angle2 === 35.26439); const t = l.snell(1.5, 1, 60); check("b8 snell TIR", t.totalInternalReflection === true && t.angle2 === null, JSON.stringify(t)); });
await logicCheck("sound-intensity-level-calculator", l => { check("b8 sound dB", l.level(0.000001).db === 60); check("b8 sound zero", l.level(1e-12).db === 0); check("b8 sound intensity", l.intensity(120).intensity === 1); });
await logicCheck("mole-calculator", l => { check("b8 moles mass", l.fromMass(36, 18).moles === 2); check("b8 moles particles", l.fromParticles(1.2044e24).moles === 2); check("b8 moles gas", l.fromGasVolume(44.8).moles === 2); });
await logicCheck("molar-mass-calculator", l => { check("b8 molar mass water", l("H2O").molarMass === 18.015); check("b8 molar mass lime", l("Ca(OH)2").molarMass === 74.092); check("b8 molar mass co2", l("CO2").molarMass === 44.009); });
await logicCheck("concentration-and-molarity-calculator", l => { check("b8 molarity", l.solve(null, 0.5, 0.25).molarity === 2); check("b8 molarity moles", l.solve(2, null, 0.25).moles === 0.5); const r = l.fromMass(9, 18, 0.25); check("b8 molarity from mass", r.moles === 0.5 && r.molarity === 2, JSON.stringify(r)); });
await logicCheck("dilution-calculator", l => { const r = l(2, 50, 0.5, null); check("b8 dilution", r.V2 === 200 && r.missing === "V2", JSON.stringify(r)); });
await logicCheck("ph-calculator", l => { const a = l.fromH(0.001); check("b8 pH acid", a.pH === 3 && a.type === "acidic", JSON.stringify(a)); check("b8 pH 2", l.fromH(0.01).pH === 2); const b = l.fromOH(0.0001); check("b8 pH from OH", b.pOH === 4 && b.pH === 10 && b.type === "alkaline", JSON.stringify(b)); check("b8 H from pH", Math.abs(l.hFromPH(7).h - 1e-7) < 1e-15); });
await logicCheck("ideal-gas-law-calculator", l => { check("b8 gas V", l({ P: 1, V: null, n: 2, T: 300 }).V === 49.26); check("b8 gas T", l({ P: 2, V: 24.63, n: 1, T: null }).T === 600); });
await logicCheck("percentage-composition-calculator", l => { const r = l("H2O"); const H = r.elements.find(e => e.element === "H"), O = r.elements.find(e => e.element === "O"); check("b8 pct composition", r.molarMass === 18.015 && H.percent === 11.190674 && O.percent === 88.809326, JSON.stringify(r)); });
await logicCheck("empirical-formula-calculator", l => { check("b8 empirical glucose-ish", l({ C: 40, H: 6.67, O: 53.33 }).formula === "CH2O"); check("b8 empirical water", l({ H: 11.19, O: 88.81 }).formula === "H2O"); });
await logicCheck("atom-and-electron-counter", l => { const a = l("H2O"); check("b8 atom count water", a.totalAtoms === 3 && a.totalElectrons === 10, JSON.stringify(a)); const b = l("Ca(OH)2"); check("b8 atom count lime", b.totalAtoms === 5 && b.totalElectrons === 38, JSON.stringify(b)); });
await logicCheck("oxidation-number-calculator", l => { check("b8 oxidation S", l("H2SO4", "S").oxidationNumber === 6); check("b8 oxidation Mn", l("KMnO4", "Mn").oxidationNumber === 7); check("b8 oxidation C", l("CO2", "C").oxidationNumber === 4); check("b8 oxidation peroxide", l("H2O2", "O").oxidationNumber === -1); });
await logicCheck("periodic-table-explorer", l => { check("b8 periodic count", l.elements.length === 118 && l.elements[7].symbol === "O"); const o = l.bySymbol("O"); check("b8 periodic oxygen", o.z === 8 && o.mass === 15.999 && o.group === 16 && o.period === 2, JSON.stringify(o)); check("b8 periodic iron", l.byNumber(26).symbol === "Fe"); });
await logicCheck("element-quick-facts-finder", l => { const au = l("Au"); check("b8 gold facts", au.z === 79 && au.mass === 196.97 && au.neutrons === 118, JSON.stringify(au)); check("b8 oxygen by name", l("oxygen").symbol === "O"); check("b8 iron by number", l(26).symbol === "Fe"); });
await logicCheck("chemical-equation-balancer", l => { const r = l("H2 + O2 -> H2O"); check("b8 balance water", JSON.stringify(r.coefficients) === "[2,1,2]" && r.balancedEquation === "2H2 + O2 -> 2H2O", JSON.stringify(r)); check("b8 balance propane", JSON.stringify(l("C3H8 + O2 -> CO2 + H2O").coefficients) === "[1,5,3,4]"); check("b8 balance permanganate", JSON.stringify(l("KMnO4 + HCl -> KCl + MnCl2 + H2O + Cl2").coefficients) === "[2,16,2,2,8,5]"); });
await logicCheck("stoichiometry-calculator", l => { const m = l.moles("2H2 + O2 -> 2H2O", "H2", 4, "H2O"); check("b8 stoich moles", m.toMoles === 4 && m.ratioFrom === 2 && m.ratioTo === 2, JSON.stringify(m)); const g = l.mass("2H2 + O2 -> 2H2O", "H2", 4, "H2O"); check("b8 stoich mass", g.fromMoles === 1.984127 && g.toGrams === 35.744048, JSON.stringify(g)); });
await logicCheck("limiting-reagent-finder", l => { const r = l("2H2 + O2 -> 2H2O", { H2: 3, O2: 2 }); check("b8 limiting", r.limiting === "H2" && r.extent === 1.5 && r.remaining.O2 === 0.5 && r.remaining.H2 === 0 && r.produced.H2O === 3, JSON.stringify(r)); });
await logicCheck("percentage-yield-calculator", l => check("b8 pct yield", l(16, 20).percentYield === 80));
await logicCheck("half-life-calculator", l => { const r = l.remaining(100, 10, 5); check("b8 half-life remaining", r.remaining === 25 && r.halfLives === 2, JSON.stringify(r)); check("b8 decay constant", l.decayConstant(5).lambda === 0.138629); check("b8 half-life age", l.age(100, 25, 5).age === 10); });
await logicCheck("bond-type-predictor", l => { const i = l.bond("Na", "Cl"); check("b8 bond ionic", i.difference === 2.23 && i.type === "ionic", JSON.stringify(i)); const p = l.bond("H", "Cl"); check("b8 bond polar", p.difference === 0.96 && p.type === "polar covalent", JSON.stringify(p)); check("b8 bond nonpolar", l.bond("H", "H").type === "nonpolar covalent"); check("b8 bond by EN", l.bondByEN(0.93, 3.16).type === "ionic"); });
await logicCheck("punnett-square-generator", l => { const r = l("Aa", "Aa"); check("b8 punnett mono", r.genotypeCounts.AA === 1 && r.genotypeCounts.Aa === 2 && r.genotypeCounts.aa === 1 && r.phenotypeCounts["A_"] === 3 && r.phenotypeCounts.aa === 1, JSON.stringify(r)); const d = l("AaBb", "AaBb"); check("b8 punnett dihybrid", d.phenotypeCounts["A_B_"] === 9 && d.phenotypeCounts["A_bb"] === 3 && d.phenotypeCounts["aaB_"] === 3 && d.phenotypeCounts.aabb === 1, JSON.stringify(d.phenotypeCounts)); });
await logicCheck("dna-base-complement-finder", l => { const r = l("ATGC"); check("b8 dna", r.complement === "TACG" && r.reverseComplement === "GCAT" && r.gcPercent === 50 && r.length === 4, JSON.stringify(r)); });
await logicCheck("codon-table-lookup", l => { const m = l.codon("AUG"); check("b8 codon start", m.aminoAcid === "Methionine" && m.isStart === true, JSON.stringify(m)); check("b8 codon stop", l.codon("UAA").isStop === true); check("b8 codon phe", l.codon("UUU").aminoAcid === "Phenylalanine"); const t = l.translate("AUGUUUUAA"); check("b8 translate", JSON.stringify(t.aminoAcids) === "[\"Met\",\"Phe\",\"Stop\"]" && t.stoppedAt === 2, JSON.stringify(t)); });
await logicCheck("bmi-for-children-and-teens-calculator", l => { const r = l(37.35, 150, 10, "boy"); check("b8 child bmi median", r.bmi === 16.6 && r.percentile === 50 && r.category === "Healthy weight", JSON.stringify(r)); check("b8 child bmi obese", l(60, 140, 10, "boy").category === "Obese"); });
await logicCheck("heart-rate-zone-calculator-science", l => { const z = l.zones(20); check("b8 hr zones", z.maxHR === 200 && z.zones[2].low === 140 && z.zones[2].high === 160, JSON.stringify(z)); const k = l.karvonen(20, 60); check("b8 karvonen", k.heartRateReserve === 140 && k.zones[2].low === 158 && k.zones[2].high === 172, JSON.stringify(k)); });
await logicCheck("population-growth-calculator", l => { check("b8 population", l.growth(1000, 5, 10).final === 1648.721271); check("b8 doubling", l.doublingTime(5).doublingTime === 13.862944); });
await logicCheck("carbon-footprint-estimator-student", l => { check("b8 carbon electricity", l({ electricityKwhPerMonth: 100 }).totalKgPerYear === 984); check("b8 carbon car", l({ carKmPerMonth: 100 }).totalKgPerYear === 228); });
await logicCheck("water-cycle-diagram-label-maker", l => { const r = l(); check("b8 water cycle", r.stages.length === 6 && r.stages[0].label === "Evaporation" && r.answerKey.includes("4. Precipitation") && r.blanksText.includes("______"), JSON.stringify(r.stages.map(s => s.label))); });
await logicCheck("rock-cycle-quiz-maker", l => { const r = l(); check("b8 rock quiz", r.questions.length === 8 && r.questions[0].answer === 1 && r.answerKey.includes("1. B") && !r.quizText.includes("ANSWER"), JSON.stringify(r.questions.length)); });
await logicCheck("latitude-longitude-converter-geography", l => { const r = l.toDMS(28.6139, "lat"); check("b8 toDMS", r.degrees === 28 && r.minutes === 36 && r.seconds === 50.04 && r.hemisphere === "N", JSON.stringify(r)); check("b8 toDecimal", l.toDecimal(28, 36, 50.04, "N").decimal === 28.6139); });
await logicCheck("photosynthesis-equation-explorer", l => { const r = l(6); check("b8 photosynthesis", r.glucose === 1 && r.o2 === 6 && r.masses.glucose === 180.156 && r.masses.co2 === 264.054 && r.balanced === true, JSON.stringify(r)); });
await logicCheck("scientific-notation-converter", l => { const a = l.toScientific("1234000"); check("b8 sci notation", a.mantissa === "1.234" && a.exponent === 6, JSON.stringify(a)); const b = l.toScientific("0.00056"); check("b8 sci notation small", b.mantissa === "5.6" && b.exponent === -4, JSON.stringify(b)); check("b8 sci to standard", l.toStandard("1.234e6").standard === "1234000"); check("b8 sci to standard small", l.toStandard("5.6 × 10^-4").standard === "0.00056"); });
await logicCheck("significant-figures-counter", l => { check("b8 sigfigs a", l.count("0.00456").sigFigs === 3 && l.count("0.004560").sigFigs === 4); check("b8 sigfigs b", l.count("1200").sigFigs === 2 && l.count("1200.").sigFigs === 4 && l.count("1.200").sigFigs === 4); check("b8 sigfigs c", l.count("0.0001").sigFigs === 1 && l.count("5.060").sigFigs === 4); check("b8 sigfigs round", l.roundTo("3.456", 2).rounded === "3.5" && l.roundTo("999", 2).rounded === "1000" && l.roundTo("0.0045678", 2).rounded === "0.0046"); });
await logicCheck("si-prefix-converter", l => { check("b8 si k to m", l.convert(5, "k", "m").result === 5000000); check("b8 si milli to base", l.convert(2500, "m", "").result === 2.5); check("b8 si base to k", l.convert(3, "", "k").result === 0.003); });
await logicCheck("density-calculator-science", l => { check("b8 density", l({ density: null, mass: 100, volume: 20 }).density === 5); check("b8 density mass", l({ density: 5, mass: null, volume: 20 }).mass === 100); });
await logicCheck("temperature-conversion-science-lab", l => { check("b8 temp F", l(100, "C", "F").result === 212); check("b8 temp K", l(0, "C", "K").result === 273.15); check("b8 temp minus40", l(-40, "C", "F").result === -40); let threw = false; try { l(-300, "C", "F"); } catch (e) { threw = true; } check("b8 temp below zero throws", threw); });
await logicCheck("energy-unit-converter-science", l => { check("b8 energy kcal", l(1, "kcal", "J").result === 4184); check("b8 energy kwh", l(1, "kWh", "J").result === 3600000); check("b8 energy back", l(4184, "J", "kcal").result === 1); check("b8 energy eV", Math.abs(l(1, "eV", "J").result - 1.602176634e-19) < 1e-30); });


// ── Batch 9 logic assertions (Developer & Coding Expansion) ──
{ const { logic, close } = await logicOf("binary-to-decimal-converter-cs"); check("b9 bin2dec fraction", logic("1011.01").decimal === 11.25, JSON.stringify(logic("1011.01"))); check("b9 bin2dec 255", logic("11111111").decimal === 255); check("b9 bin2dec steps", logic("1011.01").steps.length >= 5); close(); }
{ const { logic, close } = await logicOf("decimal-to-binary-converter-cs"); check("b9 dec2bin 13", logic("13").binary === "1101", logic("13").binary); check("b9 dec2bin fraction", logic("10.625").binary === "1010.101", logic("10.625").binary); close(); }
{ const { logic, close } = await logicOf("octal-converter"); check("b9 octal 17", logic("17", "octal").decimal === 15 && logic("17", "octal").binary === "1111" && logic("17", "octal").hex === "F", JSON.stringify(logic("17", "octal"))); check("b9 octal from decimal", logic("15", "decimal").octal === "17" && logic("15", "decimal").binary === "1111"); close(); }
{ const { logic, close } = await logicOf("hexadecimal-to-decimal-converter-cs"); check("b9 hex FF", logic("FF").decimal === 255); check("b9 hex fraction", logic("A.8").decimal === 10.5, String(logic("A.8").decimal)); close(); }
{ const { logic, close } = await logicOf("binary-addition-calculator"); check("b9 binary add", logic("1011", "110").sum === "10001", logic("1011", "110").sum); check("b9 binary add decimal check", logic("1011", "110").decimalCheck === "11 + 6 = 17" && logic("1011", "110").rows.length === 4); close(); }
{ const { logic, close } = await logicOf("binary-multiplication-calculator"); check("b9 binary multiply", logic("101", "11").product === "1111", logic("101", "11").product); check("b9 binary multiply partials", JSON.stringify(logic("101", "11").partials) === '["101","1010"]' && logic("101", "11").decimalCheck === "5 × 3 = 15"); close(); }
{ const { logic, close } = await logicOf("ones-complement-calculator"); check("b9 ones -5 in 8 bits", logic.onesComplement(-5, 8).representation === "11111010", logic.onesComplement(-5, 8).representation); check("b9 ones value", logic.onesValue("11111010") === -5 && logic.onesComplement(0, 8).range.min === -127 && logic.onesComplement(0, 8).range.max === 127); close(); }
{ const { logic, close } = await logicOf("twos-complement-calculator"); check("b9 twos -5 in 8 bits", logic.twosComplement(-5, 8).representation === "11111011", logic.twosComplement(-5, 8).representation); check("b9 twos value + range", logic.twosValue("11111011") === -5 && logic.twosComplement(0, 8).range.min === -128 && logic.twosComplement(0, 8).range.max === 127); close(); }
{ const { logic, close } = await logicOf("ieee-754-explorer"); check("b9 ieee 1.5", logic.ieee754FromDecimal("1.5").bits === "00111111110000000000000000000000" && logic.ieee754FromDecimal("1.5").hex === "3FC00000", logic.ieee754FromDecimal("1.5").hex); check("b9 ieee -2", logic.ieee754FromDecimal("-2").bits === "11000000000000000000000000000000" && logic.ieee754FromDecimal("-2").hex === "C0000000"); check("b9 ieee roundtrip 3.14", Math.abs(logic.ieee754ToDecimal(logic.ieee754FromDecimal("3.14").bits) - 3.14) < 0.001); close(); }
{ const { logic, close } = await logicOf("bitwise-operation-calculator"); check("b9 bitwise AND/OR", logic(12, 10, "AND", 8).decResult === 8 && logic(12, 10, "OR", 8).decResult === 14); check("b9 bitwise XOR/NOT", logic(12, 10, "XOR", 8).decResult === 6 && logic(0, null, "NOT", 8).decResult === 255); close(); }
{ const { logic, close } = await logicOf("bit-shift-calculator"); check("b9 shift left", logic(8, 1, "left", 8).decResult === 16 && logic(8, 1, "left", 8).afterBits === "00010000"); check("b9 shift arithmetic", logic(-8, 1, "right-arithmetic", 8).decResult === -4 && logic(-8, 1, "right-arithmetic", 8).beforeBits === "11111000" && logic(-8, 1, "right-arithmetic", 8).afterBits === "11111100"); close(); }
{ const { logic, close } = await logicOf("boolean-expression-evaluator"); check("b9 boolean NOT", logic.evalBoolean("A AND NOT B", { A: 1, B: 0 }).result === 1); check("b9 boolean precedence", logic.evalBoolean("A OR B AND B", { A: 1, B: 0 }).result === 1 && logic.evalBoolean("(A OR B) AND B", { A: 1, B: 0 }).result === 0); close(); }
// ── Batch 9 logic assertions — Cluster B: Data structures & algorithms ──
// Drop into tests/smoke.mjs under the "Batch 9 logic assertions" banner.
// Verified locally against js/tools-b9-dsa.js before delivery.
{ const { logic, close } = await logicOf("sorting-algorithm-visualiser"); const r = logic("bubble", [5, 2, 4]); check("b9 sort bubble ends sorted", JSON.stringify(r.steps[r.steps.length - 1].array) === "[2,4,5]", JSON.stringify(r.steps[r.steps.length - 1].array)); check("b9 sort bubble first step swaps 5,2", r.steps[0].swapped === true && JSON.stringify(r.steps[0].array) === "[2,5,4]" && JSON.stringify(r.steps[0].comparing) === "[0,1]", JSON.stringify(r.steps[0])); check("b9 sort insertion ends sorted", JSON.stringify(logic("insertion", [3, 1, 2]).steps.slice(-1)[0].array) === "[1,2,3]"); check("b9 sort selection ends sorted", JSON.stringify(logic("selection", [4, 1, 3]).steps.slice(-1)[0].array) === "[1,3,4]"); close(); }
{ const { logic, close } = await logicOf("binary-search-visualiser"); const r = logic([1, 3, 5, 7, 9], 7); check("b9 binary search finds index 3", r.found === true && r.index === 3, JSON.stringify(r)); check("b9 binary search first mid is index 2 value 5", r.steps[0].mid === 2 && r.steps[0].midVal === 5, JSON.stringify(r.steps[0])); let threw = false; try { logic([3, 1, 2], 1); } catch (e) { threw = /sorted/.test(e.message); } check("b9 binary search rejects unsorted list", threw); close(); }
{ const { logic, close } = await logicOf("stack-operation-simulator"); const r = logic([{ op: "push", value: 1 }, { op: "push", value: 2 }, { op: "pop" }]); check("b9 stack ends [1] after push push pop", JSON.stringify(r.states[r.states.length - 1]) === "[1]", JSON.stringify(r.states)); check("b9 stack pop removed 2", r.outputs[0] === 2 && r.log.join(" ").includes("removed 2"), JSON.stringify(r.outputs)); const u = logic([{ op: "pop" }]); check("b9 stack underflow is logged not thrown", u.error === "Stack underflow" && u.log[0].includes("Stack underflow"), JSON.stringify(u.log)); close(); }
{ const { logic, close } = await logicOf("queue-operation-simulator"); const r = logic([{ op: "enqueue", value: "A" }, { op: "enqueue", value: "B" }, { op: "dequeue" }]); check("b9 queue contents [B] after dequeue", JSON.stringify(r.states[r.states.length - 1]) === '["B"]', JSON.stringify(r.states)); check("b9 queue front is B after dequeue", r.log.join(" ").includes("Front is now B") && r.outputs[0] === "A", JSON.stringify(r.log)); const e2 = logic([{ op: "dequeue" }]); check("b9 queue empty dequeue logs Queue is empty", e2.error === "Queue is empty" && e2.log[0].includes("Queue is empty"), JSON.stringify(e2.log)); close(); }
{ const { logic, close } = await logicOf("linked-list-visualiser"); const r = logic([{ op: "insertTail", value: 10 }, { op: "insertTail", value: 20 }, { op: "insertHead", value: 5 }]); check("b9 linked list builds [5,10,20]", JSON.stringify(r.states[r.states.length - 1]) === "[5,10,20]", JSON.stringify(r.states)); const r2 = logic([{ op: "insertTail", value: 10 }, { op: "insertTail", value: 20 }, { op: "insertHead", value: 5 }, { op: "deleteValue", value: 10 }, { op: "search", value: 20 }]); check("b9 linked list delete leaves [5,20]", JSON.stringify(r2.states[r2.states.length - 1]) === "[5,20]", JSON.stringify(r2.states)); check("b9 linked list search 20 at position 2", r2.log[r2.log.length - 1].includes("position 2"), r2.log[r2.log.length - 1]); close(); }
{ const { logic, close } = await logicOf("binary-tree-traversal-tool"); const r = logic([1, 2, 3, 4, 5]); check("b9 tree inorder", JSON.stringify(r.inorder) === "[4,2,5,1,3]", JSON.stringify(r.inorder)); check("b9 tree preorder", JSON.stringify(r.preorder) === "[1,2,4,5,3]", JSON.stringify(r.preorder)); check("b9 tree postorder", JSON.stringify(r.postorder) === "[4,5,2,3,1]", JSON.stringify(r.postorder)); check("b9 tree levelorder", JSON.stringify(r.levelorder) === "[1,2,3,4,5]", JSON.stringify(r.levelorder)); close(); }
{ const { logic, close } = await logicOf("big-o-cheatsheet-maker"); const o1 = logic.BIG_O_ROWS.find(r => r.notation === "O(1)"); check("b9 big-o O(1) growth at 1000 is 1", o1.growth1000 === 1, String(o1.growth1000)); const onl = logic.BIG_O_ROWS.find(r => r.notation === "O(n log n)"); check("b9 big-o O(n log n) growth at 100 is 664", onl.growth100 === 664, String(onl.growth100)); const o2n = logic.BIG_O_ROWS.find(r => r.notation === "O(2^n)"); check("b9 big-o exponential growth is capped not Infinity", typeof o2n.growth1000 === "string" && o2n.growth1000.includes("10^300"), String(o2n.growth1000)); check("b9 big-o sheet contains selected row", logic.makeBigOCheatsheet(["o1"]).includes("O(1) | Constant"), logic.makeBigOCheatsheet(["o1"])); close(); }
{ const { logic, close } = await logicOf("recursion-trace-worksheet"); const f = logic("factorial", 4); check("b9 recursion factorial(4) is 24 in 4 calls", f.result === 24 && f.calls === 4, JSON.stringify({ result: f.result, calls: f.calls })); const fb = logic("fibonacci", 5); check("b9 recursion fibonacci(5) is 5 in 15 calls", fb.result === 5 && fb.calls === 15, JSON.stringify({ result: fb.result, calls: fb.calls })); const p = logic("power", 3, 2); check("b9 recursion power(2,3) is 8", p.result === 8, String(p.result)); close(); }
{ const { logic, close } = await logicOf("pseudocode-to-flowchart-outline"); const r = logic('INPUT n\nIF n > 0\nOUTPUT "Positive"\nEND IF'); const dec = r.nodes.find(n => n.type === "decision"); check("b9 pseudocode has decision node for n > 0", !!dec && dec.condition === "n > 0", JSON.stringify(r.nodes)); const outp = r.nodes.find(n => n.type === "output"); check("b9 pseudocode output node sits inside the IF", !!outp && outp.depth === 1, JSON.stringify(outp)); check("b9 pseudocode outline shows the decision marker", r.outline.includes("◆") && r.outline.includes("n > 0"), r.outline); let threw = false; try { logic("END IF"); } catch (e) { threw = /Line 1/.test(e.message); } check("b9 pseudocode unbalanced END names the line", threw); close(); }
{ const { logic, close } = await logicOf("truth-table-generator"); const contra = logic("A AND NOT A"); check("b9 truth table contradiction is all 0", contra.rows.length === 2 && contra.rows.every(r => r.result === 0), JSON.stringify(contra.rows)); const taut = logic("A OR NOT A"); check("b9 truth table tautology is all 1", taut.rows.every(r => r.result === 1), JSON.stringify(taut.rows)); const imp = logic("A -> B"); const row10 = imp.rows.find(r => r.inputs[0] === 1 && r.inputs[1] === 0); check("b9 truth table A->B false only for 1,0", row10.result === 0 && imp.rows.filter(r => r.result === 0).length === 1, JSON.stringify(imp.rows)); close(); }
// ── Batch 9 logic assertions — Cluster C: Web & coding practice (tools-b9-web.js) ──
{ const { logic, close } = await logicOf("html-colour-code-picker-cs-lab"); const red = logic.colourInfo("#FF0000"); check("b9 colour red rgb+hsl+name", red.rgb.r === 255 && red.rgb.g === 0 && red.rgb.b === 0 && red.hsl.h === 0 && red.hsl.s === 100 && red.hsl.l === 50 && red.name === "red", JSON.stringify(red)); check("b9 colour teal name", logic.colourInfo("#008080").name === "teal" && logic.NAMED_COLOURS.length === 148, String(logic.NAMED_COLOURS.length)); close(); }
{ const { logic, close } = await logicOf("css-unit-converter-cs-lab"); check("b9 css 16px is 1rem", logic(16, "px", { rootPx: 16 }).rem === 1 && logic(16, "px", { rootPx: 16 }).px === 16); check("b9 css 2rem is 32px, 50% of 400 is 200px, 12pt is 16px", logic(2, "rem", { rootPx: 16 }).px === 32 && logic(50, "%", { percentBase: 400 }).px === 200 && logic(12, "pt").px === 16); close(); }
{ const { logic, close } = await logicOf("keyboard-shortcut-reference-maker"); const vs = logic.SHORTCUT_SETS.vscode.rows; check("b9 shortcuts vscode starter has command palette", vs.some(r => r.keys === "Ctrl+Shift+P" && r.action === "Command Palette") && vs.length === 10); const sheet = logic.shortcutSheet("My VS Code Shortcuts", vs); check("b9 shortcuts sheet renders keys — action", sheet.text.includes("Ctrl+Shift+P — Command Palette") && sheet.markdown.includes("| Command Palette | Ctrl+Shift+P |"), sheet.text); close(); }
{ const { logic, close } = await logicOf("regex-cheatsheet-maker"); const tok = logic.REGEX_TOKENS.find(t => t.pattern === "\\d"); const m = tok.sample.match(new RegExp(tok.pattern)); check("b9 regex \\d example matches in sample at index 1", !!m && m[0] === tok.example && m.index === 1 && tok.sample === "a5", JSON.stringify(m)); check("b9 regex cheatsheet builds and lists tokens", logic.REGEX_TOKENS.length >= 30 && logic.makeRegexCheatsheet(["\\d"]).includes("\\d") && logic.makeRegexCheatsheet().includes("[a-z]")); close(); }
{ const { logic, close } = await logicOf("git-command-generator"); check("b9 git commit command", logic("commit", { message: "Fix bug" }).command === 'git commit -m "Fix bug"', logic("commit", { message: "Fix bug" }).command); check("b9 git create-branch command + switch form in explain", logic("create-branch", { branch: "login" }).command === "git checkout -b login" && logic("create-branch", { branch: "login" }).explain.includes("git switch -c login")); close(); }
{ const { logic, close } = await logicOf("linux-command-reference-maker"); const grep = logic.LINUX_COMMANDS.find(c => c.cmd === "grep"); check("b9 linux grep entry example contains grep", !!grep && grep.example.includes("grep") && logic.LINUX_COMMANDS.length >= 30, JSON.stringify(grep)); check("b9 linux sheet builds with selected + custom rows", logic.makeLinuxSheet(["ls"]).includes("ls —") && logic.makeLinuxSheet(["ls"], [{ cmd: "ssh", what: "Log in remotely", example: "ssh user@server" }]).includes("ssh — Log in remotely")); close(); }
{ const { logic, close } = await logicOf("sql-query-practice-worksheet"); const sales = logic.EMPLOYEES.filter(e => e.dept === "Sales").map(e => e.name); const q1 = logic.SQL_QUESTIONS.find(q => q.id === "Q1"); check("b9 sql Q1 expected rows are the Sales names in the data", JSON.stringify(q1.expectedResult) === JSON.stringify(sales), JSON.stringify(sales)); check("b9 sql model answer passes its own check, wrong query fails", logic.checkSql("Q1", q1.modelAnswer).ok === true && logic.checkSql("Q1", "SELECT name FROM employees;").ok === false && logic.SQL_QUESTIONS.length === 6); close(); }
{ const { logic, close } = await logicOf("database-normal-form-checker"); const a = logic.analyseNormalForm("A,B,C", "A->B; B->C"); check("b9 normal form case 1 key A, highest 2NF", JSON.stringify(a.candidateKeys) === '["A"]' && a.highest === "2NF", JSON.stringify(a)); const b = logic.analyseNormalForm("A,B,C", "AB->C; C->B"); check("b9 normal form case 2 keys AB and AC, highest 3NF", JSON.stringify(b.candidateKeys) === '["AB","AC"]' && b.highest === "3NF" && JSON.stringify(b.primeAttributes) === '["A","B","C"]', JSON.stringify(b)); close(); }
// ── Batch 9 Cluster D: Encoding, crypto & networks ──────────
{ const { logic, close } = await logicOf("caesar-cipher-cs-lab"); check("b9 caesar encode", logic.caesarLab("HELLO", 3) === "KHOOR"); check("b9 caesar decode", logic.caesarLabDecode("KHOOR", 3) === "HELLO"); check("b9 caesar brute row 3", logic.caesarBrute("KHOOR").find(r => r.shift === 3).text === "HELLO" && logic.caesarBrute("KHOOR").length === 25); check("b9 caesar case and punctuation", logic.caesarLab("Hello, World!", 3) === "Khoor, Zruog!"); check("b9 caesar map", logic.caesarMap(3).length === 26 && logic.caesarMap(3)[0].cipher === "D"); close(); }
{ const { logic, close } = await logicOf("vigenere-cipher-tool"); check("b9 vigenere classic", logic.vigenere("ATTACKATDAWN", "LEMON", false).result === "LXFOPVEFRNHR"); check("b9 vigenere decode reverses", logic.vigenere("LXFOPVEFRNHR", "LEMON", true).result === "ATTACKATDAWN"); check("b9 vigenere key stream", logic.vigenere("ATTACKATDAWN", "LEMON", false).keyStream === "LEMONLEMONLE"); check("b9 vigenere non-letters skip key", logic.vigenere("ATTACK AT DAWN", "LEMON", false).result === "LXFOPV EF RNHR"); close(); }
{ const { logic, close } = await logicOf("playfair-cipher-tool"); const pf = logic.playfair("Hide the gold in the tree stump", "PLAYFAIR EXAMPLE", false); check("b9 playfair classic vector", pf.result === "BMODZBXDNABEKUDMUIXMMOUVIF", pf.result); check("b9 playfair square", JSON.stringify(pf.square) === JSON.stringify(["PLAYF", "IREXM", "BCDGH", "KNOQS", "TUVWZ"])); const pm = logic.playfair("HELLO", "MONARCHY", false); check("b9 playfair monarchy", pm.result === "CFSUPM" && JSON.stringify(pm.digraphs) === JSON.stringify(["HE", "LX", "LO"]), pm.result); check("b9 playfair decode", logic.playfair("CFSUPM", "MONARCHY", true).result === "HELXLO"); close(); }
{ const { logic, close } = await logicOf("rail-fence-cipher-tool"); check("b9 rail fence encode", logic.railFence("HELLOWORLD", 3, false).result === "HOLELWRDLO", logic.railFence("HELLOWORLD", 3, false).result); check("b9 rail fence decode reverses", logic.railFence("HOLELWRDLO", 3, true).result === "HELLOWORLD"); check("b9 rail fence roundtrip with spaces", logic.railFence(logic.railFence("HELLO WORLD", 4, false).result, 4, true).result === "HELLO WORLD"); close(); }
{ const { logic, close } = await logicOf("ipv4-to-ipv6-format-mapper"); const m = logic("192.168.0.1"); check("b9 ipv6 mapped", m.mapped === "::ffff:192.168.0.1" && m.compatible === "::192.168.0.1", JSON.stringify(m)); check("b9 ipv6 mapped hex", m.mappedHex === "::ffff:c0a8:1", m.mappedHex); check("b9 ipv6 6to4", m.sixToFour === "2002:c0a8:0001::/48", m.sixToFour); let threw = false; try { logic("192.168.0.256"); } catch (e) { threw = true; } check("b9 ipv6 bad octet throws", threw); close(); }
{ const { logic, close } = await logicOf("subnet-practice-generator"); check("b9 subnet cross-check /24", logic.subnetInfo("192.168.1.0", 24).usableHosts === 254 && logic.subnetInfo("192.168.1.0", 24).broadcast === "192.168.1.255"); check("b9 subnet /26", (() => { const i = logic.subnetInfo("192.168.1.70", 26); return i.network === "192.168.1.64" && i.broadcast === "192.168.1.127" && i.usableHosts === 62 && i.firstHost === "192.168.1.65" && i.lastHost === "192.168.1.126"; })()); check("b9 subnet practice deterministic", JSON.stringify(logic.subnetPractice(7, 5)) === JSON.stringify(logic.subnetPractice(7, 5)) && logic.subnetPractice(7, 5).length === 5); close(); }
{ const { logic, close } = await logicOf("binary-ip-calculator"); const b = logic.binaryIp("192.168.1.10", 24); check("b9 binary ip bits", b.ipBinary === "11000000.10101000.00000001.00001010", b.ipBinary); check("b9 binary ip network", b.network === "192.168.1.0" && b.mask === "255.255.255.0" && b.networkBinary === "11000000.10101000.00000001.00000000", JSON.stringify(b)); close(); }
{ const { logic, close } = await logicOf("mac-address-formatter"); const a = logic.formatMac("aabbccddeeff"); check("b9 mac formats", a.colon === "AA:BB:CC:DD:EE:FF" && a.cisco === "aabb.ccdd.eeff" && a.oui === "AA:BB:CC", JSON.stringify(a)); check("b9 mac flags", a.multicast === false && logic.formatMac("01:00:5e:00:00:01").multicast === true); let threw = false; try { logic.formatMac("aabbcc"); } catch (e) { threw = true; } check("b9 mac short input throws", threw); close(); }
{ const { logic, close } = await logicOf("port-number-reference-finder"); check("b9 ports count", logic.PORTS.length >= 45, logic.PORTS.length); check("b9 port 443", (() => { const r = logic.searchPorts("443"); return r.length === 1 && r[0].service === "HTTPS" && r[0].transport === "TCP"; })()); check("b9 port 53 dns", logic.searchPorts("53").some(x => x.service === "DNS" && x.transport === "UDP/TCP")); check("b9 port 22 ssh", logic.searchPorts("22").some(x => x.service === "SSH")); close(); }
{ const { logic, close } = await logicOf("http-status-practice-quiz"); check("b9 status data", logic.STATUS_QUIZ.length === 17 && logic.STATUS_QUIZ.find(e => e.code === 404).meaning === "Not Found"); check("b9 status 404 answer any seed", [1, 3, 42, 99].every(seed => { const q = logic.makeStatusQuiz(seed, 17).find(x => x.code === 404); return q.options[q.answerIndex] === "Not Found"; })); check("b9 status options contain answer once", logic.makeStatusQuiz(3, 5).every(q => q.options.length === 4 && new Set(q.options).size === 4)); check("b9 status deterministic", JSON.stringify(logic.makeStatusQuiz(3, 5)) === JSON.stringify(logic.makeStatusQuiz(3, 5))); close(); }
{ // Batch 9 Cluster E — code-indentation-fixer
  const { logic, close } = await logicOf("code-indentation-fixer");
  check("reindent known", logic("if (a) {\nreturn 1;\n}", 2) === "if (a) {\n  return 1;\n}", logic("if (a) {\nreturn 1;\n}", 2));
  check("reindent ignores brace in string", logic('if (a) {\nprint("}");\n}', 2) === 'if (a) {\n  print("}");\n}');
  check("reindent ignores brace in comment", logic("if (a) {\n// } closes nothing\nx();\n}", 2) === "if (a) {\n  // } closes nothing\n  x();\n}");
  close();
}
{ // Batch 9 Cluster E — variable-name-generator
  const { logic, close } = await logicOf("variable-name-generator");
  check("names camel variable", logic("user login count", "camelCase", "variable").includes("userLoginCount"), JSON.stringify(logic("user login count", "camelCase", "variable")));
  check("names boolean is prefix", logic("logged in", "camelCase", "boolean").includes("isLoggedIn"), JSON.stringify(logic("logged in", "camelCase", "boolean")));
  check("names class pascal first", logic("user login count", "camelCase", "class")[0] === "UserLoginCount");
  close();
}
{ // Batch 9 Cluster E — comment-header-generator
  const { logic, close } = await logicOf("comment-header-generator");
  const py = logic({ file: "app.py", author: "A. Student", description: "Reads marks.", date: "2026-12-08", lang: "python" });
  check("header python file line", py.includes("# File: app.py"), py);
  check("header python author line", py.includes("# Author: A. Student"));
  const js = logic({ file: "app.js", author: "A", description: "D", date: "2026-01-01", lang: "javascript" });
  check("header js block format", js.startsWith("/*") && js.includes(" * File: app.js"), js);
  close();
}
{ // Batch 9 Cluster E — code-line-counter
  const { logic, close } = await logicOf("code-line-counter");
  // Hand-counted 6-line C-like sample: 1 comment header, 1 code (trailing comment
  // still counts as code), 1 blank, 2 block-comment lines, 1 code.
  const r = logic("// Header comment\nint a = 1; // trailing comment\n\n/* block\n   comment */\nint b = 2;", "c-like");
  check("line counter total", r.total === 6, JSON.stringify(r));
  check("line counter split", r.code === 2 && r.comment === 3 && r.blank === 1, JSON.stringify(r));
  const p = logic("# comment\nx = 1  # trailing\n\ny = 2", "python");
  check("line counter python", p.total === 4 && p.code === 2 && p.comment === 1 && p.blank === 1, JSON.stringify(p));
  close();
}
{ // Batch 9 Cluster E — code-readability-scorer
  const { logic, close } = await logicOf("code-readability-scorer");
  const clean = logic("// Add two numbers\nint add(int a, int b) {\n  return a + b;\n}");
  check("readability clean high band", clean.score >= 85, JSON.stringify(clean));
  check("readability clean metrics", clean.metrics.totalLines === 4 && clean.metrics.maxNesting === 1 && clean.metrics.longLines === 0, JSON.stringify(clean.metrics));
  let deep = "";
  for (let i = 0; i < 6; i++) deep += "if (x) {\n";
  deep += "doThing();\n";
  for (let i = 0; i < 6; i++) deep += "}\n";
  deep += "x".repeat(200) + ";\n";
  const bad = logic(deep);
  check("readability bad metrics", bad.metrics.maxNesting === 6 && bad.metrics.longLines === 1, JSON.stringify(bad.metrics));
  check("readability bad scores lower", bad.score < clean.score, clean.score + " vs " + bad.score);
  close();
}
{ // Batch 9 Cluster E — flowchart-symbol-reference
  const { logic, close } = await logicOf("flowchart-symbol-reference");
  check("flowchart symbols at least 8", logic.length >= 8, String(logic.length));
  check("flowchart symbols all fields", logic.every(s => s.id && s.name && s.meaning && s.usedFor && s.svg));
  check("flowchart decision is diamond polygon", logic.find(s => s.id === "decision").svg.includes("<polygon"));
  close();
}
{ // Batch 9 Cluster E — er-diagram-entity-list-maker
  const { logic, close } = await logicOf("er-diagram-entity-list-maker");
  const out = logic(
    [{ name: "Student", attributes: [{ name: "student_id", pk: true, fk: false }, { name: "name", pk: false, fk: false }, { name: "course_id", pk: false, fk: true }] }],
    [{ from: "Student", to: "Course", cardinality: "M:N", label: "enrols in" }]);
  check("er student pk line", out.includes("Student (PK: student_id)"), out);
  check("er fk marked", out.includes("- course_id (FK)"));
  check("er relationship line", out.includes("Student -> Course (M:N): enrols in"));
  close();
}
{ // Batch 9 Cluster E — dfd-level-planner
  const { logic, close } = await logicOf("dfd-level-planner");
  const r = logic({ entities: ["Customer", "Admin"], processes: ["Place Order", "Process Payment"], stores: ["Orders DB"], flows: ["Order details", "Payment confirmation"] });
  check("dfd process numbering", r.text.includes("1.0 Place Order") && r.text.includes("2.0 Process Payment"), r.text);
  check("dfd counts match inputs", r.counts.flows === 2 && r.counts.processes === 2 && r.counts.entities === 2 && r.counts.stores === 1, JSON.stringify(r.counts));
  check("dfd checklist flow balance", r.checklist[0].includes("Level 0 flows: 2") && r.checklist[0].includes("Level 1 flows: 2"), r.checklist[0]);
  close();
}
{ // Batch 9 Cluster E — test-case-table-maker
  const { logic, close } = await logicOf("test-case-table-maker");
  const r = logic([
    { module: "Login", description: "Valid login", steps: "Enter details", expected: "Dashboard opens", priority: "High" },
    { module: "Login", description: "Wrong password", steps: "Enter wrong password", expected: "Error shown", priority: "High" }]);
  check("test case count", r.count === 2, JSON.stringify(r.count));
  check("test case markdown header exact", r.markdown.split("\n")[0] === "| ID | Module | Test Case | Steps | Expected Result | Priority |", r.markdown.split("\n")[0]);
  check("test case auto ids", r.markdown.includes("TC-01") && r.markdown.includes("TC-02"));
  close();
}
{ // Batch 9 Cluster E — lab-record-index-maker
  const { logic, close } = await logicOf("lab-record-index-maker");
  const r = logic([{ title: "Sorting algorithms", date: "2026-11-02", page: "3" }, { title: "Binary search", date: "2026-11-09", page: "9" }]);
  const first = r.text.split("\n").find(l => l.startsWith("1 |"));
  check("lab index first line numbered with title", !!first && first.includes("1") && first.includes("Sorting algorithms"), r.text);
  check("lab index count and signature column", r.count === 2 && r.text.includes("Signature"));
  close();
}
{ // Batch 9 Cluster E — viva-question-practice-maker
  const { logic, close } = await logicOf("viva-question-practice-maker");
  check("viva bank five subjects six each", ["DBMS", "Operating Systems", "Computer Networks", "OOP", "Data Structures"].every(s => Array.isArray(logic.VIVA_BANK[s]) && logic.VIVA_BANK[s].length === 6));
  check("viva bank entries non-empty", Object.values(logic.VIVA_BANK).flat().every(e => e.q && e.a));
  const picked = logic.pickViva("DBMS", 3, 42);
  check("viva pick 3 distinct from bank", picked.length === 3 && new Set(picked.map(p => p.q)).size === 3 && picked.every(p => logic.VIVA_BANK["DBMS"].some(b => b.q === p.q)), JSON.stringify(picked.map(p => p.q)));
  check("viva pick deterministic", JSON.stringify(logic.pickViva("DBMS", 3, 42)) === JSON.stringify(picked));
  close();
}
{ // Batch 9 Cluster E — project-synopsis-outline-maker
  const { logic, close } = await logicOf("project-synopsis-outline-maker");
  const out = logic({ title: "Online Book Store", domain: "E-commerce", problem: "Paper registers are slow.", objectives: ["Computerise catalogue", "Speed up billing"], modules: ["Catalogue", "Billing"], tech: "PHP, MySQL", teamSize: 3 });
  check("synopsis all headings", ["1. Introduction", "2. Problem Statement", "3. Objectives", "4. Proposed System", "5. Modules", "6. Technology Stack", "7. Expected Outcome"].every(h => out.includes(h)));
  check("synopsis objectives numbered list", out.includes("1. Computerise catalogue") && out.includes("2. Speed up billing"));
  close();
}
{ // Batch 9 Cluster E — project-demo-script-outline-maker
  const { logic, close } = await logicOf("project-demo-script-outline-maker");
  const r = logic({ project: "Online Book Store", presenter: "A. Student", totalMinutes: 10, features: ["Book search", "Cart and billing"] });
  check("demo sections sum exactly to total", r.sections.reduce((a, s) => a + s.minutes, 0) === 10, JSON.stringify(r.sections));
  check("demo split 10 percent 10 percent features qa", JSON.stringify(r.sections.map(s => s.minutes)) === "[1,1,3,3,2]", JSON.stringify(r.sections.map(s => s.minutes)));
  check("demo feature names appear", r.text.includes("Book search") && r.text.includes("Cart and billing"));
  const odd = logic({ project: "P", presenter: "X", totalMinutes: 7, features: ["F1", "F2", "F3"] });
  check("demo odd total still sums exactly", odd.sections.reduce((a, s) => a + s.minutes, 0) === 7, JSON.stringify(odd.sections));
  close();
}


// ── Batch 10 logic assertions (Language & Writing) ─────────
{ const { logic, close } = await logicOf("paragraph-length-analyser"); check("b10 para count", logic("One two three. Four five.\n\nSix seven eight nine.").count === 2); check("b10 para first", logic("One two three. Four five.\n\nSix seven eight nine.").paragraphs[0].words === 5 && logic("One two three. Four five.\n\nSix seven eight nine.").paragraphs[0].sentences === 2); check("b10 para totals", logic("One two three. Four five.\n\nSix seven eight nine.").totalWords === 9 && logic("One two three. Four five.\n\nSix seven eight nine.").avgWords === 4.5 && logic("One two three. Four five.\n\nSix seven eight nine.").longest === 1 && logic("One two three. Four five.\n\nSix seven eight nine.").shortest === 2); close(); }
{ const { logic, close } = await logicOf("passive-voice-detector"); check("b10 passive written", logic("The report was written by the team.").sentences[0].passive === true && logic("The report was written by the team.").sentences[0].match === "was written"); check("b10 passive active sentence", logic("The team wrote the report.").sentences[0].passive === false); check("b10 passive made", logic("Mistakes were made.").sentences[0].passive === true); check("b10 passive percent", logic("The report was written. The team celebrated.").percent === 50); close(); }
{ const { logic, close } = await logicOf("sentence-length-checker"); check("b10 sentlen first", logic("Short one. This sentence is deliberately made much longer than the limit.", 9).sentences[0].words === 2 && logic("Short one. This sentence is deliberately made much longer than the limit.", 9).sentences[0].over === false); check("b10 sentlen second", logic("Short one. This sentence is deliberately made much longer than the limit.", 9).sentences[1].words === 10 && logic("Short one. This sentence is deliberately made much longer than the limit.", 9).sentences[1].over === true); check("b10 sentlen totals", logic("Short one. This sentence is deliberately made much longer than the limit.", 9).overCount === 1 && logic("Short one. This sentence is deliberately made much longer than the limit.", 9).avgWords === 6 && logic("Short one. This sentence is deliberately made much longer than the limit.", 9).longest === 10); close(); }
{ const { logic, close } = await logicOf("transition-words-highlighter"); check("b10 transition counts", logic("First, mix the flour. However, do not overmix. Therefore, bake it now.").counts.sequence === 1 && logic("First, mix the flour. However, do not overmix. Therefore, bake it now.").counts.contrast === 1 && logic("First, mix the flour. However, do not overmix. Therefore, bake it now.").counts.cause === 1); check("b10 transition total", logic("First, mix the flour. However, do not overmix. Therefore, bake it now.").total === 3); check("b10 transition highlighted", logic("First, mix the flour. However, do not overmix. Therefore, bake it now.").highlighted.includes("⟦However⟧") && logic("First, mix the flour. However, do not overmix. Therefore, bake it now.").highlighted.includes("⟦First⟧")); close(); }
{ const { logic, close } = await logicOf("essay-structure-checker"); check("b10 essay paragraphs", logic("School uniforms should be compulsory. This essay will discuss the reasons.\n\nFirstly, uniforms save money for families.\n\nSecondly, uniforms make students feel equal.\n\nIn conclusion, uniforms are a good idea for every school.").paragraphs === 4); check("b10 essay thesis body conclusion", logic("School uniforms should be compulsory. This essay will discuss the reasons.\n\nFirstly, uniforms save money for families.\n\nSecondly, uniforms make students feel equal.\n\nIn conclusion, uniforms are a good idea for every school.").hasThesis === true && logic("School uniforms should be compulsory. This essay will discuss the reasons.\n\nFirstly, uniforms save money for families.\n\nSecondly, uniforms make students feel equal.\n\nIn conclusion, uniforms are a good idea for every school.").bodyParagraphs === 2 && logic("School uniforms should be compulsory. This essay will discuss the reasons.\n\nFirstly, uniforms save money for families.\n\nSecondly, uniforms make students feel equal.\n\nIn conclusion, uniforms are a good idea for every school.").hasConclusion === true); check("b10 essay score", logic("School uniforms should be compulsory. This essay will discuss the reasons.\n\nFirstly, uniforms save money for families.\n\nSecondly, uniforms make students feel equal.\n\nIn conclusion, uniforms are a good idea for every school.").score === 4); close(); }
{ const { logic, close } = await logicOf("formal-letter-formatter"); check("b10 formal starts and lines", logic({ senderAddress: "12, MG Road, Bengaluru", date: "8 December 2026", receiverAddress: "The Principal\nABC School, Bengaluru", subject: "Application for Leave", body: "I request two days of leave.", name: "Asha Rao" }).startsWith("12, MG Road, Bengaluru") && logic({ senderAddress: "12, MG Road, Bengaluru", date: "8 December 2026", receiverAddress: "The Principal\nABC School, Bengaluru", subject: "Application for Leave", body: "I request two days of leave.", name: "Asha Rao" }).includes("Date: 8 December 2026") && logic({ senderAddress: "12, MG Road, Bengaluru", date: "8 December 2026", receiverAddress: "The Principal\nABC School, Bengaluru", subject: "Application for Leave", body: "I request two days of leave.", name: "Asha Rao" }).includes("Subject: Application for Leave")); check("b10 formal salutation and ending", logic({ senderAddress: "12, MG Road, Bengaluru", date: "8 December 2026", receiverAddress: "The Principal\nABC School, Bengaluru", subject: "Application for Leave", body: "I request two days of leave.", name: "Asha Rao" }).includes("Respected Sir/Madam,") && logic({ senderAddress: "12, MG Road, Bengaluru", date: "8 December 2026", receiverAddress: "The Principal\nABC School, Bengaluru", subject: "Application for Leave", body: "I request two days of leave.", name: "Asha Rao" }).endsWith("Yours faithfully,\nAsha Rao")); close(); }
{ const { logic, close } = await logicOf("informal-letter-formatter"); check("b10 informal greeting", logic({ senderAddress: "5, Lake View, Kochi", date: "8 December 2026", greeting: "Dear Ravi,", body: "How are you? I miss our evening walks.", name: "Meera" }).includes("Dear Ravi,")); check("b10 informal closing no subject", logic({ senderAddress: "5, Lake View, Kochi", date: "8 December 2026", greeting: "Dear Ravi,", body: "How are you? I miss our evening walks.", name: "Meera" }).includes("Your loving friend,\nMeera") && !logic({ senderAddress: "5, Lake View, Kochi", date: "8 December 2026", greeting: "Dear Ravi,", body: "How are you? I miss our evening walks.", name: "Meera" }).includes("Subject:")); close(); }
{ const { logic, close } = await logicOf("notice-writing-template-maker"); check("b10 notice caps", logic({ organisation: "ABC Public School", date: "8 December 2026", heading: "Inter-School Quiz Competition", body: "A quiz competition will be held on 20 December.", name: "Asha Rao", designation: "Head Girl" }).includes("ABC PUBLIC SCHOOL") && logic({ organisation: "ABC Public School", date: "8 December 2026", heading: "Inter-School Quiz Competition", body: "A quiz competition will be held on 20 December.", name: "Asha Rao", designation: "Head Girl" }).includes("INTER-SCHOOL QUIZ COMPETITION")); check("b10 notice word and designation", logic({ organisation: "ABC Public School", date: "8 December 2026", heading: "Inter-School Quiz Competition", body: "A quiz competition will be held on 20 December.", name: "Asha Rao", designation: "Head Girl" }).includes("NOTICE") && logic({ organisation: "ABC Public School", date: "8 December 2026", heading: "Inter-School Quiz Competition", body: "A quiz competition will be held on 20 December.", name: "Asha Rao", designation: "Head Girl" }).includes("Head Girl")); close(); }
{ const { logic, close } = await logicOf("report-writing-template-maker"); check("b10 report headline byline", logic({ headline: "City Library Gets a New Reading Hall", reporter: "Kiran Das", place: "Pune", date: "8 December 2026", opening: "The city library opened its new reading hall on Monday.", details: "The hall seats 200 readers.", conclusion: "Students welcomed the move." }).includes("CITY LIBRARY GETS A NEW READING HALL") && logic({ headline: "City Library Gets a New Reading Hall", reporter: "Kiran Das", place: "Pune", date: "8 December 2026", opening: "The city library opened its new reading hall on Monday.", details: "The hall seats 200 readers.", conclusion: "Students welcomed the move." }).includes("By Kiran Das")); check("b10 report dateline", logic({ headline: "City Library Gets a New Reading Hall", reporter: "Kiran Das", place: "Pune", date: "8 December 2026", opening: "The city library opened its new reading hall on Monday.", details: "The hall seats 200 readers.", conclusion: "Students welcomed the move." }).includes("Pune, 8 December 2026: The city library opened")); close(); }
{ const { logic, close } = await logicOf("paragraph-reorder-worksheet"); check("b10 reorder deterministic", JSON.stringify(logic("Ram woke up early. He packed his bag. He caught the bus to school.", 7).jumbled) === JSON.stringify(logic("Ram woke up early. He packed his bag. He caught the bus to school.", 7).jumbled)); check("b10 reorder permutation and key", (() => { const r = logic("Ram woke up early. He packed his bag. He caught the bus to school.", 7); const a = r.answerKey.replace("Correct order (worksheet numbers): ", "").split(", ").map(Number); return r.jumbled.slice().sort().join("|") === r.sentences.slice().sort().join("|") && a.every((n, i) => r.jumbled[n - 1] === r.sentences[i]); })()); check("b10 reorder worksheet hides key", !logic("Ram woke up early. He packed his bag. He caught the bus to school.", 7).worksheet.includes("Correct order")); close(); }
{ const { logic, close } = await logicOf("synonym-finder-word-lists"); check("b10 syn happy synonyms", logic.lookup("happy").synonyms.includes("glad") && logic.lookup("happy").synonyms.includes("joyful"), JSON.stringify(logic.lookup("happy"))); check("b10 syn case-insensitive + list size", logic.lookup("HAPPY").found === true && Object.keys(logic.WORDS).length >= 120); check("b10 syn unknown", logic.lookup("zzzz").found === false); close(); }
{ const { logic, close } = await logicOf("antonym-finder-word-lists"); check("b10 ant hot-cold both ways", logic.lookup("hot").antonyms.includes("cold") && logic.lookup("cold").antonyms.includes("hot"), JSON.stringify(logic.lookup("hot"))); check("b10 ant begin-end", logic.lookup("begin").antonyms.includes("end")); check("b10 ant required pairs + unknown", logic.lookup("ancient").antonyms.includes("modern") && logic.lookup("brave").antonyms.includes("cowardly") && logic.lookup("zzzz").found === false); close(); }
{ const { logic, close } = await logicOf("word-family-builder"); check("b10 fam act", logic.family("act").noun === "action" && logic.family("act").adjective === "active" && logic.family("act").adverb === "actively", JSON.stringify(logic.family("act"))); check("b10 fam match by any form", logic.family("beautiful").root === "beauty" && logic.family("decision").root === "decide"); check("b10 fam unknown + size", logic.family("zzzz").found === false && logic.FAMILIES.length >= 60); close(); }
{ const { logic, close } = await logicOf("prefix-and-suffix-explorer"); check("b10 affix un", logic.lookup("un-").meaning.includes("not") && logic.lookup("un-").examples.includes("unhappy"), JSON.stringify(logic.lookup("un-"))); check("b10 affix ful is suffix", logic.lookup("-ful").kind === "suffix" && logic.lookup("-ful").examples.includes("hopeful")); check("b10 affix re + ness + sizes", logic.lookup("re").meaning === "again" && logic.lookup("ness").examples.includes("kindness") && logic.PREFIXES.length >= 20 && logic.SUFFIXES.length >= 16); close(); }
{ const { logic, close } = await logicOf("homophone-checker-list"); check("b10 homo there group", logic.check("there").group.map(function (e) { return e.word; }).includes("their") && logic.check("there").group.map(function (e) { return e.word; }).includes("they're"), JSON.stringify(logic.check("there"))); check("b10 homo flour-flower", logic.check("flour").group.map(function (e) { return e.word; }).includes("flower")); check("b10 homo unknown + group count", logic.check("zzzz").found === false && logic.GROUPS.length >= 30); close(); }
{ const { logic, close } = await logicOf("confusing-words-reference"); check("b10 conf affect-effect", logic.lookup("affect").entries[0].words.includes("effect") && /verb/.test(logic.lookup("affect").entries[0].difference), JSON.stringify(logic.lookup("affect"))); check("b10 conf stationery found", logic.lookup("stationery").found === true && logic.lookup("stationary").found === true); check("b10 conf pair count + unknown", logic.PAIRS.length >= 30 && logic.lookup("zzzz").found === false); close(); }
{ const { logic, close } = await logicOf("spelling-practice-list-maker"); check("b10 spell dedupe keeps first", JSON.stringify(logic("beautiful, because\nbeautiful").words) === '["beautiful","because"]', JSON.stringify(logic("beautiful, because\nbeautiful").words)); check("b10 spell sheet sections", logic("beautiful, because").sheet.includes("LOOK") && logic("beautiful, because").sheet.includes("beautiful") && logic("beautiful, because").sheet.includes("DICTATION")); check("b10 spell scramble is anagram", logic.scramble("because", 5).split("").sort().join("") === "because".split("").sort().join("") && logic.scramble("because", 5) !== "because"); close(); }
{ const { logic, close } = await logicOf("word-of-the-day-card-maker"); check("b10 wotd same date same word", logic.forDate("2026-12-08").word === logic.forDate("2026-12-08").word && logic.forDate("2026-12-08").date === "2026-12-08"); check("b10 wotd fields + list size", logic.forDate("2026-12-08").meaning.length > 0 && logic.forDate("2026-12-08").example.length > 0 && logic.WORDS.length >= 60); let threw = false; try { logic.forDate("not-a-date"); } catch (e) { threw = true; } check("b10 wotd bad date throws", threw === true); close(); }
{ const { logic, close } = await logicOf("vocabulary-quiz-maker"); const a = logic.makeQuiz(7, 5, "meaning"), b = logic.makeQuiz(7, 5, "meaning"); check("b10 quiz deterministic", JSON.stringify(a) === JSON.stringify(b)); check("b10 quiz shape", a.questions.length === 5 && a.questions.every(function (q) { return q.options.length === 4 && new Set(q.options).size === 4 && q.answerIndex >= 0 && q.answerIndex < 4; }), JSON.stringify(a.questions[0])); check("b10 quiz no answers in text + key format", !a.quizText.includes("Answer key") && /^1\. [A-D] — /.test(a.answerKey) && logic.WORDS.length >= 60); close(); }
{ const { logic, close } = await logicOf("root-words-explorer"); check("b10 root bio", logic.lookup("bio").meaning === "life" && logic.lookup("bio").origin === "Greek" && logic.lookup("bio").examples.map(function (e) { return e.word; }).includes("biology"), JSON.stringify(logic.lookup("bio"))); check("b10 root case + required meanings", logic.lookup("PORT").found === true && logic.lookup("geo").meaning === "earth" && logic.lookup("port").meaning === "carry" && logic.lookup("dict").meaning === "say" && logic.lookup("spect").meaning === "look" && logic.lookup("aqua").meaning === "water"); check("b10 root count + transport example", logic.ROOTS.length >= 30 && logic.lookup("port").examples.map(function (e) { return e.word; }).includes("transport") && logic.lookup("dict").examples.map(function (e) { return e.word; }).includes("dictionary")); close(); }
{ const { logic, close } = await logicOf("verb-conjugation-table-maker"); check("go past", logic("go").past === "went"); check("go participle", logic("go").pastParticiple === "gone"); check("go ing and third", logic("go").presentParticiple === "going" && logic("go").thirdPerson === "goes" && logic("go").regular === false); check("play regular", logic("play").past === "played" && logic("play").pastParticiple === "played" && logic("play").presentParticiple === "playing" && logic("play").thirdPerson === "plays" && logic("play").regular === true); check("stop doubling", logic("stop").past === "stopped" && logic("stop").presentParticiple === "stopping"); check("carry y rules", logic("carry").past === "carried" && logic("carry").thirdPerson === "carries"); check("dance e rules", logic("dance").past === "danced" && logic("dance").presentParticiple === "dancing"); check("watch third", logic("watch").thirdPerson === "watches"); close(); }
{ const { logic, close } = await logicOf("tense-practice-worksheet"); check("tense bank size", logic.BANK.length >= 24); check("tense went item", logic.BANK.some(function (b) { return b.prompt === "She ___ to school yesterday." && b.verb === "go" && b.tense === "Past simple" && b.answer === "went"; })); check("tense cry item", logic.BANK.some(function (b) { return b.answer === "is crying" && b.tense === "Present continuous"; })); check("tense seeded identical", logic.make(7, 5).worksheet === logic.make(7, 5).worksheet); check("tense worksheet hides answers", logic.make(7, 5).worksheet.indexOf("ANSWER KEY") === -1 && logic.make(7, 5).worksheet.indexOf("went") === -1); check("tense key labelled", logic.make(7, 5).answerKey.indexOf("ANSWER KEY") === 0); close(); }
{ const { logic, close } = await logicOf("articles-practice-worksheet"); check("article apple", logic.articleFor("apple") === "an"); check("article cat", logic.articleFor("cat") === "a"); check("article hour", logic.articleFor("hour") === "an"); check("article university", logic.articleFor("university") === "a"); check("article umbrella", logic.articleFor("umbrella") === "an"); check("article one", logic.articleFor("one") === "a"); check("article european", logic.articleFor("european") === "a"); check("articles bank size", logic.BANK.length >= 20); check("articles bank items", logic.BANK.some(function (b) { return b.prompt === "She is ___ honest girl." && b.answer === "an"; }) && logic.BANK.some(function (b) { return b.prompt === "___ sun rises in the east." && b.answer === "the"; }) && logic.BANK.some(function (b) { return b.prompt === "He plays ___ cricket." && b.answer === "no article"; })); check("articles seeded identical", logic.make(4, 6).worksheet === logic.make(4, 6).worksheet && logic.make(4, 6).answerKey.indexOf("ANSWER KEY") === 0); close(); }
{ const { logic, close } = await logicOf("prepositions-practice-worksheet"); check("prep bank size", logic.BANK.length >= 20); check("prep bank items", logic.BANK.some(function (b) { return b.prompt === "She was born ___ 2015." && b.answer === "in"; }) && logic.BANK.some(function (b) { return b.prompt === "The train leaves ___ 6 o'clock." && b.answer === "at"; }) && logic.BANK.some(function (b) { return b.prompt === "He travelled ___ bus." && b.answer === "by"; }) && logic.BANK.some(function (b) { return b.prompt === "The cat is hiding ___ the bed." && b.answer === "under"; }) && logic.BANK.some(function (b) { return b.prompt === "We have a holiday ___ Sunday." && b.answer === "on"; }) && logic.BANK.some(function (b) { return b.prompt === "This gift is ___ you." && b.answer === "for"; })); check("prep seeded identical", JSON.stringify(logic.make(3, 5)) === JSON.stringify(logic.make(3, 5))); check("prep options valid", logic.make(3, 5).questions.every(function (q) { return q.options.length === 3 && new Set(q.options).size === 3 && q.options[q.answerIndex] !== undefined; })); check("prep worksheet hides key", logic.make(3, 5).worksheet.indexOf("ANSWER KEY") === -1); close(); }
{ const { logic, close } = await logicOf("singular-plural-practice-maker"); check("plural child", logic.plural("child") === "children"); check("plural knife", logic.plural("knife") === "knives"); check("plural baby", logic.plural("baby") === "babies"); check("plural box", logic.plural("box") === "boxes"); check("plural roof", logic.plural("roof") === "roofs"); check("plural sheep", logic.plural("sheep") === "sheep"); check("plural day", logic.plural("day") === "days"); check("plural o-list", logic.plural("potato") === "potatoes" && logic.plural("tomato") === "tomatoes" && logic.plural("hero") === "heroes" && logic.plural("echo") === "echoes" && logic.plural("torpedo") === "torpedoes" && logic.plural("mango") === "mangoes" && logic.plural("volcano") === "volcanoes" && logic.plural("photo") === "photos" && logic.plural("radio") === "radios"); check("plural nouns size", logic.NOUNS.length >= 40); check("plural worksheet", logic.make(2, 5).worksheet.indexOf("Write the plural of:") === 0 && logic.make(2, 5).answerKey.indexOf("ANSWER KEY") === 0); close(); }
{ const { logic, close } = await logicOf("gender-nouns-practice-maker"); check("gender actor", logic.pair("actor").feminine === "actress"); check("gender queen", logic.pair("queen").masculine === "king"); check("gender unknown", logic.pair("zzzz").found === false); check("gender pairs size", logic.PAIRS.length >= 30); check("gender no dog pair", !logic.PAIRS.some(function (p) { return p.masculine === "dog"; })); check("gender worksheet", logic.make(5, 6).answerKey.indexOf("ANSWER KEY") === 0 && logic.make(5, 6).worksheet === logic.make(5, 6).worksheet); close(); }
{ const { logic, close } = await logicOf("direct-indirect-speech-worksheet"); check("speech bank size", logic.BANK.length >= 16); check("speech ram item", logic.BANK.some(function (b) { return b.direct === "Ram said, \"I am busy today.\"" && b.indirect === "Ram said that he was busy that day."; })); check("speech sita item", logic.BANK.some(function (b) { return b.indirect === "Sita said that she would come the next day."; })); check("speech universal truth", logic.BANK.some(function (b) { return b.rule === "Universal truths do not backshift." && b.indirect === "The teacher said that the earth revolves around the sun."; })); check("speech finished item", logic.BANK.some(function (b) { return b.indirect === "He said that he had finished his work."; })); check("speech worksheet hides answers", logic.make(9, 5).worksheet.indexOf("ANSWER KEY") === -1 && logic.make(9, 5).answerKey.indexOf("ANSWER KEY") === 0); close(); }
{ const { logic, close } = await logicOf("active-passive-voice-worksheet"); check("voice bank size", logic.BANK.length >= 16); check("voice teacher item", logic.BANK.some(function (b) { return b.active === "The teacher praised the students." && b.passive === "The students were praised by the teacher." && b.tense === "Past simple"; })); check("voice letter item", logic.BANK.some(function (b) { return b.active === "She writes a letter." && b.passive === "A letter is written by her." && b.tense === "Present simple"; })); check("voice future item", logic.BANK.some(function (b) { return b.passive === "The work will be finished by them tomorrow." && b.tense === "Future simple"; })); check("voice bicycle item", logic.BANK.some(function (b) { return b.passive === "My bicycle has been stolen." && b.tense === "Present perfect"; })); check("voice seeded identical", JSON.stringify(logic.make(6, 6)) === JSON.stringify(logic.make(6, 6)) && logic.make(6, 6).worksheet.indexOf("ANSWER KEY") === -1); close(); }
{ const { logic, close } = await logicOf("translation-practice-worksheet"); check("translation pairs size", logic.PAIRS.length >= 20); check("translation ravi pair", logic.PAIRS.some(function (p) { return p.en === "My name is Ravi." && p.hi === "मेरा नाम रवि है।"; })); check("translation honesty pair", logic.PAIRS.some(function (p) { return p.en === "Honesty is the best policy." && p.hi === "ईमानदारी सबसे अच्छी नीति है।"; })); check("translation ganga pair", logic.PAIRS.some(function (p) { return p.en === "The Ganga is a holy river." && p.hi === "गंगा एक पवित्र नदी है।"; })); check("translation worksheet source only", logic.make(3, 5, "en-hi").worksheet.indexOf("Translate into Hindi:") === 0 && logic.make(3, 5, "en-hi").answerKey.indexOf("ANSWER KEY") === 0); check("translation hi-en seeded", logic.make(3, 5, "hi-en").worksheet === logic.make(3, 5, "hi-en").worksheet); close(); }
{ const { logic, close } = await logicOf("handwriting-practice-sheet-maker"); check("handwriting includes text", logic.make("Hello world", 3).sheet.indexOf("Hello world") !== -1); check("handwriting ruled lines", logic.make("Hello world", 3).sheet.split("\n").filter(function (l) { return /^_+$/.test(l); }).length === 3); check("handwriting clamp low", logic.make("Hi", 0).rows === 1); check("handwriting clamp high", logic.make("Hi", 99).rows === 20); check("handwriting empty throws", (function () { try { logic.make("", 3); return false; } catch (e) { return true; } })()); check("handwriting letters", logic.makeLetters(2).sheet.indexOf("A a") !== -1 && logic.makeLetters(2).sheet.indexOf("Z z") !== -1); close(); }
{ const { logic, close } = await logicOf("english-to-hindi-transliteration-tool"); check("b10 translit namaste", logic("namaste").output === "नमस्ते", logic("namaste").output); check("b10 translit kitaab + raam", logic("kitaab").output === "किताब" && logic("raam").output === "राम"); check("b10 translit hindee", logic("hindee").output === "हिन्दी", logic("hindee").output); close(); }
{ const { logic, close } = await logicOf("roman-hindi-converter"); check("b10 roman namaste", logic("नमस्ते").output === "namaste", logic("नमस्ते").output); check("b10 roman kitaaba", logic("किताब").output === "kitaaba", logic("किताब").output); check("b10 roman raama", logic("राम").output === "raama", logic("राम").output); close(); }
{ const { logic, close } = await logicOf("hindi-typing-practice-sheet"); check("b10 typing lines count", logic.LINES.length >= 18, String(logic.LINES.length)); check("b10 typing kamal in words", logic.make("words").lines.some(function (l) { return l.devanagari === "कमल" && l.roman === "kamal"; })); check("b10 typing sentences level", logic.make("sentences").lines.every(function (l) { return l.level === "sentences"; }) && logic.make("sentences").lines.length >= 1); close(); }
{ const { logic, close } = await logicOf("devanagari-character-chart-maker"); check("b10 chart counts", logic.VOWELS.length === 13 && logic.CONSONANTS.length === 33, logic.VOWELS.length + "/" + logic.CONSONANTS.length); check("b10 chart first consonant + digit", logic.CONSONANTS[0].char === "क" && logic.CONSONANTS[0].roman === "ka" && logic.DIGITS[5].char === "५"); check("b10 chart text", logic.chart().includes("क") && logic.chart().includes("५")); close(); }
{ const { logic, close } = await logicOf("number-words-in-hindi-maker"); check("b10 hindi numbers 0 + 5", logic.inHindi(0).word === "शून्य" && logic.inHindi(5).word === "पाँच"); check("b10 hindi numbers 21 + 100", logic.inHindi(21).word === "इक्कीस" && logic.inHindi(100).word === "सौ"); check("b10 hindi numbers table + throw", logic.WORDS.length === 101 && (() => { try { logic.inHindi(101); return false; } catch (e) { return true; } })()); close(); }
{ const { logic, close } = await logicOf("sanskrit-shloka-formatter"); check("b10 shloka digits", logic.toDevanagariDigits(2026) === "२०२६", logic.toDevanagariDigits(2026)); check("b10 shloka format", logic.format(["कर्मण्येवाधिकारस्ते मा फलेषु कदाचन", "मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि"], 1).text.includes("कदाचन ।") && logic.format(["कर्मण्येवाधिकारस्ते मा फलेषु कदाचन", "मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि"], 1).text.endsWith("॥ १ ॥")); close(); }
{ const { logic, close } = await logicOf("regional-language-alphabet-chart-maker"); check("b10 regional tamil", logic.chart("tamil").vowels.length === 12 && logic.chart("tamil").vowels[0] === "அ"); check("b10 regional bengali + punjabi", logic.chart("bengali").vowels[0] === "অ" && logic.chart("punjabi").vowels.length === 10); check("b10 regional seven scripts", Object.keys(logic.CHARTS).length === 7); close(); }
{ const { logic, close } = await logicOf("bilingual-vocabulary-card-maker"); check("b10 vocab animals dog", logic.SETS.animals.some(function (p) { return p.en === "dog" && p.hi === "कुत्ता"; })); check("b10 vocab colours size", logic.SETS.colours.length >= 10, String(logic.SETS.colours.length)); check("b10 vocab makeCards", logic.makeCards("Dog = कुत्ता\nCat = बिल्ली").cards.length === 2 && logic.makeCards("Dog = कुत्ता\nCat = बिल्ली").cards[0].hi === "कुत्ता"); close(); }
// ── Batch 10 Cluster E: Speech, debate & elocution ──────────
{ const { logic, close } = await logicOf("debate-speech-timer"); check("b10 debate plan fits", logic(260, 130, 180).speakingSeconds === 120 && logic(260, 130, 180).withinLimit === true); check("b10 debate bells", logic(260, 130, 180).bells[0].second === 120 && logic(260, 130, 180).bells[0].label === "One minute left" && logic(260, 130, 180).bells[1].second === 180 && logic(260, 130, 180).bells[1].label === "Time up"); check("b10 debate over limit", logic(520, 130, 180).withinLimit === false && logic(520, 130, 180).overBySeconds === 60); close(); }
{ const { logic, close } = await logicOf("speech-word-counter-and-pacer"); const p = logic("one two three four five six", 120, 2); check("b10 pace counts", p.words === 6 && p.totalSeconds === 3, JSON.stringify(p)); check("b10 pace marks", JSON.stringify(p.marks) === JSON.stringify([{ second: 2, wordIndex: 4 }]) && p.marked.includes("[0:02] five"), p.marked); close(); }
{ const { logic, close } = await logicOf("anchoring-script-outline-maker"); const o = logic({ event: "Annual Day", host1: "Asha", host2: "Ravi", segments: ["Dance by Class 5", "Prize Distribution"] }); check("b10 anchoring includes", o.includes("Annual Day") && o.includes("Dance by Class 5") && o.includes("Vote of Thanks") && o.includes("Closing"), o); check("b10 anchoring order", o.indexOf("Dance by Class 5") < o.indexOf("Prize Distribution") && o.indexOf("Prize Distribution") < o.indexOf("Vote of Thanks")); let threw = false; try { logic({ event: "", segments: ["X"] }); } catch (e) { threw = true; } check("b10 anchoring empty event throws", threw); close(); }
{ const { logic, close } = await logicOf("elocution-passage-practice-maker"); check("b10 elocution river words", logic.practice("the-river", 130).words === 15); check("b10 elocution pause marks", logic.practice("the-river", 130).markedText.includes("sea. //") && logic.practice("the-river", 130).markedText.includes("hurry, /"), logic.practice("the-river", 130).markedText); check("b10 elocution bank and throw", logic.PASSAGES.length >= 6 && (() => { try { logic.practice("nope"); return false; } catch (e) { return true; } })()); close(); }
{ const { logic, close } = await logicOf("tongue-twister-practice-cards"); check("b10 twisters bank", logic.TWISTERS.length >= 20 && logic.TWISTERS.some(t => t.text === "She sells seashells by the seashore") && logic.TWISTERS.some(t => t.text === "Kaccha papad, pakka papad" && /Hindi favourite/.test(t.note || ""))); check("b10 twisters draw deterministic", JSON.stringify(logic.draw(7, 5)) === JSON.stringify(logic.draw(7, 5))); check("b10 twisters draw distinct", logic.draw(7, 5).cards.length === 5 && new Set(logic.draw(7, 5).cards.map(c => c.text)).size === 5); close(); }
{ const { logic, close } = await logicOf("pronunciation-syllable-splitter"); check("b10 syllables banana hello", JSON.stringify(logic("banana").syllables) === JSON.stringify(["ba", "na", "na"]) && JSON.stringify(logic("hello").syllables) === JSON.stringify(["hel", "lo"])); check("b10 syllables computer table", JSON.stringify(logic("computer").syllables) === JSON.stringify(["com", "pu", "ter"]) && JSON.stringify(logic("table").syllables) === JSON.stringify(["ta", "ble"])); check("b10 syllables cat", logic("cat").count === 1 && logic("banana").text === "ba-na-na"); close(); }
{ const { logic, close } = await logicOf("story-writing-prompt-maker"); check("b10 story deterministic", JSON.stringify(logic.make(11)) === JSON.stringify(logic.make(11))); check("b10 story prompt parts", (() => { const r = logic.make(11); return r.prompt.includes(r.character) && r.prompt.includes(r.object) && r.prompt.includes(r.problem) && r.prompt.includes(r.twist); })()); check("b10 story banks", ["characters", "settings", "objects", "problems", "twists"].every(k => logic.BANKS[k].length >= 12)); close(); }
{ const { logic, close } = await logicOf("poem-rhyme-scheme-checker"); check("b10 rhyme abab", logic("The cat sat on the mat\nThe dog ran in the sun\nThe bird flew over the mat\nThe boy had lots of fun").scheme === "ABAB"); check("b10 rhyme aabb", logic("A brand new day\nWe work and play\nThe stars at night\nShine warm and light").scheme === "AABB"); close(); }
{ const { logic, close } = await logicOf("story-character-name-maker"); check("b10 names deterministic distinct", JSON.stringify(logic.make(5, 4, "indian", "female")) === JSON.stringify(logic.make(5, 4, "indian", "female")) && new Set(logic.make(5, 4, "indian", "female").names).size === 4); check("b10 names banks used", logic.make(5, 4, "indian", "female").names.every(n => { const parts = n.split(" "); return logic.BANKS.indianFirstFemale.includes(parts[0]) && logic.BANKS.indianSurnames.includes(parts[parts.length - 1]); })); check("b10 names bank sizes", logic.BANKS.indianFirstMale.length >= 25 && logic.BANKS.indianFirstFemale.length >= 25 && logic.BANKS.indianSurnames.length >= 20 && logic.BANKS.storyFirst.length >= 20 && logic.BANKS.storyLast.length >= 15); close(); }
{ const { logic, close } = await logicOf("dialogue-writing-worksheet"); const d = logic("Asha: Hello! How are you?\nRavi: I am fine."); check("b10 dialogue formatted", d.formatted.includes("\u201CHello! How are you?\u201D") && d.answerKey === d.formatted, d.formatted); check("b10 dialogue exercise", d.exercise.includes("hello") && d.exercise.includes("how are you") && !d.exercise.includes("?") && !d.exercise.includes("\u201C"), d.exercise); check("b10 dialogue speakers", JSON.stringify(d.speakers) === JSON.stringify(["Asha", "Ravi"])); close(); }


// ── Batch 11 logic assertions (Image, Media & Design Expansion) ──
{ const { logic, close } = await logicOf("science-fair-poster-maker"); check("b11 cards sizeFor square", logic.sizeFor("square").w === 1080 && logic.sizeFor("square").h === 1080); check("b11 cards sizeFor story", logic.sizeFor("story").w === 1080 && logic.sizeFor("story").h === 1920); check("b11 cards sizeFor banner", logic.sizeFor("banner").w === 1920 && logic.sizeFor("banner").h === 1080); check("b11 cards sizeFor a4", logic.sizeFor("a4").w === 1240 && logic.sizeFor("a4").h === 1754); check("b11 cards wrapText spec", JSON.stringify(logic.wrapText("The quick brown fox jumps", 10)) === JSON.stringify(["The quick", "brown fox", "jumps"])); close(); }
{ const { logic, close } = await logicOf("quote-poster-maker"); check("b11 quote wrapText empty", JSON.stringify(logic.wrapText("", 10)) === JSON.stringify([])); check("b11 quote wrapText one word per line", JSON.stringify(logic.wrapText("one two three", 3)) === JSON.stringify(["one", "two", "three"])); check("b11 quote sizeFor square", logic.sizeFor("square").w === 1080 && logic.sizeFor("square").h === 1080); close(); }
{ const { logic, close } = await logicOf("name-tag-maker"); const g = logic.tagGrid(2480, 3508, 1011, 638, 24); check("b11 tagGrid spec", g.cols === 2 && g.rows === 5 && g.perSheet === 10, JSON.stringify(g)); close(); }
{ const { logic, close } = await logicOf("classroom-label-maker"); const g = logic.labelGrid(2480, 3508, 800, 500, 20); check("b11 labelGrid spec", g.cols === 3 && g.rows === 6 && g.perSheet === 18, JSON.stringify(g)); close(); }
{ const { logic, close } = await logicOf("timetable-poster-maker"); const p = logic.parseTimetable("Time | Mon | Tue | Wed | Thu | Fri\n9:00 | Maths | English | Science | Art | Games"); check("b11 parseTimetable cols", p.cols === 6); check("b11 parseTimetable rows", p.rows.length === 2 && p.rows[0][0] === "Time" && p.rows[1][0] === "9:00" && p.rows[1][1] === "Maths" && p.rows[1][5] === "Games"); check("b11 parseTimetable trims blanks", logic.parseTimetable("\n  \n").rows.length === 0 && logic.parseTimetable("").cols === 0); close(); }
{ const { logic, close } = await logicOf("motivational-quote-image-maker"); check("b11 motivational sizeFor square", logic.sizeFor("square").w === 1080 && logic.sizeFor("square").h === 1080); check("b11 motivational wrapText spec", JSON.stringify(logic.wrapText("The quick brown fox jumps", 10)) === JSON.stringify(["The quick", "brown fox", "jumps"])); close(); }
{ const { logic, close } = await logicOf("bar-chart-image-maker"); check("parseData basic", JSON.stringify(logic.parseData("Apples, 40\nBananas, 65")) === JSON.stringify([{label:"Apples",value:40},{label:"Bananas",value:65}])); check("parseData callable", JSON.stringify(logic("Apples, 40")) === JSON.stringify([{label:"Apples",value:40}])); check("parseData skips blanks", logic.parseData("\nApples, 40\n\n").length === 1); check("parseData bad line names line", (function () { try { logic.parseData("Apples, 40\nBananas"); return false; } catch (e) { return /Line 2/.test(e.message); } })()); check("parseData bad number names line", (function () { try { logic.parseData("Apples, forty"); return false; } catch (e) { return /Line 1/.test(e.message); } })()); check("barScale spec values", JSON.stringify(logic.barScale([10,20,40],200)) === JSON.stringify([50,100,200])); check("barScale zero max", JSON.stringify(logic.barScale([0,0],200)) === JSON.stringify([0,0])); close(); }
{ const { logic, close } = await logicOf("pie-chart-image-maker"); check("pieSlices spec values", JSON.stringify(logic.pieSlices([1,1,2])) === JSON.stringify([{pct:25,start:0,end:90},{pct:25,start:90,end:180},{pct:50,start:180,end:360}])); check("pieSlices callable", logic([1,1,2])[2].end === 360); check("pieSlices full circle", logic.pieSlices([3,1]).reduce(function (s,x) { return s + x.pct; }, 0) === 100); check("pieSlices zero throws", (function () { try { logic.pieSlices([0,0]); return false; } catch (e) { return true; } })()); check("pie parseData shared", logic.parseData("A, 1\nB, 3").length === 2); close(); }
{ const { logic, close } = await logicOf("line-chart-image-maker"); check("linePoints spec values", JSON.stringify(logic.linePoints([0,10,20],220,120,10)) === JSON.stringify([{x:10,y:110},{x:110,y:60},{x:210,y:10}])); check("linePoints callable", JSON.stringify(logic([0,10,20],220,120,10)[1]) === JSON.stringify({x:110,y:60})); check("linePoints single point centred", JSON.stringify(logic.linePoints([5],100,80,10)) === JSON.stringify([{x:50,y:10}])); close(); }
{ const { logic, close } = await logicOf("flowchart-image-maker"); check("parseSteps shapes", JSON.stringify(logic.parseSteps("! Start\nDo the work\n? Is it done?\n! End")) === JSON.stringify([{text:"Start",shape:"startend"},{text:"Do the work",shape:"process"},{text:"Is it done?",shape:"decision"},{text:"End",shape:"startend"}])); check("parseSteps no auto ovals", logic.parseSteps("Start\nEnd").every(function (s) { return s.shape === "process"; })); check("parseSteps callable", logic("Plain step")[0].shape === "process"); check("parseSteps empty marker throws", (function () { try { logic.parseSteps("? "); return false; } catch (e) { return /Line 1/.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("venn-diagram-maker"); check("vennCalc spec values", JSON.stringify(logic.vennCalc(50,40,20)) === JSON.stringify({onlyA:30,onlyB:20,both:20,union:70})); check("vennCalc callable", logic(50,40,20).union === 70); check("vennCalc overlap throws", (function () { try { logic.vennCalc(50,40,45); return false; } catch (e) { return true; } })()); check("vennCalc no overlap", JSON.stringify(logic.vennCalc(10,5,0)) === JSON.stringify({onlyA:10,onlyB:5,both:0,union:15})); close(); }
{ const { logic, close } = await logicOf("timeline-image-maker"); check("timelineX spec value", logic.timelineX(2000,1990,2010,420,10) === 210); check("timelineX callable", logic(2000,1990,2010,420,10) === 210); check("timelineX ends", logic.timelineX(1990,1990,2010,420,10) === 10 && logic.timelineX(2010,1990,2010,420,10) === 410); check("parseEvents sorts by year", JSON.stringify(logic.parseEvents("1969 | Moon landing\n1957 | First satellite")) === JSON.stringify([{year:1957,label:"First satellite"},{year:1969,label:"Moon landing"}])); check("parseEvents bad line names line", (function () { try { logic.parseEvents("1969 Moon landing"); return false; } catch (e) { return /Line 1/.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("mind-map-image-maker"); check("parseMindMap basic", JSON.stringify(logic.parseMindMap("Ideas\n  Branch A\n    Point 1\n    Point 2\n  Branch B")) === JSON.stringify({centre:"Ideas",branches:[{label:"Branch A",children:["Point 1","Point 2"]},{label:"Branch B",children:[]}]})); check("parseMindMap callable centre", logic("Ideas\n  Only branch").centre === "Ideas"); check("parseMindMap no branch throws", (function () { try { logic.parseMindMap("Just a centre"); return false; } catch (e) { return true; } })()); close(); }
{ const { logic, close } = await logicOf("org-chart-image-maker"); check("parseOrg nested", JSON.stringify(logic.parseOrg("Head\n  Manager\n    Worker A\n    Worker B\n  Assistant")) === JSON.stringify({label:"Head",children:[{label:"Manager",children:[{label:"Worker A",children:[]},{label:"Worker B",children:[]} ]},{label:"Assistant",children:[]}]})); check("countNodes 5-node tree", logic.countNodes(logic.parseOrg("Head\n  Manager\n    Worker A\n    Worker B\n  Assistant")) === 5); check("org depth 3", logic.depth(logic.parseOrg("Head\n  Manager\n    Worker A\n    Worker B\n  Assistant")) === 3 && logic.orgDepth(logic.parseOrg("Head\n  Manager\n    Worker A")) === 3); check("parseOrg unindented line throws", (function () { try { logic.parseOrg("Head\nManager"); return false; } catch (e) { return /Line 2/.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("colour-scheme-from-photo"); check("hexToRgb red", logic.hexToRgb("#FF0000").r === 255 && logic.hexToRgb("#FF0000").g === 0 && logic.hexToRgb("#FF0000").b === 0); check("rgbToHex red", logic.rgbToHex(255, 0, 0) === "#FF0000"); check("rgbToHsl red", logic.rgbToHsl(255, 0, 0).h === 0 && logic.rgbToHsl(255, 0, 0).s === 1 && logic.rgbToHsl(255, 0, 0).l === 0.5); check("hslToRgb red", logic.hslToRgb(0, 1, 0.5).r === 255 && logic.hslToRgb(0, 1, 0.5).g === 0 && logic.hslToRgb(0, 1, 0.5).b === 0); check("hsl round trip cyan", logic.rgbToHex(logic.hslToRgb(180, 1, 0.5).r, logic.hslToRgb(180, 1, 0.5).g, logic.hslToRgb(180, 1, 0.5).b) === "#00FFFF"); check("luminance white", Math.abs(logic.luminance("#FFFFFF") - 1) < 0.001 && logic.luminance("#000000") === 0); check("contrast black white", logic.contrastRatio("#000000", "#FFFFFF") === 21); check("contrast same colour", logic.contrastRatio("#FF0000", "#FF0000") === 1); check("best text on black", logic.bestTextColour("#000000") === "#FFFFFF" && logic.bestTextColour("#FFFFFF") === "#000000"); check("scheme complementary", logic.schemeFrom("#FF0000").complementary === "#00FFFF"); check("scheme analogous", JSON.stringify(logic.schemeFrom("#FF0000").analogous) === JSON.stringify(["#FF0080", "#FF8000"])); check("scheme triadic", JSON.stringify(logic.schemeFrom("#FF0000").triadic) === JSON.stringify(["#00FF00", "#0000FF"])); check("scheme base and shades", logic.schemeFrom("#FF0000").base === "#FF0000" && logic.schemeFrom("#FF0000").shades.length === 4); check("dominant colour red", logic.dominantColour({ data: new Uint8ClampedArray([255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255]), width: 3, height: 1 }) === "#FF0000"); close(); }
{ const { logic, close } = await logicOf("gradient-poster-background-maker"); check("gradient stops bw", JSON.stringify(logic.gradientStops("#000000", "#FFFFFF", 3)) === JSON.stringify(["#000000", "#808080", "#FFFFFF"])); check("gradient stops ends", logic.gradientStops("#FF0000", "#0000FF", 2)[0] === "#FF0000" && logic.gradientStops("#FF0000", "#0000FF", 2)[1] === "#0000FF"); check("gradient contrast exposed", logic.contrastRatio("#000000", "#FFFFFF") === 21); close(); }
{ const { logic, close } = await logicOf("pattern-tile-maker"); check("repeat count", logic.repeatCount(100, 100, 350, 220).cols === 4 && logic.repeatCount(100, 100, 350, 220).rows === 3 && logic.repeatCount(100, 100, 350, 220).total === 12); check("repeat exact fit", logic.repeatCount(100, 100, 300, 200).total === 6); close(); }
{ const { logic, close } = await logicOf("logo-sketch-canvas"); check("stroke length 345", logic.strokeLength([{ x: 0, y: 0 }, { x: 3, y: 4 }]) === 5); check("stroke length empty", logic.strokeLength([]) === 0 && logic.strokeLength([{ x: 1, y: 1 }]) === 0); check("sketch stats", logic.sketchStats([[{ x: 0, y: 0 }, { x: 3, y: 4 }], [{ x: 0, y: 0 }]]).strokes === 2 && logic.sketchStats([[{ x: 0, y: 0 }, { x: 3, y: 4 }], [{ x: 0, y: 0 }]]).points === 3); close(); }
{ const { logic, close } = await logicOf("icon-recolour-tool"); const src = { data: new Uint8ClampedArray([255, 0, 0, 255, 250, 10, 10, 255, 0, 0, 255, 255]), width: 3, height: 1 }; const res = logic.recolour(src, "#FF0000", "#00FF00", 30); check("recolour replaced 2", res.replaced === 2); check("recolour pixels changed", res.img.data[0] === 0 && res.img.data[1] === 255 && res.img.data[8] === 0 && res.img.data[10] === 255); check("recolour keeps original", src.data[0] === 255 && src.data[1] === 0); close(); }
{ const { logic, close } = await logicOf("presentation-theme-colour-maker"); check("theme black text on primary", logic.themeFrom("#000000").textOnPrimary === "#FFFFFF"); check("theme black contrast", logic.themeFrom("#000000").contrastPrimary === 21 && logic.themeFrom("#000000").contrast === 21); check("theme roles", logic.themeFrom("#000000").primary === "#000000" && logic.themeFrom("#000000").accent === "#000000" && !!logic.themeFrom("#2563EB").background && !!logic.themeFrom("#2563EB").bodyText); check("theme contrast exposed", logic.contrastRatio("#000000", "#FFFFFF") === 21); close(); }
{ const { logic, close } = await logicOf("print-bleed-and-margin-guide-maker"); const g = logic.guidePx("A4", 300, 3, 10); check("guide trim", g.trimW === 2480 && g.trimH === 3508); check("guide bleed", g.bleedW === 2551 && g.bleedH === 3579); check("guide safe inset", g.safeInset === 118); close(); }
{ const { logic, close } = await logicOf("photo-collage-maker"); const l = logic.collageLayout(1000, 800, 2, 2, 10); check("b11 collage cell size", l.cellW === 485 && l.cellH === 385); check("b11 collage positions", l.positions.length === 4 && l.positions[3].x === 505 && l.positions[3].y === 405 && l.positions[0].x === 10 && l.positions[0].y === 10); check("b11 collage callable matches helper", logic(1000, 800, 2, 2, 10).cellW === 485); close(); }
{ const { logic, close } = await logicOf("before-after-slider-maker"); check("b11 slider clipWidth", logic.clipWidth(1000, 25) === 250 && logic.clipWidth(800, 50) === 400); const html = logic.makeSliderHtml("data:image/png;base64,AAA", "data:image/png;base64,BBB", "Before", "After"); check("b11 slider html embeds urls", html.includes("data:image/png;base64,AAA") && html.includes("data:image/png;base64,BBB")); check("b11 slider html has range input", html.includes('type="range"') && html.includes("Before") && html.includes("After")); close(); }
{ const { logic, close } = await logicOf("image-splitter-for-posters"); const p = logic.posterPages(2000, 1000, 1000, 1000, 100); check("b11 poster pages spec", p.cols === 3 && p.rows === 1 && p.pages === 3); check("b11 poster single page", logic.posterPages(800, 600, 1000, 1000, 100).pages === 1); const r = logic.posterPageRect(2000, 1000, 1000, 1000, 100, 2, 0); check("b11 poster last page rect", r.x === 1800 && r.w === 200 && r.h === 1000); close(); }
{ const { logic, close } = await logicOf("passport-photo-sheet-maker"); const pp = logic.passportPx(300); check("b11 passport px 300dpi", pp.w === 413 && pp.h === 531); const s = logic.sheetLayout(1200, 1800, 413, 531, 20); check("b11 passport sheet layout", s.cols === 2 && s.rows === 3 && s.count === 6); const cr = logic.centreCropRect(1000, 1000); check("b11 passport centre crop", cr.w === 778 && cr.h === 1000 && cr.x === 111 && cr.y === 0); close(); }
{ const { logic, close } = await logicOf("id-card-photo-maker"); const c = logic.cardPx(300); check("b11 id card px 300dpi", c.w === 1011 && c.h === 638); check("b11 id card callable matches helper", logic(300).w === 1011 && logic(300).h === 638); close(); }
{ const { logic, close } = await logicOf("certificate-border-maker"); const a = logic.pagePx("A4", "landscape", 200); check("b11 cert A4 landscape 200dpi", a.w === 2339 && a.h === 1654); const p = logic.pagePx("A4", "portrait", 200); check("b11 cert A4 portrait 200dpi", p.w === 1654 && p.h === 2339); const l = logic.pagePx("Letter", "landscape", 200); check("b11 cert Letter landscape 200dpi", l.w === 2200 && l.h === 1700); close(); }
// ── Batch 11 Cluster 3: Audio & video for presentations ──────
{ const { logic, close } = await logicOf("voiceover-timing-calculator"); const words150 = Array(150).fill("word").join(" "); check("b11 scriptTiming 150 words at 150 wpm", logic.scriptTiming(words150, 150).totalSeconds === 60 && logic.scriptTiming(words150, 150).words === 150, JSON.stringify(logic.scriptTiming(words150, 150))); check("b11 scriptTiming sections", (() => { const r = logic.scriptTiming(words150 + "\n\n" + words150, 150); return r.sections.length === 2 && r.sections[0].start === 0 && r.sections[0].end === 60 && r.sections[1].start === 60 && r.sections[1].end === 120 && r.totalSeconds === 120; })()); check("b11 scriptTiming callable + fmt", logic(words150, 150).totalSeconds === 60 && logic.fmt(60) === "1:00" && logic.fmt(75) === "1:15"); close(); }
{ const { logic, close } = await logicOf("background-music-fade-planner"); const p = logic.fadePlan(120, 180, 5, 10); check("b11 fadePlan known answer", p.loops === 1 && p.fadeInEnd === 5 && p.fadeOutStart === 110 && p.fadeOutEnd === 120, JSON.stringify(p)); check("b11 fadePlan loops", logic.fadePlan(300, 180, 5, 10).loops === 2 && logic(120, 180, 5, 10).fadeOutStart === 110); check("b11 fadePlan fades too long throws", (() => { try { logic.fadePlan(20, 180, 15, 10); return false; } catch (e) { return /longer than the video/.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("video-subtitle-srt-maker"); check("b11 srtTime known answer", logic.srtTime(3661.5) === "01:01:01,500" && logic.srtTime(0) === "00:00:00,000" && logic.srtTime(2.5) === "00:00:02,500", logic.srtTime(3661.5)); check("b11 makeSrt first cue exact", logic.makeSrt([{ start: 0, end: 2.5, text: "Hello" }]) === "1\n00:00:00,000 --> 00:00:02,500\nHello\n", JSON.stringify(logic.makeSrt([{ start: 0, end: 2.5, text: "Hello" }]))); check("b11 makeSrt two cues + callable", logic([{ start: 0, end: 2.5, text: "Hello" }, { start: 3, end: 5, text: "World" }]) === "1\n00:00:00,000 --> 00:00:02,500\nHello\n\n2\n00:00:03,000 --> 00:00:05,000\nWorld\n"); check("b11 makeSrt bad cue throws", (() => { try { logic.makeSrt([{ start: 5, end: 2, text: "Backwards" }]); return false; } catch (e) { return /ends before it starts/.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("subtitle-timing-shifter"); const src = "1\n00:00:01,000 --> 00:00:02,500\nHello\n"; check("b11 shiftSrt +1.5 known answer", logic.shiftSrt(src, 1.5).includes("00:00:02,500 --> 00:00:04,000"), logic.shiftSrt(src, 1.5)); check("b11 shiftSrt callable + text kept", logic(src, 1.5).includes("Hello") && logic(src, 0) === src); check("b11 shiftSrt clamps at zero", logic.shiftSrt(src, -5).includes("00:00:00,000 --> 00:00:00,000"), logic.shiftSrt(src, -5)); check("b11 shiftSrt non-srt throws", (() => { try { logic.shiftSrt("just some words", 1); return false; } catch (e) { return /does not look like an SRT/.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("presentation-narration-timer"); const slide75 = Array(75).fill("word").join(" "); const r = logic.slideTiming(slide75 + "\n---\n" + slide75, 150); check("b11 slideTiming two slides known answer", r.slides.length === 2 && r.slides[0].seconds === 30 && r.slides[1].seconds === 30 && r.slides[1].start === 30 && r.totalSeconds === 60, JSON.stringify(r)); check("b11 slideTiming words + callable", r.slides[0].words === 75 && logic.slideTiming(slide75, 150).slides.length === 1 && logic(slide75, 150).totalSeconds === 30); close(); }
{ const { logic, close } = await logicOf("lecture-audio-bookmarker"); check("b11 fmtHMS known answer", logic.fmtHMS(3725) === "1:02:05" && logic.fmtHMS(65) === "0:01:05" && logic.fmtHMS(0) === "0:00:00", logic.fmtHMS(3725)); check("b11 sortMarks ascending, input untouched", (() => { const m = [{ time: 30, label: "B" }, { time: 10, label: "A" }]; const s = logic.sortMarks(m); return s[0].time === 10 && s[1].time === 30 && m[0].time === 30; })()); check("b11 exportText format + callable", logic.exportText([{ time: 3725, label: "Key point" }, { time: 65, label: "Intro" }]) === "0:01:05 \u2014 Intro\n1:02:05 \u2014 Key point" && logic([{ time: 3725, label: "Key point" }]) === "1:02:05 \u2014 Key point"); close(); }
{ const { logic, close } = await logicOf("video-chapter-list-maker"); const r = logic.makeChapters("0:00 Intro\n1:30 Setup"); check("b11 makeChapters stamps known answer", r.chapters[0].stamp === "00:00" && r.chapters[1].stamp === "01:30" && r.chapters[1].sec === 90 && r.chapters[1].title === "Setup", JSON.stringify(r)); check("b11 makeChapters text + callable + hour stamp", r.text === "00:00 Intro\n01:30 Setup" && logic("0:00 Intro\n1:02:05 End").chapters[1].stamp === "1:02:05"); check("b11 makeChapters first not 0:00 throws", (() => { try { logic.makeChapters("0:30 Intro\n1:30 Setup"); return false; } catch (e) { return /first chapter must start at 0:00/.test(e.message); } })()); check("b11 makeChapters non-increasing throws", (() => { try { logic.makeChapters("0:00 Intro\n1:30 Setup\n1:30 Again"); return false; } catch (e) { return /must keep going up/.test(e.message); } })() && (() => { try { logic.makeChapters("0:00 Intro\n2:00 Late\n1:00 Backwards"); return false; } catch (e) { return /must keep going up/.test(e.message); } })()); close(); }


// ── Batch 12 logic assertions (PDF, Data & File Expansion) ──
// ── Batch 12: PDF (notes printing cluster) ──────
{ const { logic, win, close } = await logicOf("notes-to-printable-pdf-maker"); const sample = "# Heading One\n- first point\n- second point\n1. numbered line\nJust a paragraph."; const blocks = logic.parseNotes(sample); check("b12 parseNotes block types", blocks.length === 5 && blocks[0].type === "heading" && blocks[0].text === "Heading One" && blocks[1].type === "bullet" && blocks[1].text === "first point" && blocks[2].type === "bullet" && blocks[3].type === "para" && blocks[3].text === "1. numbered line" && blocks[4].type === "para" && blocks[4].text === "Just a paragraph.", JSON.stringify(blocks)); check("b12 parseNotes skips blank lines", logic.parseNotes("\n\n# A\n\n- b\n\n").length === 2); check("b12 wrapText exact", JSON.stringify(logic.wrapText("one two three four", 9)) === JSON.stringify(["one two", "three", "four"]), JSON.stringify(logic.wrapText("one two three four", 9))); check("b12 wrapText keeps blank line", JSON.stringify(logic.wrapText("a\n\nb", 5)) === JSON.stringify(["a", "", "b"])); const bytes = await logic.createPdfBytes({ title: "My Test Notes", subject: "Biology", name: "Asha Rao", date: "2026-12-08", notes: sample }); check("b12 createPdfBytes returns bytes", !!bytes && typeof bytes.length === "number" && bytes.length > 500, String(bytes && bytes.length)); const doc = await win.PDFLib.PDFDocument.load(bytes); check("b12 createPdfBytes reload pages + metadata", doc.getPageCount() >= 1 && doc.getTitle() === "My Test Notes" && doc.getSubject() === "Biology", doc.getTitle() + " / " + doc.getPageCount()); const bytes2 = await logic({ title: "Callable Notes", subject: "", name: "", date: "", notes: "# Only heading" }); const doc2 = await win.PDFLib.PDFDocument.load(bytes2); check("b12 createPdfBytes callable + title metadata", doc2.getPageCount() >= 1 && doc2.getTitle() === "Callable Notes"); check("b12 createPdfBytes over cap throws", await (async () => { try { await logic.createPdfBytes({ title: "T", notes: "x".repeat(100001) }); return false; } catch (e) { return /100,000/.test(e.message); } })()); check("b12 createPdfBytes empty notes throws", await (async () => { try { await logic.createPdfBytes({ title: "T", notes: "   " }); return false; } catch (e) { return /empty/.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("handwritten-notes-page-arranger"); const wide = logic.normalizePages([{ name: "a.jpg", width: 1000, height: 500, rotation: 0 }])[0]; check("b12 normalizePages wide fit", Math.abs(wide.fitWidth - 523.28) < 0.01 && Math.abs(wide.fitHeight - 261.64) < 0.01 && wide.rotation === 0, JSON.stringify(wide)); const tall = logic.normalizePages([{ name: "b.png", width: 500, height: 1000, rotation: 0 }])[0]; check("b12 normalizePages tall fit", Math.abs(tall.fitWidth - 384.945) < 0.01 && Math.abs(tall.fitHeight - 769.89) < 0.01, JSON.stringify(tall)); const spun = logic.normalizePages([{ name: "c.jpg", width: 1000, height: 500, rotation: 450 }])[0]; check("b12 normalizePages rotation 450 to 90 + swapped fit", spun.rotation === 90 && Math.abs(spun.fitWidth - 384.945) < 0.01 && Math.abs(spun.fitHeight - 769.89) < 0.01, JSON.stringify(spun)); check("b12 normalizePages rotation -90 to 270 + order kept", (() => { const r = logic.normalizePages([{ name: "x.jpg", width: 100, height: 200, rotation: -90 }, { name: "y.jpg", width: 200, height: 100, rotation: 180 }]); return r[0].rotation === 270 && r[1].rotation === 180 && r[0].name === "x.jpg" && r[1].name === "y.jpg"; })()); check("b12 normalizePages callable", logic([{ name: "a.jpg", width: 1000, height: 500, rotation: 0 }])[0].fitWidth === wide.fitWidth); check("b12 normalizePages bad size throws", (() => { try { logic.normalizePages([{ name: "z.jpg", width: 0, height: 100, rotation: 0 }]); return false; } catch (e) { return /no readable size/.test(e.message); } })()); close(); }
{ const { logic, win, close } = await logicOf("pdf-form-field-counter"); const fbytes = await win.eval("(async function () { var d = await PDFLib.PDFDocument.create(); d.setTitle('Test Form'); var p = d.addPage([600, 400]); var form = d.getForm(); var tf = form.createTextField('fullname'); tf.addToPage(p, { x: 10, y: 300, width: 200, height: 20 }); var cb = form.createCheckBox('agree'); cb.addToPage(p, { x: 10, y: 250, width: 20, height: 20 }); var dd = form.createDropdown('city'); dd.addOptions(['Pune', 'Delhi']); dd.addToPage(p, { x: 10, y: 200, width: 200, height: 20 }); return await d.save(); })()"); const r = await logic.inspectPdf(fbytes); check("b12 inspectPdf total + pages + title", r.total === 3 && r.pages === 1 && r.title === "Test Form", JSON.stringify(r)); check("b12 inspectPdf byType counts", r.byType.TextField === 1 && r.byType.CheckBox === 1 && r.byType.Dropdown === 1, JSON.stringify(r.byType)); check("b12 inspectPdf field names", r.names.indexOf("fullname") >= 0 && r.names.indexOf("agree") >= 0 && r.names.indexOf("city") >= 0 && r.names.length === 3, JSON.stringify(r.names)); check("b12 inspectPdf callable", (await logic(fbytes)).total === 3); check("b12 inspectPdf corrupt bytes throw plain error", await (async () => { try { await logic.inspectPdf(new Uint8Array([1, 2, 3, 4, 5])); return false; } catch (e) { return /damaged or password-protected/.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("print-cost-estimator-for-notes"); const r = logic.costEstimate({ pages: 100, copies: 2, colorPages: 20, bwRate: 2, colorRate: 8, paperRate: 1, bindingPerCopy: 30, duplex: true }); check("b12 costEstimate known answer", r.bwPages === 80 && r.printPerCopy === 320 && r.sheetsPerCopy === 50 && r.printTotal === 640 && r.paperTotal === 100 && r.bindingTotal === 60 && r.total === 800, JSON.stringify(r)); check("b12 costEstimate callable", logic({ pages: 100, copies: 2, colorPages: 20, bwRate: 2, colorRate: 8, paperRate: 1, bindingPerCopy: 30, duplex: true }).total === 800); check("b12 costEstimate single-sided sheets", logic.costEstimate({ pages: 10, copies: 1, colorPages: 0, bwRate: 1, colorRate: 5, paperRate: 0, bindingPerCopy: 0, duplex: false }).sheetsPerCopy === 10); check("b12 costEstimate colour pages over total throws", (() => { try { logic.costEstimate({ pages: 10, copies: 1, colorPages: 11, bwRate: 1, colorRate: 5, paperRate: 1, bindingPerCopy: 0, duplex: false }); return false; } catch (e) { return /cannot be more than the total pages/.test(e.message); } })()); check("b12 costEstimate negative rate throws", (() => { try { logic.costEstimate({ pages: 10, copies: 1, colorPages: 0, bwRate: -1, colorRate: 5, paperRate: 1, bindingPerCopy: 0, duplex: false }); return false; } catch (e) { return /0 or more/.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("survey-data-cleaner"); const inp = "Respondent ID,Full Name,Attended Before?,Satisfaction Level\nS1, Asha Rao ,y,Strongly agree\nS2,Ravi Kumar,YES,Agree\nS1,Asha Rao,yes,Agree\n,,\nS3,Meera Iyer,n,Neutral"; const r = logic.cleanSurvey(inp, { idColumn: "Respondent ID", yesNoColumn: "Attended Before?", likertColumns: ["Satisfaction Level"] }); check("b12 survey full cleaned csv", r.csv === "respondent_id,full_name,attended_before,satisfaction_level\nS1,Asha Rao,Yes,5\nS2,Ravi Kumar,Yes,4\nS3,Meera Iyer,No,3", r.csv); check("b12 survey report counts", r.report.rowsIn === 5 && r.report.rowsOut === 3 && r.report.blankRowsRemoved === 1 && r.report.duplicatesRemoved === 1 && r.report.yesNoConverted === 3 && r.report.likertConverted === 3, JSON.stringify(r.report)); check("b12 survey callable", logic(inp, { idColumn: "Respondent ID" }).report.rowsOut === 3); check("b12 survey quoted fields survive", logic.cleanSurvey('ID,Note,OK?\n1,"a, b",TRUE\n2,"say ""hi""",0', { yesNoColumn: "OK?" }).csv === 'id,note,ok\n1,"a, b",Yes\n2,"say ""hi""",No'); check("b12 survey default id is first column", logic.cleanSurvey("Code,Ans\nA,y\nA,yes\nB,n", { yesNoColumn: "Ans" }).report.duplicatesRemoved === 1); check("b12 survey bad column name errors", (function () { try { logic.cleanSurvey("A,B\n1,2", { yesNoColumn: "Nope" }); return false; } catch (e) { return /could not find/i.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("marks-sheet-data-formatter"); const inp = "Roll;Name;Maths;Science\n3;  Ravi   Kumar ;88;91\n1;Asha Rao;95;105\n2;Meera Iyer;eighty;77"; const r = logic.formatMarksSheet(inp, { maxMarks: 100 }); check("b12 marks full canonical csv sorted by roll", r.csv === "Roll,Name,Maths,Science\n1,Asha Rao,95,105\n2,Meera Iyer,eighty,77\n3,Ravi Kumar,88,91", r.csv); check("b12 marks students count", r.students === 3); check("b12 marks issues flag both bad marks and keep them visible", r.issues.length === 2 && r.csv.indexOf("105") >= 0 && r.csv.indexOf("eighty") >= 0, JSON.stringify(r.issues)); check("b12 marks callable with default max 100", logic(inp).csv === r.csv); check("b12 marks tab input detected", logic.formatMarksSheet("Roll\tName\tMaths\n2\tB\t10\n1\tA\t20", {}).csv === "Roll,Name,Maths\n1,A,20\n2,B,10"); check("b12 marks clean sheet has no issues", logic.formatMarksSheet("Roll,Name,Maths\n1,Asha,50", {}).issues.length === 0); close(); }
{ const { logic, close } = await logicOf("graph-data-point-extractor-manual"); const cal = { x1: { pixel: 100, value: 0 }, x2: { pixel: 300, value: 10 }, xScale: "linear", y1: { pixel: 300, value: 0 }, y2: { pixel: 100, value: 20 }, yScale: "linear" }; check("b12 graph known answer (200,200) -> (5,10)", JSON.stringify(logic.extractPoints(cal, [{ x: 200, y: 200 }])) === JSON.stringify([{ x: 5, y: 10 }])); check("b12 graph callable + axis ends", JSON.stringify(logic(cal, [{ x: 100, y: 300 }, { x: 300, y: 100 }])) === JSON.stringify([{ x: 0, y: 0 }, { x: 10, y: 20 }])); check("b12 graph log axis midpoint", (function () { var p = logic.extractPoints({ x1: { pixel: 0, value: 1 }, x2: { pixel: 100, value: 100 }, xScale: "log", y1: { pixel: 0, value: 0 }, y2: { pixel: 100, value: 50 }, yScale: "linear" }, [{ x: 50, y: 50 }]); return Math.abs(p[0].x - 10) < 1e-9 && p[0].y === 25; })()); check("b12 graph log rejects non-positive value", (function () { try { logic.extractPoints({ x1: { pixel: 0, value: 0 }, x2: { pixel: 100, value: 100 }, xScale: "log", y1: { pixel: 0, value: 0 }, y2: { pixel: 100, value: 10 } }, [{ x: 1, y: 1 }]); return false; } catch (e) { return /log/i.test(e.message) && /positive/i.test(e.message); } })()); check("b12 graph csv export", logic.toCSV(logic.extractPoints(cal, [{ x: 200, y: 200 }])) === "x,y\n5,10"); close(); }
{ const { logic, close } = await logicOf("data-table-to-chart-data-converter"); const md = "| Month | Sales | Visits |\n| --- | --- | --- |\n| Jan | 120 | 900 |\n| Feb | 180 | 1250 |"; const r = logic.toChartData(md, { labelColumn: "Month", valueColumns: ["Sales"] }); check("b12 chart labels from markdown", JSON.stringify(r.labels) === JSON.stringify(["Jan", "Feb"])); check("b12 chart datasets", JSON.stringify(r.datasets) === JSON.stringify([{ label: "Sales", data: [120, 180] }])); check("b12 chart chartJs object", JSON.stringify(r.chartJs) === JSON.stringify({ labels: ["Jan", "Feb"], datasets: [{ label: "Sales", data: [120, 180] }] })); check("b12 chart clean csv", r.csv === "Month,Sales\nJan,120\nFeb,180", r.csv); check("b12 chart callable + tsv defaults to all value columns", JSON.stringify(logic("city\tpop\nA\t10\nB\t20", {}).datasets) === JSON.stringify([{ label: "pop", data: [10, 20] }])); check("b12 chart csv input all columns", JSON.stringify(logic.toChartData("m,a,b\nX,1,2", {}).chartJs) === JSON.stringify({ labels: ["X"], datasets: [{ label: "a", data: [1] }, { label: "b", data: [2] }] })); close(); }
{ const { logic, close } = await logicOf("random-sample-picker"); const items = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"]; check("b12 sample exact vector seed 42 n 4 no replacement", JSON.stringify(logic.sampleItems(items, 4, 42, false)) === JSON.stringify(["A", "H", "D", "F"]), JSON.stringify(logic.sampleItems(items, 4, 42, false))); check("b12 sample callable same vector", JSON.stringify(logic(items, 4, 42, false)) === JSON.stringify(["A", "H", "D", "F"])); check("b12 sample deterministic across calls", JSON.stringify(logic.sampleItems(items, 4, 42, false)) === JSON.stringify(logic.sampleItems(items, 4, 42, false))); check("b12 sample size and uniqueness without replacement", (function () { var s = logic.sampleItems(items, 6, 9, false); return s.length === 6 && new Set(s).size === 6; })()); check("b12 sample exact vector seed 7 n 5 with replacement", JSON.stringify(logic.sampleItems(items, 5, 7, true)) === JSON.stringify(["A", "A", "J", "G", "F"]), JSON.stringify(logic.sampleItems(items, 5, 7, true))); check("b12 sample too large without replacement throws", (function () { try { logic.sampleItems(items, 11, 1, false); return false; } catch (e) { return true; } })()); close(); }
{ const { logic, close } = await logicOf("roll-number-list-generator"); check("b12 rolls spec example", JSON.stringify(logic.generateRolls({ prefix: "CS-", start: 101, count: 3, padding: 0, suffix: "" })) === JSON.stringify({ rolls: ["CS-101", "CS-102", "CS-103"], csv: "CS-101\nCS-102\nCS-103" })); check("b12 rolls callable + padding + suffix", JSON.stringify(logic({ prefix: "", start: 7, count: 2, padding: 3, suffix: "-A" }).rolls) === JSON.stringify(["007-A", "008-A"])); check("b12 rolls count above 5000 throws", (function () { try { logic.generateRolls({ prefix: "", start: 1, count: 5001, padding: 0, suffix: "" }); return false; } catch (e) { return /5000/.test(e.message); } })()); check("b12 rolls count 5000 allowed", logic.generateRolls({ prefix: "R", start: 1, count: 5000, padding: 0, suffix: "" }).rolls.length === 5000); close(); }
{ const { logic, close } = await logicOf("attendance-register-formatter"); const r = logic.formatAttendance("Roll,Name,01 Dec,02 Dec,03 Dec,04 Dec\n1,Asha Rao,P,P,A,L"); check("b12 attendance known answer P P A L -> 2.5 and 62.5", JSON.stringify(r.students) === JSON.stringify([{ roll: "1", name: "Asha Rao", sessions: 4, present: 2.5, percent: 62.5 }]), JSON.stringify(r.students)); check("b12 attendance full register csv", r.csv === "Roll,Name,01 Dec,02 Dec,03 Dec,04 Dec,Sessions,Present,Attendance %\n1,Asha Rao,P,P,A,L,4,2.5,62.5", r.csv); check("b12 attendance callable", logic("Roll,Name,D1\n1,A,P").students[0].percent === 100); check("b12 attendance lowercase normalised, blank not recorded", (function () { var x = logic.formatAttendance("Roll,Name,D1,D2,D3\n2,Ravi,p,,a"); return x.students[0].sessions === 2 && x.students[0].present === 1 && x.csv.indexOf("2,Ravi,P,,A,2,1,50") >= 0; })()); check("b12 attendance invalid code reported not counted", (function () { var x = logic.formatAttendance("Roll,Name,D1,D2\n2,Ravi,P,X"); return x.issues.length === 1 && x.students[0].sessions === 1; })()); close(); }
{ const { logic, close } = await logicOf("lab-reading-table-maker"); const r = logic.correctReadings({ readings: [10.2, 10.4], zeroError: 0.2 }); check("b12 lab known answer corrected", JSON.stringify(r.corrected) === JSON.stringify([10, 10.2]), JSON.stringify(r.corrected)); check("b12 lab known answer mean 10.1", r.mean === 10.1); check("b12 lab table csv exact", r.table === "Trial,Observed,Corrected\n1,10.2,10\n2,10.4,10.2", r.table); check("b12 lab callable", logic({ readings: [10.2, 10.4], zeroError: 0.2 }).mean === 10.1); check("b12 lab least count uncertainty line", logic.correctReadings({ readings: [5], zeroError: 0, leastCount: 0.1 }).table.indexOf("± 0.1") >= 0); check("b12 lab no readings throws", (function () { try { logic.correctReadings({ readings: [], zeroError: 0 }); return false; } catch (e) { return true; } })()); close(); }
{ const { logic, close } = await logicOf("observation-table-generator"); const r = logic.makeObservationTable({ columns: ["Length (cm)", "Time (s)"], rows: 2 }); check("b12 observation csv exact", r.csv === "Trial,Length (cm),Time (s)\n1,,\n2,,", r.csv); check("b12 observation markdown exact", r.markdown === "| Trial | Length (cm) | Time (s) |\n| --- | --- | --- |\n| 1 |   |   |\n| 2 |   |   |", r.markdown); check("b12 observation callable row count", logic({ columns: ["Mass (g)"], rows: 3 }).csv.split("\n").length === 4); check("b12 observation rows above 200 throws", (function () { try { logic.makeObservationTable({ columns: ["X"], rows: 201 }); return false; } catch (e) { return /200/.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("result-data-percentile-maker"); const r = logic.percentileReport("Roll,Name,Score\n1,A,90\n2,B,80\n3,C,80\n4,D,70"); check("b12 percentile known answer rows", JSON.stringify(r.rows) === JSON.stringify([{ roll: "1", name: "A", score: 90, percentile: 87.5, rank: 1 }, { roll: "2", name: "B", score: 80, percentile: 50, rank: 2 }, { roll: "3", name: "C", score: 80, percentile: 50, rank: 2 }, { roll: "4", name: "D", score: 70, percentile: 12.5, rank: 4 }]), JSON.stringify(r.rows)); check("b12 percentile full csv", r.csv === "Roll,Name,Score,Percentile,Rank\n1,A,90,87.5,1\n2,B,80,50,2\n3,C,80,50,2\n4,D,70,12.5,4", r.csv); check("b12 percentile callable single student", (function () { var x = logic("Roll,Name,Score\n1,Solo,42"); return x.rows[0].percentile === 50 && x.rows[0].rank === 1; })()); check("b12 percentile non-numeric score errors in plain words", (function () { try { logic.percentileReport("Roll,Name,Score\n1,A,top"); return false; } catch (e) { return /not a number/i.test(e.message); } })()); close(); }
// ── Batch 12: File tools for student submissions ───────────
{ const { logic, close } = await logicOf("assignment-file-namer"); check("b12 buildFileName known answer", logic.buildFileName({ date: "2026-12-08", course: "CS101", student: "Asha Sharma", roll: "23", assignment: "Assignment 1", ext: "pdf" }) === "2026-12-08_CS101_Asha-Sharma_23_Assignment-1.pdf", logic.buildFileName({ date: "2026-12-08", course: "CS101", student: "Asha Sharma", roll: "23", assignment: "Assignment 1", ext: "pdf" })); check("b12 buildFileName callable + empty parts skipped", logic({ date: "", course: "CS101", student: "", roll: "", assignment: "", ext: "pdf" }) === "CS101.pdf"); check("b12 buildFileName removes forbidden characters", logic.buildFileName({ date: "", course: "CS:101", student: "Asha/Sharma", roll: "", assignment: "", ext: ".pdf" }) === "CS101_AshaSharma.pdf", logic.buildFileName({ date: "", course: "CS:101", student: "Asha/Sharma", roll: "", assignment: "", ext: ".pdf" })); close(); }
{ const { logic, close } = await logicOf("submission-checklist-maker"); const items = logic.buildChecklist({ kind: "assignment", format: "pdf", coverPage: true, indexPage: true, signed: false, groupWork: true }); check("b12 buildChecklist exact items for fixed opts", JSON.stringify(items) === JSON.stringify(["Name the file clearly so your teacher can identify it at a glance.", "Open the file once to check it opens correctly and nothing is missing.", "Check the answers follow the order of the questions in the assignment.", "Export or save the final file as a PDF and check the pages are in order.", "Add a cover page with your name, roll number, course and title.", "Add an index page listing the sections and their page numbers.", "List every group member's name and roll number in the file."]), JSON.stringify(items)); check("b12 buildChecklist count + callable", items.length === 7 && logic({ kind: "practical", format: "zip", coverPage: false, indexPage: false, signed: true, groupWork: false }).length === 5 && logic({ kind: "practical", format: "zip", coverPage: false, indexPage: false, signed: true, groupWork: false }).includes("Get the file signed where your teacher asked for a signature.")); close(); }
{ const { logic, close } = await logicOf("file-size-reducer-planner"); const p = logic.planReduction({ sizeMB: 20, targetMB: 5, type: "pdf" }); check("b12 planReduction known answer 75 percent", p.reductionPercent === 75, JSON.stringify(p)); check("b12 planReduction pdf steps + callable", p.steps[0].includes("150 DPI") && p.steps.some(s => /embedded fonts/.test(s)) && logic({ sizeMB: 20, targetMB: 5, type: "pdf" }).reductionPercent === 75); check("b12 planReduction target not smaller throws", (() => { try { logic.planReduction({ sizeMB: 5, targetMB: 5, type: "pdf" }); return false; } catch (e) { return /must be smaller/.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("folder-structure-maker-for-projects"); const w = logic.projectStructure({ project: "MyProject", kind: "web" }); check("b12 projectStructure web paths exact", JSON.stringify(w.paths) === JSON.stringify(["MyProject", "MyProject/src", "MyProject/assets", "MyProject/docs", "MyProject/README.md"]), JSON.stringify(w.paths)); check("b12 projectStructure tree contains project + callable", w.tree.includes("MyProject") && w.tree.includes("src") && logic({ project: "MyProject", kind: "web" }).paths.length === 5); check("b12 projectStructure data paths", JSON.stringify(logic.projectStructure({ project: "SalesData", kind: "data" }).paths) === JSON.stringify(["SalesData", "SalesData/data", "SalesData/data/raw", "SalesData/data/clean", "SalesData/notebooks", "SalesData/outputs", "SalesData/README.md"])); close(); }
{ const { logic, close } = await logicOf("zip-submission-pack-maker"); const files = [{ name: "report.pdf", size: 2048 }, { name: "notes.txt", size: 1024 }]; const opts = { student: "Asha Sharma", course: "CS101", date: "2026-12-08" }; check("b12 packManifest exact manifest", logic.packManifest(files, opts) === "Submission pack\nStudent: Asha Sharma\nCourse: CS101\nDate: 2026-12-08\n\nFiles:\nnotes.txt \u2014 1.00 KB\nreport.pdf \u2014 2.00 KB\n\nTotal size: 3.00 KB", logic.packManifest(files, opts)); check("b12 packManifest callable + sorted by name", logic(files, opts).indexOf("notes.txt") < logic(files, opts).indexOf("report.pdf")); check("b12 packManifest duplicates throw", (() => { try { logic.packManifest([{ name: "a.pdf", size: 10 }, { name: "a.pdf", size: 20 }], opts); return false; } catch (e) { return /Duplicate file name/.test(e.message); } })()); check("b12 packManifest over 200 MB throws", (() => { try { logic.packManifest([{ name: "big.mp4", size: 201 * 1024 * 1024 }], opts); return false; } catch (e) { return /200 MB/.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("file-format-guide-finder"); check("b12 lookupFormat pdf name exact", logic.lookupFormat("pdf").name === "Portable Document Format", logic.lookupFormat("pdf").name); check("b12 lookupFormat docx name exact", logic.lookupFormat("docx").name === "Microsoft Word document", logic.lookupFormat("docx").name); check("b12 lookupFormat case + dot insensitive + callable", logic.lookupFormat(".PDF").ext === "pdf" && logic("Csv").name === "Comma-Separated Values file" && logic.lookupFormat("zip").ext === "zip"); check("b12 lookupFormat unknown throws", (() => { try { logic.lookupFormat("exe"); return false; } catch (e) { return /not covered/.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("document-word-goal-tracker"); const r = logic.wordGoal({ currentWords: 2500, targetWords: 5000, daysLeft: 5, wordsToday: 250 }); check("b12 wordGoal known answer", r.remaining === 2500 && r.percentComplete === 50 && r.perDayNeeded === 500 && r.todayProgressPercent === 50, JSON.stringify(r)); check("b12 wordGoal callable + finished goal", logic({ currentWords: 2500, targetWords: 5000, daysLeft: 5, wordsToday: 250 }).remaining === 2500 && logic.wordGoal({ currentWords: 5000, targetWords: 5000, daysLeft: 3, wordsToday: 0 }).remaining === 0); check("b12 wordGoal bad target throws", (() => { try { logic.wordGoal({ currentWords: 0, targetWords: 0, daysLeft: 5, wordsToday: 0 }); return false; } catch (e) { return /target word count/.test(e.message); } })() && (() => { try { logic.wordGoal({ currentWords: 0, targetWords: 100, daysLeft: 0, wordsToday: 0 }); return false; } catch (e) { return /at least 1 day/.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("viva-file-contents-maker"); const exps = ["To verify the laws of reflection of light", "To find the focal length of a convex lens"]; const full = logic.buildVivaContents({ subject: "Physics", experiments: exps, certificate: true, acknowledgement: true }); check("b12 buildVivaContents title + numbered lines exact", full.split("\n")[0] === "Viva File Contents \u2014 Physics" && full.includes("1. To verify the laws of reflection of light") && full.includes("2. To find the focal length of a convex lens"), full); check("b12 buildVivaContents sections + callable", full.includes("Certificate") && full.includes("Acknowledgement") && full.includes("Observation tables") && full.includes("Result & conclusion") && logic({ subject: "Physics", experiments: exps, certificate: true, acknowledgement: true }) === full); check("b12 buildVivaContents certificate false omits Certificate line", (() => { const noCert = logic.buildVivaContents({ subject: "Physics", experiments: exps, certificate: false, acknowledgement: false }); return !/Certificate/.test(noCert) && !/Acknowledgement/.test(noCert) && noCert.includes("Index"); })()); close(); }
{ const { logic, close } = await logicOf("marks-calculator-from-table"); const csv = "Roll,Name,Maths,English\n1,Asha,90,80\n2,Ravi,30,90"; const r = logic.calculateMarks(csv, { maxPerSubject: 100, passPercent: 35 }); check("b12 marks Asha totals", r.rows[0].total === 170 && r.rows[0].percent === 85 && r.rows[0].grade === "A" && r.rows[0].result === "Pass", JSON.stringify(r.rows[0])); check("b12 marks Ravi fails one subject", r.rows[1].total === 120 && r.rows[1].percent === 60 && r.rows[1].grade === "B" && r.rows[1].result === "Fail", JSON.stringify(r.rows[1])); check("b12 marks callable uses defaults", logic(csv).rows[0].total === 170 && logic(csv).rows[1].result === "Fail"); check("b12 marks maxTotal + classAverage", r.rows[0].maxTotal === 200 && r.classAverage === 72.5, JSON.stringify({ maxTotal: r.rows[0].maxTotal, classAverage: r.classAverage })); check("b12 marks csv output", r.csv === "Roll,Name,Maths,English,Total,Percentage,Grade,Result\n1,Asha,90,80,170,85,A,Pass\n2,Ravi,30,90,120,60,B,Fail", r.csv); check("b12 marks scores kept", JSON.stringify(r.rows[0].scores) === "[90,80]" && r.rows[0].roll === "1" && r.rows[0].name === "Asha"); check("b12 marks non-numeric names student+subject", (function () { try { logic.calculateMarks("Roll,Name,Maths,English\n1,Asha,abc,80"); return false; } catch (e) { return /Asha/.test(e.message) && /Maths/.test(e.message); } })()); check("b12 marks out-of-range names student+subject", (function () { try { logic.calculateMarks("Roll,Name,Maths,English\n1,Asha,120,80", { maxPerSubject: 100 }); return false; } catch (e) { return /Asha/.test(e.message) && /Maths/.test(e.message); } })()); check("b12 marks grade scale edges", logic.gradeFor(90) === "A+" && logic.gradeFor(80) === "A" && logic.gradeFor(70) === "B+" && logic.gradeFor(60) === "B" && logic.gradeFor(50) === "C" && logic.gradeFor(40) === "D" && logic.gradeFor(39) === "F"); close(); }
{ const { logic, close } = await logicOf("grade-point-average-from-table"); const csv = "Course,Credits,Grade\nMaths,4,O\nPhysics,3,A\nEnglish,2,B+"; const r = logic.calculateGPA(csv); check("b12 gpa known answer", r.qualityPoints === 78 && r.totalCredits === 9 && r.gpa === 8.67, JSON.stringify(r)); check("b12 gpa callable", logic(csv).gpa === 8.67 && logic(csv).qualityPoints === 78); check("b12 gpa row quality points", r.rows[0].qualityPoints === 40 && r.rows[1].qualityPoints === 24 && r.rows[2].qualityPoints === 14 && r.rows[0].gradePoint === 10 && r.rows[2].gradePoint === 7, JSON.stringify(r.rows)); check("b12 gpa csv output", r.csv === "Course,Credits,Grade,Grade Point,Quality Points\nMaths,4,O,10,40\nPhysics,3,A,8,24\nEnglish,2,B+,7,14", r.csv); check("b12 gpa unknown grade throws", (function () { try { logic.calculateGPA("Course,Credits,Grade\nMaths,4,E"); return false; } catch (e) { return /Unknown grade/.test(e.message) && /Maths/.test(e.message); } })()); check("b12 gpa F counts credits", (function () { const f = logic.calculateGPA("Course,Credits,Grade\nMaths,4,F\nPhysics,4,O"); return f.totalCredits === 8 && f.qualityPoints === 40 && f.gpa === 5; })()); check("b12 gpa lowercase grade accepted", logic.calculateGPA("Course,Credits,Grade\nMaths,4,o").gpa === 10); close(); }
{ const { logic, close } = await logicOf("table-transpose-tool"); check("b12 transpose basic", logic.transposeTable("a,b\n1,2\n3,4") === "a,1,3\nb,2,4", logic.transposeTable("a,b\n1,2\n3,4")); check("b12 transpose callable", logic("a,b\n1,2\n3,4") === "a,1,3\nb,2,4"); check("b12 transpose quoted comma round-trips", logic.transposeTable('"x,y",2\n3,4') === '"x,y",3\n2,4', logic.transposeTable('"x,y",2\n3,4')); check("b12 transpose tab auto-detect", logic.transposeTable("a\tb\n1\t2") === "a,1\nb,2", logic.transposeTable("a\tb\n1\t2")); check("b12 transpose semicolon auto-detect", logic.transposeTable("a;b\n1;2") === "a,1\nb,2"); check("b12 transpose ragged throws", (function () { try { logic.transposeTable("a,b\n1,2,3"); return false; } catch (e) { return /Row 2/.test(e.message); } })()); close(); }
{ const { logic, close } = await logicOf("simple-interest-table-generator"); const r = logic.interestTable({ principal: 10000, rate: 10, years: 2 }); check("b12 interest year 1", r.rows[0].year === 1 && r.rows[0].opening === 10000 && r.rows[0].interest === 1000 && r.rows[0].closing === 11000, JSON.stringify(r.rows[0])); check("b12 interest year 2 same interest", r.rows[1].year === 2 && r.rows[1].opening === 11000 && r.rows[1].interest === 1000 && r.rows[1].closing === 12000, JSON.stringify(r.rows[1])); check("b12 interest total + callable", r.totalInterest === 2000 && logic({ principal: 10000, rate: 10, years: 2 }).totalInterest === 2000); check("b12 interest csv output", r.csv === "Year,Opening,Interest,Closing\n1,10000,1000,11000\n2,11000,1000,12000", r.csv); check("b12 interest zero rate flat", logic.interestTable({ principal: 5000, rate: 0, years: 3 }).rows[2].closing === 5000 && logic.interestTable({ principal: 5000, rate: 0, years: 3 }).totalInterest === 0); check("b12 interest years range throws", (function () { try { logic.interestTable({ principal: 10000, rate: 10, years: 0 }); return false; } catch (e) { return true; } })() && (function () { try { logic.interestTable({ principal: 10000, rate: 10, years: 51 }); return false; } catch (e) { return true; } })()); check("b12 interest principal + rate validation", (function () { try { logic.interestTable({ principal: 0, rate: 10, years: 2 }); return false; } catch (e) { return true; } })() && (function () { try { logic.interestTable({ principal: 10000, rate: -1, years: 2 }); return false; } catch (e) { return true; } })()); close(); }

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
