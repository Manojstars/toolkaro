// ToolKaro Batch 10 — Language & Writing, Cluster A: Writing & grammar helpers.
// All logic is pure and deterministic, exposed as the third argument to
// TK.register so tests can call it without driving the UI. Original code.
(function () {
  "use strict";

  /* ---------- shared text helpers (per the Batch 10 spec) ---------- */
  // Sentences: matches of /[^.!?]+[.!?]+/g plus a trailing fragment without
  // end punctuation if it has non-space content; each trimmed.
  function splitSentences(text) {
    var s = String(text == null ? "" : text);
    var re = /[^.!?]+[.!?]+/g, parts = [], m, last = 0;
    while ((m = re.exec(s)) !== null) {
      var t = m[0].trim();
      if (t) parts.push(t);
      last = re.lastIndex;
    }
    var tail = s.slice(last).trim();
    if (tail) parts.push(tail);
    return parts;
  }
  function wordsOf(s) { return String(s == null ? "" : s).match(/[\p{L}\p{N}']+/gu) || []; }
  function paragraphsOf(text) {
    return String(text == null ? "" : text).split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(function (p) { return p !== ""; });
  }
  function round1(n) { return Math.round(n * 10) / 10; }
  function needText(text, what) {
    if (text == null || String(text).trim() === "") throw new Error("Paste or type some " + what + " first.");
    return String(text);
  }
  function field(f, key) { return f && f[key] != null ? String(f[key]).trim() : ""; }

  /* ================= 1. Paragraph Length Analyser ================= */
  function analyseParagraphs(text) {
    needText(text, "text");
    var paras = paragraphsOf(text);
    if (!paras.length) throw new Error("Paste or type some text first.");
    var details = paras.map(function (p) {
      return { words: wordsOf(p).length, sentences: splitSentences(p).length, chars: p.length };
    });
    var totalWords = details.reduce(function (a, d) { return a + d.words; }, 0);
    var longest = 1, shortest = 1, i;
    for (i = 1; i < details.length; i++) {
      if (details[i].words > details[longest - 1].words) longest = i + 1;
      if (details[i].words < details[shortest - 1].words) shortest = i + 1;
    }
    return {
      paragraphs: details, count: details.length, totalWords: totalWords,
      avgWords: round1(totalWords / details.length), longest: longest, shortest: shortest
    };
  }
  analyseParagraphs.analyse = analyseParagraphs;

  /* ================= 2. Passive Voice Detector ================= */
  var IRREGULAR_PARTICIPLES = ["given", "taken", "made", "built", "written", "seen", "done", "known", "shown", "broken", "chosen", "driven", "eaten", "forgotten", "hidden", "spoken", "stolen", "taught", "caught", "bought", "brought", "sold", "told", "sent", "spent", "left", "kept", "held", "met", "paid", "said", "won", "lost", "drawn", "grown", "thrown", "worn", "torn", "born", "begun", "sung", "rung", "set", "put", "cut", "hit", "read", "led", "fed", "found", "heard", "stood", "understood"];
  // Progressive passives included: "is being built" (audit fix — the
  // be-form may be followed by "being" before the participle).
  var PASSIVE_RE = new RegExp("\\b(?:am|is|are|was|were|be|been|being)\\s+(?:being\\s+)?(?:[A-Za-z]+ly\\s+)?(?:[A-Za-z]+ed|" + IRREGULAR_PARTICIPLES.join("|") + ")\\b", "i");
  // be + adjective statives are NOT passive ("she was happy", "he is
  // interested in music" without an agent) — when the participle-looking
  // word is one of these adjectives and no "by <agent>" follows, the
  // sentence is not flagged.
  var STATIVE_ADJ = ["happy", "sad", "glad", "ready", "sorry", "afraid", "aware", "sure", "certain", "proud", "busy", "free", "safe", "present", "absent", "different", "similar", "famous", "careful", "tired", "bored", "interested", "excited", "pleased", "surprised", "worried", "married", "retired", "ill", "well"];
  function detectPassive(text) {
    needText(text, "text");
    var sentences = splitSentences(text).map(function (s) {
      var m = s.match(PASSIVE_RE);
      if (m) {
        var partWord = m[0].trim().split(/\s+/).pop().toLowerCase();
        var after = s.slice(m.index + m[0].length);
        if (STATIVE_ADJ.indexOf(partWord) !== -1 && !/^\s+by\s/i.test(after)) m = null;
      }
      return { text: s, passive: !!m, match: m ? m[0] : null };
    });
    if (!sentences.length) throw new Error("No sentences found — add some text with words in it.");
    var passiveCount = sentences.filter(function (s) { return s.passive; }).length;
    return {
      sentences: sentences, total: sentences.length, passiveCount: passiveCount,
      percent: Math.round(passiveCount / sentences.length * 100)
    };
  }
  detectPassive.detect = detectPassive;

  /* ================= 3. Sentence Length Checker ================= */
  function checkSentenceLength(text, limit) {
    needText(text, "text");
    var lim = limit == null ? 20 : Number(limit);
    if (!isFinite(lim) || lim < 1) throw new Error("The word limit must be at least 1.");
    lim = Math.floor(lim);
    var list = splitSentences(text);
    if (!list.length) throw new Error("No sentences found — add some text with words in it.");
    var sentences = list.map(function (s) {
      var w = wordsOf(s).length;
      return { text: s, words: w, over: w > lim };
    });
    var totalWords = sentences.reduce(function (a, s) { return a + s.words; }, 0);
    return {
      sentences: sentences, total: sentences.length,
      overCount: sentences.filter(function (s) { return s.over; }).length,
      avgWords: round1(totalWords / sentences.length),
      longest: sentences.reduce(function (a, s) { return Math.max(a, s.words); }, 0)
    };
  }
  checkSentenceLength.check = checkSentenceLength;

  /* ================= 4. Transition Words Highlighter ================= */
  var TRANSITIONS = {
    addition: ["also", "furthermore", "moreover", "in addition", "besides", "additionally"],
    contrast: ["however", "although", "on the other hand", "instead", "nevertheless", "yet"],
    cause: ["therefore", "because", "thus", "consequently", "as a result", "hence"],
    example: ["for example", "for instance", "such as", "in particular"],
    sequence: ["first", "second", "next", "then", "finally", "meanwhile", "after that"],
    conclusion: ["in conclusion", "overall", "in summary", "to sum up"]
  };
  var TRANSITION_LOOKUP = {};
  var TRANSITION_ENTRIES = [];
  Object.keys(TRANSITIONS).forEach(function (type) {
    TRANSITIONS[type].forEach(function (phrase) {
      TRANSITION_LOOKUP[phrase] = type;
      TRANSITION_ENTRIES.push(phrase);
    });
  });
  TRANSITION_ENTRIES.sort(function (a, b) { return b.length - a.length; });
  function escReg(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  var TRANSITION_RE = new RegExp("\\b(?:" + TRANSITION_ENTRIES.map(escReg).join("|") + ")\\b", "gi");
  function findTransitions(text) {
    needText(text, "text");
    var src = String(text);
    var counts = { addition: 0, contrast: 0, cause: 0, example: 0, sequence: 0, conclusion: 0 };
    var found = [], highlighted = "", last = 0, m;
    TRANSITION_RE.lastIndex = 0;
    while ((m = TRANSITION_RE.exec(src)) !== null) {
      var canonical = m[0].toLowerCase();
      var type = TRANSITION_LOOKUP[canonical];
      if (!type) continue;
      found.push({ phrase: canonical, type: type });
      counts[type]++;
      highlighted += src.slice(last, m.index) + "⟦" + m[0] + "⟧";
      last = m.index + m[0].length;
    }
    highlighted += src.slice(last);
    return { found: found, counts: counts, total: found.length, highlighted: highlighted };
  }
  findTransitions.find = findTransitions;

  /* ================= 5. Essay Structure Checker ================= */
  var THESIS_PHRASES = ["this essay", "this paper", "i believe", "in my opinion", "will discuss", "will examine", "argues that"];
  var CONCLUSION_PHRASES = ["in conclusion", "to sum up", "in summary", "overall"];
  function containsAny(haystack, phrases) {
    var low = haystack.toLowerCase();
    return phrases.some(function (p) { return low.indexOf(p) !== -1; });
  }
  function checkEssay(text) {
    needText(text, "essay text");
    var paras = paragraphsOf(text);
    if (!paras.length) throw new Error("Paste or type some essay text first.");
    var words = wordsOf(text).length;
    var hasThesis = containsAny(paras[0], THESIS_PHRASES);
    var hasConclusion = paras.length >= 2 && containsAny(paras[paras.length - 1], CONCLUSION_PHRASES);
    var bodyParagraphs = Math.max(0, paras.length - 2);
    var checks = [
      { label: "At least 4 paragraphs", ok: paras.length >= 4 },
      { label: "Introduction states a thesis", ok: hasThesis },
      { label: "At least 2 body paragraphs", ok: bodyParagraphs >= 2 },
      { label: "Conclusion signal in the last paragraph", ok: hasConclusion },
      { label: "At least 300 words", ok: words >= 300 }
    ];
    // Show the actual thesis sentence (audit fix — a bare tick taught
    // the student nothing). Detection: a first-paragraph sentence with
    // a thesis phrase, else a stance sentence (should/must/ought/
    // I believe/best/worst), else null = "none found".
    var introSentences = paras[0].match(/[^.!?]+[.!?]+/g) || [paras[0]];
    var thesisSentence = null;
    introSentences.forEach(function (s) {
      if (!thesisSentence && containsAny(s, THESIS_PHRASES)) thesisSentence = s.trim();
    });
    if (!thesisSentence) {
      introSentences.forEach(function (s) {
        if (!thesisSentence && /\b(should|must|ought to|i believe|in my opinion|best|worst|most important)\b/i.test(s)) thesisSentence = s.trim();
      });
    }
    return {
      paragraphs: paras.length, words: words, hasThesis: hasThesis,
      thesisSentence: thesisSentence,
      bodyParagraphs: bodyParagraphs, hasConclusion: hasConclusion, checks: checks,
      score: checks.filter(function (c) { return c.ok; }).length
    };
  }
  checkEssay.check = checkEssay;

  /* ================= 6. Formal Letter Formatter ================= */
  function formatFormalLetter(f) {
    f = f || {};
    var subject = field(f, "subject"), body = field(f, "body");
    if (!subject) throw new Error("Add a subject for the letter.");
    if (!body) throw new Error("Write the body of the letter.");
    var salutation = field(f, "salutation") || "Respected Sir/Madam,";
    var closing = field(f, "closing") || "Yours faithfully";
    var lines = [
      field(f, "senderAddress"), "",
      "Date: " + field(f, "date"), "",
      "To,", field(f, "receiverAddress"), "",
      "Subject: " + subject, "",
      salutation, "",
      body, "",
      closing + ",", field(f, "name")
    ];
    return lines.join("\n");
  }
  formatFormalLetter.format = formatFormalLetter;

  /* ================= 7. Informal Letter Formatter ================= */
  function formatInformalLetter(f) {
    f = f || {};
    var body = field(f, "body");
    if (!body) throw new Error("Write the body of the letter.");
    var greeting = field(f, "greeting") || "Dear Friend,";
    var closing = field(f, "closing") || "Your loving friend";
    return field(f, "senderAddress") + "\n" +
      "Date: " + field(f, "date") + "\n\n" +
      greeting + "\n\n" +
      body + "\n\n" +
      closing + ",\n" + field(f, "name");
  }
  formatInformalLetter.format = formatInformalLetter;

  /* ================= 8. Notice Writing Template Maker ================= */
  function formatNotice(f) {
    f = f || {};
    var heading = field(f, "heading"), body = field(f, "body");
    if (!heading) throw new Error("Add a heading for the notice.");
    if (!body) throw new Error("Write the details of the notice.");
    var signature = field(f, "name");
    if (field(f, "designation")) signature += "\n" + field(f, "designation");
    return [
      field(f, "organisation").toUpperCase(),
      "NOTICE",
      "Date: " + field(f, "date"),
      heading.toUpperCase(),
      body,
      signature
    ].join("\n\n");
  }
  formatNotice.format = formatNotice;

  /* ================= 9. Report Writing Template Maker ================= */
  function formatReport(f) {
    f = f || {};
    var headline = field(f, "headline"), opening = field(f, "opening");
    if (!headline) throw new Error("Add a headline for the report.");
    if (!opening) throw new Error("Write the opening of the report.");
    return headline.toUpperCase() + "\n" +
      "By " + field(f, "reporter") + "\n" +
      field(f, "place") + ", " + field(f, "date") + ": " + opening + "\n\n" +
      field(f, "details") + "\n\n" +
      field(f, "conclusion");
  }
  formatReport.format = formatReport;

  /* ================= 10. Paragraph Reorder Worksheet ================= */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function makeReorderWorksheet(text, seed) {
    needText(text, "a paragraph");
    var sentences = splitSentences(text);
    if (sentences.length < 3) throw new Error("The paragraph needs at least 3 sentences to make a reorder worksheet.");
    var rng = mulberry32(seed == null ? 42 : Number(seed) || 0);
    var order = sentences.map(function (_, i) { return i; });
    for (var i = order.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
    var isOriginal = order.every(function (v, idx) { return v === idx; });
    if (isOriginal && order.length >= 2) order.push(order.shift());
    var jumbled = order.map(function (idx) { return sentences[idx]; });
    var positionOf = [];
    order.forEach(function (origIdx, jumbledPos) { positionOf[origIdx] = jumbledPos + 1; });
    var worksheet = "Arrange these sentences in the correct order:\n" +
      jumbled.map(function (s, i) { return (i + 1) + ". " + s; }).join("\n");
    var answerKey = "Correct order (worksheet numbers): " +
      sentences.map(function (_, i) { return positionOf[i]; }).join(", ");
    return { sentences: sentences, jumbled: jumbled, worksheet: worksheet, answerKey: answerKey };
  }
  makeReorderWorksheet.make = makeReorderWorksheet;

  /* ---------- render helpers (same pattern as tools-b8-units.js) ---------- */
  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(p[1]) + "</strong><span>" + TK.esc(p[0]) + "</span></div>";
    }).join("") + "</div>";
  }
  function errHtml(e) { return '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
  function textBlock(str) {
    return '<div class="tool-text">' + TK.esc(str).replace(/\n/g, "<br>") + "</div>";
  }
  function bind(wrap, update) {
    wrap.querySelectorAll("input,select,textarea").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }
  function txt(wrap, cls) { return wrap.querySelector("." + cls).value; }
  function fld(label, cls, value, area) {
    if (area) return '<label class="fld"><span>' + label + '</span><textarea class="' + cls + '" rows="4">' + TK.esc(value) + "</textarea></label>";
    return '<label class="fld"><span>' + label + '</span><input type="text" class="' + cls + '" value="' + TK.esc(value) + '"></label>';
  }

  /* ================= 1. Paragraph Length Analyser ================= */
  TK.register("paragraph-length-analyser", function (root) {
    var wrap = TK.el("<div>" +
      fld("Your text (leave a blank line between paragraphs)", "f-text", "One two three. Four five.\n\nSix seven eight nine.", true) +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = analyseParagraphs(txt(wrap, "f-text"));
        var rows = r.paragraphs.map(function (p, i) {
          return "<p>Paragraph " + (i + 1) + ": " + p.words + " words · " + p.sentences + " sentence" + (p.sentences === 1 ? "" : "s") + " · " + p.chars + " characters</p>";
        }).join("");
        out.innerHTML = statGrid([["Paragraphs", r.count], ["Total words", r.totalWords], ["Average words per paragraph", r.avgWords], ["Longest paragraph", "Paragraph " + r.longest], ["Shortest paragraph", "Paragraph " + r.shortest]]) + rows;
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, analyseParagraphs);

  /* ================= 2. Passive Voice Detector ================= */
  TK.register("passive-voice-detector", function (root) {
    var wrap = TK.el("<div>" +
      fld("Your text", "f-text", "The report was written by the team. The team wrote the report. Mistakes were made.", true) +
      '<p class="note">How it works: this is a heuristic, not full grammar parsing. It flags a form of "be" (am, is, are, was, were, be, been, being) followed by an optional word ending in -ly and then a past participle — a word ending in -ed or a common irregular participle like written, made or taken. Progressive passives ("is being built") are caught too, and be + adjective sentences ("she was happy") are not flagged. It covers the common passive patterns; check each flagged sentence yourself before rewriting it.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = detectPassive(txt(wrap, "f-text"));
        var rows = r.sentences.map(function (s, i) {
          return "<p>" + (i + 1) + ". " + TK.esc(s.text) + " — <strong>" + (s.passive ? "Looks passive (" + TK.esc(s.match) + ")" : "Active") + "</strong></p>";
        }).join("");
        out.innerHTML = statGrid([["Sentences", r.total], ["Flagged passive", r.passiveCount], ["Passive share", r.percent + "%"]]) + rows;
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, detectPassive);

  /* ================= 3. Sentence Length Checker ================= */
  TK.register("sentence-length-checker", function (root) {
    var wrap = TK.el("<div>" +
      fld("Your text", "f-text", "Short one. This sentence is deliberately made much longer than the limit.", true) +
      '<label class="fld"><span>Word limit per sentence</span><input type="number" class="f-limit" value="9" step="1" min="1"></label>' +
      '<p class="note">Sentences longer than your limit are flagged so you can split them. Shorter sentences are usually easier to read; the default limit in the logic is 20 words.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var raw = txt(wrap, "f-limit");
        var r = checkSentenceLength(txt(wrap, "f-text"), raw === "" ? null : Number(raw));
        var rows = r.sentences.map(function (s, i) {
          return "<p>" + (i + 1) + ". " + TK.esc(s.text) + " — " + s.words + " words" + (s.over ? " — <strong>over the limit</strong>" : "") + "</p>";
        }).join("");
        out.innerHTML = statGrid([["Sentences", r.total], ["Over the limit", r.overCount], ["Average words", r.avgWords], ["Longest sentence", r.longest + " words"]]) + rows;
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, checkSentenceLength);

  /* ================= 4. Transition Words Highlighter ================= */
  TK.register("transition-words-highlighter", function (root) {
    var wrap = TK.el("<div>" +
      fld("Your text", "f-text", "First, mix the flour. However, do not overmix. Therefore, bake it now.", true) +
      '<p class="note">Six types are counted: addition, contrast, cause, example, sequence and conclusion. The words "but" and "so" are deliberately NOT in the lists — they are too common as ordinary words, so counting them would not tell you much about your writing.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = findTransitions(txt(wrap, "f-text"));
        out.innerHTML = statGrid([["Transition words found", r.total], ["Addition", r.counts.addition], ["Contrast", r.counts.contrast], ["Cause", r.counts.cause], ["Example", r.counts.example], ["Sequence", r.counts.sequence], ["Conclusion", r.counts.conclusion]]) +
          "<p><strong>Your text, highlighted</strong></p>" + textBlock(r.highlighted);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, findTransitions);

  /* ================= 5. Essay Structure Checker ================= */
  TK.register("essay-structure-checker", function (root) {
    var sample = "School uniforms should be compulsory. This essay will discuss the reasons.\n\nFirstly, uniforms save money for families.\n\nSecondly, uniforms make students feel equal.\n\nIn conclusion, uniforms are a good idea for every school.";
    var wrap = TK.el("<div>" +
      fld("Your essay draft (leave a blank line between paragraphs)", "f-text", sample, true) +
      '<p class="note">Rules used: a thesis counts when the FIRST paragraph contains a phrase like "this essay", "this paper", "I believe", "in my opinion", "will discuss", "will examine" or "argues that". A conclusion counts when the LAST paragraph (with at least 2 paragraphs) contains "in conclusion", "to sum up", "in summary" or "overall". Paragraphs between the first and last count as body paragraphs.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = checkEssay(txt(wrap, "f-text"));
        var rows = r.checks.map(function (c) {
          return "<p>" + (c.ok ? "✓" : "✗") + " " + TK.esc(c.label) + "</p>";
        }).join("");
        out.innerHTML = statGrid([["Score", r.score + " of " + r.checks.length], ["Paragraphs", r.paragraphs], ["Words", r.words], ["Body paragraphs", r.bodyParagraphs]]) + rows +
          "<p><strong>Thesis sentence detected:</strong> " + (r.thesisSentence ? "\u201C" + TK.esc(r.thesisSentence) + "\u201D" : "none found — add one clear sentence in the first paragraph that states your position (for example, \u201CThis essay will discuss\u2026\u201D or \u201CI believe\u2026\u201D).") + "</p>";
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, checkEssay);

  /* ================= 6. Formal Letter Formatter ================= */
  TK.register("formal-letter-formatter", function (root) {
    var wrap = TK.el("<div>" +
      fld("Your address (sender)", "f-sender", "12, MG Road, Bengaluru", true) +
      fld("Date", "f-date", "8 December 2026") +
      fld("Receiver's address (after “To,”)", "f-receiver", "The Principal\nABC School, Bengaluru", true) +
      fld("Subject", "f-subject", "Application for Leave") +
      fld("Salutation (blank = Respected Sir/Madam,)", "f-salutation", "") +
      fld("Body of the letter", "f-body", "I request two days of leave.", true) +
      fld("Closing (blank = Yours faithfully)", "f-closing", "") +
      fld("Your name", "f-name", "Asha Rao") +
      '<p class="note">Block format used in Indian schools and offices: your address, the date, "To," and the receiver\'s address, the subject line, the salutation, the body, then the closing and your name.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var letter = formatFormalLetter({
          senderAddress: txt(wrap, "f-sender"), date: txt(wrap, "f-date"),
          receiverAddress: txt(wrap, "f-receiver"), subject: txt(wrap, "f-subject"),
          salutation: txt(wrap, "f-salutation"), body: txt(wrap, "f-body"),
          closing: txt(wrap, "f-closing"), name: txt(wrap, "f-name")
        });
        out.innerHTML = textBlock(letter);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, formatFormalLetter);

  /* ================= 7. Informal Letter Formatter ================= */
  TK.register("informal-letter-formatter", function (root) {
    var wrap = TK.el("<div>" +
      fld("Your address (sender)", "f-sender", "5, Lake View, Kochi", true) +
      fld("Date", "f-date", "8 December 2026") +
      fld("Greeting (blank = Dear Friend,)", "f-greeting", "Dear Ravi,") +
      fld("Body of the letter", "f-body", "How are you? I miss our evening walks.", true) +
      fld("Closing (blank = Your loving friend)", "f-closing", "") +
      fld("Your name", "f-name", "Meera") +
      '<p class="note">The friendly layout taught in school: your address and the date at the top, a warm greeting, your message, and a relaxed sign-off. There is no subject line in an informal letter.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var letter = formatInformalLetter({
          senderAddress: txt(wrap, "f-sender"), date: txt(wrap, "f-date"),
          greeting: txt(wrap, "f-greeting"), body: txt(wrap, "f-body"),
          closing: txt(wrap, "f-closing"), name: txt(wrap, "f-name")
        });
        out.innerHTML = textBlock(letter);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, formatInformalLetter);

  /* ================= 8. Notice Writing Template Maker ================= */
  TK.register("notice-writing-template-maker", function (root) {
    var wrap = TK.el("<div>" +
      fld("Organisation or school name", "f-org", "ABC Public School") +
      fld("Date", "f-date", "8 December 2026") +
      fld("Heading", "f-heading", "Inter-School Quiz Competition") +
      fld("Details (body)", "f-body", "A quiz competition will be held on 20 December.", true) +
      fld("Name of the person issuing the notice", "f-name", "Asha Rao") +
      fld("Designation (optional)", "f-designation", "Head Girl") +
      '<p class="note">Standard notice format: organisation name in capitals, the word NOTICE, the date, the heading in capitals, the details, and the name and designation of the person issuing it.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var notice = formatNotice({
          organisation: txt(wrap, "f-org"), date: txt(wrap, "f-date"),
          heading: txt(wrap, "f-heading"), body: txt(wrap, "f-body"),
          name: txt(wrap, "f-name"), designation: txt(wrap, "f-designation")
        });
        out.innerHTML = textBlock(notice);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, formatNotice);

  /* ================= 9. Report Writing Template Maker ================= */
  TK.register("report-writing-template-maker", function (root) {
    var wrap = TK.el("<div>" +
      fld("Headline", "f-headline", "City Library Gets a New Reading Hall") +
      fld("Reporter (byline)", "f-reporter", "Kiran Das") +
      fld("Place", "f-place", "Pune") +
      fld("Date", "f-date", "8 December 2026") +
      fld("Opening (first line, after the place and date)", "f-opening", "The city library opened its new reading hall on Monday.", true) +
      fld("Details", "f-details", "The hall seats 200 readers.", true) +
      fld("Conclusion", "f-conclusion", "Students welcomed the move.", true) +
      '<p class="note">Newspaper report order: headline in capitals, the byline, then the place and date line leading into the opening, followed by the details and the conclusion.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var report = formatReport({
          headline: txt(wrap, "f-headline"), reporter: txt(wrap, "f-reporter"),
          place: txt(wrap, "f-place"), date: txt(wrap, "f-date"),
          opening: txt(wrap, "f-opening"), details: txt(wrap, "f-details"),
          conclusion: txt(wrap, "f-conclusion")
        });
        out.innerHTML = textBlock(report);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, formatReport);

  /* ================= 10. Paragraph Reorder Worksheet ================= */
  TK.register("paragraph-reorder-worksheet", function (root) {
    var wrap = TK.el("<div>" +
      fld("Paragraph (at least 3 sentences)", "f-text", "Ram woke up early. He packed his school bag. He ate a quick breakfast. He caught the bus to school.", true) +
      '<label class="fld"><span>Shuffle seed (same seed = same worksheet)</span><input type="number" class="f-seed" value="7" step="1"></label>' +
      '<p class="note">The sentences are shuffled for the student. The correct order is shown separately below as the answer key — it is never printed on the worksheet itself.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var raw = txt(wrap, "f-seed");
        var r = makeReorderWorksheet(txt(wrap, "f-text"), raw === "" ? null : Number(raw));
        out.innerHTML = "<p><strong>Worksheet</strong></p>" + textBlock(r.worksheet) +
          "<p><strong>Answer key — for the teacher or parent</strong></p>" + textBlock(r.answerKey);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, makeReorderWorksheet);
})();
