// ToolKaro build: pre-renders the whole site as static HTML from tools.json.
// Run:  node build.mjs
// Every page is real static HTML (SEO-friendly, works from any static host
// root). Tool interactivity hydrates from the shared JS modules.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const catalog = JSON.parse(readFileSync(join(ROOT, "tools.json"), "utf8"));
const configSrc = readFileSync(join(ROOT, "js/config.js"), "utf8");
const BRAND = (configSrc.match(/name:\s*"([^"]+)"/) || [])[1] || "ToolKaro";
const BASE_URL = process.env.TK_BASE_URL || "https://manojstars.github.io/toolkaro/";

const catBySlug = Object.fromEntries(catalog.categories.map(c => [c.slug, c]));
const toolsByCat = {};
for (const t of catalog.tools) (toolsByCat[t.cat] ||= []).push(t);

const SCRIPTS = [
  "vendor/pdf-lib.min.js", "vendor/pdf.min.js", "vendor/jszip.min.js", "vendor/qrcode.min.js",
  "vendor/pako.min.js", "vendor/lame.min.js", "vendor/imagetracer.js", "vendor/eff-wordlist.js",
  "js/config.js", "js/core.js", "js/catalog.js",
  "js/tools-text.js", "js/tools-dev.js", "js/tools-pdf.js", "js/tools-image.js",
  "js/tools-design.js", "js/tools-calc.js", "js/tools-business.js", "js/tools-misc.js",
  "js/tools-batch2.js",
  "js/tools-b3-imga.js", "js/tools-b3-imgb.js", "js/tools-b3-pdf.js",
  "js/tools-b3-data.js", "js/tools-b3-dev.js", "js/tools-b3-util.js",
  "js/tools-b4-design.js", "js/tools-b4-security.js", "js/tools-b4-audio.js",
  "js/tools-b4-video.js", "js/tools-b4-social.js",
  "js/tools-b5-dsp.js", "js/tools-b5-pdf.js", "js/tools-b5-dev.js",
  "js/tools-b6-study.js", "js/tools-b6-flashcards.js", "js/tools-b6-notes.js",
  "js/tools-b6-citations.js", "js/tools-b6-reading.js", "js/tools-b6-classroom.js",
  "js/tools-b7-algebra.js", "js/tools-b7-geometry.js", "js/tools-b7-trig.js",
  "js/tools-b7-number.js", "js/tools-b7-fractions.js", "js/tools-b7-stats.js",
  "js/tools-b7-matrices.js",
  "js/tools-b8-mechanics.js", "js/tools-b8-electricity.js", "js/tools-b8-chemistry.js",
  "js/tools-b8-reactions.js", "js/tools-b8-biology.js", "js/tools-b8-units.js",
  "js/tools-b9-numbers.js", "js/tools-b9-dsa.js", "js/tools-b9-web.js",
  "js/tools-b9-nets.js", "js/tools-b9-codeutils.js",
  "js/tools-b10-writing.js", "js/tools-b10-vocab.js", "js/tools-b10-learning.js",
  "js/tools-b10-scripts.js", "js/tools-b10-speech.js",
  "js/tools-b11-image.js", "js/tools-b11-cards.js", "js/tools-b11-media.js",
  "js/tools-b11-charts.js", "js/tools-b11-design.js",
  "js/tools-b12-pdf.js", "js/tools-b12-data.js", "js/tools-b12-files.js",
  "js/tools-b12-tables.js",
  "js/tools-b13-money.js", "js/tools-b13-travel.js", "js/tools-b13-food.js",
  "js/tools-b13-time.js",
  "js/tools-b14-exam.js", "js/tools-b14-aptitude.js", "js/tools-b14-fresher.js",
  "js/tools-b14-competitive.js", "js/tools-b14-indiamoney.js", "js/tools-b14-home.js",
  "js/tools-b14-careerplus.js",
  "js/tools-b15-docs.js", "js/tools-b15-image.js", "js/tools-b15-media.js",
  "js/tools-b15-web.js", "js/tools-b15-text.js", "js/tools-b15-convert.js",
  "js/app.js"
];

const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function shell({ prefix, title, desc, body, pageClass }) {
  const scripts = SCRIPTS.map(s => `<script src="${prefix}${s}"></script>`).join("\n");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="manifest" href="${prefix}manifest.webmanifest">
<meta name="theme-color" content="#FF5C38">
<link rel="icon" href="${prefix}icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${prefix}styles.css">
</head>
<body class="${pageClass || ""}">
<header class="topbar">
  <a class="brand" href="${prefix}" aria-label="${esc(BRAND)} home">
    <span class="brand-mark">TK</span>
    <span class="brand-name" id="brandName">${esc(BRAND)}</span>
  </a>
  <button class="search-trigger" id="searchTrigger" type="button">
    <span>Search ${catalog.tools.length} tools…</span>
    <kbd>Ctrl K</kbd>
  </button>
  <span class="privacy-pill" title="Every tool runs locally in your browser">🔒 Files never leave your device</span>
</header>
<main>
${body}
</main>
<footer class="footer">
  <p><strong id="brandNameFoot">${esc(BRAND)}</strong> — free tools that respect your privacy. Every tool runs 100% in your browser: no uploads, no servers, no signup, no watermarks, no daily limits. Works offline after the first load. <a href="${prefix}about/">How it works</a> · <a href="${prefix}directory/">All tools A–Z</a></p>
</footer>
<div class="palette-backdrop" id="paletteBackdrop" hidden>
  <div class="palette" role="dialog" aria-modal="true" aria-label="Search tools">
    <input id="paletteInput" type="text" placeholder="Type a tool name… try “merge”, “emi”, “json”" autocomplete="off">
    <div class="palette-list" id="paletteList"></div>
    <div class="palette-hint">↑ ↓ to navigate · Enter to open · Esc to close</div>
  </div>
</div>
<div class="toast" id="toast" hidden></div>
${scripts}
</body>
</html>
`;
}

function write(rel, content) {
  const p = join(ROOT, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, content);
  return rel;
}

const generated = [];

// ── js/catalog.js ────────────────────────────────────────────
write("js/catalog.js",
  "// GENERATED by build.mjs from tools.json — do not edit by hand.\n" +
  "window.TK = window.TK || {};\nTK.catalog = " + JSON.stringify(catalog) + ";\n");
generated.push("js/catalog.js");

// ── Home ─────────────────────────────────────────────────────
const popular = ["merge-pdf", "compress-image", "json-formatter", "invoice-generator", "emi-calculator", "qr-generator", "word-counter", "password-generator", "pdf-to-images", "ats-checker", "file-encryption", "gradient-generator"]
  .map(id => catalog.tools.find(t => t.id === id)).filter(Boolean);
const catCards = catalog.categories.map(c => {
  const n = (toolsByCat[c.slug] || []).length;
  return `<a class="cat-card" href="category/${c.slug}/"><span class="cat-icon">${c.icon}</span><strong>${esc(c.name)}</strong><span>${esc(c.blurb)}</span><span class="count">${n} tool${n === 1 ? "" : "s"} →</span></a>`;
}).join("\n");
const toolCard = (t, prefix) => `<a class="tool-card" href="${prefix}tools/${t.id}/"><strong>${esc(t.name)}</strong><span>${esc(t.desc)}</span></a>`;
generated.push(write("index.html", shell({
  prefix: "", pageClass: "home",
  title: `${BRAND} — ${catalog.tools.length} Free Online Tools That Run 100% in Your Browser`,
  desc: `${BRAND} is a free toolbox of PDF, image, text, developer, business and calculator tools. Everything runs in your browser — files never leave your device. No signup, no watermarks, no daily limits.`,
  body: `
<section class="hero">
  <h1>${catalog.tools.length} free browser tools. Zero uploads.</h1>
  <p class="tagline">Merge PDFs, compress images, format JSON, generate invoices and encrypt files — all inside your browser tab. Your files stay in your device's memory from start to finish.</p>
  <div class="hero-stats"><span>🔒 0 bytes uploaded</span><span>🚫 No signup</span><span>♾️ No daily limits</span><span>📴 Works offline</span><span>⌨️ Press Ctrl K to search</span></div>
</section>
<div class="home-drop" id="homeDrop" role="button" tabindex="0" aria-label="Drop a file to get tool suggestions">
  <div class="dz-icon">🪂</div>
  <div class="dz-label">Drop any file here — we'll suggest the right tools</div>
  <div class="dz-sub">PNG · JPG · WebP · PDF · CSV · JSON · ZIP · MP3 · MP4 · TXT — or click to browse</div>
  <input type="file" id="homeFileInput" hidden multiple>
</div>
<div id="homeSuggest"></div>
<h2>Explore all ${catalog.categories.length} categories</h2>
<div class="cat-grid">
${catCards}
</div>
<h2>Most-loved tools</h2>
<div class="tool-grid">
${popular.map(t => toolCard(t, "")).join("\n")}
</div>
<h2>Why browser-local?</h2>
<p>Most online converters ask you to upload private contracts, photos and spreadsheets to someone else's server — then cap you at a couple of tasks a day. ${esc(BRAND)} takes the opposite route: every tool executes locally with built-in browser technology (Canvas, Web Crypto, Web Audio, the File API, PDF-lib, PDF.js and JSZip), so there is nothing to upload, nothing to wait for, and nothing to pay to unlock. The honest trade-off: your device's CPU and memory set the ceiling, so everyday files fly while multi-gigabyte studio workloads still belong on a desktop workstation. Read more on the <a href="about/">about page</a>, or browse the <a href="directory/">complete A–Z directory</a>.</p>`
})));

// ── Category hubs ────────────────────────────────────────────
for (const c of catalog.categories) {
  const tools = toolsByCat[c.slug] || [];
  generated.push(write(`category/${c.slug}/index.html`, shell({
    prefix: "../../", pageClass: "category",
    title: `${c.name} — ${tools.length} Free Browser Tools | ${BRAND}`,
    desc: `${c.blurb} ${tools.length} free ${c.name.toLowerCase()} that run entirely in your browser on ${BRAND}.`,
    body: `
<nav class="crumbs"><a href="../../">Home</a> › ${esc(c.name)}</nav>
<h1>${c.icon} ${esc(c.name)}</h1>
<p class="tool-desc">${esc(c.blurb)} Every tool below runs on your device — nothing is uploaded.</p>
<div class="tool-grid">
${tools.map(t => toolCard(t, "../../")).join("\n")}
</div>`
  })));
}

// ── Tool pages ───────────────────────────────────────────────
for (const t of catalog.tools) {
  const c = catBySlug[t.cat];
  const related = (toolsByCat[t.cat] || []).filter(x => x.id !== t.id).slice(0, 6);
  generated.push(write(`tools/${t.id}/index.html`, shell({
    prefix: "../../", pageClass: "tool",
    title: `${t.name} — Free, Private, No Upload | ${BRAND}`,
    desc: `${t.desc} Free on ${BRAND}: runs 100% in your browser, no signup, no watermark, no daily limit.`,
    body: `
<nav class="crumbs"><a href="../../">Home</a> › <a href="../../category/${t.cat}/">${esc(c.name)}</a> › ${esc(t.name)}</nav>
<h1>${esc(t.name)}</h1>
<p class="tool-desc">${esc(t.desc)}</p>
<div class="tool-shell"><div id="toolRoot" data-tool="${t.id}"></div></div>
<p class="privacy-note">🔒 <strong>Private by design:</strong> this tool runs entirely in your browser using local web APIs. Your files and text are never uploaded — you can verify in your browser's Network tab, or disconnect from the internet and it will still work.</p>
${related.length ? `<section class="related"><h2>More ${esc(c.name.toLowerCase())}</h2><div class="tool-grid">
${related.map(r => toolCard(r, "../../")).join("\n")}
</div></section>` : ""}`
  })));
}

// ── A–Z directory ────────────────────────────────────────────
const sorted = [...catalog.tools].sort((a, b) => a.name.localeCompare(b.name));
let dirBody = `<h1>All ${catalog.tools.length} tools, A–Z</h1><p class="tool-desc">The complete ${esc(BRAND)} directory. Every tool is free, unlimited and runs locally in your browser.</p>`;
let letter = "";
for (const t of sorted) {
  const L = t.name[0].toUpperCase();
  if (L !== letter) { if (letter) dirBody += "</div>"; letter = L; dirBody += `<h2>${L}</h2><div class="dir-list">`; }
  dirBody += `<a href="../tools/${t.id}/">${esc(t.name)} <span class="muted">— ${esc(catBySlug[t.cat].name)}</span></a>`;
}
if (letter) dirBody += "</div>";
generated.push(write("directory/index.html", shell({
  prefix: "../", pageClass: "directory",
  title: `All Tools A–Z | ${BRAND}`,
  desc: `The complete A–Z directory of ${catalog.tools.length} free browser tools on ${BRAND}.`,
  body: dirBody
})));

// ── About ────────────────────────────────────────────────────
generated.push(write("about/index.html", shell({
  prefix: "../", pageClass: "about",
  title: `About ${BRAND} — How Zero-Upload Browser Tools Work`,
  desc: `How ${BRAND} runs ${catalog.tools.length} tools entirely in your browser with no uploads, no accounts and no daily limits — and the honest trade-offs.`,
  body: `
<h1>About ${esc(BRAND)}</h1>
<p class="tool-desc">${esc(BRAND)} is a privacy-first toolbox: ${catalog.tools.length} free tools across ${catalog.categories.length} categories — PDFs, images, data, developer utilities, text, design, business documents, calculators, security and more — that finish everyday file tasks directly in your device's memory.</p>
<h2>The problem with upload-first tools</h2>
<p>Most online converters ask you to send sensitive contracts, client photos, tax spreadsheets or private tokens to a remote server — often behind two-task daily limits, forced logins or paid watermark removal. ${esc(BRAND)} removes the upload step entirely. Every conversion, compression and calculation executes locally in your browser using native web technology: HTML5 Canvas for images, the Web Crypto API for hashing and AES encryption, the Web Audio API for audio work, the File API for local file access, and the open-source PDF-lib, PDF.js and JSZip libraries for documents and archives.</p>
<h2>How you can verify it</h2>
<p>Open your browser's developer tools, watch the Network tab while you use any tool, and you will see no file data leave your machine. Better still: load a tool once, switch off your Wi-Fi, and it keeps working — pages and assets are cached by a service worker for offline use.</p>
<h2>The honest trade-offs</h2>
<p>Running strictly client-side means your device's CPU and RAM bound the maximum file size. Multi-gigabyte video transcodes or giant OCR jobs still belong on dedicated workstations. But everyday PDF merges, image batches, invoice generation, JSON wrangling and password work finish faster locally — with no upload wait and no third-party retention policy to trust.</p>
<h2>Standards</h2>
<p>Every page on this site is pre-rendered static HTML — fast to load, easy to cache, and friendly to search engines. There are no accounts, no uploads, no watermarks and no daily task caps, and tool inputs are never inspected or tracked.</p>`
})));

// ── Manifest + icon ──────────────────────────────────────────
write("manifest.webmanifest", JSON.stringify({
  name: BRAND, short_name: BRAND,
  description: `${catalog.tools.length} free tools that run 100% in your browser. Files never leave your device.`,
  start_url: ".", scope: ".", display: "standalone",
  background_color: "#FAF7F2", theme_color: "#FF5C38",
  icons: [
    { src: "icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }
  ]
}, null, 2));
generated.push("manifest.webmanifest");

write("icon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#FF5C38"/><text x="50" y="66" font-family="Arial, sans-serif" font-size="40" font-weight="800" fill="#FFFFFF" text-anchor="middle">TK</text></svg>\n`);
generated.push("icon.svg");

// Minimal PNG encoder for PWA icons: vermillion rounded square + white disc.
function crc32(buf) {
  let table = crc32.t;
  if (!table) { table = crc32.t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; } }
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function makeIcon(size) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  const r = size * 0.22, cx = size / 2, cy = size / 2, disc = size * 0.21;
  for (let y = 0; y < size; y++) {
    const rowOff = y * (size * 3 + 1);
    raw[rowOff] = 0;
    for (let x = 0; x < size; x++) {
      const dx = Math.max(r - x, 0, x - (size - r - 1)), dy = Math.max(r - y, 0, y - (size - r - 1));
      const inside = (dx * dx + dy * dy) <= r * r || (x >= r && x < size - r) || (y >= r && y < size - r);
      let R = 250, G = 247, B = 242;
      if (inside) { R = 255; G = 92; B = 56; }
      const ddx = x - cx, ddy = y - cy;
      if (ddx * ddx + ddy * ddy <= disc * disc) { R = 255; G = 255; B = 255; }
      const o = rowOff + 1 + x * 3;
      raw[o] = R; raw[o + 1] = G; raw[o + 2] = B;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))
  ]);
}
writeFileSync(join(ROOT, "icon-192.png"), makeIcon(192));
writeFileSync(join(ROOT, "icon-512.png"), makeIcon(512));
generated.push("icon-192.png", "icon-512.png");

// ── Service worker ───────────────────────────────────────────
const precache = ["", "styles.css", "manifest.webmanifest", "icon.svg", "directory/", "about/",
  ...catalog.categories.map(c => `category/${c.slug}/`),
  ...catalog.tools.map(t => `tools/${t.id}/`),
  ...SCRIPTS];
write("sw.js", `// ${BRAND} service worker — cache-first for offline use.
// Bump CACHE_VERSION whenever the catalogue or assets change materially.
const CACHE_VERSION = "toolkaro-v15";
const PRECACHE = ${JSON.stringify(precache, null, 2)};
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE_VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      const network = fetch(e.request).then((res) => {
        if (res && res.ok && new URL(e.request.url).origin === location.origin) {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || network;
    })
  );
});
`);
generated.push("sw.js");

// ── Sitemap ──────────────────────────────────────────────────
const urls = ["", "directory/", "about/", ...catalog.categories.map(c => `category/${c.slug}/`), ...catalog.tools.map(t => `tools/${t.id}/`)];
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${BASE_URL}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
generated.push("sitemap.xml");

write("robots.txt", "User-agent: *\nAllow: /\nSitemap: " + BASE_URL + "sitemap.xml\n");
generated.push("robots.txt");

console.log(`Built ${generated.length} files: ${catalog.tools.length} tools, ${catalog.categories.length} categories.`);
