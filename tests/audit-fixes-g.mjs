// Audit fixes — Builder G (Text + Data + Security + Social + Career).
// Standalone assertions for the Judge G panel fixes. Run:
//   node tests/audit-fixes-g.mjs
// Uses the same jsdom eval pattern as tests/smoke.mjs (not part of it).
import { JSDOM } from "jsdom";
import { webcrypto, createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; }
  else { fail++; console.log("FAIL:", name, extra === undefined ? "" : "→", extra === undefined ? "" : String(extra).slice(0, 300)); }
}
function eq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

async function load(files) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "http://localhost/" });
  const w = dom.window;
  if (!w.crypto?.subtle) Object.defineProperty(w, "crypto", { value: webcrypto });
  w.eval(readFileSync(new URL("../js/core.js", import.meta.url), "utf8"));
  for (const f of files) w.eval(readFileSync(new URL("../js/" + f, import.meta.url), "utf8"));
  return w;
}

/* ── tools-text.js ─────────────────────────────────────────── */
{
  const w = await load(["tools-text.js"]);
  const T = id => w.TK.tools[id].logic;
  const wc = T("word-counter");
  check("word-counter sentences skip abbreviations/decimals", wc("Mr. Smith paid 3.14 dollars. Really? Yes!").sentences === 3, JSON.stringify(wc("Mr. Smith paid 3.14 dollars. Really? Yes!")));
  const flag = wc("🇮🇳 ok");
  check("word-counter chars are graphemes", flag.chars === 4 && flag.codePoints === 5, JSON.stringify(flag));
  check("word-counter reading time not floored", wc("hello").readingMinutes < 1);
  const cc = T("case-converter");
  check("case-converter camel splits boundaries", cc("helloWorld", "snake") === "hello_world" && cc("XMLHttpRequest", "camel") === "xmlHttpRequest");
  check("case-converter title keeps acronyms", cc("NASA launches API", "title") === "NASA Launches API");
  check("case-converter covers upper/lower (removal replacement)", cc("Hello World", "upper") === "HELLO WORLD" && cc("Hello World", "lower") === "hello world");
  check("case-converter new modes", cc("hello world", "constant") === "HELLO_WORLD" && cc("hello world", "dot") === "hello.world" && cc("hello world", "path") === "hello/world");
  check("remove-duplicate-lines survives prototype words", T("remove-duplicate-lines")("constructor\n__proto__\nhasOwnProperty\nconstructor") === "constructor\n__proto__\nhasOwnProperty");
  check("sort-lines natural order", T("sort-lines")("item10\nitem2\nitem1", "az") === "item1\nitem2\nitem10");
  check("slug transliterates", T("slug-generator")("Straße & Øl: C++ Guide!") === "strasse-ol-c-guide");
  check("lorem is canonical text", T("lorem-ipsum")(5, "words") === "Lorem ipsum dolor sit amet");
  check("reverse-text grapheme safe", T("reverse-text")("a🇮🇳b", "chars") === "b🇮🇳a");
}

/* ── tools-batch2.js: text ─────────────────────────────────── */
{
  const w = await load(["tools-text.js", "tools-batch2.js"]);
  const T = id => w.TK.tools[id].logic;
  const B2 = w.TKB2;
  check("word-frequency counts 'constructor' as a plain word", T("word-frequency")("constructor constructor apple").startsWith("constructor: 2"), T("word-frequency")("constructor constructor apple"));
  check("duplicate-word-finder prototype safe", T("duplicate-word-finder")("constructor constructor").includes("constructor"));
  check("extract-urls trims punctuation, keeps balanced parens", T("extract-urls")("See (https://en.wikipedia.org/wiki/X_(disambiguation)).") === "https://en.wikipedia.org/wiki/X_(disambiguation)", T("extract-urls")("See (https://en.wikipedia.org/wiki/X_(disambiguation))."));
  const nums = T("extract-numbers")("on 2026-01-15 from 192.168.0.1 v2.0.1 paid 42 and 3.5");
  check("extract-numbers skips dates/IPs/versions", nums === "42\n3.5", nums);
  check("extract-mentions ignores emails", T("extract-mentions")("mail bob@example.com or ping @alice") === "@alice", T("extract-mentions")("mail bob@example.com or ping @alice"));
  const phones = T("extract-phone-numbers")("order 12345678901234, date 2026-01-15, call 9811122222");
  check("extract-phones validates length", phones === "9811122222", phones);
  check("collapse-spaces handles NBSP", T("remove-extra-spaces")("a\u00A0\u00A0b") === "a b", T("remove-extra-spaces")("a\u00A0\u00A0b"));
  check("remove-line-numbers only removes Add format", B2.F.removeLineNumbers("1. first\n2024. was a year") === "first\n2024. was a year");
  check("smart-quotes straightens quotes only by default", T("smart-quotes-converter")("say \u201Chi\u201D \u2014 ok\u2026") === 'say "hi" \u2014 ok\u2026', T("smart-quotes-converter")("say \u201Chi\u201D \u2014 ok\u2026"));
  check("whitespace visualiser marks CR", B2.F.whitespaceViz("a\r\nb").includes("␍"));
  check("strikethrough grapheme safe, skips spaces", T("strikethrough-text")("a 🇮🇳") === "a\u0336 \u{1F1EE}\u{1F1F3}\u0336", T("strikethrough-text")("a 🇮🇳"));
  check("upside-down flips digits", T("upside-down-text")("25") === "\u025B\u01A7" || T("upside-down-text")("2") === "\u01A7", T("upside-down-text")("25"));
  check("fancy-to-plain full math ranges", T("fancy-text-to-plain")("𝖠𝖡ℂ") === "ABC", T("fancy-text-to-plain")("𝖠𝖡ℂ"));
  check("morse strips accents, marks unknown", T("morse-code")("Héllo", false).indexOf("<?>") < 0 && T("morse-code")("Héllo", false).startsWith(".... ."));
  const md = T("markdown-to-html");
  const html = md("# T\n\n1. one\n2. two\n\n> quote\n\n```\ncode <x>\n```\n\n![alt](i.png)\n\n---\n\n| a | b |\n|---|---|\n| 1 | 2 |");
  check("markdown-to-html full feature matrix", html.includes("<ol>") && html.includes("<blockquote>") && html.includes("<pre><code>") && html.includes('<img src="i.png" alt="alt">') && html.includes("<hr>") && html.includes("<td>1</td>"), html);
  check("markdown-to-html escapes href quotes", !md('[x](a"b)').includes('href="a"b"'));
  check("html-to-markdown decodes entities + fences", T("html-to-markdown")("<p>Fish &amp; Chips</p><pre>x &lt; y</pre>").includes("Fish & Chips") && T("html-to-markdown")("<pre>x</pre>").includes("```"));
  check("title-case AP minor words", T("title-case-converter")("the lord of the rings") === "The Lord of the Rings");
  check("sentence-case keeps acronyms", T("sentence-case-converter")("nasa launched it. the API works") === "Nasa launched it. The API works");
  check("character units: grapheme vs code point vs byte", w.TKB2X.graphemes("🇮🇳").length === 1 && Array.from("🇮🇳").length === 2 && new TextEncoder().encode("🇮🇳").length === 8);
  check("sentence-counter shared splitter", w.TK.tools["word-counter"].logic.splitSentences("Dr. No paid 2.5 coins. Really?").length === 2);
  check("repeat-text logic repeats", B2.F.repeatText("ha", 3) === "ha\nha\nha");
  check("remove-line-numbers strips a full Add sequence", B2.F.removeLineNumbers("1. a\n2. b\n3. c") === "a\nb\nc");
  check("text-diff basic output", T("text-diff")("a\nb", "a\nc") === "  a\n- b\n+ c");
}

/* ── tools-batch2.js: data ─────────────────────────────────── */
{
  const w = await load(["tools-batch2.js", "tools-dev.js"]);
  const T = id => w.TK.tools[id].logic;
  const D = w.TKB2.D;
  // csv-delimiter-converter: quoted field survives a full round trip
  const semi = 'h1;h2\n"a;b";c';
  const comma = D.csvConvert(semi, ";", ",");
  const parsed = JSON.parse(w.TK.tools["csv-to-json"].logic(comma));
  check("csv-delimiter keeps quoted semicolons", parsed[0].h1 === "a;b" && parsed[0].h2 === "c", comma);
  check("csv-delimiter round-trips back", D.csvConvert(comma, ",", ";") === semi, comma);
  check("duplicate-row-finder prototype safe", T("duplicate-row-finder")("constructor\na\nb").out === "constructor\na\nb");
  check("csv-stats ignores whitespace-only cells", T("csv-analyzer")("n\n5\n \n5").includes("count 2") && T("csv-analyzer")("n\n5\n \n5").includes("mean 5"), T("csv-analyzer")("n\n5\n \n5"));
  check("sample std dev undefined for n=1", D.stats([7]).sampleStdDev === null && D.stats([2, 4]).sampleStdDev > 0);
}

/* ── tools-dev.js ──────────────────────────────────────────── */
{
  const w = await load(["tools-dev.js"]);
  const T = id => w.TK.tools[id].logic;
  const rows = JSON.parse(T("csv-to-json")("name,code,code\nAsha,007,x"));
  check("csv-to-json: BOM-safe, 007 stays string, dup headers kept", rows[0].name === "Asha" && rows[0].code === "007" && rows[0].code_2 === "x", JSON.stringify(rows));
  check("csv-to-json numbers still convert", JSON.parse(T("csv-to-json")("age\n31"))[0].age === 31);
  check("json-to-csv quotes comma keys", T("json-to-csv")(JSON.stringify([{ "a,b": 1 }])).startsWith('"a,b"'));
  check("csv-to-html thead/tbody + ragged pad", T("csv-to-html")("a,b\n1").includes("<thead>") && T("csv-to-html")("a,b\n1").includes("<td></td>"));
}

/* ── tools-batch2.js: security ─────────────────────────────── */
{
  const w = await load(["tools-batch2.js"]);
  const T = id => w.TK.tools[id].logic;
  const SEC = w.TKB2.SEC;
  check("passphrase wordlist is real and honestly sized", SEC.wordlistSize() >= 1900 && Math.log2(SEC.wordlistSize()) >= 10.9, SEC.wordlistSize() + " words, " + Math.log2(SEC.wordlistSize()).toFixed(2) + " bits/word");
  check("passphrase stated entropy matches wordlist", Math.abs(SEC.passphraseEntropy(6) - 6 * Math.log2(SEC.wordlistSize())) < 0.15, String(SEC.passphraseEntropy(6)));
  check("passphrase generator returns requested word count", SEC.passphrase(6).split("-").length === 6 && T("passphrase-generator") === null || SEC.passphrase(6).split("-").length === 6);
  check("totp RFC 6238 SHA-1 vector", (await SEC.totp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59000, { digits: 8 })) === "94287082" && (await SEC.totp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59000)) === "287082");
  const t256 = await SEC.totp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59000, { digits: 8, algorithm: "SHA-256" });
  const keyBytes = Buffer.from("12345678901234567890"); // the base32 secret decodes to these 20 bytes
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(1n); // t=59s, period 30 -> counter 1
  const mac = createHmac("sha256", keyBytes).update(msg).digest();
  const off = mac[mac.length - 1] & 0xf;
  const expect256 = String(((mac[off] & 0x7f) << 24 | mac[off + 1] << 16 | mac[off + 2] << 8 | mac[off + 3]) % 100000000).padStart(8, "0");
  check("totp SHA-256 matches node:crypto ground truth", t256 === expect256, t256 + " vs " + expect256);
  const probe = "Mail asha@example.com, PAN ABCDE1234F, IFSC SBIN0123456, card 4111111111111111, order 1234567812345678, Aadhaar 2345 6789 0123, call 9811122222";
  const red = w.TKB2.redact(probe);
  check("redactor masks PAN", red.text.includes("[PAN]") && !red.text.includes("ABCDE1234F"), red.text);
  check("redactor labels Aadhaar correctly", red.text.includes("[AADHAAR]"), red.text);
  check("redactor only labels Luhn-valid cards", red.text.includes("[CARD]") && red.text.includes("1234567812345678"), red.text);
  check("redactor counts types", red.counts.PAN === 1 && red.counts.CARD === 1 && red.counts.AADHAAR === 1, JSON.stringify(red.counts));
  check("random-string charsets exported", typeof SEC.charsets === "object" && SEC.charsets.hex.includes("0123456789abcdef"));
}

/* ── tools-batch2.js: social + career ──────────────────────── */
{
  const w = await load(["tools-batch2.js"]);
  const T = id => w.TK.tools[id].logic;
  const SOC = w.TKB2.SOC, CAR = w.TKB2.CAR;
  check("hashtags keep combining marks", T("hashtag-formatter")("हिंदी").includes("हिंदी"), T("hashtag-formatter")("हिंदी"));
  check("hashtags camelise on separators", T("hashtag-formatter")("well-known").includes("#wellKnown"), T("hashtag-formatter")("well-known"));
  check("hashtags never bare #", !/(^|\s)#(\s|$)/.test(T("hashtag-formatter")("!!! ok")));
  const posts = SOC.threadSplit("x".repeat(300)).split("\n\n");
  check("thread-splitter hard-splits long words within limit", posts.length >= 2 && posts.every(p => w.TKB2X.xWeightedLength(p) <= 280), JSON.stringify(posts.map(p => p.length)));
  const cjk = SOC.threadSplit("漢".repeat(200)).split("\n\n");
  check("thread-splitter weighs CJK double", cjk.length === 2 && cjk.every(p => w.TKB2X.xWeightedLength(p) <= 280), JSON.stringify(cjk.map(p => p.length)));
  check("x weighted length: URL counts 23, CJK counts 2", w.TKB2X.xWeightedLength("see https://example.com/anything") === 27 && w.TKB2X.xWeightedLength("漢") === 2);
  const weak = CAR.bulletScore("Handled calls and filled forms daily in 2023");
  check("bullet scorer: no verb credit for handled/filled, year is not a metric", weak.includes("Score: 20/100") && weak.includes("weak bullet"), weak);
  check("bullet scorer: real metric bullet scores 100", CAR.bulletScore("Built dashboards and increased sales by 30% for the team").includes("Score: 100/100"), CAR.bulletScore("Built dashboards and increased sales by 30% for the team"));
}

/* ── tools-misc.js ─────────────────────────────────────────── */
{
  const w = await load(["tools-misc.js"]);
  const T = id => w.TK.tools[id].logic;
  const gen = T("password-generator");
  let misses = 0;
  for (let i = 0; i < 300; i++) {
    const pw = gen(4, { lower: true, upper: true, digits: true, symbols: true });
    if (!(/[a-z]/.test(pw) && /[A-Z]/.test(pw) && /\d/.test(pw) && /[^A-Za-z0-9]/.test(pw))) misses++;
  }
  check("password-generator guarantees every selected class", misses === 0, misses + " misses");
  const st = T("password-strength");
  check("strength: aaaaaaaaaaaa is Very weak", st("aaaaaaaaaaaa").label === "Very weak" && st("aaaaaaaaaaaa").entropy <= 10, JSON.stringify(st("aaaaaaaaaaaa")));
  check("strength: Password1! is Very weak", st("Password1!").label === "Very weak", JSON.stringify(st("Password1!")));
  check("strength: crack time names the scenario", st("Password1!").scenario.includes("offline"));
  check("strength: strong password still Excellent", st("X9$kQ!mZ2#pL8&vR4@").label === "Excellent");
  const ats = T("ats-checker");
  const stuffed = ats("python python python python python python python python", "python sql kubernetes docker");
  check("ats: stuffed gibberish is capped", stuffed.score <= 30, JSON.stringify(stuffed));
  const honest = ats("Built dashboards in Python and SQL. Led a team.", "Looking for Python, SQL, Kubernetes and Docker experience. Python required.");
  check("ats: boilerplate not a missing keyword", !honest.missing.includes("looking") && honest.matched.includes("python"), JSON.stringify(honest));
  const noPhrase = ats("I maintain machine tools and study learning curves daily at work here", "machine learning engineer");
  check("ats: phrases need a real phrase match", !noPhrase.matched.includes("machine learning"), JSON.stringify(noPhrase));
  const crypt = T("file-encryption");
  check("file-encryption uses 600k iterations", crypt.iterations === 600000);
  const data = new TextEncoder().encode("secret payload ✓");
  const encBuf = await crypt.encrypt(data.buffer, "Correct-Horse-9!");
  const magic = String.fromCharCode(...new Uint8Array(encBuf).slice(0, 4));
  check("file-encryption writes TKL2 header", magic === "TKL2", magic);
  check("file-encryption round-trip at 600k", new TextDecoder().decode(new Uint8Array(await crypt.decrypt(encBuf, "Correct-Horse-9!"))) === "secret payload ✓");
  const corrupt = new Uint8Array(encBuf).slice(); corrupt[3] = 0x39;
  let magicThrew = false;
  try { await crypt.decrypt(corrupt.buffer, "Correct-Horse-9!"); } catch { magicThrew = true; }
  check("file-encryption checks all 4 magic bytes", magicThrew);
  // hand-built legacy file (TKL1, 150,000 iterations) must still decrypt
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const base = await webcrypto.subtle.importKey("raw", new TextEncoder().encode("legacy-pw-9"), "PBKDF2", false, ["deriveKey"]);
  const key = await webcrypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 150000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = await webcrypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode("old secret"));
  const legacy = new Uint8Array(4 + 16 + 12 + ct.byteLength);
  legacy.set(new TextEncoder().encode("TKL1"), 0); legacy.set(salt, 4); legacy.set(iv, 20); legacy.set(new Uint8Array(ct), 32);
  check("file-encryption decrypts legacy 150k files", new TextDecoder().decode(new Uint8Array(await crypt.decrypt(legacy.buffer, "legacy-pw-9"))) === "old secret");
}

/* ── tools-b3-data.js ──────────────────────────────────────── */
{
  const w = await load(["tools-b3-data.js"]);
  const T = id => w.TK.tools[id].logic;
  check("csv-studio parses BOM", eq(T("csv-studio").parse("\ufeffa,b\n1,2"), [["a", "b"], ["1", "2"]]));
  check("text-cleaner dedupe prototype safe", T("text-cleaner")("constructor\na\nconstructor", { duplicateLines: true }) === "constructor\na");
  check("markdown-toc GitHub slugs + dup suffixes", T("markdown-toc-generator")("## Setup\n## Setup\n## my_heading").includes("(#setup-1)") && T("markdown-toc-generator")("## my_heading").includes("(#my_heading)"));
  const links = T("markdown-link-extractor")("![img](a.png) [a](https://x.com) [b][r]\n\n[r]: https://y.com");
  check("markdown-link-extractor skips images, resolves refs", links.length === 2 && links[1].url === "https://y.com", JSON.stringify(links));
  check("column-splitter pads ragged rows", T("column-splitter")("id,name\n1,Asha Rao\n2,Madonna", 1, " ") === "id,name,\n1,Asha,Rao\n2,Madonna,");
  check("column-merger keeps position", T("column-merger")("a,b,c,d\n1,2,3,4", [2, 3], "-") === "a,b,c-d\n1,2,3-4");
  check("sort-filter natural text sort", T("sort-filter-data").sort("item\nitem10\nitem2\nitem1", 0, "asc") === "item\nitem1\nitem2\nitem10");
  check("sort-filter '10px' is not numeric", T("sort-filter-data").sort("v\n10px\n9\n2", 0, "asc") === "v\n2\n9\n10px");
  const val = T("csv-validator")('a,b\n"x,y\n1,2');
  check("csv-validator names the unterminated-quote row", val.valid === false && val.errors.some(e => e.row === 2 && /[Uu]nterminated/.test(e.message)), JSON.stringify(val));
  check("csv-validator empty file invalid", T("csv-validator")("").valid === false);
  check("csv-formatter aligns by emitted width", T("csv-formatter")('name,note\nAsha,"likes, commas"\nBo,plain', { align: true, delimiter: ",", quoting: "minimal" }).split("\n")[2].startsWith("Bo  ,"));
  const chart = T("csv-charts").data("m,s\nJan,10\nFeb,x\nMar,-5", 1);
  check("csv-charts skips non-numeric instead of zero bars", chart.length === 2 && chart.skipped === 1, JSON.stringify(chart));
}

/* ── tools-b12-data.js / tools-b12-tables.js ───────────────── */
{
  const w = await load(["tools-b12-data.js", "tools-b12-tables.js"]);
  const T = id => w.TK.tools[id].logic;
  const survey = T("survey-data-cleaner").cleanSurvey("ID,Ans\nconstructor,y\nconstructor,yes\n__proto__,n\n__proto__,yes", { yesNoColumn: "Ans" });
  check("survey-cleaner prototype IDs are real duplicates, not all rows", survey.report.rowsOut === 2 && survey.csv.includes("constructor,Yes") && survey.csv.includes("__proto__,No"), survey.csv);
  check("random-sample skips a header row", eq(T("random-sample-picker").fromText("Roll,Name\nS01,Asha\nS02,Ravi\nS03,Meera"), ["S01", "S02", "S03"]));
  check("roll numbers pad negatives correctly", eq(T("roll-number-list-generator").generateRolls({ prefix: "", start: -3, count: 3, padding: 3, suffix: "" }).rolls, ["-003", "-002", "-001"]));
  const att = T("attendance-register-formatter").formatAttendance("Roll,Name,D1,D2\n1,Asha,,\n2,Ravi,P,A");
  check("attendance: no sessions is null, not 0%", att.students[0].percent === null && att.students[1].percent === 50, JSON.stringify(att.students));
}

/* ── tools-b4-security.js ──────────────────────────────────── */
{
  const w = await load(["tools-b4-security.js"]);
  const enc = w.TK.tools["encrypt-text"].logic;
  check("encrypt-text at 600k iterations", enc.iterations === 600000);
  const tok = await enc.encrypt("hello toolkaro", "pw-test-123");
  check("encrypt-text token round-trips", (await enc.decrypt(tok, "pw-test-123")) === "hello toolkaro");
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const base = await webcrypto.subtle.importKey("raw", new TextEncoder().encode("pw-test-123"), "PBKDF2", false, ["deriveKey"]);
  const key = await webcrypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 150000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = await webcrypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode("old secret"));
  const all = new Uint8Array(28 + ct.byteLength); all.set(salt, 0); all.set(iv, 16); all.set(new Uint8Array(ct), 28);
  let bin = ""; all.forEach(b => { bin += String.fromCharCode(b); });
  check("encrypt-text decrypts legacy 150k tokens", (await enc.decrypt("TK1." + btoa(bin), "pw-test-123")) === "old secret");
  let wrongThrew = false;
  try { await enc.decrypt(tok, "nope"); } catch { wrongThrew = true; }
  check("encrypt-text wrong password fails", wrongThrew);
  const ssh = w.TK.tools["ssh-key-generator"].logic;
  const line = ssh.publicLine("ssh-ed25519", [new Uint8Array(32).fill(7)]);
  check("ssh public line shape unchanged", Buffer.from(line.split(" ")[1], "base64").length === 51);
}

console.log(`\naudit-fixes-g: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
