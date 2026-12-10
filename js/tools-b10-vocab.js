// ToolKaro Batch 10 — Language & Writing, Cluster B: Vocabulary & word tools.
// All logic is pure and deterministic, exposed as the third argument to
// TK.register so tests can call it without driving the UI. Original code and
// original curated word lists (common school-level English).
(function () {
  "use strict";

  /* ---------- helpers (same pattern as tools-b8-units.js) ---------- */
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
  function normWord(w) { return String(w == null ? "" : w).trim().toLowerCase(); }
  function mulberry32(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(arr, rnd) {
    var out = arr.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }
  // Parse "word:a,b,c|word2:d,e" style compact tables.
  function parseMap(raw) {
    var map = {};
    raw.split("|").forEach(function (part) {
      var idx = part.indexOf(":");
      if (idx === -1) return;
      map[part.slice(0, idx).trim()] = part.slice(idx + 1).split(",").map(function (s) { return s.trim(); });
    });
    return map;
  }

  /* ================= 1. Synonym Finder =================
     Compact table: word:syn1,syn2,... — 140 common words. */
  var SYN_RAW =
    "happy:glad,joyful,cheerful,pleased,delighted|big:large,huge,enormous,vast,massive|fast:quick,rapid,speedy,swift|begin:start,commence,open,launch|" +
    "small:little,tiny,miniature,compact|good:fine,nice,excellent,pleasant|bad:poor,awful,terrible,nasty|beautiful:lovely,pretty,handsome,graceful|" +
    "clever:smart,bright,intelligent,sharp|funny:amusing,humorous,comical,witty|brave:bold,courageous,fearless,valiant|calm:peaceful,quiet,relaxed,serene|" +
    "angry:cross,furious,annoyed,mad|sad:unhappy,sorrowful,gloomy,miserable|easy:simple,effortless,straightforward|difficult:hard,tough,challenging,tricky|" +
    "strong:powerful,sturdy,tough,mighty|weak:feeble,frail,delicate|rich:wealthy,affluent,prosperous|poor:needy,broke,impoverished|" +
    "new:fresh,recent,modern,brand-new|old:ancient,aged,antique|young:youthful,juvenile,junior|hot:heated,boiling,scorching|" +
    "cold:chilly,freezing,icy,frosty|bright:shining,brilliant,radiant|dark:dim,gloomy,shadowy|loud:noisy,deafening,booming|" +
    "quiet:silent,still,hushed|slow:unhurried,gradual,leisurely|high:tall,lofty,elevated|low:low-lying,shallow,depressed,quiet (of a sound)|" +
    "deep:profound,bottomless,intense|wide:broad,vast,spacious|narrow:slim,thin,restricted|heavy:weighty,dense,massive|" +
    "light:bright,pale,gentle|clean:tidy,spotless,pure|dirty:filthy,soiled,grimy|safe:secure,protected,sheltered|" +
    "dangerous:risky,hazardous,unsafe|important:significant,essential,vital|famous:well-known,celebrated,renowned|kind:gentle,caring,generous,thoughtful|" +
    "cruel:unkind,merciless,brutal|polite:courteous,well-mannered,respectful|rude:impolite,discourteous,insolent|honest:truthful,sincere,frank|" +
    "busy:occupied,engaged,active|tired:weary,exhausted,sleepy|hungry:famished,starving,peckish|thirsty:parched,dry,dehydrated|" +
    "full:filled,packed,complete|empty:vacant,bare,hollow|near:close,nearby,adjacent|far:distant,remote,faraway|" +
    "early:prompt,advance,beforehand|late:delayed,overdue,tardy|right:correct,accurate,proper|wrong:incorrect,false,mistaken|" +
    "true:real,genuine,accurate|false:untrue,fake,incorrect|sure:certain,confident,positive|proud:pleased,satisfied,dignified|" +
    "shy:bashful,timid,reserved|friendly:kind,warm,sociable,amiable|lonely:alone,solitary,lonesome|lovely:beautiful,charming,delightful|" +
    "pretty:attractive,lovely,good-looking|ugly:unsightly,hideous,plain|neat:tidy,orderly,trim|messy:untidy,disordered,cluttered|" +
    "soft:gentle,smooth,spongy|smooth:even,flat,polished|rough:uneven,coarse,harsh|sharp:pointed,keen,edged|" +
    "sweet:sugary,honeyed,pleasant|sour:tart,acidic,bitter|bitter:sharp,harsh,sour|fresh:new,fresh-smelling,cool|" +
    "dry:parched,arid,dehydrated|wet:damp,soaked,moist|warm:heated,cosy,tepid|cool:chilly,breezy,refreshing|" +
    "cheap:inexpensive,low-priced,budget|expensive:costly,dear,pricey|helpful:useful,handy,supportive|harmful:damaging,dangerous,injurious|" +
    "careful:cautious,attentive,thorough|careless:reckless,negligent,sloppy|lucky:fortunate,lucky-break,blessed|afraid:frightened,scared,fearful|" +
    "surprised:astonished,amazed,startled|excited:thrilled,eager,animated|bored:uninterested,weary,tired|interested:curious,keen,engaged|" +
    "worried:anxious,concerned,uneasy|relaxed:calm,at ease,restful|nervous:anxious,tense,jittery|confident:sure,self-assured,positive|" +
    "curious:inquisitive,interested,nosy|serious:solemn,grave,earnest|silly:foolish,absurd,goofy|strange:odd,unusual,peculiar|" +
    "normal:usual,ordinary,regular|special:particular,exceptional,unique|common:ordinary,usual,frequent|rare:uncommon,scarce,infrequent|" +
    "simple:easy,plain,uncomplicated|complex:complicated,intricate,elaborate|clear:plain,obvious,transparent|possible:achievable,feasible,likely|" +
    "necessary:needed,required,essential|ready:prepared,set,willing|willing:ready,glad,eager|able:capable,competent,skilled|" +
    "popular:well-liked,favoured,fashionable|silent:quiet,soundless,mute|noisy:loud,rowdy,boisterous|sunny:bright,clear,sunlit|" +
    "cloudy:overcast,grey,dull|rainy:wet,showery,drizzly|windy:breezy,blustery,gusty|active:busy,energetic,lively|" +
    "lazy:idle,sluggish,inactive|healthy:fit,well,sound|sick:ill,unwell,poorly|thin:slim,lean,narrow|" +
    "thick:dense,broad,stout|tall:high,lofty,towering|short:brief,small,concise|long:lengthy,extended,prolonged";
  var Synonyms = {
    WORDS: parseMap(SYN_RAW),
    lookup: function (word) {
      var w = normWord(word);
      if (!w) throw new Error("Type a word to look up its synonyms.");
      if (Object.prototype.hasOwnProperty.call(Synonyms.WORDS, w)) {
        return { word: w, found: true, synonyms: Synonyms.WORDS[w].slice() };
      }
      return { word: w, found: false, synonyms: [] };
    }
  };

  TK.register("synonym-finder-word-lists", function (root) {
    var n = Object.keys(Synonyms.WORDS).length;
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Word</span><input type="text" class="f-word" value="happy"></label>' +
      '<p class="note">This built-in list covers ' + n + ' words, common school words, each with 3–6 synonyms for school and everyday writing. It works fully offline — words outside the list are reported honestly, not guessed.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = Synonyms.lookup(txt(wrap, "f-word"));
        if (!r.found) { out.innerHTML = '<p class="err">⚠ "' + TK.esc(r.word) + '" is not in the built-in list of ' + n + ' words yet. Try a common word like happy, big or fast.</p>'; return; }
        out.innerHTML = statGrid([["Word", r.word], ["Synonyms", r.synonyms.join(", ")], ["How many", r.synonyms.length]]);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, Synonyms);

  /* ================= 2. Antonym Finder =================
     Base opposite pairs; both directions are built automatically, and a
     word in several pairs collects all of its opposites. */
  var ANT_PAIR_LIST = [
    ["hot", "cold"], ["begin", "end"], ["ancient", "modern"], ["brave", "cowardly"],
    ["happy", "sad"], ["big", "small"], ["fast", "slow"], ["good", "bad"],
    ["strong", "weak"], ["rich", "poor"], ["new", "old"], ["young", "old"],
    ["high", "low"], ["deep", "shallow"], ["wide", "narrow"], ["heavy", "light"],
    ["clean", "dirty"], ["safe", "dangerous"], ["kind", "cruel"], ["polite", "rude"],
    ["honest", "dishonest"], ["easy", "difficult"], ["bright", "dark"], ["loud", "quiet"],
    ["early", "late"], ["near", "far"], ["full", "empty"], ["open", "closed"],
    ["right", "wrong"], ["true", "false"], ["warm", "cool"], ["wet", "dry"],
    ["soft", "hard"], ["smooth", "rough"], ["sweet", "sour"], ["fresh", "stale"],
    ["cheap", "expensive"], ["careful", "careless"], ["lucky", "unlucky"], ["proud", "humble"],
    ["shy", "bold"], ["friendly", "unfriendly"], ["pretty", "ugly"], ["neat", "messy"],
    ["sharp", "blunt"], ["useful", "useless"], ["healthy", "sick"], ["tall", "short"],
    ["long", "short"], ["thick", "thin"], ["sunny", "cloudy"], ["active", "lazy"],
    ["simple", "complex"], ["possible", "impossible"], ["necessary", "unnecessary"], ["willing", "unwilling"],
    ["able", "unable"], ["popular", "unpopular"], ["silent", "noisy"], ["love", "hate"],
    ["win", "lose"], ["buy", "sell"], ["give", "take"], ["push", "pull"],
    ["rise", "fall"], ["arrive", "depart"], ["enter", "exit"], ["remember", "forget"],
    ["accept", "refuse"], ["agree", "disagree"], ["ask", "answer"], ["laugh", "cry"],
    ["wake", "sleep"], ["live", "die"], ["day", "night"], ["summer", "winter"],
    ["morning", "evening"], ["top", "bottom"], ["front", "back"], ["inside", "outside"],
    ["above", "below"], ["over", "under"], ["before", "after"], ["first", "last"],
    ["same", "different"], ["all", "none"], ["many", "few"], ["much", "little"],
    ["more", "less"], ["always", "never"], ["often", "seldom"]
  ];
  var ANT_PAIRS = {};
  ANT_PAIR_LIST.forEach(function (pair) {
    [pair, [pair[1], pair[0]]].forEach(function (dir) {
      if (!ANT_PAIRS[dir[0]]) ANT_PAIRS[dir[0]] = [];
      if (ANT_PAIRS[dir[0]].indexOf(dir[1]) === -1) ANT_PAIRS[dir[0]].push(dir[1]);
    });
  });
  var Antonyms = {
    PAIRS: ANT_PAIRS,
    lookup: function (word) {
      var w = normWord(word);
      if (!w) throw new Error("Type a word to look up its opposites.");
      if (Object.prototype.hasOwnProperty.call(Antonyms.PAIRS, w)) {
        return { word: w, found: true, antonyms: Antonyms.PAIRS[w].slice() };
      }
      return { word: w, found: false, antonyms: [] };
    }
  };

  TK.register("antonym-finder-word-lists", function (root) {
    var n = Object.keys(Antonyms.PAIRS).length;
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Word</span><input type="text" class="f-word" value="hot"></label>' +
      '<p class="note">This built-in list covers ' + n + ' words. Pairs are stored both ways round, so looking up either word of a pair shows the other.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = Antonyms.lookup(txt(wrap, "f-word"));
        if (!r.found) { out.innerHTML = '<p class="err">⚠ "' + TK.esc(r.word) + '" is not in the built-in list of ' + n + ' words yet. Try a common word like hot, begin or brave.</p>'; return; }
        out.innerHTML = statGrid([["Word", r.word], ["Opposite" + (r.antonyms.length > 1 ? "s" : ""), r.antonyms.join(", ")], ["Pair", r.word + " ↔ " + r.antonyms[0]]]);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, Antonyms);

  /* ================= 3. Word Family Builder =================
     Compact table: root|noun|verb|adjective|adverb, "-" = no such form. */
  var FAM_RAW = [
    "act|action|act|active|actively",
    "agree|agreement|agree|agreeable|agreeably",
    "beauty|beauty|beautify|beautiful|beautifully",
    "believe|belief|believe|believable|believably",
    "care|care|care|careful|carefully",
    "celebrate|celebration|celebrate|celebratory|-",
    "clean|cleanliness|clean|clean|cleanly",
    "collect|collection|collect|collective|collectively",
    "complete|completion|complete|complete|completely",
    "courage|courage|encourage|courageous|courageously",
    "create|creation|create|creative|creatively",
    "danger|danger|endanger|dangerous|dangerously",
    "decide|decision|decide|decisive|decisively",
    "decorate|decoration|decorate|decorative|decoratively",
    "develop|development|develop|developing|-",
    "differ|difference|differ|different|differently",
    "discuss|discussion|discuss|discussable|-",
    "educate|education|educate|educational|educationally",
    "employ|employment|employ|employable|-",
    "encourage|encouragement|encourage|encouraging|encouragingly",
    "enjoy|enjoyment|enjoy|enjoyable|enjoyably",
    "excite|excitement|excite|exciting|excitingly",
    "explain|explanation|explain|explanatory|-",
    "express|expression|express|expressive|expressively",
    "faith|faith|-|faithful|faithfully",
    "fame|fame|-|famous|famously",
    "farm|farming|farm|-|-",
    "friend|friendship|befriend|friendly|-",
    "govern|government|govern|governmental|governmentally",
    "happy|happiness|-|happy|happily",
    "harm|harm|harm|harmful|harmfully",
    "health|health|heal|healthy|healthily",
    "help|help|help|helpful|helpfully",
    "history|history|-|historical|historically",
    "imagine|imagination|imagine|imaginative|imaginatively",
    "invent|invention|invent|inventive|inventively",
    "kind|kindness|-|kind|kindly",
    "know|knowledge|know|knowledgeable|knowingly",
    "laugh|laughter|laugh|laughable|laughably",
    "learn|learning|learn|learned|-",
    "live|life|live|lively|-",
    "love|love|love|lovable|lovably",
    "manage|management|manage|manageable|-",
    "marry|marriage|marry|married|-",
    "music|music|-|musical|musically",
    "nation|nation|-|national|nationally",
    "nature|nature|-|natural|naturally",
    "obey|obedience|obey|obedient|obediently",
    "paint|painting|paint|-|-",
    "peace|peace|-|peaceful|peacefully",
    "perform|performance|perform|-|-",
    "play|play|play|playful|playfully",
    "please|pleasure|please|pleasant|pleasantly",
    "pollute|pollution|pollute|polluted|-",
    "prepare|preparation|prepare|preparatory|-",
    "produce|production|produce|productive|productively",
    "protect|protection|protect|protective|protectively",
    "read|reading|read|readable|readably",
    "reason|reason|reason|reasonable|reasonably",
    "rely|reliance|rely|reliable|reliably",
    "respect|respect|respect|respectful|respectfully",
    "sad|sadness|sadden|sad|sadly",
    "science|science|-|scientific|scientifically",
    "sing|song|sing|-|-",
    "sleep|sleep|sleep|sleepy|sleepily",
    "speak|speech|speak|spoken|-",
    "strength|strength|strengthen|strong|strongly",
    "success|success|succeed|successful|successfully",
    "suggest|suggestion|suggest|suggestive|suggestively",
    "teach|teaching|teach|teachable|-",
    "think|thought|think|thoughtful|thoughtfully",
    "use|use|use|useful|usefully",
    "value|value|value|valuable|valuably",
    "visit|visit|visit|-|-",
    "wait|wait|wait|-|-",
    "watch|watch|watch|watchful|watchfully",
    "wonder|wonder|wonder|wonderful|wonderfully",
    "work|work|work|working|-",
    "write|writing|write|written|-"
  ];
  var FAMILIES = FAM_RAW.map(function (line) {
    var p = line.split("|");
    function f(v) { return v === "-" ? null : v; }
    return { root: p[0], noun: f(p[1]), verb: f(p[2]), adjective: f(p[3]), adverb: f(p[4]) };
  });
  var Families = {
    FAMILIES: FAMILIES,
    family: function (word) {
      var w = normWord(word);
      if (!w) throw new Error("Type a word to see its word family.");
      for (var i = 0; i < FAMILIES.length; i++) {
        var e = FAMILIES[i];
        if (e.root === w || e.noun === w || e.verb === w || e.adjective === w || e.adverb === w) {
          return { root: e.root, noun: e.noun, verb: e.verb, adjective: e.adjective, adverb: e.adverb, found: true };
        }
      }
      return { root: null, noun: null, verb: null, adjective: null, adverb: null, found: false };
    }
  };

  TK.register("word-family-builder", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Root word (or any form of it)</span><input type="text" class="f-word" value="beautiful"></label>' +
      '<p class="note">This built-in list covers ' + FAMILIES.length + ' word families. You can type the root or any form — try "beautiful" and you will get the whole beauty family. A dash means that form does not really exist in English.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function show(v) { return v == null ? "—" : v; }
    function update() {
      try {
        var r = Families.family(txt(wrap, "f-word"));
        if (!r.found) { out.innerHTML = '<p class="err">⚠ That word is not in the built-in list of ' + FAMILIES.length + ' families yet. Try act, beauty or decide.</p>'; return; }
        out.innerHTML = statGrid([["Root", r.root], ["Noun", show(r.noun)], ["Verb", show(r.verb)], ["Adjective", show(r.adjective)], ["Adverb", show(r.adverb)]]);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, Families);

  /* ================= 4. Prefix and Suffix Explorer ================= */
  var PRE_RAW = [
    "un|not or opposite|unhappy,unfair,unlock,unkind",
    "re|again|rewrite,reread,rebuild,return",
    "dis|not or opposite of|disagree,dishonest,dislike,disappear",
    "pre|before|preview,preheat,predict,prepare",
    "mis|wrongly or badly|misspell,mistake,misuse,misunderstand",
    "in|not|inactive,invisible,incomplete,incorrect",
    "im|not (used before m and p)|impossible,impolite,impatient,imperfect",
    "ir|not (used before r)|irregular,irresponsible,irreplaceable",
    "il|not (used before l)|illegal,illogical,illiterate",
    "over|too much|overeat,overcook,overconfident,overflow",
    "under|too little or below|underground,underpaid,underestimate",
    "sub|under or below|subway,submarine,subtitle,subheading",
    "super|above or more than|supermarket,superhero,superstar,superpower",
    "trans|across or through|transport,translate,transfer,transparent",
    "inter|between or among|international,interact,interview,internet",
    "fore|before or in front|forecast,foreword,forehead,foresee",
    "de|reverse or remove|decode,defrost,decompose,derail",
    "non|not|non-stop,nonsense,non-fiction,nonviolent",
    "semi|half or partly|semicircle,semi-final,semi-automatic",
    "anti|against|antivirus,antibiotic,antisocial,antifreeze",
    "mid|middle|midday,midnight,midway,midterm",
    "bi|two|bicycle,bilingual,bimonthly,binary",
    "tri|three|triangle,tricolour,trilogy,tripod",
    "micro|very small|microscope,microphone,microbe,microwave",
    "auto|self or by itself|automatic,autograph,autopilot,autobiography",
    "co|together or with|cooperate,co-author,coexist,coordinate"
  ];
  var SUF_RAW = [
    "ful|full of|hopeful,joyful,careful,beautiful",
    "ness|state of being|kindness,happiness,darkness,illness",
    "less|without|hopeless,fearless,careless,useless",
    "ly|in the manner of (makes adverbs)|quickly,happily,slowly,kindly",
    "er|a person who, or more|teacher,singer,bigger,faster",
    "est|the most|biggest,fastest,happiest,strongest",
    "ish|rather or somewhat|reddish,childish,foolish,sevenish",
    "able|can be done or is able to|readable,comfortable,enjoyable,washable",
    "ment|the act or result of|enjoyment,government,movement,payment",
    "tion|the act or state of (often spelled -ation)|action,creation,celebration,station",
    "ity|state or quality of|activity,curiosity,possibility,electricity",
    "y|having or full of (makes adjectives)|sunny,rainy,healthy,sleepy",
    "ous|full of or having|dangerous,famous,nervous,joyous",
    "ive|having the nature of|active,creative,attractive,expensive",
    "al|relating to|musical,national,personal,central",
    "ship|state, skill or position of|friendship,leadership,membership,hardship",
    "hood|state or time of|childhood,neighbourhood,brotherhood,likelihood",
    "dom|state or realm of|freedom,kingdom,wisdom,boredom"
  ];
  function parseAffix(raw) {
    return raw.map(function (line) {
      var p = line.split("|");
      return { affix: p[0], meaning: p[1], examples: p[2].split(",") };
    });
  }
  var Affixes = {
    PREFIXES: parseAffix(PRE_RAW),
    SUFFIXES: parseAffix(SUF_RAW),
    lookup: function (text) {
      var a = String(text == null ? "" : text).toLowerCase().replace(/[\s-]+/g, "");
      if (!a) throw new Error("Type a prefix or suffix, like un-, re- or -ness.");
      var i, e;
      for (i = 0; i < Affixes.PREFIXES.length; i++) {
        e = Affixes.PREFIXES[i];
        if (e.affix === a) return { found: true, kind: "prefix", affix: e.affix, meaning: e.meaning, examples: e.examples.slice() };
      }
      for (i = 0; i < Affixes.SUFFIXES.length; i++) {
        e = Affixes.SUFFIXES[i];
        if (e.affix === a) return { found: true, kind: "suffix", affix: e.affix, meaning: e.meaning, examples: e.examples.slice() };
      }
      // Whole-word input (audit fix): "replay" should find the prefix
      // re- (and "kindness" the suffix -ness) instead of nothing.
      // Longest affixes are tried first so "inter-" wins over "in-".
      var byLenDesc = Affixes.PREFIXES.slice().sort(function (x, y) { return y.affix.length - x.affix.length; });
      for (i = 0; i < byLenDesc.length; i++) {
        e = byLenDesc[i];
        if (a.length > e.affix.length + 1 && a.indexOf(e.affix) === 0) {
          return { found: true, kind: "prefix", affix: e.affix, meaning: e.meaning, examples: e.examples.slice(), fromWord: a, note: "Found inside your word: " + e.affix + "- is the prefix of \"" + a + "\"." };
        }
      }
      var sufDesc = Affixes.SUFFIXES.slice().sort(function (x, y) { return y.affix.length - x.affix.length; });
      for (i = 0; i < sufDesc.length; i++) {
        e = sufDesc[i];
        if (a.length > e.affix.length + 1 && a.slice(-e.affix.length) === e.affix) {
          return { found: true, kind: "suffix", affix: e.affix, meaning: e.meaning, examples: e.examples.slice(), fromWord: a, note: "Found inside your word: -" + e.affix + " is the suffix of \"" + a + "\"." };
        }
      }
      return { found: false, kind: null, affix: a, meaning: null, examples: [] };
    }
  };

  TK.register("prefix-and-suffix-explorer", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Prefix or suffix (hyphens optional)</span><input type="text" class="f-word" value="un-"></label>' +
      '<p class="note">This built-in list covers ' + Affixes.PREFIXES.length + ' prefixes and ' + Affixes.SUFFIXES.length + ' suffixes. A prefix goes at the start of a word (un + happy = unhappy); a suffix goes at the end (kind + ness = kindness). You can also type a whole word — replay finds re-, kindness finds -ness.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = Affixes.lookup(txt(wrap, "f-word"));
        if (!r.found) { out.innerHTML = '<p class="err">⚠ That affix is not in the built-in list yet. Try un-, re-, -ful or -ness.</p>'; return; }
        out.innerHTML = (r.note ? '<p class="note">' + TK.esc(r.note) + "</p>" : "") + statGrid([["Affix", (r.kind === "prefix" ? r.affix + "-" : "-" + r.affix)], ["Kind", r.kind], ["Meaning", r.meaning], ["Examples", r.examples.join(", ")]]);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, Affixes);

  /* ================= 5. Homophone Checker =================
     Compact table: groups joined by "~", entries by ";", fields by "|":
     word|meaning|example sentence. */
  var HOMO_RAW =
    "their|belonging to them|Their house is near the park.;there|in that place|Put the bag there.;they're|short for they are|They're coming home today." +
    "~to|towards, or used before a verb|We walk to school.;too|also, or more than enough|I want to come too.;two|the number 2|She has two brothers." +
    "~flour|powder used for baking|Mix the flour with water.;flower|the coloured part of a plant|This flower smells sweet." +
    "~right|correct, or the opposite of left|Your answer is right.;write|to put words on paper|Write your name here." +
    "~sea|the salty water that covers much of the earth|We swam in the sea.;see|to look with your eyes|I can see the moon." +
    "~weak|not strong|He felt weak after the fever.;week|seven days|School reopens next week." +
    "~hair|the strands growing on your head|Her hair is long and black.;hare|an animal like a large rabbit|The hare ran across the field." +
    "~brake|the part that stops a vehicle|Press the brake slowly.;break|to snap or damage, or a short rest|Do not break the glass." +
    "~aisle|a passage between rows of seats|She walked down the aisle.;isle|a small island|We sailed to a green isle." +
    "~allowed|permitted|Pets are not allowed here.;aloud|in a voice that can be heard|Read the poem aloud." +
    "~ate|past tense of eat|We ate lunch at noon.;eight|the number 8|The shop opens at eight." +
    "~bare|not covered|He walked in bare feet.;bear|a large wild animal, or to carry|Never tease a bear." +
    "~be|to exist or happen|Be kind to everyone.;bee|the insect that makes honey|A bee sat on the flower." +
    "~blew|past tense of blow|The wind blew all night.;blue|the colour of the sky|She wore a blue dress." +
    "~board|a flat piece of wood, or to get on|Write it on the board.;bored|feeling tired of something dull|He was bored during the long wait." +
    "~by|beside, or through the action of|Sit by me.;buy|to pay money for something|Buy two notebooks.;bye|a short way of saying goodbye|Bye, see you tomorrow." +
    "~cell|a small room, or the smallest unit of life|A plant cell has a wall.;sell|to give something for money|They sell fresh bread." +
    "~cent|a small coin, one hundredth of a dollar|It costs one cent.;scent|a smell|The scent of roses filled the room.;sent|past tense of send|I sent the letter yesterday." +
    "~dear|costly, or loved|My dear friend wrote to me.;deer|a wild animal with antlers|A deer crossed the road." +
    "~die|to stop living|Plants die without water.;dye|a substance used to colour cloth|She used dye on the old sari." +
    "~fair|just and honest, or a fun gathering|The judge was fair.;fare|the money paid for a journey|The bus fare is ten rupees." +
    "~heal|to become well again|The cut will heal soon.;heel|the back part of your foot|Her heel hurt after the walk." +
    "~hear|to take in sound with your ears|I hear music.;here|in this place|Come here at once." +
    "~hole|an empty space or opening|There is a hole in my sock.;whole|complete, all of something|He ate the whole cake." +
    "~hour|sixty minutes|We waited one hour.;our|belonging to us|Our team won the match." +
    "~knew|past tense of know|She knew the answer.;new|not old, just made|He bought a new bicycle." +
    "~knight|a soldier of long ago who served a king|The knight wore armour.;night|the dark part of the day|Stars shine at night." +
    "~know|to have information in your mind|I know his name.;no|not yes, not any|There is no milk left." +
    "~knot|a tied loop of rope or string|Tie a knot in the rope.;not|used to make a sentence negative|Do not run." +
    "~mail|letters and parcels sent by post|The mail arrived late.;male|a boy or man, or the male sex|A male peacock has bright feathers." +
    "~meat|the flesh of animals used as food|Some people do not eat meat.;meet|to come together with someone|Let us meet at the gate." +
    "~one|the number 1|One apple is enough.;won|past tense of win|Our school won the trophy." +
    "~pair|two things that go together|A pair of shoes.;pear|a sweet green or yellow fruit|She ate a juicy pear." +
    "~peace|calm, the opposite of war|The village lived in peace.;piece|a part of something|Take a piece of cake." +
    "~plain|simple, or flat land|Wear a plain shirt.;plane|an aircraft, or a flat surface|The plane landed safely." +
    "~road|a way for vehicles between places|This road leads to town.;rode|past tense of ride|He rode his bicycle to school." +
    "~sail|the cloth that catches wind on a boat, or to travel by boat|The ship set sail at dawn.;sale|selling, or a time of lower prices|The sale starts on Monday." +
    "~sew|to join cloth with needle and thread|Grandmother can sew a button.;so|therefore, or to such a degree|It rained, so we stayed home." +
    "~sight|the ability to see, or something seen|His sight is weak.;site|a place where something is or was built|The school site is large." +
    "~sole|the bottom of a shoe or foot, or only|The sole of my shoe is torn.;soul|the spirit of a person|Music feeds the soul." +
    "~son|a male child|Her son is ten years old.;sun|the star that gives us light and heat|The sun rises in the east." +
    "~stair|one step of a staircase|Mind the last stair.;stare|to look fixedly for a long time|Do not stare at strangers." +
    "~steel|a strong hard metal|The bridge is made of steel.;steal|to take what is not yours|It is wrong to steal." +
    "~tail|the back part of an animal that moves|The dog wagged its tail.;tale|a story|A tale of two friends." +
    "~waist|the middle part of the body|The belt fits her waist.;waste|to use carelessly, or rubbish|Do not waste water." +
    "~wait|to stay until something happens|Wait here for me.;weight|how heavy something is|Check the weight of the bag." +
    "~wear|to have clothes on your body|Wear a warm coat.;where|in what place|Where is my book." +
    "~wood|the hard material of trees|The table is made of wood.;would|past form of will, used in polite requests|Would you help me." +
    "~root|the part of a plant under the ground|The root drinks water.;route|a way from one place to another|This is the shortest route.";
  var HOMO_GROUPS = HOMO_RAW.split("~").map(function (g) {
    return g.split(";").map(function (entry) {
      var p = entry.split("|");
      return { word: p[0], meaning: p[1], example: p[2] };
    });
  });
  var Homophones = {
    GROUPS: HOMO_GROUPS,
    check: function (word) {
      var w = normWord(word);
      if (!w) throw new Error("Type a word to check its homophones.");
      for (var i = 0; i < HOMO_GROUPS.length; i++) {
        for (var j = 0; j < HOMO_GROUPS[i].length; j++) {
          if (HOMO_GROUPS[i][j].word === w) return { found: true, group: HOMO_GROUPS[i] };
        }
      }
      return { found: false, group: null };
    }
  };

  TK.register("homophone-checker-list", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Word</span><input type="text" class="f-word" value="there"></label>' +
      '<p class="note">Homophones sound the same but are spelled differently. This built-in list covers ' + HOMO_GROUPS.length + ' groups — check a word to see its whole group, with a meaning and an example for each spelling.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = Homophones.check(txt(wrap, "f-word"));
        if (!r.found) { out.innerHTML = '<p class="err">⚠ That word is not in the built-in homophone list of ' + HOMO_GROUPS.length + ' groups yet. Try there, flour or weak.</p>'; return; }
        out.innerHTML = r.group.map(function (e) {
          return '<p><strong>' + TK.esc(e.word) + "</strong> — " + TK.esc(e.meaning) + "<br><em>" + TK.esc(e.example) + "</em></p>";
        }).join("");
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, Homophones);

  /* ================= 6. Confusing Words Reference =================
     Compact table: word1|word2|difference|example for word1|example for word2 */
  var CONF_RAW = [
    "affect|effect|Affect is usually the verb, meaning to influence or change something; effect is usually the noun, meaning the result of a change.|The rain will affect the match.|The effect of the rain was a wet field.",
    "principal|principle|Principal means the head of a school, or the most important thing; a principle is a rule or belief you live by.|Our principal spoke at assembly.|Honesty is a principle she never breaks.",
    "stationary|stationery|Stationary means not moving; stationery means pens, paper and other writing materials.|The bus stayed stationary in traffic.|Buy pens from the stationery shop.",
    "advice|advise|Advice is the noun (the guidance itself); advise is the verb (to give guidance).|Take my advice and rest.|I advise you to rest.",
    "lose|loose|Lose means to misplace something or fail to win; loose means not tight or not fixed.|Do not lose your keys.|This shirt is too loose.",
    "its|it's|Its means belonging to it, with no apostrophe; it's is the short form of it is.|The dog wagged its tail.|It's raining today.",
    "accept|except|Accept means to take or agree to something; except means apart from or not including.|Please accept this gift.|Everyone came except Ravi.",
    "than|then|Than is used when comparing two things; then means at that time or next.|She is taller than me.|We ate, then we played.",
    "breath|breathe|Breath is the noun, the air you take in; breathe is the verb, the action of taking air in.|Take a deep breath.|Breathe slowly and relax.",
    "choose|chose|Choose is the present tense, to pick now; chose is the past tense, picked earlier.|Choose the red pen.|She chose the red pen yesterday.",
    "cloth|clothes|A cloth is a piece of fabric; clothes are the garments you wear.|Wipe the table with a cloth.|Wear warm clothes in winter.",
    "desert|dessert|A desert is dry sandy land; a dessert is the sweet dish eaten after a meal.|The Thar is a hot desert.|We had ice cream for dessert.",
    "diary|dairy|A diary is a book where you write about your day; a dairy is a place where milk is collected and made into products.|She writes in her diary nightly.|The dairy sells fresh curd.",
    "elder|older|Elder is used for people, mostly family members, and before a noun; older is the general word for comparing age or things.|My elder brother is a teacher.|This house is older than that one.",
    "farther|further|Farther is for real, measurable distance; further means additional or to a greater extent.|Delhi is farther than Jaipur from here.|We need further information.",
    "human|humane|Human means relating to people; humane means kind and gentle in treatment.|Every human needs sleep.|Be humane to stray animals.",
    "later|latter|Later means at a time after now; latter means the second of two things just mentioned.|I will call you later.|Of tea and coffee, I prefer the latter.",
    "lesson|lessen|A lesson is something taught or learnt; lessen means to make or become smaller.|Today's lesson is on rivers.|This medicine will lessen the pain.",
    "moral|morale|Moral means right and good, or the lesson of a story; morale is the confidence and spirit of a group.|The story has a clear moral.|Winning raised the team's morale.",
    "personal|personnel|Personal means private or belonging to one person; personnel means the staff of an organisation.|Keep personal details private.|All personnel must attend the meeting.",
    "quiet|quite|Quiet means making little noise; quite means fairly, or completely.|Please be quiet in the library.|The film was quite good.",
    "raise|rise|Raise needs an object — you lift something; rise happens by itself, with no object.|Raise your hand.|The sun will rise at six.",
    "remember|remind|Remember means you recall something yourself; remind means someone or something makes you recall it.|I remember her birthday.|Remind me to buy milk.",
    "sensible|sensitive|Sensible means showing good sense and judgement; sensitive means easily affected or quick to notice.|Wear sensible shoes for the trek.|His skin is sensitive to sunlight.",
    "shade|shadow|Shade is the cool sheltered area out of the sun; a shadow is the dark shape cast by an object.|Sit in the shade of the tree.|Her shadow fell across the wall.",
    "weather|whether|Weather is the state of the air outside — rain, sun, wind; whether introduces a choice or doubt.|The weather is pleasant today.|Tell me whether you are coming.",
    "beside|besides|Beside means next to; besides means in addition to, or apart from.|Sit beside me.|Besides English, she speaks Tamil.",
    "between|among|Between is used for two things or people, or distinct separate ones; among is used for groups of three or more with no clear separations.|Divide it between the two brothers.|Share the sweets among the children.",
    "borrow|lend|Borrow means to take something for a while; lend means to give something for a while.|May I borrow your pen?|Please lend me your pen.",
    "can|may|Can is about ability — being able to do something; may is about permission — being allowed to do it.|She can swim very fast.|May I come in, sir?",
    "economic|economical|Economic relates to the economy or money matters; economical means careful not to waste money or resources.|The country faces economic changes.|A bicycle is an economical way to travel.",
    "historic|historical|Historic means important in history; historical simply means connected with the past or with history as a subject.|It was a historic day for the nation.|She reads historical novels.",
    "alone|lonely|Alone simply means without other people, and can feel fine; lonely means feeling sad because you are without people.|He lives alone in the village.|She felt lonely in the new city.",
    "asleep|sleepy|Asleep means already sleeping; sleepy means feeling ready to sleep.|The baby is fast asleep.|I feel sleepy after lunch.",
    "rob|steal|You rob a person or a place; you steal a thing.|Thieves robbed the bank.|Someone stole my bicycle.",
    "say|tell|Say focuses on the words spoken; tell needs a listener and often means to give information or orders.|Say your name clearly.|Tell me the time."
  ];
  var Confusing = {
    PAIRS: CONF_RAW.map(function (line) {
      var p = line.split("|");
      return { words: [p[0], p[1]], difference: p[2], examples: [p[3], p[4]] };
    }),
    lookup: function (word) {
      var w = normWord(word);
      if (!w) throw new Error("Type a word to look up its confusing partner.");
      var entries = Confusing.PAIRS.filter(function (e) { return e.words.indexOf(w) !== -1; });
      return { found: entries.length > 0, entries: entries };
    }
  };

  TK.register("confusing-words-reference", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Word</span><input type="text" class="f-word" value="affect"></label>' +
      '<p class="note">This built-in reference covers ' + Confusing.PAIRS.length + ' commonly confused pairs. Each entry explains the difference in one line and gives an example for each word.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = Confusing.lookup(txt(wrap, "f-word"));
        if (!r.found) { out.innerHTML = '<p class="err">⚠ That word is not in the built-in reference of ' + Confusing.PAIRS.length + ' pairs yet. Try affect, advice or stationary.</p>'; return; }
        out.innerHTML = r.entries.map(function (e) {
          return '<p><strong>' + TK.esc(e.words[0]) + " / " + TK.esc(e.words[1]) + "</strong></p><p>" + TK.esc(e.difference) + "</p>" +
            "<p><em>" + TK.esc(e.examples[0]) + "</em><br><em>" + TK.esc(e.examples[1]) + "</em></p>";
        }).join("");
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, Confusing);

  /* ================= 7. Spelling Practice List Maker ================= */
  function scrambleWord(word, seed) {
    var letters = String(word == null ? "" : word).split("");
    if (letters.length < 2) return letters.join("");
    var rnd = mulberry32(seed == null ? 42 : seed);
    var out = shuffled(letters, rnd).join("");
    if (out === letters.join("")) {
      out = letters[1] + letters[0] + letters.slice(2).join("");
    }
    return out;
  }
  function spellingMake(text, seed) {
    var raw = String(text == null ? "" : text).split(/[,\n]+/);
    var words = [], seen = {};
    raw.forEach(function (piece) {
      var w = piece.trim();
      if (!w) return;
      var key = w.toLowerCase();
      if (seen[key]) return;
      seen[key] = true;
      words.push(w);
    });
    if (!words.length) throw new Error("Type at least one word for the practice sheet — separate words with commas or new lines.");
    var s = seed == null ? 42 : seed;
    var lines = [];
    lines.push("LOOK – COVER – WRITE");
    lines.push("Look at each word, cover it, then write it from memory in the blank.");
    words.forEach(function (w, i) {
      lines.push((i + 1) + ". " + w + " — look: " + w + " | write: ____________");
    });
    lines.push("");
    lines.push("LETTER SCRAMBLE");
    lines.push("Unscramble each set of letters to spell the word again.");
    words.forEach(function (w, i) {
      lines.push((i + 1) + ". " + scrambleWord(w, s + i) + " → ____________");
    });
    lines.push("");
    lines.push("DICTATION LIST (for a partner to read aloud)");
    words.forEach(function (w, i) { lines.push((i + 1) + ". " + w); });
    return { words: words, sheet: lines.join("\n") };
  }
  spellingMake.scramble = scrambleWord;

  TK.register("spelling-practice-list-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Words (separated by commas or new lines)</span><textarea class="f-words" rows="4">beautiful, because, neighbour, tomorrow, separate</textarea></label>' +
      '<label class="fld"><span>Scramble seed (same seed = same scrambles)</span><input type="number" class="f-seed" value="42" step="1"></label>' +
      '<p class="note">The sheet has three rounds: Look – Cover – Write, a Letter Scramble, and a Dictation List for a partner to read aloud. Repeated words are kept only once.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var seedRaw = wrap.querySelector(".f-seed").value.trim();
        var r = spellingMake(txt(wrap, "f-words"), seedRaw === "" ? 42 : num(seedRaw, "the seed"));
        out.innerHTML = statGrid([["Words on the sheet", r.words.length]]) + "<pre>" + TK.esc(r.sheet) + "</pre>";
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, spellingMake);

  /* ================= 8. Word of the Day Card Maker =================
     Compact table: word|part of speech|meaning|example sentence. */
  var WOTD_RAW = [
    "serene|adjective|calm, peaceful and untroubled|The lake looked serene in the morning light.",
    "diligent|adjective|working hard and carefully, with steady effort|Diligent students revise a little every day.",
    "vivid|adjective|bright, strong and clear, especially in colour or memory|She painted a vivid picture of the sunset.",
    "abundant|adjective|existing in large quantities, more than enough|The garden has abundant roses this year.",
    "ancient|adjective|very old, from a time long ago|We visited the ancient fort on the hill.",
    "brave|adjective|ready to face danger or pain without fear|The brave firefighter entered the smoky room.",
    "curious|adjective|wanting to know or learn about things|Curious children ask many questions.",
    "eager|adjective|wanting very much to do something|He was eager to open the parcel.",
    "fragile|adjective|easily broken or damaged|Carry the fragile vase with both hands.",
    "generous|adjective|happy to give more than is usual or expected|She is generous with her time and books.",
    "honest|adjective|truthful and not cheating or stealing|An honest answer is always best.",
    "immense|adjective|extremely large in size or amount|An immense crowd gathered at the fair.",
    "jubilant|adjective|feeling or showing great joy and triumph|The jubilant team lifted the trophy.",
    "keen|adjective|very interested and eager, or sharp|He has a keen interest in astronomy.",
    "lively|adjective|full of life, energy and activity|The market was lively on Sunday morning.",
    "modest|adjective|not boasting about your own abilities; also not large|Despite winning, she stayed modest.",
    "noble|adjective|showing fine personal qualities like honesty and courage|Helping strangers is a noble deed.",
    "obedient|adjective|doing what you are told or what rules say|The obedient dog sat when asked.",
    "patient|adjective|able to wait calmly without getting annoyed|Be patient while the paint dries.",
    "rapid|adjective|happening or moving very quickly|A rapid river flowed past the camp.",
    "scarce|adjective|hard to find because there is not much of it|Water is scarce in the desert.",
    "triumph|noun|a great victory or success|Winning the scholarship was a triumph for her.",
    "unique|adjective|being the only one of its kind|Every snowflake is unique.",
    "vast|adjective|extremely large in area or amount|A vast desert stretched before us.",
    "wander|verb|to walk around slowly with no fixed plan|We wander through the old streets in the evening.",
    "zeal|noun|great energy and enthusiasm for something|He studies music with real zeal.",
    "achieve|verb|to succeed in doing something after effort|You can achieve your goal with practice.",
    "beacon|noun|a light that guides ships or warns of danger|The beacon shone across the dark sea.",
    "courage|noun|the ability to face fear and difficulty|It takes courage to admit a mistake.",
    "discover|verb|to find or learn something for the first time|Scientists discover new species every year.",
    "effort|noun|the energy and work put into doing something|Her effort in practice showed in the match.",
    "flourish|verb|to grow well and be healthy or successful|Plants flourish with sunlight and water.",
    "grateful|adjective|feeling thankful for something received|We are grateful for your help.",
    "harmony|noun|agreement and peace between people or parts|The choir sang in perfect harmony.",
    "inspire|verb|to fill someone with good ideas or the urge to act|Great teachers inspire their students.",
    "journey|noun|a long trip from one place to another|The journey to the mountains took two days.",
    "kindle|verb|to start a fire, or to stir up a feeling|Kindle the lamp before dark.",
    "legacy|noun|something handed down from earlier times or people|The library is her legacy to the village.",
    "magnificent|adjective|splendid and impressive in size or beauty|The palace looks magnificent at sunrise.",
    "nurture|verb|to care for and help something grow|Nurture young plants with regular water.",
    "observe|verb|to watch carefully and notice things|Observe how the shadow moves.",
    "persist|verb|to keep trying even when something is hard|Persist, and the puzzle will give way.",
    "quest|noun|a long search for something important|Their quest for clean water ended happily.",
    "rescue|verb|to save someone or something from danger|The boat came to rescue the stranded sailors.",
    "sincere|adjective|honest and true in what you say and feel|Please accept my sincere thanks.",
    "thrive|verb|to grow strong, healthy and successful|Fish thrive in clean rivers.",
    "unity|noun|the state of being joined together as one|Unity gives a team its strength.",
    "venture|noun|a risky or daring journey or undertaking|Their venture across the desert took courage.",
    "wisdom|noun|good judgement gained from knowledge and experience|Grandmother speaks with great wisdom.",
    "yield|verb|to produce or give, or to give way|These trees yield sweet mangoes.",
    "zealous|adjective|full of zeal and energy for a cause|She is a zealous supporter of the library.",
    "admire|verb|to respect and like someone or something greatly|I admire her honesty.",
    "balance|noun|a steady state where things are equal or in place|Keep your balance on the narrow bridge.",
    "capture|verb|to catch or take control of something|Capture the moment with a photograph.",
    "delight|noun|great pleasure and joy|The garden is a delight in spring.",
    "embrace|verb|to hold in your arms, or to accept warmly|Embrace every chance to learn.",
    "fortune|noun|good luck, or a large amount of money|Good fortune smiled on the travellers.",
    "glimpse|noun|a very quick view of something|We caught a glimpse of the tiger.",
    "humble|adjective|not proud, and not thinking you are better than others|The champion stayed humble after winning.",
    "invent|verb|to create something new for the first time|Children love to invent games.",
    "jolly|adjective|happy and cheerful|The jolly gardener sang while he worked.",
    "lantern|noun|a lamp with a protective cover, carried or hung|A lantern glowed on the porch.",
    "meadow|noun|a field of grass, often with wild flowers|Cows grazed in the green meadow.",
    "nectar|noun|the sweet liquid inside flowers that bees collect|Bees turn nectar into honey.",
    "orbit|noun|the curved path of a planet or satellite around a star or planet|The moon stays in orbit around the earth.",
    "praise|noun|words that show approval and admiration|Her essay won praise from the teacher.",
    "quiver|verb|to shake slightly, with small quick movements|The leaves quiver in the breeze."
  ];
  // Expansion pack (audit fix): the bank now holds a full year of
  // words — 365+ — so cards no longer recycle every ~2 months.
  var WOTD_EXTRA_RAW = [
    "absorb|verb|to soak up a liquid or take in information|The sponge can absorb a lot of water.",
    "adventure|noun|an exciting or unusual experience|Their adventure in the mountains lasted a week.",
    "advise|verb|to give someone a suggestion about what to do|I advise you to leave early.",
    "afford|verb|to have enough money to buy something|We cannot afford a new car this year.",
    "alarm|noun|a warning sound or a sudden feeling of fear|The fire alarm rang loudly.",
    "alert|adjective|quick to notice and react|The alert guard spotted the intruder.",
    "amount|noun|a quantity of something|A large amount of rain fell last night.",
    "anchor|noun|a heavy hook that keeps a ship in place|The sailors dropped the anchor near the shore.",
    "announce|verb|to make something known publicly|The school will announce the results tomorrow.",
    "annual|adjective|happening once every year|The annual fair is held in December.",
    "appeal|verb|to ask strongly for something, or to be attractive|The idea appeals to many students.",
    "attempt|verb|to try to do something|She will attempt the question again.",
    "attend|verb|to be present at an event|He will attend the meeting on Friday.",
    "attract|verb|to draw interest or attention|Bright colours attract butterflies.",
    "audience|noun|the people watching or listening to a show|The audience clapped for a long time.",
    "author|noun|a person who writes a book or article|The author signed copies of her book.",
    "autumn|noun|the season between summer and winter|Leaves turn gold in autumn.",
    "average|adjective|usual or typical; not extreme|The average temperature here is 28 degrees.",
    "awake|adjective|not asleep|The baby is still awake.",
    "award|noun|a prize given for an achievement|She won an award for her painting.",
    "aware|adjective|knowing that something exists or is happening|Be aware of the traffic rules.",
    "badge|noun|a small sign worn to show rank or membership|The officer wore a shiny badge.",
    "bargain|noun|something bought for less than its usual price|This shirt was a real bargain.",
    "barrel|noun|a round wooden or metal container|The barrel was full of rainwater.",
    "barrier|noun|something that blocks the way|The police put up a barrier across the road.",
    "basic|adjective|simple and most important|Reading is a basic skill.",
    "basket|noun|a container made of woven strips|She carried vegetables in a basket.",
    "battle|noun|a fight between armies|A famous battle was fought on this plain.",
    "beard|noun|the hair on a man's chin and cheeks|He has a long grey beard.",
    "beast|noun|a large or wild animal|The story tells of a kind beast.",
    "beauty|noun|the quality of being pleasing to see|The beauty of the valley amazed us.",
    "behave|verb|to act in a particular way|The children behave well in class.",
    "belief|noun|something you feel sure is true|Her belief in hard work never faded.",
    "belong|verb|to be in the right place, or to be owned by|This book belongs to the library.",
    "benefit|noun|an advantage or good result|Exercise has many benefits.",
    "berry|noun|a small soft fruit with seeds inside|We picked a ripe berry from the bush.",
    "betray|verb|to break trust with someone|He would never betray a friend.",
    "blanket|noun|a thick warm cover for a bed|She pulled the blanket over her shoulders.",
    "blend|verb|to mix things together smoothly|Blend the flour and water well.",
    "blessing|noun|something good that you are grateful for|Good health is a blessing.",
    "blossom|noun|a flower on a tree or bush|The mango tree is covered in blossom.",
    "border|noun|the edge of something, or the line between countries|We crossed the border at dawn.",
    "borrow|verb|to take something for a short time and return it|May I borrow your pen?",
    "bother|verb|to annoy or trouble someone|Please do not bother him while he studies.",
    "bottom|noun|the lowest part of something|The coin sank to the bottom of the well.",
    "bounce|verb|to spring back after hitting a surface|The ball can bounce very high.",
    "branch|noun|a part of a tree that grows out from the trunk|A bird sat on the branch.",
    "breeze|noun|a light, gentle wind|A cool breeze came from the sea.",
    "brick|noun|a hard block used for building walls|The wall is made of brick.",
    "bride|noun|a woman on her wedding day|The bride wore a red saree.",
    "bridge|noun|a structure built over a river or road|We crossed the bridge on foot.",
    "brief|adjective|short in time or words|He gave a brief answer.",
    "broadcast|verb|to send out a programme by radio or television|The match will be broadcast live.",
    "bucket|noun|a deep open container with a handle|Fill the bucket with water.",
    "budget|noun|a plan for spending money|The family follows a monthly budget.",
    "bullet|noun|a small metal object fired from a gun|The old fort still shows a bullet mark.",
    "bundle|noun|a number of things tied or wrapped together|He carried a bundle of sticks.",
    "burden|noun|something heavy or hard to bear|The old man carried his burden slowly.",
    "burst|verb|to break open suddenly|The balloon will burst if you blow more air into it.",
    "bury|verb|to put something under the ground|The dog likes to bury bones.",
    "butterfly|noun|an insect with large colourful wings|A butterfly landed on the flower.",
    "button|noun|a small round fastener on clothes, or a part you press|Sew the button back on your shirt.",
    "cabin|noun|a small wooden house, or a room on a ship|We stayed in a cabin in the hills.",
    "cable|noun|a thick wire for carrying electricity or signals|The cable connects the computer to the screen.",
    "cactus|noun|a desert plant with thick stems and spines|A cactus needs very little water.",
    "calculate|verb|to work out an answer using numbers|Calculate the cost of five tickets.",
    "calendar|noun|a chart showing the days and months of the year|Mark the exam date on the calendar.",
    "calm|adjective|peaceful and not excited|The sea was calm after the storm.",
    "camera|noun|a device for taking photographs|She took a photo with her camera.",
    "canal|noun|a man-made waterway for boats or irrigation|Boats move slowly along the canal.",
    "cancel|verb|to decide that something planned will not happen|They had to cancel the picnic because of rain.",
    "candle|noun|a stick of wax with a wick that burns for light|We lit a candle during the power cut.",
    "captain|noun|the leader of a ship, aircraft or team|The captain led the team onto the field.",
    "carbon|noun|a chemical element found in coal and diamonds|Plants take in carbon dioxide from the air.",
    "career|noun|a job or profession you train for over years|She chose a career in medicine.",
    "cargo|noun|goods carried by a ship, aircraft or vehicle|The ship's cargo included rice and tea.",
    "carpet|noun|a thick floor covering|A red carpet covered the hall floor.",
    "carriage|noun|a horse-drawn vehicle, or a railway coach|The carriage rolled through the village.",
    "carve|verb|to cut a shape out of wood or stone|He can carve animals from soft wood.",
    "castle|noun|a large strong building with thick walls|The castle stands on a hill.",
    "casual|adjective|relaxed and informal|He wore casual clothes to the party.",
    "catalogue|noun|a complete list of items, often in a book|Check the library catalogue for the book.",
    "catch|verb|to take hold of something that is moving|Catch the ball with both hands.",
    "cattle|noun| cows and bulls kept on a farm|The cattle graze in the field.",
    "cause|noun|the reason something happens|The cause of the flood was heavy rain.",
    "caution|noun|great care to avoid danger|Walk with caution on the wet floor.",
    "ceiling|noun|the inside surface at the top of a room|A fan hangs from the ceiling.",
    "celebrate|verb|to do something special for an important event|We celebrate the festival with sweets.",
    "cellar|noun|a room under a building, used for storage|They store potatoes in the cellar.",
    "cement|noun|a grey powder that hardens when mixed with water|Workers mix cement to build the wall.",
    "century|noun|a period of one hundred years|The temple is over a century old.",
    "ceremony|noun|a formal public event for a special occasion|The award ceremony begins at noon.",
    "certain|adjective|sure, without any doubt|I am certain the train leaves at six.",
    "chain|noun|a line of metal rings joined together|The gate was locked with a chain.",
    "champion|noun|the winner of a competition|She is the state chess champion.",
    "channel|noun|a television station, or a narrow stretch of water|This channel shows nature films.",
    "chapter|noun|one of the main divisions of a book|Read the third chapter for homework.",
    "charge|verb|to ask for money, or to rush forward|The shop does not charge for delivery.",
    "charm|noun|a pleasing quality that attracts people|The old town has a special charm.",
    "chase|verb|to run after someone or something to catch them|The dog loves to chase the ball.",
    "cheap|adjective|costing little money|These pencils are cheap but good.",
    "cheer|verb|to shout with joy or encouragement|The crowd began to cheer.",
    "chef|noun|a skilled cook, especially in a restaurant|The chef prepared a delicious meal.",
    "chemical|noun|a substance used in or produced by chemistry|The factory stores the chemical safely.",
    "chest|noun|the front of the body, or a large strong box|He kept the letters in a wooden chest.",
    "chief|adjective|most important; noun: a leader|The chief guest arrived on time.",
    "chimney|noun|a pipe that lets smoke out of a building|Smoke rose from the chimney.",
    "choice|noun|an act of choosing between things|You have a choice of three subjects.",
    "citizen|noun|a person who legally belongs to a country|Every citizen should follow the law.",
    "civil|adjective|relating to ordinary people and society, or polite|She is always civil to strangers.",
    "claim|verb|to say that something is true, or to ask for what is yours|He claims the prize belongs to him.",
    "clerk|noun|a person who works in an office keeping records|The clerk gave me a receipt.",
    "climate|noun|the usual weather of a place over a long time|The climate here is hot and dry.",
    "climb|verb|to go up something using hands and feet|We climb the hill every morning.",
    "clinic|noun|a place where doctors treat patients|A small clinic serves the village.",
    "cloak|noun|a loose piece of clothing worn over other clothes|She wore a warm cloak.",
    "closet|noun|a small room or cupboard for clothes|Hang your coat in the closet.",
    "cloth|noun|material made from cotton, wool or thread|This cloth is soft and strong.",
    "cloud|noun|A white or grey mass of water drops in the sky|A dark cloud covered the sun.",
    "clue|noun|something that helps solve a mystery|The detective found a clue near the door.",
    "coach|noun|a person who trains sports players, or a large bus|Our coach teaches us football.",
    "coast|noun|the land beside the sea|The town lies on the east coast.",
    "coconut|noun|the large hard fruit of a palm tree|We drank coconut water at the beach.",
    "code|noun|a system of secret signs, or rules of behaviour|Write the code carefully.",
    "coffee|noun|a hot drink made from roasted beans|She drinks coffee in the morning.",
    "coin|noun|a flat round piece of money made of metal|He found an old coin in the soil.",
    "collect|verb|to gather things together|We collect stamps as a hobby.",
    "colony|noun|a country controlled by another, or a group living together|Ants live in a large colony.",
    "column|noun|a tall stone pillar, or a vertical line of numbers|A column supports the roof.",
    "combine|verb|to join or mix together|Combine the two lists into one.",
    "comfort|noun|a feeling of being relaxed and free from pain|The chair offers great comfort.",
    "command|verb|to order someone to do something|The officer gave the command to march.",
    "comment|noun|a remark giving an opinion|She made a kind comment about my essay.",
    "common|adjective|found often; shared by many|Colds are common in winter.",
    "company|noun|a business that makes or sells things|He works for a software company.",
    "compare|verb|to look at how things are alike or different|Compare the two maps carefully.",
    "compete|verb|to try to win against others|Six teams will compete in the final.",
    "complain|verb|to say you are not satisfied|They complain about the noise.",
    "complete|adjective|whole, with nothing missing|The set is now complete.",
    "compose|verb|to write music or a poem|She can compose a song in a day.",
    "compound|noun|a substance made of two or more elements|Water is a compound of hydrogen and oxygen.",
    "concept|noun|an idea or general notion|Explain the concept in simple words.",
    "concern|noun|a worry, or something that matters to you|Her main concern is the exam.",
    "concert|noun|a public musical performance|We attended a concert last night.",
    "condition|noun|the state something is in|The old car is in good condition.",
    "confident|adjective|feeling sure about yourself|She felt confident before the interview.",
    "confirm|verb|to say that something is true or will happen|Please confirm your booking.",
    "conflict|noun|a serious disagreement or fight|The conflict lasted for years.",
    "confuse|verb|to mix things up in your mind|Do not confuse the two twins.",
    "connect|verb|to join two things together|Connect the wire to the battery.",
    "consent|noun|permission to do something|You need your parents' consent for the trip.",
    "consider|verb|to think carefully about something|Consider all the facts first.",
    "consist|verb|to be made up of parts|The team consists of eleven players.",
    "constant|adjective|happening all the time, not changing|There was a constant noise from the street.",
    "construct|verb|to build something|Workers construct the bridge over the river.",
    "contain|verb|to have something inside|This box contains old letters.",
    "content|adjective|satisfied and happy|He is content with his simple life.",
    "contest|noun|a competition|A singing contest was held at school.",
    "continue|verb|to keep going without stopping|Please continue your work.",
    "contract|noun|a written agreement|Both sides signed the contract.",
    "contrast|noun|a clear difference between two things|There is a sharp contrast between the two paintings.",
    "control|verb|to have power over something|The driver lost control of the bus.",
    "convenient|adjective|easy and useful for you|The shop is at a convenient place.",
    "conversation|noun|a talk between people|We had a long conversation about books.",
    "convert|verb|to change something into another form|Convert the metres into kilometres.",
    "convince|verb|to make someone believe or agree|She convinced me to join the team.",
    "cottage|noun|a small house in the countryside|They live in a cottage near the lake.",
    "cotton|noun|a soft plant fibre used to make cloth|This shirt is made of cotton.",
    "council|noun|a group of people chosen to make decisions|The council approved the new park.",
    "course|noun|a direction of movement, or a set of lessons|The river changed its course.",
    "cousin|noun|the child of your aunt or uncle|My cousin lives in Delhi.",
    "cover|verb|to put something over another thing|Cover the pot with a lid.",
    "crack|noun|a thin line where something has broken|There is a crack in the wall.",
    "craft|noun|an activity needing skill with the hands|Pottery is an ancient craft.",
    "crane|noun|a tall machine for lifting heavy things, or a large bird|A crane lifted the steel beams.",
    "crash|verb|to hit something hard and noisily|The plates crash to the floor.",
    "crawl|verb|to move slowly on hands and knees|The baby can crawl now.",
    "create|verb|to make something new|Artists create beautiful paintings.",
    "creature|noun|any living thing|Every creature needs water.",
    "credit|noun|praise for doing something well, or money in an account|She deserves credit for the victory.",
    "crew|noun|the people who work on a ship or aircraft|The crew welcomed the passengers.",
    "crime|noun|an action that breaks the law|Stealing is a crime.",
    "crisis|noun|a time of great danger or difficulty|The country faced a water crisis.",
    "critic|noun|a person who judges books, films or art|A film critic praised the movie.",
    "crop|noun|plants grown by farmers for food|The wheat crop was good this year.",
    "crowd|noun|a large group of people together|A huge crowd gathered at the station.",
    "crucial|adjective|extremely important|The final match is crucial.",
    "cruel|adjective|unkind and causing pain|It is cruel to tease animals.",
    "cruise|noun|a holiday journey on a large ship|They went on a cruise to the islands.",
    "crush|verb|to press something so hard it breaks|Do not crush the flowers.",
    "culture|noun|the customs, art and beliefs of a people|India has a rich culture.",
    "cupboard|noun|a piece of furniture with doors for storage|Keep the cups in the cupboard.",
    "cure|noun|something that makes an illness go away|There is no simple cure for a cold.",
    "current|noun|a flow of water or electricity, adjective: happening now|The river current is strong.",
    "curtain|noun|a hanging piece of cloth that covers a window|Draw the curtain to block the sun.",
    "curve|noun|a smoothly bending line|The road has a sharp curve.",
    "custom|noun|a traditional way of doing things|It is a custom to greet elders first.",
    "cycle|noun|a bicycle, or a series of events that repeat|The water cycle repeats in nature.",
    "daily|adjective|happening every day|Reading is part of my daily routine.",
    "damage|verb|to harm or break something|The storm did not damage the house.",
    "damp|adjective|slightly wet|The towel is still damp.",
    "danger|noun|the possibility of harm|There is danger near the deep pit.",
    "daring|adjective|brave and willing to take risks|It was a daring rescue.",
    "darkness|noun|the absence of light|The room was in complete darkness.",
    "data|noun|facts and information collected for study|The data shows a clear pattern.",
    "dawn|noun|the time when the sun first appears in the morning|We woke at dawn.",
    "deadline|noun|the last time by which something must be done|The deadline for the essay is Friday.",
    "deal|verb|to handle a matter, or noun: an agreement|She knows how to deal with problems.",
    "debate|noun|a formal discussion with opposing views|The class held a debate on homework.",
    "debt|noun|money that you owe to someone|He paid off his debt.",
    "decade|noun|a period of ten years|A decade has passed since then.",
    "decay|verb|to rot or break down slowly|Old fruits decay quickly in summer.",
    "deceive|verb|to make someone believe something untrue|Do not deceive your friends.",
    "decent|adjective|good enough; proper and honest|He earns a decent salary.",
    "decide|verb|to make a choice after thinking|We decide to leave early.",
    "declare|verb|to announce something clearly and firmly|The captain will declare the innings.",
    "decorate|verb|to make something look more beautiful|We decorate the hall with flowers.",
    "decrease|verb|to become less in size or amount|Prices decrease after the festival.",
    "deed|noun|an action, especially a good or brave one|Helping the poor is a noble deed.",
    "defeat|verb|to win against someone in a fight or game|Our team did not defeat theirs.",
    "defend|verb|to protect from attack|Soldiers defend the country.",
    "definitely|adverb|without any doubt|I will definitely come tomorrow.",
    "degree|noun|a unit for measuring temperature or angles, or a university qualification|Water boils at 100 degrees.",
    "delay|verb|to make something happen later|Rain may delay the match.",
    "delicate|adjective|easily damaged, or gentle and fine|The vase is delicate, handle it gently.",
    "deliver|verb|to take something to a person or place|The postman will deliver the parcel today.",
    "demand|verb|to ask firmly for something|The workers demand fair wages.",
    "dense|adjective|thick, with many things close together|A dense forest covered the hill.",
    "dentist|noun|a doctor who treats teeth|Visit the dentist twice a year.",
    "deny|verb|to say that something is not true|He did not deny the charge.",
    "depart|verb|to leave a place|The train will depart at noon.",
    "depend|verb|to need someone or something for support|Plants depend on sunlight.",
    "deposit|noun|money paid as a first part of a larger amount|We paid a deposit for the flat.",
    "depth|noun|the distance from the top to the bottom|The depth of the well is ten metres.",
    "describe|verb|to say what something is like|Describe the picture in your own words.",
    "desert|noun|a dry area with little rain and much sand|The Sahara is a vast desert.",
    "deserve|verb|to be worthy of something because of what you did|You deserve a rest after hard work.",
    "design|verb|to plan and draw how something will be made|Engineers design the bridge first.",
    "desire|noun|a strong wish for something|His desire to learn is great.",
    "desk|noun|a table used for writing or studying|Her books are on the desk.",
    "desperate|adjective|feeling that a situation is hopeless and needs urgent action|He made a desperate attempt to escape.",
    "despite|preposition|without being stopped by something|Despite the rain, we played outside.",
    "destination|noun|the place someone or something is going to|We reached our destination by evening.",
    "destroy|verb|to damage something so badly it cannot be used|Fire can destroy a forest.",
    "detail|noun|a small piece of information|He explained every detail of the plan.",
    "detect|verb|to discover or notice something hidden|Dogs can detect smells we cannot.",
    "develop|verb|to grow or build up over time|Children develop new skills every year.",
    "device|noun|a tool or machine made for a particular purpose|A thermometer is a useful device.",
    "devote|verb|to give your time or love to something|She devotes her evenings to music.",
    "diagram|noun|a simple drawing that explains something|Draw a diagram of the water cycle.",
    "dialogue|noun|the words spoken by characters in a play or story|Write a short dialogue between two friends.",
    "diamond|noun|a precious stone, the hardest natural material|A diamond sparkles in the light.",
    "diary|noun|a book in which you write your daily thoughts|She writes in her diary every night.",
    "dictionary|noun|a book that lists words and their meanings|Look up the word in the dictionary.",
    "differ|verb|to be unlike something else|The two plans differ in cost.",
    "digest|verb|to break down food in the body|It takes time to digest a heavy meal.",
    "digital|adjective|using numbers and computers to store information|A digital clock shows the time in numbers.",
    "dignity|noun|calm, serious behaviour that earns respect|She spoke with dignity.",
    "dilemma|noun|a situation where you must choose between two hard options|He faced a dilemma about which job to take.",
    "dimension|noun|a measurement of size such as length or width|Measure every dimension of the box.",
    "dinner|noun|the main meal of the day, eaten in the evening|We had dinner at eight.",
    "direct|adjective|going straight, without turning|Take the direct road to the station.",
    "direction|noun|the way something is pointing or moving|In which direction is the school?",
    "dirt|noun|loose earth or anything unclean|Wash the dirt off your shoes.",
    "disagree|verb|to have a different opinion|I disagree with that idea.",
    "disappear|verb|to go out of sight|The sun will disappear behind the hills.",
    "disaster|noun|a sudden event causing great damage|The flood was a disaster for the village.",
    "discipline|noun|training to obey rules and control yourself|Discipline helps students succeed.",
    "discount|noun|a reduction in the usual price|The shop offers a discount on shoes.",
    "discourage|verb|to make someone lose hope or confidence|Do not discourage the young players.",
    "discuss|verb|to talk about something with others|We will discuss the plan tomorrow.",
    "disease|noun|an illness of the body or mind|Clean water prevents disease.",
    "disguise|noun|something worn to hide who you are|He wore a disguise at the party.",
    "dishonest|adjective|not truthful; likely to cheat|A dishonest answer helps no one.",
    "dismiss|verb|to send someone away, or to allow a class to leave|The teacher will dismiss the class at four.",
    "distance|noun|the amount of space between two places|The distance between the towns is 20 kilometres.",
    "distant|adjective|far away|We heard a distant bell.",
    "distinct|adjective|clearly different or easy to notice|The two birds have distinct calls.",
    "distinguish|verb|to recognise the difference between things|Can you distinguish the twins?",
    "distribute|verb|to give out shares of something|Volunteers distribute food to the poor.",
    "district|noun|an area of a town, city or country|Our district has many schools.",
    "disturb|verb|to interrupt or worry someone|Do not disturb the sleeping baby.",
    "ditch|noun|a narrow channel dug at the side of a road|Rainwater flows into the ditch.",
    "diverse|adjective|of many different kinds|India is a diverse country.",
    "divide|verb|to split into parts or share out|Divide the cake into eight pieces.",
    "divorce|noun|the legal end of a marriage|The court granted them a divorce.",
    "dizzy|adjective|feeling as if everything is spinning|The height made him dizzy.",
    "dock|noun|an area of water where ships load and unload|The ship waited at the dock.",
    "doctor|noun|a person trained to treat the sick|The doctor advised rest.",
    "document|noun|a written or printed paper with information|Keep the document in a safe place.",
    "dodge|verb|to move quickly to avoid something|He had to dodge the ball.",
    "doll|noun|a child's toy shaped like a small person|She loves her cloth doll.",
    "domain|noun|an area of knowledge, or land owned by a ruler|History is not his domain.",
    "donate|verb|to give money or goods to help others|They donate clothes every winter.",
    "donkey|noun|an animal like a small horse with long ears|The donkey carried the load.",
    "donor|noun|a person who gives something, especially blood or money|A blood donor can save lives.",
    "doom|noun|certain death or destruction, or a terrible fate|The sailors feared their doom.",
    "dose|noun|a measured amount of medicine|Take one dose after food.",
    "dot|noun|a small round mark|Put a dot over the letter i.",
    "double|adjective|twice as much or as many|We need a double sheet of paper.",
    "doubt|noun|a feeling of not being sure|There is no doubt about his honesty.",
    "dough|noun|a thick mixture of flour and water for making bread|Knead the dough well.",
    "dove|noun|a white bird that is a symbol of peace|A dove flew over the garden.",
    "downtown|noun|the central part of a city, with shops and offices|We shopped downtown.",
    "dozen|noun|a group of twelve|A dozen eggs cost sixty rupees.",
    "draft|noun|a first, rough version of a piece of writing|Write a draft of your essay first.",
    "drag|verb|to pull something heavy along the ground|Drag the box into the room.",
    "dragon|noun|a large imaginary animal that breathes fire|The story tells of a friendly dragon.",
    "drain|verb|to let water flow away|Drain the water from the tank.",
    "drama|noun|a play for the stage, radio or television|We watched a drama at school.",
    "drastic|adjective|extreme and sudden|The town took drastic steps to save water.",
    "drawback|noun|a disadvantage|The only drawback is the high price.",
    "dream|noun|pictures in your mind while sleeping, or a hope for the future|Her dream is to become a pilot.",
    "dress|verb|to put clothes on; noun: a piece of clothing|She likes to dress neatly.",
    "drift|verb|to be carried slowly by water or air|The boat began to drift away.",
    "drill|noun|a tool for making holes, or repeated practice|The soldiers practise a fire drill.",
    "drink|verb|to take liquid into the mouth and swallow|Drink plenty of water in summer.",
    "drip|verb|to fall in small drops|Water began to drip from the tap.",
    "drive|verb|to make a vehicle move|He learned to drive a car.",
    "drop|noun|a tiny amount of falling liquid; verb: to let something fall|A drop of rain fell on the leaf.",
    "drought|noun|a long period with little or no rain|The drought ruined the crops.",
    "drown|verb|to die under water because you cannot breathe|Be careful not to drown in the deep pool.",
    "drum|noun|a musical instrument you hit with sticks|He plays the drum in the band.",
    "dry|adjective|not wet|Hang the clothes to dry.",
    "duck|noun|a water bird with a flat beak|A duck swam across the pond.",
    "due|adjective|expected or owed|The train is due at five.",
    "dull|adjective|not bright or interesting|The knife has a dull edge.",
    "dump|verb|to throw something away carelessly|Do not dump waste in the river.",
    "during|preposition|throughout a period of time|It rained during the night.",
    "dusk|noun|the time just after sunset when it is nearly dark|We returned home at dusk.",
    "dust|noun|tiny dry powder of earth or dirt|Wipe the dust from the shelf.",
    "duty|noun|something you must do because it is right or part of your job|It is a nurse's duty to care for patients.",
    "dwell|verb|to live in a place|They dwell in a small village.",
    "dynamic|adjective|full of energy and new ideas|She is a dynamic leader.",
    "eagle|noun|a large strong bird of prey|An eagle soared above the mountains.",
    "early|adjective|before the usual time|We took an early train.",
    "earn|verb|to get money for work, or to deserve something|He earns a living as a tailor.",
    "earnest|adjective|serious and sincere|She made an earnest request for help.",
    "earthquake|noun|a sudden shaking of the ground|The earthquake damaged many houses.",
    "ease|noun|a lack of difficulty or worry|He passed the test with ease.",
    "easily|adverb|without difficulty|She solved the puzzle easily.",
    "eastern|adjective|in or from the east|The eastern sky turned pink.",
    "easy|adjective|not difficult|This sum is easy.",
    "echo|noun|a sound that bounces back so you hear it again|We heard an echo in the cave.",
    "economy|noun|the system of money and trade in a country|The economy is growing steadily.",
    "edge|noun|the outside limit of something|Stand away from the edge of the cliff.",
    "edition|noun|a particular version of a book or newspaper|This is the second edition of the book.",
    "editor|noun|a person who prepares books or newspapers for printing|The editor corrected the article.",
    "educate|verb|to teach someone, especially at school|We must educate every child.",
    "either|determiner|one or the other of two|You may take either road.",
    "elbow|noun|the joint in the middle of the arm|He hurt his elbow while playing.",
    "elder|adjective|older of two people; noun: an older person|Respect your elders.",
    "elect|verb|to choose someone by voting|We elect a class leader every year.",
    "electric|adjective|worked by or producing electricity|An electric fan cools the room.",
    "elegant|adjective|graceful and attractive in appearance|She wore an elegant dress.",
    "element|noun|a basic substance that cannot be split into simpler parts|Oxygen is an element.",
    "elephant|noun|a very large animal with a trunk and tusks|The elephant is the largest land animal.",
    "elevator|noun|a machine that carries people up and down in a building|Take the elevator to the fifth floor.",
    "eligible|adjective|having the right to do or have something|You are eligible to vote at eighteen.",
    "eliminate|verb|to remove or get rid of something|We must eliminate errors from the list.",
    "else|adverb|in addition, or different|What else do you need?",
    "embarrass|verb|to make someone feel shy or uncomfortable|Do not embarrass him in public.",
    "emerge|verb|to come out of something or appear|The sun will emerge from behind the clouds.",
    "emergency|noun|a sudden dangerous situation needing quick action|Call this number in an emergency.",
    "emotion|noun|a strong feeling such as love, anger or fear|Joy is a happy emotion.",
    "empire|noun|a group of countries ruled by one person or government|The empire stretched across three continents.",
    "employ|verb|to give work to someone|The factory will employ fifty workers.",
    "empty|adjective|with nothing inside|The bottle is empty.",
    "enable|verb|to make it possible for someone to do something|A map will enable you to find the way.",
    "enclose|verb|to surround something, or to send something with a letter|Please enclose a copy of your certificate.",
    "encounter|verb|to meet someone unexpectedly, or to face a difficulty|We may encounter traffic on the way.",
    "encourage|verb|to give someone hope and confidence|Teachers encourage students to ask questions.",
    "endless|adjective|with no end, or seeming to last forever|The road seemed endless.",
    "endorse|verb|to publicly support or approve of something|The actor will endorse the new product.",
    "enemy|noun|a person or country that hates or fights another|They were enemies during the war.",
    "energy|noun|the power to be active and do work|Children have plenty of energy.",
    "enforce|verb|to make people obey a rule or law|Police enforce traffic rules.",
    "engage|verb|to take part in something, or to employ someone|Students engage in group work.",
    "engine|noun|a machine that makes something move|The train engine is powerful.",
    "engineer|noun|a person who designs and builds machines, roads or bridges|The engineer planned the bridge.",
    "enhance|verb|to improve the quality of something|Practice will enhance your skills.",
    "enjoy|verb|to get pleasure from something|We enjoy playing in the park.",
    "enormous|adjective|extremely large|An enormous tree stood in the yard.",
    "enough|determiner|as much as is needed|We have enough food for everyone.",
    "enquire|verb|to ask for information|He called to enquire about the course.",
    "enrich|verb|to make something richer or better|Reading will enrich your vocabulary.",
    "enrol|verb|to officially join a course or school|She will enrol in the dance class.",
    "ensure|verb|to make certain that something happens|Ensure the door is locked.",
    "enter|verb|to go into a place|Please enter the room quietly.",
    "entertain|verb|to amuse or interest people|The clown will entertain the children.",
    "enthusiasm|noun|great eagerness and interest|He spoke with enthusiasm about the project.",
    "entire|adjective|whole, complete|The entire class passed the test.",
    "entrance|noun|a door or gate where you go into a place|Meet me at the entrance of the park.",
    "entry|noun|the act of going in, or an item in a list|His entry won the art prize.",
    "envelope|noun|a flat paper cover for a letter|Put the letter in an envelope.",
    "environment|noun|the natural world around us|We must protect the environment.",
    "envy|verb|to wish you had what someone else has|Do not envy others; be grateful.",
    "episode|noun|one part of a story or television series|The last episode was exciting.",
    "equal|adjective|the same in amount, size or value|Divide the sweets into equal shares.",
    "equation|noun|a statement that two amounts are equal, using symbols|Solve the equation for x.",
    "equipment|noun|the tools and machines needed for a job|The laboratory has modern equipment.",
    "error|noun|a mistake|Check your work for errors.",
    "escape|verb|to get free from a place or danger|The bird managed to escape from the cage.",
    "especially|adverb|more than usual, or in particular|I love fruit, especially mangoes.",
    "essay|noun|a short piece of writing on a subject|Write an essay on your favourite book.",
    "essential|adjective|absolutely necessary|Water is essential for life.",
    "establish|verb|to set up something that will last|They plan to establish a new school.",
    "estate|noun|a large area of land with a house|The tea estate covers many hills.",
    "estimate|verb|to make a careful guess about an amount|Estimate the cost before you buy.",
    "etcetera|phrase|and other similar things, written as etc.|Bring pens, pencils, rulers, etcetera.",
    "ethical|adjective|relating to what is morally right|It is not ethical to copy in an exam.",
    "evening|noun|the part of the day between afternoon and night|We go for a walk in the evening.",
    "event|noun|something that happens, especially something important|The sports day is a big event.",
    "eventually|adverb|in the end, after a long time|He eventually finished the long race.",
    "evidence|noun|facts that show something is true|The police found evidence at the scene.",
    "evil|adjective|very bad and harmful|The story is about good fighting evil.",
    "exact|adjective|completely correct and accurate|Tell me the exact time.",
    "exaggerate|verb|to make something seem bigger or better than it is|Do not exaggerate the story.",
    "exam|noun|a test of knowledge|The maths exam is on Monday.",
    "examine|verb|to look at something closely|The doctor will examine your eyes.",
    "example|noun|something that shows or explains a general rule|Give an example of a fruit.",
    "exceed|verb|to be more than a certain amount|Do not exceed the speed limit.",
    "excellent|adjective|extremely good|She did excellent work this term.",
    "except|preposition|not including|Everyone came except Ravi.",
    "excess|noun|an amount that is more than needed|Avoid excess sugar in your diet.",
    "exchange|verb|to give something and receive something in return|We exchange gifts during the festival.",
    "excite|verb|to make someone feel very happy and interested|The trip will excite the children.",
    "excuse|noun|a reason given to explain a fault|He gave a good excuse for being late.",
    "exercise|noun|activity to keep the body fit, or a task for practice|Morning exercise keeps you healthy.",
    "exhaust|verb|to make someone very tired, or to use something up completely|The long climb will exhaust us.",
    "exhibit|verb|to show something publicly|Artists exhibit their paintings at the gallery.",
    "exist|verb|to be real or alive|Does life exist on other planets?",
    "exit|noun|a way out of a building|Use the side exit during the drill.",
    "expand|verb|to become larger in size or amount|The company plans to expand next year.",
    "expect|verb|to think something will happen|We expect rain today.",
    "expense|noun|money spent on something|Travel is a big expense.",
    "expensive|adjective|costing a lot of money|That watch is too expensive.",
    "experience|noun|knowledge gained by doing something|She has ten years of teaching experience.",
    "experiment|noun|a scientific test to learn something|We did an experiment with magnets.",
    "expert|noun|a person with great skill or knowledge|A computer expert fixed the system.",
    "explain|verb|to make something clear and easy to understand|Explain the rule with an example.",
    "explode|verb|to burst with a loud noise|Fireworks explode in the sky.",
    "explore|verb|to travel around a new place to learn about it|They explore the forest carefully.",
    "export|verb|to send goods to another country to sell|India exports tea to many countries.",
    "expose|verb|to uncover something, or to reveal the truth|Do not expose the film to light.",
    "express|verb|to show a feeling or idea in words|Express your ideas clearly.",
    "extend|verb|to make something longer or larger|They will extend the road by two kilometres.",
    "extra|adjective|more than what is usual or needed|We bought extra food for the guests.",
    "extract|noun|a short part taken from a book, or a substance taken from a plant|Read the extract and answer the questions.",
    "extraordinary|adjective|very unusual and surprising|She told an extraordinary story.",
    "extreme|adjective|very great in degree, or the farthest possible|The desert has extreme heat.",
    "eyebrow|noun|the line of hair above the eye|He raised an eyebrow in surprise."
  ];
  var WOTD_WORDS = WOTD_RAW.concat(WOTD_EXTRA_RAW).map(function (line) {
    var p = line.split("|");
    return { word: p[0], pos: p[1], meaning: p[2], example: p[3] };
  });
  var WordOfDay = {
    WORDS: WOTD_WORDS,
    forDate: function (dateStr) {
      var s = String(dateStr == null ? "" : dateStr).trim();
      var m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!m) throw new Error("Give the date as YYYY-MM-DD, like 2026-12-08.");
      var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      var ms = Date.UTC(y, mo - 1, d);
      var dt = new Date(ms);
      if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
        throw new Error("That is not a real calendar date — check the day and month.");
      }
      var days = Math.floor(ms / 86400000);
      var idx = ((days % WOTD_WORDS.length) + WOTD_WORDS.length) % WOTD_WORDS.length;
      var e = WOTD_WORDS[idx];
      return { word: e.word, pos: e.pos, meaning: e.meaning, example: e.example, date: s };
    }
  };

  TK.register("word-of-the-day-card-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Date</span><input type="date" class="f-date" value="2026-12-08"></label>' +
      '<p class="note">The card comes from a built-in list of ' + WOTD_WORDS.length + ' words. The word is picked by counting days since 1 January 1970 and dividing by the list size, so the same date always gives the same word.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = WordOfDay.forDate(txt(wrap, "f-date"));
        out.innerHTML = statGrid([["Word", r.word], ["Part of speech", r.pos], ["Meaning", r.meaning], ["Example", r.example], ["Date", r.date]]);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, WordOfDay);

  /* ================= 9. Vocabulary Quiz Maker =================
     Its own word → meaning list (word|meaning lines). */
  var QUIZ_RAW = [
    "abundant|more than enough, existing in large quantities",
    "accurate|correct in every detail",
    "ancient|very old, from long ago",
    "approach|to come near to something",
    "arrange|to put things in a neat or planned order",
    "avoid|to keep away from something",
    "brief|short in time or in words",
    "brilliant|very bright, or extremely clever",
    "calculate|to work out an answer using numbers",
    "capable|able to do something well",
    "capture|to catch or take control of",
    "certain|sure, without any doubt",
    "combine|to join or mix together",
    "compare|to look at how things are alike or different",
    "complete|whole, with nothing missing",
    "concentrate|to give all your attention to one thing",
    "consider|to think carefully about something",
    "construct|to build or make something",
    "continue|to keep going without stopping",
    "convince|to make someone believe or agree",
    "create|to make something new",
    "decade|a period of ten years",
    "declare|to announce something clearly and firmly",
    "decrease|to become less, or to make something less",
    "definite|clear, fixed and certain",
    "delicate|easily damaged, or gentle and fine",
    "demand|to ask firmly for something",
    "describe|to say what something is like",
    "destroy|to damage something so badly it cannot be used",
    "develop|to grow or build up over time",
    "differ|to be unlike something else",
    "disappear|to go out of sight",
    "distant|far away",
    "eager|wanting very much to do something",
    "effort|energy and work put into something",
    "enormous|extremely large",
    "essential|absolutely necessary",
    "estimate|to make a careful guess about an amount",
    "evidence|facts that show something is true",
    "examine|to look at something closely",
    "excellent|extremely good",
    "exist|to be real or alive",
    "expand|to become larger in size or amount",
    "expect|to think something will happen",
    "expensive|costing a lot of money",
    "explain|to make something clear and easy to understand",
    "familiar|well known or often seen",
    "famous|known by many people",
    "flexible|able to bend easily, or able to change",
    "frequent|happening often",
    "generous|happy to give more than expected",
    "gentle|kind, soft and not rough",
    "gradual|happening slowly over time",
    "grateful|feeling thankful",
    "hesitate|to pause because you are unsure",
    "honest|truthful and not cheating",
    "ignore|to pay no attention to something",
    "immediately|at once, without waiting",
    "include|to make something part of a whole",
    "increase|to become greater in size or amount",
    "independent|free, not controlled by others",
    "insist|to demand something firmly",
    "journey|a long trip from one place to another",
    "knowledge|what you know and understand",
    "locate|to find the place of something",
    "loyal|faithful and true to someone",
    "magnificent|splendid and impressive",
    "necessary|needed, that must be done",
    "observe|to watch carefully",
    "obvious|easy to see or understand",
    "ordinary|usual and normal, not special",
    "particular|special, or this one and not another",
    "patient|able to wait calmly",
    "peculiar|strange or unusual",
    "persuade|to talk someone into doing or believing something",
    "plentiful|existing in large amounts",
    "precise|exact and accurate",
    "predict|to say what will happen in the future",
    "prepare|to get ready for something",
    "preserve|to keep something safe and unchanged",
    "pretend|to act as if something were true when it is not",
    "prevent|to stop something from happening",
    "rapid|very quick",
    "rare|seldom seen, not common",
    "recent|happening a short time ago",
    "reduce|to make something smaller or less",
    "refuse|to say no to something",
    "regular|happening again and again in a pattern",
    "relax|to rest and become less tense",
    "rely|to depend on someone or something",
    "remain|to stay in the same place or state",
    "remind|to make someone remember something",
    "require|to need something",
    "rescue|to save from danger",
    "similar|alike, but not exactly the same",
    "sincere|honest and true in feelings",
    "sudden|happening quickly and unexpectedly",
    "suggest|to put forward an idea",
    "surround|to be or go all around something",
    "survive|to stay alive through danger",
    "temporary|lasting only a short time",
    "thrive|to grow strong and healthy",
    "tradition|a custom passed down over time",
    "transfer|to move from one place to another",
    "triumph|a great victory or success",
    "unique|the only one of its kind",
    "urgent|needing action at once",
    "valuable|worth a lot, or very useful",
    "various|of many different kinds",
    "vast|very great in area, size or amount",
    "visible|able to be seen",
    "vivid|bright, strong and clear",
    "wander|to walk slowly with no fixed plan",
    "wealth|a large amount of money and riches",
    "wisdom|good judgement from knowledge and experience",
    "wonder|to feel curiosity, or something amazing"
  ];
  var QUIZ_WORDS = QUIZ_RAW.map(function (line) {
    var idx = line.indexOf("|");
    return { word: line.slice(0, idx), meaning: line.slice(idx + 1) };
  });
  var VocabQuiz = {
    WORDS: QUIZ_WORDS,
    makeQuiz: function (seed, count, mode) {
      var s = seed == null ? 42 : Number(seed);
      if (!isFinite(s)) throw new Error("The seed must be a number.");
      var m = mode == null ? "meaning" : String(mode).trim().toLowerCase();
      if (m !== "meaning" && m !== "word") throw new Error("Choose a quiz mode: \"meaning\" (guess the meaning) or \"word\" (guess the word).");
      var c = count == null ? 10 : Math.floor(Number(count));
      if (!isFinite(c)) throw new Error("The number of questions must be a number.");
      c = Math.max(1, Math.min(QUIZ_WORDS.length, c));
      var rnd = mulberry32(s);
      var order = shuffled(QUIZ_WORDS.map(function (_, i) { return i; }), rnd);
      var picked = order.slice(0, c);
      var questions = picked.map(function (qi) {
        var entry = QUIZ_WORDS[qi];
        var others = [];
        // Never offer a distractor whose meaning is identical to the
        // correct one (audit fix — "extremely large" appeared twice and
        // made items ambiguous); meanings are de-duplicated in the bank
        // AND filtered here.
        for (var i = 0; i < QUIZ_WORDS.length; i++) {
          if (i === qi) continue;
          if (m === "meaning" && QUIZ_WORDS[i].meaning === entry.meaning) continue;
          others.push(i);
        }
        var distractors = shuffled(others, rnd).slice(0, 3);
        var correctText = m === "meaning" ? entry.meaning : entry.word;
        var optionTexts = [correctText].concat(distractors.map(function (di) {
          return m === "meaning" ? QUIZ_WORDS[di].meaning : QUIZ_WORDS[di].word;
        }));
        var opts = shuffled(optionTexts.map(function (t, i) { return { t: t, i: i }; }), rnd);
        var options = opts.map(function (o) { return o.t; });
        var answerIndex = opts.findIndex(function (o) { return o.i === 0; });
        return {
          question: m === "meaning" ? entry.word : entry.meaning,
          options: options,
          answerIndex: answerIndex
        };
      });
      var letters = ["A", "B", "C", "D"];
      var qLines = ["VOCABULARY QUIZ", m === "meaning" ? "Choose the correct meaning of each word." : "Choose the correct word for each meaning.", ""];
      questions.forEach(function (q, i) {
        qLines.push((i + 1) + ". " + (m === "meaning" ? "What does \"" + q.question + "\" mean?" : "Which word means: " + q.question));
        q.options.forEach(function (o, j) { qLines.push("   " + letters[j] + ". " + o); });
        qLines.push("");
      });
      var keyLines = questions.map(function (q, i) {
        return (i + 1) + ". " + letters[q.answerIndex] + " — " + q.options[q.answerIndex];
      });
      return { questions: questions, quizText: qLines.join("\n"), answerKey: keyLines.join("\n") };
    }
  };

  TK.register("vocabulary-quiz-maker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Seed (same seed = same quiz)</span><input type="number" class="f-seed" value="7" step="1"></label>' +
      '<label class="fld"><span>Questions</span><input type="number" class="f-count" value="5" step="1" min="1" max="' + QUIZ_WORDS.length + '"></label>' +
      '<label class="fld"><span>Mode</span><select class="f-mode"><option value="meaning" selected>Show the word — guess the meaning</option><option value="word">Show the meaning — guess the word</option></select></label>' +
      '<p class="note">Questions come from a built-in list of ' + QUIZ_WORDS.length + ' words. The quiz sheet never shows the answers — the key is printed separately below, for the teacher or parent.</p>' +
      '<div class="tool-out out"></div><div class="tool-out out-key"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out"), keyOut = wrap.querySelector(".out-key");
    function update() {
      try {
        var seedRaw = wrap.querySelector(".f-seed").value.trim();
        var cntRaw = wrap.querySelector(".f-count").value.trim();
        var r = VocabQuiz.makeQuiz(seedRaw === "" ? 42 : num(seedRaw, "the seed"), cntRaw === "" ? 10 : num(cntRaw, "the number of questions"), wrap.querySelector(".f-mode").value);
        out.innerHTML = "<pre>" + TK.esc(r.quizText) + "</pre>";
        keyOut.innerHTML = "<p><strong>Answer key — for the teacher or parent</strong></p><pre>" + TK.esc(r.answerKey) + "</pre>";
      } catch (e) { out.innerHTML = errHtml(e); keyOut.innerHTML = ""; }
    }
    bind(wrap, update);
  }, VocabQuiz);

  /* ================= 10. Root Words Explorer =================
     Compact table: root|origin|meaning|word:sense,word:sense */
  var ROOT_RAW = [
    "bio|Greek|life|biology:the study of living things,biography:the story of a person's life,biosphere:the part of the earth where life exists",
    "geo|Greek|earth|geography:the study of the earth and its lands,geology:the study of rocks and the earth,geometry:the maths of shapes on the earth and in space",
    "port|Latin|carry|transport:to carry across from place to place,portable:easy to carry,import:to carry goods into a country,export:to carry goods out of a country",
    "dict|Latin|say|dictionary:a book that says what words mean,dictate:to say words for someone to write,predict:to say beforehand what will happen",
    "spect|Latin|look|spectator:one who watches an event,inspect:to look into carefully,spectacles:glasses you look through",
    "aqua|Latin|water|aquarium:a tank of water for fish,aquatic:living in water,aqueduct:a channel that carries water",
    "phon|Greek|sound|telephone:a device that carries sound far away,phonics:learning reading through sounds,microphone:a device that makes sounds louder",
    "graph|Greek|write or draw|autograph:a person's own writing of their name,paragraph:a section of writing,photograph:a picture drawn by light",
    "scop|Greek|look or watch|telescope:a tool for looking at far things,microscope:a tool for looking at tiny things,periscope:a tool for looking over or around things",
    "micro|Greek|small|microscope:a tool for seeing small things,microbe:a tiny living thing,microwave:an oven using very short waves",
    "tele|Greek|far|telephone:sound carried from far away,television:pictures seen from far away,telescope:a tool for looking far",
    "auto|Greek|self|automatic:working by itself,autograph:writing your own name,autobiography:the story of your own life written by you",
    "chron|Greek|time|chronology:events arranged in time order,chronic:lasting a long time,synchronise:to make things happen at the same time",
    "therm|Greek|heat|thermometer:a tool that measures heat,thermal:relating to heat,thermos:a flask that keeps heat in",
    "hydro|Greek|water|hydroelectric:electricity made with water power,dehydrate:to lose water,hydrogen:a gas whose name means water-maker",
    "photo|Greek|light|photograph:a picture made with light,photosynthesis:plants making food using light,photon:a tiny particle of light",
    "astro|Greek|star|astronomy:the study of stars and space,astronaut:a person who travels among the stars,asterisk:a small star-shaped mark",
    "dem|Greek|people|democracy:rule by the people,demographic:relating to populations of people,epidemic:a disease spreading among many people",
    "path|Greek|feeling or suffering|sympathy:feeling with someone,empathy:understanding another's feelings,pathetic:arousing pity or sadness",
    "phil|Greek|love|philosophy:the love of wisdom,philanthropy:love of people shown by giving,bibliophile:a lover of books",
    "morph|Greek|form or shape|metamorphosis:a complete change of form,amorphous:without a clear shape,morphology:the study of forms of words or living things",
    "meter|Greek|measure|thermometer:a measurer of heat,speedometer:a measurer of speed,diameter:a measure across a circle",
    "scrib|Latin|write|scribe:a person who writes,scribble:to write carelessly,describe:to write or say what something is like",
    "script|Latin|written|manuscript:a hand-written book,scripture:sacred writings,postscript:a note written after the main letter",
    "ject|Latin|throw|reject:to throw back or refuse,project:to throw forward or plan,eject:to throw out",
    "rupt|Latin|break|erupt:to burst out,bankrupt:unable to pay debts,interrupt:to break into a conversation",
    "struct|Latin|build|structure:something built,construct:to build,instruct:to build knowledge in someone by teaching",
    "tract|Latin|pull or drag|tractor:a vehicle that pulls farm tools,attract:to pull attention towards,extract:to pull out",
    "voc|Latin|call or voice|vocal:relating to the voice,vocabulary:the words a person knows,invoke:to call upon for help",
    "vid|Latin|see|video:moving pictures to be seen,evident:clearly seen,provide:to see ahead and supply what is needed",
    "vis|Latin|see|visible:able to be seen,vision:the power of seeing,supervise:to watch over work",
    "ped|Latin|foot|pedal:a lever pressed by the foot,pedestrian:a person walking on foot,centipede:a creature with many feet",
    "man|Latin|hand|manual:done by hand or a hand-book,manage:to handle and control,manufacture:to make by hand or machine",
    "mot|Latin|move|motor:a machine that makes movement,motion:movement,promote:to move someone up to a higher post",
    "terr|Latin|land or earth|territory:land under one rule,terrace:a flat area of land,subterranean:under the ground",
    "mar|Latin|sea|marine:relating to the sea,mariner:a sailor,submarine:a vessel that travels under the sea",
    "sol|Latin|sun|solar:relating to the sun,parasol:a shade against the sun,solarium:a room filled with sunlight",
    "lun|Latin|moon|lunar:relating to the moon,lunatic:an old word for a person once believed to be affected by the moon",
    "ann|Latin|year|annual:happening every year,anniversary:a yearly celebration,annals:year-by-year records",
    "cent|Latin|hundred|century:a hundred years,percent:out of every hundred,centimetre:one hundredth of a metre",
    "multi|Latin|many|multicolour:having many colours,multimedia:using many forms of media,multiple:more than one"
  ];
  var ROOTS = ROOT_RAW.map(function (line) {
    var p = line.split("|");
    return {
      root: p[0], origin: p[1], meaning: p[2],
      examples: p[3].split(",").map(function (ex) {
        var i = ex.indexOf(":");
        return { word: ex.slice(0, i), sense: ex.slice(i + 1) };
      })
    };
  });
  var Roots = {
    ROOTS: ROOTS,
    lookup: function (root) {
      var w = String(root == null ? "" : root).trim().toLowerCase().replace(/-+$/, "").replace(/^-+/, "");
      if (!w) throw new Error("Type a root, like bio, geo or port.");
      for (var i = 0; i < ROOTS.length; i++) {
        if (ROOTS[i].root === w) {
          var e = ROOTS[i];
          return { root: e.root, origin: e.origin, meaning: e.meaning, examples: e.examples, found: true };
        }
      }
      return { root: w, origin: null, meaning: null, examples: [], found: false };
    }
  };

  TK.register("root-words-explorer", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Root (a trailing hyphen is fine, e.g. bio-)</span><input type="text" class="f-word" value="bio"></label>' +
      '<p class="note">This built-in list covers ' + ROOTS.length + ' Greek and Latin roots. Learn one root and you hold the key to a whole family of English words built from it.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = Roots.lookup(txt(wrap, "f-word"));
        if (!r.found) { out.innerHTML = '<p class="err">⚠ That root is not in the built-in list of ' + ROOTS.length + ' roots yet. Try bio, geo, port or dict.</p>'; return; }
        out.innerHTML = statGrid([["Root", r.root], ["Origin", r.origin], ["Meaning", r.meaning]]) +
          r.examples.map(function (e) { return "<p><strong>" + TK.esc(e.word) + "</strong> — " + TK.esc(e.sense) + "</p>"; }).join("");
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, Roots);
})();
