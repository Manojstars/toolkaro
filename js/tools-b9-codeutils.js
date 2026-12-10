// ToolKaro Batch 9 — Developer, Cluster E: Code utilities for assignments.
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
  function mulberry32(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function linesOf(text) {
    return String(text == null ? "" : text).split(/\r?\n/);
  }
  // Split a textarea of "one item per line" into trimmed, non-empty lines.
  function itemLines(text) {
    return linesOf(text).map(function (s) { return s.trim(); }).filter(function (s) { return s !== ""; });
  }

  /* ================= shared brace scanner =================
     Walks code once, tracking '…' "…" `…` strings (with \ escapes) and
     // plus block comments, so braces inside them are never counted.
     Returns, per line: net brace change and whether the first real
     character of the line is a closing brace. */
  function scanBraces(code) {
    var lines = linesOf(code);
    var out = [];
    var inBlock = false, quote = null, escaped = false;
    for (var li = 0; li < lines.length; li++) {
      var line = lines[li], net = 0, firstChar = null, i = 0;
      while (i < line.length) {
        var c = line.charAt(i), d = i + 1 < line.length ? line.charAt(i + 1) : "";
        if (inBlock) {
          if (c === "*" && d === "/") { inBlock = false; i += 2; } else i++;
          continue;
        }
        if (quote) {
          if (escaped) escaped = false;
          else if (c === "\\") escaped = true;
          else if (c === quote) quote = null;
          i++; continue;
        }
        if (c === "/" && d === "*") { inBlock = true; i += 2; continue; }
        if (c === "/" && d === "/") break; // rest of line is a comment
        if (c === "'" || c === '"' || c === "`") {
          if (firstChar === null) firstChar = c;
          quote = c; i++; continue;
        }
        if (c !== " " && c !== "\t" && firstChar === null) firstChar = c;
        if (c === "{") net++;
        else if (c === "}") net--;
        i++;
      }
      out.push({ net: net, startsWithClose: firstChar === "}" });
    }
    return out;
  }

  /* ================= 41. Code Indentation Fixer ================= */
  function reindent(code, indentSize) {
    var size = Number(indentSize);
    if (!isFinite(size) || size < 1 || size > 8) size = 2;
    size = Math.round(size);
    var lines = linesOf(code);
    var scan = scanBraces(code);
    var depth = 0, unit = "";
    for (var u = 0; u < size; u++) unit += " ";
    var out = lines.map(function (line, idx) {
      var trimmed = line.trim();
      if (trimmed === "") return "";
      var d = scan[idx].startsWithClose ? depth - 1 : depth;
      if (d < 0) d = 0;
      var pad = "";
      for (var k = 0; k < d; k++) pad += unit;
      depth += scan[idx].net;
      if (depth < 0) depth = 0;
      return pad + trimmed;
    });
    return out.join("\n");
  }

  /* ================= 42. Variable Name Generator ================= */
  function splitWords(wordsStr) {
    return String(wordsStr == null ? "" : wordsStr)
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // café -> cafe, not caf
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .split(/[^A-Za-z0-9]+/)
      .filter(function (w) { return w !== ""; })
      .map(function (w) { return w.toLowerCase(); });
  }
  function cap(w) { return w.charAt(0).toUpperCase() + w.slice(1); }
  function convertWords(words, style) {
    if (!words.length) return "";
    switch (style) {
      case "PascalCase": return words.map(cap).join("");
      case "snake_case": return words.join("_");
      case "CONSTANT_CASE": return words.join("_").toUpperCase();
      case "kebab-case": return words.join("-");
      case "camelCase":
      default: return words[0] + words.slice(1).map(cap).join("");
    }
  }
  var NAME_STYLES = ["camelCase", "PascalCase", "snake_case", "CONSTANT_CASE", "kebab-case"];
  function makeNames(wordsStr, style, kind) {
    var words = splitWords(wordsStr);
    if (!words.length) throw new Error("Type some words first, like \"user login count\".");
    if (NAME_STYLES.indexOf(style) === -1) style = "camelCase";
    var base, i;
    if (kind === "boolean") {
      base = [];
      ["is", "has", "can"].forEach(function (p) {
        base.push(convertWords([p].concat(words), style));
      });
      // Also the plain form, in case the words already start with a verb.
      base.push(convertWords(words, style));
    } else if (kind === "function") {
      base = [convertWords(words, style)];
      ["get", "calc", "fetch"].forEach(function (v) {
        base.push(convertWords([v].concat(words), style));
      });
    } else if (kind === "class") {
      base = [convertWords(words, "PascalCase"), convertWords(words, style)];
    } else { // variable
      base = [convertWords(words, style)];
      NAME_STYLES.forEach(function (s) {
        var n = convertWords(words, s);
        if (base.indexOf(n) === -1) base.push(n);
      });
    }
    // De-duplicate, keep order.
    var seen = {}, out = [];
    for (i = 0; i < base.length; i++) {
      if (!seen[base[i]]) { seen[base[i]] = true; out.push(base[i]); }
    }
    return out;
  }

  /* ================= 43. Comment Header Generator ================= */
  function commentHeader(opts) {
    opts = opts || {};
    var file = String(opts.file || "main.js");
    var author = String(opts.author || "");
    var description = String(opts.description || "");
    var date = String(opts.date || "");
    var lang = String(opts.lang || "javascript").toLowerCase();
    var fields = [
      ["File", file],
      ["Author", author],
      ["Date", date],
      ["Description", description]
    ].filter(function (f) { return f[1] !== ""; });
    if (!fields.length) fields = [["File", file]];
    var bar = "========================================";
    var out, i, line;
    if (lang === "python") {
      out = ["# " + bar];
      for (i = 0; i < fields.length; i++) out.push("# " + fields[i][0] + ": " + fields[i][1]);
      out.push("# " + bar);
      return out.join("\n");
    }
    if (lang === "sql") {
      out = ["-- " + bar];
      for (i = 0; i < fields.length; i++) out.push("-- " + fields[i][0] + ": " + fields[i][1]);
      out.push("-- " + bar);
      return out.join("\n");
    }
    if (lang === "html") {
      out = ["<!-- " + bar];
      for (i = 0; i < fields.length; i++) out.push("  " + fields[i][0] + ": " + fields[i][1]);
      out.push(bar + " -->");
      return out.join("\n");
    }
    // javascript, java, c, css — one shared /* */ box format.
    out = ["/* " + bar];
    for (i = 0; i < fields.length; i++) out.push(" * " + fields[i][0] + ": " + fields[i][1]);
    out.push(" * " + bar + " */");
    return out.join("\n");
  }

  /* ================= 44. Code Line Counter ================= */
  function countCodeLines(code, lang) {
    lang = String(lang || "c-like").toLowerCase();
    var lines = linesOf(code);
    var total = lines.length;
    // A single trailing newline does not create a phantom extra line.
    if (total > 1 && lines[total - 1] === "" && /\n$/.test(String(code))) { lines.pop(); total--; }
    var blank = 0, comment = 0, codeCount = 0;
    var inBlock = false;
    lines.forEach(function (raw) {
      var line = raw, rest = "", i = 0, sawComment = inBlock;
      while (i < line.length) {
        var c = line.charAt(i), d = i + 1 < line.length ? line.charAt(i + 1) : "";
        if (inBlock) {
          sawComment = true;
          if (c === "*" && d === "/") { inBlock = false; i += 2; } else i++;
          continue;
        }
        if (lang === "c-like" || lang === "sql") {
          if (c === "/" && d === "*") { inBlock = true; sawComment = true; i += 2; continue; }
        }
        if (lang === "c-like" && c === "/" && d === "/") { sawComment = true; break; }
        if (lang === "python" && c === "#") { sawComment = true; break; }
        if (lang === "sql" && c === "-" && d === "-") { sawComment = true; break; }
        rest += c; i++;
      }
      if (raw.trim() === "") blank++;
      else if (rest.trim() !== "") codeCount++;
      else if (sawComment) comment++;
      else codeCount++;
    });
    return { total: total, blank: blank, comment: comment, code: codeCount };
  }

  /* ================= 45. Code Readability Scorer =================
     Heuristic (also stated on the page — a coursework guide, not a linter):
     start at 100, then subtract
       - long lines: 4 points per line over 80 chars, capped at 20
       - nesting: 8 points per brace level beyond 3, capped at 32
       - average line length over 40 chars: 0.5 per extra char, capped at 20
       - comments: 10 if there are no comment lines in code of 6+ lines,
         10 if comments are over half the file. */
  function readability(code) {
    var lines = linesOf(code);
    if (lines.length > 1 && lines[lines.length - 1] === "" && /\n$/.test(String(code))) lines.pop();
    var totalLines = lines.length;
    var counts = countCodeLines(code, "c-like");
    var scan = scanBraces(code);
    var depth = 0, maxNesting = 0, sumLen = 0, longLines = 0, i;
    for (i = 0; i < lines.length; i++) {
      sumLen += lines[i].length;
      if (lines[i].length > 80) longLines++;
      if (scan[i].startsWithClose) { /* depth for this line is depth-1 */ }
      depth += scan[i].net;
      if (depth > maxNesting) maxNesting = depth;
      if (depth < 0) depth = 0;
    }
    var avgLineLength = totalLines ? fmt(sumLen / totalLines) : 0;
    var commentRatio = totalLines ? fmt(counts.comment / totalLines) : 0;
    var score = 100;
    score -= Math.min(20, longLines * 4);
    score -= Math.min(32, Math.max(0, maxNesting - 3) * 8);
    score -= Math.min(20, Math.max(0, avgLineLength - 40) * 0.5);
    if (counts.comment === 0 && counts.code >= 6) score -= 10;
    if (commentRatio > 0.5) score -= 10;
    score = Math.max(0, Math.min(100, Math.round(score)));
    var grade = totalLines < 6 ? "Not graded — too little code to judge (metrics only)" : score >= 85 ? "Excellent" : score >= 70 ? "Good" : score >= 50 ? "Fair" : "Needs work";
    var tips = [];
    if (longLines > 0) tips.push("Break up " + longLines + " line" + (longLines === 1 ? "" : "s") + " longer than 80 characters — short lines are easier to scan.");
    if (maxNesting > 3) tips.push("Nesting reaches " + maxNesting + " levels deep. Consider early returns or helper functions to flatten it.");
    if (avgLineLength > 40) tips.push("Lines average " + avgLineLength + " characters — long expressions can often be split or named.");
    if (counts.comment === 0 && counts.code >= 6) tips.push("There are no comments at all. A few short comments explaining why (not what) help a reader a lot.");
    if (commentRatio > 0.5) tips.push("Over half the file is comments — check that old commented-out code is not hiding in there.");
    if (!tips.length) tips.push("Nothing big stands out — tidy, short lines with shallow nesting. Keep it that way.");
    return {
      score: score, grade: grade,
      metrics: { avgLineLength: avgLineLength, maxNesting: maxNesting, commentRatio: commentRatio, longLines: longLines, totalLines: totalLines },
      tips: tips
    };
  }

  /* ================= 46. Flowchart Symbol Reference ================= */
  var FLOWCHART_SYMBOLS = [
    { id: "terminator", name: "Terminator (Start / End)",
      meaning: "A rounded shape that marks where the flowchart begins or ends.",
      usedFor: "The very first step (Start) and every finishing point (End) of a flowchart.",
      svg: '<svg viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="Terminator symbol"><rect x="10" y="10" width="100" height="40" rx="20" fill="none" stroke="currentColor" stroke-width="2"/><text x="60" y="35" text-anchor="middle" font-size="13">Start</text></svg>' },
    { id: "process", name: "Process",
      meaning: "A rectangle for an action or calculation the program performs.",
      usedFor: "Steps like \"total = price + tax\" or \"count = count + 1\".",
      svg: '<svg viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="Process symbol"><rect x="10" y="10" width="100" height="40" fill="none" stroke="currentColor" stroke-width="2"/><text x="60" y="35" text-anchor="middle" font-size="13">Process</text></svg>' },
    { id: "decision", name: "Decision",
      meaning: "A diamond holding a yes/no question; the flow splits into two labelled branches.",
      usedFor: "IF conditions, e.g. \"marks >= 40?\" with Yes and No arrows leaving the diamond.",
      svg: '<svg viewBox="0 0 120 70" width="120" height="70" role="img" aria-label="Decision symbol"><polygon points="60,5 115,35 60,65 5,35" fill="none" stroke="currentColor" stroke-width="2"/><text x="60" y="39" text-anchor="middle" font-size="12">Yes / No?</text></svg>' },
    { id: "input-output", name: "Input / Output",
      meaning: "A slanted parallelogram for data entering or leaving the program.",
      usedFor: "Reading a value from the user (input) or displaying a result (output).",
      svg: '<svg viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="Input output symbol"><polygon points="25,10 110,10 95,50 10,50" fill="none" stroke="currentColor" stroke-width="2"/><text x="60" y="35" text-anchor="middle" font-size="13">Input</text></svg>' },
    { id: "document", name: "Document",
      meaning: "A shape with a wavy base for a printed or written document.",
      usedFor: "Reports, bills, printed output or a file produced by the program.",
      svg: '<svg viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="Document symbol"><path d="M10 10 H110 V42 Q85 54 60 44 Q35 34 10 46 Z" fill="none" stroke="currentColor" stroke-width="2"/><text x="60" y="33" text-anchor="middle" font-size="13">Report</text></svg>' },
    { id: "predefined-process", name: "Predefined Process (Subroutine)",
      meaning: "A rectangle with double side bars for a step that is drawn in detail somewhere else.",
      usedFor: "Calling a function or module, e.g. \"validateLogin()\", whose own flowchart exists separately.",
      svg: '<svg viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="Predefined process symbol"><rect x="10" y="10" width="100" height="40" fill="none" stroke="currentColor" stroke-width="2"/><line x1="22" y1="10" x2="22" y2="50" stroke="currentColor" stroke-width="2"/><line x1="98" y1="10" x2="98" y2="50" stroke="currentColor" stroke-width="2"/><text x="60" y="35" text-anchor="middle" font-size="12">Subroutine</text></svg>' },
    { id: "connector", name: "Connector",
      meaning: "A small circle with a letter or number, joining two parts of a flowchart without a long line.",
      usedFor: "Jumping to a matching connector elsewhere on the page (or the next page) instead of crossing lines.",
      svg: '<svg viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="Connector symbol"><circle cx="60" cy="30" r="16" fill="none" stroke="currentColor" stroke-width="2"/><text x="60" y="35" text-anchor="middle" font-size="13">A</text></svg>' },
    { id: "preparation", name: "Preparation",
      meaning: "A hexagon for setup/initialisation work before the main process.",
      usedFor: "Initialising counters, loading configuration, setting up a loop.",
      svg: '<svg viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="Preparation symbol"><polygon points="25,10 95,10 110,30 95,50 25,50 10,30" fill="none" stroke="currentColor" stroke-width="2"/><text x="60" y="35" text-anchor="middle" font-size="12">Setup</text></svg>' },
    { id: "manual-operation", name: "Manual Operation",
      meaning: "A trapezoid for a step performed by a person, not the program.",
      usedFor: "Steps like \"operator loads the paper\" or \"user signs the form\".",
      svg: '<svg viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="Manual operation symbol"><polygon points="10,15 110,15 95,50 25,50" fill="none" stroke="currentColor" stroke-width="2"/><text x="60" y="37" text-anchor="middle" font-size="12">Manual</text></svg>' },
    { id: "stored-data", name: "Stored Data",
      meaning: "A bowed rectangle for data kept in storage.",
      usedFor: "Files, records or variables persisted between runs.",
      svg: '<svg viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="Stored data symbol"><path d="M15 10 H105 Q90 30 105 50 H15 Q30 30 15 10 Z" fill="none" stroke="currentColor" stroke-width="2"/><text x="60" y="35" text-anchor="middle" font-size="12">Data</text></svg>' },
    { id: "database", name: "Database",
      meaning: "A cylinder for a database.",
      usedFor: "Querying or updating a database such as the Students table.",
      svg: '<svg viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="Database symbol"><ellipse cx="60" cy="14" rx="38" ry="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M22 14 V46 Q60 58 98 46 V14" fill="none" stroke="currentColor" stroke-width="2"/><text x="60" y="38" text-anchor="middle" font-size="12">DB</text></svg>' },
    { id: "multi-document", name: "Multiple Documents",
      meaning: "Stacked document shapes for several documents produced or used.",
      usedFor: "A set of reports, invoices or forms rather than a single document.",
      svg: '<svg viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="Multiple documents symbol"><path d="M20 18 H100 V44 Q78 54 56 45 Q34 36 20 47 Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14 12 H94" fill="none" stroke="currentColor" stroke-width="2"/><text x="60" y="36" text-anchor="middle" font-size="11">Docs</text></svg>' },
    { id: "delay", name: "Delay",
      meaning: "A D-shape for a wait or pause in the process.",
      usedFor: "Waiting for approval, a timer, or an external response.",
      svg: '<svg viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="Delay symbol"><path d="M15 10 H60 A20 20 0 0 1 60 50 H15 Z" fill="none" stroke="currentColor" stroke-width="2"/><text x="48" y="35" text-anchor="middle" font-size="12">Wait</text></svg>' },
    { id: "display", name: "Display",
      meaning: "A shape like a screen for information shown to the user.",
      usedFor: "Showing a result on a monitor rather than printing it.",
      svg: '<svg viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="Display symbol"><path d="M30 10 H105 L90 30 L105 50 H30 L45 30 Z" fill="none" stroke="currentColor" stroke-width="2"/><text x="66" y="35" text-anchor="middle" font-size="12">Show</text></svg>' },
    { id: "off-page-connector", name: "Off-Page Connector",
      meaning: "A home-plate shape that continues the chart on another page.",
      usedFor: "Continuing a large flowchart on a second page, matched by label.",
      svg: '<svg viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="Off-page connector symbol"><polygon points="25,10 95,10 95,32 60,52 25,32" fill="none" stroke="currentColor" stroke-width="2"/><text x="60" y="30" text-anchor="middle" font-size="12">B</text></svg>' },
    { id: "flow-line", name: "Flow Line (Arrow)",
      meaning: "An arrow showing the order in which steps run — the direction of control flow.",
      usedFor: "Joining every pair of symbols; loops are drawn by an arrow flowing back up to an earlier step.",
      svg: '<svg viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="Flow line symbol"><line x1="15" y1="30" x2="95" y2="30" stroke="currentColor" stroke-width="2"/><polygon points="95,22 112,30 95,38" fill="currentColor"/></svg>' }
  ];

  /* ================= 47. ER Diagram Entity List Maker ================= */
  function erSummary(entities, relationships) {
    entities = entities || []; relationships = relationships || [];
    var out = ["ENTITIES", "--------"];
    if (!entities.length) out.push("(no entities yet)");
    entities.forEach(function (e) {
      var attrs = e.attributes || [];
      var pks = attrs.filter(function (a) { return a.pk; }).map(function (a) { return a.name; });
      out.push(e.name + " (PK: " + (pks.length ? pks.join(", ") : "none") + ")");
      attrs.forEach(function (a) {
        var tags = [];
        if (a.pk) tags.push("PK");
        if (a.fk) tags.push("FK");
        out.push("  - " + a.name + (tags.length ? " (" + tags.join(", ") + ")" : ""));
      });
    });
    out.push("", "RELATIONSHIPS", "-------------");
    if (!relationships.length) out.push("(no relationships yet)");
    relationships.forEach(function (r) {
      out.push("- " + r.from + " -> " + r.to + " (" + (r.cardinality || "") + ")" + (r.label ? ": " + r.label : ""));
    });
    return out.join("\n");
  }

  /* ================= 48. DFD Level Planner ================= */
  function flowLabel(f) {
    if (typeof f === "string") return f;
    if (f && f.label) return f.label;
    if (f && (f.from || f.to)) return String(f.from || "?") + " -> " + String(f.to || "?");
    return String(f == null ? "" : f);
  }
  function nameOf(x) {
    if (typeof x === "string") return x;
    return String((x && (x.name || x.label)) || "");
  }
  function dfdPlan(opts) {
    opts = opts || {};
    var entities = (opts.entities || []).map(nameOf).filter(Boolean);
    var processes = (opts.processes || []).map(nameOf).filter(Boolean);
    var stores = (opts.stores || []).map(nameOf).filter(Boolean);
    var flows = (opts.flows || []).map(flowLabel).filter(Boolean);
    var out = [];
    out.push("LEVEL 0 — CONTEXT DIAGRAM");
    out.push("Process 0.0: System (the whole system as one process)");
    out.push("External entities: " + (entities.length ? entities.join(", ") : "(none)"));
    out.push("Data flows:");
    flows.forEach(function (f) { out.push("  - " + f); });
    out.push("");
    out.push("LEVEL 1 — MAIN PROCESSES");
    if (!processes.length) out.push("(no processes yet)");
    processes.forEach(function (p, i) { out.push((i + 1) + ".0 " + p); });
    out.push("Data stores:");
    if (!stores.length) out.push("  (none)");
    stores.forEach(function (s, i) { out.push("  D" + (i + 1) + " " + s); });
    out.push("Data flows (same set as Level 0 — see checklist):");
    flows.forEach(function (f) { out.push("  - " + f); });
    out.push("");
    out.push("BALANCING CHECKLIST");
    var checklist = [
      "Level 0 flows: " + flows.length + "; Level 1 flows: " + flows.length + " — every Level-0 flow appears in Level 1.",
      "External entities in Level 1: " + entities.length + " (same as Level 0: " + entities.length + ").",
      "Processes numbered: " + processes.map(function (_, i) { return (i + 1) + ".0"; }).join(", ") + ".",
      "Data stores numbered: " + stores.map(function (_, i) { return "D" + (i + 1); }).join(", ") + "."
    ];
    checklist.forEach(function (c) { out.push("[ ] " + c); });
    return {
      text: out.join("\n"),
      checklist: checklist,
      counts: { entities: entities.length, processes: processes.length, stores: stores.length, flows: flows.length }
    };
  }

  /* ================= 49. Test Case Table Maker ================= */
  function tcId(i) { return "TC-" + (i + 1 < 10 ? "0" : "") + (i + 1); }
  function csvCell(v) {
    var s = String(v == null ? "" : v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function mdCell(v) {
    return String(v == null ? "" : v).replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
  }
  function testCaseTable(rows) {
    rows = rows || [];
    var md = ["| ID | Module | Test Case | Steps | Expected Result | Priority |",
              "| --- | --- | --- | --- | --- | --- |"];
    var csv = ["ID,Module,Test Case,Steps,Expected Result,Priority"];
    rows.forEach(function (r, i) {
      var cells = [tcId(i), r.module || "", r.description || "", r.steps || "", r.expected || "", r.priority || ""];
      md.push("| " + cells.map(mdCell).join(" | ") + " |");
      csv.push(cells.map(csvCell).join(","));
    });
    return { markdown: md.join("\n"), csv: csv.join("\n"), count: rows.length };
  }

  /* ================= 50. Lab Record Index Maker ================= */
  function labIndex(rows) {
    rows = rows || [];
    var out = ["LAB RECORD INDEX", "================", "",
      "S.No | Title | Date | Page No | Signature",
      "----- | ----- | ---- | ------- | ---------"];
    rows.forEach(function (r, i) {
      out.push((i + 1) + " | " + (r.title || "") + " | " + (r.date || "") + " | " + (r.page || "") + " | ");
    });
    return { text: out.join("\n"), count: rows.length };
  }

  /* ================= 51. Viva Question Practice Maker ================= */
  var VIVA_BANK = {
    "DBMS": [
      { q: "What is a primary key?", a: "A column (or set of columns) that uniquely identifies each row in a table and cannot be NULL." },
      { q: "What is normalisation?", a: "Organising tables to reduce data duplication and update problems, through stages called normal forms (1NF, 2NF, 3NF, BCNF)." },
      { q: "What does ACID stand for?", a: "Atomicity, Consistency, Isolation and Durability — the four guarantees of a reliable database transaction." },
      { q: "What is a foreign key?", a: "A column in one table that refers to the primary key of another table, keeping the two tables linked and consistent." },
      { q: "What is the difference between DELETE and TRUNCATE?", a: "DELETE removes chosen rows and can be rolled back; TRUNCATE empties the whole table quickly and usually cannot be rolled back row by row." },
      { q: "What is an index in a database?", a: "A lookup structure (usually a B-tree) on a column that makes searches on that column much faster, at the cost of extra storage and slower writes." }
    ],
    "Operating Systems": [
      { q: "What is a process?", a: "A program in execution, with its own memory, registers and state — the unit the OS schedules and manages." },
      { q: "What is the difference between a process and a thread?", a: "A process has its own memory space; threads live inside one process, share its memory, and are cheaper to create and switch between." },
      { q: "What is deadlock?", a: "A state where two or more processes each wait forever for a resource held by another, so none of them can proceed." },
      { q: "What is virtual memory?", a: "A technique that lets programs use more memory than the physical RAM by keeping some pages on disk and loading them on demand." },
      { q: "What is a semaphore?", a: "A protected counter used to control access to shared resources and to synchronise processes or threads." },
      { q: "What does CPU scheduling do?", a: "It decides which ready process runs on the CPU next, using algorithms such as FCFS, Round Robin or Shortest Job First." }
    ],
    "Computer Networks": [
      { q: "What is the difference between TCP and UDP?", a: "TCP is connection-oriented and reliable (ordered, error-checked delivery); UDP is connectionless and faster but does not guarantee delivery." },
      { q: "What is an IP address?", a: "A logical address that identifies a device on a network — IPv4 uses 32 bits (e.g. 192.168.0.1), IPv6 uses 128 bits." },
      { q: "What does DNS do?", a: "The Domain Name System translates human-readable names like example.com into IP addresses." },
      { q: "What is the OSI model?", a: "A 7-layer reference model — Physical, Data Link, Network, Transport, Session, Presentation, Application — for describing how network communication is organised." },
      { q: "What is a subnet mask?", a: "A 32-bit value that splits an IP address into the network part and the host part, e.g. 255.255.255.0 for a /24 network." },
      { q: "What is HTTP status 404?", a: "It means the server could not find the requested resource — \"Not Found\"." }
    ],
    "OOP": [
      { q: "What are the four pillars of OOP?", a: "Encapsulation, Abstraction, Inheritance and Polymorphism." },
      { q: "What is encapsulation?", a: "Bundling data and the methods that work on it into one class, and hiding the internal details behind a public interface." },
      { q: "What is polymorphism?", a: "The ability of one name or interface to take many forms — e.g. the same method call behaving differently for different objects (overriding) or different parameters (overloading)." },
      { q: "What is the difference between a class and an object?", a: "A class is the blueprint or template; an object is a concrete instance created from that class, with its own state." },
      { q: "What is an abstract class?", a: "A class that cannot be instantiated directly and may contain abstract methods that subclasses must implement." },
      { q: "What is a constructor?", a: "A special method called automatically when an object is created, used to initialise its state." }
    ],
    "Data Structures": [
      { q: "What is the time complexity of binary search?", a: "O(log n) on a sorted array, because each step halves the search space." },
      { q: "How do a stack and a queue differ?", a: "A stack is LIFO (last in, first out — push/pop at the top); a queue is FIFO (first in, first out — enqueue at the back, dequeue at the front)." },
      { q: "What is a linked list?", a: "A sequence of nodes where each node holds data and a reference to the next node, so elements are not stored in one continuous block." },
      { q: "What is hashing?", a: "Mapping a key to an index using a hash function, giving average O(1) insertion and lookup in a hash table." },
      { q: "What is a binary search tree?", a: "A binary tree where each node's left subtree holds smaller values and the right subtree holds larger values, keeping search efficient when balanced." },
      { q: "What is the difference between an array and a linked list?", a: "Arrays give O(1) random access but costly middle insertions; linked lists give O(1) insertion at a known node but O(n) access by position." }
    ]
  };
  function pickViva(subject, n, seed) {
    var bank = VIVA_BANK[subject];
    if (!bank) throw new Error("Choose a subject: " + Object.keys(VIVA_BANK).join(", ") + ".");
    n = Number(n);
    if (!isFinite(n) || n < 1) throw new Error("Choose at least 1 question.");
    if (n > bank.length) throw new Error("That subject only has " + bank.length + " questions — choose " + bank.length + " or fewer.");
    var rnd = mulberry32(seed == null ? 42 : seed);
    var copy = bank.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = copy[i]; copy[i] = copy[j]; copy[j] = t;
    }
    return copy.slice(0, Math.floor(n));
  }

  /* ================= 52. Project Synopsis Outline Maker ================= */
  function numberedList(items) {
    if (!items.length) return ["  (none given)"];
    return items.map(function (s, i) { return "  " + (i + 1) + ". " + s; });
  }
  function synopsis(opts) {
    opts = opts || {};
    var title = String(opts.title || "Untitled Project");
    var objectives = Array.isArray(opts.objectives) ? opts.objectives : itemLines(opts.objectives);
    var modules = Array.isArray(opts.modules) ? opts.modules : itemLines(opts.modules);
    var out = [
      "PROJECT SYNOPSIS",
      "================",
      "Title: " + title,
      "Domain: " + String(opts.domain || ""),
      "Team size: " + String(opts.teamSize == null ? "" : opts.teamSize),
      "",
      "1. Introduction",
      "This project, \"" + title + "\", is built in the domain of " + String(opts.domain || "general software") + ". This section introduces the background, the need for the system and what the synopsis covers.",
      "",
      "2. Problem Statement",
      String(opts.problem || ""),
      "",
      "3. Objectives"
    ].concat(numberedList(objectives)).concat([
      "",
      "4. Proposed System",
      "The proposed system addresses the problem above through the modules listed next. It replaces the manual or existing process with a structured, computerised one.",
      "",
      "5. Modules"
    ]).concat(numberedList(modules)).concat([
      "",
      "6. Technology Stack",
      String(opts.tech || ""),
      "",
      "7. Expected Outcome",
      "A working " + title + " that meets the objectives above, is tested against prepared test cases, and can be demonstrated live."
    ]);
    return out.join("\n");
  }

  /* ================= 53. Project Demo Script Outline Maker ================= */
  function demoScript(opts) {
    opts = opts || {};
    var total = Number(opts.totalMinutes);
    if (!isFinite(total) || total < 1) throw new Error("Enter the total demo time in minutes (1 or more).");
    total = Math.round(total);
    var features = Array.isArray(opts.features) ? opts.features.slice() : itemLines(opts.features);
    var intro = Math.round(total * 0.10);
    var problem = Math.round(total * 0.10);
    var qa = Math.round(total * 0.20);
    var featureBlock = total - intro - problem - qa;
    if (featureBlock < 0) { // very short demos: take the shortfall out of Q&A first
      qa = Math.max(0, qa + featureBlock);
      featureBlock = total - intro - problem - qa;
    }
    if (featureBlock < 0) {
      problem = Math.max(0, problem + featureBlock);
      featureBlock = total - intro - problem - qa;
    }
    var per = features.length ? Math.floor(featureBlock / features.length) : 0;
    var remainder = features.length ? featureBlock - per * features.length : 0;
    var sections = [
      { name: "Introduction", minutes: intro },
      { name: "Problem", minutes: problem }
    ];
    features.forEach(function (f, i) {
      sections.push({ name: "Feature: " + f, minutes: per + (i < remainder ? 1 : 0) });
    });
    sections.push({ name: "Q&A", minutes: qa });
    var lines = [
      "DEMO SCRIPT OUTLINE — " + String(opts.project || "Project"),
      "Presenter: " + String(opts.presenter || ""),
      "Total time: " + total + " minutes",
      ""
    ];
    var clock = 0;
    sections.forEach(function (s) {
      lines.push(s.name + " — " + s.minutes + " min (starts at " + clock + ":00)");
      clock += s.minutes;
    });
    lines.push("", "Sections add up to " + clock + " minutes in total.");
    return { text: lines.join("\n"), sections: sections, totalMinutes: total };
  }

  /* ---------- render helpers (same pattern as tools-b8-units.js) ---------- */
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
  function txt(wrap, cls) { return wrap.querySelector("." + cls).value; }
  function pre(text) { return '<pre class="code-out">' + TK.esc(text) + "</pre>"; }

  /* ================= 41. Code Indentation Fixer ================= */
  TK.register("code-indentation-fixer", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Your code (C, Java, JavaScript, C++…)</span><textarea class="f-code" rows="9">if (a) {\nreturn 1;\n} else {\nprint("} not a brace");\n}</textarea></label>' +
      '<label class="fld"><span>Indent size (spaces)</span><select class="f-size"><option value="2" selected>2 spaces</option><option value="4">4 spaces</option></select></label>' +
      '<p class="note">Honest limits: this fixer works from braces only — it re-indents lines by counting { and } (ignoring braces inside strings and comments). It is not a full formatter: it will not split lines, fix spacing or align code. Python is not supported, because Python uses indentation itself to define blocks.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var fixed = reindent(txt(wrap, "f-code"), Number(txt(wrap, "f-size")));
        out.innerHTML = "<p><strong>Re-indented code</strong></p>" + pre(fixed) +
          working(["Depth is tracked line by line: a line opening a { block pushes the lines after it one level deeper.", "A line starting with } is pulled one level back first, so closing braces line up with the line that opened the block."]);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, reindent);

  /* ================= 42. Variable Name Generator ================= */
  TK.register("variable-name-generator", function (root) {
    var styleOpts = NAME_STYLES.map(function (s) { return '<option value="' + s + '">' + s + "</option>"; }).join("");
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Words describing the value</span><input type="text" class="f-words" value="user login count"></label>' +
      '<label class="fld"><span>Style</span><select class="f-style">' + styleOpts + '</select></label>' +
      '<label class="fld"><span>Kind</span><select class="f-kind"><option value="variable" selected>Variable</option><option value="function">Function (verb prefixes)</option><option value="class">Class</option><option value="boolean">Boolean (is / has / can)</option></select></label>' +
      '<p class="note">Naming conventions: variables and functions usually use camelCase in Java/JavaScript, classes use PascalCase, constants use CONSTANT_CASE, and booleans read like questions — isLoggedIn, hasAccess, canEdit.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var names = makeNames(txt(wrap, "f-words"), txt(wrap, "f-style"), txt(wrap, "f-kind"));
        out.innerHTML = statGrid([["Top suggestion", names[0]]]) +
          "<p><strong>All candidates</strong></p>" + names.map(function (n) { return "<p><code>" + TK.esc(n) + "</code></p>"; }).join("");
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, makeNames);

  /* ================= 43. Comment Header Generator ================= */
  TK.register("comment-header-generator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>File name</span><input type="text" class="f-file" value="app.py"></label>' +
      '<label class="fld"><span>Author</span><input type="text" class="f-author" value="A. Student"></label>' +
      '<label class="fld"><span>Description</span><input type="text" class="f-desc" value="Reads marks and prints the grade."></label>' +
      '<label class="fld"><span>Date</span><input type="text" class="f-date" value="2026-12-08"></label>' +
      '<label class="fld"><span>Language</span><select class="f-lang"><option value="python" selected>Python (#)</option><option value="javascript">JavaScript (/* */)</option><option value="java">Java (/* */)</option><option value="c">C (/* */)</option><option value="css">CSS (/* */)</option><option value="html">HTML (&lt;!-- --&gt;)</option><option value="sql">SQL (--)</option></select></label>' +
      '<p class="note">A short header at the top of every file — file name, author, date and one line about what the file does — is a standard lab-record habit and makes group projects much easier to follow.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var h = commentHeader({ file: txt(wrap, "f-file"), author: txt(wrap, "f-author"), description: txt(wrap, "f-desc"), date: txt(wrap, "f-date"), lang: txt(wrap, "f-lang") });
        out.innerHTML = "<p><strong>Copy this to the top of your file</strong></p>" + pre(h);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, commentHeader);

  /* ================= 44. Code Line Counter ================= */
  TK.register("code-line-counter", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Your code</span><textarea class="f-code" rows="9">// Header comment\nint a = 1; // trailing comment\n\n/* block\n   comment */\nint b = 2;</textarea></label>' +
      '<label class="fld"><span>Language</span><select class="f-lang"><option value="c-like" selected>C-like (// and /* */)</option><option value="python">Python (#)</option><option value="sql">SQL (--)</option></select></label>' +
      '<p class="note">Counting rule: a line with code plus a trailing comment counts as code. Only lines that are entirely comments count as comment lines.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = countCodeLines(txt(wrap, "f-code"), txt(wrap, "f-lang"));
        out.innerHTML = statGrid([["Total lines", r.total], ["Code lines", r.code], ["Comment lines", r.comment], ["Blank lines", r.blank]]) +
          working(["Total = code + comment + blank = " + r.code + " + " + r.comment + " + " + r.blank + " = " + r.total + "."]);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, countCodeLines);

  /* ================= 45. Code Readability Scorer ================= */
  TK.register("code-readability-scorer", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Your code (C-like languages)</span><textarea class="f-code" rows="9">// Add two numbers\nint add(int a, int b) {\n  return a + b;\n}</textarea></label>' +
      '<p class="note">How the score works — a simple heuristic for coursework, not a professional linter: start at 100, lose 4 points per line over 80 characters (max 20), 8 points per nesting level beyond 3 (max 32), points for a high average line length, and 10 if there are no comments in a longer file or comments fill over half of it.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = readability(txt(wrap, "f-code"));
        out.innerHTML = statGrid([["Score", r.score + " / 100"], ["Grade", r.grade], ["Average line length", r.metrics.avgLineLength], ["Deepest nesting", r.metrics.maxNesting], ["Comment ratio", r.metrics.commentRatio], ["Long lines (>80)", r.metrics.longLines]]) +
          "<p><strong>Tips</strong></p>" + r.tips.map(function (t) { return "<p>" + TK.esc(t) + "</p>"; }).join("");
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, readability);

  /* ================= 46. Flowchart Symbol Reference ================= */
  TK.register("flowchart-symbol-reference", function (root) {
    var btns = FLOWCHART_SYMBOLS.map(function (s, i) {
      return '<button type="button" class="btn f-sym" data-i="' + i + '">' + TK.esc(s.name) + "</button>";
    }).join(" ");
    var wrap = TK.el('<div><p>Tap a symbol to see what it means and where it is used.</p><p>' + btns + '</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function show(i) {
      var s = FLOWCHART_SYMBOLS[i];
      out.innerHTML = '<div class="sym-view">' + s.svg + "</div>" +
        statGrid([["Symbol", s.name]]) +
        "<p><strong>Meaning:</strong> " + TK.esc(s.meaning) + "</p>" +
        "<p><strong>Used for:</strong> " + TK.esc(s.usedFor) + "</p>";
    }
    wrap.querySelectorAll(".f-sym").forEach(function (b) {
      b.addEventListener("click", function () { show(Number(b.getAttribute("data-i"))); });
    });
    show(2);
  }, FLOWCHART_SYMBOLS);

  /* ================= 47. ER Diagram Entity List Maker ================= */
  TK.register("er-diagram-entity-list-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<p class="note">One entity per block: the entity name on its own line, then its attributes, one per line, starting with * for a primary key and ^ for a foreign key. Relationships go one per line as: From, To, Cardinality, Label.</p>' +
      '<label class="fld"><span>Entities</span><textarea class="f-entities" rows="9">Student\n*student_id\nname\n^course_id\n\nCourse\n*course_id\ntitle</textarea></label>' +
      '<label class="fld"><span>Relationships (From, To, Cardinality, Label)</span><textarea class="f-rels" rows="3">Student, Course, M:N, enrols in</textarea></label>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function parseEntities(text) {
      var blocks = String(text).split(/\n\s*\n/), entities = [];
      blocks.forEach(function (b) {
        var ls = itemLines(b);
        if (!ls.length) return;
        var attrs = ls.slice(1).map(function (a) {
          var pk = a.charAt(0) === "*", fk = a.charAt(0) === "^";
          return { name: a.replace(/^[*^]\s*/, ""), pk: pk, fk: fk };
        });
        entities.push({ name: ls[0], attributes: attrs });
      });
      return entities;
    }
    function parseRels(text) {
      return itemLines(text).map(function (l) {
        var p = l.split(",").map(function (s) { return s.trim(); });
        return { from: p[0] || "", to: p[1] || "", cardinality: p[2] || "", label: p[3] || "" };
      });
    }
    function update() {
      try {
        out.innerHTML = "<p><strong>Entity list for your ER diagram</strong></p>" + pre(erSummary(parseEntities(txt(wrap, "f-entities")), parseRels(txt(wrap, "f-rels"))));
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, erSummary);

  /* ================= 48. DFD Level Planner ================= */
  TK.register("dfd-level-planner", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>External entities (one per line)</span><textarea class="f-entities" rows="3">Customer\nAdmin</textarea></label>' +
      '<label class="fld"><span>Level 1 processes (one per line)</span><textarea class="f-processes" rows="3">Place Order\nProcess Payment</textarea></label>' +
      '<label class="fld"><span>Data stores (one per line)</span><textarea class="f-stores" rows="2">Orders DB</textarea></label>' +
      '<label class="fld"><span>Data flows (one per line)</span><textarea class="f-flows" rows="3">Order details\nPayment confirmation</textarea></label>' +
      '<p class="note">Balancing rule: the flows and external entities in the Level 0 context diagram must match Level 1 exactly — the checklist at the end counts them for you.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = dfdPlan({ entities: itemLines(txt(wrap, "f-entities")), processes: itemLines(txt(wrap, "f-processes")), stores: itemLines(txt(wrap, "f-stores")), flows: itemLines(txt(wrap, "f-flows")) });
        out.innerHTML = statGrid([["Entities", r.counts.entities], ["Processes", r.counts.processes], ["Stores", r.counts.stores], ["Flows", r.counts.flows]]) + pre(r.text);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, dfdPlan);

  /* ================= 49. Test Case Table Maker ================= */
  TK.register("test-case-table-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<p class="note">One test case per block of 5 lines: Module, Test Case, Steps, Expected Result, Priority. Blank line between cases. IDs (TC-01, TC-02…) are added for you.</p>' +
      '<label class="fld"><span>Test cases</span><textarea class="f-rows" rows="10">Login\nValid login\nOpen login page, enter correct details, submit\nDashboard opens\nHigh\n\nLogin\nWrong password\nOpen login page, enter wrong password, submit\nError message shown\nHigh</textarea></label>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function parseRows(text) {
      return String(text).split(/\n\s*\n/).map(function (b) { return itemLines(b); }).filter(function (ls) { return ls.length; }).map(function (ls) {
        return { module: ls[0] || "", description: ls[1] || "", steps: ls[2] || "", expected: ls[3] || "", priority: ls[4] || "" };
      });
    }
    function update() {
      try {
        var r = testCaseTable(parseRows(txt(wrap, "f-rows")));
        out.innerHTML = statGrid([["Test cases", r.count]]) + "<p><strong>Markdown table</strong></p>" + pre(r.markdown) + "<p><strong>CSV</strong></p>" + pre(r.csv);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, testCaseTable);

  /* ================= 50. Lab Record Index Maker ================= */
  TK.register("lab-record-index-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<p class="note">One experiment per line as: Title, Date, Page number. Serial numbers and the signature column are added for you.</p>' +
      '<label class="fld"><span>Experiments (Title, Date, Page)</span><textarea class="f-rows" rows="5">Sorting algorithms, 2026-11-02, 3\nBinary search, 2026-11-09, 9\nStack operations, 2026-11-16, 15</textarea></label>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var rows = itemLines(txt(wrap, "f-rows")).map(function (l) {
          var p = l.split(",").map(function (s) { return s.trim(); });
          // Title may itself contain no commas here; date is second-last, page last when 3+ parts.
          if (p.length > 3) return { title: p.slice(0, p.length - 2).join(", "), date: p[p.length - 2], page: p[p.length - 1] };
          return { title: p[0] || "", date: p[1] || "", page: p[2] || "" };
        });
        var r = labIndex(rows);
        out.innerHTML = statGrid([["Experiments", r.count]]) + pre(r.text);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, labIndex);

  /* ================= 51. Viva Question Practice Maker ================= */
  TK.register("viva-question-practice-maker", function (root) {
    var subjects = Object.keys(VIVA_BANK).map(function (s) { return '<option value="' + TK.esc(s) + '">' + TK.esc(s) + "</option>"; }).join("");
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Subject</span><select class="f-subject">' + subjects + '</select></label>' +
      '<label class="fld"><span>Questions in this set</span><input type="number" class="f-n" value="3" min="1" max="6" step="1"></label>' +
      '<label class="fld"><span>Seed (same seed = same set)</span><input type="number" class="f-seed" value="42" step="1"></label>' +
      '<p class="note">Practise first, then check yourself against the answer key at the end — it is kept separate, like a real viva.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var picked = pickViva(txt(wrap, "f-subject"), Number(txt(wrap, "f-n")), Number(txt(wrap, "f-seed")));
        var cards = picked.map(function (qa, i) { return "<p><strong>Q" + (i + 1) + ".</strong> " + TK.esc(qa.q) + "</p>"; }).join("");
        var key = picked.map(function (qa, i) { return "<p><strong>A" + (i + 1) + ".</strong> " + TK.esc(qa.a) + "</p>"; }).join("");
        out.innerHTML = cards + "<p><strong>Answer key</strong></p>" + key;
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, { VIVA_BANK: VIVA_BANK, pickViva: pickViva });

  /* ================= 52. Project Synopsis Outline Maker ================= */
  TK.register("project-synopsis-outline-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Project title</span><input type="text" class="f-title" value="Online Book Store"></label>' +
      '<label class="fld"><span>Domain</span><input type="text" class="f-domain" value="E-commerce web application"></label>' +
      '<label class="fld"><span>Problem statement</span><textarea class="f-problem" rows="3">Small book shops keep stock and orders in paper registers, so records are slow to search and easy to lose.</textarea></label>' +
      '<label class="fld"><span>Objectives (one per line)</span><textarea class="f-objectives" rows="3">Computerise the book catalogue\nSpeed up billing\nTrack stock automatically</textarea></label>' +
      '<label class="fld"><span>Modules (one per line)</span><textarea class="f-modules" rows="3">Catalogue\nCart and Billing\nAdmin</textarea></label>' +
      '<label class="fld"><span>Technology stack</span><input type="text" class="f-tech" value="HTML, CSS, JavaScript, PHP, MySQL"></label>' +
      '<label class="fld"><span>Team size</span><input type="number" class="f-team" value="3" min="1" step="1"></label>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var text = synopsis({ title: txt(wrap, "f-title"), domain: txt(wrap, "f-domain"), problem: txt(wrap, "f-problem"), objectives: itemLines(txt(wrap, "f-objectives")), modules: itemLines(txt(wrap, "f-modules")), tech: txt(wrap, "f-tech"), teamSize: Number(txt(wrap, "f-team")) });
        out.innerHTML = pre(text);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, synopsis);

  /* ================= 53. Project Demo Script Outline Maker ================= */
  TK.register("project-demo-script-outline-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Project</span><input type="text" class="f-project" value="Online Book Store"></label>' +
      '<label class="fld"><span>Presenter</span><input type="text" class="f-presenter" value="A. Student"></label>' +
      '<label class="fld"><span>Total demo time (minutes)</span><input type="number" class="f-total" value="10" min="1" step="1"></label>' +
      '<label class="fld"><span>Features to demo (one per line)</span><textarea class="f-features" rows="3">Book search\nCart and billing</textarea></label>' +
      '<p class="note">Timing split: Introduction 10%, Problem 10%, features share 60% equally, Q&amp;A buffer 20%. Minutes are whole numbers and always add up exactly to your total — any rounding remainder is absorbed by the feature block.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = demoScript({ project: txt(wrap, "f-project"), presenter: txt(wrap, "f-presenter"), totalMinutes: Number(txt(wrap, "f-total")), features: itemLines(txt(wrap, "f-features")) });
        out.innerHTML = statGrid(r.sections.map(function (s) { return [s.name, s.minutes + " min"]; })) + pre(r.text);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, demoScript);
})();

/* ════════════════════════════════════════════════════════════════════
   AUDIT FIXES (Judge D) — safe rewrites of the Batch-2 developer tools.
   These registrations intentionally REPLACE the regex-based versions in
   tools-batch2.js: TK.register overwrites by id, and this file loads
   after tools-batch2.js, so the versions below are the ones that run.
   Every formatter here tokenises first and never rewrites inside string
   literals, comments, CDATA, <pre> content or attribute values.
   ════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  function textAct2(root, placeholder, actions) {
    TK.textTool(root, { placeholder: placeholder, actions: actions });
  }

  /* ───────── SQL ───────── */
  function sqlTokens(t) {
    var toks = [], i = 0, s = String(t);
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { var j = i; while (j < s.length && /\s/.test(s[j])) j++; toks.push({ t: "ws", v: s.slice(i, j) }); i = j; continue; }
      if (c === "-" && s[i + 1] === "-") { var e = s.indexOf("\n", i); if (e < 0) e = s.length; toks.push({ t: "comment", v: s.slice(i, e) }); i = e; continue; }
      if (c === "/" && s[i + 1] === "*") { var e2 = s.indexOf("*/", i + 2); e2 = e2 < 0 ? s.length : e2 + 2; toks.push({ t: "comment", v: s.slice(i, e2) }); i = e2; continue; }
      if (c === "'" || c === '"' || c === "`") {
        var k = i + 1;
        while (k < s.length) { if (s[k] === c) { if (s[k + 1] === c) { k += 2; continue; } k++; break; } if (c === "'" && s[k] === "\\") k++; k++; }
        toks.push({ t: "literal", v: s.slice(i, k) }); i = k; continue;
      }
      if (c === "[") { var e3 = s.indexOf("]", i); e3 = e3 < 0 ? s.length : e3 + 1; toks.push({ t: "literal", v: s.slice(i, e3) }); i = e3; continue; }
      if (/[A-Za-z_]/.test(c)) { var w = i; while (w < s.length && /[A-Za-z0-9_$]/.test(s[w])) w++; toks.push({ t: "word", v: s.slice(i, w) }); i = w; continue; }
      toks.push({ t: "punct", v: c }); i++;
    }
    return toks;
  }
  var SQL_KW = { SELECT:1, FROM:1, WHERE:1, HAVING:1, LIMIT:1, OFFSET:1, VALUES:1, UPDATE:1, SET:1, DELETE:1, JOIN:1, ON:1, AND:1, OR:1, UNION:1, INSERT:1, INTO:1, CREATE:1, TABLE:1, AS:1, BY:1, GROUP:1, ORDER:1, LEFT:1, RIGHT:1, INNER:1, OUTER:1, FULL:1, CROSS:1, DISTINCT:1, CASE:1, WHEN:1, THEN:1, ELSE:1, END:1, IN:1, IS:1, NOT:1, NULL:1, LIKE:1, BETWEEN:1, EXISTS:1, ALL:1 };
  var SQL_CLAUSE = { SELECT:1, FROM:1, WHERE:1, HAVING:1, LIMIT:1, OFFSET:1, VALUES:1, SET:1 };
  function sqlFormat(t) {
    var toks = sqlTokens(t).filter(function (x) { return x.t !== "ws"; });
    // Merge GROUP BY / ORDER BY / UNION ALL / INSERT INTO into clause tokens.
    var merged = [];
    for (var i = 0; i < toks.length; i++) {
      var tk = toks[i], nx = toks[i + 1];
      if (tk.t === "word" && nx && nx.t === "word") {
        var pair = tk.v.toUpperCase() + " " + nx.v.toUpperCase();
        if (pair === "GROUP BY" || pair === "ORDER BY" || pair === "UNION ALL" || pair === "INSERT INTO") { merged.push({ t: "clause", v: pair }); i++; continue; }
      }
      if (tk.t === "word" && SQL_CLAUSE[tk.v.toUpperCase()]) merged.push({ t: "clause", v: tk.v.toUpperCase() });
      else if (tk.t === "word" && SQL_KW[tk.v.toUpperCase()]) merged.push({ t: "word", v: tk.v.toUpperCase() });
      else merged.push(tk);
    }
    var out = "";
    merged.forEach(function (tk, idx) {
      if (tk.t === "clause") { out += (idx === 0 ? "" : "\n") + tk.v + " "; return; }
      if (tk.t === "punct" && tk.v === ",") { out = out.replace(/\s+$/, "") + ",\n  "; return; }
      if (tk.t === "punct" && tk.v === ";") { out = out.replace(/\s+$/, "") + ";\n"; return; }
      if (tk.t === "punct" && (tk.v === "(" || tk.v === ")")) { out = out.replace(/\s+$/, "") + tk.v + (tk.v === "(" ? "" : " "); return; }
      if (out && !/\s$/.test(out) && !/\($/.test(out)) out += " ";
      out += tk.v;
      if (tk.t === "comment") out += "\n";
    });
    return out.replace(/[ \t]+\n/g, "\n").trim();
  }
  function sqlMinify(t) {
    var toks = sqlTokens(t).filter(function (x) { return x.t !== "comment"; });
    var out = "";
    toks.forEach(function (tk) {
      if (tk.t === "ws") { if (out && !/\s$/.test(out)) out += " "; return; }
      out += tk.v;
    });
    return out.replace(/\s+([,;()])/g, "$1").replace(/([(])\s+/g, "$1").trim();
  }
  sqlFormat.minify = sqlMinify; sqlFormat.format = sqlFormat;
  TK.register("sql-formatter", function (root) {
    textAct2(root, "select id, name from users where age > 30 order by name", [
      { label: "Format SQL", run: sqlFormat }, { label: "Minify SQL", run: sqlMinify }]);
  }, sqlFormat);

  /* ───────── CSS ───────── */
  function cssTokens(t) {
    var toks = [], i = 0, s = String(t);
    while (i < s.length) {
      var c = s[i];
      if (c === "/" && s[i + 1] === "*") { var e = s.indexOf("*/", i + 2); e = e < 0 ? s.length : e + 2; toks.push({ t: "comment", v: s.slice(i, e) }); i = e; continue; }
      if (c === '"' || c === "'") { var k = i + 1; while (k < s.length) { if (s[k] === "\\") { k += 2; continue; } if (s[k] === c) { k++; break; } k++; } toks.push({ t: "string", v: s.slice(i, k) }); i = k; continue; }
      toks.push({ t: "code", v: c }); i++;
    }
    // Coalesce code runs.
    var out = [];
    toks.forEach(function (tk) { var last = out[out.length - 1]; if (tk.t === "code" && last && last.t === "code") last.v += tk.v; else out.push({ t: tk.t, v: tk.v }); });
    return out;
  }
  function cssMinify(t) {
    return cssTokens(t).filter(function (x) { return x.t !== "comment"; }).map(function (tk) {
      if (tk.t === "string") return tk.v;
      return tk.v.replace(/\s+/g, " ").replace(/\s*([{}:;,>~+])\s*/g, "$1").replace(/;}/g, "}");
    }).join("").trim();
  }
  function cssFormat(t) {
    var min = cssTokens(t).filter(function (x) { return x.t !== "comment"; });
    // Work on a protected stream: replace strings with placeholders.
    var strings = [], stream = "";
    min.forEach(function (tk) { if (tk.t === "string") { stream += "\u0001" + strings.length + "\u0002"; strings.push(tk.v); } else stream += tk.v; });
    stream = stream.replace(/\s+/g, " ");
    var out = [], depth = 0, cur = "";
    function flushLine() { if (cur.trim()) { out.push("  ".repeat(depth) + cur.trim()); cur = ""; } }
    for (var i = 0; i < stream.length; i++) {
      var c = stream[i];
      if (c === "{") { cur += " {"; flushLine(); depth++; }
      else if (c === "}") { flushLine(); depth = Math.max(0, depth - 1); cur = "}"; flushLine(); }
      else if (c === ";") { cur += ";"; flushLine(); }
      else cur += c;
    }
    flushLine();
    return out.join("\n").replace(/\u0001(\d+)\u0002/g, function (m, n) { return strings[Number(n)]; });
  }
  cssMinify.format = cssFormat; cssMinify.minify = cssMinify;
  TK.register("css-minifier-formatter", function (root) {
    textAct2(root, "a { color: red; }", [
      { label: "Minify CSS", run: cssMinify }, { label: "Format CSS", run: cssFormat }]);
  }, cssMinify);

  /* ───────── HTML minify ───────── */
  var RAW_TAGS = { pre: 1, textarea: 1, script: 1, style: 1 };
  function minifyTag(tag) {
    // Collapse whitespace inside a tag, never inside quoted attribute values.
    var out = "", q = null;
    for (var i = 0; i < tag.length; i++) {
      var c = tag[i];
      if (q) { out += c; if (c === q) q = null; continue; }
      if (c === '"' || c === "'") { q = c; out += c; continue; }
      if (/\s/.test(c)) { if (!/\s$/.test(out) && out[out.length - 1] !== "<") out += " "; continue; }
      out += c;
    }
    return out.replace(/\s+>$/, ">").replace(/\s+\/>$/, "/>");
  }
  function htmlMinify(t) {
    var s = String(t), out = "", i = 0;
    while (i < s.length) {
      if (s.substr(i, 4) === "<!--") { var ec = s.indexOf("-->", i); i = ec < 0 ? s.length : ec + 3; continue; }
      if (s[i] === "<") {
        var gt = s.indexOf(">", i); if (gt < 0) { out += s.slice(i); break; }
        var tag = s.slice(i, gt + 1);
        var m = tag.match(/^<\s*([a-zA-Z0-9-]+)/);
        out += minifyTag(tag);
        i = gt + 1;
        if (m && RAW_TAGS[m[1].toLowerCase()] && !/\/>$/.test(tag)) {
          var close = s.toLowerCase().indexOf("</" + m[1].toLowerCase(), i);
          if (close < 0) close = s.length;
          out += s.slice(i, close); // raw content verbatim
          i = close;
        }
        continue;
      }
      var lt = s.indexOf("<", i); if (lt < 0) lt = s.length;
      out += s.slice(i, lt).replace(/\s+/g, " ");
      i = lt;
    }
    return out.replace(/> </g, "><").trim();
  }
  TK.register("html-minifier", function (root) { textAct2(root, "<p> Hello </p>", [{ label: "Minify HTML", run: htmlMinify }]); }, htmlMinify);

  /* ───────── XML ───────── */
  function xmlEscText(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function xmlEscAttr(s) { return xmlEscText(s).replace(/"/g, "&quot;"); }
  function xmlAttrs(node) {
    var out = "";
    for (var i = 0; i < node.attributes.length; i++) { var a = node.attributes[i]; out += " " + a.name + '="' + xmlEscAttr(a.value) + '"'; }
    return out;
  }
  function xmlSerialiseInline(node) {
    if (node.nodeType === 3) return xmlEscText(node.nodeValue);
    if (node.nodeType === 4) return "<![CDATA[" + node.nodeValue + "]]>";
    if (node.nodeType === 8) return "<!--" + node.nodeValue + "-->";
    if (node.nodeType !== 1) return "";
    var kids = Array.prototype.slice.call(node.childNodes);
    if (!kids.length) return "<" + node.tagName + xmlAttrs(node) + "/>";
    return "<" + node.tagName + xmlAttrs(node) + ">" + kids.map(xmlSerialiseInline).join("") + "</" + node.tagName + ">";
  }
  function xmlSerialiseBlock(node, depth) {
    var pad = "  ".repeat(depth);
    var kids = Array.prototype.slice.call(node.childNodes);
    var elementKids = kids.filter(function (k) { return k.nodeType === 1; });
    var hasText = kids.some(function (k) { return (k.nodeType === 3 || k.nodeType === 4) && String(k.nodeValue).trim() !== ""; });
    if (!kids.length) return pad + "<" + node.tagName + xmlAttrs(node) + "/>";
    if (!elementKids.length || hasText) return pad + xmlSerialiseInline(node); // text / CDATA / mixed content: never reflowed
    var lines = [pad + "<" + node.tagName + xmlAttrs(node) + ">"];
    elementKids.forEach(function (k) { lines.push(xmlSerialiseBlock(k, depth + 1)); });
    kids.forEach(function (k) { if (k.nodeType === 8) lines.push("  ".repeat(depth + 1) + "<!--" + k.nodeValue + "-->"); });
    lines.push(pad + "</" + node.tagName + ">");
    return lines.join("\n");
  }
  function xmlFormat(t) {
    var doc = new DOMParser().parseFromString(t, "text/xml");
    if (doc.querySelector("parsererror")) throw new Error("That XML is not well-formed.");
    return xmlSerialiseBlock(doc.documentElement, 0);
  }
  function xmlValidate(t) {
    var doc = new DOMParser().parseFromString(t, "text/xml");
    var err = doc.querySelector("parsererror");
    if (err) throw new Error("Invalid XML: " + err.textContent.split("\n")[0]);
    return { out: t, note: "✓ Well-formed XML. Root element: <" + doc.documentElement.tagName + ">" };
  }
  xmlFormat.validate = xmlValidate;
  TK.register("xml-formatter", function (root) {
    textAct2(root, "<root><item>1</item></root>", [
      { label: "Format XML", run: xmlFormat }, { label: "Validate only", run: xmlValidate }]);
  }, xmlFormat);

  /* ───────── JSON → TypeScript ───────── */
  function jsonToTs(t) {
    var data = JSON.parse(t);
    var sample = Array.isArray(data) ? data[0] : data;
    if (!sample || typeof sample !== "object" || Array.isArray(sample)) throw new Error("Expected a JSON object or array of objects.");
    var ifaces = [], seenNames = {};
    function cap(s) { return s.replace(/[^A-Za-z0-9]+(.)/g, function (m, c) { return c.toUpperCase(); }).replace(/^[^A-Za-z]+/, "").replace(/^./, function (c) { return c.toUpperCase(); }) || "Value"; }
    function nameFor(base) { var n = base, k = 2; while (seenNames[n]) { n = base + (k++); } seenNames[n] = 1; return n; }
    function typeOf(v, keyHint) {
      if (v === null) return "null";
      if (Array.isArray(v)) {
        if (!v.length) return "unknown[]";
        var types = [];
        v.forEach(function (el) { var ty = typeOf(el, keyHint); if (types.indexOf(ty) < 0) types.push(ty); });
        var inner = types.length > 1 ? "(" + types.join(" | ") + ")" : types[0];
        return inner + "[]";
      }
      if (typeof v === "object") return buildIface(v, nameFor("Root" + cap(keyHint || "Object")));
      return typeof v === "number" ? "number" : typeof v;
    }
    function buildIface(obj, name) {
      var rec = { name: name, lines: [] };
      ifaces.push(rec);
      Object.keys(obj).forEach(function (k) { rec.lines.push("  " + (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)) + ": " + typeOf(obj[k], k) + ";"); });
      return name;
    }
    var rootName = buildIface(sample, "Root");
    // Root was pushed after its nested interfaces were created during field
    // typing of... no: buildIface pushes before typing fields, so order is
    // root-first for the top call except nested created inside — keep as is.
    return ifaces.map(function (r) { return "interface " + r.name + " {\n" + r.lines.join("\n") + "\n}"; }).join("\n\n");
  }
  TK.register("json-to-typescript", function (root) { textAct2(root, '{"name":"Asha","age":31}', [{ label: "Generate TypeScript interface", run: jsonToTs }]); }, jsonToTs);

  /* ───────── JSON Schema ───────── */
  function schemaOf(v) {
    if (v === null) return { type: "null" };
    if (Array.isArray(v)) {
      if (!v.length) return { type: "array", items: {} };
      var parts = [], keys = [];
      v.forEach(function (el) { var sc = schemaOf(el); var key = JSON.stringify(sc); if (keys.indexOf(key) < 0) { keys.push(key); parts.push(sc); } });
      return { type: "array", items: parts.length === 1 ? parts[0] : { anyOf: parts } };
    }
    if (typeof v === "object") {
      var props = {}; Object.keys(v).forEach(function (k) { props[k] = schemaOf(v[k]); });
      return { type: "object", properties: props, required: Object.keys(v) };
    }
    if (typeof v === "number") return { type: Number.isInteger(v) ? "integer" : "number" };
    if (typeof v === "string") {
      var f = null;
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) f = "email";
      else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) f = "date-time";
      else if (/^\d{4}-\d{2}-\d{2}$/.test(v)) f = "date";
      else if (/^https?:\/\//.test(v)) f = "uri";
      else if (/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(v)) f = "uuid";
      return f ? { type: "string", format: f } : { type: "string" };
    }
    return { type: typeof v };
  }
  function jsonSchema(t) { return JSON.stringify(schemaOf(JSON.parse(t)), null, 2); }
  TK.register("json-schema-generator", function (root) { textAct2(root, '{"name":"Asha","age":31}', [{ label: "Infer JSON Schema", run: jsonSchema }]); }, jsonSchema);

  /* ───────── JSON escape / flatten ───────── */
  function jsonUnescape(t) {
    var s = String(t).trim();
    try { var v = JSON.parse(s); if (typeof v === "string") return v; } catch (e) { /* fall through */ }
    // Treat the input as raw string content: escape it properly, then parse.
    var escaped = s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t");
    return JSON.parse('"' + escaped + '"');
  }
  var jsonEscapeFn = function (t) { return JSON.stringify(t); };
  jsonEscapeFn.unescape = jsonUnescape;
  TK.register("json-escape", function (root) {
    textAct2(root, "", [
      { label: "Escape → JSON string", run: jsonEscapeFn },
      { label: "Unescape ← JSON string", run: jsonUnescape }]);
  }, jsonEscapeFn);

  function flattenInto(v, prefix, out) {
    if (v && typeof v === "object") {
      var keys = Object.keys(v);
      if (!keys.length) { if (prefix) out[prefix] = v; return out; }
      keys.forEach(function (k) {
        var safe = String(k).replace(/\\/g, "\\\\").replace(/\./g, "\\.");
        flattenInto(v[k], prefix ? prefix + "." + safe : safe, out);
      });
      return out;
    }
    if (prefix in out) throw new Error("Flattening would overwrite the key '" + prefix + "' — two different values map to it.");
    out[prefix] = v; return out;
  }
  function flattenJson(v) { return flattenInto(v, "", {}); }
  function unflattenJson(o) {
    var out = {};
    Object.keys(o).forEach(function (path) {
      var parts = [], cur = "";
      for (var i = 0; i < path.length; i++) { if (path[i] === "\\" && i + 1 < path.length) { cur += path[++i]; } else if (path[i] === ".") { parts.push(cur); cur = ""; } else cur += path[i]; }
      parts.push(cur);
      var node = out;
      parts.forEach(function (p, idx) { if (idx === parts.length - 1) node[p] = o[path]; else { node[p] = node[p] || {}; node = node[p]; } });
    });
    return out;
  }
  flattenJson.unflatten = unflattenJson;
  TK.register("json-flatten", function (root) {
    textAct2(root, '{"a":{"b":1}}', [
      { label: "Flatten", run: function (t) { return JSON.stringify(flattenJson(JSON.parse(t)), null, 2); } },
      { label: "Unflatten", run: function (t) { return JSON.stringify(unflattenJson(JSON.parse(t)), null, 2); } }]);
  }, flattenJson);

  /* ───────── Base32 / ASCII ───────── */
  function base32Fn(t, decode) {
    var A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    if (!decode) {
      var bytes = new TextEncoder().encode(t), out = "", bits = 0, val = 0;
      bytes.forEach(function (b) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += A[(val >>> (bits - 5)) & 31]; bits -= 5; } });
      if (bits > 0) out += A[(val << (5 - bits)) & 31];
      while (out.length % 8) out += "=";
      return out;
    }
    var clean = String(t).toUpperCase().replace(/\s/g, "").replace(/=+$/, "");
    for (var i = 0; i < clean.length; i++) if (A.indexOf(clean[i]) < 0) throw new Error("Invalid Base32 character '" + clean[i] + "' at position " + (i + 1) + " — the alphabet is A–Z and 2–7.");
    if ([1, 3, 6].indexOf(clean.length % 8) >= 0) throw new Error("Invalid Base32 length — a length of " + clean.length + " characters cannot occur in valid Base32.");
    var bits2 = 0, val2 = 0, outB = [];
    for (var j = 0; j < clean.length; j++) { val2 = (val2 << 5) | A.indexOf(clean[j]); bits2 += 5; if (bits2 >= 8) { outB.push((val2 >>> (bits2 - 8)) & 255); bits2 -= 8; } }
    return new TextDecoder().decode(new Uint8Array(outB));
  }
  TK.register("base32-tool", function (root) {
    textAct2(root, "", [
      { label: "Encode → Base32", run: function (t) { return base32Fn(t, false); } },
      { label: "Decode ← Base32", run: function (t) { return base32Fn(t, true); } }]);
  }, base32Fn);

  function asciiCodes(t, decode) {
    if (!decode) return Array.from(t).map(function (c) { return c.codePointAt(0); }).join(" ");
    return String(t).trim().split(/\s+/).filter(Boolean).map(function (tok) {
      if (!/^\d+$/.test(tok)) throw new Error("'" + tok + "' is not a valid code point number.");
      var n = Number(tok);
      if (n > 0x10FFFF) throw new Error("Code point " + tok + " is out of range (max 1114111).");
      return String.fromCodePoint(n);
    }).join("");
  }
  TK.register("ascii-code-converter", function (root) {
    textAct2(root, "Hi or 72 105", [
      { label: "Text → code points", run: function (t) { return asciiCodes(t, false); } },
      { label: "Code points → Text", run: function (t) { return asciiCodes(t, true); } }]);
  }, asciiCodes);

  /* ───────── YAML ⇄ JSON ───────── */
  function yamlNeedsQuote(s) {
    if (s === "") return true;
    if (/^(true|false|yes|no|on|off|null|~)$/i.test(s)) return true;
    if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(s)) return true;
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return true;
    if (/^\s|\s$/.test(s)) return true;
    if (/[:#\n\t]/.test(s) || /^[-?:,[\]{}#&*!|>'"%@`]/.test(s)) return true;
    return false;
  }
  function yamlScalarOut(v) {
    if (v === null) return "null";
    if (typeof v === "number" || typeof v === "boolean") return String(v);
    var s = String(v);
    return yamlNeedsQuote(s) ? JSON.stringify(s) : s;
  }
  function yamlStringify(v, indent) {
    indent = indent || 0; var pad = "  ".repeat(indent);
    if (Array.isArray(v)) {
      if (!v.length) return "[]";
      return v.map(function (item) {
        if (item && typeof item === "object") {
          var inner = yamlStringify(item, indent + 1);
          return pad + "- " + inner.trimStart();
        }
        return pad + "- " + yamlScalarOut(item);
      }).join("\n");
    }
    if (v && typeof v === "object") {
      var keys = Object.keys(v);
      if (!keys.length) return "{}";
      return keys.map(function (k) {
        var val = v[k];
        var keyOut = yamlNeedsQuote(k) ? JSON.stringify(k) : k;
        if (val && typeof val === "object" && Object.keys(val).length) return pad + keyOut + ":\n" + yamlStringify(val, indent + 1);
        if (val && typeof val === "object") return pad + keyOut + ": " + (Array.isArray(val) ? "[]" : "{}");
        return pad + keyOut + ": " + yamlScalarOut(val);
      }).join("\n");
    }
    return yamlScalarOut(v);
  }
  function yamlParseScalar(val) {
    if (val === "null" || val === "~") return null;
    if (val === "true" || val === "false") return val === "true";
    if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(val)) return Number(val);
    if ((val[0] === '"' && val[val.length - 1] === '"')) { try { return JSON.parse(val); } catch (e) { return val.slice(1, -1); } }
    if (val[0] === "'" && val[val.length - 1] === "'") return val.slice(1, -1).replace(/''/g, "'");
    return val;
  }
  function yamlParseSimple(t) {
    var root = {}, stack = [{ obj: root, indent: -1 }];
    String(t).split("\n").forEach(function (line) {
      if (!line.trim() || line.trim().indexOf("#") === 0) return;
      var indent = line.length - line.trimStart().length;
      var m = line.trim().match(/^([^:]+):\s*(.*)$/);
      if (!m) throw new Error("Only simple mapping-style YAML is supported (key: value lines).");
      while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
      var parent = stack[stack.length - 1].obj, key = m[1].trim(), val = m[2].trim();
      if ((key[0] === '"' && key[key.length - 1] === '"')) { try { key = JSON.parse(key); } catch (e) {} }
      if (val === "") { var child = {}; parent[key] = child; stack.push({ obj: child, indent: indent }); }
      else parent[key] = yamlParseScalar(val);
    });
    return root;
  }
  yamlStringify.parse = yamlParseSimple;
  TK.register("yaml-json-converter", function (root) {
    textAct2(root, "name: Asha\nage: 31", [
      { label: "YAML → JSON", run: function (t) { return JSON.stringify(yamlParseSimple(t), null, 2); } },
      { label: "JSON → YAML", run: function (t) { return yamlStringify(JSON.parse(t)); } }]);
  }, yamlStringify);

  /* ───────── Cron ───────── */
  var CRON_FIELDS = [
    { name: "minute", min: 0, max: 59 },
    { name: "hour", min: 0, max: 23 },
    { name: "day of month", min: 1, max: 31 },
    { name: "month", min: 1, max: 12, names: { JAN:1, FEB:2, MAR:3, APR:4, MAY:5, JUN:6, JUL:7, AUG:8, SEP:9, OCT:10, NOV:11, DEC:12 } },
    { name: "day of week", min: 0, max: 7, names: { SUN:0, MON:1, TUE:2, WED:3, THU:4, FRI:5, SAT:6 } }
  ];
  function cronFieldValue(tok, field) {
    var up = String(tok).toUpperCase();
    if (field.names && up in field.names) return field.names[up];
    if (!/^\d+$/.test(tok)) throw new Error("Invalid " + field.name + " value '" + tok + "'" + (field.names ? " — use a number or one of " + Object.keys(field.names).join(", ") : "") + ".");
    var n = Number(tok);
    if (n < field.min || n > field.max) throw new Error("Invalid " + field.name + " value " + n + " — the range is " + field.min + "–" + field.max + ".");
    return n;
  }
  function cronParseField(text, field) {
    var values = {}, restricted = text !== "*";
    text.split(",").forEach(function (part) {
      var step = 1, rangePart = part;
      if (part.indexOf("/") >= 0) { var sp = part.split("/"); rangePart = sp[0]; if (!/^\d+$/.test(sp[1]) || Number(sp[1]) < 1) throw new Error("Invalid step in " + field.name + " field: '" + part + "'."); step = Number(sp[1]); }
      var lo, hi;
      if (rangePart === "*") { lo = field.min; hi = field.max; }
      else if (rangePart.indexOf("-") >= 0) { var ab = rangePart.split("-"); if (ab.length !== 2) throw new Error("Invalid range in " + field.name + " field: '" + part + "'."); lo = cronFieldValue(ab[0], field); hi = cronFieldValue(ab[1], field); if (hi < lo) throw new Error("Range " + part + " in the " + field.name + " field runs backwards."); }
      else { lo = cronFieldValue(rangePart, field); hi = part.indexOf("/") >= 0 ? field.max : lo; }
      for (var v = lo; v <= hi; v += step) values[field.name === "day of week" && v === 7 ? 0 : v] = 1;
    });
    return { values: values, restricted: restricted, sorted: Object.keys(values).map(Number).sort(function (a, b) { return a - b; }) };
  }
  function cronExplain(expr) {
    var parts = String(expr).trim().split(/\s+/);
    if (parts.length !== 5) throw new Error("A cron expression has 5 fields: minute hour day-of-month month day-of-week — got " + parts.length + ".");
    var parsed = parts.map(function (p, i) { return cronParseField(p, CRON_FIELDS[i]); });
    var desc = parts.map(function (p, i) {
      var f = CRON_FIELDS[i];
      if (p === "*") return "every " + f.name;
      if (/^\*\/\d+$/.test(p)) return "every " + p.slice(2) + " " + f.name + "s";
      return f.name + " = " + p + " (" + parsed[i].sorted.join(", ") + ")";
    });
    // Next runs: scan day by day (POSIX DOM/DOW OR-semantics), then the
    // sorted hour/minute sets within a matching day.
    var next = [], now = new Date(); now.setSeconds(0, 0);
    var start = new Date(now.getTime() + 60000);
    outer:
    for (var dOff = 0; dOff < 1462 && next.length < 5; dOff++) {
      var day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + dOff);
      if (!parsed[3].values[day.getMonth() + 1]) continue;
      var domOk = parsed[2].values[day.getDate()] === 1, dowOk = parsed[4].values[day.getDay()] === 1;
      var dayOk = (!parsed[2].restricted && !parsed[4].restricted) || (!parsed[2].restricted ? dowOk : !parsed[4].restricted ? domOk : (domOk || dowOk));
      if (!dayOk) continue;
      for (var hi = 0; hi < parsed[1].sorted.length; hi++) {
        for (var mi = 0; mi < parsed[0].sorted.length; mi++) {
          var cand = new Date(day.getFullYear(), day.getMonth(), day.getDate(), parsed[1].sorted[hi], parsed[0].sorted[mi]);
          if (cand >= start) { next.push(cand.toLocaleString()); if (next.length >= 5) break outer; }
        }
      }
    }
    if (!next.length) throw new Error("Couldn't compute next runs for this expression within 4 years — check the field values (for example, day 31 in a 30-day month combined with a weekday restriction).");
    return { summary: desc.join("; "), next: next };
  }
  TK.register("cron-explainer", function (root) {
    textAct2(root, "*/15 9-17 * * 1-5", [{ label: "Explain cron", run: function (t) {
      var r = cronExplain(t);
      return { out: r.summary + "\n\nNext runs:\n" + r.next.join("\n"), note: "" };
    } }]);
  }, cronExplain);

  /* ───────── chmod / semver / url tools ───────── */
  function chmodFn(mode) {
    mode = String(mode).trim();
    var map = { 0: "---", 1: "--x", 2: "-w-", 3: "-wx", 4: "r--", 5: "r-x", 6: "rw-", 7: "rwx" };
    if (/^[0-7]{4}$/.test(mode)) {
      var special = Number(mode[0]), rest = mode.slice(1);
      var sym = rest.split("").map(function (d) { return map[d]; });
      if (special & 4) sym[0] = sym[0].slice(0, 2) + (sym[0][2] === "x" ? "s" : "S");
      if (special & 2) sym[1] = sym[1].slice(0, 2) + (sym[1][2] === "x" ? "s" : "S");
      if (special & 1) sym[2] = sym[2].slice(0, 2) + (sym[2][2] === "x" ? "t" : "T");
      var names = []; if (special & 4) names.push("setuid"); if (special & 2) names.push("setgid"); if (special & 1) names.push("sticky");
      var joined = sym.join("");
      return { octal: mode, symbolic: joined, full: "-" + joined, special: names };
    }
    if (!/^[0-7]{3}$/.test(mode)) throw new Error("Enter a 3- or 4-digit octal mode like 755 or 4755 (setuid).");
    var sym3 = mode.split("").map(function (d) { return map[d]; }).join("");
    return { octal: mode, symbolic: sym3, full: "-" + sym3, special: [] };
  }
  chmodFn.fromSymbolic = function (sym) {
    var s = String(sym).trim().replace(/^-/, "");
    if (!/^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(s)) throw new Error("Symbolic mode must look like rwxr-xr-x (9 characters, with s/S/t/T allowed in the execute positions).");
    var special = 0, digits = "";
    for (var g = 0; g < 3; g++) {
      var tri = s.slice(g * 3, g * 3 + 3), d = 0;
      if (tri[0] === "r") d += 4; if (tri[1] === "w") d += 2;
      if (tri[2] === "x" || tri[2] === "s" || tri[2] === "t") d += 1;
      if (tri[2] === "s" || tri[2] === "S") special += g === 0 ? 4 : 2;
      if (tri[2] === "t" || tri[2] === "T") special += 1;
      digits += d;
    }
    return (special ? String(special) : "") + digits;
  };
  TK.register("chmod-calculator", function (root) {
    textAct2(root, "755", [
      { label: "Decode octal mode", run: function (t) { var r = chmodFn(t); return "Octal: " + r.octal + "\nSymbolic: " + r.symbolic + "\nAs ls -l: " + r.full + (r.special && r.special.length ? "\nSpecial bits: " + r.special.join(", ") : "") + "\n(owner / group / others)"; } },
      { label: "Symbolic → octal", run: function (t) { return chmodFn.fromSymbolic(t); } }]);
  }, chmodFn);

  function semverParse(v) {
    var m = String(v).trim().replace(/^v/, "").match(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/);
    if (!m) throw new Error("Not a valid semantic version — expected X.Y.Z with no leading zeros (01.2.3 is invalid), optional -prerelease and +build.");
    return { major: +m[1], minor: +m[2], patch: +m[3], prerelease: m[4] || null, build: m[5] || null };
  }
  function semverCompare(a, b) {
    var x = typeof a === "string" ? semverParse(a) : a, y = typeof b === "string" ? semverParse(b) : b;
    var keys = ["major", "minor", "patch"];
    for (var i = 0; i < 3; i++) if (x[keys[i]] !== y[keys[i]]) return x[keys[i]] < y[keys[i]] ? -1 : 1;
    if (!x.prerelease && !y.prerelease) return 0;
    if (!x.prerelease) return 1; if (!y.prerelease) return -1;
    var xp = x.prerelease.split("."), yp = y.prerelease.split(".");
    for (var j = 0; j < Math.max(xp.length, yp.length); j++) {
      if (xp[j] === undefined) return -1; if (yp[j] === undefined) return 1;
      var xn = /^\d+$/.test(xp[j]), yn = /^\d+$/.test(yp[j]);
      if (xn && yn) { if (+xp[j] !== +yp[j]) return +xp[j] < +yp[j] ? -1 : 1; }
      else if (xn !== yn) return xn ? -1 : 1;
      else if (xp[j] !== yp[j]) return xp[j] < yp[j] ? -1 : 1;
    }
    return 0;
  }
  semverParse.compare = semverCompare;
  semverParse.satisfies = function (version, range) {
    var v = semverParse(version);
    return String(range).trim().split(/\s+/).every(function (cond) {
      var m = cond.match(/^(\^|~|>=|<=|>|<|=)?(.+)$/); if (!m) return false;
      var op = m[1] || "=", target;
      try { target = semverParse(m[2]); } catch (e) { return false; }
      var cmp = semverCompare(v, target);
      if (op === "^") return cmp >= 0 && v.major === target.major && !(target.major === 0 && v.minor !== target.minor);
      if (op === "~") return cmp >= 0 && v.major === target.major && v.minor === target.minor;
      if (op === ">=") return cmp >= 0; if (op === "<=") return cmp <= 0;
      if (op === ">") return cmp > 0; if (op === "<") return cmp < 0;
      return cmp === 0;
    });
  };
  TK.register("semver-tool", function (root) {
    textAct2(root, "1.2.3", [
      { label: "Parse version", run: function (t) { return JSON.stringify(semverParse(t), null, 2); } },
      { label: "Bump major", run: function (t) { var r = semverParse(t); return (r.major + 1) + ".0.0"; } },
      { label: "Bump minor", run: function (t) { var r = semverParse(t); return r.major + "." + (r.minor + 1) + ".0"; } },
      { label: "Bump patch", run: function (t) { var r = semverParse(t); return r.major + "." + r.minor + "." + (r.patch + 1); } }]);
  }, semverParse);

  function urlParts(t) {
    var u = new URL(String(t).trim());
    var o = { protocol: u.protocol, host: u.host, hostname: u.hostname, port: u.port || "(default)", pathname: u.pathname, hash: u.hash || "(none)", search: u.search || "(none)", username: u.username || "(none)", password: u.password ? "(present — not shown)" : "(none)" };
    o.query = {};
    u.searchParams.forEach(function (v, k) {
      if (k in o.query) { if (Array.isArray(o.query[k])) o.query[k].push(v); else o.query[k] = [o.query[k], v]; }
      else o.query[k] = v;
    });
    return o;
  }
  TK.register("url-parser", function (root) { textAct2(root, "https://example.com:8080/path?a=1#top", [{ label: "Parse URL", run: function (t) { return JSON.stringify(urlParts(t), null, 2); } }]); }, urlParts);

  function cleanUrl(t) {
    var u = new URL(String(t).trim());
    var dropNames = { fbclid:1, gclid:1, dclid:1, msclkid:1, igshid:1, ttclid:1, twclid:1, srsltid:1, epik:1, _gl:1, gad_source:1, gbraid:1, wbraid:1, yclid:1, li_fat_id:1, spm:1, scm:1, ref_src:1 };
    var drop = [];
    Array.from(u.searchParams.keys()).forEach(function (k) { if (/^utm_/i.test(k) || /^mc_/i.test(k) || dropNames[k.toLowerCase()]) drop.push(k); });
    drop.forEach(function (k) { u.searchParams.delete(k); });
    return u.toString();
  }
  TK.register("url-cleaner", function (root) { textAct2(root, "https://example.com/?utm_source=x&id=7", [{ label: "Strip tracking parameters", run: cleanUrl }]); }, cleanUrl);

  function parseQueryStr(t) {
    var s = String(t).trim(); if (s.indexOf("?") >= 0) s = s.split("?")[1];
    if (s.indexOf("#") >= 0) s = s.split("#")[0];
    var p = new URLSearchParams(s), out = [];
    p.forEach(function (v, k) { out.push(k + " = " + v); });
    return out.join("\n");
  }
  parseQueryStr.build = function (t) {
    var p = new URLSearchParams();
    String(t).split("\n").forEach(function (l) { var i = l.indexOf("="); if (i > 0) p.append(l.slice(0, i).trim(), l.slice(i + 1).trim()); });
    return "?" + p.toString();
  };
  TK.register("query-string-tools", function (root) {
    textAct2(root, "?name=Asha&city=Pune", [
      { label: "Parse query string", run: parseQueryStr },
      { label: "Build from lines (key=value)", run: parseQueryStr.build }]);
  }, parseQueryStr);

  /* ───────── git branch / gitignore ───────── */
  function branchSlug(text, type) {
    var s = String(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50).replace(/-+$/, "");
    if (!s) throw new Error("Nothing usable left after slugifying — add some letters or digits.");
    return (type || "feature") + "/" + s;
  }
  TK.register("git-branch-generator", function (root) {
    var ctl = TK.el('<div class="btn-row"><label class="fld"><span>Branch type</span><select class="bt"><option>feature</option><option>fix</option><option>hotfix</option><option>release</option><option>chore</option></select></label><label class="fld grow"><span>Ticket (optional, e.g. PROJ-123)</span><input class="tk" placeholder="PROJ-123"></label></div>');
    root.appendChild(ctl);
    TK.textTool(root, { placeholder: "Fix Login Redirect Loop!", actions: [{ label: "Make branch name", run: function (t) {
      var type = ctl.querySelector(".bt").value, ticket = ctl.querySelector(".tk").value.trim();
      var slug = branchSlug(t, type);
      return ticket ? type + "/" + ticket.toLowerCase() + "-" + slug.slice(type.length + 1) : slug;
    } }] });
  }, branchSlug);

  var GITIGNORE_TEMPLATES = {
    "Node": "node_modules/\nnpm-debug.log*\nyarn-error.log*\ndist/\n.env\ncoverage/\n",
    "Python": "__pycache__/\n*.py[cod]\n.venv/\nvenv/\n.env\n.pytest_cache/\n*.egg-info/\n",
    "Java": "target/\n*.class\n.gradle/\nbuild/\n*.jar\n*.war\n",
    "Maven": "target/\npom.xml.tag\npom.xml.releaseBackup\n",
    "Go": "bin/\n*.exe\n*.test\n*.out\n# vendor/ is usually committed in module mode\n",
    "Rust": "target/\n# Cargo.lock: commit it for applications; uncomment the next line only for libraries\n# Cargo.lock\n",
    "C": "*.o\n*.obj\n*.a\n*.so\n*.exe\n",
    "C++": "*.o\n*.obj\n*.a\n*.so\n*.exe\nCMakeCache.txt\nCMakeFiles/\n",
    "C# / .NET": "bin/\nobj/\n*.user\n.vs/\nTestResults/\n",
    "PHP": "vendor/\n.env\n*.log\n.phpunit.result.cache\n",
    "Ruby / Rails": "*.gem\n.bundle/\nlog/\ntmp/\ndb/*.sqlite3\n.env\n",
    "Android": "*.apk\n*.aab\n.gradle/\nbuild/\nlocal.properties\n*.keystore\n",
    "Swift / iOS": "build/\nDerivedData/\n*.xcuserstate\nPods/\n.swiftpm/\n",
    "Flutter / Dart": ".dart_tool/\n.packages\nbuild/\n.pub-cache/\n",
    "Terraform": "*.tfstate\n*.tfstate.*\n.terraform/\n*.tfvars\n!example.tfvars\n",
    "Docker": "# (docker itself reads .dockerignore, not .gitignore)\n*.log\n",
    "macOS": ".DS_Store\n.AppleDouble\n.LSOverride\n",
    "Windows": "Thumbs.db\nDesktop.ini\n$RECYCLE.BIN/\n",
    "Linux": "*~\n.directory\n.Trash-*\n",
    "VS Code": ".vscode/*\n!.vscode/extensions.json\n!.vscode/settings.json\n",
    "JetBrains": ".idea/\n*.iml\nout/\n",
    "Eclipse": ".classpath\n.project\n.settings/\nbin/\n",
    "Vim": "*.swp\n*.swo\n*~\n",
    "Emacs": "*~\n\\#*\\#\n/.emacs.desktop\n"
  };
  function gitignoreBuild(names, custom) {
    var list = Array.isArray(names) ? names : String(names || "").split(/[\n,]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    var parts = list.map(function (n) {
      if (!GITIGNORE_TEMPLATES[n]) throw new Error("Unknown template '" + n + "' — choose from: " + Object.keys(GITIGNORE_TEMPLATES).join(", "));
      return "# " + n + "\n" + GITIGNORE_TEMPLATES[n];
    });
    if (custom && String(custom).trim()) parts.push("# Custom\n" + String(custom).trim() + "\n");
    return parts.join("\n");
  }
  gitignoreBuild.templates = GITIGNORE_TEMPLATES;
  TK.register("gitignore-generator", function (root) {
    var wrap = TK.el('<div><div class="btn-row">' + Object.keys(GITIGNORE_TEMPLATES).map(function (k) { return '<label class="chk"><input type="checkbox" value="' + TK.esc(k) + '"> ' + TK.esc(k) + "</label>"; }).join("") + '</div><label class="fld"><span>Custom lines (optional, added at the end)</span><textarea class="cust" rows="2" placeholder="my-secrets.txt"></textarea></label><div class="btn-row"><button type="button" class="btn primary go">Generate .gitignore</button></div><label class="fld"><span>.gitignore</span><textarea class="out" rows="12" readonly></textarea></label><p class="note">Templates adapted in structure from GitHub\u2019s gitignore collection (CC0). Rust note: Cargo.lock should be committed for applications — it is commented out, not ignored.</p></div>');
    root.appendChild(wrap);
    wrap.querySelector(".go").addEventListener("click", function () {
      var names = []; wrap.querySelectorAll("input:checked").forEach(function (cb) { names.push(cb.value); });
      try { wrap.querySelector(".out").value = names.length ? gitignoreBuild(names, wrap.querySelector(".cust").value) : "# Select at least one template above."; }
      catch (e) { wrap.querySelector(".out").value = "⚠ " + e.message; }
    });
  }, gitignoreBuild);

  /* ───────── HTTP status reference (full IANA set) ───────── */
  var HTTP_STATUS = [
    [100,"Continue","The server received the headers; send the body."],[101,"Switching Protocols","The server agreed to switch protocols (e.g. to WebSocket)."],[102,"Processing","WebDAV: the request is still being processed."],[103,"Early Hints","Preliminary headers (e.g. preload links) before the final response."],
    [200,"OK","The request succeeded."],[201,"Created","A new resource was created — the usual POST success."],[202,"Accepted","Accepted for later processing, not finished yet."],[203,"Non-Authoritative Information","A proxy modified the response on the way."],[204,"No Content","Success, and there is no body to return."],[205,"Reset Content","Reload the document view / clear the form."],[206,"Partial Content","The response to a Range request — one slice of the resource."],[207,"Multi-Status","WebDAV: several statuses for several resources."],[208,"Already Reported","WebDAV: members already listed earlier in the response."],[226,"IM Used","The response is the result of instance manipulations (Delta encoding)."],
    [300,"Multiple Choices","Several representations exist; pick one (rarely automatic)."],[301,"Moved Permanently","Use the new URL forever — update links and bookmarks."],[302,"Found","Temporary redirect; keep using the original URL later."],[303,"See Other","Redirect to another URL with a GET — the classic post-form redirect."],[304,"Not Modified","Your cached copy is still fresh; nothing was sent."],[307,"Temporary Redirect","Temporary redirect that keeps the method and body (unlike 302 in practice)."],[308,"Permanent Redirect","Permanent redirect that keeps the method and body (unlike 301 in practice)."],
    [400,"Bad Request","The server could not parse the request."],[401,"Unauthorized","Sign-in required (or the credentials were rejected)."],[402,"Payment Required","Reserved/experimental — some APIs use it for billing walls."],[403,"Forbidden","Signed in (or not) but not allowed to do this."],[404,"Not Found","No such resource at this URL."],[405,"Method Not Allowed","The URL exists but not for this method — see the Allow header."],[406,"Not Acceptable","No representation matches the Accept headers."],[407,"Proxy Authentication Required","Authenticate with the proxy first."],[408,"Request Timeout","The client took too long to send the request."],[409,"Conflict","A state clash — duplicate create, edit conflict, version mismatch."],[410,"Gone","Deliberately and permanently removed (stronger than 404)."],[411,"Length Required","A Content-Length header is required."],[412,"Precondition Failed","An If-Match / If-Unmodified-Since condition failed."],[413,"Content Too Large","The request body is bigger than the server accepts."],[414,"URI Too Long","The URL is longer than the server will parse."],[415,"Unsupported Media Type","The body format (Content-Type) is not supported."],[416,"Range Not Satisfiable","The requested byte range is outside the resource."],[417,"Expectation Failed","The server cannot meet the Expect header."],[418,"I'm a Teapot","April-fools RFC status — some APIs use it as a playful refusal."],[421,"Misdirected Request","The server is not set up to answer for this host."],[422,"Unprocessable Content","Well-formed request, failed validation — the usual form-errors status."],[423,"Locked","WebDAV: the resource is locked."],[424,"Failed Dependency","WebDAV: an earlier request in the batch failed."],[425,"Too Early","The server refuses to process a possibly-replayed early-data request."],[426,"Upgrade Required","Switch protocols (e.g. to TLS or HTTP/2) and retry."],[428,"Precondition Required","The server demands conditional requests to prevent lost updates."],[429,"Too Many Requests","Rate limited — slow down; check Retry-After."],[431,"Request Header Fields Too Large","Headers (often cookies) are too big for the server."],[451,"Unavailable For Legal Reasons","Blocked for legal reasons — named after Fahrenheit 451."],
    [500,"Internal Server Error","The server crashed on this request — a bug, not your input."],[501,"Not Implemented","The server does not support the functionality (e.g. the method)."],[502,"Bad Gateway","A proxy got an invalid response from the upstream server."],[503,"Service Unavailable","Down, overloaded or in maintenance — often temporary, check Retry-After."],[504,"Gateway Timeout","A proxy's upstream took too long to answer."],[505,"HTTP Version Not Supported","The request's HTTP version is not supported."],[506,"Variant Also Negotiates","A content-negotiation configuration error."],[507,"Insufficient Storage","WebDAV: no room to complete the request."],[508,"Loop Detected","WebDAV: an infinite loop in the request."],[510,"Not Extended","Further extensions are required to fulfil the request."],[511,"Network Authentication Required","A captive portal wants sign-in before network access."]
  ];
  var statusLogic = { codes: HTTP_STATUS, find: function (q) { var n = String(q || "").toLowerCase(); return HTTP_STATUS.filter(function (c) { return !n || String(c[0]).indexOf(n) >= 0 || (c[1] + " " + c[2]).toLowerCase().indexOf(n) >= 0; }); } };
  TK.register("http-status-reference", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Search by code or word</span><input class="q" placeholder="e.g. 308, 418 or redirect"></label><div class="stat-grid out"></div><p class="note">' + HTTP_STATUS.length + ' codes — the full IANA registry, grouped 1xx information, 2xx success, 3xx redirect, 4xx client error, 5xx server error.</p></div>');
    root.appendChild(wrap);
    var q = wrap.querySelector(".q"), out = wrap.querySelector(".out");
    function render() {
      var rows = statusLogic.find(q.value.trim());
      out.innerHTML = rows.map(function (c) { return '<div class="stat"><strong>' + c[0] + " " + TK.esc(c[1]) + "</strong><span>" + TK.esc(c[2]) + "</span></div>"; }).join("") || '<div class="stat"><strong>—</strong><span>No match</span></div>';
    }
    q.addEventListener("input", render); render();
  }, statusLogic);

  /* ───────── MIME types (expanded) ───────── */
  var MIME_TYPES = { html:"text/html", htm:"text/html", css:"text/css", js:"text/javascript", mjs:"text/javascript", json:"application/json", map:"application/json", png:"image/png", jpg:"image/jpeg", jpeg:"image/jpeg", jpe:"image/jpeg", gif:"image/gif", svg:"image/svg+xml", webp:"image/webp", avif:"image/avif", ico:"image/x-icon", cur:"image/x-icon", bmp:"image/bmp", tif:"image/tiff", tiff:"image/tiff", heic:"image/heic", heif:"image/heif", jxl:"image/jxl", pdf:"application/pdf", zip:"application/zip", gz:"application/gzip", bz2:"application/x-bzip2", xz:"application/x-xz", "7z":"application/x-7z-compressed", rar:"application/vnd.rar", tar:"application/x-tar", mp3:"audio/mpeg", wav:"audio/wav", oga:"audio/ogg", ogg:"audio/ogg", opus:"audio/opus", flac:"audio/flac", aac:"audio/aac", m4a:"audio/mp4", mp4:"video/mp4", m4v:"video/mp4", webm:"video/webm", ogv:"video/ogg", mov:"video/quicktime", avi:"video/x-msvideo", mkv:"video/x-matroska", txt:"text/plain", text:"text/plain", csv:"text/csv", tsv:"text/tab-separated-values", md:"text/markdown", xml:"application/xml", xhtml:"application/xhtml+xml", wasm:"application/wasm", doc:"application/msword", docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document", xls:"application/vnd.ms-excel", xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ppt:"application/vnd.ms-powerpoint", pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation", odt:"application/vnd.oasis.opendocument.text", ods:"application/vnd.oasis.opendocument.spreadsheet", odp:"application/vnd.oasis.opendocument.presentation", rtf:"application/rtf", epub:"application/epub+zip", mobi:"application/x-mobipocket-ebook", woff:"font/woff", woff2:"font/woff2", ttf:"font/ttf", otf:"font/otf", eot:"application/vnd.ms-fontobject", apk:"application/vnd.android.package-archive", dmg:"application/x-apple-diskimage", iso:"application/x-iso9660-image", exe:"application/x-msdownload", msi:"application/x-msdownload", deb:"application/x-deb", rpm:"application/x-rpm", jar:"application/java-archive", py:"text/x-python", rb:"text/x-ruby", php:"application/x-httpd-php", java:"text/x-java-source", c:"text/x-c", h:"text/x-c", cpp:"text/x-c++src", cs:"text/x-csharp", go:"text/x-go", rs:"text/rust", ts:"text/typescript", tsx:"text/typescript", jsx:"text/jsx", sh:"application/x-sh", bash:"application/x-sh", ps1:"text/plain", bat:"text/plain", yml:"application/yaml", yaml:"application/yaml", toml:"application/toml", ini:"text/plain", env:"text/plain", sql:"application/sql", graphql:"application/graphql", proto:"text/plain", csv2:"text/csv", ics:"text/calendar", vcf:"text/vcard", srt:"application/x-subrip", vtt:"text/vtt", ass:"text/x-ssa", torrent:"application/x-bittorrent", bin:"application/octet-stream", dat:"application/octet-stream", dll:"application/x-msdownload", so:"application/x-sharedlib", dylib:"application/x-sharedlib", avif2:"image/avif", webmanifest:"application/manifest+json", lock:"text/plain", log:"text/plain", patch:"text/x-patch", diff:"text/x-patch", ipynb:"application/x-ipynb+json", parquet:"application/x-parquet", avro:"application/avro", msgpack:"application/msgpack", cbz:"application/x-cbz", cbr:"application/x-cbr", psd:"image/vnd.adobe.photoshop", ai:"application/pdf", eps:"application/postscript", ps:"application/postscript", tex:"application/x-tex", djvu:"image/vnd.djvu", mid:"audio/midi", midi:"audio/midi", kar:"audio/midi", weba:"audio/webm", "3gp":"video/3gpp", "3g2":"video/3gpp2", f4v:"video/x-f4v", rm:"application/vnd.rn-realmedia", swf:"application/x-shockwave-flash", atom:"application/atom+xml", rss:"application/rss+xml", xul:"application/vnd.mozilla.xul+xml", kmz:"application/vnd.google-earth.kmz", kml:"application/vnd.google-earth.kml+xml", gpx:"application/gpx+xml",ics2:"text/calendar" };
  delete MIME_TYPES.csv2; delete MIME_TYPES.avif2; delete MIME_TYPES.ics2;
  function mimeLookup(t) {
    var raw = String(t).trim().toLowerCase();
    if (!raw) throw new Error("Enter an extension, a file name, or a MIME type.");
    var k = raw;
    if (k.indexOf("/") >= 0) {
      var rev = Object.keys(MIME_TYPES).filter(function (e) { return MIME_TYPES[e] === k; });
      if (rev.length) return k + " → ." + rev.join(", .");
      throw new Error("That MIME type is not in the built-in table.");
    }
    if (k.indexOf(".") >= 0) k = k.slice(k.lastIndexOf(".") + 1); // a file name like photo.JPG works as-is
    k = k.replace(/^\./, "");
    if (MIME_TYPES[k]) return k + " → " + MIME_TYPES[k];
    throw new Error("Not in the built-in table (" + Object.keys(MIME_TYPES).length + " extensions) — try png, jpg, pdf, mp4, wasm, parquet…");
  }
  mimeLookup.types = MIME_TYPES;
  TK.register("mime-type-lookup", function (root) { textAct2(root, "photo.JPG", [{ label: "Look up MIME type", run: mimeLookup }]); }, mimeLookup);
})();
