// ToolKaro Batch 15 — document converters that close Top-100 gaps:
// PDF -> Excel, Excel -> PDF, Fill PDF Form, EPUB -> PDF.
// All engines are local: PDF.js + PDF-lib + JSZip (already vendored).
(function () {
  "use strict";

  function makeLogic(main, extra) {
    var fn = function () { return main.apply(null, arguments); };
    Object.keys(extra || {}).forEach(function (k) { fn[k] = extra[k]; });
    return fn;
  }
  function escXml(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function colName(n) { // 0 -> A, 25 -> Z, 26 -> AA
    var s = "";
    n = n + 1;
    while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }
  function colIndex(letters) {
    var n = 0;
    for (var i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64);
    return n - 1;
  }

  // ── Shared minimal XLSX writer (real .xlsx via JSZip) ──────
  function sheetXml(rows) {
    var out = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'];
    (rows || []).forEach(function (row, r) {
      out.push('<row r="' + (r + 1) + '">');
      (row || []).forEach(function (cell, c) {
        if (cell === null || cell === undefined || cell === "") return;
        var ref = colName(c) + (r + 1);
        if (typeof cell === "number" && isFinite(cell)) out.push('<c r="' + ref + '"><v>' + cell + "</v></c>");
        else out.push('<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + escXml(cell) + "</t></is></c>");
      });
      out.push("</row>");
    });
    out.push("</sheetData></worksheet>");
    return out.join("");
  }
  // sheets: [{name, rows}] -> Promise<Uint8Array>
  function makeXlsx(sheets) {
    if (!window.JSZip) return Promise.reject(new Error("JSZip failed to load."));
    var zip = new JSZip();
    var names = sheets.map(function (s, i) { return String(s.name || ("Sheet" + (i + 1))).replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || ("Sheet" + (i + 1)); });
    var ct = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
      '<Default Extension="xml" ContentType="application/xml"/>',
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'];
    names.forEach(function (n, i) { ct.push('<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'); });
    ct.push("</Types>");
    zip.file("[Content_Types].xml", ct.join(""));
    zip.folder("_rels").file(".rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    var wb = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'];
    names.forEach(function (n, i) { wb.push('<sheet name="' + escXml(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'); });
    wb.push("</sheets></workbook>");
    var xl = zip.folder("xl");
    xl.file("workbook.xml", wb.join(""));
    var rels = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'];
    names.forEach(function (n, i) { rels.push('<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'); });
    rels.push("</Relationships>");
    xl.folder("_rels").file("workbook.xml.rels", rels.join(""));
    var ws = xl.folder("worksheets");
    sheets.forEach(function (s, i) { ws.file("sheet" + (i + 1) + ".xml", sheetXml(s.rows)); });
    return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  }
  function gridToCsv(rows) {
    return (rows || []).map(function (row) {
      return (row || []).map(function (cell) {
        var s = cell === null || cell === undefined ? "" : String(cell);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(",");
    }).join("\n");
  }

  // ── Shared simple PDF text/table layout (PDF-lib) ──────────
  function wrapText(text, maxChars) {
    var lines = [];
    String(text == null ? "" : text).split("\n").forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean);
      if (!words.length) { lines.push(""); return; }
      var cur = "";
      words.forEach(function (w) {
        while (w.length > maxChars) { if (cur) { lines.push(cur); cur = ""; } lines.push(w.slice(0, maxChars)); w = w.slice(maxChars); }
        if (!cur) cur = w;
        else if ((cur + " " + w).length <= maxChars) cur += " " + w;
        else { lines.push(cur); cur = w; }
      });
      if (cur) lines.push(cur);
    });
    return lines;
  }
  function cleanForPdf(s) { // WinAnsi-safe: strip anything outside Latin-1
    return String(s == null ? "" : s).replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "?");
  }

  // ═══════════ 1. PDF to Excel ═══════════
  // items: [{str, x, y, w}] in PDF points (y up from bottom). Returns rows of cells.
  // Columns come from merging the horizontal intervals [x, x+w] of every item:
  // words of one cell overlap/nearly touch, the next column starts clear of them.
  function itemsToGrid(items, opts) {
    opts = opts || {};
    var rowTol = opts.rowTol != null ? opts.rowTol : 3;
    var bridge = opts.bridge != null ? opts.bridge : 10;
    var clean = (items || []).filter(function (it) { return it && String(it.str).trim() !== ""; })
      .map(function (it) {
        var w = +it.w;
        return { str: String(it.str), x: +it.x || 0, y: +it.y || 0, w: isFinite(w) && w > 0 ? w : String(it.str).length * 5 };
      });
    if (!clean.length) return [];
    // rows: sort top-to-bottom (y desc), group within tolerance
    var sorted = clean.slice().sort(function (a, b) { return b.y - a.y || a.x - b.x; });
    var rows = [];
    sorted.forEach(function (it) {
      var row = rows[rows.length - 1];
      if (!row || Math.abs(row.y - it.y) > rowTol) { row = { y: it.y, items: [] }; rows.push(row); }
      row.items.push(it);
    });
    // columns: merge overlapping/near intervals across the whole page
    var ivs = clean.map(function (it) { return { s: it.x, e: it.x + it.w }; }).sort(function (a, b) { return a.s - b.s || a.e - b.e; });
    var cols = [];
    ivs.forEach(function (iv) {
      var last = cols[cols.length - 1];
      if (!last || iv.s > last.e + bridge) cols.push({ s: iv.s, e: iv.e });
      else if (iv.e > last.e) last.e = iv.e;
    });
    function colOf(x) {
      for (var i = 0; i < cols.length; i++) { if (x >= cols[i].s - 2 && x <= cols[i].e + bridge) return i; }
      var idx = 0;
      for (var j = 0; j < cols.length; j++) { if (x >= cols[j].s - 2) idx = j; else break; }
      return idx;
    }
    var grid = rows.map(function (row) {
      var cells = [];
      row.items.slice().sort(function (a, b) { return a.x - b.x; }).forEach(function (it) {
        var c = colOf(it.x);
        cells[c] = cells[c] ? cells[c] + " " + it.str.trim() : it.str.trim();
      });
      var out = [];
      for (var i = 0; i < cols.length; i++) {
        var v = cells[i] || "";
        out.push(/^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v);
      }
      return out;
    });
    return grid;
  }

  TK.register("pdf-to-excel", function (root) {
    var wrap = TK.el('<div><div class="dz"></div>' +
      '<div class="btn-row"><button type="button" class="btn primary go" disabled>Convert to Excel</button><span class="note stat"></span></div>' +
      '<div class="out"></div>' +
      '<p class="note">How it works: every word\'s position on each page is grouped into rows and columns, then written as a real .xlsx (one sheet per page) plus a combined CSV. Borderless tables, merged cells and multi-line cells are the known weak spots of position-based reconstruction — check the result.</p></div>');
    root.appendChild(wrap);
    var stat = wrap.querySelector(".stat"), out = wrap.querySelector(".out"), go = wrap.querySelector(".go");
    var file = null, grids = null;
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: ".pdf,application/pdf", label: "Drop one PDF with tables", onFiles: function (fs) {
      file = fs[0]; grids = null; out.innerHTML = ""; go.disabled = false;
      stat.textContent = file.name + " (" + TK.fmtBytes(file.size) + ") ready.";
    } }));
    go.addEventListener("click", function () {
      if (!file) return;
      if (!window.pdfjsLib) { stat.textContent = "⚠ PDF.js failed to load."; return; }
      go.disabled = true; stat.textContent = "Reading pages…";
      file.arrayBuffer().then(function (ab) { return pdfjsLib.getDocument({ data: ab.slice(0) }).promise; }).then(function (doc) {
        var chain = Promise.resolve([]), i;
        for (i = 1; i <= doc.numPages; i++) (function (pno) {
          chain = chain.then(function (acc) {
            return doc.getPage(pno).then(function (page) {
              return page.getTextContent().then(function (tc) {
                var items = tc.items.map(function (it) { return { str: it.str, x: it.transform[4], y: it.transform[5], w: it.width }; });
                acc.push(itemsToGrid(items));
                stat.textContent = "Reading pages… " + pno + "/" + doc.numPages;
                return acc;
              });
            });
          });
        })(i);
        return chain;
      }).then(function (pages) {
        grids = pages;
        var sheets = pages.map(function (rows, i) { return { name: "Page " + (i + 1), rows: rows }; });
        return makeXlsx(sheets).then(function (bytes) {
          var base = file.name.replace(/\.pdf$/i, "");
          var totalRows = pages.reduce(function (a, g) { return a + g.length; }, 0);
          out.innerHTML = '<div class="btn-row"><button type="button" class="btn primary dlx">Download .xlsx (' + pages.length + " page" + (pages.length === 1 ? "" : "s") + ", " + totalRows + ' rows)</button>' +
            '<button type="button" class="btn ghost dlc">Download combined .csv</button></div>' +
            '<p class="note">Preview of page 1:</p><div class="tbl-wrap"><table class="tbl">' +
            (pages[0] || []).slice(0, 8).map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + TK.esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>";
          out.querySelector(".dlx").addEventListener("click", function () { TK.download(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), base + ".xlsx"); });
          out.querySelector(".dlc").addEventListener("click", function () {
            TK.downloadText(pages.map(function (g, i) { return (pages.length > 1 ? "# Page " + (i + 1) + "\n" : "") + gridToCsv(g); }).join("\n\n"), base + ".csv", "text/csv;charset=utf-8");
          });
          stat.textContent = "Done — reconstructed " + totalRows + " rows from " + pages.length + " page(s).";
          go.disabled = false;
        });
      }).catch(function (e) { stat.textContent = "⚠ " + e.message; go.disabled = false; });
    });
  }, makeLogic(itemsToGrid, { itemsToGrid: itemsToGrid, makeXlsx: makeXlsx, gridToCsv: gridToCsv }));

  // ═══════════ 2. Excel to PDF ═══════════
  function parseXml(str) { return new DOMParser().parseFromString(str, "text/xml"); }
  function textOf(node) { return node ? (node.textContent || "") : ""; }
  async function parseXlsx(bytes) {
    if (!window.JSZip) throw new Error("JSZip failed to load.");
    var zip = await JSZip.loadAsync(bytes);
    var shared = [];
    var ssFile = zip.file("xl/sharedStrings.xml");
    if (ssFile) {
      var ssDoc = parseXml(await ssFile.async("string"));
      var sis = ssDoc.getElementsByTagName("si");
      for (var i = 0; i < sis.length; i++) {
        var ts = sis[i].getElementsByTagName("t"), s = "";
        for (var j = 0; j < ts.length; j++) s += ts[j].textContent || "";
        shared.push(s);
      }
    }
    var wbFile = zip.file("xl/workbook.xml");
    if (!wbFile) throw new Error("That file does not look like an .xlsx workbook (no xl/workbook.xml).");
    var wbDoc = parseXml(await wbFile.async("string"));
    var relsDoc = parseXml(await zip.file("xl/_rels/workbook.xml.rels").async("string"));
    var relMap = {};
    var rels = relsDoc.getElementsByTagName("Relationship");
    for (var r = 0; r < rels.length; r++) relMap[rels[r].getAttribute("Id")] = rels[r].getAttribute("Target");
    var sheetEls = wbDoc.getElementsByTagName("sheet");
    var sheets = [];
    for (var sIdx = 0; sIdx < sheetEls.length; sIdx++) {
      var name = sheetEls[sIdx].getAttribute("name") || ("Sheet" + (sIdx + 1));
      var rid = sheetEls[sIdx].getAttribute("r:id") || sheetEls[sIdx].getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
      var target = relMap[rid] || ("worksheets/sheet" + (sIdx + 1) + ".xml");
      var path = target.charAt(0) === "/" ? target.slice(1) : "xl/" + target.replace(/^\.\//, "");
      var f = zip.file(path);
      var rows = [];
      if (f) {
        var doc = parseXml(await f.async("string"));
        var rowEls = doc.getElementsByTagName("row");
        for (var ri = 0; ri < rowEls.length; ri++) {
          var cells = [], cellEls = rowEls[ri].getElementsByTagName("c");
          for (var ci = 0; ci < cellEls.length; ci++) {
            var c = cellEls[ci], ref = c.getAttribute("r") || "";
            var m = /^([A-Z]+)/.exec(ref), idx = m ? colIndex(m[1]) : cells.length;
            var t = c.getAttribute("t"), v = textOf(c.getElementsByTagName("v")[0]);
            var val;
            if (t === "s") val = shared[parseInt(v, 10)] != null ? shared[parseInt(v, 10)] : "";
            else if (t === "inlineStr") { var tt = c.getElementsByTagName("t"), ss2 = ""; for (var k = 0; k < tt.length; k++) ss2 += tt[k].textContent || ""; val = ss2; }
            else if (t === "b") val = v === "1" ? "TRUE" : "FALSE";
            else if (t === "str" || t === "e") val = v;
            else val = v === "" ? "" : (isNaN(Number(v)) ? v : Number(v));
            while (cells.length < idx) cells.push("");
            cells[idx] = val;
          }
          rows.push(cells);
        }
      }
      sheets.push({ name: name, rows: rows });
    }
    return { sheets: sheets };
  }

  async function sheetsToPdf(sheets, title) {
    var PDFLib = window.PDFLib;
    if (!PDFLib) throw new Error("PDF-lib failed to load.");
    var doc = await PDFLib.PDFDocument.create();
    var font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    var bold = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
    var PW = 595.28, PH = 841.89, M = 42;
    sheets.forEach(function (sheet) {
      var rows = sheet.rows || [];
      var ncols = rows.reduce(function (a, r) { return Math.max(a, r.length); }, 0) || 1;
      var maxLen = [];
      rows.forEach(function (r) { r.forEach(function (c, i) { var L = String(c == null ? "" : c).length; if (L > (maxLen[i] || 0)) maxLen[i] = L; }); });
      var totalLen = maxLen.reduce(function (a, b) { return a + Math.max(b, 3); }, 0) || 1;
      var size = ncols > 8 ? 7 : 9;
      var widths = maxLen.map(function (L) { return Math.max(28, (PW - 2 * M) * Math.max(L, 3) / totalLen); });
      var rowH = size + 6;
      var page = doc.addPage([PW, PH]), y = PH - M;
      page.drawText(cleanForPdf(title ? title + " — " + sheet.name : sheet.name), { x: M, y: y, size: 13, font: bold });
      y -= 22;
      rows.forEach(function (r, ri) {
        if (y < M + rowH) { page = doc.addPage([PW, PH]); y = PH - M; }
        var x = M;
        for (var ci = 0; ci < ncols; ci++) {
          var txt = cleanForPdf(r[ci] == null ? "" : String(r[ci]));
          var maxChars = Math.max(2, Math.floor(widths[ci] / (size * 0.52)));
          if (txt.length > maxChars) txt = txt.slice(0, maxChars - 1) + "…";
          page.drawText(txt, { x: x + 2, y: y, size: size, font: ri === 0 ? bold : font });
          x += widths[ci];
        }
        y -= rowH;
      });
      if (!rows.length) page.drawText("(empty sheet)", { x: M, y: y, size: size, font: font });
    });
    return await doc.save();
  }

  TK.register("excel-to-pdf", function (root) {
    var wrap = TK.el('<div><div class="dz"></div>' +
      '<div class="out"></div>' +
      '<p class="note">Each sheet becomes a simple table in the PDF, first row in bold. Formula cells show the value Excel last calculated and saved — they are not recalculated here — and charts, images and styling stay behind. For a pixel-perfect print of a formatted workbook, print from Excel.</p></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", label: "Drop one .xlsx spreadsheet", onFiles: function (fs) {
      var file = fs[0];
      out.innerHTML = '<p class="note">Converting ' + TK.esc(file.name) + "…</p>";
      file.arrayBuffer().then(function (ab) { return parseXlsx(new Uint8Array(ab)); }).then(function (book) {
        return sheetsToPdf(book.sheets, file.name.replace(/\.xlsx$/i, "")).then(function (bytes) {
          var counts = book.sheets.map(function (s) { return TK.esc(s.name) + ": " + s.rows.length + " rows"; }).join(" · ");
          out.innerHTML = '<div class="btn-row"><button type="button" class="btn primary dl">Download PDF</button><span class="note">' + counts + "</span></div>";
          out.querySelector(".dl").addEventListener("click", function () {
            TK.download(new Blob([bytes], { type: "application/pdf" }), file.name.replace(/\.xlsx$/i, "") + ".pdf");
          });
        });
      }).catch(function (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; });
    } }));
  }, makeLogic(parseXlsx, { parseXlsx: parseXlsx, sheetsToPdf: sheetsToPdf, colIndex: colIndex }));

  // ═══════════ 3. Fill PDF Form ═══════════
  // NOTE: the vendored pdf-lib is minified, so constructor.name is mangled —
  // field types must be detected with instanceof (the Batch 12 pattern).
  function fieldType(PDFLib, f) {
    if (PDFLib.PDFTextField && f instanceof PDFLib.PDFTextField) return "text";
    if (PDFLib.PDFCheckBox && f instanceof PDFLib.PDFCheckBox) return "checkbox";
    if (PDFLib.PDFDropdown && f instanceof PDFLib.PDFDropdown) return "dropdown";
    if (PDFLib.PDFRadioGroup && f instanceof PDFLib.PDFRadioGroup) return "radio";
    if (PDFLib.PDFOptionList && f instanceof PDFLib.PDFOptionList) return "list";
    if (PDFLib.PDFButton && f instanceof PDFLib.PDFButton) return "button";
    if (PDFLib.PDFSignature && f instanceof PDFLib.PDFSignature) return "signature";
    return "text";
  }
  async function listFields(bytes) {
    var PDFLib = window.PDFLib;
    if (!PDFLib) throw new Error("PDF-lib failed to load.");
    var doc = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true });
    var form = doc.getForm();
    return form.getFields().map(function (f) {
      var type = fieldType(PDFLib, f);
      var out = { name: f.getName(), type: type };
      try {
        if (type === "text") out.value = f.getText() || "";
        else if (type === "checkbox") out.value = !!f.isChecked();
        else if (type === "dropdown" || type === "list") { out.options = f.getOptions(); out.value = f.getSelected(); }
        else if (type === "radio") { out.options = f.getOptions(); out.value = f.getSelected() || ""; }
      } catch (e) { /* unreadable field value */ }
      return out;
    });
  }
  async function fillForm(bytes, values, flatten) {
    var PDFLib = window.PDFLib;
    if (!PDFLib) throw new Error("PDF-lib failed to load.");
    var doc = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true });
    var form = doc.getForm();
    var names = form.getFields().map(function (f) { return f.getName(); });
    Object.keys(values || {}).forEach(function (name) {
      if (names.indexOf(name) === -1) throw new Error("This PDF has no field named “" + name + "”.");
      var f = form.getField(name), type = fieldType(PDFLib, f), v = values[name];
      if (type === "text") f.setText(String(v == null ? "" : v));
      else if (type === "checkbox") { if (v) f.check(); else f.uncheck(); }
      else if (type === "dropdown" || type === "list") f.select(String(v));
      else if (type === "radio") { if (v) f.select(String(v)); }
    });
    form.updateFieldAppearances();
    if (flatten) form.flatten();
    return await doc.save();
  }

  TK.register("fill-pdf-form", function (root) {
    var wrap = TK.el('<div><div class="dz"></div><div class="fields"></div><div class="out"></div>' +
      '<p class="note">Only forms with real interactive (AcroForm) fields can be filled — a scanned form with no fields will report none. To draw on a scan instead, use the PDF Editor. Flattening bakes the answers into the page so they can no longer be edited in a form reader.</p></div>');
    root.appendChild(wrap);
    var fieldsWrap = wrap.querySelector(".fields"), out = wrap.querySelector(".out");
    var fileBytes = null, fileName = "form";
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: ".pdf,application/pdf", label: "Drop a fillable PDF form", onFiles: function (fs) {
      fileName = fs[0].name.replace(/\.pdf$/i, "");
      fs[0].arrayBuffer().then(function (ab) {
        fileBytes = new Uint8Array(ab);
        return listFields(fileBytes);
      }).then(function (fields) {
        if (!fields.length) { fieldsWrap.innerHTML = '<p class="err">⚠ This PDF has no interactive form fields. It may be a scanned or flattened form.</p>'; out.innerHTML = ""; return; }
        var html = '<h3>Form fields (' + fields.length + ")</h3>";
        fields.forEach(function (f, i) {
          if (f.type === "checkbox") html += '<label class="fld"><span>' + TK.esc(f.name) + '</span><input type="checkbox" data-i="' + i + '"' + (f.value ? " checked" : "") + "></label>";
          else if (f.type === "dropdown" || f.type === "radio" || f.type === "list") {
            html += '<label class="fld"><span>' + TK.esc(f.name) + '</span><select data-i="' + i + '"><option value="">— leave blank —</option>' +
              (f.options || []).map(function (o) { return '<option value="' + TK.esc(o) + '"' + (f.value === o || (Array.isArray(f.value) && f.value[0] === o) ? " selected" : "") + ">" + TK.esc(o) + "</option>"; }).join("") + "</select></label>";
          } else if (f.type === "button" || f.type === "signature") html += '<p class="note">' + TK.esc(f.name) + " — " + f.type + " field (cannot be filled here)</p>";
          else html += '<label class="fld"><span>' + TK.esc(f.name) + '</span><input type="text" data-i="' + i + '" value="' + TK.esc(f.value || "") + '"></label>';
        });
        html += '<div class="btn-row"><label class="fld inline"><span>Flatten after filling</span><input type="checkbox" class="flat"></label>' +
          '<button type="button" class="btn primary go">Fill & download PDF</button><span class="note stat"></span></div>';
        fieldsWrap.innerHTML = html;
        fieldsWrap.querySelector(".go").addEventListener("click", function () {
          var values = {}, stat = fieldsWrap.querySelector(".stat");
          fieldsWrap.querySelectorAll("[data-i]").forEach(function (inp) {
            var f = fields[+inp.getAttribute("data-i")];
            values[f.name] = inp.type === "checkbox" ? inp.checked : inp.value;
          });
          stat.textContent = "Filling…";
          fillForm(fileBytes, values, fieldsWrap.querySelector(".flat").checked).then(function (bytes) {
            TK.download(new Blob([bytes], { type: "application/pdf" }), fileName + "-filled.pdf");
            stat.textContent = "Done — filled copy downloaded.";
          }).catch(function (e) { stat.textContent = "⚠ " + e.message; });
        });
      }).catch(function (e) { fieldsWrap.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; });
    } }));
  }, makeLogic(listFields, { listFields: listFields, fillForm: fillForm }));

  // ═══════════ 4. EPUB to PDF ═══════════
  function resolvePath(base, href) {
    href = decodeURIComponent(String(href || "").split("#")[0]);
    if (!href) return "";
    var parts = (base ? base.split("/") : []).concat(href.split("/"));
    var out = [];
    parts.forEach(function (p) {
      if (p === "" || p === ".") return;
      if (p === "..") out.pop(); else out.push(p);
    });
    return out.join("/");
  }
  async function parseEpub(bytes) {
    if (!window.JSZip) throw new Error("JSZip failed to load.");
    var zip = await JSZip.loadAsync(bytes);
    var container = zip.file("META-INF/container.xml");
    if (!container) throw new Error("That file is not an EPUB (no META-INF/container.xml).");
    var cDoc = parseXml(await container.async("string"));
    var rootfile = cDoc.getElementsByTagName("rootfile")[0];
    var opfPath = rootfile && rootfile.getAttribute("full-path");
    if (!opfPath || !zip.file(opfPath)) throw new Error("Could not find the EPUB's content file (OPF).");
    var opfDir = opfPath.indexOf("/") >= 0 ? opfPath.slice(0, opfPath.lastIndexOf("/")) : "";
    var opf = parseXml(await zip.file(opfPath).async("string"));
    function meta(tag) { var els = opf.getElementsByTagName(tag); return els.length ? (els[0].textContent || "").trim() : ""; }
    var manifest = {};
    var items = opf.getElementsByTagName("item");
    for (var i = 0; i < items.length; i++) manifest[items[i].getAttribute("id")] = { href: items[i].getAttribute("href"), type: items[i].getAttribute("media-type") };
    var refs = opf.getElementsByTagName("itemref");
    var chapters = [];
    for (var r = 0; r < refs.length; r++) {
      var entry = manifest[refs[r].getAttribute("idref")];
      if (!entry || entry.type !== "application/xhtml+xml") continue;
      var f = zip.file(resolvePath(opfDir, entry.href));
      if (!f) continue;
      var html = await f.async("string");
      var doc = new DOMParser().parseFromString(html, "text/html");
      var title = "";
      var h = doc.querySelector("h1, h2, title");
      if (h) title = (h.textContent || "").trim();
      var blocks = doc.querySelectorAll("p, h1, h2, h3, h4, h5, h6, li, blockquote");
      var paras = [];
      if (blocks.length) blocks.forEach(function (b) { var t = (b.textContent || "").replace(/\s+/g, " ").trim(); if (t) paras.push(t); });
      else if (doc.body) { var t2 = (doc.body.textContent || "").replace(/\s+/g, " ").trim(); if (t2) paras.push(t2); }
      if (paras.length) chapters.push({ title: title, text: paras.join("\n"), words: paras.join(" ").split(/\s+/).filter(Boolean).length });
    }
    if (!chapters.length) throw new Error("No readable chapters found in this EPUB.");
    return { title: meta("dc:title") || "Untitled", creator: meta("dc:creator") || "", chapters: chapters };
  }
  async function epubToPdf(book) {
    var PDFLib = window.PDFLib;
    if (!PDFLib) throw new Error("PDF-lib failed to load.");
    var doc = await PDFLib.PDFDocument.create();
    var font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    var bold = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
    var PW = 595.28, PH = 841.89, M = 54, SIZE = 11, LH = 16;
    var page = doc.addPage([PW, PH]), y = PH - M;
    function newPage() { page = doc.addPage([PW, PH]); y = PH - M; }
    function draw(line, f, size, gap) {
      if (y < M + LH) newPage();
      page.drawText(cleanForPdf(line), { x: M, y: y, size: size || SIZE, font: f || font });
      y -= gap || LH;
    }
    wrapText(book.title, 60).forEach(function (l) { draw(l, bold, 20, 26); });
    if (book.creator) draw("by " + book.creator, font, 12, 20);
    y -= 10;
    book.chapters.forEach(function (ch, idx) {
      if (idx > 0) newPage();
      if (ch.title) { wrapText(ch.title, 70).forEach(function (l) { draw(l, bold, 15, 21); }); y -= 4; }
      ch.text.split("\n").forEach(function (para) {
        wrapText(para, 88).forEach(function (l) { draw(l); });
        y -= 6;
      });
    });
    return await doc.save();
  }

  // ═══════════ 5. PDF to Word (text-based DOCX) ═══════════
  // Added at Manu's direct request (2026-12-09): a TEXT-based converter.
  // Lines are rebuilt from word positions; a vertical gap of more than about
  // two line-heights starts a new paragraph; each PDF page ends with a page
  // break. No layout, fonts, images or tables are carried over — the page
  // copy says so, and scanned PDFs are pointed at the OCR tool first.
  function itemsToParagraphs(items) {
    var clean = (items || []).filter(function (it) { return it && String(it.str).trim() !== ""; })
      .map(function (it) { return { str: String(it.str), x: +it.x || 0, y: +it.y || 0, h: +it.h || 0 }; });
    if (!clean.length) return [];
    var heights = clean.map(function (it) { return it.h; }).filter(function (h) { return h > 0; }).sort(function (a, b) { return a - b; });
    var lineH = heights.length ? heights[Math.floor(heights.length / 2)] : 12;
    var sorted = clean.slice().sort(function (a, b) { return b.y - a.y || a.x - b.x; });
    var lines = [];
    sorted.forEach(function (it) {
      var line = lines[lines.length - 1];
      if (!line || Math.abs(line.y - it.y) > 3) { line = { y: it.y, items: [] }; lines.push(line); }
      line.items.push(it);
    });
    var paras = [], cur = "";
    lines.forEach(function (line, i) {
      var text = line.items.slice().sort(function (a, b) { return a.x - b.x; }).map(function (it) { return it.str.trim(); }).join(" ");
      if (i === 0) { cur = text; return; }
      var gap = lines[i - 1].y - line.y;
      if (gap > Math.max(18, lineH * 2)) { paras.push(cur); cur = text; }
      else if (/[-]$/.test(cur)) cur = cur.slice(0, -1) + text; // hyphenated word split across lines
      else cur += " " + text;
    });
    if (cur) paras.push(cur);
    return paras;
  }
  function docxDocumentXml(pages, title) {
    var body = [];
    if (title) body.push('<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t xml:space="preserve">' + escXml(title) + "</w:t></w:r></w:p>");
    (pages || []).forEach(function (paras, pi) {
      if (pi > 0) body.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
      (paras || []).forEach(function (p) {
        body.push('<w:p><w:r><w:t xml:space="preserve">' + escXml(p) + "</w:t></w:r></w:p>");
      });
    });
    body.push('<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body.join("") + "</w:body></w:document>";
  }
  // pages: array of paragraph-string arrays -> Promise<Uint8Array> (a real .docx)
  function makeDocx(pages, title) {
    if (!window.JSZip) return Promise.reject(new Error("JSZip failed to load."));
    var zip = new JSZip();
    zip.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
    zip.folder("_rels").file(".rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    var word = zip.folder("word");
    word.file("document.xml", docxDocumentXml(pages, title));
    word.file("styles.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:after="120" w:line="276"/></w:pPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="240" w:after="120"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style></w:styles>');
    word.folder("_rels").file("document.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
    return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  }

  TK.register("pdf-to-word", function (root) {
    var wrap = TK.el('<div><div class="dz"></div>' +
      '<div class="btn-row"><button type="button" class="btn primary go" disabled>Convert to Word (.docx)</button><span class="note stat"></span></div>' +
      '<div class="out"></div>' +
      '<p class="note"><strong>What this is:</strong> a text-based conversion. It rebuilds your PDF\'s words into editable Word paragraphs, one page break per PDF page. <strong>What it is not:</strong> a layout copy — fonts, columns, images and table grids do not carry over, and text in two-column layouts may read across the columns. A scanned PDF has no text layer at all: run it through the <a href="../ocr-image-to-text/">OCR tool</a> first, then paste the text into Word.</p></div>');
    root.appendChild(wrap);
    var stat = wrap.querySelector(".stat"), go = wrap.querySelector(".go"), out = wrap.querySelector(".out");
    var file = null;
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: ".pdf,application/pdf", label: "Drop one PDF to convert to Word", onFiles: function (fs) {
      file = fs[0]; go.disabled = false; out.innerHTML = "";
      stat.textContent = file.name + " (" + TK.fmtBytes(file.size) + ") ready.";
    } }));
    go.addEventListener("click", function () {
      if (!file) return;
      if (!window.pdfjsLib) { stat.textContent = "⚠ PDF.js failed to load."; return; }
      go.disabled = true; stat.textContent = "Extracting text…";
      file.arrayBuffer().then(function (ab) { return pdfjsLib.getDocument({ data: ab.slice(0) }).promise; }).then(function (doc) {
        var chain = Promise.resolve([]), i;
        for (i = 1; i <= doc.numPages; i++) (function (pno) {
          chain = chain.then(function (acc) {
            return doc.getPage(pno).then(function (page) {
              return page.getTextContent().then(function (tc) {
                acc.push(itemsToParagraphs(tc.items.map(function (it) { return { str: it.str, x: it.transform[4], y: it.transform[5], h: it.height }; })));
                stat.textContent = "Extracting text… page " + pno + "/" + doc.numPages;
                return acc;
              });
            });
          });
        })(i);
        return chain;
      }).then(function (pages) {
        var totalParas = pages.reduce(function (a, p) { return a + p.length; }, 0);
        if (!totalParas) {
          stat.textContent = "⚠ No text layer found in this PDF — it is probably a scan. Use the OCR tool first.";
          go.disabled = false;
          return;
        }
        var base = file.name.replace(/\.pdf$/i, "");
        return makeDocx(pages, "").then(function (bytes) {
          out.innerHTML = '<div class="btn-row"><button type="button" class="btn primary dl">Download .docx</button><span class="note">' + pages.length + " page(s) · " + totalParas + " paragraphs · " + TK.fmtBytes(bytes.length) + "</span></div>";
          out.querySelector(".dl").addEventListener("click", function () {
            TK.download(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), base + ".docx");
          });
          stat.textContent = "Done — check the document and reformat as needed.";
          go.disabled = false;
        });
      }).catch(function (e) { stat.textContent = "⚠ " + e.message; go.disabled = false; });
    });
  }, makeLogic(itemsToParagraphs, { itemsToParagraphs: itemsToParagraphs, makeDocx: makeDocx, docxDocumentXml: docxDocumentXml }));

  TK.register("epub-to-pdf", function (root) {
    var wrap = TK.el('<div><div class="dz"></div><div class="out"></div>' +
      '<p class="note">Chapters are extracted in the book\'s reading order and typeset as plain text. Images, decorative layouts and footnote links do not survive a text conversion, and DRM-locked books cannot be opened at all.</p></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: ".epub,application/epub+zip", label: "Drop one .epub ebook", onFiles: function (fs) {
      var file = fs[0], base = file.name.replace(/\.epub$/i, "");
      out.innerHTML = '<p class="note">Reading ' + TK.esc(file.name) + "…</p>";
      file.arrayBuffer().then(function (ab) { return parseEpub(new Uint8Array(ab)); }).then(function (book) {
        var words = book.chapters.reduce(function (a, c) { return a + c.words; }, 0);
        epubToPdf(book).then(function (bytes) {
          out.innerHTML = '<p><strong>' + TK.esc(book.title) + "</strong>" + (book.creator ? " — " + TK.esc(book.creator) : "") + "<br>" +
            book.chapters.length + " chapters · " + words.toLocaleString() + ' words</p>' +
            '<div class="btn-row"><button type="button" class="btn primary dlp">Download PDF</button>' +
            '<button type="button" class="btn ghost dlt">Download .txt</button></div>';
          out.querySelector(".dlp").addEventListener("click", function () { TK.download(new Blob([bytes], { type: "application/pdf" }), base + ".pdf"); });
          out.querySelector(".dlt").addEventListener("click", function () {
            TK.downloadText(book.title + "\n" + (book.creator ? "by " + book.creator + "\n" : "") + "\n" +
              book.chapters.map(function (c) { return (c.title ? c.title + "\n\n" : "") + c.text; }).join("\n\n"), base + ".txt");
          });
        });
      }).catch(function (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; });
    } }));
  }, makeLogic(parseEpub, { parseEpub: parseEpub, epubToPdf: epubToPdf, resolvePath: resolvePath }));

  // ═══════════ Batch 15 (converter matrix): spreadsheet pairs ═══════════
  // A small RFC 4180-style CSV reader: quoted fields, "" escapes, commas and
  // newlines inside quotes, CRLF or LF endings, optional BOM.
  function parseCsvText(text) {
    var s = String(text == null ? "" : text);
    if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1);
    var rows = [], row = [], field = "", inQ = false, i = 0;
    function endField() { row.push(field); field = ""; }
    function endRow() { endField(); rows.push(row); row = []; }
    while (i < s.length) {
      var ch = s[i];
      if (inQ) {
        if (ch === '"') {
          if (s[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQ = false; i++; continue;
        }
        field += ch; i++; continue;
      }
      if (ch === '"' && field === "") { inQ = true; i++; continue; }
      if (ch === ",") { endField(); i++; continue; }
      if (ch === "\r") { i++; continue; }
      if (ch === "\n") { endRow(); i++; continue; }
      field += ch; i++;
    }
    if (field !== "" || row.length) endRow();
    while (rows.length && rows[rows.length - 1].every(function (c) { return c === ""; })) rows.pop();
    if (!rows.length) throw new Error("No rows found in that CSV.");
    return rows;
  }
  function csvToSheetRows(text, asNumbers) {
    var rows = parseCsvText(text);
    if (asNumbers) rows = rows.map(function (row) {
      return row.map(function (c) { return /^-?\d+(\.\d+)?$/.test(c) ? Number(c) : c; });
    });
    return rows;
  }
  function csvTextToXlsx(text, asNumbers) {
    return makeXlsx([{ name: "Sheet1", rows: csvToSheetRows(text, asNumbers) }]);
  }
  function sheetsToCsvList(sheets) {
    return (sheets || []).map(function (s) { return { name: s.name, csv: gridToCsv(s.rows) }; });
  }
  function sheetsToHtmlTables(sheets) {
    var out = [];
    (sheets || []).forEach(function (sh) {
      out.push("<h3>" + escXml(sh.name) + "</h3>");
      out.push("<table>");
      (sh.rows || []).forEach(function (row, ri) {
        var tag = ri === 0 ? "th" : "td";
        out.push("<tr>" + (row || []).map(function (c) { return "<" + tag + ">" + escXml(c == null ? "" : String(c)) + "</" + tag + ">"; }).join("") + "</tr>");
      });
      out.push("</table>");
    });
    return out.join("\n");
  }
  function sheetsToHtmlDocument(sheets, title) {
    return ["<!DOCTYPE html>", '<html lang="en">', "<head>", '<meta charset="UTF-8">',
      "<title>" + escXml(title || "Spreadsheet") + "</title>",
      "<style>table{border-collapse:collapse;margin:0 0 24px}th,td{border:1px solid #999;padding:4px 8px;text-align:left}</style>",
      "</head>", "<body>", sheetsToHtmlTables(sheets), "</body>", "</html>"].join("\n");
  }
  function sheetsToJson(sheets) {
    var out = {};
    (sheets || []).forEach(function (sh) {
      var rows = sh.rows || [];
      if (!rows.length) { out[sh.name] = []; return; }
      var headers = rows[0].map(function (h, i) { return h == null || h === "" ? "col" + (i + 1) : String(h); });
      out[sh.name] = rows.slice(1).filter(function (r) { return (r || []).some(function (c) { return c !== "" && c != null; }); }).map(function (r) {
        var obj = {};
        headers.forEach(function (h, i) { obj[h] = r[i] === undefined ? "" : r[i]; });
        return obj;
      });
    });
    return out;
  }

  TK.register("excel-to-csv", function (root) {
    var wrap = TK.el('<div><div class="dz"></div><div class="out"></div>' +
      '<p class="note">CSV holds one sheet at a time — pick the sheet, check the preview, then download. Formula cells export the value Excel last calculated and saved, not the formula.</p></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", label: "Drop one .xlsx spreadsheet", onFiles: function (fs) {
      var file = fs[0];
      out.innerHTML = '<p class="note">Reading ' + TK.esc(file.name) + "…</p>";
      file.arrayBuffer().then(function (ab) { return parseXlsx(new Uint8Array(ab)); }).then(function (book) {
        var list = sheetsToCsvList(book.sheets);
        out.innerHTML = '<label class="fld"><span>Sheet</span><select class="sel">' +
          list.map(function (s, i) { return '<option value="' + i + '">' + TK.esc(s.name) + "</option>"; }).join("") + "</select></label>" +
          '<label class="fld"><span>CSV preview</span><textarea class="prev" rows="10" readonly></textarea></label>' +
          '<div class="btn-row"><button type="button" class="btn primary dl">Download .csv</button><span class="note stat"></span></div>';
        var sel = out.querySelector(".sel"), prev = out.querySelector(".prev"), stat = out.querySelector(".stat");
        function show() {
          var csv = list[+sel.value].csv;
          prev.value = csv;
          stat.textContent = csv ? (csv.split("\n").length + " rows") : "empty sheet";
        }
        sel.addEventListener("change", show); show();
        out.querySelector(".dl").addEventListener("click", function () {
          TK.downloadText(list[+sel.value].csv, file.name.replace(/\.xlsx$/i, "") + "-" + list[+sel.value].name.replace(/[^\w-]+/g, "-") + ".csv", "text/csv;charset=utf-8");
        });
      }).catch(function (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; });
    } }));
  }, makeLogic(parseXlsx, { parseXlsx: parseXlsx, sheetsToCsvList: sheetsToCsvList, gridToCsv: gridToCsv }));

  TK.register("excel-to-html", function (root) {
    var wrap = TK.el('<div><div class="dz"></div><div class="out"></div>' +
      '<p class="note">Every sheet becomes an HTML table with its first row as headers. Cell colours, number formats, charts and images are not carried over — the values are.</p></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", label: "Drop one .xlsx spreadsheet", onFiles: function (fs) {
      var file = fs[0], base = file.name.replace(/\.xlsx$/i, "");
      out.innerHTML = '<p class="note">Reading ' + TK.esc(file.name) + "…</p>";
      file.arrayBuffer().then(function (ab) { return parseXlsx(new Uint8Array(ab)); }).then(function (book) {
        var docHtml = sheetsToHtmlDocument(book.sheets, base);
        out.innerHTML = '<div class="preview">' + sheetsToHtmlTables(book.sheets) + "</div>" +
          '<label class="fld"><span>HTML — copy into your page or download it as a file</span><textarea class="code" rows="10" readonly></textarea></label>' +
          '<div class="btn-row"><button type="button" class="btn primary dl">Download .html</button><button type="button" class="btn ghost cp">Copy HTML</button></div>';
        out.querySelector(".code").value = docHtml;
        out.querySelector(".dl").addEventListener("click", function () { TK.downloadText(docHtml, base + ".html", "text/html;charset=utf-8"); });
        out.querySelector(".cp").addEventListener("click", function () { if (navigator.clipboard) { navigator.clipboard.writeText(docHtml); TK.toast("Copied to clipboard"); } });
      }).catch(function (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; });
    } }));
  }, makeLogic(parseXlsx, { parseXlsx: parseXlsx, sheetsToHtmlTables: sheetsToHtmlTables, sheetsToHtmlDocument: sheetsToHtmlDocument }));

  TK.register("csv-to-excel", function (root) {
    var wrap = TK.el('<div><div class="dz"></div>' +
      '<label class="chk"><input type="checkbox" class="nums" checked> Treat numbers as numbers, so Excel can calculate with them straight away</label>' +
      '<div class="out"></div>' +
      '<p class="note">Quoted fields, commas inside values and line breaks inside quotes are handled properly. The result is a real .xlsx with one sheet, built on your device.</p></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out"), nums = wrap.querySelector(".nums");
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: ".csv,text/csv", label: "Drop one .csv file", onFiles: function (fs) {
      var file = fs[0], base = file.name.replace(/\.csv$/i, "");
      out.innerHTML = '<p class="note">Converting ' + TK.esc(file.name) + "…</p>";
      file.text().then(function (text) {
        var rows = csvToSheetRows(text, nums.checked);
        return csvTextToXlsx(text, nums.checked).then(function (bytes) {
          out.innerHTML = '<div class="btn-row"><button type="button" class="btn primary dl">Download .xlsx</button><span class="note">' + rows.length + " rows × " + (rows[0] ? rows[0].length : 0) + " columns · " + TK.fmtBytes(bytes.length) + "</span></div>";
          out.querySelector(".dl").addEventListener("click", function () {
            TK.download(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), base + ".xlsx");
          });
        });
      }).catch(function (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; });
    } }));
  }, makeLogic(csvTextToXlsx, { csvTextToXlsx: csvTextToXlsx, parseCsvText: parseCsvText, csvToSheetRows: csvToSheetRows, makeXlsx: makeXlsx }));

  TK.register("excel-to-json", function (root) {
    var wrap = TK.el('<div><div class="dz"></div><div class="out"></div>' +
      '<p class="note">The first row of each sheet becomes the keys; every other row becomes one object. Formula cells export the value Excel last saved, not the formula.</p></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", label: "Drop one .xlsx spreadsheet", onFiles: function (fs) {
      var file = fs[0], base = file.name.replace(/\.xlsx$/i, "");
      out.innerHTML = '<p class="note">Reading ' + TK.esc(file.name) + "…</p>";
      file.arrayBuffer().then(function (ab) { return parseXlsx(new Uint8Array(ab)); }).then(function (book) {
        var json = JSON.stringify(sheetsToJson(book.sheets), null, 2);
        out.innerHTML = '<label class="fld"><span>JSON output</span><textarea class="code" rows="12" readonly></textarea></label>' +
          '<div class="btn-row"><button type="button" class="btn primary dl">Download .json</button><button type="button" class="btn ghost cp">Copy JSON</button></div>';
        out.querySelector(".code").value = json;
        out.querySelector(".dl").addEventListener("click", function () { TK.downloadText(json, base + ".json", "application/json;charset=utf-8"); });
        out.querySelector(".cp").addEventListener("click", function () { if (navigator.clipboard) { navigator.clipboard.writeText(json); TK.toast("Copied to clipboard"); } });
      }).catch(function (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; });
    } }));
  }, makeLogic(parseXlsx, { parseXlsx: parseXlsx, sheetsToJson: sheetsToJson }));
})();
