// Batch 11 Cluster 1 — Image tools for projects. Original implementations on
// the TK scaffolds. All work happens locally on Canvas 2D; the working size
// is capped at 2400 px on the longest side (stated on each tool's page).
// Pure deterministic logic is passed as the 3rd arg to TK.register so smoke
// tests can call it via logicOf — each logic is callable itself (the tool's
// headline function) and also carries its named helpers as properties.
(function () {
  "use strict";

  var CAP = 2400;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function esc(s) { return TK.esc(s); }

  // ── Pure logic ────────────────────────────────────────────────
  // 1. Collage grid geometry. cellW = (w - gap*(cols+1)) / cols; positions are
  //    row-major, each cell offset by gap on every side.
  function collageLayout(w, h, cols, rows, gap) {
    cols = Math.max(1, Math.floor(cols || 1));
    rows = Math.max(1, Math.floor(rows || 1));
    gap = Math.max(0, gap || 0);
    var cellW = (w - gap * (cols + 1)) / cols;
    var cellH = (h - gap * (rows + 1)) / rows;
    var positions = [];
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      positions.push({ x: gap + c * (cellW + gap), y: gap + r * (cellH + gap) });
    }
    return { cellW: cellW, cellH: cellH, positions: positions };
  }

  // 2. Before/after slider: width of the visible "before" clip, and the
  //    standalone shareable HTML file (images embedded as data URLs).
  function clipWidth(w, pct) { return w * pct / 100; }
  function makeSliderHtml(beforeUrl, afterUrl, labelA, labelB) {
    labelA = esc(labelA || "Before"); labelB = esc(labelB || "After");
    return "<!DOCTYPE html>\n<html lang=\"en\"><head><meta charset=\"utf-8\">" +
      "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">" +
      "<title>Before &amp; After</title><style>" +
      "body{font-family:system-ui,sans-serif;margin:16px;background:#f4f4f4;color:#222}" +
      ".wrap{position:relative;max-width:900px;margin:0 auto;overflow:hidden;border-radius:8px;background:#000}" +
      ".wrap img{display:block;width:100%}" +
      ".top{position:absolute;inset:0;overflow:hidden}" +
      ".top img{height:100%;object-fit:cover}" +
      ".tag{position:absolute;top:8px;padding:2px 10px;background:rgba(0,0,0,.6);color:#fff;border-radius:12px;font-size:13px}" +
      "input[type=range]{width:100%;max-width:900px;display:block;margin:12px auto}" +
      "</style></head><body>" +
      "<div class=\"wrap\" id=\"wrap\">" +
      "<img src=\"" + afterUrl + "\" alt=\"" + labelB + "\">" +
      "<div class=\"top\" id=\"top\" style=\"width:50%\"><img id=\"topImg\" src=\"" + beforeUrl + "\" alt=\"" + labelA + "\"></div>" +
      "<span class=\"tag\" style=\"left:8px\">" + labelA + "</span>" +
      "<span class=\"tag\" style=\"right:8px\">" + labelB + "</span></div>" +
      "<input type=\"range\" min=\"0\" max=\"100\" value=\"50\" id=\"slider\" aria-label=\"Reveal slider\">" +
      "<script>var s=document.getElementById('slider'),t=document.getElementById('top'),w=document.getElementById('wrap'),im=document.getElementById('topImg');" +
      "function fit(){im.style.width=w.clientWidth+'px';}window.addEventListener('resize',fit);fit();" +
      "s.addEventListener('input',function(){t.style.width=s.value+'%';});</" + "script>" +
      "</body></html>";
  }

  // 3. Poster tiling: how many print pages (with overlap) cover the image.
  function posterPages(imgW, imgH, pageW, pageH, overlap) {
    overlap = Math.max(0, overlap || 0);
    var stepW = Math.max(1, pageW - overlap), stepH = Math.max(1, pageH - overlap);
    var cols = imgW <= pageW ? 1 : 1 + Math.ceil((imgW - pageW) / stepW);
    var rows = imgH <= pageH ? 1 : 1 + Math.ceil((imgH - pageH) / stepH);
    return { cols: cols, rows: rows, pages: cols * rows };
  }
  // Source rectangle (in image pixels) for one poster page.
  function posterPageRect(imgW, imgH, pageW, pageH, overlap, col, row) {
    var x = col * Math.max(1, pageW - overlap), y = row * Math.max(1, pageH - overlap);
    return { x: x, y: y, w: Math.min(pageW, imgW - x), h: Math.min(pageH, imgH - y) };
  }

  // 4. Passport photos: 35 x 45 mm at a given dpi, and sheet packing.
  function passportPx(dpi) {
    return { w: Math.round(35 / 25.4 * dpi), h: Math.round(45 / 25.4 * dpi) };
  }
  function sheetLayout(sheetW, sheetH, pw, ph, gap) {
    gap = Math.max(0, gap || 0);
    var cols = Math.max(0, Math.floor((sheetW - gap) / (pw + gap)));
    var rows = Math.max(0, Math.floor((sheetH - gap) / (ph + gap)));
    return { cols: cols, rows: rows, count: cols * rows };
  }
  // Centre-crop rectangle with the passport aspect (35:45) inside a photo.
  function centreCropRect(imgW, imgH) {
    var target = 35 / 45, ar = imgW / imgH, w, h;
    if (ar > target) { h = imgH; w = Math.round(imgH * target); }
    else { w = imgW; h = Math.round(imgW / target); }
    return { x: Math.round((imgW - w) / 2), y: Math.round((imgH - h) / 2), w: w, h: h };
  }

  // 5. ID card: CR80 size (85.6 x 54 mm) in pixels at a given dpi.
  function cardPx(dpi) {
    return { w: Math.round(85.6 / 25.4 * dpi), h: Math.round(54 / 25.4 * dpi) };
  }

  // 6. Certificate page sizes in pixels.
  var PAGE_MM = {
    A4: { w: 210, h: 297 }, A3: { w: 297, h: 420 }, A5: { w: 148, h: 210 },
    Letter: { w: 215.9, h: 279.4 }
  };
  function pagePx(size, orientation, dpi) {
    var p = PAGE_MM[size] || PAGE_MM.A4;
    var wMm = orientation === "landscape" ? p.h : p.w;
    var hMm = orientation === "landscape" ? p.w : p.h;
    return { w: Math.round(wMm / 25.4 * dpi), h: Math.round(hMm / 25.4 * dpi) };
  }

  // Insert a pHYs chunk (pixels-per-metre from dpi) right after IHDR so
  // print tools honour the stated DPI at 100% size (fix X4). Pure bytes in/out.
  var CRC_TABLE = null;
  function crc32(bytes, start, end) {
    if (!CRC_TABLE) { CRC_TABLE = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_TABLE[n] = c >>> 0; } }
    var crc = 0xFFFFFFFF;
    for (var i = start; i < end; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function pngWithDpi(bytes, dpi) {
    bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (bytes.length < 33 || bytes[0] !== 0x89 || bytes[1] !== 0x50) return bytes;
    var ppm = Math.round(dpi / 0.0254);
    var chunkLen = 9, total = bytes.length + 12 + chunkLen;
    var out = new Uint8Array(total);
    var ihdrEnd = 8 + 12 + 13; // signature + IHDR chunk
    out.set(bytes.subarray(0, ihdrEnd), 0);
    var o = ihdrEnd, dv = new DataView(out.buffer);
    dv.setUint32(o, chunkLen); o += 4;
    [0x70, 0x48, 0x59, 0x73].forEach(function (b) { out[o++] = b; }); // pHYs
    dv.setUint32(o, ppm); o += 4; dv.setUint32(o, ppm); o += 4; out[o++] = 1;
    dv.setUint32(o, crc32(out, ihdrEnd + 4, o)); o += 4;
    out.set(bytes.subarray(ihdrEnd), o);
    return out;
  }
  async function downloadCanvasPngDpi(canvas, name, dpi) {
    var blob = await TK.canvasToBlob(canvas, "image/png");
    if (!blob) return;
    var bytes = pngWithDpi(new Uint8Array(await blob.arrayBuffer()), dpi);
    TK.download(new Blob([bytes], { type: "image/png" }), name);
  }
  // Top-biased passport crop: y anchored at topFrac of the spare height
  // (default 0.15) instead of the vertical middle, which cuts foreheads.
  function centreCropRectAt(imgW, imgH, topFrac) {
    var r = centreCropRect(imgW, imgH);
    var spare = imgH - r.h;
    r.y = Math.round(spare * Math.max(0, Math.min(1, topFrac == null ? 0.15 : topFrac)));
    return r;
  }
  // Shrink a font size until measure(text) fits maxW (min 12).
  function fitFontSize(text, maxW, startSize, measure) {
    var size = startSize;
    while (size > 12 && measure(text, size) > maxW) size -= 2;
    return size;
  }

  // Logic objects: callable headline function + named helpers attached.
  function withProps(fn, props) {
    Object.keys(props).forEach(function (k) { fn[k] = props[k]; });
    return fn;
  }
  var collageLogic = withProps(
    function (w, h, cols, rows, gap) { return collageLayout(w, h, cols, rows, gap); },
    { collageLayout: collageLayout });
  var sliderLogic = withProps(
    function (beforeUrl, afterUrl, labelA, labelB) { return makeSliderHtml(beforeUrl, afterUrl, labelA, labelB); },
    { makeSliderHtml: makeSliderHtml, clipWidth: clipWidth });
  var posterLogic = withProps(
    function (imgW, imgH, pageW, pageH, overlap) { return posterPages(imgW, imgH, pageW, pageH, overlap); },
    { posterPages: posterPages, posterPageRect: posterPageRect, pngWithDpi: pngWithDpi });
  var passportLogic = withProps(
    function (dpi) { return passportPx(dpi); },
    { passportPx: passportPx, sheetLayout: sheetLayout, centreCropRect: centreCropRect, centreCropRectAt: centreCropRectAt, pngWithDpi: pngWithDpi });
  var idCardLogic = withProps(
    function (dpi) { return cardPx(dpi); },
    { cardPx: cardPx, pngWithDpi: pngWithDpi, fitFontSize: fitFontSize });
  var certLogic = withProps(
    function (size, orientation, dpi) { return pagePx(size, orientation, dpi); },
    { pagePx: pagePx, PAGE_MM: PAGE_MM });

  // ── Render scaffolding (DOM only) ─────────────────────────────
  // Like the Batch 3 image workspace, plus: non-image files get a clear
  // message instead of a silent failure, and data URLs are kept for tools
  // that embed images into an exported file.
  function workspace(root, label, multiple) {
    var w = { files: [], imgs: [], urls: [], dataUrls: [] };
    var dz = TK.dropzone({ accept: "image/*", multiple: !!multiple, label: label || "Drop an image here or click to choose", onFiles: function (files) {
      var good = [];
      files.forEach(function (f) {
        if (f.type && f.type.indexOf("image/") === 0) good.push(f);
        else TK.toast("“" + f.name + "” is not an image file — please choose a JPG or PNG photo.");
      });
      if (!good.length) return;
      w.files = good;
      var pending = good.length;
      good.forEach(function (f) {
        var reader = new FileReader();
        reader.onload = function () { w.dataUrls.push(String(reader.result)); };
        try { reader.readAsDataURL(f); } catch (e) {}
        TK.loadImage(f).then(function (ld) {
          w.imgs.push(ld.img); w.urls.push(ld.url);
          if (--pending <= 0) {
            meta.textContent = good.map(function (x) { return x.name; }).join(", ");
            stage.hidden = false;
            if (w.onLoad) w.onLoad();
          }
        }).catch(function () {
          TK.toast("Could not read “" + f.name + "” — the file may be damaged or not a real image.");
          if (--pending <= 0 && w.imgs.length) { stage.hidden = false; if (w.onLoad) w.onLoad(); }
        });
      });
    } });
    root.appendChild(dz);
    var stage = TK.el('<div class="img-stage" hidden><p class="muted meta"></p><div class="tool-controls"></div><div class="tool-out"></div></div>');
    root.appendChild(stage);
    var meta = stage.querySelector(".meta");
    w.controls = stage.querySelector(".tool-controls"); w.out = stage.querySelector(".tool-out"); w.stage = stage;
    w.img = function () { return w.imgs[0] || null; };
    w.file = function () { return w.files[0] || null; };
    w.require = function () { if (!w.imgs.length) { TK.toast("Choose an image first"); return false; } return true; };
    w.draw = function (img) {
      img = img || w.imgs[0];
      var c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
      try { c.getContext("2d").drawImage(img, 0, 0); } catch (e) {}
      return c;
    };
    w.showCanvas = function (canvas, name) {
      w.out.innerHTML = ""; w.out.appendChild(canvas);
      var b = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download PNG</button></div>');
      b.querySelector(".btn").addEventListener("click", function () {
        TK.canvasToBlob(canvas, "image/png").then(function (blob) { if (blob) TK.download(blob, name || "toolkaro-image.png"); });
      });
      w.out.appendChild(b);
    };
    return w;
  }
  function numVal(w, cls, def) { var n = w.controls.querySelector("." + cls); var v = n ? parseFloat(n.value) : NaN; return isNaN(v) ? def : v; }
  function selVal(w, cls, def) { var n = w.controls.querySelector("." + cls); return n ? n.value : def; }
  function txtVal(w, cls, def) { var n = w.controls.querySelector("." + cls); return n ? n.value : def; }
  function capNote() {
    return '<p class="muted">Working size is capped at ' + CAP + ' px on the longest side — bigger photos are scaled down first, which keeps the browser fast.</p>';
  }
  // Draw img into the rect (x, y, w, h) using cover-crop (fill, crop overflow).
  function drawCover(ctx, img, x, y, w, h) {
    var ar = img.naturalWidth / img.naturalHeight, tr = w / h, sw, sh, sx, sy;
    if (ar > tr) { sh = img.naturalHeight; sw = sh * tr; sx = (img.naturalWidth - sw) / 2; sy = 0; }
    else { sw = img.naturalWidth; sh = sw / tr; sx = 0; sy = (img.naturalHeight - sh) / 2; }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }
  // A canvas copy of img scaled so its longest side is at most CAP.
  function cappedCanvas(img) {
    var scale = Math.min(1, CAP / Math.max(img.naturalWidth, img.naturalHeight));
    var c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  // Build a synthetic example photo (gradient scene + label) as an Image.
  function exampleImage(w, h, hue, label) {
    return new Promise(function (resolve) {
      var c = document.createElement("canvas"); c.width = w; c.height = h;
      var ctx = c.getContext("2d");
      var g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "hsl(" + hue + ",65%,62%)"); g.addColorStop(1, "hsl(" + ((hue + 60) % 360) + ",65%,38%)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath(); ctx.arc(w * 0.72, h * 0.3, Math.min(w, h) * 0.16, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(w * 0.25, h * 0.68, Math.min(w, h) * 0.22, 0, 7); ctx.fill();
      ctx.fillStyle = "#FFFFFF"; ctx.font = "bold " + Math.round(h * 0.09) + "px system-ui";
      ctx.textAlign = "center"; ctx.fillText(label, w / 2, h * 0.55);
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.src = c.toDataURL("image/png");
    });
  }

  // ── 1. Photo Collage Maker ────────────────────────────────────
  TK.register("photo-collage-maker", function (root) {
    var w = workspace(root, "Drop 2–9 photos for your collage", true);
    w.controls.innerHTML = '<p class="muted">Collage output is a fixed canvas size per layout (1200×900, 1200×1200, or a 1600-px strip); your photos are cover-cropped into the cells.</p>' +
      '<label class="fld inline"><span>Layout</span><select class="layout">' +
      '<option value="auto" selected>Auto (fit photo count)</option><option value="2x2">2 × 2 grid</option><option value="3x3">3 × 3 grid</option>' +
      '<option value="hstrip">Horizontal strip</option><option value="vstrip">Vertical strip</option></select></label>' +
      '<label class="fld inline"><span>Gap (px) <b class="gapv">16</b></span><input type="range" class="gap" min="0" max="80" value="16"></label>' +
      '<label class="fld inline"><span>Background</span><input type="color" class="bg" value="#FFFFFF"></label>' +
      '<div class="btn-row"><button type="button" class="btn ghost ex">Use example photos</button>' +
      '<button type="button" class="btn primary go">Make collage</button></div>';
    var gapSlider = w.controls.querySelector(".gap");
    gapSlider.addEventListener("input", function () { w.controls.querySelector(".gapv").textContent = gapSlider.value; });
    w.controls.querySelector(".ex").addEventListener("click", async function () {
      w.imgs = [];
      for (var i = 0; i < 4; i++) w.imgs.push(await exampleImage(640, 480, i * 80 + 20, "Photo " + (i + 1)));
      w.stage.hidden = false;
      render();
    });
    function render() {
      if (w.imgs.length < 2) { TK.toast("Add at least 2 photos to make a collage (you have " + w.imgs.length + ")."); return; }
      if (w.imgs.length > 9) TK.toast("Only the first 9 photos are used.");
      var imgs = w.imgs.slice(0, 9), mode = selVal(w, "layout", "auto"), gap = numVal(w, "gap", 16);
      if (mode === "auto") mode = imgs.length <= 2 ? "hstrip" : imgs.length <= 4 ? "2x2" : "3x3";
      var cols, rows, W, H;
      if (mode === "3x3") { cols = 3; rows = 3; W = 1200; H = 1200; }
      else if (mode === "hstrip") { cols = imgs.length; rows = 1; W = 1600; H = 500; }
      else if (mode === "vstrip") { cols = 1; rows = imgs.length; W = 500; H = 1600; }
      else { cols = 2; rows = 2; W = 1200; H = 900; }
      if (cols * rows > imgs.length) TK.toast("Heads up: " + (cols * rows - imgs.length) + " cell(s) will be empty background — add more photos or pick Auto layout.");
      var lay = collageLayout(W, H, cols, rows, gap);
      var c = document.createElement("canvas"); c.width = W; c.height = H;
      var ctx = c.getContext("2d");
      ctx.fillStyle = selVal(w, "bg", "#FFFFFF"); ctx.fillRect(0, 0, W, H);
      imgs.forEach(function (im, i) {
        var p = lay.positions[i]; if (!p) return;
        drawCover(ctx, im, p.x, p.y, lay.cellW, lay.cellH);
      });
      w.showCanvas(c, "photo-collage.png");
    }
    w.onLoad = render;
    w.controls.querySelector(".go").addEventListener("click", render);
  }, collageLogic);

  // ── 2. Before / After Slider Maker ────────────────────────────
  TK.register("before-after-slider-maker", function (root) {
    root.appendChild(TK.el(capNote()));
    var wA = workspace(root, "Drop the BEFORE photo", false);
    var holder = TK.el("<div></div>"); root.appendChild(holder);
    var wB = workspace(holder, "Drop the AFTER photo", false);
    var ui = TK.el('<div class="tool-controls">' +
      '<label class="fld inline"><span>Before label</span><input class="labA" value="Before"></label>' +
      '<label class="fld inline"><span>After label</span><input class="labB" value="After"></label>' +
      '<div class="btn-row"><button type="button" class="btn ghost ex">Use example photos</button>' +
      '<button type="button" class="btn primary go">Download slider HTML file</button></div>' +
      '<div class="ba-preview" hidden><div class="ba-frame" style="position:relative;overflow:hidden;max-width:640px">' +
      '<img class="ba-after" alt="After" style="display:block;width:100%">' +
      '<div class="ba-top" style="position:absolute;inset:0;overflow:hidden;width:50%"><img class="ba-before" alt="Before" style="display:block;height:100%;object-fit:cover"></div></div>' +
      '<label class="fld inline"><span>Drag to compare</span><input type="range" class="ba-range" min="0" max="100" value="50"></label></div></div>');
    root.appendChild(ui);
    var frame = ui.querySelector(".ba-frame"), top = ui.querySelector(".ba-top"),
      beforeImg = ui.querySelector(".ba-before"), range = ui.querySelector(".ba-range");
    function preview() {
      if (!wA.imgs.length || !wB.imgs.length) return;
      ui.querySelector(".ba-after").src = wB.urls[0];
      beforeImg.src = wA.urls[0];
      ui.querySelector(".ba-preview").hidden = false;
      applyClip();
    }
    function applyClip() {
      var pct = parseFloat(range.value) || 0;
      top.style.width = pct + "%";
      beforeImg.style.width = frame.clientWidth ? frame.clientWidth + "px" : "100%";
      // clipWidth is the same maths the exported file's slider performs.
      top.dataset.clipPx = clipWidth(frame.clientWidth || 0, pct);
    }
    range.addEventListener("input", applyClip);
    frame.addEventListener("pointerdown", function (e) {
      var move = function (ev) { var r = frame.getBoundingClientRect(); if (!r.width) return; range.value = Math.max(0, Math.min(100, Math.round((ev.clientX - r.left) / r.width * 100))); applyClip(); };
      move(e);
      var up = function () { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
      window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
    });
    wA.onLoad = preview; wB.onLoad = preview;
    ui.querySelector(".ex").addEventListener("click", async function () {
      var before = await exampleImage(800, 500, 210, "Room — before");
      var after = await exampleImage(800, 500, 130, "Room — after");
      wA.imgs = [before]; wB.imgs = [after];
      wA.dataUrls = [before.src]; wB.dataUrls = [after.src];
      wA.stage.hidden = false; wB.stage.hidden = false;
      beforeImg.src = before.src; ui.querySelector(".ba-after").src = after.src;
      ui.querySelector(".ba-preview").hidden = false; applyClip();
    });
    ui.querySelector(".go").addEventListener("click", function () {
      if (!wA.imgs.length || !wB.imgs.length) { TK.toast("Add both a before and an after photo first."); return; }
      var a = wA.dataUrls[0], b = wB.dataUrls[0];
      if (!a || !b) { TK.toast("Still reading your photos — try again in a second."); return; }
      var html = makeSliderHtml(a, b, ui.querySelector(".labA").value || "Before", ui.querySelector(".labB").value || "After");
      TK.downloadText(html, "before-after-slider.html", "text/html;charset=utf-8");
      TK.toast("Slider file downloading — it works offline, just open it in a browser.");
    });
  }, sliderLogic);

  // ── 3. Image Splitter for Posters ─────────────────────────────
  TK.register("image-splitter-for-posters", function (root) {
    var w = workspace(root, "Drop your big poster image");
    w.controls.innerHTML = capNote() +
      '<label class="fld inline"><span>Paper</span><select class="paper">' +
      '<option value="a4">A4</option><option value="letter">Letter</option></select></label>' +
      '<label class="fld inline"><span>Page direction</span><select class="orient">' +
      '<option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label>' +
      '<label class="fld inline"><span>Overlap (px)</span><input type="number" class="ovl" value="100" min="0" max="400"></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Split into pages & download ZIP</button></div>' +
      '<div class="plan muted"></div>';
    function pageSize() {
      var a4 = selVal(w, "paper", "a4") === "a4";
      var pw = a4 ? 1240 : 1275, ph = a4 ? 1754 : 1650; // at 150 dpi
      return selVal(w, "orient", "portrait") === "landscape" ? { w: ph, h: pw } : { w: pw, h: ph };
    }
    function plan() {
      if (!w.img()) return null;
      var src = cappedCanvas(w.img()), ps = pageSize(), ovl = clamp(numVal(w, "ovl", 100), 0, Math.min(ps.w, ps.h) - 1);
      return { src: src, ps: ps, ovl: ovl, lay: posterPages(src.width, src.height, ps.w, ps.h, ovl) };
    }
    function showPlan() {
      var p = plan(); if (!p) return;
      w.controls.querySelector(".plan").textContent =
        "Your poster (" + p.src.width + "×" + p.src.height + " px) prints on " + p.lay.pages +
        " page" + (p.lay.pages === 1 ? "" : "s") + " — " + p.lay.cols + " across × " + p.lay.rows +
        " down, with " + p.ovl + " px overlap on shared edges for gluing. Pages carry 150 dpi metadata; if your photo was larger than 2400 px it was scaled down first, so the effective print resolution is lower than 150 dpi for very large posters.";
      // Preview: poster with the page grid drawn over it.
      var pv = document.createElement("canvas");
      var sc = Math.min(1, 640 / p.src.width);
      pv.width = Math.round(p.src.width * sc); pv.height = Math.round(p.src.height * sc);
      var ctx = pv.getContext("2d");
      ctx.drawImage(p.src, 0, 0, pv.width, pv.height);
      ctx.strokeStyle = "#E33"; ctx.lineWidth = 2; ctx.fillStyle = "#E33"; ctx.font = "bold 16px system-ui";
      for (var r = 0; r < p.lay.rows; r++) for (var c = 0; c < p.lay.cols; c++) {
        var rect = posterPageRect(p.src.width, p.src.height, p.ps.w, p.ps.h, p.ovl, c, r);
        ctx.strokeRect(rect.x * sc, rect.y * sc, rect.w * sc, rect.h * sc);
        ctx.fillText(String(r * p.lay.cols + c + 1), rect.x * sc + 8, rect.y * sc + 22);
      }
      w.out.innerHTML = ""; w.out.appendChild(pv);
    }
    w.onLoad = showPlan;
    ["paper", "orient", "ovl"].forEach(function (cls) {
      w.controls.querySelector("." + cls).addEventListener("change", showPlan);
      w.controls.querySelector("." + cls).addEventListener("input", showPlan);
    });
    w.controls.querySelector(".go").addEventListener("click", async function () {
      if (!w.require()) return;
      if (typeof JSZip === "undefined") { TK.toast("ZIP library is still loading — try again in a moment."); return; }
      var p = plan(); if (!p) return;
      var zip = new JSZip();
      for (var r = 0; r < p.lay.rows; r++) for (var c = 0; c < p.lay.cols; c++) {
        var rect = posterPageRect(p.src.width, p.src.height, p.ps.w, p.ps.h, p.ovl, c, r);
        var pc = document.createElement("canvas"); pc.width = rect.w; pc.height = rect.h;
        pc.getContext("2d").drawImage(p.src, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
        var pblob = await TK.canvasToBlob(pc, "image/png");
        zip.file("poster-page-r" + (r + 1) + "-c" + (c + 1) + ".png", new Blob([pngWithDpi(new Uint8Array(await pblob.arrayBuffer()), 150)], { type: "image/png" }));
      }
      zip.file("assembly-notes.txt",
        "POSTER ASSEMBLY NOTES\n" +
        "Pages: " + p.lay.pages + " (" + p.lay.cols + " across x " + p.lay.rows + " down). File names give row and column.\n" +
        "Print each page at 100% size (do not fit-to-page). Each page PNG carries 150 dpi metadata so 100% is the true physical size. Pages overlap by " + p.ovl + " px on shared edges:\n" +
        "trim or fold the white edge, line up the picture across the overlap, and tape or glue from the back.\n" +
        "Lay all pages out on the floor first, in order, before sticking anything down.");
      TK.download(await zip.generateAsync({ type: "blob" }), "poster-pages.zip");
      TK.toast(p.lay.pages + " poster pages downloading as a ZIP, with assembly notes.");
    });
  }, posterLogic);

  // ── 4. Passport Photo Sheet Maker ─────────────────────────────
  TK.register("passport-photo-sheet-maker", function (root) {
    var w = workspace(root, "Drop the photo to turn into passport photos");
    w.controls.innerHTML = capNote() +
      '<label class="fld inline"><span>Sheet</span><select class="sheet">' +
      '<option value="4x6">4 × 6 inch photo paper (300 dpi)</option>' +
      '<option value="a4">A4 sheet (300 dpi)</option></select></label>' +
      '<label class="fld inline"><span>Head position (vertical crop % from top) <b class="hpv">15</b></span><input type="range" class="hp" min="0" max="50" value="15"></label>' +
      '<div class="btn-row"><button type="button" class="btn ghost ex">Use example photo</button>' +
      '<button type="button" class="btn primary go">Make photo sheet</button></div>' +
      '<p class="muted">Each copy is cropped to the standard 35 × 45 mm passport size, anchored near the top so foreheads are not cut; adjust Head position if needed. Dashed lines are cut guides — cut just inside them.</p>';
    w.controls.querySelector(".ex").addEventListener("click", async function () {
      var im = await exampleImage(600, 750, 200, "Your photo");
      w.imgs = [im]; w.stage.hidden = false; render();
    });
    function render() {
      if (!w.require()) return;
      var img = w.img();
      var isA4 = selVal(w, "sheet", "4x6") === "a4";
      var dpi = 300;
      var sheetW = isA4 ? 2480 : 1200, sheetH = isA4 ? 3508 : 1800;
      var pp = passportPx(dpi), gap = Math.round(dpi / 15);
      var lay = sheetLayout(sheetW, sheetH, pp.w, pp.h, gap);
      if (!lay.count) { TK.toast("That sheet is too small for a passport photo."); return; }
      var crop = centreCropRectAt(img.naturalWidth, img.naturalHeight, numVal(w, "hp", 15) / 100);
      var c = document.createElement("canvas"); c.width = sheetW; c.height = sheetH;
      var ctx = c.getContext("2d");
      ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, sheetW, sheetH);
      for (var r = 0; r < lay.rows; r++) for (var col = 0; col < lay.cols; col++) {
        var x = gap + col * (pp.w + gap), y = gap + r * (pp.h + gap);
        ctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, x, y, pp.w, pp.h);
        ctx.strokeStyle = "#999"; ctx.setLineDash([8, 6]); ctx.lineWidth = 2;
        ctx.strokeRect(x, y, pp.w, pp.h); ctx.setLineDash([]);
      }
      w.showCanvas(c, "passport-photo-sheet.png");
      var note = TK.el('<p class="muted">' + lay.count + " copies (" + lay.cols + " × " + lay.rows + ") of 35 × 45 mm at " + dpi + " dpi. Use the DPI download below for printing — it embeds 300 dpi metadata so the sheet prints at true size at 100%.</p>");
      w.out.appendChild(note);
      var db = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download sheet with 300 dpi metadata (for printing)</button></div>');
      db.querySelector(".btn").addEventListener("click", function () { downloadCanvasPngDpi(c, "passport-photo-sheet.png", 300); });
      w.out.appendChild(db);
    }
    var hpEl = w.controls.querySelector(".hp");
    if (hpEl) hpEl.addEventListener("input", function () { w.controls.querySelector(".hpv").textContent = hpEl.value; if (w.imgs.length) render(); });
    w.onLoad = render;
    w.controls.querySelector(".go").addEventListener("click", render);
  }, passportLogic);

  // ── 5. ID Card Photo Maker ────────────────────────────────────
  TK.register("id-card-photo-maker", function (root) {
    var w = workspace(root, "Drop the person's photo (optional — a placeholder is used without one)");
    w.controls.innerHTML =
      '<label class="fld"><span>Institution</span><input class="inst" value="ABC Public School"></label>' +
      '<label class="fld"><span>Full name</span><input class="pname" value="Asha Rao"></label>' +
      '<label class="fld"><span>Class / Role</span><input class="prole" value="Class 8 — B"></label>' +
      '<label class="fld"><span>ID number</span><input class="pid" value="STU-2026-0142"></label>' +
      '<label class="fld"><span>Valid until (optional)</span><input class="pvalid" value=""></label>' +
      '<label class="fld inline"><span>Accent colour</span><input type="color" class="accent" value="#1D4ED8"></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Make ID card</button></div>' +
      '<p class="muted">Standard CR80 card size (85.6 × 54 mm), rendered at 300 dpi — use the DPI download and print at 100% size. Long names are shrunk to fit automatically.</p>';
    function render() {
      var size = cardPx(300); // 1011 x 638
      var c = document.createElement("canvas"); c.width = size.w; c.height = size.h;
      var ctx = c.getContext("2d");
      var accent = selVal(w, "accent", "#1D4ED8");
      ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, size.w, size.h);
      ctx.strokeStyle = "#BBBBBB"; ctx.lineWidth = 3; ctx.strokeRect(1, 1, size.w - 2, size.h - 2);
      ctx.fillStyle = accent; ctx.fillRect(0, 0, size.w, 120);
      ctx.fillStyle = "#FFFFFF"; ctx.textAlign = "center";
      var instTxt = txtVal(w, "inst", "ABC Public School") || "Institution";
      ctx.font = "bold " + fitFontSize(instTxt, size.w - 40, 44, function (t, sz) { ctx.font = "bold " + sz + "px system-ui"; try { return ctx.measureText(t).width; } catch (e) { return t.length * sz * 0.6; } }) + "px system-ui";
      ctx.fillText(instTxt, size.w / 2, 76);
      // Photo slot.
      var px = 48, py = 160, pw = 280, ph = 350;
      ctx.fillStyle = "#E8ECF2"; ctx.fillRect(px, py, pw, ph);
      if (w.imgs.length) drawCover(ctx, w.img(), px, py, pw, ph);
      else {
        ctx.fillStyle = "#9AA7B8";
        ctx.beginPath(); ctx.arc(px + pw / 2, py + ph * 0.38, 62, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(px + pw / 2, py + ph * 1.02, 105, Math.PI, 0); ctx.fill();
      }
      ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.strokeRect(px, py, pw, ph);
      // Details.
      var tx = px + pw + 48;
      ctx.textAlign = "left"; ctx.fillStyle = "#667"; ctx.font = "26px system-ui";
      ctx.fillText("NAME", tx, 205); ctx.fillText("CLASS / ROLE", tx, 325); ctx.fillText("ID NUMBER", tx, 445);
      ctx.fillStyle = "#111";
      var maxTW = size.w - tx - 32;
      function fitDraw(txt, y, start) { var sz = fitFontSize(txt, maxTW, start, function (t, z) { ctx.font = "bold " + z + "px system-ui"; try { return ctx.measureText(t).width; } catch (e) { return t.length * z * 0.6; } }); ctx.font = "bold " + sz + "px system-ui"; ctx.fillText(txt, tx, y); }
      fitDraw(txtVal(w, "pname", "") || "—", 258, 46);
      fitDraw(txtVal(w, "prole", "") || "—", 378, 38);
      fitDraw(txtVal(w, "pid", "") || "—", 498, 38);
      var validTxt = txtVal(w, "pvalid", "");
      if (validTxt) { ctx.fillStyle = "#667"; ctx.font = "26px system-ui"; ctx.fillText("VALID UNTIL", tx, 545); ctx.fillStyle = "#111"; fitDraw(validTxt, 590, 32); }
      ctx.fillStyle = accent; ctx.fillRect(0, size.h - 36, size.w, 36);
      w.showCanvas(c, "id-card.png");
      var db2 = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download card with 300 dpi metadata (for printing)</button></div>');
      db2.querySelector(".btn").addEventListener("click", function () { downloadCanvasPngDpi(c, "id-card.png", 300); });
      w.out.appendChild(db2);
    }
    w.onLoad = render;
    w.controls.querySelector(".go").addEventListener("click", render);
    // Show a pre-filled example card straight away.
    w.stage.hidden = false; render();
  }, idCardLogic);

  // ── 6. Certificate Border Maker ───────────────────────────────
  TK.register("certificate-border-maker", function (root) {
    var wrap = TK.el('<div class="tool-controls">' +
      '<label class="fld"><span>Heading (optional)</span><input class="head" value="Certificate of Achievement"></label>' +
      '<label class="fld inline"><span>Style</span><select class="style">' +
      '<option value="classic">Classic double line</option>' +
      '<option value="dots">Dots &amp; corners</option>' +
      '<option value="geo">Geometric</option></select></label>' +
      '<label class="fld inline"><span>Border colour</span><input type="color" class="col" value="#8A6D1F"></label>' +
      '<label class="fld inline"><span>Page</span><select class="pg">' +
      '<option value="A4">A4 landscape</option><option value="A4p">A4 portrait</option>' +
      '<option value="Letter">Letter landscape</option></select></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Make border page</button></div>' +
      '<p class="muted">The middle of the page stays transparent, so you can place this PNG over your own certificate text in any editor. Rendered at 200 dpi.</p>' +
      '<div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    function val(cls) { var n = wrap.querySelector("." + cls); return n ? n.value : ""; }
    function cornerOrnament(ctx, x, y, sx, sy, col) {
      ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy);
      ctx.strokeStyle = col; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 90); ctx.lineTo(0, 0); ctx.lineTo(90, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(18, 72); ctx.lineTo(18, 18); ctx.lineTo(72, 18); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(34, 34, 9, 0, 7); ctx.fill();
      ctx.restore();
    }
    function render() {
      var pg = val("pg") || "A4";
      var size = pagePx(pg === "A4p" ? "A4" : pg, pg === "A4p" ? "portrait" : "landscape", 200);
      var c = document.createElement("canvas"); c.width = size.w; c.height = size.h;
      var ctx = c.getContext("2d"); // no fill: centre stays transparent
      var col = val("col") || "#8A6D1F", style = val("style") || "classic";
      var W = c.width, H = c.height;
      if (style === "classic") {
        ctx.strokeStyle = col;
        ctx.lineWidth = 10; ctx.strokeRect(36, 36, W - 72, H - 72);
        ctx.lineWidth = 3; ctx.strokeRect(64, 64, W - 128, H - 128);
        ctx.lineWidth = 1.5; ctx.strokeRect(84, 84, W - 168, H - 168);
        [[36, 36], [W - 36, 36], [36, H - 36], [W - 36, H - 36]].forEach(function (p) {
          ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(Math.PI / 4);
          ctx.fillStyle = col; ctx.fillRect(-13, -13, 26, 26); ctx.restore();
        });
      } else if (style === "dots") {
        ctx.fillStyle = col;
        var step = 46, x, y;
        for (x = 40; x <= W - 40; x += step) { ctx.beginPath(); ctx.arc(x, 40, 7, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x, H - 40, 7, 0, 7); ctx.fill(); }
        for (y = 40; y <= H - 40; y += step) { ctx.beginPath(); ctx.arc(40, y, 7, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(W - 40, y, 7, 0, 7); ctx.fill(); }
        cornerOrnament(ctx, 70, 70, 1, 1, col); cornerOrnament(ctx, W - 70, 70, -1, 1, col);
        cornerOrnament(ctx, 70, H - 70, 1, -1, col); cornerOrnament(ctx, W - 70, H - 70, -1, -1, col);
      } else {
        ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.strokeRect(30, 30, W - 60, H - 60);
        var band = 58, d = 34, cx, cy;
        ctx.save();
        ctx.beginPath(); ctx.rect(30, 30, W - 60, band); ctx.rect(30, H - 30 - band, W - 60, band);
        ctx.rect(30, 30, band, H - 60); ctx.rect(W - 30 - band, 30, band, H - 60); ctx.clip();
        ctx.fillStyle = col;
        for (cy = 30 - d; cy < H; cy += d) for (cx = 30 - d; cx < W; cx += d) {
          ctx.save(); ctx.translate(cx + ((Math.round(cy / d) % 2) ? d / 2 : 0), cy);
          ctx.rotate(Math.PI / 4); ctx.fillRect(-9, -9, 18, 18); ctx.restore();
        }
        ctx.restore();
        ctx.lineWidth = 2; ctx.strokeRect(30 + band + 12, 30 + band + 12, W - 60 - 2 * (band + 12), H - 60 - 2 * (band + 12));
      }
      var head = val("head");
      if (head) {
        ctx.fillStyle = col; ctx.textAlign = "center";
        ctx.font = "bold " + Math.round(W * 0.032) + "px Georgia, serif";
        ctx.fillText(head, W / 2, H * 0.2);
      }
      out.innerHTML = ""; out.appendChild(c);
      var b = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download PNG</button></div>');
      b.querySelector(".btn").addEventListener("click", function () {
        TK.canvasToBlob(c, "image/png").then(function (blob) { if (blob) TK.download(blob, "certificate-border.png"); });
      });
      out.appendChild(b);
    }
    wrap.querySelector(".go").addEventListener("click", render);
    render();
  }, certLogic);
})();
