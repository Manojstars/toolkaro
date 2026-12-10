// Batch 3 image-effects tools — original implementations on the TK scaffolds.
// Every tool works locally on Canvas 2D. Pixel logic functions operate on
// plain ImageData-like objects {data, width, height} so they can be tested
// without a browser, and they mutate + return that object unless noted.
(function () {
  "use strict";

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function hexToRgb(hex) {
    var m = String(hex || "#000000").replace("#", "");
    if (m.length === 3) m = m[0] + m[0] + m[1] + m[1] + m[2] + m[2];
    var n = parseInt(m, 16);
    if (isNaN(n)) n = 0;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function rgbToHex(r, g, b) {
    function p(v) { return ("0" + clamp(Math.round(v), 0, 255).toString(16)).slice(-2); }
    return ("#" + p(r) + p(g) + p(b)).toUpperCase();
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2;
    if (mx !== mn) {
      var d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: h, s: s, l: l };
  }
  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    var r, g, b;
    if (s === 0) { r = g = b = l; }
    else {
      var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
      function hue(p2, q2, t) {
        if (t < 0) t += 1; if (t > 1) t -= 1;
        if (t < 1 / 6) return p2 + (q2 - p2) * 6 * t;
        if (t < 1 / 2) return q2;
        if (t < 2 / 3) return p2 + (q2 - p2) * (2 / 3 - t) * 6;
        return p2;
      }
      r = hue(p, q, h + 1 / 3); g = hue(p, q, h); b = hue(p, q, h - 1 / 3);
    }
    return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) };
  }
  function grayOf(d, i) { return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; }
  function copyData(img) {
    var out = new Uint8ClampedArray(img.data.length);
    for (var i = 0; i < img.data.length; i++) out[i] = img.data[i];
    return { data: out, width: img.width, height: img.height };
  }
  function eachPixel(img, fn) {
    var d = img.data;
    for (var i = 0; i < d.length; i += 4) fn(d, i);
    return img;
  }
  // Shared 3x3 (or NxN odd) convolution over RGB; alpha untouched.
  function convolve(img, kernel, size, divisor, offset) {
    var src = copyData(img), d = img.data, s = src.data, w = img.width, h = img.height;
    var half = Math.floor(size / 2), div = divisor || 1, off = offset || 0;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var r = 0, g = 0, b = 0, ki = 0;
      for (var ky = -half; ky <= half; ky++) for (var kx = -half; kx <= half; kx++) {
        var sx = clamp(x + kx, 0, w - 1), sy = clamp(y + ky, 0, h - 1), si = (sy * w + sx) * 4, kv = kernel[ki++];
        r += s[si] * kv; g += s[si + 1] * kv; b += s[si + 2] * kv;
      }
      var oi = (y * w + x) * 4;
      d[oi] = r / div + off; d[oi + 1] = g / div + off; d[oi + 2] = b / div + off;
    }
    return img;
  }
  function boxBlur(img, radius) {
    radius = Math.max(0, Math.floor(radius || 0));
    if (!radius) return img;
    // Separable blur via prefix sums: O(n) total, independent of radius
    // (horizontal pass then vertical pass, windows clipped at the edges).
    // Replaces the naive O(n*r^2) kernel that froze the tab on big photos.
    var w = img.width, h = img.height, d = img.data;
    var src = new Float32Array(d.length), tmp = new Float32Array(d.length);
    for (var i = 0; i < d.length; i++) src[i] = d[i];
    var x, y, ch, idx;
    // horizontal
    for (y = 0; y < h; y++) for (ch = 0; ch < 4; ch++) {
      var run = 0;
      var pref = new Float32Array(w + 1);
      for (x = 0; x < w; x++) { run += src[(y * w + x) * 4 + ch]; pref[x + 1] = run; }
      for (x = 0; x < w; x++) {
        var x0 = Math.max(0, x - radius), x1 = Math.min(w - 1, x + radius);
        tmp[(y * w + x) * 4 + ch] = (pref[x1 + 1] - pref[x0]) / (x1 - x0 + 1);
      }
    }
    // vertical
    for (x = 0; x < w; x++) for (ch = 0; ch < 4; ch++) {
      var run2 = 0;
      var pref2 = new Float32Array(h + 1);
      for (y = 0; y < h; y++) { run2 += tmp[(y * w + x) * 4 + ch]; pref2[y + 1] = run2; }
      for (y = 0; y < h; y++) {
        var y0 = Math.max(0, y - radius), y1 = Math.min(h - 1, y + radius);
        idx = (y * w + x) * 4 + ch;
        var v = (pref2[y1 + 1] - pref2[y0]) / (y1 - y0 + 1);
        if (ch < 3) d[idx] = v; // alpha copied through untouched below
      }
    }
    return img;
  }
  function blurRadiusForWidth(w) { return Math.max(6, Math.round((w || 0) * 0.02)); }
  function mulberry32(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function normRect(img, rect) {
    if (!rect) return { x: 0, y: 0, w: img.width, h: img.height };
    var x = clamp(Math.round(rect.x || 0), 0, img.width - 1), y = clamp(Math.round(rect.y || 0), 0, img.height - 1);
    return { x: x, y: y, w: clamp(Math.round(rect.w == null ? img.width - x : rect.w), 1, img.width - x), h: clamp(Math.round(rect.h == null ? img.height - y : rect.h), 1, img.height - y) };
  }
  function pixelateRegion(img, rect, block) {
    var rc = normRect(img, rect); block = Math.max(2, Math.floor(block || 8));
    var src = copyData(img), s = src.data, d = img.data, w = img.width;
    for (var by = rc.y; by < rc.y + rc.h; by += block) for (var bx = rc.x; bx < rc.x + rc.w; bx += block) {
      var r = 0, g = 0, b = 0, a = 0, n = 0, x, y;
      for (y = by; y < Math.min(by + block, rc.y + rc.h); y++) for (x = bx; x < Math.min(bx + block, rc.x + rc.w); x++) {
        var si = (y * w + x) * 4; r += s[si]; g += s[si + 1]; b += s[si + 2]; a += s[si + 3]; n++;
      }
      for (y = by; y < Math.min(by + block, rc.y + rc.h); y++) for (x = bx; x < Math.min(bx + block, rc.x + rc.w); x++) {
        var oi = (y * w + x) * 4; d[oi] = r / n; d[oi + 1] = g / n; d[oi + 2] = b / n; d[oi + 3] = a / n;
      }
    }
    return img;
  }
  function quantizedCounts(img, bin) {
    bin = bin || 32;
    var bins = {}, d = img.data, total = 0;
    for (var i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 10) continue;
      var key = Math.floor(d[i] / bin) + "," + Math.floor(d[i + 1] / bin) + "," + Math.floor(d[i + 2] / bin);
      var b = bins[key] || (bins[key] = { r: 0, g: 0, b: 0, count: 0 });
      b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; b.count++; total++;
    }
    return Object.keys(bins).map(function (k) {
      var b = bins[k];
      return { hex: rgbToHex(b.r / b.count, b.g / b.count, b.b / b.count), count: b.count, pct: total ? +(b.count / total * 100).toFixed(2) : 0 };
    }).sort(function (a, b2) { return b2.count - a.count; });
  }
  function medianCutPalette(img, n) {
    n = Math.max(1, Math.floor(n || 6));
    var px = [], d = img.data, i;
    for (i = 0; i < d.length; i += 4) if (d[i + 3] >= 10) px.push([d[i], d[i + 1], d[i + 2]]);
    if (!px.length) return [];
    var boxes = [{ px: px, count: px.length }];
    function avg(box) { var r = 0, g = 0, b = 0; box.px.forEach(function (q) { r += q[0]; g += q[1]; b += q[2]; }); var c = box.px.length || 1; return rgbToHex(r / c, g / c, b / c); }
    while (boxes.length < n) {
      var bi = -1, bRange = -1, bCh = 0;
      boxes.forEach(function (box, idx) {
        if (box.px.length < 2) return;
        var mn = [255, 255, 255], mx = [0, 0, 0];
        box.px.forEach(function (q) { for (var c = 0; c < 3; c++) { if (q[c] < mn[c]) mn[c] = q[c]; if (q[c] > mx[c]) mx[c] = q[c]; } });
        for (var c2 = 0; c2 < 3; c2++) if (mx[c2] - mn[c2] > bRange) { bRange = mx[c2] - mn[c2]; bi = idx; bCh = c2; }
      });
      if (bi < 0 || bRange <= 0) break;
      var box = boxes.splice(bi, 1)[0];
      box.px.sort(function (a, b) { return a[bCh] - b[bCh]; });
      var mid = Math.floor(box.px.length / 2);
      boxes.push({ px: box.px.slice(0, mid), count: mid }, { px: box.px.slice(mid), count: box.px.length - mid });
    }
    return boxes.sort(function (a, b) { return b.count - a.count; }).map(avg);
  }
  function colourCounts(img, quantize) {
    var counts = {}, d = img.data, step = quantize ? 16 : 1;
    for (var i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 10) continue;
      var r = Math.round(d[i] / step) * step, g = Math.round(d[i + 1] / step) * step, b = Math.round(d[i + 2] / step) * step;
      var hex = rgbToHex(Math.min(255, r), Math.min(255, g), Math.min(255, b));
      counts[hex] = (counts[hex] || 0) + 1;
    }
    return Object.keys(counts).map(function (hex) { return { hex: hex, count: counts[hex] }; })
      .sort(function (a, b2) { return b2.count - a.count; });
  }

  var L = {};
  // ── Pixel logics ──────────────────────────────────────────────
  L["photo-editor"] = function (img, o) {
    o = o || {};
    var br = o.brightness || 0, cf = o.contrast == null ? 1 : o.contrast,
      sf = o.saturation == null ? 1 : o.saturation, hue = o.hue || 0;
    return eachPixel(img, function (d, i) {
      var r = (d[i] - 128) * cf + 128 + br, g = (d[i + 1] - 128) * cf + 128 + br, b = (d[i + 2] - 128) * cf + 128 + br;
      var hsl = rgbToHsl(clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255));
      var rgb = hslToRgb(hsl.h + hue, clamp(hsl.s * sf, 0, 1), hsl.l);
      d[i] = rgb.r; d[i + 1] = rgb.g; d[i + 2] = rgb.b;
    });
  };
  L["image-metadata"] = function (img) {
    var n = img.width * img.height, sr = 0, sg = 0, sb = 0, transparent = 0, d = img.data;
    for (var i = 0; i < d.length; i += 4) { sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; if (d[i + 3] < 255) transparent++; }
    return { width: img.width, height: img.height, pixels: n, megapixels: +(n / 1e6).toFixed(3),
      aspect: img.height ? +(img.width / img.height).toFixed(3) : 0,
      meanHex: n ? rgbToHex(sr / n, sg / n, sb / n) : "#000000",
      mean: n ? { r: Math.round(sr / n), g: Math.round(sg / n), b: Math.round(sb / n) } : { r: 0, g: 0, b: 0 },
      transparentPixels: transparent, dominant: colourCounts(img, true).slice(0, 5) };
  };
  L["remove-image-metadata"] = function (img) {
    var out = copyData(img); out.stripped = true; out.exif = null; return out;
  };
  L["image-optimizer"] = function (candidates) {
    if (!candidates || !candidates.length) return null;
    var best = candidates[0];
    candidates.forEach(function (c) { if (c.bytes < best.bytes) best = c; });
    var worst = candidates[0];
    candidates.forEach(function (c) { if (c.bytes > worst.bytes) worst = c; });
    var orig = candidates._originalBytes || 0;
    return { best: best, worst: worst, savingPct: worst.bytes ? Math.round((1 - best.bytes / worst.bytes) * 100) : 0, tried: candidates.length, originalBytes: orig, savingVsOriginalPct: orig ? +((1 - best.bytes / orig) * 100).toFixed(1) : null, largerThanOriginal: orig ? best.bytes > orig : false };
  };
  L["blur-redact-image"] = function (img, rect, mode, block) {
    var rc = normRect(img, rect);
    var sub = { data: new Uint8ClampedArray(rc.w * rc.h * 4), width: rc.w, height: rc.h };
    var d = img.data, w = img.width, x, y;
    for (y = 0; y < rc.h; y++) for (x = 0; x < rc.w; x++) {
      var si = ((rc.y + y) * w + rc.x + x) * 4, di = (y * rc.w + x) * 4;
      sub.data[di] = d[si]; sub.data[di + 1] = d[si + 1]; sub.data[di + 2] = d[si + 2]; sub.data[di + 3] = d[si + 3];
    }
    if (mode === "solid" || mode === "solid-black" || mode === "solid-white") {
      var fill = mode === "solid-white" ? 255 : 0;
      for (var fi = 0; fi < sub.data.length; fi += 4) { sub.data[fi] = fill; sub.data[fi + 1] = fill; sub.data[fi + 2] = fill; sub.data[fi + 3] = 255; }
    } else if (mode === "pixelate") pixelateRegion(sub, null, block || Math.max(8, Math.round(img.width * 0.02)));
    else boxBlur(sub, blurRadiusForWidth(img.width));
    for (y = 0; y < rc.h; y++) for (x = 0; x < rc.w; x++) {
      var oi = ((rc.y + y) * w + rc.x + x) * 4, ii = (y * rc.w + x) * 4;
      d[oi] = sub.data[ii]; d[oi + 1] = sub.data[ii + 1]; d[oi + 2] = sub.data[ii + 2]; d[oi + 3] = sub.data[ii + 3];
    }
    return img;
  };
  L["pixelate-image-area"] = function (img, rect, block) { return pixelateRegion(img, rect, block || 12); };
  L["image-splitter"] = function (dim, o) {
    o = o || {}; var rows = Math.max(1, o.rows || 2), cols = Math.max(1, o.cols || 2), tiles = [];
    var tw = Math.floor(dim.width / cols), th = Math.floor(dim.height / rows);
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      tiles.push({ x: c * tw, y: r * th, w: c === cols - 1 ? dim.width - c * tw : tw, h: r === rows - 1 ? dim.height - r * th : th, row: r, col: c });
    }
    return tiles;
  };
  L["image-combiner"] = function (dims, mode, opts) {
    var horiz = mode !== "vertical", placements = [], off = 0, cross = 0;
    var norm = opts && opts.normalize && dims.length ? (horiz ? Math.min.apply(null, dims.map(function (d) { return d.h; })) : Math.min.apply(null, dims.map(function (d) { return d.w; }))) : 0;
    var scaled = dims.map(function (dm) {
      if (!norm) return { sw: dm.w, sh: dm.h };
      var f = horiz ? norm / dm.h : norm / dm.w;
      return { sw: Math.max(1, Math.round(dm.w * f)), sh: Math.max(1, Math.round(dm.h * f)) };
    });
    scaled.forEach(function (dm) { cross = Math.max(cross, horiz ? dm.sh : dm.sw); });
    scaled.forEach(function (dm) {
      placements.push(horiz ? { x: off, y: Math.round((cross - dm.sh) / 2), w: dm.sw, h: dm.sh } : { x: Math.round((cross - dm.sw) / 2), y: off, w: dm.sw, h: dm.sh });
      off += horiz ? dm.sw : dm.sh;
    });
    return horiz ? { width: off, height: cross, placements: placements } : { width: cross, height: off, placements: placements };
  };
  L["contact-sheet-maker"] = function (count, o) {
    o = o || {}; var cols = Math.max(1, o.cols || 3), cw = o.cellW || 240, ch = o.cellH || 180, lab = o.labelH == null ? 22 : o.labelH;
    var rows = Math.ceil(Math.max(0, count) / cols);
    return { rows: rows, cols: cols, width: cols * cw, height: rows * (ch + lab), cells: count, cellW: cw, cellH: ch, labelH: lab };
  };
  L["screenshot-studio"] = function (dim, o) {
    o = o || {}; var pad = o.padding == null ? 32 : o.padding, bar = o.barH == null ? 36 : o.barH, shadow = o.shadow == null ? 18 : o.shadow;
    return { width: dim.width + pad * 2 + shadow, height: dim.height + bar + pad * 2 + shadow, frameX: pad, frameY: pad + bar, barH: bar, shadow: shadow, shadowX: Math.round(shadow * 0.45), shadowY: Math.round(shadow * 0.55), padding: pad };
  };
  L["color-extractor"] = function (img, limit) { return quantizedCounts(img, 32).slice(0, limit || 12); };
  L["color-extractor"].quantizedCounts = quantizedCounts;
  L["palette-from-image"] = function (img, n) { return medianCutPalette(img, n || 6); };
  L["palette-from-image"].medianCut = medianCutPalette;
  L["image-compare"] = function (a, b) {
    var same = a.width === b.width && a.height === b.height, diff = 0, compared = 0;
    if (same) {
      for (var i = 0; i < a.data.length; i += 4) {
        compared++;
        if (Math.abs(a.data[i] - b.data[i]) > 8 || Math.abs(a.data[i + 1] - b.data[i + 1]) > 8 || Math.abs(a.data[i + 2] - b.data[i + 2]) > 8) diff++;
      }
    }
    return { sameSize: same, widthDiff: b.width - a.width, heightDiff: b.height - a.height,
      diffPixels: diff, comparedPixels: compared, diffPercent: compared ? +(diff / compared * 100).toFixed(2) : null };
  };
  var FILTERS = {
    none: null, warm: [18, 4, -16], cool: [-12, 2, 18], vivid: null, fade: null, mono: null, sunset: [26, -4, -26], forest: [-8, 16, -6]
  };
  L["image-filters"] = function (img, preset, strength) {
    strength = strength == null ? 1 : clamp(strength, 0, 1);
    if (strength < 1) { var orig = copyData(img); L["image-filters"]._apply(img, preset); for (var bi = 0; bi < img.data.length; bi++) img.data[bi] = orig.data[bi] + (img.data[bi] - orig.data[bi]) * strength; return img; }
    return L["image-filters"]._apply(img, preset);
  };
  L["image-filters"]._apply = function (img, preset) {
    if (preset === "mono") return eachPixel(img, function (d, i) { var g = grayOf(d, i); d[i] = d[i + 1] = d[i + 2] = g; });
    if (preset === "vivid") return eachPixel(img, function (d, i) {
      var hsl = rgbToHsl(d[i], d[i + 1], d[i + 2]); var rgb = hslToRgb(hsl.h, clamp(hsl.s * 1.5, 0, 1), hsl.l);
      d[i] = (rgb.r - 128) * 1.15 + 128; d[i + 1] = (rgb.g - 128) * 1.15 + 128; d[i + 2] = (rgb.b - 128) * 1.15 + 128;
    });
    if (preset === "fade") return eachPixel(img, function (d, i) { for (var k = 0; k < 3; k++) d[i + k] = d[i + k] * 0.75 + 42; });
    var off = FILTERS[preset] || [0, 0, 0];
    return eachPixel(img, function (d, i) { d[i] += off[0]; d[i + 1] += off[1]; d[i + 2] += off[2]; });
  };
  L["image-effects"] = function (img, effect, strength) {
    strength = strength == null ? 1 : strength;
    var scaleF = Math.max(0.25, (img.width || 1000) / 1000) * strength;
    var glitchShift = Math.max(1, Math.round(8 * scaleF)), chromShift = Math.max(1, Math.round(3 * scaleF));
    var src = copyData(img), s = src.data, d = img.data, w = img.width, h = img.height, x, y, oi, si;
    if (effect === "mirror") {
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { oi = (y * w + x) * 4; si = (y * w + (x < w / 2 ? x : w - 1 - x)) * 4; d[oi] = s[si]; d[oi + 1] = s[si + 1]; d[oi + 2] = s[si + 2]; d[oi + 3] = s[si + 3]; }
    } else if (effect === "kaleidoscope") {
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { oi = (y * w + x) * 4; var sx = x < w / 2 ? x : w - 1 - x, sy = y < h / 2 ? y : h - 1 - y; si = (sy * w + sx) * 4; d[oi] = s[si]; d[oi + 1] = s[si + 1]; d[oi + 2] = s[si + 2]; d[oi + 3] = s[si + 3]; }
    } else if (effect === "glitch") {
      for (y = 0; y < h; y++) { var shift = (y % 24 < 6) ? glitchShift : 0; for (x = 0; x < w; x++) { oi = (y * w + x) * 4; si = (y * w + clamp(x - shift, 0, w - 1)) * 4; d[oi] = s[si]; d[oi + 1] = s[si + 1]; d[oi + 2] = s[si + 2]; } }
    } else if (effect === "chromatic") {
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { oi = (y * w + x) * 4; d[oi] = s[(y * w + clamp(x - chromShift, 0, w - 1)) * 4]; d[oi + 2] = s[(y * w + clamp(x + chromShift, 0, w - 1)) * 4 + 2]; }
    }
    return img;
  };
  L["duotone-effect"] = function (img, darkHex, lightHex) {
    var dk = hexToRgb(darkHex || "#1B2A4A"), lt = hexToRgb(lightHex || "#F5D67B");
    return eachPixel(img, function (d, i) { var t = grayOf(d, i) / 255; d[i] = dk.r + (lt.r - dk.r) * t; d[i + 1] = dk.g + (lt.g - dk.g) * t; d[i + 2] = dk.b + (lt.b - dk.b) * t; });
  };
  L["posterize-image"] = function (img, levels) {
    levels = clamp(Math.floor(levels || 4), 2, 32);
    return eachPixel(img, function (d, i) { for (var k = 0; k < 3; k++) d[i + k] = Math.round(d[i + k] / 255 * (levels - 1)) / (levels - 1) * 255; });
  };
  L["emboss-effect"] = function (img, strength, grayscale) {
    strength = strength == null ? 1 : strength;
    if (grayscale) eachPixel(img, function (d, i) { var g = grayOf(d, i); d[i] = d[i + 1] = d[i + 2] = g; });
    var k = [-2, -1, 0, -1, 1, 1, 0, 1, 2].map(function (v) { return v * strength; }); k[4] = 1;
    return convolve(img, k, 3, 1, 128);
  };
  L["edge-detection"] = function (img, threshold, invert) {
    threshold = threshold || 0;
    var src = copyData(img), s = src.data, d = img.data, w = img.width, h = img.height;
    function gv(x, y) { x = clamp(x, 0, w - 1); y = clamp(y, 0, h - 1); return grayOf(s, (y * w + x) * 4); }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var gx = -gv(x - 1, y - 1) - 2 * gv(x - 1, y) - gv(x - 1, y + 1) + gv(x + 1, y - 1) + 2 * gv(x + 1, y) + gv(x + 1, y + 1);
      var gy = -gv(x - 1, y - 1) - 2 * gv(x, y - 1) - gv(x + 1, y - 1) + gv(x - 1, y + 1) + 2 * gv(x, y + 1) + gv(x + 1, y + 1);
      var m = clamp(Math.sqrt(gx * gx + gy * gy), 0, 255); if (m < threshold) m = 0; if (invert) m = 255 - m;
      var oi = (y * w + x) * 4;
      d[oi] = d[oi + 1] = d[oi + 2] = m;
    }
    return img;
  };
  L["photo-pencil-sketch"] = function (img, radius) {
    var blurred = copyData(img);
    eachPixel(blurred, function (d, i) { var g = 255 - grayOf(d, i); d[i] = d[i + 1] = d[i + 2] = g; });
    boxBlur(blurred, arguments.length && typeof arguments[1] === "number" ? clamp(Math.round(arguments[1]), 1, 10) : 3);
    return eachPixel(img, function (d, i) {
      var g = grayOf(d, i), inv = blurred.data[i], denom = 255 - inv;
      var v = denom <= 0 ? 255 : clamp(g * 255 / denom, 0, 255);
      d[i] = d[i + 1] = d[i + 2] = v;
    });
  };
  L["halftone-generator"] = function (img, cell, colour) {
    cell = Math.max(2, Math.floor(cell || 6));
    var src = copyData(img), s = src.data, d = img.data, w = img.width, h = img.height;
    for (var cy = 0; cy < h; cy += cell) for (var cx = 0; cx < w; cx += cell) {
      var x1 = Math.min(cx + cell, w), y1 = Math.min(cy + cell, h), sr = 0, sg = 0, sb = 0, n = 0, xx, yy;
      for (yy = cy; yy < y1; yy++) for (xx = cx; xx < x1; xx++) { var si = (yy * w + xx) * 4; sr += s[si]; sg += s[si + 1]; sb += s[si + 2]; n++; }
      var ar = sr / n, ag = sg / n, ab = sb / n;
      var dark = 1 - (0.299 * ar + 0.587 * ag + 0.114 * ab) / 255, rad = dark * cell / 2;
      for (var y = cy; y < y1; y++) for (var x = cx; x < x1; x++) {
        var dx = x - (cx + cell / 2) + 0.5, dy = y - (cy + cell / 2) + 0.5, oi = (y * w + x) * 4, inside = dx * dx + dy * dy <= rad * rad;
        if (colour) { d[oi] = inside ? ar : 245; d[oi + 1] = inside ? ag : 245; d[oi + 2] = inside ? ab : 245; }
        else { var v = inside ? 20 : 245; d[oi] = d[oi + 1] = d[oi + 2] = v; }
      }
    }
    return img;
  };
  L["colorize-image"] = function (img, lowHex, midHex, highHex) {
    var lo = hexToRgb(lowHex || "#20304F"), mid = hexToRgb(midHex || "#C96F2E"), hi = hexToRgb(highHex || "#F7E8C3");
    return eachPixel(img, function (d, i) {
      var t = grayOf(d, i) / 255, a = t < 0.5 ? lo : mid, b = t < 0.5 ? mid : hi, f = t < 0.5 ? t * 2 : (t - 0.5) * 2;
      d[i] = a.r + (b.r - a.r) * f; d[i + 1] = a.g + (b.g - a.g) * f; d[i + 2] = a.b + (b.b - a.b) * f;
    });
  };
  L["vignette-effect"] = function (img, strength, radius0) {
    strength = strength == null ? 0.55 : strength; radius0 = radius0 == null ? 0 : clamp(radius0, 0, 0.95);
    var w = img.width, h = img.height, cx = w / 2, cy = h / 2, maxD = Math.sqrt(cx * cx + cy * cy), d = img.data;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var dist = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)) / maxD;
      var t = clamp((dist - radius0) / (1 - radius0 || 1), 0, 1), smooth = t * t * (3 - 2 * t);
      var f = 1 - strength * smooth, oi = (y * w + x) * 4;
      d[oi] *= f; d[oi + 1] *= f; d[oi + 2] *= f;
    }
    return img;
  };
  L["film-grain"] = function (img, amount, seed) {
    var rnd = mulberry32(seed == null ? 42 : seed); amount = amount == null ? 24 : amount;
    return eachPixel(img, function (d, i) { var n = (rnd() - 0.5) * 2 * amount; d[i] += n; d[i + 1] += n; d[i + 2] += n; });
  };
  L["blur-image"] = function (img, radius) { return boxBlur(img, radius == null ? 2 : radius); };
  L["blur-image"].blurRadiusForWidth = blurRadiusForWidth;
  L["sharpen-image"] = function (img, amount, radius) {
    if (amount == null && radius == null) return convolve(img, [0, -1, 0, -1, 5, -1, 0, -1, 0], 3, 1, 0);
    amount = amount == null ? 1 : amount; radius = radius == null ? 1 : clamp(Math.round(radius), 1, 5);
    var blurred = copyData(img); boxBlur(blurred, radius);
    return eachPixel(img, function (d, i) { for (var k = 0; k < 3; k++) d[i + k] = d[i + k] + amount * (d[i + k] - blurred.data[i + k]); });
  };
  L["gamma-correction"] = function (img, gamma) {
    gamma = gamma || 1; var inv = 1 / gamma;
    return eachPixel(img, function (d, i) { for (var k = 0; k < 3; k++) d[i + k] = 255 * Math.pow(d[i + k] / 255, inv); });
  };
  L["hue-shift"] = function (img, deg) {
    return eachPixel(img, function (d, i) { var hsl = rgbToHsl(d[i], d[i + 1], d[i + 2]); var rgb = hslToRgb(hsl.h + (deg || 0), hsl.s, hsl.l); d[i] = rgb.r; d[i + 1] = rgb.g; d[i + 2] = rgb.b; });
  };
  L["solarize-image"] = function (img, threshold) {
    threshold = threshold == null ? 128 : threshold;
    return eachPixel(img, function (d, i) { for (var k = 0; k < 3; k++) if (d[i + k] > threshold) d[i + k] = 255 - d[i + k]; });
  };
  var CB_MATRICES = {
    deuteranopia: [0.625, 0.375, 0, 0.7, 0.3, 0, 0, 0.3, 0.7],
    protanopia: [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758],
    tritanopia: [0.95, 0.05, 0, 0, 0.433, 0.567, 0, 0.475, 0.525],
    achromatopsia: [0.299, 0.587, 0.114, 0.299, 0.587, 0.114, 0.299, 0.587, 0.114],
    deuteranomaly: [0.85, 0.15, 0, 0.88, 0.12, 0, 0, 0.12, 0.88],
    protanomaly: [0.83, 0.17, 0, 0.83, 0.17, 0, 0, 0.10, 0.90],
    tritanomaly: [0.97, 0.03, 0, 0, 0.66, 0.34, 0, 0.19, 0.81]
  };
  L["color-blindness-simulator"] = function (img, type) {
    var m = CB_MATRICES[type] || CB_MATRICES.deuteranopia;
    return eachPixel(img, function (d, i) {
      var r = d[i], g = d[i + 1], b = d[i + 2];
      d[i] = r * m[0] + g * m[1] + b * m[2]; d[i + 1] = r * m[3] + g * m[4] + b * m[5]; d[i + 2] = r * m[6] + g * m[7] + b * m[8];
    });
  };
  L["image-viewer"] = function (dim, zoom) {
    zoom = clamp(zoom || 1, 0.1, 8);
    return { width: Math.round(dim.width * zoom), height: Math.round(dim.height * zoom), zoom: zoom };
  };
  L["image-viewer"].fitZoom = function (dim, cw, ch) { if (!dim.width || !dim.height) return 1; return clamp(Math.min(1, cw / dim.width, ch / dim.height), 0.05, 8); };
  L["image-flipper"] = function (img, axis) {
    var src = copyData(img), s = src.data, d = img.data, w = img.width, h = img.height;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var sx = axis === "vertical" ? x : w - 1 - x, sy = axis === "vertical" ? h - 1 - y : y;
      var oi = (y * w + x) * 4, si = (sy * w + sx) * 4;
      d[oi] = s[si]; d[oi + 1] = s[si + 1]; d[oi + 2] = s[si + 2]; d[oi + 3] = s[si + 3];
    }
    return img;
  };
  L["image-border-frame"] = function (img, bw, hex) {
    bw = Math.max(0, Math.floor(bw == null ? 8 : bw));
    var c = hexToRgb(hex || "#111111"), W = img.width + bw * 2, H = img.height + bw * 2;
    var out = { data: new Uint8ClampedArray(W * H * 4), width: W, height: H };
    for (var i = 0; i < out.data.length; i += 4) { out.data[i] = c.r; out.data[i + 1] = c.g; out.data[i + 2] = c.b; out.data[i + 3] = 255; }
    for (var y = 0; y < img.height; y++) for (var x = 0; x < img.width; x++) {
      var si = (y * img.width + x) * 4, oi = ((y + bw) * W + x + bw) * 4;
      out.data[oi] = img.data[si]; out.data[oi + 1] = img.data[si + 1]; out.data[oi + 2] = img.data[si + 2]; out.data[oi + 3] = img.data[si + 3];
    }
    return out;
  };
  L["rounded-corners-image"] = function (img, radius) {
    var maxR = Math.min(img.width, img.height) / 2;
    radius = radius == null ? maxR / 2 : clamp(radius, 0, maxR);
    var w = img.width, h = img.height, d = img.data;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var cx = clamp(x + 0.5, radius, w - radius), cy = clamp(y + 0.5, radius, h - radius);
      var dx = (x + 0.5) - cx, dy = (y + 0.5) - cy;
      var dist = Math.sqrt(dx * dx + dy * dy) - radius;
      var cov = clamp(0.5 - dist, 0, 1), oi = (y * w + x) * 4 + 3;
      d[oi] = Math.round(d[oi] * cov);
    }
    return img;
  };
  L["rounded-corners-image"].clampRadius = function (radius, w, h) { return clamp(radius == null ? Math.min(w, h) / 4 : radius, 0, Math.min(w, h) / 2); };
  L["circle-crop"] = function (img) {
    var w = img.width, h = img.height, cx = (w - 1) / 2, cy = (h - 1) / 2, r = Math.min(w, h) / 2, d = img.data;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var dx = x - cx, dy = y - cy;
      // Anti-aliased edge: coverage ramps over the half-pixel straddling r.
      var cov = clamp((r - Math.sqrt(dx * dx + dy * dy)) * 2 + 0.5, 0, 1), oi = (y * w + x) * 4 + 3;
      if (Math.sqrt(dx * dx + dy * dy) > r) cov = 0;
      d[oi] = Math.round(d[oi] * cov);
    }
    return img;
  };
  L["circle-crop"].squareSide = function (w, h) { return Math.min(w, h); };

  // ── Render scaffolding (DOM only; pixel work waits for a real file) ──
  function workspace(root, label, multiple) {
    var w = { files: [], imgs: [], urls: [] };
    var dz = TK.dropzone({ accept: "image/*", multiple: !!multiple, label: label || "Drop an image here or click to choose", onFiles: function (files) {
      w.files = files;
      var pending = files.length;
      files.forEach(function (f) {
        TK.loadImage(f).then(function (ld) {
          w.imgs.push(ld.img); w.urls.push(ld.url);
          if (--pending <= 0) {
            meta.textContent = files.map(function (x) { return x.name; }).join(", ");
            stage.hidden = false;
            if (w.onLoad) w.onLoad();
          }
        }).catch(function (e) { TK.toast(e.message); if (--pending <= 0 && w.imgs.length) { stage.hidden = false; if (w.onLoad) w.onLoad(); } });
      });
    } });
    root.appendChild(dz);
    var stage = TK.el('<div class="img-stage" hidden><p class="muted meta"></p><div class="tool-controls"></div><div class="tool-out"></div></div>');
    root.appendChild(stage);
    var meta = stage.querySelector(".meta");
    w.controls = stage.querySelector(".tool-controls"); w.out = stage.querySelector(".tool-out"); w.stage = stage;
    w.img = function () { return w.imgs[0] || null; };
    w.file = function () { return w.files[0] || null; };
    w.require = function () { if (!w.imgs.length) { TK.toast("Choose an image first"); return false; } return true; };
    w.draw = function (img) {
      img = img || w.imgs[0];
      var c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
      try { c.getContext("2d").drawImage(img, 0, 0); } catch (e) {}
      return c;
    };
    w.dataOf = function (canvas) {
      try { return canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height); } catch (e) { return null; }
    };
    w.showCanvas = function (canvas, name) {
      w.out.innerHTML = ""; w.out.appendChild(canvas);
      var b = TK.el('<div class="btn-row"><label class="fld inline"><span>Format</span><select class="fmt"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></label><button type="button" class="btn primary">Download</button></div>');
      b.querySelector(".btn").addEventListener("click", function () {
        var type = b.querySelector(".fmt").value;
        var base = (name || "toolkaro-image.png").replace(/\.png$/i, "");
        var ext = type === "image/jpeg" ? ".jpg" : type === "image/webp" ? ".webp" : ".png";
        var cc = canvas;
        if (type === "image/jpeg") { var bg = document.createElement("canvas"); bg.width = cc.width; bg.height = cc.height; var bx = bg.getContext("2d"); bx.fillStyle = "#ffffff"; bx.fillRect(0, 0, bg.width, bg.height); bx.drawImage(cc, 0, 0); cc = bg; }
        TK.canvasToBlob(cc, type, 0.92).then(function (blob) { if (blob) TK.download(blob, base + ext); });
      });
      w.out.appendChild(b);
    };
    return w;
  }
  function slider(label, cls, min, max, val, step) {
    return '<label class="fld inline"><span>' + label + ' <b class="' + cls + 'v">' + val + '</b></span><input type="range" class="' + cls + '" min="' + min + '" max="' + max + '" value="' + val + '" step="' + (step || 1) + '"></label>';
  }
  function bindSlider(w, cls, fn) {
    var s = w.controls.querySelector("." + cls); if (!s) return null;
    s.addEventListener("input", function () { var v = w.controls.querySelector("." + cls + "v"); if (v) v.textContent = s.value; if (fn) fn(parseFloat(s.value)); });
    return s;
  }
  function numVal(w, cls, def) { var n = w.controls.querySelector("." + cls); var v = n ? parseFloat(n.value) : NaN; return isNaN(v) ? def : v; }
  function selVal(w, cls, def) { var n = w.controls.querySelector("." + cls); return n ? n.value : def; }
  // Generic pixel-effect tool: controls HTML + read(canvasData, controls) mutator.
  function effectTool(root, controlsHtml, apply, name) {
    var w = workspace(root);
    w.controls.innerHTML = controlsHtml + '<button type="button" class="btn primary go">Apply</button><p class="muted">Working size is capped at 2400 px on the longest side so large phone photos stay fast.</p>';
    w.controls.querySelector(".go").addEventListener("click", function () {
      if (!w.require()) return;
      var full = w.draw();
      var c = full;
      if (Math.max(full.width, full.height) > 2400) {
        var sc = 2400 / Math.max(full.width, full.height);
        c = document.createElement("canvas"); c.width = Math.round(full.width * sc); c.height = Math.round(full.height * sc);
        try { c.getContext("2d").drawImage(full, 0, 0, c.width, c.height); } catch (e) {}
      }
      var data = w.dataOf(c);
      if (!data) { TK.toast("Canvas is not available here"); return; }
      try { apply({ data: data.data, width: data.width, height: data.height }, w); } catch (e) { TK.toast(e.message); return; }
      try { c.getContext("2d").putImageData(data, 0, 0); } catch (e) {}
      w.showCanvas(c, name || "edited.png");
    });
    return w;
  }
  function infoList(w, pairs) {
    w.out.innerHTML = '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(String(p[1])) + "</strong><span>" + TK.esc(String(p[0])) + "</span></div>";
    }).join("") + "</div>";
  }

  // ── Tools ─────────────────────────────────────────────────────
  TK.register("photo-editor", function (root) {
    var w = workspace(root), state = { deg: 0, fh: false, fv: false };
    w.controls.innerHTML = slider("Brightness", "br", -100, 100, 0) + slider("Contrast", "ct", 20, 200, 100) + slider("Saturation", "st", 0, 200, 100) + slider("Hue", "hu", -180, 180, 0) +
      '<div class="btn-row"><button type="button" class="btn rl">Rotate left</button><button type="button" class="btn rr">Rotate right</button><button type="button" class="btn fh">Flip horizontal</button><button type="button" class="btn fv">Flip vertical</button><button type="button" class="btn primary go">Apply & preview</button><button type="button" class="btn ghost reset">Reset</button></div><canvas class="work-canvas"></canvas><div class="btn-row"><label class="fld inline"><span>Format</span><select class="savefmt"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></label><button type="button" class="btn primary save">Download result</button></div>';
    var liveTimer = null;
    ["br", "ct", "st", "hu"].forEach(function (c) { bindSlider(w, c, function () { clearTimeout(liveTimer); liveTimer = setTimeout(function () { if (w.img()) render(); }, 180); }); });
    var canvas = w.controls.querySelector(".work-canvas");
    function render() {
      if (!w.img()) return;
      var src = w.draw(), data = w.dataOf(src); if (!data) return;
      L["photo-editor"]({ data: data.data, width: data.width, height: data.height },
        { brightness: numVal(w, "br", 0), contrast: numVal(w, "ct", 100) / 100, saturation: numVal(w, "st", 100) / 100, hue: numVal(w, "hu", 0) });
      try { src.getContext("2d").putImageData(data, 0, 0); } catch (e) {}
      var swap = state.deg % 180 !== 0;
      canvas.width = swap ? src.height : src.width; canvas.height = swap ? src.width : src.height;
      var ctx = canvas.getContext("2d");
      try { ctx.translate(canvas.width / 2, canvas.height / 2); ctx.rotate(state.deg * Math.PI / 180); ctx.scale(state.fh ? -1 : 1, state.fv ? -1 : 1); ctx.drawImage(src, -src.width / 2, -src.height / 2); } catch (e) {}
    }
    w.onLoad = render;
    w.controls.querySelector(".go").addEventListener("click", render);
    w.controls.querySelector(".rl").addEventListener("click", function () { state.deg = (state.deg + 270) % 360; render(); });
    w.controls.querySelector(".rr").addEventListener("click", function () { state.deg = (state.deg + 90) % 360; render(); });
    w.controls.querySelector(".fh").addEventListener("click", function () { state.fh = !state.fh; render(); });
    w.controls.querySelector(".fv").addEventListener("click", function () { state.fv = !state.fv; render(); });
    w.controls.querySelector(".reset").addEventListener("click", function () { ["br", "ct", "st", "hu"].forEach(function (c) { var el = w.controls.querySelector("." + c); if (el) { el.value = c === "br" || c === "hu" ? 0 : 100; var v = w.controls.querySelector("." + c + "v"); if (v) v.textContent = el.value; } }); state.deg = 0; state.fh = state.fv = false; render(); });
    w.controls.querySelector(".save").addEventListener("click", function () { if (!w.require()) return; var type = w.controls.querySelector(".savefmt").value; var ext = type === "image/jpeg" ? "jpg" : type === "image/webp" ? "webp" : "png"; TK.canvasToBlob(canvas, type, 0.92).then(function (b) { if (b) TK.download(b, "photo-edited." + ext); }); });
  }, L["photo-editor"]);

  TK.register("screenshot-studio", function (root) {
    var w = workspace(root);
    w.controls.innerHTML = '<label class="fld inline"><span>Background</span><input type="color" class="bg" value="#E8EDF5"></label>' +
      '<label class="fld inline"><span>Padding</span><input type="number" class="pd" value="32" min="0" max="200"></label>' +
      '<label class="fld inline"><span>Address bar text</span><input class="url" value="example.com"></label>' +
      '<button type="button" class="btn primary go">Frame screenshot</button>';
    w.controls.querySelector(".go").addEventListener("click", function () {
      if (!w.require()) return;
      var img = w.img(), lay = L["screenshot-studio"]({ width: img.naturalWidth, height: img.naturalHeight }, { padding: numVal(w, "pd", 32), barH: Math.max(28, Math.min(56, Math.round(img.naturalWidth * 0.045))) });
      var c = document.createElement("canvas"); c.width = lay.width; c.height = lay.height;
      var ctx = c.getContext("2d");
      try {
        ctx.fillStyle = selVal(w, "bg", "#E8EDF5"); ctx.fillRect(0, 0, c.width, c.height);
        ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(lay.frameX + lay.shadowX, lay.frameY - lay.barH + lay.shadowY, img.naturalWidth, img.naturalHeight + lay.barH);
        ctx.fillStyle = "#FFFFFF"; ctx.fillRect(lay.frameX, lay.frameY - lay.barH, img.naturalWidth, img.naturalHeight + lay.barH);
        ctx.fillStyle = "#DEE3EA"; ctx.fillRect(lay.frameX, lay.frameY - lay.barH, img.naturalWidth, lay.barH);
        ["#FF5F57", "#FEBC2E", "#28C840"].forEach(function (col, i) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(lay.frameX + 16 + i * 20, lay.frameY - lay.barH / 2, 6, 0, 7); ctx.fill(); });
        ctx.fillStyle = "#FFFFFF"; ctx.fillRect(lay.frameX + 76, lay.frameY - lay.barH + 7, Math.max(80, img.naturalWidth - 92), lay.barH - 14);
        ctx.fillStyle = "#445"; ctx.font = "13px system-ui"; ctx.fillText(selVal(w, "url", ""), lay.frameX + 84, lay.frameY - lay.barH / 2 + 4);
        ctx.drawImage(img, lay.frameX, lay.frameY);
      } catch (e) {}
      w.showCanvas(c, "screenshot-framed.png");
    });
  }, L["screenshot-studio"]);

  TK.register("image-metadata", function (root) {
    var w = workspace(root);
    w.onLoad = function () {
      var c = w.draw(), data = w.dataOf(c); if (!data) return;
      var m = L["image-metadata"]({ data: data.data, width: data.width, height: data.height });
      var f = w.file();
      infoList(w, [["Width", m.width + " px"], ["Height", m.height + " px"], ["Megapixels", m.megapixels], ["Aspect ratio", m.aspect],
        ["File type", f ? (f.type || "unknown") : "—"], ["File size", f ? TK.fmtBytes(f.size) : "—"],
        ["Average colour", m.meanHex], ["Transparent pixels", m.transparentPixels],
        ["Most common colour (approx. bucket)", m.dominant.length ? m.dominant[0].hex + " (" + m.dominant[0].count + " px)" : "—"]]);
      var f2 = w.file();
      if (f2 && f2.arrayBuffer) f2.arrayBuffer().then(function (ab) {
        var bytes = new Uint8Array(ab.slice(0, 65536)), hasExif = false;
        for (var i = 0; i + 5 < bytes.length; i++) if (bytes[i] === 0x45 && bytes[i + 1] === 0x78 && bytes[i + 2] === 0x69 && bytes[i + 3] === 0x66) { hasExif = true; break; }
        var note = TK.el('<p class="muted">' + (hasExif ? "This file contains an EXIF header — use Remove Image Metadata or an EXIF viewer for camera/GPS details." : "No EXIF header found in the first 64 KB of this file. This tool reports dimensions and colour stats, not camera metadata.") + "</p>");
        w.out.appendChild(note);
      }).catch(function () {});
    };
  }, L["image-metadata"]);

  TK.register("remove-image-metadata", function (root) {
    var w = workspace(root);
    w.controls.innerHTML = '<p class="muted">Re-drawing the picture onto a fresh canvas drops EXIF, GPS, camera and software tags — only the pixels are kept.</p><button type="button" class="btn primary go">Download clean copy</button>';
    w.controls.querySelector(".go").addEventListener("click", function () {
      if (!w.require()) return;
      var srcType = w.file() ? w.file().type : "";
      var type = srcType === "image/png" ? "image/png" : srcType === "image/webp" ? "image/webp" : "image/jpeg";
      TK.canvasToBlob(w.draw(), type, 0.92).then(function (b) { if (b) TK.download(b, type === "image/png" ? "clean.png" : type === "image/webp" ? "clean.webp" : "clean.jpg"); });
      w.out.innerHTML = "<p>✓ Clean copy downloading. The new file was encoded from pixels only, so it carries no EXIF or location data." + (srcType && srcType !== type ? " Note: the original format (" + TK.esc(srcType) + ") cannot be re-encoded by the canvas, so the clean copy is " + type.split("/")[1].toUpperCase() + " at quality 92." : " Re-encoded as " + type.split("/")[1].toUpperCase() + " at quality 92.") + "</p>";
    });
  }, L["remove-image-metadata"]);

  TK.register("image-optimizer", function (root) {
    var w = workspace(root);
    w.controls.innerHTML = '<button type="button" class="btn primary go">Try every setting</button>';
    w.controls.querySelector(".go").addEventListener("click", async function () {
      if (!w.require()) return;
      var c = w.draw(), tries = [];
      var combos = [["image/jpeg", 0.6, 1], ["image/jpeg", 0.8, 1], ["image/jpeg", 0.9, 1], ["image/webp", 0.6, 1], ["image/webp", 0.8, 1], ["image/png", 1, 1], ["image/jpeg", 0.8, 0.75], ["image/jpeg", 0.8, 0.5], ["image/webp", 0.8, 0.5]];
      for (var i = 0; i < combos.length; i++) {
        var cc = c;
        if (combos[i][2] < 1) { cc = document.createElement("canvas"); cc.width = Math.max(1, Math.round(c.width * combos[i][2])); cc.height = Math.max(1, Math.round(c.height * combos[i][2])); cc.getContext("2d").drawImage(c, 0, 0, cc.width, cc.height); }
        var blob = await TK.canvasToBlob(cc, combos[i][0], combos[i][1]);
        if (blob) tries.push({ label: combos[i][0].split("/")[1].toUpperCase() + " q" + Math.round(combos[i][1] * 100) + (combos[i][2] < 1 ? " @" + Math.round(combos[i][2] * 100) + "%" : ""), bytes: blob.size, blob: blob, type: combos[i][0] });
      }
      var cand = tries.map(function (t) { return { label: t.label, bytes: t.bytes }; }); cand._originalBytes = w.file().size;
      var res = L["image-optimizer"](cand);
      if (!res) return;
      var best = tries.filter(function (t) { return t.label === res.best.label; })[0];
      w.out.innerHTML = "<p>Smallest: <strong>" + TK.esc(res.best.label) + "</strong> at " + TK.fmtBytes(res.best.bytes) + " — " + (res.largerThanOriginal ? "<strong>larger</strong> than your original " + TK.fmtBytes(w.file().size) + " (no setting beat it)" : res.savingVsOriginalPct + "% smaller than your original " + TK.fmtBytes(w.file().size)) + ".</p>" +
        tries.map(function (t) { return "<p class='muted'>" + TK.esc(t.label) + ": " + TK.fmtBytes(t.bytes) + "</p>"; }).join("");
      var b = TK.el('<button type="button" class="btn primary">Download smallest</button>');
      b.addEventListener("click", function () { TK.download(best.blob, "optimized." + (best.type === "image/png" ? "png" : best.type === "image/webp" ? "webp" : "jpg")); });
      w.out.appendChild(b);
    });
  }, L["image-optimizer"]);

  function rectControls(w) {
    return '<label class="fld inline"><span>X</span><input type="number" class="rx" value="0" min="0"></label><label class="fld inline"><span>Y</span><input type="number" class="ry" value="0" min="0"></label>' +
      '<label class="fld inline"><span>Width</span><input type="number" class="rw" value="200" min="1"></label><label class="fld inline"><span>Height</span><input type="number" class="rh" value="120" min="1"></label>';
  }
  function readRect(w) { return { x: numVal(w, "rx", 0), y: numVal(w, "ry", 0), w: numVal(w, "rw", 200), h: numVal(w, "rh", 120) }; }

  TK.register("blur-redact-image", function (root) {
    var w = effectTool(root, rectControls() + '<label class="fld inline"><span>Mode</span><select class="mode"><option value="solid">Solid black (safest)</option><option value="solid-white">Solid white</option><option value="pixelate">Pixelate</option><option value="blur">Blur (casual hiding only)</option></select></label>' +
      '<p class="muted">Pick the rectangle that covers the face, plate or text you want to hide, then apply. Solid fill is the only safe redaction — blur and pixelate can sometimes be partly reversed, so use them only for casual hiding. Blur strength scales with image size. Repeat on the result for more areas.</p>',
      function (d, ww) { L["blur-redact-image"](d, readRect(ww), selVal(ww, "mode", "solid")); }, "redacted.png");
  }, L["blur-redact-image"]);

  TK.register("pixelate-image-area", function (root) {
    var w = effectTool(root, rectControls() + slider("Block size", "blk", 3, 60, 14),
      function (d, ww) { L["pixelate-image-area"](d, readRect(ww), numVal(ww, "blk", 14)); }, "pixelated-area.png");
    bindSlider(w, "blk");
  }, L["pixelate-image-area"]);

  TK.register("image-splitter", function (root) {
    var w = workspace(root);
    w.controls.innerHTML = '<label class="fld inline"><span>Rows</span><input type="number" class="rows" value="2" min="1" max="12"></label><label class="fld inline"><span>Columns</span><input type="number" class="cols" value="2" min="1" max="12"></label><button type="button" class="btn primary go">Split & download ZIP</button>';
    w.controls.querySelector(".go").addEventListener("click", async function () {
      if (!w.require()) return;
      if (typeof JSZip === "undefined") { TK.toast("ZIP library is still loading — try again in a moment"); return; }
      var img = w.img(), tiles = L["image-splitter"]({ width: img.naturalWidth, height: img.naturalHeight }, { rows: numVal(w, "rows", 2), cols: numVal(w, "cols", 2) });
      var zip = new JSZip();
      for (var i = 0; i < tiles.length; i++) {
        var t = tiles[i], c = document.createElement("canvas"); c.width = t.w; c.height = t.h;
        try { c.getContext("2d").drawImage(img, t.x, t.y, t.w, t.h, 0, 0, t.w, t.h); } catch (e) {}
        zip.file("tile-r" + (t.row + 1) + "-c" + (t.col + 1) + ".png", await TK.canvasToBlob(c, "image/png"));
      }
      TK.download(await zip.generateAsync({ type: "blob" }), "image-tiles.zip");
      w.out.innerHTML = "<p>✓ " + tiles.length + " tiles are downloading as image-tiles.zip.</p>";
    });
  }, L["image-splitter"]);

  TK.register("image-combiner", function (root) {
    var w = workspace(root, "Drop two or more images to combine", true);
    w.controls.innerHTML = '<label class="fld inline"><span>Layout</span><select class="mode"><option value="horizontal">Side by side</option><option value="vertical">Stacked</option></select></label><label class="fld inline"><span>Gap (px)</span><input type="number" class="gap" value="8" min="0" max="200"></label><label class="chk"><input type="checkbox" class="norm" checked> Match sizes (scale to smallest)</label><label class="fld inline"><span>Background</span><input type="color" class="bgc" value="#ffffff"></label><button type="button" class="btn primary go">Combine</button>';
    w.controls.querySelector(".go").addEventListener("click", function () {
      if (w.imgs.length < 2) { TK.toast("Choose at least two images"); return; }
      var dims = w.imgs.map(function (im) { return { w: im.naturalWidth, h: im.naturalHeight }; });
      var lay = L["image-combiner"](dims, selVal(w, "mode", "horizontal"), { normalize: w.controls.querySelector(".norm").checked }), gap = numVal(w, "gap", 8);
      var horiz = selVal(w, "mode", "horizontal") !== "vertical";
      var c = document.createElement("canvas");
      c.width = lay.width + (horiz ? gap * (dims.length - 1) : 0); c.height = lay.height + (horiz ? 0 : gap * (dims.length - 1));
      var ctx = c.getContext("2d");
      try { ctx.fillStyle = selVal(w, "bgc", "#ffffff"); ctx.fillRect(0, 0, c.width, c.height); lay.placements.forEach(function (p, i) { ctx.drawImage(w.imgs[i], horiz ? p.x + i * gap : p.x, horiz ? p.y : p.y + i * gap, p.w, p.h); }); } catch (e) {}
      w.showCanvas(c, "combined.png");
    });
  }, L["image-combiner"]);

  TK.register("contact-sheet-maker", function (root) {
    var w = workspace(root, "Drop several images to build a contact sheet", true);
    w.controls.innerHTML = '<label class="fld inline"><span>Columns</span><input type="number" class="cols" value="3" min="1" max="8"></label><label class="fld inline"><span>Cell width (px)</span><input type="number" class="cw" value="240" min="80" max="800"></label><label class="fld inline"><span>Cell height (px)</span><input type="number" class="ch" value="180" min="60" max="800"></label><button type="button" class="btn primary go">Build sheet</button>';
    w.controls.querySelector(".go").addEventListener("click", function () {
      if (!w.imgs.length) return;
      var lay = L["contact-sheet-maker"](w.imgs.length, { cols: numVal(w, "cols", 3), cellW: numVal(w, "cw", 240), cellH: numVal(w, "ch", 180) });
      var c = document.createElement("canvas"); c.width = lay.width; c.height = lay.height;
      var ctx = c.getContext("2d");
      try {
        ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, c.width, c.height); ctx.fillStyle = "#222"; ctx.font = "14px system-ui";
        w.imgs.forEach(function (im, i) {
          var col = i % lay.cols, row = Math.floor(i / lay.cols), x = col * lay.cellW, y = row * (lay.cellH + lay.labelH);
          var sc = Math.min(lay.cellW / im.naturalWidth, lay.cellH / im.naturalHeight, 1);
          var dw = im.naturalWidth * sc, dh = im.naturalHeight * sc;
          ctx.drawImage(im, x + (lay.cellW - dw) / 2, y + (lay.cellH - dh) / 2, dw, dh);
          var label = w.files[i] ? w.files[i].name : "image " + (i + 1);
          while (label.length > 4 && ctx.measureText(label).width > lay.cellW - 8) label = label.slice(0, label.length - 4) + "…";
          ctx.fillText(label, x + 4, y + lay.cellH + 16);
        });
      } catch (e) {}
      w.showCanvas(c, "contact-sheet.png");
    });
  }, L["contact-sheet-maker"]);

  TK.register("color-extractor", function (root) {
    var w = workspace(root);
    w.onLoad = function () {
      var data = w.dataOf(w.draw()); if (!data) return;
      var cols = L["color-extractor"]({ data: data.data, width: data.width, height: data.height }, 12);
      var total = data.width * data.height;
      w.out.innerHTML = cols.map(function (c) {
        return '<p><span style="display:inline-block;width:18px;height:18px;background:' + c.hex + ';border:1px solid #999;vertical-align:middle"></span> <strong>' + c.hex + "</strong> — " + c.count + " px (" + (c.count / total * 100).toFixed(1) + "%)</p>";
      }).join("") || "<p>No colours found.</p>";
    };
  }, L["color-extractor"]);

  TK.register("palette-from-image", function (root) {
    var w = workspace(root);
    w.controls.innerHTML = '<label class="fld inline"><span>Colours</span><input type="number" class="n" value="6" min="3" max="8"></label>';
    w.onLoad = function () { render(); };
    function render() {
      var data = w.dataOf(w.draw()); if (!data) return;
      var pal = L["palette-from-image"]({ data: data.data, width: data.width, height: data.height }, numVal(w, "n", 6));
      w.out.innerHTML = '<div style="display:flex;flex-wrap:wrap;gap:8px">' + pal.map(function (hex) {
        return '<div style="text-align:center"><div class="sw" data-hex="' + hex + '" title="Click to copy" style="width:72px;height:56px;background:' + hex + ';border:1px solid #999;border-radius:6px;cursor:pointer"></div><code>' + hex + "</code></div>";
      }).join("") + '</div><div class="btn-row"><button type="button" class="btn ghost cssvars">Copy CSS variables</button></div>';
      w.out.querySelectorAll(".sw").forEach(function (el) { el.addEventListener("click", function () { if (navigator.clipboard) navigator.clipboard.writeText(el.dataset.hex); TK.toast("Copied " + el.dataset.hex); }); });
      var cv = w.out.querySelector(".cssvars");
      if (cv) cv.addEventListener("click", function () { var css = ":root{\n" + pal.map(function (hx, i) { return "  --colour-" + (i + 1) + ": " + hx + ";"; }).join("\n") + "\n}"; if (navigator.clipboard) navigator.clipboard.writeText(css); TK.toast("CSS variables copied"); });
    }
    w.controls.querySelector(".n").addEventListener("input", function () { if (w.imgs.length) render(); });
  }, L["palette-from-image"]);

  TK.register("image-compare", function (root) {
    var w = workspace(root, "Drop the first image, then use the second picker below", false);
    var second = TK.el('<div></div>'); root.appendChild(second);
    var w2 = workspace(second, "Drop the second image here", false);
    var btn = TK.el('<button type="button" class="btn primary">Compare images</button>'); root.appendChild(btn);
    var out = TK.el('<div class="tool-out"></div>'); root.appendChild(out);
    btn.addEventListener("click", function () {
      if (!w.imgs.length || !w2.imgs.length) { TK.toast("Choose both images"); return; }
      var a = w.img(), b = w2.img();
      out.innerHTML = "";
      out.appendChild(TK.el("<p>First: " + a.naturalWidth + "×" + a.naturalHeight + " · " + TK.fmtBytes(w.file().size) + " &nbsp;|&nbsp; Second: " + b.naturalWidth + "×" + b.naturalHeight + " · " + TK.fmtBytes(w2.file().size) + "</p>"));
      if (a.naturalWidth === b.naturalWidth && a.naturalHeight === b.naturalHeight) {
        var da = w.dataOf(w.draw()), db = w2.dataOf(w2.draw());
        if (da && db) {
          var r = L["image-compare"]({ data: da.data, width: da.width, height: da.height }, { data: db.data, width: db.width, height: db.height });
          out.appendChild(TK.el("<p>Pixels that differ: <strong>" + r.diffPixels + "</strong> of " + r.comparedPixels + " (" + r.diffPercent + "%).</p>"));
          var c = w.draw(), ctx = c.getContext("2d"), idata = w.dataOf(c);
          if (idata) {
            for (var i = 0; i < idata.data.length; i += 4) if (Math.abs(da.data[i] - db.data[i]) > 8 || Math.abs(da.data[i + 1] - db.data[i + 1]) > 8 || Math.abs(da.data[i + 2] - db.data[i + 2]) > 8) { idata.data[i] = 255; idata.data[i + 1] = 40; idata.data[i + 2] = 40; }
            try { ctx.putImageData(idata, 0, 0); } catch (e) {}
            out.appendChild(TK.el("<p><strong>Difference highlight</strong> (red = changed):</p>"));
            out.appendChild(c);
            var dl = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download diff PNG</button></div>');
            dl.querySelector(".btn").addEventListener("click", function () { TK.canvasToBlob(c, "image/png").then(function (bl) { if (bl) TK.download(bl, "difference.png"); }); });
            out.appendChild(dl);
          }
        }
      } else out.appendChild(TK.el("<p>Size difference: width " + (b.naturalWidth - a.naturalWidth) + " px, height " + (b.naturalHeight - a.naturalHeight) + " px — pixel diff needs matching sizes.</p>"));
      var row = TK.el('<div style="display:flex;gap:10px;flex-wrap:wrap"></div>');
      [a, b].forEach(function (im) { var t = document.createElement("img"); t.src = im.src; t.style.maxWidth = "48%"; row.appendChild(t); });
      out.appendChild(row);
    });
  }, L["image-compare"]);

  TK.register("image-filters", function (root) {
    var presets = [["none", "Original"], ["warm", "Warm"], ["cool", "Cool"], ["vivid", "Vivid"], ["fade", "Fade"], ["mono", "Mono"], ["sunset", "Sunset"], ["forest", "Forest"]];
    var w = effectTool(root, '<label class="fld inline"><span>Preset</span><select class="preset">' + presets.map(function (p) { return '<option value="' + p[0] + '">' + p[1] + "</option>"; }).join("") + "</select></label>" + slider("Strength %", "str", 0, 100, 100),
      function (d, ww) { L["image-filters"](d, selVal(ww, "preset", "none"), numVal(ww, "str", 100) / 100); }, "filtered.png");
    bindSlider(w, "str");
  }, L["image-filters"]);

  TK.register("image-effects", function (root) {
    var w = effectTool(root, '<label class="fld inline"><span>Effect</span><select class="fx"><option value="mirror">Mirror (left → right)</option><option value="kaleidoscope">Kaleidoscope (mirror quadrants)</option><option value="glitch">Glitch shift</option><option value="chromatic">Chromatic aberration</option></select></label>' + slider("Strength %", "str", 10, 300, 100),
      function (d, ww) { L["image-effects"](d, selVal(ww, "fx", "mirror"), numVal(ww, "str", 100) / 100); }, "effect.png");
    bindSlider(w, "str");
  }, L["image-effects"]);

  TK.register("duotone-effect", function (root) {
    var w = effectTool(root, '<label class="fld inline"><span>Shadows</span><input type="color" class="dk" value="#1B2A4A"></label><label class="fld inline"><span>Highlights</span><input type="color" class="lt" value="#F5D67B"></label>',
      function (d, ww) { L["duotone-effect"](d, selVal(ww, "dk", "#1B2A4A"), selVal(ww, "lt", "#F5D67B")); }, "duotone.png");
  }, L["duotone-effect"]);

  TK.register("posterize-image", function (root) {
    var w = effectTool(root, slider("Levels per channel", "lv", 2, 32, 4), function (d, ww) { L["posterize-image"](d, numVal(ww, "lv", 4)); }, "posterized.png");
    bindSlider(w, "lv");
  }, L["posterize-image"]);

  TK.register("emboss-effect", function (root) { var w = effectTool(root, slider("Strength %", "str", 10, 300, 100) + '<label class="chk"><input type="checkbox" class="gs"> Greyscale relief</label>', function (d, ww) { L["emboss-effect"](d, numVal(ww, "str", 100) / 100, ww.controls.querySelector(".gs").checked); }, "embossed.png"); bindSlider(w, "str"); }, L["emboss-effect"]);
  TK.register("edge-detection", function (root) { var w = effectTool(root, slider("Threshold", "th", 0, 200, 0) + '<label class="chk"><input type="checkbox" class="inv"> Invert (dark lines on white)</label>', function (d, ww) { L["edge-detection"](d, numVal(ww, "th", 0), ww.controls.querySelector(".inv").checked); }, "edges.png"); bindSlider(w, "th"); }, L["edge-detection"]);
  TK.register("photo-pencil-sketch", function (root) { var w = effectTool(root, slider("Pencil softness (blur radius)", "rad", 1, 10, 3), function (d, ww) { L["photo-pencil-sketch"](d, numVal(ww, "rad", 3)); }, "pencil-sketch.png"); bindSlider(w, "rad"); }, L["photo-pencil-sketch"]);

  TK.register("halftone-generator", function (root) {
    var w = effectTool(root, slider("Dot cell size", "cell", 3, 24, 7) + '<label class="chk"><input type="checkbox" class="col"> Colour halftone</label>', function (d, ww) { L["halftone-generator"](d, numVal(ww, "cell", 7), ww.controls.querySelector(".col").checked); }, "halftone.png");
    bindSlider(w, "cell");
  }, L["halftone-generator"]);

  TK.register("colorize-image", function (root) {
    var w = effectTool(root, '<p class="muted">Gradient map / false-colour: this maps tones onto a three-colour gradient — it is not AI colourisation of black-and-white photos.</p><label class="fld inline"><span>Shadows</span><input type="color" class="lo" value="#20304F"></label><label class="fld inline"><span>Midtones</span><input type="color" class="mid" value="#C96F2E"></label><label class="fld inline"><span>Highlights</span><input type="color" class="hi" value="#F7E8C3"></label>',
      function (d, ww) { L["colorize-image"](d, selVal(ww, "lo", "#20304F"), selVal(ww, "mid", "#C96F2E"), selVal(ww, "hi", "#F7E8C3")); }, "colorized.png");
  }, L["colorize-image"]);

  TK.register("vignette-effect", function (root) {
    var w = effectTool(root, slider("Strength", "amt", 0, 100, 55) + slider("Start radius %", "rad", 0, 90, 0), function (d, ww) { L["vignette-effect"](d, numVal(ww, "amt", 55) / 100, numVal(ww, "rad", 0) / 100); }, "vignette.png");
    bindSlider(w, "amt"); bindSlider(w, "rad");
  }, L["vignette-effect"]);

  TK.register("film-grain", function (root) {
    var w = effectTool(root, slider("Amount", "amt", 0, 80, 24) + '<label class="fld inline"><span>Seed</span><input type="number" class="seed" value="42"></label>',
      function (d, ww) { L["film-grain"](d, numVal(ww, "amt", 24), numVal(ww, "seed", 42)); }, "grain.png");
    bindSlider(w, "amt");
  }, L["film-grain"]);

  TK.register("blur-image", function (root) {
    var w = effectTool(root, slider("Blur radius", "rad", 1, 12, 2), function (d, ww) { L["blur-image"](d, numVal(ww, "rad", 2)); }, "blurred.png");
    bindSlider(w, "rad");
  }, L["blur-image"]);

  TK.register("sharpen-image", function (root) { var w = effectTool(root, slider("Amount %", "amt", 10, 300, 100) + slider("Radius", "rad", 1, 5, 1), function (d, ww) { L["sharpen-image"](d, numVal(ww, "amt", 100) / 100, numVal(ww, "rad", 1)); }, "sharpened.png"); bindSlider(w, "amt"); bindSlider(w, "rad"); }, L["sharpen-image"]);

  TK.register("gamma-correction", function (root) {
    var w = effectTool(root, slider("Gamma", "gm", 20, 300, 100), function (d, ww) { L["gamma-correction"](d, numVal(ww, "gm", 100) / 100); }, "gamma.png");
    bindSlider(w, "gm");
  }, L["gamma-correction"]);

  TK.register("hue-shift", function (root) {
    var w = effectTool(root, slider("Shift (degrees)", "deg", -180, 180, 40), function (d, ww) { L["hue-shift"](d, numVal(ww, "deg", 40)); }, "hue-shifted.png");
    bindSlider(w, "deg");
  }, L["hue-shift"]);

  TK.register("solarize-image", function (root) {
    var w = effectTool(root, slider("Threshold", "th", 0, 255, 128), function (d, ww) { L["solarize-image"](d, numVal(ww, "th", 128)); }, "solarized.png");
    bindSlider(w, "th");
  }, L["solarize-image"]);

  TK.register("color-blindness-simulator", function (root) {
    var w = effectTool(root, '<label class="fld inline"><span>Simulate</span><select class="type"><option value="deuteranopia">Deuteranopia (green-blind)</option><option value="protanopia">Protanopia (red-blind)</option><option value="tritanopia">Tritanopia (blue-blind)</option><option value="deuteranomaly">Deuteranomaly (green-weak)</option><option value="protanomaly">Protanomaly (red-weak)</option><option value="tritanomaly">Tritanomaly (blue-weak)</option><option value="achromatopsia">Achromatopsia (no colour)</option></select></label><p class="muted">Preview how the image reads to a viewer with this type of colour-vision deficiency.</p>',
      function (d, ww) { L["color-blindness-simulator"](d, selVal(ww, "type", "deuteranopia")); }, "colour-vision-preview.png");
  }, L["color-blindness-simulator"]);

  TK.register("image-viewer", function (root) {
    var w = workspace(root);
    var zoom = 1;
    w.controls.innerHTML = '<div class="btn-row"><button type="button" class="btn zi">Zoom in</button><button type="button" class="btn zo">Zoom out</button><button type="button" class="btn zf">Fit</button><button type="button" class="btn z1">100%</button><span class="note zv">100%</span></div>';
    var view = TK.el('<div style="overflow:auto;max-height:70vh;border:1px solid #ccc"><img alt="Viewing image" style="max-width:none"></div>');
    w.out.appendChild(view);
    var im = view.querySelector("img");
    function apply() {
      if (!w.img()) return;
      var dim = L["image-viewer"]({ width: w.img().naturalWidth, height: w.img().naturalHeight }, zoom);
      im.width = dim.width; im.height = dim.height;
      w.controls.querySelector(".zv").textContent = Math.round(dim.zoom * 100) + "% · " + w.img().naturalWidth + "×" + w.img().naturalHeight + " · " + (w.file() ? TK.fmtBytes(w.file().size) : "");
    }
    w.onLoad = function () { im.src = w.urls[0]; zoom = 1; apply(); };
    w.controls.querySelector(".zi").addEventListener("click", function () { zoom = Math.min(8, zoom * 1.25); apply(); });
    w.controls.querySelector(".zo").addEventListener("click", function () { zoom = Math.max(0.1, zoom / 1.25); apply(); });
    w.controls.querySelector(".zf").addEventListener("click", function () { zoom = L["image-viewer"].fitZoom({ width: w.img().naturalWidth, height: w.img().naturalHeight }, view.clientWidth || 800, 600); apply(); });
    w.controls.querySelector(".z1").addEventListener("click", function () { zoom = 1; apply(); });
  }, L["image-viewer"]);

  TK.register("image-flipper", function (root) {
    var w = effectTool(root, '<label class="fld inline"><span>Flip</span><select class="axis"><option value="horizontal">Horizontal (mirror left–right)</option><option value="vertical">Vertical (upside down)</option></select></label>',
      function (d, ww) { L["image-flipper"](d, selVal(ww, "axis", "horizontal")); }, "flipped.png");
  }, L["image-flipper"]);

  TK.register("image-border-frame", function (root) {
    var w = workspace(root);
    w.controls.innerHTML = '<label class="fld inline"><span>Border width</span><input type="number" class="bw" value="16" min="0" max="300"></label><label class="fld inline"><span>Colour</span><input type="color" class="bc" value="#111111"></label><label class="fld inline"><span>Style</span><select class="bs"><option value="solid">Solid</option><option value="double">Double line</option><option value="mat">Gallery mat (white + thin line)</option></select></label><button type="button" class="btn primary go">Add border</button>';
    w.controls.querySelector(".go").addEventListener("click", function () {
      if (!w.require()) return;
      var img = w.img(), bw = numVal(w, "bw", 16), style = selVal(w, "bs", "solid");
      var c = document.createElement("canvas"); c.width = img.naturalWidth + bw * 2; c.height = img.naturalHeight + bw * 2;
      var ctx = c.getContext("2d");
      try {
        ctx.fillStyle = selVal(w, "bc", "#111111"); ctx.fillRect(0, 0, c.width, c.height);
        if (style === "mat") { ctx.fillStyle = "#FFFFFF"; ctx.fillRect(Math.max(2, bw * 0.2), Math.max(2, bw * 0.2), c.width - bw * 0.4, c.height - bw * 0.4); }
        if (style === "double") { ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2; ctx.strokeRect(bw * 0.35, bw * 0.35, c.width - bw * 0.7, c.height - bw * 0.7); }
        ctx.drawImage(img, bw, bw);
      } catch (e) {}
      w.showCanvas(c, "framed.png");
    });
  }, L["image-border-frame"]);

  TK.register("rounded-corners-image", function (root) {
    var w = effectTool(root, slider("Corner radius", "rad", 0, 400, 48) + '<p class="muted">Radius is automatically clamped to half the shorter side, and edges are anti-aliased.</p>', function (d, ww) { L["rounded-corners-image"](d, numVal(ww, "rad", 48)); }, "rounded.png");
    bindSlider(w, "rad");
  }, L["rounded-corners-image"]);

  TK.register("circle-crop", function (root) {
    var w = workspace(root);
    w.controls.innerHTML = '<p class="muted">Output is a square canvas (side = the shorter side of your photo) with an anti-aliased circular mask, centred.</p><button type="button" class="btn primary go">Crop to circle</button>';
    w.controls.querySelector(".go").addEventListener("click", function () {
      if (!w.require()) return;
      var img = w.img(), side = Math.min(img.naturalWidth, img.naturalHeight);
      var c = document.createElement("canvas"); c.width = side; c.height = side;
      var ctx = c.getContext("2d");
      try { ctx.beginPath(); ctx.arc(side / 2, side / 2, side / 2, 0, 7); ctx.clip(); ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, side, side); } catch (e) {}
      w.showCanvas(c, "circle.png");
    });
  }, L["circle-crop"]);

  window.TKB3IMG = { L: L };
})();
