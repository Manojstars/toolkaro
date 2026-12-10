// ToolKaro Batch 14 (finale top-up) — India money: HRA, gratuity, EPF,
// NPS, PPF, CTC-to-in-hand and the slab-based electricity bill.
// Every tool registers a render function plus a pure `logic` value
// (callable, with helpers attached) so smoke tests can verify known
// answers without the DOM. Original code, no external assets.
// Statutory rates are NEVER silently hard-coded as current law: each
// rate is either an editable input or a labelled note, and every page
// shows formula + substitution + result.
// Differentiation vs existing tools:
//  - electricity-cost-calculator (Batch 2): prices ONE appliance —
//    watts × hours/day × a single flat ₹/unit rate. The electricity
//    BILL calculator below starts from total meter units and applies a
//    telescopic slab tariff + fixed charge + duty %, like a real
//    DISCOM bill. Different inputs, different maths.
//  - part-time-income-tax-estimator (B13): tax on a slab table alone.
//    The CTC tool below first builds the salary breakup, then reuses
//    the same editable-slab pattern for its tax line.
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
  // Parse "From, To (blank = no limit), Rate" slab rows. Shared by the
  // CTC tax estimate (rate = %) and the electricity bill (rate = ₹/unit).
  // Slabs must start at 0 and join up with no gap or overlap.
  function parseSlabs(text, rateLabel, rateMax) {
    if (text == null || String(text).trim() === "") throw new Error("Add at least one slab row — From, To (blank for no limit), " + rateLabel + ".");
    var slabs = [];
    String(text).split(/\r?\n/).forEach(function (line, i) {
      if (!line.trim()) return;
      var p = line.split(",").map(function (s) { return s.trim(); });
      if (p.length < 3) throw new Error("Slab line " + (i + 1) + " needs three parts: From, To (blank for no limit), " + rateLabel + ".");
      var from = Number(p[0]);
      var to = p[1] === "" ? null : Number(p[1]);
      var rate = Number(p[2]);
      if (!isFinite(from) || from < 0) throw new Error("Slab line " + (i + 1) + ": From must be 0 or more.");
      if (to != null && (!isFinite(to) || to <= from)) throw new Error("Slab line " + (i + 1) + ": To must be more than From.");
      if (!isFinite(rate) || rate < 0 || rate > rateMax) throw new Error("Slab line " + (i + 1) + ": " + rateLabel + " must be between 0 and " + rateMax + ".");
      slabs.push({ from: from, to: to, rate: rate });
    });
    if (!slabs.length) throw new Error("Add at least one slab row.");
    if (slabs[0].from !== 0) throw new Error("The first slab must start at 0 — slabs must cover from the very first unit/rupee.");
    for (var i = 1; i < slabs.length; i++) {
      if (slabs[i - 1].to == null) throw new Error("Only the last slab can have a blank To (no limit) — slab " + i + " is open-ended but is not last.");
      if (slabs[i].from !== slabs[i - 1].to) throw new Error("Slabs must join up with no gap or overlap: slab " + (i + 1) + " starts at " + slabs[i].from + " but the previous slab ends at " + slabs[i - 1].to + ".");
    }
    return slabs;
  }
  function taxOnSlabs(taxable, slabs, cessPct) {
    var rows = slabs.map(function (s) {
      var top = s.to == null ? taxable : Math.min(taxable, s.to);
      var inSlab = round2(Math.max(0, top - s.from));
      return { from: s.from, to: s.to, rate: s.rate, taxableInSlab: inSlab, tax: round2(inSlab * s.rate / 100) };
    });
    var tax = round2(rows.reduce(function (a, r) { return a + r.tax; }, 0));
    var cess = round2(tax * cessPct / 100);
    return { rows: rows, tax: tax, cess: cess, total: round2(tax + cess) };
  }

  // ═══════════ 1. HRA Calculator ═══════════
  // Exemption = least of (1) actual HRA received, (2) rent paid − 10% of
  // salary (Basic+DA), (3) 50% of salary (metro) / 40% (non-metro).
  // Monthly inputs; annual figures are monthly × 12.
  function hraCalc(input) {
    input = input || {};
    var basic = num(input.monthlyBasic, "Monthly salary (Basic + DA)", 0.01);
    var hra = num(input.monthlyHRA, "Monthly HRA received", 0);
    var rent = num(input.monthlyRent, "Monthly rent paid", 0);
    var metro = input.metro === true || input.metro === "yes";
    var pct = metro ? 50 : 40;
    var actualAnnual = round2(hra * 12);
    var rentExcessMonthly = round2(Math.max(0, rent - 0.10 * basic));
    var rentExcessAnnual = round2(rentExcessMonthly * 12);
    var pctAnnual = round2(basic * pct / 100 * 12);
    var exemptionAnnual = round2(Math.min(actualAnnual, rentExcessAnnual, pctAnnual));
    var binding = exemptionAnnual === actualAnnual ? "actual HRA received" :
      (exemptionAnnual === rentExcessAnnual ? "rent paid − 10% of salary" : pct + "% of salary (" + (metro ? "metro" : "non-metro") + ")");
    return {
      metro: metro, pct: pct,
      actualAnnual: actualAnnual, rentExcessMonthly: rentExcessMonthly, rentExcessAnnual: rentExcessAnnual,
      pctAnnual: pctAnnual, binding: binding,
      exemptionAnnual: exemptionAnnual, exemptionMonthly: round2(exemptionAnnual / 12),
      taxableAnnual: round2(actualAnnual - exemptionAnnual), taxableMonthly: round2((actualAnnual - exemptionAnnual) / 12)
    };
  }
  TK.register("hra-calculator", function (root) {
    TK.calcTool(root, [
      { id: "monthlyBasic", label: "Monthly salary — Basic + DA (₹)", def: 40000, min: 0 },
      { id: "monthlyHRA", label: "Monthly HRA received (₹)", def: 20000, min: 0 },
      { id: "monthlyRent", label: "Monthly rent you pay (₹)", def: 15000, min: 0 },
      { id: "metro", label: "City type", type: "select", def: "yes", options: [{ v: "yes", t: "Metro (Delhi, Mumbai, Kolkata, Chennai) — 50% rule" }, { v: "no", t: "Non-metro — 40% rule" }] }
    ], function (v) {
      var r = hraCalc(v);
      return "<p class='big'>HRA exemption: <strong>" + inr(r.exemptionMonthly) + " a month</strong> (" + inr(r.exemptionAnnual) + " a year); taxable HRA is " + inr(r.taxableMonthly) + " a month.</p>" +
        "<p>Formula — the exemption is the <strong>least</strong> of three amounts (shown per year):</p>" +
        "<p>1) Actual HRA received = " + inr(v.monthlyHRA) + " × 12 = " + inr(r.actualAnnual) + ".<br>" +
        "2) Rent − 10% of salary = " + inr(v.monthlyRent) + " − 10% × " + inr(v.monthlyBasic) + " = " + inr(r.rentExcessMonthly) + "/month → " + inr(r.rentExcessAnnual) + "/year.<br>" +
        "3) " + r.pct + "% of salary (" + (r.metro ? "metro" : "non-metro") + ") = " + r.pct + "% × " + inr(v.monthlyBasic) + " × 12 = " + inr(r.pctAnnual) + ".</p>" +
        "<p>Least of the three = <strong>" + inr(r.exemptionAnnual) + "</strong> — the binding limit here is <strong>" + TK.esc(r.binding) + "</strong>. Taxable HRA = " + inr(r.actualAnnual) + " − " + inr(r.exemptionAnnual) + " = " + inr(r.taxableAnnual) + "/year.</p>" +
        "<p class='muted'>Assumptions: salary means Basic + DA only; the same salary, HRA and rent run for all 12 months; rent above salary is not assumed — if rent is less than 10% of salary, test 2 is ₹0 and the exemption is ₹0. This is the standard Section 10(13A) least-of-three test; keep rent receipts and the landlord's PAN where your employer asks for them.</p>";
    });
  }, makeLogic(hraCalc, { hraCalc: hraCalc }));

  // ═══════════ 2. Gratuity Calculator ═══════════
  // Gratuity = 15/26 × last-drawn monthly salary (Basic+DA) × completed
  // years, where a part year of MORE than 6 months rounds up to a full
  // year (6 months or less does not). Eligibility: 4 years 8 months.
  function gratuityCalc(input) {
    input = input || {};
    var salary = num(input.monthlySalary, "Last-drawn monthly salary (Basic + DA)", 0.01);
    var years = num(input.years, "Completed years of service", 0);
    var months = num(input.months == null ? 0 : input.months, "Extra months of service", 0);
    if (Math.floor(years) !== years || years > 60) throw new Error("Years of service must be a whole number between 0 and 60.");
    if (Math.floor(months) !== months || months > 11) throw new Error("Extra months must be a whole number between 0 and 11 — put full years in the years box.");
    var cap = num(input.cap == null ? 2000000 : input.cap, "Gratuity ceiling (₹)", 0);
    var effectiveYears = years + (months > 6 ? 1 : 0);
    var roundedUp = months > 6;
    var gratuity = round2(15 / 26 * salary * effectiveYears);
    var serviceYears = round2(years + months / 12);
    return {
      salary: round2(salary), years: years, months: months, effectiveYears: effectiveYears, roundedUp: roundedUp,
      serviceYears: serviceYears, eligible: serviceYears >= (4 + 8 / 12),
      gratuity: gratuity, cap: round2(cap), payable: gratuity, taxFreeAmount: round2(Math.min(gratuity, cap)), taxableExcess: round2(Math.max(0, gratuity - cap)), capApplied: gratuity > cap
    };
  }
  TK.register("gratuity-calculator", function (root) {
    TK.calcTool(root, [
      { id: "monthlySalary", label: "Last-drawn monthly salary — Basic + DA (₹)", def: 30000, min: 0 },
      { id: "years", label: "Completed years of service", def: 10, min: 0 },
      { id: "months", label: "Extra months beyond the completed years (0–11)", def: 0, min: 0 },
      { id: "cap", label: "Tax-exemption ceiling (₹) — editable; ₹20,00,000 is the tax-free limit, NOT a cap on what your employer can pay", def: 2000000, min: 0 }
    ], function (v) {
      var r = gratuityCalc(v);
      return "<p class='big'>Gratuity payable: <strong>" + inr(r.gratuity) + "</strong>" + (r.capApplied ? " — of this, " + inr(r.taxFreeAmount) + " is tax-free and the amount above ₹20,00,000 (" + inr(r.taxableExcess) + ") is taxable. The ceiling limits the tax exemption, not the payout: employers can and do pay above it." : ".") + "</p>" +
        "<p>Formula: Gratuity = 15/26 × last-drawn monthly salary × completed years = 15/26 × " + inr(r.salary) + " × " + r.effectiveYears + " = <strong>" + inr(r.gratuity) + "</strong>.</p>" +
        "<p>Rounding rule: a part year of <strong>more than 6 months</strong> counts as a full year; 6 months or less is dropped. You entered " + r.years + " years " + r.months + " months, so the years used are " + r.effectiveYears + (r.roundedUp ? " (the " + r.months + " extra months rounded UP)." : " (no rounding up).") + "</p>" +
        "<p>Eligibility: gratuity under the Payment of Gratuity Act needs at least <strong>4 years 8 months</strong> of continuous service (the 5th year need not be completed). Your service is " + r.serviceYears + " years, so you are <strong>" + (r.eligible ? "eligible" : "NOT yet eligible") + "</strong> on this rule.</p>" +
        "<p class='muted'>The ₹20,00,000 figure (editable above) is the <strong>tax-exemption ceiling</strong>: gratuity up to it is tax-free and any amount above it is taxable — it is NOT a cap on the payout, and this tool does not cap the payable figure. Some employers pay above the ceiling; the excess is simply taxable. Establishments not covered by the Act sometimes use 15/30 instead of 15/26 — this tool uses the Act's 15/26.</p>";
    });
  }, makeLogic(gratuityCalc, { gratuityCalc: gratuityCalc }));

  // ═══════════ 3. EPF Calculator ═══════════
  // Employee 12% of (Basic+DA). Employer 12%: EPS 8.33% of the wage up
  // to the ceiling, the rest to EPF. Ceiling is EDITABLE (default
  // ₹15,000/month). Toggle: contribute on ceiling wage or full wage.
  function epfCalc(input) {
    input = input || {};
    var wage = num(input.monthlyWage, "Monthly wage (Basic + DA)", 0.01);
    var ceiling = num(input.ceiling == null ? 15000 : input.ceiling, "EPS/EPF wage ceiling (₹ per month)", 0.01);
    var fullWage = input.fullWage === true || input.fullWage === "yes";
    var basis = fullWage ? wage : Math.min(wage, ceiling);
    var employee = round2(basis * 12 / 100);
    var employerTotal = round2(basis * 12 / 100);
    var eps = round2(Math.min(wage, ceiling) * 8.33 / 100);
    var employerEPF = round2(employerTotal - eps);
    var projYears = input.projectionYears == null ? 0 : num(input.projectionYears, "Projection years", 0);
    var projRate = input.projectionRatePct == null ? 8.25 : num(input.projectionRatePct, "Projection interest % per year", 0);
    var projection = null;
    if (projYears > 0) {
      var monthlyEPF = round2(employee + employerEPF), i2 = projRate / 1200, n2 = Math.round(projYears * 12);
      var corpus = i2 === 0 ? round2(monthlyEPF * n2) : round2(monthlyEPF * ((Math.pow(1 + i2, n2) - 1) / i2) * (1 + i2));
      projection = { years: projYears, ratePct: projRate, monthlyEPF: monthlyEPF, contributed: round2(monthlyEPF * n2), corpus: corpus, interest: round2(corpus - monthlyEPF * n2) };
    }
    return {
      wage: round2(wage), ceiling: round2(ceiling), fullWage: fullWage, basis: round2(basis),
      employee: employee, employerTotal: employerTotal, eps: eps, employerEPF: employerEPF, projection: projection,
      totalMonthly: round2(employee + employerTotal),
      employeeAnnual: round2(employee * 12), epsAnnual: round2(eps * 12),
      employerEPFAnnual: round2(employerEPF * 12), totalAnnual: round2((employee + employerTotal) * 12)
    };
  }
  TK.register("epf-calculator", function (root) {
    TK.calcTool(root, [
      { id: "monthlyWage", label: "Monthly wage — Basic + DA (₹)", def: 15000, min: 0 },
      { id: "ceiling", label: "Wage ceiling (₹/month) — EDITABLE; ₹15,000 is the current statutory ceiling", def: 15000, min: 0 },
      { id: "fullWage", label: "Contribution basis", type: "select", def: "no", options: [{ v: "no", t: "On the ceiling wage (standard, if wage is above the ceiling)" }, { v: "yes", t: "On the full wage (voluntary higher contribution)" }] },
      { id: "projectionYears", label: "Optional: project the EPF corpus over (years, 0 = monthly figures only)", def: 0, min: 0 },
      { id: "projectionRatePct", label: "Projection interest (% per year — 8.25% is the recent EPF rate, editable)", def: 8.25, min: 0, step: 0.05 }
    ], function (v) {
      var r = epfCalc(v);
      return statGrid([["Your PF (employee, /month)", inr(r.employee)], ["Employer EPF (/month)", inr(r.employerEPF)], ["Employer EPS pension (/month)", inr(r.eps)], ["Total into PF+pension (/month)", inr(r.totalMonthly)]]) +
        "<p>Formula: contribution wage = " + (r.fullWage ? "full wage " + inr(r.wage) : "min(wage, ceiling) = min(" + inr(r.wage) + ", " + inr(r.ceiling) + ") = " + inr(r.basis)) + ".</p>" +
        "<p>Employee EPF = 12% × " + inr(r.basis) + " = <strong>" + inr(r.employee) + "</strong>/month (" + inr(r.employeeAnnual) + "/year).<br>" +
        "Employer EPS = 8.33% × min(wage, ceiling) = 8.33% × " + inr(Math.min(r.wage, r.ceiling)) + " = <strong>" + inr(r.eps) + "</strong>/month (" + inr(r.epsAnnual) + "/year).<br>" +
        "Employer EPF = employer's 12% (" + inr(r.employerTotal) + ") − EPS (" + inr(r.eps) + ") = <strong>" + inr(r.employerEPF) + "</strong>/month (" + inr(r.employerEPFAnnual) + "/year).</p>" +
        (r.projection ? "<p><strong>Corpus projection:</strong> " + inr(r.projection.monthlyEPF) + " a month (employee + employer EPF, EPS excluded) for " + r.projection.years + " years at " + r.projection.ratePct + "% grows to <strong>" + inr(r.projection.corpus) + "</strong> (contributions " + inr(r.projection.contributed) + " + interest " + inr(r.projection.interest) + "). The EPF rate is declared yearly — this is an estimate, not a promise.</p>" : "") +
        "<p class='muted'>Rounding: amounts are rounded to the nearest paise here; EPFO challans round to the nearest rupee, so an EPS of ₹1,249.50 appears as ₹1,250 there. The EPS share is always worked out on the ceiling wage even if you contribute on the full wage. Small employer admin/EDLI charges (about 0.5% + 0.5% of the ceiling wage) are NOT part of the 12% split and are not shown. The ceiling is an editable input — ₹15,000/month is the current statutory ceiling at the time of writing; change it if it is revised.</p>";
    });
  }, makeLogic(epfCalc, { epfCalc: epfCalc }));

  // ═══════════ 4. PPF Calculator ═══════════
  // Convention (stated honestly): the year's deposit is made at the
  // START of the year and interest is compounded once a year on the
  // whole (opening + deposit). Real PPF interest is calculated monthly
  // on the lowest balance between the 5th and month-end and credited
  // yearly — depositing before the 5th makes this annual model match
  // closely, but it is a simplification.
  function ppfCalc(input) {
    input = input || {};
    var deposit = num(input.annualDeposit, "Deposit per year", 0.01);
    var rate = num(input.ratePct == null ? 7.1 : input.ratePct, "Interest rate % per year", 0);
    var years = num(input.years == null ? 15 : input.years, "Years");
    if (Math.floor(years) !== years || years < 1 || years > 50) throw new Error("Years must be a whole number between 1 and 50 (a PPF account starts at 15 and extends in 5-year blocks).");
    var rows = [], balance = 0;
    for (var y = 1; y <= years; y++) {
      var opening = balance;
      var interest = round2((opening + deposit) * rate / 100);
      balance = round2(opening + deposit + interest);
      rows.push({ year: y, deposit: round2(deposit), interest: interest, balance: balance });
    }
    var overCap = deposit > 150000, belowMin = deposit < 500;
    var totalDeposited = round2(deposit * years);
    var totalInterest = round2(rows.reduce(function (a, r) { return a + r.interest; }, 0));
    return {
      rows: rows, years: years, ratePct: rate, totalDeposited: totalDeposited,
      totalInterest: totalInterest, maturity: balance, overCap: overCap, belowMin: belowMin,
      csv: toCSV([["Year", "Deposit (₹)", "Interest (₹)", "Balance (₹)"]].concat(rows.map(function (r) { return [r.year, r.deposit, r.interest, r.balance]; })))
    };
  }
  TK.register("ppf-calculator", function (root) {
    TK.calcTool(root, [
      { id: "annualDeposit", label: "Deposit per year (₹)", def: 150000, min: 0 },
      { id: "ratePct", label: "Interest rate (% per year) — EDITABLE; set by the Government quarterly, 7.1% is the long-running recent rate", def: 7.1, min: 0, step: 0.1 },
      { id: "years", label: "Years (PPF starts at 15, then 5-year extensions)", def: 15, min: 1 }
    ], function (v) {
      var r = ppfCalc(v);
      var html = (r.overCap ? "<p class='err'>⚠ Warning: PPF deposits are capped at <strong>₹1,50,000 per person per year</strong> — the table below models " + inr(v.annualDeposit) + " a year as asked, but the excess over ₹1,50,000 cannot actually be deposited in one PPF account. (The minimum deposit is ₹500 a year.)</p>" : r.belowMin ? "<p class='err'>⚠ Note: the PPF minimum deposit is ₹500 a year — " + inr(v.annualDeposit) + " is below it.</p>" : "") +
        statGrid([["You deposit", inr(r.totalDeposited)], ["Interest earned", inr(r.totalInterest)], ["Balance at year " + r.years, inr(r.maturity)]]) +
        "<p>Formula: each year, Balance = (last year's balance + this year's deposit) × (1 + " + v.ratePct + "%). Year 1: (₹0 + " + inr(v.annualDeposit) + ") × 1.071 = " + inr(r.rows[0].balance) + " (interest " + inr(r.rows[0].interest) + "). Year 2: (" + inr(r.rows[0].balance) + " + " + inr(v.annualDeposit) + ") × 1.071 = " + inr(r.rows[1].balance) + ".</p>" +
        tableHTML(["Year", "Deposit", "Interest", "Balance"], r.rows.map(function (x) { return [x.year, inr(x.deposit), inr(x.interest), inr(x.balance)]; })) +
        "<p class='muted'>Convention, stated honestly: this model deposits at the <strong>start</strong> of each year and compounds <strong>annually</strong>. Real PPF interest is worked out monthly on the lowest balance between the 5th and the end of the month and credited once a year — if you deposit before the 5th of April (and of each month for monthly deposits), the real figure lands very close to this table, but treat it as a close simplification, not the bank's exact ledger. The rate is an editable input: it is set by the Government every quarter and 7.1% is only the long-running recent rate — change it if a different rate is notified. The ₹1.5 lakh/year deposit cap and the 15-year term are PPF scheme rules; this tool does not stop you modelling other amounts.</p>";
      return html;
    });
  }, makeLogic(ppfCalc, { ppfCalc: ppfCalc }));

  // ═══════════ 5. NPS Returns Calculator ═══════════
  // Monthly contribution (end of each month) from current age to 60 at
  // an assumed return; at 60 at least 40% must buy an annuity — the
  // annuity rate is an editable assumption and the pension is an
  // estimate, never a promise.
  function npsCalc(input) {
    input = input || {};
    var monthly = num(input.monthlyContribution, "Monthly contribution", 0.01);
    var age = num(input.currentAge, "Current age", 0);
    if (Math.floor(age) !== age || age < 18 || age > 59) throw new Error("Current age must be a whole number between 18 and 59 — this projection runs to age 60.");
    var ret = num(input.returnPct == null ? 10 : input.returnPct, "Expected return % per year (assumption)", 0);
    var annuityPct = num(input.annuityPct == null ? 40 : input.annuityPct, "Share of corpus used to buy annuity %", 0);
    if (annuityPct < 40 || annuityPct > 100) throw new Error("At least 40% of the corpus must buy an annuity at 60 under NPS exit rules — enter between 40 and 100.");
    var annuityRate = num(input.annuityRatePct == null ? 7 : input.annuityRatePct, "Annuity rate % per year (assumption)", 0);
    var months = (60 - age) * 12;
    var i = ret / 1200;
    var corpus = i === 0 ? round2(monthly * months) : round2(monthly * ((Math.pow(1 + i, months) - 1) / i));
    var totalInvested = round2(monthly * months);
    var annuityCorpus = round2(corpus * annuityPct / 100);
    var lumpSum = round2(corpus - annuityCorpus);
    var annualPension = round2(annuityCorpus * annuityRate / 100);
    return {
      months: months, years: 60 - age, totalInvested: totalInvested, gains: round2(corpus - totalInvested),
      corpus: corpus, annuityPct: annuityPct, annuityCorpus: annuityCorpus, lumpSum: lumpSum,
      annualPension: annualPension, monthlyPension: round2(annualPension / 12)
    };
  }
  TK.register("nps-returns-calculator", function (root) {
    TK.calcTool(root, [
      { id: "monthlyContribution", label: "Monthly contribution (₹)", def: 5000, min: 0 },
      { id: "currentAge", label: "Your current age (projection runs to 60)", def: 30, min: 18 },
      { id: "returnPct", label: "Expected return (% per year) — EDITABLE ASSUMPTION, not a promise; NPS returns are market-linked", def: 10, min: 0, step: 0.1 },
      { id: "annuityPct", label: "Corpus used to buy annuity at 60 (%) — minimum 40 by NPS exit rules", def: 40, min: 40 },
      { id: "annuityRatePct", label: "Annuity rate (% per year) — EDITABLE ASSUMPTION; insurers set the real rate at purchase", def: 7, min: 0, step: 0.1 }
    ], function (v) {
      var r = npsCalc(v);
      return statGrid([["You invest", inr(r.totalInvested)], ["Projected corpus at 60", inr(r.corpus)], ["Lump sum (tax-free part)", inr(r.lumpSum)], ["Estimated pension", inr(r.monthlyPension) + "/month"]]) +
        "<p>Formula: " + r.months + " monthly contributions of " + inr(v.monthlyContribution) + " (age " + v.currentAge + " → 60), each at the end of the month, growing at " + v.returnPct + "%/year: Corpus = " + inr(v.monthlyContribution) + " × [((1 + " + v.returnPct + "%/12)<sup>" + r.months + "</sup> − 1) ÷ (" + v.returnPct + "%/12)] = <strong>" + inr(r.corpus) + "</strong> (your money " + inr(r.totalInvested) + " + projected growth " + inr(r.gains) + ").</p>" +
        "<p>At 60, NPS exit rules require at least 40% of the corpus to buy an annuity. At " + r.annuityPct + "%: annuity purchase = " + inr(r.annuityCorpus) + ", lump sum you can withdraw = " + inr(r.corpus) + " − " + inr(r.annuityCorpus) + " = <strong>" + inr(r.lumpSum) + "</strong>. Pension estimate = " + inr(r.annuityCorpus) + " × " + v.annuityRatePct + "% ÷ 12 = <strong>" + inr(r.monthlyPension) + " a month</strong> (" + inr(r.annualPension) + " a year).</p>" +
        "<p class='muted'>Every number here is a <strong>projection built on assumptions you can edit</strong> — the return % and the annuity rate % are not promises, guarantees or NPS rules; market returns vary year to year and annuity rates are set by the insurer when you buy. Only the 40% minimum annuity rule is a scheme rule. Pension is shown before any tax on the pension income.</p>";
    });
  }, makeLogic(npsCalc, { npsCalc: npsCalc }));

  // ═══════════ 6. CTC to In-Hand Salary Calculator ═══════════
  // Builds the breakup from CTC, then taxes the gross with an EDITABLE
  // slab table (same pattern as B13's part-time-income-tax-estimator).
  // The default slabs are labelled EXAMPLE ONLY — not current law.
  var EXAMPLE_SLABS = "0,300000,0\n300000,700000,5\n700000,1000000,10\n1000000,1200000,15\n1200000,1500000,20\n1500000,,30";
  function ctcCalc(input) {
    input = input || {};
    var ctc = num(input.ctc, "Annual CTC", 0.01);
    var basicPct = num(input.basicPct == null ? 40 : input.basicPct, "Basic % of CTC", 0);
    if (basicPct > 100) throw new Error("Basic % of CTC cannot be more than 100.");
    var hraPct = num(input.hraPctOfBasic == null ? 50 : input.hraPctOfBasic, "HRA % of basic", 0);
    if (hraPct > 200) throw new Error("HRA % of basic looks too high — enter a percent like 40 or 50.");
    var ptMonthly = num(input.professionalTaxMonthly == null ? 200 : input.professionalTaxMonthly, "Professional tax per month", 0);
    var deductions = num(input.deductions == null ? 0 : input.deductions, "Deductions / exemptions you claim", 0);
    var cessPct = num(input.cessPct == null ? 4 : input.cessPct, "Cess % on the tax", 0);
    if (cessPct > 100) throw new Error("Cess percent must be between 0 and 100.");
    var slabs = Array.isArray(input.slabs) ? input.slabs : parseSlabs(input.slabs, "Rate %", 100);
    var basic = round2(ctc * basicPct / 100);
    var hra = round2(basic * hraPct / 100);
    // PF basis: by default the statutory wage ceiling (₹15,000/month =
    // ₹1,80,000/year) that most employers apply; pfOnCeiling:false
    // models the voluntary full-basic basis instead.
    var pfCeilingAnnual = 15000 * 12;
    var pfOnCeiling = input.pfOnCeiling !== false && input.pfOnCeiling !== "no";
    var pfBasis = pfOnCeiling ? Math.min(basic, pfCeilingAnnual) : basic;
    var employerPF = round2(pfBasis * 12 / 100);
    var special = round2(ctc - basic - hra - employerPF);
    if (special < 0) throw new Error("This breakup adds up to more than the CTC — basic + HRA + employer PF alone exceed it. Lower the basic % or HRA %.");
    var gross = round2(ctc - employerPF);
    var employeePF = round2(pfBasis * 12 / 100);
    var ptAnnual = round2(ptMonthly * 12);
    var taxable = round2(Math.max(0, gross - deductions));
    var t = taxOnSlabs(taxable, slabs, cessPct);
    // §87A rebate (new regime): taxable income up to ₹7,00,000 gets a
    // rebate of up to ₹25,000 against the tax. Applied unless the user
    // turns it off (e.g. when modelling the old regime).
    var applyRebate = input.applyRebate !== false && input.applyRebate !== "no";
    var rebate = applyRebate && taxable <= 700000 ? Math.min(t.tax, 25000) : 0;
    if (rebate > 0) { var cess2 = round2((t.tax - rebate) * cessPct / 100); t = { rows: t.rows, tax: t.tax, cess: cess2, total: round2(t.tax - rebate + cess2) }; }
    var netAnnual = round2(gross - employeePF - ptAnnual - t.total);
    return {
      ctc: round2(ctc), basicPct: basicPct, basic: basic, hraPctOfBasic: hraPct, hra: hra,
      employerPF: employerPF, special: special, gross: gross, employeePF: employeePF,
      ptMonthly: round2(ptMonthly), ptAnnual: ptAnnual, deductions: round2(deductions),
      taxable: taxable, taxRows: t.rows, tax: t.tax, cess: t.cess, taxTotal: t.total, rebate: rebate,
      pfOnCeiling: pfOnCeiling, pfBasis: pfBasis,
      netAnnual: netAnnual, netMonthly: round2(netAnnual / 12),
      csv: toCSV([["Component", "Per year (₹)", "Per month (₹)", "Note"],
        ["Basic salary", basic, round2(basic / 12), "estimate"],
        ["HRA", hra, round2(hra / 12), "estimate"],
        ["Special / other allowances (balancing figure)", special, round2(special / 12), "estimate"],
        ["Employer PF (inside CTC, not paid to you monthly)", employerPF, round2(employerPF / 12), "estimate"],
        ["Gross salary (CTC − employer PF)", gross, round2(gross / 12), "estimate"],
        ["Employee PF (deducted)", employeePF, round2(employeePF / 12), "estimate"],
        ["Professional tax (deducted)", ptAnnual, round2(ptMonthly), "estimate — varies by state"],
        ["Income tax incl. cess (deducted)", t.total, round2(t.total / 12), "estimate — from YOUR slab table"],
        ["In-hand (estimate)", netAnnual, round2(netAnnual / 12), "estimate"]])
    };
  }
  TK.register("ctc-to-inhand-salary-calculator", function (root) {
    var wrap = TK.el('<div class="b14-tool">' +
      '<p class="note">Builds an <strong>itemised estimate</strong> from your CTC. The default slab table is the <strong>new-regime FY 2024-25</strong> table (0% to ₹3L, 5% ₹3–7L, 10% ₹7–10L, 15% ₹10–12L, 20% ₹12–15L, 30% above ₹15L) with the ₹75,000 standard deduction prefilled and the §87A rebate applied — edit the slabs, deduction and toggles for your financial year and regime before trusting the tax line. Every component is an estimate — your offer letter and payslip rule.</p>' +
      '<div class="calc-fields">' +
      '<label class="fld"><span>Annual CTC (₹)</span><input type="number" class="f-ctc" value="600000" step="any"></label>' +
      '<label class="fld"><span>Basic salary as % of CTC (editable — 40 and 50 are both common)</span><input type="number" class="f-basicPct" value="50" step="any"></label>' +
      '<label class="fld"><span>HRA as % of basic (editable)</span><input type="number" class="f-hraPct" value="50" step="any"></label>' +
      '<label class="fld"><span>Professional tax per month (₹) — EDITABLE, it varies by state; 0 where none applies</span><input type="number" class="f-pt" value="200" step="any"></label>' +
      '<label class="fld"><span>Deductions / exemptions you claim (₹/year) — prefilled with the ₹75,000 new-regime standard deduction</span><input type="number" class="f-ded" value="75000" step="any"></label>' +
      '<label class="fld"><span>PF basis</span><select class="f-pfmode"><option value="ceiling" selected>On the ₹15,000/month wage ceiling (what most employers apply)</option><option value="full">On full basic (voluntary higher PF)</option></select></label>' +
      '<label class="fld"><span>§87A rebate (new regime, taxable ≤ ₹7,00,000)</span><select class="f-rebate"><option value="yes" selected>Apply rebate (up to ₹25,000)</option><option value="no">Do not apply</option></select></label>' +
      '<label class="fld"><span>Cess % on the tax (enter 0 if none applies)</span><input type="number" class="f-cess" value="4" step="any"></label>' +
      "</div>" +
      '<label class="fld"><span>Income-tax slab table — one row per slab: From (₹), To (₹, blank = no limit), Rate % — EXAMPLE defaults, update them</span><textarea class="f-slabs" rows="4">' + EXAMPLE_SLABS + "</textarea></label>" +
      '<div class="btn-row"><button type="button" class="btn primary b14-run">Estimate in-hand salary</button></div>' +
      '<div class="b14-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".b14-out");
    function run() {
      try {
        var r = ctcCalc({
          ctc: parseFloat(wrap.querySelector(".f-ctc").value), basicPct: parseFloat(wrap.querySelector(".f-basicPct").value),
          hraPctOfBasic: parseFloat(wrap.querySelector(".f-hraPct").value), professionalTaxMonthly: parseFloat(wrap.querySelector(".f-pt").value),
          deductions: parseFloat(wrap.querySelector(".f-ded").value), cessPct: parseFloat(wrap.querySelector(".f-cess").value),
          pfOnCeiling: wrap.querySelector(".f-pfmode").value === "ceiling", applyRebate: wrap.querySelector(".f-rebate").value === "yes",
          slabs: wrap.querySelector(".f-slabs").value
        });
        out.innerHTML = statGrid([["In-hand per month (estimate)", inr(r.netMonthly)], ["In-hand per year (estimate)", inr(r.netAnnual)], ["Gross per month (estimate)", inr(r.gross / 12)], ["Income tax per year (estimate)", inr(r.taxTotal)]]) +
          "<p>Breakup: Basic = " + r.basicPct + "% × " + inr(r.ctc) + " = " + inr(r.basic) + " · HRA = " + r.hraPctOfBasic + "% × basic = " + inr(r.hra) + " · PF = 12% × " + (r.pfOnCeiling ? "the ₹15,000/month wage ceiling (₹1,80,000/year — the basis most employers use)" : "full basic (voluntary basis)") + " = " + inr(r.employerPF) + "/year each side (employer PF is part of CTC, not paid monthly) · Special/other allowances = the balancing figure " + inr(r.special) + ".</p>" +
          tableHTML(["Component", "Per year", "Per month"], [
            ["Basic salary (estimate)", inr(r.basic), inr(r.basic / 12)],
            ["HRA (estimate)", inr(r.hra), inr(r.hra / 12)],
            ["Special / other allowances (estimate)", inr(r.special), inr(r.special / 12)],
            ["Employer PF — inside CTC", inr(r.employerPF), inr(r.employerPF / 12)],
            ["Gross salary = CTC − employer PF", inr(r.gross), inr(r.gross / 12)],
            ["Less: employee PF (12% of " + (r.pfOnCeiling ? "ceiling wage" : "basic") + ")", "−" + inr(r.employeePF), "−" + inr(r.employeePF / 12)],
            ["Less: professional tax", "−" + inr(r.ptAnnual), "−" + inr(r.ptMonthly)],
            ["Less: income tax incl. cess (estimate)", "−" + inr(r.taxTotal), "−" + inr(r.taxTotal / 12)],
            ["In-hand (estimate)", inr(r.netAnnual), inr(r.netMonthly)]
          ]) +
          "<p>Tax working: taxable income = gross " + inr(r.gross) + " − deductions " + inr(r.deductions) + " = " + inr(r.taxable) + ", taxed slab by slab on YOUR table = " + inr(r.tax) + (r.rebate ? ", less §87A rebate " + inr(r.rebate) : "") + ", plus cess = " + inr(r.cess) + ", total " + inr(r.taxTotal) + ". In-hand = " + inr(r.gross) + " − " + inr(r.employeePF) + " − " + inr(r.ptAnnual) + " − " + inr(r.taxTotal) + " = <strong>" + inr(r.netAnnual) + "/year = " + inr(r.netMonthly) + "/month</strong>.</p>" +
          "<p class='muted'>All figures are estimates: PF is modelled at 12% of the wage basis shown above — the ₹15,000/month ceiling by default (the basis most employers apply), or full basic if you switch the toggle. Gratuity, bonuses, ESOPs, variable pay timing and HRA exemption are NOT modelled — the HRA Calculator on this site works out the exemption if you want to enter it as a deduction. Professional tax varies by state and slab; the slab table and cess are yours to update.</p>";
        csvButtons(out, r.csv, "ctc-to-inhand-estimate.csv");
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".b14-run").addEventListener("click", run);
    run();
  }, makeLogic(ctcCalc, { ctcCalc: ctcCalc, parseSlabs: parseSlabs }));

  // ═══════════ 7. Electricity Bill Calculator (editable slabs) ═══════════
  // The whole bill from meter units on a TELESCOPIC slab tariff: units
  // fill slab 1 first, spill into slab 2, and so on. Plus a fixed
  // charge and a duty/tax % on the energy charge. NOT the Batch-2
  // electricity-cost-calculator, which prices one appliance at one
  // flat rate.
  var EXAMPLE_UNIT_SLABS = "0,100,3\n100,200,4.5\n200,,6";
  function electricityBill(input) {
    input = input || {};
    var units = num(input.units, "Units consumed (kWh)", 0);
    var fixed = num(input.fixedCharge == null ? 0 : input.fixedCharge, "Fixed charge", 0);
    var dutyPct = num(input.dutyPct == null ? 0 : input.dutyPct, "Duty / tax % on the energy charge", 0);
    if (dutyPct > 100) throw new Error("Duty / tax percent must be between 0 and 100.");
    var slabs = Array.isArray(input.slabs) ? input.slabs : parseSlabs(input.slabs, "Rate ₹/unit", 1000);
    var remaining = units, energy = 0;
    var rows = slabs.map(function (s) {
      var width = s.to == null ? remaining : Math.max(0, Math.min(remaining, s.to - s.from));
      var charge = round2(width * s.rate);
      energy = round2(energy + charge);
      remaining = round2(remaining - width);
      return { from: s.from, to: s.to, rate: s.rate, unitsInSlab: round2(width), charge: charge };
    });
    var duty = round2(energy * dutyPct / 100);
    return {
      units: round2(units), rows: rows, energyCharge: energy, fixedCharge: round2(fixed),
      dutyPct: dutyPct, duty: duty, total: round2(energy + fixed + duty),
      csv: toCSV([["Slab", "Rate (₹/unit)", "Units in slab", "Charge (₹)"]].concat(rows.map(function (r) { return [(r.from + "–" + (r.to == null ? "above" : r.to)), r.rate, r.unitsInSlab, r.charge]; })).concat([["Energy charge", "", "", energy], ["Fixed charge", "", "", round2(fixed)], ["Duty/tax", "", "", duty], ["Total bill", "", "", round2(energy + fixed + duty)]]))
    };
  }
  TK.register("electricity-bill-calculator", function (root) {
    var wrap = TK.el('<div class="b14-tool">' +
      '<p class="note">Works out the <strong>whole bill from your meter units</strong> on a telescopic slab tariff — units fill the cheapest slab first, then spill into the next. The slab table is <strong>editable</strong>: copy the slabs from your own electricity bill or DISCOM tariff card (the defaults are an EXAMPLE domestic tariff, not your state\'s current rates). This is not the Electricity Cost Calculator, which prices a single appliance (watts × hours × one flat rate).</p>' +
      '<div class="calc-fields">' +
      '<label class="fld"><span>Units consumed this bill (kWh) — from your meter reading / bill</span><input type="number" class="f-units" value="250" step="any"></label>' +
      '<label class="fld"><span>Fixed charge (₹) — the flat monthly charge on your bill</span><input type="number" class="f-fixed" value="50" step="any"></label>' +
      '<label class="fld"><span>Electricity duty / tax % — applied to the energy charge (check your bill; 0 if none shown)</span><input type="number" class="f-duty" value="5" step="any"></label>' +
      "</div>" +
      '<label class="fld"><span>Slab tariff — one row per slab: From (units), To (units, blank = no limit), Rate (₹ per unit)</span><textarea class="f-slabs" rows="3">' + EXAMPLE_UNIT_SLABS + "</textarea></label>" +
      '<div class="btn-row"><button type="button" class="btn primary b14-run">Calculate my bill</button></div>' +
      '<div class="b14-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".b14-out");
    function run() {
      try {
        var r = electricityBill({ units: parseFloat(wrap.querySelector(".f-units").value), fixedCharge: parseFloat(wrap.querySelector(".f-fixed").value), dutyPct: parseFloat(wrap.querySelector(".f-duty").value), slabs: wrap.querySelector(".f-slabs").value });
        out.innerHTML = statGrid([["Energy charge", inr(r.energyCharge)], ["Fixed charge", inr(r.fixedCharge)], ["Duty / tax", inr(r.duty)], ["Total bill", inr(r.total)]]) +
          "<p>Telescopic working — " + r.units + " units fill the slabs in order:</p>" +
          tableHTML(["Slab (units)", "Rate ₹/unit", "Units in slab", "Charge"], r.rows.map(function (x) { return [(x.from + " – " + (x.to == null ? "no limit" : x.to)), x.rate, x.unitsInSlab, inr(x.charge)]; })) +
          "<p>Total = energy " + inr(r.energyCharge) + " + fixed " + inr(r.fixedCharge) + " + duty (" + r.dutyPct + "% of the energy charge = " + inr(r.duty) + ") = <strong>" + inr(r.total) + "</strong>.</p>" +
          "<p class='muted'>Assumptions: telescopic slabs (every unit is billed at the slab it falls in — some tariffs are non-telescopic and re-price ALL units at the highest slab reached; if your bill does that, this total will differ). Fuel surcharge / FPPAS, wheeling charges, meter rent and late fees are not included unless you fold them into the fixed charge. The default slabs are an example — tariffs differ by state, DISCOM and consumer category and are revised from time to time.</p>";
        csvButtons(out, r.csv, "electricity-bill.csv");
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelector(".b14-run").addEventListener("click", run);
    run();
  }, makeLogic(electricityBill, { electricityBill: electricityBill, parseSlabs: parseSlabs }));
})();
