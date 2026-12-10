// ToolKaro Batch 14 — Competitive exam planning (Plan cluster D).
// All 10 tools are category `exam`. Original code, no external assets.
// HONESTY: rank / percentile / score GOAL tools work ONLY from points
// the user pastes in (their past-year table or mock tests) and say so
// on the page — no real cut-off or rank table is hard-coded as fact.
// Eligibility checkers take USER-EDITABLE criteria rows with EXAMPLE
// presets clearly labelled "verify against the official notification".
// Differentiation:
//  - B13 age-for-exam-eligibility-checker: one generic age check only.
//    The Defence / Teaching checkers here check age (exactly, on a
//    user-entered reference date) + qualification level + attempts
//    together, per entry / post row.
//  - B14-exam rank-predictor-worksheet: analyses a result you have.
//    The JEE/NEET, GATE and CAT tools here plan BACKWARDS from a goal
//    using only your own entered conversion points.
(function () {
  "use strict";
  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function inr(n) { var r = round2(n); return "₹" + r.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
  function makeLogic(main, extra) { var fn = function () { return main.apply(null, arguments); }; Object.keys(extra || {}).forEach(function (k) { fn[k] = extra[k]; }); return fn; }
  function num(v, label, min) { var n = Number(v); if (!isFinite(n)) throw new Error(label + " must be a number."); if (min != null && n < min) throw new Error(label + " must be at least " + min + "."); return n; }
  function parseRows(text, what) {
    if (text == null || String(text).trim() === "") throw new Error("Add at least one row — " + what + ".");
    var rows = [];
    String(text).split(/\r?\n/).forEach(function (line, i) { if (!line.trim()) return; var parts = line.split(",").map(function (s) { return s.trim(); }); if (parts.length < 2 || !parts[0]) throw new Error("Line " + (i + 1) + " is incomplete — check the example format."); rows.push({ name: parts[0], parts: parts }); });
    if (!rows.length) throw new Error("Add at least one row.");
    return rows;
  }
  function tableHTML(headers, bodyRows) { return '<table class="inv-table"><thead><tr>' + headers.map(function (h) { return "<th>" + TK.esc(h) + "</th>"; }).join("") + "</tr></thead><tbody>" + bodyRows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + TK.esc(String(c == null ? "" : c)) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>"; }
  function statGrid(pairs) { return '<div class="stat-grid">' + pairs.map(function (p) { return '<div class="stat"><strong>' + TK.esc(String(p[1])) + "</strong><span>" + TK.esc(String(p[0])) + "</span></div>"; }).join("") + "</div>"; }
  function csvCell(v) { var s = String(v == null ? "" : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function toCSV(rows) { return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\n"); }
  function csvButtons(out, text, filename) { var row = TK.el('<div class="btn-row"><button type="button" class="btn ghost c">Copy result</button><button type="button" class="btn ghost d">Download CSV</button></div>'); row.querySelector(".c").addEventListener("click", function () { if (navigator.clipboard) navigator.clipboard.writeText(text); TK.toast("Copied to clipboard"); }); row.querySelector(".d").addEventListener("click", function () { TK.downloadText(text, filename, "text/csv;charset=utf-8"); }); out.appendChild(row); }
  function rowsShell(root, opts) {
    var wrap = TK.el('<div class="b14-tool"><p class="note">' + opts.note + "</p>" + '<div class="calc-fields b14-fields"></div>' + '<label class="fld"><span>' + TK.esc(opts.rowsLabel) + '</span><textarea class="b14-rows" rows="7"></textarea></label>' + '<div class="btn-row"><button type="button" class="btn primary b14-run">' + TK.esc(opts.runLabel || "Calculate") + "</button></div>" + '<div class="b14-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var fw = wrap.querySelector(".b14-fields");
    (opts.fields || []).forEach(function (f) {
      var fld = TK.el('<label class="fld"><span>' + TK.esc(f.label) + '</span><input type="' + (f.type || "number") + '" class="f-' + f.id + '" value="' + TK.esc(String(f.def)) + '" step="any"></label>');
      fw.appendChild(fld);
    });
    var ta = wrap.querySelector(".b14-rows"); ta.value = opts.sample;
    var out = wrap.querySelector(".b14-out");
    function run() { try { var vals = {}; (opts.fields || []).forEach(function (f) { vals[f.id] = f.type === "text" || f.type === "date" ? wrap.querySelector(".f-" + f.id).value : parseFloat(wrap.querySelector(".f-" + f.id).value); }); opts.run(ta.value, vals, out); } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; } }
    wrap.querySelector(".b14-run").addEventListener("click", run); run();
    return { run: run };
  }
  // Linear interpolation on sorted [x,y] points; extrapolates with the
  // nearest pair and flags it, never invents points.
  function interpolate(points, x) {
    if (points.length < 2) throw new Error("Add at least two data points so a line can be drawn between them.");
    var sorted = points.slice().sort(function (a, b) { return a[0] - b[0]; });
    for (var i = 0; i < sorted.length; i++) { if (sorted[i][0] === x) return { y: round2(sorted[i][1]), extrapolated: false, low: sorted[i], high: sorted[i] }; }
    var extrapolated = x < sorted[0][0] || x > sorted[sorted.length - 1][0];
    var lo, hi;
    if (x < sorted[0][0]) { lo = sorted[0]; hi = sorted[1]; }
    else if (x > sorted[sorted.length - 1][0]) { lo = sorted[sorted.length - 2]; hi = sorted[sorted.length - 1]; }
    else { for (var j = 0; j < sorted.length - 1; j++) { if (x >= sorted[j][0] && x <= sorted[j + 1][0]) { lo = sorted[j]; hi = sorted[j + 1]; break; } } }
    if (hi[0] === lo[0]) throw new Error("Two points share the same first value — each first value must be different.");
    var y = lo[1] + (x - lo[0]) * (hi[1] - lo[1]) / (hi[0] - lo[0]);
    return { y: round2(y), extrapolated: extrapolated, low: lo, high: hi };
  }
  function parsePoints(text, what) {
    return parseRows(text, what).map(function (r) { var a = Number(r.parts[0]), b = Number(r.parts[1]); if (!isFinite(a) || !isFinite(b)) throw new Error("Point \"" + r.name + "\" needs two numbers."); return [a, b]; });
  }
  function parseDate(s, label) {
    var m = String(s == null ? "" : s).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) throw new Error(label + " must be written as YYYY-MM-DD.");
    var d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) throw new Error(label + " is not a real calendar date.");
    return d;
  }
  function ageOn(dobStr, refStr) {
    var dob = parseDate(dobStr, "Date of birth"), ref = parseDate(refStr, "Reference date");
    if (dob > ref) throw new Error("Date of birth must be on or before the reference date.");
    var years = ref.getUTCFullYear() - dob.getUTCFullYear();
    var months = ref.getUTCMonth() - dob.getUTCMonth();
    var days = ref.getUTCDate() - dob.getUTCDate();
    if (days < 0) { months -= 1; var prev = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), 0)); days += prev.getUTCDate(); }
    if (months < 0) { years -= 1; months += 12; }
    return { years: years, months: months, days: days, text: years + " years, " + months + " months, " + days + " days" };
  }
  var QUAL = "Qualification levels: 1 = Class 10, 2 = Class 12, 3 = Diploma, 4 = Graduate, 5 = Postgraduate.";
  function eligibility(input, kind) {
    input = input || {};
    var age = ageOn(input.dob, input.refDate);
    var qual = num(input.qualLevel, "Your qualification level", 1);
    var attempts = num(input.attemptsUsed == null ? 0 : input.attemptsUsed, "Attempts already used", 0);
    var rows = parseRows(input.rows, "one line per " + kind + ": Name, Min age, Max age, Min qualification level, Max attempts (blank = no limit)").map(function (r) {
      var minAge = Number(r.parts[1]), maxAge = Number(r.parts[2]), minQual = Number(r.parts[3]);
      if (!isFinite(minAge) || !isFinite(maxAge) || maxAge < minAge) throw new Error("Age limits for " + r.name + " need a Min age and a Max age at or above it.");
      if (!isFinite(minQual)) throw new Error("Minimum qualification level for " + r.name + " must be a number (see the levels below).");
      var maxAtt = r.parts[4] == null || r.parts[4] === "" ? null : Number(r.parts[4]);
      if (maxAtt != null && (!isFinite(maxAtt) || maxAtt < 0)) throw new Error("Max attempts for " + r.name + " must be 0 or more, or blank for no limit.");
      var reasons = [];
      if (age.years < minAge) reasons.push("Age " + age.years + " is below the minimum " + minAge + " (completed years on the reference date).");
      if (age.years > maxAge) reasons.push("Age " + age.years + " is above the maximum " + maxAge + " (completed years on the reference date).");
      if (qual < minQual) reasons.push("Qualification level " + qual + " is below the required level " + minQual + ".");
      if (maxAtt != null && attempts >= maxAtt) reasons.push("Attempts used (" + attempts + ") have reached the maximum " + maxAtt + ".");
      return { name: r.name, minAge: minAge, maxAge: maxAge, minQual: minQual, maxAttempts: maxAtt, eligible: reasons.length === 0, reasons: reasons };
    });
    return { age: age, qualLevel: qual, attemptsUsed: attempts, rows: rows, eligibleCount: rows.filter(function (r) { return r.eligible; }).length };
  }
  function eligRender(root, cfg) {
    rowsShell(root, {
      note: cfg.note,
      rowsLabel: cfg.rowsLabel,
      sample: cfg.sample,
      fields: [
        { id: "dob", label: "Your date of birth (YYYY-MM-DD)", type: "text", def: cfg.dob },
        { id: "refDate", label: "Reference date from the notification (YYYY-MM-DD) — age is counted on this date", type: "text", def: cfg.ref },
        { id: "qualLevel", label: "Your qualification level (1 Class 10 · 2 Class 12 · 3 Diploma · 4 Graduate · 5 PG)", def: cfg.qual },
        { id: "attemptsUsed", label: "Attempts you have already used", def: 0 }
      ],
      runLabel: "Check eligibility",
      run: function (text, vals, out) {
        var r = cfg.logic({ dob: vals.dob, refDate: vals.refDate, qualLevel: vals.qualLevel, attemptsUsed: vals.attemptsUsed, rows: text });
        out.innerHTML = statGrid([["Your age on the reference date", r.age.text], ["Eligible entries", r.eligibleCount + " of " + r.rows.length]]) +
          "<p>Age is counted in <strong>completed years</strong> on the reference date you entered: someone whose birthday falls exactly on that date has just completed that year of age. " + QUAL + "</p>" +
          tableHTML(["Entry / post", "Age window", "Min qual level", "Max attempts", "Verdict"], r.rows.map(function (x) { return [x.name, x.minAge + "–" + x.maxAge, x.minQual, x.maxAttempts == null ? "No limit entered" : x.maxAttempts, x.eligible ? "Eligible on the values entered" : "Not eligible — " + x.reasons.join(" ")]; })) +
          "<p class='muted'><strong>Example values only.</strong> Age limits, qualifications, relaxations (category, ex-serviceman, PwD) and attempt rules change with every notification — always verify against the official notification for the exact post before applying. This checker applies only the three checks you entered: age, qualification level and attempts.</p>";
        csvButtons(out, toCSV([["Entry", "Min age", "Max age", "Min qual level", "Max attempts", "Eligible"]].concat(r.rows.map(function (x) { return [x.name, x.minAge, x.maxAge, x.minQual, x.maxAttempts == null ? "" : x.maxAttempts, x.eligible ? "Yes" : "No"]; }))), cfg.csvName);
      }
    });
  }

  // ═══ 1. UPSC Study Hours Planner ═══
  // Rows: Subject or phase, Weight. Shares are proportional; the last
  // row takes the rounding remainder so hours sum EXACTLY to the week.
  function upscPlan(input) {
    input = input || {};
    var weekly = num(input.weeklyHours, "Weekly study hours", 0.01);
    var rows = parseRows(input.rows, "one line per subject or phase: Subject, Weight (e.g. Polity, 2)").map(function (r) {
      var w = Number(r.parts[1]); if (!isFinite(w) || w <= 0) throw new Error("Weight for " + r.name + " must be more than 0.");
      return { name: r.name, weight: w };
    });
    var sumW = rows.reduce(function (a, r) { return a + r.weight; }, 0);
    var allocated = 0;
    rows.forEach(function (r, i) {
      if (i === rows.length - 1) r.hours = round2(weekly - allocated);
      else { r.hours = round2(weekly * r.weight / sumW); allocated = round2(allocated + r.hours); }
      r.dailyAvg = round2(r.hours / 7); r.sharePct = round2(r.hours / weekly * 100);
    });
    var csv = toCSV([["Subject / phase", "Weight", "Hours per week", "Share %", "Average hours per day"]].concat(rows.map(function (r) { return [r.name, r.weight, r.hours, r.sharePct, r.dailyAvg]; })));
    return { rows: rows, weeklyHours: round2(weekly), totalAllocated: round2(rows.reduce(function (a, r) { return a + r.hours; }, 0)), totalWeight: sumW, csv: csv };
  }
  TK.register("upsc-study-hours-planner", function (root) {
    rowsShell(root, {
      note: "Split your <strong>weekly study hours</strong> across the subjects and phases <em>you</em> list — Prelims subjects, Mains papers, optional, revision, answer writing — by the weights you give them. The last row absorbs rounding so the plan always adds up to exactly your weekly total.",
      rowsLabel: "One line per subject or phase — Subject, Weight (bigger weight = more hours)",
      sample: "Polity,2\nHistory,2\nGeography,1\nEconomy,1\nOptional,2\nAnswer writing,1\nRevision,1",
      fields: [{ id: "weeklyHours", label: "Study hours available per week", def: 60 }],
      runLabel: "Split my week",
      run: function (text, vals, out) {
        var r = upscPlan({ weeklyHours: vals.weeklyHours, rows: text });
        out.innerHTML = statGrid([["Weekly total", r.weeklyHours + " hrs"], ["Subjects / phases", r.rows.length], ["Allocated (check)", r.totalAllocated + " hrs"]]) +
          "<p>Formula: Hours = weekly total × weight ÷ " + r.totalWeight + " (total weights). " + r.rows.map(function (x) { return TK.esc(x.name) + ": " + r.weeklyHours + " × " + x.weight + " ÷ " + r.totalWeight + " ≈ <strong>" + x.hours + " hrs</strong>"; }).join(" · ") + ". The final row is adjusted by a few minutes so the column sums to exactly " + r.weeklyHours + " hrs.</p>" +
          tableHTML(["Subject / phase", "Weight", "Hours / week", "Share", "Avg / day"], r.rows.map(function (x) { return [x.name, x.weight, x.hours, x.sharePct + "%", x.dailyAvg + " hrs"]; })) +
          "<p class='muted'>Assumption: weights are your judgement of syllabus size and weakness, not a prescribed UPSC split — no official body publishes one. Re-weight after each mock test instead of following this split all year.</p>";
        csvButtons(out, r.csv, "upsc-study-hours-plan.csv");
      }
    });
  }, makeLogic(upscPlan, { upscPlan: upscPlan }));

  // ═══ 2. SSC and Banking Exam Marks Planner ═══
  // Rows: Section, Weight, Accuracy %, Marks per correct, Negative per
  // wrong. Expected score per attempt = acc*m - (1-acc)*neg.
  function sscPlan(input) {
    input = input || {};
    var target = num(input.targetScore, "Target score", 0.01);
    var rows = parseRows(input.rows, "one line per section: Section, Weight, Accuracy %, Marks per correct answer, Negative marks per wrong answer").map(function (r) {
      if (r.parts.length < 5) throw new Error("Section \"" + r.name + "\" needs 5 parts: Section, Weight, Accuracy %, Marks per correct, Negative per wrong.");
      var w = Number(r.parts[1]), acc = Number(r.parts[2]), mpc = Number(r.parts[3]), neg = Number(r.parts[4]);
      if (!isFinite(w) || w <= 0) throw new Error("Weight for " + r.name + " must be more than 0.");
      if (!isFinite(acc) || acc <= 0 || acc > 100) throw new Error("Accuracy for " + r.name + " must be between 1 and 100%.");
      if (!isFinite(mpc) || mpc <= 0) throw new Error("Marks per correct answer for " + r.name + " must be more than 0.");
      if (!isFinite(neg) || neg < 0) throw new Error("Negative marks for " + r.name + " must be 0 or more.");
      var perAttempt = round2(acc / 100 * mpc - (1 - acc / 100) * neg);
      if (perAttempt <= 0) throw new Error("At " + acc + "% accuracy, each attempt in " + r.name + " earns " + perAttempt + " marks on average — negative marking wipes out the gains. Raise accuracy or skip more questions there.");
      return { name: r.name, weight: w, accuracy: acc, marksPerCorrect: mpc, negative: neg, expectedPerAttempt: perAttempt };
    });
    var sumW = rows.reduce(function (a, r) { return a + r.weight; }, 0);
    rows.forEach(function (r) {
      r.targetShare = round2(target * r.weight / sumW);
      r.attemptsNeeded = Math.ceil(r.targetShare / r.expectedPerAttempt);
      r.expectedCorrect = round2(r.attemptsNeeded * r.accuracy / 100);
      r.expectedScore = round2(r.attemptsNeeded * r.expectedPerAttempt);
    });
    var csv = toCSV([["Section", "Weight", "Target share", "Accuracy %", "Expected marks per attempt", "Attempts needed", "Expected score"]].concat(rows.map(function (r) { return [r.name, r.weight, r.targetShare, r.accuracy, r.expectedPerAttempt, r.attemptsNeeded, r.expectedScore]; })));
    return { rows: rows, targetScore: round2(target), totalWeight: sumW, totalAttempts: rows.reduce(function (a, r) { return a + r.attemptsNeeded; }, 0), csv: csv };
  }
  TK.register("ssc-banking-exam-marks-planner", function (root) {
    rowsShell(root, {
      note: "Work <strong>backwards from a target score</strong>: the target is split across sections by your weights, then each section's <strong>accuracy</strong> and <strong>negative marking</strong> (both entered by you) turn its share into the number of questions you must attempt. No section pattern or cut-off is assumed — every number below is yours.",
      rowsLabel: "One line per section — Section, Weight, Your accuracy %, Marks per correct answer, Negative marks per wrong answer",
      sample: "Reasoning,1,80,1,0.25\nQuant,1,75,1,0.25\nEnglish,1,70,1,0.25\nGeneral Awareness,1,60,1,0.25",
      fields: [{ id: "targetScore", label: "Target score you are planning for (in the exam's own marks)", def: 140 }],
      runLabel: "Plan my attempts",
      run: function (text, vals, out) {
        var r = sscPlan({ targetScore: vals.targetScore, rows: text });
        out.innerHTML = statGrid([["Target score", r.targetScore], ["Total attempts needed", r.totalAttempts], ["Sections", r.rows.length]]) +
          "<p>Formula per section: Target share = " + r.targetScore + " × weight ÷ " + r.totalWeight + ". Expected marks per attempt = accuracy × marks per correct − (1 − accuracy) × negative. Attempts needed = target share ÷ expected marks per attempt, rounded up. " +
          r.rows.map(function (x) { return TK.esc(x.name) + ": share " + x.targetShare + ", per attempt " + x.expectedPerAttempt + ", so <strong>" + x.attemptsNeeded + " attempts</strong> (≈" + x.expectedCorrect + " correct)"; }).join(" · ") + ".</p>" +
          tableHTML(["Section", "Target share", "Accuracy", "Per attempt", "Attempts needed", "Expected score"], r.rows.map(function (x) { return [x.name, x.targetShare, x.accuracy + "%", x.expectedPerAttempt, x.attemptsNeeded, x.expectedScore]; })) +
          "<p class='muted'>Check the attempts against the number of questions actually in each section of your paper — if a section needs more attempts than it has questions, the target share, the accuracy or the target itself has to change. Accuracy should come from your own recent mocks, not a guess.</p>";
        csvButtons(out, r.csv, "ssc-banking-marks-plan.csv");
      }
    });
  }, makeLogic(sscPlan, { sscPlan: sscPlan }));

  // ═══ 3. JEE and NEET Rank Goal Planner ═══
  function jeeNeetPlan(input) {
    input = input || {};
    var targetRank = num(input.targetRank, "Target rank", 1);
    var points = parsePoints(input.points, "one line per point from YOUR table: Rank, Marks");
    var r = interpolate(points, targetRank);
    return { targetRank: targetRank, marksNeeded: r.y, extrapolated: r.extrapolated, bracketLow: r.low, bracketHigh: r.high, points: points.slice().sort(function (a, b) { return a[0] - b[0]; }) };
  }
  TK.register("jee-neet-rank-goal-planner", function (root) {
    rowsShell(root, {
      note: "<strong>Estimate from YOUR entered data — not a prediction of real cut-offs.</strong> Paste rank-vs-marks points <em>you</em> trust (a past-year table you have checked, or your own mock-test ranks and marks) and set a target rank; the tool draws a straight line between your two nearest points to estimate the marks to aim for. This page hard-codes no rank table, because ranks for the same marks change every year and session.",
      rowsLabel: "Your points — one line per point: Rank, Marks (from your past-year table or your mocks)",
      sample: "100,285\n500,262\n1000,246\n5000,205\n10000,178",
      fields: [{ id: "targetRank", label: "Target rank you are aiming for", def: 750 }],
      runLabel: "Estimate marks to aim for",
      run: function (text, vals, out) {
        var r = jeeNeetPlan({ targetRank: vals.targetRank, points: text });
        out.innerHTML = statGrid([["Target rank", r.targetRank], ["Marks to aim for (estimate)", r.marksNeeded], ["Based on", "Your " + r.points.length + " points only"]]) +
          "<p>Formula (linear interpolation between your nearest points): Marks = " + r.bracketLow[1] + " + (" + r.targetRank + " − " + r.bracketLow[0] + ") × (" + r.bracketHigh[1] + " − " + r.bracketLow[1] + ") ÷ (" + r.bracketHigh[0] + " − " + r.bracketLow[0] + ") = <strong>" + r.marksNeeded + "</strong>." +
          (r.extrapolated ? " <strong>Warning:</strong> your target rank is outside the range of points you entered, so this extends the nearest line — treat it as a rough direction, not a target." : "") + "</p>" +
          tableHTML(["Rank (your data)", "Marks (your data)"], r.points.map(function (p) { return [p[0], p[1]]; })) +
          "<p class='muted'>This is an estimate from the points you entered, <strong>not a prediction</strong> of this year's cut-off, qualifying marks or counselling outcome. Add more of your own points near your target rank to make the line more honest.</p>";
        csvButtons(out, toCSV([["Target rank", "Estimated marks to aim for", "Extrapolated"]].concat([[r.targetRank, r.marksNeeded, r.extrapolated ? "Yes" : "No"]])), "jee-neet-rank-goal.csv");
      }
    });
  }, makeLogic(jeeNeetPlan, { jeeNeetPlan: jeeNeetPlan, interpolate: interpolate }));

  // ═══ 4. GATE Score Goal Worksheet ═══
  // Points: Marks in your paper, Normalised score (out of 1000) — both
  // user-entered from their own paper / mock / previous attempt.
  function gatePlan(input) {
    input = input || {};
    var targetScore = num(input.targetScore, "Target GATE score (out of 1000)", 1);
    if (targetScore > 1000) throw new Error("Target GATE score must be between 1 and 1000.");
    var points = parsePoints(input.points, "one line per point from YOUR data: Marks in your paper, Normalised score out of 1000");
    var r = interpolate(points.map(function (p) { return [p[1], p[0]]; }), targetScore);
    return { targetScore: targetScore, marksNeeded: r.y, extrapolated: r.extrapolated, bracketLow: r.low, bracketHigh: r.high };
  }
  TK.register("gate-score-goal-worksheet", function (root) {
    rowsShell(root, {
      note: "<strong>Marks are not the score.</strong> In multi-session papers GATE <em>normalises</em> marks across sessions, then converts them to a score out of 1000 — so the same marks can give different scores in different sessions and years. <strong>Estimate from YOUR entered data — not a prediction.</strong> Paste marks-vs-score points you actually know (your own previous attempt, your paper's published data, or a mock provider's conversion) and set a target score; the tool interpolates the marks to aim for in <em>your</em> paper.",
      rowsLabel: "Your points — one line per point: Marks in your paper, Normalised score (out of 1000)",
      sample: "40,420\n55,580\n70,735\n85,880",
      fields: [{ id: "targetScore", label: "Target GATE score (out of 1000)", def: 650 }],
      runLabel: "Estimate marks to aim for",
      run: function (text, vals, out) {
        var r = gatePlan({ targetScore: vals.targetScore, points: text });
        out.innerHTML = statGrid([["Target score", r.targetScore + " / 1000"], ["Marks to aim for (estimate)", r.marksNeeded], ["Based on", "Your entered points only"]]) +
          "<p>How normalisation works, in plain words: if your session's paper was harder, its marks are scaled up (and an easier session's scaled down) using the top performers and the average of each session — that gives normalised marks, which are then stretched onto the 0–1000 score scale. That is why planning in <em>score</em> and converting back to marks for your paper, as here, is safer than copying someone else's marks.</p>" +
          "<p>Formula (interpolation between your nearest points): Marks = " + r.bracketLow[1] + " + (" + r.targetScore + " − " + r.bracketLow[0] + ") × (" + r.bracketHigh[1] + " − " + r.bracketLow[1] + ") ÷ (" + r.bracketHigh[0] + " − " + r.bracketLow[0] + ") = <strong>" + r.marksNeeded + "</strong>." + (r.extrapolated ? " <strong>Warning:</strong> your target is outside your entered points — this extends the nearest line." : "") + "</p>" +
          "<p class='muted'>Estimate from your data only — not a prediction of this year's normalisation, qualifying marks or PSU / IIT cut-offs, none of which are hard-coded here.</p>";
        csvButtons(out, toCSV([["Target score (of 1000)", "Estimated marks needed", "Extrapolated"], [r.targetScore, r.marksNeeded, r.extrapolated ? "Yes" : "No"]]), "gate-score-goal.csv");
      }
    });
  }, makeLogic(gatePlan, { gatePlan: gatePlan, interpolate: interpolate }));

  // ═══ 5. CAT Percentile Goal Planner ═══
  function catPlan(input) {
    input = input || {};
    var targetPct = num(input.targetPercentile, "Target percentile", 0.01);
    if (targetPct > 100) throw new Error("Target percentile must be between 0 and 100.");
    var points = parsePoints(input.points, "one line per point from YOUR data: Score, Percentile");
    var r = interpolate(points.map(function (p) { return [p[1], p[0]]; }), targetPct);
    return { targetPercentile: targetPct, scoreNeeded: r.y, extrapolated: r.extrapolated, bracketLow: r.low, bracketHigh: r.high };
  }
  TK.register("cat-percentile-goal-planner", function (root) {
    rowsShell(root, {
      note: "<strong>Estimate from YOUR entered data — not a prediction of real cut-offs.</strong> A percentile is a rank position, not a mark: the score it needs changes with every slot and year. Paste score-vs-percentile points <em>you</em> trust (your mock provider's table or a past-year table you have checked), set a target percentile, and the tool interpolates the score to aim for. No CAT score table is hard-coded here.",
      rowsLabel: "Your points — one line per point: Score, Percentile (from your mock provider or a table you checked)",
      sample: "60,85\n80,92\n100,97\n120,99",
      fields: [{ id: "targetPercentile", label: "Target percentile", def: 95 }],
      runLabel: "Estimate score to aim for",
      run: function (text, vals, out) {
        var r = catPlan({ targetPercentile: vals.targetPercentile, points: text });
        out.innerHTML = statGrid([["Target percentile", r.targetPercentile], ["Score to aim for (estimate)", r.scoreNeeded], ["Based on", "Your entered points only"]]) +
          "<p>Formula (linear interpolation between your nearest points): Score = " + r.bracketLow[1] + " + (" + r.targetPercentile + " − " + r.bracketLow[0] + ") × (" + r.bracketHigh[1] + " − " + r.bracketLow[1] + ") ÷ (" + r.bracketHigh[0] + " − " + r.bracketLow[0] + ") = <strong>" + r.scoreNeeded + "</strong>." + (r.extrapolated ? " <strong>Warning:</strong> your target is outside your entered points — this extends the nearest line." : "") + "</p>" +
          "<p class='muted'>Next step: split this score across VARC, DILR and QA using your own mock accuracy — the SSC and Banking Marks Planner in this category does that split. This estimate says nothing about any institute's actual call cut-offs.</p>";
        csvButtons(out, toCSV([["Target percentile", "Estimated score needed", "Extrapolated"], [r.targetPercentile, r.scoreNeeded, r.extrapolated ? "Yes" : "No"]]), "cat-percentile-goal.csv");
      }
    });
  }, makeLogic(catPlan, { catPlan: catPlan, interpolate: interpolate }));

  // ═══ 6. State PSC Exam Calendar Maker ═══
  function pscCalendar(input) {
    input = input || {};
    var start = parseDate(input.startDate, "Preparation start date");
    var rows = parseRows(input.rows, "one line per milestone: Milestone, Date (YYYY-MM-DD)").map(function (r) {
      var d = parseDate(r.parts[1], "Date for " + r.name);
      return { name: r.name, date: r.parts[1], time: d.getTime(), daysFromStart: Math.round((d - start) / 86400000), weeksFromStart: round2(Math.round((d - start) / 86400000) / 7) };
    }).sort(function (a, b) { return a.time - b.time; });
    var months = [], byMonth = {};
    rows.forEach(function (r) { var key = r.date.slice(0, 7); if (!byMonth[key]) { byMonth[key] = { month: key, items: [] }; months.push(byMonth[key]); } byMonth[key].items.push(r); });
    months.sort(function (a, b) { return a.month < b.month ? -1 : 1; });
    var csv = toCSV([["Month", "Milestone", "Date", "Days from start", "Weeks from start"]].concat(rows.map(function (r) { return [r.date.slice(0, 7), r.name, r.date, r.daysFromStart, r.weeksFromStart]; })));
    return { startDate: input.startDate, rows: rows, months: months, spanDays: rows.length ? rows[rows.length - 1].daysFromStart : 0, csv: csv };
  }
  TK.register("state-psc-exam-calendar-maker", function (root) {
    rowsShell(root, {
      note: "Turn the milestones <em>you</em> enter — notification, application deadline, prelims, mains, interview, your own revision deadlines — into a <strong>month-by-month preparation calendar</strong> counted from your start date. All date arithmetic uses only the explicit dates you type; the tool never assumes an exam date for you.",
      rowsLabel: "One line per milestone — Milestone, Date (YYYY-MM-DD)",
      sample: "Notification expected,2026-02-01\nApplication deadline,2026-02-28\nSyllabus first pass done,2026-04-30\nPrelims,2026-06-14\nMains,2026-09-20",
      fields: [{ id: "startDate", label: "Preparation start date (YYYY-MM-DD)", type: "text", def: "2026-01-05" }],
      runLabel: "Make my calendar",
      run: function (text, vals, out) {
        var r = pscCalendar({ startDate: vals.startDate, rows: text });
        out.innerHTML = statGrid([["Milestones", r.rows.length], ["Months covered", r.months.length], ["Days to the last milestone", r.spanDays]]) +
          r.months.map(function (m) { return "<p><strong>" + TK.esc(m.month) + "</strong></p>" + tableHTML(["Milestone", "Date", "Days from start", "Weeks from start"], m.items.map(function (x) { return [x.name, x.date, x.daysFromStart, x.weeksFromStart]; })); }).join("") +
          "<p class='muted'>Milestones before your start date show negative day counts — move the start date earlier or fix the milestone date. Put your own revision and mock-test deadlines in as milestones so the calendar shows preparation, not just the commission's dates.</p>";
        csvButtons(out, r.csv, "state-psc-calendar.csv");
      }
    });
  }, makeLogic(pscCalendar, { pscCalendar: pscCalendar }));

  // ═══ 7. Scholarship Exam Finder Worksheet ═══
  function scholarshipFinder(input) {
    input = input || {};
    var age = num(input.age, "Your age (completed years)", 0);
    var qual = num(input.qualLevel, "Your qualification level", 1);
    var rows = parseRows(input.rows, "one line per exam: Exam name, Deadline (YYYY-MM-DD), Min age, Max age, Min qualification level").map(function (r) {
      if (r.parts.length < 5) throw new Error("Exam \"" + r.name + "\" needs 5 parts: Exam, Deadline, Min age, Max age, Min qualification level.");
      parseDate(r.parts[1], "Deadline for " + r.name);
      var minAge = Number(r.parts[2]), maxAge = Number(r.parts[3]), minQual = Number(r.parts[4]);
      if (!isFinite(minAge) || !isFinite(maxAge) || maxAge < minAge) throw new Error("Age limits for " + r.name + " need a Min age and a Max age at or above it.");
      if (!isFinite(minQual)) throw new Error("Minimum qualification level for " + r.name + " must be a number.");
      var reasons = [];
      if (age < minAge) reasons.push("Age below " + minAge);
      if (age > maxAge) reasons.push("Age above " + maxAge);
      if (qual < minQual) reasons.push("Qualification below level " + minQual);
      return { name: r.name, deadline: r.parts[1], minAge: minAge, maxAge: maxAge, minQual: minQual, match: reasons.length === 0, reasons: reasons };
    }).sort(function (a, b) { return a.deadline < b.deadline ? -1 : a.deadline > b.deadline ? 1 : 0; });
    var csv = toCSV([["Exam", "Deadline", "Min age", "Max age", "Min qual level", "Matches your entered profile"]].concat(rows.map(function (r) { return [r.name, r.deadline, r.minAge, r.maxAge, r.minQual, r.match ? "Yes" : "No — " + r.reasons.join("; ")]; })));
    return { rows: rows, matchCount: rows.filter(function (r) { return r.match; }).length, csv: csv };
  }
  TK.register("scholarship-exam-finder-worksheet", function (root) {
    rowsShell(root, {
      note: "A <strong>shortlist organiser — not a search engine</strong>: you enter the scholarship exams you have found (from official portals and notices) with <em>their</em> age and qualification criteria, and your own age and qualification level — the sheet flags which ones match your entered profile and sorts everything by <strong>deadline</strong> so nothing is missed. No scholarship list or criteria are hard-coded here. " + QUAL,
      rowsLabel: "One line per exam — Exam name, Deadline (YYYY-MM-DD), Min age, Max age, Min qualification level",
      sample: "State Merit Scholarship,2026-03-31,16,25,2\nNational Talent Award,2026-02-15,14,18,1\nPG Research Grant Exam,2026-04-10,21,30,5",
      fields: [{ id: "age", label: "Your age (completed years)", def: 19 }, { id: "qualLevel", label: "Your qualification level (1 Class 10 · 2 Class 12 · 3 Diploma · 4 Graduate · 5 PG)", def: 2 }],
      runLabel: "Build my shortlist",
      run: function (text, vals, out) {
        var r = scholarshipFinder({ age: vals.age, qualLevel: vals.qualLevel, rows: text });
        out.innerHTML = statGrid([["Exams listed", r.rows.length], ["Matching your profile", r.matchCount], ["Earliest deadline", r.rows.length ? r.rows[0].deadline : "—"]]) +
          tableHTML(["Exam", "Deadline", "Age window", "Min qual", "Match?"], r.rows.map(function (x) { return [x.name, x.deadline, x.minAge + "–" + x.maxAge, x.minQual, x.match ? "Yes — matches" : "No — " + x.reasons.join("; ")]; })) +
          "<p class='muted'>A match only means the two criteria you entered line up — income limits, category, domicile, marks and documents are not checked here. Open each exam's official notice from the sheet and confirm every condition before applying.</p>";
        csvButtons(out, r.csv, "scholarship-exam-shortlist.csv");
      }
    });
  }, makeLogic(scholarshipFinder, { scholarshipFinder: scholarshipFinder }));

  // ═══ 8. Olympiad Practice Score Tracker ═══
  function olympiadTracker(input) {
    var text = typeof input === "string" ? input : (input && input.rows);
    var rows = parseRows(text, "one line per practice test: Test or date, Subject, Score, Max score").map(function (r) {
      if (r.parts.length < 4) throw new Error("Row \"" + r.name + "\" needs 4 parts: Test, Subject, Score, Max score.");
      var score = Number(r.parts[2]), max = Number(r.parts[3]);
      if (!isFinite(score) || score < 0) throw new Error("Score for " + r.name + " must be 0 or more.");
      if (!isFinite(max) || max <= 0 || score > max) throw new Error("Max score for " + r.name + " must be more than 0 and at least the score.");
      return { test: r.name, subject: r.parts[1], score: score, max: max, pct: round2(score / max * 100) };
    });
    var bySubject = {}, order = [];
    rows.forEach(function (r) { if (!bySubject[r.subject]) { bySubject[r.subject] = { subject: r.subject, tests: 0, score: 0, max: 0 }; order.push(r.subject); } var s = bySubject[r.subject]; s.tests++; s.score += r.score; s.max += r.max; });
    var subjects = order.map(function (k) { var s = bySubject[k]; s.avgPct = round2(s.score / s.max * 100); return s; });
    var best = subjects.slice().sort(function (a, b) { return b.avgPct - a.avgPct; })[0];
    var totalScore = rows.reduce(function (a, r) { return a + r.score; }, 0), totalMax = rows.reduce(function (a, r) { return a + r.max; }, 0);
    var half = Math.floor(rows.length / 2);
    var trend = null;
    if (rows.length >= 2 && half >= 1) {
      var first = rows.slice(0, half), second = rows.slice(half);
      var pctOf = function (arr) { return round2(arr.reduce(function (a, r) { return a + r.score; }, 0) / arr.reduce(function (a, r) { return a + r.max; }, 0) * 100); };
      trend = { firstHalfPct: pctOf(first), secondHalfPct: pctOf(second), change: round2(pctOf(second) - pctOf(first)) };
    }
    var csv = toCSV([["Test", "Subject", "Score", "Max", "Percent"]].concat(rows.map(function (r) { return [r.test, r.subject, r.score, r.max, r.pct]; })));
    return { rows: rows, subjects: subjects, bestSubject: best ? best.subject : null, overallPct: round2(totalScore / totalMax * 100), averageScore: round2(totalScore / rows.length), totalScore: round2(totalScore), totalMax: totalMax, trend: trend, csv: csv };
  }
  TK.register("olympiad-practice-score-tracker", function (root) {
    rowsShell(root, {
      note: "Log your Olympiad practice tests — school, HOTS, IMO / NSO style mocks or any subject test — and see <strong>totals, subject averages, your best subject and whether your scores are trending up</strong>. Rows are read in the order you enter them, so enter tests oldest first for an honest trend.",
      rowsLabel: "One line per test, oldest first — Test or date, Subject, Score, Max score",
      sample: "Mock 1,Maths,32,50\nMock 1,Science,40,50\nMock 2,Maths,38,50\nMock 2,Science,44,50",
      runLabel: "Track my scores",
      run: function (text, vals, out) {
        var r = olympiadTracker(text);
        out.innerHTML = statGrid([["Tests logged", r.rows.length], ["Overall", r.overallPct + "%"], ["Best subject", r.bestSubject], ["Trend (2nd half − 1st half)", r.trend ? (r.trend.change >= 0 ? "+" : "") + r.trend.change + " points" : "Add more tests"]]) +
          "<p>Formula: Overall % = total score ÷ total max = " + r.totalScore + " ÷ " + r.totalMax + " = " + r.overallPct + "%. Average score per test = " + r.averageScore + "." + (r.trend ? " First half averaged " + r.trend.firstHalfPct + "%, second half " + r.trend.secondHalfPct + "% — a change of " + r.trend.change + " percentage points." : "") + "</p>" +
          tableHTML(["Subject", "Tests", "Score", "Max", "Average %"], r.subjects.map(function (s) { return [s.subject, s.tests, s.score, s.max, s.avgPct + "%"]; })) +
          tableHTML(["Test", "Subject", "Score", "Max", "%"], r.rows.map(function (x) { return [x.test, x.subject, x.score, x.max, x.pct + "%"]; }));
        csvButtons(out, r.csv, "olympiad-practice-scores.csv");
      }
    });
  }, makeLogic(olympiadTracker, { olympiadTracker: olympiadTracker }));

  // ═══ 9. Defence Exam Eligibility Checker ═══
  function defenceCheck(input) { return eligibility(input, "entry"); }
  TK.register("defence-exam-eligibility-checker", function (root) {
    eligRender(root, {
      logic: defenceCheck, csvName: "defence-eligibility.csv", dob: "2004-06-15", ref: "2026-01-01", qual: 4,
      note: "<strong>Example values — always verify against the official notification.</strong> Each row below is an entry <em>you</em> can edit: age window, minimum qualification level and maximum attempts. The checker tests all three together against your date of birth (age counted exactly on the reference date you enter), your qualification level and your attempts used. That is what separates it from the generic single age check elsewhere on ToolKaro. " + QUAL,
      rowsLabel: "Entries — one line per entry: Entry name, Min age, Max age, Min qualification level, Max attempts (blank = no limit) — EXAMPLE values, edit freely",
      sample: "Example Entry A (officer),19,24,4,6\nExample Entry B (technical),18,23,3,\nExample Entry C (soldier),17,21,1,"
    });
  }, makeLogic(defenceCheck, { defenceCheck: defenceCheck, ageOn: ageOn }));

  // ═══ 10. Teaching Exam Eligibility Checker ═══
  function teachingCheck(input) { return eligibility(input, "post"); }
  TK.register("teaching-exam-eligibility-checker", function (root) {
    eligRender(root, {
      logic: teachingCheck, csvName: "teaching-eligibility.csv", dob: "1998-09-01", ref: "2026-01-01", qual: 5,
      note: "<strong>Example values — always verify against the official notification.</strong> Each row is a teaching post or eligibility test <em>you</em> can edit: age window, minimum qualification level (add B.Ed / D.El.Ed as a note to yourself — this checker compares levels numerically) and maximum attempts where the notification sets one. Age is counted exactly on the reference date you enter. " + QUAL,
      rowsLabel: "Posts — one line per post: Post name, Min age, Max age, Min qualification level, Max attempts (blank = no limit) — EXAMPLE values, edit freely",
      sample: "Example Primary Teacher,18,35,3,\nExample Secondary Teacher,21,40,4,\nExample PG Teacher,21,40,5,4"
    });
  }, makeLogic(teachingCheck, { teachingCheck: teachingCheck, ageOn: ageOn }));
})();
