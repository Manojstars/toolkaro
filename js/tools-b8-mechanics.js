// ToolKaro Batch 8 — Science Lab: Physics, mechanics.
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
    if (v === null || v === undefined || v === "" || !isFinite(n)) throw new Error("Enter a number for " + label + ".");
    return n;
  }
  function countNulls(obj, keys) {
    var c = 0;
    keys.forEach(function (k) { if (obj[k] === null || obj[k] === undefined) c++; });
    return c;
  }
  function checkOneNull(obj, keys, what) {
    if (!obj || typeof obj !== "object") throw new Error("Give the values for " + what + ".");
    var c = countNulls(obj, keys);
    if (c === 0) throw new Error("Leave exactly one value blank to solve for it — at the moment none is blank.");
    if (c > 1) throw new Error("Leave exactly one value blank to solve for it — at the moment " + c + " are blank.");
  }
  var G = 9.81;

  var F1 = {
    speed: function (distance, time) {
      distance = num(distance, "distance"); time = num(time, "time");
      if (time <= 0) throw new Error("Time must be more than 0 — you cannot divide by zero time.");
      if (distance < 0) throw new Error("Distance cannot be negative.");
      var speed = fmt(distance / time);
      return { speed: speed, steps: ["Speed = distance ÷ time (v = d ÷ t).", "v = " + fmt(distance) + " m ÷ " + fmt(time) + " s = " + speed + " m/s."] };
    },
    acceleration: function (vInitial, vFinal, time) {
      vInitial = num(vInitial, "initial velocity"); vFinal = num(vFinal, "final velocity"); time = num(time, "time");
      if (time <= 0) throw new Error("Time must be more than 0 — you cannot divide by zero time.");
      var a = fmt((vFinal - vInitial) / time);
      return { acceleration: a, steps: ["Acceleration = change in velocity ÷ time (a = (v − u) ÷ t).", "a = (" + fmt(vFinal) + " − " + fmt(vInitial) + ") ÷ " + fmt(time) + " = " + fmt(vFinal - vInitial) + " ÷ " + fmt(time) + " = " + a + " m/s²."] };
    },
    finalVelocity: function (vInitial, acceleration, time) {
      vInitial = num(vInitial, "initial velocity"); acceleration = num(acceleration, "acceleration"); time = num(time, "time");
      if (time < 0) throw new Error("Time cannot be negative.");
      var v = fmt(vInitial + acceleration * time);
      return { finalVelocity: v, steps: ["Final velocity: v = u + at.", "v = " + fmt(vInitial) + " + " + fmt(acceleration) + " × " + fmt(time) + " = " + fmt(vInitial) + " + " + fmt(acceleration * time) + " = " + v + " m/s."] };
    },
    distanceTravelled: function (vInitial, acceleration, time) {
      vInitial = num(vInitial, "initial velocity"); acceleration = num(acceleration, "acceleration"); time = num(time, "time");
      if (time < 0) throw new Error("Time cannot be negative.");
      var s = fmt(vInitial * time + 0.5 * acceleration * time * time);
      return { distance: s, steps: ["Distance: s = ut + ½at².", "s = " + fmt(vInitial) + " × " + fmt(time) + " + ½ × " + fmt(acceleration) + " × " + fmt(time) + "² = " + fmt(vInitial * time) + " + " + fmt(0.5 * acceleration * time * time) + " = " + s + " m."] };
    }
  };

  var F2 = {
    solve: function (obj) {
      checkOneNull(obj, ["F", "m", "a"], "force, mass and acceleration");
      var F = obj.F == null ? null : num(obj.F, "force");
      var m = obj.m == null ? null : num(obj.m, "mass");
      var a = obj.a == null ? null : num(obj.a, "acceleration");
      var steps = ["Newton's second law: F = m × a."];
      if (F === null) {
        if (m <= 0) throw new Error("Mass must be more than 0.");
        F = fmt(m * a);
        steps.push("F = " + fmt(m) + " kg × " + fmt(a) + " m/s² = " + F + " N.");
      } else if (m === null) {
        if (a === 0) throw new Error("Acceleration is 0, so mass cannot be worked out — that would divide by zero.");
        m = fmt(F / a);
        steps.push("m = F ÷ a = " + fmt(F) + " ÷ " + fmt(a) + " = " + m + " kg.");
      } else {
        if (m === 0) throw new Error("Mass is 0, so acceleration cannot be worked out — that would divide by zero.");
        a = fmt(F / m);
        steps.push("a = F ÷ m = " + fmt(F) + " ÷ " + fmt(m) + " = " + a + " m/s².");
      }
      return { F: F, m: m, a: a, steps: steps };
    }
  };

  var F3 = {
    solve: function (obj) {
      checkOneNull(obj, ["KE", "m", "v"], "kinetic energy, mass and speed");
      var KE = obj.KE == null ? null : num(obj.KE, "kinetic energy");
      var m = obj.m == null ? null : num(obj.m, "mass");
      var v = obj.v == null ? null : num(obj.v, "speed");
      var steps = ["Kinetic energy: KE = ½mv²."];
      if (KE === null) {
        if (m <= 0) throw new Error("Mass must be more than 0.");
        KE = fmt(0.5 * m * v * v);
        steps.push("KE = ½ × " + fmt(m) + " × " + fmt(v) + "² = ½ × " + fmt(m) + " × " + fmt(v * v) + " = " + KE + " J.");
      } else if (m === null) {
        if (KE < 0) throw new Error("Kinetic energy cannot be negative.");
        if (v === 0) throw new Error("Speed is 0, so mass cannot be worked out — that would divide by zero.");
        m = fmt((2 * KE) / (v * v));
        steps.push("m = 2KE ÷ v² = " + fmt(2 * KE) + " ÷ " + fmt(v * v) + " = " + m + " kg.");
      } else {
        if (KE < 0) throw new Error("Kinetic energy cannot be negative.");
        if (m <= 0) throw new Error("Mass must be more than 0.");
        v = fmt(Math.sqrt((2 * KE) / m));
        steps.push("v = √(2KE ÷ m) = √(" + fmt(2 * KE) + " ÷ " + fmt(m) + ") = √" + fmt((2 * KE) / m) + " = " + v + " m/s.");
      }
      return { KE: KE, m: m, v: v, steps: steps };
    }
  };

  var F4 = {
    solve: function (obj) {
      checkOneNull(obj, ["PE", "m", "h"], "potential energy, mass and height");
      var PE = obj.PE == null ? null : num(obj.PE, "potential energy");
      var m = obj.m == null ? null : num(obj.m, "mass");
      var h = obj.h == null ? null : num(obj.h, "height");
      var steps = ["Gravitational potential energy: PE = mgh, with g = 9.81 m/s²."];
      if (PE === null) {
        if (m <= 0) throw new Error("Mass must be more than 0.");
        PE = fmt(m * G * h);
        steps.push("PE = " + fmt(m) + " × 9.81 × " + fmt(h) + " = " + PE + " J.");
      } else if (m === null) {
        if (h === 0) throw new Error("Height is 0, so mass cannot be worked out — that would divide by zero.");
        m = fmt(PE / (G * h));
        steps.push("m = PE ÷ (g × h) = " + fmt(PE) + " ÷ (9.81 × " + fmt(h) + ") = " + fmt(PE) + " ÷ " + fmt(G * h) + " = " + m + " kg.");
      } else {
        if (m <= 0) throw new Error("Mass must be more than 0.");
        h = fmt(PE / (m * G));
        steps.push("h = PE ÷ (m × g) = " + fmt(PE) + " ÷ (" + fmt(m) + " × 9.81) = " + fmt(PE) + " ÷ " + fmt(m * G) + " = " + h + " m.");
      }
      return { PE: PE, m: m, h: h, steps: steps };
    }
  };

  var F5 = {
    solve: function (obj) {
      checkOneNull(obj, ["p", "m", "v"], "momentum, mass and velocity");
      var p = obj.p == null ? null : num(obj.p, "momentum");
      var m = obj.m == null ? null : num(obj.m, "mass");
      var v = obj.v == null ? null : num(obj.v, "velocity");
      var steps = ["Momentum: p = m × v."];
      if (p === null) {
        p = fmt(m * v);
        steps.push("p = " + fmt(m) + " kg × " + fmt(v) + " m/s = " + p + " kg·m/s.");
      } else if (m === null) {
        if (v === 0) throw new Error("Velocity is 0, so mass cannot be worked out — that would divide by zero.");
        m = fmt(p / v);
        steps.push("m = p ÷ v = " + fmt(p) + " ÷ " + fmt(v) + " = " + m + " kg.");
      } else {
        if (m === 0) throw new Error("Mass is 0, so velocity cannot be worked out — that would divide by zero.");
        v = fmt(p / m);
        steps.push("v = p ÷ m = " + fmt(p) + " ÷ " + fmt(m) + " = " + v + " m/s.");
      }
      return { p: p, m: m, v: v, steps: steps };
    }
  };

  var F6 = {
    friction: function (mu, mass, appliedForce) {
      mu = num(mu, "coefficient of friction"); mass = num(mass, "mass");
      if (mu < 0) throw new Error("The coefficient of friction μ cannot be negative.");
      if (mass <= 0) throw new Error("Mass must be more than 0.");
      var applied = null;
      if (appliedForce !== null && appliedForce !== undefined) {
        applied = num(appliedForce, "applied force");
        if (applied < 0) throw new Error("Applied force cannot be negative.");
      }
      var weight = fmt(mass * G);
      var normalForce = weight;
      var frictionForce = fmt(mu * normalForce);
      var steps = ["Weight = m × g = " + fmt(mass) + " × 9.81 = " + weight + " N.",
        "On a flat horizontal surface the normal force N equals the weight, so N = " + normalForce + " N.",
        "Maximum friction: f = μN = " + fmt(mu) + " × " + fmt(normalForce) + " = " + frictionForce + " N."];
      var netForce = null, moves = null;
      if (applied === null) {
        steps.push("No applied force was given, so whether the object moves is not worked out.");
      } else if (applied <= frictionForce) {
        netForce = 0; moves = false;
        steps.push("Applied force " + fmt(applied) + " N is not more than the maximum friction " + frictionForce + " N, so friction matches the push, the net force is 0 N and the object does not move.");
      } else {
        netForce = fmt(applied - frictionForce); moves = true;
        steps.push("Applied force " + fmt(applied) + " N is more than the maximum friction " + frictionForce + " N, so the object moves. Using the same μ for kinetic friction (a simplification), net force = " + fmt(applied) + " − " + frictionForce + " = " + netForce + " N.");
      }
      return { weight: weight, normalForce: normalForce, frictionForce: frictionForce, appliedForce: applied, netForce: netForce, moves: moves, steps: steps };
    }
  };

  var F7 = {
    projectile: function (speed, angleDeg) {
      speed = num(speed, "launch speed"); angleDeg = num(angleDeg, "launch angle");
      if (speed <= 0) throw new Error("Launch speed must be more than 0.");
      if (angleDeg <= 0 || angleDeg > 90) throw new Error("Launch angle must be more than 0° and at most 90°.");
      var rad = angleDeg * Math.PI / 180;
      var vx = fmt(speed * Math.cos(rad));
      var vy = fmt(speed * Math.sin(rad));
      var flightTime = fmt(2 * speed * Math.sin(rad) / G);
      var maxHeight = fmt(speed * speed * Math.sin(rad) * Math.sin(rad) / (2 * G));
      var range = fmt(speed * speed * Math.sin(2 * rad) / G);
      var steps = ["Split the launch velocity: vx = u·cosθ and vy = u·sinθ, with u = " + fmt(speed) + " m/s, θ = " + fmt(angleDeg) + "° and g = 9.81 m/s².",
        "vx = " + fmt(speed) + " × cos(" + fmt(angleDeg) + "°) = " + vx + " m/s. vy = " + fmt(speed) + " × sin(" + fmt(angleDeg) + "°) = " + vy + " m/s.",
        "Flight time: T = 2u·sinθ ÷ g = 2 × " + fmt(speed) + " × sin(" + fmt(angleDeg) + "°) ÷ 9.81 = " + flightTime + " s.",
        "Maximum height: H = u²sin²θ ÷ (2g) = " + fmt(speed) + "² × sin²(" + fmt(angleDeg) + "°) ÷ (2 × 9.81) = " + maxHeight + " m.",
        "Range: R = u²sin(2θ) ÷ g = " + fmt(speed) + "² × sin(" + fmt(2 * angleDeg) + "°) ÷ 9.81 = " + range + " m."];
      return { range: range, maxHeight: maxHeight, flightTime: flightTime, vx: vx, vy: vy, steps: steps };
    }
  };

  var F8 = {
    period: function (length, g) {
      length = num(length, "length");
      var gg = (g === null || g === undefined) ? G : num(g, "g");
      if (length <= 0) throw new Error("Length must be more than 0.");
      if (gg <= 0) throw new Error("g must be more than 0.");
      var period = fmt(2 * Math.PI * Math.sqrt(length / gg));
      var frequency = fmt(1 / (2 * Math.PI * Math.sqrt(length / gg)));
      return { period: period, frequency: frequency, steps: ["Period: T = 2π√(L/g), with L = " + fmt(length) + " m and g = " + fmt(gg) + " m/s².", "T = 2π × √(" + fmt(length) + " ÷ " + fmt(gg) + ") = 2π × √" + fmt(length / gg) + " = " + period + " s.", "Frequency: f = 1 ÷ T = 1 ÷ " + period + " = " + frequency + " Hz."] };
    },
    lengthForPeriod: function (periodVal, g) {
      periodVal = num(periodVal, "period");
      var gg = (g === null || g === undefined) ? G : num(g, "g");
      if (periodVal <= 0) throw new Error("Period must be more than 0.");
      if (gg <= 0) throw new Error("g must be more than 0.");
      var length = fmt(gg * periodVal * periodVal / (4 * Math.PI * Math.PI));
      return { length: length, steps: ["Rearrange T = 2π√(L/g) to get L = gT² ÷ (4π²), with T = " + fmt(periodVal) + " s and g = " + fmt(gg) + " m/s².", "L = " + fmt(gg) + " × " + fmt(periodVal) + "² ÷ (4π²) = " + fmt(gg * periodVal * periodVal) + " ÷ " + fmt(4 * Math.PI * Math.PI) + " = " + length + " m."] };
    }
  };

  var F9 = {
    workPower: function (force, distance, time) {
      force = num(force, "force"); distance = num(distance, "distance"); time = num(time, "time");
      if (time <= 0) throw new Error("Time must be more than 0 — you cannot divide by zero time.");
      if (force < 0 || distance < 0 || time < 0) throw new Error("Force, distance and time cannot be negative.");
      var work = fmt(force * distance);
      var power = fmt(work / time);
      return { work: work, power: power, steps: ["Work done: W = F × d = " + fmt(force) + " N × " + fmt(distance) + " m = " + work + " J.", "Power: P = W ÷ t = " + work + " ÷ " + fmt(time) + " = " + power + " W."] };
    }
  };

  var F10 = {
    solve: function (obj) {
      checkOneNull(obj, ["P", "F", "A"], "pressure, force and area");
      var P = obj.P == null ? null : num(obj.P, "pressure");
      var F = obj.F == null ? null : num(obj.F, "force");
      var A = obj.A == null ? null : num(obj.A, "area");
      var steps = ["Pressure: P = F ÷ A. Pressure is measured in pascals (Pa), where 1 Pa = 1 N/m²."];
      if (P === null) {
        if (A === 0) throw new Error("Area is 0, so pressure cannot be worked out — that would divide by zero.");
        P = fmt(F / A);
        steps.push("P = " + fmt(F) + " N ÷ " + fmt(A) + " m² = " + P + " Pa.");
      } else if (F === null) {
        F = fmt(P * A);
        steps.push("F = P × A = " + fmt(P) + " × " + fmt(A) + " = " + F + " N.");
      } else {
        if (P === 0) throw new Error("Pressure is 0, so area cannot be worked out — that would divide by zero.");
        A = fmt(F / P);
        steps.push("A = F ÷ P = " + fmt(F) + " ÷ " + fmt(P) + " = " + A + " m².");
      }
      return { P: P, F: F, A: A, steps: steps };
    }
  };

  /* ---------- render helpers ---------- */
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
    if (v === null || String(v).trim() === "") return null;
    return parseFloat(v);
  }
  function valOpt(wrap, cls) {
    var el = wrap.querySelector("." + cls);
    if (!el || String(el.value).trim() === "") return null;
    return parseFloat(el.value);
  }

  /* ================= 1. Speed Velocity Acceleration ================= */
  TK.register("speed-velocity-acceleration-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>What to calculate</span><select class="f-mode"><option value="speed" selected>Speed (v = d ÷ t)</option><option value="acceleration">Acceleration (a = (v − u) ÷ t)</option><option value="finalVelocity">Final velocity (v = u + at)</option><option value="distance">Distance travelled (s = ut + ½at²)</option></select></label>' +
      '<div class="mode mode-speed"><label class="fld"><span>Distance (m)</span><input type="number" class="f-sd" value="100" step="any"></label><label class="fld"><span>Time (s)</span><input type="number" class="f-st" value="20" step="any"></label></div>' +
      '<div class="mode mode-acceleration" hidden><label class="fld"><span>Initial velocity u (m/s)</span><input type="number" class="f-au" value="0" step="any"></label><label class="fld"><span>Final velocity v (m/s)</span><input type="number" class="f-av" value="20" step="any"></label><label class="fld"><span>Time (s)</span><input type="number" class="f-at" value="4" step="any"></label></div>' +
      '<div class="mode mode-finalVelocity" hidden><label class="fld"><span>Initial velocity u (m/s)</span><input type="number" class="f-fu" value="5" step="any"></label><label class="fld"><span>Acceleration a (m/s²)</span><input type="number" class="f-fa" value="2" step="any"></label><label class="fld"><span>Time (s)</span><input type="number" class="f-ft" value="3" step="any"></label></div>' +
      '<div class="mode mode-distance" hidden><label class="fld"><span>Initial velocity u (m/s)</span><input type="number" class="f-du" value="0" step="any"></label><label class="fld"><span>Acceleration a (m/s²)</span><input type="number" class="f-da" value="10" step="any"></label><label class="fld"><span>Time (s)</span><input type="number" class="f-dt" value="2" step="any"></label></div>' +
      '<p class="note">Speed uses distance (always positive); velocity and acceleration can be negative when direction reverses. These formulas assume constant acceleration.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      var mode = wrap.querySelector(".f-mode").value;
      wrap.querySelectorAll(".mode").forEach(function (d) { d.hidden = true; });
      var active = wrap.querySelector(".mode-" + mode);
      if (active) active.hidden = false;
      try {
        var r, pairs;
        if (mode === "speed") { r = F1.speed(val(wrap, "f-sd"), val(wrap, "f-st")); pairs = [["Speed", r.speed + " m/s"]]; }
        else if (mode === "acceleration") { r = F1.acceleration(val(wrap, "f-au"), val(wrap, "f-av"), val(wrap, "f-at")); pairs = [["Acceleration", r.acceleration + " m/s²"]]; }
        else if (mode === "finalVelocity") { r = F1.finalVelocity(val(wrap, "f-fu"), val(wrap, "f-fa"), val(wrap, "f-ft")); pairs = [["Final velocity", r.finalVelocity + " m/s"]]; }
        else { r = F1.distanceTravelled(val(wrap, "f-du"), val(wrap, "f-da"), val(wrap, "f-dt")); pairs = [["Distance", r.distance + " m"]]; }
        out.innerHTML = statGrid(pairs) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F1);

  /* ================= 2. Newton Second Law ================= */
  TK.register("newton-second-law-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Force F (N) — leave blank to solve</span><input type="number" class="f-F" value="" step="any"></label>' +
      '<label class="fld"><span>Mass m (kg)</span><input type="number" class="f-m" value="2" step="any"></label>' +
      '<label class="fld"><span>Acceleration a (m/s²)</span><input type="number" class="f-a" value="3" step="any"></label>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F2.solve({ F: valOrNull(wrap, "f-F"), m: valOrNull(wrap, "f-m"), a: valOrNull(wrap, "f-a") });
        out.innerHTML = statGrid([["Force F", r.F + " N"], ["Mass m", r.m + " kg"], ["Acceleration a", r.a + " m/s²"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F2.solve);

  /* ================= 3. Kinetic Energy ================= */
  TK.register("kinetic-energy-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Kinetic energy KE (J) — leave blank to solve</span><input type="number" class="f-KE" value="" step="any"></label>' +
      '<label class="fld"><span>Mass m (kg)</span><input type="number" class="f-m" value="2" step="any"></label>' +
      '<label class="fld"><span>Speed v (m/s)</span><input type="number" class="f-v" value="3" step="any"></label>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F3.solve({ KE: valOrNull(wrap, "f-KE"), m: valOrNull(wrap, "f-m"), v: valOrNull(wrap, "f-v") });
        out.innerHTML = statGrid([["Kinetic energy", r.KE + " J"], ["Mass m", r.m + " kg"], ["Speed v", r.v + " m/s"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F3.solve);

  /* ================= 4. Potential Energy ================= */
  TK.register("potential-energy-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Potential energy PE (J) — leave blank to solve</span><input type="number" class="f-PE" value="" step="any"></label>' +
      '<label class="fld"><span>Mass m (kg)</span><input type="number" class="f-m" value="2" step="any"></label>' +
      '<label class="fld"><span>Height h (m)</span><input type="number" class="f-h" value="10" step="any"></label>' +
      '<p class="note">Uses g = 9.81 m/s² (Earth gravity, school value).</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F4.solve({ PE: valOrNull(wrap, "f-PE"), m: valOrNull(wrap, "f-m"), h: valOrNull(wrap, "f-h") });
        out.innerHTML = statGrid([["Potential energy", r.PE + " J"], ["Mass m", r.m + " kg"], ["Height h", r.h + " m"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F4.solve);

  /* ================= 5. Momentum ================= */
  TK.register("momentum-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Momentum p (kg·m/s) — leave blank to solve</span><input type="number" class="f-p" value="" step="any"></label>' +
      '<label class="fld"><span>Mass m (kg)</span><input type="number" class="f-m" value="3" step="any"></label>' +
      '<label class="fld"><span>Velocity v (m/s)</span><input type="number" class="f-v" value="4" step="any"></label>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F5.solve({ p: valOrNull(wrap, "f-p"), m: valOrNull(wrap, "f-m"), v: valOrNull(wrap, "f-v") });
        out.innerHTML = statGrid([["Momentum p", r.p + " kg·m/s"], ["Mass m", r.m + " kg"], ["Velocity v", r.v + " m/s"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F5.solve);

  /* ================= 6. Force and Friction ================= */
  TK.register("force-and-friction-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Coefficient of friction μ</span><input type="number" class="f-mu" value="0.5" step="any"></label>' +
      '<label class="fld"><span>Mass (kg)</span><input type="number" class="f-mass" value="10" step="any"></label>' +
      '<label class="fld"><span>Applied force (N) — leave blank to skip</span><input type="number" class="f-app" value="100" step="any"></label>' +
      '<p class="note">Flat horizontal surface, so weight = normal force = m × g with g = 9.81 m/s². The same μ is used for kinetic friction once the object moves — a simplification.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F6.friction(val(wrap, "f-mu"), val(wrap, "f-mass"), valOrNull(wrap, "f-app"));
        var pairs = [["Weight", r.weight + " N"], ["Normal force", r.normalForce + " N"], ["Maximum friction", r.frictionForce + " N"]];
        if (r.appliedForce !== null) { pairs.push(["Applied force", r.appliedForce + " N"], ["Net force", r.netForce + " N"], ["Moves?", r.moves ? "Yes" : "No"]); }
        out.innerHTML = statGrid(pairs) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F6.friction);

  /* ================= 7. Projectile Motion ================= */
  TK.register("projectile-motion-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Launch speed (m/s)</span><input type="number" class="f-speed" value="20" step="any"></label>' +
      '<label class="fld"><span>Launch angle (degrees)</span><input type="number" class="f-angle" value="45" step="any"></label>' +
      '<p class="note">Launch and landing are at the same height, with no air resistance. Uses g = 9.81 m/s².</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F7.projectile(val(wrap, "f-speed"), val(wrap, "f-angle"));
        out.innerHTML = statGrid([["Range", r.range + " m"], ["Maximum height", r.maxHeight + " m"], ["Flight time", r.flightTime + " s"], ["vx", r.vx + " m/s"], ["vy", r.vy + " m/s"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F7.projectile);

  /* ================= 8. Pendulum Period ================= */
  TK.register("pendulum-period-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>What to calculate</span><select class="f-mode"><option value="period" selected>Period from length</option><option value="length">Length for a target period</option></select></label>' +
      '<div class="mode mode-period"><label class="fld"><span>Length L (m)</span><input type="number" class="f-len" value="1" step="any"></label></div>' +
      '<div class="mode mode-length" hidden><label class="fld"><span>Target period T (s)</span><input type="number" class="f-per" value="2" step="any"></label></div>' +
      '<label class="fld"><span>g (m/s²) — leave blank for 9.81</span><input type="number" class="f-g" value="" step="any"></label>' +
      '<p class="note">For small swings only (about 15° or less), with the string mass ignored. Uses g = 9.81 m/s² unless you enter another value.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      var mode = wrap.querySelector(".f-mode").value;
      wrap.querySelectorAll(".mode").forEach(function (d) { d.hidden = true; });
      var active = wrap.querySelector(".mode-" + mode);
      if (active) active.hidden = false;
      try {
        var g = valOpt(wrap, "f-g");
        if (mode === "period") {
          var r = F8.period(val(wrap, "f-len"), g);
          out.innerHTML = statGrid([["Period T", r.period + " s"], ["Frequency", r.frequency + " Hz"]]) + working(r.steps);
        } else {
          var r2 = F8.lengthForPeriod(val(wrap, "f-per"), g);
          out.innerHTML = statGrid([["Length L", r2.length + " m"]]) + working(r2.steps);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F8);

  /* ================= 9. Work and Power ================= */
  TK.register("work-and-power-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Force (N)</span><input type="number" class="f-force" value="10" step="any"></label>' +
      '<label class="fld"><span>Distance (m)</span><input type="number" class="f-dist" value="5" step="any"></label>' +
      '<label class="fld"><span>Time (s)</span><input type="number" class="f-time" value="2" step="any"></label>' +
      '<p class="note">The force is along the direction of movement.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F9.workPower(val(wrap, "f-force"), val(wrap, "f-dist"), val(wrap, "f-time"));
        out.innerHTML = statGrid([["Work done", r.work + " J"], ["Power", r.power + " W"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F9.workPower);

  /* ================= 10. Pressure ================= */
  TK.register("pressure-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Pressure P (Pa) — leave blank to solve</span><input type="number" class="f-P" value="" step="any"></label>' +
      '<label class="fld"><span>Force F (N)</span><input type="number" class="f-F" value="100" step="any"></label>' +
      '<label class="fld"><span>Area A (m²)</span><input type="number" class="f-A" value="2" step="any"></label>' +
      '<p class="note">Pressure is measured in pascals (Pa): 1 Pa = 1 newton per square metre (1 N/m²).</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = F10.solve({ P: valOrNull(wrap, "f-P"), F: valOrNull(wrap, "f-F"), A: valOrNull(wrap, "f-A") });
        out.innerHTML = statGrid([["Pressure P", r.P + " Pa"], ["Force F", r.F + " N"], ["Area A", r.A + " m²"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, F10.solve);
})();
