// Batch 2 tools — original implementations built on the shared TK scaffolds.
// Each tool registers a render function plus (where practical) a pure
// `logic` function/object so the smoke tests can verify known answers.
(function () {
  "use strict";

  function lines(t) { return t.split("\n"); }
  function numList(t) {
    return (t.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  }
  function textAct(root, placeholder, actions, live) {
    return TK.textTool(root, { placeholder: placeholder || "", actions: actions, live: !!live });
  }
  // Textarea + live stat grid (for counter/analyser tools).
  function statTool(root, compute) {
    var wrap = TK.el('<div><label class="fld"><span>Your text</span><textarea class="st-in" rows="8" placeholder="Type or paste here…"></textarea></label><div class="stat-grid st-out"></div></div>');
    root.appendChild(wrap);
    var input = wrap.querySelector(".st-in"), out = wrap.querySelector(".st-out");
    function update() {
      var stats;
      try { stats = compute(input.value); } catch (e) { stats = [["Error", e.message]]; }
      out.innerHTML = stats.map(function (p) { return '<div class="stat"><strong>' + TK.esc(String(p[1])) + "</strong><span>" + TK.esc(String(p[0])) + "</span></div>"; }).join("");
    }
    input.addEventListener("input", update); update();
    return { input: input, update: update };
  }

  var F = {
    extract: function (t, kind) {
      var re = {
        urls: /https?:\/\/[^\s<>"')]+/g,
        emails: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
        numbers: /-?\d[\d,]*(?:\.\d+)?/g,
        hashtags: /#[\p{L}\p{N}_]+/gu,
        mentions: /@[\p{L}\p{N}_.]+/gu,
        phones: /(?:\+?\d[\d\s().-]{7,}\d)/g
      }[kind];
      var seen = {}, out = [];
      (t.match(re) || []).forEach(function (m) { if (!seen[m]) { seen[m] = 1; out.push(m); } });
      return out.join("\n");
    },
    removeEmptyLines: function (t) { return lines(t).filter(function (l) { return l.trim() !== ""; }).join("\n"); },
    trimLines: function (t) { return lines(t).map(function (l) { return l.trim(); }).join("\n"); },
    collapseSpaces: function (t) { return t.replace(/[ \t]+/g, " ").replace(/ +\n/g, "\n"); },
    stripHtml: function (t) { return t.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ").trim(); },
    addLineNumbers: function (t) { return lines(t).map(function (l, i) { return (i + 1) + ". " + l; }).join("\n"); },
    removeLineNumbers: function (t) { return lines(t).map(function (l) { return l.replace(/^\s*\d+\s*[.)\]:|-]\s?/, ""); }).join("\n"); },
    repeatText: function (t, n) { var out = []; for (var i = 0; i < n; i++) out.push(t); return out.join("\n"); },
    wordFrequency: function (t) {
      var counts = {};
      (t.toLowerCase().match(/[\p{L}\p{N}']+/gu) || []).forEach(function (w) { counts[w] = (counts[w] || 0) + 1; });
      return Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || a.localeCompare(b); })
        .map(function (w) { return w + ": " + counts[w]; }).join("\n");
    },
    duplicateWords: function (t) {
      var doubles = [], m, re = /\b(\w+)\s+\1\b/gi;
      while ((m = re.exec(t))) doubles.push(m[0]);
      var freq = {};
      (t.toLowerCase().match(/[\p{L}\p{N}']+/gu) || []).forEach(function (w) { freq[w] = (freq[w] || 0) + 1; });
      var over = Object.keys(freq).filter(function (w) { return freq[w] > 2; }).sort(function (a, b) { return freq[b] - freq[a]; })
        .map(function (w) { return w + " × " + freq[w]; });
      return "Accidental doubles (same word twice in a row):\n" + (doubles.length ? doubles.join("\n") : "(none)") +
        "\n\nMost repeated words (3+ times):\n" + (over.length ? over.join("\n") : "(none)");
    },
    smartQuotes: function (t) { return t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, "...").replace(/[–—]/g, "-"); },
    whitespaceViz: function (t) { return t.replace(/ /g, "·").replace(/\t/g, "→\t").replace(/ /g, "␣"); },
    diffLines: function (a, b) {
      var A = lines(a), B = lines(b), i, j;
      var dp = []; for (i = 0; i <= A.length; i++) { dp.push(new Array(B.length + 1).fill(0)); }
      for (i = A.length - 1; i >= 0; i--) for (j = B.length - 1; j >= 0; j--)
        dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      var out = []; i = 0; j = 0;
      while (i < A.length && j < B.length) {
        if (A[i] === B[j]) { out.push("  " + A[i]); i++; j++; }
        else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push("- " + A[i]); i++; }
        else { out.push("+ " + B[j]); j++; }
      }
      while (i < A.length) out.push("- " + A[i++]);
      while (j < B.length) out.push("+ " + B[j++]);
      return out.join("\n");
    },
    // Unicode fancy-text styles
    fancyMap: function (style) {
      var sets = {
        bold: ["𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙", "𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳", "𝟎𝟏𝟐𝟑𝟒𝟓𝟔𝟕𝟖𝟗"],
        italic: ["𝐴𝐵𝐶𝐷𝐸𝐹𝐺𝐻𝐼𝐽𝐾𝐿𝑀𝑁𝑂𝑃𝑄𝑅𝑆𝑇𝑈𝑉𝑊𝑋𝑌𝑍", "𝑎𝑏𝑐𝑑𝑒𝑓𝑔ℎ𝑖𝑗𝑘𝑙𝑚𝑛𝑜𝑝𝑞𝑟𝑠𝑡𝑢𝑣𝑤𝑥𝑦𝑧", null],
        script: ["𝒜ℬ𝒞𝒟ℰℱ𝒢ℋℐ𝒥𝒦ℒℳ𝒩𝒪𝒫𝒬ℛ𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵", "𝒶𝒷𝒸𝒹ℯ𝒻ℊ𝒽𝒾𝒿𝓀𝓁𝓂𝓃ℴ𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏", null],
        smallcaps: ["ABCDEFGHIJKLMNOPQRSTUVWXYZ", "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ", null],
        bubble: ["ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ", "ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ", "⓪①②③④⑤⑥⑦⑧⑨"]
      };
      return sets[style];
    },
    fancy: function (t, style) {
      if (style === "strike") return t.split("").map(function (c) { return c === "\n" ? c : c + "̶"; }).join("");
      if (style === "upside") {
        var flip = { a: "ɐ", b: "q", c: "ɔ", d: "p", e: "ǝ", f: "ɟ", g: "ƃ", h: "ɥ", i: "ᴉ", j: "ɾ", k: "ʞ", l: "l", m: "ɯ", n: "u", o: "o", p: "d", q: "b", r: "ɹ", s: "s", t: "ʇ", u: "n", v: "ʌ", w: "ʍ", x: "x", y: "ʎ", z: "z", ".": "˙", ",": "'", "?": "¿", "!": "¡", "(": ")", ")": "(", "[": "]", "]": "[", "{": "}", "}": "{", "&": "⅋", "_": "‾" };
        return t.split("").reverse().map(function (c) { return flip[c.toLowerCase()] || c; }).join("");
      }
      var set = F.fancyMap(style); if (!set) return t;
      var up = Array.from(set[0]), lo = Array.from(set[1]), dg = set[2] ? Array.from(set[2]) : null;
      return Array.from(t).map(function (c) {
        if (c >= "A" && c <= "Z") return up[c.charCodeAt(0) - 65];
        if (c >= "a" && c <= "z") return lo[c.charCodeAt(0) - 97];
        if (dg && c >= "0" && c <= "9") return dg[c.charCodeAt(0) - 48];
        return c;
      }).join("");
    },
    fancyToPlain: function (t) {
      var rev = {};
      ["bold", "italic", "script", "smallcaps", "bubble"].forEach(function (s) {
        var set = F.fancyMap(s);
        Array.from(set[0]).forEach(function (c, i) { rev[c] = String.fromCharCode(65 + i); });
        Array.from(set[1]).forEach(function (c, i) { rev[c] = String.fromCharCode(97 + i); });
        if (set[2]) Array.from(set[2]).forEach(function (c, i) { rev[c] = String(i); });
      });
      return Array.from(t.replace(/̶/g, "")).map(function (c) { return rev[c] || c; }).join("");
    },
    morse: function (t, decode) {
      var M = { A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..", "1": ".----", "2": "..---", "3": "...--", "4": "....-", "5": ".....", "6": "-....", "7": "--...", "8": "---..", "9": "----.", "0": "-----", ".": ".-.-.-", ",": "--..--", "?": "..--..", "/": "-..-.", "-": "-....-", "(": "-.--.", ")": "-.--.-" };
      if (!decode) return t.toUpperCase().split("").map(function (c) { return c === " " ? "/" : (M[c] || c); }).join(" ");
      var R = {}; Object.keys(M).forEach(function (k) { R[M[k]] = k; });
      return t.trim().split(/\s*\/\s*/).map(function (w) { return w.trim().split(/\s+/).map(function (c) { return R[c] || "?"; }).join(""); }).join(" ");
    },
    caesar: function (t, shift) {
      return t.replace(/[a-zA-Z]/g, function (c) {
        var base = c <= "Z" ? 65 : 97;
        return String.fromCharCode((c.charCodeAt(0) - base + shift + 2600) % 26 + base);
      });
    },
    mdToHtml: function (t) {
      function inline(s) {
        return s.replace(/&/g, "&amp;").replace(/</g, "&lt;")
          .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>")
          .replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
      }
      var html = [], inList = false;
      lines(t).forEach(function (l) {
        var m;
        if ((m = l.match(/^(#{1,6})\s+(.*)/))) { if (inList) { html.push("</ul>"); inList = false; } html.push("<h" + m[1].length + ">" + inline(m[2]) + "</h" + m[1].length + ">"); }
        else if ((m = l.match(/^\s*[-*]\s+(.*)/))) { if (!inList) { html.push("<ul>"); inList = true; } html.push("<li>" + inline(m[1]) + "</li>"); }
        else if (l.trim() === "") { if (inList) { html.push("</ul>"); inList = false; } }
        else { if (inList) { html.push("</ul>"); inList = false; } html.push("<p>" + inline(l) + "</p>"); }
      });
      if (inList) html.push("</ul>");
      return html.join("\n");
    },
    htmlToMd: function (t) {
      return t.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, function (m, n, c) { return "\n" + "#".repeat(Number(n)) + " " + c.trim() + "\n"; })
        .replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, "**$1**").replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, "**$1**")
        .replace(/<em[^>]*>([\s\S]*?)<\/em>/gi, "*$1*").replace(/<i[^>]*>([\s\S]*?)<\/i>/gi, "*$1*")
        .replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, "[$2]($1)")
        .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "- $1\n").replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/p>/gi, "\n\n").replace(/<[^>]+>/g, "").replace(/\n{3,}/g, "\n\n").trim();
    }
  };
  window.TKB2 = { F: F };

  // ── Text extractors ──
  [["extract-urls", "URLs", "urls"], ["extract-emails", "Email Addresses", "emails"], ["extract-numbers", "Numbers", "numbers"],
   ["extract-hashtags", "Hashtags", "hashtags"], ["extract-mentions", "Mentions", "mentions"], ["extract-phone-numbers", "Phone Numbers", "phones"]
  ].forEach(function (cfg) {
    TK.register(cfg[0], function (root) {
      textAct(root, "Paste any text…", [{ label: "Extract " + cfg[1], run: function (t) {
        var out = F.extract(t, cfg[2]);
        return { out: out, note: out ? out.split("\n").length + " unique found." : "None found." };
      } }]);
    }, function (t) { return F.extract(t, cfg[2]); });
  });

  TK.register("remove-empty-lines", function (root) { textAct(root, "", [{ label: "Remove empty lines", run: F.removeEmptyLines }]); }, F.removeEmptyLines);
  TK.register("trim-lines", function (root) { textAct(root, "", [{ label: "Trim every line", run: F.trimLines }]); }, F.trimLines);
  TK.register("remove-extra-spaces", function (root) { textAct(root, "", [{ label: "Collapse extra spaces", run: F.collapseSpaces }]); }, F.collapseSpaces);
  TK.register("strip-html-tags", function (root) { textAct(root, "<p>Paste HTML…</p>", [{ label: "Strip tags", run: F.stripHtml }]); }, F.stripHtml);
  TK.register("add-line-numbers", function (root) {
    textAct(root, "", [
      { label: "Add numbers", run: F.addLineNumbers },
      { label: "Remove numbers", run: F.removeLineNumbers }]);
  }, F.addLineNumbers);
  TK.register("word-frequency", function (root) { textAct(root, "", [{ label: "Count word frequency", run: F.wordFrequency }]); }, F.wordFrequency);
  TK.register("duplicate-word-finder", function (root) { textAct(root, "", [{ label: "Find repeated words", run: F.duplicateWords }]); }, F.duplicateWords);
  TK.register("smart-quotes-converter", function (root) { textAct(root, "", [{ label: "Convert to straight quotes", run: F.smartQuotes }]); }, F.smartQuotes);
  TK.register("whitespace-visualizer", function (root) { textAct(root, "", [{ label: "Reveal whitespace", run: F.whitespaceViz }]); }, F.whitespaceViz);
  TK.register("shuffle-lines", function (root) {
    textAct(root, "One item per line…", [{ label: "Shuffle lines", run: function (t) {
      var a = lines(t); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = a[i]; a[i] = a[j]; a[j] = x; } return a.join("\n");
    } }]);
  }, null);
  TK.register("reverse-lines", function (root) { textAct(root, "", [{ label: "Reverse line order", run: function (t) { return lines(t).reverse().join("\n"); } }]); }, null);

  TK.register("repeat-text", function (root) {
    var ctl = TK.el('<div class="btn-row"><label class="fld inline"><span>Copies</span><input type="number" class="n" value="3" min="1" max="1000"></label></div>');
    root.appendChild(ctl);
    textAct(root, "Text to repeat…", [{ label: "Repeat", run: function (t) { return F.repeatText(t, Math.max(1, Math.min(1000, parseInt(ctl.querySelector(".n").value, 10) || 1))); } }]);
  }, F.repeatText);

  TK.register("find-and-replace", function (root) {
    var ctl = TK.el('<div class="btn-row"><label class="fld grow"><span>Find</span><input class="find"></label><label class="fld grow"><span>Replace with</span><input class="repl"></label><label class="chk"><input type="checkbox" class="rx"> Use regex</label></div>');
    root.appendChild(ctl);
    textAct(root, "", [{ label: "Replace all", run: function (t) {
      var f = ctl.querySelector(".find").value, r = ctl.querySelector(".repl").value;
      if (!f) throw new Error("Enter something to find.");
      if (ctl.querySelector(".rx").checked) return t.replace(new RegExp(f, "g"), r);
      return t.split(f).join(r);
    } }]);
  }, null);

  TK.register("text-diff", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Original text</span><textarea class="a" rows="7"></textarea></label><label class="fld"><span>Changed text</span><textarea class="b" rows="7"></textarea></label><div class="btn-row"><button type="button" class="btn primary go">Compare</button></div><label class="fld"><span>Differences (- removed, + added)</span><textarea class="out" rows="9" readonly></textarea></label></div>');
    root.appendChild(wrap);
    wrap.querySelector(".go").addEventListener("click", function () {
      wrap.querySelector(".out").value = F.diffLines(wrap.querySelector(".a").value, wrap.querySelector(".b").value);
    });
  }, F.diffLines);

  // ── Counters (stat tools) ──
  TK.register("character-counter", function (root) {
    statTool(root, function (t) {
      return [["Characters", t.length], ["Without spaces", t.replace(/\s/g, "").length], ["UTF-8 bytes", new TextEncoder().encode(t).length], ["Words", (t.match(/\S+/g) || []).length]];
    });
  }, null);
  TK.register("sentence-counter", function (root) {
    statTool(root, function (t) {
      var s = (t.match(/[^.!?]+[.!?]+/g) || []).filter(function (x) { return x.trim(); });
      var words = (t.match(/\S+/g) || []).length;
      return [["Sentences", s.length], ["Words", words], ["Avg words / sentence", s.length ? Math.round(words / s.length * 10) / 10 : 0], ["Longest sentence (words)", s.length ? Math.max.apply(null, s.map(function (x) { return (x.match(/\S+/g) || []).length; })) : 0]];
    });
  }, null);
  TK.register("line-counter", function (root) {
    statTool(root, function (t) {
      var ls = t === "" ? [] : lines(t);
      return [["Lines", ls.length], ["Blank lines", ls.filter(function (l) { return !l.trim(); }).length], ["Longest line (chars)", ls.length ? Math.max.apply(null, ls.map(function (l) { return l.length; })) : 0], ["Shortest line (chars)", ls.filter(function (l) { return l.trim(); }).length ? Math.min.apply(null, ls.filter(function (l) { return l.trim(); }).map(function (l) { return l.length; })) : 0]];
    });
  }, null);
  TK.register("reading-time", function (root) {
    statTool(root, function (t) {
      var w = (t.match(/\S+/g) || []).length;
      return [["Words", w], ["Reading (200 wpm)", Math.ceil(w / 200) + " min"], ["Reading (150 wpm)", Math.ceil(w / 150) + " min"], ["Speaking (130 wpm)", Math.ceil(w / 130) + " min"]];
    });
  }, null);
  TK.register("paragraph-counter", function (root) {
    statTool(root, function (t) {
      var ps = t.split(/\n\s*\n/).filter(function (p) { return p.trim(); });
      return [["Paragraphs", ps.length], ["Words", (t.match(/\S+/g) || []).length], ["Avg words / paragraph", ps.length ? Math.round((t.match(/\S+/g) || []).length / ps.length * 10) / 10 : 0]];
    });
  }, null);

  // ── Case variants (each genuinely converts) ──
  function caseWord(t, mode) {
    var words = t.trim().toLowerCase().split(/[^a-zA-Z0-9]+/).filter(Boolean);
    switch (mode) {
      case "camel": return words.map(function (w, i) { return i === 0 ? w : w[0].toUpperCase() + w.slice(1); }).join("");
      case "pascal": return words.map(function (w) { return w[0].toUpperCase() + w.slice(1); }).join("");
      case "constant": return words.join("_").toUpperCase();
      case "dot": return words.join(".");
      case "path": return words.join("/");
      case "title": return t.toLowerCase().replace(/(^|\s)(\S)/g, function (m, p, c) { return p + c.toUpperCase(); });
      case "sentence": return t.toLowerCase().replace(/(^\s*\w|[.!?]\s*\w)/g, function (c) { return c.toUpperCase(); });
      case "upper": return t.toUpperCase();
      case "lower": return t.toLowerCase();
      default: return t;
    }
  }
  F.caseWord = caseWord;
  [["camelcase-converter", "camelCase"], ["pascalcase-converter", "PascalCase"], ["constant-case-converter", "CONSTANT_CASE"],
   ["dot-case-converter", "dot.case"], ["path-case-converter", "path/case"], ["title-case-converter", "Title Case"],
   ["sentence-case-converter", "Sentence case"], ["uppercase-converter", "UPPERCASE"], ["lowercase-converter", "lowercase"]
  ].forEach(function (cfg) {
    var mode = { "camelcase-converter": "camel", "pascalcase-converter": "pascal", "constant-case-converter": "constant", "dot-case-converter": "dot", "path-case-converter": "path", "title-case-converter": "title", "sentence-case-converter": "sentence", "uppercase-converter": "upper", "lowercase-converter": "lower" }[cfg[0]];
    TK.register(cfg[0], function (root) {
      textAct(root, "Type or paste text…", [{ label: "Convert to " + cfg[1], run: function (t) { return caseWord(t, mode); } }], true);
    }, function (t) { return caseWord(t, mode); });
  });

  // ── Fancy text ──
  [["fancy-bold-text", "bold", "Bold"], ["fancy-italic-text", "italic", "Italic"], ["cursive-text-generator", "script", "Script"],
   ["small-caps-text", "smallcaps", "Small caps"], ["bubble-text-generator", "bubble", "Bubble"], ["strikethrough-text", "strike", "Strikethrough"],
   ["upside-down-text", "upside", "Upside down"]
  ].forEach(function (cfg) {
    TK.register(cfg[0], function (root) {
      textAct(root, "Type normal text…", [{ label: "Make " + cfg[2] + " text", run: function (t) { return F.fancy(t, cfg[1]); } }], true);
    }, function (t) { return F.fancy(t, cfg[1]); });
  });
  TK.register("fancy-text-to-plain", function (root) {
    textAct(root, "Paste fancy Unicode text…", [{ label: "Convert back to plain", run: F.fancyToPlain }], true);
  }, F.fancyToPlain);

  // ── Ciphers / encodings (text side) ──
  TK.register("morse-code", function (root) {
    textAct(root, "SOS or ... --- ...", [
      { label: "Text → Morse", run: function (t) { return F.morse(t, false); } },
      { label: "Morse → Text", run: function (t) { return F.morse(t, true); } }]);
  }, F.morse);
  TK.register("rot13-cipher", function (root) {
    textAct(root, "", [{ label: "Apply ROT13", run: function (t) { return F.caesar(t, 13); } }], true);
  }, function (t) { return F.caesar(t, 13); });
  TK.register("caesar-cipher", function (root) {
    var ctl = TK.el('<div class="btn-row"><label class="fld inline"><span>Shift</span><input type="number" class="n" value="3" min="-25" max="25"></label></div>');
    root.appendChild(ctl);
    textAct(root, "", [
      { label: "Shift forward", run: function (t) { return F.caesar(t, parseInt(ctl.querySelector(".n").value, 10) || 0); } },
      { label: "Shift back", run: function (t) { return F.caesar(t, -(parseInt(ctl.querySelector(".n").value, 10) || 0)); } }]);
  }, F.caesar);
  TK.register("markdown-to-html", function (root) { textAct(root, "# Hello\n\nSome **bold** text", [{ label: "Convert to HTML", run: F.mdToHtml }]); }, F.mdToHtml);
  TK.register("html-to-markdown", function (root) { textAct(root, "<h1>Hello</h1><p>Some <strong>bold</strong> text</p>", [{ label: "Convert to Markdown", run: F.htmlToMd }]); }, F.htmlToMd);
})();

// ══ Batch 2 — Developer & Data tools ══
(function () {
  "use strict";
  var B = window.TKB2.F;
  function textAct(root, ph, actions, live) { return TK.textTool(root, { placeholder: ph || "", actions: actions, live: !!live }); }
  function parseCsv(t) {
    var rows = [], row = [], cur = "", inQ = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (inQ) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += c; }
      else if (c === '"') inQ = true;
      else if (c === ",") { row.push(cur); cur = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(cur); cur = ""; if (row.length > 1 || row[0] !== "") rows.push(row); row = []; }
      else cur += c;
    }
    row.push(cur); if (row.length > 1 || row[0] !== "") rows.push(row);
    return rows;
  }
  function csvCell(s) { s = String(s == null ? "" : s); return /[",\n\t]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }

  var D = {
    sortJsonKeys: function (v) {
      if (Array.isArray(v)) return v.map(D.sortJsonKeys);
      if (v && typeof v === "object") { var o = {}; Object.keys(v).sort().forEach(function (k) { o[k] = D.sortJsonKeys(v[k]); }); return o; }
      return v;
    },
    flattenJson: function (v, prefix, out) {
      out = out || {}; prefix = prefix || "";
      if (v && typeof v === "object") {
        var keys = Object.keys(v);
        if (!keys.length) { if (prefix) out[prefix] = v; return out; }
        keys.forEach(function (k) { D.flattenJson(v[k], prefix ? prefix + "." + k : k, out); });
        return out;
      }
      out[prefix] = v; return out;
    },
    unflattenJson: function (o) {
      var out = {};
      Object.keys(o).forEach(function (path) {
        var parts = path.split("."), cur = out;
        parts.forEach(function (p, i) { if (i === parts.length - 1) cur[p] = o[path]; else { cur[p] = cur[p] || {}; cur = cur[p]; } });
      });
      return out;
    },
    jsonToTs: function (t) {
      var data = JSON.parse(t);
      var sample = Array.isArray(data) ? data[0] : data;
      if (!sample || typeof sample !== "object") throw new Error("Expected a JSON object or array of objects.");
      function tsType(v) {
        if (v === null) return "null";
        if (Array.isArray(v)) return (v.length ? tsType(v[0]) : "unknown") + "[]";
        if (typeof v === "object") return "Record<string, unknown>";
        return typeof v === "number" ? "number" : typeof v;
      }
      var lines = Object.keys(sample).map(function (k) { return "  " + k + ": " + tsType(sample[k]) + ";"; });
      return "interface Root {\n" + lines.join("\n") + "\n}";
    },
    jsonSchema: function (t) {
      var data = JSON.parse(t);
      function schema(v) {
        if (v === null) return { type: "null" };
        if (Array.isArray(v)) return { type: "array", items: v.length ? schema(v[0]) : {} };
        if (typeof v === "object") {
          var props = {}; Object.keys(v).forEach(function (k) { props[k] = schema(v[k]); });
          return { type: "object", properties: props, required: Object.keys(v) };
        }
        if (typeof v === "number") return { type: Number.isInteger(v) ? "integer" : "number" };
        return { type: typeof v };
      }
      return JSON.stringify(schema(data), null, 2);
    },
    hexEncode: function (t) { return Array.prototype.map.call(new TextEncoder().encode(t), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(" "); },
    hexDecode: function (t) {
      var hex = t.replace(/[^0-9a-fA-F]/g, "");
      if (hex.length % 2) throw new Error("Hex input must have an even number of digits.");
      var bytes = []; for (var i = 0; i < hex.length; i += 2) bytes.push(parseInt(hex.substr(i, 2), 16));
      return new TextDecoder().decode(new Uint8Array(bytes));
    },
    base32: function (t, decode) {
      var A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
      if (!decode) {
        var bytes = new TextEncoder().encode(t), out = "", bits = 0, val = 0;
        bytes.forEach(function (b) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += A[(val >>> (bits - 5)) & 31]; bits -= 5; } });
        if (bits > 0) out += A[(val << (5 - bits)) & 31];
        while (out.length % 8) out += "=";
        return out;
      }
      var clean = t.toUpperCase().replace(/=+$/, ""), bits2 = 0, val2 = 0, outB = [];
      for (var i = 0; i < clean.length; i++) {
        var idx = A.indexOf(clean[i]); if (idx < 0) continue;
        val2 = (val2 << 5) | idx; bits2 += 5;
        if (bits2 >= 8) { outB.push((val2 >>> (bits2 - 8)) & 255); bits2 -= 8; }
      }
      return new TextDecoder().decode(new Uint8Array(outB));
    },
    asciiCodes: function (t, decode) {
      if (!decode) return Array.from(t).map(function (c) { return c.codePointAt(0); }).join(" ");
      return t.trim().split(/\s+/).map(function (n) { return String.fromCodePoint(parseInt(n, 10)); }).join("");
    },
    unicodeEscape: function (t, decode) {
      if (!decode) return Array.from(t).map(function (c) {
        var cp = c.codePointAt(0);
        return cp < 128 ? c : (cp <= 0xFFFF ? "\\u" + ("0000" + cp.toString(16)).slice(-4) : "\\u{" + cp.toString(16) + "}");
      }).join("");
      return t.replace(/\\u\{([0-9a-fA-F]+)\}/g, function (m, h) { return String.fromCodePoint(parseInt(h, 16)); })
              .replace(/\\u([0-9a-fA-F]{4})/g, function (m, h) { return String.fromCharCode(parseInt(h, 16)); });
    },
    codePoints: function (t) {
      return Array.from(t).map(function (c) { return c + " = U+" + c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"); }).join("\n");
    },
    sqlFormat: function (t) {
      var kw = ["SELECT", "FROM", "WHERE", "GROUP BY", "ORDER BY", "HAVING", "LIMIT", "OFFSET", "INSERT INTO", "VALUES", "UPDATE", "SET", "DELETE", "JOIN", "LEFT JOIN", "RIGHT JOIN", "INNER JOIN", "OUTER JOIN", "ON", "AND", "OR", "UNION ALL", "UNION", "CREATE TABLE"];
      var s = t.replace(/\s+/g, " ").trim();
      kw.forEach(function (k) { s = s.replace(new RegExp("\\b" + k.replace(/ /g, "\\s+") + "\\b", "gi"), "\n" + k); });
      return s.replace(/^\n/, "").replace(/,/g, ",\n  ").replace(/\n\s*\n/g, "\n");
    },
    sqlMinify: function (t) { return t.replace(/--[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim(); },
    xmlFormat: function (t) {
      var doc = new DOMParser().parseFromString(t, "text/xml");
      if (doc.querySelector("parsererror")) throw new Error("That XML is not well-formed.");
      var s = t.replace(/>\s+</g, "><").trim(), depth = 0;
      return s.split(/(?=<)/).filter(Boolean).map(function (part) {
        if (/^<\//.test(part)) depth--;
        var line = "  ".repeat(Math.max(0, depth)) + part.trim();
        if (/^<[^!?/][^>]*[^/]>$/.test(part) && !/<\//.test(part)) depth++;
        return line;
      }).join("\n");
    },
    xmlValidate: function (t) {
      var doc = new DOMParser().parseFromString(t, "text/xml");
      var err = doc.querySelector("parsererror");
      if (err) throw new Error("Invalid XML: " + err.textContent.split("\n")[0]);
      return { out: t, note: "✓ Well-formed XML. Root element: <" + doc.documentElement.tagName + ">" };
    },
    cssMinify: function (t) { return t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{}:;,>])\s*/g, "$1").replace(/;}/g, "}").trim(); },
    cssFormat: function (t) {
      return D.cssMinify(t).replace(/\{/g, " {\n  ").replace(/;/g, ";\n  ").replace(/\}/g, "\n}\n").replace(/\n\s*\n/g, "\n").trim();
    },
    htmlMinify: function (t) { return t.replace(/<!--[\s\S]*?-->/g, "").replace(/>\s+</g, "><").replace(/\s{2,}/g, " ").trim(); },
    yamlStringify: function (v, indent) {
      indent = indent || 0; var pad = "  ".repeat(indent);
      if (Array.isArray(v)) {
        if (!v.length) return "[]";
        return v.map(function (item) {
          if (item && typeof item === "object") return pad + "- " + D.yamlStringify(item, indent + 1).trimStart();
          return pad + "- " + item;
        }).join("\n");
      }
      if (v && typeof v === "object") {
        return Object.keys(v).map(function (k) {
          var val = v[k];
          if (val && typeof val === "object") return pad + k + ":\n" + D.yamlStringify(val, indent + 1);
          return pad + k + ": " + (typeof val === "string" && /[:#\n]/.test(val) ? JSON.stringify(val) : val);
        }).join("\n");
      }
      return String(v);
    },
    yamlParseSimple: function (t) {
      // Flat key: value pairs and one level of nesting via indentation.
      var root = {}, stack = [{ obj: root, indent: -1 }];
      t.split("\n").forEach(function (line) {
        if (!line.trim() || line.trim().startsWith("#")) return;
        var indent = line.length - line.trimStart().length;
        var m = line.trim().match(/^([^:]+):\s*(.*)$/);
        if (!m) throw new Error("Only simple mapping-style YAML is supported (key: value lines).");
        while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
        var parent = stack[stack.length - 1].obj, key = m[1].trim(), val = m[2].trim();
        if (val === "") { var child = {}; parent[key] = child; stack.push({ obj: child, indent: indent }); }
        else {
          var parsed = val;
          if (/^-?\d+(\.\d+)?$/.test(val)) parsed = Number(val);
          else if (val === "true" || val === "false") parsed = val === "true";
          else if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) parsed = val.slice(1, -1);
          parent[key] = parsed;
        }
      });
      return root;
    },
    cronExplain: function (expr) {
      var parts = expr.trim().split(/\s+/);
      if (parts.length !== 5) throw new Error("A cron expression has 5 fields: minute hour day-of-month month day-of-week.");
      var names = ["minute", "hour", "day of month", "month", "day of week"];
      var desc = parts.map(function (p, i) {
        if (p === "*") return "every " + names[i];
        if (/^\*\//.test(p)) return "every " + p.slice(2) + " " + names[i] + "s";
        if (p.indexOf(",") >= 0) return names[i] + " in [" + p + "]";
        if (p.indexOf("-") >= 0) return names[i] + " from " + p.split("-")[0] + " to " + p.split("-")[1];
        return names[i] + " = " + p;
      });
      // Next runs (minute resolution, up to 7 days ahead)
      function matches(field, v, isDow) {
        if (field === "*") return true;
        return field.split(",").some(function (part) {
          if (/^\*\//.test(part)) return v % Number(part.slice(2)) === 0;
          if (part.indexOf("-") >= 0) { var ab = part.split("-"); return v >= Number(ab[0]) && v <= Number(ab[1]); }
          return Number(part) === v || (isDow && Number(part) === 7 && v === 0);
        });
      }
      var next = [], d = new Date(); d.setSeconds(0, 0); d = new Date(d.getTime() + 60000);
      var guard = 0;
      while (next.length < 5 && guard++ < 10080) {
        if (matches(parts[0], d.getMinutes()) && matches(parts[1], d.getHours()) && matches(parts[2], d.getDate()) && matches(parts[3], d.getMonth() + 1) && matches(parts[4], d.getDay(), true)) next.push(d.toLocaleString());
        d = new Date(d.getTime() + 60000);
      }
      return { summary: desc.join("; "), next: next };
    },
    chmod: function (mode) {
      // mode: "755" -> {symbolic, perms}
      var map = { 0: "---", 1: "--x", 2: "-w-", 3: "-wx", 4: "r--", 5: "r-x", 6: "rw-", 7: "rwx" };
      if (!/^[0-7]{3}$/.test(mode)) throw new Error("Enter a 3-digit octal mode like 755.");
      var sym = mode.split("").map(function (d) { return map[d]; }).join("");
      return { octal: mode, symbolic: sym, full: "-" + sym };
    },
    subnet: function (cidr) {
      var m = String(cidr).trim().match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d{1,2})$/);
      if (!m) throw new Error("Enter an IPv4 CIDR like 192.168.1.0/24.");
      var ip = ((+m[1]) << 24 | (+m[2]) << 16 | (+m[3]) << 8 | (+m[4])) >>> 0, bits = +m[5];
      if (bits < 0 || bits > 32 || [m[1], m[2], m[3], m[4]].some(function (o) { return +o > 255; })) throw new Error("Invalid CIDR.");
      var mask = bits === 0 ? 0 : (0xFFFFFFFF << (32 - bits)) >>> 0;
      var net = (ip & mask) >>> 0, bcast = (net | (~mask >>> 0)) >>> 0;
      function str(n) { return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join("."); }
      var hosts = Math.pow(2, 32 - bits);
      return { network: str(net), broadcast: str(bcast), mask: str(mask), firstHost: str(net + (hosts > 2 ? 1 : 0)), lastHost: str(bcast - (hosts > 2 ? 1 : 0)), totalHosts: hosts, usableHosts: Math.max(0, hosts - 2) };
    },
    nanoid: function (len) {
      var A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-", b = new Uint8Array(len);
      crypto.getRandomValues(b);
      return Array.prototype.map.call(b, function (x) { return A[x & 63]; }).join("");
    },
    semverParse: function (v) {
      var m = String(v).trim().replace(/^v/, "").match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/);
      if (!m) throw new Error("Not a valid semantic version (expected X.Y.Z).");
      return { major: +m[1], minor: +m[2], patch: +m[3], prerelease: m[4] || null, build: m[5] || null };
    },
    urlParts: function (t) {
      var u = new URL(t.trim());
      var o = { protocol: u.protocol, host: u.host, hostname: u.hostname, port: u.port || "(default)", pathname: u.pathname, hash: u.hash || "(none)" };
      o.query = {}; u.searchParams.forEach(function (v, k) { o.query[k] = v; });
      return o;
    },
    cleanUrl: function (t) {
      var u = new URL(t.trim());
      var drop = [];
      Array.from(u.searchParams.keys()).forEach(function (k) { if (/^(utm_|fbclid|gclid|dclid|msclkid|mc_|igshid|ref_src)/i.test(k)) drop.push(k); });
      drop.forEach(function (k) { u.searchParams.delete(k); });
      return u.toString();
    },
    parseQuery: function (t) {
      var s = t.trim(); if (s.indexOf("?") >= 0) s = s.split("?")[1];
      if (s.indexOf("#") >= 0) s = s.split("#")[0];
      var p = new URLSearchParams(s), out = [];
      p.forEach(function (v, k) { out.push(k + " = " + v); });
      return out.join("\n");
    },
    utmBuild: function (base, src, med, camp) {
      var u = new URL(base.trim());
      if (src) u.searchParams.set("utm_source", src);
      if (med) u.searchParams.set("utm_medium", med);
      if (camp) u.searchParams.set("utm_campaign", camp);
      return u.toString();
    },
    regexEscape: function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); },
    csvConvert: function (t, from, to) {
      // from/to are single-char delimiters or "\t"; parse with comma-CSV parser after normalising delimiter when from is simple.
      if (from === ",") {
        var rows = parseCsv(t);
        return rows.map(function (r) { return r.map(function (c) { return to === "," ? csvCell(c) : String(c).replace(new RegExp(to === "\t" ? "\t" : "\\" + to, "g"), " "); }).join(to); }).join("\n");
      }
      var rows2 = t.split("\n").filter(function (l) { return l.length; }).map(function (l) { return l.split(from); });
      return rows2.map(function (r) { return r.map(function (c) { return to === "," ? csvCell(c.trim()) : c.trim(); }).join(to); }).join("\n");
    },
    dupRows: function (t) {
      var seen = {}, dups = 0, out = [];
      t.split("\n").forEach(function (l) { if (seen[l]) { dups++; } else { seen[l] = 1; out.push(l); } });
      return { out: out.join("\n"), note: dups + " duplicate row(s) removed." };
    },
    csvStats: function (t) {
      var rows = parseCsv(t);
      if (rows.length < 2) throw new Error("CSV needs a header plus rows.");
      var head = rows[0], out = [];
      head.forEach(function (h, ci) {
        var vals = rows.slice(1).map(function (r) { return r[ci]; });
        var nums = vals.map(Number).filter(function (n, i) { return vals[i] !== "" && !isNaN(n); });
        if (nums.length) {
          var sum = nums.reduce(function (a, b) { return a + b; }, 0);
          out.push(h + ": numeric, count " + nums.length + ", min " + Math.min.apply(null, nums) + ", max " + Math.max.apply(null, nums) + ", mean " + Math.round(sum / nums.length * 100) / 100);
        } else {
          var uniq = {}; vals.forEach(function (v) { uniq[v] = 1; });
          out.push(h + ": text, " + Object.keys(uniq).length + " unique value(s), " + vals.filter(function (v) { return v === ""; }).length + " empty");
        }
      });
      return out.join("\n");
    },
    stats: function (nums) {
      if (!nums.length) throw new Error("Enter some numbers first.");
      var sorted = nums.slice().sort(function (a, b) { return a - b; });
      var sum = nums.reduce(function (a, b) { return a + b; }, 0), mean = sum / nums.length;
      var median = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
      var freq = {}, mode = sorted[0], best = 0;
      nums.forEach(function (n) { freq[n] = (freq[n] || 0) + 1; if (freq[n] > best) { best = freq[n]; mode = n; } });
      var variance = nums.reduce(function (a, n) { return a + Math.pow(n - mean, 2); }, 0) / nums.length;
      function pct(p) { var idx = (sorted.length - 1) * p / 100, lo = Math.floor(idx), hi = Math.ceil(idx); return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo); }
      return { count: nums.length, sum: sum, mean: mean, median: median, mode: mode, min: sorted[0], max: sorted[sorted.length - 1], range: sorted[sorted.length - 1] - sorted[0], variance: variance, stdDev: Math.sqrt(variance), sampleStdDev: nums.length > 1 ? Math.sqrt(nums.reduce(function (a, n) { return a + Math.pow(n - mean, 2); }, 0) / (nums.length - 1)) : 0, q1: pct(25), q3: pct(75), p90: pct(90) };
    }
  };
  window.TKB2.D = D;

  TK.register("json-minifier", function (root) { textAct(root, '{"a": 1}', [{ label: "Minify JSON", run: function (t) { return JSON.stringify(JSON.parse(t)); } }]); }, null);
  TK.register("json-sort-keys", function (root) { textAct(root, '{"b":1,"a":2}', [{ label: "Sort keys", run: function (t) { return JSON.stringify(D.sortJsonKeys(JSON.parse(t)), null, 2); } }]); }, D.sortJsonKeys);
  TK.register("json-flatten", function (root) {
    textAct(root, '{"a":{"b":1}}', [
      { label: "Flatten", run: function (t) { return JSON.stringify(D.flattenJson(JSON.parse(t)), null, 2); } },
      { label: "Unflatten", run: function (t) { return JSON.stringify(D.unflattenJson(JSON.parse(t)), null, 2); } }]);
  }, D.flattenJson);
  TK.register("json-escape", function (root) {
    textAct(root, "", [
      { label: "Escape → JSON string", run: function (t) { return JSON.stringify(t); } },
      { label: "Unescape ← JSON string", run: function (t) { return JSON.parse(t.startsWith('"') ? t : '"' + t + '"'); } }]);
  }, null);
  TK.register("json-to-typescript", function (root) { textAct(root, '{"name":"Asha","age":31}', [{ label: "Generate TypeScript interface", run: D.jsonToTs }]); }, D.jsonToTs);
  TK.register("json-schema-generator", function (root) { textAct(root, '{"name":"Asha","age":31}', [{ label: "Infer JSON Schema", run: D.jsonSchema }]); }, D.jsonSchema);
  TK.register("json-diff", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>JSON A</span><textarea class="a" rows="7"></textarea></label><label class="fld"><span>JSON B</span><textarea class="b" rows="7"></textarea></label><div class="btn-row"><button type="button" class="btn primary go">Compare</button></div><label class="fld"><span>Differences</span><textarea class="out" rows="8" readonly></textarea></label></div>');
    root.appendChild(wrap);
    wrap.querySelector(".go").addEventListener("click", function () {
      var out = wrap.querySelector(".out");
      try {
        var fa = D.flattenJson(JSON.parse(wrap.querySelector(".a").value)), fb = D.flattenJson(JSON.parse(wrap.querySelector(".b").value));
        var diffs = [];
        Object.keys(fa).forEach(function (k) { if (!(k in fb)) diffs.push("- " + k + ": " + JSON.stringify(fa[k])); else if (JSON.stringify(fa[k]) !== JSON.stringify(fb[k])) diffs.push("~ " + k + ": " + JSON.stringify(fa[k]) + " → " + JSON.stringify(fb[k])); });
        Object.keys(fb).forEach(function (k) { if (!(k in fa)) diffs.push("+ " + k + ": " + JSON.stringify(fb[k])); });
        out.value = diffs.length ? diffs.join("\n") : "✓ No differences — the two documents are equal.";
      } catch (e) { out.value = "⚠ " + e.message; }
    });
  }, null);
  TK.register("hex-text-converter", function (root) {
    textAct(root, "Hello or 48 65 6c 6c 6f", [
      { label: "Text → Hex", run: D.hexEncode }, { label: "Hex → Text", run: D.hexDecode }]);
  }, D.hexEncode);
  TK.register("base32-tool", function (root) {
    textAct(root, "", [
      { label: "Encode → Base32", run: function (t) { return D.base32(t, false); } },
      { label: "Decode ← Base32", run: function (t) { return D.base32(t, true); } }]);
  }, D.base32);
  TK.register("ascii-code-converter", function (root) {
    textAct(root, "Hi or 72 105", [
      { label: "Text → ASCII codes", run: function (t) { return D.asciiCodes(t, false); } },
      { label: "ASCII codes → Text", run: function (t) { return D.asciiCodes(t, true); } }]);
  }, D.asciiCodes);
  TK.register("unicode-escape-converter", function (root) {
    textAct(root, "", [
      { label: "Text → \\u escapes", run: function (t) { return D.unicodeEscape(t, false); } },
      { label: "Escapes → Text", run: function (t) { return D.unicodeEscape(t, true); } }]);
  }, D.unicodeEscape);
  TK.register("unicode-code-points", function (root) { textAct(root, "Aé✓", [{ label: "List code points", run: D.codePoints }]); }, D.codePoints);
  TK.register("sql-formatter", function (root) {
    textAct(root, "select id, name from users where age > 30 order by name", [
      { label: "Format SQL", run: D.sqlFormat }, { label: "Minify SQL", run: D.sqlMinify }]);
  }, D.sqlFormat);
  TK.register("xml-formatter", function (root) {
    textAct(root, "<root><item>1</item></root>", [
      { label: "Format XML", run: D.xmlFormat }, { label: "Validate only", run: D.xmlValidate }]);
  }, D.xmlFormat);
  TK.register("css-minifier-formatter", function (root) {
    textAct(root, "a { color: red; }", [
      { label: "Minify CSS", run: D.cssMinify }, { label: "Format CSS", run: D.cssFormat }]);
  }, D.cssMinify);
  TK.register("html-minifier", function (root) { textAct(root, "<p> Hello </p>", [{ label: "Minify HTML", run: D.htmlMinify }]); }, D.htmlMinify);
  TK.register("yaml-json-converter", function (root) {
    textAct(root, "name: Asha\nage: 31", [
      { label: "YAML → JSON", run: function (t) { return JSON.stringify(D.yamlParseSimple(t), null, 2); } },
      { label: "JSON → YAML", run: function (t) { return D.yamlStringify(JSON.parse(t)); } }]);
  }, D.yamlStringify);
  TK.register("cron-explainer", function (root) {
    textAct(root, "*/15 9-17 * * 1-5", [{ label: "Explain cron", run: function (t) {
      var r = D.cronExplain(t);
      return { out: r.summary + "\n\nNext runs:\n" + r.next.join("\n"), note: "" };
    } }]);
  }, D.cronExplain);
  TK.register("chmod-calculator", function (root) {
    textAct(root, "755", [{ label: "Decode octal mode", run: function (t) {
      var r = D.chmod(t.trim());
      return "Octal: " + r.octal + "\nSymbolic: " + r.symbolic + "\nAs ls -l: " + r.full + "\n(owner / group / others)";
    } }]);
  }, D.chmod);
  TK.register("subnet-calculator", function (root) {
    textAct(root, "192.168.1.0/24", [{ label: "Calculate subnet", run: function (t) {
      var r = D.subnet(t);
      return "Network:    " + r.network + "\nBroadcast:  " + r.broadcast + "\nNetmask:    " + r.mask + "\nFirst host: " + r.firstHost + "\nLast host:  " + r.lastHost + "\nTotal addresses: " + r.totalHosts + "\nUsable hosts:    " + r.usableHosts;
    } }]);
  }, D.subnet);
  TK.register("nanoid-generator", function (root) {
    var ctl = TK.el('<div class="btn-row"><label class="fld inline"><span>Length</span><input type="number" class="n" value="21" min="4" max="128"></label><label class="fld inline"><span>Count</span><input type="number" class="c" value="5" min="1" max="100"></label></div>');
    root.appendChild(ctl);
    textAct(root, "", [{ label: "Generate Nano IDs", run: function () {
      var len = Math.max(4, Math.min(128, parseInt(ctl.querySelector(".n").value, 10) || 21)), cnt = Math.max(1, Math.min(100, parseInt(ctl.querySelector(".c").value, 10) || 1)), out = [];
      for (var i = 0; i < cnt; i++) out.push(D.nanoid(len));
      return out.join("\n");
    } }]);
  }, D.nanoid);
  TK.register("semver-tool", function (root) {
    textAct(root, "1.2.3", [
      { label: "Parse version", run: function (t) { var r = D.semverParse(t); return JSON.stringify(r, null, 2); } },
      { label: "Bump major", run: function (t) { var r = D.semverParse(t); return (r.major + 1) + ".0.0"; } },
      { label: "Bump minor", run: function (t) { var r = D.semverParse(t); return r.major + "." + (r.minor + 1) + ".0"; } },
      { label: "Bump patch", run: function (t) { var r = D.semverParse(t); return r.major + "." + r.minor + "." + (r.patch + 1); } }]);
  }, D.semverParse);
  TK.register("url-parser", function (root) { textAct(root, "https://example.com:8080/path?a=1#top", [{ label: "Parse URL", run: function (t) { return JSON.stringify(D.urlParts(t), null, 2); } }]); }, D.urlParts);
  TK.register("url-cleaner", function (root) { textAct(root, "https://example.com/?utm_source=x&id=7", [{ label: "Strip tracking parameters", run: D.cleanUrl }]); }, D.cleanUrl);
  TK.register("query-string-tools", function (root) {
    textAct(root, "?name=Asha&city=Pune", [
      { label: "Parse query string", run: D.parseQuery },
      { label: "Build from lines (key=value)", run: function (t) {
        var p = new URLSearchParams();
        t.split("\n").forEach(function (l) { var i = l.indexOf("="); if (i > 0) p.set(l.slice(0, i).trim(), l.slice(i + 1).trim()); });
        return "?" + p.toString();
      } }]);
  }, D.parseQuery);
  TK.register("utm-builder", function (root) {
    var ctl = TK.el('<div class="btn-row"><label class="fld grow"><span>utm_source</span><input class="s" value="newsletter"></label><label class="fld grow"><span>utm_medium</span><input class="m" value="email"></label><label class="fld grow"><span>utm_campaign</span><input class="c" value="launch"></label></div>');
    root.appendChild(ctl);
    textAct(root, "https://example.com/landing", [{ label: "Build campaign URL", run: function (t) {
      return D.utmBuild(t, ctl.querySelector(".s").value, ctl.querySelector(".m").value, ctl.querySelector(".c").value);
    } }]);
  }, D.utmBuild);
  TK.register("regex-escape", function (root) { textAct(root, "a+b (test).", [{ label: "Escape for regex", run: D.regexEscape }]); }, D.regexEscape);
  TK.register("regex-extractor", function (root) {
    var ctl = TK.el('<div class="btn-row"><label class="fld grow"><span>Pattern</span><input class="pat" value="\\d+"></label><label class="fld"><span>Flags</span><input class="flags" value="g" size="4"></label></div>');
    root.appendChild(ctl);
    textAct(root, "Order 42, item 7, total 99", [{ label: "Extract all matches", run: function (t) {
      var re = new RegExp(ctl.querySelector(".pat").value, ctl.querySelector(".flags").value || "g");
      var out = [], m, guard = 0;
      if (re.global) { while ((m = re.exec(t)) && guard++ < 1000) { out.push(m[0]); if (m[0] === "") re.lastIndex++; } }
      else { m = t.match(re); if (m) out.push(m[0]); }
      return { out: out.join("\n"), note: out.length + " match(es)." };
    } }]);
  }, null);
  TK.register("git-branch-generator", function (root) {
    textAct(root, "PROJ-123 Fix Login Redirect Loop!", [{ label: "Make branch name", run: function (t) {
      var slug = t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);
      return "feature/" + slug;
    } }]);
  }, null);
  TK.register("gitignore-generator", function (root) {
    var T = {
      "Node": "node_modules/\nnpm-debug.log*\ndist/\n.env\n",
      "Python": "__pycache__/\n*.py[cod]\n.venv/\n.env\n.pytest_cache/\n",
      "Java": "target/\n*.class\n.gradle/\nbuild/\n",
      "Go": "bin/\n*.exe\n*.test\n",
      "Rust": "target/\nCargo.lock\n",
      "macOS": ".DS_Store\n.AppleDouble\n",
      "Windows": "Thumbs.db\nDesktop.ini\n",
      "VS Code": ".vscode/*\n!.vscode/extensions.json\n",
      "JetBrains": ".idea/\n*.iml\nout/\n"
    };
    var wrap = TK.el('<div><div class="btn-row">' + Object.keys(T).map(function (k) { return '<label class="chk"><input type="checkbox" value="' + k + '"> ' + k + "</label>"; }).join("") + '</div><div class="btn-row"><button type="button" class="btn primary go">Generate .gitignore</button></div><label class="fld"><span>.gitignore</span><textarea class="out" rows="10" readonly></textarea></label></div>');
    root.appendChild(wrap);
    wrap.querySelector(".go").addEventListener("click", function () {
      var parts = [];
      wrap.querySelectorAll("input:checked").forEach(function (cb) { parts.push("# " + cb.value + "\n" + T[cb.value]); });
      wrap.querySelector(".out").value = parts.join("\n") || "# Select at least one template above.";
    });
  }, null);
  TK.register("http-status-reference", function (root) {
    var codes = [[200, "OK — the request succeeded"], [201, "Created — a resource was created"], [204, "No Content — success, nothing to return"], [301, "Moved Permanently — use the new URL"], [302, "Found — temporary redirect"], [304, "Not Modified — use the cached copy"], [400, "Bad Request — the server could not parse it"], [401, "Unauthorized — sign-in required"], [403, "Forbidden — signed in but not allowed"], [404, "Not Found — no such resource"], [405, "Method Not Allowed"], [409, "Conflict — e.g. a duplicate or version clash"], [422, "Unprocessable Entity — validation failed"], [429, "Too Many Requests — rate limited"], [500, "Internal Server Error"], [502, "Bad Gateway"], [503, "Service Unavailable"], [504, "Gateway Timeout"]];
    var wrap = TK.el('<div><label class="fld"><span>Search by code or word</span><input class="q" placeholder="e.g. 404 or redirect"></label><div class="stat-grid out"></div></div>');
    root.appendChild(wrap);
    var q = wrap.querySelector(".q"), out = wrap.querySelector(".out");
    function render() {
      var needle = q.value.trim().toLowerCase();
      out.innerHTML = codes.filter(function (c) { return !needle || String(c[0]).includes(needle) || c[1].toLowerCase().includes(needle); })
        .map(function (c) { return '<div class="stat"><strong>' + c[0] + "</strong><span>" + TK.esc(c[1]) + "</span></div>"; }).join("") || '<div class="stat"><strong>—</strong><span>No match</span></div>';
    }
    q.addEventListener("input", render); render();
  }, null);
  TK.register("mime-type-lookup", function (root) {
    var M = { html: "text/html", css: "text/css", js: "text/javascript", json: "application/json", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", svg: "image/svg+xml", webp: "image/webp", avif: "image/avif", ico: "image/x-icon", pdf: "application/pdf", zip: "application/zip", mp3: "audio/mpeg", wav: "audio/wav", mp4: "video/mp4", webm: "video/webm", txt: "text/plain", csv: "text/csv", xml: "application/xml", wasm: "application/wasm", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
    textAct(root, "png", [{ label: "Look up MIME type", run: function (t) {
      var k = t.trim().toLowerCase().replace(/^\./, "");
      if (M[k]) return k + " → " + M[k];
      var rev = Object.keys(M).filter(function (e) { return M[e] === t.trim().toLowerCase(); });
      if (rev.length) return t.trim() + " → ." + rev.join(", .");
      throw new Error("Not in the built-in table — try png, jpg, pdf, mp4, wasm…");
    } }]);
  }, null);

  // ── Data tools ──
  TK.register("tsv-csv-converter", function (root) {
    textAct(root, "", [
      { label: "TSV → CSV", run: function (t) { return D.csvConvert(t, "\t", ","); } },
      { label: "CSV → TSV", run: function (t) { return D.csvConvert(t, ",", "\t"); } }]);
  }, D.csvConvert);
  TK.register("csv-delimiter-converter", function (root) {
    textAct(root, "a;b;c\n1;2;3", [
      { label: "Semicolon → Comma", run: function (t) { return D.csvConvert(t, ";", ","); } },
      { label: "Comma → Semicolon", run: function (t) { return D.csvConvert(t, ",", ";"); } },
      { label: "Pipe → Comma", run: function (t) { return D.csvConvert(t, "|", ","); } },
      { label: "Comma → Pipe", run: function (t) { return D.csvConvert(t, ",", "|"); } }]);
  }, null);
  TK.register("duplicate-row-finder", function (root) {
    textAct(root, "a,b\n1,2\n1,2", [{ label: "Remove duplicate rows", run: function (t) { return D.dupRows(t); } }]);
  }, D.dupRows);
  TK.register("csv-analyzer", function (root) { textAct(root, "name,age\nAsha,31\nRavi,28", [{ label: "Analyse columns", run: D.csvStats }]); }, D.csvStats);
  TK.register("statistics-calculator", function (root) {
    textAct(root, "4, 8, 15, 16, 23, 42", [{ label: "Calculate statistics", run: function (t) {
      var s = D.stats((t.match(/-?\d+(?:\.\d+)?/g) || []).map(Number));
      return Object.keys(s).map(function (k) { return k + ": " + (typeof s[k] === "number" ? Math.round(s[k] * 10000) / 10000 : s[k]); }).join("\n");
    } }]);
  }, D.stats);
  TK.register("standard-deviation-calculator", function (root) {
    textAct(root, "4, 8, 15, 16, 23, 42", [{ label: "Calculate", run: function (t) {
      var s = D.stats((t.match(/-?\d+(?:\.\d+)?/g) || []).map(Number));
      return "Population std dev: " + s.stdDev.toFixed(4) + "\nSample std dev:     " + s.sampleStdDev.toFixed(4) + "\nVariance (pop.):    " + s.variance.toFixed(4) + "\nMean:               " + s.mean.toFixed(4);
    } }]);
  }, null);
  TK.register("percentile-calculator", function (root) {
    textAct(root, "4, 8, 15, 16, 23, 42", [{ label: "Calculate quartiles", run: function (t) {
      var s = D.stats((t.match(/-?\d+(?:\.\d+)?/g) || []).map(Number));
      return "Q1 (25th): " + s.q1 + "\nMedian (50th): " + s.median + "\nQ3 (75th): " + s.q3 + "\nP90: " + s.p90 + "\nIQR: " + (s.q3 - s.q1);
    } }]);
  }, null);
  TK.register("csv-to-sql", function (root) {
    textAct(root, "id,name\n1,Asha\n2,Ravi", [{ label: "Generate SQL INSERTs", run: function (t) {
      var rows = parseCsv(t); if (rows.length < 2) throw new Error("CSV needs a header plus rows.");
      var head = rows[0];
      return rows.slice(1).map(function (r) {
        return "INSERT INTO my_table (" + head.join(", ") + ") VALUES (" + r.map(function (c) { return isNaN(Number(c)) || c === "" ? "'" + String(c).replace(/'/g, "''") + "'" : c; }).join(", ") + ");";
      }).join("\n");
    } }]);
  }, null);
  TK.register("sql-in-clause", function (root) {
    textAct(root, "apple\nbanana\n42", [{ label: "Build IN clause", run: function (t) {
      var vals = t.split(/[\n,]/).map(function (s) { return s.trim(); }).filter(Boolean);
      return "IN (" + vals.map(function (v) { return isNaN(Number(v)) ? "'" + v.replace(/'/g, "''") + "'" : v; }).join(", ") + ")";
    } }]);
  }, null);
  TK.register("mock-data-generator", function (root) {
    var ctl = TK.el('<div class="btn-row"><label class="fld inline"><span>Rows</span><input type="number" class="n" value="5" min="1" max="200"></label></div>');
    root.appendChild(ctl);
    textAct(root, "", [{ label: "Generate mock users (JSON)", run: function () {
      var first = ["Asha", "Ravi", "Meera", "Kiran", "Divya", "Arjun", "Priya", "Vikram", "Sana", "Rohan"], last = ["Sharma", "Patel", "Iyer", "Khan", "Reddy", "Nair", "Gupta", "Singh"], cities = ["Pune", "Goa", "Delhi", "Jaipur", "Kochi", "Surat"];
      var n = Math.max(1, Math.min(200, parseInt(ctl.querySelector(".n").value, 10) || 5)), out = [];
      for (var i = 0; i < n; i++) {
        var f = first[Math.floor(Math.random() * first.length)], l = last[Math.floor(Math.random() * last.length)];
        out.push({ id: i + 1, name: f + " " + l, email: (f + "." + l + "@example.com").toLowerCase(), city: cities[Math.floor(Math.random() * cities.length)], age: 18 + Math.floor(Math.random() * 50) });
      }
      return JSON.stringify(out, null, 2);
    } }]);
  }, null);
})();

// ══ Batch 2 — Calculators, converters, design, business, security, social, career, image, PDF, media, file ══
(function () {
  "use strict";
  var inr = function (n) { return "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 }); };
  var num = function (n, d) { return Number(n).toLocaleString("en-IN", { maximumFractionDigits: d == null ? 4 : d }); };
  function calc(root, fields, compute) { return TK.calcTool(root, fields, compute); }

  var C = {
    compound: function (p, rate, years, perYear, add) {
      var r = rate / 100 / perYear, n = perYear * years;
      var fv = p * Math.pow(1 + r, n) + (add ? add * ((Math.pow(1 + r, n) - 1) / r) * (r ? 1 : 0) * (add ? 1 : 0) : 0);
      if (add && r === 0) fv = p + add * n;
      else if (add) fv = p * Math.pow(1 + r, n) + add * ((Math.pow(1 + r, n) - 1) / r);
      return { value: fv, interest: fv - p - (add ? add * n : 0) };
    },
    fd: function (p, rate, years) { var v = p * Math.pow(1 + rate / 400, years * 4); return { value: v, interest: v - p }; },
    rd: function (monthly, rate, months) {
      var total = 0; for (var i = 0; i < months; i++) { var rem = months - i; total += monthly * Math.pow(1 + rate / 400, rem / 3); }
      return { value: total, invested: monthly * months, interest: total - monthly * months };
    },
    cagr: function (start, end, years) { return (Math.pow(end / start, 1 / years) - 1) * 100; },
    discount: function (price, pcts) {
      var p = price; pcts.forEach(function (d) { p = p * (1 - d / 100); });
      return { final: p, saved: price - p, effective: (1 - p / price) * 100 };
    },
    ratio: function (a, b) {
      function gcd(x, y) { return y ? gcd(y, x % y) : x; }
      var g = gcd(Math.round(a), Math.round(b)) || 1;
      return { simplified: (a / g) + " : " + (b / g), decimal: b ? a / b : 0 };
    },
    gcdLcm: function (a, b) {
      function gcd(x, y) { return y ? gcd(y, x % y) : x; }
      var g = gcd(Math.abs(a), Math.abs(b));
      return { gcd: g, lcm: g ? Math.abs(a * b) / g : 0 };
    },
    factorial: function (n) {
      if (n < 0 || n > 500 || Math.floor(n) !== n) throw new Error("Enter a whole number between 0 and 500.");
      var r = 1n; for (var i = 2n; i <= BigInt(n); i++) r *= i;
      return r.toString();
    },
    isPrime: function (n) {
      if (n < 2) return false;
      for (var i = 2; i * i <= n; i++) if (n % i === 0) return false;
      return true;
    },
    primeInfo: function (n) {
      var factors = [], x = n;
      for (var i = 2; i * i <= x; i++) { while (x % i === 0) { factors.push(i); x /= i; } }
      if (x > 1) factors.push(x);
      var next = n + 1; while (!C.isPrime(next)) next++;
      return { prime: C.isPrime(n), factors: factors, nextPrime: next };
    },
    roman: function (n, toRoman) {
      if (toRoman) {
        if (n < 1 || n > 3999) throw new Error("Range is 1–3999.");
        var table = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]], out = "";
        table.forEach(function (p) { while (n >= p[0]) { out += p[1]; n -= p[0]; } });
        return out;
      }
      var vals = { M: 1000, D: 500, C: 100, L: 50, X: 10, V: 5, I: 1 }, s = String(n).toUpperCase(), total = 0;
      for (var i = 0; i < s.length; i++) { var cur = vals[s[i]]; if (!cur) throw new Error("Invalid Roman numeral."); var nxt = vals[s[i + 1]] || 0; total += nxt > cur ? -cur : cur; }
      return total;
    },
    numberWords: function (n) {
      var ones = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
      var tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
      function two(x) { return x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? "-" + ones[x % 10] : ""); }
      function three(x) { return (Math.floor(x / 100) ? ones[Math.floor(x / 100)] + " hundred" + (x % 100 ? " " : "") : "") + (x % 100 ? two(x % 100) : ""); }
      if (n === 0) return "zero";
      if (n < 0) return "minus " + C.numberWords(-n);
      if (n > 999999999) throw new Error("Up to 999,999,999 supported.");
      var parts = [];
      var cr = Math.floor(n / 10000000); if (cr) { parts.push(three(cr) + " crore"); n %= 10000000; }
      var lk = Math.floor(n / 100000); if (lk) { parts.push(two(lk) + " lakh"); n %= 100000; }
      var th = Math.floor(n / 1000); if (th) { parts.push(two(th) + " thousand"); n %= 1000; }
      if (n) parts.push(three(n));
      return parts.join(" ");
    },
    fraction: function (a, b, c, d, op) {
      var n, dn;
      if (op === "add") { n = a * d + c * b; dn = b * d; }
      else if (op === "sub") { n = a * d - c * b; dn = b * d; }
      else if (op === "mul") { n = a * c; dn = b * d; }
      else { if (c === 0) throw new Error("Cannot divide by a zero fraction."); n = a * d; dn = b * c; }
      function gcd(x, y) { return y ? gcd(y, x % y) : x; }
      var g = gcd(Math.abs(n), Math.abs(dn)) || 1;
      return { n: n / g, d: dn / g, decimal: dn ? n / dn : 0 };
    },
    quadratic: function (a, b, c) {
      if (a === 0) throw new Error("a cannot be zero.");
      var disc = b * b - 4 * a * c;
      if (disc >= 0) { var s = Math.sqrt(disc); return { real: true, x1: (-b + s) / (2 * a), x2: (-b - s) / (2 * a), disc: disc }; }
      var re = -b / (2 * a), im = Math.sqrt(-disc) / (2 * a);
      return { real: false, x1: re + " + " + im + "i", x2: re + " - " + im + "i", disc: disc };
    },
    workingDays: function (aStr, bStr) {
      var a = new Date(aStr + "T00:00:00"), b = new Date(bStr + "T00:00:00");
      if (isNaN(a) || isNaN(b)) throw new Error("Pick both dates.");
      if (b < a) { var x = a; a = b; b = x; }
      var total = 0, work = 0, d = new Date(a);
      while (d <= b) { total++; var day = d.getDay(); if (day !== 0 && day !== 6) work++; d.setDate(d.getDate() + 1); }
      return { total: total, working: work, weekend: total - work };
    },
    addDays: function (dateStr, n) {
      var d = new Date(dateStr + "T00:00:00"); if (isNaN(d)) throw new Error("Pick a date.");
      d.setDate(d.getDate() + n);
      return d;
    },
    weekNumber: function (dateStr) {
      var d = new Date(dateStr + "T00:00:00"); if (isNaN(d)) throw new Error("Pick a date.");
      var start = new Date(d.getFullYear(), 0, 1);
      var dayOfYear = Math.floor((d - start) / 86400000) + 1;
      var target = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
      var dayNr = (target.getUTCDay() + 6) % 7;
      target.setUTCDate(target.getUTCDate() - dayNr + 3);
      var firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4));
      var fday = (firstThursday.getUTCDay() + 6) % 7;
      firstThursday.setUTCDate(firstThursday.getUTCDate() - fday + 3);
      var week = 1 + Math.round((target - firstThursday) / (7 * 86400000));
      return { week: week, dayOfYear: dayOfYear, dayName: d.toLocaleDateString("en-IN", { weekday: "long" }) };
    },
    tdee: function (weight, height, age, sex, activity) {
      var bmr = 10 * weight + 6.25 * height - 5 * age + (sex === "male" ? 5 : -161);
      return { bmr: Math.round(bmr), tdee: Math.round(bmr * activity), lose: Math.round(bmr * activity) - 500, gain: Math.round(bmr * activity) + 500 };
    },
    margin: function (cost, price) {
      var profit = price - cost;
      return { profit: profit, margin: cost ? profit / price * 100 : 0, markup: cost ? profit / cost * 100 : 0 };
    },
    breakeven: function (fixed, price, variable) {
      var contrib = price - variable;
      if (contrib <= 0) throw new Error("Price must exceed variable cost per unit.");
      var units = Math.ceil(fixed / contrib);
      return { units: units, revenue: units * price, contribution: contrib };
    },
    roi: function (gain, cost, years) {
      var r = (gain - cost) / cost * 100;
      return { roi: r, annualised: years > 0 ? (Math.pow(gain / cost, 1 / years) - 1) * 100 : r };
    }
  };
  window.TKB2.C = C;

  // Per-unit converter pages (shared engine, each page genuinely converts its family)
  var UNITS = {
    "length-converter": { label: "Length", units: { Millimetres: 0.001, Centimetres: 0.01, Metres: 1, Kilometres: 1000, Inches: 0.0254, Feet: 0.3048, Yards: 0.9144, Miles: 1609.344 }, defFrom: "Kilometres", defTo: "Miles" },
    "weight-converter": { label: "Weight", units: { Grams: 0.001, Kilograms: 1, Tonnes: 1000, Pounds: 0.45359237, Ounces: 0.0283495231, Stones: 6.35029318 }, defFrom: "Kilograms", defTo: "Pounds" },
    "temperature-converter": { label: "Temperature", units: null, defFrom: "Celsius", defTo: "Fahrenheit" },
    "speed-converter": { label: "Speed", units: { "Metres/second": 1, "km/h": 0.277777778, mph: 0.44704, Knots: 0.514444444, "Feet/second": 0.3048 }, defFrom: "km/h", defTo: "mph" },
    "area-converter": { label: "Area", units: { "Sq centimetres": 0.0001, "Sq metres": 1, "Sq kilometres": 1e6, "Sq feet": 0.09290304, Acres: 4046.8564224, Hectares: 10000 }, defFrom: "Sq feet", defTo: "Sq metres" },
    "volume-converter": { label: "Volume", units: { Millilitres: 0.001, Litres: 1, "Cubic metres": 1000, "US gallons": 3.785411784, Cups: 0.236588236, "Fluid ounces": 0.0295735296 }, defFrom: "Litres", defTo: "US gallons" },
    "data-storage-converter": { label: "Data storage", units: { Bytes: 1, Kilobytes: 1024, Megabytes: 1048576, Gigabytes: 1073741824, Terabytes: 1099511627776 }, defFrom: "Megabytes", defTo: "Gigabytes" },
    "time-duration-converter": { label: "Time", units: { Seconds: 1, Minutes: 60, Hours: 3600, Days: 86400, Weeks: 604800, Years: 31557600 }, defFrom: "Hours", defTo: "Minutes" },
    "pressure-converter": { label: "Pressure", units: { Pascals: 1, Kilopascals: 1000, Bar: 100000, PSI: 6894.757, Atmospheres: 101325 }, defFrom: "Bar", defTo: "PSI" },
    "energy-converter": { label: "Energy", units: { Joules: 1, Kilojoules: 1000, Calories: 4.184, Kilocalories: 4184, "kWh": 3600000, BTU: 1055.05585 }, defFrom: "Kilocalories", defTo: "Kilojoules" }
  };
  function convertUnitCfg(cfg, value, from, to) {
    if (!cfg.units) { // temperature
      var c = from === "Celsius" ? value : from === "Fahrenheit" ? (value - 32) * 5 / 9 : value - 273.15;
      return to === "Celsius" ? c : to === "Fahrenheit" ? c * 9 / 5 + 32 : c + 273.15;
    }
    return value * cfg.units[from] / cfg.units[to];
  }
  C.convertUnitCfg = convertUnitCfg;
  Object.keys(UNITS).forEach(function (id) {
    var cfg = UNITS[id];
    var names = cfg.units ? Object.keys(cfg.units) : ["Celsius", "Fahrenheit", "Kelvin"];
    TK.register(id, function (root) {
      calc(root, [
        { id: "v", label: "Value", def: 1, step: 0.01 },
        { id: "from", label: "From", type: "select", def: cfg.defFrom, options: names.map(function (u) { return { v: u, t: u }; }) },
        { id: "to", label: "To", type: "select", def: cfg.defTo, options: names.map(function (u) { return { v: u, t: u }; }) }
      ], function (v) {
        var r = convertUnitCfg(cfg, v.v, v.from, v.to);
        return "<p class='big'>" + v.v + " " + TK.esc(v.from) + " = <strong>" + num(r, 6) + " " + TK.esc(v.to) + "</strong></p>";
      });
    }, function (value, from, to) { return convertUnitCfg(cfg, value, from, to); });
  });

  // Calculators
  TK.register("compound-interest-calculator", function (root) {
    calc(root, [{ id: "p", label: "Principal (₹)", def: 100000 }, { id: "r", label: "Rate (% / year)", def: 8, step: 0.1 }, { id: "y", label: "Years", def: 10 }, { id: "m", label: "Monthly addition (₹)", def: 0 }], function (v) {
      var x = C.compound(v.p, v.r, v.y, 12, v.m);
      return "<p class='big'>Maturity: <strong>" + inr(x.value) + "</strong></p><p>Interest earned: " + inr(x.interest) + "</p>";
    });
  }, C.compound);
  TK.register("simple-interest-calculator", function (root) {
    calc(root, [{ id: "p", label: "Principal (₹)", def: 100000 }, { id: "r", label: "Rate (% / year)", def: 7, step: 0.1 }, { id: "y", label: "Years", def: 3 }], function (v) {
      var i = v.p * v.r * v.y / 100;
      return "<p class='big'>Interest: <strong>" + inr(i) + "</strong></p><p>Total: " + inr(v.p + i) + "</p>";
    });
  }, function (p, r, y) { return p * r * y / 100; });
  TK.register("fd-calculator", function (root) {
    calc(root, [{ id: "p", label: "Deposit (₹)", def: 200000 }, { id: "r", label: "Rate (% / year)", def: 6.5, step: 0.05 }, { id: "y", label: "Years", def: 5 }], function (v) {
      var x = C.fd(v.p, v.r, v.y);
      return "<p class='big'>Maturity (quarterly compounding): <strong>" + inr(x.value) + "</strong></p><p>Interest: " + inr(x.interest) + "</p>";
    });
  }, C.fd);
  TK.register("rd-calculator", function (root) {
    calc(root, [{ id: "m", label: "Monthly deposit (₹)", def: 5000 }, { id: "r", label: "Rate (% / year)", def: 6.5, step: 0.05 }, { id: "mo", label: "Months", def: 60 }], function (v) {
      var x = C.rd(v.m, v.r, Math.round(v.mo));
      return "<p class='big'>Maturity: <strong>" + inr(x.value) + "</strong></p><p>Invested: " + inr(x.invested) + " · Interest: " + inr(x.interest) + "</p>";
    });
  }, C.rd);
  TK.register("cagr-calculator", function (root) {
    calc(root, [{ id: "s", label: "Starting value (₹)", def: 100000 }, { id: "e", label: "Ending value (₹)", def: 200000 }, { id: "y", label: "Years", def: 5 }], function (v) {
      return "<p class='big'>CAGR: <strong>" + C.cagr(v.s, v.e, v.y).toFixed(2) + "%</strong> per year</p>";
    });
  }, C.cagr);
  TK.register("mortgage-calculator", function (root) {
    calc(root, [{ id: "p", label: "Home loan amount (₹)", def: 5000000 }, { id: "r", label: "Rate (% / year)", def: 8.5, step: 0.05 }, { id: "y", label: "Tenure (years)", def: 20 }], function (v) {
      var r = v.r / 1200, n = Math.round(v.y * 12), emi = r === 0 ? v.p / n : v.p * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
      return "<p class='big'>Monthly payment: <strong>" + inr(emi) + "</strong></p><p>Total interest: " + inr(emi * n - v.p) + "</p><p>Total payment: " + inr(emi * n) + "</p>";
    });
  }, null);
  TK.register("discount-calculator", function (root) {
    calc(root, [{ id: "p", label: "Original price (₹)", def: 2000 }, { id: "d1", label: "Discount 1 (%)", def: 20 }, { id: "d2", label: "Extra discount 2 (%)", def: 0 }], function (v) {
      var x = C.discount(v.p, [v.d1, v.d2].filter(function (d) { return d > 0; }));
      return "<p class='big'>You pay: <strong>" + inr(x.final) + "</strong></p><p>You save: " + inr(x.saved) + " (effective " + x.effective.toFixed(1) + "% off)</p>";
    });
  }, C.discount);
  TK.register("tip-calculator", function (root) {
    calc(root, [{ id: "b", label: "Bill amount (₹)", def: 1500 }, { id: "t", label: "Tip (%)", def: 10 }, { id: "n", label: "People splitting", def: 2, min: 1 }], function (v) {
      var tip = v.b * v.t / 100, total = v.b + tip;
      return "<p class='big'>Per person: <strong>" + inr(total / Math.max(1, v.n)) + "</strong></p><p>Tip: " + inr(tip) + " · Total: " + inr(total) + "</p>";
    });
  }, null);
  TK.register("split-bill-calculator", function (root) {
    calc(root, [{ id: "b", label: "Total bill (₹)", def: 2400 }, { id: "t", label: "Tip (%)", def: 0 }, { id: "n", label: "People", def: 4, min: 1 }], function (v) {
      var total = v.b * (1 + v.t / 100);
      return "<p class='big'>Each pays: <strong>" + inr(total / Math.max(1, v.n)) + "</strong></p><p>Total with tip: " + inr(total) + "</p>";
    });
  }, null);
  TK.register("ratio-calculator", function (root) {
    calc(root, [{ id: "a", label: "A", def: 4 }, { id: "b", label: "B", def: 6 }], function (v) {
      var x = C.ratio(v.a, v.b);
      return "<p class='big'>Simplified: <strong>" + x.simplified + "</strong></p><p>As decimal: " + x.decimal.toFixed(4) + "</p>";
    });
  }, C.ratio);
  TK.register("average-calculator", function (root) {
    TK.textTool(root, { placeholder: "10, 20, 30…", actions: [{ label: "Calculate average", run: function (t) {
      var nums = (t.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
      if (!nums.length) throw new Error("Enter some numbers.");
      var sum = nums.reduce(function (a, b) { return a + b; }, 0);
      return "Count: " + nums.length + "\nSum: " + sum + "\nMean: " + (sum / nums.length) + "\nMin: " + Math.min.apply(null, nums) + "\nMax: " + Math.max.apply(null, nums);
    } }] });
  }, null);
  TK.register("gcd-lcm-calculator", function (root) {
    calc(root, [{ id: "a", label: "First number", def: 12 }, { id: "b", label: "Second number", def: 18 }], function (v) {
      var x = C.gcdLcm(Math.round(v.a), Math.round(v.b));
      return "<p class='big'>GCD: <strong>" + x.gcd + "</strong> · LCM: <strong>" + x.lcm + "</strong></p>";
    });
  }, C.gcdLcm);
  TK.register("factorial-calculator", function (root) {
    calc(root, [{ id: "n", label: "n (0–500)", def: 10, min: 0 }], function (v) {
      return "<p class='big'>" + Math.round(v.n) + "! = <strong>" + C.factorial(Math.round(v.n)) + "</strong></p>";
    });
  }, C.factorial);
  TK.register("prime-checker", function (root) {
    calc(root, [{ id: "n", label: "Number", def: 97, min: 0 }], function (v) {
      var n = Math.round(v.n), x = C.primeInfo(n);
      return "<p class='big'>" + n + " is <strong>" + (x.prime ? "prime" : "not prime") + "</strong></p><p>Prime factors: " + (x.factors.join(" × ") || "—") + "</p><p>Next prime: " + x.nextPrime + "</p>";
    });
  }, C.primeInfo);
  TK.register("roman-numeral-converter", function (root) {
    TK.textTool(root, { placeholder: "2026 or MMXXVI", actions: [
      { label: "Number → Roman", run: function (t) { return C.roman(parseInt(t, 10), true); } },
      { label: "Roman → Number", run: function (t) { return String(C.roman(t.trim(), false)); } }] });
  }, C.roman);
  TK.register("number-to-words", function (root) {
    TK.textTool(root, { placeholder: "123456", live: true, actions: [{ label: "Write in words", run: function (t) { return C.numberWords(parseInt(t.replace(/[,\s]/g, ""), 10)); } }] });
  }, C.numberWords);
  TK.register("fraction-calculator", function (root) {
    calc(root, [
      { id: "a", label: "Numerator 1", def: 1 }, { id: "b", label: "Denominator 1", def: 2 },
      { id: "c", label: "Numerator 2", def: 1 }, { id: "d", label: "Denominator 2", def: 3 },
      { id: "op", label: "Operation", type: "select", def: "add", options: [{ v: "add", t: "Add" }, { v: "sub", t: "Subtract" }, { v: "mul", t: "Multiply" }, { v: "div", t: "Divide" }] }
    ], function (v) {
      var x = C.fraction(v.a, v.b, v.c, v.d, v.op);
      return "<p class='big'>Result: <strong>" + x.n + "/" + x.d + "</strong> = " + x.decimal.toFixed(4) + "</p>";
    });
  }, C.fraction);
  TK.register("quadratic-solver", function (root) {
    calc(root, [{ id: "a", label: "a", def: 1 }, { id: "b", label: "b", def: -3 }, { id: "c", label: "c", def: 2 }], function (v) {
      var x = C.quadratic(v.a, v.b, v.c);
      return "<p class='big'>x₁ = <strong>" + (typeof x.x1 === "number" ? x.x1.toFixed(4) : x.x1) + "</strong>, x₂ = <strong>" + (typeof x.x2 === "number" ? x.x2.toFixed(4) : x.x2) + "</strong></p><p>Discriminant: " + x.disc + (x.real ? "" : " (complex roots)") + "</p>";
    });
  }, C.quadratic);
  TK.register("logarithm-calculator", function (root) {
    calc(root, [{ id: "x", label: "Number", def: 100 }, { id: "b", label: "Base", def: 10 }], function (v) {
      if (v.x <= 0 || v.b <= 0 || v.b === 1) throw new Error("Number and base must be positive, base ≠ 1.");
      return "<p class='big'>log<sub>" + v.b + "</sub>(" + v.x + ") = <strong>" + (Math.log(v.x) / Math.log(v.b)).toFixed(6) + "</strong></p><p>ln: " + Math.log(v.x).toFixed(6) + " · log₂: " + Math.log2(v.x).toFixed(6) + "</p>";
    });
  }, function (x, b) { return Math.log(x) / Math.log(b); });
  TK.register("inflation-calculator", function (root) {
    calc(root, [{ id: "p", label: "Amount today (₹)", def: 100000 }, { id: "r", label: "Inflation (% / year)", def: 6, step: 0.1 }, { id: "y", label: "Years", def: 10 }], function (v) {
      var future = v.p * Math.pow(1 + v.r / 100, v.y);
      return "<p class='big'>Future cost: <strong>" + inr(future) + "</strong></p><p>Today's " + inr(v.p) + " will feel like " + inr(v.p / Math.pow(1 + v.r / 100, v.y)) + " in " + v.y + " years.</p>";
    });
  }, null);
  TK.register("rule-of-72", function (root) {
    calc(root, [{ id: "r", label: "Annual return (%)", def: 12, step: 0.1 }], function (v) {
      if (!(v.r > 0)) throw new Error("Enter a positive rate.");
      return "<p class='big'>Money doubles in about <strong>" + (72 / v.r).toFixed(1) + " years</strong> at " + v.r + "%.</p><p>Exact: " + (Math.log(2) / Math.log(1 + v.r / 100)).toFixed(2) + " years.</p>";
    });
  }, function (r) { return 72 / r; });
  TK.register("savings-goal-calculator", function (root) {
    calc(root, [{ id: "g", label: "Goal (₹)", def: 1000000 }, { id: "m", label: "Monthly saving (₹)", def: 20000 }, { id: "r", label: "Return (% / year)", def: 10, step: 0.1 }], function (v) {
      var r = v.r / 1200, months;
      if (r === 0) months = v.g / v.m;
      else months = Math.log(1 + v.g * r / v.m) / Math.log(1 + r);
      return "<p class='big'>You'll reach it in <strong>" + Math.ceil(months) + " months</strong> (" + (Math.ceil(months) / 12).toFixed(1) + " years)</p>";
    });
  }, null);
  TK.register("salary-converter", function (root) {
    calc(root, [{ id: "h", label: "Hourly pay (₹)", def: 500 }, { id: "hpd", label: "Hours per day", def: 8 }, { id: "dpw", label: "Days per week", def: 5 }], function (v) {
      var weekly = v.h * v.hpd * v.dpw, annual = weekly * 52;
      return "<p class='big'>Annual: <strong>" + inr(annual) + "</strong></p><p>Monthly: " + inr(annual / 12) + " · Weekly: " + inr(weekly) + " · Daily: " + inr(v.h * v.hpd) + "</p>";
    });
  }, null);
  TK.register("fuel-cost-calculator", function (root) {
    calc(root, [{ id: "d", label: "Distance (km)", def: 300 }, { id: "e", label: "Mileage (km/litre)", def: 15 }, { id: "p", label: "Fuel price (₹/litre)", def: 105, step: 0.5 }], function (v) {
      var litres = v.d / v.e;
      return "<p class='big'>Trip cost: <strong>" + inr(litres * v.p) + "</strong></p><p>Fuel needed: " + litres.toFixed(2) + " litres · Cost per km: " + inr(v.p / v.e) + "</p>";
    });
  }, null);
  TK.register("electricity-cost-calculator", function (root) {
    calc(root, [{ id: "w", label: "Device power (watts)", def: 1500 }, { id: "h", label: "Hours per day", def: 6 }, { id: "r", label: "Rate (₹ per unit/kWh)", def: 8, step: 0.1 }], function (v) {
      var day = v.w / 1000 * v.h;
      return "<p class='big'>Per month: <strong>" + inr(day * 30 * v.r) + "</strong></p><p>Per day: " + inr(day * v.r) + " (" + day.toFixed(2) + " units) · Per year: " + inr(day * 365 * v.r) + "</p>";
    });
  }, null);
  TK.register("running-pace-calculator", function (root) {
    calc(root, [{ id: "d", label: "Distance (km)", def: 10, step: 0.1 }, { id: "m", label: "Time (minutes)", def: 55 }], function (v) {
      var pace = v.m / v.d, mins = Math.floor(pace), secs = Math.round((pace - mins) * 60);
      return "<p class='big'>Pace: <strong>" + mins + ":" + String(secs).padStart(2, "0") + " /km</strong></p><p>Speed: " + (v.d / (v.m / 60)).toFixed(2) + " km/h · Marathon estimate: " + (pace * 42.195 / 60).toFixed(2) + " h</p>";
    });
  }, null);
  TK.register("calorie-calculator", function (root) {
    calc(root, [
      { id: "w", label: "Weight (kg)", def: 70 }, { id: "h", label: "Height (cm)", def: 172 }, { id: "a", label: "Age", def: 30 },
      { id: "sex", label: "Sex", type: "select", def: "male", options: [{ v: "male", t: "Male" }, { v: "female", t: "Female" }] },
      { id: "act", label: "Activity", type: "select", def: "1.55", options: [{ v: "1.2", t: "Sedentary" }, { v: "1.375", t: "Light" }, { v: "1.55", t: "Moderate" }, { v: "1.725", t: "Active" }, { v: "1.9", t: "Athlete" }] }
    ], function (v) {
      var x = C.tdee(v.w, v.h, v.a, v.sex, parseFloat(v.act));
      return "<p class='big'>Maintain: <strong>" + x.tdee + " kcal/day</strong></p><p>BMR: " + x.bmr + " · Lose ~0.5 kg/wk: " + x.lose + " · Gain: " + x.gain + "</p>";
    });
  }, C.tdee);
  TK.register("working-days-calculator", function (root) {
    calc(root, [{ id: "a", label: "Start date", type: "date", def: "2026-01-01" }, { id: "b", label: "End date", type: "date", def: "2026-01-31" }], function (v) {
      var x = C.workingDays(v.a, v.b);
      return "<p class='big'>Working days: <strong>" + x.working + "</strong></p><p>Total days: " + x.total + " · Weekend days: " + x.weekend + "</p>";
    });
  }, C.workingDays);
  TK.register("add-subtract-days", function (root) {
    calc(root, [{ id: "d", label: "Date", type: "date", def: "2026-01-15" }, { id: "n", label: "Days to add (negative subtracts)", def: 30 }], function (v) {
      var x = C.addDays(v.d, Math.round(v.n));
      return "<p class='big'><strong>" + x.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + "</strong></p>";
    });
  }, null);
  TK.register("week-number-calculator", function (root) {
    calc(root, [{ id: "d", label: "Date", type: "date", def: "2026-01-15" }], function (v) {
      var x = C.weekNumber(v.d);
      return "<p class='big'>ISO week <strong>" + x.week + "</strong></p><p>Day of year: " + x.dayOfYear + " · " + x.dayName + "</p>";
    });
  }, C.weekNumber);
  TK.register("random-number-generator", function (root) {
    calc(root, [{ id: "min", label: "Minimum", def: 1 }, { id: "max", label: "Maximum", def: 100 }, { id: "n", label: "How many", def: 5, min: 1 }], function (v) {
      var out = [], buf = new Uint32Array(Math.min(100, Math.max(1, Math.round(v.n))));
      crypto.getRandomValues(buf);
      var range = Math.max(1, Math.round(v.max) - Math.round(v.min) + 1);
      buf.forEach(function (x) { out.push(Math.round(v.min) + (x % range)); });
      return "<p class='big'><strong>" + out.join(", ") + "</strong></p><p>Fresh numbers on every change.</p>";
    });
  }, null);
  TK.register("dice-roller", function (root) {
    calc(root, [{ id: "sides", label: "Die type", type: "select", def: "6", options: [4, 6, 8, 10, 12, 20, 100].map(function (s) { return { v: String(s), t: "d" + s }; }) }, { id: "n", label: "Dice", def: 2, min: 1 }], function (v) {
      var s = parseInt(v.sides, 10), n = Math.min(20, Math.max(1, Math.round(v.n))), buf = new Uint8Array(n), out = [];
      crypto.getRandomValues(buf);
      buf.forEach(function (x) { out.push((x % s) + 1); });
      return "<p class='big'>Rolled: <strong>" + out.join(" + ") + "</strong></p><p>Total: " + out.reduce(function (a, b) { return a + b; }, 0) + " · Coin flip: " + (crypto.getRandomValues(new Uint8Array(1))[0] % 2 ? "Heads" : "Tails") + "</p>";
    });
  }, null);
})();

// ══ Batch 2 — Design, business, security, social, career, timers, image, PDF, media, file ══
(function () {
  "use strict";
  var inr = function (n) { return "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 }); };
  function calc(root, fields, compute) { return TK.calcTool(root, fields, compute); }
  var C = window.TKB2.C;

  // ── Design ──
  function hexToRgb(hex) {
    var m = String(hex).trim().match(/^#?([0-9a-f]{6})$/i);
    if (!m) throw new Error("Enter a hex colour like #FF5C38.");
    var n = parseInt(m[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function lum(rgb) {
    function f(c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    return 0.2126 * f(rgb.r) + 0.7152 * f(rgb.g) + 0.0722 * f(rgb.b);
  }
  var DG = {
    contrast: function (fg, bg) {
      var l1 = lum(hexToRgb(fg)), l2 = lum(hexToRgb(bg));
      var ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      return { ratio: Math.round(ratio * 100) / 100, aa: ratio >= 4.5, aaLarge: ratio >= 3, aaa: ratio >= 7 };
    },
    shades: function (hex) {
      var c = hexToRgb(hex), out = { tints: [], shades: [], tones: [] };
      function toHex(r, g, b) { return "#" + [r, g, b].map(function (x) { return ("0" + Math.round(Math.max(0, Math.min(255, x))).toString(16)).slice(-2).toUpperCase(); }).join(""); }
      for (var i = 1; i <= 5; i++) {
        var f = i / 6;
        out.tints.push(toHex(c.r + (255 - c.r) * f, c.g + (255 - c.g) * f, c.b + (255 - c.b) * f));
        out.shades.push(toHex(c.r * (1 - f), c.g * (1 - f), c.b * (1 - f)));
        out.tones.push(toHex(c.r + (128 - c.r) * f, c.g + (128 - c.g) * f, c.b + (128 - c.b) * f));
      }
      return out;
    },
    aspect: function (w, h) {
      function gcd(a, b) { return b ? gcd(b, a % b) : a; }
      var g = gcd(Math.round(w), Math.round(h)) || 1;
      return { ratio: (w / g) + ":" + (h / g), decimal: w / h };
    }
  };
  window.TKB2.DG = DG;
  TK.register("contrast-checker", function (root) {
    var wrap = TK.el('<div class="btn-row"><label class="fld"><span>Text colour</span><input type="color" class="fg" value="#1a1a1a"></label><label class="fld"><span>Background</span><input type="color" class="bg" value="#ffffff"></label></div><div class="calc-result out"></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      var fg = wrap.querySelector(".fg").value, bg = wrap.querySelector(".bg").value, r = DG.contrast(fg, bg);
      out.innerHTML = "<p class='big'>Contrast ratio: <strong>" + r.ratio + ":1</strong></p><p>WCAG AA normal text: " + (r.aa ? "✓ Pass" : "✗ Fail") + " · AA large text: " + (r.aaLarge ? "✓ Pass" : "✗ Fail") + " · AAA: " + (r.aaa ? "✓ Pass" : "✗ Fail") + "</p>" +
        '<div style="background:' + bg + ";color:" + fg + ';padding:16px;border-radius:8px">Sample text in your colours — the quick brown fox.</div>';
    }
    wrap.querySelectorAll("input").forEach(function (i) { i.addEventListener("input", update); });
    update();
  }, DG.contrast);
  TK.register("color-shades-generator", function (root) {
    var wrap = TK.el('<div class="btn-row"><label class="fld"><span>Base colour</span><input type="color" class="c" value="#ff5c38"></label></div><div class="out"></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function swatches(list) { return list.map(function (h) { return '<span title="' + h + '" style="display:inline-block;width:44px;height:44px;border-radius:8px;background:' + h + ';margin:2px"></span>'; }).join(""); }
    function update() {
      var s = DG.shades(wrap.querySelector(".c").value);
      out.innerHTML = "<p><strong>Tints</strong> (toward white)<br>" + swatches(s.tints) + "</p><p><strong>Shades</strong> (toward black)<br>" + swatches(s.shades) + "</p><p><strong>Tones</strong> (toward grey)<br>" + swatches(s.tones) + "</p><p class='note'>" + s.tints.join(" · ") + "</p>";
    }
    wrap.querySelector(".c").addEventListener("input", update); update();
  }, DG.shades);
  TK.register("border-radius-generator", function (root) {
    calc(root, [{ id: "tl", label: "Top-left (px)", def: 12 }, { id: "tr", label: "Top-right (px)", def: 12 }, { id: "br", label: "Bottom-right (px)", def: 12 }, { id: "bl", label: "Bottom-left (px)", def: 12 }], function (v) {
      var css = "border-radius: " + v.tl + "px " + v.tr + "px " + v.br + "px " + v.bl + "px;";
      return '<div style="width:120px;height:80px;background:#FF5C38;margin-bottom:10px;' + css + '"></div><p><code>' + TK.esc(css) + "</code></p>";
    });
  }, null);
  TK.register("text-shadow-generator", function (root) {
    calc(root, [{ id: "x", label: "X offset (px)", def: 2 }, { id: "y", label: "Y offset (px)", def: 3 }, { id: "b", label: "Blur (px)", def: 4 }], function (v) {
      var css = "text-shadow: " + v.x + "px " + v.y + "px " + v.b + "px rgba(0,0,0,0.45);";
      return '<p style="font-size:32px;font-weight:800;' + css + '">Shadow preview</p><p><code>' + TK.esc(css) + "</code></p>";
    });
  }, null);
  TK.register("glassmorphism-generator", function (root) {
    calc(root, [{ id: "o", label: "Tint opacity (0–1)", def: 0.25, step: 0.05 }, { id: "blur", label: "Blur (px)", def: 12 }], function (v) {
      var css = "background: rgba(255,255,255," + v.o + "); backdrop-filter: blur(" + v.blur + "px); border: 1px solid rgba(255,255,255,0.35); border-radius: 16px;";
      return '<div style="background:linear-gradient(135deg,#FF5C38,#7C5CFF);padding:24px;border-radius:12px"><div style="' + css + 'padding:18px;color:#fff;font-weight:700">Frosted glass card</div></div><p><code>' + TK.esc(css) + "</code></p>";
    });
  }, null);
  TK.register("css-button-generator", function (root) {
    calc(root, [
      { id: "style", label: "Style", type: "select", def: "solid", options: [{ v: "solid", t: "Solid" }, { v: "outline", t: "Outline" }, { v: "soft", t: "Soft" }] },
      { id: "r", label: "Corner radius (px)", def: 10 }, { id: "fs", label: "Font size (px)", def: 16 }
    ], function (v) {
      var base = "padding: 12px 26px; border-radius: " + v.r + "px; font-size: " + v.fs + "px; font-weight: 700; cursor: pointer; ";
      var css = v.style === "solid" ? base + "background: #FF5C38; color: #fff; border: none;"
        : v.style === "outline" ? base + "background: transparent; color: #FF5C38; border: 2px solid #FF5C38;"
        : base + "background: #FFE9E3; color: #C23A1D; border: none;";
      return '<button type="button" style="' + css + '">Click me</button><p><code>' + TK.esc(css) + "</code></p>";
    });
  }, null);
  TK.register("aspect-ratio-calculator", function (root) {
    calc(root, [{ id: "w", label: "Width", def: 1920 }, { id: "h", label: "Height", def: 1080 }], function (v) {
      var x = DG.aspect(v.w, v.h);
      return "<p class='big'>Ratio: <strong>" + x.ratio + "</strong></p><p>Decimal: " + x.decimal.toFixed(4) + " · At width 1280 → height " + Math.round(1280 / x.decimal) + "</p>";
    });
  }, DG.aspect);
  TK.register("px-rem-converter", function (root) {
    calc(root, [{ id: "v", label: "Value", def: 16, step: 0.5 }, { id: "root", label: "Root font size (px)", def: 16 }, { id: "dir", label: "Direction", type: "select", def: "pxrem", options: [{ v: "pxrem", t: "px → rem" }, { v: "rempx", t: "rem → px" }] }], function (v) {
      var r = v.dir === "pxrem" ? v.v / v.root : v.v * v.root;
      return "<p class='big'><strong>" + r + (v.dir === "pxrem" ? " rem" : " px") + "</strong></p>";
    });
  }, function (v, root) { return v / root; });
  TK.register("type-scale-generator", function (root) {
    calc(root, [{ id: "base", label: "Base size (px)", def: 16 }, { id: "ratio", label: "Scale ratio", type: "select", def: "1.25", options: [{ v: "1.125", t: "1.125 — Major second" }, { v: "1.25", t: "1.25 — Major third" }, { v: "1.333", t: "1.333 — Perfect fourth" }, { v: "1.5", t: "1.5 — Perfect fifth" }, { v: "1.618", t: "1.618 — Golden ratio" }] }], function (v) {
      var r = parseFloat(v.ratio), rows = [];
      for (var i = -1; i <= 5; i++) rows.push("<p>Step " + i + ": <strong>" + (v.base * Math.pow(r, i)).toFixed(1) + "px</strong> (" + (v.base * Math.pow(r, i) / 16).toFixed(3) + "rem)</p>");
      return rows.join("");
    });
  }, null);
  TK.register("placeholder-image-generator", function (root) {
    var wrap = TK.el('<div class="calc"><div class="calc-fields"><label class="fld"><span>Width</span><input type="number" class="w" value="800"></label><label class="fld"><span>Height</span><input type="number" class="h" value="450"></label><label class="fld"><span>Label</span><input class="t" value="800 × 450"></label></div><div class="btn-row"><button type="button" class="btn primary go">Download PNG</button></div></div>');
    root.appendChild(wrap);
    wrap.querySelector(".go").addEventListener("click", function () {
      var w = Math.max(10, Math.min(4000, parseInt(wrap.querySelector(".w").value, 10) || 800)), h = Math.max(10, Math.min(4000, parseInt(wrap.querySelector(".h").value, 10) || 450));
      var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      var ctx = cv.getContext("2d");
      ctx.fillStyle = "#E8E2D9"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#B9AF9F"; ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = "#5A5348"; ctx.font = "700 " + Math.max(14, Math.min(w, h) / 8) + "px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(wrap.querySelector(".t").value || (w + " × " + h), w / 2, h / 2);
      cv.toBlob(function (b) { if (b) TK.download(b, "placeholder-" + w + "x" + h + ".png"); });
    });
  }, null);
  TK.register("svg-to-png", function (root) {
    var wrap = TK.el('<div></div>');
    root.appendChild(wrap);
    var sizeSel = TK.el('<div class="btn-row"><label class="fld inline"><span>Output width (px)</span><input type="number" class="sz" value="512"></label></div>');
    root.appendChild(sizeSel);
    wrap.appendChild(TK.dropzone({ accept: ".svg,image/svg+xml", label: "Drop an SVG file", onFiles: function (files) {
      var f = files[0];
      f.text().then(function (svg) {
        var url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
        var img = new Image();
        img.onload = function () {
          var target = Math.max(16, Math.min(4096, parseInt(sizeSel.querySelector(".sz").value, 10) || 512));
          var cv = document.createElement("canvas"); cv.width = target; cv.height = Math.round(target * img.height / img.width);
          cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
          cv.toBlob(function (b) { if (b) TK.download(b, f.name.replace(/\.svg$/i, "") + ".png"); URL.revokeObjectURL(url); });
        };
        img.onerror = function () { TK.toast("Could not render that SVG"); };
        img.src = url;
      });
    } }));
  }, null);

  // ── Business ──
  TK.register("profit-margin-calculator", function (root) {
    calc(root, [{ id: "c", label: "Cost (₹)", def: 700 }, { id: "p", label: "Selling price (₹)", def: 1000 }], function (v) {
      var x = C.margin(v.c, v.p);
      return "<p class='big'>Profit: <strong>" + inr(x.profit) + "</strong></p><p>Margin: " + x.margin.toFixed(2) + "% · Markup: " + x.markup.toFixed(2) + "%</p>";
    });
  }, C.margin);
  TK.register("markup-calculator", function (root) {
    calc(root, [{ id: "c", label: "Cost (₹)", def: 700 }, { id: "m", label: "Markup (%)", def: 40 }], function (v) {
      var price = v.c * (1 + v.m / 100);
      return "<p class='big'>Selling price: <strong>" + inr(price) + "</strong></p><p>Profit per unit: " + inr(price - v.c) + " · Margin: " + ((price - v.c) / price * 100).toFixed(2) + "%</p>";
    });
  }, null);
  TK.register("break-even-calculator", function (root) {
    calc(root, [{ id: "f", label: "Fixed costs (₹)", def: 200000 }, { id: "p", label: "Price per unit (₹)", def: 500 }, { id: "v", label: "Variable cost per unit (₹)", def: 300 }], function (v) {
      var x = C.breakeven(v.f, v.p, v.v);
      return "<p class='big'>Break-even: <strong>" + x.units.toLocaleString("en-IN") + " units</strong></p><p>Break-even revenue: " + inr(x.revenue) + " · Contribution per unit: " + inr(x.contribution) + "</p>";
    });
  }, C.breakeven);
  TK.register("commission-calculator", function (root) {
    calc(root, [{ id: "s", label: "Sales amount (₹)", def: 500000 }, { id: "r", label: "Commission (%)", def: 5, step: 0.1 }, { id: "base", label: "Base salary (₹)", def: 30000 }], function (v) {
      var comm = v.s * v.r / 100;
      return "<p class='big'>Commission: <strong>" + inr(comm) + "</strong></p><p>Total earnings: " + inr(comm + v.base) + "</p>";
    });
  }, null);
  TK.register("roi-calculator", function (root) {
    calc(root, [{ id: "c", label: "Amount invested (₹)", def: 100000 }, { id: "g", label: "Final value (₹)", def: 145000 }, { id: "y", label: "Years held", def: 3 }], function (v) {
      var x = C.roi(v.g, v.c, v.y);
      return "<p class='big'>ROI: <strong>" + x.roi.toFixed(2) + "%</strong></p><p>Annualised: " + x.annualised.toFixed(2) + "% · Net gain: " + inr(v.g - v.c) + "</p>";
    });
  }, C.roi);
  TK.register("ctr-calculator", function (root) {
    calc(root, [{ id: "i", label: "Impressions", def: 10000 }, { id: "c", label: "Clicks", def: 250 }], function (v) {
      return "<p class='big'>CTR: <strong>" + (v.i ? (v.c / v.i * 100).toFixed(3) : 0) + "%</strong></p>";
    });
  }, function (clicks, imp) { return imp ? clicks / imp * 100 : 0; });
  TK.register("cpm-calculator", function (root) {
    calc(root, [{ id: "cost", label: "Campaign cost (₹)", def: 5000 }, { id: "i", label: "Impressions", def: 100000 }], function (v) {
      return "<p class='big'>CPM: <strong>" + inr(v.i ? v.cost / v.i * 1000 : 0) + "</strong> per 1,000 impressions</p>";
    });
  }, null);
  TK.register("cpc-calculator", function (root) {
    calc(root, [{ id: "cost", label: "Campaign cost (₹)", def: 5000 }, { id: "c", label: "Clicks", def: 400 }], function (v) {
      return "<p class='big'>CPC: <strong>" + inr(v.c ? v.cost / v.c : 0) + "</strong> per click</p>";
    });
  }, null);
  function docGenerator(root, kind) {
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>Your business name</span><input class="biz" value="My Business"></label>' +
      '<label class="fld"><span>Customer name</span><input class="cust" value="Customer"></label>' +
      '<label class="fld"><span>Item description</span><input class="item" value="Services rendered"></label>' +
      '<label class="fld"><span>Amount (₹)</span><input type="number" class="amt" value="5000"></label>' +
      '<label class="fld"><span>Tax % (0 if none)</span><input type="number" class="tax" value="18"></label></div>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Generate &amp; print</button></div><div class="calc-result out"></div></div>');
    root.appendChild(wrap);
    wrap.querySelector(".go").addEventListener("click", function () {
      var biz = wrap.querySelector(".biz").value, cust = wrap.querySelector(".cust").value, item = wrap.querySelector(".item").value;
      var amt = parseFloat(wrap.querySelector(".amt").value) || 0, tax = parseFloat(wrap.querySelector(".tax").value) || 0;
      var taxAmt = amt * tax / 100, total = amt + taxAmt;
      var no = kind.slice(0, 3).toUpperCase() + "-" + Date.now().toString().slice(-6);
      var html = "<h2>" + TK.esc(kind) + " " + no + "</h2><p><strong>From:</strong> " + TK.esc(biz) + "<br><strong>To:</strong> " + TK.esc(cust) + "<br><strong>Date:</strong> " + new Date().toLocaleDateString("en-IN") + "</p>" +
        "<table style='width:100%;border-collapse:collapse'><tr><td style='border:1px solid #ccc;padding:8px'>" + TK.esc(item) + "</td><td style='border:1px solid #ccc;padding:8px;text-align:right'>" + inr(amt) + "</td></tr>" +
        "<tr><td style='border:1px solid #ccc;padding:8px'>Tax (" + tax + "%)</td><td style='border:1px solid #ccc;padding:8px;text-align:right'>" + inr(taxAmt) + "</td></tr>" +
        "<tr><td style='border:1px solid #ccc;padding:8px'><strong>Total</strong></td><td style='border:1px solid #ccc;padding:8px;text-align:right'><strong>" + inr(total) + "</strong></td></tr></table>";
      wrap.querySelector(".out").innerHTML = html;
      var w = window.open("", "_blank");
      if (w) { w.document.write("<html><head><title>" + kind + " " + no + "</title></head><body style='font-family:Arial;padding:32px'>" + html + "</body></html>"); w.document.close(); w.print(); }
    });
  }
  TK.register("receipt-generator", function (root) { docGenerator(root, "Receipt"); }, null);
  TK.register("quote-generator", function (root) { docGenerator(root, "Quotation"); }, null);
  TK.register("freelance-rate-calculator", function (root) {
    calc(root, [{ id: "goal", label: "Target annual income (₹)", def: 1200000 }, { id: "costs", label: "Annual business costs (₹)", def: 100000 }, { id: "days", label: "Billable days per year", def: 200, min: 1 }, { id: "hours", label: "Billable hours per day", def: 6, min: 1 }], function (v) {
      var total = v.goal + v.costs, perDay = total / Math.max(1, v.days);
      return "<p class='big'>Hourly rate: <strong>" + inr(perDay / Math.max(1, v.hours)) + "</strong></p><p>Day rate: " + inr(perDay) + "</p>";
    });
  }, null);

  // ── Security ──
  var WORDS = ["river", "sunset", "meadow", "harbor", "willow", "cinder", "velvet", "orbit", "timber", "saffron", "cobalt", "marble", "falcon", "breeze", "cactus", "ember", "garnet", "hazel", "ivory", "jasmine", "lagoon", "magnet", "nectar", "onyx", "pepper", "quartz", "raisin", "saddle", "tulip", "umber", "violet", "walnut", "yonder", "zephyr", "anchor", "basket", "candle", "dagger", "engine", "forest", "glacier", "hammer", "island", "jungle", "kettle", "ladder", "mirror", "needle", "ocean", "pencil"];
  function randInt(max) { var b = new Uint8Array(2); crypto.getRandomValues(b); return ((b[0] << 8) | b[1]) % max; }
  var SEC = {
    passphrase: function (n) { var out = []; for (var i = 0; i < n; i++) out.push(WORDS[randInt(WORDS.length)]); return out.join("-"); },
    pin: function (len) { var s = ""; for (var i = 0; i < len; i++) s += randInt(10); return s; },
    randomString: function (len, set) {
      var chars = set || "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", b = new Uint8Array(len), out = "";
      crypto.getRandomValues(b);
      for (var i = 0; i < len; i++) out += chars[b[i] % chars.length];
      return out;
    },
    secretKey: function (bytes) {
      var b = new Uint8Array(bytes); crypto.getRandomValues(b);
      var hex = Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
      var bin = ""; b.forEach(function (x) { bin += String.fromCharCode(x); });
      return { hex: hex, base64: btoa(bin), base64url: btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") };
    },
    md5: function (input) {
      // Compact public-domain-style MD5 implementation written for this project.
      function rl(n, c) { return (n << c) | (n >>> (32 - c)); }
      function add(x, y) { var l = (x & 0xffff) + (y & 0xffff), m = (x >> 16) + (y >> 16) + (l >> 16); return (m << 16) | (l & 0xffff); }
      function cmn(q, a, b, x, s, t) { a = add(add(a, q), add(x, t)); return add(b, rl(a, s)); }
      function ff(a, b, c, d, x, s, t) { return cmn((b & c) | (~b & d), a, b, x, s, t); }
      function gg(a, b, c, d, x, s, t) { return cmn((b & d) | (c & ~d), a, b, x, s, t); }
      function hh(a, b, c, d, x, s, t) { return cmn(b ^ c ^ d, a, b, x, s, t); }
      function ii(a, b, c, d, x, s, t) { return cmn(c ^ (b | ~d), a, b, x, s, t); }
      var bytes = new TextEncoder().encode(input);
      var origLen = bytes.length;
      var padded = Array.from(bytes);
      padded.push(0x80);
      while (padded.length % 64 !== 56) padded.push(0);
      var bitLen = origLen * 8;
      for (var i = 0; i < 8; i++) padded.push(Math.floor(bitLen / Math.pow(2, 8 * i)) % 256);
      var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
      var S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
      var K = []; for (var ki = 0; ki < 64; ki++) K.push(Math.floor(Math.abs(Math.sin(ki + 1)) * 4294967296));
      for (var chunk = 0; chunk < padded.length; chunk += 64) {
        var M = [];
        for (var j = 0; j < 16; j++) M.push(padded[chunk + j * 4] | (padded[chunk + j * 4 + 1] << 8) | (padded[chunk + j * 4 + 2] << 16) | (padded[chunk + j * 4 + 3] << 24));
        var A = a0, B = b0, Cc = c0, D = d0;
        for (var op = 0; op < 64; op++) {
          var Fv, g;
          if (op < 16) { Fv = (B & Cc) | (~B & D); g = op; }
          else if (op < 32) { Fv = (B & D) | (Cc & ~D); g = (5 * op + 1) % 16; }
          else if (op < 48) { Fv = B ^ Cc ^ D; g = (3 * op + 5) % 16; }
          else { Fv = Cc ^ (B | ~D); g = (7 * op) % 16; }
          var tmp = D; D = Cc; Cc = B;
          B = add(B, rl(add(add(A, Fv), add(M[g], K[op])), S[op]));
          A = tmp;
        }
        a0 = add(a0, A); b0 = add(b0, B); c0 = add(c0, Cc); d0 = add(d0, D);
      }
      function hexLE(n) { var s = ""; for (var i = 0; i < 4; i++) s += ("0" + ((n >>> (8 * i)) & 255).toString(16)).slice(-2); return s; }
      return hexLE(a0) + hexLE(b0) + hexLE(c0) + hexLE(d0);
    },
    base32Decode: function (s) {
      var A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", clean = s.toUpperCase().replace(/=+$/, "").replace(/\s/g, ""), bits = 0, val = 0, out = [];
      for (var i = 0; i < clean.length; i++) { var idx = A.indexOf(clean[i]); if (idx < 0) throw new Error("Invalid Base32 secret."); val = (val << 5) | idx; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
      return new Uint8Array(out);
    },
    totp: async function (secret, nowMs) {
      var key = SEC.base32Decode(secret);
      var counter = Math.floor((nowMs || Date.now()) / 30000);
      var msg = new Uint8Array(8);
      for (var i = 7; i >= 0; i--) { msg[i] = counter & 255; counter = Math.floor(counter / 256); }
      var cryptoKey = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
      var sig = new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, msg));
      var off = sig[sig.length - 1] & 15;
      var code = ((sig[off] & 127) << 24 | (sig[off + 1] & 255) << 16 | (sig[off + 2] & 255) << 8 | (sig[off + 3] & 255)) % 1000000;
      return String(code).padStart(6, "0");
    }
  };
  window.TKB2.SEC = SEC;
  TK.register("passphrase-generator", function (root) {
    calc(root, [{ id: "n", label: "Words", def: 5, min: 2 }, { id: "c", label: "How many", def: 3, min: 1 }], function (v) {
      var out = []; for (var i = 0; i < Math.min(20, Math.max(1, Math.round(v.c))); i++) out.push(SEC.passphrase(Math.max(2, Math.round(v.n))));
      return "<p class='big'><strong>" + out.join("<br>") + "</strong></p>";
    });
  }, SEC.passphrase);
  TK.register("pin-generator", function (root) {
    calc(root, [{ id: "n", label: "PIN length", def: 6, min: 3 }, { id: "c", label: "How many", def: 3, min: 1 }], function (v) {
      var out = []; for (var i = 0; i < Math.min(20, Math.max(1, Math.round(v.c))); i++) out.push(SEC.pin(Math.max(3, Math.round(v.n))));
      return "<p class='big'><strong>" + out.join(" · ") + "</strong></p>";
    });
  }, SEC.pin);
  TK.register("random-string-generator", function (root) {
    calc(root, [{ id: "n", label: "Length", def: 24, min: 1 }, { id: "c", label: "How many", def: 3, min: 1 }], function (v) {
      var out = []; for (var i = 0; i < Math.min(20, Math.max(1, Math.round(v.c))); i++) out.push(SEC.randomString(Math.max(1, Math.round(v.n))));
      return "<p class='big'><strong>" + out.join("<br>") + "</strong></p>";
    });
  }, SEC.randomString);
  TK.register("secret-key-generator", function (root) {
    var wrap = TK.el('<div class="btn-row"><button type="button" class="btn primary go">Generate 32-byte key</button></div><div class="calc-result out"></div>');
    root.appendChild(wrap);
    function gen() { var k = SEC.secretKey(32); wrap.querySelector(".out").innerHTML = "<p><strong>Hex:</strong> " + k.hex + "</p><p><strong>Base64:</strong> " + k.base64 + "</p><p><strong>Base64URL:</strong> " + k.base64url + "</p>"; }
    wrap.querySelector(".go").addEventListener("click", gen); gen();
  }, SEC.secretKey);
  TK.register("md5-hash", function (root) {
    TK.textTool(root, { placeholder: "Type text to hash with MD5 (legacy checksums only)…", live: true, actions: [{ label: "Compute MD5", run: function (t) { return SEC.md5(t); } }] });
  }, SEC.md5);
  TK.register("totp-generator", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Base32 secret (or otpauth secret)</span><input class="sec" value="JBSWY3DPEHPK3PXP"></label><div class="btn-row"><button type="button" class="btn primary go">Get current code</button></div><div class="calc-result out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wrap.querySelector(".go").addEventListener("click", function () {
      var s = wrap.querySelector(".sec").value.trim();
      if (s.startsWith("otpauth://")) { var m = s.match(/secret=([A-Za-z2-7=]+)/i); if (m) s = m[1]; }
      SEC.totp(s).then(function (code) {
        var remain = 30 - Math.floor(Date.now() / 1000) % 30;
        out.innerHTML = "<p class='big'>Code: <strong>" + code + "</strong></p><p>Valid for about " + remain + " more seconds.</p>";
      }).catch(function (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; });
    });
  }, SEC.totp);
  TK.register("text-redactor", function (root) {
    TK.textTool(root, { placeholder: "Paste text containing emails, phone numbers, card numbers…", actions: [{ label: "Redact private details", run: function (t) {
      return t.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[EMAIL]")
        .replace(/\b(?:\d[ -]?){13,16}\d\b/g, "[CARD]")
        .replace(/(?:\+?\d[\d\s().-]{8,}\d)/g, "[PHONE]");
    } }] });
  }, null);

  // ── Social ──
  var SOC = {
    hashtags: function (t) {
      var seen = {}, out = [];
      t.split(/[\s,]+/).filter(Boolean).forEach(function (w) {
        var tag = "#" + w.replace(/^#/, "").replace(/[^A-Za-z0-9_]/g, "");
        var camel = tag.replace(/[-_]+(.)/g, function (m, c) { return c.toUpperCase(); });
        if (!seen[camel.toLowerCase()]) { seen[camel.toLowerCase()] = 1; out.push(camel); }
      });
      return out.join(" ");
    },
    threadSplit: function (t, limit) {
      limit = limit || 280;
      var words = t.split(/\s+/).filter(Boolean), posts = [], cur = "";
      function fits(s) { return (s + " (1/1)").length <= limit; }
      words.forEach(function (w) {
        if (fits(cur ? cur + " " + w : w)) cur = cur ? cur + " " + w : w;
        else { posts.push(cur); cur = w; }
      });
      if (cur) posts.push(cur);
      var total = posts.length;
      return posts.map(function (p, i) { return p + " (" + (i + 1) + "/" + total + ")"; }).join("\n\n");
    },
    linkedinFormat: function (t, style) {
      // Reuse the fancy maps from chunk 1 via a fresh conversion
      var sets = { bold: ["𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙", "𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳"], italic: ["𝐴𝐵𝐶𝐷𝐸𝐹𝐺𝐻𝐼𝐽𝐾𝐿𝑀𝑁𝑂𝑃𝑄𝑅𝑆𝑇𝑈𝑉𝑊𝑋𝑌𝑍", "𝑎𝑏𝑐𝑑𝑒𝑓𝑔ℎ𝑖𝑗𝑘𝑙𝑚𝑛𝑜𝑝𝑞𝑟𝑠𝑡𝑢𝑣𝑤𝑥𝑦𝑧"] };
      var set = sets[style], up = Array.from(set[0]), lo = Array.from(set[1]);
      return Array.from(t).map(function (c) {
        if (c >= "A" && c <= "Z") return up[c.charCodeAt(0) - 65];
        if (c >= "a" && c <= "z") return lo[c.charCodeAt(0) - 97];
        return c;
      }).join("");
    }
  };
  window.TKB2.SOC = SOC;
  TK.register("hashtag-formatter", function (root) {
    TK.textTool(root, { placeholder: "travel india foodie life", actions: [{ label: "Make hashtags", run: function (t) {
      var out = SOC.hashtags(t);
      return { out: out, note: out ? out.split(" ").length + " hashtags." : "" };
    } }] });
  }, SOC.hashtags);
  TK.register("thread-splitter", function (root) {
    TK.textTool(root, { placeholder: "Paste a long post…", actions: [{ label: "Split into a thread (280 chars)", run: function (t) { return SOC.threadSplit(t, 280); } }] });
  }, SOC.threadSplit);
  TK.register("linkedin-text-formatter", function (root) {
    TK.textTool(root, { placeholder: "Text for your LinkedIn post…", actions: [
      { label: "Bold", run: function (t) { return SOC.linkedinFormat(t, "bold"); } },
      { label: "Italic", run: function (t) { return SOC.linkedinFormat(t, "italic"); } }] });
  }, SOC.linkedinFormat);

  // ── Career ──
  var CAR = {
    bulletScore: function (t) {
      var verbs = ["built", "led", "launched", "improved", "reduced", "increased", "designed", "developed", "created", "managed", "delivered", "automated", "saved", "grew", "shipped", "optimised", "optimized", "owned", "drove", "achieved"];
      return t.split("\n").filter(function (l) { return l.trim(); }).map(function (line) {
        var low = line.toLowerCase(), score = 0, notes = [];
        if (verbs.some(function (v) { return low.includes(v); })) { score += 40; } else notes.push("start with a strong action verb");
        if (/\d/.test(line)) { score += 40; } else notes.push("add a number or % result");
        if (line.length >= 40 && line.length <= 160) score += 20; else notes.push("aim for 40–160 characters");
        return "• " + line.trim() + "\n  Score: " + score + "/100" + (notes.length ? " — improve: " + notes.join("; ") : " — strong bullet");
      }).join("\n");
    },
    coverAudit: function (t) {
      var words = (t.match(/\S+/g) || []).length;
      var cliches = ["team player", "fast learner", "hard worker", "go-getter", "think outside the box", "synergy", "to whom it may concern", "i am writing to express"];
      var found = cliches.filter(function (c) { return t.toLowerCase().includes(c); });
      var iCount = (t.match(/\bI\b/g) || []).length, weCount = (t.match(/\bwe\b/gi) || []).length;
      return "Words: " + words + " (ideal cover letters: 250–400)\nReading time: ~" + Math.max(1, Math.round(words / 200)) + " min\n" +
        "Clichés found: " + (found.length ? found.join(", ") : "none — good") + "\n'I' mentions: " + iCount + " · 'we' mentions: " + weCount + "\n" +
        (words < 200 ? "Tip: a little short — add one concrete achievement.\n" : words > 450 ? "Tip: a little long — trim to the strongest points.\n" : "Length looks right.\n");
    }
  };
  window.TKB2.CAR = CAR;
  TK.register("resume-bullet-scorer", function (root) {
    TK.textTool(root, { placeholder: "One resume bullet per line…", actions: [{ label: "Score my bullets", run: CAR.bulletScore }] });
  }, CAR.bulletScore);
  TK.register("cover-letter-audit", function (root) {
    TK.textTool(root, { placeholder: "Paste your cover letter…", actions: [{ label: "Audit cover letter", run: CAR.coverAudit }] });
  }, CAR.coverAudit);

  // ── Timers & clocks ──
  TK.register("stopwatch", function (root) {
    var wrap = TK.el('<div><p class="big disp" style="font-size:40px;font-weight:800">00:00.0</p><div class="btn-row"><button type="button" class="btn primary toggle">Start</button><button type="button" class="btn ghost lap">Lap</button><button type="button" class="btn ghost reset">Reset</button></div><div class="laps"></div></div>');
    root.appendChild(wrap);
    var disp = wrap.querySelector(".disp"), laps = wrap.querySelector(".laps"), start = 0, elapsed = 0, timer = null, running = false;
    function fmt(ms) { var s = ms / 1000, m = Math.floor(s / 60); return String(m).padStart(2, "0") + ":" + (s % 60).toFixed(1).padStart(4, "0"); }
    function tick() { disp.textContent = fmt(elapsed + (Date.now() - start)); }
    wrap.querySelector(".toggle").addEventListener("click", function (e) {
      if (running) { elapsed += Date.now() - start; clearInterval(timer); running = false; e.target.textContent = "Start"; }
      else { start = Date.now(); timer = setInterval(tick, 50); running = true; e.target.textContent = "Pause"; }
    });
    wrap.querySelector(".lap").addEventListener("click", function () { var p = document.createElement("p"); p.textContent = "Lap: " + disp.textContent; laps.appendChild(p); });
    wrap.querySelector(".reset").addEventListener("click", function () { clearInterval(timer); running = false; elapsed = 0; disp.textContent = "00:00.0"; laps.innerHTML = ""; wrap.querySelector(".toggle").textContent = "Start"; });
  }, null);
  TK.register("countdown-timer", function (root) {
    var wrap = TK.el('<div><div class="btn-row"><label class="fld inline"><span>Minutes</span><input type="number" class="m" value="5" min="0"></label><label class="fld inline"><span>Seconds</span><input type="number" class="s" value="0" min="0" max="59"></label></div><p class="big disp" style="font-size:40px;font-weight:800">05:00</p><div class="btn-row"><button type="button" class="btn primary go">Start</button><button type="button" class="btn ghost stop">Stop</button></div></div>');
    root.appendChild(wrap);
    var disp = wrap.querySelector(".disp"), timer = null;
    function show(sec) { disp.textContent = String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0"); }
    wrap.querySelector(".go").addEventListener("click", function () {
      var remain = (parseInt(wrap.querySelector(".m").value, 10) || 0) * 60 + (parseInt(wrap.querySelector(".s").value, 10) || 0);
      clearInterval(timer); show(remain);
      timer = setInterval(function () { remain--; show(Math.max(0, remain)); if (remain <= 0) { clearInterval(timer); TK.toast("Time's up!"); } }, 1000);
    });
    wrap.querySelector(".stop").addEventListener("click", function () { clearInterval(timer); });
  }, null);
  TK.register("world-clock", function (root) {
    var zones = [["Local", null], ["Kolkata, India", "Asia/Kolkata"], ["London, UK", "Europe/London"], ["New York, USA", "America/New_York"], ["Los Angeles, USA", "America/Los_Angeles"], ["Dubai, UAE", "Asia/Dubai"], ["Singapore", "Asia/Singapore"], ["Tokyo, Japan", "Asia/Tokyo"], ["Sydney, Australia", "Australia/Sydney"]];
    var wrap = TK.el('<div class="stat-grid out"></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      out.innerHTML = zones.map(function (z) {
        var opts = { hour: "2-digit", minute: "2-digit", second: "2-digit", weekday: "short", hour12: true };
        if (z[1]) opts.timeZone = z[1];
        return '<div class="stat"><strong>' + new Date().toLocaleTimeString("en-IN", opts) + "</strong><span>" + z[0] + "</span></div>";
      }).join("");
    }
    update(); var iv = setInterval(update, 1000);
    new MutationObserver(function () { if (!document.body.contains(wrap)) clearInterval(iv); }).observe(document.body, { childList: true, subtree: true });
  }, null);

  // ── Image pixel tools (shared canvas engine) ──
  function imageTool(root, applyFn, logicName) {
    var wrap = TK.el("<div></div>"); root.appendChild(wrap);
    var stage = TK.el('<div class="img-stage"></div>'); root.appendChild(stage);
    wrap.appendChild(TK.dropzone({ accept: "image/*", label: "Drop an image", onFiles: function (files) {
      TK.loadImage(files[0]).then(function (res) {
        var img = res.img;
        var cv = document.createElement("canvas"); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
        var ctx = cv.getContext("2d"); ctx.drawImage(img, 0, 0);
        var data = ctx.getImageData(0, 0, cv.width, cv.height);
        applyFn(data, cv, ctx);
        stage.innerHTML = "";
        var preview = document.createElement("canvas");
        var scale = Math.min(1, 640 / cv.width); preview.width = cv.width * scale; preview.height = cv.height * scale;
        preview.getContext("2d").drawImage(cv, 0, 0, preview.width, preview.height);
        stage.appendChild(preview);
        var btn = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download PNG</button></div>');
        btn.querySelector("button").addEventListener("click", function () { cv.toBlob(function (b) { if (b) TK.download(b, "toolkaro-" + logicName + ".png"); }); });
        stage.appendChild(btn);
        URL.revokeObjectURL(res.url);
      }).catch(function (e) { TK.toast(e.message); });
    } }));
  }
  function pixelLoop(data, fn) { var d = data.data; for (var i = 0; i < d.length; i += 4) fn(d, i); }
  var IMG = {
    grayscale: function (data) { pixelLoop(data, function (d, i) { var g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; d[i] = d[i + 1] = d[i + 2] = g; }); },
    sepia: function (data) { pixelLoop(data, function (d, i) { var r = d[i], g = d[i + 1], b = d[i + 2]; d[i] = Math.min(255, 0.393 * r + 0.769 * g + 0.189 * b); d[i + 1] = Math.min(255, 0.349 * r + 0.686 * g + 0.168 * b); d[i + 2] = Math.min(255, 0.272 * r + 0.534 * g + 0.131 * b); }); },
    invert: function (data) { pixelLoop(data, function (d, i) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; }); },
    threshold: function (data) { pixelLoop(data, function (d, i) { var g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; var v = g >= 128 ? 255 : 0; d[i] = d[i + 1] = d[i + 2] = v; }); },
    pixelate: function (data, cv, ctx) {
      var size = 12, w = cv.width, h = cv.height;
      var small = document.createElement("canvas"); small.width = Math.max(1, Math.floor(w / size)); small.height = Math.max(1, Math.floor(h / size));
      small.getContext("2d").drawImage(cv, 0, 0, small.width, small.height);
      ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, w, h); ctx.drawImage(small, 0, 0, w, h);
    }
  };
  window.TKB2.IMG = IMG;
  [["grayscale-image", IMG.grayscale, "grayscale"], ["sepia-image", IMG.sepia, "sepia"], ["invert-image-colors", IMG.invert, "invert"], ["black-white-threshold", IMG.threshold, "threshold"]
  ].forEach(function (cfg) {
    TK.register(cfg[0], function (root) {
      imageTool(root, function (data, cv, ctx) { cfg[1](data); ctx.putImageData(data, 0, 0); }, cfg[2]);
    }, cfg[1]);
  });
  TK.register("pixelate-image", function (root) {
    imageTool(root, function (data, cv, ctx) { IMG.pixelate(data, cv, ctx); }, "pixelate");
  }, null);
  TK.register("image-dimensions", function (root) {
    var wrap = TK.el("<div></div>"); root.appendChild(wrap);
    var out = TK.el('<div class="stat-grid"></div>'); root.appendChild(out);
    wrap.appendChild(TK.dropzone({ accept: "image/*", multiple: true, label: "Drop one or more images", onFiles: function (files) {
      out.innerHTML = "";
      files.forEach(function (f) {
        TK.loadImage(f).then(function (res) {
          var w = res.img.naturalWidth, h = res.img.naturalHeight, g = (function gcd(a, b) { return b ? gcd(b, a % b) : a; })(w, h);
          var cell = TK.el('<div class="stat"><strong>' + w + " × " + h + "</strong><span>" + TK.esc(f.name) + " · ratio " + (w / g) + ":" + (h / g) + " · " + (w * h / 1e6).toFixed(2) + " MP · " + TK.fmtBytes(f.size) + "</span></div>");
          out.appendChild(cell); URL.revokeObjectURL(res.url);
        });
      });
    } }));
  }, null);

  // ── PDF additions (PDF-lib / PDF.js are vendored) ──
  function pdfTool(root, handler) {
    var wrap = TK.el("<div></div>"); root.appendChild(wrap);
    var out = TK.el('<div class="calc-result"></div>'); root.appendChild(out);
    wrap.appendChild(TK.dropzone({ accept: ".pdf,application/pdf", label: "Drop a PDF", onFiles: function (files) {
      handler(files[0], out).catch(function (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; });
    } }));
  }
  TK.register("pdf-to-text", function (root) {
    pdfTool(root, async function (file, out) {
      if (!window.pdfjsLib) throw new Error("PDF engine still loading — try again in a moment.");
      var buf = await file.arrayBuffer();
      var pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
      var parts = [];
      for (var p = 1; p <= pdf.numPages; p++) {
        var page = await pdf.getPage(p);
        var tc = await page.getTextContent();
        parts.push("— Page " + p + " —\n" + tc.items.map(function (i) { return i.str; }).join(" "));
      }
      var text = parts.join("\n\n");
      out.innerHTML = "";
      var ta = TK.el('<label class="fld"><span>Extracted text (' + pdf.numPages + ' pages)</span><textarea rows="12" readonly></textarea></label>');
      ta.querySelector("textarea").value = text;
      out.appendChild(ta);
      var btn = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download .txt</button></div>');
      btn.querySelector("button").addEventListener("click", function () { TK.downloadText(text, file.name.replace(/\.pdf$/i, "") + ".txt"); });
      out.appendChild(btn);
    });
  }, null);
  TK.register("text-to-pdf", function (root) {
    TK.textTool(root, { placeholder: "Type or paste the text for your PDF…", actions: [{ label: "Create PDF", run: function (t) {
      if (!window.PDFLib) throw new Error("PDF engine still loading.");
      window.PDFLib.PDFDocument.create().then(function (doc) {
        var font; return doc.embedFont(window.PDFLib.StandardFonts.Helvetica).then(function (f) { font = f;
          var size = 11, margin = 54, width = 595, height = 842, maxChars = 88;
          var wrapped = [];
          t.split("\n").forEach(function (para) {
            var words = para.split(/\s+/), line = "";
            words.forEach(function (w) { if ((line + " " + w).trim().length > maxChars) { wrapped.push(line.trim()); line = w; } else line += " " + w; });
            wrapped.push(line.trim());
          });
          var page = doc.addPage([width, height]), y = height - margin;
          wrapped.forEach(function (line) {
            if (y < margin) { page = doc.addPage([width, height]); y = height - margin; }
            page.drawText(line.replace(/[^\x20-\x7E]/g, "?"), { x: margin, y: y, size: size, font: font });
            y -= size * 1.5;
          });
          return doc.save();
        }).then(function (bytes) { TK.download(new Blob([bytes], { type: "application/pdf" }), "toolkaro-text.pdf"); });
      }).catch(function (e) { TK.toast(e.message); });
      return { out: t, note: "Building your PDF — the download will start in a moment." };
    } }] });
  }, null);
  TK.register("delete-pdf-pages", function (root) {
    var ctl = TK.el('<div class="btn-row"><label class="fld grow"><span>Pages to delete (e.g. 2, 4-6)</span><input class="spec" value="2"></label></div>');
    root.appendChild(ctl);
    pdfTool(root, async function (file, out) {
      if (!window.PDFLib) throw new Error("PDF engine still loading.");
      var buf = await file.arrayBuffer();
      var doc = await window.PDFLib.PDFDocument.load(buf);
      var total = doc.getPageCount(), drop = {};
      ctl.querySelector(".spec").value.split(",").forEach(function (part) {
        part = part.trim(); if (!part) return;
        if (part.includes("-")) { var ab = part.split("-"); for (var i = +ab[0]; i <= +ab[1]; i++) drop[i] = 1; }
        else drop[+part] = 1;
      });
      var keep = []; for (var p = 1; p <= total; p++) if (!drop[p]) keep.push(p - 1);
      if (!keep.length) throw new Error("That would delete every page.");
      // Remove from the end so indices stay valid
      var idxs = Object.keys(drop).map(Number).filter(function (n) { return n >= 1 && n <= total; }).sort(function (a, b) { return b - a; });
      idxs.forEach(function (n) { doc.removePage(n - 1); });
      var bytes = await doc.save();
      TK.download(new Blob([bytes], { type: "application/pdf" }), file.name.replace(/\.pdf$/i, "") + "-trimmed.pdf");
      out.innerHTML = "<p>Removed " + idxs.length + " page(s). " + keep.length + " page(s) remain — download started.</p>";
    });
  }, null);
  TK.register("reverse-pdf-pages", function (root) {
    pdfTool(root, async function (file, out) {
      if (!window.PDFLib) throw new Error("PDF engine still loading.");
      var buf = await file.arrayBuffer();
      var src = await window.PDFLib.PDFDocument.load(buf);
      var doc = await window.PDFLib.PDFDocument.create();
      var idxs = src.getPageIndices().reverse();
      var pages = await doc.copyPages(src, idxs);
      pages.forEach(function (p) { doc.addPage(p); });
      var bytes = await doc.save();
      TK.download(new Blob([bytes], { type: "application/pdf" }), file.name.replace(/\.pdf$/i, "") + "-reversed.pdf");
      out.innerHTML = "<p>Reversed " + idxs.length + " pages — download started.</p>";
    });
  }, null);

  // ── Media: tone + metronome (Web Audio) ──
  TK.register("tone-generator", function (root) {
    var wrap = TK.el('<div><div class="btn-row"><label class="fld inline"><span>Frequency (Hz)</span><input type="number" class="f" value="440" min="20" max="20000"></label><label class="fld inline"><span>Waveform</span><select class="w"><option>sine</option><option>square</option><option>sawtooth</option><option>triangle</option></select></label></div><div class="btn-row"><button type="button" class="btn primary play">Play 2 seconds</button><button type="button" class="btn ghost dl">Download WAV (2s)</button></div></div>');
    root.appendChild(wrap);
    var AC = window.AudioContext || window.webkitAudioContext;
    wrap.querySelector(".play").addEventListener("click", function () {
      if (!AC) { TK.toast("Web Audio is not available here"); return; }
      var ctx = new AC(), osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = wrap.querySelector(".w").value; osc.frequency.value = parseFloat(wrap.querySelector(".f").value) || 440;
      gain.gain.setValueAtTime(0.15, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2);
      osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 2);
      osc.onended = function () { ctx.close(); };
    });
    wrap.querySelector(".dl").addEventListener("click", function () {
      var rate = 44100, secs = 2, freq = parseFloat(wrap.querySelector(".f").value) || 440, type = wrap.querySelector(".w").value;
      var frames = rate * secs, buf = new ArrayBuffer(44 + frames * 2), v = new DataView(buf);
      function ws(off, s) { for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); }
      ws(0, "RIFF"); v.setUint32(4, 36 + frames * 2, true); ws(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); ws(36, "data"); v.setUint32(40, frames * 2, true);
      for (var i = 0; i < frames; i++) {
        var t = i / rate, ph = (t * freq) % 1, s;
        if (type === "square") s = ph < 0.5 ? 0.6 : -0.6;
        else if (type === "sawtooth") s = 2 * ph - 1;
        else if (type === "triangle") s = 2 * Math.abs(2 * ph - 1) - 1;
        else s = Math.sin(2 * Math.PI * freq * t);
        v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s * 0.7)) * 32767, true);
      }
      TK.download(new Blob([buf], { type: "audio/wav" }), "tone-" + freq + "hz.wav");
    });
  }, null);
  TK.register("metronome", function (root) {
    var wrap = TK.el('<div><div class="btn-row"><label class="fld inline"><span>Tempo (BPM)</span><input type="number" class="bpm" value="90" min="30" max="260"></label></div><p class="big beat" style="font-size:32px;font-weight:800">●</p><div class="btn-row"><button type="button" class="btn primary toggle">Start</button></div></div>');
    root.appendChild(wrap);
    var AC = window.AudioContext || window.webkitAudioContext, timer = null, ctx = null, beatEl = wrap.querySelector(".beat"), on = false;
    wrap.querySelector(".toggle").addEventListener("click", function (e) {
      if (on) { clearInterval(timer); on = false; e.target.textContent = "Start"; beatEl.style.opacity = 0.25; return; }
      if (!AC) { TK.toast("Web Audio is not available here"); return; }
      ctx = ctx || new AC();
      var bpm = Math.max(30, Math.min(260, parseFloat(wrap.querySelector(".bpm").value) || 90));
      function click() {
        var osc = ctx.createOscillator(), g = ctx.createGain();
        osc.frequency.value = 1200; g.gain.setValueAtTime(0.25, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
        osc.connect(g); g.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.08);
        beatEl.style.opacity = beatEl.style.opacity === "1" ? 0.25 : 1;
      }
      click(); timer = setInterval(click, 60000 / bpm); on = true; e.target.textContent = "Stop";
    });
  }, null);
  TK.register("noise-generator", function (root) {
    var wrap = TK.el('<div class="btn-row"><button type="button" class="btn primary dl">Download 5s of white noise (WAV)</button></div><p class="note">For focus, sleep masking or speaker tests.</p>');
    root.appendChild(wrap);
    wrap.querySelector(".dl").addEventListener("click", function () {
      var rate = 44100, frames = rate * 5, buf = new ArrayBuffer(44 + frames * 2), v = new DataView(buf);
      function ws(off, s) { for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); }
      ws(0, "RIFF"); v.setUint32(4, 36 + frames * 2, true); ws(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); ws(36, "data"); v.setUint32(40, frames * 2, true);
      for (var i = 0; i < frames; i++) v.setInt16(44 + i * 2, (Math.random() * 2 - 1) * 0.4 * 32767, true);
      TK.download(new Blob([buf], { type: "audio/wav" }), "white-noise-5s.wav");
    });
  }, null);

  // ── File additions ──
  TK.register("file-hash-checksum", function (root) {
    var wrap = TK.el("<div></div>"); root.appendChild(wrap);
    var out = TK.el('<div class="calc-result"></div>'); root.appendChild(out);
    wrap.appendChild(TK.dropzone({ label: "Drop a file to hash", onFiles: function (files) {
      var f = files[0];
      f.arrayBuffer().then(function (buf) { return TK.sha256(buf); }).then(function (hex) {
        out.innerHTML = "<p><strong>" + TK.esc(f.name) + "</strong> (" + TK.fmtBytes(f.size) + ")</p><p>SHA-256: <code>" + hex + "</code></p>";
      });
    } }));
  }, null);
  TK.register("file-compare", function (root) {
    var wrap = TK.el("<div></div>"); root.appendChild(wrap);
    var out = TK.el('<div class="calc-result"></div>'); root.appendChild(out);
    var picked = [];
    wrap.appendChild(TK.dropzone({ multiple: true, label: "Drop exactly two files to compare", onFiles: function (files) {
      picked = files.slice(0, 2);
      if (picked.length < 2) { out.innerHTML = "<p>Pick two files.</p>"; return; }
      Promise.all(picked.map(function (f) { return f.arrayBuffer().then(function (b) { return TK.sha256(b); }); })).then(function (hashes) {
        var same = hashes[0] === hashes[1] && picked[0].size === picked[1].size;
        out.innerHTML = "<p class='big'>" + (same ? "✓ Identical — same size and SHA-256." : "✗ Different files.") + "</p><p>" + TK.esc(picked[0].name) + ": " + hashes[0].slice(0, 24) + "…</p><p>" + TK.esc(picked[1].name) + ": " + hashes[1].slice(0, 24) + "…</p>";
      });
    } }));
  }, null);
  TK.register("duplicate-file-finder", function (root) {
    var wrap = TK.el("<div></div>"); root.appendChild(wrap);
    var out = TK.el('<div class="calc-result"></div>'); root.appendChild(out);
    wrap.appendChild(TK.dropzone({ multiple: true, label: "Drop several files — duplicates are matched by content hash", onFiles: function (files) {
      Promise.all(files.map(function (f) { return f.arrayBuffer().then(function (b) { return TK.sha256(b); }).then(function (h) { return { name: f.name, hash: h, size: f.size }; }); })).then(function (rows) {
        var groups = {};
        rows.forEach(function (r) { (groups[r.hash] = groups[r.hash] || []).push(r); });
        var dups = Object.keys(groups).filter(function (h) { return groups[h].length > 1; });
        out.innerHTML = dups.length
          ? dups.map(function (h) { return "<p><strong>Duplicate set (" + TK.fmtBytes(groups[h][0].size) + " each):</strong> " + groups[h].map(function (r) { return TK.esc(r.name); }).join(", ") + "</p>"; }).join("")
          : "<p>✓ No duplicates found among " + rows.length + " files.</p>";
      });
    } }));
  }, null);
})();
