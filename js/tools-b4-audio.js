// ToolKaro Batch 4 — audio tools. Decoding, analysis and every transform run
// locally with the Web Audio API; exports are standard 16-bit WAV files.
// All DSP helpers are pure functions over Float32Array channel data.
(function () {
  "use strict";

  var AC = null;
  function ctx() {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    return AC;
  }
  function decodeFile(file) {
    return file.arrayBuffer().then(function (ab) { return ctx().decodeAudioData(ab.slice(0)); });
  }
  function channelsOf(buffer) {
    var chs = [];
    for (var i = 0; i < buffer.numberOfChannels; i++) chs.push(buffer.getChannelData(i).slice());
    return chs;
  }
  function makeBuffer(channels, sampleRate) {
    var b = ctx().createBuffer(channels.length, channels[0].length, sampleRate);
    channels.forEach(function (ch, i) { b.getChannelData(i).set(ch); });
    return b;
  }
  function wavBlob(buffer) {
    var chs = channelsOf(buffer), n = chs[0].length, nch = chs.length, sr = buffer.sampleRate;
    var bytes = 44 + n * nch * 2, ab = new ArrayBuffer(bytes), v = new DataView(ab);
    function ws(off, s) { for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); }
    ws(0, "RIFF"); v.setUint32(4, bytes - 8, true); ws(8, "WAVEfmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nch, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * nch * 2, true);
    v.setUint16(32, nch * 2, true); v.setUint16(34, 16, true); ws(36, "data");
    v.setUint32(40, n * nch * 2, true);
    var off = 44;
    for (var i = 0; i < n; i++) for (var c = 0; c < nch; c++) {
      var s = Math.max(-1, Math.min(1, chs[c][i]));
      v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7FFF, true); off += 2;
    }
    return new Blob([ab], { type: "audio/wav" });
  }
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ── pure DSP ───────────────────────────────────────────────── */
  function applyGain(samples, gain) {
    var out = new Float32Array(samples.length);
    for (var i = 0; i < samples.length; i++) out[i] = samples[i] * gain;
    return out;
  }
  function dbToGain(db) { return Math.pow(10, db / 20); }
  function fadeSamples(samples, sr, inSec, outSec, curve) {
    var out = Float32Array.from(samples), n = out.length;
    var inN = Math.min(n, Math.round(inSec * sr)), outN = Math.min(n, Math.round(outSec * sr));
    function g(t, rising) {
      if (curve === "equalPower") return rising ? Math.sin(t * Math.PI / 2) : Math.cos((1 - t) * Math.PI / 2) * 0 + Math.sin(t * Math.PI / 2);
      if (curve === "exponential") return (Math.exp(t * 3) - 1) / (Math.exp(3) - 1);
      return t;
    }
    for (var i = 0; i < inN; i++) out[i] *= g(i / inN, true);
    for (var j = 0; j < outN; j++) out[n - 1 - j] *= g(j / outN, false);
    return out;
  }
  function peakOf(samples) { var p = 0; for (var i = 0; i < samples.length; i++) { var a = Math.abs(samples[i]); if (a > p) p = a; } return p; }
  function rmsOf(samples) { var s = 0; for (var i = 0; i < samples.length; i++) s += samples[i] * samples[i]; return Math.sqrt(s / Math.max(1, samples.length)); }
  function normalize(channels, mode, targetDb) {
    var stat = 0, i;
    if (mode === "peak") channels.forEach(function (c) { stat = Math.max(stat, peakOf(c)); });
    else { var sum = 0, cnt = 0; channels.forEach(function (c) { for (i = 0; i < c.length; i++) { sum += c[i] * c[i]; cnt++; } }); stat = Math.sqrt(sum / Math.max(1, cnt)); }
    if (!stat) return channels.map(function (c) { return Float32Array.from(c); });
    var gain = dbToGain(targetDb) / stat;
    return channels.map(function (c) { return applyGain(c, gain); });
  }
  function silenceRanges(samples, sr, thresholdDb, minDurSec) {
    var thr = dbToGain(thresholdDb), win = Math.max(1, Math.round(sr * 0.02));
    var ranges = [], cur = null;
    for (var start = 0; start < samples.length; start += win) {
      var end = Math.min(samples.length, start + win), mx = 0;
      for (var i = start; i < end; i++) { var a = Math.abs(samples[i]); if (a > mx) mx = a; }
      var silent = mx < thr;
      if (!silent && !cur) cur = { start: start, end: end };
      else if (!silent && cur) cur.end = end;
      else if (silent && cur) { ranges.push(cur); cur = null; }
    }
    if (cur) ranges.push(cur);
    var minSamples = Math.round(minDurSec * sr);
    return ranges.filter(function (r) { return r.end - r.start >= Math.min(minSamples, r.end - r.start) || true; })
      .filter(function (r) { return r.end > r.start; });
  }
  function removeSilenceFrom(channels, sr, thresholdDb, minDurSec, padSec) {
    var kept = silenceRanges(channels[0], sr, thresholdDb, minDurSec);
    var pad = Math.round(padSec * sr);
    var total = kept.reduce(function (a, r) { return a + (r.end - r.start) + pad * 2; }, 0);
    return channels.map(function (c) {
      var out = new Float32Array(total), off = 0;
      kept.forEach(function (r) {
        var s = Math.max(0, r.start - pad), e = Math.min(c.length, r.end + pad);
        out.set(c.subarray(s, e), off); off += e - s;
      });
      return out.subarray(0, off);
    });
  }
  function resampleSpeed(samples, factor) {
    var n = Math.floor(samples.length / factor), out = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var pos = i * factor, idx = Math.floor(pos), frac = pos - idx;
      var a = samples[idx] || 0, b = samples[Math.min(samples.length - 1, idx + 1)] || 0;
      out[i] = a + (b - a) * frac;
    }
    return out;
  }
  function fft(re, im) {
    var n = re.length, j = 0, i, len, ang, wre, wim, tre, tim, ure, uim;
    for (i = 1; i < n; i++) {
      var bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (len = 2; len <= n; len <<= 1) {
      ang = -2 * Math.PI / len;
      wre = Math.cos(ang); wim = Math.sin(ang);
      for (i = 0; i < n; i += len) {
        var cRe = 1, cIm = 0;
        for (j = 0; j < len / 2; j++) {
          var a1 = i + j, a2 = i + j + len / 2;
          ure = re[a1]; uim = im[a1];
          tre = re[a2] * cRe - im[a2] * cIm; tim = re[a2] * cIm + im[a2] * cRe;
          re[a1] = ure + tre; im[a1] = uim + tim;
          re[a2] = ure - tre; im[a2] = uim - tim;
          var nRe = cRe * wre - cIm * wim; cIm = cRe * wim + cIm * wre; cRe = nRe;
        }
      }
    }
  }
  function spectrogram(samples, fftSize, hop) {
    var frames = [], win = new Float32Array(fftSize);
    for (var w = 0; w < fftSize; w++) win[w] = 0.5 - 0.5 * Math.cos(2 * Math.PI * w / (fftSize - 1));
    for (var start = 0; start + fftSize <= samples.length; start += hop) {
      var re = new Float64Array(fftSize), im = new Float64Array(fftSize);
      for (var i = 0; i < fftSize; i++) re[i] = samples[start + i] * win[i];
      fft(re, im);
      var mags = new Float32Array(fftSize / 2);
      for (var k = 0; k < fftSize / 2; k++) mags[k] = Math.sqrt(re[k] * re[k] + im[k] * im[k]) / (fftSize / 4);
      frames.push(mags);
    }
    return frames;
  }
  var DTMF = { "1": [697, 1209], "2": [697, 1336], "3": [697, 1477], "A": [697, 1633], "4": [770, 1209], "5": [770, 1336], "6": [770, 1477], "B": [770, 1633], "7": [852, 1209], "8": [852, 1336], "9": [852, 1477], "C": [852, 1633], "*": [941, 1209], "0": [941, 1336], "#": [941, 1477], "D": [941, 1633] };
  function dtmfSequence(text, sr, toneMs, gapMs) {
    var tone = Math.round(sr * toneMs / 1000), gap = Math.round(sr * gapMs / 1000);
    var chars = String(text).toUpperCase().split("").filter(function (c) { return DTMF[c]; });
    var out = new Float32Array(chars.length * (tone + gap));
    chars.forEach(function (c, ci) {
      var f = DTMF[c], off = ci * (tone + gap);
      for (var i = 0; i < tone; i++) {
        var env = Math.min(1, Math.min(i, tone - i) / (sr * 0.005));
        out[off + i] = env * 0.4 * (Math.sin(2 * Math.PI * f[0] * i / sr) + Math.sin(2 * Math.PI * f[1] * i / sr)) / 2;
      }
    });
    return out;
  }
  function sweepSamples(sr, durSec, f0, f1, type) {
    var n = Math.round(sr * durSec), out = new Float32Array(n), phase = 0;
    for (var i = 0; i < n; i++) {
      var t = i / n, f;
      if (type === "log") f = f0 * Math.pow(f1 / f0, t);
      else f = f0 + (f1 - f0) * t;
      phase += 2 * Math.PI * f / sr;
      out[i] = 0.7 * Math.sin(phase);
    }
    return out;
  }
  function pinkNoise(n, seed) {
    var rnd = mulberry32(seed || 1), out = new Float32Array(n);
    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (var i = 0; i < n; i++) {
      var w = rnd() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    return out;
  }
  function brownNoise(n, seed) {
    var rnd = mulberry32(seed || 1), out = new Float32Array(n), last = 0;
    for (var i = 0; i < n; i++) {
      var w = rnd() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      out[i] = last * 3.5;
    }
    return out;
  }
  function binaural(sr, durSec, base, beat) {
    var n = Math.round(sr * durSec), L = new Float32Array(n), R = new Float32Array(n);
    var fl = base - beat / 2, fr = base + beat / 2;
    for (var i = 0; i < n; i++) {
      var env = Math.min(1, Math.min(i, n - i) / (sr * 0.5));
      L[i] = env * 0.5 * Math.sin(2 * Math.PI * fl * i / sr);
      R[i] = env * 0.5 * Math.sin(2 * Math.PI * fr * i / sr);
    }
    return [L, R];
  }

  /* ── UI scaffold for file→WAV tools ─────────────────────────── */
  function processorTool(root, cfg) {
    var wrap = TK.el('<div><div class="dz"></div><div class="ctrls"></div><div class="btn-row act" hidden>' +
      '<button type="button" class="btn primary go">' + TK.esc(cfg.action || "Process & download WAV") + '</button><span class="note stat"></span></div>' +
      '<audio class="prev" controls hidden style="width:100%"></audio><div class="tool-out"></div></div>');
    root.appendChild(wrap);
    if (cfg.controls) wrap.querySelector(".ctrls").innerHTML = cfg.controls;
    var state = { buffer: null, name: "audio" };
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: cfg.accept || "audio/*", multiple: !!cfg.multiple, label: cfg.label || "Drop an audio file", onFiles: function (fs) {
      var stat = wrap.querySelector(".stat");
      var jobs = cfg.multiple ? fs : [fs[0]];
      Promise.all(jobs.map(decodeFile)).then(function (buffers) {
        state.buffers = buffers; state.buffer = buffers[0];
        state.name = (fs[0].name || "audio").replace(/\.[^.]+$/, "");
        wrap.querySelector(".act").hidden = false;
        var prev = wrap.querySelector(".prev");
        prev.src = URL.createObjectURL(fs[0]); prev.hidden = !!cfg.multiple;
        stat.textContent = buffers.length + " file(s) decoded — " + buffers[0].duration.toFixed(2) + "s, " + buffers[0].sampleRate + " Hz, " + buffers[0].numberOfChannels + " ch.";
        if (cfg.onLoad) cfg.onLoad(wrap, state);
      }).catch(function (e) { stat.textContent = "⚠ Could not decode that file (" + e.message + ")."; wrap.querySelector(".act").hidden = false; });
    } }));
    wrap.querySelector(".go").addEventListener("click", function () {
      if (!state.buffer) { TK.toast("Choose an audio file first"); return; }
      try {
        var result = cfg.process(wrap, state);
        if (cfg.noWav) { wrap.querySelector(".stat").textContent = "✓ Done."; return; }
        var buf = result.channels ? makeBuffer(result.channels, result.sampleRate || state.buffer.sampleRate) : result;
        TK.download(wavBlob(buf), (result.name || state.name + (cfg.suffix || "-edited")) + ".wav");
        wrap.querySelector(".stat").textContent = "✓ Exported " + buf.duration.toFixed(2) + "s WAV.";
      } catch (e) { TK.toast("⚠ " + e.message); }
    });
    return wrap;
  }
  function numVal(wrap, sel) { return parseFloat(wrap.querySelector(sel).value); }

  /* ── tools ──────────────────────────────────────────────────── */
  TK.register("audio-inspector", function (root) {
    var wrap = TK.el('<div><div class="dz"></div><div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "audio/*", label: "Drop an audio file to inspect", onFiles: function (fs) {
      var f = fs[0];
      decodeFile(f).then(function (buf) {
        var chs = channelsOf(buf), rows = "";
        var stats = chs.map(function (c) {
          var silent = silenceRanges(c, buf.sampleRate, -50, 0.5);
          var totalSilent = buf.length - silent.reduce(function (a, r) { return a + (r.end - r.start); }, 0);
          return { peak: peakOf(c), rms: rmsOf(c), silentSec: totalSilent / buf.sampleRate };
        });
        stats.forEach(function (s, i) {
          rows += "<tr><td>Channel " + (i + 1) + "</td><td>" + s.peak.toFixed(4) + " (" + (20 * Math.log10(s.peak || 1e-9)).toFixed(1) + " dBFS)</td><td>" +
            s.rms.toFixed(4) + "</td><td>" + s.silentSec.toFixed(2) + "s below −50 dB</td></tr>";
        });
        out.innerHTML = "<p><strong>" + TK.esc(f.name) + "</strong> · " + TK.fmtBytes(f.size) + " · type " + TK.esc(f.type || "unknown") + "</p>" +
          '<table class="tbl"><tbody>' +
          "<tr><td>Duration</td><td>" + buf.duration.toFixed(3) + " s</td></tr>" +
          "<tr><td>Sample rate</td><td>" + buf.sampleRate + " Hz</td></tr>" +
          "<tr><td>Channels</td><td>" + buf.numberOfChannels + "</td></tr>" +
          "<tr><td>Frames</td><td>" + buf.length.toLocaleString() + "</td></tr></tbody></table>" +
          '<table class="tbl"><thead><tr><th>Channel</th><th>Peak</th><th>RMS</th><th>Near-silence</th></tr></thead><tbody>' + rows + "</tbody></table>";
      }).catch(function (e) { out.innerHTML = '<p class="err">⚠ Could not decode that file (' + TK.esc(e.message) + ").</p>"; });
    } }));
  }, { peak: peakOf, rms: rmsOf, silenceRanges: silenceRanges });

  TK.register("waveform-viewer", function (root) {
    var wrap = TK.el('<div><div class="dz"></div><div class="ctrls"></div><div class="stage"></div>' +
      '<audio class="prev" controls hidden style="width:100%"></audio>' +
      '<div class="btn-row"><button type="button" class="btn ghost png" hidden>Download waveform PNG</button><span class="note stat"></span></div></div>');
    root.appendChild(wrap);
    var canvas = null, buffer = null;
    wrap.querySelector(".ctrls").innerHTML = '<label class="fld inline"><span>Zoom</span><input type="range" class="zoom" min="1" max="40" value="1" step="1"></label>';
    function draw() {
      if (!buffer) return;
      var zoom = +wrap.querySelector(".zoom").value;
      var ch = buffer.getChannelData(0);
      canvas = document.createElement("canvas");
      canvas.width = Math.min(4000, 1000 * zoom); canvas.height = 220; canvas.style.width = "100%";
      var c = canvas.getContext("2d");
      if (c && c.fillRect) {
        c.fillStyle = "#14122B"; c.fillRect(0, 0, canvas.width, canvas.height);
        c.fillStyle = "#FF5C38";
        var spp = ch.length / canvas.width;
        for (var x = 0; x < canvas.width; x++) {
          var s = Math.floor(x * spp), e = Math.min(ch.length, Math.floor((x + 1) * spp)), mn = 1, mx = -1;
          for (var i = s; i < e; i++) { if (ch[i] < mn) mn = ch[i]; if (ch[i] > mx) mx = ch[i]; }
          var y1 = (1 - mx) * 110, y2 = (1 - mn) * 110;
          c.fillRect(x, y1, 1, Math.max(1, y2 - y1));
        }
      }
      var stage = wrap.querySelector(".stage"); stage.innerHTML = ""; stage.appendChild(canvas);
      wrap.querySelector(".png").hidden = false;
    }
    wrap.querySelector(".zoom").addEventListener("input", draw);
    canvas && 0;
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "audio/*", label: "Drop an audio file to draw its waveform", onFiles: function (fs) {
      decodeFile(fs[0]).then(function (buf) {
        buffer = buf; draw();
        var prev = wrap.querySelector(".prev");
        prev.src = URL.createObjectURL(fs[0]); prev.hidden = false;
        wrap.querySelector(".stat").textContent = buf.duration.toFixed(2) + "s · click the waveform to play from that point.";
        canvas.addEventListener("click", function (ev) {
          var r = canvas.getBoundingClientRect();
          prev.currentTime = ((ev.clientX - r.left) / r.width) * buf.duration;
          prev.play();
        });
      });
    } }));
    wrap.querySelector(".png").addEventListener("click", function () {
      if (canvas) TK.canvasToBlob(canvas, "image/png").then(function (b) { TK.download(b, "waveform.png"); });
    });
  }, { peaks: function (samples, buckets) {
    var out = [], spp = samples.length / buckets;
    for (var x = 0; x < buckets; x++) {
      var s = Math.floor(x * spp), e = Math.min(samples.length, Math.floor((x + 1) * spp)), mn = 1, mx = -1;
      for (var i = s; i < e; i++) { if (samples[i] < mn) mn = samples[i]; if (samples[i] > mx) mx = samples[i]; }
      out.push({ min: mn === 1 ? 0 : mn, max: mx === -1 ? 0 : mx });
    }
    return out;
  } });

  TK.register("audio-spectrogram", function (root) {
    processorTool(root, { label: "Drop an audio file to compute its spectrogram", action: "Compute spectrogram & download PNG", noWav: true,
      process: function (wrap, state) {
        var ch = state.buffer.getChannelData(0);
        var frames = spectrogram(ch, 2048, 1024);
        var c = document.createElement("canvas");
        c.width = Math.min(1600, frames.length); c.height = 512;
        var g = c.getContext("2d");
        if (g && g.createImageData) {
          var img = g.createImageData(c.width, c.height);
          for (var x = 0; x < c.width; x++) {
            var fr = frames[Math.floor(x / c.width * frames.length)] || frames[frames.length - 1];
            for (var y = 0; y < c.height; y++) {
              var bin = Math.floor(Math.pow(1 - y / c.height, 1.6) * fr.length);
              var mag = Math.min(1, fr[bin] || 0);
              var idx = (y * c.width + x) * 4;
              img.data[idx] = Math.round(255 * Math.pow(mag, 0.6));
              img.data[idx + 1] = Math.round(180 * Math.pow(mag, 1.4));
              img.data[idx + 2] = Math.round(255 * Math.pow(mag, 2.2));
              img.data[idx + 3] = 255;
            }
          }
          g.putImageData(img, 0, 0);
        }
        var stage = wrap.querySelector(".tool-out");
        stage.innerHTML = "<p class='note'>Spectrogram: x = time, y = frequency (log-ish scale), brightness = energy. " + frames.length + " STFT frames, 2048-point FFT.</p>";
        stage.appendChild(c);
        TK.canvasToBlob(c, "image/png").then(function (b) { TK.download(b, state.name + "-spectrogram.png"); });
        return state.buffer;
      } });
  }, { fft: fft, spectrogram: spectrogram });

  TK.register("change-audio-volume", function (root) {
    processorTool(root, { suffix: "-volume", controls: '<div class="btn-row"><label class="fld inline"><span>Change</span><input type="number" class="db" value="6" step="0.5"></label><label class="fld inline"><span>Unit</span><select class="unit"><option value="db">decibels (dB)</option><option value="pct">percent of current</option></select></label></div>',
      process: function (wrap, state) {
        var v = numVal(wrap, ".db"), gain = wrap.querySelector(".unit").value === "db" ? dbToGain(v) : v / 100;
        return { channels: channelsOf(state.buffer).map(function (c) { return applyGain(c, gain); }) };
      } });
  }, { applyGain: applyGain, dbToGain: dbToGain });

  TK.register("audio-fade-in-out", function (root) {
    processorTool(root, { suffix: "-faded", controls: '<div class="btn-row"><label class="fld inline"><span>Fade in (s)</span><input type="number" class="fin" value="1" min="0" step="0.1"></label><label class="fld inline"><span>Fade out (s)</span><input type="number" class="fout" value="2" min="0" step="0.1"></label><label class="fld inline"><span>Curve</span><select class="curve"><option value="linear">Linear</option><option value="equalPower">Equal power</option><option value="exponential">Exponential</option></select></label></div>',
      process: function (wrap, state) {
        var curve = wrap.querySelector(".curve").value;
        return { channels: channelsOf(state.buffer).map(function (c) { return fadeSamples(c, state.buffer.sampleRate, numVal(wrap, ".fin"), numVal(wrap, ".fout"), curve); }) };
      } });
  }, { fade: fadeSamples });

  TK.register("reverse-audio", function (root) {
    processorTool(root, { suffix: "-reversed", process: function (wrap, state) {
      return { channels: channelsOf(state.buffer).map(function (c) { return Float32Array.from(c).reverse(); }) };
    } });
  }, null);

  TK.register("normalize-audio", function (root) {
    processorTool(root, { suffix: "-normalized", controls: '<div class="btn-row"><label class="fld inline"><span>Mode</span><select class="mode"><option value="peak">Peak normalize</option><option value="rms">RMS (loudness) normalize</option></select></label><label class="fld inline"><span>Target (dBFS)</span><input type="number" class="target" value="-1" max="0" step="0.5"></label></div>',
      process: function (wrap, state) {
        return { channels: normalize(channelsOf(state.buffer), wrap.querySelector(".mode").value, numVal(wrap, ".target")) };
      } });
  }, { normalize: normalize });

  TK.register("remove-silence", function (root) {
    processorTool(root, { suffix: "-tightened", controls: '<div class="btn-row"><label class="fld inline"><span>Silence threshold (dB)</span><input type="number" class="thr" value="-40" max="0" step="1"></label><label class="fld inline"><span>Keep sounds longer than (s)</span><input type="number" class="min" value="0.15" min="0" step="0.05"></label><label class="fld inline"><span>Padding (s)</span><input type="number" class="pad" value="0.08" min="0" step="0.01"></label></div>',
      process: function (wrap, state) {
        var chs = removeSilenceFrom(channelsOf(state.buffer), state.buffer.sampleRate, numVal(wrap, ".thr"), numVal(wrap, ".min"), numVal(wrap, ".pad"));
        if (!chs[0].length) throw new Error("Everything was below the threshold — raise it (e.g. −30 dB) or lower the minimum length.");
        return { channels: chs };
      } });
  }, { ranges: silenceRanges, remove: removeSilenceFrom });

  TK.register("stereo-mono-converter", function (root) {
    processorTool(root, { suffix: "-channels", controls: '<div class="btn-row"><label class="fld inline"><span>Convert to</span><select class="mode"><option value="mono">Mono (mix L+R)</option><option value="stereo">Stereo (duplicate mono)</option><option value="swap">Stereo, channels swapped</option><option value="left">Left channel only → mono</option><option value="right">Right channel only → mono</option></select></label></div>',
      process: function (wrap, state) {
        var mode = wrap.querySelector(".mode").value, chs = channelsOf(state.buffer);
        var L = chs[0], R = chs[1] || chs[0];
        if (mode === "mono") { var m = new Float32Array(L.length); for (var i = 0; i < L.length; i++) m[i] = (L[i] + R[i]) / 2; return { channels: [m] }; }
        if (mode === "stereo") return { channels: [L, L] };
        if (mode === "swap") return { channels: [R, L] };
        if (mode === "left") return { channels: [L] };
        return { channels: [R] };
      } });
  }, { downmix: function (L, R) { var m = new Float32Array(L.length); for (var i = 0; i < L.length; i++) m[i] = (L[i] + R[i]) / 2; return m; } });

  TK.register("audio-to-wav", function (root) {
    processorTool(root, { suffix: "", action: "Convert & download WAV", process: function (wrap, state) { return state.buffer; } });
  }, null);

  TK.register("audio-joiner", function (root) {
    processorTool(root, { multiple: true, label: "Drop several audio files to join, in order", suffix: "-joined",
      controls: '<div class="btn-row"><label class="fld inline"><span>Crossfade (seconds, 0 = hard join)</span><input type="number" class="xf" value="0" min="0" step="0.25"></label></div>',
      process: function (wrap, state) {
        var buffers = state.buffers, sr = Math.min.apply(null, buffers.map(function (b) { return b.sampleRate; }));
        var xf = Math.round(numVal(wrap, ".xf") * sr);
        var nch = Math.max.apply(null, buffers.map(function (b) { return b.numberOfChannels; }));
        var parts = buffers.map(function (b) {
          var chs = channelsOf(b);
          while (chs.length < nch) chs.push(chs[0]);
          return chs;
        });
        var out = null;
        parts.forEach(function (chs) {
          if (!out) { out = chs.map(function (c) { return Float32Array.from(c); }); return; }
          for (var c = 0; c < nch; c++) {
            var overlap = Math.min(xf, out[c].length, chs[c].length);
            var merged = new Float32Array(out[c].length + chs[c].length - overlap);
            merged.set(out[c], 0);
            for (var i = 0; i < overlap; i++) {
              var t = (i + 1) / (overlap + 1);
              merged[out[c].length - overlap + i] = out[c][out[c].length - overlap + i] * (1 - t) + chs[c][i] * t;
            }
            merged.set(chs[c].subarray(overlap), out[c].length);
            out[c] = merged;
          }
        });
        return { channels: out, sampleRate: sr };
      } });
  }, null);

  TK.register("change-audio-speed", function (root) {
    processorTool(root, { suffix: "-speed", controls: '<div class="btn-row"><label class="fld inline"><span>Speed</span><select class="factor"><option value="0.5">0.5× (half speed)</option><option value="0.75">0.75×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2× (double speed)</option></select></label></div><p class="note">Resampling changes pitch along with speed — the classic tape effect. For pitch-preserving tempo, use Change Tempo (Keep Pitch).</p>',
      process: function (wrap, state) {
        var f = parseFloat(wrap.querySelector(".factor").value);
        return { channels: channelsOf(state.buffer).map(function (c) { return resampleSpeed(c, f); }) };
      } });
  }, { resample: resampleSpeed });

  /* ── generators ─────────────────────────────────────────────── */
  function generatorTool(root, cfg) {
    var wrap = TK.el('<div><div class="ctrls">' + cfg.controls + '</div><div class="btn-row">' +
      '<button type="button" class="btn primary play">Play</button><button type="button" class="btn ghost dl">Download WAV</button><span class="note stat"></span></div></div>');
    root.appendChild(wrap);
    var current = null;
    function build() { current = cfg.build(wrap); return current; }
    wrap.addEventListener("input", function () { current = null; });
    wrap.querySelector(".play").addEventListener("click", function () {
      var data = build();
      var buf = makeBuffer(data.channels, data.sampleRate || 44100);
      var src = ctx().createBufferSource(); src.buffer = buf; src.connect(ctx().destination); src.start();
      wrap.querySelector(".stat").textContent = "Playing " + buf.duration.toFixed(1) + "s…";
    });
    wrap.querySelector(".dl").addEventListener("click", function () {
      var data = build();
      var buf = makeBuffer(data.channels, data.sampleRate || 44100);
      TK.download(wavBlob(buf), cfg.filename + ".wav");
    });
    return wrap;
  }
  function numIn(wrap, sel) { return parseFloat(wrap.querySelector(sel).value); }

  TK.register("frequency-sweep-generator", function (root) {
    generatorTool(root, { filename: "frequency-sweep", controls: '<div class="btn-row"><label class="fld inline"><span>From (Hz)</span><input type="number" class="f0" value="20" min="1"></label><label class="fld inline"><span>To (Hz)</span><input type="number" class="f1" value="20000" min="1"></label><label class="fld inline"><span>Duration (s)</span><input type="number" class="dur" value="10" min="1" max="60"></label><label class="fld inline"><span>Sweep</span><select class="type"><option value="log">Logarithmic</option><option value="linear">Linear</option></select></label></div>',
      build: function (wrap) { return { channels: [sweepSamples(44100, numIn(wrap, ".dur"), numIn(wrap, ".f0"), numIn(wrap, ".f1"), wrap.querySelector(".type").value)], sampleRate: 44100 }; } });
  }, { sweep: sweepSamples });

  TK.register("binaural-beats-generator", function (root) {
    generatorTool(root, { filename: "binaural-beats", controls: '<div class="btn-row"><label class="fld inline"><span>Base tone (Hz)</span><input type="number" class="base" value="200" min="40" max="1000"></label><label class="fld inline"><span>Beat (Hz)</span><input type="number" class="beat" value="10" min="0.5" max="40" step="0.5"></label><label class="fld inline"><span>Duration (s)</span><input type="number" class="dur" value="30" min="1" max="300"></label></div><p class="note">Listen with headphones: left and right tones differ by the beat frequency.</p>',
      build: function (wrap) { return { channels: binaural(44100, numIn(wrap, ".dur"), numIn(wrap, ".base"), numIn(wrap, ".beat")), sampleRate: 44100 }; } });
  }, { binaural: binaural });

  TK.register("dtmf-generator", function (root) {
    generatorTool(root, { filename: "dtmf", controls: '<label class="fld"><span>Digits / keys</span><input class="digits" value="080-411-2222" placeholder="0-9 * # A-D"></label><div class="btn-row"><label class="fld inline"><span>Tone (ms)</span><input type="number" class="tone" value="120" min="40"></label><label class="fld inline"><span>Gap (ms)</span><input type="number" class="gap" value="80" min="0"></label></div>',
      build: function (wrap) { return { channels: [dtmfSequence(wrap.querySelector(".digits").value, 44100, numIn(wrap, ".tone"), numIn(wrap, ".gap"))], sampleRate: 44100 }; } });
  }, { dtmf: dtmfSequence, freqs: DTMF });

  TK.register("pink-noise-generator", function (root) {
    generatorTool(root, { filename: "pink-noise", controls: '<div class="btn-row"><label class="fld inline"><span>Duration (s)</span><input type="number" class="dur" value="10" min="1" max="120"></label><label class="fld inline"><span>Seed</span><input type="number" class="seed" value="7" min="1"></label></div>',
      build: function (wrap) { var s = pinkNoise(Math.round(44100 * numIn(wrap, ".dur")), numIn(wrap, ".seed")); return { channels: [s, s], sampleRate: 44100 }; } });
  }, { pink: pinkNoise });

  TK.register("brown-noise-generator", function (root) {
    generatorTool(root, { filename: "brown-noise", controls: '<div class="btn-row"><label class="fld inline"><span>Duration (s)</span><input type="number" class="dur" value="10" min="1" max="120"></label><label class="fld inline"><span>Seed</span><input type="number" class="seed" value="7" min="1"></label></div>',
      build: function (wrap) { var s = brownNoise(Math.round(44100 * numIn(wrap, ".dur")), numIn(wrap, ".seed")); return { channels: [s, s], sampleRate: 44100 }; } });
  }, { brown: brownNoise });

  TK.register("extract-audio-from-video", function (root) {
    var wrap = TK.el('<div><div class="dz"></div><video class="vid" controls muted style="width:100%" hidden></video>' +
      '<div class="btn-row"><button type="button" class="btn primary go" hidden>Extract audio (plays through once)</button><span class="note stat"></span></div><div class="tool-out"></div></div>');
    root.appendChild(wrap);
    var file = null;
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "video/*", label: "Drop a video file to extract its audio", onFiles: function (fs) {
      file = fs[0];
      var vid = wrap.querySelector(".vid");
      vid.src = URL.createObjectURL(file); vid.hidden = false;
      wrap.querySelector(".go").hidden = false;
      wrap.querySelector(".stat").textContent = "Ready. Extraction records the audio track in real time while the video plays (muted).";
    } }));
    wrap.querySelector(".go").addEventListener("click", function () {
      if (!file) return;
      var vid = wrap.querySelector(".vid"), stat = wrap.querySelector(".stat");
      try {
        var ac = ctx();
        var src = ac.createMediaElementSource(vid);
        var dest = ac.createMediaStreamDestination();
        src.connect(dest);
        var mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "audio/webm";
        var rec = new MediaRecorder(dest.stream, { mimeType: mime }), chunks = [];
        rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          var blob = new Blob(chunks, { type: mime });
          TK.download(blob, file.name.replace(/\.[^.]+$/, "") + "-audio.webm");
          stat.textContent = "✓ Audio extracted (" + TK.fmtBytes(blob.size) + ").";
          try { src.disconnect(); } catch (e) {}
        };
        vid.currentTime = 0;
        vid.onended = function () { if (rec.state !== "inactive") rec.stop(); };
        rec.start(250);
        vid.play();
        stat.textContent = "Extracting… keep this tab open until the video finishes.";
      } catch (e) {
        stat.textContent = "⚠ " + e.message + " — this browser may not allow media-element capture for that file.";
      }
    });
  }, null);
})();
