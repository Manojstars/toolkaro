// ToolKaro Batch 3 — PDF group (40 tools).
// Powered by PDF-lib (editing) and PDF.js (rendering / text), fully local:
// no file ever leaves the browser tab.
(function () {
  "use strict";
  var PDFLib = window.PDFLib;
  if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
    try { pdfjsLib.GlobalWorkerOptions.workerSrc = TK.BASE + "vendor/pdf.worker.min.js"; } catch (e) { /* worker set elsewhere */ }
  }

  /* ───────────────────────── pure logic (also used by tests) ───────────────────────── */

  // Parse "3,1,2" (1-based) into 0-based indices. Throws on bad tokens / out of range.
  function parsePageOrder(str, total) {
    var parts = String(str == null ? "" : str).split(",").map(function (p) { return p.trim(); }).filter(Boolean);
    if (!parts.length) throw new Error("Enter a page order like 3,1,2.");
    var seen = {};
    return parts.map(function (p) {
      if (!/^\d+$/.test(p)) throw new Error("Bad page number: " + p);
      var n = parseInt(p, 10);
      if (n < 1 || n > total) throw new Error("Page " + n + " is outside 1–" + total + ".");
      if (seen[n]) throw new Error("Page " + n + " appears twice — list each page once.");
      seen[n] = 1;
      return n - 1;
    });
  }

  // Parse "1-3,5" (1-based) into 0-based indices, in order, de-duplicated.
  function parseRange(str, total) {
    var out = [];
    String(str == null ? "" : str).split(",").forEach(function (part) {
      part = part.trim(); if (!part) return;
      var m = part.match(/^(\d+)\s*-\s*(\d+)$/);
      if (m) { for (var i = +m[1]; i <= +m[2]; i++) if (i >= 1 && i <= total && out.indexOf(i - 1) < 0) out.push(i - 1); }
      else if (/^\d+$/.test(part)) { var n = parseInt(part, 10); if (n >= 1 && n <= total && out.indexOf(n - 1) < 0) out.push(n - 1); }
      else throw new Error("Bad page entry: \"" + part + "\" — use numbers and ranges like 1-3,5.");
    });
    if (!out.length) throw new Error("Enter a valid page range like 1-3,5.");
    return out;
  }

  // Indices (0-based) of odd or even pages. Pages are counted from 1 for the user.
  function oddEvenIndices(total, which) {
    var out = [];
    for (var p = 1; p <= total; p++) {
      if (which === "odd" && p % 2 === 1) out.push(p - 1);
      if (which === "even" && p % 2 === 0) out.push(p - 1);
    }
    return out;
  }

  // Output sequence when each chosen page is repeated `times` times in a row.
  function duplicatePlan(indices, times) {
    var out = [];
    indices.forEach(function (idx) { for (var i = 0; i < times; i++) out.push(idx); });
    return out;
  }

  // Booklet imposition: 1-based page numbers in print order, 0 = blank filler page.
  // Page count is padded up to a multiple of 4 (one folded sheet = 4 pages).
  function bookletOrder(total) {
    if (total < 1) return [];
    var n = Math.ceil(total / 4) * 4;
    function pg(x) { return x >= 1 && x <= total ? x : 0; }
    var out = [];
    for (var i = 0; i < n / 4; i++) {
      out.push(pg(n - 2 * i), pg(2 * i + 1), pg(2 * i + 2), pg(n - 2 * i - 1));
    }
    return out;
  }

  // Interleave front scans (in order) with back scans (last sheet first, because
  // a flipped stack of backs comes out reversed). Returns [{src,page}] 0-based.
  function interleaveOrder(frontCount, backCount, opts) {
    var reversed = !opts || opts.reversed !== false;
    var out = [], total = Math.max(frontCount, backCount);
    for (var i = 0; i < total; i++) {
      if (i < frontCount) out.push({ src: 0, page: i });
      var bp = reversed ? backCount - 1 - i : i;
      if (bp >= 0 && bp < backCount) out.push({ src: 1, page: bp });
    }
    return out;
  }

  // Parse the "%PDF-1.7" header line out of raw file text.
  function parsePdfVersion(text) {
    var m = String(text == null ? "" : text).slice(0, 1024).match(/%PDF-(\d+)\.(\d+)/);
    return m ? m[1] + "." + m[2] : null;
  }

  function parsePdfHeader(text, tailText) {
    // Version/linearized are read from the HEAD slice only; the encryption
    // dictionary lives in the trailer, so it is read from the TAIL slice.
    // (Callers that pass one combined string keep the old behaviour.)
    var head = String(text == null ? "" : text).slice(0, 2048);
    var tail = tailText != null ? String(tailText) : String(text == null ? "" : text).slice(-65536);
    return {
      version: parsePdfVersion(head),
      linearized: /\/Linearized\s/.test(head),
      hasEncrypt: /\/Encrypt\b/.test(tail)
    };
  }

  function countWords(text) {
    var t = String(text == null ? "" : text);
    var words = t.match(/\S+/g);
    return {
      words: words ? words.length : 0,
      chars: t.length,
      charsNoSpaces: t.replace(/\s/g, "").length,
      lines: t ? t.split(/\r\n|\r|\n/).length : 0
    };
  }

  // Page size facts. Input/output in PDF points (1 pt = 1/72 inch).
  var STANDARD_SIZES = [
    ["A3", 841.89, 1190.55], ["A4", 595.28, 841.89], ["A5", 419.53, 595.28], ["A6", 297.64, 419.53],
    ["Letter", 612, 792], ["Legal", 612, 1008], ["Tabloid", 792, 1224], ["Executive", 522, 756]
  ];
  function standardSizeName(w, h) {
    for (var i = 0; i < STANDARD_SIZES.length; i++) {
      var sw = STANDARD_SIZES[i][1], sh = STANDARD_SIZES[i][2];
      if ((Math.abs(w - sw) <= 2 && Math.abs(h - sh) <= 2) || (Math.abs(w - sh) <= 2 && Math.abs(h - sw) <= 2)) return STANDARD_SIZES[i][0];
    }
    return null;
  }
  function pageSizeInfo(w, h) {
    function r2(x) { return Math.round(x * 100) / 100; }
    return {
      pt: { w: Math.round(w), h: Math.round(h) },
      mm: { w: r2(w * 25.4 / 72), h: r2(h * 25.4 / 72) },
      inches: { w: r2(w / 72), h: r2(h / 72) },
      orientation: w > h ? "landscape" : w < h ? "portrait" : "square",
      match: standardSizeName(w, h)
    };
  }

  // N-up grid: cells in PDF coordinates (origin bottom-left), first cell top-left.
  var NUP_GRIDS = { 2: { cols: 2, rows: 1 }, 4: { cols: 2, rows: 2 }, 6: { cols: 2, rows: 3 }, 9: { cols: 3, rows: 3 } };
  function nUpLayout(perSheet, pageW, pageH, sheetW, sheetH, margin, gap) {
    var grid = NUP_GRIDS[perSheet];
    if (!grid) throw new Error("N-up supports 2, 4, 6 or 9 pages per sheet.");
    margin = margin || 0; gap = gap || 0;
    var cellW = (sheetW - margin * 2 - gap * (grid.cols - 1)) / grid.cols;
    var cellH = (sheetH - margin * 2 - gap * (grid.rows - 1)) / grid.rows;
    var scale = Math.min(cellW / pageW, cellH / pageH);
    var cells = [];
    for (var i = 0; i < perSheet; i++) {
      var col = i % grid.cols, row = Math.floor(i / grid.cols);
      var cx = margin + col * (cellW + gap), cyTop = margin + row * (cellH + gap);
      var dw = pageW * scale, dh = pageH * scale;
      cells.push({
        x: cx + (cellW - dw) / 2,
        y: sheetH - cyTop - cellH + (cellH - dh) / 2,
        w: dw, h: dh, scale: scale, cellX: cx, cellY: sheetH - cyTop - cellH, cellW: cellW, cellH: cellH
      });
    }
    return { cols: grid.cols, rows: grid.rows, scale: scale, cells: cells };
  }

  function batesLabel(prefix, start, padding, offset, suffix) {
    var num = String(start + offset);
    while (num.length < padding) num = "0" + num;
    return String(prefix || "") + num + String(suffix || "");
  }

  function cropBox(w, h, m) {
    var width = w - m.left - m.right, height = h - m.top - m.bottom;
    if (width <= 0 || height <= 0) throw new Error("Those margins leave no page area.");
    return { x: m.left, y: m.bottom, width: width, height: height };
  }

  function fitScale(w, h, targetW, targetH) {
    return Math.min(targetW / w, targetH / h);
  }

  // Scan raw PDF text for declared colour-space names.
  function scanColorSpaces(text) {
    var names = ["DeviceRGB", "DeviceCMYK", "DeviceGray", "ICCBased", "Separation", "DeviceN", "Indexed", "Pattern", "CalRGB", "CalGray", "Lab"];
    var found = {};
    names.forEach(function (n) {
      var re = new RegExp("/" + n + "\\b", "g");
      var m = String(text == null ? "" : text).match(re);
      if (m) found[n] = m.length;
    });
    return found;
  }

  function stripMarkdown(md) {
    return String(md == null ? "" : md)
      .replace(/```[\s\S]*?```/g, function (b) { return b.replace(/```/g, ""); })
      .replace(/^#{1,6}\s+/gm, "")
      .replace(/(\*\*|__)(.*?)\1/g, "$2")
      .replace(/(\*|_)(.*?)\1/g, "$2")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]*)\]\(([^)]*)\)/g, "$1 ($2)")
      .replace(/^\s*[-*+]\s+/gm, "• ")
      .replace(/^\s*>\s?/gm, "");
  }

  // Block splitter for the HTML → PDF tool: headings, paragraphs, list items
  // and tables. Parses with DOMParser so block boundaries (div/section/tr)
  // survive instead of being fused into one paragraph by regex stripping.
  function htmlToBlocks(html) {
    var src = String(html == null ? "" : html);
    if (typeof DOMParser !== "undefined") {
      try {
        var doc = new DOMParser().parseFromString(src, "text/html");
        if (doc && doc.body) {
          var blocks = [];
          var els = doc.body.querySelectorAll("h1, h2, h3, h4, h5, h6, p, li, blockquote, table, div, section, article");
          var consumedDivs = {};
          els.forEach(function (el) {
            if (el.tagName === "TABLE") {
              var rows = [];
              el.querySelectorAll("tr").forEach(function (tr) {
                var row = [];
                tr.querySelectorAll("th, td").forEach(function (td) { row.push((td.textContent || "").replace(/\s+/g, " ").trim()); });
                if (row.length) rows.push(row);
              });
              if (rows.length) blocks.push({ type: "table", rows: rows });
              return;
            }
            if (el.closest("table")) return;
            if ((el.tagName === "DIV" || el.tagName === "SECTION" || el.tagName === "ARTICLE") && el.querySelector("p, h1, h2, h3, h4, h5, h6, li, table")) return; // children carry it
            var text = (el.textContent || "").replace(/\s+/g, " ").trim();
            if (!text) return;
            if (/^H[1-6]$/.test(el.tagName)) blocks.push({ type: "h" + el.tagName.charAt(1), text: text });
            else if (el.tagName === "LI") blocks.push({ type: "li", text: text });
            else blocks.push({ type: "p", text: text });
          });
          if (blocks.length) return blocks;
        }
      } catch (e) { /* fall through to the regex path */ }
    }
    var text = src
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n\n")
      .replace(/<h([1-6])[^>]*>/gi, "\n\n##H$1## ")
      .replace(/<\/h[1-6]>/gi, "\n")
      .replace(/<li[^>]*>/gi, "\n• ")
      .replace(/<\/td>/gi, " | ")
      .replace(/<\/(div|tr|section|article|blockquote)>/gi, "\n\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    var blocks2 = [];
    text.split(/\n{2,}/).forEach(function (chunk) {
      chunk.split("\n").forEach(function (line) {
        line = line.replace(/\s+/g, " ").trim();
        if (!line) return;
        var hm = line.match(/^##H([1-6])##\s*(.*)$/);
        if (hm) blocks2.push({ type: "h" + hm[1], text: hm[2] });
        else if (line.indexOf("• ") === 0) blocks2.push({ type: "li", text: line.slice(2) });
        else blocks2.push({ type: "p", text: line });
      });
    });
    return blocks2;
  }

  // Word-wrap plain text to a max character count (used by the text-layout PDF builders).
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

  // Line-based text comparison summary for the Compare PDFs tool.
  function textDiff(a, b) {
    function normLines(t) { return String(t || "").split("\n").map(function (l) { return l.replace(/\s+/g, " ").trim(); }).filter(Boolean); }
    var la = normLines(a), lb = normLines(b);
    function counts(lines) { var c = {}; lines.forEach(function (l) { c[l] = (c[l] || 0) + 1; }); return c; }
    var cA = counts(la), cB = counts(lb);
    var onlyA = 0, onlyB = 0, linesOnlyA = [], linesOnlyB = [];
    Object.keys(cA).forEach(function (l) { var d = cA[l] - (cB[l] || 0); if (d > 0) { onlyA += d; if (linesOnlyA.length < 10) linesOnlyA.push(l); } });
    Object.keys(cB).forEach(function (l) { var d = cB[l] - (cA[l] || 0); if (d > 0) { onlyB += d; if (linesOnlyB.length < 10) linesOnlyB.push(l); } });
    return { linesA: la.length, linesB: lb.length, onlyInA: onlyA, onlyInB: onlyB, identical: a === b, linesOnlyInA: linesOnlyA, linesOnlyInB: linesOnlyB };
  }

  function pagesToHtml(pages, title) {
    var esc = TK.esc;
    var body = pages.map(function (text, i) {
      var paras = String(text || "").split(/\n{2,}/).map(function (p) {
        return p.trim() ? "<p>" + esc(p.trim()).replace(/\n/g, "<br>") + "</p>" : "";
      }).join("\n");
      return "<section>\n<h2>Page " + (i + 1) + "</h2>\n" + (paras || "<p><em>(no extractable text)</em></p>") + "\n</section>";
    }).join("\n");
    return "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<title>" + esc(title || "PDF text export") + "</title>\n</head>\n<body>\n" + body + "\n</body>\n</html>";
  }

  var L = {
    parsePageOrder: parsePageOrder, parseRange: parseRange, oddEvenIndices: oddEvenIndices,
    duplicatePlan: duplicatePlan, bookletOrder: bookletOrder, interleaveOrder: interleaveOrder,
    parsePdfVersion: parsePdfVersion, parsePdfHeader: parsePdfHeader, countWords: countWords,
    pageSizeInfo: pageSizeInfo, nUpLayout: nUpLayout, batesLabel: batesLabel, cropBox: cropBox,
    fitScale: fitScale, scanColorSpaces: scanColorSpaces, stripMarkdown: stripMarkdown,
    htmlToBlocks: htmlToBlocks, wrapText: wrapText, textDiff: textDiff, pagesToHtml: pagesToHtml
  };

  /* ───────────────────────── shared scaffolding ───────────────────────── */

  function scaffold(root, opts) {
    var s = { files: [] };
    var dz = TK.dropzone({
      accept: opts.accept || ".pdf", multiple: !!opts.multiple,
      label: opts.label || "Drop a PDF here or click to choose",
      onFiles: function (files) { s.files = files; renderList(); if (opts.onFiles) opts.onFiles(files, s); }
    });
    root.appendChild(dz);
    var list = TK.el('<div class="file-list"></div>'); root.appendChild(list);
    var controls = TK.el('<div class="tool-controls"></div>'); root.appendChild(controls);
    var out = TK.el('<div class="tool-out" aria-live="polite"></div>'); root.appendChild(out);
    function renderList() {
      list.innerHTML = s.files.map(function (f, i) {
        return '<div class="file-row"><span>' + (i + 1) + ". " + TK.esc(f.name) + '</span><span class="muted">' + TK.fmtBytes(f.size) + "</span></div>";
      }).join("");
    }
    s.controls = controls; s.out = out;
    s.fail = function (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e && e.message ? e.message : String(e)) + "</p>"; };
    s.note = function (html) { out.innerHTML = html; };
    return s;
  }

  function goBtn(s, label, fn) {
    var b = TK.el('<button type="button" class="btn primary">' + TK.esc(label) + "</button>");
    b.addEventListener("click", async function () {
      b.disabled = true; var old = b.textContent; b.textContent = "Working…";
      try { await fn(); } catch (e) { s.fail(e); }
      b.disabled = false; b.textContent = old;
    });
    s.controls.appendChild(b);
    return b;
  }

  function needFile(s) { if (!s.files.length) throw new Error("Choose a PDF first."); return s.files[0]; }

  async function loadLib(file) {
    var buf = await file.arrayBuffer();
    return PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
  }
  async function loadJs(file) {
    if (!window.pdfjsLib) throw new Error("PDF.js failed to load.");
    var buf = await file.arrayBuffer();
    return pdfjsLib.getDocument({ data: buf }).promise;
  }
  async function pageText(page) {
    var tc = await page.getTextContent();
    var lines = [], cur = null, lastY = null;
    tc.items.forEach(function (it) {
      var y = it.transform ? it.transform[5] : 0;
      if (lastY !== null && Math.abs(y - lastY) > 2) { lines.push(cur); cur = it.str; }
      else cur = (cur == null ? "" : cur + " ") + it.str;
      lastY = y;
    });
    if (cur != null) lines.push(cur);
    return lines.join("\n");
  }
  async function allPageTexts(pdf) {
    var texts = [];
    for (var i = 1; i <= pdf.numPages; i++) texts.push(await pageText(await pdf.getPage(i)));
    return texts;
  }
  async function renderToCanvas(pdf, pageNum, scale) {
    var page = await pdf.getPage(pageNum);
    var vp = page.getViewport({ scale: scale });
    var c = document.createElement("canvas");
    c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
    return { canvas: c, page: page, viewport: vp };
  }
  function savePdf(doc, name) {
    return doc.save().then(function (bytes) {
      TK.download(new Blob([bytes], { type: "application/pdf" }), name);
    });
  }
  function baseName(file, fallback) {
    return (file && file.name ? file.name.replace(/\.pdf$/i, "") : fallback || "document");
  }
  // Position helper for stamps: returns {x,y} for a text of width w on a page.
  function stampXY(pos, size, w, h, margin) {
    margin = margin == null ? 36 : margin;
    var x = pos.indexOf("l") >= 0 ? margin : pos.indexOf("r") >= 0 ? size.width - margin - w : (size.width - w) / 2;
    var y = pos.charAt(0) === "t" ? size.height - margin - (h || 12) : margin;
    return { x: x, y: y };
  }
  var POS_OPTS = '<option value="tl">Top left</option><option value="tc">Top centre</option><option value="tr">Top right</option>' +
    '<option value="bl">Bottom left</option><option value="bc" selected>Bottom centre</option><option value="br">Bottom right</option>';

  /* ───────────────────────── 1. PDF Viewer ───────────────────────── */
  function viewerTool(root, presentation) {
    var holder = { setPdf: null };
    var s = scaffold(root, { label: "Drop a PDF to view it", onFiles: function (files) {
      loadJs(files[0]).then(function (p) { if (holder.setPdf) holder.setPdf(p); }).catch(function (e) { s.fail(e); });
    } });
    var wrap = TK.el('<div class="pdf-viewer"><div class="btn-row">' +
      '<button type="button" class="btn ghost prev">← Prev</button>' +
      '<label class="fld inline"><span>Page</span><input type="number" class="pg-input" min="1" value="1" style="width:4.5em"></label>' +
      '<span class="pg-label">No file loaded</span>' +
      '<button type="button" class="btn ghost next">Next →</button>' +
      '<label class="fld inline"><span>Zoom</span><select class="zoom"><option value="0.75">75%</option><option value="1" selected>100%</option><option value="1.5">150%</option><option value="2">200%</option><option value="fit">Fit width</option><option value="page">Fit page</option></select></label>' +
      '<button type="button" class="btn fs">⛶ Fullscreen</button>' +
      '</div><div class="thumb-strip" style="display:flex;gap:6px;overflow-x:auto;padding:4px 0"></div><div class="viewer-stage" tabindex="0" style="overflow:auto;outline:none"></div></div>');
    s.controls.appendChild(wrap);
    var stage = wrap.querySelector(".viewer-stage"), label = wrap.querySelector(".pg-label"), pgInput = wrap.querySelector(".pg-input"), thumbs = wrap.querySelector(".thumb-strip");
    var pdf = null, cur = 1, rendering = false, thumbsDone = false;
    async function draw() {
      if (!pdf || rendering) return;
      rendering = true;
      try {
        var z = wrap.querySelector(".zoom").value;
        var scale = parseFloat(z) || 1;
        if (z === "fit" || z === "page") {
          var probe = await pdf.getPage(cur);
          var base = probe.getViewport({ scale: 1 });
          var availW = stage.clientWidth > 40 ? stage.clientWidth - 16 : base.width;
          var availH = z === "page" && stage.clientHeight > 40 ? stage.clientHeight - 16 : Infinity;
          scale = Math.min(availW / base.width, availH === Infinity ? Infinity : availH / base.height);
          if (!isFinite(scale) || scale <= 0) scale = 1;
        }
        var r = await renderToCanvas(pdf, cur, scale);
        stage.innerHTML = ""; stage.appendChild(r.canvas);
        label.textContent = "Page " + cur + " of " + pdf.numPages;
        pgInput.value = cur; pgInput.max = pdf.numPages;
      } catch (e) { s.fail(e); }
      rendering = false;
    }
    async function drawThumbs() {
      if (!pdf || thumbsDone) return;
      thumbsDone = true;
      thumbs.innerHTML = "";
      for (var i = 1; i <= pdf.numPages; i++) {
        try {
          var r = await renderToCanvas(pdf, i, 0.15);
          r.canvas.style.cursor = "pointer"; r.canvas.style.border = "1px solid #999";
          r.canvas.title = "Page " + i;
          (function (n, c) { c.addEventListener("click", function () { cur = n; draw(); }); })(i, r.canvas);
          thumbs.appendChild(r.canvas);
        } catch (e) { /* a failed thumbnail is not fatal */ }
      }
    }
    holder.setPdf = function (p) { pdf = p; cur = 1; thumbsDone = false; thumbs.innerHTML = ""; draw(); drawThumbs(); };
    wrap.querySelector(".prev").addEventListener("click", function () { if (pdf && cur > 1) { cur--; draw(); } });
    wrap.querySelector(".next").addEventListener("click", function () { if (pdf && cur < pdf.numPages) { cur++; draw(); } });
    wrap.querySelector(".zoom").addEventListener("change", draw);
    pgInput.addEventListener("change", function () {
      if (!pdf) return;
      var n = Math.max(1, Math.min(pdf.numPages, parseInt(pgInput.value, 10) || 1));
      cur = n; draw();
    });
    stage.addEventListener("keydown", function (e) {
      if (!pdf) return;
      if ((e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") && cur < pdf.numPages) { cur++; draw(); e.preventDefault(); }
      if ((e.key === "ArrowLeft" || e.key === "PageUp") && cur > 1) { cur--; draw(); e.preventDefault(); }
    });
    wrap.querySelector(".fs").addEventListener("click", function () {
      try { if (wrap.requestFullscreen) wrap.requestFullscreen(); } catch (e) { /* fullscreen unsupported */ }
      stage.focus();
    });
    s.out.innerHTML = "<p class='muted'>Tip: click the viewer, then use ← / → arrow keys to turn pages, jump with the page box, or pick a thumbnail. Everything renders on your device.</p>";
    return { s: s };
  }
  TK.register("pdf-viewer", function (root) { viewerTool(root, false); }, null);

  TK.register("pdf-presentation-mode", function (root) {
    var v = viewerTool(root, true);
    v.s.note("<p class='muted'>Presentation mode: open fullscreen, then step through slides with the arrow keys or spacebar. Esc exits fullscreen.</p>");
  }, null);

  /* ───────────────────────── 2. Compress PDF ───────────────────────── */
  TK.register("compress-pdf", function (root) {
    var s = scaffold(root, { label: "Drop a PDF to compress" });
    s.controls.innerHTML = '<label class="fld inline"><span>Mode</span><select class="mode"><option value="render" selected>Re-render pages as images (smaller for scans/photos)</option><option value="lossless">Keep text — lossless re-save only</option></select></label>' +
      '<label class="fld inline"><span>Render DPI</span><select class="dpi"><option value="72">72 — smallest</option><option value="110" selected>110 — balanced</option><option value="150">150 — sharper</option></select></label>' +
      '<label class="fld inline"><span>JPEG quality</span><select class="q"><option value="0.5">50%</option><option value="0.7" selected>70%</option><option value="0.85">85%</option></select></label>';
    goBtn(s, "Compress PDF", async function () {
      var file = needFile(s);
      if (s.controls.querySelector(".mode").value === "lossless") {
        var ldoc = await loadLib(file);
        ldoc.setTitle(""); ldoc.setAuthor(""); ldoc.setSubject(""); ldoc.setKeywords([]); ldoc.setCreator(""); ldoc.setProducer("");
        var lbytes = await ldoc.save({ useObjectStreams: true });
        TK.download(new Blob([lbytes], { type: "application/pdf" }), baseName(file) + "-compressed.pdf");
        var lpct = Math.round((1 - lbytes.length / file.size) * 1000) / 10;
        s.note("<p>✓ Re-saved losslessly (text stays selectable, metadata stripped): " + TK.fmtBytes(file.size) + " → " + TK.fmtBytes(lbytes.length) + (lpct > 0 ? " (−" + lpct + "%)" : " — no smaller; this file was already efficiently stored") + ".</p>");
        return;
      }
      var dpi = parseFloat(s.controls.querySelector(".dpi").value), q = parseFloat(s.controls.querySelector(".q").value);
      var pdf = await loadJs(file);
      var out = await PDFLib.PDFDocument.create();
      for (var i = 1; i <= pdf.numPages; i++) {
        var page = await pdf.getPage(i);
        var base = page.getViewport({ scale: 1 });
        var r = await renderToCanvas(pdf, i, dpi / 72);
        var blob = await TK.canvasToBlob(r.canvas, "image/jpeg", q);
        var img = await out.embedJpg(await blob.arrayBuffer());
        var p = out.addPage([base.width, base.height]);
        p.drawImage(img, { x: 0, y: 0, width: base.width, height: base.height });
      }
      var outBytes = await out.save();
      TK.download(new Blob([outBytes], { type: "application/pdf" }), baseName(file) + "-compressed.pdf");
      var pct = Math.round((1 - outBytes.length / file.size) * 1000) / 10;
      if (outBytes.length >= file.size) {
        s.note("<p>⚠ The re-rendered file is NOT smaller: " + TK.fmtBytes(file.size) + " → " + TK.fmtBytes(outBytes.length) + " (+" + Math.abs(pct) + "%). Text-heavy PDFs often grow when turned into images — keep your original, try the 72-DPI setting, or use the lossless re-save mode.</p>");
      } else {
        s.note("<p>✓ Compressed by re-rendering " + pdf.numPages + " page(s) at " + dpi + " DPI: " + TK.fmtBytes(file.size) + " → " + TK.fmtBytes(outBytes.length) + " (−" + pct + "%). Note: pages become images, so text is no longer selectable.</p>");
      }
    });
  }, { dpiScale: function (dpi) { return dpi / 72; } });

  /* ───────────────────────── 3. Reorder Pages ───────────────────────── */
  TK.register("reorder-pdf-pages", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    s.controls.innerHTML = '<label class="fld inline grow"><span>New order (e.g. 3,1,2)</span><input class="ord" placeholder="3,1,2"></label>';
    goBtn(s, "Reorder & save", async function () {
      var file = needFile(s);
      var doc = await loadLib(file), total = doc.getPageCount();
      var idx = parsePageOrder(s.controls.querySelector(".ord").value, total);
      var missing = [];
      for (var i = 0; i < total; i++) if (idx.indexOf(i) < 0) missing.push(i);
      var finalIdx = idx.concat(missing);
      var out = await PDFLib.PDFDocument.create();
      var pages = await out.copyPages(doc, finalIdx);
      pages.forEach(function (p) { out.addPage(p); });
      await savePdf(out, baseName(file) + "-reordered.pdf");
      s.note("<p>✓ Saved with pages in the order " + finalIdx.map(function (x) { return x + 1; }).join(", ") + (missing.length ? " (pages you did not list were appended at the end)" : "") + ".</p>");
    });
  }, parsePageOrder);

  /* ───────────────────────── 4. Duplicate Pages ───────────────────────── */
  TK.register("duplicate-pdf-pages", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    s.controls.innerHTML = '<label class="fld inline grow"><span>Pages to copy (e.g. 1,3-4)</span><input class="pages" placeholder="1,3-4"></label>' +
      '<label class="fld inline"><span>Copies of each</span><input class="times" type="number" min="2" max="50" value="2" style="width:5em"></label>';
    goBtn(s, "Duplicate & save", async function () {
      var file = needFile(s);
      var doc = await loadLib(file);
      var idx = parseRange(s.controls.querySelector(".pages").value, doc.getPageCount());
      var times = Math.max(1, Math.min(50, parseInt(s.controls.querySelector(".times").value, 10) || 2));
      var chosen = {};
      idx.forEach(function (i) { chosen[i] = 1; });
      var plan = [];
      for (var pi = 0; pi < doc.getPageCount(); pi++) {
        plan.push(pi);
        if (chosen[pi]) for (var extra = 1; extra < times; extra++) plan.push(pi);
      }
      var out = await PDFLib.PDFDocument.create();
      var pages = await out.copyPages(doc, plan);
      pages.forEach(function (p) { out.addPage(p); });
      await savePdf(out, baseName(file) + "-duplicated.pdf");
      s.note("<p>✓ Saved the full " + plan.length + "-page document: each chosen page now appears " + times + " times in a row (original plus " + (times - 1) + " extra cop" + (times === 2 ? "y" : "ies") + "), and every other page is kept.</p>");
    });
  }, duplicatePlan);

  /* ───────────────────────── 5. Page Organizer ───────────────────────── */
  TK.register("pdf-page-organizer", function (root) {
    var s = scaffold(root, {
      label: "Drop one PDF to organise its pages", onFiles: async function (files) {
        try {
          var doc = await loadLib(files[0]);
          order = doc.getPageIndices();
          thumbs = {};
          drawList();
          s.note("<p>Loaded " + order.length + " pages. Move pages up or down, delete the ones you do not need, then export.</p>");
          try {
            var js = await loadJs(files[0]);
            for (var ti = 0; ti < order.length; ti++) {
              var r = await renderToCanvas(js, order[ti] + 1, 0.2);
              thumbs[order[ti]] = r.canvas;
            }
            drawList();
          } catch (e) { /* thumbnails are a bonus; the list still works */ }
        } catch (e) { s.fail(e); }
      }
    });
    var thumbs = {};
    var order = [];
    var listBox = TK.el('<div class="org-list"></div>');
    s.controls.appendChild(listBox);
    function drawList() {
      listBox.innerHTML = "";
      order.forEach(function (pageIdx, pos) {
        var row = TK.el('<div class="file-row"><span class="thumb-slot"></span><span>Position ' + (pos + 1) + " — original page " + (pageIdx + 1) + '</span>' +
          '<span><button type="button" class="btn ghost up">↑</button> <button type="button" class="btn ghost down">↓</button> <button type="button" class="btn ghost del">✕</button></span></div>');
        if (thumbs[pageIdx]) { var tc2 = thumbs[pageIdx].cloneNode(false); tc2.getContext("2d").drawImage(thumbs[pageIdx], 0, 0); row.querySelector(".thumb-slot").appendChild(tc2); }
        row.querySelector(".up").addEventListener("click", function () { if (pos > 0) { var t = order[pos - 1]; order[pos - 1] = order[pos]; order[pos] = t; drawList(); } });
        row.querySelector(".down").addEventListener("click", function () { if (pos < order.length - 1) { var t = order[pos + 1]; order[pos + 1] = order[pos]; order[pos] = t; drawList(); } });
        row.querySelector(".del").addEventListener("click", function () { order.splice(pos, 1); drawList(); });
        listBox.appendChild(row);
      });
    }
    goBtn(s, "Export organised PDF", async function () {
      var file = needFile(s);
      if (!order.length) throw new Error("No pages left to export.");
      var doc = await loadLib(file);
      var out = await PDFLib.PDFDocument.create();
      var pages = await out.copyPages(doc, order.slice());
      pages.forEach(function (p) { out.addPage(p); });
      await savePdf(out, baseName(file) + "-organised.pdf");
      s.note("<p>✓ Saved " + order.length + " pages in your chosen order.</p>");
    });
  }, null);

  /* ───────────────────────── 6. PDF Annotator ───────────────────────── */
  TK.register("pdf-annotator", function (root) {
    var s = scaffold(root, { label: "Drop one PDF to annotate" });
    s.controls.innerHTML = '<div class="btn-row"><button type="button" class="btn ghost prev">← Prev</button><span class="pg">No file</span><button type="button" class="btn ghost next">Next →</button>' +
      '<label class="fld inline"><span>Tool</span><select class="tool"><option value="rect">Rectangle</option><option value="highlight">Highlight</option><option value="note">Text note (click to place)</option></select></label></div>' +
      '<label class="fld inline"><span>Colour</span><input type="color" class="mark-color" value="#E53935"></label>' +
      '<label class="fld"><span>Note text</span><input class="note-text" placeholder="Text for the note tool"></label>' +
      '<div class="stage"></div><div class="btn-row"><button type="button" class="btn ghost undo">Undo last mark</button></div>';
    var stage = s.controls.querySelector(".stage"), pgLabel = s.controls.querySelector(".pg");
    var pdf = null, cur = 1, scale = 1.4, marks = {}; // pageNum -> [{type,x,y,w,h,text}] in PDF points
    var canvas = null, dragStart = null;
    var baseCanvas = null;
    async function draw() {
      if (!pdf) return;
      var r = await renderToCanvas(pdf, cur, scale);
      canvas = r.canvas; canvas.style.maxWidth = "100%";
      baseCanvas = document.createElement("canvas");
      baseCanvas.width = canvas.width; baseCanvas.height = canvas.height;
      baseCanvas.getContext("2d").drawImage(canvas, 0, 0);
      stage.innerHTML = ""; stage.appendChild(canvas);
      pgLabel.textContent = "Page " + cur + " of " + pdf.numPages;
      paintMarks();
    }
    function paintMarks() {
      if (!canvas || !baseCanvas) return;
      var ctx = canvas.getContext("2d");
      ctx.drawImage(baseCanvas, 0, 0); // repaint marks over the cached page bitmap — no PDF.js re-render
      (marks[cur] || []).forEach(function (m) { drawMark(ctx, m); });
    }
    function drawMark(ctx, m) {
      ctx.save();
      if (m.type === "highlight") { ctx.fillStyle = "rgba(255,235,59,0.45)"; ctx.fillRect(m.x * scale, m.y * scale, m.w * scale, m.h * scale); }
      else if (m.type === "rect") { ctx.strokeStyle = m.color || "#e53935"; ctx.lineWidth = 2; ctx.strokeRect(m.x * scale, m.y * scale, m.w * scale, m.h * scale); }
      else if (m.type === "note") { ctx.fillStyle = "#1565c0"; ctx.font = "13px sans-serif"; ctx.fillText("✎ " + m.text, m.x * scale, m.y * scale); }
      ctx.restore();
    }
    function pos(e) {
      var r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (canvas.width / r.width) / scale, y: (e.clientY - r.top) * (canvas.height / r.height) / scale };
    }
    stage.addEventListener("pointerdown", function (e) {
      if (!canvas || e.target !== canvas) return;
      var tool = s.controls.querySelector(".tool").value, p = pos(e);
      if (tool === "note") {
        var text = s.controls.querySelector(".note-text").value.trim();
        if (!text) { TK.toast("Type the note text first"); return; }
        (marks[cur] = marks[cur] || []).push({ type: "note", x: p.x, y: p.y, text: text });
        paintMarks();
      } else dragStart = p;
    });
    stage.addEventListener("pointerup", function (e) {
      if (!canvas || !dragStart) return;
      var tool = s.controls.querySelector(".tool").value, p = pos(e);
      var m = { type: tool, x: Math.min(dragStart.x, p.x), y: Math.min(dragStart.y, p.y), w: Math.abs(p.x - dragStart.x), h: Math.abs(p.y - dragStart.y) };
      dragStart = null;
      if (tool !== "note") m.color = s.controls.querySelector(".mark-color").value;
      if (m.w > 3 && m.h > 3) { (marks[cur] = marks[cur] || []).push(m); paintMarks(); }
    });
    s.controls.querySelector(".prev").addEventListener("click", function () { if (pdf && cur > 1) { cur--; draw(); } });
    s.controls.querySelector(".next").addEventListener("click", function () { if (pdf && cur < pdf.numPages) { cur++; draw(); } });
    s.controls.querySelector(".undo").addEventListener("click", function () { if (marks[cur] && marks[cur].length) { marks[cur].pop(); paintMarks(); } });
    var obs = new MutationObserver(function () {
      if (s.files.length) loadJs(s.files[0]).then(function (p) { pdf = p; cur = 1; marks = {}; draw(); }).catch(function (e) { s.fail(e); });
    });
    obs.observe(root.querySelector(".file-list"), { childList: true });
    goBtn(s, "Export annotated PDF", async function () {
      var file = needFile(s);
      var doc = await loadLib(file);
      var font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
      Object.keys(marks).forEach(function (pn) {
        var page = doc.getPage(+pn - 1), size = page.getSize();
        marks[pn].forEach(function (m) {
          if (m.type === "highlight") page.drawRectangle({ x: m.x, y: size.height - m.y - m.h, width: m.w, height: m.h, color: PDFLib.rgb(1, 0.92, 0.23), opacity: 0.45 });
          else if (m.type === "rect") { var mc = m.color || "#e53935"; var mn = parseInt(mc.slice(1), 16); page.drawRectangle({ x: m.x, y: size.height - m.y - m.h, width: m.w, height: m.h, borderColor: PDFLib.rgb(((mn >> 16) & 255) / 255, ((mn >> 8) & 255) / 255, (mn & 255) / 255), borderWidth: 2 }); }
          else if (m.type === "note") page.drawText(m.text.slice(0, 120), { x: m.x, y: size.height - m.y, size: 11, font: font, color: PDFLib.rgb(0.08, 0.4, 0.75) });
        });
      });
      await savePdf(doc, baseName(file) + "-annotated.pdf");
      s.note("<p>✓ Annotations were drawn onto the pages and flattened into the exported PDF.</p>");
    });
  }, null);

  /* ───────────────────────── 7. Sign PDF ───────────────────────── */
  TK.register("sign-pdf", function (root) {
    var s = scaffold(root, { label: "Drop one PDF to sign" });
    s.controls.innerHTML = '<label class="fld"><span>Your name (typed signature)</span><input class="sig-name" placeholder="e.g. A. Sharma"></label>' +
      '<label class="fld"><span>…or draw your signature</span></label>' +
      '<canvas class="sig-pad" width="360" height="120" style="border:1px solid #999;background:#fff;touch-action:none"></canvas>' +
      '<div class="btn-row"><button type="button" class="btn ghost clear-sig">Clear drawing</button>' +
      '<label class="fld inline"><span>Page</span><input class="sig-page" type="number" min="1" value="1" style="width:5em"></label>' +
      '<label class="fld inline"><span>Position</span><select class="sig-pos">' + POS_OPTS + "</select></label></div>";
    var pad = s.controls.querySelector(".sig-pad"), ctx = pad.getContext("2d"), drawing = false, drew = false;
    ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.strokeStyle = "#1a237e";
    function padPos(e) { var r = pad.getBoundingClientRect(); return { x: (e.clientX - r.left) * (pad.width / r.width), y: (e.clientY - r.top) * (pad.height / r.height) }; }
    pad.addEventListener("pointerdown", function (e) { drawing = true; drew = true; var p = padPos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); });
    pad.addEventListener("pointermove", function (e) { if (!drawing) return; var p = padPos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); });
    pad.addEventListener("pointerup", function () { drawing = false; });
    s.controls.querySelector(".clear-sig").addEventListener("click", function () { ctx.clearRect(0, 0, pad.width, pad.height); drew = false; });
    goBtn(s, "Sign & save", async function () {
      var file = needFile(s);
      var doc = await loadLib(file);
      var pageNum = Math.max(1, Math.min(doc.getPageCount(), parseInt(s.controls.querySelector(".sig-page").value, 10) || 1));
      var page = doc.getPage(pageNum - 1), size = page.getSize();
      var posSel = s.controls.querySelector(".sig-pos").value;
      var name = s.controls.querySelector(".sig-name").value.trim();
      if (drew) {
        var srcCanvas = pad;
        try { // trim the untouched blank pad area so the signature is not shrunk into a corner
          var pctx = pad.getContext("2d");
          var idata = pctx.getImageData(0, 0, pad.width, pad.height), dd = idata.data;
          var minX = pad.width, minY = pad.height, maxX = -1, maxY = -1;
          for (var py = 0; py < pad.height; py++) for (var px = 0; px < pad.width; px++) {
            if (dd[(py * pad.width + px) * 4 + 3] > 0) { if (px < minX) minX = px; if (px > maxX) maxX = px; if (py < minY) minY = py; if (py > maxY) maxY = py; }
          }
          if (maxX > minX && maxY > minY) {
            var padM = 6;
            minX = Math.max(0, minX - padM); minY = Math.max(0, minY - padM);
            maxX = Math.min(pad.width - 1, maxX + padM); maxY = Math.min(pad.height - 1, maxY + padM);
            var trimmed = document.createElement("canvas");
            trimmed.width = maxX - minX + 1; trimmed.height = maxY - minY + 1;
            trimmed.getContext("2d").drawImage(pad, minX, minY, trimmed.width, trimmed.height, 0, 0, trimmed.width, trimmed.height);
            srcCanvas = trimmed;
          }
        } catch (e) { srcCanvas = pad; }
        var blob = await TK.canvasToBlob(srcCanvas, "image/png");
        var img = await doc.embedPng(await blob.arrayBuffer());
        var w = 160, h = w * img.height / img.width;
        var xy = stampXY(posSel, size, w, h);
        page.drawImage(img, { x: xy.x, y: xy.y, width: w, height: h });
      } else if (name) {
        var font = await doc.embedFont(PDFLib.StandardFonts.TimesRomanItalic);
        var w2 = font.widthOfTextAtSize(name, 22);
        var xy2 = stampXY(posSel, size, w2, 22);
        page.drawText(name, { x: xy2.x, y: xy2.y, size: 22, font: font, color: PDFLib.rgb(0.1, 0.13, 0.49) });
      } else throw new Error("Type your name or draw a signature first.");
      await savePdf(doc, baseName(file) + "-signed.pdf");
      s.note("<p>✓ Signature placed on page " + pageNum + ". This is a visual signature image/text, not a cryptographic digital signature.</p>");
    });
  }, null);

  /* ───────────────────────── 8. Remove PDF Metadata ───────────────────────── */
  TK.register("remove-pdf-metadata", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    goBtn(s, "Strip metadata & save", async function () {
      var file = needFile(s);
      var doc = await loadLib(file);
      var before = { title: doc.getTitle() || "", author: doc.getAuthor() || "", creator: doc.getCreator() || "", producer: doc.getProducer() || "" };
      doc.setTitle(""); doc.setAuthor(""); doc.setSubject(""); doc.setKeywords([]);
      doc.setCreator(""); doc.setProducer("");
      try { doc.setCreationDate(new Date(0)); doc.setModificationDate(new Date(0)); } catch (e) { /* older pdf-lib */ }
      try { if (doc.catalog && PDFLib.PDFName) doc.catalog.delete(PDFLib.PDFName.of("Metadata")); } catch (e) { /* no XMP stream */ }
      var cleanBytes = await doc.save();
      var check = await PDFLib.PDFDocument.load(cleanBytes);
      var stillThere = check.getTitle() || check.getAuthor() || "";
      TK.download(new Blob([cleanBytes], { type: "application/pdf" }), baseName(file) + "-clean.pdf");
      s.note("<p>✓ Saved with title, author, subject, keywords, creator and producer cleared, creation/modification dates reset, and any XMP metadata stream removed." +
        (before.title || before.author ? " Removed title “" + TK.esc(before.title) + "” / author “" + TK.esc(before.author) + "”." : "") +
        (stillThere ? " ⚠ Verification still sees metadata — please report this file." : " Verified: the saved file's title and author are empty.") + "</p>");
    });
  }, null);

  /* ───────────────────────── 9. PDF Size Analyzer ───────────────────────── */
  TK.register("pdf-size-analyzer", function (root) {
    var s = scaffold(root, {
      label: "Drop one PDF to analyse its size", onFiles: async function (files) {
        try {
          var file = files[0];
          var doc = await loadLib(file);
          var total = doc.getPageCount();
          var rows = [];
          for (var i = 0; i < total; i++) {
            var single = await PDFLib.PDFDocument.create();
            var copied = await single.copyPages(doc, [i]);
            single.addPage(copied[0]);
            var bytes = await single.save();
            rows.push({ page: i + 1, bytes: bytes.length });
          }
          var images = 0, fonts = 0;
          try {
            var PN = PDFLib.PDFName;
            doc.context.enumerateIndirectObjects().forEach(function (pair) {
              var obj = pair[1];
              var dict = obj && (obj.dict || (typeof obj.get === "function" ? obj : null));
              if (!dict || typeof dict.get !== "function") return;
              function nameOf(key) { try { var v = dict.get(PN.of(key)); return v && v.toString ? v.toString() : ""; } catch (e) { return ""; } }
              if (nameOf("Subtype") === "/Image") images++;
              var sub = nameOf("Subtype");
              if (nameOf("Type") === "/Font" || /\/(Type1|TrueType|Type0|CIDFontType0|CIDFontType2)$/.test(sub)) fonts++;
            });
          } catch (e) { /* internals differ across PDF-lib builds */ }
          var html = '<div class="stat-grid"><div class="stat"><strong>' + TK.fmtBytes(file.size) + '</strong><span>Total file size</span></div>' +
            '<div class="stat"><strong>' + total + '</strong><span>Pages</span></div>' +
            '<div class="stat"><strong>' + images + '</strong><span>Embedded image objects found</span></div>' +
            '<div class="stat"><strong>' + fonts + '</strong><span>Font objects found</span></div></div>' +
            '<p class="muted">Per-page figures are estimates: each page saved on its own. Shared resources (the ' + fonts + ' font object(s) and ' + images + ' image object(s) counted above) are shared overhead — they are counted once in the real file but appear in every single-page estimate, so the estimates add up to more than the file.</p>' +
            rows.map(function (r) { return '<div class="file-row"><span>Page ' + r.page + '</span><span class="muted">≈ ' + TK.fmtBytes(r.bytes) + "</span></div>"; }).join("");
          s.note(html);
        } catch (e) { s.fail(e); }
      }
    });
  }, null);

  /* ───────────────────────── 10. Add Watermark ───────────────────────── */
  TK.register("add-pdf-watermark", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    s.controls.innerHTML = '<label class="fld inline grow"><span>Watermark text</span><input class="wm" value="CONFIDENTIAL"></label>' +
      '<label class="fld inline"><span>Opacity</span><input class="op" type="range" min="5" max="80" value="25"></label>' +
      '<label class="fld inline"><span>Angle</span><select class="ang"><option value="0">Horizontal</option><option value="45" selected>Diagonal 45°</option></select></label>' +
      '<label class="fld inline"><span>Size</span><input class="sz" type="number" min="10" max="120" value="42" style="width:5em"></label>' +
      '<label class="fld inline"><span><input type="checkbox" class="tile"> Tile across page (3 × 3 grid)</span></label>';
    goBtn(s, "Add watermark & save", async function () {
      var file = needFile(s);
      var doc = await loadLib(file);
      var text = s.controls.querySelector(".wm").value || "CONFIDENTIAL";
      var opacity = parseInt(s.controls.querySelector(".op").value, 10) / 100;
      var angle = parseInt(s.controls.querySelector(".ang").value, 10);
      var size = parseInt(s.controls.querySelector(".sz").value, 10) || 42;
      var font = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
      var tile = s.controls.querySelector(".tile").checked;
      var rad = angle * Math.PI / 180;
      doc.getPages().forEach(function (p) {
        var ps = p.getSize();
        var w = font.widthOfTextAtSize(text, size);
        // pdf-lib rotates around the draw origin: offset x/y so the text's
        // centre lands exactly on the target centre at any angle.
        function stamp(cx, cy) {
          var ox = cx - (w * Math.cos(rad)) / 2 + (size * 0.35 * Math.sin(rad)) / 2;
          var oy = cy - (w * Math.sin(rad)) / 2 - (size * 0.35 * Math.cos(rad)) / 2;
          p.drawText(text, {
            x: ox, y: oy, size: size, font: font,
            color: PDFLib.rgb(0.55, 0.55, 0.55), opacity: opacity,
            rotate: PDFLib.degrees(angle)
          });
        }
        if (tile) {
          for (var gx = 1; gx <= 3; gx++) for (var gy = 1; gy <= 3; gy++) stamp(ps.width * gx / 4, ps.height * gy / 4);
        } else stamp(ps.width / 2, ps.height / 2);
      });
      await savePdf(doc, baseName(file) + "-watermarked.pdf");
      s.note("<p>✓ Watermark stamped on all " + doc.getPageCount() + " pages.</p>");
    });
  }, null);

  /* ───────────────────────── 11. Extract PDF Images ───────────────────────── */
  TK.register("extract-pdf-images", function (root) {
    var s = scaffold(root, { label: "Drop one PDF — embedded images come out in a ZIP" });
    goBtn(s, "Extract embedded images", async function () {
      var file = needFile(s);
      var pdf = await loadJs(file);
      var zip = new JSZip();
      var count = 0, skipped = 0, seenGlobal = {};
      var OPS = window.pdfjsLib.OPS || {};
      for (var pn = 1; pn <= pdf.numPages; pn++) {
        var page = await pdf.getPage(pn);
        var ops = await page.getOperatorList();
        var seen = {};
        for (var i = 0; i < ops.fnArray.length; i++) {
          var fn = ops.fnArray[i];
          if (fn !== OPS.paintImageXObject && fn !== OPS.paintJpegXObject && fn !== OPS.paintInlineImageXObject) continue;
          var name = ops.argsArray[i][0];
          if (seen[name]) continue; seen[name] = true;
          if (seenGlobal[name]) continue;
          var img = null;
          try { img = await new Promise(function (res) { page.objs.get(name, res); }); } catch (e) { img = null; }
          if (!img) { skipped++; continue; }
          var gkey = name + ":" + (img.width || 0) + "x" + (img.height || 0);
          if (seenGlobal[gkey]) continue; seenGlobal[gkey] = true;
          var c = document.createElement("canvas");
          try {
            if (img.bitmap) { c.width = img.width; c.height = img.height; c.getContext("2d").drawImage(img.bitmap, 0, 0); }
            else if (img.data && img.width && img.height) {
              c.width = img.width; c.height = img.height;
              var ctx = c.getContext("2d"), id = ctx.createImageData(img.width, img.height);
              var comps = img.data.length / (img.width * img.height);
              for (var px = 0; px < img.width * img.height; px++) {
                if (comps >= 3) { id.data[px * 4] = img.data[px * comps]; id.data[px * 4 + 1] = img.data[px * comps + 1]; id.data[px * 4 + 2] = img.data[px * comps + 2]; }
                else { id.data[px * 4] = id.data[px * 4 + 1] = id.data[px * 4 + 2] = img.data[px * comps]; }
                id.data[px * 4 + 3] = comps === 4 ? img.data[px * comps + 3] : 255;
              }
              ctx.putImageData(id, 0, 0);
            } else { skipped++; continue; }
          } catch (e) { skipped++; continue; }
          var blob = await TK.canvasToBlob(c, "image/png");
          if (blob) { count++; zip.file("page" + pn + "-image" + count + ".png", blob); }
        }
      }
      if (!count) { s.note("<p>No embedded raster images could be decoded — this PDF may be text/vector only, or its images use a colour space the browser cannot decode" + (skipped ? " (" + skipped + " image(s) were skipped as undecodable)" : "") + ".</p>"); return; }
      TK.download(await zip.generateAsync({ type: "blob" }), baseName(file) + "-images.zip");
      s.note("<p>✓ Extracted " + count + " embedded image(s), decoded and saved as PNG at their stored resolution (not page screenshots; the original encoded bytes are not preserved)." + (skipped ? " " + skipped + " image(s) could not be decoded (e.g. CMYK or 16-bit) and were skipped." : "") + "</p>");
    });
  }, null);

  /* ───────────────────────── 12. PDF Screenshot ───────────────────────── */
  TK.register("pdf-screenshot", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    s.controls.innerHTML = '<label class="fld inline"><span>Page</span><input class="pg" type="number" min="1" value="1" style="width:5em"></label>' +
      '<label class="fld inline"><span>Resolution</span><select class="dpi"><option value="150">150 DPI</option><option value="300" selected>300 DPI</option></select></label>';
    goBtn(s, "Capture page as PNG", async function () {
      var file = needFile(s);
      var pdf = await loadJs(file);
      var askedPn = parseInt(s.controls.querySelector(".pg").value, 10) || 1;
      var pn = Math.max(1, Math.min(pdf.numPages, askedPn));
      var dpi = parseInt(s.controls.querySelector(".dpi").value, 10);
      var r = await renderToCanvas(pdf, pn, dpi / 72);
      var blob = await TK.canvasToBlob(r.canvas, "image/png");
      TK.download(blob, baseName(file) + "-page" + pn + ".png");
      s.note("<p>✓ Saved page " + pn + " as a " + r.canvas.width + "×" + r.canvas.height + " PNG." + (askedPn !== pn ? " (You asked for page " + askedPn + ", but this PDF has " + pdf.numPages + " page(s), so page " + pn + " was used.)" : "") + "</p>");
    });
  }, null);

  /* ───────────────────────── 13. Compare PDFs ───────────────────────── */
  TK.register("compare-pdfs", function (root) {
    var s = scaffold(root, { accept: ".pdf", multiple: true, label: "Drop exactly two PDFs to compare" });
    goBtn(s, "Compare PDFs", async function () {
      if (s.files.length < 2) throw new Error("Choose two PDFs.");
      var a = await loadJs(s.files[0]), b = await loadJs(s.files[1]);
      var textsA = await allPageTexts(a), textsB = await allPageTexts(b);
      var rows = [], firstDiff = -1;
      var n = Math.max(a.numPages, b.numPages);
      for (var i = 0; i < n; i++) {
        var ta = textsA[i] || "", tb = textsB[i] || "";
        var same = ta === tb;
        if (!same && firstDiff < 0) firstDiff = i + 1;
        rows.push('<div class="file-row"><span>Page ' + (i + 1) + '</span><span class="muted">' +
          (textsA[i] == null ? "only in second file" : textsB[i] == null ? "only in first file" : same ? "text identical" : "text differs") + "</span></div>");
      }
      var d = textDiff(textsA.join("\n"), textsB.join("\n"));
      var diffHtml = "";
      if (d.linesOnlyInA.length || d.linesOnlyInB.length) {
        diffHtml = '<div class="btn-row" style="align-items:flex-start"><div style="flex:1;min-width:200px"><strong>Lines only in ' + TK.esc(s.files[0].name) + '</strong><pre style="white-space:pre-wrap">' + TK.esc(d.linesOnlyInA.join("\n")) + '</pre></div>' +
          '<div style="flex:1;min-width:200px"><strong>Lines only in ' + TK.esc(s.files[1].name) + '</strong><pre style="white-space:pre-wrap">' + TK.esc(d.linesOnlyInB.join("\n")) + "</pre></div></div>";
      }
      s.note('<div class="stat-grid"><div class="stat"><strong>' + a.numPages + '</strong><span>Pages — ' + TK.esc(s.files[0].name) + '</span></div>' +
        '<div class="stat"><strong>' + b.numPages + '</strong><span>Pages — ' + TK.esc(s.files[1].name) + '</span></div>' +
        '<div class="stat"><strong>' + countWords(textsA.join(" ")).words + '</strong><span>Words in first</span></div>' +
        '<div class="stat"><strong>' + countWords(textsB.join(" ")).words + '</strong><span>Words in second</span></div>' +
        '<div class="stat"><strong>' + (firstDiff < 0 ? "—" : firstDiff) + '</strong><span>First page whose text differs</span></div>' +
        '<div class="stat"><strong>' + d.onlyInA + " / " + d.onlyInB + '</strong><span>Lines only in first / second</span></div></div>' + diffHtml + rows.join(""));
    });
  }, textDiff);

  /* ───────────────────────── 14. Redact PDF (secure, image-based) ───────────────────────── */
  TK.register("redact-pdf", function (root) {
    var s = scaffold(root, { label: "Drop one PDF to redact" });
    s.controls.innerHTML = '<div class="btn-row"><button type="button" class="btn ghost prev">← Prev</button><span class="pg">No file</span><button type="button" class="btn ghost next">Next →</button>' +
      '<button type="button" class="btn ghost undo">Undo last box</button></div><div class="stage"></div>' +
      '<p class="muted">Drag on the page to draw black boxes over anything sensitive. On export, redacted pages are rebuilt from a rendered image with the boxes burned in — the original text underneath is gone, not just covered.</p>';
    var stage = s.controls.querySelector(".stage"), pgLabel = s.controls.querySelector(".pg");
    var pdf = null, cur = 1, scale = 1.4, boxes = {}, canvas = null, dragStart = null;
    async function draw() {
      if (!pdf) return;
      var r = await renderToCanvas(pdf, cur, scale);
      canvas = r.canvas; canvas.style.maxWidth = "100%";
      stage.innerHTML = ""; stage.appendChild(canvas);
      pgLabel.textContent = "Page " + cur + " of " + pdf.numPages;
      var ctx = canvas.getContext("2d");
      (boxes[cur] || []).forEach(function (b) { ctx.fillStyle = "#000"; ctx.fillRect(b.x * scale, b.y * scale, b.w * scale, b.h * scale); });
    }
    function pos(e) { var r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * (canvas.width / r.width) / scale, y: (e.clientY - r.top) * (canvas.height / r.height) / scale }; }
    stage.addEventListener("pointerdown", function (e) { if (canvas && e.target === canvas) dragStart = pos(e); });
    stage.addEventListener("pointerup", function (e) {
      if (!canvas || !dragStart) return;
      var p = pos(e);
      var b = { x: Math.min(dragStart.x, p.x), y: Math.min(dragStart.y, p.y), w: Math.abs(p.x - dragStart.x), h: Math.abs(p.y - dragStart.y) };
      dragStart = null;
      if (b.w > 3 && b.h > 3) { (boxes[cur] = boxes[cur] || []).push(b); draw(); }
    });
    s.controls.querySelector(".prev").addEventListener("click", function () { if (pdf && cur > 1) { cur--; draw(); } });
    s.controls.querySelector(".next").addEventListener("click", function () { if (pdf && cur < pdf.numPages) { cur++; draw(); } });
    s.controls.querySelector(".undo").addEventListener("click", function () { if (boxes[cur] && boxes[cur].length) { boxes[cur].pop(); draw(); } });
    var obs = new MutationObserver(function () {
      if (s.files.length) loadJs(s.files[0]).then(function (p) { pdf = p; cur = 1; boxes = {}; draw(); }).catch(function (e) { s.fail(e); });
    });
    obs.observe(root.querySelector(".file-list"), { childList: true });
    goBtn(s, "Export redacted PDF", async function () {
      var file = needFile(s);
      if (!Object.keys(boxes).length) throw new Error("Draw at least one redaction box first.");
      var src = await loadLib(file);
      var js = pdf || await loadJs(file);
      var out = await PDFLib.PDFDocument.create();
      var copied = await out.copyPages(src, src.getPageIndices());
      for (var i = 1; i <= src.getPageCount(); i++) {
        if (boxes[i] && boxes[i].length) {
          var r = await renderToCanvas(js, i, 2);
          var ctx = r.canvas.getContext("2d");
          ctx.fillStyle = "#000";
          boxes[i].forEach(function (b) { ctx.fillRect(b.x * 2, b.y * 2, b.w * 2, b.h * 2); });
          var blob = await TK.canvasToBlob(r.canvas, "image/jpeg", 0.92);
          var img = await out.embedJpg(await blob.arrayBuffer());
          var size = src.getPage(i - 1).getSize();
          var p = out.addPage([size.width, size.height]);
          p.drawImage(img, { x: 0, y: 0, width: size.width, height: size.height });
        } else out.addPage(copied[i - 1]);
      }
      await savePdf(out, baseName(file) + "-redacted.pdf");
      s.note("<p>✓ Exported. Redacted pages are image-only, so the hidden text cannot be recovered from the file. Pages without boxes were copied unchanged (their text is still selectable).</p>");
    });
  }, null);

  /* ───────────────────────── 15. PDF Header & Footer ───────────────────────── */
  TK.register("pdf-header-footer", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    s.controls.innerHTML = '<label class="fld inline grow"><span>Header — left</span><input class="hd-l" placeholder="e.g. Acme Ltd"></label>' +
      '<label class="fld inline grow"><span>Header — centre</span><input class="hd-c" placeholder="e.g. Confidential"></label>' +
      '<label class="fld inline grow"><span>Header — right</span><input class="hd-r" placeholder="e.g. 2026"></label>' +
      '<label class="fld inline grow"><span>Footer — left</span><input class="ft-l" placeholder="e.g. www.example.com"></label>' +
      '<label class="fld inline grow"><span>Footer — centre</span><input class="ft-c"></label>' +
      '<label class="fld inline grow"><span>Footer — right</span><input class="ft-r"></label>' +
      '<label class="fld inline"><span><input type="checkbox" class="pn" checked> Page numbers in footer right (if empty)</span></label>' +
      '<label class="fld inline"><span><input type="checkbox" class="skip1"> Skip the first page (title page)</span></label>' +
      '<label class="fld inline"><span><input type="checkbox" class="today"> Put today\'s date in any empty right slot</span></label>';
    goBtn(s, "Add header & footer", async function () {
      var file = needFile(s);
      var doc = await loadLib(file);
      var font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
      function val(cls) { return s.controls.querySelector(cls).value; }
      var hd = { l: val(".hd-l"), c: val(".hd-c"), r: val(".hd-r") };
      var ft = { l: val(".ft-l"), c: val(".ft-c"), r: val(".ft-r") };
      var withNums = s.controls.querySelector(".pn").checked, skip1 = s.controls.querySelector(".skip1").checked;
      var todayTxt = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      if (s.controls.querySelector(".today").checked) { if (!hd.r) hd.r = todayTxt; if (!ft.r) ft.r = todayTxt; }
      var total = doc.getPageCount();
      doc.getPages().forEach(function (p, i) {
        if (skip1 && i === 0) return;
        var size = p.getSize(), col = PDFLib.rgb(0.4, 0.4, 0.4);
        function slot(text, align, yPos) {
          if (!text) return;
          var w = font.widthOfTextAtSize(text, 9);
          var x = align === "l" ? 36 : align === "r" ? size.width - 36 - w : (size.width - w) / 2;
          p.drawText(text, { x: x, y: yPos, size: 9, font: font, color: col });
        }
        [["l", hd.l], ["c", hd.c], ["r", hd.r]].forEach(function (pair) { slot(pair[1], pair[0], size.height - 26); });
        var footR = ft.r || (withNums ? "Page " + (i + 1) + " of " + total : "");
        [["l", ft.l], ["c", ft.c], ["r", footR]].forEach(function (pair) { slot(pair[1], pair[0], 20); });
      });
      await savePdf(doc, baseName(file) + "-header-footer.pdf");
      s.note("<p>✓ Header/footer stamped on " + (skip1 ? total - 1 : total) + " pages" + (skip1 ? " (first page skipped)" : "") + ".</p>");
    });
  }, null);

  /* ───────────────────────── 16. Add Date to PDF ───────────────────────── */
  TK.register("add-date-to-pdf", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    var today = new Date();
    var iso = today.getFullYear() + "-" + ("0" + (today.getMonth() + 1)).slice(-2) + "-" + ("0" + today.getDate()).slice(-2);
    s.controls.innerHTML = '<label class="fld inline"><span>Date</span><input class="dt" type="date" value="' + iso + '"></label>' +
      '<label class="fld inline"><span>Position</span><select class="pos">' + POS_OPTS + '</select></label>' +
      '<label class="fld inline"><span>Pages</span><select class="scope"><option value="all">All pages</option><option value="first">First page only</option></select></label>';
    goBtn(s, "Stamp date & save", async function () {
      var file = needFile(s);
      var doc = await loadLib(file);
      var font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
      var raw = s.controls.querySelector(".dt").value;
      if (!raw) throw new Error("Pick a date.");
      var parts = raw.split("-");
      var label = new Date(+parts[0], +parts[1] - 1, +parts[2]).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      var posSel = s.controls.querySelector(".pos").value;
      var scope = s.controls.querySelector(".scope").value;
      doc.getPages().forEach(function (p, i) {
        if (scope === "first" && i > 0) return;
        var size = p.getSize(), w = font.widthOfTextAtSize(label, 11);
        var xy = stampXY(posSel, size, w, 11);
        p.drawText(label, { x: xy.x, y: xy.y, size: 11, font: font, color: PDFLib.rgb(0.25, 0.25, 0.25) });
      });
      await savePdf(doc, baseName(file) + "-dated.pdf");
      s.note("<p>✓ Stamped “" + TK.esc(label) + "” on the PDF.</p>");
    });
  }, null);

  /* ───────────────────────── 17. Bates Numbering ───────────────────────── */
  TK.register("bates-numbering", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    s.controls.innerHTML = '<label class="fld inline"><span>Prefix</span><input class="pre" value="CASE-" style="width:8em"></label>' +
      '<label class="fld inline"><span>Start number</span><input class="start" type="number" value="1" style="width:6em"></label>' +
      '<label class="fld inline"><span>Digits (zero-padded)</span><input class="pad" type="number" min="1" max="12" value="6" style="width:5em"></label>' +
      '<label class="fld inline"><span>Suffix (optional)</span><input class="suf" style="width:6em"></label>' +
      '<label class="fld inline"><span>Position</span><select class="pos">' + POS_OPTS + "</select></label>";
    goBtn(s, "Apply Bates numbers", async function () {
      var file = needFile(s);
      var doc = await loadLib(file);
      var font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
      var pre = s.controls.querySelector(".pre").value, suf = s.controls.querySelector(".suf").value, start = parseInt(s.controls.querySelector(".start").value, 10) || 0;
      var pad = Math.max(1, Math.min(12, parseInt(s.controls.querySelector(".pad").value, 10) || 6));
      var posSel = s.controls.querySelector(".pos").value;
      doc.getPages().forEach(function (p, i) {
        var label = batesLabel(pre, start, pad, i, suf);
        var size = p.getSize(), w = font.widthOfTextAtSize(label, 10);
        var xy = stampXY(posSel, size, w, 10);
        p.drawText(label, { x: xy.x, y: xy.y, size: 10, font: font, color: PDFLib.rgb(0.2, 0.2, 0.2) });
      });
      await savePdf(doc, baseName(file) + "-bates.pdf");
      s.note("<p>✓ Numbered " + doc.getPageCount() + " pages from " + TK.esc(batesLabel(pre, start, pad, 0, suf)) + " to " + TK.esc(batesLabel(pre, start, pad, doc.getPageCount() - 1, suf)) + ".</p>");
    });
  }, batesLabel);

  /* ───────────────────────── 18. Flatten PDF Form ───────────────────────── */
  TK.register("flatten-pdf-form", function (root) {
    var s = scaffold(root, { label: "Drop a filled PDF form" });
    goBtn(s, "Flatten form & save", async function () {
      var file = needFile(s);
      var doc = await loadLib(file);
      var form = doc.getForm();
      var fields = form.getFields();
      if (!fields.length) { s.note("<p>This PDF has no form fields, so there is nothing to flatten. The file was not changed.</p>"); return; }
      var anyValue = fields.some(function (f) {
        try {
          if (PDFLib.PDFTextField && f instanceof PDFLib.PDFTextField) return !!f.getText();
          if (PDFLib.PDFCheckBox && f instanceof PDFLib.PDFCheckBox) return f.isChecked();
          if (PDFLib.PDFDropdown && f instanceof PDFLib.PDFDropdown) return (f.getSelected() || []).length > 0;
          if (PDFLib.PDFRadioGroup && f instanceof PDFLib.PDFRadioGroup) return !!f.getSelected();
        } catch (e) { /* unreadable */ }
        return true;
      });
      form.flatten();
      await savePdf(doc, baseName(file) + "-flattened.pdf");
      s.note("<p>✓ Flattened " + fields.length + " field(s) (" + fields.map(function (f) { return TK.esc(f.getName()); }).join(", ") + "). Field values are now fixed page content and can no longer be edited as a form.</p>" +
        (anyValue ? "" : "<p>⚠ Note: every field was empty, so the flattened file shows blank fields — flattening an unfilled form is usually pointless.</p>"));
    });
  }, null);

  /* ───────────────────────── 19. PDF Structure Inspector ───────────────────────── */
  TK.register("pdf-structure-inspector", function (root) {
    var s = scaffold(root, {
      label: "Drop one PDF to inspect its structure", onFiles: async function (files) {
        try {
          var file = files[0];
          var buf = await file.arrayBuffer();
          var text = new TextDecoder("latin1").decode(buf.slice(0, Math.min(buf.byteLength, 1 << 20)));
          var tail = new TextDecoder("latin1").decode(buf.slice(Math.max(0, buf.byteLength - 65536)));
          var head = parsePdfHeader(text, tail);
          var doc = await PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
          var objects = 0;
          try { objects = doc.context.enumerateIndirectObjects().length; } catch (e) { objects = 0; }
          var p0 = doc.getPage(0).getSize();
          var structFacts = { form: 0, outlines: "No", embedded: "No", js: "No", tagged: "No" };
          try { structFacts.form = doc.getForm().getFields().length; } catch (e) { /* no form */ }
          try {
            var cat = doc.catalog, PN2 = PDFLib.PDFName;
            function catHas(key) { try { return !!cat.get(PN2.of(key)); } catch (e) { return false; } }
            if (catHas("Outlines")) structFacts.outlines = "Yes";
            if (catHas("Metadata")) structFacts.tagged = "Has an XMP metadata stream";
            var namesDict = catHas("Names") ? cat.get(PN2.of("Names")) : null;
            if (namesDict && namesDict.dict) {
              if (namesDict.dict.get(PN2.of("EmbeddedFiles"))) structFacts.embedded = "Yes";
              if (namesDict.dict.get(PN2.of("JavaScript"))) structFacts.js = "Yes";
            }
            if (catHas("OpenAction")) structFacts.js = structFacts.js === "Yes" ? "Yes" : "Open action present";
          } catch (e) { /* catalog probing is best-effort */ }
          var rows = [
            ["PDF version (header)", head.version || "not found"], ["Linearized (fast web view)", head.linearized ? "Yes" : "No"],
            ["Encryption dictionary present", head.hasEncrypt ? "Yes" : "No"],
            ["Pages", doc.getPageCount()], ["Indirect objects", objects || "n/a"],
            ["Form fields", structFacts.form], ["Bookmarks / outline", structFacts.outlines],
            ["Embedded files", structFacts.embedded], ["JavaScript / open action", structFacts.js],
            ["XMP metadata", structFacts.tagged],
            ["Title", doc.getTitle() || "—"], ["Author", doc.getAuthor() || "—"],
            ["Creator", doc.getCreator() || "—"], ["Producer", doc.getProducer() || "—"],
            ["First page size (pt)", Math.round(p0.width) + " × " + Math.round(p0.height)],
            ["File size", TK.fmtBytes(file.size)]
          ];
          s.note('<div class="stat-grid">' + rows.map(function (r) {
            return '<div class="stat"><strong>' + TK.esc(String(r[1])) + "</strong><span>" + TK.esc(r[0]) + "</span></div>";
          }).join("") + "</div><p class='muted'>Object counts come from PDF-lib's parsed object store after load; a re-saved file may differ.</p>");
        } catch (e) { s.fail(e); }
      }
    });
  }, parsePdfHeader);

  /* ───────────────────────── 20. PDF Page Counter ───────────────────────── */
  TK.register("pdf-page-counter", function (root) {
    var s = scaffold(root, {
      accept: ".pdf", multiple: true, label: "Drop one or more PDFs to count pages", onFiles: async function (files) {
        try {
          var rows = [], totalPages = 0;
          for (var i = 0; i < files.length; i++) {
            try {
              var doc = await loadLib(files[i]);
              var n = doc.getPageCount(); totalPages += n;
              rows.push('<div class="file-row"><span>' + TK.esc(files[i].name) + '</span><span class="muted">' + n + " pages · " + TK.fmtBytes(files[i].size) + "</span></div>");
            } catch (e) {
              rows.push('<div class="file-row"><span>' + TK.esc(files[i].name) + '</span><span class="muted">could not be read</span></div>');
            }
          }
          s.note('<div class="stat-grid"><div class="stat"><strong>' + totalPages + '</strong><span>Total pages</span></div><div class="stat"><strong>' + files.length + '</strong><span>Files counted</span></div></div>' + rows.join(""));
        } catch (e) { s.fail(e); }
      }
    });
  }, null);

  /* ───────────────────────── 21. PDF Page Size & Orientation ───────────────────────── */
  TK.register("pdf-page-size-orientation", function (root) {
    var s = scaffold(root, {
      label: "Drop one PDF", onFiles: async function (files) {
        try {
          var doc = await loadLib(files[0]);
          var rows = doc.getPages().map(function (p, i) {
            var size = p.getSize();
            var rot = 0;
            try { rot = p.getRotation().angle || 0; } catch (e) { /* no rotation */ }
            var effW = rot % 180 === 0 ? size.width : size.height, effH = rot % 180 === 0 ? size.height : size.width;
            var info = pageSizeInfo(effW, effH);
            return '<div class="file-row"><span>Page ' + (i + 1) + '</span><span class="muted">' +
              info.pt.w + " × " + info.pt.h + " pt · " + info.mm.w + " × " + info.mm.h + " mm · " +
              info.inches.w + " × " + info.inches.h + " in · " + info.orientation +
              (info.match ? " · matches " + info.match : " · no standard size match") +
              (rot ? " · rotated " + rot + "°" : "") + "</span></div>";
          });
          s.note(rows.join(""));
        } catch (e) { s.fail(e); }
      }
    });
  }, pageSizeInfo);

  /* ───────────────────────── 22. PDF Version Checker ───────────────────────── */
  TK.register("pdf-version-checker", function (root) {
    var s = scaffold(root, {
      label: "Drop one PDF", onFiles: async function (files) {
        try {
          var buf = await files[0].arrayBuffer();
          var headText = new TextDecoder("latin1").decode(buf.slice(0, 1024));
          var version = parsePdfVersion(headText);
          var loads = true, pages = 0;
          try { var doc = await PDFLib.PDFDocument.load(buf, { ignoreEncryption: true }); pages = doc.getPageCount(); }
          catch (e) { loads = false; }
          s.note('<div class="stat-grid"><div class="stat"><strong>' + (version ? "PDF " + version : "Unknown") + '</strong><span>Header version</span></div>' +
            '<div class="stat"><strong>' + (loads ? "Yes" : "No") + '</strong><span>Parses with PDF-lib</span></div>' +
            '<div class="stat"><strong>' + pages + '</strong><span>Pages</span></div></div>' +
            '<p class="muted">The version comes from the %PDF-x.y header at the start of the file — the version the file declares, which is what most readers honour.</p>');
        } catch (e) { s.fail(e); }
      }
    });
  }, parsePdfVersion);

  /* ───────────────────────── 23. PDF Font Inspector ───────────────────────── */
  TK.register("pdf-font-inspector", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    goBtn(s, "Inspect fonts", async function () {
      var file = needFile(s);
      var doc = await loadLib(file);
      var PN = PDFLib.PDFName;
      var fonts = {}; // baseFont -> {subtype, embedded, pages:Set}
      function describe(dict, pageNo) {
        try {
          function val(d, key) { try { var v = d.get(PN.of(key)); return v; } catch (e) { return null; } }
          function nameStr(v) { return v && v.toString ? v.toString().replace(/^\//, "") : ""; }
          var base = nameStr(val(dict, "BaseFont")) || "(unnamed)";
          base = base.replace(/^[A-Z]{6}\+/, "");
          var subtype = nameStr(val(dict, "Subtype"));
          var embedded = false;
          var desc = val(dict, "FontDescriptor");
          if (desc && desc.dict) {
            embedded = !!(val(desc.dict, "FontFile") || val(desc.dict, "FontFile2") || val(desc.dict, "FontFile3"));
          }
          // Type0 fonts carry the real descriptor on their descendant font.
          var descendants = val(dict, "DescendantFonts");
          if (descendants && descendants.size && descendants.size() > 0) {
            try {
              var d0 = descendants.get(0);
              var dd = d0 && d0.dict ? d0.dict : d0;
              if (dd) describe(dd, pageNo);
            } catch (e) { /* descendant unreadable */ }
          }
          if (!fonts[base]) fonts[base] = { subtype: subtype, embedded: embedded, pages: {} };
          if (embedded) fonts[base].embedded = true;
          fonts[base].pages[pageNo] = 1;
        } catch (e) { /* one unreadable font dict is not fatal */ }
      }
      doc.getPages().forEach(function (page, pi) {
        try {
          var resources = page.node.Resources();
          if (!resources) return;
          var fontDict = resources.lookup(PN.of("Font"));
          if (!fontDict || !fontDict.keys) return;
          fontDict.keys().forEach(function (key) {
            try {
              var fd = fontDict.lookup(key);
              if (fd && fd.dict) describe(fd.dict, pi + 1);
              else if (fd) describe(fd, pi + 1);
            } catch (e) { /* skip */ }
          });
        } catch (e) { /* page without a font resource dict */ }
      });
      var list = Object.keys(fonts).sort();
      if (!list.length) { s.note("<p>No fonts were found in any page's resources. The PDF may contain no text, or its text may be outlines/images.</p>"); return; }
      s.note("<p>Fonts found (" + list.length + ") — read from each page's resource dictionaries in the parsed file, so fonts inside compressed object streams are included:</p>" + list.map(function (n) {
        var f = fonts[n];
        var pages = Object.keys(f.pages).map(Number).sort(function (a, b) { return a - b; });
        return '<div class="file-row"><span>' + TK.esc(n) + '</span><span class="muted">' + TK.esc(f.subtype || "font") + " · " + (f.embedded ? "embedded ✓ (safe to send to print)" : "NOT embedded") + " · page(s) " + pages.join(", ") + "</span></div>";
      }).join(""));
    });
  }, null);

  /* ───────────────────────── 24. PDF Attachment Extractor ───────────────────────── */
  TK.register("pdf-attachment-extractor", function (root) {
    var s = scaffold(root, { label: "Drop one PDF that may carry attachments" });
    goBtn(s, "List attachments", async function () {
      var file = needFile(s);
      var pdf = await loadJs(file);
      if (!pdf.getAttachments) throw new Error("This build of PDF.js cannot read attachments.");
      var atts = await pdf.getAttachments();
      var keys = atts ? Object.keys(atts) : [];
      if (!keys.length) { s.note("<p>No embedded file attachments were found in this PDF.</p>"); return; }
      s.out.innerHTML = "<p>" + keys.length + " attachment(s) found — click to download:</p>";
      keys.forEach(function (k) {
        var a = atts[k];
        var name = a.filename || k;
        var row = TK.el('<div class="file-row"><span>' + TK.esc(name) + (a.description ? " — " + TK.esc(a.description) : "") + '</span><span class="muted">' + TK.fmtBytes(a.content ? a.content.length : 0) + '</span><button type="button" class="btn ghost">Download</button></div>');
        row.querySelector("button").addEventListener("click", function () {
          TK.download(new Blob([a.content], { type: "application/octet-stream" }), name);
        });
        s.out.appendChild(row);
      });
    });
  }, null);

  /* ───────────────────────── 25. PDF Color Space Inspector ───────────────────────── */
  TK.register("pdf-color-space-inspector", function (root) {
    var s = scaffold(root, {
      label: "Drop one PDF", onFiles: async function (files) {
        try {
          var buf = await files[0].arrayBuffer();
          var raw = new TextDecoder("latin1").decode(buf);
          var found = scanColorSpaces(raw);
          var keys = Object.keys(found);
          if (!keys.length) { s.note("<p>No colour-space declarations were found in the readable parts of this file (they may live inside compressed streams).</p>"); return; }
          s.note("<p>Declared colour spaces found in the file:</p>" + keys.map(function (k) {
            return '<div class="file-row"><span>/' + TK.esc(k) + '</span><span class="muted">' + found[k] + " occurrence(s)</span></div>";
          }).join("") + '<p class="muted">This scans the file\'s dictionaries for colour-space names. Spaces referenced only inside compressed content streams may not appear.</p>');
        } catch (e) { s.fail(e); }
      }
    });
  }, scanColorSpaces);

  /* ───────────────────────── text-layout PDF builder (Markdown / HTML tools) ───────────────────────── */
  async function blocksToPdf(blocks, fileName, s) {
    var doc = await PDFLib.PDFDocument.create();
    var fonts = {
      reg: await doc.embedFont(PDFLib.StandardFonts.Helvetica),
      bold: await doc.embedFont(PDFLib.StandardFonts.HelveticaBold),
      it: await doc.embedFont(PDFLib.StandardFonts.HelveticaOblique)
    };
    var W = 595.28, H = 841.89, M = 54, maxW = W - M * 2;
    var page = doc.addPage([W, H]), y = H - M;
    function newPage() { page = doc.addPage([W, H]); y = H - M; }
    function draw(text, font, size, gapAfter) {
      var maxChars = Math.max(10, Math.floor(maxW / (size * 0.5)));
      wrapText(text, maxChars).forEach(function (line) {
        if (y < M + size) newPage();
        if (line) page.drawText(line, { x: M, y: y, size: size, font: font, color: PDFLib.rgb(0.1, 0.1, 0.1) });
        y -= size * 1.35;
      });
      y -= gapAfter || 4;
    }
    blocks.forEach(function (b) {
      if (b.type === "table") {
        b.rows.forEach(function (row) { draw(row.join("  |  "), fonts.reg, 10, 4); });
        y -= 4;
      }
      else if (b.type === "h1") draw(b.text, fonts.bold, 22, 8);
      else if (b.type === "h2") draw(b.text, fonts.bold, 17, 6);
      else if (b.type && b.type.charAt(0) === "h") draw(b.text, fonts.bold, 14, 6);
      else if (b.type === "li") draw("•  " + b.text, fonts.reg, 11, 2);
      else draw(b.text, fonts.reg, 11, 6);
    });
    await savePdf(doc, fileName);
    return doc.getPageCount();
  }
  function mdToBlocks(md) {
    var blocks = [];
    String(md || "").split(/\n{2,}/).forEach(function (chunk) {
      chunk.split("\n").forEach(function (line) {
        var t = line.trim(); if (!t) return;
        var hm = t.match(/^(#{1,6})\s+(.*)$/);
        if (/^\|.*\|$/.test(t) && !/^\|[\s:|-]+\|$/.test(t)) blocks.push({ type: "p", text: t }); // pipe-table row: kept as an aligned text row
        else if (hm) blocks.push({ type: "h" + hm[1].length, text: stripMarkdown(hm[2]) });
        else if (/^\s*[-*+]\s+/.test(line)) blocks.push({ type: "li", text: stripMarkdown(t.replace(/^[-*+]\s+/, "")) });
        else blocks.push({ type: "p", text: stripMarkdown(t) });
      });
    });
    return blocks;
  }

  /* ───────────────────────── 26. Markdown to PDF ───────────────────────── */
  TK.register("markdown-to-pdf", function (root) {
    var wrap = TK.el('<div class="texttool"><label class="fld"><span>Markdown</span>' +
      '<textarea class="md" rows="12" placeholder="# My document\n\nWrite **markdown** here…"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Convert to PDF</button></div><div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    wrap.querySelector(".go").addEventListener("click", async function () {
      try {
        var md = wrap.querySelector(".md").value;
        if (!md.trim()) throw new Error("Write or paste some markdown first.");
        var pages = await blocksToPdf(mdToBlocks(md), "markdown.pdf");
        out.innerHTML = "<p>✓ Saved markdown.pdf (" + pages + " page(s)). Headings, paragraphs and bullet lists are laid out as real PDF text; link URLs are kept in brackets, Markdown tables appear as aligned text rows, and images are not rendered.</p>";
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    });
  }, { stripMarkdown: stripMarkdown, mdToBlocks: mdToBlocks });

  /* ───────────────────────── 27. HTML to PDF ───────────────────────── */
  TK.register("html-to-pdf", function (root) {
    var wrap = TK.el('<div class="texttool"><label class="fld"><span>HTML</span>' +
      '<textarea class="html" rows="12" placeholder="<h1>Title</h1><p>Paste HTML here…</p>"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Convert to PDF</button></div><div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    wrap.querySelector(".go").addEventListener("click", async function () {
      try {
        var html = wrap.querySelector(".html").value;
        if (!html.trim()) throw new Error("Paste some HTML first.");
        var blocks = htmlToBlocks(html);
        if (!blocks.length) throw new Error("No readable text was found in that HTML.");
        var pages = await blocksToPdf(blocks, "html.pdf");
        out.innerHTML = "<p>✓ Saved html.pdf (" + pages + " page(s)). This is a formatted-text rendering: headings, paragraphs and list items keep their structure as real PDF text, but CSS layout, colours and images are not reproduced.</p>";
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    });
  }, htmlToBlocks);

  /* ───────────────────────── 28. PDF Word Counter ───────────────────────── */
  TK.register("pdf-word-counter", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    goBtn(s, "Count words", async function () {
      var file = needFile(s);
      var pdf = await loadJs(file);
      var texts = await allPageTexts(pdf);
      var tot = { words: 0, chars: 0, charsNoSpaces: 0 };
      var rows = texts.map(function (t, i) {
        var c = countWords(t);
        tot.words += c.words; tot.chars += c.chars; tot.charsNoSpaces += c.charsNoSpaces;
        return '<div class="file-row"><span>Page ' + (i + 1) + '</span><span class="muted">' + c.words + " words · " + c.chars + " characters</span></div>";
      });
      if (tot.words === 0) { s.note("<p>No extractable text was found in this PDF — it is probably made of scanned images. Use the OCR tool to pull text out of the scans first.</p>"); return; }
      s.note('<div class="stat-grid"><div class="stat"><strong>' + tot.words + '</strong><span>Total words</span></div>' +
        '<div class="stat"><strong>' + tot.chars + '</strong><span>Characters</span></div>' +
        '<div class="stat"><strong>' + tot.charsNoSpaces + '</strong><span>Characters (no spaces)</span></div>' +
        '<div class="stat"><strong>' + pdf.numPages + '</strong><span>Pages</span></div></div>' + rows.join(""));
    });
  }, countWords);

  /* ───────────────────────── 29. PDF to HTML ───────────────────────── */
  TK.register("pdf-to-html", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    goBtn(s, "Convert to HTML", async function () {
      var file = needFile(s);
      var pdf = await loadJs(file);
      var title = baseName(file);
      try { var meta = await pdf.getMetadata(); if (meta && meta.info && meta.info.Title) title = meta.info.Title; } catch (e) { /* no metadata */ }
      var sections = [];
      for (var pn = 1; pn <= pdf.numPages; pn++) {
        var page = await pdf.getPage(pn);
        var tc = await page.getTextContent();
        var lines = [], curLine = null, lastY = null;
        tc.items.forEach(function (it) {
          var y = it.transform ? it.transform[5] : 0;
          if (lastY !== null && Math.abs(y - lastY) > 2) { lines.push(curLine); curLine = null; }
          if (!curLine) curLine = { text: "", h: 0 };
          curLine.text += (curLine.text ? " " : "") + it.str;
          if (it.height > curLine.h) curLine.h = it.height;
          lastY = y;
        });
        if (curLine) lines.push(curLine);
        var hs = lines.map(function (l) { return l.h; }).filter(function (h) { return h > 0; }).sort(function (a, b) { return a - b; });
        var medH = hs.length ? hs[Math.floor(hs.length / 2)] : 12;
        var body = lines.map(function (l) {
          var t = TK.esc(l.text.trim());
          if (!t) return "";
          if (medH > 0 && l.h >= medH * 1.7) return "<h3>" + t + "</h3>";
          if (medH > 0 && l.h >= medH * 1.4) return "<h4>" + t + "</h4>";
          return "<p>" + t + "</p>";
        }).join("\n");
        sections.push("<section>\n<h2>Page " + pn + "</h2>\n" + (body || "<p><em>(no extractable text)</em></p>") + "\n</section>");
      }
      var html = "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<title>" + TK.esc(title) + "</title>\n</head>\n<body>\n" + sections.join("\n") + "\n</body>\n</html>";
      s.note('<label class="fld"><span>Preview / HTML source</span><textarea rows="12" readonly>' + TK.esc(html) + '</textarea></label>' +
        '<div class="btn-row"><button type="button" class="btn primary dl-html">Download .html</button></div>' +
        "<p>✓ Built from the PDF's extractable text, with large-font lines promoted to headings. Scanned/image-only pages show as empty.</p>");
      s.out.querySelector(".dl-html").addEventListener("click", function () {
        TK.downloadText(html, baseName(file) + ".html", "text/html;charset=utf-8");
      });
    });
  }, pagesToHtml);

  /* ───────────────────────── 30–32. PDF to WebP / JPG / PNG ───────────────────────── */
  function imageConvertTool(format, mime, ext, quality) {
    return function (root) {
      var s = scaffold(root, { label: "Drop one PDF — pages come out as " + ext.toUpperCase() + (format === "png" ? " images" : " images in a ZIP") });
      s.controls.innerHTML = '<label class="fld inline"><span>Resolution</span><select class="dpi"><option value="110">110 DPI</option><option value="150" selected>150 DPI</option><option value="300">300 DPI</option></select></label>';
      goBtn(s, "Convert to " + ext.toUpperCase(), async function () {
        var file = needFile(s);
        var pdf = await loadJs(file);
        var dpi = parseInt(s.controls.querySelector(".dpi").value, 10);
        if (pdf.numPages === 1) {
          var r1 = await renderToCanvas(pdf, 1, dpi / 72);
          var b1 = await TK.canvasToBlob(r1.canvas, mime, quality);
          TK.download(b1, baseName(file) + "." + ext);
          s.note("<p>✓ Saved page 1 as " + ext.toUpperCase() + ".</p>");
          return;
        }
        var zip = new JSZip();
        for (var i = 1; i <= pdf.numPages; i++) {
          var r = await renderToCanvas(pdf, i, dpi / 72);
          var blob = await TK.canvasToBlob(r.canvas, mime, quality);
          zip.file("page-" + i + "." + ext, blob);
        }
        TK.download(await zip.generateAsync({ type: "blob" }), baseName(file) + "-" + ext + ".zip");
        s.note("<p>✓ Saved " + pdf.numPages + " " + ext.toUpperCase() + " images in a ZIP.</p>");
      });
    };
  }
  TK.register("pdf-to-webp", imageConvertTool("webp", "image/webp", "webp", 0.9), null);
  TK.register("pdf-to-jpg", imageConvertTool("jpg", "image/jpeg", "jpg", 0.9), null);
  TK.register("pdf-to-png", imageConvertTool("png", "image/png", "png"), null);

  /* ───────────────────────── 33. Extract Odd or Even Pages ───────────────────────── */
  TK.register("extract-odd-even-pages", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    s.controls.innerHTML = '<label class="fld inline"><span>Keep</span><select class="which"><option value="odd">Odd pages (1, 3, 5…)</option><option value="even">Even pages (2, 4, 6…)</option></select></label>';
    goBtn(s, "Extract pages", async function () {
      var file = needFile(s);
      var doc = await loadLib(file);
      var idx = oddEvenIndices(doc.getPageCount(), s.controls.querySelector(".which").value);
      if (!idx.length) throw new Error("This PDF has no pages of that kind.");
      var out = await PDFLib.PDFDocument.create();
      var pages = await out.copyPages(doc, idx);
      pages.forEach(function (p) { out.addPage(p); });
      await savePdf(out, baseName(file) + "-" + s.controls.querySelector(".which").value + "-pages.pdf");
      s.note("<p>✓ Saved " + idx.length + " pages.</p>");
    });
  }, oddEvenIndices);

  /* ───────────────────────── 34. N-up PDF ───────────────────────── */
  TK.register("n-up-pdf", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    s.controls.innerHTML = '<label class="fld inline"><span>Pages per sheet</span><select class="n"><option value="2">2</option><option value="4" selected>4</option><option value="6">6</option><option value="9">9</option></select></label>' +
      '<label class="fld inline"><span>Sheet</span><select class="sheet"><option value="595.28,841.89">A4 portrait</option><option value="841.89,595.28" selected>A4 landscape</option><option value="612,792">Letter portrait</option><option value="792,612">Letter landscape</option></select></label>';
    goBtn(s, "Build N-up PDF", async function () {
      var file = needFile(s);
      var bytes = await file.arrayBuffer();
      var src = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true });
      var per = parseInt(s.controls.querySelector(".n").value, 10);
      var sheetParts = s.controls.querySelector(".sheet").value.split(",");
      var sheetW = parseFloat(sheetParts[0]), sheetH = parseFloat(sheetParts[1]);
      var out = await PDFLib.PDFDocument.create();
      var total = src.getPageCount();
      var allIdx = [];
      for (var ai = 0; ai < total; ai++) allIdx.push(ai);
      var embeddedAll = await out.embedPdf(bytes, allIdx); // parse the source once, not once per page
      for (var start = 0; start < total; start += per) {
        var sheet = out.addPage([sheetW, sheetH]);
        var first = src.getPage(start).getSize();
        var layout = nUpLayout(per, first.width, first.height, sheetW, sheetH, 28, 14);
        for (var k = 0; k < per && start + k < total; k++) {
          var cell = layout.cells[k];
          var psz = src.getPage(start + k).getSize();
          var sc = Math.min(cell.cellW / psz.width, cell.cellH / psz.height);
          var dw = psz.width * sc, dh = psz.height * sc;
          sheet.drawPage(embeddedAll[start + k], { x: cell.cellX + (cell.cellW - dw) / 2, y: cell.cellY + (cell.cellH - dh) / 2, width: dw, height: dh });
        }
      }
      await savePdf(out, baseName(file) + "-" + per + "up.pdf");
      s.note("<p>✓ Placed " + total + " pages onto " + Math.ceil(total / per) + " sheet(s), " + per + " per sheet.</p>");
    });
  }, nUpLayout);

  /* ───────────────────────── 35. PDF Booklet Maker ───────────────────────── */
  TK.register("pdf-booklet-maker", function (root) {
    var s = scaffold(root, { label: "Drop one PDF — get print-ready booklet sheets" });
    goBtn(s, "Make booklet PDF", async function () {
      var file = needFile(s);
      var bytes = await file.arrayBuffer();
      var src = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true });
      var total = src.getPageCount();
      var order = bookletOrder(total);
      var p0 = src.getPage(0).getSize();
      var sheetW = p0.width * 2, sheetH = p0.height;
      var out = await PDFLib.PDFDocument.create();
      for (var i = 0; i < order.length; i += 2) {
        var sheet = out.addPage([sheetW, sheetH]);
        for (var side = 0; side < 2; side++) {
          var pg = order[i + side];
          if (!pg) continue; // blank filler page
          var embedded = await out.embedPdf(bytes, [pg - 1]);
          var sz = src.getPage(pg - 1).getSize();
          var sc = fitScale(sz.width, sz.height, p0.width, p0.height);
          sheet.drawPage(embedded[0], { x: side * p0.width + (p0.width - sz.width * sc) / 2, y: (p0.height - sz.height * sc) / 2, width: sz.width * sc, height: sz.height * sc });
        }
      }
      await savePdf(out, baseName(file) + "-booklet.pdf");
      s.note("<p>✓ Booklet order for " + total + " pages: " + order.map(function (x) { return x || "blank"; }).join(", ") + ". Print double-sided (flip on short edge), fold the stack in half, and the pages read in order.</p>");
    });
  }, bookletOrder);

  /* ───────────────────────── 36. Crop PDF ───────────────────────── */
  TK.register("crop-pdf", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    s.controls.innerHTML = '<label class="fld inline"><span>Unit</span><select class="unit"><option value="mm" selected>millimetres</option><option value="pt">points</option></select></label>' + ["top", "right", "bottom", "left"].map(function (side) {
      return '<label class="fld inline"><span>' + side.charAt(0).toUpperCase() + side.slice(1) + '</span><input class="m-' + side + '" type="number" min="0" value="10" style="width:5em"></label>';
    }).join("");
    goBtn(s, "Crop & save", async function () {
      var file = needFile(s);
      var doc = await loadLib(file);
      var m = {};
      var toPt = s.controls.querySelector(".unit").value === "mm" ? 72 / 25.4 : 1;
      ["top", "right", "bottom", "left"].forEach(function (side) { m[side] = Math.max(0, (parseFloat(s.controls.querySelector(".m-" + side).value) || 0) * toPt); });
      doc.getPages().forEach(function (p) {
        var size = p.getSize();
        var box = cropBox(size.width, size.height, m);
        p.setCropBox(box.x, box.y, box.width, box.height);
      });
      await savePdf(doc, baseName(file) + "-cropped.pdf");
      s.note("<p>✓ Crop box set on all pages (content outside the box is hidden by viewers and printers; the underlying data is not deleted).</p>");
    });
  }, cropBox);

  /* ───────────────────────── 37. Resize PDF Pages ───────────────────────── */
  TK.register("resize-pdf-pages", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    s.controls.innerHTML = '<label class="fld inline"><span>Target size</span><select class="t"><option value="595.28,841.89">A4 (210 × 297 mm)</option><option value="612,792">US Letter</option><option value="612,1008">US Legal</option><option value="419.53,595.28">A5</option><option value="custom">Custom…</option></select></label>' +
      '<label class="fld inline"><span>Custom unit</span><select class="cu"><option value="pt" selected>points</option><option value="mm">millimetres</option><option value="in">inches</option></select></label>' +
      '<label class="fld inline"><span>Custom width</span><input class="cw" type="number" value="595" style="width:6em"></label>' +
      '<label class="fld inline"><span>Custom height</span><input class="ch" type="number" value="842" style="width:6em"></label>';
    goBtn(s, "Resize & save", async function () {
      var file = needFile(s);
      var bytes = await file.arrayBuffer();
      var src = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true });
      var sel = s.controls.querySelector(".t").value;
      var tw, th;
      if (sel === "custom") { var cuf = s.controls.querySelector(".cu").value === "mm" ? 72 / 25.4 : s.controls.querySelector(".cu").value === "in" ? 72 : 1; tw = parseFloat(s.controls.querySelector(".cw").value) * cuf; th = parseFloat(s.controls.querySelector(".ch").value) * cuf; }
      else { var parts = sel.split(","); tw = parseFloat(parts[0]); th = parseFloat(parts[1]); }
      if (!(tw > 0 && th > 0)) throw new Error("Enter a valid target size.");
      var out = await PDFLib.PDFDocument.create();
      for (var i = 0; i < src.getPageCount(); i++) {
        var embedded = await out.embedPdf(bytes, [i]);
        var sz = src.getPage(i).getSize();
        var sc = fitScale(sz.width, sz.height, tw, th);
        var page = out.addPage([tw, th]);
        page.drawPage(embedded[0], { x: (tw - sz.width * sc) / 2, y: (th - sz.height * sc) / 2, width: sz.width * sc, height: sz.height * sc });
      }
      await savePdf(out, baseName(file) + "-resized.pdf");
      s.note("<p>✓ All pages resized to " + Math.round(tw) + " × " + Math.round(th) + " pt, content scaled to fit and centred.</p>");
    });
  }, fitScale);

  /* ───────────────────────── 38. Add Margins to PDF ───────────────────────── */
  TK.register("add-margins-to-pdf", function (root) {
    var s = scaffold(root, { label: "Drop one PDF" });
    s.controls.innerHTML = '<label class="fld inline"><span>Margin on every side</span><input class="m" type="number" min="1" max="288" value="36" style="width:6em"></label>' +
      '<label class="fld inline"><span>Unit</span><select class="mu"><option value="pt" selected>points</option><option value="mm">millimetres</option><option value="in">inches</option></select></label>';
    goBtn(s, "Add margins & save", async function () {
      var file = needFile(s);
      var bytes = await file.arrayBuffer();
      var src = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true });
      var muf = s.controls.querySelector(".mu").value === "mm" ? 72 / 25.4 : s.controls.querySelector(".mu").value === "in" ? 72 : 1;
      var m = Math.max(1, (parseFloat(s.controls.querySelector(".m").value) || 36) * muf);
      var out = await PDFLib.PDFDocument.create();
      for (var i = 0; i < src.getPageCount(); i++) {
        var embedded = await out.embedPdf(bytes, [i]);
        var sz = src.getPage(i).getSize();
        var page = out.addPage([sz.width + m * 2, sz.height + m * 2]);
        page.drawPage(embedded[0], { x: m, y: m, width: sz.width, height: sz.height });
      }
      await savePdf(out, baseName(file) + "-margins.pdf");
      s.note("<p>✓ Every page grew by " + Math.round(m * 10) / 10 + " pt on each side; page content keeps its original size, centred in the new margin.</p>");
    });
  }, null);

  /* ───────────────────────── 39. Merge Front & Back Scans ───────────────────────── */
  TK.register("merge-front-back-scans", function (root) {
    var s = scaffold(root, { accept: ".pdf", multiple: true, label: "Drop two PDFs: first the front sides, then the back sides" });
    s.controls.innerHTML = '<label class="fld inline"><span><input type="checkbox" class="ordered"> Backs are already in reading order (do not reverse them)</span></label>';
    goBtn(s, "Interleave & save", async function () {
      if (s.files.length < 2) throw new Error("Choose two PDFs — fronts first, backs second.");
      var front = await loadLib(s.files[0]), back = await loadLib(s.files[1]);
      var order = interleaveOrder(front.getPageCount(), back.getPageCount(), { reversed: !s.controls.querySelector(".ordered").checked });
      var out = await PDFLib.PDFDocument.create();
      var frontPages = await out.copyPages(front, front.getPageIndices());
      var backPages = await out.copyPages(back, back.getPageIndices());
      order.forEach(function (step) { out.addPage(step.src === 0 ? frontPages[step.page] : backPages[step.page]); });
      await savePdf(out, "front-back-merged.pdf");
      s.note("<p>✓ Interleaved " + front.getPageCount() + " front page(s) with " + back.getPageCount() + " back page(s) (backs " + (s.controls.querySelector(".ordered").checked ? "taken in reading order, as supplied" : "taken in reverse, as a flipped stack comes off the scanner") + ") into " + order.length + " pages.</p>");
    });
  }, interleaveOrder);
})();
