// ToolKaro Batch 15 — Readability Checker (formula-based, Top-100 gap #96),
// Font Converter TTF/OTF <-> WOFF (own SFNT/WOFF codec on vendored pako),
// Function Graph Plotter (own expression parser; the Desmos partial).
(function () {
  "use strict";

  function makeLogic(main, extra) {
    var fn = function () { return main.apply(null, arguments); };
    Object.keys(extra || {}).forEach(function (k) { fn[k] = extra[k]; });
    return fn;
  }
  function round1(n) { return Math.round((Number(n) + Number.EPSILON) * 10) / 10; }
  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }

  // ═══════════ 1. Readability Checker ═══════════
  function countSyllables(word) {
    var w = String(word || "").toLowerCase().replace(/[^a-z]/g, "");
    if (!w) return 0;
    if (w.length <= 3) return 1;
    var keepE = /[^aeiouy]le$/.test(w);
    if (w.charAt(w.length - 1) === "e" && !keepE) w = w.slice(0, -1);
    var groups = w.match(/[aeiouy]+/g);
    return Math.max(1, groups ? groups.length : 1);
  }
  function splitSentences(text) {
    var parts = String(text || "").replace(/\s+/g, " ").split(/[.!?]+/).map(function (s) { return s.trim(); }).filter(function (s) { return /[a-z0-9]/i.test(s); });
    return parts;
  }
  function analyzeText(text) {
    var src = String(text == null ? "" : text);
    var words = src.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || [];
    if (!words.length) throw new Error("Paste some text with words in it first.");
    var sentences = splitSentences(src);
    var S = Math.max(1, sentences.length);
    var W = words.length;
    var syllables = 0, complex = 0, chars = 0;
    words.forEach(function (w) {
      var sy = countSyllables(w);
      syllables += sy;
      if (sy >= 3) complex++;
      chars += w.replace(/[^A-Za-z]/g, "").length;
    });
    var wps = W / S, spw = syllables / W;
    // Judge H fix: grades are floored at 0 (a negative grade is meaningless —
    // it just means pre-school-easy) and Reading Ease is clamped to 0–100 for
    // display; the raw ease is kept alongside for transparency.
    function floorGrade(g) { return Math.max(0, round1(g)); }
    var grades = {
      fleschKincaid: floorGrade(0.39 * wps + 11.8 * spw - 15.59),
      gunningFog: floorGrade(0.4 * (wps + 100 * complex / W)),
      smog: floorGrade(1.043 * Math.sqrt(complex * 30 / S) + 3.1291),
      colemanLiau: floorGrade(0.0588 * (chars / W * 100) - 0.296 * (S / W * 100) - 15.8),
      ari: floorGrade(4.71 * (chars / W) + 0.5 * wps - 21.43)
    };
    var easeRaw = round1(206.835 - 1.015 * wps - 84.6 * spw);
    var easeClamped = Math.min(100, Math.max(0, easeRaw));
    var sorted = Object.keys(grades).map(function (k) { return grades[k]; }).sort(function (a, b) { return a - b; });
    var longSentences = sentences.map(function (s) { return { text: s, words: (s.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || []).length }; })
      .filter(function (s) { return s.words > 20; })
      .sort(function (a, b) { return b.words - a.words; }).slice(0, 10);
    return {
      words: W, sentences: S, characters: chars, syllables: syllables, complexWords: complex,
      avgWordsPerSentence: round1(wps), avgSyllablesPerWord: round2(spw),
      fleschReadingEase: easeClamped,
      fleschReadingEaseRaw: easeRaw,
      grades: grades,
      consensusGrade: Math.round(sorted[Math.floor(sorted.length / 2)]),
      readingTimeSec: Math.round(W / 200 * 60),
      speakingTimeSec: Math.round(W / 130 * 60),
      longSentences: longSentences
    };
  }
  function easeLabel(score) {
    if (score >= 90) return "Very easy — a confident 11-year-old can read it";
    if (score >= 80) return "Easy — conversational, most adults fine";
    if (score >= 70) return "Fairly easy — standard web writing";
    if (score >= 60) return "Plain English — most readers fine";
    if (score >= 50) return "Fairly difficult — senior-school level";
    if (score >= 30) return "Difficult — graduate level";
    return "Very confusing — specialist/academic prose";
  }

  TK.register("readability-checker", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Your text</span><textarea class="ta-in" rows="10" placeholder="Paste a paragraph or a whole page of writing…"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Check readability</button><span class="note stat"></span></div><div class="out"></div>' +
      '<p class="note">The formulas count words, sentences and syllables (syllables are estimated by a vowel-group rule, so unusual words can be off by one). Treat the grades as a compass, not a verdict — short choppy text can score "easy" and still read badly.</p></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out"), stat = wrap.querySelector(".stat");
    wrap.querySelector(".go").addEventListener("click", function () {
      try {
        var r = analyzeText(wrap.querySelector(".ta-in").value);
        stat.textContent = "";
        var rows = [
          ["Flesch Reading Ease", r.fleschReadingEase + " / 100 — " + easeLabel(r.fleschReadingEase)],
          ["Consensus grade (median of 5)", r.consensusGrade < 1 ? "Below grade 1" : "Grade " + r.consensusGrade],
          ["Flesch–Kincaid Grade", r.grades.fleschKincaid], ["Gunning Fog", r.grades.gunningFog],
          ["SMOG", r.grades.smog], ["Coleman–Liau", r.grades.colemanLiau], ["Automated Readability Index", r.grades.ari],
          ["Words / sentences", r.words + " / " + r.sentences + " (" + r.avgWordsPerSentence + " words per sentence)"],
          ["Syllables per word", r.avgSyllablesPerWord + " (" + r.complexWords + " complex words of 3+ syllables)"],
          ["Reading time", Math.floor(r.readingTimeSec / 60) + "m " + (r.readingTimeSec % 60) + "s at 200 wpm · speaking " + Math.floor(r.speakingTimeSec / 60) + "m " + (r.speakingTimeSec % 60) + "s"]
        ];
        out.innerHTML = '<div class="tbl-wrap"><table class="tbl">' + rows.map(function (row) { return "<tr><th>" + TK.esc(row[0]) + "</th><td>" + TK.esc(row[1]) + "</td></tr>"; }).join("") + "</table></div>" +
          (r.longSentences.length ? "<h3>Long sentences worth splitting (" + r.longSentences.length + ")</h3>" + r.longSentences.map(function (s) { return '<p class="note">' + s.words + " words — " + TK.esc(s.text) + ".</p>"; }).join("") : '<p class="note">No sentences over 20 words. Good.</p>');
      } catch (e) { stat.textContent = "⚠ " + e.message; out.innerHTML = ""; }
    });
  }, makeLogic(analyzeText, { analyzeText: analyzeText, countSyllables: countSyllables, easeLabel: easeLabel }));

  // ═══════════ 2. Font Converter (SFNT <-> WOFF) ═══════════
  function u16(b, o) { return (b[o] << 8) | b[o + 1]; }
  function u32(b, o) { return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; }
  function tag4(b, o) { return String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]); }
  function align4(n) { return (n + 3) & ~3; }
  function tableChecksum(data) {
    var sum = 0;
    for (var i = 0; i < data.length; i += 4) {
      var v = ((data[i] || 0) << 24) | ((data[i + 1] || 0) << 16) | ((data[i + 2] || 0) << 8) | (data[i + 3] || 0);
      sum = (sum + (v >>> 0)) >>> 0;
    }
    return sum >>> 0;
  }
  function parseNameTable(data) {
    var names = {};
    if (!data || data.length < 6) return names;
    var count = u16(data, 2), storage = u16(data, 4);
    for (var i = 0; i < count; i++) {
      var off = 6 + i * 12;
      if (off + 12 > data.length) break;
      var platform = u16(data, off), nameId = u16(data, off + 6), len = u16(data, off + 8), rel = u16(data, off + 10);
      var start = storage + rel;
      if (start + len > data.length) continue;
      var str = "";
      if (platform === 3 || platform === 0) { // UTF-16BE
        for (var j = 0; j + 1 < len; j += 2) str += String.fromCharCode((data[start + j] << 8) | data[start + j + 1]);
      } else {
        for (var k = 0; k < len; k++) str += String.fromCharCode(data[start + k]);
      }
      // Prefer Windows (platform 3) records; keep the first otherwise.
      if (names[nameId] == null || platform === 3) names[nameId] = str;
    }
    return names;
  }
  function parseSfnt(bytes) {
    var version = u32(bytes, 0), num = u16(bytes, 4), tables = [];
    for (var i = 0; i < num; i++) {
      var off = 12 + i * 16;
      tables.push({ tag: tag4(bytes, off), checkSum: u32(bytes, off + 4), offset: u32(bytes, off + 8), length: u32(bytes, off + 12) });
    }
    return { version: version, tables: tables };
  }
  function fontInfo(bytes) {
    if (!bytes || bytes.length < 12) throw new Error("That file is too small to be a font.");
    bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var sig = tag4(bytes, 0);
    if (sig === "wOFF") {
      var sfnt = woffToSfnt(bytes);
      var inner = fontInfo(sfnt);
      inner.format = "WOFF";
      inner.sizeBytes = bytes.length;
      return inner;
    }
    if (sig === "wOF2") throw new Error("WOFF2 fonts are not supported — WOFF2 needs a Brotli codec. Convert it to TTF first in a desktop font tool.");
    if (sig === "true" || sig === "typ1" || sig === "OTTO" || u32(bytes, 0) === 0x00010000) {
      var parsed = parseSfnt(bytes);
      var nameTable = null;
      parsed.tables.forEach(function (t) { if (t.tag === "name") nameTable = bytes.slice(t.offset, t.offset + t.length); });
      var names = nameTable ? parseNameTable(nameTable) : {};
      return {
        format: sig === "OTTO" ? "OTF (CFF)" : "TTF",
        flavor: sig,
        family: names[16] || names[1] || "",
        subfamily: names[2] || "",
        fullName: names[4] || "",
        version: names[5] || "",
        numTables: parsed.tables.length,
        tables: parsed.tables.map(function (t) { return t.tag; }),
        sizeBytes: bytes.length
      };
    }
    if (sig === "ttcf") throw new Error("TrueType Collections (.ttc) hold several fonts — split the collection first, then convert one font at a time.");
    throw new Error("Unrecognised font file — expected TTF, OTF or WOFF.");
  }
  function sfntToWoff(bytes) {
    if (!window.pako) throw new Error("The compression library (pako) failed to load.");
    bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var parsed = parseSfnt(bytes);
    var tables = parsed.tables.slice().sort(function (a, b) { return a.tag < b.tag ? -1 : 1; });
    var entries = [], totalSfnt = 12 + 16 * tables.length, woffDataLen = 0;
    tables.forEach(function (t) {
      var raw = bytes.slice(t.offset, t.offset + t.length);
      totalSfnt += align4(raw.length);
      var comp = window.pako.deflate(raw);
      var use = comp.length < raw.length ? comp : raw;
      entries.push({ tag: t.tag, checkSum: t.checkSum, raw: raw, data: use, compLength: use.length, origLength: raw.length });
      woffDataLen += align4(use.length);
    });
    var total = 44 + 20 * tables.length + woffDataLen;
    var out = new Uint8Array(total), dv = new DataView(out.buffer);
    function wtag(o, s) { for (var i = 0; i < 4; i++) dv.setUint8(o + i, s.charCodeAt(i)); }
    wtag(0, "wOFF");
    dv.setUint32(4, parsed.version);
    dv.setUint32(8, total);
    dv.setUint16(12, tables.length);
    dv.setUint16(14, 0);
    dv.setUint32(16, totalSfnt);
    dv.setUint16(20, 1); dv.setUint16(22, 0);
    dv.setUint32(24, 0); dv.setUint32(28, 0); dv.setUint32(32, 0); dv.setUint32(36, 0); dv.setUint32(40, 0);
    var offset = 44 + 20 * tables.length;
    entries.forEach(function (e, i) {
      var d = 44 + i * 20;
      wtag(d, e.tag);
      dv.setUint32(d + 4, offset);
      dv.setUint32(d + 8, e.compLength);
      dv.setUint32(d + 12, e.origLength);
      dv.setUint32(d + 16, e.checkSum);
      out.set(e.data, offset);
      offset += align4(e.compLength);
    });
    return out;
  }
  function woffToSfnt(bytes) {
    if (!window.pako) throw new Error("The compression library (pako) failed to load.");
    bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (tag4(bytes, 0) !== "wOFF") throw new Error("Not a WOFF file.");
    var flavor = u32(bytes, 4), num = u16(bytes, 12), tables = [];
    for (var i = 0; i < num; i++) {
      var d = 44 + i * 20;
      var compLength = u32(bytes, d + 8), origLength = u32(bytes, d + 12);
      var raw = bytes.slice(u32(bytes, d + 4), u32(bytes, d + 4) + compLength);
      var data = compLength < origLength ? window.pako.inflate(raw) : raw;
      tables.push({ tag: tag4(bytes, d), checkSum: u32(bytes, d + 16), data: data });
    }
    tables.sort(function (a, b) { return a.tag < b.tag ? -1 : 1; });
    var total = 12 + 16 * tables.length + tables.reduce(function (a, t) { return a + align4(t.data.length); }, 0);
    var out = new Uint8Array(total), dv = new DataView(out.buffer);
    var maxPow = 1, es = 0;
    while (maxPow * 2 <= tables.length) { maxPow *= 2; es++; }
    dv.setUint32(0, flavor);
    dv.setUint16(4, tables.length);
    dv.setUint16(6, maxPow * 16);
    dv.setUint16(8, es);
    dv.setUint16(10, tables.length * 16 - maxPow * 16);
    var offset = 12 + 16 * tables.length;
    tables.forEach(function (t, i) {
      var d = 12 + i * 16;
      for (var j = 0; j < 4; j++) dv.setUint8(d + j, t.tag.charCodeAt(j));
      dv.setUint32(d + 4, t.checkSum);
      dv.setUint32(d + 8, offset);
      dv.setUint32(d + 12, t.data.length);
      out.set(t.data, offset);
      offset += align4(t.data.length);
    });
    return out;
  }

  TK.register("font-converter", function (root) {
    var wrap = TK.el('<div><div class="dz"></div><div class="out"></div>' +
      '<p class="note">Conversion re-wraps the same font data (compressing tables for WOFF) — glyphs are never redrawn, so the converted font renders identically. WOFF2 is the one common format not supported here, because it needs a Brotli codec that browsers do not expose to pages.</p></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: ".ttf,.otf,.woff,font/*", label: "Drop a TTF, OTF or WOFF font", onFiles: function (fs) {
      var file = fs[0];
      file.arrayBuffer().then(function (ab) {
        var bytes = new Uint8Array(ab);
        var info = fontInfo(bytes);
        var isWoff = info.format === "WOFF";
        var targetExt = isWoff ? (info.flavor === "OTTO" ? ".otf" : ".ttf") : ".woff";
        var html = '<div class="tbl-wrap"><table class="tbl">' +
          "<tr><th>Family</th><td>" + TK.esc(info.fullName || info.family || "(unnamed)") + "</td></tr>" +
          "<tr><th>Format</th><td>" + TK.esc(info.format) + " · " + info.numTables + " tables (" + TK.esc(info.tables.join(", ")) + ")</td></tr>" +
          (info.version ? "<tr><th>Version</th><td>" + TK.esc(info.version) + "</td></tr>" : "") +
          "<tr><th>Size</th><td>" + TK.fmtBytes(info.sizeBytes) + "</td></tr></table></div>" +
          '<div class="btn-row"><button type="button" class="btn primary go">Convert to ' + targetExt.slice(1).toUpperCase() + '</button><span class="note stat"></span></div>';
        out.innerHTML = html;
        out.querySelector(".go").addEventListener("click", function () {
          var stat = out.querySelector(".stat");
          try {
            var converted = isWoff ? woffToSfnt(bytes) : sfntToWoff(bytes);
            var name = file.name.replace(/\.[^.]+$/, "") + targetExt;
            TK.download(new Blob([converted], { type: "font/" + targetExt.slice(1) }), name);
            stat.textContent = "Done — " + name + " (" + TK.fmtBytes(converted.length) + ").";
          } catch (e) { stat.textContent = "⚠ " + e.message; }
        });
      }).catch(function (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; });
    } }));
  }, makeLogic(fontInfo, { fontInfo: fontInfo, sfntToWoff: sfntToWoff, woffToSfnt: woffToSfnt, parseSfnt: parseSfnt, tableChecksum: tableChecksum }));

  // ═══════════ 3. Function Graph Plotter ═══════════
  var FUNCS = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sqrt: Math.sqrt, abs: Math.abs,
    exp: Math.exp, ln: Math.log, log: Math.log10, log10: Math.log10, log2: Math.log2,
    floor: Math.floor, ceil: Math.ceil, round: Math.round
  };
  function tokenizeExpr(src) {
    var tokens = [], i = 0, s = String(src);
    while (i < s.length) {
      var ch = s[i];
      if (ch === " " || ch === "\t") { i++; continue; }
      if (/[0-9.]/.test(ch)) {
        var m = /^[0-9]*\.?[0-9]+(?:[eE][+-]?[0-9]+)?/.exec(s.slice(i));
        tokens.push({ t: "num", v: parseFloat(m[0]) }); i += m[0].length; continue;
      }
      if (/[a-zA-Z]/.test(ch)) {
        var w = /^[a-zA-Z][a-zA-Z0-9]*/.exec(s.slice(i))[0];
        tokens.push({ t: "id", v: w.toLowerCase() }); i += w.length; continue;
      }
      if ("+-*/^(),".indexOf(ch) !== -1) { tokens.push({ t: ch }); i++; continue; }
      throw new Error("Unexpected character “" + ch + "” in the expression.");
    }
    return tokens;
  }
  // Binary-node factory: each call captures its OWN copies of the operator
  // and the two operand functions. (Audit D1: the previous code built these
  // closures over function-scoped `var`s declared inside the parse loops, so
  // a later loop iteration rebound the variables an earlier closure read —
  // any expression with 2+ additive/multiplicative terms, e.g. the default
  // "x^2 - 3x + 2", recursed into itself until the stack overflowed.)
  function makeBin(op, l, r) {
    if (op === "+") return function (x) { return l(x) + r(x); };
    if (op === "-") return function (x) { return l(x) - r(x); };
    if (op === "*") return function (x) { return l(x) * r(x); };
    return function (x) { return l(x) / r(x); };
  }
  function compileExpr(src) {
    var tokens = tokenizeExpr(src), pos = 0;
    function peek() { return tokens[pos]; }
    function next() { return tokens[pos++]; }
    function parseExpr() {
      var left = parseTerm();
      while (peek() && (peek().t === "+" || peek().t === "-")) {
        var op = next().t;
        left = makeBin(op, left, parseTerm());
      }
      return left;
    }
    function parseTerm() {
      var left = parseUnary();
      for (;;) {
        var tk = peek();
        if (!tk) break;
        if (tk.t === "*" || tk.t === "/") {
          next();
          left = makeBin(tk.t, left, parseUnary());
        } else if (tk.t === "num" || tk.t === "id" || tk.t === "(") { // implicit multiplication
          left = makeBin("*", left, parseUnary());
        } else break;
      }
      return left;
    }
    function parseFactor() {
      var base = parsePrimary();
      if (peek() && peek().t === "^") {
        next();
        var sgn = 1;
        if (peek() && (peek().t === "-" || peek().t === "+")) { if (next().t === "-") sgn = -1; }
        var ex = parseFactor(), b = base;
        return function (x) { return Math.pow(b(x), sgn * ex(x)); };
      }
      return base;
    }
    function parseUnary() {
      // Unary minus binds LOOSER than ^ : -x^2 means -(x^2).
      if (peek() && peek().t === "-") { next(); var inner = parseFactor(); return function (x) { return -inner(x); }; }
      if (peek() && peek().t === "+") { next(); return parseFactor(); }
      return parseFactor();
    }
    function parsePrimary() {
      var tk = next();
      if (!tk) throw new Error("Expression ended unexpectedly.");
      if (tk.t === "num") { var v = tk.v; return function () { return v; }; }
      if (tk.t === "(") {
        var inner = parseExpr();
        if (!peek() || peek().t !== ")") throw new Error("Missing closing bracket.");
        next();
        return inner;
      }
      if (tk.t === "id") {
        if (tk.v === "x") return function (x) { return x; };
        if (tk.v === "pi") return function () { return Math.PI; };
        if (tk.v === "e") return function () { return Math.E; };
        if (FUNCS[tk.v]) {
          var fn = FUNCS[tk.v];
          if (!peek() || peek().t !== "(") throw new Error("Function " + tk.v + " needs brackets, e.g. " + tk.v + "(x).");
          next();
          var arg = parseExpr();
          if (!peek() || peek().t !== ")") throw new Error("Missing closing bracket after " + tk.v + "(.");
          next();
          return function (x) { return fn(arg(x)); };
        }
        throw new Error("Unknown name “" + tk.v + "”. Use x, pi, e, or a function like sin, cos, log, sqrt.");
      }
      throw new Error("Unexpected “" + tk.t + "” in the expression.");
    }
    var fn = parseExpr();
    if (pos < tokens.length) throw new Error("Could not understand the whole expression — check brackets and operators.");
    return fn;
  }
  function evaluateExpr(src, x) {
    var v = compileExpr(src)(x);
    return typeof v === "number" ? v : NaN;
  }
  function sampleSegments(src, xMin, xMax, n) {
    var fn = compileExpr(src);
    n = n || 400;
    var segments = [], cur = [], prevY = null;
    for (var i = 0; i <= n; i++) {
      var x = xMin + (xMax - xMin) * i / n, y = fn(x);
      if (typeof y !== "number" || !isFinite(y) || Math.abs(y) > 1e7 || (prevY !== null && Math.abs(y - prevY) > 1e5)) {
        if (cur.length > 1) segments.push(cur);
        cur = []; prevY = null;
        continue;
      }
      cur.push([x, y]); prevY = y;
    }
    if (cur.length > 1) segments.push(cur);
    return segments;
  }

  TK.register("function-graph-plotter", function (root) {
    var COLORS = ["#D43A1F", "#1D6FD1", "#1E9E62", "#8B46C7"];
    var wrap = TK.el('<div><div class="exprs"></div>' +
      '<div class="btn-row"><label class="fld inline"><span>x from</span><input type="number" class="xmin" value="-10" step="1"></label>' +
      '<label class="fld inline"><span>x to</span><input type="number" class="xmax" value="10" step="1"></label>' +
      '<label class="fld inline"><span>Value at x =</span><input type="number" class="atx" value="1" step="any"></label>' +
      '<span class="note stat"></span></div>' +
      '<canvas class="graph" width="760" height="480" style="max-width:100%;height:auto;background:#fff;border:1px solid #ddd;border-radius:8px"></canvas>' +
      '<div class="vals note"></div>' +
      '<p class="note">Functions: sin cos tan, asin acos atan, sinh cosh tanh, sqrt, abs, exp, ln (natural log), log (base 10), log2, floor, ceil, round. Constants: pi, e. Powers with ^, and multiplication can be implied — 2x and 2(x+1) both work.</p></div>');
    root.appendChild(wrap);
    var exprsWrap = wrap.querySelector(".exprs");
    var defaults = ["x^2 - 3x + 2", "sin(x)", "", ""];
    var inputs = defaults.map(function (d, i) {
      var row = TK.el('<label class="fld"><span style="color:' + COLORS[i] + '">f' + (i + 1) + '(x) =</span><input type="text" value="' + TK.esc(d) + '" placeholder="leave blank to skip"></label>');
      exprsWrap.appendChild(row);
      return row.querySelector("input");
    });
    var canvas = wrap.querySelector(".graph"), ctx = canvas.getContext("2d");
    var stat = wrap.querySelector(".stat"), vals = wrap.querySelector(".vals");
    function draw() {
      var xMin = parseFloat(wrap.querySelector(".xmin").value), xMax = parseFloat(wrap.querySelector(".xmax").value);
      if (!isFinite(xMin) || !isFinite(xMax) || xMax <= xMin) { stat.textContent = "⚠ x range must be increasing numbers."; return; }
      // y range from samples
      var fns = [];
      var firstErr = "";
      inputs.forEach(function (inp, i) {
        var src = inp.value.trim();
        if (!src) return;
        try { fns.push({ src: src, color: COLORS[i], segments: sampleSegments(src, xMin, xMax, 480) }); }
        catch (e) { if (!firstErr) firstErr = "f" + (i + 1) + ": " + e.message; }
      });
      stat.textContent = firstErr ? "⚠ " + firstErr : "";
      var yMin = Infinity, yMax = -Infinity;
      fns.forEach(function (f) { f.segments.forEach(function (seg) { seg.forEach(function (p) { if (p[1] < yMin) yMin = p[1]; if (p[1] > yMax) yMax = p[1]; }); }); });
      if (!isFinite(yMin)) { yMin = -10; yMax = 10; }
      if (yMax - yMin < 1e-9) { yMax += 1; yMin -= 1; }
      var pad = (yMax - yMin) * 0.1; yMax += pad; yMin -= pad;
      var W = canvas.width, H = canvas.height, L = 46, R = 10, T = 10, B = 30;
      function px(x) { return L + (x - xMin) / (xMax - xMin) * (W - L - R); }
      function py(y) { return T + (yMax - y) / (yMax - yMin) * (H - T - B); }
      ctx.clearRect(0, 0, W, H);
      ctx.font = "11px sans-serif"; ctx.fillStyle = "#666"; ctx.strokeStyle = "#e3e3e3"; ctx.lineWidth = 1;
      function gridStep(range) { var raw = range / 8, mag = Math.pow(10, Math.floor(Math.log10(raw))); var norm = raw / mag; return (norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10) * mag; }
      var sx = gridStep(xMax - xMin), sy = gridStep(yMax - yMin), gx, gy;
      ctx.beginPath();
      for (gx = Math.ceil(xMin / sx) * sx; gx <= xMax; gx += sx) { ctx.moveTo(px(gx), T); ctx.lineTo(px(gx), H - B); ctx.fillText(String(round2(gx)), px(gx) - 8, H - B + 16); }
      for (gy = Math.ceil(yMin / sy) * sy; gy <= yMax; gy += sy) { ctx.moveTo(L, py(gy)); ctx.lineTo(W - R, py(gy)); ctx.fillText(String(round2(gy)), 6, py(gy) + 4); }
      ctx.stroke();
      ctx.strokeStyle = "#999";
      ctx.beginPath();
      if (xMin < 0 && xMax > 0) { ctx.moveTo(px(0), T); ctx.lineTo(px(0), H - B); }
      if (yMin < 0 && yMax > 0) { ctx.moveTo(L, py(0)); ctx.lineTo(W - R, py(0)); }
      ctx.stroke();
      fns.forEach(function (f) {
        ctx.strokeStyle = f.color; ctx.lineWidth = 2; ctx.beginPath();
        f.segments.forEach(function (seg) {
          seg.forEach(function (p, i) { if (i === 0) ctx.moveTo(px(p[0]), py(p[1])); else ctx.lineTo(px(p[0]), py(p[1])); });
        });
        ctx.stroke();
      });
      ctx.lineWidth = 1;
      var atx = parseFloat(wrap.querySelector(".atx").value);
      if (isFinite(atx)) {
        vals.innerHTML = inputs.map(function (inp, i) {
          var src = inp.value.trim();
          if (!src) return "";
          try { var v = evaluateExpr(src, atx); return '<span style="color:' + COLORS[i] + '">f' + (i + 1) + "(" + atx + ") = " + (isFinite(v) ? round2(v) : "undefined") + "</span>"; }
          catch (e) { return ""; }
        }).filter(Boolean).join(" · ");
      } else vals.innerHTML = "";
    }
    inputs.concat([wrap.querySelector(".xmin"), wrap.querySelector(".xmax"), wrap.querySelector(".atx")]).forEach(function (el) {
      el.addEventListener("input", draw); el.addEventListener("change", draw);
    });
    draw();
  }, makeLogic(evaluateExpr, { evaluate: evaluateExpr, compile: compileExpr, sampleSegments: sampleSegments }));
})();
