// ToolKaro Batch 4 — security tools: EXIF read/strip, text encryption,
// WebCrypto key pairs and genuine OpenSSH key generation. All original code.
(function () {
  "use strict";

  /* ── byte helpers ───────────────────────────────────────────── */
  function u8(x) { return x instanceof Uint8Array ? x : new Uint8Array(x); }
  function ascii(bytes, off, len) {
    var s = "";
    for (var i = 0; i < len; i++) s += String.fromCharCode(bytes[off + i]);
    return s;
  }
  function b64(bytes) {
    var s = "";
    bytes = u8(bytes);
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(str) {
    var bin = atob(String(str).replace(/\s+/g, ""));
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function pemEncode(derBytes, label) {
    var body = b64(derBytes).replace(/.{1,64}/g, "$&\n").trim();
    return "-----BEGIN " + label + "-----\n" + body + "\n-----END " + label + "-----\n";
  }
  function hexColons(bytes) {
    return Array.prototype.map.call(u8(bytes), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(":").toUpperCase();
  }

  /* ── EXIF parsing (JPEG APP1 TIFF + PNG chunk listing) ─────── */
  var TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8, 13: 4 };
  var TAG_NAMES = {
    "0x010F": "Make", "0x0110": "Model", "0x0112": "Orientation", "0x011A": "XResolution", "0x011B": "YResolution",
    "0x0128": "ResolutionUnit", "0x0131": "Software", "0x0132": "DateTime", "0x013B": "Artist", "0x829A": "ExposureTime",
    "0x829D": "FNumber", "0x8822": "ExposureProgram", "0x8827": "ISOSpeed", "0x9000": "ExifVersion",
    "0x9003": "DateTimeOriginal", "0x9004": "DateTimeDigitized", "0x9101": "ComponentsConfiguration",
    "0x9201": "ShutterSpeed", "0x9202": "Aperture", "0x9209": "Flash", "0x920A": "FocalLength",
    "0x9286": "UserComment", "0xA002": "PixelXDimension", "0xA003": "PixelYDimension", "0xA405": "FocalLength35mm",
    "0xA430": "OwnerName", "0xA431": "BodySerialNumber", "0xA434": "LensModel", "0xA435": "LensSerialNumber"
  };
  function parseExif(input) {
    var bytes = u8(input);
    var result = {};
    if (bytes.length > 2 && bytes[0] === 0xFF && bytes[1] === 0xD8) {
      var off = 2;
      while (off + 4 <= bytes.length) {
        if (bytes[off] !== 0xFF) break;
        var marker = bytes[off + 1];
        if (marker === 0xDA || marker === 0xD9) break;
        var len = (bytes[off + 2] << 8) | bytes[off + 3];
        if (marker === 0xE1 && ascii(bytes, off + 4, 6) === "Exif\0\0") {
          parseTiff(bytes, off + 4 + 6, result);
        }
        off += 2 + len;
      }
    } else if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50) {
      result.Format = "PNG";
      var chunks = [], p = 8;
      while (p + 8 <= bytes.length) {
        var clen = ((bytes[p] << 24) | (bytes[p + 1] << 16) | (bytes[p + 2] << 8) | bytes[p + 3]) >>> 0;
        var type = ascii(bytes, p + 4, 4);
        chunks.push(type);
        if (type === "tEXt") {
          var end = p + 8 + clen, txt = ascii(bytes, p + 8, clen);
          var z = txt.indexOf("\0");
          if (z > 0) result["Text: " + txt.slice(0, z)] = txt.slice(z + 1);
        }
        if (type === "eXIf") result.EXIF = "PNG eXIf chunk present (" + clen + " bytes) — use a JPEG export for full tag decoding";
        p += 12 + clen;
        if (type === "IEND") break;
      }
      result.Chunks = chunks.join(", ");
    }
    return Object.keys(result).length ? result : null;
  }
  function parseTiff(bytes, base, result) {
    var little = ascii(bytes, base, 2) === "II";
    function u16(o) { return little ? bytes[o] | (bytes[o + 1] << 8) : (bytes[o] << 8) | bytes[o + 1]; }
    function u32(o) { return little ? (bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16) | (bytes[o + 3] << 24)) >>> 0 : ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0; }
    function valueAt(entryOff) {
      var type = u16(entryOff + 2), count = u32(entryOff + 4);
      var size = (TYPE_SIZE[type] || 1) * count;
      var vo = size <= 4 ? entryOff + 8 : base + u32(entryOff + 8);
      var i, vals = [];
      if (type === 2) return ascii(bytes, vo, count).replace(/\0+$/, "");
      if (type === 5 || type === 10) {
        for (i = 0; i < count; i++) {
          var num = u32(vo + i * 8), den = u32(vo + i * 8 + 4);
          vals.push(den ? +(num / den).toFixed(4) : 0);
        }
        return count === 1 ? String(vals[0]) : vals.join(", ");
      }
      for (i = 0; i < count; i++) {
        if (type === 3) vals.push(u16(vo + i * 2));
        else if (type === 4 || type === 13) vals.push(u32(vo + i * 4));
        else if (type === 9) vals.push(u32(vo + i * 4) | 0);
        else vals.push(bytes[vo + i]);
      }
      return vals.join(", ");
    }
    function readIfd(ifdOff, prefix, depth) {
      if (!ifdOff || depth > 3) return;
      var count = u16(base + ifdOff), gps = {};
      for (var i = 0; i < count; i++) {
        var eo = base + ifdOff + 2 + i * 12, tag = u16(eo);
        var key = "0x" + ("000" + tag.toString(16).toUpperCase()).slice(-4);
        var name = TAG_NAMES[key] || (prefix + "Tag " + key);
        if (tag === 0x8769) { readIfd(u32(eo + 8), "Exif ", depth + 1); continue; }
        if (tag === 0x8825) {
          // GPS IFD handled inline for coordinate conversion.
          var goff = u32(eo + 8);
          if (goff) {
            var gc = u16(base + goff), gvals = {};
            for (var j = 0; j < gc; j++) {
              var geo = base + goff + 2 + j * 12;
              // Reuse valueAt by temporarily pointing at this entry:
              gvals[u16(geo)] = valueAt(geo);
            }
            gps = gvals;
            if (gvals[2] && gvals[4]) {
              var lat = gvals[2].split(", ").map(Number), lon = gvals[4].split(", ").map(Number);
              var la = (lat[0] || 0) + (lat[1] || 0) / 60 + (lat[2] || 0) / 3600;
              var lo = (lon[0] || 0) + (lon[1] || 0) / 60 + (lon[2] || 0) / 3600;
              if (gvals[1] === "S") la = -la;
              if (gvals[3] === "W") lo = -lo;
              result["GPS Position"] = la.toFixed(6) + ", " + lo.toFixed(6);
            }
            if (gvals[6]) result["GPS Altitude (m)"] = gvals[6];
          }
          continue;
        }
        try { result[name] = valueAt(eo); } catch (e) { /* skip unreadable tag */ }
      }
    }
    if (u16(base + 2) !== 42) return;
    readIfd(u32(base + 4), "", 0);
  }

  /* ── Metadata stripping ─────────────────────────────────────── */
  function stripJpeg(input) {
    var bytes = u8(input), out = [0xFF, 0xD8], off = 2, removed = 0;
    while (off + 4 <= bytes.length) {
      if (bytes[off] !== 0xFF) break;
      var marker = bytes[off + 1];
      if (marker === 0xDA) { for (var i = off; i < bytes.length; i++) out.push(bytes[i]); return { bytes: new Uint8Array(out), removed: removed }; }
      var len = (bytes[off + 2] << 8) | bytes[off + 3];
      var isMeta = marker === 0xE1 || marker === 0xFE || marker === 0xED;
      if (isMeta) removed++;
      else for (var j = off; j < off + 2 + len && j < bytes.length; j++) out.push(bytes[j]);
      off += 2 + len;
    }
    for (var k = off; k < bytes.length; k++) out.push(bytes[k]);
    return { bytes: new Uint8Array(out), removed: removed };
  }
  function stripPng(input) {
    var bytes = u8(input), out = Array.prototype.slice.call(bytes.subarray(0, 8)), p = 8, removed = 0;
    var drop = { eXIf: 1, tEXt: 1, iTXt: 1, zTXt: 1, tIME: 1 };
    while (p + 8 <= bytes.length) {
      var clen = ((bytes[p] << 24) | (bytes[p + 1] << 16) | (bytes[p + 2] << 8) | bytes[p + 3]) >>> 0;
      var type = ascii(bytes, p + 4, 4), total = 12 + clen;
      if (drop[type]) removed++;
      else for (var j = p; j < p + total && j < bytes.length; j++) out.push(bytes[j]);
      p += total;
      if (type === "IEND") break;
    }
    return { bytes: new Uint8Array(out), removed: removed };
  }

  function exifTable(root, acceptNote) {
    var wrap = TK.el('<div><div class="dz"></div><div class="tool-out"></div></div>');
    root.appendChild(wrap);
    return wrap;
  }
  TK.register("exif-viewer", function (root) {
    var wrap = exifTable(root);
    var out = wrap.querySelector(".tool-out");
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "image/jpeg,image/png,.jpg,.jpeg,.png", label: "Drop a JPEG or PNG photo to read its EXIF", onFiles: function (fs) {
      fs[0].arrayBuffer().then(function (buf) {
        var info = parseExif(new Uint8Array(buf));
        if (!info) { out.innerHTML = '<p class="note">No EXIF or text metadata found in that file. Many screenshots and web images have none.</p>'; return; }
        var rows = Object.keys(info).map(function (k) { return "<tr><td>" + TK.esc(k) + "</td><td>" + TK.esc(info[k]) + "</td></tr>"; }).join("");
        out.innerHTML = "<p><strong>" + TK.esc(fs[0].name) + "</strong> — " + TK.fmtBytes(fs[0].size) + '</p><table class="tbl"><tbody>' + rows + "</tbody></table>" +
          '<p class="note">Read entirely on your device — the photo was never uploaded.</p>';
      });
    } }));
  }, { parse: parseExif });

  TK.register("exif-remover", function (root) {
    var wrap = exifTable(root);
    var out = wrap.querySelector(".tool-out");
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "image/*", label: "Drop a photo to strip its metadata", onFiles: function (fs) {
      var f = fs[0];
      f.arrayBuffer().then(function (buf) {
        var bytes = new Uint8Array(buf), r = null, name = f.name.replace(/(\.[^.]+)?$/, "-clean$1");
        if (bytes[0] === 0xFF && bytes[1] === 0xD8) r = stripJpeg(bytes);
        else if (bytes[0] === 0x89 && bytes[1] === 0x50) r = stripPng(bytes);
        if (r) {
          TK.download(new Blob([r.bytes], { type: f.type || "image/jpeg" }), name);
          out.innerHTML = "<p>✓ Removed <strong>" + r.removed + "</strong> metadata segment(s). Saved " + TK.fmtBytes(bytes.length - r.bytes.length) + " — the image pixels are untouched.</p>";
          return;
        }
        // Other formats: re-encode through canvas, which drops metadata.
        TK.loadImage(f).then(function (L) {
          var c = document.createElement("canvas");
          c.width = L.img.naturalWidth; c.height = L.img.naturalHeight;
          c.getContext("2d").drawImage(L.img, 0, 0);
          TK.canvasToBlob(c, "image/png").then(function (blob) {
            TK.download(blob, name.replace(/\.[^.]+$/, "") + ".png");
            out.innerHTML = "<p>✓ Re-encoded as PNG through a canvas, which discards the original metadata. Note: the format changed to PNG.</p>";
          });
        });
      });
    } }));
  }, { stripJpeg: stripJpeg, stripPng: stripPng, parse: parseExif });

  /* ── Text encryption: AES-256-GCM + PBKDF2 ─────────────────── */
  // PBKDF2 iterations: 600,000 is current OWASP guidance for PBKDF2-SHA256.
  // The token format carries no iteration count, so decryption tries the
  // current 600,000 rounds first and falls back to the legacy 150,000 —
  // tokens written by older versions keep decrypting.
  var ITER = 600000, ITER_OLD = 150000;
  function deriveKey(password, salt, iterations) {
    return crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]).then(function (base) {
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: iterations || ITER, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    });
  }
  function encryptText(plain, password) {
    if (!password) return Promise.reject(new Error("Set a password first."));
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return deriveKey(password, salt).then(function (key) {
      return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, new TextEncoder().encode(plain));
    }).then(function (ct) {
      var all = new Uint8Array(28 + ct.byteLength);
      all.set(salt, 0); all.set(iv, 16); all.set(new Uint8Array(ct), 28);
      return "TK1." + b64(all);
    });
  }
  function decryptText(token, password) {
    token = String(token || "").trim();
    if (token.indexOf("TK1.") !== 0 && token.indexOf("TK2.") !== 0) return Promise.reject(new Error("That token was not produced by ToolKaro Encrypt Text (it should start with TK1.)."));
    var all;
    try { all = unb64(token.slice(4)); } catch (e) { return Promise.reject(new Error("That token is not valid base64.")); }
    if (all.length < 29) return Promise.reject(new Error("That token is truncated."));
    function attempt(iterations) {
      return deriveKey(password, all.subarray(0, 16), iterations).then(function (key) {
        return crypto.subtle.decrypt({ name: "AES-GCM", iv: all.subarray(16, 28) }, key, all.subarray(28));
      });
    }
    return attempt(ITER).catch(function () { return attempt(ITER_OLD); }).then(function (pt) {
      return new TextDecoder().decode(pt);
    }).catch(function () { throw new Error("Decryption failed — wrong password or a corrupted token."); });
  }
  var cryptoLogic = { encrypt: encryptText, decrypt: decryptText, iterations: ITER, legacyIterations: ITER_OLD };
  function textCryptoTool(root, mode) {
    var wrap = TK.el('<div><label class="fld"><span>' + (mode === "enc" ? "Message to encrypt" : "ToolKaro token (starts with TK1.)") + '</span><textarea class="inp" rows="6"></textarea></label>' +
      '<label class="fld"><span>Password</span><input type="password" class="pw" autocomplete="new-password"></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">' + (mode === "enc" ? "Encrypt" : "Decrypt") + '</button></div>' +
      '<label class="fld"><span>Result</span><textarea class="out" rows="6" readonly></textarea></label>' +
      '<p class="note">AES-256-GCM with a PBKDF2-SHA256 key (' + ITER.toLocaleString() + ' rounds) and a fresh random salt and IV per message. Nothing leaves your device.</p></div>');
    root.appendChild(wrap);
    wrap.querySelector(".go").addEventListener("click", function () {
      var fn = mode === "enc" ? encryptText : decryptText;
      fn(wrap.querySelector(".inp").value, wrap.querySelector(".pw").value).then(function (r) {
        wrap.querySelector(".out").value = r; TK.toast("Done");
      }).catch(function (e) { TK.toast("⚠ " + e.message); });
    });
  }
  TK.register("encrypt-text", function (root) { textCryptoTool(root, "enc"); }, cryptoLogic);
  TK.register("decrypt-text", function (root) { textCryptoTool(root, "dec"); }, cryptoLogic);

  /* ── WebCrypto key pairs ────────────────────────────────────── */
  function fingerprint(spkiDer) {
    return crypto.subtle.digest("SHA-256", spkiDer).then(function (h) { return hexColons(new Uint8Array(h)); });
  }
  function keyPairUi(root, fixedAlgo) {
    var algos = fixedAlgo || [
      { v: "rsa2048", t: "RSA-OAEP · 2048-bit (for encryption)" }, { v: "rsa4096", t: "RSA-OAEP · 4096-bit (for encryption)" },
      { v: "ec256", t: "ECDSA · P-256" }, { v: "ec384", t: "ECDSA · P-384" }, { v: "ed25519", t: "Ed25519 (if supported)" }
    ];
    var wrap = TK.el('<div><div class="btn-row"><label class="fld inline"><span>Algorithm</span><select class="algo">' +
      algos.map(function (a) { return '<option value="' + a.v + '">' + a.t + "</option>"; }).join("") + '</select></label>' +
      '<button type="button" class="btn primary gen">Generate key pair</button><span class="note stat"></span></div>' +
      '<label class="fld"><span>Public key (PEM)</span><textarea class="pub" rows="7" readonly></textarea></label>' +
      '<label class="fld"><span>Private key (PEM) — keep this secret</span><textarea class="priv" rows="7" readonly></textarea></label>' +
      '<label class="fld"><span>Public key (JWK)</span><textarea class="jwk" rows="5" readonly></textarea></label>' +
      '<p class="note fp"></p><div class="btn-row"><button type="button" class="btn ghost dlpub">Download public .pem</button><button type="button" class="btn ghost dlpriv">Download private .pem</button></div></div>');
    root.appendChild(wrap);
    function algoParams(v) {
      if (v === "rsa2048" || v === "rsa3072" || v === "rsa4096") return { name: "RSA-OAEP", modulusLength: v === "rsa2048" ? 2048 : v === "rsa3072" ? 3072 : 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };
      if (v === "ec256") return { name: "ECDSA", namedCurve: "P-256" };
      if (v === "ec384") return { name: "ECDSA", namedCurve: "P-384" };
      return { name: "Ed25519" };
    }
    wrap.querySelector(".gen").addEventListener("click", function () {
      var stat = wrap.querySelector(".stat"); stat.textContent = "Generating…";
      var v = wrap.querySelector(".algo").value;
      crypto.subtle.generateKey(algoParams(v), true, v.indexOf("rsa") === 0 ? ["encrypt", "decrypt"] : ["sign", "verify"]).then(function (pair) {
        return Promise.all([
          crypto.subtle.exportKey("spki", pair.publicKey),
          crypto.subtle.exportKey("pkcs8", pair.privateKey),
          crypto.subtle.exportKey("jwk", pair.publicKey)
        ]).then(function (parts) {
          wrap.querySelector(".pub").value = pemEncode(new Uint8Array(parts[0]), "PUBLIC KEY");
          wrap.querySelector(".priv").value = pemEncode(new Uint8Array(parts[1]), "PRIVATE KEY");
          wrap.querySelector(".jwk").value = JSON.stringify(parts[2], null, 2);
          return fingerprint(parts[0]);
        }).then(function (fp) {
          wrap.querySelector(".fp").textContent = "SHA-256 fingerprint of the public key: " + fp;
          stat.textContent = "Done — generated locally with WebCrypto.";
        });
      }).catch(function (e) { stat.textContent = "⚠ This browser could not generate that algorithm (" + e.message + "). Try RSA or ECDSA."; });
    });
    wrap.querySelector(".dlpub").addEventListener("click", function () { if (wrap.querySelector(".pub").value) TK.downloadText(wrap.querySelector(".pub").value, "public-key.pem"); });
    wrap.querySelector(".dlpriv").addEventListener("click", function () { if (wrap.querySelector(".priv").value) TK.downloadText(wrap.querySelector(".priv").value, "private-key.pem"); });
  }
  TK.register("key-pair-generator", function (root) { keyPairUi(root); }, { pem: pemEncode, fingerprint: fingerprint });
  TK.register("rsa-key-generator", function (root) {
    keyPairUi(root, [
      { v: "rsa2048", t: "RSA-OAEP · 2048-bit (for encryption)" }, { v: "rsa3072", t: "RSA-OAEP · 3072-bit (for encryption)" }, { v: "rsa4096", t: "RSA-OAEP · 4096-bit (for encryption)" }
    ]);
    var note = TK.el('<p class="note">Keys are generated as RSA-OAEP key pairs (for encryption/decryption) with exponent 65537 by WebCrypto. If you need an RSA key for signing (JWTs, code signing), use the Key Pair Generator\'s ECDSA/Ed25519 options or an RSA-PSS tool — an OAEP key cannot sign. 4096-bit generation can take a few seconds. This page is kept for convenience; the Key Pair Generator offers the same RSA sizes plus more algorithms.</p>');
    root.appendChild(note);
  }, { pem: pemEncode, fingerprint: fingerprint });

  /* ── OpenSSH encoding ───────────────────────────────────────── */
  function sshStr(bytes) {
    bytes = u8(bytes);
    var out = new Uint8Array(4 + bytes.length);
    new DataView(out.buffer).setUint32(0, bytes.length);
    out.set(bytes, 4);
    return out;
  }
  function sshStrText(s) { return sshStr(new TextEncoder().encode(s)); }
  function concatBytes(list) {
    var total = list.reduce(function (a, b) { return a + b.length; }, 0), out = new Uint8Array(total), off = 0;
    list.forEach(function (b) { out.set(b, off); off += b.length; });
    return out;
  }
  function opensshPublicLine(alg, pubBlobParts) {
    var blob = concatBytes([sshStrText(alg)].concat(pubBlobParts.map(sshStr)));
    return alg + " " + b64(blob);
  }
  function opensshPrivatePem(alg, pubBlobParts, privFields, comment) {
    var pubBlob = concatBytes([sshStrText(alg)].concat(pubBlobParts.map(sshStr)));
    var check = crypto.getRandomValues(new Uint32Array(1))[0];
    var chk = new Uint8Array(4); new DataView(chk.buffer).setUint32(0, check);
    var blockParts = [chk, chk, sshStrText(alg)].concat(privFields.map(sshStr), [sshStrText(comment || "")]);
    var block = concatBytes(blockParts);
    var padLen = 8 - (block.length % 8); // OpenSSH padding is 1–8 bytes; 8 when already aligned
    var pad = new Uint8Array(padLen);
    for (var i = 0; i < padLen; i++) pad[i] = i + 1;
    block = concatBytes([block, pad]);
    var magic = new TextEncoder().encode("openssh-key-v1\0");
    var full = concatBytes([magic, sshStrText("none"), sshStrText("none"), sshStr(new Uint8Array(0)),
      new Uint8Array([0, 0, 0, 1]), sshStr(pubBlob), sshStr(block)]);
    return pemEncode(full, "OPENSSH PRIVATE KEY");
  }
  function b64urlToBytes(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    return unb64(s);
  }
  TK.register("ssh-key-generator", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Comment (usually your email)</span><input class="comment" placeholder="you@example.com"></label>' +
      '<div class="btn-row"><button type="button" class="btn primary gen">Generate SSH key pair</button><span class="note stat"></span></div>' +
      '<label class="fld"><span>Public key (.pub line)</span><textarea class="pub" rows="3" readonly></textarea></label>' +
      '<label class="fld"><span>Private key (OpenSSH format) — keep this secret</span><textarea class="priv" rows="8" readonly></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn ghost dlpub">Download id key .pub</button><button type="button" class="btn ghost dlpriv">Download private key</button></div>' +
      '<p class="note">Prefers Ed25519. If this browser\'s WebCrypto lacks Ed25519, an ECDSA P-256 key in the same OpenSSH format is generated instead and labelled as such.</p></div>');
    root.appendChild(wrap);
    wrap.querySelector(".gen").addEventListener("click", function () {
      var stat = wrap.querySelector(".stat"), comment = wrap.querySelector(".comment").value || "";
      stat.textContent = "Generating…";
      function useEd25519() {
        return crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]).then(function (pair) {
          return Promise.all([crypto.subtle.exportKey("spki", pair.publicKey), crypto.subtle.exportKey("pkcs8", pair.privateKey)]).then(function (parts) {
            var spki = new Uint8Array(parts[0]), pkcs8 = new Uint8Array(parts[1]);
            var rawPub = spki.slice(spki.length - 32);
            var seed = pkcs8.slice(pkcs8.length - 32);
            var priv = concatBytes([seed, rawPub]);
            wrap.querySelector(".pub").value = opensshPublicLine("ssh-ed25519", [rawPub]) + (comment ? " " + comment : "");
            wrap.querySelector(".priv").value = opensshPrivatePem("ssh-ed25519", [rawPub], [rawPub, priv], comment);
            stat.textContent = "Done — Ed25519 key pair generated locally.";
          });
        });
      }
      function useEcdsa() {
        return crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]).then(function (pair) {
          return Promise.all([crypto.subtle.exportKey("jwk", pair.publicKey), crypto.subtle.exportKey("jwk", pair.privateKey)]).then(function (parts) {
            var x = b64urlToBytes(parts[0].x), y = b64urlToBytes(parts[0].y), d = b64urlToBytes(parts[1].d);
            var point = concatBytes([new Uint8Array([4]), x, y]);
            var mpint = d[0] & 0x80 ? concatBytes([new Uint8Array([0]), d]) : d;
            wrap.querySelector(".pub").value = opensshPublicLine("ecdsa-sha2-nistp256", [new TextEncoder().encode("nistp256"), point]) + (comment ? " " + comment : "");
            wrap.querySelector(".priv").value = opensshPrivatePem("ecdsa-sha2-nistp256", [new TextEncoder().encode("nistp256"), point], [new TextEncoder().encode("nistp256"), point, mpint], comment);
            stat.textContent = "Done — ECDSA P-256 key pair generated locally (this browser lacks Ed25519).";
          });
        });
      }
      useEd25519().catch(function () { return useEcdsa(); }).catch(function (e) { stat.textContent = "⚠ Generation failed: " + e.message; });
    });
    wrap.querySelector(".dlpub").addEventListener("click", function () { if (wrap.querySelector(".pub").value) TK.downloadText(wrap.querySelector(".pub").value, "id_toolkaro.pub"); });
    wrap.querySelector(".dlpriv").addEventListener("click", function () { if (wrap.querySelector(".priv").value) TK.downloadText(wrap.querySelector(".priv").value, "id_toolkaro"); });
  }, { publicLine: opensshPublicLine, privatePem: opensshPrivatePem, sshStr: sshStr });
})();
