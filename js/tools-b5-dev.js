// ToolKaro Batch 5 — HTTP Tester. An honest, CORS-aware request tool:
// requests run through the browser's fetch, so they succeed against
// CORS-enabled APIs and fail — with a plain explanation — against targets
// that do not allow browser calls. No fake success paths.
(function () {
  "use strict";

  function parseHeaders(text) {
    var out = {};
    String(text || "").split(/\n+/).forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var idx = line.indexOf(":");
      if (idx < 1) throw new Error("Header line needs the form  Name: value  — got: " + line);
      out[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    });
    return out;
  }
  function buildRequest(cfg) {
    var headers = parseHeaders(cfg.headers || "");
    if (cfg.bearer) headers["Authorization"] = "Bearer " + String(cfg.bearer).trim();
    else if (cfg.basicUser != null && String(cfg.basicUser) !== "") headers["Authorization"] = "Basic " + btoa(String(cfg.basicUser) + ":" + String(cfg.basicPass || ""));
    var opts = { method: (cfg.method || "GET").toUpperCase(), headers: headers };
    if (opts.method !== "GET" && opts.method !== "HEAD" && cfg.body) {
      opts.body = cfg.body;
      var hasCt = Object.keys(headers).some(function (k) { return k.toLowerCase() === "content-type"; });
      if (!hasCt && cfg.contentType) headers["Content-Type"] = cfg.contentType;
    }
    return { url: cfg.url, options: opts };
  }

  TK.register("http-tester", function (root) {
    var wrap = TK.el('<div>' +
      '<div class="btn-row"><label class="fld inline"><span>Method</span><select class="method"><option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option><option>DELETE</option><option>HEAD</option><option>OPTIONS</option></select></label>' +
      '<label class="fld grow"><span>URL</span><input class="url" value="https://api.github.com/zen" style="width:100%"></label>' +
      '<button type="button" class="btn primary send">Send request</button></div>' +
      '<label class="fld"><span>Headers (one per line, Name: value)</span><textarea class="headers" rows="3" placeholder="Accept: application/json"></textarea></label>' +
      '<label class="fld"><span>Body</span><textarea class="body" rows="4" placeholder=\'{"hello":"world"}\'></textarea></label>' +
      '<div class="btn-row"><label class="fld grow"><span>Bearer token (optional)</span><input class="bearer" type="password" autocomplete="off"></label><label class="fld"><span>Basic auth user (optional)</span><input class="buser"></label><label class="fld"><span>Basic auth password</span><input class="bpass" type="password" autocomplete="off"></label></div>' +
      '<label class="fld inline"><span>Body content type</span><select class="ct"><option value="application/json">application/json</option><option value="text/plain">text/plain</option><option value="application/x-www-form-urlencoded">application/x-www-form-urlencoded</option></select></label>' +
      '<div class="tool-out"></div>' +
      '<p class="note">Requests are sent by your browser with fetch. APIs that send CORS headers (most public APIs) work fully. If a target does not allow browser calls, the request is blocked by the browser itself — the result panel will say so plainly instead of pretending.</p></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".tool-out");
    wrap.querySelector(".send").addEventListener("click", async function () {
      var cfg = { method: wrap.querySelector(".method").value, url: wrap.querySelector(".url").value.trim(),
        headers: wrap.querySelector(".headers").value, body: wrap.querySelector(".body").value, contentType: wrap.querySelector(".ct").value, bearer: wrap.querySelector(".bearer").value, basicUser: wrap.querySelector(".buser").value, basicPass: wrap.querySelector(".bpass").value };
      var req;
      try { req = buildRequest(cfg); } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; return; }
      if (!/^https?:\/\//i.test(req.url)) { out.innerHTML = '<p class="err">⚠ Enter a full http(s) URL.</p>'; return; }
      out.innerHTML = '<p class="note">Sending…</p>';
      var t0 = performance.now();
      try {
        var ctrl = new AbortController();
        var timer = setTimeout(function () { ctrl.abort(); }, 30000);
        req.options.signal = ctrl.signal;
        var res = await fetch(req.url, req.options);
        clearTimeout(timer);
        var ms = Math.round(performance.now() - t0);
        var text = await res.text();
        var headerRows = "";
        res.headers.forEach(function (v, k) { headerRows += "<tr><td>" + TK.esc(k) + "</td><td>" + TK.esc(v) + "</td></tr>"; });
        var pretty = text;
        try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch (e) { /* not JSON */ }
        out.innerHTML = "<p><strong>" + res.status + " " + TK.esc(res.statusText) + "</strong> · " + ms + " ms · " + TK.fmtBytes(new Blob([text]).size) + "</p>" +
          '<table class="tbl"><tbody>' + headerRows + "</tbody></table>" +
          '<label class="fld"><span>Response body</span><textarea rows="12" readonly>' + TK.esc(pretty.slice(0, 200000)) + "</textarea></label>";
      } catch (e) {
        var ms2 = Math.round(performance.now() - t0);
        out.innerHTML = '<p class="err">⚠ The request failed before a response arrived (' + ms2 + ' ms).</p>' +
          "<p>Most likely cause: <strong>CORS</strong> — the target server did not send an <code>Access-Control-Allow-Origin</code> header, so the browser refused to expose the response to this page. The same request would typically work from curl, Postman or your own server, because CORS is a browser-only rule. Other possibilities: the URL is unreachable, the site is down, or (for http:// URLs on an https page) mixed-content blocking.</p>" +
          "<p class='note'>Error reported by the browser: " + TK.esc(e.message || String(e)) + "</p>";
      }
    });
  }, { parseHeaders: parseHeaders, buildRequest: buildRequest });
})();
