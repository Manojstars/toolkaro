// ToolKaro Batch 11 — Cluster 4: Charts & diagrams (design).
// Data or text in -> a chart drawn on a canvas -> a real PNG download.
// All pure logic is exposed as the third argument to TK.register
// (callable itself, with every helper attached as a property), so
// smoke tests can call it via logicOf without driving the UI.
// Original code, no external assets.
(function () {
  "use strict";

  var PALETTE = ["#2563eb", "#dc2626", "#059669", "#d97706", "#7c3aed", "#0891b2", "#db2777", "#65a30d", "#4f46e5", "#ea580c", "#0d9488", "#9333ea"];
  var INK = "#1f2937";
  var MUTED = "#6b7280";
  var GRID = "#e5e7eb";
  var PAPER = "#ffffff";

  /* ================= shared pure logic ================= */

  // Lines "Label, value" -> [{label, value}]. Blank lines are skipped.
  // A bad line throws an error naming its (1-based) line number.
  function parseData(text) {
    if (text == null) throw new Error("Type or paste your data first — one line per item, like 'Apples, 40'.");
    var lines = String(text).split(/\r?\n/);
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i];
      if (!raw.trim()) continue;
      var lineNo = i + 1;
      var cut = raw.lastIndexOf(",");
      if (cut === -1) {
        throw new Error("Line " + lineNo + " (\"" + raw.trim() + "\") is not in the form 'Label, value' — add a comma and a number, for example 'Apples, 40'.");
      }
      var label = raw.slice(0, cut).trim();
      var valText = raw.slice(cut + 1).trim();
      var value = Number(valText);
      if (!label) throw new Error("Line " + lineNo + " has no label before the comma — give it a name, for example 'Apples, 40'.");
      if (valText === "" || !isFinite(value)) {
        throw new Error("Line " + lineNo + " (\"" + raw.trim() + "\") does not end with a number — write it like 'Label, 40'.");
      }
      out.push({ label: label, value: value });
    }
    if (!out.length) throw new Error("No data found — add at least one line like 'Apples, 40'.");
    return out;
  }

  // Heights proportional to the largest value. When the data contains
  // negatives, heights are signed (scaled by the largest absolute
  // value) so negative bars can be drawn below the zero baseline.
  function barScale(values, maxPx) {
    if (!values || !values.length) return [];
    var max = Math.max.apply(null, values), min = Math.min.apply(null, values);
    if (!isFinite(max) || !isFinite(min)) throw new Error("The values must be numbers.");
    if (min < 0) {
      var absMax = Math.max(Math.abs(max), Math.abs(min));
      if (!absMax) return values.map(function () { return 0; });
      return values.map(function (v) { return v / absMax * maxPx; });
    }
    if (max <= 0) return values.map(function () { return 0; });
    return values.map(function (v) { return v / max * maxPx; });
  }

  // [{pct, start, end}] with angles in degrees, starting at 0.
  function pieSlices(values) {
    if (!values || !values.length) throw new Error("Add at least one value for the pie chart.");
    var total = 0, i;
    for (i = 0; i < values.length; i++) {
      if (!isFinite(values[i])) throw new Error("The values must be numbers.");
      if (values[i] < 0) throw new Error("Pie chart values cannot be negative.");
      total += values[i];
    }
    if (total <= 0) throw new Error("The values add up to zero — the pie chart needs a positive total.");
    var angle = 0;
    return values.map(function (v) {
      var pct = v / total * 100;
      var start = angle;
      angle += pct / 100 * 360;
      return { pct: pct, start: start, end: angle };
    });
  }

  // Points scaled against BOTH min and max, so negative values stay
  // inside the plot: y = pad + (1 - (v-min)/(max-min)) * innerH.
  function linePoints(values, w, h, pad) {
    if (!values || !values.length) return [];
    var max = Math.max.apply(null, values), min = Math.min.apply(null, values);
    var innerW = w - pad * 2, innerH = h - pad * 2;
    var range = max - min;
    return values.map(function (v, i) {
      var x = values.length === 1 ? pad + innerW / 2 : pad + innerW * i / (values.length - 1);
      var y = range > 0 ? pad + (1 - (v - min) / range) * innerH : pad + innerH / 2;
      return { x: x, y: y };
    });
  }
  // Zero-baseline y (in linePoints coordinates) for mixed data.
  function lineZeroY(values, h, pad) {
    var max = Math.max.apply(null, values), min = Math.min.apply(null, values);
    if (min >= 0 || max <= 0 || max === min) return null;
    var innerH = h - pad * 2;
    return pad + (1 - (0 - min) / (max - min)) * innerH;
  }

  // One step per line: "? " decision diamond, "! " start/end oval, plain = process box.
  // A line INDENTED under a decision is that decision's No branch: the
  // decision's Yes path continues with the next unindented step, the No
  // step is drawn in a side box, and its flow rejoins after the Yes step.
  function parseSteps(text) {
    if (text == null) throw new Error("Type your steps first — one step per line.");
    var lines = String(text).split(/\r?\n/);
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var rawLine = lines[i];
      if (!rawLine.trim()) continue;
      var indented = indentLevel(rawLine) > 0;
      var raw = rawLine.trim();
      var shape = "process", body = raw;
      if (raw === "?" || raw.indexOf("? ") === 0) { shape = "decision"; body = raw.slice(1).trim(); }
      else if (raw === "!" || raw.indexOf("! ") === 0) { shape = "startend"; body = raw.slice(1).trim(); }
      if (!body) throw new Error("Line " + (i + 1) + " has a shape marker but no words — write the step after the marker.");
      if (indented && out.length && out[out.length - 1].shape === "decision" && !out[out.length - 1].noText) {
        out[out.length - 1].noText = body;
        continue;
      }
      out.push({ text: body, shape: shape });
    }
    if (!out.length) throw new Error("No steps found — add at least one step, one per line.");
    return out;
  }
  function flowLayout(steps) {
    var hasBranch = (steps || []).some(function (st) { return st.noText; });
    return { width: hasBranch ? 1060 : 760, height: 96 + (steps || []).length * 118, hasBranch: hasBranch };
  }

  function vennCalc(a, b, both) {
    a = Number(a); b = Number(b); both = Number(both);
    if (!isFinite(a) || !isFinite(b) || !isFinite(both)) throw new Error("Enter numbers for both sets and the overlap.");
    if (a < 0 || b < 0 || both < 0) throw new Error("Counts cannot be negative.");
    if (both > Math.min(a, b)) throw new Error("The overlap (" + both + ") cannot be bigger than the smaller set (" + Math.min(a, b) + ") — check the three numbers.");
    return { onlyA: a - both, onlyB: b - both, both: both, union: a + b - both };
  }

  // Greedy horizontal label placement: sorted by x, each label is
  // pushed right until it clears the previous one by minGap. Returns
  // the label x for each input x (same order).
  function resolveLabelXs(xs, minGap, lo, hi) {
    var order = xs.map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) { return a.x - b.x; });
    var out = new Array(xs.length), last = -Infinity;
    order.forEach(function (o) {
      var lx = Math.max(o.x, last + minGap);
      if (hi != null) lx = Math.min(lx, hi);
      out[o.i] = lx; last = lx;
    });
    return out;
  }
  function timelineX(year, minYear, maxYear, w, pad) {
    if (maxYear === minYear) return w / 2;
    return pad + (year - minYear) / (maxYear - minYear) * (w - pad * 2);
  }

  // Lines "year | label" -> [{year, label}] sorted by year.
  function parseEvents(text) {
    if (text == null) throw new Error("Type your events first — one per line, like '1969 | First Moon landing'.");
    var lines = String(text).split(/\r?\n/);
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i];
      if (!raw.trim()) continue;
      var lineNo = i + 1;
      var cut = raw.indexOf("|");
      if (cut === -1) throw new Error("Line " + lineNo + " (\"" + raw.trim() + "\") is not in the form 'year | event' — add a | between the year and the event.");
      var year = Number(raw.slice(0, cut).trim());
      var label = raw.slice(cut + 1).trim();
      if (!isFinite(year)) throw new Error("Line " + lineNo + " does not start with a year — write it like '1969 | First Moon landing'.");
      if (!label) throw new Error("Line " + lineNo + " has a year but no event — write what happened after the |.");
      out.push({ year: year, label: label });
    }
    if (!out.length) throw new Error("No events found — add at least one line like '1969 | First Moon landing'.");
    out.sort(function (p, q) { return p.year - q.year; });
    return out;
  }

  // Indentation helpers shared by the mind map and the org chart.
  function indentLevel(raw) {
    var m = raw.match(/^[\t ]*/);
    var lead = m ? m[0] : "";
    var spaces = 0;
    for (var i = 0; i < lead.length; i++) spaces += lead.charAt(i) === "\t" ? 2 : 1;
    return Math.floor(spaces / 2);
  }

  // First line = centre; 2-space indent levels: level 1 = branches,
  // level 2 (or deeper) = children of the most recent branch.
  function parseMindMap(text) {
    if (text == null) throw new Error("Type your mind map first — the centre idea on the first line.");
    var lines = String(text).split(/\r?\n/);
    var centre = null, branches = [];
    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i];
      if (!raw.trim()) continue;
      var label = raw.trim();
      if (centre === null) { centre = label; continue; }
      var level = indentLevel(raw);
      if (level <= 0) level = 1;
      if (level === 1 || !branches.length) branches.push({ label: label, children: [] });
      else branches[branches.length - 1].children.push(label);
    }
    if (centre === null) throw new Error("No centre idea found — put the main idea on the first line.");
    if (!branches.length) throw new Error("Add at least one branch — type it on the next line, indented by two spaces.");
    return { centre: centre, branches: branches };
  }

  // Indented text hierarchy -> nested {label, children}.
  function parseOrg(text) {
    if (text == null) throw new Error("Type your hierarchy first — the top person or team on the first line.");
    var lines = String(text).split(/\r?\n/);
    var root = null, stack = [];
    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i];
      if (!raw.trim()) continue;
      var node = { label: raw.trim(), children: [] };
      var level = indentLevel(raw);
      if (root === null) { root = node; stack = [node]; continue; }
      if (level <= 0) throw new Error("Line " + (i + 1) + " (\"" + node.label + "\") is not indented — only the first line sits at the top; indent everyone else by two spaces per level.");
      if (level > stack.length) level = stack.length; // clamp a jump of more than one level
      stack.length = level;
      stack[level - 1].children.push(node);
      stack[level] = node;
    }
    if (root === null) throw new Error("Nothing to draw — put the top person or team on the first line.");
    return root;
  }

  function countNodes(tree) {
    if (!tree) return 0;
    var n = 1;
    (tree.children || []).forEach(function (c) { n += countNodes(c); });
    return n;
  }

  function orgDepth(tree) {
    if (!tree || !tree.children || !tree.children.length) return 1;
    var d = 0;
    tree.children.forEach(function (c) { d = Math.max(d, orgDepth(c)); });
    return d + 1;
  }

  // Logic objects: callable (the headline function) + every helper attached.
  function makeLogic(main, extra) {
    var fn = function () { return main.apply(null, arguments); };
    Object.keys(extra).forEach(function (k) { fn[k] = extra[k]; });
    return fn;
  }
  var shared = { parseData: parseData, barScale: barScale, pieSlices: pieSlices, linePoints: linePoints, lineZeroY: lineZeroY, flowLayout: flowLayout, resolveLabelXs: resolveLabelXs, parseSteps: parseSteps, vennCalc: vennCalc, timelineX: timelineX, parseEvents: parseEvents, parseMindMap: parseMindMap, parseOrg: parseOrg, countNodes: countNodes, orgDepth: orgDepth, depth: orgDepth };

  /* ================= canvas helpers ================= */

  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  // Greedy word wrap by measured width; long words are hard-split.
  function wrapLines(ctx, text, maxWidth, maxLines) {
    var words = String(text == null ? "" : text).split(/\s+/).filter(Boolean);
    var lines = [], cur = "";
    function fits(s) { return ctx.measureText(s).width <= maxWidth; }
    words.forEach(function (word) {
      var w = word;
      while (!fits(w) && w.length > 1) { // split an over-long word
        var n = w.length - 1;
        while (n > 1 && !fits(w.slice(0, n))) n--;
        if (cur) { lines.push(cur); cur = ""; }
        lines.push(w.slice(0, n));
        w = w.slice(n);
      }
      var trial = cur ? cur + " " + w : w;
      if (fits(trial) || !cur) cur = trial;
      else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    if (!lines.length) lines = [""];
    if (maxLines && lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines - 1];
      while (last.length > 1 && !fits(last + "…")) last = last.slice(0, -1);
      lines[maxLines - 1] = last + "…";
    }
    return lines;
  }

  function truncateTo(ctx, text, maxWidth) {
    var s = String(text == null ? "" : text);
    if (ctx.measureText(s).width <= maxWidth) return s;
    while (s.length > 1 && ctx.measureText(s + "…").width > maxWidth) s = s.slice(0, -1);
    return s + "…";
  }

  function drawCentredLines(ctx, lines, cx, cy, lineHeight) {
    var startY = cy - (lines.length - 1) * lineHeight / 2;
    lines.forEach(function (ln, i) { ctx.fillText(ln, cx, startY + i * lineHeight); });
  }

  function drawTitle(ctx, title, w) {
    if (!title) return;
    ctx.fillStyle = INK;
    ctx.font = "bold 30px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(truncateTo(ctx, title, w - 48), w / 2, 36);
  }

  function arrowDown(ctx, x, y1, y2) {
    ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 6, y2 - 9); ctx.lineTo(x + 6, y2 - 9); ctx.lineTo(x, y2); ctx.closePath(); ctx.fill();
  }

  function downloadCanvas(canvas, id) {
    if (canvas.toBlob) {
      TK.canvasToBlob(canvas, "image/png").then(function (blob) {
        if (blob) TK.download(blob, id + ".png");
        else TK.toast("Could not make the PNG — try again.");
      });
    } else if (canvas.toDataURL) {
      var a = document.createElement("a");
      a.href = canvas.toDataURL("image/png"); a.download = id + ".png";
      document.body.appendChild(a); a.click(); a.remove();
    }
  }

  // Shared maker shell: fields + canvas + live redraw + PNG download.
  // config: {id, fieldsHtml, width, height, draw(ctx, canvas, wrap)}
  function maker(root, config) {
    var wrap = TK.el(
      '<div class="chartmaker">' +
      '<div class="calc-fields">' + config.fieldsHtml + "</div>" +
      '<div class="chart-stage" style="overflow:auto"></div>' +
      '<div class="btn-row"><button type="button" class="btn primary act-dl">Download PNG image</button>' +
      '<span class="note"></span></div>' +
      "</div>"
    );
    var canvas = document.createElement("canvas");
    canvas.width = config.width; canvas.height = config.height;
    canvas.style.maxWidth = "100%"; canvas.style.height = "auto";
    canvas.setAttribute("role", "img");
    wrap.querySelector(".chart-stage").appendChild(canvas);
    var note = wrap.querySelector(".note");
    var lastError = null;
    function redraw() {
      var ctx = canvas.getContext("2d");
      try {
        ctx.fillStyle = PAPER; ctx.fillRect(0, 0, canvas.width, canvas.height);
        config.draw(ctx, canvas, wrap);
        lastError = null; note.textContent = "";
      } catch (e) {
        lastError = e;
        ctx.fillStyle = PAPER; ctx.fillRect(0, 0, canvas.width, canvas.height);
        note.textContent = "⚠ " + e.message;
      }
    }
    wrap.querySelectorAll("input,select,textarea").forEach(function (el) {
      el.addEventListener("input", redraw); el.addEventListener("change", redraw);
    });
    wrap.querySelector(".act-dl").addEventListener("click", function () {
      redraw();
      if (lastError) { TK.toast("Fix the problem shown above first."); return; }
      downloadCanvas(canvas, config.id);
    });
    root.appendChild(wrap);
    redraw();
    return { wrap: wrap, canvas: canvas, redraw: redraw };
  }

  function field(label, inner) { return '<label class="fld"><span>' + TK.esc(label) + "</span>" + inner + "</label>"; }
  function textArea(cls, rows, value) { return '<textarea class="' + cls + '" rows="' + rows + '">' + TK.esc(value) + "</textarea>"; }
  function textInput(cls, value) { return '<input type="text" class="' + cls + '" value="' + TK.esc(value) + '">'; }
  function numInput(cls, value) { return '<input type="number" class="' + cls + '" value="' + value + '" step="any">'; }
  function colourInput(cls, value) { return '<input type="color" class="' + cls + '" value="' + value + '">'; }
  function get(wrap, cls) { return wrap.querySelector("." + cls).value; }

  var SAMPLE_DATA = "Apples, 40\nBananas, 65\nOranges, 30\nGrapes, 55\nMangoes, 80";

  /* ================= 1. Bar chart ================= */
  TK.register("bar-chart-image-maker", function (root) {
    maker(root, {
      id: "bar-chart-image-maker", width: 1000, height: 620,
      fieldsHtml:
        field("Chart title", textInput("f-title", "Fruit sold this week")) +
        field("Bar colour", colourInput("f-colour", "#2563eb")) +
        field("Data — one line per bar, as Label, value", textArea("f-data", 6, SAMPLE_DATA)),
      draw: function (ctx, canvas, wrap) {
        var data = parseData(get(wrap, "f-data"));
        var colour = get(wrap, "f-colour") || "#2563eb";
        drawTitle(ctx, get(wrap, "f-title").trim(), canvas.width);
        var left = 76, right = 24, top = 84, bottom = 96;
        var plotW = canvas.width - left - right, plotH = canvas.height - top - bottom;
        var values = data.map(function (d) { return d.value; });
        var max = Math.max.apply(null, values.concat([0]));
        var min = Math.min.apply(null, values.concat([0]));
        var span = max - min || 1;
        var heights = barScale(values, plotH);
        var baseY = top + plotH; // bottom of the plot = min value line
        var zeroY = top + plotH * (max / span);
        // Gridlines + y-axis values (min to max in 4 steps).
        ctx.font = "14px system-ui, sans-serif"; ctx.textBaseline = "middle";
        for (var g = 0; g <= 4; g++) {
          var gy = baseY - plotH * g / 4;
          ctx.strokeStyle = GRID; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(left, gy); ctx.lineTo(left + plotW, gy); ctx.stroke();
          ctx.fillStyle = MUTED; ctx.textAlign = "right";
          var gv = min + span * g / 4;
          ctx.fillText(String(Math.round(gv * 100) / 100), left - 8, gy);
        }
        if (min < 0) { // emphasised zero baseline
          ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(left, zeroY); ctx.lineTo(left + plotW, zeroY); ctx.stroke();
        }
        // Axes.
        ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(left, top - 6); ctx.lineTo(left, baseY); ctx.lineTo(left + plotW, baseY); ctx.stroke();
        var slot = plotW / data.length;
        var barW = Math.min(110, slot * 0.62);
        data.forEach(function (d, i) {
          var cx = left + slot * i + slot / 2;
          var hPx = Math.abs(d.value) / span * plotH;
          var yTop = d.value >= 0 ? zeroY - hPx : zeroY;
          ctx.fillStyle = colour;
          ctx.fillRect(cx - barW / 2, yTop, barW, hPx);
          ctx.fillStyle = INK; ctx.textAlign = "center"; ctx.font = "bold 16px system-ui, sans-serif";
          ctx.fillText(String(d.value), cx, d.value >= 0 ? yTop - 14 : yTop + hPx + 16);
          ctx.font = "15px system-ui, sans-serif"; ctx.fillStyle = INK;
          var lines = wrapLines(ctx, d.label, slot - 8, 2);
          lines.forEach(function (ln, li) { ctx.fillText(ln, cx, baseY + 18 + li * 19); });
        });
      }
    });
  }, makeLogic(parseData, Object.assign({}, shared, { barScale: barScale })));

  /* ================= 2. Pie chart ================= */
  TK.register("pie-chart-image-maker", function (root) {
    maker(root, {
      id: "pie-chart-image-maker", width: 1000, height: 620,
      fieldsHtml:
        field("Chart title", textInput("f-title", "How I spend my day")) +
        field("Data — one line per slice, as Label, value", textArea("f-data", 6, "Sleep, 8\nSchool, 6\nPlay, 4\nHomework, 3\nOther, 3")),
      draw: function (ctx, canvas, wrap) {
        var data = parseData(get(wrap, "f-data"));
        var values = data.map(function (d) { return d.value; });
        var slices = pieSlices(values);
        var total = values.reduce(function (s, v) { return s + v; }, 0);
        drawTitle(ctx, get(wrap, "f-title").trim(), canvas.width);
        var cx = 300, cy = 336, r = 218;
        slices.forEach(function (s, i) {
          if (s.end <= s.start) return;
          var a1 = (s.start - 90) * Math.PI / 180, a2 = (s.end - 90) * Math.PI / 180;
          ctx.fillStyle = PALETTE[i % PALETTE.length];
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a1, a2); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = PAPER; ctx.lineWidth = 3; ctx.stroke();
          if (s.pct >= 7) { // percentage label inside the slice
            var mid = (a1 + a2) / 2;
            ctx.fillStyle = "#ffffff"; ctx.font = "bold 17px system-ui, sans-serif";
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText((Math.round(s.pct * 10) / 10) + "%", cx + Math.cos(mid) * r * 0.62, cy + Math.sin(mid) * r * 0.62);
          }
        });
        // Legend.
        var lx = 580, ly = 130;
        ctx.textAlign = "left"; ctx.textBaseline = "middle";
        data.forEach(function (d, i) {
          var y = ly + i * 40;
          if (y > canvas.height - 30) return;
          ctx.fillStyle = PALETTE[i % PALETTE.length];
          ctx.fillRect(lx, y - 10, 20, 20);
          ctx.fillStyle = INK; ctx.font = "17px system-ui, sans-serif";
          var txt = d.label + " — " + d.value + " (" + (Math.round(slices[i].pct * 10) / 10) + "%)";
          ctx.fillText(truncateTo(ctx, txt, canvas.width - lx - 44), lx + 32, y);
        });
        ctx.fillStyle = MUTED; ctx.font = "15px system-ui, sans-serif";
        ctx.fillText("Total: " + total, lx, Math.min(canvas.height - 26, ly + data.length * 40 + 6));
      }
    });
  }, makeLogic(pieSlices, Object.assign({}, shared, { pieSlices: pieSlices })));

  /* ================= 3. Line chart ================= */
  TK.register("line-chart-image-maker", function (root) {
    maker(root, {
      id: "line-chart-image-maker", width: 1000, height: 620,
      fieldsHtml:
        field("Chart title", textInput("f-title", "Plant height each week")) +
        field("Line colour", colourInput("f-colour", "#059669")) +
        field("Data — one line per point, as Label, value (in order)", textArea("f-data", 6, "Week 1, 4\nWeek 2, 7\nWeek 3, 12\nWeek 4, 18\nWeek 5, 25\nWeek 6, 31")),
      draw: function (ctx, canvas, wrap) {
        var data = parseData(get(wrap, "f-data"));
        var colour = get(wrap, "f-colour") || "#059669";
        drawTitle(ctx, get(wrap, "f-title").trim(), canvas.width);
        var left = 76, right = 30, top = 84, bottom = 96;
        var plotW = canvas.width - left - right, plotH = canvas.height - top - bottom;
        var values = data.map(function (d) { return d.value; });
        var max = Math.max.apply(null, values);
        var min = Math.min.apply(null, values);
        var baseY = top + plotH;
        ctx.font = "14px system-ui, sans-serif"; ctx.textBaseline = "middle";
        for (var g = 0; g <= 4; g++) {
          var gy = baseY - plotH * g / 4;
          ctx.strokeStyle = GRID; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(left, gy); ctx.lineTo(left + plotW, gy); ctx.stroke();
          ctx.fillStyle = MUTED; ctx.textAlign = "right";
          ctx.fillText(String(Math.round((min + (max - min) * g / 4) * 100) / 100), left - 8, gy);
        }
        var zy = lineZeroY(values, plotH, 6);
        if (zy != null) {
          ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(left, top + zy); ctx.lineTo(left + plotW, top + zy); ctx.stroke();
          ctx.fillStyle = MUTED; ctx.textAlign = "left";
          ctx.fillText("0", left + 4, top + zy - 10);
        }
        ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(left, top - 6); ctx.lineTo(left, baseY); ctx.lineTo(left + plotW, baseY); ctx.stroke();
        var pts = linePoints(values, plotW, plotH, 6).map(function (p) { return { x: left + p.x, y: top + p.y }; });
        ctx.strokeStyle = colour; ctx.lineWidth = 3; ctx.lineJoin = "round";
        ctx.beginPath();
        pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
        ctx.stroke();
        pts.forEach(function (p, i) {
          ctx.fillStyle = colour;
          ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = PAPER;
          ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = INK; ctx.textAlign = "center"; ctx.font = "bold 15px system-ui, sans-serif";
          ctx.fillText(String(data[i].value), p.x, p.y - 18);
          ctx.font = "14px system-ui, sans-serif";
          var lines = wrapLines(ctx, data[i].label, Math.max(54, plotW / Math.max(1, data.length - 1 || 1)), 2);
          lines.forEach(function (ln, li) { ctx.fillText(ln, p.x, baseY + 18 + li * 18); });
        });
      }
    });
  }, makeLogic(linePoints, Object.assign({}, shared, { linePoints: linePoints })));

  /* ================= 4. Flowchart ================= */
  TK.register("flowchart-image-maker", function (root) {
    var stepsText = "! Start\nGet the marks\n? Marks 35 or more?\n  Write FAIL on the report\nWrite PASS on the report\n! End";
    var holder = TK.el('<div class="flow-holder"></div>');
    root.appendChild(holder);
    var currentText = stepsText, currentTitle = "Pass or fail flowchart";
    function build() {
      var steps;
      try { steps = parseSteps(currentText); } catch (e) { steps = parseSteps(stepsText); }
      var lay = flowLayout(steps);
      holder.innerHTML = "";
      maker(holder, {
        id: "flowchart-image-maker", width: lay.width, height: lay.height,
        fieldsHtml:
          field("Chart title", textInput("f-title", currentTitle)) +
          field("Steps — one per line. '! ' = start/end oval, '? ' = decision diamond, plain = process box. Indent a line under a decision to make it the decision's No branch (the next normal line is the Yes path)", textArea("f-steps", 7, currentText)),
        draw: function (ctx, canvas, wrap) {
          var steps2 = parseSteps(get(wrap, "f-steps"));
          drawTitle(ctx, get(wrap, "f-title").trim(), canvas.width);
          var cx = lay.hasBranch ? 330 : canvas.width / 2, boxW = 380, boxH = 70, gap = 48, y = 84;
          var sideX = cx + boxW / 2 + 170; // centre of the No-branch box
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          function drawShape(s, centreX, yy) {
            var cy = yy + boxH / 2;
            ctx.lineWidth = 2.5;
            if (s.shape === "decision") {
              ctx.fillStyle = "#fef3c7"; ctx.strokeStyle = "#d97706";
              ctx.beginPath();
              ctx.moveTo(centreX, yy); ctx.lineTo(centreX + boxW / 2, cy); ctx.lineTo(centreX, yy + boxH); ctx.lineTo(centreX - boxW / 2, cy);
              ctx.closePath(); ctx.fill(); ctx.stroke();
            } else if (s.shape === "startend") {
              ctx.fillStyle = "#dcfce7"; ctx.strokeStyle = "#059669";
              ctx.beginPath(); ctx.ellipse(centreX, cy, boxW / 2, boxH / 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            } else {
              ctx.fillStyle = "#dbeafe"; ctx.strokeStyle = "#2563eb";
              roundRectPath(ctx, centreX - boxW / 2, yy, boxW, boxH, 10); ctx.fill(); ctx.stroke();
            }
            ctx.fillStyle = INK; ctx.font = "17px system-ui, sans-serif";
            var maxW = s.shape === "decision" ? boxW * 0.52 : boxW - 36;
            drawCentredLines(ctx, wrapLines(ctx, s.text, maxW, 2), centreX, cy, 21);
          }
          steps2.forEach(function (st, i) {
            drawShape(st, cx, y);
            var cy = y + boxH / 2;
            if (st.noText) {
              // No branch: elbow out of the diamond's right vertex to a
              // side box level with the NEXT (Yes) step, then down to
              // rejoin the main line after the Yes step.
              var noY = y + boxH + gap;
              ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = 2;
              ctx.beginPath(); ctx.moveTo(cx + boxW / 2, cy); ctx.lineTo(sideX, cy); ctx.lineTo(sideX, noY); ctx.stroke();
              ctx.beginPath(); ctx.moveTo(sideX - 6, noY - 2); ctx.lineTo(sideX + 6, noY - 2); ctx.lineTo(sideX, noY + 7); ctx.closePath(); ctx.fill();
              ctx.font = "bold 15px system-ui, sans-serif"; ctx.fillStyle = "#b45309";
              ctx.fillText("No", (cx + boxW / 2 + sideX) / 2, cy - 14);
              drawShape({ text: st.noText, shape: "process" }, sideX, noY);
              // Rejoin elbow: side box bottom -> main line at the step after Yes.
              if (i + 2 < steps2.length) {
                var rejoinY = noY + boxH + gap;
                ctx.strokeStyle = INK; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(sideX, noY + boxH); ctx.lineTo(sideX, rejoinY + boxH / 2); ctx.lineTo(cx + 8, rejoinY + boxH / 2); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(cx + 8, rejoinY + boxH / 2 - 6); ctx.lineTo(cx + 8, rejoinY + boxH / 2 + 6); ctx.lineTo(cx - 2, rejoinY + boxH / 2); ctx.closePath(); ctx.fill();
              }
            }
            if (i < steps2.length - 1) {
              arrowDown(ctx, cx, y + boxH, y + boxH + gap);
              if (st.noText) { ctx.font = "bold 15px system-ui, sans-serif"; ctx.fillStyle = "#059669"; ctx.fillText("Yes", cx + 26, y + boxH + gap / 2); }
            }
            y += boxH + gap;
          });
        }
      });
      var ta = holder.querySelector(".f-steps");
      if (ta) {
        // Rebuild (resize the canvas) LIVE as steps are typed, not on blur.
        ta.addEventListener("input", function () {
          var n = 0, branch = false;
          try { var ps = parseSteps(ta.value); n = ps.length; branch = ps.some(function (x) { return x.noText; }); } catch (e) { return; }
          if (n !== steps.length || branch !== lay.hasBranch) {
            currentText = ta.value;
            var titleEl = holder.querySelector(".f-title");
            if (titleEl) currentTitle = titleEl.value;
            build();
            var ta2 = holder.querySelector(".f-steps");
            if (ta2) { ta2.focus(); ta2.setSelectionRange(ta2.value.length, ta2.value.length); }
          }
        });
      }
    }
    build();
  }, makeLogic(parseSteps, Object.assign({}, shared, { parseSteps: parseSteps })));

  /* ================= 5. Venn diagram ================= */
  TK.register("venn-diagram-maker", function (root) {
    maker(root, {
      id: "venn-diagram-maker", width: 1000, height: 620,
      fieldsHtml:
        field("Diagram title", textInput("f-title", "What our class likes")) +
        field("Left set label", textInput("f-labela", "Likes cricket")) +
        field("Right set label", textInput("f-labelb", "Likes football")) +
        field("Count in left set (total)", numInput("f-a", 50)) +
        field("Count in right set (total)", numInput("f-b", 40)) +
        field("Count in both (overlap)", numInput("f-both", 20)) +
        '<p class="note">Circle sizes are scaled by the square root of each set\'s count, so a set with 4× the members gets a 2× radius — areas are still only roughly to scale, because the overlap is drawn for readability.</p>', 
      draw: function (ctx, canvas, wrap) {
        var a = parseFloat(get(wrap, "f-a")), b = parseFloat(get(wrap, "f-b")), both = parseFloat(get(wrap, "f-both"));
        var v = vennCalc(a, b, both);
        var labelA = get(wrap, "f-labela").trim() || "Set A";
        var labelB = get(wrap, "f-labelb").trim() || "Set B";
        drawTitle(ctx, get(wrap, "f-title").trim(), canvas.width);
        var cy = 320, maxCount = Math.max(a, b, 1);
        var rA = Math.max(70, 175 * Math.sqrt(a / maxCount)), rB = Math.max(70, 175 * Math.sqrt(b / maxCount));
        var r = rA, cxA = 500 - 100, cxB = 500 + 100;
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = "#2563eb";
        ctx.beginPath(); ctx.arc(cxA, cy, rA, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#dc2626";
        ctx.beginPath(); ctx.arc(cxB, cy, rB, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cxA, cy, rA, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cxB, cy, rB, 0, Math.PI * 2); ctx.stroke();
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = INK; ctx.font = "bold 22px system-ui, sans-serif";
        ctx.fillText(truncateTo(ctx, labelA, 300), cxA - 40, cy - rA - 30);
        ctx.fillText(truncateTo(ctx, labelB, 300), cxB + 40, cy - rB - 30);
        ctx.font = "bold 34px system-ui, sans-serif";
        ctx.fillText(String(v.onlyA), cxA - 95, cy);
        ctx.fillText(String(v.both), (cxA + cxB) / 2, cy);
        ctx.fillText(String(v.onlyB), cxB + 95, cy);
        ctx.font = "15px system-ui, sans-serif"; ctx.fillStyle = MUTED;
        ctx.fillText("only", cxA - 95, cy + 34);
        ctx.fillText("both", (cxA + cxB) / 2, cy + 34);
        ctx.fillText("only", cxB + 95, cy + 34);
        ctx.fillStyle = INK; ctx.font = "18px system-ui, sans-serif";
        ctx.fillText(labelA + " total: " + a + "   •   " + labelB + " total: " + b + "   •   In either set (union): " + v.union, canvas.width / 2, canvas.height - 42);
      }
    });
  }, makeLogic(vennCalc, Object.assign({}, shared, { vennCalc: vennCalc })));

  /* ================= 6. Timeline ================= */
  TK.register("timeline-image-maker", function (root) {
    maker(root, {
      id: "timeline-image-maker", width: 1100, height: 460,
      fieldsHtml:
        field("Timeline title", textInput("f-title", "Exploring space")) +
        field("Events — one per line, as year | event", textArea("f-events", 6, "1957 | First satellite in space\n1961 | First human in space\n1969 | First Moon landing\n1998 | Space station building begins\n2021 | First tourist space flight")),
      draw: function (ctx, canvas, wrap) {
        var events = parseEvents(get(wrap, "f-events"));
        drawTitle(ctx, get(wrap, "f-title").trim(), canvas.width);
        var pad = 70, midY = 240;
        var years = events.map(function (e) { return e.year; });
        var minY = Math.min.apply(null, years), maxY = Math.max.apply(null, years);
        if (minY === maxY) { minY -= 1; maxY += 1; }
        ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(pad - 20, midY); ctx.lineTo(canvas.width - pad + 20, midY); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(canvas.width - pad + 20, midY); ctx.lineTo(canvas.width - pad + 4, midY - 7); ctx.lineTo(canvas.width - pad + 4, midY + 7);
        ctx.closePath(); ctx.fillStyle = INK; ctx.fill();
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        var rawXs = events.map(function (e) { return timelineX(e.year, minY, maxY, canvas.width, pad); });
        var labelXs = resolveLabelXs(rawXs, 96, pad - 10, canvas.width - pad + 10);
        events.forEach(function (e, i) {
          var x = rawXs[i], lx = labelXs[i];
          var above = i % 2 === 0;
          ctx.fillStyle = PALETTE[i % PALETTE.length];
          ctx.beginPath(); ctx.arc(x, midY, 9, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = PALETTE[i % PALETTE.length]; ctx.lineWidth = 2;
          // Leader line from the true point to the (possibly shifted) label.
          ctx.beginPath(); ctx.moveTo(x, midY); ctx.lineTo(x, above ? midY - 30 : midY + 30); ctx.lineTo(lx, above ? midY - 44 : midY + 44); ctx.stroke();
          ctx.fillStyle = INK; ctx.font = "bold 18px system-ui, sans-serif";
          ctx.fillText(String(e.year), lx, above ? midY - 62 : midY + 62);
          ctx.font = "15px system-ui, sans-serif";
          var lines = wrapLines(ctx, e.label, 168, 3);
          lines.forEach(function (ln, li) {
            var ly = above ? midY - 86 - (lines.length - 1 - li) * 19 : midY + 86 + li * 19;
            ctx.fillText(ln, lx, ly);
          });
        });
      }
    });
  }, makeLogic(timelineX, Object.assign({}, shared, { timelineX: timelineX, parseEvents: parseEvents })));

  /* ================= 7. Mind map ================= */
  function mindMapSize(map) {
    var maxChildren = 0, longest = 0;
    map.branches.forEach(function (b) {
      maxChildren = Math.max(maxChildren, b.children.length);
      b.children.forEach(function (c) { longest = Math.max(longest, String(c).length); });
      longest = Math.max(longest, String(b.label).length);
    });
    // Vertical room: the two side branches stack their children, so the
    // canvas must fit the tallest child stack plus the centre row.
    var height = Math.max(720, maxChildren * 64 + 320);
    var width = Math.max(1100, 760 + Math.min(34, longest) * 11);
    return { width: width, height: height };
  }
  shared.mindMapSize = mindMapSize;
  TK.register("mind-map-image-maker", function (root) {
    var sample = "Healthy Living\n  Food\n    Fresh fruit\n    Vegetables\n    Less sugar\n  Exercise\n    Walking\n    Yoga\n  Sleep\n    Eight hours\n    No phone in bed\n  Mind\n    Reading\n    Meditation";
    var holder = TK.el('<div class="mm-holder"></div>');
    root.appendChild(holder);
    var current = sample;
    function build() {
      var size = { width: 1100, height: 720 };
      try { size = mindMapSize(parseMindMap(current)); } catch (e) { /* draw shows the error */ }
      holder.innerHTML = "";
      maker(holder, {
        id: "mind-map-image-maker", width: size.width, height: size.height,
        fieldsHtml:
          field("Mind map — first line is the centre; indent branches by 2 spaces, and their points by 4 spaces", textArea("f-map", 9, current)),
        draw: function (ctx, canvas, wrap) {
          var map = parseMindMap(get(wrap, "f-map"));
          var cx = canvas.width / 2, cy = canvas.height / 2;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          var branches = map.branches.map(function (b, i) {
            var ang = -Math.PI / 2 + i * (Math.PI * 2 / map.branches.length);
            var dist = Math.min(300, Math.max(235, canvas.width / 4.4));
            return { label: b.label, children: b.children, x: cx + Math.cos(ang) * dist, y: cy + Math.sin(ang) * dist * 0.72, ang: ang, colour: PALETTE[i % PALETTE.length] };
          });
          branches.forEach(function (b) {
            ctx.strokeStyle = b.colour; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(b.x, b.y); ctx.stroke();
            b.children.forEach(function (child, ci) {
              var dir = b.x >= cx ? 1 : -1;
              var childX = b.x + dir * 150;
              var childY = b.y + (ci - (b.children.length - 1) / 2) * 52;
              ctx.lineWidth = 2;
              ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(childX, childY); ctx.stroke();
              b["cx" + ci] = childX; b["cy" + ci] = childY;
            });
          });
          // Child chips: boxed, wrapped text (never hard-truncated).
          branches.forEach(function (b) {
            b.children.forEach(function (child, ci) {
              var chipW = 168, lines = wrapLines(ctx, child, chipW - 18, 2);
              var chipH = Math.max(34, lines.length * 19 + 14);
              ctx.font = "15px system-ui, sans-serif";
              ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = b.colour; ctx.lineWidth = 1.5;
              roundRectPath(ctx, b["cx" + ci] - chipW / 2, b["cy" + ci] - chipH / 2, chipW, chipH, 9); ctx.fill(); ctx.stroke();
              ctx.fillStyle = INK;
              drawCentredLines(ctx, lines, b["cx" + ci], b["cy" + ci], 19);
            });
          });
          branches.forEach(function (b) {
            ctx.font = "bold 18px system-ui, sans-serif";
            var w = Math.min(230, ctx.measureText(b.label).width + 36);
            ctx.fillStyle = b.colour;
            roundRectPath(ctx, b.x - w / 2, b.y - 22, w, 44, 12); ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.fillText(truncateTo(ctx, b.label, w - 20), b.x, b.y);
          });
          ctx.font = "bold 21px system-ui, sans-serif";
          var cw = Math.min(280, ctx.measureText(map.centre).width + 48);
          ctx.fillStyle = INK;
          roundRectPath(ctx, cx - cw / 2, cy - 30, cw, 60, 16); ctx.fill();
          ctx.fillStyle = "#ffffff";
          drawCentredLines(ctx, wrapLines(ctx, map.centre, cw - 24, 2), cx, cy, 24);
        }
      });
      var ta = holder.querySelector(".f-map");
      if (ta) ta.addEventListener("change", function () {
        var sz;
        try { sz = mindMapSize(parseMindMap(ta.value)); } catch (e) { return; }
        if (sz.width !== size.width || sz.height !== size.height) { current = ta.value; build(); }
      });
    }
    build();
  }, makeLogic(parseMindMap, Object.assign({}, shared, { parseMindMap: parseMindMap })));

  /* ================= 8. Org chart ================= */
  TK.register("org-chart-image-maker", function (root) {
    var sample = "Principal\n  Vice Principal\n    Class Teacher A\n    Class Teacher B\n  Head of Sports\n    Cricket Coach";
    var holder = TK.el('<div class="org-holder"></div>');
    root.appendChild(holder);
    function layout(tree) {
      var leaves = 0, depth = orgDepth(tree);
      (function count(t) { if (!t.children.length) leaves++; else t.children.forEach(count); })(tree);
      return { leaves: Math.max(1, leaves), depth: depth };
    }
    function build() {
      var w = 1000, h = 460;
      var ta = holder.querySelector(".f-org");
      try {
        var lay = layout(parseOrg(ta ? ta.value : sample));
        w = Math.max(900, lay.leaves * 200 + 60);
        h = 70 + lay.depth * 138;
      } catch (e) { /* keep defaults; draw() will show the error */ }
      holder.innerHTML = "";
      maker(holder, {
        id: "org-chart-image-maker", width: w, height: h,
        fieldsHtml:
          field("Hierarchy — top person on the first line; indent each level by 2 spaces", textArea("f-org", 8, sample)),
        draw: function (ctx, canvas, wrap) {
          var tree = parseOrg(get(wrap, "f-org"));
          var boxW = 172, boxH = 58, levelH = 138, top = 56;
          // Assign each node a centre x from its leaf span.
          var leafCursor = 0;
          var positions = new Map();
          (function assign(node, depth) {
            var y = top + depth * levelH;
            var x;
            if (!node.children.length) { x = 40 + leafCursor * 200 + 100; leafCursor++; }
            else {
              var xs = node.children.map(function (c) { return assign(c, depth + 1); });
              x = (xs[0] + xs[xs.length - 1]) / 2;
            }
            positions.set(node, { x: x, y: y });
            return x;
          })(tree, 0);
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          // Connectors.
          (function connect(node) {
            var p = positions.get(node);
            if (node.children.length) {
              var midY = p.y + boxH / 2 + (levelH - boxH) / 2;
              ctx.strokeStyle = MUTED; ctx.lineWidth = 2;
              ctx.beginPath(); ctx.moveTo(p.x, p.y + boxH / 2); ctx.lineTo(p.x, midY); ctx.stroke();
              var first = positions.get(node.children[0]), last = positions.get(node.children[node.children.length - 1]);
              ctx.beginPath(); ctx.moveTo(first.x, midY); ctx.lineTo(last.x, midY); ctx.stroke();
              node.children.forEach(function (c) {
                var cp = positions.get(c);
                ctx.beginPath(); ctx.moveTo(cp.x, midY); ctx.lineTo(cp.x, cp.y - boxH / 2); ctx.stroke();
                connect(c);
              });
            }
          })(tree);
          // Boxes.
          (function boxes(node, depth) {
            var p = positions.get(node);
            ctx.fillStyle = depth === 0 ? INK : PAPER;
            ctx.strokeStyle = depth === 0 ? INK : PALETTE[depth % PALETTE.length];
            ctx.lineWidth = 2.5;
            roundRectPath(ctx, p.x - boxW / 2, p.y - boxH / 2, boxW, boxH, 10); ctx.fill(); ctx.stroke();
            ctx.fillStyle = depth === 0 ? "#ffffff" : INK;
            ctx.font = (depth === 0 ? "bold " : "") + "16px system-ui, sans-serif";
            drawCentredLines(ctx, wrapLines(ctx, node.label, boxW - 20, 2), p.x, p.y, 20);
            node.children.forEach(function (c) { boxes(c, depth + 1); });
          })(tree, 0);
        }
      });
      var ta2 = holder.querySelector(".f-org");
      if (ta2) ta2.addEventListener("change", build);
    }
    build();
  }, makeLogic(parseOrg, Object.assign({}, shared, { parseOrg: parseOrg, countNodes: countNodes, orgDepth: orgDepth, depth: orgDepth })));
})();
