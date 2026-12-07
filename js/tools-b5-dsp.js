// ToolKaro Batch 5 — the DSP tail: WSOLA time-stretch (tempo without pitch
// change) and a pitch shifter built from resample + WSOLA. Pure functions
// over Float32Array data; the UI decodes/encodes with Web Audio. Original code.
(function () {
  "use strict";

  function hann(n) {
    var w = new Float32Array(n);
    for (var i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1));
    return w;
  }
  // WSOLA: rate > 1 shortens (faster), rate < 1 lengthens (slower), pitch fixed.
  function wsola(input, rate, winSize, synHop) {
    winSize = winSize || 1024; synHop = synHop || 512; // 50% overlap: Hann COLA gain is 1
    var win = hann(winSize), overlap = winSize - synHop;
    var anaHop = synHop * rate; // input consumed per output frame
    var target = Math.max(winSize, Math.round(input.length / rate));
    var out = new Float32Array(target + winSize);
    var i, k;
    for (i = 0; i < winSize && i < input.length; i++) out[i] = input[i] * win[i];
    var y = synHop, x = anaHop, tol = Math.floor(winSize / 2);
    while (y + winSize <= out.length) {
      var xi = Math.round(x);
      if (xi - tol + winSize > input.length && xi > input.length - winSize) break;
      var best = -Infinity, bestOff = 0;
      for (var off = -tol; off <= tol; off++) {
        var s = xi + off;
        if (s < 0 || s + overlap > input.length) continue;
        var corr = 0;
        for (k = 0; k < overlap; k += 4) corr += out[y + k] * input[s + k];
        if (corr > best) { best = corr; bestOff = off; }
      }
      var start = Math.max(0, xi + bestOff);
      for (i = 0; i < winSize; i++) {
        var v = start + i < input.length ? input[start + i] : 0;
        out[y + i] += v * win[i];
      }
      y += synHop; x += anaHop;
      if (x > input.length) break;
    }
    return out.subarray(0, target);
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
  function pitchShift(samples, semitones) {
    var f = Math.pow(2, semitones / 12);
    if (Math.abs(semitones) < 0.01) return Float32Array.from(samples);
    var sped = resampleSpeed(samples, f);          // pitch ×f, duration ÷f
    var back = wsola(sped, 1 / f);                  // duration ×f, pitch kept
    var out = new Float32Array(samples.length);
    out.set(back.subarray(0, Math.min(back.length, samples.length)));
    return out;
  }
  function zeroCrossRate(samples, sr) {
    var crossings = 0;
    for (var i = 1; i < samples.length; i++) if ((samples[i - 1] < 0 && samples[i] >= 0) || (samples[i - 1] > 0 && samples[i] <= 0)) crossings++;
    return crossings / 2 / (samples.length / sr);
  }

  /* ── minimal Web Audio plumbing (local to this module) ─────── */
  var AC = null;
  function ctx() { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); return AC; }
  function wavBlob(channels, sr) {
    var n = channels[0].length, nch = channels.length;
    var bytes = 44 + n * nch * 2, ab = new ArrayBuffer(bytes), v = new DataView(ab);
    function ws(off, s) { for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); }
    ws(0, "RIFF"); v.setUint32(4, bytes - 8, true); ws(8, "WAVEfmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nch, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * nch * 2, true);
    v.setUint16(32, nch * 2, true); v.setUint16(34, 16, true); ws(36, "data");
    v.setUint32(40, n * nch * 2, true);
    var off = 44;
    for (var i = 0; i < n; i++) for (var c = 0; c < nch; c++) {
      var s = Math.max(-1, Math.min(1, channels[c][i]));
      v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7FFF, true); off += 2;
    }
    return new Blob([ab], { type: "audio/wav" });
  }
  function dspTool(root, cfg) {
    var wrap = TK.el('<div><div class="dz"></div><div class="ctrls">' + cfg.controls + '</div>' +
      '<div class="btn-row"><button type="button" class="btn primary go" hidden>' + TK.esc(cfg.action) + '</button><span class="note stat"></span></div></div>');
    root.appendChild(wrap);
    var buffer = null, name = "audio";
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "audio/*", label: cfg.label, onFiles: function (fs) {
      name = (fs[0].name || "audio").replace(/\.[^.]+$/, "");
      fs[0].arrayBuffer().then(function (ab) { return ctx().decodeAudioData(ab.slice(0)); }).then(function (buf) {
        buffer = buf;
        wrap.querySelector(".go").hidden = false;
        wrap.querySelector(".stat").textContent = "Decoded: " + buf.duration.toFixed(2) + "s, " + buf.numberOfChannels + " channel(s). DSP runs locally — longer files take a few seconds.";
      }).catch(function (e) { wrap.querySelector(".stat").textContent = "⚠ Could not decode that file (" + e.message + ")."; });
    } }));
    wrap.querySelector(".go").addEventListener("click", function () {
      if (!buffer) return;
      var stat = wrap.querySelector(".stat");
      stat.textContent = "Processing…";
      setTimeout(function () {
        try {
          var chs = [];
          for (var c = 0; c < buffer.numberOfChannels; c++) chs.push(cfg.process(wrap, buffer.getChannelData(c).slice()));
          TK.download(wavBlob(chs, buffer.sampleRate), name + cfg.suffix + ".wav");
          stat.textContent = "✓ Done — exported " + (chs[0].length / buffer.sampleRate).toFixed(2) + "s WAV.";
        } catch (e) { stat.textContent = "⚠ " + e.message; }
      }, 30);
    });
  }

  TK.register("tempo-changer-keep-pitch", function (root) {
    dspTool(root, {
      label: "Drop an audio file to change its tempo (pitch stays put)",
      action: "Stretch & download WAV", suffix: "-tempo",
      controls: '<div class="btn-row"><label class="fld inline"><span>Tempo</span><select class="rate"><option value="0.5">0.5× — half speed</option><option value="0.75">0.75×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2× — double speed</option></select></label></div><p class="note">A WSOLA (waveform-similarity overlap-add) engine re-times the audio without the chipmunk effect.</p>',
      process: function (wrap, samples) { return wsola(samples, parseFloat(wrap.querySelector(".rate").value)); }
    });
  }, { wsola: wsola, zeroCrossRate: zeroCrossRate });

  TK.register("pitch-shifter", function (root) {
    dspTool(root, {
      label: "Drop an audio file to shift its pitch",
      action: "Shift pitch & download WAV", suffix: "-pitch",
      controls: '<div class="btn-row"><label class="fld inline"><span>Shift (semitones)</span><input type="number" class="semi" value="4" min="-12" max="12" step="1"></label></div><p class="note">Resampling moves the pitch, then WSOLA restores the original duration. ±12 semitones = one octave.</p>',
      process: function (wrap, samples) { return pitchShift(samples, parseFloat(wrap.querySelector(".semi").value)); }
    });
  }, { shift: pitchShift, zeroCrossRate: zeroCrossRate, wsola: wsola });
})();
