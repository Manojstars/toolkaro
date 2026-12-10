// ToolKaro Batch 5 — PDF Studio (workspace bundle) and PDF Editor.
// The editor renders pages with PDF.js and applies edits with PDF-lib:
// text, highlights, cover boxes and image stamps are drawn onto the pages,
// rotations and deletions are applied to the real page objects, and the
// result is exported as a new PDF. Everything runs locally.
(function () {
  "use strict";
  var PDFLib = window.PDFLib;
  if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
    try { pdfjsLib.GlobalWorkerOptions.workerSrc = TK.BASE + "vendor/pdf.worker.min.js"; } catch (e) { /* already set */ }
  }
  function hexRgb(hex) {
    var m = String(hex || "#FF5C38").replace("#", "");
    if (m.length === 3) m = m.split("").map(function (c) { return c + c; }).join("");
    var n = parseInt(m, 16);
    return PDFLib.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  }

  /* ── PDF Studio ─────────────────────────────────────────────── */
  TK.register("pdf-studio", function (root) {
    var wrap = TK.el('<div><div class="dz"></div><div class="tool-out"></div><div class="grid"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    var items = []; // {file, pages, w, h}
    // Tool grid from the live catalogue.
    var pdfTools = (TK.catalog && TK.catalog.tools || []).filter(function (t) { return t.cat === "pdf" && t.id !== "pdf-studio"; });
    wrap.querySelector(".grid").innerHTML = "<h3>All PDF tools</h3><div class='btn-row'>" + pdfTools.map(function (t) {
      return '<a class="btn ghost" href="' + TK.BASE + "tools/" + t.id + '/">' + TK.esc(t.name) + "</a>";
    }).join("") + "</div>";
    function renderList() {
      if (!items.length) { out.innerHTML = '<p class="note">Drop PDFs above to see page counts, reorder them and merge them into one file.</p>'; return; }
      var totalPages = items.reduce(function (a, i) { return a + i.pages; }, 0);
      var totalSize = items.reduce(function (a, i) { return a + i.file.size; }, 0);
      var rows = items.map(function (it, idx) {
        return "<tr><td>" + TK.esc(it.file.name) + "</td><td>" + it.pages + "</td><td>" + Math.round(it.w) + "×" + Math.round(it.h) + " pt (first page)</td><td>" + TK.fmtBytes(it.file.size) + "</td>" +
          '<td><input class="rng" data-i="' + idx + '" placeholder="all" style="width:6em" title="Page range to include, e.g. 1-3,5"></td>' +
          '<td><button type="button" class="btn ghost up" data-i="' + idx + '">↑</button> <button type="button" class="btn ghost down" data-i="' + idx + '">↓</button> <button type="button" class="btn ghost rm" data-i="' + idx + '">✕</button></td></tr>';
      }).join("");
      out.innerHTML = '<table class="tbl"><thead><tr><th>File</th><th>Pages</th><th>Page size</th><th>Size</th><th>Pages to include</th><th>Order</th></tr></thead><tbody>' + rows + "</tbody></table>" +
        "<p><strong>" + items.length + " files · " + totalPages + " pages · " + TK.fmtBytes(totalSize) + '</strong></p>' +
        '<div class="btn-row"><button type="button" class="btn primary merge">Merge all in this order</button><span class="note mstat"></span></div>';
      out.querySelectorAll(".up").forEach(function (b) { b.addEventListener("click", function () { var i = +b.dataset.i; if (i > 0) { var t = items[i - 1]; items[i - 1] = items[i]; items[i] = t; renderList(); } }); });
      out.querySelectorAll(".down").forEach(function (b) { b.addEventListener("click", function () { var i = +b.dataset.i; if (i < items.length - 1) { var t = items[i + 1]; items[i + 1] = items[i]; items[i] = t; renderList(); } }); });
      out.querySelectorAll(".rm").forEach(function (b) { b.addEventListener("click", function () { items.splice(+b.dataset.i, 1); renderList(); }); });
      out.querySelectorAll(".rng").forEach(function (inp) {
        inp.addEventListener("change", function () { items[+inp.dataset.i].range = inp.value.trim(); });
      });
      out.querySelector(".merge").addEventListener("click", async function () {
        var btn = this, stat = out.querySelector(".mstat");
        btn.disabled = true;
        try {
          var merged = await PDFLib.PDFDocument.create();
          for (var i = 0; i < items.length; i++) {
            stat.textContent = "Merging " + (i + 1) + " of " + items.length + ": " + items[i].file.name + "…";
            var src = await PDFLib.PDFDocument.load(await items[i].file.arrayBuffer(), { ignoreEncryption: true });
            var idxs = src.getPageIndices();
            if (items[i].range) {
              idxs = [];
              items[i].range.split(",").forEach(function (part) {
                part = part.trim(); if (!part) return;
                var m = part.match(/^(\d+)\s*-\s*(\d+)$/);
                if (m) { for (var q = +m[1]; q <= +m[2]; q++) if (q >= 1 && q <= src.getPageCount() && idxs.indexOf(q - 1) < 0) idxs.push(q - 1); }
                else if (/^\d+$/.test(part)) { var n = +part; if (n >= 1 && n <= src.getPageCount() && idxs.indexOf(n - 1) < 0) idxs.push(n - 1); }
                else throw new Error("Bad page range \"" + part + "\" for " + items[i].file.name);
              });
              if (!idxs.length) throw new Error("The range for " + items[i].file.name + " selects no pages.");
            }
            var pages = await merged.copyPages(src, idxs);
            pages.forEach(function (p) { merged.addPage(p); });
          }
          var bytes = await merged.save();
          TK.download(new Blob([bytes], { type: "application/pdf" }), "pdf-studio-merged.pdf");
          stat.textContent = "✓ Merged into pdf-studio-merged.pdf (" + merged.getPageCount() + " pages).";
        } catch (e) { stat.textContent = "⚠ " + e.message; }
        btn.disabled = false;
      });
    }
    renderList();
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: ".pdf,application/pdf", multiple: true, label: "Drop PDFs into your studio workspace", onFiles: async function (fs) {
      for (var i = 0; i < fs.length; i++) {
        try {
          var doc = await PDFLib.PDFDocument.load(await fs[i].arrayBuffer(), { ignoreEncryption: true });
          var size = doc.getPage(0).getSize();
          items.push({ file: fs[i], pages: doc.getPageCount(), w: size.width, h: size.height });
        } catch (e) { TK.toast("⚠ " + fs[i].name + ": " + e.message); }
      }
      renderList();
    } }));
  }, null);

  /* ── PDF Editor ─────────────────────────────────────────────── */
  TK.register("pdf-editor", function (root) {
    var wrap = TK.el('<div><div class="dz"></div>' +
      '<div class="btn-row"><button type="button" class="btn ghost prev">← Prev</button><span class="pg note">No file</span><button type="button" class="btn ghost next">Next →</button>' +
      '<label class="fld inline"><span>Tool</span><select class="tool"><option value="text">Add text (click to place)</option><option value="highlight">Highlight (drag)</option><option value="cover">Cover box — visual only, NOT redaction (drag)</option><option value="image">Image stamp (click to place)</option></select></label></div>' +
      '<div class="btn-row"><label class="fld inline"><span>Text</span><input class="txt" value="Approved"></label>' +
      '<label class="fld inline"><span>Size</span><input type="number" class="size" value="18" min="6" max="72"></label>' +
      '<label class="fld inline"><span>Colour</span><input type="color" class="color" value="#D43A1F"></label>' +
      '<label class="fld inline"><span>Stamp image</span><input type="file" class="stamp" accept="image/png,image/jpeg"></label></div>' +
      '<div class="stage"></div>' +
      '<div class="btn-row"><button type="button" class="btn ghost rotate">Rotate page 90°</button>' +
      '<button type="button" class="btn ghost del">Delete this page</button>' +
      '<button type="button" class="btn ghost undo">Undo last edit</button>' +
      '<button type="button" class="btn primary export">Export edited PDF</button><span class="note stat"></span></div>' +
      '<p class="note">Edits are drawn onto the pages and flattened into the exported PDF (the same honest approach as the Annotator and Sign tools). Deleted pages and rotations apply on export.</p>' +
      '<p class="note" style="color:#b3261e"><strong>Warning:</strong> a Cover box only paints over the page — the text underneath stays in the file and can still be selected, copied and extracted. For real redaction that destroys the underlying text, use the <a href="../redact-pdf/">Redact PDF</a> tool instead.</p></div>');
    root.appendChild(wrap);
    var state = { file: null, jsDoc: null, cur: 1, scale: 1.4, marks: {}, deleted: {}, rotations: {}, stamp: null, canvas: null, drag: null, history: [] };
    var stage = wrap.querySelector(".stage"), pgLabel = wrap.querySelector(".pg"), stat = wrap.querySelector(".stat");

    wrap.querySelector(".stamp").addEventListener("change", function () {
      var f = this.files && this.files[0]; if (!f) return;
      f.arrayBuffer().then(function (ab) { state.stamp = { bytes: new Uint8Array(ab), type: f.type, w: 0, h: 0 }; TK.toast("Stamp image ready — pick the Image stamp tool and click a page"); });
      TK.loadImage(f).then(function (loaded) { if (state.stamp) { state.stamp.w = loaded.img.naturalWidth; state.stamp.h = loaded.img.naturalHeight; } URL.revokeObjectURL(loaded.url); }).catch(function () { /* dims unknown: fall back to a square box */ });
    });
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: ".pdf,application/pdf", label: "Drop one PDF to edit", onFiles: function (fs) {
      state.file = fs[0];
      if (!window.pdfjsLib) { stat.textContent = "⚠ PDF.js failed to load."; return; }
      fs[0].arrayBuffer().then(function (ab) { return pdfjsLib.getDocument({ data: ab.slice(0) }).promise; }).then(function (doc) {
        state.jsDoc = doc; state.cur = 1; state.marks = {}; state.deleted = {}; state.rotations = {}; state.history = [];
        draw();
      }).catch(function (e) { stat.textContent = "⚠ " + e.message; });
    } }));

    async function draw() {
      if (!state.jsDoc) return;
      var page = await state.jsDoc.getPage(state.cur);
      var vp = page.getViewport({ scale: state.scale, rotation: state.rotations[state.cur] || 0 });
      var c = document.createElement("canvas");
      c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
      c.style.maxWidth = "100%";
      await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
      state.canvas = c;
      stage.innerHTML = ""; stage.appendChild(c);
      pgLabel.textContent = "Page " + state.cur + " of " + state.jsDoc.numPages +
        (state.deleted[state.cur] ? " (marked for deletion)" : "") + (state.rotations[state.cur] ? " (preview rotated +" + state.rotations[state.cur] + "° — applied on export)" : "");
      paint();
    }
    function paint() {
      var c = state.canvas; if (!c) return;
      var g = c.getContext("2d");
      (state.marks[state.cur] || []).forEach(function (m) {
        g.save();
        if (m.type === "highlight") { g.fillStyle = "rgba(255,235,59,0.45)"; g.fillRect(m.x * state.scale, m.y * state.scale, m.w * state.scale, m.h * state.scale); }
        else if (m.type === "cover") { g.fillStyle = "#111"; g.fillRect(m.x * state.scale, m.y * state.scale, m.w * state.scale, m.h * state.scale); }
        else if (m.type === "text") { g.fillStyle = m.colorCss; g.font = "700 " + m.size * state.scale + "px Helvetica, Arial, sans-serif"; g.fillText(m.text, m.x * state.scale, m.y * state.scale); }
        else if (m.type === "image") { g.strokeStyle = "#1565c0"; g.setLineDash([6, 4]); g.strokeRect(m.x * state.scale, m.y * state.scale, m.w * state.scale, m.h * state.scale); g.fillStyle = "#1565c0"; g.font = "12px sans-serif"; g.fillText("🖼 stamp", m.x * state.scale + 4, m.y * state.scale + 15); }
        g.restore();
      });
    }
    function pos(e) {
      var r = state.canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (state.canvas.width / r.width) / state.scale, y: (e.clientY - r.top) * (state.canvas.height / r.height) / state.scale };
    }
    stage.addEventListener("pointerdown", function (e) {
      if (!state.canvas || e.target !== state.canvas) return;
      var tool = wrap.querySelector(".tool").value, p = pos(e);
      if (tool === "text") {
        var text = wrap.querySelector(".txt").value.trim();
        if (!text) { TK.toast("Type the text first"); return; }
        push({ type: "text", x: p.x, y: p.y, text: text, size: +wrap.querySelector(".size").value || 18, colorCss: wrap.querySelector(".color").value });
      } else if (tool === "image") {
        if (!state.stamp) { TK.toast("Choose a stamp image first"); return; }
        // Fit inside a 120x120 box preserving the image's aspect ratio.
        var iw = state.stamp.w || 120, ih = state.stamp.h || 120;
        var sc = Math.min(120 / iw, 120 / ih);
        push({ type: "image", x: p.x, y: p.y, w: Math.round(iw * sc), h: Math.round(ih * sc) });
      } else state.drag = p;
    });
    stage.addEventListener("pointerup", function (e) {
      if (!state.canvas || !state.drag) return;
      var tool = wrap.querySelector(".tool").value, p = pos(e);
      var m = { type: tool, x: Math.min(state.drag.x, p.x), y: Math.min(state.drag.y, p.y), w: Math.abs(p.x - state.drag.x), h: Math.abs(p.y - state.drag.y) };
      state.drag = null;
      if (m.w > 3 && m.h > 3) push(m);
    });
    function push(m) {
      (state.marks[state.cur] = state.marks[state.cur] || []).push(m);
      state.history.push(state.cur);
      draw();
    }
    wrap.querySelector(".prev").addEventListener("click", function () { if (state.jsDoc && state.cur > 1) { state.cur--; draw(); } });
    wrap.querySelector(".next").addEventListener("click", function () { if (state.jsDoc && state.cur < state.jsDoc.numPages) { state.cur++; draw(); } });
    wrap.querySelector(".rotate").addEventListener("click", function () {
      if (!state.jsDoc) return;
      state.rotations[state.cur] = ((state.rotations[state.cur] || 0) + 90) % 360;
      draw();
    });
    wrap.querySelector(".del").addEventListener("click", function () {
      if (!state.jsDoc) return;
      if (state.deleted[state.cur]) delete state.deleted[state.cur]; else state.deleted[state.cur] = true;
      draw();
    });
    wrap.querySelector(".undo").addEventListener("click", function () {
      var pg = state.history.pop();
      if (pg && state.marks[pg] && state.marks[pg].length) { state.marks[pg].pop(); if (pg === state.cur) draw(); }
    });
    wrap.querySelector(".export").addEventListener("click", async function () {
      if (!state.file) { TK.toast("Choose a PDF first"); return; }
      stat.textContent = "Exporting…";
      try {
        var doc = await PDFLib.PDFDocument.load(await state.file.arrayBuffer(), { ignoreEncryption: true });
        var font = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
        var pages = doc.getPages();
        var stampImg = null;
        if (state.stamp) stampImg = state.stamp.type === "image/png" ? await doc.embedPng(state.stamp.bytes) : await doc.embedJpg(state.stamp.bytes);
        Object.keys(state.marks).forEach(function (pn) {
          var page = pages[+pn - 1]; if (!page) return;
          var size = page.getSize();
          state.marks[pn].forEach(function (m) {
            if (m.type === "highlight") page.drawRectangle({ x: m.x, y: size.height - m.y - m.h, width: m.w, height: m.h, color: PDFLib.rgb(1, 0.92, 0.23), opacity: 0.45 });
            else if (m.type === "cover") page.drawRectangle({ x: m.x, y: size.height - m.y - m.h, width: m.w, height: m.h, color: PDFLib.rgb(0.05, 0.05, 0.05), opacity: 1 });
            else if (m.type === "text") page.drawText(m.text.slice(0, 200), { x: m.x, y: size.height - m.y, size: m.size, font: font, color: hexRgb(m.colorCss) });
            else if (m.type === "image" && stampImg) page.drawImage(stampImg, { x: m.x, y: size.height - m.y - m.h, width: m.w, height: m.h });
          });
        });
        Object.keys(state.rotations).forEach(function (pn) {
          var page = pages[+pn - 1]; if (!page) return;
          var cur = page.getRotation().angle;
          page.setRotation(PDFLib.degrees((cur + state.rotations[pn]) % 360));
        });
        Object.keys(state.deleted).map(Number).sort(function (a, b) { return b - a; }).forEach(function (pn) {
          if (doc.getPageCount() > 1) doc.removePage(pn - 1);
        });
        var bytes = await doc.save();
        TK.download(new Blob([bytes], { type: "application/pdf" }), state.file.name.replace(/\.pdf$/i, "") + "-edited.pdf");
        stat.textContent = "✓ Edited PDF exported.";
      } catch (e) { stat.textContent = "⚠ " + e.message; }
    });
  }, null);
})();
