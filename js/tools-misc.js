// Privacy & security, file, media, social and career tools.
(function () {
  "use strict";

  // ── Passwords ──────────────────────────────────────────────
  var PW = {
    generate: function (len, sets) {
      var chars = "";
      if (sets.lower) chars += "abcdefghijkmnopqrstuvwxyz";
      if (sets.upper) chars += "ABCDEFGHJKLMNPQRSTUVWXYZ";
      if (sets.digits) chars += "23456789";
      if (sets.symbols) chars += "!@#$%^&*()-_=+[]{}<>?";
      if (!chars) throw new Error("Pick at least one character type.");
      var out = "", arr = new Uint32Array(len);
      crypto.getRandomValues(arr);
      for (var i = 0; i < len; i++) out += chars[arr[i] % chars.length];
      return out;
    },
    strength: function (pw) {
      var pool = 0;
      if (/[a-z]/.test(pw)) pool += 26;
      if (/[A-Z]/.test(pw)) pool += 26;
      if (/[0-9]/.test(pw)) pool += 10;
      if (/[^a-zA-Z0-9]/.test(pw)) pool += 33;
      var entropy = pool === 0 ? 0 : Math.round(pw.length * Math.log2(pool));
      var label = entropy < 28 ? "Very weak" : entropy < 36 ? "Weak" : entropy < 60 ? "Fair" : entropy < 90 ? "Strong" : "Excellent";
      // ~10 billion guesses/sec offline attack estimate
      var seconds = Math.pow(2, entropy) / 1e10;
      function human(s) {
        if (s < 60) return "under a minute";
        if (s < 3600) return Math.round(s / 60) + " minutes";
        if (s < 86400) return Math.round(s / 3600) + " hours";
        if (s < 31557600) return Math.round(s / 86400) + " days";
        if (s < 31557600 * 1000) return Math.round(s / 31557600) + " years";
        if (s < 31557600 * 1e6) return Math.round(s / 31557600 / 1000) + " thousand years";
        return "millions of years";
      }
      return { entropy: entropy, label: label, crackTime: human(seconds) };
    }
  };

  TK.register("password-generator", function (root) {
    var wrap = TK.el('<div><div class="calc-fields">' +
      '<label class="fld"><span>Length</span><input type="number" class="len" value="16" min="4" max="128"></label>' +
      '<label class="fld"><span>How many</span><input type="number" class="n" value="3" min="1" max="50"></label></div>' +
      '<div class="btn-row">' +
      '<label class="chk"><input type="checkbox" class="s-lower" checked> a–z</label>' +
      '<label class="chk"><input type="checkbox" class="s-upper" checked> A–Z</label>' +
      '<label class="chk"><input type="checkbox" class="s-digits" checked> 0–9</label>' +
      '<label class="chk"><input type="checkbox" class="s-symbols" checked> Symbols</label></div>' +
      '<div class="btn-row"><button type="button" class="btn primary gen">Generate passwords</button></div>' +
      '<label class="fld"><span>Passwords</span><textarea class="out" rows="5" readonly></textarea></label></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function gen() {
      try {
        var sets = { lower: wrap.querySelector(".s-lower").checked, upper: wrap.querySelector(".s-upper").checked, digits: wrap.querySelector(".s-digits").checked, symbols: wrap.querySelector(".s-symbols").checked };
        var len = Math.max(4, Math.min(128, parseInt(wrap.querySelector(".len").value, 10) || 16));
        var n = Math.max(1, Math.min(50, parseInt(wrap.querySelector(".n").value, 10) || 1)), arr = [];
        for (var i = 0; i < n; i++) arr.push(PW.generate(len, sets));
        out.value = arr.join("\n");
      } catch (e) { TK.toast(e.message); }
    }
    wrap.querySelector(".gen").addEventListener("click", gen);
    gen();
  }, PW.generate);

  TK.register("password-strength", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Password to check (never sent anywhere — check happens in this tab)</span><input type="text" class="pw" autocomplete="off" placeholder="Type a password…"></label><div class="calc-result res"></div></div>');
    root.appendChild(wrap);
    var res = wrap.querySelector(".res");
    wrap.querySelector(".pw").addEventListener("input", function (e) {
      var v = e.target.value;
      if (!v) { res.innerHTML = ""; return; }
      var s = PW.strength(v);
      var checks = [
        ["At least 12 characters", v.length >= 12],
        ["Uppercase and lowercase", /[a-z]/.test(v) && /[A-Z]/.test(v)],
        ["Contains a number", /[0-9]/.test(v)],
        ["Contains a symbol", /[^a-zA-Z0-9]/.test(v)]
      ];
      res.innerHTML = "<p class='big'>Strength: <strong>" + s.label + "</strong> · ≈ " + s.entropy + " bits of entropy</p>" +
        "<p>Estimated time to crack (fast offline attack): <strong>" + s.crackTime + "</strong></p>" +
        checks.map(function (c) { return "<p>" + (c[1] ? "✅" : "⬜") + " " + TK.esc(c[0]) + "</p>"; }).join("");
    });
  }, PW.strength);

  // ── File encryption (AES-256-GCM via Web Crypto) ───────────
  async function deriveKey(password, salt) {
    var base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: 150000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  var CRYPT = {
    encrypt: async function (buf, password) {
      var salt = crypto.getRandomValues(new Uint8Array(16));
      var iv = crypto.getRandomValues(new Uint8Array(12));
      var key = await deriveKey(password, salt);
      var ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, buf);
      var out = new Uint8Array(4 + 16 + 12 + ct.byteLength);
      out.set([84, 75, 76, 49], 0); // "TKL1" magic
      out.set(salt, 4); out.set(iv, 20); out.set(new Uint8Array(ct), 32);
      return out.buffer;
    },
    decrypt: async function (buf, password) {
      var b = new Uint8Array(buf);
      if (!(b[0] === 84 && b[1] === 75 && b[2] === 76)) throw new Error("This doesn't look like a ToolKaro-encrypted file.");
      var key = await deriveKey(password, b.slice(4, 20));
      try {
        return await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(20, 32) }, key, b.slice(32));
      } catch (e) { throw new Error("Decryption failed — wrong password or corrupted file."); }
    }
  };
  TK.register("file-encryption", function (root) {
    var mode = "encrypt", file = null;
    var dz = TK.dropzone({ multiple: false, label: "Drop a file to encrypt (.tkl) or decrypt", onFiles: function (files) {
      file = files[0];
      info.textContent = file.name + " · " + TK.fmtBytes(file.size);
      mode = /\.tkl$/i.test(file.name) ? "decrypt" : "encrypt";
      modeSel.value = mode;
    } });
    root.appendChild(dz);
    var ctl = TK.el('<div><p class="muted info"></p><div class="calc-fields">' +
      '<label class="fld"><span>Action</span><select class="mode"><option value="encrypt">Encrypt</option><option value="decrypt">Decrypt</option></select></label>' +
      '<label class="fld"><span>Password</span><input type="password" class="pw" autocomplete="new-password"></label></div>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Run</button></div><div class="tool-out"></div></div>');
    root.appendChild(ctl);
    var info = ctl.querySelector(".info"), modeSel = ctl.querySelector(".mode"), out = ctl.querySelector(".tool-out");
    ctl.querySelector(".go").addEventListener("click", async function () {
      if (!file) { TK.toast("Choose a file first"); return; }
      var pw = ctl.querySelector(".pw").value;
      if (pw.length < 4) { TK.toast("Use a password of at least 4 characters"); return; }
      try {
        var buf = await file.arrayBuffer();
        if (modeSel.value === "encrypt") {
          var enc = await CRYPT.encrypt(buf, pw);
          TK.download(new Blob([enc]), file.name + ".tkl");
          out.innerHTML = "<p>✓ Encrypted file downloaded. Keep the password safe — it cannot be recovered.</p>";
        } else {
          var dec = await CRYPT.decrypt(buf, pw);
          TK.download(new Blob([dec]), file.name.replace(/\.tkl$/i, "") || "decrypted-file");
          out.innerHTML = "<p>✓ File decrypted and downloaded.</p>";
        }
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    });
  }, CRYPT);

  // ── File tools ──────────────────────────────────────────────
  TK.register("zip-creator", function (root) {
    var files = [];
    var dz = TK.dropzone({ multiple: true, label: "Drop files to bundle into one ZIP", onFiles: function (f) {
      files = files.concat(f); render();
    } });
    root.appendChild(dz);
    var list = TK.el('<div class="file-list"></div>');
    var btn = TK.el('<div class="btn-row"><button type="button" class="btn primary">Create ZIP</button><button type="button" class="btn ghost clear">Clear list</button></div>');
    root.appendChild(list); root.appendChild(btn);
    function render() {
      list.innerHTML = files.map(function (f, i) { return '<div class="file-row"><span>' + (i + 1) + ". " + TK.esc(f.name) + '</span><span class="muted">' + TK.fmtBytes(f.size) + "</span></div>"; }).join("");
    }
    btn.querySelector(".clear").addEventListener("click", function () { files = []; render(); });
    btn.querySelector(".primary").addEventListener("click", async function () {
      if (!files.length) { TK.toast("Add some files first"); return; }
      var zip = new JSZip();
      files.forEach(function (f) { zip.file(f.name, f); });
      TK.download(await zip.generateAsync({ type: "blob" }), "toolkaro-bundle.zip");
      TK.toast("ZIP created");
    });
  }, null);

  TK.register("zip-extractor", function (root) {
    var dz = TK.dropzone({ accept: ".zip", multiple: false, label: "Drop a ZIP file to see inside it", onFiles: async function (files) {
      out.innerHTML = "<p>Reading archive…</p>";
      try {
        var zip = await JSZip.loadAsync(files[0]);
        var names = Object.keys(zip.files).filter(function (n) { return !zip.files[n].dir; });
        if (!names.length) { out.innerHTML = "<p>This ZIP contains no files.</p>"; return; }
        out.innerHTML = "";
        names.forEach(function (n) {
          var row = TK.el('<div class="file-row"><span>' + TK.esc(n) + '</span><button type="button" class="btn ghost">Download</button></div>');
          row.querySelector(".btn").addEventListener("click", async function () {
            var blob = await zip.files[n].async("blob");
            TK.download(blob, n.split("/").pop());
          });
          out.appendChild(row);
        });
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    } });
    root.appendChild(dz);
    var out = TK.el('<div class="tool-out"></div>');
    root.appendChild(out);
  }, null);

  TK.register("file-inspector", function (root) {
    var dz = TK.dropzone({ multiple: false, label: "Drop any file to inspect it", onFiles: async function (files) {
      var f = files[0];
      var buf = await f.arrayBuffer();
      var hash = await TK.sha256(buf);
      var head = Array.prototype.map.call(new Uint8Array(buf.slice(0, 12)), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(" ");
      var rows = [["Name", f.name], ["Size", TK.fmtBytes(f.size) + " (" + f.size + " bytes)"], ["Browser-reported type", f.type || "unknown"], ["Last modified", f.lastModified ? new Date(f.lastModified).toString() : "—"], ["First bytes (hex)", head], ["SHA-256", hash]];
      out.innerHTML = '<div class="stat-grid">' + rows.map(function (r) { return '<div class="stat"><strong>' + TK.esc(r[1]) + "</strong><span>" + TK.esc(r[0]) + "</span></div>"; }).join("") + "</div>";
    } });
    root.appendChild(dz);
    var out = TK.el('<div class="tool-out"></div>');
    root.appendChild(out);
  }, null);

  // ── Media ───────────────────────────────────────────────────
  TK.register("audio-trimmer", function (root) {
    var audioCtx = null, buffer = null;
    var dz = TK.dropzone({ accept: "audio/*", multiple: false, label: "Drop an MP3 or WAV file to trim", onFiles: async function (files) {
      try {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        buffer = await audioCtx.decodeAudioData(await files[0].arrayBuffer());
        ctl.hidden = false;
        info.textContent = files[0].name + " · duration " + buffer.duration.toFixed(2) + "s · " + buffer.numberOfChannels + " channel(s)";
        endIn.value = buffer.duration.toFixed(2);
      } catch (e) { info.textContent = "⚠ Could not decode that audio file in this browser."; }
    } });
    root.appendChild(dz);
    var info = TK.el('<p class="muted"></p>');
    root.appendChild(info);
    var ctl = TK.el('<div hidden><div class="calc-fields"><label class="fld"><span>Start (seconds)</span><input type="number" class="st" value="0" min="0" step="0.1"></label>' +
      '<label class="fld"><span>End (seconds)</span><input type="number" class="en" value="0" min="0" step="0.1"></label></div>' +
      '<div class="btn-row"><button type="button" class="btn ghost play">▶ Preview selection</button><button type="button" class="btn primary save">Download trimmed WAV</button></div></div>');
    root.appendChild(ctl);
    var startIn = ctl.querySelector(".st"), endIn = ctl.querySelector(".en");
    function encodeWav(buf, start, end) {
      var sr = buf.sampleRate, ch = buf.numberOfChannels;
      var from = Math.floor(start * sr), to = Math.min(buf.length, Math.floor(end * sr));
      var len = to - from, chans = [];
      for (var c = 0; c < ch; c++) chans.push(buf.getChannelData(c).subarray(from, to));
      var bytes = 44 + len * ch * 2, ab = new ArrayBuffer(bytes), v = new DataView(ab);
      function ws(off, s) { for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); }
      ws(0, "RIFF"); v.setUint32(4, bytes - 8, true); ws(8, "WAVEfmt "); v.setUint32(16, 16, true);
      v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, sr, true);
      v.setUint32(28, sr * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true);
      ws(36, "data"); v.setUint32(40, len * ch * 2, true);
      var off = 44;
      for (var i = 0; i < len; i++) for (var c2 = 0; c2 < ch; c2++) {
        var s = Math.max(-1, Math.min(1, chans[c2][i]));
        v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7FFF, true); off += 2;
      }
      return new Blob([ab], { type: "audio/wav" });
    }
    ctl.querySelector(".play").addEventListener("click", function () {
      if (!buffer) return;
      var src = audioCtx.createBufferSource();
      src.buffer = buffer; src.connect(audioCtx.destination);
      var st = parseFloat(startIn.value) || 0, en = parseFloat(endIn.value) || buffer.duration;
      src.start(0, st, Math.max(0.1, en - st));
    });
    ctl.querySelector(".save").addEventListener("click", function () {
      if (!buffer) return;
      var st = parseFloat(startIn.value) || 0, en = parseFloat(endIn.value) || buffer.duration;
      if (en <= st) { TK.toast("End must be after start"); return; }
      TK.download(encodeWav(buffer, st, en), "trimmed.wav");
    });
  }, null);

  TK.register("video-frame", function (root) {
    var dz = TK.dropzone({ accept: "video/*", multiple: false, label: "Drop a video — play it, pause anywhere, grab the frame", onFiles: function (files) {
      video.src = URL.createObjectURL(files[0]);
      stage.hidden = false;
    } });
    root.appendChild(dz);
    var stage = TK.el('<div hidden><video class="video-el" controls playsinline></video><div class="btn-row"><button type="button" class="btn primary grab">📸 Grab current frame as PNG</button></div><div class="tool-out"></div></div>');
    root.appendChild(stage);
    var video = stage.querySelector("video"), out = stage.querySelector(".tool-out");
    stage.querySelector(".grab").addEventListener("click", async function () {
      if (!video.videoWidth) { TK.toast("Let the video load first"); return; }
      var c = document.createElement("canvas");
      c.width = video.videoWidth; c.height = video.videoHeight;
      c.getContext("2d").drawImage(video, 0, 0);
      TK.download(await TK.canvasToBlob(c, "image/png"), "frame-" + Math.round(video.currentTime) + "s.png");
      out.innerHTML = "<p>✓ Frame saved (" + c.width + "×" + c.height + ") at " + video.currentTime.toFixed(1) + "s.</p>";
    });
  }, null);

  // ── Social ──────────────────────────────────────────────────
  var PLATFORMS = [["X (Twitter)", 280], ["Instagram caption", 2200], ["Instagram bio", 150], ["LinkedIn post", 3000], ["LinkedIn headline", 220], ["Facebook post", 63206], ["YouTube title", 100], ["YouTube description", 5000], ["Threads post", 500], ["WhatsApp status", 700]];
  TK.register("social-characters", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Your post or caption</span><textarea class="in" rows="6" placeholder="Draft your post here…"></textarea></label><div class="stat-grid out"></div></div>');
    root.appendChild(wrap);
    var input = wrap.querySelector(".in"), out = wrap.querySelector(".out");
    function update() {
      var n = input.value.length;
      out.innerHTML = PLATFORMS.map(function (p) {
        var ok = n <= p[1];
        return '<div class="stat"><strong>' + n + " / " + p[1] + "</strong><span>" + TK.esc(p[0]) + (ok ? "" : " — over by " + (n - p[1])) + "</span></div>";
      }).join("");
    }
    input.addEventListener("input", update); update();
  }, null);

  TK.register("caption-formatter", function (root) {
    TK.textTool(root, {
      placeholder: "Write your caption with blank lines between paragraphs…",
      outLabel: "Formatted caption (copy & paste into Instagram)",
      actions: [{ label: "Format line breaks", run: function (t) {
        // U+3164 HANGUL FILLER keeps blank lines intact on Instagram.
        return { out: t.replace(/\n\s*\n/g, "\n⠀\n"), note: "Blank lines now contain an invisible filler character that Instagram preserves." };
      } }]
    });
  }, null);

  // ── Career: ATS keyword checker ─────────────────────────────
  var ATS = {
    analyze: function (resume, jd) {
      var stop = ("the a an and or of to in for with on at by from as is are was were be been being you your we our they their this that these those will would can could should have has had not but if then than so such into about over under more most other some any all each per etc including include required requirements experience years work working team skills skill ability strong knowledge plus preferred job role responsibilities qualifications").split(" ");
      function freq(text) {
        var map = {};
        (text.toLowerCase().match(/[a-z][a-z0-9+#.\-]{1,30}/g) || []).forEach(function (w) {
          w = w.replace(/[.\-]+$/, "");
          if (w.length > 2 && stop.indexOf(w) < 0) map[w] = (map[w] || 0) + 1;
        });
        return map;
      }
      var jdF = freq(jd), rF = freq(resume);
      var keywords = Object.keys(jdF).sort(function (a, b) { return jdF[b] - jdF[a]; }).slice(0, 40);
      var matched = keywords.filter(function (k) { return rF[k]; });
      var missing = keywords.filter(function (k) { return !rF[k]; });
      return { score: keywords.length ? Math.round(matched.length / keywords.length * 100) : 0, matched: matched, missing: missing };
    }
  };
  TK.register("ats-checker", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Job description</span><textarea class="jd" rows="7" placeholder="Paste the job description here…"></textarea></label>' +
      '<label class="fld"><span>Your resume text</span><textarea class="cv" rows="7" placeholder="Paste your resume text here (or drop a .txt file anywhere on this panel)…"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Check keyword match</button></div><div class="calc-result res"></div></div>');
    root.appendChild(wrap);
    wrap.addEventListener("dragover", function (e) { e.preventDefault(); });
    wrap.addEventListener("drop", async function (e) {
      e.preventDefault();
      var f = e.dataTransfer.files[0];
      if (f) wrap.querySelector(".cv").value = await f.text();
    });
    wrap.querySelector(".go").addEventListener("click", function () {
      var jd = wrap.querySelector(".jd").value, cv = wrap.querySelector(".cv").value;
      var res = wrap.querySelector(".res");
      if (jd.trim().length < 40 || cv.trim().length < 40) { res.innerHTML = '<p class="err">Paste both the job description and your resume text first.</p>'; return; }
      var r = ATS.analyze(cv, jd);
      res.innerHTML = "<p class='big'>Keyword match: <strong>" + r.score + "%</strong></p>" +
        "<p><strong>Found in your resume (" + r.matched.length + "):</strong> " + TK.esc(r.matched.join(", ") || "—") + "</p>" +
        "<p><strong>Missing keywords (" + r.missing.length + "):</strong> " + TK.esc(r.missing.join(", ") || "—") + "</p>" +
        "<p class='muted'>Only add missing keywords where they honestly describe your experience.</p>";
    });
  }, ATS.analyze);
})();
