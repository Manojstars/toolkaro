// ToolKaro Batch 4 — social image tools. One honest canvas engine renders
// each platform's exact pixel size; every platform gets its own tool page.
(function () {
  "use strict";

  var SIZES = {
    "instagram-post": [1080, 1080], "instagram-story": [1080, 1920],
    "x-post": [1600, 900], "x-header": [1500, 500],
    "linkedin-post": [1200, 627], "linkedin-banner": [1584, 396],
    "youtube-thumb": [1280, 720], "youtube-banner": [2560, 1440],
    "og": [1200, 630]
  };
  function fitRect(imgW, imgH, boxW, boxH, mode) {
    var scale = mode === "contain" ? Math.min(boxW / imgW, boxH / imgH) : Math.max(boxW / imgW, boxH / imgH);
    var w = imgW * scale, h = imgH * scale;
    return { x: (boxW - w) / 2, y: (boxH - h) / 2, w: w, h: h, scale: scale };
  }
  function wrapLines(g, text, maxWidth) {
    var words = String(text || "").split(/\s+/).filter(Boolean), lines = [], cur = "";
    words.forEach(function (w) {
      var test = cur ? cur + " " + w : w;
      if (g.measureText(test).width > maxWidth && cur) { lines.push(cur); cur = w; }
      else cur = test;
    });
    if (cur) lines.push(cur);
    return lines;
  }
  function drawDesign(canvas, o) {
    var g = canvas.getContext("2d");
    canvas.width = o.w; canvas.height = o.h;
    g.fillStyle = o.bg; g.fillRect(0, 0, o.w, o.h);
    if (o.img) {
      var r = fitRect(o.img.naturalWidth, o.img.naturalHeight, o.w, o.h, "cover");
      g.save();
      if (o.darken) { /* draw photo then overlay */ }
      g.drawImage(o.img, r.x, r.y, r.w, r.h);
      g.restore();
      g.fillStyle = "rgba(10,8,30,0.45)";
      g.fillRect(0, 0, o.w, o.h);
    }
    if (o.safeZone && o.safeRect) {
      g.strokeStyle = "rgba(255,255,255,0.85)"; g.lineWidth = Math.max(2, o.w * 0.003);
      g.setLineDash([18, 12]);
      g.strokeRect(o.safeRect.x, o.safeRect.y, o.safeRect.w, o.safeRect.h);
      g.setLineDash([]);
      g.fillStyle = "rgba(255,255,255,0.9)";
      g.font = "600 " + Math.round(o.h * 0.045) + "px sans-serif";
      g.textAlign = "center";
      g.fillText("SAFE AREA — keep text & logo here", o.w / 2, o.safeRect.y - 14);
    }
    if (o.accentBar !== false) {
      g.fillStyle = o.accent;
      g.fillRect(0, o.h - Math.max(8, o.h * 0.03), o.w, Math.max(8, o.h * 0.03));
    }
    var pad = o.w * 0.07;
    var size = o.fontSize || Math.round(o.h * 0.11);
    var areaX = pad, areaW = o.w - pad * 2, startY = o.h * 0.38;
    if (o.safeRect) { // lay text out INSIDE the safe area (e.g. YouTube banner)
      areaX = o.safeRect.x + o.safeRect.w * 0.05; areaW = o.safeRect.w * 0.9;
      startY = o.safeRect.y + o.safeRect.h * 0.42;
      size = Math.min(size, Math.round(o.safeRect.h * 0.34));
    }
    g.fillStyle = o.fg;
    g.textAlign = "left";
    // Shrink-to-fit: reduce the font until the headline fits the width and a
    // sane line count, instead of silently cutting it at 4 lines.
    var lines;
    for (;;) {
      g.font = "800 " + size + "px 'Arial Black', Arial, sans-serif";
      lines = wrapLines(g, o.headline || "", areaW);
      var widest = lines.reduce(function (a, l) { return Math.max(a, g.measureText(l).width); }, 0);
      if ((lines.length <= 5 && widest <= areaW) || size <= 18) break;
      size = Math.round(size * 0.9);
    }
    if (o.img) { g.lineWidth = Math.max(2, size * 0.08); g.strokeStyle = "rgba(0,0,0,0.55)"; }
    var y = startY;
    lines.forEach(function (line) { if (o.img) g.strokeText(line, areaX, y); g.fillText(line, areaX, y); y += size * 1.18; });
    if (o.sub) {
      g.font = "400 " + Math.round(size * 0.42) + "px Arial, sans-serif";
      wrapLines(g, o.sub, areaW).slice(0, 3).forEach(function (line) { if (o.img) g.strokeText(line, areaX, y + size * 0.3); g.fillText(line, areaX, y + size * 0.3); y += size * 0.55; });
    }
    return canvas;
  }
  function makerTool(root, cfg) {
    var wrap = TK.el('<div><div class="dz"></div>' +
      '<div class="btn-row"><label class="fld inline"><span>Headline</span><input class="headline" value="' + TK.esc(cfg.defHeadline || "Your headline here") + '"></label>' +
      '<label class="fld inline"><span>Sub-text</span><input class="sub" value="' + TK.esc(cfg.defSub || "") + '"></label></div>' +
      '<div class="btn-row"><label class="fld inline"><span>Background</span><input type="color" class="bg" value="#14122B"></label>' +
      '<label class="fld inline"><span>Text</span><input type="color" class="fg" value="#FFFFFF"></label>' +
      '<label class="fld inline"><span>Accent</span><input type="color" class="accent" value="#FF5C38"></label>' +
      '<button type="button" class="btn primary dl">Download PNG (' + cfg.size[0] + "×" + cfg.size[1] + ')</button></div>' +
      '<div class="stage"></div><p class="note">' + TK.esc(cfg.note || "Rendered at the platform's exact size on a local canvas.") + "</p></div>");
    root.appendChild(wrap);
    var img = null, canvas = null;
    if (!cfg.noImage) {
      wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "image/*", label: "Drop a background photo (optional)", onFiles: function (fs) {
        TK.loadImage(fs[0]).then(function (L) { img = L.img; render(); });
      } }));
    }
    function opts() {
      return { w: cfg.size[0], h: cfg.size[1], img: img,
        headline: wrap.querySelector(".headline").value, sub: wrap.querySelector(".sub").value,
        bg: wrap.querySelector(".bg").value, fg: wrap.querySelector(".fg").value, accent: wrap.querySelector(".accent").value,
        safeZone: cfg.safeZone, safeRect: cfg.safeRect, fontSize: cfg.fontSize };
    }
    function render() {
      canvas = document.createElement("canvas");
      var o = opts(); o.safeZone = false; // the guide is a preview overlay, never baked into the download
      drawDesign(canvas, o);
      canvas.style.maxWidth = "100%"; canvas.style.borderRadius = "10px"; canvas.style.display = "block";
      var stage = wrap.querySelector(".stage");
      stage.innerHTML = "";
      if (cfg.guide) {
        var holder = TK.el('<div style="position:relative"></div>');
        holder.appendChild(canvas);
        var gd = cfg.guide;
        var guide = TK.el('<div style="position:absolute;left:' + gd.left + "%;top:" + gd.top + "%;width:" + gd.width + "%;height:" + gd.height + "%;border:3px dashed rgba(255,60,60,0.95);border-radius:" + (gd.circle ? "50%" : "8px") + ';pointer-events:none"></div>');
        holder.appendChild(guide);
        var gl = TK.el('<div style="position:absolute;color:#ff3c3c;font:600 12px sans-serif;pointer-events:none"></div>');
        gl.style.left = gd.left + "%"; gl.style.top = "calc(" + gd.top + "% - 22px)";
        gl.textContent = gd.label || "";
        holder.appendChild(gl);
        stage.appendChild(holder);
      } else stage.appendChild(canvas);
    }
    wrap.addEventListener("input", render); wrap.addEventListener("change", render);
    wrap.querySelector(".dl").addEventListener("click", function () {
      if (!canvas) render();
      TK.canvasToBlob(canvas, "image/png").then(function (b) { TK.download(b, cfg.filename + ".png"); });
    });
    render();
    return wrap;
  }

  TK.register("social-image-maker", function (root) {
    var wrap = TK.el('<div><div class="btn-row"><label class="fld inline"><span>Platform</span><select class="plat">' +
      '<option value="instagram-post">Instagram Post · 1080×1080</option><option value="instagram-story">Instagram Story · 1080×1920</option>' +
      '<option value="x-post">X / Twitter Post · 1600×900</option><option value="x-header">X / Twitter Header · 1500×500</option>' +
      '<option value="linkedin-post">LinkedIn Post · 1200×627</option><option value="linkedin-banner">LinkedIn Banner · 1584×396</option>' +
      '<option value="youtube-thumb">YouTube Thumbnail · 1280×720</option><option value="youtube-banner">YouTube Banner · 2560×1440</option>' +
      '<option value="og">Open Graph · 1200×630</option></select></label></div><div class="inner"></div></div>');
    root.appendChild(wrap);
    var inner = wrap.querySelector(".inner"), current = null;
    function build() {
      inner.innerHTML = "";
      var key = wrap.querySelector(".plat").value;
      var holder = TK.el("<div></div>");
      inner.appendChild(holder);
      var G = GUIDES[key] || {};
      makerTool(holder, { size: SIZES[key], filename: "social-" + key, guide: G.overlay, safeRect: G.safeRect });
    }
    wrap.querySelector(".plat").addEventListener("change", build);
    build();
  }, { sizes: SIZES, fit: fitRect });

  TK.register("social-image-resizer", function (root) {
    var wrap = TK.el('<div><div class="dz"></div><div class="btn-row"><label class="fld inline"><span>Target size</span><select class="plat">' +
      Object.keys(SIZES).map(function (k) { return '<option value="' + k + '">' + k.replace(/-/g, " ") + " · " + SIZES[k][0] + "×" + SIZES[k][1] + "</option>"; }).join("") + '</select></label>' +
      '<label class="fld inline"><span>Fit</span><select class="fit"><option value="cover">Cover (crop to fill)</option><option value="contain">Contain (letterbox)</option></select></label>' +
      '<label class="fld inline"><span>Background for letterbox</span><input type="color" class="bg" value="#14122B"></label>' +
      '<button type="button" class="btn primary dl">Resize & download PNG</button></div><div class="stage"></div></div>');
    root.appendChild(wrap);
    var img = null, canvas = null;
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "image/*", label: "Drop the image to resize", onFiles: function (fs) {
      TK.loadImage(fs[0]).then(function (L) { img = L.img; render(); });
    } }));
    function render() {
      if (!img) return;
      var size = SIZES[wrap.querySelector(".plat").value];
      canvas = document.createElement("canvas");
      canvas.width = size[0]; canvas.height = size[1];
      var g = canvas.getContext("2d");
      g.fillStyle = wrap.querySelector(".bg").value; g.fillRect(0, 0, size[0], size[1]);
      var r = fitRect(img.naturalWidth, img.naturalHeight, size[0], size[1], wrap.querySelector(".fit").value);
      g.drawImage(img, r.x, r.y, r.w, r.h);
      canvas.style.maxWidth = "100%";
      var stage = wrap.querySelector(".stage");
      stage.innerHTML = ""; stage.appendChild(canvas);
    }
    wrap.addEventListener("change", render); wrap.addEventListener("input", render);
    wrap.querySelector(".dl").addEventListener("click", function () {
      if (!canvas) { TK.toast("Choose an image first"); return; }
      TK.canvasToBlob(canvas, "image/png").then(function (b) { TK.download(b, "resized-" + wrap.querySelector(".plat").value + ".png"); });
    });
  }, { sizes: SIZES, fit: fitRect });

  // Preview-only guides (never baked into downloads). YouTube's TV safe area
  // is 1235×338 px centred on the 2560×1440 canvas (≈48% × 23%).
  var GUIDES = {
    "youtube-banner": { safeRect: { x: (2560 - 1235) / 2, y: (1440 - 338) / 2, w: 1235, h: 338 }, overlay: { left: (2560 - 1235) / 2 / 2560 * 100, top: (1440 - 338) / 2 / 1440 * 100, width: 1235 / 2560 * 100, height: 338 / 1440 * 100, label: "TV safe area 1235×338" } },
    "x-header": { overlay: { left: 2, top: 55, width: 11, height: 66, circle: true, label: "profile photo sits here" } },
    "linkedin-banner": { overlay: { left: 6, top: 30, width: 10, height: 80, circle: true, label: "profile photo sits here" } },
    "youtube-thumb": { overlay: { left: 84, top: 78, width: 14, height: 16, label: "duration badge corner — keep clear" } },
    "instagram-story": { overlay: { left: 0, top: 0, width: 100, height: 14, label: "top UI zone — keep text below" } }
  };
  var PLATFORM_TOOLS = [
    ["instagram-post-maker", "instagram-post", "instagram-post", "New post, fresh look", "Swipe for the full story →"],
    ["instagram-story-maker", "instagram-story", "instagram-story", "Story time", "Tap to read more"],
    ["x-twitter-post-image", "x-post", "x-post-image", "Hot take, properly sized", ""],
    ["x-twitter-header-image", "x-header", "x-header", "Your name in lights", "", true],
    ["linkedin-post-image", "linkedin-post", "linkedin-post", "Insights worth sharing", ""],
    ["linkedin-banner-maker", "linkedin-banner", "linkedin-banner", "Open to new opportunities", "", true],
    ["youtube-thumbnail-maker", "youtube-thumb", "youtube-thumbnail", "WATCH THIS FIRST", ""],
    ["youtube-banner-maker", "youtube-banner", "youtube-banner", "New videos every week", "", true],
    ["open-graph-image-maker", "og", "og-image", "Read the full story", ""]
  ];
  PLATFORM_TOOLS.forEach(function (cfg) {
    TK.register(cfg[0], function (root) {
      var G = GUIDES[cfg[1]] || {};
      makerTool(root, { size: SIZES[cfg[1]], filename: cfg[2], defHeadline: cfg[3], defSub: cfg[4],
        guide: G.overlay, safeRect: G.safeRect,
        note: "Rendered at exactly " + SIZES[cfg[1]][0] + "×" + SIZES[cfg[1]][1] + " px on a local canvas. Long headlines are shrunk to fit rather than cut off." +
          (cfg[1] === "youtube-banner" ? " The dashed rectangle on the preview is YouTube's real TV safe area (1235×338, centred) and the headline is laid out inside it — the guide appears on the preview only, not in the download." : "") +
          (cfg[1] === "instagram-story" ? " Keep headlines and stickers out of the top ~14% and bottom ~20% of the frame — Instagram's own UI (profile row, reply box) covers those zones." : "") +
          ((cfg[1] === "x-header" || cfg[1] === "linkedin-banner") ? " The dashed circle on the preview marks where your profile photo overlaps the banner — keep faces and text clear of it." : ""),
        fontSize: undefined });
    }, { size: SIZES[cfg[1]], fit: fitRect, draw: drawDesign });
  });

  TK.register("profile-picture-maker", function (root) {
    var wrap = TK.el('<div><div class="dz"></div><div class="btn-row"><label class="fld inline"><span>Ring colour</span><input type="color" class="ring" value="#FF5C38"></label>' +
      '<label class="fld inline"><span>Background</span><input type="color" class="bg" value="#14122B"></label>' +
      '<label class="fld inline"><span>Ring width</span><input type="range" class="rw" min="0" max="40" value="14"></label>' +
      '<label class="fld inline"><span>Zoom</span><input type="range" class="zoom" min="100" max="300" value="100"></label>' +
      '<button type="button" class="btn primary dl">Download PNG (800×800)</button></div><div class="stage"></div></div>');
    root.appendChild(wrap);
    var img = null, canvas = null;
    wrap.querySelector(".dz").appendChild(TK.dropzone({ accept: "image/*", label: "Drop a portrait photo", onFiles: function (fs) {
      TK.loadImage(fs[0]).then(function (L) { img = L.img; render(); });
    } }));
    function render() {
      canvas = document.createElement("canvas");
      canvas.width = 800; canvas.height = 800;
      var g = canvas.getContext("2d");
      g.fillStyle = wrap.querySelector(".bg").value; g.fillRect(0, 0, 800, 800);
      var rw = +wrap.querySelector(".rw").value;
      g.save();
      g.beginPath(); g.arc(400, 400, 400 - rw, 0, Math.PI * 2); g.clip();
      if (img) {
        var zoom = +wrap.querySelector(".zoom").value / 100;
        var r = fitRect(img.naturalWidth, img.naturalHeight, 800, 800, "cover");
        var w = r.w * zoom, h = r.h * zoom;
        g.drawImage(img, 400 - w / 2, 400 - h / 2, w, h);
      } else {
        g.fillStyle = "#2A2753"; g.fillRect(0, 0, 800, 800);
        g.fillStyle = "#fff"; g.font = "700 44px Arial"; g.textAlign = "center";
        g.fillText("Drop a photo", 400, 410);
      }
      g.restore();
      if (rw > 0) {
        g.beginPath(); g.arc(400, 400, 400 - rw / 2, 0, Math.PI * 2);
        g.lineWidth = rw; g.strokeStyle = wrap.querySelector(".ring").value; g.stroke();
      }
      canvas.style.maxWidth = "340px";
      var stage = wrap.querySelector(".stage");
      stage.innerHTML = ""; stage.appendChild(canvas);
    }
    wrap.addEventListener("input", render); wrap.addEventListener("change", render);
    var dlBtn = wrap.querySelector(".dl");
    dlBtn.disabled = true; dlBtn.title = "Add a photo first";
    wrap.querySelector(".dz").addEventListener("click", function () { /* dropzone loads set img via closure below */ });
    var _render = render;
    render = function () { _render(); dlBtn.disabled = !img; dlBtn.title = img ? "" : "Add a photo first"; };
    dlBtn.addEventListener("click", function () {
      if (!img) { TK.toast("Add a photo first — downloading the placeholder helps no one"); return; }
      TK.canvasToBlob(canvas, "image/png").then(function (b) { TK.download(b, "profile-picture.png"); });
    });
    render();
  }, { fit: fitRect });
})();
