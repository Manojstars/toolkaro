// ToolKaro Batch 14 (finale) — Top-up cluster G: Career + everyday.
// Every tool registers a render function plus a pure `logic` value
// (callable, with helpers attached) so smoke tests can verify known
// answers without the DOM. Original code, no external assets.
// Differentiation notes:
//  - resume-builder: builds a real one-template resume + PDF download.
//    fresher-resume-structure-maker (Batch 14 C) only plans the section
//    order for a fresher; this one takes finished content and typesets it.
//  - cover-letter-maker: writes a full FORMAL letter. cover-letter-audit
//    only checks a letter you already wrote, and Batch 14 C's
//    cover-email-for-internships-maker writes a short email — this is
//    the long formal letter in between.
//  - text-to-handwriting-maker: renders YOUR typed text as handwriting-
//    style pages. handwriting-practice-sheet-maker makes blank / trace
//    practice sheets with no user text in them.
(function () {
  "use strict";

  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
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
  function textButtons(out, getText, filename) {
    var row = TK.el('<div class="btn-row"><button type="button" class="btn ghost c">Copy text</button><button type="button" class="btn ghost d">Download .txt</button></div>');
    row.querySelector(".c").addEventListener("click", function () { if (navigator.clipboard) navigator.clipboard.writeText(getText()); TK.toast("Copied to clipboard"); });
    row.querySelector(".d").addEventListener("click", function () { TK.downloadText(getText(), filename, "text/plain;charset=utf-8"); });
    out.appendChild(row);
  }
  // Generic b14 shell: note + text/date fields + optional rows textarea.
  // fields: [{id,label,type:'text'|'date'|'number',def}]
  function formShell(root, opts) {
    var wrap = TK.el('<div class="b14-tool"><p class="note">' + opts.note + "</p>" +
      '<div class="calc-fields b14-fields"></div>' +
      (opts.rowsLabel ? '<label class="fld"><span>' + TK.esc(opts.rowsLabel) + '</span><textarea class="b14-rows" rows="' + (opts.rows || 6) + '"></textarea></label>' : "") +
      '<div class="btn-row"><button type="button" class="btn primary b14-run">' + TK.esc(opts.runLabel || "Calculate") + "</button></div>" +
      '<div class="b14-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var fieldsWrap = wrap.querySelector(".b14-fields");
    (opts.fields || []).forEach(function (f) {
      var fld = TK.el('<label class="fld"><span>' + TK.esc(f.label) + '</span><input type="' + (f.type || "text") + '" class="f-' + f.id + '" value="' + TK.esc(f.def == null ? "" : f.def) + '"></label>');
      fieldsWrap.appendChild(fld);
    });
    var ta = wrap.querySelector(".b14-rows");
    if (ta && opts.sample != null) ta.value = opts.sample;
    var out = wrap.querySelector(".b14-out");
    function run() {
      try {
        var vals = {};
        (opts.fields || []).forEach(function (f) { vals[f.id] = wrap.querySelector(".f-" + f.id).value; });
        opts.run(ta ? ta.value : "", vals, out);
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".b14-run").addEventListener("click", run);
    run();
    return { run: run, wrap: wrap };
  }

  /* ── shared date helpers (all arithmetic in UTC, explicit dates) ── */
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function parseDate(v, label) {
    var s = String(v == null ? "" : v).trim();
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) throw new Error(label + " must be a date in YYYY-MM-DD form.");
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) throw new Error(label + " is not a real calendar date.");
    return d;
  }
  function iso(d) {
    return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2);
  }
  function addDays(d, n) { return new Date(d.getTime() + n * 86400000); }
  function diffDays(a, b) { return Math.round((b.getTime() - a.getTime()) / 86400000); }
  function fmtDate(v) { var d = parseDate(v, "Date"); return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear(); }
  // Whole calendar months from a to b (b's day-of-month not yet reached = one less).
  function fullMonths(a, b) {
    var m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
    if (b.getUTCDate() < a.getUTCDate()) m -= 1;
    return m;
  }
  function wrapLines(text, maxChars) {
    var lines = [];
    String(text == null ? "" : text).split("\n").forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean), cur = "";
      if (!words.length) { lines.push(""); return; }
      words.forEach(function (w) {
        if (w.length > maxChars) {
          if (cur) { lines.push(cur); cur = ""; }
          while (w.length > maxChars) { lines.push(w.slice(0, maxChars)); w = w.slice(maxChars); }
          cur = w; return;
        }
        if ((cur + " " + w).trim().length > maxChars && cur) { lines.push(cur); cur = w; }
        else cur = cur ? cur + " " + w : w;
      });
      if (cur) lines.push(cur);
    });
    return lines;
  }
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ═══════════ 1. Resume Builder (career) ═══════════
  // Layout plan (stated on the page): one clean single-column template,
  // A4, Helvetica 11pt body, word-wrap plan at 88 characters per line
  // and 46 lines per page (A4 height minus top/bottom margins at 16pt
  // leading). buildResume is pure: it returns the section structure,
  // the flat wrapped line list and the page estimate; the PDF in the
  // render uses exactly the same sections and lines.
  var RESUME_CPL = 88, RESUME_LPP = 46;
  function parsePipeRows(text, what) {
    var rows = [];
    String(text == null ? "" : text).split(/\r?\n/).forEach(function (line, i) {
      var t = line.trim();
      if (!t) return;
      var parts = t.split("|").map(function (s) { return s.trim(); });
      if (!parts[0]) throw new Error(what + " line " + (i + 1) + " needs a first part before the first |.");
      rows.push(parts);
    });
    return rows;
  }
  function buildResume(data) {
    data = data || {};
    var name = String(data.name == null ? "" : data.name).trim();
    if (!name) throw new Error("Enter your name — a resume cannot start without one.");
    var contact = String(data.contact == null ? "" : data.contact).trim();
    var sections = [{ title: "Header", kind: "header", lines: [{ text: name, kind: "name" }].concat(contact ? [{ text: contact, kind: "contact" }] : []) }];
    function addSection(title, lines) { if (lines.length) sections.push({ title: title, kind: "section", lines: lines }); }
    var summary = String(data.summary == null ? "" : data.summary).trim();
    if (summary) addSection("Summary", wrapLines(summary, RESUME_CPL).map(function (t) { return { text: t, kind: "body" }; }));
    function rowSection(title, text, what) {
      var lines = [];
      parsePipeRows(text, what).forEach(function (p) {
        var head = p.slice(0, 3).filter(Boolean).join(" — ");
        lines.push({ text: head, kind: "item-title" });
        if (p[3]) wrapLines(p[3], RESUME_CPL - 2).forEach(function (t) { lines.push({ text: t, kind: "bullet" }); });
      });
      addSection(title, lines);
    }
    rowSection("Experience", data.experience, "Experience");
    rowSection("Education", data.education, "Education");
    var skills = String(data.skills == null ? "" : data.skills).split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    if (skills.length) addSection("Skills", wrapLines(skills.join(" · "), RESUME_CPL).map(function (t) { return { text: t, kind: "body" }; }));
    rowSection("Projects", data.projects, "Projects");
    // Flat line plan: name/contact, then per section a heading line,
    // its lines, and one blank separator line between sections.
    var flat = [];
    sections.forEach(function (s, i) {
      if (i > 0) flat.push("");
      if (s.kind === "section") flat.push(s.title.toUpperCase());
      s.lines.forEach(function (l) { flat.push(l.text); });
    });
    return {
      name: name, contact: contact, sections: sections, lines: flat,
      charsPerLine: RESUME_CPL, linesPerPage: RESUME_LPP,
      pageCount: Math.max(1, Math.ceil(flat.length / RESUME_LPP))
    };
  }
  function cleanPdfText(s) {
    return String(s == null ? "" : s)
      .replace(/₹/g, "Rs.")
      .replace(/[^\x00-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u20AC]/g, "");
  }
  TK.register("resume-builder", function (root) {
    var shell = formShell(root, {
      note: "One clean <strong>single-column template</strong> — that is the honest offer here: one layout, done properly, not a gallery of templates. " +
        "The preview and the PDF use the same plan: A4, Helvetica, text wrapped at <strong>88 characters per line, 46 lines per page</strong>. " +
        "The PDF is a real text PDF (selectable text, standard fonts) built in your browser with PDF-lib — nothing is uploaded. " +
        "Row format: <em>Role | Company | Period | What you did</em> (the last part is optional).",
      fields: [
        { id: "name", label: "Full name", def: "Asha Rao" },
        { id: "contact", label: "Contact line (email · phone · city · links)", def: "asha.rao@example.com · 98765 43210 · Bengaluru · linkedin.com/in/asharao" },
        { id: "skills", label: "Skills (comma separated)", def: "Microsoft Fabric, PySpark, Delta Lake, Power BI, SQL, Python" }
      ],
      rowsLabel: "Summary — 2 to 3 lines about you",
      sample: "Data engineer with 4 years of experience building lakehouse pipelines and Power BI reports for retail and healthcare clients.",
      runLabel: "Build resume preview",
      run: function (summaryText, vals, out) {
        var data = {
          name: vals.name, contact: vals.contact, skills: vals.skills, summary: summaryText,
          experience: root.querySelector(".rb-exp").value, education: root.querySelector(".rb-edu").value, projects: root.querySelector(".rb-proj").value
        };
        var r = buildResume(data);
        var preview = r.sections.map(function (s) {
          if (s.kind === "header") return s.lines.map(function (l) { return '<div class="' + (l.kind === "name" ? "rb-name" : "rb-contact") + '">' + TK.esc(l.text) + "</div>"; }).join("");
          return '<div class="rb-sec"><div class="rb-sec-title">' + TK.esc(s.title) + "</div>" + s.lines.map(function (l) {
            return '<div class="' + (l.kind === "item-title" ? "rb-item" : l.kind === "bullet" ? "rb-bullet" : "rb-body") + '">' + TK.esc(l.text) + "</div>";
          }).join("") + "</div>";
        }).join("");
        out.innerHTML = statGrid([["Sections", r.sections.length - 1], ["Wrapped lines", r.lines.length], ["Estimated pages", r.pageCount]]) +
          '<div class="rb-preview" style="border:1px solid var(--hatch-widget-border,#ccc);padding:16px;margin:10px 0;font-family:Georgia,serif;line-height:1.45">' + preview + "</div>" +
          '<div class="btn-row"><button type="button" class="btn primary rb-pdf">Download PDF</button></div>' +
          "<p class='muted'>Page estimate uses the stated plan (" + r.charsPerLine + " chars/line × " + r.linesPerPage + " lines/page). One template only — if you need a two-column or photo layout, a dedicated resume designer is the better tool.</p>";
        out.querySelector(".rb-pdf").addEventListener("click", async function () {
          try {
            var PDFLib = window.PDFLib;
            if (!PDFLib) throw new Error("The PDF library is still loading — please try again in a moment.");
            var doc = await PDFLib.PDFDocument.create();
            doc.setTitle(cleanPdfText(r.name) + " — Resume");
            doc.setCreator("ToolKaro — Resume Builder");
            var font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
            var bold = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
            var dark = PDFLib.rgb(0.12, 0.12, 0.12), grey = PDFLib.rgb(0.4, 0.4, 0.4);
            var W = 595.28, H = 841.89, ML = 54, MR = 36, MT = 48, MB = 48;
            var page = doc.addPage([W, H]), y = H - MT;
            function ensure(h) { if (y - h < MB) { page = doc.addPage([W, H]); y = H - MT; } }
            function draw(text, fnt, size, lh, x, color) {
              ensure(lh);
              if (text) page.drawText(cleanPdfText(text), { x: x, y: y - size, size: size, font: fnt, color: color || dark });
              y -= lh;
            }
            r.sections.forEach(function (s, si) {
              if (si > 0) y -= 6;
              if (s.kind === "header") {
                s.lines.forEach(function (l) {
                  if (l.kind === "name") draw(l.text, bold, 20, 25, ML);
                  else draw(l.text, font, 10.5, 15, ML, grey);
                });
                y -= 2; ensure(10);
                page.drawLine({ start: { x: ML, y: y }, end: { x: W - MR, y: y }, thickness: 1, color: PDFLib.rgb(0.7, 0.7, 0.7) });
                y -= 8;
              } else {
                draw(s.title.toUpperCase(), bold, 12.5, 18, ML);
                s.lines.forEach(function (l) {
                  if (l.kind === "item-title") draw(l.text, bold, 11, 16, ML);
                  else if (l.kind === "bullet") draw("•  " + l.text, font, 11, 16, ML + 8);
                  else draw(l.text, font, 11, 16, ML);
                });
              }
            });
            var pages = doc.getPages(), total = pages.length;
            pages.forEach(function (p, i) {
              var label = "Page " + (i + 1) + " of " + total, w = font.widthOfTextAtSize(label, 9);
              p.drawText(label, { x: (W - w) / 2, y: 24, size: 9, font: font, color: grey });
            });
            var bytes = await doc.save();
            TK.download(new Blob([bytes], { type: "application/pdf" }), "resume.pdf");
            TK.toast("PDF downloaded");
          } catch (e) { TK.toast("⚠ " + e.message); }
        });
      }
    });
    // Extra row textareas for experience / education / projects, placed
    // just above the output by moving them into the shell before Run.
    var extra = TK.el('<div class="b14-extra">' +
      '<label class="fld"><span>Experience rows — Role | Company | Period | What you did (one per line)</span><textarea class="rb-exp" rows="4"></textarea></label>' +
      '<label class="fld"><span>Education rows — Degree | Institution | Period | Note (one per line)</span><textarea class="rb-edu" rows="3"></textarea></label>' +
      '<label class="fld"><span>Project rows — Name | Tools used | What it does (one per line)</span><textarea class="rb-proj" rows="3"></textarea></label></div>');
    extra.querySelector(".rb-exp").value = "Data Engineer | Apollo Retail Group | 2022 – Present | Built Delta Lake pipelines for 40+ stores; cut report refresh time from 3 hours to 20 minutes.\nJunior Data Analyst | DataWorks | 2020 – 2022 | Automated weekly sales reports in Python and Power BI.";
    extra.querySelector(".rb-edu").value = "BCA | Bangalore University | 2017 – 2020 | First class with distinction";
    extra.querySelector(".rb-proj").value = "Sales Lakehouse | Fabric, PySpark | One copy of sales truth for 3 departments";
    var outEl = shell.wrap.querySelector(".b14-out");
    shell.wrap.insertBefore(extra, outEl);
    shell.run();
  }, makeLogic(buildResume, { buildResume: buildResume, parsePipeRows: parsePipeRows }));

  // ═══════════ 2. Cover Letter Maker (career) ═══════════
  function buildCoverLetter(input) {
    input = input || {};
    function req(v, label) { var s = String(v == null ? "" : v).trim(); if (!s) throw new Error("Enter " + label + "."); return s; }
    var name = req(input.name, "your name");
    var role = req(input.role, "the role you are applying for");
    var company = req(input.company, "the company name");
    var dateStr = fmtDate(req(input.date, "the letter date"));
    var manager = String(input.manager == null ? "" : input.manager).trim();
    var contact = String(input.contact == null ? "" : input.contact).trim();
    var skills = (Array.isArray(input.skills) ? input.skills : String(input.skills == null ? "" : input.skills).split(",")).map(function (s) { return String(s).trim(); }).filter(Boolean);
    if (skills.length < 1) throw new Error("Add at least one skill or achievement — the middle paragraph is built from them.");
    var skillLine = skills.length === 1 ? skills[0] : skills.slice(0, -1).join(", ") + " and " + skills[skills.length - 1];
    var lines = [];
    lines.push(name);
    if (contact) lines.push(contact);
    lines.push("");
    lines.push(dateStr);
    lines.push("");
    lines.push("Dear " + (manager || "Hiring Manager") + ",");
    lines.push("");
    lines.push("I am writing to apply for the " + role + " position at " + company + ". The role matches my experience closely, and I would welcome the chance to bring my skills to your team.");
    lines.push("");
    lines.push("In my work so far, I have built strengths in " + skillLine + ". These have taught me to deliver carefully, communicate clearly with the people who depend on the work, and keep improving how the work gets done — habits I would bring to " + company + " from the first week.");
    lines.push("");
    lines.push("I would be glad to discuss how my background fits what " + company + " is hiring for. Thank you for your time and consideration; I look forward to hearing from you.");
    lines.push("");
    lines.push("Sincerely,");
    lines.push(name);
    var text = lines.join("\n");
    return { text: text, name: name, role: role, company: company, date: dateStr, skills: skills };
  }
  TK.register("cover-letter-maker", function (root) {
    formShell(root, {
      note: "Writes a complete <strong>formal cover letter</strong> — sender block, date, salutation, three body paragraphs and a sign-off — ready to print or attach. " +
        "That is different from the Cover Letter Audit (which only <em>checks</em> a letter you already wrote) and from the short cover <em>email</em> maker for internships: an email is a few lines in an inbox, this is the full letter. " +
        "The date comes from the date field below — change it and the letter changes; nothing is dated automatically.",
      fields: [
        { id: "name", label: "Your full name", def: "Asha Rao" },
        { id: "contact", label: "Contact line (email · phone · city)", def: "asha.rao@example.com · 98765 43210 · Bengaluru" },
        { id: "date", label: "Letter date", type: "date", def: "2026-12-09" },
        { id: "role", label: "Role you are applying for", def: "Data Engineer" },
        { id: "company", label: "Company", def: "Northwind Traders" },
        { id: "manager", label: "Hiring manager's name (blank = 'Hiring Manager')", def: "" }
      ],
      rowsLabel: "Your 3 strongest skills / achievements (comma separated, or one per line)",
      sample: "building Delta Lake pipelines in Microsoft Fabric, automating Power BI reporting for 40+ stores, mentoring two junior analysts",
      runLabel: "Write the letter",
      run: function (skillsText, vals, out) {
        var skills = skillsText.split(/[\n,]/).map(function (s) { return s.trim(); }).filter(Boolean);
        var r = buildCoverLetter({ name: vals.name, contact: vals.contact, date: vals.date, role: vals.role, company: vals.company, manager: vals.manager, skills: skills });
        out.innerHTML = '<label class="fld"><span>Your cover letter</span><textarea rows="16" readonly>' + TK.esc(r.text) + "</textarea></label>" +
          "<p class='muted'>Read it once before sending: replace any line that could describe anyone with one concrete number or project from your own work — that single edit is worth more than any template.</p>";
        textButtons(out, function () { return r.text; }, "cover-letter.txt");
      }
    });
  }, makeLogic(buildCoverLetter, { buildCoverLetter: buildCoverLetter }));

  // ═══════════ 3. Work Experience Calculator (career) ═══════════
  // Merge rule (stated on the page): stints are sorted by start date and
  // overlapping or touching stints are merged into one span BEFORE
  // totalling, so two jobs held at the same time never double-count.
  // A stint's length is counted in whole calendar months plus days.
  function parseStints(input) {
    var raw = [];
    if (Array.isArray(input)) raw = input.map(function (s) { return { start: s.start, end: s.end, label: s.label || "" }; });
    else {
      String(input == null ? "" : input).split(/\r?\n/).forEach(function (line, i) {
        var t = line.trim(); if (!t) return;
        var p = t.split(",").map(function (s) { return s.trim(); });
        if (p.length < 2) throw new Error("Stint line " + (i + 1) + " needs a start and an end date: YYYY-MM-DD, YYYY-MM-DD, Label.");
        raw.push({ start: p[0], end: p[1], label: p.slice(2).join(", ") });
      });
    }
    if (!raw.length) throw new Error("Add at least one stint — Start date, End date, Label.");
    return raw.map(function (s, i) {
      var st = parseDate(s.start, "Stint " + (i + 1) + " start");
      var en = parseDate(s.end, "Stint " + (i + 1) + " end");
      if (en.getTime() <= st.getTime()) throw new Error("Stint " + (i + 1) + ": the end date must be after the start date.");
      return { start: iso(st), end: iso(en), label: s.label || "", months: fullMonths(st, en), days: diffDays(st, en) };
    });
  }
  function workExperience(input) {
    var stints = parseStints(input);
    var spans = stints.map(function (s) { return { start: s.start, end: s.end }; }).sort(function (a, b) { return a.start < b.start ? -1 : 1; });
    var merged = [];
    spans.forEach(function (s) {
      var last = merged[merged.length - 1];
      if (last && s.start <= last.end) { if (s.end > last.end) last.end = s.end; }
      else merged.push({ start: s.start, end: s.end });
    });
    var totalMonths = 0, totalDays = 0;
    merged.forEach(function (m) {
      var a = parseDate(m.start, "Start"), b = parseDate(m.end, "End");
      m.months = fullMonths(a, b); m.days = diffDays(a, b);
      totalMonths += m.months; totalDays += m.days;
    });
    var gaps = [];
    for (var i = 1; i < merged.length; i++) {
      var from = parseDate(merged[i - 1].end, "End"), to = parseDate(merged[i].start, "Start");
      gaps.push({ from: merged[i - 1].end, to: merged[i].start, months: fullMonths(from, to), days: diffDays(from, to) });
    }
    return {
      stints: stints, merged: merged, gaps: gaps,
      totalMonths: totalMonths, totalDays: totalDays,
      totalYears: Math.floor(totalMonths / 12), totalRemMonths: totalMonths % 12
    };
  }
  TK.register("work-experience-calculator", function (root) {
    formShell(root, {
      note: "Add every job stint and get the honest total. <strong>Merge rule:</strong> stints are sorted by start date and any that overlap (or touch) are merged into one span <em>before</em> totalling — two jobs held at the same time never double-count, which is exactly what a plain date-difference tool gets wrong. " +
        "For a current job, put the date you want counted <em>up to</em> in the end column — there is no hidden 'today'. Lengths are whole calendar months plus days.",
      rowsLabel: "One stint per line — Start (YYYY-MM-DD), End (YYYY-MM-DD), Label",
      sample: "2020-01-01, 2022-01-01, Junior Analyst at DataWorks\n2022-06-01, 2023-06-01, Analyst at Northwind",
      runLabel: "Calculate total experience",
      run: function (text, vals, out) {
        var r = workExperience(text);
        out.innerHTML = statGrid([["Total experience", r.totalYears + " yrs " + r.totalRemMonths + " mos"], ["Total months", r.totalMonths], ["Stints entered", r.stints.length], ["Gaps found", r.gaps.length]]) +
          "<p>Formula: each stint = whole calendar months from start to end; overlapping stints are merged first, then the merged spans are added.</p>" +
          tableHTML(["Stint", "From", "To", "Length"], r.stints.map(function (s) { return [s.label || "—", s.start, s.end, s.months + " months (" + s.days + " days)"]; })) +
          (r.merged.length < r.stints.length ? "<p><strong>After merging overlaps:</strong></p>" + tableHTML(["Merged span", "From", "To", "Length"], r.merged.map(function (m, i) { return ["Span " + (i + 1), m.start, m.end, m.months + " months"]; })) : "") +
          (r.gaps.length ? "<p><strong>Gaps between jobs:</strong></p>" + tableHTML(["Gap from", "Gap to", "Length"], r.gaps.map(function (g) { return [g.from, g.to, g.months + " months (" + g.days + " days)"]; })) : "<p>No gaps — the merged spans run back to back or overlap.</p>") +
          "<p class='muted'>State it the way employers read it: " + r.totalYears + " years " + r.totalRemMonths + " months of experience (" + r.totalMonths + " months in total, overlaps counted once).</p>";
        csvButtons(out, toCSV([["Stint", "From", "To", "Months", "Days"]].concat(r.stints.map(function (s) { return [s.label, s.start, s.end, s.months, s.days]; }))), "work-experience.csv");
      }
    });
  }, makeLogic(workExperience, { workExperience: workExperience, parseStints: parseStints }));

  // ═══════════ 4. Text to Handwriting Maker (study) ═══════════
  // Pure part: paginate() wraps text and cuts it into pages of lines.
  // Render part: each page is drawn on a canvas in Caveat, a real
  // handwriting font BUNDLED with the site (vendor/fonts/Caveat.ttf,
  // SIL Open Font License 1.1 — see vendor/fonts/Caveat-OFL.txt), so the
  // handwriting looks the same on every device instead of depending on
  // whatever cursive font the device happens to have. The @font-face
  // rule is injected once, the font is loaded via document.fonts before
  // drawing, and the device cursive stack remains only as a fallback if
  // the bundled file cannot load.
  function paginate(text, charsPerLine, linesPerPage) {
    var cpl = num(charsPerLine == null ? 40 : charsPerLine, "Characters per line", 5);
    var lpp = num(linesPerPage == null ? 16 : linesPerPage, "Lines per page", 1);
    if (Math.floor(cpl) !== cpl || Math.floor(lpp) !== lpp) throw new Error("Characters per line and lines per page must be whole numbers.");
    if (String(text == null ? "" : text).trim() === "") throw new Error("Type some text first — the pages are made from your words.");
    var lines = wrapLines(String(text), cpl);
    var pages = [];
    for (var i = 0; i < lines.length; i += lpp) pages.push(lines.slice(i, i + lpp));
    return { pages: pages, pageCount: pages.length, totalLines: lines.length, charsPerLine: cpl, linesPerPage: lpp };
  }
  TK.register("text-to-handwriting-maker", function (root) {
    formShell(root, {
      note: "Turns <strong>your own typed text</strong> into handwriting-style notebook pages you can download as PNG images. " +
        "<strong>About the handwriting:</strong> the pages are written in <strong>Caveat</strong>, a real handwriting font bundled with this site (SIL Open Font License), so the handwriting looks the same on every device — no device-font lottery. Slight per-line tilt and baseline wobble (from a fixed seed, so your preview is stable) keeps it from looking typed. " +
        "That is what makes it different from the Handwriting Practice Sheet Maker, which makes blank and trace-over practice sheets — this one writes out <em>your</em> text.",
      fields: [
        { id: "cpl", label: "Characters per line", type: "number", def: "40" },
        { id: "lpp", label: "Lines per page", type: "number", def: "16" }
      ],
      rowsLabel: "Your text",
      sample: "Photosynthesis is how plants make their food. Using sunlight, water and carbon dioxide, a plant produces glucose and releases oxygen. The green pigment chlorophyll, found in the leaves, captures the light energy that drives the whole process.",
      runLabel: "Make handwriting pages",
      run: function (text, vals, out) {
        var r = paginate(text, parseFloat(vals.cpl), parseFloat(vals.lpp));
        out.innerHTML = statGrid([["Pages", r.pageCount], ["Lines", r.totalLines], ["Per line", r.charsPerLine + " chars"], ["Font", "Caveat (bundled)"]]) +
          '<div class="hw-pages"></div>' +
          "<p class='muted'>Ruled lines, a red margin and a gentle seeded wobble are drawn on every page. Download each page as a PNG and print or share it.</p>";
        var holder = out.querySelector(".hw-pages");
        // Inject the bundled handwriting font once, then draw — waiting
        // for document.fonts.load so the canvas uses Caveat, not a
        // fallback. Path is relative to the tool page (tools/<id>/).
        if (!document.getElementById("tk-caveat-face")) {
          var st = document.createElement("style");
          st.id = "tk-caveat-face";
          st.textContent = '@font-face { font-family: "Caveat"; src: url("../../vendor/fonts/Caveat.ttf") format("truetype"); font-weight: 400 700; font-display: swap; }';
          document.head.appendChild(st);
        }
        var drawAll = function () { holder.innerHTML = ""; drawPages(); };
        if (document.fonts && document.fonts.load) {
          var drawn = false;
          document.fonts.load('34px "Caveat"').then(function () { if (!drawn) { drawn = true; drawAll(); } }).catch(function () { if (!drawn) { drawn = true; drawAll(); } });
          setTimeout(function () { if (!drawn) { drawn = true; drawAll(); } }, 1500);
        } else drawAll();
        function drawPages() {
        var rng = mulberry32(20261209);
        r.pages.forEach(function (pageLines, pi) {
          var W = 794, H = 1123, ML = 84, MR = 48, TOP = 96, LH = 52;
          var cv = document.createElement("canvas");
          cv.width = W; cv.height = H;
          cv.style.cssText = "max-width:100%;height:auto;border:1px solid #bbb;background:#fff;display:block;margin:10px 0";
          var ctx = cv.getContext("2d");
          ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = "#c8d8ee"; ctx.lineWidth = 1;
          for (var li = 0; li < r.linesPerPage; li++) {
            var ly = TOP + li * LH;
            ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(W, ly); ctx.stroke();
          }
          ctx.strokeStyle = "#e88"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(ML - 18, 0); ctx.lineTo(ML - 18, H); ctx.stroke();
          ctx.fillStyle = "#1a2a6b";
          ctx.font = '34px "Caveat", "Segoe Script", "Bradley Hand", cursive';
          ctx.textBaseline = "alphabetic";
          pageLines.forEach(function (line, i2) {
            var y = TOP + i2 * LH - 10 + (rng() * 4 - 2);
            ctx.save();
            ctx.translate(ML, y);
            ctx.rotate((rng() * 0.008 - 0.004));
            ctx.fillText(line, 0, 0);
            ctx.restore();
          });
          ctx.fillStyle = "#888"; ctx.font = "16px sans-serif";
          ctx.fillText("Page " + (pi + 1) + " of " + r.pageCount, W / 2 - 40, H - 24);
          holder.appendChild(cv);
          var btn = TK.el('<div class="btn-row"><button type="button" class="btn ghost">Download page ' + (pi + 1) + " (PNG)</button></div>");
          btn.querySelector("button").addEventListener("click", function () {
            if (cv.toBlob) cv.toBlob(function (b) { if (b) TK.download(b, "handwriting-page-" + (pi + 1) + ".png"); });
            else TK.downloadText(cv.toDataURL("image/png"), "handwriting-page-" + (pi + 1) + ".png");
          });
          holder.appendChild(btn);
        });
        }
      }
    });
  }, makeLogic(paginate, { paginate: paginate }));

  // ═══════════ 5. Pregnancy Due Date Calculator (utilities) ═══════════
  // Naegele's rule: due date = LMP + 280 days, which is the same rule
  // stated the classic way as LMP + 7 days − 3 months + 1 year (the two
  // can differ by a day or two in some months because months have
  // uneven lengths — both figures are shown).
  function pregnancyDue(input) {
    input = input || {};
    var lmp = parseDate(input.lmp, "First day of last period (LMP)");
    var on = parseDate(input.onDate, "Calculate age on date");
    if (on.getTime() < lmp.getTime()) throw new Error("The 'on date' is before the LMP — pick a date on or after the last period.");
    var due = addDays(lmp, 280);
    var nae = new Date(Date.UTC(lmp.getUTCFullYear() + 1, lmp.getUTCMonth() - 3, lmp.getUTCDate() + 7));
    var days = diffDays(lmp, on);
    var weeks = Math.floor(days / 7), rem = days % 7;
    var trimester = days < 98 ? 1 : days < 196 ? 2 : 3;
    return {
      lmp: iso(lmp), dueDate: iso(due), naegeleDate: iso(nae), onDate: iso(on),
      daysPregnant: days, weeks: weeks, remDays: rem, trimester: trimester,
      firstTrimesterEnd: iso(addDays(lmp, 97)), secondTrimesterEnd: iso(addDays(lmp, 195)),
      thirdTrimesterStart: iso(addDays(lmp, 196)), daysToDue: diffDays(on, due)
    };
  }
  TK.register("pregnancy-due-date-calculator", function (root) {
    TK.calcTool(root, [
      { id: "lmp", label: "First day of last menstrual period (LMP)", type: "date", def: "2026-01-01" },
      { id: "onDate", label: "Show gestational age on this date", type: "date", def: "2026-04-11" }
    ], function (v) {
      var r = pregnancyDue(v);
      return statGrid([["Due date (EDD)", fmtDate(r.dueDate)], ["Gestational age on " + fmtDate(r.onDate), r.weeks + " weeks " + r.remDays + " days"], ["Trimester", "Trimester " + r.trimester], ["Days to due date", r.daysToDue]]) +
        "<p>Working (Naegele's rule): Due date = LMP + 280 days = " + fmtDate(r.lmp) + " + 280 days = <strong>" + fmtDate(r.dueDate) + "</strong>. " +
        "The same rule the classic way — LMP + 7 days − 3 months + 1 year — gives " + fmtDate(r.naegeleDate) + "; the two can differ by a day or two because months have uneven lengths.</p>" +
        "<p>Gestational age = days since LMP = " + r.daysPregnant + " days = " + r.weeks + " weeks and " + r.remDays + " days. Trimester boundaries on this LMP: trimester 1 ends " + fmtDate(r.firstTrimesterEnd) + " (13 weeks 6 days), trimester 2 ends " + fmtDate(r.secondTrimesterEnd) + " (27 weeks 6 days), trimester 3 runs from " + fmtDate(r.thirdTrimesterStart) + " to the due date.</p>" +
        "<p class='muted'><strong>Estimate only — not medical advice.</strong> Only about 1 in 20 babies arrive on the due date itself; a dating scan and your doctor or midwife override this estimate.</p>";
    });
  }, makeLogic(pregnancyDue, { pregnancyDue: pregnancyDue }));

  // ═══════════ 6. Ovulation Calculator (utilities) ═══════════
  // Stated rule: ovulation ≈ next period start − 14 days (the luteal
  // phase is treated as a fixed 14 days), i.e. LMP + (cycle − 14).
  // Fertile window = 5 days before ovulation through 1 day after.
  function ovulationCalc(input) {
    input = input || {};
    var lmp = parseDate(input.lastPeriod, "First day of last period");
    var cycle = num(input.cycleLength, "Cycle length (days)");
    if (Math.floor(cycle) !== cycle || cycle < 20 || cycle > 45) throw new Error("Cycle length must be a whole number of days between 20 and 45.");
    var next1 = addDays(lmp, cycle);
    var ov = addDays(next1, -14);
    return {
      lastPeriod: iso(lmp), cycleLength: cycle,
      ovulationDay: iso(ov), fertileStart: iso(addDays(ov, -5)), fertileEnd: iso(addDays(ov, 1)),
      nextPeriods: [iso(next1), iso(addDays(lmp, cycle * 2)), iso(addDays(lmp, cycle * 3))]
    };
  }
  TK.register("ovulation-calculator", function (root) {
    TK.calcTool(root, [
      { id: "lastPeriod", label: "First day of last period", type: "date", def: "2026-01-01" },
      { id: "cycleLength", label: "Usual cycle length (days, from one period start to the next)", def: 28, min: 20 }
    ], function (v) {
      var r = ovulationCalc(v);
      return statGrid([["Estimated ovulation", fmtDate(r.ovulationDay)], ["Fertile window", fmtDate(r.fertileStart) + " – " + fmtDate(r.fertileEnd)], ["Next period", fmtDate(r.nextPeriods[0])], ["Cycle length", r.cycleLength + " days"]]) +
        "<p>Working (stated rule): ovulation falls about <strong>14 days before the next period</strong>, whatever the cycle length — so ovulation ≈ " + fmtDate(r.lastPeriod) + " + (" + r.cycleLength + " − 14) days = <strong>" + fmtDate(r.ovulationDay) + "</strong>. " +
        "The fertile window is the 5 days before ovulation plus the day after it (sperm can survive up to about 5 days; the egg about a day): " + fmtDate(r.fertileStart) + " to " + fmtDate(r.fertileEnd) + ".</p>" +
        "<p>Next periods on a " + r.cycleLength + "-day cycle: " + r.nextPeriods.map(function (d) { return fmtDate(d); }).join(" · ") + ".</p>" +
        "<p class='muted'><strong>Estimate only.</strong> Real cycles vary month to month and ovulation does not always sit exactly 14 days before a period — do not rely on this alone for conception planning or contraception; ovulation test kits and a clinician measure it directly.</p>";
    });
  }, makeLogic(ovulationCalc, { ovulationCalc: ovulationCalc }));

  // ═══════════ 7. Pet Age Calculator (utilities) ═══════════
  // Rough published convention (stated on the page), NOT the old
  // "× 7" rule: year 1 ≈ 15 human years, year 2 adds ≈ 9, later years
  // add a per-year amount — dogs: small ≈ 4, medium ≈ 5, large ≈ 6;
  // cats ≈ 4 at any size. Part-years are pro-rated on the next year's
  // increment.
  var DOG_LATER = { small: 4, medium: 5, large: 6 };
  function petAge(input) {
    input = input || {};
    var species = String(input.species || "dog").toLowerCase();
    if (species !== "dog" && species !== "cat") throw new Error("Species must be dog or cat.");
    var age = num(input.ageYears, "Pet age (years)", 0.01);
    if (age > 40) throw new Error("Pet age must be 40 years or less for this chart.");
    var size = String(input.size || "medium").toLowerCase();
    if (species === "dog" && !DOG_LATER[size]) throw new Error("Dog size must be small, medium or large.");
    var later = species === "cat" ? 4 : DOG_LATER[size];
    var increments = species === "cat" ? [15, 10] : [15, 9]; // feline chart: year 2 adds ~10, then ~4/yr
    var full = Math.floor(age), human = 0, i;
    for (i = 0; i < full; i++) human += i < 2 ? increments[i] : later;
    var frac = round2(age - full);
    if (frac > 0) human += frac * (full < 2 ? increments[full] : later);
    return {
      species: species, size: species === "dog" ? size : "any", ageYears: age,
      humanYears: Math.round(human * 10) / 10, laterPerYear: later,
      chart: species === "cat" ? "Cat chart: year 1 \u2248 15, year 2 adds \u2248 10, later years add \u2248 4 each" : "Year 1 \u2248 15, year 2 adds \u2248 9, later years add \u2248 " + later + " each"
    };
  }
  TK.register("pet-age-calculator", function (root) {
    TK.calcTool(root, [
      { id: "species", label: "Pet", type: "select", def: "dog", options: [{ v: "dog", t: "Dog" }, { v: "cat", t: "Cat" }] },
      { id: "size", label: "Dog size (ignored for cats)", type: "select", def: "medium", options: [{ v: "small", t: "Small (under ~10 kg)" }, { v: "medium", t: "Medium (~10–25 kg)" }, { v: "large", t: "Large (over ~25 kg)" }] },
      { id: "ageYears", label: "Pet's age (years — decimals allowed, e.g. 2.5)", def: 3, min: 0 }
    ], function (v) {
      var r = petAge(v);
      return "<p class='big'>A " + r.ageYears + "-year-old " + r.species + (r.species === "dog" ? " (" + r.size + ")" : "") + " is roughly <strong>" + r.humanYears + " in human years</strong>.</p>" +
        "<p>Working (stated chart): " + r.chart + ". The first " + Math.min(2, Math.floor(r.ageYears)) + " year(s) and each later year are added at those rates; part-years are pro-rated.</p>" +
        "<p class='muted'><strong>Rough convention, not veterinary fact.</strong> The old 'multiply by 7' rule is not used — real ageing depends on breed, size, health and lifestyle, and big dogs age faster than small ones. Your vet's judgement beats any chart.</p>";
    });
  }, makeLogic(petAge, { petAge: petAge }));

  // ═══════════ 8. Ring Size Converter (utilities) ═══════════
  // Single source of truth: the diameter table below (a standard
  // published chart for US sizes 3–15 in half sizes). Circumference =
  // π × diameter, EU = circumference in mm (the EU convention), UK
  // letters are the chart's paired letters, India ≈ circumference − 40
  // (stated approximation). Every input is first converted to
  // circumference mm, then matched to the NEAREST table row — the
  // unreliable "India ≈ US + 8.5" shortcut is never used.
  var RING_TABLE = [
    { us: 3, uk: "H", dia: 14.1 }, { us: 3.5, uk: "I", dia: 14.5 },
    { us: 4, uk: "J", dia: 14.9 }, { us: 4.5, uk: "J½", dia: 15.3 },
    { us: 5, uk: "K½", dia: 15.7 }, { us: 5.5, uk: "L", dia: 16.1 },
    { us: 6, uk: "L½", dia: 16.5 }, { us: 6.5, uk: "M½", dia: 16.9 },
    { us: 7, uk: "N", dia: 17.3 }, { us: 7.5, uk: "O", dia: 17.7 },
    { us: 8, uk: "O½", dia: 18.1 }, { us: 8.5, uk: "P", dia: 18.5 },
    { us: 9, uk: "P½", dia: 19.0 }, { us: 9.5, uk: "Q", dia: 19.4 },
    { us: 10, uk: "R", dia: 19.8 }, { us: 10.5, uk: "R½", dia: 20.2 },
    { us: 11, uk: "S½", dia: 20.6 }, { us: 11.5, uk: "T", dia: 21.0 },
    { us: 12, uk: "T½", dia: 21.4 }, { us: 12.5, uk: "U½", dia: 21.8 },
    { us: 13, uk: "V", dia: 22.2 }, { us: 13.5, uk: "V½", dia: 22.6 },
    { us: 14, uk: "W½", dia: 23.0 }, { us: 14.5, uk: "X", dia: 23.4 },
    { us: 15, uk: "X½", dia: 23.8 }
  ].map(function (r) {
    var circ = Math.round(r.dia * Math.PI * 10) / 10;
    return { us: r.us, uk: r.uk, diameterMm: r.dia, circumferenceMm: circ, eu: Math.round(circ), india: Math.round(circ - 40) };
  });
  function nearestRing(circ) {
    var best = null, bd = Infinity;
    RING_TABLE.forEach(function (r) { var d = Math.abs(r.circumferenceMm - circ); if (d < bd) { bd = d; best = r; } });
    return best;
  }
  function ringConvert(input) {
    input = input || {};
    var system = String(input.system || "").toLowerCase();
    var value = input.value;
    var circ;
    if (system === "circumference") circ = num(value, "Circumference (mm)", 30);
    else if (system === "diameter") circ = num(value, "Diameter (mm)", 10) * Math.PI;
    else if (system === "us") { var usN = num(value, "US size", 1); circ = nearestRing(usN * 3.14159).circumferenceMm; var byUs = null, bd2 = Infinity; RING_TABLE.forEach(function (r) { var d = Math.abs(r.us - usN); if (d < bd2) { bd2 = d; byUs = r; } }); return Object.assign({ inputSystem: "us", inputValue: value }, byUs); }
    else if (system === "eu") { var euN = num(value, "EU size", 30); circ = euN; }
    else if (system === "india") { var inN = num(value, "India size", 1); circ = inN + 40; }
    else if (system === "uk") {
      var want = String(value == null ? "" : value).trim().toUpperCase().replace("1/2", "½").replace(" ", "");
      var row = null;
      RING_TABLE.forEach(function (r) { if (r.uk.toUpperCase() === want) row = r; });
      if (!row) throw new Error("UK size '" + value + "' is not in the table (this chart runs H to X½).");
      return Object.assign({ inputSystem: "uk", inputValue: value }, row);
    } else throw new Error("Choose a system to convert from: US, UK, EU, India, diameter or circumference.");
    if (circ > 90) throw new Error("That circumference is far outside the table (US 3–15) — check the measurement.");
    return Object.assign({ inputSystem: system, inputValue: value }, nearestRing(circ));
  }
  TK.register("ring-size-converter", function (root) {
    var shell = formShell(root, {
      note: "Every system is converted through <strong>one table</strong>: your input is first turned into inside circumference in mm, then matched to the nearest row of a standard published chart for <strong>US 3–15 (half sizes)</strong> with its diameter, UK letter and EU size. " +
        "EU size = circumference in mm by definition; India size ≈ circumference − 40 (stated approximation). The popular 'India = US + 8.5' shortcut is <em>not</em> used — it drifts by a full size at the ends of the range. Between rows, the nearest row wins.",
      fields: [
        { id: "value", label: "Your size / measurement (for UK, type the letter, e.g. L½ or L1/2)", def: "51.8" }
      ],
      runLabel: "Convert ring size",
      run: function (unused, vals, out) {
        var system = root.querySelector(".b14-ring-system").value;
        var r = ringConvert({ system: system, value: system === "uk" ? vals.value : parseFloat(vals.value) });
        out.innerHTML = statGrid([["US", r.us], ["UK", r.uk], ["EU", r.eu], ["India (approx)", r.india], ["Diameter", r.diameterMm + " mm"], ["Circumference", r.circumferenceMm + " mm"]]) +
          "<p>Working: input → circumference " + r.circumferenceMm + " mm → nearest table row = US " + r.us + " (diameter " + r.diameterMm + " mm, circumference = π × diameter). EU = " + r.eu + " (the circumference rounded, which is how EU sizes are defined); India ≈ " + r.circumferenceMm + " − 40 = " + r.india + ".</p>" +
          "<p class='muted'>Measure at the end of the day, on the finger the ring is for, and size up if you fall between rows and the band is wide. Charts vary slightly between jewellers — for an expensive ring, a jeweller's ring gauge beats any table.</p>" +
          tableHTML(["US", "UK", "EU", "India ≈", "Diameter (mm)", "Circumference (mm)"], RING_TABLE.map(function (x) { return [x.us, x.uk, x.eu, x.india, x.diameterMm, x.circumferenceMm]; }));
      }
    });
    var selWrap = TK.el('<label class="fld"><span>Convert from</span><select class="b14-ring-system">' +
      '<option value="circumference" selected>Circumference (mm)</option><option value="diameter">Diameter (mm)</option>' +
      '<option value="us">US size</option><option value="uk">UK letter</option><option value="eu">EU size</option><option value="india">India size</option></select></label>');
    var fieldsWrap = root.querySelector(".b14-fields");
    if (fieldsWrap) fieldsWrap.appendChild(selWrap);
    shell.run();
  }, makeLogic(ringConvert, { ringConvert: ringConvert, RING_TABLE: RING_TABLE, nearestRing: nearestRing }));
})();
