// ToolKaro Batch 15 — media converters that close Top-100 gaps:
// Vocal Remover (classic centre-channel karaoke method — NOT AI) and
// Audio -> MP3 (lamejs, vendored in SCRIPTS like the other small engines).
(function () {
  "use strict";

  function makeLogic(main, extra) {
    var fn = function () { return main.apply(null, arguments); };
    Object.keys(extra || {}).forEach(function (k) { fn[k] = extra[k]; });
    return fn;
  }
  function audioCtx() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error("Web Audio is not available in this browser.");
    return new AC();
  }
  function decode(file) {
    var ctx = audioCtx();
    return file.arrayBuffer().then(function (ab) { return ctx.decodeAudioData(ab.slice(0)); });
  }
  // 16-bit PCM WAV from channel Float32Arrays.
  function encodeWav(channels, sampleRate) {
    var nCh = channels.length, n = channels[0].length;
    var bytes = 44 + n * nCh * 2;
    var buf = new ArrayBuffer(bytes), v = new DataView(buf);
    function wstr(off, s) { for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); }
    wstr(0, "RIFF"); v.setUint32(4, bytes - 8, true); wstr(8, "WAVE"); wstr(12, "fmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nCh, true);
    v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * nCh * 2, true);
    v.setUint16(32, nCh * 2, true); v.setUint16(34, 16, true); wstr(36, "data");
    v.setUint32(40, n * nCh * 2, true);
    var off = 44;
    for (var i = 0; i < n; i++) for (var c = 0; c < nCh; c++) {
      var s = Math.max(-1, Math.min(1, channels[c][i] || 0));
      v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7FFF, true); off += 2;
    }
    return new Blob([buf], { type: "audio/wav" });
  }

  // ═══════════ 1. Vocal Remover (centre-channel) ═══════════
  // out = mix of dry signal and the centre-cancelled signal (L-R)/2.
  function removeCenter(left, right, strength) {
    var s = strength == null ? 1 : Math.max(0, Math.min(1, +strength));
    var n = Math.min(left.length, right.length);
    var outL = new Float32Array(n), outR = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var diff = (left[i] - right[i]) / 2;
      outL[i] = left[i] * (1 - s) + diff * s;
      outR[i] = right[i] * (1 - s) + diff * s;
    }
    return { left: outL, right: outR };
  }

  TK.register("vocal-remover", function (root) {
    var wrap = TK.el('<div><div class="dz"></div>' +
      '<div class="btn-row"><label class="fld inline"><span>Removal strength</span><input type="range" class="strength" min="0" max="100" value="100"></label>' +
      '<button type="button" class="btn primary go" disabled>Remove vocals</button><span class="note stat"></span></div>' +
      '<div class="out"></div>' +
      '<p class="note">Output is stereo; at full strength both channels carry the same centre-cancelled signal (dual mono). Needs a <strong>stereo</strong> file — a mono recording has no centre channel to subtract. Results vary by mix: dry, centre-panned lead vocals nearly disappear; reverberant or stereo-spread vocals will still be audible, and centred bass/kick may thin out. AI stem splitters (Moises class) do a cleaner job on a server; this is the classic free karaoke trick, honestly labelled.</p></div>');
    root.appendChild(wrap);
    var stat = wrap.querySelector(".stat"), go = wrap.querySelector(".go"), out = wrap.querySelector(".out");
    var buffer = null, fileName = "song";
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "audio/*", label: "Drop a stereo song (MP3, WAV, OGG…)", onFiles: function (fs) {
      fileName = fs[0].name.replace(/\.[^.]+$/, "");
      stat.textContent = "Decoding…";
      decode(fs[0]).then(function (b) {
        buffer = b;
        if (b.numberOfChannels < 2) { stat.textContent = "⚠ That file is mono — vocal removal needs stereo."; go.disabled = true; return; }
        go.disabled = false;
        stat.textContent = fs[0].name + " ready — " + b.duration.toFixed(1) + "s stereo.";
      }).catch(function (e) { stat.textContent = "⚠ Could not decode that audio file."; });
    } }));
    go.addEventListener("click", function () {
      if (!buffer) return;
      var s = (+wrap.querySelector(".strength").value) / 100;
      var res = removeCenter(buffer.getChannelData(0), buffer.getChannelData(1), s);
      var blob = encodeWav([res.left, res.right], buffer.sampleRate);
      var url = URL.createObjectURL(blob);
      out.innerHTML = '<div class="btn-row"><audio controls src="' + url + '" style="max-width:100%"></audio>' +
        '<button type="button" class="btn primary dl">Download instrumental (.wav)</button></div>';
      out.querySelector(".dl").addEventListener("click", function () { TK.download(blob, fileName + "-instrumental.wav"); });
      stat.textContent = "Done — preview it, then download.";
    });
  }, makeLogic(removeCenter, { removeCenter: removeCenter, encodeWav: encodeWav }));

  // ═══════════ 2. Audio to MP3 ═══════════
  function floatTo16(float32) {
    var out = new Int16Array(float32.length);
    for (var i = 0; i < float32.length; i++) {
      var s = Math.max(-1, Math.min(1, float32[i] || 0));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    return out;
  }
  // input: {left, right (optional), sampleRate}; returns Uint8Array of MP3 bytes.
  function encodeMp3(input, kbps) {
    if (!window.lamejs || !window.lamejs.Mp3Encoder) throw new Error("The MP3 encoder (lamejs) failed to load.");
    var stereo = !!input.right;
    var enc = new window.lamejs.Mp3Encoder(stereo ? 2 : 1, input.sampleRate, kbps || 192);
    var left16 = floatTo16(input.left), right16 = stereo ? floatTo16(input.right) : null;
    var parts = [], i, chunk;
    for (i = 0; i < left16.length; i += 1152) {
      chunk = stereo ? enc.encodeBuffer(left16.subarray(i, i + 1152), right16.subarray(i, i + 1152))
                     : enc.encodeBuffer(left16.subarray(i, i + 1152));
      if (chunk.length) parts.push(new Uint8Array(chunk));
    }
    var end = enc.flush();
    if (end.length) parts.push(new Uint8Array(end));
    var total = parts.reduce(function (a, p) { return a + p.length; }, 0);
    var out = new Uint8Array(total), off = 0;
    parts.forEach(function (p) { out.set(p, off); off += p.length; });
    return out;
  }

  TK.register("audio-to-mp3-converter", function (root) {
    var wrap = TK.el('<div><div class="dz"></div>' +
      '<div class="btn-row"><label class="fld inline"><span>Bitrate</span><select class="kbps"><option>128</option><option selected>192</option><option>256</option><option>320</option></select></label>' +
      '<button type="button" class="btn primary go" disabled>Convert to MP3</button><span class="note stat"></span></div>' +
      '<div class="out"></div>' +
      '<p class="note">Decoding uses your browser\'s built-in audio support, so it accepts whatever your browser can play (WAV, OGG, M4A/AAC on most browsers, WebM). A format the browser itself cannot decode cannot be converted here.</p></div>');
    root.appendChild(wrap);
    var stat = wrap.querySelector(".stat"), go = wrap.querySelector(".go"), out = wrap.querySelector(".out");
    var buffer = null, fileName = "audio";
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "audio/*,.m4a,.ogg,.wav,.webm", label: "Drop an audio file", onFiles: function (fs) {
      fileName = fs[0].name.replace(/\.[^.]+$/, "");
      stat.textContent = "Decoding…";
      decode(fs[0]).then(function (b) {
        buffer = b; go.disabled = false;
        stat.textContent = fs[0].name + " ready — " + b.duration.toFixed(1) + "s, " + b.numberOfChannels + " channel(s).";
      }).catch(function () { stat.textContent = "⚠ This browser could not decode that file."; go.disabled = true; });
    } }));
    go.addEventListener("click", function () {
      if (!buffer) return;
      go.disabled = true; stat.textContent = "Encoding MP3…";
      setTimeout(function () {
        try {
          var bytes = encodeMp3({
            left: buffer.getChannelData(0),
            right: buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null,
            sampleRate: buffer.sampleRate
          }, +wrap.querySelector(".kbps").value);
          var blob = new Blob([bytes], { type: "audio/mpeg" });
          var url = URL.createObjectURL(blob);
          out.innerHTML = '<div class="btn-row"><audio controls src="' + url + '"></audio>' +
            '<button type="button" class="btn primary dl">Download .mp3 (' + TK.fmtBytes(blob.size) + ")</button></div>";
          out.querySelector(".dl").addEventListener("click", function () { TK.download(blob, fileName + ".mp3"); });
          stat.textContent = "Done.";
        } catch (e) { stat.textContent = "⚠ " + e.message; }
        go.disabled = false;
      }, 30);
    });
  }, makeLogic(encodeMp3, { encodeMp3: encodeMp3, floatTo16: floatTo16 }));
})();
