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
    { name: "Modern SaaS", head: "'Segoe UI', 'Helvetica Neue', Arial, sans-serif", body: "Calibri, 'Segoe UI', Arial, sans-serif", note: "Grotesque headlines over a warmer humanist body face." },
    { name: "Bookish", head: "'Palatino Linotype', 'Book Antiqua', Palatino, serif", body: "Georgia, 'Times New Roman', serif", note: "Warm old-style serifs for long reading." },
    { name: "Technical", head: "'Courier New', Courier, monospace", body: "'Segoe UI', Tahoma, sans-serif", note: "Mono headlines give docs and dev tools an engineered feel." },
    { name: "Friendly Rounded", head: "Verdana, Geneva, sans-serif", body: "'Trebuchet MS', 'Segoe UI', sans-serif", note: "Open letterforms, approachable at small sizes." },
    { name: "High Contrast", head: "'Playfair Display', Georgia, serif", body: "'Helvetica Neue', Arial, sans-serif", webfont: "Playfair Display", note: "Playfair Display is loaded from Google Fonts for this preview, and the copied CSS includes the <link> to load it." },
    { name: "Swiss", head: "'Helvetica Neue', Helvetica, Arial, sans-serif", body: "'Arial Narrow', Arial, Helvetica, sans-serif", note: "Grid, grotesque, no decoration. Let spacing speak." },
    { name: "Slab & Sans", head: "'Rockwell', 'Courier Bold', Georgia, serif", body: "Tahoma, Verdana, sans-serif", note: "Slab headlines with a sturdy humanist body." },
    { name: "Elegant Thin", head: "'Century Gothic', Futura, 'Trebuchet MS', sans-serif", body: "'Trebuchet MS', 'Segoe UI', sans-serif", note: "Geometric headlines, humanist body text." },
    { name: "System + Serif", head: "-apple-system, 'Segoe UI', Roboto, sans-serif", body: "ui-serif, Georgia, 'Times New Roman', serif", note: "Zero-download system sans headlines over the reader's serif body face." }
  ];
  function pairingCss(p) {
    var css = "h1, h2, h3 {\n  font-family: " + p.head + ";\n}\nbody {\n  font-family: " + p.body + ";\n}";
    if (p.webfont) {
      var fam = p.webfont.replace(/ /g, "+");
      css = '<link href="https://fonts.googleapis.com/css2?family=' + fam + ':wght@400;700&display=swap" rel="stylesheet">\n\n' + css;
    }
    return css;
  }
  function ensureWebfont(name) {
    if (!name || document.querySelector('link[data-tk-font="' + name + '"]')) return;
    var l = document.createElement("link");
    l.rel = "stylesheet"; l.setAttribute("data-tk-font", name);
    l.href = "https://fonts.googleapis.com/css2?family=" + name.replace(/ /g, "+") + ":wght@400;700&display=swap";
    document.head.appendChild(l);
  }
  TK.register("font-pairing-finder", function (root) {
    var box = cssBox(root, "CSS for this pairing");
    var sel = TK.el('<label class="fld"><span>Pairing</span><select class="pair">' +
      PAIRINGS.map(function (p, i) { return '<option value="' + i + '">' + TK.esc(p.name) + "</option>"; }).join("") + "</select></label>");
    var sample = TK.el('<label class="fld"><span>Sample text</span><input class="sample" value="Design is intelligence made visible"></label>');
    root.appendChild(sel); root.appendChild(sample); root.appendChild(box.wrap);
    function update() {
      var p = PAIRINGS[+sel.querySelector("select").value];
      ensureWebfont(p.webfont);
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
  function sanitizeSvg(svg) {
    var parsed = parseSvg(svg);
    Array.prototype.forEach.call(parsed.doc.querySelectorAll("script, foreignObject"), function (n) { n.remove(); });
    Array.prototype.forEach.call(parsed.doc.querySelectorAll("*"), function (n) {
      Array.prototype.slice.call(n.attributes || []).forEach(function (a) {
        var nm = a.name.toLowerCase(), val = String(a.value || "").trim().toLowerCase();
        if (nm.indexOf("on") === 0) n.removeAttribute(a.name);
        else if ((nm === "href" || nm === "xlink:href") && val.indexOf("javascript:") === 0) n.removeAttribute(a.name);
      });
    });
    return new XMLSerializer().serializeToString(parsed.el);
  }
  function svgBaseWidth(info) {
    var w = parseFloat(info.width);
    if (w) return w;
    if (info.viewBox) { var parts = String(info.viewBox).trim().split(/[\s,]+/); var vw = parseFloat(parts[2]); if (vw) return vw; }
    return 300;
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
        holder.innerHTML = sanitizeSvg(svg);
        var svgEl = holder.querySelector("svg");
        if (svgEl) { svgEl.style.maxWidth = "none"; }
        out.querySelector(".zoom").addEventListener("input", function () {
          if (svgEl) { var z = +this.value / 100; svgEl.style.width = (svgBaseWidth(info) * z) + "px"; }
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
  }, { info: svgInfo, sanitize: sanitizeSvg, baseWidth: svgBaseWidth });

  function roundNumsIn(value) {
    return String(value).replace(/-?\d+\.\d{3,}/g, function (m) { return String(Math.round(parseFloat(m) * 100) / 100); });
  }
  function optimizeSvg(svg) {
    var before = new Blob([svg]).size;
    var parsed = parseSvg(svg), doc = parsed.doc, el = parsed.el;
    // Remove editor cruft and comments.
    Array.prototype.forEach.call(doc.querySelectorAll("metadata, title"), function (n) { if (n.tagName === "metadata") n.remove(); });
    Array.prototype.forEach.call(doc.querySelectorAll("*"), function (n) {
      if (/^(sodipodi|inkscape):/i.test(n.tagName)) { n.remove(); return; }
      Array.prototype.slice.call(n.attributes || []).forEach(function (a) {
        if (/^(inkscape|sodipodi):/i.test(a.name) || a.name === "id" && /^layer/i.test(a.value)) { /* keep ids: they may be referenced */ }
        if (/^(inkscape|sodipodi):/i.test(a.name)) n.removeAttribute(a.name);
      });
    });
    (function walk(node, inText) {
      var tag = node.tagName ? node.tagName.toLowerCase() : "";
      var keep = inText || tag === "text" || tag === "tspan" || tag === "style";
      Array.prototype.slice.call(node.childNodes || []).forEach(function (ch) {
        if (ch.nodeType === 8) { node.removeChild(ch); return; } // comments
        if (ch.nodeType === 3) {
          // Collapse whitespace ONLY outside text-bearing elements, and
          // only for whitespace-only nodes between elements.
          if (!keep && !/\S/.test(ch.nodeValue)) node.removeChild(ch);
          return;
        }
        if (ch.nodeType === 1) walk(ch, keep);
      });
    })(el, false);
    // Round long decimals in geometry attributes (paths, points, coords).
    Array.prototype.forEach.call(doc.querySelectorAll("*"), function (n) {
      ["d", "points", "x", "y", "x1", "x2", "y1", "y2", "cx", "cy", "r", "rx", "ry", "width", "height", "transform"].forEach(function (attr) {
        if (n.hasAttribute && n.hasAttribute(attr)) n.setAttribute(attr, roundNumsIn(n.getAttribute(attr)));
      });
    });
    var out = new XMLSerializer().serializeToString(el);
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
    var bc = o.borderColor || "#111111";
    return "background: " + o.bg + ";\ncolor: " + o.fg + ";\nborder: " + o.border + "px solid " + bc + ";\nborder-radius: " + o.radius +
      "px;\nbox-shadow: " + o.offset + "px " + o.offset + "px 0 " + o.shadow + ";\nfont-weight: 700;\npadding: 14px 22px;\n" +
      "transition: transform 120ms ease, box-shadow 120ms ease;\n" +
      "/* hover: the button presses onto its shadow */\n" +
      ".brutal:hover { transform: translate(" + o.offset + "px, " + o.offset + "px); box-shadow: 0 0 0 " + o.shadow + "; }\n" +
      ".brutal:active { transform: translate(" + o.offset + "px, " + o.offset + "px) scale(0.98); box-shadow: 0 0 0 " + o.shadow + "; }";
  }
  TK.register("neo-brutalism-generator", function (root) {
    var box = cssBox(root, "CSS (button / card)");
    var ctrls = TK.el('<div class="btn-row">' + colorField("Background", "#FFDC58") + colorField("Text", "#111111") + colorField("Shadow", "#111111") + colorField("Border", "#111111") +
      numField("Shadow offset", 6, 0, 20) + numField("Border width", 3, 1, 8) + numField("Radius", 4, 0, 30) + "</div>");
    root.appendChild(ctrls); root.appendChild(box.wrap);
    var ins = ctrls.querySelectorAll("input");
    function update() {
      var css = brutalCss({ bg: ins[0].value, fg: ins[1].value, shadow: ins[2].value, borderColor: ins[3].value, offset: +ins[4].value, border: +ins[5].value, radius: +ins[6].value });
      box.out.value = css;
      var mainCss = css.split("\ntransition:")[0];
      box.prev.innerHTML = '<style>.brutal:hover{transform:translate(' + ins[4].value + 'px,' + ins[4].value + 'px);box-shadow:0 0 0 ' + ins[2].value + ' !important}</style>' +
        '<div style="background:#FFF6E9;padding:30px;border-radius:12px;text-align:center"><button type="button" class="brutal" style="' + mainCss.replace(/\n/g, "") + 'transition:transform 120ms ease, box-shadow 120ms ease">Brutal button — hover me</button></div>';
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
  function blobSvgPath(seed, size) {
    // The CSS preview is a square div with this border-radius, so its
    // silhouette is a rounded rect with these corner radii — draw exactly
    // that as a path, so the download matches the screen.
    var parts = blobRadius(seed).split("/").map(function (side) { return side.trim().split(/\s+/).map(function (v) { return parseFloat(v) / 100 * size; }); });
    var hx = parts[0], vy = parts[1]; // [tl, tr, br, bl] each axis
    function n(v) { return Math.round(v * 10) / 10; }
    return "M" + n(hx[0]) + ",0 " +
      "L" + n(size - hx[1]) + ",0 A" + n(hx[1]) + "," + n(vy[1]) + " 0 0 1 " + n(size) + "," + n(vy[1]) + " " +
      "L" + n(size) + "," + n(size - vy[2]) + " A" + n(hx[2]) + "," + n(vy[2]) + " 0 0 1 " + n(size - hx[2]) + "," + n(size) + " " +
      "L" + n(hx[3]) + "," + n(size) + " A" + n(hx[3]) + "," + n(vy[3]) + " 0 0 1 0," + n(size - vy[3]) + " " +
      "L0," + n(vy[0]) + " A" + n(hx[0]) + "," + n(vy[0]) + " 0 0 1 " + n(hx[0]) + ",0 Z";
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
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><path d="' + blobSvgPath(+seedIn.value || 1, 300) + '" fill="' + colIn.value + '"/></svg>';
      TK.downloadText(svg, "blob.svg", "image/svg+xml");
    });
    update();
  }, { radius: blobRadius, path: blobPath, svgPath: blobSvgPath });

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
    var slopeVw = slope * 100;
    var mid = slopeVw < 0
      ? (interceptPx / rootPx).toFixed(4) + "rem - " + Math.abs(slopeVw).toFixed(4) + "vw"
      : (interceptPx / rootPx).toFixed(4) + "rem + " + slopeVw.toFixed(4) + "vw";
    var css = "clamp(" + (minPx / rootPx) + "rem, " + mid + ", " + (maxPx / rootPx) + "rem)";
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
    TK.calcTool(root, clampFields.concat([{ id: "testW", label: "Test viewport width (px)", def: 768, min: 50, step: 10 }]), function (v) {
      if (v.maxVw <= v.minVw) return '<p class="err">Large viewport must be wider than the small viewport.</p>';
      if (!(v.maxPx > v.minPx)) return '<p class="err">Maximum size must be larger than the minimum size — with min \u2265 max, clamp() can never scale (CSS always returns the minimum).</p>';
      var r = clampCalc(v.minPx, v.maxPx, v.minVw, v.maxVw, v.rootPx);
      var at = clampSizeAt(v, v.testW);
      var rows = [320, 480, 768, 1024, 1280, 1440, 1920].map(function (w) {
        return "<tr" + (w === v.testW ? ' style="font-weight:700"' : "") + "><td>" + w + "px</td><td>" + clampSizeAt(v, w).toFixed(2) + "px</td><td>" + (clampSizeAt(v, w) / v.rootPx).toFixed(3) + "rem</td></tr>";
      }).join("");
      return "<p>Fluid CSS: <strong><code>font-size: " + TK.esc(r.css) + ";</code></strong></p>" +
        "<p class='note'>Slope " + r.slopeVw + "vw, intercept " + r.interceptRem + "rem. Size grows linearly between the two viewports and is clamped outside them.</p>" +
        "<p>At your test width <strong>" + v.testW + "px</strong>, the font is <strong>" + at.toFixed(2) + "px</strong> (" + (at / v.rootPx).toFixed(3) + "rem).</p>" +
        '<table class="tbl"><thead><tr><th>Viewport</th><th>Font size</th><th>rem</th></tr></thead><tbody>' + rows + "</tbody></table>" +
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
  function rgbDist(hexA, hexB) {
    var a = hexToRgb(hexA), b = hexToRgb(hexB);
    return Math.sqrt(Math.pow(a.r - b.r, 2) + Math.pow(a.g - b.g, 2) + Math.pow(a.b - b.b, 2));
  }
  function collapsingPairs(cols, type, threshold) {
    var thr = threshold == null ? 45 : threshold, out = [];
    for (var i = 0; i < cols.length; i++) for (var j = i + 1; j < cols.length; j++) {
      var d = rgbDist(simulateColor(cols[i], type), simulateColor(cols[j], type));
      if (d < thr) out.push({ a: cols[i], b: cols[j], distance: Math.round(d * 10) / 10 });
    }
    return out;
  }
  TK.register("color-blindness-checker", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Palette (one hex colour per line)</span><textarea class="pal" rows="6">#FF5C38\n#1B9AAA\n#FFC53D\n#6C4CF1\n#2E933C\n#EF476F</textarea></label>' +
      '<label class="fld inline"><span>Simulate</span><select class="type">' + Object.keys(CVD).map(function (k) { return '<option>' + k + "</option>"; }).join("") + '</select></label>' +
      '<label class="fld inline"><span>UI mock uses palette colour #</span><select class="mocka"><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option><option>6</option></select></label>' +
      '<label class="fld inline"><span>and #</span><select class="mockb"><option>1</option><option selected>2</option><option>3</option><option>4</option><option>5</option><option>6</option></select></label>' +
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
      var ia = Math.min(cols.length - 1, +wrap.querySelector(".mocka").value - 1), ib = Math.min(cols.length - 1, +wrap.querySelector(".mockb").value - 1);
      var first = cols[ia] || "#FF5C38", second = cols[ib] || "#FFFFFF";
      var pairs = collapsingPairs(cols, type);
      var pairHtml = pairs.length
        ? '<p class="err">\u26a0 Combinations that collapse under ' + TK.esc(type) + " (simulated distance &lt; 45): " +
          pairs.map(function (pr) { return TK.esc(pr.a) + " \u2248 " + TK.esc(pr.b) + " (" + pr.distance + ")"; }).join("; ") + "</p>"
        : "<p class='note'>\u2713 No palette pair collapses under " + TK.esc(type) + " at the distance-45 threshold.</p>";
      out.innerHTML = "<p class='note'>Top row: original · Bottom row: as seen with <strong>" + TK.esc(type) + "</strong></p>" + swatches + pairHtml +
        '<div style="margin-top:12px;border:1px solid var(--line,#ccc);border-radius:10px;padding:14px;background:' + simulateColor("#FFFFFF", type) + '">' +
        '<button type="button" style="background:' + simulateColor(first, type) + ";color:" + simulateColor("#FFFFFF", type) + ';border:0;border-radius:8px;padding:9px 16px;font-weight:700">Simulated UI button</button> ' +
        '<a href="#" onclick="return false" style="color:' + simulateColor(second === "#FFFFFF" ? first : second, type) + '">Simulated link</a></div>';
    }
    wrap.addEventListener("input", update); wrap.addEventListener("change", update); update();
  }, { simulate: simulateColor, types: Object.keys(CVD), collapses: collapsingPairs, distance: rgbDist });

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
  function meshBlobs(seed, palette) {
    var rnd = mulberry32(seed);
    palette = (palette && palette.length) ? palette : ["#FF5C38", "#6C4CF1", "#1B9AAA", "#FFC53D", "#EF476F", "#2E933C"];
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
      ["#FF5C38", "#6C4CF1", "#1B9AAA", "#FFC53D", "#EF476F", "#2E933C"].map(function (c, i) { return colorField("Blob " + (i + 1), c); }).join("") +
      '<button type="button" class="btn primary rand">Shuffle blobs</button><button type="button" class="btn ghost png">Download PNG</button></div>');
    root.appendChild(ctrls); root.appendChild(box.wrap);
    var seedIn = ctrls.querySelectorAll("input")[0], baseIn = ctrls.querySelectorAll("input")[1];
    function blobColours() { return Array.prototype.slice.call(ctrls.querySelectorAll("input")).slice(2, 8).map(function (i) { return i.value; }); }
    function blobs() { return meshBlobs(+seedIn.value || 1, blobColours()); }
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
        // CSS radial-gradient(circle) on a non-square box is an ellipse
        // in effect (radius resolves per-axis in the preview's aspect);
        // match it by scaling the canvas vertically for each blob.
        ctx.save();
        ctx.translate(b.x / 100 * c.width, b.y / 100 * c.height);
        ctx.scale(1, c.height / c.width);
        var g = ctx.createRadialGradient(0, 0, 0, 0, 0, b.r / 100 * c.width);
        g.addColorStop(0, b.color); g.addColorStop(1, "transparent");
        ctx.fillStyle = g;
        ctx.fillRect(-c.width, -c.width, c.width * 2, c.width * 2);
        ctx.restore();
      });
      TK.canvasToBlob(c, "image/png").then(function (blob) { TK.download(blob, "mesh-gradient.png"); });
    });
    update();
  }, { blobs: meshBlobs, cssFor: meshCss });

  /* ── 15) Pattern Generator (SVG tiles) ──────────────────────── */
  function tileSvg(o) {
    var s = o.gap, half = s / 2;
    var rot = ' transform="rotate(' + o.rotation + " " + half + " " + half + ')"';
    var shape = "";
    if (o.shape === "circle") shape = '<circle cx="' + half + '" cy="' + half + '" r="' + o.size / 2 + '" fill="' + o.fg + '"' + rot + "/>";
    else if (o.shape === "square") shape = '<rect x="' + (half - o.size / 2) + '" y="' + (half - o.size / 2) + '" width="' + o.size + '" height="' + o.size + '" fill="' + o.fg + '"' + rot + "/>";
    else if (o.shape === "triangle") shape = '<path d="M' + half + "," + (half - o.size / 2) + " L" + (half + o.size / 2) + "," + (half + o.size / 2) + " L" + (half - o.size / 2) + "," + (half + o.size / 2) + ' Z" fill="' + o.fg + '"' + rot + "/>";
    else if (o.shape === "diamond") shape = '<path d="M' + half + "," + (half - o.size / 2) + " L" + (half + o.size / 2) + "," + half + " L" + half + "," + (half + o.size / 2) + " L" + (half - o.size / 2) + "," + half + ' Z" fill="' + o.fg + '"' + rot + "/>";
    else if (o.shape === "cross") shape = '<g' + rot + '><path d="M' + (half - o.size / 6) + "," + (half - o.size / 2) + " h" + o.size / 3 + " v" + o.size / 3 + " h" + o.size / 3 + " v" + o.size / 3 + " h-" + o.size / 3 + " v" + o.size / 3 + " h-" + o.size / 3 + " v-" + o.size / 3 + " h-" + o.size / 3 + " v-" + o.size / 3 + " h" + o.size / 3 + ' Z" fill="' + o.fg + '"/></g>';
    else shape = '<line x1="0" y1="' + half + '" x2="' + s + '" y2="' + half + '" stroke="' + o.fg + '" stroke-width="' + Math.max(1, o.size / 6) + '"' + rot + "/>";
    // Wrapped copies at the 8 neighbouring tile offsets keep the tile
    // truly seamless even when the shape is larger than the tile.
    var copies = shape;
    if (o.size > s) {
      copies = "";
      [-s, 0, s].forEach(function (dx) { [-s, 0, s].forEach(function (dy) {
        copies += '<g transform="translate(' + dx + " " + dy + ')">' + shape + "</g>";
      }); });
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + " " + s + '"><rect width="' + s + '" height="' + s + '" fill="' + o.bg + '"/>' + copies + "</svg>";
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
      numField("Size", 256, 64, 512, 64) + numField("Grain size (px — 1 = fine, higher = coarser)", 1, 1, 32, 1) + numField("Seed", 11, 1, 99999) +
      '<button type="button" class="btn primary gen">Generate</button><button type="button" class="btn ghost dl">Download PNG</button></div>' +
      '<div class="stage"></div><p class="note">Pixel noise is generated locally with a seeded random generator — the same seed always gives the same texture.</p></div>');
    root.appendChild(wrap);
    var canvas = null;
    function gen() {
      var size = +wrap.querySelectorAll("input")[0].value, grain = Math.max(1, +wrap.querySelectorAll("input")[1].value || 1), seed = +wrap.querySelectorAll("input")[2].value;
      var mode = wrap.querySelector(".mode").value;
      // Render at size/grain, then block-upscale with smoothing off so
      // each grain block is a solid square of noise.
      var small = Math.max(1, Math.round(size / grain));
      var src = document.createElement("canvas"); src.width = small; src.height = small;
      var sctx = src.getContext("2d");
      if (sctx && sctx.createImageData) {
        var img = sctx.createImageData(small, small), rnd = mulberry32(seed);
        for (var i = 0; i < img.data.length; i += 4) {
          var px = noisePixel(rnd, mode);
          img.data[i] = px[0]; img.data[i + 1] = px[1]; img.data[i + 2] = px[2]; img.data[i + 3] = px[3];
        }
        sctx.putImageData(img, 0, 0);
      }
      canvas = document.createElement("canvas"); canvas.width = size; canvas.height = size;
      canvas.style.width = "256px"; canvas.style.imageRendering = "pixelated";
      var ctx = canvas.getContext("2d");
      if (ctx) { ctx.imageSmoothingEnabled = false; ctx.drawImage(src, 0, 0, size, size); }
      var stage = wrap.querySelector(".stage"); stage.innerHTML = ""; stage.appendChild(canvas);
    }
    wrap.querySelector(".gen").addEventListener("click", gen);
    wrap.querySelector(".dl").addEventListener("click", function () {
      if (!canvas) gen();
      if (canvas) TK.canvasToBlob(canvas, "image/png").then(function (b) { if (b) TK.download(b, "noise-texture.png"); });
    });
    gen();
  }, { pixel: noisePixel, rng: mulberry32, grainBlocks: function (size, grain) { return Math.max(1, Math.round(size / Math.max(1, grain))); } });

  /* ── 17) CSS Pattern Generator ──────────────────────────────── */
  var CSS_PATTERNS = {
    "Blueprint grid": function (c1, c2, s) { return "background-color: " + c1 + ";\nbackground-image: linear-gradient(" + c2 + " 1px, transparent 1px), linear-gradient(90deg, " + c2 + " 1px, transparent 1px);\nbackground-size: " + s + "px " + s + "px;"; },
    "Polka dots": function (c1, c2, s) { return "background-color: " + c1 + ";\nbackground-image: radial-gradient(" + c2 + " 22%, transparent 23%), radial-gradient(" + c2 + " 22%, transparent 23%);\nbackground-size: " + s + "px " + s + "px;\nbackground-position: 0 0, " + s / 2 + "px " + s / 2 + "px;"; },
    "Diagonal stripes": function (c1, c2, s) { return "background: repeating-linear-gradient(-45deg, " + c1 + " 0 " + s + "px, " + c2 + " " + s + "px " + s * 2 + "px);"; },
    "Zigzag": function (c1, c2, s) { return "background-color: " + c1 + ";\nbackground-image: linear-gradient(135deg, " + c2 + " 25%, transparent 25%), linear-gradient(225deg, " + c2 + " 25%, transparent 25%);\nbackground-size: " + s * 2 + "px " + s * 2 + "px;"; },
    "Checkerboard": function (c1, c2, s) { return "background-color: " + c1 + ";\nbackground-image: conic-gradient(" + c2 + " 25%, transparent 0 50%, " + c2 + " 0 75%, transparent 0);\nbackground-size: " + s * 2 + "px " + s * 2 + "px;"; },
    "Crosses": function (c1, c2, s) { var w = Math.max(2, Math.round(s * 0.09)); return "background-color: " + c1 + ";\nbackground-image: linear-gradient(90deg, transparent calc(50% - " + w + "px), " + c2 + " calc(50% - " + w + "px), " + c2 + " calc(50% + " + w + "px), transparent calc(50% + " + w + "px)), linear-gradient(transparent calc(50% - " + w + "px), " + c2 + " calc(50% - " + w + "px), " + c2 + " calc(50% + " + w + "px), transparent calc(50% + " + w + "px));\nbackground-size: " + s + "px " + s + "px;"; },
    "Honeycomb": function (c1, c2, s) { var k = s / 28, W = Math.round(56 * k), H = Math.round(100 * k); function g(deg) { return "linear-gradient(" + deg + "deg, " + c2 + " " + Math.round(12 * k) + "px, transparent " + Math.round(12.5 * k) + "px, transparent " + Math.round(87 * k) + "px, " + c2 + " " + Math.round(87.5 * k) + "px)"; } return "background-color: " + c1 + ";\nbackground-image: " + g(30) + ", " + g(150) + ", " + g(60) + ";\nbackground-size: " + W + "px " + H + "px;\nbackground-position: 0 0, 0 0, " + Math.round(28 * k) + "px " + Math.round(50 * k) + "px;"; },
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

  /* ── Audit overrides (Judge C) ────────────────────────────────
     Fixed re-registrations of the Batch-2 design tools below. This
     module loads after tools-batch2.js, so these registrations win. */
  function lumOf(hex) {
    var c = hexToRgb(hex);
    function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function contrastOf(fg, bg) {
    var l1 = lumOf(fg), l2 = lumOf(bg);
    var ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    return { ratio: Math.round(ratio * 100) / 100, aa: ratio >= 4.5, aaLarge: ratio >= 3, aaa: ratio >= 7, aaaLarge: ratio >= 4.5 };
  }
  function fixToAA(fg, bg) {
    // Darken (or lighten, if fg is already darker than bg can't help)
    // fg in HSL lightness steps until it reaches AA 4.5 against bg.
    var c = hexToRgb(fg), hsl = (function (r, g, b) {
      r /= 255; g /= 255; b /= 255;
      var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, sat = 0, l = (mx + mn) / 2;
      if (mx !== mn) { var d = mx - mn; sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
        if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60; else if (mx === g) h = ((b - r) / d + 2) * 60; else h = ((r - g) / d + 4) * 60; }
      return { h: h, s: sat * 100, l: l * 100 };
    })(c.r, c.g, c.b);
    var darken = lumOf(fg) < lumOf(bg);
    for (var i = 0; i <= 100; i++) {
      var l = Math.max(0, Math.min(100, hsl.l + (darken ? -i : i)));
      var rgb = (function () { // hsl->rgb via shade-free local conversion
        var s2 = hsl.s / 100, l2 = l / 100, ch = (1 - Math.abs(2 * l2 - 1)) * s2, x = ch * (1 - Math.abs((hsl.h / 60) % 2 - 1)), m = l2 - ch / 2, r = 0, g = 0, b = 0;
        if (hsl.h < 60) { r = ch; g = x; } else if (hsl.h < 120) { r = x; g = ch; } else if (hsl.h < 180) { g = ch; b = x; }
        else if (hsl.h < 240) { g = x; b = ch; } else if (hsl.h < 300) { r = x; b = ch; } else { r = ch; b = x; }
        return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
      })();
      var hex = rgbToHex(rgb.r, rgb.g, rgb.b);
      if (contrastOf(hex, bg).ratio >= 4.5) return hex;
      if (l === 0 || l === 100) break;
    }
    return lumOf(bg) > 0.5 ? "#000000" : "#FFFFFF";
  }
  TK.register("contrast-checker", function (root) {
    var wrap = TK.el('<div><div class="btn-row">' +
      '<label class="fld"><span>Text colour</span><input type="color" class="fg" value="#1a1a1a"></label>' +
      '<label class="fld"><span>Text HEX</span><input type="text" class="fghex" value="#1A1A1A"></label>' +
      '<label class="fld"><span>Background</span><input type="color" class="bg" value="#ffffff"></label>' +
      '<label class="fld"><span>Background HEX</span><input type="text" class="bghex" value="#FFFFFF"></label></div>' +
      '<div class="calc-result out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function sync(pair, fromPicker) {
      var pick = wrap.querySelector("." + pair), txt = wrap.querySelector("." + pair + "hex");
      try {
        if (fromPicker) txt.value = pick.value.toUpperCase();
        else { var c = hexToRgb(txt.value); pick.value = rgbToHex(c.r, c.g, c.b).toLowerCase(); }
        return true;
      } catch (e) { return false; }
    }
    function update() {
      if (!sync("fg", true) && !sync("fg", false)) return;
      var fg = wrap.querySelector(".fg").value, bg = wrap.querySelector(".bg").value, r = contrastOf(fg, bg);
      var fix = r.aa ? "" : '<p>Suggested fix: <button type="button" class="btn ghost applyfix" data-fix="' + fixToAA(fg, bg) + '">Use ' + fixToAA(fg, bg) + ' for the text</button> — the nearest shade of your colour that passes AA.</p>';
      out.innerHTML = "<p class='big'>Contrast ratio: <strong>" + r.ratio + ":1</strong></p>" +
        "<p>WCAG AA normal text (4.5): " + (r.aa ? "✓ Pass" : "✗ Fail") + " · AA large text (3): " + (r.aaLarge ? "✓ Pass" : "✗ Fail") +
        " · AAA normal (7): " + (r.aaa ? "✓ Pass" : "✗ Fail") + " · AAA large text (4.5): " + (r.aaaLarge ? "✓ Pass" : "✗ Fail") + "</p>" + fix +
        '<div style="background:' + bg + ";color:" + fg + ';padding:16px;border-radius:8px">Sample text in your colours — the quick brown fox.</div>';
      var btn = out.querySelector(".applyfix");
      if (btn) btn.addEventListener("click", function () {
        wrap.querySelector(".fg").value = btn.dataset.fix.toLowerCase(); wrap.querySelector(".fghex").value = btn.dataset.fix; update();
      });
    }
    wrap.querySelector(".fg").addEventListener("input", function () { sync("fg", true); update(); });
    wrap.querySelector(".bg").addEventListener("input", function () { sync("bg", true); update(); });
    wrap.querySelector(".fghex").addEventListener("input", function () { if (sync("fg", false)) update(); });
    wrap.querySelector(".bghex").addEventListener("input", function () { if (sync("bg", false)) update(); });
    update();
  }, Object.assign(function (fg, bg) { return contrastOf(fg, bg); }, { contrast: contrastOf, fixToAA: fixToAA, luminance: lumOf }));

  function shadesOf(hex) {
    var c = hexToRgb(hex), out = { tints: [], shades: [], tones: [] };
    for (var i = 1; i <= 5; i++) {
      var f = i / 6;
      out.tints.push(rgbToHex(c.r + (255 - c.r) * f, c.g + (255 - c.g) * f, c.b + (255 - c.b) * f));
      out.shades.push(rgbToHex(c.r * (1 - f), c.g * (1 - f), c.b * (1 - f)));
      out.tones.push(rgbToHex(c.r + (128 - c.r) * f, c.g + (128 - c.g) * f, c.b + (128 - c.b) * f));
    }
    return out;
  }
  TK.register("color-shades-generator", function (root) {
    var wrap = TK.el('<div><div class="btn-row"><label class="fld"><span>Base colour</span><input type="color" class="c" value="#ff5c38"></label></div><div class="out"></div><p class="note">Click any swatch to copy its HEX.</p></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function group(name, list) {
      return "<p><strong>" + name + "</strong><br>" + list.map(function (h) {
        return '<button type="button" class="sw" data-hex="' + h + '" style="display:inline-block;width:64px;height:52px;border-radius:8px;background:' + h + ';margin:2px;border:1px solid #ccc;font-size:10px;color:' + (lumOf(h) > 0.4 ? "#111" : "#fff") + '">' + h + "</button>";
      }).join("") + "</p>";
    }
    function update() {
      var sh = shadesOf(wrap.querySelector(".c").value);
      out.innerHTML = group("Tints (toward white)", sh.tints) + group("Shades (toward black)", sh.shades) + group("Tones (toward grey)", sh.tones);
      out.querySelectorAll(".sw").forEach(function (b) { b.addEventListener("click", function () { if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.hex); TK.toast(b.dataset.hex + " copied"); }); });
    }
    wrap.querySelector(".c").addEventListener("input", update); update();
  }, Object.assign(function (hex) { return shadesOf(hex); }, { shades: shadesOf }));

  function radiusCss(tl, tr, br, bl, unit) {
    unit = unit || "px";
    var v = [tl, tr, br, bl].map(function (x) { return (+x || 0) + unit; });
    if (v[0] === v[1] && v[1] === v[2] && v[2] === v[3]) return "border-radius: " + v[0] + ";";
    if (v[0] === v[2] && v[1] === v[3]) return "border-radius: " + v[0] + " " + v[1] + ";";
    if (v[1] === v[3]) return "border-radius: " + v[0] + " " + v[1] + " " + v[2] + ";";
    return "border-radius: " + v.join(" ") + ";";
  }
  TK.register("border-radius-generator", function (root) {
    TK.calcTool(root, [
      { id: "tl", label: "Top-left", def: 12 }, { id: "tr", label: "Top-right", def: 12 },
      { id: "br", label: "Bottom-right", def: 12 }, { id: "bl", label: "Bottom-left", def: 12 },
      { id: "unit", label: "Unit", type: "select", def: "px", options: [{ v: "px", t: "px" }, { v: "%", t: "% of box" }] }
    ], function (v) {
      var css = radiusCss(v.tl, v.tr, v.br, v.bl, v.unit);
      return '<div style="width:120px;height:80px;background:#FF5C38;margin-bottom:10px;' + css + '"></div><p><code>' + TK.esc(css) + '</code></p><p class="note">For blobby organic shapes, try the CSS Blob Generator.</p>';
    });
  }, Object.assign(function (tl, tr, br, bl, unit) { return radiusCss(tl, tr, br, bl, unit); }, { cssFor: radiusCss }));

  function textShadowCss(x, y, blur, colorHex, opacity, x2, y2, blur2) {
    var c = hexToRgb(colorHex || "#000000"), o = opacity == null ? 0.45 : Math.max(0, Math.min(1, +opacity));
    var one = x + "px " + y + "px " + blur + "px rgba(" + c.r + ", " + c.g + ", " + c.b + ", " + o + ")";
    if (x2 != null) one += ", " + x2 + "px " + (y2 || 0) + "px " + (blur2 || 0) + "px rgba(" + c.r + ", " + c.g + ", " + c.b + ", " + o + ")";
    return "text-shadow: " + one + ";";
  }
  TK.register("text-shadow-generator", function (root) {
    var box = cssBox(root, "CSS");
    var ctrls = TK.el('<div class="btn-row">' + colorField("Shadow colour", "#000000") +
      numField("Opacity (0–1)", 0.45, 0, 1, 0.05) + numField("X offset (px)", 2, -50, 50) + numField("Y offset (px)", 3, -50, 50) + numField("Blur (px)", 4, 0, 60) +
      '<label class="fld inline"><span>Second layer</span><select class="l2"><option value="no">No</option><option value="yes">Yes</option></select></label>' +
      numField("Layer 2 X (px)", -2, -50, 50) + numField("Layer 2 Y (px)", -2, -50, 50) + numField("Layer 2 blur (px)", 6, 0, 60) + "</div>");
    root.appendChild(ctrls); root.appendChild(box.wrap);
    var ins = ctrls.querySelectorAll("input");
    function update() {
      var two = ctrls.querySelector(".l2").value === "yes";
      var css = textShadowCss(+ins[2].value, +ins[3].value, +ins[4].value, ins[0].value, +ins[1].value, two ? +ins[5].value : null, +ins[6].value, +ins[7].value);
      box.out.value = css;
      box.prev.innerHTML = '<p style="font-size:32px;font-weight:800;' + css + '">Shadow preview</p>';
    }
    ctrls.addEventListener("input", update); ctrls.addEventListener("change", update); update();
  }, Object.assign(function (x, y, b, col, op) { return textShadowCss(x, y, b, col, op); }, { cssFor: textShadowCss }));

  function glassCss(o) {
    var c = hexToRgb(o.tint || "#FFFFFF"), op = o.opacity == null ? 0.25 : o.opacity;
    return "background: rgba(" + c.r + ", " + c.g + ", " + c.b + ", " + op + "); backdrop-filter: blur(" + (o.blur || 12) + "px) saturate(" + (o.saturate == null ? 100 : o.saturate) + "%); border: 1px solid rgba(" + c.r + ", " + c.g + ", " + c.b + ", " + (o.borderOpacity == null ? 0.35 : o.borderOpacity) + "); border-radius: " + (o.radius == null ? 16 : o.radius) + "px;";
  }
  TK.register("glassmorphism-generator", function (root) {
    var box = cssBox(root, "CSS");
    var ctrls = TK.el('<div class="btn-row">' + colorField("Tint colour", "#FFFFFF") +
      numField("Tint opacity (0–1)", 0.25, 0, 1, 0.05) + numField("Blur (px)", 12, 0, 40) + numField("Saturation %", 140, 0, 300, 10) +
      numField("Border opacity (0–1)", 0.35, 0, 1, 0.05) + numField("Corner radius (px)", 16, 0, 60) +
      '<label class="fld inline"><span>Preview background</span><select class="bgprev"><option value="gradient">Bright gradient</option><option value="dark">Dark</option><option value="photo">Photo tones</option></select></label></div>');
    root.appendChild(ctrls); root.appendChild(box.wrap);
    var ins = ctrls.querySelectorAll("input");
    var BGS = { gradient: "linear-gradient(135deg,#FF5C38,#7C5CFF)", dark: "linear-gradient(135deg,#0B1020,#1F2937)", photo: "linear-gradient(135deg,#B45309,#065F46 55%,#1D4ED8)" };
    function update() {
      var css = glassCss({ tint: ins[0].value, opacity: +ins[1].value, blur: +ins[2].value, saturate: +ins[3].value, borderOpacity: +ins[4].value, radius: +ins[5].value });
      box.out.value = css;
      box.prev.innerHTML = '<div style="background:' + BGS[ctrls.querySelector(".bgprev").value] + ';padding:24px;border-radius:12px"><div style="' + css + 'padding:18px;color:#fff;font-weight:700">Frosted glass card</div></div>';
    }
    ctrls.addEventListener("input", update); ctrls.addEventListener("change", update); update();
  }, Object.assign(function (o) { return glassCss(o); }, { cssFor: glassCss }));

  function buttonCss(o) {
    var col = o.color || "#FF5C38", dark = shade(col, -0.22), soft = shade(col, 0.86);
    var base = "padding: " + (o.padV == null ? 12 : o.padV) + "px " + (o.padH == null ? 26 : o.padH) + "px; border-radius: " + (o.radius == null ? 10 : o.radius) + "px; font-size: " + (o.fontSize == null ? 16 : o.fontSize) + "px; font-weight: 700; cursor: pointer; font-family: inherit; ";
    var main, hover;
    if (o.style === "outline") { main = base + "background: transparent; color: " + col + "; border: 2px solid " + col + ";"; hover = "background: " + col + "; color: #FFFFFF;"; }
    else if (o.style === "soft") { main = base + "background: " + soft + "; color: " + dark + "; border: none;"; hover = "background: " + shade(col, 0.7) + ";"; }
    else { main = base + "background: " + col + "; color: #FFFFFF; border: none;"; hover = "background: " + dark + ";"; }
    return { css: main, hover: hover, full: ".btn { " + main + "}\n.btn:hover { " + hover + " }\n.btn:active { transform: translateY(1px); }" };
  }
  TK.register("css-button-generator", function (root) {
    var box = cssBox(root, "CSS");
    var ctrls = TK.el('<div class="btn-row">' + colorField("Button colour", "#FF5C38") +
      '<label class="fld inline"><span>Style</span><select class="bst"><option value="solid">Solid</option><option value="outline">Outline</option><option value="soft">Soft</option></select></label>' +
      numField("Padding vertical (px)", 12, 0, 40) + numField("Padding horizontal (px)", 26, 0, 80) +
      numField("Corner radius (px)", 10, 0, 60) + numField("Font size (px)", 16, 10, 32) + "</div>");
    root.appendChild(ctrls); root.appendChild(box.wrap);
    var ins = ctrls.querySelectorAll("input");
    function update() {
      var r = buttonCss({ color: ins[0].value, style: ctrls.querySelector(".bst").value, padV: +ins[1].value, padH: +ins[2].value, radius: +ins[3].value, fontSize: +ins[4].value });
      box.out.value = r.full;
      box.prev.innerHTML = "<style>.tkbtn:hover{" + r.hover + "}.tkbtn:active{transform:translateY(1px)}</style>" +
        '<div style="padding:20px;text-align:center"><button type="button" class="tkbtn" style="' + r.css + '">Click me — hover me</button></div>';
    }
    ctrls.addEventListener("input", update); ctrls.addEventListener("change", update); update();
  }, Object.assign(function (o) { return buttonCss(o); }, { cssFor: buttonCss }));

  function aspectOf(w, h) {
    w = +w; h = +h;
    if (!(w > 0) || !(h > 0)) throw new Error("Width and height must both be more than zero.");
    var rw = Math.round(w), rh = Math.round(h);
    function gcd(a, b) { return b ? gcd(b, a % b) : a; }
    var g = gcd(rw, rh) || 1;
    return { ratio: (rw / g) + ":" + (rh / g), decimal: Math.round(w / h * 10000) / 10000 };
  }
  TK.register("aspect-ratio-calculator", function (root) {
    TK.calcTool(root, [{ id: "w", label: "Width", def: 1920 }, { id: "h", label: "Height", def: 1080 }], function (v) {
      var x = aspectOf(v.w, v.h);
      return "<p class='big'>Ratio: <strong>" + x.ratio + "</strong></p><p>Decimal: " + x.decimal + " · At width 1280 → height " + Math.round(1280 / x.decimal) + "</p>";
    });
  }, Object.assign(function (w, h) { return aspectOf(w, h); }, { aspect: aspectOf }));

  function typeScale(base, ratio) {
    base = +base || 16; ratio = +ratio || 1.25;
    var rows = [];
    for (var i = -1; i <= 5; i++) {
      var px = base * Math.pow(ratio, i);
      rows.push({ step: i, px: Math.round(px * 10) / 10, rem: Math.round(px / base * 1000) / 1000 });
    }
    return rows;
  }
  TK.register("type-scale-generator", function (root) {
    var box = cssBox(root, "CSS custom properties");
    var ctrls = TK.el('<div class="btn-row">' + numField("Base size (px)", 16, 8, 32) +
      '<label class="fld inline"><span>Scale ratio</span><select class="ratio"><option value="1.125">1.125 — Major second</option><option value="1.25" selected>1.25 — Major third</option><option value="1.333">1.333 — Perfect fourth</option><option value="1.5">1.5 — Perfect fifth</option><option value="1.618">1.618 — Golden ratio</option></select></label></div>');
    root.appendChild(ctrls); root.appendChild(box.wrap);
    var ins = ctrls.querySelectorAll("input");
    function update() {
      var base = +ins[0].value || 16, rows = typeScale(base, parseFloat(ctrls.querySelector(".ratio").value));
      box.out.value = ":root {\n" + rows.map(function (r) { return "  --text-step-" + r.step + ": " + r.rem + "rem; /* " + r.px + "px at a " + base + "px base */"; }).join("\n") + "\n}";
      box.prev.innerHTML = rows.slice().reverse().map(function (r) {
        return '<p style="font-size:' + r.px + 'px;margin:4px 0;line-height:1.2">Step ' + r.step + " · " + r.px + "px · " + r.rem + "rem — Design is intelligence made visible</p>";
      }).join("");
    }
    ctrls.addEventListener("input", update); ctrls.addEventListener("change", update); update();
  }, Object.assign(function (b, r) { return typeScale(b, r); }, { scale: typeScale }));

  function placeholderSpec(w, h, label) {
    w = Math.max(10, Math.min(4000, Math.round(+w || 800))); h = Math.max(10, Math.min(4000, Math.round(+h || 450)));
    return { w: w, h: h, label: label || (w + " × " + h) };
  }
  TK.register("placeholder-image-generator", function (root) {
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>Width</span><input type="number" class="w" value="800"></label>' +
      '<label class="fld"><span>Height</span><input type="number" class="h" value="450"></label>' +
      '<label class="fld"><span>Label</span><input class="t" value="800 × 450"></label>' +
      '<label class="fld"><span>Background</span><input type="color" class="bgc" value="#E8E2D9"></label>' +
      '<label class="fld"><span>Text colour</span><input type="color" class="fgc" value="#5A5348"></label></div>' +
      '<canvas class="prev" style="max-width:100%;border:1px solid #ccc"></canvas>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Download PNG</button></div></div>');
    root.appendChild(wrap);
    var labelEdited = false;
    wrap.querySelector(".t").addEventListener("input", function () { labelEdited = true; draw(); });
    function spec() {
      var w = parseInt(wrap.querySelector(".w").value, 10) || 800, h = parseInt(wrap.querySelector(".h").value, 10) || 450;
      if (!labelEdited) wrap.querySelector(".t").value = w + " × " + h;
      return placeholderSpec(w, h, wrap.querySelector(".t").value);
    }
    function draw() {
      var sp = spec(), cv = wrap.querySelector(".prev");
      cv.width = sp.w; cv.height = sp.h;
      var ctx = cv.getContext("2d");
      if (!ctx || !ctx.fillRect) return;
      ctx.fillStyle = wrap.querySelector(".bgc").value; ctx.fillRect(0, 0, sp.w, sp.h);
      ctx.strokeStyle = "#B9AF9F"; ctx.strokeRect(4, 4, sp.w - 8, sp.h - 8);
      ctx.fillStyle = wrap.querySelector(".fgc").value; ctx.font = "700 " + Math.max(14, Math.min(sp.w, sp.h) / 8) + "px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(sp.label, sp.w / 2, sp.h / 2);
    }
    wrap.querySelectorAll("input").forEach(function (i) { i.addEventListener("input", draw); });
    wrap.querySelector(".go").addEventListener("click", function () {
      draw();
      var cv = wrap.querySelector(".prev");
      TK.canvasToBlob(cv, "image/png").then(function (b) { if (b) TK.download(b, "placeholder-" + cv.width + "x" + cv.height + ".png"); });
    });
    draw();
  }, Object.assign(function (w, h, label) { return placeholderSpec(w, h, label); }, { spec: placeholderSpec }));

})();
