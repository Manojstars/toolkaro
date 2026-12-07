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
