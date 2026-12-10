// Audit fixes (Builder D, Developer slice) — standalone known-answer tests.
// Run: node tests/audit-fixes-d.mjs   (exit 0 = all pass)
// Loads js/core.js + the developer modules (including tools-batch2.js, whose
// broken versions the audit-fix overrides in tools-b9-codeutils.js replace)
// into a jsdom window using the same stub pattern as tests/smoke.mjs.
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { webcrypto } from "node:crypto";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0, failed = 0; const failures = [];
function check(name, cond, extra) { if (cond) passed++; else { failed++; failures.push(name + (extra ? " — " + extra : "")); } }
function throws(name, fn, re) { try { fn(); check(name, false, "did not throw"); } catch (e) { check(name, !re || re.test(e.message), e.message); } }

const dom = new JSDOM("<!DOCTYPE html><html><body></body></html>", { runScripts: "dangerously", url: "http://localhost/", pretendToBeVisual: true });
const window = dom.window;
Object.defineProperty(window, "crypto", { value: webcrypto });
window.URL.createObjectURL = () => "blob:stub"; window.URL.revokeObjectURL = () => {};
window.navigator.clipboard = { writeText: () => Promise.resolve() };
window.setImmediate = (fn, ...a) => setTimeout(() => fn(...a), 0); window.clearImmediate = id => clearTimeout(id);
if (typeof window.structuredClone !== "function") window.structuredClone = v => structuredClone(v);
const fakeCtx = new Proxy({}, { get(t, p) { if (p === "measureText") return () => ({ width: 42 }); if (p === "canvas") return null; return t[p] !== undefined ? t[p] : (() => {}); }, set(t, p, v) { t[p] = v; return true; } });
window.HTMLCanvasElement.prototype.getContext = () => fakeCtx;
window.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new window.Blob(["png"], { type: "image/png" })); };
window.HTMLCanvasElement.prototype.toDataURL = () => "data:image/png;base64,AA==";

for (const f of ["js/core.js", "js/tools-dev.js", "js/tools-batch2.js", "js/tools-b3-dev.js", "js/tools-b5-dev.js",
  "js/tools-b9-numbers.js", "js/tools-b9-dsa.js", "js/tools-b9-web.js", "js/tools-b9-nets.js", "js/tools-b9-codeutils.js", "js/tools-b15-web.js"]) {
  window.eval(await readFile(join(ROOT, f), "utf8"));
}
const TK = window.TK;
const L = id => TK.tools[id] && TK.tools[id].logic;

// ── P0: sql-formatter — literals/comments untouched ──
{ const f = L("sql-formatter");
  check("sql literal 'a, from b' unchanged", f("select * from t where note = 'a, from b'").includes("'a, from b'"), f("select * from t where note = 'a, from b'"));
  check("sql format still breaks clauses", f("select id from users").includes("\nFROM"));
  check("sql minify keeps '--' inside a literal", f.minify("select 'a--b' -- real comment\nfrom t").includes("'a--b'") && !f.minify("select 'a--b' -- real comment\nfrom t").includes("real comment"), f.minify("select 'a--b' -- real comment\nfrom t"));
}
// ── P0: css — strings protected ──
{ const m = L("css-minifier-formatter");
  check("css minify protects string", m('a::after{content:" } ; "}').includes('content:" } ; "'), m('a::after{content:" } ; "}'));
  check("css format protects string", m.format('a::after{content:" } ; "}').includes('" } ; "'), m.format('a::after{content:" } ; "}'));
  check("css minify basic", m("a { color: red; }") === "a{color:red}", m("a { color: red; }"));
}
// ── P0: html-minifier — <pre> and attributes protected ──
{ const h = L("html-minifier");
  check("html pre preserved", h("<pre>line1\n  indented   spaces</pre>").includes("line1\n  indented   spaces"), h("<pre>line1\n  indented   spaces</pre>"));
  check("html attribute spaces preserved", h('<p title="a  b">x</p>').includes('title="a  b"'), h('<p title="a  b">x</p>'));
  check("html inter-tag collapse", h("<p>hi</p>   <p>yo</p>") === "<p>hi</p><p>yo</p>", h("<p>hi</p>   <p>yo</p>"));
}
// ── P0: base-converter — BigInt, validation, fractions ──
{ const b = L("base-converter");
  check("base BigInt precision", b("9007199254740993", 10, 16) === "20000000000001", b("9007199254740993", 10, 16));
  check("base smoke dec->hex", b("255", 10, 16) === "FF" && b("11111111", 2, 10) === "255");
  throws("base invalid digit rejected", () => b("128", 2, 10), /Invalid digit/);
  throws("base fraction refused loudly", () => b("10.5", 10, 2), /Fractions are not supported/);
}
// ── P0: xml-formatter — CDATA opaque, mixed content not reflowed ──
{ const x = L("xml-formatter");
  const out = x('<root a="1"><!-- hi --><br/><![CDATA[x < y]]><kid>t</kid></root>');
  check("xml CDATA unchanged", out.includes("<![CDATA[x < y]]>"), out);
  check("xml simple nesting", x("<root><item>1</item></root>").includes("<item>1</item>"));
  const mixed = x("<p>Hello <b>world</b> again</p>");
  check("xml mixed content inline", mixed === "<p>Hello <b>world</b> again</p>", mixed);
}
// ── P0: json-to-sql-insert ──
{ const s = L("json-to-sql-insert");
  const out = s('[{"a":null,"b":true,"c":{"x":1}}]', "users");
  check("sql no [object Object]", !out.includes("[object Object]") && out.includes("NULL"), out);
  check("sql nested object JSON-encoded", out.includes('{"x":1}'), out);
  const het = s('[{"a":1},{"a":2,"b":3}]', "users");
  check("sql union columns + NULL fill", het.includes("(a, b)") && het.includes("(1, NULL)"), het);
  throws("sql bad table name rejected", () => s('[{"a":1}]', "users; DROP TABLE x"), /plain identifier/);
  check("sql smoke", s('[{"id":1,"name":"Asha"}]', "users") === "INSERT INTO users (id, name) VALUES (1, 'Asha');");
}
// ── P0: sql-insert-generator keeps leading zeros ──
{ const g = L("sql-insert-generator");
  check("sql-insert 007 stays text", g("users", ["code"], [["007"]]).includes("'007'"), g("users", ["code"], [["007"]]));
}
// ── P0: cron-explainer ──
{ const c = L("cron-explainer");
  check("cron DOM+DOW next non-empty", c("0 0 1 * 1").next.length === 5, JSON.stringify(c("0 0 1 * 1")));
  check("cron step-range next non-empty", c("2-10/3 * * * *").next.length === 5);
  check("cron names JAN/MON", c("0 0 * JAN MON").next.length === 5);
  check("cron smoke */15 9-17 * * 1-5", c("*/15 9-17 * * 1-5").next.length === 5 && c("*/15 9-17 * * 1-5").summary.includes("every 15"));
  throws("cron invalid 99 rejected", () => c("99 25 32 13 8"), /minute/);
  throws("cron bad name rejected", () => c("0 0 * FOO *"), /month/);
}
// ── P0: bit-shift — no minus in bit strings ──
{ const bs = L("bit-shift-calculator");
  const r = bs(1, 31, "left", 32);
  check("bitshift 1<<31 bits clean", r.afterBits === "10000000000000000000000000000000", r.afterBits);
  check("bitshift signed interpretation separate", r.decResult === -2147483648, String(r.decResult));
}
// ── P0: bitwise refuses wide operands ──
{ const bw = L("bitwise-operation-calculator");
  throws("bitwise wide operand refused", () => bw(4294967295, 255, "AND", 8), /does not fit/);
  check("bitwise normal", bw(12, 10, "AND", 8).result === "00001000", bw(12, 10, "AND", 8).result);
}
// ── P0: git-command-generator — real escaping ──
{ const g = L("git-command-generator");
  throws("git branch injection rejected", () => g("create-branch", { branch: "my branch; rm -rf /" }), /not a safe\/valid branch/);
  const c = g("commit", { message: 'fix "x" $HOME `rm`' });
  check("git commit single-quoted, $ and backticks inert", c.command === "git commit -m 'fix \"x\" $HOME `rm`'", c.command);
  const c2 = g("commit", { message: "it's broken" });
  check("git commit embedded quote escaped", c2.command.includes("'\\''"), c2.command);
}
// ── P0: json-to-typescript ──
{ const ts = L("json-to-typescript");
  const out = ts('{"a":{"x":1},"b":[1,"s"],"c":null}');
  check("ts nested interface", out.includes("interface RootA") && out.includes("x: number"), out);
  check("ts mixed array union", out.includes("(number | string)[]"), out);
  check("ts null type", out.includes("c: null"), out);
  check("ts smoke", ts('{"name":"Asha","age":31}').includes("name: string;") && ts('{"name":"Asha","age":31}').includes("age: number;"));
}
// ── P0: tailwind 500 = base ──
{ const tw = L("tailwind-color-scale");
  check("tailwind grey 500 is base", tw.scale("#808080")[500] === "#808080", tw.scale("#808080")[500]);
  check("tailwind grey scale stays grey", /^#[0-9A-F]{2}([0-9A-F]{2})\1$/i.test(tw.scale("#808080")[600]) || tw.scale("#808080")[600].slice(1, 3) === tw.scale("#808080")[600].slice(3, 5), tw.scale("#808080")[600]);
  check("tailwind smoke", !!tw.scale("#0EA5E9")[50] && tw.scale("#0EA5E9").base === "#0EA5E9");
}
// ── P0: ai-token-counter CJK + range ──
{ const ai = L("ai-token-counter");
  const e = ai.estimate("你好世界这是一个测试句子", "gpt");
  check("token CJK ~1/char", e.tokens >= 10 && e.tokens <= 16, String(e.tokens));
  check("token range labelled", typeof e.range === "string" && e.low < e.tokens && e.high > e.tokens, JSON.stringify(e));
  check("token smoke english >0", ai.estimate("Hello world, this is a test prompt.", "gpt").tokens > 0);
}
// ── P0: yaml quoting round-trip ──
{ const y = L("yaml-json-converter");
  check("yaml '123' quoted", y({ c: "123" }) === 'c: "123"', y({ c: "123" }));
  check("yaml 'yes' quoted", y({ d: "yes" }) === 'd: "yes"', y({ d: "yes" }));
  check("yaml smoke plain", y({ a: 1, b: "x" }) === "a: 1\nb: x");
  check("yaml round-trip types", y.parse(y({ c: "123", d: "yes" })).c === "123" && y.parse(y({ c: "123", d: "yes" })).d === "yes");
}
// ── P0: keyword density n-gram maths ──
{ const k = L("keyword-density-checker");
  const r = k("cat dog cat bird");
  const two = r.phrases2.find(p => p.phrase === "cat dog");
  check("density bigram 1 of 3 windows = 33.33", two && Math.abs(two.density - 33.33) < 0.01, JSON.stringify(two));
  const one = r.singles.find(p => p.phrase === "cat");
  check("density unigram 2/4 = 50", one && one.density === 50, JSON.stringify(one));
}
// ── P1/P2: json-schema unions + formats ──
{ const sc = JSON.parse(L("json-schema-generator")('{"c":[1,"x"],"e":"a@b.co"}'));
  check("schema mixed array anyOf", !!sc.properties.c.items.anyOf, JSON.stringify(sc));
  check("schema email format", sc.properties.e.format === "email", JSON.stringify(sc.properties.e));
}
// ── P2: json-escape unescape with quotes/newlines ──
{ const je = L("json-escape");
  check("json unescape embedded quotes", je.unescape('say "hi"') === 'say "hi"', je.unescape('say "hi"'));
  check("json unescape newline", je.unescape("a\nb") === "a\nb");
}
// ── P2: json-flatten collision-safe keys ──
{ const fl = L("json-flatten");
  const out = fl({ "a.b": 1, a: { b: 2 } });
  check("flatten dotted keys do not collide", Object.keys(out).length === 2, JSON.stringify(out));
  check("flatten smoke", JSON.stringify(fl({ a: { b: 1 } })) === '{"a.b":1}');
  check("flatten round-trip", JSON.stringify(fl.unflatten(fl({ "a.b": 1 }))) === '{"a.b":1}');
}
// ── P2: base32 validation ──
{ const b32 = L("base32-tool");
  check("base32 RFC vector", b32("foobar", false) === "MZXW6YTBOI======" && b32("MZXW6YTBOI======", true) === "foobar");
  throws("base32 invalid char named", () => b32("MZXW6!@#", true), /Invalid Base32 character '!'/);
}
// ── P2: ascii decode validation ──
{ const ac = L("ascii-code-converter");
  throws("ascii bad token named", () => ac("72 abc", true), /'abc' is not a valid code point/);
  check("ascii smoke", ac("Hi", false) === "72 105");
}
// ── P2: chmod 4-digit + symbolic reverse ──
{ const ch = L("chmod-calculator");
  check("chmod 4755 setuid", ch("4755").symbolic === "rwsr-xr-x" && ch("4755").special.includes("setuid"), JSON.stringify(ch("4755")));
  check("chmod smoke 755", ch("755").symbolic === "rwxr-xr-x" && ch("644").symbolic === "rw-r--r--");
  check("chmod symbolic->octal", ch.fromSymbolic("rwxr-xr-x") === "755" && ch.fromSymbolic("rwsr-xr-x") === "4755");
}
// ── P2: semver strict + compare/satisfies ──
{ const sv = L("semver-tool");
  throws("semver leading zero rejected", () => sv("01.2.3"), /no leading zeros/);
  check("semver compare", sv.compare("1.2.3", "1.10.0") === -1 && sv.compare("2.0.0", "2.0.0") === 0);
  check("semver satisfies ^", sv.satisfies("1.4.2", "^1.2.3") === true && sv.satisfies("2.0.0", "^1.2.3") === false);
  check("semver smoke parse", sv("1.2.3-beta.1+build").prerelease === "beta.1");
}
// ── P2: url-parser duplicates + userinfo ──
{ const up = L("url-parser");
  const r = up("https://user@ex.com/p?a=1&a=2");
  check("url duplicate params kept", Array.isArray(r.query.a) && r.query.a.length === 2, JSON.stringify(r.query));
  check("url username reported", r.username === "user", JSON.stringify(r));
}
// ── P2: url-cleaner modern trackers ──
{ const uc = L("url-cleaner");
  check("url cleaner ttclid stripped", !uc("https://x.com/?ttclid=1&id=7").includes("ttclid") && uc("https://x.com/?ttclid=1&id=7").includes("id=7"));
  check("url cleaner smoke", uc("https://example.com/?utm_source=x&id=7") === "https://example.com/?id=7");
}
// ── P2: query-string build keeps duplicates ──
{ const q = L("query-string-tools");
  check("query build append duplicates", q.build("a=1\na=2") === "?a=1&a=2", q.build("a=1\na=2"));
}
// ── P2: gitignore Rust + breadth ──
{ const gi = L("gitignore-generator");
  check("gitignore rust does not ignore Cargo.lock", !/^Cargo\.lock$/m.test(gi(["Rust"])), gi(["Rust"]));
  check("gitignore 20+ templates", Object.keys(gi.templates).length >= 20, String(Object.keys(gi.templates).length));
}
// ── P2: references expanded ──
{ const hs = L("http-status-reference");
  check("http status 60+ codes", hs.codes.length >= 60, String(hs.codes.length));
  check("http status has 308/418/451", [308, 418, 451, 501].every(c => hs.find(String(c)).length === 1));
  const mt = L("mime-type-lookup");
  check("mime filename input", mt("photo.JPG") === "jpg → image/jpeg", mt("photo.JPG"));
  check("mime 100+ types", Object.keys(mt.types).length >= 100, String(Object.keys(mt.types).length));
  const hh = L("http-headers-reference");
  check("http headers 60+", hh.headers.length >= 60, String(hh.headers.length));
  const gc = L("git-command-reference");
  check("git commands 60+", gc.commands.length >= 60, String(gc.commands.length));
}
// ── P2: b3 owned tools ──
{ const oc = L("text-octal-converter");
  throws("octal >255 rejected", () => oc.octalToText("777"), /larger than one byte/);
  check("octal smoke", oc.octalToText(oc.textToOctal("Hi")) === "Hi" && oc.textToOctal("A") === "101");
}
{ const ip = L("ip-address-converter");
  throws("ip fromInteger(-1) rejected", () => ip.fromInteger(-1), /between 0 and 4294967295/);
  check("ip smoke", ip.convert("192.168.1.1").integer === 3232235777 && ip.fromInteger(3232235777) === "192.168.1.1");
}
{ const v6 = L("ipv6-calculator-tool");
  check("ipv6 v4-mapped expands", v6.expand("::ffff:192.168.1.1") === "0000:0000:0000:0000:0000:ffff:c0a8:0101", v6.expand("::ffff:192.168.1.1"));
  check("ipv6 smoke", v6.expand("2001:db8::1") === "2001:0db8:0000:0000:0000:0000:0000:0001" && v6.info("::1").type === "Loopback");
}
{ const ua = L("user-agent-inspector");
  const r = ua("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15");
  check("ua safari engine is WebKit only", r.engine === "WebKit", r.engine);
}
{ const ev = L("env-validator-tool");
  const r = ev.parse('A="x # not comment"\nA=2\n');
  check("env quotes stripped", r.entries.A === "2" && ev.parse('A="x # not comment"').entries.A === "x # not comment", JSON.stringify(r.entries));
  check("env unique vs duplicate counts", r.uniqueKeys.length === 1 && r.duplicateCount === 1, JSON.stringify(r));
}
{ const cc = L("conventional-commit-builder");
  throws("commit empty description blocked", () => cc({ type: "feat", scope: "", description: "" }), /description is required/);
  check("commit smoke", cc({ type: "feat", scope: "auth", description: "add login" }) === "feat(auth): add login");
}
{ const gh = L("github-url-parser");
  const r = gh("https://github.com/facebook/react/releases/tag/v1.0");
  check("github releases page type", r.page === "releases", JSON.stringify(r));
  check("github smoke blob", gh("https://github.com/facebook/react/blob/main/README.md").branch === "main");
}
{ const rb = L("robots-txt-generator");
  check("robots sitemap line", rb({ Googlebot: true }, [], "https://x.com/sitemap.xml").includes("Sitemap: https://x.com/sitemap.xml"));
}
{ const jl = L("jsonld-generator");
  const art = jl("Article", { headline: "H", url: "https://x.com/p" });
  check("jsonld article mainEntityOfPage", !!art.mainEntityOfPage, JSON.stringify(art));
  const faq = jl("FAQPage", { questions: [{ q: "Q1", a: "A1" }, { q: "Q2", a: "A2" }] });
  check("jsonld faq multiple", Array.isArray(faq.mainEntity) && faq.mainEntity.length === 2, JSON.stringify(faq));
}
{ const mp = L("meta-tag-previewer");
  check("meta no empty og:image", !mp({ title: "T", description: "D", url: "https://x.com", image: "" }).includes("og:image"), mp({ title: "T", description: "D", url: "https://x.com", image: "" }));
}
{ const sx = L("svg-to-jsx-converter");
  check("svg style becomes object", sx('<svg style="fill: red; stroke-width: 2"></svg>').includes("style={{fill:"), sx('<svg style="fill: red"></svg>'));
  check("svg smoke camelCase", sx('<svg stroke-width="2" class="i"></svg>').includes("strokeWidth"));
}
{ const mt2 = L("markdown-table-generator");
  check("md table pipe escaped", mt2.fromGrid([["Name"], ["a|b"]]).includes("a\\|b"), mt2.fromGrid([["Name"], ["a|b"]]));
}
{ const gq = L("graphql-formatter");
  const out = gq.format("query{user{id name}}");
  check("graphql one field per line", out.split("\n").some(l => l.trim() === "id") && out.split("\n").some(l => l.trim() === "name"), out);
}
{ const md = L("markdown-editor-tool");
  check("md table renders", md("# H\n\n| A | B |\n| --- | --- |\n| 1 | 2 |").includes("<table>"), md("| A | B |\n| --- | --- |\n| 1 | 2 |"));
  check("md javascript link not linked", !md("[x](javascript:alert(1))").includes('<a href="javascript:'), md("[x](javascript:alert(1))"));
}
{ const vn = L("variable-name-generator");
  check("variable café transliterated", vn("café menu", "camelCase", "variable")[0] === "cafeMenu", JSON.stringify(vn("café menu", "camelCase", "variable")));
}
{ const be = L("boolean-expression-evaluator");
  check("boolean -> supported", be.evalBoolean("A -> B", { A: 1, B: 0 }).result === 0 && be.evalBoolean("A <-> B", { A: 1, B: 1 }).result === 1);
}
{ const st = L("sorting-algorithm-visualiser");
  check("sort merge works", JSON.stringify(st("merge", [5, 2, 4, 1]).steps.slice(-1)[0].array) === "[1,2,4,5]");
  check("sort quick works", JSON.stringify(st("quick", [5, 2, 4, 1]).steps.slice(-1)[0].array) === "[1,2,4,5]");
}
{ const rp = L("regex-patterns-library");
  const v4 = rp.patterns.find(p => p.name === "IPv4 address");
  check("regex IPv4 rejects 999", !(new RegExp(v4.pattern).test("999.999.999.999")) && new RegExp(v4.pattern).test("192.168.0.1"));
}
{ const ht = L("http-tester");
  const req = ht.buildRequest({ method: "GET", url: "https://x.com", headers: "", bearer: "tok123" });
  check("http tester bearer auth", req.options.headers.Authorization === "Bearer tok123", JSON.stringify(req.options.headers));
}
{ const fs2 = L("flowchart-symbol-reference");
  check("flowchart symbols expanded", fs2.length >= 16, String(fs2.length));
}
{ const ts2 = L("unix-timestamp-tool");
  check("unix timestamp ISO accepted by logic", ts2("1970-01-01T00:00:00.000Z").sec === 0, JSON.stringify(ts2("1970-01-01T00:00:00.000Z")));
}

console.log(`audit-fixes-d: ${passed} passed, ${failed} failed`);
failures.forEach(f => console.log("  FAIL " + f));
process.exit(failed ? 1 : 0);
