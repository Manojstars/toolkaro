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
      list.innerHTML = "";
      s.files.forEach(function (f, i) {
        var row = TK.el('<div class="file-row"><span>' + (i + 1) + ". " + TK.esc(f.name) + '</span><span><span class="muted">' + TK.fmtBytes(f.size) + '</span> <button type="button" class="btn ghost up">↑</button> <button type="button" class="btn ghost down">↓</button></span></div>');
        row.querySelector(".up").addEventListener("click", function () { if (i > 0) { var t = s.files[i - 1]; s.files[i - 1] = s.files[i]; s.files[i] = t; renderList(); } });
        row.querySelector(".down").addEventListener("click", function () { if (i < s.files.length - 1) { var t = s.files[i + 1]; s.files[i + 1] = s.files[i]; s.files[i] = t; renderList(); } });
        list.appendChild(row);
      });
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
      if (m) { for (var i = +m[1]; i <= +m[2]; i++) if (i >= 1 && i <= total && out.indexOf(i - 1) < 0) out.push(i - 1); }
      else if (/^\d+$/.test(part)) { var n = parseInt(part, 10); if (n >= 1 && n <= total && out.indexOf(n - 1) < 0) out.push(n - 1); }
      else throw new Error("Bad page entry: \"" + part + "\" — use numbers and ranges like 1-3,5.");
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
    s.controls.innerHTML = '<label class="fld inline"><span>Rotate by</span><select class="deg"><option value="90">90° clockwise</option><option value="180">180°</option><option value="270">90° anti-clockwise</option></select></label>' +
      '<label class="fld inline grow"><span>Only these pages (blank = all)</span><input class="pages" placeholder="e.g. 1-3,5"></label><button type="button" class="btn primary go">Rotate &amp; save</button>';
    s.controls.querySelector(".go").addEventListener("click", async function () {
      if (!s.files.length) { TK.toast("Choose a PDF first"); return; }
      try {
        var doc = await loadPdf(s.files[0]);
        var deg = parseInt(s.controls.querySelector(".deg").value, 10);
        var rangeTxt = s.controls.querySelector(".pages").value.trim();
        var only = rangeTxt ? parseRange(rangeTxt, doc.getPageCount()) : null;
        doc.getPages().forEach(function (p, i) {
          if (only && only.indexOf(i) < 0) return;
          var cur = p.getRotation().angle || 0;
          p.setRotation(PDFLib.degrees((cur + deg) % 360));
        });
        TK.download(new Blob([await doc.save()], { type: "application/pdf" }), "rotated.pdf");
        s.out.innerHTML = "<p>✓ Saved rotated.pdf (" + (only ? only.length + " of " : "") + doc.getPageCount() + " pages rotated).</p>";
      } catch (e) { s.out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    });
  }, null);

  TK.register("images-to-pdf", function (root) {
    var s = state(root, { accept: "image/*", multiple: true, label: "Drop images — each becomes a page, in order" });
    var sizeSel = TK.el('<label class="fld inline"><span>Page size</span><select class="psize"><option value="a4" selected>A4 — fit image inside with a margin</option><option value="letter">US Letter — fit image inside with a margin</option><option value="fit">Fit page to image (original pixel size)</option></select></label>');
    s.controls.appendChild(sizeSel);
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
          var mode = s.controls.querySelector(".psize").value;
          if (mode === "fit") {
            var page0 = doc.addPage([img.width, img.height]);
            page0.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
          } else {
            var pw = mode === "letter" ? 612 : 595.28, ph = mode === "letter" ? 792 : 841.89, margin = 36;
            var sc = Math.min((pw - margin * 2) / img.width, (ph - margin * 2) / img.height);
            var dw = img.width * sc, dh = img.height * sc;
            var page = doc.addPage([pw, ph]);
            page.drawImage(img, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
          }
        }
        TK.download(new Blob([await doc.save()], { type: "application/pdf" }), "images.pdf");
        s.out.innerHTML = "<p>✓ Saved images.pdf with " + s.files.length + " pages.</p>";
      } catch (e) { s.out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
      btn.disabled = false; btn.textContent = "Create PDF";
    });
  }, null);

  TK.register("pdf-to-images", function (root) {
    var s = state(root, { accept: ".pdf", multiple: false, label: "Drop one PDF — pages come out as images in a ZIP" });
    s.controls.innerHTML = '<label class="fld inline"><span>Format</span><select class="fmt"><option value="png" selected>PNG</option><option value="jpg">JPG</option><option value="webp">WebP</option></select></label>' +
      '<label class="fld inline"><span>Resolution</span><select class="dpi"><option value="110">110 DPI</option><option value="150" selected>150 DPI</option><option value="300">300 DPI</option></select></label>';
    var btn = TK.el('<button type="button" class="btn primary">Convert pages to images</button>');
    s.controls.appendChild(btn);
    btn.addEventListener("click", async function () {
      if (!s.files.length) { TK.toast("Choose a PDF first"); return; }
      if (!window.pdfjsLib) { s.out.innerHTML = '<p class="err">PDF.js failed to load.</p>'; return; }
      btn.disabled = true; btn.textContent = "Rendering…";
      try {
        var buf = await s.files[0].arrayBuffer();
        var pdf = await pdfjsLib.getDocument({ data: buf }).promise;
        var fmt = s.controls.querySelector(".fmt").value, dpi = parseInt(s.controls.querySelector(".dpi").value, 10) || 150;
        var mime = fmt === "jpg" ? "image/jpeg" : fmt === "webp" ? "image/webp" : "image/png";
        var zip = new JSZip();
        for (var i = 1; i <= pdf.numPages; i++) {
          var page = await pdf.getPage(i);
          var vp = page.getViewport({ scale: dpi / 72 });
          var c = document.createElement("canvas");
          c.width = vp.width; c.height = vp.height;
          await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
          var blob = await TK.canvasToBlob(c, mime, 0.92);
          zip.file("page-" + i + "." + fmt, blob);
        }
        TK.download(await zip.generateAsync({ type: "blob" }), "pdf-pages.zip");
        s.out.innerHTML = "<p>✓ Saved pdf-pages.zip with " + pdf.numPages + " " + fmt.toUpperCase() + " images at " + dpi + " DPI.</p>";
      } catch (e) { s.out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
      btn.disabled = false; btn.textContent = "Convert pages to images";
    });
  }, null);

  TK.register("pdf-page-numbers", function (root) {
    var s = state(root, { accept: ".pdf", multiple: false, label: "Drop one PDF" });
    s.controls.innerHTML = '<label class="fld inline"><span>Position</span><select class="pos"><option value="bc">Bottom centre</option><option value="bl">Bottom left</option><option value="br">Bottom right</option><option value="tc">Top centre</option></select></label>' +
      '<label class="fld inline"><span>Format</span><select class="fmt"><option value="n">1, 2, 3…</option><option value="nof">Page 1 of 9</option></select></label>' +
      '<label class="fld inline"><span>Start at</span><input class="start" type="number" value="1" min="0" style="width:5em"></label>' +
      '<label class="fld inline"><span>Size (pt)</span><input class="fsize" type="number" value="10" min="6" max="36" style="width:5em"></label>' +
      '<label class="fld inline"><span><input type="checkbox" class="skip1"> Skip first page</span></label>' +
      '<button type="button" class="btn primary go">Add page numbers</button>';
    s.controls.querySelector(".go").addEventListener("click", async function () {
      if (!s.files.length) { TK.toast("Choose a PDF first"); return; }
      try {
        var doc = await loadPdf(s.files[0]);
        var font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
        var pos = s.controls.querySelector(".pos").value, fmt = s.controls.querySelector(".fmt").value;
        var startAt = parseInt(s.controls.querySelector(".start").value, 10) || 1;
        var fsize = Math.max(6, Math.min(36, parseInt(s.controls.querySelector(".fsize").value, 10) || 10));
        var skip1 = s.controls.querySelector(".skip1").checked;
        var total = doc.getPageCount();
        doc.getPages().forEach(function (p, i) {
          if (skip1 && i === 0) return;
          var size = p.getSize();
          var num = startAt + i - (skip1 ? 1 : 0);
          var shownTotal = total - (skip1 ? 1 : 0);
          var text = fmt === "nof" ? "Page " + num + " of " + (startAt + shownTotal - 1) : String(num);
          var w = font.widthOfTextAtSize(text, fsize);
          var x = pos === "bl" ? 36 : pos === "br" ? size.width - 36 - w : (size.width - w) / 2;
          var y = pos === "tc" ? size.height - 24 : 24;
          p.drawText(text, { x: x, y: y, size: fsize, font: font, color: PDFLib.rgb(0.35, 0.35, 0.35) });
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
        var buf2 = await files[0].arrayBuffer();
        var headTxt = new TextDecoder("latin1").decode(buf2.slice(0, 1024));
        var vm = headTxt.match(/%PDF-(\d+\.\d+)/);
        var sizeSet = {};
        doc.getPages().forEach(function (pg) { var sz = pg.getSize(); sizeSet[Math.round(sz.width) + " × " + Math.round(sz.height)] = 1; });
        var rows = [
          ["File name", files[0].name], ["File size", TK.fmtBytes(files[0].size)],
          ["Pages", doc.getPageCount()], ["Title", doc.getTitle() || "—"],
          ["Author", doc.getAuthor() || "—"], ["Subject", doc.getSubject() || "—"], ["Creator", doc.getCreator() || "—"],
          ["Producer", doc.getProducer() || "—"], ["Keywords", doc.getKeywords() || "—"],
          ["PDF version", vm ? vm[1] : "—"], ["Encrypted", doc.isEncrypted ? "Yes" : "No"],
          ["Created", doc.getCreationDate() ? doc.getCreationDate().toString() : "—"],
          ["Modified", doc.getModificationDate() ? doc.getModificationDate().toString() : "—"]
        ];
        var p0 = doc.getPage(0).getSize();
        rows.push(["Page size, first page (points)", Math.round(p0.width) + " × " + Math.round(p0.height)]);
        rows.push(["Distinct page sizes", Object.keys(sizeSet).join(" · ")]);
        s.out.innerHTML = '<div class="stat-grid">' + rows.map(function (r) {
          return '<div class="stat"><strong>' + TK.esc(String(r[1])) + "</strong><span>" + TK.esc(r[0]) + "</span></div>";
        }).join("") + '</div><div class="btn-row"><button type="button" class="btn ghost copy-sum">Copy summary</button></div>';
        s.out.querySelector(".copy-sum").addEventListener("click", function () {
          var txt = rows.map(function (r) { return r[0] + ": " + r[1]; }).join("\n");
          if (navigator.clipboard) { navigator.clipboard.writeText(txt); TK.toast("Summary copied"); }
        });
      } catch (e) { s.out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    } });
  }, null);
})();
