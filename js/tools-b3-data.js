// Batch 3 tools — data, text and business groups.
// Original implementations built on the shared TK scaffolds. Every tool
// registers a render function plus a pure `logic` value so smoke tests can
// verify known answers without touching the DOM.
(function () {
  "use strict";

  // ── CSV parsing / writing ──────────────────────────────────
  // A small RFC-4180-style parser: quoted fields may contain the delimiter,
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
    return rows;
  }

  function csvCell(value, delimiter, quoting) {
    var s = String(value == null ? "" : value);
    var must = quoting === "all" ||
      (quoting === "nonnumeric" && (s === "" || isNaN(Number(s)))) ||
      s.indexOf(delimiter) >= 0 || s.indexOf('"') >= 0 || s.indexOf("\n") >= 0 || s.indexOf("\r") >= 0;
    return must ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  // opts: {delimiter, quoting: "minimal"|"all"|"nonnumeric"}
  function stringifyCSV(rows, opts) {
    opts = opts || {};
    var d = opts.delimiter || ",", q = opts.quoting || "minimal";
    return rows.map(function (r) {
      return r.map(function (c) { return csvCell(c, d, q); }).join(d);
    }).join("\n");
  }

  function rowsToObjects(rows) {
    if (!rows.length) return [];
    var seenH = Object.create(null);
    var head = rows[0].map(function (h) {
      if (seenH[h]) { seenH[h]++; return h + "_" + seenH[h]; }
      seenH[h] = 1; return h;
    });
    return rows.slice(1).map(function (r) {
      var o = {};
      head.forEach(function (h, i) { o[h] = r[i] == null ? "" : r[i]; });
      return o;
    });
  }

  // ── Strict JSON parser with line/column errors ─────────────
  function jsonError(text, pos, msg) {
    var upto = text.slice(0, pos), line = upto.split("\n").length;
    var col = pos - (upto.lastIndexOf("\n") + 1) + 1;
    var e = new Error(msg + " at line " + line + ", column " + col);
    e.position = pos; e.line = line; e.column = col;
    return e;
  }
  function parseJSONStrict(text) {
    var s = String(text), i = 0;
    function fail(msg, pos) { throw jsonError(s, pos == null ? i : pos, msg); }
    function ws() { while (i < s.length && " \t\r\n".indexOf(s[i]) >= 0) i++; }
    function value() {
      ws();
      if (i >= s.length) fail("Unexpected end of input");
      var c = s[i];
      if (c === "{") return obj();
      if (c === "[") return arr();
      if (c === '"') return str();
      if (c === "t") return lit("true", true);
      if (c === "f") return lit("false", false);
      if (c === "n") return lit("null", null);
      if (c === "-" || (c >= "0" && c <= "9")) return num();
      fail("Unexpected character '" + c + "'");
    }
    function lit(word, val) {
      if (s.substr(i, word.length) !== word) fail("Invalid literal, expected " + word);
      i += word.length; return val;
    }
    function num() {
      var m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(s.slice(i));
      if (!m) fail("Invalid number");
      i += m[0].length; return Number(m[0]);
    }
    function str() {
      var start = i; i++;
      var out = "";
      while (i < s.length) {
        var c = s[i];
        if (c === '"') { i++; return out; }
        if (c === "\\") {
          var n = s[i + 1];
          if (n === "u") {
            var hex = s.substr(i + 2, 4);
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail("Invalid unicode escape", i);
            out += String.fromCharCode(parseInt(hex, 16)); i += 6;
          } else if ('"\\/bfnrt'.indexOf(n) >= 0) {
            out += { '"': '"', "\\": "\\", "/": "/", b: "\b", f: "\f", n: "\n", r: "\r", t: "\t" }[n];
            i += 2;
          } else fail("Invalid escape character", i);
        } else if (c < " ") fail("Unescaped control character in string", i);
        else { out += c; i++; }
      }
      fail("Unterminated string", start);
    }
    function arr() {
      i++; var out = []; ws();
      if (s[i] === "]") { i++; return out; }
      for (;;) {
        out.push(value()); ws();
        if (s[i] === ",") { i++; continue; }
        if (s[i] === "]") { i++; return out; }
        fail("Expected ',' or ']' in array");
      }
    }
    function obj() {
      i++; var out = {}; ws();
      if (s[i] === "}") { i++; return out; }
      for (;;) {
        ws();
        if (s[i] !== '"') fail("Expected a string key in object");
        var k = str(); ws();
        if (s[i] !== ":") fail("Expected ':' after object key");
        i++;
        out[k] = value(); ws();
        if (s[i] === ",") { i++; continue; }
        if (s[i] === "}") { i++; return out; }
        fail("Expected ',' or '}' in object");
      }
    }
    var v = value(); ws();
    if (i < s.length) fail("Unexpected trailing characters");
    return v;
  }
  function validateJSON(text) {
    try { return { valid: true, value: parseJSONStrict(text), error: null }; }
    catch (e) {
      return { valid: false, value: null, error: { message: e.message, position: e.position || 0, line: e.line || 1, column: e.column || 1 } };
    }
  }

  // Flatten a JSON value into "path = value" lines.
  function jsonPaths(value) {
    var out = [];
    function walk(v, path) {
      if (v !== null && typeof v === "object") {
        if (Array.isArray(v)) {
          if (!v.length) out.push(path + " = []");
          v.forEach(function (x, idx) { walk(x, path + "[" + idx + "]"); });
        } else {
          var keys = Object.keys(v);
          if (!keys.length) out.push(path + " = {}");
          keys.forEach(function (k) { walk(v[k], path + "." + k); });
        }
      } else out.push(path + " = " + JSON.stringify(v));
    }
    walk(value, "$");
    return out;
  }
  function jsonType(v) {
    if (v === null) return "null";
    if (Array.isArray(v)) return "array";
    return typeof v;
  }
  // Indented plain-text outline of a JSON value (used by the viewer logic).
  function jsonTreeLines(value) {
    var out = [];
    function walk(v, label, depth) {
      var pad = "";
      for (var d = 0; d < depth; d++) pad += "  ";
      if (v !== null && typeof v === "object") {
        var n = Array.isArray(v) ? v.length : Object.keys(v).length;
        out.push(pad + label + " (" + jsonType(v) + ", " + n + (Array.isArray(v) ? " items" : " keys") + ")");
        if (Array.isArray(v)) v.forEach(function (x, idx) { walk(x, "[" + idx + "]", depth + 1); });
        else Object.keys(v).forEach(function (k) { walk(v[k], k, depth + 1); });
      } else out.push(pad + label + ": " + JSON.stringify(v) + " (" + jsonType(v) + ")");
    }
    walk(value, "$", 0);
    return out;
  }

  // ── Shared UI helpers ──────────────────────────────────────
  function readFileInto(file, ta, after) {
    var reader = new FileReader();
    reader.onload = function () { ta.value = String(reader.result || ""); if (after) after(); };
    reader.readAsText(file);
  }
  // Textarea + optional dropzone + controls slot + run button + output div.
  function dataShell(root, opts) {
    var wrap = TK.el('<div class="b3-tool">' +
      '<label class="fld"><span>' + TK.esc(opts.label || "Input") + '</span>' +
      '<textarea class="b3-in" rows="' + (opts.rows || 8) + '" placeholder="' + TK.esc(opts.placeholder || "Paste here…") + '"></textarea></label>' +
      '<div class="b3-dz"></div><div class="b3-controls"></div>' +
      '<div class="btn-row"><button type="button" class="btn primary b3-run">' + TK.esc(opts.runLabel || "Run") + "</button></div>" +
      '<div class="b3-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var input = wrap.querySelector(".b3-in"), out = wrap.querySelector(".b3-out");
    if (opts.sample) input.value = opts.sample;
    if (opts.file) {
      wrap.querySelector(".b3-dz").appendChild(TK.dropzone({
        accept: opts.accept || ".csv,.txt,.json,text/csv,application/json",
        label: opts.fileLabel || "Drop a file here or click to load it",
        onFiles: function (files) { readFileInto(files[0], input, function () { run(); }); }
      }));
    }
    function run() {
      try { opts.run(input.value, wrap.querySelector(".b3-controls"), out); }
      catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".b3-run").addEventListener("click", run);
    return { wrap: wrap, input: input, out: out, controls: wrap.querySelector(".b3-controls"), run: run };
  }
  // Put a read-only result textarea + copy/download buttons into `out`.
  function textOut(out, text, filename) {
    out.innerHTML = "";
    var ta = TK.el('<label class="fld"><span>Result</span><textarea rows="9" readonly></textarea></label>');
    ta.querySelector("textarea").value = text;
    out.appendChild(ta);
    var row = TK.el('<div class="btn-row"><button type="button" class="btn ghost c">Copy result</button><button type="button" class="btn ghost d">Download</button></div>');
    row.querySelector(".c").addEventListener("click", function () {
      if (navigator.clipboard) navigator.clipboard.writeText(text);
      TK.toast("Copied to clipboard");
    });
    row.querySelector(".d").addEventListener("click", function () { TK.downloadText(text, filename || "toolkaro-result.txt"); });
    out.appendChild(row);
  }
  function statGrid(out, pairs) {
    out.innerHTML = '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(String(p[1])) + "</strong><span>" + TK.esc(String(p[0])) + "</span></div>";
    }).join("") + "</div>";
  }
  function tableHTML(headers, bodyRows) {
    return '<table class="inv-table"><thead><tr>' + headers.map(function (h) { return "<th>" + TK.esc(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + bodyRows.map(function (r) {
        return "<tr>" + r.map(function (c) { return "<td>" + TK.esc(String(c == null ? "" : c)) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
  }
  function num(v) { var n = parseFloat(v); return isNaN(n) ? null : n; }
  function moneyFmt(n) { return Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 }); }

  var SAMPLE_CSV = "name,city,score\nAsha,Bengaluru,88\nRavi,Chennai,72\nMeera,Bengaluru,95\nKiran,Delhi,64";
  var SAMPLE_JSON = '{\n  "shop": "ToolKaro Store",\n  "items": [\n    { "name": "Notebook", "price": 120 },\n    { "name": "Pen", "price": 25 }\n  ],\n  "open": true\n}';

  // ═══════════════ DATA TOOLS ═══════════════

  // ── CSV Studio ─────────────────────────────────────────────
  function csvSummary(rows) {
    var cols = rows.length ? rows[0].length : 0;
    var numeric = 0, empty = 0;
    rows.forEach(function (r) {
      r.forEach(function (c) {
        if (String(c).trim() === "") empty++;
        else if (num(c) !== null) numeric++;
      });
    });
    return { rows: rows.length, dataRows: Math.max(0, rows.length - 1), columns: cols, numericCells: numeric, emptyCells: empty };
  }
  TK.register("csv-studio", function (root) {
    var state = { rows: [] };
    var shell = dataShell(root, {
      label: "CSV data (first row is the header)", sample: SAMPLE_CSV, file: true, accept: ".csv,.txt,text/csv",
      runLabel: "Load into grid",
      run: function (text, controls, out) {
        state.rows = parseCSV(text);
        renderGrid(out);
      }
    });
    function renderGrid(out) {
      var rows = state.rows;
      if (!rows.length) { out.innerHTML = "<p>No rows found. Paste some CSV and load it again.</p>"; return; }
      if (rows.length > 2000) { out.innerHTML = '<p class="err">⚠ That is ' + rows.length + " rows — the editable grid renders one input per cell and would freeze the tab. Trim the file to about 2,000 rows, or clean it with the CSV Cleaner instead.</p>"; return; }
      out.innerHTML = "";
      var grid = TK.el('<div class="b3-gridwrap"></div>');
      var table = document.createElement("table");
      table.className = "inv-table b3-grid";
      rows.forEach(function (r, ri) {
        var tr = document.createElement("tr");
        r.forEach(function (c, ci) {
          var cell = document.createElement(ri === 0 ? "th" : "td");
          var inp = document.createElement("input");
          inp.value = c; inp.setAttribute("aria-label", "Row " + (ri + 1) + " column " + (ci + 1));
          inp.addEventListener("input", function () { state.rows[ri][ci] = inp.value; });
          cell.appendChild(inp); tr.appendChild(cell);
        });
        table.appendChild(tr);
      });
      grid.appendChild(table); out.appendChild(grid);
      var s = csvSummary(rows);
      var stats = TK.el('<div class="stat-grid">' +
        [["Rows (incl. header)", s.rows], ["Data rows", s.dataRows], ["Columns", s.columns], ["Numeric cells", s.numericCells], ["Empty cells", s.emptyCells]]
          .map(function (p) { return '<div class="stat"><strong>' + p[1] + "</strong><span>" + p[0] + "</span></div>"; }).join("") + "</div>");
      out.appendChild(stats);
      var btns = TK.el('<div class="btn-row"><button type="button" class="btn addrow">+ Add row</button>' +
        '<button type="button" class="btn ghost expcsv">Export CSV</button>' +
        '<button type="button" class="btn ghost expjson">Export JSON</button></div>');
      btns.querySelector(".addrow").addEventListener("click", function () {
        state.rows.push(state.rows[0].map(function () { return ""; }));
        renderGrid(out);
      });
      btns.querySelector(".expcsv").addEventListener("click", function () { TK.downloadText(stringifyCSV(state.rows), "csv-studio.csv", "text/csv;charset=utf-8"); });
      btns.querySelector(".expjson").addEventListener("click", function () { TK.downloadText(JSON.stringify(rowsToObjects(state.rows), null, 2), "csv-studio.json", "application/json"); });
      out.appendChild(btns);
    }
    shell.run();
  }, { parse: parseCSV, stringify: stringifyCSV, summarize: csvSummary, toObjects: rowsToObjects });

  // ── JSON Studio ────────────────────────────────────────────
  TK.register("json-studio", function (root) {
    var shell = dataShell(root, {
      label: "JSON input", sample: SAMPLE_JSON, file: true, accept: ".json,.txt,application/json",
      runLabel: "Explore JSON",
      run: function (text, controls, out) {
        var v = parseJSONStrict(text);
        var html = '<div class="stat-grid">' +
          [["Type", jsonType(v)], ["Paths", jsonPaths(v).length], ["Keys (top level)", v && typeof v === "object" ? Object.keys(v).length : 0]]
            .map(function (p) { return '<div class="stat"><strong>' + TK.esc(String(p[1])) + "</strong><span>" + p[0] + "</span></div>"; }).join("") + "</div>";
        html += "<h3>Tree</h3><pre class='b3-pre'>" + TK.esc(jsonTreeLines(v).join("\n")) + "</pre>";
        html += "<h3>Paths</h3><pre class='b3-pre'>" + TK.esc(jsonPaths(v).join("\n")) + "</pre>";
        out.innerHTML = html;
        var btns = TK.el('<div class="btn-row"><button type="button" class="btn ghost fmt">Download formatted</button><button type="button" class="btn ghost min">Download minified</button></div>');
        btns.querySelector(".fmt").addEventListener("click", function () { TK.downloadText(JSON.stringify(v, null, 2), "json-studio.json", "application/json"); });
        btns.querySelector(".min").addEventListener("click", function () { TK.downloadText(JSON.stringify(v), "json-studio.min.json", "application/json"); });
        out.appendChild(btns);
      }
    });
    shell.run();
  }, {
    paths: function (t) { return jsonPaths(typeof t === "string" ? parseJSONStrict(t) : t); },
    format: function (t) { return JSON.stringify(parseJSONStrict(t), null, 2); },
    minify: function (t) { return JSON.stringify(parseJSONStrict(t)); },
    parse: parseJSONStrict
  });

  // ── CSV Cleaner ────────────────────────────────────────────
  function cleanCSV(text, opts) {
    opts = opts || {};
    var src = String(text);
    if (opts.normaliseEndings !== false) src = src.replace(/\r\n?/g, "\n");
    var rows = parseCSV(src);
    if (opts.trimCells) rows = rows.map(function (r) { return r.map(function (c) { return String(c).trim(); }); });
    if (opts.dropEmptyRows) rows = rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); });
    if (opts.dropEmptyCols && rows.length) {
      var keep = [];
      rows[0].forEach(function (_, ci) {
        if (rows.some(function (r) { return String(r[ci] == null ? "" : r[ci]).trim() !== ""; })) keep.push(ci);
      });
      rows = rows.map(function (r) { return keep.map(function (ci) { return r[ci]; }); });
    }
    if (opts.dedupeRows) {
      var seen = new Set(), out = [];
      rows.forEach(function (r) {
        var k = r.join("");
        if (!seen.has(k)) { seen.add(k); out.push(r); }
      });
      rows = out;
    }
    return stringifyCSV(rows);
  }
  TK.register("csv-cleaner", function (root) {
    var shell = dataShell(root, {
      label: "Messy CSV", sample: "name , city , score\nAsha , Bengaluru , 88\nAsha , Bengaluru , 88\n,,\nRavi,Chennai,72\n",
      file: true, runLabel: "Clean CSV",
      run: function (text, controls, out) {
        var opts = {};
        controls.querySelectorAll("input[type=checkbox]").forEach(function (cb) { opts[cb.getAttribute("data-opt")] = cb.checked; });
        var before = parseCSV(text).length;
        var cleaned = cleanCSV(text, opts);
        var after = cleaned ? parseCSV(cleaned).length : 0;
        textOut(out, cleaned, "cleaned.csv");
        var note = TK.el('<p class="note">Rows: ' + before + " → " + after + ".</p>");
        out.appendChild(note);
      }
    });
    shell.controls.innerHTML =
      '<label><input type="checkbox" data-opt="trimCells" checked> Trim spaces in every cell</label> ' +
      '<label><input type="checkbox" data-opt="dedupeRows" checked> Remove duplicate rows</label> ' +
      '<label><input type="checkbox" data-opt="dropEmptyRows" checked> Drop fully empty rows</label> ' +
      '<label><input type="checkbox" data-opt="dropEmptyCols"> Drop fully empty columns</label> ' +
      '<label><input type="checkbox" data-opt="normaliseEndings" checked> Normalise line endings to LF</label>';
    shell.run();
  }, cleanCSV);

  // ── CSV Charts ─────────────────────────────────────────────
  function chartData(text, colIndex) {
    var rows = parseCSV(text);
    if (rows.length < 2) return [];
    var head = rows[0];
    var out = [];
    rows.slice(1).forEach(function (r, i) {
      var v = num(r[colIndex]);
      if (v === null) { out.skipped = (out.skipped || 0) + 1; return; }
      out.push({ label: String(r[0] == null || r[0] === "" ? "Row " + (i + 1) : r[0]), value: v, column: head[colIndex] || "" });
    });
    return out;
  }
  TK.register("csv-charts", function (root) {
    var shell = dataShell(root, {
      label: "CSV data (first column = labels)", sample: "month,sales\nJan,120\nFeb,180\nMar,150\nApr,220",
      file: true, runLabel: "Draw chart",
      run: function (text, controls, out) {
        var rows = parseCSV(text);
        if (rows.length < 2) throw new Error("Add a header row and at least one data row.");
        var sel = controls.querySelector(".b3-col");
        var typeSel = controls.querySelector(".b3-type");
        var idx = sel && sel.options.length ? parseInt(sel.value, 10) : 1;
        if (!sel || !sel.options.length) buildColumnSelect(controls, rows[0], text);
        var data = chartData(text, idx);
        out.innerHTML = "";
        if (data.skipped) { var sk = TK.el('<p class="note">' + data.skipped + " row(s) skipped — the chosen column has no number there.</p>"); out.appendChild(sk); }
        var canvas = document.createElement("canvas");
        canvas.width = 680; canvas.height = 320;
        canvas.setAttribute("role", "img");
        out.appendChild(canvas);
        drawChart(canvas, data, typeSel ? typeSel.value : "bar");
        var tbl = TK.el("<div></div>");
        tbl.innerHTML = tableHTML(["Label", data.length ? data[0].column || "Value" : "Value"], data.map(function (d) { return [d.label, d.value]; }));
        out.appendChild(tbl);
      }
    });
    function buildColumnSelect(controls, head, text) {
      var opts = "";
      head.forEach(function (h, i) { if (i > 0) opts += '<option value="' + i + '"' + (i === 1 ? " selected" : "") + ">" + TK.esc(h || "Column " + (i + 1)) + "</option>"; });
      controls.innerHTML = '<label class="fld"><span>Numeric column</span><select class="b3-col">' + opts + "</select></label>" +
        '<label class="fld"><span>Chart type</span><select class="b3-type"><option value="bar">Bar</option><option value="line">Line</option></select></label>';
      controls.querySelector(".b3-col").addEventListener("change", function () { shell.run(); });
      controls.querySelector(".b3-type").addEventListener("change", function () { shell.run(); });
    }
    function drawChart(canvas, data, type) {
      var ctx = canvas.getContext && canvas.getContext("2d");
      if (!ctx || !data.length) return;
      try {
        var W = canvas.width, H = canvas.height, pad = 44, base = H - 34, top = 14;
        var max = Math.max.apply(null, data.map(function (d) { return d.value; }).concat([0]));
        var min = Math.min.apply(null, data.map(function (d) { return d.value; }).concat([0]));
        var span = (max - min) || 1;
        function y(v) { return base - ((v - min) / span) * (base - top); }
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = "#999999"; ctx.beginPath(); ctx.moveTo(pad, top); ctx.lineTo(pad, base); ctx.lineTo(W - 10, base); ctx.stroke();
        ctx.fillStyle = "#333333"; ctx.font = "12px sans-serif"; ctx.textAlign = "right";
        ctx.fillText(String(max), pad - 6, y(max) + 4);
        ctx.fillText(String(min), pad - 6, y(min) + 4);
        var step = (W - pad - 20) / data.length;
        ctx.textAlign = "center";
        if (type === "line") {
          ctx.strokeStyle = "#2563eb"; ctx.beginPath();
          data.forEach(function (d, i) {
            var x = pad + step * i + step / 2;
            if (i === 0) ctx.moveTo(x, y(d.value)); else ctx.lineTo(x, y(d.value));
          });
          ctx.stroke();
          ctx.fillStyle = "#2563eb";
          data.forEach(function (d, i) { ctx.fillRect(pad + step * i + step / 2 - 2, y(d.value) - 2, 4, 4); });
        } else {
          var zeroY = y(0);
          data.forEach(function (d, i) {
            var bw = Math.max(6, step * 0.6), x = pad + step * i + (step - bw) / 2;
            ctx.fillStyle = "#2563eb";
            var topY = Math.min(y(d.value), zeroY), hgt = Math.abs(y(d.value) - zeroY);
            ctx.fillRect(x, topY, bw, Math.max(1, hgt));
          });
          ctx.strokeStyle = "#666666"; ctx.beginPath(); ctx.moveTo(pad, zeroY); ctx.lineTo(W - 10, zeroY); ctx.stroke();
        }
        ctx.fillStyle = "#333333";
        data.forEach(function (d, i) {
          ctx.save();
          ctx.translate(pad + step * i + step / 2, base + 8);
          if (d.label.length > 10) { ctx.rotate(-Math.PI / 5); ctx.textAlign = "right"; } else ctx.textAlign = "center";
          ctx.fillText(d.label, 0, 8);
          ctx.restore();
          ctx.fillText(String(d.value), pad + step * i + step / 2, y(d.value) - 6);
        });
      } catch (e) { /* canvas is best-effort; the value table below always renders */ }
    }
    shell.run();
  }, { data: chartData, parse: parseCSV });

  // ── Missing Value Analyzer ─────────────────────────────────
  var NULLISH = ["", "null", "na", "n/a", "none", "nil", "-", "--", "undefined", "missing"];
  function missingAnalysis(text) {
    var rows = parseCSV(text);
    if (!rows.length) return [];
    var head = rows[0], body = rows.slice(1);
    return head.map(function (h, ci) {
      var missing = 0;
      body.forEach(function (r) {
        var v = String(r[ci] == null ? "" : r[ci]).trim().toLowerCase();
        if (NULLISH.indexOf(v) >= 0) missing++;
      });
      return { column: h || "Column " + (ci + 1), missing: missing, total: body.length, pct: body.length ? Math.round(missing / body.length * 1000) / 10 : 0 };
    });
  }
  TK.register("missing-value-analyzer", function (root) {
    var shell = dataShell(root, {
      label: "CSV data", sample: "name,email,phone\nAsha,asha@x.in,98111\nRavi,,NA\nMeera,meera@x.in,\nKiran,null,98444",
      file: true, runLabel: "Analyse missing values",
      run: function (text, controls, out) {
        var res = missingAnalysis(text);
        if (!res.length) { out.innerHTML = "<p>Paste CSV with a header row first.</p>"; return; }
        var totalMissing = res.reduce(function (a, r) { return a + r.missing; }, 0);
        out.innerHTML = tableHTML(["Column", "Missing", "Total rows", "Missing %"],
          res.map(function (r) { return [r.column, r.missing, r.total, r.pct + "%"]; })) +
          '<p class="note">Blank cells and null-ish values (null, NA, N/A, none, -, undefined…) count as missing. Total missing cells: ' + totalMissing + ".</p>";
      }
    });
    shell.run();
  }, missingAnalysis);

  // ── Column Splitter ────────────────────────────────────────
  function splitColumn(text, colIndex, delimiter) {
    var rows = parseCSV(text);
    var split = rows.map(function (r) {
      var out = [], cell = r[colIndex] == null ? "" : String(r[colIndex]);
      var parts = cell.split(delimiter);
      r.forEach(function (c, i) {
        if (i === colIndex) parts.forEach(function (p) { out.push(p); });
        else out.push(c);
      });
      return out;
    });
    var width = Math.max.apply(null, split.map(function (r) { return r.length; }).concat([0]));
    return split.map(function (r) { while (r.length < width) r.push(""); return r; });
  }
  TK.register("column-splitter", function (root) {
    var shell = dataShell(root, {
      label: "CSV data", sample: "name,full_name,city\n1,Asha Rao,Bengaluru\n2,Ravi Kumar,Chennai",
      file: true, runLabel: "Split column",
      run: function (text, controls, out) {
        var idx = (parseInt(controls.querySelector(".b3-colidx").value, 10) || 1) - 1;
        var delim = controls.querySelector(".b3-delim").value;
        if (delim === "") throw new Error("Enter a delimiter to split on.");
        textOut(out, stringifyCSV(splitColumn(text, idx, delim)), "split-columns.csv");
      }
    });
    shell.controls.innerHTML = '<label class="fld"><span>Column number to split (first = 1)</span><input type="number" class="b3-colidx" value="2" min="1"></label>' +
      '<label class="fld"><span>Split on</span><input class="b3-delim" value=" "></label>';
    shell.run();
  }, function (text, colIndex, delimiter) { return stringifyCSV(splitColumn(text, colIndex, delimiter)); });

  // ── Column Merger ──────────────────────────────────────────
  function mergeColumns(text, colIndexes, joiner) {
    var rows = parseCSV(text);
    var firstIdx = Math.min.apply(null, colIndexes);
    return rows.map(function (r) {
      var picked = colIndexes.map(function (i) { return r[i] == null ? "" : String(r[i]); });
      var rest = r.filter(function (_, i) { return colIndexes.indexOf(i) < 0; });
      var pos = r.slice(0, firstIdx).filter(function (_, i) { return colIndexes.indexOf(i) < 0; }).length;
      var out = rest.slice(); out.splice(pos, 0, picked.join(joiner));
      return out;
    });
  }
  TK.register("column-merger", function (root) {
    var shell = dataShell(root, {
      label: "CSV data", sample: "first,last,city\nAsha,Rao,Bengaluru\nRavi,Kumar,Chennai",
      file: true, runLabel: "Merge columns",
      run: function (text, controls, out) {
        var spec = controls.querySelector(".b3-cols").value.split(",").map(function (s) { return parseInt(s.trim(), 10) - 1; })
          .filter(function (n) { return !isNaN(n) && n >= 0; });
        if (spec.length < 2) throw new Error("List at least two column numbers, e.g. 1,2.");
        textOut(out, stringifyCSV(mergeColumns(text, spec, controls.querySelector(".b3-joiner").value)), "merged-columns.csv");
      }
    });
    shell.controls.innerHTML = '<label class="fld"><span>Columns to merge (numbers, first = 1)</span><input class="b3-cols" value="1,2"></label>' +
      '<label class="fld"><span>Join with</span><input class="b3-joiner" value=" "></label>';
    shell.run();
  }, function (text, colIndexes, joiner) { return stringifyCSV(mergeColumns(text, colIndexes, joiner)); });

  // ── Sort & Filter Data ─────────────────────────────────────
  function sortRows(text, colIndex, dir) {
    var rows = parseCSV(text);
    if (rows.length < 2) return rows;
    var head = rows[0], body = rows.slice(1);
    var numericCol = body.every(function (r) { var v = String(r[colIndex] == null ? "" : r[colIndex]).trim(); return v === "" || /^-?\d+(\.\d+)?$/.test(v); });
    body.sort(function (a, b) {
      var av = a[colIndex] == null ? "" : String(a[colIndex]), bv = b[colIndex] == null ? "" : String(b[colIndex]);
      var cmp = numericCol ? (parseFloat(av) || 0) - (parseFloat(bv) || 0) : av.localeCompare(bv, undefined, { numeric: true, sensitivity: "base" });
      return dir === "desc" ? -cmp : cmp;
    });
    return [head].concat(body);
  }
  function filterRows(text, query) {
    var rows = parseCSV(text);
    if (rows.length < 2) return rows;
    var q = String(query).toLowerCase();
    return [rows[0]].concat(rows.slice(1).filter(function (r) {
      return r.some(function (c) { return String(c).toLowerCase().indexOf(q) >= 0; });
    }));
  }
  TK.register("sort-filter-data", function (root) {
    var shell = dataShell(root, {
      label: "CSV data", sample: SAMPLE_CSV, file: true, runLabel: "Apply sort & filter",
      run: function (text, controls, out) {
        var idx = (parseInt(controls.querySelector(".b3-colidx").value, 10) || 1) - 1;
        var dir = controls.querySelector(".b3-dir").value;
        var q = controls.querySelector(".b3-q").value.trim();
        var rows = sortRows(text, idx, dir);
        var csv = stringifyCSV(rows);
        if (q) csv = stringifyCSV(filterRows(csv, q));
        textOut(out, csv, "sorted-filtered.csv");
        var note = TK.el('<p class="note">' + (parseCSV(csv).length - 1) + " data rows after sorting" + (q ? " and filtering" : "") + ".</p>");
        out.appendChild(note);
      }
    });
    shell.controls.innerHTML = '<label class="fld"><span>Sort by column (first = 1)</span><input type="number" class="b3-colidx" value="3" min="1"></label>' +
      '<label class="fld"><span>Direction</span><select class="b3-dir"><option value="asc">Ascending</option><option value="desc">Descending</option></select></label>' +
      '<label class="fld"><span>Keep rows containing (optional)</span><input class="b3-q" placeholder="e.g. Bengaluru"></label>';
    shell.run();
  }, { sort: function (t, i, d) { return stringifyCSV(sortRows(t, i, d)); }, filter: function (t, q) { return stringifyCSV(filterRows(t, q)); } });

  // ── JSON Validator ─────────────────────────────────────────
  TK.register("json-validator", function (root) {
    var shell = dataShell(root, {
      label: "JSON to validate", sample: '{\n  "name": "Asha",\n  "age": 31,\n}',
      runLabel: "Validate JSON",
      run: function (text, controls, out) {
        var res = validateJSON(text);
        if (res.valid) {
          out.innerHTML = '<p class="ok">✓ Valid JSON.</p>';
          textOut(out, JSON.stringify(res.value, null, 2), "formatted.json");
          var ok = TK.el('<p class="ok">✓ Valid JSON — formatted copy above.</p>');
          out.insertBefore(ok, out.firstChild);
        } else {
          out.innerHTML = '<p class="err">✗ ' + TK.esc(res.error.message) + "</p>" +
            '<p class="note">Position ' + res.error.position + " (line " + res.error.line + ", column " + res.error.column + "). " +
            "Check for trailing commas, missing quotes or unclosed brackets near there.</p>";
        }
      }
    });
    shell.run();
  }, validateJSON);

  // ── JSON Viewer ────────────────────────────────────────────
  function treeNode(value, label, depth) {
    var details = document.createElement("details");
    details.open = !depth || depth < 2;
    var summary = document.createElement("summary");
    if (value !== null && typeof value === "object") {
      var n = Array.isArray(value) ? value.length : Object.keys(value).length;
      summary.textContent = label + " — " + jsonType(value) + " (" + n + ")";
      details.appendChild(summary);
      var ul = document.createElement("ul");
      if (Array.isArray(value)) value.forEach(function (x, i) { ul.appendChild(treeNode(x, "[" + i + "]", (depth || 0) + 1)); });
      else Object.keys(value).forEach(function (k) { ul.appendChild(treeNode(value[k], k, (depth || 0) + 1)); });
      details.appendChild(ul);
    } else {
      summary.textContent = label + ": " + JSON.stringify(value) + " (" + jsonType(value) + ")";
      details.appendChild(summary);
    }
    var li = document.createElement("li");
    li.appendChild(details);
    return li;
  }
  TK.register("json-viewer", function (root) {
    var shell = dataShell(root, {
      label: "JSON to view", sample: SAMPLE_JSON, file: true, accept: ".json,.txt,application/json",
      runLabel: "Build tree",
      run: function (text, controls, out) {
        var v = parseJSONStrict(text);
        out.innerHTML = "";
        var ul = document.createElement("ul");
        ul.className = "b3-tree";
        ul.appendChild(treeNode(v, "$"));
        out.appendChild(ul);
      }
    });
    shell.run();
  }, function (t) { return jsonTreeLines(parseJSONStrict(t)); });

  // ── CSV Validator ──────────────────────────────────────────
  function validateCSV(text) {
    var errors = [];
    var src = String(text);
    if (!src.trim()) return { valid: false, errors: [{ row: 0, message: "The file is empty — 0 rows, 0 columns." }], columns: 0, rows: 0 };
    var inQ = false, fieldStart = true, row = 1, quoteRow = 0;
    for (var i = 0; i < src.length; i++) {
      var c = src[i];
      if (inQ) {
        if (c === '"') { if (src[i + 1] === '"') i++; else inQ = false; }
      } else if (c === '"' && fieldStart) { inQ = true; quoteRow = row; fieldStart = false; }
      else if (c === ",") fieldStart = true;
      else if (c === "\n" || c === "\r") { row++; fieldStart = true; if (c === "\r" && src[i + 1] === "\n") i++; }
      else fieldStart = false;
    }
    if (inQ) errors.push({ row: quoteRow, message: "Unterminated quoted field: the quote opened on row " + quoteRow + " is never closed." });
    var rows = parseCSV(src);
    var expected = rows.length ? rows[0].length : 0;
    rows.forEach(function (r, ri) {
      if (r.length !== expected) errors.push({ row: ri + 1, message: "Row " + (ri + 1) + " has " + r.length + " columns, expected " + expected + "." });
    });
    return { valid: errors.length === 0, errors: errors, columns: expected, rows: rows.length };
  }
  TK.register("csv-validator", function (root) {
    var shell = dataShell(root, {
      label: "CSV to validate", sample: "name,city,score\nAsha,Bengaluru,88\nRavi,Chennai\nMeera,Delhi,95",
      file: true, runLabel: "Validate CSV",
      run: function (text, controls, out) {
        var res = validateCSV(text);
        if (res.valid) {
          statGrid(out, [["Status", "Valid"], ["Rows", res.rows], ["Columns per row", res.columns]]);
        } else {
          out.innerHTML = '<p class="err">✗ ' + res.errors.length + " problem(s) found:</p>" +
            tableHTML(["Row", "Problem"], res.errors.map(function (e) { return [e.row || "—", e.message]; }));
        }
      }
    });
    shell.run();
  }, validateCSV);

  // ── CSV Formatter ──────────────────────────────────────────
  function formatCSV(text, opts) {
    opts = opts || {};
    var rows = parseCSV(text, opts.fromDelimiter || ",");
    if (opts.align) {
      var d = opts.delimiter || ",";
      var emitted = rows.map(function (r) { return r.map(function (c) { return csvCell(c, d, opts.quoting || "minimal"); }); });
      var widths = [];
      emitted.forEach(function (r) { r.forEach(function (c, i) { widths[i] = Math.max(widths[i] || 0, c.length); }); });
      return emitted.map(function (r) {
        return r.map(function (cell, i) {
          return i < r.length - 1 ? cell + " ".repeat(Math.max(0, widths[i] - cell.length)) : cell;
        }).join(d === "," ? ", " : d);
      }).join("\n");
    }
    return stringifyCSV(rows, opts);
  }
  TK.register("csv-formatter", function (root) {
    var shell = dataShell(root, {
      label: "CSV to format", sample: 'name,note\nAsha,"likes, commas"\nRavi,plain',
      file: true, runLabel: "Format CSV",
      run: function (text, controls, out) {
        var opts = {
          delimiter: controls.querySelector(".b3-delim").value,
          quoting: controls.querySelector(".b3-quote").value,
          align: controls.querySelector(".b3-align").checked
        };
        textOut(out, formatCSV(text, opts), "formatted.csv");
      }
    });
    shell.controls.innerHTML = '<label class="fld"><span>Output delimiter</span><select class="b3-delim"><option value=",">Comma (,)</option><option value=";">Semicolon (;)</option><option value="\t">Tab</option><option value="|">Pipe (|)</option></select></label>' +
      '<label class="fld"><span>Quoting</span><select class="b3-quote"><option value="minimal">Only when needed</option><option value="all">Quote every field</option><option value="nonnumeric">Quote non-numbers</option></select></label>' +
      '<label><input type="checkbox" class="b3-align"> Pretty-align columns with spaces</label>';
    shell.run();
  }, formatCSV);

  // ═══════════════ TEXT TOOLS ═══════════════

  // ── Text Cleaner ───────────────────────────────────────────
  function cleanText(t, opts) {
    opts = opts || {};
    var s = String(t);
    if (opts.smartQuotes) {
      s = s.replace(/[‘’‚]/g, "'").replace(/[“”„]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...");
    }
    var ls = s.split("\n");
    if (opts.trailingSpaces) ls = ls.map(function (l) { return l.replace(/[ \t]+$/, ""); });
    if (opts.extraSpaces) ls = ls.map(function (l) { return l.replace(/[ \t]+/g, " "); });
    if (opts.duplicateLines) {
      var seen = new Set();
      ls = ls.filter(function (l) { if (seen.has(l)) return false; seen.add(l); return true; });
    }
    if (opts.emptyLines) ls = ls.filter(function (l) { return l.trim() !== ""; });
    return ls.join("\n");
  }
  var CLEAN_PRESETS = {
    tidy: { extraSpaces: true, trailingSpaces: true, smartQuotes: false, duplicateLines: false, emptyLines: false },
    strict: { extraSpaces: true, trailingSpaces: true, smartQuotes: true, duplicateLines: true, emptyLines: true },
    plain: { extraSpaces: false, trailingSpaces: true, smartQuotes: true, duplicateLines: false, emptyLines: false }
  };
  TK.register("text-cleaner", function (root) {
    var wrap = TK.el('<div class="b3-tool"><div class="b3-controls"></div><div class="b3-host"></div></div>');
    root.appendChild(wrap);
    var controls = wrap.querySelector(".b3-controls");
    controls.innerHTML =
      '<label><input type="checkbox" data-opt="extraSpaces" checked> Collapse extra spaces</label> ' +
      '<label><input type="checkbox" data-opt="emptyLines"> Remove empty lines</label> ' +
      '<label><input type="checkbox" data-opt="duplicateLines"> Remove duplicate lines</label> ' +
      '<label><input type="checkbox" data-opt="smartQuotes" checked> Straighten smart quotes & dashes</label> ' +
      '<label><input type="checkbox" data-opt="trailingSpaces" checked> Trim trailing spaces</label>' +
      '<div class="btn-row"><span>Presets:</span>' +
      '<button type="button" class="btn ghost preset" data-p="tidy">Tidy</button>' +
      '<button type="button" class="btn ghost preset" data-p="strict">Deep clean</button>' +
      '<button type="button" class="btn ghost preset" data-p="plain">Plain text</button></div>';
    function currentOpts() {
      var o = {};
      controls.querySelectorAll("input[type=checkbox]").forEach(function (cb) { o[cb.getAttribute("data-opt")] = cb.checked; });
      return o;
    }
    var tt = TK.textTool(wrap.querySelector(".b3-host"), {
      placeholder: "Paste messy text…", fileName: "cleaned-text",
      actions: [{ label: "Clean text", run: function (t) {
        var before = t.length, after = cleanText(t, currentOpts());
        return { out: after, note: "Characters: " + before + " → " + after.length + "." };
      } }]
    });
    tt.input.value = "Hello   world  \n\nHello   world\n“She said — wait…”  ";
    controls.querySelectorAll(".preset").forEach(function (b) {
      b.addEventListener("click", function () {
        var p = CLEAN_PRESETS[b.getAttribute("data-p")];
        controls.querySelectorAll("input[type=checkbox]").forEach(function (cb) { cb.checked = !!p[cb.getAttribute("data-opt")]; });
        tt.runFirst();
      });
    });
    tt.runFirst();
  }, cleanText);

  // ── Markdown TOC Generator ────────────────────────────────
  function mdSlug(s) {
    return s.trim().toLowerCase().replace(/[^\p{L}\p{N}_\s-]/gu, "").replace(/\s+/g, "-");
  }
  function mdTOC(md) {
    var ls = String(md).split("\n"), inFence = false, heads = [];
    ls.forEach(function (l) {
      if (/^\s*```/.test(l)) { inFence = !inFence; return; }
      if (inFence) return;
      var m = l.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
      if (m) heads.push({ level: m[1].length, text: m[2] });
    });
    if (!heads.length) return "";
    var min = Math.min.apply(null, heads.map(function (h) { return h.level; }));
    var slugSeen = Object.create(null);
    return heads.map(function (h) {
      var pad = "";
      for (var i = min; i < h.level; i++) pad += "  ";
      var slug = mdSlug(h.text);
      if (slugSeen[slug]) { slugSeen[slug]++; slug = slug + "-" + (slugSeen[slug] - 1); }
      else slugSeen[slug] = 1;
      return pad + "- [" + h.text + "](#" + slug + ")";
    }).join("\n");
  }
  TK.register("markdown-toc-generator", function (root) {
    var tt = TK.textTool(root, {
      placeholder: "# Paste Markdown…", fileName: "table-of-contents",
      actions: [{ label: "Generate table of contents", run: function (t) {
        var toc = mdTOC(t);
        return toc ? { out: toc, note: toc.split("\n").length + " headings found." } : { out: "", note: "No headings found — add lines starting with # first." };
      } }]
    });
    tt.input.value = "# Guide\n\n## Getting Started\n\n### Install\n\n## Usage\n";
    tt.runFirst();
  }, mdTOC);

  // ── Markdown Link Extractor ────────────────────────────────
  function extractMdLinks(md) {
    var found = [], seen = Object.create(null);
    var s = String(md);
    var refs = Object.create(null), rm;
    var refRe = /^\s*\[([^\]]+)\]:\s*(\S+)/gm;
    while ((rm = refRe.exec(s))) refs[rm[1].toLowerCase()] = rm[2];
    var re = /(!?)\[([^\]]*)\]\((https?:\/\/[^)\s]+|\/[^)\s]*|#[^)\s]*)(?:\s+"[^"]*")?\)|\[([^\]]+)\]\[([^\]]+)\]/g, m;
    while ((m = re.exec(s))) {
      if (m[1] === "!") continue;
      var url = m[3], text = m[2];
      if (!url && m[4] != null) { text = m[4]; url = refs[(m[5] || m[4]).toLowerCase()]; if (!url) continue; }
      var key = url + "|" + text;
      if (!seen[key]) { seen[key] = 1; found.push({ text: text, url: url }); }
    }
    var stripped = s.replace(/(!?)\[([^\]]*)\]\([^)]*\)/g, " ").replace(/\[[^\]]+\]\[[^\]]*\]/g, " ").replace(/^\s*\[[^\]]+\]:\s*\S+/gm, " ");
    var bare = /https?:\/\/[^\s<>"')\]]+/g;
    while ((m = bare.exec(stripped))) {
      var url = m[0].replace(/[.,;:!?]+$/, "");
      var k2 = url + "|" + url;
      if (!seen[k2]) { seen[k2] = 1; found.push({ text: url, url: url }); }
    }
    return found;
  }
  TK.register("markdown-link-extractor", function (root) {
    var tt = TK.textTool(root, {
      placeholder: "Paste Markdown or any text with links…", fileName: "extracted-links",
      actions: [{ label: "Extract links", run: function (t) {
        var links = extractMdLinks(t);
        return { out: links.map(function (l) { return l.text + " → " + l.url; }).join("\n"), note: links.length + " link(s) found." };
      } }]
    });
    tt.input.value = "Read the [ToolKaro guide](https://toolkaro.example/guide) or visit https://example.com/docs for more.";
    tt.runFirst();
  }, extractMdLinks);

  // ── Markdown Formatter ─────────────────────────────────────
  function formatMarkdown(md) {
    var ls = String(md).replace(/\r\n?/g, "\n").split("\n"), out = [], inFence = false;
    ls.forEach(function (raw) {
      var l = raw;
      if (/^\s*```/.test(l)) { inFence = !inFence; out.push(l.replace(/[ \t]+$/, "")); return; }
      if (inFence) { out.push(l); return; }
      l = l.replace(/[ \t]+$/, "");
      var h = l.match(/^\s*(#{1,6})\s*(.+)$/);
      if (h) {
        if (out.length && out[out.length - 1] !== "") out.push("");
        out.push(h[1] + " " + h[2].trim());
        out.push("");
        return;
      }
      var li = l.match(/^(\s*)[*+]\s+(.*)$/);
      if (li) l = li[1] + "- " + li[2];
      var num = l.match(/^(\s*)(\d+)[.)]\s+(.*)$/);
      if (num) l = num[1] + num[2] + ". " + num[3];
      out.push(l);
    });
    // Collapse 3+ newlines (two+ blank lines) down to one blank line.
    return out.join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "").replace(/\n+$/, "");
  }
  TK.register("markdown-formatter", function (root) {
    var tt = TK.textTool(root, {
      placeholder: "Paste Markdown to tidy…", fileName: "formatted-markdown",
      actions: [{ label: "Format Markdown", run: formatMarkdown }]
    });
    tt.input.value = "#   My Doc\nSome text   \n* first\n* second\n\n\n\n## Next part\n1) one\n2) two";
    tt.runFirst();
  }, formatMarkdown);

  // ═══════════════ BUSINESS TOOLS ═══════════════

  function itemsTotals(items, taxRate) {
    var subtotal = 0;
    (items || []).forEach(function (it) { subtotal += (parseFloat(it.qty) || 0) * (parseFloat(it.rate) || 0); });
    var tax = subtotal * (parseFloat(taxRate) || 0) / 100;
    return { subtotal: subtotal, tax: tax, total: subtotal + tax };
  }
  function expenseTotals(rows) {
    var total = 0, byCategory = {};
    (rows || []).forEach(function (r) {
      var a = parseFloat(r.amount) || 0, cat = String(r.category || "Other").trim() || "Other";
      total += a;
      byCategory[cat] = (byCategory[cat] || 0) + a;
    });
    return { total: total, byCategory: byCategory };
  }
  function packingTotals(items) {
    var qty = 0;
    (items || []).forEach(function (it) { qty += parseFloat(it.qty) || 0; });
    return { totalQty: qty, lines: (items || []).length };
  }
  function timesheetTotals(entries, taxRate) {
    var hours = 0, subtotal = 0;
    (entries || []).forEach(function (e) {
      var h = parseFloat(e.hours) || 0, r = parseFloat(e.rate) || 0;
      hours += h; subtotal += h * r;
    });
    var tax = subtotal * (parseFloat(taxRate) || 0) / 100;
    return { totalHours: hours, subtotal: subtotal, tax: tax, total: subtotal + tax };
  }

  // Generic printable business document: header fields + editable rows +
  // live preview + Print + download-as-HTML.
  // cfg: {docTitle, docNoLabel, partyLabel, extraMeta:[{key,label,def}],
  //       columns:[{key,label,type}], tax:bool, note, amountKey:fn(row)->n|null,
  //       extraTotals:fn(rows)->[[label,value]], totalLabel, sampleRows:[obj]}
  function docTool(root, cfg) {
    var wrap = TK.el('<div class="b3-doc-tool"><div class="calc-fields">' +
      '<label class="fld"><span>Your business name</span><input class="f-biz" value="My Business"></label>' +
      '<label class="fld"><span>' + TK.esc(cfg.docNoLabel || "Document number") + '</span><input class="f-num" value="' + TK.esc(cfg.docNoDef || "001") + '"></label>' +
      '<label class="fld"><span>Date</span><input type="date" class="f-date"></label>' +
      '<label class="fld"><span>' + TK.esc(cfg.partyLabel || "Bill to") + '</span><input class="f-party" value=""></label>' +
      (cfg.extraMeta || []).map(function (m) {
        return '<label class="fld"><span>' + TK.esc(m.label) + '</span><input class="f-meta-' + m.key + '" value="' + TK.esc(m.def || "") + '"></label>';
      }).join("") +
      (cfg.tax ? '<label class="fld"><span>Tax rate %</span><input type="number" class="f-tax" value="18" min="0" step="0.5"></label>' : "") +
      '<label class="fld"><span>Currency symbol</span><input class="f-cur" value="₹"></label></div>' +
      '<div class="items"></div>' +
      '<div class="btn-row"><button type="button" class="btn add">+ Add row</button></div>' +
      '<div class="doc-preview"></div>' +
      '<div class="btn-row"><button type="button" class="btn primary print">🖨 Print / Save as PDF</button>' +
      '<button type="button" class="btn ghost dlhtml">Download as HTML</button></div></div>');
    root.appendChild(wrap);
    try { wrap.querySelector(".f-date").value = new Date().toISOString().slice(0, 10); } catch (e) { /* date stays blank */ }
    var itemsWrap = wrap.querySelector(".items"), prev = wrap.querySelector(".doc-preview");
    function money(n) { return wrap.querySelector(".f-cur").value + moneyFmt(n); }
    function addRow(data) {
      data = data || {};
      var row = TK.el('<div class="btn-row item-row">' + cfg.columns.map(function (c) {
        return '<input class="i-' + c.key + (c.grow ? " grow" : "") + '" ' + (c.type === "number" ? 'type="number" step="any" min="0"' : "") +
          ' placeholder="' + TK.esc(c.label) + '" aria-label="' + TK.esc(c.label) + '" value="' + TK.esc(data[c.key] == null ? "" : data[c.key]) + '">';
      }).join("") + '<button type="button" class="btn ghost i-del" aria-label="Remove row">✕</button></div>');
      row.querySelector(".i-del").addEventListener("click", function () { row.remove(); render(); });
      row.querySelectorAll("input").forEach(function (i) { i.addEventListener("input", render); });
      itemsWrap.appendChild(row);
    }
    function collect() {
      var rows = [];
      itemsWrap.querySelectorAll(".item-row").forEach(function (r) {
        var o = {};
        cfg.columns.forEach(function (c) {
          var el = r.querySelector(".i-" + c.key);
          o[c.key] = c.type === "number" ? (parseFloat(el.value) || 0) : el.value;
        });
        rows.push(o);
      });
      return rows;
    }
    function render() {
      var rows = collect();
      var taxRate = cfg.tax ? (parseFloat(wrap.querySelector(".f-tax").value) || 0) : 0;
      var amounts = rows.map(function (r) { return cfg.amountFn ? cfg.amountFn(r) : null; });
      var subtotal = amounts.reduce(function (a, v) { return a + (v || 0); }, 0);
      var head = cfg.columns.map(function (c) { return c.label; });
      if (cfg.amountFn) head.push("Amount");
      var body = rows.map(function (r, i) {
        var cells = cfg.columns.map(function (c) { return r[c.key] === "" || r[c.key] == null ? "—" : r[c.key]; });
        if (cfg.amountFn) cells.push(money(amounts[i] || 0));
        return cells;
      });
      var totals = [];
      if (cfg.extraTotals) cfg.extraTotals(rows).forEach(function (t) { totals.push(t); });
      if (cfg.amountFn) {
        if (cfg.tax || cfg.extraTotals) totals.push(["Subtotal", money(subtotal)]);
        if (cfg.tax) totals.push(["Tax (" + taxRate + "%)", money(subtotal * taxRate / 100)]);
        totals.push([cfg.totalLabel || "Total", money(cfg.tax ? subtotal * (1 + taxRate / 100) : subtotal)]);
      }
      var metaBits = (cfg.extraMeta || []).map(function (m) {
        var v = wrap.querySelector(".f-meta-" + m.key).value;
        return v ? "<p><strong>" + TK.esc(m.label) + ":</strong> " + TK.esc(v) + "</p>" : "";
      }).join("");
      prev.innerHTML = '<div class="invoice-doc">' +
        '<div class="inv-head"><h2>' + TK.esc(wrap.querySelector(".f-biz").value || cfg.docTitle) + "</h2>" +
        "<div><strong>" + TK.esc(cfg.docTitle) + "</strong> " + TK.esc(wrap.querySelector(".f-num").value) + "<br>" + TK.esc(wrap.querySelector(".f-date").value) + "</div></div>" +
        "<p><strong>" + TK.esc(cfg.partyLabel || "Bill to") + ":</strong> " + TK.esc(wrap.querySelector(".f-party").value || "—") + "</p>" + metaBits +
        tableHTML(head, body) +
        (totals.length ? '<div class="inv-totals">' + totals.map(function (t, i) {
          return '<p' + (i === totals.length - 1 && cfg.amountFn ? ' class="inv-total"' : "") + ">" + TK.esc(t[0]) + ": " + TK.esc(String(t[1])) + "</p>";
        }).join("") + "</div>" : "") +
        (cfg.note ? '<p class="note">' + TK.esc(cfg.note) + "</p>" : "") + "</div>";
    }
    wrap.querySelector(".add").addEventListener("click", function () { addRow({}); render(); });
    wrap.querySelectorAll(".f-biz,.f-num,.f-date,.f-party,.f-tax,.f-cur").forEach(function (i) { i.addEventListener("input", render); });
    (cfg.extraMeta || []).forEach(function (m) { wrap.querySelector(".f-meta-" + m.key).addEventListener("input", render); });
    wrap.querySelector(".print").addEventListener("click", function () { window.print(); });
    wrap.querySelector(".dlhtml").addEventListener("click", function () {
      var html = "<!DOCTYPE html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><title>" + TK.esc(cfg.docTitle) + "</title>" +
        "<style>body{font-family:Arial,sans-serif;margin:32px;color:#111}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:6px 8px;text-align:left}.inv-head{display:flex;justify-content:space-between}.inv-totals{text-align:right}.inv-total{font-weight:bold;font-size:1.1em}</style></head><body>" +
        prev.innerHTML + "</body></html>";
      TK.downloadText(html, cfg.docTitle.toLowerCase().replace(/\s+/g, "-") + ".html", "text/html;charset=utf-8");
    });
    (cfg.sampleRows || [{}]).forEach(function (r) { addRow(r); });
    render();
    return { wrap: wrap, render: render, collect: collect };
  }
  var ITEM_COLS = [
    { key: "desc", label: "Description", grow: true },
    { key: "qty", label: "Qty", type: "number" },
    { key: "rate", label: "Rate", type: "number" }
  ];
  function qtyRate(row) { return (parseFloat(row.qty) || 0) * (parseFloat(row.rate) || 0); }

  // ── Simple Bill Generator ──────────────────────────────────
  TK.register("simple-bill-generator", function (root) {
    docTool(root, {
      docTitle: "Bill", docNoLabel: "Bill number", docNoDef: "BILL-001", partyLabel: "Customer name",
      columns: ITEM_COLS, tax: true, amountFn: qtyRate, totalLabel: "Grand total",
      sampleRows: [{ desc: "Notebook (pack of 3)", qty: 2, rate: 240 }, { desc: "Gel pen", qty: 5, rate: 20 }]
    });
  }, itemsTotals);

  // ── Expense Report ─────────────────────────────────────────
  TK.register("expense-report", function (root) {
    docTool(root, {
      docTitle: "Expense Report", docNoLabel: "Report number", docNoDef: "EXP-001", partyLabel: "Employee name",
      extraMeta: [
        { key: "dept", label: "Department", def: "" },
        { key: "period", label: "Period (e.g. Nov 2026)", def: "" }
      ],
      columns: [
        { key: "date", label: "Date" },
        { key: "category", label: "Category", grow: true },
        { key: "desc", label: "Description", grow: true },
        { key: "amount", label: "Amount", type: "number" }
      ],
      amountFn: null,
      extraTotals: function (rows) {
        var t = expenseTotals(rows);
        var out = Object.keys(t.byCategory).sort().map(function (k) { return ["Total — " + k, moneyFmt(t.byCategory[k])]; });
        out.push(["Total expenses", moneyFmt(t.total)]);
        return out;
      },
      sampleRows: [
        { date: "2026-11-04", category: "Travel", desc: "Cab to client office", amount: 640 },
        { date: "2026-11-05", category: "Meals", desc: "Team lunch", amount: 1250 },
        { date: "2026-11-06", category: "Travel", desc: "Metro card recharge", amount: 300 }
      ]
    });
  }, expenseTotals);

  // ── Packing Slip ───────────────────────────────────────────
  TK.register("packing-slip-generator", function (root) {
    docTool(root, {
      docTitle: "Packing Slip", docNoLabel: "Order number", docNoDef: "ORD-1001", partyLabel: "Ship to",
      extraMeta: [{ key: "carrier", label: "Carrier / courier", def: "" }],
      columns: [
        { key: "desc", label: "Item", grow: true },
        { key: "sku", label: "SKU" },
        { key: "qty", label: "Qty", type: "number" }
      ],
      amountFn: null,
      extraTotals: function (rows) {
        var t = packingTotals(rows);
        return [["Items on this slip", t.lines], ["Total quantity", t.totalQty]];
      },
      note: "Please check the contents on delivery and report any shortage within 48 hours.",
      sampleRows: [{ desc: "Cotton t-shirt (L)", sku: "TS-L-01", qty: 4 }, { desc: "Cotton t-shirt (M)", sku: "TS-M-01", qty: 2 }]
    });
  }, packingTotals);

  // ── Timesheet to Invoice ───────────────────────────────────
  TK.register("timesheet-to-invoice", function (root) {
    docTool(root, {
      docTitle: "Invoice", docNoLabel: "Invoice number", docNoDef: "INV-TS-001", partyLabel: "Bill to (client)",
      columns: [
        { key: "date", label: "Date" },
        { key: "task", label: "Work done", grow: true },
        { key: "hours", label: "Hours", type: "number" },
        { key: "rate", label: "Rate / hr", type: "number" }
      ],
      tax: true, amountFn: function (r) { return (parseFloat(r.hours) || 0) * (parseFloat(r.rate) || 0); },
      extraTotals: function (rows) {
        return [["Total hours", timesheetTotals(rows, 0).totalHours]];
      },
      totalLabel: "Amount due",
      sampleRows: [
        { date: "2026-11-03", task: "Data pipeline build", hours: 6, rate: 1500 },
        { date: "2026-11-04", task: "Dashboard fixes", hours: 4, rate: 1500 }
      ]
    });
  }, timesheetTotals);

  // ── Purchase Order Generator ───────────────────────────────
  TK.register("purchase-order-generator", function (root) {
    docTool(root, {
      docTitle: "Purchase Order", docNoLabel: "PO number", docNoDef: "PO-2026-001", partyLabel: "Vendor",
      extraMeta: [{ key: "delivery", label: "Deliver by", def: "" }],
      columns: ITEM_COLS, tax: true, amountFn: qtyRate, totalLabel: "PO total",
      note: "Please confirm acceptance of this purchase order and quote the PO number on your invoice.",
      sampleRows: [{ desc: "A4 paper (box of 10 reams)", qty: 3, rate: 2600 }, { desc: "Printer toner cartridge", qty: 2, rate: 3400 }]
    });
  }, itemsTotals);

  // ── Proforma Invoice ───────────────────────────────────────
  TK.register("proforma-invoice-generator", function (root) {
    docTool(root, {
      docTitle: "Proforma Invoice", docNoLabel: "Proforma number", docNoDef: "PI-001", partyLabel: "Bill to",
      columns: ITEM_COLS, tax: true, amountFn: qtyRate, totalLabel: "Total payable",
      note: "This is a proforma invoice issued for advance payment / customs purposes. It is not a tax invoice.",
      sampleRows: [{ desc: "Website design package", qty: 1, rate: 45000 }, { desc: "Hosting setup", qty: 1, rate: 6000 }]
    });
  }, itemsTotals);

  // ── Credit Note ────────────────────────────────────────────
  TK.register("credit-note-generator", function (root) {
    docTool(root, {
      docTitle: "Credit Note", docNoLabel: "Credit note number", docNoDef: "CN-001", partyLabel: "Credit to",
      extraMeta: [
        { key: "invno", label: "Against invoice number", def: "" },
        { key: "reason", label: "Reason for credit", def: "" }
      ],
      columns: ITEM_COLS, tax: true, amountFn: qtyRate, totalLabel: "Total credit",
      note: "This credit note reduces the amount payable against the invoice referenced above.",
      sampleRows: [{ desc: "Returned item — damaged in transit", qty: 1, rate: 1800 }]
    });
  }, itemsTotals);

  // ── Revenue Calculator ─────────────────────────────────────
  function projectRevenue(price, units, growthPct, periods) {
    var base = (parseFloat(price) || 0) * (parseFloat(units) || 0);
    var out = [], cur = base;
    for (var i = 0; i < (periods || 0); i++) {
      if (i > 0) cur = cur * (1 + (parseFloat(growthPct) || 0) / 100);
      out.push(Math.round(cur * 100) / 100);
    }
    return out;
  }
  TK.register("revenue-calculator", function (root) {
    TK.calcTool(root, [
      { id: "price", label: "Price per unit", def: 499, min: 0, step: "any" },
      { id: "units", label: "Units sold per month", def: 120, min: 0, step: "any" },
      { id: "growth", label: "Monthly growth %", def: 10, step: "any" },
      { id: "months", label: "Months to project", def: 6, min: 1, step: 1 }
    ], function (v) {
      var monthly = (v.price || 0) * (v.units || 0);
      var proj = projectRevenue(v.price, v.units, v.growth, Math.max(1, Math.min(24, v.months || 1)));
      var total = proj.reduce(function (a, x) { return a + x; }, 0);
      return "<p>Monthly revenue: <strong>₹" + moneyFmt(monthly) + "</strong> · Annualised: <strong>₹" + moneyFmt(monthly * 12) + "</strong></p>" +
        tableHTML(["Month", "Projected revenue"], proj.map(function (x, i) { return ["Month " + (i + 1), "₹" + moneyFmt(x)]; })) +
        "<p>Total over " + proj.length + " months: <strong>₹" + moneyFmt(total) + "</strong></p>";
    });
  }, { revenue: function (p, u) { return (parseFloat(p) || 0) * (parseFloat(u) || 0); }, project: projectRevenue });

  // ── ROAS Calculator ────────────────────────────────────────
  function roasCalc(revenue, spend) {
    var r = parseFloat(revenue) || 0, s = parseFloat(spend) || 0;
    return { roas: s > 0 ? r / s : 0, roasPct: s > 0 ? r / s * 100 : 0, profit: r - s, revenue: r, spend: s };
  }
  TK.register("roas-calculator", function (root) {
    TK.calcTool(root, [
      { id: "revenue", label: "Revenue from ads", def: 50000, min: 0, step: "any" },
      { id: "spend", label: "Ad spend", def: 10000, min: 0, step: "any" },
      { id: "cost", label: "Product / fulfilment cost (optional)", def: 0, min: 0, step: "any" }
    ], function (v) {
      var res = roasCalc(v.revenue, v.spend);
      var net = res.profit - (v.cost || 0);
      return "<p>ROAS: <strong>" + res.roas.toFixed(2) + "×</strong> (" + res.roasPct.toFixed(1) + "%)</p>" +
        "<p>Revenue minus ad spend: <strong>₹" + moneyFmt(res.profit) + "</strong></p>" +
        "<p>After product cost: <strong>₹" + moneyFmt(net) + "</strong> — " + (net >= 0 ? "this campaign is in profit." : "this campaign loses money once product cost is counted.") + "</p>";
    });
  }, roasCalc);

  // ── Conversion Rate Calculator ─────────────────────────────
  var CONV = {
    rate: function (conversions, visitors) { return visitors > 0 ? conversions / visitors * 100 : 0; },
    conversionsFor: function (ratePct, visitors) { return ratePct / 100 * visitors; },
    visitorsFor: function (conversions, ratePct) { return ratePct > 0 ? conversions / (ratePct / 100) : 0; }
  };
  TK.register("conversion-rate-calculator", function (root) {
    TK.calcTool(root, [
      { id: "mode", label: "What do you want to find?", type: "select", def: "rate", options: [
        { v: "rate", t: "Conversion rate %" }, { v: "conversions", t: "Number of conversions" }, { v: "visitors", t: "Visitors needed" }] },
      { id: "conversions", label: "Conversions", def: 250, min: 0, step: "any" },
      { id: "visitors", label: "Visitors", def: 5000, min: 0, step: "any" },
      { id: "ratepct", label: "Conversion rate % (for reverse modes)", def: 5, min: 0, step: "any" }
    ], function (v) {
      if (v.mode === "conversions") {
        return "<p>Expected conversions: <strong>" + moneyFmt(CONV.conversionsFor(v.ratepct || 0, v.visitors || 0)) + "</strong> from " + moneyFmt(v.visitors || 0) + " visitors at " + (v.ratepct || 0) + "%.</p>";
      }
      if (v.mode === "visitors") {
        return "<p>Visitors needed: <strong>" + moneyFmt(Math.ceil(CONV.visitorsFor(v.conversions || 0, v.ratepct || 0))) + "</strong> to get " + moneyFmt(v.conversions || 0) + " conversions at " + (v.ratepct || 0) + "%.</p>";
      }
      var r = CONV.rate(v.conversions || 0, v.visitors || 0);
      return "<p>Conversion rate: <strong>" + r.toFixed(2) + "%</strong> — " + moneyFmt(v.conversions || 0) + " conversions from " + moneyFmt(v.visitors || 0) + " visitors.</p>";
    });
  }, CONV);
})();
