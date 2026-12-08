// ToolKaro Batch 7 — Statistics & probability (Maths Lab).
// Single-concept teaching tools with worked steps. All logic is pure and
// deterministic, exposed as the third argument to TK.register so tests can
// call it without driving the UI. Original code.
(function () {
  "use strict";

  /* ---------- shared helpers ---------- */
  function fmt(n) {
    if (typeof n !== "number" || !isFinite(n)) throw new Error("That calculation did not produce a finite number.");
    return parseFloat(n.toFixed(6));
  }
  function round2(n) { return parseFloat(n.toFixed(2)); }

  /* Split text on commas, spaces, semicolons and newlines into numbers.
     Throws if the list is empty or any token is not a number. An array of
     numbers is also accepted (and validated) so logic can take either. */
  function parseNumbers(text) {
    if (Array.isArray(text)) {
      if (!text.length) throw new Error("Enter at least one number.");
      return text.map(function (v) {
        var n = Number(v);
        if (!isFinite(n)) throw new Error("Every value must be a number.");
        return n;
      });
    }
    var tokens = String(text == null ? "" : text).split(/[\s,;]+/).filter(function (t) { return t !== ""; });
    if (!tokens.length) throw new Error("Enter at least one number.");
    return tokens.map(function (t) {
      var n = Number(t);
      if (!isFinite(n)) throw new Error('"' + t + '" is not a number. Enter numbers separated by commas or spaces.');
      return n;
    });
  }

  function sortedCopy(nums) { return nums.slice().sort(function (a, b) { return a - b; }); }

  function medianOf(sorted) {
    var n = sorted.length, mid = Math.floor(n / 2);
    return n % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { var t = a % b; a = b; b = t; }
    return a || 1;
  }
  function reducedFraction(num, den) {
    var g = gcd(num, den);
    return (num / g) + "/" + (den / g);
  }

  /* Error function via the Abramowitz–Stegun 7.1.26 approximation
     (|error| <= 1.5e-7), used for the standard normal CDF. */
  function erf(x) {
    var sign = x < 0 ? -1 : 1;
    var ax = Math.abs(x);
    var t = 1 / (1 + 0.3275911 * ax);
    var poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
    return sign * (1 - poly * Math.exp(-ax * ax));
  }
  function phi(z) { return 0.5 * (1 + erf(z / Math.SQRT2)); }

  function stepsHtml(steps) {
    return '<div class="steps"><p><strong>Working</strong></p>' + steps.map(function (s) {
      return "<p>" + TK.esc(s) + "</p>";
    }).join("") + "</div>";
  }
  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(p[1]) + "</strong><span>" + TK.esc(p[0]) + "</span></div>";
    }).join("") + "</div>";
  }
  function errHtml(e) { return '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }

  var F = {
    /* 1 — meanMedianMode(nums) -> {count, sum, mean, median, modes, steps}
       modes lists every value tied for the highest frequency, or [] when
       every value occurs only once. */
    meanMedianMode: function (nums) {
      var list = parseNumbers(nums);
      var sorted = sortedCopy(list);
      var sum = list.reduce(function (s, v) { return s + v; }, 0);
      var mean = sum / list.length;
      var median = medianOf(sorted);
      var freq = {}, maxFreq = 0;
      list.forEach(function (v) { freq[v] = (freq[v] || 0) + 1; if (freq[v] > maxFreq) maxFreq = freq[v]; });
      var modes = [];
      if (maxFreq > 1) {
        Object.keys(freq).forEach(function (k) { if (freq[k] === maxFreq) modes.push(Number(k)); });
        modes.sort(function (a, b) { return a - b; });
      }
      var steps = [
        "Sort the values: " + sorted.join(", ") + ".",
        "Count: there are " + list.length + " values.",
        "Sum: " + list.join(" + ") + " = " + fmt(sum) + ".",
        "Mean = sum ÷ count = " + fmt(sum) + " ÷ " + list.length + " = " + fmt(mean) + ".",
        list.length % 2 === 1
          ? "Median: with an odd count, the median is the middle value, " + fmt(median) + "."
          : "Median: with an even count, the median is the mean of the two middle values = " + fmt(median) + ".",
        maxFreq > 1
          ? "Mode: the value(s) occurring most often (" + maxFreq + " times) are " + modes.join(", ") + "."
          : "Mode: every value occurs only once, so there is no mode."
      ];
      return { count: list.length, sum: fmt(sum), mean: fmt(mean), median: fmt(median), modes: modes, steps: steps };
    },

    /* 2 — rangeQuartiles(nums) -> {min, max, range, q1, median, q3, iqr, steps}
       Median-of-halves, EXCLUSIVE method: the median itself is excluded
       from both halves when the count is odd. Needs at least 4 values. */
    rangeQuartiles: function (nums) {
      var list = parseNumbers(nums);
      if (list.length < 4) throw new Error("Enter at least 4 numbers so each half has at least 2 values.");
      var sorted = sortedCopy(list);
      var n = sorted.length;
      var min = sorted[0], max = sorted[n - 1];
      var median = medianOf(sorted);
      var lower = sorted.slice(0, Math.floor(n / 2));
      var upper = sorted.slice(Math.ceil(n / 2));
      var q1 = medianOf(lower), q3 = medianOf(upper);
      var range = max - min, iqr = q3 - q1;
      var steps = [
        "Sort the values: " + sorted.join(", ") + ".",
        "Range = maximum − minimum = " + fmt(max) + " − " + fmt(min) + " = " + fmt(range) + ".",
        "Median = " + fmt(median) + " (median-of-halves, exclusive method).",
        "Lower half (below the median position): " + lower.join(", ") + " → Q1 = median of the lower half = " + fmt(q1) + ".",
        "Upper half (above the median position): " + upper.join(", ") + " → Q3 = median of the upper half = " + fmt(q3) + ".",
        "IQR = Q3 − Q1 = " + fmt(q3) + " − " + fmt(q1) + " = " + fmt(iqr) + "."
      ];
      return { min: fmt(min), max: fmt(max), range: fmt(range), q1: fmt(q1), median: fmt(median), q3: fmt(q3), iqr: fmt(iqr), steps: steps };
    },

    /* 3 — probability(favourable, total) -> {probability, fraction, percent, steps} */
    probability: function (favourable, total) {
      var f = Number(favourable), t = Number(total);
      if (!Number.isInteger(f) || !Number.isInteger(t)) throw new Error("Favourable outcomes and total outcomes must be whole numbers.");
      if (t <= 0) throw new Error("Total outcomes must be more than 0.");
      if (f < 0 || f > t) throw new Error("Favourable outcomes must be between 0 and the total outcomes.");
      var p = f / t;
      var steps = [
        "Probability = favourable outcomes ÷ total outcomes.",
        "Probability = " + f + " ÷ " + t + " = " + fmt(p) + ".",
        "As a reduced fraction that is " + reducedFraction(f, t) + ".",
        "As a percentage: " + fmt(p) + " × 100 = " + round2(p * 100) + "%."
      ];
      return { probability: fmt(p), fraction: reducedFraction(f, t), percent: round2(p * 100), steps: steps };
    },

    /* 4 — diceProbability(sum) for the total of two fair dice. */
    diceProbability: function (sum) {
      var s = Number(sum);
      if (!Number.isInteger(s) || s < 2 || s > 12) throw new Error("The total of two dice must be a whole number from 2 to 12.");
      var pairs = [];
      for (var d1 = 1; d1 <= 6; d1++) {
        var d2 = s - d1;
        if (d2 >= 1 && d2 <= 6) pairs.push("(" + d1 + ", " + d2 + ")");
      }
      var ways = pairs.length, totalOutcomes = 36;
      var p = ways / totalOutcomes;
      var steps = [
        "Two dice have 6 × 6 = 36 equally likely outcomes.",
        "Pairs that add to " + s + ": " + pairs.join(", ") + " — that is " + ways + " way(s).",
        "Probability = " + ways + " ÷ 36 = " + fmt(p) + ", which reduces to " + reducedFraction(ways, totalOutcomes) + ".",
        "As a percentage: " + round2(p * 100) + "%."
      ];
      return { ways: ways, totalOutcomes: totalOutcomes, fraction: reducedFraction(ways, totalOutcomes), percent: round2(p * 100), steps: steps };
    },

    /* 5 — coinTossProbability(coins, heads): exactly `heads` heads in
       `coins` fair tosses. ways = C(coins, heads), total = 2^coins. */
    coinTossProbability: function (coins, heads) {
      var n = Number(coins), k = Number(heads);
      if (!Number.isInteger(n) || n < 1 || n > 30) throw new Error("Number of coins must be a whole number from 1 to 30.");
      if (!Number.isInteger(k) || k < 0 || k > n) throw new Error("Heads wanted must be a whole number between 0 and the number of coins.");
      var kk = Math.min(k, n - k), ways = 1;
      for (var i = 1; i <= kk; i++) { ways = ways * (n - kk + i) / i; }
      ways = Math.round(ways);
      var totalOutcomes = Math.pow(2, n);
      var p = ways / totalOutcomes;
      var steps = [
        "Each coin has 2 outcomes, so " + n + " coins have 2^" + n + " = " + totalOutcomes + " equally likely outcomes.",
        "Ways to get exactly " + k + " heads = C(" + n + ", " + k + ") = " + n + "! ÷ (" + k + "! × " + (n - k) + "!) = " + ways + ".",
        "Probability = " + ways + " ÷ " + totalOutcomes + " = " + fmt(p) + ", which is " + reducedFraction(ways, totalOutcomes) + ".",
        "As a percentage: " + round2(p * 100) + "%."
      ];
      return { ways: ways, totalOutcomes: totalOutcomes, fraction: reducedFraction(ways, totalOutcomes), percent: round2(p * 100), steps: steps };
    },

    /* 6 — normalDistribution(x, mean, sd) -> {z, pBelow, pAbove, steps} */
    normalDistribution: function (x, mean, sd) {
      var xv = Number(x), m = Number(mean), s = Number(sd);
      if (!isFinite(xv) || !isFinite(m) || !isFinite(s)) throw new Error("Enter a value, a mean and a standard deviation, all as numbers.");
      if (s <= 0) throw new Error("Standard deviation must be more than 0.");
      var z = (xv - m) / s;
      var pBelow = fmt(phi(z));
      var pAbove = fmt(1 - phi(z));
      var steps = [
        "z = (x − mean) ÷ sd = (" + fmt(xv) + " − " + fmt(m) + ") ÷ " + fmt(s) + " = " + fmt(z) + ".",
        "P(X < " + fmt(xv) + ") = Φ(" + fmt(z) + ") = " + pBelow + " — the area under the curve to the left of the value.",
        "P(X > " + fmt(xv) + ") = 1 − " + pBelow + " = " + pAbove + "."
      ];
      return { z: fmt(z), pBelow: pBelow, pAbove: pAbove, steps: steps };
    },

    /* 7 — zScore(x, mean, sd) -> {z, interpretation, steps} */
    zScore: function (x, mean, sd) {
      var xv = Number(x), m = Number(mean), s = Number(sd);
      if (!isFinite(xv) || !isFinite(m) || !isFinite(s)) throw new Error("Enter a value, a mean and a standard deviation, all as numbers.");
      if (s <= 0) throw new Error("Standard deviation must be more than 0.");
      var z = (xv - m) / s;
      var interpretation;
      if (z > 0) interpretation = fmt(xv) + " is " + round2(Math.abs(z)).toFixed(2) + " standard deviations above the mean.";
      else if (z < 0) interpretation = fmt(xv) + " is " + round2(Math.abs(z)).toFixed(2) + " standard deviations below the mean.";
      else interpretation = fmt(xv) + " is equal to the mean (0 standard deviations away).";
      var steps = [
        "z = (x − mean) ÷ sd.",
        "z = (" + fmt(xv) + " − " + fmt(m) + ") ÷ " + fmt(s) + " = " + fmt(z) + ".",
        "So " + interpretation
      ];
      return { z: fmt(z), interpretation: interpretation, steps: steps };
    },

    /* 8 — correlation(xs, ys) -> {r, rSquared, strength, direction, steps}
       Pearson's r for two equal-length lists. */
    correlation: function (xs, ys) {
      var x = parseNumbers(xs), y = parseNumbers(ys);
      if (x.length !== y.length) throw new Error("The x and y lists must have the same number of values.");
      if (x.length < 2) throw new Error("Enter at least 2 pairs of values.");
      var n = x.length;
      var mx = x.reduce(function (s, v) { return s + v; }, 0) / n;
      var my = y.reduce(function (s, v) { return s + v; }, 0) / n;
      var sxy = 0, sxx = 0, syy = 0;
      for (var i = 0; i < n; i++) {
        var dx = x[i] - mx, dy = y[i] - my;
        sxy += dx * dy; sxx += dx * dx; syy += dy * dy;
      }
      if (sxx === 0 || syy === 0) throw new Error("One of the lists never changes (zero variance), so a correlation cannot be calculated.");
      var rRaw = sxy / Math.sqrt(sxx * syy);
      var r = fmt(rRaw);
      var a = Math.abs(rRaw);
      var strength = a >= 0.9 ? "very strong" : a >= 0.7 ? "strong" : a >= 0.5 ? "moderate" : a >= 0.3 ? "weak" : "very weak / none";
      var direction = rRaw > 0 ? "positive" : rRaw < 0 ? "negative" : "none";
      var steps = [
        "Mean of x = " + fmt(mx) + ", mean of y = " + fmt(my) + " (over " + n + " pairs).",
        "Sum of (x − x̄)(y − ȳ) = " + fmt(sxy) + "; sum of (x − x̄)² = " + fmt(sxx) + "; sum of (y − ȳ)² = " + fmt(syy) + ".",
        "r = " + fmt(sxy) + " ÷ √(" + fmt(sxx) + " × " + fmt(syy) + ") = " + r + ".",
        "r² = " + fmt(rRaw * rRaw) + ", so about " + round2(rRaw * rRaw * 100) + "% of the variation in y is explained by x.",
        "That is a " + strength + (direction === "none" ? "" : " " + direction) + " correlation."
      ];
      return { r: r, rSquared: fmt(rRaw * rRaw), strength: strength, direction: direction, steps: steps };
    }
  };

  /* ================= 1. Mean Median Mode Calculator ================= */
  TK.register("mean-median-mode-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Numbers (separated by commas or spaces)</span><textarea class="f-nums" rows="3">2, 4, 4, 6, 8</textarea></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.meanMedianMode(parseNumbers(wrap.querySelector(".f-nums").value));
        out.innerHTML = statGrid([["Mean", r.mean], ["Median", r.median], ["Mode", r.modes.length ? r.modes.join(", ") : "no mode"], ["Count", r.count], ["Sum", r.sum]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelector(".f-nums").addEventListener("input", update);
    update();
  }, F.meanMedianMode);

  /* ================= 2. Range and Quartile Calculator ================= */
  TK.register("range-and-quartile-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Numbers (separated by commas or spaces, at least 4)</span><textarea class="f-nums" rows="3">1, 2, 3, 4, 5, 6, 7, 8</textarea></label>' +
      '<p class="note">Method: median-of-halves, exclusive — Q1 is the median of the lower half and Q3 is the median of the upper half; when the count is odd, the median itself is left out of both halves.</p>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.rangeQuartiles(parseNumbers(wrap.querySelector(".f-nums").value));
        out.innerHTML = statGrid([["Range", r.range], ["Q1", r.q1], ["Median (Q2)", r.median], ["Q3", r.q3], ["IQR", r.iqr], ["Min", r.min], ["Max", r.max]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelector(".f-nums").addEventListener("input", update);
    update();
  }, F.rangeQuartiles);

  /* ================= 3. Probability Calculator ================= */
  TK.register("probability-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Favourable outcomes</span><input type="number" class="f-fav" value="3" min="0" step="1"></label>' +
      '<label class="fld"><span>Total possible outcomes</span><input type="number" class="f-total" value="10" min="1" step="1"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.probability(parseFloat(wrap.querySelector(".f-fav").value), parseFloat(wrap.querySelector(".f-total").value));
        out.innerHTML = '<p class="big"><strong>' + r.percent + "%</strong></p>" +
          statGrid([["Probability (decimal)", r.probability], ["Fraction", r.fraction], ["Percent", r.percent + "%"]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelectorAll("input").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }, F.probability);

  /* ================= 4. Dice Probability Calculator ================= */
  TK.register("dice-probability-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Total you want from two dice (2–12)</span><input type="number" class="f-sum" value="7" min="2" max="12" step="1"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.diceProbability(parseFloat(wrap.querySelector(".f-sum").value));
        out.innerHTML = '<p class="big"><strong>' + r.percent + "%</strong> chance</p>" +
          statGrid([["Ways", r.ways], ["Total outcomes", r.totalOutcomes], ["Fraction", r.fraction], ["Percent", r.percent + "%"]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelector(".f-sum").addEventListener("input", update);
    wrap.querySelector(".f-sum").addEventListener("change", update);
    update();
  }, F.diceProbability);

  /* ================= 5. Coin Toss Probability Calculator ================= */
  TK.register("coin-toss-probability-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Number of coin tosses (1–30)</span><input type="number" class="f-coins" value="3" min="1" max="30" step="1"></label>' +
      '<label class="fld"><span>Heads wanted (exactly)</span><input type="number" class="f-heads" value="2" min="0" step="1"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.coinTossProbability(parseFloat(wrap.querySelector(".f-coins").value), parseFloat(wrap.querySelector(".f-heads").value));
        out.innerHTML = '<p class="big"><strong>' + r.percent + "%</strong> chance</p>" +
          statGrid([["Ways", r.ways], ["Total outcomes", r.totalOutcomes], ["Fraction", r.fraction], ["Percent", r.percent + "%"]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelectorAll("input").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }, F.coinTossProbability);

  /* ================= 6. Normal Distribution Calculator ================= */
  TK.register("normal-distribution-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Value (x)</span><input type="number" class="f-x" value="85" step="any"></label>' +
      '<label class="fld"><span>Mean</span><input type="number" class="f-mean" value="70" step="any"></label>' +
      '<label class="fld"><span>Standard deviation</span><input type="number" class="f-sd" value="10" step="any"></label>' +
      '<p class="note">Probabilities use the standard normal table values via a mathematical approximation — the same values a printed z-table gives to 4 decimal places.</p>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.normalDistribution(parseFloat(wrap.querySelector(".f-x").value), parseFloat(wrap.querySelector(".f-mean").value), parseFloat(wrap.querySelector(".f-sd").value));
        out.innerHTML = statGrid([["z-score", r.z], ["P(X < x)", r.pBelow], ["P(X > x)", r.pAbove], ["P(X < x) as %", round2(r.pBelow * 100) + "%"]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelectorAll("input").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }, F.normalDistribution);

  /* ================= 7. Z-Score Calculator ================= */
  TK.register("z-score-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Value (x)</span><input type="number" class="f-x" value="85" step="any"></label>' +
      '<label class="fld"><span>Mean</span><input type="number" class="f-mean" value="70" step="any"></label>' +
      '<label class="fld"><span>Standard deviation</span><input type="number" class="f-sd" value="10" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.zScore(parseFloat(wrap.querySelector(".f-x").value), parseFloat(wrap.querySelector(".f-mean").value), parseFloat(wrap.querySelector(".f-sd").value));
        out.innerHTML = '<p class="big">z = <strong>' + r.z + "</strong></p><p>" + TK.esc(r.interpretation) + "</p>" + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelectorAll("input").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }, F.zScore);

  /* ================= 8. Correlation Coefficient Calculator ================= */
  TK.register("correlation-coefficient-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>x values (separated by commas or spaces)</span><textarea class="f-xs" rows="3">1, 2, 3</textarea></label>' +
      '<label class="fld"><span>y values (same count as x)</span><textarea class="f-ys" rows="3">2, 4, 6</textarea></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.correlation(parseNumbers(wrap.querySelector(".f-xs").value), parseNumbers(wrap.querySelector(".f-ys").value));
        out.innerHTML = '<p class="big">r = <strong>' + r.r + "</strong></p>" +
          statGrid([["r", r.r], ["r²", r.rSquared], ["Strength", r.strength], ["Direction", r.direction]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelectorAll("textarea").forEach(function (el) { el.addEventListener("input", update); });
    update();
  }, F.correlation);
})();
