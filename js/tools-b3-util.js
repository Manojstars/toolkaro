// Batch 3 — utilities & file tools. Original implementations on TK scaffolds.
// Every render mounts immediately and guards optional browser capabilities
// (BarcodeDetector, getUserMedia, AudioContext, JSZip, qrcode) so the UI
// never throws on browsers — or test DOMs — that lack them.
(function () {
  "use strict";

  function pad(n, w) { n = String(n); while (n.length < (w || 2)) n = "0" + n; return n; }
  function esc(s) { return TK.esc(s); }
  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + esc(String(p[1])) + "</strong><span>" + esc(String(p[0])) + "</span></div>";
    }).join("") + "</div>";
  }
  // Draw text as a QR code on a fresh canvas using the vendored qrcode lib.
  function qrCanvas(text, size) {
    if (typeof qrcode === "undefined") return null;
    var qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    var count = qr.getModuleCount(), scale = Math.max(1, Math.floor((size || 256) / (count + 4))), quiet = 2 * scale;
    var c = document.createElement("canvas");
    c.width = count * scale + quiet * 2; c.height = c.width;
    var ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#000000";
    for (var r = 0; r < count; r++) for (var col = 0; col < count; col++)
      if (qr.isDark(r, col)) ctx.fillRect(quiet + col * scale, quiet + r * scale, scale, scale);
    return c;
  }
  function showQR(out, text, filename) {
    try {
      var c = qrCanvas(text, 280);
      if (!c) { out.innerHTML = '<p class="err">The QR library did not load, so the code cannot be drawn here.</p>'; return; }
      out.innerHTML = "";
      out.appendChild(c);
      var b = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download PNG</button></div>');
      b.querySelector(".btn").addEventListener("click", function () {
        TK.canvasToBlob(c, "image/png").then(function (blob) { if (blob) TK.download(blob, filename || "qr-code.png"); });
      });
      out.appendChild(b);
    } catch (e) { out.innerHTML = '<p class="err">⚠ ' + esc(e.message) + " (content may be too long for one QR code)</p>"; }
  }
  function seededRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ── 1. Time Calculator ─────────────────────────────────────
  var TIME = {
    toSeconds: function (h, m, s) { return (h || 0) * 3600 + (m || 0) * 60 + (s || 0); },
    add: function (a, b) { return a + b; },
    subtract: function (a, b) { return a - b; },
    split: function (sec) {
      var sign = sec < 0 ? -1 : 1, v = Math.abs(Math.round(sec));
      return { sign: sign, hours: Math.floor(v / 3600), minutes: Math.floor((v % 3600) / 60), seconds: v % 60, days: Math.floor(v / 86400) };
    },
    format: function (sec) {
      var p = TIME.split(sec);
      return (p.sign < 0 ? "-" : "") + p.hours + ":" + pad(p.minutes) + ":" + pad(p.seconds);
    }
  };
  TK.register("time-calculator", function (root) {
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>First duration — hours</span><input type="number" class="ah" value="1"></label>' +
      '<label class="fld"><span>minutes</span><input type="number" class="am" value="30"></label>' +
      '<label class="fld"><span>seconds</span><input type="number" class="as" value="0"></label>' +
      '<label class="fld"><span>Operation</span><select class="op"><option value="add">Add (+)</option><option value="sub">Subtract (−)</option></select></label>' +
      '<label class="fld"><span>Second duration — hours</span><input type="number" class="bh" value="0"></label>' +
      '<label class="fld"><span>minutes</span><input type="number" class="bm" value="45"></label>' +
      '<label class="fld"><span>seconds</span><input type="number" class="bs" value="30"></label></div>' +
      '<div class="calc-result res"></div></div>');
    root.appendChild(wrap);
    var res = wrap.querySelector(".res");
    function n(cls) { return parseFloat(wrap.querySelector(cls).value) || 0; }
    function update() {
      var a = TIME.toSeconds(n(".ah"), n(".am"), n(".as")), b = TIME.toSeconds(n(".bh"), n(".bm"), n(".bs"));
      var out = wrap.querySelector(".op").value === "add" ? TIME.add(a, b) : TIME.subtract(a, b);
      var p = TIME.split(out);
      res.innerHTML = "<p class='big'>Result: <strong>" + TIME.format(out) + "</strong> (h:mm:ss)</p>" +
        statGrid([["Total seconds", out], ["Total minutes", Math.round(out / 60 * 100) / 100], ["Days + time", p.days + "d " + (p.sign < 0 ? "-" : "") + (p.hours % 24) + ":" + pad(p.minutes) + ":" + pad(p.seconds)]]);
    }
    wrap.querySelectorAll("input,select").forEach(function (e) { e.addEventListener("input", update); e.addEventListener("change", update); });
    update();
  }, TIME);

  // ── 2. Time Zone Converter ────────────────────────────────
  var TZ = {
    ZONES: ["UTC", "Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney", "Europe/London", "Europe/Paris", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "Pacific/Auckland"],
    formatIn: function (date, zone) {
      var d = date instanceof Date ? date : new Date(date);
      if (isNaN(d)) throw new Error("Pick a valid date and time.");
      return new Intl.DateTimeFormat("en-GB", { timeZone: zone, weekday: "short", year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZoneName: "short" }).format(d);
    }
  };
  TK.register("timezone-converter", function (root) {
    var opts = TZ.ZONES.map(function (z) { return '<option value="' + z + '">' + z + "</option>"; }).join("");
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>Date &amp; time</span><input type="datetime-local" class="dt" value="2026-06-15T09:30"></label>' +
      '<label class="fld"><span>That time is in</span><select class="from">' + opts + '</select></label>' +
      '<label class="fld"><span>Show it in</span><select class="to">' + opts + "</select></label></div>" +
      '<div class="calc-result res"></div></div>');
    root.appendChild(wrap);
    wrap.querySelector(".from").value = "Asia/Kolkata";
    wrap.querySelector(".to").value = "America/New_York";
    var res = wrap.querySelector(".res");
    function zoneOffsetMs(date, zone) {
      var parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).formatToParts(date);
      var p = {};
      parts.forEach(function (x) { p[x.type] = x.value; });
      var asUTC = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour) % 24, Number(p.minute), Number(p.second));
      return asUTC - Math.floor(date.getTime() / 1000) * 1000;
    }
    function update() {
      try {
        var raw = wrap.querySelector(".dt").value;
        if (!raw) { res.innerHTML = ""; return; }
        var from = wrap.querySelector(".from").value;
        // Treat the typed wall-clock time as UTC, then shift by the zone
        // offset — iterated twice so DST transitions settle correctly.
        var guess = new Date(raw + ":00Z").getTime();
        for (var i = 0; i < 2; i++) guess = new Date(raw + ":00Z").getTime() - zoneOffsetMs(new Date(guess), from);
        var instant = new Date(guess);
        res.innerHTML = "<p class='big'>" + esc(TZ.formatIn(instant, wrap.querySelector(".to").value)) + "</p>" +
          "<p>Your input in its own zone: " + esc(TZ.formatIn(instant, from)) + "</p>" +
          "<p class='muted'>Same moment, two clocks — daylight-saving rules for each zone are applied automatically.</p>";
      } catch (e) { res.innerHTML = '<p class="err">⚠ ' + esc(e.message) + "</p>"; }
    }
    wrap.querySelectorAll("input,select").forEach(function (e) { e.addEventListener("input", update); e.addEventListener("change", update); });
    update();
  }, TZ.formatIn);

  // ── 3. DPI & Print Size ───────────────────────────────────
  var DPI = {
    printSize: function (px, dpi) {
      if (!(px > 0) || !(dpi > 0)) throw new Error("Pixels and DPI must both be above zero.");
      var inches = px / dpi;
      return { inches: inches, cm: inches * 2.54, mm: inches * 25.4 };
    },
    pixels: function (inches, dpi) {
      if (!(inches > 0) || !(dpi > 0)) throw new Error("Size and DPI must both be above zero.");
      return Math.round(inches * dpi);
    }
  };
  TK.register("dpi-print-size", function (root) {
    TK.calcTool(root, [
      { id: "w", label: "Width (pixels)", def: 3000, min: 0 },
      { id: "h", label: "Height (pixels)", def: 2000, min: 0 },
      { id: "dpi", label: "DPI (dots per inch)", def: 300, min: 0 }
    ], function (v) {
      var a = DPI.printSize(v.w, v.dpi), b = DPI.printSize(v.h, v.dpi);
      return "<p class='big'>Prints at <strong>" + a.inches.toFixed(2) + " × " + b.inches.toFixed(2) + " inches</strong></p>" +
        "<p>= " + a.cm.toFixed(2) + " × " + b.cm.toFixed(2) + " cm · " + a.mm.toFixed(0) + " × " + b.mm.toFixed(0) + " mm</p>" +
        "<p class='muted'>Rule of thumb: 300 DPI for close-up print, 150 DPI for posters viewed from a distance.</p>";
    });
  }, DPI);

  // ── 4. Resolution Calculator ──────────────────────────────
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a || 1; }
  var RES = function (w, h) {
    if (!(w > 0) || !(h > 0)) throw new Error("Enter a width and height in pixels.");
    var px = w * h, g = gcd(w, h);
    return { pixels: px, megapixels: Math.round(px / 10000) / 100, aspect: (w / g) + ":" + (h / g), ratio: Math.round(w / h * 10000) / 10000, orientation: w > h ? "landscape" : w < h ? "portrait" : "square" };
  };
  TK.register("resolution-calculator", function (root) {
    TK.calcTool(root, [
      { id: "w", label: "Width (pixels)", def: 1920, min: 0 },
      { id: "h", label: "Height (pixels)", def: 1080, min: 0 }
    ], function (v) {
      var r = RES(v.w, v.h);
      return "<p class='big'><strong>" + r.megapixels + " megapixels</strong> · aspect " + r.aspect + "</p>" +
        statGrid([["Total pixels", r.pixels.toLocaleString("en-IN")], ["Aspect ratio", r.aspect], ["Width ÷ height", r.ratio], ["Orientation", r.orientation]]);
    });
  }, RES);

  // ── 5. Scientific Calculator (recursive-descent parser) ───
  var SCI = function (expr) {
    var s = String(expr || "").replace(/\s+/g, ""), pos = 0;
    if (!s) throw new Error("Enter an expression.");
    function peek() { return s[pos]; }
    function eat(ch) { if (s[pos] === ch) { pos++; return true; } return false; }
    function parseExpr() {
      var v = parseTerm();
      while (peek() === "+" || peek() === "-") { var op = s[pos++]; var r = parseTerm(); v = op === "+" ? v + r : v - r; }
      return v;
    }
    function parseTerm() {
      var v = parseFactor();
      while (peek() === "*" || peek() === "/" || peek() === "%") { var op = s[pos++]; var r = parseFactor(); v = op === "*" ? v * r : op === "/" ? v / r : v % r; }
      return v;
    }
    function parseFactor() {
      if (eat("-")) return -parseFactor();
      if (eat("+")) return parseFactor();
      var v = parsePostfix();
      if (eat("^")) v = Math.pow(v, parseFactor());
      return v;
    }
    function parsePostfix() {
      var v = parsePrimary();
      while (eat("!")) {
        if (v < 0 || Math.floor(v) !== v) throw new Error("Factorial needs a whole number ≥ 0.");
        var f = 1; for (var i = 2; i <= v; i++) f *= i; v = f;
      }
      return v;
    }
    function parsePrimary() {
      if (eat("(")) { var v = parseExpr(); if (!eat(")")) throw new Error("Missing closing bracket."); return v; }
      var m = /^[0-9]*\.?[0-9]+/.exec(s.slice(pos));
      if (m) { pos += m[0].length; return parseFloat(m[0]); }
      var id = /^[a-zA-Z]+/.exec(s.slice(pos));
      if (id) {
        pos += id[0].length; var name = id[0].toLowerCase();
        if (name === "pi") return Math.PI;
        if (name === "e") return Math.E;
        var fns = { sqrt: Math.sqrt, cbrt: Math.cbrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, log: function (x) { return Math.log10(x); }, ln: function (x) { return Math.log(x); }, abs: Math.abs, exp: Math.exp };
        if (fns[name]) { if (!eat("(")) throw new Error("Expected ( after " + name + "."); var arg = parseExpr(); if (!eat(")")) throw new Error("Missing closing bracket."); return fns[name](arg); }
        throw new Error("Unknown name: " + name);
      }
      throw new Error("Unexpected character at position " + (pos + 1) + ".");
    }
    var out = parseExpr();
    if (pos !== s.length) throw new Error("Could not parse the whole expression.");
    if (!isFinite(out)) throw new Error("That expression does not give a finite number.");
    return Math.round(out * 1e12) / 1e12;
  };
  TK.register("scientific-calculator", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Expression (trig uses radians; supports + − × ÷ ^ % ! √ and sqrt, sin, cos, tan, log, ln, abs, pi, e)</span>' +
      '<input type="text" class="expr" value="2 + 3 * sqrt(16)"></label>' +
      '<div class="btn-row keys"></div><div class="calc-result res"></div></div>');
    root.appendChild(wrap);
    var input = wrap.querySelector(".expr"), res = wrap.querySelector(".res"), keys = wrap.querySelector(".keys");
    ["7", "8", "9", "/", "4", "5", "6", "*", "1", "2", "3", "-", "0", ".", "(", ")", "+", "^", "sqrt(", "pi", "!", "C", "⌫", "="].forEach(function (k) {
      var b = TK.el('<button type="button" class="btn' + (k === "=" ? " primary" : " ghost") + '">' + esc(k) + "</button>");
      b.addEventListener("click", function () {
        if (k === "C") input.value = "";
        else if (k === "⌫") input.value = input.value.slice(0, -1);
        else if (k === "=") { try { res.innerHTML = "<p class='big'>= <strong>" + SCI(input.value) + "</strong></p>"; } catch (e) { res.innerHTML = '<p class="err">⚠ ' + esc(e.message) + "</p>"; } return; }
        else input.value += k;
        input.focus();
      });
      keys.appendChild(b);
    });
    function live() { try { res.innerHTML = input.value ? "<p class='big'>= <strong>" + SCI(input.value) + "</strong></p>" : ""; } catch (e) { res.innerHTML = '<p class="err">⚠ ' + esc(e.message) + "</p>"; } }
    input.addEventListener("input", live); live();
  }, SCI);

  // ── 6. Unit Price Comparison ──────────────────────────────
  var UNITPRICE = function (items) {
    if (!items || !items.length) throw new Error("Add at least one product.");
    var rows = items.map(function (it, i) {
      if (!(it.price >= 0) || !(it.qty > 0)) throw new Error("Every product needs a price and a quantity above zero.");
      return { name: it.name || ("Product " + (i + 1)), price: it.price, qty: it.qty, unit: it.unit || "", unitPrice: it.price / it.qty, index: i };
    });
    rows.sort(function (a, b) { return a.unitPrice - b.unitPrice; });
    var best = rows[0].unitPrice;
    rows.forEach(function (r) { r.best = r.unitPrice === best; r.vsBestPct = best > 0 ? Math.round((r.unitPrice / best - 1) * 1000) / 10 : 0; });
    return rows;
  };
  TK.register("unit-price-comparison", function (root) {
    TK.textTool(root, {
      inLabel: "One product per line: name, price, quantity (unit is shared — grams, ml, pieces…)",
      placeholder: "Rice A, 499, 5000\nRice B, 259, 2000\nRice C, 999, 10000",
      outLabel: "Ranked by price per unit (best value first)",
      actions: [{ label: "Compare unit prices", run: function (t) {
        var items = t.split("\n").filter(function (l) { return l.trim(); }).map(function (l) {
          var p = l.split(","); return { name: (p[0] || "").trim(), price: parseFloat(p[1]), qty: parseFloat(p[2]) };
        });
        var rows = UNITPRICE(items);
        return rows.map(function (r, i) {
          return (i + 1) + ". " + r.name + " — ₹" + (Math.round(r.unitPrice * 10000) / 10000) + " per unit" + (r.best ? "  ★ best value" : "  (" + r.vsBestPct + "% pricier per unit than the best)");
        }).join("\n");
      } }]
    });
  }, UNITPRICE);

  // ── 7. Weighted Average ───────────────────────────────────
  var WAVG = function (values, weights) {
    if (!values || !weights || values.length !== weights.length || !values.length) throw new Error("Give the same number of values and weights (at least one pair).");
    var sw = 0, sv = 0;
    for (var i = 0; i < values.length; i++) { if (!(weights[i] > 0)) throw new Error("Weights must be above zero."); sw += weights[i]; sv += values[i] * weights[i]; }
    return sv / sw;
  };
  TK.register("weighted-average", function (root) {
    TK.textTool(root, {
      inLabel: "One pair per line: value, weight",
      placeholder: "80, 3\n90, 1\n70, 2",
      outLabel: "Result",
      actions: [{ label: "Calculate weighted average", run: function (t) {
        var vs = [], ws = [];
        t.split("\n").filter(function (l) { return l.trim(); }).forEach(function (l) { var p = l.split(","); vs.push(parseFloat(p[0])); ws.push(parseFloat(p[1])); });
        var r = WAVG(vs, ws);
        var plain = vs.reduce(function (a, b) { return a + b; }, 0) / vs.length;
        return { out: "Weighted average: " + (Math.round(r * 10000) / 10000) + "\nPlain (unweighted) average: " + (Math.round(plain * 10000) / 10000), note: "Weights say how much each value counts — e.g. exam marks weighted by credit hours." };
      } }]
    });
  }, WAVG);

  // ── 8. Exponent & Root ────────────────────────────────────
  var EXP = function (base, exp) { return Math.pow(base, exp); };
  EXP.root = function (x, n) { if (!n) throw new Error("Root degree cannot be zero."); return x < 0 && n % 2 === 1 ? -Math.pow(-x, 1 / n) : Math.pow(x, 1 / n); };
  EXP.log = function (x, base) { return Math.log(x) / Math.log(base); };
  TK.register("exponent-root-calculator", function (root) {
    TK.calcTool(root, [
      { id: "mode", label: "Operation", type: "select", def: "pow", options: [{ v: "pow", t: "Power: base ^ exponent" }, { v: "root", t: "Root: ⁿ√x" }, { v: "square", t: "Square (x²)" }, { v: "cube", t: "Cube (x³)" }] },
      { id: "a", label: "Base / number (x)", def: 2 },
      { id: "b", label: "Exponent / root degree (n)", def: 10 }
    ], function (v) {
      var r = v.mode === "pow" ? EXP(v.a, v.b) : v.mode === "root" ? EXP.root(v.a, v.b) : v.mode === "square" ? EXP(v.a, 2) : EXP(v.a, 3);
      return "<p class='big'>Result: <strong>" + (Math.round(r * 1e12) / 1e12) + "</strong></p>";
    });
  }, EXP);

  // ── 9. Modulo ─────────────────────────────────────────────
  // True modulo: the result takes the sign of the divisor, unlike the
  // % remainder operator, whose result takes the sign of the dividend.
  var MOD = function (a, b) {
    if (!b) throw new Error("Cannot take a modulo by zero.");
    return ((a % b) + b) % b;
  };
  MOD.remainder = function (a, b) { if (!b) throw new Error("Cannot divide by zero."); return a % b; };
  TK.register("modulo-calculator", function (root) {
    TK.calcTool(root, [
      { id: "a", label: "Dividend (a)", def: -7 },
      { id: "b", label: "Divisor (b)", def: 3 }
    ], function (v) {
      return "<p class='big'>" + v.a + " mod " + v.b + " = <strong>" + MOD(v.a, v.b) + "</strong></p>" +
        "<p>JavaScript-style remainder (" + v.a + " % " + v.b + ") = " + MOD.remainder(v.a, v.b) + " — remainder keeps the dividend's sign, true modulo keeps the divisor's, which is why they differ for negatives.</p>";
    });
  }, MOD);

  // ── 10. Wi-Fi QR Code ─────────────────────────────────────
  function qrEscape(s) { return String(s == null ? "" : s).replace(/([\\;,:"'])/g, "\\$1"); }
  var WIFI = function (o) {
    if (!o || !o.ssid) throw new Error("Enter the network name (SSID).");
    var sec = o.security || "WPA";
    var p = "WIFI:T:" + sec + ";S:" + qrEscape(o.ssid) + ";";
    if (sec !== "nopass") p += "P:" + qrEscape(o.password || "") + ";";
    if (o.hidden) p += "H:true;";
    return p + ";";
  };
  TK.register("wifi-qr-code", function (root) {
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>Network name (SSID)</span><input type="text" class="ssid" value="HomeWiFi"></label>' +
      '<label class="fld"><span>Password</span><input type="text" class="pw" value=""></label>' +
      '<label class="fld"><span>Security</span><select class="sec"><option value="WPA">WPA / WPA2 / WPA3</option><option value="WEP">WEP</option><option value="nopass">Open (no password)</option></select></label>' +
      '<label class="fld"><span>Hidden network</span><select class="hid"><option value="">No</option><option value="1">Yes</option></select></label></div>' +
      '<div class="btn-row"><button type="button" class="btn primary gen">Generate Wi-Fi QR</button></div>' +
      '<label class="fld"><span>Payload encoded in the code</span><textarea class="payload" rows="2" readonly></textarea></label><div class="qr-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".qr-out"), payload = wrap.querySelector(".payload");
    function draw() {
      try {
        var p = WIFI({ ssid: wrap.querySelector(".ssid").value, password: wrap.querySelector(".pw").value, security: wrap.querySelector(".sec").value, hidden: wrap.querySelector(".hid").value === "1" });
        payload.value = p;
        showQR(out, p, "wifi-qr.png");
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".gen").addEventListener("click", draw);
    draw();
  }, WIFI);

  // ── 11. Contact QR Code (vCard 3.0) ───────────────────────
  function vcEscape(s) { return String(s == null ? "" : s).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,"); }
  var VCARD = function (o) {
    if (!o || !o.name) throw new Error("Enter at least a name.");
    var parts = String(o.name).trim().split(/\s+/);
    var family = parts.length > 1 ? parts.slice(1).join(" ") : "";
    var lines = ["BEGIN:VCARD", "VERSION:3.0", "N:" + vcEscape(family) + ";" + vcEscape(parts[0]) + ";;;", "FN:" + vcEscape(o.name)];
    if (o.org) lines.push("ORG:" + vcEscape(o.org));
    if (o.title) lines.push("TITLE:" + vcEscape(o.title));
    if (o.phone) lines.push("TEL;TYPE=CELL:" + vcEscape(o.phone));
    if (o.email) lines.push("EMAIL:" + vcEscape(o.email));
    if (o.url) lines.push("URL:" + vcEscape(o.url));
    if (o.note) lines.push("NOTE:" + vcEscape(o.note));
    lines.push("END:VCARD");
    return lines.join("\r\n");
  };
  TK.register("contact-qr-code", function (root) {
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>Full name</span><input type="text" class="nm" value="Asha Rao"></label>' +
      '<label class="fld"><span>Organisation</span><input type="text" class="org" value=""></label>' +
      '<label class="fld"><span>Job title</span><input type="text" class="ttl" value=""></label>' +
      '<label class="fld"><span>Phone</span><input type="text" class="ph" value=""></label>' +
      '<label class="fld"><span>Email</span><input type="text" class="em" value=""></label>' +
      '<label class="fld"><span>Website</span><input type="text" class="url" value=""></label></div>' +
      '<div class="btn-row"><button type="button" class="btn primary gen">Generate contact QR</button></div>' +
      '<label class="fld"><span>vCard encoded in the code</span><textarea class="payload" rows="6" readonly></textarea></label><div class="qr-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".qr-out"), payload = wrap.querySelector(".payload");
    function draw() {
      try {
        var v = VCARD({ name: wrap.querySelector(".nm").value, org: wrap.querySelector(".org").value, title: wrap.querySelector(".ttl").value, phone: wrap.querySelector(".ph").value, email: wrap.querySelector(".em").value, url: wrap.querySelector(".url").value });
        payload.value = v;
        showQR(out, v, "contact-qr.png");
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".gen").addEventListener("click", draw);
    draw();
  }, VCARD);

  // ── 12. QR Code Scanner ───────────────────────────────────
  var SCAN = {
    capabilities: function () {
      var detector = false, camera = false;
      try { detector = typeof BarcodeDetector !== "undefined"; } catch (e) { detector = false; }
      try { camera = !!(navigator && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); } catch (e) { camera = false; }
      return { barcodeDetector: detector, camera: camera, any: detector || camera };
    },
    extractValue: function (code) {
      if (!code) return "";
      if (typeof code === "string") return code;
      return code.rawValue || code.raw || "";
    }
  };
  TK.register("qr-code-scanner", function (root) {
    var caps = SCAN.capabilities();
    var wrap = TK.el('<div><div class="cap-note"></div>' +
      '<video class="scan-video" playsinline hidden style="max-width:100%"></video>' +
      '<div class="btn-row"><button type="button" class="btn primary start">Start camera scan</button>' +
      '<button type="button" class="btn ghost stop" hidden>Stop camera</button></div>' +
      '<div class="dz-slot"></div><div class="calc-result res" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var note = wrap.querySelector(".cap-note"), res = wrap.querySelector(".res"), video = wrap.querySelector(".scan-video");
    var startBtn = wrap.querySelector(".start"), stopBtn = wrap.querySelector(".stop");
    if (!caps.barcodeDetector) {
      note.innerHTML = '<p class="err">This browser does not provide the BarcodeDetector API, so QR codes cannot be decoded here. Try Chrome or Edge on Android/desktop, where live camera and image scanning work. The rest of this page still loads — only decoding is unavailable.</p>';
      startBtn.disabled = true;
    } else if (!caps.camera) {
      note.innerHTML = '<p>Camera access is unavailable in this context, but you can still decode a QR code from an image file below.</p>';
      startBtn.disabled = true;
    } else {
      note.innerHTML = '<p>Point your camera at a QR code, or drop a screenshot/photo of one below. Decoding happens on this device.</p>';
    }
    var stream = null, timer = null, detector = null;
    function showValue(v) {
      res.innerHTML = v ? "<p class='big'>Scanned: <strong>" + esc(v) + "</strong></p>" : '<p class="err">No QR code was found in that image.</p>';
    }
    function makeDetector() {
      if (!caps.barcodeDetector) return null;
      try { return new BarcodeDetector({ formats: ["qr_code"] }); } catch (e) { return null; }
    }
    function stopCamera() {
      if (timer) { clearInterval(timer); timer = null; }
      if (stream) { stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); stream = null; }
      video.hidden = true; stopBtn.hidden = true; startBtn.hidden = false;
    }
    startBtn.addEventListener("click", function () {
      detector = makeDetector();
      if (!detector || !caps.camera) { TK.toast("Scanning is not available in this browser"); return; }
      navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then(function (s) {
        stream = s; video.srcObject = s; video.hidden = false; stopBtn.hidden = false; startBtn.hidden = true;
        var p = video.play(); if (p && p.catch) p.catch(function () {});
        timer = setInterval(function () {
          detector.detect(video).then(function (codes) {
            if (codes && codes.length) { showValue(SCAN.extractValue(codes[0])); stopCamera(); }
          }).catch(function () {});
        }, 400);
      }).catch(function (e) { res.innerHTML = '<p class="err">⚠ Camera could not be opened: ' + esc(e.message || "permission denied") + "</p>"; });
    });
    stopBtn.addEventListener("click", stopCamera);
    var dz = TK.dropzone({ accept: "image/*", multiple: false, label: "Drop an image containing a QR code to decode it", onFiles: function (files) {
      var det = makeDetector();
      if (!det) { res.innerHTML = '<p class="err">Image decoding needs the BarcodeDetector API, which this browser does not provide.</p>'; return; }
      TK.loadImage(files[0]).then(function (r) {
        return det.detect(r.img);
      }).then(function (codes) {
        showValue(codes && codes.length ? SCAN.extractValue(codes[0]) : "");
      }).catch(function () { res.innerHTML = '<p class="err">⚠ That image could not be decoded here.</p>'; });
    } });
    wrap.querySelector(".dz-slot").appendChild(dz);
  }, SCAN);

  // ── 13/14. EAN-13 & UPC-A barcodes ────────────────────────
  var L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
  var G = ["0100111", "0110011", "0011011", "0100001", "0011101", "0111001", "0000101", "0010001", "0001001", "0010111"];
  var R = ["1110010", "1100110", "1101100", "1000010", "1011100", "1001110", "1010000", "1000100", "1001000", "1110100"];
  var PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
  function drawBarcode(canvas, bits, label) {
    var scale = 3, h = 90, quiet = 10 * scale;
    canvas.width = bits.length * scale + quiet * 2; canvas.height = h + 26;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#000000";
    for (var i = 0; i < bits.length; i++) if (bits[i] === "1") ctx.fillRect(quiet + i * scale, 0, scale, h);
    if (label && ctx.fillText) { ctx.font = "16px monospace"; ctx.textAlign = "center"; ctx.fillText(label, canvas.width / 2, h + 20); }
  }
  var EAN13 = {
    checkDigit: function (first12) {
      var d = String(first12 || "");
      if (!/^\d{12}$/.test(d)) throw new Error("Enter the first 12 digits.");
      var sum = 0;
      for (var i = 0; i < 12; i++) sum += Number(d[i]) * (i % 2 === 0 ? 1 : 3);
      return (10 - (sum % 10)) % 10;
    },
    complete: function (first12) { return String(first12) + EAN13.checkDigit(first12); },
    validate: function (code) {
      var d = String(code || "");
      return /^\d{13}$/.test(d) && EAN13.checkDigit(d.slice(0, 12)) === Number(d[12]);
    },
    encode: function (code) {
      var d = String(code || "");
      if (/^\d{12}$/.test(d)) d = EAN13.complete(d);
      if (!EAN13.validate(d)) throw new Error("That is not a valid EAN-13 code (check digit mismatch).");
      var parity = PARITY[Number(d[0])], bits = "101", i;
      for (i = 1; i <= 6; i++) bits += (parity[i - 1] === "L" ? L : G)[Number(d[i])];
      bits += "01010";
      for (i = 7; i <= 12; i++) bits += R[Number(d[i])];
      return bits + "101";
    }
  };
  TK.register("ean13-barcode", function (root) {
    var wrap = TK.el('<div><div class="calc-fields"><label class="fld"><span>EAN-13 code (12 digits — check digit added for you — or a full 13)</span><input type="text" class="code" value="400638133393" maxlength="13"></label></div>' +
      '<div class="calc-result res"></div><div class="bc-out"></div></div>');
    root.appendChild(wrap);
    var res = wrap.querySelector(".res"), out = wrap.querySelector(".bc-out"), input = wrap.querySelector(".code");
    function update() {
      try {
        var full = EAN13.encode(input.value.trim()) && (/^\d{12}$/.test(input.value.trim()) ? EAN13.complete(input.value.trim()) : input.value.trim());
        res.innerHTML = "<p class='big'>Full code: <strong>" + esc(full) + "</strong> · check digit " + full[12] + " ✓ valid</p>";
        out.innerHTML = "";
        var c = document.createElement("canvas");
        drawBarcode(c, EAN13.encode(full), full);
        out.appendChild(c);
        var b = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download PNG</button></div>');
        b.querySelector(".btn").addEventListener("click", function () { TK.canvasToBlob(c, "image/png").then(function (blob) { if (blob) TK.download(blob, "ean13-" + full + ".png"); }); });
        out.appendChild(b);
      } catch (e) { res.innerHTML = '<p class="err">⚠ ' + esc(e.message) + "</p>"; out.innerHTML = ""; }
    }
    input.addEventListener("input", update); update();
  }, EAN13);

  var UPCA = {
    checkDigit: function (first11) {
      var d = String(first11 || "");
      if (!/^\d{11}$/.test(d)) throw new Error("Enter the first 11 digits.");
      var sum = 0;
      for (var i = 0; i < 11; i++) sum += Number(d[i]) * (i % 2 === 0 ? 3 : 1);
      return (10 - (sum % 10)) % 10;
    },
    complete: function (first11) { return String(first11) + UPCA.checkDigit(first11); },
    validate: function (code) {
      var d = String(code || "");
      return /^\d{12}$/.test(d) && UPCA.checkDigit(d.slice(0, 11)) === Number(d[11]);
    },
    encode: function (code) {
      var d = String(code || "");
      if (/^\d{11}$/.test(d)) d = UPCA.complete(d);
      if (!UPCA.validate(d)) throw new Error("That is not a valid UPC-A code (check digit mismatch).");
      var bits = "101", i;
      for (i = 0; i < 6; i++) bits += L[Number(d[i])];
      bits += "01010";
      for (i = 6; i < 12; i++) bits += R[Number(d[i])];
      return bits + "101";
    }
  };
  TK.register("upc-barcode", function (root) {
    var wrap = TK.el('<div><div class="calc-fields"><label class="fld"><span>UPC-A code (11 digits — check digit added for you — or a full 12)</span><input type="text" class="code" value="03600024145" maxlength="12"></label></div>' +
      '<div class="calc-result res"></div><div class="bc-out"></div></div>');
    root.appendChild(wrap);
    var res = wrap.querySelector(".res"), out = wrap.querySelector(".bc-out"), input = wrap.querySelector(".code");
    function update() {
      try {
        var raw = input.value.trim();
        var full = /^\d{11}$/.test(raw) ? UPCA.complete(raw) : raw;
        var bits = UPCA.encode(full);
        res.innerHTML = "<p class='big'>Full code: <strong>" + esc(full) + "</strong> · check digit " + full[11] + " ✓ valid</p>";
        out.innerHTML = "";
        var c = document.createElement("canvas");
        drawBarcode(c, bits, full);
        out.appendChild(c);
        var b = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download PNG</button></div>');
        b.querySelector(".btn").addEventListener("click", function () { TK.canvasToBlob(c, "image/png").then(function (blob) { if (blob) TK.download(blob, "upc-a-" + full + ".png"); }); });
        out.appendChild(b);
      } catch (e) { res.innerHTML = '<p class="err">⚠ ' + esc(e.message) + "</p>"; out.innerHTML = ""; }
    }
    input.addEventListener("input", update); update();
  }, UPCA);

  // ── 15. ISO 8601 Formatter ────────────────────────────────
  var ISO = function (input) {
    var d = input instanceof Date ? input : new Date(input);
    if (isNaN(d)) throw new Error("Enter a valid date/time.");
    var iso = d.toISOString();
    return {
      iso: iso,
      date: iso.slice(0, 10),
      time: iso.slice(11, 19),
      weekDate: iso.slice(0, 10),
      unixSeconds: Math.floor(d.getTime() / 1000),
      unixMs: d.getTime(),
      utcString: d.toUTCString(),
      year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(),
      hours: d.getUTCHours(), minutes: d.getUTCMinutes(), seconds: d.getUTCSeconds(),
      dayOfYear: Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000)
    };
  };
  TK.register("iso8601-formatter", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Date &amp; time (your local time)</span><input type="datetime-local" class="dt" value="2026-06-15T09:30"></label><div class="calc-result res"></div></div>');
    root.appendChild(wrap);
    var res = wrap.querySelector(".res"), input = wrap.querySelector(".dt");
    function update() {
      if (!input.value) { res.innerHTML = ""; return; }
      try {
        var r = ISO(new Date(input.value));
        res.innerHTML = statGrid([["ISO 8601 (UTC)", r.iso], ["Date only", r.date], ["Time only (UTC)", r.time], ["Unix seconds", r.unixSeconds], ["Unix milliseconds", r.unixMs], ["Day of year", r.dayOfYear], ["RFC / UTC string", r.utcString]]);
      } catch (e) { res.innerHTML = '<p class="err">⚠ ' + esc(e.message) + "</p>"; }
    }
    input.addEventListener("input", update); input.addEventListener("change", update); update();
  }, ISO);

  // ── 16. Relative Time ─────────────────────────────────────
  var REL = {
    format: function (target, now) {
      var t = target instanceof Date ? target : new Date(target);
      var n = now instanceof Date ? now : (now ? new Date(now) : new Date());
      if (isNaN(t) || isNaN(n)) throw new Error("Enter valid dates.");
      var diff = t - n, abs = Math.abs(diff);
      var units = [["year", 31557600000], ["month", 2629800000], ["week", 604800000], ["day", 86400000], ["hour", 3600000], ["minute", 60000], ["second", 1000]];
      for (var i = 0; i < units.length; i++) {
        var v = diff / units[i][1];
        if (Math.abs(v) >= 1 || units[i][0] === "second") {
          try { return new Intl.RelativeTimeFormat("en", { numeric: "always" }).format(Math.round(v), units[i][0]); }
          catch (e) { return Math.round(v) + " " + units[i][0] + (Math.abs(Math.round(v)) === 1 ? "" : "s") + (diff < 0 ? " ago" : " from now"); }
        }
      }
      return "now";
    },
    parseRelative: function (text, now) {
      var n = now instanceof Date ? now : (now ? new Date(now) : new Date());
      var m = /^\s*(in\s+)?(-?\d+(?:\.\d+)?)\s*(seconds?|minutes?|hours?|days?|weeks?|months?|years?)\s*(ago)?\s*$/i.exec(String(text || ""));
      if (!m) throw new Error('Use a phrase like "in 3 days" or "2 hours ago".');
      var mult = { second: 1000, minute: 60000, hour: 3600000, day: 86400000, week: 604800000, month: 2629800000, year: 31557600000 }[m[3].toLowerCase().replace(/s$/, "")];
      var amount = parseFloat(m[2]) * (m[4] ? -1 : 1);
      return new Date(n.getTime() + amount * mult);
    }
  };
  TK.register("relative-time", function (root) {
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>Target date</span><input type="date" class="target"></label>' +
      '<label class="fld"><span>Relative phrase → date (e.g. "in 3 days", "2 hours ago")</span><input type="text" class="phrase" value="in 3 days"></label></div>' +
      '<div class="calc-result res"></div></div>');
    root.appendChild(wrap);
    var target = wrap.querySelector(".target"), phrase = wrap.querySelector(".phrase"), res = wrap.querySelector(".res");
    var d0 = new Date(Date.now() + 3 * 86400000);
    target.value = d0.getFullYear() + "-" + pad(d0.getMonth() + 1) + "-" + pad(d0.getDate());
    function update() {
      var parts = [];
      try { if (target.value) parts.push("<p class='big'>That date is <strong>" + esc(REL.format(new Date(target.value + "T12:00:00"), new Date())) + "</strong> (from now).</p>"); } catch (e) { parts.push('<p class="err">⚠ ' + esc(e.message) + "</p>"); }
      try { if (phrase.value.trim()) { var d = REL.parseRelative(phrase.value, new Date()); parts.push("<p>“" + esc(phrase.value.trim()) + "” lands on <strong>" + esc(d.toDateString()) + "</strong> at " + esc(d.toLocaleTimeString()) + ".</p>"); } } catch (e) { parts.push('<p class="err">⚠ ' + esc(e.message) + "</p>"); }
      res.innerHTML = parts.join("");
    }
    [target, phrase].forEach(function (e) { e.addEventListener("input", update); e.addEventListener("change", update); });
    update();
  }, REL);

  // ── 17. Duration Calculator ───────────────────────────────
  var DUR = function (start, end) {
    var a = start instanceof Date ? start : new Date(start), b = end instanceof Date ? end : new Date(end);
    if (isNaN(a) || isNaN(b)) throw new Error("Pick both a start and an end.");
    var ms = Math.abs(b - a);
    return { ms: ms, seconds: ms / 1000, minutes: ms / 60000, hours: ms / 3600000, days: ms / 86400000, weeks: Math.round(ms / 604800000 * 1000) / 1000, human: TIME.format(ms / 1000) + " (h:mm:ss)", signed: b >= a ? 1 : -1 };
  };
  TK.register("duration-calculator", function (root) {
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>Start (date &amp; time)</span><input type="datetime-local" class="a" value="2026-06-15T09:00"></label>' +
      '<label class="fld"><span>End (date &amp; time)</span><input type="datetime-local" class="b" value="2026-06-17T17:30"></label></div>' +
      '<div class="calc-result res"></div></div>');
    root.appendChild(wrap);
    var res = wrap.querySelector(".res");
    function update() {
      try {
        var r = DUR(wrap.querySelector(".a").value, wrap.querySelector(".b").value);
        res.innerHTML = "<p class='big'>Duration: <strong>" + r.days + " days</strong> (" + r.human + ")</p>" +
          statGrid([["Hours", Math.round(r.hours * 100) / 100], ["Minutes", Math.round(r.minutes)], ["Seconds", Math.round(r.seconds)], ["Weeks", r.weeks], ["Milliseconds", r.ms]]);
      } catch (e) { res.innerHTML = '<p class="err">⚠ ' + esc(e.message) + "</p>"; }
    }
    wrap.querySelectorAll("input").forEach(function (e) { e.addEventListener("input", update); e.addEventListener("change", update); });
    update();
  }, DUR);

  // ── 18. Random Color Generator ────────────────────────────
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, h = 0, s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0); else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  var COLOR = {
    generate: function (rng) {
      var rand = typeof rng === "function" ? rng : Math.random;
      var r = Math.floor(rand() * 256), g = Math.floor(rand() * 256), b = Math.floor(rand() * 256);
      var hex = "#" + pad(r.toString(16)) + pad(g.toString(16)) + pad(b.toString(16));
      var hsl = rgbToHsl(r, g, b);
      return { hex: hex.toUpperCase(), rgb: { r: r, g: g, b: b }, rgbString: "rgb(" + r + ", " + g + ", " + b + ")", hsl: hsl, hslString: "hsl(" + hsl.h + ", " + hsl.s + "%, " + hsl.l + "%)" };
    },
    palette: function (n, rng) {
      var out = [];
      for (var i = 0; i < (n || 5); i++) out.push(COLOR.generate(rng));
      return out;
    }
  };
  TK.register("random-color-generator", function (root) {
    var wrap = TK.el('<div><div class="btn-row"><button type="button" class="btn primary gen">Generate a fresh palette</button></div><div class="pal"></div></div>');
    root.appendChild(wrap);
    var pal = wrap.querySelector(".pal");
    function draw() {
      var colors = COLOR.palette(5);
      pal.innerHTML = colors.map(function (c) {
        return '<div class="file-row"><span style="display:inline-block;width:22px;height:22px;border:1px solid #888;background:' + c.hex + '"></span><span><strong>' + c.hex + "</strong> · " + c.rgbString + " · " + c.hslString + "</span></div>";
      }).join("");
    }
    wrap.querySelector(".gen").addEventListener("click", draw);
    draw();
  }, COLOR);

  // ── 19. Random Name Generator ─────────────────────────────
  var NAMES = {
    female: ["Aanya", "Priya", "Meera", "Sofia", "Emma", "Yuki", "Fatima", "Olivia", "Ananya", "Grace", "Lila", "Nora", "Isha", "Maya", "Zara", "Elena"],
    male: ["Arjun", "Rohan", "Kiran", "Liam", "Noah", "Kenji", "Omar", "Lucas", "Vihaan", "Ethan", "Aditya", "Mateo", "Ravi", "Felix", "Kabir", "Hugo"],
    last: ["Sharma", "Patel", "Rao", "Khan", "Iyer", "Smith", "Garcia", "Tanaka", "Novak", "Silva", "Kaur", "Mensah", "Larsen", "Dubey", "Costa", "Nair"]
  };
  var NAMEGEN = function (count, style, rng) {
    var rand = typeof rng === "function" ? rng : Math.random;
    var pool = style === "female" ? NAMES.female : style === "male" ? NAMES.male : NAMES.female.concat(NAMES.male);
    var n = Math.max(1, Math.min(100, Math.floor(count) || 1)), out = [];
    for (var i = 0; i < n; i++) {
      out.push(pool[Math.floor(rand() * pool.length)] + " " + NAMES.last[Math.floor(rand() * NAMES.last.length)]);
    }
    return out;
  };
  NAMEGEN.lists = NAMES;
  TK.register("random-name-generator", function (root) {
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>How many names</span><input type="number" class="n" value="8" min="1" max="100"></label>' +
      '<label class="fld"><span>Style</span><select class="style"><option value="any">Any</option><option value="female">Typically female first names</option><option value="male">Typically male first names</option></select></label></div>' +
      '<div class="btn-row"><button type="button" class="btn primary gen">Generate names</button></div>' +
      '<label class="fld"><span>Names</span><textarea class="out" rows="9" readonly></textarea></label>' +
      '<p class="muted">Fictional names for mock data, characters and placeholders — any resemblance to a real person is coincidence.</p></div>');
    root.appendChild(wrap);
    function draw() {
      wrap.querySelector(".out").value = NAMEGEN(parseInt(wrap.querySelector(".n").value, 10) || 8, wrap.querySelector(".style").value).join("\n");
    }
    wrap.querySelector(".gen").addEventListener("click", draw);
    draw();
  }, NAMEGEN);

  // ── 20. Random Picker ─────────────────────────────────────
  var PICK = {
    makeRng: seededRng,
    shuffle: function (items, rng) {
      var rand = typeof rng === "function" ? rng : Math.random;
      var arr = items.slice();
      for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
      return arr;
    },
    pick: function (items, count, rng) {
      if (!items || !items.length) throw new Error("Add at least one item to pick from.");
      return PICK.shuffle(items, rng).slice(0, Math.max(1, Math.min(items.length, count || 1)));
    }
  };
  TK.register("random-picker", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Choices (one per line)</span><textarea class="in" rows="7">Pizza\nSushi\nBiryani\nTacos\nPasta</textarea></label>' +
      '<div class="calc-fields"><label class="fld"><span>How many to pick</span><input type="number" class="n" value="1" min="1"></label></div>' +
      '<div class="btn-row"><button type="button" class="btn primary pick">Pick for me</button><button type="button" class="btn ghost shuf">Shuffle the list</button></div>' +
      '<div class="calc-result res"></div></div>');
    root.appendChild(wrap);
    var res = wrap.querySelector(".res");
    function items() { return wrap.querySelector(".in").value.split("\n").map(function (s) { return s.trim(); }).filter(function (s) { return s; }); }
    wrap.querySelector(".pick").addEventListener("click", function () {
      try { res.innerHTML = "<p class='big'>Picked: <strong>" + esc(PICK.pick(items(), parseInt(wrap.querySelector(".n").value, 10) || 1).join(", ")) + "</strong></p>"; }
      catch (e) { res.innerHTML = '<p class="err">⚠ ' + esc(e.message) + "</p>"; }
    });
    wrap.querySelector(".shuf").addEventListener("click", function () {
      wrap.querySelector(".in").value = PICK.shuffle(items()).join("\n");
      res.innerHTML = "<p>List shuffled.</p>";
    });
  }, PICK);

  // ── 21. Viewport Unit Calculator ──────────────────────────
  var VIEWPORT = function (px, vw, vh) {
    if (!(vw > 0) || !(vh > 0)) throw new Error("Viewport width and height must be above zero.");
    return { vw: px / vw * 100, vh: px / vh * 100, vmin: px / Math.min(vw, vh) * 100, vmax: px / Math.max(vw, vh) * 100 };
  };
  VIEWPORT.toPx = function (value, unit, vw, vh) {
    var base = unit === "vw" ? vw : unit === "vh" ? vh : unit === "vmin" ? Math.min(vw, vh) : Math.max(vw, vh);
    return value * base / 100;
  };
  TK.register("viewport-unit-calculator", function (root) {
    TK.calcTool(root, [
      { id: "px", label: "Size in pixels", def: 100, min: 0 },
      { id: "w", label: "Viewport width (px)", def: 1440, min: 0 },
      { id: "h", label: "Viewport height (px)", def: 900, min: 0 }
    ], function (v) {
      var r = VIEWPORT(v.px, v.w, v.h);
      function f(x) { return Math.round(x * 1000) / 1000; }
      return "<p class='big'>" + v.px + "px = <strong>" + f(r.vw) + "vw</strong> · " + f(r.vh) + "vh</p>" +
        statGrid([["vw", f(r.vw)], ["vh", f(r.vh)], ["vmin", f(r.vmin)], ["vmax", f(r.vmax)], ["Reverse check: 5vw in px", f(VIEWPORT.toPx(5, "vw", v.w, v.h))]]);
    });
  }, VIEWPORT);

  // ── 22. 8px Grid Calculator ───────────────────────────────
  var GRID8 = {
    snap: function (value, mode) {
      var q = value / 8;
      var n = mode === "floor" ? Math.floor(q) : mode === "ceil" ? Math.ceil(q) : Math.round(q);
      return n * 8;
    },
    scale: function (steps) {
      var out = [];
      for (var i = 0; i <= (steps || 12); i++) out.push(i * 8);
      return out;
    }
  };
  TK.register("grid-8px-calculator", function (root) {
    TK.calcTool(root, [
      { id: "v", label: "Value to snap (px)", def: 37, min: 0 },
      { id: "mode", label: "Rounding", type: "select", def: "nearest", options: [{ v: "nearest", t: "Nearest" }, { v: "floor", t: "Down (floor)" }, { v: "ceil", t: "Up (ceil)" }] }
    ], function (v) {
      var snapped = GRID8.snap(v.v, v.mode);
      var table = GRID8.scale(12).map(function (s) { return "<tr><td>" + (s / 8) + "×</td><td>" + s + "px</td><td>" + (s / 16) + "rem</td></tr>"; }).join("");
      return "<p class='big'>" + v.v + "px snaps to <strong>" + snapped + "px</strong> (off by " + (snapped - v.v) + "px)</p>" +
        '<table class="tbl"><thead><tr><th>Step</th><th>Pixels</th><th>rem (16px base)</th></tr></thead><tbody>' + table + "</tbody></table>";
    });
  }, GRID8);

  // ── 23. Golden Ratio Calculator ───────────────────────────
  var PHI = (1 + Math.sqrt(5)) / 2;
  var GOLDEN = function (base) {
    if (!(base > 0)) throw new Error("Enter a base value above zero.");
    return { phi: PHI, base: base, larger: base * PHI, smaller: base / PHI, largerSq: base * PHI * PHI, double: base * 2 * PHI, percentLarger: 61.8, percentSmaller: 38.2 };
  };
  TK.register("golden-ratio-calculator", function (root) {
    TK.calcTool(root, [
      { id: "base", label: "Base value (e.g. font size, width)", def: 100, min: 0 }
    ], function (v) {
      var r = GOLDEN(v.base);
      function f(x) { return Math.round(x * 100) / 100; }
      return "<p class='big'>φ = " + r.phi.toFixed(6) + " · " + v.base + " pairs with <strong>" + f(r.larger) + "</strong> and <strong>" + f(r.smaller) + "</strong></p>" +
        statGrid([["Base × φ", f(r.larger)], ["Base ÷ φ", f(r.smaller)], ["Base × φ²", f(r.largerSq)], ["Split of the pair", f(r.smaller) + " + " + f(r.larger)], ["Share of larger", "61.8%"], ["Share of smaller", "38.2%"]]);
    });
  }, GOLDEN);

  // ── 24. Pomodoro Timer ────────────────────────────────────
  var POMO = {
    format: function (sec) { sec = Math.max(0, Math.ceil(sec)); return pad(Math.floor(sec / 60)) + ":" + pad(sec % 60); },
    nextPhase: function (phase, completedWorkSessions) {
      if (phase === "work") return completedWorkSessions % 4 === 0 ? "longBreak" : "shortBreak";
      return "work";
    },
    durations: { work: 25 * 60, shortBreak: 5 * 60, longBreak: 15 * 60 }
  };
  TK.register("pomodoro-timer", function (root) {
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>Focus (minutes)</span><input type="number" class="work" value="25" min="1"></label>' +
      '<label class="fld"><span>Short break (minutes)</span><input type="number" class="short" value="5" min="1"></label>' +
      '<label class="fld"><span>Long break (minutes)</span><input type="number" class="long" value="15" min="1"></label></div>' +
      '<p class="big disp" style="font-size:2.4rem;text-align:center">25:00</p>' +
      '<p class="muted phase" style="text-align:center">Ready to focus</p>' +
      '<div class="btn-row" style="justify-content:center"><button type="button" class="btn primary start">Start</button>' +
      '<button type="button" class="btn ghost pause">Pause</button><button type="button" class="btn ghost reset">Reset</button></div></div>');
    root.appendChild(wrap);
    var disp = wrap.querySelector(".disp"), phaseEl = wrap.querySelector(".phase");
    var phase = "work", remaining = POMO.durations.work, completed = 0, timer = null;
    function mins(cls, fallback) { return Math.max(1, parseInt(wrap.querySelector(cls).value, 10) || fallback); }
    function durFor(p) { return p === "work" ? mins(".work", 25) * 60 : p === "shortBreak" ? mins(".short", 5) * 60 : mins(".long", 15) * 60; }
    function label(p) { return p === "work" ? "Focus time" : p === "shortBreak" ? "Short break" : "Long break"; }
    function render() { disp.textContent = POMO.format(remaining); phaseEl.textContent = label(phase) + " · " + completed + " focus session(s) completed"; }
    function beep() {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        var ctx = new AC(), osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination); osc.frequency.value = 880;
        gain.gain.value = 0.08; osc.start(); osc.stop(ctx.currentTime + 0.35);
      } catch (e) {}
    }
    function tick() {
      remaining--;
      if (remaining <= 0) {
        beep();
        if (phase === "work") completed++;
        phase = POMO.nextPhase(phase, completed);
        remaining = durFor(phase);
        TK.toast(label(phase) + " started");
      }
      render();
    }
    wrap.querySelector(".start").addEventListener("click", function () { if (!timer) timer = setInterval(tick, 1000); });
    wrap.querySelector(".pause").addEventListener("click", function () { if (timer) { clearInterval(timer); timer = null; } });
    wrap.querySelector(".reset").addEventListener("click", function () {
      if (timer) { clearInterval(timer); timer = null; }
      phase = "work"; completed = 0; remaining = durFor("work"); render();
    });
    render();
  }, POMO);

  // ══ FILE TOOLS ════════════════════════════════════════════

  // ── 25. File Type Detector (magic bytes) ──────────────────
  var SIGNATURES = [
    { type: "PNG image", mime: "image/png", ext: "png", bytes: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] },
    { type: "JPEG image", mime: "image/jpeg", ext: "jpg", bytes: [0xFF, 0xD8, 0xFF] },
    { type: "GIF image", mime: "image/gif", ext: "gif", bytes: [0x47, 0x49, 0x46, 0x38] },
    { type: "PDF document", mime: "application/pdf", ext: "pdf", bytes: [0x25, 0x50, 0x44, 0x46] },
    { type: "ZIP archive", mime: "application/zip", ext: "zip", bytes: [0x50, 0x4B, 0x03, 0x04] },
    { type: "gzip archive", mime: "application/gzip", ext: "gz", bytes: [0x1F, 0x8B] },
    { type: "MP3 audio (ID3 tag)", mime: "audio/mpeg", ext: "mp3", bytes: [0x49, 0x44, 0x33] },
    { type: "MP3 audio (frame sync)", mime: "audio/mpeg", ext: "mp3", bytes: [0xFF, 0xFB] },
    { type: "WAV audio", mime: "audio/wav", ext: "wav", riff: "WAVE" },
    { type: "WebP image", mime: "image/webp", ext: "webp", riff: "WEBP" },
    { type: "MP4 video", mime: "video/mp4", ext: "mp4", ftyp: true },
    { type: "7-Zip archive", mime: "application/x-7z-compressed", ext: "7z", bytes: [0x37, 0x7A, 0xBC, 0xAF, 0x27, 0x1C] },
    { type: "RAR archive", mime: "application/vnd.rar", ext: "rar", bytes: [0x52, 0x61, 0x72, 0x21, 0x1A, 0x07] },
    { type: "SQLite database", mime: "application/vnd.sqlite3", ext: "db", bytes: [0x53, 0x51, 0x4C, 0x69, 0x74, 0x65] },
    { type: "Windows executable", mime: "application/vnd.microsoft.portable-executable", ext: "exe", bytes: [0x4D, 0x5A] },
    { type: "BMP image", mime: "image/bmp", ext: "bmp", bytes: [0x42, 0x4D] },
    { type: "TIFF image", mime: "image/tiff", ext: "tif", bytes: [0x49, 0x49, 0x2A, 0x00] },
    { type: "XML / text markup", mime: "application/xml", ext: "xml", bytes: [0x3C, 0x3F, 0x78, 0x6D, 0x6C] }
  ];
  function extOf(name) { var m = /\.([A-Za-z0-9]+)$/.exec(String(name || "")); return m ? m[1].toLowerCase() : ""; }
  var DETECT = {
    detect: function (bytes, filename) {
      var b = bytes || [];
      function ascii(from, len) { var s = ""; for (var i = from; i < from + len && i < b.length; i++) s += String.fromCharCode(b[i]); return s; }
      var found = null;
      for (var i = 0; i < SIGNATURES.length && !found; i++) {
        var sig = SIGNATURES[i];
        if (sig.bytes) {
          var ok = b.length >= sig.bytes.length;
          for (var j = 0; j < sig.bytes.length && ok; j++) if (b[j] !== sig.bytes[j]) ok = false;
          if (ok) found = sig;
        } else if (sig.riff) {
          if (ascii(0, 4) === "RIFF" && ascii(8, 4) === sig.riff) found = sig;
        } else if (sig.ftyp) {
          if (ascii(4, 4) === "ftyp") found = sig;
        }
      }
      var ext = extOf(filename);
      if (!found) return { type: "Unknown", mime: "", extension: ext, detectedExt: "", match: null, note: "No known signature in the first bytes — this may be a plain-text or uncommon format." };
      var aliases = { jpg: ["jpg", "jpeg"], tif: ["tif", "tiff"], db: ["db", "sqlite", "sqlite3"] };
      var accepted = aliases[found.ext] || [found.ext];
      var match = ext ? accepted.indexOf(ext) >= 0 : null;
      return { type: found.type, mime: found.mime, extension: ext, detectedExt: found.ext, match: match, note: match === false ? "Warning: the file extension (." + ext + ") does not match the actual content (" + found.type + "). The content wins — the file may have been renamed." : "The opening bytes match the " + found.type + " signature." };
    },
    signatures: SIGNATURES
  };
  TK.register("file-type-detector", function (root) {
    var out = TK.el('<div class="tool-out"></div>');
    var dz = TK.dropzone({ multiple: false, label: "Drop any file — its real type is read from its first bytes, not its name", onFiles: function (files) {
      var f = files[0];
      var reader = new FileReader();
      reader.onload = function () {
        var bytes = new Uint8Array(reader.result || new ArrayBuffer(0));
        var r = DETECT.detect(bytes, f.name);
        out.innerHTML = statGrid([["File", f.name], ["Detected type", r.type], ["MIME type", r.mime || "—"], ["Extension", r.extension ? "." + r.extension : "—"], ["Extension matches content?", r.match === null ? "No extension to check" : r.match ? "Yes ✓" : "No ✗"]]) + "<p>" + esc(r.note) + "</p>";
      };
      reader.onerror = function () { out.innerHTML = '<p class="err">⚠ That file could not be read.</p>'; };
      reader.readAsArrayBuffer(f.slice(0, 64));
    } });
    root.appendChild(dz); root.appendChild(out);
  }, DETECT);

  // ── 26. File Size Analyzer ────────────────────────────────
  var SIZEAN = function (files) {
    if (!files || !files.length) throw new Error("Add at least one file.");
    var total = 0, byType = {}, largest = null, smallest = null;
    files.forEach(function (f) {
      total += f.size;
      var ext = extOf(f.name) || "(no extension)";
      if (!byType[ext]) byType[ext] = { count: 0, size: 0 };
      byType[ext].count++; byType[ext].size += f.size;
      if (!largest || f.size > largest.size) largest = f;
      if (!smallest || f.size < smallest.size) smallest = f;
    });
    return { count: files.length, total: total, average: total / files.length, byType: byType, largest: largest, smallest: smallest };
  };
  TK.register("file-size-analyzer", function (root) {
    var out = TK.el('<div class="tool-out"></div>');
    var dz = TK.dropzone({ multiple: true, label: "Drop a batch of files to total and break down their sizes", onFiles: function (files) {
      var meta = files.map(function (f) { return { name: f.name, size: f.size }; });
      var r = SIZEAN(meta);
      var rows = Object.keys(r.byType).sort(function (a, b) { return r.byType[b].size - r.byType[a].size; }).map(function (ext) {
        var t = r.byType[ext];
        return "<tr><td>." + esc(ext) + "</td><td>" + t.count + "</td><td>" + TK.fmtBytes(t.size) + "</td><td>" + (r.total ? Math.round(t.size / r.total * 1000) / 10 : 0) + "%</td></tr>";
      }).join("");
      out.innerHTML = statGrid([["Files", r.count], ["Total size", TK.fmtBytes(r.total)], ["Average", TK.fmtBytes(Math.round(r.average))], ["Largest", r.largest.name + " (" + TK.fmtBytes(r.largest.size) + ")"], ["Smallest", r.smallest.name + " (" + TK.fmtBytes(r.smallest.size) + ")"]]) +
        '<table class="tbl"><thead><tr><th>Type</th><th>Files</th><th>Size</th><th>Share</th></tr></thead><tbody>' + rows + "</tbody></table>";
    } });
    root.appendChild(dz); root.appendChild(out);
  }, SIZEAN);

  // ── 27. Batch Rename ──────────────────────────────────────
  var RENAME = {
    applyPattern: function (filename, pattern, index, dateStr) {
      var ext = extOf(filename);
      var base = ext ? filename.slice(0, filename.length - ext.length - 1) : filename;
      var d = dateStr || new Date().toISOString().slice(0, 10);
      var out = String(pattern || "{name}{ext}").replace(/\{n(?::0*(\d+))?\}/g, function (m, w) { return pad(index, w ? Number(w) : 1); })
        .replace(/\{name\}/g, base).replace(/\{ext\}/g, ext ? "." + ext : "").replace(/\{date\}/g, d);
      return out;
    },
    buildMap: function (names, pattern, start, dateStr) {
      var s = start == null ? 1 : start;
      return names.map(function (name, i) { return { from: name, to: RENAME.applyPattern(name, pattern, s + i, dateStr) }; });
    }
  };
  TK.register("batch-rename", function (root) {
    var files = [];
    var dz = TK.dropzone({ multiple: true, label: "Drop the files to rename", onFiles: function (f) { files = files.concat(f); render(); } });
    root.appendChild(dz);
    var ctl = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>Pattern — tokens: {n} counter, {n:3} zero-padded counter, {name} original name, {ext} extension, {date} today</span><input type="text" class="pat" value="photo-{n:3}{ext}"></label>' +
      '<label class="fld"><span>Counter starts at</span><input type="number" class="start" value="1"></label></div>' +
      '<div class="btn-row"><button type="button" class="btn primary zip">Download renamed copies as ZIP</button><button type="button" class="btn ghost clear">Clear list</button></div>' +
      '<div class="map"></div></div>');
    root.appendChild(ctl);
    var mapEl = ctl.querySelector(".map");
    function render() {
      var map = RENAME.buildMap(files.map(function (f) { return f.name; }), ctl.querySelector(".pat").value, parseInt(ctl.querySelector(".start").value, 10) || 1);
      mapEl.innerHTML = map.map(function (m) { return '<div class="file-row"><span>' + esc(m.from) + '</span><span>→ ' + esc(m.to) + "</span></div>"; }).join("") || '<p class="muted">No files yet.</p>';
    }
    ctl.querySelector(".pat").addEventListener("input", render);
    ctl.querySelector(".start").addEventListener("input", render);
    ctl.querySelector(".clear").addEventListener("click", function () { files = []; render(); });
    ctl.querySelector(".zip").addEventListener("click", function () {
      if (!files.length) { TK.toast("Add some files first"); return; }
      if (typeof JSZip === "undefined") { TK.toast("The ZIP library did not load"); return; }
      var map = RENAME.buildMap(files.map(function (f) { return f.name; }), ctl.querySelector(".pat").value, parseInt(ctl.querySelector(".start").value, 10) || 1);
      var zip = new JSZip(), used = {};
      files.forEach(function (f, i) {
        var name = map[i].to;
        if (used[name]) name = name + " (" + i + ")";
        used[name] = 1;
        zip.file(name, f);
      });
      zip.generateAsync({ type: "blob" }).then(function (blob) { TK.download(blob, "renamed-files.zip"); TK.toast("Renamed copies downloaded"); });
    });
    render();
  }, RENAME);

  // ── 28. Folder Overview ───────────────────────────────────
  var FOLDER = function (entries) {
    if (!entries || !entries.length) throw new Error("Choose a folder first.");
    var total = 0, byExt = {}, folders = {}, deepest = "", maxDepth = 0;
    entries.forEach(function (e) {
      total += e.size || 0;
      var ext = extOf(e.path) || "(no extension)";
      if (!byExt[ext]) byExt[ext] = { count: 0, size: 0 };
      byExt[ext].count++; byExt[ext].size += e.size || 0;
      var parts = String(e.path).split("/");
      if (parts.length - 1 > maxDepth) { maxDepth = parts.length - 1; deepest = e.path; }
      for (var i = 1; i < parts.length; i++) folders[parts.slice(0, i).join("/")] = 1;
    });
    return { count: entries.length, total: total, byExt: byExt, folderCount: Object.keys(folders).length, deepest: deepest, maxDepth: maxDepth };
  };
  TK.register("folder-overview", function (root) {
    var wrap = TK.el('<div><div class="dropzone" tabindex="0" role="button"><div class="dz-icon">📥</div><div class="dz-label">Click to choose a whole folder</div><div class="dz-sub">Only names and sizes are read locally — file contents never leave this tab.</div><input type="file" hidden webkitdirectory></div><div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var input = wrap.querySelector("input"), out = wrap.querySelector(".tool-out"), dzEl = wrap.querySelector(".dropzone");
    dzEl.addEventListener("click", function () { input.click(); });
    input.addEventListener("change", function () {
      if (!input.files.length) return;
      var entries = Array.prototype.map.call(input.files, function (f) { return { path: f.webkitRelativePath || f.name, size: f.size }; });
      var r = FOLDER(entries);
      var rows = Object.keys(r.byExt).sort(function (a, b) { return r.byExt[b].count - r.byExt[a].count; }).slice(0, 15).map(function (ext) {
        return "<tr><td>." + esc(ext) + "</td><td>" + r.byExt[ext].count + "</td><td>" + TK.fmtBytes(r.byExt[ext].size) + "</td></tr>";
      }).join("");
      out.innerHTML = statGrid([["Files", r.count], ["Folders", r.folderCount], ["Total size", TK.fmtBytes(r.total)], ["Deepest nesting", r.maxDepth + " levels"], ["Deepest path", r.deepest]]) +
        '<table class="tbl"><thead><tr><th>Type</th><th>Files</th><th>Size</th></tr></thead><tbody>' + rows + "</tbody></table>";
      input.value = "";
    });
  }, FOLDER);

  // ── 29. Archive Browser ───────────────────────────────────
  var ARCHIVE = {
    filterEntries: function (entries, query) {
      var q = String(query || "").toLowerCase();
      return entries.filter(function (e) { return !q || e.name.toLowerCase().indexOf(q) >= 0; });
    },
    summarize: function (entries) {
      var files = entries.filter(function (e) { return !e.dir; });
      var total = files.reduce(function (a, e) { return a + (e.size || 0); }, 0);
      return { files: files.length, folders: entries.length - files.length, totalSize: total };
    }
  };
  TK.register("archive-browser", function (root) {
    var out = TK.el('<div class="tool-out"></div>');
    var searchWrap = TK.el('<div hidden><label class="fld"><span>Search inside this archive</span><input type="text" class="q" placeholder="Type part of a file name…"></label><div class="summary"></div><div class="entries"></div></div>');
    var zipRef = null, allEntries = [];
    function renderList() {
      var listEl = searchWrap.querySelector(".entries");
      var shown = ARCHIVE.filterEntries(allEntries, searchWrap.querySelector(".q").value);
      listEl.innerHTML = "";
      if (!shown.length) { listEl.innerHTML = '<p class="muted">No entries match.</p>'; return; }
      shown.forEach(function (e) {
        var row = TK.el('<div class="file-row"><span>' + esc(e.name) + '</span><span class="muted">' + (e.dir ? "folder" : TK.fmtBytes(e.size)) + '</span></div>');
        if (!e.dir) {
          var btns = TK.el('<span><button type="button" class="btn ghost prev">Preview</button> <button type="button" class="btn ghost dl">Extract</button></span>');
          btns.querySelector(".dl").addEventListener("click", function () {
            zipRef.files[e.name].async("blob").then(function (blob) { TK.download(blob, e.name.split("/").pop()); });
          });
          btns.querySelector(".prev").addEventListener("click", function () {
            var entry = zipRef.files[e.name];
            if (e.size > 512 * 1024) { TK.toast("Preview is limited to entries under 512 KB — extract it instead"); return; }
            entry.async("text").then(function (text) {
              var pre = TK.el('<pre style="white-space:pre-wrap;max-height:300px;overflow:auto"></pre>');
              pre.textContent = text.slice(0, 20000);
              listEl.appendChild(pre);
            }).catch(function () { TK.toast("That entry is binary — extract it to view it"); });
          });
          row.appendChild(btns);
        }
        listEl.appendChild(row);
      });
    }
    var dz = TK.dropzone({ accept: ".zip", multiple: false, label: "Drop a ZIP archive to browse, search and extract from it", onFiles: function (files) {
      if (typeof JSZip === "undefined") { out.innerHTML = '<p class="err">The ZIP library did not load, so archives cannot be opened here.</p>'; return; }
      out.innerHTML = "<p>Reading archive…</p>";
      JSZip.loadAsync(files[0]).then(function (zip) {
        zipRef = zip;
        allEntries = Object.keys(zip.files).map(function (n) {
          var f = zip.files[n];
          return { name: n, dir: !!f.dir, size: f._data && typeof f._data.uncompressedSize === "number" ? f._data.uncompressedSize : 0 };
        });
        var s = ARCHIVE.summarize(allEntries);
        searchWrap.hidden = false;
        searchWrap.querySelector(".summary").innerHTML = statGrid([["Files", s.files], ["Folders", s.folders], ["Uncompressed total", TK.fmtBytes(s.totalSize)], ["Archive file", files[0].name]]);
        out.innerHTML = "";
        renderList();
      }).catch(function (e) { out.innerHTML = '<p class="err">⚠ ' + esc(e.message) + "</p>"; });
    } });
    root.appendChild(dz); root.appendChild(searchWrap); root.appendChild(out);
    searchWrap.querySelector(".q").addEventListener("input", renderList);
  }, ARCHIVE);

  // ── 30. Hex Viewer ────────────────────────────────────────
  var HEX = {
    bytesPerRow: 16,
    dump: function (bytes, offset, rows) {
      var b = bytes || [], start = offset || 0, per = HEX.bytesPerRow, totalRows = rows || 32;
      var lines = [];
      for (var r = 0; r < totalRows; r++) {
        var off = start + r * per;
        if (off >= b.length) break;
        var hexParts = [], ascii = "";
        for (var i = 0; i < per; i++) {
          var idx = off + i;
          if (idx < b.length) { hexParts.push(pad(b[idx].toString(16))); ascii += b[idx] >= 32 && b[idx] < 127 ? String.fromCharCode(b[idx]) : "."; }
          else { hexParts.push("  "); }
        }
        lines.push(pad(off.toString(16), 8) + "  " + hexParts.slice(0, 8).join(" ") + "  " + hexParts.slice(8).join(" ") + "  |" + ascii + "|");
      }
      return lines.join("\n");
    },
    pageCount: function (totalBytes, rowsPerPage) { return Math.max(1, Math.ceil((totalBytes || 0) / (HEX.bytesPerRow * (rowsPerPage || 32)))); }
  };
  TK.register("hex-viewer", function (root) {
    var bytes = null, page = 0, rowsPerPage = 32;
    var out = TK.el('<div><div class="btn-row pager" hidden><button type="button" class="btn ghost prev">← Previous page</button><span class="pg muted"></span><button type="button" class="btn ghost next">Next page →</button></div><pre class="dump" style="overflow:auto"></pre></div>');
    var dz = TK.dropzone({ multiple: false, label: "Drop any file to inspect its raw bytes", onFiles: function (files) {
      var reader = new FileReader();
      reader.onload = function () { bytes = new Uint8Array(reader.result || new ArrayBuffer(0)); page = 0; render(); };
      reader.onerror = function () { TK.toast("That file could not be read"); };
      reader.readAsArrayBuffer(files[0]);
    } });
    root.appendChild(dz); root.appendChild(out);
    var dumpEl = out.querySelector(".dump"), pager = out.querySelector(".pager"), pg = out.querySelector(".pg");
    function render() {
      if (!bytes) { dumpEl.textContent = ""; pager.hidden = true; return; }
      var pages = HEX.pageCount(bytes.length, rowsPerPage);
      page = Math.max(0, Math.min(pages - 1, page));
      dumpEl.textContent = HEX.dump(bytes, page * HEX.bytesPerRow * rowsPerPage, rowsPerPage);
      pg.textContent = "Page " + (page + 1) + " of " + pages + " · " + bytes.length + " bytes";
      pager.hidden = false;
    }
    out.querySelector(".prev").addEventListener("click", function () { page--; render(); });
    out.querySelector(".next").addEventListener("click", function () { page++; render(); });
    render();
  }, HEX);
})();
