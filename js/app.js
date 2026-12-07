// ToolKaro app bootstrap: brand, search palette, tool mounting, offline.
(function () {
  "use strict";
  var B = TK.brand;
  document.title = document.title.replace(/ToolKaro/g, B.name);
  ["brandName", "brandNameFoot"].forEach(function (id) {
    var n = document.getElementById(id);
    if (n) n.textContent = B.name;
  });

  var catalog = TK.catalog || { categories: [], tools: [] };
  var byId = {};
  catalog.tools.forEach(function (t) { byId[t.id] = t; });
  var catBySlug = {};
  catalog.categories.forEach(function (c) { catBySlug[c.slug] = c; });

  function toolUrl(t) { return TK.BASE + "tools/" + t.id + "/"; }

  // ── Search palette ─────────────────────────────────────────
  var backdrop = document.getElementById("paletteBackdrop");
  var input = document.getElementById("paletteInput");
  var list = document.getElementById("paletteList");
  var selected = 0, current = [];

  function score(t, q) {
    var name = t.name.toLowerCase(), kw = (t.kw || "").toLowerCase(), desc = t.desc.toLowerCase();
    if (name === q) return 100;
    if (name.indexOf(q) === 0) return 80;
    if (name.indexOf(q) >= 0) return 60;
    if (kw.indexOf(q) >= 0) return 40;
    if (desc.indexOf(q) >= 0) return 20;
    return 0;
  }
  function renderList(q) {
    q = (q || "").trim().toLowerCase();
    current = catalog.tools
      .map(function (t) { return { t: t, s: q ? score(t, q) : 10 }; })
      .filter(function (x) { return x.s > 0; })
      .sort(function (a, b) { return b.s - a.s; })
      .slice(0, 12).map(function (x) { return x.t; });
    selected = 0;
    list.innerHTML = current.length ? current.map(function (t, i) {
      var c = catBySlug[t.cat];
      return '<a class="palette-item' + (i === selected ? " sel" : "") + '" href="' + toolUrl(t) + '"><span class="pi-icon">' + (c ? c.icon : "🧰") + "</span><span class=\"pi-main\"><strong>" + TK.esc(t.name) + "</strong><small>" + TK.esc(t.desc) + "</small></span><span class=\"pi-cat\">" + TK.esc(c ? c.name : "") + "</span></a>";
    }).join("") : '<div class="palette-empty">No tools match that search yet.</div>';
  }
  function openPalette() {
    backdrop.hidden = false;
    renderList("");
    input.value = "";
    setTimeout(function () { input.focus(); }, 10);
  }
  function closePalette() { backdrop.hidden = true; }
  var trigger = document.getElementById("searchTrigger");
  if (trigger) trigger.addEventListener("click", openPalette);
  if (backdrop) backdrop.addEventListener("click", function (e) { if (e.target === backdrop) closePalette(); });
  if (input) input.addEventListener("input", function () { renderList(input.value); });
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); backdrop.hidden ? openPalette() : closePalette(); }
    if (backdrop && !backdrop.hidden) {
      if (e.key === "Escape") closePalette();
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        selected = (selected + (e.key === "ArrowDown" ? 1 : -1) + current.length) % Math.max(1, current.length);
        list.querySelectorAll(".palette-item").forEach(function (it, i) { it.classList.toggle("sel", i === selected); });
      }
      if (e.key === "Enter" && current[selected]) location.href = toolUrl(current[selected]);
    }
  });

  // ── Home: drop a file, get tool suggestions ────────────────
  var homeDrop = document.getElementById("homeDrop");
  if (homeDrop) {
    var suggest = document.getElementById("homeSuggest");
    function kindOf(file) {
      var type = file.type || "", name = file.name.toLowerCase();
      if (type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
      if (type.indexOf("image/") === 0) return "image";
      if (type.indexOf("audio/") === 0) return "audio";
      if (type.indexOf("video/") === 0) return "video";
      if (name.endsWith(".zip")) return "zip";
      if (name.endsWith(".csv")) return "csv";
      if (name.endsWith(".json")) return "json";
      if (name.endsWith(".txt") || name.endsWith(".md")) return "txt";
      return "any";
    }
    function showSuggestions(files) {
      var kinds = {};
      files.forEach(function (f) { kinds[kindOf(f)] = true; });
      var matches = catalog.tools.filter(function (t) {
        return (t.accept || []).some(function (a) { return kinds[a] || (a === "any"); });
      });
      if (!matches.length) { suggest.innerHTML = ""; return; }
      suggest.innerHTML = "<h3>Tools that can handle " + (files.length === 1 ? "“" + TK.esc(files[0].name) + "”" : "those files") + ":</h3>" +
        '<div class="suggest-grid">' + matches.map(function (t) {
          return '<a class="tool-card" href="' + toolUrl(t) + '"><strong>' + TK.esc(t.name) + "</strong><span>" + TK.esc(t.desc) + "</span></a>";
        }).join("") + "</div>";
      suggest.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    ["dragenter", "dragover"].forEach(function (ev) { homeDrop.addEventListener(ev, function (e) { e.preventDefault(); homeDrop.classList.add("dragover"); }); });
    ["dragleave", "drop"].forEach(function (ev) { homeDrop.addEventListener(ev, function (e) { e.preventDefault(); homeDrop.classList.remove("dragover"); }); });
    homeDrop.addEventListener("drop", function (e) {
      var files = Array.prototype.slice.call(e.dataTransfer.files);
      if (files.length) showSuggestions(files);
    });
    var homeInput = document.getElementById("homeFileInput");
    homeDrop.addEventListener("click", function () { if (homeInput) homeInput.click(); });
    if (homeInput) homeInput.addEventListener("change", function () {
      showSuggestions(Array.prototype.slice.call(homeInput.files));
      homeInput.value = "";
    });
  }

  // ── Mount the tool on tool pages ───────────────────────────
  var mount = document.getElementById("toolRoot");
  if (mount) {
    var id = mount.getAttribute("data-tool");
    var impl = TK.tools[id];
    if (impl) {
      try { impl.render(mount); }
      catch (e) {
        mount.innerHTML = '<p class="err">⚠ This tool hit a problem in your browser: ' + TK.esc(e.message) + "</p>";
      }
    }
  }

  // ── Offline: register the service worker ───────────────────
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register(TK.BASE + "sw.js").catch(function () { /* offline is a bonus, never an error */ });
    });
  }
})();
