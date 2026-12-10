// Batch 11 Cluster 5 — Design helpers. Original implementations on the TK
// scaffolds. Real colour maths: hex <-> RGB <-> HSL, WCAG relative
// luminance and contrast ratio. All pixel logic works on plain
// ImageData-like objects {data, width, height} so it can be tested
// without a browser. Photo working cap: 2400 px on the longest side.
(function () {
  "use strict";

  var CAP = 2400;

  // ── Colour maths ──────────────────────────────────────────────
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function hexToRgb(hex) {
    var m = String(hex == null ? "" : hex).trim().replace(/^#/, "");
    if (/^[0-9a-fA-F]{3}$/.test(m)) m = m[0] + m[0] + m[1] + m[1] + m[2] + m[2];
    if (!/^[0-9a-fA-F]{6}$/.test(m)) throw new Error("Please use a colour like #FF6600.");
    var n = parseInt(m, 16);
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
    h = (((h % 360) + 360) % 360) / 360;
    s = clamp(s, 0, 1); l = clamp(l, 0, 1);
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
  function hslToHex(h, s, l) { var c = hslToRgb(h, s, l); return rgbToHex(c.r, c.g, c.b); }
  function normHex(hex) { var c = hexToRgb(hex); return rgbToHex(c.r, c.g, c.b); }

  function luminance(hex) {
    var c = hexToRgb(hex);
    function lin(v) {
      var s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  }
  function contrastRatio(hexA, hexB) {
    var la = luminance(hexA), lb = luminance(hexB);
    var hi = Math.max(la, lb), lo = Math.min(la, lb);
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  }
  function bestTextColour(bgHex) {
    return contrastRatio(bgHex, "#000000") >= contrastRatio(bgHex, "#FFFFFF") ? "#000000" : "#FFFFFF";
  }

  // ── Per-tool logic ────────────────────────────────────────────
  function schemeFrom(hex) {
    var base = normHex(hex), c = hexToRgb(base), hsl = rgbToHsl(c.r, c.g, c.b);
    function shift(deg, l) { return hslToHex(hsl.h + deg, hsl.s, l == null ? hsl.l : l); }
    return {
      base: base,
      complementary: shift(180),
      analogous: [shift(-30), shift(30)],
      triadic: [shift(120), shift(240)],
      shades: [
        hslToHex(hsl.h, hsl.s, clamp(hsl.l - 0.3, 0.05, 1)),
        hslToHex(hsl.h, hsl.s, clamp(hsl.l - 0.15, 0.05, 1)),
        hslToHex(hsl.h, hsl.s, clamp(hsl.l + 0.15, 0, 0.95)),
        hslToHex(hsl.h, hsl.s, clamp(hsl.l + 0.3, 0, 0.97))
      ]
    };
  }

  // Average the pixels in the largest hue-sector bucket (12 sectors of
  // 30 degrees). Near-grey / near-black / near-white pixels share one
  // neutral bucket so a grey photo still returns a sensible base.
  function dominantColour(img) {
    if (!img || !img.data || !img.data.length) return null;
    var buckets = [], i, k;
    for (k = 0; k < 13; k++) buckets.push({ r: 0, g: 0, b: 0, n: 0 });
    var d = img.data;
    for (i = 0; i + 3 < d.length; i += 4) {
      if (d[i + 3] < 10) continue;
      var hsl = rgbToHsl(d[i], d[i + 1], d[i + 2]);
      var idx = (hsl.s < 0.08 || hsl.l < 0.03 || hsl.l > 0.97) ? 12 : Math.floor((((hsl.h % 360) + 360) % 360) / 30) % 12;
      var bk = buckets[idx];
      bk.r += d[i]; bk.g += d[i + 1]; bk.b += d[i + 2]; bk.n++;
    }
    var best = null;
    buckets.forEach(function (bk) { if (bk.n && (!best || bk.n > best.n)) best = bk; });
    if (!best) return null;
    return rgbToHex(best.r / best.n, best.g / best.n, best.b / best.n);
  }
  function schemeFromImage(img) {
    var dom = dominantColour(img);
    return dom ? schemeFrom(dom) : null;
  }
  // The top N hue buckets with their share of the photo's pixels.
  function topColours(img, n) {
    if (!img || !img.data || !img.data.length) return [];
    var buckets = [], k;
    for (k = 0; k < 13; k++) buckets.push({ r: 0, g: 0, b: 0, n: 0 });
    var d = img.data, total = 0, i;
    for (i = 0; i + 3 < d.length; i += 4) {
      if (d[i + 3] < 10) continue;
      total++;
      var hsl = rgbToHsl(d[i], d[i + 1], d[i + 2]);
      var idx = (hsl.s < 0.08 || hsl.l < 0.03 || hsl.l > 0.97) ? 12 : Math.floor((((hsl.h % 360) + 360) % 360) / 30) % 12;
      var bk = buckets[idx];
      bk.r += d[i]; bk.g += d[i + 1]; bk.b += d[i + 2]; bk.n++;
    }
    return buckets.filter(function (bk) { return bk.n > 0; })
      .sort(function (a, b) { return b.n - a.n; })
      .slice(0, n || 4)
      .map(function (bk) { return { hex: rgbToHex(bk.r / bk.n, bk.g / bk.n, bk.b / bk.n), share: total ? Math.round(bk.n / total * 1000) / 10 : 0 }; });
  }
  // Even multi-stop ramp through 2 or 3 colours: stops are spread
  // evenly across the whole gradient (no doubled density anywhere).
  function gradientMulti(hexes, stops) {
    var cols = (hexes || []).filter(Boolean);
    if (cols.length < 2) throw new Error("A gradient needs at least 2 colours.");
    var n = Math.max(2, Math.min(32, Math.floor(Number(stops) || 11)));
    var out = [], i;
    for (i = 0; i < n; i++) {
      var t = i / (n - 1) * (cols.length - 1);
      var seg = Math.min(cols.length - 2, Math.floor(t)), f = t - seg;
      var a = hexToRgb(cols[seg]), b = hexToRgb(cols[seg + 1]);
      out.push(rgbToHex(a.r + (b.r - a.r) * f, a.g + (b.g - a.g) * f, a.b + (b.b - a.b) * f));
    }
    return out;
  }

  function gradientStops(hexA, hexB, stops) {
    var n = Math.floor(Number(stops) || 2);
    if (n < 2) throw new Error("A gradient needs at least 2 stops.");
    n = Math.min(n, 32);
    var a = hexToRgb(hexA), b = hexToRgb(hexB), out = [], i;
    for (i = 0; i < n; i++) {
      var t = i / (n - 1);
      out.push(rgbToHex(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t));
    }
    return out;
  }

  function repeatCount(tileW, tileH, w, h) {
    tileW = Number(tileW); tileH = Number(tileH); w = Number(w); h = Number(h);
    if (!(tileW > 0) || !(tileH > 0) || !(w > 0) || !(h > 0)) throw new Error("All sizes must be more than zero.");
    var cols = Math.ceil(w / tileW), rows = Math.ceil(h / tileH);
    return { cols: cols, rows: rows, total: cols * rows };
  }

  function strokeLength(points) {
    if (!points || points.length < 2) return 0;
    var total = 0, i;
    for (i = 1; i < points.length; i++) {
      var dx = points[i].x - points[i - 1].x, dy = points[i].y - points[i - 1].y;
      total += Math.sqrt(dx * dx + dy * dy);
    }
    return total;
  }
  function strokePoints(stroke) {
    if (Array.isArray(stroke)) return stroke;
    if (stroke && Array.isArray(stroke.points)) return stroke.points;
    return [];
  }
  function sketchStats(strokes) {
    var pts = 0, len = 0;
    (strokes || []).forEach(function (s) { var p = strokePoints(s); pts += p.length; len += strokeLength(p); });
    return { strokes: (strokes || []).length, points: pts, length: Math.round(len * 100) / 100 };
  }

  function recolour(img, targetHex, newHex, tol) {
    if (!img || !img.data) throw new Error("Choose an image first.");
    var target = hexToRgb(targetHex), repl = hexToRgb(newHex);
    var limit = Number(tol);
    if (isNaN(limit) || limit < 0) limit = 0;
    var out = { data: new Uint8ClampedArray(img.data), width: img.width, height: img.height };
    var d = out.data, replaced = 0, i;
    var featherEnd = limit * 1.5;
    for (i = 0; i + 3 < d.length; i += 4) {
      var dr = d[i] - target.r, dg = d[i + 1] - target.g, db = d[i + 2] - target.b;
      var dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist <= limit) {
        d[i] = repl.r; d[i + 1] = repl.g; d[i + 2] = repl.b;
        replaced++;
      } else if (limit > 0 && dist <= featherEnd) {
        // Feather band: blend toward the replacement by proximity, so
        // anti-aliased edges do not keep a halo of the old colour.
        var f = 1 - (dist - limit) / (featherEnd - limit);
        d[i] = Math.round(d[i] + (repl.r - d[i]) * f);
        d[i + 1] = Math.round(d[i + 1] + (repl.g - d[i + 1]) * f);
        d[i + 2] = Math.round(d[i + 2] + (repl.b - d[i + 2]) * f);
        replaced++;
      }
    }
    return { img: out, replaced: replaced };
  }

  function themeFrom(hex) {
    var primary = normHex(hex), c = hexToRgb(primary), hsl = rgbToHsl(c.r, c.g, c.b);
    var primaryDark = hslToHex(hsl.h, hsl.s, hsl.l === 0 ? 0 : Math.max(0.05, hsl.l * 0.7));
    var primaryLight = hslToHex(hsl.h, hsl.s, hsl.l === 1 ? 1 : Math.min(0.92, hsl.l + (1 - hsl.l) * 0.4));
    // Achromatic bases have no hue to oppose: rotating grey by 180°
    // returns the same grey. Fall back to a saturated default hue.
    var achromatic = hsl.s < 0.15;
    var accent = achromatic
      ? hslToHex(210, 0.65, 0.45)
      : hslToHex(hsl.h + 180, Math.max(hsl.s, 0.35), Math.max(0.25, Math.min(0.7, hsl.l)));
    var background = hslToHex(hsl.h, Math.min(hsl.s, 0.35), 0.97);
    var surface = "#FFFFFF";
    var textOnPrimary = bestTextColour(primary);
    var bodyText = hslToHex(hsl.h, Math.min(hsl.s, 0.2), 0.12);
    var contrastPrimary = contrastRatio(textOnPrimary, primary);
    return {
      primary: primary, primaryDark: primaryDark, primaryLight: primaryLight,
      accent: accent, background: background, surface: surface,
      textOnPrimary: textOnPrimary, bodyText: bodyText,
      contrastPrimary: contrastPrimary, contrast: contrastPrimary,
      contrastBody: contrastRatio(bodyText, background),
      contrastAccent: contrastRatio(accent, background),
      accentLowContrast: contrastRatio(accent, background) < 3,
      achromaticBase: achromatic
    };
  }

  var PAGE_MM = {
    A4: { w: 210, h: 297 }, A5: { w: 148, h: 210 },
    LETTER: { w: 215.9, h: 279.4 }, Letter: { w: 215.9, h: 279.4 }
  };
  function guidePx(size, dpi, bleedMm, marginMm) {
    var mm = (size && typeof size === "object") ? size : PAGE_MM[String(size || "A4")];
    if (!mm) throw new Error("Unknown page size — please pick A4, A5 or Letter.");
    dpi = Number(dpi) || 300; bleedMm = Number(bleedMm) || 0; marginMm = Number(marginMm) || 0;
    if (dpi <= 0) throw new Error("DPI must be more than zero.");
    function px(v) { return Math.round(v / 25.4 * dpi); }
    var trimW = px(mm.w), trimH = px(mm.h);
    var bleedW = px(mm.w + bleedMm * 2), bleedH = px(mm.h + bleedMm * 2);
    var safeInset = px(marginMm);
    return {
      trimW: trimW, trimH: trimH, bleedW: bleedW, bleedH: bleedH, safeInset: safeInset,
      bleedInset: Math.round((bleedW - trimW) / 2),
      safeW: Math.max(0, trimW - safeInset * 2), safeH: Math.max(0, trimH - safeInset * 2)
    };
  }

  // Every tool in this module gets the full shared colour helper set
  // plus all of this cluster's named functions, so tests can reach any
  // of them from any tool in the module.
  function makeLogic() {
    return {
      hexToRgb: hexToRgb, rgbToHex: rgbToHex, rgbToHsl: rgbToHsl, hslToRgb: hslToRgb,
      hslToHex: hslToHex, luminance: luminance, relativeLuminance: luminance,
      contrastRatio: contrastRatio, bestTextColour: bestTextColour, textOnColour: bestTextColour,
      schemeFrom: schemeFrom, dominantColour: dominantColour, schemeFromImage: schemeFromImage,
      topColours: topColours, gradientMulti: gradientMulti,
      gradientStops: gradientStops, repeatCount: repeatCount,
      strokeLength: strokeLength, sketchStats: sketchStats,
      recolour: recolour, themeFrom: themeFrom, guidePx: guidePx
    };
  }

  // ── DOM helpers ───────────────────────────────────────────────
  function note(root, text) {
    var p = TK.el('<p class="muted"></p>'); p.textContent = text; root.appendChild(p); return p;
  }
  function downloadCanvas(canvas, name) {
    TK.canvasToBlob(canvas, "image/png").then(function (b) {
      if (b) TK.download(b, name); else TK.toast("Sorry, that download did not work — please try again.");
    });
  }
  function cappedCanvas(img) {
    var scale = Math.min(1, CAP / Math.max(img.naturalWidth, img.naturalHeight));
    var c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  function colourField(label, def) {
    var wrap = TK.el('<label class="fld"><span>' + TK.esc(label) + '</span></label>');
    var inp = document.createElement("input");
    inp.type = "color"; inp.value = def; inp.className = "colour-in";
    wrap.appendChild(inp);
    return { wrap: wrap, input: inp };
  }
  function swatchHtml(hex, role) {
    var fg = bestTextColour(hex);
    return '<div class="swatch" style="background:' + hex + ";color:" + fg + ';border:1px solid var(--border,#ccc);border-radius:8px;padding:10px;min-width:110px;flex:1">' +
      "<strong>" + TK.esc(role) + "</strong><br>" + TK.esc(hex) +
      "<br><small>Text on it: " + fg + " · contrast " + contrastRatio(hex, fg) + ":1</small></div>";
  }

  // ── 1. Colour scheme from photo ───────────────────────────────
  function renderScheme(root) {
    note(root, "Upload a photo and this tool finds its main colour, then builds a matching colour scheme around it — colours that go together, with a safe text colour for each one. Photos are made smaller if needed: the longest side is capped at 2400 pixels. Nothing is uploaded.");
    var baseField = colourField("Base colour (or pick one from your photo below)", "#3B82F6");
    root.appendChild(baseField.wrap);
    var out = TK.el('<div class="tool-out"></div>'); root.appendChild(out);
    function show(hex) {
      var s;
      try { s = schemeFrom(hex); } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; return; }
      var rows = [["Base", s.base], ["Complementary (opposite)", s.complementary]];
      s.analogous.forEach(function (hx, i) { rows.push(["Analogous " + (i + 1) + " (next-door)", hx]); });
      s.triadic.forEach(function (hx, i) { rows.push(["Triadic " + (i + 1), hx]); });
      s.shades.forEach(function (hx, i) { rows.push(["Shade / tint " + (i + 1), hx]); });
      out.innerHTML = '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
        rows.map(function (r) { return swatchHtml(r[1], r[0]); }).join("") + "</div>" +
        '<p class="muted">Hex list: ' + rows.map(function (r) { return r[1]; }).join(", ") + "</p>";
    }
    baseField.input.addEventListener("input", function () { show(baseField.input.value); });
    show("#3B82F6");
    var dz = TK.dropzone({ accept: "image/*", label: "Drop a photo here or click to choose", onFiles: function (files) {
      if (!files.length) return;
      TK.loadImage(files[0]).then(function (ld) {
        try {
          var c = cappedCanvas(ld.img);
          var sample = document.createElement("canvas");
          var sc = Math.min(1, 200 / Math.max(c.width, c.height));
          sample.width = Math.max(1, Math.round(c.width * sc)); sample.height = Math.max(1, Math.round(c.height * sc));
          sample.getContext("2d").drawImage(c, 0, 0, sample.width, sample.height);
          var data = sample.getContext("2d").getImageData(0, 0, sample.width, sample.height);
          var imgObj = { data: data.data, width: sample.width, height: sample.height };
          var dom = dominantColour(imgObj);
          if (!dom) { TK.toast("No colours found in that photo — please try another."); return; }
          baseField.input.value = dom.toLowerCase();
          show(dom);
          var tops = topColours(imgObj, 4);
          if (tops.length > 1) {
            var extra = TK.el('<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px"></div>');
            extra.innerHTML = tops.map(function (t, i) { return swatchHtml(t.hex, "Photo colour " + (i + 1) + " — " + t.share + "% of the photo"); }).join("");
            out.appendChild(extra);
            var noteEl = TK.el('<p class="muted">The scheme above is built from the largest colour. Click any photo colour above in the base-colour picker to rebuild the scheme around it instead.</p>');
            out.appendChild(noteEl);
            extra.querySelectorAll(".swatch").forEach(function (sw, i) {
              sw.style.cursor = "pointer";
              sw.addEventListener("click", function () { baseField.input.value = tops[i].hex.toLowerCase(); show(tops[i].hex); });
            });
          }
          TK.toast("Main colour found: " + dom);
        } catch (e) { TK.toast("Sorry, that photo could not be read — please try a JPG or PNG."); }
      }).catch(function (e) { TK.toast(e.message); });
    } });
    root.appendChild(dz);
  }

  // ── 2. Gradient poster background maker ───────────────────────
  var GRAD_SIZES = { a4: [1240, 1754], a4300: [2480, 3508], story: [1080, 1920], square: [1080, 1080], banner: [1920, 1080] };
  function renderGradient(root) {
    note(root, "Pick two or three colours and download a smooth gradient as a full-size poster background image — ready to put text on top of in any app.");
    var a = colourField("First colour", "#2563EB"), b = colourField("Second colour", "#9333EA"), c = colourField("Third colour (optional)", "#F59E0B");
    [a, b, c].forEach(function (f) { root.appendChild(f.wrap); });
    var controls = TK.el('<div><label class="fld"><span>Use the third colour</span><input type="checkbox" class="use3"></label>' +
      '<label class="fld"><span>Angle (degrees)</span><input type="number" class="ang" value="45" min="0" max="360"></label>' +
      '<label class="fld"><span>Size</span><select class="sz"><option value="a4">A4 poster — 1240 × 1754 (≈150 dpi at A4 — fine for screen, soft in print)</option><option value="a4300">A4 print — 2480 × 3508 (300 dpi at A4)</option><option value="story">Story — 1080 × 1920</option><option value="square" selected>Square — 1080 × 1080</option><option value="banner">Banner — 1920 × 1080</option></select></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Make background</button><button type="button" class="btn dl">Download PNG</button></div></div>');
    root.appendChild(controls);
    var canvas = document.createElement("canvas"); canvas.className = "work-canvas"; canvas.style.maxWidth = "100%";
    root.appendChild(canvas);
    function draw() {
      try {
        var size = GRAD_SIZES[controls.querySelector(".sz").value] || GRAD_SIZES.square;
        canvas.width = size[0]; canvas.height = size[1];
        var ctx = canvas.getContext("2d");
        var ang = (parseFloat(controls.querySelector(".ang").value) || 0) * Math.PI / 180;
        var cx = canvas.width / 2, cy = canvas.height / 2, r = Math.sqrt(cx * cx + cy * cy);
        var grad = ctx.createLinearGradient(cx - Math.cos(ang) * r, cy - Math.sin(ang) * r, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
        var cols = controls.querySelector(".use3").checked
          ? gradientMulti([a.input.value, b.input.value, c.input.value], 11)
          : gradientMulti([a.input.value, b.input.value], 11);
        cols.forEach(function (hx, i) { grad.addColorStop(i / (cols.length - 1), hx); });
        ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);
      } catch (e) { TK.toast(e.message); }
    }
    controls.querySelector(".go").addEventListener("click", draw);
    [a, b, c].forEach(function (f) { f.input.addEventListener("input", draw); });
    controls.addEventListener("change", draw);
    controls.querySelector(".dl").addEventListener("click", function () { downloadCanvas(canvas, "gradient-background.png"); });
    draw();
  }

  // ── 3. Pattern tile maker ─────────────────────────────────────
  function drawTile(ctx, size, motif, fg, bg) {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = fg; ctx.strokeStyle = fg;
    var half = size / 2;
    if (motif === "dots") {
      [[half, half], [0, 0], [size, 0], [0, size], [size, size]].forEach(function (p) {
        ctx.beginPath(); ctx.arc(p[0], p[1], size * 0.16, 0, Math.PI * 2); ctx.fill();
      });
    } else if (motif === "stripes") {
      // Diagonal bands drawn at all 9 wrap offsets, so the bands join
      // seamlessly across tile edges.
      [-size, 0, size].forEach(function (ox) { [-size, 0, size].forEach(function (oy) {
        ctx.save(); ctx.translate(half + ox, half + oy); ctx.rotate(Math.PI / 4); ctx.fillRect(-size, -size * 0.12, size * 2, size * 0.24); ctx.fillRect(-size, size * 0.38, size * 2, size * 0.24); ctx.restore();
      }); });
    } else if (motif === "crosses") {
      ctx.fillRect(half - size * 0.07, size * 0.2, size * 0.14, size * 0.6);
      ctx.fillRect(size * 0.2, half - size * 0.07, size * 0.6, size * 0.14);
    } else if (motif === "checker") {
      ctx.fillRect(0, 0, half, half); ctx.fillRect(half, half, half, half);
    } else if (motif === "triangles") {
      ctx.beginPath(); ctx.moveTo(half, size * 0.15); ctx.lineTo(size * 0.85, size * 0.85); ctx.lineTo(size * 0.15, size * 0.85); ctx.closePath(); ctx.fill();
    } else { // grid
      ctx.lineWidth = Math.max(2, size * 0.06);
      ctx.beginPath(); ctx.moveTo(0, 1); ctx.lineTo(size, 1); ctx.moveTo(1, 0); ctx.lineTo(1, size); ctx.stroke();
    }
  }
  function renderPattern(root) {
    note(root, "Make one small tile that repeats without visible joins, see it tiled, and download the tile as a PNG image to use as a background anywhere.");
    var fg = colourField("Pattern colour", "#2563EB"), bg = colourField("Background colour", "#EFF6FF");
    root.appendChild(fg.wrap); root.appendChild(bg.wrap);
    var controls = TK.el('<div><label class="fld"><span>Pattern</span><select class="motif"><option value="dots">Dots</option><option value="stripes">Stripes</option><option value="triangles">Triangles</option><option value="grid">Grid</option><option value="crosses">Crosses</option><option value="checker">Checker</option></select></label>' +
      '<label class="fld"><span>Tile size (pixels)</span><input type="number" class="tsz" value="120" min="20" max="600"></label>' +
      '<p class="muted info"></p><div class="btn-row"><button type="button" class="btn primary go">Make pattern</button><button type="button" class="btn dlt">Download tile PNG</button><button type="button" class="btn dlp">Download tiled preview PNG</button></div></div>');
    root.appendChild(controls);
    var preview = document.createElement("canvas"); preview.width = 480; preview.height = 360; preview.className = "work-canvas"; preview.style.maxWidth = "100%";
    root.appendChild(preview);
    var tile = document.createElement("canvas");
    function draw() {
      var size = clamp(Math.round(parseFloat(controls.querySelector(".tsz").value) || 120), 20, 600);
      tile.width = size; tile.height = size;
      drawTile(tile.getContext("2d"), size, controls.querySelector(".motif").value, fg.input.value, bg.input.value);
      var ctx = preview.getContext("2d");
      var rep = repeatCount(size, size, preview.width, preview.height);
      var x, y;
      for (y = 0; y < rep.rows; y++) for (x = 0; x < rep.cols; x++) ctx.drawImage(tile, x * size, y * size);
      controls.querySelector(".info").textContent = "The preview repeats the tile " + rep.cols + " across × " + rep.rows + " down = " + rep.total + " tiles.";
    }
    controls.querySelector(".go").addEventListener("click", draw);
    controls.addEventListener("change", draw);
    [fg, bg].forEach(function (f) { f.input.addEventListener("input", draw); });
    controls.querySelector(".dlt").addEventListener("click", function () { downloadCanvas(tile, "pattern-tile.png"); });
    controls.querySelector(".dlp").addEventListener("click", function () { downloadCanvas(preview, "pattern-preview.png"); });
    draw();
  }

  // ── 4. Logo sketch canvas ─────────────────────────────────────
  function renderSketch(root) {
    note(root, "Sketch a logo idea by hand: draw with the pen, add straight lines, rectangles and circles, or stamp a word. Undo mistakes, then download the sketch as a PNG.");
    var colour = colourField("Pen colour", "#111827");
    root.appendChild(colour.wrap);
    var controls = TK.el('<div><label class="fld"><span>Tool</span><select class="tool"><option value="pen">Pen (freehand)</option><option value="eraser">Eraser</option><option value="line">Straight line</option><option value="rect">Rectangle</option><option value="circle">Circle</option><option value="text">Text stamp (click to place)</option></select></label>' +
      '<label class="fld"><span>Line width <b class="wv">4</b></span><input type="range" class="wid" min="1" max="30" value="4"></label>' +
      '<label class="fld"><span>Stamp text</span><input type="text" class="stamp" value="My Brand"></label>' +
      '<label class="fld"><span>Stamp font size (px)</span><input type="number" class="fontsize" value="42" min="10" max="160"></label>' +
      '<label class="fld"><span><input type="checkbox" class="transp"> Transparent background (PNG keeps transparency)</span></label>' +
      '<div class="btn-row"><button type="button" class="btn undo">Undo</button><button type="button" class="btn redo">Redo</button><button type="button" class="btn clear">Clear</button><button type="button" class="btn primary dl">Download PNG</button></div><p class="muted stats"></p></div>');
    root.appendChild(controls);
    var canvas = document.createElement("canvas"); canvas.width = 900; canvas.height = 560; canvas.className = "work-canvas";
    canvas.style.maxWidth = "100%"; canvas.style.background = "#FFFFFF"; canvas.style.touchAction = "none"; canvas.style.border = "1px solid #ccc";
    root.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var actions = [], redoStack = [], current = null;
    function transparent() { return controls.querySelector(".transp").checked; }
    function redraw() {
      ctx.globalCompositeOperation = "source-over";
      if (transparent()) ctx.clearRect(0, 0, canvas.width, canvas.height);
      else { ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      canvas.style.background = transparent() ? "repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0/24px 24px" : "#FFFFFF";
      actions.forEach(function (act) {
        ctx.strokeStyle = act.colour; ctx.fillStyle = act.colour; ctx.lineWidth = act.width; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.globalCompositeOperation = act.type === "eraser" && transparent() ? "destination-out" : "source-over";
        if (act.type === "eraser" && !transparent()) { ctx.strokeStyle = "#FFFFFF"; }
        var p = act.points;
        if (act.type === "pen" || act.type === "eraser") {
          ctx.beginPath(); p.forEach(function (pt, i) { if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); }); ctx.stroke();
        } else if (act.type === "line" && p.length > 1) {
          ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y); ctx.lineTo(p[p.length - 1].x, p[p.length - 1].y); ctx.stroke();
        } else if (act.type === "rect" && p.length > 1) {
          ctx.strokeRect(p[0].x, p[0].y, p[p.length - 1].x - p[0].x, p[p.length - 1].y - p[0].y);
        } else if (act.type === "circle" && p.length > 1) {
          var r = Math.sqrt(Math.pow(p[p.length - 1].x - p[0].x, 2) + Math.pow(p[p.length - 1].y - p[0].y, 2));
          ctx.beginPath(); ctx.arc(p[0].x, p[0].y, r, 0, Math.PI * 2); ctx.stroke();
        } else if (act.type === "text") {
          ctx.font = "bold " + (act.fontSize || Math.max(16, act.width * 8)) + "px sans-serif"; ctx.fillText(act.text || "", p[0].x, p[0].y);
        }
      });
      ctx.globalCompositeOperation = "source-over";
      var st = sketchStats(actions);
      controls.querySelector(".stats").textContent = "Strokes: " + st.strokes + " · Points drawn: " + st.points + " · Pen path length: " + Math.round(st.length) + " px";
    }
    function pos(e) {
      var r = canvas.getBoundingClientRect();
      return { x: Math.round((e.clientX - r.left) * canvas.width / r.width), y: Math.round((e.clientY - r.top) * canvas.height / r.height) };
    }
    canvas.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      var tool = controls.querySelector(".tool").value, pt = pos(e);
      current = { type: tool, colour: colour.input.value, width: parseFloat(controls.querySelector(".wid").value) || 4, points: [pt], text: controls.querySelector(".stamp").value, fontSize: parseFloat(controls.querySelector(".fontsize").value) || 42 };
      if (tool === "text") { actions.push(current); redoStack = []; current = null; redraw(); }
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!current) return;
      current.points.push(pos(e));
      redraw(); // redraw committed actions plus the in-progress one
      var saved = actions; actions = saved.concat([current]); redraw(); actions = saved;
    });
    function finish() { if (current) { actions.push(current); redoStack = []; current = null; redraw(); } }
    canvas.addEventListener("pointerup", finish);
    canvas.addEventListener("pointerleave", finish);
    controls.querySelector(".wid").addEventListener("input", function () { controls.querySelector(".wv").textContent = this.value; });
    controls.querySelector(".undo").addEventListener("click", function () { var a = actions.pop(); if (a) redoStack.push(a); redraw(); });
    controls.querySelector(".redo").addEventListener("click", function () { var a = redoStack.pop(); if (a) actions.push(a); redraw(); });
    controls.querySelector(".transp").addEventListener("change", redraw);
    controls.querySelector(".clear").addEventListener("click", function () { actions = []; redoStack = []; redraw(); });
    controls.querySelector(".dl").addEventListener("click", function () { downloadCanvas(canvas, "logo-sketch.png"); });
    redraw();
  }

  // ── 5. Icon recolour tool ─────────────────────────────────────
  function renderRecolour(root) {
    note(root, "Upload a PNG icon, click the colour you want to change (or type its hex), choose the new colour, and download the recoloured PNG. Similar shades within the tolerance are changed too. Images are made smaller if needed: the longest side is capped at 2400 pixels.");
    var target = colourField("Colour to change", "#FF0000"), repl = colourField("New colour", "#2563EB");
    root.appendChild(target.wrap); root.appendChild(repl.wrap);
    var controls = TK.el('<div><label class="fld"><span>Tolerance <b class="tv">30</b> (how close a shade must be)</span><input type="range" class="tol" min="0" max="200" value="30"></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Recolour</button><button type="button" class="btn dl">Download PNG</button></div><p class="muted info">Choose an image to begin.</p></div>');
    root.appendChild(controls);
    var canvas = document.createElement("canvas"); canvas.className = "work-canvas"; canvas.style.maxWidth = "100%";
    root.appendChild(canvas);
    var loaded = false, pristine = null;
    controls.querySelector(".tol").addEventListener("input", function () { controls.querySelector(".tv").textContent = this.value; });
    canvas.addEventListener("click", function (e) {
      if (!loaded) return;
      try {
        var r = canvas.getBoundingClientRect();
        var x = Math.floor((e.clientX - r.left) * canvas.width / r.width), y = Math.floor((e.clientY - r.top) * canvas.height / r.height);
        var px = canvas.getContext("2d").getImageData(x, y, 1, 1).data;
        target.input.value = rgbToHex(px[0], px[1], px[2]).toLowerCase();
        controls.querySelector(".info").textContent = "Picked colour " + rgbToHex(px[0], px[1], px[2]) + " — now press Recolour.";
      } catch (err) { TK.toast("Sorry, that spot could not be read."); }
    });
    controls.querySelector(".go").addEventListener("click", function () {
      if (!loaded || !pristine) { TK.toast("Choose an image first."); return; }
      try {
        var ctx = canvas.getContext("2d");
        // Always recolour from the pristine pixels captured at load, so
        // adjusting the colour or tolerance never stacks on a previous pass.
        var res = recolour({ data: pristine.data, width: pristine.width, height: pristine.height }, target.input.value, repl.input.value, parseFloat(controls.querySelector(".tol").value) || 0);
        ctx.putImageData(new ImageData(res.img.data, res.img.width, res.img.height), 0, 0);
        controls.querySelector(".info").textContent = "Changed " + res.replaced.toLocaleString() + " pixels from " + normHex(target.input.value) + " to " + normHex(repl.input.value) + ".";
      } catch (e) { TK.toast(e.message); }
    });
    controls.querySelector(".dl").addEventListener("click", function () {
      if (!loaded) { TK.toast("Choose an image first."); return; }
      downloadCanvas(canvas, "icon-recoloured.png");
    });
    var dz = TK.dropzone({ accept: "image/*", label: "Drop a PNG icon here or click to choose", onFiles: function (files) {
      if (!files.length) return;
      TK.loadImage(files[0]).then(function (ld) {
        var c = cappedCanvas(ld.img);
        canvas.width = c.width; canvas.height = c.height;
        canvas.getContext("2d").drawImage(c, 0, 0);
        try { var pd = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height); pristine = { data: new Uint8ClampedArray(pd.data), width: pd.width, height: pd.height }; } catch (e) { pristine = null; }
        loaded = true;
        controls.querySelector(".info").textContent = "Image ready (" + canvas.width + " × " + canvas.height + "). Click a colour on the image, then press Recolour.";
      }).catch(function (e) { TK.toast(e.message); });
    } });
    root.appendChild(dz);
  }

  // ── 6. Presentation theme colour maker ────────────────────────
  function renderTheme(root) {
    note(root, "Give one base colour and get a complete slide theme: every colour has a job (heading colour, background, text and so on) and the text colours are checked so they are easy to read.");
    var base = colourField("Base colour", "#2563EB");
    root.appendChild(base.wrap);
    var out = TK.el('<div class="tool-out"></div>'); root.appendChild(out);
    var listWrap = TK.el('<div><label class="fld"><span>Copyable theme list</span><textarea class="theme-list" rows="9" readonly></textarea></label><div class="btn-row"><button type="button" class="btn ghost copy">Copy theme list</button><button type="button" class="btn ghost dltxt">Download .txt</button></div></div>');
    root.appendChild(listWrap);
    function show() {
      var t;
      try { t = themeFrom(base.input.value); } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; return; }
      var rows = [["Primary (headings, titles)", t.primary], ["Primary dark (borders, footer)", t.primaryDark], ["Primary light (highlights)", t.primaryLight], ["Accent (opposite colour, for charts)", t.accent], ["Background (slide fill)", t.background], ["Surface (cards on the slide)", t.surface], ["Text on primary", t.textOnPrimary], ["Body text", t.bodyText]];
      out.innerHTML = '<div style="display:flex;flex-wrap:wrap;gap:8px">' + rows.map(function (r) { return swatchHtml(r[1], r[0]); }).join("") + "</div>" +
        '<p class="muted">Contrast checks: text on primary ' + t.contrastPrimary + ":1 · body text on background " + t.contrastBody + ":1 · accent on background " + t.contrastAccent + ":1. WCAG asks for at least 4.5:1 for normal text.</p>" +
        (t.accentLowContrast ? '<p class="err">\u26a0 The accent is below 3:1 on the background — use it for large graphics and chart areas only, never for text.</p>' : "") +
        (t.achromaticBase ? '<p class="muted">Your base colour is a grey with almost no hue, so the accent uses a default blue — a grey has no opposite colour.</p>' : "");
      listWrap.querySelector(".theme-list").value =
        "Primary: " + t.primary + "\nPrimary dark: " + t.primaryDark + "\nPrimary light: " + t.primaryLight +
        "\nAccent: " + t.accent + "\nBackground: " + t.background + "\nSurface: " + t.surface +
        "\nText on primary: " + t.textOnPrimary + " (contrast " + t.contrastPrimary + ":1)" +
        "\nBody text: " + t.bodyText + " (contrast " + t.contrastBody + ":1)";
    }
    base.input.addEventListener("input", show);
    listWrap.querySelector(".copy").addEventListener("click", function () {
      var v = listWrap.querySelector(".theme-list").value;
      if (v && navigator.clipboard) navigator.clipboard.writeText(v);
      TK.toast("Theme list copied");
    });
    listWrap.querySelector(".dltxt").addEventListener("click", function () {
      var v = listWrap.querySelector(".theme-list").value;
      if (v) TK.downloadText(v, "presentation-theme.txt");
    });
    show();
  }

  // ── 7. Print bleed and margin guide maker ─────────────────────
  function drawGuide(canvas, info, dpi) {
    canvas.width = info.bleedW; canvas.height = info.bleedH;
    var ctx = canvas.getContext("2d"), u = dpi / 100; // label scale unit
    ctx.fillStyle = "#FECACA"; ctx.fillRect(0, 0, info.bleedW, info.bleedH); // bleed area
    var bx = Math.round((info.bleedW - info.trimW) / 2), by = Math.round((info.bleedH - info.trimH) / 2);
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(bx, by, info.trimW, info.trimH); // page itself
    ctx.strokeStyle = "#DC2626"; ctx.lineWidth = Math.max(2, u); ctx.strokeRect(bx, by, info.trimW, info.trimH); // trim line
    ctx.strokeStyle = "#16A34A"; ctx.lineWidth = Math.max(2, u * 0.8); ctx.setLineDash([u * 4, u * 3]);
    ctx.strokeRect(bx + info.safeInset, by + info.safeInset, Math.max(0, info.trimW - info.safeInset * 2), Math.max(0, info.trimH - info.safeInset * 2));
    ctx.setLineDash([]);
    ctx.fillStyle = "#111827"; ctx.font = "bold " + Math.round(u * 9) + "px sans-serif";
    ctx.fillText("BLEED — extend artwork to this edge", u * 4, u * 12);
    ctx.fillText("TRIM — the page is cut here", bx + u * 4, by + u * 12);
    ctx.fillStyle = "#16A34A";
    ctx.fillText("SAFE AREA — keep text inside this line", bx + info.safeInset + u * 4, by + info.safeInset + u * 12);
    return canvas;
  }
  function renderGuide(root) {
    note(root, "See exactly where a printed page is cut, how far your artwork must stretch past the cut (the bleed), and where it is safe to put text. Download the guide as a PNG at full print size.");
    var holder = TK.el('<div></div>'); root.appendChild(holder);
    var preview = document.createElement("canvas"); preview.className = "work-canvas"; preview.style.maxWidth = "100%";
    var state = { size: "A4", dpi: 300, bleed: 3, margin: 10, landscape: false };
    var ctl = TK.calcTool(holder, [
      { id: "size", label: "Page size", type: "select", def: "A4", options: [{ v: "A4", t: "A4 (210 × 297 mm)" }, { v: "A5", t: "A5 (148 × 210 mm)" }, { v: "Letter", t: "Letter (215.9 × 279.4 mm)" }] },
      { id: "dpi", label: "Print quality (DPI)", type: "number", def: 300, min: 72, step: 1 },
      { id: "bleed", label: "Bleed (mm)", type: "number", def: 3, min: 0, step: 0.5 },
      { id: "margin", label: "Safe margin (mm)", type: "number", def: 10, min: 0, step: 1 },
      { id: "orient", label: "Orientation", type: "select", def: "portrait", options: [{ v: "portrait", t: "Portrait" }, { v: "landscape", t: "Landscape" }] }
    ], function (vals) {
      try {
        state = { size: vals.size, dpi: vals.dpi || 300, bleed: vals.bleed || 0, margin: vals.margin || 0, landscape: vals.orient === "landscape" };
        var mm = PAGE_MM[state.size];
        var use = state.landscape ? { w: mm.h, h: mm.w } : mm;
        var info = guidePx(use, state.dpi, state.bleed, state.margin);
        var full = drawGuide(document.createElement("canvas"), info, state.dpi);
        var sc = Math.min(1, 620 / full.width);
        preview.width = Math.round(full.width * sc); preview.height = Math.round(full.height * sc);
        preview.getContext("2d").drawImage(full, 0, 0, preview.width, preview.height);
        preview._full = full;
        return "<p>Finished page (trim): <strong>" + info.trimW + " × " + info.trimH + " px</strong><br>" +
          "Artwork with bleed: <strong>" + info.bleedW + " × " + info.bleedH + " px</strong><br>" +
          "Keep text at least <strong>" + info.safeInset + " px</strong> in from the trim edge (safe area " + info.safeW + " × " + info.safeH + " px).</p>";
      } catch (e) { return '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    });
    holder.appendChild(preview);
    var dl = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download guide PNG (full size)</button></div>');
    dl.querySelector(".btn").addEventListener("click", function () {
      if (preview._full) downloadCanvas(preview._full, "print-bleed-guide.png");
      else TK.toast("Please fix the settings first.");
    });
    holder.appendChild(dl);
    void ctl;
  }

  TK.register("colour-scheme-from-photo", renderScheme, makeLogic());
  TK.register("gradient-poster-background-maker", renderGradient, makeLogic());
  TK.register("pattern-tile-maker", renderPattern, makeLogic());
  TK.register("logo-sketch-canvas", renderSketch, makeLogic());
  TK.register("icon-recolour-tool", renderRecolour, makeLogic());
  TK.register("presentation-theme-colour-maker", renderTheme, makeLogic());
  TK.register("print-bleed-and-margin-guide-maker", renderGuide, makeLogic());
})();
