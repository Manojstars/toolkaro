// ToolKaro core: registry + shared UI scaffolds used by every tool module.
// Adding a tool = one entry in tools.json + one file in js/tools/ that
// calls TK.register("<tool-id>", renderFn, optionalLogic).
(function () {
  "use strict";

  // Derive the site base path from this script's own URL so the site works
  // from any mount point (repo root, GitHub Pages project path, subfolder).
  var scripts = document.getElementsByTagName("script");
  var BASE = "";
  for (var i = 0; i < scripts.length; i++) {
    var src = scripts[i].getAttribute("src") || "";
    var m = src.match(/^(.*)js\/core\.js$/);
    if (m) { BASE = m[1]; break; }
  }

  var TK = {
    BASE: BASE,
    tools: {},   // id -> {render, logic}
    catalog: null, // filled by js/catalog.js
    brand: window.TK_BRAND || { name: "ToolKaro", tagline: "", promise: "" },

    register: function (id, render, logic) {
      TK.tools[id] = { render: render, logic: logic || null };
    },

    el: function (html) {
      var t = document.createElement("template");
      t.innerHTML = html.trim();
      return t.content.firstElementChild;
    },

    esc: function (s) {
      return String(s == null ? "" : s)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    },

    toast: function (msg) {
      var t = document.getElementById("toast");
      if (!t) return;
      t.textContent = msg;
      t.hidden = false;
      clearTimeout(t._h);
      t._h = setTimeout(function () { t.hidden = true; }, 2600);
    },

    download: function (blob, filename) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    },

    downloadText: function (text, filename, type) {
      TK.download(new Blob([text], { type: type || "text/plain;charset=utf-8" }), filename);
    },

    fmtBytes: function (n) {
      if (n === 0) return "0 B";
      var u = ["B", "KB", "MB", "GB"];
      var i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
      return (n / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2) + " " + u[i];
    },

    // A labelled file dropzone. opts: {accept, multiple, label, onFiles}
    dropzone: function (opts) {
      var wrap = TK.el(
        '<div class="dropzone" tabindex="0" role="button" aria-label="Choose or drop files">' +
        '<div class="dz-icon">📥</div>' +
        '<div class="dz-label">' + TK.esc(opts.label || "Drop files here or click to choose") + "</div>" +
        '<div class="dz-sub">Processed locally — nothing is uploaded.</div>' +
        '<input type="file" hidden' + (opts.multiple ? " multiple" : "") +
        (opts.accept ? ' accept="' + TK.esc(opts.accept) + '"' : "") + ">" +
        "</div>"
      );
      var input = wrap.querySelector("input");
      wrap.addEventListener("click", function () { input.click(); });
      wrap.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
      input.addEventListener("change", function () {
        if (input.files.length) opts.onFiles(Array.prototype.slice.call(input.files));
        input.value = "";
      });
      ["dragenter", "dragover"].forEach(function (ev) {
        wrap.addEventListener(ev, function (e) { e.preventDefault(); wrap.classList.add("dragover"); });
      });
      ["dragleave", "drop"].forEach(function (ev) {
        wrap.addEventListener(ev, function (e) { e.preventDefault(); wrap.classList.remove("dragover"); });
      });
      wrap.addEventListener("drop", function (e) {
        var files = Array.prototype.slice.call(e.dataTransfer.files);
        if (files.length) opts.onFiles(files);
      });
      return wrap;
    },

    // Scaffold for text-in/text-out tools.
    // opts: {inLabel, outLabel, placeholder, rows, actions:[{label, run(text)->text|{out,note}}], live}
    textTool: function (root, opts) {
      var wrap = TK.el(
        '<div class="texttool">' +
        '<label class="fld"><span>' + TK.esc(opts.inLabel || "Your text") + "</span>" +
        '<textarea class="ta-in" rows="' + (opts.rows || 9) + '" placeholder="' + TK.esc(opts.placeholder || "Type or paste here…") + '"></textarea></label>' +
        '<div class="btn-row acts"></div>' +
        '<label class="fld"><span>' + TK.esc(opts.outLabel || "Result") + "</span>" +
        '<textarea class="ta-out" rows="' + (opts.rows || 9) + '" readonly placeholder="Your result will appear here"></textarea></label>' +
        '<div class="btn-row"><button type="button" class="btn ghost act-copy">Copy result</button>' +
        '<button type="button" class="btn ghost act-dl">Download .txt</button>' +
        '<span class="note"></span></div>' +
        "</div>"
      );
      var inEl = wrap.querySelector(".ta-in");
      var outEl = wrap.querySelector(".ta-out");
      var note = wrap.querySelector(".note");
      var acts = wrap.querySelector(".acts");
      function runAction(a) {
        try {
          var r = a.run(inEl.value);
          if (typeof r === "string") { outEl.value = r; note.textContent = ""; }
          else { outEl.value = r.out || ""; note.textContent = r.note || ""; }
        } catch (err) {
          outEl.value = "";
          note.textContent = "⚠ " + err.message;
        }
      }
      (opts.actions || []).forEach(function (a, idx) {
        var b = TK.el('<button type="button" class="btn' + (idx === 0 ? " primary" : "") + '">' + TK.esc(a.label) + "</button>");
        b.addEventListener("click", function () { runAction(a); });
        acts.appendChild(b);
      });
      if (opts.live && opts.actions && opts.actions.length) {
        inEl.addEventListener("input", function () { runAction(opts.actions[0]); });
      }
      wrap.querySelector(".act-copy").addEventListener("click", function () {
        if (!outEl.value) return;
        navigator.clipboard && navigator.clipboard.writeText(outEl.value);
        TK.toast("Copied to clipboard");
      });
      wrap.querySelector(".act-dl").addEventListener("click", function () {
        if (outEl.value) TK.downloadText(outEl.value, (opts.fileName || "toolkaro-result") + ".txt");
      });
      root.appendChild(wrap);
      return { input: inEl, output: outEl, runFirst: function () { if (opts.actions && opts.actions.length) runAction(opts.actions[0]); } };
    },

    // Scaffold for calculator tools: fields config + live compute.
    // fields: [{id,label,type:'number'|'date'|'select',def,options,min,step}]
    // compute(values) -> HTML string for the result box.
    calcTool: function (root, fields, compute) {
      var form = TK.el('<div class="calc"><div class="calc-fields"></div><div class="calc-result" aria-live="polite"></div></div>');
      var fieldsWrap = form.querySelector(".calc-fields");
      var result = form.querySelector(".calc-result");
      var inputs = {};
      fields.forEach(function (f) {
        var fld;
        if (f.type === "select") {
          fld = TK.el('<label class="fld"><span>' + TK.esc(f.label) + '</span><select id="cf-' + f.id + '">' +
            f.options.map(function (o) { return '<option value="' + TK.esc(o.v) + '"' + (String(f.def) === String(o.v) ? " selected" : "") + ">" + TK.esc(o.t) + "</option>"; }).join("") + "</select></label>");
        } else {
          fld = TK.el('<label class="fld"><span>' + TK.esc(f.label) + '</span><input id="cf-' + f.id + '" type="' + (f.type || "number") + '" value="' + TK.esc(f.def == null ? "" : f.def) + '"' +
            (f.min != null ? ' min="' + f.min + '"' : "") + (f.step != null ? ' step="' + f.step + '"' : "") + "></label>");
        }
        fieldsWrap.appendChild(fld);
        inputs[f.id] = fld.querySelector("input,select");
      });
      function update() {
        var vals = {};
        Object.keys(inputs).forEach(function (k) {
          var f = fields.filter(function (x) { return x.id === k; })[0];
          vals[k] = f.type === "select" || f.type === "date" ? inputs[k].value : parseFloat(inputs[k].value);
        });
        try { result.innerHTML = compute(vals); }
        catch (e) { result.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
      }
      Object.keys(inputs).forEach(function (k) {
        inputs[k].addEventListener("input", update);
        inputs[k].addEventListener("change", update);
      });
      root.appendChild(form);
      update();
      return { inputs: inputs, update: update, result: result };
    },

    // Load an image file into an HTMLImageElement (object URL).
    loadImage: function (file) {
      return new Promise(function (resolve, reject) {
        var url = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () { resolve({ img: img, url: url }); };
        img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("Could not read that image.")); };
        img.src = url;
      });
    },

    canvasToBlob: function (canvas, type, quality) {
      return new Promise(function (resolve) { canvas.toBlob(resolve, type, quality); });
    },

    sha256: function (buffer) {
      return crypto.subtle.digest("SHA-256", buffer).then(function (h) {
        return Array.prototype.map.call(new Uint8Array(h), function (b) {
          return ("0" + b.toString(16)).slice(-2);
        }).join("");
      });
    }
  };

  window.TK = TK;
})();
