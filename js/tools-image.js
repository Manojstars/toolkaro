// Image tools — everything happens on an HTML5 Canvas in this tab.
(function () {
  "use strict";

  // Shared single-image workspace: dropzone + preview + an actions area.
  function workspace(root, label) {
    var w = { file: null, img: null, url: null };
    var dz = TK.dropzone({ accept: "image/*", multiple: false, label: label || "Drop an image here or click to choose", onFiles: async function (files) {
      try {
        if (w.url) URL.revokeObjectURL(w.url);
        var loaded = await TK.loadImage(files[0]);
        w.file = files[0]; w.img = loaded.img; w.url = loaded.url;
        preview.src = loaded.url;
        meta.textContent = files[0].name + " · " + loaded.img.naturalWidth + "×" + loaded.img.naturalHeight + " · " + TK.fmtBytes(files[0].size);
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
    w.stage = stage;
    w.draw = function (maxDim) {
      var c = document.createElement("canvas");
      var iw = w.img.naturalWidth, ih = w.img.naturalHeight;
      var scale = maxDim ? Math.min(1, maxDim / Math.max(iw, ih)) : 1;
      c.width = Math.round(iw * scale); c.height = Math.round(ih * scale);
      c.getContext("2d").drawImage(w.img, 0, 0, c.width, c.height);
      return c;
    };
    w.require = function () { if (!w.img) { TK.toast("Choose an image first"); return false; } return true; };
    return w;
  }

  function saveRow(w, canvas, defName, type) {
    var row = TK.el('<div class="btn-row"><label class="fld inline"><span>File name</span><input class="nm" value="' + TK.esc(defName) + '"></label>' +
      '<button type="button" class="btn primary">Download</button><span class="note"></span></div>');
    row.querySelector(".btn").addEventListener("click", async function () {
      var blob = await TK.canvasToBlob(canvas, type || "image/png");
      TK.download(blob, row.querySelector(".nm").value || defName);
    });
    return row;
  }

  // Binary search for the highest quality whose encoded size fits targetBytes.
  // encode(q) -> Promise<number of bytes>; monotonic in q for JPEG/WebP.
  async function searchQuality(encode, targetBytes, lo, hi) {
    lo = lo == null ? 5 : lo; hi = hi == null ? 100 : hi;
    var best = null, first = await encode(lo);
    if (first > targetBytes) return { quality: lo, bytes: first, reached: false };
    best = { quality: lo, bytes: first, reached: true };
    var a = lo, b = hi;
    while (a <= b) {
      var mid = Math.floor((a + b) / 2);
      var sz = await encode(mid);
      if (sz <= targetBytes) { best = { quality: mid, bytes: sz, reached: true }; a = mid + 1; } else b = mid - 1;
    }
    return best;
  }
  function signedPct(orig, out) { return Math.round((1 - out / orig) * 100); }
  function squareCrop(w, h) { var side = Math.min(w, h); return { x: Math.round((w - side) / 2), y: Math.round((h - side) / 2), w: side, h: side }; }
  function cropFromPercents(iw, ih, pct) {
    function g(k) { return Math.min(49, Math.max(0, +pct[k] || 0)) / 100; }
    var x = iw * g("left"), y = ih * g("top");
    return { x: Math.round(x), y: Math.round(y), w: Math.max(1, Math.round(iw * (1 - g("left") - g("right")))), h: Math.max(1, Math.round(ih * (1 - g("top") - g("bottom")))) };
  }
  function computeResize(ow, oh, wVal, hVal, lock, pct) {
    if (pct) { var f = pct / 100; return { w: Math.max(1, Math.round(ow * f)), h: Math.max(1, Math.round(oh * f)) }; }
    var w = Math.max(1, Math.round(+wVal || ow)), h = Math.max(1, Math.round(+hVal || oh));
    if (lock) { if (+wVal) h = Math.max(1, Math.round(w * oh / ow)); else w = Math.max(1, Math.round(h * ow / oh)); }
    return { w: w, h: h };
  }
  var EXT_FOR = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/avif": "avif" };

  TK.register("compress-image", function (root) {
    var w = workspace(root);
    w.controls.innerHTML = '<label class="fld inline"><span>Mode</span><select class="mode"><option value="quality">Quality</option><option value="target">Target size (KB)</option></select></label>' +
      '<label class="fld inline"><span>Quality <b class="qv">70</b>%</span><input type="range" class="q" min="5" max="100" value="70"></label>' +
      '<label class="fld inline"><span>Target (KB)</span><input type="number" class="tkb" value="200" min="5" max="20000"></label>' +
      '<label class="fld inline"><span>Format</span><select class="fmt"><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option><option value="image/png">PNG (lossless)</option></select></label>' +
      '<button type="button" class="btn primary go">Compress</button><p class="muted qnote"></p>';
    var q = w.controls.querySelector(".q");
    function noteQ() { var t = w.controls.querySelector(".fmt").value; w.controls.querySelector(".qnote").textContent = t === "image/png" ? "PNG is lossless — the quality slider has no effect on PNG output." : ""; }
    w.controls.querySelector(".fmt").addEventListener("change", noteQ);
    var liveTimer = null;
    q.addEventListener("input", function () { w.controls.querySelector(".qv").textContent = q.value; clearTimeout(liveTimer); liveTimer = setTimeout(function () { if (w.img) run(); }, 250); });
    async function run() {
      if (!w.require()) return;
      var type = w.controls.querySelector(".fmt").value;
      var canvas = w.draw(), blob, usedQ = +q.value;
      if (w.controls.querySelector(".mode").value === "target" && type !== "image/png") {
        var target = Math.max(5, parseFloat(w.controls.querySelector(".tkb").value) || 200) * 1024;
        var res = await searchQuality(async function (qq) { var b = await TK.canvasToBlob(canvas, type, qq / 100); return b ? b.size : Infinity; }, target);
        usedQ = res.quality;
        blob = await TK.canvasToBlob(canvas, type, usedQ / 100);
        if (!res.reached) TK.toast("Even the lowest quality is larger than the target — try a smaller target format or resize the image.");
      } else blob = await TK.canvasToBlob(canvas, type, usedQ / 100);
      var ext = EXT_FOR[type] || "jpg";
      w.out.innerHTML = "";
      var pct = signedPct(w.file.size, blob.size);
      var row = TK.el('<p>Original: <strong>' + TK.fmtBytes(w.file.size) + "</strong> → Compressed: <strong>" + TK.fmtBytes(blob.size) + "</strong> (" + (pct >= 0 ? pct + "% smaller" : Math.abs(pct) + "% LARGER — this setting made the file bigger") + ", quality " + usedQ + ')</p><div class="btn-row"><button type="button" class="btn primary">Download compressed.' + ext + "</button></div>");
      row.querySelector(".btn").addEventListener("click", function () { TK.download(blob, "compressed." + ext); });
      w.out.appendChild(row);
    }
    w.controls.querySelector(".go").addEventListener("click", run);
  }, Object.assign(function (encode, target) { return searchQuality(encode, target); }, { searchQuality: searchQuality, signedPct: signedPct }));

  TK.register("resize-image", function (root) {
    var w = workspace(root);
    w.controls.innerHTML = '<label class="fld inline"><span>Width (px)</span><input type="number" class="wd" min="1"></label>' +
      '<label class="fld inline"><span>Height (px)</span><input type="number" class="ht" min="1"></label>' +
      '<label class="fld inline"><span>Scale %</span><input type="number" class="pct" min="1" max="400" placeholder="e.g. 50"></label>' +
      '<label class="chk"><input type="checkbox" class="lock" checked> Keep aspect ratio</label>' +
      '<label class="fld inline"><span>Format</span><select class="fmt"><option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></label>' +
      '<label class="fld inline"><span>Quality %</span><input type="number" class="rq" value="92" min="5" max="100"></label>' +
      '<button type="button" class="btn primary go">Resize</button>';
    var wd = w.controls.querySelector(".wd"), ht = w.controls.querySelector(".ht"), lock = w.controls.querySelector(".lock");
    w.onLoad = function () { wd.value = w.img.naturalWidth; ht.value = w.img.naturalHeight; };
    wd.addEventListener("input", function () { if (lock.checked && w.img && wd.value) ht.value = Math.round(wd.value * w.img.naturalHeight / w.img.naturalWidth); });
    ht.addEventListener("input", function () { if (lock.checked && w.img && ht.value) wd.value = Math.round(ht.value * w.img.naturalWidth / w.img.naturalHeight); });
    w.controls.querySelector(".go").addEventListener("click", async function () {
      if (!w.require()) return;
      var pct = parseFloat(w.controls.querySelector(".pct").value) || 0;
      var dims = computeResize(w.img.naturalWidth, w.img.naturalHeight, parseInt(wd.value, 10) || 0, parseInt(ht.value, 10) || 0, lock.checked, pct || null);
      var c = document.createElement("canvas");
      c.width = dims.w; c.height = dims.h;
      var type = w.controls.querySelector(".fmt").value;
      var ctx = c.getContext("2d");
      if (type === "image/jpeg") { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, c.width, c.height); }
      ctx.drawImage(w.img, 0, 0, c.width, c.height);
      w.out.innerHTML = "";
      var blob = await TK.canvasToBlob(c, type, (parseFloat(w.controls.querySelector(".rq").value) || 92) / 100);
      var b = TK.el('<button type="button" class="btn primary">Download resized.' + (EXT_FOR[type] || "png") + " (" + TK.fmtBytes(blob.size) + ")</button>");
      b.addEventListener("click", function () { TK.download(blob, "resized." + (EXT_FOR[type] || "png")); });
      w.out.appendChild(b);
    });
  }, computeResize);

  TK.register("convert-image", function (root) {
    var w = workspace(root);
    w.controls.innerHTML = '<label class="fld inline"><span>Convert to</span><select class="fmt"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option><option value="image/avif">AVIF (if browser supports)</option></select></label>' +
      '<label class="fld inline"><span>Quality <b class="qv">92</b>%</span><input type="range" class="q" min="5" max="100" value="92"></label>' +
      '<label class="fld inline"><span>Background (for JPG)</span><input type="color" class="bgc" value="#ffffff"></label>' +
      '<button type="button" class="btn primary go">Convert</button>';
    var q2 = w.controls.querySelector(".q");
    q2.addEventListener("input", function () { w.controls.querySelector(".qv").textContent = q2.value; });
    w.controls.querySelector(".go").addEventListener("click", async function () {
      if (!w.require()) return;
      var type = w.controls.querySelector(".fmt").value;
      var ext = EXT_FOR[type] || "jpg";
      var c = w.draw();
      if (type === "image/jpeg") { // JPEG has no transparency — paint the chosen background behind.
        var bg = document.createElement("canvas"); bg.width = c.width; bg.height = c.height;
        var bx = bg.getContext("2d"); bx.fillStyle = w.controls.querySelector(".bgc").value; bx.fillRect(0, 0, bg.width, bg.height); bx.drawImage(c, 0, 0); c = bg;
      }
      var blob = await TK.canvasToBlob(c, type, type === "image/png" ? undefined : (+q2.value) / 100);
      if (!blob) { TK.toast("This browser could not encode " + ext.toUpperCase()); return; }
      w.out.innerHTML = '<p>Converted: <strong>' + TK.fmtBytes(blob.size) + '</strong></p>';
      var b = TK.el('<button type="button" class="btn primary">Download .' + ext + "</button>");
      b.addEventListener("click", function () { TK.download(blob, "converted." + ext); });
      w.out.appendChild(b);
    });
  }, function (type) { return EXT_FOR[type] || null; });

  TK.register("crop-image", function (root) {
    var w = workspace(root);
    w.controls.innerHTML = ["top", "right", "bottom", "left"].map(function (side) {
      return '<label class="fld inline"><span>Crop ' + side + ' %</span><input type="number" class="cr-' + side + '" value="0" min="0" max="49"></label>';
    }).join("") + '<label class="fld inline"><span>Aspect preset (centred)</span><select class="preset"><option value="">None</option><option value="1:1">1:1</option><option value="4:5">4:5</option><option value="16:9">16:9</option><option value="3:2">3:2</option></select></label>' +
      '<button type="button" class="btn primary go">Crop image</button><p class="muted readout"></p>';
    function readout() {
      if (!w.img) return;
      var pct = {}; ["top", "right", "bottom", "left"].forEach(function (sd) { pct[sd] = parseFloat(w.controls.querySelector(".cr-" + sd).value) || 0; });
      var r = cropFromPercents(w.img.naturalWidth, w.img.naturalHeight, pct);
      w.controls.querySelector(".readout").textContent = "Result: " + r.w + " × " + r.h + " px, starting at (" + r.x + ", " + r.y + ").";
    }
    ["top", "right", "bottom", "left"].forEach(function (sd) { w.controls.querySelector(".cr-" + sd).addEventListener("input", readout); });
    w.onLoad = readout;
    w.controls.querySelector(".preset").addEventListener("change", function () {
      var v = this.value; if (!v || !w.img) return;
      var parts = v.split(":"), target = (+parts[0]) / (+parts[1]), cur = w.img.naturalWidth / w.img.naturalHeight;
      ["top", "right", "bottom", "left"].forEach(function (sd) { w.controls.querySelector(".cr-" + sd).value = 0; });
      if (cur > target) { var cut = (1 - target / cur) * 50; w.controls.querySelector(".cr-left").value = cut.toFixed(1); w.controls.querySelector(".cr-right").value = cut.toFixed(1); }
      else { var cut2 = (1 - cur / target) * 50; w.controls.querySelector(".cr-top").value = cut2.toFixed(1); w.controls.querySelector(".cr-bottom").value = cut2.toFixed(1); }
      readout();
    });
    w.controls.querySelector(".go").addEventListener("click", async function () {
      if (!w.require()) return;
      var pct = {}; ["top", "right", "bottom", "left"].forEach(function (sd) { pct[sd] = parseFloat(w.controls.querySelector(".cr-" + sd).value) || 0; });
      var r = cropFromPercents(w.img.naturalWidth, w.img.naturalHeight, pct);
      var c = document.createElement("canvas"); c.width = r.w; c.height = r.h;
      c.getContext("2d").drawImage(w.img, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
      w.out.innerHTML = ""; w.out.appendChild(saveRow(w, c, "cropped.png"));
    });
  }, cropFromPercents);

  TK.register("rotate-image", function (root) {
    var w = workspace(root);
    var state = { deg: 0, flipH: false, flipV: false };
    w.controls.innerHTML = '<div class="btn-row"><button type="button" class="btn rl">⟲ Rotate left</button><button type="button" class="btn rr">⟳ Rotate right</button>' +
      '<button type="button" class="btn fh">Flip horizontal</button><button type="button" class="btn fv">Flip vertical</button></div>' +
      '<canvas class="work-canvas"></canvas><div class="btn-row"><button type="button" class="btn primary save">Download result</button></div>';
    var canvas = w.controls.querySelector(".work-canvas");
    function render() {
      if (!w.img) return;
      var rad = state.deg * Math.PI / 180;
      var swap = state.deg % 180 !== 0;
      canvas.width = swap ? w.img.naturalHeight : w.img.naturalWidth;
      canvas.height = swap ? w.img.naturalWidth : w.img.naturalHeight;
      var ctx = canvas.getContext("2d");
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(rad);
      ctx.scale(state.flipH ? -1 : 1, state.flipV ? -1 : 1);
      ctx.drawImage(w.img, -w.img.naturalWidth / 2, -w.img.naturalHeight / 2);
    }
    w.onLoad = render;
    w.controls.querySelector(".rl").addEventListener("click", function () { state.deg = (state.deg + 270) % 360; render(); });
    w.controls.querySelector(".rr").addEventListener("click", function () { state.deg = (state.deg + 90) % 360; render(); });
    w.controls.querySelector(".fh").addEventListener("click", function () { state.flipH = !state.flipH; render(); });
    w.controls.querySelector(".fv").addEventListener("click", function () { state.flipV = !state.flipV; render(); });
    var fmtRow = TK.el('<label class="fld inline"><span>Download format</span><select class="rfmt"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></label>');
    w.controls.appendChild(fmtRow);
    w.controls.querySelector(".save").addEventListener("click", async function () {
      if (!w.require()) return;
      var type = w.controls.querySelector(".rfmt").value;
      TK.download(await TK.canvasToBlob(canvas, type, 0.92), "rotated." + (EXT_FOR[type] || "png"));
    });
  }, null);

  TK.register("watermark-image", function (root) {
    var w = workspace(root);
    w.controls.innerHTML = '<label class="fld inline grow"><span>Watermark text</span><input class="txt" value="© My Brand"></label>' +
      '<label class="fld inline"><span>Size</span><input type="number" class="sz" value="48" min="8" max="400"></label>' +
      '<label class="fld inline"><span>Opacity</span><input type="number" class="op" value="0.35" min="0.05" max="1" step="0.05"></label>' +
      '<label class="fld inline"><span>Position</span><select class="pos"><option value="br">Bottom right</option><option value="bl">Bottom left</option><option value="tr">Top right</option><option value="tl">Top left</option><option value="c">Centre</option><option value="tile">Tiled everywhere</option></select></label>' +
      '<button type="button" class="btn primary go">Apply watermark</button>';
    w.controls.querySelector(".go").addEventListener("click", async function () {
      if (!w.require()) return;
      var c = w.draw();
      var ctx = c.getContext("2d");
      var text = w.controls.querySelector(".txt").value || "©";
      var size = parseFloat(w.controls.querySelector(".sz").value) || 48;
      var op = parseFloat(w.controls.querySelector(".op").value) || 0.35;
      var pos = w.controls.querySelector(".pos").value;
      ctx.font = "bold " + size + "px system-ui, sans-serif";
      ctx.globalAlpha = op; ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "rgba(0,0,0,0.6)";
      var tw = ctx.measureText(text).width, pad = size * 0.6;
      function stamp(x, y) { ctx.strokeText(text, x, y); ctx.fillText(text, x, y); }
      if (pos === "tile") {
        ctx.save(); ctx.translate(c.width / 2, c.height / 2); ctx.rotate(-Math.PI / 7); ctx.translate(-c.width / 2, -c.height / 2);
        for (var y = -size; y < c.height * 1.5; y += size * 3.2) for (var x = -size; x < c.width * 1.5; x += tw + size * 2.4) stamp(x, y);
        ctx.restore();
      } else {
        var x = pos === "bl" || pos === "tl" ? pad : pos === "c" ? (c.width - tw) / 2 : c.width - tw - pad;
        var y = pos === "tl" || pos === "tr" ? pad + size : pos === "c" ? c.height / 2 : c.height - pad;
        stamp(x, y);
      }
      ctx.globalAlpha = 1;
      w.out.innerHTML = ""; w.out.appendChild(saveRow(w, c, "watermarked.png"));
    });
  }, null);

  TK.register("favicon-generator", function (root) {
    var w = workspace(root, "Drop a square image to turn into a favicon set");
    var btn = TK.el('<button type="button" class="btn primary">Generate favicon set (ZIP)</button>');
    w.controls.appendChild(btn);
    btn.addEventListener("click", async function () {
      if (!w.require()) return;
      var zip = new JSZip();
      var sizes = [16, 32, 48, 64, 128, 180, 192, 512];
      var pngBuffers = {};
      var sq = squareCrop(w.img.naturalWidth, w.img.naturalHeight);
      if (w.img.naturalWidth !== w.img.naturalHeight) TK.toast("Non-square image centre-cropped to square for the favicon set.");
      for (var i = 0; i < sizes.length; i++) {
        var s = sizes[i];
        var c = document.createElement("canvas"); c.width = s; c.height = s;
        c.getContext("2d").drawImage(w.img, sq.x, sq.y, sq.w, sq.h, 0, 0, s, s);
        var blob = await TK.canvasToBlob(c, "image/png");
        var buf = await blob.arrayBuffer();
        pngBuffers[s] = new Uint8Array(buf);
        zip.file("favicon-" + s + "x" + s + ".png", blob);
      }
      // Build a real .ico containing the 16/32/48 PNG entries.
      var icoSizes = [16, 32, 48];
      var headerSize = 6 + icoSizes.length * 16;
      var total = headerSize + icoSizes.reduce(function (a, s) { return a + pngBuffers[s].length; }, 0);
      var ico = new DataView(new ArrayBuffer(total));
      ico.setUint16(0, 0, true); ico.setUint16(2, 1, true); ico.setUint16(4, icoSizes.length, true);
      var offset = headerSize;
      icoSizes.forEach(function (s, idx) {
        var e = 6 + idx * 16;
        ico.setUint8(e, s >= 256 ? 0 : s); ico.setUint8(e + 1, s >= 256 ? 0 : s);
        ico.setUint8(e + 2, 0); ico.setUint8(e + 3, 0);
        ico.setUint16(e + 4, 1, true); ico.setUint16(e + 6, 32, true);
        ico.setUint32(e + 8, pngBuffers[s].length, true); ico.setUint32(e + 12, offset, true);
        new Uint8Array(ico.buffer).set(pngBuffers[s], offset);
        offset += pngBuffers[s].length;
      });
      zip.file("favicon.ico", new Blob([ico.buffer], { type: "image/x-icon" }));
      zip.file("README.txt", "Add to your HTML <head>:\n<link rel=\"icon\" href=\"/favicon.ico\" sizes=\"any\">\n<link rel=\"icon\" type=\"image/png\" sizes=\"32x32\" href=\"/favicon-32x32.png\">\n<link rel=\"apple-touch-icon\" href=\"/favicon-180x180.png\">\nGenerated locally by ToolKaro.");
      TK.download(await zip.generateAsync({ type: "blob" }), "favicon-set.zip");
      w.out.innerHTML = "<p>✓ favicon-set.zip is downloading — it contains favicon.ico plus PNGs from 16×16 to 512×512.</p>";
    });
  }, squareCrop);

  TK.register("image-to-base64", function (root) {
    var w = workspace(root);
    w.onLoad = function () {
      var reader = new FileReader();
      reader.onload = function () {
        w.out.innerHTML = '<label class="fld"><span>Base64 data URI (' + TK.fmtBytes(reader.result.length) + ')</span><textarea rows="7" readonly>' + TK.esc(reader.result) + "</textarea></label>" +
          '<div class="btn-row"><button type="button" class="btn primary cp">Copy data URI</button></div>';
        w.out.querySelector(".cp").addEventListener("click", function () {
          navigator.clipboard && navigator.clipboard.writeText(reader.result);
          TK.toast("Copied");
        });
      };
      reader.readAsDataURL(w.file);
    };
  }, null);
})();
