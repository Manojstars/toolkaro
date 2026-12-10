// Text tools — all transforms are pure functions, also exposed as `logic`
// so the smoke tests can verify them without driving the UI.
(function () {
  "use strict";
  // Split into sentences without treating abbreviations ("Mr.", "Dr.", "e.g.")
  // or decimals ("3.14") as sentence ends.
  function splitSentences(t) {
    var ABBR = { mr: 1, mrs: 1, ms: 1, dr: 1, st: 1, vs: 1, jr: 1, sr: 1, prof: 1, inc: 1, ltd: 1, "e.g": 1, "i.e": 1, "u.s": 1, "u.k": 1, no: 1, fig: 1, approx: 1 };
    var out = [], start = 0, i, ch;
    for (i = 0; i < t.length; i++) {
      ch = t[i];
      if (ch !== "." && ch !== "!" && ch !== "?") continue;
      if (ch === ".") {
        var prev = t[i - 1] || "", next = t[i + 1] || "";
        if (/\d/.test(prev) && /\d/.test(next)) continue; // decimal point
        var word = (t.slice(0, i).match(/[A-Za-z]+(?:\.[A-Za-z]+)?$/) || [""])[0].toLowerCase();
        if (ABBR[word]) continue;
        if (/[A-Z]/.test(prev) && (i < 2 || /\s/.test(t[i - 2]))) continue; // single initial "A. Smith"
      }
      // Consume the run of end punctuation plus any closing quote/bracket.
      var j = i;
      while (j + 1 < t.length && /[.!?\"')\]]/.test(t[j + 1])) j++;
      var seg = t.slice(start, j + 1).trim();
      if (seg) out.push(seg);
      start = j + 1; i = j;
    }
    var tail = t.slice(start).trim();
    if (tail && /[\p{L}\p{N}]/u.test(tail)) out.push(tail);
    return out;
  }
  function graphemeCount(t) {
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
      var n = 0, seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
      for (var _ of seg.segment(t)) n++;
      return n;
    }
    return Array.from(t).length;
  }
  function graphemes(t) {
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
      return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(t), function (x) { return x.segment; });
    }
    return Array.from(t);
  }
  var F = {
    splitSentences: splitSentences,
    graphemes: graphemes,
    stats: function (t) {
      var words = (t.match(/\S+/g) || []).length;
      var sentences = splitSentences(t).length;
      var paras = t.split(/\n\s*\n/).filter(function (p) { return p.trim(); }).length;
      return {
        words: words,
        chars: graphemeCount(t),
        codePoints: Array.from(t).length,
        utf16Units: t.length,
        charsNoSpaces: graphemeCount(t.replace(/\s/g, "")),
        sentences: sentences,
        paragraphs: paras,
        lines: t === "" ? 0 : t.split("\n").length,
        readingMinutes: words === 0 ? 0 : Math.round(words / 200 * 10) / 10
      };
    },
    convertCase: function (t, mode) {
      // Split on case boundaries and acronym runs first, so existing
      // identifiers survive: "helloWorld" -> ["hello","World"],
      // "XMLHttpRequest" -> ["XML","Http","Request"].
      function splitWords(str) {
        return str.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
          .split(/[^A-Za-z0-9]+/).filter(Boolean);
      }
      function cap(w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }
      function isAcronym(w) { return w.length >= 2 && w === w.toUpperCase() && /[A-Z]/.test(w); }
      var words = splitWords(t);
      switch (mode) {
        case "upper": return t.toUpperCase();
        case "lower": return t.toLowerCase();
        case "title": return t.replace(/[A-Za-z][A-Za-z0-9']*/g, function (w) { return isAcronym(w) ? w : cap(w); });
        case "sentence": return t.split(/(?<=[.!?]\s+)|^/).map(function (part) {
          return part.replace(/[A-Za-z][A-Za-z0-9']*/g, function (w) { return isAcronym(w) ? w : w.toLowerCase(); })
            .replace(/^(\s*)([a-z])/, function (m, sp, c) { return sp + c.toUpperCase(); });
        }).join("");
        case "camel": return words.map(function (w, i) { return i === 0 ? w.toLowerCase() : cap(w); }).join("");
        case "pascal": return words.map(cap).join("");
        case "snake": return words.map(function (w) { return w.toLowerCase(); }).join("_");
        case "constant": return words.map(function (w) { return w.toUpperCase(); }).join("_");
        case "kebab": return words.map(function (w) { return w.toLowerCase(); }).join("-");
        case "dot": return words.map(function (w) { return w.toLowerCase(); }).join(".");
        case "path": return words.map(function (w) { return w.toLowerCase(); }).join("/");
        case "invert": return t.replace(/[a-zA-Z]/g, function (c) { return c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase(); });
        default: return t;
      }
    },
    dedupeLines: function (t, caseSensitive) {
      var seen = new Set(), out = [];
      t.split("\n").forEach(function (line) {
        var key = caseSensitive ? line : line.toLowerCase();
        if (!seen.has(key)) { seen.add(key); out.push(line); }
      });
      return out.join("\n");
    },
    sortLines: function (t, mode) {
      var lines = t.split("\n");
      if (mode === "az") lines.sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }); });
      else if (mode === "za") lines.sort(function (a, b) { return b.localeCompare(a, undefined, { numeric: true, sensitivity: "base" }); });
      else if (mode === "len") lines.sort(function (a, b) { return a.length - b.length; });
      else if (mode === "num") lines.sort(function (a, b) { return (parseFloat(a) || 0) - (parseFloat(b) || 0); });
      else if (mode === "shuffle") { for (var i = lines.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = lines[i]; lines[i] = lines[j]; lines[j] = x; } }
      else if (mode === "reverse") lines.reverse();
      return lines.join("\n");
    },
    slugify: function (t) {
      var MAP = { "ß": "ss", "æ": "ae", "œ": "oe", "ø": "o", "đ": "d", "ð": "d", "þ": "th", "ł": "l", "ħ": "h", "ŋ": "n", "ı": "i" };
      var s = t.toLowerCase().replace(/[ßæœøđðþłħŋı]/g, function (c) { return MAP[c] || c; });
      return s.normalize("NFD").replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    },
    lorem: function (count, unit) {
      // Cycle the canonical Lorem ipsum text instead of random word salad:
      // output always opens with "Lorem ipsum dolor sit amet…" and never
      // repeats a word adjacently by construction.
      var CANON = "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.";
      var canonSentences = CANON.match(/[^.!?]+[.!?]+/g).map(function (x) { return x.trim(); });
      var canonWords = CANON.replace(/,/g, "").split(/\s+/);
      if (unit === "words") {
        var out = [];
        for (var i = 0; i < count; i++) out.push(canonWords[i % canonWords.length]);
        return out.join(" ");
      }
      if (unit === "sentences") {
        var ss = [];
        for (var j = 0; j < count; j++) ss.push(canonSentences[j % canonSentences.length]);
        return ss.join(" ");
      }
      var pp = [];
      for (var k = 0; k < count; k++) {
        var para = [];
        for (var m = 0; m < canonSentences.length; m++) para.push(canonSentences[(k * 2 + m) % canonSentences.length]);
        pp.push(para.join(" "));
      }
      return pp.join("\n\n");
    },
    textToBinary: function (t) {
      return Array.prototype.map.call(new TextEncoder().encode(t), function (b) {
        return ("00000000" + b.toString(2)).slice(-8);
      }).join(" ");
    },
    binaryToText: function (t) {
      var bits = t.replace(/[^01]/g, "");
      if (bits.length % 8 !== 0) throw new Error("Binary input length must be a multiple of 8 bits.");
      var bytes = [];
      for (var i = 0; i < bits.length; i += 8) bytes.push(parseInt(bits.substr(i, 8), 2));
      return new TextDecoder().decode(new Uint8Array(bytes));
    },
    reverseText: function (t, mode) {
      if (mode === "words") return t.split(/(\s+)/).reverse().join("");
      if (mode === "lines") return t.split("\n").reverse().join("\n");
      return graphemes(t).reverse().join("");
    }
  };

  F.stats.splitSentences = splitSentences; // used by sentence-counter (tools-batch2.js)
  TK.register("word-counter", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Your text</span><textarea class="wc-in" rows="9" placeholder="Type or paste your text here…"></textarea></label><div class="stat-grid wc-stats"></div></div>');
    root.appendChild(wrap);
    var input = wrap.querySelector(".wc-in"), stats = wrap.querySelector(".wc-stats");
    function update() {
      var s = F.stats(input.value);
      stats.innerHTML = [["Words", s.words], ["Characters", s.chars], ["Code points", s.codePoints], ["Characters (no spaces)", s.charsNoSpaces], ["Sentences", s.sentences], ["Paragraphs", s.paragraphs], ["Lines", s.lines], ["Reading time", s.words === 0 ? "0 min" : s.readingMinutes < 1 ? "<1 min" : s.readingMinutes + " min"]]
        .map(function (p) { return '<div class="stat"><strong>' + p[1] + "</strong><span>" + p[0] + "</span></div>"; }).join("");
    }
    input.addEventListener("input", update); update();
  }, F.stats);

  TK.register("case-converter", function (root) {
    TK.textTool(root, {
      placeholder: "Type text, then pick a case…",
      actions: ["upper", "lower", "title", "sentence", "camel", "pascal", "snake", "constant", "kebab", "dot", "path", "invert"].map(function (m) {
        return { label: { upper: "UPPERCASE", lower: "lowercase", title: "Title Case", sentence: "Sentence case", camel: "camelCase", pascal: "PascalCase", snake: "snake_case", constant: "CONSTANT_CASE", kebab: "kebab-case", dot: "dot.case", path: "path/case", invert: "iNVERT cASE" }[m], run: function (t) { return F.convertCase(t, m); } };
      })
    });
  }, F.convertCase);

  TK.register("remove-duplicate-lines", function (root) {
    var holder = TK.el('<div><label class="chk"><input type="checkbox" class="cs"> Case-sensitive matching</label></div>');
    root.appendChild(holder);
    var cs = holder.querySelector(".cs");
    TK.textTool(root, {
      placeholder: "One item per line…",
      actions: [{ label: "Remove duplicates", run: function (t) {
        var out = F.dedupeLines(t, cs.checked);
        return { out: out, note: (t === "" ? 0 : t.split("\n").length) + " lines in → " + (out === "" ? 0 : out.split("\n").length) + " unique lines out." };
      } }]
    });
  }, F.dedupeLines);

  TK.register("sort-lines", function (root) {
    TK.textTool(root, {
      placeholder: "One item per line…",
      actions: [
        { label: "Sort A → Z", run: function (t) { return F.sortLines(t, "az"); } },
        { label: "Sort Z → A", run: function (t) { return F.sortLines(t, "za"); } },
        { label: "Sort by length", run: function (t) { return F.sortLines(t, "len"); } },
        { label: "Sort numerically", run: function (t) { return F.sortLines(t, "num"); } },
        { label: "Reverse order", run: function (t) { return F.sortLines(t, "reverse"); } },
        { label: "Shuffle", run: function (t) { return F.sortLines(t, "shuffle"); } }
      ]
    });
  }, F.sortLines);

  TK.register("slug-generator", function (root) {
    TK.textTool(root, {
      placeholder: "My Awesome Blog Post Title!",
      live: true,
      actions: [{ label: "Make slug", run: function (t) { return t.split("\n").map(F.slugify).join("\n"); } }]
    });
  }, F.slugify);

  TK.register("lorem-ipsum", function (root) {
    var ctl = TK.el('<div class="btn-row"><label class="fld inline"><span>Amount</span><input type="number" class="amt" value="3" min="1" max="100"></label>' +
      '<label class="fld inline"><span>Unit</span><select class="unit"><option value="paragraphs">Paragraphs</option><option value="sentences">Sentences</option><option value="words">Words</option></select></label></div>');
    root.appendChild(ctl);
    TK.textTool(root, {
      inLabel: "Seed text (optional — ignored)", outLabel: "Generated placeholder text",
      actions: [{ label: "Generate", run: function () {
        return F.lorem(Math.max(1, Math.min(100, parseInt(ctl.querySelector(".amt").value, 10) || 3)), ctl.querySelector(".unit").value);
      } }]
    });
  }, F.lorem);

  TK.register("binary-converter", function (root) {
    TK.textTool(root, {
      placeholder: "Text, or binary like 01001000 01101001",
      actions: [
        { label: "Text → Binary", run: F.textToBinary },
        { label: "Binary → Text", run: F.binaryToText }
      ]
    });
  }, { textToBinary: F.textToBinary, binaryToText: F.binaryToText });

  TK.register("reverse-text", function (root) {
    TK.textTool(root, {
      actions: [
        { label: "Reverse characters", run: function (t) { return F.reverseText(t, "chars"); } },
        { label: "Reverse words", run: function (t) { return F.reverseText(t, "words"); } },
        { label: "Reverse lines", run: function (t) { return F.reverseText(t, "lines"); } }
      ]
    });
  }, F.reverseText);
})();
