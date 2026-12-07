// Text tools — all transforms are pure functions, also exposed as `logic`
// so the smoke tests can verify them without driving the UI.
(function () {
  "use strict";
  var F = {
    stats: function (t) {
      var words = (t.match(/\S+/g) || []).length;
      var sentences = (t.match(/[^.!?]+[.!?]+/g) || []).length;
      var paras = t.split(/\n\s*\n/).filter(function (p) { return p.trim(); }).length;
      return {
        words: words,
        chars: t.length,
        charsNoSpaces: t.replace(/\s/g, "").length,
        sentences: sentences,
        paragraphs: paras,
        lines: t === "" ? 0 : t.split("\n").length,
        readingMinutes: words === 0 ? 0 : Math.max(1, Math.round(words / 200))
      };
    },
    convertCase: function (t, mode) {
      switch (mode) {
        case "upper": return t.toUpperCase();
        case "lower": return t.toLowerCase();
        case "title": return t.toLowerCase().replace(/(^|\s|[("'])(\S)/g, function (m, p, c) { return p + c.toUpperCase(); });
        case "sentence": return t.toLowerCase().replace(/(^\s*\w|[.!?]\s*\w)/g, function (c) { return c.toUpperCase(); });
        case "camel": return t.toLowerCase().replace(/[^a-zA-Z0-9]+(.)/g, function (m, c) { return c.toUpperCase(); }).replace(/^[A-Z]/, function (c) { return c.toLowerCase(); });
        case "snake": return t.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
        case "kebab": return t.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
        case "invert": return t.replace(/[a-zA-Z]/g, function (c) { return c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase(); });
        default: return t;
      }
    },
    dedupeLines: function (t, caseSensitive) {
      var seen = {}, out = [];
      t.split("\n").forEach(function (line) {
        var key = caseSensitive ? line : line.toLowerCase();
        if (!seen[key]) { seen[key] = 1; out.push(line); }
      });
      return out.join("\n");
    },
    sortLines: function (t, mode) {
      var lines = t.split("\n");
      if (mode === "az") lines.sort(function (a, b) { return a.localeCompare(b); });
      else if (mode === "za") lines.sort(function (a, b) { return b.localeCompare(a); });
      else if (mode === "len") lines.sort(function (a, b) { return a.length - b.length; });
      else if (mode === "num") lines.sort(function (a, b) { return (parseFloat(a) || 0) - (parseFloat(b) || 0); });
      else if (mode === "shuffle") { for (var i = lines.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = lines[i]; lines[i] = lines[j]; lines[j] = x; } }
      else if (mode === "reverse") lines.reverse();
      return lines.join("\n");
    },
    slugify: function (t) {
      return t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    },
    lorem: function (count, unit) {
      var words = ("lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum").split(" ");
      function sentence() {
        var n = 6 + Math.floor(Math.random() * 9), s = [];
        for (var i = 0; i < n; i++) s.push(words[Math.floor(Math.random() * words.length)]);
        s[0] = s[0].charAt(0).toUpperCase() + s[0].slice(1);
        return s.join(" ") + ".";
      }
      function paragraph() {
        var n = 3 + Math.floor(Math.random() * 3), p = [];
        for (var i = 0; i < n; i++) p.push(sentence());
        return p.join(" ");
      }
      if (unit === "words") {
        var out = [];
        for (var i = 0; i < count; i++) out.push(words[i % words.length]);
        return out.join(" ");
      }
      if (unit === "sentences") { var ss = []; for (var j = 0; j < count; j++) ss.push(sentence()); return ss.join(" "); }
      var pp = []; for (var k = 0; k < count; k++) pp.push(paragraph());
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
      return t.split("").reverse().join("");
    }
  };

  TK.register("word-counter", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Your text</span><textarea class="wc-in" rows="9" placeholder="Type or paste your text here…"></textarea></label><div class="stat-grid wc-stats"></div></div>');
    root.appendChild(wrap);
    var input = wrap.querySelector(".wc-in"), stats = wrap.querySelector(".wc-stats");
    function update() {
      var s = F.stats(input.value);
      stats.innerHTML = [["Words", s.words], ["Characters", s.chars], ["Characters (no spaces)", s.charsNoSpaces], ["Sentences", s.sentences], ["Paragraphs", s.paragraphs], ["Lines", s.lines], ["Reading time", s.readingMinutes + " min"]]
        .map(function (p) { return '<div class="stat"><strong>' + p[1] + "</strong><span>" + p[0] + "</span></div>"; }).join("");
    }
    input.addEventListener("input", update); update();
  }, F.stats);

  TK.register("case-converter", function (root) {
    TK.textTool(root, {
      placeholder: "Type text, then pick a case…",
      actions: ["upper", "lower", "title", "sentence", "camel", "snake", "kebab", "invert"].map(function (m) {
        return { label: { upper: "UPPERCASE", lower: "lowercase", title: "Title Case", sentence: "Sentence case", camel: "camelCase", snake: "snake_case", kebab: "kebab-case", invert: "iNVERT cASE" }[m], run: function (t) { return F.convertCase(t, m); } };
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
