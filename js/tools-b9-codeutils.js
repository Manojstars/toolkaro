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
    var grade = score >= 85 ? "Excellent" : score >= 70 ? "Good" : score >= 50 ? "Fair" : "Needs work";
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
