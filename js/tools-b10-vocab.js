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
    "quiet:silent,still,hushed|slow:unhurried,gradual,leisurely|high:tall,lofty,elevated|low:short,deep-set,sunken|" +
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
      '<p class="note">This built-in list covers ' + n + ' words, each with 3–6 synonyms for school and everyday writing. It works fully offline — words outside the list are reported honestly, not guessed.</p>' +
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
      return { found: false, kind: null, affix: a, meaning: null, examples: [] };
    }
  };

  TK.register("prefix-and-suffix-explorer", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Prefix or suffix (hyphens optional)</span><input type="text" class="f-word" value="un-"></label>' +
      '<p class="note">This built-in list covers ' + Affixes.PREFIXES.length + ' prefixes and ' + Affixes.SUFFIXES.length + ' suffixes. A prefix goes at the start of a word (un + happy = unhappy); a suffix goes at the end (kind + ness = kindness).</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = Affixes.lookup(txt(wrap, "f-word"));
        if (!r.found) { out.innerHTML = '<p class="err">⚠ That affix is not in the built-in list yet. Try un-, re-, -ful or -ness.</p>'; return; }
        out.innerHTML = statGrid([["Affix", (r.kind === "prefix" ? r.affix + "-" : "-" + r.affix)], ["Kind", r.kind], ["Meaning", r.meaning], ["Examples", r.examples.join(", ")]]);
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
  var WOTD_WORDS = WOTD_RAW.map(function (line) {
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
    "vast|extremely large",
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
        for (var i = 0; i < QUIZ_WORDS.length; i++) if (i !== qi) others.push(i);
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
