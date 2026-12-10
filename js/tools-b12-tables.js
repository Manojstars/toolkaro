// ToolKaro Batch 12 — Tables (data).
// Class-table calculators and table utilities. Every tool registers a
// render function plus a pure `logic` value (callable, with helpers
// attached) so smoke tests can verify known answers without the DOM.
// Original code, no external assets.
(function () {
  "use strict";

  // ── CSV parsing / writing ──────────────────────────────────
  // RFC-4180-style parser: quoted fields may contain the delimiter,
  // double-quotes (escaped as "") and newlines. Handles \n, \r\n and \r.
  function parseCSV(text, delimiter) {
    delimiter = delimiter || ",";
    var rows = [], row = [], field = "", inQuotes = false, i, c;
    var src = String(text == null ? "" : text);
    if (src.charCodeAt(0) === 0xFEFF) src = src.slice(1);
    function endField() { row.push(field); field = ""; }
    function endRow() { endField(); rows.push(row); row = []; }
    for (i = 0; i < src.length; i++) {
      c = src[i];
      if (inQuotes) {
        if (c === '"') {
          if (src[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else field += c;
      } else if (c === '"') {
        if (field === "") inQuotes = true;
        else field += c;
      } else if (c === delimiter) {
        endField();
      } else if (c === "\n") {
        endRow();
      } else if (c === "\r") {
        if (src[i + 1] === "\n") i++;
        endRow();
      } else field += c;
    }
    if (field !== "" || row.length) endRow();
    // Drop fully blank trailing rows left by a final newline.
    while (rows.length && rows[rows.length - 1].length === 1 && String(rows[rows.length - 1][0]).trim() === "") rows.pop();
    return rows;
  }

  // Pick the delimiter used by the first line: comma, tab or semicolon,
  // whichever appears most often outside quotes. Defaults to comma.
  function detectDelimiter(text) {
    var src = String(text == null ? "" : text), counts = { ",": 0, "\t": 0, ";": 0 };
    var inQuotes = false;
    for (var i = 0; i < src.length; i++) {
      var c = src[i];
      if (inQuotes) {
        if (c === '"') {
          if (src[i + 1] === '"') i++;
          else inQuotes = false;
        }
      } else if (c === '"') inQuotes = true;
      else if (c === "\n" || c === "\r") break;
      else if (counts.hasOwnProperty(c)) counts[c]++;
    }
    var best = ",", bestN = 0;
    ["\t", ";", ","].forEach(function (d) { if (counts[d] > bestN) { best = d; bestN = counts[d]; } });
    return best;
  }

  function parseTable(text) {
    return parseCSV(text, detectDelimiter(text));
  }

  function csvCell(value, delimiter) {
    var s = String(value == null ? "" : value);
    var must = s.indexOf(delimiter) >= 0 || s.indexOf('"') >= 0 || s.indexOf("\n") >= 0 || s.indexOf("\r") >= 0;
    return must ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function stringifyCSV(rows, delimiter) {
    var d = delimiter || ",";
    return rows.map(function (r) {
      return r.map(function (c) { return csvCell(c, d); }).join(d);
    }).join("\n");
  }

  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function fmtNum(n) {
    var r = round2(n);
    return String(r);
  }

  // Logic objects: callable (the headline function) + helpers attached.
  function makeLogic(main, extra) {
    var fn = function () { return main.apply(null, arguments); };
    Object.keys(extra || {}).forEach(function (k) { fn[k] = extra[k]; });
    return fn;
  }

  // ── Shared UI helpers ──────────────────────────────────────
  function readFileInto(file, ta, after) {
    var reader = new FileReader();
    reader.onload = function () { ta.value = String(reader.result || ""); if (after) after(); };
    reader.readAsText(file);
  }
  function dataShell(root, opts) {
    var wrap = TK.el('<div class="b12-tool">' +
      (opts.note ? '<p class="note">' + opts.note + "</p>" : "") +
      '<label class="fld"><span>' + TK.esc(opts.label || "Input") + '</span>' +
      '<textarea class="b12-in" rows="' + (opts.rows || 8) + '" placeholder="' + TK.esc(opts.placeholder || "Paste here…") + '"></textarea></label>' +
      '<div class="b12-dz"></div><div class="b12-controls"></div>' +
      '<div class="btn-row"><button type="button" class="btn primary b12-run">' + TK.esc(opts.runLabel || "Run") + "</button></div>" +
      '<div class="b12-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var input = wrap.querySelector(".b12-in"), out = wrap.querySelector(".b12-out");
    if (opts.sample) input.value = opts.sample;
    if (opts.file) {
      wrap.querySelector(".b12-dz").appendChild(TK.dropzone({
        accept: opts.accept || ".csv,.txt,text/csv",
        label: opts.fileLabel || "Drop a CSV or text file here or click to load it",
        onFiles: function (files) { readFileInto(files[0], input, function () { run(); }); }
      }));
    }
    function run() {
      try { opts.run(input.value, wrap.querySelector(".b12-controls"), out); }
      catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".b12-run").addEventListener("click", run);
    return { wrap: wrap, input: input, out: out, controls: wrap.querySelector(".b12-controls"), run: run };
  }
  function textOut(out, text, filename) {
    out.innerHTML = "";
    var ta = TK.el('<label class="fld"><span>Result</span><textarea rows="9" readonly></textarea></label>');
    ta.querySelector("textarea").value = text;
    out.appendChild(ta);
    appendCsvButtons(out, text, filename);
  }
  // Copy/download buttons for a CSV string, appended without clearing `out`.
  function appendCsvButtons(out, text, filename) {
    var row = TK.el('<div class="btn-row"><button type="button" class="btn ghost c">Copy result</button><button type="button" class="btn ghost d">Download CSV</button></div>');
    row.querySelector(".c").addEventListener("click", function () {
      if (navigator.clipboard) navigator.clipboard.writeText(text);
      TK.toast("Copied to clipboard");
    });
    row.querySelector(".d").addEventListener("click", function () { TK.downloadText(text, filename || "toolkaro-result.csv", "text/csv;charset=utf-8"); });
    out.appendChild(row);
  }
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

  // ═══════════════ 1. Marks Calculator from Table ═══════════════
  function gradeFor(percent) {
    if (percent >= 90) return "A+";
    if (percent >= 80) return "A";
    if (percent >= 70) return "B+";
    if (percent >= 60) return "B";
    if (percent >= 50) return "C";
    if (percent >= 40) return "D";
    return "F";
  }

  // csv: header "Roll,Name,<one column per subject>", then one row per
  // student holding the marks obtained in each subject.
  // opts: {maxPerSubject (default 100), passPercent (default 35)}.
  function calculateMarks(csv, opts) {
    opts = opts || {};
    var maxPerSubject = opts.maxPerSubject == null ? 100 : Number(opts.maxPerSubject);
    var passPercent = opts.passPercent == null ? 35 : Number(opts.passPercent);
    if (!isFinite(maxPerSubject) || maxPerSubject <= 0) throw new Error("Maximum marks per subject must be more than 0 — for example 100.");
    if (!isFinite(passPercent) || passPercent < 0 || passPercent > 100) throw new Error("Pass percent must be between 0 and 100 — for example 35.");
    if (csv == null || String(csv).trim() === "") throw new Error("Paste your marks table first — a header row (Roll, Name, then one column per subject) and one row per student.");
    var rows = parseTable(csv).filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); });
    if (rows.length < 2) throw new Error("The table needs a header row and at least one student row.");
    var head = rows[0].map(function (h) { return String(h).trim(); });
    if (head.length < 3) throw new Error("The table needs at least three columns: Roll, Name and one subject column.");
    var subjects = head.slice(2);
    subjects.forEach(function (s, i) { if (!s) throw new Error("Subject column " + (i + 1) + " has no name in the header row — name every subject."); });
    var maxTotal = maxPerSubject * subjects.length;
    var passMark = passPercent / 100 * maxPerSubject;
    var outRows = rows.slice(1).map(function (r, ri) {
      var roll = String(r[0] == null ? "" : r[0]).trim();
      var name = String(r[1] == null ? "" : r[1]).trim();
      var who = name || ("row " + (ri + 2));
      if (!name) throw new Error("Row " + (ri + 2) + " has no student name — add the name in the second column.");
      var scores = subjects.map(function (subj, si) {
        var raw = String(r[si + 2] == null ? "" : r[si + 2]).trim();
        if (raw === "") throw new Error("Marks for " + who + " in " + subj + " are blank — type the mark, or 0 if the student was absent.");
        var n = Number(raw);
        if (!isFinite(n)) throw new Error("Marks for " + who + " in " + subj + " (\"" + raw + "\") are not a number — type just the marks, for example 72.");
        if (n < 0 || n > maxPerSubject) throw new Error("Marks for " + who + " in " + subj + " (" + raw + ") are outside 0 to " + fmtNum(maxPerSubject) + " — check the mark or raise the maximum marks per subject.");
        return n;
      });
      var total = scores.reduce(function (a, b) { return a + b; }, 0);
      var percent = round2(total / maxTotal * 100);
      var passed = scores.every(function (s) { return s >= passMark; });
      return { roll: roll, name: name, scores: scores, total: total, maxTotal: maxTotal, percent: percent, grade: gradeFor(percent), result: passed ? "Pass" : "Fail" };
    });
    var classAverage = outRows.length ? round2(outRows.reduce(function (a, r) { return a + r.percent; }, 0) / outRows.length) : 0;
    var csvRows = [head.concat(["Total", "Percentage", "Grade", "Result"])].concat(outRows.map(function (r) {
      return [r.roll, r.name].concat(r.scores.map(fmtNum)).concat([fmtNum(r.total), fmtNum(r.percent), r.grade, r.result]);
    }));
    return { rows: outRows, csv: stringifyCSV(csvRows), classAverage: classAverage };
  }

  TK.register("marks-calculator-from-table", function (root) {
    var shell = dataShell(root, {
      label: "Marks table (CSV) — Roll, Name, then one column per subject",
      sample: "Roll,Name,Maths,English,Science\n1,Asha Rao,90,80,85\n2,Ravi Kumar,30,90,75\n3,Meera Iyer,72,68,91\n4,Kiran Shah,55,49,60",
      file: true, rows: 8, runLabel: "Calculate results",
      note: "Grade scale: 90 and above = A+, 80+ = A, 70+ = B+, 60+ = B, 50+ = C, 40+ = D, below 40 = F. " +
        "A student is marked Pass only when <strong>every</strong> subject reaches the pass percent of the maximum marks — one weak subject means Fail, however high the total is.",
      run: function (text, controls, out) {
        var maxPer = parseFloat(controls.querySelector(".b12-max").value);
        var passPct = parseFloat(controls.querySelector(".b12-pass").value);
        var res = calculateMarks(text, { maxPerSubject: isNaN(maxPer) ? 100 : maxPer, passPercent: isNaN(passPct) ? 35 : passPct });
        var headRow = parseTable(text)[0] || [];
        var subjects = headRow.slice(2).map(function (h) { return String(h).trim(); });
        var passes = res.rows.filter(function (r) { return r.result === "Pass"; }).length;
        out.innerHTML = statGridHTML([["Students", res.rows.length], ["Class average %", fmtNum(res.classAverage)], ["Passed", passes], ["Failed", res.rows.length - passes]]) +
          tableHTML(["Roll", "Name"].concat(subjects).concat(["Total", "%", "Grade", "Result"]),
            res.rows.map(function (r) { return [r.roll, r.name].concat(r.scores).concat([r.total, fmtNum(r.percent), r.grade, r.result]); }));
        appendCsvButtons(out, res.csv, "marks-results.csv");
      }
    });
    shell.controls.innerHTML =
      '<label class="fld"><span>Maximum marks per subject</span><input type="number" class="b12-max" value="100" min="1" step="any"></label>' +
      '<label class="fld"><span>Pass percent (of the maximum, in every subject)</span><input type="number" class="b12-pass" value="35" min="0" max="100" step="any"></label>';
    shell.run();
  }, makeLogic(calculateMarks, { calculateMarks: calculateMarks, gradeFor: gradeFor, grade: gradeFor }));

  // ═══════════════ 2. Grade Point Average from Table ═══════════════
  var GRADE_POINTS = { "O": 10, "A+": 9, "A": 8, "B+": 7, "B": 6, "C": 5, "P": 4, "F": 0 };

  // csv: header "Course,Credits,Grade", then one row per course.
  function calculateGPA(csv) {
    if (csv == null || String(csv).trim() === "") throw new Error("Paste your course table first — a header row (Course, Credits, Grade) and one row per course.");
    var rows = parseTable(csv).filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); });
    if (rows.length < 2) throw new Error("The table needs a header row and at least one course row.");
    if (rows[0].length < 3) throw new Error("The table needs three columns: Course, Credits and Grade.");
    var outRows = rows.slice(1).map(function (r, ri) {
      var course = String(r[0] == null ? "" : r[0]).trim();
      if (!course) throw new Error("Row " + (ri + 2) + " has no course name — add the course in the first column.");
      var creditsRaw = String(r[1] == null ? "" : r[1]).trim();
      var credits = Number(creditsRaw);
      if (creditsRaw === "" || !isFinite(credits) || credits <= 0) throw new Error("Credits for " + course + " (\"" + creditsRaw + "\") must be a number more than 0 — for example 4.");
      var grade = String(r[2] == null ? "" : r[2]).trim().toUpperCase();
      if (!Object.prototype.hasOwnProperty.call(GRADE_POINTS, grade)) {
        throw new Error("Unknown grade \"" + (String(r[2] == null ? "" : r[2]).trim() || "(blank)") + "\" for " + course + " — use one of O, A+, A, B+, B, C, P, F.");
      }
      var gp = GRADE_POINTS[grade];
      return { course: course, credits: credits, grade: grade, gradePoint: gp, qualityPoints: round2(credits * gp) };
    });
    var totalCredits = round2(outRows.reduce(function (a, r) { return a + r.credits; }, 0));
    var qualityPoints = round2(outRows.reduce(function (a, r) { return a + r.qualityPoints; }, 0));
    var gpa = totalCredits ? round2(qualityPoints / totalCredits) : 0;
    var csvRows = [["Course", "Credits", "Grade", "Grade Point", "Quality Points"]].concat(outRows.map(function (r) {
      return [r.course, fmtNum(r.credits), r.grade, r.gradePoint, fmtNum(r.qualityPoints)];
    }));
    return { rows: outRows, totalCredits: totalCredits, qualityPoints: qualityPoints, gpa: gpa, csv: stringifyCSV(csvRows) };
  }

  TK.register("grade-point-average-from-table", function (root) {
    var shell = dataShell(root, {
      label: "Course table (CSV) — Course, Credits, Grade",
      sample: "Course,Credits,Grade\nMaths,4,O\nPhysics,3,A\nEnglish,2,B+\nChemistry,3,A+\nLab,1,P",
      file: true, rows: 8, runLabel: "Calculate GPA",
      note: "Indian 10-point scale: O = 10, A+ = 9, A = 8, B+ = 7, B = 6, C = 5, P = 4, F = 0. " +
        "GPA = total quality points (credits × grade point) ÷ total credits. An F earns 0 points but its credits <strong>still count</strong> in the total credits, so a failed course pulls the GPA down.",
      run: function (text, controls, out) {
        var res = calculateGPA(text);
        out.innerHTML = statGridHTML([["GPA", fmtNum(res.gpa)], ["Total credits", fmtNum(res.totalCredits)], ["Quality points", fmtNum(res.qualityPoints)], ["Courses", res.rows.length]]) +
          tableHTML(["Course", "Credits", "Grade", "Grade point", "Quality points"],
            res.rows.map(function (r) { return [r.course, fmtNum(r.credits), r.grade, r.gradePoint, fmtNum(r.qualityPoints)]; }));
        appendCsvButtons(out, res.csv, "gpa-results.csv");
      }
    });
    shell.run();
  }, makeLogic(calculateGPA, { calculateGPA: calculateGPA, gradePoints: GRADE_POINTS }));

  // ═══════════════ 3. Table Transpose Tool ═══════════════
  // Swap rows and columns. Delimiter (comma, tab or semicolon) is
  // auto-detected; the result is always comma CSV with proper quoting.
  function transposeTable(text) {
    if (text == null || String(text).trim() === "") throw new Error("Paste a table first — rows and columns will be swapped.");
    var rows = parseTable(text);
    rows = rows.filter(function (r, i) { return i === 0 || r.some(function (c) { return String(c).trim() !== ""; }); });
    if (!rows.length) throw new Error("No table found — paste a few rows of comma, tab or semicolon separated values.");
    var width = rows[0].length;
    rows.forEach(function (r, ri) {
      if (r.length !== width) throw new Error("Row " + (ri + 1) + " has " + r.length + " columns but row 1 has " + width + " — make every row the same width before transposing.");
    });
    var out = [];
    for (var c = 0; c < width; c++) {
      var newRow = [];
      for (var r2 = 0; r2 < rows.length; r2++) newRow.push(rows[r2][c]);
      out.push(newRow);
    }
    return stringifyCSV(out);
  }

  TK.register("table-transpose-tool", function (root) {
    var shell = dataShell(root, {
      label: "Table to transpose (comma, tab or semicolon separated — detected automatically)",
      sample: "Subject,Asha,Ravi,Meera\nMaths,90,30,72\nEnglish,80,90,68\nScience,85,75,91",
      file: true, rows: 8, runLabel: "Transpose table",
      note: "Rows become columns and columns become rows — handy when a marksheet lists students across the top but your spreadsheet wants them down the side. Every row must have the same number of columns.",
      run: function (text, controls, out) {
        textOut(out, transposeTable(text), "transposed.csv");
      }
    });
    shell.run();
  }, makeLogic(transposeTable, { transposeTable: transposeTable }));

  // ═══════════════ 4. Simple Interest Table Generator ═══════════════
  // Simple interest is charged on the ORIGINAL principal every year, so
  // the interest amount is identical each year. rows show the balance
  // growing year by year.
  function interestTable(input) {
    input = input || {};
    var principal = Number(input.principal);
    var rate = Number(input.rate);
    var years = Number(input.years);
    if (!isFinite(principal) || principal <= 0) throw new Error("Principal must be more than 0 — enter the amount you start with, for example 10000.");
    if (!isFinite(rate) || rate < 0) throw new Error("Interest rate must be 0 or more — for example 10 for 10% a year.");
    if (!isFinite(years) || Math.floor(years) !== years || years < 1 || years > 50) throw new Error("Years must be a whole number between 1 and 50.");
    var yearlyInterest = round2(principal * rate / 100);
    var rows = [], opening = round2(principal);
    for (var y = 1; y <= years; y++) {
      var closing = round2(opening + yearlyInterest);
      rows.push({ year: y, opening: opening, interest: yearlyInterest, closing: closing });
      opening = closing;
    }
    var totalInterest = round2(yearlyInterest * years);
    var csvRows = [["Year", "Opening", "Interest", "Closing"]].concat(rows.map(function (r) {
      return [r.year, fmtNum(r.opening), fmtNum(r.interest), fmtNum(r.closing)];
    }));
    return { rows: rows, csv: stringifyCSV(csvRows), totalInterest: totalInterest };
  }

  TK.register("simple-interest-table-generator", function (root) {
    var wrap = TK.el('<div class="b12-tool">' +
      '<p class="note">Simple interest is worked out on the <strong>original principal every year</strong>, so the interest is the same amount each year and the balance grows in equal steps. ' +
      "The Simple Interest Calculator gives you one final answer; this tool shows the full year-by-year table so you can see the balance at the end of every year.</p>" +
      '<div class="calc-fields">' +
      '<label class="fld"><span>Principal (starting amount)</span><input type="number" class="f-principal" value="10000" min="0" step="any"></label>' +
      '<label class="fld"><span>Interest rate % per year</span><input type="number" class="f-rate" value="10" min="0" step="any"></label>' +
      '<label class="fld"><span>Years (1 to 50)</span><input type="number" class="f-years" value="5" min="1" max="50" step="1"></label>' +
      '</div><div class="b12-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".b12-out");
    function run() {
      try {
        var res = interestTable({
          principal: parseFloat(wrap.querySelector(".f-principal").value),
          rate: parseFloat(wrap.querySelector(".f-rate").value),
          years: parseFloat(wrap.querySelector(".f-years").value)
        });
        var last = res.rows[res.rows.length - 1];
        out.innerHTML = statGridHTML([["Interest every year", fmtNum(res.rows[0].interest)], ["Total interest", fmtNum(res.totalInterest)], ["Final amount", fmtNum(last.closing)]]) +
          tableHTML(["Year", "Opening", "Interest", "Closing"], res.rows.map(function (r) { return [r.year, fmtNum(r.opening), fmtNum(r.interest), fmtNum(r.closing)]; }));
        appendCsvButtons(out, res.csv, "simple-interest-table.csv");
      } catch (e) {
        out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>";
      }
    }
    wrap.querySelectorAll("input").forEach(function (el) {
      el.addEventListener("input", run); el.addEventListener("change", run);
    });
    run();
  }, makeLogic(interestTable, { interestTable: interestTable }));
})();
