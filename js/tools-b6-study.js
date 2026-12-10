// ToolKaro Batch 6 — Study planning & time tools.
// All logic is pure and deterministic, exposed as the third argument to
// TK.register so tests can call it without driving the UI. Original code.
(function () {
  "use strict";

  /* ---------- date helpers (UTC-based, so results never drift by timezone) ---------- */
  function parseISO(s) {
    if (typeof s !== "string") return null;
    var m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
    return d;
  }
  function toISO(d) {
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getUTCFullYear() + "-" + p(d.getUTCMonth() + 1) + "-" + p(d.getUTCDate());
  }
  function addDaysISO(iso, days) {
    var d = parseISO(iso);
    if (!d) throw new Error("Enter a valid date (YYYY-MM-DD).");
    d.setUTCDate(d.getUTCDate() + days);
    return toISO(d);
  }
  function diffDays(fromISO, toISO_) {
    var a = parseISO(fromISO), b = parseISO(toISO_);
    if (!a || !b) throw new Error("Enter valid dates (YYYY-MM-DD).");
    return Math.round((b - a) / 86400000);
  }
  function todayISO() {
    var n = new Date();
    function p(x) { return (x < 10 ? "0" : "") + x; }
    return n.getFullYear() + "-" + p(n.getMonth() + 1) + "-" + p(n.getDate());
  }
  function prettyDate(iso) {
    var d = parseISO(iso);
    if (!d) return iso;
    var days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return days[d.getUTCDay()] + " " + d.getUTCDate() + " " + months[d.getUTCMonth()] + " " + d.getUTCFullYear();
  }
  function round2(n) { return Math.round(n * 100) / 100; }

  var F = {
    /* 1 — plan(totalMin, focus, brk) -> [{type, minutes}, ...]
       Focus blocks of `focus` minutes, short breaks of `brk` minutes between
       them, and a long break (3 × brk) after every 4th focus block. A break
       is only added when study time still remains after it. */
    plan: function (totalMin, focus, brk) {
      totalMin = Number(totalMin); focus = Number(focus); brk = Number(brk);
      if (!isFinite(totalMin) || totalMin <= 0) throw new Error("Enter the total minutes available (more than 0).");
      if (!isFinite(focus) || focus <= 0) throw new Error("Focus block length must be more than 0 minutes.");
      if (!isFinite(brk) || brk < 0) throw new Error("Break length cannot be negative.");
      totalMin = Math.floor(totalMin); focus = Math.floor(focus); brk = Math.floor(brk);
      var blocks = [], remaining = totalMin, focusCount = 0;
      while (remaining > 0) {
        var f = Math.min(focus, remaining);
        blocks.push({ type: "focus", minutes: f });
        remaining -= f; focusCount++;
        if (remaining <= 0) break;
        if (brk === 0) continue;
        var isLong = focusCount % 4 === 0;
        var b = Math.min(isLong ? brk * 3 : brk, remaining);
        // Never end the session on a break: if the break would use up all
        // the time left, skip it and let the leftover become a final focus block.
        if (b > 0 && remaining - b > 0) { blocks.push({ type: isLong ? "longbreak" : "break", minutes: b }); remaining -= b; }
      }
      return blocks;
    },

    /* 2 — buildSchedule(subjects, startISO, examISO, hoursPerDay)
       One subject per day, rotating evenly, from the start date up to
       (but not including) the exam date. -> [{date, subject, hours}, ...] */
    buildSchedule: function (subjects, startISO, examISO, hoursPerDay) {
      // Subjects may carry a difficulty/weight: "Maths :: 3", "Maths (3)",
      // or {name, weight|difficulty}. Higher weight = more days, via a
      // smooth weighted round-robin (each day goes to the subject furthest
      // behind its weighted share; equal weights = plain rotation).
      var list = (subjects || []).map(function (s) {
        if (s && typeof s === "object") {
          var w = Number(s.weight != null ? s.weight : s.difficulty);
          return { name: String(s.name || s.subject || "").trim(), weight: isFinite(w) && w > 0 ? w : 1 };
        }
        var str = String(s).trim(), m = str.match(/^(.*?)\s*(?:::|\()\s*(\d+(?:\.\d+)?)\)?\s*$/);
        if (m && m[1]) return { name: m[1].trim(), weight: Math.max(0.1, Number(m[2])) };
        return { name: str, weight: 1 };
      }).filter(function (s) { return s.name; });
      if (!list.length) throw new Error("Add at least one subject.");
      if (!parseISO(startISO)) throw new Error("Enter a valid start date.");
      if (!parseISO(examISO)) throw new Error("Enter a valid exam date.");
      var hours = Number(hoursPerDay);
      if (!isFinite(hours) || hours <= 0) throw new Error("Hours per day must be more than 0.");
      var days = diffDays(startISO, examISO);
      if (days <= 0) throw new Error("The exam date must be after the start date.");
      var totalW = list.reduce(function (a, s) { return a + s.weight; }, 0);
      var given = list.map(function () { return 0; });
      var out = [];
      for (var i = 0; i < days; i++) {
        var best = 0, bestDeficit = -Infinity;
        list.forEach(function (s, idx) {
          var deficit = s.weight / totalW * (i + 1) - given[idx];
          if (deficit > bestDeficit + 1e-9) { bestDeficit = deficit; best = idx; }
        });
        given[best]++;
        out.push({ date: addDaysISO(startISO, i), subject: list[best].name, hours: hours, weight: list[best].weight });
      }
      return out;
    },

    /* 3 — countdown(todayISO, examISO)
       -> {days, weeks, wholeWeeks, remainingDays, hours, totalHours,
           minutes, isPast, past} using plain integer maths. */
    countdown: function (today, exam) {
      if (!parseISO(today)) throw new Error("Enter a valid date for today.");
      if (!parseISO(exam)) throw new Error("Enter a valid exam date.");
      var days = diffDays(today, exam);
      var past = days < 0;
      var abs = Math.abs(days);
      return {
        days: days,
        weeks: Math.floor(abs / 7),
        wholeWeeks: Math.floor(abs / 7),
        remainingDays: abs % 7,
        hours: abs * 24,
        totalHours: abs * 24,
        minutes: abs * 24 * 60,
        isPast: past,
        past: past
      };
    },

    /* 4 — parseProgress(text) -> {total, done, remaining, pct, ...}
       A topic counts as done when its line starts with "x ", "[x]" or "[X]". */
    parseProgress: function (text) {
      var lines = String(text == null ? "" : text).split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
      var doneTopics = [], remainingTopics = [];
      lines.forEach(function (line) {
        if (/^\[x\]\s*/i.test(line) || /^x\s+/i.test(line)) {
          doneTopics.push(line.replace(/^\[x\]\s*/i, "").replace(/^x\s+/i, ""));
        } else {
          remainingTopics.push(line.replace(/^\[\s?\]\s*/, ""));
        }
      });
      var total = lines.length, done = doneTopics.length;
      return {
        total: total,
        done: done,
        remaining: total - done,
        pct: total === 0 ? 0 : Math.round(done / total * 1000) / 10,
        doneTopics: doneTopics,
        remainingTopics: remainingTopics
      };
    },

    /* 5 — reviewDates(startISO, level) -> [ISO, ...] (6 dates)
       FIXED SM-2-lite offsets (days after the date first learned):
       Again [1,2,4,7,14,30] · Good [1,3,7,14,30,60] · Easy [3,7,14,30,60,90] */
    intervals: {
      again: [1, 2, 4, 7, 14, 30],
      good: [1, 3, 7, 14, 30, 60],
      easy: [3, 7, 14, 30, 60, 90]
    },
    reviewDates: function (startISO, level) {
      if (!parseISO(startISO)) throw new Error("Enter the date you first learned this (YYYY-MM-DD).");
      var key = String(level == null ? "" : level).trim().toLowerCase();
      var table = F.intervals[key];
      if (!table) throw new Error("Confidence must be Again, Good or Easy.");
      return table.map(function (d) { return addDaysISO(startISO, d); });
    },

    /* 6 — summariseLog(text) -> {total, bySubject, byDay, errors, ...}
       Lines look like "2026-12-01, Maths, 2.5". Bad lines are collected
       in `errors`/`invalid` instead of stopping the whole summary. */
    summariseLog: function (text) {
      var bySubject = {}, byDay = {}, errors = [], entries = [], total = 0;
      String(text == null ? "" : text).split("\n").forEach(function (raw, idx) {
        var line = raw.trim();
        if (!line) return;
        var parts = line.split(",").map(function (p) { return p.trim(); });
        var hours = parts.length >= 3 ? Number(parts[parts.length - 1]) : NaN;
        var date = parts[0], subject = parts.slice(1, -1).join(", ");
        if (parts.length < 3 || !parseISO(date) || !subject || !isFinite(hours) || hours < 0) {
          errors.push("Line " + (idx + 1) + ": " + line);
          return;
        }
        total += hours;
        bySubject[subject] = round2((bySubject[subject] || 0) + hours);
        byDay[date] = round2((byDay[date] || 0) + hours);
        entries.push({ date: date, subject: subject, hours: hours });
      });
      var bestDay = null, bestDayHours = 0;
      Object.keys(byDay).forEach(function (d) { if (byDay[d] > bestDayHours) { bestDay = d; bestDayHours = byDay[d]; } });
      return {
        total: round2(total), bySubject: bySubject, byDay: byDay,
        entries: entries, errors: errors, invalid: errors,
        bestDay: bestDay, bestDayHours: bestDayHours
      };
    },

    /* 7 — buildChecklist(dateStr, topics, sessionsPerTopic?) -> text
       `topics` may be an array or a newline-separated string. */
    buildChecklist: function (dateStr, topics, sessions) {
      var list = Array.isArray(topics)
        ? topics.map(function (t) { return String(t).trim(); }).filter(Boolean)
        : String(topics == null ? "" : topics).split("\n").map(function (t) { return t.trim(); }).filter(Boolean);
      if (!list.length) throw new Error("Add at least one subject or topic.");
      var per = Math.max(1, Math.floor(Number(sessions) || 1));
      var dateLabel = dateStr ? (parseISO(String(dateStr).trim()) ? prettyDate(String(dateStr).trim()) : String(dateStr).trim()) : "";
      var TASKS = ["Recall from memory — close the book and write what you remember",
        "Solve practice questions on this topic",
        "Review your mistakes and class notes on this topic",
        "Teach it aloud — explain this topic as if to a friend, then self-test"];
      var out = ["Daily Revision Checklist" + (dateLabel ? " — " + dateLabel : ""), ""];
      list.forEach(function (topic, ti) {
        out.push(topic);
        for (var i = 1; i <= per; i++) {
          out.push("☐ " + topic + (per > 1 ? " — " + TASKS[(ti + i - 1) % TASKS.length] : " — " + TASKS[ti % TASKS.length]));
        }
        out.push("");
      });
      return out.join("\n").replace(/\n+$/, "") + "\n";
    },

    /* 8 — rank(rows, todayISO) -> [{subject, score, days, urgency, remaining, weight}, ...]
       Priority score = urgency × remaining % × weight, where
       urgency = 100 / (days to exam + 1) — sooner exams score higher.
       Rows may be objects ({subject, examDate|exam|date,
       remaining|remainingPct|syllabusRemaining|confidence, weight|marks})
       or "Subject, YYYY-MM-DD, remaining%, weight" strings.
       Confidence 1–5 (when no remaining % is given) converts to
       remaining % = (6 − confidence) / 5 × 100. */
    rank: function (rows, today) {
      if (!parseISO(today)) throw new Error("Enter a valid date for today.");
      var list = (rows || []).map(function (r, idx) {
        if (typeof r === "string") {
          var p = r.split(",").map(function (x) { return x.trim(); });
          if (p.length < 2) throw new Error("Row " + (idx + 1) + " needs at least a subject and an exam date.");
          r = { subject: p[0], examDate: p[1], remaining: p[2] === "" || p[2] == null ? null : Number(p[2]), weight: p[3] === "" || p[3] == null ? null : Number(p[3]) };
        }
        var subject = String(r.subject || r.name || "").trim();
        if (!subject) throw new Error("Every row needs a subject name.");
        var exam = r.examDate || r.exam || r.date || r.exam_date;
        if (!parseISO(exam)) throw new Error("Enter a valid exam date for " + subject + ".");
        var remaining = r.remaining != null ? Number(r.remaining)
          : r.remainingPct != null ? Number(r.remainingPct)
          : r.syllabusRemaining != null ? Number(r.syllabusRemaining)
          : r.remainingPercent != null ? Number(r.remainingPercent) : null;
        if (remaining == null || !isFinite(remaining)) {
          var conf = Number(r.confidence);
          if (isFinite(conf) && conf >= 1 && conf <= 5) remaining = (6 - conf) / 5 * 100;
          else throw new Error("Enter the syllabus % remaining (or a confidence of 1–5) for " + subject + ".");
        }
        var weight = r.weight != null ? Number(r.weight) : r.marks != null ? Number(r.marks) : 1;
        if (!isFinite(weight) || weight <= 0) weight = 1;
        var days = diffDays(today, exam);
        var clamped = Math.max(0, days);
        var urgency = 100 / (clamped + 1);
        var score = Math.round(urgency * remaining * weight * 10000) / 10000;
        return { subject: subject, score: score, days: days, urgency: Math.round(urgency * 10000) / 10000, remaining: remaining, weight: weight, examDate: exam };
      });
      list.sort(function (a, b) { return b.score - a.score || a.days - b.days || a.subject.localeCompare(b.subject); });
      return list;
    }
  };

  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(p[1]) + "</strong><span>" + TK.esc(p[0]) + "</span></div>";
    }).join("") + "</div>";
  }
  function errHtml(e) { return '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }

  /* ================= 1. Study Session Planner ================= */
  TK.register("study-session-planner", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Topic you are studying</span><input type="text" class="f-topic" value="Physics — Thermodynamics"></label>' +
      '<label class="fld"><span>Total minutes available</span><input type="number" class="f-total" value="120" min="1"></label>' +
      '<label class="fld"><span>Focus block length (minutes)</span><input type="number" class="f-focus" value="25" min="1"></label>' +
      '<label class="fld"><span>Break length (minutes)</span><input type="number" class="f-break" value="5" min="0"></label>' +
      '<label class="fld"><span>Start time</span><input type="time" class="f-start" value="09:00"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function fmtTime(mins) {
      var m = ((mins % 1440) + 1440) % 1440;
      var h = Math.floor(m / 60), mm = m % 60;
      return (h < 10 ? "0" : "") + h + ":" + (mm < 10 ? "0" : "") + mm;
    }
    function update() {
      try {
        var topic = wrap.querySelector(".f-topic").value.trim();
        var blocks = F.plan(parseFloat(wrap.querySelector(".f-total").value), parseFloat(wrap.querySelector(".f-focus").value), parseFloat(wrap.querySelector(".f-break").value));
        var sp = (wrap.querySelector(".f-start").value || "09:00").split(":");
        var clock = (parseInt(sp[0], 10) || 0) * 60 + (parseInt(sp[1], 10) || 0);
        var focusTotal = 0, rows = "";
        blocks.forEach(function (b, i) {
          var start = clock; clock += b.minutes;
          if (b.type === "focus") focusTotal += b.minutes;
          var label = b.type === "focus" ? "Focus" + (topic ? " — " + topic : "") : b.type === "longbreak" ? "Long break" : "Break";
          rows += "<p>" + (i + 1) + ". <strong>" + TK.esc(fmtTime(start)) + "–" + TK.esc(fmtTime(clock)) + "</strong> · " + TK.esc(label) + " (" + b.minutes + " min)</p>";
        });
        out.innerHTML = statGrid([["Focus time", focusTotal + " min"], ["Blocks", blocks.filter(function (b) { return b.type === "focus"; }).length], ["Finishes at", fmtTime(clock)]]) + rows;
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelectorAll("input").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }, F.plan);

  /* ================= 2. Revision Timetable Generator ================= */
  TK.register("revision-timetable-generator", function (root) {
    var t = todayISO(), exam = addDaysISO(t, 14);
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Subjects (one per line — add :: weight for harder subjects, e.g. Maths :: 3 gets about 3× the days of a weight-1 subject)</span><textarea class="f-subjects" rows="5">Maths :: 2\nPhysics\nChemistry\nBiology</textarea></label>' +
      '<label class="fld"><span>Start date</span><input type="date" class="f-start" value="' + t + '"></label>' +
      '<label class="fld"><span>Exam date</span><input type="date" class="f-exam" value="' + exam + '"></label>' +
      '<label class="fld"><span>Hours per day</span><input type="number" class="f-hours" value="3" min="0.5" step="0.5"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var subjects = wrap.querySelector(".f-subjects").value.split("\n");
        var sched = F.buildSchedule(subjects, wrap.querySelector(".f-start").value, wrap.querySelector(".f-exam").value, parseFloat(wrap.querySelector(".f-hours").value));
        var total = sched.reduce(function (s, r) { return s + r.hours; }, 0);
        out.innerHTML = statGrid([["Study days", sched.length], ["Total hours", total], ["Subjects", subjects.filter(function (s) { return s.trim(); }).length]]) +
          sched.map(function (r) { return "<p><strong>" + TK.esc(prettyDate(r.date)) + "</strong> · " + TK.esc(r.subject) + " — " + r.hours + " hrs</p>"; }).join("") +
          '<p class="note">Days are shared out by weight: a subject with :: 2 gets about twice as many days as a weight-1 subject, spread evenly through the plan (no weights = plain rotation). The exam day itself is left free.</p>';
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelectorAll("input,textarea").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }, F.buildSchedule);

  /* ================= 3. Exam Countdown Calculator ================= */
  TK.register("exam-countdown-calculator", function (root) {
    var t = todayISO(), exam = addDaysISO(t, 21);
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Today</span><input type="date" class="f-today" value="' + t + '"></label>' +
      '<label class="fld"><span>Exam date</span><input type="date" class="f-exam" value="' + exam + '"></label>' +
      '<label class="fld"><span>Weekly rest day (not counted as a study day)</span><select class="f-rest">' +
      '<option value="-1">No rest day</option><option value="0" selected>Sunday</option><option value="1">Monday</option><option value="2">Tuesday</option><option value="3">Wednesday</option><option value="4">Thursday</option><option value="5">Friday</option><option value="6">Saturday</option></select></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var today = wrap.querySelector(".f-today").value, examD = wrap.querySelector(".f-exam").value;
        var c = F.countdown(today, examD);
        if (c.isPast) {
          out.innerHTML = '<p class="big">That date has passed — it was ' + Math.abs(c.days) + (Math.abs(c.days) === 1 ? " day" : " days") + ' ago.</p><p class="muted">Pick a future exam date to see your countdown.</p>';
          return;
        }
        var rest = parseInt(wrap.querySelector(".f-rest").value, 10);
        var studyDays = 0;
        for (var i = 0; i < c.days; i++) {
          var d = parseISO(addDaysISO(today, i));
          if (rest < 0 || d.getUTCDay() !== rest) studyDays++;
        }
        out.innerHTML = '<p class="big"><strong>' + c.days + "</strong> " + (c.days === 1 ? "day" : "days") + " to go</p>" +
          statGrid([["Whole weeks", c.wholeWeeks], ["Extra days", c.remainingDays], ["Hours left", c.hours.toLocaleString("en-IN")], ["Study days left", studyDays]]);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelectorAll("input,select").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }, F.countdown);

  /* ================= 4. Syllabus Progress Tracker ================= */
  TK.register("syllabus-progress-tracker", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Topics (one per line — start finished topics with "x " or "[x]")</span>' +
      '<textarea class="f-text" rows="9">[x] Number systems\nx Algebra basics\nQuadratic equations\nTrigonometry intro\nProbability\nStatistics</textarea></label>' +
      '<label class="fld"><span>Your pace (topics finished per day)</span><input type="number" class="f-pace" value="1" min="0.1" step="0.1"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var p = F.parseProgress(wrap.querySelector(".f-text").value);
        if (p.total === 0) { out.innerHTML = '<p class="err">⚠ Add at least one topic, one per line.</p>'; return; }
        var pace = parseFloat(wrap.querySelector(".f-pace").value);
        var finish = "";
        if (isFinite(pace) && pace > 0 && p.remaining > 0) {
          finish = "<p>At " + pace + " topic(s) a day, you should finish by <strong>" + TK.esc(prettyDate(addDaysISO(todayISO(), Math.ceil(p.remaining / pace)))) + "</strong>.</p>";
        } else if (p.remaining === 0) {
          finish = "<p>All topics are done — nice work.</p>";
        }
        out.innerHTML = '<p class="big"><strong>' + p.pct + "%</strong> complete</p>" +
          statGrid([["Done", p.done], ["Remaining", p.remaining], ["Total topics", p.total]]) + finish;
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelectorAll("input,textarea").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }, F.parseProgress);

  /* ================= 5. Spaced Repetition Scheduler ================= */
  TK.register("spaced-repetition-scheduler", function (root) {
    var t = todayISO();
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Topic</span><input type="text" class="f-topic" value="Cell Biology — Mitosis"></label>' +
      '<label class="fld"><span>Date first learned</span><input type="date" class="f-start" value="' + t + '"></label>' +
      '<label class="fld"><span>How well do you remember it?</span><select class="f-level">' +
      '<option value="Again">Again — I mostly forgot it</option><option value="Good" selected>Good — I remembered most of it</option><option value="Easy">Easy — I knew it well</option></select></label>' +
      '<div class="tool-out out"></div>' +
      '<p class="note">Review gaps used: Again 1, 2, 4, 7, 14, 30 days · Good 1, 3, 7, 14, 30, 60 days · Easy 3, 7, 14, 30, 60, 90 days.</p></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var topic = wrap.querySelector(".f-topic").value.trim();
        var dates = F.reviewDates(wrap.querySelector(".f-start").value, wrap.querySelector(".f-level").value);
        out.innerHTML = '<p class="big">Next 6 reviews' + (topic ? " for <strong>" + TK.esc(topic) + "</strong>" : "") + "</p>" +
          dates.map(function (d, i) { return "<p>Review " + (i + 1) + ": <strong>" + TK.esc(prettyDate(d)) + "</strong> <span class=\"muted\">(" + TK.esc(d) + ")</span></p>"; }).join("");
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelectorAll("input,select").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }, F.reviewDates);

  /* ================= 6. Study Hours Tracker ================= */
  TK.register("study-hours-tracker", function (root) {
    var lines = [];
    for (var i = 6; i >= 0; i--) {
      var d = addDaysISO(todayISO(), -i);
      lines.push(d + ", Maths, " + (i % 3 + 1));
      if (i % 2 === 0) lines.push(d + ", Physics, 1.5");
    }
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Study log (one line per session: date, subject, hours)</span>' +
      '<textarea class="f-text" rows="9">' + TK.esc(lines.join("\n")) + "</textarea></label>" +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var s = F.summariseLog(wrap.querySelector(".f-text").value);
        if (s.entries.length === 0 && s.errors.length === 0) { out.innerHTML = '<p class="err">⚠ Add at least one log line, like "2026-12-01, Maths, 2".</p>'; return; }
        var subj = Object.keys(s.bySubject).sort().map(function (k) { return "<p>" + TK.esc(k) + ": <strong>" + s.bySubject[k] + " hrs</strong></p>"; }).join("");
        var days = Object.keys(s.byDay).sort().map(function (k) { return "<p>" + TK.esc(prettyDate(k)) + ": <strong>" + s.byDay[k] + " hrs</strong></p>"; }).join("");
        out.innerHTML = statGrid([["Total hours", s.total], ["Subjects", Object.keys(s.bySubject).length], ["Days studied", Object.keys(s.byDay).length], ["Best day", s.bestDay ? prettyDate(s.bestDay) + " (" + s.bestDayHours + " hrs)" : "—"]]) +
          "<p><strong>By subject</strong></p>" + subj + "<p><strong>By day</strong></p>" + days +
          (s.errors.length ? '<p class="err">⚠ Skipped ' + s.errors.length + " line(s) I could not read:<br>" + s.errors.map(TK.esc).join("<br>") + "</p>" : "");
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelector(".f-text").addEventListener("input", update);
    update();
  }, F.summariseLog);

  /* ================= 7. Daily Revision Checklist Maker ================= */
  TK.register("daily-revision-checklist-maker", function (root) {
    var t = todayISO();
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Date</span><input type="date" class="f-date" value="' + t + '"></label>' +
      '<label class="fld"><span>Subjects or topics (one per line)</span><textarea class="f-topics" rows="5">Maths — Quadratic equations\nPhysics — Thermodynamics\nChemistry — Periodic table</textarea></label>' +
      '<label class="fld"><span>Sessions per topic</span><input type="number" class="f-sessions" value="2" min="1" max="10"></label>' +
      '<div class="btn-row"><button type="button" class="btn primary f-make">Make checklist</button>' +
      '<button type="button" class="btn ghost f-dl">Download .txt</button></div>' +
      '<label class="fld"><span>Your checklist (tick boxes off as you print or copy it)</span><textarea class="f-out" rows="11" readonly></textarea></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var outEl = wrap.querySelector(".f-out"), msg = wrap.querySelector(".out");
    function build() {
      try {
        var text = F.buildChecklist(wrap.querySelector(".f-date").value, wrap.querySelector(".f-topics").value.split("\n"), parseFloat(wrap.querySelector(".f-sessions").value));
        outEl.value = text; msg.innerHTML = "";
        return text;
      } catch (e) { outEl.value = ""; msg.innerHTML = errHtml(e); return ""; }
    }
    wrap.querySelector(".f-make").addEventListener("click", build);
    wrap.querySelectorAll("input,textarea").forEach(function (el) { if (el !== outEl) el.addEventListener("input", build); });
    wrap.querySelector(".f-dl").addEventListener("click", function () {
      var text = outEl.value || build();
      if (text) { TK.downloadText(text, "revision-checklist-" + (wrap.querySelector(".f-date").value || "today") + ".txt"); TK.toast("Checklist downloaded"); }
    });
    build();
  }, F.buildChecklist);

  /* ================= 8. Subject Priority Ranker ================= */
  TK.register("subject-priority-ranker", function (root) {
    var t = todayISO();
    var example = [
      "Maths, " + addDaysISO(t, 5) + ", 70, 100",
      "Physics, " + addDaysISO(t, 12) + ", 40, 100",
      "Chemistry, " + addDaysISO(t, 8) + ", 85, 80",
      "Biology, " + addDaysISO(t, 20) + ", 30, 80"
    ].join("\n");
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>One subject per line: subject, exam date, syllabus % remaining, weight (marks)</span>' +
      '<textarea class="f-rows" rows="6">' + TK.esc(example) + "</textarea></label>" +
      '<p class="note">Priority score = urgency × syllabus % remaining × weight, where urgency = 100 ÷ (days to exam + 1). A sooner exam, more syllabus left and higher marks all push a subject up the list.</p>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var lines = wrap.querySelector(".f-rows").value.split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
        if (!lines.length) { out.innerHTML = '<p class="err">⚠ Add at least one subject line.</p>'; return; }
        var ranked = F.rank(lines, todayISO());
        out.innerHTML = '<p class="big">Study these first</p>' + ranked.map(function (r, i) {
          return "<p><strong>" + (i + 1) + ". " + TK.esc(r.subject) + "</strong> — score " + r.score +
            ' <span class="muted">(score = urgency ' + r.urgency + " × " + r.remaining + "% left × weight " + r.weight +
            "; exam " + TK.esc(prettyDate(r.examDate)) + ", " + r.days + " days away; urgency = 100 ÷ (days + 1))</span></p>";
        }).join("");
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelector(".f-rows").addEventListener("input", update);
    update();
  }, F.rank);
})();
