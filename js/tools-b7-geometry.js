// ToolKaro Batch 7 — Geometry: area, perimeter and volume tools.
// All logic is pure and deterministic, exposed as the third argument to
// TK.register so tests can call it without driving the UI. Original code.
(function () {
  "use strict";

  /* ---------- shared helpers ---------- */
  // Round to 6 decimal places and return a NUMBER. Throws on non-finite input.
  function fmt(n) {
    n = Number(n);
    if (!isFinite(n)) throw new Error("That calculation did not produce a finite number.");
    return parseFloat(n.toFixed(6));
  }
  // Display string for a number (already-rounded values print cleanly).
  function ds(n) { return String(fmt(n)); }
  // Every dimension must be a number greater than 0.
  function pos(v, label) {
    v = Number(v);
    if (!isFinite(v) || v <= 0) throw new Error(label + " must be more than 0.");
    return v;
  }

  var F = {
    /* 1 — Triangle area, two ways.
       baseHeight(b, h) -> {area, steps}
       heron(a, b, c)   -> {area, semiperimeter, steps} (triangle inequality checked) */
    triangle: {
      baseHeight: function (b, h) {
        b = pos(b, "The base"); h = pos(h, "The height");
        var area = fmt(0.5 * b * h);
        return {
          area: area,
          steps: [
            "Area = ½ × base × height",
            "Area = ½ × " + ds(b) + " × " + ds(h),
            "Area = " + ds(area)
          ]
        };
      },
      heron: function (a, b, c) {
        a = pos(a, "Side a"); b = pos(b, "Side b"); c = pos(c, "Side c");
        if (a + b <= c || a + c <= b || b + c <= a) {
          throw new Error("Those three sides cannot form a triangle — each pair of sides must add up to more than the third side.");
        }
        var s = (a + b + c) / 2;
        var area = fmt(Math.sqrt(s * (s - a) * (s - b) * (s - c)));
        return {
          area: area,
          semiperimeter: fmt(s),
          steps: [
            "Semiperimeter s = (a + b + c) ÷ 2",
            "s = (" + ds(a) + " + " + ds(b) + " + " + ds(c) + ") ÷ 2 = " + ds(s),
            "Area = √(s × (s − a) × (s − b) × (s − c))",
            "Area = √(" + ds(s) + " × " + ds(s - a) + " × " + ds(s - b) + " × " + ds(s - c) + ")",
            "Area = " + ds(area)
          ]
        };
      }
    },

    /* 2 — circle(r) -> {area, circumference, diameter, steps} */
    circle: function (r) {
      r = pos(r, "The radius");
      var area = fmt(Math.PI * r * r);
      var circumference = fmt(2 * Math.PI * r);
      var diameter = fmt(2 * r);
      return {
        area: area,
        circumference: circumference,
        diameter: diameter,
        steps: [
          "Diameter = 2 × radius = 2 × " + ds(r) + " = " + ds(diameter),
          "Area = π × r² = π × " + ds(r) + "² = " + ds(area),
          "Circumference = 2 × π × r = 2 × π × " + ds(r) + " = " + ds(circumference)
        ]
      };
    },

    /* 3 — trapezium(a, b, h) -> {area, steps}; a and b are the parallel sides. */
    trapezium: function (a, b, h) {
      a = pos(a, "The first parallel side"); b = pos(b, "The second parallel side"); h = pos(h, "The height");
      var area = fmt(0.5 * (a + b) * h);
      return {
        area: area,
        steps: [
          "Area = ½ × (a + b) × height",
          "Area = ½ × (" + ds(a) + " + " + ds(b) + ") × " + ds(h),
          "Area = " + ds(area)
        ]
      };
    },

    /* 4 — parallelogram(base, height, side) -> {area, perimeter, steps} */
    parallelogram: function (base, height, side) {
      base = pos(base, "The base"); height = pos(height, "The height"); side = pos(side, "The slanted side");
      var area = fmt(base * height);
      var perimeter = fmt(2 * (base + side));
      return {
        area: area,
        perimeter: perimeter,
        steps: [
          "Area = base × height = " + ds(base) + " × " + ds(height) + " = " + ds(area),
          "Perimeter = 2 × (base + side) = 2 × (" + ds(base) + " + " + ds(side) + ") = " + ds(perimeter)
        ]
      };
    },

    /* 5 — sector(r, angleDeg) -> {sectorArea, segmentArea, arcLength, steps}
       Angle must satisfy 0 < angle ≤ 360. Segment = sector − triangle (½r²sinθ). */
    sector: function (r, angleDeg) {
      r = pos(r, "The radius");
      var angle = Number(angleDeg);
      if (!isFinite(angle) || angle <= 0 || angle > 360) {
        throw new Error("The angle must be more than 0° and no more than 360°.");
      }
      var rad = angle * Math.PI / 180;
      var sectorArea = fmt(angle / 360 * Math.PI * r * r);
      var triangleArea = fmt(0.5 * r * r * Math.sin(rad));
      var segmentArea = fmt(sectorArea - triangleArea);
      var arcLength = fmt(r * rad);
      return {
        sectorArea: sectorArea,
        segmentArea: segmentArea,
        arcLength: arcLength,
        steps: [
          "Angle in radians θ = " + ds(angle) + "° × π ÷ 180 = " + ds(rad),
          "Sector area = (θ ÷ 360°) × π × r² = (" + ds(angle) + " ÷ 360) × π × " + ds(r) + "² = " + ds(sectorArea),
          "Arc length = r × θ = " + ds(r) + " × " + ds(rad) + " = " + ds(arcLength),
          "Triangle area = ½ × r² × sin θ = ½ × " + ds(r) + "² × sin(" + ds(angle) + "°) = " + ds(triangleArea),
          "Segment area = sector area − triangle area = " + ds(sectorArea) + " − " + ds(triangleArea) + " = " + ds(segmentArea)
        ]
      };
    },

    /* 6 — cube(a) -> {surfaceArea, volume, steps} */
    cube: function (a) {
      a = pos(a, "The side length");
      var surfaceArea = fmt(6 * a * a);
      var volume = fmt(a * a * a);
      return {
        surfaceArea: surfaceArea,
        volume: volume,
        steps: [
          "Surface area = 6 × a² = 6 × " + ds(a) + "² = " + ds(surfaceArea),
          "Volume = a³ = " + ds(a) + "³ = " + ds(volume)
        ]
      };
    },

    /* 7 — cuboid(l, w, h) -> {surfaceArea, volume, steps} */
    cuboid: function (l, w, h) {
      l = pos(l, "The length"); w = pos(w, "The width"); h = pos(h, "The height");
      var surfaceArea = fmt(2 * (l * w + l * h + w * h));
      var volume = fmt(l * w * h);
      return {
        surfaceArea: surfaceArea,
        volume: volume,
        steps: [
          "Surface area = 2 × (lw + lh + wh)",
          "Surface area = 2 × (" + ds(l * w) + " + " + ds(l * h) + " + " + ds(w * h) + ") = " + ds(surfaceArea),
          "Volume = l × w × h = " + ds(l) + " × " + ds(w) + " × " + ds(h) + " = " + ds(volume)
        ]
      };
    },

    /* 8 — cylinder(r, h) -> {volume, curvedSurfaceArea, totalSurfaceArea, steps} */
    cylinder: function (r, h) {
      r = pos(r, "The radius"); h = pos(h, "The height");
      var volume = fmt(Math.PI * r * r * h);
      var curvedSurfaceArea = fmt(2 * Math.PI * r * h);
      var totalSurfaceArea = fmt(2 * Math.PI * r * (r + h));
      return {
        volume: volume,
        curvedSurfaceArea: curvedSurfaceArea,
        totalSurfaceArea: totalSurfaceArea,
        steps: [
          "Volume = π × r² × h = π × " + ds(r) + "² × " + ds(h) + " = " + ds(volume),
          "Curved surface area = 2 × π × r × h = 2 × π × " + ds(r) + " × " + ds(h) + " = " + ds(curvedSurfaceArea),
          "Total surface area = 2 × π × r × (r + h) = 2 × π × " + ds(r) + " × (" + ds(r) + " + " + ds(h) + ") = " + ds(totalSurfaceArea)
        ]
      };
    },

    /* 9 — cone(r, h) -> {slantHeight, volume, curvedSurfaceArea, totalSurfaceArea, steps} */
    cone: function (r, h) {
      r = pos(r, "The radius"); h = pos(h, "The height");
      var slantRaw = Math.sqrt(r * r + h * h);
      var slantHeight = fmt(slantRaw);
      var volume = fmt(Math.PI * r * r * h / 3);
      var curvedSurfaceArea = fmt(Math.PI * r * slantRaw);
      var totalSurfaceArea = fmt(Math.PI * r * slantRaw + Math.PI * r * r);
      return {
        slantHeight: slantHeight,
        volume: volume,
        curvedSurfaceArea: curvedSurfaceArea,
        totalSurfaceArea: totalSurfaceArea,
        steps: [
          "Slant height l = √(r² + h²) = √(" + ds(r) + "² + " + ds(h) + "²) = " + ds(slantHeight),
          "Volume = ⅓ × π × r² × h = ⅓ × π × " + ds(r) + "² × " + ds(h) + " = " + ds(volume),
          "Curved surface area = π × r × l = π × " + ds(r) + " × " + ds(slantHeight) + " = " + ds(curvedSurfaceArea),
          "Total surface area = curved surface area + π × r² = " + ds(curvedSurfaceArea) + " + " + ds(Math.PI * r * r) + " = " + ds(totalSurfaceArea)
        ]
      };
    },

    /* 10 — sphere(r) -> {surfaceArea, volume, steps} */
    sphere: function (r) {
      r = pos(r, "The radius");
      var surfaceArea = fmt(4 * Math.PI * r * r);
      var volume = fmt(4 / 3 * Math.PI * r * r * r);
      return {
        surfaceArea: surfaceArea,
        volume: volume,
        steps: [
          "Surface area = 4 × π × r² = 4 × π × " + ds(r) + "² = " + ds(surfaceArea),
          "Volume = ⁴⁄₃ × π × r³ = ⁴⁄₃ × π × " + ds(r) + "³ = " + ds(volume)
        ]
      };
    },

    /* 11 — pyramid(baseArea, height) -> {volume, baseArea, steps}; volume = ⅓·B·h */
    pyramid: function (baseArea, height) {
      baseArea = pos(baseArea, "The base area"); height = pos(height, "The height");
      var volume = fmt(baseArea * height / 3);
      return {
        volume: volume,
        baseArea: fmt(baseArea),
        steps: [
          "Volume = ⅓ × base area × height",
          "Volume = ⅓ × " + ds(baseArea) + " × " + ds(height),
          "Volume = " + ds(volume)
        ]
      };
    },

    /* 12 — prism(baseArea, length) -> {volume, baseArea, steps}; volume = B × length */
    prism: function (baseArea, length) {
      baseArea = pos(baseArea, "The cross-section area"); length = pos(length, "The length");
      var volume = fmt(baseArea * length);
      return {
        volume: volume,
        baseArea: fmt(baseArea),
        steps: [
          "Volume = cross-section area × length",
          "Volume = " + ds(baseArea) + " × " + ds(length),
          "Volume = " + ds(volume)
        ]
      };
    },

    /* 13 — polygon(n) -> {sumOfAngles, interiorAngle, exteriorAngle, steps}
       For a REGULAR polygon with n sides; n must be a whole number ≥ 3. */
    polygon: function (n) {
      n = Number(n);
      if (!isFinite(n) || Math.floor(n) !== n || n < 3) {
        throw new Error("Enter a whole number of sides, 3 or more.");
      }
      var sumOfAngles = fmt((n - 2) * 180);
      var interiorAngle = fmt(sumOfAngles / n);
      var exteriorAngle = fmt(360 / n);
      return {
        sumOfAngles: sumOfAngles,
        interiorAngle: interiorAngle,
        exteriorAngle: exteriorAngle,
        steps: [
          "Sum of interior angles = (n − 2) × 180° = (" + n + " − 2) × 180° = " + ds(sumOfAngles) + "°",
          "Each interior angle (regular polygon) = sum ÷ n = " + ds(sumOfAngles) + "° ÷ " + n + " = " + ds(interiorAngle) + "°",
          "Each exterior angle = 360° ÷ n = 360° ÷ " + n + " = " + ds(exteriorAngle) + "°"
        ]
      };
    },

    /* 14 — pythagoras(mode, a, b) -> {result, steps}
       mode "hypotenuse": a and b are the two legs, result is the hypotenuse.
       mode "leg": a is a known leg, b is the hypotenuse, result is the other leg. */
    pythagoras: function (mode, a, b) {
      var m = String(mode == null ? "" : mode).trim().toLowerCase();
      if (m !== "hypotenuse" && m !== "leg") {
        throw new Error("Choose what to find: the hypotenuse or a shorter side (leg).");
      }
      a = pos(a, "The first value"); b = pos(b, "The second value");
      var result, steps;
      if (m === "hypotenuse") {
        result = fmt(Math.sqrt(a * a + b * b));
        steps = [
          "c² = a² + b²",
          "c² = " + ds(a) + "² + " + ds(b) + "² = " + ds(a * a + b * b),
          "c = √" + ds(a * a + b * b) + " = " + ds(result)
        ];
      } else {
        if (b <= a) throw new Error("The hypotenuse must be longer than the known leg.");
        result = fmt(Math.sqrt(b * b - a * a));
        steps = [
          "leg² = hypotenuse² − known leg²",
          "leg² = " + ds(b) + "² − " + ds(a) + "² = " + ds(b * b - a * a),
          "leg = √" + ds(b * b - a * a) + " = " + ds(result)
        ];
      }
      return { result: result, steps: steps };
    }
  };

  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(p[1]) + "</strong><span>" + TK.esc(p[0]) + "</span></div>";
    }).join("") + "</div>";
  }
  function errHtml(e) { return '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
  function workHtml(steps) {
    return "<p><strong>Working</strong></p>" + steps.map(function (s) { return "<p>" + TK.esc(s) + "</p>"; }).join("");
  }
  function bind(wrap, update) {
    wrap.querySelectorAll("input,select").forEach(function (el) {
      el.addEventListener("input", update); el.addEventListener("change", update);
    });
  }
  function num(wrap, sel) { return parseFloat(wrap.querySelector(sel).value); }

  /* ================= 1. Triangle Area Calculator ================= */
  TK.register("triangle-area-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>How do you know the triangle?</span><select class="f-mode">' +
      '<option value="baseHeight" selected>Base × Height</option>' +
      '<option value="heron">Three sides (Heron\'s formula)</option></select></label>' +
      '<label class="fld"><span>Base</span><input type="number" class="f-base" value="10" min="0" step="any"></label>' +
      '<label class="fld"><span>Height</span><input type="number" class="f-height" value="6" min="0" step="any"></label>' +
      '<label class="fld"><span>Side a</span><input type="number" class="f-a" value="3" min="0" step="any"></label>' +
      '<label class="fld"><span>Side b</span><input type="number" class="f-b" value="4" min="0" step="any"></label>' +
      '<label class="fld"><span>Side c</span><input type="number" class="f-c" value="5" min="0" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var mode = wrap.querySelector(".f-mode").value;
        if (mode === "heron") {
          var r = F.triangle.heron(num(wrap, ".f-a"), num(wrap, ".f-b"), num(wrap, ".f-c"));
          out.innerHTML = statGrid([["Area", ds(r.area)], ["Semiperimeter", ds(r.semiperimeter)]]) + workHtml(r.steps);
        } else {
          var r2 = F.triangle.baseHeight(num(wrap, ".f-base"), num(wrap, ".f-height"));
          out.innerHTML = statGrid([["Area", ds(r2.area)]]) + workHtml(r2.steps);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
    update();
  }, F.triangle);

  /* ================= 2. Circle Area and Circumference Calculator ================= */
  TK.register("circle-area-and-circumference-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Radius</span><input type="number" class="f-r" value="7" min="0" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.circle(num(wrap, ".f-r"));
        out.innerHTML = statGrid([["Area", ds(r.area)], ["Circumference", ds(r.circumference)], ["Diameter", ds(r.diameter)]]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
    update();
  }, F.circle);

  /* ================= 3. Trapezium Area Calculator ================= */
  TK.register("trapezium-area-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Parallel side a</span><input type="number" class="f-a" value="8" min="0" step="any"></label>' +
      '<label class="fld"><span>Parallel side b</span><input type="number" class="f-b" value="5" min="0" step="any"></label>' +
      '<label class="fld"><span>Height (distance between the parallel sides)</span><input type="number" class="f-h" value="4" min="0" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.trapezium(num(wrap, ".f-a"), num(wrap, ".f-b"), num(wrap, ".f-h"));
        out.innerHTML = statGrid([["Area", ds(r.area)]]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
    update();
  }, F.trapezium);

  /* ================= 4. Parallelogram Area Calculator ================= */
  TK.register("parallelogram-area-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Base</span><input type="number" class="f-base" value="10" min="0" step="any"></label>' +
      '<label class="fld"><span>Height (perpendicular to the base)</span><input type="number" class="f-height" value="6" min="0" step="any"></label>' +
      '<label class="fld"><span>Slanted side</span><input type="number" class="f-side" value="7" min="0" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.parallelogram(num(wrap, ".f-base"), num(wrap, ".f-height"), num(wrap, ".f-side"));
        out.innerHTML = statGrid([["Area", ds(r.area)], ["Perimeter", ds(r.perimeter)]]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
    update();
  }, F.parallelogram);

  /* ================= 5. Sector and Segment Calculator ================= */
  TK.register("sector-and-segment-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Radius</span><input type="number" class="f-r" value="10" min="0" step="any"></label>' +
      '<label class="fld"><span>Angle (degrees, more than 0 and up to 360)</span><input type="number" class="f-angle" value="60" min="0" max="360" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.sector(num(wrap, ".f-r"), num(wrap, ".f-angle"));
        out.innerHTML = statGrid([["Sector area", ds(r.sectorArea)], ["Segment area", ds(r.segmentArea)], ["Arc length", ds(r.arcLength)]]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
    update();
  }, F.sector);

  /* ================= 6. Cube Surface Area and Volume Calculator ================= */
  TK.register("cube-surface-area-and-volume", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Side length</span><input type="number" class="f-a" value="5" min="0" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.cube(num(wrap, ".f-a"));
        out.innerHTML = statGrid([["Surface area", ds(r.surfaceArea)], ["Volume", ds(r.volume)]]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
    update();
  }, F.cube);

  /* ================= 7. Cuboid Surface Area and Volume Calculator ================= */
  TK.register("cuboid-surface-area-and-volume", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Length</span><input type="number" class="f-l" value="2" min="0" step="any"></label>' +
      '<label class="fld"><span>Width</span><input type="number" class="f-w" value="3" min="0" step="any"></label>' +
      '<label class="fld"><span>Height</span><input type="number" class="f-h" value="4" min="0" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.cuboid(num(wrap, ".f-l"), num(wrap, ".f-w"), num(wrap, ".f-h"));
        out.innerHTML = statGrid([["Surface area", ds(r.surfaceArea)], ["Volume", ds(r.volume)]]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
    update();
  }, F.cuboid);

  /* ================= 8. Cylinder Surface Area and Volume Calculator ================= */
  TK.register("cylinder-surface-area-and-volume", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Radius</span><input type="number" class="f-r" value="3" min="0" step="any"></label>' +
      '<label class="fld"><span>Height</span><input type="number" class="f-h" value="5" min="0" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.cylinder(num(wrap, ".f-r"), num(wrap, ".f-h"));
        out.innerHTML = statGrid([["Volume", ds(r.volume)], ["Curved surface area", ds(r.curvedSurfaceArea)], ["Total surface area", ds(r.totalSurfaceArea)]]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
    update();
  }, F.cylinder);

  /* ================= 9. Cone Surface Area and Volume Calculator ================= */
  TK.register("cone-surface-area-and-volume", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Radius</span><input type="number" class="f-r" value="3" min="0" step="any"></label>' +
      '<label class="fld"><span>Height</span><input type="number" class="f-h" value="4" min="0" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.cone(num(wrap, ".f-r"), num(wrap, ".f-h"));
        out.innerHTML = statGrid([["Slant height", ds(r.slantHeight)], ["Volume", ds(r.volume)], ["Curved surface area", ds(r.curvedSurfaceArea)], ["Total surface area", ds(r.totalSurfaceArea)]]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
    update();
  }, F.cone);

  /* ================= 10. Sphere Surface Area and Volume Calculator ================= */
  TK.register("sphere-surface-area-and-volume", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Radius</span><input type="number" class="f-r" value="3" min="0" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.sphere(num(wrap, ".f-r"));
        out.innerHTML = statGrid([["Surface area", ds(r.surfaceArea)], ["Volume", ds(r.volume)]]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
    update();
  }, F.sphere);

  /* ================= 11. Pyramid Volume Calculator ================= */
  TK.register("pyramid-volume-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Base shape</span><select class="f-shape">' +
      '<option value="square" selected>Square</option>' +
      '<option value="rectangle">Rectangle</option>' +
      '<option value="triangle">Triangle</option></select></label>' +
      '<label class="fld"><span>Square side</span><input type="number" class="f-side" value="6" min="0" step="any"></label>' +
      '<label class="fld"><span>Rectangle length</span><input type="number" class="f-rl" value="6" min="0" step="any"></label>' +
      '<label class="fld"><span>Rectangle width</span><input type="number" class="f-rw" value="4" min="0" step="any"></label>' +
      '<label class="fld"><span>Triangle base</span><input type="number" class="f-tb" value="8" min="0" step="any"></label>' +
      '<label class="fld"><span>Triangle height</span><input type="number" class="f-th" value="6" min="0" step="any"></label>' +
      '<label class="fld"><span>Pyramid height</span><input type="number" class="f-h" value="9" min="0" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var shape = wrap.querySelector(".f-shape").value;
        var baseArea, baseStep;
        if (shape === "square") {
          var side = pos(num(wrap, ".f-side"), "The square side");
          baseArea = side * side;
          baseStep = "Base area (square) = side² = " + ds(side) + "² = " + ds(baseArea);
        } else if (shape === "rectangle") {
          var rl = pos(num(wrap, ".f-rl"), "The rectangle length"), rw = pos(num(wrap, ".f-rw"), "The rectangle width");
          baseArea = rl * rw;
          baseStep = "Base area (rectangle) = length × width = " + ds(rl) + " × " + ds(rw) + " = " + ds(baseArea);
        } else {
          var tb = pos(num(wrap, ".f-tb"), "The triangle base"), th = pos(num(wrap, ".f-th"), "The triangle height");
          baseArea = 0.5 * tb * th;
          baseStep = "Base area (triangle) = ½ × base × height = ½ × " + ds(tb) + " × " + ds(th) + " = " + ds(baseArea);
        }
        var r = F.pyramid(baseArea, num(wrap, ".f-h"));
        out.innerHTML = statGrid([["Base area", ds(r.baseArea)], ["Volume", ds(r.volume)]]) + workHtml([baseStep].concat(r.steps));
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
    update();
  }, F.pyramid);

  /* ================= 12. Prism Volume Calculator ================= */
  TK.register("prism-volume-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Cross-section shape</span><select class="f-shape">' +
      '<option value="triangle" selected>Triangle</option>' +
      '<option value="rectangle">Rectangle</option>' +
      '<option value="trapezium">Trapezium</option></select></label>' +
      '<label class="fld"><span>Triangle base</span><input type="number" class="f-tb" value="8" min="0" step="any"></label>' +
      '<label class="fld"><span>Triangle height</span><input type="number" class="f-th" value="5" min="0" step="any"></label>' +
      '<label class="fld"><span>Rectangle length</span><input type="number" class="f-rl" value="5" min="0" step="any"></label>' +
      '<label class="fld"><span>Rectangle width</span><input type="number" class="f-rw" value="4" min="0" step="any"></label>' +
      '<label class="fld"><span>Trapezium parallel side a</span><input type="number" class="f-za" value="8" min="0" step="any"></label>' +
      '<label class="fld"><span>Trapezium parallel side b</span><input type="number" class="f-zb" value="6" min="0" step="any"></label>' +
      '<label class="fld"><span>Trapezium height</span><input type="number" class="f-zh" value="4" min="0" step="any"></label>' +
      '<label class="fld"><span>Prism length</span><input type="number" class="f-len" value="10" min="0" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var shape = wrap.querySelector(".f-shape").value;
        var baseArea, baseStep;
        if (shape === "triangle") {
          var tb = pos(num(wrap, ".f-tb"), "The triangle base"), th = pos(num(wrap, ".f-th"), "The triangle height");
          baseArea = 0.5 * tb * th;
          baseStep = "Cross-section area (triangle) = ½ × base × height = ½ × " + ds(tb) + " × " + ds(th) + " = " + ds(baseArea);
        } else if (shape === "rectangle") {
          var rl = pos(num(wrap, ".f-rl"), "The rectangle length"), rw = pos(num(wrap, ".f-rw"), "The rectangle width");
          baseArea = rl * rw;
          baseStep = "Cross-section area (rectangle) = length × width = " + ds(rl) + " × " + ds(rw) + " = " + ds(baseArea);
        } else {
          var za = pos(num(wrap, ".f-za"), "The first parallel side"), zb = pos(num(wrap, ".f-zb"), "The second parallel side"), zh = pos(num(wrap, ".f-zh"), "The trapezium height");
          baseArea = 0.5 * (za + zb) * zh;
          baseStep = "Cross-section area (trapezium) = ½ × (a + b) × height = ½ × (" + ds(za) + " + " + ds(zb) + ") × " + ds(zh) + " = " + ds(baseArea);
        }
        var r = F.prism(baseArea, num(wrap, ".f-len"));
        out.innerHTML = statGrid([["Cross-section area", ds(r.baseArea)], ["Volume", ds(r.volume)]]) + workHtml([baseStep].concat(r.steps));
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
    update();
  }, F.prism);

  /* ================= 13. Polygon Interior Angle Calculator ================= */
  TK.register("polygon-interior-angle-calculator", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>Number of sides</span><input type="number" class="f-n" value="6" min="3" step="1"></label>' +
      '<p class="note">The per-angle results are for a regular polygon, where every side and every angle is equal.</p>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F.polygon(num(wrap, ".f-n"));
        out.innerHTML = statGrid([["Sum of interior angles", ds(r.sumOfAngles) + "°"], ["Each interior angle (regular)", ds(r.interiorAngle) + "°"], ["Each exterior angle (regular)", ds(r.exteriorAngle) + "°"]]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
    update();
  }, F.polygon);

  /* ================= 14. Pythagoras Theorem Solver ================= */
  TK.register("pythagoras-theorem-solver", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<label class="fld"><span>What are you finding?</span><select class="f-mode">' +
      '<option value="hypotenuse" selected>The hypotenuse (from the two shorter sides)</option>' +
      '<option value="leg">A shorter side / leg (from the hypotenuse and one leg)</option></select></label>' +
      '<label class="fld"><span>First value — a leg (for "leg" mode: the known leg)</span><input type="number" class="f-a" value="3" min="0" step="any"></label>' +
      '<label class="fld"><span>Second value — the other leg (for "leg" mode: the hypotenuse)</span><input type="number" class="f-b" value="4" min="0" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var mode = wrap.querySelector(".f-mode").value;
        var r = F.pythagoras(mode, num(wrap, ".f-a"), num(wrap, ".f-b"));
        out.innerHTML = statGrid([[mode === "hypotenuse" ? "Hypotenuse" : "Missing leg", ds(r.result)]]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
    update();
  }, F.pythagoras);
})();
