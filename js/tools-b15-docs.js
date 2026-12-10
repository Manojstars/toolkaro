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
        if (cell && typeof cell === "object" && cell.pct) out.push('<c r="' + ref + '" s="1"><v>' + (cell.v / 100) + "</v></c>");
        else if (typeof cell === "number" && isFinite(cell)) out.push('<c r="' + ref + '"><v>' + cell + "</v></c>");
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
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'];
    names.forEach(function (n, i) { ct.push('<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'); });
    ct.push("</Types>");
    zip.file("[Content_Types].xml", ct.join(""));
    zip.folder("_rels").file(".rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    var wb = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'];
    names.forEach(function (n, i) { wb.push('<sheet name="' + escXml(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'); });
    wb.push("</sheets></workbook>");
    var xl = zip.folder("xl");
    xl.file("styles.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>' +
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
      '<borders count="1"><border/></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>');
    xl.file("workbook.xml", wb.join(""));
    var rels = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'];
    names.forEach(function (n, i) { rels.push('<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'); });
    rels.push('<Relationship Id="rId' + (names.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>');
    rels.push("</Relationships>");
    xl.folder("_rels").file("workbook.xml.rels", rels.join(""));
    var ws = xl.folder("worksheets");
    sheets.forEach(function (s, i) { ws.file("sheet" + (i + 1) + ".xml", sheetXml(s.rows)); });
    return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  }
  function gridToCsv(rows) {
    return (rows || []).map(function (row) {
      return (row || []).map(function (cell) {
        var s = cell === null || cell === undefined ? "" : (cell && typeof cell === "object" && cell.pct ? cell.v + "%" : String(cell));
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
  // Codepoints beyond Latin-1 that WinAnsi (CP1252) CAN encode — pdf-lib maps
  // them to the right bytes, so they must survive cleaning untouched.
  var WINANSI_EXTRA = {};
  [0x20AC, 0x201A, 0x0192, 0x201E, 0x2026, 0x2020, 0x2021, 0x02C6, 0x2030, 0x0160, 0x2039, 0x0152, 0x017D, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014, 0x02DC, 0x2122, 0x0161, 0x203A, 0x0153, 0x017E, 0x0178].forEach(function (cp) { WINANSI_EXTRA[String.fromCharCode(cp)] = 1; });
  function cleanForPdf(s) { // WinAnsi-safe: keep Latin-1 + CP1252 punctuation, map the rupee sign to "Rs.", "?" for the rest
    return String(s == null ? "" : s).replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, function (ch) { return ch === "\u20B9" ? "Rs." : (WINANSI_EXTRA[ch] ? ch : "?"); });
  }

  // ═══════════ 1. PDF to Excel ═══════════
  // items: [{str, x, y, w}] in PDF points (y up from bottom). Returns rows of cells.
  // REBUILT (audit Judge A): column detection is per row-band, never per page.
  // (1) The page is segmented into blocks at large vertical gaps.
  // (2) Inside a block, columns come from x-start positions that recur across
  //     rows (clustered within 4pt) — never from merging item intervals, so one
  //     full-width line can no longer bridge every column into one.
  // (3) A row whose single item spans >80% of the block width is a title row:
  //     emitted as its own row and excluded from column inference.
  // (4) Numbers parse "1,050", "(42)" negatives and trailing "%" (stored as a
  //     real percent-formatted cell by the XLSX writer).
  function parseCellValue(v) {
    var t = String(v == null ? "" : v).trim();
    if (!t) return "";
    var pct = false, neg = false;
    if (/%$/.test(t)) { pct = true; t = t.slice(0, -1).trim(); }
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1).trim(); }
    if (/^-?[\d,]+(\.\d+)?$/.test(t)) {
      var n = Number(t.replace(/,/g, ""));
      if (isFinite(n)) { if (neg) n = -n; return pct ? { v: n, pct: true } : n; }
    }
    return v;
  }
  function itemsToGrid(items, opts) {
    opts = opts || {};
    var rowTol = opts.rowTol != null ? opts.rowTol : 3;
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
    rows.forEach(function (r) { r.items.sort(function (a, b) { return a.x - b.x; }); });
    // blocks: split where the vertical gap dwarfs the typical line gap
    var gaps = [];
    for (var gi = 1; gi < rows.length; gi++) gaps.push(rows[gi - 1].y - rows[gi].y);
    var posGaps = gaps.filter(function (g) { return g > 0; }).sort(function (a, b) { return a - b; });
    var medGap = posGaps.length ? posGaps[Math.floor(posGaps.length / 2)] : 14;
    var splitAt = Math.max(30, medGap * 2.2);
    var blocks = [], curBlock = [];
    rows.forEach(function (r, i) {
      if (i > 0 && rows[i - 1].y - r.y > splitAt && curBlock.length) { blocks.push(curBlock); curBlock = []; }
      curBlock.push(r);
    });
    if (curBlock.length) blocks.push(curBlock);
    var grid = [];
    blocks.forEach(function (block) {
      var minX = Infinity, maxX = -Infinity;
      block.forEach(function (r) { r.items.forEach(function (it) { if (it.x < minX) minX = it.x; if (it.x + it.w > maxX) maxX = it.x + it.w; }); });
      var blockW = maxX - minX;
      function isTitleRow(r) { return r.items.length === 1 && blockW > 0 && r.items[0].w > 0.8 * blockW; }
      var dataRows = block.filter(function (r) { return !isTitleRow(r); });
      // recurring x-starts across the data rows
      var clusters = [];
      dataRows.forEach(function (r) { r.items.forEach(function (it) {
        var c = null;
        for (var k = 0; k < clusters.length; k++) if (Math.abs(clusters[k].x - it.x) <= 4) { c = clusters[k]; break; }
        if (!c) { c = { x: it.x, n: 0 }; clusters.push(c); }
        c.n++;
      }); });
      clusters.sort(function (a, b) { return a.x - b.x; });
      var need = Math.min(3, dataRows.length);
      var cols = clusters.filter(function (c) { return c.n >= need; }).map(function (c) { return c.x; });
      if (!cols.length && clusters.length) cols = clusters.map(function (c) { return c.x; });
      block.forEach(function (r) {
        if (isTitleRow(r)) { grid.push([parseCellValue(r.items[0].str.trim())]); return; }
        if (!cols.length) { grid.push([parseCellValue(r.items.map(function (it) { return it.str.trim(); }).join(" "))]); return; }
        var cells = [];
        r.items.forEach(function (it) {
          var ci = 0;
          for (var k = 0; k < cols.length; k++) { if (it.x >= cols[k] - 4) ci = k; else break; }
          cells[ci] = cells[ci] ? cells[ci] + " " + it.str.trim() : it.str.trim();
        });
        var out = [];
        for (var k2 = 0; k2 < cols.length; k2++) out.push(parseCellValue(cells[k2] || ""));
        grid.push(out);
      });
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
                var items = tc.items.map(function (it) { return { str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: it.height }; });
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
            (pages[0] || []).slice(0, 8).map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + TK.esc(c && typeof c === "object" && c.pct ? c.v + "%" : c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>";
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
    // styles.xml: map each cell style index to a number-format kind so date
    // serials and percents export as dates / percents, not raw numbers.
    var styleKinds = [];
    var stylesFile = zip.file("xl/styles.xml");
    if (stylesFile) {
      try {
        var stDoc = parseXml(await stylesFile.async("string"));
        var customFmts = {};
        var nfEls = stDoc.getElementsByTagName("numFmt");
        for (var nfi = 0; nfi < nfEls.length; nfi++) customFmts[nfEls[nfi].getAttribute("numFmtId")] = nfEls[nfi].getAttribute("formatCode") || "";
        var DATE_IDS = { 14: 1, 15: 1, 16: 1, 17: 1, 18: 1, 19: 1, 20: 1, 21: 1, 22: 1, 27: 1, 28: 1, 29: 1, 30: 1, 31: 1, 32: 1, 33: 1, 34: 1, 35: 1, 36: 1, 45: 1, 46: 1, 47: 1, 50: 1, 57: 1 };
        var xfs = stDoc.getElementsByTagName("cellXfs")[0];
        if (xfs) {
          var xfEls = xfs.getElementsByTagName("xf");
          for (var xfi = 0; xfi < xfEls.length; xfi++) {
            var fmtId = xfEls[xfi].getAttribute("numFmtId") || "0";
            var code = customFmts[fmtId] || "";
            if (DATE_IDS[fmtId] || (/[ymdh]/i.test(code) && /[mdy]/i.test(code) && !/%/.test(code))) styleKinds.push("date");
            else if (fmtId === "9" || fmtId === "10" || /%/.test(code)) styleKinds.push("pct");
            else styleKinds.push("");
          }
        }
      } catch (e) { styleKinds = []; }
    }
    function serialToDate(v) {
      var ms = Math.round((v - 25569) * 86400 * 1000); // Excel serial -> Unix (1899-12-30 epoch, leap-bug compensated)
      var d = new Date(ms);
      if (isNaN(d.getTime())) return v;
      function p2(n) { return ("0" + n).slice(-2); }
      var base = d.getUTCFullYear() + "-" + p2(d.getUTCMonth() + 1) + "-" + p2(d.getUTCDate());
      if (v % 1 !== 0) base += " " + p2(d.getUTCHours()) + ":" + p2(d.getUTCMinutes());
      return base;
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
          // Preserve blank rows: honour the row's own r="…" index.
          var rAttr = parseInt(rowEls[ri].getAttribute("r"), 10);
          if (rAttr && rAttr > 1) while (rows.length < rAttr - 1) rows.push([]);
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
            else {
              var sIdx = c.getAttribute("s"), kind = sIdx != null && sIdx !== "" ? styleKinds[parseInt(sIdx, 10)] || "" : "";
              if (v === "") val = "";
              else if (kind === "date" && !isNaN(Number(v))) val = serialToDate(Number(v));
              else if (kind === "pct" && !isNaN(Number(v))) { var pv = Math.round(Number(v) * 100 * 100) / 100; val = pv + "%"; }
              else if (/^-?\d{16,}$/.test(v)) val = v; // beyond float precision: keep the exact digits as text
              else val = isNaN(Number(v)) ? v : Number(v);
            }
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
      var wide = ncols > 6;
      var pageW = wide ? PH : PW, pageH = wide ? PW : PH;
      var widths = maxLen.map(function (L) { return Math.max(28, (pageW - 2 * M) * Math.max(L, 3) / totalLen); });
      var rowH = size + 6;
      var page = doc.addPage([pageW, pageH]), y = pageH - M;
      page.drawText(cleanForPdf(title ? title + " — " + sheet.name : sheet.name), { x: M, y: y, size: 13, font: bold });
      y -= 22;
      rows.forEach(function (r, ri) {
        if (y < M + rowH) { page = doc.addPage([pageW, pageH]); y = pageH - M; }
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
      if (blocks.length) blocks.forEach(function (b) {
        // Skip a block nested inside another matched block (<li><p>…</p></li>
        // would otherwise be extracted twice).
        if (b.parentElement && b.parentElement.closest("p, h1, h2, h3, h4, h5, h6, li, blockquote")) return;
        var t = (b.textContent || "").replace(/\s+/g, " ").trim(); if (t) paras.push(t);
      });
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
      var chLines = ch.text.split("\n");
      if (ch.title && chLines.length && chLines[0].trim() === ch.title.trim()) chLines = chLines.slice(1); // heading already drawn above
      chLines.forEach(function (para) {
        wrapText(para, 88).forEach(function (l) { draw(l); });
        y -= 6;
      });
    });
    return await doc.save();
  }

  // ═══════════ 5. PDF to Word (text-based DOCX) ═══════════
  // REBUILT (audit Judge A §4, minimum viable rebuild items 1-5):
  // (1) column segmentation via a persistent vertical whitespace gutter —
  //     each column is read top-to-bottom before the next;
  // (2) heading detection from font size: >=1.7x body mode -> Heading 1,
  //     >=1.3x -> Heading 2 (the h field PDF.js supplies);
  // (3) real <w:tbl> tables via recurring row/column grouping;
  // (4) bullet / numbered lines become ListBullet paragraphs;
  // (5) paragraph splitting uses the body-height MODE, not a median that
  //     headings inflate.
  function cleanItems(items) {
    return (items || []).filter(function (it) { return it && String(it.str).trim() !== ""; })
      .map(function (it) {
        var w = +it.w;
        return { str: String(it.str), x: +it.x || 0, y: +it.y || 0, h: +it.h || 0, w: isFinite(w) && w > 0 ? w : String(it.str).length * 5 };
      });
  }
  function makeLine(items, y) {
    var line = { y: y, h: 0, items: items.slice().sort(function (a, b) { return a.x - b.x; }) };
    line.items.forEach(function (it) { if (it.h > line.h) line.h = it.h; });
    line.x = line.items.length ? line.items[0].x : 0;
    line.endX = line.items.length ? Math.max.apply(null, line.items.map(function (it) { return it.x + it.w; })) : 0;
    line.text = line.items.map(function (it) { return it.str.trim(); }).join(" ");
    return line;
  }
  function groupItemsByY(items) {
    var sorted = items.slice().sort(function (a, b) { return b.y - a.y || a.x - b.x; });
    var groups = [];
    sorted.forEach(function (it) {
      var g = groups[groups.length - 1];
      if (!g || Math.abs(g.y - it.y) > 3) { g = { y: it.y, items: [] }; groups.push(g); }
      g.items.push(it);
    });
    return groups;
  }
  // Find a persistent vertical gutter: an x-band (from the union of item
  // spans) at least 20pt wide that no item crosses, with whole lines of
  // items on both sides. Returns the gutter centre or null.
  function findGutter(items) {
    var groups = groupItemsByY(items);
    if (groups.length < 2) return null;
    var minX = Math.min.apply(null, items.map(function (it) { return it.x; }));
    var maxEnd = Math.max.apply(null, items.map(function (it) { return it.x + it.w; }));
    var contentW = Math.max(1, maxEnd - minX);
    // Extra-wide items (page titles, banner headings) span any gutter by
    // design — they are band separators, so they must not bridge the span
    // union or count as crossing it.
    function usable(it) { return it.w <= contentW * 0.75; }
    var spans = items.filter(usable).map(function (it) { return [it.x, it.x + it.w]; }).sort(function (a, b) { return a[0] - b[0]; });
    var union = [];
    spans.forEach(function (sp) {
      var last = union[union.length - 1];
      if (!last || sp[0] > last[1]) union.push([sp[0], sp[1]]);
      else if (sp[1] > last[1]) last[1] = sp[1];
    });
    for (var i = 1; i < union.length; i++) {
      var g0 = union[i - 1][1], g1 = union[i][0];
      if (g1 - g0 < 20) continue;
      var leftLines = 0, rightLines = 0, crossed = false;
      groups.forEach(function (g) {
        var hasL = false, hasR = false;
        g.items.forEach(function (it) {
          if (!usable(it)) return;
          if (it.x < g1 - 2 && it.x + it.w > g0 + 2) crossed = true; // intrudes into the band
          if (it.x + it.w <= g0 + 2) hasL = true;
          if (it.x >= g1 - 2) hasR = true;
        });
        // A paired column line has items on BOTH sides and counts for both.
        if (hasL) leftLines++;
        if (hasR) rightLines++;
      });
      if (!crossed && leftLines >= 2 && rightLines >= 2) return (g0 + g1) / 2;
    }
    return null;
  }
  // Reorder a run of visual lines for column reading: when a gutter splits
  // the run, each band between separator lines (full-width lines and heading
  // lines) is read down the left column, then down the right.
  function segmentLines(lines) {
    var items = [];
    lines.forEach(function (l) { l.items.forEach(function (it) { items.push(it); }); });
    var gutter = findGutter(items);
    if (gutter == null) return lines;
    var bodyH = bodyModeHeight(lines);
    var out = [], band = [];
    function flushBand() {
      band.forEach(function (e) { if (e.side < 0) out.push(e.line); });
      band.forEach(function (e) { if (e.side > 0) out.push(e.line); });
      band = [];
    }
    lines.forEach(function (l) {
      var spanning = l.items.some(function (it) { return it.x < gutter && it.x + it.w > gutter; });
      var isHeadingLine = bodyH > 0 && l.h >= bodyH * 1.3;
      if (spanning || isHeadingLine) { flushBand(); out.push(l); return; }
      var left = l.items.filter(function (it) { return it.x + it.w <= gutter; });
      var right = l.items.filter(function (it) { return it.x >= gutter; });
      if (!left.length && !right.length) { flushBand(); out.push(l); return; }
      if (left.length) band.push({ side: -1, line: left.length === l.items.length ? l : makeLine(left, l.y) });
      if (right.length) band.push({ side: 1, line: right.length === l.items.length ? l : makeLine(right, l.y) });
    });
    flushBand();
    out.gutterFound = true;
    return out;
  }
  function groupItemLines(items) {
    var groups = groupItemsByY(cleanItems(items));
    return segmentLines(groups.map(function (g) { return makeLine(g.items, g.y); }));
  }
  function bodyModeHeight(lines) {
    var counts = {}, best = 0, mode = 12;
    lines.forEach(function (l) {
      if (!(l.h > 0)) return;
      var k = Math.round(l.h);
      counts[k] = (counts[k] || 0) + 1;
      // Ties go to the SMALLER height: body text is the small, common size —
      // on a short page a heading must not win the mode on a 1-1 tie.
      if (counts[k] > best || (counts[k] === best && k < mode)) { best = counts[k]; mode = k; }
    });
    return mode;
  }
  // A run of >=3 lines, each with >=2 items whose x-starts recur, is a table.
  function detectTableRows(lines) {
    var starts = {}, total = {};
    lines.forEach(function (l) {
      var seen = {};
      l.items.forEach(function (it) { var k = Math.round(it.x / 4); if (!seen[k]) { starts[k] = (starts[k] || 0) + 1; seen[k] = 1; } });
    });
    function isTableLine(l) {
      if (l.items.length < 2) return false;
      var hits = 0;
      l.items.forEach(function (it) { if ((starts[Math.round(it.x / 4)] || 0) >= 3) hits++; });
      return hits >= 2;
    }
    var map = {}, i = 0;
    while (i < lines.length) {
      if (!isTableLine(lines[i])) { i++; continue; }
      var j = i;
      while (j < lines.length && isTableLine(lines[j])) j++;
      if (j - i >= 3) {
        // Two text columns also look like a 2-column grid. Tell them apart:
        // a run with exactly two recurring x-starts whose items are wide
        // (long text lines, not short cells) is a column layout, not a table.
        var startKeys = {}, widthSum = 0, widthN = 0;
        for (var k = i; k < j; k++) lines[k].items.forEach(function (it) {
          if ((starts[Math.round(it.x / 4)] || 0) >= 3) startKeys[Math.round(it.x / 4)] = 1;
          widthSum += it.w; widthN++;
        });
        var isTextColumns = Object.keys(startKeys).length === 2 && widthN > 0 && (widthSum / widthN) > 70;
        if (!isTextColumns) for (var m = i; m < j; m++) map[m] = true;
      }
      i = Math.max(j, i + 1);
    }
    return map;
  }
  function linesToTable(lines) {
    var cols = [];
    lines.forEach(function (l) { l.items.forEach(function (it) {
      var c = null;
      for (var k = 0; k < cols.length; k++) if (Math.abs(cols[k] - it.x) <= 4) { c = k; break; }
      if (c == null) { cols.push(it.x); cols.sort(function (a, b) { return a - b; }); }
    }); });
    return lines.map(function (l) {
      var cells = [];
      l.items.forEach(function (it) {
        var ci = 0;
        for (var k = 0; k < cols.length; k++) { if (it.x >= cols[k] - 4) ci = k; else break; }
        cells[ci] = cells[ci] ? cells[ci] + " " + it.str.trim() : it.str.trim();
      });
      var out = [];
      for (var k2 = 0; k2 < cols.length; k2++) out.push(cells[k2] || "");
      return out;
    });
  }
  function itemsToBlocks(items) {
    var visual = groupItemsByY(cleanItems(items)).map(function (g) { return makeLine(g.items, g.y); });
    if (!visual.length) return [];
    var bodyH = bodyModeHeight(visual);
    // Tables are detected on the VISUAL lines first: a table's rows share
    // y-positions across its columns, so column segmentation must not get
    // to them first. The runs between table lines are then reordered for
    // column reading.
    var tableMap = detectTableRows(visual);
    var tableLines = new Set(visual.filter(function (l, i) { return tableMap[i]; }));
    var lines = [], buf = [];
    function flushBuf() {
      if (!buf.length) return;
      var seg = segmentLines(buf);
      if (seg.gutterFound) lines.gutterFound = true;
      seg.forEach(function (l) { lines.push(l); });
      buf = [];
    }
    visual.forEach(function (l) {
      if (tableLines.has(l)) { flushBuf(); lines.push(l); }
      else buf.push(l);
    });
    flushBuf();
    var leftMargin = 0;
    (function () { var counts = {}; lines.forEach(function (l) { var k = Math.round(l.x); counts[k] = (counts[k] || 0) + 1; }); var best = 0; Object.keys(counts).forEach(function (k) { if (counts[k] > best) { best = counts[k]; leftMargin = +k; } }); })();
    var blocks = [], cur = null;
    function flush() { if (cur) { blocks.push({ type: "para", text: cur }); cur = null; } }
    var prevY = null, done = new Set();
    lines.forEach(function (line, i) {
      if (done.has(line)) return;
      if (tableLines.has(line)) {
        flush();
        var run = [line];
        var j = i + 1;
        while (j < lines.length && tableLines.has(lines[j])) { run.push(lines[j]); done.add(lines[j]); j++; }
        blocks.push({ type: "table", rows: linesToTable(run) });
        prevY = line.y;
        return;
      }
      var ratio = bodyH > 0 && line.h > 0 ? line.h / bodyH : 1;
      if (ratio >= 1.3) { // heading line: always its own block
        flush();
        blocks.push({ type: "heading", level: ratio >= 1.7 ? 1 : 2, text: line.text });
        prevY = line.y; return;
      }
      var bullet = line.text.match(/^[\u2022\u00B7\-]\s+(.*)$/) || line.text.match(/^\d{1,3}[.)]\s+(.*)$/);
      if (bullet) { flush(); blocks.push({ type: "list", text: bullet[1] }); prevY = line.y; return; }
      // Hanging indent: a line set a little in from the page's dominant left
      // margin (14-40pt — a bullet's indent, not another column, which sits
      // much further right) and not part of a table reads as a list item.
      if (line.x - leftMargin >= 14 && line.x - leftMargin <= 40 && line.items.length <= 6) { flush(); blocks.push({ type: "list", text: line.text }); prevY = line.y; return; }
      var gap = prevY != null ? prevY - line.y : 0;
      if (cur == null) cur = line.text;
      else if (prevY != null && line.y > prevY + 3) { flush(); cur = line.text; } // reading order jumped back up the page (next column) — never merge across it
      else if (gap > Math.max(18, bodyH * 1.8)) { flush(); cur = line.text; }
      else if (/[-]$/.test(cur)) cur = cur.slice(0, -1) + line.text; // hyphenated word split across lines
      else cur += " " + line.text;
      prevY = line.y;
    });
    flush();
    return blocks;
  }
  function itemsToParagraphs(items) {
    return itemsToBlocks(items).map(function (b) {
      if (b.type === "table") return b.rows.map(function (r) { return r.join(" "); }).join("\n");
      return b.text;
    });
  }
  function blockToDocxXml(b) {
    if (typeof b === "string") b = { type: "para", text: b };
    if (b.type === "heading") return '<w:p><w:pPr><w:pStyle w:val="Heading' + (b.level === 2 ? 2 : 1) + '"/></w:pPr><w:r><w:t xml:space="preserve">' + escXml(b.text) + "</w:t></w:r></w:p>";
    if (b.type === "list") return '<w:p><w:pPr><w:pStyle w:val="ListBullet"/></w:pPr><w:r><w:t xml:space="preserve">' + escXml(b.text) + "</w:t></w:r></w:p>";
    if (b.type === "table") {
      var tbl = ['<w:tbl><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4"/><w:left w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:right w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4"/><w:insideV w:val="single" w:sz="4"/></w:tblBorders></w:tblPr>'];
      b.rows.forEach(function (row, ri) {
        tbl.push("<w:tr>" + row.map(function (cell) {
          return '<w:tc><w:p><w:r>' + (ri === 0 ? "<w:rPr><w:b/></w:rPr>" : "") + '<w:t xml:space="preserve">' + escXml(cell) + "</w:t></w:r></w:p></w:tc>";
        }).join("") + "</w:tr>");
      });
      tbl.push("</w:tbl>");
      return tbl.join("");
    }
    return '<w:p><w:r><w:t xml:space="preserve">' + escXml(b.text) + "</w:t></w:r></w:p>";
  }
  function docxDocumentXml(pages, title) {
    var body = [];
    if (title) body.push('<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t xml:space="preserve">' + escXml(title) + "</w:t></w:r></w:p>");
    (pages || []).forEach(function (blocks, pi) {
      if (pi > 0) body.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
      (blocks || []).forEach(function (b) { body.push(blockToDocxXml(b)); });
    });
    body.push('<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body.join("") + "</w:body></w:document>";
  }
  // pages: array of block arrays (strings are accepted as plain paragraphs) -> Promise<Uint8Array>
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
      '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="240" w:after="120"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="200" w:after="100"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="ListBullet"><w:name w:val="List Bullet"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:style></w:styles>');
    word.folder("_rels").file("document.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
    return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  }

  TK.register("pdf-to-word", function (root) {
    var wrap = TK.el('<div><div class="dz"></div>' +
      '<div class="btn-row"><button type="button" class="btn primary go" disabled>Convert to Word (.docx)</button><span class="note stat"></span></div>' +
      '<div class="out"></div>' +
      '<p class="note"><strong>What this is:</strong> a text-based conversion that rebuilds structure — large lines become Word headings, two-column pages are read down each column, bullet lines become a real Word list, and grid-like tables become real Word tables. <strong>What it is not:</strong> a layout copy — exact fonts, images and merged-cell table designs do not carry over. A scanned PDF has no text layer at all: run it through the <a href="../ocr-image-to-text/">OCR tool</a> first, then paste the text into Word.</p></div>');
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
                acc.push(itemsToBlocks(tc.items.map(function (it) { return { str: it.str, x: it.transform[4], y: it.transform[5], h: it.height, w: it.width }; })));
                stat.textContent = "Extracting text… page " + pno + "/" + doc.numPages;
                return acc;
              });
            });
          });
        })(i);
        return chain;
      }).then(function (pages) {
        var totalParas = pages.reduce(function (a, p) { return a + p.length; }, 0);
        var totalTables = pages.reduce(function (a, p) { return a + p.filter(function (b) { return b && b.type === "table"; }).length; }, 0);
        if (!totalParas) {
          stat.textContent = "⚠ No text layer found in this PDF — it is probably a scan. Use the OCR tool first.";
          go.disabled = false;
          return;
        }
        var base = file.name.replace(/\.pdf$/i, "");
        return makeDocx(pages, "").then(function (bytes) {
          out.innerHTML = '<div class="btn-row"><button type="button" class="btn primary dl">Download .docx</button><span class="note">' + pages.length + " page(s) · " + totalParas + " blocks" + (totalTables ? " · " + totalTables + " table(s)" : "") + " · " + TK.fmtBytes(bytes.length) + "</span></div>";
          out.querySelector(".dl").addEventListener("click", function () {
            TK.download(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), base + ".docx");
          });
          stat.textContent = "Done — check the document and reformat as needed.";
          go.disabled = false;
        });
      }).catch(function (e) { stat.textContent = "⚠ " + e.message; go.disabled = false; });
    });
  }, makeLogic(itemsToParagraphs, { itemsToParagraphs: itemsToParagraphs, itemsToBlocks: itemsToBlocks, makeDocx: makeDocx, docxDocumentXml: docxDocumentXml }));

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
      // Round-trip rule: only convert when the number prints back identically,
      // so zero-padded codes like "007" and exponents like "1e5" stay text.
      return row.map(function (c) { return c !== "" && String(Number(c)) === c ? Number(c) : c; });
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
      var seenH = {};
      var headers = rows[0].map(function (h, i) {
        var name = h == null || h === "" ? "col" + (i + 1) : String(h);
        if (seenH[name]) { seenH[name]++; name = name + " (" + seenH[name] + ")"; } else seenH[name] = 1;
        return name;
      });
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
      '<label class="chk"><input type="checkbox" class="nums"> Treat numbers as numbers, so Excel can calculate with them straight away (codes like 007 always stay text)</label>' +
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
