// ToolKaro Batch 6 — Reading & comprehension tools.
// All logic is pure and client-side, exposed as `logic` for smoke tests.
// Word / sentence counting follows the same conventions as F.stats in
// tools-text.js: words = runs of non-space characters (\S+), sentences =
// runs ending in . ! or ?. Original code and copy throughout.
(function () {
  "use strict";

  /* ── shared helpers ─────────────────────────────────────────── */
  function countWords(t) { return ((String(t || "").match(/\S+/g)) || []).length; }
  function countSentences(t) { return ((String(t || "").match(/[^.!?]+[.!?]+/g)) || []).length; }
  // Word tokens for vocabulary-style tools: letters (with inner apostrophes),
  // lower-cased, surrounding punctuation stripped.
  function tokens(t) {
    return (String(t || "").toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || []);
  }

  // Small built-in list of very common English words (~80), used by the
  // vocabulary builder ("hide common words") and the worksheet key words.
  var STOPWORDS = ("a about after all also an and any are as at be because been before but by can could did do does down each for from had has have he her here his how i if in into is it its just like me more most my no not now of off on once only or other our out over own same she should so some such than that the their them then there these they this those through to too under up very was we were what when where which while who will with would you your").split(" ");
  var STOPSET = {};
  STOPWORDS.forEach(function (w) { STOPSET[w] = 1; });

  var SAMPLE = "Good reading is a quiet kind of travel. You sit in one place, yet your mind visits farms, factories, oceans and ideas you may never see in person. A careful reader slows down at the hard parts, asks questions, and checks that the words on the page match the picture in the mind. When a sentence feels muddy, reading it aloud often clears it. Over weeks and months, this simple habit builds a stronger memory, a wider vocabulary, and the confidence to tackle longer books. Start with ten honest minutes a day, keep a pencil nearby for notes, and let each page lead you patiently to the next one.";

  function fmtTime(totalSeconds) {
    var s = Math.max(0, Math.round(totalSeconds));
    var m = Math.floor(s / 60), r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }
  function statGrid(pairs) {
    return pairs.map(function (p) { return '<div class="stat"><strong>' + TK.esc(p[1]) + "</strong><span>" + TK.esc(p[0]) + "</span></div>"; }).join("");
  }

  /* ── 1. Reading speed tester ────────────────────────────────── */
  // wpm(words, seconds) -> {wpm: rounded, label}
  function wpm(words, seconds) {
    if (!words || !seconds || seconds <= 0) return { wpm: 0, label: "steady" };
    var v = Math.round(words / (seconds / 60));
    var label = v < 150 ? "steady" : v <= 250 ? "typical" : v <= 400 ? "fast" : "skimming — check understanding";
    return { wpm: v, label: label };
  }

  TK.register("reading-speed-tester", function (root) {
    var wrap = TK.el(
      '<div><p class="note">Read the passage below at your normal pace — no rushing. Press Start when you begin and Stop the moment you finish. You can also paste your own text; the timer counts its words instead.</p>' +
      '<label class="fld"><span>Passage (<span class="wc">0</span> words)</span><textarea class="passage" rows="9"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary start">Start reading</button>' +
      '<button type="button" class="btn stop" disabled>Stop — I finished</button>' +
      '<span class="note timer">Not started yet.</span></div>' +
      '<div class="stat-grid result"></div></div>'
    );
    root.appendChild(wrap);
    var passage = wrap.querySelector(".passage"), wc = wrap.querySelector(".wc"),
      startBtn = wrap.querySelector(".start"), stopBtn = wrap.querySelector(".stop"),
      timer = wrap.querySelector(".timer"), result = wrap.querySelector(".result"), tick = null, t0 = 0;
    passage.value = SAMPLE;
    function refreshCount() { wc.textContent = countWords(passage.value); }
    passage.addEventListener("input", refreshCount); refreshCount();
    startBtn.addEventListener("click", function () {
      if (!countWords(passage.value)) { timer.textContent = "⚠ Add some text first, then press Start."; return; }
      t0 = Date.now(); startBtn.disabled = true; stopBtn.disabled = false; result.innerHTML = "";
      tick = setInterval(function () { timer.textContent = "Reading… " + fmtTime((Date.now() - t0) / 1000) + " elapsed."; }, 250);
      timer.textContent = "Reading… take your time.";
    });
    stopBtn.addEventListener("click", function () {
      clearInterval(tick); startBtn.disabled = false; stopBtn.disabled = true;
      var secs = (Date.now() - t0) / 1000, words = countWords(passage.value), r = wpm(words, secs);
      timer.textContent = "Finished in " + fmtTime(secs) + ".";
      result.innerHTML = statGrid([["Words read", words], ["Time", fmtTime(secs)], ["Your speed", r.wpm + " wpm"], ["Pace", r.label]]);
    });
  }, wpm);

  /* ── 2. Reading time estimator ──────────────────────────────── */
  // readingTime(text, wpm) -> {words, seconds}; seconds = ceil(words/wpm*60)
  function readingTime(text, speed) {
    var words = countWords(text), w = speed > 0 ? speed : 200;
    return { words: words, seconds: words === 0 ? 0 : Math.ceil(words / w * 60) };
  }

  TK.register("reading-time-estimator", function (root) {
    var wrap = TK.el(
      '<div><label class="fld"><span>Your text</span><textarea class="txt" rows="9"></textarea></label>' +
      '<div class="btn-row"><label class="fld inline"><span>Reading speed: <strong class="spd-val">200</strong> wpm</span>' +
      '<input type="range" class="spd" min="80" max="600" step="10" value="200"></label>' +
      '<label class="chk"><input type="checkbox" class="speak"> Also show speaking time (130 wpm)</label></div>' +
      '<div class="stat-grid result"></div>' +
      '<p class="muted">Most adults read silently at about 200 words a minute and speak aloud at about 130. Drag the slider to match your own pace.</p></div>'
    );
    root.appendChild(wrap);
    var txt = wrap.querySelector(".txt"), spd = wrap.querySelector(".spd"), spdVal = wrap.querySelector(".spd-val"),
      speak = wrap.querySelector(".speak"), result = wrap.querySelector(".result");
    txt.value = SAMPLE;
    function update() {
      spdVal.textContent = spd.value;
      var r = readingTime(txt.value, parseInt(spd.value, 10));
      var pairs = [["Words", r.words], ["Reading time", fmtTime(r.seconds)]];
      if (speak.checked) pairs.push(["Speaking time", fmtTime(readingTime(txt.value, 130).seconds)]);
      result.innerHTML = statGrid(pairs);
    }
    [txt, spd, speak].forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }, readingTime);

  /* ── 3. Text difficulty scorer ──────────────────────────────── */
  // Syllable heuristic (an estimate, not a dictionary): count groups of
  // vowels (a e i o u y) in the word, subtract 1 for a silent trailing "e",
  // and never go below 1 syllable per word.
  function countSyllables(word) {
    var w = String(word || "").toLowerCase().replace(/[^a-z]/g, "");
    if (!w) return 0;
    var groups = (w.match(/[aeiouy]+/g) || []).length;
    if (/e$/.test(w) && groups > 1) groups -= 1; // silent trailing e
    return Math.max(1, groups);
  }
  // The label is derived from the CLAMPED grade (audit fix): a raw
  // grade of -1.4 is a pre-school reader (~age 5), not "about age 11".
  // US grade g corresponds roughly to age g + 5.
  function difficultyLabel(re, grade) {
    var g = Math.max(0, grade || 0);
    if (g <= 0.5) return "Very easy — about age 5–6";
    if (g <= 2) return "Very easy — about age " + Math.round(g + 5);
    if (g <= 4) return "Easy — about age " + Math.round(g + 5);
    if (g <= 6) return "Fairly easy — about age " + Math.round(g + 5);
    if (g <= 9) return "Standard — about age " + Math.round(g + 5);
    if (g <= 12) return "Fairly difficult — about age " + Math.round(g + 5);
    if (g <= 16) return "Difficult — college level";
    return "Very difficult — university graduate level";
  }
  // difficulty(text) -> {words, sentences, syllables, readingEase, grade, label}
  // Flesch Reading Ease = 206.835 − 1.015×(words/sentences) − 84.6×(syllables/words)
  // Flesch–Kincaid Grade = 0.39×(words/sentences) + 11.8×(syllables/words) − 15.59
  function difficulty(text) {
    var words = countWords(text);
    var rawWords = String(text || "").match(/\S+/g) || [];
    var syllables = 0;
    rawWords.forEach(function (w) { syllables += countSyllables(w); });
    var sentences = countSentences(text);
    if (words === 0) return { words: 0, sentences: 0, syllables: 0, readingEase: 0, grade: 0, readingEaseDisplay: 0, gradeDisplay: 0, label: difficultyLabel(0, 0) };
    if (sentences === 0) sentences = 1; // one unterminated chunk still reads as a sentence
    var re = 206.835 - 1.015 * (words / sentences) - 84.6 * (syllables / words);
    var fk = 0.39 * (words / sentences) + 11.8 * (syllables / words) - 15.59;
    // Raw formula values are kept for transparency, but everything a
    // student is SHOWN is clamped: Reading Ease to 0–100, grade at 0.
    var reClamped = Math.min(100, Math.max(0, re));
    var fkClamped = Math.max(0, fk);
    return {
      words: words, sentences: sentences, syllables: syllables,
      readingEase: parseFloat(re.toFixed(1)), grade: parseFloat(fk.toFixed(1)),
      readingEaseDisplay: parseFloat(reClamped.toFixed(1)), gradeDisplay: parseFloat(fkClamped.toFixed(1)),
      label: difficultyLabel(reClamped, fkClamped)
    };
  }

  TK.register("text-difficulty-scorer", function (root) {
    var wrap = TK.el(
      '<div><label class="fld"><span>Your text</span><textarea class="txt" rows="9"></textarea></label>' +
      '<div class="stat-grid result"></div>' +
      '<p class="note verdict"></p>' +
      '<p class="muted">Scores use the standard Flesch formulas. Syllables are estimated by counting vowel groups and dropping a silent final “e” — close enough for everyday writing, not a dictionary lookup.</p></div>'
    );
    root.appendChild(wrap);
    var txt = wrap.querySelector(".txt"), result = wrap.querySelector(".result"), verdict = wrap.querySelector(".verdict");
    txt.value = "Reading opens doors that stay closed to those who never try. A short passage read each morning can teach a new word, a fresh idea, or a better way to solve an old problem. The habit costs little, yet it pays back for a lifetime.";
    function update() {
      var d = difficulty(txt.value);
      result.innerHTML = statGrid([["Words", d.words], ["Sentences", d.sentences], ["Syllables", d.syllables], ["Reading Ease", d.readingEaseDisplay], ["Grade level", d.gradeDisplay]]);
      verdict.textContent = d.words ? "Plain verdict: " + d.label + ". Higher Reading Ease (out of 100) means easier text; the grade is the US school grade that usually handles it." : "Paste some text to see its scores.";
    }
    txt.addEventListener("input", update); update();
  }, difficulty);

  /* ── 4. Vocabulary list builder ─────────────────────────────── */
  // vocab(text, {minLen, hideCommon}) -> [{word, count}] sorted A–Z
  function vocab(text, opts) {
    opts = opts || {};
    var minLen = opts.minLen || 0, counts = {};
    tokens(text).forEach(function (w) {
      if (w.length < minLen) return;
      if (opts.hideCommon && STOPSET[w]) return;
      counts[w] = (counts[w] || 0) + 1;
    });
    return Object.keys(counts).sort().map(function (w) { return { word: w, count: counts[w] }; });
  }

  TK.register("vocabulary-list-builder", function (root) {
    var wrap = TK.el(
      '<div><label class="fld"><span>Your text</span><textarea class="txt" rows="8"></textarea></label>' +
      '<div class="btn-row"><label class="fld inline"><span>Minimum word length</span><input type="number" class="minlen" value="1" min="1" max="20"></label>' +
      '<label class="chk"><input type="checkbox" class="hidecommon" checked> Hide common words</label>' +
      '<button type="button" class="btn primary build">Build list</button>' +
      '<button type="button" class="btn ghost dl">Download list</button></div>' +
      '<p class="note summary"></p><div class="vocab-out"></div></div>'
    );
    root.appendChild(wrap);
    var txt = wrap.querySelector(".txt"), out = wrap.querySelector(".vocab-out"), summary = wrap.querySelector(".summary"), last = [];
    txt.value = SAMPLE;
    function build() {
      last = vocab(txt.value, { minLen: parseInt(wrap.querySelector(".minlen").value, 10) || 1, hideCommon: wrap.querySelector(".hidecommon").checked });
      summary.textContent = last.length ? last.length + " different words found. Learn the frequent ones first — they do the most work." : "No words matched. Try a lower minimum length or untick “Hide common words”.";
      out.innerHTML = last.length ? '<div class="stat-grid">' + last.map(function (e) { return '<div class="stat"><strong>' + TK.esc(e.word) + "</strong><span>× " + e.count + "</span></div>"; }).join("") + "</div>" : "";
    }
    wrap.querySelector(".build").addEventListener("click", build);
    wrap.querySelector(".dl").addEventListener("click", function () {
      if (last.length) TK.downloadText(last.map(function (e) { return e.word + "\t" + e.count; }).join("\n"), "vocabulary-list.txt");
    });
    build();
  }, vocab);

  /* ── 5. Unknown words highlighter ───────────────────────────── */
  function normaliseKnown(known) {
    var set = {};
    (known || []).forEach(function (item) {
      String(item).split(/[\s,;]+/).forEach(function (w) {
        var k = w.toLowerCase().replace(/^[^a-z']+|[^a-z']+$/g, "");
        if (k) set[k] = 1;
      });
    });
    return set;
  }
  // unknownWords(text, known[]) -> {total, unknownCount, unknownUnique:[...]}
  function unknownWords(text, known) {
    var set = normaliseKnown(known), toks = tokens(text), unknown = {}, n = 0;
    toks.forEach(function (w) { if (!set[w]) { n++; unknown[w] = 1; } });
    return { total: toks.length, unknownCount: n, unknownUnique: Object.keys(unknown).sort() };
  }

  TK.register("unknown-words-highlighter", function (root) {
    var wrap = TK.el(
      '<div><label class="fld"><span>Passage</span><textarea class="txt" rows="7"></textarea></label>' +
      '<label class="fld"><span>Words you already know (one per line, or separated by commas)</span><textarea class="known" rows="4"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Highlight unknown words</button></div>' +
      '<p class="note summary"></p><div class="highlighted" style="line-height:1.9"></div></div>'
    );
    root.appendChild(wrap);
    var txt = wrap.querySelector(".txt"), knownEl = wrap.querySelector(".known"),
      summary = wrap.querySelector(".summary"), out = wrap.querySelector(".highlighted");
    txt.value = SAMPLE;
    knownEl.value = "good, reading, is, a, of, you, sit, in, one, place, mind, and, the, to, your, with, for, on, it";
    wrap.querySelector(".go").addEventListener("click", function () {
      if (!txt.value.trim()) { summary.textContent = "⚠ Paste a passage first."; out.innerHTML = ""; return; }
      var set = normaliseKnown(knownEl.value.split(/[\n,]+/));
      var r = unknownWords(txt.value, knownEl.value.split(/[\n,]+/));
      var knownPct = r.total ? Math.round((r.total - r.unknownCount) / r.total * 100) : 0;
      summary.textContent = "You know " + knownPct + "% of this passage (" + (r.total - r.unknownCount) + " of " + r.total + " words). " +
        r.unknownUnique.length + " different words are new: " + (r.unknownUnique.slice(0, 20).join(", ") || "none") + (r.unknownUnique.length > 20 ? "…" : "") + ". Around 95% known is a comfortable level for easy reading.";
      out.innerHTML = TK.esc(txt.value).split(/([A-Za-z]+(?:'[A-Za-z]+)?)/g).map(function (part) {
        return /^[A-Za-z]/.test(part) && !set[part.toLowerCase()] ? '<mark class="hl-unknown">' + part + "</mark>" : part;
      }).join("").replace(/\n/g, "<br>");
    });
  }, unknownWords);

  /* ── 6. Paragraph summariser worksheet ──────────────────────── */
  function firstSentence(p) {
    var m = String(p || "").match(/[^.!?]+[.!?]+/);
    return (m ? m[0] : String(p || "")).trim();
  }
  // summariserWorksheet(text) -> {paragraphs, topicSentences, keyWords:[{word,count} x5]}
  function summariserWorksheet(text) {
    var paras = String(text || "").split(/\n\s*\n/).filter(function (p) { return p.trim(); });
    var counts = {};
    tokens(text).forEach(function (w) { if (!STOPSET[w] && w.length > 2) counts[w] = (counts[w] || 0) + 1; });
    var keyWords = Object.keys(counts).map(function (w) { return { word: w, count: counts[w] }; })
      .sort(function (a, b) { return b.count - a.count || (a.word < b.word ? -1 : 1); }).slice(0, 5);
    return { paragraphs: paras.length, topicSentences: paras.map(firstSentence), keyWords: keyWords };
  }

  TK.register("paragraph-summariser-worksheet", function (root) {
    var wrap = TK.el(
      '<div><p class="note">This is a guided worksheet, not an automatic summary — real summarising is the skill being practised. It picks out each paragraph’s first sentence and the most-used key words, then leaves the thinking to you.</p>' +
      '<label class="fld"><span>Your text</span><textarea class="txt" rows="9"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Make my worksheet</button>' +
      '<button type="button" class="btn ghost dl">Download worksheet</button></div>' +
      '<label class="fld"><span>Your worksheet</span><textarea class="out" rows="14" readonly placeholder="Your worksheet will appear here"></textarea></label></div>'
    );
    root.appendChild(wrap);
    var txt = wrap.querySelector(".txt"), out = wrap.querySelector(".out");
    txt.value = SAMPLE + "\n\nNotes matter as much as reading itself. A two-line note written in your own words forces you to decide what the paragraph really said. If you cannot write that note, the honest answer is to read the paragraph once more, more slowly.";
    function buildText() {
      var r = summariserWorksheet(txt.value);
      if (!r.paragraphs) return "";
      var lines = ["PARAGRAPH SUMMARISER WORKSHEET", "", "Likely key words: " + (r.keyWords.map(function (k) { return k.word + " (×" + k.count + ")"; }).join(", ") || "—"), ""];
      r.topicSentences.forEach(function (s, i) {
        lines.push("Paragraph " + (i + 1));
        lines.push("Topic sentence candidate: " + s);
        lines.push("In one sentence, this paragraph says: ________________________________________");
        lines.push("One detail that supports it: ________________________________________");
        lines.push("");
      });
      lines.push("Now close the text and write the whole piece in three sentences of your own.");
      return lines.join("\n");
    }
    wrap.querySelector(".go").addEventListener("click", function () {
      out.value = buildText() || "";
      if (!out.value) TK.toast("Paste some text first");
    });
    wrap.querySelector(".dl").addEventListener("click", function () { if (out.value) TK.downloadText(out.value, "summariser-worksheet.txt"); });
  }, summariserWorksheet);

  /* ── 7. SQ3R reading worksheet ──────────────────────────────── */
  // sq3r(title, headings[]) -> text containing Survey, Question, Read, Recite, Review
  function sq3r(title, headings) {
    var hs = (headings || []).map(function (h) { return String(h).trim(); }).filter(Boolean);
    var lines = ["SQ3R READING WORKSHEET", "Chapter: " + (String(title || "").trim() || "Untitled"), ""];
    lines.push("1. Survey — skim these headings first and note what the chapter seems to cover:");
    hs.forEach(function (h) { lines.push("  • " + h); });
    if (!hs.length) lines.push("  • (add your chapter headings)");
    lines.push("");
    lines.push("2. Question — turn each heading into a question to answer while you read:");
    hs.forEach(function (h) { lines.push("  • What is " + h.replace(/[?.!]+$/, "") + "?"); });
    if (!hs.length) lines.push("  • What is this chapter mainly about?");
    lines.push("");
    lines.push("3. Read — read one section at a time, hunting for the answer to its question:");
    hs.forEach(function (h) { lines.push("  • " + h + ": ________________________________________"); });
    if (!hs.length) lines.push("  • Notes: ________________________________________");
    lines.push("");
    lines.push("4. Recite — close the book and say each answer aloud in your own words:");
    hs.forEach(function (h) { lines.push("  • " + h + " — I can explain this without looking: ☐ yes  ☐ not yet"); });
    if (!hs.length) lines.push("  • I can explain this chapter without looking: ☐ yes  ☐ not yet");
    lines.push("");
    lines.push("5. Review — the next day, re-read your questions and answers, then again after a week:");
    lines.push("  • Reviewed next day: ☐    Reviewed after a week: ☐");
    lines.push("  • Still unclear: ________________________________________");
    return lines.join("\n");
  }

  TK.register("sq3r-reading-worksheet", function (root) {
    var wrap = TK.el(
      '<div><p class="muted">SQ3R is a classic study method: Survey, Question, Read, Recite, Review. Add your chapter’s headings and this builds the whole worksheet for you.</p>' +
      '<label class="fld"><span>Chapter title</span><input type="text" class="title"></label>' +
      '<label class="fld"><span>Headings (one per line)</span><textarea class="heads" rows="5"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Build worksheet</button>' +
      '<button type="button" class="btn ghost dl">Download worksheet</button></div>' +
      '<label class="fld"><span>Your worksheet</span><textarea class="out" rows="16" readonly placeholder="Your SQ3R worksheet will appear here"></textarea></label></div>'
    );
    root.appendChild(wrap);
    var title = wrap.querySelector(".title"), heads = wrap.querySelector(".heads"), out = wrap.querySelector(".out");
    title.value = "How Plants Make Food";
    heads.value = "What is photosynthesis?\nThe parts of a leaf\nSunlight, water and air\nWhy forests matter";
    function build() { out.value = sq3r(title.value, heads.value.split("\n")); }
    wrap.querySelector(".go").addEventListener("click", build);
    wrap.querySelector(".dl").addEventListener("click", function () { if (out.value) TK.downloadText(out.value, "sq3r-worksheet.txt"); });
    build();
  }, sq3r);

  /* ── 8. Book reading progress tracker ───────────────────────── */
  function parseDay(iso) {
    var t = Date.parse(String(iso || "") + "T00:00:00Z");
    return isNaN(t) ? null : t;
  }
  function toISO(ms) { return new Date(ms).toISOString().slice(0, 10); }
  var DAY = 86400000;
  // bookProgress({totalPages, currentPage, startISO, targetISO, todayISO})
  //   -> {pct, pagesLeft, perDayNeeded, projectedFinishISO|null}
  function bookProgress(o) {
    o = o || {};
    var total = Math.max(0, Number(o.totalPages) || 0), cur = Math.min(Math.max(0, Number(o.currentPage) || 0), total || Number(o.currentPage) || 0);
    var pct = total ? Math.round(cur / total * 100) : 0;
    var pagesLeft = Math.max(0, total - cur);
    var today = parseDay(o.todayISO) != null ? parseDay(o.todayISO) : Date.now();
    var target = parseDay(o.targetISO), start = parseDay(o.startISO);
    var perDayNeeded = null;
    if (target != null) {
      var daysLeft = Math.round((target - today) / DAY);
      perDayNeeded = pagesLeft === 0 ? 0 : daysLeft > 0 ? Math.ceil(pagesLeft / daysLeft) : pagesLeft;
    }
    var projected = null;
    if (pagesLeft === 0) projected = toISO(today);
    else if (start != null && cur > 0) {
      var daysSince = Math.round((today - start) / DAY);
      if (daysSince > 0) {
        var pace = cur / daysSince; // pages per day so far
        projected = toISO(today + Math.ceil(pagesLeft / pace) * DAY);
      }
    }
    return { pct: pct, pagesLeft: pagesLeft, perDayNeeded: perDayNeeded, projectedFinishISO: projected };
  }

  TK.register("book-reading-progress-tracker", function (root) {
    var todayISO = toISO(Date.now());
    var wrap = TK.el(
      '<div><div class="calc-fields">' +
      '<label class="fld"><span>Book title</span><input type="text" class="b-title"></label>' +
      '<label class="fld"><span>Total pages</span><input type="number" class="b-total" min="1" value="320"></label>' +
      '<label class="fld"><span>Current page</span><input type="number" class="b-cur" min="0" value="96"></label>' +
      '<label class="fld"><span>Start date</span><input type="date" class="b-start"></label>' +
      '<label class="fld"><span>Target finish date</span><input type="date" class="b-target"></label>' +
      '</div><div class="stat-grid result"></div><p class="note msg"></p></div>'
    );
    root.appendChild(wrap);
    var startEl = wrap.querySelector(".b-start"), targetEl = wrap.querySelector(".b-target"),
      result = wrap.querySelector(".result"), msg = wrap.querySelector(".msg");
    wrap.querySelector(".b-title").value = "The Story of My Experiments with Truth";
    startEl.value = todayISO; targetEl.value = toISO(Date.now() + 21 * DAY);
    function update() {
      try {
        var r = bookProgress({
          totalPages: parseFloat(wrap.querySelector(".b-total").value),
          currentPage: parseFloat(wrap.querySelector(".b-cur").value),
          startISO: startEl.value, targetISO: targetEl.value, todayISO: todayISO
        });
        result.innerHTML = statGrid([
          ["Read", r.pct + "%"], ["Pages left", r.pagesLeft],
          ["Pages a day needed", r.perDayNeeded == null ? "—" : r.perDayNeeded],
          ["At your current pace, you finish", r.projectedFinishISO || "—"]
        ]);
        msg.textContent = r.pagesLeft === 0 ? "Finished — well done. Time to pick the next book." :
          r.perDayNeeded == null ? "Add a target finish date to see how many pages a day you need." :
          "That pace is honest and doable: a little every day beats a heroic weekend.";
      } catch (e) { msg.textContent = "⚠ " + e.message; }
    }
    wrap.querySelectorAll("input").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }, bookProgress);
})();
