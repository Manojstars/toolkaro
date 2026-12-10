// ToolKaro Batch 10 — Language & Writing, Cluster D: Indian scripts &
// transliteration. All logic is pure and deterministic, exposed as the third
// argument to TK.register so tests can call it without driving the UI.
// Original code. Letter tables, Hindi number words and vocabulary pairs are
// exactly the ones given in the Batch 10 spec — nothing is invented.
(function () {
  "use strict";

  /* ---------- helpers (same pattern as tools-b8-units.js) ---------- */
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
  function preBlock(text) { return '<pre class="chart-pre">' + TK.esc(text) + "</pre>"; }

  /* ================= The transliteration scheme (tools 1 & 2) ====
     Scheme (stated in full in the tool notes): vowels a aa i ee u oo e ai
     o au; dental t th d dh n and retroflex T Th D Dh N (capital letters,
     ITRANS-style) plus the retroflex flap from the nukta letters; sh = श,
     Sh = ष; digraphs kh gh ng ch chh jh th dh ph bh; conjunct units
     ksh = क्ष, tr = त्र, gy = ज्ञ, cch = च्छ; nukta letters q = क़,
     z = ज़, f = फ़ (ph = फ); x = क्ष. A list of everyday words whose
     spelling a purely mechanical scheme gets wrong (schwa deletion,
     ष/ृ words, final long vowels) is mapped whole-word in WORD_DICT. */
  var VOWEL_FORMS = {
    a: ["अ", ""], aa: ["आ", "ा"], i: ["इ", "ि"], ee: ["ई", "ी"], ii: ["ई", "ी"],
    u: ["उ", "ु"], oo: ["ऊ", "ू"], uu: ["ऊ", "ू"], e: ["ए", "े"],
    ai: ["ऐ", "ै"], o: ["ओ", "ो"], au: ["औ", "ौ"]
  };
  var VOWEL_2 = ["aa", "ee", "ii", "oo", "uu", "ai", "au"];
  var VOWEL_1 = ["a", "i", "u", "e", "o"];

  var CONS_FORMS = {
    k: "क", kh: "ख", g: "ग", gh: "घ", ng: "ङ", ch: "च", chh: "छ", j: "ज", jh: "झ",
    t: "त", th: "थ", d: "द", dh: "ध", n: "न", p: "प", ph: "फ", f: "फ़", b: "ब",
    bh: "भ", m: "म", y: "य", r: "र", l: "ल", v: "व", w: "व", sh: "श", s: "स", h: "ह",
    T: "ट", Th: "ठ", D: "ड", Dh: "ढ", N: "ण", Sh: "ष",
    q: "क़", z: "ज़", c: "च", x: "क्ष",
    ksh: "क्ष", tr: "त्र", gy: "ज्ञ", cch: "च्छ"
  };
  var CONS_3 = ["chh", "cch", "ksh"];
  var CONS_2 = ["kh", "gh", "ng", "ch", "jh", "th", "dh", "ph", "bh", "sh", "tr", "gy", "Th", "Dh", "Sh"];
  var CONS_1 = ["k", "g", "j", "t", "d", "n", "p", "f", "b", "m", "y", "r", "l", "v", "w", "s", "h", "T", "D", "N", "q", "z", "c", "x"];
  var VIRAMA = "्";

  // Everyday words whose correct Devanagari a letter-by-letter scheme
  // cannot reach (schwa deletion, ऋ/ष conjuncts, nukta flaps, final -ा).
  var WORD_DICT = {
    accha: "अच्छा", acchi: "अच्छी", acche: "अच्छे", baccha: "बच्चा", bacchi: "बच्ची",
    ladka: "लड़का", ladki: "लड़की", ladke: "लड़के", krishna: "कृष्ण", chhatra: "छात्र",
    khaana: "खाना", paani: "पानी", bharat: "भारत", mera: "मेरा", meri: "मेरी", mere: "मेरे",
    vidya: "विद्या", gyaan: "ज्ञान", zindagi: "ज़िंदगी", ishq: "इश्क़", shanti: "शांति",
    shaanti: "शांति", kitaab: "किताब", dhanyavaad: "धन्यवाद", aadmi: "आदमी", aurat: "औरत",
    kya: "क्या", kyun: "क्यों", kyon: "क्यों", hai: "है", hain: "हैं", bahut: "बहुत",
    theek: "ठीक", bilkul: "बिल्कुल", mujhe: "मुझे", apna: "अपना", apni: "अपनी",
    acchaa: "अच्छा", ladkaa: "लड़का", ladkee: "लड़की", duniya: "दुनिया", zaroor: "ज़रूर",
    khush: "खुश", waqt: "वक़्त", dil: "दिल", mohabbat: "मोहब्बत", zameen: "ज़मीन",
    aasmaan: "आसमान", taara: "तारा", chaand: "चाँद", sooraj: "सूरज"
  };

  // Match a consonant token at position i of s: longest first.
  function matchCons(s, i) {
    var three = s.substr(i, 3);
    if (CONS_3.indexOf(three) !== -1) return three;
    if (three.toLowerCase() === "cch") return "cch";
    var two = s.substr(i, 2);
    if (CONS_2.indexOf(two) !== -1) return two;
    if (CONS_1.indexOf(s.charAt(i)) !== -1) return s.charAt(i);
    return null;
  }
  function matchVowel(s, i) {
    var two = s.substr(i, 2).toLowerCase();
    if (VOWEL_2.indexOf(two) !== -1) return two;
    var one = s.charAt(i).toLowerCase();
    if (VOWEL_1.indexOf(one) !== -1) return one;
    return null;
  }
  function isLetter(ch) { return /[A-Za-z]/.test(ch); }

  function transliterateWord(s) {
    var out = "", i = 0;
    while (i < s.length) {
      var cons = matchCons(s, i);
      if (cons) {
        var afterCons = i + cons.length;
        var vowel = matchVowel(s, afterCons);
        if (vowel) {
          out += CONS_FORMS[cons] + VOWEL_FORMS[vowel][1];
          i = afterCons + vowel.length;
        } else {
          var nextCons = afterCons < s.length && isLetter(s.charAt(afterCons)) ? matchCons(s, afterCons) : null;
          out += CONS_FORMS[cons] + (nextCons ? VIRAMA : "");
          i = afterCons;
        }
        continue;
      }
      var vow = matchVowel(s, i);
      if (vow) { out += VOWEL_FORMS[vow][0]; i += vow.length; continue; }
      i++; // unreachable for a-z words; safety
    }
    return out;
  }

  function transliterate(text) {
    var raw = String(text == null ? "" : text);
    if (raw.trim() === "") throw new Error("Type some Hindi words in English letters first, like namaste or kitaab.");
    var skipped = [];
    var output = raw.replace(/[A-Za-z]+/g, function (word) {
      var dict = WORD_DICT[word.toLowerCase()];
      return dict || transliterateWord(word);
    });
    return { output: output, skipped: skipped };
  }

  /* Reverse scheme: Devanagari -> Roman, cluster by cluster.
     Consonant clusters (conjuncts) are read as one unit; the inherent
     "a" is dropped at the end of a word (kitaab, not kitaaba) and in the
     usual medial schwa-deletion spots (ladka, kamra); a word-final ा is
     written "a" (khaana), elsewhere "aa"; anusvara ं becomes n (m before
     labials); nukta letters map to q, z, f and the flap ड़ to d;
     retroflexes use the dental spellings of the simple scheme (ट = t),
     ष = sh, ज्ञ = gy, क्ष = ksh, ृ = ri. */
  var REV_CONS = {
    "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng", "च": "ch", "छ": "chh",
    "ज": "j", "झ": "jh", "ञ": "ny", "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh",
    "ण": "n", "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
    "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r",
    "ल": "l", "व": "v", "श": "sh", "ष": "sh", "स": "s", "ह": "h"
  };
  var REV_NUKTA = { "क": "q", "ख": "kh", "ग": "gh", "ज": "z", "फ": "f", "ड": "d", "ढ": "dh" };
  var REV_MATRA = { "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ृ": "ri", "ॅ": "e", "ॉ": "o" };
  var REV_VOWEL = { "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo", "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au" };
  var LABIAL = { "प": 1, "फ": 1, "ब": 1, "भ": 1, "म": 1 };
  var HALANT = "्", NUKTA = "़", ANUSVARA = "ं", CHANDRABINDU = "ँ", VISARGA = "ः";

  function parseClusters(chars) {
    var clusters = [], i = 0;
    while (i < chars.length) {
      var ch = chars[i];
      if (Object.prototype.hasOwnProperty.call(REV_VOWEL, ch)) {
        var vc = { vowelOnly: REV_VOWEL[ch], cons: "", vowel: "", coda: "", conjunct: false, matra: true };
        i++;
        if (chars[i] === ANUSVARA || chars[i] === CHANDRABINDU) { vc.coda = "n"; i++; }
        clusters.push(vc); continue;
      }
      if (!Object.prototype.hasOwnProperty.call(REV_CONS, ch)) return null; // unhandled char
      var parts = [], base = ch, roman = REV_CONS[base];
      i++;
      if (chars[i] === NUKTA) { roman = REV_NUKTA[base] || roman; i++; }
      parts.push(roman);
      while (chars[i] === HALANT && i + 1 < chars.length && Object.prototype.hasOwnProperty.call(REV_CONS, chars[i + 1])) {
        var nb = chars[i + 1], nr = REV_CONS[nb];
        i += 2;
        if (chars[i] === NUKTA) { nr = REV_NUKTA[nb] || nr; i++; }
        parts.push(nr);
      }
      var joined = parts.join("");
      if (parts.length === 2 && parts[0] === "j" && parts[1] === "ny") joined = "gy"; // ज्ञ
      var cl = { cons: joined, vowel: "a", coda: "", conjunct: parts.length > 1, matra: false };
      if (chars[i] === HALANT) { cl.vowel = ""; i++; }
      else if (Object.prototype.hasOwnProperty.call(REV_MATRA, chars[i])) { cl.vowel = REV_MATRA[chars[i]]; cl.matra = true; i++; }
      if (chars[i] === ANUSVARA || chars[i] === CHANDRABINDU) {
        var nextCons = chars[i + 1];
        cl.coda = LABIAL[nextCons] ? "m" : "n"; i++;
      }
      if (chars[i] === VISARGA) { cl.coda += "h"; i++; }
      clusters.push(cl);
    }
    return clusters;
  }

  function romanWord(chars) {
    var clusters = parseClusters(chars);
    if (!clusters) return null;
    var out = "";
    clusters.forEach(function (cl, idx) {
      if (cl.vowelOnly) { out += cl.vowelOnly + cl.coda; return; }
      var v = cl.vowel, last = idx === clusters.length - 1;
      if (v === "a") { // inherent vowel: schwa rules
        if (last) v = cl.conjunct ? "a" : "";
        else if (idx > 0 && !cl.conjunct) {
          var next = clusters[idx + 1], prev = clusters[idx - 1];
          if (next && !next.vowelOnly && next.matra && !next.conjunct && prev && !prev.coda && (prev.vowelOnly || prev.vowel)) v = "";
        }
      } else if (v === "aa" && last) v = "a";
      out += cl.cons + v + cl.coda;
    });
    return out;
  }

  function toRoman(text) {
    var raw = String(text == null ? "" : text);
    if (raw.trim() === "") throw new Error("Paste some Hindi in Devanagari script first, like नमस्ते.");
    var skipped = [];
    var output = raw.replace(/[\u0900-\u097F]+/g, function (run) {
      var r = romanWord(Array.from(run));
      if (r == null) {
        Array.from(run).forEach(function (c) { if (skipped.indexOf(c) === -1) skipped.push(c); });
        return run;
      }
      return r;
    });
    return { output: output, skipped: skipped };
  }

  /* ================= 3. Hindi Typing Practice Sheet ================= */
  var TypingPractice = {
    LINES: [
      { devanagari: "कमल", roman: "kamal", level: "words" },
      { devanagari: "नमक", roman: "namak", level: "words" },
      { devanagari: "राम", roman: "Raam", level: "words" },
      { devanagari: "धन्यवाद", roman: "dhanyavaad", level: "words" },
      { devanagari: "कलम", roman: "kalam", level: "words" },
      { devanagari: "किताब", roman: "kitaab", level: "words" },
      { devanagari: "पानी", roman: "paanee", level: "words" },
      { devanagari: "घर", roman: "ghar", level: "words" },
      { devanagari: "दिन", roman: "din", level: "words" },
      { devanagari: "चावल", roman: "chaaval", level: "words" },
      { devanagari: "मेरा घर", roman: "meraa ghar", level: "phrases" },
      { devanagari: "मेरी किताब", roman: "meree kitaab", level: "phrases" },
      { devanagari: "गरम चाय", roman: "garam chaay", level: "phrases" },
      { devanagari: "बड़ा घर", roman: "badaa ghar", level: "phrases" },
      { devanagari: "अच्छा दिन", roman: "achchha din", level: "phrases" },
      { devanagari: "भारत मेरा देश है।", roman: "Bhaarat meraa desh hai.", level: "sentences" },
      { devanagari: "सूरज पूर्व में उगता है।", roman: "Sooraj poorv mein ugataa hai.", level: "sentences" },
      { devanagari: "राम रोज़ स्कूल जाता है।", roman: "Raam roz school jaataa hai.", level: "sentences" },
      { devanagari: "हम सब दोस्त हैं।", roman: "Ham sab dost hain.", level: "sentences" },
      { devanagari: "मैं रोज़ किताब पढ़ता हूँ।", roman: "Main roz kitaab padhtaa hoon.", level: "sentences" }
    ],
    make: function (level) {
      var lv = String(level == null ? "" : level).trim().toLowerCase();
      if (["words", "phrases", "sentences"].indexOf(lv) === -1) throw new Error("Choose a level: words, phrases or sentences.");
      var lines = TypingPractice.LINES.filter(function (l) { return l.level === lv; });
      var sheet = lines.map(function (l) {
        return l.devanagari + "  (" + l.roman + ")\nType it here: ______";
      }).join("\n");
      return { lines: lines, sheet: sheet };
    }
  };

  /* ================= 4. Devanagari Character Chart Maker ================= */
  var DevChart = {
    VOWELS: [
      { char: "अ", roman: "a", matra: "(none — the inherent sound)" },
      { char: "आ", roman: "aa", matra: "ा" },
      { char: "इ", roman: "i", matra: "ि" },
      { char: "ई", roman: "ee", matra: "ी" },
      { char: "उ", roman: "u", matra: "ु" },
      { char: "ऊ", roman: "oo", matra: "ू" },
      { char: "ऋ", roman: "ri", matra: "ृ" },
      { char: "ए", roman: "e", matra: "े" },
      { char: "ऐ", roman: "ai", matra: "ै" },
      { char: "ओ", roman: "o", matra: "ो" },
      { char: "औ", roman: "au", matra: "ौ" },
      { char: "अं", roman: "an", matra: "ं" },
      { char: "अः", roman: "ah", matra: "ः" }
    ],
    CONSONANTS: [
      { char: "क", roman: "ka" }, { char: "ख", roman: "kha" }, { char: "ग", roman: "ga" },
      { char: "घ", roman: "gha" }, { char: "ङ", roman: "nga" }, { char: "च", roman: "cha" },
      { char: "छ", roman: "chha" }, { char: "ज", roman: "ja" }, { char: "झ", roman: "jha" },
      { char: "ञ", roman: "nya" },
      { char: "ट", roman: "ta", note: "retroflex" }, { char: "ठ", roman: "tha", note: "retroflex" },
      { char: "ड", roman: "da", note: "retroflex" }, { char: "ढ", roman: "dha", note: "retroflex" },
      { char: "ण", roman: "na", note: "retroflex" },
      { char: "त", roman: "ta" }, { char: "थ", roman: "tha" }, { char: "द", roman: "da" },
      { char: "ध", roman: "dha" }, { char: "न", roman: "na" }, { char: "प", roman: "pa" },
      { char: "फ", roman: "pha" }, { char: "ब", roman: "ba" }, { char: "भ", roman: "bha" },
      { char: "म", roman: "ma" }, { char: "य", roman: "ya" }, { char: "र", roman: "ra" },
      { char: "ल", roman: "la" }, { char: "व", roman: "va" }, { char: "श", roman: "sha" },
      { char: "ष", roman: "sha" }, { char: "स", roman: "sa" }, { char: "ह", roman: "ha" }
    ],
    DIGITS: "०१२३४५६७८९".split("").map(function (ch, i) { return { char: ch, digit: String(i), roman: String(i) }; }),
    chart: function () {
      var lines = ["DEVANAGARI VARNAMALA CHART", "", "Vowels (swar) — letter, Roman reading, matra:"];
      DevChart.VOWELS.forEach(function (v) { lines.push(v.char + "  " + v.roman + "  matra: " + v.matra); });
      lines.push("", "Consonants (vyanjan) — 33, in varnamala order:");
      DevChart.CONSONANTS.forEach(function (c) { lines.push(c.char + "  " + c.roman + (c.note ? "  (" + c.note + ")" : "")); });
      lines.push("", "Hindi digits:");
      DevChart.DIGITS.forEach(function (d) { lines.push(d.char + "  " + d.digit); });
      return lines.join("\n");
    }
  };

  /* ================= 5. Number Words in Hindi Maker ================= */
  var HindiNumbers = {
    WORDS: [
      "शून्य", "एक", "दो", "तीन", "चार", "पाँच", "छह", "सात", "आठ", "नौ",
      "दस", "ग्यारह", "बारह", "तेरह", "चौदह", "पंद्रह", "सोलह", "सत्रह", "अठारह", "उन्नीस",
      "बीस", "इक्कीस", "बाईस", "तेईस", "चौबीस", "पच्चीस", "छब्बीस", "सत्ताईस", "अट्ठाईस", "उनतीस",
      "तीस", "इकतीस", "बत्तीस", "तैंतीस", "चौंतीस", "पैंतीस", "छत्तीस", "सैंतीस", "अड़तीस", "उनतालीस",
      "चालीस", "इकतालीस", "बयालीस", "तैंतालीस", "चौवालीस", "पैंतालीस", "छियालीस", "सैंतालीस", "अड़तालीस", "उनचास",
      "पचास", "इक्यावन", "बावन", "तिरपन", "चौवन", "पचपन", "छप्पन", "सत्तावन", "अट्ठावन", "उनसठ",
      "साठ", "इकसठ", "बासठ", "तिरसठ", "चौंसठ", "पैंसठ", "छियासठ", "सड़सठ", "अड़सठ", "उनहत्तर",
      "सत्तर", "इकहत्तर", "बहत्तर", "तिहत्तर", "चौहत्तर", "पचहत्तर", "छिहत्तर", "सतहत्तर", "अठहत्तर", "उनासी",
      "अस्सी", "इक्यासी", "बयासी", "तिरासी", "चौरासी", "पचासी", "छियासी", "सत्तासी", "अट्ठासी", "नवासी",
      "नब्बे", "इक्यानवे", "बानवे", "तिरानवे", "चौरानवे", "पंचानवे", "छियानवे", "सत्तानवे", "अट्ठानवे", "निन्यानवे", "सौ"
    ],
    inHindi: function (n) {
      var v = Number(n);
      if (!isFinite(v) || v !== Math.floor(v) || v < 0 || v > 100) throw new Error("Enter a whole number from 0 to 100.");
      return { n: v, word: HindiNumbers.WORDS[v] };
    },
    chart: function (from, to) {
      var a = from == null ? 0 : Number(from);
      var b = to == null ? 100 : Number(to);
      if (!isFinite(a) || !isFinite(b) || a !== Math.floor(a) || b !== Math.floor(b) || a < 0 || b > 100 || a > b) {
        throw new Error("Give a chart range inside 0 to 100, starting number first.");
      }
      var rows = [];
      for (var i = a; i <= b; i++) rows.push(i + " — " + HindiNumbers.WORDS[i]);
      return rows.join("\n");
    }
  };

  /* ================= 6. Sanskrit Shloka Formatter ================= */
  var DEV_DIGITS = "०१२३४५६७८९";
  var Shloka = {
    toDevanagariDigits: function (input) {
      var s = String(input == null ? "" : input).trim();
      if (!/^\d+$/.test(s)) throw new Error("Enter digits only, like 2026, to convert them to Devanagari digits.");
      return s.split("").map(function (d) { return DEV_DIGITS.charAt(Number(d)); }).join("");
    },
    format: function (lines, verseNumber) {
      var arr;
      if (Array.isArray(lines)) arr = lines.map(function (l) { return String(l == null ? "" : l).trim(); }).filter(function (l) { return l !== ""; });
      else arr = String(lines == null ? "" : lines).split("\n").map(function (l) { return l.trim(); }).filter(function (l) { return l !== ""; });
      if (arr.length === 0) throw new Error("Enter at least one line of the shloka.");
      var hasNumber = verseNumber != null && String(verseNumber).trim() !== "";
      var digits = hasNumber ? Shloka.toDevanagariDigits(verseNumber) : null;
      var out = [];
      for (var i = 0; i < arr.length; i += 2) {
        if (i + 1 < arr.length) {
          out.push(arr[i] + " ।");
          out.push(arr[i + 1] + (hasNumber ? " ॥ " + digits + " ॥" : " ॥"));
        } else {
          out.push(arr[i] + " ॥");
        }
      }
      return { text: out.join("\n") };
    }
  };

  /* ================= 7. Regional Language Alphabet Chart Maker ================= */
  function vowelRow(s) { return s.split(" "); }
  var RegionalCharts = {
    CHARTS: {
      bengali: { name: "Bengali", vowels: vowelRow("অ আ ই ঈ উ ঊ ঋ এ ঐ ও ঔ") },
      gujarati: { name: "Gujarati", vowels: vowelRow("અ આ ઇ ઈ ઉ ઊ ઋ એ ઐ ઓ ઔ") },
      punjabi: { name: "Punjabi", vowels: vowelRow("ਅ ਆ ਇ ਈ ਉ ਊ ਏ ਐ ਓ ਔ") },
      tamil: { name: "Tamil", vowels: vowelRow("அ ஆ இ ஈ உ ஊ எ ஏ ஐ ஒ ஓ ஔ") },
      telugu: { name: "Telugu", vowels: vowelRow("అ ఆ ఇ ఈ ఉ ఊ ఋ ఎ ఏ ఐ ఒ ఓ ఔ") },
      kannada: { name: "Kannada", vowels: vowelRow("ಅ ಆ ಇ ಈ ಉ ಊ ಋ ಎ ಏ ಐ ಒ ಓ ಔ") },
      malayalam: { name: "Malayalam", vowels: vowelRow("അ ആ ഇ ഈ ഉ ഊ ഋ എ ഏ ഐ ഒ ഓ ഔ") }
    },
    chart: function (key) {
      var k = String(key == null ? "" : key).trim().toLowerCase();
      var entry = RegionalCharts.CHARTS[k];
      if (!entry) throw new Error("Choose one of the seven scripts: bengali, gujarati, punjabi, tamil, telugu, kannada or malayalam.");
      var text = entry.name + " — independent vowels (swar), " + entry.vowels.length + " letters\n" +
        entry.vowels.join("  ") + "\n" +
        "Count: " + entry.vowels.length + " vowels";
      return { name: entry.name, vowels: entry.vowels, text: text };
    }
  };

  /* ================= 8. Bilingual Vocabulary Card Maker ================= */
  function pairs(list) { return list.map(function (p) { return { en: p[0], hi: p[1] }; }); }
  var VocabCards = {
    SETS: {
      colours: pairs([["red", "लाल"], ["blue", "नीला"], ["green", "हरा"], ["yellow", "पीला"], ["black", "काला"], ["white", "सफ़ेद"], ["orange", "नारंगी"], ["pink", "गुलाबी"], ["brown", "भूरा"], ["purple", "बैंगनी"]]),
      animals: pairs([["dog", "कुत्ता"], ["cat", "बिल्ली"], ["cow", "गाय"], ["horse", "घोड़ा"], ["elephant", "हाथी"], ["lion", "शेर"], ["bird", "चिड़िया"], ["fish", "मछली"], ["goat", "बकरी"], ["monkey", "बंदर"]]),
      family: pairs([["mother", "माँ"], ["father", "पिता"], ["brother", "भाई"], ["sister", "बहन"], ["grandfather", "दादा"], ["grandmother", "दादी"], ["uncle", "चाचा"], ["aunt", "चाची"], ["friend", "दोस्त"], ["son", "बेटा"], ["daughter", "बेटी"]]),
      food: pairs([["water", "पानी"], ["milk", "दूध"], ["rice", "चावल"], ["bread", "रोटी"], ["fruit", "फल"], ["vegetable", "सब्ज़ी"], ["tea", "चाय"], ["sugar", "चीनी"], ["salt", "नमक"], ["egg", "अंडा"]])
    },
    makeCards: function (text) {
      var raw = String(text == null ? "" : text);
      var cards = [];
      raw.split("\n").forEach(function (line) {
        var t = line.trim();
        if (t === "") return;
        var cut = t.indexOf("=");
        if (cut === -1) cut = t.indexOf(":");
        if (cut === -1) return;
        var en = t.slice(0, cut).trim();
        var hi = t.slice(cut + 1).trim();
        if (en !== "" && hi !== "") cards.push({ en: en, hi: hi });
      });
      if (cards.length === 0) throw new Error("Add at least one word pair per line, like: dog = कुत्ता");
      var sheet = cards.map(function (c) { return "FRONT: " + c.en + "\nBACK: " + c.hi; }).join("\n\n");
      return { cards: cards, sheet: sheet };
    }
  };

  var SCHEME_NOTE = 'Scheme: vowels a aa i ee u oo e ai o au. Dental t th d dh n; retroflex T Th D Dh N with capital letters (ITRANS-style); sh = श, Sh = ष; conjuncts ksh (क्ष), tr (त्र), gy (ज्ञ), cch (च्छ); nukta letters q (क़), z (ज़), f (फ़) — but ph = फ. About fifty everyday words whose spelling a mechanical scheme gets wrong (krishna → कृष्ण, ladka → लड़का, accha → अच्छा, paani → पानी, bharat → भारत, mera → मेरा) are mapped whole-word. Still not covered: the vowel ऋ as a typed sound (write "ri" only inside the mapped words), and rare conjuncts beyond the four listed — for those, a full ITRANS/IME keyboard is the right tool.';

  /* ================= renders ================= */

  TK.register("english-to-hindi-transliteration-tool", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Hindi words in English letters</span><input type="text" class="f-in" value="namaste"></label>' +
      '<p class="note">' + TK.esc(SCHEME_NOTE) + '</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = transliterate(txt(wrap, "f-in"));
        out.innerHTML = statGrid([["In Devanagari", r.output], ["Characters passed through unchanged", r.skipped.length ? r.skipped.join(", ") : "none"]]) +
          working(["Type long vowels double: aa, ee and oo — raam becomes राम and hindee becomes हिन्दी.", "Two-letter sounds like kh, ch, sh and ng are read as one consonant; capitals T, D, N give the retroflex letters ट, ड, ण."]);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, transliterate);

  TK.register("roman-hindi-converter", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Hindi in Devanagari</span><input type="text" class="f-in" value="नमस्ते"></label>' +
      '<p class="note">This is the same scheme in reverse, read cluster by cluster: conjuncts (कृष्ण → krishna, ज्ञान → gyaan), nukta letters (ज़ → z, क़ → q, ड़ → d), anusvara (शांति → shaanti) and the inherent-vowel rules of spoken Hindi — a word-final inherent "a" is dropped (किताब → kitaab) and a word-final ा is written "a" (खाना → khaana), while ा elsewhere is "aa". Retroflexes use the dental spellings of this simple scheme (ट → t). Letters genuinely outside the scheme are reported below, never silently mixed into the output.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = toRoman(txt(wrap, "f-in"));
        out.innerHTML = statGrid([["In Roman letters", r.output], ["Characters passed through unchanged", r.skipped.length ? r.skipped.join(", ") : "none"]]) +
          working(["A consonant letter with no matra and no halant carries the inherent a — except at the end of a word, where spoken Hindi drops it, so किताब reads back as kitaab."]);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, toRoman);

  TK.register("hindi-typing-practice-sheet", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Level</span><select class="f-level"><option value="words" selected>Words</option><option value="phrases">Phrases</option><option value="sentences">Sentences</option></select></label>' +
      '<p class="note">Graded practice lines — single words first, then phrases, then full sentences — each with its Roman Hindi reading. This built-in list covers ' + TypingPractice.LINES.length + ' lines.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = TypingPractice.make(wrap.querySelector(".f-level").value);
        out.innerHTML = statGrid([["Lines at this level", r.lines.length]]) + preBlock(r.sheet);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, TypingPractice);

  TK.register("devanagari-character-chart-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<p class="note">The full varnamala: 13 vowels with their matras, all 33 consonants in varnamala order, and the 10 Hindi digits. The retroflex row (ट ठ ड ढ ण) shares its plain Roman spellings with the dental row — the note on those rows says "retroflex" so you know they are different letters.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    out.innerHTML = statGrid([["Vowels", DevChart.VOWELS.length], ["Consonants", DevChart.CONSONANTS.length], ["Digits", DevChart.DIGITS.length]]) + preBlock(DevChart.chart());
  }, DevChart);

  TK.register("number-words-in-hindi-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Number (0 to 100)</span><input type="number" class="f-n" value="21" step="1" min="0" max="100"></label>' +
      '<label class="fld"><span>Chart from</span><input type="number" class="f-from" value="1" step="1" min="0" max="100"></label>' +
      '<label class="fld"><span>Chart to</span><input type="number" class="f-to" value="10" step="1" min="0" max="100"></label>' +
      '<p class="note">Hindi counting words are not built from tens the way English ones are — each number from 0 to 100 has its own word, so this tool uses the standard school counting table of 101 words, shown exactly as taught.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = HindiNumbers.inHindi(parseFloat(wrap.querySelector(".f-n").value));
        var chartText = HindiNumbers.chart(parseFloat(wrap.querySelector(".f-from").value), parseFloat(wrap.querySelector(".f-to").value));
        out.innerHTML = statGrid([["Number", r.n], ["In Hindi words", r.word]]) + "<p><strong>Counting chart</strong></p>" + preBlock(chartText);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, HindiNumbers);

  TK.register("sanskrit-shloka-formatter", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Shloka lines (one half-verse per line)</span><textarea class="f-lines" rows="4">कर्मण्येवाधिकारस्ते मा फलेषु कदाचन\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि</textarea></label>' +
      '<label class="fld"><span>Verse number (optional)</span><input type="number" class="f-num" value="1" step="1" min="1"></label>' +
      '<p class="note">Pairs of lines form a verse: a single daṇḍa (।) after the first half-verse and a double daṇḍa (॥) at the end, with the verse number in Devanagari digits when you give one. This tool formats only — no translation or meaning is offered.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var numRaw = wrap.querySelector(".f-num").value.trim();
        var r = Shloka.format(txt(wrap, "f-lines"), numRaw === "" ? null : Number(numRaw));
        out.innerHTML = "<p><strong>Formatted shloka</strong></p>" + preBlock(r.text);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, Shloka);

  TK.register("regional-language-alphabet-chart-maker", function (root) {
    var opts = Object.keys(RegionalCharts.CHARTS).map(function (k) {
      return '<option value="' + k + '">' + TK.esc(RegionalCharts.CHARTS[k].name) + "</option>";
    }).join("");
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Script</span><select class="f-script">' + opts + '</select></label>' +
      '<p class="note">Honest scope: for the regional scripts this chart covers the independent vowels — the part learners meet first; Devanagari is shown in full in the Devanagari Character Chart Maker. Consonant rows for the regional scripts are not included.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = RegionalCharts.chart(wrap.querySelector(".f-script").value);
        out.innerHTML = statGrid([["Script", r.name], ["Independent vowels", r.vowels.length]]) + preBlock(r.text) +
          "<p><strong>Devanagari, in full, for comparison</strong></p>" + preBlock(DevChart.chart());
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, RegionalCharts);

  TK.register("bilingual-vocabulary-card-maker", function (root) {
    var setOpts = '<option value="">My own word pairs</option>' + Object.keys(VocabCards.SETS).map(function (k) {
      return '<option value="' + k + '">' + k.charAt(0).toUpperCase() + k.slice(1) + " (built-in set, " + VocabCards.SETS[k].length + " pairs)</option>";
    }).join("");
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Built-in set (choosing one fills the box below)</span><select class="f-set">' + setOpts + '</select></label>' +
      '<label class="fld"><span>Word pairs — one per line, English = Hindi</span><textarea class="f-pairs" rows="4">Dog = कुत्ता\nCat = बिल्ली</textarea></label>' +
      '<p class="note">Built-in sets: colours, animals, family and food. Note: दादा and दादी are the paternal grandparents — the words school lists usually teach first.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wrap.querySelector(".f-set").addEventListener("change", function () {
      var k = wrap.querySelector(".f-set").value;
      if (k && VocabCards.SETS[k]) {
        wrap.querySelector(".f-pairs").value = VocabCards.SETS[k].map(function (c) { return c.en + " = " + c.hi; }).join("\n");
      }
      update();
    });
    function update() {
      try {
        var r = VocabCards.makeCards(txt(wrap, "f-pairs"));
        out.innerHTML = statGrid([["Cards", r.cards.length]]) + "<p><strong>Cards — print and cut along the blank lines</strong></p>" + preBlock(r.sheet);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, VocabCards);
})();
