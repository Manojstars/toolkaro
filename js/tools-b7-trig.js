// ToolKaro Batch 7 — Trigonometry & triangles (Maths Lab).
// All angles in this module are in DEGREES. All logic is pure and
// deterministic, exposed as the third argument to TK.register so tests
// can call it without driving the UI. Original code.
(function () {
  "use strict";

  /* ---------- helpers ---------- */
  function fmt(n) {
    if (typeof n !== "number" || !isFinite(n)) throw new Error("That calculation did not give a finite number.");
    return parseFloat(n.toFixed(6));
  }
  function num(v, msg) {
    var n = Number(v);
    if (!isFinite(n)) throw new Error(msg || "Enter a number.");
    return n;
  }
  function pos(v, msg) {
    var n = num(v, msg);
    if (n <= 0) throw new Error(msg || "Enter a value above zero.");
    return n;
  }
  function deg2rad(d) { return d * Math.PI / 180; }
  function rad2deg(r) { return r * 180 / Math.PI; }
  function angleInRange(v, msg) {
    var n = num(v, msg);
    if (n <= 0 || n >= 180) throw new Error(msg || "Angles in a triangle must be more than 0° and less than 180°.");
    return n;
  }
  function norm360(n) {
    var r = n % 360;
    if (r < 0) r += 360;
    return r;
  }
  function pad3(n) {
    var s = String(fmt(n));
    var parts = s.split(".");
    var whole = parts[0];
    while (whole.length < 3) whole = "0" + whole;
    return parts.length > 1 ? whole + "." + parts[1] : whole;
  }

  /* ---------- 1. Sine, cosine and tangent of an angle ---------- */
  function sinCosTan(angleDeg) {
    var a = num(angleDeg, "Enter an angle in degrees.");
    var rad = deg2rad(a);
    var s = fmt(Math.sin(rad));
    var c = fmt(Math.cos(rad));
    var q = a / 90;
    var nearest = Math.round(q);
    var isOddMultipleOf90 = Math.abs(q - nearest) < 1e-9 && Math.abs(nearest) % 2 === 1;
    var steps = [
      "Convert the angle to radians for the working: " + a + "° × π ÷ 180 = " + fmt(rad) + " rad.",
      "sin(" + a + "°) = " + s + ".",
      "cos(" + a + "°) = " + c + "."
    ];
    if (isOddMultipleOf90) {
      steps.push("tan(" + a + "°) = sin ÷ cos, and cos(" + a + "°) = 0, so tan is undefined — you cannot divide by zero.");
      return { sin: s, cos: c, tan: null, note: "undefined", steps: steps };
    }
    var t = fmt(Math.tan(rad));
    steps.push("tan(" + a + "°) = sin ÷ cos = " + t + ".");
    return { sin: s, cos: c, tan: t, steps: steps };
  }

  /* ---------- 2. Inverse trigonometric functions ---------- */
  function inverseTrig(fn, value) {
    var f = String(fn == null ? "" : fn).trim().toLowerCase();
    if (f !== "sin" && f !== "cos" && f !== "tan") throw new Error("Choose sin, cos or tan.");
    var v = num(value, "Enter a value.");
    if ((f === "sin" || f === "cos") && (v < -1 || v > 1)) {
      throw new Error("For sin and cos the value must be between −1 and 1.");
    }
    var raw, rangeText;
    if (f === "sin") { raw = rad2deg(Math.asin(v)); rangeText = "−90° to 90°"; }
    else if (f === "cos") { raw = rad2deg(Math.acos(v)); rangeText = "0° to 180°"; }
    else { raw = rad2deg(Math.atan(v)); rangeText = "−90° to 90°"; }
    var angle = fmt(raw);
    return {
      angle: angle,
      steps: [
        "Use the inverse function: angle = " + (f === "sin" ? "sin⁻¹" : f === "cos" ? "cos⁻¹" : "tan⁻¹") + "(" + v + ").",
        "Take the principal value, which for " + f + "⁻¹ lies between " + rangeText + ".",
        "Convert the answer to degrees: angle = " + angle + "°."
      ]
    };
  }

  /* ---------- 3. Sine rule ---------- */
  var sineRule = {
    side: function (a, angleA, angleB) {
      a = pos(a, "Side a must be more than 0.");
      angleA = angleInRange(angleA, "Angle A must be more than 0° and less than 180°.");
      angleB = angleInRange(angleB, "Angle B must be more than 0° and less than 180°.");
      if (angleA + angleB >= 180) throw new Error("Angles A and B add up to 180° or more, so no such triangle exists.");
      var result = fmt(a * Math.sin(deg2rad(angleB)) / Math.sin(deg2rad(angleA)));
      return {
        result: result,
        steps: [
          "Sine rule: a ÷ sin(A) = b ÷ sin(B), so b = a × sin(B) ÷ sin(A).",
          "Substitute: b = " + a + " × sin(" + angleB + "°) ÷ sin(" + angleA + "°).",
          "b = " + a + " × " + fmt(Math.sin(deg2rad(angleB))) + " ÷ " + fmt(Math.sin(deg2rad(angleA))) + " = " + result + "."
        ]
      };
    },
    angle: function (a, b, angleA) {
      a = pos(a, "Side a must be more than 0.");
      b = pos(b, "Side b must be more than 0.");
      angleA = angleInRange(angleA, "Angle A must be more than 0° and less than 180°.");
      var arg = b * Math.sin(deg2rad(angleA)) / a;
      if (arg > 1) throw new Error("No such triangle — b × sin(A) ÷ a is more than 1, so sin(B) has no solution.");
      if (arg > 1 - 1e-12) arg = 1;
      var raw = rad2deg(Math.asin(arg));
      var result = fmt(raw);
      var alternate = fmt(180 - raw);
      return {
        result: result,
        alternate: alternate,
        steps: [
          "Sine rule: sin(B) ÷ b = sin(A) ÷ a, so sin(B) = b × sin(A) ÷ a.",
          "Substitute: sin(B) = " + b + " × sin(" + angleA + "°) ÷ " + a + " = " + fmt(arg) + ".",
          "B = sin⁻¹(" + fmt(arg) + ") = " + result + "°.",
          "Ambiguous case: sin(180° − B) = sin(B), so B could also be 180° − " + result + "° = " + alternate + "°. Check the diagram to see which one fits."
        ]
      };
    }
  };

  /* ---------- 4. Cosine rule ---------- */
  var cosineRule = {
    side: function (b, c, angleA) {
      b = pos(b, "Side b must be more than 0.");
      c = pos(c, "Side c must be more than 0.");
      angleA = angleInRange(angleA, "Angle A must be more than 0° and less than 180°.");
      var inside = b * b + c * c - 2 * b * c * Math.cos(deg2rad(angleA));
      if (inside < 0) throw new Error("Those values do not form a triangle.");
      var result = fmt(Math.sqrt(inside));
      return {
        result: result,
        steps: [
          "Cosine rule: a² = b² + c² − 2bc × cos(A). Angle A is the angle between sides b and c, opposite side a.",
          "Substitute: a² = " + b + "² + " + c + "² − 2 × " + b + " × " + c + " × cos(" + angleA + "°) = " + fmt(inside) + ".",
          "Take the square root: a = √" + fmt(inside) + " = " + result + "."
        ]
      };
    },
    angle: function (a, b, c) {
      a = pos(a, "Side a must be more than 0.");
      b = pos(b, "Side b must be more than 0.");
      c = pos(c, "Side c must be more than 0.");
      if (a >= b + c || b >= a + c || c >= a + b) throw new Error("Those sides do not form a triangle — each side must be shorter than the other two added together.");
      var arg = (b * b + c * c - a * a) / (2 * b * c);
      if (arg < -1 || arg > 1) throw new Error("Those sides do not form a triangle.");
      var result = fmt(rad2deg(Math.acos(arg)));
      return {
        result: result,
        steps: [
          "Cosine rule rearranged: cos(A) = (b² + c² − a²) ÷ (2bc). Angle A is the angle opposite side a.",
          "Substitute: cos(A) = (" + b + "² + " + c + "² − " + a + "²) ÷ (2 × " + b + " × " + c + ") = " + fmt(arg) + ".",
          "A = cos⁻¹(" + fmt(arg) + ") = " + result + "°."
        ]
      };
    }
  };

  /* ---------- 5. Third angle of a triangle ---------- */
  function triangleAngle(a, b) {
    a = num(a, "Enter the first angle in degrees.");
    b = num(b, "Enter the second angle in degrees.");
    if (a <= 0) throw new Error("The first angle must be more than 0°.");
    if (b <= 0) throw new Error("The second angle must be more than 0°.");
    if (a + b >= 180) throw new Error("The two angles add up to 180° or more, so no angle is left for the third corner.");
    var third = fmt(180 - a - b);
    var all = [a, b, third];
    var type = all.some(function (x) { return x === 90; }) ? "right-angled"
      : all.some(function (x) { return x > 90; }) ? "obtuse" : "acute";
    return {
      third: third,
      type: type,
      steps: [
        "The angles in a triangle add up to 180°.",
        "Third angle = 180° − " + a + "° − " + b + "° = " + third + "°.",
        type === "right-angled" ? "One angle is exactly 90°, so the triangle is right-angled."
          : type === "obtuse" ? "One angle is more than 90°, so the triangle is obtuse."
          : "Every angle is less than 90°, so the triangle is acute."
      ]
    };
  }

  /* ---------- 6. Radians and degrees ---------- */
  function radianDegree(value, from) {
    var v = num(value, "Enter a value.");
    var f = String(from == null ? "" : from).trim().toLowerCase();
    if (f !== "deg" && f !== "rad") throw new Error("Choose whether you are converting from degrees or radians.");
    if (f === "deg") {
      var r = fmt(v * Math.PI / 180);
      return {
        result: r,
        steps: [
          "π rad = 180°, so radians = degrees × π ÷ 180.",
          "Substitute: " + v + " × π ÷ 180 = " + r + " rad."
        ]
      };
    }
    var d = fmt(v * 180 / Math.PI);
    return {
      result: d,
      steps: [
        "π rad = 180°, so degrees = radians × 180 ÷ π.",
        "Substitute: " + v + " × 180 ÷ π = " + d + "°."
      ]
    };
  }

  /* ---------- 7. Bearings ---------- */
  var bearingCalc = {
    backBearing: function (b) {
      var n = num(b, "Enter a bearing in degrees.");
      return fmt(norm360(n + 180));
    },
    turn: function (b, degrees, direction) {
      var start = num(b, "Enter a starting bearing in degrees.");
      var turnBy = num(degrees, "Enter how many degrees you turn.");
      var dir = String(direction == null ? "" : direction).trim().toLowerCase();
      if (dir !== "cw" && dir !== "ccw") throw new Error("Direction must be clockwise (cw) or anticlockwise (ccw).");
      var raw = dir === "cw" ? start + turnBy : start - turnBy;
      var result = fmt(norm360(raw));
      return {
        result: result,
        steps: [
          "Bearings are measured clockwise from north, so a clockwise turn adds to the bearing and an anticlockwise turn subtracts.",
          dir === "cw"
            ? "New bearing = " + fmt(norm360(start)) + "° + " + turnBy + "° = " + fmt(raw) + "°."
            : "New bearing = " + fmt(norm360(start)) + "° − " + turnBy + "° = " + fmt(raw) + "°.",
          "Bring it back into 0° to 360°: " + result + "°, written as the three-figure bearing " + pad3(result) + "°."
        ]
      };
    }
  };

  /* ---------- 8. Angle of elevation ---------- */
  function checkElevationAngle(v) {
    var n = num(v, "Enter an angle of elevation in degrees.");
    if (n <= 0 || n >= 90) throw new Error("The angle of elevation must be more than 0° and less than 90°.");
    return n;
  }
  var elevation = {
    angle: function (height, distance) {
      height = pos(height, "The height must be more than 0.");
      distance = pos(distance, "The distance must be more than 0.");
      var result = fmt(rad2deg(Math.atan(height / distance)));
      return {
        result: result,
        steps: [
          "tan(angle) = opposite ÷ adjacent = height ÷ distance along the ground.",
          "Substitute: tan(angle) = " + height + " ÷ " + distance + " = " + fmt(height / distance) + ".",
          "angle = tan⁻¹(" + fmt(height / distance) + ") = " + result + "°."
        ]
      };
    },
    height: function (angleDeg, distance) {
      angleDeg = checkElevationAngle(angleDeg);
      distance = pos(distance, "The distance must be more than 0.");
      var result = fmt(Math.tan(deg2rad(angleDeg)) * distance);
      return {
        result: result,
        steps: [
          "tan(angle) = opposite ÷ adjacent, so height = tan(angle) × distance.",
          "Substitute: height = tan(" + angleDeg + "°) × " + distance + " = " + fmt(Math.tan(deg2rad(angleDeg))) + " × " + distance + ".",
          "height = " + result + "."
        ]
      };
    },
    distance: function (angleDeg, height) {
      angleDeg = checkElevationAngle(angleDeg);
      height = pos(height, "The height must be more than 0.");
      var result = fmt(height / Math.tan(deg2rad(angleDeg)));
      return {
        result: result,
        steps: [
          "tan(angle) = opposite ÷ adjacent, so distance = height ÷ tan(angle).",
          "Substitute: distance = " + height + " ÷ tan(" + angleDeg + "°) = " + height + " ÷ " + fmt(Math.tan(deg2rad(angleDeg))) + ".",
          "distance = " + result + "."
        ]
      };
    }
  };

  /* ---------- shared render helpers ---------- */
  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(p[1]) + "</strong><span>" + TK.esc(p[0]) + "</span></div>";
    }).join("") + "</div>";
  }
  function errHtml(e) { return '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
  function workHtml(steps) {
    return '<p><strong>Working</strong></p>' + steps.map(function (s) { return "<p>" + TK.esc(s) + "</p>"; }).join("");
  }
  function bind(wrap, update) {
    wrap.querySelectorAll("input,select").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
  }
  var DEG_NOTE = '<p class="note">All angles in this module are in degrees.</p>';

  /* ================= 1. Sine Cosine Tangent Calculator ================= */
  TK.register("sine-cosine-tangent-calculator", function (root) {
    var wrap = TK.el(
      '<div>' + DEG_NOTE +
      '<label class="fld"><span>Angle (degrees)</span><input type="number" class="f-angle" value="30" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = sinCosTan(parseFloat(wrap.querySelector(".f-angle").value));
        out.innerHTML = statGrid([
          ["sin", r.sin], ["cos", r.cos],
          ["tan", r.tan === null ? "undefined" : r.tan]
        ]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update); update();
  }, sinCosTan);

  /* ================= 2. Inverse Trigonometric Calculator ================= */
  TK.register("inverse-trigonometric-calculator", function (root) {
    var wrap = TK.el(
      '<div>' + DEG_NOTE +
      '<p class="note">Principal values: sin⁻¹ gives −90° to 90°, cos⁻¹ gives 0° to 180°, and tan⁻¹ gives −90° to 90°. These are the standard ranges your calculator uses.</p>' +
      '<label class="fld"><span>Function</span><select class="f-fn">' +
      '<option value="sin" selected>sin⁻¹ (arcsine)</option><option value="cos">cos⁻¹ (arccosine)</option><option value="tan">tan⁻¹ (arctangent)</option></select></label>' +
      '<label class="fld"><span>Value</span><input type="number" class="f-value" value="0.5" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = inverseTrig(wrap.querySelector(".f-fn").value, parseFloat(wrap.querySelector(".f-value").value));
        out.innerHTML = statGrid([["Angle", r.angle + "°"]]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update); update();
  }, inverseTrig);

  /* ================= 3. Sine Rule Solver ================= */
  TK.register("sine-rule-solver", function (root) {
    var wrap = TK.el(
      '<div>' + DEG_NOTE +
      '<p class="note">Side a is opposite angle A, and side b is opposite angle B. In a ÷ sin(A) = b ÷ sin(B), you need three of the four values to find the fourth.</p>' +
      '<label class="fld"><span>What do you want to find?</span><select class="f-mode">' +
      '<option value="side" selected>A side — find side b</option><option value="angle">An angle — find angle B</option></select></label>' +
      '<label class="fld"><span>Side a</span><input type="number" class="f-a" value="10" step="any"></label>' +
      '<label class="fld"><span>Side b (angle mode only)</span><input type="number" class="f-b" value="10" step="any"></label>' +
      '<label class="fld"><span>Angle A (degrees)</span><input type="number" class="f-A" value="30" step="any"></label>' +
      '<label class="fld"><span>Angle B (degrees, side mode only)</span><input type="number" class="f-B" value="45" step="any"></label>' +
      '<div class="tool-out out"></div>' +
      '<p class="note">Finding an angle with the sine rule has an ambiguous case: because sin(180° − B) = sin(B), the second answer shown may also be possible. Always check your diagram — only one of the two will fit the triangle as drawn.</p></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var mode = wrap.querySelector(".f-mode").value;
        var a = parseFloat(wrap.querySelector(".f-a").value);
        var A = parseFloat(wrap.querySelector(".f-A").value);
        if (mode === "side") {
          var r = sineRule.side(a, A, parseFloat(wrap.querySelector(".f-B").value));
          out.innerHTML = statGrid([["Side b", r.result]]) + workHtml(r.steps);
        } else {
          var r2 = sineRule.angle(a, parseFloat(wrap.querySelector(".f-b").value), A);
          out.innerHTML = statGrid([["Angle B", r2.result + "°"], ["Or possibly angle B", r2.alternate + "°"]]) + workHtml(r2.steps) +
            '<p class="note">The second answer may also be possible — check the diagram before choosing.</p>';
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelector(".f-mode").addEventListener("change", function () {
      // Load the worked example for the mode just chosen.
      wrap.querySelector(".f-a").value = wrap.querySelector(".f-mode").value === "side" ? "10" : "8";
      update();
    });
    bind(wrap, update); update();
  }, sineRule);

  /* ================= 4. Cosine Rule Solver ================= */
  TK.register("cosine-rule-solver", function (root) {
    var wrap = TK.el(
      '<div>' + DEG_NOTE +
      '<p class="note">Angle A is the angle opposite side a — the angle between sides b and c. The label in the answer always says which side the angle faces.</p>' +
      '<label class="fld"><span>What do you want to find?</span><select class="f-mode">' +
      '<option value="angle" selected>An angle — find angle A, opposite side a</option><option value="side">A side — find side a</option></select></label>' +
      '<label class="fld"><span>Side a</span><input type="number" class="f-a" value="5" step="any"></label>' +
      '<label class="fld"><span>Side b</span><input type="number" class="f-b" value="3" step="any"></label>' +
      '<label class="fld"><span>Side c</span><input type="number" class="f-c" value="4" step="any"></label>' +
      '<label class="fld"><span>Angle A (degrees, side mode only) — opposite side a</span><input type="number" class="f-A" value="60" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var mode = wrap.querySelector(".f-mode").value;
        var b = parseFloat(wrap.querySelector(".f-b").value);
        var c = parseFloat(wrap.querySelector(".f-c").value);
        if (mode === "side") {
          var r = cosineRule.side(b, c, parseFloat(wrap.querySelector(".f-A").value));
          out.innerHTML = statGrid([["Side a", r.result]]) + workHtml(r.steps);
        } else {
          var r2 = cosineRule.angle(parseFloat(wrap.querySelector(".f-a").value), b, c);
          out.innerHTML = statGrid([["Angle A (opposite side a)", r2.result + "°"]]) + workHtml(r2.steps);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelector(".f-mode").addEventListener("change", function () {
      if (wrap.querySelector(".f-mode").value === "side") {
        wrap.querySelector(".f-b").value = "5"; wrap.querySelector(".f-c").value = "7"; wrap.querySelector(".f-A").value = "60";
      } else {
        wrap.querySelector(".f-a").value = "5"; wrap.querySelector(".f-b").value = "3"; wrap.querySelector(".f-c").value = "4";
      }
      update();
    });
    bind(wrap, update); update();
  }, cosineRule);

  /* ================= 5. Triangle Angle Finder ================= */
  TK.register("triangle-angle-finder", function (root) {
    var wrap = TK.el(
      '<div>' + DEG_NOTE +
      '<label class="fld"><span>First angle (degrees)</span><input type="number" class="f-a" value="50" step="any"></label>' +
      '<label class="fld"><span>Second angle (degrees)</span><input type="number" class="f-b" value="60" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = triangleAngle(parseFloat(wrap.querySelector(".f-a").value), parseFloat(wrap.querySelector(".f-b").value));
        out.innerHTML = statGrid([["Third angle", r.third + "°"], ["Triangle type", r.type]]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update); update();
  }, triangleAngle);

  /* ================= 6. Radian Degree Converter ================= */
  TK.register("radian-degree-converter-maths", function (root) {
    var wrap = TK.el(
      '<div>' +
      '<p class="note">π rad = 180°. This module works in degrees everywhere else, but radians are the unit used in higher maths — this converter switches between the two.</p>' +
      '<label class="fld"><span>Convert from</span><select class="f-from">' +
      '<option value="deg" selected>Degrees → radians</option><option value="rad">Radians → degrees</option></select></label>' +
      '<label class="fld"><span>Value</span><input type="number" class="f-value" value="180" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var from = wrap.querySelector(".f-from").value;
        var r = radianDegree(parseFloat(wrap.querySelector(".f-value").value), from);
        out.innerHTML = statGrid([[from === "deg" ? "Radians" : "Degrees", from === "deg" ? r.result + " rad" : r.result + "°"]]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update); update();
  }, radianDegree);

  /* ================= 7. Bearing Calculator ================= */
  TK.register("bearing-calculator", function (root) {
    var wrap = TK.el(
      '<div>' + DEG_NOTE +
      '<p class="note">A bearing is measured clockwise from north and is always written with three figures — so 50° is written 050°. Use this tool for a back bearing (the bearing of the return journey) or to turn from one bearing by a number of degrees.</p>' +
      '<label class="fld"><span>What do you want to do?</span><select class="f-mode">' +
      '<option value="back" selected>Back bearing</option><option value="turn">Turn from a bearing</option></select></label>' +
      '<label class="fld"><span>Bearing (degrees)</span><input type="number" class="f-b" value="50" step="any"></label>' +
      '<label class="fld"><span>Turn by (degrees, turn mode only)</span><input type="number" class="f-turn" value="90" step="any"></label>' +
      '<label class="fld"><span>Turn direction (turn mode only)</span><select class="f-dir">' +
      '<option value="cw" selected>Clockwise</option><option value="ccw">Anticlockwise</option></select></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var b = parseFloat(wrap.querySelector(".f-b").value);
        if (wrap.querySelector(".f-mode").value === "back") {
          var back = bearingCalc.backBearing(b);
          out.innerHTML = statGrid([["Back bearing", pad3(back) + "°"]]) +
            '<p><strong>Working</strong></p>' +
            "<p>A back bearing is the bearing in the exact opposite direction, so add 180°: " + fmt(norm360(b)) + "° + 180° = " + fmt(norm360(b) + 180) + "°.</p>" +
            "<p>Bring it back into 0° to 360°: " + back + "°, written as the three-figure bearing " + pad3(back) + "°.</p>";
        } else {
          var r = bearingCalc.turn(b, parseFloat(wrap.querySelector(".f-turn").value), wrap.querySelector(".f-dir").value);
          out.innerHTML = statGrid([["New bearing", pad3(r.result) + "°"]]) + workHtml(r.steps);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update); update();
  }, bearingCalc);

  /* ================= 8. Angle of Elevation Calculator ================= */
  TK.register("angle-of-elevation-calculator", function (root) {
    var wrap = TK.el(
      '<div>' + DEG_NOTE +
      '<p class="note">This uses the standard school model: the ground is level and the object stands vertical, so the height, the distance along the ground and the line of sight form a right-angled triangle. The angle of depression from the top of the object down to you is the same size as your angle of elevation (alternate angles).</p>' +
      '<label class="fld"><span>What do you want to find?</span><select class="f-mode">' +
      '<option value="angle" selected>The angle of elevation</option><option value="height">The height</option><option value="distance">The distance</option></select></label>' +
      '<label class="fld"><span>Height of the object</span><input type="number" class="f-h" value="10" step="any"></label>' +
      '<label class="fld"><span>Distance along the ground</span><input type="number" class="f-d" value="10" step="any"></label>' +
      '<label class="fld"><span>Angle of elevation (degrees, height and distance modes)</span><input type="number" class="f-ang" value="45" step="any"></label>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var mode = wrap.querySelector(".f-mode").value;
        var h = parseFloat(wrap.querySelector(".f-h").value);
        var d = parseFloat(wrap.querySelector(".f-d").value);
        var ang = parseFloat(wrap.querySelector(".f-ang").value);
        var r, label;
        if (mode === "angle") { r = elevation.angle(h, d); label = "Angle of elevation"; }
        else if (mode === "height") { r = elevation.height(ang, d); label = "Height"; }
        else { r = elevation.distance(ang, h); label = "Distance"; }
        out.innerHTML = statGrid([[label, mode === "angle" ? r.result + "°" : r.result]]) + workHtml(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelector(".f-mode").addEventListener("change", function () {
      var mode = wrap.querySelector(".f-mode").value;
      if (mode === "height") { wrap.querySelector(".f-ang").value = "45"; wrap.querySelector(".f-d").value = "20"; }
      if (mode === "distance") { wrap.querySelector(".f-ang").value = "45"; wrap.querySelector(".f-h").value = "20"; }
      if (mode === "angle") { wrap.querySelector(".f-h").value = "10"; wrap.querySelector(".f-d").value = "10"; }
      update();
    });
    bind(wrap, update); update();
  }, elevation);
})();
