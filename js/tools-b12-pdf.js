// ToolKaro Batch 12 — PDF tools: printable notes, scanned-page arranging,
// form-field counting and print-cost estimating. Everything runs locally
// with PDF-lib: no file ever leaves the browser tab.
(function () {
  "use strict";
  var PDFLib = window.PDFLib;

  /* ───────────────────────── shared helpers ───────────────────────── */

  // PDF-lib's standard fonts use WinAnsi encoding. Keep the punctuation
  // WinAnsi can encode (bullets, dashes, curly quotes), replace the rupee
  // sign with "Rs." and drop anything else it cannot draw.
  function cleanPdfText(s) {
    return String(s == null ? "" : s)
      .replace(/₹/g, "Rs.")
      .replace(/[^\x00-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u20AC]/g, "");
  }

  // Word-wrap plain text to a max character count. A blank line in the
  // input stays a blank line in the output.
  function wrapText(text, maxChars) {
    var lines = [];
    String(text == null ? "" : text).split("\n").forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean), cur = "";
      if (!words.length) { lines.push(""); return; }
      words.forEach(function (w) {
        if ((cur + " " + w).trim().length > maxChars && cur) { lines.push(cur); cur = w; }
        else cur = cur ? cur + " " + w : w;
      });
      if (cur) lines.push(cur);
    });
    return lines;
  }

  function round3(x) { return Math.round(x * 1000) / 1000; }

  /* ── 1. Notes to Printable PDF Maker ────────────────────────── */

  // Split typed notes into blocks: "# " starts a heading, "- " is a
  // bullet, everything else (including numbered lines like "1. ...",
  // which are kept exactly as typed) is a paragraph.
  function parseNotes(text) {
    var blocks = [];
    String(text == null ? "" : text).split(/\r\n|\r|\n/).forEach(function (line) {
      var t = line.trim();
      if (!t) return;
      if (t.indexOf("# ") === 0) {
        var h = t.slice(2).trim();
        if (h) blocks.push({ type: "heading", text: h });
      } else if (t.indexOf("- ") === 0) {
        var b = t.slice(2).trim();
        if (b) blocks.push({ type: "bullet", text: b });
      } else {
        blocks.push({ type: "para", text: t });
      }
    });
    return blocks;
  }

  var NOTES_CAP = 100000;
  var A4_W = 595.28, A4_H = 841.89;

  async function createPdfBytes(opts) {
    opts = opts || {};
    if (!PDFLib) throw new Error("The PDF library is still loading — please try again in a moment.");
    var notes = String(opts.notes == null ? "" : opts.notes);
    if (!notes.trim()) throw new Error("Type or paste your notes first — the box is empty.");
    if (notes.length > NOTES_CAP) {
      throw new Error("Your notes are too long for this tool: " + notes.length.toLocaleString("en-IN") +
        " characters, and the limit is 100,000. Please split them into two PDFs.");
    }
    var title = cleanPdfText(opts.title || "").trim() || "Notes";
    var subject = cleanPdfText(opts.subject || "").trim();
    var name = cleanPdfText(opts.name || "").trim();
    var date = cleanPdfText(opts.date || "").trim();

    var doc = await PDFLib.PDFDocument.create();
    doc.setTitle(title);
    if (subject) doc.setSubject(subject);
    doc.setCreator("ToolKaro — Notes to Printable PDF Maker");
    var font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    var bold = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
    var grey = PDFLib.rgb(0.4, 0.4, 0.4);
    var dark = PDFLib.rgb(0.12, 0.12, 0.12);

    // Binding-friendly margins: a wider left margin leaves room for
    // punching holes or spiral binding without covering the text.
    var ML = 54, MR = 36, MT = 48, MB = 48;
    var page = doc.addPage([A4_W, A4_H]);
    var y = A4_H - MT;
    function newPage() { page = doc.addPage([A4_W, A4_H]); y = A4_H - MT; }
    function ensure(h) { if (y - h < MB) newPage(); }
    function drawWrapped(text, fnt, size, lh, x, maxChars) {
      wrapText(text, maxChars).forEach(function (line) {
        ensure(lh);
        if (line) page.drawText(line, { x: x, y: y - size, size: size, font: fnt, color: dark });
        y -= lh;
      });
    }

    // Title block.
    drawWrapped(title, bold, 20, 25, ML, 40);
    y -= 2;
    var meta = [];
    if (subject) meta.push("Subject: " + subject);
    if (name) meta.push("Name: " + name);
    if (date) meta.push("Date: " + date);
    meta.forEach(function (line) {
      ensure(16);
      page.drawText(line, { x: ML, y: y - 11, size: 11, font: font, color: grey });
      y -= 16;
    });
    y -= 4;
    ensure(12);
    page.drawLine({
      start: { x: ML, y: y }, end: { x: A4_W - MR, y: y },
      thickness: 1, color: PDFLib.rgb(0.7, 0.7, 0.7)
    });
    y -= 16;

    parseNotes(notes).forEach(function (block) {
      var text = cleanPdfText(block.text);
      if (block.type === "heading") {
        y -= 6;
        drawWrapped(text, bold, 14, 19, ML, 58);
        y -= 3;
      } else if (block.type === "bullet") {
        var lines = wrapText(text, 80);
        lines.forEach(function (line, i) {
          ensure(16);
          if (line) {
            if (i === 0) page.drawText("•", { x: ML + 2, y: y - 11, size: 11, font: font, color: dark });
            page.drawText(line, { x: ML + 16, y: y - 11, size: 11, font: font, color: dark });
          }
          y -= 16;
        });
        y -= 2;
      } else {
        drawWrapped(text, font, 11, 16, ML, 86);
        y -= 4;
      }
    });

    // Footer page numbers, drawn last so the total is known.
    var pages = doc.getPages(), total = pages.length;
    pages.forEach(function (p, i) {
      var label = "Page " + (i + 1) + " of " + total;
      var w = font.widthOfTextAtSize(label, 9);
      p.drawText(label, { x: (A4_W - w) / 2, y: 24, size: 9, font: font, color: grey });
    });

    return doc.save();
  }
  createPdfBytes.parseNotes = parseNotes;
  createPdfBytes.wrapText = wrapText;
  createPdfBytes.createPdfBytes = createPdfBytes;

  TK.register("notes-to-printable-pdf-maker", function (root) {
    var today = new Date();
    var dateStr = today.getFullYear() + "-" + ("0" + (today.getMonth() + 1)).slice(-2) + "-" + ("0" + today.getDate()).slice(-2);
    var wrap = TK.el(
      '<div class="texttool">' +
      '<p class="note">Unlike a plain text-to-PDF tool, this one understands your notes: lines starting with "# " become section headings, lines starting with "- " become bullets, and numbered lines are kept as they are. You get a print-ready A4 PDF with a title block, page numbers in the footer and a wider left margin so binding or hole-punching never covers your words. Limit: 100,000 characters of notes.</p>' +
      '<label class="fld"><span>Title</span><input type="text" class="np-title" value="Photosynthesis — Class Notes"></label>' +
      '<div class="btn-row">' +
      '<label class="fld"><span>Subject</span><input type="text" class="np-subject" value="Biology"></label>' +
      '<label class="fld"><span>Your name</span><input type="text" class="np-name" value="Asha Rao"></label>' +
      '<label class="fld"><span>Date</span><input type="text" class="np-date" value="' + TK.esc(dateStr) + '"></label>' +
      "</div>" +
      '<label class="fld"><span>Your notes (start a line with "# " for a heading, "- " for a bullet)</span>' +
      '<textarea class="np-notes" rows="12"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary np-go">Create printable PDF</button>' +
      '<span class="note np-count"></span></div>' +
      '<div class="tool-out np-out" aria-live="polite"></div>' +
      "</div>"
    );
    var notesEl = wrap.querySelector(".np-notes");
    var countEl = wrap.querySelector(".np-count");
    var out = wrap.querySelector(".np-out");
    notesEl.value =
      "# What is photosynthesis?\n" +
      "Photosynthesis is how green plants make their own food using sunlight, water and carbon dioxide.\n" +
      "- It happens inside the chloroplasts of plant cells.\n" +
      "- Chlorophyll, the green pigment, traps the sunlight.\n" +
      "- Oxygen is released as a by-product.\n" +
      "# The word equation\n" +
      "1. Carbon dioxide + water are the raw materials.\n" +
      "2. Glucose + oxygen are the products.\n" +
      "Remember: no sunlight means no photosynthesis, which is why most plants stop making food at night.";
    function showCount() {
      countEl.textContent = notesEl.value.length.toLocaleString("en-IN") + " / 100,000 characters";
    }
    notesEl.addEventListener("input", showCount);
    showCount();
    wrap.querySelector(".np-go").addEventListener("click", async function () {
      var btn = this;
      btn.disabled = true; btn.textContent = "Building your PDF…";
      try {
        var bytes = await createPdfBytes({
          title: wrap.querySelector(".np-title").value,
          subject: wrap.querySelector(".np-subject").value,
          name: wrap.querySelector(".np-name").value,
          date: wrap.querySelector(".np-date").value,
          notes: notesEl.value
        });
        var check = await PDFLib.PDFDocument.load(bytes);
        TK.download(new Blob([bytes], { type: "application/pdf" }), "printable-notes.pdf");
        out.innerHTML = "<p>✓ Saved printable-notes.pdf — " + check.getPageCount() + " A4 page(s), ready to print and bind.</p>";
      } catch (e) {
        out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>";
      }
      btn.disabled = false; btn.textContent = "Create printable PDF";
    });
    root.appendChild(wrap);
  }, createPdfBytes);

  /* ── 2. Handwritten Notes Page Arranger ─────────────────────── */

  // A4 (595.28 x 841.89 pt) with 36 pt margins on every side.
  var CONTENT_W = 523.28, CONTENT_H = 769.89;

  function fitInto(w, h, boxW, boxH) {
    var scale = Math.min(boxW / w, boxH / h);
    return { fitWidth: round3(w * scale), fitHeight: round3(h * scale), scale: scale };
  }
  function normalizeRotation(rot) {
    var r = Number(rot) || 0;
    return ((Math.round(r / 90) * 90) % 360 + 360) % 360;
  }
  // Returns the pages in the same order, each with its rotation
  // normalised to 0/90/180/270 and the size it will be drawn at inside
  // the A4 content box (aspect ratio preserved; a 90/270 rotation swaps
  // width and height before fitting).
  function normalizePages(pages) {
    if (!pages || !pages.length) throw new Error("Add at least one scanned page first.");
    return pages.map(function (p, i) {
      var w = Number(p && p.width), h = Number(p && p.height);
      if (!(w > 0) || !(h > 0)) {
        throw new Error("Page " + (i + 1) + " has no readable size — please add that scan again.");
      }
      var rotation = normalizeRotation(p.rotation);
      var swapped = rotation === 90 || rotation === 270;
      var fit = fitInto(swapped ? h : w, swapped ? w : h, CONTENT_W, CONTENT_H);
      return {
        name: p.name || "", width: w, height: h, rotation: rotation,
        fitWidth: fit.fitWidth, fitHeight: fit.fitHeight
      };
    });
  }
  normalizePages.normalizePages = normalizePages;
  normalizePages.normalizeRotation = normalizeRotation;
  normalizePages.fitInto = fitInto;

  TK.register("handwritten-notes-page-arranger", function (root) {
    var items = []; // {file, name, width, height, rotation}
    var wrap = TK.el(
      '<div class="texttool">' +
      '<p class="note">Add scans of your handwritten pages (JPG, PNG, WebP or HEIC — anything your browser can open), put them in the right order, rotate any page that was scanned sideways, and download one tidy PDF with every page fitted to your chosen paper size. Limits: up to 30 files, 25 MB per file, 100 MB in total. Everything is arranged on your device — nothing is uploaded.</p>' +
      '<div class="ha-drop"></div>' +
      '<div class="ha-list"></div>' +
      '<div class="btn-row">' +
      '<label class="fld inline"><span>Paper size</span><select class="ha-size"><option value="a4" selected>A4</option><option value="letter">Letter</option></select></label>' +
      '<button type="button" class="btn primary ha-go">Download arranged PDF</button></div>' +
      '<div class="tool-out ha-out" aria-live="polite"></div>' +
      "</div>"
    );
    var listEl = wrap.querySelector(".ha-list");
    var out = wrap.querySelector(".ha-out");
    wrap.querySelector(".ha-drop").appendChild(TK.dropzone({
      accept: "image/*,.jpg,.jpeg,.png,.webp,.heic,.heif",
      multiple: true,
      label: "Drop scanned page images here (JPG, PNG, WebP, HEIC…) or click to choose them",
      onFiles: async function (files) {
        try {
          if (items.length + files.length > 30) throw new Error("That would be more than 30 pages — this tool takes up to 30 files at a time.");
          var total = items.reduce(function (a, it) { return a + it.file.size; }, 0);
          for (var i = 0; i < files.length; i++) {
            if (files[i].size > 25 * 1024 * 1024) throw new Error("“" + files[i].name + "” is bigger than 25 MB — please scan it again at a lower setting.");
            total += files[i].size;
          }
          if (total > 100 * 1024 * 1024) throw new Error("These files add up to more than 100 MB in total — please add fewer pages at a time.");
          for (var j = 0; j < files.length; j++) {
            var loaded = await TK.loadImage(files[j]);
            items.push({
              file: files[j], name: files[j].name,
              width: loaded.img.naturalWidth, height: loaded.img.naturalHeight, rotation: 0
            });
            URL.revokeObjectURL(loaded.url);
          }
          drawList();
          out.innerHTML = "<p>" + items.length + " page(s) ready. Arrange them, then download your PDF.</p>";
        } catch (e) {
          out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>";
        }
      }
    }));
    function drawList() {
      listEl.innerHTML = "";
      items.forEach(function (it, idx) {
        var row = TK.el(
          '<div class="file-row"><span>' + (idx + 1) + ". " + TK.esc(it.name) + " — " + it.width + "×" + it.height + " px, rotated " + it.rotation + '°</span>' +
          '<span><button type="button" class="btn ghost up">↑ Up</button> ' +
          '<button type="button" class="btn ghost down">↓ Down</button> ' +
          '<button type="button" class="btn ghost rot">↻ Rotate 90°</button> ' +
          '<button type="button" class="btn ghost del">✕ Remove</button></span></div>'
        );
        row.querySelector(".up").addEventListener("click", function () {
          if (idx > 0) { var t = items[idx - 1]; items[idx - 1] = items[idx]; items[idx] = t; drawList(); }
        });
        row.querySelector(".down").addEventListener("click", function () {
          if (idx < items.length - 1) { var t = items[idx + 1]; items[idx + 1] = items[idx]; items[idx] = t; drawList(); }
        });
        row.querySelector(".rot").addEventListener("click", function () {
          items[idx].rotation = (items[idx].rotation + 90) % 360; drawList();
        });
        row.querySelector(".del").addEventListener("click", function () {
          items.splice(idx, 1); drawList();
        });
        listEl.appendChild(row);
      });
    }
    wrap.querySelector(".ha-go").addEventListener("click", async function () {
      var btn = this;
      btn.disabled = true; btn.textContent = "Building your PDF…";
      try {
        if (!items.length) throw new Error("Add at least one scanned page first.");
        var letter = wrap.querySelector(".ha-size").value === "letter";
        var pageW = letter ? 612 : A4_W, pageH = letter ? 792 : A4_H;
        var boxW = pageW - 72, boxH = pageH - 72;
        var doc = await PDFLib.PDFDocument.create();
        doc.setTitle("Handwritten notes");
        doc.setCreator("ToolKaro — Handwritten Notes Page Arranger");
        for (var i = 0; i < items.length; i++) {
          var it = items[i];
          var swapped = it.rotation === 90 || it.rotation === 270;
          var fit = fitInto(swapped ? it.height : it.width, swapped ? it.width : it.height, boxW, boxH);
          var img;
          var directEmbed = !it.rotation && (/png/i.test(it.file.type) || /\.png$/i.test(it.name) || /jpe?g/i.test(it.file.type) || /\.jpe?g$/i.test(it.name));
          if (directEmbed) {
            var buf = await it.file.arrayBuffer();
            img = /png/i.test(it.file.type) || /\.png$/i.test(it.name)
              ? await doc.embedPng(buf) : await doc.embedJpg(buf);
          } else {
            // Rotate for real on a canvas, then embed the turned image.
            var loaded2 = await TK.loadImage(it.file);
            var c = document.createElement("canvas");
            c.width = swapped ? loaded2.img.naturalHeight : loaded2.img.naturalWidth;
            c.height = swapped ? loaded2.img.naturalWidth : loaded2.img.naturalHeight;
            var ctx = c.getContext("2d");
            ctx.translate(c.width / 2, c.height / 2);
            ctx.rotate(it.rotation * Math.PI / 180);
            ctx.drawImage(loaded2.img, -loaded2.img.naturalWidth / 2, -loaded2.img.naturalHeight / 2);
            URL.revokeObjectURL(loaded2.url);
            var blob = await TK.canvasToBlob(c, "image/png");
            img = await doc.embedPng(await blob.arrayBuffer());
          }
          var p = doc.addPage([pageW, pageH]);
          p.drawImage(img, {
            x: 36 + (boxW - fit.fitWidth) / 2,
            y: 36 + (boxH - fit.fitHeight) / 2,
            width: fit.fitWidth, height: fit.fitHeight
          });
        }
        var bytes = await doc.save();
        TK.download(new Blob([bytes], { type: "application/pdf" }), "handwritten-notes.pdf");
        out.innerHTML = "<p>✓ Saved handwritten-notes.pdf with " + items.length + " page(s) on " + (letter ? "Letter" : "A4") + " paper.</p>";
      } catch (e) {
        out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>";
      }
      btn.disabled = false; btn.textContent = "Download arranged PDF";
    });
    root.appendChild(wrap);
  }, normalizePages);

  /* ── 3. PDF Form Field Counter ──────────────────────────────── */

  function fieldTypeName(f) {
    if (PDFLib.PDFTextField && f instanceof PDFLib.PDFTextField) return "TextField";
    if (PDFLib.PDFCheckBox && f instanceof PDFLib.PDFCheckBox) return "CheckBox";
    if (PDFLib.PDFDropdown && f instanceof PDFLib.PDFDropdown) return "Dropdown";
    if (PDFLib.PDFRadioGroup && f instanceof PDFLib.PDFRadioGroup) return "RadioGroup";
    if (PDFLib.PDFOptionList && f instanceof PDFLib.PDFOptionList) return "OptionList";
    if (PDFLib.PDFSignature && f instanceof PDFLib.PDFSignature) return "Signature";
    if (PDFLib.PDFButton && f instanceof PDFLib.PDFButton) return "Button";
    return "Field";
  }

  async function inspectPdf(bytes) {
    if (!PDFLib) throw new Error("The PDF library is still loading — please try again in a moment.");
    if (!bytes || !bytes.byteLength) {
      throw new Error("No file was read — please choose a PDF file.");
    }
    var doc;
    try {
      doc = await PDFLib.PDFDocument.load(bytes);
    } catch (e) {
      throw new Error("This file could not be opened as a PDF — it may be damaged or password-protected (encrypted). Please try a different file.");
    }
    if (doc.isEncrypted) {
      throw new Error("This PDF is password-protected (encrypted), so its form fields cannot be read. Please try an unprotected copy.");
    }
    var fields = [];
    try { fields = doc.getForm().getFields(); } catch (e) { fields = []; }
    var byType = {}, names = [];
    fields.forEach(function (f) {
      var t = fieldTypeName(f);
      byType[t] = (byType[t] || 0) + 1;
      names.push(f.getName());
    });
    return {
      pages: doc.getPageCount(),
      title: doc.getTitle() || "",
      total: fields.length,
      byType: byType,
      names: names
    };
  }
  inspectPdf.inspectPdf = inspectPdf;

  TK.register("pdf-form-field-counter", function (root) {
    var wrap = TK.el(
      '<div class="texttool">' +
      '<p class="note">Drop a fillable PDF (maximum 50 MB) and see how many form fields it has, counted by type, with every field name listed. The file is read only on your device — nothing is uploaded.</p>' +
      '<div class="fc-drop"></div>' +
      '<div class="tool-out fc-out" aria-live="polite"></div>' +
      "</div>"
    );
    var out = wrap.querySelector(".fc-out");
    wrap.querySelector(".fc-drop").appendChild(TK.dropzone({
      accept: ".pdf,application/pdf",
      label: "Drop a PDF here or click to choose it",
      onFiles: async function (files) {
        try {
          var file = files[0];
          if (file.size > 50 * 1024 * 1024) throw new Error("That PDF is bigger than 50 MB — please choose a smaller file.");
          var r = await inspectPdf(await file.arrayBuffer());
          var typeRows = Object.keys(r.byType).map(function (t) {
            return '<div class="stat"><strong>' + r.byType[t] + "</strong><span>" + TK.esc(t) + " fields</span></div>";
          }).join("");
          out.innerHTML =
            '<div class="stat-grid">' +
            '<div class="stat"><strong>' + r.total + '</strong><span>Form fields in total</span></div>' +
            '<div class="stat"><strong>' + r.pages + '</strong><span>Pages</span></div>' +
            '<div class="stat"><strong>' + TK.esc(r.title || "—") + '</strong><span>PDF title</span></div>' +
            typeRows + "</div>" +
            (r.names.length
              ? "<p><strong>Field names:</strong></p><ul>" + r.names.map(function (n) { return "<li>" + TK.esc(n) + "</li>"; }).join("") + "</ul>"
              : "<p>This PDF has no fillable form fields — it is a plain, read-only document.</p>");
        } catch (e) {
          out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>";
        }
      }
    }));
    root.appendChild(wrap);
  }, inspectPdf);

  /* ── 4. Print Cost Estimator for Notes ──────────────────────── */

  function costEstimate(input) {
    input = input || {};
    var pages = Number(input.pages), copies = Number(input.copies);
    var colorPages = Number(input.colorPages);
    var bwRate = Number(input.bwRate), colorRate = Number(input.colorRate);
    var paperRate = Number(input.paperRate), bindingPerCopy = Number(input.bindingPerCopy);
    var nums = [pages, copies, colorPages, bwRate, colorRate, paperRate, bindingPerCopy];
    for (var i = 0; i < nums.length; i++) {
      if (!isFinite(nums[i]) || nums[i] < 0) {
        throw new Error("Please fill in every box with a number that is 0 or more.");
      }
    }
    if (!(pages >= 1)) throw new Error("Your notes must have at least 1 page.");
    if (!(copies >= 1)) throw new Error("You need at least 1 copy.");
    if (colorPages > pages) {
      throw new Error("Colour pages (" + colorPages + ") cannot be more than the total pages (" + pages + ") — check those two boxes.");
    }
    var bwPages = pages - colorPages;
    var printPerCopy = bwPages * bwRate + colorPages * colorRate;
    var sheetsPerCopy = input.duplex ? Math.ceil(pages / 2) : pages;
    var printTotal = printPerCopy * copies;
    var paperTotal = sheetsPerCopy * paperRate * copies;
    var bindingTotal = copies * bindingPerCopy;
    return {
      bwPages: bwPages,
      printPerCopy: printPerCopy,
      sheetsPerCopy: sheetsPerCopy,
      printTotal: printTotal,
      paperTotal: paperTotal,
      bindingTotal: bindingTotal,
      total: printTotal + paperTotal + bindingTotal
    };
  }
  costEstimate.costEstimate = costEstimate;

  function inr(n) {
    var v = Math.round(n * 100) / 100;
    return "₹" + v.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  }

  TK.register("print-cost-estimator-for-notes", function (root) {
    TK.calcTool(root, [
      { id: "pages", label: "Pages in your notes", def: 100, min: 1, step: 1 },
      { id: "copies", label: "Copies to print", def: 2, min: 1, step: 1 },
      { id: "colorPages", label: "Colour pages (per copy)", def: 20, min: 0, step: 1 },
      { id: "bwRate", label: "Black & white printing rate, per page (₹)", def: 2, min: 0, step: 0.5 },
      { id: "colorRate", label: "Colour printing rate, per page (₹)", def: 8, min: 0, step: 0.5 },
      { id: "paperRate", label: "Paper cost, per sheet (₹)", def: 1, min: 0, step: 0.5 },
      { id: "bindingPerCopy", label: "Binding cost, per copy (₹)", def: 30, min: 0, step: 1 },
      {
        id: "duplex", label: "Print on both sides of the sheet?", type: "select", def: "true",
        options: [
          { v: "true", t: "Yes — both sides (duplex)" },
          { v: "false", t: "No — one side only" }
        ]
      }
    ], function (v) {
      var r = costEstimate({
        pages: v.pages, copies: v.copies, colorPages: v.colorPages,
        bwRate: v.bwRate, colorRate: v.colorRate, paperRate: v.paperRate,
        bindingPerCopy: v.bindingPerCopy, duplex: v.duplex === "true" || v.duplex === true
      });
      return "<p><strong>Total cost: " + inr(r.total) + "</strong> for " + v.copies + " cop" + (v.copies === 1 ? "y" : "ies") + "</p>" +
        "<p class='muted'>Note: many print shops include paper in their per-page rate — if yours does, set the paper cost to ₹0 so it is not counted twice.</p><ul>" +
        "<li>Black &amp; white pages per copy: " + r.bwPages + " (the other " + v.colorPages + " are colour)</li>" +
        "<li>Printing per copy: " + inr(r.printPerCopy) + " — printing total " + inr(r.printTotal) + "</li>" +
        "<li>Sheets of paper per copy: " + r.sheetsPerCopy + " — paper total " + inr(r.paperTotal) + "</li>" +
        "<li>Binding total: " + inr(r.bindingTotal) + "</li></ul>" +
        "<p>Ask the print shop for this total before you hand over your notes, so there are no surprises.</p>";
    });
  }, costEstimate);
})();
