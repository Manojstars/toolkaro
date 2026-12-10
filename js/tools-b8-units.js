// ToolKaro Batch 8 — Science Lab, Cluster F: Units & scientific notation.
// All logic is pure and deterministic, exposed as the third argument to
// TK.register so tests can call it without driving the UI. Original code.
(function () {
  "use strict";

  /* ---------- helpers ---------- */
  function fmt(n) {
    if (typeof n !== "number" || !isFinite(n)) throw new Error("That calculation does not give a finite number.");
    var r = parseFloat(n.toFixed(6));
    return r === 0 ? 0 : r;
  }
  function num(v, label) {
    var n = Number(v);
    if (!isFinite(n)) throw new Error("Enter a number for " + label + ".");
    return n;
  }

  /* ================= shared string-digit helpers =================
     Scientific notation and significant figures work on digit STRINGS so
     values like 1.602176634e-19 or the carry in 999 -> 1000 never pick up
     binary floating-point artefacts. */

  // Parse a plain decimal string -> {neg, digits, pointPos} where digits is
  // the integer+fraction digits joined, and pointPos is how many of those
  // digits sit before the decimal point. Throws on malformed input.
  function parseDecimal(str, label) {
    var s = String(str == null ? "" : str).trim();
    if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) {
      throw new Error("Enter a plain decimal number for " + label + ", like 1234000 or 0.00056.");
    }
    var neg = s.charAt(0) === "-";
    if (neg) s = s.slice(1);
    var dot = s.indexOf(".");
    var intPart = dot === -1 ? s : s.slice(0, dot);
    var fracPart = dot === -1 ? "" : s.slice(dot + 1);
    if (intPart === "") intPart = "0";
    return { neg: neg, digits: intPart + fracPart, pointPos: intPart.length, hasPoint: dot !== -1 };
  }

  // Build a plain decimal string from significant digits S (first digit is
  // the most significant) and exponent e (the power of ten of that digit).
  function digitsToPlain(neg, S, e) {
    var out;
    if (e >= 0) {
      if (e + 1 >= S.length) out = S + new Array(e + 2 - S.length).join("0");
      else out = S.slice(0, e + 1) + "." + S.slice(e + 1);
    } else {
      out = "0." + new Array(-e).join("0") + S;
    }
    return (neg ? "-" : "") + out;
  }

  /* ================= 1. Scientific Notation Converter ================= */
  var SciNotation = {
    toScientific: function (str) {
      var p = parseDecimal(str, "the number");
      var i = 0;
      while (i < p.digits.length && p.digits.charAt(i) === "0") i++;
      if (i === p.digits.length) {
        return {
          mantissa: "0", exponent: 0, text: "0",
          steps: ["Every digit is 0, so the number is zero.", "Zero is written simply as 0 — it has no scientific-notation form."]
        };
      }
      var exponent = p.pointPos - i - 1;
      var sig = p.digits.slice(i).replace(/0+$/, "");
      if (sig === "") sig = "0";
      var mantissa = sig.charAt(0) + (sig.length > 1 ? "." + sig.slice(1) : "");
      if (p.neg) mantissa = "-" + mantissa;
      var text = exponent === 0 ? mantissa : mantissa + " × 10^" + exponent;
      var steps = [
        "Scientific notation writes a number as a × 10ⁿ, where a has exactly one digit before the decimal point.",
        "Move the decimal point so it sits just after the first non-zero digit (" + sig.charAt(0) + "): the digits become " + mantissa + ".",
        exponent === 0
          ? "The point did not need to move past any places, so n = 0 and 10⁰ = 1 — the number is just " + mantissa + "."
          : "The point moved " + Math.abs(exponent) + " place" + (Math.abs(exponent) === 1 ? "" : "s") + (exponent > 0 ? " to the left" : " to the right") + ", so n = " + exponent + ".",
        "Result: " + text + "."
      ];
      return { mantissa: mantissa, exponent: exponent, text: text, steps: steps };
    },

    toStandard: function (str) {
      var raw = String(str == null ? "" : str).trim();
      if (raw === "") throw new Error("Enter a number in scientific notation, like 1.234e6 or 1.234 × 10^6.");
      var t = raw.replace(/\s+/g, "").replace(/×/g, "x");
      var mantissaStr = null, exp = null, m;
      if ((m = t.match(/^(.+?)x10\^(-?\d+)$/)) || (m = t.match(/^(.+?)x10(-?\d+)$/))) {
        mantissaStr = m[1]; exp = parseInt(m[2], 10);
      } else if ((m = t.match(/^(.+?)[eE](-?\d+)$/))) {
        mantissaStr = m[1]; exp = parseInt(m[2], 10);
      } else if (/^-?(\d+(\.\d*)?|\.\d+)$/.test(t)) {
        mantissaStr = t; exp = 0;
      } else {
        throw new Error("That does not look like scientific notation — try a form like 1.234e6, 1.234 × 10^6 or 1.234x10^6.");
      }
      var p = parseDecimal(mantissaStr, "the mantissa");
      var i = 0;
      while (i < p.digits.length && p.digits.charAt(i) === "0") i++;
      if (i === p.digits.length) {
        return { standard: "0", steps: ["The mantissa is 0, so the value is 0 whatever the power of ten is."] };
      }
      var digits = p.digits.slice(i);
      // The first significant digit sits at pointPos - i in the mantissa;
      // multiplying by 10^exp moves the point exp places further.
      var newPoint = (p.pointPos - i) + exp;
      var standard;
      if (newPoint <= 0) {
        standard = "0." + new Array(-newPoint + 1).join("0") + digits;
      } else if (newPoint >= digits.length) {
        standard = digits + new Array(newPoint - digits.length + 1).join("0");
      } else {
        standard = digits.slice(0, newPoint) + "." + digits.slice(newPoint);
      }
      if (standard.indexOf(".") !== -1) standard = standard.replace(/0+$/, "").replace(/\.$/, "");
      if (p.neg) standard = "-" + standard;
      var steps = [
        "Take the mantissa digits " + digits + " and move the decimal point " + Math.abs(exp) + " place" + (Math.abs(exp) === 1 ? "" : "s") + (exp > 0 ? " to the right (multiplying by 10^" + exp + ")" : exp < 0 ? " to the left (multiplying by 10^" + exp + ")" : "") + ", filling any gaps with zeros.",
        "Written out in full: " + standard + "."
      ];
      if (exp === 0) steps = ["10⁰ = 1, so the value is just the mantissa written out: " + standard + "."];
      return { standard: standard, steps: steps };
    }
  };

  /* ================= 2. Significant Figures Counter ================= */
  function mantissaPart(s) {
    var t = String(s == null ? "" : s).trim().replace(/\s+/g, "");
    var cut = t.indexOf("×");
    if (cut === -1) cut = t.search(/x10/i);
    if (cut === -1) { var ei = t.search(/[eE]/); if (ei !== -1) cut = ei; }
    return cut === -1 ? t : t.slice(0, cut);
  }

  var SigFigs = {
    count: function (str) {
      var original = String(str == null ? "" : str).trim();
      if (original === "") throw new Error("Enter a number to count its significant figures.");
      var mant = mantissaPart(original);
      var p = parseDecimal(mant, "the number");
      var steps = ["Rules used: leading zeros are never significant; zeros between non-zero digits are significant; trailing zeros count only when the number shows a decimal point."];
      var i = 0;
      while (i < p.digits.length && p.digits.charAt(i) === "0") i++;
      if (i === p.digits.length) {
        steps.push("The number is zero, which is counted as having 1 significant figure by convention here.");
        return { sigFigs: 1, steps: steps };
      }
      var rem = p.digits.slice(i);
      var sigFigs;
      if (p.hasPoint) {
        sigFigs = rem.length;
        steps.push("Cross out the leading zeros — they are never significant. Everything from the first non-zero digit onwards counts, including trailing zeros, because the number shows a decimal point.");
      } else {
        var trimmed = rem.replace(/0+$/, "");
        sigFigs = trimmed.length;
        steps.push("Cross out the leading zeros — they are never significant. The number has no decimal point, so the trailing zeros are place-holders only and do not count.");
      }
      steps.push("That leaves " + sigFigs + " significant figure" + (sigFigs === 1 ? "" : "s") + " in " + original + ".");
      return { sigFigs: sigFigs, steps: steps };
    },

    roundTo: function (str, n) {
      n = Number(n);
      if (!isFinite(n) || n !== Math.floor(n) || n < 1 || n > 15) throw new Error("Choose a number of significant figures between 1 and 15.");
      var p = parseDecimal(str, "the number");
      var i = 0;
      while (i < p.digits.length && p.digits.charAt(i) === "0") i++;
      if (i === p.digits.length) {
        return { rounded: "0", steps: ["The number is zero, so it stays 0 at any number of significant figures."] };
      }
      var e = p.pointPos - i - 1; // power of ten of the first significant digit
      var S = p.digits.slice(i, i + n);
      while (S.length < n) S += "0";
      var steps = ["Keep the first " + n + " significant digit" + (n === 1 ? "" : "s") + ", starting from the first non-zero digit: " + S + "."];
      var nextDigit = i + n < p.digits.length ? p.digits.charAt(i + n) : null;
      if (nextDigit !== null && nextDigit >= "5") {
        // Round up with digit-string carry (this is what makes 999 -> 1000 work).
        var arr = S.split(""), k = arr.length - 1;
        while (k >= 0 && arr[k] === "9") { arr[k] = "0"; k--; }
        if (k < 0) { S = "1" + new Array(n).join("0"); e += 1; steps.push("The next digit is " + nextDigit + " (5 or more), so round up — the 9s all carry over and the value gains a place, becoming 1 followed by zeros."); }
        else { arr[k] = String(Number(arr[k]) + 1); S = arr.join(""); steps.push("The next digit is " + nextDigit + " (5 or more), so the last kept digit rounds up."); }
      } else if (nextDigit !== null) {
        steps.push("The next digit is " + nextDigit + " (less than 5), so the kept digits stay as they are.");
      } else {
        steps.push("There are no more digits, so zeros are added where needed to show exactly " + n + " significant figures.");
      }
      var rounded = digitsToPlain(p.neg, S, e);
      if (rounded.indexOf(".") === -1 && e >= n - 1 && /0$/.test(S) && n > 1) {
        steps.push("Note: written as " + rounded + " — without a decimal point the trailing zeros look like place-holders; the first " + n + " digits are the significant ones.");
      }
      steps.push("Rounded to " + n + " significant figures: " + rounded + ".");
      return { rounded: rounded, steps: steps };
    }
  };

  /* ================= 3. SI Prefix Converter ================= */
  var PREFIXES = [
    ["T", "tera", 12], ["G", "giga", 9], ["M", "mega", 6], ["k", "kilo", 3],
    ["h", "hecto", 2], ["da", "deca", 1], ["", "(base unit)", 0], ["d", "deci", -1],
    ["c", "centi", -2], ["m", "milli", -3], ["µ", "micro", -6], ["n", "nano", -9], ["p", "pico", -12]
  ];
  var PREFIX_MAP = {};
  PREFIXES.forEach(function (row) { PREFIX_MAP[row[0]] = { name: row[1], pow: row[2] }; });
  PREFIX_MAP["u"] = { name: "micro", pow: -6 };

  var SiPrefix = {
    convert: function (value, fromPrefix, toPrefix) {
      value = num(value, "the value");
      var from = PREFIX_MAP[fromPrefix];
      var to = PREFIX_MAP[toPrefix];
      if (!from) throw new Error("Unknown starting prefix \"" + fromPrefix + "\" — use a symbol like k, m or µ.");
      if (!to) throw new Error("Unknown target prefix \"" + toPrefix + "\" — use a symbol like k, m or µ.");
      var diff = from.pow - to.pow;
      var result = fmt(value * Math.pow(10, diff));
      var steps = [
        "Each prefix is a power of ten: " + (fromPrefix || "(none)") + " means ×10^" + from.pow + " and " + (toPrefix || "(none)") + " means ×10^" + to.pow + ".",
        "Going from " + from.name + " to " + to.name + " multiplies by 10^(" + from.pow + " − (" + to.pow + ")) = 10^" + diff + ".",
        fmt(value) + " × 10^" + diff + " = " + result + ".",
        "The unit itself does not change — only the prefix does."
      ];
      return { result: result, steps: steps };
    }
  };

  /* ================= 4. Density Calculator ================= */
  function densitySolve(obj) {
    obj = obj || {};
    var density = obj.density == null ? null : num(obj.density, "density");
    var mass = obj.mass == null ? null : num(obj.mass, "mass");
    var volume = obj.volume == null ? null : num(obj.volume, "volume");
    var nulls = [density, mass, volume].filter(function (v) { return v === null; }).length;
    if (nulls !== 1) throw new Error("Leave exactly one of density, mass and volume blank so it can be solved.");
    [["density", density], ["mass", mass], ["volume", volume]].forEach(function (pair) {
      if (pair[1] !== null && pair[1] <= 0) throw new Error("The " + pair[0] + " must be more than 0.");
    });
    var steps = ["Density is ρ = m ÷ V, with mass in grams (g), volume in cm³ and density in g/cm³."];
    if (density === null) {
      density = fmt(mass / volume);
      steps.push("ρ = m ÷ V = " + fmt(mass) + " g ÷ " + fmt(volume) + " cm³ = " + density + " g/cm³.");
    } else if (mass === null) {
      mass = fmt(density * volume);
      steps.push("Rearrange ρ = m ÷ V to m = ρ × V.");
      steps.push("m = " + fmt(density) + " g/cm³ × " + fmt(volume) + " cm³ = " + mass + " g.");
    } else {
      volume = fmt(mass / density);
      steps.push("Rearrange ρ = m ÷ V to V = m ÷ ρ.");
      steps.push("V = " + fmt(mass) + " g ÷ " + fmt(density) + " g/cm³ = " + volume + " cm³.");
    }
    steps.push("In SI units that density is " + density + " × 1000 = " + fmt(density * 1000) + " kg/m³.");
    return { density: density, mass: mass, volume: volume, steps: steps };
  }

  /* ================= 5. Temperature Conversion ================= */
  var ABS_ZERO_MSG = "That is below absolute zero (−273.15 °C) — the coldest possible temperature.";
  function temperatureConvert(value, from, to) {
    value = num(value, "the temperature");
    from = String(from == null ? "" : from).toUpperCase();
    to = String(to == null ? "" : to).toUpperCase();
    if (["C", "F", "K"].indexOf(from) === -1) throw new Error("Choose a starting scale: C, F or K.");
    if (["C", "F", "K"].indexOf(to) === -1) throw new Error("Choose a target scale: C, F or K.");
    if (from === "C" && value < -273.15) throw new Error(ABS_ZERO_MSG);
    if (from === "F" && value < -459.67) throw new Error(ABS_ZERO_MSG);
    if (from === "K" && value < 0) throw new Error(ABS_ZERO_MSG);
    var NAMES = { C: "°C", F: "°F", K: "K" };
    if (from === to) {
      return { result: fmt(value), steps: ["The starting and target scales are the same (" + NAMES[from] + "), so the temperature stays " + fmt(value) + " " + NAMES[from] + "."] };
    }
    var steps = [];
    var celsius;
    if (from === "C") { celsius = value; steps.push("Start with " + fmt(value) + " °C."); }
    else if (from === "F") { celsius = (value - 32) * 5 / 9; steps.push("Fahrenheit to Celsius: C = (F − 32) × 5/9 = (" + fmt(value) + " − 32) × 5/9 = " + fmt(celsius) + " °C."); }
    else { celsius = value - 273.15; steps.push("Kelvin to Celsius: C = K − 273.15 = " + fmt(value) + " − 273.15 = " + fmt(celsius) + " °C."); }
    var result;
    if (to === "C") result = celsius;
    else if (to === "F") { result = celsius * 9 / 5 + 32; steps.push("Celsius to Fahrenheit: F = C × 9/5 + 32 = " + fmt(celsius) + " × 9/5 + 32 = " + fmt(result) + " °F."); }
    else { result = celsius + 273.15; steps.push("Celsius to Kelvin: K = C + 273.15 = " + fmt(celsius) + " + 273.15 = " + fmt(result) + " K."); }
    result = fmt(result);
    steps.push("So " + fmt(value) + " " + NAMES[from] + " = " + result + " " + NAMES[to] + ".");
    return { result: result, steps: steps };
  }

  /* ================= 6. Energy Unit Converter ================= */
  var ENERGY_FACTORS = { J: 1, kJ: 1000, cal: 4.184, kcal: 4184, kWh: 3600000, eV: 1.602176634e-19 };
  var ENERGY_NAMES = { J: "joules", kJ: "kilojoules", cal: "calories", kcal: "kilocalories", kWh: "kilowatt-hours", eV: "electron-volts" };
  function energyConvert(value, from, to) {
    value = num(value, "the energy value");
    if (value < 0) throw new Error("Energy to convert cannot be negative here — enter 0 or more.");
    if (!Object.prototype.hasOwnProperty.call(ENERGY_FACTORS, from)) throw new Error("Unknown starting unit \"" + from + "\" — use J, kJ, cal, kcal, kWh or eV.");
    if (!Object.prototype.hasOwnProperty.call(ENERGY_FACTORS, to)) throw new Error("Unknown target unit \"" + to + "\" — use J, kJ, cal, kcal, kWh or eV.");
    var joules = value * ENERGY_FACTORS[from];
    var raw = joules / ENERGY_FACTORS[to];
    // Audit D10: intermediates must go through the same rounding as every
    // other tool — raw JS stringification leaked "418.40000000000003 J".
    // fmt() rounds to 6 decimal places, which would turn 1 eV in joules
    // (1.602176634e-19) into 0, so tiny values use 6 significant figures
    // instead; everything else goes through fmt().
    function fmtVal(n) {
      if (n === 0) return 0;
      if (Math.abs(n) >= 1e-6) return fmt(n);
      return parseFloat(n.toPrecision(6));
    }
    var result = fmtVal(raw);
    var steps = [
      "Convert to joules first: 1 " + from + " = " + ENERGY_FACTORS[from] + " J, so " + fmt(value) + " " + from + " = " + fmt(value) + " × " + ENERGY_FACTORS[from] + " = " + fmtVal(joules) + " J.",
      "Then convert joules to " + ENERGY_NAMES[to] + ": 1 " + to + " = " + ENERGY_FACTORS[to] + " J, so divide: " + fmtVal(joules) + " ÷ " + ENERGY_FACTORS[to] + " = " + result + " " + to + "."
    ];
    return { result: result, steps: steps };
  }

  /* ---------- render helpers (same pattern as tools-b7-algebra.js) ---------- */
  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(p[1]) + "</strong><span>" + TK.esc(p[0]) + "</span></div>";
    }).join("") + "</div>";
  }
  function errHtml(e) { return '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
  function working(steps) {
    return "<p><strong>Working</strong></p>" + steps.map(function (s) { return "<p>" + TK.esc(s) + "</p>"; }).join("");
  }
  function bind(wrap, update) {
    wrap.querySelectorAll("input,select,textarea").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }
  function val(wrap, cls) { return parseFloat(wrap.querySelector("." + cls).value); }
  function txt(wrap, cls) { return wrap.querySelector("." + cls).value; }
  function blankNum(wrap, cls) {
    var v = wrap.querySelector("." + cls).value.trim();
    return v === "" ? null : parseFloat(v);
  }

  /* ================= 1. Scientific Notation Converter ================= */
  TK.register("scientific-notation-converter", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Direction</span><select class="f-mode"><option value="toSci" selected>Ordinary number → scientific notation</option><option value="toStd">Scientific notation → ordinary number</option></select></label>' +
      '<label class="fld"><span>Number</span><input type="text" class="f-in" value="1234000"></label>' +
      '<p class="note">Scientific notation writes a number as a × 10ⁿ with one digit before the decimal point. 10⁰ = 1, so a number like 5.6 can stay as it is.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var mode = wrap.querySelector(".f-mode").value;
        if (mode === "toSci") {
          var r = SciNotation.toScientific(txt(wrap, "f-in"));
          out.innerHTML = statGrid([["Scientific notation", r.text], ["Mantissa (a)", r.mantissa], ["Exponent (n)", r.exponent]]) + working(r.steps);
        } else {
          var r2 = SciNotation.toStandard(txt(wrap, "f-in"));
          out.innerHTML = statGrid([["Ordinary number", r2.standard]]) + working(r2.steps);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelector(".f-mode").addEventListener("change", function () {
      wrap.querySelector(".f-in").value = wrap.querySelector(".f-mode").value === "toSci" ? "1234000" : "1.234e6";
    });
    bind(wrap, update);
  }, SciNotation);

  /* ================= 2. Significant Figures Counter ================= */
  TK.register("significant-figures-counter", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Mode</span><select class="f-mode"><option value="count" selected>Count significant figures</option><option value="round">Round to a set number of significant figures</option></select></label>' +
      '<label class="fld"><span>Number</span><input type="text" class="f-in" value="0.004560"></label>' +
      '<label class="fld"><span>Round to (significant figures, round mode only)</span><input type="number" class="f-n" value="3" step="1" min="1" max="15"></label>' +
      '<p class="note">Rules used here: leading zeros are never significant; zeros between non-zero digits are significant; trailing zeros ARE significant when the number shows a decimal point (1.200, 1200.); trailing zeros in a whole number with no decimal point are NOT counted (1200 → 2).</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        if (wrap.querySelector(".f-mode").value === "count") {
          var r = SigFigs.count(txt(wrap, "f-in"));
          out.innerHTML = statGrid([["Significant figures", r.sigFigs]]) + working(r.steps);
        } else {
          var r2 = SigFigs.roundTo(txt(wrap, "f-in"), val(wrap, "f-n"));
          out.innerHTML = statGrid([["Rounded", r2.rounded]]) + working(r2.steps);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, SigFigs);

  /* ================= 3. SI Prefix Converter ================= */
  TK.register("si-prefix-converter", function (root) {
    var opts = PREFIXES.map(function (row) {
      return '<option value="' + TK.esc(row[0]) + '">' + TK.esc((row[0] === "" ? "—" : row[0]) + " — " + row[1] + " (×10^" + row[2] + ")") + "</option>";
    }).join("");
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Value</span><input type="number" class="f-v" value="5" step="any"></label>' +
      '<label class="fld"><span>From prefix</span><select class="f-from">' + opts + '</select></label>' +
      '<label class="fld"><span>To prefix</span><select class="f-to">' + opts + '</select></label>' +
      '<p class="note">The unit itself (metre, gram, second…) does not change — only the prefix does. Micro can also be typed as "u" in the logic; here it is listed as µ.</p>' +
      '<div class="tool-out out"></div></div>');
    wrap.querySelector(".f-from").value = "k";
    wrap.querySelector(".f-to").value = "m";
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var from = wrap.querySelector(".f-from").value, to = wrap.querySelector(".f-to").value;
        var r = SiPrefix.convert(val(wrap, "f-v"), from, to);
        out.innerHTML = statGrid([["Result", r.result], ["In words", (val(wrap, "f-v") + " " + (from || "base")).trim() + " → " + r.result + " " + (to || "base")]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, SiPrefix);

  /* ================= 4. Density Calculator ================= */
  TK.register("density-calculator-science", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Density ρ (g/cm³) — leave blank to solve for it</span><input type="number" class="f-density" value="" step="any"></label>' +
      '<label class="fld"><span>Mass m (g)</span><input type="number" class="f-mass" value="100" step="any"></label>' +
      '<label class="fld"><span>Volume V (cm³)</span><input type="number" class="f-volume" value="20" step="any"></label>' +
      '<p class="note">Density of water = 1 g/cm³ = 1000 kg/m³ — anything less dense than water floats in it. Leave exactly one field blank and it is solved for you.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = densitySolve({ density: blankNum(wrap, "f-density"), mass: blankNum(wrap, "f-mass"), volume: blankNum(wrap, "f-volume") });
        out.innerHTML = statGrid([["Density", r.density + " g/cm³"], ["Mass", r.mass + " g"], ["Volume", r.volume + " cm³"], ["Density in kg/m³", fmt(r.density * 1000)]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, densitySolve);

  /* ================= 5. Temperature Conversion ================= */
  TK.register("temperature-conversion-science-lab", function (root) {
    var scaleOpts = '<option value="C">Celsius (°C)</option><option value="F">Fahrenheit (°F)</option><option value="K">Kelvin (K)</option>';
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Temperature</span><input type="number" class="f-v" value="100" step="any"></label>' +
      '<label class="fld"><span>From</span><select class="f-from">' + scaleOpts + '</select></label>' +
      '<label class="fld"><span>To</span><select class="f-to">' + scaleOpts + '</select></label>' +
      '<p class="note">Absolute zero is −273.15 °C = −459.67 °F = 0 K — the coldest possible temperature, where particles have their minimum energy. Nothing can be colder, so colder inputs are rejected.</p>' +
      '<div class="tool-out out"></div></div>');
    wrap.querySelector(".f-from").value = "C";
    wrap.querySelector(".f-to").value = "F";
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var from = wrap.querySelector(".f-from").value, to = wrap.querySelector(".f-to").value;
        var r = temperatureConvert(val(wrap, "f-v"), from, to);
        out.innerHTML = statGrid([["Result", r.result + " " + ({ C: "°C", F: "°F", K: "K" })[to]]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, temperatureConvert);

  /* ================= 6. Energy Unit Converter ================= */
  TK.register("energy-unit-converter-science", function (root) {
    var unitOpts = Object.keys(ENERGY_FACTORS).map(function (u) {
      return '<option value="' + u + '">' + u + " — " + ENERGY_NAMES[u] + "</option>";
    }).join("");
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Energy</span><input type="number" class="f-v" value="1" step="any" min="0"></label>' +
      '<label class="fld"><span>From</span><select class="f-from">' + unitOpts + '</select></label>' +
      '<label class="fld"><span>To</span><select class="f-to">' + unitOpts + '</select></label>' +
      '<p class="note">Exact factors to joules: 1 kJ = 1000 J · 1 cal = 4.184 J · 1 kcal = 4184 J · 1 kWh = 3.6 × 10⁶ J · 1 eV = 1.602176634 × 10⁻¹⁹ J.</p>' +
      '<div class="tool-out out"></div></div>');
    wrap.querySelector(".f-from").value = "kcal";
    wrap.querySelector(".f-to").value = "J";
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var from = wrap.querySelector(".f-from").value, to = wrap.querySelector(".f-to").value;
        var r = energyConvert(val(wrap, "f-v"), from, to);
        out.innerHTML = statGrid([["Result", r.result + " " + to]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, energyConvert);
})();
