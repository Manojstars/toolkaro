// ToolKaro Batch 12 — Data tools (surveys, registers, lab tables, chart data).
// Original implementations built on the shared TK scaffolds. Every tool
// registers a render function plus a pure `logic` value (callable itself,
// with every helper attached as a property) so smoke tests can verify
// known answers without touching the DOM.
(function () {
  "use strict";

  // ── CSV parsing / writing (RFC-4180 style: quoted fields may contain
  // the delimiter, escaped "" quotes and newlines) ─────────────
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
    return rows;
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
  // Tidy number formatting: kills float dust (10.000000000002 -> "10").
  function fmtNum(n) {
    if (n == null || !isFinite(n)) return "";
    var v = Math.round(n * 1e10) / 1e10;
    return String(v);
  }
  function cleanNum(n) { return Math.round(n * 1e10) / 1e10; }
  function num(v) { var n = parseFloat(v); return isNaN(n) ? null : n; }

  // Seeded randomness only (mulberry32) — never Math.random in logic.
  function mulberry32(seed) {
    var a = (Number(seed) >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Logic objects: callable (headline function) + helpers attached.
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
        accept: opts.accept || ".csv,.txt,text/csv,text/plain",
        label: opts.fileLabel || "Drop a file here or click to load it",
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
    var prev = out.querySelector(".b12-result");
    if (prev) prev.remove();
    var box = TK.el('<div class="b12-result"><label class="fld"><span>Result</span><textarea rows="9" readonly></textarea></label></div>');
    box.querySelector("textarea").value = text;
    out.appendChild(box);
    var row = TK.el('<div class="btn-row"><button type="button" class="btn ghost c">Copy result</button><button type="button" class="btn ghost d">Download</button></div>');
    row.querySelector(".c").addEventListener("click", function () {
      if (navigator.clipboard) navigator.clipboard.writeText(text);
      TK.toast("Copied to clipboard");
    });
    row.querySelector(".d").addEventListener("click", function () {
      var mime = /\.csv$/i.test(filename || "") ? "text/csv;charset=utf-8" : /\.json$/i.test(filename || "") ? "application/json" : "text/plain;charset=utf-8";
      TK.downloadText(text, filename || "toolkaro-result.txt", mime);
    });
    box.appendChild(row);
  }
  function note(out, text) {
    var p = TK.el('<p class="note"></p>');
    p.textContent = text;
    out.appendChild(p);
  }
  function tableHTML(headers, bodyRows) {
    return '<table class="inv-table"><thead><tr>' + headers.map(function (h) { return "<th>" + TK.esc(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + bodyRows.map(function (r) {
        return "<tr>" + r.map(function (c) { return "<td>" + TK.esc(String(c == null ? "" : c)) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
  }
  function fld(label, inner) { return '<label class="fld"><span>' + TK.esc(label) + "</span>" + inner + "</label>"; }

  // Resolve a column chosen by the user: a 0-based index, a 1-based number
  // string, or a header name (matched case-insensitively, spaces ignored
  // style differences forgiven). Returns -1 when not found.
  function resolveColumn(headers, spec) {
    if (spec == null || spec === "") return -1;
    if (typeof spec === "number") return spec >= 0 && spec < headers.length ? spec : -1;
    var s = String(spec).trim();
    if (/^\d+$/.test(s)) {
      var n = parseInt(s, 10);
      if (n >= 1 && n <= headers.length) return n - 1;
      if (n === 0) return 0;
    }
    var low = s.toLowerCase();
    for (var i = 0; i < headers.length; i++) {
      if (String(headers[i]).trim().toLowerCase() === low) return i;
    }
    var snake = low.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    for (var j = 0; j < headers.length; j++) {
      if (String(headers[j]).trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") === snake) return j;
    }
    return -1;
  }
  function splitList(v) {
    if (Array.isArray(v)) return v.slice();
    if (v == null || v === "") return [];
    return String(v).split(",").map(function (s) { return s.trim(); }).filter(function (s) { return s !== ""; });
  }

  /* ═══════════════ 1. Survey Data Cleaner ═══════════════ */
  function snakeCase(h) {
    var s = String(h == null ? "" : h).trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    return s || "column";
  }
  var YES_MAP = { y: "Yes", yes: "Yes", "true": "Yes", "1": "Yes" };
  var NO_MAP = { n: "No", no: "No", "false": "No", "0": "No" };
  var LIKERT_MAP = { "strongly agree": "5", "agree": "4", "neutral": "3", "disagree": "2", "strongly disagree": "1" };

  // opts: {idColumn (name/index, default first column), yesNoColumn,
  //        likertColumns (array or comma list of names/indexes)}
  function cleanSurvey(csv, opts) {
    opts = opts || {};
    var rows = parseCSV(String(csv == null ? "" : csv));
    if (!rows.length) throw new Error("Paste your survey CSV first — it needs a header row and at least one answer row.");
    var rawHeaders = rows[0].map(function (h) { return String(h).trim(); });
    var headers = rawHeaders.map(snakeCase);
    // Keep duplicate normalised headers readable: name, name_2, …
    var seenH = Object.create(null);
    headers = headers.map(function (h) {
      if (seenH[h]) { seenH[h]++; return h + "_" + seenH[h]; }
      seenH[h] = 1; return h;
    });
    var idIdx = opts.idColumn == null || opts.idColumn === "" ? 0 : resolveColumn(rawHeaders, opts.idColumn);
    if (idIdx < 0) idIdx = resolveColumn(headers, opts.idColumn);
    if (idIdx < 0) throw new Error("We could not find the respondent ID column \"" + opts.idColumn + "\" — check the name matches a header in your CSV.");
    var ynIdx = opts.yesNoColumn == null || opts.yesNoColumn === "" ? -1 : resolveColumn(rawHeaders, opts.yesNoColumn);
    if (ynIdx < 0 && opts.yesNoColumn) ynIdx = resolveColumn(headers, opts.yesNoColumn);
    if (opts.yesNoColumn && ynIdx < 0) throw new Error("We could not find the Yes/No column \"" + opts.yesNoColumn + "\" — check the name matches a header in your CSV.");
    var likertIdx = splitList(opts.likertColumns).map(function (spec) {
      var i = resolveColumn(rawHeaders, spec);
      if (i < 0) i = resolveColumn(headers, spec);
      if (i < 0) throw new Error("We could not find the Likert column \"" + spec + "\" — check the name matches a header in your CSV.");
      return i;
    });

    var body = rows.slice(1);
    var rowsIn = body.length, blankRowsRemoved = 0, duplicatesRemoved = 0, yesNoConverted = 0, likertConverted = 0;
    var seenIds = Object.create(null), outRows = [];
    body.forEach(function (r) {
      var cells = headers.map(function (_, i) { return String(r[i] == null ? "" : r[i]).trim(); });
      if (cells.every(function (c) { return c === ""; })) { blankRowsRemoved++; return; }
      var id = cells[idIdx];
      if (id !== "") {
        if (seenIds[id]) { duplicatesRemoved++; return; }
        seenIds[id] = 1;
      }
      if (ynIdx >= 0) {
        var low = cells[ynIdx].toLowerCase();
        if (Object.prototype.hasOwnProperty.call(YES_MAP, low)) { cells[ynIdx] = YES_MAP[low]; yesNoConverted++; }
        else if (Object.prototype.hasOwnProperty.call(NO_MAP, low)) { cells[ynIdx] = NO_MAP[low]; yesNoConverted++; }
      }
      likertIdx.forEach(function (ci) {
        var lv = cells[ci].toLowerCase();
        if (Object.prototype.hasOwnProperty.call(LIKERT_MAP, lv)) { cells[ci] = LIKERT_MAP[lv]; likertConverted++; }
      });
      outRows.push(cells);
    });
    return {
      csv: stringifyCSV([headers].concat(outRows)),
      report: {
        rowsIn: rowsIn, rowsOut: outRows.length, blankRowsRemoved: blankRowsRemoved,
        duplicatesRemoved: duplicatesRemoved, yesNoConverted: yesNoConverted, likertConverted: likertConverted
      }
    };
  }

  TK.register("survey-data-cleaner", function (root) {
    var shell = dataShell(root, {
      label: "Survey CSV (first row is the header)", file: true, runLabel: "Clean survey data",
      sample: "Respondent ID,Full Name,Attended Before?,Satisfaction Level\nS1, Asha Rao ,y,Strongly agree\nS2,Ravi Kumar,YES,Agree\nS1,Asha Rao,yes,Agree\n,,\nS3,Meera Iyer,n,Neutral",
      run: function (text, controls, out) {
        var likert = controls.querySelector(".f-likert").value;
        var res = cleanSurvey(text, {
          idColumn: controls.querySelector(".f-id").value.trim(),
          yesNoColumn: controls.querySelector(".f-yesno").value.trim(),
          likertColumns: likert
        });
        out.innerHTML = "";
        var r = res.report;
        note(out, "Rows in: " + r.rowsIn + " → out: " + r.rowsOut + ". Blank rows removed: " + r.blankRowsRemoved +
          ". Duplicate IDs removed: " + r.duplicatesRemoved + ". Yes/No answers tidied: " + r.yesNoConverted +
          ". Likert answers turned into numbers: " + r.likertConverted + ".");
        textOut(out, res.csv, "survey-cleaned.csv");
      }
    });
    shell.controls.innerHTML =
      fld("Respondent ID column (name or number; blank = first column)", '<input class="f-id" placeholder="e.g. Respondent ID">') +
      fld("Yes/No column to tidy (optional)", '<input class="f-yesno" placeholder="e.g. Attended Before?">') +
      fld("Likert columns, comma-separated (optional)", '<input class="f-likert" placeholder="e.g. Satisfaction Level">');
    shell.run();
  }, makeLogic(cleanSurvey, { cleanSurvey: cleanSurvey, parse: parseCSV, stringify: stringifyCSV }));

  /* ═══════════════ 2. Marks Sheet Data Formatter ═══════════════ */
  function detectDelimiter(text) {
    var firstLine = "";
    var lines = String(text).split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) { if (lines[i].trim()) { firstLine = lines[i]; break; } }
    var counts = { ",": 0, ";": 0, "\t": 0 };
    var inQ = false;
    for (var j = 0; j < firstLine.length; j++) {
      var c = firstLine[j];
      if (c === '"') inQ = !inQ;
      else if (!inQ && counts.hasOwnProperty(c)) counts[c]++;
    }
    var best = ",", bestN = -1;
    Object.keys(counts).forEach(function (d) { if (counts[d] > bestN) { bestN = counts[d]; best = d; } });
    return best;
  }
  // text: register rows with Roll, Name then one column per subject.
  // opts: {maxMarks} (default 100). Bad marks stay visible; they are
  // listed in `issues`, never silently dropped.
  function formatMarksSheet(text, opts) {
    opts = opts || {};
    var maxMarks = opts.maxMarks == null ? 100 : Number(opts.maxMarks);
    if (!isFinite(maxMarks) || maxMarks <= 0) throw new Error("Maximum marks must be a number bigger than zero, like 100.");
    if (text == null || !String(text).trim()) throw new Error("Paste your marks register first — a header row with Roll, Name and subject columns, then one row per student.");
    var delim = detectDelimiter(text);
    var rows = parseCSV(String(text), delim).filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); });
    if (rows.length < 2) throw new Error("We found the header row but no student rows — add at least one student under it.");
    var headers = rows[0].map(function (h) { return String(h).trim().replace(/\s+/g, " "); });
    if (headers.length < 3) throw new Error("The register needs at least three columns: Roll, Name and one subject column.");
    var rollIdx = resolveColumn(headers, "roll");
    if (rollIdx < 0) rollIdx = resolveColumn(headers, "roll no");
    if (rollIdx < 0) rollIdx = 0;
    var nameIdx = resolveColumn(headers, "name");
    if (nameIdx < 0) nameIdx = rollIdx === 0 ? 1 : 0;
    var issues = [];
    var body = rows.slice(1).map(function (r, ri) {
      var cells = headers.map(function (_, i) { return String(r[i] == null ? "" : r[i]).trim(); });
      cells[nameIdx] = cells[nameIdx].replace(/\s+/g, " ");
      headers.forEach(function (h, ci) {
        if (ci === rollIdx || ci === nameIdx) return;
        var v = cells[ci];
        if (v === "") return;
        var n = num(v);
        if (n === null) issues.push("Row " + (ri + 2) + " (" + (cells[nameIdx] || cells[rollIdx]) + "): \"" + v + "\" in " + h + " is not a number — kept as typed, please fix it in the register.");
        else if (n < 0 || n > maxMarks) issues.push("Row " + (ri + 2) + " (" + (cells[nameIdx] || cells[rollIdx]) + "): mark " + v + " in " + h + " is outside 0–" + maxMarks + " — kept as typed, please check it.");
      });
      return cells;
    });
    body.sort(function (a, b) {
      var an = num(a[rollIdx]), bn = num(b[rollIdx]);
      if (an !== null && bn !== null) return an - bn;
      return String(a[rollIdx]).localeCompare(String(b[rollIdx]));
    });
    return { csv: stringifyCSV([headers].concat(body)), issues: issues, students: body.length };
  }

  TK.register("marks-sheet-data-formatter", function (root) {
    var shell = dataShell(root, {
      label: "Messy marks register (comma, semicolon or tab separated)", file: true, runLabel: "Format marks sheet",
      sample: "Roll;Name;Maths;Science\n3;  Ravi   Kumar ;88;91\n1;Asha Rao;95;105\n2;Meera Iyer;eighty;77",
      run: function (text, controls, out) {
        var res = formatMarksSheet(text, { maxMarks: parseFloat(controls.querySelector(".f-max").value) });
        out.innerHTML = "";
        note(out, res.students + " student(s), sorted by roll number." + (res.issues.length ? " " + res.issues.length + " mark(s) need a look — listed below and kept visible in the sheet." : " All marks look fine."));
        if (res.issues.length) {
          var ul = TK.el('<ul class="b12-issues"></ul>');
          res.issues.forEach(function (s) { var li = document.createElement("li"); li.textContent = s; ul.appendChild(li); });
          out.appendChild(ul);
        }
        textOut(out, res.csv, "marks-sheet.csv");
      }
    });
    shell.controls.innerHTML = fld("Maximum marks per subject", '<input type="number" class="f-max" value="100" min="1" step="any">');
    shell.run();
  }, makeLogic(formatMarksSheet, { formatMarksSheet: formatMarksSheet, detectDelimiter: detectDelimiter, parse: parseCSV, stringify: stringifyCSV }));

  /* ═══════════════ 3. Graph Data Point Extractor (Manual) ═══════════════ */
  // cal (flat): {x1:{pixel,value}, x2:{pixel,value}, xScale, y1, y2, yScale}
  // cal (nested): {x:{p1,p2,scale}, y:{p1,p2,scale}} — both accepted.
  // scale is "linear" (default) or "log" / "log10".
  function axisCal(cal, axis) {
    var a = null, scale = "linear";
    if (cal[axis] && (cal[axis].p1 || cal[axis]["1"])) a = cal[axis];
    else if (cal[axis + "1"] || cal[axis + "2"]) a = { p1: cal[axis + "1"], p2: cal[axis + "2"] };
    if (!a) throw new Error("Calibration is missing the " + axis.toUpperCase() + " axis — give two known points (pixel + value) for it.");
    var p1 = a.p1 || a["1"], p2 = a.p2 || a["2"];
    scale = String(cal[axis + "Scale"] || a.scale || "linear").toLowerCase();
    if (!p1 || !p2 || !isFinite(Number(p1.pixel)) || !isFinite(Number(p2.pixel)) || !isFinite(Number(p1.value)) || !isFinite(Number(p2.value))) {
      throw new Error("Each calibration point needs a pixel position and a value — check the " + axis.toUpperCase() + " axis points.");
    }
    if (Number(p1.pixel) === Number(p2.pixel)) throw new Error("The two " + axis.toUpperCase() + " calibration points sit on the same pixel — pick two different points on that axis.");
    var isLog = scale === "log" || scale === "log10";
    if (isLog && (Number(p1.value) <= 0 || Number(p2.value) <= 0)) {
      throw new Error("A log scale needs positive values — a " + axis.toUpperCase() + " calibration value is " + (Number(p1.value) <= 0 ? p1.value : p2.value) + ". Use a linear scale, or pick calibration points with values above zero.");
    }
    return { p1: { pixel: Number(p1.pixel), value: Number(p1.value) }, p2: { pixel: Number(p2.pixel), value: Number(p2.value) }, log: isLog };
  }
  function axisValue(ax, pixel) {
    var t = (pixel - ax.p1.pixel) / (ax.p2.pixel - ax.p1.pixel);
    if (ax.log) {
      var lv = Math.log10(ax.p1.value) + t * (Math.log10(ax.p2.value) - Math.log10(ax.p1.value));
      return Math.pow(10, lv);
    }
    return ax.p1.value + t * (ax.p2.value - ax.p1.value);
  }
  function extractPoints(cal, points) {
    if (!cal) throw new Error("Set the axis calibration first — two known points on each axis.");
    var ax = axisCal(cal, "x"), ay = axisCal(cal, "y");
    if (!points || !points.length) throw new Error("Add at least one graph point (click the picture, or type pixel coordinates).");
    return points.map(function (p, i) {
      var px = Array.isArray(p) ? Number(p[0]) : Number(p.x != null ? p.x : p.px);
      var py = Array.isArray(p) ? Number(p[1]) : Number(p.y != null ? p.y : p.py);
      if (!isFinite(px) || !isFinite(py)) throw new Error("Point " + (i + 1) + " does not have two pixel numbers — check the coordinates list.");
      return { x: cleanNum(axisValue(ax, px)), y: cleanNum(axisValue(ay, py)) };
    });
  }
  function pointsToCSV(pts) {
    return stringifyCSV([["x", "y"]].concat(pts.map(function (p) { return [fmtNum(p.x), fmtNum(p.y)]; })));
  }

  TK.register("graph-data-point-extractor-manual", function (root) {
    var points = [];
    var wrap = TK.el('<div class="b12-tool"><div class="calc-fields">' +
      fld("X axis — point 1 pixel", '<input type="number" class="x1p" value="100" step="any">') +
      fld("X axis — point 1 value", '<input type="number" class="x1v" value="0" step="any">') +
      fld("X axis — point 2 pixel", '<input type="number" class="x2p" value="300" step="any">') +
      fld("X axis — point 2 value", '<input type="number" class="x2v" value="10" step="any">') +
      fld("X axis scale", '<select class="xscale"><option value="linear">Linear</option><option value="log">Log (base 10)</option></select>') +
      fld("Y axis — point 1 pixel", '<input type="number" class="y1p" value="300" step="any">') +
      fld("Y axis — point 1 value", '<input type="number" class="y1v" value="0" step="any">') +
      fld("Y axis — point 2 pixel", '<input type="number" class="y2p" value="100" step="any">') +
      fld("Y axis — point 2 value", '<input type="number" class="y2v" value="20" step="any">') +
      fld("Y axis scale", '<select class="yscale"><option value="linear">Linear</option><option value="log">Log (base 10)</option></select>') +
      '</div>' +
      '<label class="fld"><span>Graph picture (optional — click it to add points)</span></label>' +
      '<div class="b12-dz"></div><div class="b12-stage"></div>' +
      '<label class="fld"><span>Point pixels — one per line as x, y (typing works without a picture)</span><textarea class="f-points" rows="5">200, 200</textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary b12-run">Extract data points</button>' +
      '<button type="button" class="btn ghost b12-clear">Clear clicked points</button></div>' +
      '<div class="b12-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".b12-out"), stage = wrap.querySelector(".b12-stage");
    function calFromUI() {
      function v(cls) { return parseFloat(wrap.querySelector("." + cls).value); }
      return {
        x1: { pixel: v("x1p"), value: v("x1v") }, x2: { pixel: v("x2p"), value: v("x2v") }, xScale: wrap.querySelector(".xscale").value,
        y1: { pixel: v("y1p"), value: v("y1v") }, y2: { pixel: v("y2p"), value: v("y2v") }, yScale: wrap.querySelector(".yscale").value
      };
    }
    function typedPoints() {
      return wrap.querySelector(".f-points").value.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
        var parts = l.split(/[,\t ]+/).filter(Boolean);
        return { x: parseFloat(parts[0]), y: parseFloat(parts[1]) };
      });
    }
    function run() {
      try {
        var all = points.concat(typedPoints());
        var res = extractPoints(calFromUI(), all);
        out.innerHTML = "";
        note(out, res.length + " point(s) extracted. Pixel positions are counted in the picture's own pixels (top-left corner is 0, 0).");
        var div = TK.el("<div></div>");
        div.innerHTML = tableHTML(["Point", "Pixel x", "Pixel y", "Data x", "Data y"], res.map(function (p, i) { return [i + 1, all[i].x, all[i].y, fmtNum(p.x), fmtNum(p.y)]; }));
        out.appendChild(div);
        textOut(out, pointsToCSV(res), "graph-data-points.csv");
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".b12-dz").appendChild(TK.dropzone({
      accept: ".png,.jpg,.jpeg,.gif,.webp,image/*", label: "Drop the graph picture here or click to load it",
      onFiles: function (files) {
        TK.loadImage(files[0]).then(function (r) {
          stage.innerHTML = "";
          r.img.style.maxWidth = "100%"; r.img.style.cursor = "crosshair";
          r.img.setAttribute("alt", "Your graph — click to add data points");
          stage.appendChild(r.img);
          r.img.addEventListener("click", function (ev) {
            var rect = r.img.getBoundingClientRect();
            var px = Math.round((ev.clientX - rect.left) * r.img.naturalWidth / rect.width);
            var py = Math.round((ev.clientY - rect.top) * r.img.naturalHeight / rect.height);
            points.push({ x: px, y: py });
            TK.toast("Point added at pixel " + px + ", " + py + " (" + points.length + " clicked)");
            run();
          });
        }).catch(function (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; });
      }
    }));
    wrap.querySelector(".b12-run").addEventListener("click", run);
    wrap.querySelector(".b12-clear").addEventListener("click", function () { points = []; run(); });
    run();
  }, makeLogic(extractPoints, { extractPoints: extractPoints, toCSV: pointsToCSV, parse: parseCSV, stringify: stringifyCSV }));

  /* ═══════════════ 4. Data Table to Chart Data Converter ═══════════════ */
  function parseAnyTable(text) {
    var src = String(text == null ? "" : text);
    if (!src.trim()) throw new Error("Paste a table first — CSV, tab-separated, or a Markdown table all work.");
    var lines = src.split(/\r?\n/).filter(function (l) { return l.trim() !== ""; });
    var mdLines = lines.filter(function (l) { return l.trim().charAt(0) === "|"; });
    if (mdLines.length >= 2 && mdLines.length === lines.length) {
      var rows = mdLines.map(function (l) {
        var t = l.trim();
        if (t.charAt(0) === "|") t = t.slice(1);
        if (t.charAt(t.length - 1) === "|") t = t.slice(0, -1);
        return t.split("|").map(function (c) { return c.trim(); });
      });
      rows = rows.filter(function (r) { return !r.every(function (c) { return /^:?-{2,}:?$/.test(c); }); });
      return rows;
    }
    return parseCSV(src, detectDelimiter(src));
  }
  // opts: {labelColumn (name/index, default first), valueColumns (names/indexes, default all others)}
  function toChartData(text, opts) {
    opts = opts || {};
    var rows = parseAnyTable(text);
    if (rows.length < 2) throw new Error("The table needs a header row and at least one data row.");
    var headers = rows[0].map(function (h) { return String(h).trim(); });
    var labelIdx = opts.labelColumn == null || opts.labelColumn === "" ? 0 : resolveColumn(headers, opts.labelColumn);
    if (labelIdx < 0) throw new Error("We could not find the label column \"" + opts.labelColumn + "\" — check the name matches a header in your table.");
    var valIdx;
    if (opts.valueColumns && splitList(opts.valueColumns).length) {
      valIdx = splitList(opts.valueColumns).map(function (spec) {
        var i = resolveColumn(headers, spec);
        if (i < 0) throw new Error("We could not find the value column \"" + spec + "\" — check the name matches a header in your table.");
        return i;
      });
    } else {
      valIdx = headers.map(function (_, i) { return i; }).filter(function (i) { return i !== labelIdx; });
    }
    if (!valIdx.length) throw new Error("Pick at least one value column to turn into chart data.");
    var body = rows.slice(1);
    var labels = body.map(function (r) { return String(r[labelIdx] == null ? "" : r[labelIdx]).trim(); });
    var datasets = valIdx.map(function (ci) {
      return {
        label: headers[ci] || "Column " + (ci + 1),
        data: body.map(function (r) { var n = num(r[ci]); return n === null ? null : cleanNum(n); })
      };
    });
    var chartJs = { labels: labels, datasets: datasets };
    var csvRows = [[headers[labelIdx] || "Label"].concat(datasets.map(function (d) { return d.label; }))];
    body.forEach(function (r, ri) {
      csvRows.push([labels[ri]].concat(datasets.map(function (d) { return d.data[ri] === null ? "" : fmtNum(d.data[ri]); })));
    });
    return { labels: labels, datasets: datasets, chartJs: chartJs, csv: stringifyCSV(csvRows) };
  }

  TK.register("data-table-to-chart-data-converter", function (root) {
    var shell = dataShell(root, {
      label: "Table (CSV, TSV or Markdown)", file: true, runLabel: "Convert to chart data",
      sample: "| Month | Sales | Visits |\n| --- | --- | --- |\n| Jan | 120 | 900 |\n| Feb | 180 | 1250 |\n| Mar | 150 | 1100 |",
      run: function (text, controls, out) {
        var res = toChartData(text, {
          labelColumn: controls.querySelector(".f-label").value.trim(),
          valueColumns: controls.querySelector(".f-values").value
        });
        out.innerHTML = "";
        note(out, res.labels.length + " labels and " + res.datasets.length + " dataset(s): " + res.datasets.map(function (d) { return d.label; }).join(", ") + ". The JSON below drops straight into Chart.js as {labels, datasets}.");
        textOut(out, JSON.stringify(res.chartJs, null, 2), "chart-data.json");
        var csvNote = TK.el('<p class="note">Clean CSV version of the same table:</p>');
        out.appendChild(csvNote);
        textOut(out, res.csv, "chart-data.csv");
      }
    });
    shell.controls.innerHTML =
      fld("Label column (name or number; blank = first column)", '<input class="f-label" placeholder="e.g. Month">') +
      fld("Value columns, comma-separated (blank = all other columns)", '<input class="f-values" placeholder="e.g. Sales, Visits">');
    shell.run();
  }, makeLogic(toChartData, { toChartData: toChartData, parseTable: parseAnyTable, parse: parseCSV, stringify: stringifyCSV }));

  /* ═══════════════ 5. Random Sample Picker ═══════════════ */
  function sampleItems(items, n, seed, replacement) {
    var list = (items || []).map(function (x) { return String(x); });
    if (!list.length) throw new Error("Add some items first — one per line, or a list to pick from.");
    n = Number(n);
    if (!isFinite(n) || Math.floor(n) !== n || n < 1) throw new Error("Sample size must be a whole number of 1 or more.");
    if (!replacement && n > list.length) throw new Error("You asked for " + n + " different items but the list only has " + list.length + " — lower the sample size, or allow picking with replacement.");
    var rng = mulberry32(seed == null ? 1 : seed);
    var i, j, tmp;
    if (replacement) {
      var outRep = [];
      for (i = 0; i < n; i++) outRep.push(list[Math.floor(rng() * list.length)]);
      return outRep;
    }
    var copy = list.slice();
    for (i = copy.length - 1; i > 0; i--) {
      j = Math.floor(rng() * (i + 1));
      tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
    }
    return copy.slice(0, n);
  }
  function itemsFromText(text) {
    var src = String(text == null ? "" : text);
    if (!src.trim()) return [];
    // A CSV with several columns: use the first column. Otherwise one item per line.
    var firstLine = src.split(/\r?\n/).filter(function (l) { return l.trim(); })[0] || "";
    if (firstLine.indexOf(",") >= 0 || firstLine.indexOf("\t") >= 0 || firstLine.indexOf(";") >= 0) {
      var rows = parseCSV(src, detectDelimiter(src));
      // Skip a header row: its first cell is a plain word (Roll, ID, Name…)
      // while the data cells below it look like IDs or numbers.
      if (rows.length > 1) {
        var h = String(rows[0][0] == null ? "" : rows[0][0]).trim();
        var dataLike = rows.slice(1).filter(function (r) { var v = String(r[0] == null ? "" : r[0]).trim(); return v !== "" && (/\d/.test(v) || v.length <= 3); }).length;
        if (/^[A-Za-z][A-Za-z .]*$/.test(h) && dataLike >= Math.ceil((rows.length - 1) / 2)) rows = rows.slice(1);
      }
      return rows.map(function (r) { return String(r[0] == null ? "" : r[0]).trim(); }).filter(function (x) { return x !== ""; });
    }
    return src.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(function (s) { return s !== ""; });
  }

  TK.register("random-sample-picker", function (root) {
    var shell = dataShell(root, {
      label: "Items or IDs (one per line, or a CSV — its first column is used)", file: true, runLabel: "Pick the sample",
      sample: "S01\nS02\nS03\nS04\nS05\nS06\nS07\nS08\nS09\nS10",
      run: function (text, controls, out) {
        var items = itemsFromText(text);
        var picked = sampleItems(items, parseInt(controls.querySelector(".f-n").value, 10), parseInt(controls.querySelector(".f-seed").value, 10), controls.querySelector(".f-rep").checked);
        out.innerHTML = "";
        note(out, "Picked " + picked.length + " of " + items.length + " items with seed " + controls.querySelector(".f-seed").value + " — the same seed and list always give this same sample, so anyone can check it.");
        textOut(out, picked.join("\n"), "sample.txt");
        var csvBtn = TK.el('<div class="btn-row"><button type="button" class="btn ghost">Download sample as CSV</button></div>');
        csvBtn.querySelector("button").addEventListener("click", function () {
          TK.downloadText(stringifyCSV([["item"]].concat(picked.map(function (p) { return [p]; }))), "sample.csv", "text/csv;charset=utf-8");
        });
        out.appendChild(csvBtn);
      }
    });
    shell.controls.innerHTML =
      fld("Sample size", '<input type="number" class="f-n" value="3" min="1">') +
      fld("Seed (same seed = same sample)", '<input type="number" class="f-seed" value="42">') +
      '<label><input type="checkbox" class="f-rep"> Allow replacement (an item can be picked more than once)</label>';
    shell.run();
  }, makeLogic(sampleItems, { sampleItems: sampleItems, fromText: itemsFromText, mulberry32: mulberry32, parse: parseCSV, stringify: stringifyCSV }));

  /* ═══════════════ 6. Roll Number List Generator ═══════════════ */
  function generateRolls(opts) {
    opts = opts || {};
    var prefix = opts.prefix == null ? "" : String(opts.prefix);
    var suffix = opts.suffix == null ? "" : String(opts.suffix);
    var start = Number(opts.start == null ? 1 : opts.start);
    var count = Number(opts.count);
    var padding = Number(opts.padding || 0);
    if (!isFinite(start) || Math.floor(start) !== start) throw new Error("The starting number must be a whole number, like 101.");
    if (!isFinite(count) || Math.floor(count) !== count || count < 1 || count > 5000) throw new Error("How many roll numbers? Give a whole number between 1 and 5000.");
    if (!isFinite(padding) || Math.floor(padding) !== padding || padding < 0 || padding > 12) throw new Error("Padding must be a whole number between 0 and 12 (0 means numbers like 7, 8, 9 with no leading zeros).");
    var rolls = [];
    for (var i = 0; i < count; i++) {
      var v = start + i, sign = v < 0 ? "-" : "", n = String(Math.abs(v));
      if (padding > 0) { while (n.length < padding) n = "0" + n; }
      rolls.push(prefix + sign + n + suffix);
    }
    return { rolls: rolls, csv: rolls.join("\n") };
  }

  TK.register("roll-number-list-generator", function (root) {
    var wrap = TK.el('<div class="b12-tool"><div class="calc-fields">' +
      fld("Prefix (letters before the number)", '<input class="f-prefix" value="CS-">') +
      fld("First number", '<input type="number" class="f-start" value="101">') +
      fld("How many roll numbers (1–5000)", '<input type="number" class="f-count" value="10" min="1" max="5000">') +
      fld("Padding — minimum digits, 0 = none (3 gives 007)", '<input type="number" class="f-padding" value="0" min="0" max="12">') +
      fld("Suffix (letters after the number)", '<input class="f-suffix" value="">') +
      '</div><div class="btn-row"><button type="button" class="btn primary b12-run">Generate roll numbers</button></div>' +
      '<div class="b12-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".b12-out");
    function run() {
      try {
        var res = generateRolls({
          prefix: wrap.querySelector(".f-prefix").value, start: parseFloat(wrap.querySelector(".f-start").value),
          count: parseFloat(wrap.querySelector(".f-count").value), padding: parseFloat(wrap.querySelector(".f-padding").value),
          suffix: wrap.querySelector(".f-suffix").value
        });
        out.innerHTML = "";
        note(out, res.rolls.length + " roll numbers, from " + res.rolls[0] + " to " + res.rolls[res.rolls.length - 1] + ".");
        textOut(out, res.csv, "roll-numbers.csv");
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".b12-run").addEventListener("click", run);
    wrap.querySelectorAll("input").forEach(function (el) { el.addEventListener("input", run); });
    run();
  }, makeLogic(generateRolls, { generateRolls: generateRolls }));

  /* ═══════════════ 7. Attendance Register Formatter ═══════════════ */
  // CSV: Roll, Name, then one column per session date with P / A / L codes.
  // L (late / half day) counts as 0.5 present. Blank = not recorded.
  function formatAttendance(csv) {
    var rows = parseCSV(String(csv == null ? "" : csv)).filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); });
    if (rows.length < 2) throw new Error("Paste the attendance CSV first — a header row (Roll, Name, then one column per session date) and at least one student row.");
    var headers = rows[0].map(function (h) { return String(h).trim(); });
    if (headers.length < 3) throw new Error("The register needs Roll, Name and at least one session date column.");
    var rollIdx = resolveColumn(headers, "roll");
    if (rollIdx < 0) rollIdx = 0;
    var nameIdx = resolveColumn(headers, "name");
    if (nameIdx < 0) nameIdx = rollIdx === 0 ? 1 : 0;
    var sessionIdx = headers.map(function (_, i) { return i; }).filter(function (i) { return i !== rollIdx && i !== nameIdx; });
    var issues = [];
    var students = [];
    var outRows = rows.slice(1).map(function (r, ri) {
      var cells = headers.map(function (_, i) { return String(r[i] == null ? "" : r[i]).trim(); });
      var sessions = 0, present = 0;
      sessionIdx.forEach(function (ci) {
        var raw = cells[ci];
        if (raw === "") return; // not recorded
        var code = raw.toUpperCase();
        if (code === "P" || code === "A" || code === "L") {
          cells[ci] = code;
          sessions++;
          present += code === "P" ? 1 : code === "L" ? 0.5 : 0;
        } else {
          issues.push("Row " + (ri + 2) + " (" + (cells[nameIdx] || cells[rollIdx]) + "): \"" + raw + "\" under " + headers[ci] + " is not P, A or L — left as typed and not counted.");
        }
      });
      var percent = sessions ? cleanNum(present / sessions * 100) : null;
      var st = { roll: cells[rollIdx], name: cells[nameIdx], sessions: sessions, present: present, percent: percent };
      students.push(st);
      return cells.concat([String(sessions), fmtNum(present), percent === null ? "" : fmtNum(percent)]);
    });
    var outHeaders = headers.concat(["Sessions", "Present", "Attendance %"]);
    return { csv: stringifyCSV([outHeaders].concat(outRows)), students: students, issues: issues };
  }

  TK.register("attendance-register-formatter", function (root) {
    var shell = dataShell(root, {
      label: "Attendance CSV — Roll, Name, then one column per session date (P = present, A = absent, L = late, counts half)", file: true, runLabel: "Format register",
      sample: "Roll,Name,01 Dec,02 Dec,03 Dec,04 Dec\n1,Asha Rao,P,P,A,L\n2,Ravi Kumar,p,a,P,\n3,Meera Iyer,P,X,P,P",
      run: function (text, controls, out) {
        var res = formatAttendance(text);
        out.innerHTML = "";
        var div = TK.el("<div></div>");
        div.innerHTML = tableHTML(["Roll", "Name", "Sessions", "Present", "Attendance %"],
          res.students.map(function (s) { return [s.roll, s.name, s.sessions, fmtNum(s.present), s.percent === null ? "— (no sessions recorded)" : fmtNum(s.percent) + "%"]; }));
        out.appendChild(div);
        if (res.issues.length) {
          note(out, res.issues.length + " code(s) were not P, A or L:");
          var ul = TK.el('<ul class="b12-issues"></ul>');
          res.issues.forEach(function (s) { var li = document.createElement("li"); li.textContent = s; ul.appendChild(li); });
          out.appendChild(ul);
        }
        textOut(out, res.csv, "attendance-register.csv");
      }
    });
    shell.run();
  }, makeLogic(formatAttendance, { formatAttendance: formatAttendance, parse: parseCSV, stringify: stringifyCSV }));

  /* ═══════════════ 8. Lab Reading Table Maker ═══════════════ */
  // opts: {readings:[numbers], zeroError, leastCount}
  function correctReadings(opts) {
    opts = opts || {};
    var readings = (opts.readings || []).map(function (v) { return Number(v); });
    if (!readings.length) throw new Error("Add at least one observed reading.");
    readings.forEach(function (v, i) {
      if (!isFinite(v)) throw new Error("Reading " + (i + 1) + " is not a number — check the readings list.");
    });
    var zeroError = opts.zeroError == null ? 0 : Number(opts.zeroError);
    if (!isFinite(zeroError)) throw new Error("Zero error must be a number, like 0.2 (use 0 if the instrument has none).");
    var leastCount = opts.leastCount == null ? null : Number(opts.leastCount);
    if (leastCount != null && (!isFinite(leastCount) || leastCount < 0)) throw new Error("Least count must be a number of 0 or more, like 0.1.");
    var corrected = readings.map(function (v) { return cleanNum(v - zeroError); });
    var mean = cleanNum(corrected.reduce(function (a, b) { return a + b; }, 0) / corrected.length);
    var tableRows = [["Trial", "Observed", "Corrected"]].concat(readings.map(function (v, i) { return [String(i + 1), fmtNum(cleanNum(v)), fmtNum(corrected[i])]; }));
    var table = stringifyCSV(tableRows);
    if (leastCount != null && leastCount > 0) table += "\nMean corrected reading: " + fmtNum(mean) + " ± " + fmtNum(leastCount) + " (least count)";
    return { corrected: corrected, mean: mean, table: table };
  }
  function readingsFromText(text) {
    return String(text == null ? "" : text).split(/[\s,;]+/).filter(function (s) { return s !== ""; }).map(function (s) { return Number(s); });
  }

  TK.register("lab-reading-table-maker", function (root) {
    var wrap = TK.el('<div class="b12-tool">' +
      '<label class="fld"><span>Observed readings (one per line, or separated by commas)</span><textarea class="f-readings" rows="5">10.2\n10.4\n10.3</textarea></label>' +
      '<div class="calc-fields">' +
      fld("Zero error (subtracted from every reading; 0 if none)", '<input type="number" class="f-zero" value="0.2" step="any">') +
      fld("Least count of the instrument (for the ± line; blank to skip)", '<input type="number" class="f-lc" value="0.1" step="any">') +
      '</div><div class="btn-row"><button type="button" class="btn primary b12-run">Make the readings table</button></div>' +
      '<div class="b12-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".b12-out");
    function run() {
      try {
        var lcRaw = wrap.querySelector(".f-lc").value.trim();
        var res = correctReadings({
          readings: readingsFromText(wrap.querySelector(".f-readings").value),
          zeroError: parseFloat(wrap.querySelector(".f-zero").value),
          leastCount: lcRaw === "" ? null : parseFloat(lcRaw)
        });
        out.innerHTML = "";
        var div = TK.el("<div></div>");
        div.innerHTML = tableHTML(["Trial", "Observed", "Corrected"],
          res.corrected.map(function (c, i) { return [i + 1, fmtNum(cleanNum(readingsFromText(wrap.querySelector(".f-readings").value)[i])), fmtNum(c)]; }));
        out.appendChild(div);
        note(out, "Corrected = observed − zero error. Mean corrected reading: " + fmtNum(res.mean) +
          (lcRaw === "" ? "." : " ± " + lcRaw + " (the least count — the smallest step this instrument can show, so the true value sits within one least count of the reading)."));
        textOut(out, res.table, "lab-readings.csv");
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".b12-run").addEventListener("click", run);
    run();
  }, makeLogic(correctReadings, { correctReadings: correctReadings, fromText: readingsFromText, parse: parseCSV, stringify: stringifyCSV }));

  /* ═══════════════ 9. Observation Table Generator ═══════════════ */
  function makeObservationTable(opts) {
    opts = opts || {};
    var columns = splitList(opts.columns).map(function (c) { return String(c).trim(); }).filter(Boolean);
    if (!columns.length) throw new Error("Name at least one column for the table, like \"Length (cm), Time (s)\".");
    var rows = Number(opts.rows);
    if (!isFinite(rows) || Math.floor(rows) !== rows || rows < 1 || rows > 200) throw new Error("How many rows? Give a whole number between 1 and 200.");
    var header = ["Trial"].concat(columns);
    var csvRows = [header];
    var i, j;
    for (i = 1; i <= rows; i++) {
      var r = [String(i)];
      for (j = 0; j < columns.length; j++) r.push("");
      csvRows.push(r);
    }
    var md = "| " + header.join(" | ") + " |\n| " + header.map(function () { return "---"; }).join(" | ") + " |\n" +
      csvRows.slice(1).map(function (r) { return "| " + r.map(function (c) { return c === "" ? " " : c; }).join(" | ") + " |"; }).join("\n");
    return { csv: stringifyCSV(csvRows), markdown: md };
  }

  TK.register("observation-table-generator", function (root) {
    var wrap = TK.el('<div class="b12-tool"><div class="calc-fields">' +
      fld("Columns to observe, comma-separated", '<input class="f-cols" value="Length (cm), Time for 10 swings (s), Period (s)">') +
      fld("Number of rows / trials (1–200)", '<input type="number" class="f-rows" value="5" min="1" max="200">') +
      '</div><div class="btn-row"><button type="button" class="btn primary b12-run">Generate blank table</button></div>' +
      '<div class="b12-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".b12-out");
    function run() {
      try {
        var res = makeObservationTable({ columns: wrap.querySelector(".f-cols").value, rows: parseFloat(wrap.querySelector(".f-rows").value) });
        out.innerHTML = "";
        note(out, "A blank table to print or copy into your record book. Already taken readings and want zero-error correction and a mean instead? Use the Lab Reading Table Maker.");
        textOut(out, res.csv, "observation-table.csv");
        var mdNote = TK.el('<p class="note">Markdown version (for notes and docs):</p>');
        out.appendChild(mdNote);
        textOut(out, res.markdown, "observation-table.md");
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".b12-run").addEventListener("click", run);
    wrap.querySelectorAll("input").forEach(function (el) { el.addEventListener("input", run); });
    run();
  }, makeLogic(makeObservationTable, { makeObservationTable: makeObservationTable }));

  /* ═══════════════ 10. Result Data Percentile Maker ═══════════════ */
  // Percentile rank per student: (countBelow + 0.5 × countEqual) / N × 100.
  // Rank is competition ranking ("1224"): equal scores share a rank.
  function percentileReport(csv) {
    var rows = parseCSV(String(csv == null ? "" : csv)).filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); });
    if (rows.length < 2) throw new Error("Paste the results CSV first — a header row (Roll, Name, Score) and at least one student row.");
    var headers = rows[0].map(function (h) { return String(h).trim(); });
    var rollIdx = resolveColumn(headers, "roll");
    if (rollIdx < 0) rollIdx = 0;
    var nameIdx = resolveColumn(headers, "name");
    if (nameIdx < 0) nameIdx = rollIdx === 0 ? 1 : 0;
    var scoreIdx = resolveColumn(headers, "score");
    if (scoreIdx < 0) scoreIdx = resolveColumn(headers, "marks");
    if (scoreIdx < 0) scoreIdx = headers.length - 1;
    var parsed = rows.slice(1).map(function (r, ri) {
      var score = num(r[scoreIdx]);
      if (score === null) throw new Error("Row " + (ri + 2) + " (" + String(r[nameIdx] || "").trim() + "): the score \"" + String(r[scoreIdx] == null ? "" : r[scoreIdx]).trim() + "\" is not a number — fix it and try again.");
      return { roll: String(r[rollIdx] == null ? "" : r[rollIdx]).trim(), name: String(r[nameIdx] == null ? "" : r[nameIdx]).trim(), score: cleanNum(score) };
    });
    var n = parsed.length;
    var outRows = parsed.map(function (s) {
      var below = 0, equal = 0, greater = 0;
      parsed.forEach(function (o) {
        if (o.score < s.score) below++;
        else if (o.score === s.score) equal++;
        else greater++;
      });
      return {
        roll: s.roll, name: s.name, score: s.score,
        percentile: cleanNum((below + 0.5 * equal) / n * 100),
        rank: greater + 1
      };
    });
    var csvRows = [["Roll", "Name", "Score", "Percentile", "Rank"]].concat(outRows.map(function (r) {
      return [r.roll, r.name, fmtNum(r.score), fmtNum(r.percentile), String(r.rank)];
    }));
    return { rows: outRows, csv: stringifyCSV(csvRows) };
  }

  TK.register("result-data-percentile-maker", function (root) {
    var shell = dataShell(root, {
      label: "Results CSV — Roll, Name, Score", file: true, runLabel: "Make the percentile report",
      sample: "Roll,Name,Score\n1,Asha Rao,90\n2,Ravi Kumar,80\n3,Meera Iyer,80\n4,Kiran Shah,70",
      run: function (text, controls, out) {
        var res = percentileReport(text);
        out.innerHTML = "";
        note(out, "Percentile rank says what share of the class a student scored at or above: 87.5 means they did as well as or better than about 87.5% of students. Equal scores share the same rank (1, 2, 2, 4 style).");
        var div = TK.el("<div></div>");
        div.innerHTML = tableHTML(["Roll", "Name", "Score", "Percentile", "Rank"],
          res.rows.map(function (r) { return [r.roll, r.name, fmtNum(r.score), fmtNum(r.percentile), r.rank]; }));
        out.appendChild(div);
        textOut(out, res.csv, "percentile-report.csv");
      }
    });
    shell.run();
  }, makeLogic(percentileReport, { percentileReport: percentileReport, parse: parseCSV, stringify: stringifyCSV }));
})();
