// ToolKaro Batch 7 — Algebra solvers (Maths Lab).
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
  function complexStr(re, im) {
    re = fmt(re); im = fmt(im);
    if (im === 0) return String(re);
    var mag = Math.abs(im);
    var term = mag === 1 ? "i" : String(mag) + "i";
    if (re === 0) return im < 0 ? "-" + term : term;
    return String(re) + (im < 0 ? " - " : " + ") + term;
  }
  function cbrt(x) { return x < 0 ? -Math.pow(-x, 1 / 3) : Math.pow(x, 1 / 3); }
  function flipOp(op) {
    return { "<": ">", "<=": ">=", ">": "<", ">=": "<=" }[op];
  }

  var F = {
    /* 1 — quadratic(a,b,c) -> {discriminant, nature, roots, steps} */
    quadratic: function (a, b, c) {
      a = num(a, "a"); b = num(b, "b"); c = num(c, "c");
      if (a === 0 && b === 0) throw new Error("a and b cannot both be 0 — there is no equation left to solve.");
      var D = fmt(b * b - 4 * a * c);
      var steps = ["For ax² + bx + c = 0, the discriminant is D = b² − 4ac.",
        "D = (" + fmt(b) + ")² − 4 × " + fmt(a) + " × " + fmt(c) + " = " + D + "."];
      if (a === 0) {
        var lr = fmt(-c / b);
        steps.push("a = 0, so this is not a quadratic — it is the linear equation " + fmt(b) + "x + " + fmt(c) + " = 0.");
        steps.push("x = −c ÷ b = " + fmt(-c) + " ÷ " + fmt(b) + " = " + lr + ".");
        return { discriminant: D, nature: "linear", roots: [lr], steps: steps };
      }
      if (D > 0) {
        var s = Math.sqrt(D);
        var r1 = fmt((-b + s) / (2 * a)), r2 = fmt((-b - s) / (2 * a));
        steps.push("D > 0, so there are two different real roots.");
        steps.push("x = (−b ± √D) ÷ 2a = (" + fmt(-b) + " ± " + fmt(s) + ") ÷ " + fmt(2 * a) + ".");
        steps.push("x = " + r1 + " or x = " + r2 + ".");
        return { discriminant: D, nature: "two-real", roots: [r1, r2], steps: steps };
      }
      if (D === 0) {
        var rr = fmt(-b / (2 * a));
        steps.push("D = 0, so the two roots are the same (a repeated root).");
        steps.push("x = −b ÷ 2a = " + fmt(-b) + " ÷ " + fmt(2 * a) + " = " + rr + ".");
        return { discriminant: D, nature: "repeated", roots: [rr], steps: steps };
      }
      var re = -b / (2 * a), im = Math.sqrt(-D) / Math.abs(2 * a);
      var c1 = complexStr(re, im), c2 = complexStr(re, -im);
      steps.push("D < 0, so there are no real roots — the roots are a complex pair.");
      steps.push("x = (−b ± √D) ÷ 2a = (" + fmt(-b) + " ± " + fmt(Math.sqrt(-D)) + "i) ÷ " + fmt(2 * a) + ".");
      steps.push("x = " + c1 + " or x = " + c2 + ".");
      return { discriminant: D, nature: "complex", roots: [c1, c2], steps: steps };
    },

    /* 2 — linearEquation(a,b,c,d) solves a·x + b = c·x + d -> {x, note, steps} */
    linearEquation: function (a, b, c, d) {
      a = num(a, "a"); b = num(b, "b"); c = num(c, "c"); d = num(d, "d");
      var steps = ["Start with " + fmt(a) + "x + " + fmt(b) + " = " + fmt(c) + "x + " + fmt(d) + "."];
      if (a === c) {
        var note = b === d ? "infinite solutions" : "no solution";
        steps.push("The x terms are the same on both sides (" + fmt(a) + "x), so they cancel out.");
        steps.push(b === d
          ? "Both sides are then identical, so every value of x works — infinite solutions."
          : "That leaves " + fmt(b) + " = " + fmt(d) + ", which is false, so there is no solution.");
        return { x: null, note: note, steps: steps };
      }
      var x = fmt((d - b) / (a - c));
      steps.push("Move the x terms to one side and the numbers to the other: (" + fmt(a) + " − " + fmt(c) + ")x = " + fmt(d) + " − " + fmt(b) + ".");
      steps.push(fmt(a - c) + "x = " + fmt(d - b) + ".");
      steps.push("x = " + fmt(d - b) + " ÷ " + fmt(a - c) + " = " + x + ".");
      return { x: x, note: null, steps: steps };
    },

    /* 3 — simultaneous2(a1,b1,c1,a2,b2,c2) -> {x, y, determinant, note, steps} */
    simultaneous2: function (a1, b1, c1, a2, b2, c2) {
      a1 = num(a1, "a1"); b1 = num(b1, "b1"); c1 = num(c1, "c1");
      a2 = num(a2, "a2"); b2 = num(b2, "b2"); c2 = num(c2, "c2");
      var det = fmt(a1 * b2 - a2 * b1);
      var steps = ["Equations: " + fmt(a1) + "x + " + fmt(b1) + "y = " + fmt(c1) + " and " + fmt(a2) + "x + " + fmt(b2) + "y = " + fmt(c2) + ".",
        "Determinant D = a1·b2 − a2·b1 = " + fmt(a1) + " × " + fmt(b2) + " − " + fmt(a2) + " × " + fmt(b1) + " = " + det + "."];
      if (det === 0) {
        // Audit D11: D = 0 covers two different cases — tell them apart by
        // checking whether the constants are in the same proportion as the
        // coefficients (same line → infinitely many) or not (parallel).
        var dx = fmt(c1 * b2 - c2 * b1), dy = fmt(a1 * c2 - a2 * c1);
        if (dx === 0 && dy === 0) {
          steps.push("D = 0, and Dx = Dy = 0 too, so the second equation is just a multiple of the first — both equations describe the SAME line.");
          steps.push("Every point on that line satisfies both equations, so there are infinitely many solutions.");
          return { x: null, y: null, determinant: det, note: "infinitely many solutions", steps: steps };
        }
        steps.push("D = 0 but Dx = " + dx + " and Dy = " + dy + " are not both 0, so the lines are parallel and distinct — they never meet.");
        steps.push("There is no solution: no pair (x, y) can satisfy both equations at once.");
        return { x: null, y: null, determinant: det, note: "no solution", steps: steps };
      }
      var x = fmt((c1 * b2 - c2 * b1) / det), y = fmt((a1 * c2 - a2 * c1) / det);
      steps.push("By Cramer's rule, x = (c1·b2 − c2·b1) ÷ D = " + fmt(c1 * b2 - c2 * b1) + " ÷ " + det + " = " + x + ".");
      steps.push("y = (a1·c2 − a2·c1) ÷ D = " + fmt(a1 * c2 - a2 * c1) + " ÷ " + det + " = " + y + ".");
      steps.push("Check: " + fmt(a1) + " × " + x + " + " + fmt(b1) + " × " + y + " = " + fmt(a1 * x + b1 * y) + ".");
      return { x: x, y: y, determinant: det, note: null, steps: steps };
    },

    /* 4 — simultaneous3(rows) -> {x, y, z, determinant, note, steps}
       rows = [[a,b,c,d],[a,b,c,d],[a,b,c,d]] for ax+by+cz=d. Cramer's rule. */
    simultaneous3: function (rows) {
      if (!Array.isArray(rows) || rows.length !== 3) throw new Error("Give three equations, each as [a, b, c, d].");
      var m = rows.map(function (row, i) {
        if (!Array.isArray(row) || row.length !== 4) throw new Error("Equation " + (i + 1) + " needs four numbers: a, b, c and d.");
        return row.map(function (v, j) { return num(v, "equation " + (i + 1) + " value " + (j + 1)); });
      });
      function det3(t) {
        return fmt(t[0][0] * (t[1][1] * t[2][2] - t[1][2] * t[2][1])
          - t[0][1] * (t[1][0] * t[2][2] - t[1][2] * t[2][0])
          + t[0][2] * (t[1][0] * t[2][1] - t[1][1] * t[2][0]));
      }
      var base = m.map(function (r) { return [r[0], r[1], r[2]]; });
      var D = det3(base);
      function replaced(col) {
        return base.map(function (r, i) {
          var out = r.slice();
          out[col] = m[i][3];
          return out;
        });
      }
      var Dx = det3(replaced(0)), Dy = det3(replaced(1)), Dz = det3(replaced(2));
      var steps = ["Using Cramer's rule: write the coefficients as a 3×3 determinant.",
        "D (coefficient determinant) = " + D + ".",
        "Dx (replace the x column with the constants) = " + Dx + ".",
        "Dy (replace the y column with the constants) = " + Dy + ".",
        "Dz (replace the z column with the constants) = " + Dz + "."];
      if (D === 0) {
        // Audit D11: distinguish a dependent system (all of Dx, Dy, Dz are
        // also 0 → the planes share a line/plane of solutions) from an
        // inconsistent one (no solution at all).
        if (Dx === 0 && Dy === 0 && Dz === 0) {
          steps.push("D = 0 and Dx = Dy = Dz = 0 as well, so the equations are dependent — they do not pin down a single point.");
          steps.push("There are infinitely many solutions: the three planes share a whole line (or are the same plane), so x, y and z cannot be fixed uniquely.");
          return { x: null, y: null, z: null, determinant: D, note: "infinitely many solutions", steps: steps };
        }
        steps.push("D = 0 but at least one of Dx, Dy, Dz is not 0, so the system is inconsistent — the planes have no point in common.");
        steps.push("There is no solution: no triple (x, y, z) satisfies all three equations at once.");
        return { x: null, y: null, z: null, determinant: D, note: "no solution", steps: steps };
      }
      var x = fmt(Dx / D), y = fmt(Dy / D), z = fmt(Dz / D);
      steps.push("x = Dx ÷ D = " + Dx + " ÷ " + D + " = " + x + ".");
      steps.push("y = Dy ÷ D = " + Dy + " ÷ " + D + " = " + y + ".");
      steps.push("z = Dz ÷ D = " + Dz + " ÷ " + D + " = " + z + ".");
      return { x: x, y: y, z: z, determinant: D, note: null, steps: steps };
    },

    /* 5 — cubic(a,b,c,d) -> {roots, steps}
       Depress the cubic, then Cardano (one real root) or the trigonometric
       method (three real roots); deflate and solve the leftover quadratic. */
    cubic: function (a, b, c, d) {
      a = num(a, "a"); b = num(b, "b"); c = num(c, "c"); d = num(d, "d");
      if (a === 0) throw new Error("a cannot be 0 for a cubic — use the quadratic equation solver instead.");
      var A = b / a, B = c / a, C = d / a;
      var p = B - A * A / 3;
      var q = 2 * A * A * A / 27 - A * B / 3 + C;
      var disc = (q / 2) * (q / 2) + (p / 3) * (p / 3) * (p / 3);
      var shift = A / 3;
      var steps = ["Divide through by a = " + fmt(a) + ": x³ + " + fmt(A) + "x² + " + fmt(B) + "x + " + fmt(C) + " = 0.",
        "Depress the cubic with x = t − A/3, giving t³ + pt + q = 0 where p = " + fmt(p) + " and q = " + fmt(q) + ".",
        "Cardano discriminant (q/2)² + (p/3)³ = " + fmt(disc) + "."];
      var roots;
      if (disc > 1e-12) {
        var sq = Math.sqrt(disc);
        var t = cbrt(-q / 2 + sq) + cbrt(-q / 2 - sq);
        var root1 = t - shift;
        steps.push("The discriminant is positive, so there is one real root — Cardano's formula gives t = " + fmt(t) + ", so x = t − A/3 = " + fmt(root1) + ".");
        // Synthetic division of ax³+bx²+cx+d by (x − root1).
        var qb = b + a * root1, qc = c + qb * root1;
        steps.push("Divide the cubic by (x − " + fmt(root1) + ") using synthetic division, leaving the quadratic " + fmt(a) + "x² + " + fmt(qb) + "x + " + fmt(qc) + " = 0.");
        var qd = qb * qb - 4 * a * qc;
        roots = [fmt(root1)];
        if (qd >= 0) {
          var s2 = Math.sqrt(qd);
          roots.push(fmt((-qb + s2) / (2 * a)), fmt((-qb - s2) / (2 * a)));
          steps.push("The quadratic has discriminant " + fmt(qd) + ", giving the other two real roots.");
        } else {
          var re2 = -qb / (2 * a), im2 = Math.sqrt(-qd) / Math.abs(2 * a);
          roots.push(complexStr(re2, im2), complexStr(re2, -im2));
          steps.push("The quadratic has discriminant " + fmt(qd) + " (negative), giving a complex pair of roots.");
        }
      } else if (p < 0) {
        var arg = (3 * q) / (2 * p) * Math.sqrt(-3 / p);
        arg = Math.max(-1, Math.min(1, arg));
        var theta = Math.acos(arg) / 3, amp = 2 * Math.sqrt(-p / 3);
        roots = [];
        for (var k = 0; k < 3; k++) {
          roots.push(fmt(amp * Math.cos(theta - 2 * Math.PI * k / 3) - shift));
        }
        steps.push("The discriminant is not positive and p < 0, so there are three real roots — the trigonometric method gives t = 2√(−p/3)·cos(θ/3 − 2πk/3) for k = 0, 1, 2, then x = t − A/3.");
        steps.push("That gives x = " + roots.join(", ") + ".");
      } else {
        // p >= 0 and disc <= 0 can only happen at p = q = 0: a triple root.
        var triple = fmt(-shift);
        roots = [triple, triple, triple];
        steps.push("Here p = 0 and q = 0, so all three roots are the same: x = −A/3 = " + triple + ".");
      }
      roots = roots.map(function (r) { return typeof r === "number" ? fmt(r) : r; });
      return { roots: roots, steps: steps };
    },

    /* 6 — inequality(a,b,op,c) solves a·x + b (op) c -> {boundary, solution, steps} */
    inequality: function (a, b, op, c) {
      a = num(a, "a"); b = num(b, "b"); c = num(c, "c");
      op = String(op == null ? "" : op).trim();
      if (["<", "<=", ">", ">="].indexOf(op) === -1) throw new Error("Choose an inequality sign: <, <=, > or >=.");
      var steps = ["Start with " + fmt(a) + "x + " + fmt(b) + " " + op + " " + fmt(c) + "."];
      if (a === 0) {
        var truth = op === "<" ? b < c : op === "<=" ? b <= c : op === ">" ? b > c : b >= c;
        var sol = truth ? "true for all x" : "no solution";
        steps.push("a = 0, so the x term disappears and the statement becomes " + fmt(b) + " " + op + " " + fmt(c) + ", which is " + (truth ? "true" : "false") + ".");
        steps.push(truth ? "So the inequality is true for all x." : "So the inequality has no solution.");
        return { boundary: null, solution: sol, steps: steps };
      }
      var boundary = fmt((c - b) / a);
      steps.push("Take " + fmt(b) + " from both sides: " + fmt(a) + "x " + op + " " + fmt(c - b) + ".");
      var finalOp = op;
      if (a < 0) {
        finalOp = flipOp(op);
        steps.push("Divide both sides by " + fmt(a) + ". Dividing by a negative number flips the inequality sign, so " + op + " becomes " + finalOp + ".");
      } else {
        steps.push("Divide both sides by " + fmt(a) + " (positive, so the inequality sign stays the same).");
      }
      var solution = "x " + finalOp + " " + boundary;
      steps.push("That gives " + solution + ".");
      return { boundary: boundary, solution: solution, steps: steps };
    },

    /* 7 — logRules(base, value) -> {result, ln, log10, steps} */
    logRules: function (base, value) {
      base = num(base, "base"); value = num(value, "value");
      if (base <= 0 || base === 1) throw new Error("The base must be more than 0 and not equal to 1.");
      if (value <= 0) throw new Error("You can only take the log of a positive number.");
      var result = fmt(Math.log(value) / Math.log(base));
      var ln = fmt(Math.log(value)), log10 = fmt(Math.log10(value));
      var steps = [
        "Change of base: log base " + fmt(base) + " of " + fmt(value) + " = ln(" + fmt(value) + ") ÷ ln(" + fmt(base) + ") = " + ln + " ÷ " + fmt(Math.log(base)) + " = " + result + ".",
        "Natural log: ln(" + fmt(value) + ") = log base e of " + fmt(value) + " = " + ln + ".",
        "Common log: log₁₀(" + fmt(value) + ") = " + log10 + ".",
        "Power rule with these numbers: log base " + fmt(base) + " of " + fmt(value) + "² = 2 × log base " + fmt(base) + " of " + fmt(value) + " = 2 × " + result + " = " + fmt(2 * result) + ".",
        "Product rule with these numbers: log base " + fmt(base) + " of (" + fmt(value) + " × " + fmt(base) + ") = log base " + fmt(base) + " of " + fmt(value) + " + log base " + fmt(base) + " of " + fmt(base) + " = " + result + " + 1 = " + fmt(result + 1) + ".",
        "Quotient rule with these numbers: log base " + fmt(base) + " of (" + fmt(value) + " ÷ " + fmt(base) + ") = log base " + fmt(base) + " of " + fmt(value) + " − log base " + fmt(base) + " of " + fmt(base) + " = " + result + " − 1 = " + fmt(result - 1) + "."
      ];
      return { result: result, ln: ln, log10: log10, steps: steps };
    },

    /* 8 — exponent(base, exponent) -> {result, steps} */
    exponent: function (base, exp) {
      base = num(base, "base"); exp = num(exp, "exponent");
      if (base === 0 && exp === 0) throw new Error("0^0 is undefined — it has no agreed value.");
      if (base === 0 && exp < 0) throw new Error("0 to a negative power is undefined — it would mean dividing by 0.");
      if (base < 0 && exp !== Math.floor(exp)) throw new Error("A negative base with a fractional exponent does not give a real number.");
      var result = fmt(Math.pow(base, exp));
      var steps = ["Work out " + fmt(base) + "^" + fmt(exp) + "."];
      if (exp === 0) steps.push("Any non-zero number to the power 0 is 1.");
      if (exp < 0) steps.push("A negative exponent means take the reciprocal: " + fmt(base) + "^" + fmt(exp) + " = 1 ÷ " + fmt(base) + "^" + fmt(-exp) + " = 1 ÷ " + fmt(Math.pow(base, -exp)) + ".");
      if (exp !== Math.floor(exp)) {
        var frac = exp - Math.floor(exp);
        // Explain the fractional part as a root when it is a simple unit fraction.
        var denom = Math.round(1 / frac);
        if (frac > 0 && Math.abs(frac * denom - 1) < 1e-9) {
          steps.push("A fractional exponent of 1/" + denom + " means take the " + (denom === 2 ? "square" : denom === 3 ? "cube" : denom + "th") + " root: the whole-number part is applied as a power and the 1/" + denom + " part as a root.");
        } else {
          steps.push("A fractional exponent combines a power and a root: a^(m/n) = the nth root of a^m.");
        }
      }
      if (Number.isInteger(exp) && exp > 1 && exp <= 12) {
        var parts = [];
        for (var i = 0; i < exp; i++) parts.push(fmt(base));
        steps.push(fmt(base) + "^" + fmt(exp) + " = " + parts.join(" × ") + ".");
      }
      steps.push("= " + result + ".");
      return { result: result, steps: steps };
    },

    /* 9 — surd(n) -> {outside, inside, steps} for integer n >= 0 */
    surd: function (n) {
      n = Number(n);
      if (!isFinite(n)) throw new Error("Enter a whole number for the surd.");
      if (n < 0) throw new Error("You cannot take the square root of a negative number here.");
      if (n !== Math.floor(n)) throw new Error("Enter a whole number (no decimals) for the surd.");
      if (n === 0) return { outside: 0, inside: 1, steps: ["√0 = 0."] };
      var outside = 1, inside = n;
      for (var i = 2; i * i <= inside; i++) {
        while (inside % (i * i) === 0) { inside = inside / (i * i); outside = outside * i; }
      }
      var steps;
      if (outside === 1) {
        steps = [n + " has no square factor bigger than 1, so √" + n + " is already in its simplest form.",
          "√" + n + " = 1√" + n + "."];
      } else if (inside === 1) {
        steps = [n + " = " + outside + "², a perfect square.",
          "√" + n + " = " + outside + " (written as " + outside + "√1)."];
      } else {
        steps = ["Look for the largest square factor of " + n + ": " + n + " = " + (outside * outside) + " × " + inside + " = " + outside + "² × " + inside + ".",
          "√" + n + " = √(" + outside + "² × " + inside + ") = " + outside + "√" + inside + ", and " + inside + " has no square factors left."];
      }
      return { outside: outside, inside: inside, steps: steps };
    },

    /* 10 — arithmeticProgression(a,d,n) -> {nthTerm, sum, terms, steps} */
    arithmeticProgression: function (a, d, n) {
      a = num(a, "first term"); d = num(d, "common difference");
      n = Number(n);
      if (!isFinite(n) || n !== Math.floor(n) || n <= 0) throw new Error("n (the number of terms) must be a positive whole number.");
      var nthTerm = fmt(a + (n - 1) * d);
      var sum = fmt(n / 2 * (2 * a + (n - 1) * d));
      var terms = [];
      for (var i = 0; i < Math.min(n, 10); i++) terms.push(fmt(a + i * d));
      var steps = ["nth term: aₙ = a + (n − 1)d = " + fmt(a) + " + (" + n + " − 1) × " + fmt(d) + " = " + nthTerm + ".",
        "Sum: Sₙ = n/2 × (2a + (n − 1)d) = " + n + "/2 × (2 × " + fmt(a) + " + " + (n - 1) + " × " + fmt(d) + ") = " + sum + ".",
        "First terms: " + terms.join(", ") + (n > 10 ? ", …" : "") + "."];
      return { nthTerm: nthTerm, sum: sum, terms: terms, steps: steps };
    },

    /* 11 — geometricProgression(a,r,n) -> {nthTerm, sum, terms, steps} */
    geometricProgression: function (a, r, n) {
      a = num(a, "first term"); r = num(r, "common ratio");
      n = Number(n);
      if (!isFinite(n) || n !== Math.floor(n) || n <= 0) throw new Error("n (the number of terms) must be a positive whole number.");
      var nthTerm = fmt(a * Math.pow(r, n - 1));
      var sum = r === 1 ? fmt(n * a) : fmt(a * (Math.pow(r, n) - 1) / (r - 1));
      var terms = [];
      for (var i = 0; i < Math.min(n, 10); i++) terms.push(fmt(a * Math.pow(r, i)));
      var steps = ["nth term: aₙ = a × r^(n−1) = " + fmt(a) + " × " + fmt(r) + "^" + (n - 1) + " = " + nthTerm + "."];
      if (r === 1) steps.push("Sum: the ratio is 1, so every term is " + fmt(a) + " and Sₙ = n × a = " + n + " × " + fmt(a) + " = " + sum + ".");
      else steps.push("Sum: Sₙ = a(rⁿ − 1) ÷ (r − 1) = " + fmt(a) + " × (" + fmt(r) + "^" + n + " − 1) ÷ (" + fmt(r) + " − 1) = " + sum + ".");
      steps.push("First terms: " + terms.join(", ") + (n > 10 ? ", …" : "") + ".");
      return { nthTerm: nthTerm, sum: sum, terms: terms, steps: steps };
    },

    /* 12 — polynomialRemainder(coeffs, r) -> {remainder, quotient, steps}
       Synthetic division by (x − r); coeffs are highest degree first. */
    polynomialRemainder: function (coeffs, r) {
      if (!Array.isArray(coeffs) || coeffs.length === 0) throw new Error("Give the polynomial coefficients, highest degree first.");
      var cs = coeffs.map(function (v, i) { return num(v, "coefficient " + (i + 1)); });
      r = num(r, "r");
      var steps = ["By the Remainder Theorem, the remainder when f(x) is divided by (x − " + fmt(r) + ") is f(" + fmt(r) + ").",
        "Synthetic division with r = " + fmt(r) + ": bring down the first coefficient, " + fmt(cs[0]) + "."];
      var work = [cs[0]], quotient = [cs[0]];
      for (var i = 1; i < cs.length; i++) {
        var add = fmt(work[i - 1] * r);
        var next = fmt(cs[i] + work[i - 1] * r);
        steps.push("Multiply " + fmt(work[i - 1]) + " × " + fmt(r) + " = " + add + ", then add to the next coefficient: " + fmt(cs[i]) + " + " + add + " = " + next + ".");
        work.push(next);
        if (i < cs.length - 1) quotient.push(next);
      }
      var remainder = cs.length === 1 ? fmt(cs[0]) : fmt(work[work.length - 1]);
      if (cs.length === 1) quotient = [];
      else quotient = work.slice(0, work.length - 1).map(fmt);
      steps.push("The last number is the remainder: " + remainder + ". The numbers before it are the quotient coefficients: " + (quotient.length ? quotient.join(", ") : "none (constant polynomial)") + ".");
      if (remainder === 0) steps.push("Remainder is 0, so by the Factor Theorem (x − " + fmt(r) + ") is a factor of f(x).");
      return { remainder: remainder, quotient: quotient, steps: steps };
    }
  };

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

  /* ================= 1. Quadratic Equation Solver ================= */
  TK.register("quadratic-equation-solver", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>a (x² coefficient)</span><input type="number" class="f-a" value="1" step="any"></label>' +
      '<label class="fld"><span>b (x coefficient)</span><input type="number" class="f-b" value="-5" step="any"></label>' +
      '<label class="fld"><span>c (constant)</span><input type="number" class="f-c" value="6" step="any"></label>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.quadratic(val(wrap, "f-a"), val(wrap, "f-b"), val(wrap, "f-c"));
        var natureLabel = { "two-real": "Two real roots", "repeated": "Repeated root", "complex": "Complex roots", "linear": "Linear (a = 0)" }[r.nature];
        out.innerHTML = statGrid([["Roots", r.roots.join(", ")], ["Discriminant", r.discriminant], ["Nature", natureLabel]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.quadratic);

  /* ================= 2. Linear Equation Solver ================= */
  TK.register("linear-equation-solver", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>a (x coefficient, left side)</span><input type="number" class="f-a" value="2" step="any"></label>' +
      '<label class="fld"><span>b (constant, left side)</span><input type="number" class="f-b" value="3" step="any"></label>' +
      '<label class="fld"><span>c (x coefficient, right side)</span><input type="number" class="f-c" value="0" step="any"></label>' +
      '<label class="fld"><span>d (constant, right side)</span><input type="number" class="f-d" value="11" step="any"></label>' +
      '<p class="note">Solves a·x + b = c·x + d.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.linearEquation(val(wrap, "f-a"), val(wrap, "f-b"), val(wrap, "f-c"), val(wrap, "f-d"));
        out.innerHTML = statGrid([["x", r.x === null ? r.note : r.x]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.linearEquation);

  /* ================= 3. Simultaneous Equations — Two Variables ================= */
  TK.register("simultaneous-equations-two-variable", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Equation 1 — a1 (x coefficient)</span><input type="number" class="f-a1" value="1" step="any"></label>' +
      '<label class="fld"><span>Equation 1 — b1 (y coefficient)</span><input type="number" class="f-b1" value="1" step="any"></label>' +
      '<label class="fld"><span>Equation 1 — c1 (constant)</span><input type="number" class="f-c1" value="5" step="any"></label>' +
      '<label class="fld"><span>Equation 2 — a2 (x coefficient)</span><input type="number" class="f-a2" value="1" step="any"></label>' +
      '<label class="fld"><span>Equation 2 — b2 (y coefficient)</span><input type="number" class="f-b2" value="-1" step="any"></label>' +
      '<label class="fld"><span>Equation 2 — c2 (constant)</span><input type="number" class="f-c2" value="1" step="any"></label>' +
      '<p class="note">Solves a1x + b1y = c1 and a2x + b2y = c2.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.simultaneous2(val(wrap, "f-a1"), val(wrap, "f-b1"), val(wrap, "f-c1"), val(wrap, "f-a2"), val(wrap, "f-b2"), val(wrap, "f-c2"));
        out.innerHTML = statGrid([["x", r.x === null ? r.note : r.x], ["y", r.y === null ? "—" : r.y], ["Determinant", r.determinant]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.simultaneous2);

  /* ================= 4. Simultaneous Equations — Three Variables ================= */
  TK.register("simultaneous-equations-three-variable", function (root) {
    function eq(n, a, b, c, d) {
      return '<label class="fld"><span>Equation ' + n + ' — a (x coefficient)</span><input type="number" class="f-a' + n + '" value="' + a + '" step="any"></label>' +
        '<label class="fld"><span>Equation ' + n + ' — b (y coefficient)</span><input type="number" class="f-b' + n + '" value="' + b + '" step="any"></label>' +
        '<label class="fld"><span>Equation ' + n + ' — c (z coefficient)</span><input type="number" class="f-c' + n + '" value="' + c + '" step="any"></label>' +
        '<label class="fld"><span>Equation ' + n + ' — d (constant)</span><input type="number" class="f-d' + n + '" value="' + d + '" step="any"></label>';
    }
    var wrap = TK.el('<div>' + eq(1, 1, 1, 1, 6) + eq(2, 2, -1, 1, 3) + eq(3, 1, 2, -1, 2) +
      '<p class="note">Solves three equations of the form ax + by + cz = d using Cramer\'s rule.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var rows = [1, 2, 3].map(function (n) {
          return [val(wrap, "f-a" + n), val(wrap, "f-b" + n), val(wrap, "f-c" + n), val(wrap, "f-d" + n)];
        });
        var r = F.simultaneous3(rows);
        out.innerHTML = statGrid([["x", r.x === null ? r.note : r.x], ["y", r.y === null ? "—" : r.y], ["z", r.z === null ? "—" : r.z], ["Determinant D", r.determinant]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.simultaneous3);

  /* ================= 5. Cubic Equation Solver ================= */
  TK.register("cubic-equation-solver", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>a (x³ coefficient)</span><input type="number" class="f-a" value="1" step="any"></label>' +
      '<label class="fld"><span>b (x² coefficient)</span><input type="number" class="f-b" value="-6" step="any"></label>' +
      '<label class="fld"><span>c (x coefficient)</span><input type="number" class="f-c" value="11" step="any"></label>' +
      '<label class="fld"><span>d (constant)</span><input type="number" class="f-d" value="-6" step="any"></label>' +
      '<p class="note">Method: the cubic is depressed, then solved with Cardano\'s formula when there is one real root, or the trigonometric method when there are three real roots; the remaining quadratic is found by synthetic division.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.cubic(val(wrap, "f-a"), val(wrap, "f-b"), val(wrap, "f-c"), val(wrap, "f-d"));
        out.innerHTML = statGrid([["Roots", r.roots.join(", ")]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.cubic);

  /* ================= 6. Inequality Solver ================= */
  TK.register("inequality-solver", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>a (x coefficient)</span><input type="number" class="f-a" value="2" step="any"></label>' +
      '<label class="fld"><span>b (constant)</span><input type="number" class="f-b" value="3" step="any"></label>' +
      '<label class="fld"><span>Inequality sign</span><select class="f-op"><option value="<" selected>&lt;</option><option value="<=">&le;</option><option value=">">&gt;</option><option value=">=">&ge;</option></select></label>' +
      '<label class="fld"><span>c (right-hand side)</span><input type="number" class="f-c" value="11" step="any"></label>' +
      '<p class="note">Scope: linear inequalities in one variable only (a·x + b compared with c). Quadratic and multi-variable inequalities are not covered.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.inequality(val(wrap, "f-a"), val(wrap, "f-b"), wrap.querySelector(".f-op").value, val(wrap, "f-c"));
        out.innerHTML = statGrid([["Solution", r.solution], ["Boundary", r.boundary === null ? "—" : r.boundary]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.inequality);

  /* ================= 7. Log Rules Worksheet ================= */
  TK.register("log-rules-worksheet", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Base</span><input type="number" class="f-base" value="2" step="any"></label>' +
      '<label class="fld"><span>Value</span><input type="number" class="f-value" value="8" step="any"></label>' +
      '<p class="note">The four log rules: Product — log(xy) = log x + log y · Quotient — log(x/y) = log x − log y · Power — log(xⁿ) = n·log x · Change of base — log base b of x = ln x ÷ ln b. Also, log base b of b = 1.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var base = val(wrap, "f-base"), value = val(wrap, "f-value");
        var r = F.logRules(base, value);
        out.innerHTML = statGrid([["log base " + base + " of " + value, r.result], ["ln (natural log)", r.ln], ["log₁₀ (common log)", r.log10]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.logRules);

  /* ================= 8. Exponent Calculator ================= */
  TK.register("exponent-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Base</span><input type="number" class="f-base" value="2" step="any"></label>' +
      '<label class="fld"><span>Exponent (power)</span><input type="number" class="f-exp" value="10" step="any"></label>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.exponent(val(wrap, "f-base"), val(wrap, "f-exp"));
        out.innerHTML = statGrid([["Result", r.result]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.exponent);

  /* ================= 9. Surd Simplifier ================= */
  TK.register("surd-simplifier", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Number under the root (whole number, 0 or more)</span><input type="number" class="f-n" value="72" step="1" min="0"></label>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.surd(val(wrap, "f-n"));
        var label = r.outside === 0 ? "0" : r.inside === 1 ? String(r.outside) : r.outside + "√" + r.inside;
        out.innerHTML = statGrid([["Simplified", label], ["Outside the root", r.outside], ["Inside the root", r.inside]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.surd);

  /* ================= 10. Arithmetic Progression Calculator ================= */
  TK.register("arithmetic-progression-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>a (first term)</span><input type="number" class="f-a" value="2" step="any"></label>' +
      '<label class="fld"><span>d (common difference)</span><input type="number" class="f-d" value="3" step="any"></label>' +
      '<label class="fld"><span>n (number of terms)</span><input type="number" class="f-n" value="10" step="1" min="1"></label>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.arithmeticProgression(val(wrap, "f-a"), val(wrap, "f-d"), val(wrap, "f-n"));
        out.innerHTML = statGrid([["nth term", r.nthTerm], ["Sum of n terms", r.sum], ["First terms", r.terms.join(", ")]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.arithmeticProgression);

  /* ================= 11. Geometric Progression Calculator ================= */
  TK.register("geometric-progression-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>a (first term)</span><input type="number" class="f-a" value="3" step="any"></label>' +
      '<label class="fld"><span>r (common ratio)</span><input type="number" class="f-r" value="2" step="any"></label>' +
      '<label class="fld"><span>n (number of terms)</span><input type="number" class="f-n" value="6" step="1" min="1"></label>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.geometricProgression(val(wrap, "f-a"), val(wrap, "f-r"), val(wrap, "f-n"));
        out.innerHTML = statGrid([["nth term", r.nthTerm], ["Sum of n terms", r.sum], ["First terms", r.terms.join(", ")]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.geometricProgression);

  /* ================= 12. Polynomial Remainder Calculator ================= */
  TK.register("polynomial-remainder-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Coefficients (highest degree first, comma-separated)</span><input type="text" class="f-coeffs" value="1, -6, 11, -6"></label>' +
      '<label class="fld"><span>r (the divisor is x − r)</span><input type="number" class="f-r" value="1" step="any"></label>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var coeffs = wrap.querySelector(".f-coeffs").value.split(",").map(function (s) { return parseFloat(s.trim()); });
        var r = F.polynomialRemainder(coeffs, val(wrap, "f-r"));
        var pairs = [["Remainder", r.remainder], ["Quotient coefficients", r.quotient.join(", ")]];
        if (r.remainder === 0) pairs.push(["Factor Theorem", "(x − " + val(wrap, "f-r") + ") is a factor"]);
        out.innerHTML = statGrid(pairs) + working(r.steps) +
          (r.remainder === 0 ? '<p class="note">Factor Theorem: because the remainder is 0, (x − r) is a factor of this polynomial.</p>' : "");
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F.polynomialRemainder);
})();
