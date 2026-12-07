// ToolKaro Batch 4 — design tools: typography, SVG, CSS generators, patterns.
// All original code. Shared colour helpers are local to this module.
(function () {
  "use strict";

  function hexToRgb(hex) {
    var m = String(hex || "").replace("#", "");
    if (m.length === 3) m = m.split("").map(function (c) { return c + c; }).join("");
    var n = parseInt(m, 16);
    if (isNaN(n) || m.length !== 6) return { r: 0, g: 0, b: 0 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function rgbToHex(r, g, b) {
    function h(v) { return ("0" + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }
    return ("#" + h(r) + h(g) + h(b)).toUpperCase();
  }
  function shade(hex, amt) { // amt -1..1
    var c = hexToRgb(hex);
    function f(v) { return amt >= 0 ? v + (255 - v) * amt : v * (1 + amt); }
    return rgbToHex(f(c.r), f(c.g), f(c.b));
  }
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function cssBox(root, title) {
    var wrap = TK.el('<div><label class="fld"><span>' + TK.esc(title || "CSS") + '</span><textarea class="css-out" rows="7" readonly></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn ghost copy">Copy CSS</button></div><div class="prev"></div></div>');
    var out = wrap.querySelector(".css-out");
    wrap.querySelector(".copy").addEventListener("click", function () {
      if (out.value && navigator.clipboard) navigator.clipboard.writeText(out.value);
      TK.toast("Copied to clipboard");
    });
    return { wrap: wrap, out: out, prev: wrap.querySelector(".prev") };
  }
  function colorField(label, def) {
    return '<label class="fld inline"><span>' + TK.esc(label) + '</span><input type="color" value="' + def + '"></label>';
  }
  function numField(label, def, min, max, step) {
    return '<label class="fld inline"><span>' + TK.esc(label) + '</span><input type="number" value="' + def + '" min="' + min + '" max="' + max + '" step="' + (step || 1) + '"></label>';
  }

  /* ── 1) Font Pairing Finder ─────────────────────────────────── */
  var PAIRINGS = [
    { name: "Classic Editorial", head: "Georgia, 'Times New Roman', serif", body: "'Helvetica Neue', Arial, sans-serif", note: "Serif headlines over a neutral sans — newspaper calm." },
    { name: "Modern SaaS", head: "'Segoe UI', 'Helvetica Neue', Arial, sans-serif", body: "'Segoe UI', 'Helvetica Neue', Arial, sans-serif", note: "One family, weight does the talking. Clean and safe." },
    { name: "Bookish", head: "'Palatino Linotype', 'Book Antiqua', Palatino, serif", body: "Georgia, 'Times New Roman', serif", note: "Warm old-style serifs for long reading." },
    { name: "Technical", head: "'Courier New', Courier, monospace", body: "'Segoe UI', Tahoma, sans-serif", note: "Mono headlines give docs and dev tools an engineered feel." },
    { name: "Friendly Rounded", head: "Verdana, Geneva, sans-serif", body: "Verdana, Geneva, sans-serif", note: "Open letterforms, approachable at small sizes." },
    { name: "High Contrast", head: "'Playfair Display', Georgia, serif", body: "'Helvetica Neue', Arial, sans-serif", note: "Use a display serif name if you load webfonts; Georgia is the local stand-in rendered here." },
    { name: "Swiss", head: "'Helvetica Neue', Helvetica, Arial, sans-serif", body: "'Helvetica Neue', Helvetica, Arial, sans-serif", note: "Grid, grotesque, no decoration. Let spacing speak." },
    { name: "Slab & Sans", head: "'Rockwell', 'Courier Bold', Georgia, serif", body: "Tahoma, Verdana, sans-serif", note: "Slab headlines with a sturdy humanist body." },
    { name: "Elegant Thin", head: "'Century Gothic', Futura, 'Trebuchet MS', sans-serif", body: "'Trebuchet MS', 'Segoe UI', sans-serif", note: "Geometric headlines, humanist body text." },
    { name: "System Native", head: "-apple-system, 'Segoe UI', Roboto, sans-serif", body: "-apple-system, 'Segoe UI', Roboto, sans-serif", note: "Zero downloads: the reader's own OS font, fastest possible." }
  ];
  function pairingCss(p) {
    return "h1, h2, h3 {\n  font-family: " + p.head + ";\n}\nbody {\n  font-family: " + p.body + ";\n}";
  }
  TK.register("font-pairing-finder", function (root) {
    var box = cssBox(root, "CSS for this pairing");
    var sel = TK.el('<label class="fld"><span>Pairing</span><select class="pair">' +
      PAIRINGS.map(function (p, i) { return '<option value="' + i + '">' + TK.esc(p.name) + "</option>"; }).join("") + "</select></label>");
    var sample = TK.el('<label class="fld"><span>Sample text</span><input class="sample" value="Design is intelligence made visible"></label>');
    root.appendChild(sel); root.appendChild(sample); root.appendChild(box.wrap);
    function update() {
      var p = PAIRINGS[+sel.querySelector("select").value];
      var text = sample.querySelector("input").value || "Sample";
      box.out.value = pairingCss(p);
      box.prev.innerHTML = '<div style="border:1px solid var(--line,#ccc);border-radius:12px;padding:20px">' +
        '<div style="font-family:' + p.head + ';font-size:30px;line-height:1.15">' + TK.esc(text) + "</div>" +
        '<p style="font-family:' + p.body + ';font-size:16px;line-height:1.55">Good typography is invisible: the reader notices the meaning, not the letters. ' + TK.esc(p.note) + "</p></div>";
    }
    sel.querySelector("select").addEventListener("change", update);
    sample.querySelector("input").addEventListener("input", update);
    update();
  }, { pairings: PAIRINGS, cssFor: pairingCss });

  /* ── 2) Font Preview ────────────────────────────────────────── */
  var STACKS = [
    ["System Sans", "-apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"],
    ["Georgia Serif", "Georgia, 'Times New Roman', serif"],
    ["Verdana", "Verdana, Geneva, sans-serif"],
    ["Trebuchet", "'Trebuchet MS', 'Segoe UI', sans-serif"],
    ["Courier Mono", "'Courier New', Courier, monospace"],
    ["Impact Display", "Impact, 'Arial Black', sans-serif"],
    ["Comic Sans", "'Comic Sans MS', 'Comic Neue', cursive"]
  ];
  function previewCss(o) {
    return "font-family: " + o.family + ";\nfont-size: " + o.size + "px;\nfont-weight: " + o.weight +
      ";\nletter-spacing: " + o.spacing + "px;\nline-height: " + o.lineHeight + ";";
  }
  TK.register("font-preview-tool", function (root) {
    var box = cssBox(root, "CSS");
    var ctrls = TK.el('<div><label class="fld"><span>Your text</span><textarea class="txt" rows="3">The quick brown fox jumps over the lazy dog</textarea></label>' +
      '<div class="btn-row">' +
      '<label class="fld inline"><span>Font</span><select class="fam">' + STACKS.map(function (s) { return '<option value="' + TK.esc(s[1]) + '">' + TK.esc(s[0]) + "</option>"; }).join("") + "</select></label>" +
      numField("Size (px)", 40, 8, 160) + numField("Weight", 400, 100, 900, 100) +
      numField("Letter spacing (px)", 0, -2, 20, 0.5) + numField("Line height", 1.3, 0.8, 3, 0.05) +
      '</div><label class="fld"><span>…or load a font file from your device (TTF / OTF / WOFF)</span><input type="file" class="fontfile" accept=".ttf,.otf,.woff,.woff2,font/*"></label></div>');
    ctrls.classList.add("fp-ctrls");
    root.appendChild(ctrls); root.appendChild(box.wrap);
    var inputs = ctrls.querySelectorAll("input[type=number]");
    function current() {
      return { family: ctrls.querySelector(".fam").value, size: +inputs[0].value, weight: +inputs[1].value, spacing: +inputs[2].value, lineHeight: +inputs[3].value };
    }
    function update() {
      var o = current();
      box.out.value = previewCss(o);
      box.prev.innerHTML = '<div style="border:1px solid var(--line,#ccc);border-radius:12px;padding:22px;overflow:auto;font-family:' + o.family +
        ";font-size:" + o.size + "px;font-weight:" + o.weight + ";letter-spacing:" + o.spacing + "px;line-height:" + o.lineHeight + '">' +
        TK.esc(ctrls.querySelector(".txt").value || "Preview") + "</div>";
    }
    ctrls.addEventListener("input", update); ctrls.addEventListener("change", update);
    ctrls.querySelector(".fontfile").addEventListener("change", function () {
      var f = this.files && this.files[0]; if (!f) return;
      var name = "TKLoadedFont";
      var url = URL.createObjectURL(f);
      var face = new FontFace(name, "url(" + url + ")");
      face.load().then(function (loaded) {
        document.fonts.add(loaded);
        var famSel = ctrls.querySelector(".fam");
        var opt = document.createElement("option");
        opt.value = "'" + name + "'"; opt.textContent = "Loaded: " + f.name; opt.selected = true;
        famSel.appendChild(opt); update(); TK.toast("Font loaded — preview updated");
      }).catch(function () { TK.toast("That font file could not be loaded"); });
    });
    update();
  }, { cssFor: previewCss, stacks: STACKS });

  /* ── 3–5) SVG tools ─────────────────────────────────────────── */
  function parseSvg(svg) {
    var doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    var el = doc.querySelector("svg");
    if (!el || doc.querySelector("parsererror")) throw new Error("That does not parse as valid SVG/XML.");
    return { doc: doc, el: el };
  }
  function svgInfo(svg) {
    var p = parseSvg(svg), el = p.el;
    var counts = {};
    Array.prototype.forEach.call(p.doc.querySelectorAll("*"), function (n) { counts[n.tagName] = (counts[n.tagName] || 0) + 1; });
    return {
      width: el.getAttribute("width"), height: el.getAttribute("height"),
      viewBox: el.getAttribute("viewBox"), elements: counts,
      totalElements: Object.keys(counts).reduce(function (a, k) { return a + counts[k]; }, 0),
      ids: Array.prototype.map.call(p.doc.querySelectorAll("[id]"), function (n) { return n.getAttribute("id"); }),
      hasTitle: !!el.querySelector("title"), hasDesc: !!el.querySelector("desc"),
      bytes: new Blob([svg]).size
    };
  }
  function svgInput(root, onText) {
    var wrap = TK.el('<div><div class="dz-slot"></div><label class="fld"><span>…or paste SVG markup</span><textarea class="svg-in" rows="6" placeholder="&lt;svg …&gt;"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary use">Use this SVG</button><span class="note"></span></div><div class="tool-out"></div></div>');
    var dz = TK.dropzone({ accept: ".svg,image/svg+xml", label: "Drop an SVG file", onFiles: function (fs) {
      fs[0].text().then(function (t) { wrap.querySelector(".svg-in").value = t; onText(t); });
    } });
    wrap.querySelector(".dz-slot").appendChild(dz);
    wrap.querySelector(".use").addEventListener("click", function () { onText(wrap.querySelector(".svg-in").value); });
    root.appendChild(wrap);
    return wrap;
  }
  TK.register("svg-viewer", function (root) {
    var wrap = svgInput(root, render);
    var out = wrap.querySelector(".tool-out");
    var current = "";
    function render(svg) {
      try {
        var info = svgInfo(svg); current = svg;
        out.innerHTML = '<label class="fld inline"><span>Zoom</span><input type="range" class="zoom" min="25" max="400" value="100"></label>' +
          '<p class="note">Width: ' + TK.esc(info.width || "—") + " · Height: " + TK.esc(info.height || "—") + " · viewBox: " + TK.esc(info.viewBox || "—") + " · " + info.totalElements + ' elements</p>' +
          '<div class="stage" style="overflow:auto;background:repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0/24px 24px;border-radius:10px;padding:16px"><div class="holder"></div></div>' +
          '<div class="btn-row"><button type="button" class="btn primary png">Export PNG at zoom</button></div>';
        var holder = out.querySelector(".holder");
        holder.innerHTML = svg;
        var svgEl = holder.querySelector("svg");
        if (svgEl) { svgEl.style.maxWidth = "none"; }
        out.querySelector(".zoom").addEventListener("input", function () {
          if (svgEl) { var z = +this.value / 100; svgEl.style.width = ((parseFloat(info.width) || 300) * z) + "px"; }
        });
        out.querySelector(".png").addEventListener("click", function () {
          var z = +out.querySelector(".zoom").value / 100;
          var url = URL.createObjectURL(new Blob([current], { type: "image/svg+xml" }));
          var img = new Image();
          img.onload = function () {
            var c = document.createElement("canvas");
            c.width = Math.max(1, Math.round(img.width * z)); c.height = Math.max(1, Math.round(img.height * z));
            c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
            TK.canvasToBlob(c, "image/png").then(function (b) { TK.download(b, "svg-view.png"); URL.revokeObjectURL(url); });
          };
          img.src = url;
        });
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
  }, { info: svgInfo });

  function optimizeSvg(svg) {
    var before = new Blob([svg]).size;
    var out = svg
      .replace(/<\?xml[\s\S]*?\?>/g, "")
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<metadata[\s\S]*?<\/metadata>/gi, "")
      .replace(/<sodipodi:[^>]*(\/>|>[\s\S]*?<\/sodipodi:[^>]+>)/gi, "")
      .replace(/\s(?:inkscape|sodipodi):[a-zA-Z-]+="[^"]*"/g, "")
      .replace(/>\s+</g, "><")
      .replace(/\s{2,}/g, " ")
      .trim();
    return { out: out, before: before, after: new Blob([out]).size };
  }
  TK.register("svg-optimizer", function (root) {
    var t = TK.textTool(root, { inLabel: "SVG markup", outLabel: "Optimized SVG", rows: 9, actions: [
      { label: "Optimize", run: function (text) {
        if (!text.trim()) throw new Error("Paste or type some SVG first.");
        parseSvg(text);
        var r = optimizeSvg(text);
        return { out: r.out, note: "Saved " + TK.fmtBytes(r.before - r.after) + " (" + (r.before ? Math.round(100 * (r.before - r.after) / r.before) : 0) + "% smaller)" };
      } }
    ], fileName: "optimized" });
    var dz = TK.dropzone({ accept: ".svg,image/svg+xml", label: "…or drop an SVG file", onFiles: function (fs) {
      fs[0].text().then(function (txt) { t.input.value = txt; t.runFirst(); });
    } });
    root.appendChild(dz);
  }, { optimize: optimizeSvg });

  TK.register("svg-inspector", function (root) {
    var wrap = svgInput(root, function (svg) {
      var out = wrap.querySelector(".tool-out");
      try {
        var info = svgInfo(svg);
        var rows = Object.keys(info.elements).sort().map(function (k) { return "<tr><td>" + TK.esc(k) + "</td><td>" + info.elements[k] + "</td></tr>"; }).join("");
        out.innerHTML = "<p>Size: <strong>" + TK.fmtBytes(info.bytes) + "</strong> · viewBox: <strong>" + TK.esc(info.viewBox || "none") +
          "</strong> · declared size: <strong>" + TK.esc(info.width || "?") + " × " + TK.esc(info.height || "?") + "</strong></p>" +
          '<table class="tbl"><thead><tr><th>Element</th><th>Count</th></tr></thead><tbody>' + rows + "</tbody></table>" +
          "<p>IDs (" + info.ids.length + "): " + TK.esc(info.ids.join(", ") || "none") + "</p>" +
          "<p>Accessibility: " + (info.hasTitle ? "has &lt;title&gt; ✓" : "no &lt;title&gt; — screen readers get no name") +
          " · " + (info.hasDesc ? "has &lt;desc&gt; ✓" : "no &lt;desc&gt;") + "</p>";
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    });
  }, { inspect: svgInfo });

  /* ── 6) Neumorphism ─────────────────────────────────────────── */
  function neuShadow(hex, dist, blur, intensity, shape) {
    var dark = shade(hex, -0.18 * intensity - 0.05), light = shade(hex, 0.55 * intensity + 0.1);
    var d = dist, b = blur;
    var base = d + "px " + d + "px " + b + "px " + dark + ", -" + d + "px -" + d + "px " + b + "px " + light;
    if (shape === "pressed") base = "inset " + base;
    var bg = hex;
    if (shape === "concave") bg = "linear-gradient(145deg, " + shade(hex, -0.06) + ", " + shade(hex, 0.06) + ")";
    if (shape === "convex") bg = "linear-gradient(145deg, " + shade(hex, 0.06) + ", " + shade(hex, -0.06) + ")";
    return { dark: dark, light: light, css: "background: " + bg + ";\nbox-shadow: " + base + ";" };
  }
  TK.register("neumorphism-generator", function (root) {
    var box = cssBox(root, "CSS");
    var ctrls = TK.el('<div class="btn-row">' + colorField("Surface colour", "#E0E5EC") +
      numField("Distance", 8, 1, 40) + numField("Blur", 16, 0, 60) + numField("Intensity", 1, 0.2, 2, 0.1) +
      '<label class="fld inline"><span>Shape</span><select class="shape"><option>flat</option><option>concave</option><option>convex</option><option>pressed</option></select></label>' +
      numField("Corner radius", 24, 0, 80) + "</div>");
    root.appendChild(ctrls); root.appendChild(box.wrap);
    var ins = ctrls.querySelectorAll("input");
    function update() {
      var r = neuShadow(ins[0].value, +ins[1].value, +ins[2].value, +ins[3].value, ctrls.querySelector(".shape").value);
      box.out.value = r.css + "\nborder-radius: " + ins[4].value + "px;";
      box.prev.innerHTML = '<div style="background:' + ins[0].value + ';padding:34px;border-radius:12px"><div style="width:170px;height:120px;margin:auto;border-radius:' + ins[4].value + "px;" + r.css + '"></div></div>';
    }
    ctrls.addEventListener("input", update); ctrls.addEventListener("change", update); update();
  }, { shadowFor: neuShadow });

  /* ── 7) Neo-brutalism ───────────────────────────────────────── */
  function brutalCss(o) {
    return "background: " + o.bg + ";\ncolor: " + o.fg + ";\nborder: " + o.border + "px solid #111;\nborder-radius: " + o.radius +
      "px;\nbox-shadow: " + o.offset + "px " + o.offset + "px 0 " + o.shadow + ";\nfont-weight: 700;\npadding: 14px 22px;";
  }
  TK.register("neo-brutalism-generator", function (root) {
    var box = cssBox(root, "CSS (button / card)");
    var ctrls = TK.el('<div class="btn-row">' + colorField("Background", "#FFDC58") + colorField("Text", "#111111") + colorField("Shadow", "#111111") +
      numField("Shadow offset", 6, 0, 20) + numField("Border width", 3, 1, 8) + numField("Radius", 4, 0, 30) + "</div>");
    root.appendChild(ctrls); root.appendChild(box.wrap);
    var ins = ctrls.querySelectorAll("input");
    function update() {
      var css = brutalCss({ bg: ins[0].value, fg: ins[1].value, shadow: ins[2].value, offset: +ins[3].value, border: +ins[4].value, radius: +ins[5].value });
      box.out.value = css;
      box.prev.innerHTML = '<div style="background:#FFF6E9;padding:30px;border-radius:12px;text-align:center"><button type="button" style="' + css.replace(/\n/g, "") + '">Brutal button</button></div>';
    }
    ctrls.addEventListener("input", update); ctrls.addEventListener("change", update); update();
  }, { cssFor: brutalCss });

  /* ── 8) CSS Blob ────────────────────────────────────────────── */
  function blobRadius(seed) {
    var rnd = mulberry32(seed);
    function v() { return Math.round(30 + rnd() * 40); }
    return v() + "% " + v() + "% " + v() + "% " + v() + "% / " + v() + "% " + v() + "% " + v() + "% " + v() + "%";
  }
  function blobPath(seed, size) {
    var rnd = mulberry32(seed * 7 + 1), cx = size / 2, cy = size / 2, pts = [], N = 8, i;
    for (i = 0; i < N; i++) {
      var a = (i / N) * Math.PI * 2, r = size * (0.32 + rnd() * 0.14);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    var d = "M" + pts[0][0].toFixed(1) + "," + pts[0][1].toFixed(1);
    for (i = 0; i < N; i++) {
      var p0 = pts[i], p1 = pts[(i + 1) % N], p2 = pts[(i + 2) % N], pm = pts[(i - 1 + N) % N];
      var c1 = [p0[0] + (p1[0] - pm[0]) / 6, p0[1] + (p1[1] - pm[1]) / 6];
      var c2 = [p1[0] - (p2[0] - p0[0]) / 6, p1[1] - (p2[1] - p0[1]) / 6];
      d += "C" + c1[0].toFixed(1) + "," + c1[1].toFixed(1) + " " + c2[0].toFixed(1) + "," + c2[1].toFixed(1) + " " + p1[0].toFixed(1) + "," + p1[1].toFixed(1);
    }
    return d + "Z";
  }
  TK.register("css-blob-generator", function (root) {
    var box = cssBox(root, "CSS border-radius");
    var ctrls = TK.el('<div class="btn-row">' + numField("Seed", 7, 1, 99999) + colorField("Fill", "#FF5C38") +
      '<button type="button" class="btn primary rand">Randomise</button><button type="button" class="btn ghost svg">Download as SVG</button></div>');
    root.appendChild(ctrls); root.appendChild(box.wrap);
    var seedIn = ctrls.querySelectorAll("input")[0], colIn = ctrls.querySelectorAll("input")[1];
    function update() {
      var seed = +seedIn.value || 1, radius = blobRadius(seed);
      box.out.value = "border-radius: " + radius + ";\nbackground: " + colIn.value + ";";
      box.prev.innerHTML = '<div style="padding:26px;text-align:center"><div style="width:190px;height:190px;margin:auto;background:' + colIn.value + ";border-radius:" + radius + '"></div></div>';
    }
    ctrls.addEventListener("input", update); ctrls.addEventListener("change", update);
    ctrls.querySelector(".rand").addEventListener("click", function () { seedIn.value = Math.floor(Math.random() * 99999) + 1; update(); });
    ctrls.querySelector(".svg").addEventListener("click", function () {
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><path d="' + blobPath(+seedIn.value || 1, 300) + '" fill="' + colIn.value + '"/></svg>';
      TK.downloadText(svg, "blob.svg", "image/svg+xml");
    });
    update();
  }, { radius: blobRadius, path: blobPath });

  /* ── 9) CSS Noise ───────────────────────────────────────────── */
  function noiseCss(freq, octaves, opacity) {
    var svg = "<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='" +
      freq + "' numOctaves='" + octaves + "' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='" + opacity + "'/></svg>";
    return "background-image: url(\"data:image/svg+xml," + encodeURIComponent(svg).replace(/'/g, "%27") + "\");";
  }
  TK.register("css-noise-generator", function (root) {
    var box = cssBox(root, "CSS");
    var ctrls = TK.el('<div class="btn-row">' + colorField("Surface", "#3B2FBF") + numField("Base frequency", 0.8, 0.05, 2, 0.05) +
      numField("Octaves", 3, 1, 6) + numField("Opacity", 0.5, 0.05, 1, 0.05) + "</div>");
    root.appendChild(ctrls); root.appendChild(box.wrap);
    var ins = ctrls.querySelectorAll("input");
    function update() {
      var css = noiseCss(+ins[1].value, +ins[2].value, +ins[3].value);
      box.out.value = ".noise-overlay {\n  position: relative;\n}\n.noise-overlay::after {\n  content: \"\";\n  position: absolute; inset: 0;\n  " + css + "\n  pointer-events: none;\n}";
      box.prev.innerHTML = '<div style="height:150px;border-radius:12px;background:' + ins[0].value + ";background-image:" + css.match(/url\([^)]*\)/)[0].replace(/^/, "") + '"></div>';
      var holder = box.prev.firstElementChild;
      holder.style.backgroundImage = css.substring(css.indexOf("url("), css.indexOf(");") + 1);
    }
    ctrls.addEventListener("input", update); ctrls.addEventListener("change", update); update();
  }, { cssFor: noiseCss });

  /* ── 10+11) clamp tools ─────────────────────────────────────── */
  function clampCalc(minPx, maxPx, minVw, maxVw, rootPx) {
    rootPx = rootPx || 16;
    var slope = (maxPx - minPx) / (maxVw - minVw); // px per px of viewport
    var interceptPx = minPx - slope * minVw;
    var css = "clamp(" + (minPx / rootPx) + "rem, " + (interceptPx / rootPx).toFixed(4) + "rem + " + (slope * 100).toFixed(4) + "vw, " + (maxPx / rootPx) + "rem)";
    return { css: css, slopeVw: +(slope * 100).toFixed(4), interceptRem: +(interceptPx / rootPx).toFixed(4) };
  }
  function clampSizeAt(o, w) {
    var slope = (o.maxPx - o.minPx) / (o.maxVw - o.minVw);
    var v = o.minPx + slope * (w - o.minVw);
    return Math.max(o.minPx, Math.min(o.maxPx, v));
  }
  var clampFields = [
    { id: "minPx", label: "Minimum size (px)", def: 16, min: 1, step: 1 },
    { id: "maxPx", label: "Maximum size (px)", def: 32, min: 1, step: 1 },
    { id: "minVw", label: "Small viewport (px)", def: 360, min: 50, step: 10 },
    { id: "maxVw", label: "Large viewport (px)", def: 1200, min: 100, step: 10 },
    { id: "rootPx", label: "Root font size (px)", def: 16, min: 8, step: 1 }
  ];
  TK.register("css-clamp-generator", function (root) {
    TK.calcTool(root, clampFields, function (v) {
      if (v.maxVw <= v.minVw) return '<p class="err">Large viewport must be wider than the small viewport.</p>';
      var r = clampCalc(v.minPx, v.maxPx, v.minVw, v.maxVw, v.rootPx);
      return "<p>Fluid CSS: <strong><code>font-size: " + TK.esc(r.css) + ";</code></strong></p>" +
        "<p class='note'>Slope " + r.slopeVw + "vw, intercept " + r.interceptRem + "rem. Size grows linearly between the two viewports and is clamped outside them.</p>" +
        '<p style="font-size:' + r.css + '">Fluid preview text — resize the browser to feel it.</p>';
    });
  }, { calc: clampCalc, sizeAt: clampSizeAt });
  TK.register("responsive-font-calculator", function (root) {
    TK.calcTool(root, clampFields.concat([{ id: "testW", label: "Test viewport width (px)", def: 768, min: 50, step: 10 }]), function (v) {
      if (v.maxVw <= v.minVw) return '<p class="err">Large viewport must be wider than the small viewport.</p>';
      var at = clampSizeAt(v, v.testW);
      var rows = [320, 480, 768, 1024, 1280, 1440, 1920].map(function (w) {
        return "<tr" + (w === v.testW ? ' style="font-weight:700"' : "") + "><td>" + w + "px</td><td>" + clampSizeAt(v, w).toFixed(2) + "px</td><td>" + (clampSizeAt(v, w) / v.rootPx).toFixed(3) + "rem</td></tr>";
      }).join("");
      return "<p>At <strong>" + v.testW + "px</strong> wide, the font is <strong>" + at.toFixed(2) + "px</strong> (" + (at / v.rootPx).toFixed(3) + "rem).</p>" +
        '<table class="tbl"><thead><tr><th>Viewport</th><th>Font size</th><th>rem</th></tr></thead><tbody>' + rows + "</tbody></table>" +
        "<p class='note'>Rule: <code>font-size: " + TK.esc(clampCalc(v.minPx, v.maxPx, v.minVw, v.maxVw, v.rootPx).css) + ";</code></p>";
    });
  }, { sizeAt: clampSizeAt });

  /* ── 12) Color Blindness Checker ────────────────────────────── */
  var CVD = {
    protanopia: [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758],
    protanomaly: [0.817, 0.183, 0, 0.333, 0.667, 0, 0, 0.125, 0.875],
    deuteranopia: [0.625, 0.375, 0, 0.7, 0.3, 0, 0, 0.3, 0.7],
    deuteranomaly: [0.8, 0.2, 0, 0.258, 0.742, 0, 0, 0.142, 0.858],
    tritanopia: [0.95, 0.05, 0, 0, 0.433, 0.567, 0, 0.475, 0.525],
    tritanomaly: [0.967, 0.033, 0, 0, 0.733, 0.267, 0, 0.183, 0.817],
    achromatopsia: [0.299, 0.587, 0.114, 0.299, 0.587, 0.114, 0.299, 0.587, 0.114],
    achromatomaly: [0.618, 0.320, 0.062, 0.163, 0.775, 0.062, 0.163, 0.320, 0.516]
  };
  function simulateColor(hex, type) {
    var m = CVD[type]; if (!m) throw new Error("Unknown simulation type: " + type);
    var c = hexToRgb(hex);
    return rgbToHex(
      c.r * m[0] + c.g * m[1] + c.b * m[2],
      c.r * m[3] + c.g * m[4] + c.b * m[5],
      c.r * m[6] + c.g * m[7] + c.b * m[8]);
  }
  TK.register("color-blindness-checker", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Palette (one hex colour per line)</span><textarea class="pal" rows="6">#FF5C38\n#1B9AAA\n#FFC53D\n#6C4CF1\n#2E933C\n#EF476F</textarea></label>' +
      '<label class="fld inline"><span>Simulate</span><select class="type">' + Object.keys(CVD).map(function (k) { return '<option>' + k + "</option>"; }).join("") + '</select></label>' +
      '<div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    function update() {
      var type = wrap.querySelector(".type").value;
      var cols = wrap.querySelector(".pal").value.split(/\n+/).map(function (s) { return s.trim(); }).filter(function (s) { return /^#?[0-9a-fA-F]{6}$/.test(s) || /^#?[0-9a-fA-F]{3}$/.test(s); })
        .map(function (s) { return s.startsWith("#") ? s : "#" + s; });
      var swatches = cols.map(function (c) {
        var sim = simulateColor(c, type);
        return '<div style="display:inline-block;margin:4px;text-align:center"><div style="width:74px;height:44px;border-radius:8px;background:' + c + '"></div><div style="font-size:11px">' + c + '</div>' +
          '<div style="width:74px;height:44px;border-radius:8px;background:' + sim + '"></div><div style="font-size:11px">' + sim + "</div></div>";
      }).join("");
      var first = cols[0] || "#FF5C38", second = cols[1] || "#FFFFFF";
      out.innerHTML = "<p class='note'>Top row: original · Bottom row: as seen with <strong>" + TK.esc(type) + "</strong></p>" + swatches +
        '<div style="margin-top:12px;border:1px solid var(--line,#ccc);border-radius:10px;padding:14px;background:' + simulateColor("#FFFFFF", type) + '">' +
        '<button type="button" style="background:' + simulateColor(first, type) + ";color:" + simulateColor("#FFFFFF", type) + ';border:0;border-radius:8px;padding:9px 16px;font-weight:700">Simulated UI button</button> ' +
        '<a href="#" onclick="return false" style="color:' + simulateColor(second === "#FFFFFF" ? first : second, type) + '">Simulated link</a></div>';
    }
    wrap.addEventListener("input", update); wrap.addEventListener("change", update); update();
  }, { simulate: simulateColor, types: Object.keys(CVD) });

  /* ── 13) CSS Background Generator ───────────────────────────── */
  function bgCss(preset, c1, c2, size) {
    switch (preset) {
      case "dots": return "background-color: " + c1 + ";\nbackground-image: radial-gradient(" + c2 + " 1.5px, transparent 1.6px);\nbackground-size: " + size + "px " + size + "px;";
      case "grid": return "background-color: " + c1 + ";\nbackground-image: linear-gradient(" + c2 + " 1px, transparent 1px), linear-gradient(90deg, " + c2 + " 1px, transparent 1px);\nbackground-size: " + size + "px " + size + "px;";
      case "stripes": return "background: repeating-linear-gradient(45deg, " + c1 + " 0 " + size + "px, " + c2 + " " + size + "px " + size * 2 + "px);";
      case "checker": return "background-color: " + c1 + ";\nbackground-image: conic-gradient(" + c2 + " 25%, transparent 0 50%, " + c2 + " 0 75%, transparent 0);\nbackground-size: " + size * 2 + "px " + size * 2 + "px;";
      case "radial": return "background: radial-gradient(circle at 30% 20%, " + c2 + ", " + c1 + " 65%);";
      default: return "background: linear-gradient(135deg, " + c1 + ", " + c2 + ");";
    }
  }
  TK.register("css-background-generator", function (root) {
    var box = cssBox(root, "CSS");
    var ctrls = TK.el('<div class="btn-row"><label class="fld inline"><span>Style</span><select class="preset"><option value="linear">Linear gradient</option><option value="radial">Radial glow</option><option value="dots">Dots</option><option value="grid">Grid</option><option value="stripes">Stripes</option><option value="checker">Checker</option></select></label>' +
      colorField("Colour 1", "#3B2FBF") + colorField("Colour 2", "#FF5C38") + numField("Tile size", 24, 6, 120) + "</div>");
    root.appendChild(ctrls); root.appendChild(box.wrap);
    var ins = ctrls.querySelectorAll("input");
    function update() {
      var css = bgCss(ctrls.querySelector(".preset").value, ins[0].value, ins[1].value, +ins[2].value);
      box.out.value = css;
      box.prev.innerHTML = '<div class="bgprev" style="height:170px;border-radius:12px"></div>';
      var el = box.prev.querySelector(".bgprev");
      css.split(";\n").forEach(function (decl) {
        var kv = decl.replace(/;$/, "").split(": ");
        if (kv.length === 2) el.style.setProperty(kv[0].replace(/^background$/, "background"), kv[1]);
      });
      // Apply verbatim via cssText for correctness:
      el.style.cssText = "height:170px;border-radius:12px;" + css.replace(/\n/g, "");
    }
    ctrls.addEventListener("input", update); ctrls.addEventListener("change", update); update();
  }, { cssFor: bgCss });

  /* ── 14) Mesh Gradient ──────────────────────────────────────── */
  function meshBlobs(seed) {
    var rnd = mulberry32(seed), palette = ["#FF5C38", "#6C4CF1", "#1B9AAA", "#FFC53D", "#EF476F", "#2E933C"];
    var blobs = [];
    for (var i = 0; i < 6; i++) blobs.push({ color: palette[i], x: Math.round(rnd() * 90) + 5, y: Math.round(rnd() * 90) + 5, r: Math.round(28 + rnd() * 30) });
    return blobs;
  }
  function meshCss(blobs, base) {
    var layers = blobs.map(function (b) {
      return "radial-gradient(circle at " + b.x + "% " + b.y + "%, " + b.color + " 0, transparent " + b.r + "%)";
    });
    return "background-color: " + base + ";\nbackground-image: " + layers.join(",\n  ") + ";";
  }
  TK.register("mesh-gradient-generator", function (root) {
    var box = cssBox(root, "CSS");
    var ctrls = TK.el('<div class="btn-row">' + numField("Seed", 3, 1, 99999) + colorField("Base", "#14122B") +
      '<button type="button" class="btn primary rand">Shuffle blobs</button><button type="button" class="btn ghost png">Download PNG</button></div>');
    root.appendChild(ctrls); root.appendChild(box.wrap);
    var seedIn = ctrls.querySelectorAll("input")[0], baseIn = ctrls.querySelectorAll("input")[1];
    function blobs() { return meshBlobs(+seedIn.value || 1); }
    function update() {
      var css = meshCss(blobs(), baseIn.value);
      box.out.value = css;
      box.prev.innerHTML = '<div style="height:230px;border-radius:12px;' + css.replace(/\n/g, "") + '"></div>';
    }
    ctrls.addEventListener("input", update); ctrls.addEventListener("change", update);
    ctrls.querySelector(".rand").addEventListener("click", function () { seedIn.value = Math.floor(Math.random() * 99999) + 1; update(); });
    ctrls.querySelector(".png").addEventListener("click", function () {
      var c = document.createElement("canvas"); c.width = 1280; c.height = 800;
      var ctx = c.getContext("2d");
      ctx.fillStyle = baseIn.value; ctx.fillRect(0, 0, c.width, c.height);
      blobs().forEach(function (b) {
        var g = ctx.createRadialGradient(b.x / 100 * c.width, b.y / 100 * c.height, 0, b.x / 100 * c.width, b.y / 100 * c.height, b.r / 100 * c.width);
        g.addColorStop(0, b.color); g.addColorStop(1, "transparent");
        ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
      });
      TK.canvasToBlob(c, "image/png").then(function (blob) { TK.download(blob, "mesh-gradient.png"); });
    });
    update();
  }, { blobs: meshBlobs, cssFor: meshCss });

  /* ── 15) Pattern Generator (SVG tiles) ──────────────────────── */
  function tileSvg(o) {
    var s = o.gap, half = s / 2, shape = "";
    var rot = ' transform="rotate(' + o.rotation + " " + half + " " + half + ')"';
    if (o.shape === "circle") shape = '<circle cx="' + half + '" cy="' + half + '" r="' + o.size / 2 + '" fill="' + o.fg + '"/>';
    else if (o.shape === "square") shape = '<rect x="' + (half - o.size / 2) + '" y="' + (half - o.size / 2) + '" width="' + o.size + '" height="' + o.size + '" fill="' + o.fg + '"' + rot + "/>";
    else if (o.shape === "triangle") shape = '<path d="M' + half + "," + (half - o.size / 2) + " L" + (half + o.size / 2) + "," + (half + o.size / 2) + " L" + (half - o.size / 2) + "," + (half + o.size / 2) + ' Z" fill="' + o.fg + '"' + rot + "/>";
    else if (o.shape === "diamond") shape = '<path d="M' + half + "," + (half - o.size / 2) + " L" + (half + o.size / 2) + "," + half + " L" + half + "," + (half + o.size / 2) + " L" + (half - o.size / 2) + "," + half + ' Z" fill="' + o.fg + '"/>';
    else if (o.shape === "cross") shape = '<path d="M' + (half - o.size / 6) + "," + (half - o.size / 2) + " h" + o.size / 3 + " v" + o.size / 3 + " h" + o.size / 3 + " v" + o.size / 3 + " h-" + o.size / 3 + " v" + o.size / 3 + " h-" + o.size / 3 + " v-" + o.size / 3 + " h-" + o.size / 3 + " v-" + o.size / 3 + " h" + o.size / 3 + ' Z" fill="' + o.fg + '"/>';
    else shape = '<line x1="0" y1="' + half + '" x2="' + s + '" y2="' + half + '" stroke="' + o.fg + '" stroke-width="' + Math.max(1, o.size / 6) + '"' + rot + "/>";
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + " " + s + '"><rect width="' + s + '" height="' + s + '" fill="' + o.bg + '"/>' + shape + "</svg>";
  }
  TK.register("pattern-generator", function (root) {
    var box = cssBox(root, "CSS (tile as background)");
    var ctrls = TK.el('<div class="btn-row"><label class="fld inline"><span>Shape</span><select class="shape"><option>circle</option><option>square</option><option>triangle</option><option>diamond</option><option>cross</option><option>lines</option></select></label>' +
      colorField("Shape colour", "#FF5C38") + colorField("Background", "#14122B") +
      numField("Shape size", 14, 2, 60) + numField("Tile gap", 36, 10, 120) + numField("Rotation", 0, 0, 180) +
      '<button type="button" class="btn ghost dl">Download SVG tile</button></div>');
    root.appendChild(ctrls); root.appendChild(box.wrap);
    var ins = ctrls.querySelectorAll("input");
    function opts() { return { shape: ctrls.querySelector(".shape").value, fg: ins[0].value, bg: ins[1].value, size: +ins[2].value, gap: +ins[3].value, rotation: +ins[4].value }; }
    function update() {
      var svg = tileSvg(opts());
      box.out.value = 'background-image: url("data:image/svg+xml,' + encodeURIComponent(svg) + '");\nbackground-size: ' + opts().gap + "px " + opts().gap + "px;";
      box.prev.innerHTML = '<div style="height:190px;border-radius:12px;background-image:url(&quot;data:image/svg+xml,' + encodeURIComponent(svg) + '&quot;);background-size:' + opts().gap + 'px"></div>';
    }
    ctrls.addEventListener("input", update); ctrls.addEventListener("change", update);
    ctrls.querySelector(".dl").addEventListener("click", function () { TK.downloadText(tileSvg(opts()), "pattern-tile.svg", "image/svg+xml"); });
    update();
  }, { tile: tileSvg });

  /* ── 16) Noise Texture Generator ────────────────────────────── */
  function noisePixel(rnd, mode) {
    var v = Math.floor(rnd() * 256);
    if (mode === "color") return [Math.floor(rnd() * 256), Math.floor(rnd() * 256), Math.floor(rnd() * 256), 255];
    if (mode === "alpha") return [0, 0, 0, v];
    return [v, v, v, 255];
  }
  TK.register("noise-texture-generator", function (root) {
    var wrap = TK.el('<div><div class="btn-row"><label class="fld inline"><span>Mode</span><select class="mode"><option value="mono">Monochrome</option><option value="color">Colour</option><option value="alpha">Alpha grain (transparent)</option></select></label>' +
      numField("Size", 256, 64, 512, 64) + numField("Seed", 11, 1, 99999) +
      '<button type="button" class="btn primary gen">Generate</button><button type="button" class="btn ghost dl">Download PNG</button></div>' +
      '<div class="stage"></div><p class="note">Pixel noise is generated locally with a seeded random generator — the same seed always gives the same texture.</p></div>');
    root.appendChild(wrap);
    var canvas = null;
    function gen() {
      var size = +wrap.querySelectorAll("input")[0].value, seed = +wrap.querySelectorAll("input")[1].value;
      var mode = wrap.querySelector(".mode").value;
      canvas = document.createElement("canvas"); canvas.width = size; canvas.height = size;
      canvas.style.width = "256px"; canvas.style.imageRendering = "pixelated";
      var ctx = canvas.getContext("2d");
      if (ctx && ctx.createImageData) {
        var img = ctx.createImageData(size, size), rnd = mulberry32(seed);
        for (var i = 0; i < img.data.length; i += 4) {
          var px = noisePixel(rnd, mode);
          img.data[i] = px[0]; img.data[i + 1] = px[1]; img.data[i + 2] = px[2]; img.data[i + 3] = px[3];
        }
        ctx.putImageData(img, 0, 0);
      }
      var stage = wrap.querySelector(".stage"); stage.innerHTML = ""; stage.appendChild(canvas);
    }
    wrap.querySelector(".gen").addEventListener("click", gen);
    wrap.querySelector(".dl").addEventListener("click", function () {
      if (!canvas) gen();
      if (canvas) TK.canvasToBlob(canvas, "image/png").then(function (b) { if (b) TK.download(b, "noise-texture.png"); });
    });
    gen();
  }, { pixel: noisePixel, rng: mulberry32 });

  /* ── 17) CSS Pattern Generator ──────────────────────────────── */
  var CSS_PATTERNS = {
    "Blueprint grid": function (c1, c2, s) { return "background-color: " + c1 + ";\nbackground-image: linear-gradient(" + c2 + " 1px, transparent 1px), linear-gradient(90deg, " + c2 + " 1px, transparent 1px);\nbackground-size: " + s + "px " + s + "px;"; },
    "Polka dots": function (c1, c2, s) { return "background-color: " + c1 + ";\nbackground-image: radial-gradient(" + c2 + " 22%, transparent 23%), radial-gradient(" + c2 + " 22%, transparent 23%);\nbackground-size: " + s + "px " + s + "px;\nbackground-position: 0 0, " + s / 2 + "px " + s / 2 + "px;"; },
    "Diagonal stripes": function (c1, c2, s) { return "background: repeating-linear-gradient(-45deg, " + c1 + " 0 " + s + "px, " + c2 + " " + s + "px " + s * 2 + "px);"; },
    "Zigzag": function (c1, c2, s) { return "background-color: " + c1 + ";\nbackground-image: linear-gradient(135deg, " + c2 + " 25%, transparent 25%), linear-gradient(225deg, " + c2 + " 25%, transparent 25%);\nbackground-size: " + s * 2 + "px " + s * 2 + "px;"; },
    "Checkerboard": function (c1, c2, s) { return "background-color: " + c1 + ";\nbackground-image: conic-gradient(" + c2 + " 25%, transparent 0 50%, " + c2 + " 0 75%, transparent 0);\nbackground-size: " + s * 2 + "px " + s * 2 + "px;"; },
    "Crosses": function (c1, c2, s) { return "background-color: " + c1 + ";\nbackground-image: radial-gradient(circle, transparent 62%, " + c2 + " 63%, " + c2 + " 68%, transparent 69%), radial-gradient(circle, transparent 62%, " + c2 + " 63%, " + c2 + " 68%, transparent 69%);\nbackground-size: " + s + "px " + s + "px;"; },
    "Honeycomb hint": function (c1, c2, s) { return "background-color: " + c1 + ";\nbackground-image: radial-gradient(circle at 50% 0, transparent 68%, " + c2 + " 69%, " + c2 + " 74%, transparent 75%), radial-gradient(circle at 50% 100%, transparent 68%, " + c2 + " 69%, " + c2 + " 74%, transparent 75%);\nbackground-size: " + s + "px " + s + "px;"; },
    "Concentric rings": function (c1, c2, s) { return "background-color: " + c1 + ";\nbackground-image: repeating-radial-gradient(circle at 50% 50%, " + c1 + " 0 " + Math.round(s * 0.6) + "px, " + c2 + " " + Math.round(s * 0.6) + "px " + s + "px);"; }
  };
  TK.register("css-pattern-generator", function (root) {
    var box = cssBox(root, "CSS");
    var ctrls = TK.el('<div class="btn-row"><label class="fld inline"><span>Pattern</span><select class="pat">' +
      Object.keys(CSS_PATTERNS).map(function (k) { return "<option>" + k + "</option>"; }).join("") + "</select></label>" +
      colorField("Base", "#14122B") + colorField("Line / dot", "#FF5C38") + numField("Scale", 28, 8, 100) + "</div>");
    root.appendChild(ctrls); root.appendChild(box.wrap);
    var ins = ctrls.querySelectorAll("input");
    function update() {
      var css = CSS_PATTERNS[ctrls.querySelector(".pat").value](ins[0].value, ins[1].value, +ins[2].value);
      box.out.value = css;
      box.prev.innerHTML = '<div class="pprev" style="height:190px;border-radius:12px"></div>';
      box.prev.querySelector(".pprev").style.cssText = "height:190px;border-radius:12px;" + css.replace(/\n/g, "");
    }
    ctrls.addEventListener("input", update); ctrls.addEventListener("change", update); update();
  }, { patterns: CSS_PATTERNS });
})();
