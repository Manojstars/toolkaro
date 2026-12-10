// ToolKaro Batch 7 — Number theory & arithmetic tools (Maths Lab).
// All logic is pure and deterministic, exposed as the third argument to
// TK.register so tests can call it without driving the UI. Original code.
(function () {
  "use strict";

  /* ---------- helpers ---------- */
  function fmt(n) {
    if (!isFinite(n)) throw new Error("That calculation did not produce a finite number.");
    return parseFloat(n.toFixed(6));
  }
  function intVal(v, msg) {
    var n = Number(v);
    if (!isFinite(n) || Math.floor(n) !== n) throw new Error(msg);
    return n;
  }
  var SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  function sup(k) {
    return String(k).split("").map(function (d) { return SUP[+d]; }).join("");
  }
  function digitSum(n) {
    return String(Math.abs(n)).split("").reduce(function (s, d) { return s + (+d); }, 0);
  }

  var L = {
    /* 1 — prime(n) -> {isPrime, smallestFactor, steps}
       n must be an integer >= 0. smallestFactor is null when prime or n < 2. */
    prime: function (n) {
      n = intVal(n, "Enter a whole number 0 or bigger.");
      if (n < 0) throw new Error("Enter a whole number 0 or bigger.");
      if (n < 2) {
        return {
          isPrime: false, smallestFactor: null,
          steps: [
            "A prime number is a whole number bigger than 1 with exactly two factors: 1 and itself.",
            "0 and 1 are not prime — 0 has endless factors and 1 has only one factor.",
            n + " is not prime."
          ]
        };
      }
      if (n <= 3) {
        return {
          isPrime: true, smallestFactor: null,
          steps: [n + " has exactly two factors — 1 and " + n + " — so " + n + " is prime."]
        };
      }
      var limit = Math.floor(Math.sqrt(n));
      var steps = ["Test whether any whole number from 2 up to √" + n + " = " + limit + " divides " + n + " exactly (checking up to the square root is enough)."];
      for (var d = 2; d <= limit; d++) {
        if (n % d === 0) {
          steps.push(n + " ÷ " + d + " = " + (n / d) + " exactly, so " + d + " is a factor of " + n + ".");
          steps.push(n + " has a factor other than 1 and itself, so " + n + " is not prime (it is composite).");
          return { isPrime: false, smallestFactor: d, steps: steps };
        }
      }
      steps.push("No whole number from 2 to " + limit + " divides " + n + " exactly.");
      steps.push(n + " has only two factors — 1 and " + n + " — so " + n + " is prime.");
      return { isPrime: true, smallestFactor: null, steps: steps };
    },

    /* 2 — factorise(n) -> {factors, expression, steps}
       factors = [[prime, exponent], ...] ascending, n an integer >= 2. */
    factorise: function (n) {
      n = intVal(n, "Enter a whole number 2 or bigger to factorise.");
      if (n < 2) throw new Error("Enter a whole number 2 or bigger to factorise.");
      var steps = [], factors = [], flat = [], rest = n;
      for (var p = 2; p * p <= rest; p = (p === 2 ? 3 : p + 2)) {
        var count = 0;
        while (rest % p === 0) {
          steps.push(rest + " ÷ " + p + " = " + (rest / p));
          rest = rest / p; count++; flat.push(p);
        }
        if (count) factors.push([p, count]);
      }
      if (rest > 1) { steps.push("What is left, " + rest + ", is itself prime."); factors.push([rest, 1]); flat.push(rest); }
      var expression = factors.map(function (f) { return f[1] === 1 ? String(f[0]) : f[0] + sup(f[1]); }).join(" × ");
      steps.push("Collect the prime factors: " + n + " = " + flat.join(" × ") + ".");
      steps.push("Grouped with powers: " + n + " = " + expression + ".");
      return { factors: factors, expression: expression, steps: steps };
    },

    /* 3 — hcfLcm(a, b) -> {hcf, lcm, steps} for positive integers,
       using Euclid's algorithm. */
    hcfLcm: function (a, b) {
      a = intVal(a, "HCF and LCM here are for positive whole numbers — enter a whole number bigger than 0.");
      b = intVal(b, "HCF and LCM here are for positive whole numbers — enter a whole number bigger than 0.");
      if (a <= 0 || b <= 0) throw new Error("HCF and LCM here are for positive whole numbers — enter numbers bigger than 0.");
      var steps = ["Euclid's algorithm: keep dividing and replacing the pair with (divisor, remainder) until the remainder is 0."];
      var x = a, y = b;
      while (y !== 0) {
        var q = Math.floor(x / y), r = x % y;
        steps.push(x + " = " + y + " × " + q + " + " + r);
        x = y; y = r;
      }
      var hcf = x;
      steps.push("The last non-zero remainder is the HCF, so HCF(" + a + ", " + b + ") = " + hcf + ".");
      var lcm = (a / hcf) * b;
      steps.push("LCM = (a × b) ÷ HCF = (" + a + " × " + b + ") ÷ " + hcf + " = " + (a * b) + " ÷ " + hcf + " = " + lcm + ".");
      return { hcf: hcf, lcm: lcm, steps: steps };
    },

    /* 4 — divisibility(n, d) -> {divisible, quotient, remainder, rule, steps}
       n any integer, d any non-zero integer. */
    divisibility: function (n, d) {
      n = intVal(n, "Enter a whole number to test.");
      d = intVal(d, "Enter a whole number as the divisor.");
      if (d === 0) throw new Error("You cannot divide by 0 — enter a divisor other than 0.");
      // Audit D12: school convention — the remainder always satisfies
      // 0 ≤ r < |divisor|, so use floor division, not truncated division
      // (truncation gave −100 = 7 × −14 + −2; floor gives −100 = 7 × −15 + 5).
      var ad = Math.abs(d);
      var remainder = ((n % ad) + ad) % ad;
      var quotient = (n - remainder) / d;
      var divisible = remainder === 0;
      var rule = L.divisibilityRule(n, d);
      var steps = [
        rule,
        n + " = " + d + " × " + quotient + " + " + remainder + " (quotient " + quotient + ", remainder " + remainder + ").",
        divisible
          ? n + " is divisible by " + d + " because the remainder is 0."
          : n + " is not divisible by " + d + " because the remainder is " + remainder + ", not 0."
      ];
      return { divisible: divisible, quotient: quotient, remainder: remainder, rule: rule, steps: steps };
    },
    divisibilityRule: function (n, d) {
      var ad = Math.abs(d), an = Math.abs(n), s = String(an);
      var last = an % 10, ds = digitSum(an);
      switch (ad) {
        case 2: return "Rule for 2: a number is divisible by 2 when its last digit is even. The last digit of " + n + " is " + last + ", which is " + (last % 2 === 0 ? "even" : "odd") + ".";
        case 3: return "Rule for 3: add the digits. " + s.split("").join(" + ") + " = " + ds + ", and " + ds + (ds % 3 === 0 ? " is divisible by 3." : " is not divisible by 3.");
        case 4: { var lt = an % 100; return "Rule for 4: check the last two digits. The last two digits of " + n + " form " + lt + ", and " + lt + " ÷ 4 = " + fmt(lt / 4) + (lt % 4 === 0 ? " exactly." : ", not a whole number."); }
        case 5: return "Rule for 5: a number is divisible by 5 when its last digit is 0 or 5. The last digit of " + n + " is " + last + ".";
        case 6: return "Rule for 6: a number is divisible by 6 when it passes the rules for both 2 and 3. " + n + " has last digit " + last + " (" + (last % 2 === 0 ? "even" : "odd") + ") and digit sum " + ds + " (" + (ds % 3 === 0 ? "divisible by 3" : "not divisible by 3") + ").";
        case 8: { var lth = an % 1000; return "Rule for 8: check the last three digits. The last three digits of " + n + " form " + lth + ", and " + lth + " ÷ 8 = " + fmt(lth / 8) + (lth % 8 === 0 ? " exactly." : ", not a whole number."); }
        case 9: return "Rule for 9: add the digits. " + s.split("").join(" + ") + " = " + ds + ", and " + ds + (ds % 9 === 0 ? " is divisible by 9." : " is not divisible by 9.");
        case 10: return "Rule for 10: a number is divisible by 10 when its last digit is 0. The last digit of " + n + " is " + last + ".";
        case 11: {
          var alt = 0, sign = 1, parts = [];
          for (var i = s.length - 1; i >= 0; i--) { alt += sign * (+s[i]); parts.unshift((sign > 0 ? "+" : "−") + " " + s[i]); sign = -sign; }
          return "Rule for 11: take the alternating sum of the digits, + − + − from the right. For " + n + " that gives " + alt + ", and " + alt + (alt % 11 === 0 ? " is divisible by 11." : " is not divisible by 11.");
        }
        default: return "There is no short digit rule for " + d + " — divide and check: a number is divisible when the remainder is 0.";
      }
    },

    /* 5 — factorial / permutation, both returning exact STRINGS via BigInt. */
    factPerm: {
      factorial: function (n) {
        n = intVal(n, "Enter a whole number 0 or bigger for the factorial.");
        if (n < 0) throw new Error("Enter a whole number 0 or bigger for the factorial.");
        var out = 1n;
        for (var i = 2n; i <= BigInt(n); i++) out *= i;
        return out.toString();
      },
      permutation: function (n, r) {
        n = intVal(n, "Enter a whole number 0 or bigger for n.");
        r = intVal(r, "Enter a whole number for r.");
        if (n < 0) throw new Error("n must be a whole number 0 or bigger.");
        if (r < 0 || r > n) throw new Error("r must be between 0 and n (0 ≤ r ≤ n).");
        var out = 1n;
        for (var i = 0; i < r; i++) out *= BigInt(n - i);
        return out.toString();
      }
    },

    /* 6 — combination(n, r) -> {result, steps}; result is a STRING via BigInt. */
    combination: function (n, r) {
      n = intVal(n, "Enter a whole number 0 or bigger for n.");
      r = intVal(r, "Enter a whole number for r.");
      if (n < 0) throw new Error("n must be a whole number 0 or bigger.");
      if (r < 0 || r > n) throw new Error("r must be between 0 and n (0 ≤ r ≤ n).");
      var k = Math.min(r, n - r);
      var result = 1n, numTerms = [], denTerms = [];
      for (var i = 1; i <= k; i++) {
        result = result * BigInt(n - k + i) / BigInt(i);
        numTerms.push(n - k + i); denTerms.push(i);
      }
      var numProd = numTerms.reduce(function (s, v) { return s * BigInt(v); }, 1n);
      var denProd = denTerms.reduce(function (s, v) { return s * BigInt(v); }, 1n);
      var steps = [
        "C(n, r) = n! / (r! × (n − r)!) — the number of ways to choose r items from n when order does not matter.",
        "C(" + n + ", " + r + ") = " + n + "! / (" + r + "! × " + (n - r) + "!)",
        k === 0
          ? "Choosing " + r + " of " + n + " leaves only one possible selection here, so the answer is 1."
          : "Cancelling shortcut: keep the top " + k + " factors of " + n + "! and divide by " + k + "! → (" + numTerms.join(" × ") + ") / (" + denTerms.join(" × ") + ") = " + numProd.toString() + " / " + denProd.toString() + " = " + result.toString() + ".",
        "C(" + n + ", " + r + ") = " + result.toString()
      ];
      return { result: result.toString(), steps: steps };
    },

    /* 7 — modular(a, m) -> {remainder, quotient, steps}
       Mathematical mod: the remainder is always in 0..m−1, even for negative a. */
    modular: function (a, m) {
      a = intVal(a, "Enter a whole number for the value.");
      m = intVal(m, "Enter a positive whole number for the modulus.");
      if (m <= 0) throw new Error("The modulus must be a positive whole number (1 or bigger).");
      var remainder = ((a % m) + m) % m;
      var quotient = (a - remainder) / m;
      var steps = [
        "Write a = m × q + r with the remainder r kept in the range 0 to " + (m - 1) + " (this is what 'mod' means — the remainder is never negative).",
        a + " = " + m + " × " + quotient + " + " + remainder + ", so the quotient is " + quotient + " and the remainder is " + remainder + ".",
        a + " ≡ " + remainder + " (mod " + m + ") — read as: " + a + " is congruent to " + remainder + " modulo " + m + "."
      ];
      return { remainder: remainder, quotient: quotient, steps: steps };
    },

    /* 8 — digitalRoot(n) -> {root, steps}; steps like "9875 → 29". */
    digitalRoot: function (n) {
      n = intVal(n, "Enter a whole number 0 or bigger.");
      if (n < 0) throw new Error("Enter a whole number 0 or bigger.");
      var steps = [], cur = n;
      while (cur >= 10) {
        var next = digitSum(cur);
        steps.push(cur + " → " + next);
        cur = next;
      }
      return { root: cur, steps: steps };
    },

    /* 9 — perfect(n) -> {isPerfect, classification, divisors, sum, steps} */
    perfect: function (n) {
      n = intVal(n, "Enter a positive whole number (1 or bigger).");
      if (n <= 0) throw new Error("Enter a positive whole number (1 or bigger).");
      var divisors = [];
      for (var d = 1; d * d <= n; d++) {
        if (n % d === 0) {
          if (d < n) divisors.push(d);
          var other = n / d;
          if (other !== d && other < n) divisors.push(other);
        }
      }
      divisors.sort(function (x, y) { return x - y; });
      var sum = divisors.reduce(function (s, v) { return s + v; }, 0);
      var classification = sum === n ? "perfect" : sum > n ? "abundant" : "deficient";
      var steps = [
        "List the proper divisors of " + n + " (all factors except " + n + " itself): " + (divisors.length ? divisors.join(", ") : "none") + ".",
        "Add them: " + (divisors.length ? divisors.join(" + ") + " = " + sum : "the sum is 0") + ".",
        sum === n
          ? "The sum " + sum + " equals " + n + ", so " + n + " is a perfect number."
          : sum > n
            ? "The sum " + sum + " is more than " + n + ", so " + n + " is an abundant number."
            : "The sum " + sum + " is less than " + n + ", so " + n + " is a deficient number."
      ];
      return { isPerfect: classification === "perfect", classification: classification, divisors: divisors, sum: sum, steps: steps };
    },

    /* 10 — armstrong(n) -> {isArmstrong, digits, power, sum, steps} */
    armstrong: function (n) {
      n = intVal(n, "Enter a whole number 0 or bigger.");
      if (n < 0) throw new Error("Enter a whole number 0 or bigger.");
      var s = String(n), digits = s.length, power = digits;
      var terms = s.split("").map(function (ch) { return Math.pow(+ch, power); });
      var sum = terms.reduce(function (a2, b2) { return a2 + b2; }, 0);
      var isArmstrong = sum === n;
      var steps = [
        n + " has " + digits + (digits === 1 ? " digit" : " digits") + ", so raise every digit to the power " + power + ".",
        s.split("").map(function (ch) { return ch + sup(power); }).join(" + ") + " = " + terms.join(" + ") + " = " + sum + ".",
        isArmstrong
          ? "The total " + sum + " equals " + n + ", so " + n + " is an Armstrong number."
          : "The total " + sum + " does not equal " + n + ", so " + n + " is not an Armstrong number."
      ];
      return { isArmstrong: isArmstrong, digits: digits, power: power, sum: sum, steps: steps };
    },

    /* 11 — palindrome(n) -> {isPalindrome, reversed, steps}
       reversed is a NUMBER, so leading zeros drop off. */
    palindrome: function (n) {
      n = intVal(n, "Enter a whole number.");
      if (n < 0) {
        return {
          isPalindrome: false, reversed: Number(String(-n).split("").reverse().join("")),
          steps: [
            n + " starts with a minus sign, and the minus sign has no mirror image on the other end.",
            "Negative numbers are therefore never palindromes."
          ]
        };
      }
      var s = String(n), revStr = s.split("").reverse().join(""), reversed = Number(revStr);
      var steps = ["Reverse the digits of " + n + " → " + revStr + "."];
      if (revStr.length > 1 && revStr.charAt(0) === "0") {
        steps.push("As a number that is " + reversed + " — the leading zero drops off, so the reversed number is not the same as the original.");
      }
      steps.push(reversed === n
        ? n + " reads the same forwards and backwards, so it is a palindrome."
        : n + " reversed is " + reversed + ", which is different, so " + n + " is not a palindrome.");
      return { isPalindrome: reversed === n, reversed: reversed, steps: steps };
    },

    /* 12 — roman(n) -> {roman, steps} for integers 1..3999. */
    roman: function (n) {
      n = intVal(n, "Roman numerals here cover 1 to 3999 — enter a whole number in that range.");
      if (n < 1 || n > 3999) throw new Error("Roman numerals here cover 1 to 3999 — enter a whole number in that range.");
      var tables = [
        [1000, ["", "M", "MM", "MMM"]],
        [100, ["", "C", "CC", "CCC", "CD", "D", "DC", "DCC", "DCCC", "CM"]],
        [10, ["", "X", "XX", "XXX", "XL", "L", "LX", "LXX", "LXXX", "XC"]],
        [1, ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"]]
      ];
      var roman = "", steps = [], rest = n;
      tables.forEach(function (t) {
        var digit = Math.floor(rest / t[0]);
        rest = rest % t[0];
        if (digit > 0) {
          roman += t[1][digit];
          steps.push((digit * t[0]) + " = " + t[1][digit]);
        }
      });
      return { roman: roman, steps: steps };
    }
  };

  /* Audit D13: the catalogue name promises more than a single a mod m, so
     the modular tool gains the two cheap modes its name implies —
     a^k mod m (repeated squaring) and the modular inverse (extended
     Euclid, the same algorithm the HCF tool narrates). */
  L.modular.power = function (a, k, m) {
    a = intVal(a, "Enter a whole number for the base.");
    k = intVal(k, "Enter a whole number 0 or bigger for the power.");
    m = intVal(m, "Enter a positive whole number for the modulus.");
    if (k < 0) throw new Error("The power must be 0 or bigger — for negative powers, work out the modular inverse first.");
    if (m <= 0) throw new Error("The modulus must be a positive whole number (1 or bigger).");
    var base = ((BigInt(a) % BigInt(m)) + BigInt(m)) % BigInt(m);
    var result = 1n % BigInt(m), exp = BigInt(k), b = base, steps = [
      "Work out " + a + "^" + k + " mod " + m + " by repeated squaring — square the base, halve the power, and keep everything mod " + m + " so the numbers stay small.",
      "First reduce the base: " + a + " ≡ " + base.toString() + " (mod " + m + ")."
    ];
    var bits = [];
    var e2 = exp, bit = 0;
    while (e2 > 0n) { if (e2 & 1n) bits.push(bit); e2 >>= 1n; bit++; }
    var powers = [b];
    for (var i = 1; i <= (bits.length ? bits[bits.length - 1] : 0); i++) {
      powers.push((powers[i - 1] * powers[i - 1]) % BigInt(m));
      steps.push(a + "^" + Math.pow(2, i) + " ≡ " + powers[i - 1].toString() + "² ≡ " + powers[i].toString() + " (mod " + m + ").");
    }
    bits.forEach(function (bi) { result = (result * powers[bi]) % BigInt(m); });
    steps.push(k === 0
      ? "The power is 0, and anything to the power 0 is 1, so the result is " + result.toString() + "."
      : "Multiply together the powers for the 1-bits of " + k + " (" + bits.map(function (bi) { return "2^" + bi; }).join(", ") + "), reducing mod " + m + " as you go: the result is " + result.toString() + ".");
    steps.push(a + "^" + k + " ≡ " + result.toString() + " (mod " + m + ").");
    return { result: Number(result), steps: steps };
  };
  L.modular.inverse = function (a, m) {
    a = intVal(a, "Enter a whole number for the value.");
    m = intVal(m, "Enter a positive whole number for the modulus.");
    if (m <= 1) throw new Error("The modulus must be more than 1 for an inverse to make sense.");
    var steps = ["Use the extended Euclidean algorithm to find x with " + a + "x ≡ 1 (mod " + m + ")."];
    var oldR = BigInt(a), r = BigInt(m), oldS = 1n, s = 0n;
    while (r !== 0n) {
      var q = oldR / r;
      steps.push(oldR.toString() + " = " + r.toString() + " × " + q.toString() + " + " + (oldR - q * r).toString() + ".");
      var tR = oldR - q * r; oldR = r; r = tR;
      var tS = oldS - q * s; oldS = s; s = tS;
    }
    if (oldR !== 1n && oldR !== -1n) {
      throw new Error("No inverse exists: gcd(" + a + ", " + m + ") = " + oldR.toString() + ", not 1 — a and m must be coprime for an inverse mod m.");
    }
    var inv = ((oldS % BigInt(m)) + BigInt(m)) % BigInt(m);
    if (oldR === -1n) inv = (BigInt(m) - inv) % BigInt(m);
    steps.push("Back-substituting gives the coefficient of " + a + " as " + oldS.toString() + ", and " + oldS.toString() + " mod " + m + " = " + inv.toString() + ".");
    steps.push("Check: " + a + " × " + inv.toString() + " = " + (BigInt(a) * inv).toString() + " ≡ 1 (mod " + m + "). ✓");
    return { inverse: Number(inv), steps: steps };
  };

  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(p[1]) + "</strong><span>" + TK.esc(p[0]) + "</span></div>";
    }).join("") + "</div>";
  }
  function errHtml(e) { return '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
  function working(steps) {
    if (!steps || !steps.length) return "";
    return '<p><strong>Working</strong></p>' + steps.map(function (s) { return "<p>" + TK.esc(s) + "</p>"; }).join("");
  }
  function numField(label, cls, val, attrs) {
    return '<label class="fld"><span>' + label + '</span><input type="number" class="' + cls + '" value="' + val + '"' + (attrs || "") + "></label>";
  }
  function wire(wrap, update) {
    wrap.querySelectorAll("input,select").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }

  /* ================= 1. Prime Number Checker ================= */
  TK.register("prime-number-checker", function (root) {
    var wrap = TK.el("<div>" + numField("Number to check", "f-n", 97, ' min="0" step="1"') + '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wire(wrap, function () {
      try {
        var n = parseFloat(wrap.querySelector(".f-n").value);
        var r = L.prime(n);
        out.innerHTML = '<p class="big"><strong>' + TK.esc(n) + "</strong> is " + (r.isPrime ? "prime" : "not prime") + "</p>" +
          statGrid([["Prime?", r.isPrime ? "Yes" : "No"], ["Smallest factor", r.smallestFactor == null ? "—" : r.smallestFactor]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    });
  }, L.prime);

  /* ================= 2. Prime Factorisation Tool ================= */
  TK.register("prime-factorisation-tool", function (root) {
    var wrap = TK.el("<div>" + numField("Number to factorise", "f-n", 360, ' min="2" step="1"') + '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wire(wrap, function () {
      try {
        var n = parseFloat(wrap.querySelector(".f-n").value);
        var r = L.factorise(n);
        out.innerHTML = '<p class="big">' + TK.esc(n) + " = <strong>" + TK.esc(r.expression) + "</strong></p>" +
          statGrid([["Prime factors", r.factors.map(function (f) { return f[0]; }).join(", ")], ["Written with powers", r.expression]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    });
  }, L.factorise);

  /* ================= 3. HCF and LCM Calculator ================= */
  TK.register("hcf-and-lcm-calculator", function (root) {
    var wrap = TK.el(
      "<div>" + numField("First number", "f-a", 12, ' min="1" step="1"') + numField("Second number", "f-b", 18, ' min="1" step="1"') +
      '<p class="note">HCF and LCM here are for positive whole numbers, so both numbers must be bigger than 0.</p>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wire(wrap, function () {
      try {
        var r = L.hcfLcm(parseFloat(wrap.querySelector(".f-a").value), parseFloat(wrap.querySelector(".f-b").value));
        out.innerHTML = statGrid([["HCF (GCD)", r.hcf], ["LCM", r.lcm]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    });
  }, L.hcfLcm);

  /* ================= 4. Divisibility Checker ================= */
  TK.register("divisibility-checker", function (root) {
    var wrap = TK.el("<div>" + numField("Number", "f-n", 123456, ' step="1"') + numField("Divisor — is it divisible by…", "f-d", 3, ' step="1"') + '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wire(wrap, function () {
      try {
        var r = L.divisibility(parseFloat(wrap.querySelector(".f-n").value), parseFloat(wrap.querySelector(".f-d").value));
        out.innerHTML = '<p class="big">' + (r.divisible ? "Yes — it divides exactly." : "No — there is a remainder.") + "</p>" +
          statGrid([["Divisible?", r.divisible ? "Yes" : "No"], ["Quotient", r.quotient], ["Remainder", r.remainder]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    });
  }, L.divisibility);

  /* ================= 5. Factorial and Permutation Calculator ================= */
  TK.register("factorial-and-permutation-calculator", function (root) {
    var wrap = TK.el(
      '<div><label class="fld"><span>What to work out</span><select class="f-mode">' +
      '<option value="factorial" selected>Factorial — n!</option><option value="permutation">Permutation — P(n, r) = n! / (n − r)!</option></select></label>' +
      numField("n", "f-n", 5, ' min="0" step="1"') + numField("r (permutation only)", "f-r", 3, ' min="0" step="1"') +
      '<p class="note">Answers are worked out with exact big-number arithmetic, so even very large factorials are shown in full, digit for digit.</p>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function expansion(n) {
      if (n === 0) return "0! = 1 by definition (there is exactly one way to arrange nothing).";
      var terms = [];
      for (var i = n; i >= 1; i--) terms.push(i);
      if (terms.length <= 12) return n + "! = " + terms.join(" × ");
      return n + "! = " + terms.slice(0, 5).join(" × ") + " × … × " + terms.slice(-3).join(" × ");
    }
    wire(wrap, function () {
      try {
        var mode = wrap.querySelector(".f-mode").value;
        var n = parseFloat(wrap.querySelector(".f-n").value), r = parseFloat(wrap.querySelector(".f-r").value);
        if (mode === "factorial") {
          var f = L.factPerm.factorial(n);
          out.innerHTML = '<p class="big">' + TK.esc(n) + "! = <strong>" + TK.esc(f) + "</strong></p>" +
            statGrid([["Result", f], ["Digits", f.length]]) +
            '<p><strong>Working</strong></p><p>' + TK.esc(expansion(Math.floor(n))) + " = " + TK.esc(f) + "</p>";
        } else {
          var p = L.factPerm.permutation(n, r);
          var terms = [];
          for (var i = 0; i < Math.floor(r); i++) terms.push(Math.floor(n) - i);
          var shown = terms.length <= 12 ? terms.join(" × ") : terms.slice(0, 5).join(" × ") + " × … × " + terms.slice(-3).join(" × ");
          out.innerHTML = '<p class="big">P(' + TK.esc(n) + ", " + TK.esc(r) + ") = <strong>" + TK.esc(p) + "</strong></p>" +
            statGrid([["Result", p], ["Digits", p.length]]) +
            '<p><strong>Working</strong></p><p>P(n, r) = n! / (n − r)! — multiply the top r numbers down from n.</p><p>' +
            (terms.length ? TK.esc(shown) + " = " + TK.esc(p) : "P(n, 0) = 1 — choosing and arranging nothing can be done in exactly one way.") + "</p>";
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    });
  }, L.factPerm);

  /* ================= 6. Combination nCr Calculator ================= */
  TK.register("combination-ncr-calculator", function (root) {
    var wrap = TK.el("<div>" + numField("n — total items", "f-n", 10, ' min="0" step="1"') + numField("r — items chosen", "f-r", 3, ' min="0" step="1"') + '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wire(wrap, function () {
      try {
        var n = wrap.querySelector(".f-n").value, r = wrap.querySelector(".f-r").value;
        var res = L.combination(parseFloat(n), parseFloat(r));
        out.innerHTML = '<p class="big">C(' + TK.esc(n) + ", " + TK.esc(r) + ") = <strong>" + TK.esc(res.result) + "</strong></p>" +
          statGrid([["Combinations", res.result], ["Digits", res.result.length]]) + working(res.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    });
  }, L.combination);

  /* ================= 7. Remainder Theorem and Modular Arithmetic Tool ================= */
  TK.register("modular-arithmetic-tool", function (root) {
    var wrap = TK.el(
      '<div><label class="fld"><span>Mode</span><select class="f-mode">' +
      '<option value="mod" selected>a mod m — the remainder</option>' +
      '<option value="power">a^k mod m — a power, by repeated squaring</option>' +
      '<option value="inverse">Modular inverse — the x with a·x ≡ 1 (mod m)</option></select></label>' +
      numField("Number (a)", "f-a", -7, ' step="1"') + numField("Power (k, power mode only)", "f-k", 5, ' min="0" step="1"') + numField("Modulus (m)", "f-m", 3, ' min="1" step="1"') +
      '<p class="note">This is the same remainder idea as the Remainder Theorem: when something is divided, what matters is what is left over. Here a number a is divided by m, and the answer is written as a ≡ r (mod m) — the standard "mod" shorthand used in number theory, clocks and computer science. The remainder is always given as a positive value from 0 to m − 1, even when a is negative.</p>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wire(wrap, function () {
      try {
        var a = wrap.querySelector(".f-a").value, m = wrap.querySelector(".f-m").value;
        var mode = wrap.querySelector(".f-mode").value;
        if (mode === "power") {
          var k = wrap.querySelector(".f-k").value;
          var rp = L.modular.power(parseFloat(a), parseFloat(k), parseFloat(m));
          out.innerHTML = '<p class="big">' + TK.esc(a) + "^" + TK.esc(k) + " mod " + TK.esc(m) + " = <strong>" + rp.result + "</strong></p>" +
            statGrid([["Result (mod)", rp.result]]) + working(rp.steps);
        } else if (mode === "inverse") {
          var ri = L.modular.inverse(parseFloat(a), parseFloat(m));
          out.innerHTML = '<p class="big">Inverse of ' + TK.esc(a) + " mod " + TK.esc(m) + " = <strong>" + ri.inverse + "</strong></p>" +
            statGrid([["Modular inverse", ri.inverse]]) + working(ri.steps);
        } else {
          var r = L.modular(parseFloat(a), parseFloat(m));
          out.innerHTML = '<p class="big">' + TK.esc(a) + " mod " + TK.esc(m) + " = <strong>" + r.remainder + "</strong></p>" +
            statGrid([["Remainder (mod)", r.remainder], ["Quotient", r.quotient]]) + working(r.steps);
        }
      } catch (e) { out.innerHTML = errHtml(e); }
    });
  }, L.modular);

  /* ================= 8. Digital Root Calculator ================= */
  TK.register("digital-root-calculator", function (root) {
    var wrap = TK.el("<div>" + numField("Number", "f-n", 9875, ' min="0" step="1"') + '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wire(wrap, function () {
      try {
        var n = wrap.querySelector(".f-n").value;
        var r = L.digitalRoot(parseFloat(n));
        out.innerHTML = '<p class="big">Digital root of ' + TK.esc(n) + " = <strong>" + r.root + "</strong></p>" +
          statGrid([["Digital root", r.root], ["Rounds of digit-adding", r.steps.length]]) +
          (r.steps.length ? working(r.steps.concat(["Keep adding the digits until one digit is left: " + r.root + "."])) : '<p>' + TK.esc(n) + " is already a single digit, so it is its own digital root.</p>");
      } catch (e) { out.innerHTML = errHtml(e); }
    });
  }, L.digitalRoot);

  /* ================= 9. Perfect Number Checker ================= */
  TK.register("perfect-number-checker", function (root) {
    var wrap = TK.el("<div>" + numField("Number to check", "f-n", 28, ' min="1" step="1"') + '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wire(wrap, function () {
      try {
        var n = wrap.querySelector(".f-n").value;
        var r = L.perfect(parseFloat(n));
        out.innerHTML = '<p class="big">' + TK.esc(n) + " is <strong>" + r.classification + "</strong></p>" +
          statGrid([["Classification", r.classification], ["Sum of proper divisors", r.sum], ["Proper divisors", r.divisors.length]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    });
  }, L.perfect);

  /* ================= 10. Armstrong Number Checker ================= */
  TK.register("armstrong-number-checker", function (root) {
    var wrap = TK.el("<div>" + numField("Number to check", "f-n", 153, ' min="0" step="1"') + '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wire(wrap, function () {
      try {
        var n = wrap.querySelector(".f-n").value;
        var r = L.armstrong(parseFloat(n));
        out.innerHTML = '<p class="big">' + TK.esc(n) + (r.isArmstrong ? " <strong>is</strong> an Armstrong number" : " is <strong>not</strong> an Armstrong number") + "</p>" +
          statGrid([["Armstrong?", r.isArmstrong ? "Yes" : "No"], ["Digits (power used)", r.power], ["Sum of digit powers", r.sum]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    });
  }, L.armstrong);

  /* ================= 11. Palindrome Number Checker ================= */
  TK.register("palindrome-number-checker", function (root) {
    var wrap = TK.el("<div>" + numField("Number to check", "f-n", 1221, ' step="1"') + '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wire(wrap, function () {
      try {
        var n = wrap.querySelector(".f-n").value;
        var r = L.palindrome(parseFloat(n));
        out.innerHTML = '<p class="big">' + TK.esc(n) + (r.isPalindrome ? " <strong>is</strong> a palindrome" : " is <strong>not</strong> a palindrome") + "</p>" +
          statGrid([["Palindrome?", r.isPalindrome ? "Yes" : "No"], ["Reversed", r.reversed]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    });
  }, L.palindrome);

  /* ================= 12. Number to Roman ================= */
  TK.register("number-to-roman-maths-lab", function (root) {
    var wrap = TK.el(
      "<div>" + numField("Number", "f-n", 2024, ' min="1" max="3999" step="1"') +
      '<p class="note">This converter covers 1 to 3999 — the standard Roman numeral range, since there is no symbol for 0 and 4000 would need a bar over a letter.</p>' +
      '<div class="tool-out out"></div></div>'
    );
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wire(wrap, function () {
      try {
        var n = wrap.querySelector(".f-n").value;
        var r = L.roman(parseFloat(n));
        out.innerHTML = '<p class="big">' + TK.esc(n) + " = <strong>" + TK.esc(r.roman) + "</strong></p>" +
          statGrid([["Roman numeral", r.roman], ["Letters", r.roman.length]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    });
  }, L.roman);
})();
