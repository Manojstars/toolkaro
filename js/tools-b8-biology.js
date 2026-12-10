// ToolKaro Batch 8 — Biology & earth science (Science Lab, Cluster E).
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

  /* ================= 1. Punnett square ================= */
  function parseParent(s, label) {
    if (typeof s !== "string") throw new Error(label + " must be a genotype string like Aa or AaBb.");
    var g = s.trim();
    if (!g) throw new Error("Enter a genotype for " + label + ".");
    if (!/^[A-Za-z]+$/.test(g)) throw new Error("A genotype can only contain letters — one pair of alleles per gene.");
    if (g.length % 2 !== 0) throw new Error("A genotype needs complete allele pairs — its length must be even.");
    if (g.length > 4) throw new Error("This tool covers at most 2 genes (4 alleles, like AaBb).");
    for (var i = 0; i < g.length; i += 2) {
      if (g[i].toLowerCase() !== g[i + 1].toLowerCase()) {
        throw new Error("Each allele pair must be two forms of the same gene letter (like Aa), but " + label + " has " + g[i] + g[i + 1] + ".");
      }
    }
    return g;
  }
  function gametesOf(g) {
    var genes = [];
    for (var i = 0; i < g.length; i += 2) genes.push([g[i], g[i + 1]]);
    var out = [""];
    genes.forEach(function (pair) {
      var next = [];
      out.forEach(function (prefix) {
        pair.forEach(function (allele) { next.push(prefix + allele); });
      });
      out = next;
    });
    return out;
  }
  function combineCell(gamA, gamB) {
    var cell = "";
    for (var i = 0; i < gamA.length; i++) {
      var a = gamA[i], b = gamB[i];
      // Capital allele first within each pair.
      if (a === a.toUpperCase()) cell += a + b;
      else if (b === b.toUpperCase()) cell += b + a;
      else cell += a + b;
    }
    return cell;
  }
  function phenotypeKey(cell) {
    var key = "";
    for (var i = 0; i < cell.length; i += 2) {
      var pair = cell.slice(i, i + 2);
      var letter = pair[0].toUpperCase();
      var hasCapital = pair[0] === pair[0].toUpperCase() || pair[1] === pair[1].toUpperCase();
      key += hasCapital ? letter + "_" : letter.toLowerCase() + letter.toLowerCase();
    }
    return key;
  }
  var punnett = function (parentA, parentB) {
    var a = parseParent(parentA, "Parent A");
    var b = parseParent(parentB, "Parent B");
    if (a.length !== b.length) throw new Error("Both parents must carry the same number of genes.");
    for (var i = 0; i < a.length; i += 2) {
      if (a[i].toLowerCase() !== b[i].toLowerCase()) throw new Error("Both parents must carry the same gene letters in the same order.");
    }
    var gametesA = gametesOf(a), gametesB = gametesOf(b);
    var grid = [], genotypeCounts = {}, phenotypeCounts = {};
    gametesA.forEach(function (ga) {
      var row = [];
      gametesB.forEach(function (gb) {
        var cell = combineCell(ga, gb);
        row.push(cell);
        genotypeCounts[cell] = (genotypeCounts[cell] || 0) + 1;
        var pk = phenotypeKey(cell);
        phenotypeCounts[pk] = (phenotypeCounts[pk] || 0) + 1;
      });
      grid.push(row);
    });
    var nGenes = a.length / 2;
    var steps = [
      "Each parent passes one allele from each gene pair to a gamete, so each parent makes 2^" + nGenes + " = " + gametesA.length + " kinds of gamete.",
      "Parent A (" + a + ") gametes: " + gametesA.join(", ") + ".",
      "Parent B (" + b + ") gametes: " + gametesB.join(", ") + ".",
      "Each square of the grid joins one gamete from each parent, writing the capital allele first in each pair — " + (gametesA.length * gametesB.length) + " squares in total.",
      "Genotype counts: " + Object.keys(genotypeCounts).map(function (k) { return k + " × " + genotypeCounts[k]; }).join(", ") + ".",
      "A phenotype shows the dominant trait whenever at least one capital allele is present (written _), so phenotype counts: " + Object.keys(phenotypeCounts).map(function (k) { return k + " × " + phenotypeCounts[k]; }).join(", ") + "."
    ];
    return { gametesA: gametesA, gametesB: gametesB, grid: grid, genotypeCounts: genotypeCounts, phenotypeCounts: phenotypeCounts, steps: steps };
  };

  /* ================= 2. DNA base complement ================= */
  var dnaAnalyse = function (sequence) {
    if (typeof sequence !== "string") throw new Error("Enter a DNA sequence made of the bases A, C, G and T.");
    var seq = sequence.replace(/\s+/g, "").toUpperCase();
    if (!seq) throw new Error("Enter a DNA sequence made of the bases A, C, G and T.");
    var pair = { A: "T", T: "A", C: "G", G: "C" };
    var counts = { A: 0, T: 0, G: 0, C: 0 };
    var complement = "";
    for (var i = 0; i < seq.length; i++) {
      var ch = seq[i];
      if (!pair.hasOwnProperty(ch)) throw new Error("'" + ch + "' is not a DNA base — only A, C, G and T are allowed.");
      counts[ch]++;
      complement += pair[ch];
    }
    var reverseComplement = complement.split("").reverse().join("");
    var gcPercent = fmt((counts.G + counts.C) / seq.length * 100);
    var steps = [
      "DNA bases pair up as A with T and C with G, so each base is replaced by its partner to build the complement.",
      "Complement of " + seq + " is " + complement + ".",
      "Reading that complement backwards gives the reverse complement: " + reverseComplement + ".",
      "Counts in the original sequence: A " + counts.A + ", T " + counts.T + ", G " + counts.G + ", C " + counts.C + " — length " + seq.length + " bases.",
      "GC percentage = (G + C) ÷ length × 100 = (" + counts.G + " + " + counts.C + ") ÷ " + seq.length + " × 100 = " + gcPercent + "%."
    ];
    return { complement: complement, reverseComplement: reverseComplement, counts: counts, gcPercent: gcPercent, length: seq.length, steps: steps };
  };

  /* ================= 3. Codon table ================= */
  // Standard genetic code, written as amino acid -> codons and inverted.
  var AA_TABLE = [
    ["Phenylalanine", "Phe", "F", "UUU UUC"],
    ["Leucine", "Leu", "L", "UUA UUG CUU CUC CUA CUG"],
    ["Isoleucine", "Ile", "I", "AUU AUC AUA"],
    ["Methionine", "Met", "M", "AUG"],
    ["Valine", "Val", "V", "GUU GUC GUA GUG"],
    ["Serine", "Ser", "S", "UCU UCC UCA UCG AGU AGC"],
    ["Proline", "Pro", "P", "CCU CCC CCA CCG"],
    ["Threonine", "Thr", "T", "ACU ACC ACA ACG"],
    ["Alanine", "Ala", "A", "GCU GCC GCA GCG"],
    ["Tyrosine", "Tyr", "Y", "UAU UAC"],
    ["Histidine", "His", "H", "CAU CAC"],
    ["Glutamine", "Gln", "Q", "CAA CAG"],
    ["Asparagine", "Asn", "N", "AAU AAC"],
    ["Lysine", "Lys", "K", "AAA AAG"],
    ["Aspartic acid", "Asp", "D", "GAU GAC"],
    ["Glutamic acid", "Glu", "E", "GAA GAG"],
    ["Cysteine", "Cys", "C", "UGU UGC"],
    ["Tryptophan", "Trp", "W", "UGG"],
    ["Arginine", "Arg", "R", "CGU CGC CGA CGG AGA AGG"],
    ["Glycine", "Gly", "G", "GGU GGC GGA GGG"],
    ["Stop", "Stop", "*", "UAA UAG UGA"]
  ];
  var CODON_MAP = {};
  AA_TABLE.forEach(function (row) {
    row[3].split(" ").forEach(function (c) {
      CODON_MAP[c] = { aminoAcid: row[0], abbr3: row[1], abbr1: row[2] };
    });
  });
  function cleanCodon(codonStr) {
    if (typeof codonStr !== "string") throw new Error("Enter a codon of three bases, like AUG.");
    var c = codonStr.replace(/\s+/g, "").toUpperCase();
    var hadT = c.indexOf("T") !== -1;
    c = c.replace(/T/g, "U");
    if (c.length !== 3) throw new Error("A codon is exactly three bases long — this one has " + c.length + ".");
    if (!/^[ACGU]+$/.test(c)) throw new Error("A codon can only contain the bases A, C, G and U.");
    return { codon: c, hadT: hadT };
  }
  var codonLogic = {
    codon: function (codonStr) {
      var cleaned = cleanCodon(codonStr);
      var c = cleaned.codon;
      var hit = CODON_MAP[c];
      var isStart = c === "AUG";
      var isStop = hit.aminoAcid === "Stop";
      var steps = [];
      if (cleaned.hadT) steps.push("The input used T, which belongs to DNA — in mRNA it is read as U, giving " + c + ".");
      steps.push("Looking up " + c + " in the standard genetic code gives " + hit.aminoAcid + " (" + hit.abbr3 + ", " + hit.abbr1 + ").");
      if (isStart) steps.push("AUG is also the start codon — translation begins here.");
      if (isStop) steps.push("This is a stop codon — it does not code for an amino acid and it ends translation.");
      return { codon: c, aminoAcid: hit.aminoAcid, abbr3: hit.abbr3, abbr1: hit.abbr1, isStart: isStart, isStop: isStop, steps: steps };
    },
    translate: function (sequence) {
      if (typeof sequence !== "string") throw new Error("Enter an mRNA sequence whose length is a multiple of three.");
      var seq = sequence.replace(/\s+/g, "").toUpperCase();
      var hadT = seq.indexOf("T") !== -1;
      seq = seq.replace(/T/g, "U");
      if (!seq) throw new Error("Enter an mRNA sequence whose length is a multiple of three.");
      if (!/^[ACGU]+$/.test(seq)) throw new Error("An mRNA sequence can only contain the bases A, C, G and U.");
      if (seq.length % 3 !== 0) throw new Error("The sequence length must be a multiple of three so it splits into whole codons — this one has " + seq.length + " bases.");
      var codons = [], aminoAcids = [], stoppedAt = -1;
      for (var i = 0; i < seq.length; i += 3) {
        var c = seq.slice(i, i + 3);
        codons.push(c);
        var hit = CODON_MAP[c];
        aminoAcids.push(hit.abbr3);
        if (hit.aminoAcid === "Stop") { stoppedAt = codons.length - 1; break; }
      }
      var steps = [];
      if (hadT) steps.push("The input used T, which belongs to DNA — in mRNA it is read as U.");
      steps.push("Split the sequence into codons from position 0: " + codons.join(", ") + ".");
      steps.push("Reading each codon in the standard genetic code gives: " + aminoAcids.join(" – ") + ".");
      if (stoppedAt >= 0) steps.push("Codon " + (stoppedAt + 1) + " (" + codons[stoppedAt] + ") is a stop codon, so translation stops after including it.");
      else steps.push("No stop codon was found, so translation runs to the end of the sequence.");
      return { aminoAcids: aminoAcids, codons: codons, stoppedAt: stoppedAt, steps: steps };
    }
  };

  /* ================= 4. BMI for children and teens (CDC LMS) ================= */
  // Audit D2: these rows are the REAL CDC bmiagerev LMS parameters
  // (CDC growth charts, BMI-for-age, public-domain data file
  // bmiagerev.csv), taken at the half-month row for each whole year of age
  // (age Y years → Agemos = 12·Y + 0.5, e.g. age 10 → 120.5 months:
  // boys L = −2.7656, M = 16.6461, S = 0.1201). Every one of the 36 rows
  // below was read directly from that CDC file and cross-checked against
  // its printed P50 (= M) column. Values are rounded to 4 decimal places.
  var LMS = {
    boy: { 2: [-1.9824, 16.5478, 0.0801], 3: [-1.4200, 16.0003, 0.0726], 4: [-1.7149, 15.6282, 0.0719], 5: [-2.6152, 15.4191, 0.0760], 6: [-3.2117, 15.3835, 0.0830], 7: [-3.3232, 15.5129, 0.0921], 8: [-3.1831, 15.7823, 0.1021], 9: [-2.9711, 16.1671, 0.1117], 10: [-2.7656, 16.6461, 0.1201], 11: [-2.5906, 17.2009, 0.1267], 12: [-2.4474, 17.8146, 0.1314], 13: [-2.3295, 18.4718, 0.1341], 14: [-2.2274, 19.1576, 0.1353], 15: [-2.1323, 19.8577, 0.1351], 16: [-2.0390, 20.5576, 0.1342], 17: [-1.9491, 21.2425, 0.1331], 18: [-1.8747, 21.8959, 0.1323], 19: [-1.8351, 22.5007, 0.1326] },
    girl: { 2: [-1.0245, 16.3880, 0.0850], 3: [-2.0968, 15.6992, 0.0786], 4: [-3.0185, 15.2985, 0.0787], 5: [-3.3501, 15.1519, 0.0843], 6: [-3.2256, 15.2169, 0.0938], 7: [-2.9262, 15.4536, 0.1053], 8: [-2.6172, 15.8270, 0.1172], 9: [-2.3609, 16.3061, 0.1280], 10: [-2.1713, 16.8623, 0.1371], 11: [-2.0452, 17.4691, 0.1439], 12: [-1.9755, 18.1015, 0.1484], 13: [-1.9550, 18.7364, 0.1507], 14: [-1.9771, 19.3526, 0.1513], 15: [-2.0349, 19.9306, 0.1505], 16: [-2.1192, 20.4533, 0.1491], 17: [-2.2157, 20.9058, 0.1477], 18: [-2.3037, 21.2753, 0.1473], 19: [-2.3557, 21.5508, 0.1487] }
  };
  function erfAS(x) {
    // Abramowitz–Stegun 7.1.26 approximation of the error function.
    var sign = x < 0 ? -1 : 1;
    var ax = Math.abs(x);
    var t = 1 / (1 + 0.3275911 * ax);
    var poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
    return sign * (1 - poly * Math.exp(-ax * ax));
  }
  function normalCDF(z) { return 0.5 * (1 + erfAS(z / Math.SQRT2)); }
  var childBMI = function (weightKg, heightCm, ageYears, sex) {
    weightKg = num(weightKg, "weight");
    heightCm = num(heightCm, "height");
    ageYears = num(ageYears, "age");
    if (sex !== "boy" && sex !== "girl") throw new Error("Choose sex as boy or girl — the CDC tables are separate for each.");
    if (weightKg <= 0) throw new Error("Weight must be more than 0 kg.");
    if (heightCm <= 0) throw new Error("Height must be more than 0 cm.");
    if (ageYears < 2 || ageYears >= 20) throw new Error("This tool covers ages 2 to 19 — adult BMI cut-offs are a different tool.");
    var heightM = heightCm / 100;
    var bmi = fmt(weightKg / (heightM * heightM));
    var tableAge = Math.max(2, Math.min(19, Math.round(ageYears)));
    var row = LMS[sex][tableAge];
    var L = row[0], M = row[1], S = row[2];
    var z = fmt(((Math.pow(bmi / M, L) - 1) / (L * S)));
    var percentile = fmt(normalCDF(z) * 100);
    var category = percentile < 5 ? "Underweight" : percentile < 85 ? "Healthy weight" : percentile < 95 ? "Overweight" : "Obese";
    var steps = [
      "BMI = weight ÷ height² = " + fmt(weightKg) + " kg ÷ (" + fmt(heightM) + " m)² = " + fmt(weightKg) + " ÷ " + fmt(heightM * heightM) + " = " + bmi + " kg/m².",
      "Children are compared with others of the same age and sex. Using the CDC bmiagerev LMS row for a " + sex + " at the nearest whole year, age " + tableAge + " — the row at " + (tableAge * 12 + 0.5) + " months in the CDC file (whole-year rows only, no interpolation — a stated simplification): L = " + L + ", M = " + M + ", S = " + S + ".",
      "z = ((BMI ÷ M)^L − 1) ÷ (L × S) = ((" + bmi + " ÷ " + M + ")^" + L + " − 1) ÷ (" + L + " × " + S + ") = " + z + ".",
      "Percentile = Φ(z) × 100 = " + percentile + " (shown to 1 decimal place on the page).",
      "CDC categories: below the 5th percentile is Underweight, 5th to below 85th is Healthy weight, 85th to below 95th is Overweight, 95th and above is Obese — so this is " + category + "."
    ];
    if (percentile >= 95) steps.push("Note: above the 95th percentile the plain LMS method compresses percentiles — very different BMIs can land close together up there. The CDC's extended BMI-for-age method is the clinical way to separate them; treat a percentile in the high 90s as 'at or above the 95th' rather than an exact rank.");
    return { bmi: bmi, zScore: z, percentile: percentile, category: category, steps: steps };
  };

  /* ================= 5. Heart rate zones ================= */
  var ZONE_DEFS = [
    ["Zone 1 (recovery)", 50, 60],
    ["Zone 2 (fat burn)", 60, 70],
    ["Zone 3 (aerobic)", 70, 80],
    ["Zone 4 (threshold)", 80, 90],
    ["Zone 5 (maximum)", 90, 100]
  ];
  function checkAge(age) {
    age = num(age, "age");
    if (age < 5 || age > 100) throw new Error("Age must be between 5 and 100 for these zone estimates.");
    return age;
  }
  var heartLogic = {
    zones: function (age) {
      age = checkAge(age);
      var maxHR = fmt(220 - age);
      var zones = ZONE_DEFS.map(function (d) {
        return { name: d[0], lowPct: d[1], highPct: d[2], low: fmt(maxHR * d[1] / 100), high: fmt(maxHR * d[2] / 100) };
      });
      var steps = ["Maximum heart rate ≈ 220 − age = 220 − " + fmt(age) + " = " + maxHR + " bpm."];
      zones.forEach(function (z) {
        steps.push(z.name + ": " + z.lowPct + "% to " + z.highPct + "% of " + maxHR + " = " + z.low + " to " + z.high + " bpm.");
      });
      return { maxHR: maxHR, zones: zones, steps: steps };
    },
    karvonen: function (age, restingHR) {
      age = checkAge(age);
      restingHR = num(restingHR, "resting heart rate");
      if (restingHR < 30 || restingHR > 120) throw new Error("Resting heart rate must be between 30 and 120 bpm.");
      var maxHR = fmt(220 - age);
      if (restingHR >= maxHR) throw new Error("Resting heart rate must be below the maximum heart rate of " + maxHR + " bpm.");
      var hrr = fmt(maxHR - restingHR);
      var zones = ZONE_DEFS.map(function (d) {
        return { name: d[0], lowPct: d[1], highPct: d[2], low: fmt(restingHR + d[1] / 100 * hrr), high: fmt(restingHR + d[2] / 100 * hrr) };
      });
      var steps = [
        "Maximum heart rate ≈ 220 − age = 220 − " + fmt(age) + " = " + maxHR + " bpm.",
        "Heart rate reserve = max HR − resting HR = " + maxHR + " − " + fmt(restingHR) + " = " + hrr + " bpm.",
        "Karvonen target = resting HR + percentage × reserve."
      ];
      zones.forEach(function (z) {
        steps.push(z.name + ": " + fmt(restingHR) + " + " + (z.lowPct / 100) + " × " + hrr + " = " + z.low + " bpm, up to " + fmt(restingHR) + " + " + (z.highPct / 100) + " × " + hrr + " = " + z.high + " bpm.");
      });
      return { maxHR: maxHR, heartRateReserve: hrr, zones: zones, steps: steps };
    }
  };

  /* ================= 6. Population growth ================= */
  var populationLogic = {
    growth: function (initial, ratePercent, years) {
      initial = num(initial, "starting population");
      ratePercent = num(ratePercent, "growth rate");
      years = num(years, "years");
      if (initial <= 0) throw new Error("The starting population must be more than 0.");
      if (years < 0) throw new Error("Years cannot be negative.");
      var final = fmt(initial * Math.exp(ratePercent / 100 * years));
      var increase = fmt(final - initial);
      var steps = [
        "Exponential growth: P = P₀ × e^(r × t), with r = " + fmt(ratePercent) + "% = " + fmt(ratePercent / 100) + " per year.",
        "P = " + fmt(initial) + " × e^(" + fmt(ratePercent / 100) + " × " + fmt(years) + ") = " + fmt(initial) + " × e^" + fmt(ratePercent / 100 * years) + " = " + final + ".",
        "Increase = " + final + " − " + fmt(initial) + " = " + increase + "."
      ];
      return { final: final, increase: increase, steps: steps };
    },
    doublingTime: function (ratePercent) {
      ratePercent = num(ratePercent, "growth rate");
      if (ratePercent <= 0) throw new Error("A population with a growth rate of 0 or less never doubles — enter a positive rate.");
      var dt = fmt(Math.LN2 / (ratePercent / 100));
      var steps = [
        "Doubling time = ln 2 ÷ r, with r = " + fmt(ratePercent) + "% = " + fmt(ratePercent / 100) + " per year.",
        "= 0.693147 ÷ " + fmt(ratePercent / 100) + " = " + dt + " years."
      ];
      return { doublingTime: dt, steps: steps };
    }
  };

  /* ================= 7. Carbon footprint ================= */
  var carbonFootprint = function (input) {
    var inp = input || {};
    function field(name, label) {
      var v = inp[name];
      if (v === undefined || v === null || v === "") return 0;
      var n = Number(v);
      if (!isFinite(n)) throw new Error("Enter a number for " + label + ".");
      if (n < 0) throw new Error(label + " cannot be negative.");
      return n;
    }
    var elec = field("electricityKwhPerMonth", "Electricity use");
    var car = field("carKmPerMonth", "Car travel");
    var bus = field("busKmPerMonth", "Bus travel");
    var flights = field("flightKmPerYear", "Flight distance");
    var perSource = {
      electricity: fmt(elec * 12 * 0.82),
      car: fmt(car * 12 * 0.19),
      bus: fmt(bus * 12 * 0.10),
      flights: fmt(flights * 0.15)
    };
    var total = fmt(perSource.electricity + perSource.car + perSource.bus + perSource.flights);
    var steps = [
      "Electricity: " + fmt(elec) + " kWh per month × 12 months × 0.82 kg CO₂ per kWh = " + perSource.electricity + " kg per year.",
      "Petrol car: " + fmt(car) + " km per month × 12 × 0.19 kg CO₂ per km = " + perSource.car + " kg per year.",
      "Bus: " + fmt(bus) + " km per month × 12 × 0.10 kg CO₂ per passenger-km = " + perSource.bus + " kg per year.",
      "Flights: " + fmt(flights) + " km per year × 0.15 kg CO₂ per passenger-km = " + perSource.flights + " kg per year.",
      "Total = " + perSource.electricity + " + " + perSource.car + " + " + perSource.bus + " + " + perSource.flights + " = " + total + " kg per year = " + fmt(total / 1000) + " tonnes per year."
    ];
    return { perSource: perSource, totalKgPerYear: total, totalTonnesPerYear: fmt(total / 1000), steps: steps };
  };

  /* ================= 8. Water cycle worksheet ================= */
  var WATER_STAGES = [
    { n: 1, label: "Evaporation", description: "The Sun heats water in seas, lakes and rivers, turning it into water vapour." },
    { n: 2, label: "Transpiration", description: "Plants release water vapour from their leaves." },
    { n: 3, label: "Condensation", description: "Water vapour cools high in the sky and turns back into tiny droplets, forming clouds." },
    { n: 4, label: "Precipitation", description: "Water falls back to Earth as rain, snow, sleet or hail." },
    { n: 5, label: "Surface runoff", description: "Water flows over the land into streams and rivers." },
    { n: 6, label: "Collection (accumulation)", description: "Water gathers in seas, lakes and underground stores (groundwater), ready to evaporate again." }
  ];
  var waterWorksheet = function () {
    var stages = WATER_STAGES.map(function (s) { return { n: s.n, label: s.label, description: s.description }; });
    var bank = stages.map(function (s) { return s.label; }).sort();
    var blanksLines = ["THE WATER CYCLE — LABEL THE DIAGRAM", "", "Write the stage name that matches each number.", ""];
    stages.forEach(function (s) { blanksLines.push(s.n + ". ______ — " + s.description); });
    blanksLines.push("", "Word bank: " + bank.join(", "));
    var keyLines = ["ANSWER KEY — teacher's copy", ""];
    stages.forEach(function (s) { keyLines.push(s.n + ". " + s.label); });
    return { stages: stages, blanksText: blanksLines.join("\n"), answerKey: keyLines.join("\n") };
  };

  /* ================= 9. Rock cycle quiz ================= */
  var ROCK_QUESTIONS = [
    { question: "What type of rock forms when magma or lava cools and solidifies?", options: ["Sedimentary", "Igneous", "Metamorphic", "Fossil"], answer: 1 },
    { question: "Which process turns sediment into sedimentary rock?", options: ["Melting", "Cooling", "Compaction and cementation", "Weathering"], answer: 2 },
    { question: "Marble is a metamorphic rock. What was it before heat and pressure changed it?", options: ["Granite", "Limestone", "Sandstone", "Basalt"], answer: 1 },
    { question: "What breaks rocks down into sediment at the Earth's surface?", options: ["Weathering and erosion", "Melting", "Crystallisation", "Cementation"], answer: 0 },
    { question: "If any rock melts underground, what does it become?", options: ["Sediment", "Magma", "A metamorphic rock", "A fossil"], answer: 1 },
    { question: "Sandstone is which type of rock?", options: ["Igneous", "Metamorphic", "Sedimentary", "Mineral"], answer: 2 },
    { question: "Heat and pressure deep underground turn shale into slate. Slate is…", options: ["An igneous rock", "A sedimentary rock", "A metamorphic rock", "Not a rock"], answer: 2 },
    { question: "Granite forms from magma that cools slowly underground. Granite is…", options: ["An intrusive igneous rock", "An extrusive igneous rock", "A sedimentary rock", "A metamorphic rock"], answer: 0 }
  ];
  var rockQuiz = function () {
    var letters = ["A", "B", "C", "D"];
    var questions = ROCK_QUESTIONS.map(function (q) {
      return { question: q.question, options: q.options.slice(), answer: q.answer };
    });
    var quizLines = ["THE ROCK CYCLE QUIZ", ""];
    questions.forEach(function (q, i) {
      quizLines.push((i + 1) + ". " + q.question);
      q.options.forEach(function (opt, j) { quizLines.push("   " + letters[j] + ". " + opt); });
      quizLines.push("");
    });
    var keyLines = ["ANSWER KEY — teacher's copy", ""];
    questions.forEach(function (q, i) {
      keyLines.push((i + 1) + ". " + letters[q.answer] + " — " + q.options[q.answer]);
    });
    return { questions: questions, quizText: quizLines.join("\n"), answerKey: keyLines.join("\n") };
  };

  /* ================= 10. Latitude / longitude ================= */
  var latLonLogic = {
    toDMS: function (decimal, type) {
      decimal = num(decimal, "decimal degrees");
      if (type !== "lat" && type !== "lon") throw new Error("Choose the coordinate type: lat (latitude) or lon (longitude).");
      if (type === "lat" && (decimal < -90 || decimal > 90)) throw new Error("Latitude must be between −90 and 90 degrees.");
      if (type === "lon" && (decimal < -180 || decimal > 180)) throw new Error("Longitude must be between −180 and 180 degrees.");
      var hemisphere = type === "lat" ? (decimal < 0 ? "S" : "N") : (decimal < 0 ? "W" : "E");
      var abs = Math.abs(decimal);
      var degrees = Math.floor(abs);
      var minutesFloat = (abs - degrees) * 60;
      var minutes = Math.floor(minutesFloat);
      var seconds = fmt((minutesFloat - minutes) * 60);
      if (seconds >= 60) { seconds = 0; minutes += 1; }
      if (minutes >= 60) { minutes = 0; degrees += 1; }
      var text = degrees + "° " + minutes + "' " + seconds + "\" " + hemisphere;
      var steps = [
        "Take the whole degrees from " + fmt(decimal) + ": " + degrees + "°.",
        "Multiply the decimal part by 60: " + fmt(abs - degrees) + " × 60 = " + fmt(minutesFloat) + " — the whole part is " + minutes + " minutes.",
        "Multiply the leftover decimal minutes by 60: " + fmt(minutesFloat - minutes) + " × 60 = " + seconds + " seconds.",
        "The sign gives the hemisphere: " + (decimal < 0 ? "negative, so " : "positive (or zero), so ") + hemisphere + ". Result: " + text + "."
      ];
      return { degrees: degrees, minutes: minutes, seconds: seconds, hemisphere: hemisphere, text: text, steps: steps };
    },
    toDecimal: function (degrees, minutes, seconds, hemisphere) {
      degrees = num(degrees, "degrees");
      minutes = num(minutes, "minutes");
      seconds = num(seconds, "seconds");
      var hemi = String(hemisphere == null ? "" : hemisphere).trim().toUpperCase();
      if (["N", "S", "E", "W"].indexOf(hemi) === -1) throw new Error("Choose a hemisphere: N, S, E or W.");
      if (degrees < 0 || degrees > 180) throw new Error("Degrees must be between 0 and 180.");
      if ((hemi === "N" || hemi === "S") && degrees > 90) throw new Error("Latitude degrees cannot be more than 90.");
      if (minutes < 0 || minutes >= 60) throw new Error("Minutes must be 0 or more and less than 60.");
      if (seconds < 0 || seconds >= 60) throw new Error("Seconds must be 0 or more and less than 60.");
      var sign = (hemi === "S" || hemi === "W") ? -1 : 1;
      var decimal = fmt(sign * (degrees + minutes / 60 + seconds / 3600));
      var steps = [
        "Decimal degrees = degrees + minutes ÷ 60 + seconds ÷ 3600.",
        "= " + fmt(degrees) + " + " + fmt(minutes) + " ÷ 60 + " + fmt(seconds) + " ÷ 3600 = " + fmt(degrees + minutes / 60 + seconds / 3600) + ".",
        hemi === "S" || hemi === "W" ? "Hemisphere " + hemi + " is negative, so the decimal coordinate is " + decimal + "." : "Hemisphere " + hemi + " is positive, so the decimal coordinate is " + decimal + "."
      ];
      return { decimal: decimal, steps: steps };
    }
  };

  /* ================= 11. Photosynthesis ================= */
  // Molar masses from C 12.011, H 1.008, O 15.999.
  var MOLAR = {
    co2: fmt(12.011 + 2 * 15.999),          // 44.009
    h2o: fmt(2 * 1.008 + 15.999),           // 18.015
    glucose: fmt(6 * 12.011 + 12 * 1.008 + 6 * 15.999), // 180.156
    o2: fmt(2 * 15.999)                     // 31.998
  };
  var photosynthesis = function (co2Moles) {
    co2Moles = num(co2Moles, "moles of carbon dioxide");
    if (co2Moles <= 0) throw new Error("The amount of carbon dioxide must be more than 0 moles.");
    var co2 = fmt(co2Moles), h2o = fmt(co2Moles), glucose = fmt(co2Moles / 6), o2 = fmt(co2Moles);
    var masses = {
      co2: fmt(co2 * MOLAR.co2),
      h2o: fmt(h2o * MOLAR.h2o),
      glucose: fmt(glucose * MOLAR.glucose),
      o2: fmt(o2 * MOLAR.o2)
    };
    var atomCheck = {
      C: { "in": fmt(co2 * 1), out: fmt(glucose * 6) },
      H: { "in": fmt(h2o * 2), out: fmt(glucose * 12) },
      O: { "in": fmt(co2 * 2 + h2o * 1), out: fmt(glucose * 6 + o2 * 2) }
    };
    var balanced = atomCheck.C["in"] === atomCheck.C.out && atomCheck.H["in"] === atomCheck.H.out && atomCheck.O["in"] === atomCheck.O.out;
    var steps = [
      "The equation 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂ has the mole ratio 6 : 6 : 1 : 6.",
      "With " + co2 + " mol of CO₂, the scale factor is " + co2 + " ÷ 6 = " + glucose + ", so glucose = " + glucose + " mol, water = " + h2o + " mol and oxygen = " + o2 + " mol.",
      "Masses use molar masses CO₂ 44.009 g/mol, H₂O 18.015 g/mol, C₆H₁₂O₆ 180.156 g/mol, O₂ 31.998 g/mol: glucose mass = " + glucose + " × 180.156 = " + masses.glucose + " g; CO₂ mass = " + co2 + " × 44.009 = " + masses.co2 + " g.",
      "Atom check — carbon: in " + atomCheck.C["in"] + ", out " + atomCheck.C.out + "; hydrogen: in " + atomCheck.H["in"] + ", out " + atomCheck.H.out + "; oxygen: in " + atomCheck.O["in"] + ", out " + atomCheck.O.out + ". Atoms in = atoms out, so the equation is balanced: " + balanced + "."
    ];
    return { co2: co2, h2o: h2o, glucose: glucose, o2: o2, masses: masses, atomCheck: atomCheck, balanced: balanced, steps: steps };
  };

  /* ================= renders ================= */

  /* 1. Punnett Square Generator */
  TK.register("punnett-square-generator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Parent A genotype</span><input type="text" class="f-a" value="Aa"></label>' +
      '<label class="fld"><span>Parent B genotype</span><input type="text" class="f-b" value="Aa"></label>' +
      '<p class="note">One or two genes (Aa or AaBb). Capital letters are dominant alleles, small letters recessive. Maximum 2 genes.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function countsText(counts) {
      return Object.keys(counts).map(function (k) { return k + " × " + counts[k]; }).join(", ");
    }
    function update() {
      try {
        var r = punnett(txt(wrap, "f-a"), txt(wrap, "f-b"));
        var table = '<table class="data-table"><thead><tr><th></th>' + r.gametesB.map(function (g) { return "<th>" + TK.esc(g) + "</th>"; }).join("") + "</tr></thead><tbody>" +
          r.grid.map(function (row, i) {
            return "<tr><th>" + TK.esc(r.gametesA[i]) + "</th>" + row.map(function (cell) { return "<td>" + TK.esc(cell) + "</td>"; }).join("") + "</tr>";
          }).join("") + "</tbody></table>";
        out.innerHTML = table + statGrid([["Genotype counts", countsText(r.genotypeCounts)], ["Phenotype counts", countsText(r.phenotypeCounts)]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, punnett);

  /* 2. DNA Base Complement Finder */
  TK.register("dna-base-complement-finder", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>DNA sequence</span><input type="text" class="f-seq" value="ATGC"></label>' +
      '<p class="note">A pairs with T and C pairs with G. Only the bases A, C, G and T are accepted.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = dnaAnalyse(txt(wrap, "f-seq"));
        out.innerHTML = statGrid([
          ["Complement", r.complement], ["Reverse complement", r.reverseComplement],
          ["Length (bases)", r.length], ["GC %", r.gcPercent + "%"],
          ["A", r.counts.A], ["T", r.counts.T], ["G", r.counts.G], ["C", r.counts.C]
        ]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, dnaAnalyse);

  /* 3. Codon Table Lookup */
  TK.register("codon-table-lookup", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Mode</span><select class="f-mode"><option value="codon" selected>Look up one codon</option><option value="translate">Translate a whole mRNA sequence</option></select></label>' +
      '<label class="fld"><span>Codon or mRNA sequence</span><input type="text" class="f-in" value="AUG"></label>' +
      '<p class="note">Uses the standard genetic code. AUG is the start codon; UAA, UAG and UGA are stop codons. T is accepted and read as U.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var mode = txt(wrap, "f-mode");
        if (mode === "translate") {
          var t = codonLogic.translate(txt(wrap, "f-in"));
          out.innerHTML = statGrid([["Amino acids", t.aminoAcids.join(" – ")], ["Codons", t.codons.join(", ")], ["Stopped at codon index", t.stoppedAt < 0 ? "no stop codon" : t.stoppedAt]]) + working(t.steps);
        } else {
          var r = codonLogic.codon(txt(wrap, "f-in"));
          out.innerHTML = statGrid([["Codon", r.codon], ["Amino acid", r.aminoAcid], ["Short name", r.abbr3], ["One-letter code", r.abbr1], ["Start codon?", r.isStart ? "Yes" : "No"], ["Stop codon?", r.isStop ? "Yes" : "No"]]) + working(r.steps);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, codonLogic);

  /* 4. BMI for Children and Teens Calculator */
  TK.register("bmi-for-children-and-teens-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Weight (kg)</span><input type="number" class="f-w" value="37.35" step="any"></label>' +
      '<label class="fld"><span>Height (cm)</span><input type="number" class="f-h" value="150" step="any"></label>' +
      '<label class="fld"><span>Age (years, 2 to 19)</span><input type="number" class="f-age" value="10" step="any"></label>' +
      '<label class="fld"><span>Sex</span><select class="f-sex"><option value="boy" selected>Boy</option><option value="girl">Girl</option></select></label>' +
      '<p class="note">Method: BMI = kg ÷ m², then a BMI-for-age percentile from the CDC LMS formula using the CDC bmiagerev row for the nearest whole year (no interpolation). The L, M and S values are the real CDC growth-chart parameters for that age and sex. Percentiles are still approximate — whole-year rows, not exact age in months — so this is for school projects and learning, not a medical assessment. For a clinical result use the official CDC charts or a doctor.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = childBMI(val(wrap, "f-w"), val(wrap, "f-h"), val(wrap, "f-age"), txt(wrap, "f-sex"));
        out.innerHTML = statGrid([["BMI", r.bmi + " kg/m²"], ["z-score", r.zScore], ["Percentile", r.percentile.toFixed(1)], ["Category", r.category]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, childBMI);

  /* 5. Heart Rate Zone Calculator */
  TK.register("heart-rate-zone-calculator-science", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Method</span><select class="f-mode"><option value="zones" selected>Max HR zones (220 − age)</option><option value="karvonen">Karvonen (uses resting heart rate)</option></select></label>' +
      '<label class="fld"><span>Age (years)</span><input type="number" class="f-age" value="20" step="any"></label>' +
      '<label class="fld"><span>Resting heart rate (bpm, Karvonen only)</span><input type="number" class="f-rest" value="60" step="any"></label>' +
      '<p class="note">220 − age is the classic school estimate; a real maximum varies by roughly ±10 bpm from person to person.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var mode = txt(wrap, "f-mode");
        var r = mode === "karvonen" ? heartLogic.karvonen(val(wrap, "f-age"), val(wrap, "f-rest")) : heartLogic.zones(val(wrap, "f-age"));
        var pairs = [["Max HR", Math.round(r.maxHR) + " bpm"]];
        if (r.heartRateReserve != null) pairs.push(["Heart rate reserve", Math.round(r.heartRateReserve) + " bpm"]);
        r.zones.forEach(function (z) { pairs.push([z.name, Math.round(z.low) + "–" + Math.round(z.high) + " bpm"]); });
        out.innerHTML = statGrid(pairs) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, heartLogic);

  /* 6. Population Growth Calculator */
  TK.register("population-growth-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Mode</span><select class="f-mode"><option value="growth" selected>Future population size</option><option value="doubling">Doubling time</option></select></label>' +
      '<label class="fld"><span>Starting population P₀</span><input type="number" class="f-p0" value="1000" step="any"></label>' +
      '<label class="fld"><span>Growth rate (% per year)</span><input type="number" class="f-rate" value="5" step="any"></label>' +
      '<label class="fld"><span>Years</span><input type="number" class="f-years" value="10" step="any"></label>' +
      '<p class="note">Exponential growth assumes unlimited resources — real populations level off as food and space run short (logistic growth).</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        if (txt(wrap, "f-mode") === "doubling") {
          var d = populationLogic.doublingTime(val(wrap, "f-rate"));
          out.innerHTML = statGrid([["Doubling time (years)", d.doublingTime]]) + working(d.steps);
        } else {
          var r = populationLogic.growth(val(wrap, "f-p0"), val(wrap, "f-rate"), val(wrap, "f-years"));
          out.innerHTML = statGrid([["Final population", r.final], ["Increase", r.increase]]) + working(r.steps);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, populationLogic);

  /* 7. Carbon Footprint Estimator */
  TK.register("carbon-footprint-estimator-student", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Electricity use (kWh per month)</span><input type="number" class="f-elec" value="100" step="any" min="0"></label>' +
      '<label class="fld"><span>Petrol car travel (km per month)</span><input type="number" class="f-car" value="100" step="any" min="0"></label>' +
      '<label class="fld"><span>Bus travel (km per month)</span><input type="number" class="f-bus" value="50" step="any" min="0"></label>' +
      '<label class="fld"><span>Flights (km per year)</span><input type="number" class="f-fly" value="0" step="any" min="0"></label>' +
      '<p class="note">Emission factors: electricity 0.82 kg CO₂ per kWh (Indian grid average); petrol car 0.19 kg CO₂ per km; bus 0.10 kg CO₂ per passenger-km; flights 0.15 kg CO₂ per passenger-km. Typical school-project factors, based on published DEFRA/CEA-style averages — your real footprint will differ.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = carbonFootprint({
          electricityKwhPerMonth: val(wrap, "f-elec"),
          carKmPerMonth: val(wrap, "f-car"),
          busKmPerMonth: val(wrap, "f-bus"),
          flightKmPerYear: val(wrap, "f-fly")
        });
        out.innerHTML = statGrid([
          ["Electricity (kg/year)", r.perSource.electricity], ["Car (kg/year)", r.perSource.car],
          ["Bus (kg/year)", r.perSource.bus], ["Flights (kg/year)", r.perSource.flights],
          ["Total (kg/year)", r.totalKgPerYear], ["Total (tonnes/year)", r.totalTonnesPerYear]
        ]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, carbonFootprint);

  /* 8. Water Cycle Diagram Label Maker */
  TK.register("water-cycle-diagram-label-maker", function (root) {
    var r = waterWorksheet();
    function marker(x, y, n) {
      return '<g><circle cx="' + x + '" cy="' + y + '" r="11" fill="#ffffff" stroke="#1d6fb8" stroke-width="2"/><text x="' + x + '" y="' + (y + 4) + '" text-anchor="middle" font-size="12" font-weight="bold" fill="#1d6fb8">' + n + "</text></g>";
    }
    var svg = '<svg viewBox="0 0 400 230" role="img" aria-label="Water cycle diagram with numbered stages 1 to 6" style="max-width:100%;height:auto;background:#eaf5fd;border:1px solid #bcd9ef;border-radius:8px">' +
      '<circle cx="52" cy="38" r="20" fill="#ffd94d" stroke="#e0a800" stroke-width="2"/>' +
      '<ellipse cx="272" cy="42" rx="52" ry="17" fill="#ffffff" stroke="#9db8cc" stroke-width="1.5"/>' +
      '<ellipse cx="302" cy="34" rx="34" ry="14" fill="#ffffff" stroke="#9db8cc" stroke-width="1.5"/>' +
      '<polygon points="90,190 190,84 290,190" fill="#8a9a5b"/>' +
      '<polygon points="168,106 190,84 212,106 200,100 190,110 180,100" fill="#ffffff"/>' +
      '<rect x="0" y="190" width="400" height="40" fill="#3d8bc2"/>' +
      '<path d="M120 178 C150 150 170 140 205 118" fill="none" stroke="#1d6fb8" stroke-width="2" stroke-dasharray="5 4" marker-end="url(#wcArrow)"/>' +
      '<path d="M286 62 C282 84 278 100 274 118" fill="none" stroke="#1d6fb8" stroke-width="2" marker-end="url(#wcArrow)"/>' +
      '<path d="M236 196 C280 186 320 184 356 192" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="5 4" marker-end="url(#wcArrow)"/>' +
      '<defs><marker id="wcArrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0 L7 3 L0 6 Z" fill="#1d6fb8"/></marker></defs>' +
      marker(66, 168, 1) + marker(150, 96, 2) + marker(272, 66, 3) + marker(316, 108, 4) + marker(238, 182, 5) + marker(356, 210, 6) +
      "</svg>";
    var list = r.stages.map(function (s) { return "<p><strong>" + s.n + ". ______</strong> — " + TK.esc(s.description) + "</p>"; }).join("");
    var wrap = TK.el('<div>' + svg + list +
      '<div class="btn-row"><button type="button" class="btn primary act-print">Print worksheet</button>' +
      '<button type="button" class="btn ghost act-dl-blanks">Download worksheet .txt</button>' +
      '<button type="button" class="btn ghost act-dl-key">Download answer key .txt</button></div>' +
      '<details><summary>Answer key — teacher\'s copy</summary><pre>' + TK.esc(r.answerKey) + "</pre></details>" +
      "</div>");
    wrap.querySelector(".act-print").addEventListener("click", function () { window.print(); });
    wrap.querySelector(".act-dl-blanks").addEventListener("click", function () { TK.downloadText(r.blanksText, "water-cycle-worksheet.txt"); });
    wrap.querySelector(".act-dl-key").addEventListener("click", function () { TK.downloadText(r.answerKey, "water-cycle-answer-key.txt"); });
    root.appendChild(wrap);
  }, waterWorksheet);

  /* 9. Rock Cycle Quiz Maker */
  TK.register("rock-cycle-quiz-maker", function (root) {
    var r = rockQuiz();
    var wrap = TK.el('<div>' +
      '<pre class="quiz-text">' + TK.esc(r.quizText) + "</pre>" +
      '<div class="btn-row"><button type="button" class="btn primary act-dl-quiz">Download quiz .txt</button>' +
      '<button type="button" class="btn ghost act-dl-key">Download answer key .txt</button></div>' +
      '<details><summary>Answer key — teacher\'s copy</summary><pre>' + TK.esc(r.answerKey) + "</pre></details>" +
      "</div>");
    wrap.querySelector(".act-dl-quiz").addEventListener("click", function () { TK.downloadText(r.quizText, "rock-cycle-quiz.txt"); });
    wrap.querySelector(".act-dl-key").addEventListener("click", function () { TK.downloadText(r.answerKey, "rock-cycle-answer-key.txt"); });
    root.appendChild(wrap);
  }, rockQuiz);

  /* 10. Latitude Longitude Converter */
  TK.register("latitude-longitude-converter-geography", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Mode</span><select class="f-mode"><option value="dms" selected>Decimal degrees → DMS</option><option value="decimal">DMS → decimal degrees</option></select></label>' +
      '<label class="fld"><span>Decimal degrees</span><input type="number" class="f-dec" value="28.6139" step="any"></label>' +
      '<label class="fld"><span>Coordinate type</span><select class="f-type"><option value="lat" selected>Latitude</option><option value="lon">Longitude</option></select></label>' +
      '<label class="fld"><span>Degrees</span><input type="number" class="f-d" value="28" step="any"></label>' +
      '<label class="fld"><span>Minutes</span><input type="number" class="f-m" value="36" step="any"></label>' +
      '<label class="fld"><span>Seconds</span><input type="number" class="f-s" value="50.04" step="any"></label>' +
      '<label class="fld"><span>Hemisphere</span><select class="f-hemi"><option value="N" selected>N</option><option value="S">S</option><option value="E">E</option><option value="W">W</option></select></label>' +
      '<p class="note">The decimal example, 28.6139, is the latitude of New Delhi. Latitude runs from −90 to 90, longitude from −180 to 180; minutes and seconds are always less than 60.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        if (txt(wrap, "f-mode") === "decimal") {
          var r = latLonLogic.toDecimal(val(wrap, "f-d"), val(wrap, "f-m"), val(wrap, "f-s"), txt(wrap, "f-hemi"));
          out.innerHTML = statGrid([["Decimal degrees", r.decimal]]) + working(r.steps);
        } else {
          var d = latLonLogic.toDMS(val(wrap, "f-dec"), txt(wrap, "f-type"));
          out.innerHTML = statGrid([["DMS", d.text], ["Degrees", d.degrees], ["Minutes", d.minutes], ["Seconds", d.seconds], ["Hemisphere", d.hemisphere]]) + working(d.steps);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, latLonLogic);

  /* 11. Photosynthesis Equation Explorer */
  TK.register("photosynthesis-equation-explorer", function (root) {
    var wrap = TK.el('<div>' +
      '<p class="note">6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂. Powered by sunlight; chlorophyll in leaves captures the light energy. Carbon dioxide comes from the air, water from the soil through the roots, glucose is stored by the plant, and oxygen is released into the air.</p>' +
      '<label class="fld"><span>Carbon dioxide used (moles)</span><input type="number" class="f-co2" value="6" step="any"></label>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = photosynthesis(val(wrap, "f-co2"));
        out.innerHTML = statGrid([
          ["CO₂ (mol)", r.co2], ["H₂O (mol)", r.h2o], ["Glucose (mol)", r.glucose], ["O₂ (mol)", r.o2],
          ["CO₂ mass (g)", r.masses.co2], ["H₂O mass (g)", r.masses.h2o], ["Glucose mass (g)", r.masses.glucose], ["O₂ mass (g)", r.masses.o2],
          ["Atoms balanced?", r.balanced ? "Yes" : "No"]
        ]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, photosynthesis);
})();
