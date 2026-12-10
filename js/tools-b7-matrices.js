// ToolKaro Batch 7 — Matrices, vectors & graphs.
// All logic is pure and deterministic, exposed as the third argument to
// TK.register so tests can call it without driving the UI. Original code.
(function () {
  "use strict";

  /* ---------- helpers ---------- */
  function fmt(n) {
    if (typeof n !== "number" || !isFinite(n)) throw new Error("A calculation produced a value that is not a finite number.");
    var v = parseFloat(n.toFixed(6));
    return v === 0 ? 0 : v;
  }
  function fmtStr(n) { return String(fmt(n)); }

  function parseMatrix(text) {
    if (typeof text !== "string" || !text.trim()) throw new Error("Enter a matrix — one row per line, entries separated by spaces or commas.");
    var rowTexts = text.split(/\n|;/).map(function (r) { return r.trim(); }).filter(Boolean);
    if (!rowTexts.length) throw new Error("Enter a matrix — one row per line, entries separated by spaces or commas.");
    var rows = rowTexts.map(function (r, i) {
      var parts = r.split(/[\s,]+/).filter(Boolean);
      if (!parts.length) throw new Error("Row " + (i + 1) + " is empty.");
      return parts.map(function (p) {
        var v = Number(p);
        if (!isFinite(v)) throw new Error("“" + p + "” is not a number — every matrix entry must be a number.");
        return v;
      });
    });
    var width = rows[0].length;
    rows.forEach(function (r, i) {
      if (r.length !== width) throw new Error("Every row must have the same number of entries — row 1 has " + width + " but row " + (i + 1) + " has " + r.length + ".");
    });
    return rows;
  }

  function checkMatrix(M, name) {
    // Accept a string too (handy for the UI); tests pass parsed arrays.
    if (typeof M === "string") return parseMatrix(M);
    return validateArr(M, name);
  }
  function validateArr(M, name) {
    if (!Array.isArray(M) || !M.length) throw new Error("Enter a matrix — it must have at least one row.");
    if (!Array.isArray(M[0]) || !M[0].length) throw new Error("Enter a matrix — it must have at least one column.");
    var width = M[0].length;
    return M.map(function (row, i) {
      if (!Array.isArray(row)) throw new Error("Every matrix row must be a list of numbers.");
      if (row.length !== width) throw new Error("Every row must have the same number of entries — row 1 has " + width + " but row " + (i + 1) + " has " + row.length + ".");
      return row.map(function (v) {
        var n = Number(v);
        if (!isFinite(n) || v === "" || v === null || typeof v === "boolean") throw new Error("Every matrix entry must be a number.");
        return n;
      });
    });
  }
  function shape(M) { return [M.length, M[0].length]; }
  function shapeStr(M) { return M.length + "×" + M[0].length; }
  function roundMatrix(M) { return M.map(function (row) { return row.map(fmt); }); }
  function matrixText(M) { return M.map(function (row) { return row.map(fmtStr).join("  "); }).join("\n"); }

  function parseVector(v, name) {
    if (typeof v === "string") {
      var parts = v.split(/[\s,]+/).filter(Boolean);
      if (!parts.length) throw new Error("Enter the vector components, separated by commas.");
      v = parts.map(function (p) {
        var n = Number(p);
        if (!isFinite(n)) throw new Error("“" + p + "” is not a number — every component must be a number.");
        return n;
      });
    }
    if (!Array.isArray(v) || !v.length) throw new Error("Enter the vector components.");
    return v.map(function (x) {
      var n = Number(x);
      if (!isFinite(n) || x === "" || x === null || typeof x === "boolean") throw new Error("Every vector component must be a number.");
      return n;
    });
  }
  function num(v, label) {
    var n = Number(v);
    if (!isFinite(n) || v === "" || v === null) throw new Error("Enter a number for " + label + ".");
    return n;
  }

  /* ---------- logic ---------- */
  var F = {
    /* 1 — addition(A, B) -> {result, steps} */
    addition: function (A, B) {
      A = checkMatrix(A, "A"); B = checkMatrix(B, "B");
      if (A.length !== B.length || A[0].length !== B[0].length) {
        throw new Error("Matrices can only be added when they are exactly the same size — A is " + shapeStr(A) + " and B is " + shapeStr(B) + ".");
      }
      var steps = ["Matrix addition adds matching entries: (A + B) entry (i, j) = A entry (i, j) + B entry (i, j).", "Both matrices are " + shapeStr(A) + ", so they can be added."];
      var result = A.map(function (row, i) {
        return row.map(function (v, j) {
          var s = fmt(v + B[i][j]);
          steps.push("Entry (" + (i + 1) + ", " + (j + 1) + "): " + fmtStr(v) + " + " + fmtStr(B[i][j]) + " = " + fmtStr(s));
          return s;
        });
      });
      steps.push("Result: " + matrixText(result).replace(/\n/g, "  |  "));
      return { result: result, steps: steps };
    },

    /* 2 — multiplication(A, B) -> {result, steps} */
    multiplication: function (A, B) {
      A = checkMatrix(A, "A"); B = checkMatrix(B, "B");
      if (A[0].length !== B.length) {
        throw new Error("Cannot multiply: A is " + shapeStr(A) + " and B is " + shapeStr(B) + " — the number of columns in A (" + A[0].length + ") must equal the number of rows in B (" + B.length + ").");
      }
      var steps = [
        "Matrix multiplication: entry (i, j) of A × B = (row i of A) · (column j of B).",
        "A is " + shapeStr(A) + " and B is " + shapeStr(B) + ", so the result is " + A.length + "×" + B[0].length + "."
      ];
      var result = [];
      for (var i = 0; i < A.length; i++) {
        var row = [];
        for (var j = 0; j < B[0].length; j++) {
          var terms = [], sum = 0;
          for (var k = 0; k < B.length; k++) { terms.push(fmtStr(A[i][k]) + "×" + fmtStr(B[k][j])); sum += A[i][k] * B[k][j]; }
          var val = fmt(sum);
          steps.push("Entry (" + (i + 1) + ", " + (j + 1) + "): " + terms.join(" + ") + " = " + fmtStr(val));
          row.push(val);
        }
        result.push(row);
      }
      return { result: result, steps: steps };
    },

    /* 3 — determinant(A) -> {det, steps} — any square size 1×1 to 5×5;
       2×2/3×3 keep their narrated fast paths, other sizes use cofactor
       expansion along the first row (audit D14). */
    determinant: function (A) {
      A = checkMatrix(A, "A");
      if (A.length !== A[0].length) throw new Error("The determinant is only defined for a square matrix — this one is " + shapeStr(A) + ".");
      if (A.length > 5) throw new Error("This tool covers square matrices up to 5×5 — this matrix is " + shapeStr(A) + ".");
      if (A.length === 1) {
        return { det: fmt(A[0][0]), steps: [
          "The determinant of a 1×1 matrix is its single entry.",
          "det = " + fmtStr(A[0][0])
        ] };
      }
      if (A.length === 2) {
        var a = A[0][0], b = A[0][1], c = A[1][0], d = A[1][1];
        var det = fmt(a * d - b * c);
        return { det: det, steps: [
          "For a 2×2 matrix [[a, b], [c, d]], det = ad − bc.",
          "det = " + fmtStr(a) + "×" + fmtStr(d) + " − " + fmtStr(b) + "×" + fmtStr(c) + " = " + fmtStr(a * d) + " − " + fmtStr(b * c),
          "det = " + fmtStr(det)
        ] };
      }
      if (A.length === 3) {
        var m = A;
        var t1 = m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]);
        var t2 = m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]);
        var t3 = m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
        var det3 = fmt(t1 - t2 + t3);
        return { det: det3, steps: [
          "For a 3×3 matrix, expand along the first row (cofactor expansion): det = a(ei − fh) − b(di − fg) + c(dh − eg).",
          "det = " + fmtStr(m[0][0]) + "×(" + fmtStr(m[1][1]) + "×" + fmtStr(m[2][2]) + " − " + fmtStr(m[1][2]) + "×" + fmtStr(m[2][1]) + ") − " +
                  fmtStr(m[0][1]) + "×(" + fmtStr(m[1][0]) + "×" + fmtStr(m[2][2]) + " − " + fmtStr(m[1][2]) + "×" + fmtStr(m[2][0]) + ") + " +
                  fmtStr(m[0][2]) + "×(" + fmtStr(m[1][0]) + "×" + fmtStr(m[2][1]) + " − " + fmtStr(m[1][1]) + "×" + fmtStr(m[2][0]) + ")",
          "det = " + fmtStr(t1) + " − " + fmtStr(t2) + " + " + fmtStr(t3),
          "det = " + fmtStr(det3)
        ] };
      }
      // Generic path (4×4, 5×5): cofactor expansion along the first row.
      var nG = A.length;
      function minor(M, row, col) {
        return M.filter(function (_, i) { return i !== row; }).map(function (r) {
          return r.filter(function (_, j) { return j !== col; });
        });
      }
      function detRec(M) {
        if (M.length === 1) return M[0][0];
        if (M.length === 2) return M[0][0] * M[1][1] - M[0][1] * M[1][0];
        var total = 0;
        for (var j = 0; j < M.length; j++) {
          total += (j % 2 === 0 ? 1 : -1) * M[0][j] * detRec(minor(M, 0, j));
        }
        return total;
      }
      var termsG = [];
      for (var gj = 0; gj < nG; gj++) {
        termsG.push(((gj % 2 === 0 ? "+" : "−") + " " + fmtStr(A[0][gj]) + "×det(minor) = " + fmtStr((gj % 2 === 0 ? 1 : -1) * A[0][gj] * detRec(minor(A, 0, gj)))));
      }
      var detG = fmt(detRec(A));
      return { det: detG, steps: [
        "For a " + nG + "×" + nG + " matrix, expand along the first row (cofactor expansion): det = Σ (−1)^j · a₁ⱼ · det(minor₁ⱼ), working each minor down the same way until 2×2 blocks remain.",
        "Terms: " + termsG.join("; ") + ".",
        "det = " + fmtStr(detG)
      ] };
    },

    /* 4 — inverse(A) -> {inverse, determinant, steps} — 1×1 to 5×5, Gauss–Jordan */
    inverse: function (A) {
      A = checkMatrix(A, "A");
      if (A.length !== A[0].length) throw new Error("Only a square matrix can have an inverse — this one is " + shapeStr(A) + ".");
      if (A.length > 5) throw new Error("This tool covers square matrices up to 5×5 — this matrix is " + shapeStr(A) + ".");
      if (A.length === 1) {
        if (A[0][0] === 0) throw new Error("This matrix has no inverse (its determinant is 0).");
        return { inverse: [[fmt(1 / A[0][0])]], determinant: fmt(A[0][0]), steps: [
          "The inverse of a 1×1 matrix [[a]] is [[1/a]].",
          "det = " + fmtStr(A[0][0]) + ", so A⁻¹ = [[1 ÷ " + fmtStr(A[0][0]) + "]] = [[" + fmtStr(1 / A[0][0]) + "]]."
        ] };
      }
      var detRes = F.determinant(A);
      var det = detRes.det;
      if (det === 0) throw new Error("This matrix has no inverse (its determinant is 0).");
      var n = A.length;
      // Augmented matrix [A | I]
      var aug = A.map(function (row, i) {
        var r = row.slice();
        for (var j = 0; j < n; j++) r.push(i === j ? 1 : 0);
        return r;
      });
      var steps = ["Determinant = " + fmtStr(det) + " (not 0, so an inverse exists).",
        "Write the matrix next to the identity matrix: [A | I], then use Gauss–Jordan row operations to turn the left side into I. The right side becomes A⁻¹."];
      function augText() { return aug.map(function (r) { return r.slice(0, n).map(fmtStr).join(" ") + " | " + r.slice(n).map(fmtStr).join(" "); }).join("  ;  "); }
      steps.push("Start: " + augText());
      var ops = 0;
      for (var col = 0; col < n; col++) {
        // Find a pivot row at or below `col` with a non-zero entry.
        var piv = -1;
        for (var r2 = col; r2 < n; r2++) { if (Math.abs(aug[r2][col]) > 1e-12) { piv = r2; break; } }
        if (piv === -1) throw new Error("This matrix has no inverse (its determinant is 0).");
        if (piv !== col) {
          var tmp = aug[col]; aug[col] = aug[piv]; aug[piv] = tmp;
          steps.push("Swap row " + (col + 1) + " with row " + (piv + 1) + ": " + augText()); ops++;
        }
        var pv = aug[col][col];
        if (Math.abs(pv - 1) > 1e-12) {
          for (var c2 = 0; c2 < 2 * n; c2++) aug[col][c2] /= pv;
          steps.push("Divide row " + (col + 1) + " by " + fmtStr(pv) + " so its leading entry becomes 1: " + augText()); ops++;
        }
        for (var r3 = 0; r3 < n; r3++) {
          if (r3 === col) continue;
          var factor = aug[r3][col];
          if (Math.abs(factor) < 1e-12) continue;
          for (var c3 = 0; c3 < 2 * n; c3++) aug[r3][c3] -= factor * aug[col][c3];
          steps.push("Row " + (r3 + 1) + " → Row " + (r3 + 1) + " − " + fmtStr(factor) + " × Row " + (col + 1) + ": " + augText()); ops++;
        }
      }
      var inverse = roundMatrix(aug.map(function (row) { return row.slice(n); }));
      steps.push("The left side is now the identity matrix, so the right side is the inverse: " + matrixText(inverse).replace(/\n/g, "  |  "));
      steps.push("Check: A × A⁻¹ = I (the identity matrix).");
      return { inverse: inverse, determinant: det, steps: steps };
    },

    /* 5 — magnitude(components) -> {magnitude, unitVector, steps} */
    magnitude: function (components) {
      var v = parseVector(components);
      if (v.length !== 2 && v.length !== 3) throw new Error("Enter 2 or 3 components for the vector.");
      var sumSq = v.reduce(function (s, x) { return s + x * x; }, 0);
      var mag = fmt(Math.sqrt(sumSq));
      if (mag === 0) {
        // Audit D3: |0| = 0 is a legitimate answer — only the unit vector
        // is undefined for the zero vector, not the magnitude.
        return { magnitude: 0, unitVector: null, steps: [
          "Magnitude |v| = √(x² + y²" + (v.length === 3 ? " + z²" : "") + ").",
          "|v| = √(" + v.map(function (x) { return fmtStr(x) + "²"; }).join(" + ") + ") = √0",
          "|v| = 0",
          "Magnitude = 0. A zero vector has no direction, so there is no unit vector."
        ] };
      }
      var unit = v.map(function (x) { return fmt(x / Math.sqrt(sumSq)); });
      return { magnitude: mag, unitVector: unit, steps: [
        "Magnitude |v| = √(x² + y²" + (v.length === 3 ? " + z²" : "") + ").",
        "|v| = √(" + v.map(function (x) { return fmtStr(x) + "²"; }).join(" + ") + ") = √(" + v.map(function (x) { return fmtStr(x * x); }).join(" + ") + ") = √" + fmtStr(sumSq),
        "|v| = " + fmtStr(mag),
        "Unit vector = v ÷ |v| = [" + unit.map(fmtStr).join(", ") + "]"
      ] };
    },

    /* 6 — dotProduct(a, b) -> {result, angle, note, steps} */
    dotProduct: function (a, b) {
      a = parseVector(a); b = parseVector(b);
      if (a.length !== b.length) throw new Error("Both vectors must have the same number of components — the first has " + a.length + " and the second has " + b.length + ".");
      if (a.length < 2) throw new Error("Enter at least 2 components for each vector.");
      var products = a.map(function (x, i) { return x * b[i]; });
      var result = fmt(products.reduce(function (s, x) { return s + x; }, 0));
      var magA = Math.sqrt(a.reduce(function (s, x) { return s + x * x; }, 0));
      var magB = Math.sqrt(b.reduce(function (s, x) { return s + x * x; }, 0));
      var steps = [
        "Dot product a · b = sum of the matching component products.",
        "a · b = " + a.map(function (x, i) { return fmtStr(x) + "×" + fmtStr(b[i]); }).join(" + ") + " = " + products.map(fmtStr).join(" + "),
        "a · b = " + fmtStr(result)
      ];
      var angle = null, note = null;
      if (magA === 0 || magB === 0) {
        note = "The angle is undefined because one of the vectors is the zero vector, which has no direction.";
        steps.push(note);
      } else {
        var cos = Math.max(-1, Math.min(1, result / (magA * magB)));
        angle = fmt(Math.acos(cos) * 180 / Math.PI);
        steps.push("|a| = " + fmtStr(magA) + ", |b| = " + fmtStr(magB));
        steps.push("cos θ = (a · b) ÷ (|a| × |b|) = " + fmtStr(result) + " ÷ (" + fmtStr(magA) + " × " + fmtStr(magB) + ") = " + fmtStr(cos));
        steps.push("θ = cos⁻¹(" + fmtStr(cos) + ") = " + fmtStr(angle) + "°");
      }
      return { result: result, angle: angle, note: note, steps: steps };
    },

    /* 7 — straightLine(x1,y1,x2,y2) -> {gradient, intercept, equation, vertical, steps} */
    straightLine: function (x1, y1, x2, y2) {
      x1 = num(x1, "x₁"); y1 = num(y1, "y₁"); x2 = num(x2, "x₂"); y2 = num(y2, "y₂");
      if (x1 === x2 && y1 === y2) throw new Error("The two points are the same point, so they do not define a unique straight line.");
      if (x1 === x2) {
        var eqV = "x = " + fmtStr(x1);
        return { gradient: null, intercept: null, equation: eqV, vertical: true, steps: [
          "Both points have x = " + fmtStr(x1) + ", so the line is vertical.",
          "A vertical line has an undefined gradient and never crosses the y-axis, so there is no intercept.",
          "Equation: " + eqV
        ] };
      }
      var m = fmt((y2 - y1) / (x2 - x1));
      var c = fmt(y1 - m * x1);
      var mTerm = m === 1 ? "x" : m === -1 ? "-x" : fmtStr(m) + "x";
      var equation;
      if (m === 0) equation = "y = " + fmtStr(c);
      else if (c === 0) equation = "y = " + mTerm;
      else if (c > 0) equation = "y = " + mTerm + " + " + fmtStr(c);
      else equation = "y = " + mTerm + " - " + fmtStr(Math.abs(c));
      return { gradient: m, intercept: c, equation: equation, vertical: false, steps: [
        "Gradient m = (y₂ − y₁) ÷ (x₂ − x₁) = (" + fmtStr(y2) + " − " + fmtStr(y1) + ") ÷ (" + fmtStr(x2) + " − " + fmtStr(x1) + ") = " + fmtStr(m),
        "Using y = mx + c with the point (" + fmtStr(x1) + ", " + fmtStr(y1) + "): " + fmtStr(y1) + " = " + fmtStr(m) + "×" + fmtStr(x1) + " + c",
        "c = " + fmtStr(y1) + " − " + fmtStr(m * x1) + " = " + fmtStr(c),
        "Equation: " + equation
      ] };
    },

    /* 8 — gradientMidpoint(x1,y1,x2,y2) -> {gradient, midpoint, distance, note, steps} */
    gradientMidpoint: function (x1, y1, x2, y2) {
      x1 = num(x1, "x₁"); y1 = num(y1, "y₁"); x2 = num(x2, "x₂"); y2 = num(y2, "y₂");
      var midpoint = [fmt((x1 + x2) / 2), fmt((y1 + y2) / 2)];
      var dist = fmt(Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2)));
      var steps = [], gradient = null, note = null;
      if (x1 === x2 && y1 === y2) {
        note = "The two points are the same point, so the segment has no direction and its gradient is undefined.";
        steps.push(note);
      } else if (x1 === x2) {
        note = "undefined (vertical line)";
        steps.push("Gradient: the line is vertical (x does not change), so the gradient is undefined.");
      } else {
        gradient = fmt((y2 - y1) / (x2 - x1));
        steps.push("Gradient = (y₂ − y₁) ÷ (x₂ − x₁) = (" + fmtStr(y2) + " − " + fmtStr(y1) + ") ÷ (" + fmtStr(x2) + " − " + fmtStr(x1) + ") = " + fmtStr(gradient));
      }
      steps.push("Midpoint = ((x₁ + x₂) ÷ 2, (y₁ + y₂) ÷ 2) = ((" + fmtStr(x1) + " + " + fmtStr(x2) + ") ÷ 2, (" + fmtStr(y1) + " + " + fmtStr(y2) + ") ÷ 2) = (" + fmtStr(midpoint[0]) + ", " + fmtStr(midpoint[1]) + ")");
      steps.push("Distance = √((x₂ − x₁)² + (y₂ − y₁)²) = √((" + fmtStr(x2 - x1) + ")² + (" + fmtStr(y2 - y1) + ")²) = √" + fmtStr(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2)) + " = " + fmtStr(dist));
      if (x1 === x2 && y1 === y2) steps.push("The distance is 0 because both points are the same — a zero-length segment.");
      return { gradient: gradient, midpoint: midpoint, distance: dist, note: note, steps: steps };
    }
  };

  /* ---------- render helpers ---------- */
  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(p[1]) + "</strong><span>" + TK.esc(p[0]) + "</span></div>";
    }).join("") + "</div>";
  }
  function errHtml(e) { return '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
  function stepsHtml(steps) {
    return "<p><strong>Working</strong></p>" + steps.map(function (s) { return "<p>" + TK.esc(s) + "</p>"; }).join("");
  }
  function matrixHtml(M) {
    return '<div class="matrix-grid">' + M.map(function (row) {
      return "<p>" + row.map(function (v) { return TK.esc(fmtStr(v)); }).join(" &nbsp; ") + "</p>";
    }).join("") + "</div>";
  }
  function twoMatrixTool(root, opts) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Matrix A (one row per line, entries separated by spaces or commas)</span><textarea class="f-a" rows="4">' + TK.esc(opts.defA) + "</textarea></label>" +
      '<label class="fld"><span>Matrix B (one row per line, entries separated by spaces or commas)</span><textarea class="f-b" rows="4">' + TK.esc(opts.defB) + "</textarea></label>" +
      (opts.note ? '<p class="note">' + TK.esc(opts.note) + "</p>" : "") +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var A = parseMatrix(wrap.querySelector(".f-a").value);
        var B = parseMatrix(wrap.querySelector(".f-b").value);
        var r = opts.logic(A, B);
        out.innerHTML = opts.renderResult(r) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelectorAll("textarea").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }
  function oneMatrixTool(root, opts) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Matrix (one row per line, entries separated by spaces or commas)</span><textarea class="f-a" rows="4">' + TK.esc(opts.defA) + "</textarea></label>" +
      (opts.note ? '<p class="note">' + TK.esc(opts.note) + "</p>" : "") +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var A = parseMatrix(wrap.querySelector(".f-a").value);
        var r = opts.logic(A);
        out.innerHTML = opts.renderResult(r) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelectorAll("textarea").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }
  function pointFields(defs) {
    return '<label class="fld"><span>x₁</span><input type="number" class="f-x1" value="' + defs[0] + '" step="any"></label>' +
      '<label class="fld"><span>y₁</span><input type="number" class="f-y1" value="' + defs[1] + '" step="any"></label>' +
      '<label class="fld"><span>x₂</span><input type="number" class="f-x2" value="' + defs[2] + '" step="any"></label>' +
      '<label class="fld"><span>y₂</span><input type="number" class="f-y2" value="' + defs[3] + '" step="any"></label>';
  }
  function pointVals(wrap) {
    return [parseFloat(wrap.querySelector(".f-x1").value), parseFloat(wrap.querySelector(".f-y1").value),
            parseFloat(wrap.querySelector(".f-x2").value), parseFloat(wrap.querySelector(".f-y2").value)];
  }
  function bindPoints(wrap, update) {
    wrap.querySelectorAll("input").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
  }

  /* ================= 1. Matrix Addition ================= */
  TK.register("matrix-addition-calculator", function (root) {
    twoMatrixTool(root, {
      defA: "1 2\n3 4", defB: "5 6\n7 8", logic: F.addition,
      renderResult: function (r) { return '<p class="big">A + B</p>' + matrixHtml(r.result); }
    });
  }, F.addition);

  /* ================= 2. Matrix Multiplication ================= */
  TK.register("matrix-multiplication-calculator", function (root) {
    twoMatrixTool(root, {
      defA: "1 2\n3 4", defB: "5 6\n7 8", logic: F.multiplication,
      renderResult: function (r) { return '<p class="big">A × B</p>' + matrixHtml(r.result); }
    });
  }, F.multiplication);

  /* ================= 3. Matrix Determinant ================= */
  TK.register("matrix-determinant-calculator", function (root) {
    oneMatrixTool(root, {
      defA: "1 2\n3 4", logic: F.determinant,
      note: "This tool covers square matrices from 1×1 up to 5×5.",
      renderResult: function (r) { return statGrid([["Determinant", r.det]]); }
    });
  }, F.determinant);

  /* ================= 4. Matrix Inverse ================= */
  TK.register("matrix-inverse-calculator", function (root) {
    oneMatrixTool(root, {
      defA: "1 2\n3 4", logic: F.inverse,
      note: "This tool covers square matrices from 1×1 up to 5×5. Check: A × A⁻¹ = I (the identity matrix).",
      renderResult: function (r) { return statGrid([["Determinant", r.determinant]]) + '<p class="big">Inverse A⁻¹</p>' + matrixHtml(r.inverse); }
    });
  }, F.inverse);

  /* ================= 5. Vector Magnitude ================= */
  TK.register("vector-magnitude-calculator", function (root) {
    var wrap = TK.el(
      '<div><label class="fld"><span>Vector components (2 or 3, separated by commas)</span><input type="text" class="f-v" value="3, 4"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.magnitude(parseVector(wrap.querySelector(".f-v").value));
        out.innerHTML = statGrid([["Magnitude", r.magnitude], ["Unit vector", r.unitVector ? "[" + r.unitVector.join(", ") + "]" : "none — the zero vector has no direction"]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelector(".f-v").addEventListener("input", update);
    update();
  }, F.magnitude);

  /* ================= 6. Dot Product ================= */
  TK.register("dot-product-calculator", function (root) {
    var wrap = TK.el(
      '<div><label class="fld"><span>Vector a (components separated by commas)</span><input type="text" class="f-a" value="1, 2, 3"></label>' +
      '<label class="fld"><span>Vector b (same number of components)</span><input type="text" class="f-b" value="4, 5, 6"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.dotProduct(parseVector(wrap.querySelector(".f-a").value), parseVector(wrap.querySelector(".f-b").value));
        out.innerHTML = statGrid([["Dot product a · b", r.result], ["Angle between them", r.angle === null ? "undefined" : r.angle + "°"]]) +
          (r.note ? '<p class="note">' + TK.esc(r.note) + "</p>" : "") + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelectorAll("input").forEach(function (el) { el.addEventListener("input", update); });
    update();
  }, F.dotProduct);

  /* ================= 7. Straight Line Equation Finder ================= */
  TK.register("straight-line-equation-finder", function (root) {
    var wrap = TK.el('<div><p class="note">Enter two points on the line: (x₁, y₁) and (x₂, y₂).</p>' + pointFields([0, 1, 2, 5]) + '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var v = pointVals(wrap);
        var r = F.straightLine(v[0], v[1], v[2], v[3]);
        out.innerHTML = '<p class="big">' + TK.esc(r.equation) + "</p>" +
          statGrid([["Gradient", r.gradient === null ? "undefined (vertical)" : r.gradient], ["y-intercept", r.intercept === null ? "none" : r.intercept], ["Vertical line?", r.vertical ? "Yes" : "No"]]) + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bindPoints(wrap, update); update();
  }, F.straightLine);

  /* ================= 8. Gradient and Midpoint ================= */
  TK.register("gradient-and-midpoint-calculator", function (root) {
    var wrap = TK.el('<div><p class="note">Enter the two end points of the line segment: (x₁, y₁) and (x₂, y₂).</p>' + pointFields([1, 2, 5, 6]) + '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var v = pointVals(wrap);
        var r = F.gradientMidpoint(v[0], v[1], v[2], v[3]);
        out.innerHTML = statGrid([["Gradient", r.gradient === null ? "undefined" : r.gradient], ["Midpoint", "(" + r.midpoint.join(", ") + ")"], ["Distance", r.distance]]) +
          (r.note ? '<p class="note">' + TK.esc(r.note) + "</p>" : "") + stepsHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bindPoints(wrap, update); update();
  }, F.gradientMidpoint);

  // Expose the shared parser for reuse/testing convenience.
  F.parseMatrix = parseMatrix;
})();
