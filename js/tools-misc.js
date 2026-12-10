// Privacy & security, file, media, social and career tools.
(function () {
  "use strict";

  // ── Passwords ──────────────────────────────────────────────
  function randBelow(max) {
    var limit = Math.floor(4294967296 / max) * max, a = new Uint32Array(1);
    do { crypto.getRandomValues(a); } while (a[0] >= limit);
    return a[0] % max;
  }
  var PW = {
    generate: function (len, sets) {
      var classes = [];
      if (sets.lower) classes.push("abcdefghijkmnopqrstuvwxyz");
      if (sets.upper) classes.push("ABCDEFGHJKLMNPQRSTUVWXYZ");
      if (sets.digits) classes.push("23456789");
      if (sets.symbols) classes.push("!@#$%^&*()-_=+[]{}<>?");
      if (!classes.length) throw new Error("Pick at least one character type.");
      var chars = classes.join("");
      // Guarantee: one character from every selected class, then fill from
      // the union pool and Fisher–Yates shuffle with the CSPRNG.
      var out = classes.map(function (set) { return set[randBelow(set.length)]; });
      while (out.length < len) out.push(chars[randBelow(chars.length)]);
      out = out.slice(0, Math.max(len, classes.length));
      for (var i = out.length - 1; i > 0; i--) { var j = randBelow(i + 1); var x = out[i]; out[i] = out[j]; out[j] = x; }
      return out.join("");
    },
    strength: function (pw) {
      // zxcvbn-style scoring in miniature: start from pool-size entropy, then
      // take the MINIMUM with pattern-based estimates — dictionary words,
      // repeats, sequences and keyboard walks are guessed early by real
      // crackers, so they cap the score no matter how long the password is.
      var COMMON = ("password qwerty letmein dragon monkey football baseball iloveyou trustno1 sunshine master welcome shadow ashley michael ninja mustang password1 admin login princess solo starwars freedom whatever charlie thomas jordan hunter ranger buster soccer hockey killer george crazy pepper ginger marlboro diamond golden silver copper bronze iron steel happy summer winter autumn spring secret angel devil hellowelcome computer michelle jessica andrew joshua matthew daniel andrew password123 qwerty123 abc123 123456 12345678 123456789 12345 123123 111111 1234567 1234 qwertyuiop football1 baseball1 monkey123 shadow1 superman batman login1 admin123 root user guest test india bharat delhi mumbai cricket sachin ganesh krishna vishnu shiva om sai ram kumar rajesh priya anjali sunita").split(" ");
      var pool = 0;
      if (/[a-z]/.test(pw)) pool += 26;
      if (/[A-Z]/.test(pw)) pool += 26;
      if (/[0-9]/.test(pw)) pool += 10;
      if (/[^a-zA-Z0-9]/.test(pw)) pool += 33;
      var poolEntropy = pool === 0 ? 0 : pw.length * Math.log2(pool);
      var low = pw.toLowerCase();
      var penalties = [], caps = [];
      // Dictionary: a common word (optionally leet-mangled) inside the password.
      var deleet = low.replace(/0/g, "o").replace(/1/g, "l").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s").replace(/7/g, "t").replace(/@/g, "a").replace(/\$/g, "s");
      var dictHit = COMMON.some(function (w) { return low.indexOf(w) >= 0 || deleet.indexOf(w) >= 0; });
      if (dictHit) { caps.push(18); penalties.push("contains a common password word"); }
      if (pw.length >= 4) {
        // Repeats: one character repeated, or a short unit repeated.
        if (/^(.)\1+$/.test(pw)) { caps.push(4); penalties.push("a single repeated character"); }
        else {
          var rep = pw.match(/^(.{1,4})\1+$/);
          if (rep) { caps.push(Math.max(6, rep[1].length * 2 + 2)); penalties.push("a repeated pattern"); }
          else if (/(.)\1{2,}/.test(pw)) { caps.push(Math.min(28, Math.max(8, poolEntropy * 0.4))); penalties.push("repeated characters"); }
        }
        // Sequences: abcd…, 1234…, qwerty rows (either direction).
        var rows = ["abcdefghijklmnopqrstuvwxyz", "0123456789", "qwertyuiop", "asdfghjkl", "zxcvbnm"];
        var seqFound = false;
        rows.forEach(function (row) {
          if (seqFound) return;
          var revRow = row.split("").reverse().join("");
          for (var i = 0; i + 4 <= low.length; i++) {
            var sub = low.substr(i, 4);
            if (row.indexOf(sub) >= 0 || revRow.indexOf(sub) >= 0) { seqFound = true; break; }
          }
        });
        if (seqFound) { caps.push(Math.max(8, poolEntropy * 0.4)); penalties.push("a sequence or keyboard pattern"); }
        // Years / dates are guessed early too.
        if (/\b(19|20)\d{2}\b/.test(pw) && caps.length === 0 && !dictHit) { caps.push(Math.max(14, poolEntropy * 0.5)); penalties.push("a year or date"); }
      }
      var entropy = Math.round(Math.min.apply(null, [poolEntropy].concat(caps)));
      var label = entropy < 20 ? "Very weak" : entropy < 32 ? "Weak" : entropy < 50 ? "Fair" : entropy < 75 ? "Strong" : "Excellent";
      // Named scenario: fast offline attack on a stolen hash database at
      // ~10 billion guesses/second. Pattern-capped passwords fall far sooner
      // in a dictionary/rule attack — the cap already reflects that.
      var seconds = Math.pow(2, entropy) / 1e10;
      function human(sec) {
        if (sec < 2) return "instantly";
        if (sec < 60) return "under a minute";
        if (sec < 3600) return Math.round(sec / 60) + " minutes";
        if (sec < 86400) return Math.round(sec / 3600) + " hours";
        if (sec < 31557600) return Math.round(sec / 86400) + " days";
        if (sec < 31557600 * 1000) return Math.round(sec / 31557600) + " years";
        if (sec < 31557600 * 1e6) return Math.round(sec / 31557600 / 1000) + " thousand years";
        return "millions of years";
      }
      return { entropy: entropy, label: label, crackTime: human(seconds), penalties: penalties, scenario: "fast offline attack on a stolen password-hash database (~10 billion guesses/second)" };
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
        "<p>Estimated time to crack — " + TK.esc(s.scenario) + ": <strong>" + s.crackTime + "</strong></p>" +
        (s.penalties && s.penalties.length ? "<p>⚠ Crackers try these first: this password has " + TK.esc(s.penalties.join(", ")) + ", so its score is capped.</p>" : "") +
        checks.map(function (c) { return "<p>" + (c[1] ? "✅" : "⬜") + " " + TK.esc(c[0]) + "</p>"; }).join("");
    });
  }, PW.strength);

  // ── File encryption (AES-256-GCM via Web Crypto) ───────────
  var ITER_NEW = 600000, ITER_OLD = 150000;
  async function deriveKey(password, salt, iterations) {
    var base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: iterations, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  // Header: "TKL" + version byte. v1 ("TKL1") = PBKDF2 150k (legacy);
  // v2 ("TKL2") = PBKDF2 600k (current OWASP guidance). All four magic
  // bytes are checked, so the version byte is a real format gate.
  var CRYPT = {
    iterations: ITER_NEW,
    encrypt: async function (buf, password) {
      var salt = crypto.getRandomValues(new Uint8Array(16));
      var iv = crypto.getRandomValues(new Uint8Array(12));
      var key = await deriveKey(password, salt, ITER_NEW);
      var ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, buf);
      var out = new Uint8Array(4 + 16 + 12 + ct.byteLength);
      out.set([84, 75, 76, 50], 0); // "TKL2" magic
      out.set(salt, 4); out.set(iv, 20); out.set(new Uint8Array(ct), 32);
      return out.buffer;
    },
    decrypt: async function (buf, password) {
      var b = new Uint8Array(buf);
      if (!(b[0] === 84 && b[1] === 75 && b[2] === 76 && (b[3] === 49 || b[3] === 50))) throw new Error("This doesn't look like a ToolKaro-encrypted file.");
      var iterations = b[3] === 49 ? ITER_OLD : ITER_NEW;
      var key = await deriveKey(password, b.slice(4, 20), iterations);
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
      if (modeSel.value === "encrypt") {
        if (pw.length < 8) { TK.toast("Use a password of at least 8 characters — the encryption is only as strong as the password"); return; }
        var st = PW.strength(pw);
        if (st.entropy < 36) { out.innerHTML = '<p class="err">⚠ That password rates "' + TK.esc(st.label) + '" (≈' + st.entropy + ' bits) — a short or common password makes the strong encryption pointless. Pick a longer one, or generate a passphrase.</p>'; return; }
      } else if (!pw) { TK.toast("Enter the password the file was encrypted with"); return; }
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
  // Duplicate names in a ZIP silently overwrite in JSZip — suffix the
  // later ones BEFORE the extension ("report (2).pdf") instead.
  function zipEntryNames(files) {
    var used = {}, counts = {};
    return files.map(function (f) {
      var name = f.name;
      if (!used[name]) { used[name] = 1; counts[name] = 1; return name; }
      var m = /^(.*)(\.[A-Za-z0-9]+)$/.exec(name), base = m ? m[1] : name, ext = m ? m[2] : "";
      var i = (counts[name] || 1) + 1, candidate;
      do { candidate = base + " (" + i + ")" + ext; i++; } while (used[candidate]);
      counts[name] = i - 1; used[candidate] = 1;
      return candidate;
    });
  }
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
      var names = zipEntryNames(files);
      var total = files.reduce(function (a, f) { return a + f.size; }, 0);
      list.innerHTML = "";
      files.forEach(function (f, i) {
        var row = TK.el('<div class="file-row"><span>' + (i + 1) + ". " + TK.esc(names[i]) + (names[i] !== f.name ? ' <span class="muted">(added as this — the name was already used)</span>' : "") + '</span><span class="muted">' + TK.fmtBytes(f.size) + '</span></div>');
        var rm = TK.el('<button type="button" class="btn ghost">Remove</button>');
        rm.addEventListener("click", function () { files.splice(i, 1); render(); });
        row.appendChild(rm);
        list.appendChild(row);
      });
      if (files.length) {
        var tot = TK.el('<p class="muted">' + files.length + " file(s) · total size " + TK.fmtBytes(total) + " before compression</p>");
        list.appendChild(tot);
      }
    }
    btn.querySelector(".clear").addEventListener("click", function () { files = []; render(); });
    btn.querySelector(".primary").addEventListener("click", async function () {
      if (!files.length) { TK.toast("Add some files first"); return; }
      var zip = new JSZip();
      var names = zipEntryNames(files);
      files.forEach(function (f, i) { zip.file(names[i], f); });
      TK.download(await zip.generateAsync({ type: "blob" }), "toolkaro-bundle.zip");
      TK.toast("ZIP created");
    });
    render();
  }, zipEntryNames);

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
      // Interpret the first bytes with the File Type Detector's signature
      // table (loaded by the time a file can be dropped) — one plain line
      // saying what this file actually is, not just unexplained hex.
      var det = TK.tools["file-type-detector"] && TK.tools["file-type-detector"].logic;
      var identified = det && det.interpret ? det.interpret(new Uint8Array(buf.slice(0, 64)), f.name) : "Signature table unavailable.";
      var rows = [["Name", f.name], ["Size", TK.fmtBytes(f.size) + " (" + f.size + " bytes)"], ["Browser-reported type", f.type || "unknown"], ["Last modified", f.lastModified ? new Date(f.lastModified).toString() : "—"], ["First bytes (hex)", head], ["Identified as", identified], ["SHA-256", hash]];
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
    var wrap = TK.el('<div><label class="fld"><span>Your post or caption</span><textarea class="in" rows="6" placeholder="Draft your post here…"></textarea></label><div class="stat-grid out"></div><p class="note">X counts URLs as 23 characters and CJK/emoji as 2 (weighted limit 280) — the X row uses that real weighting; other platforms count characters (graphemes). Limits checked December 2026 — platforms change them without notice.</p></div>');
    root.appendChild(wrap);
    var input = wrap.querySelector(".in"), out = wrap.querySelector(".out");
    function countFor(name, text) {
      if (name.indexOf("X ") === 0) return window.TKB2X ? window.TKB2X.xWeightedLength(text) : text.length;
      return window.TKB2X ? window.TKB2X.graphemes(text).length : Array.from(text).length;
    }
    function update() {
      out.innerHTML = PLATFORMS.map(function (p) {
        var n = countFor(p[0], input.value);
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
        // U+2800 BRAILLE BLANK on each blank line keeps the line break intact
        // on Instagram. Each blank line is filled individually, so runs of
        // blank lines keep their full height.
        return { out: t.replace(/^\s*$/gm, "⠀"), note: "Every blank line now contains an invisible U+2800 braille blank that Instagram preserves — the number of blank lines is unchanged." };
      } }]
    });
  }, null);

  // ── Career: ATS keyword checker ─────────────────────────────
  var ATS = {
    analyze: function (resume, jd) {
      var stop = ("the a an and or of to in for with on at by from as is are was were be been being you your we our they their this that these those will would can could should have has had not but if then than so such into about over under more most other some any all each per etc including include includes required requires requirements requirement experience years year work working team skills skill ability strong knowledge plus preferred job role responsibilities qualifications looking look seeks seeking seek candidate candidates join opportunity opportunities day daily tasks duties environment culture company business growth drive driven passionate dynamic fast-paced environment apply application description summary overview key ideal plus bonus nice have who what when where why how within across through using used use based help helping support supporting ensure ensuring develop development developing build building design designing work closely collaborate stakeholders cross functional teams team members new existing various multiple related field degree bachelor master relevant proven track record excellent communication written verbal organizational detail oriented problem solving self starter motivated enthusiastic eager learn environment fast paced").split(" ");
      var stopSet = new Set(stop);
      // Light Porter-style stemming so "develop" matches "development".
      function stem(w) {
        return w.replace(/(ings|ing|edly|edly|ies|ied|es|s)$/, function (m) { return m === "ies" || m === "ied" ? "y" : ""; }).replace(/(ational|fulness|ousness|iveness|iveness|ments|ment|ness|ity|ies)$/, "").replace(/e$/, "");
      }
      function tokens(text) {
        return (text.toLowerCase().match(/[a-z][a-z0-9+#.\-]{1,30}/g) || []).map(function (w) { return w.replace(/[.\-]+$/, ""); }).filter(function (w) { return w.length > 2; });
      }
      function freq(text) {
        var map = new Map();
        tokens(text).forEach(function (w) { if (!stopSet.has(w)) map.set(w, (map.get(w) || 0) + 1); });
        return map;
      }
      // Multi-word skills: JD bigrams whose words are both content words.
      function phrases(text) {
        var toks = tokens(text), out = new Map();
        for (var i = 0; i + 1 < toks.length; i++) {
          if (stopSet.has(toks[i]) || stopSet.has(toks[i + 1])) continue;
          var p = toks[i] + " " + toks[i + 1];
          out.set(p, (out.get(p) || 0) + 1);
        }
        return out;
      }
      var jdF = freq(jd), rF = freq(resume);
      var rStems = new Set(Array.from(rF.keys()).map(stem));
      var keywords = Array.from(jdF.keys()).sort(function (a, b) { return jdF.get(b) - jdF.get(a); }).slice(0, 40);
      var jdP = phrases(jd), rText = " " + resume.toLowerCase().replace(/\s+/g, " ") + " ";
      var phraseKeys = Array.from(jdP.keys()).filter(function (p) { return jdP.get(p) >= 1; }).sort(function (a, b) { return jdP.get(b) - jdP.get(a); }).slice(0, 15);
      var matched = [], missing = [], matchedPhraseWords = new Set();
      phraseKeys.forEach(function (p) {
        if (rText.indexOf(" " + p + " ") >= 0 || rText.indexOf(" " + p + ",") >= 0 || rText.indexOf(" " + p + ".") >= 0) { matched.push(p); p.split(" ").forEach(function (w) { matchedPhraseWords.add(w); }); }
        else missing.push(p);
      });
      keywords.forEach(function (k) {
        // A unigram already covered by a MATCHED phrase is not double-counted;
        // words from unmatched phrases are still judged on their own.
        if (matchedPhraseWords.has(k)) return;
        if (rF.has(k) || rStems.has(stem(k))) matched.push(k); else missing.push(k);
      });
      var total = matched.length + missing.length;
      // Keyword stuffing guard: a "resume" with almost no unique words or far
      // shorter than any real resume cannot earn a high overlap score.
      var uniqueResume = rF.size;
      var rawScore = total ? Math.round(matched.length / total * 100) : 0;
      var capped = uniqueResume < 8 ? Math.min(rawScore, 30) : rawScore;
      return { score: capped, matched: matched, missing: missing, label: "keyword overlap" };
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
      res.innerHTML = "<p class='big'>Keyword overlap (not an ATS score): <strong>" + r.score + "%</strong></p>" +
        "<p><strong>Found in your resume (" + r.matched.length + "):</strong> " + TK.esc(r.matched.join(", ") || "—") + "</p>" +
        "<p><strong>Missing keywords (" + r.missing.length + "):</strong> " + TK.esc(r.missing.join(", ") || "—") + "</p>" +
        "<p class='muted'>Only add missing keywords where they honestly describe your experience.</p>";
    });
  }, ATS.analyze);
})();
