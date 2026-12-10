// ToolKaro Batch 13 — Food, health & fitness.
// Student-day planners and everyday health calculators. Every tool
// registers a render function plus a pure `logic` value (callable, with
// helpers attached) so smoke tests can verify known answers without
// the DOM. Original code, no external assets.
//
// Health honesty: established formulas only, with the source /
// assumption stated in each tool's note. Figures here are general
// information, not medical advice.
(function () {
  "use strict";

  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function fmtNum(n) { return String(round2(n)); }

  // Logic objects: callable (the headline function) + helpers attached.
  function makeLogic(main, extra) {
    var fn = function () { return main.apply(null, arguments); };
    Object.keys(extra || {}).forEach(function (k) { fn[k] = extra[k]; });
    return fn;
  }

  // ── Shared UI helpers ──────────────────────────────────────
  function statGridHTML(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(String(p[1])) + "</strong><span>" + TK.esc(String(p[0])) + "</span></div>";
    }).join("") + "</div>";
  }
  function tableHTML(headers, bodyRows) {
    return '<table class="inv-table"><thead><tr>' + headers.map(function (h) { return "<th>" + TK.esc(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + bodyRows.map(function (r) {
        return "<tr>" + r.map(function (c) { return "<td>" + TK.esc(String(c == null ? "" : c)) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
  }
  function working(steps) {
    return "<p><strong>Working</strong></p>" + steps.map(function (s) { return "<p>" + TK.esc(s) + "</p>"; }).join("");
  }
  // Simple shell: note + caller-supplied fields + live output area.
  function shell(root, note, fieldsHTML) {
    var wrap = TK.el('<div class="b13-tool">' +
      (note ? '<p class="note">' + note + "</p>" : "") +
      '<div class="calc-fields">' + fieldsHTML + '</div>' +
      '<div class="b13-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    return { wrap: wrap, out: wrap.querySelector(".b13-out") };
  }
  function numField(cls, label, value, step) {
    return '<label class="fld"><span>' + TK.esc(label) + '</span><input type="number" class="' + cls + '" value="' + value + '" step="' + (step || "any") + '"></label>';
  }
  function live(wrap, run) {
    wrap.querySelectorAll("input,select,textarea").forEach(function (el) {
      el.addEventListener("input", run); el.addEventListener("change", run);
    });
    run();
  }
  function showErr(out, e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }

  // ═══════════════ 1. Recipe Quantity Scaler ═══════════════
  // Parse one leading quantity: "2", "0.5", "1/2", "1 1/2", or a range
  // "2-3". Returns {qty} or {range:[lo,hi]} plus the rest of the line,
  // or null when the line does not start with a quantity.
  function parseQuantity(line) {
    var s = String(line).trim();
    var m = s.match(/^(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*(.*)$/);
    if (m) return { range: [parseFloat(m[1]), parseFloat(m[2])], rest: m[3] };
    m = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)\s*(.*)$/);
    if (m) {
      var den = parseInt(m[3], 10);
      if (!den) return null;
      return { qty: parseInt(m[1], 10) + parseInt(m[2], 10) / den, rest: m[4] };
    }
    m = s.match(/^(\d+)\s*\/\s*(\d+)\s*(.*)$/);
    if (m) {
      var d2 = parseInt(m[2], 10);
      if (!d2) return null;
      return { qty: parseInt(m[1], 10) / d2, rest: m[3] };
    }
    m = s.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
    if (m) return { qty: parseFloat(m[1]), rest: m[2] };
    return null;
  }

  // Kitchen-friendly text for a scaled amount: whole numbers stay whole,
  // values within 0.01 of a fraction with denominator 2, 3, 4, 6 or 8 are
  // written as fractions ("1 1/2"), anything else is a 2-decimal number.
  function fractionText(v) {
    var dens = [2, 3, 4, 6, 8];
    var whole = Math.floor(v + 1e-9);
    var frac = v - whole;
    if (frac < 0.01) return String(whole);
    for (var i = 0; i < dens.length; i++) {
      var n = Math.round(frac * dens[i]);
      if (n > 0 && n < dens[i] && Math.abs(n / dens[i] - frac) < 0.01) {
        return (whole > 0 ? whole + " " : "") + n + "/" + dens[i];
      }
      if (n === dens[i]) return String(whole + 1);
    }
    return fmtNum(v);
  }

  // text: one ingredient per line. factor = toServings / fromServings.
  // Lines without a leading quantity pass through unchanged.
  function scaleRecipe(text, fromServings, toServings) {
    var from = Number(fromServings), to = Number(toServings);
    if (!isFinite(from) || from <= 0) throw new Error("Servings the recipe makes must be more than 0 — for example 4.");
    if (!isFinite(to) || to <= 0) throw new Error("Servings you want must be more than 0 — for example 8.");
    if (text == null || String(text).trim() === "") throw new Error("Paste the ingredient list first — one ingredient per line, each starting with its quantity.");
    var factor = to / from;
    var rows = String(text).split(/\r?\n/).filter(function (l) { return l.trim() !== ""; }).map(function (line) {
      var p = parseQuantity(line);
      if (!p) return { original: line.trim(), quantity: null, range: null, rest: line.trim(), scaled: null, scaledRange: null, scaledText: line.trim() };
      if (p.range) {
        var lo = round2(p.range[0] * factor), hi = round2(p.range[1] * factor);
        return { original: line.trim(), quantity: null, range: p.range, rest: p.rest, scaled: null, scaledRange: [lo, hi], scaledText: fractionText(lo) + "-" + fractionText(hi) + (p.rest ? " " + p.rest : "") };
      }
      var scaled = round2(p.qty * factor);
      return { original: line.trim(), quantity: round2(p.qty), range: null, rest: p.rest, scaled: scaled, scaledRange: null, scaledText: fractionText(scaled) + (p.rest ? " " + p.rest : "") };
    });
    return { rows: rows, factor: round2(factor), text: rows.map(function (r) { return r.scaledText; }).join("\n") };
  }

  TK.register("recipe-quantity-scaler", function (root) {
    var sh = shell(root,
      "Paste a recipe's ingredient list and say how many servings it makes and how many you want — every quantity is multiplied by the same factor (servings wanted ÷ servings in the recipe). " +
      "Quantities can be whole numbers, decimals, fractions (1/2) or mixed numbers (1 1/2), and ranges like 2-3 scale both ends. Lines with no quantity (\"salt to taste\") pass through unchanged. " +
      "Seasoning, chilli and baking powder do not always scale perfectly in real cooking — taste and adjust.",
      numField("f-from", "Servings the recipe makes", 4, "1") +
      numField("f-to", "Servings you want", 8, "1") +
      '<label class="fld"><span>Ingredients (one per line)</span><textarea class="f-text" rows="8">200 g flour\n1/2 tsp salt\n1 1/2 cups milk\n2-3 cloves garlic, crushed\n1 tbsp sugar\nFresh coriander, to serve</textarea></label>');
    function run() {
      try {
        var res = scaleRecipe(sh.wrap.querySelector(".f-text").value,
          parseFloat(sh.wrap.querySelector(".f-from").value), parseFloat(sh.wrap.querySelector(".f-to").value));
        sh.out.innerHTML = statGridHTML([["Scale factor", "× " + fmtNum(res.factor)], ["Ingredients", res.rows.length]]) +
          '<label class="fld"><span>Scaled recipe</span><textarea rows="8" readonly>' + TK.esc(res.text) + "</textarea></label>" +
          working(["Factor = servings wanted ÷ servings in the recipe. Each quantity × factor, then written back as a kitchen fraction where one fits (denominators 2, 3, 4, 6, 8)."]);
        var btn = TK.el('<div class="btn-row"><button type="button" class="btn ghost">Copy scaled recipe</button></div>');
        btn.querySelector("button").addEventListener("click", function () {
          if (navigator.clipboard) navigator.clipboard.writeText(res.text);
          TK.toast("Copied to clipboard");
        });
        sh.out.appendChild(btn);
      } catch (e) { showErr(sh.out, e); }
    }
    live(sh.wrap, run);
  }, makeLogic(scaleRecipe, { scaleRecipe: scaleRecipe, parseQuantity: parseQuantity, fractionText: fractionText }));

  // ═══════════════ 2. Calorie Needs for Students Calculator ═══════════════
  // NOT a BMR/TDEE calculator — the Calorie Calculator already does that.
  // This tool takes a daily kcal target the student already has and
  // splits it across a student day (hostel mess meals + snacks) using a
  // chosen eating pattern, so the student gets a per-meal budget.
  var STUDENT_PATTERNS = {
    hostel: [["Breakfast (mess)", 25], ["Lunch (mess)", 30], ["Evening snack", 10], ["Dinner (mess)", 30], ["Late-night study snack", 5]],
    home: [["Breakfast", 25], ["Lunch", 30], ["Evening snack", 15], ["Dinner", 30]],
    exam: [["Breakfast", 20], ["Lunch", 25], ["Study snacks (2 breaks)", 20], ["Dinner", 25], ["Late-night snack", 10]]
  };

  function studentCalorieBudget(input) {
    input = input || {};
    var total = Number(input.dailyKcal);
    var pattern = String(input.pattern || "hostel");
    if (!isFinite(total) || total < 800 || total > 6000) throw new Error("Daily calorie target must be between 800 and 6000 kcal — get yours from the Calorie Calculator if you do not have one yet.");
    if (!Object.prototype.hasOwnProperty.call(STUDENT_PATTERNS, pattern)) throw new Error("Unknown eating pattern \"" + pattern + "\" — choose hostel, home or exam.");
    var split = STUDENT_PATTERNS[pattern];
    var rows = split.map(function (s) { return { meal: s[0], percent: s[1], kcal: Math.round(total * s[1] / 100) }; });
    // Rounding can leave the day a few kcal short or over: put the
    // difference on the largest meal so the rows sum to the target.
    var diff = Math.round(total) - rows.reduce(function (a, r) { return a + r.kcal; }, 0);
    if (diff !== 0) {
      var big = 0;
      rows.forEach(function (r, i) { if (r.kcal > rows[big].kcal) big = i; });
      rows[big].kcal += diff;
    }
    return { rows: rows, total: Math.round(total), pattern: pattern };
  }

  TK.register("calorie-needs-for-students-calculator", function (root) {
    var sh = shell(root,
      "<strong>Meal-wise Calorie Splitter</strong> — this tool does <strong>not</strong> work out how many calories you need — the Calorie Calculator already does that (BMR and TDEE with the Mifflin-St Jeor formula). " +
      "Bring the daily target from there (or from a dietitian) and this tool splits it across a student day — hostel mess meals and study snacks — so you know the budget for each meal. " +
      "The percentage splits are planning defaults shown next to every meal, not medical advice.",
      numField("f-kcal", "Your daily calorie target (kcal)", 2200, "10") +
      '<label class="fld"><span>Eating pattern</span><select class="f-pattern">' +
      '<option value="hostel" selected>Hostel — mess breakfast, lunch, dinner + snacks</option>' +
      '<option value="home">Day scholar — home meals + one snack</option>' +
      '<option value="exam">Exam week — lighter meals, more study snacks</option></select></label>');
    function run() {
      try {
        var res = studentCalorieBudget({ dailyKcal: parseFloat(sh.wrap.querySelector(".f-kcal").value), pattern: sh.wrap.querySelector(".f-pattern").value });
        sh.out.innerHTML = statGridHTML([["Daily target", res.total + " kcal"], ["Meals & snacks", res.rows.length]]) +
          tableHTML(["Meal", "Share", "Budget"], res.rows.map(function (r) { return [r.meal, r.percent + "%", r.kcal + " kcal"]; })) +
          working(["Each meal budget = daily target × its share, rounded to the nearest kcal. Any rounding difference is added to the largest meal so the rows add up to exactly " + res.total + " kcal."]);
      } catch (e) { showErr(sh.out, e); }
    }
    live(sh.wrap, run);
  }, makeLogic(studentCalorieBudget, { studentCalorieBudget: studentCalorieBudget, patterns: STUDENT_PATTERNS }));

  // ═══════════════ 3. Water Intake Calculator ═══════════════
  // Daily water ≈ body weight × a per-kg factor. The factor is a user
  // input (default 35 ml/kg, a commonly used planning figure in the
  // 30–35 ml/kg range) — not a medical prescription. Exercise adds a
  // per-30-minutes amount, also a user input.
  function waterIntake(input) {
    input = input || {};
    var weight = Number(input.weightKg);
    var mlPerKg = input.mlPerKg == null ? 35 : Number(input.mlPerKg);
    var exerciseMin = input.exerciseMinutes == null ? 0 : Number(input.exerciseMinutes);
    var per30 = input.mlPer30MinExercise == null ? 350 : Number(input.mlPer30MinExercise);
    var glassMl = input.glassMl == null ? 250 : Number(input.glassMl);
    if (!isFinite(weight) || weight < 20 || weight > 300) throw new Error("Weight must be between 20 and 300 kg.");
    if (!isFinite(mlPerKg) || mlPerKg < 10 || mlPerKg > 60) throw new Error("Water per kg must be between 10 and 60 ml — 35 ml per kg is the usual planning default.");
    if (!isFinite(exerciseMin) || exerciseMin < 0 || exerciseMin > 1440) throw new Error("Exercise minutes must be between 0 and 1440.");
    if (!isFinite(per30) || per30 < 0 || per30 > 2000) throw new Error("Extra water per 30 minutes of exercise must be between 0 and 2000 ml.");
    if (!isFinite(glassMl) || glassMl <= 0) throw new Error("Glass size must be more than 0 ml.");
    var base = weight * mlPerKg;
    var exercise = exerciseMin / 30 * per30;
    var totalMl = Math.round((base + exercise) / 10) * 10;
    return { baseMl: Math.round(base), exerciseMl: Math.round(exercise), totalMl: totalMl, litres: round2(totalMl / 1000), glasses: round2(totalMl / glassMl) };
  }

  TK.register("water-intake-calculator", function (root) {
    var sh = shell(root,
      "A common planning rule is about <strong>30–35 ml of water per kg of body weight</strong> per day; this tool uses 35 ml/kg by default and lets you change it. " +
      "Exercise adds extra water (default 350 ml per 30 minutes, also changeable). Hot weather, illness and medical conditions change what you need — this is general information, not medical advice. Thirst and pale-yellow urine are better daily guides than any calculator.",
      numField("f-weight", "Your weight (kg)", 60, "0.5") +
      numField("f-perkg", "Water per kg of body weight (ml)", 35, "1") +
      numField("f-ex", "Exercise today (minutes)", 30, "5") +
      numField("f-per30", "Extra water per 30 min of exercise (ml)", 350, "10") +
      numField("f-glass", "Your glass / bottle size (ml)", 250, "10"));
    function run() {
      try {
        var w = { weightKg: parseFloat(sh.wrap.querySelector(".f-weight").value), mlPerKg: parseFloat(sh.wrap.querySelector(".f-perkg").value), exerciseMinutes: parseFloat(sh.wrap.querySelector(".f-ex").value), mlPer30MinExercise: parseFloat(sh.wrap.querySelector(".f-per30").value), glassMl: parseFloat(sh.wrap.querySelector(".f-glass").value) };
        var res = waterIntake(w);
        sh.out.innerHTML = statGridHTML([["Water for the day", res.litres + " litres"], ["In your glasses", res.glasses], ["Base (weight rule)", res.baseMl + " ml"], ["Extra for exercise", res.exerciseMl + " ml"]]) +
          working(["Base = " + fmtNum(w.weightKg) + " kg × " + fmtNum(w.mlPerKg) + " ml/kg = " + res.baseMl + " ml.",
            "Exercise extra = " + fmtNum(w.exerciseMinutes) + " min ÷ 30 × " + fmtNum(w.mlPer30MinExercise) + " ml = " + res.exerciseMl + " ml.",
            "Total = " + res.totalMl + " ml (rounded to the nearest 10 ml) = " + res.glasses + " glasses of " + fmtNum(w.glassMl) + " ml."]);
      } catch (e) { showErr(sh.out, e); }
    }
    live(sh.wrap, run);
  }, makeLogic(waterIntake, { waterIntake: waterIntake }));

  // ═══════════════ 4. Sleep Cycle Calculator ═══════════════
  // Sleep runs in ~90-minute cycles. Given a wake time, suggest bed
  // times (wake − cycles×90 − time to fall asleep); given a bed time,
  // suggest wake times. All times come from the user's input only.
  function parseTime(str) {
    var m = String(str == null ? "" : str).trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) throw new Error("Enter a time as HH:MM in 24-hour format — for example 07:00 or 22:30.");
    var h = parseInt(m[1], 10), min = parseInt(m[2], 10);
    if (h > 23 || min > 59) throw new Error("That is not a valid time of day — hours 0 to 23, minutes 0 to 59.");
    return h * 60 + min;
  }
  function fmtTime(mins) {
    var m = ((mins % 1440) + 1440) % 1440;
    return ("0" + Math.floor(m / 60)).slice(-2) + ":" + ("0" + (m % 60)).slice(-2);
  }

  function sleepCycles(input) {
    input = input || {};
    var mode = String(input.mode || "wake");
    var fall = input.fallAsleepMinutes == null ? 15 : Number(input.fallAsleepMinutes);
    if (mode !== "wake" && mode !== "bed") throw new Error("Mode must be \"wake\" (I want to wake at…) or \"bed\" (I go to bed at…).");
    if (!isFinite(fall) || fall < 0 || fall > 120) throw new Error("Time to fall asleep must be between 0 and 120 minutes.");
    var t = parseTime(input.time);
    var rows = [3, 4, 5, 6].map(function (cycles) {
      var sleepMin = cycles * 90;
      var other = mode === "wake" ? t - fall - sleepMin : t + fall + sleepMin;
      var dayOffset = Math.floor(other / 1440);
      return { cycles: cycles, sleepMinutes: sleepMin, sleepHours: round2(sleepMin / 60), time: fmtTime(other), dayOffset: dayOffset };
    });
    return { rows: rows, mode: mode, fallAsleepMinutes: fall };
  }

  TK.register("sleep-cycle-calculator", function (root) {
    var sh = shell(root,
      "Sleep runs in cycles of about <strong>90 minutes</strong>, and waking at the end of a cycle usually feels easier than waking mid-cycle. " +
      "Pick the time you must wake up and this tool counts backwards — or pick your bedtime and it counts forwards — allowing for the minutes you take to fall asleep (default 15, change it to your own). " +
      "Most adults do well on 5–6 cycles (7.5–9 hours). A rough guide, not medical advice.",
      '<label class="fld"><span>I want to…</span><select class="f-mode"><option value="wake" selected>Wake up at this time</option><option value="bed">Go to bed at this time</option></select></label>' +
      '<label class="fld"><span>Time (24-hour, HH:MM)</span><input type="time" class="f-time" value="07:00"></label>' +
      numField("f-fall", "Minutes you take to fall asleep", 15, "1"));
    function run() {
      try {
        var mode = sh.wrap.querySelector(".f-mode").value;
        var res = sleepCycles({ mode: mode, time: sh.wrap.querySelector(".f-time").value, fallAsleepMinutes: parseFloat(sh.wrap.querySelector(".f-fall").value) });
        var heading = mode === "wake" ? "Go to bed at" : "Wake up at";
        sh.out.innerHTML = tableHTML(["Sleep cycles", "Sleep", heading], res.rows.map(function (r) {
          return [r.cycles, r.sleepHours + " h", r.time + (r.dayOffset < 0 ? " (previous day)" : r.dayOffset > 0 ? " (next day)" : "")];
        })) + working([mode === "wake"
          ? "Bed time = wake time − (cycles × 90 min) − " + res.fallAsleepMinutes + " min to fall asleep."
          : "Wake time = bed time + " + res.fallAsleepMinutes + " min to fall asleep + (cycles × 90 min)."]);
      } catch (e) { showErr(sh.out, e); }
    }
    live(sh.wrap, run);
  }, makeLogic(sleepCycles, { sleepCycles: sleepCycles, parseTime: parseTime, fmtTime: fmtTime }));

  // ═══════════════ 5. Step Distance Calculator ═══════════════
  // distance = steps × stride length. Stride is either typed directly
  // or estimated from height: stride ≈ height × 0.415 (a widely used
  // planning estimate; the factor is a user input).
  function stepDistance(input) {
    input = input || {};
    var steps = Number(input.steps);
    if (!isFinite(steps) || steps <= 0) throw new Error("Steps must be more than 0 — for example 10000.");
    var strideCm;
    if (input.strideCm != null && input.strideCm !== "") {
      strideCm = Number(input.strideCm);
      if (!isFinite(strideCm) || strideCm < 20 || strideCm > 150) throw new Error("Stride length must be between 20 and 150 cm.");
    } else {
      var height = Number(input.heightCm);
      var factor = input.strideFactor == null ? 0.415 : Number(input.strideFactor);
      if (!isFinite(height) || height < 100 || height > 250) throw new Error("Height must be between 100 and 250 cm — or type your stride length directly.");
      if (!isFinite(factor) || factor < 0.2 || factor > 0.6) throw new Error("Stride factor must be between 0.2 and 0.6 — 0.415 is the usual estimate.");
      strideCm = round2(height * factor);
    }
    var speed = input.speedKmh == null ? 5 : Number(input.speedKmh);
    if (!isFinite(speed) || speed <= 0 || speed > 30) throw new Error("Walking speed must be more than 0 and at most 30 km/h.");
    var km = steps * strideCm / 100000;
    return { steps: steps, strideCm: strideCm, distanceKm: round2(km), distanceMiles: round2(km * 0.621371), minutes: round2(km / speed * 60) };
  }

  TK.register("step-distance-calculator", function (root) {
    var sh = shell(root,
      "Distance = steps × stride length. Type your own stride if you have measured it (walk 10 steps, measure the distance, divide by 10); otherwise the tool estimates it as <strong>height × 0.415</strong> — a common planning estimate, and the factor is yours to change. " +
      "Walking time uses your walking speed (default 5 km/h, a brisk walk). The Running Pace Calculator is the companion tool for timed runs.",
      numField("f-steps", "Steps", 10000, "100") +
      numField("f-height", "Your height (cm) — used when stride is blank", 170, "1") +
      numField("f-factor", "Stride factor (stride ≈ height × this)", 0.415, "0.005") +
      '<label class="fld"><span>Stride length (cm) — optional, overrides the height estimate</span><input type="number" class="f-stride" step="any" placeholder="Leave blank to estimate from height"></label>' +
      numField("f-speed", "Walking speed (km/h)", 5, "0.5"));
    function run() {
      try {
        var strideRaw = sh.wrap.querySelector(".f-stride").value;
        var res = stepDistance({ steps: parseFloat(sh.wrap.querySelector(".f-steps").value), heightCm: parseFloat(sh.wrap.querySelector(".f-height").value), strideFactor: parseFloat(sh.wrap.querySelector(".f-factor").value), strideCm: strideRaw === "" ? null : parseFloat(strideRaw), speedKmh: parseFloat(sh.wrap.querySelector(".f-speed").value) });
        sh.out.innerHTML = statGridHTML([["Distance", res.distanceKm + " km"], ["In miles", res.distanceMiles + " mi"], ["Stride used", res.strideCm + " cm"], ["Walking time", res.minutes + " min"]]) +
          working(["Distance = " + fmtNum(res.steps) + " steps × " + fmtNum(res.strideCm) + " cm ÷ 100,000 = " + res.distanceKm + " km.",
            "Time = distance ÷ speed × 60. Miles = km × 0.621371."]);
      } catch (e) { showErr(sh.out, e); }
    }
    live(sh.wrap, run);
  }, makeLogic(stepDistance, { stepDistance: stepDistance }));

  // ═══════════════ 6. Exam Week Meal Planner ═══════════════
  // A deterministic day-by-day plan: template meals rotate through the
  // week and each meal gets a kcal budget from the student's daily
  // target (same 25/30/10/30/5 split family as the student budget
  // tool). Templates are examples to swap with the real mess menu.
  var MEAL_TEMPLATES = {
    breakfasts: ["Idli + sambar + banana", "Poha + curd + orange", "Oats porridge + boiled egg or paneer", "Upma + coconut chutney + milk", "Paratha + curd + apple"],
    lunches: ["Rice + dal + mixed veg + curd", "Roti + rajma + salad + buttermilk", "Veg pulao + raita + dal", "Roti + chole + onion salad", "Rice + sambar + veg poriyal + curd"],
    dinners: ["Roti + paneer sabzi + dal", "Khichdi + kadhi + papad", "Roti + mixed veg + dal fry", "Dosa + sambar + chutney", "Rice + dal + bhindi sabzi"],
    snacks: ["Roasted chana + lemon water", "Fruit bowl + handful of nuts", "Sprouts chaat", "Buttermilk + roasted makhana"]
  };
  var EXAM_SPLIT = [["breakfast", 25], ["lunch", 30], ["snack", 10], ["dinner", 30], ["lateNight", 5]];

  function csvCellB13(value) {
    var s = String(value == null ? "" : value);
    return (s.indexOf(",") >= 0 || s.indexOf('"') >= 0 || s.indexOf("\n") >= 0) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function examMealPlan(input) {
    input = input || {};
    var days = Number(input.days);
    var total = Number(input.dailyKcal);
    if (!isFinite(days) || Math.floor(days) !== days || days < 1 || days > 14) throw new Error("Plan length must be a whole number of days between 1 and 14.");
    if (!isFinite(total) || total < 800 || total > 6000) throw new Error("Daily calorie target must be between 800 and 6000 kcal.");
    var kcalFor = {};
    EXAM_SPLIT.forEach(function (s) { kcalFor[s[0]] = Math.round(total * s[1] / 100); });
    var diet = String(input.diet || "eggetarian").toLowerCase();
    var T = { breakfasts: MEAL_TEMPLATES.breakfasts.slice(), lunches: MEAL_TEMPLATES.lunches.slice(), dinners: MEAL_TEMPLATES.dinners.slice(), snacks: MEAL_TEMPLATES.snacks.slice() };
    if (diet === "veg") { T.breakfasts[2] = "Oats porridge + paneer bhurji"; }
    else if (diet === "nonveg") { T.breakfasts[2] = "Oats porridge + boiled eggs"; T.lunches[1] = "Roti + chicken curry + salad + buttermilk"; T.dinners[0] = "Roti + egg curry + dal"; }
    else if (diet !== "eggetarian") throw new Error("Dietary preference must be veg, eggetarian or nonveg.");
    var rows = [];
    for (var i = 0; i < days; i++) {
      rows.push({
        day: i + 1,
        breakfast: T.breakfasts[i % T.breakfasts.length], breakfastKcal: kcalFor.breakfast,
        lunch: T.lunches[i % T.lunches.length], lunchKcal: kcalFor.lunch,
        snack: T.snacks[i % T.snacks.length], snackKcal: kcalFor.snack,
        dinner: T.dinners[(i + 1) % T.dinners.length], dinnerKcal: kcalFor.dinner,
        lateNightKcal: kcalFor.lateNight
      });
    }
    var head = ["Day", "Breakfast", "Breakfast kcal", "Lunch", "Lunch kcal", "Evening snack", "Snack kcal", "Dinner", "Dinner kcal", "Late-night kcal"];
    var csv = [head.join(",")].concat(rows.map(function (r) {
      return [r.day, r.breakfast, r.breakfastKcal, r.lunch, r.lunchKcal, r.snack, r.snackKcal, r.dinner, r.dinnerKcal, r.lateNightKcal].map(csvCellB13).join(",");
    })).join("\n");
    return { rows: rows, csv: csv, dailyKcal: Math.round(total) };
  }

  TK.register("exam-week-meal-planner", function (root) {
    var sh = shell(root,
      "A ready-made eating plan for exam week: simple, familiar hostel-style meals rotate day by day so you never have to decide what to eat mid-revision, and every meal carries a kcal budget from your daily target (breakfast 25%, lunch 30%, evening snack 10%, dinner 30%, late-night 5%). " +
      "The meals are <strong>examples</strong> — swap each one for whatever your mess or home actually serves that day, keeping the budget. Regular meals beat skipping food to study; this is planning help, not medical advice.",
      numField("f-days", "Days to plan (1 to 14)", 7, "1") +
      numField("f-kcal", "Your daily calorie target (kcal)", 2200, "10") +
      '<label class="fld"><span>Dietary preference</span><select class="f-diet"><option value="veg">Vegetarian</option><option value="eggetarian" selected>Eggetarian</option><option value="nonveg">Non-vegetarian</option></select></label>');
    function run() {
      try {
        var res = examMealPlan({ days: parseFloat(sh.wrap.querySelector(".f-days").value), dailyKcal: parseFloat(sh.wrap.querySelector(".f-kcal").value), diet: sh.wrap.querySelector(".f-diet").value });
        sh.out.innerHTML = statGridHTML([["Days planned", res.rows.length], ["Daily target", res.dailyKcal + " kcal"]]) +
          tableHTML(["Day", "Breakfast", "Lunch", "Snack", "Dinner"], res.rows.map(function (r) {
            return ["Day " + r.day, r.breakfast + " (" + r.breakfastKcal + ")", r.lunch + " (" + r.lunchKcal + ")", r.snack + " (" + r.snackKcal + ")", r.dinner + " (" + r.dinnerKcal + ")"];
          })) +
          "<p>Late-night study snack budget each day: " + res.rows[0].lateNightKcal + " kcal. Meal kcal = daily target × the meal's share (25/30/10/30/5).</p>";
        var btn = TK.el('<div class="btn-row"><button type="button" class="btn ghost">Download plan as CSV</button></div>');
        btn.querySelector("button").addEventListener("click", function () { TK.downloadText(res.csv, "exam-week-meal-plan.csv", "text/csv;charset=utf-8"); });
        sh.out.appendChild(btn);
      } catch (e) { showErr(sh.out, e); }
    }
    live(sh.wrap, run);
  }, makeLogic(examMealPlan, { examMealPlan: examMealPlan, templates: MEAL_TEMPLATES }));

  // ═══════════════ 7. Caffeine Intake Tracker ═══════════════
  // The user types each drink's mg per serving themselves (typical
  // examples are offered in the UI as editable starting points — brands
  // vary, so nothing here is presented as exact). The tool totals the
  // day and compares it with a daily limit the user sets.
  function parseCaffeineEntries(text) {
    if (text == null || String(text).trim() === "") throw new Error("Add at least one drink — one per line: name, caffeine per serving in mg, number of servings.");
    return String(text).split(/\r?\n/).filter(function (l) { return l.trim() !== ""; }).map(function (line, i) {
      var parts = line.split(",").map(function (p) { return p.trim(); });
      if (parts.length < 3) throw new Error("Line " + (i + 1) + " (\"" + line.trim() + "\") needs three parts: name, mg per serving, servings — separated by commas.");
      var servings = Number(parts[parts.length - 1]);
      var mg = Number(parts[parts.length - 2]);
      var name = parts.slice(0, parts.length - 2).join(", ");
      if (!name) throw new Error("Line " + (i + 1) + " has no drink name.");
      if (!isFinite(mg) || mg < 0) throw new Error("Caffeine for " + name + " must be 0 or more mg per serving.");
      if (!isFinite(servings) || servings <= 0) throw new Error("Servings for " + name + " must be more than 0.");
      return { name: name, mgPerServing: mg, servings: servings, totalMg: round2(mg * servings) };
    });
  }

  function caffeineTotal(input) {
    input = input || {};
    var entries = Array.isArray(input.entries) ? input.entries : parseCaffeineEntries(input.text);
    if (!entries.length) throw new Error("Add at least one drink first.");
    var limit = input.dailyLimitMg == null ? 400 : Number(input.dailyLimitMg);
    if (!isFinite(limit) || limit <= 0) throw new Error("Daily limit must be more than 0 mg — set your own, or use the 400 mg reference.");
    var totalMg = round2(entries.reduce(function (a, e) { return a + e.totalMg; }, 0));
    return { entries: entries, totalMg: totalMg, limitMg: limit, remainingMg: round2(limit - totalMg), percentOfLimit: round2(totalMg / limit * 100), over: totalMg > limit };
  }

  TK.register("caffeine-intake-tracker", function (root) {
    var sh = shell(root,
      "Add up the caffeine in your day. Type each drink with <strong>your own mg figure</strong> — the sample lines use widely published typical values (filter coffee ≈ 95 mg, instant coffee ≈ 62 mg, black tea ≈ 47 mg, cola ≈ 34 mg, energy drink ≈ 80 mg), but brands and cup sizes vary a lot, so edit them to match your drink or its label. " +
      "The comparison limit defaults to 400 mg, a commonly cited daily reference for healthy adults — change it to whatever you aim for. General information, not medical advice; pregnancy and some medicines call for much lower limits.",
      '<label class="fld"><span>Drinks (one per line: name, mg per serving, servings)</span><textarea class="f-text" rows="6">Filter coffee, 95, 2\nMasala chai, 47, 1\nCola, 34, 1</textarea></label>' +
      numField("f-limit", "Your daily limit (mg)", 400, "10"));
    function run() {
      try {
        var res = caffeineTotal({ text: sh.wrap.querySelector(".f-text").value, dailyLimitMg: parseFloat(sh.wrap.querySelector(".f-limit").value) });
        sh.out.innerHTML = statGridHTML([["Total caffeine", res.totalMg + " mg"], ["Of your limit", res.percentOfLimit + "%"], [res.over ? "Over by" : "Room left", Math.abs(res.remainingMg) + " mg"]]) +
          tableHTML(["Drink", "mg each", "Servings", "Total mg"], res.entries.map(function (e) { return [e.name, e.mgPerServing, e.servings, e.totalMg]; })) +
          working(["Each drink: mg per serving × servings. Day total = sum of all drinks = " + res.totalMg + " mg, which is " + res.percentOfLimit + "% of your " + res.limitMg + " mg limit."]);
      } catch (e) { showErr(sh.out, e); }
    }
    live(sh.wrap, run);
  }, makeLogic(caffeineTotal, { caffeineTotal: caffeineTotal, parseCaffeineEntries: parseCaffeineEntries }));

  // ═══════════════ 8. Study Break Stretch Timer ═══════════════
  // The deterministic part is the PLAN: rounds of study + break, with
  // the break split evenly across a fixed stretch sequence. The live
  // countdown in the UI just walks that plan.
  var STRETCHES = ["Neck rolls", "Shoulder shrugs", "Chest opener stretch", "Seated spinal twist", "Wrist and finger stretch", "Standing hip-flexor stretch"];

  // Split totalSeconds across count stretches as evenly as possible;
  // the first (totalSeconds mod count) stretches get one extra second.
  function stretchSplit(totalSeconds, count) {
    var total = Math.floor(Number(totalSeconds));
    var n = Math.floor(Number(count));
    if (!isFinite(total) || total <= 0) throw new Error("Break length must be more than 0 seconds.");
    if (!isFinite(n) || n < 1) throw new Error("There must be at least one stretch.");
    var base = Math.floor(total / n), rem = total - base * n, out = [];
    for (var i = 0; i < n; i++) out.push(base + (i < rem ? 1 : 0));
    return out;
  }

  function stretchPlan(input) {
    input = input || {};
    var study = Number(input.studyMinutes), brk = Number(input.breakMinutes), rounds = Number(input.rounds);
    if (!isFinite(study) || study < 5 || study > 180) throw new Error("Study block must be between 5 and 180 minutes.");
    if (!isFinite(brk) || brk < 1 || brk > 30) throw new Error("Break must be between 1 and 30 minutes.");
    if (!isFinite(rounds) || Math.floor(rounds) !== rounds || rounds < 1 || rounds > 12) throw new Error("Rounds must be a whole number between 1 and 12.");
    var breakSeconds = Math.round(brk * 60);
    var secs = stretchSplit(breakSeconds, STRETCHES.length);
    var stretches = STRETCHES.map(function (name, i) { return { name: name, seconds: secs[i] }; });
    var segments = [];
    for (var r = 1; r <= rounds; r++) {
      segments.push({ type: "study", round: r, minutes: study, seconds: Math.round(study * 60) });
      segments.push({ type: "break", round: r, minutes: brk, seconds: breakSeconds, stretches: stretches });
    }
    return { segments: segments, stretches: stretches, rounds: rounds, studyMinutes: study, breakMinutes: brk, totalMinutes: rounds * (study + brk), totalSeconds: rounds * (Math.round(study * 60) + breakSeconds) };
  }

  TK.register("study-break-stretch-timer", function (root) {
    var sh = shell(root,
      "The Pomodoro Timer runs plain focus sprints; this tool plans what happens <strong>inside the break</strong>: a fixed sequence of six stretches that exactly fills your break, round after round. " +
      "Set your study block, break length and rounds, press Start, and follow the plan — move gently, stop anything that hurts, and skip a stretch rather than forcing it.",
      numField("f-study", "Study block (minutes)", 50, "5") +
      numField("f-break", "Break (minutes)", 5, "1") +
      numField("f-rounds", "Rounds (1 to 12)", 3, "1") +
      '<div class="btn-row"><button type="button" class="btn primary f-start">Start</button>' +
      '<button type="button" class="btn ghost f-pause">Pause</button>' +
      '<button type="button" class="btn ghost f-reset">Reset</button></div>' +
      '<p class="b13-clock"><strong class="f-clock">—</strong> <span class="f-phase"></span></p>');
    var timer = { plan: null, seg: 0, left: 0, tick: null, running: false };
    function plan() { return stretchPlan({ studyMinutes: parseFloat(sh.wrap.querySelector(".f-study").value), breakMinutes: parseFloat(sh.wrap.querySelector(".f-break").value), rounds: parseFloat(sh.wrap.querySelector(".f-rounds").value) }); }
    function renderPlan() {
      try {
        var res = plan();
        sh.out.innerHTML = statGridHTML([["Session length", res.totalMinutes + " min"], ["Rounds", res.rounds], ["Per break", res.stretches.map(function (s) { return s.seconds; }).join("s + ") + "s"]]) +
          tableHTML(["Stretch", "Seconds in each break"], res.stretches.map(function (s) { return [s.name, s.seconds]; })) +
          working(["Break = " + res.breakMinutes + " min = " + (res.breakMinutes * 60) + " s, split as evenly as possible across the 6 stretches (the first stretches take the leftover seconds).",
            "Session = " + res.rounds + " × (study " + res.studyMinutes + " min + break " + res.breakMinutes + " min) = " + res.totalMinutes + " min."]);
        return res;
      } catch (e) { showErr(sh.out, e); return null; }
    }
    function showClock() {
      var clock = sh.wrap.querySelector(".f-clock"), phase = sh.wrap.querySelector(".f-phase");
      if (!timer.plan) { clock.textContent = "—"; phase.textContent = ""; return; }
      var seg = timer.plan.segments[timer.seg];
      if (!seg) { clock.textContent = "Done ✓"; phase.textContent = "Session complete — nice work."; return; }
      var label = seg.type === "study" ? "Study — round " + seg.round : "Break — round " + seg.round + ": follow the stretch list";
      clock.textContent = Math.floor(timer.left / 60) + ":" + ("0" + (timer.left % 60)).slice(-2);
      phase.textContent = label;
    }
    function stopTick() { if (timer.tick) clearInterval(timer.tick); timer.tick = null; timer.running = false; }
    function beep() {
      try {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        var ctx = new AC(), o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = 760; g.gain.setValueAtTime(0.15, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
        o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.4); o.onended = function () { ctx.close(); };
      } catch (e) {}
    }
    sh.wrap.querySelector(".f-start").addEventListener("click", function () {
      var res = renderPlan();
      if (!res) return;
      stopTick();
      timer.plan = res; timer.seg = 0; timer.left = res.segments[0].seconds; timer.running = true;
      timer.tick = setInterval(function () {
        timer.left--;
        if (timer.left <= 0) { timer.seg++; beep(); if (timer.plan.segments[timer.seg]) timer.left = timer.plan.segments[timer.seg].seconds; else stopTick(); }
        showClock();
      }, 1000);
      showClock();
    });
    sh.wrap.querySelector(".f-pause").addEventListener("click", function () {
      if (timer.running) { stopTick(); sh.wrap.querySelector(".f-pause").textContent = "Resume"; }
      else if (timer.plan && timer.plan.segments[timer.seg]) {
        timer.running = true; sh.wrap.querySelector(".f-pause").textContent = "Pause";
        timer.tick = setInterval(function () {
          timer.left--;
          if (timer.left <= 0) { timer.seg++; beep(); if (timer.plan.segments[timer.seg]) timer.left = timer.plan.segments[timer.seg].seconds; else stopTick(); }
          showClock();
        }, 1000);
      }
    });
    sh.wrap.querySelector(".f-reset").addEventListener("click", function () { stopTick(); timer.plan = null; showClock(); renderPlan(); });
    wrapInputsLive();
    function wrapInputsLive() {
      sh.wrap.querySelectorAll("input").forEach(function (el) { el.addEventListener("input", function () { if (!timer.running) renderPlan(); }); });
    }
    renderPlan();
  }, makeLogic(stretchPlan, { stretchPlan: stretchPlan, stretchSplit: stretchSplit, stretches: STRETCHES }));
})();
