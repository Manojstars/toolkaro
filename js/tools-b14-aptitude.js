// ToolKaro Batch 14 — Aptitude practice (quant & reasoning), category exam.
// Ten PRACTICE MAKERS for competitive exams (SSC / banking / railways style):
// the user enters a seed, a question count and a difficulty, and the tool
// deterministically generates a fresh practice set PLUS a separated answer
// key with a worked solution (formula + substitution) for every question.
// Every answer is derived by the actual maths from the generated parameters
// (stored on each question as `params` so tests can recompute them) —
// nothing is hard-coded. Differentiation: the study/maths categories hold
// school-topic worksheet makers and one-problem labs (e.g.
// percentage-change-maths-lab); these are competitive-exam aptitude sets —
// mixed question types per topic, seeded so a set can be reprinted exactly,
// with an exam-style answer key.
(function () {
  "use strict";

  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function inr(n) {
    var r = round2(n);
    return "₹" + r.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
  function makeLogic(main, extra) {
    var fn = function () { return main.apply(null, arguments); };
    Object.keys(extra || {}).forEach(function (k) { fn[k] = extra[k]; });
    return fn;
  }
  function num(v, label, min) {
    var n = Number(v);
    if (!isFinite(n)) throw new Error(label + " must be a number.");
    if (min != null && n < min) throw new Error(label + " must be at least " + min + ".");
    return n;
  }
  function tableHTML(headers, bodyRows) {
    return '<table class="inv-table"><thead><tr>' + headers.map(function (h) { return "<th>" + TK.esc(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + bodyRows.map(function (r) {
        return "<tr>" + r.map(function (c) { return "<td>" + TK.esc(String(c == null ? "" : c)) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
  }
  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(String(p[1])) + "</strong><span>" + TK.esc(String(p[0])) + "</span></div>";
    }).join("") + "</div>";
  }
  function textButtons(out, text, filename) {
    var row = TK.el('<div class="btn-row"><button type="button" class="btn ghost c">Copy worksheet</button><button type="button" class="btn ghost d">Download worksheet (.txt)</button></div>');
    row.querySelector(".c").addEventListener("click", function () { if (navigator.clipboard) navigator.clipboard.writeText(text); TK.toast("Copied to clipboard"); });
    row.querySelector(".d").addEventListener("click", function () { TK.downloadText(text, filename, "text/plain;charset=utf-8"); });
    out.appendChild(row);
  }

  // ── Seeded RNG (mulberry32) + small helpers ──────────────────────────
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function ri(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function fmt(n) { var r = round2(n); return String(r); }
  function gcd(a, b) { return b === 0 ? a : gcd(b, a % b); }
  function lcm(a, b) { return a * b / gcd(a, b); }

  function parseInput(input) {
    input = input || {};
    var seed = num(input.seed == null ? 1 : input.seed, "Seed");
    if (Math.floor(seed) !== seed || seed < 0 || seed > 999999999) throw new Error("Seed must be a whole number between 0 and 999999999 — the same seed always prints the same set.");
    var count = num(input.count == null ? 5 : input.count, "Number of questions");
    if (Math.floor(count) !== count || count < 1 || count > 30) throw new Error("Number of questions must be a whole number between 1 and 30.");
    var difficulty = String(input.difficulty == null ? "medium" : input.difficulty);
    if (["easy", "medium", "hard"].indexOf(difficulty) < 0) throw new Error("Difficulty must be easy, medium or hard.");
    return { seed: seed, count: count, difficulty: difficulty };
  }
  // Shared finish: attach the printable worksheet text (questions, then a
  // clearly separated answer key with worked solutions).
  function finish(title, meta, questions) {
    var lines = [title, "Seed " + meta.seed + " · " + questions.length + " questions · Difficulty: " + meta.difficulty, ""];
    questions.forEach(function (q, i) { lines.push("Q" + (i + 1) + ". " + q.q); });
    lines.push("", "==================== ANSWER KEY (with worked solutions) ====================", "");
    questions.forEach(function (q, i) { lines.push("Q" + (i + 1) + ". Answer: " + q.answer); lines.push("   Solution: " + q.solution); });
    return { seed: meta.seed, count: questions.length, difficulty: meta.difficulty, questions: questions, text: lines.join("\n") };
  }
  // Custom shell for the makers: seed / count / difficulty fields, one
  // Generate button, questions first and the answer key in its own section.
  function makerShell(root, opts) {
    var wrap = TK.el('<div class="b14-tool"><p class="note">' + opts.note + "</p>" +
      '<div class="calc-fields b14-fields"></div>' +
      '<div class="btn-row"><button type="button" class="btn primary b14-run">Generate practice set</button></div>' +
      '<div class="b14-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var fieldsWrap = wrap.querySelector(".b14-fields");
    var seedFld = TK.el('<label class="fld"><span>Seed (same seed = same set)</span><input type="number" class="f-seed" value="' + opts.seed + '" step="1"></label>');
    var countFld = TK.el('<label class="fld"><span>Number of questions (1–30)</span><input type="number" class="f-count" value="' + opts.count + '" step="1"></label>');
    var diffFld = TK.el('<label class="fld"><span>Difficulty</span><select class="f-difficulty"><option value="easy">Easy</option><option value="medium" selected>Medium</option><option value="hard">Hard</option></select></label>');
    fieldsWrap.appendChild(seedFld); fieldsWrap.appendChild(countFld); fieldsWrap.appendChild(diffFld);
    var out = wrap.querySelector(".b14-out");
    function run() {
      try {
        var r = opts.gen({ seed: parseFloat(wrap.querySelector(".f-seed").value), count: parseFloat(wrap.querySelector(".f-count").value), difficulty: wrap.querySelector(".f-difficulty").value });
        var qHTML = r.questions.map(function (q, i) { return "<p><strong>Q" + (i + 1) + ".</strong> " + TK.esc(q.q) + "</p>"; }).join("");
        var kHTML = r.questions.map(function (q, i) { return "<p><strong>Q" + (i + 1) + ".</strong> <strong>" + TK.esc(q.answer) + "</strong><br><span class='muted'>" + TK.esc(q.solution) + "</span></p>"; }).join("");
        out.innerHTML = statGrid([["Questions", r.questions.length], ["Seed", r.seed], ["Difficulty", r.difficulty]]) +
          "<h4>Practice questions</h4>" + qHTML +
          "<h4>Answer key — with worked solutions (separate section: print the questions first, check later)</h4>" + kHTML;
        textButtons(out, r.text, opts.file);
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".b14-run").addEventListener("click", run);
    run();
  }
  var NOTE_TAIL = " Enter a seed, how many questions, and a difficulty — the set is generated on the spot and the <strong>answer key with a worked solution for every question</strong> sits in a separate section below. The same seed always reprints the same set. This is competitive-exam aptitude practice (SSC/banking style), not a school worksheet: the study and maths categories hold topic worksheet makers and one-problem labs, while these makers drill mixed exam-type questions with an exam-style key.";

  // ═══════════ 1. Percentage Aptitude Practice Maker ═══════════
  function genPercentage(input) {
    var meta = parseInput(input), rng = mulberry32(meta.seed), qs = [];
    var mult = meta.difficulty === "easy" ? 10 : meta.difficulty === "hard" ? 1 : 5;
    for (var i = 0; i < meta.count; i++) {
      var kind = ["of", "whatpct", "change"][i % 3];
      if (kind === "of") {
        var base = ri(rng, 4, 40) * mult * 10, pct = ri(rng, 2, 30) * (meta.difficulty === "easy" ? 5 : 1);
        var ans = round2(base * pct / 100);
        qs.push({ q: "What is " + pct + "% of " + base + "?", answer: fmt(ans), solution: "Formula: value = base × percent ÷ 100. Substitution: " + base + " × " + pct + " ÷ 100 = " + fmt(ans) + ".", params: { kind: kind, base: base, pct: pct } });
      } else if (kind === "whatpct") {
        var whole = ri(rng, 4, 40) * mult * 5, part = ri(rng, 1, whole);
        var ans2 = round2(part / whole * 100);
        qs.push({ q: part + " is what percent of " + whole + "?", answer: fmt(ans2) + "%", solution: "Formula: percent = part ÷ whole × 100. Substitution: " + part + " ÷ " + whole + " × 100 = " + fmt(ans2) + "%.", params: { kind: kind, part: part, whole: whole } });
      } else {
        var from = ri(rng, 4, 40) * mult * 5, delta = ri(rng, 1, 30) * mult, up = rng() < 0.5;
        var to = up ? from + delta : Math.max(1, from - delta); delta = Math.abs(to - from);
        var ans3 = round2((to - from) / from * 100);
        qs.push({ q: "A value changes from " + from + " to " + to + ". Find the percentage " + (to >= from ? "increase" : "decrease") + ".", answer: fmt(Math.abs(ans3)) + "% " + (to >= from ? "increase" : "decrease"), solution: "Formula: % change = (new − old) ÷ old × 100. Substitution: (" + to + " − " + from + ") ÷ " + from + " × 100 = " + fmt(ans3) + "%, i.e. a " + fmt(Math.abs(ans3)) + "% " + (to >= from ? "increase" : "decrease") + ".", params: { kind: kind, from: from, to: to } });
      }
    }
    return finish("Percentage Aptitude Practice Set", meta, qs);
  }
  TK.register("percentage-aptitude-practice-maker", function (root) {
    makerShell(root, { note: "<strong>Percentage aptitude practice</strong> — percent-of, what-percent and percentage-change questions mixed the way SSC/banking papers mix them." + NOTE_TAIL, seed: 7, count: 6, file: "percentage-practice.txt", gen: genPercentage });
  }, makeLogic(genPercentage, { genPercentage: genPercentage }));

  // ═══════════ 2. Profit and Loss Practice Maker ═══════════
  function genProfitLoss(input) {
    var meta = parseInput(input), rng = mulberry32(meta.seed), qs = [];
    var pcts = meta.difficulty === "easy" ? [5, 10, 20, 25, 50] : [4, 6, 8, 12, 15, 16, 18, 24, 28, 32];
    for (var i = 0; i < meta.count; i++) {
      var kind = ["sp-profit", "sp-loss", "pct", "cp"][i % 4], pct = pick(rng, pcts), cp = ri(rng, 4, 60) * 50;
      if (kind === "sp-profit") {
        var sp = round2(cp * (1 + pct / 100));
        qs.push({ q: "An article is bought for " + inr(cp) + " and sold at a profit of " + pct + "%. Find the selling price.", answer: inr(sp), solution: "Formula: SP = CP × (1 + profit% ÷ 100). Substitution: " + inr(cp) + " × (1 + " + pct + " ÷ 100) = " + inr(sp) + " (profit = " + inr(round2(sp - cp)) + ").", params: { kind: kind, cp: cp, pct: pct } });
      } else if (kind === "sp-loss") {
        var sp2 = round2(cp * (1 - pct / 100));
        qs.push({ q: "An article is bought for " + inr(cp) + " and sold at a loss of " + pct + "%. Find the selling price.", answer: inr(sp2), solution: "Formula: SP = CP × (1 − loss% ÷ 100). Substitution: " + inr(cp) + " × (1 − " + pct + " ÷ 100) = " + inr(sp2) + " (loss = " + inr(round2(cp - sp2)) + ").", params: { kind: kind, cp: cp, pct: pct } });
      } else if (kind === "pct") {
        var up = rng() < 0.5, p2 = pick(rng, pcts), sp3 = round2(cp * (up ? 1 + p2 / 100 : 1 - p2 / 100));
        var ans = round2((sp3 - cp) / cp * 100);
        qs.push({ q: "An article bought for " + inr(cp) + " is sold for " + inr(sp3) + ". Find the profit or loss percent.", answer: fmt(Math.abs(ans)) + "% " + (ans >= 0 ? "profit" : "loss"), solution: "Formula: % = (SP − CP) ÷ CP × 100. Substitution: (" + inr(sp3) + " − " + inr(cp) + ") ÷ " + inr(cp) + " × 100 = " + fmt(ans) + "%, i.e. a " + fmt(Math.abs(ans)) + "% " + (ans >= 0 ? "profit" : "loss") + ".", params: { kind: kind, cp: cp, sp: sp3 } });
      } else {
        var sp4 = round2(cp * (1 + pct / 100));
        qs.push({ q: "An article is sold for " + inr(sp4) + " at a profit of " + pct + "%. Find its cost price.", answer: inr(cp), solution: "Formula: CP = SP ÷ (1 + profit% ÷ 100). Substitution: " + inr(sp4) + " ÷ (1 + " + pct + " ÷ 100) = " + inr(cp) + ".", params: { kind: kind, sp: sp4, pct: pct } });
      }
    }
    return finish("Profit and Loss Practice Set", meta, qs);
  }
  TK.register("profit-and-loss-practice-maker", function (root) {
    makerShell(root, { note: "<strong>Profit and loss practice</strong> — selling price from CP and %, profit/loss % from CP and SP, and CP back-worked from SP, in exam rotation." + NOTE_TAIL, seed: 11, count: 8, file: "profit-loss-practice.txt", gen: genProfitLoss });
  }, makeLogic(genProfitLoss, { genProfitLoss: genProfitLoss }));

  // ═══════════ 3. Time and Work Practice Maker ═══════════
  function genTimeWork(input) {
    var meta = parseInput(input), rng = mulberry32(meta.seed), qs = [];
    function nicePair() { // a, b with (a*b) divisible by (a+b) so "together" is whole
      for (var t = 0; t < 60; t++) { var a = ri(rng, 4, 30), b = ri(rng, 4, 30); if (a !== b && (a * b) % (a + b) === 0) return [a, b]; }
      return [6, 3];
    }
    for (var i = 0; i < meta.count; i++) {
      var kind = ["together", "alone", "mendays"][i % 3], pr = nicePair(), a = pr[0], b = pr[1];
      if (kind === "together") {
        var L = lcm(a, b), together = (a * b) / (a + b);
        qs.push({ q: "A can finish a work in " + a + " days and B can finish it in " + b + " days. Working together, in how many days will they finish it?", answer: fmt(together) + " days", solution: "LCM method: take total work = LCM(" + a + ", " + b + ") = " + L + " units. A does " + L + " ÷ " + a + " = " + (L / a) + " units/day, B does " + L + " ÷ " + b + " = " + (L / b) + " units/day. Together " + ((L / a) + (L / b)) + " units/day, so days = " + L + " ÷ " + ((L / a) + (L / b)) + " = " + fmt(together) + ".", params: { kind: kind, a: a, b: b } });
      } else if (kind === "alone") {
        var t2 = (a * b) / (a + b), L2 = lcm(a, b);
        qs.push({ q: "A and B together can finish a work in " + fmt(t2) + " days. A alone can finish it in " + a + " days. In how many days can B alone finish it?", answer: b + " days", solution: "LCM method: total work = LCM(" + a + ", " + fmt(t2) + ") = " + L2 + " units. Together they do " + L2 + " ÷ " + fmt(t2) + " = " + (L2 / t2) + " units/day; A does " + L2 + " ÷ " + a + " = " + (L2 / a) + " units/day, so B does " + ((L2 / t2) - (L2 / a)) + " units/day and needs " + L2 + " ÷ " + ((L2 / t2) - (L2 / a)) + " = " + b + " days.", params: { kind: kind, together: t2, a: a, answer: b } });
      } else {
        var m1 = ri(rng, 3, 24), d1 = ri(rng, 4, 30), m2 = m1 * ri(rng, 2, 3), days = m1 * d1 / m2;
        qs.push({ q: m1 + " workers can complete a job in " + d1 + " days. How many days will " + m2 + " workers take to complete the same job?", answer: fmt(days) + " days", solution: "Formula: total work is constant, so M1 × D1 = M2 × D2. Substitution: " + m1 + " × " + d1 + " = " + m2 + " × D2, so D2 = " + (m1 * d1) + " ÷ " + m2 + " = " + fmt(days) + " days.", params: { kind: kind, m1: m1, d1: d1, m2: m2 } });
      }
    }
    return finish("Time and Work Practice Set", meta, qs);
  }
  TK.register("time-and-work-practice-maker", function (root) {
    makerShell(root, { note: "<strong>Time and work practice</strong> — together-time, one-worker-alone and men-days questions, solved in the key by the LCM (total-work units) method examiners expect." + NOTE_TAIL, seed: 5, count: 6, file: "time-work-practice.txt", gen: genTimeWork });
  }, makeLogic(genTimeWork, { genTimeWork: genTimeWork }));

  // ═══════════ 4. Time, Speed and Distance Practice Maker ═══════════
  function genTSD(input) {
    var meta = parseInput(input), rng = mulberry32(meta.seed), qs = [];
    for (var i = 0; i < meta.count; i++) {
      var kind = ["speed", "distance", "convert", "average"][i % 4];
      if (kind === "speed") {
        var t = ri(rng, 2, 9), s = ri(rng, 15, 90), d = s * t;
        qs.push({ q: "A train covers " + d + " km in " + t + " hours at a uniform speed. Find its speed.", answer: s + " km/h", solution: "Formula: speed = distance ÷ time. Substitution: " + d + " ÷ " + t + " = " + s + " km/h.", params: { kind: kind, distance: d, time: t } });
      } else if (kind === "distance") {
        var s2 = ri(rng, 12, 80), t2 = ri(rng, 2, 8), d2 = s2 * t2;
        qs.push({ q: "A bus travels at " + s2 + " km/h for " + t2 + " hours. How far does it go?", answer: d2 + " km", solution: "Formula: distance = speed × time. Substitution: " + s2 + " × " + t2 + " = " + d2 + " km.", params: { kind: kind, speed: s2, time: t2 } });
      } else if (kind === "convert") {
        var ms = ri(rng, 2, 25), k2 = round2(ms * 18 / 5);
        if (rng() < 0.5) {
          qs.push({ q: "Convert " + fmt(k2) + " km/h into m/s.", answer: fmt(ms) + " m/s", solution: "Formula: m/s = km/h × 5/18. Substitution: " + fmt(k2) + " × 5 ÷ 18 = " + fmt(ms) + " m/s.", params: { kind: "kmh-to-ms", kmh: k2 } });
        } else {
          qs.push({ q: "Convert " + ms + " m/s into km/h.", answer: fmt(k2) + " km/h", solution: "Formula: km/h = m/s × 18/5. Substitution: " + ms + " × 18 ÷ 5 = " + fmt(k2) + " km/h.", params: { kind: "ms-to-kmh", ms: ms } });
        }
      } else {
        var v1 = ri(rng, 2, 12) * 10, v2 = ri(rng, 2, 12) * 10; if (v2 === v1) v2 += 10;
        var avg = round2(2 * v1 * v2 / (v1 + v2));
        qs.push({ q: "A car travels a certain distance at " + v1 + " km/h and returns over the same distance at " + v2 + " km/h. Find its average speed for the whole journey.", answer: fmt(avg) + " km/h", solution: "Formula (equal distances): average speed = 2 × v1 × v2 ÷ (v1 + v2). Substitution: 2 × " + v1 + " × " + v2 + " ÷ (" + v1 + " + " + v2 + ") = " + fmt(avg) + " km/h. (Not the plain mean of the two speeds.)", params: { kind: kind, v1: v1, v2: v2 } });
      }
    }
    return finish("Time, Speed and Distance Practice Set", meta, qs);
  }
  TK.register("time-speed-distance-practice-maker", function (root) {
    makerShell(root, { note: "<strong>Time, speed and distance practice</strong> — speed/distance basics, km/h ↔ m/s conversion and the equal-distance average-speed trap, in exam rotation." + NOTE_TAIL, seed: 9, count: 8, file: "tsd-practice.txt", gen: genTSD });
  }, makeLogic(genTSD, { genTSD: genTSD }));

  // ═══════════ 5. Simple & Compound Interest Practice Maker ═══════════
  function genInterest(input) {
    var meta = parseInput(input), rng = mulberry32(meta.seed), qs = [];
    var rates = meta.difficulty === "easy" ? [5, 10, 20] : meta.difficulty === "hard" ? [6, 8, 12, 15, 18] : [5, 8, 10, 12, 15];
    for (var i = 0; i < meta.count; i++) {
      var kind = ["si", "ci", "diff", "si-amount"][i % 4];
      var P = ri(rng, 4, 40) * 500, r = pick(rng, rates), t = ri(rng, 2, meta.difficulty === "hard" ? 5 : 3);
      if (kind === "si") {
        var si = round2(P * r * t / 100);
        qs.push({ q: "Find the simple interest on " + inr(P) + " at " + r + "% per annum for " + t + " years.", answer: inr(si), solution: "Formula: SI = P × R × T ÷ 100. Substitution: " + inr(P) + " × " + r + " × " + t + " ÷ 100 = " + inr(si) + ".", params: { kind: kind, p: P, r: r, t: t } });
      } else if (kind === "ci") {
        var amt = round2(P * Math.pow(1 + r / 100, t)), ci = round2(amt - P);
        qs.push({ q: "Find the compound interest on " + inr(P) + " at " + r + "% per annum for " + t + " years, compounded annually.", answer: inr(ci), solution: "Formula: Amount = P × (1 + R ÷ 100)^T, CI = Amount − P. Substitution: " + inr(P) + " × (1 + " + r + " ÷ 100)^" + t + " = " + inr(amt) + ", so CI = " + inr(amt) + " − " + inr(P) + " = " + inr(ci) + ".", params: { kind: kind, p: P, r: r, t: t } });
      } else if (kind === "diff") {
        var diff = round2(P * Math.pow(r / 100, 2));
        qs.push({ q: "Find the difference between compound interest and simple interest on " + inr(P) + " at " + r + "% per annum for 2 years.", answer: inr(diff), solution: "Formula (2 years): CI − SI = P × (R ÷ 100)². Substitution: " + inr(P) + " × (" + r + " ÷ 100)² = " + inr(diff) + ".", params: { kind: kind, p: P, r: r, t: 2 } });
      } else {
        var si2 = round2(P * r * t / 100), amt2 = round2(P + si2);
        qs.push({ q: "What amount will " + inr(P) + " become in " + t + " years at " + r + "% per annum simple interest?", answer: inr(amt2), solution: "Formula: Amount = P + SI = P × (1 + R × T ÷ 100). Substitution: SI = " + inr(P) + " × " + r + " × " + t + " ÷ 100 = " + inr(si2) + ", so Amount = " + inr(P) + " + " + inr(si2) + " = " + inr(amt2) + ".", params: { kind: kind, p: P, r: r, t: t } });
      }
    }
    return finish("Simple and Compound Interest Practice Set", meta, qs);
  }
  TK.register("simple-compound-interest-practice-maker", function (root) {
    makerShell(root, { note: "<strong>Simple & compound interest practice</strong> — SI, CI (annual compounding), the 2-year CI−SI difference shortcut and amount questions, in exam rotation." + NOTE_TAIL, seed: 3, count: 8, file: "interest-practice.txt", gen: genInterest });
  }, makeLogic(genInterest, { genInterest: genInterest }));

  // ═══════════ 6. Number Series Practice Maker ═══════════
  // Every series is BUILT from a rule; the missing term is computed by
  // applying that same rule one more step — never a stored answer.
  function genSeries(input) {
    var meta = parseInput(input), rng = mulberry32(meta.seed), qs = [];
    for (var i = 0; i < meta.count; i++) {
      var rule = ["arithmetic", "geometric", "squares", "growing-diff", "fibonacci"][i % 5], shown = [], ans, sol, params;
      if (rule === "arithmetic") {
        var a = ri(rng, 2, 40), d = ri(rng, 2, 15) * (rng() < 0.25 ? -1 : 1); if (d === 0) d = 3;
        for (var k = 0; k < 5; k++) shown.push(a + k * d);
        ans = a + 5 * d;
        sol = "Rule: each term adds the same difference " + d + " (an arithmetic series). Last shown term " + shown[4] + " + " + d + " = " + ans + ".";
        params = { rule: rule, start: a, diff: d, shown: shown.slice() };
      } else if (rule === "geometric") {
        var g = ri(rng, 2, 12), ratio = pick(rng, [2, 3]);
        for (var k2 = 0; k2 < 5; k2++) shown.push(g * Math.pow(ratio, k2));
        ans = g * Math.pow(ratio, 5);
        sol = "Rule: each term is multiplied by " + ratio + " (a geometric series). Last shown term " + shown[4] + " × " + ratio + " = " + ans + ".";
        params = { rule: rule, start: g, ratio: ratio, shown: shown.slice() };
      } else if (rule === "squares") {
        var c = ri(rng, 1, 9) * (rng() < 0.4 ? -1 : 1);
        for (var k3 = 1; k3 <= 5; k3++) shown.push(k3 * k3 + c);
        ans = 36 + c;
        sol = "Rule: the terms are 1², 2², 3², … each " + (c >= 0 ? "plus " + c : "minus " + Math.abs(c)) + ". Next is 6² " + (c >= 0 ? "+ " + c : "− " + Math.abs(c)) + " = " + ans + ".";
        params = { rule: rule, offset: c, shown: shown.slice() };
      } else if (rule === "growing-diff") {
        var s = ri(rng, 1, 20), d0 = ri(rng, 1, 6), step = ri(rng, 1, 4), cur = s;
        shown.push(cur);
        for (var k4 = 0; k4 < 4; k4++) { cur += d0 + k4 * step; shown.push(cur); }
        ans = cur + d0 + 4 * step;
        sol = "Rule: the gaps grow by " + step + " each time — gaps are " + [0, 1, 2, 3].map(function (j) { return d0 + j * step; }).join(", ") + ", so the next gap is " + (d0 + 4 * step) + " and the next term is " + cur + " + " + (d0 + 4 * step) + " = " + ans + ".";
        params = { rule: rule, start: s, firstDiff: d0, step: step, shown: shown.slice() };
      } else {
        var f1 = ri(rng, 1, 9), f2 = ri(rng, 1, 9), seq = [f1, f2];
        while (seq.length < 5) seq.push(seq[seq.length - 1] + seq[seq.length - 2]);
        shown = seq.slice(); ans = seq[4] + seq[3];
        sol = "Rule: each term is the sum of the previous two (Fibonacci-style). Next term = " + seq[3] + " + " + seq[4] + " = " + ans + ".";
        params = { rule: rule, a: f1, b: f2, shown: shown.slice() };
      }
      qs.push({ q: "Find the next term of the series: " + shown.join(", ") + ", ?", answer: String(ans), solution: sol, params: params });
    }
    return finish("Number Series Practice Set", meta, qs);
  }
  TK.register("number-series-practice-maker", function (root) {
    makerShell(root, { note: "<strong>Number series practice</strong> — arithmetic, geometric, square-based, growing-gap and Fibonacci-style series; the key names the rule before giving the term, because spotting the rule is the skill being drilled." + NOTE_TAIL, seed: 21, count: 10, file: "number-series-practice.txt", gen: genSeries });
  }, makeLogic(genSeries, { genSeries: genSeries }));

  // ═══════════ 7. Blood Relations Practice Maker ═══════════
  // A family chain is generated first (names + genders + links); the
  // asked relation is then composed from that chain with a fixed
  // relation vocabulary — the answer follows from the chain, not a script.
  var MALE = ["Aarav", "Rohan", "Kiran", "Vikram", "Arjun", "Nikhil", "Rahul", "Sanjay", "Deepak", "Manoj"];
  var FEMALE = ["Ananya", "Priya", "Meera", "Kavya", "Divya", "Shreya", "Pooja", "Neha", "Lakshmi", "Rekha"];
  function relWord(gap, gender, middleGender, down) {
    if (!down) { // ancestor of the last person
      if (gap === 1) return gender === "M" ? "Father" : "Mother";
      var base = gender === "M" ? "Grandfather" : "Grandmother";
      var pre = middleGender === "M" ? "Paternal " : "Maternal ";
      return gap === 2 ? pre + base : pre + "Great-" + base.toLowerCase();
    }
    if (gap === 1) return gender === "M" ? "Son" : "Daughter";
    var b2 = gender === "M" ? "Grandson" : "Granddaughter";
    return gap === 2 ? b2 : "Great-" + b2.toLowerCase();
  }
  function genBlood(input) {
    var meta = parseInput(input), rng = mulberry32(meta.seed), qs = [];
    for (var i = 0; i < meta.count; i++) {
      var kind = ["ancestor", "descendant", "sibling-parent", "spouse-parent"][i % 4];
      var used = {};
      function person(gender) {
        var pool = gender === "M" ? MALE : FEMALE, name;
        do { name = pick(rng, pool); } while (used[name]);
        used[name] = true; return { name: name, gender: gender };
      }
      if (kind === "ancestor" || kind === "descendant") {
        var gap = ri(rng, 2, 3), chain = [person(rng() < 0.5 ? "M" : "F")];
        for (var s = 0; s < gap; s++) chain.push(person(rng() < 0.5 ? "M" : "F"));
        var stmts = [];
        for (var j = 0; j < gap; j++) stmts.push(chain[j].name + " is the " + (chain[j].gender === "M" ? "father" : "mother") + " of " + chain[j + 1].name);
        var down = kind === "descendant";
        var fromP = down ? chain[gap] : chain[0], toP = down ? chain[0] : chain[gap];
        // The paternal/maternal side of an ANCESTOR is decided by the
        // target's own parent — the person the line reaches the target
        // through — which is chain[gap-1], NOT chain[1] (the ancestor's
        // child). (Audit fix: using chain[1] mislabelled ~52% of
        // great-grandparent keys.) For a descendant question there is no
        // paternal/maternal label, so the argument is unused there.
        var sidePerson = chain[gap - 1];
        var ans = relWord(gap, fromP.gender, sidePerson.gender, down);
        qs.push({
          q: stmts.join(". ") + ". How is " + fromP.name + " related to " + toP.name + "?",
          answer: ans,
          solution: "Walk the chain: " + chain.map(function (p) { return p.name; }).join(" → ") + " spans " + gap + " generation(s). " + fromP.name + " is " + (down ? gap + " generation(s) below " : gap + " generation(s) above ") + toP.name + (gap >= 2 && !down ? ", and the line reaches " + toP.name + " through " + sidePerson.name + " (" + (sidePerson.gender === "M" ? "the father's side → paternal" : "the mother's side → maternal") + ")" : "") + ", so " + fromP.name + " is " + toP.name + "'s " + ans.toLowerCase() + ".",
          params: { kind: kind, gap: gap, chain: chain.map(function (p) { return { name: p.name, gender: p.gender }; }), fromGender: fromP.gender, down: down }
        });
      } else if (kind === "sibling-parent") {
        var A = person(rng() < 0.5 ? "M" : "F"), B = person(rng() < 0.5 ? "M" : "F"), C = person(rng() < 0.5 ? "M" : "F");
        var ans2 = (B.gender === "M" ? "Paternal " : "Maternal ") + (A.gender === "M" ? "Uncle" : "Aunt");
        qs.push({
          q: A.name + " is the " + (A.gender === "M" ? "brother" : "sister") + " of " + B.name + ". " + B.name + " is the " + (B.gender === "M" ? "father" : "mother") + " of " + C.name + ". How is " + A.name + " related to " + C.name + "?",
          answer: ans2,
          solution: "A parent's sibling is an uncle or aunt: " + A.name + " is " + C.name + "'s parent's " + (A.gender === "M" ? "brother → uncle" : "sister → aunt") + ", on the " + (B.gender === "M" ? "father's side → paternal" : "mother's side → maternal") + ". So " + A.name + " is " + C.name + "'s " + ans2.toLowerCase() + ".",
          params: { kind: kind, aGender: A.gender, bGender: B.gender }
        });
      } else {
        var W = person("F"), H = person("M"), C2 = person(rng() < 0.5 ? "M" : "F"), motherIsW = rng() < 0.5;
        var spouse = motherIsW ? H : W, parent = motherIsW ? W : H;
        var ans3 = spouse.gender === "M" ? "Father" : "Mother";
        qs.push({
          q: spouse.name + " is the " + (spouse.gender === "M" ? "husband" : "wife") + " of " + parent.name + ". " + parent.name + " is the " + (parent.gender === "M" ? "father" : "mother") + " of " + C2.name + ". How is " + spouse.name + " related to " + C2.name + "?",
          answer: ans3,
          solution: "The spouse of a child's " + (parent.gender === "M" ? "father" : "mother") + " is the child's other parent: " + spouse.name + " is married to " + C2.name + "'s " + (parent.gender === "M" ? "father" : "mother") + ", so " + spouse.name + " is " + C2.name + "'s " + ans3.toLowerCase() + ".",
          params: { kind: kind, spouseGender: spouse.gender }
        });
      }
    }
    return finish("Blood Relations Practice Set", meta, qs);
  }
  TK.register("blood-relations-practice-maker", function (root) {
    makerShell(root, { note: "<strong>Blood relations practice</strong> — generated family chains (grandparents, grandchildren, uncles/aunts, parents) where the key walks the chain link by link instead of just naming the relation." + NOTE_TAIL, seed: 4, count: 8, file: "blood-relations-practice.txt", gen: genBlood });
  }, makeLogic(genBlood, { genBlood: genBlood, relWord: relWord }));

  // ═══════════ 8. Direction Sense Practice Maker ═══════════
  // A walk is generated leg by leg (distance + turn); the answer comes
  // from tracking the (x, y) position and facing through the same walk.
  var DIRS = ["North", "East", "South", "West"];
  var DVEC = { North: [0, 1], East: [1, 0], South: [0, -1], West: [-1, 0] };
  function dirLabel(x, y) {
    if (x === 0 && y === 0) return "at the starting point";
    var ns = y > 0 ? "North" : y < 0 ? "South" : "", ew = x > 0 ? "East" : x < 0 ? "West" : "";
    return ns && ew ? ns + "-" + ew : ns || ew;
  }
  function genDirection(input) {
    var meta = parseInput(input), rng = mulberry32(meta.seed), qs = [];
    var who = ["A man", "A woman", "Ravi", "Meera", "A boy", "A girl"];
    for (var i = 0; i < meta.count; i++) {
      var kind = i % 2 === 0 ? "position" : "facing";
      var face = ri(rng, 0, 3), x = 0, y = 0, legs = [], steps = [];
      var nLegs = meta.difficulty === "easy" ? 2 : 3;
      if (kind === "position") {
        // Build from a chosen clean endpoint (axis or Pythagorean triple).
        var ends = [[0, 5], [0, 8], [6, 0], [9, 0], [3, 4], [4, 3], [6, 8], [8, 6], [5, 12], [12, 5]];
        var end = pick(rng, ends), ex = end[0] * (rng() < 0.3 ? -1 : 1), ey = end[1];
        var a1 = ri(rng, 2, Math.max(2, ey + 4));
        legs = [{ dir: "North", dist: a1 }, { dir: ex >= 0 ? "East" : "West", dist: Math.abs(ex) }, { dir: ey - a1 >= 0 ? "North" : "South", dist: Math.abs(ey - a1) }];
        legs = legs.filter(function (L) { return L.dist > 0; });
        // Variety (audit fix): rotate the whole walk by a random quarter
        // turn so position items do not always start North, and merge any
        // two consecutive legs in the same direction into one leg so a
        // walk never says "2 km North, then 3 km North".
        var rot = ri(rng, 0, 3);
        legs = legs.map(function (L) { return { dir: DIRS[(DIRS.indexOf(L.dir) + rot) % 4], dist: L.dist }; });
        legs = legs.filter(function (L, li) {
          if (li > 0 && legs[li - 1].dir === L.dir) { legs[li - 1].dist += L.dist; return false; }
          return true;
        });
        x = 0; y = 0;
        legs.forEach(function (L) { x += DVEC[L.dir][0] * L.dist; y += DVEC[L.dir][1] * L.dist; });
        var dist = round2(Math.sqrt(x * x + y * y)), label = dirLabel(x, y);
        // Unambiguous wording: state each leg's direction outright.
        var text1 = legs.map(function (L, li) { return (li === 0 ? "walks " + L.dist + " km towards the " + L.dir : "then turns and walks " + L.dist + " km towards the " + L.dir); }).join(", ");
        qs.push({
          q: pick(rng, who) + " starts from a point and " + text1 + ". How far and in which direction is the person from the starting point?",
          answer: fmt(dist) + " km, " + label,
          solution: "Track the position: " + legs.map(function (L) { return L.dist + " km " + L.dir; }).join(" → ") + " ends at (" + x + ", " + y + ") if East is +x and North is +y. Distance = √(" + x + "² + " + y + "²) = " + fmt(dist) + " km, and the point lies to the " + label + " of the start.",
          params: { kind: kind, legs: legs.map(function (L) { return { dir: L.dir, dist: L.dist }; }), netX: x, netY: y }
        });
      } else {
        var turns = [];
        for (var t = 0; t < nLegs; t++) {
          var d = ri(rng, 2, 9);
          steps.push({ dir: DIRS[face], dist: d });
          x += DVEC[DIRS[face]][0] * d; y += DVEC[DIRS[face]][1] * d;
          var turn = rng() < 0.5 ? "left" : "right";
          turns.push(turn);
          face = (face + (turn === "right" ? 1 : 3)) % 4;
        }
        var desc = steps.map(function (s2, si) { return (si === 0 ? "walks " + s2.dist + " km towards the " + s2.dir : "turns " + turns[si - 1] + " and walks " + s2.dist + " km"); }).join(", ") + ", then turns " + turns[nLegs - 1];
        qs.push({
          q: pick(rng, who) + " " + desc + ". In which direction is the person facing now?",
          answer: DIRS[face],
          solution: "Track the facing: start facing " + steps[0].dir + ", then " + turns.map(function (tn, ti) { return "turn " + (ti + 1) + " is to the " + tn; }).join("; ") + ". Applying each turn (right = clockwise quarter-turn, left = anti-clockwise) leaves the person facing " + DIRS[face] + ".",
          params: { kind: kind, startDir: steps[0].dir, turns: turns.slice() }
        });
      }
    }
    return finish("Direction Sense Practice Set", meta, qs);
  }
  TK.register("direction-sense-practice-maker", function (root) {
    makerShell(root, { note: "<strong>Direction sense practice</strong> — generated walks with turns; position questions use clean distances (axis or Pythagorean triples) and the key tracks the (x, y) position step by step." + NOTE_TAIL, seed: 8, count: 6, file: "direction-sense-practice.txt", gen: genDirection });
  }, makeLogic(genDirection, { genDirection: genDirection, dirLabel: dirLabel }));

  // ═══════════ 9. Coding–Decoding Practice Maker ═══════════
  // Each question states a cipher rule through an example word → code
  // pair; the target's code is produced by applying that same rule.
  function shiftWord(w, k) { return w.split("").map(function (ch) { return String.fromCharCode(65 + ((ch.charCodeAt(0) - 65 + k) % 26)); }).join(""); }
  function atbashWord(w) { return w.split("").map(function (ch) { return String.fromCharCode(65 + (25 - (ch.charCodeAt(0) - 65))); }).join(""); }
  function letterSum(w) { return w.split("").reduce(function (a, ch) { return a + (ch.charCodeAt(0) - 64); }, 0); }
  function genCoding(input) {
    var meta = parseInput(input), rng = mulberry32(meta.seed), qs = [];
    var WORDS = ["CAT", "DOG", "SUN", "MOON", "STAR", "BOOK", "TREE", "FISH", "BIRD", "LION", "KING", "RAIN", "SNOW", "FIRE", "WIND", "GOLD"];
    for (var i = 0; i < meta.count; i++) {
      var rule = ["shift", "atbash", "sum", "reverse"][i % 4];
      var ex = pick(rng, WORDS), tg = pick(rng, WORDS); if (tg === ex) tg = WORDS[(WORDS.indexOf(ex) + 3) % WORDS.length];
      if (rule === "shift") {
        var k = ri(rng, 1, 5), ec = shiftWord(ex, k), tc = shiftWord(tg, k);
        qs.push({ q: "In a certain code, " + ex + " is written as " + ec + ". How is " + tg + " written in the same code?", answer: tc, solution: "Rule: every letter is shifted " + k + " place(s) forward in the alphabet (" + ex + " → " + ec + "). Applying the same +" + k + " shift to " + tg + " gives " + tc + ".", params: { rule: rule, shift: k, example: ex, target: tg } });
      } else if (rule === "atbash") {
        var ea = atbashWord(ex), ta = atbashWord(tg);
        qs.push({ q: "In a certain code, " + ex + " is written as " + ea + ". How is " + tg + " written in the same code?", answer: ta, solution: "Rule: each letter is replaced by its opposite letter (A↔Z, B↔Y, C↔X, …), as in " + ex + " → " + ea + ". Applying it to " + tg + " gives " + ta + ".", params: { rule: rule, example: ex, target: tg } });
      } else if (rule === "sum") {
        var es = letterSum(ex), ts = letterSum(tg);
        qs.push({ q: "If " + ex + " is coded as " + es + ", what is the code for " + tg + "?", answer: String(ts), solution: "Rule: add the alphabet positions of the letters (A=1, …, Z=26). " + ex + " = " + ex.split("").map(function (ch) { return ch.charCodeAt(0) - 64; }).join(" + ") + " = " + es + ". So " + tg + " = " + tg.split("").map(function (ch) { return ch.charCodeAt(0) - 64; }).join(" + ") + " = " + ts + ".", params: { rule: rule, example: ex, target: tg } });
      } else {
        var er = ex.split("").reverse().join(""), tr = tg.split("").reverse().join("");
        qs.push({ q: "In a certain code, " + ex + " is written as " + er + ". How is " + tg + " written in the same code?", answer: tr, solution: "Rule: the word is written backwards (" + ex + " → " + er + "). Reversing " + tg + " gives " + tr + ".", params: { rule: rule, example: ex, target: tg } });
      }
    }
    return finish("Coding–Decoding Practice Set", meta, qs);
  }
  TK.register("coding-decoding-practice-maker", function (root) {
    makerShell(root, { note: "<strong>Coding–decoding practice</strong> — letter-shift, opposite-letter (Atbash), letter-position-sum and reversal codes; the key states the rule it read from the example before coding the target word." + NOTE_TAIL, seed: 6, count: 8, file: "coding-decoding-practice.txt", gen: genCoding });
  }, makeLogic(genCoding, { genCoding: genCoding, shiftWord: shiftWord, atbashWord: atbashWord, letterSum: letterSum }));

  // ═══════════ 10. Calendar Aptitude Practice Maker ═══════════
  // Day of week by Zeller's congruence — a real algorithm applied to
  // generated dates; the solution shows the substitution.
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function daysInMonth(y, m) { return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]; }
  function zeller(y, m, d) {
    var mm = m, yy = y;
    if (mm < 3) { mm += 12; yy -= 1; }
    var K = yy % 100, J = Math.floor(yy / 100);
    var h = (d + Math.floor(13 * (mm + 1) / 5) + K + Math.floor(K / 4) + Math.floor(J / 4) + 5 * J) % 7; // 0 = Saturday
    return { index: (h + 6) % 7, parts: { q: d, m: mm, K: K, J: J, h: h } }; // index: 0 = Sunday
  }
  function dayOfWeek(y, m, d) { return DAYS[zeller(y, m, d).index]; }
  function genCalendar(input) {
    var meta = parseInput(input), rng = mulberry32(meta.seed), qs = [];
    for (var i = 0; i < meta.count; i++) {
      var y = ri(rng, 1900, 2099), m = ri(rng, 1, 12), d = ri(rng, 1, daysInMonth(y, m));
      var z = zeller(y, m, d), p = z.parts, name = DAYS[z.index];
      qs.push({
        q: "What day of the week was " + d + " " + MONTHS[m - 1] + " " + y + "?",
        answer: name,
        solution: "Zeller's congruence: with q = " + p.q + ", m = " + p.m + " (March = 3 … January/February counted as months 13/14 of the previous year), K = " + p.K + ", J = " + p.J + ": h = (q + ⌊13(m+1)/5⌋ + K + ⌊K/4⌋ + ⌊J/4⌋ + 5J) mod 7 = " + p.h + ", and h = " + p.h + " stands for " + name + " in Zeller's table (0 = Saturday).",
        params: { y: y, m: m, d: d }
      });
    }
    return finish("Calendar Aptitude Practice Set", meta, qs);
  }
  TK.register("calendar-aptitude-practice-maker", function (root) {
    makerShell(root, { note: "<strong>Calendar aptitude practice</strong> — day-of-the-week questions for generated dates between 1900 and 2099, solved in the key with Zeller's congruence shown step by step." + NOTE_TAIL, seed: 15, count: 6, file: "calendar-practice.txt", gen: genCalendar });
  }, makeLogic(genCalendar, { genCalendar: genCalendar, dayOfWeek: dayOfWeek, zeller: zeller }));
})();
