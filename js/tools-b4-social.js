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
    if (o.safeZone) {
      g.strokeStyle = "rgba(255,255,255,0.85)"; g.lineWidth = Math.max(2, o.w * 0.003);
      g.setLineDash([18, 12]);
      var sw = o.w * 0.42, sh = o.h * 0.36;
      g.strokeRect((o.w - sw) / 2, (o.h - sh) / 2, sw, sh);
      g.setLineDash([]);
      g.fillStyle = "rgba(255,255,255,0.9)";
      g.font = "600 " + Math.round(o.h * 0.045) + "px sans-serif";
      g.textAlign = "center";
      g.fillText("SAFE AREA — keep text & logo here", o.w / 2, (o.h - sh) / 2 - 14);
    }
    if (o.accentBar !== false) {
      g.fillStyle = o.accent;
      g.fillRect(0, o.h - Math.max(8, o.h * 0.03), o.w, Math.max(8, o.h * 0.03));
    }
    var pad = o.w * 0.07;
    var size = o.fontSize || Math.round(o.h * 0.11);
    g.fillStyle = o.fg;
    g.textAlign = "left";
    g.font = "800 " + size + "px 'Arial Black', Arial, sans-serif";
    var lines = wrapLines(g, o.headline || "", o.w - pad * 2);
    var y = o.h * 0.38;
    lines.slice(0, 4).forEach(function (line) { g.fillText(line, pad, y); y += size * 1.18; });
    if (o.sub) {
      g.font = "400 " + Math.round(size * 0.42) + "px Arial, sans-serif";
      wrapLines(g, o.sub, o.w - pad * 2).slice(0, 3).forEach(function (line) { g.fillText(line, pad, y + size * 0.3); y += size * 0.55; });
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
        safeZone: cfg.safeZone, fontSize: cfg.fontSize };
    }
    function render() {
      canvas = document.createElement("canvas");
      var o = opts(); o.safeZone = false; // the guide is a preview overlay, never baked into the download
      drawDesign(canvas, o);
      canvas.style.maxWidth = "100%"; canvas.style.borderRadius = "10px"; canvas.style.display = "block";
      var stage = wrap.querySelector(".stage");
      stage.innerHTML = "";
      if (cfg.safeZone) {
        var holder = TK.el('<div style="position:relative"></div>');
        holder.appendChild(canvas);
        var guide = TK.el('<div style="position:absolute;left:29%;top:32%;width:42%;height:36%;border:3px dashed rgba(255,255,255,0.9);border-radius:8px;pointer-events:none"></div>');
        holder.appendChild(guide);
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
      makerTool(holder, { size: SIZES[key], filename: "social-" + key, safeZone: key === "youtube-banner" });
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
      makerTool(root, { size: SIZES[cfg[1]], filename: cfg[2], defHeadline: cfg[3], defSub: cfg[4], safeZone: cfg[5] && cfg[1] !== "x-header" && cfg[1] !== "linkedin-banner",
        note: "Rendered at exactly " + SIZES[cfg[1]][0] + "×" + SIZES[cfg[1]][1] + " px on a local canvas." +
          (cfg[5] && cfg[1] === "youtube-banner" ? " The dashed rectangle on the preview is the TV/mobile safe area — it appears on the preview only, not in the download." : ""),
        fontSize: cfg[1] === "youtube-thumb" ? 120 : undefined });
      if (cfg[5]) {
        // Draw the platform's cover-zone guide onto the live preview only.
        var note = TK.el('<p class="note">Tip: keep faces and text away from the left-bottom corner — the profile picture sits there on ' + (cfg[1] === "x-header" ? "X" : "LinkedIn") + ".</p>");
        root.appendChild(note);
      }
    }, { size: SIZES[cfg[1]], fit: fitRect });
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
    wrap.querySelector(".dl").addEventListener("click", function () {
      TK.canvasToBlob(canvas, "image/png").then(function (b) { TK.download(b, "profile-picture.png"); });
    });
    render();
  }, { fit: fitRect });
})();
