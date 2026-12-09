// ToolKaro Batch 14 — Exam readiness & results (cluster A).
// Every tool registers a render function plus a pure `logic` value
// (callable, with helpers attached) so smoke tests can verify known
// answers without the DOM. Original code, no external assets.
// Differentiation vs existing tools:
//  - marks-calculator-from-table (Data): a whole class table (Roll, Name,
//    subject columns) with a FIXED grade scale and an every-subject pass
//    rule. The Marks Percentage and Grade Calculator below is for ONE
//    student: subject rows with their own maximums, and a grade scale
//    the user edits — the bands in force are printed with the result.
//  - percentage-calculator: one value as a % of another. Nothing here
//    repeats that single-step maths; each tool adds exam structure
//    (grade bands, credits, sections, cut-offs) around it.
//  - result-data-percentile-maker: a per-student percentile + rank
//    report. The Result Analysis Sheet Maker below is the opposite
//    view — a class/subject SUMMARY (mean, topper, pass %, grade
//    distribution), with no per-student percentile.
//  - No CGPA / SGPA tool existed before this batch.
(function () {
  "use strict";

  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function makeLogic(main, extra) {
    var fn = function () { return main.apply(null, arguments); };
    Object.keys(extra || {}).forEach(function (k) { fn[k] = extra[k]; });
    return fn;
  }
  function num(v, label, min) {
    var n = Number(v);
    if (!isFinite(n)) throw new Error(label + " must be a number.");
    if (min != null && n < min) throw new Error(label + " must be at least " + min + ".");
    return n;
  }
  // Parse "Name, value, ..." lines (shared shape with the b13 modules).
  function parseRows(text, what) {
    if (text == null || String(text).trim() === "") throw new Error("Add at least one row — one line per entry: Name, " + what + ".");
    var rows = [];
    String(text).split(/\r?\n/).forEach(function (line, i) {
      if (!line.trim()) return;
      var parts = line.split(",").map(function (s) { return s.trim(); });
      if (parts.length < 2 || !parts[0]) throw new Error("Line " + (i + 1) + " needs a name and a value — for example \"Maths, 90\".");
      rows.push({ name: parts[0], parts: parts, line: i + 1 });
    });
    if (!rows.length) throw new Error("Add at least one row.");
    return rows;
  }
  function tableHTML(headers, bodyRows) {
    return '<table class="inv-table"><thead><tr>' + headers.map(function (h) { return "<th>" + TK.esc(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + bodyRows.map(function (r) {
        return "<tr>" + r.map(function (c) { return "<td>" + TK.esc(String(c == null ? "" : c)) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
  }
  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(String(p[1])) + "</strong><span>" + TK.esc(String(p[0])) + "</span></div>";
    }).join("") + "</div>";
  }
  function csvCell(v) {
    var s = String(v == null ? "" : v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCSV(rows) { return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\n"); }
  function csvButtons(out, text, filename) {
    var row = TK.el('<div class="btn-row"><button type="button" class="btn ghost c">Copy result</button><button type="button" class="btn ghost d">Download CSV</button></div>');
    row.querySelector(".c").addEventListener("click", function () { if (navigator.clipboard) navigator.clipboard.writeText(text); TK.toast("Copied to clipboard"); });
    row.querySelector(".d").addEventListener("click", function () { TK.downloadText(text, filename, "text/csv;charset=utf-8"); });
    out.appendChild(row);
  }
  // Textarea shell for the row-based tools (b14- prefixed classes).
  // opts: {note, rowsLabel, sample, runLabel, fields:[{id,label,def}],
  //        extraArea:{id,label,sample} (optional second textarea),
  //        run(text, vals, out, extraText)}
  function rowsShell(root, opts) {
    var wrap = TK.el('<div class="b14-tool"><p class="note">' + opts.note + "</p>" +
      '<div class="calc-fields b14-fields"></div>' +
      '<label class="fld"><span>' + TK.esc(opts.rowsLabel) + '</span><textarea class="b14-rows" rows="6"></textarea></label>' +
      (opts.extraArea ? '<label class="fld"><span>' + TK.esc(opts.extraArea.label) + '</span><textarea class="b14-extra" rows="4"></textarea></label>' : "") +
      '<div class="btn-row"><button type="button" class="btn primary b14-run">' + TK.esc(opts.runLabel || "Calculate") + "</button></div>" +
      '<div class="b14-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var fieldsWrap = wrap.querySelector(".b14-fields");
    (opts.fields || []).forEach(function (f) {
      var fld = TK.el('<label class="fld"><span>' + TK.esc(f.label) + '</span><input type="number" class="f-' + f.id + '" value="' + f.def + '" step="any"></label>');
      fieldsWrap.appendChild(fld);
    });
    var ta = wrap.querySelector(".b14-rows");
    ta.value = opts.sample;
    var extraTa = wrap.querySelector(".b14-extra");
    if (extraTa) extraTa.value = opts.extraArea.sample;
    var out = wrap.querySelector(".b14-out");
    function run() {
      try {
        var vals = {};
        (opts.fields || []).forEach(function (f) { vals[f.id] = parseFloat(wrap.querySelector(".f-" + f.id).value); });
        opts.run(ta.value, vals, out, extraTa ? extraTa.value : "");
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".b14-run").addEventListener("click", run);
    run();
    return { run: run };
  }

  var DEFAULT_BANDS = [
    { min: 90, grade: "A+" }, { min: 80, grade: "A" }, { min: 70, grade: "B+" },
    { min: 60, grade: "B" }, { min: 50, grade: "C" }, { min: 40, grade: "D" },
    { min: 0, grade: "F" }
  ];
  function gradeFor(pct, bands) {
    var list = bands || DEFAULT_BANDS;
    for (var i = 0; i < list.length; i++) { if (pct >= list[i].min) return list[i].grade; }
    return list[list.length - 1].grade;
  }
  // Grade scale rows: "Minimum %, Grade" — must run high to low and end at 0.
  function parseBandsImpl(text) {
    var bands = [];
    String(text).split(/\r?\n/).forEach(function (line, i) {
      if (!line.trim()) return;
      var p = line.split(",").map(function (s) { return s.trim(); });
      if (p.length < 2 || p[1] === "") throw new Error("Grade scale line " + (i + 1) + " needs a minimum % and a grade — for example \"90, A+\".");
      var min = Number(p[0]);
      if (!isFinite(min) || min < 0 || min > 100) throw new Error("Grade scale line " + (i + 1) + ": the minimum % must be between 0 and 100.");
      bands.push({ min: min, grade: p[1] });
    });
    if (!bands.length) return DEFAULT_BANDS.slice();
    for (var i = 1; i < bands.length; i++) {
      if (bands[i].min >= bands[i - 1].min) throw new Error("Grade scale minimums must go from high to low — line " + (i + 1) + " breaks the order.");
    }
    if (bands[bands.length - 1].min !== 0) throw new Error("The last grade band must start at 0 so every percentage gets a grade.");
    return bands;
  }

  // ═══════════ 1. Marks Percentage and Grade Calculator ═══════════
  // ONE student: "Subject, Marks obtained, Maximum marks" rows.
  function marksGrade(text, scaleText) {
    var bands = (scaleText == null || String(scaleText).trim() === "") ? DEFAULT_BANDS.slice() : parseBandsImpl(scaleText);
    var rows = parseRows(text, "marks obtained, maximum marks").map(function (r) {
      if (r.parts.length < 3) throw new Error("Line " + r.line + " needs three parts: Subject, Marks obtained, Maximum marks.");
      var obt = Number(r.parts[1]);
      var max = Number(r.parts[2]);
      if (!isFinite(obt) || obt < 0) throw new Error("Marks obtained for " + r.name + " must be 0 or more.");
      if (!isFinite(max) || max <= 0) throw new Error("Maximum marks for " + r.name + " must be more than 0.");
      if (obt > max) throw new Error("Marks obtained for " + r.name + " (" + obt + ") cannot be more than the maximum (" + max + ").");
      var pct = round2(obt / max * 100);
      return { subject: r.name, obtained: obt, max: max, pct: pct, grade: gradeFor(pct, bands) };
    });
    var totalObt = round2(rows.reduce(function (a, r) { return a + r.obtained; }, 0));
    var totalMax = round2(rows.reduce(function (a, r) { return a + r.max; }, 0));
    var percentage = round2(totalObt / totalMax * 100);
    var csv = toCSV([["Subject", "Obtained", "Maximum", "Percent", "Grade"]].concat(rows.map(function (r) { return [r.subject, r.obtained, r.max, r.pct, r.grade]; })).concat([["Total", totalObt, totalMax, percentage, gradeFor(percentage, bands)]]));
    return { rows: rows, totalObtained: totalObt, totalMax: totalMax, percentage: percentage, grade: gradeFor(percentage, bands), bands: bands, csv: csv };
  }
  TK.register("marks-percentage-and-grade-calculator", function (root) {
    rowsShell(root, {
      note: "One student's result: total, overall percentage and grade on <strong>a grade scale you choose</strong> — the bands in force are printed with the result. " +
        "The Marks Calculator from Table is different: it grades a whole class from one CSV with a fixed scale and an every-subject pass rule.",
      rowsLabel: "One line per subject — Subject, Marks obtained, Maximum marks",
      sample: "Maths,90,100\nEnglish,80,100\nScience,85,100",
      extraArea: { label: "Grade scale — one line per band: Minimum %, Grade (highest first, last band starts at 0)", sample: "90, A+\n80, A\n70, B+\n60, B\n50, C\n40, D\n0, F" },
      runLabel: "Calculate percentage and grade",
      run: function (text, vals, out, scaleText) {
        var r = marksGrade(text, scaleText);
        out.innerHTML = statGrid([["Total", r.totalObtained + " / " + r.totalMax], ["Percentage", r.percentage + "%"], ["Grade", r.grade]]) +
          "<p>Formula: Percentage = total obtained ÷ total maximum × 100 = " + r.totalObtained + " ÷ " + r.totalMax + " × 100 = <strong>" + r.percentage + "%</strong>, which falls in the " + r.percentage + "% band → grade <strong>" + TK.esc(r.grade) + "</strong>.</p>" +
          tableHTML(["Subject", "Obtained", "Maximum", "%", "Grade"], r.rows.map(function (x) { return [x.subject, x.obtained, x.max, x.pct + "%", x.grade]; })) +
          "<p class='muted'>Grade scale used: " + r.bands.map(function (b) { return b.min + "%+ = " + TK.esc(b.grade); }).join(" · ") + ".</p>";
        csvButtons(out, r.csv, "marks-percentage-grade.csv");
      }
    });
  }, makeLogic(marksGrade, { marksGrade: marksGrade, gradeFor: gradeFor, parseBands: parseBandsImpl, defaultBands: DEFAULT_BANDS }));

  // ═══════════ 2. CGPA to Percentage Converter ═══════════
  // Percentage = CGPA × multiplier. The multiplier is an EDITABLE input;
  // 9.5 is only the common CBSE convention, not a universal rule.
  function cgpaToPercentage(input) {
    input = input || {};
    var cgpa = num(input.cgpa, "CGPA", 0);
    if (cgpa > 10) throw new Error("CGPA must be 10 or less on a 10-point scale.");
    var mult = num(input.multiplier == null ? 9.5 : input.multiplier, "Multiplier", 0.01);
    if (mult > 20) throw new Error("Multiplier looks too large — the common CBSE convention is 9.5.");
    return { cgpa: cgpa, multiplier: mult, percentage: round2(cgpa * mult) };
  }
  function percentageToCgpa(input) {
    input = input || {};
    var pct = num(input.percentage, "Percentage", 0);
    if (pct > 100) throw new Error("Percentage must be 100 or less.");
    var mult = num(input.multiplier == null ? 9.5 : input.multiplier, "Multiplier", 0.01);
    return { percentage: pct, multiplier: mult, cgpa: round2(pct / mult) };
  }
  TK.register("cgpa-to-percentage-converter", function (root) {
    TK.calcTool(root, [
      { id: "mode", label: "Convert", type: "select", def: "toPct", options: [{ v: "toPct", t: "CGPA → Percentage" }, { v: "toCgpa", t: "Percentage → CGPA" }] },
      { id: "value", label: "Value to convert (CGPA out of 10, or percentage)", def: 9, min: 0 },
      { id: "multiplier", label: "Multiplier (editable — 9.5 is the common CBSE convention)", def: 9.5, min: 0 }
    ], function (v) {
      if (v.mode === "toCgpa") {
        var b = percentageToCgpa({ percentage: v.value, multiplier: v.multiplier });
        return "<p class='big'>Percentage " + b.percentage + "% ÷ " + b.multiplier + " = <strong>CGPA " + b.cgpa + "</strong></p>" +
          "<p>Formula: CGPA = Percentage ÷ multiplier = " + b.percentage + " ÷ " + b.multiplier + " = <strong>" + b.cgpa + "</strong>.</p>" +
          "<p class='muted'>The multiplier is a convention, not a law: 9.5 is the one CBSE commonly uses. If your board or university publishes a different factor, change it above — the answer changes with it.</p>";
      }
      var r = cgpaToPercentage({ cgpa: v.value, multiplier: v.multiplier });
      return "<p class='big'>CGPA " + r.cgpa + " × " + r.multiplier + " = <strong>" + r.percentage + "%</strong></p>" +
        "<p>Formula: Percentage = CGPA × multiplier = " + r.cgpa + " × " + r.multiplier + " = <strong>" + r.percentage + "%</strong>.</p>" +
        "<p class='muted'>The multiplier is a convention, not a law: 9.5 is the one CBSE commonly uses. If your board or university publishes a different factor, change it above — the answer changes with it.</p>";
    });
  }, makeLogic(cgpaToPercentage, { cgpaToPercentage: cgpaToPercentage, percentageToCgpa: percentageToCgpa }));

  // ═══════════ 3. SGPA Calculator ═══════════
  // SGPA = Σ(credit × grade point) ÷ Σcredits, grade points entered per subject.
  function sgpaCalc(text) {
    var rows = parseRows(text, "credits, grade point").map(function (r) {
      if (r.parts.length < 3) throw new Error("Line " + r.line + " needs three parts: Subject, Credits, Grade point.");
      var credits = Number(r.parts[1]);
      var gp = Number(r.parts[2]);
      if (!isFinite(credits) || credits <= 0) throw new Error("Credits for " + r.name + " must be more than 0.");
      if (!isFinite(gp) || gp < 0 || gp > 10) throw new Error("Grade point for " + r.name + " must be between 0 and 10.");
      return { subject: r.name, credits: credits, gradePoint: gp, weighted: round2(credits * gp) };
    });
    var totalCredits = round2(rows.reduce(function (a, r) { return a + r.credits; }, 0));
    var weightedSum = round2(rows.reduce(function (a, r) { return a + r.weighted; }, 0));
    var csv = toCSV([["Subject", "Credits", "Grade point", "Credit x grade point"]].concat(rows.map(function (r) { return [r.subject, r.credits, r.gradePoint, r.weighted]; })));
    return { rows: rows, totalCredits: totalCredits, weightedSum: weightedSum, sgpa: round2(weightedSum / totalCredits), csv: csv };
  }
  TK.register("sgpa-calculator", function (root) {
    rowsShell(root, {
      note: "Semester GPA from the grade points <strong>you enter for each subject</strong> — no letter-grade table is assumed, because universities map letters to points differently. SGPA = Σ(credits × grade point) ÷ Σcredits.",
      rowsLabel: "One line per subject — Subject, Credits, Grade point (0–10)",
      sample: "Maths,4,9\nEnglish,3,8\nScience,3,10",
      runLabel: "Calculate SGPA",
      run: function (text, vals, out) {
        var r = sgpaCalc(text);
        out.innerHTML = statGrid([["Total credits", r.totalCredits], ["Σ credit × grade point", r.weightedSum], ["SGPA", r.sgpa]]) +
          "<p>Formula: SGPA = Σ(credit × grade point) ÷ Σcredits = " + r.weightedSum + " ÷ " + r.totalCredits + " = <strong>" + r.sgpa + "</strong>. " +
          "Substitution: " + r.rows.map(function (x) { return "(" + x.credits + " × " + x.gradePoint + ")"; }).join(" + ") + " = " + r.weightedSum + ".</p>" +
          tableHTML(["Subject", "Credits", "Grade point", "Credit × point"], r.rows.map(function (x) { return [x.subject, x.credits, x.gradePoint, x.weighted]; }));
        csvButtons(out, r.csv, "sgpa.csv");
      }
    });
  }, makeLogic(sgpaCalc, { sgpaCalc: sgpaCalc }));

  // ═══════════ 4. Target Marks Planner ═══════════
  function targetMarks(input) {
    input = input || {};
    var targetPct = num(input.targetPct, "Target percentage", 0.01);
    if (targetPct > 100) throw new Error("Target percentage must be 100 or less.");
    var secured = num(input.securedObtained, "Marks already secured", 0);
    var securedMax = num(input.securedMax, "Maximum of papers already done", 0);
    if (secured > securedMax) throw new Error("Marks already secured cannot be more than their maximum.");
    var papers = num(input.remainingPapers, "Remaining papers");
    if (Math.floor(papers) !== papers || papers < 1) throw new Error("Remaining papers must be a whole number of 1 or more.");
    var eachMax = num(input.remainingMaxEach, "Maximum marks per remaining paper", 0.01);
    var remainingMax = round2(papers * eachMax);
    var totalMax = round2(securedMax + remainingMax);
    var neededTotal = round2(targetPct / 100 * totalMax);
    var neededRemaining = round2(neededTotal - secured);
    var verdict, perPaper;
    if (neededRemaining <= 0) { verdict = "already-secured"; perPaper = 0; }
    else if (neededRemaining > remainingMax) { verdict = "impossible"; perPaper = round2(neededRemaining / papers); }
    else { verdict = "achievable"; perPaper = round2(neededRemaining / papers); }
    return {
      targetPct: targetPct, securedObtained: secured, securedMax: securedMax,
      remainingPapers: papers, remainingMaxEach: eachMax, remainingMax: remainingMax,
      totalMax: totalMax, neededTotal: neededTotal, neededRemaining: neededRemaining,
      perPaperNeeded: perPaper, verdict: verdict,
      maxPossiblePct: round2((secured + remainingMax) / totalMax * 100)
    };
  }
  TK.register("target-marks-planner", function (root) {
    TK.calcTool(root, [
      { id: "targetPct", label: "Target overall percentage (%)", def: 80, min: 0 },
      { id: "securedObtained", label: "Marks already secured (papers done)", def: 160, min: 0 },
      { id: "securedMax", label: "Maximum of the papers already done", def: 200, min: 0 },
      { id: "remainingPapers", label: "Papers still to write", def: 2, min: 1 },
      { id: "remainingMaxEach", label: "Maximum marks in each remaining paper", def: 100, min: 0 }
    ], function (v) {
      var r = targetMarks(v);
      var head;
      if (r.verdict === "already-secured") head = "<p class='big'>Target already secured — even 0 in the remaining papers keeps you at or above " + r.targetPct + "%.</p>";
      else if (r.verdict === "impossible") head = "<p class='big'>Not reachable: you need " + r.neededRemaining + " more marks but only " + r.remainingMax + " remain. Best possible overall = <strong>" + r.maxPossiblePct + "%</strong>.</p>";
      else head = "<p class='big'>You need <strong>" + r.neededRemaining + " marks</strong> across the remaining papers — about <strong>" + r.perPaperNeeded + " per paper</strong>.</p>";
      return head +
        "<p>Formula: Marks needed overall = target% × total maximum = " + r.targetPct + "% × " + r.totalMax + " = " + r.neededTotal + ". Still needed = " + r.neededTotal + " − " + r.securedObtained + " (already secured) = <strong>" + r.neededRemaining + "</strong>" +
        (r.verdict === "achievable" ? ", ÷ " + r.remainingPapers + " papers = " + r.perPaperNeeded + " per paper." : ".") + "</p>" +
        "<p class='muted'>Assumption: every remaining paper carries the same maximum. If one paper is worth more, weight your effort towards it — the total needed does not change.</p>";
    });
  }, makeLogic(targetMarks, { targetMarks: targetMarks }));

  // ═══════════ 5. Exam Hall Time Planner ═══════════
  // Total minutes split across sections by marks weight, minus a
  // checking-time reserve; per-question pace shown for each section.
  function hallPlan(text, totalMinutes, checkingMinutes) {
    var total = num(totalMinutes, "Total exam minutes", 0.01);
    var checking = num(checkingMinutes == null ? 0 : checkingMinutes, "Checking-time reserve", 0);
    if (checking >= total) throw new Error("The checking-time reserve must be less than the total exam time.");
    var rows = parseRows(text, "marks, questions").map(function (r) {
      if (r.parts.length < 3) throw new Error("Line " + r.line + " needs three parts: Section, Marks, Questions.");
      var marks = Number(r.parts[1]);
      var qs = Number(r.parts[2]);
      if (!isFinite(marks) || marks <= 0) throw new Error("Marks for " + r.name + " must be more than 0.");
      if (!isFinite(qs) || qs <= 0 || Math.floor(qs) !== qs) throw new Error("Questions for " + r.name + " must be a whole number of 1 or more.");
      return { section: r.name, marks: marks, questions: qs };
    });
    var totalMarks = rows.reduce(function (a, r) { return a + r.marks; }, 0);
    var usable = round2(total - checking);
    rows.forEach(function (r) {
      r.minutes = round2(usable * r.marks / totalMarks);
      r.perQuestion = round2(r.minutes / r.questions);
      r.perMark = round2(r.minutes / r.marks);
    });
    var csv = toCSV([["Section", "Marks", "Questions", "Minutes", "Minutes per question"]].concat(rows.map(function (r) { return [r.section, r.marks, r.questions, r.minutes, r.perQuestion]; })));
    return { rows: rows, totalMarks: totalMarks, totalMinutes: total, checkingMinutes: checking, usableMinutes: usable, csv: csv };
  }
  TK.register("exam-hall-time-planner", function (root) {
    rowsShell(root, {
      note: "Splits your exam time across sections <strong>in proportion to their marks</strong>, after holding back a checking-time reserve. Pace per question is shown so you can feel a section slipping while there is still time to fix it.",
      rowsLabel: "One line per section — Section, Marks, Number of questions",
      sample: "Section A,40,20\nSection B,60,30",
      fields: [
        { id: "totalMinutes", label: "Total exam time (minutes)", def: 180 },
        { id: "checkingMinutes", label: "Checking-time reserve at the end (minutes)", def: 20 }
      ],
      runLabel: "Plan my time",
      run: function (text, vals, out) {
        var r = hallPlan(text, vals.totalMinutes, vals.checkingMinutes);
        out.innerHTML = statGrid([["Working time", r.usableMinutes + " min"], ["Reserved for checking", r.checkingMinutes + " min"], ["Total marks", r.totalMarks]]) +
          "<p>Formula: Section minutes = working time × section marks ÷ total marks. Example: " + TK.esc(r.rows[0].section) + " = " + r.usableMinutes + " × " + r.rows[0].marks + " ÷ " + r.totalMarks + " = <strong>" + r.rows[0].minutes + " min</strong>, ÷ " + r.rows[0].questions + " questions = " + r.rows[0].perQuestion + " min per question.</p>" +
          tableHTML(["Section", "Marks", "Questions", "Minutes", "Min / question"], r.rows.map(function (x) { return [x.section, x.marks, x.questions, x.minutes, x.perQuestion]; })) +
          "<p class='muted'>Rounded section minutes can add up to a minute either side of the working time — keep the reserve untouched and absorb the difference in your strongest section.</p>";
        csvButtons(out, r.csv, "exam-hall-time-plan.csv");
      }
    });
  }, makeLogic(hallPlan, { hallPlan: hallPlan }));

  // ═══════════ 6. Answer Sheet Word Budget Maker ═══════════
  // Total writing time × your writing speed = total words, split across
  // answers by marks share; minutes per answer shown alongside.
  function wordBudget(text, input) {
    input = input || {};
    var totalMinutes = num(input.totalMinutes, "Total writing time (minutes)", 0.01);
    var wpm = num(input.wordsPerMinute, "Your writing speed (words per minute)", 0.01);
    var rows = parseRows(text, "marks").map(function (r) {
      var marks = Number(r.parts[1]);
      if (!isFinite(marks) || marks <= 0) throw new Error("Marks for " + r.name + " must be more than 0.");
      return { question: r.name, marks: marks };
    });
    var totalMarks = rows.reduce(function (a, r) { return a + r.marks; }, 0);
    var totalWords = Math.round(totalMinutes * wpm);
    rows.forEach(function (r) {
      r.words = Math.round(totalWords * r.marks / totalMarks);
      r.minutes = round2(totalMinutes * r.marks / totalMarks);
      r.wordsPerMark = round2(r.words / r.marks);
    });
    var csv = toCSV([["Question", "Marks", "Word budget", "Minutes"]].concat(rows.map(function (r) { return [r.question, r.marks, r.words, r.minutes]; })));
    return { rows: rows, totalMarks: totalMarks, totalMinutes: totalMinutes, wordsPerMinute: wpm, totalWords: totalWords, csv: csv };
  }
  TK.register("answer-sheet-word-budget-maker", function (root) {
    rowsShell(root, {
      note: "Long-answer papers reward coverage, not length. This turns your <strong>writing speed</strong> and the time available into a word budget per answer, split by marks share — so a 10-mark answer never eats the time of a 30-mark one.",
      rowsLabel: "One line per question — Question, Marks",
      sample: "Q1,10\nQ2,30",
      fields: [
        { id: "totalMinutes", label: "Total writing time (minutes)", def: 60 },
        { id: "wordsPerMinute", label: "Your writing speed (words per minute, handwriting)", def: 10 }
      ],
      runLabel: "Make word budgets",
      run: function (text, vals, out) {
        var r = wordBudget(text, vals);
        out.innerHTML = statGrid([["Total words you can write", r.totalWords], ["Total marks", r.totalMarks], ["Speed used", r.wordsPerMinute + " words/min"]]) +
          "<p>Formula: Total words = writing time × speed = " + r.totalMinutes + " × " + r.wordsPerMinute + " = " + r.totalWords + " words. Each answer's share = total words × its marks ÷ total marks — e.g. " + TK.esc(r.rows[0].question) + " = " + r.totalWords + " × " + r.rows[0].marks + " ÷ " + r.totalMarks + " = <strong>" + r.rows[0].words + " words</strong> in about " + r.rows[0].minutes + " minutes.</p>" +
          tableHTML(["Question", "Marks", "Word budget", "Minutes", "Words per mark"], r.rows.map(function (x) { return [x.question, x.marks, x.words, x.minutes, x.wordsPerMark]; })) +
          "<p class='muted'>Measure your real speed once: write for 5 timed minutes in the exam style and count. Budgets are guides — stop at the budget even mid-point and move on; an unfinished long answer plus a missing answer scores worse than two complete ones.</p>";
        csvButtons(out, r.csv, "word-budget.csv");
      }
    });
  }, makeLogic(wordBudget, { wordBudget: wordBudget }));

  // ═══════════ 7. Negative Marking Impact Calculator ═══════════
  function negativeMarking(input) {
    input = input || {};
    var correct = num(input.correct, "Correct answers", 0);
    var wrong = num(input.wrong, "Wrong answers", 0);
    var unattempted = num(input.unattempted == null ? 0 : input.unattempted, "Unattempted questions", 0);
    [correct, wrong, unattempted].forEach(function (n, i) {
      if (Math.floor(n) !== n) throw new Error("Answer counts must be whole numbers.");
    });
    var perCorrect = num(input.marksPerCorrect, "Marks per correct answer", 0.01);
    var penalty = num(input.penaltyPerWrong, "Penalty per wrong answer", 0);
    var gained = round2(correct * perCorrect);
    var lost = round2(wrong * penalty);
    var score = round2(gained - lost);
    var blankScore = gained; // the same paper with every wrong answer left blank
    var total = correct + wrong + unattempted;
    return {
      correct: correct, wrong: wrong, unattempted: unattempted, totalQuestions: total,
      marksPerCorrect: perCorrect, penaltyPerWrong: penalty,
      gained: gained, lostToNegative: lost, score: score, scoreIfWrongLeftBlank: blankScore,
      accuracyPct: (correct + wrong) > 0 ? round2(correct / (correct + wrong) * 100) : 0
    };
  }
  TK.register("negative-marking-impact-calculator", function (root) {
    TK.calcTool(root, [
      { id: "correct", label: "Correct answers", def: 60, min: 0 },
      { id: "wrong", label: "Wrong answers", def: 20, min: 0 },
      { id: "unattempted", label: "Questions left unattempted", def: 20, min: 0 },
      { id: "marksPerCorrect", label: "Marks per correct answer", def: 4, min: 0 },
      { id: "penaltyPerWrong", label: "Penalty per wrong answer (marks deducted)", def: 1, min: 0 }
    ], function (v) {
      var r = negativeMarking(v);
      return "<p class='big'>Score = <strong>" + r.score + "</strong> — you gained " + r.gained + " and negative marking took away " + r.lostToNegative + ".</p>" +
        "<p>Formula: Score = (correct × marks each) − (wrong × penalty) = (" + r.correct + " × " + r.marksPerCorrect + ") − (" + r.wrong + " × " + r.penaltyPerWrong + ") = " + r.gained + " − " + r.lostToNegative + " = <strong>" + r.score + "</strong>.</p>" +
        "<p><strong>If the wrong ones had been left blank:</strong> score = " + r.scoreIfWrongLeftBlank + " — a difference of " + r.lostToNegative + " marks. Accuracy on attempted questions: " + r.accuracyPct + "% (" + r.correct + " of " + (r.correct + r.wrong) + ").</p>" +
        "<p class='muted'>Rule of thumb the numbers support: a guess only pays when you can rule out at least one option. Blind guessing at this penalty hands marks back.</p>";
    });
  }, makeLogic(negativeMarking, { negativeMarking: negativeMarking }));

  // ═══════════ 8. Rank Predictor Worksheet ═══════════
  // Estimates a rank ONLY by interpolating / extrapolating the user's own
  // pasted marks-vs-rank points. It is not a prediction of real cut-offs.
  function parseRankPoints(text) {
    var pts = parseRows(text, "rank").map(function (r) {
      var marks = Number(r.name);
      var rank = Number(r.parts[1]);
      if (!isFinite(marks)) throw new Error("Line " + r.line + ": the first value must be the marks scored.");
      if (!isFinite(rank) || rank < 1 || Math.floor(rank) !== rank) throw new Error("Line " + r.line + ": the rank must be a whole number of 1 or more.");
      return { marks: marks, rank: rank };
    });
    if (pts.length < 2) throw new Error("Add at least two marks–rank points — one point cannot show a trend.");
    pts.sort(function (a, b) { return b.marks - a.marks; });
    for (var i = 1; i < pts.length; i++) {
      if (pts[i].marks === pts[i - 1].marks) throw new Error("Two points have the same marks (" + pts[i].marks + ") with different ranks — keep one rank per marks value.");
    }
    return pts;
  }
  function predictRank(text, targetMarks) {
    var pts = parseRankPoints(text);
    var target = num(targetMarks, "Your marks", 0);
    var hi = null, lo = null, method;
    for (var i = 0; i < pts.length - 1; i++) {
      if (target <= pts[i].marks && target >= pts[i + 1].marks) { hi = pts[i]; lo = pts[i + 1]; method = "interpolation"; break; }
    }
    if (!hi) {
      if (target > pts[0].marks) { hi = pts[0]; lo = pts[1]; method = "extrapolation (above your highest point)"; }
      else { hi = pts[pts.length - 2]; lo = pts[pts.length - 1]; method = "extrapolation (below your lowest point)"; }
    }
    var slope = (lo.rank - hi.rank) / (lo.marks - hi.marks); // ranks gained per extra mark (negative direction handled by formula)
    var est = hi.rank + (target - hi.marks) * (lo.rank - hi.rank) / (lo.marks - hi.marks);
    var estimated = Math.max(1, Math.round(est));
    return {
      points: pts, targetMarks: target, estimatedRank: estimated, method: method,
      bracketHigh: hi, bracketLow: lo, ranksPerMark: round2(Math.abs(slope))
    };
  }
  TK.register("rank-predictor-worksheet", function (root) {
    rowsShell(root, {
      note: "<strong>Estimate only, from your own data.</strong> Paste marks–rank points you know (last year's list, a mock series, an official answer-key notice) and this worksheet draws a straight line between them to estimate the rank for your marks. It does <strong>not</strong> predict real cut-offs — if your points are guesses, the estimate is a guess too.",
      rowsLabel: "One line per known point — Marks, Rank at those marks",
      sample: "300,1000\n200,2000\n100,3000",
      fields: [{ id: "targetMarks", label: "Your marks — estimate the rank for", def: 250 }],
      runLabel: "Estimate my rank",
      run: function (text, vals, out) {
        var r = predictRank(text, vals.targetMarks);
        out.innerHTML = statGrid([["Your marks", r.targetMarks], ["Estimated rank", r.estimatedRank], ["Method", r.method]]) +
          "<p>Formula (straight line between the two nearest points): Rank = " + r.bracketHigh.rank + " + (" + r.targetMarks + " − " + r.bracketHigh.marks + ") × (" + r.bracketLow.rank + " − " + r.bracketHigh.rank + ") ÷ (" + r.bracketLow.marks + " − " + r.bracketHigh.marks + ") = <strong>≈ " + r.estimatedRank + "</strong>. Around this range, each extra mark is worth about " + r.ranksPerMark + " ranks.</p>" +
          tableHTML(["Marks", "Rank (your data)"], r.points.map(function (p) { return [p.marks, p.rank]; })) +
          "<p class='muted'>This is an estimate from the data you entered, never a prediction of a real cut-off or merit list. Real ranks bend — they are not straight lines — and they shift with the paper's difficulty and the number of candidates.</p>";
      }
    });
  }, makeLogic(predictRank, { predictRank: predictRank, parseRankPoints: parseRankPoints }));

  // ═══════════ 9. Cut-off Comparison Worksheet ═══════════
  function cutoffCompare(text, myMarks) {
    var mine = num(myMarks, "Your marks", 0);
    var rows = parseRows(text, "cut-off marks").map(function (r) {
      var cut = Number(r.parts[1]);
      if (!isFinite(cut) || cut < 0) throw new Error("Cut-off for " + r.name + " must be 0 or more.");
      var margin = round2(mine - cut);
      return { name: r.name, cutoff: cut, margin: margin, verdict: margin >= 0 ? "Clear" : "Missed" };
    });
    var cleared = rows.filter(function (r) { return r.verdict === "Clear"; }).length;
    var csv = toCSV([["Exam / section", "Cut-off", "Your marks", "Margin", "Verdict"]].concat(rows.map(function (r) { return [r.name, r.cutoff, mine, r.margin, r.verdict]; })));
    return { rows: rows, myMarks: mine, cleared: cleared, missed: rows.length - cleared, csv: csv };
  }
  TK.register("cut-off-comparison-worksheet", function (root) {
    rowsShell(root, {
      note: "Put your score next to every cut-off that matters — category, section, stage — and see the <strong>margin</strong> on each, not just pass/fail. A section you clear by 2 and a section you miss by 2 need very different next steps.",
      rowsLabel: "One line per cut-off — Exam or section, Cut-off marks",
      sample: "General category,140\nOBC category,130\nMaths section,160",
      fields: [{ id: "myMarks", label: "Your marks", def: 150 }],
      runLabel: "Compare against cut-offs",
      run: function (text, vals, out) {
        var r = cutoffCompare(text, vals.myMarks);
        out.innerHTML = statGrid([["Your marks", r.myMarks], ["Cut-offs cleared", r.cleared], ["Cut-offs missed", r.missed]]) +
          "<p>Formula: Margin = your marks − cut-off. Example: " + TK.esc(r.rows[0].name) + " = " + r.myMarks + " − " + r.rows[0].cutoff + " = <strong>" + (r.rows[0].margin >= 0 ? "+" : "") + r.rows[0].margin + "</strong> → " + r.rows[0].verdict + ". A margin of exactly 0 counts as Clear — cut-offs are qualifying marks.</p>" +
          tableHTML(["Exam / section", "Cut-off", "Your marks", "Margin", "Verdict"], r.rows.map(function (x) { return [x.name, x.cutoff, r.myMarks, (x.margin >= 0 ? "+" : "") + x.margin, x.verdict]; }));
        csvButtons(out, r.csv, "cutoff-comparison.csv");
      }
    });
  }, makeLogic(cutoffCompare, { cutoffCompare: cutoffCompare }));

  // ═══════════ 10. Result Analysis Sheet Maker ═══════════
  // A class/subject SUMMARY from a pasted marks list: mean, topper,
  // pass %, grade distribution. (Per-student percentile reports are the
  // Result Data Percentile Maker's job — deliberately not repeated.)
  function resultAnalysis(text, opts) {
    opts = opts || {};
    var maxMarks = num(opts.maxMarks == null ? 100 : opts.maxMarks, "Maximum marks", 0.01);
    var passPct = num(opts.passPct == null ? 35 : opts.passPct, "Pass percentage", 0);
    if (passPct > 100) throw new Error("Pass percentage must be 100 or less.");
    var rows = parseRows(text, "marks").map(function (r) {
      var marks = Number(r.parts[1]);
      if (!isFinite(marks) || marks < 0) throw new Error("Marks for " + r.name + " must be 0 or more.");
      if (marks > maxMarks) throw new Error("Marks for " + r.name + " (" + marks + ") are more than the maximum (" + maxMarks + ").");
      var pct = round2(marks / maxMarks * 100);
      return { name: r.name, marks: marks, pct: pct, grade: gradeFor(pct), passed: pct >= passPct };
    });
    var count = rows.length;
    var sum = rows.reduce(function (a, r) { return a + r.marks; }, 0);
    var sorted = rows.slice().sort(function (a, b) { return a.marks - b.marks; });
    var median = count % 2 === 1 ? sorted[(count - 1) / 2].marks : round2((sorted[count / 2 - 1].marks + sorted[count / 2].marks) / 2);
    var topper = rows.reduce(function (best, r) { return best == null || r.marks > best.marks ? r : best; }, null);
    var passCount = rows.filter(function (r) { return r.passed; }).length;
    var distribution = {};
    DEFAULT_BANDS.forEach(function (b) { distribution[b.grade] = 0; });
    rows.forEach(function (r) { distribution[r.grade]++; });
    var csv = toCSV([["Name", "Marks", "Percent", "Grade", "Result"]].concat(rows.map(function (r) { return [r.name, r.marks, r.pct, r.grade, r.passed ? "Pass" : "Fail"]; })));
    return {
      rows: rows, count: count, maxMarks: maxMarks, passPct: passPct,
      mean: round2(sum / count), meanPct: round2(sum / count / maxMarks * 100), median: median,
      highest: sorted[count - 1].marks, lowest: sorted[0].marks,
      topper: { name: topper.name, marks: topper.marks, pct: topper.pct },
      passCount: passCount, failCount: count - passCount,
      passPercent: round2(passCount / count * 100), distribution: distribution, csv: csv
    };
  }
  TK.register("result-analysis-sheet-maker", function (root) {
    rowsShell(root, {
      note: "The <strong>class summary</strong> view of a marks list: mean, median, topper, pass percentage and the grade distribution — the numbers a teacher or parent actually asks for. For a per-student percentile and rank report, use the Result Data Percentile Maker instead.",
      rowsLabel: "One line per student — Name, Marks",
      sample: "Asha Rao,90\nRavi Kumar,80\nMeera Iyer,70\nKiran Shah,60",
      fields: [
        { id: "maxMarks", label: "Maximum marks", def: 100 },
        { id: "passPct", label: "Pass percentage (%)", def: 35 }
      ],
      runLabel: "Analyse the results",
      run: function (text, vals, out) {
        var r = resultAnalysis(text, vals);
        out.innerHTML = statGrid([["Students", r.count], ["Mean", r.mean + " (" + r.meanPct + "%)"], ["Topper", TK.esc(r.topper.name) + " — " + r.topper.marks], ["Pass %", r.passPercent + "%"]]) +
          "<p>Formula: Mean = total marks ÷ students = " + r.rows.reduce(function (a, x) { return a + x.marks; }, 0) + " ÷ " + r.count + " = <strong>" + r.mean + "</strong>. Pass % = students at or above " + r.passPct + "% ÷ students × 100 = " + r.passCount + " ÷ " + r.count + " × 100 = <strong>" + r.passPercent + "%</strong>. Median = " + r.median + ", highest = " + r.highest + ", lowest = " + r.lowest + ".</p>" +
          tableHTML(["Grade", "Students"], Object.keys(r.distribution).map(function (g) { return [g, r.distribution[g]]; })) +
          tableHTML(["Name", "Marks", "%", "Grade", "Result"], r.rows.map(function (x) { return [x.name, x.marks, x.pct + "%", x.grade, x.passed ? "Pass" : "Fail"]; }));
        csvButtons(out, r.csv, "result-analysis.csv");
      }
    });
  }, makeLogic(resultAnalysis, { resultAnalysis: resultAnalysis, gradeFor: gradeFor }));
})();
