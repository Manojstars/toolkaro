// ToolKaro Batch 6 — Flashcards & memory cluster.
// Card format used across the cluster: one card per line,
// "Front :: Back" (a tab or " | " also works as the separator).
// All logic is pure and exposed as the 3rd argument to TK.register
// (the primary function, with named helpers attached) for testing.
// Original code and copy throughout; everything runs client-side.
(function () {
  "use strict";

  /* ── Shared card parsing ───────────────────────────────────── */
  // parseCards(text) -> [{front, back}] — blank lines are skipped.
  // Lines with no separator (or an empty side) are counted: the count is
  // attached to the returned array as .errors / .errorCount / .skipped,
  // and .cards points back at the array itself.
  function parseCards(text) {
    var cards = [], errors = 0;
    String(text == null ? "" : text).split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var idx = line.indexOf("::");
      var sepLen = 2;
      if (idx < 0) { idx = line.indexOf("\t"); sepLen = 1; }
      if (idx < 0) { idx = line.indexOf(" | "); sepLen = 3; }
      if (idx < 0) { errors++; return; }
      var front = line.slice(0, idx).trim();
      var back = line.slice(idx + sepLen).trim();
      if (!front || !back) { errors++; return; }
      cards.push({ front: front, back: back });
    });
    Object.defineProperties(cards, {
      errors: { value: errors },
      errorCount: { value: errors },
      skipped: { value: errors },
      cards: { value: cards }
    });
    return cards;
  }
  parseCards.parseCards = parseCards;

  function toLines(x) {
    if (Array.isArray(x)) return x.map(function (s) { return String(s == null ? "" : s).trim(); }).filter(Boolean);
    return String(x == null ? "" : x).split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function toCards(x) {
    if (typeof x === "string") return parseCards(x);
    if (Array.isArray(x)) return x.filter(function (c) { return c && c.front != null && c.back != null; })
      .map(function (c) { return { front: String(c.front), back: String(c.back) }; });
    return [];
  }
  function shuffleArr(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  var BIO_CARDS = [
    "Mitochondria :: The part of the cell that releases most of its energy from food",
    "Photosynthesis :: The process green plants use to make food from sunlight, water and air",
    "Nucleus :: The control centre of the cell, where the DNA is kept",
    "Evaporation :: When a liquid slowly turns into a gas, like a puddle drying in the sun",
    "Habitat :: The natural place where a plant or animal lives",
    "Predator :: An animal that hunts and eats other animals",
    "Friction :: A force that slows moving things down when surfaces rub together",
    "Gravity :: The force that pulls objects towards the Earth"
  ].join("\n");

  /* ── 1. Flashcard Maker ────────────────────────────────────── */
  TK.register("flashcard-maker", function (root) {
    var wrap = TK.el(
      '<div><label class="fld"><span>Your cards — one per line, front :: back</span>' +
      '<textarea class="in" rows="9"></textarea></label>' +
      '<p class="muted">You can also separate the two sides with a tab or with  |  (spaces around a pipe).</p>' +
      '<div class="btn-row"><button type="button" class="btn primary load">Load cards &amp; start studying</button><span class="note msg"></span></div>' +
      '<div class="study" hidden>' +
      '<div class="stat-grid"><div class="stat"><strong class="prog">0 / 0</strong><span>Card progress</span></div>' +
      '<div class="stat"><strong class="known">0</strong><span>Marked as known</span></div>' +
      '<div class="stat"><strong class="again">0</strong><span>Sent back to learn again</span></div></div>' +
      '<div class="cardbox" role="button" tabindex="0" title="Click to flip the card" style="border:1px solid var(--line);border-radius:14px;padding:34px 22px;text-align:center;cursor:pointer;background:var(--surface)">' +
      '<div class="muted side">Front — click the card to flip it</div>' +
      '<div class="ctext" style="font-size:1.35rem;font-weight:700;margin-top:10px;overflow-wrap:anywhere"></div></div>' +
      '<div class="btn-row"><button type="button" class="btn prev">← Previous</button>' +
      '<button type="button" class="btn next">Next →</button>' +
      '<button type="button" class="btn shuf">Shuffle deck</button>' +
      '<button type="button" class="btn miss">Still learning — see it again</button>' +
      '<button type="button" class="btn know">I know this one</button></div>' +
      '<p class="note smsg"></p></div></div>'
    );
    root.appendChild(wrap);
    var input = wrap.querySelector(".in");
    input.value = BIO_CARDS;
    var deck = [], idx = 0, flipped = false, known = 0, again = 0;
    var study = wrap.querySelector(".study");
    function show() {
      if (!deck.length) return;
      var c = deck[idx];
      wrap.querySelector(".prog").textContent = (idx + 1) + " / " + deck.length;
      wrap.querySelector(".known").textContent = known;
      wrap.querySelector(".again").textContent = again;
      wrap.querySelector(".side").textContent = flipped ? "Back — click to flip to the front" : "Front — click the card to flip it";
      wrap.querySelector(".ctext").textContent = flipped ? c.back : c.front;
    }
    function flip() { flipped = !flipped; show(); }
    wrap.querySelector(".cardbox").addEventListener("click", flip);
    wrap.querySelector(".cardbox").addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } });
    wrap.querySelector(".load").addEventListener("click", function () {
      var cards = parseCards(input.value);
      var msg = wrap.querySelector(".msg");
      if (!cards.length) { msg.textContent = "⚠ No usable cards found. Put one card per line, like:  Word :: Meaning"; study.hidden = true; return; }
      deck = cards.slice(); idx = 0; flipped = false; known = 0; again = 0;
      msg.textContent = "✓ Loaded " + cards.length + " card(s)." + (cards.errors ? " " + cards.errors + " line(s) had no separator and were skipped." : "");
      study.hidden = false; show();
    });
    wrap.querySelector(".prev").addEventListener("click", function () { if (deck.length) { idx = (idx - 1 + deck.length) % deck.length; flipped = false; show(); } });
    wrap.querySelector(".next").addEventListener("click", function () { if (deck.length) { idx = (idx + 1) % deck.length; flipped = false; show(); } });
    wrap.querySelector(".shuf").addEventListener("click", function () { shuffleArr(deck); idx = 0; flipped = false; wrap.querySelector(".smsg").textContent = "Deck shuffled."; show(); });
    wrap.querySelector(".know").addEventListener("click", function () {
      if (!deck.length) return;
      known++; flipped = false;
      wrap.querySelector(".smsg").textContent = "Nice — marked as known.";
      idx = (idx + 1) % deck.length; show();
    });
    wrap.querySelector(".miss").addEventListener("click", function () {
      if (!deck.length) return;
      again++;
      var card = deck.splice(idx, 1)[0];
      deck.push(card); // back into the deck so it comes round again
      if (idx >= deck.length) idx = 0;
      flipped = false;
      wrap.querySelector(".smsg").textContent = "No problem — that card went to the back of the deck and will come round again.";
      show();
    });
    wrap.querySelector(".load").click();
  }, parseCards);

  /* ── 2. Flashcard CSV Importer ─────────────────────────────── */
  // Small proper CSV parser: handles quoted fields, commas and
  // newlines inside quotes, and "" as an escaped quote.
  function parseCSV(text) {
    var rows = [], row = [], field = "", inQ = false, i, ch;
    var s = String(text == null ? "" : text);
    for (i = 0; i < s.length; i++) {
      ch = s[i];
      if (inQ) {
        if (ch === '"') {
          if (s[i + 1] === '"') { field += '"'; i++; }
          else inQ = false;
        } else field += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === ",") { row.push(field); field = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && s[i + 1] === "\n") i++;
        row.push(field); field = ""; rows.push(row); row = [];
      } else field += ch;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows;
  }
  // csvToCards(csvText) -> {cards:[{front,back}], skipped:n}
  function csvToCards(csvText) {
    var rows = parseCSV(csvText), cards = [], skipped = 0, start = 0;
    if (rows.length) {
      var h0 = (rows[0][0] || "").trim().toLowerCase(), h1 = (rows[0][1] || "").trim().toLowerCase();
      if ((h0 === "front" || h0 === "question") && (h1 === "back" || h1 === "answer")) start = 1;
    }
    for (var i = start; i < rows.length; i++) {
      var r = rows[i];
      if (r.length === 1 && !r[0].trim()) continue; // blank line, not a skipped row
      var front = (r[0] || "").trim(), back = (r[1] || "").trim();
      if (r.length < 2 || !front || !back) { skipped++; continue; }
      cards.push({ front: front, back: back });
    }
    var out = { cards: cards, skipped: skipped };
    Object.defineProperty(out, "count", { value: cards.length });
    return out;
  }
  function csvCell(v) {
    var s = String(v == null ? "" : v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function cardsToCSV(cards) {
    return "front,back\n" + toCards(cards).map(function (c) { return csvCell(c.front) + "," + csvCell(c.back); }).join("\n") + "\n";
  }
  csvToCards.csvToCards = csvToCards;
  csvToCards.parseCSV = parseCSV;
  csvToCards.cardsToCSV = cardsToCSV;
  csvToCards.parseCards = parseCards;

  TK.register("flashcard-csv-importer", function (root) {
    var wrap = TK.el(
      '<div><div class="dz"></div>' +
      '<label class="fld"><span>Your CSV — first row should be the header: front,back (or question,answer)</span>' +
      '<textarea class="in" rows="9"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary conv">Convert CSV to cards</button><span class="note msg"></span></div>' +
      '<div class="tool-out out" hidden><div class="stat-grid">' +
      '<div class="stat"><strong class="n-cards">0</strong><span>Cards found</span></div>' +
      '<div class="stat"><strong class="n-skip">0</strong><span>Rows skipped (missing a side)</span></div></div>' +
      '<label class="fld"><span>Cards in the standard format (front :: back)</span><textarea class="txt" rows="8" readonly></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn dl-txt">Download as .txt</button>' +
      '<button type="button" class="btn dl-csv">Download as .csv</button></div></div></div>'
    );
    root.appendChild(wrap);
    var input = wrap.querySelector(".in");
    input.value = "front,back\n" +
      '"What is the capital of France?","Paris"\n' +
      '"Which gas do plants take in from the air?","Carbon dioxide (CO2)"\n' +
      '"How many sides does a hexagon have?","Six"\n' +
      '"What is 9 × 8?","72"\n' +
      '"A row with only one side",\n';
    var last = { cards: [], skipped: 0 };
    wrap.querySelector(".dz").appendChild(TK.dropzone({
      accept: ".csv,text/csv", label: "Drop a .csv file here or click to choose one",
      onFiles: function (fs) {
        fs[0].text().then(function (t) { input.value = t; wrap.querySelector(".conv").click(); })
          .catch(function () { wrap.querySelector(".msg").textContent = "⚠ Could not read that file."; });
      }
    }));
    wrap.querySelector(".conv").addEventListener("click", function () {
      var msg = wrap.querySelector(".msg"), out = wrap.querySelector(".out");
      if (!input.value.trim()) { msg.textContent = "⚠ Paste some CSV first, or drop a .csv file above."; out.hidden = true; return; }
      last = csvToCards(input.value);
      if (!last.cards.length) { msg.textContent = "⚠ No complete cards found. Check the header row and that each row has both a front and a back."; out.hidden = true; return; }
      msg.textContent = "✓ Converted.";
      wrap.querySelector(".n-cards").textContent = last.cards.length;
      wrap.querySelector(".n-skip").textContent = last.skipped;
      wrap.querySelector(".txt").value = last.cards.map(function (c) { return c.front + " :: " + c.back; }).join("\n");
      out.hidden = false;
    });
    wrap.querySelector(".dl-txt").addEventListener("click", function () {
      if (last.cards.length) TK.downloadText(wrap.querySelector(".txt").value + "\n", "flashcards.txt");
    });
    wrap.querySelector(".dl-csv").addEventListener("click", function () {
      if (last.cards.length) TK.downloadText(cardsToCSV(last.cards), "flashcards.csv", "text/csv;charset=utf-8");
    });
    wrap.querySelector(".conv").click();
  }, csvToCards);

  /* ── 3. Anki Deck Exporter ─────────────────────────────────── */
  // toAnkiTSV(cards, deckName) -> Anki-importable text: file-header
  // comment lines, then one card per line as front<TAB>back.
  function toAnkiTSV(cards, deckName) {
    var name = String(deckName == null ? "" : deckName).trim() || "My Deck";
    var clean = function (v) { return String(v == null ? "" : v).replace(/[\t\r\n]+/g, " ").trim(); };
    var lines = ["#deck: " + name, "#separator:tab", "#html:false"];
    toCards(cards).forEach(function (c) { lines.push(clean(c.front) + "\t" + clean(c.back)); });
    return lines.join("\n") + "\n";
  }
  toAnkiTSV.toAnkiTSV = toAnkiTSV;
  toAnkiTSV.parseCards = parseCards;

  TK.register("anki-deck-exporter", function (root) {
    var wrap = TK.el(
      '<div><label class="fld"><span>Deck name (used inside the file and as the file name)</span>' +
      '<input type="text" class="deck" value="Biology Basics"></label>' +
      '<label class="fld"><span>Your cards — one per line, front :: back</span>' +
      '<textarea class="in" rows="9"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Download Anki file</button><span class="note msg"></span></div>' +
      '<div class="tool-out out" hidden><label class="fld"><span>Preview of the file (tabs separate the two sides)</span>' +
      '<textarea class="prev" rows="9" readonly></textarea></label>' +
      '<p class="note">In Anki: File → Import, choose this file, and the deck name at the top is picked up automatically.</p></div></div>'
    );
    root.appendChild(wrap);
    wrap.querySelector(".in").value = BIO_CARDS;
    wrap.querySelector(".go").addEventListener("click", function () {
      var msg = wrap.querySelector(".msg");
      var cards = parseCards(wrap.querySelector(".in").value);
      if (!cards.length) { msg.textContent = "⚠ No usable cards found. Put one card per line, like:  Word :: Meaning"; wrap.querySelector(".out").hidden = true; return; }
      var name = wrap.querySelector(".deck").value.trim() || "My Deck";
      var tsv = toAnkiTSV(cards, name);
      wrap.querySelector(".prev").value = tsv;
      wrap.querySelector(".out").hidden = false;
      var fname = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "deck";
      TK.downloadText(tsv, fname + "-anki.txt");
      msg.textContent = "✓ Downloaded " + cards.length + " card(s) for the deck “" + name + "”." + (cards.errors ? " " + cards.errors + " line(s) without a separator were skipped." : "");
      TK.toast("Anki file downloaded");
    });
  }, toAnkiTSV);

  /* ── 4. Mnemonic Sentence Generator ────────────────────────── */
  // Built-in word bank: the FIRST word listed for each letter is the one
  // used, so the result is deterministic.
  var WORD_BANK = {
    A: ["Aunt", "Apples", "Artists"], B: ["Bakes", "Brings", "Builds"],
    C: ["Crispy", "Colourful", "Curious"], D: ["Dumplings", "Dancers", "Dolphins"],
    E: ["Every", "Early", "Eager"], F: ["For", "From", "Fresh"],
    G: ["Grandma", "Giraffes", "Gardeners"], H: ["Happy", "Hungry", "Honest"],
    I: ["In", "Inside", "Icy"], J: ["Jolly", "Jumping", "Jazzy"],
    K: ["Kind", "Keen", "Kangaroos"], L: ["Lovely", "Little", "Lucky"],
    M: ["My", "Mighty", "Merry"], N: ["Never", "Nice", "Nimble"],
    O: ["Old", "Orange", "Open"], P: ["Pickles", "Penguins", "Pirates"],
    Q: ["Quiet", "Quick", "Quirky"], R: ["Really", "Red", "Round"],
    S: ["Silly", "Sweet", "Sunny"], T: ["Tasty", "Tall", "Tiny"],
    U: ["Under", "Uncle", "Upbeat"], V: ["Very", "Vivid", "Velvet"],
    W: ["Warm", "Wild", "Wise"], X: ["Xylophone", "X-ray"],
    Y: ["Yellow", "Young", "Yummy"], Z: ["Zebra", "Zippy", "Zesty"]
  };
  // Curated sentences for the sequences every student actually asks
  // for — hand-written, grammatical, and the ones teachers use.
  var CURATED = {
    "MVEMJSUN": "My Very Excellent Mother Just Served Us Noodles.",
    "MVEMJSUP": "My Very Excellent Mother Just Served Us Pizza.",
    "ROYGBIV": "Richard Of York Gave Battle In Vain.",
    "PEMDAS": "Please Excuse My Dear Aunt Sally.",
    "BODMAS": "Brackets Open, Divide, Multiply, Add, Subtract — in that order.",
    "HOMES": "Huron, Ontario, Michigan, Erie, Superior — the five Great Lakes."
  };
  // Part-of-speech-tagged bank used to BUILD candidate sentences for
  // arbitrary lists: pattern [possessive/determiner] [adjective…]
  // [noun] [verb] [object-noun]… — a real sentence shape, not a string
  // of first bank words (the old output "My Very Every My Jolly…").
  var POS_BANK = {
    det: { M: "My", T: "The", A: "Aunt", O: "Our" },
    noun: { M: "Mother", G: "Grandma", A: "Aunt", U: "Uncle", K: "King", Q: "Queen", P: "Penguin", D: "Dragon", C: "Captain", T: "Teacher", B: "Brother", S: "Sister", F: "Farmer", L: "Lion", E: "Elephant", H: "Horse", R: "Rabbit", W: "Wizard" },
    verb: { S: "Served", B: "Baked", G: "Gave", M: "Made", C: "Cooked", F: "Found", K: "Kept", T: "Taught", W: "Welcomed", L: "Loves", H: "Helped", P: "Painted", R: "Rides" },
    adj: { V: "Very", E: "Excellent", J: "Jolly", S: "Silly", B: "Brave", C: "Clever", H: "Happy", K: "Kind", M: "Merry", N: "Nice", P: "Proud", Q: "Quiet", R: "Rapid", T: "Tiny", W: "Wise", F: "Funny", G: "Gentle", L: "Lucky" },
    obj: { N: "Noodles", P: "Pizzas", A: "Apples", C: "Cakes", U: "Umbrellas", S: "Sandwiches", B: "Bananas", D: "Dumplings", G: "Grapes", M: "Mangoes", T: "Tarts", L: "Lemons", R: "Rolls", E: "Eggs", O: "Oranges", I: "Icepops" }
  };
  function buildSentence(letters) {
    // Try to fit the letters into a sentence frame:
    // [det] [adj*] [noun] [verb] [adj*] [obj] (letters in order).
    var words = [], i = 0, n = letters.length;
    function take(map) {
      if (i < n && map[letters[i]]) { words.push(map[letters[i]]); i++; return true; }
      return false;
    }
    take(POS_BANK.det);
    var guard = 0;
    while (i < n - 2 && guard++ < n) { if (!take(POS_BANK.adj)) break; }
    if (!take(POS_BANK.noun)) return null;
    if (!take(POS_BANK.verb)) return null;
    guard = 0;
    while (i < n - 1 && guard++ < n) { if (!take(POS_BANK.adj)) break; }
    if (!take(POS_BANK.obj)) return null;
    if (i !== n) return null;
    return words.join(" ") + ".";
  }
  function buildNounPhrase(letters) {
    // Frame B: [det] [adjective…] [noun] using every letter, e.g.
    // M V E M -> "My Very Excellent Mother."
    var words = [], i = 0, n = letters.length;
    function take(map) {
      if (i < n && map[letters[i]]) { words.push(map[letters[i]]); i++; return true; }
      return false;
    }
    take(POS_BANK.det);
    var guard = 0;
    while (i < n - 1 && guard++ < n) { if (!take(POS_BANK.adj)) break; }
    if (!take(POS_BANK.noun)) return null;
    if (i !== n) return null;
    return words.join(" ") + ".";
  }
  // mnemonicFor(items[, customWords]) -> {initials, sentence, candidates}
  // customWords (optional, one per item position) replace everything.
  function mnemonicFor(items, customWords) {
    var list = toLines(items), custom = Array.isArray(customWords) ? customWords : toLines(customWords || []);
    var initials = "", letters = [];
    list.forEach(function (item) {
      var m = item.match(/[A-Za-z]/);
      if (!m) return;
      letters.push(m[0].toUpperCase());
      initials += m[0].toUpperCase();
    });
    var hasCustom = custom.some(function (s) { return String(s || "").trim(); });
    var candidates = [];
    if (hasCustom) {
      var words = letters.map(function (L, i) {
        var own = custom[i] && String(custom[i]).trim();
        return own || (WORD_BANK[L] ? WORD_BANK[L][0] : L);
      });
      candidates.push(words.join(" ") + ".");
    } else {
      var key = letters.join("");
      if (CURATED[key]) candidates.push(CURATED[key]);
      var built = buildSentence(letters) || buildNounPhrase(letters);
      if (built && candidates.indexOf(built) === -1) candidates.push(built);
      // Last resort: bank words, but reordered adjective-first patterns
      // were tried above; keep the plain bank sentence as a fallback.
      var plain = letters.map(function (L) { return WORD_BANK[L] ? WORD_BANK[L][0] : L; }).join(" ") + ".";
      if (candidates.indexOf(plain) === -1) candidates.push(plain);
    }
    var sentence = candidates.length ? candidates[0] : "";
    if (sentence) sentence = sentence.charAt(0).toUpperCase() + sentence.slice(1);
    var out = { initials: initials, sentence: sentence, candidates: candidates };
    Object.defineProperty(out, "words", { value: sentence.replace(/\.$/, "").split(" ").filter(Boolean) });
    return out;
  }
  mnemonicFor.mnemonicFor = mnemonicFor;
  mnemonicFor.wordBank = WORD_BANK;

  TK.register("mnemonic-sentence-generator", function (root) {
    var wrap = TK.el(
      '<div><label class="fld"><span>Things to remember, in order — one per line</span>' +
      '<textarea class="in" rows="8"></textarea></label>' +
      '<label class="fld"><span>Your own words (optional) — one per line, in the same order, to use instead of our words</span>' +
      '<textarea class="own" rows="4" placeholder="Leave blank to use our built-in words"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Make my mnemonic sentence</button><span class="note msg"></span></div>' +
      '<div class="tool-out out" hidden><div class="stat-grid">' +
      '<div class="stat"><strong class="ini">—</strong><span>First letters, in order</span></div></div>' +
      '<label class="fld"><span>Your memory sentence</span><textarea class="sent" rows="3" readonly></textarea></label>' +
      '<p class="note">Say the sentence out loud a few times and picture it — the sillier the picture, the better it sticks. Each word starts with the first letter of one item on your list.</p></div></div>'
    );
    root.appendChild(wrap);
    wrap.querySelector(".in").value = ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"].join("\n");
    wrap.querySelector(".go").addEventListener("click", function () {
      var msg = wrap.querySelector(".msg"), out = wrap.querySelector(".out");
      var items = toLines(wrap.querySelector(".in").value);
      if (!items.length) { msg.textContent = "⚠ Add at least one thing to remember, one per line."; out.hidden = true; return; }
      var own = wrap.querySelector(".own").value.split(/\r?\n/);
      var r = mnemonicFor(items, own.some(function (s) { return s.trim(); }) ? own : null);
      if (!r.initials) { msg.textContent = "⚠ None of those lines start with a letter — add items that begin with A–Z."; out.hidden = true; return; }
      msg.textContent = "";
      wrap.querySelector(".ini").textContent = r.initials;
      wrap.querySelector(".sent").value = r.sentence +
        (r.candidates && r.candidates.length > 1 ? "\n\nOther options — copy the one you like best:\n" + r.candidates.slice(1).map(function (c) { return "• " + c; }).join("\n") : "");
      out.hidden = false;
    });
    wrap.querySelector(".go").click();
  }, mnemonicFor);

  /* ── 5. Acronym Memory Maker ───────────────────────────────── */
  // acronymOf(items) -> uppercase first letters, blanks skipped.
  function acronymOf(items) {
    return toLines(items).map(function (item) {
      var m = item.match(/[A-Za-z]/);
      return m ? m[0].toUpperCase() : "";
    }).join("");
  }
  acronymOf.acronymOf = acronymOf;

  TK.register("acronym-memory-maker", function (root) {
    var wrap = TK.el(
      '<div><label class="fld"><span>Things to remember, in order — one per line</span>' +
      '<textarea class="in" rows="8"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Make the acronym</button><span class="note msg"></span></div>' +
      '<div class="tool-out out" hidden><div class="stat-grid">' +
      '<div class="stat"><strong class="acr">—</strong><span>Your acronym</span></div>' +
      '<div class="stat"><strong class="vow">—</strong><span>Vowels inside it</span></div></div>' +
      '<div class="sugg"></div></div></div>'
    );
    root.appendChild(wrap);
    wrap.querySelector(".in").value = ["Red", "Orange", "Yellow", "Green", "Blue", "Indigo", "Violet"].join("\n");
    wrap.querySelector(".go").addEventListener("click", function () {
      var msg = wrap.querySelector(".msg"), out = wrap.querySelector(".out");
      var items = toLines(wrap.querySelector(".in").value);
      if (!items.length) { msg.textContent = "⚠ Add at least one thing to remember, one per line."; out.hidden = true; return; }
      var acr = acronymOf(items);
      if (!acr) { msg.textContent = "⚠ None of those lines start with a letter — add items that begin with A–Z."; out.hidden = true; return; }
      msg.textContent = "";
      var vowels = acr.split("").filter(function (c) { return "AEIOU".indexOf(c) >= 0; });
      wrap.querySelector(".acr").textContent = acr;
      wrap.querySelector(".vow").textContent = vowels.length ? vowels.join(", ") : "None";
      var marked = acr.split("").map(function (c) { return "AEIOU".indexOf(c) >= 0 ? "[" + c + "]" : c; }).join("");
      var html = '<p><strong>Ways to say it:</strong></p><ul>' +
        "<li>As it stands: <strong>" + TK.esc(acr) + "</strong> — say each letter, then run them together.</li>" +
        "<li>With the vowels marked: <strong>" + TK.esc(marked) + "</strong> — the letters in [brackets] are vowels; lean on them to turn the acronym into a sayable word.</li>";
      if (vowels.length) html += "<li>Try saying it as one word, sounding out the vowels — like a name. A sayable acronym is far easier to recall than loose letters.</li>";
      else html += "<li>There are no vowels, so it cannot be said as a word yet. Try adding a made-up vowel word between the letters, or use the Mnemonic Sentence Generator instead.</li>";
      html += "<li>Your list, in order: " + items.map(function (s) { return TK.esc(s); }).join(" → ") + "</li></ul>";
      wrap.querySelector(".sugg").innerHTML = html;
      out.hidden = false;
    });
    wrap.querySelector(".go").click();
  }, acronymOf);

  /* ── 6. First-Letter Memory Cue Maker ──────────────────────── */
  // firstLetters(text) -> cue string: the first alphanumeric character
  // of every word, keeping any punctuation wrapped around that word and
  // keeping the original line breaks.
  function firstLetters(text) {
    return String(text == null ? "" : text).split(/\r?\n/).map(function (line) {
      if (!line.trim()) return "";
      return line.trim().split(/\s+/).map(function (tok) {
        var m = tok.match(/[A-Za-z0-9]/);
        if (!m) return tok;
        var prefix = tok.slice(0, m.index);
        var tail = tok.match(/[^A-Za-z0-9]+$/);
        return prefix + m[0] + (tail ? tail[0] : "");
      }).join(" ");
    }).join("\n");
  }
  firstLetters.firstLetters = firstLetters;

  TK.register("first-letter-memory-cue-maker", function (root) {
    var wrap = TK.el(
      '<div><label class="fld"><span>The passage you want to memorise</span>' +
      '<textarea class="in" rows="7"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Make my cue sheet</button>' +
      '<label class="chk"><input type="checkbox" class="reveal"> Reveal the original passage</label><span class="note msg"></span></div>' +
      '<div class="tool-out out" hidden><label class="fld"><span>Your cue — read the first letters and try to say the full passage from them</span>' +
      '<textarea class="cue" rows="7" readonly></textarea></label>' +
      '<div class="orig" hidden><label class="fld"><span>The original passage</span><textarea class="origta" rows="7" readonly></textarea></label></div>' +
      '<p class="note">How it works: cover the original, read only the first letters, and say each full word out loud. Check yourself with the reveal toggle, then repeat until the letters alone bring the whole passage back.</p></div></div>'
    );
    root.appendChild(wrap);
    var input = wrap.querySelector(".in");
    input.value = "The water cycle never really stops. Heat from the sun lifts water from seas, lakes and rivers into the air.\n" +
      "As the vapour rises it cools, gathers into tiny drops, and forms clouds.\n" +
      "When the drops grow heavy, they fall back to Earth as rain, and the journey begins again.";
    function run() {
      var msg = wrap.querySelector(".msg"), out = wrap.querySelector(".out");
      if (!input.value.trim()) { msg.textContent = "⚠ Paste a passage to memorise first."; out.hidden = true; return; }
      msg.textContent = "";
      wrap.querySelector(".cue").value = firstLetters(input.value);
      wrap.querySelector(".origta").value = input.value;
      out.hidden = false;
    }
    wrap.querySelector(".go").addEventListener("click", run);
    wrap.querySelector(".reveal").addEventListener("change", function () {
      wrap.querySelector(".orig").hidden = !wrap.querySelector(".reveal").checked;
    });
    run();
  }, firstLetters);

  /* ── 7. Memory Palace Planner ──────────────────────────────── */
  // pairJourney(stations, items) -> [{station, item}] in walking order.
  // If there are more items than stations, the stations cycle round
  // again — that is flagged on the result as .cycles (with a .note).
  function pairJourney(stations, items) {
    var st = toLines(stations), it = toLines(items), out = [];
    if (!st.length) {
      Object.defineProperties(out, { cycles: { value: false }, note: { value: "Add at least one station (a stop in your familiar place)." } });
      return out;
    }
    var ACTIONS = ["swollen to the size of a car and bouncing", "melting into a puddle that spells its own name",
      "wearing a tiny crown and giving a speech", "bursting into a shower of glitter",
      "growing legs and dancing in circles", "on fire with friendly blue flames that do not burn"];
    it.forEach(function (item, i) {
      var station = st[i % st.length];
      out.push({
        station: station, item: item,
        image: "Picture the " + item + " at the " + station + ", " + ACTIONS[i % ACTIONS.length] +
          " — make it huge, loud and impossible to ignore, and let it touch or block the " + station + " so the two are stuck together in your mind."
      });
    });
    var cycles = it.length > st.length;
    Object.defineProperties(out, {
      cycles: { value: cycles },
      note: { value: cycles ? "You have more items than stations, so the route loops back to the first station and goes round again — picture a second, different scene at each repeated stop." : "" }
    });
    return out;
  }
  pairJourney.pairJourney = pairJourney;

  TK.register("memory-palace-planner", function (root) {
    var wrap = TK.el(
      '<div><label class="fld"><span>Your familiar place</span><input type="text" class="place" value="My home"></label>' +
      '<label class="fld"><span>Stops on your walk through it, in order — one per line</span><textarea class="st" rows="6"></textarea></label>' +
      '<label class="fld"><span>Things to remember, in order — one per line</span><textarea class="it" rows="6"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Plan my memory journey</button><span class="note msg"></span></div>' +
      '<div class="tool-out out" hidden></div></div>'
    );
    root.appendChild(wrap);
    wrap.querySelector(".st").value = ["Front door", "Hallway mirror", "Kitchen table", "Fridge door", "Living-room sofa", "Bedroom window"].join("\n");
    wrap.querySelector(".it").value = ["Milk", "Eggs", "Brown bread", "Tomatoes", "Soap", "Toothpaste"].join("\n");
    wrap.querySelector(".go").addEventListener("click", function () {
      var msg = wrap.querySelector(".msg"), out = wrap.querySelector(".out");
      var stations = toLines(wrap.querySelector(".st").value), items = toLines(wrap.querySelector(".it").value);
      if (!stations.length) { msg.textContent = "⚠ Add at least one stop on your walk, one per line."; out.hidden = true; return; }
      if (!items.length) { msg.textContent = "⚠ Add at least one thing to remember, one per line."; out.hidden = true; return; }
      msg.textContent = "";
      var place = wrap.querySelector(".place").value.trim() || "your familiar place";
      var pairs = pairJourney(stations, items);
      var html = "<p><strong>Your journey through " + TK.esc(place) + ":</strong> walk it in your mind, stop by stop, and build each picture below.</p><ol>" +
        pairs.map(function (p) {
          return "<li><strong>" + TK.esc(p.station) + "</strong> — " + TK.esc(p.item) +
            '<br><span class="muted">' + TK.esc(p.image || "") + "</span></li>";
        }).join("") + "</ol>";
      if (pairs.cycles) html += '<p class="err">⚠ ' + TK.esc(pairs.note) + "</p>";
      html += '<p class="note">Tip: walk the same route, in the same order, every time you revise. To recall the list later, simply take the walk again in your head.</p>';
      out.innerHTML = html;
      out.hidden = false;
    });
    wrap.querySelector(".go").click();
  }, pairJourney);

  /* ── 8. Flashcard Print Sheet Maker ────────────────────────── */
  // printGrid(cards[, cols]) -> {fronts:[...], backsMirrored:[...]}
  // Grid column count: 2 by default. Cards are laid out in rows of
  // `cols`; the backs page reverses each row, which is the mirroring
  // needed for double-sided printing flipped on the long edge.
  var PRINT_COLS = 2;
  function printGrid(cards, cols) {
    cols = Math.max(1, parseInt(cols, 10) || PRINT_COLS);
    var list = toCards(cards);
    var fronts = list.map(function (c) { return c.front; });
    var backs = list.map(function (c) { return c.back; });
    var mirrored = [];
    for (var i = 0; i < backs.length; i += cols) mirrored = mirrored.concat(backs.slice(i, i + cols).reverse());
    var out = { fronts: fronts, backsMirrored: mirrored };
    Object.defineProperties(out, { cols: { value: cols }, cards: { value: list } });
    return out;
  }
  printGrid.printGrid = printGrid;
  printGrid.parseCards = parseCards;
  printGrid.cols = PRINT_COLS;

  TK.register("flashcard-print-sheet-maker", function (root) {
    var wrap = TK.el(
      '<div><label class="fld"><span>Your cards — one per line, front :: back</span>' +
      '<textarea class="in" rows="9"></textarea></label>' +
      '<div class="btn-row"><button type="button" class="btn primary go">Build the print sheet</button>' +
      '<button type="button" class="btn print" hidden>Print the sheet</button><span class="note msg"></span></div>' +
      '<div class="tool-out out" hidden></div>' +
      '<p class="note">Printing tip: print page 1, put the same sheet back in the printer, and print page 2 with “flip on long edge” (duplex) turned on — each back then lands behind its own front, ready to cut out.</p></div>'
    );
    root.appendChild(wrap);
    wrap.querySelector(".in").value = BIO_CARDS;
    function table(title, cells) {
      var html = "<h3>" + TK.esc(title) + '</h3><table style="border-collapse:collapse;width:100%;table-layout:fixed">';
      for (var i = 0; i < cells.length; i += PRINT_COLS) {
        html += "<tr>";
        for (var j = 0; j < PRINT_COLS; j++) {
          var v = cells[i + j];
          html += '<td style="border:1px solid var(--line);padding:22px 14px;text-align:center;vertical-align:middle;min-height:60px;overflow-wrap:anywhere">' + (v == null ? "" : TK.esc(v)) + "</td>";
        }
        html += "</tr>";
      }
      return html + "</table>";
    }
    wrap.querySelector(".go").addEventListener("click", function () {
      var msg = wrap.querySelector(".msg"), out = wrap.querySelector(".out");
      var cards = parseCards(wrap.querySelector(".in").value);
      if (!cards.length) { msg.textContent = "⚠ No usable cards found. Put one card per line, like:  Word :: Meaning"; out.hidden = true; wrap.querySelector(".print").hidden = true; return; }
      var grid = printGrid(cards, PRINT_COLS);
      msg.textContent = "✓ Sheet built for " + cards.length + " card(s), " + PRINT_COLS + " to a row." + (cards.errors ? " " + cards.errors + " line(s) without a separator were skipped." : "");
      out.innerHTML = table("Page 1 — Fronts", grid.fronts) + table("Page 2 — Backs (mirrored for double-sided printing)", grid.backsMirrored);
      out.hidden = false;
      wrap.querySelector(".print").hidden = false;
    });
    wrap.querySelector(".print").addEventListener("click", function () { window.print(); });
    wrap.querySelector(".go").click();
  }, printGrid);
})();
