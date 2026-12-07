// Utilities & calculators — pure maths, exposed as logic for testing.
(function () {
  "use strict";
  var F = {
    age: function (dobStr, now) {
      var dob = new Date(dobStr + "T00:00:00");
      if (isNaN(dob)) throw new Error("Pick a valid date of birth.");
      now = now || new Date();
      if (dob > now) throw new Error("Date of birth is in the future.");
      var y = now.getFullYear() - dob.getFullYear(), m = now.getMonth() - dob.getMonth(), d = now.getDate() - dob.getDate();
      if (d < 0) { m--; d += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); }
      if (m < 0) { y--; m += 12; }
      return { years: y, months: m, days: d, totalDays: Math.floor((now - dob) / 86400000) };
    },
    emi: function (p, annualRate, months) {
      if (!(p > 0) || !(months > 0)) throw new Error("Enter a loan amount and tenure.");
      var r = annualRate / 1200;
      var emi = r === 0 ? p / months : p * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
      return { emi: emi, total: emi * months, interest: emi * months - p };
    },
    gst: function (amount, rate, mode) {
      if (!(amount >= 0)) throw new Error("Enter an amount.");
      if (mode === "add") {
        var tax = amount * rate / 100;
        return { base: amount, tax: tax, total: amount + tax, cgst: tax / 2, sgst: tax / 2 };
      }
      var base = amount * 100 / (100 + rate);
      var t2 = amount - base;
      return { base: base, tax: t2, total: amount, cgst: t2 / 2, sgst: t2 / 2 };
    },
    percentage: function (mode, a, b) {
      if (mode === "of") return a / 100 * b;
      if (mode === "is") { if (b === 0) throw new Error("Second number cannot be zero."); return a / b * 100; }
      if (b === 0) throw new Error("Original value cannot be zero.");
      return (b - a) / a * 100; // change from a to b
    },
    bmi: function (kg, cm) {
      if (!(kg > 0) || !(cm > 0)) throw new Error("Enter weight and height.");
      var m = cm / 100, v = kg / (m * m);
      var cat = v < 18.5 ? "Underweight" : v < 25 ? "Healthy" : v < 30 ? "Overweight" : "Obese";
      return { value: v, category: cat };
    },
    sip: function (monthly, annualRate, years) {
      var r = annualRate / 1200, n = years * 12;
      var fv = r === 0 ? monthly * n : monthly * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
      return { invested: monthly * n, value: fv, gains: fv - monthly * n };
    },
    dateDiff: function (aStr, bStr) {
      var a = new Date(aStr + "T00:00:00"), b = new Date(bStr + "T00:00:00");
      if (isNaN(a) || isNaN(b)) throw new Error("Pick both dates.");
      var days = Math.round(Math.abs(b - a) / 86400000);
      return { days: days, weeks: Math.floor(days / 7), remDays: days % 7, months: Math.round(days / 30.4375 * 10) / 10, years: Math.round(days / 365.25 * 100) / 100 };
    },
    units: {
      length: { base: "m", units: { mm: 0.001, cm: 0.01, m: 1, km: 1000, inch: 0.0254, foot: 0.3048, yard: 0.9144, mile: 1609.344 } },
      weight: { base: "kg", units: { g: 0.001, kg: 1, tonne: 1000, lb: 0.45359237, oz: 0.0283495231 } },
      area: { base: "sqm", units: { sqcm: 0.0001, sqm: 1, sqkm: 1e6, sqft: 0.09290304, acre: 4046.8564224, hectare: 10000 } },
      volume: { base: "L", units: { ml: 0.001, L: 1, gallonUS: 3.785411784, cup: 0.236588236 } },
      speed: { base: "mps", units: { mps: 1, kmh: 0.277777778, mph: 0.44704, knot: 0.514444444 } },
      data: { base: "MB", units: { KB: 0.001, MB: 1, GB: 1000, TB: 1e6 } }
    },
    convertUnit: function (cat, value, from, to) {
      if (cat === "temperature") {
        var c = from === "C" ? value : from === "F" ? (value - 32) * 5 / 9 : value - 273.15;
        return to === "C" ? c : to === "F" ? c * 9 / 5 + 32 : c + 273.15;
      }
      var g = F.units[cat];
      if (!g) throw new Error("Unknown category.");
      return value * g.units[from] / g.units[to];
    }
  };
  var inr = function (n) { return "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 }); };

  TK.register("age-calculator", function (root) {
    TK.calcTool(root, [{ id: "dob", label: "Date of birth", type: "date", def: "1995-06-15" }], function (v) {
      var a = F.age(v.dob);
      return "<p class='big'>You are <strong>" + a.years + " years, " + a.months + " months, " + a.days + " days</strong> old.</p><p>That's " + a.totalDays.toLocaleString("en-IN") + " days in total.</p>";
    });
  }, F.age);

  TK.register("emi-calculator", function (root) {
    TK.calcTool(root, [
      { id: "p", label: "Loan amount (₹)", def: 500000, min: 0 },
      { id: "r", label: "Interest rate (% per year)", def: 9, min: 0, step: 0.1 },
      { id: "y", label: "Tenure (years)", def: 5, min: 0 }
    ], function (v) {
      var e = F.emi(v.p, v.r, Math.round(v.y * 12));
      return "<p class='big'>Monthly EMI: <strong>" + inr(e.emi) + "</strong></p><p>Total interest: " + inr(e.interest) + "</p><p>Total payment: " + inr(e.total) + "</p>";
    });
  }, F.emi);

  TK.register("gst-calculator", function (root) {
    TK.calcTool(root, [
      { id: "amt", label: "Amount (₹)", def: 10000, min: 0 },
      { id: "rate", label: "GST rate", type: "select", def: "18", options: [{ v: "5", t: "5%" }, { v: "12", t: "12%" }, { v: "18", t: "18%" }, { v: "28", t: "28%" }] },
      { id: "mode", label: "Mode", type: "select", def: "add", options: [{ v: "add", t: "Add GST to amount" }, { v: "remove", t: "Amount already includes GST" }] }
    ], function (v) {
      var g = F.gst(v.amt, parseFloat(v.rate), v.mode);
      return "<p class='big'>Total: <strong>" + inr(g.total) + "</strong></p><p>Base amount: " + inr(g.base) + "</p><p>GST: " + inr(g.tax) + " (CGST " + inr(g.cgst) + " + SGST " + inr(g.sgst) + ")</p>";
    });
  }, F.gst);

  TK.register("percentage-calculator", function (root) {
    TK.calcTool(root, [
      { id: "mode", label: "What do you want to find?", type: "select", def: "of", options: [
        { v: "of", t: "X% of Y" }, { v: "is", t: "X is what % of Y" }, { v: "change", t: "% change from X to Y" }] },
      { id: "a", label: "X (first number)", def: 15 },
      { id: "b", label: "Y (second number)", def: 200 }
    ], function (v) {
      var r = F.percentage(v.mode, v.a, v.b);
      if (v.mode === "of") return "<p class='big'>" + v.a + "% of " + v.b + " = <strong>" + r + "</strong></p>";
      if (v.mode === "is") return "<p class='big'>" + v.a + " is <strong>" + r.toFixed(2) + "%</strong> of " + v.b + "</p>";
      return "<p class='big'>Change from " + v.a + " to " + v.b + " = <strong>" + r.toFixed(2) + "%</strong> (" + (r >= 0 ? "increase" : "decrease") + ")</p>";
    });
  }, F.percentage);

  TK.register("bmi-calculator", function (root) {
    TK.calcTool(root, [
      { id: "w", label: "Weight (kg)", def: 70, min: 0 },
      { id: "h", label: "Height (cm)", def: 170, min: 0 }
    ], function (v) {
      var b = F.bmi(v.w, v.h);
      return "<p class='big'>Your BMI is <strong>" + b.value.toFixed(1) + "</strong> — " + b.category + ".</p><p class='muted'>BMI is a rough guide, not a diagnosis. Talk to a doctor for health advice.</p>";
    });
  }, F.bmi);

  TK.register("sip-calculator", function (root) {
    TK.calcTool(root, [
      { id: "m", label: "Monthly investment (₹)", def: 10000, min: 0 },
      { id: "r", label: "Expected return (% per year)", def: 12, min: 0, step: 0.5 },
      { id: "y", label: "Duration (years)", def: 15, min: 0 }
    ], function (v) {
      var s = F.sip(v.m, v.r, v.y);
      return "<p class='big'>Maturity value: <strong>" + inr(s.value) + "</strong></p><p>You invest: " + inr(s.invested) + "</p><p>Estimated gains: " + inr(s.gains) + "</p><p class='muted'>Estimate only — market returns vary.</p>";
    });
  }, F.sip);

  TK.register("date-difference", function (root) {
    TK.calcTool(root, [
      { id: "a", label: "Start date", type: "date", def: "2026-01-01" },
      { id: "b", label: "End date", type: "date", def: "2026-12-31" }
    ], function (v) {
      var d = F.dateDiff(v.a, v.b);
      return "<p class='big'><strong>" + d.days + " days</strong></p><p>= " + d.weeks + " weeks and " + d.remDays + " days · ≈ " + d.months + " months · ≈ " + d.years + " years</p>";
    });
  }, F.dateDiff);

  TK.register("unit-converter", function (root) {
    var cats = Object.keys(F.units).concat(["temperature"]);
    var wrap = TK.el('<div class="calc"><div class="calc-fields">' +
      '<label class="fld"><span>Category</span><select class="cat">' + cats.map(function (c) { return '<option value="' + c + '">' + c[0].toUpperCase() + c.slice(1) + "</option>"; }).join("") + "</select></label>" +
      '<label class="fld"><span>Value</span><input type="number" class="val" value="1"></label>' +
      '<label class="fld"><span>From</span><select class="from"></select></label>' +
      '<label class="fld"><span>To</span><select class="to"></select></label></div>' +
      '<div class="calc-result res"></div></div>');
    root.appendChild(wrap);
    var catEl = wrap.querySelector(".cat"), fromEl = wrap.querySelector(".from"), toEl = wrap.querySelector(".to"), valEl = wrap.querySelector(".val"), res = wrap.querySelector(".res");
    function fillUnits() {
      var units = catEl.value === "temperature" ? ["C", "F", "K"] : Object.keys(F.units[catEl.value].units);
      fromEl.innerHTML = units.map(function (u) { return "<option>" + u + "</option>"; }).join("");
      toEl.innerHTML = units.map(function (u) { return "<option>" + u + "</option>"; }).join("");
      if (units.length > 1) toEl.value = units[1];
      update();
    }
    function update() {
      var v = parseFloat(valEl.value);
      if (!isFinite(v)) { res.innerHTML = ""; return; }
      var out = F.convertUnit(catEl.value, v, fromEl.value, toEl.value);
      res.innerHTML = "<p class='big'>" + v + " " + TK.esc(fromEl.value) + " = <strong>" + (Math.round(out * 1e6) / 1e6) + " " + TK.esc(toEl.value) + "</strong></p>";
    }
    catEl.addEventListener("change", fillUnits);
    [fromEl, toEl, valEl].forEach(function (e) { e.addEventListener("input", update); e.addEventListener("change", update); });
    fillUnits();
  }, F.convertUnit);
})();
