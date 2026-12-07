// Design tools.
(function () {
  "use strict";
  var F = {
    hexToRgb: function (hex) {
      hex = hex.replace(/^#/, "");
      if (/^[0-9a-f]{3}$/i.test(hex)) hex = hex.split("").map(function (c) { return c + c; }).join("");
      if (!/^[0-9a-f]{6}$/i.test(hex)) throw new Error("Enter a HEX colour like #FF5C38.");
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
      '<label class="fld"><span>HEX</span><input class="hex" value="#FF5C38"></label>' +
      '<label class="fld"><span>RGB (r, g, b)</span><input class="rgb" value="255, 92, 56"></label>' +
      '<label class="fld"><span>HSL (h, s%, l%)</span><input class="hsl" value="10, 100%, 61%"></label>' +
      '<label class="fld"><span>Pick</span><input type="color" class="pick" value="#FF5C38"></label></div></div>');
    root.appendChild(wrap);
    var hexEl = wrap.querySelector(".hex"), rgbEl = wrap.querySelector(".rgb"), hslEl = wrap.querySelector(".hsl"),
      pick = wrap.querySelector(".pick"), prev = wrap.querySelector(".color-preview");
    function setAll(rgb, skip) {
      var hex = F.rgbToHex(rgb.r, rgb.g, rgb.b), hsl = F.rgbToHsl(rgb.r, rgb.g, rgb.b);
      if (skip !== hexEl) hexEl.value = hex;
      if (skip !== rgbEl) rgbEl.value = rgb.r + ", " + rgb.g + ", " + rgb.b;
      if (skip !== hslEl) hslEl.value = hsl.h + ", " + hsl.s + "%, " + hsl.l + "%";
      pick.value = hex; prev.style.background = hex;
    }
    hexEl.addEventListener("input", function () { try { setAll(F.hexToRgb(hexEl.value), hexEl); } catch (e) {} });
    rgbEl.addEventListener("input", function () {
      var p = rgbEl.value.split(",").map(function (x) { return parseInt(x, 10); });
      if (p.length === 3 && p.every(isFinite)) setAll({ r: p[0], g: p[1], b: p[2] }, rgbEl);
    });
    hslEl.addEventListener("input", function () {
      var p = hslEl.value.replace(/%/g, "").split(",").map(function (x) { return parseFloat(x); });
      if (p.length === 3 && p.every(isFinite)) setAll(F.hslToRgb(p[0], p[1], p[2]), hslEl);
    });
    pick.addEventListener("input", function () { setAll(F.hexToRgb(pick.value)); });
    setAll(F.hexToRgb("#FF5C38"));
  }, F);

  TK.register("gradient-generator", function (root) {
    var wrap = TK.el('<div><div class="gradient-preview"></div><div class="calc-fields">' +
      '<label class="fld"><span>Colour 1</span><input type="color" class="c1" value="#FF5C38"></label>' +
      '<label class="fld"><span>Colour 2</span><input type="color" class="c2" value="#7C3AED"></label>' +
      '<label class="fld"><span>Colour 3 (optional)</span><input type="color" class="c3" value="#F59E0B"></label>' +
      '<label class="fld"><span>Use colour 3</span><select class="use3"><option value="no">No</option><option value="yes">Yes</option></select></label>' +
      '<label class="fld"><span>Angle (degrees)</span><input type="number" class="ang" value="135" min="0" max="360"></label></div>' +
      '<label class="fld"><span>CSS</span><textarea class="css" rows="3" readonly></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary cp">Copy CSS</button></div></div>');
    root.appendChild(wrap);
    var prev = wrap.querySelector(".gradient-preview"), css = wrap.querySelector(".css");
    function update() {
      var cols = [wrap.querySelector(".c1").value, wrap.querySelector(".c2").value];
      if (wrap.querySelector(".use3").value === "yes") cols.splice(1, 0, wrap.querySelector(".c3").value);
      var g = "linear-gradient(" + (wrap.querySelector(".ang").value || 135) + "deg, " + cols.join(", ") + ")";
      prev.style.background = g;
      css.value = "background: " + g + ";";
    }
    wrap.querySelectorAll("input,select").forEach(function (i) { i.addEventListener("input", update); });
    wrap.querySelector(".cp").addEventListener("click", function () { navigator.clipboard && navigator.clipboard.writeText(css.value); TK.toast("CSS copied"); });
    update();
  }, null);

  TK.register("box-shadow-generator", function (root) {
    var wrap = TK.el('<div><div class="shadow-stage"><div class="shadow-box">Shadow preview</div></div><div class="calc-fields">' +
      [["X offset", "x", 0, -100, 100], ["Y offset", "y", 12, -100, 100], ["Blur", "blur", 24, 0, 200], ["Spread", "spread", 0, -50, 100], ["Opacity %", "op", 25, 0, 100]].map(function (f) {
        return '<label class="fld"><span>' + f[0] + '</span><input type="range" class="sh-' + f[1] + '" min="' + f[3] + '" max="' + f[4] + '" value="' + f[2] + '"></label>';
      }).join("") +
      '<label class="fld"><span>Shadow colour</span><input type="color" class="col" value="#1F2430"></label>' +
      '<label class="fld"><span>Inset</span><select class="inset"><option value="no">No</option><option value="yes">Yes</option></select></label></div>' +
      '<label class="fld"><span>CSS</span><textarea class="css" rows="2" readonly></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary cp">Copy CSS</button></div></div>');
    root.appendChild(wrap);
    var box = wrap.querySelector(".shadow-box"), css = wrap.querySelector(".css");
    function rgba(hex, op) { var c = F.hexToRgb(hex); return "rgba(" + c.r + ", " + c.g + ", " + c.b + ", " + (op / 100) + ")"; }
    function update() {
      var v = function (n) { return wrap.querySelector(".sh-" + n).value; };
      var val = (wrap.querySelector(".inset").value === "yes" ? "inset " : "") + v("x") + "px " + v("y") + "px " + v("blur") + "px " + v("spread") + "px " + rgba(wrap.querySelector(".col").value, v("op"));
      box.style.boxShadow = val;
      css.value = "box-shadow: " + val + ";";
    }
    wrap.querySelectorAll("input,select").forEach(function (i) { i.addEventListener("input", update); });
    wrap.querySelector(".cp").addEventListener("click", function () { navigator.clipboard && navigator.clipboard.writeText(css.value); TK.toast("CSS copied"); });
    update();
  }, null);

  TK.register("palette-generator", function (root) {
    var wrap = TK.el('<div><div class="palette-grid"></div><div class="btn-row"><button type="button" class="btn primary gen">🎲 Generate a new palette</button><span class="note">Click any swatch to copy its HEX.</span></div></div>');
    root.appendChild(wrap);
    var grid = wrap.querySelector(".palette-grid");
    function render() {
      var cols = F.palette();
      grid.innerHTML = cols.map(function (c) {
        return '<button type="button" class="swatch" style="background:' + c + '" data-hex="' + c + '"><span>' + c + "</span></button>";
      }).join("");
      grid.querySelectorAll(".swatch").forEach(function (s) {
        s.addEventListener("click", function () { navigator.clipboard && navigator.clipboard.writeText(s.dataset.hex); TK.toast(s.dataset.hex + " copied"); });
      });
    }
    wrap.querySelector(".gen").addEventListener("click", render);
    render();
  }, F.palette);
})();
