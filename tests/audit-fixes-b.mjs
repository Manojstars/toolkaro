// Audit fixes (Builder B, Image slice) — standalone known-answer tests.
// Run: node tests/audit-fixes-b.mjs   (exit 0 = all pass)
// Loads js/core.js + the owned image modules into a jsdom window using the
// same stub pattern as tests/smoke.mjs, then exercises the pure logic.
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { webcrypto } from "node:crypto";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0, failed = 0; const failures = [];
function check(name, cond, extra) { if (cond) passed++; else { failed++; failures.push(name + (extra ? " — " + extra : "")); } }

const dom = new JSDOM("<!DOCTYPE html><html><body></body></html>", { runScripts: "dangerously", url: "http://localhost/", pretendToBeVisual: true });
const window = dom.window;
Object.defineProperty(window, "crypto", { value: webcrypto });
window.URL.createObjectURL = () => "blob:stub"; window.URL.revokeObjectURL = () => {};
window.navigator.clipboard = { writeText: () => Promise.resolve() };
const fakeCtx = new Proxy({}, { get(t, p) { if (p === "measureText") return () => ({ width: 42 }); if (p === "canvas") return null; return t[p] !== undefined ? t[p] : (() => {}); }, set(t, p, v) { t[p] = v; return true; } });
window.HTMLCanvasElement.prototype.getContext = () => fakeCtx;
window.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new window.Blob(["png"], { type: "image/png" })); };
window.HTMLCanvasElement.prototype.toDataURL = () => "data:image/png;base64,AA==";

for (const f of ["js/core.js", "js/tools-image.js", "js/tools-b3-imga.js", "js/tools-b3-imgb.js", "js/tools-b11-image.js", "js/tools-b15-image.js"]) {
  window.eval(await readFile(join(ROOT, f), "utf8"));
}
const TK = window.TK;
const L = id => TK.tools[id] && TK.tools[id].logic;
function img(w, h, pixels) { return { width: w, height: h, data: new Uint8ClampedArray(pixels) }; }
function flat(w, h, r, g, b, a) { const d = []; for (let i = 0; i < w * h; i++) d.push(r, g, b, a == null ? 255 : a); return img(w, h, d); }

// blur-image: separable blur mixes neighbours (smoke-compatible known answer) + uniform preserved + speed sanity
{ const d = img(2, 1, [0, 0, 0, 255, 255, 255, 255, 255]); L("blur-image")(d, 1); check("blur mixes neighbours 127.5", d.data[0] >= 127 && d.data[0] <= 128, String(d.data[0])); }
{ const d = flat(20, 20, 100, 150, 200); L("blur-image")(d, 5); check("blur uniform preserved", d.data[0] === 100 && d.data[1] === 150 && d.data[2] === 200); }
{ const d = flat(200, 200, 0, 0, 0); d.data[(100 * 200 + 100) * 4] = 255; const t = Date.now(); L("blur-image")(d, 12); check("blur 200x200 r12 fast (<2s)", Date.now() - t < 2000, String(Date.now() - t)); }
{ const d = flat(20, 20, 0, 0, 0); d.data[(10 * 20 + 10) * 4] = 255; L("blur-image")(d, 2); check("blur spreads impulse", d.data[(10 * 20 + 10) * 4] === 10 && d.data[(10 * 20 + 11) * 4] === 10, String(d.data[(10 * 20 + 10) * 4])); }
check("blur radius scales with width", L("blur-image").blurRadiusForWidth(4000) === 80 && L("blur-image").blurRadiusForWidth(100) === 6);

// rounded-corners: clamp + AA (huge radius on tiny image no longer wipes it)
{ const d = flat(100, 20, 255, 255, 255); L("rounded-corners-image")(d, 400); let opaque = 0; for (let i = 3; i < d.data.length; i += 4) if (d.data[i] > 200) opaque++; check("rounded huge radius keeps centre opaque", opaque > 500, String(opaque)); check("rounded clampRadius", L("rounded-corners-image").clampRadius(400, 100, 20) === 10); }
{ const d = flat(10, 10, 255, 255, 255); L("rounded-corners-image")(d, 5); check("rounded corner transparent, centre opaque", d.data[3] === 0 && d.data[(5 * 10 + 5) * 4 + 3] === 255); }

// circle-crop AA + square side helper
{ const d = flat(4, 4, 255, 255, 255); L("circle-crop")(d); check("circle corner transparent", d.data[3] === 0); check("circle squareSide", L("circle-crop").squareSide(100, 40) === 40); }

// gif-maker: NETSCAPE loop block present, trailer, quantize, dither, letterbox
{ const g = L("gif-maker"); const bytes = g.encode(2, 2, [new Uint8Array([0, 85, 170, 255])], 10); const str = Buffer.from(bytes).toString("latin1"); check("gif has NETSCAPE loop block", str.includes("NETSCAPE2.0")); check("gif header+trailer", str.slice(0, 6) === "GIF89a" && bytes[bytes.length - 1] === 0x3B); check("gif quantize known", g.quantize(255, 0, 0) === 224 && g.palette().length === 768); const lb = g.letterboxRect(100, 50, 100, 100); check("gif letterbox no stretch", lb.w === 100 && lb.h === 50 && lb.y === 25, JSON.stringify(lb)); const idx = g.ditherFrame(new Uint8Array([255, 0, 0, 255, 0, 0, 255, 255]), 2, 1); check("gif dither returns palette indices", idx.length === 2 && idx[0] === 224); }

// blur-redact: solid default mode fills black; blur radius resolution-aware
{ const d = flat(10, 10, 200, 100, 50); L("blur-redact-image")(d, { x: 2, y: 2, w: 3, h: 3 }, "solid"); check("redact solid fills black", d.data[(2 * 10 + 2) * 4] === 0 && d.data[(2 * 10 + 2) * 4 + 3] === 255); check("redact leaves outside untouched", d.data[0] === 200); }
{ const d = flat(10, 10, 200, 100, 50); L("blur-redact-image")(d, { x: 0, y: 0, w: 10, h: 10 }, "solid-white"); check("redact solid-white", d.data[0] === 255 && d.data[1] === 255); }

// color-extractor: quantized counting (gradient top colour has many pixels, not 1)
{ const px = []; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) px.push(x * 4, y * 4, 128, 255); const top = L("color-extractor")(img(64, 64, px), 12); check("extractor gradient top count > 1", top[0].count > 1, String(top[0].count)); }
{ const top = L("color-extractor")(img(3, 1, [255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255])); check("extractor exact red still top", top[0].hex === "#FF0000" && top[0].count === 2); }
// palette median-cut: red/blue image yields both colours
{ const pal = L("palette-from-image")(img(2, 1, [255, 0, 0, 255, 0, 0, 255, 255]), 2); check("palette median-cut red+blue", pal.includes("#FF0000") && pal.includes("#0000FF"), JSON.stringify(pal)); }

// halftone: cell averaging (50% checkerboard -> mid-size dot, not all/nothing)
{ const px = []; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = (x + y) % 2 ? 255 : 0; px.push(v, v, v, 255); } const d = img(4, 4, px); L("halftone-generator")(d, 4); let dark = 0; for (let i = 0; i < d.data.length; i += 4) if (d.data[i] === 20) dark++; check("halftone checkerboard partial dot", dark > 0 && dark < 16, String(dark)); }

// image-compare logic unchanged/correct
{ const r = L("image-compare")(img(1, 1, [0, 0, 0, 255]), img(1, 1, [255, 0, 0, 255])); check("compare diff 100%", r.diffPercent === 100 && r.sameSize); }

// filters strength blend: warm at 50% halves the offset
{ const d = img(1, 1, [100, 100, 100, 255]); L("image-filters")(d, "warm", 0.5); check("filter warm 50% blend", d.data[0] === 109 && d.data[2] === 92, Array.from(d.data).join(",")); }
// effects: mirror still exact
{ const d = img(2, 1, [10, 0, 0, 255, 40, 0, 0, 255]); L("image-effects")(d, "mirror"); check("effect mirror", d.data[4] === 10); }
// edge threshold/invert
{ const d = img(3, 1, [0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255, 255]); L("edge-detection")(d, 0, true); check("edge invert flips strong edge", d.data[4] === 0, String(d.data[4])); }
// vignette radius: centre untouched with radius 0.5 on small image centre
{ const px = []; for (let i = 0; i < 9; i++) px.push(200, 200, 200, 255); const d = img(3, 3, px); L("vignette-effect")(d, 1, 0.9); check("vignette radius leaves centre", d.data[16] === 200, String(d.data[16])); }
// CB new types exist (achromatopsia greys red)
{ const d = img(1, 1, [255, 0, 0, 255]); L("color-blindness-simulator")(d, "achromatopsia"); check("achromatopsia grey", d.data[0] === d.data[1] && d.data[1] === d.data[2] && d.data[0] === 76, Array.from(d.data).join(",")); }
// viewer fit
check("viewer fitZoom", Math.abs(L("image-viewer").fitZoom({ width: 6000, height: 3000 }, 800, 600) - 800 / 6000) < 1e-9);
// combiner normalize
{ const r = L("image-combiner")([{ w: 10, h: 20 }, { w: 30, h: 10 }], "horizontal", { normalize: true }); check("combiner normalize heights", r.height === 10 && r.placements[0].h === 10, JSON.stringify(r)); }
// contact sheet geometry exposed
{ const r = L("contact-sheet-maker")(6, { cols: 3 }); check("contact sheet layout", r.width === 720 && r.height === 404 && r.cellW === 240); }
// optimizer vs original
{ const cand = [{ label: "PNG", bytes: 900 }, { label: "WebP q60", bytes: 200 }]; cand._originalBytes = 1000; const r = L("image-optimizer")(cand); check("optimizer vs original", r.best.label === "WebP q60" && r.savingVsOriginalPct === 80 && !r.largerThanOriginal); }
// screenshot layout shadow fields
{ const r = L("screenshot-studio")({ width: 100, height: 50 }, { padding: 32 }); check("screenshot layout compat", r.width === 182 && r.height === 168 && typeof r.shadowX === "number"); }

// converters: lossless flag (fake quality fix is render-side; config is the source)
check("conv jpg->png lossless flag", L("jpg-to-png").lossless === true && L("jpg-to-png").to === "png");
check("conv png->jpg needsBg", L("png-to-jpg").needsBg === true && L("png-to-jpg").lossless === false);
// removeWhite new curve: light grey 230 NOT fully removed at tol 40, white removed
{ const px = { data: new Uint8ClampedArray([255, 255, 255, 255, 230, 230, 230, 255, 0, 0, 0, 255]) }; const n = L("remove-white-background")(px, 40); check("white removed, light grey kept partial", n === 1 && px.data[3] === 0 && px.data[7] > 0 && px.data[7] < 255, Array.from(px.data).join(",")); }
// green screen ramp: fringe despilled, pure green removed
{ const px = { data: new Uint8ClampedArray([0, 255, 0, 255, 100, 130, 90, 255]) }; const n = L("green-screen-remover")(px, 30); check("green key + despill", n === 1 && px.data[3] === 0 && px.data[5] <= 100); }
// signature bbox
{ const px = img(4, 2, [250, 250, 250, 255, 250, 250, 250, 255, 250, 250, 250, 255, 250, 250, 250, 255, 250, 250, 250, 255, 20, 20, 20, 255, 250, 250, 250, 255, 250, 250, 250, 255]); const kept = L("signature-extractor")(px, 180); check("signature kept + bbox", kept === 1 && px._inkBBox && px._inkBBox.x === 1 && px._inkBBox.y === 1, JSON.stringify(px._inkBBox)); }
// median corner colour robust to one bad corner
{ const fn = TK.tools["remove-solid-background"].medianCornerColour; const d = flat(10, 10, 0, 255, 0); d.data[0] = 255; d.data[1] = 0; const t = fn(d.data, 10, 10); check("median corner ignores outlier pixel", t.g === 255 && t.r === 0, JSON.stringify(t)); }
// caption layout wraps long text (band grows, lines exposed) + smoke case unchanged
{ const c = L("add-caption-to-image")(200, 100, "Hi", "bottom", 20); check("caption smoke case", c.canvasHeight === 138 && c.bandY === 100 && c.textY === 119); const long = L("add-caption-to-image")(200, 100, "one two three four five six seven eight nine ten", "bottom", 20); check("caption long text wraps taller band", long.lines.length > 1 && long.canvasHeight > 138, JSON.stringify(long.lines)); }
// stitch normalized
{ const fn = TK.tools["stitch-screenshots-vertical"].stitchLayoutNormalized; const r = fn([{ width: 10, height: 5 }, { width: 20, height: 5 }], true, 0, true); check("stitch normalize width", r.width === 10 && r.scaledSizes[1].width === 10, JSON.stringify(r)); }
// ascii invert/charset
{ const px = { width: 2, height: 2, data: new Uint8ClampedArray(16).fill(255) }; check("ascii white blank", L("image-to-ascii-art")(px, 2).trim() === ""); check("ascii white inverted is @", L("image-to-ascii-art")(px, 2, { invert: true }).trim() === "@@"); }
// app icons logic unchanged shape (render adds 1024/maskable separately)
check("app icon sizes", L("app-icon-generator")().includes(192) && L("app-icon-generator")().length === 10);

// tools-image logics
{ const fn = L("compress-image"); const res = await fn.searchQuality(async q => 2000 + q * 80, 5000); check("compress target search reaches", res.reached && res.bytes <= 5000 && 2000 + (res.quality + 1) * 80 > 5000, JSON.stringify(res)); check("compress signed pct negative", fn.signedPct(100, 150) === -50); }
{ const r = L("resize-image")(1000, 500, 500, 0, true, null); check("resize lock", r.w === 500 && r.h === 250); const r2 = L("resize-image")(1000, 500, 0, 0, true, 50); check("resize pct", r2.w === 500 && r2.h === 250); }
check("convert ext map", L("convert-image")("image/avif") === "avif" && L("convert-image")("image/png") === "png");
{ const r = L("crop-image")(1000, 500, { left: 10, right: 10, top: 0, bottom: 0 }); check("crop from percents", r.x === 100 && r.w === 800 && r.h === 500, JSON.stringify(r)); }
{ const r = L("favicon-generator")(100, 40); check("favicon square crop", r.w === 40 && r.x === 30 && r.y === 0); }

// b11: pngWithDpi inserts pHYs with correct ppm + preserves length delta; centreCropRectAt top bias; fitFontSize
{ const fn = L("image-splitter-for-posters"); const fakePng = new Uint8Array(8 + 12 + 13 + 10); fakePng.set([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]); const out = fn.pngWithDpi(fakePng, 300); const ppm = new DataView(out.buffer).getUint32(8 + 12 + 13 + 8); check("png dpi pHYs", out.length === fakePng.length + 21 && ppm === Math.round(300 / 0.0254), String(ppm)); check("png dpi type bytes", String.fromCharCode(out[37], out[38], out[39], out[40]) === "pHYs"); }
{ const r = L("passport-photo-sheet-maker").centreCropRectAt(600, 1000, 0); check("passport top-biased crop y=0", r.y === 0); const r2 = L("passport-photo-sheet-maker").centreCropRectAt(600, 1000, 0.5); check("passport mid crop y>0", r2.y > 0); }
{ const sz = L("id-card-photo-maker").fitFontSize("LongInstitutionName", 200, 44, (t, z) => t.length * z * 0.6); check("id fitFontSize shrinks", sz < 44 && "LongInstitutionName".length * sz * 0.6 <= 200, String(sz)); }
{ const html = L("before-after-slider-maker")("B", "A", 'Say "hi"', "After"); check("slider escapes labels", !html.includes('alt="Say "hi""') && html.includes("&quot;"), html.slice(0, 400)); }

// b15 vectorizer strip colour
{ const svg = '<svg><path fill="rgb(255,255,255)" d="M0 0"/><path fill="rgb(10,20,30)" d="M1 1"/></svg>'; const out = L("image-to-svg-vectorizer").stripSvgColor(svg, { r: 255, g: 255, b: 255 }); check("vectorizer strips bg colour", !out.includes("255,255,255") && out.includes("10,20,30")); }

console.log(`audit-fixes-b: ${passed} passed, ${failed} failed`);
failures.forEach(f => console.log("FAIL:", f));
window.close();
process.exit(failed ? 1 : 0);
