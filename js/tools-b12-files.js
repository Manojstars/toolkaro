// ToolKaro Batch 12 — file tools for student submissions.
// Naming, checklists, folder structures and submission packs are all
// worked out locally; downloads (renamed copies, folder ZIPs, submission
// ZIPs) are built in the browser and nothing is uploaded anywhere.
(function () {
  "use strict";

  function esc(s) { return TK.esc(s); }
  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + esc(String(p[1])) + "</strong><span>" + esc(String(p[0])) + "</span></div>";
    }).join("") + "</div>";
  }
  function fmtBytes(n) {
    if (n === 0) return "0 B";
    var u = ["B", "KB", "MB", "GB"];
    var i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
    return (n / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2) + " " + u[i];
  }

  /* ── 1. Assignment File Namer ─────────────────────────────── */
  // Parts are joined with "_", spaces inside a part become "-", and the
  // characters Windows and most portals reject are removed.
  function cleanPart(s) {
    return String(s == null ? "" : s).trim()
      .replace(/[\\\/:*?"<>|]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-{2,}/g, "-")
      .replace(/^-+|-+$/g, "");
  }
  function buildFileName(o) {
    o = o || {};
    var parts = [o.date, o.course, o.student, o.roll, o.assignment]
      .map(cleanPart).filter(function (p) { return p.length > 0; });
    if (!parts.length) throw new Error("Fill in at least one detail — for example the course or your name — so the file has a name.");
    var ext = cleanPart(String(o.ext == null ? "" : o.ext).replace(/^\.+/, ""));
    return parts.join("_") + (ext ? "." + ext : "");
  }
  buildFileName.buildFileName = buildFileName;
  buildFileName.cleanPart = cleanPart;

  TK.register("assignment-file-namer", function (root) {
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>Date</span><input type="date" class="f-date"></label>' +
      '<label class="fld"><span>Course / subject code</span><input type="text" class="f-course" value="CS101"></label>' +
      '<label class="fld"><span>Your name</span><input type="text" class="f-student" value="Asha Sharma"></label>' +
      '<label class="fld"><span>Roll number</span><input type="text" class="f-roll" value="23"></label>' +
      '<label class="fld"><span>Assignment title</span><input type="text" class="f-asg" value="Assignment 1"></label>' +
      '<label class="fld"><span>File type (extension)</span><input type="text" class="f-ext" value="pdf"></label></div>' +
      '<div class="calc-result res" aria-live="polite"></div>' +
      '<div class="dz-slot"></div>' +
      '<div class="btn-row"><button type="button" class="btn primary dl" disabled>Download a renamed copy of my file</button></div>' +
      '<p class="muted">The renamed copy keeps the file type of the file you choose. Nothing is uploaded — the copy is made on this device.</p></div>');
    root.appendChild(wrap);
    (function () { var t = new Date(); var d = wrap.querySelector(".f-date"); if (d) d.value = t.getFullYear() + "-" + ("0" + (t.getMonth() + 1)).slice(-2) + "-" + ("0" + t.getDate()).slice(-2); })();
    var res = wrap.querySelector(".res"), dlBtn = wrap.querySelector(".dl"), chosen = null;
    function current(extOverride) {
      return buildFileName({
        date: wrap.querySelector(".f-date").value,
        course: wrap.querySelector(".f-course").value,
        student: wrap.querySelector(".f-student").value,
        roll: wrap.querySelector(".f-roll").value,
        assignment: wrap.querySelector(".f-asg").value,
        ext: extOverride != null ? extOverride : wrap.querySelector(".f-ext").value
      });
    }
    function update() {
      try { res.innerHTML = "<p class='big'>Your file name: <strong>" + esc(current()) + "</strong></p>"; }
      catch (e) { res.innerHTML = '<p class="err">⚠ ' + esc(e.message) + "</p>"; }
    }
    wrap.querySelectorAll("input").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    var dz = TK.dropzone({ multiple: false, label: "Optional: drop the file to rename — you will download a copy with the new name", onFiles: function (files) {
      chosen = files[0];
      dlBtn.disabled = false;
      TK.toast("File ready: " + chosen.name);
    } });
    wrap.querySelector(".dz-slot").appendChild(dz);
    dlBtn.addEventListener("click", function () {
      if (!chosen) { TK.toast("Choose a file first"); return; }
      try {
        var dot = chosen.name.lastIndexOf(".");
        var fileExt = dot > 0 ? chosen.name.slice(dot + 1) : wrap.querySelector(".f-ext").value;
        TK.download(chosen, current(fileExt));
        TK.toast("Renamed copy downloaded");
      } catch (e) { TK.toast(e.message); }
    });
    update();
  }, buildFileName);

  /* ── 2. Submission Checklist Maker ────────────────────────── */
  var CHECKLIST_KIND = {
    assignment: "Check the answers follow the order of the questions in the assignment.",
    practical: "Include the aim, procedure, observations and result for every practical.",
    project: "Include an introduction, the work you did, and a conclusion or results section."
  };
  var CHECKLIST_FORMAT = {
    pdf: "Export or save the final file as a PDF and check the pages are in order.",
    docx: "Save the final file as a Word document (.docx) and check the formatting looks right.",
    zip: "Put all the files in one ZIP archive and check the ZIP opens and extracts."
  };
  function buildChecklist(opts) {
    opts = opts || {};
    var kind = opts.kind || "assignment", format = opts.format || "pdf";
    if (!CHECKLIST_KIND[kind]) throw new Error("Pick what you are submitting: an assignment, a practical file or a project.");
    if (!CHECKLIST_FORMAT[format]) throw new Error("Pick the file format you will submit: PDF, Word document or ZIP.");
    var items = [
      "Name the file clearly so your teacher can identify it at a glance.",
      "Open the file once to check it opens correctly and nothing is missing.",
      CHECKLIST_KIND[kind],
      CHECKLIST_FORMAT[format]
    ];
    if (opts.coverPage) items.push("Add a cover page with your name, roll number, course and title.");
    if (opts.indexPage) items.push("Add an index page listing the sections and their page numbers.");
    if (opts.signed) items.push("Get the file signed where your teacher asked for a signature.");
    if (opts.groupWork) items.push("List every group member's name and roll number in the file.");
    return items;
  }
  buildChecklist.buildChecklist = buildChecklist;

  TK.register("submission-checklist-maker", function (root) {
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>What are you submitting?</span><select class="k"><option value="assignment">Assignment</option><option value="practical">Practical file</option><option value="project">Project</option></select></label>' +
      '<label class="fld"><span>File format</span><select class="f"><option value="pdf">PDF</option><option value="docx">Word document (.docx)</option><option value="zip">ZIP archive</option></select></label></div>' +
      '<div class="btn-row">' +
      '<label class="chk"><input type="checkbox" class="c-cover" checked> Cover page needed</label>' +
      '<label class="chk"><input type="checkbox" class="c-index" checked> Index page needed</label>' +
      '<label class="chk"><input type="checkbox" class="c-signed"> Needs a signature</label>' +
      '<label class="chk"><input type="checkbox" class="c-group"> Group work</label></div>' +
      '<div class="checks"></div><p class="note prog" aria-live="polite"></p>' +
      '<label class="fld"><span>Checklist as text (for copying)</span><textarea class="out" rows="8" readonly></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn ghost copy">Copy checklist</button>' +
      '<button type="button" class="btn ghost dl">Download .txt</button></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out"), checksEl = wrap.querySelector(".checks"), progEl = wrap.querySelector(".prog");
    var LS_KEY = "tk-submission-checklist";
    function loadTicks() { try { return JSON.parse(localStorage.getItem(LS_KEY) || "{}"); } catch (e) { return {}; } }
    function currentItems() {
      return buildChecklist({
        kind: wrap.querySelector(".k").value, format: wrap.querySelector(".f").value,
        coverPage: wrap.querySelector(".c-cover").checked, indexPage: wrap.querySelector(".c-index").checked,
        signed: wrap.querySelector(".c-signed").checked, groupWork: wrap.querySelector(".c-group").checked
      });
    }
    function refreshText() {
      var items = currentItems(), ticks = loadTicks();
      out.value = items.map(function (it, i) { return (i + 1) + ". " + (ticks[it] ? "☑" : "☐") + " " + it; }).join("\n");
      var done = items.filter(function (it) { return ticks[it]; }).length;
      progEl.textContent = done + " of " + items.length + " done" + (done === items.length && items.length ? " — ready to submit!" : "");
    }
    function update() {
      try {
        var items = currentItems(), ticks = loadTicks();
        checksEl.innerHTML = "";
        items.forEach(function (it) {
          var lab = TK.el('<label class="chk" style="display:block;margin:4px 0"><input type="checkbox"' + (ticks[it] ? " checked" : "") + "> " + esc(it) + "</label>");
          lab.querySelector("input").addEventListener("change", function () {
            var t2 = loadTicks();
            if (this.checked) t2[it] = 1; else delete t2[it];
            try { localStorage.setItem(LS_KEY, JSON.stringify(t2)); } catch (e) { /* private mode */ }
            refreshText();
          });
          checksEl.appendChild(lab);
        });
        refreshText();
      } catch (e) { out.value = "⚠ " + e.message; }
    }
    fillTemplate();
    wrap.querySelector(".p-kind").addEventListener("change", fillTemplate);
    wrap.querySelectorAll("input,select,textarea").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    wrap.querySelector(".copy").addEventListener("click", function () { if (out.value && navigator.clipboard) { navigator.clipboard.writeText(out.value); TK.toast("Checklist copied"); } });
    wrap.querySelector(".dl").addEventListener("click", function () { if (out.value) TK.downloadText(out.value, "submission-checklist.txt"); });
    update();
  }, buildChecklist);

  /* ── 3. File Size Reducer Planner ─────────────────────────── */
  // A planner only: it works out how much smaller the file must get and
  // the practical steps to get there. It never touches the file itself.
  var REDUCE_STEPS = {
    pdf: [
      "Re-save the images inside the PDF at 150 DPI instead of full resolution.",
      "Remove embedded fonts you do not need, or subset them so only the characters you used are kept.",
      "Delete blank pages, duplicate pages and old attachments.",
      "Save with a PDF tool's smallest-size or web preset, then zoom in and check the text still looks sharp."
    ],
    image: [
      "Resize the image to the largest size it will actually be shown at — do not keep extra pixels.",
      "Save photos as JPG, and graphics with flat colours as PNG or WebP.",
      "Lower the quality setting to about 80% and check the result still looks clean.",
      "Remove camera metadata such as location data if you do not need it."
    ],
    video: [
      "Export at 720p instead of 1080p if the video will mostly be watched on phones.",
      "Lower the video bitrate first — it changes the file size more than anything else.",
      "Trim silent or unused sections at the start and end.",
      "Export with the H.265/HEVC codec if your app offers it, for a smaller file at a similar quality."
    ],
    doc: [
      "Shrink large pasted images inside the document instead of keeping the full-size originals.",
      "Accept or reject tracked changes and delete old comments you no longer need.",
      "Save in the modern format (.docx instead of .doc), which stores files more efficiently.",
      "Remove embedded files and unused fonts, then save a fresh copy."
    ]
  };
  function planReduction(o) {
    o = o || {};
    var size = Number(o.sizeMB), target = Number(o.targetMB), type = o.type || "pdf";
    if (!(size > 0)) throw new Error("Enter the current file size in MB, for example 20.");
    if (!(target > 0)) throw new Error("Enter the target size in MB — the size the portal or teacher allows.");
    if (target >= size) throw new Error("Your target size must be smaller than the current size — the file is already within that limit.");
    if (!REDUCE_STEPS[type]) throw new Error("Pick the kind of file: PDF, image, video or document.");
    return {
      sizeMB: size, targetMB: target, type: type,
      reductionPercent: Math.round((1 - target / size) * 1000) / 10,
      steps: REDUCE_STEPS[type].slice()
    };
  }
  planReduction.planReduction = planReduction;
  planReduction.steps = REDUCE_STEPS;

  TK.register("file-size-reducer-planner", function (root) {
    var intro = TK.el('<p><strong>Honest note:</strong> this tool does not shrink your file and nothing is uploaded. It plans how to make the file smaller — how much has to go, and the steps that will get it there in the app you already use.</p>');
    root.appendChild(intro);
    TK.calcTool(root, [
      { id: "sizeMB", label: "Current file size (MB)", def: 20, min: 0, step: 0.1 },
      { id: "targetMB", label: "Target size (MB) — the limit you must fit under", def: 5, min: 0, step: 0.1 },
      { id: "type", label: "Kind of file", type: "select", def: "pdf", options: [{ v: "pdf", t: "PDF" }, { v: "image", t: "Image" }, { v: "video", t: "Video" }, { v: "doc", t: "Document (Word etc.)" }] }
    ], function (v) {
      var p = planReduction({ sizeMB: v.sizeMB, targetMB: v.targetMB, type: v.type });
      var LINKS = {
        pdf: { href: "../../tools/compress-pdf/", label: "Open Compress PDF", expect: "A scanned PDF re-rendered at 150 DPI typically falls 60–80%." },
        image: { href: "../../tools/compress-image/", label: "Open Compress Image", expect: "A phone photo resized to screen size at ~80% quality typically falls 70–90%." },
        doc: { href: "../../tools/compress-pdf/", label: "Open Compress PDF (after exporting to PDF)", expect: "A document whose pasted photos are shrunk typically falls 40–70%." },
        video: { href: "", label: "", expect: "A 1080p recording re-exported at 720p typically falls 50–70%." }
      };
      var link = LINKS[v.type] || LINKS.pdf;
      return "<p class='big'>You need to cut the file by <strong>" + p.reductionPercent + "%</strong> — from " + p.sizeMB + " MB down to " + p.targetMB + " MB.</p>" +
        (link.href ? "<p><a class='btn primary' href='" + link.href + "'>" + link.label + " →</a></p>" : "") +
        "<p class='muted'>" + link.expect + "</p>" +
        "<p><strong>Or do it in your own app, in this order:</strong></p><ol>" +
        p.steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>" +
        "<p class='muted'>After each step, save a copy and check the new size — stop as soon as you are under the target, so you keep as much quality as possible.</p>";
    });
  }, planReduction);

  /* ── 4. Folder Structure Maker for Projects ───────────────── */
  var STRUCTURE_KINDS = {
    web: ["src", "assets", "docs"],
    report: ["chapters", "figures", "references"],
    data: ["data", "data/raw", "data/clean", "notebooks", "outputs"]
  };
  function renderTree(project, relPaths) {
    // Build a real path tree so nested siblings indent consistently.
    var rootNode = { name: project, children: {}, file: false };
    relPaths.forEach(function (rel) {
      var parts = rel.split("/").filter(Boolean);
      var node = rootNode;
      parts.forEach(function (part, i) {
        if (!node.children[part]) node.children[part] = { name: part, children: {}, file: i === parts.length - 1 && /\.[a-z0-9]+$/i.test(part) };
        node = node.children[part];
      });
    });
    var lines = [project + "/"];
    (function walk(node, prefix) {
      var kids = Object.keys(node.children).sort();
      kids.forEach(function (k, i) {
        var child = node.children[k], last = i === kids.length - 1;
        lines.push(prefix + (last ? "└── " : "├── ") + child.name + (child.file ? "" : "/"));
        walk(child, prefix + (last ? "    " : "│   "));
      });
    })(rootNode, "");
    return lines.join("\n");
  }
  function projectStructure(o) {
    o = o || {};
    var project = String(o.project == null ? "" : o.project).trim();
    if (!project) throw new Error("Give your project a name, for example MyProject.");
    var kind = o.kind || "web";
    if (!STRUCTURE_KINDS[kind]) throw new Error("Pick the kind of project: web, report or data.");
    var subs;
    if (o.custom && o.custom.length) {
      subs = o.custom.map(function (c) { return String(c).trim().replace(/^\/+|\/+$/g, ""); }).filter(Boolean);
      subs.forEach(function (c) { if (c.indexOf("..") >= 0) throw new Error("Folder paths cannot contain \"..\" — keep every folder inside the project."); });
    } else subs = STRUCTURE_KINDS[kind].slice();
    var paths = [project];
    subs.forEach(function (sub) { paths.push(project + "/" + sub); });
    paths.push(project + "/README.md");
    return { project: project, kind: kind, paths: paths, tree: renderTree(project, paths.slice(1).map(function (p) { return p.slice(project.length + 1); })) };
  }
  projectStructure.renderTree = renderTree;
  projectStructure.projectStructure = projectStructure;

  TK.register("folder-structure-maker-for-projects", function (root) {
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>Project name</span><input type="text" class="p-name" value="MyProject"></label>' +
      '<label class="fld"><span>Kind of project</span><select class="p-kind"><option value="web">Web project</option><option value="report">Report / dissertation</option><option value="data">Data project</option></select></label></div>' +
      '<label class="fld"><span>Folders — one path per line; edit freely, the template above is only a starting point</span><textarea class="custom" rows="6"></textarea></label>' +
      '<label class="fld"><span>Folder structure</span><textarea class="out" rows="9" readonly></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary zip">Download folders as ZIP</button>' +
      '<button type="button" class="btn ghost dl">Download structure (.txt)</button></div>' +
      '<p class="muted">The ZIP contains the empty folders ready to use, plus a starter README.md inside the project folder.</p></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out"), customEl = wrap.querySelector(".custom");
    function fillTemplate() {
      var kind = wrap.querySelector(".p-kind").value;
      customEl.value = STRUCTURE_KINDS[kind].join("\n");
    }
    function current() {
      var custom = customEl.value.split("\n");
      return projectStructure({ project: wrap.querySelector(".p-name").value, kind: wrap.querySelector(".p-kind").value, custom: custom });
    }
    function update() {
      try { out.value = current().tree; } catch (e) { out.value = "⚠ " + e.message; }
    }
    wrap.querySelectorAll("input,select").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    wrap.querySelector(".dl").addEventListener("click", function () { try { TK.downloadText(current().tree, "folder-structure.txt"); } catch (e) { TK.toast(e.message); } });
    wrap.querySelector(".zip").addEventListener("click", function () {
      var s;
      try { s = current(); } catch (e) { TK.toast(e.message); return; }
      if (typeof JSZip === "undefined") { TK.toast("The ZIP library did not load — try again in a moment"); return; }
      var zip = new JSZip();
      s.paths.forEach(function (p) {
        if (/\.md$/.test(p)) zip.file(p, "# " + s.project + "\n\nProject folders made with ToolKaro.\n\n```\n" + s.tree + "\n```\n");
        else zip.folder(p);
      });
      zip.generateAsync({ type: "blob" }).then(function (blob) { TK.download(blob, s.project + "-folders.zip"); TK.toast("Folder structure downloaded"); });
    });
    update();
  }, projectStructure);

  /* ── 5. ZIP Submission Pack Maker ─────────────────────────── */
  var PACK_MAX_BYTES = 200 * 1024 * 1024; // 200 MB submission cap
  function packManifest(files, opts) {
    opts = opts || {};
    if (!files || !files.length) throw new Error("Add at least one file to the pack.");
    var seen = {}, total = 0;
    files.forEach(function (f) {
      var name = String(f && f.name != null ? f.name : "").trim();
      if (!name) throw new Error("Every file in the pack needs a name.");
      var key = name.toLowerCase();
      if (seen[key]) throw new Error("Duplicate file name: " + name + " — rename one of them so the pack has no two files with the same name.");
      seen[key] = 1;
      var size = Number(f.size);
      if (!(size >= 0)) throw new Error("The file " + name + " has no readable size.");
      total += size;
    });
    if (total > PACK_MAX_BYTES) throw new Error("The pack comes to " + fmtBytes(total) + ", which is over the 200 MB submission limit. Remove or shrink a file and try again.");
    var sorted = files.slice().sort(function (a, b) { return String(a.name) < String(b.name) ? -1 : String(a.name) > String(b.name) ? 1 : 0; });
    var lines = [
      "Submission pack",
      "Student: " + (String(opts.student || "").trim() || "Not given"),
      "Course: " + (String(opts.course || "").trim() || "Not given"),
      "Date: " + (String(opts.date || "").trim() || "Not given"),
      "",
      "Files:"
    ];
    sorted.forEach(function (f) { lines.push(String(f.name) + " — " + fmtBytes(Number(f.size))); });
    lines.push("");
    lines.push("Total size: " + fmtBytes(total));
    return lines.join("\n");
  }
  packManifest.packManifest = packManifest;
  packManifest.formatSize = fmtBytes;
  packManifest.MAX_BYTES = PACK_MAX_BYTES;

  TK.register("zip-submission-pack-maker", function (root) {
    var wrap = TK.el('<div><p>The finished pack must stay under <strong>200 MB</strong> in total — this tool checks that for you before it builds the ZIP.</p>' +
      '<div class="dz-slot"></div><div class="calc-fields">' +
      '<label class="fld"><span>Your name</span><input type="text" class="s-student" value="Asha Sharma"></label>' +
      '<label class="fld"><span>Course / subject</span><input type="text" class="s-course" value="CS101"></label>' +
      '<label class="fld"><span>Date</span><input type="date" class="s-date"></label></div>' +
      '<label class="fld"><span>Files your teacher asked for (optional, one per line) — the tool ticks off the ones already in the pack</span><textarea class="s-req" rows="3">report.pdf\nsigned-cover.pdf</textarea></label>' +
      '<div class="calc-result res" aria-live="polite"></div>' +
      '<label class="fld"><span>Pack list (manifest.txt, included in the ZIP)</span><textarea class="out" rows="9" readonly></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary zip">Build &amp; download the ZIP pack</button>' +
      '<button type="button" class="btn ghost clear">Clear files</button></div></div>');
    root.appendChild(wrap);
    (function () { var t = new Date(); var d = wrap.querySelector(".s-date"); if (d) d.value = t.getFullYear() + "-" + ("0" + (t.getMonth() + 1)).slice(-2) + "-" + ("0" + t.getDate()).slice(-2); })();
    var files = [], out = wrap.querySelector(".out"), res = wrap.querySelector(".res");
    function opts() {
      return { student: wrap.querySelector(".s-student").value, course: wrap.querySelector(".s-course").value, date: wrap.querySelector(".s-date").value };
    }
    function update() {
      if (!files.length) { out.value = ""; res.innerHTML = '<p class="muted">No files yet — drop the files for your submission above.</p>'; return; }
      try {
        out.value = packManifest(files.map(function (f) { return { name: f.name, size: f.size }; }), opts());
        var total = files.reduce(function (a, f) { return a + f.size; }, 0);
        var req = wrap.querySelector(".s-req").value.split("\n").map(function (s) { return s.trim(); }).filter(function (s) { return s; });
        var baseNames = files.map(function (f) { return f.name.split("/").pop().toLowerCase(); });
        function reqMatches(r) {
          var pat = r.toLowerCase();
          if (pat.indexOf("*") >= 0) {
            var re = new RegExp("^" + pat.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$");
            return baseNames.some(function (n) { return re.test(n); });
          }
          return baseNames.indexOf(pat.split("/").pop()) >= 0;
        }
        var reqHtml = req.length ? "<p>" + req.map(function (r) {
          return (reqMatches(r) ? "✓ " : "✗ missing: ") + esc(r);
        }).join("<br>") + "</p>" : "";
        res.innerHTML = statGrid([["Files in pack", files.length], ["Total size", fmtBytes(total)], ["Limit", "200 MB"]]) + reqHtml;
      } catch (e) { out.value = ""; res.innerHTML = '<p class="err">⚠ ' + esc(e.message) + "</p>"; }
    }
    var dz = TK.dropzone({ multiple: true, label: "Drop all the files for this submission", onFiles: function (f) { files = files.concat(f); update(); } });
    wrap.querySelector(".dz-slot").appendChild(dz);
    wrap.querySelectorAll("input,textarea").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    wrap.querySelector(".clear").addEventListener("click", function () { files = []; update(); });
    wrap.querySelector(".zip").addEventListener("click", function () {
      if (!files.length) { TK.toast("Add some files first"); return; }
      if (typeof JSZip === "undefined") { TK.toast("The ZIP library did not load — try again in a moment"); return; }
      var manifest;
      try { manifest = packManifest(files.map(function (f) { return { name: f.name, size: f.size }; }), opts()); }
      catch (e) { TK.toast(e.message); return; }
      var zip = new JSZip(), used = {};
      files.forEach(function (f) {
        var name = f.name;
        if (used[name.toLowerCase()]) name = name + " (copy)";
        used[name.toLowerCase()] = 1;
        zip.file(name, f);
      });
      zip.file("manifest.txt", manifest);
      zip.generateAsync({ type: "blob" }).then(function (blob) { TK.download(blob, "submission-pack.zip"); TK.toast("Submission pack downloaded"); });
    });
    update();
  }, packManifest);

  /* ── 6. File Format Guide Finder ──────────────────────────── */
  var FORMATS = {
    pdf: { name: "Portable Document Format", what: "A finished document that looks the same on every device and is hard to edit by accident.", opensWith: "Any web browser, Adobe Acrobat Reader or a PDF viewer app.", submissionAdvice: "The safest choice for most submissions — use it when the work is final and does not need editing.", avoid: "Avoid it when your teacher needs to edit or comment inside the file." },
    docx: { name: "Microsoft Word document", what: "An editable Word document with text, headings, tables and images.", opensWith: "Microsoft Word, Google Docs, LibreOffice Writer or WPS Office.", submissionAdvice: "Use it when your teacher asked for an editable file or will add comments.", avoid: "Avoid it for a final read-only submission — the layout can shift on another computer." },
    doc: { name: "Microsoft Word 97-2003 document", what: "The older Word document format, kept for very old software.", opensWith: "Microsoft Word, Google Docs or LibreOffice Writer.", submissionAdvice: "Only use it if the portal or teacher specifically asks for .doc.", avoid: "Avoid it for new work — save as .docx instead so newer features work." },
    odt: { name: "OpenDocument Text document", what: "An editable document in the free OpenDocument standard, used by LibreOffice.", opensWith: "LibreOffice Writer, Google Docs or Microsoft Word.", submissionAdvice: "Fine if you wrote the work in LibreOffice and no format was specified.", avoid: "Avoid it if the portal only lists Word or PDF — convert to PDF to be safe." },
    pptx: { name: "Microsoft PowerPoint presentation", what: "An editable slide presentation with text, images and speaker notes.", opensWith: "Microsoft PowerPoint, Google Slides, LibreOffice Impress or Keynote.", submissionAdvice: "Use it for slide submissions; also keep a PDF copy in case fonts move around.", avoid: "Avoid sending only a PDF when the teacher needs to present or edit the slides." },
    xlsx: { name: "Microsoft Excel workbook", what: "A spreadsheet with sheets, formulas and charts that still calculate.", opensWith: "Microsoft Excel, Google Sheets or LibreOffice Calc.", submissionAdvice: "Use it when the formulas themselves are part of your work, such as data or accounts tasks.", avoid: "Avoid it when only the final numbers matter — a PDF prints more reliably." },
    csv: { name: "Comma-Separated Values file", what: "A plain-text table: one row per line, values separated by commas. No formatting or formulas.", opensWith: "Microsoft Excel, Google Sheets, LibreOffice Calc or any text editor.", submissionAdvice: "Use it for sharing raw data that another program or person will load.", avoid: "Avoid it when you need bold text, colours, several sheets or working formulas." },
    zip: { name: "ZIP archive", what: "One file that bundles many files and folders together, slightly compressed.", opensWith: "Built into Windows, macOS and most phones — double-click to open or extract.", submissionAdvice: "Use it when a submission has several files that must stay together.", avoid: "Avoid zipping a single file that the portal already accepts on its own." },
    jpg: { name: "JPEG image", what: "A photo format that keeps files small by dropping detail the eye barely notices.", opensWith: "Any photo viewer, browser or phone gallery.", submissionAdvice: "Use it for photos and scanned pages that go inside or alongside a submission.", avoid: "Avoid it for screenshots of text — lines can go fuzzy; PNG stays sharper." },
    png: { name: "PNG image", what: "An image format that keeps every pixel exact, with support for transparency.", opensWith: "Any photo viewer, browser or phone gallery.", submissionAdvice: "Use it for screenshots, diagrams and charts where sharp edges matter.", avoid: "Avoid it for big photos — the file can be several times larger than a JPG." },
    mp4: { name: "MP4 video", what: "The standard video format that plays almost everywhere.", opensWith: "Any video player, browser or phone gallery.", submissionAdvice: "Use it for recorded presentations and demonstrations; check the size limit first.", avoid: "Avoid sending a huge original recording — export a smaller copy if the portal has a limit." },
    txt: { name: "Plain text file", what: "Words only — no bold, no headings, no images, nothing hidden.", opensWith: "Any text editor, such as Notepad, TextEdit or VS Code.", submissionAdvice: "Use it for code output, plain notes or when a portal asks for text only.", avoid: "Avoid it for formatted assignments — all your layout will be lost." },
    md: { name: "Markdown text file", what: "Plain text with simple marks like # for headings and ** for bold, popular for notes and code projects.", opensWith: "VS Code, GitHub, Notion import, or any text editor.", submissionAdvice: "Use it for README files, notes and documentation in coding projects.", avoid: "Avoid it for a teacher who expects Word or PDF — they may see the raw marks." },
    html: { name: "Web page file", what: "The code of a web page — text, layout and links in one file that any browser can show.", opensWith: "Any web browser; edit it in VS Code or Notepad.", submissionAdvice: "Use it for web projects and saved web pages.", avoid: "Avoid it as an assignment format unless your teacher asked for a web page — Word or PDF is usually expected." },
    heic: { name: "HEIC image (iPhone photo)", what: "The default photo format on iPhones: high quality in about half the space of a JPG.", opensWith: "Photos on iPhone/Mac; on Windows and many portals it needs converting first.", submissionAdvice: "Convert to JPG before submitting — most portals and teachers' computers cannot open HEIC.", avoid: "Avoid sending HEIC directly unless the receiver is on Apple devices." },
    webp: { name: "WebP image", what: "A web image format from Google, smaller than JPG/PNG at similar quality, with transparency support.", opensWith: "Any modern web browser; most photo apps on recent systems.", submissionAdvice: "Fine for web use; convert to JPG or PNG if a portal rejects it.", avoid: "Avoid it for print work or older software that may not open it." },
    epub: { name: "EPUB ebook", what: "The standard reflowable ebook format: chapters of text that adapt to the reader's screen and font size.", opensWith: "Apple Books, Google Play Books, Kobo, or an EPUB reader app.", submissionAdvice: "Use it for sharing long reading material as an ebook, not for a fixed-layout assignment.", avoid: "Avoid it when exact page layout matters — text reflows on every device." },
    rtf: { name: "Rich Text Format document", what: "A document with basic formatting (bold, italic, fonts) that almost every word processor can open.", opensWith: "Microsoft Word, WordPad, LibreOffice Writer or Google Docs.", submissionAdvice: "A safe fallback when a portal wants formatted text but not Word specifically.", avoid: "Avoid it for complex layouts, tables of contents or tracked changes." },
    xls: { name: "Microsoft Excel 97-2003 workbook", what: "The older Excel spreadsheet format, kept for very old software.", opensWith: "Microsoft Excel, Google Sheets or LibreOffice Calc.", submissionAdvice: "Only use it if the portal specifically asks for .xls.", avoid: "Avoid it for new work — save as .xlsx so newer features and larger sheets work." },
    svg: { name: "Scalable Vector Graphics image", what: "A vector image made of shapes and paths: it scales to any size without going blurry.", opensWith: "Any web browser, Inkscape, Illustrator or Figma.", submissionAdvice: "Use it for logos, diagrams and icons that must stay sharp at any size.", avoid: "Avoid it for photographs — vectors describe shapes, not photos." },
    mp3: { name: "MP3 audio", what: "The standard compressed audio format that plays almost everywhere.", opensWith: "Any music player, browser or phone.", submissionAdvice: "Use it for recorded answers, presentations' narration and language work.", avoid: "Avoid it when studio-quality audio matters — it is a lossy format." }
  };
  var FORMAT_ALIASES = { jpeg: "jpg", htm: "html" };
  function lookupFormat(ext) {
    var key = String(ext == null ? "" : ext).trim().toLowerCase().replace(/^\.+/, "");
    if (!key) throw new Error("Type a file extension, for example pdf or docx.");
    if (FORMAT_ALIASES[key]) key = FORMAT_ALIASES[key];
    var f = FORMATS[key];
    if (!f) throw new Error('The format ".' + key + '" is not covered by this guide yet. Covered formats: ' + Object.keys(FORMATS).map(function (k) { return "." + k; }).join(", ") + ".");
    return { ext: key, name: f.name, what: f.what, opensWith: f.opensWith, submissionAdvice: f.submissionAdvice, avoid: f.avoid };
  }
  lookupFormat.lookupFormat = lookupFormat;
  lookupFormat.formats = FORMATS;

  TK.register("file-format-guide-finder", function (root) {
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>File extension (with or without the dot)</span><input type="text" class="x" value="pdf"></label></div>' +
      '<div class="btn-row">' + Object.keys(FORMATS).map(function (k) { return '<button type="button" class="btn ghost chip" data-x="' + k + '">.' + k + "</button>"; }).join("") + "</div>" +
      '<div class="calc-result res" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var res = wrap.querySelector(".res"), input = wrap.querySelector(".x");
    function update() {
      try {
        var f = lookupFormat(input.value);
        res.innerHTML = "<p class='big'><strong>." + esc(f.ext) + "</strong> — " + esc(f.name) + "</p>" +
          statGrid([["What it is", f.what], ["Opens with", f.opensWith], ["For submissions", f.submissionAdvice], ["Avoid it when", f.avoid]]);
      } catch (e) { res.innerHTML = '<p class="err">⚠ ' + esc(e.message) + "</p>"; }
    }
    input.addEventListener("input", update);
    wrap.querySelectorAll(".chip").forEach(function (b) { b.addEventListener("click", function () { input.value = b.getAttribute("data-x"); update(); }); });
    update();
  }, lookupFormat);

  /* ── 7. Document Word Goal Tracker ────────────────────────── */
  function wordGoal(o) {
    o = o || {};
    var current = Number(o.currentWords), target = Number(o.targetWords), days = Number(o.daysLeft), today = Number(o.wordsToday || 0);
    if (!(target > 0)) throw new Error("Enter a target word count above zero.");
    if (!(current >= 0)) throw new Error("Enter how many words you have written so far (0 if you have not started).");
    if (!(days >= 1)) throw new Error("Give yourself at least 1 day — enter the days left, counting today.");
    if (!(today >= 0)) throw new Error("Words written today cannot be negative.");
    var remaining = Math.max(0, target - current);
    var perDayNeeded = remaining === 0 ? 0 : Math.ceil(remaining / days);
    return {
      remaining: remaining,
      percentComplete: Math.min(100, Math.round(current / target * 1000) / 10),
      perDayNeeded: perDayNeeded,
      todayProgressPercent: perDayNeeded === 0 ? 100 : Math.min(999, Math.round(today / perDayNeeded * 1000) / 10)
    };
  }
  wordGoal.wordGoal = wordGoal;

  TK.register("document-word-goal-tracker", function (root) {
    TK.calcTool(root, [
      { id: "currentWords", label: "Words written so far", def: 2500, min: 0, step: 1 },
      { id: "targetWords", label: "Target word count", def: 5000, min: 0, step: 1 },
      { id: "daysLeft", label: "Days left (counting today)", def: 5, min: 1, step: 1 },
      { id: "wordsToday", label: "Words written today", def: 250, min: 0, step: 1 }
    ], function (v) {
      var r = wordGoal(v);
      if (r.remaining === 0) return "<p class='big'>Target reached — <strong>" + r.percentComplete + "% complete</strong>. Use the remaining days to revise and proofread.</p>";
      return "<p class='big'><strong>" + r.percentComplete + "% complete</strong> — " + r.remaining.toLocaleString("en-IN") + " words to go.</p>" +
        statGrid([["Words remaining", r.remaining.toLocaleString("en-IN")], ["Percent complete", r.percentComplete + "%"], ["Words needed per day", r.perDayNeeded.toLocaleString("en-IN")], ["Today's progress", r.todayProgressPercent + "% of today's goal"]]) +
        "<p class='muted'>Today you wrote " + Number(v.wordsToday).toLocaleString("en-IN") + " of the " + r.perDayNeeded.toLocaleString("en-IN") + " words needed today — keep the daily pace steady and the target stays comfortable.</p>";
    });
  }, wordGoal);

  /* ── 8. Viva File Contents Maker ──────────────────────────── */
  // Builds the contents page of the physical viva / practical file.
  // This is NOT question practice — for practising viva questions and
  // model answers, use the Viva Question Practice Maker instead.
  function buildVivaContents(o) {
    o = o || {};
    var subject = String(o.subject == null ? "" : o.subject).trim();
    if (!subject) throw new Error("Enter the subject, for example Physics.");
    var experiments = (o.experiments || []).map(function (e) { return String(e == null ? "" : e).trim(); }).filter(function (e) { return e; });
    if (!experiments.length) throw new Error("List at least one experiment — write one experiment title per line.");
    var lines = ["Viva File Contents — " + subject, ""];
    if (o.certificate) lines.push("Certificate");
    if (o.acknowledgement) lines.push("Acknowledgement");
    lines.push("Index");
    lines.push("");
    lines.push("Experiments:");
    experiments.forEach(function (e, i) { lines.push((i + 1) + ". " + e); });
    lines.push("");
    lines.push("Observation tables");
    lines.push("Result & conclusion");
    lines.push("");
    lines.push("Keep these ready:");
    lines.push("- Check every experiment page is numbered and in the same order as the index.");
    lines.push("- Make sure the observation tables are filled in, not left blank.");
    lines.push("- Keep your rough notes and extra printouts tucked in at the back of the file.");
    return lines.join("\n");
  }
  buildVivaContents.buildVivaContents = buildVivaContents;

  TK.register("viva-file-contents-maker", function (root) {
    var wrap = TK.el('<div><p>This makes the <strong>contents page for your physical viva file</strong> — the list that goes at the front of the file you hand in. It is not question practice: if you want to practise viva questions with model answers, use the Viva Question Practice Maker instead.</p>' +
      '<div class="calc-fields">' +
      '<label class="fld"><span>Subject</span><input type="text" class="v-subject" value="Physics"></label></div>' +
      '<label class="fld"><span>Experiments (one per line)</span><textarea class="v-exps" rows="5">To verify the laws of reflection of light\nTo find the focal length of a convex lens</textarea></label>' +
      '<div class="btn-row">' +
      '<label class="chk"><input type="checkbox" class="v-cert" checked> File has a certificate page</label>' +
      '<label class="chk"><input type="checkbox" class="v-ack" checked> File has an acknowledgement page</label></div>' +
      '<label class="fld"><span>Your file contents page</span><textarea class="out" rows="12" readonly></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn ghost copy">Copy contents</button>' +
      '<button type="button" class="btn ghost dl">Download .txt</button></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        out.value = buildVivaContents({
          subject: wrap.querySelector(".v-subject").value,
          experiments: wrap.querySelector(".v-exps").value.split("\n"),
          certificate: wrap.querySelector(".v-cert").checked,
          acknowledgement: wrap.querySelector(".v-ack").checked
        });
      } catch (e) { out.value = "⚠ " + e.message; }
    }
    wrap.querySelectorAll("input,textarea").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    wrap.querySelector(".copy").addEventListener("click", function () { if (out.value && navigator.clipboard) { navigator.clipboard.writeText(out.value); TK.toast("Contents copied"); } });
    wrap.querySelector(".dl").addEventListener("click", function () { if (out.value) TK.downloadText(out.value, "viva-file-contents.txt"); });
    update();
  }, buildVivaContents);
})();
