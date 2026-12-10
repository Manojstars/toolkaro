// ToolKaro Batch 7 — Fractions, ratios & percentages (Maths Lab).
// All logic is pure and deterministic, exposed as the third argument to
// TK.register so tests can call it without driving the UI. Original code.
//
// Shared fraction rules for this whole file:
//   * denominators are never 0 (logic throws instead),
//   * every fraction result is reduced by the HCF,
//   * the sign lives on the numerator — denominators are always positive,
//   * every logic result carries `steps`: the step-by-step working.
(function () {
  "use strict";

  /* ---------- helpers ---------- */
  function fmt(n) {
    if (typeof n !== "number" || !isFinite(n)) throw new Error("That calculation did not produce a finite number.");
    return parseFloat(n.toFixed(6));
  }
  function round2(n) {
    if (typeof n !== "number" || !isFinite(n)) throw new Error("That calculation did not produce a finite number.");
    var r = Math.round(n * 100) / 100;
    return r === 0 ? 0 : r; // avoid -0
  }
  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b !== 0) { var t = a % b; a = b; b = t; }
    return a;
  }
  function lcm(a, b) {
    if (a === 0 || b === 0) return 0;
    return Math.abs(a * b) / gcd(a, b);
  }
  function intVal(v, label) {
    var n = Number(v);
    if (!isFinite(n) || Math.floor(n) !== n) throw new Error(label + " must be a whole number.");
    return n;
  }
  function numVal(v, label) {
    var n = Number(v);
    if (!isFinite(n)) throw new Error(label + " must be a number.");
    return n;
  }
  // Validate + reduce a fraction, sign on the numerator, denominator positive.
  function normFrac(num, den) {
    num = intVal(num, "The numerator");
    den = intVal(den, "The denominator");
    if (den === 0) throw new Error("The denominator cannot be 0 — you cannot divide by zero.");
    if (num === 0) return { num: 0, den: 1 };
    var g = gcd(num, den);
    var n = num / g, d = den / g;
    if (d < 0) { n = -n; d = -d; }
    return { num: n, den: d };
  }
  function fracText(f) { return f.num + "/" + f.den; }

  var F = {
    /* 1 — simplify(num, den) -> {num, den, hcf, decimal, steps} */
    simplify: function (num, den) {
      num = intVal(num, "The numerator");
      den = intVal(den, "The denominator");
      if (den === 0) throw new Error("The denominator cannot be 0 — you cannot divide by zero.");
      var hcf = gcd(num, den); // gcd(0, |den|) = |den|, as required
      var steps = [
        "Start with the fraction " + num + "/" + den + ".",
        "Find the highest common factor (HCF) of " + Math.abs(num) + " and " + Math.abs(den) + ": HCF = " + hcf + "."
      ];
      var out;
      if (num === 0) {
        out = { num: 0, den: 1 };
        steps.push("A numerator of 0 makes the whole fraction 0, written as 0/1.");
      } else {
        var n = num / hcf, d = den / hcf;
        steps.push("Divide top and bottom by the HCF: " + num + " ÷ " + hcf + " = " + n + " and " + den + " ÷ " + hcf + " = " + d + ".");
        if (d < 0) { n = -n; d = -d; steps.push("Move the minus sign to the top so the denominator stays positive: " + n + "/" + d + "."); }
        out = { num: n, den: d };
        steps.push("Simplest form: " + n + "/" + d + ".");
      }
      var decimal = fmt(num / den);
      steps.push("As a decimal: " + num + " ÷ " + den + " = " + decimal + ".");
      return { num: out.num, den: out.den, hcf: hcf, decimal: decimal, steps: steps };
    },

    /* 2 — add(n1, d1, n2, d2, op) -> {num, den, lcd, steps}, op is "+" or "-" */
    add: function (n1, d1, n2, d2, op) {
      if (op !== "+" && op !== "-") throw new Error("Choose + (add) or − (subtract).");
      var a = normFrac(n1, d1), b = normFrac(n2, d2);
      var lcd = lcm(a.den, b.den);
      var ma = lcd / a.den, mb = lcd / b.den;
      var na = a.num * ma, nb = b.num * mb;
      var raw = op === "+" ? na + nb : na - nb;
      var res = normFrac(raw, lcd);
      var steps = [
        "Write both fractions with the sign on top: " + fracText(a) + " " + op + " " + fracText(b) + ".",
        "Lowest common denominator (LCD) of " + a.den + " and " + b.den + " is " + lcd + ".",
        "Scale each fraction up to the LCD: " + fracText(a) + " = " + na + "/" + lcd + " and " + fracText(b) + " = " + nb + "/" + lcd + ".",
        (op === "+" ? "Add" : "Subtract") + " the numerators, keeping the denominator: " + na + " " + op + " " + nb + " = " + raw + ", giving " + raw + "/" + lcd + ".",
        "Reduce by the HCF to get the final answer: " + fracText(res) + "."
      ];
      return { num: res.num, den: res.den, lcd: lcd, steps: steps };
    },

    /* 3 — toDecimal(num, den) -> {decimalText, isRecurring, cycle, percentText, steps}
       The recurring cycle is found by long division, tracking remainders:
       the first time a remainder repeats, the digits since it first
       appeared form the repeating cycle. */
    toDecimal: function (num, den) {
      num = intVal(num, "The numerator");
      den = intVal(den, "The denominator");
      if (den === 0) throw new Error("The denominator cannot be 0 — you cannot divide by zero.");
      var steps = ["Divide " + num + " by " + den + " using long division, watching the remainders."];
      var sign = (num < 0) !== (den < 0) && num !== 0 ? "-" : "";
      var a = Math.abs(num), d = Math.abs(den);
      var whole = Math.floor(a / d), rem = a % d;
      var digits = [], seen = {}, cycleStart = -1;
      steps.push(a + " ÷ " + d + " = " + whole + " with remainder " + rem + ".");
      while (rem !== 0) {
        if (Object.prototype.hasOwnProperty.call(seen, rem)) { cycleStart = seen[rem]; break; }
        seen[rem] = digits.length;
        rem *= 10;
        var dig = Math.floor(rem / d);
        digits.push(String(dig));
        rem = rem % d;
        steps.push("Bring down a 0: the next digit is " + dig + ", leaving remainder " + rem + ".");
      }
      var isRecurring = cycleStart >= 0, cycle = "", decimalText;
      if (num === 0) {
        decimalText = "0";
        steps.push("The fraction is 0, so the decimal is exactly 0.");
      } else if (!isRecurring) {
        decimalText = sign + whole + (digits.length ? "." + digits.join("") : "");
        steps.push("The remainder reaches 0, so the decimal terminates: " + decimalText + ".");
      } else {
        cycle = digits.slice(cycleStart).join("");
        var before = digits.slice(0, cycleStart).join("");
        decimalText = sign + whole + "." + before + "(" + cycle + ")";
        steps.push("A remainder repeats, so the digit(s) " + cycle + " repeat forever: " + decimalText + " — the brackets show the recurring cycle.");
      }
      var pct = round2(num / den * 100);
      var percentText = String(pct) + "%";
      steps.push("As a percentage: " + num + " ÷ " + den + " × 100 = " + percentText + ".");
      return { decimalText: decimalText, isRecurring: isRecurring, cycle: cycle, percentText: percentText, steps: steps };
    },

    /* 4 — mixed numbers: {toMixed(num, den), toImproper(whole, num, den)}
       Sign convention: the sign lives on the whole part, so −7/3 is
       written −2⅓ (whole −2, fraction 1/3). */
    mixed: {
      toMixed: function (num, den) {
        var f = normFrac(num, den); // reduced first, sign on numerator, den > 0
        var sign = f.num < 0 ? -1 : 1;
        var a = Math.abs(f.num);
        var wholeAbs = Math.floor(a / f.den), rem = a - wholeAbs * f.den;
        var whole, outNum;
        if (wholeAbs > 0) { whole = sign * wholeAbs; outNum = rem; }
        else { whole = 0; outNum = sign * rem; } // proper fraction: sign stays with the fraction part so the value is kept
        var steps = [
          "Start with " + num + "/" + den + ", reduced to " + fracText(f) + ".",
          "Divide: " + a + " ÷ " + f.den + " = " + wholeAbs + " whole, with " + rem + " left over.",
          wholeAbs > 0
            ? "So " + fracText(f) + " = " + whole + " and " + rem + "/" + f.den + " — the sign sits on the whole part, so a negative whole part makes the whole mixed number negative."
            : "The fraction is smaller than 1, so the whole part is 0 and the mixed number is just " + outNum + "/" + f.den + "."
        ];
        return { whole: whole, num: outNum, den: f.den, steps: steps };
      },
      toImproper: function (whole, num, den) {
        whole = intVal(whole, "The whole part");
        num = intVal(num, "The numerator of the fraction part");
        den = intVal(den, "The denominator");
        if (den <= 0) throw new Error("The denominator must be more than 0.");
        if (num < 0 || num >= den) throw new Error("In a proper mixed number the fraction part must satisfy 0 ≤ numerator < denominator — " + num + "/" + den + " is not a proper fraction part.");
        var sign = whole < 0 ? -1 : 1;
        var rawNum = sign * (Math.abs(whole) * den + num);
        var res = normFrac(rawNum, den);
        var steps = [
          "Multiply the whole part by the denominator: " + Math.abs(whole) + " × " + den + " = " + (Math.abs(whole) * den) + ".",
          "Add the numerator: " + (Math.abs(whole) * den) + " + " + num + " = " + Math.abs(rawNum) + ", and put back the sign: " + rawNum + ".",
          "Write it over the same denominator: " + rawNum + "/" + den + (res.num !== rawNum || res.den !== den ? ", which reduces to " + fracText(res) + "." : ".")
        ];
        return { num: res.num, den: res.den, steps: steps };
      }
    },

    /* 5 — simplifyRatio(parts) -> {parts, hcf, steps}
       parts: array of ≥2 non-negative numbers, not all zero. Decimals are
       scaled to integers first (audit D4): 1.5 : 3 → ×10 → 15 : 30 → 1 : 2. */
    simplifyRatio: function (parts) {
      if (!Array.isArray(parts) || parts.length < 2) throw new Error("Enter at least two parts in the ratio.");
      var raw = parts.map(function (p, i) {
        var n = numVal(p, "Part " + (i + 1));
        if (n < 0) throw new Error("Ratio parts cannot be negative.");
        return n;
      });
      if (raw.every(function (v) { return v === 0; })) throw new Error("At least one part of the ratio must be more than 0.");
      // Count decimal places from the shortest exact decimal text of each
      // part (cap 6), then scale every part by 10^k to whole numbers.
      function decimalsOf(v) {
        var s = String(v);
        if (s.indexOf("e") !== -1 || s.indexOf("E") !== -1) s = v.toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
        var dot = s.indexOf(".");
        return dot === -1 ? 0 : Math.min(6, s.length - dot - 1);
      }
      var k = raw.reduce(function (acc, v) { return Math.max(acc, decimalsOf(v)); }, 0);
      var scale = Math.pow(10, k);
      var vals = raw.map(function (v) { return Math.round(v * scale); });
      var hcf = vals.reduce(function (acc, v) { return gcd(acc, v); }, 0);
      var out = vals.map(function (v) { return v / hcf; });
      var steps = ["The ratio is " + raw.join(" : ") + "."];
      if (k > 0) steps.push("The parts include decimals, so multiply every part by " + scale + " (10^" + k + ") to make them whole numbers: " + raw.map(function (v, i) { return v + " × " + scale + " = " + vals[i]; }).join(", ") + " — the ratio is now " + vals.join(" : ") + ".");
      steps.push("The HCF of all the parts is " + hcf + ".");
      steps.push("Divide every part by " + hcf + ": " + vals.map(function (v) { return v + " ÷ " + hcf + " = " + (v / hcf); }).join(", ") + ".");
      steps.push("Simplest ratio: " + out.join(" : ") + ".");
      return { parts: out, hcf: hcf, steps: steps };
    },

    /* 6 — splitRatio(total, parts) -> {shares, unitValue, exact, steps}
       shares are rounded to 2dp; `exact` keeps each share as a reduced
       fraction {num, den} so nothing is lost to rounding. */
    splitRatio: function (total, parts) {
      total = numVal(total, "The total");
      if (total < 0) throw new Error("The total cannot be negative.");
      if (!Array.isArray(parts) || parts.length < 1) throw new Error("Enter at least one part in the ratio.");
      var vals = parts.map(function (p, i) {
        var n = intVal(p, "Part " + (i + 1));
        if (n <= 0) throw new Error("Every ratio part must be more than 0.");
        return n;
      });
      var sum = vals.reduce(function (s, v) { return s + v; }, 0);
      var unitValue = fmt(total / sum);
      // Exact share fractions: write the total as a fraction first so
      // decimal totals (like 10.5) still give exact fraction shares.
      var tStr = String(total), tDen = 1;
      if (tStr.indexOf(".") >= 0) { tDen = Math.pow(10, tStr.split(".")[1].length); }
      if (tStr.indexOf("e") >= 0 || tStr.indexOf("E") >= 0) { tDen = 1; }
      var tNum = Math.round(total * tDen);
      var exact = vals.map(function (p) { return normFrac(tNum * p, tDen * sum); });
      var shares = vals.map(function (p) { return round2(total * p / sum); });
      var steps = [
        "Add the ratio parts: " + vals.join(" + ") + " = " + sum + " parts in total.",
        "One part is worth " + total + " ÷ " + sum + " = " + unitValue + ".",
        "Multiply one part by each ratio number: " + vals.map(function (p, i) { return p + " × " + unitValue + " = " + shares[i] + " (exactly " + fracText(exact[i]) + ")"; }).join("; ") + ".",
        "Shares: " + shares.join(", ") + "."
      ];
      return { shares: shares, unitValue: unitValue, exact: exact, steps: steps };
    },

    /* 7 — solveProportion(vals) -> {missing, value, steps}
       vals = {a, b, c, d} for a/b = c/d with EXACTLY ONE null (the unknown). */
    solveProportion: function (vals) {
      if (!vals || typeof vals !== "object") throw new Error("Enter the four values of the proportion.");
      var keys = ["a", "b", "c", "d"];
      var missingKeys = keys.filter(function (k) { return vals[k] == null; });
      if (missingKeys.length !== 1) throw new Error("Leave exactly one value blank — that blank is the unknown to solve for.");
      var v = {};
      keys.forEach(function (k) { if (vals[k] != null) v[k] = numVal(vals[k], "Value " + k); });
      if (v.b != null && v.b === 0) throw new Error("b cannot be 0 — a/b would divide by zero.");
      if (v.d != null && v.d === 0) throw new Error("d cannot be 0 — c/d would divide by zero.");
      var missing = missingKeys[0], raw, formula;
      if (missing === "a") {
        if (v.d === 0) throw new Error("Solving for a would divide by zero.");
        raw = v.b * v.c / v.d; formula = "a = b × c ÷ d = " + v.b + " × " + v.c + " ÷ " + v.d;
      } else if (missing === "b") {
        if (v.c === 0) throw new Error("Solving for b would divide by zero (c is 0).");
        raw = v.a * v.d / v.c; formula = "b = a × d ÷ c = " + v.a + " × " + v.d + " ÷ " + v.c;
      } else if (missing === "c") {
        if (v.b === 0) throw new Error("Solving for c would divide by zero.");
        raw = v.a * v.d / v.b; formula = "c = a × d ÷ b = " + v.a + " × " + v.d + " ÷ " + v.b;
      } else {
        if (v.a === 0) throw new Error("Solving for d would divide by zero (a is 0).");
        raw = v.b * v.c / v.a; formula = "d = b × c ÷ a = " + v.b + " × " + v.c + " ÷ " + v.a;
      }
      var value = fmt(raw);
      var steps = [
        "The proportion is a/b = c/d, with " + missing + " as the unknown.",
        "Cross-multiply: a × d = b × c.",
        "Rearrange to make " + missing + " the subject: " + formula + " = " + value + ".",
        "So the missing value " + missing + " = " + value + "."
      ];
      return { missing: missing, value: value, steps: steps };
    },

    /* 8 — percentChange(oldValue, newValue) -> {change, percentChange, direction, steps}
       percentChange is signed and rounded to 2dp (school convention). */
    percentChange: function (oldValue, newValue) {
      var o = numVal(oldValue, "The old value"), n = numVal(newValue, "The new value");
      if (o === 0) throw new Error("Percentage change from 0 is undefined — you cannot divide by the old value when it is 0.");
      var change = fmt(n - o);
      var pct = round2(change / Math.abs(o) * 100);
      var direction = change > 0 ? "increase" : change < 0 ? "decrease" : "no change";
      var steps = [
        "Change = new value − old value = " + n + " − " + o + " = " + change + ".",
        "Percentage change = change ÷ old value × 100 = " + change + " ÷ " + o + " × 100 = " + pct + "%.",
        direction === "no change" ? "The value has not changed." : "That is a percentage " + direction + " of " + Math.abs(pct) + "%."
      ];
      return { change: change, percentChange: pct, direction: direction, steps: steps };
    }
  };

  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(p[1]) + "</strong><span>" + TK.esc(p[0]) + "</span></div>";
    }).join("") + "</div>";
  }
  function errHtml(e) { return '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
  function stepsHtml(steps) {
    return '<p><strong>Working</strong></p>' + steps.map(function (s, i) {
      return "<p>Step " + (i + 1) + ": " + TK.esc(s) + "</p>";
    }).join("");
  }
  function parseParts(text) {
    var bits = String(text == null ? "" : text).split(/[:,\s]+/).filter(Boolean);
    return bits.map(function (b) { return Number(b); });
  }
  function live(wrap, update) {
    wrap.querySelectorAll("input,select,textarea").forEach(function (el) {
      el.addEventListener("input", update); el.addEventListener("change", update);
    });
    update();
  }

  /* ================= 1. Fraction Simplifier ================= */
  TK.register("fraction-simplifier", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Numerator (top number)</span><input type="number" class="f-num" value="12" step="1"></label>' +
      '<label class="fld"><span>Denominator (bottom number)</span><input type="number" class="f-den" value="18" step="1"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.simplify(parseFloat(wrap.querySelector(".f-num").value), parseFloat(wrap.querySelector(".f-den").value));
        out.innerHTML = '<p class="big"><strong>' + TK.esc(r.num + "/" + r.den) + "</strong></p>" +
          statGrid([["Numerator", r.num], ["Denominator", r.den], ["HCF used", r.hcf], ["As a decimal", r.decimal]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    live(wrap, update);
  }, F.simplify);

  /* ================= 2. Fraction Addition Calculator ================= */
  TK.register("fraction-addition-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>First numerator</span><input type="number" class="f-n1" value="1" step="1"></label>' +
      '<label class="fld"><span>First denominator</span><input type="number" class="f-d1" value="2" step="1"></label>' +
      '<label class="fld"><span>Operation</span><select class="f-op"><option value="+" selected>+ Add</option><option value="-">− Subtract</option></select></label>' +
      '<label class="fld"><span>Second numerator</span><input type="number" class="f-n2" value="1" step="1"></label>' +
      '<label class="fld"><span>Second denominator</span><input type="number" class="f-d2" value="3" step="1"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.add(
          parseFloat(wrap.querySelector(".f-n1").value), parseFloat(wrap.querySelector(".f-d1").value),
          parseFloat(wrap.querySelector(".f-n2").value), parseFloat(wrap.querySelector(".f-d2").value),
          wrap.querySelector(".f-op").value
        );
        out.innerHTML = '<p class="big"><strong>' + TK.esc(r.num + "/" + r.den) + "</strong></p>" +
          statGrid([["Numerator", r.num], ["Denominator", r.den], ["Common denominator (LCD)", r.lcd]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    live(wrap, update);
  }, F.add);

  /* ================= 3. Fraction to Decimal Converter ================= */
  TK.register("fraction-to-decimal-converter-maths", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Numerator (top number)</span><input type="number" class="f-num" value="1" step="1"></label>' +
      '<label class="fld"><span>Denominator (bottom number)</span><input type="number" class="f-den" value="3" step="1"></label>' +
      '<p class="note">If the decimal repeats forever, the repeating part is shown in brackets — for example 1/3 = 0.(3).</p>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.toDecimal(parseFloat(wrap.querySelector(".f-num").value), parseFloat(wrap.querySelector(".f-den").value));
        out.innerHTML = '<p class="big"><strong>' + TK.esc(r.decimalText) + "</strong></p>" +
          statGrid([["Decimal", r.decimalText], ["Recurring?", r.isRecurring ? "Yes" : "No"], ["Repeating cycle", r.cycle || "—"], ["As a percentage", r.percentText]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    live(wrap, update);
  }, F.toDecimal);

  /* ================= 4. Mixed Number Converter ================= */
  TK.register("mixed-number-converter", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<p><strong>Improper fraction → mixed number</strong></p>' +
      '<label class="fld"><span>Numerator</span><input type="number" class="f-m-num" value="7" step="1"></label>' +
      '<label class="fld"><span>Denominator</span><input type="number" class="f-m-den" value="3" step="1"></label>' +
      '<div class="tool-out out-mixed"></div>' +
      '<p><strong>Mixed number → improper fraction</strong></p>' +
      '<label class="fld"><span>Whole part</span><input type="number" class="f-i-whole" value="2" step="1"></label>' +
      '<label class="fld"><span>Numerator of the fraction part</span><input type="number" class="f-i-num" value="1" step="1"></label>' +
      '<label class="fld"><span>Denominator of the fraction part</span><input type="number" class="f-i-den" value="3" step="1"></label>' +
      '<div class="tool-out out-improper"></div>' +
      '<p class="note">Sign convention: the sign sits on the whole part, so −7/3 is written as whole −2 with fraction 1/3 (meaning −2⅓).</p></div>'
    );
    root.appendChild(wrap);
    var outM = wrap.querySelector(".out-mixed"), outI = wrap.querySelector(".out-improper");
    function updateMixed() {
      try {
        var r = F.mixed.toMixed(parseFloat(wrap.querySelector(".f-m-num").value), parseFloat(wrap.querySelector(".f-m-den").value));
        outM.innerHTML = '<p class="big"><strong>' + TK.esc(r.whole) + "</strong> and <strong>" + TK.esc(r.num + "/" + r.den) + "</strong></p>" +
          statGrid([["Whole part", r.whole], ["Fraction numerator", r.num], ["Fraction denominator", r.den]]) + stepsHtml(r.steps);
      } catch (e) { outM.innerHTML = errHtml(e); }
    }
    function updateImproper() {
      try {
        var r = F.mixed.toImproper(parseFloat(wrap.querySelector(".f-i-whole").value), parseFloat(wrap.querySelector(".f-i-num").value), parseFloat(wrap.querySelector(".f-i-den").value));
        outI.innerHTML = '<p class="big"><strong>' + TK.esc(r.num + "/" + r.den) + "</strong></p>" +
          statGrid([["Numerator", r.num], ["Denominator", r.den]]) + stepsHtml(r.steps);
      } catch (e) { outI.innerHTML = errHtml(e); }
    }
    wrap.querySelectorAll(".f-m-num,.f-m-den").forEach(function (el) { el.addEventListener("input", updateMixed); el.addEventListener("change", updateMixed); });
    wrap.querySelectorAll(".f-i-whole,.f-i-num,.f-i-den").forEach(function (el) { el.addEventListener("input", updateImproper); el.addEventListener("change", updateImproper); });
    updateMixed(); updateImproper();
  }, F.mixed);

  /* ================= 5. Ratio Simplifier ================= */
  TK.register("ratio-simplifier", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Ratio (separate the parts with : or commas)</span><input type="text" class="f-parts" value="12 : 18"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.simplifyRatio(parseParts(wrap.querySelector(".f-parts").value));
        out.innerHTML = '<p class="big"><strong>' + TK.esc(r.parts.join(" : ")) + "</strong></p>" +
          statGrid([["Simplified ratio", r.parts.join(" : ")], ["HCF used", r.hcf], ["Parts", r.parts.length]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    live(wrap, update);
  }, F.simplifyRatio);

  /* ================= 6. Ratio Split Calculator ================= */
  TK.register("ratio-split-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Total amount to split</span><input type="number" class="f-total" value="100" min="0" step="any"></label>' +
      '<label class="fld"><span>Ratio (separate the parts with : or commas)</span><input type="text" class="f-parts" value="2 : 3"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.splitRatio(parseFloat(wrap.querySelector(".f-total").value), parseParts(wrap.querySelector(".f-parts").value));
        out.innerHTML = '<p class="big"><strong>' + TK.esc(r.shares.join(" : ")) + "</strong></p>" +
          statGrid([["Shares", r.shares.join(", ")], ["Value of one part", r.unitValue], ["Exact shares", r.exact.map(fracText).join(", ")]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    live(wrap, update);
  }, F.splitRatio);

  /* ================= 7. Proportion Solver ================= */
  TK.register("proportion-solver", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<p class="note">This solves a/b = c/d. Fill in three values and leave the unknown one blank — the blank is what gets solved.</p>' +
      '<label class="fld"><span>a (top left)</span><input type="number" class="f-a" value="2" step="any"></label>' +
      '<label class="fld"><span>b (bottom left)</span><input type="number" class="f-b" value="3" step="any"></label>' +
      '<label class="fld"><span>c (top right)</span><input type="number" class="f-c" value="4" step="any"></label>' +
      '<label class="fld"><span>d (bottom right) — left blank in this example</span><input type="number" class="f-d" value="" step="any" placeholder="Leave blank if this is the unknown"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function val(sel) {
      var s = wrap.querySelector(sel).value.trim();
      return s === "" ? null : parseFloat(s);
    }
    function update() {
      try {
        var r = F.solveProportion({ a: val(".f-a"), b: val(".f-b"), c: val(".f-c"), d: val(".f-d") });
        out.innerHTML = '<p class="big"><strong>' + TK.esc(r.missing) + " = " + TK.esc(r.value) + "</strong></p>" +
          statGrid([["Unknown", r.missing], ["Value", r.value]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    live(wrap, update);
  }, F.solveProportion);

  /* ================= 8. Percentage Change Calculator ================= */
  TK.register("percentage-change-maths-lab", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Old value</span><input type="number" class="f-old" value="80" step="any"></label>' +
      '<label class="fld"><span>New value</span><input type="number" class="f-new" value="100" step="any"></label>' +
      '<p class="note">Percentage change from an old value of 0 is undefined, because the working divides by the old value.</p>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.percentChange(parseFloat(wrap.querySelector(".f-old").value), parseFloat(wrap.querySelector(".f-new").value));
        out.innerHTML = '<p class="big"><strong>' + TK.esc(r.percentChange) + "%</strong> " + TK.esc(r.direction) + "</p>" +
          statGrid([["Change", r.change], ["Percentage change", r.percentChange + "%"], ["Direction", r.direction]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    live(wrap, update);
  }, F.percentChange);
})();
