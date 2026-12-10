// ToolKaro Batch 15 — image converters that close Top-100 gaps:
// OCR (Tesseract.js), HEIC -> JPG (heic2any/libheif), Image -> SVG (ImageTracer).
// The heavy engines are LAZY-LOADED from vendor/ only when the user runs the
// tool — they are not in build.mjs SCRIPTS, so no other page pays for them.
(function () {
  "use strict";

  function makeLogic(main, extra) {
    var fn = function () { return main.apply(null, arguments); };
    Object.keys(extra || {}).forEach(function (k) { fn[k] = extra[k]; });
    return fn;
  }
  function absUrl(p) { return new URL(TK.BASE + p, document.baseURI).href; }
  var loading = {};
  function loadScript(url) {
    if (loading[url]) return loading[url];
    loading[url] = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = url;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error("Failed to load " + url)); };
      document.head.appendChild(s);
    });
    return loading[url];
  }

  // ═══════════ 1. OCR — Image & Scan to Text ═══════════
  function cleanOcrText(text) {
    return String(text == null ? "" : text)
      .replace(/\f/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/[ \t]{2,}/g, " ")
      .trim();
  }
  function formatConfidence(c) {
    var n = Number(c);
    if (!isFinite(n)) return "";
    return Math.round(Math.max(0, Math.min(100, n))) + "%";
  }

  TK.register("ocr-image-to-text", function (root) {
    var wrap = TK.el('<div><div class="dz"></div>' +
      '<div class="btn-row"><label class="fld inline"><span>Language</span><select class="lang"><option value="eng">English</option><option value="hin">Hindi (needs hin data file)</option><option value="hin+eng">Hindi + English (needs hin data file)</option></select></label>' +
      '<label class="fld inline"><span>Page segment mode</span><select class="psm">' +
      '<option value="3">Auto (whole page)</option><option value="6">Single block of text</option><option value="11">Sparse text (labels, signs)</option></select></label>' +
      '<button type="button" class="btn primary go" disabled>Extract text</button><span class="note stat"></span></div>' +
      '<div class="prog" hidden><progress max="1" value="0"></progress> <span class="note pstat"></span></div>' +
      '<label class="fld"><span>Extracted text</span><textarea class="out" rows="12" placeholder="The recognised text will appear here"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn ghost copy">Copy text</button>' +
      '<button type="button" class="btn ghost dl">Download .txt</button><span class="note meta"></span></div>' +
      '<p class="note">The OCR engine (Tesseract) downloads once — about 6 MB — and then runs fully on your device, even offline. Hindi is offered in the Language menu, but the Hindi trained-data file is not bundled yet, so Hindi runs will fail with a clear message until it is added; English works today. Browser OCR is honestly weaker than server OCR services: clean, straight, high-contrast print works well; handwriting, tilted photos and faint scans often produce errors. Proofread before you rely on it.</p></div>');
    root.appendChild(wrap);
    var stat = wrap.querySelector(".stat"), go = wrap.querySelector(".go"), out = wrap.querySelector(".out"),
      meta = wrap.querySelector(".meta"), prog = wrap.querySelector(".prog"),
      bar = prog.querySelector("progress"), pstat = prog.querySelector(".pstat");
    var file = null, worker = null;
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "image/*,.pdf,application/pdf", label: "Drop a photo, screenshot or scanned PDF", onFiles: function (fs) {
      file = fs[0]; go.disabled = false;
      stat.textContent = file.name + " (" + TK.fmtBytes(file.size) + ") ready.";
    } }));
    function getWorker() {
      if (worker) return Promise.resolve(worker);
      stat.textContent = "Loading OCR engine (one-time ~6 MB)…";
      return loadScript(absUrl("vendor/tesseract/tesseract.min.js")).then(function () {
        if (!window.Tesseract) throw new Error("Tesseract failed to load.");
        return window.Tesseract.createWorker(wrap.querySelector(".lang").value, 1, {
          workerPath: absUrl("vendor/tesseract/worker.min.js"),
          corePath: absUrl("vendor/tesseract-core"),
          langPath: absUrl("vendor/tessdata"),
          cacheMethod: "none",
          logger: function (m) {
            if (m.status === "recognizing text") { prog.hidden = false; bar.value = m.progress || 0; pstat.textContent = "Reading… " + Math.round((m.progress || 0) * 100) + "%"; }
          }
        });
      }).then(function (w) { worker = w; return w; });
    }
    function ocrImage(w, source) {
      return w.setParameters({ tessedit_pageseg_mode: wrap.querySelector(".psm").value }).then(function () {
        return w.recognize(source);
      }).then(function (res) { return res.data; });
    }
    go.addEventListener("click", function () {
      if (!file) return;
      go.disabled = true; out.value = ""; meta.textContent = "";
      getWorker().then(function (w) {
        if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
          if (!window.pdfjsLib) throw new Error("PDF.js failed to load, so the scan cannot be rendered.");
          return file.arrayBuffer().then(function (ab) { return pdfjsLib.getDocument({ data: ab.slice(0) }).promise; }).then(function (doc) {
            var chain = Promise.resolve([]), i;
            for (i = 1; i <= doc.numPages; i++) (function (pno) {
              chain = chain.then(function (acc) {
                stat.textContent = "Page " + pno + " of " + doc.numPages + "…";
                return doc.getPage(pno).then(function (page) {
                  var vp = page.getViewport({ scale: 2 });
                  var canvas = document.createElement("canvas");
                  canvas.width = vp.width; canvas.height = vp.height;
                  return page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise.then(function () {
                    return new Promise(function (res) { canvas.toBlob(res, "image/png"); });
                  }).then(function (blob) { return ocrImage(w, blob); }).then(function (data) {
                    acc.push({ text: data.text, confidence: data.confidence });
                    return acc;
                  });
                });
              });
            })(i);
            return chain;
          });
        }
        return ocrImage(w, file).then(function (data) { return [{ text: data.text, confidence: data.confidence }]; });
      }).then(function (pages) {
        var text = pages.map(function (p) { return cleanOcrText(p.text); }).filter(Boolean).join("\n\n");
        out.value = text;
        var conf = pages.length ? Math.round(pages.reduce(function (a, p) { return a + (p.confidence || 0); }, 0) / pages.length) : 0;
        var words = text ? text.split(/\s+/).filter(Boolean).length : 0;
        meta.textContent = words + " words · engine confidence " + formatConfidence(conf) + " (low confidence = proofread carefully)";
        stat.textContent = "Done.";
        prog.hidden = true;
        go.disabled = false;
      }).catch(function (e) { stat.textContent = "⚠ " + e.message; prog.hidden = true; go.disabled = false; });
    });
    wrap.querySelector(".copy").addEventListener("click", function () {
      if (out.value && navigator.clipboard) { navigator.clipboard.writeText(out.value); TK.toast("Copied to clipboard"); }
    });
    wrap.querySelector(".dl").addEventListener("click", function () {
      if (out.value) TK.downloadText(out.value, (file ? file.name.replace(/\.[^.]+$/, "") : "ocr") + "-text.txt");
    });
  }, makeLogic(cleanOcrText, { cleanOcrText: cleanOcrText, formatConfidence: formatConfidence }));

  // ═══════════ 2. HEIC to JPG ═══════════
  var HEIC_BRANDS = ["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "mif2", "msf1", "MiHE", "MiHB", "avif"];
  function heicInfo(bytes, name) {
    var brand = "";
    if (bytes && bytes.length >= 12) {
      var box = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
      if (box === "ftyp") brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    }
    var byBrand = HEIC_BRANDS.indexOf(brand) !== -1;
    var byName = /\.hei[cf]$/i.test(name || "") || /\.avif$/i.test(name || "");
    return { isHeic: byBrand || byName, brand: brand };
  }

  TK.register("heic-to-jpg", function (root) {
    var wrap = TK.el('<div><div class="dz"></div>' +
      '<div class="btn-row"><label class="fld inline"><span>Output</span><select class="fmt"><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select></label>' +
      '<label class="fld inline"><span>JPG quality</span><input type="range" class="q" min="50" max="100" value="90"></label>' +
      '<span class="note stat"></span></div><div class="out"></div>' +
      '<p class="note">The HEIC decoder (libheif) loads only when you convert — about 1.3 MB — and then works offline. A large iPhone photo can take several seconds on a phone; only the still image is converted, not the Live Photo video.</p></div>');
    root.appendChild(wrap);
    var stat = wrap.querySelector(".stat"), out = wrap.querySelector(".out");
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: ".heic,.heif,image/heic,image/heif", multiple: true, label: "Drop HEIC/HEIF photos", onFiles: function (fs) {
      stat.textContent = "Loading decoder…";
      loadScript(absUrl("vendor/heic2any.min.js")).then(function () {
        if (!window.heic2any) throw new Error("heic2any failed to load.");
        var fmt = wrap.querySelector(".fmt").value, q = (+wrap.querySelector(".q").value) / 100;
        var chain = Promise.resolve();
        fs.forEach(function (file) {
          chain = chain.then(function () {
            stat.textContent = "Converting " + file.name + "…";
            return window.heic2any({ blob: file, toType: fmt, quality: fmt === "image/jpeg" ? q : undefined }).then(function (result) {
              var blobs = Array.isArray(result) ? result : [result];
              blobs.forEach(function (blob, i) {
                var ext = fmt === "image/jpeg" ? ".jpg" : ".png";
                var name = file.name.replace(/\.[^.]+$/, "") + (blobs.length > 1 ? "-" + (i + 1) : "") + ext;
                var row = TK.el('<div class="btn-row"><img alt="" style="max-width:90px;max-height:90px;border-radius:6px"><span>' + TK.esc(name) + " · " + TK.fmtBytes(blob.size) + '</span><button type="button" class="btn primary">Download</button></div>');
                row.querySelector("img").src = URL.createObjectURL(blob);
                row.querySelector("button").addEventListener("click", function () { TK.download(blob, name); });
                out.appendChild(row);
              });
              stat.textContent = "Converted " + file.name + ".";
            }).catch(function (e) { stat.textContent = "⚠ " + file.name + ": " + (e.message || "could not decode — is it really a HEIC file?"); });
          });
        });
        return chain;
      }).catch(function (e) { stat.textContent = "⚠ " + e.message; });
    } }));
  }, makeLogic(heicInfo, { heicInfo: heicInfo, HEIC_BRANDS: HEIC_BRANDS }));

  // ═══════════ 3. Image to SVG Vectorizer ═══════════
  function traceImageData(imgd, opts) {
    if (!window.ImageTracer) throw new Error("ImageTracer failed to load.");
    opts = opts || {};
    var o = {
      numberofcolors: opts.colors != null ? opts.colors : 16,
      pathomit: opts.pathomit != null ? opts.pathomit : 8,
      ltres: 1, qtres: 1,
      scale: opts.scale != null ? opts.scale : 1,
      roundcoords: 1,
      colorsampling: 0,
      colorquantcycles: 3
    };
    return window.ImageTracer.imagedataToSVG(imgd, o);
  }
  function stripSvgColor(svg, rgb) {
    // Remove <path ... fill="rgb(r,g,b)" ...> elements matching rgb exactly.
    var target = "rgb(" + rgb.r + "," + rgb.g + "," + rgb.b + ")";
    return String(svg).replace(/<path[^>]*>/g, function (tag) { return tag.indexOf('fill="' + target + '"') !== -1 ? "" : tag; });
  }
  function svgStats(svg) {
    var paths = (String(svg).match(/<path/g) || []).length;
    var fills = {};
    var m, re = /fill="rgb\((\d+),(\d+),(\d+)\)"/g;
    while ((m = re.exec(String(svg)))) fills[m[1] + "," + m[2] + "," + m[3]] = true;
    return { paths: paths, colors: Object.keys(fills).length };
  }

  TK.register("image-to-svg-vectorizer", function (root) {
    var wrap = TK.el('<div><div class="dz"></div>' +
      '<div class="btn-row"><label class="fld inline"><span>Colours</span><select class="colors"><option>2</option><option>4</option><option>8</option><option selected>16</option><option>32</option></select></label>' +
      '<label class="fld inline"><span>Detail</span><select class="detail"><option value="16">Smooth (fewer tiny paths)</option><option value="8" selected>Balanced</option><option value="0">Maximum (every speck)</option></select></label>' +
      '<label class="fld inline"><span>Output scale</span><select class="scale"><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select></label>' +
      '<label class="chk"><input type="checkbox" class="dropbg"> Drop background colour (sampled from the corners)</label>' +
      '<button type="button" class="btn primary go" disabled>Vectorize</button><span class="note stat"></span></div>' +
      '<div class="stage"></div><div class="out"></div>' +
      '<p class="note">Tracing works on a copy shrunk to at most 480 px on its long side — plenty for logos and icons, and it keeps phones fast. Photos come out as flat poster-style artwork; that is what tracing is, not a fault.</p></div>');
    root.appendChild(wrap);
    var stat = wrap.querySelector(".stat"), go = wrap.querySelector(".go"), out = wrap.querySelector(".out"), stage = wrap.querySelector(".stage");
    var imgEl = null, fileName = "image";
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "image/*", label: "Drop a PNG, JPG or other image", onFiles: function (fs) {
      fileName = fs[0].name.replace(/\.[^.]+$/, "");
      TK.loadImage(fs[0]).then(function (r) {
        imgEl = r.img; go.disabled = false;
        stage.innerHTML = ""; var im = TK.el('<img alt="Original" style="max-width:260px;max-height:200px">'); im.src = r.url; stage.appendChild(im);
        stat.textContent = fs[0].name + " ready — " + imgEl.naturalWidth + "×" + imgEl.naturalHeight + ".";
      }).catch(function (e) { stat.textContent = "⚠ " + e.message; });
    } }));
    go.addEventListener("click", function () {
      if (!imgEl) return;
      var maxDim = 480, scaleIn = Math.min(1, maxDim / Math.max(imgEl.naturalWidth, imgEl.naturalHeight));
      var canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(imgEl.naturalWidth * scaleIn));
      canvas.height = Math.max(1, Math.round(imgEl.naturalHeight * scaleIn));
      var ctx = canvas.getContext("2d");
      ctx.drawImage(imgEl, 0, 0, canvas.width, canvas.height);
      var imgd = ctx.getImageData(0, 0, canvas.width, canvas.height);
      try {
        var svg = traceImageData(imgd, { colors: +wrap.querySelector(".colors").value, pathomit: +wrap.querySelector(".detail").value, scale: +wrap.querySelector(".scale").value });
        if (wrap.querySelector(".dropbg").checked) {
          var dd = imgd.data, corner = { r: dd[0], g: dd[1], b: dd[2] };
          svg = stripSvgColor(svg, corner);
        }
      } catch (e) { stat.textContent = "⚠ " + e.message; return; }
      var stats = svgStats(svg);
      var url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      out.innerHTML = '<div class="btn-row"><img alt="Vectorized result" style="max-width:260px;max-height:200px;background:repeating-conic-gradient(#ddd 0% 25%, #fff 0% 50%) 0 0/16px 16px;border:1px solid #ddd;border-radius:6px">' +
        '<button type="button" class="btn primary dl">Download .svg</button><span class="note">' + stats.paths + " paths · " + stats.colors + " colours · " + TK.fmtBytes(new Blob([svg]).size) + "</span></div>";
      out.querySelector("img").src = url;
      out.querySelector(".dl").addEventListener("click", function () { TK.download(new Blob([svg], { type: "image/svg+xml" }), fileName + ".svg"); });
      stat.textContent = "Done.";
    });
  }, makeLogic(traceImageData, { traceImageData: traceImageData, svgStats: svgStats, stripSvgColor: stripSvgColor }));
})();
