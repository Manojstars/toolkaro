// Developer + Data tools.
(function () {
  "use strict";
  var F = {
    formatJson: function (t, indent) {
      try { return JSON.stringify(JSON.parse(t), null, indent); }
      catch (e) {
        var m = /position (\d+)/i.exec(e.message || "");
        if (m) {
          var pos = Number(m[1]), upto = String(t).slice(0, pos);
          var line = upto.split("\n").length, col = pos - upto.lastIndexOf("\n");
          var lines = String(t).split("\n");
          throw new Error(e.message + " (line " + line + ", column " + col + ") — near: " + (lines[line - 1] || "").slice(Math.max(0, col - 22), col + 22));
        }
        throw e;
      }
    },
    minifyJson: function (t) { return JSON.stringify(JSON.parse(t)); },
    b64encode: function (t) {
      var bytes = new TextEncoder().encode(t), bin = "";
      bytes.forEach(function (b) { bin += String.fromCharCode(b); });
      return btoa(bin);
    },
    b64decode: function (t) {
      var bin = atob(t.replace(/\s/g, ""));
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    },
    uuid: function () {
      var b = new Uint8Array(16);
      crypto.getRandomValues(b);
      b[6] = (b[6] & 0x0f) | 0x40;
      b[8] = (b[8] & 0x3f) | 0x80;
      var h = Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
      return h.substr(0, 8) + "-" + h.substr(8, 4) + "-" + h.substr(12, 4) + "-" + h.substr(16, 4) + "-" + h.substr(20);
    },
    hashText: function (algo, t) {
      return crypto.subtle.digest(algo, new TextEncoder().encode(t)).then(function (h) {
        return Array.prototype.map.call(new Uint8Array(h), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
      });
    },
    jwtDecode: function (t) {
      var parts = t.trim().split(".");
      if (parts.length !== 3) throw new Error("A JWT has three parts separated by dots.");
      function dec(s) {
        s = s.replace(/-/g, "+").replace(/_/g, "/");
        while (s.length % 4) s += "=";
        var bin = atob(s), bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return JSON.parse(new TextDecoder().decode(bytes));
      }
      return { header: dec(parts[0]), payload: dec(parts[1]), signature: parts[2] };
    },
    tsToDate: function (v) {
      var n = Number(v);
      if (!isFinite(n)) throw new Error("Enter a numeric timestamp.");
      var ms = Math.abs(n) < 1e11 ? n * 1000 : n; // seconds vs milliseconds heuristic
      var d = new Date(ms);
      if (isNaN(d.getTime())) throw new Error("That timestamp is out of range.");
      return d;
    },
    baseConvert: function (v, from, to) {
      from = Number(from); to = Number(to);
      if (!(from >= 2 && from <= 36) || !(to >= 2 && to <= 36)) throw new Error("Bases must be between 2 and 36.");
      var s = String(v).trim();
      if (!s) throw new Error("Enter a number to convert.");
      if (/[.eE]/.test(s.replace(/^-/, "")) && /\./.test(s)) throw new Error("Fractions are not supported by this converter — convert the whole-number part only, or use a decimal/binary converter that shows fraction steps. Refusing to drop the fraction silently.");
      if (s.indexOf(".") >= 0) throw new Error("Fractions are not supported by this converter — refusing to drop the fraction silently.");
      var neg = false;
      if (s[0] === "-" || s[0] === "+") { neg = s[0] === "-"; s = s.slice(1); }
      if (!s) throw new Error("Not a valid base-" + from + " number.");
      var digits = "0123456789abcdefghijklmnopqrstuvwxyz";
      var n = 0n, B = BigInt(from);
      for (var i = 0; i < s.length; i++) {
        var dv = digits.indexOf(s[i].toLowerCase());
        if (dv < 0 || dv >= from) throw new Error("Invalid digit '" + s[i] + "' for base " + from + " — digits must be below the base.");
        n = n * B + BigInt(dv);
      }
      if (n === 0n) return "0";
      var out = "", TB = BigInt(to);
      while (n > 0n) { out = digits[Number(n % TB)].toUpperCase() + out; n = n / TB; }
      return (neg ? "-" : "") + out;
    },
    htmlEscape: function (t) {
      return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    },
    htmlUnescape: function (t) {
      var ta = document.createElement("textarea");
      ta.innerHTML = t;
      return ta.value;
    },
    jsonToCsv: function (t) {
      var data = JSON.parse(t);
      if (!Array.isArray(data) || !data.length) throw new Error("Expected a JSON array of objects.");
      var keys = [];
      data.forEach(function (row) { Object.keys(row).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); }); });
      function cell(v) {
        if (v == null) return "";
        var s = typeof v === "object" ? JSON.stringify(v) : String(v);
        return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }
      return keys.map(cell).join(",") + "\n" + data.map(function (row) { return keys.map(function (k) { return cell(row[k]); }).join(","); }).join("\n");
    },
    parseCsv: function (t) {
      var src = String(t == null ? "" : t);
      if (src.charCodeAt(0) === 0xFEFF) src = src.slice(1);
      t = src;
      var rows = [], row = [], cur = "", inQ = false;
      for (var i = 0; i < t.length; i++) {
        var c = t[i];
        if (inQ) {
          if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
          else cur += c;
        } else if (c === '"' && cur === "") inQ = true;
        else if (c === ",") { row.push(cur); cur = ""; }
        else if (c === "\n" || c === "\r") {
          if (c === "\r" && t[i + 1] === "\n") i++;
          row.push(cur); cur = "";
          if (row.length > 1 || row[0] !== "") rows.push(row);
          row = [];
        } else cur += c;
      }
      row.push(cur);
      if (row.length > 1 || row[0] !== "") rows.push(row);
      return rows;
    },
    csvToJson: function (t) {
      var rows = F.parseCsv(t);
      if (rows.length < 2) throw new Error("CSV needs a header row plus at least one data row.");
      // Duplicate headers get a suffix instead of silently overwriting.
      var seenH = Object.create(null);
      var head = rows[0].map(function (h) {
        if (seenH[h]) { seenH[h]++; return h + "_" + seenH[h]; }
        seenH[h] = 1; return h;
      });
      var out = rows.slice(1).map(function (r) {
        var o = {};
        head.forEach(function (h, i) {
          var v = r[i] == null ? "" : r[i];
          // Round-trip rule: convert only when the number reads back as the
          // exact same string, so "007", "1e5" and " 31" stay strings.
          o[h] = v !== "" && String(Number(v)) === v ? Number(v) : v;
        });
        // Extra cells beyond the header are kept, not dropped.
        for (var i = head.length; i < r.length; i++) o["_extra_" + (i - head.length + 1)] = r[i];
        return o;
      });
      return JSON.stringify(out, null, 2);
    },
    csvToHtml: function (t) {
      var rows = F.parseCsv(t);
      if (!rows.length) throw new Error("No CSV rows found.");
      var width = Math.max.apply(null, rows.map(function (r) { return r.length; }));
      function rowHtml(r, tag) {
        var cells = r.slice();
        while (cells.length < width) cells.push("");
        return "  <tr>" + cells.map(function (c) { return "<" + tag + ">" + F.htmlEscape(c) + "</" + tag + ">"; }).join("") + "</tr>\n";
      }
      var html = "<table>\n<thead>\n" + rowHtml(rows[0], "th") + "</thead>\n<tbody>\n";
      rows.slice(1).forEach(function (r) { html += rowHtml(r, "td"); });
      return html + "</tbody>\n</table>";
    }
  };

  TK.register("json-formatter", function (root) {
    TK.textTool(root, {
      placeholder: '{"paste":"your json"}',
      actions: [
        { label: "Format (2 spaces)", run: function (t) { return F.formatJson(t, 2); } },
        { label: "Format (4 spaces)", run: function (t) { return F.formatJson(t, 4); } },
        { label: "Minify", run: F.minifyJson },
        { label: "Validate only", run: function (t) { JSON.parse(t); return { out: t, note: "✓ Valid JSON." }; } }
      ]
    });
  }, F.formatJson);

  TK.register("base64-tool", function (root) {
    TK.textTool(root, {
      actions: [
        { label: "Encode → Base64", run: F.b64encode },
        { label: "Decode ← Base64", run: F.b64decode }
      ]
    });
  }, { encode: F.b64encode, decode: F.b64decode });

  TK.register("url-encoder", function (root) {
    TK.textTool(root, {
      actions: [
        { label: "Encode component", run: function (t) { return encodeURIComponent(t); } },
        { label: "Decode component", run: function (t) { return decodeURIComponent(t); } },
        { label: "Encode full URL", run: function (t) { return encodeURI(t); } },
        { label: "Decode full URL", run: function (t) { return decodeURI(t); } }
      ]
    });
  }, null);

  TK.register("uuid-generator", function (root) {
    var wrap = TK.el('<div class="btn-row"><label class="fld inline"><span>How many</span><input type="number" class="n" value="5" min="1" max="500"></label>' +
      '<button type="button" class="btn primary gen">Generate UUIDs</button></div><label class="fld"><span>UUIDs</span><textarea class="out" rows="9" readonly></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn ghost cp">Copy all</button></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function gen() {
      var n = Math.max(1, Math.min(500, parseInt(wrap.querySelector(".n").value, 10) || 1)), arr = [];
      for (var i = 0; i < n; i++) arr.push(F.uuid());
      out.value = arr.join("\n");
    }
    wrap.querySelector(".gen").addEventListener("click", gen);
    wrap.querySelector(".cp").addEventListener("click", function () { if (out.value) { navigator.clipboard && navigator.clipboard.writeText(out.value); TK.toast("Copied"); } });
    gen();
  }, F.uuid);

  TK.register("hash-generator", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Text to hash</span><textarea class="in" rows="5" placeholder="Type or paste text…"></textarea></label><div class="hash-out"></div></div>');
    root.appendChild(wrap);
    var input = wrap.querySelector(".in"), out = wrap.querySelector(".hash-out");
    var algos = ["SHA-1", "SHA-256", "SHA-384", "SHA-512"];
    function update() {
      out.innerHTML = "";
      algos.forEach(function (a) {
        F.hashText(a, input.value).then(function (hex) {
          var row = TK.el('<label class="fld"><span>' + a + '</span><input readonly value="' + hex + '"></label>');
          out.appendChild(row);
        });
      });
    }
    input.addEventListener("input", update); update();
  }, F.hashText);

  TK.register("jwt-decoder", function (root) {
    TK.textTool(root, {
      placeholder: "eyJhbGciOi… paste the full token",
      actions: [{ label: "Decode JWT", run: function (t) {
        var d = F.jwtDecode(t);
        var note = "";
        if (d.payload.exp) {
          var exp = new Date(d.payload.exp * 1000);
          note = "Expires: " + exp.toISOString() + (exp < new Date() ? " (EXPIRED)" : " (still valid)");
        }
        return { out: JSON.stringify({ header: d.header, payload: d.payload }, null, 2), note: note };
      } }]
    });
  }, F.jwtDecode);

  TK.register("regex-tester", function (root) {
    var wrap = TK.el('<div><div class="btn-row"><label class="fld grow"><span>Pattern</span><input class="pat" placeholder="e.g. \\b\\w+@\\w+\\.\\w+\\b"></label>' +
      '<label class="fld"><span>Flags</span><input class="flags" value="g" size="5"></label></div>' +
      '<label class="fld"><span>Test text</span><textarea class="txt" rows="6" placeholder="Text to test against…"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary run">Test pattern</button><span class="note"></span></div>' +
      '<label class="fld"><span>Matches</span><textarea class="matches" rows="5" readonly></textarea></label>' +
      '<div class="fld"><span>Highlighted</span><div class="hl regex-hl"></div></div></div>');
    root.appendChild(wrap);
    wrap.querySelector(".run").addEventListener("click", function () {
      var note = wrap.querySelector(".note"), mOut = wrap.querySelector(".matches"), hl = wrap.querySelector(".hl");
      try {
        var re = new RegExp(wrap.querySelector(".pat").value, wrap.querySelector(".flags").value || "");
        var text = wrap.querySelector(".txt").value;
        var matches = [], m, guard = 0;
        if (re.global) { while ((m = re.exec(text)) && guard++ < 1000) { matches.push(m.length > 1 ? m[0] + "  [groups: " + m.slice(1).map(function (g) { return g === undefined ? "(none)" : g; }).join(" | ") + "]" : m[0]); if (m[0] === "") re.lastIndex++; } }
        else { m = text.match(re); if (m) matches.push(m.length > 1 ? m[0] + "  [groups: " + m.slice(1).map(function (g) { return g === undefined ? "(none)" : g; }).join(" | ") + "]" : m[0]); }
        mOut.value = matches.join("\n");
        note.textContent = matches.length + " match" + (matches.length === 1 ? "" : "es") + " found.";
        // Highlight by walking match indices on the RAW text and escaping
        // segment-by-segment — never run the pattern over escaped HTML.
        var rx = new RegExp(re.source, re.flags.indexOf("g") >= 0 ? re.flags : re.flags + "g");
        var html = "", last = 0, mm2, g2 = 0;
        while ((mm2 = rx.exec(text)) && g2++ < 1000) {
          html += TK.esc(text.slice(last, mm2.index)) + "<mark>" + TK.esc(mm2[0]) + "</mark>";
          last = mm2.index + mm2[0].length;
          if (mm2[0] === "") rx.lastIndex++;
        }
        html += TK.esc(text.slice(last));
        hl.innerHTML = html.replace(/\n/g, "<br>");
      } catch (e) { note.textContent = "⚠ " + e.message; mOut.value = ""; hl.innerHTML = ""; }
    });
  }, null);

  TK.register("timestamp-converter", function (root) {
    var wrap = TK.el('<div class="calc"><div class="calc-fields">' +
      '<label class="fld"><span>Unix timestamp (seconds or milliseconds)</span><input class="ts" type="number" placeholder="e.g. 1765000000"></label>' +
      '<label class="fld"><span>…or pick a date &amp; time</span><input class="dt" type="datetime-local"></label></div>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Convert</button><button type="button" class="btn ghost now">Use current time</button></div>' +
      '<div class="calc-result res"></div></div>');
    root.appendChild(wrap);
    var res = wrap.querySelector(".res");
    function show(d) {
      res.innerHTML = "<p><strong>Local:</strong> " + TK.esc(d.toString()) + "</p><p><strong>UTC:</strong> " + TK.esc(d.toUTCString()) +
        "</p><p><strong>ISO 8601:</strong> " + TK.esc(d.toISOString()) + "</p><p><strong>Unix seconds:</strong> " + Math.floor(d.getTime() / 1000) +
        "</p><p><strong>Unix milliseconds:</strong> " + d.getTime() + "</p>";
    }
    wrap.querySelector(".go").addEventListener("click", function () {
      try {
        var ts = wrap.querySelector(".ts").value, dt = wrap.querySelector(".dt").value;
        if (ts !== "") show(F.tsToDate(ts));
        else if (dt) show(new Date(dt));
        else res.innerHTML = '<p class="err">Enter a timestamp or pick a date.</p>';
      } catch (e) { res.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    });
    wrap.querySelector(".now").addEventListener("click", function () { show(new Date()); });
  }, F.tsToDate);

  TK.register("base-converter", function (root) {
    TK.textTool(root, {
      placeholder: "Enter a number, then choose a conversion…",
      actions: [
        { label: "Dec → Bin", run: function (t) { return F.baseConvert(t, 10, 2); } },
        { label: "Dec → Hex", run: function (t) { return F.baseConvert(t, 10, 16); } },
        { label: "Bin → Dec", run: function (t) { return F.baseConvert(t, 2, 10); } },
        { label: "Hex → Dec", run: function (t) { return F.baseConvert(t, 16, 10); } },
        { label: "Hex → Bin", run: function (t) { return F.baseConvert(t, 16, 2); } },
        { label: "Bin → Hex", run: function (t) { return F.baseConvert(t, 2, 16); } }
      ]
    });
  }, F.baseConvert);

  TK.register("html-entities", function (root) {
    TK.textTool(root, {
      actions: [
        { label: "Escape → entities", run: F.htmlEscape },
        { label: "Unescape ← entities", run: F.htmlUnescape }
      ]
    });
  }, F.htmlEscape);

  TK.register("json-to-csv", function (root) {
    TK.textTool(root, { placeholder: '[{"name":"Asha","city":"Pune"},{"name":"Ravi","city":"Goa"}]', fileName: "toolkaro-json", actions: [{ label: "Convert to CSV", run: F.jsonToCsv }] });
  }, F.jsonToCsv);

  TK.register("csv-to-json", function (root) {
    TK.textTool(root, { placeholder: "name,city\nAsha,Pune\nRavi,Goa", actions: [{ label: "Convert to JSON", run: F.csvToJson }] });
  }, F.csvToJson);

  TK.register("csv-to-html", function (root) {
    TK.textTool(root, { placeholder: "name,city\nAsha,Pune\nRavi,Goa", actions: [{ label: "Convert to HTML table", run: F.csvToHtml }] });
  }, F.csvToHtml);
})();
