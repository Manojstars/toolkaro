// ToolKaro Batch 15 — webmaster tools that close Top-100 gaps:
// XML Sitemap Generator (from a URL list), Keyword Density Checker,
// Meta Tag Generator, SEO Page Checker (paste-source audit).
(function () {
  "use strict";

  function makeLogic(main, extra) {
    var fn = function () { return main.apply(null, arguments); };
    Object.keys(extra || {}).forEach(function (k) { fn[k] = extra[k]; });
    return fn;
  }
  function escXml(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }

  // ═══════════ 1. XML Sitemap Generator ═══════════
  var CHANGEFREQS = ["always", "hourly", "daily", "weekly", "monthly", "yearly", "never"];
  function buildSitemap(text, opts) {
    opts = opts || {};
    var lines = String(text == null ? "" : text).split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    var seen = {}, urls = [], invalid = [];
    lines.forEach(function (line) {
      var u;
      try { u = new URL(line); } catch (e) { invalid.push(line); return; }
      if (u.protocol !== "http:" && u.protocol !== "https:") { invalid.push(line); return; }
      if (seen[u.href]) return;
      seen[u.href] = true; urls.push(u.href);
    });
    if (!urls.length) throw new Error("No valid http(s) URLs found — paste one URL per line.");
    if (urls.length > 50000) throw new Error("A single sitemap file may hold at most 50,000 URLs (protocol limit). Split the list.");
    var lastmod = String(opts.lastmod || "").trim();
    if (lastmod && !/^\d{4}-\d{2}-\d{2}$/.test(lastmod)) throw new Error("Last modified must be a date like 2026-12-09.");
    var cf = String(opts.changefreq || "").trim();
    if (cf && CHANGEFREQS.indexOf(cf) === -1) throw new Error("Change frequency must be one of: " + CHANGEFREQS.join(", ") + ".");
    var pri = opts.priority === "" || opts.priority == null ? null : Number(opts.priority);
    if (pri != null && (!isFinite(pri) || pri < 0 || pri > 1)) throw new Error("Priority must be between 0.0 and 1.0.");
    var out = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
    urls.forEach(function (u) {
      out.push("  <url>");
      out.push("    <loc>" + escXml(u) + "</loc>");
      if (lastmod) out.push("    <lastmod>" + lastmod + "</lastmod>");
      if (cf) out.push("    <changefreq>" + cf + "</changefreq>");
      if (pri != null) out.push("    <priority>" + pri.toFixed(1) + "</priority>");
      out.push("  </url>");
    });
    out.push("</urlset>");
    return { xml: out.join("\n"), count: urls.length, invalid: invalid };
  }

  TK.register("sitemap-generator", function (root) {
    TK.textTool(root, {
      inLabel: "Your page URLs (one per line)", outLabel: "sitemap.xml", rows: 10,
      placeholder: "https://example.com/\nhttps://example.com/about\nhttps://example.com/pricing",
      fileName: "sitemap",
      actions: [{ label: "Generate sitemap", run: function (text) {
        var extra = root.querySelector(".sm-extra");
        var r = buildSitemap(text, {
          lastmod: extra.querySelector(".lastmod").value,
          changefreq: extra.querySelector(".changefreq").value,
          priority: extra.querySelector(".priority").value
        });
        return { out: r.xml, note: r.count + " URLs included" + (r.invalid.length ? " · skipped as invalid: " + r.invalid.join(", ") : "") };
      } }]
    });
    var extra = TK.el('<div class="btn-row sm-extra"><label class="fld inline"><span>Last modified (optional)</span><input type="date" class="lastmod"></label>' +
      '<label class="fld inline"><span>Change frequency</span><select class="changefreq"><option value="">— none —</option>' + CHANGEFREQS.map(function (c) { return "<option>" + c + "</option>"; }).join("") + '</select></label>' +
      '<label class="fld inline"><span>Priority</span><select class="priority"><option value="">— none —</option><option>1.0</option><option>0.8</option><option>0.5</option><option>0.3</option></select></label></div>');
    root.querySelector(".texttool").insertBefore(extra, root.querySelector(".acts"));
  }, makeLogic(buildSitemap, { buildSitemap: buildSitemap, CHANGEFREQS: CHANGEFREQS }));

  // ═══════════ 2. Keyword Density Checker ═══════════
  var STOP_WORDS = ("a about above after again against all am an and any are as at be because been before being below between both but by could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself let me more most my nor of on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why with would you your yours yourself yourselves").split(" ");
  function tokenize(text) {
    return (String(text == null ? "" : text).toLowerCase().match(/[a-z0-9]+(?:['’-][a-z0-9]+)*/g) || []);
  }
  function densityList(tokens, n, total) {
    var counts = {};
    for (var i = 0; i + n <= tokens.length; i++) {
      var key = tokens.slice(i, i + n).join(" ");
      counts[key] = (counts[key] || 0) + 1;
    }
    return Object.keys(counts).map(function (k) {
      var slots = Math.max(1, total - n + 1);
      return { phrase: k, count: counts[k], density: total ? round2(counts[k] * 100 / (n === 1 ? total : slots)) : 0 };
    }).sort(function (a, b) { return b.count - a.count || (a.phrase < b.phrase ? -1 : 1); });
  }
  function keywordDensity(text, opts) {
    opts = opts || {};
    var tokens = tokenize(text);
    if (!tokens.length) throw new Error("Paste some text first — no words found.");
    var total = tokens.length;
    var singles = densityList(tokens, 1, total);
    if (opts.ignoreStopWords) {
      var stop = {}; STOP_WORDS.forEach(function (w) { stop[w] = true; });
      singles = singles.filter(function (s) { return !stop[s.phrase]; });
    }
    return {
      totalWords: total,
      uniqueWords: Object.keys(tokens.reduce(function (a, t) { a[t] = true; return a; }, {})).length,
      singles: singles,
      phrases2: densityList(tokens, 2, total),
      phrases3: densityList(tokens, 3, total)
    };
  }

  TK.register("keyword-density-checker", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Your text</span><textarea class="ta-in" rows="9" placeholder="Paste the page or article text here…"></textarea></label>' +
      '<div class="btn-row"><label class="fld inline"><span>Ignore common stop words (the, and, of…)</span><input type="checkbox" class="stop" checked></label>' +
      '<button type="button" class="btn primary go">Analyse density</button><span class="note stat"></span></div><div class="out"></div>' +
      '<p class="note">Density for a single word = appearances ÷ total words × 100. For an n-word phrase = appearances ÷ (total words − n + 1) × 100 — the number of possible n-word windows, the standard SEO definition. The stop-word filter applies to the single-word list only.</p></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out"), stat = wrap.querySelector(".stat");
    function table(title, rows) {
      if (!rows.length) return "";
      return "<h3>" + title + '</h3><div class="tbl-wrap"><table class="tbl"><tr><th>Keyword / phrase</th><th>Count</th><th>Density</th></tr>' +
        rows.slice(0, 20).map(function (r) { return "<tr><td>" + TK.esc(r.phrase) + "</td><td>" + r.count + "</td><td>" + r.density.toFixed(2) + "%</td></tr>"; }).join("") + "</table></div>";
    }
    wrap.querySelector(".go").addEventListener("click", function () {
      try {
        var r = keywordDensity(wrap.querySelector(".ta-in").value, { ignoreStopWords: wrap.querySelector(".stop").checked });
        stat.textContent = r.totalWords + " words · " + r.uniqueWords + " unique.";
        out.innerHTML = table("Single words", r.singles) + table("2-word phrases", r.phrases2) + table("3-word phrases", r.phrases3);
      } catch (e) { stat.textContent = "⚠ " + e.message; out.innerHTML = ""; }
    });
  }, makeLogic(keywordDensity, { keywordDensity: keywordDensity, tokenize: tokenize, STOP_WORDS: STOP_WORDS }));

  // ═══════════ 3. Meta Tag Generator ═══════════
  function generateMetaTags(f) {
    f = f || {};
    function g(k) { return String(f[k] == null ? "" : f[k]).trim(); }
    var title = g("title"), desc = g("description");
    if (!title) throw new Error("A page title is required.");
    if (!desc) throw new Error("A meta description is required.");
    var lines = [];
    lines.push("<title>" + escXml(title) + "</title>");
    lines.push('<meta name="description" content="' + escXml(desc) + '">');
    if (g("keywords")) lines.push('<meta name="keywords" content="' + escXml(g("keywords")) + '">');
    lines.push('<meta name="robots" content="' + escXml(g("robots") || "index, follow") + '">');
    if (g("author")) lines.push('<meta name="author" content="' + escXml(g("author")) + '">');
    if (g("canonical")) lines.push('<link rel="canonical" href="' + escXml(g("canonical")) + '">');
    if (g("themeColor")) lines.push('<meta name="theme-color" content="' + escXml(g("themeColor")) + '">');
    lines.push("");
    lines.push("<!-- Open Graph (Facebook, LinkedIn, WhatsApp) -->");
    lines.push('<meta property="og:title" content="' + escXml(title) + '">');
    lines.push('<meta property="og:description" content="' + escXml(desc) + '">');
    lines.push('<meta property="og:type" content="' + escXml(g("ogType") || "website") + '">');
    if (g("canonical")) lines.push('<meta property="og:url" content="' + escXml(g("canonical")) + '">');
    if (g("ogImage")) lines.push('<meta property="og:image" content="' + escXml(g("ogImage")) + '">');
    if (g("siteName")) lines.push('<meta property="og:site_name" content="' + escXml(g("siteName")) + '">');
    lines.push("");
    lines.push("<!-- Twitter Card -->");
    lines.push('<meta name="twitter:card" content="' + escXml(g("twitterCard") || "summary_large_image") + '">');
    lines.push('<meta name="twitter:title" content="' + escXml(title) + '">');
    lines.push('<meta name="twitter:description" content="' + escXml(desc) + '">');
    if (g("ogImage")) lines.push('<meta name="twitter:image" content="' + escXml(g("ogImage")) + '">');
    if (g("twitterSite")) lines.push('<meta name="twitter:site" content="' + escXml(g("twitterSite")) + '">');
    return lines.join("\n");
  }

  TK.register("meta-tag-generator", function (root) {
    var fields = [
      { id: "title", label: "Page title", def: "My Page Title" },
      { id: "description", label: "Meta description", def: "A short, honest summary of what this page offers." },
      { id: "keywords", label: "Keywords (optional, comma separated)", def: "" },
      { id: "canonical", label: "Canonical / page URL", def: "https://example.com/my-page" },
      { id: "siteName", label: "Site name (optional)", def: "" },
      { id: "author", label: "Author (optional)", def: "" },
      { id: "ogImage", label: "Social share image URL (optional)", def: "" },
      { id: "ogType", label: "Page type", type: "select", def: "website", options: [{ v: "website", t: "website" }, { v: "article", t: "article" }, { v: "product", t: "product" }, { v: "profile", t: "profile" }] },
      { id: "robots", label: "Robots", type: "select", def: "index, follow", options: [{ v: "index, follow", t: "index, follow" }, { v: "noindex, follow", t: "noindex, follow" }, { v: "index, nofollow", t: "index, nofollow" }, { v: "noindex, nofollow", t: "noindex, nofollow" }] },
      { id: "twitterCard", label: "Twitter card", type: "select", def: "summary_large_image", options: [{ v: "summary_large_image", t: "summary_large_image" }, { v: "summary", t: "summary" }] },
      { id: "twitterSite", label: "Twitter handle (optional, @name)", def: "" },
      { id: "themeColor", label: "Theme colour (optional)", def: "" }
    ];
    var holder = TK.el('<div><div class="gen"></div><label class="fld"><span>Your meta tags — copy into the &lt;head&gt; of your page</span><textarea class="out" rows="16" readonly></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn ghost copy">Copy tags</button><span class="note stat"></span></div></div>');
    root.appendChild(holder);
    var out = holder.querySelector(".out");
    // Reuse the calc scaffold for the form, rendering into the textarea instead.
    var inputs = {};
    var formWrap = holder.querySelector(".gen");
    fields.forEach(function (f) {
      var fld;
      if (f.type === "select") {
        fld = TK.el('<label class="fld"><span>' + TK.esc(f.label) + '</span><select>' + f.options.map(function (o) { return '<option value="' + TK.esc(o.v) + '"' + (o.v === f.def ? " selected" : "") + ">" + TK.esc(o.t) + "</option>"; }).join("") + "</select></label>");
      } else {
        fld = TK.el('<label class="fld"><span>' + TK.esc(f.label) + '</span><input type="text" value="' + TK.esc(f.def) + '"></label>');
      }
      formWrap.appendChild(fld);
      inputs[f.id] = fld.querySelector("input,select");
    });
    function update() {
      var vals = {};
      Object.keys(inputs).forEach(function (k) { vals[k] = inputs[k].value; });
      try { out.value = generateMetaTags(vals); holder.querySelector(".stat").textContent = ""; }
      catch (e) { out.value = ""; holder.querySelector(".stat").textContent = "⚠ " + e.message; }
    }
    Object.keys(inputs).forEach(function (k) { inputs[k].addEventListener("input", update); inputs[k].addEventListener("change", update); });
    holder.querySelector(".copy").addEventListener("click", function () {
      if (out.value && navigator.clipboard) { navigator.clipboard.writeText(out.value); TK.toast("Copied to clipboard"); }
    });
    update();
  }, makeLogic(generateMetaTags, { generateMetaTags: generateMetaTags }));

  // ═══════════ 4. SEO Page Checker ═══════════
  function analyzeHtml(html) {
    var src = String(html == null ? "" : html);
    if (!src.trim()) throw new Error("Paste the page's HTML source first.");
    var doc = new DOMParser().parseFromString(src, "text/html");
    function meta(attr, val) {
      var els = doc.querySelectorAll("meta");
      for (var i = 0; i < els.length; i++) if ((els[i].getAttribute(attr) || "").toLowerCase() === val) return els[i].getAttribute("content") || "";
      return null;
    }
    var checks = [];
    function add(label, status, detail) { checks.push({ label: label, status: status, detail: detail }); }
    var title = doc.title ? doc.title.trim() : "";
    if (!title) add("Title tag", "fail", "No <title> found — every page needs one.");
    else if (title.length >= 30 && title.length <= 60) add("Title tag", "pass", title.length + " characters — in the 30–60 sweet spot.");
    else add("Title tag", "warn", title.length + " characters — aim for 30–60 so it is not cut off in results.");
    var desc = meta("name", "description");
    if (desc === null) add("Meta description", "fail", "Missing — search engines will invent a snippet for you.");
    else if (desc.length >= 120 && desc.length <= 160) add("Meta description", "pass", desc.length + " characters — in the 120–160 sweet spot.");
    else add("Meta description", "warn", desc.length + " characters — aim for 120–160.");
    var h1s = doc.querySelectorAll("h1");
    if (h1s.length === 1) add("Single H1", "pass", "Exactly one <h1>: “" + (h1s[0].textContent || "").trim().slice(0, 60) + "”.");
    else if (h1s.length === 0) add("Single H1", "fail", "No <h1> on the page.");
    else add("Single H1", "warn", h1s.length + " <h1> tags — one clear main heading is the usual advice.");
    var headings = doc.querySelectorAll("h1, h2, h3, h4, h5, h6");
    var orderOk = headings.length > 0 && headings[0].tagName === "H1";
    add("Heading order", orderOk ? "pass" : "warn", headings.length + " headings; " + (orderOk ? "the first is the H1." : "the first heading is not an H1."));
    var imgs = doc.querySelectorAll("img"), noAlt = 0;
    imgs.forEach(function (im) { if (!im.getAttribute("alt")) noAlt++; });
    if (!imgs.length) add("Image alt text", "warn", "No <img> tags found in the pasted source.");
    else if (noAlt === 0) add("Image alt text", "pass", "All " + imgs.length + " images have alt text.");
    else add("Image alt text", "warn", noAlt + " of " + imgs.length + " images are missing alt text.");
    var canonical = doc.querySelector('link[rel="canonical"]');
    add("Canonical URL", canonical ? "pass" : "warn", canonical ? canonical.getAttribute("href") : "No canonical link — worth adding to prevent duplicate-URL dilution.");
    var ogOk = meta("property", "og:title") !== null && meta("property", "og:description") !== null;
    add("Open Graph tags", ogOk ? "pass" : "warn", ogOk ? "og:title and og:description present for social sharing." : "Missing og:title / og:description — shares will look bare.");
    add("Mobile viewport", meta("name", "viewport") !== null ? "pass" : "fail", meta("name", "viewport") !== null ? "Viewport meta present." : "No viewport meta — the page will render zoomed-out on phones.");
    var robots = meta("name", "robots");
    if (robots && /noindex/i.test(robots)) add("Indexing allowed", "fail", "Meta robots says “" + robots + "” — search engines are told NOT to index this page.");
    else add("Indexing allowed", "pass", "No noindex directive found.");
    add("Language attribute", doc.documentElement.getAttribute("lang") ? "pass" : "warn", doc.documentElement.getAttribute("lang") ? "html lang=“" + doc.documentElement.getAttribute("lang") + "”." : "No lang attribute on <html>.");
    var links = doc.querySelectorAll("a[href]");
    var bodyText = doc.body ? (doc.body.textContent || "") : "";
    var words = bodyText.split(/\s+/).filter(Boolean).length;
    if (words >= 300) add("Content length", "pass", words + " words of body text.");
    else if (words >= 100) add("Content length", "warn", words + " words — thin pages struggle to rank; 300+ is a healthier floor.");
    else add("Content length", "fail", "Only " + words + " words of body text found.");
    var score = Math.round(100 * checks.reduce(function (a, c) { return a + (c.status === "pass" ? 1 : c.status === "warn" ? 0.5 : 0); }, 0) / checks.length);
    return { score: score, checks: checks, stats: { titleLength: title.length, descriptionLength: desc === null ? 0 : desc.length, h1Count: h1s.length, headings: headings.length, images: imgs.length, imagesMissingAlt: noAlt, links: links.length, words: words } };
  }

  TK.register("seo-page-checker", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Page HTML source</span><textarea class="ta-in" rows="10" placeholder="Open the page, press Ctrl+U (View Source), copy everything and paste it here…"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Run SEO check</button><span class="note stat"></span></div><div class="out"></div>' +
      '<p class="note">This checks the source you paste — the same checks a crawler-based audit starts with. It cannot see live response headers, page speed, backlinks or how the page renders after JavaScript; those need a server-side audit.</p></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out"), stat = wrap.querySelector(".stat");
    wrap.querySelector(".go").addEventListener("click", function () {
      try {
        var r = analyzeHtml(wrap.querySelector(".ta-in").value);
        stat.textContent = "";
        var icon = { pass: "✅", warn: "⚠️", fail: "❌" };
        out.innerHTML = '<h3>SEO score: ' + r.score + ' / 100</h3><div class="tbl-wrap"><table class="tbl"><tr><th>Check</th><th>Result</th><th>Detail</th></tr>' +
          r.checks.map(function (c) { return "<tr><td>" + TK.esc(c.label) + "</td><td>" + icon[c.status] + " " + c.status + "</td><td>" + TK.esc(c.detail) + "</td></tr>"; }).join("") + "</table></div>" +
          '<p class="note">' + r.stats.words + " words · " + r.stats.links + " links · " + r.stats.images + " images · title " + r.stats.titleLength + " chars · description " + r.stats.descriptionLength + " chars.</p>";
      } catch (e) { stat.textContent = "⚠ " + e.message; out.innerHTML = ""; }
    });
  }, makeLogic(analyzeHtml, { analyzeHtml: analyzeHtml }));
})();
