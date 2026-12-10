// ToolKaro Batch 11, Cluster 3 — audio & video tools for presentations.
// Timing maths, subtitle files and chapter lists are worked out locally;
// the lecture bookmarker plays your own audio file in the browser and
// never uploads it anywhere.
(function () {
  "use strict";

  function countWords(text) {
    var m = String(text || "").match(/\S+/g);
    return m ? m.length : 0;
  }
  function checkWpm(wpm) {
    if (!wpm || !(wpm > 0)) throw new Error("Enter a speaking speed in words per minute, for example 150.");
    return wpm;
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  /* ── 1. Voiceover timing calculator ─────────────────────────── */
  // Paragraphs are split on blank lines; each paragraph is timed at the
  // chosen speaking rate and given a start and end time.
  function fmt(sec) {
    var total = Math.round(sec || 0);
    return Math.floor(total / 60) + ":" + pad2(total % 60);
  }
  function scriptTiming(text, wpm) {
    checkWpm(wpm);
    var paras = String(text || "").split(/\n\s*\n/).map(function (p) { return p.trim(); })
      .filter(function (p) { return p.length > 0; });
    var sections = [], totalWords = 0, cursor = 0;
    paras.forEach(function (p) {
      var words = countWords(p);
      var seconds = words * 60 / wpm;
      sections.push({ start: cursor, end: cursor + seconds, words: words });
      cursor += seconds;
      totalWords += words;
    });
    return { words: totalWords, totalSeconds: cursor, sections: sections };
  }
  scriptTiming.scriptTiming = scriptTiming;
  scriptTiming.fmt = fmt;

  TK.register("voiceover-timing-calculator", function (root) {
    var wrap = TK.el(
      '<div class="texttool">' +
      '<label class="fld"><span>Your voiceover script (leave a blank line between paragraphs)</span>' +
      '<textarea class="vo-script" rows="9"></textarea></label>' +
      '<label class="fld"><span>Speaking speed (words per minute — 150 is a calm, clear pace)</span>' +
      '<input class="vo-wpm" type="number" min="40" max="400" step="5" value="150"></label>' +
      '<label class="fld"><span><input type="checkbox" class="vo-slides"> Split by slide markers (a line with only ---) instead of blank lines — the presentation-narration mode</span></label>' +
      '<div class="calc-result vo-out" aria-live="polite"></div>' +
      "</div>"
    );
    var scriptEl = wrap.querySelector(".vo-script");
    var wpmEl = wrap.querySelector(".vo-wpm");
    var out = wrap.querySelector(".vo-out");
    scriptEl.value =
      "Welcome to our science project. Today we are going to show you how a simple rainwater filter can clean muddy water using sand, gravel and charcoal.\n\n" +
      "First, we pour the muddy water through the gravel layer. The gravel traps the big pieces of dirt. Then the sand catches the smaller bits, and finally the charcoal removes the bad smell and colour.\n\n" +
      "As you can see, the water that comes out is much clearer. This low-cost filter can help any home save water and stay healthy.";
    var slidesEl = wrap.querySelector(".vo-slides");
    function update() {
      try {
        var bySlides = slidesEl.checked;
        var r = bySlides ? slideTiming(scriptEl.value, parseFloat(wpmEl.value)) : scriptTiming(scriptEl.value, parseFloat(wpmEl.value));
        var sections = bySlides ? r.slides.map(function (sl) { return { start: sl.start, end: sl.start + sl.seconds, words: sl.words }; }) : r.sections;
        if (!sections.length) { out.innerHTML = "<p>Paste your script above to see the timing.</p>"; return; }
        var rows = sections.map(function (s, i) {
          return "<tr><td>" + (bySlides ? "Slide " : "Paragraph ") + (i + 1) + "</td><td>" + s.words + " words</td><td>" +
            fmt(s.start) + " – " + fmt(s.end) + "</td></tr>";
        }).join("");
        var totalWords = sections.reduce(function (a, x) { return a + x.words; }, 0);
        out.innerHTML = "<p><strong>Total time: " + fmt(r.totalSeconds) + "</strong> (" + totalWords +
          " words at " + wpmEl.value + " words per minute)</p>" +
          '<table class="tbl"><thead><tr><th>Part</th><th>Length</th><th>Start – end</th></tr></thead><tbody>' +
          rows + "</tbody></table>" +
          "<p>Record paragraph by paragraph and start each one at its start time to stay in sync with your slides.</p>";
      } catch (e) {
        out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>";
      }
    }
    scriptEl.addEventListener("input", update);
    wpmEl.addEventListener("input", update);
    slidesEl.addEventListener("change", update);
    root.appendChild(wrap);
    update();
  }, scriptTiming);

  /* ── 2. Background music fade planner ───────────────────────── */
  function fadePlan(videoSec, musicSec, fadeIn, fadeOut, opts) {
    opts = opts || {};
    if (!(videoSec > 0)) throw new Error("Enter the length of your video in seconds.");
    if (!(musicSec > 0)) throw new Error("Enter the length of your music track in seconds.");
    if (fadeIn < 0 || fadeOut < 0) throw new Error("Fade times cannot be negative.");
    if (fadeIn + fadeOut > videoSec) throw new Error("The fade-in and fade-out together are longer than the video itself — make them shorter.");
    var crossfade = Math.max(0, +opts.crossfade || 0);
    if (crossfade >= musicSec) throw new Error("The loop crossfade must be shorter than the music track itself.");
    // Each loop after the first overlaps the previous by the crossfade,
    // so the effective loop length is music - crossfade.
    var effectiveLoop = musicSec - crossfade;
    var loops = videoSec <= musicSec ? 1 : 1 + Math.ceil((videoSec - musicSec) / effectiveLoop);
    return {
      loops: loops,
      fadeInEnd: fadeIn,
      fadeOutStart: videoSec - fadeOut,
      fadeOutEnd: videoSec,
      crossfade: crossfade,
      effectiveLoop: effectiveLoop,
      duckDb: opts.voice ? (opts.duckDb == null ? -15 : +opts.duckDb) : null,
      planText: null
    };
  }
  function fadePlanText(p, videoSec) {
    var lines = [
      "1. Start the music at 0:00 at zero volume; fade in to full volume by " + fmt(p.fadeInEnd) + ".",
      p.loops === 1
        ? "2. One play of the track covers the video — trim the track at " + fmt(videoSec) + "."
        : "2. Loop the track " + p.loops + " times. Crossfade each loop join over " + p.crossfade + "s at a quiet point in the music (effective loop length " + fmt(p.effectiveLoop) + ").",
      p.duckDb == null
        ? "3. Keep the level steady under any speech — no ducking was requested."
        : "3. Duck the music to " + p.duckDb + " dB whenever the voice is present, and bring it back up in pauses.",
      "4. Begin the fade-out at " + fmt(p.fadeOutStart) + " and reach silence exactly at " + fmt(p.fadeOutEnd) + "."
    ];
    return lines.join("\n");
  }
  fadePlan.text = fadePlanText;
  fadePlan.fadePlan = fadePlan;

  TK.register("background-music-fade-planner", function (root) {
    var holder = TK.el('<div></div>'); root.appendChild(holder);
    var planBox = TK.el('<div><label class="fld"><span>Copyable plan</span><textarea class="plan-text" rows="6" readonly></textarea></label><div class="btn-row"><button type="button" class="btn ghost copy-plan">Copy plan</button></div></div>');
    TK.calcTool(holder, [
      { id: "video", label: "Video length (seconds)", def: 120, min: 1, step: 1 },
      { id: "music", label: "Music track length (seconds)", def: 180, min: 1, step: 1 },
      { id: "fadeIn", label: "Fade in at the start (seconds)", def: 5, min: 0, step: 1 },
      { id: "fadeOut", label: "Fade out at the end (seconds)", def: 10, min: 0, step: 1 },
      { id: "crossfade", label: "Loop crossfade (seconds)", def: 2, min: 0, step: 0.5 },
      { id: "voice", label: "Voice / narration over the music?", type: "select", def: "yes", options: [{ v: "yes", t: "Yes — duck the music under the voice" }, { v: "no", t: "No voice" }] },
      { id: "duck", label: "Ducking level under voice (dB, −12 to −18 is typical)", def: -15, step: 1 }
    ], function (v) {
      var p = fadePlan(v.video, v.music, v.fadeIn, v.fadeOut, { crossfade: v.crossfade, voice: v.voice === "yes", duckDb: v.duck });
      var text = fadePlanText(p, v.video);
      var ta = planBox.querySelector(".plan-text");
      if (ta) ta.value = text;
      var loopLine = p.loops === 1
        ? "Your track is long enough to cover the whole video in one play — no looping needed. Trim the track at the end of the video."
        : "Your track is shorter than the video, so loop it " + p.loops + " times to cover the full " + fmt(v.video) + ". Crossfade each join over " + p.crossfade + "s at a quiet point in the music (effective loop length " + fmt(p.effectiveLoop) + ").";
      var duckLine = p.duckDb == null ? "" : "<li>Duck the music to <strong>" + p.duckDb + " dB</strong> whenever the voice is present; restore it in pauses.</li>";
      return "<p><strong>Your fade plan</strong></p><ul>" +
        "<li>Start the music at 0:00 at zero volume and fade it in — it reaches full volume at " + fmt(p.fadeInEnd) + ".</li>" +
        duckLine +
        "<li>Begin the fade-out at " + fmt(p.fadeOutStart) + " and let it reach silence exactly at " + fmt(p.fadeOutEnd) + ", when the video ends.</li>" +
        "<li>" + loopLine + "</li></ul>";
    });
    root.appendChild(planBox);
    planBox.querySelector(".copy-plan").addEventListener("click", function () {
      var v = planBox.querySelector(".plan-text").value;
      if (v && navigator.clipboard) navigator.clipboard.writeText(v);
      TK.toast("Plan copied");
    });
  }, fadePlan);

  /* ── 3. Video subtitle SRT maker ────────────────────────────── */
  function srtTime(sec) {
    var ms = Math.round(Math.max(0, sec || 0) * 1000);
    var h = Math.floor(ms / 3600000);
    var m = Math.floor(ms % 3600000 / 60000);
    var s = Math.floor(ms % 60000 / 1000);
    var mmm = ms % 1000;
    return pad2(h) + ":" + pad2(m) + ":" + pad2(s) + "," + ("00" + mmm).slice(-3);
  }
  function makeSrt(cues) {
    if (!cues || !cues.length) throw new Error("Add at least one subtitle line first.");
    var blocks = cues.map(function (c, i) {
      if (!(c.end > c.start)) throw new Error("Subtitle " + (i + 1) + " ends before it starts — check its start and end seconds.");
      if (!String(c.text || "").trim()) throw new Error("Subtitle " + (i + 1) + " has no text — type what is spoken.");
      return (i + 1) + "\n" + srtTime(c.start) + " --> " + srtTime(c.end) + "\n" + String(c.text).trim();
    });
    return blocks.join("\n\n") + "\n";
  }
  makeSrt.srtTime = srtTime;
  makeSrt.makeSrt = makeSrt;

  TK.register("video-subtitle-srt-maker", function (root) {
    var wrap = TK.el(
      '<div class="texttool">' +
      '<p class="note">One row per subtitle: when it appears, when it disappears, and the words on screen. Times are in seconds.</p>' +
      '<div class="cue-rows"></div>' +
      '<div class="btn-row"><button type="button" class="btn ghost cue-add">+ Add a subtitle line</button>' +
      '<button type="button" class="btn primary cue-dl">Download .srt file</button></div>' +
      '<label class="fld"><span>Preview of your .srt file</span>' +
      '<textarea class="cue-preview" rows="9" readonly placeholder="Your subtitles will appear here"></textarea></label>' +
      "</div>"
    );
    var rowsWrap = wrap.querySelector(".cue-rows");
    var preview = wrap.querySelector(".cue-preview");
    function addRow(start, end, text) {
      var row = TK.el(
        '<div class="btn-row cue-row">' +
        '<label class="fld"><span>Start (sec)</span><input type="number" class="c-start" min="0" step="0.5" value="' + start + '"></label>' +
        '<label class="fld"><span>End (sec)</span><input type="number" class="c-end" min="0" step="0.5" value="' + end + '"></label>' +
        '<label class="fld"><span>Subtitle text</span><input type="text" class="c-text" value="' + TK.esc(text) + '"></label>' +
        '<button type="button" class="btn ghost c-del" aria-label="Remove this subtitle">Remove</button>' +
        "</div>"
      );
      row.querySelector(".c-del").addEventListener("click", function () { row.remove(); refresh(); });
      row.addEventListener("input", refresh);
      rowsWrap.appendChild(row);
    }
    function collect() {
      return Array.prototype.map.call(rowsWrap.querySelectorAll(".cue-row"), function (row) {
        return {
          start: parseFloat(row.querySelector(".c-start").value),
          end: parseFloat(row.querySelector(".c-end").value),
          text: row.querySelector(".c-text").value
        };
      });
    }
    function refresh() {
      try { preview.value = makeSrt(collect()); }
      catch (e) { preview.value = ""; preview.placeholder = "⚠ " + e.message; }
    }
    addRow(0, 3, "Welcome to our project presentation.");
    addRow(3.5, 7, "Today we will explain how our model works.");
    addRow(7.5, 12, "First, let me show you the problem we solved.");
    wrap.querySelector(".cue-add").addEventListener("click", function () {
      var cues = collect();
      var lastEnd = cues.length ? (cues[cues.length - 1].end || 0) : 0;
      addRow(lastEnd + 0.5, lastEnd + 3.5, "");
      refresh();
    });
    wrap.querySelector(".cue-dl").addEventListener("click", function () {
      try {
        TK.downloadText(makeSrt(collect()), "subtitles.srt", "text/plain;charset=utf-8");
        TK.toast("Your .srt file is downloading");
      } catch (e) { TK.toast("⚠ " + e.message); }
    });
    root.appendChild(wrap);
    refresh();
  }, makeSrt);

  /* ── 4. Subtitle timing shifter ─────────────────────────────── */
  var SRT_TS = /(\d{1,2}):(\d{2}):(\d{2})[,.](\d{3})/g;
  function parseTsToSec(m) { return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000; }
  // Shift cue by cue (not by regex over the whole file): a cue whose
  // shifted END is at or before 0 is dropped entirely; a cue that
  // straddles 0 is clamped to start at 0. Zero-length cues are never
  // emitted.
  function shiftSrtDetailed(srt, offsetSec) {
    var text = String(srt || "");
    if (!/\d{1,2}:\d{2}:\d{2}[,.]\d{3}/.test(text)) {
      throw new Error("That does not look like an SRT file — it should contain times like 00:00:01,000 --> 00:00:02,500.");
    }
    var off = Number(offsetSec) || 0;
    var blocks = text.replace(/\r\n/g, "\n").split(/\n\s*\n/), out = [], dropped = 0, clamped = 0;
    blocks.forEach(function (block) {
      var lines = block.split("\n").filter(function (l) { return l.trim() !== "" || true; });
      var ti = -1, i;
      for (i = 0; i < lines.length; i++) { if (lines[i].indexOf("-->") !== -1) { ti = i; break; } }
      if (ti === -1) { if (block.trim()) out.push(block.trim()); return; }
      var times = lines[ti].match(/(\d{1,2}):(\d{2}):(\d{2})[,.](\d{3})/g);
      if (!times || times.length < 2) { out.push(block.trim()); return; }
      function toSec(ts) { var m = ts.match(/(\d{1,2}):(\d{2}):(\d{2})[,.](\d{3})/); return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000; }
      var start = toSec(times[0]) + off, end = toSec(times[1]) + off;
      if (end <= 0) { dropped++; return; }
      if (start < 0) { start = 0; clamped++; }
      var head = lines.slice(0, ti).filter(function (l) { return !/^\d+$/.test(l.trim()); });
      var body = lines.slice(ti + 1).join("\n").trim();
      out.push(head.concat([srtTime(start) + " --> " + srtTime(end), body]).join("\n"));
    });
    var renumbered = out.map(function (b, i) { return (i + 1) + "\n" + b.replace(/^\d+\n/, ""); });
    return { text: renumbered.join("\n\n") + "\n", dropped: dropped, clamped: clamped, kept: out.length };
  }
  function shiftSrt(srt, offsetSec) { return shiftSrtDetailed(srt, offsetSec).text; }
  shiftSrt.shiftSrt = shiftSrt;
  shiftSrt.srtTime = srtTime;
  shiftSrt.detailed = shiftSrtDetailed;

  TK.register("subtitle-timing-shifter", function (root) {
    var wrap = TK.el(
      '<div class="texttool">' +
      '<label class="fld"><span>Shift by (seconds — use a minus number to move subtitles earlier; times never go below 0)</span>' +
      '<input class="sh-offset" type="number" step="0.1" value="1.5"></label>' +
      '<label class="fld"><span>Paste your .srt subtitles</span>' +
      '<textarea class="sh-in" rows="9"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary sh-run">Shift the timings</button>' +
      '<button type="button" class="btn ghost sh-dl">Download shifted .srt</button>' +
      '<span class="note sh-note"></span></div>' +
      '<label class="fld"><span>Shifted subtitles</span>' +
      '<textarea class="sh-out" rows="9" readonly placeholder="Your shifted subtitles will appear here"></textarea></label>' +
      "</div>"
    );
    var inEl = wrap.querySelector(".sh-in");
    var outEl = wrap.querySelector(".sh-out");
    var offEl = wrap.querySelector(".sh-offset");
    var note = wrap.querySelector(".sh-note");
    inEl.value = "1\n00:00:01,000 --> 00:00:02,500\nWelcome to our project.\n\n2\n00:00:03,000 --> 00:00:05,000\nLet us begin.\n";
    function run() {
      try {
        var r = shiftSrtDetailed(inEl.value, parseFloat(offEl.value));
        outEl.value = r.text;
        note.textContent = (r.dropped || r.clamped)
          ? r.kept + " cue(s) kept · " + r.dropped + " dropped (ended before 0 after the shift) · " + r.clamped + " clamped to start at 0."
          : "";
      } catch (e) {
        outEl.value = "";
        note.textContent = "⚠ " + e.message;
      }
    }
    wrap.querySelector(".sh-run").addEventListener("click", run);
    wrap.querySelector(".sh-dl").addEventListener("click", function () {
      run();
      if (outEl.value) TK.downloadText(outEl.value, "subtitles-shifted.srt", "text/plain;charset=utf-8");
    });
    root.appendChild(wrap);
    run();
  }, shiftSrt);

  /* ── 5. Presentation narration timer ────────────────────────── */
  // Slides are separated by a line containing only ---.
  function slideTiming(text, wpm) {
    checkWpm(wpm);
    var parts = [[]];
    String(text || "").split("\n").forEach(function (line) {
      if (line.trim() === "---") parts.push([]);
      else parts[parts.length - 1].push(line);
    });
    var slides = [], cursor = 0;
    parts.forEach(function (lines) {
      var words = countWords(lines.join("\n"));
      if (!words) return;
      var seconds = words * 60 / wpm;
      slides.push({ words: words, seconds: seconds, start: cursor });
      cursor += seconds;
    });
    return { slides: slides, totalSeconds: cursor };
  }
  slideTiming.slideTiming = slideTiming;
  slideTiming.fmt = fmt;

  TK.register("presentation-narration-timer", function (root) {
    var wrap = TK.el(
      '<div class="texttool">' +
      '<label class="fld"><span>Narration script — put a line with only --- between one slide and the next</span>' +
      '<textarea class="nt-script" rows="10"></textarea></label>' +
      '<label class="fld"><span>Speaking speed (words per minute — 150 is a calm, clear pace)</span>' +
      '<input class="nt-wpm" type="number" min="40" max="400" step="5" value="150"></label>' +
      '<div class="calc-result nt-out" aria-live="polite"></div>' +
      "</div>"
    );
    var scriptEl = wrap.querySelector(".nt-script");
    var wpmEl = wrap.querySelector(".nt-wpm");
    var out = wrap.querySelector(".nt-out");
    scriptEl.value =
      "Good morning everyone. This first slide introduces our project: a low-cost rainwater filter for homes. We built it from sand, gravel and charcoal, all easy to find in any local market near our school.\n---\n" +
      "On this slide you can see how we tested the filter. We poured muddy water through it three times and measured how clear the water became after each pass, and the results surprised even us.";
    function update() {
      try {
        var r = slideTiming(scriptEl.value, parseFloat(wpmEl.value));
        if (!r.slides.length) { out.innerHTML = "<p>Paste your narration script above to see the per-slide timing.</p>"; return; }
        var rows = r.slides.map(function (s, i) {
          return "<tr><td>Slide " + (i + 1) + "</td><td>" + s.words + " words</td><td>" + fmt(s.seconds) +
            "</td><td>Start speaking at " + fmt(s.start) + "</td></tr>";
        }).join("");
        out.innerHTML = "<p><strong>Total narration: " + fmt(r.totalSeconds) + "</strong> across " + r.slides.length + " slides</p>" +
          '<table class="tbl"><thead><tr><th>Slide</th><th>Length</th><th>Speaking time</th><th>Start at</th></tr></thead><tbody>' +
          rows + "</tbody></table>" +
          "<p>Use the start times to change slides while recording, so your voice and slides stay together.</p>";
      } catch (e) {
        out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>";
      }
    }
    scriptEl.addEventListener("input", update);
    wpmEl.addEventListener("input", update);
    root.appendChild(wrap);
    update();
  }, slideTiming);

  /* ── 6. Lecture audio bookmarker ────────────────────────────── */
  function fmtHMS(sec) {
    var total = Math.max(0, Math.floor(sec || 0));
    return Math.floor(total / 3600) + ":" + pad2(Math.floor(total % 3600 / 60)) + ":" + pad2(total % 60);
  }
  function markTime(m) { return m.time != null ? m.time : (m.sec || 0); }
  function sortMarks(marks) {
    return (marks || []).slice().sort(function (a, b) { return markTime(a) - markTime(b); });
  }
  function exportText(marks) {
    return sortMarks(marks).map(function (m) {
      return fmtHMS(markTime(m)) + " \u2014 " + (m.label || "Bookmark");
    }).join("\n");
  }
  exportText.fmtHMS = fmtHMS;
  exportText.sortMarks = sortMarks;
  exportText.exportText = exportText;

  TK.register("lecture-audio-bookmarker", function (root) {
    var marks = [];
    var wrap = TK.el(
      '<div class="texttool">' +
      '<div class="bm-drop"></div>' +
      '<audio class="bm-audio" controls style="width:100%"></audio>' +
      '<div class="btn-row"><label class="fld"><span>Label for the next bookmark</span>' +
      '<input type="text" class="bm-label" placeholder="For example: Important formula"></label>' +
      '<button type="button" class="btn primary bm-mark">Mark this moment</button></div>' +
      '<div class="bm-list"></div>' +
      '<div class="btn-row"><button type="button" class="btn ghost bm-export">Download bookmarks (.txt)</button>' +
      '<button type="button" class="btn ghost bm-clear">Clear all</button></div>' +
      "</div>"
    );
    var audio = wrap.querySelector(".bm-audio");
    var labelEl = wrap.querySelector(".bm-label");
    var listEl = wrap.querySelector(".bm-list");
    wrap.querySelector(".bm-drop").appendChild(TK.dropzone({
      accept: "audio/*",
      label: "Drop your lecture audio here or click to choose it",
      onFiles: function (files) {
        if (audio.src) URL.revokeObjectURL(audio.src);
        audio.src = URL.createObjectURL(files[0]);
        TK.toast("Audio loaded — press play, then mark the moments that matter");
      }
    }));
    function renderList() {
      var sorted = sortMarks(marks);
      if (!sorted.length) {
        listEl.innerHTML = '<p class="note">No bookmarks yet. Play the lecture and press "Mark this moment" at each important point.</p>';
        return;
      }
      listEl.innerHTML = "";
      var ul = TK.el('<ul class="bm-ul"></ul>');
      sorted.forEach(function (m) {
        var li = TK.el('<li><button type="button" class="btn ghost bm-jump">' + fmtHMS(markTime(m)) + "</button> " +
          TK.esc(m.label || "Bookmark") +
          ' <button type="button" class="btn ghost bm-del" aria-label="Remove bookmark">Remove</button></li>');
        li.querySelector(".bm-jump").addEventListener("click", function () {
          audio.currentTime = markTime(m);
          if (audio.play) audio.play();
        });
        li.querySelector(".bm-del").addEventListener("click", function () {
          marks = marks.filter(function (x) { return x !== m; });
          renderList();
        });
        ul.appendChild(li);
      });
      listEl.appendChild(ul);
    }
    wrap.querySelector(".bm-mark").addEventListener("click", function () {
      if (!audio.src) { TK.toast("Choose an audio file first"); return; }
      marks.push({ time: audio.currentTime || 0, label: labelEl.value.trim() || "Bookmark" });
      labelEl.value = "";
      renderList();
    });
    wrap.querySelector(".bm-export").addEventListener("click", function () {
      if (!marks.length) { TK.toast("Add at least one bookmark first"); return; }
      TK.downloadText(exportText(marks) + "\n", "lecture-bookmarks.txt");
    });
    wrap.querySelector(".bm-clear").addEventListener("click", function () { marks = []; renderList(); });
    root.appendChild(wrap);
    renderList();
  }, exportText);

  /* ── 7. Video chapter list maker ────────────────────────────── */
  function stampFor(sec) {
    if (sec >= 3600) return Math.floor(sec / 3600) + ":" + pad2(Math.floor(sec % 3600 / 60)) + ":" + pad2(sec % 60);
    return pad2(Math.floor(sec / 60)) + ":" + pad2(sec % 60);
  }
  function makeChapters(text) {
    var chapters = [];
    String(text || "").split("\n").forEach(function (line, idx) {
      var t = line.trim();
      if (!t) return;
      var m = t.match(/^(\d+(?::\d{2}){1,2})\s+(.+)$/);
      if (!m) throw new Error("Line " + (idx + 1) + " does not look like a chapter — write it as \"1:30 Setup\" (time, a space, then the title).");
      var parts = m[1].split(":").map(Number);
      var sec = parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1];
      chapters.push({ sec: sec, title: m[2].trim(), stamp: stampFor(sec) });
    });
    if (!chapters.length) throw new Error("Add at least one chapter line, starting with \"0:00\" and its title.");
    if (chapters.length < 3) throw new Error("YouTube needs at least 3 chapters — this list has " + chapters.length + ", and YouTube will reject it. Add more chapter lines.");
    if (chapters[0].sec !== 0) throw new Error("The first chapter must start at 0:00 — YouTube will not accept a chapter list that starts later.");
    for (var i = 1; i < chapters.length; i++) {
      if (chapters[i].sec <= chapters[i - 1].sec) {
        throw new Error("Chapter times must keep going up — \"" + chapters[i].title + "\" (" + chapters[i].stamp +
          ") is not after \"" + chapters[i - 1].title + "\" (" + chapters[i - 1].stamp + ").");
      }
    }
    var warnings = [];
    chapters.forEach(function (c, i) {
      var next = chapters[i + 1];
      var dur = next ? next.sec - c.sec : Infinity;
      if (dur < 10) warnings.push("\"" + c.title + "\" is only " + dur + "s long — YouTube expects each chapter to be at least 10 seconds.");
    });
    return {
      chapters: chapters,
      warnings: warnings,
      text: chapters.map(function (c) { return c.stamp + " " + c.title; }).join("\n")
    };
  }
  makeChapters.makeChapters = makeChapters;

  TK.register("video-chapter-list-maker", function (root) {
    var tt = TK.textTool(root, {
      inLabel: "Chapter lines — one per line, like \"1:30 Setup\"",
      outLabel: "YouTube chapter list — paste this into your video description",
      rows: 8,
      placeholder: "0:00 Intro\n1:30 Setup\n4:45 Main demo\n9:20 Summary",
      fileName: "video-chapters",
      live: true,
      actions: [{
        label: "Make the chapter list",
        run: function (text) {
          var r = makeChapters(text);
          return { out: r.text, note: r.chapters.length + " chapters, ready to paste into your YouTube description." + (r.warnings && r.warnings.length ? " ⚠ " + r.warnings.join(" ") : "") };
        }
      }]
    });
    tt.input.value = "0:00 Intro\n1:30 Setup\n4:45 Main demo\n9:20 Summary";
    tt.runFirst();
  }, makeChapters);
})();
