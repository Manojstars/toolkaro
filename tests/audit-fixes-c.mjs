// ToolKaro audit fixes — Builder C (Design + Media slice) standalone tests.
// Loads js/core.js + the Builder-C modules in jsdom (same stub pattern as
// tests/smoke.mjs), then asserts the fixed behaviour of every changed
// tool with known answers. Run: node tests/audit-fixes-c.mjs
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { webcrypto } from "node:crypto";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MODULES = [
  "js/core.js",
  "js/tools-design.js",
  "js/tools-b4-design.js",
  "js/tools-b4-audio.js",
  "js/tools-b4-video.js",
  "js/tools-b11-design.js",
  "js/tools-b11-media.js",
  "js/tools-b11-charts.js",
  "js/tools-b15-media.js"
];

const dom = new JSDOM("<!doctype html><html><head></head><body><div id='toolRoot'></div><div id='toast' hidden></div></body></html>", {
  url: "http://localhost/", runScripts: "dangerously", pretendToBeVisual: true
});
const { window } = dom;
if (!window.crypto || !window.crypto.subtle) Object.defineProperty(window, "crypto", { value: webcrypto });
window.URL.createObjectURL = () => "blob:stub";
window.URL.revokeObjectURL = () => {};
window.navigator.clipboard = { writeText: () => Promise.resolve() };
const fakeCtx = new Proxy({}, {
  get(t, prop) {
    if (prop === "measureText") return () => ({ width: 42 });
    if (prop === "canvas") return null;
    if (prop === "createImageData") return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
    if (typeof prop === "string") return t[prop] !== undefined ? t[prop] : (() => {});
    return undefined;
  },
  set(t, prop, v) { t[prop] = v; return true; }
});
window.HTMLCanvasElement.prototype.getContext = () => fakeCtx;
window.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new window.Blob(["png"], { type: "image/png" })); };
window.HTMLCanvasElement.prototype.toDataURL = () => "data:image/png;base64,AA==";

for (const m of MODULES) {
  window.eval(await readFile(join(ROOT, m), "utf8"));
}
const TK = window.TK;

let passed = 0, failed = 0;
const failures = [];
function check(name, cond, extra) {
  if (cond) passed++;
  else { failed++; failures.push(name + (extra ? " — " + extra : "")); }
}
function logic(id) {
  const t = TK.tools[id];
  if (!t || !t.logic) throw new Error("no logic for " + id);
  return t.logic;
}
function approx(a, b, eps) { return Math.abs(a - b) <= (eps || 0.01); }

// ── tools-design.js ─────────────────────────────────────────────
{
  const F = logic("color-converter");
  const a = F.hexToRgb("#FF5C3880");
  check("color-converter 8-digit hex alpha", a.r === 255 && a.g === 92 && a.b === 56 && approx(a.a, 0.502, 0.002), JSON.stringify(a));
  const cmyk = F.rgbToCmyk(255, 92, 56);
  check("color-converter CMYK", cmyk.c === 0 && cmyk.m === 64 && cmyk.y === 78 && cmyk.k === 0, JSON.stringify(cmyk));
  const hsv = F.rgbToHsv(255, 92, 56);
  check("color-converter HSV", hsv.v === 100 && hsv.s === 78 && hsv.h >= 9 && hsv.h <= 13, JSON.stringify(hsv));
  let threw = false; try { F.hexToRgb("not-a-colour"); } catch { threw = true; }
  check("color-converter invalid hex throws (no silent swallow)", threw);
  const tri = F.paletteFrom("#FF0000", "triadic");
  check("paletteFrom triadic gives 5 hex", tri.length === 5 && tri.every(c => /^#[0-9A-F]{6}$/.test(c)), tri.join(","));
  check("paletteFrom first colour is the base hue family (a dark red)", /^#[0-9A-F]{2}0[0-9A-F]0[0-9A-F]$/.test(tri[0]) && parseInt(tri[0].slice(1, 3), 16) > 150, tri[0]);
}
{
  const g = logic("gradient-generator");
  const lin = g.cssFor({ c1: "#000000", c2: "#FFFFFF", p1: 0, p2: 100, type: "linear", angle: 90 });
  check("gradient linear with stop positions", lin === "linear-gradient(90deg, #000000 0%, #FFFFFF 100%)", lin);
  const con = g.cssFor({ c1: "#000000", c2: "#FFFFFF", p1: 0, p2: 100, type: "conic", angle: 45 });
  check("gradient conic", con.indexOf("conic-gradient(from 45deg") === 0, con);
  const rad = g.cssFor({ c1: "#000000", c2: "#FFFFFF", p1: 0, p2: 100, type: "radial" });
  check("gradient radial", rad.indexOf("radial-gradient(circle,") === 0, rad);
  check("gradient presets exist", g.presets.length >= 6);
}

// ── tools-b4-design.js: overrides of the Batch-2 design tools ──
{
  const c = logic("contrast-checker");
  const bw = c("#000000", "#FFFFFF");
  check("contrast bw = 21 + AAA-large row", bw.ratio === 21 && bw.aaa === true && bw.aaaLarge === true, JSON.stringify(bw));
  const grey = c("#777777", "#FFFFFF");
  check("contrast #777 on white = 4.48, fails AA", grey.ratio === 4.48 && grey.aa === false, JSON.stringify(grey));
  const fixed = c.fixToAA("#777777", "#FFFFFF");
  check("contrast fix-to-AA suggestion passes AA", c(fixed, "#FFFFFF").ratio >= 4.5, fixed);
}
{
  const sh = logic("color-shades-generator");
  const r = sh("#FF5C38");
  check("shades: 5 tints + 5 shades + 5 tones, all hex", r.tints.length === 5 && r.shades.length === 5 && r.tones.length === 5 && r.tones.every(x => /^#[0-9A-F]{6}$/.test(x)));
}
{
  const br = logic("border-radius-generator");
  check("border-radius collapses equal values", br.cssFor(12, 12, 12, 12, "px") === "border-radius: 12px;", br.cssFor(12, 12, 12, 12, "px"));
  check("border-radius % unit", br.cssFor(50, 50, 50, 50, "%") === "border-radius: 50%;");
  check("border-radius two-value collapse", br.cssFor(10, 20, 10, 20, "px") === "border-radius: 10px 20px;");
}
{
  const ts = logic("text-shadow-generator");
  const css = ts.cssFor(2, 3, 4, "#FF0000", 0.5);
  check("text-shadow honours chosen colour", css.indexOf("rgba(255, 0, 0, 0.5)") !== -1 && css.indexOf("rgba(0,0,0,0.45)") === -1, css);
}
{
  const gl = logic("glassmorphism-generator");
  const css = gl.cssFor({ tint: "#0000FF", opacity: 0.3, blur: 10, radius: 24, borderOpacity: 0.5, saturate: 150 });
  check("glass honours tint/radius/saturation", css.indexOf("rgba(0, 0, 255, 0.3)") !== -1 && css.indexOf("border-radius: 24px") !== -1 && css.indexOf("saturate(150%)") !== -1, css);
}
{
  const btn = logic("css-button-generator");
  const r = btn.cssFor({ color: "#2563EB", style: "solid", radius: 8, fontSize: 16, padV: 10, padH: 20 });
  check("button honours chosen colour", r.css.indexOf("#2563EB") !== -1 && r.css.indexOf("#FF5C38") === -1, r.css);
  check("button emits hover + active", r.full.indexOf(":hover") !== -1 && r.full.indexOf(":active") !== -1 && r.hover.length > 0, r.full);
  check("button honours padding", r.css.indexOf("padding: 10px 20px") !== -1, r.css);
}
{
  const ar = logic("aspect-ratio-calculator");
  check("aspect 1920x1080 = 16:9", ar.aspect(1920, 1080).ratio === "16:9");
  check("aspect rounds inputs before gcd", ar.aspect(100.4, 50.2).ratio === "2:1", JSON.stringify(ar.aspect(100.4, 50.2)));
  let threw = false; try { ar.aspect(100, 0); } catch { threw = true; }
  check("aspect height 0 is an error, not 1:0/Infinity", threw);
}
{
  const tsc = logic("type-scale-generator");
  const rows = tsc.scale(20, 1.25);
  const step1 = rows.find(r => r.step === 1), step0 = rows.find(r => r.step === 0);
  check("type-scale rem computed against chosen base", step0.rem === 1 && step1.px === 25 && step1.rem === 1.25, JSON.stringify(rows));
}
{
  const ph = logic("placeholder-image-generator");
  check("placeholder label follows W×H by default", ph.spec(800, 450).label === "800 × 450", JSON.stringify(ph.spec(800, 450)));
  check("placeholder keeps a manual label", ph.spec(800, 450, "Hero").label === "Hero");
}

// ── tools-b4-design.js: native tools ────────────────────────────
{
  const sv = logic("svg-viewer");
  const dirty = '<svg xmlns="http://www.w3.org/2000/svg" onload="hack()"><script>alert(1)</script><rect width="10" height="10"/></svg>';
  const clean = sv.sanitize(dirty);
  check("svg-viewer strips script + on* handlers", clean.indexOf("<script") === -1 && clean.indexOf("onload") === -1, clean);
  check("svg-viewer zoom base from viewBox", sv.baseWidth({ width: null, viewBox: "0 0 640 480" }) === 640);
}
{
  const so = logic("svg-optimizer");
  const input = '<svg xmlns="http://www.w3.org/2000/svg"><!-- note --><text x="10.1234567">Hello  wide   world</text><rect width="10.1234567" height="5"/></svg>';
  const r = so.optimize(input);
  check("svg-optimizer preserves <text> whitespace", r.out.indexOf("Hello  wide   world") !== -1, r.out);
  check("svg-optimizer removes comments", r.out.indexOf("note") === -1, r.out);
  check("svg-optimizer rounds long decimals", r.out.indexOf("10.12") !== -1 && r.out.indexOf("10.1234567") === -1, r.out);
}
{
  const nb = logic("neo-brutalism-generator");
  const css = nb.cssFor({ bg: "#FFDC58", fg: "#111111", shadow: "#111111", borderColor: "#FF0000", offset: 6, border: 3, radius: 4 });
  check("neo-brutalism border colour honoured", css.indexOf("3px solid #FF0000") !== -1, css);
  check("neo-brutalism emits hover press effect", css.indexOf(":hover") !== -1 && css.indexOf("translate(6px, 6px)") !== -1, css);
}
{
  const blob = logic("css-blob-generator");
  check("blob SVG path is deterministic for a seed", blob.svgPath(7, 300) === blob.svgPath(7, 300));
  check("blob SVG path differs by seed", blob.svgPath(7, 300) !== blob.svgPath(8, 300));
  check("blob SVG path is a closed path", /^M[\d.]+,0 /.test(blob.svgPath(7, 300)) && /Z$/.test(blob.svgPath(7, 300)), blob.svgPath(7, 300));
}
{
  const cl = logic("css-clamp-generator");
  const r = cl.calc(16, 32, 360, 1200, 16);
  check("clamp known answer", r.css === "clamp(1rem, 0.5714rem + 1.9048vw, 2rem)", r.css);
  const neg = cl.calc(32, 16, 360, 1200, 16);
  check("clamp negative slope formatted as − Xvw, never '+ -'", neg.css.indexOf("+ -") === -1 && neg.css.indexOf(" - ") !== -1, neg.css);
  check("clamp sizeAt merged test-width maths", approx(cl.sizeAt({ minPx: 16, maxPx: 32, minVw: 360, maxVw: 1200 }, 768), 23.77, 0.02));
}
{
  const cb = logic("color-blindness-checker");
  check("CVD deuteranopia on red matches published matrix", cb.simulate("#FF0000", "deuteranopia") === "#9FB300", cb.simulate("#FF0000", "deuteranopia"));
  const near = cb.collapses(["#FF0000", "#FE0000", "#0000FF"], "protanopia");
  check("CVD flags a collapsing pair", near.length >= 1 && near[0].a === "#FF0000", JSON.stringify(near));
  const far = cb.collapses(["#000000", "#FFFFFF"], "protanopia");
  check("CVD does not flag black vs white", far.length === 0, JSON.stringify(far));
}
{
  const mg = logic("mesh-gradient-generator");
  const blobs = mg.blobs(3, ["#111111", "#222222", "#333333", "#444444", "#555555", "#666666"]);
  check("mesh blobs use the user's colours", blobs.every(b => ["#111111", "#222222", "#333333", "#444444", "#555555", "#666666"].includes(b.color)), JSON.stringify(blobs.map(b => b.color)));
}
{
  const pg = logic("pattern-generator");
  const circ = pg.tile({ shape: "circle", fg: "#FF0000", bg: "#000000", size: 20, gap: 36, rotation: 30 });
  check("pattern rotation applies to circles too", circ.indexOf("rotate(30") !== -1, circ);
  const big = pg.tile({ shape: "square", fg: "#FF0000", bg: "#000000", size: 50, gap: 36, rotation: 0 });
  check("pattern oversize shapes get wrapped copies", big.indexOf("translate(-36") !== -1, big);
}
{
  const nt = logic("noise-texture-generator");
  check("noise texture grain blocks: coarse", nt.grainBlocks(256, 4) === 64);
  check("noise texture grain blocks: fine", nt.grainBlocks(256, 1) === 256);
}
{
  const cp = logic("css-pattern-generator");
  check("css-pattern Crosses is really crosses (linear gradients, no rings)", cp.patterns["Crosses"]("#000000", "#FFFFFF", 28).indexOf("radial-gradient") === -1 && cp.patterns["Crosses"]("#000000", "#FFFFFF", 28).indexOf("linear-gradient(90deg") !== -1);
  check("css-pattern Honeycomb exists (renamed from 'hint')", typeof cp.patterns["Honeycomb"] === "function" && cp.patterns["Honeycomb hint"] === undefined);
}

// ── tools-b4-audio.js ───────────────────────────────────────────
{
  const rs = logic("remove-silence");
  const sr = 1000;
  const click = new Float32Array(3000);
  for (let i = 0; i < 50; i++) click[1000 + i] = 0.9;
  check("remove-silence: 50ms click fails the 0.15s minimum (dead-filter bug fixed)", rs.ranges(click, sr, -40, 0.15).length === 0, JSON.stringify(rs.ranges(click, sr, -40, 0.15)));
  const removed = rs.remove([click], sr, -40, 0.15, 0);
  check("remove-silence: click-only file trims to nothing", removed[0].length === 0, String(removed[0].length));
  const loud = new Float32Array(3000);
  for (let i = 0; i < 500; i++) loud[1000 + i] = 0.9;
  const kept = rs.remove([loud], sr, -40, 0.15, 0);
  check("remove-silence: 500ms sound is kept", kept[0].length >= 480 && kept[0].length <= 540, String(kept[0].length));
  const rightOnly = [new Float32Array(3000), loud];
  const keptR = rs.remove(rightOnly, sr, -40, 0.15, 0);
  check("remove-silence: right-channel-only sound survives (all-channel detection)", keptR[0].length >= 480, String(keptR[0].length));
  const ai = logic("audio-inspector");
  check("audio-inspector shares the fixed sounding-ranges helper", typeof ai.soundingRanges === "function" && ai.soundingRanges([click], sr, -40, 0.15).length === 0);
}
{
  const vol = logic("change-audio-volume");
  const chans = [new Float32Array([0.9, -0.9, 0.5])];
  const r = vol.gainWithLimit(chans, vol.dbToGain(12), true);
  check("volume: +12dB on a loud file would clip and is limited", r.wouldClip === true && r.limited === true && r.peakAfter <= 0.97, JSON.stringify({ p: r.peakAfter, w: r.wouldClip }));
  const r2 = vol.gainWithLimit(chans, vol.dbToGain(12), false);
  check("volume: without limiter the clip is at least reported", r2.wouldClip === true && r2.peakAfter > 1, String(r2.peakAfter));
}
{
  const nz = logic("normalize-audio");
  const sine = new Float32Array(4410);
  for (let i = 0; i < sine.length; i++) sine[i] = 0.5 * Math.sin(2 * Math.PI * 440 * i / 44100);
  const out = nz.normalize([sine], "rms", -1);
  let peak = 0; out[0].forEach(v => { peak = Math.max(peak, Math.abs(v)); });
  check("normalize RMS to −1dB is peak-limited, cannot clip", peak <= 0.97, String(peak));
}
{
  const j = logic("audio-joiner");
  const a48 = new Float32Array(48000).fill(0.25);
  const a44 = new Float32Array(44100).fill(0.25);
  const joined = j.join([{ channels: [a48], sampleRate: 48000 }, { channels: [a44], sampleRate: 44100 }], 0);
  check("joiner exports at the highest rate", joined.sampleRate === 48000, String(joined.sampleRate));
  check("joiner resamples 44.1k part to 48k length (no pitch/duration corruption)", joined.channels[0].length === 96000, String(joined.channels[0].length));
  check("joiner resampleToRate length", j.resampleToRate(a44, 44100, 48000).length === 48000);
}
{
  const nz2 = logic("noise-generator");
  const w1 = nz2.noise("white", 500, 7), w2 = nz2.noise("white", 500, 7);
  check("noise-generator white noise is seeded/deterministic", w1.length === 500 && w1.every((v, i) => v === w2[i]));
  check("noise-generator offers pink distinct from white", nz2.noise("pink", 500, 7).some((v, i) => v !== w1[i]));
}
{
  const tg = logic("tone-generator");
  const tone = tg.tone(44100, 440, "sine", 2, 0.5);
  check("tone-generator duration is controllable", tone.length === 88200, String(tone.length));
  let firstMax = 0, secondMax = 0;
  tone.forEach((v, i) => { if (i < tone.length / 2) firstMax = Math.max(firstMax, Math.abs(v)); else secondMax = Math.max(secondMax, Math.abs(v)); });
  check("tone-generator shared buffer carries the decay envelope", secondMax < firstMax, firstMax + "/" + secondMax);
}
{
  const mt = logic("metronome");
  const sched = mt.schedule(120, 4, 5);
  check("metronome scheduler maths: 120bpm = 0.5s beats", sched.map(x => x.time).join(",") === "0,0.5,1,1.5,2", JSON.stringify(sched));
  check("metronome accent pattern for 4/4", sched.map(x => x.accent ? 1 : 0).join(",") === "1,0,0,0,1");
}
{
  const tr = logic("audio-trimmer");
  const chan = [Float32Array.from({ length: 1000 }, (_, i) => i / 1000)];
  const sliced = tr.slice(chan, 1000, -5, 0.5, 1);
  check("trimmer clamps negative start to 0", sliced[0].length === 500 && sliced[0][0] === 0, String(sliced[0].length));
  let threw = false; try { tr.slice(chan, 1000, 0.8, 0.2, 1); } catch { threw = true; }
  check("trimmer rejects end <= start", threw);
}

// ── tools-b4-video.js ───────────────────────────────────────────
{
  const v2g = logic("video-to-gif");
  const pal = v2g.palette([[255, 0, 0], [255, 0, 0], [0, 0, 255], [0, 0, 255], [0, 255, 0], [0, 255, 0]]);
  check("video-to-gif median-cut palette finds the source colours", pal.length >= 3 && pal.some(c => c[0] > 200 && c[2] < 60), JSON.stringify(pal));
  const data = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]);
  const idx = v2g.dither(data, 2, 1, [[255, 0, 0], [0, 0, 255]]);
  check("video-to-gif dithering maps to palette indices", idx[0] === 0 && idx[1] === 1, Array.from(idx).join(","));
  const gif = v2g.encodeWithPalette(2, 1, [idx], 10, [[255, 0, 0], [0, 0, 255]]);
  check("palette GIF has GIF89a header", String.fromCharCode(gif[0], gif[1], gif[2], gif[3], gif[4], gif[5]) === "GIF89a");
  const i2g = logic("images-to-gif");
  const contain = i2g.fitRect(100, 100, 200, 100, "contain");
  check("images-to-gif letterboxes instead of stretching", contain.w === 100 && contain.h === 100 && contain.x === 50 && contain.y === 0, JSON.stringify(contain));
  const stretch = i2g.fitRect(100, 100, 200, 100, "stretch");
  check("images-to-gif stretch only when chosen", stretch.w === 200 && stretch.h === 100);
}

// ── tools-b11-charts.js ─────────────────────────────────────────
{
  const lc = logic("line-chart-image-maker");
  const pts = lc.linePoints([-10, 0, 10], 100, 100, 10);
  check("line chart: −10 plots inside the plot (was y=170)", pts[0].y === 90 && pts[2].y === 10 && pts.every(p => p.y >= 10 && p.y <= 90), JSON.stringify(pts));
  const bs = lc.barScale([-10, 10], 100);
  check("bar scale is signed for negative data", bs[0] === -100 && bs[1] === 100, JSON.stringify(bs));
}
{
  const fc = logic("flowchart-image-maker");
  const steps = fc.parseSteps("! Start\n? Pass?\n  Repeat the test\nCelebrate\n! End");
  check("flowchart decision captures its indented No branch", steps.length === 4 && steps[1].shape === "decision" && steps[1].noText === "Repeat the test", JSON.stringify(steps));
  check("flowchart layout widens when a branch exists", fc.flowLayout(steps).hasBranch === true && fc.flowLayout(steps).width === 1060);
  const plain = fc.parseSteps("A\nB");
  check("flowchart without branches stays narrow", fc.flowLayout(plain).width === 760);
}
{
  const tl = logic("timeline-image-maker");
  const xs = tl.resolveLabelXs([100, 105, 110, 400], 90);
  check("timeline labels are collision-resolved to ≥ min gap", xs[1] - xs[0] >= 90 && xs[2] - xs[1] >= 90, JSON.stringify(xs));
  check("timeline true positions unchanged in timelineX", tl.timelineX(1969, 1900, 2020, 1100, 70) > 600);
}
{
  const mm = logic("mind-map-image-maker");
  const map = mm.parseMindMap("Centre\n  Branch\n    a\n    b\n    c\n    d\n    e\n    f\n    g\n    h");
  check("mind map canvas grows with child count", mm.mindMapSize(map).height > 720, String(mm.mindMapSize(map).height));
}
{
  const vn = logic("venn-diagram-maker");
  const v = vn.vennCalc(50, 40, 20);
  check("venn counts unchanged", v.onlyA === 30 && v.onlyB === 20 && v.union === 70, JSON.stringify(v));
}

// ── tools-b11-design.js ─────────────────────────────────────────
{
  const cs = logic("colour-scheme-from-photo");
  const px = [];
  for (let i = 0; i < 50; i++) px.push(255, 0, 0, 255);
  for (let i = 0; i < 50; i++) px.push(0, 0, 255, 255);
  const img = { data: new Uint8ClampedArray(px), width: 10, height: 10 };
  const tops = cs.topColours(img, 4);
  check("photo: top colours extracted with shares", tops.length === 2 && approx(tops[0].share, 50, 1) && tops.map(t => t.hex).includes("#FF0000") && tops.map(t => t.hex).includes("#0000FF"), JSON.stringify(tops));
  const ramp = cs.gradientMulti(["#000000", "#FFFFFF", "#000000"], 5);
  check("poster ramp is a single even 3-colour interpolation", ramp.length === 5 && ramp[2] === "#FFFFFF" && ramp[1] === "#808080" && ramp[3] === "#808080", ramp.join(","));
  const th = cs.themeFrom("#808080");
  check("theme: achromatic base does not recommend itself as accent", th.achromaticBase === true && th.accent !== "#808080", th.accent);
  const rec = cs.recolour({ data: new Uint8ClampedArray([100, 0, 0, 255]), width: 1, height: 1 }, "#000000", "#0000FF", 100);
  check("recolour feather band blends edge pixels", rec.img.data[0] < 100 && rec.img.data[2] > 0, Array.from(rec.img.data).join(","));
}

// ── tools-b11-media.js ──────────────────────────────────────────
{
  const fp = logic("background-music-fade-planner");
  const p = fp(300, 60, 5, 10, { crossfade: 10, voice: true, duckDb: -15 });
  check("fade plan: crossfade shortens the effective loop", p.effectiveLoop === 50 && p.loops === 6, JSON.stringify(p));
  check("fade plan: ducking level carried through", p.duckDb === -15);
  check("fade plan: copyable text mentions ducking + loops", fp.text(p, 300).indexOf("Duck the music to -15 dB") !== -1 && fp.text(p, 300).indexOf("Loop the track 6 times") !== -1, fp.text(p, 300));
}
{
  const sh = logic("subtitle-timing-shifter");
  const srt = "1\n00:00:03,000 --> 00:00:05,000\nToo early\n\n2\n00:00:04,000 --> 00:00:06,500\nStraddles zero\n";
  const r = sh.detailed(srt, -5);
  check("srt shift: cue ending at/before 0 is dropped, not zero-length", r.dropped === 1 && r.text.indexOf("Too early") === -1, r.text);
  check("srt shift: straddling cue clamps start to 0 and keeps its end", r.clamped === 1 && r.text.indexOf("00:00:00,000 --> 00:00:01,500") !== -1, r.text);
  check("srt shift: no zero-duration cues in output", !/--> 00:00:00,000\n/.test(r.text.replace("00:00:00,000 -->", "X")) && r.text.indexOf("00:00:00,000 --> 00:00:00,000") === -1, r.text);
}
{
  const ch = logic("video-chapter-list-maker");
  let threw = false; try { ch.makeChapters("0:00 Intro\n1:00 Middle"); } catch { threw = true; }
  check("chapters: fewer than 3 is an error (YouTube rule)", threw);
  const ok = ch.makeChapters("0:00 Intro\n0:05 Quick bit\n1:00 Middle\n2:00 End");
  check("chapters: 3+ accepted", ok.chapters.length === 4);
  check("chapters: sub-10s chapter warns", ok.warnings.some(w => w.indexOf("Intro") !== -1 && w.indexOf("5s") !== -1), JSON.stringify(ok.warnings));
}

// ── render smoke for the rebuilt/overridden tools ──────────────
for (const id of ["color-converter", "gradient-generator", "palette-generator", "contrast-checker", "text-shadow-generator", "css-button-generator", "css-clamp-generator", "noise-generator", "tone-generator", "metronome", "audio-trimmer", "flowchart-image-maker", "line-chart-image-maker", "mind-map-image-maker", "background-music-fade-planner", "subtitle-timing-shifter", "video-chapter-list-maker"]) {
  const root = window.document.createElement("div");
  let err = null;
  try { TK.tools[id].render(root); } catch (e) { err = e; }
  check("render " + id, !err && root.children.length > 0, err ? err.message : "empty");
}

console.log(`audit-fixes-c: ${passed} passed, ${failed} failed`);
if (failures.length) { console.log(failures.map(f => "  ✗ " + f).join("\n")); process.exit(1); }
process.exit(0);
