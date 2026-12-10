// ToolKaro Batch 13 — Money & budgeting for students.
// Every tool registers a render function plus a pure `logic` value
// (callable, with helpers attached) so smoke tests can verify known
// answers without the DOM. Original code, no external assets.
// Differentiation vs existing tools is stated in each tool's note:
//  - emi-calculator: plain EMI only. The education-loan tool below adds
//    a course/moratorium period with interest paid or capitalised.
//  - split-bill-calculator: equal split + tip, no settlement. The
//    splitters below allocate by weight / days stayed / meals eaten and
//    work out who pays whom.
//  - savings-goal-calculator: monthly saving -> months to goal. The
//    student tool below is the inverse: goal + deadline -> the monthly
//    saving required.
//  - expense-report: an employee expense document. The tracker below
//    generates a dated daily spending sheet with a per-day limit.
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
  // Parse "Name, value" (or "Name, value, extra") lines.
  function parseRows(text, what) {
    if (text == null || String(text).trim() === "") throw new Error("Add at least one row — one line per person: Name, " + what + ".");
    var rows = [];
    String(text).split(/\r?\n/).forEach(function (line, i) {
      if (!line.trim()) return;
      var parts = line.split(",").map(function (s) { return s.trim(); });
      if (parts.length < 2 || !parts[0]) throw new Error("Line " + (i + 1) + " needs a name and a value — for example \"Asha, 30\".");
      rows.push({ name: parts[0], parts: parts });
    });
    if (!rows.length) throw new Error("Add at least one person.");
    return rows;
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
  function csvCell(v) {
    var s = String(v == null ? "" : v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCSV(rows) { return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\n"); }
  function csvButtons(out, text, filename) {
    var row = TK.el('<div class="btn-row"><button type="button" class="btn ghost c">Copy result</button><button type="button" class="btn ghost d">Download CSV</button></div>');
    row.querySelector(".c").addEventListener("click", function () { if (navigator.clipboard) navigator.clipboard.writeText(text); TK.toast("Copied to clipboard"); });
    row.querySelector(".d").addEventListener("click", function () { TK.downloadText(text, filename, "text/csv;charset=utf-8"); });
    out.appendChild(row);
  }
  // Textarea shell for the row-based splitters / makers.
  function rowsShell(root, opts) {
    var wrap = TK.el('<div class="b13-tool"><p class="note">' + opts.note + "</p>" +
      '<div class="calc-fields b13-fields"></div>' +
      '<label class="fld"><span>' + TK.esc(opts.rowsLabel) + '</span><textarea class="b13-rows" rows="6"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary b13-run">' + TK.esc(opts.runLabel || "Calculate") + "</button></div>" +
      '<div class="b13-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var fieldsWrap = wrap.querySelector(".b13-fields");
    (opts.fields || []).forEach(function (f) {
      var fld = TK.el('<label class="fld"><span>' + TK.esc(f.label) + '</span><input type="number" class="f-' + f.id + '" value="' + f.def + '" step="any"></label>');
      fieldsWrap.appendChild(fld);
    });
    var ta = wrap.querySelector(".b13-rows");
    ta.value = opts.sample;
    var out = wrap.querySelector(".b13-out");
    function run() {
      try {
        var vals = {};
        (opts.fields || []).forEach(function (f) { vals[f.id] = parseFloat(wrap.querySelector(".f-" + f.id).value); });
        opts.run(ta.value, vals, out);
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".b13-run").addEventListener("click", run);
    run();
    return { run: run };
  }

  // ═══════════ 1. Pocket Money Budget Planner ═══════════
  // Splits a monthly amount by the student's own percentages and turns
  // the spendable part into a per-day limit for the days money must last.
  function pocketBudget(input) {
    input = input || {};
    var monthly = num(input.monthly, "Monthly pocket money", 0.01);
    var days = num(input.days, "Days the money must last");
    if (Math.floor(days) !== days || days < 1 || days > 92) throw new Error("Days must be a whole number between 1 and 92.");
    var needsPct = num(input.needsPct, "Needs percent", 0);
    var wantsPct = num(input.wantsPct, "Wants percent", 0);
    var savingsPct = num(input.savingsPct, "Savings percent", 0);
    if (round2(needsPct + wantsPct + savingsPct) !== 100) throw new Error("The three percentages must add up to 100 — they add up to " + round2(needsPct + wantsPct + savingsPct) + " just now.");
    var needs = round2(monthly * needsPct / 100);
    var wants = round2(monthly * wantsPct / 100);
    var savings = round2(monthly - needs - wants);
    return {
      monthly: round2(monthly), days: days, needs: needs, wants: wants, savings: savings,
      dailySpendable: round2((needs + wants) / days), dailyWants: round2(wants / days)
    };
  }
  TK.register("pocket-money-budget-planner", function (root) {
    TK.calcTool(root, [
      { id: "monthly", label: "Pocket money for the month (₹)", def: 6000, min: 0 },
      { id: "days", label: "Days it must last", def: 30, min: 1 },
      { id: "needsPct", label: "Needs % (food, travel, recharge)", def: 50, min: 0 },
      { id: "wantsPct", label: "Wants % (movies, eating out)", def: 30, min: 0 },
      { id: "savingsPct", label: "Savings % (kept aside first)", def: 20, min: 0 }
    ], function (v) {
      var r = pocketBudget(v);
      return "<p class='big'>You can spend <strong>" + inr(r.dailySpendable) + " a day</strong> and still save " + inr(r.savings) + ".</p>" +
        "<p>Formula: Needs = " + inr(r.monthly) + " × " + v.needsPct + "% = " + inr(r.needs) + " · Wants = " + inr(r.monthly) + " × " + v.wantsPct + "% = " + inr(r.wants) + " · Savings = the rest = " + inr(r.savings) + ".</p>" +
        "<p>Daily limit = (Needs + Wants) ÷ days = (" + inr(r.needs) + " + " + inr(r.wants) + ") ÷ " + r.days + " = <strong>" + inr(r.dailySpendable) + "/day</strong>, of which fun money is " + inr(r.dailyWants) + "/day.</p>" +
        "<p class='muted'>Assumption: the 50/30/20 split in the defaults is only a starting point — change the percentages to match your hostel, travel and course costs. Savings are taken out first, not from what is left.</p>";
    });
  }, makeLogic(pocketBudget, { pocketBudget: pocketBudget }));

  // ═══════════ 2. Monthly Expense Splitter ═══════════
  // Rows: Name, Amount paid, Share weight (weight optional, default 1).
  // Shares are weighted; the settlement list says who pays whom — the
  // existing Split Bill Calculator only divides equally and has no
  // who-paid / settlement step.
  function splitMonthly(text) {
    var rows = parseRows(text, "amount paid").map(function (r) {
      var paid = Number(r.parts[1]);
      if (!isFinite(paid) || paid < 0) throw new Error("Amount paid for " + r.name + " must be 0 or more.");
      var weight = r.parts[2] == null || r.parts[2] === "" ? 1 : Number(r.parts[2]);
      if (!isFinite(weight) || weight <= 0) throw new Error("Share weight for " + r.name + " must be more than 0 — use 1 for an equal share, 2 for a double share.");
      return { name: r.name, paid: round2(paid), weight: weight };
    });
    var total = round2(rows.reduce(function (a, r) { return a + r.paid; }, 0));
    if (total <= 0) throw new Error("At least one person must have paid something — all the amounts are 0.");
    var sumW = rows.reduce(function (a, r) { return a + r.weight; }, 0);
    rows.forEach(function (r) {
      r.share = round2(total * r.weight / sumW);
      r.net = round2(r.paid - r.share); // +ve: gets money back, -ve: owes
    });
    // Greedy settlement in input order (deterministic).
    var debtors = rows.filter(function (r) { return r.net < 0; }).map(function (r) { return { name: r.name, amt: -r.net }; });
    var creditors = rows.filter(function (r) { return r.net > 0; }).map(function (r) { return { name: r.name, amt: r.net }; });
    var settlements = [], di = 0, ci = 0;
    while (di < debtors.length && ci < creditors.length) {
      var pay = round2(Math.min(debtors[di].amt, creditors[ci].amt));
      if (pay > 0) settlements.push({ from: debtors[di].name, to: creditors[ci].name, amount: pay });
      debtors[di].amt = round2(debtors[di].amt - pay);
      creditors[ci].amt = round2(creditors[ci].amt - pay);
      if (debtors[di].amt <= 0) di++;
      if (creditors[ci].amt <= 0) ci++;
    }
    var csv = toCSV([["Name", "Paid", "Weight", "Share", "Net (+ gets back / - owes)"]].concat(rows.map(function (r) { return [r.name, r.paid, r.weight, r.share, r.net]; })));
    return { rows: rows, total: total, totalWeight: sumW, settlements: settlements, csv: csv };
  }
  TK.register("monthly-expense-splitter", function (root) {
    rowsShell(root, {
      note: "For a month of shared flat/hostel costs where <strong>different people paid different bills</strong> and shares are not always equal (a bigger room = a bigger weight). " +
        "Share = total paid × your weight ÷ total weights; Net = what you paid − your share. The Split Bill Calculator only splits one bill equally and never works out who owes whom.",
      rowsLabel: "One line per person — Name, Amount paid this month (₹), Share weight (optional, blank = 1)",
      sample: "Asha,3000,1\nRavi,0,1\nMeera,0,2",
      runLabel: "Split and settle up",
      run: function (text, vals, out) {
        var r = splitMonthly(text);
        out.innerHTML = statGrid([["Total spent", inr(r.total)], ["People", r.rows.length], ["Transfers needed", r.settlements.length]]) +
          "<p>Formula: Share = " + inr(r.total) + " × weight ÷ " + r.totalWeight + " (total weights). " +
          r.rows.map(function (x) { return TK.esc(x.name) + ": " + inr(r.total) + " × " + x.weight + " ÷ " + r.totalWeight + " = " + inr(x.share); }).join(" · ") + "</p>" +
          tableHTML(["Name", "Paid", "Weight", "Share", "Net"], r.rows.map(function (x) { return [x.name, inr(x.paid), x.weight, inr(x.share), (x.net >= 0 ? "+" : "−") + inr(Math.abs(x.net)).slice(0)]; })) +
          (r.settlements.length ? "<p><strong>Settle up:</strong></p>" + tableHTML(["From", "To", "Amount"], r.settlements.map(function (s) { return [s.from, s.to, inr(s.amount)]; })) : "<p>Everyone has already paid exactly their share — nothing to settle.</p>");
        csvButtons(out, r.csv, "monthly-expense-split.csv");
      }
    });
  }, makeLogic(splitMonthly, { splitMonthly: splitMonthly }));

  // ═══════════ 3. Part-Time Income Tax Estimator (Student) ═══════════
  // NO slab table is hard-coded as law. The user edits the slab rows;
  // the defaults are labelled EXAMPLE ONLY in the UI and in the result.
  function parseSlabs(text) {
    if (text == null || String(text).trim() === "") throw new Error("Add at least one slab row — From, To (blank for no limit), Rate %.");
    var slabs = [];
    String(text).split(/\r?\n/).forEach(function (line, i) {
      if (!line.trim()) return;
      var p = line.split(",").map(function (s) { return s.trim(); });
      if (p.length < 3) throw new Error("Slab line " + (i + 1) + " needs three parts: From, To (blank for no limit), Rate %.");
      var from = Number(p[0]);
      var to = p[1] === "" ? null : Number(p[1]);
      var rate = Number(p[2]);
      if (!isFinite(from) || from < 0) throw new Error("Slab line " + (i + 1) + ": From must be 0 or more.");
      if (to != null && (!isFinite(to) || to <= from)) throw new Error("Slab line " + (i + 1) + ": To must be more than From.");
      if (!isFinite(rate) || rate < 0 || rate > 100) throw new Error("Slab line " + (i + 1) + ": Rate must be between 0 and 100%.");
      slabs.push({ from: from, to: to, rate: rate });
    });
    if (!slabs.length) throw new Error("Add at least one slab row.");
    if (slabs[0].from !== 0) throw new Error("The first slab must start at 0 — slabs must cover income from the very first rupee.");
    for (var i = 1; i < slabs.length; i++) {
      if (slabs[i - 1].to == null) throw new Error("Only the last slab can have a blank To (no limit) — slab " + i + " is open-ended but is not last.");
      if (slabs[i].from !== slabs[i - 1].to) throw new Error("Slabs must join up with no gap or overlap: slab " + (i + 1) + " starts at " + slabs[i].from + " but the previous slab ends at " + slabs[i - 1].to + ".");
    }
    return slabs;
  }
  function estimateTax(input) {
    input = input || {};
    var income = num(input.income, "Total income", 0);
    var deductions = num(input.deductions == null ? 0 : input.deductions, "Deductions and exemptions", 0);
    var cessPct = num(input.cessPct == null ? 0 : input.cessPct, "Cess percent", 0);
    if (cessPct > 100) throw new Error("Cess percent must be between 0 and 100.");
    var slabs = Array.isArray(input.slabs) ? input.slabs : parseSlabs(input.slabs);
    var taxable = round2(Math.max(0, income - deductions));
    var rows = slabs.map(function (s) {
      var top = s.to == null ? taxable : Math.min(taxable, s.to);
      var inSlab = round2(Math.max(0, top - s.from));
      return { from: s.from, to: s.to, rate: s.rate, taxableInSlab: inSlab, tax: round2(inSlab * s.rate / 100) };
    });
    var tax = round2(rows.reduce(function (a, r) { return a + r.tax; }, 0));
    var cess = round2(tax * cessPct / 100);
    return { income: round2(income), deductions: round2(deductions), taxable: taxable, rows: rows, tax: tax, cessPct: cessPct, cess: cess, total: round2(tax + cess) };
  }
  TK.register("part-time-income-tax-estimator", function (root) {
    var wrap = TK.el('<div class="b13-tool">' +
      '<p class="note"><strong>EXAMPLE ONLY — check the slab table before trusting the answer.</strong> The default table below is the complete <strong>old-regime</strong> table (0% to ₹2.5L, 5% to ₹5L, 20% to ₹10L, 30% above ₹10L). Enter the slab table for <strong>your</strong> financial year and regime (old/new) if it differs; tax rules change. <strong>§87A rebate is NOT applied</strong> by this estimator — if your taxable income is within the rebate limit, your actual tax may be lower. For part-time, freelance or internship income added to any other income you enter.</p>' +
      '<div class="calc-fields">' +
      '<label class="fld"><span>Total income for the year (₹) — part-time + any other income</span><input type="number" class="f-income" value="600000" step="any"></label>' +
      '<label class="fld"><span>Deductions / exemptions you are claiming (₹)</span><input type="number" class="f-deductions" value="50000" step="any"></label>' +
      '<label class="fld"><span>Cess % on the tax (enter 0 if none applies)</span><input type="number" class="f-cess" value="4" step="any"></label>' +
      "</div>" +
      '<label class="fld"><span>Slab table — one row per slab: From (₹), To (₹, blank = no limit), Rate %</span><textarea class="f-slabs" rows="4">0,250000,0\n250000,500000,5\n500000,1000000,20\n1000000,,30</textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary b13-run">Estimate tax</button></div>' +
      '<div class="b13-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".b13-out");
    function run() {
      try {
        var r = estimateTax({ income: parseFloat(wrap.querySelector(".f-income").value), deductions: parseFloat(wrap.querySelector(".f-deductions").value), cessPct: parseFloat(wrap.querySelector(".f-cess").value), slabs: wrap.querySelector(".f-slabs").value });
        out.innerHTML = statGrid([["Taxable income", inr(r.taxable)], ["Tax before cess", inr(r.tax)], ["Cess", inr(r.cess)], ["Total tax (estimate)", inr(r.total)]]) +
          "<p>Formula: Taxable income = " + inr(r.income) + " − " + inr(r.deductions) + " = " + inr(r.taxable) + ". Each slab taxes only the income inside it.</p>" +
          tableHTML(["Slab", "Rate", "Income in slab", "Tax"], r.rows.map(function (x) { return [(inr(x.from) + " – " + (x.to == null ? "no limit" : inr(x.to))), x.rate + "%", inr(x.taxableInSlab), inr(x.tax)]; })) +
          "<p>Cess = " + inr(r.tax) + " × " + r.cessPct + "% = " + inr(r.cess) + ". Total = " + inr(r.tax) + " + " + inr(r.cess) + " = <strong>" + inr(r.total) + "</strong>.</p>" +
          "<p class='muted'>Estimate only, from the slab table <em>you</em> entered — it does not check rebates, surcharge, TDS already deducted or which regime suits you. Confirm with the Income Tax Department's own calculator or a CA before filing.</p>";
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".b13-run").addEventListener("click", run);
    run();
  }, makeLogic(estimateTax, { estimateTax: estimateTax, parseSlabs: parseSlabs }));

  // ═══════════ 4. Scholarship Amount Planner ═══════════
  function scholarshipPlan(input) {
    input = input || {};
    var annualFee = num(input.annualFee, "Fee per year", 0.01);
    var years = num(input.years, "Course years");
    if (Math.floor(years) !== years || years < 1 || years > 10) throw new Error("Course years must be a whole number between 1 and 10.");
    var pct = num(input.scholarshipPct, "Scholarship percent of fee", 0);
    if (pct > 100) throw new Error("Scholarship percent cannot be more than 100.");
    var otherAid = num(input.otherAidPerYear == null ? 0 : input.otherAidPerYear, "Other aid per year", 0);
    var saved = num(input.saved == null ? 0 : input.saved, "Already saved", 0);
    var totalCost = round2(annualFee * years);
    var scholarshipTotal = round2(totalCost * pct / 100);
    var aidTotal = round2(otherAid * years);
    var gap = round2(Math.max(0, totalCost - scholarshipTotal - aidTotal - saved));
    return {
      totalCost: totalCost, scholarshipTotal: scholarshipTotal, aidTotal: aidTotal, saved: round2(saved),
      gap: gap, gapPerYear: round2(gap / years), monthlySavingNeeded: round2(gap / (years * 12))
    };
  }
  TK.register("scholarship-amount-planner", function (root) {
    TK.calcTool(root, [
      { id: "annualFee", label: "Total fee per year (₹) — tuition + hostel + other course fees", def: 100000, min: 0 },
      { id: "years", label: "Course length (years)", def: 4, min: 1 },
      { id: "scholarshipPct", label: "Scholarship covers % of the fee", def: 25, min: 0 },
      { id: "otherAidPerYear", label: "Other aid per year (₹) — grants, family support", def: 10000, min: 0 },
      { id: "saved", label: "Already saved (₹)", def: 20000, min: 0 }
    ], function (v) {
      var r = scholarshipPlan(v);
      return "<p class='big'>Still to find: <strong>" + inr(r.gap) + "</strong> — save " + inr(r.monthlySavingNeeded) + " a month to cover it.</p>" +
        "<p>Formula: Total cost = " + inr(v.annualFee) + " × " + v.years + " years = " + inr(r.totalCost) + ". Scholarship = " + v.scholarshipPct + "% of that = " + inr(r.scholarshipTotal) + ". Other aid = " + inr(r.aidTotal) + ".</p>" +
        "<p>Gap = " + inr(r.totalCost) + " − " + inr(r.scholarshipTotal) + " − " + inr(r.aidTotal) + " − " + inr(r.saved) + " (saved) = <strong>" + inr(r.gap) + "</strong>, i.e. " + inr(r.gapPerYear) + " per year.</p>" +
        "<p class='muted'>Assumptions: the fee and the scholarship percent stay the same every year and the scholarship is renewed each year — if renewal needs a minimum CGPA, plan as if one year might be lost. No interest or fee inflation is included.</p>";
    });
  }, makeLogic(scholarshipPlan, { scholarshipPlan: scholarshipPlan }));

  // ═══════════ 5. Education Loan EMI Planner ═══════════
  // Education-specific: a moratorium (course period + extra months)
  // during which interest is either paid monthly or capitalised, and
  // only then does the normal EMI run — the generic EMI Calculator
  // starts repayment immediately and has no moratorium at all.
  function educationLoan(input) {
    input = input || {};
    var principal = num(input.principal, "Loan amount", 0.01);
    var rate = num(input.rate, "Interest rate % per year", 0);
    var courseMonths = num(input.courseMonths, "Course period (months)");
    var extraMonths = num(input.extraMonths == null ? 0 : input.extraMonths, "Extra moratorium (months)", 0);
    var repayMonths = num(input.repayMonths, "Repayment period (months)");
    [courseMonths, extraMonths, repayMonths].forEach(function (m) { if (Math.floor(m) !== m) throw new Error("Periods must be whole months."); });
    if (courseMonths < 0 || courseMonths > 84) throw new Error("Course period must be between 0 and 84 months.");
    if (extraMonths > 24) throw new Error("Extra moratorium must be between 0 and 24 months.");
    if (repayMonths < 1 || repayMonths > 360) throw new Error("Repayment period must be between 1 and 360 months.");
    var payDuring = input.payInterestDuring === true || input.payInterestDuring === "yes";
    var m = courseMonths + extraMonths;
    var r = rate / 1200;
    var monthlyInterest = round2(principal * r);
    var interestDuring, balance;
    if (payDuring) { interestDuring = round2(monthlyInterest * m); balance = round2(principal); }
    else { balance = round2(principal * Math.pow(1 + r, m)); interestDuring = round2(balance - principal); }
    var emi = r === 0 ? round2(balance / repayMonths) : round2(balance * r * Math.pow(1 + r, repayMonths) / (Math.pow(1 + r, repayMonths) - 1));
    var repaymentTotal = round2(emi * repayMonths);
    return {
      moratoriumMonths: m, monthlyInterestDuring: monthlyInterest, interestDuringMoratorium: interestDuring,
      balanceAtRepayment: balance, emi: emi, repaymentTotal: repaymentTotal,
      totalPaid: round2(repaymentTotal + (payDuring ? interestDuring : 0)),
      totalInterest: round2((payDuring ? interestDuring : 0) + repaymentTotal - principal)
    };
  }
  TK.register("education-loan-emi-planner", function (root) {
    TK.calcTool(root, [
      { id: "principal", label: "Education loan amount (₹)", def: 400000, min: 0 },
      { id: "rate", label: "Interest rate (% per year)", def: 10, min: 0, step: 0.1 },
      { id: "courseMonths", label: "Course period (months) — no EMI is due", def: 48, min: 0 },
      { id: "extraMonths", label: "Extra moratorium after the course (months)", def: 12, min: 0 },
      { id: "payInterestDuring", label: "During the moratorium I will…", type: "select", def: "no", options: [{ v: "no", t: "Pay nothing — interest is added to the loan" }, { v: "yes", t: "Pay the interest every month" }] },
      { id: "repayMonths", label: "Repayment period after the moratorium (months)", def: 84, min: 1 }
    ], function (v) {
      var r = educationLoan({ principal: v.principal, rate: v.rate, courseMonths: v.courseMonths, extraMonths: v.extraMonths, repayMonths: v.repayMonths, payInterestDuring: v.payInterestDuring });
      var pay = v.payInterestDuring === "yes";
      return "<p class='big'>EMI after the moratorium: <strong>" + inr(r.emi) + " a month</strong> for " + v.repayMonths + " months.</p>" +
        "<p>Moratorium = " + v.courseMonths + " (course) + " + v.extraMonths + " (extra) = " + r.moratoriumMonths + " months. Monthly interest in that period = " + inr(v.principal) + " × " + v.rate + "% ÷ 12 = " + inr(r.monthlyInterestDuring) + ".</p>" +
        (pay
          ? "<p>You pay that interest monthly, so the loan stays at <strong>" + inr(r.balanceAtRepayment) + "</strong>; interest paid during the moratorium = " + inr(r.interestDuringMoratorium) + ".</p>"
          : "<p>You pay nothing, so interest is capitalised: balance = " + inr(v.principal) + " × (1 + " + v.rate + "% ÷ 12)<sup>" + r.moratoriumMonths + "</sup> = <strong>" + inr(r.balanceAtRepayment) + "</strong> (interest added = " + inr(r.interestDuringMoratorium) + ").</p>") +
        "<p>Formula: EMI = balance × r × (1+r)<sup>n</sup> ÷ ((1+r)<sup>n</sup> − 1) on " + inr(r.balanceAtRepayment) + " over " + v.repayMonths + " months. Total interest over the whole loan = " + inr(r.totalInterest) + "; total paid = " + inr(r.totalPaid) + ".</p>" +
        "<p class='muted'>Assumptions: fixed interest rate, monthly compounding, no processing fee or insurance premium added to the loan. Your bank's sanction letter states the actual moratorium and rate — the generic EMI Calculator cannot model this course-period gap, which is why this tool exists.</p>";
    });
  }, makeLogic(educationLoan, { educationLoan: educationLoan }));

  // ═══════════ 6. Hostel Fee Split Calculator ═══════════
  // Rent-type charges split by DAYS STAYED; one-time charges (deposit,
  // admission) split equally — an equal split would overcharge a
  // student who joined mid-month or went home early.
  function hostelSplit(text, rentTotal, fixedTotal) {
    rentTotal = num(rentTotal, "Total rent / room charges", 0);
    fixedTotal = num(fixedTotal == null ? 0 : fixedTotal, "Total one-time charges", 0);
    if (rentTotal + fixedTotal <= 0) throw new Error("Enter at least one charge — rent or one-time charges.");
    var rows = parseRows(text, "days stayed").map(function (r) {
      var days = Number(r.parts[1]);
      if (!isFinite(days) || days <= 0 || days > 366) throw new Error("Days stayed for " + r.name + " must be between 1 and 366.");
      return { name: r.name, days: days };
    });
    var totalDays = rows.reduce(function (a, r) { return a + r.days; }, 0);
    var fixedEach = round2(fixedTotal / rows.length);
    rows.forEach(function (r) {
      r.rentShare = round2(rentTotal * r.days / totalDays);
      r.fixedShare = fixedEach;
      r.total = round2(r.rentShare + r.fixedShare);
    });
    var csv = toCSV([["Name", "Days stayed", "Rent share", "One-time share", "Total"]].concat(rows.map(function (r) { return [r.name, r.days, r.rentShare, r.fixedShare, r.total]; })));
    return { rows: rows, totalDays: totalDays, rentTotal: round2(rentTotal), fixedTotal: round2(fixedTotal), csv: csv };
  }
  TK.register("hostel-fee-split-calculator", function (root) {
    rowsShell(root, {
      note: "Room rent is split by <strong>days actually stayed</strong> — fair when someone joins late, leaves early or goes home for a month — while one-time charges (deposit, admission fee) are split <strong>equally</strong>, because everyone owes those in full however long they stayed. An equal split of everything (the Split Bill Calculator) gets both halves wrong.",
      rowsLabel: "One line per student — Name, Days stayed this term",
      sample: "Asha,30\nRavi,15",
      fields: [
        { id: "rent", label: "Total room rent / hostel charges for the period (₹)", def: 9000 },
        { id: "fixed", label: "One-time charges — deposit + admission fee (₹, split equally)", def: 3000 }
      ],
      runLabel: "Split hostel fees",
      run: function (text, vals, out) {
        var r = hostelSplit(text, vals.rent, vals.fixed);
        out.innerHTML = statGrid([["Total to split", inr(r.rentTotal + r.fixedTotal)], ["Students", r.rows.length], ["Total days", r.totalDays]]) +
          "<p>Formula: Rent share = " + inr(r.rentTotal) + " × your days ÷ " + r.totalDays + " total days. One-time share = " + inr(r.fixedTotal) + " ÷ " + r.rows.length + " students = " + inr(r.rows[0].fixedShare) + " each. " +
          r.rows.map(function (x) { return TK.esc(x.name) + ": " + inr(r.rentTotal) + " × " + x.days + " ÷ " + r.totalDays + " = " + inr(x.rentShare) + " rent + " + inr(x.fixedShare) + " = <strong>" + inr(x.total) + "</strong>"; }).join(" · ") + "</p>" +
          tableHTML(["Name", "Days", "Rent share", "One-time share", "Total"], r.rows.map(function (x) { return [x.name, x.days, inr(x.rentShare), inr(x.fixedShare), inr(x.total)]; })) +
          "<p class='muted'>Assumption: the deposit part is shown as a cost share for settling up now; if the hostel refunds the deposit, refund it in the same equal shares.</p>";
        csvButtons(out, r.csv, "hostel-fee-split.csv");
      }
    });
  }, makeLogic(hostelSplit, { hostelSplit: hostelSplit }));

  // ═══════════ 7. Mess Bill Splitter ═══════════
  // Variable food cost split by MEALS EATEN; fixed mess costs (cook,
  // gas, utensils) split equally.
  function messSplit(text, totalBill, fixedCharges) {
    totalBill = num(totalBill, "Total mess bill", 0.01);
    fixedCharges = num(fixedCharges == null ? 0 : fixedCharges, "Fixed mess charges", 0);
    if (fixedCharges > totalBill) throw new Error("Fixed charges cannot be more than the total mess bill.");
    var rows = parseRows(text, "meals eaten").map(function (r) {
      var meals = Number(r.parts[1]);
      if (!isFinite(meals) || meals < 0 || Math.floor(meals) !== meals) throw new Error("Meals eaten for " + r.name + " must be a whole number, 0 or more.");
      return { name: r.name, meals: meals };
    });
    var totalMeals = rows.reduce(function (a, r) { return a + r.meals; }, 0);
    if (totalMeals <= 0) throw new Error("At least one meal must have been eaten — all the meal counts are 0.");
    var variable = round2(totalBill - fixedCharges);
    var perMeal = round2(variable / totalMeals);
    var fixedEach = round2(fixedCharges / rows.length);
    rows.forEach(function (r) {
      r.foodShare = round2(perMeal * r.meals);
      r.fixedShare = fixedEach;
      r.total = round2(r.foodShare + r.fixedShare);
    });
    var csv = toCSV([["Name", "Meals", "Food share", "Fixed share", "Total"]].concat(rows.map(function (r) { return [r.name, r.meals, r.foodShare, r.fixedShare, r.total]; })));
    return { rows: rows, totalMeals: totalMeals, perMeal: perMeal, variable: variable, csv: csv };
  }
  TK.register("mess-bill-splitter", function (root) {
    rowsShell(root, {
      note: "A mess bill is not an equal split: the food part follows <strong>meals actually eaten</strong> (the register count), while fixed costs — cook's salary, gas, utensils — are split <strong>equally</strong> because they are owed even by someone who skipped meals. That two-part split is what the equal Split Bill Calculator cannot do.",
      rowsLabel: "One line per student — Name, Meals eaten this month (from the mess register)",
      sample: "Asha,60\nRavi,30",
      fields: [
        { id: "total", label: "Total mess bill for the month (₹)", def: 10000 },
        { id: "fixed", label: "Fixed charges inside that bill — cook, gas, utensils (₹, split equally)", def: 1000 }
      ],
      runLabel: "Split mess bill",
      run: function (text, vals, out) {
        var r = messSplit(text, vals.total, vals.fixed);
        out.innerHTML = statGrid([["Cost per meal", inr(r.perMeal)], ["Total meals", r.totalMeals], ["Students", r.rows.length]]) +
          "<p>Formula: Food cost = " + inr(vals.total) + " − " + inr(vals.fixed) + " fixed = " + inr(r.variable) + "; per meal = " + inr(r.variable) + " ÷ " + r.totalMeals + " meals = " + inr(r.perMeal) + ". " +
          r.rows.map(function (x) { return TK.esc(x.name) + ": " + x.meals + " × " + inr(r.perMeal) + " = " + inr(x.foodShare) + " + " + inr(x.fixedShare) + " fixed = <strong>" + inr(x.total) + "</strong>"; }).join(" · ") + "</p>" +
          tableHTML(["Name", "Meals", "Food share", "Fixed share", "Total"], r.rows.map(function (x) { return [x.name, x.meals, inr(x.foodShare), inr(x.fixedShare), inr(x.total)]; })) +
          "<p class='muted'>Assumption: guest meals are counted in the host student's meal count — add them to that student's register total before splitting.</p>";
        csvButtons(out, r.csv, "mess-bill-split.csv");
      }
    });
  }, makeLogic(messSplit, { messSplit: messSplit }));

  // ═══════════ 8. Book Cost Sharing Calculator ═══════════
  // A shared textbook's real cost (price − resale) split by DAYS USED.
  function bookShare(text, price, resale) {
    price = num(price, "Book price", 0.01);
    resale = num(resale == null ? 0 : resale, "Expected resale value", 0);
    if (resale > price) throw new Error("Resale value cannot be more than the price you paid.");
    var rows = parseRows(text, "days used").map(function (r) {
      var days = Number(r.parts[1]);
      if (!isFinite(days) || days <= 0) throw new Error("Days used for " + r.name + " must be more than 0.");
      return { name: r.name, days: days };
    });
    if (rows.length < 2) throw new Error("Add at least two students — a book shared by one person has nothing to split.");
    var totalDays = rows.reduce(function (a, r) { return a + r.days; }, 0);
    var netCost = round2(price - resale);
    rows.forEach(function (r) {
      r.priceShare = round2(price * r.days / totalDays);
      r.resaleCredit = round2(resale * r.days / totalDays);
      r.net = round2(r.priceShare - r.resaleCredit);
    });
    var csv = toCSV([["Name", "Days used", "Share of price", "Resale credit", "Net cost"]].concat(rows.map(function (r) { return [r.name, r.days, r.priceShare, r.resaleCredit, r.net]; })));
    return { rows: rows, totalDays: totalDays, netCost: netCost, perDay: round2(netCost / totalDays), csv: csv };
  }
  TK.register("book-cost-sharing-calculator", function (root) {
    rowsShell(root, {
      note: "For one expensive textbook or reference book shared in rotation: the real cost is <strong>price minus what you will sell it for</strong>, and it is split by <strong>days each student actually kept the book</strong> — not equally, because the student who had it for the exam month used more of its value.",
      rowsLabel: "One line per student — Name, Days they kept the book",
      sample: "Asha,20\nRavi,10",
      fields: [
        { id: "price", label: "Book price (₹)", def: 1200 },
        { id: "resale", label: "Expected resale value at the end (₹)", def: 300 }
      ],
      runLabel: "Share the book cost",
      run: function (text, vals, out) {
        var r = bookShare(text, vals.price, vals.resale);
        out.innerHTML = statGrid([["Real cost (price − resale)", inr(r.netCost)], ["Cost per day of use", inr(r.perDay)], ["Total days", r.totalDays]]) +
          "<p>Formula: Net cost = " + inr(vals.price) + " − " + inr(vals.resale) + " = " + inr(r.netCost) + "; per day = " + inr(r.netCost) + " ÷ " + r.totalDays + " = " + inr(r.perDay) + ". " +
          r.rows.map(function (x) { return TK.esc(x.name) + ": " + x.days + " days × " + inr(r.perDay) + " = <strong>" + inr(x.net) + "</strong>"; }).join(" · ") + "</p>" +
          tableHTML(["Name", "Days", "Share of price", "Resale credit", "Net cost"], r.rows.map(function (x) { return [x.name, x.days, inr(x.priceShare), inr(x.resaleCredit), inr(x.net)]; })) +
          "<p class='muted'>How to settle: everyone pays their Share of price now; when the book is sold, hand back each person's Resale credit. Assumption: wear and tear is spread evenly across days of use.</p>";
        csvButtons(out, r.csv, "book-cost-sharing.csv");
      }
    });
  }, makeLogic(bookShare, { bookShare: bookShare }));

  // ═══════════ 9. Savings Goal Calculator (Student) ═══════════
  // INVERSE of savings-goal-calculator: that tool takes a monthly
  // saving and returns months-to-goal. This one takes a deadline
  // (months available, e.g. until a trip / course fee is due) and
  // returns the monthly saving REQUIRED to hit the goal in time.
  function studentSavingsGoal(input) {
    input = input || {};
    var goal = num(input.goal, "Goal amount", 0.01);
    var saved = num(input.saved == null ? 0 : input.saved, "Already saved", 0);
    var months = num(input.months, "Months available");
    if (Math.floor(months) !== months || months < 1 || months > 600) throw new Error("Months available must be a whole number between 1 and 600.");
    var rate = num(input.annualReturn == null ? 0 : input.annualReturn, "Return % per year", 0);
    var r = rate / 1200;
    var grownSaved = round2(saved * Math.pow(1 + r, months));
    var remaining = round2(goal - grownSaved);
    var monthly;
    if (remaining <= 0) monthly = 0;
    else if (r === 0) monthly = round2(remaining / months);
    else monthly = round2(remaining * r / (Math.pow(1 + r, months) - 1));
    return { goal: round2(goal), saved: round2(saved), grownSaved: grownSaved, remaining: Math.max(0, remaining), months: months, monthlyRequired: monthly, alreadyCovered: remaining <= 0 };
  }
  TK.register("student-savings-goal-calculator", function (root) {
    TK.calcTool(root, [
      { id: "goal", label: "Goal (₹) — laptop, course fee, trip…", def: 30000, min: 0 },
      { id: "saved", label: "Already saved (₹)", def: 5000, min: 0 },
      { id: "months", label: "Months until the money is needed", def: 10, min: 1 },
      { id: "annualReturn", label: "Return on savings (% per year, 0 if kept as cash)", def: 0, min: 0, step: 0.1 }
    ], function (v) {
      var r = studentSavingsGoal({ goal: v.goal, saved: v.saved, months: v.months, annualReturn: v.annualReturn });
      if (r.alreadyCovered) return "<p class='big'>Already covered — your " + inr(r.saved) + " grows to " + inr(r.grownSaved) + ", which meets the " + inr(r.goal) + " goal. No monthly saving needed.</p>";
      return "<p class='big'>Save <strong>" + inr(r.monthlyRequired) + " a month</strong> for " + r.months + " months to reach " + inr(r.goal) + ".</p>" +
        "<p>Formula: Already-saved grows to " + inr(r.saved) + " × (1 + " + v.annualReturn + "% ÷ 12)<sup>" + r.months + "</sup> = " + inr(r.grownSaved) + ". Still needed = " + inr(r.goal) + " − " + inr(r.grownSaved) + " = " + inr(r.remaining) + "." +
        (v.annualReturn > 0 ? " Monthly saving = needed × r ÷ ((1+r)<sup>n</sup> − 1), r = " + v.annualReturn + "% ÷ 12." : " With no return, monthly saving = " + inr(r.remaining) + " ÷ " + r.months + " = " + inr(r.monthlyRequired) + ".") + "</p>" +
        "<p class='muted'>How this differs from the Savings Goal Calculator: that one starts from a monthly saving and tells you how many months it will take. This one starts from a fixed deadline — a fee date, a trip, an exam — and tells you the monthly saving the deadline demands. Assumption: savings go in at the end of each month and the return, if any, is steady.</p>";
    });
  }, makeLogic(studentSavingsGoal, { studentSavingsGoal: studentSavingsGoal }));

  // ═══════════ 10. Daily Spending Tracker Sheet Maker ═══════════
  // Generates a dated CSV sheet for one month: one row per day, the
  // day's spending limit, one column per category the student names.
  function trackerSheet(input) {
    input = input || {};
    var month = String(input.month == null ? "" : input.month).trim();
    var mm = month.match(/^(\d{4})-(\d{2})$/);
    if (!mm) throw new Error("Month must be written as YYYY-MM — for example 2026-01.");
    var year = Number(mm[1]), mon = Number(mm[2]);
    if (mon < 1 || mon > 12) throw new Error("Month must be between 01 and 12.");
    var budget = num(input.monthlyBudget, "Monthly budget", 0.01);
    var cats = String(input.categories == null ? "" : input.categories).split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    if (!cats.length) throw new Error("Name at least one spending category — for example Food, Travel, Fun.");
    if (cats.length > 10) throw new Error("Keep it to at most 10 categories — a sheet you actually fill in beats a wide one.");
    var days = new Date(Date.UTC(year, mon, 0)).getUTCDate();
    var dailyLimit = round2(budget / days);
    var header = ["Date", "Daily limit (₹)"].concat(cats).concat(["Total spent (₹)", "Left for the day (₹)"]);
    var rows = [header];
    function colLetter(idx) { return String.fromCharCode(65 + idx); } // A = 0
    var firstCatCol = 2, lastCatCol = 2 + cats.length - 1, totalCol = 2 + cats.length;
    for (var d = 1; d <= days; d++) {
      var dateStr = mm[1] + "-" + mm[2] + "-" + (d < 10 ? "0" + d : String(d));
      var sheetRow = d + 1; // header is spreadsheet row 1
      var row = [dateStr, dailyLimit];
      cats.forEach(function () { row.push(""); });
      // Embedded formulas: Excel / Google Sheets evaluate these on open.
      row.push("=SUM(" + colLetter(firstCatCol) + sheetRow + ":" + colLetter(lastCatCol) + sheetRow + ")");
      row.push("=B" + sheetRow + "-" + colLetter(totalCol) + sheetRow);
      rows.push(row);
    }
    return { csv: toCSV(rows), days: days, dailyLimit: dailyLimit, month: month, categories: cats };
  }
  TK.register("daily-spending-tracker-sheet-maker", function (root) {
    var wrap = TK.el('<div class="b13-tool">' +
      '<p class="note">Makes a ready-to-fill daily spending sheet (CSV for Excel / Google Sheets) for one month: one row per date, your <strong>per-day spending limit</strong> worked out from the monthly budget, and one column per category you name. Fill the category columns each night; the last two columns carry ready-made SUM formulas, so the sheet totals each day itself when opened in Excel or Google Sheets. Unlike the Expense Report document, this is a forward-looking daily tracker, not a claim/reimbursement report.</p>' +
      '<div class="calc-fields">' +
      '<label class="fld"><span>Month (YYYY-MM)</span><input type="text" class="f-month" value="2026-01"></label>' +
      '<label class="fld"><span>Monthly spending budget (₹)</span><input type="number" class="f-budget" value="3100" step="any"></label>' +
      '<label class="fld"><span>Categories (comma-separated)</span><input type="text" class="f-cats" value="Food,Travel,Fun"></label>' +
      "</div>" +
      '<div class="btn-row"><button type="button" class="btn primary b13-run">Make my sheet</button></div>' +
      '<div class="b13-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".b13-out");
    function run() {
      try {
        var r = trackerSheet({ month: wrap.querySelector(".f-month").value, monthlyBudget: parseFloat(wrap.querySelector(".f-budget").value), categories: wrap.querySelector(".f-cats").value });
        out.innerHTML = statGrid([["Days in month", r.days], ["Daily limit", inr(r.dailyLimit)], ["Categories", r.categories.join(", ")]]) +
          "<p>Formula: Daily limit = monthly budget ÷ days in " + TK.esc(r.month) + " = " + inr(parseFloat(wrap.querySelector(".f-budget").value)) + " ÷ " + r.days + " = <strong>" + inr(r.dailyLimit) + " a day</strong>. Underspend one day and the spare amount is yours to carry forward — add it to the next day's limit in the sheet.</p>" +
          '<label class="fld"><span>Your sheet (CSV)</span><textarea rows="10" readonly>' + TK.esc(r.csv) + "</textarea></label>";
        csvButtons(out, r.csv, "daily-spending-tracker-" + r.month + ".csv");
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".b13-run").addEventListener("click", run);
    run();
  }, makeLogic(trackerSheet, { trackerSheet: trackerSheet }));
})();
