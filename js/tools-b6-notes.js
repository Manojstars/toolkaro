// Notes & revision material tools (Batch 6) — all logic is pure functions,
// also exposed as `logic` so the smoke tests can verify them without the UI.
(function () {
  "use strict";

  function trim(s) { return String(s == null ? "" : s).trim(); }
  function nonEmptyLines(text) {
    return String(text || "").split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
  }
  function roman(n) {
    var table = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]], out = "";
    while (n > 0) { for (var i = 0; i < table.length; i++) { if (n >= table[i][0]) { out += table[i][1]; n -= table[i][0]; break; } } }
    return out || "I";
  }
  function daysBetween(fromISO, toISO) {
    var a = Date.parse(fromISO), b = Date.parse(toISO);
    if (isNaN(a) || isNaN(b)) return 0;
    return Math.round((b - a) / 86400000);
  }
  // Split "Topic :: fact" (also accepts a tab or a single ":") into parts.
  function splitPair(line) {
    var s = String(line || "");
    var idx = s.indexOf("::");
    if (idx >= 0) return [trim(s.slice(0, idx)), trim(s.slice(idx + 2))];
    idx = s.indexOf("\t");
    if (idx >= 0) return [trim(s.slice(0, idx)), trim(s.slice(idx + 1))];
    idx = s.indexOf(":");
    if (idx >= 0) return [trim(s.slice(0, idx)), trim(s.slice(idx + 1))];
    return [trim(s), ""];
  }

  var F = {
    // Cornell layout as plain text: header, Cues | Notes columns, Summary.
    cornellTemplate: function (topic, dateStr) {
      topic = trim(topic) || "Untitled topic";
      dateStr = trim(dateStr);
      var line = "________________________________________";
      var out = [];
      out.push("CORNELL NOTES");
      out.push("Topic: " + topic + (dateStr ? "    Date: " + dateStr : ""));
      out.push("============================================================");
      out.push("Cues                          | Notes");
      out.push("------------------------------+-----------------------------");
      out.push("Write questions and key words | Write your main notes here.");
      out.push("here after the lesson.        | " + line);
      out.push("                              | " + line);
      out.push("Key word:                     | " + line);
      out.push(line.slice(0, 29) + " | " + line);
      out.push("                              | " + line);
      out.push("Question:                     | " + line);
      out.push("============================================================");
      out.push("Summary");
      out.push("Write 2-3 sentences in your own words: what was this about,");
      out.push("and what is the one thing you must remember?");
      out.push(line + line.slice(0, 20));
      out.push(line + line.slice(0, 20));
      return out.join("\n");
    },

    // Outline rules (deterministic):
    //  - A line ending with ":" is a heading.
    //  - A short line (60 characters or fewer) that does not end with
    //    ".", "!" or "?" is also a heading.
    //  - Every other line is a bullet point under the current heading.
    //  - Bullets before the first heading go under "General".
    // With numbered=true, headings get Roman numerals (I. II. ...) and
    // bullets get letters (A. B. ...) restarting under each heading.
    toOutline: function (text, numbered) {
      var raw = String(text || "").split("\n");
      var sections = [], current = null;
      raw.forEach(function (l) {
        var s = trim(l);
        if (!s) return;
        var isHeading = /:$/.test(s) || (s.length <= 60 && !/[.!?]$/.test(s));
        if (isHeading) {
          current = { head: s.replace(/:$/, ""), items: [] };
          sections.push(current);
        } else {
          if (!current) { current = { head: "General", items: [] }; sections.push(current); }
          current.items.push(s);
        }
      });
      if (!sections.length) return "";
      var out = [];
      sections.forEach(function (sec, si) {
        out.push(numbered ? roman(si + 1) + ". " + sec.head : sec.head);
        sec.items.forEach(function (it, ii) {
          var label = numbered ? "   " + String.fromCharCode(65 + (ii % 26)) + ". " : "   - ";
          out.push(label + it);
        });
      });
      return out.join("\n");
    },

    summaryWorksheet: function (title, n) {
      title = trim(title) || "Untitled chapter";
      n = parseInt(n, 10);
      if (isNaN(n) || n < 1) n = 5;
      n = Math.min(n, 20);
      var line = "______________________________________________";
      var out = [];
      out.push("CHAPTER SUMMARY WORKSHEET");
      out.push("Chapter: " + title);
      out.push("============================================================");
      out.push("KEY IDEAS — answer one prompt from '" + title + "' on each line");
      var PROMPTS = ["What happens / is explained first?", "What is the most important point?", "Which example does the chapter give?", "What surprised you or was new?", "How does the chapter end or conclude?", "What would you tell a friend about it?"];
      for (var i = 1; i <= n; i++) out.push(i + ". " + line + "  (" + PROMPTS[(i - 1) % PROMPTS.length] + ")");
      out.push("");
      out.push("IMPORTANT WORDS — write the word and what it means");
      out.push("1) Word: " + line.slice(0, 22) + " Means: " + line.slice(0, 22));
      out.push("2) Word: " + line.slice(0, 22) + " Means: " + line.slice(0, 22));
      out.push("3) Word: " + line.slice(0, 22) + " Means: " + line.slice(0, 22));
      out.push("");
      out.push("ONE-SENTENCE SUMMARY");
      out.push("This chapter is mainly about " + line + ".");
      out.push("");
      out.push("EXPLAIN IT IN YOUR OWN WORDS");
      out.push(line + line.slice(0, 14));
      out.push(line + line.slice(0, 14));
      out.push(line + line.slice(0, 14));
      out.push("");
      out.push("TEST YOURSELF — try to answer these without looking back");
      out.push("- What is the most important idea in this chapter, and why?");
      out.push("- Which word from this chapter was new to you? Use it in a sentence.");
      out.push("- If you had to teach this chapter to a friend, what example would you give?");
      return out.join("\n");
    },

    // Glossary rules: one entry per line as "Term :: definition".
    // A tab or a single ":" is also accepted as the separator ("::" first,
    // then tab, then ":"). Blank lines are ignored. Any other non-empty
    // line is counted as skipped. Entries are sorted A-Z by term.
    parseGlossary: function (text) {
      var entries = [], skipped = 0;
      String(text || "").split("\n").forEach(function (l) {
        if (!trim(l)) return;
        var parts = splitPair(l);
        if (parts[0] && parts[1]) entries.push({ term: parts[0], def: parts[1] });
        else skipped++;
      });
      entries.sort(function (a, b) { return a.term.toLowerCase().localeCompare(b.term.toLowerCase()); });
      return { entries: entries, skipped: skipped };
    },

    questionBank: function (topic, counts) {
      topic = trim(topic) || "General topic";
      counts = counts || {};
      function num(v) { var x = parseInt(v, 10); return isNaN(x) || x < 0 ? 0 : Math.min(x, 100); }
      var nShort = num(counts.short), nLong = num(counts.long), nMcq = num(counts.mcq);
      // If the teacher pastes their own questions, those ARE the bank —
      // they are printed first, verbatim, before any generated stems.
      var own = (counts.questions || []).map(function (s) { return trim(s); }).filter(Boolean);
      var line = "__________________________________________________";
      var out = [], q = 0;
      out.push("QUESTION BANK — " + topic);
      out.push("Name: " + line.slice(0, 30) + "  Date: ____________");
      out.push("============================================================");
      var SHORT_STEMS = [
        "Define the most important term in " + topic + ", in your own words.",
        "Explain one key idea from " + topic + " with the help of an example.",
        "State any two facts about " + topic + ".",
        "Why is " + topic + " important? Give one clear reason.",
        "Write a short note on " + topic + ".",
        "Give one example from daily life that shows " + topic + " at work.",
        "List, in order, the steps involved in " + topic + ".",
        "What is the difference between the two main parts of " + topic + "?"
      ];
      var LONG_STEMS = [
        "Explain " + topic + " in detail, with one labelled example.",
        "Describe " + topic + ". Support your answer with two examples.",
        "Discuss the main ideas of " + topic + ". Why do they matter?",
        "Write a detailed note on " + topic + ", covering its meaning, its parts and one use.",
        "Explain " + topic + " step by step, as if you were teaching a younger student."
      ];
      var MCQ_STEMS = [
        "Which of the following is correct about " + topic + "?",
        "Which one of these is an example of " + topic + "?",
        "Which statement about " + topic + " is NOT correct?",
        "The best definition of " + topic + " is:"
      ];
      function addSection(title, count, marks, spaceLines, stems) {
        if (!count) return;
        out.push("");
        out.push(title + " (" + marks + " marks each)");
        for (var i = 0; i < count; i++) {
          q++;
          out.push(q + ". " + stems[i % stems.length]);
          if (!stems) { /* unreachable */ }
          if (title.indexOf("MULTIPLE") === 0) {
            out.push("   A. " + line.slice(0, 20) + "   B. " + line.slice(0, 20));
            out.push("   C. " + line.slice(0, 20) + "   D. " + line.slice(0, 20));
          } else {
            for (var s = 0; s < spaceLines; s++) out.push("   " + line);
          }
        }
      }
      if (own.length) {
        out.push("");
        out.push("YOUR QUESTIONS");
        own.forEach(function (text) { q++; out.push(q + ". " + text); out.push("   " + line); out.push("   " + line); });
      }
      addSection("SHORT ANSWER QUESTIONS", nShort, 3, 2, SHORT_STEMS);
      addSection("LONG ANSWER QUESTIONS", nLong, 8, 5, LONG_STEMS);
      addSection("MULTIPLE CHOICE QUESTIONS", nMcq, 1, 0, MCQ_STEMS);
      if (!q) out.push("Add at least one question above to build your bank.");
      return out.join("\n");
    },

    // Blanks out every Nth word, counting from the first word: word N,
    // word 2N, word 3N ... are replaced with (1)____, (2)____ ...
    // Returns the quiz text and the removed words, in order, as the key.
    makeBlanks: function (text, n) {
      n = parseInt(n, 10);
      if (isNaN(n) || n < 2) n = 5;
      var words = String(text || "").split(/\s+/).filter(Boolean);
      var key = [], count = 0;
      var quizWords = words.map(function (w, i) {
        if ((i + 1) % n === 0) { count++; key.push(w); return "(" + count + ")____"; }
        return w;
      });
      return { quiz: quizWords.join(" "), key: key };
    },

    // Blanks out the given words (case-insensitive, first match of each).
    makeBlanksFromList: function (text, list) {
      var words = String(text || "").split(/\s+/).filter(Boolean);
      var wanted = (list || []).map(function (w) { return trim(w).toLowerCase(); }).filter(Boolean);
      var key = [], count = 0;
      var quizWords = words.map(function (w) {
        var clean = w.replace(/[^A-Za-z0-9'-]/g, "").toLowerCase();
        var idx = wanted.indexOf(clean);
        if (idx >= 0) { wanted.splice(idx, 1); count++; key.push(w); return "(" + count + ")____"; }
        return w;
      });
      return { quiz: quizWords.join(" "), key: key };
    },

    // Statement rules: one statement per line. A leading "T " means the
    // statement is true, a leading "F " means it is false. A line with NO
    // marker is an ERROR (audit fix — it used to be silently keyed TRUE,
    // so a teacher pasting plain statements got a key claiming every
    // statement was true). Questions keep the input order.
    tfQuiz: function (lines) {
      var arr = Array.isArray(lines) ? lines : String(lines || "").split("\n");
      var key = [], out = [], q = 0;
      arr.forEach(function (l, idx) {
        var s = trim(l);
        if (!s) return;
        var m = s.match(/^([TF])\s+(.*)$/i);
        if (!m) {
          throw new Error("Line " + (idx + 1) + " has no T/F marker: \"" + s + "\". Start every line with 'T ' (true) or 'F ' (false) so the answer key is the one you intend.");
        }
        var truth = m[1].toUpperCase() === "T";
        s = trim(m[2]);
        if (!s) return;
        q++;
        key.push(truth);
        out.push(q + ". " + s + "   ( True / False )");
      });
      return { quiz: out.join("\n"), key: key };
    },

    // topics: array of "Topic :: fact" strings (or {topic, fact} objects).
    revisionSheet: function (subject, examISO, todayISO, topics) {
      subject = trim(subject) || "Subject";
      var days = daysBetween(trim(todayISO), trim(examISO));
      var line = "______________________________________________";
      var out = [];
      out.push("ONE-PAGE REVISION SHEET — " + subject);
      out.push("Exam date: " + (trim(examISO) || "not set") + "   Days to exam: " + days);
      out.push("============================================================");
      (topics || []).forEach(function (t) {
        var parts = (t && typeof t === "object") ? [trim(t.topic), trim(t.fact)] : splitPair(t);
        if (!parts[0]) return;
        out.push("[ ] " + parts[0] + (parts[1] ? " — " + parts[1] : ""));
      });
      out.push("");
      out.push("KEY FACTS TO SAY OUT LOUD");
      out.push("- " + line);
      out.push("- " + line);
      out.push("- " + line);
      out.push("");
      out.push("LAST-DAY CHECKLIST");
      out.push("[ ] Read this sheet once, slowly");
      out.push("[ ] Cover the facts and test yourself on each topic");
      out.push("[ ] Note the 2 weakest topics and revise those first");
      out.push("[ ] Pack your bag, ID and stationery the night before");
      out.push("[ ] Sleep early — a fresh mind beats one more hour of notes");
      return out.join("\n");
    },

    // Branch lines look like: "Branch name: point one, point two, point three"
    conceptMap: function (central, lines) {
      var branches = [];
      (lines || []).forEach(function (l) {
        var s = trim(l);
        if (!s) return;
        var idx = s.indexOf(":");
        var name = idx >= 0 ? trim(s.slice(0, idx)) : s;
        var rest = idx >= 0 ? s.slice(idx + 1) : "";
        var points = rest.split(",").map(trim).filter(Boolean);
        if (name) branches.push({ name: name, points: points });
      });
      return { tree: { center: trim(central) || "Main idea", branches: branches } };
    },

    // Highlight rules (deterministic regex counts):
    //  - capsTerms: words written in ALL CAPS of 2+ letters, e.g. DNA, CPU.
    //  - definitions: "some words:" patterns — 2-40 letters/spaces ending
    //    with a colon, e.g. "Photosynthesis:".
    //  - examples: the markers "e.g.", "for example" or "for instance".
    highlightPlan: function (text) {
      var t = String(text || "");
      // A "definition" must look like one (audit fix — the old pattern
      // counted ANY words ending in a colon, e.g. "Note:"): a short term
      // (1–4 words, no sentence punctuation) followed by ": " and then
      // actual defining text on the same line.
      var defMatches = t.match(/(?:^|[.!?]\s+)([A-Z][A-Za-z-]+(?:\s+[A-Za-z][A-Za-z-]+){0,3}):\s+\S/g) || [];
      var caps = t.match(/\b[A-Z]{2,}[A-Z0-9]*\b/g) || [];
      var ex = t.match(/(e\.g\.|for example|for instance)/gi) || [];
      return {
        capsTerms: caps.length,
        definitions: defMatches.length,
        examples: ex.length,
        capsList: caps, definitionList: defMatches, exampleList: ex
      };
    }
  };

  // ---------- shared UI helpers ----------
  function outBox(root, label) {
    var wrap = TK.el('<div><label class="fld"><span>' + TK.esc(label || "Result") + '</span><textarea class="ob-out" rows="12" readonly placeholder="Your result will appear here"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn ghost ob-copy">Copy result</button>' +
      '<button type="button" class="btn ghost ob-dl">Download .txt</button><span class="note ob-note"></span></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".ob-out");
    wrap.querySelector(".ob-copy").addEventListener("click", function () {
      if (!out.value) return;
      if (navigator.clipboard) navigator.clipboard.writeText(out.value);
      TK.toast("Copied to clipboard");
    });
    wrap.querySelector(".ob-dl").addEventListener("click", function () {
      if (out.value) TK.downloadText(out.value, "toolkaro-notes.txt");
    });
    return { out: out, note: wrap.querySelector(".ob-note") };
  }
  function field(label, inner) {
    return TK.el('<label class="fld"><span>' + TK.esc(label) + "</span>" + inner + "</label>");
  }
  var KEY_DIVIDER = "\n\n—— ANSWER KEY ——\n";

  // ---------- 1. Cornell Notes Template Maker ----------
  TK.register("cornell-notes-template-maker", function (root) {
    var today = new Date().toISOString().slice(0, 10);
    var topicF = field("Topic", '<input type="text" class="cn-topic" value="Photosynthesis — how plants make food">');
    var dateF = field("Date", '<input type="date" class="cn-date" value="' + today + '">');
    root.appendChild(topicF); root.appendChild(dateF);
    var preview = TK.el('<div class="tool-out cn-preview" style="white-space:pre-wrap;font-family:monospace"></div>');
    var btns = TK.el('<div class="btn-row"><button type="button" class="btn primary cn-make">Make template</button>' +
      '<button type="button" class="btn ghost cn-dl">Download .txt</button>' +
      '<button type="button" class="btn ghost cn-print">Print</button></div>');
    root.appendChild(btns); root.appendChild(preview);
    function make() {
      var text = F.cornellTemplate(topicF.querySelector(".cn-topic").value, dateF.querySelector(".cn-date").value);
      preview.textContent = text;
      return text;
    }
    btns.querySelector(".cn-make").addEventListener("click", make);
    btns.querySelector(".cn-dl").addEventListener("click", function () { TK.downloadText(make(), "cornell-notes.txt"); });
    btns.querySelector(".cn-print").addEventListener("click", function () { make(); window.print(); });
    make();
  }, F.cornellTemplate);

  // ---------- 2. Notes Outline Generator ----------
  TK.register("notes-outline-generator", function (root) {
    var tog = TK.el('<label class="chk"><input type="checkbox" class="no-num"> Numbered style (I. A. 1.)</label>');
    root.appendChild(tog);
    var chk = tog.querySelector(".no-num");
    var example = "Photosynthesis:\nPlants use sunlight, water and carbon dioxide to make glucose.\nThe process happens inside chloroplasts in the leaf cells.\nKey factors\nLight intensity changes the rate of photosynthesis.\nCarbon dioxide level also changes the rate.\nWhy it matters:\nAlmost all life on Earth depends on photosynthesis for oxygen.";
    var api = TK.textTool(root, {
      inLabel: "Your notes", outLabel: "Outline", rows: 9,
      placeholder: "Paste your notes here…",
      actions: [{ label: "Build outline", run: function (t) {
        if (!trim(t)) throw new Error("Paste some notes first.");
        return F.toOutline(t, chk.checked);
      } }]
    });
    api.input.value = example; api.runFirst();
  }, F.toOutline);

  // ---------- 3. Chapter Summary Worksheet ----------
  TK.register("chapter-summary-worksheet", function (root) {
    var titleF = field("Chapter title", '<input type="text" class="cs-title" value="Chapter 4 — The French Revolution">');
    var nF = field("Number of key idea rows", '<input type="number" class="cs-n" value="5" min="1" max="20">');
    root.appendChild(titleF); root.appendChild(nF);
    var box = outBox(root, "Worksheet");
    function make() {
      box.out.value = F.summaryWorksheet(titleF.querySelector(".cs-title").value, nF.querySelector(".cs-n").value);
    }
    var b = TK.el('<div class="btn-row"><button type="button" class="btn primary">Make worksheet</button></div>');
    b.querySelector("button").addEventListener("click", make);
    root.insertBefore(b, box.out.closest("div"));
    make();
  }, F.summaryWorksheet);

  // ---------- 4. Key Terms Glossary Maker ----------
  TK.register("key-terms-glossary-maker", function (root) {
    var example = "Photosynthesis :: the process plants use to make food from sunlight\nChlorophyll :: the green pigment in leaves that traps sunlight\nEvaporation :: when a liquid slowly turns into a gas\nthis line has no separator and will be skipped";
    var api = TK.textTool(root, {
      inLabel: "Terms — one per line as: Term :: definition", outLabel: "Glossary", rows: 9,
      placeholder: "Term :: definition",
      actions: [{ label: "Make glossary", run: function (t) {
        var r = F.parseGlossary(t);
        if (!r.entries.length) throw new Error('No valid lines found. Use the format: Term :: definition');
        var out = ["GLOSSARY (A-Z)", ""];
        r.entries.forEach(function (e) { out.push(e.term + " — " + e.def); });
        out.push("", "STUDY LIST — terms only (cover the glossary and test yourself)");
        r.entries.forEach(function (e) { out.push("- " + e.term); });
        return { out: out.join("\n"), note: r.entries.length + " terms sorted." + (r.skipped ? " " + r.skipped + " line(s) skipped — no separator found." : "") };
      } }]
    });
    api.input.value = example; api.runFirst();
  }, F.parseGlossary);

  // ---------- 5. Question Bank Maker ----------
  TK.register("question-bank-maker", function (root) {
    var topicF = field("Topic", '<input type="text" class="qb-topic" value="Algebra — linear equations">');
    var sF = field("Short answer questions (3 marks each)", '<input type="number" class="qb-s" value="5" min="0" max="100">');
    var lF = field("Long answer questions (8 marks each)", '<input type="number" class="qb-l" value="3" min="0" max="100">');
    var mF = field("MCQs (1 mark each)", '<input type="number" class="qb-m" value="5" min="0" max="100">');
    var ownF = field("Your own questions (optional — one per line; these are printed first, word for word)", '<textarea class="qb-own" rows="3" placeholder="Solve 2x + 3 = 11.&#10;Factorise x² − 9."></textarea>');
    [topicF, sF, lF, mF, ownF].forEach(function (f) { root.appendChild(f); });
    var box = outBox(root, "Question bank");
    function make() {
      try {
        box.out.value = F.questionBank(topicF.querySelector(".qb-topic").value, {
          short: sF.querySelector(".qb-s").value, long: lF.querySelector(".qb-l").value, mcq: mF.querySelector(".qb-m").value,
          questions: ownF.querySelector(".qb-own").value.split("\n")
        });
        box.note.textContent = "";
      } catch (e) { box.note.textContent = "⚠ " + e.message; }
    }
    var b = TK.el('<div class="btn-row"><button type="button" class="btn primary">Make question bank</button></div>');
    b.querySelector("button").addEventListener("click", make);
    root.insertBefore(b, box.out.closest("div"));
    make();
  }, F.questionBank);

  // ---------- 6. Fill-in-the-Blanks Quiz Maker ----------
  TK.register("fill-in-the-blanks-quiz-maker", function (root) {
    var modeF = field("How to choose the blanked words", '<select class="fb-mode"><option value="nth">Blank every Nth word</option><option value="list">Blank words from my list</option></select>');
    var nF = field("Blank every Nth word (4–8)", '<select class="fb-n"><option>4</option><option selected>5</option><option>6</option><option>7</option><option>8</option></select>');
    var listF = field("Word list (only for the list option) — one word per line or comma separated", '<textarea class="fb-list" rows="3">sunlight, oxygen, glucose</textarea>');
    [modeF, nF, listF].forEach(function (f) { root.appendChild(f); });
    var example = "Photosynthesis is the process by which green plants use sunlight, water and carbon dioxide to make glucose and release oxygen into the air we breathe every day.";
    var api = TK.textTool(root, {
      inLabel: "Passage", outLabel: "Quiz (answer key at the end)", rows: 7,
      actions: [{ label: "Make the quiz", run: function (t) {
        if (!trim(t)) throw new Error("Paste a passage first.");
        var r;
        if (modeF.querySelector(".fb-mode").value === "list") {
          var list = listF.querySelector(".fb-list").value.split(/[\n,]+/).map(trim).filter(Boolean);
          if (!list.length) throw new Error("Add at least one word to the word list.");
          r = F.makeBlanksFromList(t, list);
        } else {
          r = F.makeBlanks(t, parseInt(nF.querySelector(".fb-n").value, 10) || 5);
        }
        if (!r.key.length) throw new Error("No words were blanked — try a smaller N or check your word list.");
        var keyText = r.key.map(function (w, i) { return (i + 1) + ". " + w; }).join("\n");
        return r.quiz + KEY_DIVIDER + keyText;
      } }]
    });
    api.input.value = example; api.runFirst();
  }, F.makeBlanks);

  // ---------- 7. True or False Quiz Maker ----------
  TK.register("true-or-false-quiz-maker", function (root) {
    var help = TK.el('<p class="note">Write one statement per line. Start EVERY line with <strong>T&nbsp;</strong> if the statement is true, or <strong>F&nbsp;</strong> if it is false — a line with no marker is rejected, never silently keyed as true. The answer key is added at the end, clearly separated.</p>');
    root.appendChild(help);
    var example = "T The capital of France is Paris.\nF The Sun rises in the west.\nT Water is made of hydrogen and oxygen.\nF There are 30 days in February.\nT The Earth orbits the Sun.";
    var api = TK.textTool(root, {
      inLabel: "Statements", outLabel: "Quiz (answer key at the end)", rows: 8,
      actions: [{ label: "Make the quiz", run: function (t) {
        var r = F.tfQuiz(t);
        if (!r.key.length) throw new Error("Add at least one statement first.");
        var title = "TRUE OR FALSE — circle the correct answer\n\n";
        var keyText = r.key.map(function (v, i) { return (i + 1) + ". " + (v ? "True" : "False"); }).join("\n");
        return title + r.quiz + KEY_DIVIDER + keyText;
      } }]
    });
    api.input.value = example; api.runFirst();
  }, F.tfQuiz);

  // ---------- 8. One-Page Revision Sheet Maker ----------
  TK.register("one-page-revision-sheet-maker", function (root) {
    var now = new Date();
    var exam = new Date(now.getTime() + 12 * 86400000);
    var subF = field("Subject", '<input type="text" class="rv-sub" value="Biology">');
    var dateF = field("Exam date", '<input type="date" class="rv-date" value="' + exam.toISOString().slice(0, 10) + '">');
    root.appendChild(subF); root.appendChild(dateF);
    var example = "Photosynthesis :: plants make glucose from sunlight, water and CO2\nRespiration :: cells release energy from glucose using oxygen\nCell structure :: the nucleus controls the cell; mitochondria release energy\nEnzymes :: proteins that speed up reactions and are denatured by heat";
    var api = TK.textTool(root, {
      inLabel: "Top topics — one per line as: Topic :: one-line fact", outLabel: "Revision sheet", rows: 7,
      actions: [{ label: "Make revision sheet", run: function (t) {
        var topics = nonEmptyLines(t);
        return F.revisionSheet(subF.querySelector(".rv-sub").value, dateF.querySelector(".rv-date").value, new Date().toISOString().slice(0, 10), topics);
      } }]
    });
    api.input.value = example; api.runFirst();
  }, F.revisionSheet);

  // ---------- 9. Concept Map Outline Maker ----------
  TK.register("concept-map-outline-maker", function (root) {
    var cF = field("Central concept", '<input type="text" class="cm-center" value="Photosynthesis">');
    root.appendChild(cF);
    var example = "Inputs: sunlight, water, carbon dioxide\nProcess: light reactions, Calvin cycle, glucose formed\nOutputs: glucose, oxygen\nWhere it happens: chloroplasts, leaf cells";
    var api = TK.textTool(root, {
      inLabel: "Branches — one per line as: Branch name: point, point, point", outLabel: "Concept map (text)", rows: 6,
      actions: [{ label: "Draw concept map", run: function (t) {
        var r = F.conceptMap(cF.querySelector(".cm-center").value, nonEmptyLines(t));
        if (!r.tree.branches.length) throw new Error("Add at least one branch line first.");
        var out = [r.tree.center];
        r.tree.branches.forEach(function (br) {
          out.push("  |- " + br.name);
          br.points.forEach(function (p) { out.push("  |    - " + p); });
        });
        drawSvg(r.tree);
        return out.join("\n");
      } }]
    });
    var svgWrap = TK.el('<div class="cm-svg" style="overflow-x:auto;margin-top:12px"></div>');
    root.appendChild(svgWrap);
    function drawSvg(tree) {
      var bw = 170, gap = 24, topH = 44;
      var maxPts = tree.branches.reduce(function (m, b) { return Math.max(m, b.points.length); }, 0);
      var width = Math.max(320, tree.branches.length * (bw + gap) + gap);
      var height = 70 + topH + 46 + Math.max(1, maxPts) * 20 + 16;
      var cx = width / 2;
      var parts = ['<svg width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="Concept map" style="max-width:100%;background:transparent">'];
      parts.push('<rect x="' + (cx - 90) + '" y="8" width="180" height="38" rx="8" fill="#2563eb"/>');
      parts.push('<text x="' + cx + '" y="32" text-anchor="middle" fill="#ffffff" font-size="14" font-weight="bold">' + TK.esc(tree.center) + "</text>");
      tree.branches.forEach(function (br, i) {
        var x = gap + i * (bw + gap), bx = x + bw / 2;
        parts.push('<line x1="' + cx + '" y1="46" x2="' + bx + '" y2="86" stroke="#888" stroke-width="1.5"/>');
        parts.push('<rect x="' + x + '" y="86" width="' + bw + '" height="' + topH + '" rx="8" fill="#e0e7ff"/>');
        parts.push('<text x="' + bx + '" y="113" text-anchor="middle" fill="#1e293b" font-size="13" font-weight="bold">' + TK.esc(br.name) + "</text>");
        br.points.forEach(function (p, j) {
          parts.push('<text x="' + bx + '" y="' + (152 + j * 20) + '" text-anchor="middle" fill="#334155" font-size="12">' + TK.esc(p) + "</text>");
        });
      });
      parts.push("</svg>");
      svgWrap.innerHTML = parts.join("");
    }
    api.input.value = example; api.runFirst();
  }, F.conceptMap);

  // ---------- 10. Notes Highlighter Planner ----------
  TK.register("notes-highlighter-planner", function (root) {
    var legend = TK.el('<div>' +
      '<label class="fld"><span>Yellow means</span><input type="text" class="hl-m1" value="Key term (ALL CAPS)"></label>' +
      '<label class="fld"><span>Pink means</span><input type="text" class="hl-m2" value="Definition (words followed by a colon)"></label>' +
      '<label class="fld"><span>Green means</span><input type="text" class="hl-m3" value="Example (starts with e.g.)"></label></div>');
    root.appendChild(legend);
    var example = "PHOTOSYNTHESIS is how plants make food. Photosynthesis: the process of turning sunlight, water and carbon dioxide into glucose. The DNA in the nucleus controls this. Many plants, e.g. algae and grasses, do this all day. The CPU of the cell is the nucleus.";
    var stats = TK.el('<div class="stat-grid"></div>');
    var preview = TK.el('<div class="tool-out hl-preview" style="white-space:pre-wrap;line-height:1.7"></div>');
    var api = TK.textTool(root, {
      inLabel: "Your notes", outLabel: "Counts as text", rows: 8,
      actions: [{ label: "Plan my highlighting", run: function (t) {
        if (!trim(t)) throw new Error("Paste some notes first.");
        var r = F.highlightPlan(t);
        stats.innerHTML = [["ALL-CAPS key terms", r.capsTerms], ["Definitions", r.definitions], ["Examples", r.examples]]
          .map(function (p) { return '<div class="stat"><strong>' + p[1] + "</strong><span>" + TK.esc(p[0]) + "</span></div>"; }).join("");
        preview.innerHTML = highlightHtml(t);
        return "Highlight plan\n- " + legend.querySelector(".hl-m1").value + ": " + r.capsTerms + " found\n- " +
          legend.querySelector(".hl-m2").value + ": " + r.definitions + " found\n- " +
          legend.querySelector(".hl-m3").value + ": " + r.examples + " found";
      } }]
    });
    root.appendChild(stats); root.appendChild(preview);
    function highlightHtml(t) {
      var re = /(e\.g\.|for example|for instance)([^.!?\n]*)|\b([A-Z]{2,}[A-Z0-9]*)\b|([A-Za-z][A-Za-z ]{1,40}:)/g;
      var html = "", last = 0, m;
      while ((m = re.exec(t)) !== null) {
        html += TK.esc(t.slice(last, m.index));
        var color = m[1] ? "#bbf7d0" : (m[3] ? "#fef08a" : "#fbcfe8");
        html += '<span style="background:' + color + ';color:#111;padding:0 2px;border-radius:3px">' + TK.esc(m[0]) + "</span>";
        last = m.index + m[0].length;
      }
      html += TK.esc(t.slice(last));
      return html;
    }
    api.input.value = example; api.runFirst();
  }, F.highlightPlan);
})();
