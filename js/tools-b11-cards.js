// ToolKaro Batch 11, Cluster 2 — poster, banner & card makers (social).
// Every tool: form fields -> live canvas render -> real PNG download.
// Pure logic (sizeFor, wrapText, tagGrid, labelGrid, parseTimetable) is the
// 3rd argument to TK.register so smoke tests can call it via logicOf.
(function () {
  "use strict";

  // ---------- Shared pure logic ----------
  var SIZES = {
    square: { w: 1080, h: 1080 },
    story: { w: 1080, h: 1920 },
    banner: { w: 1920, h: 1080 },
    a4: { w: 1240, h: 1754 }
  };
  function sizeFor(preset) {
    var s = SIZES[preset];
    if (!s) return { w: 1080, h: 1080 };
    return { w: s.w, h: s.h };
  }
  // Greedy word wrap by character count -> array of lines.
  function wrapText(text, maxChars) {
    var words = String(text == null ? "" : text).split(/\s+/).filter(Boolean);
    var lines = [], cur = "";
    words.forEach(function (word) {
      var test = cur ? cur + " " + word : word;
      if (test.length > maxChars && cur) { lines.push(cur); cur = word; }
      else cur = test;
    });
    if (cur) lines.push(cur);
    return lines;
  }
  function grid(sheetW, sheetH, cellW, cellH, gap) {
    var cols = Math.max(0, Math.floor((sheetW + gap) / (cellW + gap)));
    var rows = Math.max(0, Math.floor((sheetH + gap) / (cellH + gap)));
    return { cols: cols, rows: rows, perSheet: cols * rows };
  }
  function tagGrid(sheetW, sheetH, tagW, tagH, gap) { return grid(sheetW, sheetH, tagW, tagH, gap); }
  function labelGrid(sheetW, sheetH, labelW, labelH, gap) { return grid(sheetW, sheetH, labelW, labelH, gap); }
  function parseTimetable(text) {
    var rows = String(text == null ? "" : text).split(/\r?\n/)
      .map(function (line) { return line.trim(); })
      .filter(Boolean)
      .map(function (line) {
        return line.split("|").map(function (c) { return c.trim(); });
      });
    var cols = 0;
    rows.forEach(function (r) { if (r.length > cols) cols = r.length; });
    return { rows: rows, cols: cols };
  }
  function sharedLogic(extra) {
    var o = { sizeFor: sizeFor, wrapText: wrapText, sizes: SIZES };
    if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
    return o;
  }

  // ---------- Canvas text helpers (wrap via wrapText logic) ----------
  var SERIF = "Georgia, 'Times New Roman', serif";
  var SANS = "Arial, Helvetica, sans-serif";
  function linesFor(g, text, maxWidth, font) {
    g.font = font;
    var avg = g.measureText("abcdefghijklmnopqrstuvwxyz ").width / 27 || 10;
    var maxChars = Math.max(4, Math.floor(maxWidth / avg));
    return wrapText(text, maxChars);
  }
  // Draw wrapped, centred text starting at y; returns the y after the block.
  function drawBlock(g, text, cx, y, maxWidth, font, lineHeight, color, maxLines) {
    var lines = linesFor(g, text, maxWidth, font);
    if (maxLines) lines = lines.slice(0, maxLines);
    g.font = font; g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "alphabetic";
    lines.forEach(function (line) { g.fillText(line, cx, y); y += lineHeight; });
    return y;
  }
  // Draw wrapped text left-aligned inside a box, shrinking the font until it fits.
  function drawBoxed(g, text, x, y, w, h, baseSize, color, weight) {
    var size = baseSize;
    while (size > 12) {
      var font = (weight || "400") + " " + size + "px " + SANS;
      var lines = linesFor(g, text, w, font);
      if (lines.length * size * 1.3 <= h) break;
      size -= 2;
    }
    g.font = (weight || "400") + " " + size + "px " + SANS;
    g.fillStyle = color; g.textAlign = "left";
    var lines2 = linesFor(g, text, w, g.font);
    var ly = y + size;
    lines2.forEach(function (line) {
      if (ly <= y + h) g.fillText(line, x, ly);
      ly += size * 1.3;
    });
  }
  function fitSize(g, text, maxWidth, startSize, weight, family) {
    var size = startSize;
    while (size > 16) {
      g.font = weight + " " + size + "px " + family;
      var lines = linesFor(g, text, maxWidth, g.font);
      var ok = true;
      lines.forEach(function (l) { if (g.measureText(l).width > maxWidth) ok = false; });
      if (ok) return size;
      size -= 4;
    }
    return size;
  }

  // ---------- Generic single-canvas maker ----------
  // cfg: {fields, size: fn(vals)->{w,h} | fixed {w,h}, draw(g,w,h,vals), filename, note, validate}
  function maker(root, cfg) {
    var fieldsHtml = cfg.fields.map(function (f) {
      if (f.type === "textarea") {
        return '<label class="fld"><span>' + TK.esc(f.label) + '</span><textarea class="' + f.id + '" rows="' + (f.rows || 3) + '">' + TK.esc(f.def || "") + "</textarea></label>";
      }
      if (f.type === "select") {
        return '<label class="fld inline"><span>' + TK.esc(f.label) + '</span><select class="' + f.id + '">' +
          f.options.map(function (o) { return '<option value="' + TK.esc(o.v) + '"' + (String(f.def) === String(o.v) ? " selected" : "") + ">" + TK.esc(o.t) + "</option>"; }).join("") + "</select></label>";
      }
      if (f.type === "color") {
        return '<label class="fld inline"><span>' + TK.esc(f.label) + '</span><input type="color" class="' + f.id + '" value="' + TK.esc(f.def || "#2F5D8A") + '"></label>';
      }
      return '<label class="fld inline"><span>' + TK.esc(f.label) + '</span><input type="text" class="' + f.id + '" value="' + TK.esc(f.def || "") + '"></label>';
    }).join("");
    var wrap = TK.el('<div><div class="calc-fields">' + fieldsHtml + "</div>" +
      '<div class="btn-row"><button type="button" class="btn primary dl">Download PNG</button></div>' +
      '<p class="note warn"></p><div class="stage"></div>' +
      (cfg.note ? '<p class="note">' + TK.esc(cfg.note) + "</p>" : "") + "</div>");
    root.appendChild(wrap);
    var canvas = document.createElement("canvas");
    canvas.style.maxWidth = "100%"; canvas.style.display = "block"; canvas.style.borderRadius = "10px";
    wrap.querySelector(".stage").appendChild(canvas);
    function vals() {
      var v = {};
      cfg.fields.forEach(function (f) { v[f.id] = wrap.querySelector("." + f.id).value; });
      return v;
    }
    function render() {
      var v = vals();
      var size = typeof cfg.size === "function" ? cfg.size(v) : cfg.size;
      canvas.width = size.w; canvas.height = size.h;
      var g = canvas.getContext("2d");
      cfg.draw(g, size.w, size.h, v);
      wrap.querySelector(".warn").textContent = cfg.validate ? (cfg.validate(v) || "") : "";
      wrap.querySelector(".dl").textContent = "Download PNG (" + size.w + "×" + size.h + ")";
    }
    wrap.addEventListener("input", render);
    wrap.addEventListener("change", render);
    wrap.querySelector(".dl").addEventListener("click", function () {
      TK.canvasToBlob(canvas, "image/png").then(function (b) { if (b) TK.download(b, cfg.filename + ".png"); });
    });
    render();
    return wrap;
  }
  var SIZE_FIELD = {
    id: "size", label: "Size", type: "select", def: "a4",
    options: [
      { v: "a4", t: "A4 portrait · 1240×1754" },
      { v: "square", t: "Square · 1080×1080" },
      { v: "story", t: "Story · 1080×1920" },
      { v: "banner", t: "Banner · 1920×1080" }
    ]
  };
  function sizeField(def, opts) {
    var f = { id: "size", label: "Size", type: "select", def: def, options: opts };
    return f;
  }

  // ---------- 1. Science fair poster ----------
  TK.register("science-fair-poster-maker", function (root) {
    maker(root, {
      filename: "science-fair-poster",
      note: "A print-ready project poster: your aim, method, results and conclusion in four clear boxes.",
      fields: [
        { id: "title", label: "Project title", def: "Do Plants Grow Faster in Sunlight?" },
        { id: "subtitle", label: "Subtitle (name & class)", def: "By Aarav Sharma, Class 6B" },
        { id: "aim", label: "Aim", type: "textarea", rows: 2, def: "To find out whether a plant grows faster in direct sunlight or in shade." },
        { id: "method", label: "Method", type: "textarea", rows: 2, def: "We planted two identical bean seeds, kept one in sunlight and one in shade, and watered both equally for two weeks." },
        { id: "results", label: "Results", type: "textarea", rows: 2, def: "The sunlight plant grew 14 cm tall, while the shade plant grew only 6 cm and had paler leaves." },
        { id: "conclusion", label: "Conclusion", type: "textarea", rows: 2, def: "Plants grow faster in sunlight because they can make more food through photosynthesis." },
        { id: "accent", label: "Accent colour", type: "color", def: "#1E7A46" },
        sizeField("a4", [
          { v: "a4", t: "A4 portrait · 1240×1754" },
          { v: "square", t: "Square · 1080×1080" }
        ])
      ],
      size: function (v) { return sizeFor(v.size); },
      draw: function (g, w, h, v) {
        g.fillStyle = "#FFFFFF"; g.fillRect(0, 0, w, h);
        var bandH = Math.round(h * 0.17);
        g.fillStyle = v.accent; g.fillRect(0, 0, w, bandH);
        var tSize = fitSize(g, v.title || "My Science Project", w * 0.86, Math.round(bandH * 0.42), "800", SANS);
        var ty = drawBlock(g, v.title || "My Science Project", w / 2, bandH * 0.52, w * 0.86,
          "800 " + tSize + "px " + SANS, tSize * 1.15, "#FFFFFF", 2);
        if (v.subtitle) drawBlock(g, v.subtitle, w / 2, ty + 6, w * 0.86, "400 " + Math.round(bandH * 0.13) + "px " + SANS, bandH * 0.16, "#FFFFFF", 1);
        var sections = [["Aim", v.aim], ["Method", v.method], ["Results", v.results], ["Conclusion", v.conclusion]];
        var margin = Math.round(w * 0.05), gap = Math.round(w * 0.03);
        var gridY = bandH + gap, gridH = h - gridY - margin;
        var boxW = (w - margin * 2 - gap) / 2, boxH = (gridH - gap) / 2;
        sections.forEach(function (s, i) {
          var bx = margin + (i % 2) * (boxW + gap);
          var by = gridY + Math.floor(i / 2) * (boxH + gap);
          g.fillStyle = "#F6F8F6"; g.fillRect(bx, by, boxW, boxH);
          g.strokeStyle = v.accent; g.lineWidth = 4; g.strokeRect(bx, by, boxW, boxH);
          g.fillStyle = v.accent; g.fillRect(bx, by, boxW, Math.round(boxH * 0.16));
          g.font = "800 " + Math.round(boxH * 0.11) + "px " + SANS;
          g.fillStyle = "#FFFFFF"; g.textAlign = "left";
          g.fillText(s[0].toUpperCase(), bx + 22, by + Math.round(boxH * 0.125));
          drawBoxed(g, s[1] || "", bx + 22, by + Math.round(boxH * 0.16) + 14, boxW - 44, boxH * 0.78, Math.round(boxH * 0.105), "#263238");
        });
      }
    });
  }, sharedLogic());

  // ---------- 2. Quote poster ----------
  var QUOTE_THEMES = {
    cream: { bg: "#FAF3E3", fg: "#2B2118", accent: "#B7791F" },
    midnight: { bg: "#14122B", fg: "#FFFFFF", accent: "#FFC857" },
    forest: { bg: "#123524", fg: "#F2F7ED", accent: "#8FD14F" },
    rose: { bg: "#FFF1E6", fg: "#5B2333", accent: "#E4572E" }
  };
  TK.register("quote-poster-maker", function (root) {
    maker(root, {
      filename: "quote-poster",
      note: "A print poster with big, calm typography — made for classroom walls, notice boards and bedroom doors.",
      fields: [
        { id: "quote", label: "Quote", type: "textarea", rows: 3, def: "The beautiful thing about learning is that no one can take it away from you." },
        { id: "author", label: "Author", def: "B. B. King" },
        { id: "theme", label: "Colour theme", type: "select", def: "cream", options: [
          { v: "cream", t: "Cream & gold" }, { v: "midnight", t: "Midnight blue" },
          { v: "forest", t: "Deep green" }, { v: "rose", t: "Warm rose" }
        ] },
        sizeField("a4", [
          { v: "a4", t: "A4 portrait · 1240×1754" },
          { v: "square", t: "Square · 1080×1080" },
          { v: "story", t: "Story · 1080×1920" }
        ])
      ],
      size: function (v) { return sizeFor(v.size); },
      draw: function (g, w, h, v) {
        var t = QUOTE_THEMES[v.theme] || QUOTE_THEMES.cream;
        g.fillStyle = t.bg; g.fillRect(0, 0, w, h);
        var m = Math.round(w * 0.06);
        g.strokeStyle = t.accent; g.lineWidth = 6; g.strokeRect(m, m, w - m * 2, h - m * 2);
        g.lineWidth = 2; g.strokeRect(m + 16, m + 16, w - (m + 16) * 2, h - (m + 16) * 2);
        g.font = "700 " + Math.round(w * 0.16) + "px " + SERIF;
        g.fillStyle = t.accent; g.textAlign = "center";
        g.fillText("“", w / 2, h * 0.24);
        var qSize = fitSize(g, v.quote || "Your quote here", w * 0.78, Math.round(w * 0.075), "700", SERIF);
        var lines = linesFor(g, v.quote || "Your quote here", w * 0.78, "700 " + qSize + "px " + SERIF);
        var totalH = lines.length * qSize * 1.3;
        var y = (h - totalH) / 2 + qSize;
        g.font = "700 " + qSize + "px " + SERIF; g.fillStyle = t.fg;
        lines.forEach(function (line) { g.fillText(line, w / 2, y); y += qSize * 1.3; });
        g.fillStyle = t.accent; g.fillRect(w / 2 - 60, y + 10, 120, 5);
        if (v.author) drawBlock(g, "— " + v.author, w / 2, y + 70, w * 0.8, "italic 400 " + Math.round(w * 0.032) + "px " + SERIF, w * 0.04, t.fg, 2);
      }
    });
  }, sharedLogic());

  // ---------- 3. Event banner ----------
  TK.register("event-banner-maker", function (root) {
    maker(root, {
      filename: "event-banner",
      note: "A bold banner for a school fair, sports day, webinar or any event — sized for screens and social posts.",
      fields: [
        { id: "name", label: "Event name", def: "Annual Science & Robotics Fair" },
        { id: "date", label: "Date line", def: "Saturday, 20 December 2026 · 9 AM onwards" },
        { id: "venue", label: "Venue line", def: "Greenwood School Auditorium, Bengaluru" },
        { id: "accent", label: "Accent colour", type: "color", def: "#FF5C38" },
        sizeField("banner", [
          { v: "banner", t: "Banner · 1920×1080" },
          { v: "square", t: "Square · 1080×1080" },
          { v: "story", t: "Story · 1080×1920" }
        ])
      ],
      size: function (v) { return sizeFor(v.size); },
      draw: function (g, w, h, v) {
        g.fillStyle = "#17142B"; g.fillRect(0, 0, w, h);
        g.fillStyle = v.accent; g.fillRect(0, 0, w, Math.round(h * 0.035));
        g.fillRect(0, h - Math.round(h * 0.035), w, Math.round(h * 0.035));
        g.beginPath(); g.arc(w * 0.92, h * 0.16, h * 0.11, 0, Math.PI * 2);
        g.fillStyle = v.accent; g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1;
        g.beginPath(); g.arc(w * 0.06, h * 0.86, h * 0.08, 0, Math.PI * 2); g.fill();
        var nSize = fitSize(g, v.name || "Your Event", w * 0.84, Math.round(h * 0.17), "800", SANS);
        var y = drawBlock(g, v.name || "Your Event", w / 2, h * 0.42, w * 0.84, "800 " + nSize + "px " + SANS, nSize * 1.15, "#FFFFFF", 3);
        g.fillStyle = v.accent; g.fillRect(w / 2 - 90, y + 8, 180, 6);
        if (v.date) y = drawBlock(g, v.date, w / 2, y + Math.round(h * 0.11), w * 0.86, "700 " + Math.round(h * 0.052) + "px " + SANS, h * 0.065, "#FFD9CF", 2);
        if (v.venue) drawBlock(g, v.venue, w / 2, y + Math.round(h * 0.045), w * 0.86, "400 " + Math.round(h * 0.042) + "px " + SANS, h * 0.055, "#CFCBEA", 2);
      }
    });
  }, sharedLogic());

  // ---------- 4. Birthday card (1754×1240 landscape) ----------
  TK.register("birthday-card-maker", function (root) {
    maker(root, {
      filename: "birthday-card",
      size: { w: 1754, h: 1240 },
      note: "A landscape card (1754×1240) you can print or send as a picture. Leave the age blank if you prefer not to show it.",
      fields: [
        { id: "name", label: "Birthday person's name", def: "Priya" },
        { id: "age", label: "Age (optional)", def: "10" },
        { id: "message", label: "Message", type: "textarea", rows: 2, def: "Wishing you a year full of laughter, cake and wonderful surprises!" },
        { id: "theme", label: "Theme colour", type: "color", def: "#E4572E" }
      ],
      validate: function (v) { return v.name.trim() ? "" : "Add the birthday person's name so the card can greet them."; },
      draw: function (g, w, h, v) {
        g.fillStyle = "#FFFBF2"; g.fillRect(0, 0, w, h);
        g.strokeStyle = v.theme; g.lineWidth = 10; g.strokeRect(28, 28, w - 56, h - 56);
        // Balloons: circles + strings in both top corners.
        [[150, 150], [280, 105], [w - 150, 150], [w - 280, 105]].forEach(function (p, i) {
          g.beginPath(); g.arc(p[0], p[1], 62, 0, Math.PI * 2);
          g.fillStyle = i % 2 ? v.theme : "#F2A03D"; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1;
          g.beginPath(); g.moveTo(p[0], p[1] + 62); g.lineTo(p[0] + (i % 2 ? 16 : -16), p[1] + 190);
          g.strokeStyle = "#9A8F7A"; g.lineWidth = 3; g.stroke();
        });
        drawBlock(g, "Happy Birthday!", w / 2, h * 0.34, w * 0.8, "800 " + Math.round(h * 0.11) + "px " + SANS, h * 0.13, v.theme, 1);
        var name = v.name.trim() || "Your Name";
        var nSize = fitSize(g, name, w * 0.8, Math.round(h * 0.16), "800", SERIF);
        drawBlock(g, name, w / 2, h * 0.55, w * 0.8, "800 " + nSize + "px " + SERIF, nSize * 1.15, "#2B2118", 1);
        var age = String(v.age || "").trim();
        if (age) {
          g.beginPath(); g.arc(w / 2, h * 0.68, 58, 0, Math.PI * 2);
          g.fillStyle = v.theme; g.fill();
          g.font = "800 44px " + SANS; g.fillStyle = "#FFFFFF"; g.textAlign = "center";
          g.fillText(age, w / 2, h * 0.68 + 6);
          g.font = "700 22px " + SANS; g.fillText("YEARS YOUNG", w / 2, h * 0.68 + 32);
        }
        drawBlock(g, v.message || "", w / 2, h * 0.86, w * 0.72, "400 " + Math.round(h * 0.038) + "px " + SERIF, h * 0.05, "#5A4A3A", 3);
      }
    });
  }, sharedLogic());

  // ---------- 5. Thank-you card (1754×1240 landscape) ----------
  TK.register("thank-you-card-maker", function (root) {
    maker(root, {
      filename: "thank-you-card",
      size: { w: 1754, h: 1240 },
      note: "A landscape thank-you card (1754×1240) for teachers, friends, helpers and hosts.",
      fields: [
        { id: "recipient", label: "Who is it for?", def: "Mrs. Fernandes" },
        { id: "message", label: "Message", type: "textarea", rows: 3, def: "Thank you for guiding our class through the science project with so much patience. We could not have done it without you!" },
        { id: "sender", label: "From", def: "Class 6B" },
        { id: "theme", label: "Theme colour", type: "color", def: "#1E7A46" }
      ],
      validate: function (v) { return v.recipient.trim() ? "" : "Add who the card is for — it appears right under the greeting."; },
      draw: function (g, w, h, v) {
        g.fillStyle = "#FFFEF9"; g.fillRect(0, 0, w, h);
        g.strokeStyle = v.theme; g.lineWidth = 6; g.strokeRect(30, 30, w - 60, h - 60);
        g.lineWidth = 2; g.strokeRect(48, 48, w - 96, h - 96);
        drawBlock(g, "Thank You", w / 2, h * 0.3, w * 0.8, "700 " + Math.round(h * 0.13) + "px " + SERIF, h * 0.15, v.theme, 1);
        g.fillStyle = v.theme; g.fillRect(w / 2 - 70, h * 0.35, 140, 5);
        if (v.recipient.trim()) drawBlock(g, "Dear " + v.recipient.trim() + ",", w / 2, h * 0.47, w * 0.8, "italic 400 " + Math.round(h * 0.045) + "px " + SERIF, h * 0.055, "#3A3A3A", 1);
        drawBlock(g, v.message || "", w / 2, h * 0.58, w * 0.7, "400 " + Math.round(h * 0.04) + "px " + SERIF, h * 0.055, "#3A3A3A", 5);
        if (v.sender.trim()) drawBlock(g, "With gratitude, " + v.sender.trim(), w / 2, h * 0.88, w * 0.8, "italic 700 " + Math.round(h * 0.04) + "px " + SERIF, h * 0.05, v.theme, 1);
      }
    });
  }, sharedLogic());

  // ---------- 6. Invitation card (1240×1754 portrait) ----------
  TK.register("invitation-card-maker", function (root) {
    maker(root, {
      filename: "invitation-card",
      size: { w: 1240, h: 1754 },
      note: "A portrait invitation card (1240×1754) for parties, school events, openings and get-togethers.",
      fields: [
        { id: "event", label: "Event", def: "Aarav's 10th Birthday Party" },
        { id: "date", label: "Date", def: "Sunday, 28 December 2026" },
        { id: "time", label: "Time", def: "4:00 PM to 7:00 PM" },
        { id: "venue", label: "Venue", def: "Community Hall, MG Road, Bengaluru" },
        { id: "host", label: "Hosted by", def: "The Sharma Family" },
        { id: "theme", label: "Theme colour", type: "color", def: "#8A5A18" }
      ],
      validate: function (v) { return v.event.trim() ? "" : "Add the event name — it is the headline of the invitation."; },
      draw: function (g, w, h, v) {
        g.fillStyle = "#FDF9F0"; g.fillRect(0, 0, w, h);
        g.strokeStyle = v.theme; g.lineWidth = 8; g.strokeRect(34, 34, w - 68, h - 68);
        g.lineWidth = 2; g.strokeRect(56, 56, w - 112, h - 112);
        drawBlock(g, "YOU ARE INVITED", w / 2, h * 0.17, w * 0.8, "700 " + Math.round(w * 0.042) + "px " + SANS, w * 0.05, v.theme, 1);
        var eSize = fitSize(g, v.event || "Your Event", w * 0.8, Math.round(w * 0.095), "700", SERIF);
        var y = drawBlock(g, v.event || "Your Event", w / 2, h * 0.3, w * 0.8, "700 " + eSize + "px " + SERIF, eSize * 1.2, "#2B2118", 3);
        var dy = y + h * 0.03;
        g.fillStyle = v.theme; g.fillRect(w * 0.3, dy, w * 0.4, 4);
        g.beginPath(); g.arc(w / 2, dy + 2, 10, 0, Math.PI * 2); g.fill();
        var details = [];
        if (v.date.trim()) details.push(v.date.trim());
        if (v.time.trim()) details.push(v.time.trim());
        if (v.venue.trim()) details.push(v.venue.trim());
        var yy = dy + h * 0.07;
        details.forEach(function (d) {
          yy = drawBlock(g, d, w / 2, yy, w * 0.78, "400 " + Math.round(w * 0.042) + "px " + SERIF, w * 0.055, "#3A3A3A", 2);
          yy += h * 0.012;
        });
        if (v.host.trim()) drawBlock(g, "Hosted by " + v.host.trim(), w / 2, h * 0.9, w * 0.8, "italic 700 " + Math.round(w * 0.038) + "px " + SERIF, w * 0.05, v.theme, 2);
      }
    });
  }, sharedLogic());

  // ---------- Sheet makers (name tags & classroom labels) ----------
  function sheetMaker(root, cfg) {
    var wrap = TK.el('<div><label class="fld"><span>' + TK.esc(cfg.listLabel) + '</span><textarea class="items" rows="6">' + TK.esc(cfg.defItems) + "</textarea></label>" +
      '<div class="btn-row"><label class="fld inline"><span>Accent colour</span><input type="color" class="accent" value="' + TK.esc(cfg.defAccent) + '"></label>' +
      '<button type="button" class="btn primary dl">Download PNG sheet(s)</button></div>' +
      '<p class="note warn"></p><div class="stage"></div><p class="note">' + TK.esc(cfg.note) + "</p></div>");
    root.appendChild(wrap);
    var canvases = [];
    function render() {
      var items = wrap.querySelector(".items").value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      var warn = wrap.querySelector(".warn");
      var stage = wrap.querySelector(".stage");
      stage.innerHTML = ""; canvases = [];
      if (!items.length) {
        warn.textContent = cfg.emptyMsg;
        return;
      }
      warn.textContent = items.length + " item(s) · " + cfg.grid.perSheet + " per A4 sheet · " + Math.ceil(items.length / cfg.grid.perSheet) + " sheet(s).";
      var accent = wrap.querySelector(".accent").value;
      for (var start = 0; start < items.length; start += cfg.grid.perSheet) {
        var canvas = document.createElement("canvas");
        canvas.width = 2480; canvas.height = 3508;
        canvas.style.maxWidth = "100%"; canvas.style.display = "block"; canvas.style.marginBottom = "14px"; canvas.style.border = "1px solid #ddd";
        var g = canvas.getContext("2d");
        g.fillStyle = "#FFFFFF"; g.fillRect(0, 0, 2480, 3508);
        var page = items.slice(start, start + cfg.grid.perSheet);
        page.forEach(function (item, i) {
          var col = i % cfg.grid.cols, row = Math.floor(i / cfg.grid.cols);
          var x = cfg.gap + col * (cfg.cellW + cfg.gap);
          var y = cfg.gap + row * (cfg.cellH + cfg.gap);
          cfg.drawCell(g, x, y, cfg.cellW, cfg.cellH, item, accent);
        });
        stage.appendChild(canvas);
        canvases.push(canvas);
      }
    }
    wrap.addEventListener("input", render);
    wrap.addEventListener("change", render);
    wrap.querySelector(".dl").addEventListener("click", function () {
      if (!canvases.length) { TK.toast(cfg.emptyMsg); return; }
      canvases.forEach(function (c, i) {
        TK.canvasToBlob(c, "image/png").then(function (b) {
          if (b) TK.download(b, cfg.filename + (canvases.length > 1 ? "-sheet-" + (i + 1) : "") + ".png");
        });
      });
    });
    render();
    return wrap;
  }

  // ---------- 7. Name tags ----------
  var TAG = { w: 1011, h: 638, gap: 24 };
  TK.register("name-tag-maker", function (root) {
    sheetMaker(root, {
      filename: "name-tags",
      listLabel: "Names (one per line)",
      defItems: "Aarav Sharma\nPriya Nair\nRahul Verma\nSneha Kulkarni\nArjun Mehta\nKavya Reddy",
      defAccent: "#2F5D8A",
      emptyMsg: "Add at least one name, one per line, and your tag sheet will appear here.",
      note: "Prints an A4 sheet (2480×3508) of name tags at 300 dpi — cut along the borders. Extra names flow onto more sheets, and every sheet downloads as its own PNG.",
      cellW: TAG.w, cellH: TAG.h, gap: TAG.gap,
      grid: tagGrid(2480, 3508, TAG.w, TAG.h, TAG.gap),
      drawCell: function (g, x, y, w, h, name, accent) {
        g.strokeStyle = "#B9B9B9"; g.lineWidth = 3; g.strokeRect(x, y, w, h);
        g.fillStyle = accent; g.fillRect(x, y, w, Math.round(h * 0.3));
        g.font = "400 52px " + SANS; g.fillStyle = "#FFFFFF"; g.textAlign = "center";
        g.fillText("Hello, my name is", x + w / 2, y + Math.round(h * 0.19));
        var size = fitSize(g, name, w * 0.86, 130, "800", SANS);
        drawBlock(g, name, x + w / 2, y + Math.round(h * 0.68), w * 0.86, "800 " + size + "px " + SANS, size * 1.15, "#1D2733", 2);
      }
    });
  }, sharedLogic({ tagGrid: tagGrid }));

  // ---------- 8. Classroom labels ----------
  var LABEL = { w: 800, h: 500, gap: 20 };
  TK.register("classroom-label-maker", function (root) {
    sheetMaker(root, {
      filename: "classroom-labels",
      listLabel: "Labels (one per line)",
      defItems: "Pencils\nNotebooks\nArt Supplies\nReading Corner\nScience Kit\nWater Bottles",
      defAccent: "#B7791F",
      emptyMsg: "Add at least one label, one per line, and your label sheet will appear here.",
      note: "Prints an A4 sheet (2480×3508) of bordered labels at 300 dpi for shelves, boxes and trays — cut along the borders. Extra labels flow onto more sheets.",
      cellW: LABEL.w, cellH: LABEL.h, gap: LABEL.gap,
      grid: labelGrid(2480, 3508, LABEL.w, LABEL.h, LABEL.gap),
      drawCell: function (g, x, y, w, h, label, accent) {
        g.strokeStyle = accent; g.lineWidth = 6; g.strokeRect(x, y, w, h);
        g.fillStyle = accent; g.fillRect(x, y, 26, h);
        var size = fitSize(g, label, w * 0.8, 110, "800", SANS);
        var lines = linesFor(g, label, w * 0.8, "800 " + size + "px " + SANS);
        var ly = y + (h - lines.length * size * 1.2) / 2 + size;
        g.font = "800 " + size + "px " + SANS; g.fillStyle = "#263238"; g.textAlign = "center";
        lines.forEach(function (line) { g.fillText(line, x + w / 2 + 13, ly); ly += size * 1.2; });
      }
    });
  }, sharedLogic({ labelGrid: labelGrid }));

  // ---------- 9. Timetable poster ----------
  TK.register("timetable-poster-maker", function (root) {
    maker(root, {
      filename: "timetable-poster",
      size: { w: 1754, h: 1240 },
      note: "Type each row as: time | Monday | Tuesday | Wednesday | Thursday | Friday — the first row becomes the table heading.",
      fields: [
        { id: "title", label: "Title", def: "Class 6B — Weekly Timetable" },
        { id: "table", label: "Timetable rows (one per line, cells split by |)", type: "textarea", rows: 6,
          def: "Time | Mon | Tue | Wed | Thu | Fri\n9:00 | Maths | English | Maths | Science | Maths\n10:00 | English | Science | Hindi | Maths | English\n11:00 | Break | Break | Break | Break | Break\n11:30 | Science | Maths | English | Art | Games\n12:30 | Hindi | Social | Science | English | Hindi" },
        { id: "accent", label: "Accent colour", type: "color", def: "#2F5D8A" }
      ],
      validate: function (v) {
        var p = parseTimetable(v.table);
        return p.rows.length ? "" : "Add at least one timetable row, like: 9:00 | Maths | English | Science | Art | Games";
      },
      draw: function (g, w, h, v) {
        g.fillStyle = "#FFFFFF"; g.fillRect(0, 0, w, h);
        drawBlock(g, v.title || "Weekly Timetable", w / 2, 92, w * 0.9, "800 56px " + SANS, 64, "#1D2733", 1);
        var p = parseTimetable(v.table);
        if (!p.rows.length) {
          drawBlock(g, "Add timetable rows to see your poster.", w / 2, h / 2, w * 0.8, "400 36px " + SANS, 44, "#8A8A8A", 2);
          return;
        }
        var cols = p.cols;
        var tx = 50, ty = 130, tw = w - 100, th = h - ty - 50;
        var rowH = th / p.rows.length;
        var firstW = tw * 0.14, otherW = (tw - firstW) / Math.max(1, cols - 1);
        function colW(c) { return c === 0 ? firstW : otherW; }
        function colX(c) { var x = tx; for (var i = 0; i < c; i++) x += colW(i); return x; }
        p.rows.forEach(function (row, r) {
          var y = ty + r * rowH;
          g.fillStyle = r === 0 ? v.accent : (r % 2 ? "#FFFFFF" : "#EEF3F8");
          g.fillRect(tx, y, tw, rowH);
          g.strokeStyle = "#C9D4DF"; g.lineWidth = 2; g.strokeRect(tx, y, tw, rowH);
          for (var c = 0; c < cols; c++) {
            var cell = row[c] || "";
            var cx = colX(c), cw = colW(c);
            g.strokeRect(cx, y, cw, rowH);
            var size = Math.min(34, Math.round(rowH * 0.36));
            var lines = linesFor(g, cell, cw - 16, (r === 0 ? "800 " : "400 ") + size + "px " + SANS).slice(0, 3);
            g.font = (r === 0 ? "800 " : "400 ") + size + "px " + SANS;
            g.fillStyle = r === 0 ? "#FFFFFF" : "#263238"; g.textAlign = "center";
            var ly = y + (rowH - lines.length * size * 1.2) / 2 + size;
            lines.forEach(function (line) { g.fillText(line, cx + cw / 2, ly); ly += size * 1.2; });
          }
        });
      }
    });
  }, sharedLogic({ parseTimetable: parseTimetable }));

  // ---------- 10. Motivational quote image (square social, gradient) ----------
  var GRADIENTS = {
    sunrise: ["#7A1E3F", "#E4572E", "#F2A03D"],
    ocean: ["#0B3954", "#16697A", "#489FB5"],
    forest: ["#0E2A1D", "#1E7A46", "#5FA86F"],
    royal: ["#1D1033", "#41295A", "#7B4B94"]
  };
  TK.register("motivational-quote-image-maker", function (root) {
    maker(root, {
      filename: "motivational-quote",
      size: { w: 1080, h: 1080 },
      note: "A square 1080×1080 image for social media: your quote in big type over a rich gradient, with an optional hashtag line.",
      fields: [
        { id: "quote", label: "Quote", type: "textarea", rows: 3, def: "Small steps every day beat big plans that never start." },
        { id: "author", label: "Author (optional)", def: "" },
        { id: "hashtags", label: "Hashtag line (optional)", def: "#MondayMotivation #KeepGoing" },
        { id: "theme", label: "Gradient", type: "select", def: "sunrise", options: [
          { v: "sunrise", t: "Sunrise" }, { v: "ocean", t: "Ocean" },
          { v: "forest", t: "Forest" }, { v: "royal", t: "Royal purple" }
        ] }
      ],
      draw: function (g, w, h, v) {
        var cols = GRADIENTS[v.theme] || GRADIENTS.sunrise;
        var grad = null;
        try {
          grad = g.createLinearGradient(0, 0, w, h);
          cols.forEach(function (c, i) { grad.addColorStop(i / (cols.length - 1), c); });
        } catch (e) { grad = null; }
        g.fillStyle = grad || cols[0]; g.fillRect(0, 0, w, h);
        g.strokeStyle = "rgba(255,255,255,0.55)"; g.lineWidth = 3;
        g.strokeRect(36, 36, w - 72, h - 72);
        g.font = "700 150px " + SERIF; g.fillStyle = "rgba(255,255,255,0.75)"; g.textAlign = "center";
        g.fillText("“", w / 2, 220);
        var qSize = fitSize(g, v.quote || "Your quote here", w * 0.8, 74, "800", SANS);
        var lines = linesFor(g, v.quote || "Your quote here", w * 0.8, "800 " + qSize + "px " + SANS);
        var totalH = lines.length * qSize * 1.25;
        var y = (h - totalH) / 2 + qSize - 30;
        g.font = "800 " + qSize + "px " + SANS; g.fillStyle = "#FFFFFF";
        lines.forEach(function (line) { g.fillText(line, w / 2, y); y += qSize * 1.25; });
        if (v.author.trim()) drawBlock(g, "— " + v.author.trim(), w / 2, y + 44, w * 0.8, "italic 400 34px " + SERIF, 42, "#FFFFFF", 1);
        if (v.hashtags.trim()) drawBlock(g, v.hashtags.trim(), w / 2, h - 78, w * 0.84, "700 32px " + SANS, 40, "rgba(255,255,255,0.92)", 2);
      }
    });
  }, sharedLogic());
})();
