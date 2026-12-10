// ToolKaro Batch 8 — Science Lab: physics, electricity, waves & light.
// All logic is pure and deterministic, exposed as the third argument to
// TK.register so tests can call it without driving the UI. Original code.
(function () {
  "use strict";

  var C = 300000000; // speed of light in vacuum, m/s (school value)
  var I0 = 1e-12;    // reference sound intensity, W/m²

  /* ---------- helpers ---------- */
  function fmt(n) {
    if (typeof n !== "number" || !isFinite(n)) throw new Error("That calculation does not give a finite number.");
    if (n !== 0 && Math.abs(n) < 0.000001) {
      // Rounding to 6 decimal places would wipe out a tiny but real value
      // (for example a wave period of a few nanoseconds) — keep 6 significant
      // figures instead so the number survives.
      var small = parseFloat(n.toPrecision(6));
      return small === 0 ? 0 : small;
    }
    var r = parseFloat(n.toFixed(6));
    return r === 0 ? 0 : r;
  }
  function num(v, label) {
    var n = Number(v);
    if (v === null || v === undefined || v === "" || !isFinite(n)) throw new Error("Enter a number for " + label + ".");
    return n;
  }
  // Validate a solve-object: exactly one field null, the rest positive numbers.
  function solveInput(obj, keys, labels) {
    if (!obj || typeof obj !== "object") throw new Error("Give the values as an object.");
    var nulls = [];
    var out = {};
    keys.forEach(function (k) {
      if (obj[k] === null || obj[k] === undefined) { nulls.push(k); out[k] = null; }
      else {
        var n = num(obj[k], labels[k]);
        if (n <= 0) throw new Error(labels[k] + " must be more than 0.");
        out[k] = n;
      }
    });
    if (nulls.length === 0) throw new Error("Leave exactly one value blank so there is something to solve for.");
    if (nulls.length > 1) throw new Error("Leave only one value blank — fill in the other " + (nulls.length - 1) + ".");
    out._missing = nulls[0];
    return out;
  }
  function resistorList(resistors) {
    if (!Array.isArray(resistors) || resistors.length === 0) throw new Error("Enter at least one resistor value.");
    return resistors.map(function (r, i) {
      var n = num(r, "resistor " + (i + 1));
      if (n <= 0) throw new Error("Every resistor must be more than 0 Ω.");
      return n;
    });
  }

  // A solve logic is both callable directly and reachable as .solve,
  // so either calling style reaches the same pure function.
  function makeSolve(fn) { fn.solve = fn; return fn; }

  var F = {
    /* 1 — Ohm solve({V,I,R}) -> {V,I,R,steps} */
    ohm: makeSolve(function (obj) {
        var v = solveInput(obj, ["V", "I", "R"], { V: "Voltage (V)", I: "Current (I)", R: "Resistance (R)" });
        var steps = ["Ohm's law: V = I × R."];
        if (v._missing === "V") {
          v.V = fmt(v.I * v.R);
          steps.push("V = I × R = " + fmt(v.I) + " A × " + fmt(v.R) + " Ω = " + v.V + " V.");
        } else if (v._missing === "I") {
          v.I = fmt(v.V / v.R);
          steps.push("Rearrange: I = V ÷ R = " + fmt(v.V) + " V ÷ " + fmt(v.R) + " Ω = " + v.I + " A.");
        } else {
          v.R = fmt(v.V / v.I);
          steps.push("Rearrange: R = V ÷ I = " + fmt(v.V) + " V ÷ " + fmt(v.I) + " A = " + v.R + " Ω.");
        }
        steps.push("Check: I × R = " + fmt(v.I) + " × " + fmt(v.R) + " = " + fmt(v.I * v.R) + " V.");
        return { V: v.V, I: v.I, R: v.R, steps: steps };
    }),

    /* 2 — Electrical power solve({P,V,I}) -> {P,V,I,steps} */
    electricalPower: makeSolve(function (obj) {
        var v = solveInput(obj, ["P", "V", "I"], { P: "Power (P)", V: "Voltage (V)", I: "Current (I)" });
        var steps = ["Electrical power: P = V × I."];
        if (v._missing === "P") {
          v.P = fmt(v.V * v.I);
          steps.push("P = V × I = " + fmt(v.V) + " V × " + fmt(v.I) + " A = " + v.P + " W.");
        } else if (v._missing === "V") {
          v.V = fmt(v.P / v.I);
          steps.push("Rearrange: V = P ÷ I = " + fmt(v.P) + " W ÷ " + fmt(v.I) + " A = " + v.V + " V.");
        } else {
          v.I = fmt(v.P / v.V);
          steps.push("Rearrange: I = P ÷ V = " + fmt(v.P) + " W ÷ " + fmt(v.V) + " V = " + v.I + " A.");
        }
        var R = v.V / v.I;
        steps.push("The resistance follows from Ohm's law: R = V ÷ I = " + fmt(v.V) + " ÷ " + fmt(v.I) + " = " + fmt(R) + " Ω.");
        steps.push("Equivalent form: P = I²R = " + fmt(v.I) + "² × " + fmt(R) + " = " + fmt(v.I * v.I * R) + " W.");
        steps.push("Equivalent form: P = V² ÷ R = " + fmt(v.V) + "² ÷ " + fmt(R) + " = " + fmt(v.V * v.V / R) + " W.");
        return { P: v.P, V: v.V, I: v.I, steps: steps };
    }),

    /* 3 — Series resistance */
    series: (function () { var fn = function (resistors) {
      var rs = resistorList(resistors);
      var total = rs.reduce(function (a, b) { return a + b; }, 0);
      var steps = ["Resistors in series simply add up: R = R₁ + R₂ + …",
        "R = " + rs.map(fmt).join(" + ") + " = " + fmt(total) + " Ω."];
      return { total: fmt(total), steps: steps };
    }; fn.series = fn; return fn; })(),

    /* 4 — Parallel resistance */
    parallel: (function () { var fn = function (resistors) {
      var rs = resistorList(resistors);
      var recip = rs.reduce(function (a, r) { return a + 1 / r; }, 0);
      var total = 1 / recip;
      var steps = ["Resistors in parallel combine by reciprocals: 1/R = 1/R₁ + 1/R₂ + …",
        "1/R = " + rs.map(function (r) { return "1/" + fmt(r); }).join(" + ") + " = " + rs.map(function (r) { return fmt(1 / r); }).join(" + ") + " = " + fmt(recip) + ".",
        "So R = 1 ÷ " + fmt(recip) + " = " + fmt(total) + " Ω.",
        "Note: the total is always smaller than the smallest single resistor."];
      return { total: fmt(total), reciprocalSum: fmt(recip), steps: steps };
    }; fn.parallel = fn; return fn; })(),

    /* 5 — Wave speed solve({v,f,lambda}) -> {v,f,lambda,steps} */
    wave: makeSolve(function (obj) {
        var v = solveInput(obj, ["v", "f", "lambda"], { v: "Wave speed (v)", f: "Frequency (f)", lambda: "Wavelength (λ)" });
        var steps = ["Wave speed: v = f × λ."];
        if (v._missing === "v") {
          v.v = fmt(v.f * v.lambda);
          steps.push("v = f × λ = " + fmt(v.f) + " Hz × " + fmt(v.lambda) + " m = " + v.v + " m/s.");
        } else if (v._missing === "f") {
          v.f = fmt(v.v / v.lambda);
          steps.push("Rearrange: f = v ÷ λ = " + fmt(v.v) + " m/s ÷ " + fmt(v.lambda) + " m = " + v.f + " Hz.");
        } else {
          v.lambda = fmt(v.v / v.f);
          steps.push("Rearrange: λ = v ÷ f = " + fmt(v.v) + " m/s ÷ " + fmt(v.f) + " Hz = " + v.lambda + " m.");
        }
        return { v: v.v, f: v.f, lambda: v.lambda, steps: steps };
    }),

    /* 6 — Frequency & wavelength for EM waves, c fixed */
    freqWavelength: makeSolve(function (obj) {
        var v = solveInput(obj, ["f", "lambda"], { f: "Frequency (f)", lambda: "Wavelength (λ)" });
        var steps = ["For electromagnetic waves in vacuum, c = f × λ with c = 3 × 10⁸ m/s (300000000 m/s)."];
        if (v._missing === "f") {
          v.f = fmt(C / v.lambda);
          steps.push("f = c ÷ λ = 300000000 ÷ " + fmt(v.lambda) + " = " + v.f + " Hz.");
        } else {
          v.lambda = fmt(C / v.f);
          steps.push("λ = c ÷ f = 300000000 ÷ " + fmt(v.f) + " = " + v.lambda + " m.");
        }
        var period = fmt(1 / v.f);
        steps.push("Period: T = 1 ÷ f = 1 ÷ " + fmt(v.f) + " = " + period + " s.");
        return { f: v.f, lambda: v.lambda, period: period, c: C, steps: steps };
    }),

    /* 7/8 — shared optics solver for lens & mirror equations.
       kind is "lens" or "mirror": the equation is the same, but the
       plain-English geometry of where the image forms is NOT (audit D7),
       and magnification is signed, m = −v/u (audit D8). */
    opticsSolve: function (obj, kind) {
      if (!obj || typeof obj !== "object") throw new Error("Give the values as an object.");
      var keys = ["f", "u", "v"], labels = { f: "Focal length (f)", u: "Object distance (u)", v: "Image distance (v)" };
      var nulls = [], out = {};
      keys.forEach(function (k) {
        if (obj[k] === null || obj[k] === undefined) { nulls.push(k); out[k] = null; }
        else {
          var n = num(obj[k], labels[k]);
          if (n === 0) throw new Error(labels[k] + " cannot be 0.");
          out[k] = n;
        }
      });
      if (nulls.length !== 1) throw new Error("Leave exactly one value blank so there is something to solve for.");
      var missing = nulls[0];
      var steps = ["Lens/mirror equation: 1/f = 1/v + 1/u (real-is-positive convention)."];
      if (missing === "f") {
        var inv = 1 / out.v + 1 / out.u;
        if (inv === 0) throw new Error("These distances give a focal length at infinity — check the object and image distances.");
        out.f = fmt(1 / inv);
        steps.push("1/f = 1/v + 1/u = 1/" + fmt(out.v) + " + 1/" + fmt(out.u) + " = " + fmt(inv) + ".");
        steps.push("So f = 1 ÷ " + fmt(inv) + " = " + out.f + ".");
      } else if (missing === "v") {
        var invV = 1 / out.f - 1 / out.u;
        if (invV === 0) throw new Error("The image forms at infinity — move the object away from the focal point.");
        out.v = fmt(1 / invV);
        steps.push("1/v = 1/f − 1/u = 1/" + fmt(out.f) + " − 1/" + fmt(out.u) + " = " + fmt(invV) + ".");
        steps.push("So v = 1 ÷ " + fmt(invV) + " = " + out.v + ".");
      } else {
        var invU = 1 / out.f - 1 / out.v;
        if (invU === 0) throw new Error("The object would have to be at infinity — move the image away from the focal point.");
        out.u = fmt(1 / invU);
        steps.push("1/u = 1/f − 1/v = 1/" + fmt(out.f) + " − 1/" + fmt(out.v) + " = " + fmt(invU) + ".");
        steps.push("So u = 1 ÷ " + fmt(invU) + " = " + out.u + ".");
      }
      var mag = fmt(-out.v / out.u);
      steps.push("Magnification m = −v ÷ u = −" + fmt(out.v) + " ÷ " + fmt(out.u) + " = " + mag + "." + (mag < 0 ? " The minus sign means the image is inverted." : " A positive m means the image is upright."));
      if (kind === "mirror") {
        steps.push(out.v > 0
          ? "v is positive, so the image is real — it forms in front of the mirror, on the same side as the object, and can be caught on a screen."
          : "v is negative, so the image is virtual — it forms behind the mirror, where the reflected rays only appear to meet.");
      } else {
        steps.push(out.v > 0
          ? "v is positive, so the image is real (it forms on the opposite side of the lens from the object, and can be caught on a screen)."
          : "v is negative, so the image is virtual (it forms on the same side of the lens as the object).");
      }
      return { f: out.f, u: out.u, v: out.v, magnification: mag, steps: steps };
    },

    /* 9 — Refractive index object */
    refractive: {
      indexFromSpeed: function (speedInMaterial) {
        var s = num(speedInMaterial, "speed of light in the material");
        if (s <= 0) throw new Error("The speed must be more than 0 m/s.");
        if (s > C) throw new Error("Nothing travels faster than light in vacuum — the speed in a material cannot be more than 300000000 m/s.");
        var n = fmt(C / s);
        return { n: n, steps: ["Refractive index: n = c ÷ v, with c = 3 × 10⁸ m/s (300000000 m/s).",
          "n = 300000000 ÷ " + fmt(s) + " = " + n + ".",
          "The index has no units — it is a ratio of two speeds."] };
      },
      speedFromIndex: function (nIn) {
        var n = num(nIn, "refractive index");
        if (n < 1) throw new Error("A refractive index cannot be less than 1 — vacuum itself has n = 1.");
        var speed = fmt(C / n);
        return { speed: speed, steps: ["Speed in the material: v = c ÷ n, with c = 3 × 10⁸ m/s (300000000 m/s).",
          "v = 300000000 ÷ " + fmt(n) + " = " + speed + " m/s."] };
      },
      snell: function (n1In, n2In, angle1Deg) {
        var n1 = num(n1In, "refractive index of the first material (n₁)");
        var n2 = num(n2In, "refractive index of the second material (n₂)");
        var a1 = num(angle1Deg, "angle of incidence");
        if (n1 < 1 || n2 < 1) throw new Error("A refractive index cannot be less than 1 — vacuum itself has n = 1.");
        if (a1 < 0 || a1 > 90) throw new Error("The angle of incidence must be between 0° and 90°.");
        var sin2 = Math.sin(a1 * Math.PI / 180) * n1 / n2;
        var steps = ["Snell's law: n₁ sin θ₁ = n₂ sin θ₂, so sin θ₂ = sin θ₁ × n₁ ÷ n₂.",
          "sin θ₂ = sin(" + fmt(a1) + "°) × " + fmt(n1) + " ÷ " + fmt(n2) + " = " + fmt(sin2) + "."];
        if (sin2 > 1) {
          var critical = fmt(Math.asin(n2 / n1) * 180 / Math.PI);
          steps.push("sin θ₂ would be " + fmt(sin2) + ", which is more than 1 — no angle can have that sine, so the light cannot pass into the second material.");
          steps.push("Instead it reflects back inside the first material: total internal reflection.");
          steps.push("The critical angle here is sin⁻¹(n₂ ÷ n₁) = sin⁻¹(" + fmt(n2) + " ÷ " + fmt(n1) + ") = " + critical + "°, and the incidence angle " + fmt(a1) + "° is bigger than that, which is exactly when total internal reflection happens.");
          return { angle2: null, totalInternalReflection: true, steps: steps };
        }
        var angle2 = fmt(Math.asin(Math.min(1, sin2)) * 180 / Math.PI);
        steps.push("θ₂ = sin⁻¹(" + fmt(sin2) + ") = " + angle2 + "°.");
        steps.push(n2 > n1
          ? "The light enters a denser material, so it bends towards the normal (θ₂ < θ₁)."
          : n2 < n1 ? "The light enters a rarer material, so it bends away from the normal (θ₂ > θ₁)."
          : "Both materials have the same index, so the light is not bent at all.");
        return { angle2: angle2, totalInternalReflection: false, steps: steps };
      }
    },

    /* 10 — Sound intensity level object */
    sound: {
      level: function (intensity) {
        var I = num(intensity, "sound intensity");
        if (I <= 0) throw new Error("Sound intensity must be more than 0 W/m².");
        var db = fmt(10 * Math.log10(I / I0));
        return { db: db, steps: ["Sound level: β = 10 log₁₀(I ÷ I₀), with the reference intensity I₀ = 10⁻¹² W/m² (1 × 10⁻¹² W/m²).",
          "β = 10 × log₁₀(" + I + " ÷ 0.000000000001) = 10 × log₁₀(" + fmt(I / I0) + ") = " + db + " dB."] };
      },
      intensity: function (dbIn) {
        var db = num(dbIn, "sound level in decibels");
        var I = fmt(I0 * Math.pow(10, db / 10));
        return { intensity: I, steps: ["Rearrange β = 10 log₁₀(I ÷ I₀): I = I₀ × 10^(β ÷ 10), with I₀ = 10⁻¹² W/m² (1 × 10⁻¹² W/m²).",
          "I = 0.000000000001 × 10^(" + fmt(db) + " ÷ 10) = 0.000000000001 × " + fmt(Math.pow(10, db / 10)) + " = " + I + " W/m²."] };
      }
    }
  };

  // Lens and mirror logic share the solver but present different field names.
  var lensLogic = makeSolve(function (obj) {
    var r = F.opticsSolve(obj, "lens");
    return { f: r.f, u: r.u, v: r.v, magnification: r.magnification, imageType: r.v > 0 ? "real and inverted" : "virtual and upright", steps: r.steps };
  });
  var mirrorLogic = makeSolve(function (obj) {
    var r = F.opticsSolve(obj, "mirror");
    return { f: r.f, u: r.u, v: r.v, magnification: r.magnification, imageNature: r.v > 0 ? "real and inverted" : "virtual and upright", steps: r.steps };
  });

  /* ---------- render helpers (same pattern as tools-b7-algebra.js) ---------- */
  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(p[1]) + "</strong><span>" + TK.esc(p[0]) + "</span></div>";
    }).join("") + "</div>";
  }
  function errHtml(e) { return '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
  function working(steps) {
    return "<p><strong>Working</strong></p>" + steps.map(function (s) { return "<p>" + TK.esc(s) + "</p>"; }).join("");
  }
  function bind(wrap, update) {
    wrap.querySelectorAll("input,select,textarea").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }
  function val(wrap, cls) { return parseFloat(wrap.querySelector("." + cls).value); }
  function valOrNull(wrap, cls) {
    var s = wrap.querySelector("." + cls).value;
    return String(s).trim() === "" ? null : parseFloat(s);
  }
  function parseList(wrap, cls) {
    return wrap.querySelector("." + cls).value.split(/[,\s]+/).filter(function (s) { return s.trim() !== ""; }).map(function (s) { return parseFloat(s); });
  }
  function fld(label, cls, value, type) {
    return '<label class="fld"><span>' + label + '</span><input type="' + (type || "number") + '" class="' + cls + '" value="' + value + '" step="any"></label>';
  }

  /* ================= 1. Ohm Law Calculator ================= */
  TK.register("ohm-law-calculator", function (root) {
    var wrap = TK.el("<div>" +
      fld("Voltage V (volts) — leave blank to solve for it", "f-V", "") +
      fld("Current I (amps)", "f-I", "2") +
      fld("Resistance R (ohms Ω)", "f-R", "5") +
      '<p class="note">Ohm\'s law: V = I × R. Leave exactly one field blank and it is worked out for you.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.ohm.solve({ V: valOrNull(wrap, "f-V"), I: valOrNull(wrap, "f-I"), R: valOrNull(wrap, "f-R") });
        out.innerHTML = statGrid([["Voltage V", r.V + " V"], ["Current I", r.I + " A"], ["Resistance R", r.R + " Ω"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.ohm);

  /* ================= 2. Electrical Power Calculator ================= */
  TK.register("electrical-power-calculator", function (root) {
    var wrap = TK.el("<div>" +
      fld("Power P (watts) — leave blank to solve for it", "f-P", "") +
      fld("Voltage V (volts)", "f-V", "12") +
      fld("Current I (amps)", "f-I", "2") +
      '<p class="note">P = V × I. The same power can also be written as P = I²R or P = V²/R once R = V ÷ I is known — both forms are shown in the working.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.electricalPower.solve({ P: valOrNull(wrap, "f-P"), V: valOrNull(wrap, "f-V"), I: valOrNull(wrap, "f-I") });
        out.innerHTML = statGrid([["Power P", r.P + " W"], ["Voltage V", r.V + " V"], ["Current I", r.I + " A"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.electricalPower);

  /* ================= 3. Series Resistance Calculator ================= */
  TK.register("series-resistance-calculator", function (root) {
    var wrap = TK.el("<div>" +
      fld("Resistor values in Ω (separated by commas or spaces)", "f-list", "2, 3, 5", "text") +
      '<p class="note">In series the current has only one path, so the resistances simply add up.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.series(parseList(wrap, "f-list"));
        out.innerHTML = statGrid([["Total resistance", r.total + " Ω"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.series);

  /* ================= 4. Parallel Resistance Calculator ================= */
  TK.register("parallel-resistance-calculator", function (root) {
    var wrap = TK.el("<div>" +
      fld("Resistor values in Ω (separated by commas or spaces)", "f-list", "6, 3", "text") +
      '<p class="note">In parallel the current splits between the branches: 1/R = 1/R₁ + 1/R₂ + … The total is always less than the smallest resistor.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.parallel(parseList(wrap, "f-list"));
        out.innerHTML = statGrid([["Total resistance", r.total + " Ω"], ["Sum of reciprocals 1/R", r.reciprocalSum]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.parallel);

  /* ================= 5. Wave Speed Calculator ================= */
  TK.register("wave-speed-calculator", function (root) {
    var wrap = TK.el("<div>" +
      fld("Wave speed v (m/s) — leave blank to solve for it", "f-v", "") +
      fld("Frequency f (hertz Hz)", "f-f", "10") +
      fld("Wavelength λ (metres)", "f-lambda", "2") +
      '<p class="note">v = f × λ works for every kind of wave — sound, water and light. Leave exactly one field blank.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.wave.solve({ v: valOrNull(wrap, "f-v"), f: valOrNull(wrap, "f-f"), lambda: valOrNull(wrap, "f-lambda") });
        out.innerHTML = statGrid([["Wave speed v", r.v + " m/s"], ["Frequency f", r.f + " Hz"], ["Wavelength λ", r.lambda + " m"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.wave);

  /* ================= 6. Frequency and Wavelength Calculator ================= */
  TK.register("frequency-and-wavelength-calculator", function (root) {
    var wrap = TK.el("<div>" +
      fld("Frequency f (hertz Hz) — leave blank to solve for it", "f-f", "") +
      fld("Wavelength λ (metres)", "f-lambda", "2") +
      '<p class="note">Uses c = 3 × 10⁸ m/s (the school value for the speed of light) and applies to electromagnetic waves in vacuum. The period T = 1 ÷ f is included.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.freqWavelength.solve({ f: valOrNull(wrap, "f-f"), lambda: valOrNull(wrap, "f-lambda") });
        out.innerHTML = statGrid([["Frequency f", r.f + " Hz"], ["Wavelength λ", r.lambda + " m"], ["Period T", r.period + " s"], ["c", r.c + " m/s"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.freqWavelength);

  /* ================= 7. Lens Equation Calculator ================= */
  TK.register("lens-equation-calculator", function (root) {
    var wrap = TK.el("<div>" +
      fld("Focal length f (cm)", "f-f", "10") +
      fld("Object distance u (cm)", "f-u", "30") +
      fld("Image distance v (cm) — leave blank to solve for it", "f-v", "") +
      '<p class="note">Sign convention: real-is-positive — distances to real images are positive; a negative v means a virtual image on the same side as the object. Magnification m = −v ÷ u — a negative m means the image is inverted, a positive m means it is upright.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = lensLogic.solve({ f: valOrNull(wrap, "f-f"), u: valOrNull(wrap, "f-u"), v: valOrNull(wrap, "f-v") });
        out.innerHTML = statGrid([["Focal length f", r.f + " cm"], ["Object distance u", r.u + " cm"], ["Image distance v", r.v + " cm"], ["Magnification", r.magnification], ["Image type", r.imageType]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, lensLogic);

  /* ================= 8. Mirror Equation Calculator ================= */
  TK.register("mirror-equation-calculator", function (root) {
    var wrap = TK.el("<div>" +
      fld("Focal length f (cm)", "f-f", "10") +
      fld("Object distance u (cm)", "f-u", "30") +
      fld("Image distance v (cm) — leave blank to solve for it", "f-v", "") +
      '<p class="note">Sign convention: real-is-positive. A concave mirror has a positive focal length; a convex mirror has a negative focal length (its focus is virtual, behind the mirror). Magnification m = −v ÷ u — a negative m means the image is inverted, a positive m means it is upright.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = mirrorLogic.solve({ f: valOrNull(wrap, "f-f"), u: valOrNull(wrap, "f-u"), v: valOrNull(wrap, "f-v") });
        out.innerHTML = statGrid([["Focal length f", r.f + " cm"], ["Object distance u", r.u + " cm"], ["Image distance v", r.v + " cm"], ["Magnification", r.magnification], ["Image nature", r.imageNature]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, mirrorLogic);

  /* ================= 9. Refractive Index Calculator ================= */
  TK.register("refractive-index-calculator", function (root) {
    var wrap = TK.el("<div>" +
      '<label class="fld"><span>What do you want to find?</span><select class="f-mode">' +
      '<option value="speed" selected>Refractive index from the speed of light in a material</option>' +
      '<option value="index">Speed of light from the refractive index</option>' +
      '<option value="snell">Snell\'s law — angle of refraction</option></select></label>' +
      '<div class="grp-speed">' + fld("Speed of light in the material (m/s)", "f-speed", "200000000") + "</div>" +
      '<div class="grp-index" hidden>' + fld("Refractive index n (1 or more)", "f-n", "1.5") + "</div>" +
      '<div class="grp-snell" hidden>' +
      fld("n₁ — refractive index of the first material", "f-n1", "1") +
      fld("n₂ — refractive index of the second material", "f-n2", "1.5") +
      fld("Angle of incidence θ₁ (degrees)", "f-a1", "60") + "</div>" +
      '<p class="note">Uses c = 3 × 10⁸ m/s (300000000 m/s). If light passes from a denser to a rarer material at a steep enough angle, it reflects back inside instead of refracting out — total internal reflection.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      var mode = wrap.querySelector(".f-mode").value;
      wrap.querySelector(".grp-speed").hidden = mode !== "speed";
      wrap.querySelector(".grp-index").hidden = mode !== "index";
      wrap.querySelector(".grp-snell").hidden = mode !== "snell";
      try {
        if (mode === "speed") {
          var r1 = F.refractive.indexFromSpeed(val(wrap, "f-speed"));
          out.innerHTML = statGrid([["Refractive index n", r1.n]]) + working(r1.steps);
        } else if (mode === "index") {
          var r2 = F.refractive.speedFromIndex(val(wrap, "f-n"));
          out.innerHTML = statGrid([["Speed in the material", r2.speed + " m/s"]]) + working(r2.steps);
        } else {
          var r3 = F.refractive.snell(val(wrap, "f-n1"), val(wrap, "f-n2"), val(wrap, "f-a1"));
          out.innerHTML = statGrid([["Angle of refraction θ₂", r3.angle2 === null ? "—" : r3.angle2 + "°"], ["Total internal reflection", r3.totalInternalReflection ? "Yes" : "No"]]) + working(r3.steps);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.refractive);

  /* ================= 10. Sound Intensity Level Calculator ================= */
  TK.register("sound-intensity-level-calculator", function (root) {
    var wrap = TK.el("<div>" +
      '<label class="fld"><span>Direction</span><select class="f-mode">' +
      '<option value="level" selected>Intensity → decibels</option>' +
      '<option value="intensity">Decibels → intensity</option></select></label>' +
      '<div class="grp-level">' + fld("Sound intensity I (W/m²)", "f-I", "0.000001") + "</div>" +
      '<div class="grp-intensity" hidden>' + fld("Sound level β (decibels dB)", "f-db", "60") + "</div>" +
      '<p class="note">β = 10 log₁₀(I ÷ I₀) with the reference intensity I₀ = 10⁻¹² W/m² (the quietest sound a human ear can typically detect).</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      var mode = wrap.querySelector(".f-mode").value;
      wrap.querySelector(".grp-level").hidden = mode !== "level";
      wrap.querySelector(".grp-intensity").hidden = mode !== "intensity";
      try {
        if (mode === "level") {
          var r1 = F.sound.level(val(wrap, "f-I"));
          out.innerHTML = statGrid([["Sound level", r1.db + " dB"]]) + working(r1.steps);
        } else {
          var r2 = F.sound.intensity(val(wrap, "f-db"));
          out.innerHTML = statGrid([["Sound intensity", r2.intensity + " W/m²"]]) + working(r2.steps);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.sound);
})();
