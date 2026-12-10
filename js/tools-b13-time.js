// ToolKaro Batch 13 — Time, dates & everyday conversions.
// Every tool registers a render function plus a pure `logic` value
// (callable, with helpers attached) so smoke tests can verify known
// answers without the DOM. ALL date logic takes explicit input dates —
// nothing reads "today" — so every result is deterministic.
// Original code, no external assets.
(function () {
  "use strict";

  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function makeLogic(main, extra) {
    var fn = function () { return main.apply(null, arguments); };
    Object.keys(extra || {}).forEach(function (k) { fn[k] = extra[k]; });
    return fn;
  }
  function statGridHTML(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(String(p[1])) + "</strong><span>" + TK.esc(String(p[0])) + "</span></div>";
    }).join("") + "</div>";
  }
  function tableHTML(headers, bodyRows) {
    return '<table class="inv-table"><thead><tr>' + headers.map(function (h) { return "<th>" + TK.esc(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + bodyRows.map(function (r) {
        return "<tr>" + r.map(function (c) { return "<td>" + TK.esc(String(c == null ? "" : c)) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
  }
  // Generic shell: note + caller-supplied fields + live result box.
  function shell(root, note, fieldsHTML, run) {
    var wrap = TK.el('<div class="b13-tool">' + (note ? '<p class="note">' + note + "</p>" : "") +
      '<div class="calc-fields">' + fieldsHTML + '</div><div class="b13-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".b13-out");
    function go() {
      try { out.innerHTML = run(wrap); }
      catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelectorAll("input,select,textarea").forEach(function (el) {
      el.addEventListener("input", go); el.addEventListener("change", go);
    });
    go();
    return { wrap: wrap, out: out, run: go };
  }
  function val(wrap, cls) { var el = wrap.querySelector("." + cls); return el ? el.value : ""; }
  function num(wrap, cls) { return parseFloat(val(wrap, cls)); }

  // ── Date helpers (UTC only, explicit dates only) ───────────
  var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  function parseDate(s, label) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s == null ? "" : s).trim());
    if (!m) throw new Error((label || "Date") + " must be a date in YYYY-MM-DD form — for example 2026-01-05.");
    var y = +m[1], mo = +m[2], d = +m[3];
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
      throw new Error((label || "Date") + " (" + s + ") is not a real calendar date — check the day and month.");
    }
    return dt;
  }
  function fmtDate(dt) {
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return dt.getUTCFullYear() + "-" + p(dt.getUTCMonth() + 1) + "-" + p(dt.getUTCDate());
  }
  function daysBetween(a, b) { return Math.round((b - a) / 86400000); }
  function addDays(dt, n) { return new Date(dt.getTime() + n * 86400000); }
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  // Add whole years, clamping 29 Feb to 28 Feb in non-leap years.
  function addYears(dt, years) {
    var y = dt.getUTCFullYear() + years, mo = dt.getUTCMonth(), d = dt.getUTCDate();
    if (mo === 1 && d === 29 && !isLeap(y)) d = 28;
    return new Date(Date.UTC(y, mo, d));
  }
  // Exact age as years/months/days from dob to onDate (both explicit).
  function ageYMD(dobStr, onStr) {
    var dob = parseDate(dobStr, "Date of birth"), on = parseDate(onStr, "Date");
    if (on < dob) throw new Error("The date must not be before the date of birth.");
    var years = on.getUTCFullYear() - dob.getUTCFullYear();
    var anchor = addYears(dob, years);
    if (anchor > on) { years--; anchor = addYears(dob, years); }
    var months = (on.getUTCFullYear() - anchor.getUTCFullYear()) * 12 + (on.getUTCMonth() - anchor.getUTCMonth());
    var anchor2 = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + months, Math.min(anchor.getUTCDate(), 28)));
    // Recompute the month anchor safely day-by-day via a clamped addMonths:
    anchor2 = addMonthsClamped(anchor, months);
    if (anchor2 > on) { months--; anchor2 = addMonthsClamped(anchor, months); }
    var days = daysBetween(anchor2, on);
    return { years: years, months: months, days: days };
  }
  function addMonthsClamped(dt, months) {
    var total = dt.getUTCFullYear() * 12 + dt.getUTCMonth() + months;
    var y = Math.floor(total / 12), mo = total - y * 12;
    var dim = [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo];
    return new Date(Date.UTC(y, mo, Math.min(dt.getUTCDate(), dim)));
  }
  function countWords(t) { return ((String(t || "").match(/\S+/g)) || []).length; }

  // ═══════════════ 1. Semester Week Finder ═══════════════
  // NOT the ISO week number (see Week Number Calculator): teaching weeks
  // are counted from a semester start date, and break days that fall
  // before the target date do not count towards the teaching week.
  // breaks: [{start:"YYYY-MM-DD", end:"YYYY-MM-DD", label?}] inclusive.
  function semesterWeek(input) {
    input = input || {};
    var start = parseDate(input.start, "Semester start date");
    var target = parseDate(input.date, "Date to check");
    if (target < start) throw new Error("The date to check is before the semester start — pick a date on or after the first day of semester.");
    var breaks = input.breaks || [];
    if (!Array.isArray(breaks)) throw new Error("Breaks must be a list of {start, end} date ranges.");
    var parsed = breaks.map(function (b, i) {
      var bs = parseDate(b && b.start, "Break " + (i + 1) + " start"), be = parseDate(b && b.end, "Break " + (i + 1) + " end");
      if (be < bs) throw new Error("Break " + (i + 1) + " ends before it starts — swap its start and end dates.");
      return { start: bs, end: be, label: (b && b.label) || ("Break " + (i + 1)) };
    });
    parsed.sort(function (a, b) { return a.start - b.start; });
    for (var i = 1; i < parsed.length; i++) {
      if (parsed[i].start <= parsed[i - 1].end) throw new Error("Breaks " + i + " and " + (i + 1) + " overlap — merge them into one break.");
    }
    var diff = daysBetween(start, target);
    var inBreak = null, breakDaysBefore = 0;
    parsed.forEach(function (b) {
      if (target >= b.start && target <= b.end) inBreak = b;
      var lo = Math.max(b.start.getTime(), start.getTime()), hi = Math.min(b.end.getTime(), addDays(target, -1).getTime());
      if (hi >= lo) breakDaysBefore += Math.round((hi - lo) / 86400000) + 1;
    });
    var calendarWeek = Math.floor(diff / 7) + 1;
    if (inBreak) {
      return { isBreak: true, breakLabel: inBreak.label, teachingWeek: null, dayOfTeachingWeek: null,
        calendarWeek: calendarWeek, daysSinceStart: diff, breakDaysBefore: breakDaysBefore };
    }
    var effective = diff - breakDaysBefore;
    return { isBreak: false, breakLabel: null, teachingWeek: Math.floor(effective / 7) + 1,
      dayOfTeachingWeek: (effective % 7) + 1, calendarWeek: calendarWeek,
      daysSinceStart: diff, breakDaysBefore: breakDaysBefore };
  }
  function parseBreakLines(text) {
    return String(text || "").split("\n").map(function (l) { return l.trim(); }).filter(Boolean).map(function (l, i) {
      var parts = l.split(",").map(function (p) { return p.trim(); });
      var range = (parts[0] || "").split(/\s+to\s+|\s*-\s*(?=\d)/i);
      // Accept "YYYY-MM-DD to YYYY-MM-DD, Label" — split on " to " first.
      var m = /^(\d{4}-\d{2}-\d{2})\s+to\s+(\d{4}-\d{2}-\d{2})$/.exec(parts[0] || "");
      if (!m) throw new Error("Break line " + (i + 1) + " must look like 2026-01-12 to 2026-01-18, Mid-semester break.");
      return { start: m[1], end: m[2], label: parts[1] || ("Break " + (i + 1)) };
    });
  }

  TK.register("semester-week-finder", function (root) {
    shell(root,
      "Teaching weeks are counted from <strong>your semester start date</strong> — not the ISO week of the year (that is the Week Number Calculator). " +
      "Whole break days before the date you check are skipped, so the first teaching day after a one-week break is still in the next teaching week, not two weeks on. " +
      "Working: calendar days since start − break days before the date = teaching days; teaching week = ⌊teaching days ÷ 7⌋ + 1.",
      '<label class="fld"><span>Semester start date (first teaching day)</span><input type="date" class="f-start" value="2026-01-05"></label>' +
      '<label class="fld"><span>Date to check</span><input type="date" class="f-date" value="2026-01-26"></label>' +
      '<label class="fld"><span>Breaks — one per line: start to end, label</span><textarea class="f-breaks" rows="3">2026-01-12 to 2026-01-18, Mid-semester break</textarea></label>',
      function (wrap) {
        var r = semesterWeek({ start: val(wrap, "f-start"), date: val(wrap, "f-date"), breaks: parseBreakLines(val(wrap, "f-breaks")) });
        if (r.isBreak) return statGridHTML([["Status", "On a break"], ["Break", r.breakLabel], ["Calendar week of semester", r.calendarWeek], ["Days since start", r.daysSinceStart]]) +
          '<p class="note">This date falls inside ' + TK.esc(r.breakLabel) + ", so it has no teaching week number.</p>";
        return statGridHTML([["Teaching week", r.teachingWeek], ["Day of teaching week", r.dayOfTeachingWeek], ["Calendar week of semester", r.calendarWeek], ["Break days skipped", r.breakDaysBefore]]);
      });
  }, makeLogic(semesterWeek, { semesterWeek: semesterWeek, parseBreakLines: parseBreakLines }));

  // ═══════════════ 2. Age for Exam Eligibility Checker ═══════════════
  // NOT just an age calculator: it compares the age ON a user-entered
  // cutoff date against user-entered minimum / maximum age rules.
  // Assumption (stated in the UI): maxAge is a hard cap on exact age —
  // the candidate must not have passed the maxAge-th birthday… see notes:
  // precisely, age on the cutoff must be >= minAge years and <= maxAge
  // years exactly (ageYMD compared against (maxAge,0,0)).
  function examEligibility(input) {
    input = input || {};
    var dob = parseDate(input.dob, "Date of birth");
    var cutoff = parseDate(input.cutoffDate, "Cutoff date");
    if (cutoff < dob) throw new Error("The cutoff date is before the date of birth — check both dates.");
    var hasMin = input.minAge != null && input.minAge !== "", hasMax = input.maxAge != null && input.maxAge !== "";
    if (!hasMin && !hasMax) throw new Error("Enter at least one age rule — a minimum age, a maximum age, or both.");
    var minAge = hasMin ? Number(input.minAge) : null, maxAge = hasMax ? Number(input.maxAge) : null;
    if (hasMin && (!isFinite(minAge) || minAge < 0 || Math.floor(minAge) !== minAge)) throw new Error("Minimum age must be a whole number of years, 0 or more — for example 18.");
    if (hasMax && (!isFinite(maxAge) || maxAge < 0 || Math.floor(maxAge) !== maxAge)) throw new Error("Maximum age must be a whole number of years, 0 or more — for example 25.");
    if (hasMin && hasMax && minAge > maxAge) throw new Error("Minimum age (" + minAge + ") is greater than maximum age (" + maxAge + ") — swap them or fix the rules.");
    var age = ageYMD(input.dob, input.cutoffDate);
    var reasons = [], daysUntilEligible = 0, daysOverLimit = 0, marginDays = null;
    if (hasMin) {
      var minDate = addYears(dob, minAge);
      if (cutoff < minDate) { reasons.push("Too young: turns " + minAge + " on " + fmtDate(minDate) + ", after the cutoff."); daysUntilEligible = daysBetween(cutoff, minDate); }
      else marginDays = daysBetween(minDate, cutoff);
    }
    if (hasMax) {
      var maxDate = addYears(dob, maxAge);
      if (cutoff > maxDate) { reasons.push("Over the maximum: passed the age-" + maxAge + " limit date " + fmtDate(maxDate) + "."); daysOverLimit = daysBetween(maxDate, cutoff); }
      else { var toMax = daysBetween(cutoff, maxDate); marginDays = marginDays == null ? toMax : Math.min(marginDays, toMax); }
    }
    var eligible = reasons.length === 0;
    if (!eligible) marginDays = -(daysUntilEligible + daysOverLimit);
    return { age: age, eligible: eligible, status: eligible ? "Eligible" : "Not eligible", reasons: reasons,
      daysUntilEligible: daysUntilEligible, daysOverLimit: daysOverLimit, marginDays: marginDays,
      minDate: hasMin ? fmtDate(addYears(dob, minAge)) : null, maxDate: hasMax ? fmtDate(addYears(dob, maxAge)) : null };
  }

  TK.register("exam-age-eligibility-checker", function (root) {
    shell(root,
      "The Age Calculator only tells you an age. This checker compares your age <strong>on the exam's cutoff date</strong> against the exam's own minimum and maximum age rules and gives a clear Eligible / Not eligible answer with the margin in days. " +
      "Assumption: the maximum is a hard cap on exact age — you must not have passed your maximum-age birthday by the cutoff. Always confirm against the official exam notice, which is the final word.",
      '<label class="fld"><span>Date of birth</span><input type="date" class="f-dob" value="2008-06-15"></label>' +
      '<label class="fld"><span>Exam cutoff date (age is worked out on this date)</span><input type="date" class="f-cut" value="2026-06-15"></label>' +
      '<label class="fld"><span>Minimum age in years (blank = no minimum)</span><input type="number" class="f-min" value="18" min="0" step="1"></label>' +
      '<label class="fld"><span>Maximum age in years (blank = no maximum)</span><input type="number" class="f-max" value="25" min="0" step="1"></label>',
      function (wrap) {
        var minV = val(wrap, "f-min"), maxV = val(wrap, "f-max");
        var r = examEligibility({ dob: val(wrap, "f-dob"), cutoffDate: val(wrap, "f-cut"),
          minAge: minV === "" ? null : parseFloat(minV), maxAge: maxV === "" ? null : parseFloat(maxV) });
        var html = statGridHTML([["Age on cutoff", r.age.years + "y " + r.age.months + "m " + r.age.days + "d"], ["Result", r.status], ["Margin (days)", r.marginDays]]);
        if (r.reasons.length) html += '<p class="note">' + r.reasons.map(TK.esc).join(" ") + "</p>";
        else html += '<p class="note">Age on the cutoff = cutoff date − date of birth, counted in full years, months and days. Margin = days to the nearest limit you could cross.</p>';
        return html;
      });
  }, makeLogic(examEligibility, { examEligibility: examEligibility, ageYMD: ageYMD }));

  // ═══════════════ 3. Days Until Birthday Calculator ═══════════════
  // Next birthday strictly from an explicit "as of" date.
  // 29 Feb birthdays are observed on 28 Feb in non-leap years.
  function observedBirthday(dob, year) {
    var mo = dob.getUTCMonth(), d = dob.getUTCDate();
    if (mo === 1 && d === 29 && !isLeap(year)) d = 28;
    return new Date(Date.UTC(year, mo, d));
  }
  function daysUntilBirthday(input) {
    input = input || {};
    var dob = parseDate(input.dob, "Date of birth");
    var asOf = parseDate(input.asOf, "As-of date");
    if (asOf < dob) throw new Error("The as-of date is before the date of birth — check both dates.");
    var next = observedBirthday(dob, asOf.getUTCFullYear());
    if (next < asOf) next = observedBirthday(dob, asOf.getUTCFullYear() + 1);
    var days = daysBetween(asOf, next);
    return { daysUntil: days, nextBirthday: fmtDate(next), turningAge: next.getUTCFullYear() - dob.getUTCFullYear(),
      weekday: WEEKDAYS[next.getUTCDay()], isToday: days === 0 };
  }

  TK.register("days-until-birthday-calculator", function (root) {
    shell(root,
      "Counts from the <strong>as-of date you enter</strong> to the next birthday — it never silently uses today, so the answer only changes when you change a date. " +
      "Working: find this year's birthday on or after the as-of date; if it has passed, use next year's. Leap-day (29 February) birthdays are observed on 28 February in non-leap years.",
      '<label class="fld"><span>Date of birth</span><input type="date" class="f-dob" value="2000-06-15"></label>' +
      '<label class="fld"><span>As-of date (count from here)</span><input type="date" class="f-asof" value="2026-06-01"></label>',
      function (wrap) {
        var r = daysUntilBirthday({ dob: val(wrap, "f-dob"), asOf: val(wrap, "f-asof") });
        return statGridHTML([["Days to go", r.daysUntil], ["Next birthday", r.nextBirthday], ["Day of the week", r.weekday], ["Turning age", r.turningAge]]) +
          (r.isToday ? '<p class="note">The as-of date <strong>is</strong> the birthday — 0 days to go.</p>' : "");
      });
  }, makeLogic(daysUntilBirthday, { daysUntilBirthday: daysUntilBirthday }));

  // ═══════════════ 4. Time Zone Meeting Planner (Student) ═══════════════
  // NOT a one-to-one converter (see Time Zone Converter): it takes a
  // meeting set in the FIRST participant's zone and builds a table for
  // every participant, scoring how friendly the time is for each.
  function zoneOffsetMinutes(instant, tz) {
    var parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(instant);
    var p = {}; parts.forEach(function (x) { p[x.type] = x.value; });
    var asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    return Math.round((asUTC - Math.floor(instant.getTime() / 1000) * 1000) / 60000);
  }
  function zonedToUTC(dateStr, timeStr, tz) {
    var d = parseDate(dateStr, "Meeting date");
    var tm = /^(\d{2}):(\d{2})$/.exec(String(timeStr || "").trim());
    if (!tm || +tm[1] > 23 || +tm[2] > 59) throw new Error("Meeting time must be in 24-hour HH:MM form — for example 14:00.");
    var guess = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), +tm[1], +tm[2]);
    var off = zoneOffsetMinutes(new Date(guess), tz);
    var utc = guess - off * 60000;
    var off2 = zoneOffsetMinutes(new Date(utc), tz); // settle DST edges
    if (off2 !== off) utc = guess - off2 * 60000;
    return new Date(utc);
  }
  function formatInZone(instant, tz) {
    var parts = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short" }).formatToParts(instant);
    var p = {}; parts.forEach(function (x) { p[x.type] = x.value; });
    return { date: p.year + "-" + p.month + "-" + p.day, time: p.hour + ":" + p.minute, weekday: p.weekday };
  }
  function friendliness(startHour) {
    if (startHour >= 9 && startHour < 18) return { label: "Good", points: 100 };
    if ((startHour >= 7 && startHour < 9) || (startHour >= 18 && startHour < 22)) return { label: "Okay", points: 60 };
    return { label: "Hard", points: 20 };
  }
  function planMeeting(input) {
    input = input || {};
    var parts = input.participants || [];
    if (!Array.isArray(parts) || parts.length < 2) throw new Error("Add at least two participants — a meeting planner needs more than one time zone to compare.");
    parts.forEach(function (p, i) {
      if (!p || !String(p.name || "").trim()) throw new Error("Participant " + (i + 1) + " has no name — give every participant a name.");
      try { new Intl.DateTimeFormat("en-US", { timeZone: String(p.tz || "") }); }
      catch (e) { throw new Error("Participant " + (i + 1) + " (" + p.name + ") has an unknown time zone \"" + (p.tz || "") + "\" — use an IANA name like Asia/Kolkata or America/New_York."); }
    });
    var duration = Number(input.durationMinutes == null ? 60 : input.durationMinutes);
    if (!isFinite(duration) || duration <= 0 || duration > 720) throw new Error("Duration must be between 1 and 720 minutes.");
    var startUTC = zonedToUTC(input.date, input.time, parts[0].tz);
    var endUTC = new Date(startUTC.getTime() + duration * 60000);
    var rows = parts.map(function (p) {
      var s = formatInZone(startUTC, p.tz), e = formatInZone(endUTC, p.tz);
      var startHour = +s.time.slice(0, 2) + (+s.time.slice(3, 5)) / 60;
      var f = friendliness(startHour);
      return { name: p.name, tz: p.tz, localDate: s.date, localStart: s.time, localEnd: e.time, weekday: s.weekday, label: f.label, points: f.points };
    });
    var overall = round2(rows.reduce(function (a, r) { return a + r.points; }, 0) / rows.length);
    return { rows: rows, overallScore: overall, startUTC: startUTC.toISOString(), durationMinutes: duration };
  }
  function parseParticipantLines(text) {
    return String(text || "").split("\n").map(function (l) { return l.trim(); }).filter(Boolean).map(function (l, i) {
      var idx = l.lastIndexOf(",");
      if (idx < 0) throw new Error("Participant line " + (i + 1) + " must look like: Asha, Asia/Kolkata");
      return { name: l.slice(0, idx).trim(), tz: l.slice(idx + 1).trim() };
    });
  }

  TK.register("time-zone-meeting-planner", function (root) {
    shell(root,
      "The Time Zone Converter converts <strong>one</strong> time between two zones. This planner sets a meeting in the <strong>first participant's</strong> zone and builds the whole table — local start and end for everyone, scored Good (09:00–18:00), Okay (07:00–09:00 or 18:00–22:00) or Hard (overnight / very early). " +
      "Daylight-saving rules come from the browser's IANA time-zone data for the exact meeting date you enter.",
      '<label class="fld"><span>Meeting date</span><input type="date" class="f-date" value="2026-01-15"></label>' +
      '<label class="fld"><span>Meeting time (24-hour, in the first participant\'s zone)</span><input type="text" class="f-time" value="14:00"></label>' +
      '<label class="fld"><span>Duration (minutes)</span><input type="number" class="f-dur" value="60" min="1" max="720" step="1"></label>' +
      '<label class="fld"><span>Participants — one per line: Name, IANA zone (first line sets the meeting)</span><textarea class="f-parts" rows="4">Asha, Asia/Kolkata\nBen, Europe/London\nCara, America/New_York</textarea></label>',
      function (wrap) {
        var r = planMeeting({ date: val(wrap, "f-date"), time: val(wrap, "f-time"), durationMinutes: num(wrap, "f-dur"), participants: parseParticipantLines(val(wrap, "f-parts")) });
        return statGridHTML([["Overall friendliness score", r.overallScore + " / 100"], ["Participants", r.rows.length]]) +
          tableHTML(["Name", "Zone", "Local date", "Starts", "Ends", "Verdict"], r.rows.map(function (x) { return [x.name, x.tz, x.weekday + " " + x.localDate, x.localStart, x.localEnd, x.label]; }));
      });
  }, makeLogic(planMeeting, { planMeeting: planMeeting, parseParticipantLines: parseParticipantLines, zonedToUTC: zonedToUTC }));

  // ═══════════════ 5. Shoe Size Converter ═══════════════
  // Standard published size charts (the common US/UK/EU/CM table used by
  // major footwear brands; individual brands vary by a few millimetres).
  var SHOE_MEN = [
    [6, 5.5, 38.5, 23.7], [6.5, 6, 39, 24.1], [7, 6.5, 40, 24.5], [7.5, 7, 40.5, 24.9],
    [8, 7.5, 41, 25.4], [8.5, 8, 42, 25.7], [9, 8.5, 42.5, 26.0], [9.5, 9, 43, 26.5],
    [10, 9.5, 44, 27.0], [10.5, 10, 44.5, 27.4], [11, 10.5, 45, 27.8], [12, 11.5, 46, 28.7], [13, 12.5, 47.5, 29.5]
  ].map(function (r) { return { us: r[0], uk: r[1], eu: r[2], cm: r[3] }; });
  var SHOE_WOMEN = [
    [5, 3, 35.5, 22.0], [5.5, 3.5, 36, 22.4], [6, 4, 36.5, 22.9], [6.5, 4.5, 37.5, 23.3],
    [7, 5, 38, 23.7], [7.5, 5.5, 38.5, 24.1], [8, 6, 39, 24.5], [8.5, 6.5, 40, 24.9],
    [9, 7, 40.5, 25.4], [9.5, 7.5, 41, 25.7], [10, 8, 42, 26.0], [11, 9, 43, 26.9]
  ].map(function (r) { return { us: r[0], uk: r[1], eu: r[2], cm: r[3] }; });
  function convertShoe(input) {
    input = input || {};
    var table = input.gender === "women" ? SHOE_WOMEN : input.gender === "men" ? SHOE_MEN : null;
    if (!table) throw new Error("Choose men or women — shoe charts are different for each.");
    var system = String(input.system || "").toLowerCase();
    if (["us", "uk", "eu", "cm"].indexOf(system) < 0) throw new Error("Choose the system your known size is in: US, UK, EU or foot length in cm.");
    var v = Number(input.value);
    if (!isFinite(v) || v <= 0) throw new Error("Enter your known size as a number — for example US 9 or 26 for cm.");
    var row = null;
    if (system === "cm") {
      row = table.filter(function (r) { return r.cm >= v; })[0] || null;
      if (!row) throw new Error("A foot of " + v + " cm is larger than this chart covers (up to " + table[table.length - 1].cm + " cm) — check the measurement.");
      if (v < table[0].cm - 0.5) throw new Error("A foot of " + v + " cm is smaller than this chart covers (from " + table[0].cm + " cm) — check the measurement.");
    } else {
      row = table.filter(function (r) { return r[system] === v; })[0] || null;
      if (!row) throw new Error("Size " + v + " (" + system.toUpperCase() + ") is not a standard size on this chart — standard " + system.toUpperCase() + " sizes here run " + table[0][system] + " to " + table[table.length - 1][system] + " in the steps shown in the table in the notes.");
    }
    return { us: row.us, uk: row.uk, eu: row.eu, cm: row.cm, gender: input.gender };
  }

  TK.register("shoe-size-converter", function (root) {
    shell(root,
      "Converts between US, UK and EU shoe sizes and foot length in cm on the standard published chart used by most major brands. " +
      "Entering a foot length picks the first size whose chart length is at least your foot — the usual fit rule. Brands vary by a few millimetres, so treat the result as the size to try first, not a guarantee.",
      '<label class="fld"><span>Chart</span><select class="f-gender"><option value="men" selected>Men</option><option value="women">Women</option></select></label>' +
      '<label class="fld"><span>Your known size is in</span><select class="f-system"><option value="us" selected>US</option><option value="uk">UK</option><option value="eu">EU</option><option value="cm">Foot length (cm)</option></select></label>' +
      '<label class="fld"><span>Your size</span><input type="number" class="f-value" value="9" step="any"></label>',
      function (wrap) {
        var r = convertShoe({ gender: val(wrap, "f-gender"), system: val(wrap, "f-system"), value: num(wrap, "f-value") });
        return statGridHTML([["US", r.us], ["UK", r.uk], ["EU", r.eu], ["Foot length (cm)", r.cm]]);
      });
  }, makeLogic(convertShoe, { convertShoe: convertShoe, men: SHOE_MEN, women: SHOE_WOMEN }));

  // ═══════════════ 6. Clothing Size Converter ═══════════════
  // Standard published letter-size charts. Clothing sizes are
  // brand-variable guidance only — stated in the UI and the notes.
  var CLOTH_MEN = [
    { letter: "XS", us: "XS", uk: "XS", eu: 44, chest: "86-91" }, { letter: "S", us: "S", uk: "S", eu: 46, chest: "91-97" },
    { letter: "M", us: "M", uk: "M", eu: 48, chest: "97-102" }, { letter: "L", us: "L", uk: "L", eu: 50, chest: "102-107" },
    { letter: "XL", us: "XL", uk: "XL", eu: 52, chest: "107-112" }, { letter: "XXL", us: "XXL", uk: "XXL", eu: 54, chest: "112-117" }
  ];
  var CLOTH_WOMEN = [
    { letter: "XS", us: "0-2", uk: "4-6", eu: 32, bust: "78-82" }, { letter: "S", us: "4-6", uk: "8-10", eu: 36, bust: "82-90" },
    { letter: "M", us: "8-10", uk: "12-14", eu: 40, bust: "90-98" }, { letter: "L", us: "12-14", uk: "16-18", eu: 44, bust: "98-106" },
    { letter: "XL", us: "16-18", uk: "20-22", eu: 48, bust: "106-114" }, { letter: "XXL", us: "20-22", uk: "24-26", eu: 52, bust: "114-122" }
  ];
  function convertClothing(input) {
    input = input || {};
    var isWomen = input.gender === "women";
    var table = input.gender === "women" ? CLOTH_WOMEN : input.gender === "men" ? CLOTH_MEN : null;
    if (!table) throw new Error("Choose men or women — clothing charts are different for each.");
    var from = String(input.from || "").toLowerCase();
    var measureKey = isWomen ? "bust" : "chest";
    if (["letter", "eu", "us", "uk", "cm"].indexOf(from) < 0) throw new Error("Choose what you are converting from: letter size, EU, US, UK, or chest/bust in cm.");
    var row = null;
    if (from === "letter") {
      var want = String(input.value || "").trim().toUpperCase();
      row = table.filter(function (r) { return r.letter === want; })[0] || null;
      if (!row) throw new Error("\"" + (input.value || "") + "\" is not a letter size on this chart — use XS, S, M, L, XL or XXL.");
    } else if (from === "cm") {
      var cm = Number(input.value);
      if (!isFinite(cm) || cm <= 0) throw new Error("Enter the chest/bust measurement in cm as a number — for example 94.");
      row = table.filter(function (r) { var p = r[measureKey].split("-"); return cm >= +p[0] && cm <= +p[1]; })[0] || null;
      if (!row) throw new Error("A measurement of " + cm + " cm is outside this chart (" + table[0][measureKey].split("-")[0] + "–" + table[table.length - 1][measureKey].split("-")[1] + " cm) — check the measurement.");
    } else if (from === "eu") {
      var eu = Number(input.value);
      // EU sizes between chart steps map to the nearest chart row at or below the gap midpoint.
      row = table.filter(function (r) { return r.eu === eu; })[0] || null;
      if (!row) { // accept the paired step used by some brands (e.g. women's EU 34, 38, 42…)
        var sorted = table.slice().sort(function (a, b) { return a.eu - b.eu; });
        for (var i = 0; i < sorted.length - 1 && !row; i++) {
          var mid = (sorted[i].eu + sorted[i + 1].eu) / 2;
          if (eu > sorted[i].eu && eu < sorted[i + 1].eu) row = eu <= mid ? sorted[i] : sorted[i + 1];
        }
      }
      if (!row) throw new Error("EU size " + input.value + " is not on this chart — chart EU sizes run " + table[0].eu + " to " + table[table.length - 1].eu + ".");
    } else { // us / uk may be ranges for women
      var w = String(input.value || "").trim().toUpperCase();
      row = table.filter(function (r) { return String(r[from]).toUpperCase() === w; })[0] || null;
      if (!row) throw new Error("\"" + (input.value || "") + "\" is not a " + from.toUpperCase() + " size on this chart — see the chart values in the result of a letter-size conversion.");
    }
    var out = { letter: row.letter, us: row.us, uk: row.uk, eu: row.eu, gender: input.gender };
    out[measureKey] = row[measureKey];
    return out;
  }

  TK.register("clothing-size-converter", function (root) {
    shell(root,
      "Converts tops between letter sizes, EU, US and UK sizes and a chest (men) or bust (women) measurement in cm, on a standard published chart. " +
      "<strong>Clothing sizes vary a lot between brands</strong> — use this as guidance and always check the brand's own size guide and your measurement before ordering.",
      '<label class="fld"><span>Chart</span><select class="f-gender"><option value="men" selected>Men (chest)</option><option value="women">Women (bust)</option></select></label>' +
      '<label class="fld"><span>Convert from</span><select class="f-from"><option value="letter" selected>Letter size (XS–XXL)</option><option value="eu">EU size</option><option value="us">US size</option><option value="uk">UK size</option><option value="cm">Chest / bust (cm)</option></select></label>' +
      '<label class="fld"><span>Your size or measurement</span><input type="text" class="f-value" value="M"></label>',
      function (wrap) {
        var gender = val(wrap, "f-gender");
        var r = convertClothing({ gender: gender, from: val(wrap, "f-from"), value: val(wrap, "f-value") });
        var measure = gender === "women" ? r.bust : r.chest;
        return statGridHTML([["Letter", r.letter], ["EU", r.eu], ["US", r.us], ["UK", r.uk], [(gender === "women" ? "Bust" : "Chest") + " (cm)", measure]]) +
          "<p><strong>Bottoms / trousers (waist):</strong> waist in inches is the US trouser size; in cm divide by 2.54. EU trouser size ≈ US waist + 16. Quick table — 28 in = 71 cm ≈ EU 44 · 30 in = 76 cm ≈ EU 46 · 32 in = 81 cm ≈ EU 48 · 34 in = 86 cm ≈ EU 50 · 36 in = 91 cm ≈ EU 52. Brand fits vary; measure your waist at the navel and check the brand chart.</p>";
      });
  }, makeLogic(convertClothing, { convertClothing: convertClothing, men: CLOTH_MEN, women: CLOTH_WOMEN }));

  // ═══════════════ 7. Paper Size Guide Finder ═══════════════
  // ISO 216 A and B series plus common North American sizes, mm.
  var PAPER = [
    ["A0", 841, 1189], ["A1", 594, 841], ["A2", 420, 594], ["A3", 297, 420], ["A4", 210, 297],
    ["A5", 148, 210], ["A6", 105, 148], ["A7", 74, 105], ["A8", 52, 74],
    ["B4", 250, 353], ["B5", 176, 250], ["B6", 125, 176],
    ["Letter", 216, 279], ["Legal", 216, 356], ["Tabloid", 279, 432]
  ].map(function (r) { return { name: r[0], widthMm: r[1], heightMm: r[2] }; });
  function paperRow(r, orientation) {
    return { name: r.name, widthMm: r.widthMm, heightMm: r.heightMm, areaMm2: r.widthMm * r.heightMm,
      areaCm2: round2(r.widthMm * r.heightMm / 100), ratio: Math.round((r.heightMm / r.widthMm) * 1000) / 1000, orientation: orientation || "portrait" };
  }
  function findPaper(input) {
    input = input || {};
    if (input.name != null && String(input.name).trim() !== "") {
      var want = String(input.name).trim().toUpperCase();
      var hit = PAPER.filter(function (r) { return r.name.toUpperCase() === want; })[0];
      if (!hit) throw new Error("Unknown paper size \"" + input.name + "\" — this guide covers A0–A8, B4–B6, Letter, Legal and Tabloid.");
      return paperRow(hit);
    }
    var w = Number(input.widthMm), h = Number(input.heightMm);
    if (!isFinite(w) || !isFinite(h) || w <= 0 || h <= 0) throw new Error("Enter a paper name, or a width and height in millimetres — for example 210 and 297.");
    var orientation = w <= h ? "portrait" : "landscape";
    var sw = Math.min(w, h), sh = Math.max(w, h);
    var exact = PAPER.filter(function (r) { return r.widthMm === sw && r.heightMm === sh; })[0];
    if (exact) return paperRow(exact, orientation);
    var best = null, bestScore = Infinity;
    PAPER.forEach(function (r) { var s = Math.abs(r.widthMm - sw) + Math.abs(r.heightMm - sh); if (s < bestScore) { bestScore = s; best = r; } });
    var out = paperRow(best, orientation); out.exact = false; out.nearest = true;
    out.askedWidthMm = w; out.askedHeightMm = h;
    return out;
  }

  TK.register("paper-size-guide-finder", function (root) {
    shell(root,
      "Look up a paper size by name (A0–A8, B4–B6, Letter, Legal, Tabloid) or type a width and height in mm to find the matching — or nearest — standard size. " +
      "Working: area = width × height; the A series keeps the √2 ≈ 1.414 ratio, so halving the long side gives the next size down. (The PDF Page Size tool instead reads the sizes inside an actual PDF file.)",
      '<label class="fld"><span>Paper name (leave blank to search by size)</span><input type="text" class="f-name" value="A4"></label>' +
      '<label class="fld"><span>Width (mm)</span><input type="number" class="f-w" value="" step="any"></label>' +
      '<label class="fld"><span>Height (mm)</span><input type="number" class="f-h" value="" step="any"></label>',
      function (wrap) {
        var name = val(wrap, "f-name");
        var r = findPaper(name.trim() ? { name: name } : { widthMm: num(wrap, "f-w"), heightMm: num(wrap, "f-h") });
        return statGridHTML([["Size", r.name], ["Dimensions (mm)", r.widthMm + " × " + r.heightMm], ["Area (cm²)", r.areaCm2], ["Long ÷ short ratio", r.ratio], ["Orientation", r.orientation]]) +
          (r.nearest ? '<p class="note">No exact standard size matches those dimensions — this is the nearest one.</p>' : "");
      });
  }, makeLogic(findPaper, { findPaper: findPaper, sizes: PAPER }));

  // ═══════════════ 8. Typing Speed Tester ═══════════════
  // Pure scoring: position-by-position comparison. Gross WPM uses all
  // typed characters; net WPM uses correct characters only (5 chars = 1 word).
  function scoreTyping(input) {
    input = input || {};
    var target = String(input.target == null ? "" : input.target);
    var typed = String(input.typed == null ? "" : input.typed);
    var seconds = Number(input.seconds);
    if (!target) throw new Error("There is no target text — type or paste the text you are copying first.");
    if (!typed) throw new Error("Nothing typed yet — type the target text, then enter the time it took.");
    if (!isFinite(seconds) || seconds <= 0) throw new Error("Time taken must be more than 0 seconds — enter the seconds the attempt took.");
    var correct = 0, n = Math.min(target.length, typed.length);
    for (var i = 0; i < n; i++) if (typed[i] === target[i]) correct++;
    var errors = typed.length - correct;
    var minutes = seconds / 60;
    var accuracy = round2(correct / typed.length * 100);
    return { charsTyped: typed.length, correctChars: correct, errors: errors, accuracy: accuracy,
      grossWpm: round2((typed.length / 5) / minutes), netWpm: round2((correct / 5) / minutes), seconds: seconds };
  }

  TK.register("typing-speed-tester", function (root) {
    var sh = shell(root,
      "Type the target text in the second box — <strong>timing starts on your first keystroke and stops automatically when you have typed the full target</strong>, and the seconds box fills itself (you can still type a time in by hand). " +
      "Working: one \"word\" = 5 characters. Gross WPM = (all characters typed ÷ 5) ÷ minutes. Net WPM = (correct characters ÷ 5) ÷ minutes. Accuracy = correct characters ÷ characters typed × 100. Characters are compared position by position, so one early slip can mark the letters after it wrong until you realign.",
      '<label class="fld"><span>Target text</span><textarea class="f-target" rows="3">The quick brown fox jumps over the lazy dog.</textarea></label>' +
      '<label class="fld"><span>What you typed</span><textarea class="f-typed" rows="3">The quick brown fox jumps over the lazy dog.</textarea></label>' +
      '<label class="fld"><span>Time taken (seconds) — auto-filled by the in-page timer</span><input type="number" class="f-secs" value="30" min="0" step="any"></label>',
      function (wrap) {
        var r = scoreTyping({ target: val(wrap, "f-target"), typed: val(wrap, "f-typed"), seconds: num(wrap, "f-secs") });
        return statGridHTML([["Net speed", r.netWpm + " wpm"], ["Gross speed", r.grossWpm + " wpm"], ["Accuracy", r.accuracy + "%"], ["Errors", r.errors]]);
      });
    // Keystroke-driven timing: start on the first input event in the
    // typed box, stop when its length reaches the target's length.
    var typedEl = sh.wrap.querySelector(".f-typed"), secsEl = sh.wrap.querySelector(".f-secs"), startAt = null;
    typedEl.addEventListener("input", function () {
      var target = sh.wrap.querySelector(".f-target").value;
      if (startAt == null && typedEl.value.length > 0) startAt = Date.now();
      if (startAt != null && typedEl.value.length >= target.length && target.length > 0) {
        secsEl.value = Math.max(1, Math.round((Date.now() - startAt) / 1000));
        startAt = null;
        secsEl.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
  }, makeLogic(scoreTyping, { scoreTyping: scoreTyping }));

  // ═══════════════ 9. Words Per Minute Reading and Typing ═══════════════
  // Combined assessor: a separately timed reading passage AND a typing
  // test, reported side by side. (Reading Speed Tester alone covers
  // reading only; Typing Speed Tester alone covers typing only — this
  // tool's typing half reuses the same scoring, see notes.)
  function readingLabel(wpm) { return wpm < 150 ? "steady" : wpm <= 250 ? "typical" : wpm <= 400 ? "fast" : "skimming — check understanding"; }
  function assessWpm(input) {
    input = input || {};
    var words = countWords(input.passage);
    if (!words) throw new Error("There is no reading passage — paste the passage you read first.");
    var rSecs = Number(input.readingSeconds);
    if (!isFinite(rSecs) || rSecs <= 0) throw new Error("Reading time must be more than 0 seconds — enter the seconds the reading took.");
    var readingWpm = round2(words / (rSecs / 60));
    var typing = scoreTyping({ target: input.target, typed: input.typed, seconds: input.typingSeconds });
    return { reading: { words: words, seconds: rSecs, wpm: readingWpm, label: readingLabel(readingWpm) },
      typing: typing, averageWpm: round2((readingWpm + typing.netWpm) / 2) };
  }

  TK.register("words-per-minute-reading-and-typing", function (root) {
    var sh2 = shell(root,
      "One combined check-up: use the <strong>Start reading / Finished reading</strong> buttons to time the reading in-page, and type the target text — typing timing starts on your first keystroke and stops at the full target, filling the seconds box itself. " +
      "Reading WPM = passage words ÷ reading minutes. Typing is scored exactly as in the Typing Speed Tester (net WPM from correct characters). The average shown is just the mean of reading WPM and net typing WPM — a summary, not a standard measure.",
      '<label class="fld"><span>Reading passage</span><textarea class="f-passage" rows="3">One two three four five six seven eight nine ten.</textarea></label>' +
      '<label class="fld"><span>Reading time (seconds)</span><input type="number" class="f-rsecs" value="30" min="0" step="any"></label>' +
      '<label class="fld"><span>Typing target text</span><textarea class="f-target" rows="2">The quick brown fox jumps over the lazy dog.</textarea></label>' +
      '<label class="fld"><span>What you typed</span><textarea class="f-typed" rows="2">The quick brown fox jumps over the lazy dog.</textarea></label>' +
      '<label class="fld"><span>Typing time (seconds)</span><input type="number" class="f-tsecs" value="30" min="0" step="any"></label>',
      function (wrap) {
        var r = assessWpm({ passage: val(wrap, "f-passage"), readingSeconds: num(wrap, "f-rsecs"),
          target: val(wrap, "f-target"), typed: val(wrap, "f-typed"), typingSeconds: num(wrap, "f-tsecs") });
        return statGridHTML([["Reading speed", r.reading.wpm + " wpm (" + r.reading.label + ")"], ["Typing net speed", r.typing.netWpm + " wpm"], ["Typing accuracy", r.typing.accuracy + "%"], ["Simple average (not a standard measure)", r.averageWpm + " wpm"]]);
      });
    var btnRow = TK.el('<div class="btn-row"><button type="button" class="btn primary f-rstart">Start reading</button><button type="button" class="btn ghost f-rstop">Finished reading</button></div>');
    sh2.wrap.querySelector(".calc-fields").appendChild(btnRow);
    var readStart = null;
    btnRow.querySelector(".f-rstart").addEventListener("click", function () { readStart = Date.now(); TK.toast("Reading timer started — click Finished reading when done"); });
    btnRow.querySelector(".f-rstop").addEventListener("click", function () {
      if (readStart == null) { TK.toast("Click Start reading first"); return; }
      var rs = sh2.wrap.querySelector(".f-rsecs"); rs.value = Math.max(1, Math.round((Date.now() - readStart) / 1000)); readStart = null;
      rs.dispatchEvent(new Event("input", { bubbles: true }));
    });
    var tEl = sh2.wrap.querySelector(".f-typed"), tsEl = sh2.wrap.querySelector(".f-tsecs"), tStart = null;
    tEl.addEventListener("input", function () {
      var target = sh2.wrap.querySelector(".f-target").value;
      if (tStart == null && tEl.value.length > 0) tStart = Date.now();
      if (tStart != null && tEl.value.length >= target.length && target.length > 0) {
        tsEl.value = Math.max(1, Math.round((Date.now() - tStart) / 1000)); tStart = null;
        tsEl.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
  }, makeLogic(assessWpm, { assessWpm: assessWpm, scoreTyping: scoreTyping }));

  // ═══════════════ 10. Countdown Poster Data Maker ═══════════════
  // Poster-ready numbers/text from two explicit dates — unlike the live
  // Countdown Timer and the study-specific Exam Countdown Calculator.
  function countdownPoster(input) {
    input = input || {};
    var title = String(input.title == null ? "" : input.title).trim();
    if (!title) throw new Error("Give the countdown a title — for example Board Exams or My Birthday.");
    var from = parseDate(input.fromDate, "From (reference) date");
    var target = parseDate(input.targetDate, "Target date");
    var days = daysBetween(from, target);
    var past = days < 0, abs = Math.abs(days);
    var cal = past ? ageYMD(input.targetDate, input.fromDate) : ageYMD(input.fromDate, input.targetDate);
    var weeks = Math.floor(abs / 7), remDays = abs % 7;
    var lines = past
      ? [title.toUpperCase(), abs + (abs === 1 ? " DAY SINCE" : " DAYS SINCE"), weeks + (weeks === 1 ? " week" : " weeks") + " and " + remDays + (remDays === 1 ? " day" : " days") + " ago", cal.years + "y " + cal.months + "m " + cal.days + "d ago"]
      : [title.toUpperCase(), abs + (abs === 1 ? " DAY TO GO" : " DAYS TO GO"), weeks + (weeks === 1 ? " week" : " weeks") + " and " + remDays + (remDays === 1 ? " day" : " days") + " to go", cal.years + "y " + cal.months + "m " + cal.days + "d to go", (abs * 24) + " hours to go"];
    return { title: title, days: days, isPast: past, weeks: weeks, remainderDays: remDays,
      months: cal.years * 12 + cal.months, calendarRemainderDays: cal.days, hours: abs * 24, lines: lines, posterText: lines.join("\n") };
  }

  TK.register("countdown-poster-data-maker", function (root) {
    var shellObj = shell(root,
      "Makes the <strong>words and numbers for a countdown poster</strong> from two dates you enter — days to go, weeks and days, calendar months and days, and hours — ready to copy into any design tool. " +
      "It is not a live ticking timer (that is the Countdown Timer) and it is not study-specific (that is the Exam Countdown Calculator). If the target has passed, it switches to \"days since\".",
      '<label class="fld"><span>Countdown title</span><input type="text" class="f-title" value="Science Fair"></label>' +
      '<label class="fld"><span>From (reference) date</span><input type="date" class="f-from" value="2026-01-01"></label>' +
      '<label class="fld"><span>Target date</span><input type="date" class="f-target" value="2026-04-11"></label>' +
      '<div class="btn-row"><button type="button" class="btn ghost b13-copy">Copy poster text</button></div>',
      function (wrap) {
        var r = countdownPoster({ title: val(wrap, "f-title"), fromDate: val(wrap, "f-from"), targetDate: val(wrap, "f-target") });
        return statGridHTML([["Days", r.days], ["Weeks + days", r.weeks + "w " + r.remainderDays + "d"], ["Calendar months + days", r.months + "m " + r.calendarRemainderDays + "d"], ["Hours", r.hours]]) +
          '<label class="fld"><span>Poster text</span><textarea class="b13-poster" rows="5" readonly>' + TK.esc(r.posterText) + "</textarea></label>";
      });
    shellObj.wrap.querySelector(".b13-copy").addEventListener("click", function () {
      var ta = shellObj.wrap.querySelector(".b13-poster");
      if (ta && navigator.clipboard) navigator.clipboard.writeText(ta.value);
      TK.toast("Copied to clipboard");
    });
    var posterBtn = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download poster as PNG</button></div>');
    posterBtn.querySelector("button").addEventListener("click", function () {
      try {
        var r = countdownPoster({ title: val(shellObj.wrap, "f-title"), fromDate: val(shellObj.wrap, "f-from"), targetDate: val(shellObj.wrap, "f-target") });
        var cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1350;
        var ctx = cv.getContext("2d");
        ctx.fillStyle = "#14213D"; ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.fillStyle = "#FCA311"; ctx.textAlign = "center";
        ctx.font = "700 64px Arial"; ctx.fillText(r.title.toUpperCase().slice(0, 24), 540, 300);
        ctx.fillStyle = "#FFFFFF"; ctx.font = "800 300px Arial";
        ctx.fillText(String(Math.abs(r.days)), 540, 640);
        ctx.font = "700 72px Arial"; ctx.fillText(r.isPast ? "DAYS SINCE" : "DAYS TO GO", 540, 760);
        ctx.font = "400 48px Arial"; ctx.fillStyle = "#E5E5E5";
        ctx.fillText(r.weeks + " weeks and " + r.remainderDays + " days", 540, 900);
        ctx.fillText(r.hours.toLocaleString("en-IN") + " hours", 540, 980);
        cv.toBlob(function (b) { if (b) TK.download(b, "countdown-poster.png"); });
      } catch (e) { TK.toast(e.message); }
    });
    shellObj.wrap.appendChild(posterBtn);
  }, makeLogic(countdownPoster, { countdownPoster: countdownPoster }));

  // ═══════════════ 11. Random Team Maker ═══════════════
  // Seeded, skill-balanced teams. NOT the Random Picker (chance picks)
  // or the Class Debate Teams Maker (For/Against debate roles): members
  // carry a skill level and a snake draft balances team totals.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeTeams(input) {
    input = input || {};
    var members = input.members || [];
    if (!Array.isArray(members) || members.length < 2) throw new Error("Add at least two members — each with a name and a skill level.");
    var seen = {};
    members.forEach(function (m, i) {
      if (!m || !String(m.name || "").trim()) throw new Error("Member " + (i + 1) + " has no name.");
      var key = String(m.name).trim().toLowerCase();
      if (seen[key]) throw new Error("The name \"" + m.name + "\" appears twice — names must be unique so teams are unambiguous.");
      seen[key] = 1;
      if (!isFinite(Number(m.skill))) throw new Error("Skill for " + m.name + " must be a number — for example 7.");
    });
    var teamCount = Number(input.teamCount);
    if (!isFinite(teamCount) || Math.floor(teamCount) !== teamCount || teamCount < 1) throw new Error("Number of teams must be a whole number, 1 or more.");
    if (teamCount > members.length) throw new Error("You cannot have more teams (" + teamCount + ") than members (" + members.length + ") — every team needs at least one member.");
    var seed = input.seed == null ? 42 : Number(input.seed);
    if (!isFinite(seed)) throw new Error("Seed must be a number — the same seed always makes the same teams.");
    var rand = mulberry32(Math.floor(seed));
    // Shuffle first (seeded), then stable-sort by skill descending: the
    // shuffle only breaks ties between equal skills, reproducibly.
    var pool = members.map(function (m) { return { name: String(m.name).trim(), skill: Number(m.skill) }; });
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp; }
    pool.sort(function (a, b) { return b.skill - a.skill; });
    var teams = [];
    for (var t = 0; t < teamCount; t++) teams.push({ members: [], totalSkill: 0 });
    pool.forEach(function (m, idx) {
      var round = Math.floor(idx / teamCount), pos = idx % teamCount;
      var ti = round % 2 === 0 ? pos : teamCount - 1 - pos; // snake draft
      teams[ti].members.push(m.name); teams[ti].totalSkill += m.skill;
    });
    teams.forEach(function (tm) { tm.averageSkill = tm.members.length ? round2(tm.totalSkill / tm.members.length) : 0; });
    var totals = teams.map(function (tm) { return tm.totalSkill; });
    return { teams: teams, spread: round2(Math.max.apply(null, totals) - Math.min.apply(null, totals)), seed: Math.floor(seed) };
  }
  function parseMemberLines(text) {
    return String(text || "").split("\n").map(function (l) { return l.trim(); }).filter(Boolean).map(function (l, i) {
      var idx = l.lastIndexOf(",");
      if (idx < 0) throw new Error("Member line " + (i + 1) + " must look like: Asha, 8 (name, skill).");
      return { name: l.slice(0, idx).trim(), skill: Number(l.slice(idx + 1).trim()) };
    });
  }

  TK.register("random-team-maker", function (root) {
    shell(root,
      "Splits a group into <strong>skill-balanced</strong> teams: members are sorted by skill and dealt out in a snake draft (team 1, 2, 3, then 3, 2, 1…), so strong and weaker players spread evenly — unlike the Random Picker, which is pure chance, and the Class Debate Teams Maker, which assigns debate roles. " +
      "The seed only breaks ties between equal skills; the same list, team count and seed always give the same teams.",
      '<label class="fld"><span>Members — one per line: Name, skill (any number, higher = stronger)</span><textarea class="f-members" rows="6">Asha, 10\nBen, 9\nCara, 8\nDev, 7\nEsha, 6\nFarhan, 5</textarea></label>' +
      '<label class="fld"><span>Number of teams</span><input type="number" class="f-count" value="2" min="1" step="1"></label>' +
      '<label class="fld"><span>Seed (same seed = same teams)</span><input type="number" class="f-seed" value="42" step="1"></label>',
      function (wrap) {
        var r = makeTeams({ members: parseMemberLines(val(wrap, "f-members")), teamCount: num(wrap, "f-count"), seed: num(wrap, "f-seed") });
        return statGridHTML([["Teams", r.teams.length], ["Skill spread (strongest − weakest team)", r.spread]]) +
          tableHTML(["Team", "Members", "Total skill", "Average skill"], r.teams.map(function (tm, i) { return ["Team " + (i + 1), tm.members.join(", "), tm.totalSkill, tm.averageSkill]; }));
      });
  }, makeLogic(makeTeams, { makeTeams: makeTeams, parseMemberLines: parseMemberLines, mulberry32: mulberry32 }));

  // ═══════════════ 12. Dice and Coin Fairness Tester ═══════════════
  // Chi-square goodness-of-fit against equal expected counts — NOT the
  // Dice Roller (which rolls) or Dice/Coin Probability calculators
  // (which give theoretical chances for future rolls).
  // Critical values at 5% significance, standard chi-square table:
  // df 1 = 3.841, df 5 = 11.070.
  var CHI_CRITICAL_5 = { 1: 3.841, 5: 11.070 };
  function chiSquare(counts) {
    var total = counts.reduce(function (a, b) { return a + b; }, 0);
    var expected = total / counts.length;
    return round2(counts.reduce(function (a, o) { return a + (o - expected) * (o - expected) / expected; }, 0));
  }
  function fairnessTest(input) {
    input = input || {};
    var counts = input.counts || [];
    if (!Array.isArray(counts) || (counts.length !== 2 && counts.length !== 6)) {
      throw new Error("Enter counts for a coin (2 counts: heads, tails) or a die (6 counts: faces 1 to 6).");
    }
    counts.forEach(function (c, i) {
      if (!isFinite(Number(c)) || Math.floor(Number(c)) !== Number(c) || Number(c) < 0) throw new Error("Count " + (i + 1) + " (" + c + ") must be a whole number, 0 or more.");
    });
    counts = counts.map(Number);
    var total = counts.reduce(function (a, b) { return a + b; }, 0);
    if (total === 0) throw new Error("All counts are 0 — record some actual rolls or tosses first.");
    var expected = round2(total / counts.length);
    var chi2 = chiSquare(counts);
    var df = counts.length - 1;
    var critical = CHI_CRITICAL_5[df];
    var significant = chi2 >= critical;
    return { kind: counts.length === 2 ? "coin" : "dice", counts: counts, total: total, expected: expected,
      chiSquare: chi2, df: df, critical: critical,
      verdict: significant ? "Significant at the 5% level — the results differ from fair more than chance alone would usually explain."
        : "Not significant at the 5% level — no evidence of unfairness in these results.",
      lowExpectedWarning: expected < 5 };
  }
  function parseCounts(text) {
    return String(text || "").split(/[,\s]+/).filter(Boolean).map(function (s) { return Number(s); });
  }

  TK.register("dice-and-coin-fairness-tester", function (root) {
    shell(root,
      "Tests rolls or tosses you <strong>actually recorded</strong> with a chi-square goodness-of-fit test — the Dice Roller and probability calculators deal with single rolls and theory, not with judging a whole set of results. " +
      "Working: expected count per face = total ÷ faces. χ² = Σ (observed − expected)² ÷ expected. Degrees of freedom = faces − 1. At the standard 5% significance level the critical values are 3.841 (coin, df 1) and 11.070 (die, df 5): a χ² at or above the critical value is flagged significant. With fewer than about 5 expected per face the test is unreliable, and the tool says so.",
      '<label class="fld"><span>Observed counts — coin: heads, tails · die: faces 1 to 6 (comma or space separated)</span><input type="text" class="f-counts" value="20, 8, 8, 8, 8, 8"></label>',
      function (wrap) {
        var r = fairnessTest({ counts: parseCounts(val(wrap, "f-counts")) });
        return statGridHTML([["Total rolls/tosses", r.total], ["Expected per face", r.expected], ["χ² statistic", r.chiSquare], ["Critical value (5%, df " + r.df + ")", r.critical]]) +
          '<p class="note">' + TK.esc(r.verdict) + (r.lowExpectedWarning ? " Warning: the expected count per face is under 5, so collect more rolls before trusting this result." : "") + "</p>";
      });
  }, makeLogic(fairnessTest, { fairnessTest: fairnessTest, chiSquare: chiSquare, parseCounts: parseCounts, critical5: CHI_CRITICAL_5 }));
})();
