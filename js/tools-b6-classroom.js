// ToolKaro Batch 6 — Assignment & presentation help + Group study & classroom.
// All logic functions are pure and deterministic (no randomness anywhere),
// exposed as the 3rd argument to TK.register so tests can call them directly.
// Original code and copy; everything runs client-side.
(function () {
  "use strict";

  // ---------- shared helpers ----------
  function lines(t) {
    return String(t == null ? "" : t).split("\n").map(function (s) { return s.trim(); }).filter(function (s) { return s !== ""; });
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function fmtClock(sec) {
    sec = Math.max(0, Math.round(sec));
    return Math.floor(sec / 60) + ":" + pad2(sec % 60);
  }
  function parseISODate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "").trim());
    if (!m) throw new Error("Please use a date like 2026-12-20.");
    return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  }
  function toISO(ms) {
    var d = new Date(ms);
    return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
  }
  function todayISO() { return toISO(Date.now()); }
  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(p[1]) + "</strong><span>" + TK.esc(p[0]) + "</span></div>";
    }).join("") + "</div>";
  }

  // ---------- pure logic ----------
  var F = {

    // essay-word-count-planner
    planWords: function (total, sections) {
      total = Math.round(Number(total));
      if (!total || total < 1) throw new Error("Enter a total word count above zero.");
      if (!sections || !sections.length) throw new Error("Add at least one section.");
      var sum = 0;
      sections.forEach(function (s) {
        if (!(Number(s.pct) >= 0)) throw new Error("Every section needs a percentage.");
        sum += Number(s.pct);
      });
      if (Math.abs(sum - 100) > 0.001) throw new Error("Section percentages add up to " + sum + " — they must add up to exactly 100.");
      var out = sections.map(function (s) {
        return { name: String(s.name || "Section"), pct: Number(s.pct), words: Math.round(total * Number(s.pct) / 100) };
      });
      var used = out.reduce(function (a, s) { return a + s.words; }, 0);
      if (used !== total && out.length) {
        var big = 0;
        out.forEach(function (s, i) { if (s.pct > out[big].pct) big = i; });
        out[big].words += (total - used);
      }
      out.forEach(function (s) { s.paragraphs = Math.round(s.words / 120); });
      return out.map(function (s) { return { name: s.name, words: s.words, paragraphs: s.paragraphs }; });
    },

    // assignment-deadline-planner
    planStages: function (startISO, deadlineISO, stages) {
      if (!stages || !stages.length) throw new Error("Add at least one task stage.");
      var start = parseISODate(startISO), end = parseISODate(deadlineISO);
      var days = Math.round((end - start) / 86400000);
      if (days < 1) throw new Error("The deadline must be at least one day after the start date.");
      var n = stages.length;
      var base = Math.floor(days / n), rem = days - base * n, done = 0;
      return stages.map(function (stage, i) {
        done += base + (i < rem ? 1 : 0);
        return { stage: String(stage), endISO: toISO(start + done * 86400000) };
      });
    },

    // presentation-slide-timer
    slidePlan: function (slides, totalMin) {
      slides = Math.floor(Number(slides));
      if (!slides || slides < 1) throw new Error("Enter at least 1 slide.");
      if (!(Number(totalMin) > 0)) throw new Error("Enter a total time above zero minutes.");
      var totalSec = Math.round(Number(totalMin) * 60), out = [];
      for (var i = 0; i < slides; i++) {
        out.push({
          slide: i + 1,
          startSec: Math.round(totalSec * i / slides),
          endSec: Math.round(totalSec * (i + 1) / slides)
        });
      }
      return out;
    },

    // speech-duration-calculator
    speechDuration: function (text, wpm) {
      wpm = Number(wpm) || 130;
      if (wpm < 1) throw new Error("Speaking speed must be above zero.");
      var words = (String(text || "").match(/\S+/g) || []).length;
      return { words: words, seconds: Math.round(words / wpm * 60) };
    },

    // group-project-task-splitter
    splitTasks: function (members, tasks) {
      if (!members || !members.length) throw new Error("Add at least one group member.");
      var assignments = {}, loads = {};
      members.forEach(function (m) { assignments[m] = []; loads[m] = 0; });
      var sorted = (tasks || []).map(function (t, i) {
        return { name: String(t.name || "Task"), effort: Math.max(1, Math.min(5, Number(t.effort) || 1)), idx: i };
      }).sort(function (a, b) { return (b.effort - a.effort) || (a.idx - b.idx); });
      sorted.forEach(function (t) {
        var best = members[0];
        members.forEach(function (m) { if (loads[m] < loads[best]) best = m; });
        assignments[best].push({ name: t.name, effort: t.effort });
        loads[best] += t.effort;
      });
      return { assignments: assignments, loads: loads };
    },

    // assignment-cover-page-maker -> plain-text version
    coverPage: function (f) {
      f = f || {};
      var title = f.title || "", subject = f.subject || "";
      var student = f.student || f.name || "";
      var cls = f.className || f["class"] || f.roll || "";
      var teacher = f.teacher || "", school = f.school || f.college || "", date = f.date || "";
      var bar = "========================================";
      return [
        bar, "", String(title).toUpperCase(), "",
        subject ? "Subject: " + subject : "",
        bar, "",
        "Submitted by:  " + student,
        "Class / Roll:  " + cls,
        "", "Submitted to:  " + teacher,
        "", school, "", "Date: " + date, "", bar
      ].join("\n");
    },

    // table-of-contents-maker
    makeTOC: function (text) {
      var WIDTH = 60, out = [];
      lines(text).forEach(function (raw) {
        var page = "", body = raw;
        var pm = /^(.*?)::\s*(\d+)\s*$/.exec(raw);
        if (pm) { body = pm[1].trim(); page = pm[2]; }
        var level = 1, title = body;
        var hm = /^(#+)\s+(.*)$/.exec(body);
        if (hm) { level = hm[1].length; title = hm[2].trim(); }
        else {
          var indent = /^(\s*)/.exec(raw)[1].replace(/\t/g, "  ").length;
          level = Math.floor(indent / 2) + 1;
          title = body.trim();
        }
        var prefix = "";
        for (var i = 1; i < level; i++) prefix += "  ";
        prefix += title;
        if (!page) { out.push(prefix); return; }
        var head = prefix + " ";
        var dots = WIDTH - head.length - page.length;
        if (dots < 2) dots = 2;
        var d = ""; while (d.length < dots) d += ".";
        out.push(head + d + " " + page);
      });
      if (!out.length) throw new Error("Paste at least one heading.");
      return out.join("\n");
    },

    // bibliography-page-formatter
    formatBiblio: function (text) {
      var entries = lines(text).slice().sort(function (a, b) {
        return a.toLowerCase().localeCompare(b.toLowerCase());
      });
      if (!entries.length) throw new Error("Paste at least one bibliography entry.");
      function wrap(entry) {
        var words = entry.split(/\s+/), outLines = [], cur = "";
        words.forEach(function (w) {
          var limit = outLines.length === 0 ? 72 : 68;
          if (cur && (cur.length + 1 + w.length) > limit) { outLines.push(cur); cur = w; }
          else cur = cur ? cur + " " + w : w;
        });
        if (cur) outLines.push(cur);
        return outLines.map(function (l, i) { return i === 0 ? l : "    " + l; }).join("\n");
      }
      return { entries: entries, wrapped: entries.map(wrap).join("\n") };
    },

    // group-study-session-planner
    sessionAgenda: function (members, topics, totalMin) {
      if (!members || !members.length) throw new Error("Add at least one group member.");
      if (!topics || !topics.length) throw new Error("Add at least one topic.");
      totalMin = Math.round(Number(totalMin));
      if (!totalMin || totalMin < 1) throw new Error("Enter a session length above zero minutes.");
      var n = topics.length, base = Math.floor(totalMin / n), rem = totalMin - base * n;
      return topics.map(function (topic, i) {
        return { topic: String(topic), minutes: base + (i < rem ? 1 : 0), explainer: members[i % members.length] };
      });
    },

    // peer-quiz-exchange-maker
    peerQuiz: function (text) {
      var pairs = [];
      lines(text).forEach(function (raw) {
        var idx = raw.indexOf("::");
        if (idx === -1) pairs.push({ q: raw, a: "" });
        else pairs.push({ q: raw.slice(0, idx).trim(), a: raw.slice(idx + 2).trim() });
      });
      pairs = pairs.filter(function (p) { return p.q; });
      if (!pairs.length) throw new Error("Add at least one question, like: Capital of France? :: Paris");
      var quiz = ["QUIZ SHEET — answer in your own words", ""];
      var key = ["ANSWER KEY — keep this with you", ""];
      pairs.forEach(function (p, i) {
        quiz.push((i + 1) + ". " + p.q, "   Your answer: ______________________________", "");
        key.push((i + 1) + ". " + p.q + " — Answer: " + (p.a || "(no answer given)"));
      });
      return { quiz: quiz.join("\n"), key: key.join("\n") };
    },

    // class-debate-teams-maker (fully deterministic)
    debateTeams: function (names, teamCount) {
      if (!names || !names.length) throw new Error("Add at least one name.");
      teamCount = Math.floor(Number(teamCount)) || 2;
      if (teamCount < 1) throw new Error("You need at least 1 team.");
      var roles = ["Speaker 1", "Speaker 2", "Rebuttal", "Researcher"];
      var sorted = names.slice().sort(function (a, b) { return String(a).localeCompare(String(b)); });
      var teams = [];
      for (var i = 0; i < teamCount; i++) {
        teams.push({
          team: teamCount === 2 ? (i === 0 ? "For" : "Against") : "Team " + (i + 1),
          members: []
        });
      }
      sorted.forEach(function (name, j) { teams[j % teamCount].members.push({ name: String(name) }); });
      teams.forEach(function (t) {
        t.members.forEach(function (m, k) { m.role = roles[k] || "Team member"; });
      });
      return teams;
    },

    // seminar-attendance-tracker
    attendance: function (roster, sessions) {
      sessions = sessions || [];
      var total = sessions.length;
      return (roster || []).map(function (name) {
        var key = String(name).trim().toLowerCase(), attended = 0;
        sessions.forEach(function (s) {
          var present = (s.present || []).some(function (p) { return String(p).trim().toLowerCase() === key; });
          if (present) attended++;
        });
        return { name: String(name), attended: attended, pct: total ? Math.round(attended / total * 100) : 0 };
      });
    },

    // doubt-list-organiser
    organiseDoubts: function (text) {
      var groups = {}, order = [], total = 0;
      lines(text).forEach(function (raw) {
        var idx = raw.indexOf("::"), topic = "Untagged", doubt = raw;
        if (idx !== -1) { topic = raw.slice(0, idx).trim() || "Untagged"; doubt = raw.slice(idx + 2).trim(); }
        else {
          // Also accept a single colon — "Algebra: why does x move?" —
          // when what precedes it looks like a topic (1–4 words, no
          // question mark). Plain questions stay untagged.
          var m = raw.match(/^([^:]{1,40}):\s+(\S[\s\S]*)$/);
          if (m && m[1].trim().split(/\s+/).length <= 4 && m[1].indexOf("?") === -1) {
            topic = m[1].trim() || "Untagged"; doubt = m[2].trim();
          }
        }
        if (!doubt) return;
        if (!groups[topic]) { groups[topic] = []; order.push(topic); }
        groups[topic].push(doubt); total++;
      });
      if (!total) throw new Error("Paste at least one doubt.");
      var sortedGroups = {};
      order.filter(function (t) { return t !== "Untagged"; })
        .concat(groups["Untagged"] ? ["Untagged"] : [])
        .forEach(function (t) { sortedGroups[t] = groups[t]; });
      return { groups: sortedGroups, total: total };
    },

    // study-buddy-schedule-maker
    commonSlots: function (a, b) {
      var DAYN = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };
      var ORDER = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
      function parseSlot(raw) {
        var m = /^([A-Za-z]+)\s+(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/.exec(String(raw).trim());
        var day = m && DAYN[m[1].slice(0, 3).toLowerCase()];
        if (!m || !day) throw new Error('Could not read the slot "' + raw + '". Use the format: Mon 17:00-19:00');
        var s = (+m[2]) * 60 + (+m[3]), e = (+m[4]) * 60 + (+m[5]);
        if (+m[2] > 23 || +m[4] > 23 || +m[3] > 59 || +m[5] > 59 || e <= s) {
          throw new Error('Could not read the slot "' + raw + '". Use the format: Mon 17:00-19:00');
        }
        return { day: day, start: s, end: e };
      }
      function hm(mins) { return pad2(Math.floor(mins / 60)) + ":" + pad2(mins % 60); }
      var A = (a || []).map(parseSlot), B = (b || []).map(parseSlot), out = [];
      A.forEach(function (x) {
        B.forEach(function (y) {
          if (x.day !== y.day) return;
          var s = Math.max(x.start, y.start), e = Math.min(x.end, y.end);
          if (e > s) out.push({ day: x.day, start: hm(s), end: hm(e), minutes: e - s });
        });
      });
      out.sort(function (p, q) { return (ORDER[p.day] - ORDER[q.day]) || (p.start < q.start ? -1 : 1); });
      return out;
    },

    // class-notes-sharing-index-maker
    notesIndex: function (text) {
      var subjects = {}, flagged = 0;
      lines(text).forEach(function (raw) {
        var parts = raw.split("::").map(function (s) { return s.trim(); });
        if (parts.length < 4 || !parts[0] || !parts[1] || !parts[2] || !parts[3]) { flagged++; return; }
        var subject = parts[0];
        if (!subjects[subject]) subjects[subject] = [];
        subjects[subject].push({ topic: parts[1], by: parts[2], ref: parts[3] });
      });
      Object.keys(subjects).forEach(function (s) {
        subjects[s].sort(function (a, b) { return a.topic.localeCompare(b.topic); });
      });
      return { subjects: subjects, flagged: flagged };
    },

    // teacher-feedback-form-maker
    feedbackForm: function (f) {
      f = f || {};
      // Criteria are editable: pass f.criteria as an array or a
      // newline/comma-separated string to replace the defaults.
      var criteria = ["Clarity", "Pace", "Examples", "Doubt-solving", "Materials"];
      if (f.criteria) {
        var custom = (Array.isArray(f.criteria) ? f.criteria : String(f.criteria).split(/[\n,]+/))
          .map(function (c) { return String(c).trim(); }).filter(Boolean);
        if (custom.length) criteria = custom.slice(0, 12);
      }
      var out = [
        "TEACHER FEEDBACK FORM",
        "=====================",
        "Teacher: " + (f.teacher || ""),
        "Subject: " + (f.subject || ""),
        "Class:   " + (f.className || f["class"] || ""),
        "",
        "For each point, circle one number: 1 = needs work, 5 = excellent.",
        ""
      ];
      criteria.forEach(function (c, i) {
        out.push((i + 1) + ". " + c + "   ○ 1   ○ 2   ○ 3   ○ 4   ○ 5");
      });
      out.push("", "Best thing about the class:", "__________________________________________________", "",
        "One suggestion:", "__________________________________________________");
      return out.join("\n");
    }
  };

  // ---------- UIs: Assignment & presentation help ----------

  TK.register("essay-word-count-planner", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Total word count</span><input type="number" class="tot" value="2000" min="1"></label>' +
      '<label class="fld"><span>Sections — one per line, as "Name %"</span><textarea class="secs" rows="4">Introduction 10\nBody 80\nConclusion 10</textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Plan my words</button></div>' +
      '<div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    function run() {
      try {
        var sections = lines(wrap.querySelector(".secs").value).map(function (l) {
          var m = /^(.*?)\s+(\d+(?:\.\d+)?)\s*%?$/.exec(l);
          if (!m) throw new Error('Could not read "' + l + '". Use the format: Body 80');
          return { name: m[1], pct: parseFloat(m[2]) };
        });
        var plan = F.planWords(parseFloat(wrap.querySelector(".tot").value), sections);
        out.innerHTML = statGrid(plan.map(function (s) { return [s.name + " — words", s.words]; })) +
          '<p class="note">' + plan.map(function (s) {
            return TK.esc(s.name) + ": about " + s.paragraphs + " paragraph" + (s.paragraphs === 1 ? "" : "s") + " (at ~120 words each)";
          }).join(" · ") + "</p>";
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".go").addEventListener("click", run); run();
  }, F.planWords);

  TK.register("assignment-deadline-planner", function (root) {
    var startDef = todayISO(), dlDef = toISO(Date.now() + 10 * 86400000);
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Start date</span><input type="date" class="sd" value="' + startDef + '"></label>' +
      '<label class="fld"><span>Deadline</span><input type="date" class="dl" value="' + dlDef + '"></label>' +
      '<label class="fld"><span>Task stages — one per line, in order</span><textarea class="stages" rows="5">Research\nOutline\nDraft\nEdit\nFinal check</textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Make my plan</button></div>' +
      '<div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    function run() {
      try {
        var sd = wrap.querySelector(".sd").value, dl = wrap.querySelector(".dl").value;
        var plan = F.planStages(sd, dl, lines(wrap.querySelector(".stages").value));
        var daysLeft = Math.round((parseISODate(dl) - parseISODate(todayISO())) / 86400000);
        var html = '<div class="stat-grid">' + plan.map(function (p, i) {
          return '<div class="stat"><strong>' + TK.esc(p.endISO) + "</strong><span>Finish: " + TK.esc(p.stage) + "</span></div>";
        }).join("") + "</div>";
        if (daysLeft < 3) html += '<p class="err">⚠ Less than 3 days to the deadline — start today and keep each stage short.</p>';
        else html += '<p class="note">Work backwards from the deadline: finish each stage by its date and the last day stays free for surprises.</p>';
        out.innerHTML = html;
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".go").addEventListener("click", run); run();
  }, F.planStages);

  TK.register("presentation-slide-timer", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Number of slides</span><input type="number" class="ns" value="12" min="1"></label>' +
      '<label class="fld"><span>Total minutes</span><input type="number" class="tm" value="18" min="1" step="0.5"></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Build the plan</button>' +
      '<button type="button" class="btn start">▶ Start presenting</button>' +
      '<button type="button" class="btn ghost reset">Reset timer</button></div>' +
      '<p class="note clock muted">Timer: 0:00</p>' +
      '<div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out"), clock = wrap.querySelector(".clock");
    var plan = [], elapsed = 0, timer = null;
    function render() {
      out.innerHTML = '<ol class="muted" style="line-height:1.9">' + plan.map(function (p, i) {
        var cur = timer && elapsed >= p.startSec && elapsed < p.endSec;
        return '<li data-i="' + i + '"' + (cur ? ' style="font-weight:700;color:var(--hatch-widget-text,#111)"' : "") + ">Slide " + p.slide + " — " + fmtClock(p.startSec) + "–" + fmtClock(p.endSec) + " (" + (p.endSec - p.startSec) + " sec)</li>";
      }).join("") + "</ol>";
    }
    function run() {
      try {
        plan = F.slidePlan(parseFloat(wrap.querySelector(".ns").value), parseFloat(wrap.querySelector(".tm").value));
        render();
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".go").addEventListener("click", run);
    wrap.querySelector(".start").addEventListener("click", function () {
      if (timer) { clearInterval(timer); timer = null; this.textContent = "▶ Start presenting"; render(); return; }
      this.textContent = "⏸ Pause";
      timer = setInterval(function () {
        elapsed++; clock.textContent = "Timer: " + fmtClock(elapsed); render();
      }, 1000);
    });
    wrap.querySelector(".reset").addEventListener("click", function () {
      if (timer) { clearInterval(timer); timer = null; }
      elapsed = 0; clock.textContent = "Timer: 0:00";
      wrap.querySelector(".start").textContent = "▶ Start presenting"; render();
    });
    run();
  }, F.slidePlan);

  TK.register("speech-duration-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Your speech</span><textarea class="sp" rows="8">Good morning everyone. Today I will talk about why our school garden matters. A garden teaches us patience, because seeds take time to grow. It also teaches us teamwork, because no one can water, weed and harvest alone. By the end of this term, our class hopes to grow tomatoes, spinach and marigolds, and to share the harvest with the school kitchen.</textarea></label>' +
      '<label class="fld"><span>Speaking speed</span><select class="wpm"><option value="110">Slow and clear — 110 words/min</option><option value="130" selected>Normal — 130 words/min</option><option value="150">Fast — 150 words/min</option></select></label>' +
      '<div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    function run() {
      var r = F.speechDuration(wrap.querySelector(".sp").value, parseFloat(wrap.querySelector(".wpm").value));
      out.innerHTML = statGrid([["Words", r.words], ["Speaking time", fmtClock(r.seconds)], ["Seconds", r.seconds]]);
    }
    wrap.querySelector(".sp").addEventListener("input", run);
    wrap.querySelector(".wpm").addEventListener("change", run);
    run();
  }, F.speechDuration);

  TK.register("group-project-task-splitter", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Group members — one per line</span><textarea class="mem" rows="4">Asha\nRavi\nMeera\nKiran</textarea></label>' +
      '<label class="fld"><span>Tasks — one per line, optionally "Task :: effort 1–5"</span><textarea class="tsk" rows="5">Research and notes :: 4\nDesign the slides :: 3\nWrite the report :: 5\nPractise the talk :: 2\nMake the chart :: 1</textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Split the tasks fairly</button></div>' +
      '<div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    function run() {
      try {
        var tasks = lines(wrap.querySelector(".tsk").value).map(function (l) {
          var idx = l.indexOf("::");
          if (idx === -1) return { name: l, effort: 1 };
          var num = parseInt((l.slice(idx + 2).match(/\d+/) || ["1"])[0], 10);
          return { name: l.slice(0, idx).trim(), effort: Math.max(1, Math.min(5, num || 1)) };
        });
        var r = F.splitTasks(lines(wrap.querySelector(".mem").value), tasks);
        var html = statGrid(Object.keys(r.loads).map(function (m) { return [m + " — total effort", r.loads[m]]; }));
        html += Object.keys(r.assignments).map(function (m) {
          return '<p><strong>' + TK.esc(m) + ":</strong> " + (r.assignments[m].map(function (t) {
            return TK.esc(t.name) + ' <span class="muted">(effort ' + t.effort + ")</span>";
          }).join(", ") || '<span class="muted">no tasks</span>') + "</p>";
        }).join("");
        out.innerHTML = html + '<p class="note">Big tasks were handed out first, each to whoever had the least work so far — so the effort stays balanced.</p>';
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".go").addEventListener("click", run); run();
  }, F.splitTasks);

  TK.register("assignment-cover-page-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Assignment title</span><input type="text" class="f-title" value="The Water Cycle — A Science Project"></label>' +
      '<label class="fld"><span>Subject</span><input type="text" class="f-subject" value="Science"></label>' +
      '<label class="fld"><span>Student name</span><input type="text" class="f-student" value="Asha Kumar"></label>' +
      '<label class="fld"><span>Class / roll number</span><input type="text" class="f-class" value="Class 8, Roll 12"></label>' +
      '<label class="fld"><span>Teacher</span><input type="text" class="f-teacher" value="Mrs Rao"></label>' +
      '<label class="fld"><span>School / college</span><input type="text" class="f-school" value="Sunrise Public School"></label>' +
      '<label class="fld"><span>Date</span><input type="date" class="f-date" value="' + todayISO() + '"></label>' +
      '<div class="btn-row"><button type="button" class="btn primary print">🖨 Print cover page</button>' +
      '<button type="button" class="btn ghost dl">Download .txt</button></div>' +
      '<div class="tool-out preview"></div></div>');
    root.appendChild(wrap);
    var prev = wrap.querySelector(".preview");
    function fields() {
      return {
        title: wrap.querySelector(".f-title").value, subject: wrap.querySelector(".f-subject").value,
        student: wrap.querySelector(".f-student").value, className: wrap.querySelector(".f-class").value,
        teacher: wrap.querySelector(".f-teacher").value, school: wrap.querySelector(".f-school").value,
        date: wrap.querySelector(".f-date").value
      };
    }
    function run() {
      var f = fields();
      prev.innerHTML = '<div style="text-align:center;border:2px solid currentColor;padding:2.2em 1em;margin-top:1em">' +
        '<h2 style="margin:.2em 0">' + TK.esc(f.title) + "</h2>" +
        '<p class="muted">' + TK.esc(f.subject) + "</p><hr>" +
        "<p>Submitted by<br><strong>" + TK.esc(f.student) + "</strong><br>" + TK.esc(f.className) + "</p>" +
        "<p>Submitted to<br><strong>" + TK.esc(f.teacher) + "</strong></p>" +
        "<p><strong>" + TK.esc(f.school) + "</strong><br>" + TK.esc(f.date) + "</p></div>";
    }
    wrap.querySelectorAll("input").forEach(function (i) { i.addEventListener("input", run); });
    wrap.querySelector(".print").addEventListener("click", function () { window.print(); });
    wrap.querySelector(".dl").addEventListener("click", function () { TK.downloadText(F.coverPage(fields()), "cover-page.txt"); });
    run();
  }, F.coverPage);

  TK.register("table-of-contents-maker", function (root) {
    var t = TK.textTool(root, {
      inLabel: "Headings — start main headings with # , sub-headings with ## (or indent 2 spaces); add a page like :: 12",
      rows: 7,
      actions: [{ label: "Make table of contents", run: function (txt) { return F.makeTOC(txt); } }],
      fileName: "table-of-contents"
    });
    t.input.value = "# Introduction :: 1\n## Why this topic :: 2\n# Main findings :: 4\n## Charts and data :: 6\n# Conclusion :: 9";
    t.runFirst();
  }, F.makeTOC);

  TK.register("bibliography-page-formatter", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Bibliography entries — one per line, any style</span><textarea class="bib" rows="6">Sharma, R. (2021). Rivers of India. Delhi: River Press.\nKhan, A. (2019). A short history of maps. Mumbai: Atlas Books.\nNational Geographic Society (2020). Our planet in numbers. Washington: NGS.\nIyer, P. (2022). "Rain and the monsoon", Journal of Weather Studies, 14(2), pp. 31–45.</textarea></label>' +
      '<label class="chk"><input type="checkbox" class="num"> Number the entries</label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Sort and format</button>' +
      '<button type="button" class="btn ghost dl">Download .txt</button></div>' +
      '<div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out"), lastText = "";
    function run() {
      try {
        var r = F.formatBiblio(wrap.querySelector(".bib").value);
        var num = wrap.querySelector(".num").checked;
        lastText = num ? r.entries.map(function (e, i) { return (i + 1) + ". " + e; }).join("\n") : r.wrapped;
        out.innerHTML = r.entries.map(function (e, i) {
          return '<p style="padding-left:2em;text-indent:-2em;margin:.4em 0">' + (num ? (i + 1) + ". " : "") + TK.esc(e) + "</p>";
        }).join("") + '<p class="note">' + r.entries.length + " entries, sorted A–Z with a hanging indent.</p>";
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; lastText = ""; }
    }
    wrap.querySelector(".go").addEventListener("click", run);
    wrap.querySelector(".dl").addEventListener("click", function () { if (lastText) TK.downloadText(lastText, "bibliography.txt"); });
    run();
  }, F.formatBiblio);

  // ---------- UIs: Group study & classroom ----------

  TK.register("group-study-session-planner", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Group members — one per line</span><textarea class="mem" rows="3">Asha\nRavi\nMeera</textarea></label>' +
      '<label class="fld"><span>Session length (minutes)</span><input type="number" class="tm" value="90" min="1"></label>' +
      '<label class="fld"><span>Topics — one per line</span><textarea class="top" rows="4">Fractions practice\nScience chapter 4\nMap pointing drill</textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Plan the session</button></div>' +
      '<div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    function run() {
      try {
        var total = parseFloat(wrap.querySelector(".tm").value);
        var agenda = F.sessionAgenda(lines(wrap.querySelector(".mem").value), lines(wrap.querySelector(".top").value), total);
        var at = 0, breaks = [];
        var rows = agenda.map(function (a) {
          var start = at; at += a.minutes;
          return "<tr><td>" + fmtClock(start * 60) + "–" + fmtClock(at * 60) + "</td><td>" + TK.esc(a.topic) + "</td><td>" + a.minutes + " min</td><td>" + TK.esc(a.explainer) + " explains</td></tr>";
        }).join("");
        for (var b = 50; b < total; b += 55) breaks.push(fmtClock(b * 60));
        out.innerHTML = '<table><thead><tr><th>Time</th><th>Topic</th><th>Length</th><th>Explainer</th></tr></thead><tbody>' + rows + "</tbody></table>" +
          (breaks.length ? '<p class="note">Take a 5-minute break at ' + breaks.join(", ") + " — a short stretch keeps everyone fresh.</p>" : '<p class="note">Explainers rotate, so everyone teaches one topic.</p>');
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".go").addEventListener("click", run); run();
  }, F.sessionAgenda);

  TK.register("peer-quiz-exchange-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Your name</span><input type="text" class="nm" value="Asha"></label>' +
      '<label class="fld"><span>Questions — one per line, as "Question :: Answer"</span><textarea class="qs" rows="5">What is the capital of Australia? :: Canberra\nHow many sides does a hexagon have? :: 6\nWhich gas do plants absorb? :: Carbon dioxide</textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Make the exchange</button>' +
      '<button type="button" class="btn ghost dlq">Download quiz sheet</button>' +
      '<button type="button" class="btn ghost dlk">Download answer key</button></div>' +
      '<div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out"), cur = null;
    function run() {
      try {
        var r = F.peerQuiz(wrap.querySelector(".qs").value);
        var name = wrap.querySelector(".nm").value.trim();
        cur = {
          quiz: (name ? "Quiz by " + name + "\n" : "") + r.quiz,
          key: (name ? "Answer key for " + name + "'s quiz\n" : "") + r.key
        };
        out.innerHTML = '<p><strong>Quiz sheet (give this to your partner):</strong></p><pre class="tool-out">' + TK.esc(cur.quiz) + "</pre>" +
          '<p><strong>Answer key (keep this with you):</strong></p><pre class="tool-out">' + TK.esc(cur.key) + "</pre>";
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; cur = null; }
    }
    wrap.querySelector(".go").addEventListener("click", run);
    wrap.querySelector(".dlq").addEventListener("click", function () { if (cur) TK.downloadText(cur.quiz, "quiz-sheet.txt"); });
    wrap.querySelector(".dlk").addEventListener("click", function () { if (cur) TK.downloadText(cur.key, "answer-key.txt"); });
    run();
  }, F.peerQuiz);

  TK.register("class-debate-teams-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Names — one per line</span><textarea class="nm" rows="6">Ravi\nAsha\nMeera\nKiran\nZoya\nDev\nTara\nImran</textarea></label>' +
      '<label class="fld"><span>Number of teams</span><input type="number" class="tc" value="2" min="1" max="8"></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Make the teams</button></div>' +
      '<div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    function run() {
      try {
        var teams = F.debateTeams(lines(wrap.querySelector(".nm").value), parseFloat(wrap.querySelector(".tc").value));
        out.innerHTML = teams.map(function (t) {
          return '<p><strong>Team ' + TK.esc(t.team) + "</strong></p><ul>" + t.members.map(function (m) {
            return "<li>" + TK.esc(m.name) + ' — <span class="muted">' + TK.esc(m.role) + "</span></li>";
          }).join("") + "</ul>";
        }).join("") + '<p class="note">Names are sorted A–Z and dealt out one by one, so the teams are even and the result is the same every time.</p>';
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".go").addEventListener("click", run); run();
  }, F.debateTeams);

  TK.register("seminar-attendance-tracker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Register — one name per line</span><textarea class="ros" rows="5">Asha\nRavi\nMeera\nKiran\nZoya</textarea></label>' +
      '<label class="fld"><span>Sessions — one per line, as "YYYY-MM-DD: Name1, Name2" (names present that day)</span><textarea class="ses" rows="4">2026-12-01: Asha, Ravi, Meera, Kiran\n2026-12-03: Asha, Meera, Zoya\n2026-12-05: Asha, Ravi, Meera, Kiran, Zoya</textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Count attendance</button></div>' +
      '<div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    function run() {
      try {
        var roster = lines(wrap.querySelector(".ros").value);
        if (!roster.length) throw new Error("Add the register names first.");
        var sessions = lines(wrap.querySelector(".ses").value).map(function (l) {
          var idx = l.indexOf(":");
          if (idx === -1) throw new Error('Could not read "' + l + '". Use the format: 2026-12-01: Asha, Ravi');
          return { date: l.slice(0, idx).trim(), present: l.slice(idx + 1).split(",").map(function (s) { return s.trim(); }).filter(Boolean) };
        });
        var rows = F.attendance(roster, sessions);
        var html = '<table><thead><tr><th>Name</th><th>Sessions attended</th><th>Attendance</th></tr></thead><tbody>' +
          rows.map(function (r) { return "<tr><td>" + TK.esc(r.name) + "</td><td>" + r.attended + " of " + sessions.length + "</td><td>" + r.pct + "%</td></tr>"; }).join("") + "</tbody></table>";
        html += sessions.map(function (s) {
          var absent = roster.filter(function (n) {
            return !s.present.some(function (p) { return p.toLowerCase() === n.toLowerCase(); });
          });
          return '<p class="note">' + TK.esc(s.date) + " — absent: " + (absent.length ? absent.map(TK.esc).join(", ") : "nobody 🎉") + "</p>";
        }).join("");
        out.innerHTML = html;
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".go").addEventListener("click", run); run();
  }, F.attendance);

  TK.register("doubt-list-organiser", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Your doubts — one per line, optionally "Topic :: doubt" or "Topic: doubt"</span><textarea class="db" rows="6">Maths :: Why do we flip the fraction when dividing?\nScience :: Where does the water in a dew drop come from?\nWhy is the sky blue?\nMaths :: How is a percentage different from a fraction?</textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Organise my doubts</button>' +
      '<button type="button" class="btn ghost dl">Download "to ask" checklist</button></div>' +
      '<div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out"), checklist = "";
    function run() {
      try {
        var r = F.organiseDoubts(wrap.querySelector(".db").value);
        var parts = [], chk = ["DOUBTS TO ASK", ""];
        Object.keys(r.groups).forEach(function (topic) {
          parts.push('<p><strong>' + TK.esc(topic) + "</strong></p><ol>" + r.groups[topic].map(function (d) {
            return "<li>" + TK.esc(d) + "</li>";
          }).join("") + "</ol>");
          chk.push(topic.toUpperCase());
          r.groups[topic].forEach(function (d, i) { chk.push("  [ ] " + (i + 1) + ". " + d); });
          chk.push("");
        });
        checklist = chk.join("\n");
        out.innerHTML = parts.join("") + '<p class="note">' + r.total + " doubts in " + Object.keys(r.groups).length + " group(s). Untagged doubts are kept last.</p>";
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; checklist = ""; }
    }
    wrap.querySelector(".go").addEventListener("click", run);
    wrap.querySelector(".dl").addEventListener("click", function () { if (checklist) TK.downloadText(checklist, "doubts-to-ask.txt"); });
    run();
  }, F.organiseDoubts);

  TK.register("study-buddy-schedule-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Buddy A — free slots, one per line, as "Day HH:MM-HH:MM"</span><textarea class="sa" rows="3">Mon 17:00-19:00\nWed 16:00-18:00\nSat 10:00-12:00</textarea></label>' +
      '<label class="fld"><span>Buddy B — free slots, one per line</span><textarea class="sb" rows="3">Mon 18:00-20:00\nWed 16:30-17:30\nSat 09:00-11:00</textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Find common time</button></div>' +
      '<div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    function run() {
      try {
        var common = F.commonSlots(lines(wrap.querySelector(".sa").value), lines(wrap.querySelector(".sb").value));
        if (!common.length) { out.innerHTML = '<p class="note">No overlapping free time found — try adding a weekend slot each.</p>'; return; }
        var best = common.reduce(function (a, b) { return b.minutes > a.minutes ? b : a; }, common[0]);
        out.innerHTML = '<table><thead><tr><th>Day</th><th>Common time</th><th>Length</th></tr></thead><tbody>' +
          common.map(function (s) {
            var isBest = s === best;
            return "<tr" + (isBest ? ' style="font-weight:700"' : "") + "><td>" + TK.esc(s.day) + "</td><td>" + s.start + "–" + s.end + "</td><td>" + s.minutes + " min" + (isBest ? " ⭐ best slot" : "") + "</td></tr>";
          }).join("") + "</tbody></table>";
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".go").addEventListener("click", run); run();
  }, F.commonSlots);

  TK.register("class-notes-sharing-index-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Notes shared — one per line, as "Subject :: Topic :: Shared by :: link or file name"</span><textarea class="nt" rows="5">Science :: Water cycle diagrams :: Asha :: water-cycle.pdf\nMaths :: Fractions worksheet :: Ravi :: fractions-notes.pdf\nScience :: Plant parts chart :: Meera :: plants-chart.png\nHistory :: Mughal Empire timeline</textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Build the index</button>' +
      '<button type="button" class="btn ghost dl">Download .txt index</button></div>' +
      '<div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out"), txt = "";
    function run() {
      try {
        var r = F.notesIndex(wrap.querySelector(".nt").value);
        var subjects = Object.keys(r.subjects).sort();
        if (!subjects.length && !r.flagged) throw new Error("Add at least one notes entry.");
        var parts = [], linesOut = ["CLASS NOTES INDEX", ""];
        subjects.forEach(function (s) {
          parts.push('<p><strong>' + TK.esc(s) + "</strong></p>");
          parts.push('<table><thead><tr><th>Topic</th><th>Shared by</th><th>Link / file</th></tr></thead><tbody>' +
            r.subjects[s].map(function (e) { return "<tr><td>" + TK.esc(e.topic) + "</td><td>" + TK.esc(e.by) + "</td><td>" + TK.esc(e.ref) + "</td></tr>"; }).join("") + "</tbody></table>");
          linesOut.push(s.toUpperCase());
          r.subjects[s].forEach(function (e) { linesOut.push("  - " + e.topic + " — shared by " + e.by + " (" + e.ref + ")"); });
          linesOut.push("");
        });
        txt = linesOut.join("\n");
        if (r.flagged) parts.push('<p class="err">⚠ ' + r.flagged + " entr" + (r.flagged === 1 ? "y was" : "ies were") + ' skipped — each line needs all four parts: Subject :: Topic :: Shared by :: link or file name.</p>');
        out.innerHTML = parts.join("");
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; txt = ""; }
    }
    wrap.querySelector(".go").addEventListener("click", run);
    wrap.querySelector(".dl").addEventListener("click", function () { if (txt) TK.downloadText(txt, "notes-index.txt"); });
    run();
  }, F.notesIndex);

  TK.register("teacher-feedback-form-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Teacher name</span><input type="text" class="f-teacher" value="Mrs Rao"></label>' +
      '<label class="fld"><span>Subject</span><input type="text" class="f-subject" value="Science"></label>' +
      '<label class="fld"><span>Class</span><input type="text" class="f-class" value="Class 8"></label>' +
      '<label class="fld"><span>Criteria — one per line (edit these to fit your class)</span><textarea class="f-criteria" rows="5">Clarity\nPace\nExamples\nDoubt-solving\nMaterials</textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary print">🖨 Print the form</button>' +
      '<button type="button" class="btn ghost dl">Download .txt</button></div>' +
      '<div class="tool-out"><pre class="prev"></pre></div></div>');
    root.appendChild(wrap);
    var prev = wrap.querySelector(".prev");
    function fields() {
      return { teacher: wrap.querySelector(".f-teacher").value, subject: wrap.querySelector(".f-subject").value, className: wrap.querySelector(".f-class").value, criteria: wrap.querySelector(".f-criteria").value };
    }
    function run() { prev.textContent = F.feedbackForm(fields()); }
    wrap.querySelectorAll("input").forEach(function (i) { i.addEventListener("input", run); });
    wrap.querySelector(".print").addEventListener("click", function () { window.print(); });
    wrap.querySelector(".dl").addEventListener("click", function () { TK.downloadText(F.feedbackForm(fields()), "teacher-feedback-form.txt"); });
    run();
  }, F.feedbackForm);

})();
