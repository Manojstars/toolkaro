// ToolKaro Batch 9 — Developer, Cluster A: Number systems & CS maths.
// All logic is pure and deterministic, exposed as the third argument to
// TK.register so tests can call it without driving the UI. Original code.
(function () {
  "use strict";

  /* ---------- helpers ---------- */
  function fmt(n) {
    if (typeof n !== "number" || !isFinite(n)) throw new Error("That calculation does not give a finite number.");
    var r = parseFloat(n.toFixed(10));
    return r === 0 ? 0 : r;
  }
  function num(v, label) {
    var n = Number(v);
    if (!isFinite(n)) throw new Error("Enter a number for " + label + ".");
    return n;
  }
  function cleanNum(x) { // trim float dust, keep exact binary fractions exact
    var r = Math.round(x * 1e12) / 1e12;
    return r === 0 ? 0 : r;
  }

  // Parse a binary string with an optional fraction point.
  function parseBinary(str, label) {
    var s = String(str == null ? "" : str).trim();
    if (s === "") throw new Error("Enter a binary number for " + (label || "the value") + ".");
    if (!/^[01]*\.?[01]*$/.test(s) || s === ".") throw new Error("Binary numbers use only 0 and 1.");
    var dot = s.indexOf(".");
    return {
      intPart: dot === -1 ? s : (s.slice(0, dot) || "0"),
      fracPart: dot === -1 ? "" : s.slice(dot + 1),
      hasPoint: dot !== -1
    };
  }
  function binIntValue(intPart) {
    var v = 0;
    for (var i = 0; i < intPart.length; i++) v = v * 2 + (intPart.charAt(i) === "1" ? 1 : 0);
    return v;
  }
  function checkBits(bits) {
    bits = Number(bits == null ? 8 : bits);
    if (!isFinite(bits) || bits !== Math.floor(bits) || bits < 2 || bits > 32) throw new Error("Choose a bit width between 2 and 32.");
    return bits;
  }
  function checkInt(v, label) {
    var n = Number(v);
    if (!isFinite(n) || n !== Math.floor(n)) throw new Error("Enter a whole number for " + label + ".");
    return n;
  }
  function toPattern(value, bits) { // signed value -> unsigned pattern of width bits
    var mod = Math.pow(2, bits);
    return ((value % mod) + mod) % mod;
  }
  function patternToSigned(pattern, bits) {
    return pattern >= Math.pow(2, bits - 1) ? pattern - Math.pow(2, bits) : pattern;
  }
  function padBin(pattern, bits) {
    var s = pattern.toString(2);
    while (s.length < bits) s = "0" + s;
    return s;
  }

  /* ================= 1. Binary to Decimal ================= */
  function binToDec(str) {
    var p = parseBinary(str, "the binary number");
    var decimal = 0, steps = [], i, pos, bit, contrib;
    steps.push("Read the integer part from the right: each position is worth 2⁰, 2¹, 2², …");
    for (i = 0; i < p.intPart.length; i++) {
      pos = p.intPart.length - 1 - i;
      bit = p.intPart.charAt(i) === "1" ? 1 : 0;
      contrib = bit * Math.pow(2, pos);
      decimal += contrib;
      steps.push("Bit " + bit + " at position 2^" + pos + " contributes " + bit + " × " + Math.pow(2, pos) + " = " + contrib + ".");
    }
    for (i = 0; i < p.fracPart.length; i++) {
      bit = p.fracPart.charAt(i) === "1" ? 1 : 0;
      contrib = bit * Math.pow(2, -(i + 1));
      decimal += contrib;
      steps.push("Fraction bit " + bit + " at position 2^-" + (i + 1) + " contributes " + bit + " × " + Math.pow(2, -(i + 1)) + " = " + contrib + ".");
    }
    decimal = cleanNum(decimal);
    steps.push("Add every contribution: the decimal value is " + decimal + ".");
    return { decimal: decimal, steps: steps };
  }

  /* ================= 2. Decimal to Binary ================= */
  function decToBin(str) {
    var s = String(str == null ? "" : str).trim();
    if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) throw new Error("Enter a plain decimal number, like 13 or 10.625.");
    var neg = s.charAt(0) === "-";
    if (neg) s = s.slice(1);
    var dot = s.indexOf(".");
    var intVal = dot === -1 ? parseInt(s, 10) : parseInt(s.slice(0, dot) || "0", 10);
    var fracVal = dot === -1 ? 0 : parseFloat("0." + (s.slice(dot + 1) || "0"));
    var steps = [], bits = [], n = intVal;
    if (n === 0) { bits = ["0"]; steps.push("The integer part is 0, so its binary form is 0."); }
    else {
      steps.push("Integer part: keep dividing by 2 and read the remainders from last to first.");
      while (n > 0) {
        var rem = n % 2, half = Math.floor(n / 2);
        steps.push(n + " ÷ 2 = " + half + " remainder " + rem + ".");
        bits.unshift(String(rem));
        n = half;
      }
    }
    var binary = bits.join("");
    if (fracVal > 0) {
      steps.push("Fraction part: keep multiplying by 2 (at most 12 fraction bits) and read the whole-number parts in order.");
      var fbits = [], f = fracVal, rounded = false;
      for (var i = 0; i < 12 && f > 0; i++) {
        var doubled = f * 2, whole = Math.floor(doubled);
        steps.push(f + " × 2 = " + doubled + " → take " + whole + ".");
        fbits.push(String(whole));
        f = doubled - whole;
        if (i === 11 && f > 0) rounded = true;
      }
      if (rounded) steps.push("The fraction did not finish within 12 bits, so the result is rounded (truncated) after 12 fraction bits.");
      binary += "." + fbits.join("");
    }
    if (neg && (intVal !== 0 || fracVal !== 0)) binary = "-" + binary;
    steps.push("Binary result: " + binary + ".");
    return { binary: binary, steps: steps };
  }

  /* ================= 3. Octal Converter ================= */
  function octalConvert(str, from) {
    var s = String(str == null ? "" : str).trim();
    var decimal, octal, steps = [];
    if (from === "octal") {
      if (!/^[0-7]+$/.test(s)) throw new Error("Octal numbers use only the digits 0 to 7.");
      decimal = 0;
      for (var i = 0; i < s.length; i++) {
        var pos = s.length - 1 - i, d = Number(s.charAt(i));
        decimal += d * Math.pow(8, pos);
        steps.push("Digit " + d + " at position 8^" + pos + " contributes " + d + " × " + Math.pow(8, pos) + " = " + (d * Math.pow(8, pos)) + ".");
      }
      octal = s.replace(/^0+(?=\d)/, "");
      steps.push("Octal " + s + " groups into 3 bits per digit to give the binary form.");
    } else if (from === "decimal") {
      if (!/^\d+$/.test(s)) throw new Error("Enter a whole decimal number (0 or more).");
      decimal = parseInt(s, 10);
      var n = decimal, digs = [];
      if (n === 0) digs = ["0"];
      while (n > 0) { digs.unshift(String(n % 8)); steps.push(n + " ÷ 8 = " + Math.floor(n / 8) + " remainder " + (n % 8) + "."); n = Math.floor(n / 8); }
      octal = digs.join("");
      steps.push("Read the remainders from last to first for the octal form; each octal digit is exactly 3 binary bits.");
    } else {
      throw new Error("Choose the starting base: octal or decimal.");
    }
    // Binary via 3-bit grouping of the octal digits.
    var binary = octal.split("").map(function (ch) {
      var b = Number(ch).toString(2);
      while (b.length < 3) b = "0" + b;
      return b;
    }).join("").replace(/^0+(?=\d)/, "");
    var hex = decimal.toString(16).toUpperCase();
    steps.push("Result: octal " + octal + " = decimal " + decimal + " = binary " + binary + " = hexadecimal " + hex + ".");
    return { octal: octal, decimal: decimal, binary: binary, hex: hex, steps: steps };
  }

  /* ================= 4. Hexadecimal to Decimal ================= */
  function hexToDec(str) {
    var s = String(str == null ? "" : str).trim().toUpperCase();
    if (s.indexOf("0X") === 0) s = s.slice(2);
    if (!/^[0-9A-F]*\.?[0-9A-F]*$/.test(s) || s === "" || s === ".") throw new Error("Hexadecimal numbers use only 0–9 and A–F.");
    var dot = s.indexOf(".");
    var intPart = dot === -1 ? s : (s.slice(0, dot) || "0");
    var fracPart = dot === -1 ? "" : s.slice(dot + 1);
    var decimal = 0, steps = [], i, pos, d, contrib;
    for (i = 0; i < intPart.length; i++) {
      pos = intPart.length - 1 - i;
      d = parseInt(intPart.charAt(i), 16);
      contrib = d * Math.pow(16, pos);
      decimal += contrib;
      steps.push("Digit " + intPart.charAt(i) + " (= " + d + ") at position 16^" + pos + " contributes " + d + " × " + Math.pow(16, pos) + " = " + contrib + ".");
    }
    for (i = 0; i < fracPart.length; i++) {
      d = parseInt(fracPart.charAt(i), 16);
      contrib = d * Math.pow(16, -(i + 1));
      decimal += contrib;
      steps.push("Fraction digit " + fracPart.charAt(i) + " (= " + d + ") at position 16^-" + (i + 1) + " contributes " + contrib + ".");
    }
    decimal = cleanNum(decimal);
    steps.push("Add every contribution: the decimal value is " + decimal + ".");
    return { decimal: decimal, steps: steps };
  }

  /* ================= 5. Binary Addition ================= */
  function binaryAdd(a, b) {
    var pa = parseBinary(a, "the first number"), pb = parseBinary(b, "the second number");
    if (pa.hasPoint || pb.hasPoint) throw new Error("This adder works on whole binary numbers — leave out the fraction point.");
    var x = pa.intPart, y = pb.intPart;
    var len = Math.max(x.length, y.length);
    while (x.length < len) x = "0" + x;
    while (y.length < len) y = "0" + y;
    var rows = [], carry = 0, out = "";
    for (var i = len - 1; i >= 0; i--) {
      var bitA = Number(x.charAt(i)), bitB = Number(y.charAt(i));
      var total = bitA + bitB + carry;
      var row = { bitA: bitA, bitB: bitB, carryIn: carry, sumBit: total % 2, carryOut: total >= 2 ? 1 : 0 };
      rows.push(row);
      out = String(row.sumBit) + out;
      carry = row.carryOut;
    }
    if (carry) out = "1" + out;
    var da = binIntValue(pa.intPart), db = binIntValue(pb.intPart);
    return { sum: out, rows: rows, decimalCheck: da + " + " + db + " = " + (da + db) };
  }

  /* ================= 6. Binary Multiplication ================= */
  function binaryMultiply(a, b) {
    var pa = parseBinary(a, "the first number"), pb = parseBinary(b, "the second number");
    if (pa.hasPoint || pb.hasPoint) throw new Error("This multiplier works on whole binary numbers — leave out the fraction point.");
    var partials = [];
    for (var pos = 0; pos < pb.intPart.length; pos++) {
      if (pb.intPart.charAt(pb.intPart.length - 1 - pos) === "1") partials.push(pa.intPart + new Array(pos + 1).join("0"));
    }
    if (!partials.length) partials = ["0"];
    var productVal = binIntValue(pa.intPart) * binIntValue(pb.intPart);
    var da = binIntValue(pa.intPart), db = binIntValue(pb.intPart);
    return { product: productVal.toString(2), partials: partials, decimalCheck: da + " × " + db + " = " + productVal };
  }

  /* ================= 7 & 8. Ones / Twos Complement ================= */
  function complementRange(bits, twos) {
    return twos
      ? { min: -Math.pow(2, bits - 1), max: Math.pow(2, bits - 1) - 1 }
      : { min: -(Math.pow(2, bits - 1) - 1), max: Math.pow(2, bits - 1) - 1 };
  }
  function makeComplement(twos) {
    var label = twos ? "Two's" : "One's";
    return {
      complement: function (value, bits) {
        bits = checkBits(bits);
        var v = checkInt(value, "the value");
        var range = complementRange(bits, twos);
        if (v < range.min || v > range.max) {
          throw new Error(v + " is out of range for " + bits + "-bit " + label.toLowerCase() + " complement (" + range.min + " to " + range.max + ").");
        }
        var magnitudeBits = padBin(Math.abs(v), bits);
        var representation, steps = [];
        steps.push("Range in " + bits + " bits: " + range.min + " to " + range.max + ".");
        steps.push("Write the magnitude " + Math.abs(v) + " in " + bits + " bits: " + magnitudeBits + ".");
        if (v >= 0) {
          representation = magnitudeBits;
          steps.push("The value is 0 or positive, so the representation is the magnitude itself: " + representation + ".");
        } else if (twos) {
          var inverted = magnitudeBits.split("").map(function (c) { return c === "1" ? "0" : "1"; }).join("");
          representation = padBin(parseInt(inverted, 2) + 1, bits);
          steps.push("Flip every bit of the magnitude: " + inverted + ".");
          steps.push("Add 1: " + inverted + " + 1 = " + representation + ".");
        } else {
          representation = magnitudeBits.split("").map(function (c) { return c === "1" ? "0" : "1"; }).join("");
          steps.push("Flip every bit of the magnitude to get the representation: " + representation + ".");
        }
        return { representation: representation, magnitudeBits: magnitudeBits, bits: bits, range: range, steps: steps };
      },
      value: function (bitstring) {
        var s = String(bitstring == null ? "" : bitstring).trim();
        if (!/^[01]+$/.test(s)) throw new Error("Binary numbers use only 0 and 1.");
        var pattern = parseInt(s, 2);
        if (s.charAt(0) === "0") return pattern;
        if (twos) return pattern - Math.pow(2, s.length);
        var mag = parseInt(s.split("").map(function (c) { return c === "1" ? "0" : "1"; }).join(""), 2);
        return mag === 0 ? 0 : -mag; // all-ones is "negative zero" in one's complement
      }
    };
  }
  var Ones = makeComplement(false), Twos = makeComplement(true);
  var OnesLogic = { onesComplement: Ones.complement, onesValue: Ones.value };
  var TwosLogic = { twosComplement: Twos.complement, twosValue: Twos.value };

  /* ================= 9. IEEE 754 Explorer ================= */
  var Ieee = {
    ieee754FromDecimal: function (str) {
      var s = String(str == null ? "" : str).trim();
      if (!/^-?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(s)) throw new Error("Enter a decimal number, like 1.5 or -2.");
      var v = Number(s);
      var buf = new ArrayBuffer(4), view = new DataView(buf);
      view.setFloat32(0, v, false);
      var u = view.getUint32(0, false);
      var bits = padBin(u, 32);
      var hex = u.toString(16).toUpperCase();
      while (hex.length < 8) hex = "0" + hex;
      var biased = parseInt(bits.slice(1, 9), 2);
      var actual;
      if (biased === 0) actual = bits.slice(9) === "00000000000000000000000" ? null : -126;
      else if (biased === 255) actual = null;
      else actual = biased - 127;
      return {
        sign: Number(bits.charAt(0)), exponentBits: bits.slice(1, 9), mantissaBits: bits.slice(9),
        bits: bits, hex: hex, biasedExponent: biased, actualExponent: actual,
        steps: [
          "Single precision (binary32) uses 1 sign bit, 8 exponent bits and 23 mantissa bits.",
          "Sign bit " + bits.charAt(0) + (v < 0 || Object.is(v, -0) ? " — the number is negative." : " — the number is 0 or positive."),
          "The stored exponent is " + biased + " (biased by 127)" + (actual === null ? "." : ", so the real exponent is " + biased + " − 127 = " + actual + "."),
          "Full 32 bits: " + bits + ", written in hexadecimal as " + hex + "."
        ]
      };
    },
    ieee754ToDecimal: function (bits32) {
      var s = String(bits32 == null ? "" : bits32).trim().replace(/\s+/g, "");
      if (!/^[01]{32}$/.test(s)) throw new Error("Enter exactly 32 bits (0s and 1s).");
      var buf = new ArrayBuffer(4), view = new DataView(buf);
      view.setUint32(0, parseInt(s, 2), false);
      return view.getFloat32(0, false);
    }
  };

  /* ================= 10. Bitwise Operations ================= */
  function bitwise(a, b, op, bits) {
    bits = checkBits(bits);
    var opName = String(op == null ? "" : op).trim().toUpperCase();
    var valid = ["AND", "OR", "XOR", "NAND", "NOR", "XNOR", "NOT"];
    if (valid.indexOf(opName) === -1) throw new Error("Choose an operation: AND, OR, XOR, NAND, NOR, XNOR or NOT.");
    var va = checkInt(a, "the first number");
    var lo = -Math.pow(2, bits - 1), hi = Math.pow(2, bits) - 1;
    if (va < lo || va > hi) throw new Error(va + " does not fit in " + bits + " bits (range " + lo + " to " + hi + " as an unsigned pattern, " + lo + " to " + (Math.pow(2, bits - 1) - 1) + " signed) — choose a wider bit width instead of silently truncating it.");
    if (opName !== "NOT") { var vb0 = checkInt(b, "the second number"); if (vb0 < lo || vb0 > hi) throw new Error(vb0 + " does not fit in " + bits + " bits — choose a wider bit width instead of silently truncating it."); }
    var pa = toPattern(va, bits);
    var pb = opName === "NOT" ? 0 : toPattern(checkInt(b, "the second number"), bits);
    var mask = Math.pow(2, bits) - 1, res;
    if (opName === "AND") res = pa & pb;
    else if (opName === "OR") res = pa | pb;
    else if (opName === "XOR") res = pa ^ pb;
    else if (opName === "NAND") res = (~(pa & pb)) & mask;
    else if (opName === "NOR") res = (~(pa | pb)) & mask;
    else if (opName === "XNOR") res = (~(pa ^ pb)) & mask;
    else res = (~pa) & mask;
    var aBits = padBin(pa, bits), bBits = padBin(pb, bits), rBits = padBin(res, bits), rows = [];
    for (var i = 0; i < bits; i++) {
      rows.push({ position: bits - 1 - i, bitA: Number(aBits.charAt(i)), bitB: opName === "NOT" ? null : Number(bBits.charAt(i)), resultBit: Number(rBits.charAt(i)) });
    }
    return { result: rBits, decResult: res, rows: rows };
  }

  /* ================= 11. Bit Shift ================= */
  function bitShift(value, places, mode, bits) {
    bits = checkBits(bits);
    var v = checkInt(value, "the value");
    var p = Number(places);
    if (!isFinite(p) || p !== Math.floor(p) || p < 0) throw new Error("Enter 0 or more places to shift.");
    var modeName = String(mode == null ? "" : mode).trim().toLowerCase();
    var pattern = toPattern(v, bits);
    var beforeBits = padBin(pattern, bits);
    var mask = Math.pow(2, bits) - 1, after, note;
    if (modeName === "left") {
      after = p >= bits ? 0 : (pattern * Math.pow(2, p)) % (mask + 1); // arithmetic, not JS << — << is signed 32-bit and leaks a "-" into the bit string
      note = "Left shift moves every bit towards the top; bits that fall off the left end are lost and zeros fill in on the right. In decimal this multiplies by 2 for each place, until bits are lost.";
    } else if (modeName === "right-arithmetic" || modeName === "arithmetic" || modeName === "right") {
      var signBit = pattern >= Math.pow(2, bits - 1) ? 1 : 0;
      after = pattern;
      for (var i = 0; i < p; i++) after = Math.floor(after / 2) + (signBit ? Math.pow(2, bits - 1) : 0);
      note = "Arithmetic right shift copies the sign bit into the empty places, so a negative number stays negative. In decimal this divides by 2 for each place, rounding towards −∞.";
    } else if (modeName === "right-logical" || modeName === "logical") {
      after = p >= bits ? 0 : Math.floor(pattern / Math.pow(2, p));
      note = "Logical right shift fills the empty places with zeros, so a negative number's pattern becomes a positive value. Arithmetic shift is the one to use when the sign must be kept.";
    } else {
      throw new Error("Choose a shift: left, right-arithmetic or right-logical.");
    }
    var afterBits = padBin(after, bits);
    return { result: afterBits, decResult: patternToSigned(after, bits), beforeBits: beforeBits, afterBits: afterBits, note: note };
  }

  /* ================= 12. Boolean Expression Evaluator ================= */
  function tokenizeBoolean(expr) {
    var s = String(expr == null ? "" : expr);
    var tokens = [], i = 0;
    while (i < s.length) {
      var ch = s.charAt(i);
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === "(" || ch === ")") { tokens.push({ type: ch, pos: i }); i++; continue; }
      if (ch === "!" || ch === "~") { tokens.push({ type: "NOT", pos: i }); i++; continue; }
      if (ch === "&") { tokens.push({ type: "AND", pos: i }); i += s.charAt(i + 1) === "&" ? 2 : 1; continue; }
      if (ch === "|") { tokens.push({ type: "OR", pos: i }); i += s.charAt(i + 1) === "|" ? 2 : 1; continue; }
      if (ch === "^") { tokens.push({ type: "XOR", pos: i }); i++; continue; }
      if (s.substr(i, 3) === "<->") { tokens.push({ type: "IFF", pos: i }); i += 3; continue; }
      if (s.substr(i, 2) === "->") { tokens.push({ type: "IMPLIES", pos: i }); i += 2; continue; }
      if (/[A-Za-z]/.test(ch)) {
        var j = i;
        while (j < s.length && /[A-Za-z]/.test(s.charAt(j))) j++;
        var word = s.slice(i, j).toUpperCase();
        if (word === "NOT" || word === "AND" || word === "OR" || word === "XOR") tokens.push({ type: word, pos: i });
        else if (word.length === 1) tokens.push({ type: "VAR", name: word, pos: i });
        else throw new Error("Bad syntax at position " + (i + 1) + ": \"" + s.slice(i, j) + "\" is not a single-letter variable (A–Z) or an operator.");
        i = j; continue;
      }
      throw new Error("Bad syntax at position " + (i + 1) + ": unexpected character \"" + ch + "\".");
    }
    return tokens;
  }
  function evalBoolean(expr, values) {
    var tokens = tokenizeBoolean(expr);
    if (!tokens.length) throw new Error("Enter a Boolean expression, like A AND NOT B.");
    values = values || {};
    var idx = 0, steps = [];
    function peek() { return tokens[idx] || null; }
    function parseIff() {
      var left = parseImplies();
      while (peek() && peek().type === "IFF") { idx++; var r = parseImplies(); var out = left === r ? 1 : 0; steps.push(left + " <-> " + r + " = " + out + "."); left = out; }
      return left;
    }
    function parseImplies() {
      var left = parseOr();
      if (peek() && peek().type === "IMPLIES") { idx++; var r = parseImplies(); var out = (left === 1 && r === 0) ? 0 : 1; steps.push(left + " -> " + r + " = " + out + "."); return out; }
      return left;
    }
    function parseOr() {
      var left = parseXor();
      while (peek() && peek().type === "OR") { idx++; var r = parseXor(); var out = (left || r) ? 1 : 0; steps.push(left + " OR " + r + " = " + out + "."); left = out; }
      return left;
    }
    function parseXor() {
      var left = parseAnd();
      while (peek() && peek().type === "XOR") { idx++; var r = parseAnd(); var out = left !== r ? 1 : 0; steps.push(left + " XOR " + r + " = " + out + "."); left = out; }
      return left;
    }
    function parseAnd() {
      var left = parseNot();
      while (peek() && peek().type === "AND") { idx++; var r = parseNot(); var out = (left && r) ? 1 : 0; steps.push(left + " AND " + r + " = " + out + "."); left = out; }
      return left;
    }
    function parseNot() {
      var t = peek();
      if (t && t.type === "NOT") { idx++; var v = parseNot(); var out = v ? 0 : 1; steps.push("NOT " + v + " = " + out + "."); return out; }
      return parsePrimary();
    }
    function parsePrimary() {
      var t = peek();
      if (!t) throw new Error("Bad syntax at position " + (String(expr).length + 1) + ": the expression ends too early.");
      if (t.type === "VAR") {
        idx++;
        if (!Object.prototype.hasOwnProperty.call(values, t.name)) throw new Error("Unknown variable " + t.name + " — no value was given for it.");
        var v = values[t.name];
        if (v !== 0 && v !== 1 && v !== true && v !== false) throw new Error("Variable " + t.name + " must be 0 or 1.");
        return v ? 1 : 0;
      }
      if (t.type === "(") {
        idx++;
        var inner = parseIff();
        var close = peek();
        if (!close || close.type !== ")") throw new Error("Bad syntax at position " + (t.pos + 1) + ": this opening bracket is never closed.");
        idx++;
        return inner;
      }
      throw new Error("Bad syntax at position " + (t.pos + 1) + ": expected a variable, NOT or an opening bracket.");
    }
    var result = parseIff();
    if (idx < tokens.length) throw new Error("Bad syntax at position " + (tokens[idx].pos + 1) + ": something extra follows the end of the expression.");
    if (!steps.length) steps.push("The expression is just the value " + result + ".");
    steps.push("Final result: " + result + ".");
    return { result: result, steps: steps };
  }
  function booleanVars(expr) {
    var seen = {}, out = [];
    tokenizeBoolean(expr).forEach(function (t) { if (t.type === "VAR" && !seen[t.name]) { seen[t.name] = true; out.push(t.name); } });
    return out;
  }
  var BooleanLogic = { evalBoolean: evalBoolean, vars: booleanVars };

  /* ---------- render helpers (same pattern as tools-b8-units.js) ---------- */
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
  function txt(wrap, cls) { return wrap.querySelector("." + cls).value; }
  function val(wrap, cls) { return parseFloat(wrap.querySelector("." + cls).value); }
  function sel(wrap, cls) { return wrap.querySelector("." + cls).value; }
  function bitsOpts(selVal) {
    return [4, 8, 16, 32].map(function (b) { return '<option value="' + b + '"' + (b === selVal ? " selected" : "") + ">" + b + " bits</option>"; }).join("");
  }

  /* ================= 1. Binary to Decimal ================= */
  TK.register("binary-to-decimal-converter-cs", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Binary number</span><input type="text" class="f-in" value="1011.01"></label>' +
      '<p class="note">Each bit is worth a power of two: positions left of the point are 2⁰, 2¹, 2²…, and fraction bits are 2⁻¹, 2⁻²…</p><div class="tool-out out"></div></div>');
    root.appendChild(wrap); var out = wrap.querySelector(".out");
    function update() { try { var r = binToDec(txt(wrap, "f-in")); out.innerHTML = statGrid([["Decimal", r.decimal]]) + working(r.steps); } catch (e) { out.innerHTML = errHtml(e); } }
    bind(wrap, update);
  }, binToDec);

  /* ================= 2. Decimal to Binary ================= */
  TK.register("decimal-to-binary-converter-cs", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Decimal number</span><input type="text" class="f-in" value="10.625"></label>' +
      '<p class="note">The integer part uses repeated division by 2; the fraction uses repeated multiplication by 2, up to 12 fraction bits — if the fraction has not finished by then, the answer is rounded (truncated) and the working says so.</p><div class="tool-out out"></div></div>');
    root.appendChild(wrap); var out = wrap.querySelector(".out");
    function update() { try { var r = decToBin(txt(wrap, "f-in")); out.innerHTML = statGrid([["Binary", r.binary]]) + working(r.steps); } catch (e) { out.innerHTML = errHtml(e); } }
    bind(wrap, update);
  }, decToBin);

  /* ================= 3. Octal Converter ================= */
  TK.register("octal-converter", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Starting base</span><select class="f-from"><option value="octal" selected>Octal</option><option value="decimal">Decimal</option></select></label>' +
      '<label class="fld"><span>Number</span><input type="text" class="f-in" value="17"></label>' +
      '<p class="note">Octal digits map to binary in groups of exactly 3 bits, which is why octal was popular for machine code.</p><div class="tool-out out"></div></div>');
    root.appendChild(wrap); var out = wrap.querySelector(".out");
    function update() { try { var r = octalConvert(txt(wrap, "f-in"), sel(wrap, "f-from")); out.innerHTML = statGrid([["Octal", r.octal], ["Decimal", r.decimal], ["Binary", r.binary], ["Hexadecimal", r.hex]]) + working(r.steps); } catch (e) { out.innerHTML = errHtml(e); } }
    bind(wrap, update);
  }, octalConvert);

  /* ================= 4. Hexadecimal to Decimal ================= */
  TK.register("hexadecimal-to-decimal-converter-cs", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Hexadecimal number</span><input type="text" class="f-in" value="A.8"></label>' +
      '<p class="note">Hex digits A–F stand for 10–15, and each position is worth a power of sixteen.</p><div class="tool-out out"></div></div>');
    root.appendChild(wrap); var out = wrap.querySelector(".out");
    function update() { try { var r = hexToDec(txt(wrap, "f-in")); out.innerHTML = statGrid([["Decimal", r.decimal]]) + working(r.steps); } catch (e) { out.innerHTML = errHtml(e); } }
    bind(wrap, update);
  }, hexToDec);

  /* ================= 5. Binary Addition ================= */
  TK.register("binary-addition-calculator", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>First binary number</span><input type="text" class="f-a" value="1011"></label>' +
      '<label class="fld"><span>Second binary number</span><input type="text" class="f-b" value="110"></label>' +
      '<p class="note">Add column by column from the right, carrying 1 whenever a column totals 2 or more — the table shows every carry.</p><div class="tool-out out"></div></div>');
    root.appendChild(wrap); var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = binaryAdd(txt(wrap, "f-a"), txt(wrap, "f-b"));
        var rows = r.rows.map(function (row) { return "<p>Bit " + row.bitA + " + " + row.bitB + " + carry " + row.carryIn + " → sum bit " + row.sumBit + ", carry out " + row.carryOut + ".</p>"; }).join("");
        out.innerHTML = statGrid([["Sum (binary)", r.sum], ["Decimal check", r.decimalCheck]]) + "<p><strong>Working</strong></p>" + rows;
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, binaryAdd);

  /* ================= 6. Binary Multiplication ================= */
  TK.register("binary-multiplication-calculator", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>First binary number</span><input type="text" class="f-a" value="101"></label>' +
      '<label class="fld"><span>Second binary number</span><input type="text" class="f-b" value="11"></label>' +
      '<p class="note">For each 1 bit in the second number, write the first number shifted left by that many places, then add all the partial products.</p><div class="tool-out out"></div></div>');
    root.appendChild(wrap); var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = binaryMultiply(txt(wrap, "f-a"), txt(wrap, "f-b"));
        out.innerHTML = statGrid([["Product (binary)", r.product], ["Decimal check", r.decimalCheck]]) +
          working(["Partial products: " + r.partials.join(", ") + ".", "Adding the partial products gives " + r.product + "."]);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, binaryMultiply);

  /* ================= 7. Ones Complement ================= */
  function complementRender(root, logicObj, isTwos) {
    var name = isTwos ? "Two's complement" : "One's complement";
    var wrap = TK.el('<div><label class="fld"><span>Mode</span><select class="f-mode"><option value="toBits" selected>Decimal value → bits</option><option value="toValue">Bits → decimal value</option></select></label>' +
      '<label class="fld"><span>Value (decimal, or a bit string in the other mode)</span><input type="text" class="f-in" value="-5"></label>' +
      '<label class="fld"><span>Bit width</span><select class="f-bits">' + bitsOpts(8) + '</select></label>' +
      '<p class="note">' + (isTwos
        ? "Two's complement flips the magnitude bits and adds 1 for negative numbers. In 8 bits the range is −128 to 127, and there is only one zero."
        : "One's complement flips every bit of the magnitude for negative numbers. In 8 bits the range is −127 to 127, and there are two zeros (00000000 and 11111111).") + '</p><div class="tool-out out"></div></div>');
    root.appendChild(wrap); var out = wrap.querySelector(".out");
    function update() {
      try {
        if (sel(wrap, "f-mode") === "toBits") {
          var r = isTwos ? logicObj.twosComplement(txt(wrap, "f-in"), Number(sel(wrap, "f-bits"))) : logicObj.onesComplement(txt(wrap, "f-in"), Number(sel(wrap, "f-bits")));
          out.innerHTML = statGrid([["Representation", r.representation], ["Magnitude bits", r.magnitudeBits], ["Range", r.range.min + " to " + r.range.max]]) + working(r.steps);
        } else {
          var v = isTwos ? logicObj.twosValue(txt(wrap, "f-in")) : logicObj.onesValue(txt(wrap, "f-in"));
          out.innerHTML = statGrid([["Decimal value", v]]) + working(["The top bit of " + txt(wrap, "f-in") + (String(txt(wrap, "f-in")).trim().charAt(0) === "1" ? " is 1, so the value is negative in " + name.toLowerCase() + "." : " is 0, so the bits are read as an ordinary binary number."), "Decimal value: " + v + "."]);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelector(".f-mode").addEventListener("change", function () {
      wrap.querySelector(".f-in").value = sel(wrap, "f-mode") === "toBits" ? "-5" : (isTwos ? "11111011" : "11111010");
    });
    bind(wrap, update);
  }
  TK.register("ones-complement-calculator", function (root) { complementRender(root, OnesLogic, false); }, OnesLogic);
  TK.register("twos-complement-calculator", function (root) { complementRender(root, TwosLogic, true); }, TwosLogic);

  /* ================= 9. IEEE 754 Explorer ================= */
  TK.register("ieee-754-explorer", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Mode</span><select class="f-mode"><option value="fromDec" selected>Decimal → bits</option><option value="toDec">Bits → decimal</option></select></label>' +
      '<label class="fld"><span>Value (decimal, or 32 bits in the other mode)</span><input type="text" class="f-in" value="1.5"></label>' +
      '<p class="note">This explorer covers single precision (binary32) only: 1 sign bit, 8 exponent bits stored with a bias of 127, and 23 mantissa bits.</p><div class="tool-out out"></div></div>');
    root.appendChild(wrap); var out = wrap.querySelector(".out");
    function update() {
      try {
        if (sel(wrap, "f-mode") === "fromDec") {
          var r = Ieee.ieee754FromDecimal(txt(wrap, "f-in"));
          out.innerHTML = statGrid([["32 bits", r.bits], ["Hexadecimal", r.hex], ["Sign bit", r.sign], ["Exponent bits", r.exponentBits], ["Biased exponent", r.biasedExponent], ["Actual exponent", r.actualExponent === null ? "— (zero, subnormal or infinity)" : r.actualExponent], ["Mantissa bits", r.mantissaBits]]) + working(r.steps);
        } else {
          var v = Ieee.ieee754ToDecimal(txt(wrap, "f-in"));
          out.innerHTML = statGrid([["Decimal value", v]]) + working(["Those 32 bits read as a binary32 float give " + v + "."]);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelector(".f-mode").addEventListener("change", function () {
      wrap.querySelector(".f-in").value = sel(wrap, "f-mode") === "fromDec" ? "1.5" : "00111111110000000000000000000000";
    });
    bind(wrap, update);
  }, Ieee);

  /* ================= 10. Bitwise Operations ================= */
  TK.register("bitwise-operation-calculator", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>First number (decimal)</span><input type="number" class="f-a" value="12" step="1"></label>' +
      '<label class="fld"><span>Second number (decimal, not used by NOT)</span><input type="number" class="f-b" value="10" step="1"></label>' +
      '<label class="fld"><span>Operation</span><select class="f-op"><option>AND</option><option>OR</option><option selected>XOR</option><option>NAND</option><option>NOR</option><option>XNOR</option><option>NOT</option></select></label>' +
      '<label class="fld"><span>Bit width</span><select class="f-bits">' + bitsOpts(8) + '</select></label>' +
      '<p class="note">Each operation is applied bit by bit. NAND, NOR and XNOR are the opposites of AND, OR and XOR, flipped within the chosen bit width.</p><div class="tool-out out"></div></div>');
    root.appendChild(wrap); var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = bitwise(val(wrap, "f-a"), val(wrap, "f-b"), sel(wrap, "f-op"), Number(sel(wrap, "f-bits")));
        var rows = r.rows.map(function (row) { return "<p>Position " + row.position + ": " + row.bitA + " " + sel(wrap, "f-op") + (row.bitB === null ? "" : " " + row.bitB) + " → " + row.resultBit + ".</p>"; }).join("");
        out.innerHTML = statGrid([["Result (binary)", r.result], ["Result (decimal)", r.decResult]]) + "<p><strong>Working</strong></p>" + rows;
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, bitwise);

  /* ================= 11. Bit Shift ================= */
  TK.register("bit-shift-calculator", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Value (decimal)</span><input type="number" class="f-v" value="-8" step="1"></label>' +
      '<label class="fld"><span>Places</span><input type="number" class="f-p" value="1" step="1" min="0"></label>' +
      '<label class="fld"><span>Shift</span><select class="f-mode"><option value="left">Left (<<)</option><option value="right-arithmetic" selected>Right, arithmetic (>>)</option><option value="right-logical">Right, logical (>>>)</option></select></label>' +
      '<label class="fld"><span>Bit width</span><select class="f-bits">' + bitsOpts(8) + '</select></label>' +
      '<p class="note">On negative numbers the two right shifts differ: arithmetic shift copies the sign bit in, keeping the number negative, while logical shift fills with zeros and the pattern becomes positive.</p><div class="tool-out out"></div></div>');
    root.appendChild(wrap); var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = bitShift(val(wrap, "f-v"), val(wrap, "f-p"), sel(wrap, "f-mode"), Number(sel(wrap, "f-bits")));
        out.innerHTML = statGrid([["Before", r.beforeBits], ["After", r.afterBits], ["Result (decimal)", r.decResult]]) + working([r.note]);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, bitShift);

  /* ================= 12. Boolean Expression Evaluator ================= */
  TK.register("boolean-expression-evaluator", function (root) {
    var wrap = TK.el('<div><label class="fld"><span>Expression (variables A–Z; NOT, AND, OR, XOR or ! &amp; | ^)</span><input type="text" class="f-expr" value="A AND NOT B"></label>' +
      '<div class="f-vars"></div>' +
      '<p class="note">Precedence: NOT binds tightest, then AND, then XOR, then OR. Use brackets to override, for example (A OR B) AND B. One 0/1 choice appears below for each variable in the expression.</p><div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out"), varsBox = wrap.querySelector(".f-vars"), varKey = "";
    function rebuildVars() {
      var vars;
      try { vars = booleanVars(txt(wrap, "f-expr")); } catch (e) { vars = []; }
      var key = vars.join(",");
      if (key === varKey) return;
      var old = {};
      varsBox.querySelectorAll("select").forEach(function (s) { old[s.getAttribute("data-var")] = s.value; });
      varKey = key;
      varsBox.innerHTML = vars.map(function (v) {
        var dflt = v === "B" ? "0" : "1";
        return '<label class="fld"><span>Value of ' + v + '</span><select class="f-var" data-var="' + v + '"><option value="1"' + ((old[v] || dflt) === "1" ? " selected" : "") + '>1 (true)</option><option value="0"' + ((old[v] || dflt) === "0" ? " selected" : "") + '>0 (false)</option></select></label>';
      }).join("");
      varsBox.querySelectorAll("select").forEach(function (s) { s.addEventListener("input", update); s.addEventListener("change", update); });
    }
    function update() {
      rebuildVars();
      try {
        var values = {};
        varsBox.querySelectorAll("select").forEach(function (s) { values[s.getAttribute("data-var")] = Number(s.value); });
        var r = evalBoolean(txt(wrap, "f-expr"), values);
        out.innerHTML = statGrid([["Result", r.result === 1 ? "1 (true)" : "0 (false)"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelector(".f-expr").addEventListener("input", update);
    wrap.querySelector(".f-expr").addEventListener("change", update);
    update();
  }, BooleanLogic);
})();
