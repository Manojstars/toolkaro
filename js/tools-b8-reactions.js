// ToolKaro Batch 8 — Science Lab, Cluster D: chemistry, periodic table & reactions.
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

  /* ---------- element dataset (118 elements, Z is the row number) ----------
     Symbol|Name|Mass|Group (— for f-block)|Period|Category
     A mass followed by * is the mass number of the most common isotope. */
  var RAW = [
    "H|Hydrogen|1.008|1|1|nonmetal",
    "He|Helium|4.003|18|1|noble gas",
    "Li|Lithium|6.94|1|2|alkali metal",
    "Be|Beryllium|9.012|2|2|alkaline earth metal",
    "B|Boron|10.81|13|2|metalloid",
    "C|Carbon|12.011|14|2|nonmetal",
    "N|Nitrogen|14.007|15|2|nonmetal",
    "O|Oxygen|15.999|16|2|nonmetal",
    "F|Fluorine|18.998|17|2|halogen",
    "Ne|Neon|20.180|18|2|noble gas",
    "Na|Sodium|22.990|1|3|alkali metal",
    "Mg|Magnesium|24.305|2|3|alkaline earth metal",
    "Al|Aluminium|26.982|13|3|post-transition metal",
    "Si|Silicon|28.085|14|3|metalloid",
    "P|Phosphorus|30.974|15|3|nonmetal",
    "S|Sulfur|32.06|16|3|nonmetal",
    "Cl|Chlorine|35.45|17|3|halogen",
    "Ar|Argon|39.948|18|3|noble gas",
    "K|Potassium|39.098|1|4|alkali metal",
    "Ca|Calcium|40.078|2|4|alkaline earth metal",
    "Sc|Scandium|44.956|3|4|transition metal",
    "Ti|Titanium|47.867|4|4|transition metal",
    "V|Vanadium|50.942|5|4|transition metal",
    "Cr|Chromium|51.996|6|4|transition metal",
    "Mn|Manganese|54.938|7|4|transition metal",
    "Fe|Iron|55.845|8|4|transition metal",
    "Co|Cobalt|58.933|9|4|transition metal",
    "Ni|Nickel|58.693|10|4|transition metal",
    "Cu|Copper|63.546|11|4|transition metal",
    "Zn|Zinc|65.38|12|4|transition metal",
    "Ga|Gallium|69.723|13|4|post-transition metal",
    "Ge|Germanium|72.630|14|4|metalloid",
    "As|Arsenic|74.922|15|4|metalloid",
    "Se|Selenium|78.971|16|4|nonmetal",
    "Br|Bromine|79.904|17|4|halogen",
    "Kr|Krypton|83.798|18|4|noble gas",
    "Rb|Rubidium|85.468|1|5|alkali metal",
    "Sr|Strontium|87.62|2|5|alkaline earth metal",
    "Y|Yttrium|88.906|3|5|transition metal",
    "Zr|Zirconium|91.224|4|5|transition metal",
    "Nb|Niobium|92.906|5|5|transition metal",
    "Mo|Molybdenum|95.95|6|5|transition metal",
    "Tc|Technetium|98*|7|5|transition metal",
    "Ru|Ruthenium|101.07|8|5|transition metal",
    "Rh|Rhodium|102.91|9|5|transition metal",
    "Pd|Palladium|106.42|10|5|transition metal",
    "Ag|Silver|107.87|11|5|transition metal",
    "Cd|Cadmium|112.41|12|5|transition metal",
    "In|Indium|114.82|13|5|post-transition metal",
    "Sn|Tin|118.71|14|5|post-transition metal",
    "Sb|Antimony|121.76|15|5|metalloid",
    "Te|Tellurium|127.60|16|5|metalloid",
    "I|Iodine|126.90|17|5|halogen",
    "Xe|Xenon|131.29|18|5|noble gas",
    "Cs|Caesium|132.91|1|6|alkali metal",
    "Ba|Barium|137.33|2|6|alkaline earth metal",
    "La|Lanthanum|138.91|—|6|lanthanide",
    "Ce|Cerium|140.12|—|6|lanthanide",
    "Pr|Praseodymium|140.91|—|6|lanthanide",
    "Nd|Neodymium|144.24|—|6|lanthanide",
    "Pm|Promethium|145*|—|6|lanthanide",
    "Sm|Samarium|150.36|—|6|lanthanide",
    "Eu|Europium|151.96|—|6|lanthanide",
    "Gd|Gadolinium|157.25|—|6|lanthanide",
    "Tb|Terbium|158.93|—|6|lanthanide",
    "Dy|Dysprosium|162.50|—|6|lanthanide",
    "Ho|Holmium|164.93|—|6|lanthanide",
    "Er|Erbium|167.26|—|6|lanthanide",
    "Tm|Thulium|168.93|—|6|lanthanide",
    "Yb|Ytterbium|173.05|—|6|lanthanide",
    "Lu|Lutetium|174.97|—|6|lanthanide",
    "Hf|Hafnium|178.49|4|6|transition metal",
    "Ta|Tantalum|180.95|5|6|transition metal",
    "W|Tungsten|183.84|6|6|transition metal",
    "Re|Rhenium|186.21|7|6|transition metal",
    "Os|Osmium|190.23|8|6|transition metal",
    "Ir|Iridium|192.22|9|6|transition metal",
    "Pt|Platinum|195.08|10|6|transition metal",
    "Au|Gold|196.97|11|6|transition metal",
    "Hg|Mercury|200.59|12|6|transition metal",
    "Tl|Thallium|204.38|13|6|post-transition metal",
    "Pb|Lead|207.2|14|6|post-transition metal",
    "Bi|Bismuth|208.98|15|6|post-transition metal",
    "Po|Polonium|209*|16|6|post-transition metal",
    "At|Astatine|210*|17|6|halogen",
    "Rn|Radon|222*|18|6|noble gas",
    "Fr|Francium|223*|1|7|alkali metal",
    "Ra|Radium|226*|2|7|alkaline earth metal",
    "Ac|Actinium|227*|—|7|actinide",
    "Th|Thorium|232.04|—|7|actinide",
    "Pa|Protactinium|231.04|—|7|actinide",
    "U|Uranium|238.03|—|7|actinide",
    "Np|Neptunium|237*|—|7|actinide",
    "Pu|Plutonium|244*|—|7|actinide",
    "Am|Americium|243*|—|7|actinide",
    "Cm|Curium|247*|—|7|actinide",
    "Bk|Berkelium|247*|—|7|actinide",
    "Cf|Californium|251*|—|7|actinide",
    "Es|Einsteinium|252*|—|7|actinide",
    "Fm|Fermium|257*|—|7|actinide",
    "Md|Mendelevium|258*|—|7|actinide",
    "No|Nobelium|259*|—|7|actinide",
    "Lr|Lawrencium|266*|—|7|actinide",
    "Rf|Rutherfordium|267*|4|7|transition metal",
    "Db|Dubnium|268*|5|7|transition metal",
    "Sg|Seaborgium|269*|6|7|transition metal",
    "Bh|Bohrium|270*|7|7|transition metal",
    "Hs|Hassium|277*|8|7|transition metal",
    "Mt|Meitnerium|278*|9|7|transition metal",
    "Ds|Darmstadtium|281*|10|7|transition metal",
    "Rg|Roentgenium|282*|11|7|transition metal",
    "Cn|Copernicium|285*|12|7|transition metal",
    "Nh|Nihonium|286*|13|7|post-transition metal",
    "Fl|Flerovium|289*|14|7|post-transition metal",
    "Mc|Moscovium|290*|15|7|post-transition metal",
    "Lv|Livermorium|293*|16|7|post-transition metal",
    "Ts|Tennessine|294*|17|7|halogen",
    "Og|Oganesson|294*|18|7|noble gas"
  ];

  function blockOf(group, category, symbol) {
    if (category === "lanthanide" || category === "actinide") return "f";
    if (group === null) return "f";
    if (symbol === "He") return "s"; // helium is s-block by electron configuration
    if (group <= 2) return "s";
    if (group >= 13) return "p";
    return "d";
  }

  var ELEMENTS = RAW.map(function (row, i) {
    var p = row.split("|");
    var massRaw = p[2];
    var isIsotope = /\*$/.test(massRaw);
    var group = p[3] === "—" ? null : parseInt(p[3], 10);
    var category = p[5];
    return {
      z: i + 1,
      symbol: p[0],
      name: p[1],
      mass: parseFloat(massRaw),
      group: group,
      period: parseInt(p[4], 10),
      block: blockOf(group, category, p[0]),
      category: category,
      massIsIsotope: isIsotope
    };
  });
  var BY_SYMBOL = {}, BY_NAME = {};
  ELEMENTS.forEach(function (e) {
    BY_SYMBOL[e.symbol] = e;
    BY_NAME[e.name.toLowerCase()] = e;
  });
  function normSymbol(s) {
    s = String(s == null ? "" : s).trim();
    if (!s) return "";
    return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  }
  function bySymbol(symbol) {
    var e = BY_SYMBOL[normSymbol(symbol)];
    if (!e) throw new Error("\"" + symbol + "\" is not an element symbol — check the spelling, for example Fe for iron.");
    return e;
  }
  function byNumber(z) {
    var n = Number(z);
    if (!isFinite(n) || n !== Math.floor(n) || n < 1 || n > 118) throw new Error("Atomic numbers run from 1 to 118 — \"" + z + "\" is outside that range.");
    return ELEMENTS[n - 1];
  }

  /* ---------- shared chemical formula parser ----------
     Handles H2O, Ca(OH)2, Fe2(SO4)3, nested brackets. Returns
     {symbol: totalCount} in order of first appearance. */
  function parseFormula(formula) {
    var s = String(formula == null ? "" : formula).trim();
    if (!s) throw new Error("Type a chemical formula first, for example H2O.");
    var pos = 0;
    function readCount() {
      var start = pos;
      while (pos < s.length && s[pos] >= "0" && s[pos] <= "9") pos++;
      if (pos === start) return 1;
      var n = parseInt(s.slice(start, pos), 10);
      if (n <= 0) throw new Error("Counts in a formula must be positive whole numbers.");
      return n;
    }
    function parseGroup() {
      var counts = {};
      while (pos < s.length && s[pos] !== ")") {
        var ch = s[pos];
        if (ch === "(") {
          pos++;
          var inner = parseGroup();
          if (s[pos] !== ")") throw new Error("The brackets in \"" + s + "\" do not balance — a closing bracket is missing.");
          pos++;
          var mult = readCount();
          Object.keys(inner).forEach(function (k) { counts[k] = (counts[k] || 0) + inner[k] * mult; });
        } else if (ch >= "A" && ch <= "Z") {
          var sym = ch; pos++;
          if (pos < s.length && s[pos] >= "a" && s[pos] <= "z") { sym += s[pos]; pos++; }
          if (!BY_SYMBOL[sym]) throw new Error("\"" + sym + "\" in \"" + s + "\" is not a real element symbol.");
          counts[sym] = (counts[sym] || 0) + readCount();
        } else {
          throw new Error("The character \"" + ch + "\" in \"" + s + "\" is not supported in a formula — use element symbols, numbers and brackets only.");
        }
      }
      return counts;
    }
    var result = parseGroup();
    if (pos !== s.length) throw new Error("The brackets in \"" + s + "\" do not balance — a closing bracket appears without an opening one.");
    if (!Object.keys(result).length) throw new Error("That formula contains no elements.");
    return result;
  }
  function molarMassOf(formula) {
    var counts = parseFormula(formula);
    var total = 0;
    Object.keys(counts).forEach(function (sym) { total += counts[sym] * BY_SYMBOL[sym].mass; });
    return total;
  }

  /* ---------- equation parser ----------
     Species separated by "+" on each side of "->" (also "→" or "=").
     A species may carry a leading coefficient; trailing state symbols
     (s), (l), (g), (aq) are stripped. Charges (^) and hydrates (·) throw. */
  function parseEquation(equation) {
    var s = String(equation == null ? "" : equation).trim();
    if (!s) throw new Error("Type a chemical equation first, for example H2 + O2 -> H2O.");
    if (s.indexOf("^") !== -1 || s.indexOf("·") !== -1) {
      throw new Error("Charges and hydrates are not supported by this tool — leave out ^ charges and · hydrate parts.");
    }
    var sides = s.split(/\s*(?:->|→|=)\s*/);
    if (sides.length !== 2 || !sides[0].trim() || !sides[1].trim()) {
      throw new Error("Write the equation as reactants -> products, for example H2 + O2 -> H2O.");
    }
    function parseSide(text, isProduct) {
      return text.split("+").map(function (raw) {
        var sp = raw.trim();
        if (!sp) throw new Error("There is an empty species in the equation — check the + signs.");
        sp = sp.replace(/\((?:s|l|g|aq)\)\s*$/i, "").trim();
        var coeff = 1, formula = sp;
        var m = sp.match(/^(\d+)\s*(.+)$/);
        if (m) { coeff = parseInt(m[1], 10); formula = m[2].trim(); }
        if (coeff <= 0) throw new Error("Coefficients must be positive whole numbers.");
        var counts = parseFormula(formula);
        return { coefficient: coeff, formula: formula, counts: counts, product: !!isProduct };
      });
    }
    var reactants = parseSide(sides[0], false);
    var products = parseSide(sides[1], true);
    return { reactants: reactants, products: products, all: reactants.concat(products) };
  }
  function findSpecies(eq, formula) {
    var f = String(formula == null ? "" : formula).trim();
    var found = null;
    eq.all.forEach(function (sp) { if (sp.formula === f) found = sp; });
    if (!found) throw new Error("\"" + f + "\" does not appear in that equation — use a species exactly as written in the equation.");
    return found;
  }

  /* ---------- exact fractions (BigInt) for the balancer ---------- */
  function bgcd(a, b) {
    a = a < 0n ? -a : a; b = b < 0n ? -b : b;
    while (b !== 0n) { var t = a % b; a = b; b = t; }
    return a === 0n ? 1n : a;
  }
  function frac(n, d) {
    if (d === 0n) throw new Error("Internal error: fraction with zero denominator.");
    if (d < 0n) { n = -n; d = -d; }
    var g = bgcd(n, d);
    return { n: n / g, d: d / g };
  }
  function fInt(x) { return { n: BigInt(x), d: 1n }; }
  function fAdd(a, b) { return frac(a.n * b.d + b.n * a.d, a.d * b.d); }
  function fSub(a, b) { return frac(a.n * b.d - b.n * a.d, a.d * b.d); }
  function fMul(a, b) { return frac(a.n * b.n, a.d * b.d); }
  function fDiv(a, b) { return frac(a.n * b.d, a.d * b.n); }
  function fIsZero(a) { return a.n === 0n; }

  /* ================= 1 & 2. Periodic table data & lookup ================= */
  var periodicLogic = {
    elements: ELEMENTS,
    bySymbol: bySymbol,
    byNumber: byNumber
  };

  function lookup(query) {
    var e = null;
    if (typeof query === "number" || (typeof query === "string" && /^\d+$/.test(query.trim()))) {
      e = byNumber(query);
    } else {
      var q = String(query == null ? "" : query).trim();
      if (!q) throw new Error("Type a symbol, a name or an atomic number to look up.");
      e = BY_SYMBOL[normSymbol(q)] || BY_NAME[q.toLowerCase()] || null;
      if (!e) throw new Error("\"" + q + "\" is not an element symbol, name or atomic number that this tool knows.");
    }
    var protons = e.z, electrons = e.z;
    var neutrons = Math.round(e.mass) - e.z;
    var steps = [
      e.name + " (" + e.symbol + ") has atomic number " + e.z + ", so a neutral atom has " + protons + " protons and " + electrons + " electrons.",
      "Neutrons in the most common isotope ≈ round(atomic mass) − atomic number = " + Math.round(e.mass) + " − " + e.z + " = " + neutrons + ". This is approximate for elements with several common isotopes.",
      e.symbol + " sits in " + (e.group === null ? "the f-block" : "group " + e.group) + ", period " + e.period + " — a " + e.category + " (" + e.block + "-block).",
      e.massIsIsotope
        ? "The mass shown, " + e.mass + ", is the mass number of the most common isotope — this element has no standard atomic weight."
        : "The mass shown, " + e.mass + ", is the standard atomic weight (IUPAC abridged)."
    ];
    var out = {};
    Object.keys(e).forEach(function (k) { out[k] = e[k]; });
    out.protons = protons; out.electrons = electrons; out.neutrons = neutrons; out.steps = steps;
    return out;
  }

  /* ================= 3. Chemical equation balancer ================= */
  function balance(equation) {
    var eq = parseEquation(equation);
    var species = eq.all;
    if (species.length < 2) throw new Error("An equation needs at least two species — reactants on the left of -> and products on the right.");
    // Element list in order of first appearance.
    var elements = [];
    species.forEach(function (sp) {
      Object.keys(sp.counts).forEach(function (el) { if (elements.indexOf(el) === -1) elements.push(el); });
    });
    // Every element must appear on both sides.
    elements.forEach(function (el) {
      var left = eq.reactants.some(function (sp) { return sp.counts[el]; });
      var right = eq.products.some(function (sp) { return sp.counts[el]; });
      if (!left || !right) {
        throw new Error(el + " appears on only one side of the equation, so it can never balance — check the formulas.");
      }
    });
    // Matrix: rows = elements, cols = species; products negative.
    var R = elements.length, C = species.length;
    var A = [];
    for (var r = 0; r < R; r++) {
      A.push(species.map(function (sp) {
        var c = sp.counts[elements[r]] || 0;
        return fInt(sp.product ? -c : c);
      }));
    }
    // Gauss–Jordan elimination to reduced row echelon form.
    var pivotCols = [], row = 0;
    for (var col = 0; col < C && row < R; col++) {
      var piv = -1;
      for (var i = row; i < R; i++) { if (!fIsZero(A[i][col])) { piv = i; break; } }
      if (piv === -1) continue;
      var tmp = A[row]; A[row] = A[piv]; A[piv] = tmp;
      var pv = A[row][col];
      for (var j = 0; j < C; j++) A[row][j] = fDiv(A[row][j], pv);
      for (var k = 0; k < R; k++) {
        if (k !== row && !fIsZero(A[k][col])) {
          var factor = A[k][col];
          for (var j2 = 0; j2 < C; j2++) A[k][j2] = fSub(A[k][j2], fMul(factor, A[row][j2]));
        }
      }
      pivotCols.push(col);
      row++;
    }
    var freeCols = [];
    for (var c2 = 0; c2 < C; c2++) if (pivotCols.indexOf(c2) === -1) freeCols.push(c2);
    if (freeCols.length !== 1) {
      throw new Error("This equation has no unique set of smallest whole-number coefficients — check that every species belongs and the equation can balance.");
    }
    var free = freeCols[0];
    var sol = [];
    for (var c3 = 0; c3 < C; c3++) sol.push(fInt(0));
    sol[free] = fInt(1);
    pivotCols.forEach(function (pc, idx) {
      sol[pc] = fMul({ n: -1n, d: 1n }, A[idx][free]);
    });
    // All coefficients must be positive.
    for (var c4 = 0; c4 < C; c4++) {
      if (sol[c4].n <= 0n) throw new Error("This equation has no positive whole-number solution — it cannot be balanced as written.");
    }
    // Scale to smallest positive integers: LCM of denominators, then divide by GCD.
    var lcm = 1n;
    sol.forEach(function (f) { lcm = (lcm / bgcd(lcm, f.d)) * f.d; });
    var ints = sol.map(function (f) { return f.n * (lcm / f.d); });
    var g = ints[0];
    ints.forEach(function (v) { g = bgcd(g, v); });
    if (g > 1n) ints = ints.map(function (v) { return v / g; });
    var coefficients = ints.map(function (v) { return Number(v); });
    // Verify atom counts balance, and record them for the steps.
    var steps = ["Write one balance equation for each element (atoms in = atoms out) and solve them together using exact fractions."];
    var ok = true;
    elements.forEach(function (el, ei) {
      var leftCount = 0, rightCount = 0;
      species.forEach(function (sp, si) {
        var n = (sp.counts[el] || 0) * coefficients[si];
        if (sp.product) rightCount += n; else leftCount += n;
      });
      steps.push(el + ": " + leftCount + " atom(s) on the left, " + rightCount + " on the right" + (leftCount === rightCount ? " — balanced." : " — NOT balanced."));
      if (leftCount !== rightCount) ok = false;
    });
    if (!ok) throw new Error("The coefficients found do not balance every element — this equation cannot be balanced as written.");
    var speciesNames = species.map(function (sp) { return sp.formula; });
    function sideText(list, offset) {
      return list.map(function (sp, i) {
        var cf = coefficients[offset + i];
        return (cf === 1 ? "" : cf) + sp.formula;
      }).join(" + ");
    }
    var balancedEquation = sideText(eq.reactants, 0) + " -> " + sideText(eq.products, eq.reactants.length);
    steps.push("Balanced equation: " + balancedEquation + " (coefficients of 1 are not written).");
    return { coefficients: coefficients, species: speciesNames, balancedEquation: balancedEquation, steps: steps };
  }

  /* ---------- balance check (audit D9) ----------
     Stoichiometry and limiting-reagent steps used to assert "from the
     balanced equation" without ever checking. Now the given coefficients
     are verified element by element; if the equation is not balanced it
     is balanced first with the proven balancer above and the working
     says so, or — if it cannot balance at all — the tool stops with the
     mismatched element counts. Returns {eq, note}. */
  function checkedEquation(equation) {
    var eq = parseEquation(equation);
    var totals = {};
    eq.all.forEach(function (sp) {
      Object.keys(sp.counts).forEach(function (el) {
        if (!totals[el]) totals[el] = { left: 0, right: 0 };
        totals[el][sp.product ? "right" : "left"] += sp.counts[el] * sp.coefficient;
      });
    });
    var bad = Object.keys(totals).filter(function (el) { return totals[el].left !== totals[el].right; });
    if (!bad.length) return { eq: eq, note: null };
    var detail = bad.map(function (el) { return el + ": " + totals[el].left + " left, " + totals[el].right + " right"; }).join("; ");
    var bal;
    try { bal = balance(equation); } catch (e) { bal = null; }
    if (!bal) {
      throw new Error("This equation is not balanced — " + detail + ". Balance it first (try the Chemical Equation Balancer).");
    }
    eq.all.forEach(function (sp, i) { sp.coefficient = bal.coefficients[i]; });
    return { eq: eq, note: "The equation as written was not balanced (" + detail + "), so it was balanced first: " + bal.balancedEquation + "." };
  }

  /* ================= 4. Stoichiometry ================= */
  var stoichiometry = {
    moles: function (equation, fromSpecies, fromMoles, toSpecies) {
      var checked = checkedEquation(equation);
      var eq = checked.eq;
      var from = findSpecies(eq, fromSpecies), to = findSpecies(eq, toSpecies);
      fromMoles = num(fromMoles, "the amount you are converting from");
      if (fromMoles <= 0) throw new Error("The amount must be more than 0 mol.");
      var toMoles = fmt(fromMoles * to.coefficient / from.coefficient);
      var steps = [];
      if (checked.note) steps.push(checked.note);
      steps.push("From the balanced equation, the mole ratio is " + from.formula + " : " + to.formula + " = " + from.coefficient + " : " + to.coefficient + ".");
      steps.push("Moles of " + to.formula + " = moles of " + from.formula + " × (coefficient of " + to.formula + " ÷ coefficient of " + from.formula + ") = " + fmt(fromMoles) + " × (" + to.coefficient + " ÷ " + from.coefficient + ") = " + toMoles + " mol.");
      return { toMoles: toMoles, ratioFrom: from.coefficient, ratioTo: to.coefficient, steps: steps };
    },
    mass: function (equation, fromSpecies, fromGrams, toSpecies) {
      var checkedM = checkedEquation(equation);
      var eq = checkedM.eq;
      var from = findSpecies(eq, fromSpecies), to = findSpecies(eq, toSpecies);
      fromGrams = num(fromGrams, "the mass you are converting from");
      if (fromGrams <= 0) throw new Error("The mass must be more than 0 g.");
      var mmFrom = molarMassOf(from.formula), mmTo = molarMassOf(to.formula);
      var fromMolesRaw = fromGrams / mmFrom;
      var toMolesRaw = fromMolesRaw * to.coefficient / from.coefficient;
      var toGrams = fmt(toMolesRaw * mmTo);
      var steps = [];
      if (checkedM.note) steps.push(checkedM.note);
      steps.push(
        "Molar mass of " + from.formula + " = " + fmt(mmFrom) + " g/mol, so moles of " + from.formula + " = " + fmt(fromGrams) + " g ÷ " + fmt(mmFrom) + " g/mol = " + fmt(fromMolesRaw) + " mol.",
        "Mole ratio " + from.formula + " : " + to.formula + " = " + from.coefficient + " : " + to.coefficient + ", so moles of " + to.formula + " = " + fmt(fromMolesRaw) + " × (" + to.coefficient + " ÷ " + from.coefficient + ") = " + fmt(toMolesRaw) + " mol.",
        "Molar mass of " + to.formula + " = " + fmt(mmTo) + " g/mol, so mass of " + to.formula + " = " + fmt(toMolesRaw) + " mol × " + fmt(mmTo) + " g/mol = " + toGrams + " g."
      );
      return { fromMoles: fmt(fromMolesRaw), toMoles: fmt(toMolesRaw), toGrams: toGrams, steps: steps };
    }
  };

  /* ================= 5. Limiting reagent ================= */
  function limiting(equation, molesMap) {
    var checkedL = checkedEquation(equation);
    var eq = checkedL.eq;
    if (!molesMap || typeof molesMap !== "object") throw new Error("Give the moles of each reactant, for example {H2: 3, O2: 2}.");
    var extentRaw = Infinity, limitingName = null;
    eq.reactants.forEach(function (sp) {
      if (!(sp.formula in molesMap)) throw new Error("The amount of " + sp.formula + " is missing — give moles for every reactant in the equation.");
      var m = num(molesMap[sp.formula], "moles of " + sp.formula);
      if (m <= 0) throw new Error("The amount of " + sp.formula + " must be more than 0 mol.");
      var e = m / sp.coefficient;
      if (e < extentRaw) { extentRaw = e; limitingName = sp.formula; }
    });
    var steps = [];
    if (checkedL.note) steps.push(checkedL.note);
    steps.push("For each reactant, work out how much reaction it can support: moles ÷ coefficient in the balanced equation.");
    eq.reactants.forEach(function (sp) {
      steps.push(sp.formula + ": " + fmt(molesMap[sp.formula]) + " mol ÷ " + sp.coefficient + " = " + fmt(molesMap[sp.formula] / sp.coefficient) + ".");
    });
    steps.push("The smallest value is for " + limitingName + ", so " + limitingName + " is the limiting reagent and the reaction extent is " + fmt(extentRaw) + ".");
    var remaining = {}, produced = {};
    eq.reactants.forEach(function (sp) {
      remaining[sp.formula] = fmt(molesMap[sp.formula] - extentRaw * sp.coefficient);
      steps.push(sp.formula + " left over: " + fmt(molesMap[sp.formula]) + " − " + fmt(extentRaw) + " × " + sp.coefficient + " = " + remaining[sp.formula] + " mol.");
    });
    eq.products.forEach(function (sp) {
      produced[sp.formula] = fmt(extentRaw * sp.coefficient);
      steps.push(sp.formula + " produced: " + fmt(extentRaw) + " × " + sp.coefficient + " = " + produced[sp.formula] + " mol.");
    });
    return { limiting: limitingName, extent: fmt(extentRaw), remaining: remaining, produced: produced, steps: steps };
  }

  /* ================= 6. Percentage yield ================= */
  function percentYield(actual, theoretical) {
    actual = num(actual, "actual yield"); theoretical = num(theoretical, "theoretical yield");
    if (theoretical <= 0) throw new Error("The theoretical yield must be more than 0.");
    if (actual < 0) throw new Error("The actual yield cannot be negative.");
    var pct = fmt(actual / theoretical * 100);
    var steps = [
      "Percentage yield = actual yield ÷ theoretical yield × 100.",
      "= " + fmt(actual) + " ÷ " + fmt(theoretical) + " × 100 = " + pct + "%."
    ];
    if (actual > theoretical) steps.push("A yield over 100% is not really possible — it usually means the product is still wet or contains impurities.");
    else steps.push("The missing " + fmt(100 - pct) + "% was lost to side reactions, incomplete reaction, or product left behind during filtering and transfer.");
    return { percentYield: pct, steps: steps };
  }

  /* ================= 7. Half-life ================= */
  var halfLifeLogic = {
    remaining: function (initial, elapsed, halfLife) {
      initial = num(initial, "initial amount"); elapsed = num(elapsed, "elapsed time"); halfLife = num(halfLife, "half-life");
      if (initial <= 0) throw new Error("The initial amount must be more than 0.");
      if (elapsed < 0) throw new Error("The elapsed time cannot be negative.");
      if (halfLife <= 0) throw new Error("The half-life must be more than 0.");
      var n = elapsed / halfLife;
      var rem = fmt(initial * Math.pow(0.5, n));
      var steps = [
        "Number of half-lives = elapsed time ÷ half-life = " + fmt(elapsed) + " ÷ " + fmt(halfLife) + " = " + fmt(n) + ".",
        "Amount remaining = initial × (½)^(number of half-lives) = " + fmt(initial) + " × (½)^" + fmt(n) + " = " + rem + "."
      ];
      return { remaining: rem, halfLives: fmt(n), steps: steps };
    },
    decayConstant: function (halfLife) {
      halfLife = num(halfLife, "half-life");
      if (halfLife <= 0) throw new Error("The half-life must be more than 0.");
      var lambda = fmt(Math.LN2 / halfLife);
      var steps = [
        "The decay constant is λ = ln 2 ÷ t½.",
        "λ = 0.693147 ÷ " + fmt(halfLife) + " = " + lambda + " per unit time (the same time unit as the half-life)."
      ];
      return { lambda: lambda, steps: steps };
    },
    age: function (initial, remainingAmount, halfLife) {
      initial = num(initial, "initial amount"); remainingAmount = num(remainingAmount, "remaining amount"); halfLife = num(halfLife, "half-life");
      if (initial <= 0 || remainingAmount <= 0) throw new Error("Both amounts must be more than 0.");
      if (halfLife <= 0) throw new Error("The half-life must be more than 0.");
      if (remainingAmount > initial) throw new Error("The remaining amount cannot be bigger than the starting amount — decay only removes material.");
      var n = Math.log(initial / remainingAmount) / Math.LN2;
      var age = fmt(n * halfLife);
      var steps = [
        "Half-lives passed = log₂(initial ÷ remaining) = log₂(" + fmt(initial) + " ÷ " + fmt(remainingAmount) + ") = " + fmt(n) + ".",
        "Age = half-lives × half-life = " + fmt(n) + " × " + fmt(halfLife) + " = " + age + " (in the same time unit as the half-life)."
      ];
      return { age: age, halfLives: fmt(n), steps: steps };
    }
  };

  /* ================= 8. Bond type predictor ================= */
  var EN = { H: 2.20, Li: 0.98, Be: 1.57, B: 2.04, C: 2.55, N: 3.04, O: 3.44, F: 3.98, Na: 0.93, Mg: 1.31, Al: 1.61, Si: 1.90, P: 2.19, S: 2.58, Cl: 3.16, K: 0.82, Ca: 1.00, Cr: 1.66, Mn: 1.55, Fe: 1.83, Co: 1.88, Ni: 1.91, Cu: 1.90, Zn: 1.65, Ga: 1.81, Ge: 2.01, As: 2.18, Se: 2.55, Br: 2.96, Sr: 0.95, Rb: 0.82, Ag: 1.93, Sn: 1.96, Ba: 0.89, I: 2.66, Cs: 0.79, Au: 2.54, Hg: 2.00, Pb: 2.33, Ti: 1.54 };
  function bondTypeFor(diff) {
    if (diff < 0.5) return "nonpolar covalent";
    if (diff <= 1.7) return "polar covalent";
    return "ionic";
  }
  function bondSteps(enA, enB, diff, type, labelA, labelB) {
    return [
      "Electronegativity of " + labelA + " = " + fmt(enA) + " and of " + labelB + " = " + fmt(enB) + " (Pauling scale).",
      "Difference = |" + fmt(enA) + " − " + fmt(enB) + "| = " + diff + ".",
      diff < 0.5
        ? "A difference under 0.5 means the electrons are shared almost equally — a nonpolar covalent bond."
        : diff <= 1.7
          ? "A difference from 0.5 to 1.7 means the electrons are shared unequally — a polar covalent bond."
          : "A difference over 1.7 means electrons are effectively transferred — an ionic bond.",
      "Predicted bond type: " + type + "."
    ];
  }
  var bondLogic = {
    bond: function (elA, elB) {
      var a = normSymbol(elA), b = normSymbol(elB);
      if (!(a in EN)) throw new Error("\"" + elA + "\" is not in this tool's electronegativity table — try a common element such as Na, Cl, H or O.");
      if (!(b in EN)) throw new Error("\"" + elB + "\" is not in this tool's electronegativity table — try a common element such as Na, Cl, H or O.");
      var enA = EN[a], enB = EN[b];
      var diff = fmt(Math.abs(enA - enB));
      var type = bondTypeFor(diff);
      return { enA: fmt(enA), enB: fmt(enB), difference: diff, type: type, steps: bondSteps(enA, enB, diff, type, a, b) };
    },
    bondByEN: function (enA, enB) {
      enA = num(enA, "the first electronegativity"); enB = num(enB, "the second electronegativity");
      if (enA < 0 || enB < 0) throw new Error("Electronegativity values cannot be negative.");
      var diff = fmt(Math.abs(enA - enB));
      var type = bondTypeFor(diff);
      return { enA: fmt(enA), enB: fmt(enB), difference: diff, type: type, steps: bondSteps(enA, enB, diff, type, "the first element", "the second element") };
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
  function txt(wrap, cls) { return wrap.querySelector("." + cls).value; }
  function factsHtml(e) {
    var pairs = [
      ["Element", e.name + " (" + e.symbol + ")"],
      ["Atomic number", e.z],
      ["Atomic mass", e.mass + (e.massIsIsotope ? " (mass number of the most common isotope — no standard atomic weight exists)" : "")],
      ["Group", e.group === null ? "— (f-block)" : e.group],
      ["Period", e.period],
      ["Block", e.block],
      ["Family / category", e.category]
    ];
    if (typeof e.neutrons === "number") {
      pairs.push(["Protons", e.protons], ["Electrons (neutral atom)", e.electrons], ["Neutrons (most common isotope, approx.)", e.neutrons]);
    }
    return statGrid(pairs);
  }

  /* ================= 1. Periodic Table Explorer ================= */
  var CAT_COLORS = {
    "nonmetal": "#f6d365", "noble gas": "#c3aed6", "alkali metal": "#ff9a8b",
    "alkaline earth metal": "#ffb37e", "metalloid": "#a8e6a1", "halogen": "#8be0d4",
    "post-transition metal": "#b8c6db", "transition metal": "#f7b2c4",
    "lanthanide": "#e2b0e8", "actinide": "#d18ce0"
  };
  TK.register("periodic-table-explorer", function (root) {
    var legend = Object.keys(CAT_COLORS).map(function (c) {
      return '<span style="display:inline-block;margin:2px 6px 2px 0"><span style="display:inline-block;width:12px;height:12px;background:' + CAT_COLORS[c] + ';border:1px solid #888;vertical-align:middle"></span> ' + TK.esc(c) + "</span>";
    }).join("");
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Search by symbol, name or atomic number</span><input type="text" class="f-search" value="" placeholder="Try Fe, gold or 26"></label>' +
      '<div class="pt-grid" style="display:grid;grid-template-columns:repeat(18,minmax(30px,1fr));gap:2px;overflow-x:auto"></div>' +
      '<p class="note">' + legend + '</p>' +
      '<p class="note">Lanthanides and actinides are shown in the two rows below the main table. Masses are standard atomic weights (IUPAC abridged); where an element has no standard atomic weight, the mass number of its most common isotope is shown and the facts panel says so.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var grid = wrap.querySelector(".pt-grid");
    var out = wrap.querySelector(".out");
    var cells = ELEMENTS.map(function (e) {
      var rowPos, colPos;
      if (e.category === "lanthanide") { rowPos = 9; colPos = 3 + (e.z - 57); }
      else if (e.category === "actinide") { rowPos = 10; colPos = 3 + (e.z - 89); }
      else { rowPos = e.period; colPos = e.group; }
      return '<button type="button" data-sym="' + e.symbol + '" title="' + TK.esc(e.name) + '" style="grid-row:' + rowPos + ";grid-column:" + colPos + ";background:" + (CAT_COLORS[e.category] || "#eee") + ';border:1px solid #888;border-radius:3px;padding:2px 0;cursor:pointer;font-size:11px;line-height:1.2;color:#111">' +
        "<span style=\"display:block;font-size:8px\">" + e.z + "</span><strong>" + e.symbol + "</strong></button>";
    }).join("");
    grid.innerHTML = cells;
    function show(e) { out.innerHTML = factsHtml(e); }
    grid.addEventListener("click", function (ev) {
      var b = ev.target.closest ? ev.target.closest("button[data-sym]") : null;
      if (!b) return;
      try { show(bySymbol(b.getAttribute("data-sym"))); } catch (err) { out.innerHTML = errHtml(err); }
    });
    wrap.querySelector(".f-search").addEventListener("input", function () {
      var q = this.value.trim();
      if (!q) return;
      try { show(lookup(q)); } catch (err) { out.innerHTML = errHtml(err); }
    });
    show(bySymbol("O"));
  }, periodicLogic);

  /* ================= 2. Element Quick Facts Finder ================= */
  TK.register("element-quick-facts-finder", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Symbol, name or atomic number</span><input type="text" class="f-q" value="Au"></label>' +
      '<p class="note">Neutron count is for the most common isotope (round(mass) − atomic number) and is approximate for elements with several common isotopes.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = lookup(txt(wrap, "f-q"));
        out.innerHTML = factsHtml(r) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, lookup);

  /* ================= 3. Chemical Equation Balancer ================= */
  TK.register("chemical-equation-balancer", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Equation (unbalanced is fine — coefficients are worked out for you)</span><input type="text" class="f-eq" value="H2 + O2 -> H2O"></label>' +
      '<p class="note">Use -&gt; (or =) between reactants and products and + between species. State symbols such as (s), (l), (g) and (aq) are ignored. Charges (^) and hydrates (·) are not supported.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = balance(txt(wrap, "f-eq"));
        out.innerHTML = statGrid([["Balanced equation", r.balancedEquation], ["Coefficients", r.coefficients.join(", ")], ["Species", r.species.join(", ")]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, balance);

  /* ================= 4. Stoichiometry Calculator ================= */
  TK.register("stoichiometry-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Mode</span><select class="f-mode"><option value="moles" selected>Moles to moles</option><option value="mass">Grams to grams</option></select></label>' +
      '<label class="fld"><span>Balanced equation (with coefficients)</span><input type="text" class="f-eq" value="2H2 + O2 -> 2H2O"></label>' +
      '<label class="fld"><span>From species (as written in the equation)</span><input type="text" class="f-from" value="H2"></label>' +
      '<label class="fld"><span>Amount of the from species (mol in moles mode, grams in mass mode)</span><input type="number" class="f-amt" value="4" step="any"></label>' +
      '<label class="fld"><span>To species (as written in the equation)</span><input type="text" class="f-to" value="H2O"></label>' +
      '<p class="note">The coefficients set the mole ratio. If the equation you type is not balanced, it is balanced first and the working says so. Mass mode uses standard atomic weights (IUPAC abridged).</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var eqText = txt(wrap, "f-eq"), from = txt(wrap, "f-from"), to = txt(wrap, "f-to"), amt = val(wrap, "f-amt");
        if (wrap.querySelector(".f-mode").value === "moles") {
          var r = stoichiometry.moles(eqText, from, amt, to);
          out.innerHTML = statGrid([["Moles of " + to, r.toMoles], ["Ratio (from : to)", r.ratioFrom + " : " + r.ratioTo]]) + working(r.steps);
        } else {
          var r2 = stoichiometry.mass(eqText, from, amt, to);
          out.innerHTML = statGrid([["Grams of " + to, r2.toGrams], ["Moles of " + from, r2.fromMoles], ["Moles of " + to, r2.toMoles]]) + working(r2.steps);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, stoichiometry);

  /* ================= 5. Limiting Reagent Finder ================= */
  TK.register("limiting-reagent-finder", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Balanced equation (with coefficients)</span><input type="text" class="f-eq" value="2H2 + O2 -> 2H2O"></label>' +
      '<label class="fld"><span>Moles of each reactant, like: H2 3, O2 2</span><input type="text" class="f-amounts" value="H2 3, O2 2"></label>' +
      '<p class="note">If the equation you type is not balanced, it is balanced first and the working says so. Give an amount for every reactant in the equation.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var map = {};
        txt(wrap, "f-amounts").split(",").forEach(function (part) {
          var bits = part.trim().split(/\s+/);
          if (bits.length !== 2) throw new Error("Write each amount as a species and a number, like \"H2 3, O2 2\".");
          map[bits[0]] = parseFloat(bits[1]);
        });
        var r = limiting(txt(wrap, "f-eq"), map);
        var pairs = [["Limiting reagent", r.limiting], ["Reaction extent", r.extent]];
        Object.keys(r.remaining).forEach(function (k) { pairs.push([k + " left over (mol)", r.remaining[k]]); });
        Object.keys(r.produced).forEach(function (k) { pairs.push([k + " produced (mol)", r.produced[k]]); });
        out.innerHTML = statGrid(pairs) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, limiting);

  /* ================= 6. Percentage Yield Calculator ================= */
  TK.register("percentage-yield-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Actual yield (what you really made)</span><input type="number" class="f-actual" value="16" step="any"></label>' +
      '<label class="fld"><span>Theoretical yield (the maximum possible)</span><input type="number" class="f-theo" value="20" step="any"></label>' +
      '<p class="note">Both yields must be in the same units (both grams, or both moles) — the units cancel out.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = percentYield(val(wrap, "f-actual"), val(wrap, "f-theo"));
        out.innerHTML = statGrid([["Percentage yield", r.percentYield + "%"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, percentYield);

  /* ================= 7. Half-Life Calculator ================= */
  TK.register("half-life-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Mode</span><select class="f-mode"><option value="remaining" selected>Amount remaining after a time</option><option value="lambda">Decay constant λ from half-life</option><option value="age">Age of a sample</option></select></label>' +
      '<label class="fld"><span>Initial amount</span><input type="number" class="f-init" value="100" step="any"></label>' +
      '<label class="fld"><span>Elapsed time (remaining mode) or amount remaining now (age mode)</span><input type="number" class="f-second" value="10" step="any"></label>' +
      '<label class="fld"><span>Half-life (same time unit as the elapsed time)</span><input type="number" class="f-half" value="5" step="any"></label>' +
      '<p class="note">Decay constant λ = ln 2 ÷ t½. Amounts and times can be in any consistent units.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var mode = wrap.querySelector(".f-mode").value;
        var init = val(wrap, "f-init"), second = val(wrap, "f-second"), half = val(wrap, "f-half");
        var r, pairs;
        if (mode === "lambda") {
          r = halfLifeLogic.decayConstant(half);
          pairs = [["Decay constant λ", r.lambda]];
        } else if (mode === "age") {
          r = halfLifeLogic.age(init, second, half);
          pairs = [["Age", r.age], ["Half-lives passed", r.halfLives]];
        } else {
          r = halfLifeLogic.remaining(init, second, half);
          pairs = [["Amount remaining", r.remaining], ["Half-lives passed", r.halfLives]];
        }
        out.innerHTML = statGrid(pairs) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, halfLifeLogic);

  /* ================= 8. Bond Type Predictor ================= */
  TK.register("bond-type-predictor", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>First element (symbol)</span><input type="text" class="f-a" value="Na"></label>' +
      '<label class="fld"><span>Second element (symbol)</span><input type="text" class="f-b" value="Cl"></label>' +
      '<p class="note">Electronegativities are on the Pauling scale. Thresholds used here (conventions vary by textbook): difference under 0.5 → nonpolar covalent; 0.5 to 1.7 → polar covalent; over 1.7 → ionic. This tool covers the common elements in its electronegativity table.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = bondLogic.bond(txt(wrap, "f-a"), txt(wrap, "f-b"));
        out.innerHTML = statGrid([["Bond type", r.type], ["Electronegativity difference", r.difference], ["EN of " + txt(wrap, "f-a"), r.enA], ["EN of " + txt(wrap, "f-b"), r.enB]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, bondLogic);
})();
