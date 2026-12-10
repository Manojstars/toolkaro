// ToolKaro Batch 10 — Language & Writing, Cluster C: Language learning.
// All logic is pure and deterministic, exposed as the third argument to
// TK.register so tests can call it without driving the UI. Original code.
// Worksheet makers keep the answer key in a separate string that starts
// with "ANSWER KEY"; the worksheet itself never contains the answers.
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
  function mulberry32(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(arr, rng) {
    var out = arr.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }
  function clampCount(count, max) {
    var c = count == null ? Math.min(10, max) : Number(count);
    if (!isFinite(c)) throw new Error("Enter how many questions you want.");
    c = Math.floor(c);
    if (c < 1) c = 1;
    if (c > max) c = max;
    return c;
  }
  // Sample `count` items from a bank with a seeded shuffle.
  function sampleBank(bank, seed, count) {
    var rng = mulberry32(seed == null ? 42 : Number(seed));
    var c = clampCount(count, bank.length);
    return shuffled(bank, rng).slice(0, c);
  }
  // Build {questions, worksheet, answerKey} from sampled items.
  function buildSheet(items, lineFn, keyFn) {
    var worksheet = items.map(function (it, i) { return (i + 1) + ". " + lineFn(it, i); }).join("\n");
    var answerKey = "ANSWER KEY\n" + items.map(function (it, i) { return (i + 1) + ". " + keyFn(it, i); }).join("\n");
    return { questions: items, worksheet: worksheet, answerKey: answerKey };
  }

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
  function sheetHtml(r) {
    return "<p><strong>Worksheet</strong></p><pre>" + TK.esc(r.worksheet) + "</pre>" +
      "<p><strong>Answer key — for the teacher or parent</strong></p><pre>" + TK.esc(r.answerKey) + "</pre>";
  }
  function seedCountFields(countVal) {
    return '<label class="fld"><span>Seed (same seed = same worksheet)</span><input type="number" class="f-seed" value="42" step="1"></label>' +
      '<label class="fld"><span>Questions</span><input type="number" class="f-count" value="' + countVal + '" step="1" min="1"></label>';
  }

  /* ================= 1. Verb Conjugation Table Maker ================= */
  var IRREGULAR = {
    go: ["went", "gone"], eat: ["ate", "eaten"], write: ["wrote", "written"],
    see: ["saw", "seen"], take: ["took", "taken"], come: ["came", "come"],
    run: ["ran", "run"], give: ["gave", "given"], speak: ["spoke", "spoken"],
    break: ["broke", "broken"], choose: ["chose", "chosen"], drive: ["drove", "driven"],
    sing: ["sang", "sung"], swim: ["swam", "swum"], begin: ["began", "begun"],
    drink: ["drank", "drunk"], teach: ["taught", "taught"], catch: ["caught", "caught"],
    buy: ["bought", "bought"], bring: ["brought", "brought"], think: ["thought", "thought"],
    sell: ["sold", "sold"], tell: ["told", "told"], say: ["said", "said"],
    pay: ["paid", "paid"], make: ["made", "made"], find: ["found", "found"],
    leave: ["left", "left"], keep: ["kept", "kept"], feel: ["felt", "felt"],
    meet: ["met", "met"], sit: ["sat", "sat"], stand: ["stood", "stood"],
    win: ["won", "won"], lose: ["lost", "lost"], grow: ["grew", "grown"],
    draw: ["drew", "drawn"], fly: ["flew", "flown"], know: ["knew", "known"],
    throw: ["threw", "thrown"], read: ["read", "read"], cut: ["cut", "cut"],
    put: ["put", "put"], hit: ["hit", "hit"], set: ["set", "set"],
    get: ["got", "got"], be: ["was", "been"], do: ["did", "done"], have: ["had", "had"],
    forget: ["forgot", "forgotten"]
  };
  var EXTRA_DOUBLE = { begin: true };
  // Multi-syllable verbs whose FINAL syllable is stressed double the final
  // consonant before -ed/-ing (audit rebuild — the old engine produced
  // "occured", "refered", "admited", "controled"…). Verbs stressed on an
  // earlier syllable (visit, offer, listen) are deliberately NOT here.
  var STRESS_DOUBLE = {};
  ("occur refer admit permit prefer submit commit omit regret control patrol compel expel rebel equip acquit allot deter infer transfer confer defer abhor recur concur incur refuel repel propel enrol fulfill forget")
    .split(" ").forEach(function (w) { STRESS_DOUBLE[w] = true; });
  function doublesFinal(v) {
    if (EXTRA_DOUBLE[v] || STRESS_DOUBLE[v]) return true;
    // One vowel only, ending consonant-vowel-consonant (final not w/x/y).
    // "qu" counts as one consonant unit, so quiz -> quizzed/quizzing.
    var t = v.replace(/qu/g, "q");
    return (t.match(/[aeiou]/g) || []).length === 1 && /^[^aeiou]*[aeiou][^aeiouwx y]$/.test(t);
  }
  // Verbs ending in -c insert a k before -ed/-ing: panic -> panicked.
  function ckForm(v, suffix) { return v + "k" + suffix; }
  function regularPast(v) {
    if (/c$/.test(v)) return ckForm(v, "ed");
    if (/e$/.test(v)) return v + "d";
    if (/[^aeiou]y$/.test(v)) return v.slice(0, -1) + "ied";
    if (/[aeiou]y$/.test(v)) return v + "ed";
    if (doublesFinal(v)) return v + v.charAt(v.length - 1) + "ed";
    return v + "ed";
  }
  function thirdPersonOf(v) {
    if (v === "be") return "is";
    if (v === "have") return "has";
    if (v === "do") return "does";
    if (doublesFinal(v) && /(z|s|x)$/.test(v)) return v + v.charAt(v.length - 1) + "es";
    if (/(s|x|z|ch|sh|o)$/.test(v)) return v + "es";
    if (/[^aeiou]y$/.test(v)) return v.slice(0, -1) + "ies";
    return v + "s";
  }
  function ingOf(v) {
    if (v === "be") return "being";
    // dye -> dyeing (NOT "dying", which is die); eye/hoe/toe keep the e too.
    if (v === "dye" || v === "eye" || /(oe|ye)$/.test(v)) return v + "ing";
    if (/ie$/.test(v)) return v.slice(0, -2) + "ying";
    if (/c$/.test(v)) return ckForm(v, "ing");
    if (/e$/.test(v) && !/ee$/.test(v)) return v.slice(0, -1) + "ing";
    if (doublesFinal(v)) return v + v.charAt(v.length - 1) + "ing";
    return v + "ing";
  }
  function conjugate(verb) {
    var v = String(verb == null ? "" : verb).trim().toLowerCase();
    if (v === "") throw new Error("Type a verb first, like go, play or carry.");
    if (!/^[a-z]+$/.test(v)) throw new Error("Use letters only for the verb — no spaces or numbers.");
    var irr = IRREGULAR[v];
    return {
      verb: v, base: v,
      past: irr ? irr[0] : regularPast(v),
      pastParticiple: irr ? irr[1] : regularPast(v),
      presentParticiple: ingOf(v),
      thirdPerson: thirdPersonOf(v),
      regular: !irr
    };
  }

  TK.register("verb-conjugation-table-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Verb (base form)</span><input type="text" class="f-verb" value="go"></label>' +
      '<p class="note">Regular rules: past and past participle add -ed; a verb ending in silent e adds only -d (dance → danced); consonant + y becomes -ied (carry → carried) but vowel + y just adds -ed (play → played); a short verb ending in one vowel + one consonant doubles the consonant (stop → stopped, plan → planned), and so does a longer verb whose LAST syllable is stressed (occur → occurred, refer → referred, admit → admitted, control → controlled) — but not one stressed earlier (visit → visited). Verbs ending in -c add a k first (panic → panicked, picnic → picnicked). Watch dye → dyeing (die → dying is a different word). He/she form: add -s, or -es after s, x, z, ch, sh (watch → watches), and consonant + y becomes -ies (carry → carries). -ing form: add -ing, drop a silent final e (make → making) but keep it after "ee" (agree → agreeing), double the final consonant as for the past (stop → stopping), and -ie becomes -ying (lie → lying). The built-in irregular list covers ' + Object.keys(IRREGULAR).length + ' verbs. Note: the past participle of "get" is shown as "got", the form taught in Indian schools.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = conjugate(txt(wrap, "f-verb"));
        out.innerHTML = statGrid([["Base form", r.base], ["Past simple", r.past], ["Past participle", r.pastParticiple], ["-ing form", r.presentParticiple], ["He/she form", r.thirdPerson], ["Type", r.regular ? "Regular" : "Irregular"]]);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, conjugate);

  /* ================= 2. Tense Practice Worksheet ================= */
  var TenseBank = [
    { prompt: "She ___ to school yesterday.", verb: "go", tense: "Past simple", answer: "went" },
    { prompt: "He ___ a letter last night.", verb: "write", tense: "Past simple", answer: "wrote" },
    { prompt: "They ___ the race last year.", verb: "win", tense: "Past simple", answer: "won" },
    { prompt: "The cat ___ all the milk.", verb: "drink", tense: "Past simple", answer: "drank" },
    { prompt: "They ___ cricket every Sunday.", verb: "play", tense: "Present simple", answer: "play" },
    { prompt: "She ___ in a bank.", verb: "work", tense: "Present simple", answer: "works" },
    { prompt: "The sun ___ in the east.", verb: "rise", tense: "Present simple", answer: "rises" },
    { prompt: "He ___ his teeth twice a day.", verb: "brush", tense: "Present simple", answer: "brushes" },
    { prompt: "Look! The baby ___ now.", verb: "cry", tense: "Present continuous", answer: "is crying" },
    { prompt: "I ___ my homework at the moment.", verb: "do", tense: "Present continuous", answer: "am doing" },
    { prompt: "They ___ in the garden right now.", verb: "play", tense: "Present continuous", answer: "are playing" },
    { prompt: "She ___ a song now.", verb: "sing", tense: "Present continuous", answer: "is singing" },
    { prompt: "We ___ dinner when the bell rang.", verb: "eat", tense: "Past continuous", answer: "were eating" },
    { prompt: "He ___ at 9 pm last night.", verb: "sleep", tense: "Past continuous", answer: "was sleeping" },
    { prompt: "The children ___ in the park at noon.", verb: "play", tense: "Past continuous", answer: "were playing" },
    { prompt: "It ___ all day yesterday.", verb: "snow", tense: "Past continuous", answer: "was snowing" },
    { prompt: "We ___ our homework already.", verb: "finish", tense: "Present perfect", answer: "have finished" },
    { prompt: "She ___ her keys.", verb: "lose", tense: "Present perfect", answer: "has lost" },
    { prompt: "I ___ this film twice.", verb: "see", tense: "Present perfect", answer: "have seen" },
    { prompt: "They ___ in Delhi since 2015.", verb: "live", tense: "Present perfect", answer: "have lived" },
    { prompt: "I ___ you soon.", verb: "call", tense: "Future (will)", answer: "will call" },
    { prompt: "She ___ fifteen next month.", verb: "be", tense: "Future (will)", answer: "will be" },
    { prompt: "They ___ us at the station.", verb: "meet", tense: "Future (will)", answer: "will meet" },
    { prompt: "It ___ tomorrow, said the weather report.", verb: "rain", tense: "Future (will)", answer: "will rain" }
  ];
  var TenseTool = {
    BANK: TenseBank,
    make: function (seed, count) {
      var items = sampleBank(TenseBank, seed, count);
      return buildSheet(items,
        function (it) { return it.prompt + " (verb: " + it.verb + " — use " + it.tense + ")"; },
        function (it) { return it.answer; });
    }
  };

  TK.register("tense-practice-worksheet", function (root) {
    var wrap = TK.el('<div>' + seedCountFields(10) +
      '<p class="note">The worksheet bank has ' + TenseBank.length + ' sentences across six tenses: Past simple, Present simple, Present continuous, Past continuous, Present perfect and Future (will). The worksheet never shows the answers — they are only in the answer key below it.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try { out.innerHTML = sheetHtml(TenseTool.make(val(wrap, "f-seed"), val(wrap, "f-count"))); }
      catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, TenseTool);

  /* ================= 3. Articles Practice Worksheet ================= */
  var SILENT_H = ["hour", "honest", "honour", "heir"];
  var YOO_PREFIXES = ["uni", "use", "usu", "one", "once", "eur", "eu", "ewe"];
  // Letters whose NAMES start with a vowel sound (ay, ee, ef, aitch, eye,
  // el, em, en, ar, es, ex) — initialisms starting with them take "an":
  // an MBA (em…), an X-ray (ex…), an FIR (ef…), an LED display is the
  // exception class only when the letters are spelled out.
  var AN_LETTER = { a: 1, e: 1, f: 1, h: 1, i: 1, l: 1, m: 1, n: 1, r: 1, s: 1, x: 1 };
  // Common initialisms usually typed in lower case in school work.
  var SPELL_OUT = { mba: 1, "x-ray": 1, xray: 1, mri: 1, fbi: 1, nba: 1, hiv: 1, ssc: 1, hsc: 1, fir: 1 };
  function articleFor(word) {
    var raw = String(word == null ? "" : word).trim().split(/\s+/)[0] || "";
    var w = raw.toLowerCase();
    if (!w) throw new Error("Type a word first, like apple, hour or university.");
    var i;
    // Initialisms are pronounced letter by letter, so the article follows
    // the sound of the FIRST LETTER'S NAME: an MBA, an X-ray, a PhD.
    var isCaps = /^[A-Z][A-Z0-9-]*$/.test(raw) && /[A-Z]/.test(raw) && raw.length >= 2 && raw === raw.toUpperCase();
    if (isCaps || SPELL_OUT[w]) return AN_LETTER[w.charAt(0)] ? "an" : "a";
    for (i = 0; i < SILENT_H.length; i++) if (w.indexOf(SILENT_H[i]) === 0) return "an";
    for (i = 0; i < YOO_PREFIXES.length; i++) if (w.indexOf(YOO_PREFIXES[i]) === 0) return "a";
    return "aeiou".indexOf(w.charAt(0)) !== -1 ? "an" : "a";
  }
  var ArticlesBank = [
    { prompt: "She is ___ honest girl.", answer: "an", note: "honest starts with a silent h, so it sounds like a vowel." },
    { prompt: "___ sun rises in the east.", answer: "the", note: "There is only one sun, so we use the." },
    { prompt: "He plays ___ cricket.", answer: "no article", note: "Games and sports take no article." },
    { prompt: "I saw ___ elephant at the zoo.", answer: "an", note: "elephant starts with a vowel sound." },
    { prompt: "She has ___ umbrella.", answer: "an", note: "umbrella starts with a vowel sound." },
    { prompt: "He is ___ university student.", answer: "a", note: "university starts with a 'yoo' sound, so it takes a." },
    { prompt: "We waited for ___ hour.", answer: "an", note: "hour starts with a silent h." },
    { prompt: "___ Ganga is a holy river.", answer: "the", note: "Names of rivers take the." },
    { prompt: "She wants to be ___ doctor.", answer: "a", note: "doctor starts with a consonant sound." },
    { prompt: "He gave me ___ book yesterday.", answer: "a", note: "One book, mentioned for the first time." },
    { prompt: "___ moon looks bright tonight.", answer: "the", note: "There is only one moon in our sky." },
    { prompt: "I eat ___ apple every day.", answer: "an", note: "apple starts with a vowel sound." },
    { prompt: "She plays ___ piano very well.", answer: "the", note: "Musical instruments usually take the in school grammar." },
    { prompt: "It was ___ honour to meet her.", answer: "an", note: "honour starts with a silent h." },
    { prompt: "We stayed in ___ hotel near the beach.", answer: "a", note: "One hotel, mentioned for the first time." },
    { prompt: "___ Himalayas are in the north of India.", answer: "the", note: "Mountain ranges take the." },
    { prompt: "She does not eat ___ meat.", answer: "no article", note: "Food in general takes no article." },
    { prompt: "He goes to ___ school by bus.", answer: "no article", note: "He goes as a student, so school takes no article." },
    { prompt: "I need ___ pen to write.", answer: "a", note: "pen starts with a consonant sound." },
    { prompt: "___ water in this well is clean.", answer: "the", note: "A particular water — the water in this well." },
    { prompt: "He is ___ European traveller.", answer: "a", note: "European starts with a 'yoo' sound, so it takes a." },
    { prompt: "It is ___ one-way street.", answer: "a", note: "one starts with a 'w' sound, so it takes a." }
  ];
  var ArticlesTool = {
    articleFor: articleFor,
    BANK: ArticlesBank,
    make: function (seed, count) {
      var items = sampleBank(ArticlesBank, seed, count);
      return buildSheet(items,
        function (it) { return it.prompt + " (fill in: a / an / the / no article)"; },
        function (it) { return it.answer + (it.note ? " — " + it.note : ""); });
    }
  };

  TK.register("articles-practice-worksheet", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Check a word (a or an?)</span><input type="text" class="f-word" value="hour"></label>' +
      seedCountFields(10) +
      '<p class="note">Rule: choose a or an by SOUND, not by spelling. Use "an" before a vowel sound. Words with a silent h take "an": hour, honest, honour, heir. Words that start with a "yoo" sound take "a": university, unicorn, uniform, united, unique, one, once, European — and eu- words like eulogy (a eulogy). Initialisms are read letter by letter, so the article follows the name of the first letter: an MBA (em), an X-ray (ex), an FIR (ef), but a PhD (pee), a USB stick (yoo). Use "the" for a particular person or thing, or the only one of its kind (the sun, the Ganga). Some words take no article at all — games (cricket), meals and food in general, and school or hospital when you go there as a student or patient. The worksheet bank has ' + ArticlesBank.length + ' sentences.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var w = txt(wrap, "f-word").trim();
        var head = w ? statGrid([["Word", w], ["Use", articleFor(w)]]) : "";
        out.innerHTML = head + sheetHtml(ArticlesTool.make(val(wrap, "f-seed"), val(wrap, "f-count")));
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, ArticlesTool);

  /* ================= 4. Prepositions Practice Worksheet ================= */
  var PREP_POOL = ["in", "on", "at", "by", "for", "with", "from", "under", "over", "between", "after", "before"];
  var PrepBank = [
    { prompt: "She was born ___ 2015.", answer: "in" },
    { prompt: "The train leaves ___ 6 o'clock.", answer: "at" },
    { prompt: "He travelled ___ bus.", answer: "by" },
    { prompt: "The cat is hiding ___ the bed.", answer: "under" },
    { prompt: "We have a holiday ___ Sunday.", answer: "on" },
    { prompt: "This gift is ___ you.", answer: "for" },
    { prompt: "The book is ___ the table.", answer: "on" },
    { prompt: "He sat ___ Ram and Shyam.", answer: "between" },
    { prompt: "We go to school ___ foot.", answer: "on" },
    { prompt: "The shop opens ___ 9 in the morning.", answer: "at" },
    { prompt: "The bird flew ___ the trees.", answer: "over" },
    { prompt: "I will come ___ lunch.", answer: "after" },
    { prompt: "Please come ___ 5 pm.", answer: "before" },
    { prompt: "She came ___ Delhi yesterday.", answer: "from" },
    { prompt: "He is suffering ___ fever.", answer: "from" },
    { prompt: "Write your name ___ a pen.", answer: "with" },
    { prompt: "The keys are ___ my pocket.", answer: "in" },
    { prompt: "We have lunch ___ noon.", answer: "at" },
    { prompt: "The picture hangs ___ the wall.", answer: "on" },
    { prompt: "He divided the sweets ___ the two brothers.", answer: "between" },
    { prompt: "Dinner is ready ___ an hour.", answer: "in" },
    { prompt: "She waited ___ me at the gate.", answer: "for" }
  ];
  var PrepTool = {
    BANK: PrepBank,
    make: function (seed, count) {
      var rng = mulberry32(seed == null ? 42 : Number(seed));
      var c = clampCount(count, PrepBank.length);
      var items = shuffled(PrepBank, rng).slice(0, c);
      var questions = items.map(function (it) {
        var others = shuffled(PREP_POOL.filter(function (p) { return p !== it.answer; }), rng).slice(0, 2);
        var options = shuffled([it.answer].concat(others), rng);
        return { prompt: it.prompt, options: options, answerIndex: options.indexOf(it.answer) };
      });
      var letters = ["A", "B", "C"];
      var worksheet = questions.map(function (q, i) {
        return (i + 1) + ". " + q.prompt + "\n   " + q.options.map(function (o, j) { return letters[j] + ". " + o; }).join("   ");
      }).join("\n");
      var answerKey = "ANSWER KEY\n" + questions.map(function (q, i) {
        return (i + 1) + ". " + letters[q.answerIndex] + " — " + q.options[q.answerIndex];
      }).join("\n");
      return { questions: questions, worksheet: worksheet, answerKey: answerKey };
    }
  };

  TK.register("prepositions-practice-worksheet", function (root) {
    var wrap = TK.el('<div>' + seedCountFields(10) +
      '<p class="note">Quick rules: "in" for years, months and parts of the day; "on" for days and dates; "at" for clock times; "by" for how you travel (by bus, by train); "on foot" is the exception. The bank has ' + PrepBank.length + ' sentences, each with one clearly correct school answer; every question offers three prepositions to choose from.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try { out.innerHTML = sheetHtml(PrepTool.make(val(wrap, "f-seed"), val(wrap, "f-count"))); }
      catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, PrepTool);

  /* ================= 5. Singular Plural Practice Maker ================= */
  var PLURAL_IRREGULAR = {
    child: "children", man: "men", woman: "women", tooth: "teeth", foot: "feet",
    mouse: "mice", goose: "geese", person: "people", ox: "oxen",
    sheep: "sheep", deer: "deer", fish: "fish", aircraft: "aircraft", series: "series",
    phenomenon: "phenomena", criterion: "criteria", cactus: "cacti", fungus: "fungi",
    quiz: "quizzes", bacterium: "bacteria", curriculum: "curricula", nucleus: "nuclei",
    datum: "data", syllabus: "syllabi", analysis: "analyses", crisis: "crises"
  };
  var PLURAL_VES = ["knife", "wife", "life", "leaf", "wolf", "loaf", "half", "calf", "shelf", "thief", "self", "elf"];
  var PLURAL_O_ES = ["potato", "tomato", "hero", "echo", "torpedo", "mango", "volcano"];
  function pluralOf(noun) {
    var n = String(noun == null ? "" : noun).trim().toLowerCase();
    if (!n) throw new Error("Type a noun first, like baby, box or child.");
    if (Object.prototype.hasOwnProperty.call(PLURAL_IRREGULAR, n)) return PLURAL_IRREGULAR[n];
    // Greek -sis words change -sis to -ses: analysis -> analyses,
    // crisis -> crises, thesis -> theses, diagnosis -> diagnoses.
    if (/sis$/.test(n)) return n.slice(0, -3) + "ses";
    if (PLURAL_VES.indexOf(n) !== -1) return n.replace(/fe?$/, "ves");
    if (PLURAL_O_ES.indexOf(n) !== -1) return n + "es";
    if (/[^aeiou]y$/.test(n)) return n.slice(0, -1) + "ies";
    if (/(s|x|z|ch|sh)$/.test(n)) return n + "es";
    return n + "s";
  }
  var NOUNS = ["baby", "box", "child", "knife", "sheep", "day", "roof", "potato", "church", "bus",
    "class", "fox", "dish", "watch", "toy", "boy", "key", "city", "story", "family",
    "leaf", "wolf", "half", "tooth", "foot", "man", "woman", "mouse", "goose", "person",
    "deer", "fish", "photo", "radio", "hero", "tomato", "mango", "bench", "glass", "brush",
    "ox", "wife", "life", "shelf", "volcano"];
  var PluralTool = {
    plural: pluralOf,
    NOUNS: NOUNS,
    make: function (seed, count) {
      var items = sampleBank(NOUNS, seed, count);
      var r = buildSheet(items,
        function (n) { return n; },
        function (n) { return pluralOf(n); });
      r.worksheet = "Write the plural of:\n" + r.worksheet;
      return r;
    }
  };

  TK.register("singular-plural-practice-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Check one noun</span><input type="text" class="f-noun" value="knife"></label>' +
      seedCountFields(10) +
      '<p class="note">Plural rules, in the order this tool uses them: (1) irregular plurals — child → children, man → men, tooth → teeth, mouse → mice, person → people; sheep, deer, fish, aircraft and series do not change. (2) -f or -fe becomes -ves only for a fixed list (knife, wife, life, leaf, wolf, loaf, half, calf, shelf, thief, self, elf) — other f-words just add -s (roof → roofs, chief → chiefs). (3) These o-words add -es: potato, tomato, hero, echo, torpedo, mango, volcano — other o-words add -s (photo → photos). (4) Consonant + y becomes -ies (baby → babies); vowel + y adds -s (day → days). (5) Words ending in s, x, z, ch or sh add -es (box → boxes). (6) Greek -sis words change to -ses (analysis → analyses, crisis → crises), and a small learned list changes its ending: phenomenon → phenomena, criterion → criteria, cactus → cacti, fungus → fungi, quiz → quizzes. (7) Everything else adds -s. The worksheet word list has ' + NOUNS.length + ' nouns.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var n = txt(wrap, "f-noun").trim();
        var head = n ? statGrid([["Singular", n], ["Plural", pluralOf(n)]]) : "";
        out.innerHTML = head + sheetHtml(PluralTool.make(val(wrap, "f-seed"), val(wrap, "f-count")));
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, PluralTool);

  /* ================= 6. Gender Nouns Practice Maker ================= */
  var GENDER_PAIRS = [
    ["actor", "actress"], ["king", "queen"], ["father", "mother"], ["brother", "sister"],
    ["uncle", "aunt"], ["hero", "heroine"], ["prince", "princess"], ["tiger", "tigress"],
    ["lion", "lioness"], ["host", "hostess"], ["nephew", "niece"], ["husband", "wife"],
    ["son", "daughter"], ["boy", "girl"], ["man", "woman"], ["grandfather", "grandmother"],
    ["waiter", "waitress"], ["emperor", "empress"], ["duke", "duchess"], ["god", "goddess"],
    ["poet", "poetess"], ["author", "authoress"], ["heir", "heiress"], ["master", "mistress"],
    ["monk", "nun"], ["bridegroom", "bride"], ["widower", "widow"], ["sir", "madam"],
    ["lord", "lady"], ["gentleman", "lady"], ["cock", "hen"], ["bull", "cow"],
    ["horse", "mare"], ["drake", "duck"], ["ram", "ewe"], ["peacock", "peahen"], ["stag", "doe"]
  ].map(function (p) { return { masculine: p[0], feminine: p[1] }; });
  var GenderTool = {
    PAIRS: GENDER_PAIRS,
    pair: function (word) {
      var w = String(word == null ? "" : word).trim().toLowerCase();
      for (var i = 0; i < GENDER_PAIRS.length; i++) {
        if (GENDER_PAIRS[i].masculine === w || GENDER_PAIRS[i].feminine === w) {
          return { found: true, masculine: GENDER_PAIRS[i].masculine, feminine: GENDER_PAIRS[i].feminine };
        }
      }
      return { found: false, masculine: null, feminine: null };
    },
    make: function (seed, count) {
      var items = sampleBank(GENDER_PAIRS, seed, count);
      var r = buildSheet(items,
        function (p) { return "Give the feminine of: " + p.masculine; },
        function (p) { return p.feminine; });
      r.worksheet = "Masculine and feminine nouns\n" + r.worksheet;
      return r;
    }
  };

  TK.register("gender-nouns-practice-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Look up a word</span><input type="text" class="f-word" value="actor"></label>' +
      seedCountFields(10) +
      '<p class="note">This tool teaches the traditional masculine–feminine pairs that school exams still ask for — ' + GENDER_PAIRS.length + ' pairs. Note: many modern writers prefer neutral words — actor, author, poet, server — for everyone, and you will see those more and more in new books.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var w = txt(wrap, "f-word").trim();
        var p = GenderTool.pair(w);
        var head = w ? (p.found
          ? statGrid([["Masculine", p.masculine], ["Feminine", p.feminine]])
          : '<p class="err">⚠ "' + TK.esc(w) + '" is not in the built-in list of ' + GENDER_PAIRS.length + ' pairs.</p>') : "";
        out.innerHTML = head + sheetHtml(GenderTool.make(val(wrap, "f-seed"), val(wrap, "f-count")));
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, GenderTool);

  /* ================= 7. Direct Indirect Speech Worksheet ================= */
  var SpeechBank = [
    { direct: "Ram said, \"I am busy today.\"", indirect: "Ram said that he was busy that day.", rule: "am → was; today → that day" },
    { direct: "Sita said, \"I will come tomorrow.\"", indirect: "Sita said that she would come the next day.", rule: "will → would; tomorrow → the next day" },
    { direct: "The teacher said, \"The earth revolves around the sun.\"", indirect: "The teacher said that the earth revolves around the sun.", rule: "Universal truths do not backshift." },
    { direct: "He said, \"I have finished my work.\"", indirect: "He said that he had finished his work.", rule: "have finished → had finished (present perfect → past perfect)" },
    { direct: "Asha said, \"I am happy.\"", indirect: "Asha said that she was happy.", rule: "am → was" },
    { direct: "Ravi said, \"I can swim.\"", indirect: "Ravi said that he could swim.", rule: "can → could" },
    { direct: "Meena said, \"I bought a cycle yesterday.\"", indirect: "Meena said that she had bought a cycle the day before.", rule: "bought → had bought; yesterday → the day before" },
    { direct: "He said, \"I am reading this book.\"", indirect: "He said that he was reading that book.", rule: "am reading → was reading; this → that" },
    { direct: "Kiran said, \"I will visit my grandmother tomorrow.\"", indirect: "Kiran said that she would visit her grandmother the next day.", rule: "will → would; tomorrow → the next day" },
    { direct: "She said, \"I have lost my pen.\"", indirect: "She said that she had lost her pen.", rule: "have lost → had lost" },
    { direct: "Tom said, \"I was ill yesterday.\"", indirect: "Tom said that he had been ill the day before.", rule: "was → had been; yesterday → the day before" },
    { direct: "The nurse said, \"The baby is sleeping.\"", indirect: "The nurse said that the baby was sleeping.", rule: "is sleeping → was sleeping" },
    { direct: "Rahul said, \"I play cricket daily.\"", indirect: "Rahul said that he plays cricket daily.", rule: "Habits do not backshift." },
    { direct: "Mother said, \"I am cooking now.\"", indirect: "Mother said that she was cooking then.", rule: "am cooking → was cooking; now → then" },
    { direct: "He said, \"I came here yesterday.\"", indirect: "He said that he had come there the day before.", rule: "came → had come; here → there; yesterday → the day before" },
    { direct: "Anita said, \"My school reopens today.\"", indirect: "Anita said that her school reopened that day.", rule: "today → that day" }
  ];
  var SpeechTool = {
    BANK: SpeechBank,
    make: function (seed, count) {
      var items = sampleBank(SpeechBank, seed, count);
      return buildSheet(items,
        function (it) { return "Change into indirect speech: " + it.direct; },
        function (it) { return it.indirect + (it.rule ? " (" + it.rule + ")" : ""); });
    }
  };

  TK.register("direct-indirect-speech-worksheet", function (root) {
    var wrap = TK.el('<div>' + seedCountFields(8) +
      '<p class="note">Main rules: when the reporting verb is in the past, backshift the tense — is/am → was, are → were, will → would, can → could, present perfect → past perfect. Time and place words change too: today → that day, tomorrow → the next day, yesterday → the day before, here → there, this → that, now → then. Universal truths and habits do not change: "The earth revolves around the sun" stays in the present tense. The bank has ' + SpeechBank.length + ' model sentences.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try { out.innerHTML = sheetHtml(SpeechTool.make(val(wrap, "f-seed"), val(wrap, "f-count"))); }
      catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, SpeechTool);

  /* ================= 8. Active Passive Voice Worksheet ================= */
  var VoiceBank = [
    { active: "The teacher praised the students.", passive: "The students were praised by the teacher.", tense: "Past simple" },
    { active: "She writes a letter.", passive: "A letter is written by her.", tense: "Present simple" },
    { active: "They will finish the work tomorrow.", passive: "The work will be finished by them tomorrow.", tense: "Future simple" },
    { active: "Someone has stolen my bicycle.", passive: "My bicycle has been stolen.", tense: "Present perfect" },
    { active: "He reads a story.", passive: "A story is read by him.", tense: "Present simple" },
    { active: "The boys broke the window.", passive: "The window was broken by the boys.", tense: "Past simple" },
    { active: "She is cooking rice.", passive: "Rice is being cooked by her.", tense: "Present continuous" },
    { active: "They were playing football.", passive: "Football was being played by them.", tense: "Past continuous" },
    { active: "I have written a poem.", passive: "A poem has been written by me.", tense: "Present perfect" },
    { active: "She had completed the project.", passive: "The project had been completed by her.", tense: "Past perfect" },
    { active: "He will post the letter.", passive: "The letter will be posted by him.", tense: "Future simple" },
    { active: "The farmer grows wheat.", passive: "Wheat is grown by the farmer.", tense: "Present simple" },
    { active: "The police caught the thief.", passive: "The thief was caught by the police.", tense: "Past simple" },
    { active: "The gardener is watering the plants.", passive: "The plants are being watered by the gardener.", tense: "Present continuous" },
    { active: "We should help the poor.", passive: "The poor should be helped by us.", tense: "Modal (should)" },
    { active: "Ravi will clean the room.", passive: "The room will be cleaned by Ravi.", tense: "Future simple" }
  ];
  var VoiceTool = {
    BANK: VoiceBank,
    make: function (seed, count) {
      var rng = mulberry32(seed == null ? 42 : Number(seed));
      var c = clampCount(count, VoiceBank.length);
      var items = shuffled(VoiceBank, rng).slice(0, c);
      var questions = items.map(function (it) {
        var toPassive = rng() < 0.5;
        return {
          prompt: toPassive ? it.active : it.passive,
          instruction: toPassive ? "Change into passive voice" : "Change into active voice",
          answer: toPassive ? it.passive : it.active,
          tense: it.tense
        };
      });
      var worksheet = questions.map(function (q, i) {
        return (i + 1) + ". " + q.instruction + " (" + q.tense + "): " + q.prompt;
      }).join("\n");
      var answerKey = "ANSWER KEY\n" + questions.map(function (q, i) { return (i + 1) + ". " + q.answer; }).join("\n");
      return { questions: questions, worksheet: worksheet, answerKey: answerKey };
    }
  };

  TK.register("active-passive-voice-worksheet", function (root) {
    var wrap = TK.el('<div>' + seedCountFields(8) +
      '<p class="note">To make a passive sentence: the object of the active sentence becomes the subject, use the right form of "be" for the tense, add the past participle of the verb, and put the doer after "by" (or drop it when the doer is unknown, like "someone"). Questions mix both directions — some ask active → passive, others passive → active. The bank has ' + VoiceBank.length + ' sentence pairs.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try { out.innerHTML = sheetHtml(VoiceTool.make(val(wrap, "f-seed"), val(wrap, "f-count"))); }
      catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, VoiceTool);

  /* ================= 9. Translation Practice Worksheet ================= */
  var TRANSLATION_PAIRS = [
    { en: "My name is Ravi.", hi: "मेरा नाम रवि है।" },
    { en: "India is my country.", hi: "भारत मेरा देश है।" },
    { en: "The sun rises in the east.", hi: "सूरज पूर्व में उगता है।" },
    { en: "Water is life.", hi: "जल ही जीवन है।" },
    { en: "I go to school every day.", hi: "मैं रोज़ स्कूल जाता हूँ।" },
    { en: "She is my sister.", hi: "वह मेरी बहन है।" },
    { en: "We should help the poor.", hi: "हमें गरीबों की मदद करनी चाहिए।" },
    { en: "The Ganga is a holy river.", hi: "गंगा एक पवित्र नदी है।" },
    { en: "Reading is a good habit.", hi: "पढ़ना एक अच्छी आदत है।" },
    { en: "Honesty is the best policy.", hi: "ईमानदारी सबसे अच्छी नीति है।" },
    { en: "The cow is a useful animal.", hi: "गाय एक उपयोगी जानवर है।" },
    { en: "My father is a teacher.", hi: "मेरे पिता अध्यापक हैं।" },
    { en: "The sky is blue.", hi: "आसमान नीला है।" },
    { en: "Birds fly in the sky.", hi: "पक्षी आसमान में उड़ते हैं।" },
    { en: "We should plant trees.", hi: "हमें पेड़ लगाने चाहिए।" },
    { en: "The mango is the king of fruits.", hi: "आम फलों का राजा है।" },
    { en: "My school is near my home.", hi: "मेरा स्कूल मेरे घर के पास है।" },
    { en: "It rains in July.", hi: "जुलाई में बारिश होती है।" },
    { en: "The child is playing in the garden.", hi: "बच्चा बगीचे में खेल रहा है।" },
    { en: "India is a big country.", hi: "भारत एक बड़ा देश है।" },
    { en: "The lotus is our national flower.", hi: "कमल हमारा राष्ट्रीय फूल है।" }
  ];
  var TranslationTool = {
    PAIRS: TRANSLATION_PAIRS,
    make: function (seed, count, direction) {
      var dir = direction == null ? "en-hi" : String(direction);
      if (dir !== "en-hi" && dir !== "hi-en") throw new Error("Choose a direction: en-hi (English to Hindi) or hi-en (Hindi to English).");
      var items = sampleBank(TRANSLATION_PAIRS, seed, count);
      var r = buildSheet(items,
        function (it) { return dir === "en-hi" ? it.en : it.hi; },
        function (it) { return dir === "en-hi" ? it.hi : it.en; });
      r.worksheet = (dir === "en-hi" ? "Translate into Hindi:\n" : "Translate into English:\n") + r.worksheet;
      r.direction = dir;
      return r;
    }
  };

  TK.register("translation-practice-worksheet", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Direction</span><select class="f-dir"><option value="en-hi" selected>English → Hindi</option><option value="hi-en">Hindi → English</option></select></label>' +
      seedCountFields(10) +
      '<p class="note">The bank has ' + TRANSLATION_PAIRS.length + ' simple school sentences about nature, school and family. The worksheet shows only the sentences to translate; the translations are kept in the answer key. Note: translations follow the common school (masculine-default) convention where a speaker\'s gender matters.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try { out.innerHTML = sheetHtml(TranslationTool.make(val(wrap, "f-seed"), val(wrap, "f-count"), wrap.querySelector(".f-dir").value)); }
      catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, TranslationTool);

  /* ================= 10. Handwriting Practice Sheet Maker ================= */
  function clampRows(rows) {
    var r = rows == null ? 5 : Number(rows);
    if (!isFinite(r)) throw new Error("Enter how many copy lines you want.");
    r = Math.floor(r);
    if (r < 1) r = 1;
    if (r > 20) r = 20;
    return r;
  }
  function ruledLine(len) {
    var s = "";
    for (var i = 0; i < len; i++) s += "_";
    return s;
  }
  var HandwritingTool = {
    make: function (text, rows) {
      var t = String(text == null ? "" : text).trim();
      if (!t) throw new Error("Type the sentence to practise first.");
      var r = clampRows(rows);
      var len = Math.min(60, Math.max(20, t.length));
      var lines = [];
      for (var i = 0; i < r; i++) lines.push(ruledLine(len));
      var sheet = "HANDWRITING PRACTICE\nTrace over this line:\n" + t + "\nNow copy it on the lines below:\n" + lines.join("\n");
      return { text: t, rows: r, sheet: sheet };
    },
    makeLetters: function (rows) {
      var r = clampRows(rows);
      var letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
      var groups = [];
      for (var i = 0; i < letters.length; i += 6) {
        groups.push(letters.slice(i, i + 6).map(function (L) { return L + " " + L.toLowerCase(); }).join("   "));
      }
      var lines = [];
      for (var j = 0; j < r; j++) lines.push(ruledLine(48));
      var sheet = "HANDWRITING PRACTICE — LETTERS\nTrace over each row:\n" + groups.join("\n") + "\nNow copy each row on the lines below:\n" + lines.join("\n");
      return { rows: r, sheet: sheet };
    }
  };

  TK.register("handwriting-practice-sheet-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Mode</span><select class="f-mode"><option value="sentence" selected>My sentence</option><option value="letters">Alphabet rows (A a, B b, …)</option></select></label>' +
      '<label class="fld"><span>Sentence to practise</span><input type="text" class="f-text" value="The quick brown fox jumps over the lazy dog."></label>' +
      '<label class="fld"><span>Copy lines (1–20)</span><input type="number" class="f-rows" value="5" step="1" min="1" max="20"></label>' +
      '<p class="note">Print the sheet, trace over the first line slowly, then copy the sentence on the ruled lines below. In alphabet mode the letters are grouped six per row, capitals with their small letters.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = wrap.querySelector(".f-mode").value === "letters"
          ? HandwritingTool.makeLetters(val(wrap, "f-rows"))
          : HandwritingTool.make(txt(wrap, "f-text"), val(wrap, "f-rows"));
        out.innerHTML = "<pre>" + TK.esc(r.sheet) + "</pre>";
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, HandwritingTool);
})();
