// Batch 2 tools — original implementations built on the shared TK scaffolds.
// Each tool registers a render function plus (where practical) a pure
// `logic` function/object so the smoke tests can verify known answers.
(function () {
  "use strict";

  function lines(t) { return t.split("\n"); }
  function graphemeList(t) {
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
      return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(String(t)), function (x) { return x.segment; });
    }
    return Array.from(String(t));
  }
  // X (Twitter) weighted length: URLs count 23, CJK and most emoji count 2,
  // everything else 1 — the twitter-text weighting rules.
  function xWeightedLength(t) {
    var noUrls = String(t).replace(/https?:\/\/[^\s]+/g, function () { return ""; });
    var urlCount = (String(t).match(/https?:\/\/[^\s]+/g) || []).length;
    var total = urlCount * 23;
    Array.from(noUrls).forEach(function (ch) {
      var cp = ch.codePointAt(0);
      var light = cp <= 0x10FF || (cp >= 0x2000 && cp <= 0x200D) || (cp >= 0x2010 && cp <= 0x201F) || (cp >= 0x2032 && cp <= 0x2037);
      total += light ? 1 : 2;
    });
    return total;
  }
  window.TKB2X = { xWeightedLength: xWeightedLength, graphemes: graphemeList };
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
      var seen = new Set(), out = [];
      function push(m) { if (m && !seen.has(m)) { seen.add(m); out.push(m); } }
      if (kind === "urls") {
        var um, ure = /https?:\/\/[^\s<>"']+/g;
        while ((um = ure.exec(t))) {
          var u = um[0];
          // Trim trailing sentence punctuation, but keep balanced parentheses
          // (Wikipedia-style URLs legitimately end in ")").
          for (;;) {
            var last = u.charAt(u.length - 1);
            if (".,;:!?".indexOf(last) >= 0) { u = u.slice(0, -1); continue; }
            if (last === ")") {
              var open = (u.match(/\(/g) || []).length, close = (u.match(/\)/g) || []).length;
              if (close > open) { u = u.slice(0, -1); continue; }
            }
            break;
          }
          push(u);
        }
        return out.join("\n");
      }
      if (kind === "numbers") {
        // Default mode: plain integers and decimals only. Date-shaped,
        // IP-shaped and version-shaped runs are skipped whole, not shredded.
        var scrubbed = t.replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ").replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, " ").replace(/(?<!\d)\d+(?:\.\d+){2,}\b/g, " ");
        (scrubbed.match(/-?\d[\d,]*(?:\.\d+)?/g) || []).forEach(push);
        return out.join("\n");
      }
      if (kind === "phones") {
        var pm, pre = /(?:\+?\d[\d\s().-]{7,}\d)/g;
        while ((pm = pre.exec(t))) {
          var raw = pm[0];
          if (/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) continue; // a date, not a phone
          var digits = raw.replace(/\D/g, ""), trimmed = raw.trim();
          if (digits.length === 10) push(trimmed);
          else if (trimmed.charAt(0) === "+" && digits.length >= 11 && digits.length <= 15) push(trimmed);
          else if (digits.length === 12 && digits.indexOf("91") === 0) push(trimmed); // IN number with country code, no +
          else if (digits.length === 11 && digits.charAt(0) === "0") push(trimmed); // trunk-0 STD format
        }
        return out.join("\n");
      }
      var re = {
        emails: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
        hashtags: /#[\p{L}\p{N}_]+/gu,
        mentions: /(?<![\p{L}\p{N}._%+\-])@[\p{L}\p{N}_.]+/gu
      }[kind];
      (t.match(re) || []).forEach(push);
      return out.join("\n");
    },
    removeEmptyLines: function (t) { return lines(t).filter(function (l) { return l.trim() !== ""; }).join("\n"); },
    trimLines: function (t) { return lines(t).map(function (l) { return l.trim(); }).join("\n"); },
    collapseSpaces: function (t) { return t.replace(/[ \t\u00A0\u2000-\u200A\u202F\u205F\u3000]+/g, " ").replace(/ +\n/g, "\n"); },
    stripHtml: function (t) {
      // Parse as real HTML so plain text like "a < b > c" survives, block
      // boundaries become line breaks, and entities are decoded.
      try {
        var doc = new DOMParser().parseFromString(String(t), "text/html");
        doc.querySelectorAll("script,style").forEach(function (n) { n.remove(); });
        doc.querySelectorAll("p,div,li,tr,h1,h2,h3,h4,h5,h6,blockquote,pre,section,article,br").forEach(function (n) { n.appendChild(doc.createTextNode("\n")); });
        var txt = (doc.body ? doc.body.textContent : "") || "";
        return txt.replace(/[ \t\u00A0]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
      } catch (e) {
        var ta = document.createElement("textarea");
        ta.innerHTML = String(t).replace(/<[^>]+>/g, " ");
        return ta.value.replace(/\s+/g, " ").trim();
      }
    },
    addLineNumbers: function (t) { return lines(t).map(function (l, i) { return (i + 1) + ". " + l; }).join("\n"); },
    removeLineNumbers: function (t) {
      // Only strip when the numbers are the consecutive 1, 2, 3… sequence the
      // Add button produces — a line like "2024. was a year" is real content.
      var ls = lines(t), expect = 1, stripping = true;
      return ls.map(function (l) {
        if (!stripping) return l;
        var m = l.match(/^(\d+)\. /);
        if (m && Number(m[1]) === expect) { expect++; return l.slice(m[0].length); }
        stripping = false; return l;
      }).join("\n");
    },
    repeatText: function (t, n) { var out = []; for (var i = 0; i < n; i++) out.push(t); return out.join("\n"); },
    wordFrequency: function (t) {
      var counts = new Map();
      (t.toLowerCase().match(/[\p{L}\p{N}']+/gu) || []).forEach(function (w) { counts.set(w, (counts.get(w) || 0) + 1); });
      return Array.from(counts.keys()).sort(function (a, b) { return counts.get(b) - counts.get(a) || a.localeCompare(b); })
        .map(function (w) { return w + ": " + counts.get(w); }).join("\n");
    },
    duplicateWords: function (t) {
      var doubles = [], m, re = /([\p{L}\p{N}']+)\s+\1(?![\p{L}\p{N}'])/giu;
      while ((m = re.exec(t))) doubles.push(m[0]);
      var freq = new Map();
      (t.toLowerCase().match(/[\p{L}\p{N}']+/gu) || []).forEach(function (w) { freq.set(w, (freq.get(w) || 0) + 1); });
      var over = Array.from(freq.keys()).filter(function (w) { return freq.get(w) > 2; }).sort(function (a, b) { return freq.get(b) - freq.get(a); })
        .map(function (w) { return w + " × " + freq.get(w); });
      return "Accidental doubles (same word twice in a row):\n" + (doubles.length ? doubles.join("\n") : "(none)") +
        "\n\nMost repeated words (3+ times):\n" + (over.length ? over.join("\n") : "(none)");
    },
    smartQuotes: function (t, opts) {
      opts = opts || {};
      var s = t.replace(/[‘’‚]/g, "'").replace(/[“”„]/g, '"');
      if (opts.dashes) s = s.replace(/[–—]/g, "-");
      if (opts.ellipsis) s = s.replace(/…/g, "...");
      return s;
    },
    whitespaceViz: function (t) { return t.replace(/\r/g, "␍").replace(/ /g, "·").replace(/\t/g, "→\t").replace(/ /g, "␣").replace(/\n/g, "¶\n"); },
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
      if (style === "strike") return graphemeList(t).map(function (c) { return (c === "\n" || c === " ") ? c : c + "̶"; }).join("");
      if (style === "upside") {
        var flip = { a: "ɐ", b: "q", c: "ɔ", d: "p", e: "ǝ", f: "ɟ", g: "ƃ", h: "ɥ", i: "ᴉ", j: "ɾ", k: "ʞ", l: "l", m: "ɯ", n: "u", o: "o", p: "d", q: "b", r: "ɹ", s: "s", t: "ʇ", u: "n", v: "ʌ", w: "ʍ", x: "x", y: "ʎ", z: "z", "2": "Ƨ", "3": "Ɛ", "5": "ϛ", "6": "9", "7": "ㄥ", "9": "6", ".": "˙", ",": "'", "?": "¿", "!": "¡", "(": ")", ")": "(", "[": "]", "]": "[", "{": "}", "}": "{", "&": "⅋", "_": "‾" };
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
      // The full Mathematical Alphanumeric Symbols block: contiguous ranges
      // for bold, italic, bold-italic, script, fraktur, double-struck,
      // sans (all four), monospace — capitals, smalls and digits.
      var ranges = [
        [0x1D400, 0x1D419, 0x1D41A, 0x1D433, 0x1D7CE], [0x1D434, 0x1D44D, 0x1D44E, 0x1D467, null],
        [0x1D468, 0x1D481, 0x1D482, 0x1D49B, 0x1D7D8], [0x1D49C, 0x1D4B5, 0x1D4B6, 0x1D4CF, null],
        [0x1D4D0, 0x1D4E9, 0x1D4EA, 0x1D503, null], [0x1D504, 0x1D51D, 0x1D51E, 0x1D537, null],
        [0x1D538, 0x1D551, 0x1D552, 0x1D56B, 0x1D7D9], [0x1D56C, 0x1D585, 0x1D586, 0x1D59F, null],
        [0x1D5A0, 0x1D5B9, 0x1D5BA, 0x1D5D3, 0x1D7E2], [0x1D5D4, 0x1D5ED, 0x1D5EE, 0x1D607, 0x1D7EC],
        [0x1D608, 0x1D621, 0x1D622, 0x1D63B, null], [0x1D63C, 0x1D655, 0x1D656, 0x1D66F, 0x1D7F6],
        [0x1D670, 0x1D689, 0x1D68A, 0x1D6A3, 0x1D7F6]
      ];
      ranges.forEach(function (r) {
        for (var i = 0; i < 26; i++) {
          rev[String.fromCodePoint(r[0] + i)] = String.fromCharCode(65 + i);
          rev[String.fromCodePoint(r[2] + i)] = String.fromCharCode(97 + i);
        }
        if (r[4] != null) for (var d = 0; d < 10; d++) rev[String.fromCodePoint(r[4] + d)] = String(d);
      });
      // Letterlike exceptions that live outside the contiguous ranges.
      var exc = { "ℬ": "B", "ℰ": "E", "ℱ": "F", "ℋ": "H", "ℐ": "I", "ℒ": "L", "ℳ": "M", "ℛ": "R", "ℯ": "e", "ℊ": "g", "ℴ": "o", "ℭ": "C", "ℌ": "H", "ℑ": "I", "ℜ": "R", "ℨ": "Z", "ℂ": "C", "ℍ": "H", "ℕ": "N", "ℙ": "P", "ℚ": "Q", "ℝ": "R", "ℤ": "Z", "ℎ": "h" };
      Object.keys(exc).forEach(function (k) { rev[k] = exc[k]; });
      return Array.from(t.replace(/̶/g, "")).map(function (c) { return rev[c] || c; }).join("");
    },
    morse: function (t, decode) {
      var M = { A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..", "1": ".----", "2": "..---", "3": "...--", "4": "....-", "5": ".....", "6": "-....", "7": "--...", "8": "---..", "9": "----.", "0": "-----", ".": ".-.-.-", ",": "--..--", "?": "..--..", "/": "-..-.", "-": "-....-", "(": "-.--.", ")": "-.--.-" };
      if (!decode) return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().split("").map(function (c) { return c === " " ? "/" : (M[c] || "<?>"); }).join(" ");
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
      function escAttr(s) { return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"); }
      function inline(s) {
        return s.replace(/&/g, "&amp;").replace(/</g, "&lt;")
          .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (m, alt, src) { return '<img src="' + escAttr(src) + '" alt="' + escAttr(alt) + '">'; })
          .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>")
          .replace(/`([^`]+)`/g, "<code>$1</code>")
          .replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (m, txt, href) { return '<a href="' + escAttr(href) + '">' + txt + "</a>"; });
      }
      function escCode(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
      var html = [], listType = null, inFence = false, fenceBuf = [], tableBuf = null;
      function closeList() { if (listType) { html.push(listType === "ol" ? "</ol>" : "</ul>"); listType = null; } }
      function flushTable() {
        if (!tableBuf) return;
        var rows = tableBuf; tableBuf = null;
        if (rows.length > 1 && rows[1].length && rows[1].every(function (c) { return /^:?-{1,}:?$/.test(c); })) {
          var head = rows[0], body = rows.slice(2);
          html.push("<table><thead><tr>" + head.map(function (c) { return "<th>" + inline(c) + "</th>"; }).join("") + "</tr></thead><tbody>" +
            body.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + inline(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>");
        } else rows.forEach(function (r) { html.push("<p>" + inline(r.join(" | ")) + "</p>"); });
      }
      function splitRow(l) { var x = l.trim(); if (x.charAt(0) === "|") x = x.slice(1); if (x.charAt(x.length - 1) === "|") x = x.slice(0, -1); return x.split("|").map(function (c) { return c.trim(); }); }
      lines(t).forEach(function (l) {
        var m;
        if (/^\s*```/.test(l)) {
          if (inFence) { html.push("<pre><code>" + escCode(fenceBuf.join("\n")) + "</code></pre>"); fenceBuf = []; inFence = false; }
          else { closeList(); flushTable(); inFence = true; }
          return;
        }
        if (inFence) { fenceBuf.push(l); return; }
        if (/^\s*\|/.test(l) || (l.indexOf("|") > 0 && tableBuf)) { closeList(); tableBuf = tableBuf || []; tableBuf.push(splitRow(l)); return; }
        flushTable();
        if ((m = l.match(/^(#{1,6})\s+(.*)/))) { closeList(); html.push("<h" + m[1].length + ">" + inline(m[2]) + "</h" + m[1].length + ">"); }
        else if ((m = l.match(/^\s*[-*]\s+(.*)/))) { if (listType !== "ul") { closeList(); html.push("<ul>"); listType = "ul"; } html.push("<li>" + inline(m[1]) + "</li>"); }
        else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (listType !== "ol") { closeList(); html.push("<ol>"); listType = "ol"; } html.push("<li>" + inline(m[1]) + "</li>"); }
        else if ((m = l.match(/^\s*>\s?(.*)/))) { closeList(); html.push("<blockquote>" + inline(m[1]) + "</blockquote>"); }
        else if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { closeList(); html.push("<hr>"); }
        else if (l.trim() === "") closeList();
        else { closeList(); html.push("<p>" + inline(l) + "</p>"); }
      });
      if (inFence) html.push("<pre><code>" + escCode(fenceBuf.join("\n")) + "</code></pre>");
      closeList(); flushTable();
      return html.join("\n");
    },
    htmlToMd: function (t) {
      var decoded = t;
      try { var ta = document.createElement("textarea"); ta.innerHTML = t; decoded = ta.value; } catch (e) { /* keep raw */ }
      return decoded.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, function (m, c) { return "\n```\n" + c.replace(/<[^>]+>/g, "") + "\n```\n"; })
        .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, function (m, n, c) { return "\n" + "#".repeat(Number(n)) + " " + c.replace(/<[^>]+>/g, "").trim() + "\n"; })
        .replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, "**$1**").replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, "**$1**")
        .replace(/<em[^>]*>([\s\S]*?)<\/em>/gi, "*$1*").replace(/<i[^>]*>([\s\S]*?)<\/i>/gi, "*$1*")
        .replace(/<a[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi, function (m, dq, sq, txt) { return "[" + txt.replace(/<[^>]+>/g, "") + "](" + (dq || sq) + ")"; })
        .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, "`$1`")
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
      { label: "Remove 'N.' numbering", run: F.removeLineNumbers }]);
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
    var ctl = TK.el('<div class="btn-row"><label class="fld inline"><span>Copies</span><input type="number" class="n" value="3" min="1" max="1000"></label><label class="fld inline"><span>Separator (use \\n for newline, empty = none)</span><input class="sep" value="\\n"></label><label class="chk"><input type="checkbox" class="num"> Number copies ({n} in text also works)</label></div>');
    root.appendChild(ctl);
    textAct(root, "Text to repeat…", [{ label: "Repeat", run: function (t) {
      var n = Math.max(1, Math.min(1000, parseInt(ctl.querySelector(".n").value, 10) || 1));
      var sep = ctl.querySelector(".sep").value.replace(/\\n/g, "\n").replace(/\\t/g, "\t");
      var numbered = ctl.querySelector(".num").checked, out = [];
      for (var i = 0; i < n; i++) {
        var copy = t.split("{n}").join(String(i + 1));
        out.push(numbered ? (i + 1) + ". " + copy : copy);
      }
      return out.join(sep);
    } }]);
  }, F.repeatText);

  TK.register("find-and-replace", function (root) {
    var ctl = TK.el('<div class="btn-row"><label class="fld grow"><span>Find</span><input class="find"></label><label class="fld grow"><span>Replace with</span><input class="repl"></label><label class="chk"><input type="checkbox" class="rx"> Use regex</label><label class="chk"><input type="checkbox" class="ci"> Case-insensitive</label><label class="chk"><input type="checkbox" class="ww"> Whole word</label></div><p class="note rx-note" hidden>In regex mode the replacement can use $&amp; (whole match) and $1, $2… (capture groups).</p>');
    root.appendChild(ctl);
    ctl.querySelector(".rx").addEventListener("change", function () { ctl.querySelector(".rx-note").hidden = !ctl.querySelector(".rx").checked; });
    textAct(root, "", [{ label: "Replace all", run: function (t) {
      var f = ctl.querySelector(".find").value, r = ctl.querySelector(".repl").value;
      if (!f) throw new Error("Enter something to find.");
      var ci = ctl.querySelector(".ci").checked, ww = ctl.querySelector(".ww").checked;
      function esc(x) { return x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
      if (ctl.querySelector(".rx").checked) {
        var pat = ww ? "\\b(?:" + f + ")\\b" : f;
        return t.replace(new RegExp(pat, ci ? "gi" : "g"), r);
      }
      var pat2 = esc(f);
      if (ww) pat2 = "\\b" + pat2 + "\\b";
      return t.replace(new RegExp(pat2, ci ? "gi" : "g"), function () { return r; });
    } }]);
  }, null);

  TK.register("text-diff", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Original text</span><textarea class="a" rows="7"></textarea></label><label class="fld"><span>Changed text</span><textarea class="b" rows="7"></textarea></label><div class="btn-row"><button type="button" class="btn primary go">Compare</button></div><label class="fld"><span>Differences (- removed, + added)</span><textarea class="out" rows="9" readonly></textarea></label></div>');
    root.appendChild(wrap);
    wrap.querySelector(".go").addEventListener("click", function () {
      var a = wrap.querySelector(".a").value, b = wrap.querySelector(".b").value;
      if (a.split("\n").length > 2000 || b.split("\n").length > 2000) {
        wrap.querySelector(".out").value = "⚠ Too large to compare line-by-line here (limit 2,000 lines per side) — the comparison table would freeze the tab. Split the files into smaller chunks.";
        return;
      }
      wrap.querySelector(".out").value = F.diffLines(a, b);
    });
  }, F.diffLines);

  // ── Counters (stat tools) ──
  TK.register("character-counter", function (root) {
    statTool(root, function (t) {
      return [["Characters (graphemes)", graphemeList(t).length], ["Code points", Array.from(t).length], ["Without spaces", graphemeList(t.replace(/\s/g, "")).length], ["UTF-8 bytes", new TextEncoder().encode(t).length], ["Words", (t.match(/\S+/g) || []).length]];
    });
  }, null);
  TK.register("sentence-counter", function (root) {
    statTool(root, function (t) {
      var s = TK.tools["word-counter"].logic.splitSentences(t);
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
  function splitCaseWords(t) {
    return String(t).replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
      .trim().split(/[^A-Za-z0-9]+/).filter(Boolean);
  }
  function caseWord(t, mode) {
    var words = splitCaseWords(t).map(function (w) { return w.toLowerCase(); });
    var MINOR = { a: 1, an: 1, the: 1, and: 1, but: 1, or: 1, nor: 1, of: 1, in: 1, on: 1, at: 1, to: 1, for: 1, with: 1, by: 1, from: 1, as: 1, per: 1, via: 1 };
    function cap(w) { return w.charAt(0).toUpperCase() + w.slice(1); }
    switch (mode) {
      case "camel": return words.map(function (w, i) { return i === 0 ? w : cap(w); }).join("");
      case "pascal": return words.map(cap).join("");
      case "constant": return words.join("_").toUpperCase();
      case "dot": return words.join(".");
      case "path": return words.join("/");
      case "title": {
        var tw = String(t).toLowerCase().split(/(\s+)/);
        var wordIdx = tw.map(function (x, i) { return /\S/.test(x) ? i : -1; }).filter(function (i) { return i >= 0; });
        return tw.map(function (part, i) {
          if (!/\S/.test(part)) return part;
          var isEdge = i === wordIdx[0] || i === wordIdx[wordIdx.length - 1];
          var bare = part.replace(/[^a-z0-9']/g, "");
          if (!isEdge && MINOR[bare]) return part;
          return part.replace(/[A-Za-z]/, function (c) { return c.toUpperCase(); });
        }).join("");
      }
      case "sentence": return String(t).split(/(?<=[.!?]\s+)|^/).map(function (part) {
        return part.replace(/[A-Za-z][A-Za-z0-9']*/g, function (w) { return (w.length >= 2 && w === w.toUpperCase()) ? w : w.toLowerCase(); })
          .replace(/^(\s*)([a-z])/, function (m, sp, c) { return sp + c.toUpperCase(); });
      }).join("");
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
  function parseCsv(t, delimiter) {
    // The one shared CSV parser for this file (same rules as the b3 parser):
    // a quote only opens a quoted field at field start, BOM is stripped.
    var d = delimiter || ",";
    var src = String(t == null ? "" : t);
    if (src.charCodeAt(0) === 0xFEFF) src = src.slice(1);
    var rows = [], row = [], cur = "", inQ = false;
    for (var i = 0; i < src.length; i++) {
      var c = src[i];
      if (inQ) { if (c === '"') { if (src[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += c; }
      else if (c === '"' && cur === "") inQ = true;
      else if (c === d) { row.push(cur); cur = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; row.push(cur); cur = ""; if (row.length > 1 || row[0] !== "") rows.push(row); row = []; }
      else cur += c;
    }
    row.push(cur); if (row.length > 1 || row[0] !== "") rows.push(row);
    return rows;
  }
  function stringifyCsv(rows, delimiter) {
    var d = delimiter || ",";
    return rows.map(function (r) {
      return r.map(function (c) {
        var v = String(c == null ? "" : c);
        return (v.indexOf(d) >= 0 || v.indexOf('"') >= 0 || v.indexOf("\n") >= 0 || v.indexOf("\r") >= 0) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }).join(d);
    }).join("\n");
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
      // Parse with the real RFC-4180 parser parameterised by the source
      // delimiter, then re-emit with proper quoting for the target. Quoted
      // fields are never split and data is never mutated.
      var rows = parseCsv(t, from);
      return stringifyCsv(rows, to);
    },
    dupRows: function (t) {
      var seen = new Set(), dups = 0, out = [];
      t.split("\n").forEach(function (l) { if (seen.has(l)) { dups++; } else { seen.add(l); out.push(l); } });
      return { out: out.join("\n"), note: dups + " duplicate row(s) removed." };
    },
    csvStats: function (t) {
      var rows = parseCsv(t);
      if (rows.length < 2) throw new Error("CSV needs a header plus rows.");
      var head = rows[0], out = [];
      head.forEach(function (h, ci) {
        var vals = rows.slice(1).map(function (r) { return r[ci]; });
        var nums = vals.map(Number).filter(function (n, i) { return String(vals[i] == null ? "" : vals[i]).trim() !== "" && !isNaN(n); });
        if (nums.length) {
          var sum = nums.reduce(function (a, b) { return a + b; }, 0);
          out.push(h + ": numeric, count " + nums.length + ", min " + Math.min.apply(null, nums) + ", max " + Math.max.apply(null, nums) + ", mean " + Math.round(sum / nums.length * 100) / 100);
        } else {
          var uniq = {}; vals.forEach(function (v) { uniq[v] = 1; });
          out.push(h + ": text, " + Object.keys(uniq).length + " unique value(s), " + vals.filter(function (v) { return String(v == null ? "" : v).trim() === ""; }).length + " empty");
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
      return { count: nums.length, sum: sum, mean: mean, median: median, mode: mode, min: sorted[0], max: sorted[sorted.length - 1], range: sorted[sorted.length - 1] - sorted[0], variance: variance, stdDev: Math.sqrt(variance), sampleStdDev: nums.length > 1 ? Math.sqrt(nums.reduce(function (a, n) { return a + Math.pow(n - mean, 2); }, 0) / (nums.length - 1)) : null, q1: pct(25), q3: pct(75), p90: pct(90), pct: pct };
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
    var ctl = TK.el('<div class="btn-row"><label class="fld grow"><span>utm_source</span><input class="s" value="newsletter"></label><label class="fld grow"><span>utm_medium</span><input class="m" value="email"></label><label class="fld grow"><span>utm_campaign</span><input class="c" value="launch"></label><label class="fld grow"><span>utm_term (optional)</span><input class="term" value=""></label><label class="fld grow"><span>utm_content (optional)</span><input class="content" value=""></label></div>');
    root.appendChild(ctl);
    textAct(root, "https://example.com/landing", [{ label: "Build campaign URL", run: function (t) {
      var base = String(t || "").trim();
      try { new URL(base); } catch (e) { throw new Error("Enter a valid base URL, including https://"); }
      var norm = function (x) { return String(x || "").trim().toLowerCase().replace(/\s+/g, "_"); };
      var url = D.utmBuild(base, norm(ctl.querySelector(".s").value), norm(ctl.querySelector(".m").value), norm(ctl.querySelector(".c").value));
      var extra = [];
      if (norm(ctl.querySelector(".term").value)) extra.push("utm_term=" + encodeURIComponent(norm(ctl.querySelector(".term").value)));
      if (norm(ctl.querySelector(".content").value)) extra.push("utm_content=" + encodeURIComponent(norm(ctl.querySelector(".content").value)));
      if (extra.length) {
        var hash = ""; var hi = url.indexOf("#"); if (hi >= 0) { hash = url.slice(hi); url = url.slice(0, hi); }
        url += (url.indexOf("?") >= 0 ? "&" : "?") + extra.join("&") + hash;
      }
      var note = /[?&]utm_/i.test(base) ? "Note: the base URL already had UTM parameters — check for duplicates." : (/\?/.test(base) ? "Note: the base URL already had a query string; UTM parameters were appended after it." : "");
      return note ? { out: url, note: note } : url;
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
      return "Population std dev: " + s.stdDev.toFixed(4) + "\nSample std dev:     " + (s.sampleStdDev == null ? "— (needs 2+ values)" : s.sampleStdDev.toFixed(4)) + "\nVariance (pop.):    " + s.variance.toFixed(4) + "\nMean:               " + s.mean.toFixed(4);
    } }]);
  }, null);
  TK.register("percentile-calculator", function (root) {
    var ctl = TK.el('<div class="btn-row"><label class="fld inline"><span>Percentile (0–100)</span><input type="number" class="p" value="90" min="0" max="100"></label></div>');
    root.appendChild(ctl);
    textAct(root, "4, 8, 15, 16, 23, 42", [{ label: "Calculate percentiles", run: function (t) {
      var s = D.stats((t.match(/-?\d+(?:\.\d+)?/g) || []).map(Number));
      var p = Math.max(0, Math.min(100, parseFloat(ctl.querySelector(".p").value)));
      if (isNaN(p)) p = 90;
      return "Q1 (25th): " + s.q1 + "\nMedian (50th): " + s.median + "\nQ3 (75th): " + s.q3 + "\nP90: " + s.p90 + "\nIQR: " + (s.q3 - s.q1) + "\nP" + p + ": " + s.pct(p);
    } }]);
  }, null);
  TK.register("csv-to-sql", function (root) {
    var ctl = TK.el('<div class="btn-row"><label class="fld inline"><span>Table name</span><input class="tbl" value="my_table"></label><label class="chk"><input type="checkbox" class="nulls" checked> Empty cells as NULL</label></div>');
    root.appendChild(ctl);
    textAct(root, "id,name\n1,Asha\n2,Ravi", [{ label: "Generate SQL INSERTs", run: function (t) {
      var rows = parseCsv(t); if (rows.length < 2) throw new Error("CSV needs a header plus rows.");
      var head = rows[0];
      var table = (ctl.querySelector(".tbl").value.trim() || "my_table").replace(/[^A-Za-z0-9_]/g, "_");
      var useNull = ctl.querySelector(".nulls").checked;
      function ident(h) { return '"' + String(h).replace(/"/g, '""') + '"'; }
      function val(c) {
        var v = String(c == null ? "" : c);
        if (v.trim() === "") return useNull ? "NULL" : "''";
        // Round-trip rule: only emit bare when the number reads back identically.
        if (String(Number(v)) === v) return v;
        return "'" + v.replace(/'/g, "''") + "'";
      }
      return rows.slice(1).map(function (r) {
        return "INSERT INTO " + table + " (" + head.map(ident).join(", ") + ") VALUES (" + head.map(function (_, i) { return val(r[i]); }).join(", ") + ");";
      }).join("\n");
    } }]);
  }, null);
  TK.register("sql-in-clause", function (root) {
    textAct(root, "apple\nbanana\n42", [{ label: "Build IN clause", run: function (t) {
      var seenV = new Set(), vals = [];
      t.split(/[\n,]/).map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (v) { if (!seenV.has(v)) { seenV.add(v); vals.push(v); } });
      return "IN (" + vals.map(function (v) { return String(Number(v)) === v ? v : "'" + v.replace(/'/g, "''") + "'"; }).join(", ") + ")";
    } }]);
  }, null);
  TK.register("mock-data-generator", function (root) {
    var ctl = TK.el('<div class="btn-row"><label class="fld inline"><span>Rows</span><input type="number" class="n" value="5" min="1" max="500"></label></div>');
    root.appendChild(ctl);
    function genUsers() {
      var first = ["Asha", "Ravi", "Meera", "Kiran", "Divya", "Arjun", "Priya", "Vikram", "Sana", "Rohan", "Ananya", "Kabir", "Lakshmi", "Nikhil", "Pooja", "Rahul", "Sneha", "Tarun", "Uma", "Varun", "Aditi", "Dev", "Farah", "Gopal", "Heena", "Imran", "Jyoti", "Kunal", "Mala", "Naveen"],
        last = ["Sharma", "Patel", "Iyer", "Khan", "Reddy", "Nair", "Gupta", "Singh", "Menon", "Das", "Rao", "Kulkarni", "Chopra", "Bose", "Pillai", "Shetty", "Verma", "Joshi", "Malhotra", "Chandra"],
        cities = ["Pune", "Goa", "Delhi", "Jaipur", "Kochi", "Surat", "Bengaluru", "Chennai", "Hyderabad", "Mumbai", "Indore", "Mysuru"],
        companies = ["Acme Labs", "Northwind", "Bluepeak", "Craftline", "Datawise", "Everline", "Freshkart", "Greenfield", "Hexaware-like", "Innotech"];
      var n = Math.max(1, Math.min(500, parseInt(ctl.querySelector(".n").value, 10) || 5)), out = [], usedEmails = new Set();
      for (var i = 0; i < n; i++) {
        var f = first[Math.floor(Math.random() * first.length)], l = last[Math.floor(Math.random() * last.length)];
        var email = (f + "." + l + "@example.com").toLowerCase(), suffix = 2;
        while (usedEmails.has(email)) { email = (f + "." + l + (suffix++) + "@example.com").toLowerCase(); }
        usedEmails.add(email);
        var yr = 2018 + Math.floor(Math.random() * 8), mo = 1 + Math.floor(Math.random() * 12), dy = 1 + Math.floor(Math.random() * 28);
        out.push({ id: i + 1, name: f + " " + l, email: email, phone: "98" + String(10000000 + Math.floor(Math.random() * 89999999)), company: companies[Math.floor(Math.random() * companies.length)], city: cities[Math.floor(Math.random() * cities.length)], age: 18 + Math.floor(Math.random() * 50), joined: yr + "-" + String(mo).padStart(2, "0") + "-" + String(dy).padStart(2, "0") });
      }
      return out;
    }
    textAct(root, "", [
      { label: "Generate mock users (JSON)", run: function () { return JSON.stringify(genUsers(), null, 2); } },
      { label: "Generate mock users (CSV)", run: function () {
        var users = genUsers(), keys = Object.keys(users[0]);
        return keys.join(",") + "\n" + users.map(function (u) { return keys.map(function (k) { return u[k]; }).join(","); }).join("\n");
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
    cagr: function (start, end, years) {
      if (!(start > 0)) throw new Error("Starting value must be above zero.");
      if (!(end >= 0)) throw new Error("Ending value cannot be negative.");
      if (!(years > 0)) throw new Error("Years must be above zero — CAGR over 0 years is undefined.");
      return (Math.pow(end / start, 1 / years) - 1) * 100;
    },
    discount: function (price, pcts) {
      var p = price; pcts.forEach(function (d) { p = p * (1 - d / 100); });
      return { final: p, saved: price - p, effective: (1 - p / price) * 100 };
    },
    ratio: function (a, b) {
      function gcd(x, y) { return y ? gcd(y, x % y) : Math.abs(x); }
      // Scale decimals to integers first (2.5 : 5 -> 25 : 50), then gcd.
      var scale = 1, guard = 0;
      while ((Math.round(a * scale) !== a * scale || Math.round(b * scale) !== b * scale) && guard++ < 12) scale *= 10;
      var ai = Math.round(a * scale), bi = Math.round(b * scale);
      var g = gcd(Math.abs(ai), Math.abs(bi)) || 1;
      var sa = ai / g, sb = bi / g, total = sa + sb;
      return { simplified: sa + " : " + sb, decimal: b ? a / b : 0,
        fraction: total ? (sa + "/" + total) + " and " + (sb + "/" + total) : "—",
        percentA: total ? Math.round(sa / total * 10000) / 100 : 0, percentB: total ? Math.round(sb / total * 10000) / 100 : 0 };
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
      var vals = { M: 1000, D: 500, C: 100, L: 50, X: 10, V: 5, I: 1 }, s = String(n).toUpperCase().trim(), total = 0;
      if (!s) throw new Error("Enter a Roman numeral.");
      for (var i = 0; i < s.length; i++) { var cur = vals[s[i]]; if (!cur) throw new Error("Invalid Roman numeral."); var nxt = vals[s[i + 1]] || 0; total += nxt > cur ? -cur : cur; }
      // Round-trip validation: re-encode canonically and reject any
      // input that is not the canonical form (IIII, IC, VV, ...).
      if (total < 1 || total > 3999 || C.roman(total, true) !== s) throw new Error("\"" + s + "\" is not a valid Roman numeral (canonical form would be " + (total >= 1 && total <= 3999 ? C.roman(total, true) : "different") + ").");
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
      if (b === 0 || d === 0) throw new Error("A denominator cannot be zero — a fraction with denominator 0 is undefined.");
      var n, dn;
      if (op === "add") { n = a * d + c * b; dn = b * d; }
      else if (op === "sub") { n = a * d - c * b; dn = b * d; }
      else if (op === "mul") { n = a * c; dn = b * d; }
      else { if (c === 0) throw new Error("Cannot divide by a zero fraction."); n = a * d; dn = b * c; }
      function gcd(x, y) { return y ? gcd(y, x % y) : x; }
      var g = gcd(Math.abs(n), Math.abs(dn)) || 1;
      if (dn === 0) throw new Error("That calculation gives a zero denominator.");
      return { n: n / g, d: dn / g, decimal: n / dn };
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
    pace: function (minutes, km) {
      if (!(km > 0)) throw new Error("Enter a distance above zero.");
      if (!(minutes >= 0)) throw new Error("Enter a time of zero or more.");
      // Round TOTAL seconds first, then split — rounding the seconds
      // part alone can print an impossible 5:60 pace.
      var totalSeconds = Math.round(minutes * 60 / km);
      var mins = Math.floor(totalSeconds / 60), secs = totalSeconds % 60;
      return { totalSeconds: totalSeconds, paceSecondsPerKm: totalSeconds, pace: mins + ":" + String(secs).padStart(2, "0"), speedKmh: minutes > 0 ? km / (minutes / 60) : 0, marathonHours: totalSeconds * 42.195 / 3600 };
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
    "area-converter": { label: "Area", units: { "Sq inches": 0.00064516, "Sq centimetres": 0.0001, "Sq feet": 0.09290304, "Sq yards (gaj)": 0.83612736, "Gaj": 0.83612736, "Sq metres": 1, "Sq kilometres": 1e6, Acres: 4046.8564224, Hectares: 10000 }, defFrom: "Sq feet", defTo: "Gaj" },
    "volume-converter": { label: "Volume", units: { Millilitres: 0.001, Litres: 1, "Cubic metres": 1000, "US gallons": 3.785411784, "Imperial gallons": 4.54609, Cups: 0.236588236, "Fluid ounces": 0.0295735296 }, defFrom: "Litres", defTo: "US gallons" },
    "data-storage-converter": { label: "Data storage (binary, IEC)", units: { Bytes: 1, "Kibibytes (KiB)": 1024, "Mebibytes (MiB)": 1048576, "Gibibytes (GiB)": 1073741824, "Tebibytes (TiB)": 1099511627776 }, defFrom: "Mebibytes (MiB)", defTo: "Gibibytes (GiB)" },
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
        var factor = convertUnitCfg(cfg, 1, v.from, v.to);
        var note = id === "data-storage-converter" ? "<p class='muted'>Binary (IEC) units: 1 GiB = 1024 MiB. The Unit Converter's data category uses decimal SI (1 GB = 1000 MB) and says so.</p>"
          : id === "time-duration-converter" ? "<p class='muted'>1 year here = 365.25 days (the Julian year convention).</p>" : "";
        return "<p class='big'>" + v.v + " " + TK.esc(v.from) + " = <strong>" + num(r, 6) + " " + TK.esc(v.to) + "</strong></p><p>Conversion factor: 1 " + TK.esc(v.from) + " = " + num(factor, 8) + " " + TK.esc(v.to) + " — to reverse the conversion, swap the From and To choices.</p>" + note;
      });
    }, function (value, from, to) { return convertUnitCfg(cfg, value, from, to); });
  });

  // Calculators
  TK.register("compound-interest-calculator", function (root) {
    calc(root, [{ id: "p", label: "Principal (₹)", def: 100000 }, { id: "r", label: "Rate (% / year)", def: 8, step: 0.1 }, { id: "y", label: "Years", def: 10 }, { id: "m", label: "Monthly addition (₹)", def: 0 },
      { id: "freq", label: "Compounding frequency", type: "select", def: "12", options: [{ v: "1", t: "Yearly" }, { v: "4", t: "Quarterly" }, { v: "12", t: "Monthly" }, { v: "365", t: "Daily" }] }], function (v) {
      var x = C.compound(v.p, v.r, v.y, parseInt(v.freq, 10), v.m);
      return "<p class='big'>Maturity: <strong>" + inr(x.value) + "</strong></p><p>Interest earned: " + inr(x.interest) + "</p><p class='muted'>Compounded " + ({ "1": "yearly", "4": "quarterly", "12": "monthly", "365": "daily" })[v.freq] + ".</p>";
    });
  }, C.compound);
  TK.register("simple-interest-calculator", function (root) {
    calc(root, [{ id: "p", label: "Principal (₹)", def: 100000 }, { id: "r", label: "Rate (% / year)", def: 7, step: 0.1 }, { id: "y", label: "Years", def: 3 }, { id: "mo", label: "Extra months (added to the years)", def: 0, min: 0 }], function (v) {
      var yrs = v.y + (v.mo || 0) / 12;
      var i = v.p * v.r * yrs / 100;
      var rows = []; for (var yy = 1; yy <= Math.floor(yrs); yy++) rows.push("<tr><td>" + yy + "</td><td>" + inr(v.p * v.r * yy / 100) + "</td><td>" + inr(v.p + v.p * v.r * yy / 100) + "</td></tr>");
      return "<p class='big'>Interest: <strong>" + inr(i) + "</strong></p><p>Total: " + inr(v.p + i) + " over " + yrs.toFixed(2) + " years (" + v.y + " years + " + (v.mo || 0) + " months; for days use years = days ÷ 365).</p>" +
        (rows.length ? "<table class='inv-table'><thead><tr><th>Year</th><th>Interest so far</th><th>Total</th></tr></thead><tbody>" + rows.join("") + "</tbody></table>" : "");
    });
  }, function (p, r, y) { return p * r * y / 100; });
  TK.register("fd-calculator", function (root) {
    calc(root, [{ id: "p", label: "Deposit (₹)", def: 200000 }, { id: "r", label: "Rate (% / year)", def: 6.5, step: 0.05 }, { id: "y", label: "Years", def: 5 }, { id: "mo", label: "Extra months", def: 0, min: 0 },
      { id: "senior", label: "Senior citizen? (adds a typical +0.50%)", type: "select", def: "no", options: [{ v: "no", t: "No" }, { v: "yes", t: "Yes — add 0.50%" }] }], function (v) {
      var rate = v.r + (v.senior === "yes" ? 0.5 : 0), yrs = v.y + (v.mo || 0) / 12;
      var x = C.fd(v.p, rate, yrs);
      return "<p class='big'>Maturity (quarterly compounding at " + rate.toFixed(2) + "%): <strong>" + inr(x.value) + "</strong></p><p>Interest: " + inr(x.interest) + "</p><p class='muted'>Tax note: banks deduct TDS when FD interest crosses ₹40,000 in a year (₹50,000 for senior citizens) — thresholds change, check the current rule.</p>";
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
  var mortgageCalc = function (price, downPct, rate, years, stampPct, fee) {
    if (!(price > 0)) throw new Error("Enter the property price.");
    if (!(downPct >= 0 && downPct < 100)) throw new Error("Down payment must be between 0% and 100% (exclusive).");
    var down = price * downPct / 100, loan = price - down;
    var r = rate / 1200, n = Math.round(years * 12);
    if (!(n > 0)) throw new Error("Enter a tenure above zero.");
    var emi = r === 0 ? loan / n : loan * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
    var stamp = price * (stampPct || 0) / 100, fees = fee || 0;
    return { price: price, down: down, loan: loan, ltv: loan / price * 100, emi: emi, totalInterest: emi * n - loan, totalPayment: emi * n, stampDuty: stamp, fee: fees, acquisition: down + stamp + fees, totalCost: down + stamp + fees + emi * n };
  };
  TK.register("mortgage-calculator", function (root) {
    calc(root, [{ id: "price", label: "Property price (₹)", def: 6250000 }, { id: "down", label: "Down payment (%)", def: 20, step: 1 }, { id: "r", label: "Loan rate (% / year)", def: 8.5, step: 0.05 }, { id: "y", label: "Tenure (years)", def: 20 },
      { id: "stamp", label: "Stamp duty + registration (% of price — 5–7% in most states)", def: 6, step: 0.25 }, { id: "fee", label: "Processing / other fees (₹)", def: 10000 }], function (v) {
      var x = mortgageCalc(v.price, v.down, v.r, v.y, v.stamp, v.fee);
      return "<p class='big'>Monthly payment: <strong>" + inr(x.emi) + "</strong> on a loan of " + inr(x.loan) + "</p>" +
        "<p>Down payment: " + inr(x.down) + " · LTV: " + x.ltv.toFixed(1) + "% · Stamp duty/registration: " + inr(x.stampDuty) + " · Fees: " + inr(x.fee) + "</p>" +
        "<p>Total interest: " + inr(x.totalInterest) + " · Total loan payments: " + inr(x.totalPayment) + "</p>" +
        "<p><strong>Total cost of acquisition: " + inr(x.totalCost) + "</strong> (down payment + stamp/fees + all loan payments). Cash needed upfront: " + inr(x.acquisition) + ".</p>";
    });
  }, mortgageCalc);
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
      return "<p class='big'>Simplified: <strong>" + x.simplified + "</strong></p><p>As decimal: " + x.decimal.toFixed(4) + " · As shares of the whole: " + x.fraction + " (" + x.percentA + "% : " + x.percentB + "%)</p>";
    });
  }, C.ratio);
  var averageStats = function (nums) {
    if (!nums || !nums.length) throw new Error("Enter some numbers.");
    var sorted = nums.slice().sort(function (a, b) { return a - b; });
    var sum = nums.reduce(function (a, b) { return a + b; }, 0), mean = sum / nums.length;
    var mid = Math.floor(sorted.length / 2);
    var median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    var freq = {}, mode = [], best = 0;
    nums.forEach(function (n) { freq[n] = (freq[n] || 0) + 1; if (freq[n] > best) best = freq[n]; });
    if (best > 1) Object.keys(freq).forEach(function (k) { if (freq[k] === best) mode.push(Number(k)); });
    var variance = nums.reduce(function (a, n) { return a + (n - mean) * (n - mean); }, 0) / nums.length;
    return { count: nums.length, sum: sum, mean: mean, median: median, mode: mode, range: sorted[sorted.length - 1] - sorted[0], min: sorted[0], max: sorted[sorted.length - 1], stdDev: Math.sqrt(variance) };
  };
  TK.register("average-calculator", function (root) {
    TK.textTool(root, { placeholder: "10, 20, 30…", actions: [{ label: "Calculate average", run: function (t) {
      var nums = (t.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
      var s = averageStats(nums);
      return "Count: " + s.count + "\nSum: " + s.sum + "\nMean: " + s.mean + "\nMedian: " + s.median + "\nMode: " + (s.mode.length ? s.mode.join(", ") : "none (no repeats)") + "\nRange: " + s.range + " (min " + s.min + ", max " + s.max + ")\nStandard deviation (population): " + (Math.round(s.stdDev * 10000) / 10000);
    } }] });
  }, averageStats);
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
    calc(root, [{ id: "g", label: "Goal (₹)", def: 1000000 }, { id: "m", label: "Monthly saving (₹)", def: 20000 }, { id: "r", label: "Return (% / year)", def: 10, step: 0.1 }, { id: "saved", label: "Already saved (₹)", def: 0, min: 0 }], function (v) {
      if (!(v.m > 0)) throw new Error("Enter a monthly saving above zero.");
      var r = v.r / 1200, bal = v.saved || 0, months = 0;
      while (bal < v.g && months < 1200) { bal = bal * (1 + r) + v.m; months++; }
      if (bal < v.g) throw new Error("Not reached within 100 years at this saving and return.");
      return "<p class='big'>You'll reach it in <strong>" + months + " months</strong> (" + (months / 12).toFixed(1) + " years), starting from " + inr(v.saved || 0) + " already saved</p>";
    });
  }, null);
  TK.register("salary-converter", function (root) {
    calc(root, [{ id: "h", label: "Hourly pay (₹)", def: 500 }, { id: "hpd", label: "Hours per day", def: 8 }, { id: "dpw", label: "Days per week", def: 5 }, { id: "wpy", label: "Paid weeks per year (52 = no unpaid leave)", def: 52, min: 1 }], function (v) {
      var weekly = v.h * v.hpd * v.dpw, annual = weekly * v.wpy;
      return "<p class='big'>Annual: <strong>" + inr(annual) + "</strong></p><p>Monthly: " + inr(annual / 12) + " · Weekly: " + inr(weekly) + " · Daily: " + inr(v.h * v.hpd) + "</p><p class='muted'>Assumes " + v.wpy + " paid weeks a year — lower it (e.g. 48) to allow for unpaid leave.</p>";
    });
  }, null);
  TK.register("fuel-cost-calculator", function (root) {
    calc(root, [{ id: "d", label: "Distance one way (km)", def: 300 }, { id: "e", label: "Mileage (km/litre)", def: 15 }, { id: "p", label: "Fuel price (₹/litre)", def: 105, step: 0.5 },
      { id: "rt", label: "Trip type", type: "select", def: "one", options: [{ v: "one", t: "One way" }, { v: "round", t: "Round trip (×2)" }] }, { id: "n", label: "People splitting the cost", def: 1, min: 1 }], function (v) {
      var dist = v.d * (v.rt === "round" ? 2 : 1), litres = dist / v.e, cost = litres * v.p;
      return "<p class='big'>Trip cost: <strong>" + inr(cost) + "</strong></p><p>Fuel needed: " + litres.toFixed(2) + " litres for " + dist + " km · Cost per km: " + inr(v.p / v.e) + " · Per person (" + Math.max(1, Math.round(v.n)) + "): " + inr(cost / Math.max(1, v.n)) + "</p><p class='muted'>Splitting a trip where passengers travel different distances? Use the Fuel Cost Trip Splitter.</p>";
    });
  }, null);
  TK.register("electricity-cost-calculator", function (root) {
    calc(root, [{ id: "w", label: "Device power (watts)", def: 1500 }, { id: "h", label: "Hours per day", def: 6 }, { id: "r", label: "Rate (₹ per unit/kWh)", def: 8, step: 0.1 }, { id: "dpm", label: "Days per month", def: 30, min: 1 }], function (v) {
      var day = v.w / 1000 * v.h;
      return "<p class='big'>Per month: <strong>" + inr(day * v.dpm * v.r) + "</strong></p><p>Per day: " + inr(day * v.r) + " (" + day.toFixed(2) + " units) · Per year: " + inr(day * 365 * v.r) + "</p><p class='muted'>This prices one appliance at one flat rate. If your bill uses slab rates, use the Electricity Bill Calculator instead.</p>";
    });
  }, null);
  TK.register("running-pace-calculator", function (root) {
    calc(root, [{ id: "d", label: "Distance (km)", def: 10, step: 0.1 }, { id: "m", label: "Time (minutes)", def: 55 }], function (v) {
      var x = C.pace(v.m, v.d);
      return "<p class='big'>Pace: <strong>" + x.pace + " /km</strong></p><p>Speed: " + x.speedKmh.toFixed(2) + " km/h · Marathon estimate at this pace: " + x.marathonHours.toFixed(2) + " h · Half-marathon: " + (x.marathonHours / 2).toFixed(2) + " h · 5K: " + (x.totalSeconds * 5 / 60).toFixed(1) + " min</p>";
    });
  }, function (minutes, km) { return C.pace(minutes, km); });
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
    calc(root, [{ id: "a", label: "Start date", type: "date", def: "2026-01-01" }, { id: "b", label: "End date", type: "date", def: "2026-01-31" }, { id: "hol", label: "Holidays falling on weekdays in this range (count them from your holiday list)", def: 0, min: 0 }], function (v) {
      var x = C.workingDays(v.a, v.b);
      var net = Math.max(0, x.working - Math.round(v.hol || 0));
      return "<p class='big'>Working days: <strong>" + net + "</strong></p><p>Total days: " + x.total + " · Weekend days: " + x.weekend + " · Weekdays before holidays: " + x.working + " · Holidays deducted: " + Math.round(v.hol || 0) + "</p>";
    });
  }, C.workingDays);
  TK.register("add-subtract-days", function (root) {
    calc(root, [{ id: "d", label: "Date", type: "date", def: "2026-01-15" }, { id: "n", label: "Days to add (negative subtracts)", def: 30 },
      { id: "mode", label: "Count", type: "select", def: "cal", options: [{ v: "cal", t: "Calendar days" }, { v: "biz", t: "Business days (skip Sat/Sun)" }] }], function (v) {
      var x;
      if (v.mode === "biz") {
        x = new Date(v.d + "T00:00:00"); if (isNaN(x)) throw new Error("Pick a date.");
        var step = Math.round(v.n) < 0 ? -1 : 1, left = Math.abs(Math.round(v.n));
        while (left > 0) { x.setDate(x.getDate() + step); var gd = x.getDay(); if (gd !== 0 && gd !== 6) left--; }
      } else x = C.addDays(v.d, Math.round(v.n));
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
    calc(root, [{ id: "min", label: "Minimum", def: 1 }, { id: "max", label: "Maximum", def: 100 }, { id: "n", label: "How many (max 100)", def: 5, min: 1 }], function (v) {
      var out = [], count = Math.min(100, Math.max(1, Math.round(v.n)));
      var range = Math.max(1, Math.round(v.max) - Math.round(v.min) + 1);
      // Rejection sampling: discard draws in the biased tail instead of
      // taking x % range directly (modulo bias).
      var limit = Math.floor(4294967296 / range) * range, one = new Uint32Array(1);
      while (out.length < count) { crypto.getRandomValues(one); if (one[0] < limit) out.push(Math.round(v.min) + (one[0] % range)); }
      return "<p class='big'><strong>" + out.join(", ") + "</strong></p><p>Fresh numbers on every change. Unbiased (rejection sampling); at most 100 numbers per draw.</p>";
    });
  }, null);
  TK.register("dice-roller", function (root) {
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>Die type</span><select class="sides">' + [4, 6, 8, 10, 12, 20, 100].map(function (s) { return '<option value="' + s + '"' + (s === 6 ? " selected" : "") + ">d" + s + "</option>"; }).join("") + '</select></label>' +
      '<label class="fld"><span>Dice</span><input type="number" class="n" value="2" min="1" max="20"></label></div>' +
      '<div class="btn-row"><button type="button" class="btn primary roll">🎲 Roll dice</button><button type="button" class="btn ghost coin">Flip coin</button></div>' +
      '<div class="calc-result out"></div><div class="history"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out"), hist = wrap.querySelector(".history"), history = [];
    function unbiased(max) { var limit = Math.floor(256 / max) * max, b = new Uint8Array(1); do { crypto.getRandomValues(b); } while (b[0] >= limit); return (b[0] % max) + 1; }
    wrap.querySelector(".roll").addEventListener("click", function () {
      var s = parseInt(wrap.querySelector(".sides").value, 10), n = Math.min(20, Math.max(1, Math.round(parseFloat(wrap.querySelector(".n").value) || 1))), rolls = [];
      for (var i = 0; i < n; i++) rolls.push(unbiased(s));
      var line = "Rolled " + n + "d" + s + ": " + rolls.join(" + ") + " = " + rolls.reduce(function (a, b) { return a + b; }, 0);
      history.unshift(line); if (history.length > 10) history.pop();
      out.innerHTML = "<p class='big'>Rolled: <strong>" + rolls.join(" + ") + "</strong></p><p>Total: " + rolls.reduce(function (a, b) { return a + b; }, 0) + "</p>";
      hist.innerHTML = "<p class='muted'>History:<br>" + history.map(function (h) { return TK.esc(h); }).join("<br>") + "</p>";
    });
    wrap.querySelector(".coin").addEventListener("click", function () {
      out.innerHTML = "<p class='big'>Coin flip: <strong>" + (unbiased(2) === 1 ? "Heads" : "Tails") + "</strong></p>";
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
  function svgSize(svg) {
    var text = String(svg || "");
    var vb = null, vm = /viewBox\s*=\s*"([^"]+)"/.exec(text);
    if (vm) { var parts = vm[1].trim().split(/[\s,]+/).map(Number); if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) vb = { x: parts[0], y: parts[1], w: parts[2], h: parts[3] }; }
    function attr(name) { var mm = new RegExp(name + '\\s*=\\s*"([\\d.]+)(px)?"').exec(text); return mm ? parseFloat(mm[1]) : 0; }
    var w = attr("width"), h = attr("height");
    if ((!w || !h) && vb) { w = w || vb.w; h = h || vb.h; }
    return { width: w || 0, height: h || 0, viewBox: vb };
  }
  svgSize.parseViewBox = function (svg) { return svgSize(svg).viewBox; };
  TK.register("svg-to-png", function (root) {
    var wrap = TK.el('<div></div>');
    root.appendChild(wrap);
    var sizeSel = TK.el('<div class="btn-row"><label class="fld inline"><span>Output width (px)</span><input type="number" class="sz" value="512"></label>' +
      '<label class="fld inline"><span>Scale</span><select class="scale"><option value="1">1×</option><option value="2">2×</option><option value="3">3×</option></select></label>' +
      '<label class="chk"><input type="checkbox" class="usebg"> Fill background</label>' +
      '<label class="fld inline"><span>Background</span><input type="color" class="bg" value="#ffffff"></label></div>');
    root.appendChild(sizeSel);
    wrap.appendChild(TK.dropzone({ accept: ".svg,image/svg+xml", label: "Drop an SVG file", onFiles: function (files) {
      var f = files[0];
      f.text().then(function (svg) {
        var dims = svgSize(svg);
        var url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
        var img = new Image();
        img.onload = function () {
          var baseW = dims.width || img.width || img.naturalWidth || 512;
          var baseH = dims.height || img.height || img.naturalHeight || 512;
          var scale = parseFloat(sizeSel.querySelector(".scale").value) || 1;
          var target = Math.max(16, Math.min(8192, (parseInt(sizeSel.querySelector(".sz").value, 10) || 512) * scale));
          var cv = document.createElement("canvas"); cv.width = target; cv.height = Math.max(1, Math.round(target * baseH / baseW));
          var ctx = cv.getContext("2d");
          if (sizeSel.querySelector(".usebg").checked) { ctx.fillStyle = sizeSel.querySelector(".bg").value; ctx.fillRect(0, 0, cv.width, cv.height); }
          ctx.drawImage(img, 0, 0, cv.width, cv.height);
          cv.toBlob(function (b) { if (b) TK.download(b, f.name.replace(/\.svg$/i, "") + ".png"); URL.revokeObjectURL(url); });
        };
        img.onerror = function () { TK.toast("Could not render that SVG"); };
        img.src = url;
      });
    } }));
  }, svgSize);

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
      return "<p class='big'>Selling price: <strong>" + inr(price) + "</strong></p><p>Profit per unit: " + inr(price - v.c) + " · Margin: " + ((price - v.c) / price * 100).toFixed(2) + "%</p><p class='muted'>Markup and margin are two views of the same numbers — the Profit Margin Calculator starts from cost and price and shows both.</p>";
    });
  }, null);
  TK.register("break-even-calculator", function (root) {
    calc(root, [{ id: "f", label: "Fixed costs (₹)", def: 200000 }, { id: "p", label: "Price per unit (₹)", def: 500 }, { id: "v", label: "Variable cost per unit (₹)", def: 300 }], function (v) {
      var x = C.breakeven(v.f, v.p, v.v);
      return "<p class='big'>Break-even: <strong>" + x.units.toLocaleString("en-IN") + " units</strong></p><p>Break-even revenue: " + inr(x.revenue) + " · Contribution per unit: " + inr(x.contribution) + "</p>";
    });
  }, C.breakeven);
  var commissionCalc = function (sales, slabs, base) {
    // slabs: [{upTo (null = no limit), rate}] applied marginally.
    var comm = 0, prev = 0, rows = [];
    (slabs || []).forEach(function (sl) {
      var top = sl.upTo == null ? sales : Math.min(sales, sl.upTo);
      var inSlab = Math.max(0, top - prev);
      comm += inSlab * sl.rate / 100;
      rows.push({ from: prev, to: sl.upTo, rate: sl.rate, amount: inSlab, commission: inSlab * sl.rate / 100 });
      prev = sl.upTo == null ? sales : sl.upTo;
    });
    return { commission: comm, total: comm + (base || 0), rows: rows };
  };
  TK.register("commission-calculator", function (root) {
    calc(root, [{ id: "s", label: "Sales amount (₹)", def: 500000 }, { id: "r", label: "Slab 1 commission % (on first slab)", def: 3, step: 0.1 }, { id: "t1", label: "Slab 1 applies up to sales of (₹)", def: 500000 }, { id: "r2", label: "Slab 2 commission % (above slab 1)", def: 5, step: 0.1 }, { id: "base", label: "Base salary (₹)", def: 30000 }], function (v) {
      var x = commissionCalc(v.s, [{ upTo: Math.max(0, v.t1), rate: v.r }, { upTo: null, rate: v.r2 }], v.base);
      return "<p class='big'>Commission: <strong>" + inr(x.commission) + "</strong></p><p>Slab 1: " + inr(x.rows[0].amount) + " at " + v.r + "% = " + inr(x.rows[0].commission) + " · Slab 2: " + inr(x.rows[1].amount) + " at " + v.r2 + "% = " + inr(x.rows[1].commission) + "</p><p>Total earnings: " + inr(x.total) + " (set slab 1's limit above your sales and slab 2 to 0 for a flat rate).</p>";
    });
  }, commissionCalc);
  TK.register("roi-calculator", function (root) {
    calc(root, [{ id: "c", label: "Amount invested (₹)", def: 100000 }, { id: "g", label: "Final value (₹)", def: 145000 }, { id: "y", label: "Years held", def: 3 }], function (v) {
      var x = C.roi(v.g, v.c, v.y);
      return "<p class='big'>ROI: <strong>" + x.roi.toFixed(2) + "%</strong></p><p>Annualised: " + x.annualised.toFixed(2) + "% · Net gain: " + inr(v.g - v.c) + "</p>";
    });
  }, C.roi);
  TK.register("ctr-calculator", function (root) {
    calc(root, [{ id: "i", label: "Impressions", def: 10000 }, { id: "c", label: "Clicks", def: 250 }], function (v) {
      return "<p class='big'>CTR: <strong>" + (v.i ? (v.c / v.i * 100).toFixed(3) : 0) + "%</strong></p><p class='muted'>Part of the ad-metrics family on this site: with the same campaign numbers, the CPC Calculator gives cost per click and the CPM Calculator gives cost per 1,000 impressions.</p>";
    });
  }, function (clicks, imp) { return imp ? clicks / imp * 100 : 0; });
  TK.register("cpm-calculator", function (root) {
    calc(root, [{ id: "cost", label: "Campaign cost (₹)", def: 5000 }, { id: "i", label: "Impressions", def: 100000 }], function (v) {
      return "<p class='big'>CPM: <strong>" + inr(v.i ? v.cost / v.i * 1000 : 0) + "</strong> per 1,000 impressions</p><p class='muted'>Part of the ad-metrics family: the CTR Calculator gives click-through rate and the CPC Calculator gives cost per click from the same campaign numbers.</p>";
    });
  }, null);
  TK.register("cpc-calculator", function (root) {
    calc(root, [{ id: "cost", label: "Campaign cost (₹)", def: 5000 }, { id: "c", label: "Clicks", def: 400 }], function (v) {
      return "<p class='big'>CPC: <strong>" + inr(v.c ? v.cost / v.c : 0) + "</strong> per click</p><p class='muted'>Part of the ad-metrics family: the CTR Calculator gives click-through rate and the CPM Calculator gives cost per 1,000 impressions from the same campaign numbers.</p>";
    });
  }, null);
  // Shared document engine for Receipt + Quotation — the same pattern
  // as the site's other document tools (Simple Bill / Invoice):
  // multi-item rows with quantities, a controlled document number and
  // date, tax, totals, amount in words, and printing via the page's
  // print stylesheet (no popup window, so popup blockers cannot eat it).
  var docTotals = function (items, taxPct) {
    var subtotal = 0;
    (items || []).forEach(function (it) { subtotal += (Number(it.qty) || 0) * (Number(it.rate) || 0); });
    var tax = subtotal * (Number(taxPct) || 0) / 100;
    return { subtotal: subtotal, tax: tax, total: subtotal + tax };
  };
  function docGenerator(root, kind) {
    var isQuote = kind === "Quotation";
    var today = new Date().toISOString().slice(0, 10);
    var wrap = TK.el('<div class="invoice-tool"><div class="calc-fields">' +
      '<label class="fld"><span>Your business name</span><input class="biz" value="My Business"></label>' +
      '<label class="fld"><span>Business address / phone</span><input class="bizaddr" value=""></label>' +
      '<label class="fld"><span>' + (isQuote ? "Quote" : "Receipt") + ' number (you control this)</span><input class="docno" value="' + (isQuote ? "QUO-001" : "REC-001") + '"></label>' +
      '<label class="fld"><span>Date</span><input type="date" class="docdate" value="' + today + '"></label>' +
      '<label class="fld"><span>' + (isQuote ? "Customer name" : "Received from") + '</span><input class="cust" value="Customer"></label>' +
      (isQuote
        ? '<label class="fld"><span>Valid until</span><input type="date" class="valid" value="' + today + '"></label>' +
          '<label class="fld"><span>Terms</span><input class="terms" value="Payment within 15 days of acceptance."></label>'
        : '<label class="fld"><span>Payment method</span><input class="paymethod" value="UPI"></label>') +
      '<label class="fld"><span>Tax % (0 if none)</span><input type="number" class="tax" value="18"></label></div>' +
      '<div class="items"></div>' +
      '<div class="btn-row"><button type="button" class="btn add">+ Add item</button></div>' +
      '<div class="invoice-preview"></div>' +
      '<div class="btn-row"><button type="button" class="btn primary print">🖨 Print / Save as PDF</button></div></div>');
    root.appendChild(wrap);
    var itemsWrap = wrap.querySelector(".items"), prev = wrap.querySelector(".invoice-preview");
    function addItem(desc, qty, rate) {
      var row = TK.el('<div class="btn-row item-row"><input class="i-desc grow" placeholder="Item description" value="' + TK.esc(desc || "") + '">' +
        '<input class="i-qty" type="number" value="' + (qty || 1) + '" min="0" step="any" aria-label="Quantity">' +
        '<input class="i-rate" type="number" value="' + (rate || 0) + '" min="0" step="any" aria-label="Rate">' +
        '<button type="button" class="btn ghost i-del" aria-label="Remove item">✕</button></div>');
      row.querySelector(".i-del").addEventListener("click", function () { row.remove(); render(); });
      row.querySelectorAll("input").forEach(function (inp) { inp.addEventListener("input", render); });
      itemsWrap.appendChild(row);
    }
    function render() {
      var rows = [];
      itemsWrap.querySelectorAll(".item-row").forEach(function (r) {
        rows.push({ d: r.querySelector(".i-desc").value, qty: parseFloat(r.querySelector(".i-qty").value) || 0, rate: parseFloat(r.querySelector(".i-rate").value) || 0 });
      });
      var taxPct = parseFloat(wrap.querySelector(".tax").value) || 0;
      var t = docTotals(rows.map(function (r) { return { qty: r.qty, rate: r.rate }; }), taxPct);
      var words = "";
      try { words = C.numberWords(Math.round(t.total)); } catch (e) { words = ""; }
      var extra = isQuote
        ? "<p><strong>Valid until:</strong> " + TK.esc(wrap.querySelector(".valid").value || "—") + "</p><p><strong>Terms:</strong> " + TK.esc(wrap.querySelector(".terms").value) + "</p>"
        : "<p><strong>Payment method:</strong> " + TK.esc(wrap.querySelector(".paymethod").value) + "</p>";
      prev.innerHTML = '<div class="invoice-doc">' +
        '<div class="inv-head"><h2>' + TK.esc(wrap.querySelector(".biz").value || kind) + '</h2><div><strong>' + kind + '</strong> ' + TK.esc(wrap.querySelector(".docno").value) + "<br>" + TK.esc(wrap.querySelector(".docdate").value) + "</div></div>" +
        (wrap.querySelector(".bizaddr").value ? "<p>" + TK.esc(wrap.querySelector(".bizaddr").value) + "</p>" : "") +
        "<p><strong>" + (isQuote ? "Prepared for:" : "Received from:") + "</strong> " + TK.esc(wrap.querySelector(".cust").value) + "</p>" +
        '<table class="inv-table"><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>' +
        rows.map(function (r) { return "<tr><td>" + TK.esc(r.d || "—") + "</td><td>" + r.qty + "</td><td>" + inr(r.rate) + "</td><td>" + inr(r.qty * r.rate) + "</td></tr>"; }).join("") +
        '</tbody></table><div class="inv-totals"><p>Subtotal: ' + inr(t.subtotal) + "</p><p>Tax (" + taxPct + "%): " + inr(t.tax) + "</p><p class='inv-total'>Total: " + inr(t.total) + "</p></div>" +
        (words ? "<p>Amount in words: " + TK.esc(words) + " rupees only.</p>" : "") + extra + "</div>";
    }
    wrap.querySelector(".add").addEventListener("click", function () { addItem("", 1, 0); render(); });
    wrap.querySelectorAll(".biz,.bizaddr,.docno,.docdate,.cust,.tax,.valid,.terms,.paymethod").forEach(function (inp) { if (inp) inp.addEventListener("input", render); });
    wrap.querySelector(".print").addEventListener("click", function () {
      document.body.classList.add("printing-invoice");
      window.print();
      setTimeout(function () { document.body.classList.remove("printing-invoice"); }, 500);
    });
    addItem(isQuote ? "Services (as described)" : "Services rendered", 1, 5000);
    addItem("Support & maintenance", 2, 1500);
    render();
  }
  TK.register("receipt-generator", function (root) { docGenerator(root, "Receipt"); }, docTotals);
  TK.register("quote-generator", function (root) { docGenerator(root, "Quotation"); }, docTotals);
  TK.register("freelance-rate-calculator", function (root) {
    calc(root, [{ id: "goal", label: "Target annual take-home income (₹)", def: 1200000 }, { id: "costs", label: "Annual business costs (₹)", def: 100000 }, { id: "days", label: "Billable days per year", def: 200, min: 1 }, { id: "hours", label: "Billable hours per day", def: 6, min: 1 },
      { id: "tax", label: "Income tax on the income (%)", def: 20, step: 1 }, { id: "buffer", label: "Profit / safety buffer (%)", def: 10, step: 1 }], function (v) {
      var grossed = (v.goal + v.costs) / Math.max(0.01, 1 - (v.tax || 0) / 100) * (1 + (v.buffer || 0) / 100);
      var perDay = grossed / Math.max(1, v.days);
      return "<p class='big'>Hourly rate: <strong>" + inr(perDay / Math.max(1, v.hours)) + "</strong></p><p>Day rate: " + inr(perDay) + "</p><p class='muted'>Grossed up so that after " + (v.tax || 0) + "% tax on income you keep your target, plus a " + (v.buffer || 0) + "% buffer for slow months and unpaid admin time. You need to bill " + inr(grossed) + " a year.</p>";
    });
  }, null);

  // ── Security ──
  var WORDS = ["river", "sunset", "meadow", "harbor", "willow", "cinder", "velvet", "orbit", "timber", "saffron", "cobalt", "marble", "falcon", "breeze", "cactus", "ember", "garnet", "hazel", "ivory", "jasmine", "lagoon", "magnet", "nectar", "onyx", "pepper", "quartz", "raisin", "saddle", "tulip", "umber", "violet", "walnut", "yonder", "zephyr", "anchor", "basket", "candle", "dagger", "engine", "forest", "glacier", "hammer", "island", "jungle", "kettle", "ladder", "mirror", "needle", "ocean", "pencil",
  "apple", "arrow", "atlas", "autumn", "avenue", "badge", "bagel", "baker", "bamboo", "banana", "banner", "barley", "barn", "basic", "basil", "basin", "bath", "battery", "battle", "beach", "beacon", "beam", "bean", "bear", "beard", "beast", "beauty", "beaver", "become", "bedroom", "bee", "beef", "beer", "begin", "behind", "belief", "bell", "belong", "below", "bench", "berry", "beside", "better", "beyond", "bicycle", "bid", "big", "bike", "bill", "biology", "bird", "birth", "bitter", "blade", "blanket", "blast", "bleak", "blend", "bless", "blind", "block", "blood", "bloom", "blow", "blue", "bluff", "board", "boat", "bonus", "book", "boost", "border", "born", "borrow", "boss", "bottle", "bottom", "bounce", "box", "branch", "brave", "bread", "breathe", "brick", "bridge", "brief", "bright", "bring", "brisk", "broccoli", "broken", "bronze", "broom", "brother", "brown", "brush", "bubble", "buddy", "budget", "buffalo", "build", "bulb", "bulk", "bullet", "bundle", "bunker", "burden", "burger", "burst", "bus", "business", "busy", "butter", "buyer", "cabbage", "cabin", "cable", "cage", "cake", "call", "calm", "camera", "camp", "canal", "cancel", "candy", "canoe", "canvas", "canyon", "capable", "capital", "captain", "car", "carbon", "card", "cargo", "carpet", "carry", "cart", "case", "cash", "casino", "castle", "casual", "cat", "catalog", "catch", "cause", "caution", "cave", "ceiling", "celery", "cement", "census", "century", "cereal", "certain", "chair", "chalk", "champion", "chaos", "chapter", "charge", "chase", "chat", "cheap", "check", "cheese", "chef", "cherry", "chest", "chicken", "chief", "child", "chimney", "choice", "choose", "chronic", "chuckle", "church", "cigar", "cinnamon", "circle", "citizen", "city", "civil", "claim", "clap", "clarify", "claw", "clay", "clean", "clerk", "clever", "click", "client", "cliff", "climb", "clinic", "clip", "clock", "clog", "close", "cloth", "cloud", "clown", "club", "clump", "cluster", "clutch", "coach", "coast", "coconut", "code", "coffee", "coil", "coin", "collect", "color", "column", "combine", "come", "comfort", "comic", "common", "company", "concert", "conduct", "confirm", "congress", "connect", "consider", "control", "convince", "cook", "cool", "copper", "copy", "coral", "core", "corn", "correct", "cost", "cotton", "couch", "country", "couple", "course", "cousin", "cover", "coyote", "crack", "cradle", "craft", "cram", "crane", "crash", "crater", "crawl", "crazy", "cream", "credit", "creek", "crew", "cricket", "crime", "crisp", "critic", "crop", "cross", "crouch", "crowd", "crucial", "cruel", "cruise", "crumble", "crunch", "crush", "cry", "crystal", "cube", "culture", "cup", "cupboard", "curious", "current", "curtain", "curve", "cushion", "custom", "cute", "cycle", "dad", "damage", "damp", "dance", "danger", "daring", "dash", "daughter", "dawn", "day", "dead", "deal", "debate", "debris", "decade", "december", "decide", "decade2",
  "decline", "decorate", "decrease", "deer", "defense", "deficit", "define", "deflate", "degree", "delay", "deliver", "demand", "demise", "denial", "dentist", "deny", "depart", "depend", "deposit", "depth", "deputy", "derive", "describe", "desert", "design", "desk", "despair", "destroy", "detail", "detect", "develop", "device", "devote", "diagram", "dial", "diamond", "diary", "dice", "diesel", "diet", "differ", "digital", "dignity", "dilemma", "dinner", "dinosaur", "direct", "dirt", "disagree", "discover", "disease", "dish", "dismiss", "disorder", "display", "distance", "divert", "divide", "divorce", "dizzy", "doctor", "document", "dog", "doll", "dolphin", "domain", "donate", "donkey", "donor", "door", "dose", "double", "dove", "draft", "dragon", "drama", "drastic", "draw", "dream", "dress", "drift", "drill", "drink", "drip", "drive", "drop", "drum", "dry", "duck", "dumbbell", "dune", "during", "dust", "dutch", "duty", "dwarf", "dynamic", "eager", "eagle", "early", "earn", "earth", "easily", "east", "easy", "ebook", "ecology", "economy", "edge", "edit", "educate", "effort", "egg", "eight", "either", "elbow", "elder", "electric", "elegant", "element", "elephant", "elevator", "elite", "else", "embark", "embody", "embrace", "emerge", "emotion", "employ", "empower", "empty", "enable", "enact", "end", "endless", "endorse", "enemy", "energy", "enforce", "engage", "enhance", "enjoy", "enlist", "enough", "enrich", "enroll", "ensure", "enter", "entire", "entry", "envelope", "episode", "equal", "equip", "era", "erase", "erode", "erosion", "error", "erupt", "escape", "essay", "essence", "estate", "eternal", "ethics", "evidence", "evil", "evoke", "evolve", "exact", "example", "excess", "exchange", "excite", "exclude", "excuse", "execute", "exercise", "exhaust", "exhibit", "exile", "exist", "exit", "exotic", "expand", "expect", "expire", "explain", "expose", "express", "extend", "extra", "eye", "eyebrow", "fabric", "face", "faculty", "fade", "faint", "faith", "fall", "false", "fame", "family", "famous", "fan", "fancy", "fantasy", "farm", "fashion", "fat", "fatal", "father", "fatigue", "faucet", "favorite", "feature", "february", "federal", "fee", "feed", "feel", "female", "fence", "festival", "fetch", "fever", "few", "fiber", "fiction", "field", "figure", "file", "film", "filter", "final", "find", "fine", "finger", "finish", "fire", "firm", "first", "fiscal", "fish", "fitness", "fix", "flag", "flame", "flash", "flat", "flavor", "flee", "flight", "flip", "float", "flock", "floor", "flower", "fluid", "flush", "fly", "foam", "focus", "fog", "foil", "fold", "follow", "food", "foot", "force", "foreigner", "forget", "fork", "fortune", "forum", "forward", "fossil", "foster", "found", "fox", "fragile", "frame", "frequent", "fresh", "friend", "fringe", "frog", "front", "frost", "frown", "frozen", "fruit", "fuel", "fun", "funny", "furnace", "fury", "future", "gadget", "gain", "galaxy", "gallery", "game", "gap", "garage", "garbage", "garden", "garlic", "garment", "gas", "gasp", "gate", "gather", "gauge", "gaze", "general", "genius", "genre", "gentle", "genuine", "gesture", "ghost", "giant", "gifted", "giggle", "ginger", "giraffe", "girl", "give", "glad", "glance", "glare", "glass", "glide", "glimpse", "globe", "gloom", "glory", "glove", "glow", "glue", "goat", "goddess", "gold", "good", "gorilla", "gospel", "gossip", "govern", "gown", "grab", "grace", "grain", "grant", "grape", "grass", "gravity", "great", "green", "grid", "grief", "grit", "grocery", "group", "grow", "grunt", "guard", "guess", "guide", "guilt", "guitar", "gun", "gym", "habit", "hair", "half", "hammer2",
  "hamster", "hand", "happy", "harbor2", "hard", "harsh", "harvest", "hat", "have", "hawk", "hazard", "head", "health", "heart", "heavy", "hedgehog", "height", "hello", "helmet", "help", "hen", "hero", "hidden", "high", "hill", "hint", "hip", "hire", "history", "hobby", "hockey", "hold", "hole", "holiday", "hollow", "home", "honey", "hood", "hope", "horn", "horror", "horse", "hotel", "hour", "hover", "hub", "huge", "human", "humble", "humor", "hundred", "hungry", "hunt", "hurdle", "hurry", "hurt", "husband", "hybrid", "ice", "icon", "idea", "identify", "idle", "ignore", "ill", "illegal", "illness", "image", "imitate", "immense", "immune", "impact", "impose", "improve", "impulse", "inch", "include", "income", "increase", "index", "indicate", "indoor", "industry", "infant", "inflict", "inform", "inhale", "inherit", "initial", "inject", "injury", "inmate", "inner", "innocent", "input", "inquiry", "insane", "insect", "inside", "inspire", "install", "intact", "interest", "into", "invest", "invite", "involve", "iron", "island2", "issue", "item", "ivory2", "jacket", "jaguar", "jar", "jazz", "jealous", "jeans", "jelly", "jewel", "job", "join", "joke", "journey", "joy", "judge", "juice", "jump", "jungle2", "junior", "junk", "just", "kangaroo", "keen", "keep", "ketchup", "key", "kick", "kid", "kidney", "kind", "kingdom", "kiss", "kit", "kitchen", "kite", "kitten", "kiwi", "knee", "knife", "knock", "know", "lab", "label", "labor", "ladder2", "lady", "lake", "lamp", "language", "laptop", "large", "later", "latin", "laugh", "laundry", "lava", "law", "lawn", "lawsuit", "layer", "lazy", "leader", "leaf", "learn", "leave", "lecture", "left", "leg", "legal", "legend", "leisure", "lemon", "lend", "length", "lens", "leopard", "lesson", "letter", "level", "liar", "liberty", "library", "license", "life", "lift", "light", "like", "limb", "limit", "link", "lion", "liquid", "list", "little", "live", "lizard", "load", "loan", "lobster", "local", "lock", "logic", "lonely", "long", "loop", "lottery", "loud", "lounge", "love", "loyal", "lucky", "luggage", "lumber", "lunar", "lunch", "luxury", "lyrics", "machine", "mad", "magic", "magnet2", "maid", "mail", "main", "major", "make", "mammal", "man", "manage", "mandate", "mango", "mansion", "manual", "maple", "marble2", "march", "margin", "marine", "market", "marriage", "mask", "mass", "master", "match", "material", "math", "matrix", "matter", "maximum", "meadow2", "mean", "measure", "meat", "mechanic", "medal", "media", "melody", "melt", "member", "memory", "mention", "menu", "mercy", "merge", "merit", "merry", "mesh", "message", "metal", "method", "middle", "midnight", "milk", "million", "mimic", "mind", "minimum", "minor", "minute", "miracle", "mirror2", "misery", "miss", "mistake", "mixed", "mixed2", "mobile", "model", "modify", "mom", "moment", "monitor", "monkey", "monster", "month", "moon", "moral", "more", "morning", "mosquito", "mother", "motion", "motor", "mountain", "mouse", "move", "movie", "much", "muffin", "mule", "multiply", "muscle", "museum", "mushroom", "music", "must", "mutual", "myself", "myth", "naive", "name", "napkin", "narrow", "nasty", "nation", "nature", "near", "neck", "need", "negative", "neglect", "neither", "nephew", "nerve", "nest", "net", "network", "neutral", "never", "news", "next", "nice", "night", "noble", "noise", "nominee", "noodle", "normal", "north", "nose", "notable", "note", "nothing", "notice", "novel", "now", "nuclear", "number", "nurse", "nut", "oak", "obey", "object", "oblige", "obscure", "observe", "obtain", "obvious", "occur", "ocean2", "october", "odor", "off", "offer", "office", "often", "oil", "okay", "old", "olive", "olympic", "omit", "once", "one", "onion", "online", "only", "open", "opera", "opinion", "oppose", "option", "orange", "orbit2", "orchard", "order", "ordinary", "organ", "orient", "original", "orphan", "ostrich", "other", "outdoor", "outer", "output", "outside", "oval", "oven", "over", "own", "owner", "oxygen", "oyster", "ozone", "pact", "paddle", "page", "pair", "palace", "palm", "panda", "panel", "panic", "panther", "paper", "parade", "parent", "park", "parrot", "party", "pass", "patch", "path", "patient", "patrol", "pattern", "pause", "pave", "payment", "peace", "peanut", "pear", "peasant", "pelican", "pen", "penalty", "pencil2", "people", "pepper2", "perfect", "permit", "person", "pet", "phone", "photo", "phrase", "physical", "piano", "picnic", "picture", "piece", "pig", "pigeon", "pill", "pilot", "pink", "pioneer", "pipe", "pistol", "pitch", "pizza", "place", "planet", "plastic", "plate", "play", "please", "pledge", "pluck", "plug", "plunge", "poem", "poet", "point", "polar", "pole", "police", "pond", "pony", "pool", "popular", "portion", "position", "possible", "post", "potato", "pottery", "poverty", "powder", "power", "practice", "praise", "predict", "prefer", "prepare", "present", "price", "pride", "primary", "print", "priority", "prison", "private", "prize", "problem", "process", "produce", "profit", "program", "project", "promote", "proof", "property", "prosper", "protect", "proud", "provide", "public", "pudding", "pull", "pulp", "pulse", "pumpkin", "punch", "pupil", "puppy", "purchase", "purity", "purpose", "purse", "push", "put", "puzzle", "pyramid", "quality", "quantum", "quarter", "question", "quick", "quit", "quiz", "quote", "rabbit", "raccoon", "race", "rack", "radar", "radio", "rail", "rain", "raise", "rally", "ramp", "ranch", "random", "range", "rapid", "rare", "rate", "rather", "raven", "raw", "razor", "ready", "real", "reason", "rebel", "rebuild", "recall", "receive", "recipe", "record", "recycle", "reduce", "reflect", "reform", "refuse", "region", "regret", "regular", "reject", "relax", "release", "relief", "rely", "remain", "remember", "remind", "remove", "render", "renew", "rent", "reopen", "repair", "repeat", "replace", "report", "require", "rescue", "resemble", "resist", "resource", "response", "result", "retire", "retreat", "return", "reunion", "reveal", "review", "reward", "rhythm", "rib", "ribbon", "rice", "rich", "ride", "ridge", "rifle", "right", "rigid", "ring", "riot", "ripple", "risk", "rival", "river2", "road", "roast", "robot", "robust", "rocket", "romance", "roof", "rookie", "room", "rose", "rotate", "rough", "round", "route", "royal", "rubber", "rude", "rug", "rule", "run", "runway", "rural", "sad", "saddle2", "sadness", "safe", "sail", "salad", "salmon", "salon", "salt", "salute", "same", "sample", "sand", "satisfy", "satoshi", "sauce", "sausage", "save", "say", "scale", "scan", "scare", "scatter", "scene", "scheme", "school", "science", "scissors", "scorpion", "scout", "scrap", "screen", "script", "scrub", "sea", "search", "season", "seat", "second", "secret", "section", "security", "seed", "seek", "segment", "select", "sell", "seminar", "senior", "sense", "sentence", "series", "service", "session", "settle", "setup", "seven", "shadow", "shaft", "shallow", "share", "shed", "shell", "sheriff", "shield", "shift", "shine", "ship", "shiver", "shock", "shoe", "shoot", "shop", "short", "shoulder", "shove", "shrimp", "shrug", "shuffle", "shy", "sibling", "sick", "side", "siege", "sight", "sign", "silent", "silk", "silly", "silver", "similar", "simple", "since", "sing", "siren", "risk2", "sister", "situate", "six", "size", "skate", "sketch", "ski", "skill", "skin", "skirt", "skull", "slab", "slam", "sleep", "slender", "slice", "slide", "slight", "slim", "slogan", "slot", "slow", "slush", "small", "smart", "smile", "smoke", "smooth", "snack", "snake", "snap", "sniff", "snow", "soap", "soccer", "social", "sock", "soda", "soft", "solar", "soldier", "solid", "solution", "solve", "someone", "song", "soon", "sorry", "sort", "soul", "sound", "soup", "source", "south", "space", "spare", "spatial", "spawn", "speak", "special", "speed", "spell", "spend", "sphere", "spice", "spider", "spike", "spin", "spirit", "split", "spoil", "sponsor", "spoon", "sport", "spot", "spray", "spread", "spring", "spy", "square", "squeeze", "squirrel", "stable", "stadium", "staff", "stage", "stairs", "stamp", "stand", "start", "state", "stay", "steak", "steel", "stem", "step", "stereo", "stick", "still", "sting", "stock", "stomach", "stone", "stool", "story", "stove", "strategy", "street", "strike", "strong", "struggle", "student", "stuff", "stumble", "style", "subject", "submit", "subway", "success", "such", "sudden", "suffer", "sugar", "suggest", "suit", "summer", "sun", "sunny", "sunset2", "super", "supply", "supreme", "sure", "surface", "surge", "surprise", "surround", "survey", "suspect", "sustain", "swallow", "swamp", "swap", "swarm", "swear", "sweet", "swift", "swim", "swing", "switch", "sword", "symbol", "symptom", "syrup", "system", "table", "tackle", "tag", "tail", "talent", "talk", "tank", "tape", "target2", "task", "taste", "tattoo", "taxi", "teach", "team", "tell", "ten", "tenant", "tennis", "tent", "term", "test", "text", "thank", "that", "theme", "theory", "there", "they", "thing", "this", "thought", "three", "thrive", "throw", "thumb", "thunder", "ticket", "tide", "tiger", "tilt", "timber2", "time", "tiny", "tip", "tired", "tissue", "title", "toast", "tobacco", "today", "toddler", "toe", "together", "toilet", "token", "tomato", "tomorrow", "tone", "tongue", "tonight", "tool", "tooth", "top", "topic", "topple", "torch", "tornado", "tortoise", "toss", "total", "tourist", "toward", "tower", "town", "toy", "track", "trade", "traffic", "tragic", "train", "transfer", "trap", "trash", "travel", "tray", "treat", "tree", "trend", "trial", "tribe", "trick", "trigger", "trim", "trio", "trip", "trophy", "trouble", "truck", "true", "truly", "trumpet", "trust", "truth", "try", "tube", "tuition", "tumble", "tuna", "tunnel", "turkey", "turn", "turtle", "twelve", "twenty", "twice", "twin", "twist", "two", "type", "typical", "ugly", "umbrella", "unable", "unaware", "uncle", "uncover", "under", "undo", "unfair", "unfold", "unhappy", "uniform", "unique", "unit", "universe", "unknown", "unlock", "until", "unusual", "unveil", "update", "upgrade", "uphold", "upon", "upper", "upset", "urban", "urge", "usage", "use", "used", "useful", "useless", "usual", "utility", "vacant", "vacuum", "vague", "valid", "valley", "valve", "van", "vanish", "vapor", "various", "vast", "vault", "vehicle", "velvet2", "vendor", "venture", "venue", "verb", "verify", "version", "very", "vessel", "veteran", "viable", "vibrant", "vicious", "victory", "video", "view", "village", "vintage", "violin", "virtual", "virus", "visa", "visit", "visual", "vital", "vivid", "vocal", "voice", "void", "volcano", "volume", "vote", "voyage", "wage", "wagon", "wait", "walk", "wall", "walnut2", "want", "warfare", "warm", "warrior", "wash", "wasp", "waste", "water", "wave", "way", "wealth", "weapon", "wear", "weasel", "weather", "web", "wedding", "weekend", "weird", "welcome", "west", "wet", "whale", "what", "wheat", "wheel", "when", "where", "whip", "whisper", "wide", "width", "wife", "wild", "will", "win", "window", "wine", "wing", "wink", "winner", "winter", "wire", "wisdom", "wise", "wish", "witness", "wolf", "woman", "wonder", "wood", "wool", "word", "work", "world", "worry", "worth", "wrap", "wreck", "wrestle", "wrist", "write", "wrong", "yard", "year", "yellow", "you", "young", "youth", "zebra", "zero", "zone", "zoo"];
  // De-duplicate (a few thematic repeats above) — entropy is computed from
  // the real, deduped size so the printed figure is always honest.
  WORDS = Array.from(new Set(WORDS.map(function (w) { return w.replace(/[0-9]+$/, ""); }))).filter(function (w) { return /^[a-z]+$/.test(w); });
  // Prefer the full EFF large wordlist (7,776 words, 12.92 bits/word) when the
  // vendored list is loaded; the built-in list above is the offline fallback.
  if (typeof window !== "undefined" && Array.isArray(window.EFF_WORDLIST) && window.EFF_WORDLIST.length > WORDS.length) WORDS = window.EFF_WORDLIST.slice();
  function randInt(max) {
    // Rejection sampling over 4 random bytes — no modulo bias.
    var limit = Math.floor(4294967296 / max) * max, b = new Uint32Array(1);
    do { crypto.getRandomValues(b); } while (b[0] >= limit);
    return b[0] % max;
  }
  var SEC = {
    passphrase: function (n) { var out = []; for (var i = 0; i < n; i++) out.push(WORDS[randInt(WORDS.length)]); return out.join("-"); },
    passphraseEntropy: function (n) { return Math.round(n * Math.log2(WORDS.length) * 10) / 10; },
    wordlistSize: function () { return WORDS.length; },
    pin: function (len) { var s = ""; for (var i = 0; i < len; i++) s += randInt(10); return s; },
    randomString: function (len, set) {
      var chars = set || "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", out = "";
      for (var i = 0; i < len; i++) out += chars[randInt(chars.length)];
      return out;
    },
    charsets: { alphanumeric: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", hex: "0123456789abcdef", base64url: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", full: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+[]{}<>?" },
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
    totp: async function (secret, nowMs, opts) {
      opts = opts || {};
      var digits = opts.digits || 6, algo = opts.algorithm || "SHA-1", period = opts.period || 30;
      var key = SEC.base32Decode(secret);
      var counter = Math.floor((nowMs || Date.now()) / (period * 1000));
      var msg = new Uint8Array(8);
      for (var i = 7; i >= 0; i--) { msg[i] = counter & 255; counter = Math.floor(counter / 256); }
      var cryptoKey = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: algo }, false, ["sign"]);
      var sig = new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, msg));
      var off = sig[sig.length - 1] & 15;
      var code = ((sig[off] & 127) << 24 | (sig[off + 1] & 255) << 16 | (sig[off + 2] & 255) << 8 | (sig[off + 3] & 255)) % Math.pow(10, digits);
      return String(code).padStart(digits, "0");
    }
  };
  window.TKB2.SEC = SEC;
  TK.register("passphrase-generator", function (root) {
    calc(root, [{ id: "n", label: "Words", def: 6, min: 2 }, { id: "c", label: "How many", def: 3, min: 1 }], function (v) {
      var n = Math.max(2, Math.round(v.n));
      var out = []; for (var i = 0; i < Math.min(20, Math.max(1, Math.round(v.c))); i++) out.push(SEC.passphrase(n));
      var bits = SEC.passphraseEntropy(n);
      return "<p class='big'><strong>" + out.join("<br>") + "</strong></p><p>Wordlist: " + SEC.wordlistSize() + " words (" + (Math.round(Math.log2(SEC.wordlistSize()) * 10) / 10) + " bits per word) · this passphrase ≈ <strong>" + bits + " bits</strong> of entropy.</p>";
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
    var wrap = TK.el('<div><label class="fld"><span>Base32 secret (or a full otpauth:// link)</span><input class="sec" value="JBSWY3DPEHPK3PXP"></label>' +
      '<div class="btn-row"><label class="fld inline"><span>Digits</span><select class="digits"><option>6</option><option>7</option><option>8</option></select></label>' +
      '<label class="fld inline"><span>Algorithm</span><select class="algo"><option>SHA-1</option><option>SHA-256</option><option>SHA-512</option></select></label>' +
      '<button type="button" class="btn primary go">Get current code</button></div><div class="calc-result out"></div>' +
      '<p class="note">Most services use 6 digits + SHA-1. If your service issued an 8-digit or SHA-256 secret, set those here — with the wrong settings the code looks plausible but will not work.</p></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out"), timer = null;
    function settings() {
      var s = wrap.querySelector(".sec").value.trim(), fromLink = null;
      if (s.indexOf("otpauth://") === 0) {
        var m = s.match(/secret=([A-Za-z2-7=]+)/i); if (m) s = m[1];
        var dg = s && wrap.querySelector(".sec").value.match(/[?&]digits=(\d)/);
        var ag = wrap.querySelector(".sec").value.match(/[?&]algorithm=([A-Za-z0-9-]+)/i);
        fromLink = { digits: dg ? dg[1] : null, algorithm: ag ? ag[1].toUpperCase() : null };
        if (fromLink.digits) wrap.querySelector(".digits").value = fromLink.digits;
        if (fromLink.algorithm && /SHA-?(1|256|512)/.test(fromLink.algorithm)) wrap.querySelector(".algo").value = fromLink.algorithm.replace("SHA1", "SHA-1").replace("SHA256", "SHA-256").replace("SHA512", "SHA-512");
      }
      return { secret: s, digits: parseInt(wrap.querySelector(".digits").value, 10) || 6, algorithm: wrap.querySelector(".algo").value };
    }
    function tick() {
      var cfg = settings();
      SEC.totp(cfg.secret, Date.now(), cfg).then(function (code) {
        var remain = 30 - Math.floor(Date.now() / 1000) % 30;
        out.innerHTML = "<p class='big'>Code: <strong>" + code + "</strong></p><p>Refreshes automatically — this code changes in " + remain + "s. Settings: " + cfg.digits + " digits, " + cfg.algorithm + ".</p>";
      }).catch(function (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; if (timer) clearInterval(timer); });
    }
    wrap.querySelector(".go").addEventListener("click", function () { tick(); if (timer) clearInterval(timer); timer = setInterval(tick, 1000); });
  }, SEC.totp);
  function luhnOk(digits) {
    var sum = 0, dbl = false;
    for (var i = digits.length - 1; i >= 0; i--) {
      var d = digits.charCodeAt(i) - 48;
      if (dbl) { d *= 2; if (d > 9) d -= 9; }
      sum += d; dbl = !dbl;
    }
    return digits.length >= 13 && sum % 10 === 0;
  }
  function redactText(t) {
    var counts = { EMAIL: 0, PAN: 0, AADHAAR: 0, IFSC: 0, CARD: 0, PHONE: 0 };
    function rep(re, label, validate) {
      t = t.replace(re, function (m) {
        if (validate && !validate(m)) return m;
        counts[label]++;
        return "[" + label + "]";
      });
    }
    rep(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "EMAIL");
    rep(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/g, "PAN");
    rep(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, "IFSC");
    // Cards first: 13–19 digits (separators allowed) — labelled [CARD] only
    // when the Luhn checksum passes, so a grouped card number is never
    // mistaken for a grouped Aadhaar number.
    rep(/\b(?:\d[ -]?){12,18}\d\b/g, "CARD", function (m) { return luhnOk(m.replace(/\D/g, "")); });
    // Aadhaar: exactly 12 digits, optionally grouped 4-4-4, never a slice of
    // a longer digit run.
    rep(/(?<!\d)\d{4}[ -]\d{4}[ -]\d{4}(?!\d)|(?<!\d)\d{12}(?!\d)/g, "AADHAAR");
    rep(/(?<!\d)(?:\+91[ -]?|0)?[6-9]\d{4}[ -]?\d{5}(?!\d)/g, "PHONE");
    rep(/(?<!\d)(?:\+?\d[\d\s().-]{8,}\d)(?!\d)/g, "PHONE", function (m) {
      var d = m.replace(/\D/g, "");
      return d.length === 10 || (m.trim().charAt(0) === "+" && d.length >= 11 && d.length <= 15) || (d.length === 12 && d.indexOf("91") === 0);
    });
    return { text: t, counts: counts };
  }
  window.TKB2.redact = redactText;
  TK.register("text-redactor", function (root) {
    TK.textTool(root, { placeholder: "Paste text containing emails, PAN, Aadhaar, card or phone numbers…", actions: [{ label: "Redact private details", run: function (t) {
      var r = redactText(t);
      var parts = Object.keys(r.counts).filter(function (k) { return r.counts[k] > 0; }).map(function (k) { return k + " × " + r.counts[k]; });
      return { out: r.text, note: parts.length ? "Redacted: " + parts.join(", ") + ". Card numbers are only labelled [CARD] when the Luhn checksum passes." : "Nothing matched the email / PAN / Aadhaar / IFSC / card / phone patterns." };
    } }] });
  }, function (t) { return redactText(t).text; });

  // ── Social ──
  var SOC = {
    hashtags: function (t) {
      var seen = new Set(), out = [];
      t.split(/[\s,]+/).filter(Boolean).forEach(function (w) {
        // Camelise on the original - and _ separators BEFORE stripping, and
        // keep Unicode letters/numbers (Instagram supports non-Latin tags).
        var parts = w.replace(/^#+/, "").split(/[-_]+/).filter(Boolean);
        var camel = parts.map(function (part, i) {
          var clean = part.replace(/[^\p{L}\p{M}\p{N}_]/gu, "");
          if (!clean) return "";
          return i === 0 ? clean : clean.charAt(0).toUpperCase() + clean.slice(1);
        }).join("");
        if (!camel) return; // word had no usable characters — no bare "#"
        var tag = "#" + camel;
        var key = tag.toLowerCase();
        if (!seen.has(key)) { seen.add(key); out.push(tag); }
      });
      return out.join(" ");
    },
    threadSplit: function (t, limit) {
      limit = limit || 280;
      // Reserve room for the widest suffix " (n/n)"; iterate so the final
      // total's suffix length is the one budgeted for.
      var totalGuess = 1, posts = null;
      for (var attempt = 0; attempt < 4; attempt++) {
        var budget = limit - (" (" + totalGuess + "/" + totalGuess + ")").length;
        posts = [];
        var cur = "";
        function flush() { if (cur) { posts.push(cur); cur = ""; } }
        t.split(/\s+/).filter(Boolean).forEach(function (w) {
          // Hard-split a single word longer than the whole budget.
          var pieces = [];
          var rest = w;
          while (window.TKB2X.xWeightedLength(rest) > budget) {
            var lo = 1, hi = rest.length;
            while (lo < hi) { var mid = Math.ceil((lo + hi) / 2); if (window.TKB2X.xWeightedLength(rest.slice(0, mid)) <= budget) lo = mid; else hi = mid - 1; }
            pieces.push(rest.slice(0, lo)); rest = rest.slice(lo);
          }
          pieces.push(rest);
          pieces.forEach(function (piece) {
            if (!piece) return;
            var cand = cur ? cur + " " + piece : piece;
            if (window.TKB2X.xWeightedLength(cand) <= budget) cur = cand;
            else { flush(); cur = piece; }
          });
        });
        flush();
        if (posts.length === totalGuess) break;
        totalGuess = posts.length;
      }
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
    var warn = TK.el('<p class="note">⚠ Unicode faux-bold/italic is a styling trick, not real formatting: LinkedIn search cannot index it, screen readers may read it letter-by-letter or skip it, and it can render as boxes on older devices. Use it sparingly — never for keywords you want to be found by.</p>');
    root.appendChild(warn);
    TK.textTool(root, { placeholder: "Text for your LinkedIn post…", actions: [
      { label: "Bold", run: function (t) { return SOC.linkedinFormat(t, "bold"); } },
      { label: "Italic", run: function (t) { return SOC.linkedinFormat(t, "italic"); } }] });
  }, SOC.linkedinFormat);

  // ── Career ──
  var CAR = {
    bulletScore: function (t) {
      var verbs = ["built", "led", "launched", "improved", "reduced", "increased", "designed", "developed", "created", "managed", "delivered", "automated", "saved", "grew", "shipped", "optimised", "optimized", "owned", "drove", "achieved", "handled", "filled"];
      return t.split("\n").filter(function (l) { return l.trim(); }).map(function (line) {
        var trimmed = line.trim(), score = 0, notes = [];
        // Pillar 1: starts with a strong action verb (whole word, first word).
        var first = (trimmed.match(/^[A-Za-z]+/) || [""])[0].toLowerCase();
        var verbOk = verbs.indexOf(first) >= 0 && first !== "handled" && first !== "filled";
        if (verbOk) score += 40; else notes.push("start with a strong action verb (Built, Led, Reduced…)");
        // Pillar 2: a metric — %, currency, ×, or a number with a unit; a bare
        // 4-digit year does not count as a result.
        var metric = /%|₹|\$|€|£|\b\d+(?:\.\d+)?\s*[x×]\b|\b\d+(?:\.\d+)?\s*(users|customers|clients|hours|hrs|days|weeks|months|records|tickets|projects|people|members|requests|sales|leads|signups|downloads|orders)\b/i.test(trimmed);
        if (metric) score += 40; else notes.push("add a measured result (%, ₹/$, ×, or number + unit — a year alone is not a result)");
        // Pillar 3: a result clause or a reasonable length.
        var resultOk = /\b(by|which|resulting|leading|so that|saving|cutting|growing|improving)\b/i.test(trimmed) || (trimmed.length >= 40 && trimmed.length <= 160);
        if (resultOk) score += 20; else notes.push("aim for 40–160 characters and say what changed");
        // Cap: a bullet missing any pillar can never look "strong".
        if (!verbOk || !metric) score = Math.min(score, 60);
        var verdict = score >= 80 ? "strong bullet" : score >= 50 ? "getting there" : "weak bullet — reads like a duty list";
        return "• " + trimmed + "\n  Score: " + score + "/100 — " + verdict + (notes.length ? " · improve: " + notes.join("; ") : "");
      }).join("\n");
    },
    coverAudit: function (t) {
      var words = (t.match(/\S+/g) || []).length;
      var cliches = ["team player", "fast learner", "hard worker", "go-getter", "think outside the box", "synergy", "to whom it may concern", "i am writing to express"];
      var found = cliches.filter(function (c) { return t.toLowerCase().includes(c); });
      var iCount = (t.match(/\bI\b/g) || []).length, weCount = (t.match(/\bwe\b/gi) || []).length;
      var low = t.toLowerCase();
      var checks = [
        ["Salutation (Dear / Hello …)", /^(dear|hello|respected)\b/im.test(t)],
        ["Names the company or the role", /\b(company|role|position|team at|joining|applying for the)\b/i.test(t)],
        ["A quantified achievement (%, ₹/$, number + unit)", /%|₹|\$|\b\d+\s*(users|customers|hours|days|projects|people|sales|records|tickets)\b/i.test(t)],
        ["Sign-off (Regards / Sincerely / Thank you)", /\b(regards|sincerely|thank you|warm regards|best regards)\b/i.test(low)]
      ];
      return "Words: " + words + " (a common rule of thumb for cover letters is 250–400)\nReading time: ~" + Math.max(1, Math.round(words / 200)) + " min\n" +
        "Clichés found: " + (found.length ? found.join(", ") : "none — good") + "\n'I' mentions: " + iCount + " · 'we' mentions: " + weCount + "\n" +
        "Structure checks:\n" + checks.map(function (c) { return (c[1] ? "✓ " : "✗ ") + c[0]; }).join("\n") + "\n" +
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
    var wrap = TK.el('<div><p class="big disp" style="font-size:40px;font-weight:800">00:00.00</p><div class="btn-row"><button type="button" class="btn primary toggle">Start</button><button type="button" class="btn ghost lap">Lap</button><button type="button" class="btn ghost reset">Reset</button></div><div class="laps"></div></div>');
    root.appendChild(wrap);
    var disp = wrap.querySelector(".disp"), laps = wrap.querySelector(".laps"), start = 0, elapsed = 0, timer = null, running = false, lastLap = 0;
    function fmt(ms) { var s = ms / 1000, m = Math.floor(s / 60); return String(m).padStart(2, "0") + ":" + (s % 60).toFixed(2).padStart(5, "0"); }
    function tick() { disp.textContent = fmt(elapsed + (Date.now() - start)); }
    wrap.querySelector(".toggle").addEventListener("click", function (e) {
      if (running) { elapsed += Date.now() - start; clearInterval(timer); running = false; e.target.textContent = "Start"; }
      else { start = Date.now(); timer = setInterval(tick, 50); running = true; e.target.textContent = "Pause"; }
    });
    wrap.querySelector(".lap").addEventListener("click", function () {
      var nowMs = elapsed + (running ? Date.now() - start : 0), split = nowMs - lastLap; lastLap = nowMs;
      var p = document.createElement("p"); p.textContent = "Lap: " + fmt(nowMs) + " (split: " + fmt(split) + ")"; laps.appendChild(p);
    });
    wrap.querySelector(".reset").addEventListener("click", function () { clearInterval(timer); running = false; elapsed = 0; lastLap = 0; disp.textContent = "00:00.00"; laps.innerHTML = ""; wrap.querySelector(".toggle").textContent = "Start"; });
  }, null);
  TK.register("countdown-timer", function (root) {
    var wrap = TK.el('<div><div class="btn-row"><label class="fld inline"><span>Minutes</span><input type="number" class="m" value="5" min="0"></label><label class="fld inline"><span>Seconds</span><input type="number" class="s" value="0" min="0" max="59"></label></div><p class="big disp" style="font-size:40px;font-weight:800">05:00</p><div class="btn-row"><button type="button" class="btn primary go">Start</button><button type="button" class="btn ghost stop">Stop</button></div></div>');
    root.appendChild(wrap);
    var disp = wrap.querySelector(".disp"), timer = null;
    function show(sec) { disp.textContent = String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0"); }
    wrap.querySelector(".go").addEventListener("click", function () {
      var secs = (parseInt(wrap.querySelector(".m").value, 10) || 0) * 60 + (parseInt(wrap.querySelector(".s").value, 10) || 0);
      clearInterval(timer); show(secs);
      // Count down to an end timestamp, not by decrementing: interval
      // throttling in a background tab cannot stretch the timer.
      var endAt = Date.now() + secs * 1000;
      timer = setInterval(function () {
        var remain = Math.max(0, Math.round((endAt - Date.now()) / 1000)); show(remain);
        if (remain <= 0) {
          clearInterval(timer); TK.toast("Time's up!");
          try { var AC = window.AudioContext || window.webkitAudioContext; if (AC) { var ctx = new AC(), o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.2, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6); o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.6); o.onended = function () { ctx.close(); }; } } catch (e) {}
        }
      }, 250);
    });
    wrap.querySelector(".stop").addEventListener("click", function () { clearInterval(timer); });
  }, null);
  TK.register("world-clock", function (root) {
    var zones = [["Local", null], ["Kolkata, India", "Asia/Kolkata"], ["London, UK", "Europe/London"], ["New York, USA", "America/New_York"], ["Los Angeles, USA", "America/Los_Angeles"], ["Dubai, UAE", "Asia/Dubai"], ["Singapore", "Asia/Singapore"], ["Tokyo, Japan", "Asia/Tokyo"], ["Sydney, Australia", "Australia/Sydney"]];
    var wrap = TK.el('<div class="stat-grid out"></div>');
    root.appendChild(wrap);
    var out = wrap; // the wrapper itself IS the .out element — querySelector would search descendants and return null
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
    grayscale: function (data, strength) { var s = strength == null ? 1 : Math.max(0, Math.min(1, strength)); pixelLoop(data, function (d, i) { var g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; if (s === 1) { d[i] = g; d[i + 1] = g; d[i + 2] = g; } else { d[i] = d[i] + (g - d[i]) * s; d[i + 1] = d[i + 1] + (g - d[i + 1]) * s; d[i + 2] = d[i + 2] + (g - d[i + 2]) * s; } }); },
    sepia: function (data, strength) { var s = strength == null ? 1 : Math.max(0, Math.min(1, strength)); pixelLoop(data, function (d, i) { var r = d[i], g = d[i + 1], b = d[i + 2]; var sr = Math.min(255, 0.393 * r + 0.769 * g + 0.189 * b), sg = Math.min(255, 0.349 * r + 0.686 * g + 0.168 * b), sb = Math.min(255, 0.272 * r + 0.534 * g + 0.131 * b); d[i] = r + (sr - r) * s; d[i + 1] = g + (sg - g) * s; d[i + 2] = b + (sb - b) * s; }); },
    invert: function (data) { pixelLoop(data, function (d, i) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; }); },
    threshold: function (data, cutoff) { var t = cutoff == null ? 128 : Math.max(0, Math.min(255, cutoff)); pixelLoop(data, function (d, i) { var g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; var v = g >= t ? 255 : 0; d[i] = d[i + 1] = d[i + 2] = v; }); },
    // Otsu's method: pick the luminance threshold that maximises the
    // between-class variance of the black/white split.
    otsu: function (data) {
      var d = data.data, hist = new Array(256).fill(0), total = 0;
      for (var i = 0; i < d.length; i += 4) { hist[Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])]++; total++; }
      if (!total) return 128;
      var sum = 0; for (var t = 0; t < 256; t++) sum += t * hist[t];
      var sumB = 0, wB = 0, best = -1, bestT = 128;
      for (var t2 = 0; t2 < 256; t2++) {
        wB += hist[t2]; if (!wB) continue;
        var wF = total - wB; if (!wF) break;
        sumB += t2 * hist[t2];
        var mB = sumB / wB, mF = (sum - sumB) / wF, between = wB * wF * (mB - mF) * (mB - mF);
        if (between > best) { best = between; bestT = t2; }
      }
      return bestT;
    },
    pixelate: function (data, cv, ctx) {
      var size = 12, w = cv.width, h = cv.height;
      var small = document.createElement("canvas"); small.width = Math.max(1, Math.floor(w / size)); small.height = Math.max(1, Math.floor(h / size));
      small.getContext("2d").drawImage(cv, 0, 0, small.width, small.height);
      ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, w, h); ctx.drawImage(small, 0, 0, w, h);
    }
  };
  window.TKB2.IMG = IMG;
  IMG.threshold.otsu = IMG.otsu;
  // Image tool with a small controls row (sliders/checkboxes) whose values
  // are read on every (re)apply; changing a control re-runs the effect on
  // the already-loaded image.
  function imageToolCtl(root, controlsHtml, applyFn, logicName) {
    var wrap = TK.el("<div></div>"); root.appendChild(wrap);
    var ctl = TK.el('<div class="btn-row">' + controlsHtml + "</div>"); root.appendChild(ctl);
    var stage = TK.el('<div class="img-stage"></div>'); root.appendChild(stage);
    var src = null;
    function vals() {
      var v = {};
      ctl.querySelectorAll("input,select").forEach(function (inp) {
        var key = inp.getAttribute("data-k"); if (!key) return;
        v[key] = inp.type === "checkbox" ? inp.checked : parseFloat(inp.value);
        var lab = ctl.querySelector('[data-v="' + key + '"]'); if (lab) lab.textContent = inp.value;
      });
      return v;
    }
    function process() {
      if (!src) return;
      var cv = document.createElement("canvas"); cv.width = src.width; cv.height = src.height;
      var ctx = cv.getContext("2d"); ctx.drawImage(src, 0, 0);
      var data = ctx.getImageData(0, 0, cv.width, cv.height);
      applyFn(data, cv, ctx, vals());
      stage.innerHTML = "";
      var preview = document.createElement("canvas");
      var scale = Math.min(1, 640 / cv.width); preview.width = cv.width * scale; preview.height = cv.height * scale;
      preview.getContext("2d").drawImage(cv, 0, 0, preview.width, preview.height);
      stage.appendChild(preview);
      var btn = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download PNG</button></div>');
      btn.querySelector("button").addEventListener("click", function () { cv.toBlob(function (b) { if (b) TK.download(b, "toolkaro-" + logicName + ".png"); }); });
      stage.appendChild(btn);
    }
    ctl.querySelectorAll("input,select").forEach(function (inp) { inp.addEventListener("input", process); inp.addEventListener("change", process); });
    wrap.appendChild(TK.dropzone({ accept: "image/*", label: "Drop an image", onFiles: function (files) {
      TK.loadImage(files[0]).then(function (res) {
        src = document.createElement("canvas"); src.width = res.img.naturalWidth; src.height = res.img.naturalHeight;
        src.getContext("2d").drawImage(res.img, 0, 0);
        URL.revokeObjectURL(res.url);
        process();
      }).catch(function (e) { TK.toast(e.message); });
    } }));
  }
  [["grayscale-image", IMG.grayscale, "grayscale"], ["sepia-image", IMG.sepia, "sepia"], ["invert-image-colors", IMG.invert, "invert"]
  ].forEach(function (cfg) {
    TK.register(cfg[0], function (root) {
      if (cfg[2] === "invert") { imageTool(root, function (data, cv, ctx) { cfg[1](data); ctx.putImageData(data, 0, 0); }, cfg[2]); return; }
      imageToolCtl(root, '<label class="fld inline"><span>' + (cfg[2] === "grayscale" ? "Grayscale" : "Sepia") + ' strength: <span data-v="strength">100</span>%</span><input type="range" data-k="strength" min="0" max="100" value="100"></label>',
        function (data, cv, ctx, v) { cfg[1](data, (v.strength == null ? 100 : v.strength) / 100); ctx.putImageData(data, 0, 0); }, cfg[2]);
    }, cfg[1]);
  });
  TK.register("black-white-threshold", function (root) {
    imageToolCtl(root, '<label class="fld inline"><span>Threshold: <span data-v="thr">128</span></span><input type="range" data-k="thr" min="0" max="255" value="128"></label>' +
      '<label class="chk"><input type="checkbox" data-k="auto"> Auto (Otsu)</label>',
      function (data, cv, ctx, v) { var t = v.auto ? IMG.otsu(data) : (v.thr == null ? 128 : v.thr); IMG.threshold(data, t); ctx.putImageData(data, 0, 0); }, "threshold");
  }, IMG.threshold);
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
  // Group PDF.js text items into lines by their baseline (transform[5]
  // within 2pt — the pageText() pattern from tools-b3-pdf.js), then put a
  // blank line where the vertical gap exceeds ~1.8x the typical line gap,
  // so paragraphs survive extraction instead of one space-joined blob.
  function itemsToText(items) {
    var lines = [], cur = null, lastY = null;
    (items || []).forEach(function (it) {
      var y = it.transform ? it.transform[5] : 0;
      if (lastY !== null && Math.abs(y - lastY) > 2) { lines.push(cur); cur = { y: y, parts: [it.str] }; }
      else if (cur) cur.parts.push(it.str);
      else cur = { y: y, parts: [it.str] };
      lastY = y;
    });
    if (cur) lines.push(cur);
    var gaps = [];
    for (var i = 1; i < lines.length; i++) { var g = Math.abs(lines[i - 1].y - lines[i].y); if (g > 0) gaps.push(g); }
    gaps.sort(function (a, b) { return a - b; });
    var median = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0;
    var out = [];
    lines.forEach(function (ln, i) {
      if (i > 0 && median > 0 && Math.abs(lines[i - 1].y - ln.y) > 1.8 * median) out.push("");
      out.push(ln.parts.join(" "));
    });
    return out.join("\n");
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
        parts.push("— Page " + p + " —\n" + itemsToText(tc.items));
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
  }, itemsToText);
  // WinAnsi cleaning — same approach as cleanForPdf in tools-b15-docs.js:
  // keep Latin-1 + CP1252 punctuation (so é, –, “ ” survive in Helvetica),
  // map the rupee sign to "Rs.", and only the rest becomes "?".
  var WINANSI_EXTRA_B2 = {};
  [0x20AC, 0x201A, 0x0192, 0x201E, 0x2026, 0x2020, 0x2021, 0x02C6, 0x2030, 0x0160, 0x2039, 0x0152, 0x017D, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014, 0x02DC, 0x2122, 0x0161, 0x203A, 0x0153, 0x017E, 0x0178].forEach(function (cp) { WINANSI_EXTRA_B2[String.fromCharCode(cp)] = 1; });
  function cleanForPdfB2(txt) {
    return String(txt == null ? "" : txt).replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, function (ch) { return ch === "\u20B9" ? "Rs." : (WINANSI_EXTRA_B2[ch] ? ch : "?"); });
  }
  function wrapPdfLines(font, text, size, maxWidth) {
    var lines = [];
    String(text).split("\n").forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean), line = "";
      if (!words.length) { lines.push(""); return; }
      words.forEach(function (w) {
        var cand = line ? line + " " + w : w;
        if (line && font.widthOfTextAtSize(cand, size) > maxWidth) { lines.push(line); line = w; }
        else line = cand;
      });
      if (line) lines.push(line);
    });
    return lines;
  }
  function buildTextPdf(text) {
    if (!String(text || "").trim()) throw new Error("Type some text first — an empty PDF helps no one.");
    if (!window.PDFLib) throw new Error("PDF engine still loading.");
    return window.PDFLib.PDFDocument.create().then(function (doc) {
      return doc.embedFont(window.PDFLib.StandardFonts.Helvetica).then(function (font) {
        var size = 11, margin = 54, width = 595, height = 842;
        var wrapped = wrapPdfLines(font, cleanForPdfB2(text), size, width - margin * 2);
        var page = doc.addPage([width, height]), y = height - margin;
        wrapped.forEach(function (line) {
          if (y < margin) { page = doc.addPage([width, height]); y = height - margin; }
          if (line) page.drawText(line, { x: margin, y: y, size: size, font: font });
          y -= size * 1.5;
        });
        return doc.save();
      });
    });
  }
  var textToPdfLogic = { cleanForPdf: cleanForPdfB2, wrapPdfLines: wrapPdfLines, buildPdf: buildTextPdf };
  TK.register("text-to-pdf", function (root) {
    TK.textTool(root, { placeholder: "Type or paste the text for your PDF…", actions: [{ label: "Create PDF", run: function (t) {
      var replaced = cleanForPdfB2(t) !== String(t);
      buildTextPdf(t).then(function (bytes) { TK.download(new Blob([bytes], { type: "application/pdf" }), "toolkaro-text.pdf"); })
        .catch(function (e) { TK.toast(e.message); });
      return { out: t, note: "Building your PDF — the download will start in a moment." + (replaced ? " Note: characters the standard PDF font cannot show (e.g. emoji, Devanagari) were replaced with ? — accented letters and “smart quotes” are kept." : "") };
    } }] });
  }, textToPdfLogic);
  function parseDeleteSpec(spec, total) {
    var remove = {}, outOfRange = [], bad = [];
    String(spec || "").split(",").forEach(function (part) {
      part = part.trim(); if (!part) return;
      var mm = /^(\d+)(?:-(\d+))?$/.exec(part);
      if (!mm) { bad.push(part); return; }
      var a = +mm[1], b = mm[2] ? +mm[2] : a;
      for (var i = a; i <= b; i++) { if (i >= 1 && i <= total) remove[i] = 1; else outOfRange.push(i); }
    });
    if (bad.length) throw new Error("Could not read: " + bad.join(", ") + " — use pages like 2, 4-6.");
    return { remove: Object.keys(remove).map(Number).sort(function (x, y) { return x - y; }), outOfRange: outOfRange };
  }
  TK.register("delete-pdf-pages", function (root) {
    var ctl = TK.el('<div class="btn-row"><label class="fld grow"><span>Pages to delete (e.g. 2, 4-6)</span><input class="spec" placeholder="e.g. 2, 4-6"></label></div>');
    root.appendChild(ctl);
    var wrap = TK.el("<div></div>"); root.appendChild(wrap);
    var out = TK.el('<div class="calc-result"></div>'); root.appendChild(out);
    var btnRow = TK.el('<div class="btn-row"><button type="button" class="btn primary">Delete pages</button></div>');
    root.appendChild(btnRow);
    var picked = null;
    wrap.appendChild(TK.dropzone({ accept: ".pdf,application/pdf", label: "Drop a PDF", onFiles: function (files) {
      picked = files[0];
      out.innerHTML = "<p>" + TK.esc(picked.name) + " chosen — set the pages above, then click Delete pages.</p>";
    } }));
    btnRow.querySelector("button").addEventListener("click", async function () {
      try {
        if (!picked) throw new Error("Drop a PDF first.");
        if (!window.PDFLib) throw new Error("PDF engine still loading.");
        var spec = ctl.querySelector(".spec").value;
        if (!spec.trim()) throw new Error("Enter the pages to delete, e.g. 2, 4-6.");
        var buf = await picked.arrayBuffer();
        var doc = await window.PDFLib.PDFDocument.load(buf);
        var total = doc.getPageCount();
        var plan = parseDeleteSpec(spec, total);
        if (!plan.remove.length && !plan.outOfRange.length) throw new Error("Enter the pages to delete, e.g. 2, 4-6.");
        if (plan.remove.length >= total) throw new Error("That would delete every page.");
        plan.remove.slice().sort(function (a, b) { return b - a; }).forEach(function (n) { doc.removePage(n - 1); });
        var bytes = await doc.save();
        TK.download(new Blob([bytes], { type: "application/pdf" }), picked.name.replace(/\.pdf$/i, "") + "-trimmed.pdf");
        out.innerHTML = "<p>Removed " + plan.remove.length + " page(s): " + plan.remove.join(", ") + ". " + (total - plan.remove.length) + " page(s) remain — download started.</p>" +
          (plan.outOfRange.length ? "<p>⚠ These requested pages do not exist in a " + total + "-page file and were ignored: " + plan.outOfRange.join(", ") + ".</p>" : "");
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    });
  }, parseDeleteSpec);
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
  var HASHLOGIC = {
    algorithms: ["SHA-1", "SHA-256", "SHA-384", "SHA-512"],
    normalizeHash: function (h) { return String(h || "").replace(/\s+/g, "").toLowerCase(); },
    hashesMatch: function (expected, actual) {
      var e = HASHLOGIC.normalizeHash(expected);
      return !!e && e === HASHLOGIC.normalizeHash(actual);
    },
    digest: function (algo, buffer) {
      return crypto.subtle.digest(algo, buffer).then(function (h) {
        return Array.prototype.map.call(new Uint8Array(h), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
      });
    }
  };
  TK.register("file-hash-checksum", function (root) {
    var wrap = TK.el("<div></div>"); root.appendChild(wrap);
    var ctl = TK.el('<div class="calc-fields"><label class="fld"><span>Hash algorithm</span><select class="algo">' +
      HASHLOGIC.algorithms.map(function (a) { return '<option' + (a === "SHA-256" ? " selected" : "") + ">" + a + "</option>"; }).join("") + "</select></label>" +
      '<label class="fld"><span>Expected hash (optional — paste the checksum published with the download)</span><input type="text" class="expected" placeholder="Paste the expected hash to verify against yours"></label></div>');
    root.appendChild(ctl);
    var out = TK.el('<div class="calc-result"></div>'); root.appendChild(out);
    wrap.appendChild(TK.dropzone({ label: "Drop a file to hash", onFiles: function (files) {
      var f = files[0], algo = ctl.querySelector(".algo").value;
      f.arrayBuffer().then(function (buf) { return HASHLOGIC.digest(algo, buf); }).then(function (hex) {
        var expected = ctl.querySelector(".expected").value;
        var verdict = "";
        if (expected.trim()) verdict = HASHLOGIC.hashesMatch(expected, hex)
          ? "<p class='big'>✓ Matches — the file's " + algo + " equals the expected hash.</p>"
          : "<p class='big'>✗ Does not match — the file's hash differs from the expected hash. Do not trust this download.</p>";
        out.innerHTML = "<p><strong>" + TK.esc(f.name) + "</strong> (" + TK.fmtBytes(f.size) + ")</p><p>" + algo + ": <code>" + hex + "</code></p>" + verdict;
      }).catch(function (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; });
    } }));
  }, HASHLOGIC);
  // Multiset line diff (same approach as textDiff in tools-b3-pdf.js):
  // repeated lines are counted, not set-collapsed.
  function textDiffB2(a, b) {
    function normLines(t) { return String(t || "").split("\n").map(function (l) { return l.replace(/\s+/g, " ").trim(); }).filter(Boolean); }
    var la = normLines(a), lb = normLines(b);
    function counts(lines) { var c = {}; lines.forEach(function (l) { c[l] = (c[l] || 0) + 1; }); return c; }
    var cA = counts(la), cB = counts(lb), onlyA = 0, onlyB = 0, linesOnlyA = [], linesOnlyB = [];
    Object.keys(cA).forEach(function (l) { var d = cA[l] - (cB[l] || 0); if (d > 0) { onlyA += d; if (linesOnlyA.length < 10) linesOnlyA.push(l); } });
    Object.keys(cB).forEach(function (l) { var d = cB[l] - (cA[l] || 0); if (d > 0) { onlyB += d; if (linesOnlyB.length < 10) linesOnlyB.push(l); } });
    return { linesA: la.length, linesB: lb.length, onlyInA: onlyA, onlyInB: onlyB, identical: onlyA === 0 && onlyB === 0, linesOnlyInA: linesOnlyA, linesOnlyInB: linesOnlyB };
  }
  TK.register("file-compare", function (root) {
    var wrap = TK.el("<div></div>"); root.appendChild(wrap);
    var out = TK.el('<div class="calc-result"></div>'); root.appendChild(out);
    wrap.appendChild(TK.dropzone({ multiple: true, label: "Drop exactly two files to compare", onFiles: function (files) {
      var picked = files.slice(0, 2);
      if (picked.length < 2) { out.innerHTML = "<p>Pick two files.</p>"; return; }
      Promise.all(picked.map(function (f) { return f.arrayBuffer().then(function (b) { return TK.sha256(b); }); })).then(async function (hashes) {
        var same = hashes[0] === hashes[1] && picked[0].size === picked[1].size;
        var html = "<p class='big'>" + (same ? "✓ Identical — same size and SHA-256." : "✗ Different files.") + "</p>" +
          '<table class="tbl"><thead><tr><th>File</th><th>Size</th><th>SHA-256</th></tr></thead><tbody>' +
          picked.map(function (f, i) { return "<tr><td>" + TK.esc(f.name) + "</td><td>" + TK.fmtBytes(f.size) + " (" + f.size + " bytes)</td><td><code>" + hashes[i] + "</code></td></tr>"; }).join("") + "</tbody></table>";
        // Two text files: offer a line diff as well as the hash verdict.
        var textLike = picked.every(function (f) { return f.size < 2 * 1024 * 1024 && (/^text\//.test(f.type || "") || /\.(txt|md|csv|tsv|json|log|html?|xml|ya?ml|ini|cfg|js|css|py|java|c|h|cpp|sh)$/i.test(f.name)); });
        if (textLike && !same) {
          try {
            var texts = await Promise.all(picked.map(function (f) { return f.text(); }));
            var d = textDiffB2(texts[0], texts[1]);
            html += "<p><strong>Line diff (text):</strong> " + d.linesA + " line(s) in the first file, " + d.linesB + " in the second; " + d.onlyInA + " line(s) only in the first, " + d.onlyInB + " only in the second.</p>" +
              (d.linesOnlyInA.length ? "<p>Only in " + TK.esc(picked[0].name) + ":</p><pre>" + TK.esc(d.linesOnlyInA.join("\n")) + "</pre>" : "") +
              (d.linesOnlyInB.length ? "<p>Only in " + TK.esc(picked[1].name) + ":</p><pre>" + TK.esc(d.linesOnlyInB.join("\n")) + "</pre>" : "");
          } catch (e) { /* hash verdict above still stands */ }
        }
        out.innerHTML = html;
      });
    } }));
  }, textDiffB2);
  var DUPLOGIC = {
    // Group by size first (free): only same-size files can be duplicates,
    // so only those ever get hashed.
    sizeGroups: function (files) {
      var bySize = {};
      (files || []).forEach(function (f) { (bySize[f.size] = bySize[f.size] || []).push(f); });
      var groups = {};
      Object.keys(bySize).forEach(function (sz) { if (bySize[sz].length > 1) groups[sz] = bySize[sz]; });
      return groups;
    },
    reclaimable: function (dupGroups) {
      return (dupGroups || []).reduce(function (a, g) { return a + g.size * (g.files.length - 1); }, 0);
    }
  };
  TK.register("duplicate-file-finder", function (root) {
    var wrap = TK.el("<div></div>"); root.appendChild(wrap);
    var out = TK.el('<div class="calc-result"></div>'); root.appendChild(out);
    wrap.appendChild(TK.dropzone({ multiple: true, label: "Drop several files — duplicates are matched by content hash", onFiles: async function (files) {
      // Size first: files with a unique size cannot be duplicates and are
      // never read. Candidates are hashed one at a time (not all at once),
      // so dropping a folder of large videos no longer loads everything
      // into memory in parallel.
      var candidates = DUPLOGIC.sizeGroups(files.map(function (f) { return { name: f.name, size: f.size, file: f }; }));
      var candFiles = [];
      Object.keys(candidates).forEach(function (sz) { candidates[sz].forEach(function (c) { candFiles.push(c); }); });
      out.innerHTML = "<p>Checking " + candFiles.length + " same-size candidate(s) of " + files.length + " file(s)…</p>";
      var byHash = {};
      for (var i = 0; i < candFiles.length; i++) {
        var c = candFiles[i];
        var h = await TK.sha256(await c.file.arrayBuffer());
        (byHash[h] = byHash[h] || []).push(c);
      }
      var dups = Object.keys(byHash).filter(function (h) { return byHash[h].length > 1; })
        .map(function (h) { return { hash: h, size: byHash[h][0].size, files: byHash[h] }; });
      var wasted = DUPLOGIC.reclaimable(dups);
      out.innerHTML = dups.length
        ? "<p class='big'>" + dups.length + " duplicate set(s) wasting " + TK.fmtBytes(wasted) + ".</p>" + dups.map(function (g) { return "<p><strong>Duplicate set (" + TK.fmtBytes(g.size) + " each):</strong> " + g.files.map(function (r) { return TK.esc(r.name); }).join(", ") + "</p>"; }).join("")
        : "<p>✓ No duplicates found among " + files.length + " files.</p>";
    } }));
  }, DUPLOGIC);
})();
