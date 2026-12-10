// ToolKaro Batch 3 — image batch, converters, frames, background removal,
// text-on-image, GIF/ICO makers, ASCII art and sprite sheets.
// Everything runs locally on Canvas / typed arrays. No uploads.
(function () {
  "use strict";

  // ── Pure helpers (also exposed as tool logic for tests) ─────────────
  function clamp255(v) { return v < 0 ? 0 : v > 255 ? 255 : v; }

  function fitSize(w, h, maxW, maxH) {
    w = Math.max(1, w | 0); h = Math.max(1, h | 0);
    var s = 1;
    if (maxW) s = Math.min(s, maxW / w);
    if (maxH) s = Math.min(s, maxH / h);
    return { width: Math.max(1, Math.round(w * s)), height: Math.max(1, Math.round(h * s)) };
  }

  // Centre-crop rectangle that makes w×h match ratio rw:rh.
  function cropRect(w, h, rw, rh) {
    var target = rw / rh, cur = w / h, cw = w, ch = h;
    if (cur > target) cw = Math.round(h * target); else ch = Math.round(w / target);
    return { x: Math.floor((w - cw) / 2), y: Math.floor((h - ch) / 2), width: cw, height: ch };
  }

  // Output bounds of a w×h image rotated by deg (90° steps swap the axes).
  function rotatedBounds(w, h, deg) {
    var d = ((deg % 360) + 360) % 360;
    return (d === 90 || d === 270) ? { width: h, height: w } : { width: w, height: h };
  }

  function stitchLayout(sizes, vertical, gap) {
    gap = gap || 0;
    var offsets = [], main = 0, cross = 0, i, s;
    for (i = 0; i < sizes.length; i++) {
      s = sizes[i];
      offsets.push(vertical ? { x: 0, y: main } : { x: main, y: 0 });
      main += (vertical ? s.height : s.width) + (i < sizes.length - 1 ? gap : 0);
      cross = Math.max(cross, vertical ? s.width : s.height);
    }
    return vertical ? { width: cross, height: main, offsets: offsets }
                    : { width: main, height: cross, offsets: offsets };
  }

  function spriteLayout(count, cols, cellW, cellH, pad) {
    cols = Math.max(1, cols | 0); pad = pad || 0;
    var rows = Math.ceil(count / cols), positions = [], i;
    for (i = 0; i < count; i++) {
      positions.push({ index: i, col: i % cols, row: Math.floor(i / cols),
        x: pad + (i % cols) * (cellW + pad), y: pad + Math.floor(i / cols) * (cellH + pad),
        width: cellW, height: cellH });
    }
    return { cols: cols, rows: rows, cellWidth: cellW, cellHeight: cellH,
      sheetWidth: pad + cols * (cellW + pad), sheetHeight: pad + rows * (cellH + pad),
      positions: positions };
  }

  // Caption band maths: band grows with the font; text sits centred in it.
  function captionLayout(w, h, text, position, fontSize) {
    fontSize = fontSize || Math.max(16, Math.round(w / 18));
    var maxChars = Math.max(4, Math.floor(w / (fontSize * 0.52)));
    var lines = wrapLines(text, maxChars);
    var band = Math.round(fontSize * 1.9) + (lines.length - 1) * Math.round(fontSize * 1.25);
    var top = position !== "bottom";
    return { canvasWidth: w, canvasHeight: h + band, bandHeight: band,
      imageY: top ? band : 0, bandY: top ? 0 : h,
      textX: Math.round(w / 2), textY: (top ? 0 : h) + Math.round(band / 2),
      fontSize: fontSize, position: top ? "top" : "bottom", lines: lines, lineHeight: Math.round(fontSize * 1.25) };
  }

  function wrapLines(text, maxChars) {
    var words = String(text || "").split(/\s+/).filter(Boolean), lines = [], cur = "";
    words.forEach(function (word) {
      if ((cur + " " + word).trim().length > maxChars && cur) { lines.push(cur); cur = word; }
      else cur = (cur + " " + word).trim();
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [""];
  }

  // ── ICO builder: entries = [{size, bytes:Uint8Array(PNG)}] ──────────
  function buildICO(entries) {
    var head = 6 + entries.length * 16, total = head, i;
    for (i = 0; i < entries.length; i++) total += entries[i].bytes.length;
    var out = new Uint8Array(total), dv = new DataView(out.buffer);
    dv.setUint16(0, 0, true); dv.setUint16(2, 1, true); dv.setUint16(4, entries.length, true);
    var off = head;
    entries.forEach(function (e, idx) {
      var p = 6 + idx * 16, dim = e.size >= 256 ? 0 : e.size;
      out[p] = dim; out[p + 1] = dim; out[p + 2] = 0; out[p + 3] = 0;
      dv.setUint16(p + 4, 1, true); dv.setUint16(p + 6, 32, true);
      dv.setUint32(p + 8, e.bytes.length, true); dv.setUint32(p + 12, off, true);
      out.set(e.bytes, off); off += e.bytes.length;
    });
    return out;
  }

  // ── Minimal GIF89a encoder (fixed 3-3-2 palette, LZW) ──────────────
  function gifPalette() {
    var pal = new Uint8Array(256 * 3);
    for (var i = 0; i < 256; i++) {
      pal[i * 3] = Math.round(((i >> 5) & 7) * 255 / 7);
      pal[i * 3 + 1] = Math.round(((i >> 2) & 7) * 255 / 7);
      pal[i * 3 + 2] = Math.round((i & 3) * 255 / 3);
    }
    return pal;
  }
  function quantizeIndex(r, g, b) { return ((r >> 5) << 5) | ((g >> 5) << 2) | (b >> 6); }
  // Floyd-Steinberg dithering onto the 3-3-2 palette: returns palette indices
  // for an RGBA frame, spreading quantisation error to neighbours so photos
  // band far less than with a plain per-pixel quantise.
  function ditherFrame(data, w, h) {
    var err = new Float32Array(w * h * 3), idx = new Uint8Array(w * h), pal = gifPalette();
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var p = y * w + x, o = p * 4;
      var r = data[o] + err[p * 3], g = data[o + 1] + err[p * 3 + 1], b = data[o + 2] + err[p * 3 + 2];
      var qi = quantizeIndex(Math.max(0, Math.min(255, r)), Math.max(0, Math.min(255, g)), Math.max(0, Math.min(255, b)));
      idx[p] = qi;
      var er = r - pal[qi * 3], eg = g - pal[qi * 3 + 1], eb = b - pal[qi * 3 + 2];
      function spread(dx, dy, f) { var q = (y + dy) * w + (x + dx); if (x + dx >= 0 && x + dx < w && y + dy < h) { err[q * 3] += er * f; err[q * 3 + 1] += eg * f; err[q * 3 + 2] += eb * f; } }
      spread(1, 0, 7 / 16); spread(-1, 1, 3 / 16); spread(0, 1, 5 / 16); spread(1, 1, 1 / 16);
    }
    return idx;
  }
  // Letterbox geometry: fit a frame of (fw,fh) into (gw,gh) without stretching.
  function letterboxRect(fw, fh, gw, gh) {
    var sc = Math.min(gw / fw, gh / fh);
    var dw = Math.max(1, Math.round(fw * sc)), dh = Math.max(1, Math.round(fh * sc));
    return { x: Math.round((gw - dw) / 2), y: Math.round((gh - dh) / 2), w: dw, h: dh };
  }

  function lzwEncode(indices, minCode) {
    var clear = 1 << minCode, eoi = clear + 1, dict, next, codeSize;
    var bytes = [], cur = 0, curBits = 0;
    function reset() {
      dict = {};
      for (var i = 0; i < clear; i++) dict[String.fromCharCode(i)] = i;
      next = eoi + 1; codeSize = minCode + 1;
    }
    function emit(code) {
      cur |= code << curBits; curBits += codeSize;
      while (curBits >= 8) { bytes.push(cur & 255); cur >>= 8; curBits -= 8; }
    }
    reset(); emit(clear);
    if (!indices.length) { emit(eoi); if (curBits) bytes.push(cur & 255); return bytes; }
    var prefix = String.fromCharCode(indices[0]);
    for (var i = 1; i < indices.length; i++) {
      var k = String.fromCharCode(indices[i]), seq = prefix + k;
      if (Object.prototype.hasOwnProperty.call(dict, seq)) { prefix = seq; continue; }
      emit(dict[prefix]);
      dict[seq] = next++;
      if (next - 1 >= (1 << codeSize) && codeSize < 12) codeSize++;
      if (next > 4095) { emit(clear); reset(); }
      prefix = k;
    }
    emit(dict[prefix]); emit(eoi);
    if (curBits) bytes.push(cur & 255);
    return bytes;
  }

  // frames: array of Uint8Array palette-index planes (w*h each).
  function encodeGIF(width, height, frames, delayCs, loop) {
    var out = [], i, b;
    function pushStr(s) { for (var j = 0; j < s.length; j++) out.push(s.charCodeAt(j)); }
    function push16(v) { out.push(v & 255, (v >> 8) & 255); }
    pushStr("GIF89a"); push16(width); push16(height);
    out.push(0xF7, 0, 0); // global palette, 256 colours
    var pal = gifPalette();
    for (i = 0; i < pal.length; i++) out.push(pal[i]);
    // NETSCAPE2.0 looping extension (0 = loop forever). Without this block a
    // GIF plays exactly once in spec-honouring viewers.
    out.push(0x21, 0xFF, 11); pushStr("NETSCAPE2.0"); out.push(3, 1); push16(loop == null ? 0 : Math.max(0, loop | 0)); out.push(0);
    var delay = Math.max(2, delayCs | 0);
    frames.forEach(function (frame) {
      out.push(0x21, 0xF9, 4, 4); push16(delay); out.push(0, 0); // GCE (disposal 1)
      out.push(0x2C); push16(0); push16(0); push16(width); push16(height); out.push(0);
      out.push(8); // LZW minimum code size
      var data = lzwEncode(frame, 8);
      for (i = 0; i < data.length; i += 255) {
        var chunk = data.slice(i, i + 255);
        out.push(chunk.length);
        for (b = 0; b < chunk.length; b++) out.push(chunk[b]);
      }
      out.push(0);
    });
    out.push(0x3B);
    return new Uint8Array(out);
  }

  // ── Pixel operations on {data:Uint8ClampedArray} ────────────────────
  function dist(r, g, b, t) {
    var dr = r - t.r, dg = g - t.g, db = b - t.b;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  }
  // Make pixels within tol of target transparent (soft edge falloff).
  function chromaKey(img, target, tol) {
    var d = img.data, removed = 0, i;
    for (i = 0; i < d.length; i += 4) {
      var dd = dist(d[i], d[i + 1], d[i + 2], target);
      if (dd <= tol) { d[i + 3] = 0; removed++; }
      else if (dd <= tol * 1.6) d[i + 3] = Math.round(d[i + 3] * (dd - tol) / (tol * 0.6));
    }
    return removed;
  }
  function removeWhite(img, tol) {
    // Full removal only for near-pure white (min channel >= 245 at the
    // default); below that a wide feather fades alpha, so light-grey subject
    // matter (a white product's shadow side) is not eaten whole.
    tol = tol == null ? 24 : tol;
    var full = Math.max(245, 255 - Math.round(tol * 0.4)), feather = Math.max(20, tol * 2);
    var d = img.data, removed = 0, i;
    for (i = 0; i < d.length; i += 4) {
      var m = Math.min(d[i], d[i + 1], d[i + 2]);
      if (m >= full) { if (d[i + 3] > 0) removed++; d[i + 3] = 0; }
      else if (m > full - feather) d[i + 3] = Math.round(d[i + 3] * (full - m) / feather);
    }
    return removed;
  }
  // Scanned signature: keep dark ink as solid black, drop the paper.
  function extractSignature(img, threshold) {
    var d = img.data, kept = 0, i, lum;
    threshold = threshold == null ? 180 : threshold;
    var w = img.width || 0, minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
    for (i = 0; i < d.length; i += 4) {
      lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (lum < threshold) { d[i] = 20; d[i + 1] = 20; d[i + 2] = 40; d[i + 3] = Math.round(255 * (threshold - lum) / threshold); kept++;
        if (w) { var px = (i / 4) % w, py = Math.floor((i / 4) / w); if (px < minX) minX = px; if (px > maxX) maxX = px; if (py < minY) minY = py; if (py > maxY) maxY = py; }
      }
      else d[i + 3] = 0;
    }
    img._inkBBox = maxX >= 0 ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } : null;
    return kept;
  }
  extractSignature.bboxOf = function (img) { return img._inkBBox || null; };
  // Green chroma key + spill reduction (clamp green to max(r,b) nearby).
  function greenScreen(img, tol) {
    tol = tol == null ? 30 : tol;
    var d = img.data, removed = 0, i;
    for (i = 0; i < d.length; i += 4) {
      var r = d[i], g = d[i + 1], b = d[i + 2];
      var excess = g - Math.max(r, b);
      if (g > 60 && excess > 0) {
        // Partial-alpha ramp across the tolerance band (soft key edges),
        // fully transparent only well past the threshold.
        var a = Math.max(0, Math.min(1, 1 - (excess - tol * 0.4) / (tol + 40)));
        if (excess > tol && a <= 0.02) { if (d[i + 3] > 0) removed++; d[i + 3] = 0; }
        else { d[i + 3] = Math.round(d[i + 3] * a); d[i + 1] = Math.max(r, b); } // de-spill fringe
      }
    }
    return removed;
  }

  var ASCII_RAMP = " .:-=+*#%@";
  var ASCII_RAMPS = { detailed: " .:-=+*#%@", simple: " .:+#@", blocks: " ░▒▓█" };
  function asciiArt(px, cols, opts) {
    opts = opts || {};
    var RAMP = ASCII_RAMPS[opts.charset] || ASCII_RAMP;
    cols = Math.max(1, cols | 0);
    var rows = Math.max(1, Math.round(cols * (px.height / px.width) * 0.5));
    var lines = [], cx, cy, sx, sy, x, y, sum, n, v;
    for (cy = 0; cy < rows; cy++) {
      var line = "";
      for (cx = 0; cx < cols; cx++) {
        sum = 0; n = 0;
        sx = Math.floor(cx * px.width / cols); sy = Math.floor(cy * px.height / rows);
        for (y = sy; y < Math.max(sy + 1, Math.floor((cy + 1) * px.height / rows)) && y < px.height; y++)
          for (x = sx; x < Math.max(sx + 1, Math.floor((cx + 1) * px.width / cols)) && x < px.width; x++) {
            var p = (y * px.width + x) * 4;
            sum += 0.299 * px.data[p] + 0.587 * px.data[p + 1] + 0.114 * px.data[p + 2]; n++;
          }
        v = n ? sum / n / 255 : 1;
        if (opts.invert) v = 1 - v;
        line += RAMP[Math.min(RAMP.length - 1, Math.floor((1 - v) * RAMP.length))];
      }
      lines.push(line);
    }
    return lines.join("\n");
  }

  // ── DOM scaffolding ─────────────────────────────────────────────────
  function canvas(w, h) { var c = document.createElement("canvas"); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }

  function saveRow(defName, getCanvas, type) {
    var row = TK.el('<div class="btn-row"><label class="fld inline"><span>File name</span><input class="nm" value="' + TK.esc(defName) + '"></label>' +
      '<button type="button" class="btn primary">Download</button><span class="note"></span></div>');
    row.querySelector(".btn").addEventListener("click", async function () {
      try {
        var c = typeof getCanvas === "function" ? getCanvas() : getCanvas;
        var blob = await TK.canvasToBlob(c, type || "image/png");
        if (blob) TK.download(blob, row.querySelector(".nm").value || defName);
      } catch (e) { TK.toast(e.message); }
    });
    return row;
  }

  // Single-image workspace (local copy of the tools-image pattern).
  function workspace(root, label) {
    var w = { file: null, img: null, url: null, onLoad: null };
    var dz = TK.dropzone({ accept: "image/*", multiple: false, label: label || "Drop an image here or click to choose", onFiles: async function (files) {
      try {
        if (w.url) URL.revokeObjectURL(w.url);
        var loaded = await TK.loadImage(files[0]);
        w.file = files[0]; w.img = loaded.img; w.url = loaded.url;
        preview.src = loaded.url;
        meta.textContent = files[0].name + " · " + (loaded.img.naturalWidth || 0) + "×" + (loaded.img.naturalHeight || 0) + " · " + TK.fmtBytes(files[0].size);
        stage.hidden = false;
        if (w.onLoad) w.onLoad();
      } catch (e) { TK.toast(e.message); }
    } });
    root.appendChild(dz);
    var stage = TK.el('<div class="img-stage" hidden><img class="preview" alt="Preview"><p class="muted meta"></p><div class="tool-controls"></div><div class="tool-out"></div></div>');
    root.appendChild(stage);
    var preview = stage.querySelector(".preview"), meta = stage.querySelector(".meta");
    w.controls = stage.querySelector(".tool-controls");
    w.out = stage.querySelector(".tool-out");
    w.draw = function () {
      var c = canvas(w.img.naturalWidth, w.img.naturalHeight);
      c.getContext("2d").drawImage(w.img, 0, 0);
      return c;
    };
    w.require = function () { if (!w.img) { TK.toast("Choose an image first"); return false; } return true; };
    return w;
  }

  async function zipDownload(files, zipName) {
    if (typeof JSZip === "undefined") { TK.toast("ZIP library still loading — try again in a second"); return; }
    var zip = new JSZip();
    files.forEach(function (f) { zip.file(f.name, f.blob); });
    TK.download(await zip.generateAsync({ type: "blob" }), zipName);
  }
  function baseName(name) { return String(name || "image").replace(/\.[^.]+$/, ""); }
  function outName(name, suffix, ext) { return baseName(name) + suffix + "." + ext; }

  // Generic multi-file batch runner: settings HTML + per-file process(file)->{canvas,type,ext,suffix}
  function batchTool(root, cfg) {
    var files = [];
    var wrap = TK.el('<div class="batchtool"><div class="tool-controls">' + cfg.settings + '</div><div class="btn-row">' +
      '<button type="button" class="btn primary go">Process all</button>' +
      '<button type="button" class="btn dlzip" disabled>Download all (.zip)</button><span class="note"></span></div>' +
      '<div class="tool-out"></div></div>');
    var dz = TK.dropzone({ accept: "image/*", multiple: true, label: cfg.label || "Drop images here or click to choose (you can pick many)", onFiles: function (fs) {
      files = files.concat(fs); renderList();
    } });
    root.appendChild(dz); root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out"), note = wrap.querySelector(".note"), zipBtn = wrap.querySelector(".dlzip");
    var done = [];
    function renderList() {
      out.innerHTML = files.length ? "<p>" + files.length + " file(s) queued: " + files.map(function (f) { return TK.esc(f.name); }).join(", ") + "</p>" : "";
    }
    wrap.querySelector(".go").addEventListener("click", async function () {
      if (!files.length) { TK.toast("Choose at least one image"); return; }
      done = []; zipBtn.disabled = true; note.textContent = "Working…";
      var list = TK.el('<div class="batch-results"></div>'); out.innerHTML = ""; out.appendChild(list);
      for (var i = 0; i < files.length; i++) {
        var f = files[i], row = TK.el('<p class="muted">' + TK.esc(f.name) + " — …</p>"); list.appendChild(row);
        try {
          var loaded = await TK.loadImage(f);
          var res = cfg.process(loaded.img, wrap, f);
          var blob = await TK.canvasToBlob(res.canvas, res.type || "image/png", res.quality);
          URL.revokeObjectURL(loaded.url);
          if (!blob) throw new Error("encode failed");
          var name = res.prefix ? (res.prefix + baseName(f.name) + "." + (res.ext || "png")) : outName(f.name, res.suffix || cfg.suffix || "-done", res.ext || "png");
          done.push({ name: name, blob: blob });
          row.innerHTML = TK.esc(f.name) + ": " + TK.fmtBytes(f.size) + " → <strong>" + TK.fmtBytes(blob.size) + "</strong> (" + (blob.size <= f.size ? "−" : "+") + Math.abs(Math.round((1 - blob.size / f.size) * 100)) + "%) ";
          var b = TK.el('<button type="button" class="btn ghost">Download</button>');
          (function (bl, nm, btn) { btn.addEventListener("click", function () { TK.download(bl, nm); }); })(blob, name, b);
          row.appendChild(b);
        } catch (e) { row.textContent = f.name + " — ⚠ " + e.message; }
      }
      note.textContent = done.length + " of " + files.length + " done.";
      zipBtn.disabled = !done.length;
    });
    zipBtn.addEventListener("click", function () { if (done.length) zipDownload(done, cfg.zipName || "toolkaro-images.zip"); });
    return wrap;
  }
  function num(wrap, sel, def) { var el = wrap.querySelector(sel); var v = el ? parseFloat(el.value) : NaN; return isNaN(v) ? def : v; }
  function val(wrap, sel, def) { var el = wrap.querySelector(sel); return el ? el.value : def; }
  function checked(wrap, sel) { var el = wrap.querySelector(sel); return !!(el && el.checked); }

  var FMT = { png: { mime: "image/png", ext: "png" }, jpeg: { mime: "image/jpeg", ext: "jpg" }, webp: { mime: "image/webp", ext: "webp" } };
  function fmtSelect(cls, def) {
    return '<label class="fld inline"><span>Format</span><select class="' + cls + '">' +
      ["png", "jpeg", "webp"].map(function (k) { return '<option value="' + k + '"' + (k === def ? " selected" : "") + ">" + k.toUpperCase() + "</option>"; }).join("") + "</select></label>";
  }
  function encodeCanvas(img, w, h, fmtKey, bg) {
    var c = canvas(w, h), ctx = c.getContext("2d");
    if (fmtKey === "jpeg" && bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(img, 0, 0, w, h);
    return c;
  }

  // ── 1–7) Batch tools ────────────────────────────────────────────────
  TK.register("batch-image-processor", function (root) {
    batchTool(root, {
      zipName: "batch-processed.zip", suffix: "-processed",
      settings: '<label class="fld inline"><span>Max width (px, 0 = keep)</span><input type="number" class="bw" value="1200" min="0"></label>' +
        '<label class="fld inline"><span>Max height (px, 0 = keep)</span><input type="number" class="bh" value="0" min="0"></label>' +
        fmtSelect("fmt", "jpeg") +
        '<label class="fld inline"><span>Quality %</span><input type="number" class="q" value="85" min="5" max="100"></label>' +
        '<label class="fld inline"><span>Name tag (added after the file name)</span><input class="pfx" value="img-"></label>',
      process: function (img, wrap) {
        var fit = fitSize(img.naturalWidth, img.naturalHeight, num(wrap, ".bw", 0) || 0, num(wrap, ".bh", 0) || 0);
        var fk = val(wrap, ".fmt", "jpeg");
        return { canvas: encodeCanvas(img, fit.width, fit.height, fk, "#ffffff"), type: FMT[fk].mime, ext: FMT[fk].ext, quality: num(wrap, ".q", 85) / 100, suffix: "-" + (val(wrap, ".pfx", "img-") || "img-") + "processed" };
      }
    });
  }, fitSize);

  TK.register("batch-resize-images", function (root) {
    batchTool(root, {
      zipName: "batch-resized.zip", suffix: "-resized",
      settings: '<label class="fld inline"><span>Width (px)</span><input type="number" class="bw" value="800" min="1"></label>' +
        '<label class="fld inline"><span>Height (px, 0 = auto)</span><input type="number" class="bh" value="0" min="0"></label>' +
        '<label class="chk"><input type="checkbox" class="lock" checked> Keep aspect ratio (height auto) — untick to stretch to the exact box</label>' + fmtSelect("fmt", "png"),
      process: function (img, wrap) {
        var w = Math.max(1, num(wrap, ".bw", 800)), h = num(wrap, ".bh", 0);
        if (!h || checked(wrap, ".lock")) h = Math.round(w * img.naturalHeight / img.naturalWidth);
        var fk = val(wrap, ".fmt", "png");
        return { canvas: encodeCanvas(img, w, h, fk, "#ffffff"), type: FMT[fk].mime, ext: FMT[fk].ext, quality: 0.92 };
      }
    });
  }, fitSize);

  var CONV_PAIRS = {
    "jpg-to-png": ["jpeg", "png"], "png-to-jpg": ["png", "jpeg"], "jpg-to-webp": ["jpeg", "webp"],
    "png-to-webp": ["png", "webp"], "webp-to-jpg": ["webp", "jpeg"], "webp-to-png": ["webp", "png"],
    "avif-to-jpg": ["avif", "jpeg"], "avif-to-png": ["avif", "png"], "bmp-to-png": ["bmp", "png"], "gif-to-png": ["gif", "png"]
  };
  function converterConfig(id) {
    var p = CONV_PAIRS[id];
    return { from: p[0], to: p[1], mime: FMT[p[1]].mime, ext: FMT[p[1]].ext, needsBg: p[1] === "jpeg", lossless: p[1] === "png" };
  }

  TK.register("batch-image-converter", function (root) {
    batchTool(root, {
      zipName: "batch-converted.zip", suffix: "-converted",
      settings: fmtSelect("fmt", "webp") + '<label class="fld inline"><span>Background (for JPG)</span><input type="color" class="bg" value="#ffffff"></label>' +
        '<label class="fld inline"><span>Quality %</span><input type="number" class="q" value="90" min="5" max="100"></label>',
      process: function (img, wrap) {
        var fk = val(wrap, ".fmt", "webp");
        return { canvas: encodeCanvas(img, img.naturalWidth, img.naturalHeight, fk, val(wrap, ".bg", "#ffffff")), type: FMT[fk].mime, ext: FMT[fk].ext, quality: num(wrap, ".q", 90) / 100 };
      }
    });
  }, converterConfig);

  TK.register("batch-image-compressor", function (root) {
    batchTool(root, {
      zipName: "batch-compressed.zip", suffix: "-compressed",
      settings: '<label class="fld inline"><span>Quality <b class="qv">60</b>%</span><input type="range" class="q" min="5" max="100" value="60"></label>' + fmtSelect("fmt", "jpeg"),
      process: function (img, wrap) {
        var fk = val(wrap, ".fmt", "jpeg");
        return { canvas: encodeCanvas(img, img.naturalWidth, img.naturalHeight, fk, "#ffffff"), type: FMT[fk].mime, ext: FMT[fk].ext, quality: num(wrap, ".q", 60) / 100 };
      }
    });
    var q = root.querySelector(".q");
    if (q) q.addEventListener("input", function () { var b = root.querySelector(".qv"); if (b) b.textContent = q.value; });
  }, null);

  TK.register("batch-rotate-images", function (root) {
    batchTool(root, {
      zipName: "batch-rotated.zip", suffix: "-rotated",
      settings: '<label class="fld inline"><span>Rotate</span><select class="deg"><option value="90">90° clockwise</option><option value="180">180°</option><option value="270">90° anti-clockwise</option></select></label>' + fmtSelect("fmt", "png"),
      process: function (img, wrap) {
        var deg = num(wrap, ".deg", 90), b = rotatedBounds(img.naturalWidth, img.naturalHeight, deg);
        var c = canvas(b.width, b.height), ctx = c.getContext("2d");
        ctx.translate(b.width / 2, b.height / 2); ctx.rotate(deg * Math.PI / 180);
        ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
        var fk = val(wrap, ".fmt", "png");
        return { canvas: c, type: FMT[fk].mime, ext: FMT[fk].ext, quality: 0.92 };
      }
    });
  }, rotatedBounds);

  TK.register("batch-crop-to-ratio", function (root) {
    batchTool(root, {
      zipName: "batch-cropped.zip", suffix: "-cropped",
      settings: '<label class="fld inline"><span>Aspect ratio</span><select class="ratio"><option value="1:1">1 : 1 (square)</option><option value="4:3">4 : 3</option><option value="3:2">3 : 2</option><option value="16:9">16 : 9</option><option value="9:16">9 : 16 (story)</option><option value="3:4">3 : 4</option></select></label>' + fmtSelect("fmt", "png"),
      process: function (img, wrap) {
        var parts = val(wrap, ".ratio", "1:1").split(":"), r = cropRect(img.naturalWidth, img.naturalHeight, +parts[0], +parts[1]);
        var c = canvas(r.width, r.height);
        c.getContext("2d").drawImage(img, r.x, r.y, r.width, r.height, 0, 0, r.width, r.height);
        var fk = val(wrap, ".fmt", "png");
        return { canvas: c, type: FMT[fk].mime, ext: FMT[fk].ext, quality: 0.92 };
      }
    });
  }, cropRect);

  TK.register("rotate-flip-crop-image", function (root) {
    var w = workspace(root);
    w.controls.innerHTML = '<label class="fld inline"><span>Rotate</span><select class="deg"><option value="0">0°</option><option value="90">90° CW</option><option value="180">180°</option><option value="270">90° CCW</option></select></label>' +
      '<label class="chk"><input type="checkbox" class="fh"> Flip horizontal</label>' +
      '<label class="chk"><input type="checkbox" class="fv"> Flip vertical</label>' +
      '<label class="fld inline"><span>Crop to ratio</span><select class="ratio"><option value="">None</option><option value="1:1">1:1</option><option value="4:3">4:3</option><option value="16:9">16:9</option><option value="9:16">9:16</option></select></label>' +
      '<button type="button" class="btn primary go">Apply</button>';
    w.controls.querySelector(".go").addEventListener("click", function () {
      if (!w.require()) return;
      var deg = parseInt(w.controls.querySelector(".deg").value, 10) || 0;
      var b = rotatedBounds(w.img.naturalWidth, w.img.naturalHeight, deg);
      var c = canvas(b.width, b.height), ctx = c.getContext("2d");
      ctx.translate(b.width / 2, b.height / 2); ctx.rotate(deg * Math.PI / 180);
      ctx.scale(w.controls.querySelector(".fh").checked ? -1 : 1, w.controls.querySelector(".fv").checked ? -1 : 1);
      ctx.drawImage(w.img, -w.img.naturalWidth / 2, -w.img.naturalHeight / 2);
      var rv = w.controls.querySelector(".ratio").value;
      if (rv) {
        var p = rv.split(":"), r = cropRect(c.width, c.height, +p[0], +p[1]);
        var c2 = canvas(r.width, r.height);
        try { c2.getContext("2d").drawImage(c, r.x, r.y, r.width, r.height, 0, 0, r.width, r.height); c = c2; } catch (e) { /* jsdom stub */ }
      }
      w.out.innerHTML = ""; w.out.appendChild(saveRow("edited.png", c));
    });
  }, { rotatedBounds: rotatedBounds, cropRect: cropRect });

  // ── 8–9) Stitching ──────────────────────────────────────────────────
  function stitchLayoutNormalized(sizes, vertical, gap, normalize) {
    if (!normalize || !sizes.length) return stitchLayout(sizes, vertical, gap);
    var target = vertical ? Math.min.apply(null, sizes.map(function (q) { return q.width; })) : Math.min.apply(null, sizes.map(function (q) { return q.height; }));
    var scaled = sizes.map(function (q) { var f = vertical ? target / q.width : target / q.height; return { width: Math.max(1, Math.round(q.width * f)), height: Math.max(1, Math.round(q.height * f)) }; });
    var lay = stitchLayout(scaled, vertical, gap); lay.scaledSizes = scaled; return lay;
  }
  function stitchTool(root, vertical) {
    var files = [];
    var dz = TK.dropzone({ accept: "image/*", multiple: true, label: "Drop the images to stitch, in order", onFiles: function (fs) { files = files.concat(fs); renderQueue(); } });
    root.appendChild(dz);
    var ctl = TK.el('<div class="tool-controls"><label class="fld inline"><span>Gap (px)</span><input type="number" class="gap" value="0" min="0" max="200"></label>' +
      '<label class="fld inline"><span>Background</span><input type="color" class="bg" value="#ffffff"></label>' +
      '<label class="chk"><input type="checkbox" class="norm" checked> Match ' + (vertical ? "width" : "height") + ' (scale to smallest)</label>' +
      '<button type="button" class="btn primary go">Stitch</button><span class="note"></span><div class="queue"></div><div class="tool-out"></div></div>');
    function renderQueue() {
      note.textContent = files.length + " image(s) queued.";
      var q = ctl.querySelector(".queue"); q.innerHTML = "";
      files.forEach(function (f, i) {
        var row = TK.el('<p class="muted">' + (i + 1) + ". " + TK.esc(f.name) + ' <button type="button" class="btn ghost rm">Remove</button></p>');
        row.querySelector(".rm").addEventListener("click", function () { files.splice(i, 1); renderQueue(); });
        q.appendChild(row);
      });
    }
    root.appendChild(ctl);
    var note = ctl.querySelector(".note"), out = ctl.querySelector(".tool-out");
    ctl.querySelector(".go").addEventListener("click", async function () {
      if (files.length < 2) { TK.toast("Pick at least two images"); return; }
      try {
        var imgs = [];
        for (var i = 0; i < files.length; i++) { var ld = await TK.loadImage(files[i]); imgs.push(ld.img); }
        var sizes = imgs.map(function (im) { return { width: im.naturalWidth, height: im.naturalHeight }; });
        var layout = stitchLayoutNormalized(sizes, vertical, parseInt(ctl.querySelector(".gap").value, 10) || 0, ctl.querySelector(".norm").checked);
        var c = canvas(layout.width, layout.height), ctx = c.getContext("2d");
        ctx.fillStyle = ctl.querySelector(".bg").value; ctx.fillRect(0, 0, c.width, c.height);
        imgs.forEach(function (im, idx) { var sz = layout.scaledSizes ? layout.scaledSizes[idx] : sizes[idx]; ctx.drawImage(im, layout.offsets[idx].x, layout.offsets[idx].y, sz.width, sz.height); });
        out.innerHTML = "<p>Stitched size: <strong>" + c.width + "×" + c.height + "</strong></p>";
        out.appendChild(saveRow(vertical ? "stitched-vertical.png" : "stitched-side-by-side.png", c));
      } catch (e) { TK.toast(e.message); }
    });
  }
  TK.register("stitch-screenshots-vertical", function (root) { stitchTool(root, true); }, function (sizes, gap) { return stitchLayout(sizes, true, gap); });
  TK.register("stitch-images-side-by-side", function (root) { stitchTool(root, false); }, function (sizes, gap) { return stitchLayout(sizes, false, gap); });
  TK.tools["stitch-screenshots-vertical"].stitchLayoutNormalized = stitchLayoutNormalized;

  // ── 10–14) Frames & mockups ─────────────────────────────────────────
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  var frameOpts = { url: "https://example.com", title: "Screenshot", bg: "#ffffff" };
  function frameTool(root, kind, defName) {
    var w = workspace(root, "Drop the screenshot or photo to frame");
    if (kind === "browser") { var u = TK.el('<label class="fld inline"><span>Address bar URL</span><input class="furl" value="https://example.com"></label>'); w.controls.appendChild(u); u.querySelector("input").addEventListener("input", function () { frameOpts.url = this.value; }); }
    if (kind === "macos" || kind === "windows") { var t = TK.el('<label class="fld inline"><span>Window title</span><input class="ftitle" value="Screenshot"></label>'); w.controls.appendChild(t); t.querySelector("input").addEventListener("input", function () { frameOpts.title = this.value; }); }
    if (kind === "phone" || kind === "laptop") { var bgr = TK.el('<label class="fld inline"><span>Backdrop</span><input type="color" class="fbg" value="#ffffff"></label>'); w.controls.appendChild(bgr); bgr.querySelector("input").addEventListener("input", function () { frameOpts.bg = this.value; }); }
    var btn = TK.el('<button type="button" class="btn primary">Create framed image</button>');
    w.controls.appendChild(btn);
    btn.addEventListener("click", function () {
      if (!w.require()) return;
      try { w.out.innerHTML = ""; w.out.appendChild(saveRow(defName, drawFrame(kind, w.img, frameOpts))); }
      catch (e) { TK.toast(e.message); }
    });
  }
  function drawFrame(kind, img, opts) {
    opts = opts || {};
    var iw = img.naturalWidth, ih = img.naturalHeight, c, ctx, pad, bar;
    if (kind === "browser") {
      bar = Math.max(28, Math.round(iw * 0.055)); pad = 6;
      c = canvas(iw + pad * 2, ih + bar + pad); ctx = c.getContext("2d");
      ctx.fillStyle = "#dee1e6"; rr(ctx, 0, 0, c.width, c.height, 10); ctx.fill();
      ctx.fillStyle = "#f1f3f4"; ctx.fillRect(0, bar * 0.62, c.width, bar * 0.38 + pad);
      ["#ff5f57", "#febc2e", "#28c840"].forEach(function (col, i) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(16 + i * 20, bar * 0.31, 6, 0, 7); ctx.fill();
      });
      ctx.fillStyle = "#ffffff"; rr(ctx, 90, bar * 0.14, c.width - 106, bar * 0.36, 6); ctx.fill();
      ctx.fillStyle = "#5f6368"; ctx.font = Math.round(bar * 0.22) + "px system-ui, sans-serif";
      ctx.fillText(opts.url || "https://example.com", 100, bar * 0.38);
      ctx.drawImage(img, pad, bar);
    } else if (kind === "macos") {
      bar = Math.max(26, Math.round(iw * 0.05)); pad = 4;
      c = canvas(iw + pad * 2, ih + bar + pad); ctx = c.getContext("2d");
      ctx.fillStyle = "#ececec"; rr(ctx, 0, 0, c.width, c.height, 10); ctx.fill();
      ["#ff5f57", "#febc2e", "#28c840"].forEach(function (col, i) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(15 + i * 19, bar / 2, 6, 0, 7); ctx.fill();
      });
      ctx.fillStyle = "#3c3c3c"; ctx.font = Math.round(bar * 0.42) + "px system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(opts.title || "Screenshot", c.width / 2, bar * 0.68); ctx.textAlign = "left";
      ctx.drawImage(img, pad, bar);
    } else if (kind === "windows") {
      bar = Math.max(26, Math.round(iw * 0.05)); pad = 4;
      c = canvas(iw + pad * 2, ih + bar + pad); ctx = c.getContext("2d");
      ctx.fillStyle = "#f3f3f3"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = "#c8c8c8"; ctx.strokeRect(0.5, 0.5, c.width - 1, c.height - 1);
      ctx.fillStyle = "#202020"; ctx.font = Math.round(bar * 0.42) + "px system-ui, sans-serif";
      ctx.fillText(opts.title || "Screenshot", 12, bar * 0.68);
      // Window controls drawn as paths (no font glyphs, consistent everywhere).
      ctx.strokeStyle = "#202020"; ctx.lineWidth = 1.6;
      var cy = bar / 2, x1 = c.width - 138, x2 = c.width - 92, x3 = c.width - 46;
      ctx.beginPath(); ctx.moveTo(x1 - 9, cy); ctx.lineTo(x1 + 9, cy); ctx.stroke();
      ctx.strokeRect(x2 - 8, cy - 8, 16, 16);
      ctx.beginPath(); ctx.moveTo(x3 - 8, cy - 8); ctx.lineTo(x3 + 8, cy + 8); ctx.moveTo(x3 + 8, cy - 8); ctx.lineTo(x3 - 8, cy + 8); ctx.stroke();
      ctx.drawImage(img, pad, bar);
    } else if (kind === "phone") {
      pad = Math.max(10, Math.round(iw * 0.045));
      // (Frame follows the screenshot; for portrait app shots this reads as a phone. Backdrop colour is applied by the caller canvas background where set.)
      var rad = pad * 3.2;
      c = canvas(iw + pad * 2, ih + pad * 2 + Math.round(pad * 0.6)); ctx = c.getContext("2d");
      ctx.fillStyle = "#111111"; rr(ctx, 0, 0, c.width, c.height, rad); ctx.fill();
      ctx.save(); rr(ctx, pad, pad, iw, ih, rad * 0.72); ctx.clip(); ctx.drawImage(img, pad, pad); ctx.restore();
      ctx.fillStyle = "#111111"; rr(ctx, c.width / 2 - iw * 0.16, pad * 0.9, iw * 0.32, pad * 0.85, pad * 0.42); ctx.fill();
    } else { // laptop
      var base = Math.round(ih * 0.09), side = Math.round(iw * 0.035);
      pad = Math.max(8, Math.round(iw * 0.02));
      c = canvas(iw + (pad + side) * 2, ih + pad * 2 + base); ctx = c.getContext("2d");
      ctx.fillStyle = "#1c1c1e"; rr(ctx, side, 0, iw + pad * 2, ih + pad * 2, 12); ctx.fill();
      ctx.fillStyle = "#000000"; ctx.beginPath(); ctx.arc(c.width / 2, pad * 0.55, 3, 0, 7); ctx.fill();
      ctx.drawImage(img, side + pad, pad);
      ctx.fillStyle = "#3a3a3c"; rr(ctx, 0, ih + pad * 2, c.width, base, 8); ctx.fill();
      ctx.fillStyle = "#555557"; rr(ctx, c.width / 2 - iw * 0.14, ih + pad * 2, iw * 0.28, base * 0.32, 4); ctx.fill();
    }
    return c;
  }
  TK.register("browser-mockup", function (root) { frameTool(root, "browser", "browser-mockup.png"); }, null);
  TK.register("macos-window-frame", function (root) { frameTool(root, "macos", "macos-window.png"); }, null);
  TK.register("windows-window-frame", function (root) { frameTool(root, "windows", "windows-window.png"); }, null);
  TK.register("phone-mockup", function (root) { frameTool(root, "phone", "phone-mockup.png"); }, null);
  TK.register("laptop-mockup", function (root) { frameTool(root, "laptop", "laptop-mockup.png"); }, null);

  // ── 15–24) Dedicated converters ─────────────────────────────────────
  var CONV_COPY = {
    "jpg-to-png": "Turn a JPG photo into a lossless PNG.",
    "png-to-jpg": "Turn a PNG into a compact JPG, painting transparency onto the background colour you pick.",
    "jpg-to-webp": "Turn a JPG into a smaller modern WebP file.",
    "png-to-webp": "Turn a PNG into WebP, keeping transparency.",
    "webp-to-jpg": "Turn a WebP image into a widely supported JPG.",
    "webp-to-png": "Turn a WebP image into a lossless PNG.",
    "avif-to-jpg": "Turn an AVIF image into a JPG that opens everywhere.",
    "avif-to-png": "Turn an AVIF image into a lossless PNG.",
    "bmp-to-png": "Turn an old-school BMP bitmap into a PNG.",
    "gif-to-png": "Save the first frame of a GIF as a PNG still."
  };
  Object.keys(CONV_PAIRS).forEach(function (id) {
    var cfg = converterConfig(id);
    TK.register(id, function (root) {
      var w = workspace(root, "Drop a " + cfg.from.toUpperCase() + " image to convert");
      var lossless = cfg.to === "png";
      var html = "";
      if (cfg.needsBg) html += '<label class="fld inline"><span>Background colour</span><input type="color" class="bg" value="#ffffff"></label>';
      if (!lossless) html += '<label class="fld inline"><span>Quality %</span><input type="number" class="q" value="92" min="5" max="100"></label>';
      if (cfg.to === "webp") html += '<label class="chk"><input type="checkbox" class="ll"> Lossless WebP (quality is ignored in this mode)</label>';
      html += '<button type="button" class="btn primary go">Convert to ' + cfg.to.toUpperCase() + "</button>" +
        '<p class="muted">' + TK.esc(CONV_COPY[id]) + (lossless ? " PNG is lossless, so there is no quality setting to adjust." : "") + (cfg.from === "avif" ? " Note: the first frame is used for animated AVIFs, and decoding depends on your browser's AVIF support — if the file will not open, that support is the likely cause." : "") + (cfg.from === "gif" ? " The first frame of the GIF is saved." : "") + " Your browser decodes the file natively — nothing is uploaded.</p>";
      w.controls.innerHTML = html;
      w.controls.querySelector(".go").addEventListener("click", async function () {
        if (!w.require()) return;
        var bgEl = w.controls.querySelector(".bg");
        var c = encodeCanvas(w.img, w.img.naturalWidth, w.img.naturalHeight, cfg.to === "jpeg" ? "jpeg" : "png", bgEl ? bgEl.value : "#ffffff");
        if (cfg.to === "webp") { c = w.draw(); }
        var qEl = w.controls.querySelector(".q");
        var llEl = w.controls.querySelector(".ll");
        var blob = await TK.canvasToBlob(c, cfg.mime, llEl && llEl.checked ? 1 : qEl ? (parseFloat(qEl.value) || 92) / 100 : undefined);
        if (!blob) { TK.toast("This browser could not encode that format"); return; }
        w.out.innerHTML = "<p>Converted: <strong>" + TK.fmtBytes(blob.size) + "</strong></p>";
        var b = TK.el('<button type="button" class="btn primary">Download .' + cfg.ext + "</button>");
        b.addEventListener("click", function () { TK.download(blob, outName(w.file.name, "-converted", cfg.ext)); });
        w.out.appendChild(b);
      });
    }, cfg);
  });

  // ── 25) GIF Maker ───────────────────────────────────────────────────
  TK.register("gif-maker", function (root) {
    var files = [];
    var dz = TK.dropzone({ accept: "image/*", multiple: true, label: "Drop the frames for your animated GIF, in order", onFiles: function (fs) { files = files.concat(fs); note.textContent = files.length + " frame(s) queued."; } });
    root.appendChild(dz);
    var ctl = TK.el('<div class="tool-controls"><label class="fld inline"><span>Frame delay (ms)</span><input type="number" class="delay" value="300" min="20" max="5000" step="10"></label>' +
      '<label class="fld inline"><span>Width (px)</span><input type="number" class="gw" value="480" min="16" max="1024"></label>' +
      '<label class="fld inline"><span>Loop</span><select class="loop"><option value="0">Forever</option><option value="1">Once (2 plays)</option><option value="5">5 times</option></select></label>' +
      '<button type="button" class="btn primary go">Build GIF</button><span class="note"></span><p class="muted">Frames are letterboxed to a common size (never stretched), dithered onto the GIF palette, and transparency is flattened onto white.</p><div class="tool-out"></div></div>');
    root.appendChild(ctl);
    var note = ctl.querySelector(".note"), out = ctl.querySelector(".tool-out");
    ctl.querySelector(".go").addEventListener("click", async function () {
      if (files.length < 2) { TK.toast("Pick at least two frames"); return; }
      note.textContent = "Building…";
      try {
        var first = await TK.loadImage(files[0]);
        var gw = Math.max(16, parseInt(ctl.querySelector(".gw").value, 10) || 480);
        var gh = Math.max(1, Math.round(gw * first.img.naturalHeight / first.img.naturalWidth));
        var frames = [], imgs = [first.img];
        for (var i = 1; i < files.length; i++) imgs.push((await TK.loadImage(files[i])).img);
        for (i = 0; i < imgs.length; i++) {
          var c = canvas(gw, gh), ctx = c.getContext("2d");
          ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, gw, gh);
          var lr = letterboxRect(imgs[i].naturalWidth, imgs[i].naturalHeight, gw, gh);
          ctx.drawImage(imgs[i], lr.x, lr.y, lr.w, lr.h);
          var data = ctx.getImageData(0, 0, gw, gh).data;
          frames.push(ditherFrame(data, gw, gh));
        }
        var delayCs = Math.round((parseInt(ctl.querySelector(".delay").value, 10) || 300) / 10);
        var bytes = encodeGIF(gw, gh, frames, delayCs, parseInt(ctl.querySelector(".loop").value, 10) || 0);
        var blob = new Blob([bytes], { type: "image/gif" });
        note.textContent = "";
        out.innerHTML = "<p>Animated GIF: <strong>" + gw + "×" + gh + ", " + frames.length + " frames, " + TK.fmtBytes(blob.size) + "</strong></p>";
        var b = TK.el('<button type="button" class="btn primary">Download .gif</button>');
        b.addEventListener("click", function () { TK.download(blob, "animation.gif"); });
        out.appendChild(b);
      } catch (e) { note.textContent = ""; TK.toast(e.message); }
    });
  }, { encode: encodeGIF, quantize: quantizeIndex, palette: gifPalette, ditherFrame: ditherFrame, letterboxRect: letterboxRect });

  // ── 26) Letter / Emoji Favicon ──────────────────────────────────────
  TK.register("letter-emoji-favicon", function (root) {
    var wrap = TK.el('<div class="tool-controls">' +
      '<label class="fld inline grow"><span>Letter or emoji</span><input class="txt" value="K" maxlength="4"></label>' +
      '<label class="fld inline"><span>Background</span><input type="color" class="bg" value="#4f46e5"></label>' +
      '<label class="fld inline"><span>Text colour</span><input type="color" class="fg" value="#ffffff"></label>' +
      '<label class="chk"><input type="checkbox" class="round" checked> Rounded corners</label>' +
      '<div class="btn-row"><button type="button" class="btn primary png">Download PNG (512)</button>' +
      '<button type="button" class="btn ico">Download favicon.ico</button></div><div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    function draw(size) {
      var c = canvas(size, size), ctx = c.getContext("2d");
      ctx.fillStyle = wrap.querySelector(".bg").value;
      if (wrap.querySelector(".round").checked) { rr(ctx, 0, 0, size, size, size * 0.22); ctx.fill(); }
      else ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = wrap.querySelector(".fg").value;
      ctx.font = "bold " + Math.round(size * 0.62) + "px system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(wrap.querySelector(".txt").value || "?", size / 2, size * 0.54);
      return c;
    }
    wrap.querySelector(".png").addEventListener("click", async function () {
      var blob = await TK.canvasToBlob(draw(512), "image/png");
      if (blob) TK.download(blob, "favicon-512.png");
    });
    wrap.querySelector(".ico").addEventListener("click", async function () {
      try {
        var entries = [], sizes = [16, 32, 48];
        for (var i = 0; i < sizes.length; i++) {
          var blob = await TK.canvasToBlob(draw(sizes[i]), "image/png");
          entries.push({ size: sizes[i], bytes: new Uint8Array(await blob.arrayBuffer()) });
        }
        TK.download(new Blob([buildICO(entries)], { type: "image/x-icon" }), "favicon.ico");
        out.innerHTML = "<p>✓ favicon.ico (16/32/48) is downloading.</p>";
      } catch (e) { TK.toast(e.message); }
    });
  }, buildICO);

  // ── 27) Image to ICO ────────────────────────────────────────────────
  TK.register("image-to-ico", function (root) {
    var w = workspace(root, "Drop a square image to pack into a Windows .ico file");
    var btn = TK.el('<button type="button" class="btn primary">Build .ico (16–256)</button>');
    w.controls.appendChild(btn);
    btn.addEventListener("click", async function () {
      if (!w.require()) return;
      try {
        var sizes = [16, 24, 32, 48, 64, 128, 256], entries = [];
        for (var i = 0; i < sizes.length; i++) {
          var c = canvas(sizes[i], sizes[i]);
          var sq = cropRect(w.img.naturalWidth, w.img.naturalHeight, 1, 1);
          c.getContext("2d").drawImage(w.img, sq.x, sq.y, sq.width, sq.height, 0, 0, sizes[i], sizes[i]);
          var blob = await TK.canvasToBlob(c, "image/png");
          entries.push({ size: sizes[i], bytes: new Uint8Array(await blob.arrayBuffer()) });
        }
        var ico = buildICO(entries);
        TK.download(new Blob([ico], { type: "image/x-icon" }), outName(w.file.name, "", "ico"));
        w.out.innerHTML = "<p>✓ .ico built with " + sizes.length + " sizes (" + TK.fmtBytes(ico.length) + ").</p>";
      } catch (e) { TK.toast(e.message); }
    });
  }, buildICO);

  // ── 28) App Icon Generator ──────────────────────────────────────────
  TK.register("app-icon-generator", function (root) {
    var w = workspace(root, "Drop one square image (1024×1024 is ideal)");
    var btn = TK.el('<button type="button" class="btn primary">Generate icon set (ZIP)</button>');
    w.controls.appendChild(btn);
    btn.addEventListener("click", async function () {
      if (!w.require()) return;
      try {
        var sizes = [512, 192, 180, 167, 152, 120, 96, 72, 48, 32], files = [];
        var sq2 = cropRect(w.img.naturalWidth, w.img.naturalHeight, 1, 1);
        for (var i = 0; i < sizes.length; i++) {
          var c = canvas(sizes[i], sizes[i]);
          c.getContext("2d").drawImage(w.img, sq2.x, sq2.y, sq2.width, sq2.height, 0, 0, sizes[i], sizes[i]);
          files.push({ name: "icon-" + sizes[i] + "x" + sizes[i] + ".png", blob: await TK.canvasToBlob(c, "image/png") });
        }
        // Store icon (1024) + maskable variant with 20% safe-zone padding.
        var c1024 = canvas(1024, 1024); c1024.getContext("2d").drawImage(w.img, sq2.x, sq2.y, sq2.width, sq2.height, 0, 0, 1024, 1024);
        files.push({ name: "icon-1024x1024-store.png", blob: await TK.canvasToBlob(c1024, "image/png") });
        var cm = canvas(512, 512), mctx = cm.getContext("2d"); mctx.fillStyle = "#ffffff"; mctx.fillRect(0, 0, 512, 512);
        mctx.drawImage(w.img, sq2.x, sq2.y, sq2.width, sq2.height, 52, 52, 408, 408);
        files.push({ name: "icon-512x512-maskable.png", blob: await TK.canvasToBlob(cm, "image/png") });
        files.push({ name: "manifest-snippet.json", blob: new Blob([JSON.stringify({ icons: [
          { src: "icon-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512x512.png", sizes: "512x512", type: "image/png" }] }, null, 2)], { type: "application/json" }) });
        await zipDownload(files, "app-icons.zip");
        w.out.innerHTML = "<p>✓ app-icons.zip is downloading — 192 and 512 for your PWA manifest, plus Apple touch sizes, a 1024 store icon and a maskable 512 with safe-zone padding. Non-square photos are centre-cropped to square first.</p>";
      } catch (e) { TK.toast(e.message); }
    });
  }, function () { return [512, 192, 180, 167, 152, 120, 96, 72, 48, 32]; });

  // ── 29–32) Background removal family ────────────────────────────────
  function pixelTool(root, label, controlsHTML, applyFn, defName, opts) {
    opts = opts || {};
    var w = workspace(root, label);
    w.controls.innerHTML = controlsHTML + '<button type="button" class="btn primary go">' + (opts.button || "Remove background") + '</button>';
    var tol = w.controls.querySelector(".tol"), tv = w.controls.querySelector(".tv");
    if (tol && tv) tol.addEventListener("input", function () { tv.textContent = tol.value; });
    w.controls.querySelector(".go").addEventListener("click", function () {
      if (!w.require()) return;
      try {
        var c = w.draw(), ctx = c.getContext("2d");
        var imgData = ctx.getImageData(0, 0, c.width, c.height);
        var n = applyFn(imgData, w.controls);
        ctx.putImageData(imgData, 0, 0);
        var outC = c;
        if (opts.cropToInk && imgData._inkBBox) {
          var bb = imgData._inkBBox, mgn = 8;
          var x0 = Math.max(0, bb.x - mgn), y0 = Math.max(0, bb.y - mgn);
          var cw = Math.min(c.width - x0, bb.w + mgn * 2), ch = Math.min(c.height - y0, bb.h + mgn * 2);
          outC = canvas(cw, ch); outC.getContext("2d").drawImage(c, x0, y0, cw, ch, 0, 0, cw, ch);
        }
        w.out.innerHTML = "<p>" + n + " pixel(s) affected.</p>";
        w.out.appendChild(saveRow(defName, outC));
      } catch (e) { TK.toast(e.message); }
    });
  }
  var TOL = '<label class="fld inline"><span>Tolerance <b class="tv">40</b></span><input type="range" class="tol" min="1" max="160" value="40"></label>';
  function tolVal(controls) { return parseFloat(controls.querySelector(".tol").value) || 40; }

  function medianCornerColour(d, w, h) {
    var pts = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]], patch = [];
    pts.forEach(function (pt) {
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) {
        var x = Math.max(0, Math.min(w - 1, pt[0] + dx)), y = Math.max(0, Math.min(h - 1, pt[1] + dy)), i = (y * w + x) * 4;
        patch.push([d[i], d[i + 1], d[i + 2]]);
      }
    });
    function med(ch) { var v = patch.map(function (q) { return q[ch]; }).sort(function (a, b) { return a - b; }); return v[Math.floor(v.length / 2)]; }
    return { r: med(0), g: med(1), b: med(2) };
  }
  TK.register("remove-solid-background", function (root) {
    // Target colour = median of the four corner patches (robust to one noisy
    // or artefacted corner pixel), with a colour-picker override.
    var w = workspace(root, "Drop an image shot on one solid background colour");
    w.controls.innerHTML = TOL + '<label class="fld inline"><span>Key colour (auto from corners)</span><input type="color" class="keycol" value="#ffffff"></label><label class="chk"><input type="checkbox" class="usekey"> Use this colour instead of auto-sample</label><span class="swatch" style="display:inline-block;width:22px;height:22px;border:1px solid #999;vertical-align:middle"></span><button type="button" class="btn primary go">Remove background</button>';
    var tol = w.controls.querySelector(".tol"), tv = w.controls.querySelector(".tv");
    if (tol && tv) tol.addEventListener("input", function () { tv.textContent = tol.value; });
    w.controls.querySelector(".go").addEventListener("click", function () {
      if (!w.require()) return;
      try {
        var c = w.draw(), ctx = c.getContext("2d");
        var imgData = ctx.getImageData(0, 0, c.width, c.height), d = imgData.data;
        var target;
        if (w.controls.querySelector(".usekey").checked) {
          var hex = w.controls.querySelector(".keycol").value;
          target = { r: parseInt(hex.slice(1, 3), 16), g: parseInt(hex.slice(3, 5), 16), b: parseInt(hex.slice(5, 7), 16) };
        } else target = medianCornerColour(d, imgData.width, imgData.height);
        w.controls.querySelector(".swatch").style.background = "rgb(" + target.r + "," + target.g + "," + target.b + ")";
        var n = chromaKey(imgData, target, tolVal(w.controls));
        ctx.putImageData(imgData, 0, 0);
        w.out.innerHTML = "<p>Removed " + n + " background pixel(s). Key colour used: rgb(" + target.r + ", " + target.g + ", " + target.b + ") — shown in the swatch next to the controls.</p>";
        w.out.appendChild(saveRow("no-background.png", c));
      } catch (e) { TK.toast(e.message); }
    });
  }, chromaKey);
  // exposed for tests
  TK.tools["remove-solid-background"].medianCornerColour = medianCornerColour;

  TK.register("remove-white-background", function (root) {
    pixelTool(root, "Drop an image on a white background", '<label class="fld inline"><span>Tolerance <b class="tv">24</b></span><input type="range" class="tol" min="1" max="160" value="24"></label>', function (imgData, controls) {
      return removeWhite(imgData, tolVal(controls));
    }, "no-white-background.png");
  }, removeWhite);

  TK.register("signature-extractor", function (root) {
    pixelTool(root, "Drop a scan or photo of a signature on paper",
      '<label class="fld inline"><span>Ink threshold <b class="tv">180</b></span><input type="range" class="tol" min="60" max="250" value="180"></label><p class="muted">The output is trimmed to the signature itself (with a small margin), not the whole page. Near-white subject areas elsewhere in the picture will also be removed by the background tools — check the preview.</p>',
      function (imgData, controls) { return extractSignature(imgData, tolVal(controls)); }, "signature.png", { button: "Extract signature", cropToInk: true });
  }, extractSignature);

  TK.register("green-screen-remover", function (root) {
    pixelTool(root, "Drop a photo or frame shot against a green screen",
      '<label class="fld inline"><span>Key strength <b class="tv">30</b></span><input type="range" class="tol" min="1" max="120" value="30"></label>',
      function (imgData, controls) { return greenScreen(imgData, tolVal(controls)); }, "keyed.png");
  }, greenScreen);

  // ── 33–35) Text on image ────────────────────────────────────────────
  TK.register("meme-generator", function (root) {
    var w = workspace(root, "Drop the meme image");
    w.controls.innerHTML = '<label class="fld inline grow"><span>Top text</span><input class="top" value="WHEN THE CODE"></label>' +
      '<label class="fld inline grow"><span>Bottom text</span><input class="bot" value="WORKS FIRST TRY"></label>' +
      '<label class="fld inline"><span>Font size</span><input type="number" class="fs" value="0" min="0" max="300"></label>' +
      '<button type="button" class="btn primary go">Make meme</button>';
    w.controls.querySelector(".go").addEventListener("click", function () {
      if (!w.require()) return;
      var c = w.draw(), ctx = c.getContext("2d");
      var size = parseFloat(w.controls.querySelector(".fs").value) || Math.max(20, Math.round(c.width / 11));
      ctx.font = "bold " + size + "px Impact, system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.lineWidth = size / 7;
      ctx.strokeStyle = "#000000"; ctx.fillStyle = "#ffffff";
      function block(text, top) {
        var lines = wrapLines(String(text || "").toUpperCase(), Math.max(8, Math.floor(c.width / (size * 0.52))));
        lines.forEach(function (ln, i) {
          var y = top ? size * 1.15 + i * size * 1.12 : c.height - size * 0.35 - (lines.length - 1 - i) * size * 1.12;
          ctx.strokeText(ln, c.width / 2, y); ctx.fillText(ln, c.width / 2, y);
        });
      }
      block(w.controls.querySelector(".top").value, true);
      block(w.controls.querySelector(".bot").value, false);
      w.out.innerHTML = ""; w.out.appendChild(saveRow("meme.png", c));
    });
  }, function (text, maxChars) { return wrapLines(String(text || "").toUpperCase(), maxChars); });

  TK.register("add-caption-to-image", function (root) {
    var w = workspace(root, "Drop the image to caption");
    w.controls.innerHTML = '<label class="fld inline grow"><span>Caption</span><input class="txt" value="A day to remember"></label>' +
      '<label class="fld inline"><span>Band</span><select class="pos"><option value="bottom">Bottom</option><option value="top">Top</option></select></label>' +
      '<label class="fld inline"><span>Band colour</span><input type="color" class="bg" value="#111111"></label>' +
      '<label class="fld inline"><span>Text colour</span><input type="color" class="fg" value="#ffffff"></label>' +
      '<label class="fld inline"><span>Font size (0 = auto)</span><input type="number" class="fs" value="0" min="0" max="300"></label>' +
      '<button type="button" class="btn primary go">Add caption</button>';
    w.controls.querySelector(".go").addEventListener("click", function () {
      if (!w.require()) return;
      var text = w.controls.querySelector(".txt").value;
      var lay = captionLayout(w.img.naturalWidth, w.img.naturalHeight, text, w.controls.querySelector(".pos").value, parseFloat(w.controls.querySelector(".fs").value) || 0);
      var c = canvas(lay.canvasWidth, lay.canvasHeight), ctx = c.getContext("2d");
      ctx.fillStyle = w.controls.querySelector(".bg").value; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(w.img, 0, lay.imageY);
      ctx.fillStyle = w.controls.querySelector(".fg").value;
      ctx.font = lay.fontSize + "px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      lay.lines.forEach(function (ln, i) { ctx.fillText(ln, lay.textX, lay.textY + (i - (lay.lines.length - 1) / 2) * lay.lineHeight); });
      w.out.innerHTML = ""; w.out.appendChild(saveRow("captioned.png", c));
    });
  }, captionLayout);

  TK.register("add-text-to-image", function (root) {
    var w = workspace(root, "Drop the image to write on");
    w.controls.innerHTML = '<label class="fld inline grow"><span>Text</span><input class="txt" value="Your text here"></label>' +
      '<label class="fld inline"><span>Size (px)</span><input type="number" class="fs" value="48" min="8" max="600"></label>' +
      '<label class="fld inline"><span>Colour</span><input type="color" class="fg" value="#ffffff"></label>' +
      '<label class="fld inline"><span>Position</span><select class="pos"><option value="br">Bottom right</option><option value="bl">Bottom left</option><option value="tr">Top right</option><option value="tl">Top left</option><option value="c">Centre</option></select></label>' +
      '<label class="chk"><input type="checkbox" class="sh" checked> Shadow for readability</label>' +
      '<label class="fld inline"><span>Opacity %</span><input type="number" class="op" value="100" min="5" max="100"></label>' +
      '<button type="button" class="btn primary go">Add text</button>';
    w.controls.querySelector(".go").addEventListener("click", function () {
      if (!w.require()) return;
      var c = w.draw(), ctx = c.getContext("2d");
      var size = parseFloat(w.controls.querySelector(".fs").value) || 48;
      var text = w.controls.querySelector(".txt").value;
      var pos = w.controls.querySelector(".pos").value, pad = size * 0.7;
      ctx.font = "bold " + size + "px system-ui, sans-serif";
      var lines = wrapLines(text, Math.max(6, Math.floor(c.width / (size * 0.52))));
      var tw = 0; try { tw = Math.max.apply(null, lines.map(function (ln) { return ctx.measureText(ln).width; })); } catch (e) { tw = text.length * size * 0.6; }
      ctx.globalAlpha = (parseFloat(w.controls.querySelector(".op").value) || 100) / 100;
      var x = pos === "bl" || pos === "tl" ? pad : pos === "c" ? (c.width - tw) / 2 : c.width - tw - pad;
      var y = pos === "tl" || pos === "tr" ? pad + size : pos === "c" ? c.height / 2 : c.height - pad;
      lines.forEach(function (ln, li) {
        var ly = y + li * size * 1.15, lx = pos === "c" ? (c.width - (function () { try { return ctx.measureText(ln).width; } catch (e) { return tw; } })()) / 2 : x;
        if (w.controls.querySelector(".sh").checked) { ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillText(ln, lx + 2, ly + 2); }
        ctx.fillStyle = w.controls.querySelector(".fg").value; ctx.fillText(ln, lx, ly);
      });
      ctx.globalAlpha = 1;
      w.out.innerHTML = ""; w.out.appendChild(saveRow("text-added.png", c));
    });
  }, null);

  // ── 36) Image to ASCII Art ──────────────────────────────────────────
  TK.register("image-to-ascii-art", function (root) {
    var w = workspace(root, "Drop an image to turn into text art");
    w.controls.innerHTML = '<label class="fld inline"><span>Width (characters)</span><input type="number" class="cols" value="90" min="10" max="300"></label>' +
      '<label class="fld inline"><span>Characters</span><select class="charset"><option value="detailed">Detailed</option><option value="simple">Simple</option><option value="blocks">Blocks</option></select></label>' +
      '<label class="chk"><input type="checkbox" class="inv"> Invert (light on dark)</label>' +
      '<button type="button" class="btn primary go">Convert to ASCII</button><div class="ascii-wrap"></div>';
    var wrapEl = w.controls.querySelector(".ascii-wrap");
    w.controls.querySelector(".go").addEventListener("click", function () {
      if (!w.require()) return;
      try {
        var cols = Math.min(300, Math.max(10, parseInt(w.controls.querySelector(".cols").value, 10) || 90));
        var scale = cols / w.img.naturalWidth;
        var c = canvas(cols, Math.max(1, Math.round(w.img.naturalHeight * scale)));
        var ctx = c.getContext("2d"); ctx.drawImage(w.img, 0, 0, c.width, c.height);
        var data = ctx.getImageData(0, 0, c.width, c.height);
        var art = asciiArt({ width: c.width, height: c.height, data: data.data }, cols, { charset: w.controls.querySelector(".charset").value, invert: w.controls.querySelector(".inv").checked });
        wrapEl.innerHTML = '<label class="fld"><span>ASCII art</span><textarea rows="18" readonly class="ascii-out"></textarea></label>' +
          '<div class="btn-row"><button type="button" class="btn cp">Copy</button><button type="button" class="btn dl">Download .txt</button></div>';
        wrapEl.querySelector(".ascii-out").value = art;
        wrapEl.querySelector(".cp").addEventListener("click", function () { if (navigator.clipboard) navigator.clipboard.writeText(art); TK.toast("Copied"); });
        wrapEl.querySelector(".dl").addEventListener("click", function () { TK.downloadText(art, "ascii-art.txt"); });
      } catch (e) { TK.toast(e.message); }
    });
  }, asciiArt);

  // ── 37) Sprite Sheet Generator ──────────────────────────────────────
  TK.register("sprite-sheet-generator", function (root) {
    var files = [];
    var dz = TK.dropzone({ accept: "image/*", multiple: true, label: "Drop the sprite frames to pack into one sheet", onFiles: function (fs) { files = files.concat(fs); note.textContent = files.length + " sprite(s) queued."; } });
    root.appendChild(dz);
    var ctl = TK.el('<div class="tool-controls"><label class="fld inline"><span>Columns</span><input type="number" class="cols" value="4" min="1" max="32"></label>' +
      '<label class="fld inline"><span>Padding (px)</span><input type="number" class="pad" value="0" min="0" max="64"></label>' +
      '<button type="button" class="btn primary go">Build sprite sheet</button><span class="note"></span><div class="tool-out"></div></div>');
    root.appendChild(ctl);
    var note = ctl.querySelector(".note"), out = ctl.querySelector(".tool-out");
    ctl.querySelector(".go").addEventListener("click", async function () {
      if (!files.length) { TK.toast("Pick at least one sprite"); return; }
      try {
        var imgs = [], cellW = 0, cellH = 0, i;
        for (i = 0; i < files.length; i++) {
          var ld = await TK.loadImage(files[i]); imgs.push({ img: ld.img, name: files[i].name });
          cellW = Math.max(cellW, ld.img.naturalWidth); cellH = Math.max(cellH, ld.img.naturalHeight);
        }
        var layout = spriteLayout(imgs.length, parseInt(ctl.querySelector(".cols").value, 10) || 4, cellW, cellH, parseInt(ctl.querySelector(".pad").value, 10) || 0);
        var c = canvas(layout.sheetWidth, layout.sheetHeight), ctx = c.getContext("2d");
        var map = {};
        imgs.forEach(function (item, idx) {
          var p = layout.positions[idx];
          ctx.drawImage(item.img, p.x, p.y);
          map[item.name] = { x: p.x, y: p.y, width: item.img.naturalWidth, height: item.img.naturalHeight, cellWidth: cellW, cellHeight: cellH };
        });
        out.innerHTML = "<p>Sheet: <strong>" + c.width + "×" + c.height + "</strong>, " + imgs.length + " sprites.</p>" +
          '<label class="fld"><span>Position map (JSON)</span><textarea rows="8" readonly class="map"></textarea></label>';
        out.querySelector(".map").value = JSON.stringify(map, null, 2);
        out.appendChild(saveRow("sprite-sheet.png", c));
        var dl = TK.el('<button type="button" class="btn ghost">Download map .json</button>');
        dl.addEventListener("click", function () { TK.downloadText(JSON.stringify(map, null, 2), "sprite-map.json", "application/json"); });
        out.appendChild(dl);
      } catch (e) { TK.toast(e.message); }
    });
  }, spriteLayout);
})();
