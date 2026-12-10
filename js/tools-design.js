// Design tools.
(function () {
  "use strict";
  var F = {
    hexToRgb: function (hex) {
      hex = hex.replace(/^#/, "");
      if (/^[0-9a-f]{3}$/i.test(hex)) hex = hex.split("").map(function (c) { return c + c; }).join("");
      if (/^[0-9a-f]{8}$/i.test(hex)) {
        return { r: parseInt(hex.substr(0, 2), 16), g: parseInt(hex.substr(2, 2), 16), b: parseInt(hex.substr(4, 2), 16), a: Math.round(parseInt(hex.substr(6, 2), 16) / 255 * 1000) / 1000 };
      }
      if (!/^[0-9a-f]{6}$/i.test(hex)) throw new Error("Enter a HEX colour like #FF5C38 (or #FF5C38AA with alpha).");
      return { r: parseInt(hex.substr(0, 2), 16), g: parseInt(hex.substr(2, 2), 16), b: parseInt(hex.substr(4, 2), 16) };
    },
    rgbToHex: function (r, g, b) {
      return "#" + [r, g, b].map(function (v) { return ("0" + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }).join("").toUpperCase();
    },
    rgbToHsl: function (r, g, b) {
      r /= 255; g /= 255; b /= 255;
      var max = Math.max(r, g, b), min = Math.min(r, g, b), h = 0, s = 0, l = (max + min) / 2;
      if (max !== min) {
        var d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h *= 60;
      }
      return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
    },
    hslToRgb: function (h, s, l) {
      s /= 100; l /= 100;
      var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2, r = 0, g = 0, b = 0;
      if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; }
      else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; }
      else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
      return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
    },
    rgbToHsv: function (r, g, b) {
      r /= 255; g /= 255; b /= 255;
      var max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, h = 0;
      if (d) { if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60; else if (max === g) h = ((b - r) / d + 2) * 60; else h = ((r - g) / d + 4) * 60; }
      return { h: Math.round(h), s: Math.round((max ? d / max : 0) * 100), v: Math.round(max * 100) };
    },
    rgbToCmyk: function (r, g, b) {
      r /= 255; g /= 255; b /= 255;
      var k = 1 - Math.max(r, g, b);
      if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
      function f(v) { return Math.round((1 - v - k) / (1 - k) * 100); }
      return { c: f(r), m: f(g), y: f(b), k: Math.round(k * 100) };
    },
    paletteFrom: function (baseHex, harmony) {
      var rgb = F.hexToRgb(baseHex || "#FF5C38"), hsl = F.rgbToHsl(rgb.r, rgb.g, rgb.b);
      var schemes = {
        analogous: [0, 30, 60, 90, 120], complementary: [0, 180, 30, 210, 330],
        triadic: [0, 120, 240, 60, 300], monochrome: [0, 0, 0, 0, 0], random: null
      };
      if (harmony === "random" || !harmony || !schemes[harmony]) return F.palette();
      var offs = schemes[harmony];
      return offs.map(function (off, i) {
        var l = harmony === "monochrome" ? Math.max(12, Math.min(88, 26 + i * 15)) : 38 + ((i * 17) % 30);
        var c = F.hslToRgb((hsl.h + off) % 360, Math.max(25, hsl.s), l);
        return F.rgbToHex(c.r, c.g, c.b);
      });
    },
    palette: function () {
      var h = Math.floor(Math.random() * 360);
      var schemes = [
        [0, 30, 60, 180, 210], [0, 120, 240, 30, 330], [0, 20, 45, 160, 200], [0, 90, 180, 270, 45]
      ];
      var sch = schemes[Math.floor(Math.random() * schemes.length)];
      return sch.map(function (off, i) {
        var rgb = F.hslToRgb((h + off) % 360, 55 + ((i * 13) % 30), 38 + ((i * 17) % 30));
        return F.rgbToHex(rgb.r, rgb.g, rgb.b);
      });
    }
  };

  TK.register("color-converter", function (root) {
    var wrap = TK.el('<div><div class="color-preview"></div><div class="calc-fields">' +
      '<label class="fld"><span>HEX (6 or 8 digits, with alpha)</span><input class="hex" value="#FF5C38"></label>' +
      '<label class="fld"><span>RGB (r, g, b)</span><input class="rgb" value="255, 92, 56"></label>' +
      '<label class="fld"><span>HSL (h, s%, l%)</span><input class="hsl" value="10, 100%, 61%"></label>' +
      '<label class="fld"><span>HSV (h, s%, v%)</span><input class="hsv" readonly></label>' +
      '<label class="fld"><span>CMYK (c%, m%, y%, k%)</span><input class="cmyk" readonly></label>' +
      '<label class="fld"><span>Pick</span><input type="color" class="pick" value="#FF5C38"></label></div>' +
      '<p class="note err-note" role="alert"></p>' +
      '<div class="btn-row"><span class="note">Click any value field to copy it.</span></div></div>');
    root.appendChild(wrap);
    var hexEl = wrap.querySelector(".hex"), rgbEl = wrap.querySelector(".rgb"), hslEl = wrap.querySelector(".hsl"),
      hsvEl = wrap.querySelector(".hsv"), cmykEl = wrap.querySelector(".cmyk"),
      pick = wrap.querySelector(".pick"), prev = wrap.querySelector(".color-preview"), err = wrap.querySelector(".err-note");
    function setAll(rgb, skip) {
      var hex = F.rgbToHex(rgb.r, rgb.g, rgb.b), hsl = F.rgbToHsl(rgb.r, rgb.g, rgb.b);
      var hsv = F.rgbToHsv(rgb.r, rgb.g, rgb.b), cmyk = F.rgbToCmyk(rgb.r, rgb.g, rgb.b);
      if (skip !== hexEl) hexEl.value = rgb.a != null ? hex + ("0" + Math.round(rgb.a * 255).toString(16)).slice(-2).toUpperCase() : hex;
      if (skip !== rgbEl) rgbEl.value = rgb.r + ", " + rgb.g + ", " + rgb.b;
      if (skip !== hslEl) hslEl.value = hsl.h + ", " + hsl.s + "%, " + hsl.l + "%";
      hsvEl.value = hsv.h + ", " + hsv.s + "%, " + hsv.v + "%";
      cmykEl.value = cmyk.c + "%, " + cmyk.m + "%, " + cmyk.y + "%, " + cmyk.k + "%";
      pick.value = hex; prev.style.background = hex; err.textContent = "";
    }
    function fail(e) { err.textContent = "⚠ " + e.message; }
    hexEl.addEventListener("input", function () { try { setAll(F.hexToRgb(hexEl.value), hexEl); } catch (e) { fail(e); } });
    rgbEl.addEventListener("input", function () {
      var p = rgbEl.value.split(",").map(function (x) { return parseInt(x, 10); });
      if (p.length === 3 && p.every(isFinite)) { setAll({ r: p[0], g: p[1], b: p[2] }, rgbEl); }
      else fail(new Error("Enter RGB as three numbers 0–255, like 255, 92, 56."));
    });
    hslEl.addEventListener("input", function () {
      var p = hslEl.value.replace(/%/g, "").split(",").map(function (x) { return parseFloat(x); });
      if (p.length === 3 && p.every(isFinite)) { setAll(F.hslToRgb(p[0], p[1], p[2]), hslEl); }
      else fail(new Error("Enter HSL as h, s%, l% — like 10, 100%, 61%."));
    });
    pick.addEventListener("input", function () { setAll(F.hexToRgb(pick.value)); });
    [hexEl, rgbEl, hslEl, hsvEl, cmykEl].forEach(function (el) {
      el.title = "Click to copy";
      el.addEventListener("click", function () { if (el.value && navigator.clipboard) { navigator.clipboard.writeText(el.value); TK.toast("Copied: " + el.value); } });
    });
    setAll(F.hexToRgb("#FF5C38"));
  }, F);

  function gradientCss(o) {
    var stops = [[o.c1, o.p1 == null ? 0 : o.p1], [o.c2, o.p2 == null ? 100 : o.p2]];
    if (o.use3) stops.splice(1, 0, [o.c3, o.p3 == null ? 50 : o.p3]);
    var body = stops.map(function (st) { return st[0] + " " + st[1] + "%"; }).join(", ");
    if (o.type === "radial") return "radial-gradient(circle, " + body + ")";
    if (o.type === "conic") return "conic-gradient(from " + (o.angle || 0) + "deg, " + body + ")";
    return "linear-gradient(" + (o.angle == null ? 135 : o.angle) + "deg, " + body + ")";
  }
  var GRAD_PRESETS = [
    ["Sunset", "#FF5C38", "#7C3AED", "#F59E0B"], ["Ocean", "#0EA5E9", "#2563EB", "#22D3EE"],
    ["Forest", "#14532D", "#22C55E", "#A3E635"], ["Candy", "#EC4899", "#F472B6", "#FDE68A"],
    ["Mono Ink", "#111827", "#4B5563", "#9CA3AF"], ["Peach", "#FDBA74", "#FB7185", "#FDE68A"]
  ];
  TK.register("gradient-generator", function (root) {
    var wrap = TK.el('<div><div class="gradient-preview"></div><div class="calc-fields">' +
      '<label class="fld"><span>Colour 1</span><input type="color" class="c1" value="#FF5C38"></label>' +
      '<label class="fld"><span>Colour 1 position %</span><input type="range" class="p1" min="0" max="100" value="0"></label>' +
      '<label class="fld"><span>Colour 2</span><input type="color" class="c2" value="#7C3AED"></label>' +
      '<label class="fld"><span>Colour 2 position %</span><input type="range" class="p2" min="0" max="100" value="100"></label>' +
      '<label class="fld"><span>Colour 3 (optional)</span><input type="color" class="c3" value="#F59E0B"></label>' +
      '<label class="fld"><span>Colour 3 position %</span><input type="range" class="p3" min="0" max="100" value="50"></label>' +
      '<label class="fld"><span>Use colour 3</span><select class="use3"><option value="no">No</option><option value="yes">Yes</option></select></label>' +
      '<label class="fld"><span>Type</span><select class="gtype"><option value="linear">Linear</option><option value="radial">Radial</option><option value="conic">Conic</option></select></label>' +
      '<label class="fld"><span>Angle (degrees, linear/conic)</span><input type="number" class="ang" value="135" min="0" max="360"></label></div>' +
      '<div class="btn-row presets"></div>' +
      '<label class="fld"><span>CSS</span><textarea class="css" rows="3" readonly></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary cp">Copy CSS</button><button type="button" class="btn ghost rnd">Randomise</button></div></div>');
    root.appendChild(wrap);
    var prev = wrap.querySelector(".gradient-preview"), css = wrap.querySelector(".css");
    var presetsRow = wrap.querySelector(".presets");
    GRAD_PRESETS.forEach(function (pr) {
      var b = TK.el('<button type="button" class="btn ghost">' + pr[0] + '</button>');
      b.addEventListener("click", function () {
        wrap.querySelector(".c1").value = pr[1]; wrap.querySelector(".c2").value = pr[2]; wrap.querySelector(".c3").value = pr[3];
        wrap.querySelector(".use3").value = "yes"; update();
      });
      presetsRow.appendChild(b);
    });
    function opts() {
      return { c1: wrap.querySelector(".c1").value, c2: wrap.querySelector(".c2").value, c3: wrap.querySelector(".c3").value,
        p1: +wrap.querySelector(".p1").value, p2: +wrap.querySelector(".p2").value, p3: +wrap.querySelector(".p3").value,
        use3: wrap.querySelector(".use3").value === "yes", type: wrap.querySelector(".gtype").value, angle: +wrap.querySelector(".ang").value || 0 };
    }
    function update() { var g = gradientCss(opts()); prev.style.background = g; css.value = "background: " + g + ";"; }
    wrap.querySelectorAll("input,select").forEach(function (i) { i.addEventListener("input", update); });
    wrap.querySelector(".cp").addEventListener("click", function () { navigator.clipboard && navigator.clipboard.writeText(css.value); TK.toast("CSS copied"); });
    wrap.querySelector(".rnd").addEventListener("click", function () {
      var h = function () { return F.rgbToHex(Math.floor(Math.random() * 256), Math.floor(Math.random() * 256), Math.floor(Math.random() * 256)); };
      wrap.querySelector(".c1").value = h(); wrap.querySelector(".c2").value = h(); wrap.querySelector(".c3").value = h(); update();
    });
    update();
  }, { cssFor: gradientCss, presets: GRAD_PRESETS });

  TK.register("box-shadow-generator", function (root) {
    var wrap = TK.el('<div><div class="shadow-stage"><div class="shadow-box">Shadow preview</div></div><div class="calc-fields">' +
      [["X offset", "x", 0, -100, 100], ["Y offset", "y", 12, -100, 100], ["Blur", "blur", 24, 0, 200], ["Spread", "spread", 0, -50, 100], ["Opacity %", "op", 25, 0, 100]].map(function (f) {
        return '<label class="fld"><span>' + f[0] + ' — <b class="val-' + f[1] + '">' + f[2] + '</b></span><input type="range" class="sh-' + f[1] + '" min="' + f[3] + '" max="' + f[4] + '" value="' + f[2] + '"></label>';
      }).join("") +
      '<label class="fld"><span>Shadow colour</span><input type="color" class="col" value="#1F2430"></label>' +
      '<label class="fld"><span>Inset</span><select class="inset"><option value="no">No</option><option value="yes">Yes</option></select></label>' +
      '<label class="fld"><span>Preset</span><select class="preset"><option value="">Custom</option><option value="soft">Soft card</option><option value="sharp">Sharp drop</option><option value="float">Floating</option><option value="glow">Inset glow</option></select></label></div>' +
      '<div class="btn-row"><button type="button" class="btn ghost addlayer">Add current as a layer</button><button type="button" class="btn ghost clearlayers">Clear layers</button><span class="note layers-note">1 layer</span></div>' +
      '<label class="fld"><span>CSS</span><textarea class="css" rows="2" readonly></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary cp">Copy CSS</button></div></div>');
    root.appendChild(wrap);
    var box = wrap.querySelector(".shadow-box"), css = wrap.querySelector(".css");
    var layers = [];
    function rgba(hex, op) { var c = F.hexToRgb(hex); return "rgba(" + c.r + ", " + c.g + ", " + c.b + ", " + (op / 100) + ")"; }
    function current() {
      var v = function (n) { return wrap.querySelector(".sh-" + n).value; };
      ["x", "y", "blur", "spread", "op"].forEach(function (n) { var b = wrap.querySelector(".val-" + n); if (b) b.textContent = v(n); });
      return (wrap.querySelector(".inset").value === "yes" ? "inset " : "") + v("x") + "px " + v("y") + "px " + v("blur") + "px " + v("spread") + "px " + rgba(wrap.querySelector(".col").value, v("op"));
    }
    function update() {
      var val = layers.concat([current()]).join(", ");
      box.style.boxShadow = val;
      css.value = "box-shadow: " + val + ";";
      wrap.querySelector(".layers-note").textContent = (layers.length + 1) + " layer(s)";
    }
    var PRESETS = { soft: [0, 4, 12, 0, 18, "no"], sharp: [4, 4, 0, 0, 35, "no"], float: [0, 24, 48, -8, 22, "no"], glow: [0, 0, 18, 2, 45, "yes"] };
    wrap.querySelector(".preset").addEventListener("change", function () {
      var pr = PRESETS[this.value]; if (!pr) return;
      ["x", "y", "blur", "spread", "op"].forEach(function (n, i) { wrap.querySelector(".sh-" + n).value = pr[i]; });
      wrap.querySelector(".inset").value = pr[5]; update();
    });
    wrap.querySelector(".addlayer").addEventListener("click", function () { layers.push(current()); update(); TK.toast("Layer added — adjust the sliders for the next layer"); });
    wrap.querySelector(".clearlayers").addEventListener("click", function () { layers = []; update(); });
    wrap.querySelectorAll("input,select").forEach(function (i) { i.addEventListener("input", update); });
    wrap.querySelector(".cp").addEventListener("click", function () { navigator.clipboard && navigator.clipboard.writeText(css.value); TK.toast("CSS copied"); });
    update();
  }, null);

  TK.register("palette-generator", function (root) {
    var wrap = TK.el('<div><div class="btn-row">' +
      '<label class="fld inline"><span>Base colour</span><input type="color" class="base" value="#FF5C38"></label>' +
      '<label class="fld inline"><span>Harmony</span><select class="harmony"><option value="random">Random</option><option value="analogous">Analogous</option><option value="complementary">Complementary</option><option value="triadic">Triadic</option><option value="monochrome">Monochrome</option></select></label>' +
      '<button type="button" class="btn primary gen">Generate a new palette</button>' +
      '<button type="button" class="btn ghost copyall">Copy all HEX</button></div>' +
      '<div class="palette-grid"></div>' +
      '<p class="note">Click a swatch to copy its HEX. Tick Lock to keep a swatch when you regenerate.</p></div>');
    root.appendChild(wrap);
    var grid = wrap.querySelector(".palette-grid");
    var current = F.paletteFrom("#FF5C38", "random"), locks = [false, false, false, false, false];
    function render() {
      grid.innerHTML = current.map(function (c, i) {
        return '<div class="swatch-wrap" style="display:inline-block;text-align:center;margin:2px"><button type="button" class="swatch" style="background:' + c + '" data-hex="' + c + '"><span>' + c + '</span></button><br><label style="font-size:12px"><input type="checkbox" class="lock" data-i="' + i + '"' + (locks[i] ? " checked" : "") + '> Lock</label></div>';
      }).join("");
      grid.querySelectorAll(".swatch").forEach(function (sw) {
        sw.addEventListener("click", function () { navigator.clipboard && navigator.clipboard.writeText(sw.dataset.hex); TK.toast(sw.dataset.hex + " copied"); });
      });
      grid.querySelectorAll(".lock").forEach(function (lk) {
        lk.addEventListener("change", function () { locks[+lk.dataset.i] = lk.checked; });
      });
    }
    wrap.querySelector(".gen").addEventListener("click", function () {
      var next = F.paletteFrom(wrap.querySelector(".base").value, wrap.querySelector(".harmony").value);
      current = current.map(function (c, i) { return locks[i] ? c : next[i]; });
      render();
    });
    wrap.querySelector(".copyall").addEventListener("click", function () {
      if (navigator.clipboard) navigator.clipboard.writeText(current.join(", "));
      TK.toast("Palette copied: " + current.join(", "));
    });
    render();
  }, F.palette);
})();
