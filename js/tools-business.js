// Business tools: invoice generator, QR codes, Code 39 barcodes.
(function () {
  "use strict";

  // ── Invoice ────────────────────────────────────────────────
  TK.register("invoice-generator", function (root) {
    var wrap = TK.el('<div class="invoice-tool">' +
      '<div class="calc-fields">' +
      '<label class="fld"><span>Your business name</span><input class="f-biz" value="My Business"></label>' +
      '<label class="fld"><span>Your GSTIN</span><input class="f-gstin" value=""></label>' +
      '<label class="fld"><span>Your business address</span><input class="f-bizaddr" value=""></label>' +
      '<label class="fld"><span>Invoice number</span><input class="f-num" value="INV-001"></label>' +
      '<label class="fld"><span>Bill to (client)</span><input class="f-client" value="Client name"></label>' +
      '<label class="fld"><span>Client address</span><input class="f-clientaddr" value=""></label>' +
      '<label class="fld"><span>Client GSTIN</span><input class="f-clientgstin" value=""></label>' +
      '<label class="fld"><span>Invoice date</span><input type="date" class="f-date"></label>' +
      '<label class="fld"><span>Due date</span><input type="date" class="f-due"></label>' +
      '<label class="fld"><span>Tax rate % (GST, applied per item)</span><input type="number" class="f-tax" value="18" min="0" step="0.5"></label>' +
      '<label class="fld"><span>Tax split</span><select class="f-taxmode"><option value="cgst">Intra-state — CGST + SGST</option><option value="igst">Inter-state — IGST</option></select></label>' +
      '<label class="fld"><span>Bank / payment details</span><input class="f-bank" value=""></label>' +
      '<label class="fld"><span>Currency symbol</span><input class="f-cur" value="₹"></label></div>' +
      '<div class="items"></div>' +
      '<div class="btn-row"><button type="button" class="btn add">+ Add item</button></div>' +
      '<div class="invoice-preview"></div>' +
      '<div class="btn-row"><button type="button" class="btn primary print">🖨 Print / Save as PDF</button></div></div>');
    root.appendChild(wrap);
    wrap.querySelector(".f-date").value = new Date().toISOString().slice(0, 10);
    var itemsWrap = wrap.querySelector(".items"), prev = wrap.querySelector(".invoice-preview");
    function addItem(desc, qty, rate) {
      var row = TK.el('<div class="btn-row item-row"><input class="i-desc grow" placeholder="Description" value="' + TK.esc(desc || "") + '">' +
        '<input class="i-hsn" placeholder="HSN/SAC" value="" aria-label="HSN or SAC code" style="max-width:110px">' +
        '<input class="i-qty" type="number" value="' + (qty || 1) + '" min="0" step="any" aria-label="Quantity">' +
        '<input class="i-rate" type="number" value="' + (rate || 0) + '" min="0" step="any" aria-label="Rate">' +
        '<button type="button" class="btn ghost i-del" aria-label="Remove item">✕</button></div>');
      row.querySelector(".i-del").addEventListener("click", function () { row.remove(); render(); });
      row.querySelectorAll("input").forEach(function (i) { i.addEventListener("input", render); });
      itemsWrap.appendChild(row);
    }
    function money(n) { return wrap.querySelector(".f-cur").value + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 }); }
    function render() {
      var rows = [], subtotal = 0;
      itemsWrap.querySelectorAll(".item-row").forEach(function (r) {
        var d = r.querySelector(".i-desc").value, hsn = r.querySelector(".i-hsn").value, q = parseFloat(r.querySelector(".i-qty").value) || 0, rate = parseFloat(r.querySelector(".i-rate").value) || 0;
        var amt = q * rate; subtotal += amt;
        rows.push({ d: d, hsn: hsn, q: q, rate: rate, amt: amt });
      });
      var taxRate = parseFloat(wrap.querySelector(".f-tax").value) || 0;
      var tax = subtotal * taxRate / 100, total = subtotal + tax;
      var igstMode = wrap.querySelector(".f-taxmode").value === "igst";
      var words = "";
      try { if (window.TKB2 && TKB2.C && TKB2.C.numberWords) words = TKB2.C.numberWords(Math.round(total)); } catch (e) { words = ""; }
      var val = function (cls) { var e = wrap.querySelector(cls); return e ? e.value : ""; };
      prev.innerHTML = '<div class="invoice-doc" id="invoiceDoc">' +
        '<div class="inv-head"><h2>' + TK.esc(wrap.querySelector(".f-biz").value || "Invoice") + "</h2><div><strong>Tax Invoice</strong> " + TK.esc(wrap.querySelector(".f-num").value) + "<br>" + TK.esc(wrap.querySelector(".f-date").value) + (val(".f-due") ? "<br>Due: " + TK.esc(val(".f-due")) : "") + "</div></div>" +
        (val(".f-bizaddr") ? "<p>" + TK.esc(val(".f-bizaddr")) + "</p>" : "") +
        (val(".f-gstin") ? "<p><strong>Seller GSTIN:</strong> " + TK.esc(val(".f-gstin")) + "</p>" : "") +
        "<p><strong>Bill to:</strong> " + TK.esc(wrap.querySelector(".f-client").value) + (val(".f-clientaddr") ? "<br>" + TK.esc(val(".f-clientaddr")) : "") + (val(".f-clientgstin") ? "<br><strong>Buyer GSTIN:</strong> " + TK.esc(val(".f-clientgstin")) : "") + "</p>" +
        '<table class="inv-table"><thead><tr><th>Description</th><th>HSN/SAC</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>' +
        rows.map(function (r) { return "<tr><td>" + TK.esc(r.d || "—") + "</td><td>" + TK.esc(r.hsn || "—") + "</td><td>" + r.q + "</td><td>" + money(r.rate) + "</td><td>" + money(r.amt) + "</td></tr>"; }).join("") +
        '</tbody></table><div class="inv-totals"><p>Subtotal: ' + money(subtotal) + "</p>" +
        (igstMode ? "<p>IGST (" + taxRate + "%): " + money(tax) + "</p>" : "<p>CGST (" + (taxRate / 2) + "%): " + money(tax / 2) + "</p><p>SGST (" + (taxRate / 2) + "%): " + money(tax / 2) + "</p>") +
        "<p class='inv-total'>Total: " + money(total) + "</p></div>" +
        (words ? "<p>Amount in words: " + TK.esc(words) + " only.</p>" : "") +
        (val(".f-bank") ? "<p><strong>Payment details:</strong> " + TK.esc(val(".f-bank")) + "</p>" : "") + "</div>";
    }
    wrap.querySelector(".add").addEventListener("click", function () { addItem("", 1, 0); render(); });
    wrap.querySelectorAll(".f-biz,.f-gstin,.f-bizaddr,.f-num,.f-client,.f-clientaddr,.f-clientgstin,.f-date,.f-due,.f-tax,.f-taxmode,.f-bank,.f-cur").forEach(function (i) { i.addEventListener("input", render); i.addEventListener("change", render); });
    wrap.querySelector(".print").addEventListener("click", function () {
      document.body.classList.add("printing-invoice");
      window.print();
      setTimeout(function () { document.body.classList.remove("printing-invoice"); }, 500);
    });
    addItem("Consulting services", 1, 5000);
    addItem("Support & maintenance", 2, 1500);
    render();
  }, null);

  // ── QR code (vendored qrcode-generator) ─────────────────────
  TK.register("qr-generator", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Link or text for the QR code</span><input class="data" value="https://example.com"></label>' +
      '<label class="fld"><span>Size</span><select class="size"><option>256</option><option selected>512</option><option>1024</option></select></label>' +
      '<div class="btn-row"><button type="button" class="btn primary gen">Generate QR code</button></div>' +
      '<div class="qr-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".qr-out");
    function draw() {
      var text = wrap.querySelector(".data").value;
      var size = parseInt(wrap.querySelector(".size").value, 10);
      if (!text) { out.innerHTML = '<p class="err">Enter some text or a link first.</p>'; return; }
      try {
        var qr = qrcode(0, "M");
        qr.addData(text);
        qr.make();
        var count = qr.getModuleCount(), scale = Math.max(1, Math.floor(size / (count + 4))), quiet = 2 * scale;
        var c = document.createElement("canvas");
        c.width = count * scale + quiet * 2; c.height = c.width;
        var ctx = c.getContext("2d");
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.fillStyle = "#000000";
        for (var r = 0; r < count; r++) for (var col = 0; col < count; col++)
          if (qr.isDark(r, col)) ctx.fillRect(quiet + col * scale, quiet + r * scale, scale, scale);
        out.innerHTML = "";
        out.appendChild(c);
        var b = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download PNG</button></div>');
        b.querySelector(".btn").addEventListener("click", async function () {
          TK.download(await TK.canvasToBlob(c, "image/png"), "qr-code.png");
        });
        out.appendChild(b);
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + " (text may be too long)</p>"; }
    }
    wrap.querySelector(".gen").addEventListener("click", draw);
    draw();
  }, null);

  // ── Code 39 barcode ─────────────────────────────────────────
  var C39 = { "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn", "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw", "8": "wnnwnnwnn", "9": "nnwwnnwnn",
    "A": "wnnnnwnnw", "B": "nnwnnwnnw", "C": "wnwnnwnnn", "D": "nnnnwwnnw", "E": "wnnnwwnnn", "F": "nnwnwwnnn", "G": "nnnnnwwnw", "H": "wnnnnwwnn", "I": "nnwnnwwnn", "J": "nnnnwwwnn",
    "K": "wnnnnnnww", "L": "nnwnnnnww", "M": "wnwnnnnwn", "N": "nnnnwnnww", "O": "wnnnwnnwn", "P": "nnwnwnnwn", "Q": "nnnnnnwww", "R": "wnnnnnwwn", "S": "nnwnnnwwn", "T": "nnnnwnwwn",
    "U": "wwnnnnnnw", "V": "nwwnnnnnw", "W": "wwwnnnnnn", "X": "nwnnwnnnw", "Y": "wwnnwnnnn", "Z": "nwwnwnnnn", "-": "nwnnnnwnw", ".": "wwnnnnwnn", " ": "nwwnnnwnn", "*": "nwnnwnwnn" };
  function barcodeBars(text) {
    var t = ("*" + text.toUpperCase() + "*");
    for (var i = 0; i < t.length; i++) if (!C39[t[i]]) throw new Error("Character '" + t[i] + "' is not supported by Code 39 (use A–Z, 0–9, - . and space).");
    return t;
  }
  TK.register("barcode-generator", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Code 39 barcode content (A–Z, 0–9, - . and space)</span><input class="data" value="TOOLKARO-2026"></label>' +
      '<div class="btn-row"><button type="button" class="btn primary gen">Generate barcode</button></div><div class="bc-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".bc-out");
    function draw() {
      var raw = wrap.querySelector(".data").value.trim();
      if (!raw) { out.innerHTML = ""; return; }
      try {
        var t = barcodeBars(raw);
        var narrow = 2, wide = 5, height = 90, quiet = 20;
        var width = quiet * 2;
        t.split("").forEach(function (ch) { C39[ch].split("").forEach(function (e) { width += e === "w" ? wide : narrow; }); width += narrow; });
        var c = document.createElement("canvas"); c.width = width; c.height = height + 26;
        var ctx = c.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.fillStyle = "#000";
        var x = quiet;
        t.split("").forEach(function (ch, ci) {
          C39[ch].split("").forEach(function (e, ei) {
            var wdt = e === "w" ? wide : narrow;
            if (ei % 2 === 0) ctx.fillRect(x, 6, wdt, height);
            x += wdt;
          });
          x += narrow;
        });
        ctx.font = "16px monospace"; ctx.textAlign = "center"; ctx.fillStyle = "#000";
        ctx.fillText(raw.toUpperCase(), c.width / 2, height + 22);
        out.innerHTML = ""; out.appendChild(c);
        var b = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download PNG</button></div>');
        b.querySelector(".btn").addEventListener("click", async function () { TK.download(await TK.canvasToBlob(c, "image/png"), "barcode.png"); });
        out.appendChild(b);
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".gen").addEventListener("click", draw);
    draw();
  }, barcodeBars);
})();
