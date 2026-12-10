// ToolKaro Batch 10 — Language & Writing, Cluster E: Speech, debate & elocution.
// All logic is pure and deterministic, exposed as the third argument to
// TK.register so tests can call it without driving the UI. Original code and
// copy; tongue twisters are traditional / public-domain only.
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
  function shuffledCopy(arr, rng) {
    var out = arr.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }
  function wordList(text) {
    var t = String(text == null ? "" : text).trim();
    if (!t) return [];
    return t.split(/\s+/);
  }

  /* ================= 1. Debate Speech Timer ================= */
  function speechPlan(wordCount, wpm, limitSeconds) {
    wordCount = num(wordCount, "the word count");
    wpm = wpm == null ? 130 : num(wpm, "the speaking speed");
    limitSeconds = num(limitSeconds, "the time limit");
    if (wordCount <= 0) throw new Error("The word count must be more than 0.");
    if (wpm <= 0) throw new Error("The speaking speed must be more than 0 words per minute.");
    if (limitSeconds <= 0) throw new Error("The time limit must be more than 0 seconds.");
    var speakingSeconds = Math.round(wordCount / wpm * 60);
    var withinLimit = speakingSeconds <= limitSeconds;
    var overBySeconds = Math.max(0, speakingSeconds - limitSeconds);
    var bells = [];
    if (limitSeconds > 60) bells.push({ second: limitSeconds - 60, label: "One minute left" });
    bells.push({ second: limitSeconds, label: "Time up" });
    var steps = [
      "Speaking time = words ÷ speed × 60 = " + wordCount + " ÷ " + wpm + " × 60 = " + speakingSeconds + " seconds.",
      limitSeconds > 60
        ? "The warning bell rings one minute before the limit, at " + (limitSeconds - 60) + " seconds."
        : "The limit is a minute or less, so there is no one-minute warning bell.",
      "The final bell rings at " + limitSeconds + " seconds.",
      withinLimit
        ? "Your speech fits inside the limit with " + (limitSeconds - speakingSeconds) + " seconds to spare."
        : "Your speech runs " + overBySeconds + " seconds over the limit — cut about " + Math.ceil(overBySeconds / 60 * wpm) + " words or speak a little faster."
    ];
    return { speakingSeconds: speakingSeconds, withinLimit: withinLimit, overBySeconds: overBySeconds, bells: bells, steps: steps };
  }

  /* ================= 2. Speech Word Counter and Pacer ================= */
  function paceMarks(text, wpm, markEverySeconds) {
    wpm = wpm == null ? 130 : num(wpm, "the speaking speed");
    markEverySeconds = markEverySeconds == null ? 30 : num(markEverySeconds, "the marker gap");
    if (wpm <= 0) throw new Error("The speaking speed must be more than 0 words per minute.");
    if (markEverySeconds <= 0) throw new Error("The marker gap must be more than 0 seconds.");
    var words = wordList(text);
    if (!words.length) throw new Error("Paste your speech first — there is no text to pace.");
    var totalSeconds = Math.round(words.length / wpm * 60);
    var marks = [];
    for (var t = markEverySeconds; ; t += markEverySeconds) {
      var idx = Math.floor(t * wpm / 60);
      if (idx >= words.length) break;
      if (idx > 0) marks.push({ second: t, wordIndex: idx });
    }
    var byIndex = {};
    marks.forEach(function (m) { byIndex[m.wordIndex] = m.second; });
    var parts = words.map(function (w, i) {
      if (byIndex[i] == null) return w;
      var s = byIndex[i];
      var label = "[" + Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2) + "]";
      return label + " " + w;
    });
    return { words: words.length, totalSeconds: totalSeconds, marks: marks, marked: parts.join(" ") };
  }

  /* ================= 3. Anchoring Script Outline Maker ================= */
  function anchoringMake(f) {
    f = f || {};
    var event = String(f.event == null ? "" : f.event).trim();
    if (!event) throw new Error("Give the event a name, like Annual Day or Farewell Function.");
    var segments = (Array.isArray(f.segments) ? f.segments : []).map(function (s) { return String(s == null ? "" : s).trim(); }).filter(Boolean);
    if (!segments.length) throw new Error("Add at least one programme item (segment) to the outline.");
    var host1 = String(f.host1 == null ? "" : f.host1).trim();
    var host2 = String(f.host2 == null ? "" : f.host2).trim();
    var lines = [];
    lines.push("ANCHORING SCRIPT — " + event);
    if (host1 || host2) {
      lines.push("Anchors: " + (host1 && host2 ? host1 + " & " + host2 : (host1 || host2)));
    }
    lines.push("");
    var n = 0;
    function section(title, bodyLines) {
      n++;
      lines.push(n + ". " + title);
      bodyLines.forEach(function (b) { lines.push("   " + b); });
      lines.push("");
    }
    section("Opening & Welcome", [
      "Welcome line: \"Good morning everyone, and a very warm welcome to " + event + "! We are delighted to have you with us today.\"",
      "(Fill in: name the chief guest and any special guests here.)"
    ]);
    section("Introduction of the Event", [
      "(Say in two or three lines what " + event + " is about and why everyone has gathered.)"
    ]);
    segments.forEach(function (seg) {
      section("Item: " + seg, [
        "Transition line: \"Now, please welcome … for " + seg + ".\"",
        "(Fill in: who is performing or presenting, and one line about them.)"
      ]);
    });
    section("Vote of Thanks", [
      "\"We thank our chief guest, our teachers, the performers and everyone who helped make " + event + " a success.\"",
      "(Fill in: thank sponsors, organisers and the audience by name where you can.)"
    ]);
    section("Closing", [
      "\"Thank you all for being with us. That brings " + event + " to a close — please travel home safely.\""
    ]);
    return lines.join("\n").replace(/\n+$/, "");
  }

  /* ================= 4. Elocution Passage Practice Maker ================= */
  var PASSAGES = [
    { id: "the-river", title: "The River", text: "The river runs to the sea. It does not hurry, and it does not stop." },
    { id: "the-old-tree", title: "The Old Tree", text: "The old tree has watched the village for a hundred years. Children play in its shade, travellers rest beneath its branches, and birds build their homes in its arms." },
    { id: "morning-in-the-fields", title: "Morning in the Fields", text: "The sun rises slowly over the fields. Dew shines on every leaf, the birds begin their songs, and the whole world smells fresh and new." },
    { id: "the-lighthouse", title: "The Lighthouse", text: "Every night, the lighthouse keeper climbs the winding stairs. He lights the great lamp, and its beam turns slowly over the dark sea, guiding the ships safely home." },
    { id: "rain-on-the-roof", title: "Rain on the Roof", text: "Listen to the rain on the roof! It taps, it drums, it whispers, and then it sings. The thirsty earth drinks deep, and the streets shine like mirrors." },
    { id: "the-mountain-path", title: "The Mountain Path", text: "The path up the mountain is steep and narrow. Step by careful step, the climbers rise above the clouds. Do they give up? Never. The view from the top is worth every step." },
    { id: "my-grandmothers-garden", title: "My Grandmother's Garden", text: "My grandmother's garden is small, but it is full of wonders. Roses climb the fence, bees hum among the flowers, and somewhere in the corner, a frog keeps watch over the rain barrel." }
  ];
  var Elocution = {
    PASSAGES: PASSAGES,
    practice: function (id, wpm) {
      wpm = wpm == null ? 130 : num(wpm, "the speaking speed");
      if (wpm <= 0) throw new Error("The speaking speed must be more than 0 words per minute.");
      var p = null;
      PASSAGES.forEach(function (x) { if (x.id === id) p = x; });
      if (!p) {
        // Audit fix: a pasted passage of your own is accepted (any text
        // with at least a few words); a bare unknown id still errors.
        var custom = String(id == null ? "" : id).trim();
        if (custom.split(/\s+/).filter(Boolean).length >= 4) {
          p = { id: "custom", title: "Your passage", text: custom };
        } else {
          throw new Error("Unknown passage \"" + id + "\" — choose one of the passages in the list, or paste your own passage in the box below.");
        }
      }
      var words = wordList(p.text).length;
      var seconds = Math.round(words / wpm * 60);
      var markedText = p.text.replace(/,/g, ", /").replace(/([.?!])/g, "$1 //");
      return { words: words, seconds: seconds, markedText: markedText };
    }
  };

  /* ================= 5. Tongue Twister Practice Cards ================= */
  var TWISTERS = [
    { text: "She sells seashells by the seashore", sound: "sh and s", level: "medium" },
    { text: "Peter Piper picked a peck of pickled peppers", sound: "p", level: "medium" },
    { text: "Red lorry, yellow lorry", sound: "r and l", level: "hard" },
    { text: "Kaccha papad, pakka papad", sound: "k and p", level: "medium", note: "Hindi favourite — कच्चा पापड़, पक्का पापड़" },
    { text: "How much wood would a woodchuck chuck if a woodchuck could chuck wood", sound: "w and ch", level: "hard" },
    { text: "Betty Botter bought some butter", sound: "b and t", level: "medium" },
    { text: "Fuzzy Wuzzy was a bear. Fuzzy Wuzzy had no hair", sound: "z and w", level: "easy" },
    { text: "A big black bug bit a big black dog", sound: "b", level: "easy" },
    { text: "Three free throws", sound: "th and r", level: "easy" },
    { text: "Toy boat, toy boat, toy boat", sound: "t and b", level: "hard" },
    { text: "Unique New York", sound: "n and y", level: "hard" },
    { text: "Rubber baby buggy bumpers", sound: "b", level: "medium" },
    { text: "I wish to wish the wish you wish", sound: "w and sh", level: "medium" },
    { text: "Black bug bit a big black bear", sound: "b", level: "medium" },
    { text: "Green glass globes glow greenly", sound: "g", level: "medium" },
    { text: "Susie works in a shoeshine shop", sound: "s and sh", level: "medium" },
    { text: "Six slippery snails slid slowly seaward", sound: "s", level: "medium" },
    { text: "Lesser leather never weathered wetter weather better", sound: "th", level: "hard" },
    { text: "Near an ear, a nearer ear, a nearly eerie ear", sound: "ear sounds", level: "hard" },
    { text: "Pad kid poured curd pulled cod", sound: "p, k and d", level: "hard" },
    { text: "Fred fed Ted bread, and Ted fed Fred bread", sound: "f, t and d", level: "medium" },
    { text: "Peetal ke paateel mein papita peela peela", sound: "p and t", level: "medium", note: "Hindi favourite — पीतल के पतीले में पपीता पीला पीला" }
  ];
  var Twisters = {
    TWISTERS: TWISTERS,
    draw: function (seed, count) {
      seed = seed == null ? 42 : num(seed, "the seed");
      count = count == null ? 5 : Math.floor(num(count, "the number of cards"));
      if (count < 1) throw new Error("Draw at least 1 card.");
      if (count > TWISTERS.length) count = TWISTERS.length;
      var rng = mulberry32(seed);
      var cards = shuffledCopy(TWISTERS, rng).slice(0, count);
      var sheet = cards.map(function (c, i) {
        return "Card " + (i + 1) + " (" + c.level + ", practises: " + c.sound + ")\n" + c.text + "\nSay it slowly once, then faster, three times in a row.";
      }).join("\n\n");
      return { cards: cards, sheet: sheet };
    }
  };

  /* ================= 6. Pronunciation Syllable Splitter ================= */
  var DIGRAPHS = ["ch", "sh", "th", "ph", "ck", "ng"];
  function unitLengths(cluster) {
    var lens = [], i = 0;
    while (i < cluster.length) {
      if (i + 1 < cluster.length && DIGRAPHS.indexOf(cluster.slice(i, i + 2)) !== -1) { lens.push(2); i += 2; }
      else { lens.push(1); i += 1; }
    }
    return lens;
  }
  // Dictionary splits for common words the vowel-group method gets
  // wrong (audit fix): syllabic consonants (rhythm = rhy-thm) and
  // hiatus pairs (pronunciation = pro-nun-ci-a-tion, 5 not 4).
  var SYLLABLE_DICT = {
    rhythm: ["rhy", "thm"], pronunciation: ["pro", "nun", "ci", "a", "tion"],
    syllable: ["syl", "la", "ble"], every: ["ev", "ery"], family: ["fam", "i", "ly"],
    different: ["dif", "fer", "ent"], chocolate: ["choc", "late"], business: ["busi", "ness"],
    interesting: ["in", "ter", "est", "ing"], temperature: ["tem", "per", "a", "ture"],
    vegetable: ["veg", "e", "ta", "ble"], comfortable: ["com", "fort", "a", "ble"],
    Wednesday: ["wednes", "day"], february: ["feb", "ru", "ary"], library: ["li", "brar", "y"]
  };
  function splitSyllables(word) {
    var w = String(word == null ? "" : word).toLowerCase().replace(/[^a-z]/g, "");
    if (!w) throw new Error("Enter a word with letters in it.");
    if (SYLLABLE_DICT[w]) {
      var d = SYLLABLE_DICT[w].slice();
      return { syllables: d, count: d.length, text: d.join("-") };
    }
    function isVowelAt(i) {
      var c = w.charAt(i);
      if ("aeiou".indexOf(c) !== -1) return true;
      if (c === "y" && i > 0 && "aeiou".indexOf(w.charAt(i - 1)) === -1) return true;
      return false;
    }
    // Vowel groups = the syllable nuclei.
    var groups = [], i = 0;
    while (i < w.length) {
      if (isVowelAt(i)) {
        var s = i;
        while (i < w.length && isVowelAt(i)) i++;
        groups.push({ start: s, end: i });
      } else i++;
    }
    // Hiatus: in -cia-/-tia-/-cio-/-tio- the i and the following vowel
    // are TWO syllables (ci-a-tion), so split those vowel groups.
    var splitGroups = [];
    groups.forEach(function (g) {
      var seg = w.slice(g.start, g.end);
      var prevCh = g.start > 0 ? w.charAt(g.start - 1) : "";
      if (seg.length === 2 && (seg === "ia" || seg === "io") && (prevCh === "c" || prevCh === "t")) {
        splitGroups.push({ start: g.start, end: g.start + 1 });
        splitGroups.push({ start: g.start + 1, end: g.end });
      } else splitGroups.push(g);
    });
    groups = splitGroups;
    // A final silent "e" (the last letter, after a consonant, word longer
    // than 2 letters) forms no syllable of its own — except consonant + "le"
    // at the end, where "le" IS a syllable and the l joins the nucleus.
    if (w.length > 2 && w.charAt(w.length - 1) === "e") {
      var before = w.charAt(w.length - 2);
      var lastG = groups[groups.length - 1];
      if ("aeiou".indexOf(before) === -1 && !isVowelAt(w.length - 2) && lastG && lastG.start === w.length - 1) {
        if (before === "l" && w.length > 3 && "aeiou".indexOf(w.charAt(w.length - 3)) === -1 && !isVowelAt(w.length - 3)) {
          lastG.start = w.length - 2;
        } else {
          groups.pop();
        }
      }
    }
    if (!groups.length) {
      // No vowel letters at all: a final -thm/-sm/-thm-style cluster is a
      // syllabic consonant — count it as its own syllable.
      var m2 = w.match(/^(.*?)(thm|sm|thm|spm)$/);
      if (m2 && m2[1]) return { syllables: [m2[1], m2[2]], count: 2, text: m2[1] + "-" + m2[2] };
      return { syllables: [w], count: 1, text: w };
    }
    var syllables = [], pos = 0;
    for (var g = 0; g < groups.length; g++) {
      var end;
      if (g === groups.length - 1) {
        end = w.length;
      } else {
        var cluster = w.slice(groups[g].end, groups[g + 1].start);
        var lens = unitLengths(cluster);
        // One consonant unit goes with the NEXT syllable; with two or more
        // units, the first unit stays behind as the coda.
        var coda = lens.length >= 2 ? lens[0] : 0;
        end = groups[g].end + coda;
      }
      syllables.push(w.slice(pos, end));
      pos = end;
    }
    return { syllables: syllables, count: syllables.length, text: syllables.join("-") };
  }

  /* ================= 7. Story Writing Prompt Maker ================= */
  var STORY_BANKS = {
    characters: [
      "a young lighthouse keeper", "a curious schoolgirl", "an old clockmaker",
      "a young railway porter", "a girl who loves maps", "a retired schoolteacher",
      "a boy with a pet parrot", "a young fisherwoman", "a travelling storyteller",
      "a shy young gardener", "a clever village potter", "a young astronomer"
    ],
    settings: [
      "at a railway platform", "in a small hill town", "on a monsoon evening",
      "beside a slow river", "in a busy bazaar", "at the edge of a mango orchard",
      "in an old library", "on a houseboat", "in a desert village",
      "at a village fair", "in a lighthouse by the sea", "on a night train"
    ],
    objects: [
      "a brass key", "a map drawn on cloth", "a wooden flute",
      "a letter that was never posted", "a silver compass", "a box of glass marbles",
      "a seed that glows at night", "a pocket watch that runs backwards",
      "a notebook written in someone else's handwriting", "a tiny brass telescope",
      "a jar of fireflies", "a clay lamp that never goes out"
    ],
    problems: [
      "a storm is coming and the bridge is broken", "the village well has run dry",
      "someone has taken the festival drums", "the last train leaves in one hour",
      "a letter must reach the next town before sunrise", "the lighthouse lamp has gone out",
      "every clock in town has stopped at the same minute", "the river has changed its course",
      "a baby elephant is lost in the forest", "the fair begins tomorrow and the main tent is torn",
      "no one in the village can remember the old song", "the library door is locked from the inside"
    ],
    twists: [
      "the stranger who helps is the one who caused the trouble",
      "the object was never lost — it was hidden on purpose",
      "the youngest child in the story knew the answer all along",
      "the journey matters more than the treasure",
      "the hero must give away the very thing they found",
      "everything happens again on the same day, exactly one year later",
      "the villain turns out to be protecting something precious",
      "the map leads back to the hero's own home",
      "the problem solves itself when everyone stops arguing",
      "the story ends where it began, but everything has changed",
      "a small act of kindness from the beginning saves the day",
      "the hero discovers the story is being written by someone in it"
    ]
  };
  var StoryPrompts = {
    BANKS: STORY_BANKS,
    make: function (seed) {
      seed = seed == null ? 42 : num(seed, "the seed");
      var rng = mulberry32(seed);
      function pick(bank) { return bank[Math.floor(rng() * bank.length)]; }
      var character = pick(STORY_BANKS.characters);
      var setting = pick(STORY_BANKS.settings);
      var object = pick(STORY_BANKS.objects);
      var problem = pick(STORY_BANKS.problems);
      var twist = pick(STORY_BANKS.twists);
      var prompt = "Write a story about " + character + " " + setting + ", who finds " + object +
        ". But there is a problem: " + problem + ". Twist: " + twist + ".";
      return { character: character, setting: setting, object: object, problem: problem, twist: twist, prompt: prompt };
    }
  };

  /* ================= 8. Poem Rhyme Scheme Checker ================= */
  function rhymeKey(rawWord) {
    var w = String(rawWord == null ? "" : rawWord).toLowerCase().replace(/[^a-z]/g, "");
    if (!w) return "";
    // Drop a final silent e after a consonant before finding the rhyming part.
    if (w.length > 2 && w.charAt(w.length - 1) === "e" && "aeiou".indexOf(w.charAt(w.length - 2)) === -1) {
      w = w.slice(0, -1);
    }
    function isVowelAt(i) { return "aeiou".indexOf(w.charAt(i)) !== -1; }
    var hasVowel = false, i;
    for (i = 0; i < w.length; i++) if (isVowelAt(i)) hasVowel = true;
    // Find the LAST vowel group (y counts as a vowel only if there is no other).
    var lastStart = -1;
    i = 0;
    while (i < w.length) {
      var v = isVowelAt(i) || (!hasVowel && w.charAt(i) === "y");
      if (v) {
        lastStart = i;
        while (i < w.length && (isVowelAt(i) || (!hasVowel && w.charAt(i) === "y"))) i++;
      } else i++;
    }
    if (lastStart === -1) return w;
    return w.slice(lastStart);
  }
  // Rhyme dictionary for common line-ending words whose rhyme is NOT
  // visible from spelling (audit fix — blue/you was missed, scoring the
  // Roses-are-red quatrain ABCD instead of ABCB). Words not in the
  // dictionary fall back to the spelling key, and the tool labels its
  // result a spelling-based estimate.
  var RHYME_DICT = {
    blue: "oo", you: "oo", too: "oo", two: "oo", shoe: "oo", through: "oo", true: "oo", new: "oo", knew: "oo", flew: "oo", do: "oo",
    day: "ay", way: "ay", say: "ay", play: "ay", may: "ay", away: "ay", stay: "ay", grey: "ay", gray: "ay", they: "ay", weigh: "ay",
    night: "ite", light: "ite", right: "ite", bright: "ite", sight: "ite", height: "ite", flight: "ite",
    red: "ed", bed: "ed", said: "ed", dead: "ed", head: "ed", bread: "ed",
    love: "uv", move: "oov", above: "uv", dove: "uv",
    heart: "art", part: "art", start: "art",
    go: "oh", so: "oh", know: "oh", show: "oh", snow: "oh", though: "oh", toe: "oh",
    sea: "ee", see: "ee", be: "ee", tree: "ee", free: "ee", me: "ee", we: "ee", key: "ee",
    sky: "y", fly: "y", high: "y", by: "y", my: "y", try: "y", why: "y",
    down: "own", town: "own", brown: "own", crown: "own",
    rain: "ain", again: "ain", pain: "ain", train: "ain", plain: "ain",
    sun: "un", fun: "un", run: "un", one: "un", done: "un", son: "un",
    song: "ong", long: "ong", along: "ong",
    fire: "ire", higher: "ire",
    home: "ome", alone: "one-sound", stone: "one-sound", own: "one-sound"
  };
  function rhymeScheme(text) {
    var rawLines = String(text == null ? "" : text).split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (rawLines.length < 2) throw new Error("Paste a poem with at least two lines.");
    var keyToLetter = {}, nextLetter = 0;
    var letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    var lines = rawLines.map(function (line) {
      var words = line.split(/\s+/);
      var lastWord = words[words.length - 1].replace(/[^A-Za-z']/g, "");
      var key = RHYME_DICT[lastWord.toLowerCase()] || rhymeKey(lastWord);
      if (!(key in keyToLetter)) {
        keyToLetter[key] = nextLetter < 26 ? letters.charAt(nextLetter) : letters.charAt(nextLetter % 26) + Math.floor(nextLetter / 26);
        nextLetter++;
      }
      return { line: line, lastWord: lastWord, key: key, letter: keyToLetter[key] };
    });
    return { lines: lines, scheme: lines.map(function (l) { return l.letter; }).join("") };
  }

  /* ================= 9. Story Character Name Maker ================= */
  var NAME_BANKS = {
    indianFirstMale: ["Aarav", "Arjun", "Rohan", "Kabir", "Vihaan", "Aditya", "Krishna", "Pranav", "Nikhil", "Varun", "Rahul", "Kiran", "Dev", "Anand", "Vikram", "Sanjay", "Manoj", "Rajesh", "Amit", "Suraj", "Tarun", "Yash", "Harsh", "Mohit", "Gaurav", "Deepak"],
    indianFirstFemale: ["Asha", "Meera", "Priya", "Ananya", "Kavya", "Divya", "Lakshmi", "Radha", "Sita", "Geeta", "Nisha", "Pooja", "Ritu", "Sana", "Tara", "Ishita", "Kriti", "Neha", "Shreya", "Vandana", "Aisha", "Rekha", "Sunita", "Malini", "Deepa"],
    indianSurnames: ["Rao", "Sharma", "Iyer", "Patel", "Reddy", "Nair", "Gupta", "Khan", "Das", "Menon", "Joshi", "Verma", "Pillai", "Singh", "Chandra", "Bhatt", "Kulkarni", "Agarwal", "Bose", "Chatterjee", "Desai"],
    storyFirst: ["Oliver", "Emma", "Liam", "Sophia", "Noah", "Ava", "Lucas", "Mia", "Ethan", "Zara", "Felix", "Clara", "Hugo", "Ivy", "Leo", "Nora", "Elias", "Ruby", "Owen", "Stella"],
    storyLast: ["Bennett", "Carter", "Dawson", "Ellis", "Foster", "Grant", "Harper", "Irving", "Jennings", "Keller", "Lawson", "Mercer", "Norton", "Osborn", "Parker"]
  };
  var NameMaker = {
    BANKS: NAME_BANKS,
    make: function (seed, count, set, gender) {
      seed = seed == null ? 42 : num(seed, "the seed");
      count = count == null ? 5 : Math.floor(num(count, "the number of names"));
      set = set == null ? "indian" : String(set).toLowerCase();
      gender = gender == null ? "mixed" : String(gender).toLowerCase();
      if (set !== "indian" && set !== "story") throw new Error("Choose the name set: indian or story.");
      if (gender !== "male" && gender !== "female" && gender !== "mixed") throw new Error("Choose the gender: male, female or mixed.");
      if (count < 1) throw new Error("Draw at least 1 name.");
      var rng = mulberry32(seed);
      function pick(bank) { return bank[Math.floor(rng() * bank.length)]; }
      var names = [], usedLast = {}, guard = 0;
      while (names.length < count && guard < count * 200) {
        guard++;
        var first, last;
        if (set === "indian") {
          var bank = gender === "male" ? NAME_BANKS.indianFirstMale
            : gender === "female" ? NAME_BANKS.indianFirstFemale
            : (rng() < 0.5 ? NAME_BANKS.indianFirstMale : NAME_BANKS.indianFirstFemale);
          first = pick(bank);
          last = pick(NAME_BANKS.indianSurnames);
        } else {
          first = pick(NAME_BANKS.storyFirst);
          last = pick(NAME_BANKS.storyLast);
        }
        var full = first + " " + last;
        // Surnames do not repeat inside one cast (audit fix) — retry with
        // a fresh draw while unused surnames remain for this request.
        var surnamesAvailable = set === "indian" ? NAME_BANKS.indianSurnames.length : NAME_BANKS.storyLast.length;
        if (usedLast[last] && names.length < surnamesAvailable && guard < count * 200 - 1) continue;
        if (names.indexOf(full) === -1) { names.push(full); usedLast[last] = true; }
      }
      if (names.length < count) throw new Error("Could not draw that many different names — try a smaller number.");
      return { names: names };
    }
  };

  /* ================= 10. Dialogue Writing Worksheet ================= */
  function dialogueMake(script) {
    var raw = String(script == null ? "" : script).split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (!raw.length) throw new Error("Paste a script first — lines like \"Asha: Hello!\".");
    var lines = raw.map(function (line, i) {
      var colon = line.indexOf(":");
      if (colon === -1) throw new Error("Line " + (i + 1) + " has no colon — write it as \"Name: spoken text\".");
      var speaker = line.slice(0, colon).trim();
      var text = line.slice(colon + 1).trim();
      if (!speaker || !text) throw new Error("Line " + (i + 1) + " needs both a speaker name and some spoken text.");
      return { speaker: speaker, text: text };
    });
    var speakers = [];
    lines.forEach(function (l) { if (speakers.indexOf(l.speaker) === -1) speakers.push(l.speaker); });
    var formatted = "DIALOGUE\n" + lines.map(function (l) {
      return l.speaker + ": \u201C" + l.text + "\u201D";
    }).join("\n");
    function exerciseText(text) {
      // Lowercase the first letter of each sentence (unless it is "I"),
      // then remove the sentence punctuation for the student to restore.
      var sentences = text.split(/([.?!]+)/);
      var out = [];
      for (var i = 0; i < sentences.length; i += 2) {
        var s = (sentences[i] || "").trim();
        if (!s) continue;
        var firstWord = s.split(/\s+/)[0];
        if (firstWord !== "I" && firstWord.indexOf("I'") !== 0) {
          s = s.charAt(0).toLowerCase() + s.slice(1);
        }
        out.push(s);
      }
      return out.join(" ").replace(/\s+/g, " ").trim();
    }
    var exercise = "DIALOGUE — YOUR TURN\nAdd the missing speech punctuation:\n" + lines.map(function (l) {
      return l.speaker + ": " + exerciseText(l.text);
    }).join("\n");
    return { speakers: speakers, lines: lines, formatted: formatted, exercise: exercise, answerKey: formatted };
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
  function val(wrap, cls) { return parseFloat(wrap.querySelector("." + cls).value); }
  function txt(wrap, cls) { return wrap.querySelector("." + cls).value; }
  function pre(text) { return '<pre class="sheet">' + TK.esc(text) + "</pre>"; }
  function mmss(s) { return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }

  /* ================= 1. Debate Speech Timer ================= */
  TK.register("debate-speech-timer", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Your speech script (the word count is worked out from this)</span><textarea class="f-script" rows="6">Honourable judges and friends, I stand before you to argue that school students should learn a skill with their hands. Marks matter, but so do the things marks cannot measure: patience, courage and the joy of making something real.</textarea></label>' +
      '<label class="fld"><span>Your speaking speed (words per minute)</span><input type="number" class="f-wpm" value="130" step="1" min="1"></label>' +
      '<label class="fld"><span>…or paste your own passage (this wins over the list above)</span><textarea class="f-custom" rows="3" placeholder="Paste any passage here to practise it instead"></textarea></label>' +
      '<label class="fld"><span>Time limit (seconds)</span><input type="number" class="f-limit" value="240" step="1" min="1"></label>' +
      '<p class="note">School debates commonly allow 3–4 minutes; adjust the limit to your competition. The warning bell rings one minute before the limit and the final bell at the limit.</p>' +
      '<div class="tool-out out"></div>' +
      '<div class="stopwatch"><p><strong>Practice stopwatch:</strong> <span class="sw-time">0:00</span> <span class="sw-bell"></span></p>' +
      '<button type="button" class="sw-start">Start</button> <button type="button" class="sw-pause">Pause</button> <button type="button" class="sw-reset">Reset</button></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    var swTime = wrap.querySelector(".sw-time"), swBell = wrap.querySelector(".sw-bell");
    var swSecs = 0, swTimer = null;
    function swShow() { swTime.textContent = mmss(swSecs); }
    function swStop() { if (swTimer !== null) { clearInterval(swTimer); swTimer = null; } }
    wrap.querySelector(".sw-start").addEventListener("click", function () {
      if (swTimer !== null) return;
      swTimer = setInterval(function () {
        swSecs++;
        swShow();
        try {
          var plan = speechPlan(wordList(txt(wrap, "f-script")).length, val(wrap, "f-wpm") || 130, val(wrap, "f-limit") || 240);
          plan.bells.forEach(function (b) { if (b.second === swSecs) swBell.textContent = "🔔 " + b.label + "!"; });
        } catch (e) { /* plan errors are shown in the output area */ }
      }, 1000);
    });
    wrap.querySelector(".sw-pause").addEventListener("click", swStop);
    wrap.querySelector(".sw-reset").addEventListener("click", function () { swStop(); swSecs = 0; swBell.textContent = ""; swShow(); });
    function update() {
      try {
        var wc = wordList(txt(wrap, "f-script")).length;
        var r = speechPlan(wc, val(wrap, "f-wpm"), val(wrap, "f-limit"));
        out.innerHTML = statGrid([
          ["Words in script", wc],
          ["Speaking time", mmss(r.speakingSeconds) + " (" + r.speakingSeconds + "s)"],
          ["Fits the limit?", r.withinLimit ? "Yes" : "No — " + r.overBySeconds + "s over"],
          ["Bells", r.bells.map(function (b) { return mmss(b.second) + " — " + b.label; }).join(" · ")]
        ]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, speechPlan);

  /* ================= 2. Speech Word Counter and Pacer ================= */
  TK.register("speech-word-counter-and-pacer", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Your speech</span><textarea class="f-text" rows="6">Good morning everyone. Today I will speak about the trees in our school garden, why they matter, and what each one of us can do to protect them for the children who come after us.</textarea></label>' +
      '<label class="fld"><span>Your speaking speed (words per minute)</span><input type="number" class="f-wpm" value="130" step="1" min="1"></label>' +
      '<label class="fld"><span>Put a time marker every (seconds)</span><input type="number" class="f-mark" value="30" step="1" min="1"></label>' +
      '<p class="note">Markers like [0:30] show where you should be at that time if you keep a steady pace. If you reach a marker early, slow down; if you reach it late, pick up the pace a little.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = paceMarks(txt(wrap, "f-text"), val(wrap, "f-wpm"), val(wrap, "f-mark"));
        out.innerHTML = statGrid([
          ["Words", r.words],
          ["Total time", mmss(r.totalSeconds) + " (" + r.totalSeconds + "s)"],
          ["Markers placed", r.marks.length]
        ]) + "<p><strong>Your speech with pace markers</strong></p>" + pre(r.marked);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, paceMarks);

  /* ================= 3. Anchoring Script Outline Maker ================= */
  TK.register("anchoring-script-outline-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Event name</span><input type="text" class="f-event" value="Annual Day"></label>' +
      '<label class="fld"><span>Anchor 1</span><input type="text" class="f-h1" value="Asha"></label>' +
      '<label class="fld"><span>Anchor 2 (optional)</span><input type="text" class="f-h2" value="Ravi"></label>' +
      '<label class="fld"><span>Programme items (one per line, in order)</span><textarea class="f-segs" rows="4">Dance by Class 5\nPrize Distribution</textarea></label>' +
      '<p class="note">The outline gives you the shape of the script — welcome, introduction, one section per item with a transition line, vote of thanks and closing. Fill in the bracketed parts with your own words.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = anchoringMake({
          event: txt(wrap, "f-event"), host1: txt(wrap, "f-h1"), host2: txt(wrap, "f-h2"),
          segments: txt(wrap, "f-segs").split(/\r?\n/)
        });
        out.innerHTML = pre(r);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, anchoringMake);

  /* ================= 4. Elocution Passage Practice Maker ================= */
  TK.register("elocution-passage-practice-maker", function (root) {
    var opts = PASSAGES.map(function (p) {
      return '<option value="' + TK.esc(p.id) + '">' + TK.esc(p.title) + "</option>";
    }).join("");
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Passage</span><select class="f-id">' + opts + '</select></label>' +
      '<label class="fld"><span>Your speaking speed (words per minute)</span><input type="number" class="f-wpm" value="130" step="1" min="1"></label>' +
      '<p class="note">All ' + PASSAGES.length + ' passages here are original practice passages written for this tool. Pauses are marked / for a short pause (at a comma) and // for a longer pause (at the end of a sentence).</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var custom = txt(wrap, "f-custom").trim();
        var id = custom || wrap.querySelector(".f-id").value;
        var p = null;
        PASSAGES.forEach(function (x) { if (x.id === id) p = x; });
        if (!p && custom) p = { title: "Your passage" };
        var r = Elocution.practice(id, val(wrap, "f-wpm"));
        out.innerHTML = statGrid([
          ["Passage", p.title],
          ["Words", r.words],
          ["Delivery time", mmss(r.seconds) + " (" + r.seconds + "s)"]
        ]) + "<p><strong>Passage with pause marks</strong></p>" + pre(r.markedText);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, Elocution);

  /* ================= 5. Tongue Twister Practice Cards ================= */
  TK.register("tongue-twister-practice-cards", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Draw number (same number = same cards)</span><input type="number" class="f-seed" value="7" step="1"></label>' +
      '<label class="fld"><span>Number of cards</span><input type="number" class="f-count" value="5" step="1" min="1" max="' + TWISTERS.length + '"></label>' +
      '<p class="note">This set has ' + TWISTERS.length + ' traditional tongue twisters — classic English sets and Indian favourites. Say each card slowly first, then faster, three times in a row without a mistake.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = Twisters.draw(val(wrap, "f-seed"), val(wrap, "f-count"));
        out.innerHTML = pre(r.sheet);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, Twisters);

  /* ================= 6. Pronunciation Syllable Splitter ================= */
  TK.register("pronunciation-syllable-splitter", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Word</span><input type="text" class="f-word" value="computer"></label>' +
      '<p class="note">Method (a teaching approximation, not a dictionary): the word is split by its vowel sounds. One consonant between two vowel sounds goes with the next syllable (ba-na-na); two or more consonants split after the first (hel-lo, com-pu-ter); the pairs ch, sh, th, ph, ck and ng stay together. A final silent e forms no syllable, except consonant + le at the end, which is a syllable (ta-ble). Some words will differ from a dictionary — use it for reading practice, not as the final word.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = splitSyllables(txt(wrap, "f-word"));
        out.innerHTML = statGrid([["Syllables", r.text], ["Syllable count", r.count], ["Parts", r.syllables.join(" · ")]]);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, splitSyllables);

  /* ================= 7. Story Writing Prompt Maker ================= */
  TK.register("story-writing-prompt-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Draw number (same number = same prompt)</span><input type="number" class="f-seed" value="11" step="1"></label>' +
      '<p class="note">Each draw picks one character, one setting, one special object, one problem and one twist from banks of ' + STORY_BANKS.characters.length + ' characters, ' + STORY_BANKS.settings.length + ' settings, ' + STORY_BANKS.objects.length + ' objects, ' + STORY_BANKS.problems.length + ' problems and ' + STORY_BANKS.twists.length + ' twists.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = StoryPrompts.make(val(wrap, "f-seed"));
        out.innerHTML = statGrid([
          ["Character", r.character], ["Setting", r.setting], ["Special object", r.object],
          ["Problem", r.problem], ["Twist", r.twist]
        ]) + "<p><strong>Your prompt</strong></p>" + pre(r.prompt);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, StoryPrompts);

  /* ================= 8. Poem Rhyme Scheme Checker ================= */
  TK.register("poem-rhyme-scheme-checker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Your poem (one line per line of the poem)</span><textarea class="f-poem" rows="5">The cat sat on the mat\nThe dog ran in the sun\nThe bird flew over the mat\nThe boy had lots of fun</textarea></label>' +
      '<p class="note">How it works: the last word of each line is looked up in a small rhyme dictionary of common words first (blue and you rhyme, even though they are spelled differently), and only words outside the dictionary are reduced to a spelling-based rhyming part. So the scheme is a spelling-based estimate with dictionary help — a teaching aid, not a perfect ear.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = rhymeScheme(txt(wrap, "f-poem"));
        var rows = r.lines.map(function (l) {
          return "<p>" + TK.esc(l.letter) + " — " + TK.esc(l.line) + " <em>(ends: " + TK.esc(l.lastWord) + " → \u201C" + TK.esc(l.key) + "\u201D)</em></p>";
        }).join("");
        out.innerHTML = statGrid([["Rhyme scheme", r.scheme], ["Lines", r.lines.length]]) + rows;
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, rhymeScheme);

  /* ================= 9. Story Character Name Maker ================= */
  TK.register("story-character-name-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Draw number (same number = same cast)</span><input type="number" class="f-seed" value="5" step="1"></label>' +
      '<label class="fld"><span>Number of names</span><input type="number" class="f-count" value="4" step="1" min="1"></label>' +
      '<label class="fld"><span>Name set</span><select class="f-set"><option value="indian" selected>Indian names</option><option value="story">Story-world names</option></select></label>' +
      '<label class="fld"><span>Characters</span><select class="f-gender"><option value="female" selected>Girls / women</option><option value="male">Boys / men</option><option value="mixed">Mixed</option></select></label>' +
      '<p class="note">Banks: ' + NAME_BANKS.indianFirstMale.length + ' Indian boys\u2019 first names, ' + NAME_BANKS.indianFirstFemale.length + ' Indian girls\u2019 first names, ' + NAME_BANKS.indianSurnames.length + ' Indian surnames, ' + NAME_BANKS.storyFirst.length + ' story-world first names and ' + NAME_BANKS.storyLast.length + ' story-world surnames. The gender choice applies to the Indian set; story-world first names are a mixed bank.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = NameMaker.make(val(wrap, "f-seed"), val(wrap, "f-count"), wrap.querySelector(".f-set").value, wrap.querySelector(".f-gender").value);
        out.innerHTML = "<p><strong>Your cast</strong></p>" + r.names.map(function (n, i) {
          return "<p>" + (i + 1) + ". " + TK.esc(n) + "</p>";
        }).join("");
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, NameMaker);

  /* ================= 10. Dialogue Writing Worksheet ================= */
  TK.register("dialogue-writing-worksheet", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Your script (one line per speech, written as Name: spoken text)</span><textarea class="f-script" rows="4">Asha: Hello! How are you?\nRavi: I am fine.</textarea></label>' +
      '<p class="note">The exercise version removes the quotation marks, lowercases the first letter of each sentence (the word "I" keeps its capital) and removes the end punctuation, so the student has to restore all of it. The correctly punctuated version below is the answer key.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = dialogueMake(txt(wrap, "f-script"));
        out.innerHTML = statGrid([["Speakers", r.speakers.join(", ")], ["Lines", r.lines.length]]) +
          "<p><strong>Exercise — for the student</strong></p>" + pre(r.exercise) +
          "<p><strong>Answer key — for the teacher or parent</strong></p>" + pre(r.answerKey);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, dialogueMake);
})();
