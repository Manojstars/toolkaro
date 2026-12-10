// ToolKaro Batch 14 — Fresher career tools (plan cluster C, category exam).
// Every tool registers a render function plus a pure `logic` value
// (callable, with helpers attached) so smoke tests can verify known
// answers without the DOM. Original code, no external assets.
// Differentiation vs existing tools:
//  - ats-checker, resume-bullet-scorer and cover-letter-audit are
//    CHECKERS that score text you already have. The makers below build
//    the plan / draft / worksheet from your inputs instead.
//  - Fresher Resume Structure Maker outputs a section-by-section
//    STRUCTURE plan (order, what to write, length targets) — not a
//    formatted resume document (that is the separate Resume Builder).
//  - Cover Email for Internships Maker writes a short application
//    EMAIL (subject + body), not a formal cover-letter document.
//  - linkedin-text-formatter / linkedin-post-image / linkedin-banner-maker
//    format posts and images; LinkedIn Headline Maker (Fresher)
//    generates headline TEXT options from role / skills / goal.
//  - pocket-money-budget-planner splits a student allowance; First
//    Salary Budget Planner starts from monthly take-home salary with
//    adult expense heads and an emergency-fund goal line.
(function () {
  "use strict";

  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function inr(n) {
    var r = round2(n);
    return "₹" + r.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
  function makeLogic(main, extra) {
    var fn = function () { return main.apply(null, arguments); };
    Object.keys(extra || {}).forEach(function (k) { fn[k] = extra[k]; });
    return fn;
  }
  function num(v, label, min) {
    var n = Number(v);
    if (!isFinite(n)) throw new Error(label + " must be a number.");
    if (min != null && n < min) throw new Error(label + " must be at least " + min + ".");
    return n;
  }
  function reqText(v, label) {
    var s = String(v == null ? "" : v).trim();
    if (!s) throw new Error(label + " is needed — type it in before running the tool.");
    return s;
  }
  function splitList(v, label) {
    var items = String(v == null ? "" : v).split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    if (!items.length) throw new Error("Add at least one item for " + label + " — separate items with commas.");
    return items;
  }
  // Parse "Name, value, ..." lines (same convention as Batch 13).
  function parseRows(text, what) {
    if (text == null || String(text).trim() === "") throw new Error("Add at least one row — one line per entry: Name, " + what + ".");
    var rows = [];
    String(text).split(/\r?\n/).forEach(function (line, i) {
      if (!line.trim()) return;
      var parts = line.split(",").map(function (s) { return s.trim(); });
      if (parts.length < 2 || !parts[0]) throw new Error("Line " + (i + 1) + " needs a name and a value — for example \"Asha, 30\".");
      rows.push({ name: parts[0], parts: parts, line: i + 1 });
    });
    if (!rows.length) throw new Error("Add at least one row.");
    return rows;
  }
  function tableHTML(headers, bodyRows) {
    return '<table class="inv-table"><thead><tr>' + headers.map(function (h) { return "<th>" + TK.esc(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + bodyRows.map(function (r) {
        return "<tr>" + r.map(function (c) { return "<td>" + TK.esc(String(c == null ? "" : c)) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
  }
  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(String(p[1])) + "</strong><span>" + TK.esc(String(p[0])) + "</span></div>";
    }).join("") + "</div>";
  }
  function csvCell(v) {
    var s = String(v == null ? "" : v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCSV(rows) { return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\n"); }
  function csvButtons(out, text, filename) {
    var row = TK.el('<div class="btn-row"><button type="button" class="btn ghost c">Copy result</button><button type="button" class="btn ghost d">Download CSV</button></div>');
    row.querySelector(".c").addEventListener("click", function () { if (navigator.clipboard) navigator.clipboard.writeText(text); TK.toast("Copied to clipboard"); });
    row.querySelector(".d").addEventListener("click", function () { TK.downloadText(text, filename, "text/csv;charset=utf-8"); });
    out.appendChild(row);
  }
  function textButtons(out, text, filename) {
    var row = TK.el('<div class="btn-row"><button type="button" class="btn ghost c">Copy text</button><button type="button" class="btn ghost d">Download .txt</button></div>');
    row.querySelector(".c").addEventListener("click", function () { if (navigator.clipboard) navigator.clipboard.writeText(text); TK.toast("Copied to clipboard"); });
    row.querySelector(".d").addEventListener("click", function () { TK.downloadText(text, filename, "text/plain;charset=utf-8"); });
    out.appendChild(row);
  }
  function textBlock(out, label, text) {
    var lab = TK.el('<label class="fld"><span>' + TK.esc(label) + '</span><textarea rows="12" readonly></textarea></label>');
    lab.querySelector("textarea").value = text;
    out.appendChild(lab);
  }
  // Shell for maker / row tools: text fields + an optional rows textarea.
  // Classes prefixed b14-. Runs once on load with the pre-filled sample.
  function makerShell(root, opts) {
    var wrap = TK.el('<div class="b14-tool"><p class="note">' + opts.note + "</p>" +
      '<div class="calc-fields b14-fields"></div>' +
      (opts.rowsLabel ? '<label class="fld"><span>' + TK.esc(opts.rowsLabel) + '</span><textarea class="b14-rows" rows="6"></textarea></label>' : "") +
      '<div class="btn-row"><button type="button" class="btn primary b14-run">' + TK.esc(opts.runLabel || "Make it") + "</button></div>" +
      '<div class="b14-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var fieldsWrap = wrap.querySelector(".b14-fields");
    (opts.fields || []).forEach(function (f) {
      var fld = TK.el('<label class="fld"><span>' + TK.esc(f.label) + '</span><input type="text" class="f-' + f.id + '" value="' + TK.esc(String(f.def == null ? "" : f.def)) + '"></label>');
      fieldsWrap.appendChild(fld);
    });
    var ta = wrap.querySelector(".b14-rows");
    if (ta) ta.value = opts.sample || "";
    var out = wrap.querySelector(".b14-out");
    function run() {
      try {
        var vals = {};
        (opts.fields || []).forEach(function (f) { vals[f.id] = wrap.querySelector(".f-" + f.id).value; });
        opts.run(vals, ta ? ta.value : "", out);
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".b14-run").addEventListener("click", run);
    run();
    return { run: run };
  }
  function mmss(totalSeconds) {
    var s = Math.round(totalSeconds);
    var m = Math.floor(s / 60);
    var r = s - m * 60;
    return m + ":" + (r < 10 ? "0" + r : String(r));
  }

  // ═══════════ 1. Fresher Resume Structure Maker ═══════════
  // A section-by-section STRUCTURE plan: ordered sections, what to
  // write in each and a line target. Not a formatted resume (the
  // Resume Builder makes documents) and not a checker (ATS Checker
  // scores a finished resume; this plans one before you write it).
  function resumeStructure(input) {
    input = input || {};
    var role = reqText(input.role, "Target role");
    var skills = splitList(input.skills, "your skills");
    var exp = String(input.experience == null ? "none" : input.experience).trim().toLowerCase();
    if (["none", "internship", "job"].indexOf(exp) < 0) throw new Error("Experience must be one of: none, internship, job.");
    var hasExp = exp !== "none";
    var sections = [
      { name: "Header & Contact", lines: 3, write: "Your full name in the largest type, then phone, professional email, city and your LinkedIn URL. No photo, no full home address." },
      { name: "Career Objective", lines: 2, write: "Two lines naming the target role (" + role + ") and your two strongest skills (" + skills.slice(0, 2).join(", ") + "). Say what you will do for the employer, not what you want from them." },
      { name: "Education", lines: 4, write: "Most recent qualification first: degree, college, year and score. For a fresher this sits near the top because it is your strongest proof so far." },
      { name: "Technical Skills", lines: skills.length, write: "One line per skill, in this order: " + skills.join(" · ") + ". Group related skills together and list only what you can answer questions on." },
      { name: "Projects", lines: 6, write: "Two projects, three lines each: what you built, the tools used (draw from: " + skills.join(", ") + ") and one measurable result. Projects carry a fresher resume — give them the most space after Education." }
    ];
    if (hasExp) {
      sections.push({ name: exp === "job" ? "Work Experience" : "Internship Experience", lines: 5, write: "Role, company and months first, then bullet points that start with an action verb and end with a number where you can. This section sits above Projects once you have real experience." });
    } else {
      sections.push({ name: "Certifications & Online Courses", lines: 3, write: "With no work experience yet, certifications stand in for it: course name, platform and year, most relevant to " + role + " first. Only list courses you actually finished." });
    }
    sections.push({ name: "Achievements & Activities", lines: 3, write: "Hackathons, clubs, volunteering, sports or college fest roles — one line each, with your role and the scale (team size, participants, funds raised)." });
    var totalLines = sections.reduce(function (a, s) { return a + s.lines; }, 0);
    var lines = ["RESUME STRUCTURE PLAN — Target role: " + role, "Skills to feature: " + skills.join(", "), "Experience level: " + exp, ""];
    sections.forEach(function (s, i) {
      lines.push((i + 1) + ". " + s.name + " (target: " + s.lines + " lines)");
      lines.push("   Write: " + s.write);
    });
    lines.push("");
    lines.push("Total target length: about " + totalLines + " lines — one page. Write the sections in this order, then run the finished resume through the ATS Checker.");
    return { role: role, skills: skills, experience: exp, sections: sections, sectionCount: sections.length, totalLines: totalLines, text: lines.join("\n") };
  }
  TK.register("fresher-resume-structure-maker", function (root) {
    makerShell(root, {
      note: "Plans a fresher resume <strong>before</strong> you write it: the sections in the right order for a first job, what to write in each one and a line target for each, built from your target role, skills and experience level. This is a structure plan, not a formatted resume — the Resume Builder makes the document itself, and the ATS Checker scores a finished one.",
      fields: [
        { id: "role", label: "Target role", def: "Data Analyst" },
        { id: "skills", label: "Your skills (comma-separated)", def: "SQL, Excel, Python" },
        { id: "experience", label: "Experience so far — none, internship or job", def: "internship" }
      ],
      runLabel: "Make my structure plan",
      run: function (vals, text, out) {
        var r = resumeStructure(vals);
        out.innerHTML = statGrid([["Sections", r.sectionCount], ["Target length", "about " + r.totalLines + " lines (1 page)"], ["Experience level", r.experience]]) +
          tableHTML(["#", "Section", "Line target", "What to write"], r.sections.map(function (s, i) { return [i + 1, s.name, s.lines + " lines", s.write]; }));
        textBlock(out, "Your structure plan (copy and write against it)", r.text);
        textButtons(out, r.text, "resume-structure-plan.txt");
      }
    });
  }, makeLogic(resumeStructure, { resumeStructure: resumeStructure }));

  // ═══════════ 2. Internship Application Tracker ═══════════
  // Rows: Company, Role, Status, Date applied (YYYY-MM-DD).
  var APP_STATUSES = ["Applied", "Shortlisted", "Interview", "Offer", "Rejected", "Withdrawn"];
  function canonStatus(s, line) {
    var t = String(s == null ? "" : s).trim().toLowerCase();
    for (var i = 0; i < APP_STATUSES.length; i++) if (APP_STATUSES[i].toLowerCase() === t) return APP_STATUSES[i];
    throw new Error("Line " + line + ": status must be one of " + APP_STATUSES.join(", ") + ".");
  }
  function applicationTracker(text) {
    var rows = parseRows(text, "role, status and date applied").map(function (r) {
      if (r.parts.length < 4) throw new Error("Line " + r.line + " needs four parts: Company, Role, Status, Date applied (YYYY-MM-DD).");
      var date = r.parts[3];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Line " + r.line + ": date applied must be YYYY-MM-DD — for example 2026-01-15.");
      return { company: r.name, role: r.parts[1], status: canonStatus(r.parts[2], r.line), date: date };
    });
    var counts = {};
    APP_STATUSES.forEach(function (s) { counts[s] = 0; });
    rows.forEach(function (r) { counts[r.status]++; });
    var active = counts.Applied + counts.Shortlisted + counts.Interview;
    var csv = toCSV([["Company", "Role", "Status", "Date applied"]].concat(rows.map(function (r) { return [r.company, r.role, r.status, r.date]; })));
    return { rows: rows, total: rows.length, counts: counts, active: active, offers: counts.Offer, interviews: counts.Interview, csv: csv };
  }
  TK.register("internship-application-tracker", function (root) {
    makerShell(root, {
      note: "Keep every internship application in one sheet: paste your applications and get the pipeline counted for you — how many are still live, how many reached interview, how many became offers — plus a clean CSV of the sheet to keep. Statuses must be one of: " + APP_STATUSES.join(", ") + ".",
      rowsLabel: "One line per application — Company, Role, Status, Date applied (YYYY-MM-DD)",
      sample: "Acme Labs,Data Intern,Interview,2026-01-05\nBrightSoft,QA Intern,Applied,2026-01-08\nCloudNine,Support Intern,Offer,2026-01-02\nDataWorks,Analyst Intern,Rejected,2026-01-03",
      runLabel: "Summarise my applications",
      run: function (vals, text, out) {
        var r = applicationTracker(text);
        out.innerHTML = statGrid([["Applications", r.total], ["Still active", r.active], ["Interviews", r.interviews], ["Offers", r.offers]]) +
          "<p>Pipeline: " + APP_STATUSES.map(function (s) { return TK.esc(s) + " " + r.counts[s]; }).join(" · ") + ". Follow up first on the " + r.counts.Applied + " application(s) still at Applied with no reply.</p>" +
          tableHTML(["Company", "Role", "Status", "Applied on"], r.rows.map(function (x) { return [x.company, x.role, x.status, x.date]; }));
        csvButtons(out, r.csv, "internship-applications.csv");
      }
    });
  }, makeLogic(applicationTracker, { applicationTracker: applicationTracker, APP_STATUSES: APP_STATUSES }));

  // ═══════════ 3. Skills Gap Worksheet ═══════════
  // Rows: Skill, Current level (0-5), Target level (0-5). The weekly
  // practice hours are split in proportion to the gap, then the last
  // share is adjusted so the plan sums to the week exactly.
  function skillsGap(text, hoursPerWeek) {
    var hours = num(hoursPerWeek, "Practice hours per week", 0.01);
    var rows = parseRows(text, "current level and target level").map(function (r) {
      var cur = Number(r.parts[1]), tgt = Number(r.parts[2]);
      if (!isFinite(cur) || cur < 0 || cur > 5) throw new Error("Line " + r.line + ": current level for " + r.name + " must be between 0 and 5.");
      if (!isFinite(tgt) || tgt < 0 || tgt > 5) throw new Error("Line " + r.line + ": target level for " + r.name + " must be between 0 and 5.");
      return { skill: r.name, current: cur, target: tgt, gap: round2(tgt - cur) };
    });
    var sorted = rows.slice().sort(function (a, b) { return b.gap - a.gap; }); // stable: ties keep input order
    var totalGap = round2(sorted.reduce(function (a, r) { return a + Math.max(0, r.gap); }, 0));
    var plan = [];
    if (totalGap > 0) {
      var work = sorted.filter(function (r) { return r.gap > 0; });
      var allocated = 0;
      work.forEach(function (r, i) {
        var h = i === work.length - 1 ? round2(hours - allocated) : round2(hours * r.gap / totalGap);
        allocated = round2(allocated + h);
        plan.push({ skill: r.skill, gap: r.gap, hours: h });
      });
    }
    var csv = toCSV([["Skill", "Current level", "Target level", "Gap"]].concat(sorted.map(function (r) { return [r.skill, r.current, r.target, r.gap]; })));
    return { rows: sorted, totalGap: totalGap, hoursPerWeek: round2(hours), plan: plan, planTotal: round2(plan.reduce(function (a, p) { return a + p.hours; }, 0)), csv: csv };
  }
  TK.register("skills-gap-worksheet", function (root) {
    makerShell(root, {
      note: "Put the skills a role asks for next to the level you are honestly at today (0 = never used it, 5 = could teach it). The worksheet sorts the gaps biggest-first and splits your weekly practice hours in proportion to the gap, so the plan always adds up to the hours you actually have.",
      fields: [{ id: "hours", label: "Practice hours you can give each week", def: "7" }],
      rowsLabel: "One line per skill — Skill, Current level (0-5), Target level (0-5)",
      sample: "SQL,2,5\nExcel,4,5\nPython,1,4",
      runLabel: "Build my gap worksheet",
      run: function (vals, text, out) {
        var r = skillsGap(text, parseFloat(vals.hours));
        out.innerHTML = statGrid([["Skills listed", r.rows.length], ["Total gap (levels)", r.totalGap], ["Practice plan", r.planTotal + " hrs/week"]]) +
          tableHTML(["Skill", "Now", "Target", "Gap"], r.rows.map(function (x) { return [x.skill, x.current, x.target, x.gap > 0 ? "+" + x.gap : "met ✓"]; })) +
          (r.plan.length ? "<p><strong>Weekly practice plan (" + r.planTotal + " hours):</strong></p>" + tableHTML(["Skill", "Gap", "Hours / week"], r.plan.map(function (p) { return [p.skill, "+" + p.gap, p.hours]; })) : "<p>Every target is already met — raise a target or add a new skill to keep growing.</p>");
        csvButtons(out, r.csv, "skills-gap-worksheet.csv");
      }
    });
  }, makeLogic(skillsGap, { skillsGap: skillsGap }));

  // ═══════════ 4. LinkedIn Headline Maker (Fresher) ═══════════
  // Generates headline TEXT options from role / skills / goal
  // templates. The existing LinkedIn tools format posts and images;
  // none of them writes the headline itself.
  function headlineMaker(input) {
    input = input || {};
    var role = reqText(input.role, "Target role");
    var skills = splitList(input.skills, "your skills");
    var goal = reqText(input.goal, "Your goal (for example: summer internships in data)");
    var s0 = skills[0], s1 = skills.length > 1 ? skills[1] : null;
    // A bare goal like "internship" produced the empty headline
    // "Aspiring Data Analyst | internship" (audit fix): when the goal
    // is a bare noun, build the fuller recruiter-style line instead.
    var bareGoal = /^(internships?|jobs?|placements?|work|opportunit(y|ies))$/i.test(goal.trim());
    var headlines = [
      role + " | " + skills.join(" · "),
      bareGoal
        ? role + " | " + skills.join(" · ") + " | Seeking " + goal.trim().toLowerCase() + " opportunities"
        : "Aspiring " + role + " | " + goal,
      (s1 ? s0 + " & " + s1 : s0) + " | Fresher seeking " + goal,
      role + " Fresher | Skilled in " + skills.join(", ") + " | Open to " + goal
    ];
    return { role: role, skills: skills, goal: goal, headlines: headlines, text: headlines.map(function (h, i) { return (i + 1) + ". " + h; }).join("\n") };
  }
  TK.register("linkedin-headline-maker-fresher", function (root) {
    makerShell(root, {
      note: "Writes four LinkedIn headline <strong>text</strong> options for a fresher from your target role, skills and goal — pick one, or mix lines from two. (The LinkedIn Text Formatter only styles post text, and the banner / post-image tools make pictures; none of them writes your headline.) Keep it honest: only claim skills you can talk about in an interview.",
      fields: [
        { id: "role", label: "Target role", def: "Data Analyst" },
        { id: "skills", label: "Top skills (comma-separated)", def: "SQL, Excel, Python" },
        { id: "goal", label: "Goal — what you are looking for", def: "data internships in Bengaluru" }
      ],
      runLabel: "Make my headlines",
      run: function (vals, text, out) {
        var r = headlineMaker(vals);
        out.innerHTML = tableHTML(["#", "Headline option", "Characters"], r.headlines.map(function (h, i) { return [i + 1, h, h.length + " / 220"]; })) +
          "<p class='muted'>LinkedIn allows 220 characters in a headline — every option above fits. Put the role first: recruiters search by role, not by college name.</p>";
        textBlock(out, "Headline options (copy one)", r.text);
        textButtons(out, r.text, "linkedin-headlines.txt");
      }
    });
  }, makeLogic(headlineMaker, { headlineMaker: headlineMaker }));

  // ═══════════ 5. Cover Email for Internships Maker ═══════════
  // A short application EMAIL (subject + body) for one internship —
  // not a formal cover-letter document, and not an audit of one.
  function coverEmail(input) {
    input = input || {};
    var name = reqText(input.name, "Your name");
    var role = reqText(input.role, "Internship role");
    var company = reqText(input.company, "Company name");
    var skills = splitList(input.skills, "your skills");
    var subject = "Application for " + role + " Internship — " + name;
    var body = [
      "Dear Hiring Team at " + company + ",",
      "",
      "I am writing to apply for the " + role + " internship at " + company + ". I am a fresher actively building skills for a " + role + " career, and your team's work is exactly where I want to learn.",
      "",
      "My strongest skills are " + skills.join(", ") + ". I have used them in coursework and personal projects, and I can share samples of that work whenever useful.",
      "",
      "I am available to start immediately and can commit to the full internship period. My resume is attached for your review.",
      "",
      "Thank you for your time and consideration. I would welcome a short call to discuss how I can contribute.",
      "",
      "Warm regards,",
      name
    ].join("\n");
    var text = "Subject: " + subject + "\n\n" + body;
    return { subject: subject, body: body, text: text, wordCount: body.split(/\s+/).filter(Boolean).length };
  }
  TK.register("cover-email-for-internships-maker", function (root) {
    makerShell(root, {
      note: "Writes the short <strong>email</strong> you actually send with an internship application — a subject line and a tight body that names the role, the company and your skills. It is deliberately not a formal cover-letter document (the Cover Letter Maker builds that, and the Cover Letter Audit only checks one you already wrote). Attach your resume, then send.",
      fields: [
        { id: "name", label: "Your full name", def: "Asha Rao" },
        { id: "role", label: "Internship role", def: "Data Analyst" },
        { id: "company", label: "Company", def: "Acme Labs" },
        { id: "skills", label: "Your strongest skills (comma-separated)", def: "SQL, Excel, Python" }
      ],
      runLabel: "Write my cover email",
      run: function (vals, text, out) {
        var r = coverEmail(vals);
        out.innerHTML = statGrid([["Subject", r.subject], ["Body length", r.wordCount + " words"]]) +
          "<p>Subject: <strong>" + TK.esc(r.subject) + "</strong></p>";
        textBlock(out, "Your cover email (subject + body)", r.text);
        textButtons(out, r.text, "internship-cover-email.txt");
      }
    });
  }, makeLogic(coverEmail, { coverEmail: coverEmail }));

  // ═══════════ 6. Interview Answer Timer ═══════════
  // Rows: Question, Target seconds. Builds a timed plan with a
  // start–end window per answer; the windows sum to the total.
  // Deterministic timing maths only — any live countdown in the
  // browser would be render-only and is not part of the logic.
  function timerPlan(text) {
    var rows = parseRows(text, "target seconds").map(function (r) {
      var secs = Number(r.parts[1]);
      if (!isFinite(secs) || secs <= 0 || Math.floor(secs) !== secs) throw new Error("Line " + r.line + ": target seconds for \"" + r.name + "\" must be a whole number more than 0.");
      return { question: r.name, seconds: secs };
    });
    var t = 0;
    rows.forEach(function (r) {
      r.start = t; t += r.seconds; r.end = t;
      r.startLabel = mmss(r.start); r.endLabel = mmss(r.end);
    });
    var csv = toCSV([["Question", "Target seconds", "Start", "End"]].concat(rows.map(function (r) { return [r.question, r.seconds, r.startLabel, r.endLabel]; })));
    return { rows: rows, totalSeconds: t, totalLabel: mmss(t), csv: csv };
  }
  TK.register("interview-answer-timer", function (root) {
    makerShell(root, {
      note: "<strong>Interview Answer Plan</strong> (a plan, not a live timer): give each expected question a target length in seconds and get a start–end window for every answer plus the total run time, so a mock interview fits the slot you have. Practise against the windows with any stopwatch — most fresher answers should land between 60 and 120 seconds.",
      rowsLabel: "One line per question — Question, Target seconds",
      sample: "Tell me about yourself,120\nWhy this role,90\nA project you are proud of,150\nYour biggest weakness,60",
      runLabel: "Build my timed plan",
      run: function (vals, text, out) {
        var r = timerPlan(text);
        out.innerHTML = statGrid([["Questions", r.rows.length], ["Total run time", r.totalLabel], ["Total seconds", r.totalSeconds]]) +
          tableHTML(["Question", "Target", "Window"], r.rows.map(function (x) { return [x.question, x.seconds + "s", x.startLabel + " – " + x.endLabel]; })) +
          "<p class='muted'>Windows are cumulative: answer 2 starts the moment answer 1 ends. If you overrun one answer, cut the next one — do not speed up your speaking.</p>";
        csvButtons(out, r.csv, "interview-answer-timer.csv");
      }
    });
  }, makeLogic(timerPlan, { timerPlan: timerPlan, mmss: mmss }));

  // ═══════════ 7. Group Discussion Points Organiser ═══════════
  // Rows: Point, Side (For / Against / Neutral). Groups the points
  // you entered under the three stances for the given topic.
  function gdOrganiser(input) {
    input = input || {};
    var topic = reqText(input.topic, "GD topic");
    var groups = { For: [], Against: [], Neutral: [] };
    parseRows(input.points, "a side (For, Against or Neutral)").forEach(function (r) {
      var side = String(r.parts[1] == null ? "" : r.parts[1]).trim().toLowerCase();
      var key = side === "for" ? "For" : side === "against" ? "Against" : side === "neutral" ? "Neutral" : null;
      if (!key) throw new Error("Line " + r.line + ": side must be For, Against or Neutral.");
      groups[key].push(r.name);
    });
    var counts = { For: groups.For.length, Against: groups.Against.length, Neutral: groups.Neutral.length };
    var total = counts.For + counts.Against + counts.Neutral;
    var lines = ["GROUP DISCUSSION SHEET — " + topic, ""];
    ["For", "Against", "Neutral"].forEach(function (k) {
      lines.push(k.toUpperCase() + " (" + counts[k] + "):");
      if (groups[k].length) groups[k].forEach(function (p, i) { lines.push("  " + (i + 1) + ". " + p); });
      else lines.push("  (no points yet — add at least one before the GD)");
      lines.push("");
    });
    lines.push("Tip: open with a For point, answer an Against point with a Neutral bridge, and keep one Neutral point saved for the summary.");
    var csv = toCSV([["Topic", "Side", "Point"]].concat(
      groups.For.map(function (p) { return [topic, "For", p]; })
        .concat(groups.Against.map(function (p) { return [topic, "Against", p]; }))
        .concat(groups.Neutral.map(function (p) { return [topic, "Neutral", p]; }))));
    return { topic: topic, groups: groups, counts: counts, total: total, text: lines.join("\n"), csv: csv };
  }
  TK.register("group-discussion-points-organiser", function (root) {
    makerShell(root, {
      note: "Type the points you have collected for a GD topic, each tagged For, Against or Neutral, and get them back as one organised sheet — grouped by stance, in your order, with counts — ready to revise from. An empty side is flagged, because walking in with no point for one stance is how candidates freeze.",
      fields: [{ id: "topic", label: "GD topic", def: "Should freshers work from office or home?" }],
      rowsLabel: "One line per point — Point, Side (For / Against / Neutral)",
      sample: "Office mentoring speeds up learning,For\nCommuting costs eat a fresher salary,Against\nHybrid balances learning and cost,Neutral\nTeam bonding is stronger in person,For",
      runLabel: "Organise my points",
      run: function (vals, text, out) {
        var r = gdOrganiser({ topic: vals.topic, points: text });
        out.innerHTML = statGrid([["Total points", r.total], ["For", r.counts.For], ["Against", r.counts.Against], ["Neutral", r.counts.Neutral]]);
        textBlock(out, "Your organised GD sheet", r.text);
        textButtons(out, r.text, "gd-points.txt");
        csvButtons(out, r.csv, "gd-points.csv");
      }
    });
  }, makeLogic(gdOrganiser, { gdOrganiser: gdOrganiser }));

  // ═══════════ 8. Aptitude Test Score Tracker ═══════════
  // Rows: Test name, Score, Max score. Per-test percent, average,
  // best test and the first-to-last trend.
  function scoreTracker(text) {
    var rows = parseRows(text, "score and max score").map(function (r) {
      var score = Number(r.parts[1]), max = Number(r.parts[2]);
      if (!isFinite(score) || score < 0) throw new Error("Line " + r.line + ": score for " + r.name + " must be 0 or more.");
      if (!isFinite(max) || max <= 0) throw new Error("Line " + r.line + ": max score for " + r.name + " must be more than 0.");
      if (score > max) throw new Error("Line " + r.line + ": score for " + r.name + " cannot be more than the max score.");
      return { test: r.name, score: score, max: max, pct: round2(score * 100 / max) };
    });
    var averagePct = round2(rows.reduce(function (a, r) { return a + r.pct; }, 0) / rows.length);
    var best = rows[0];
    rows.forEach(function (r) { if (r.pct > best.pct) best = r; });
    var trendPoints = round2(rows[rows.length - 1].pct - rows[0].pct);
    var trend = trendPoints > 0 ? "improving" : trendPoints < 0 ? "declining" : "flat";
    var csv = toCSV([["Test", "Score", "Max score", "Percent"]].concat(rows.map(function (r) { return [r.test, r.score, r.max, r.pct]; })));
    return { rows: rows, count: rows.length, averagePct: averagePct, best: { test: best.test, pct: best.pct }, trend: trend, trendPoints: trendPoints, csv: csv };
  }
  TK.register("aptitude-test-score-tracker", function (root) {
    makerShell(root, {
      note: "Log each aptitude mock as you take it and see the story the raw marks hide: every test as a percent (so tests with different max marks compare fairly), your average, your best test, and whether the line from your first test to your latest is going up or down.",
      rowsLabel: "One line per test, in the order you took them — Test name, Score, Max score",
      sample: "Aptitude Mock 1,40,50\nAptitude Mock 2,45,50\nAptitude Mock 3,42,50",
      runLabel: "Track my scores",
      run: function (vals, text, out) {
        var r = scoreTracker(text);
        out.innerHTML = statGrid([["Tests logged", r.count], ["Average", r.averagePct + "%"], ["Best", r.best.test + " (" + r.best.pct + "%)"], ["Trend", r.trend + " (" + (r.trendPoints > 0 ? "+" : "") + r.trendPoints + " pts)"]]) +
          tableHTML(["Test", "Score", "Percent"], r.rows.map(function (x) { return [x.test, x.score + " / " + x.max, x.pct + "%"]; })) +
          "<p class='muted'>Trend compares only your first and latest test — one bad day in the middle does not change it. Judge a real change over at least three tests at the same difficulty.</p>";
        csvButtons(out, r.csv, "aptitude-test-scores.csv");
      }
    });
  }, makeLogic(scoreTracker, { scoreTracker: scoreTracker }));

  // ═══════════ 9. Offer Comparison Worksheet ═══════════
  // Rows: Company, CTC (₹/year), Fixed % of CTC, Joining bonus (₹),
  // Non-money score (1-10). Stated assumptions (printed in the UI and
  // the result): basic pay = 40% of fixed pay; employee PF = 12% of
  // basic; professional tax = ₹200/month; variable pay is NOT in the
  // monthly in-hand (it is paid separately, if targets are met);
  // income tax is NOT deducted — it depends on your regime and other
  // income, so the in-hand figure is before income tax.
  var OFFER_ASSUMPTIONS = [
    "Basic pay is assumed to be 40% of fixed pay.",
    "Employee PF is 12% of basic pay and is deducted from fixed pay.",
    "Professional tax is ₹200 per month (₹2,400 per year).",
    "Variable pay is excluded from the monthly in-hand estimate — it is paid separately and only if targets are met.",
    "Income tax is NOT deducted in this estimate; it depends on your regime and other income."
  ];
  function offerCompare(text) {
    var rows = parseRows(text, "CTC, fixed %, joining bonus and a non-money score").map(function (r) {
      if (r.parts.length < 5) throw new Error("Line " + r.line + " needs five parts: Company, CTC (₹/year), Fixed % of CTC, Joining bonus (₹), Non-money score (1-10).");
      var ctc = Number(r.parts[1]), fixedPct = Number(r.parts[2]), bonus = Number(r.parts[3]), score = Number(r.parts[4]);
      if (!isFinite(ctc) || ctc <= 0) throw new Error("Line " + r.line + ": CTC for " + r.name + " must be more than 0.");
      if (!isFinite(fixedPct) || fixedPct <= 0 || fixedPct > 100) throw new Error("Line " + r.line + ": fixed % for " + r.name + " must be between 1 and 100.");
      if (!isFinite(bonus) || bonus < 0) throw new Error("Line " + r.line + ": joining bonus for " + r.name + " must be 0 or more.");
      if (!isFinite(score) || score < 1 || score > 10) throw new Error("Line " + r.line + ": non-money score for " + r.name + " must be between 1 and 10.");
      var fixed = round2(ctc * fixedPct / 100);
      var variable = round2(ctc - fixed);
      var basic = round2(fixed * 0.40);
      var pf = round2(basic * 0.12);
      var monthlyInHand = round2((fixed - pf - 2400) / 12);
      var firstYearCash = round2(fixed - pf - 2400 + bonus);
      return { company: r.name, ctc: round2(ctc), fixedPct: fixedPct, fixed: fixed, variable: variable, basic: basic, pf: pf, bonus: round2(bonus), score: score, monthlyInHand: monthlyInHand, firstYearCash: firstYearCash };
    });
    if (rows.length < 2) throw new Error("Add at least two offers — a comparison needs something to compare against.");
    var bestInHand = rows[0], bestScore = rows[0];
    rows.forEach(function (r) { if (r.monthlyInHand > bestInHand.monthlyInHand) bestInHand = r; if (r.score > bestScore.score) bestScore = r; });
    var csv = toCSV([["Company", "CTC", "Fixed", "Variable", "PF per year", "Monthly in-hand (est, before income tax)", "First-year cash (excl. variable)", "Non-money score"]].concat(rows.map(function (r) { return [r.company, r.ctc, r.fixed, r.variable, r.pf, r.monthlyInHand, r.firstYearCash, r.score]; })));
    return { rows: rows, bestInHand: bestInHand.company, bestScore: bestScore.company, assumptions: OFFER_ASSUMPTIONS.slice(), csv: csv };
  }
  TK.register("offer-comparison-worksheet", function (root) {
    makerShell(root, {
      note: "Two offers with similar CTCs can pay very differently each month. Enter each offer's CTC breakup and your own 1–10 score for the non-money side (role, learning, location, brand) and get a side-by-side table with a monthly in-hand estimate. <strong>Assumptions, stated plainly:</strong> " + OFFER_ASSUMPTIONS.join(" "),
      rowsLabel: "One line per offer — Company, CTC (₹ per year), Fixed % of CTC, Joining bonus (₹), Non-money score (1-10)",
      sample: "Acme,1200000,80,50000,8\nBeta,1000000,100,0,9",
      runLabel: "Compare my offers",
      run: function (vals, text, out) {
        var r = offerCompare(text);
        out.innerHTML = statGrid([["Best monthly in-hand", r.bestInHand], ["Best non-money score", r.bestScore], ["Offers compared", r.rows.length]]) +
          "<p>Worked example (" + TK.esc(r.rows[0].company) + "): Fixed = " + inr(r.rows[0].ctc) + " × " + r.rows[0].fixedPct + "% = " + inr(r.rows[0].fixed) + "; basic = 40% of fixed = " + inr(r.rows[0].basic) + "; PF = 12% of basic = " + inr(r.rows[0].pf) + "/year; monthly in-hand = (" + inr(r.rows[0].fixed) + " − " + inr(r.rows[0].pf) + " − ₹2,400) ÷ 12 = <strong>" + inr(r.rows[0].monthlyInHand) + "</strong> before income tax.</p>" +
          tableHTML(["Company", "CTC", "Fixed", "Variable", "Monthly in-hand (est.)", "First-year cash", "Non-money /10"], r.rows.map(function (x) { return [x.company, inr(x.ctc), inr(x.fixed), inr(x.variable), inr(x.monthlyInHand), inr(x.firstYearCash), x.score]; })) +
          "<p class='muted'>Assumptions: " + r.assumptions.join(" ") + "</p>";
        csvButtons(out, r.csv, "offer-comparison.csv");
      }
    });
  }, makeLogic(offerCompare, { offerCompare: offerCompare, OFFER_ASSUMPTIONS: OFFER_ASSUMPTIONS }));

  // ═══════════ 10. First Salary Budget Planner ═══════════
  // Starts from monthly TAKE-HOME salary (not a student allowance)
  // with adult heads — rent, food, transport, support to family,
  // savings & investments, fun — plus an emergency-fund goal line:
  // the monthly amount the goal needs, and how many months your
  // savings head alone would take to build it.
  function salaryBudget(input) {
    input = input || {};
    var takeHome = num(input.takeHome, "Monthly take-home salary", 0.01);
    var defs = [
      ["Rent & utilities", "rentPct", 30],
      ["Food & groceries", "foodPct", 20],
      ["Transport", "transportPct", 10],
      ["Family support", "familyPct", 10],
      ["Savings & investments", "savingsPct", 20],
      ["Fun & personal", "funPct", 10]
    ];
    var pcts = defs.map(function (d) { return num(input[d[1]] == null ? d[2] : input[d[1]], d[0] + " percent", 0); });
    var totalPct = round2(pcts.reduce(function (a, p) { return a + p; }, 0));
    if (totalPct !== 100) throw new Error("The six percentages must add up to 100 — they add up to " + totalPct + " just now.");
    var spent = 0;
    var heads = defs.map(function (d, i) {
      var amount = i === defs.length - 1 ? round2(takeHome - spent) : round2(takeHome * pcts[i] / 100);
      spent = round2(spent + amount);
      return { name: d[0], pct: pcts[i], amount: amount };
    });
    var savings = heads[4].amount;
    var emergencyTarget = num(input.emergencyTarget == null ? 0 : input.emergencyTarget, "Emergency fund target", 0);
    var emergencyMonths = num(input.emergencyMonths == null ? 12 : input.emergencyMonths, "Months to build the emergency fund");
    if (Math.floor(emergencyMonths) !== emergencyMonths || emergencyMonths < 1 || emergencyMonths > 120) throw new Error("Months to build the emergency fund must be a whole number between 1 and 120.");
    var emergencyMonthly = emergencyTarget > 0 ? round2(emergencyTarget / emergencyMonths) : 0;
    var monthsFromSavings = emergencyTarget > 0 && savings > 0 ? Math.ceil(emergencyTarget / savings) : null;
    return {
      takeHome: round2(takeHome), heads: heads, total: round2(heads.reduce(function (a, h) { return a + h.amount; }, 0)),
      savings: savings, emergencyTarget: round2(emergencyTarget), emergencyMonths: emergencyMonths,
      emergencyMonthly: emergencyMonthly, monthsFromSavings: monthsFromSavings
    };
  }
  TK.register("first-salary-budget-planner", function (root) {
    TK.calcTool(root, [
      { id: "takeHome", label: "Monthly take-home salary (₹) — what actually lands in your account", def: 50000, min: 0 },
      { id: "rentPct", label: "Rent & utilities %", def: 30, min: 0 },
      { id: "foodPct", label: "Food & groceries %", def: 20, min: 0 },
      { id: "transportPct", label: "Transport %", def: 10, min: 0 },
      { id: "familyPct", label: "Family support %", def: 10, min: 0 },
      { id: "savingsPct", label: "Savings & investments %", def: 20, min: 0 },
      { id: "funPct", label: "Fun & personal %", def: 10, min: 0 },
      { id: "emergencyTarget", label: "Emergency fund target (₹) — aim for 3–6 months of expenses", def: 60000, min: 0 },
      { id: "emergencyMonths", label: "Months you will take to build it", def: 12, min: 1 }
    ], function (v) {
      var r = salaryBudget(v);
      return "<p class='big'>From " + inr(r.takeHome) + " take-home: save <strong>" + inr(r.savings) + "</strong> a month" + (r.emergencyTarget > 0 ? ", and the emergency fund needs <strong>" + inr(r.emergencyMonthly) + " a month</strong> for " + r.emergencyMonths + " months" : "") + ".</p>" +
        "<p>Split: " + r.heads.map(function (h) { return TK.esc(h.name) + " " + h.pct + "% = " + inr(h.amount); }).join(" · ") + ". The six heads add up to exactly " + inr(r.total) + " — the last head takes the rounding remainder.</p>" +
        (r.emergencyTarget > 0
          ? "<p>Emergency fund: target " + inr(r.emergencyTarget) + " ÷ " + r.emergencyMonths + " months = " + inr(r.emergencyMonthly) + " a month." + (r.monthsFromSavings != null ? " Paid only from your savings head (" + inr(r.savings) + "/month), it would take " + r.monthsFromSavings + " months — shorten that by routing part of the fun head to it in the early months." : " Your savings head is 0 just now — give savings a percent above 0 before planning the fund.") + "</p>"
          : "<p>Emergency fund: no target set — add one above (3–6 months of expenses is the usual first goal) and this line will work out the monthly amount.</p>") +
        "<p class='muted'>How this differs from the Pocket Money Budget Planner: that one splits a student allowance into needs/wants/savings with a per-day limit. This one starts from a salary that must carry rent, family support and an emergency fund — pay yourself the savings head on salary day, before the spending heads open.</p>";
    });
  }, makeLogic(salaryBudget, { salaryBudget: salaryBudget }));
})();
