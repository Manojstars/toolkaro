// ToolKaro Batch 8 — Chemistry: moles, solutions & gases (Science Lab).
// All logic is pure and deterministic, exposed as the third argument to
// TK.register so tests can call it without driving the UI. Original code.
(function () {
  "use strict";

  /* ---------- helpers ---------- */
  function fmt(n) {
    if (typeof n !== "number" || !isFinite(n)) throw new Error("That calculation does not give a finite number.");
    var r = parseFloat(n.toFixed(6));
    return r === 0 ? 0 : r;
  }
  function num(v, label) {
    var n = Number(v);
    if (!isFinite(n)) throw new Error("Enter a number for " + label + ".");
    return n;
  }
  function sci(n) {
    if (n === 0) return "0";
    var exp = Math.floor(Math.log10(Math.abs(n)));
    if (exp >= -3 && exp <= 6) return String(fmt(n));
    var mant = n / Math.pow(10, exp);
    return fmt(mant) + " × 10^" + exp;
  }
  function pos(v, label) {
    var n = num(v, label);
    if (n <= 0) throw new Error(label + " must be more than 0.");
    return n;
  }

  /* ---------- shared atomic masses (IUPAC abridged, spec header) ---------- */
  var MASS = {
    H: 1.008, He: 4.003, Li: 6.94, Be: 9.012, B: 10.81, C: 12.011, N: 14.007,
    O: 15.999, F: 18.998, Ne: 20.180, Na: 22.990, Mg: 24.305, Al: 26.982,
    Si: 28.085, P: 30.974, S: 32.06, Cl: 35.45, Ar: 39.948, K: 39.098,
    Ca: 40.078, Cr: 51.996, Mn: 54.938, Fe: 55.845, Co: 58.933, Ni: 58.693,
    Cu: 63.546, Zn: 65.38, Br: 79.904, Ag: 107.87, I: 126.90, Ba: 137.33,
    Au: 196.967, Hg: 200.59, Pb: 207.2
  };
  var Z = {
    H: 1, He: 2, Li: 3, Be: 4, B: 5, C: 6, N: 7, O: 8, F: 9, Ne: 10,
    Na: 11, Mg: 12, Al: 13, Si: 14, P: 15, S: 16, Cl: 17, Ar: 18, K: 19,
    Ca: 20, Cr: 24, Mn: 25, Fe: 26, Co: 27, Ni: 28, Cu: 29, Zn: 30,
    Br: 35, Ag: 47, I: 53, Ba: 56, Au: 79, Hg: 80, Pb: 82
  };
  var NA = 6.022e23;
  var R_GAS = 0.0821;

  /* ---------- shared formula parser ----------
     Handles element symbols, counts, parentheses groups with multipliers
     and nesting, e.g. Ca(OH)2, Fe2(SO4)3. Returns {counts, order}. */
  function parseFormula(formula, extraAllowed) {
    if (typeof formula !== "string") throw new Error("Enter a chemical formula, like H2O or Ca(OH)2.");
    var s = formula.trim();
    if (!s) throw new Error("Enter a chemical formula, like H2O or Ca(OH)2.");
    var allowed = {};
    Object.keys(MASS).forEach(function (k) { allowed[k] = true; });
    if (extraAllowed) extraAllowed.forEach(function (k) { allowed[k] = true; });
    var posIdx = 0;
    function parseCount() {
      var start = posIdx;
      while (posIdx < s.length && s[posIdx] >= "0" && s[posIdx] <= "9") posIdx++;
      if (posIdx === start) return 1;
      var n = parseInt(s.slice(start, posIdx), 10);
      if (n <= 0) throw new Error("Counts in a formula must be whole numbers of 1 or more.");
      return n;
    }
    function merge(dst, src, mult) {
      src.order.forEach(function (el) {
        if (!(el in dst.counts)) { dst.counts[el] = 0; dst.order.push(el); }
        dst.counts[el] += src.counts[el] * mult;
      });
    }
    function parseSeq(inParens) {
      var out = { counts: {}, order: [] };
      while (posIdx < s.length) {
        var ch = s[posIdx];
        if (ch === "(") {
          posIdx++;
          var sub = parseSeq(true);
          if (posIdx >= s.length || s[posIdx] !== ")") throw new Error("The brackets in that formula do not match — check the parentheses.");
          posIdx++;
          merge(out, sub, parseCount());
        } else if (ch === ")") {
          if (!inParens) throw new Error("The brackets in that formula do not match — check the parentheses.");
          return out;
        } else if (ch >= "A" && ch <= "Z") {
          var sym = ch; posIdx++;
          if (posIdx < s.length && s[posIdx] >= "a" && s[posIdx] <= "z") { sym += s[posIdx]; posIdx++; }
          if (!allowed[sym]) throw new Error("'" + sym + "' is not an element in this tool's atomic-mass table — check the formula.");
          var single = { counts: {}, order: [sym] };
          single.counts[sym] = 1;
          merge(out, single, parseCount());
        } else {
          throw new Error("'" + ch + "' is not allowed in a chemical formula — use element symbols, numbers and brackets only.");
        }
      }
      if (inParens) throw new Error("The brackets in that formula do not match — check the parentheses.");
      return out;
    }
    var result = parseSeq(false);
    if (!result.order.length) throw new Error("Enter a chemical formula, like H2O or Ca(OH)2.");
    return result;
  }
  function molarMassOf(parsed) {
    var total = 0;
    parsed.order.forEach(function (el) { total += parsed.counts[el] * MASS[el]; });
    return total;
  }

  /* ---------- charge suffix splitter (audit D5/D6) ----------
     Accepts a trailing ion charge written as +, -, 2+, 3-, ^2-, ^3+ etc.
     (e.g. "NH4+", "SO4^2-", "Fe3+") and returns the neutral formula plus
     the signed charge, so the atom counter and oxidation tool can handle
     ions instead of rejecting the charge characters. */
  function splitCharge(formula) {
    if (typeof formula !== "string") throw new Error("Enter a chemical formula, like H2O or Ca(OH)2.");
    var s = formula.trim().replace(/−/g, "-");
    function valid(charge) {
      if (Math.abs(charge) < 1 || Math.abs(charge) > 8) throw new Error("That charge looks wrong — ion charges here run from 1 to 8, written like +, 2- or ^3+.");
      return charge;
    }
    // Unambiguous form: digits after a caret are the charge (SO4^2-, Fe^3+).
    var mc = s.match(/^(.+)\^(\d*)([+-])$/);
    if (mc) return { formula: mc[1], charge: valid((mc[3] === "+" ? 1 : -1) * (mc[2] ? parseInt(mc[2], 10) : 1)), hasCharge: true };
    var ms = s.match(/^(.+)([+-])$/);
    if (!ms) return { formula: s, charge: 0, hasCharge: false };
    var sign = ms[2] === "+" ? 1 : -1, rest = ms[1];
    var md = rest.match(/^(.*?)(\d+)$/);
    // Plain forms are ambiguous: in NH4+ the 4 is a subscript (charge +1),
    // in Fe3+ the 3 is the charge. Rule: digits are the charge when what
    // precedes them is a single element symbol (Fe3+, Cu2+, Al3+);
    // otherwise the digits stay in the formula and the charge is ±1 —
    // unless that formula cannot parse at all (CO32-), in which case the
    // digits are tried as the charge after all.
    function parses(f) { try { parseFormula(f); return true; } catch (e) { return false; } }
    if (md && (md[1] in MASS) && parses(md[1])) {
      return { formula: md[1], charge: valid(sign * parseInt(md[2], 10)), hasCharge: true };
    }
    if (parses(rest) || !md) return { formula: rest, charge: sign, hasCharge: true };
    return { formula: md[1], charge: valid(sign * parseInt(md[2], 10)), hasCharge: true };
  }
  function chargeText(charge) {
    if (charge === 0) return "0 (neutral)";
    return (charge > 0 ? "+" : "−") + (Math.abs(charge) === 1 ? "" : Math.abs(charge));
  }

  var C = {
    /* 1 — Mole Calculator (object) */
    mole: {
      fromMass: function (mass, molarMass) {
        mass = pos(mass, "Mass"); molarMass = pos(molarMass, "Molar mass");
        var moles = fmt(mass / molarMass);
        return { moles: moles, steps: [
          "Moles = mass ÷ molar mass.",
          "Moles = " + fmt(mass) + " g ÷ " + fmt(molarMass) + " g/mol = " + moles + " mol."
        ] };
      },
      fromParticles: function (particles) {
        particles = pos(particles, "Number of particles");
        var moles = fmt(particles / NA);
        return { moles: moles, steps: [
          "Moles = number of particles ÷ Avogadro's constant (Nₐ = 6.022 × 10^23 per mol).",
          "Moles = " + sci(particles) + " ÷ " + sci(NA) + " = " + moles + " mol."
        ] };
      },
      fromGasVolume: function (litres) {
        litres = pos(litres, "Gas volume");
        var moles = fmt(litres / 22.4);
        return { moles: moles, steps: [
          "At STP (0 °C, 1 atm) one mole of any gas fills 22.4 L (school convention).",
          "Moles = volume ÷ 22.4 L/mol = " + fmt(litres) + " L ÷ 22.4 L/mol = " + moles + " mol."
        ] };
      }
    },

    /* 2 — Molar Mass Calculator */
    molarMass: function (formula) {
      var parsed = parseFormula(formula);
      var breakdown = [], total = 0, parts = [];
      parsed.order.forEach(function (el) {
        var count = parsed.counts[el];
        var contribution = count * MASS[el];
        total += contribution;
        breakdown.push({ element: el, count: count, atomicMass: MASS[el], contribution: fmt(contribution) });
        parts.push(count + " × " + MASS[el] + " (" + el + ")");
      });
      var mm = fmt(total);
      var steps = ["Break the formula into elements and counts: " +
        parsed.order.map(function (el) { return el + " × " + parsed.counts[el]; }).join(", ") + "."];
      breakdown.forEach(function (b) {
        steps.push(b.element + ": " + b.count + " atom(s) × " + b.atomicMass + " g/mol = " + b.contribution + " g/mol.");
      });
      steps.push("Molar mass = " + parts.join(" + ") + " = " + mm + " g/mol.");
      return { molarMass: mm, breakdown: breakdown, steps: steps };
    },

    /* 3 — Concentration and Molarity Calculator (object) */
    concentration: {
      solve: function (molarity, moles, volumeL) {
        var vals = { molarity: molarity, moles: moles, volumeL: volumeL };
        var missing = Object.keys(vals).filter(function (k) { return vals[k] === null || vals[k] === undefined; });
        if (missing.length !== 1) throw new Error("Leave exactly one of molarity, moles and volume blank so it can be solved.");
        Object.keys(vals).forEach(function (k) {
          if (vals[k] !== null && vals[k] !== undefined) {
            vals[k] = num(vals[k], k);
            if (k === "volumeL" && vals[k] <= 0) throw new Error("Volume must be more than 0.");
            if (k !== "volumeL" && vals[k] < 0) throw new Error("Molarity and moles cannot be negative.");
          }
        });
        var steps = ["Molarity M = moles ÷ volume in litres."];
        if (missing[0] === "molarity") {
          vals.molarity = fmt(vals.moles / vals.volumeL);
          steps.push("M = " + fmt(vals.moles) + " mol ÷ " + fmt(vals.volumeL) + " L = " + vals.molarity + " mol/L.");
        } else if (missing[0] === "moles") {
          vals.moles = fmt(vals.molarity * vals.volumeL);
          steps.push("Moles = M × volume = " + fmt(vals.molarity) + " mol/L × " + fmt(vals.volumeL) + " L = " + vals.moles + " mol.");
        } else {
          if (vals.molarity <= 0) throw new Error("Molarity must be more than 0 to solve for volume.");
          vals.volumeL = fmt(vals.moles / vals.molarity);
          steps.push("Volume = moles ÷ M = " + fmt(vals.moles) + " mol ÷ " + fmt(vals.molarity) + " mol/L = " + vals.volumeL + " L.");
        }
        return { molarity: fmt(vals.molarity), moles: fmt(vals.moles), volumeL: fmt(vals.volumeL), steps: steps };
      },
      fromMass: function (mass, molarMass, volumeL) {
        mass = num(mass, "mass"); molarMass = pos(molarMass, "molar mass"); volumeL = pos(volumeL, "volume");
        if (mass < 0) throw new Error("Mass cannot be negative.");
        var moles = fmt(mass / molarMass);
        var molarity = fmt(moles / volumeL);
        return { moles: moles, molarity: molarity, steps: [
          "First turn the mass into moles: moles = mass ÷ molar mass = " + fmt(mass) + " g ÷ " + fmt(molarMass) + " g/mol = " + moles + " mol.",
          "Then molarity M = moles ÷ volume = " + moles + " mol ÷ " + fmt(volumeL) + " L = " + molarity + " mol/L."
        ] };
      }
    },

    /* 4 — Dilution Calculator */
    dilution: function (M1, V1, M2, V2) {
      var vals = { M1: M1, V1: V1, M2: M2, V2: V2 };
      var missing = Object.keys(vals).filter(function (k) { return vals[k] === null || vals[k] === undefined; });
      if (missing.length !== 1) throw new Error("Leave exactly one of M1, V1, M2 and V2 blank so it can be solved.");
      Object.keys(vals).forEach(function (k) {
        if (vals[k] !== null && vals[k] !== undefined) vals[k] = pos(vals[k], k);
      });
      var m = missing[0], steps = ["Dilution keeps the moles of solute the same: M₁V₁ = M₂V₂."];
      if (m === "M1") { vals.M1 = fmt(vals.M2 * vals.V2 / vals.V1); steps.push("M₁ = M₂V₂ ÷ V₁ = " + fmt(vals.M2) + " × " + fmt(vals.V2) + " ÷ " + fmt(vals.V1) + " = " + vals.M1 + " mol/L."); }
      if (m === "V1") { vals.V1 = fmt(vals.M2 * vals.V2 / vals.M1); steps.push("V₁ = M₂V₂ ÷ M₁ = " + fmt(vals.M2) + " × " + fmt(vals.V2) + " ÷ " + fmt(vals.M1) + " = " + vals.V1 + "."); }
      if (m === "M2") { vals.M2 = fmt(vals.M1 * vals.V1 / vals.V2); steps.push("M₂ = M₁V₁ ÷ V₂ = " + fmt(vals.M1) + " × " + fmt(vals.V1) + " ÷ " + fmt(vals.V2) + " = " + vals.M2 + " mol/L."); }
      if (m === "V2") { vals.V2 = fmt(vals.M1 * vals.V1 / vals.M2); steps.push("V₂ = M₁V₁ ÷ M₂ = " + fmt(vals.M1) + " × " + fmt(vals.V1) + " ÷ " + fmt(vals.M2) + " = " + vals.V2 + "."); }
      return { M1: fmt(vals.M1), V1: fmt(vals.V1), M2: fmt(vals.M2), V2: fmt(vals.V2), missing: m, steps: steps };
    },

    /* 5 — pH Calculator (object) */
    ph: {
      fromH: function (h) {
        h = pos(h, "Hydrogen-ion concentration");
        var pH = fmt(-Math.log10(h));
        var type = Math.abs(pH - 7) <= 1e-9 ? "neutral" : (pH < 7 ? "acidic" : "alkaline");
        return { pH: pH, type: type, steps: [
          "pH = −log₁₀[H⁺].",
          "pH = −log₁₀(" + sci(h) + ") = " + pH + ".",
          "pH " + (type === "neutral" ? "= 7, so the solution is neutral." : (type === "acidic" ? "< 7, so the solution is acidic." : "> 7, so the solution is alkaline."))
        ] };
      },
      fromOH: function (oh) {
        oh = pos(oh, "Hydroxide-ion concentration");
        var pOH = fmt(-Math.log10(oh));
        var pH = fmt(14 - pOH);
        var type = Math.abs(pH - 7) <= 1e-9 ? "neutral" : (pH < 7 ? "acidic" : "alkaline");
        return { pOH: pOH, pH: pH, type: type, steps: [
          "pOH = −log₁₀[OH⁻] = −log₁₀(" + sci(oh) + ") = " + pOH + ".",
          "At 25 °C, pH + pOH = 14, so pH = 14 − " + pOH + " = " + pH + ".",
          "pH " + (type === "neutral" ? "= 7, so the solution is neutral." : (type === "acidic" ? "< 7, so the solution is acidic." : "> 7, so the solution is alkaline."))
        ] };
      },
      hFromPH: function (pH) {
        pH = num(pH, "pH");
        var h = Math.pow(10, -pH); // raw, unrounded on purpose — fmt would destroy tiny values
        return { h: h, steps: [
          "[H⁺] = 10^(−pH).",
          "[H⁺] = 10^(−" + fmt(pH) + ") = " + sci(h) + " mol/L."
        ] };
      }
    },

    /* 6 — Ideal Gas Law Calculator: solve({P,V,n,T}), one null */
    idealGas: function (input) {
      if (!input || typeof input !== "object") throw new Error("Give pressure, volume, moles and temperature, with one left blank.");
      var vals = { P: input.P, V: input.V, n: input.n, T: input.T };
      var missing = Object.keys(vals).filter(function (k) { return vals[k] === null || vals[k] === undefined; });
      if (missing.length !== 1) throw new Error("Leave exactly one of P, V, n and T blank so it can be solved.");
      Object.keys(vals).forEach(function (k) {
        if (vals[k] !== null && vals[k] !== undefined) vals[k] = pos(vals[k], k === "T" ? "Temperature (in kelvin)" : k);
      });
      var steps = ["Ideal gas law: PV = nRT, with R = 0.0821 L·atm/(mol·K). Temperature must be in kelvin — add 273.15 to a °C temperature first."];
      var m = missing[0];
      if (m === "P") { vals.P = fmt(vals.n * R_GAS * vals.T / vals.V); steps.push("P = nRT ÷ V = " + fmt(vals.n) + " × 0.0821 × " + fmt(vals.T) + " ÷ " + fmt(vals.V) + " = " + vals.P + " atm."); }
      if (m === "V") { vals.V = fmt(vals.n * R_GAS * vals.T / vals.P); steps.push("V = nRT ÷ P = " + fmt(vals.n) + " × 0.0821 × " + fmt(vals.T) + " ÷ " + fmt(vals.P) + " = " + vals.V + " L."); }
      if (m === "n") { vals.n = fmt(vals.P * vals.V / (R_GAS * vals.T)); steps.push("n = PV ÷ RT = " + fmt(vals.P) + " × " + fmt(vals.V) + " ÷ (0.0821 × " + fmt(vals.T) + ") = " + vals.n + " mol."); }
      if (m === "T") { vals.T = fmt(vals.P * vals.V / (vals.n * R_GAS)); steps.push("T = PV ÷ nR = " + fmt(vals.P) + " × " + fmt(vals.V) + " ÷ (" + fmt(vals.n) + " × 0.0821) = " + vals.T + " K."); }
      return { P: fmt(vals.P), V: fmt(vals.V), n: fmt(vals.n), T: fmt(vals.T), steps: steps };
    },

    /* 7 — Percentage Composition Calculator */
    percentComposition: function (formula) {
      var parsed = parseFormula(formula);
      var total = molarMassOf(parsed);
      var elements = [], steps = ["Molar mass of " + formula.trim() + " = " + fmt(total) + " g/mol."];
      parsed.order.forEach(function (el) {
        var mass = parsed.counts[el] * MASS[el];
        var percent = fmt(mass / total * 100);
        elements.push({ element: el, count: parsed.counts[el], mass: fmt(mass), percent: percent });
        steps.push(el + ": mass = " + parsed.counts[el] + " × " + MASS[el] + " = " + fmt(mass) + " g; percentage = " + fmt(mass) + " ÷ " + fmt(total) + " × 100 = " + percent + "%.");
      });
      return { molarMass: fmt(total), elements: elements, steps: steps };
    },

    /* 8 — Empirical Formula Calculator */
    empirical: function (percentages) {
      if (!percentages || typeof percentages !== "object" || Array.isArray(percentages)) throw new Error("Give the percentages as an object like {C: 40, H: 6.67, O: 53.33}.");
      var els = Object.keys(percentages);
      if (!els.length) throw new Error("Give at least one element percentage.");
      var sum = 0, moles = {};
      els.forEach(function (el) {
        if (!(el in MASS)) throw new Error("'" + el + "' is not an element in this tool's atomic-mass table.");
        var p = num(percentages[el], "percentage of " + el);
        if (p <= 0 || p > 100) throw new Error("Each percentage must be more than 0 and no more than 100.");
        sum += p;
        moles[el] = fmt(p / MASS[el]);
      });
      if (sum < 99 || sum > 101) throw new Error("The percentages add up to " + fmt(sum) + " — they should add up to about 100.");
      var steps = ["Take 100 g of the compound, so each percentage is a mass in grams."];
      els.forEach(function (el) { steps.push(el + ": moles = " + fmt(percentages[el]) + " g ÷ " + MASS[el] + " g/mol = " + moles[el] + " mol."); });
      var smallest = Math.min.apply(null, els.map(function (el) { return moles[el]; }));
      var raw = {};
      els.forEach(function (el) { raw[el] = moles[el] / smallest; });
      steps.push("Divide every amount by the smallest (" + fmt(smallest) + " mol): " + els.map(function (el) { return el + " " + fmt(raw[el]); }).join(", ") + ".");
      var mult = 0, ratios = {};
      for (var m = 1; m <= 6; m++) {
        var ok = els.every(function (el) { return Math.abs(raw[el] * m - Math.round(raw[el] * m)) <= 0.12; });
        if (ok) { mult = m; break; }
      }
      if (!mult) throw new Error("These percentages do not give a simple ratio — check the numbers.");
      els.forEach(function (el) { ratios[el] = Math.round(raw[el] * mult); });
      if (mult > 1) steps.push("Multiply every ratio by " + mult + " to reach whole numbers.");
      var formula = els.map(function (el) { return el + (ratios[el] === 1 ? "" : ratios[el]); }).join("");
      steps.push("Simplest whole-number ratio: " + els.map(function (el) { return el + " " + ratios[el]; }).join(", ") + " — empirical formula " + formula + ".");
      return { formula: formula, moles: moles, ratios: ratios, steps: steps };
    },

    /* 9 — Atom and Electron Counter (neutral species and ions) */
    count: function (formula) {
      var split = splitCharge(formula);
      var parsed = parseFormula(split.formula);
      var totalAtoms = 0, totalProtons = 0, steps = [];
      parsed.order.forEach(function (el) {
        totalAtoms += parsed.counts[el];
        totalProtons += parsed.counts[el] * Z[el];
        steps.push(el + ": " + parsed.counts[el] + " atom(s), atomic number " + Z[el] + ", so " + parsed.counts[el] + " × " + Z[el] + " = " + (parsed.counts[el] * Z[el]) + " protons.");
      });
      steps.push("Total atoms = " + totalAtoms + ". Total protons = " + totalProtons + ".");
      var electrons = totalProtons - split.charge;
      if (split.charge === 0) {
        steps.push("The species is neutral, so total electrons = total protons = " + totalProtons + ".");
      } else if (split.charge < 0) {
        steps.push("The species carries a " + chargeText(split.charge) + " charge, which means " + Math.abs(split.charge) + " extra electron(s): electrons = protons − (charge) = " + totalProtons + " − (" + split.charge + ") = " + electrons + ".");
      } else {
        steps.push("The species carries a " + chargeText(split.charge) + " charge, which means " + split.charge + " electron(s) have been removed: electrons = protons − charge = " + totalProtons + " − " + split.charge + " = " + electrons + ".");
      }
      return { counts: parsed.counts, totalAtoms: totalAtoms, totalProtons: totalProtons, totalElectrons: electrons, charge: split.charge, steps: steps };
    },

    /* 10 — Oxidation Number Calculator */
    oxidation: function (formula, element, charge) {
      var ASSUMED = { H: 1, O: -2, F: -1, Li: 1, Na: 1, K: 1, Rb: 1, Cs: 1, Be: 2, Mg: 2, Ca: 2, Sr: 2, Ba: 2, Al: 3, Zn: 2, Ag: 1, Cl: -1, Br: -1, I: -1 };
      var GROUP12 = ["Li", "Na", "K", "Rb", "Cs", "Be", "Mg", "Ca", "Sr", "Ba"];
      var HALOGENS = ["F", "Cl", "Br", "I"];
      // Audit D5: a charge written on the formula itself (NH4+, SO4^2-)
      // is honoured; the separate charge field is the fallback.
      var split = splitCharge(formula);
      var parsed = parseFormula(split.formula, Object.keys(ASSUMED));
      var target = String(element == null ? "" : element).trim();
      if (target.length) target = target.charAt(0).toUpperCase() + target.slice(1).toLowerCase();
      if (!(target in parsed.counts)) throw new Error("'" + target + "' does not appear in that formula — check the element symbol.");
      var chgParam = (charge === null || charge === undefined || charge === "") ? 0 : num(charge, "charge");
      if (split.hasCharge && chgParam !== 0 && chgParam !== split.charge) {
        throw new Error("The formula says the charge is " + chargeText(split.charge) + " but the charge box says " + chargeText(chgParam) + " — make them agree (or set the box to 0 and let the formula speak).");
      }
      var chg = split.hasCharge ? split.charge : chgParam;
      var others = parsed.order.filter(function (el) { return el !== target; });
      var steps = ["Rule: the oxidation numbers in a species add up to its overall charge (" + fmt(chg) + " here)."];
      // Exceptions first.
      if (target === "H" && others.length && others.every(function (el) { return GROUP12.indexOf(el) !== -1; })) {
        steps.push("Exception (metal hydride): hydrogen joined only to a group 1 or 2 metal takes oxidation number −1, not +1.");
        steps.push("So the oxidation number of H in " + formula.trim() + " is −1.");
        return { oxidationNumber: -1, steps: steps };
      }
      if (target === "O" && ("F" in parsed.counts)) {
        steps.push("Exception: with fluorine present, oxygen takes oxidation number +2 (fluorine is more electronegative).");
        steps.push("So the oxidation number of O in " + formula.trim() + " is +2.");
        return { oxidationNumber: 2, steps: steps };
      }
      if (target === "O" && parsed.order.length === 2 && ("H" in parsed.counts) && parsed.counts.H === parsed.counts.O) {
        steps.push("Exception (peroxide): this formula is a peroxide pattern like H2O2 — equal numbers of H and O atoms — so oxygen takes oxidation number −1, not −2.");
        steps.push("So the oxidation number of O in " + formula.trim() + " is −1.");
        return { oxidationNumber: -1, steps: steps };
      }
      var hasHalogen = others.some(function (el) { return HALOGENS.indexOf(el) !== -1; });
      var hasOxygen = others.indexOf("O") !== -1;
      if (hasHalogen && hasOxygen) throw new Error("This needs more rules than this school-level tool uses — a halogen together with oxygen (as in chlorates) has no single fixed oxidation number here.");
      var sumOthers = 0;
      for (var i = 0; i < others.length; i++) {
        var el = others[i];
        if (!(el in ASSUMED)) throw new Error("This needs more rules than this school-level tool uses — there is no fixed school value for " + el + " in this compound.");
        sumOthers += parsed.counts[el] * ASSUMED[el];
        steps.push(el + ": fixed school value " + (ASSUMED[el] > 0 ? "+" : "") + ASSUMED[el] + ", × " + parsed.counts[el] + " atom(s) = " + fmt(parsed.counts[el] * ASSUMED[el]) + ".");
      }
      var x = fmt((chg - sumOthers) / parsed.counts[target]);
      steps.push("Let the oxidation number of " + target + " be x: " + parsed.counts[target] + "x + (" + fmt(sumOthers) + ") = " + fmt(chg) + ", so x = " + x + ".");
      if (x !== Math.round(x)) steps.push("That is not a whole number — it is an average oxidation number over the " + target + " atoms (as with Fe in Fe3O4).");
      return { oxidationNumber: x, steps: steps };
    }
  };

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
    var v = wrap.querySelector("." + cls).value;
    return v === "" || v === null ? null : parseFloat(v);
  }
  function txt(wrap, cls) { return wrap.querySelector("." + cls).value; }

  /* ================= 1. Mole Calculator ================= */
  TK.register("mole-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Method</span><select class="f-mode"><option value="mass" selected>From mass and molar mass</option><option value="particles">From number of particles</option><option value="gas">From gas volume at STP</option></select></label>' +
      '<label class="fld"><span>Mass (g)</span><input type="number" class="f-mass" value="36" step="any"></label>' +
      '<label class="fld"><span>Molar mass (g/mol)</span><input type="number" class="f-mm" value="18" step="any"></label>' +
      '<label class="fld"><span>Number of particles</span><input type="number" class="f-particles" value="1204400000000000000000000" step="any"></label>' +
      '<label class="fld"><span>Gas volume at STP (litres)</span><input type="number" class="f-gas" value="44.8" step="any"></label>' +
      '<p class="note">Constants: Avogadro\'s constant Nₐ = 6.022 × 10²³ /mol; molar gas volume at STP (0 °C, 1 atm) = 22.4 L/mol (school convention).</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var mode = txt(wrap, "f-mode"), r;
        if (mode === "particles") r = C.mole.fromParticles(val(wrap, "f-particles"));
        else if (mode === "gas") r = C.mole.fromGasVolume(val(wrap, "f-gas"));
        else r = C.mole.fromMass(val(wrap, "f-mass"), val(wrap, "f-mm"));
        out.innerHTML = statGrid([["Moles", r.moles + " mol"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, C.mole);

  /* ================= 2. Molar Mass Calculator ================= */
  TK.register("molar-mass-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Chemical formula</span><input type="text" class="f-formula" value="H2O"></label>' +
      '<p class="note">Uses standard atomic weights (IUPAC abridged). Brackets and multiples work, e.g. Ca(OH)2 or Fe2(SO4)3.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = C.molarMass(txt(wrap, "f-formula"));
        var pairs = [["Molar mass", r.molarMass + " g/mol"]];
        r.breakdown.forEach(function (b) { pairs.push([b.element + " (" + b.count + " × " + b.atomicMass + ")", b.contribution + " g/mol"]); });
        out.innerHTML = statGrid(pairs) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, C.molarMass);

  /* ================= 3. Concentration and Molarity Calculator ================= */
  TK.register("concentration-and-molarity-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Method</span><select class="f-mode"><option value="solve" selected>Solve M = moles ÷ litres (leave one blank)</option><option value="mass">From mass and molar mass</option></select></label>' +
      '<label class="fld"><span>Molarity M (mol/L) — solve mode</span><input type="number" class="f-molarity" value="" step="any"></label>' +
      '<label class="fld"><span>Moles (mol) — solve mode</span><input type="number" class="f-moles" value="0.5" step="any"></label>' +
      '<label class="fld"><span>Volume (litres)</span><input type="number" class="f-vol" value="0.25" step="any"></label>' +
      '<label class="fld"><span>Mass (g) — mass mode</span><input type="number" class="f-mass" value="9" step="any"></label>' +
      '<label class="fld"><span>Molar mass (g/mol) — mass mode</span><input type="number" class="f-mm" value="18" step="any"></label>' +
      '<p class="note">Volume must be in litres (1 L = 1000 cm³).</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r;
        if (txt(wrap, "f-mode") === "mass") {
          r = C.concentration.fromMass(val(wrap, "f-mass"), val(wrap, "f-mm"), val(wrap, "f-vol"));
          out.innerHTML = statGrid([["Moles", r.moles + " mol"], ["Molarity", r.molarity + " mol/L"]]) + working(r.steps);
        } else {
          r = C.concentration.solve(valOrNull(wrap, "f-molarity"), valOrNull(wrap, "f-moles"), valOrNull(wrap, "f-vol"));
          out.innerHTML = statGrid([["Molarity", r.molarity + " mol/L"], ["Moles", r.moles + " mol"], ["Volume", r.volumeL + " L"]]) + working(r.steps);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, C.concentration);

  /* ================= 4. Dilution Calculator ================= */
  TK.register("dilution-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>M₁ — stock concentration (mol/L)</span><input type="number" class="f-m1" value="2" step="any"></label>' +
      '<label class="fld"><span>V₁ — stock volume</span><input type="number" class="f-v1" value="50" step="any"></label>' +
      '<label class="fld"><span>M₂ — diluted concentration (mol/L)</span><input type="number" class="f-m2" value="0.5" step="any"></label>' +
      '<label class="fld"><span>V₂ — diluted volume (leave blank to solve)</span><input type="number" class="f-v2" value="" step="any"></label>' +
      '<p class="note">M₁V₁ = M₂V₂ — leave exactly one value blank. Keep both volumes in the same unit (mL or L).</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = C.dilution(valOrNull(wrap, "f-m1"), valOrNull(wrap, "f-v1"), valOrNull(wrap, "f-m2"), valOrNull(wrap, "f-v2"));
        out.innerHTML = statGrid([["M₁", r.M1 + " mol/L"], ["V₁", r.V1], ["M₂", r.M2 + " mol/L"], ["V₂", r.V2], ["Solved for", r.missing]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, C.dilution);

  /* ================= 5. pH Calculator ================= */
  TK.register("ph-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Method</span><select class="f-mode"><option value="h" selected>pH from [H⁺]</option><option value="oh">pH from [OH⁻] (via pOH)</option><option value="ph">[H⁺] from pH</option></select></label>' +
      '<label class="fld"><span>[H⁺] concentration (mol/L)</span><input type="number" class="f-h" value="0.001" step="any"></label>' +
      '<label class="fld"><span>[OH⁻] concentration (mol/L)</span><input type="number" class="f-oh" value="0.0001" step="any"></label>' +
      '<label class="fld"><span>pH value</span><input type="number" class="f-ph" value="7" step="any"></label>' +
      '<p class="note">pH + pOH = 14 at 25 °C; a strong acid or base is assumed to be fully dissociated.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var mode = txt(wrap, "f-mode"), r, pairs;
        if (mode === "oh") {
          r = C.ph.fromOH(val(wrap, "f-oh"));
          pairs = [["pOH", r.pOH], ["pH", r.pH], ["Type", r.type]];
        } else if (mode === "ph") {
          r = C.ph.hFromPH(val(wrap, "f-ph"));
          pairs = [["[H⁺]", sci(r.h) + " mol/L"]];
        } else {
          r = C.ph.fromH(val(wrap, "f-h"));
          pairs = [["pH", r.pH], ["Type", r.type]];
        }
        out.innerHTML = statGrid(pairs) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, C.ph);

  /* ================= 6. Ideal Gas Law Calculator ================= */
  TK.register("ideal-gas-law-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Pressure P (atm)</span><input type="number" class="f-p" value="1" step="any"></label>' +
      '<label class="fld"><span>Volume V (litres) — leave blank to solve</span><input type="number" class="f-v" value="" step="any"></label>' +
      '<label class="fld"><span>Moles n (mol)</span><input type="number" class="f-n" value="2" step="any"></label>' +
      '<label class="fld"><span>Temperature T (kelvin)</span><input type="number" class="f-t" value="300" step="any"></label>' +
      '<p class="note">PV = nRT with R = 0.0821 L·atm/(mol·K). Temperature must be in kelvin (add 273.15 to °C). Ideal-gas assumptions: point particles and no intermolecular forces — real gases differ at high pressure or low temperature.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = C.idealGas({ P: valOrNull(wrap, "f-p"), V: valOrNull(wrap, "f-v"), n: valOrNull(wrap, "f-n"), T: valOrNull(wrap, "f-t") });
        out.innerHTML = statGrid([["P", r.P + " atm"], ["V", r.V + " L"], ["n", r.n + " mol"], ["T", r.T + " K"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, C.idealGas);

  /* ================= 7. Percentage Composition Calculator ================= */
  TK.register("percentage-composition-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Chemical formula</span><input type="text" class="f-formula" value="H2O"></label>' +
      '<p class="note">Each element\'s share of the total molar mass, using standard atomic weights (IUPAC abridged).</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = C.percentComposition(txt(wrap, "f-formula"));
        var pairs = [["Molar mass", r.molarMass + " g/mol"]];
        r.elements.forEach(function (e) { pairs.push([e.element + " (" + e.mass + " g)", e.percent + "%"]); });
        out.innerHTML = statGrid(pairs) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, C.percentComposition);

  /* ================= 8. Empirical Formula Calculator ================= */
  TK.register("empirical-formula-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Percentages (element then %, comma-separated)</span><input type="text" class="f-pcts" value="C 40, H 6.67, O 53.33"></label>' +
      '<p class="note">Percentages should add up to about 100. The simplest whole-number ratio is found by dividing by the smallest mole amount (a multiplier up to 6 is tried for near-half ratios).</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var obj = {};
        txt(wrap, "f-pcts").split(",").forEach(function (part) {
          var bits = part.trim().split(/\s+/);
          if (bits.length !== 2) throw new Error("Write each entry as an element and a percentage, like 'C 40'.");
          var sym = bits[0].charAt(0).toUpperCase() + bits[0].slice(1).toLowerCase();
          obj[sym] = parseFloat(bits[1]);
        });
        var r = C.empirical(obj);
        var pairs = [["Empirical formula", r.formula]];
        Object.keys(r.ratios).forEach(function (el) { pairs.push([el + " ratio", r.ratios[el]]); });
        out.innerHTML = statGrid(pairs) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, C.empirical);

  /* ================= 9. Atom and Electron Counter ================= */
  TK.register("atom-and-electron-counter", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Chemical formula</span><input type="text" class="f-formula" value="H2O"></label>' +
      '<p class="note">Neutral species and ions both work — write an ion with its charge at the end, like Fe3+, NH4+ or SO4^2-. For a neutral species total electrons = total protons; an ion gains or loses electrons by its charge.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = C.count(txt(wrap, "f-formula"));
        var countsStr = Object.keys(r.counts).map(function (el) { return el + ": " + r.counts[el]; }).join(", ");
        out.innerHTML = statGrid([["Atoms by element", countsStr], ["Total atoms", r.totalAtoms], ["Total protons", r.totalProtons], ["Total electrons", r.totalElectrons]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, C.count);

  /* ================= 10. Oxidation Number Calculator ================= */
  TK.register("oxidation-number-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Chemical formula</span><input type="text" class="f-formula" value="H2SO4"></label>' +
      '<label class="fld"><span>Element to find</span><input type="text" class="f-element" value="S"></label>' +
      '<label class="fld"><span>Overall charge (0 for a neutral compound — or just write the charge on the formula, like SO4^2-)</span><input type="number" class="f-charge" value="0" step="any"></label>' +
      '<p class="note">School rules: H +1, O −2, F −1, group 1 metals +1, group 2 metals +2, Al +3, Zn +2, Ag +1, Cl/Br/I −1 — with the metal-hydride, fluorine and peroxide exceptions applied. Peroxides/superoxides and other exceptions beyond the ones listed are out of scope.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = C.oxidation(txt(wrap, "f-formula"), txt(wrap, "f-element"), val(wrap, "f-charge"));
        out.innerHTML = statGrid([["Oxidation number", r.oxidationNumber]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, C.oxidation);
})();
