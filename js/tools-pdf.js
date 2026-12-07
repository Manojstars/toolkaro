// PDF tools — powered by PDF-lib (edit) and PDF.js (render), fully local.
(function () {
  "use strict";
  var PDFLib = window.PDFLib;
  if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = TK.BASE + "vendor/pdf.worker.min.js";

  function state(root, opts) {
    var s = { files: [] };
    var dz = TK.dropzone({
      accept: opts.accept, multiple: opts.multiple,
      label: opts.label,
      onFiles: function (files) { s.files = files; renderList(); if (opts.onFiles) opts.onFiles(files, s); }
    });
    root.appendChild(dz);
    var list = TK.el('<div class="file-list"></div>');
    root.appendChild(list);
    var controls = TK.el('<div class="tool-controls"></div>');
    root.appendChild(controls);
    var out = TK.el('<div class="tool-out"></div>');
    root.appendChild(out);
    function renderList() {
      list.innerHTML = s.files.map(function (f, i) {
        return '<div class="file-row"><span>' + (i + 1) + ". " + TK.esc(f.name) + '</span><span class="muted">' + TK.fmtBytes(f.size) + "</span></div>";
      }).join("");
    }
    s.controls = controls; s.out = out;
    return s;
  }

  async function loadPdf(file) {
    var buf = await file.arrayBuffer();
    return PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
  }

  TK.register("merge-pdf", function (root) {
    var s = state(root, { accept: ".pdf", multiple: true, label: "Drop 2 or more PDFs — they merge in list order" });
    var btn = TK.el('<button type="button" class="btn primary">Merge PDFs</button>');
    s.controls.appendChild(btn);
    btn.addEventListener("click", async function () {
      if (s.files.length < 2) { TK.toast("Choose at least two PDFs"); return; }
      btn.disabled = true; btn.textContent = "Merging…";
      try {
        var out = await PDFLib.PDFDocument.create();
        for (var i = 0; i < s.files.length; i++) {
          var doc = await loadPdf(s.files[i]);
          var pages = await out.copyPages(doc, doc.getPageIndices());
          pages.forEach(function (p) { out.addPage(p); });
        }
        var bytes = await out.save();
        TK.download(new Blob([bytes], { type: "application/pdf" }), "merged.pdf");
        s.out.innerHTML = "<p>✓ Merged " + s.files.length + " files into merged.pdf (" + out.getPageCount() + " pages).</p>";
      } catch (e) { s.out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
      btn.disabled = false; btn.textContent = "Merge PDFs";
    });
  }, null);

  TK.register("split-pdf", function (root) {
    var s = state(root, { accept: ".pdf", multiple: false, label: "Drop one PDF to split" });
    s.controls.innerHTML = '<label class="fld inline"><span>Mode</span><select class="mode"><option value="zip">Every page as its own PDF (ZIP)</option><option value="range">Page range → one PDF</option></select></label>' +
      '<label class="fld inline"><span>Range (e.g. 1-3,5)</span><input class="range" placeholder="1-3,5"></label>' +
      '<button type="button" class="btn primary go">Split PDF</button>';
    s.controls.querySelector(".go").addEventListener("click", async function () {
      if (!s.files.length) { TK.toast("Choose a PDF first"); return; }
      try {
        var doc = await loadPdf(s.files[0]);
        var total = doc.getPageCount();
        var mode = s.controls.querySelector(".mode").value;
        if (mode === "zip") {
          var zip = new JSZip();
          for (var i = 0; i < total; i++) {
            var single = await PDFLib.PDFDocument.create();
            var copied = await single.copyPages(doc, [i]);
            single.addPage(copied[0]);
            zip.file("page-" + (i + 1) + ".pdf", await single.save());
          }
          var blob = await zip.generateAsync({ type: "blob" });
          TK.download(blob, "split-pages.zip");
          s.out.innerHTML = "<p>✓ Created split-pages.zip with " + total + " PDFs.</p>";
        } else {
          var idx = parseRange(s.controls.querySelector(".range").value, total);
          var out = await PDFLib.PDFDocument.create();
          var pages = await out.copyPages(doc, idx);
          pages.forEach(function (p) { out.addPage(p); });
          TK.download(new Blob([await out.save()], { type: "application/pdf" }), "split-range.pdf");
          s.out.innerHTML = "<p>✓ Saved split-range.pdf with " + idx.length + " pages.</p>";
        }
      } catch (e) { s.out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    });
  }, null);

  function parseRange(str, total) {
    var out = [];
    String(str || "").split(",").forEach(function (part) {
      part = part.trim(); if (!part) return;
      var m = part.match(/^(\d+)\s*-\s*(\d+)$/);
      if (m) { for (var i = +m[1]; i <= +m[2]; i++) if (i >= 1 && i <= total) out.push(i - 1); }
      else { var n = parseInt(part, 10); if (n >= 1 && n <= total) out.push(n - 1); }
    });
    if (!out.length) throw new Error("Enter a valid page range like 1-3,5.");
    return out;
  }

  TK.register("extract-pdf-pages", function (root) {
    var s = state(root, { accept: ".pdf", multiple: false, label: "Drop one PDF" });
    s.controls.innerHTML = '<label class="fld inline grow"><span>Pages to keep (e.g. 1-3, 5, 8)</span><input class="range" placeholder="1-3, 5, 8"></label><button type="button" class="btn primary go">Extract pages</button>';
    s.controls.querySelector(".go").addEventListener("click", async function () {
      if (!s.files.length) { TK.toast("Choose a PDF first"); return; }
      try {
        var doc = await loadPdf(s.files[0]);
        var idx = parseRange(s.controls.querySelector(".range").value, doc.getPageCount());
        var out = await PDFLib.PDFDocument.create();
        var pages = await out.copyPages(doc, idx);
        pages.forEach(function (p) { out.addPage(p); });
        TK.download(new Blob([await out.save()], { type: "application/pdf" }), "extracted.pdf");
        s.out.innerHTML = "<p>✓ Saved extracted.pdf with " + idx.length + " of " + doc.getPageCount() + " pages.</p>";
      } catch (e) { s.out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    });
  }, null);

  TK.register("rotate-pdf", function (root) {
    var s = state(root, { accept: ".pdf", multiple: false, label: "Drop one PDF" });
    s.controls.innerHTML = '<label class="fld inline"><span>Rotate by</span><select class="deg"><option value="90">90° clockwise</option><option value="180">180°</option><option value="270">90° anti-clockwise</option></select></label><button type="button" class="btn primary go">Rotate &amp; save</button>';
    s.controls.querySelector(".go").addEventListener("click", async function () {
      if (!s.files.length) { TK.toast("Choose a PDF first"); return; }
      try {
        var doc = await loadPdf(s.files[0]);
        var deg = parseInt(s.controls.querySelector(".deg").value, 10);
        doc.getPages().forEach(function (p) {
          var cur = p.getRotation().angle || 0;
          p.setRotation(PDFLib.degrees((cur + deg) % 360));
        });
        TK.download(new Blob([await doc.save()], { type: "application/pdf" }), "rotated.pdf");
        s.out.innerHTML = "<p>✓ Saved rotated.pdf (" + doc.getPageCount() + " pages).</p>";
      } catch (e) { s.out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    });
  }, null);

  TK.register("images-to-pdf", function (root) {
    var s = state(root, { accept: "image/*", multiple: true, label: "Drop images — each becomes a page, in order" });
    var btn = TK.el('<button type="button" class="btn primary">Create PDF</button>');
    s.controls.appendChild(btn);
    btn.addEventListener("click", async function () {
      if (!s.files.length) { TK.toast("Choose at least one image"); return; }
      btn.disabled = true; btn.textContent = "Building…";
      try {
        var doc = await PDFLib.PDFDocument.create();
        for (var i = 0; i < s.files.length; i++) {
          var f = s.files[i];
          var buf = await f.arrayBuffer();
          var img;
          if (/png/i.test(f.type) || /\.png$/i.test(f.name)) img = await doc.embedPng(buf);
          else if (/jpe?g/i.test(f.type) || /\.jpe?g$/i.test(f.name)) img = await doc.embedJpg(buf);
          else {
            // Other formats: normalise through a canvas to PNG first.
            var loaded = await TK.loadImage(f);
            var c = document.createElement("canvas");
            c.width = loaded.img.naturalWidth; c.height = loaded.img.naturalHeight;
            c.getContext("2d").drawImage(loaded.img, 0, 0);
            var blob = await TK.canvasToBlob(c, "image/png");
            img = await doc.embedPng(await blob.arrayBuffer());
            URL.revokeObjectURL(loaded.url);
          }
          var page = doc.addPage([img.width, img.height]);
          page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
        }
        TK.download(new Blob([await doc.save()], { type: "application/pdf" }), "images.pdf");
        s.out.innerHTML = "<p>✓ Saved images.pdf with " + s.files.length + " pages.</p>";
      } catch (e) { s.out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
      btn.disabled = false; btn.textContent = "Create PDF";
    });
  }, null);

  TK.register("pdf-to-images", function (root) {
    var s = state(root, { accept: ".pdf", multiple: false, label: "Drop one PDF — pages come out as PNGs in a ZIP" });
    var btn = TK.el('<button type="button" class="btn primary">Convert pages to PNG</button>');
    s.controls.appendChild(btn);
    btn.addEventListener("click", async function () {
      if (!s.files.length) { TK.toast("Choose a PDF first"); return; }
      if (!window.pdfjsLib) { s.out.innerHTML = '<p class="err">PDF.js failed to load.</p>'; return; }
      btn.disabled = true; btn.textContent = "Rendering…";
      try {
        var buf = await s.files[0].arrayBuffer();
        var pdf = await pdfjsLib.getDocument({ data: buf }).promise;
        var zip = new JSZip();
        for (var i = 1; i <= pdf.numPages; i++) {
          var page = await pdf.getPage(i);
          var vp = page.getViewport({ scale: 2 });
          var c = document.createElement("canvas");
          c.width = vp.width; c.height = vp.height;
          await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
          var blob = await TK.canvasToBlob(c, "image/png");
          zip.file("page-" + i + ".png", blob);
        }
        TK.download(await zip.generateAsync({ type: "blob" }), "pdf-pages.zip");
        s.out.innerHTML = "<p>✓ Saved pdf-pages.zip with " + pdf.numPages + " PNG images.</p>";
      } catch (e) { s.out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
      btn.disabled = false; btn.textContent = "Convert pages to PNG";
    });
  }, null);

  TK.register("pdf-page-numbers", function (root) {
    var s = state(root, { accept: ".pdf", multiple: false, label: "Drop one PDF" });
    s.controls.innerHTML = '<label class="fld inline"><span>Position</span><select class="pos"><option value="bc">Bottom centre</option><option value="bl">Bottom left</option><option value="br">Bottom right</option><option value="tc">Top centre</option></select></label>' +
      '<label class="fld inline"><span>Format</span><select class="fmt"><option value="n">1, 2, 3…</option><option value="nof">Page 1 of 9</option></select></label>' +
      '<button type="button" class="btn primary go">Add page numbers</button>';
    s.controls.querySelector(".go").addEventListener("click", async function () {
      if (!s.files.length) { TK.toast("Choose a PDF first"); return; }
      try {
        var doc = await loadPdf(s.files[0]);
        var font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
        var pos = s.controls.querySelector(".pos").value, fmt = s.controls.querySelector(".fmt").value;
        var total = doc.getPageCount();
        doc.getPages().forEach(function (p, i) {
          var size = p.getSize();
          var text = fmt === "nof" ? "Page " + (i + 1) + " of " + total : String(i + 1);
          var w = font.widthOfTextAtSize(text, 10);
          var x = pos === "bl" ? 36 : pos === "br" ? size.width - 36 - w : (size.width - w) / 2;
          var y = pos === "tc" ? size.height - 24 : 24;
          p.drawText(text, { x: x, y: y, size: 10, font: font, color: PDFLib.rgb(0.35, 0.35, 0.35) });
        });
        TK.download(new Blob([await doc.save()], { type: "application/pdf" }), "numbered.pdf");
        s.out.innerHTML = "<p>✓ Saved numbered.pdf.</p>";
      } catch (e) { s.out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    });
  }, null);

  TK.register("pdf-info", function (root) {
    var s = state(root, { accept: ".pdf", multiple: false, label: "Drop one PDF to inspect it", onFiles: async function (files) {
      try {
        var doc = await loadPdf(files[0]);
        var rows = [
          ["File name", files[0].name], ["File size", TK.fmtBytes(files[0].size)],
          ["Pages", doc.getPageCount()], ["Title", doc.getTitle() || "—"],
          ["Author", doc.getAuthor() || "—"], ["Creator", doc.getCreator() || "—"],
          ["Producer", doc.getProducer() || "—"], ["Keywords", doc.getKeywords() || "—"],
          ["Created", doc.getCreationDate() ? doc.getCreationDate().toString() : "—"],
          ["Modified", doc.getModificationDate() ? doc.getModificationDate().toString() : "—"]
        ];
        var p0 = doc.getPage(0).getSize();
        rows.push(["Page size (points)", Math.round(p0.width) + " × " + Math.round(p0.height)]);
        s.out.innerHTML = '<div class="stat-grid">' + rows.map(function (r) {
          return '<div class="stat"><strong>' + TK.esc(String(r[1])) + "</strong><span>" + TK.esc(r[0]) + "</span></div>";
        }).join("") + "</div>";
      } catch (e) { s.out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    } });
  }, null);
})();
