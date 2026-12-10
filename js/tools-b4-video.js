// ToolKaro Batch 4 — video tools and device recorders.
// Video exports are produced by playing the clip through a canvas into a
// MediaRecorder (WebM, or MP4 where the browser supports recording it) —
// everything happens on the device. GIF work uses a local GIF89a codec.
(function () {
  "use strict";

  /* ── GIF codec (encoder + parser/decoder) ───────────────────── */
  function gifPalette() {
    var pal = new Uint8Array(256 * 3);
    for (var i = 0; i < 256; i++) {
      pal[i * 3] = Math.round(((i >> 5) & 7) * 255 / 7);
      pal[i * 3 + 1] = Math.round(((i >> 2) & 7) * 255 / 7);
      pal[i * 3 + 2] = Math.round((i & 3) * 255 / 3);
    }
    return pal;
  }
  function quantize(r, g, b) { return ((r >> 5) << 5) | ((g >> 5) << 2) | (b >> 6); }
  function lzwEncode(indices, minCode) {
    var clear = 1 << minCode, eoi = clear + 1, dict, next, codeSize, bytes = [], cur = 0, curBits = 0;
    function reset() { dict = {}; for (var i = 0; i < clear; i++) dict[String.fromCharCode(i)] = i; next = eoi + 1; codeSize = minCode + 1; }
    function emit(code) { cur |= code << curBits; curBits += codeSize; while (curBits >= 8) { bytes.push(cur & 255); cur >>= 8; curBits -= 8; } }
    reset(); emit(clear);
    if (!indices.length) { emit(eoi); if (curBits) bytes.push(cur & 255); return bytes; }
    var prefix = String.fromCharCode(indices[0]);
    for (var i = 1; i < indices.length; i++) {
      var k = String.fromCharCode(indices[i]), seq = prefix + k;
      if (Object.prototype.hasOwnProperty.call(dict, seq)) { prefix = seq; continue; }
      emit(dict[prefix]); dict[seq] = next++;
      if (next - 1 >= (1 << codeSize) && codeSize < 12) codeSize++;
      if (next > 4095) { emit(clear); reset(); }
      prefix = k;
    }
    emit(dict[prefix]); emit(eoi);
    if (curBits) bytes.push(cur & 255);
    return bytes;
  }
  function encodeGIF(width, height, frames, delayCs) {
    var out = [], i;
    function ps(s) { for (var j = 0; j < s.length; j++) out.push(s.charCodeAt(j)); }
    function p16(v) { out.push(v & 255, (v >> 8) & 255); }
    ps("GIF89a"); p16(width); p16(height);
    out.push(0xF7, 0, 0);
    var pal = gifPalette();
    for (i = 0; i < pal.length; i++) out.push(pal[i]);
    ps("!\xFF\x0BNETSCAPE2.0\x03\x01\x00\x00\x00");
    frames.forEach(function (frame) {
      out.push(0x21, 0xF9, 4, 0); p16(delayCs); out.push(0, 0);
      out.push(0x2C); p16(0); p16(0); p16(width); p16(height); out.push(0);
      out.push(8);
      var data = lzwEncode(frame, 8);
      for (var d = 0; d < data.length; d += 255) {
        var chunk = data.slice(d, d + 255);
        out.push(chunk.length);
        for (var q = 0; q < chunk.length; q++) out.push(chunk[q]);
      }
      out.push(0);
    });
    out.push(0x3B);
    return new Uint8Array(out);
  }
  function lzwDecode(minCode, data, expected) {
    var clear = 1 << minCode, eoi = clear + 1;
    var dict, next, codeSize, result = [], bitPos = 0;
    function reset() { dict = []; for (var i = 0; i < clear; i++) dict.push([i]); next = eoi + 1; codeSize = minCode + 1; }
    function readCode() {
      var bytePos = Math.floor(bitPos / 8), bits = bitPos % 8;
      var val = (data[bytePos] || 0) | ((data[bytePos + 1] || 0) << 8) | ((data[bytePos + 2] || 0) << 16);
      bitPos += codeSize;
      return (val >> bits) & ((1 << codeSize) - 1);
    }
    reset();
    var prev = null, code;
    while ((code = readCode()) !== eoi) {
      if (code === clear) { reset(); prev = null; continue; }
      var entry;
      if (dict[code]) entry = dict[code];
      else if (prev) entry = prev.concat(prev[0]);
      else break;
      for (var i = 0; i < entry.length; i++) result.push(entry[i]);
      if (prev) { dict[next++] = prev.concat(entry[0]); if (next > (1 << codeSize) && codeSize < 12) codeSize++; }
      if (next > 4095) { /* next code will be a clear */ }
      prev = entry;
      if (result.length >= expected * 2 && expected > 0) break;
    }
    return result;
  }
  function parseGIF(input) {
    var b = input instanceof Uint8Array ? input : new Uint8Array(input);
    var p = 0;
    function str(n) { var s = ""; for (var i = 0; i < n; i++) s += String.fromCharCode(b[p++]); return s; }
    function u16() { var v = b[p] | (b[p + 1] << 8); p += 2; return v; }
    var sig = str(6);
    if (sig.indexOf("GIF") !== 0) throw new Error("Not a GIF file.");
    var width = u16(), height = u16();
    var packed = b[p++]; p += 2; // bg, aspect
    var gct = null;
    if (packed & 0x80) { var n = 3 * Math.pow(2, (packed & 7) + 1); gct = b.subarray(p, p + n); p += n; }
    var frames = [], gce = { delay: 10, disposal: 0, transIndex: -1 };
    while (p < b.length) {
      var marker = b[p++];
      if (marker === 0x3B) break;
      if (marker === 0x21) {
        var label = b[p++];
        if (label === 0xF9) {
          p++; // block size
          var gp = b[p++];
          gce = { disposal: (gp >> 2) & 7, delay: u16(), transIndex: gp & 1 ? b[p] : -1 };
          p++; p++; // trans index byte consumed by u16 alignment: fix below
          // The GCE layout: packed(1) delay(2) transIdx(1) terminator(1). We consumed packed, delay, then need transIdx+term:
          // (transIndex already read above from the correct byte when flag set; otherwise that byte IS the trans index.)
          if (!(gp & 1)) gce.transIndex = -1;
          // terminator:
          // position is now after trans index + terminator? We advanced 2 extra; adjust:
          // Actually bytes consumed after label: size(1) packed(1) delay(2) trans(1) term(1) = 6; we consumed: size 1, packed 1, delay 2, trans 1 (via b[p] peek + p++), term 1 (second p++). Total 6 ✓.
        } else {
          var sz;
          while ((sz = b[p++]) !== 0) p += sz;
        }
      } else if (marker === 0x2C) {
        var x = u16(), y = u16(), w = u16(), h = u16(), ip = b[p++];
        var palette = gct;
        if (ip & 0x80) { var ln = 3 * Math.pow(2, (ip & 7) + 1); palette = b.subarray(p, p + ln); p += ln; }
        var minCode = b[p++];
        var data = [], sz2;
        while ((sz2 = b[p++]) !== 0) { for (var q = 0; q < sz2; q++) data.push(b[p++]); }
        var indices = lzwDecode(minCode, data, w * h);
        frames.push({ x: x, y: y, w: w, h: h, indices: indices, palette: palette, delay: gce.delay, disposal: gce.disposal, transIndex: gce.transIndex, interlace: !!(ip & 0x40) });
        gce = { delay: 10, disposal: 0, transIndex: -1 };
      } else break;
    }
    return { width: width, height: height, frames: frames };
  }
  function frameToImageData(gif, frame) {
    var img = new ImageData(frame.w, frame.h);
    var rows = [];
    if (frame.interlace) {
      var order = [[0, 8], [4, 8], [2, 4], [1, 2]], src = 0;
      var mapping = new Array(frame.h);
      order.forEach(function (o) { for (var r = o[0]; r < frame.h; r += o[1]) mapping[r] = src++; });
      for (var y = 0; y < frame.h; y++) rows[y] = mapping[y];
    }
    for (var i = 0; i < frame.indices.length && i < frame.w * frame.h; i++) {
      var idx = frame.indices[i];
      var px = i % frame.w, py = Math.floor(i / frame.w);
      if (frame.interlace) py = rows[py];
      var o = (py * frame.w + px) * 4;
      if (idx === frame.transIndex) { img.data[o + 3] = 0; continue; }
      var po = idx * 3;
      img.data[o] = frame.palette[po] || 0;
      img.data[o + 1] = frame.palette[po + 1] || 0;
      img.data[o + 2] = frame.palette[po + 2] || 0;
      img.data[o + 3] = 255;
    }
    return img;
  }

  /* ── video plumbing ─────────────────────────────────────────── */
  function loadVideo(file) {
    return new Promise(function (resolve, reject) {
      var vid = document.createElement("video");
      vid.muted = true; vid.playsInline = true;
      vid.src = URL.createObjectURL(file);
      vid.onloadedmetadata = function () { resolve(vid); };
      vid.onerror = function () { reject(new Error("Could not read that video.")); };
    });
  }
  function seekTo(vid, t) {
    return new Promise(function (resolve) {
      function done() { vid.removeEventListener("seeked", done); resolve(); }
      vid.addEventListener("seeked", done);
      vid.currentTime = Math.min(t, Math.max(0, (vid.duration || 0) - 0.05));
      setTimeout(resolve, 1200);
    });
  }
  function pickMime(want) {
    var candidates = want ? [want] : ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
    if (typeof MediaRecorder === "undefined") return "";
    for (var i = 0; i < candidates.length; i++) if (MediaRecorder.isTypeSupported(candidates[i])) return candidates[i];
    return "";
  }
  // Play-through processing: draws frames to canvas while recording.
  function processVideo(vid, opts) {
    return new Promise(function (resolve, reject) {
      if (typeof MediaRecorder === "undefined") { reject(new Error("MediaRecorder is not available in this browser.")); return; }
      var mime = pickMime(opts.mime);
      if (!mime) { reject(new Error("This browser cannot record WebM or MP4 video.")); return; }
      var canvas = document.createElement("canvas");
      canvas.width = opts.outW; canvas.height = opts.outH;
      var c = canvas.getContext("2d");
      var stream = canvas.captureStream(30);
      var ac = null, dest = null;
      if (opts.audio) {
        try {
          ac = new (window.AudioContext || window.webkitAudioContext)();
          var src = ac.createMediaElementSource(vid);
          dest = ac.createMediaStreamDestination();
          src.connect(dest);
          dest.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); });
        } catch (e) { /* audio capture unavailable — continue silent */ }
      }
      var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: opts.bitrate || 5000000 });
      var chunks = [];
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        if (ac) ac.close();
        resolve(new Blob(chunks, { type: mime.split(";")[0] }));
      };
      var raf = null;
      function draw() {
        opts.draw(c, canvas, vid);
        if (opts.onProgress) opts.onProgress(vid.currentTime);
        if (!vid.ended && vid.currentTime < (opts.endAt || vid.duration || 0)) raf = requestAnimationFrame(draw);
      }
      vid.pause();
      vid.currentTime = opts.startAt || 0;
      vid.onseeked = function () {
        vid.onseeked = null;
        vid.playbackRate = opts.rate || 1;
        if (opts.rate && opts.rate !== 1 && "preservesPitch" in vid) vid.preservesPitch = false;
        rec.start(200);
        vid.play().then(function () { draw(); }).catch(reject);
        var endCheck = setInterval(function () {
          if (vid.ended || vid.currentTime >= (opts.endAt || vid.duration || 0)) {
            clearInterval(endCheck);
            if (raf) cancelAnimationFrame(raf);
            vid.pause();
            if (rec.state !== "inactive") rec.stop();
          }
        }, 120);
      };
    });
  }
  function videoTool(root, cfg) {
    var wrap = TK.el('<div><div class="dz"></div><div class="ctrls">' + (cfg.controls || "") + '</div>' +
      '<video class="vid" controls muted playsinline style="width:100%" hidden></video>' +
      '<div class="btn-row"><button type="button" class="btn primary go" hidden>' + TK.esc(cfg.action || "Process & download") + '</button><span class="note stat"></span></div><div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var state = { file: null, vid: null };
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "video/*", label: cfg.label || "Drop a video file", onFiles: function (fs) {
      state.file = fs[0];
      loadVideo(fs[0]).then(function (vid) {
        state.vid = vid;
        var prev = wrap.querySelector(".vid");
        prev.src = vid.src; prev.hidden = false;
        wrap.querySelector(".go").hidden = false;
        wrap.querySelector(".stat").textContent = "Loaded: " + vid.videoWidth + "×" + vid.videoHeight + ", " + (vid.duration || 0).toFixed(1) + "s. Processing plays the clip through in real time.";
        if (cfg.onLoad) cfg.onLoad(wrap, state);
      }).catch(function (e) { wrap.querySelector(".stat").textContent = "⚠ " + e.message; });
    } }));
    wrap.querySelector(".go").addEventListener("click", function () {
      if (!state.vid) { TK.toast("Choose a video first"); return; }
      var stat = wrap.querySelector(".stat");
      stat.textContent = "Processing — keep this tab in front…";
      cfg.run(wrap, state).then(function (blob) {
        TK.download(blob, state.file.name.replace(/\.[^.]+$/, "") + (cfg.suffix || "-edited") + (blob.type.indexOf("mp4") >= 0 ? ".mp4" : ".webm"));
        stat.textContent = "✓ Exported " + TK.fmtBytes(blob.size) + ".";
      }).catch(function (e) { stat.textContent = "⚠ " + e.message; });
    });
    return { wrap: wrap, state: state };
  }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }

  /* ── metadata / thumbnails ──────────────────────────────────── */
  TK.register("video-metadata", function (root) {
    var wrap = TK.el('<div><div class="dz"></div><video controls style="width:100%" hidden></video><div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "video/*", label: "Drop a video file to inspect", onFiles: function (fs) {
      var f = fs[0];
      loadVideo(f).then(function (vid) {
        var prev = wrap.querySelector("video");
        prev.src = vid.src; prev.hidden = false;
        var g = gcd(vid.videoWidth, vid.videoHeight) || 1;
        out.innerHTML = '<table class="tbl"><tbody>' +
          "<tr><td>File</td><td>" + TK.esc(f.name) + "</td></tr>" +
          "<tr><td>Size</td><td>" + TK.fmtBytes(f.size) + "</td></tr>" +
          "<tr><td>Type</td><td>" + TK.esc(f.type || "unknown") + "</td></tr>" +
          "<tr><td>Duration</td><td>" + vid.duration.toFixed(2) + " s</td></tr>" +
          "<tr><td>Resolution</td><td>" + vid.videoWidth + " × " + vid.videoHeight + "</td></tr>" +
          "<tr><td>Aspect ratio</td><td>" + (vid.videoWidth / g) + ":" + (vid.videoHeight / g) + "</td></tr>" +
          "<tr><td>Approx. bitrate</td><td>" + Math.round(f.size * 8 / vid.duration / 1000) + " kbps</td></tr></tbody></table>";
      });
    } }));
  }, null);

  TK.register("video-thumbnails", function (root) {
    var wrap = TK.el('<div><div class="dz"></div><div class="btn-row"><label class="fld inline"><span>Thumbnails</span><select class="count"><option>4</option><option selected>6</option><option>9</option><option>12</option></select></label>' +
      '<button type="button" class="btn primary go" hidden>Capture thumbnails</button><button type="button" class="btn ghost sheet" hidden>Download contact sheet</button></div><div class="grid"></div></div>');
    root.appendChild(wrap);
    var vid = null, canvases = [];
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "video/*", label: "Drop a video to capture thumbnails from", onFiles: function (fs) {
      loadVideo(fs[0]).then(function (v) { vid = v; wrap.querySelector(".go").hidden = false; });
    } }));
    wrap.querySelector(".go").addEventListener("click", async function () {
      if (!vid) return;
      var n = +wrap.querySelector(".count").value, grid = wrap.querySelector(".grid");
      grid.innerHTML = ""; canvases = [];
      for (var i = 0; i < n; i++) {
        await seekTo(vid, (i + 0.5) / n * vid.duration);
        var c = document.createElement("canvas");
        var scale = Math.min(1, 480 / vid.videoWidth);
        c.width = Math.round(vid.videoWidth * scale); c.height = Math.round(vid.videoHeight * scale);
        c.style.width = "180px"; c.style.margin = "4px"; c.title = "Click to download this frame";
        c.getContext("2d").drawImage(vid, 0, 0, c.width, c.height);
        (function (cv, idx) { cv.addEventListener("click", function () { TK.canvasToBlob(cv, "image/png").then(function (b) { TK.download(b, "thumbnail-" + (idx + 1) + ".png"); }); }); })(c, i);
        grid.appendChild(c); canvases.push(c);
      }
      wrap.querySelector(".sheet").hidden = false;
    });
    wrap.querySelector(".sheet").addEventListener("click", function () {
      if (!canvases.length) return;
      var cols = 3, rows = Math.ceil(canvases.length / cols);
      var sheet = document.createElement("canvas");
      sheet.width = canvases[0].width * cols; sheet.height = canvases[0].height * rows;
      var g = sheet.getContext("2d");
      canvases.forEach(function (c, i) { g.drawImage(c, (i % cols) * c.width, Math.floor(i / cols) * c.height); });
      TK.canvasToBlob(sheet, "image/png").then(function (b) { TK.download(b, "contact-sheet.png"); });
    });
  }, null);

  /* ── Adaptive palette (median-cut) + Floyd–Steinberg dithering ── */
  function medianCutPalette(pixels, maxColors) {
    // pixels: flat array of [r,g,b]. Returns up to maxColors [r,g,b].
    maxColors = maxColors || 256;
    if (!pixels.length) return [[0, 0, 0]];
    function rangeOf(box, ch) { var mn = 255, mx = 0; box.forEach(function (px) { if (px[ch] < mn) mn = px[ch]; if (px[ch] > mx) mx = px[ch]; }); return mx - mn; }
    var boxes = [pixels.slice()];
    while (boxes.length < maxColors) {
      var bi = -1, bch = 0, brange = 0;
      boxes.forEach(function (box, i) {
        if (box.length < 2) return;
        for (var ch = 0; ch < 3; ch++) { var r = rangeOf(box, ch); if (r > brange) { brange = r; bi = i; bch = ch; } }
      });
      if (bi < 0 || !brange) break;
      var box = boxes.splice(bi, 1)[0];
      box.sort(function (a, b) { return a[bch] - b[bch]; });
      var mid = Math.floor(box.length / 2);
      boxes.push(box.slice(0, mid), box.slice(mid));
    }
    return boxes.map(function (box) {
      var r = 0, g = 0, b = 0;
      box.forEach(function (px) { r += px[0]; g += px[1]; b += px[2]; });
      var n = Math.max(1, box.length);
      return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
    });
  }
  function nearestColour(palette, r, g, b) {
    var best = 0, bd = Infinity;
    for (var i = 0; i < palette.length; i++) {
      var dr = r - palette[i][0], dg = g - palette[i][1], db = b - palette[i][2], d = dr * dr + dg * dg + db * db;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function ditherToPalette(data, w, h, palette) {
    var buf = new Float32Array(w * h * 3);
    for (var i = 0; i < w * h; i++) { buf[i * 3] = data[i * 4]; buf[i * 3 + 1] = data[i * 4 + 1]; buf[i * 3 + 2] = data[i * 4 + 2]; }
    var out = new Uint8Array(w * h);
    function spread(x, y, er, eg, eb, f) {
      if (x < 0 || x >= w || y >= h) return;
      var j = (y * w + x) * 3;
      buf[j] += er * f; buf[j + 1] += eg * f; buf[j + 2] += eb * f;
    }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var k = (y * w + x) * 3;
      var r = Math.max(0, Math.min(255, buf[k])), g = Math.max(0, Math.min(255, buf[k + 1])), b = Math.max(0, Math.min(255, buf[k + 2]));
      var idx = nearestColour(palette, r, g, b);
      out[y * w + x] = idx;
      var pc = palette[idx], er = r - pc[0], eg = g - pc[1], eb = b - pc[2];
      spread(x + 1, y, er, eg, eb, 7 / 16); spread(x - 1, y + 1, er, eg, eb, 3 / 16);
      spread(x, y + 1, er, eg, eb, 5 / 16); spread(x + 1, y + 1, er, eg, eb, 1 / 16);
    }
    return out;
  }
  function encodeGIFWithPalette(width, height, frames, delayCs, palette) {
    var out = [];
    function ps(str) { for (var j = 0; j < str.length; j++) out.push(str.charCodeAt(j)); }
    function p16(v) { out.push(v & 255, (v >> 8) & 255); }
    ps("GIF89a"); p16(width); p16(height);
    out.push(0xF7, 0, 0);
    for (var i = 0; i < 256; i++) {
      var c = palette[Math.min(i, palette.length - 1)] || [0, 0, 0];
      out.push(c[0], c[1], c[2]);
    }
    ps("!\xFF\x0BNETSCAPE2.0\x03\x01\x00\x00\x00");
    frames.forEach(function (frame) {
      out.push(0x21, 0xF9, 4, 0); p16(delayCs); out.push(0, 0);
      out.push(0x2C); p16(0); p16(0); p16(width); p16(height); out.push(0);
      out.push(8);
      var data = lzwEncode(frame, 8);
      for (var d = 0; d < data.length; d += 255) {
        var chunk = data.slice(d, d + 255);
        out.push(chunk.length);
        for (var q = 0; q < chunk.length; q++) out.push(chunk[q]);
      }
      out.push(0);
    });
    out.push(0x3B);
    return new Uint8Array(out);
  }

  /* ── GIF tools ──────────────────────────────────────────────── */
  function canvasFramesToGIF(frames, delayCs) {
    var w = frames[0].width, h = frames[0].height;
    // Build one adaptive palette for the whole clip: sample every 16th
    // pixel of every frame, median-cut to 256 colours, then map each
    // frame with Floyd–Steinberg dithering.
    var sample = [];
    frames.forEach(function (c) {
      var data = c.getContext("2d").getImageData(0, 0, w, h).data;
      for (var i = 0; i < w * h; i += 16) sample.push([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]);
    });
    var palette = medianCutPalette(sample, 256);
    var planes = frames.map(function (c) {
      var data = c.getContext("2d").getImageData(0, 0, w, h).data;
      return ditherToPalette(data, w, h, palette);
    });
    return encodeGIFWithPalette(w, h, planes, delayCs, palette);
  }
  TK.register("video-to-gif", function (root) {
    var t = videoTool(root, {
      label: "Drop a short video to turn into a GIF", action: "Build GIF", suffix: "-gif",
      controls: '<div class="btn-row"><label class="fld inline"><span>Start (s)</span><input type="number" class="start" value="0" min="0" step="0.5"></label><label class="fld inline"><span>Length (s, max 12)</span><input type="number" class="len" value="4" min="1" max="12" step="0.5"></label><label class="fld inline"><span>Frames / second</span><select class="fps"><option>5</option><option selected>10</option><option>15</option></select></label><label class="fld inline"><span>Width</span><select class="w"><option>320</option><option selected>480</option><option>640</option></select></label></div>',
      run: async function (wrap, state) {
        var vid = state.vid;
        var start = parseFloat(wrap.querySelector(".start").value) || 0;
        var len = Math.min(12, parseFloat(wrap.querySelector(".len").value) || 4);
        var fps = +wrap.querySelector(".fps").value, targetW = +wrap.querySelector(".w").value;
        var scale = targetW / vid.videoWidth;
        var c = document.createElement("canvas");
        c.width = targetW; c.height = Math.max(2, Math.round(vid.videoHeight * scale));
        var g = c.getContext("2d"), frames = [], count = Math.floor(len * fps);
        for (var i = 0; i < count; i++) {
          await seekTo(vid, start + i / fps);
          g.drawImage(vid, 0, 0, c.width, c.height);
          var copy = document.createElement("canvas");
          copy.width = c.width; copy.height = c.height;
          copy.getContext("2d").drawImage(c, 0, 0);
          frames.push(copy);
          wrap.querySelector(".stat").textContent = "Capturing frame " + (i + 1) + " / " + count + "…";
        }
        var bytes = canvasFramesToGIF(frames, Math.round(100 / fps));
        return new Blob([bytes], { type: "image/gif" });
      }
    });
    t.wrap.querySelector(".go").textContent = "Build GIF";
  }, { encode: encodeGIF, quantize: quantize, palette: medianCutPalette, dither: ditherToPalette, encodeWithPalette: encodeGIFWithPalette, framesToGIF: canvasFramesToGIF });

  function fitRect(srcW, srcH, dstW, dstH, mode) {
    if (mode === "stretch") return { x: 0, y: 0, w: dstW, h: dstH };
    var scale = mode === "cover" ? Math.max(dstW / srcW, dstH / srcH) : Math.min(dstW / srcW, dstH / srcH);
    var w = Math.round(srcW * scale), h = Math.round(srcH * scale);
    return { x: Math.round((dstW - w) / 2), y: Math.round((dstH - h) / 2), w: w, h: h };
  }
  TK.register("images-to-gif", function (root) {
    var files = [];
    var wrap = TK.el('<div><div class="dz"></div><div class="btn-row"><label class="fld inline"><span>Frame delay (ms)</span><input type="number" class="delay" value="300" min="20" step="10"></label><label class="fld inline"><span>Max width</span><select class="w"><option>320</option><option selected>480</option><option>720</option></select></label>' +
      '<label class="fld inline"><span>Fit</span><select class="fit"><option value="contain" selected>Letterbox (keep whole image)</option><option value="cover">Cover (fill frame, crop edges)</option><option value="stretch">Stretch to frame</option></select></label>' +
      '<button type="button" class="btn primary go">Build GIF</button><span class="note stat"></span></div><div class="queue"></div><div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var queueEl = wrap.querySelector(".queue");
    function renderQueue() {
      queueEl.innerHTML = files.map(function (f, i) {
        return '<span class="qitem" style="display:inline-block;margin:3px;padding:6px 8px;border:1px solid #ccc;border-radius:8px;font-size:12px">' + (i + 1) + ". " + TK.esc(f.name) +
          ' <button type="button" class="btn ghost qup" data-i="' + i + '" title="Move earlier">↑</button>' +
          ' <button type="button" class="btn ghost qdown" data-i="' + i + '" title="Move later">↓</button>' +
          ' <button type="button" class="btn ghost qrm" data-i="' + i + '" title="Remove">✕</button></span>';
      }).join("");
      queueEl.querySelectorAll(".qrm").forEach(function (b) { b.addEventListener("click", function () { files.splice(+b.dataset.i, 1); renderQueue(); stat(); }); });
      queueEl.querySelectorAll(".qup").forEach(function (b) { b.addEventListener("click", function () { var i = +b.dataset.i; if (i > 0) { var t = files[i - 1]; files[i - 1] = files[i]; files[i] = t; renderQueue(); } }); });
      queueEl.querySelectorAll(".qdown").forEach(function (b) { b.addEventListener("click", function () { var i = +b.dataset.i; if (i < files.length - 1) { var t = files[i + 1]; files[i + 1] = files[i]; files[i] = t; renderQueue(); } }); });
    }
    function stat() { wrap.querySelector(".stat").textContent = files.length + " image(s) queued."; }
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "image/*", multiple: true, label: "Drop the images for your GIF, in order", onFiles: function (fs) {
      files = files.concat(fs); renderQueue(); stat();
    } }));
    wrap.querySelector(".go").addEventListener("click", async function () {
      if (files.length < 2) { TK.toast("Add at least two images"); return; }
      var targetW = +wrap.querySelector(".w").value, loaded = [];
      for (var i = 0; i < files.length; i++) loaded.push(await TK.loadImage(files[i]));
      var first = loaded[0].img;
      var scale = Math.min(1, targetW / first.naturalWidth);
      var w = Math.max(2, Math.round(first.naturalWidth * scale)), h = Math.max(2, Math.round(first.naturalHeight * scale));
      var fit = wrap.querySelector(".fit").value;
      var frames = loaded.map(function (L) {
        var c = document.createElement("canvas"); c.width = w; c.height = h;
        var g = c.getContext("2d");
        g.fillStyle = "#000000"; g.fillRect(0, 0, w, h);
        var r = fitRect(L.img.naturalWidth, L.img.naturalHeight, w, h, fit);
        g.drawImage(L.img, r.x, r.y, r.w, r.h);
        return c;
      });
      var bytes = canvasFramesToGIF(frames, Math.round((+wrap.querySelector(".delay").value) / 10));
      var blob = new Blob([bytes], { type: "image/gif" });
      TK.download(blob, "animated.gif");
      var url = URL.createObjectURL(blob);
      wrap.querySelector(".tool-out").innerHTML = '<img src="' + url + '" alt="Your animated GIF" style="max-width:100%"><p>' + w + "×" + h + ", " + frames.length + " frames, " + TK.fmtBytes(blob.size) + " — fit mode: " + fit + ".</p>";
    });
  }, { encode: encodeGIF, fitRect: fitRect });

  TK.register("gif-frame-extractor", function (root) {
    var wrap = TK.el('<div><div class="dz"></div><div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: ".gif,image/gif", label: "Drop an animated GIF to split into frames", onFiles: function (fs) {
      fs[0].arrayBuffer().then(function (ab) {
        var gif = parseGIF(new Uint8Array(ab));
        var full = document.createElement("canvas");
        full.width = gif.width; full.height = gif.height;
        var fg = full.getContext("2d");
        var prevSnapshot = null, pngs = [];
        out.innerHTML = "<p><strong>" + gif.frames.length + " frames</strong>, " + gif.width + "×" + gif.height + '. Click a frame to download it, or use the ZIP button.</p><div class="btn-row"><button type="button" class="btn primary zip">Download all frames (ZIP)</button></div><div class="frames"></div>';
        var framesDiv = out.querySelector(".frames");
        gif.frames.forEach(function (frame, idx) {
          if (frame.disposal === 3) prevSnapshot = fg.getImageData(0, 0, full.width, full.height);
          var tmp = document.createElement("canvas");
          tmp.width = frame.w; tmp.height = frame.h;
          tmp.getContext("2d").putImageData(frameToImageData(gif, frame), 0, 0);
          fg.drawImage(tmp, frame.x, frame.y);
          var shot = document.createElement("canvas");
          shot.width = full.width; shot.height = full.height;
          shot.getContext("2d").drawImage(full, 0, 0);
          shot.style.width = "150px"; shot.style.margin = "4px"; shot.title = "Frame " + (idx + 1) + " — click to download";
          shot.addEventListener("click", function () { TK.canvasToBlob(shot, "image/png").then(function (b) { TK.download(b, "frame-" + (idx + 1) + ".png"); }); });
          framesDiv.appendChild(shot);
          pngs.push(shot);
          if (frame.disposal === 2) fg.clearRect(frame.x, frame.y, frame.w, frame.h);
          else if (frame.disposal === 3 && prevSnapshot) fg.putImageData(prevSnapshot, 0, 0);
        });
        out.querySelector(".zip").addEventListener("click", async function () {
          if (!window.JSZip) { TK.toast("ZIP library unavailable"); return; }
          var zip = new JSZip();
          for (var i = 0; i < pngs.length; i++) {
            var blob = await TK.canvasToBlob(pngs[i], "image/png");
            zip.file("frame-" + (i + 1) + ".png", blob);
          }
          var content = await zip.generateAsync({ type: "blob" });
          TK.download(content, "gif-frames.zip");
        });
      }).catch(function (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; });
    } }));
  }, { parse: parseGIF, encode: encodeGIF, frameToImageData: frameToImageData });

  /* ── play-through video processors ──────────────────────────── */
  function fullDraw(c, canvas, vid) { c.drawImage(vid, 0, 0, canvas.width, canvas.height); }
  TK.register("trim-video", function (root) {
    videoTool(root, { label: "Drop a video to trim", action: "Trim & download", suffix: "-trimmed",
      onLoad: function (wrap, state) {
        var endIn = wrap.querySelector(".end");
        if (endIn) { endIn.value = state.vid.duration.toFixed(1); endIn.max = state.vid.duration; }
        var startIn = wrap.querySelector(".start");
        if (startIn) startIn.max = state.vid.duration;
      },
      controls: '<div class="btn-row"><label class="fld inline"><span>Start (s)</span><input type="number" class="start" value="0" min="0" step="0.1"></label><label class="fld inline"><span>End (s)</span><input type="number" class="end" value="10" min="0" step="0.1"></label></div>',
      run: function (wrap, state) {
        var start = parseFloat(wrap.querySelector(".start").value) || 0;
        var end = Math.min(state.vid.duration, parseFloat(wrap.querySelector(".end").value) || state.vid.duration);
        if (end <= start) return Promise.reject(new Error("End must be after start."));
        return processVideo(state.vid, { outW: state.vid.videoWidth, outH: state.vid.videoHeight, audio: true, startAt: start, endAt: end, draw: fullDraw });
      } });
  }, null);

  TK.register("crop-video", function (root) {
    videoTool(root, { label: "Drop a video to crop (centre crop)", action: "Crop & download", suffix: "-cropped",
      controls: '<div class="btn-row"><label class="fld inline"><span>Crop to</span><select class="ratio"><option value="1:1">Square 1:1</option><option value="4:5">Portrait 4:5</option><option value="9:16">Vertical 9:16</option><option value="16:9">Wide 16:9</option><option value="4:3">Classic 4:3</option></select></label><label class="fld inline"><span>Focus X % (0 = left, 100 = right)</span><input type="range" class="fx" min="0" max="100" value="50"></label><label class="fld inline"><span>Focus Y % (0 = top, 100 = bottom)</span><input type="range" class="fy" min="0" max="100" value="50"></label></div><p class="note">The crop window is centred on the focus point — slide X/Y to keep a face or subject in frame instead of a blind centre crop.</p>',
      run: function (wrap, state) {
        var parts = wrap.querySelector(".ratio").value.split(":"), rw = +parts[0], rh = +parts[1];
        var vw = state.vid.videoWidth, vh = state.vid.videoHeight, target = rw / rh, cur = vw / vh;
        var sw = cur > target ? vh * target : vw, sh = cur > target ? vh : vw / target;
        var fx = (+wrap.querySelector(".fx").value || 50) / 100, fy = (+wrap.querySelector(".fy").value || 50) / 100;
        var sx = Math.max(0, Math.min(vw - sw, fx * vw - sw / 2)), sy = Math.max(0, Math.min(vh - sh, fy * vh - sh / 2));
        return processVideo(state.vid, { outW: Math.round(sw), outH: Math.round(sh), audio: true, draw: function (c, canvas, vid) {
          c.drawImage(vid, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        } });
      } });
  }, null);

  TK.register("resize-video", function (root) {
    videoTool(root, { label: "Drop a video to resize", action: "Resize & download", suffix: "-resized",
      controls: '<div class="btn-row"><label class="fld inline"><span>Width</span><select class="w"><option value="1280">1280 (HD)</option><option value="854">854 (SD)</option><option value="640" selected>640</option><option value="480">480</option><option value="360">360</option></select></label></div>',
      run: function (wrap, state) {
        var w = +wrap.querySelector(".w").value;
        var h = Math.max(2, Math.round(state.vid.videoHeight * w / state.vid.videoWidth / 2) * 2);
        return processVideo(state.vid, { outW: w, outH: h, audio: true, draw: fullDraw });
      } });
  }, null);

  TK.register("compress-video", function (root) {
    videoTool(root, { label: "Drop a video to compress", action: "Compress & download", suffix: "-compressed",
      onLoad: function (wrap, state) {
        var srcBps = state.vid.duration ? state.file.size * 8 / state.vid.duration : 0;
        var note = wrap.querySelector(".srcnote");
        if (note) note.textContent = "Source: " + TK.fmtBytes(state.file.size) + ", about " + (srcBps / 1000000).toFixed(2) + " Mbps. Options above the source bitrate are disabled — re-encoding at a higher bitrate only makes the file bigger.";
        var sel = wrap.querySelector(".q");
        Array.prototype.forEach.call(sel.options, function (o) { if (+o.value >= srcBps && srcBps > 0) { o.disabled = true; o.textContent += " (above source)"; } });
        if (sel.selectedOptions[0] && sel.selectedOptions[0].disabled) {
          for (var i = sel.options.length - 1; i >= 0; i--) if (!sel.options[i].disabled) { sel.selectedIndex = i; break; }
        }
      },
      controls: '<div class="btn-row"><label class="fld inline"><span>Quality</span><select class="q"><option value="4000000">Balanced (~4 Mbps)</option><option value="2000000" selected>Small (~2 Mbps)</option><option value="800000">Tiny (~0.8 Mbps)</option></select></label><label class="fld inline"><span>Max height</span><select class="h"><option value="0">Keep original</option><option value="720">720p</option><option value="480">480p</option><option value="360">360p</option></select></label><label class="fld inline"><span>Target size (MB, 0 = use Quality)</span><input type="number" class="tmb" value="0" min="0" step="1"></label></div><p class="note srcnote"></p><p class="note">Re-encoding runs in real time. With a target size, the bitrate is derived from the clip duration (size ÷ duration, with ~15% held back for audio and container overhead). After export, the tool reports input → output size.</p>',
      run: function (wrap, state) {
        var maxH = +wrap.querySelector(".h").value;
        var scale = maxH && state.vid.videoHeight > maxH ? maxH / state.vid.videoHeight : 1;
        var tmb = +wrap.querySelector(".tmb").value;
        var bitrate = +wrap.querySelector(".q").value;
        if (tmb > 0 && state.vid.duration) bitrate = Math.max(100000, Math.round(tmb * 8 * 1000000 / state.vid.duration * 0.85));
        return processVideo(state.vid, { outW: Math.round(state.vid.videoWidth * scale), outH: Math.round(state.vid.videoHeight * scale), audio: true, bitrate: bitrate, draw: fullDraw }).then(function (blob) {
          var stat = wrap.querySelector(".stat");
          if (stat) stat.textContent = "✓ Exported: " + TK.fmtBytes(state.file.size) + " → " + TK.fmtBytes(blob.size) + " (" + (state.file.size ? Math.round(100 * blob.size / state.file.size) : 0) + "% of the original).";
          return blob;
        });
      } });
  }, null);

  TK.register("remove-audio-from-video", function (root) {
    videoTool(root, { label: "Drop a video to mute permanently", action: "Remove audio & download", suffix: "-muted",
      run: function (wrap, state) {
        return processVideo(state.vid, { outW: state.vid.videoWidth, outH: state.vid.videoHeight, audio: false, draw: fullDraw });
      } });
  }, null);

  TK.register("rotate-flip-video", function (root) {
    videoTool(root, { label: "Drop a video to rotate or flip", action: "Transform & download", suffix: "-rotated",
      controls: '<div class="btn-row"><label class="fld inline"><span>Rotate</span><select class="rot"><option value="0">None</option><option value="90">90° clockwise</option><option value="180">180°</option><option value="270">90° counter-clockwise</option></select></label><label class="fld inline"><span>Flip</span><select class="flip"><option value="none">None</option><option value="h">Horizontal (mirror)</option><option value="v">Vertical</option></select></label></div>',
      run: function (wrap, state) {
        var rot = +wrap.querySelector(".rot").value, flip = wrap.querySelector(".flip").value;
        var swap = rot === 90 || rot === 270;
        var outW = swap ? state.vid.videoHeight : state.vid.videoWidth;
        var outH = swap ? state.vid.videoWidth : state.vid.videoHeight;
        return processVideo(state.vid, { outW: outW, outH: outH, audio: true, draw: function (c, canvas, vid) {
          c.save();
          c.translate(canvas.width / 2, canvas.height / 2);
          c.rotate(rot * Math.PI / 180);
          c.scale(flip === "h" ? -1 : 1, flip === "v" ? -1 : 1);
          c.drawImage(vid, -vid.videoWidth / 2, -vid.videoHeight / 2);
          c.restore();
        } });
      } });
  }, null);

  TK.register("change-video-speed", function (root) {
    videoTool(root, { label: "Drop a video to retime", action: "Retime & download", suffix: "-speed",
      controls: '<div class="btn-row"><label class="fld inline"><span>Speed</span><select class="rate"><option value="0.25">0.25× slow motion</option><option value="0.5">0.5×</option><option value="1.5">1.5×</option><option value="2">2×</option><option value="4">4× fast</option></select></label></div><p class="note">Audio is re-timed with the picture and its pitch drops out of sync-preservation — the classic speed-ramp sound.</p>',
      run: function (wrap, state) {
        return processVideo(state.vid, { outW: state.vid.videoWidth, outH: state.vid.videoHeight, audio: true, rate: parseFloat(wrap.querySelector(".rate").value), draw: fullDraw });
      } });
  }, null);

  TK.register("video-converter", function (root) {
    videoTool(root, { label: "Drop a video to re-encode", action: "Re-encode & download", suffix: "-converted",
      controls: '<div class="btn-row"><label class="fld inline"><span>Format</span><select class="fmt"><option value="video/webm;codecs=vp9,opus">WebM (VP9)</option><option value="video/webm;codecs=vp8,opus">WebM (VP8)</option><option value="video/webm">WebM</option><option value="video/mp4">MP4 (if this browser can record it)</option></select></label></div><p class="note">This is a re-encode, not an ffmpeg-style conversion: the clip plays through in real time into a recorder, so it takes as long as the clip, and quality is one generation down from the original. Formats this browser cannot record are disabled below.</p><p class="note fmt-note"></p>',
      onLoad: function (wrap) {
        var sel = wrap.querySelector(".fmt"), supported = [];
        Array.prototype.forEach.call(sel.options, function (o) {
          var ok = typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(o.value);
          if (ok) supported.push(o.textContent);
          else { o.disabled = true; o.textContent += " — not supported in this browser"; }
        });
        if (sel.selectedOptions[0] && sel.selectedOptions[0].disabled) {
          for (var i = 0; i < sel.options.length; i++) if (!sel.options[i].disabled) { sel.selectedIndex = i; break; }
        }
        wrap.querySelector(".fmt-note").textContent = supported.length ? "This browser can record: " + supported.join(", ") + "." : "This browser exposes no MediaRecorder video formats.";
      },
      run: function (wrap, state) {
        return processVideo(state.vid, { outW: state.vid.videoWidth, outH: state.vid.videoHeight, audio: true, mime: wrap.querySelector(".fmt").value, draw: fullDraw });
      } });
  }, null);

  /* ── recorders & webcam ─────────────────────────────────────── */
  function capNote(apiOk, okText, badText) {
    return '<p class="note">' + (apiOk ? okText : "⚠ " + badText) + "</p>";
  }
  function recorderUi(root, cfg) {
    var hasApi = !!(navigator.mediaDevices && cfg.api in navigator.mediaDevices) && typeof MediaRecorder !== "undefined";
    var wrap = TK.el('<div>' + capNote(hasApi, cfg.okText, cfg.badText) +
      (cfg.extra || "") +
      '<video class="vid" autoplay muted playsinline style="width:100%" hidden></video>' +
      '<div class="btn-row"><button type="button" class="btn primary start"' + (hasApi ? "" : " disabled") + '>Start recording</button>' +
      '<button type="button" class="btn ghost pause" hidden>Pause</button>' +
      '<button type="button" class="btn ghost stop" hidden>Stop</button><span class="note stat"></span><span class="note timer"></span></div><div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var stream = null, rec = null, chunks = [], timerIv = null, startedAt = 0, pausedMs = 0, pauseStart = 0, takeNo = 0;
    function fmtElapsed(ms) { var sec = Math.floor(ms / 1000); return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); }
    function tickTimer() {
      var el = wrap.querySelector(".timer");
      if (el) el.textContent = "⏺ " + fmtElapsed(Date.now() - startedAt - pausedMs - (pauseStart ? Date.now() - pauseStart : 0));
    }
    wrap.querySelector(".start").addEventListener("click", function () {
      cfg.getStream(wrap).then(function (s) {
        stream = s;
        var vid = wrap.querySelector(".vid");
        if (cfg.showPreview && vid) { vid.srcObject = s; vid.hidden = false; if (cfg.mirror) vid.style.transform = "scaleX(-1)"; }
        if (cfg.onStream) cfg.onStream(wrap, s);
        chunks = [];
        rec = new MediaRecorder(s, { mimeType: pickMime() || undefined });
        rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          clearInterval(timerIv);
          var blob = new Blob(chunks, { type: rec.mimeType || "video/webm" });
          var url = URL.createObjectURL(blob);
          var out = wrap.querySelector(".tool-out");
          takeNo++;
          var take = document.createElement("div");
          take.className = "take";
          take.innerHTML = "<p class='note'>Take " + takeNo + " — " + fmtElapsed(Date.now() - startedAt - pausedMs) + ", " + TK.fmtBytes(blob.size) + "</p>" + (cfg.audioOnly
            ? '<audio controls src="' + url + '" style="width:100%"></audio>'
            : '<video controls src="' + url + '" style="width:100%"></video>') +
            '<div class="btn-row"><button type="button" class="btn primary dl">Download take ' + takeNo + " (" + TK.fmtBytes(blob.size) + ")</button></div>";
          take.querySelector(".dl").addEventListener("click", function () { TK.download(blob, cfg.filename + "-take-" + takeNo + ".webm"); });
          out.appendChild(take);
          stream.getTracks().forEach(function (t) { t.stop(); });
          wrap.querySelector(".start").hidden = false;
          wrap.querySelector(".stop").hidden = true;
          wrap.querySelector(".pause").hidden = true;
          wrap.querySelector(".timer").textContent = "";
          wrap.querySelector(".stat").textContent = "Recording ready below — earlier takes are kept, nothing is overwritten.";
          if (cfg.onStop) cfg.onStop(wrap);
        };
        rec.start(250);
        startedAt = Date.now(); pausedMs = 0; pauseStart = 0;
        timerIv = setInterval(tickTimer, 250); tickTimer();
        wrap.querySelector(".start").hidden = true;
        wrap.querySelector(".stop").hidden = false;
        wrap.querySelector(".pause").hidden = false;
        wrap.querySelector(".pause").textContent = "Pause";
        wrap.querySelector(".stat").textContent = "● Recording…";
      }).catch(function (e) {
        wrap.querySelector(".stat").textContent = "⚠ " + (e.name === "NotAllowedError" ? "Permission was denied — allow access in the browser prompt and try again." : e.message);
      });
    });
    wrap.querySelector(".stop").addEventListener("click", function () { if (rec && rec.state !== "inactive") rec.stop(); });
    wrap.querySelector(".pause").addEventListener("click", function (e) {
      if (!rec) return;
      if (rec.state === "recording" && rec.pause) { rec.pause(); pauseStart = Date.now(); e.target.textContent = "Resume"; wrap.querySelector(".stat").textContent = "❚❚ Paused."; }
      else if (rec.state === "paused" && rec.resume) { rec.resume(); if (pauseStart) { pausedMs += Date.now() - pauseStart; pauseStart = 0; } e.target.textContent = "Pause"; wrap.querySelector(".stat").textContent = "● Recording…"; }
    });
    return wrap;
  }
  TK.register("screen-recorder", function (root) {
    recorderUi(root, {
      api: "getDisplayMedia", showPreview: true, filename: "screen-recording",
      okText: "Records your screen with the browser's Screen Capture API. You choose what to share in the system picker — nothing is recorded until you do, and the file is created locally.",
      badText: "Screen capture (getDisplayMedia) is not available in this browser or context. Try a recent Chrome, Edge or Firefox on desktop.",
      extra: '<label class="fld inline"><span><input type="checkbox" class="mic"> Also record microphone narration</span></label>',
      getStream: function (wrap) {
        return navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }).then(function (s) {
          if (!wrap.querySelector(".mic").checked) return s;
          return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (mic) {
            mic.getAudioTracks().forEach(function (t) { s.addTrack(t); });
            return s;
          }).catch(function () { return s; });
        });
      }
    });
  }, { supported: function () { return !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia); } });

  TK.register("webcam-recorder", function (root) {
    recorderUi(root, {
      api: "getUserMedia", showPreview: true, mirror: true, filename: "webcam-recording",
      okText: "Records your webcam and microphone with the Camera API. The stream stays on this device; the WebM file is created when you stop.",
      badText: "Camera access (getUserMedia) is not available in this browser or context (it needs HTTPS or localhost).",
      getStream: function () { return navigator.mediaDevices.getUserMedia({ video: true, audio: true }); }
    });
  }, { supported: function () { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); } });

  TK.register("voice-recorder", function (root) {
    var wrap = recorderUi(root, {
      api: "getUserMedia", showPreview: false, filename: "voice-recording", audioOnly: true,
      okText: "Records your microphone with the Media Capture API and saves a WebM audio file — nothing is uploaded.",
      badText: "Microphone access (getUserMedia) is not available in this browser or context (it needs HTTPS or localhost).",
      extra: '<canvas class="meter" width="600" height="60" style="width:100%;background:#14122B;border-radius:8px"></canvas>',
      getStream: function () { return navigator.mediaDevices.getUserMedia({ audio: true }); },
      onStream: function (w, stream) {
        try {
          var ac = new (window.AudioContext || window.webkitAudioContext)();
          var src = ac.createMediaStreamSource(stream);
          var an = ac.createAnalyser(); an.fftSize = 256;
          src.connect(an);
          var canvas = w.querySelector(".meter"), g = canvas.getContext("2d"), data = new Uint8Array(an.frequencyBinCount);
          (function loop() {
            if (!stream.active) { ac.close(); return; }
            an.getByteTimeDomainData(data);
            g.fillStyle = "#14122B"; g.fillRect(0, 0, canvas.width, canvas.height);
            g.strokeStyle = "#FF5C38"; g.beginPath();
            for (var i = 0; i < data.length; i++) {
              var x = i / data.length * canvas.width, y = data[i] / 255 * canvas.height;
              i ? g.lineTo(x, y) : g.moveTo(x, y);
            }
            g.stroke();
            requestAnimationFrame(loop);
          })();
        } catch (e) { /* meter is decorative */ }
      }
    });
  }, { supported: function () { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); } });

  TK.register("webcam-photo", function (root) {
    var hasApi = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    var wrap = TK.el('<div>' + capNote(hasApi, "Uses your webcam locally — the photo is captured to a canvas on this device and never uploaded.", "Camera access (getUserMedia) is not available in this browser or context (it needs HTTPS or localhost).") +
      '<video class="vid" autoplay muted playsinline style="width:100%" hidden></video>' +
      '<div class="btn-row"><button type="button" class="btn primary start"' + (hasApi ? "" : " disabled") + '>Start camera</button>' +
      '<button type="button" class="btn primary snap" hidden>Take photo</button><button type="button" class="btn ghost retake" hidden>Retake (restart camera)</button><span class="note stat"></span></div><div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var stream = null;
    wrap.querySelector(".start").addEventListener("click", function () {
      navigator.mediaDevices.getUserMedia({ video: true }).then(function (s) {
        stream = s;
        var vid = wrap.querySelector(".vid");
        vid.srcObject = s; vid.hidden = false;
        var sb = wrap.querySelector(".snap"); sb.hidden = false; sb.disabled = false;
        wrap.querySelector(".retake").hidden = true;
        wrap.querySelector(".start").hidden = true;
      }).catch(function (e) { wrap.querySelector(".stat").textContent = "⚠ " + e.message; });
    });
    wrap.querySelector(".retake").addEventListener("click", function () {
      wrap.querySelector(".retake").hidden = true;
      wrap.querySelector(".start").hidden = false;
      wrap.querySelector(".stat").textContent = "Camera stopped. Start the camera to take a new photo.";
    });
    wrap.querySelector(".snap").addEventListener("click", function () {
      var vid = wrap.querySelector(".vid");
      var c = document.createElement("canvas");
      c.width = vid.videoWidth; c.height = vid.videoHeight;
      c.getContext("2d").drawImage(vid, 0, 0);
      c.style.maxWidth = "100%";
      var out = wrap.querySelector(".tool-out");
      out.innerHTML = ""; out.appendChild(c);
      var btn = TK.el('<div class="btn-row"><button type="button" class="btn primary">Download photo (PNG)</button></div>');
      btn.querySelector("button").addEventListener("click", function () {
        TK.canvasToBlob(c, "image/png").then(function (b) { TK.download(b, "webcam-photo.png"); });
      });
      out.appendChild(btn);
      if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
      var snapBtn = wrap.querySelector(".snap");
      snapBtn.hidden = true; snapBtn.disabled = true;
      wrap.querySelector(".retake").hidden = false;
      wrap.querySelector(".stat").textContent = "Photo captured — camera stopped. Use Retake for a new photo (the frozen frame cannot be re-downloaded as a new shot).";
    });
  }, { supported: function () { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); } });
})();
