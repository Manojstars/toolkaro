// ToolKaro audit fixes — Builder H (Study + Exam + Language) verification.
// Standalone: loads the owned JS files into a jsdom window with a stub TK
// registry (same eval pattern as smoke.mjs) and asserts the FIXED
// behaviour from audit/judge-h-study-exam-language.md.
// Run: node tests/audit-fixes-h.mjs   (must exit 0)
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILES = [
  "js/tools-b6-citations.js", "js/tools-b6-classroom.js", "js/tools-b6-flashcards.js",
  "js/tools-b6-notes.js", "js/tools-b6-reading.js", "js/tools-b6-study.js",
  "js/tools-b10-learning.js", "js/tools-b10-scripts.js", "js/tools-b10-speech.js",
  "js/tools-b10-vocab.js", "js/tools-b10-writing.js",
  "js/tools-b14-aptitude.js", "js/tools-b14-competitive.js", "js/tools-b14-exam.js",
  "js/tools-b14-fresher.js"
];

const dom = new JSDOM("<!doctype html><html><body></body></html>", { runScripts: "dangerously" });
const { window } = dom;
window.__tools = {};
window.TK = {
  register(id, render, logic) { window.__tools[id] = logic; },
  esc: (s) => String(s == null ? "" : s),
  el: () => { throw new Error("TK.el not available in logic tests"); },
  textTool: () => { throw new Error("TK.textTool not available in logic tests"); },
  downloadText: () => {}, toast: () => {}
};
for (const f of FILES) {
  window.eval(await readFile(join(ROOT, f), "utf8"));
}
const T = window.__tools;

let passed = 0, failed = 0;
const failures = [];
function check(name, cond, extra) {
  if (cond) passed++;
  else { failed++; failures.push(name + (extra ? " — " + extra : "")); }
}
function eq(name, got, want) { check(name, got === want, "got " + JSON.stringify(got) + ", want " + JSON.stringify(want)); }

// ── 1. Blood relations: independent recomputation over 250 seeds ─────
// Family semantics encoded HERE, from scratch: params.chain lists people
// oldest -> youngest, each the parent of the next. The side of an
// ancestor is the gender of the TARGET'S PARENT (chain[gap-1]).
{
  const logic = T["blood-relations-practice-maker"];
  let total = 0, bad = 0, gap3 = 0, gap3Bad = 0;
  function expectedAncestor(chain, gap) {
    const asked = chain[0], targetParent = chain[gap - 1];
    if (gap === 1) return asked.gender === "M" ? "Father" : "Mother";
    const side = targetParent.gender === "M" ? "Paternal " : "Maternal ";
    const base = asked.gender === "M" ? "Grandfather" : "Grandmother";
    return gap === 2 ? side + base : side + "Great-" + base.toLowerCase();
  }
  function expectedDescendant(chain, gap) {
    const asked = chain[gap];
    if (gap === 1) return asked.gender === "M" ? "Son" : "Daughter";
    const base = asked.gender === "M" ? "Grandson" : "Granddaughter";
    return gap === 2 ? base : "Great-" + base.toLowerCase();
  }
  for (let seed = 1; seed <= 250; seed++) {
    const set = logic({ seed, count: 30, difficulty: "medium" });
    for (const q of set.questions) {
      const p = q.params; total++;
      let want = null;
      if (p.kind === "ancestor") { want = expectedAncestor(p.chain, p.gap); if (p.gap === 3) gap3++; }
      else if (p.kind === "descendant") want = expectedDescendant(p.chain, p.gap);
      else if (p.kind === "sibling-parent") want = (p.bGender === "M" ? "Paternal " : "Maternal ") + (p.aGender === "M" ? "Uncle" : "Aunt");
      else if (p.kind === "spouse-parent") want = p.spouseGender === "M" ? "Father" : "Mother";
      if (want !== null && q.answer !== want) {
        bad++;
        if (p.kind === "ancestor" && p.gap === 3) gap3Bad++;
        if (failures.length < 8) failures.push("blood seed " + seed + ": got " + q.answer + ", want " + want + " :: " + q.q);
      }
    }
  }
  check("blood-relations: all " + total + " keys recomputed independently match", bad === 0, bad + " wrong");
  check("blood-relations: great-grandparent (gap-3) items present", gap3 >= 400, "gap3=" + gap3);
  check("blood-relations: gap-3 pass rate 100%", gap3Bad === 0, gap3Bad + "/" + gap3 + " wrong");
  console.log("blood-relations recomputation: " + (total - bad) + "/" + total + " keys correct; gap-3: " + (gap3 - gap3Bad) + "/" + gap3);
}

// ── 2. Direction sense: recompute endpoints from params ──────────────
{
  const logic = T["direction-sense-practice-maker"];
  const VEC = { North: [0, 1], East: [1, 0], South: [0, -1], West: [-1, 0] };
  let checked = 0, bad = 0, repeats = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const set = logic({ seed, count: 20, difficulty: "hard" });
    for (const q of set.questions) {
      if (q.params.kind !== "position") continue;
      checked++;
      let x = 0, y = 0;
      q.params.legs.forEach((L, i) => {
        x += VEC[L.dir][0] * L.dist; y += VEC[L.dir][1] * L.dist;
        if (i > 0 && q.params.legs[i - 1].dir === L.dir) repeats++;
      });
      const dist = Math.round(Math.sqrt(x * x + y * y) * 100) / 100;
      const ns = y > 0 ? "North" : y < 0 ? "South" : "", ew = x > 0 ? "East" : x < 0 ? "West" : "";
      const label = x === 0 && y === 0 ? "at the starting point" : (ns && ew ? ns + "-" + ew : ns || ew);
      const want = String(dist) + " km, " + label;
      if (q.answer !== want) { bad++; if (failures.length < 10) failures.push("direction seed " + seed + ": got " + q.answer + " want " + want); }
    }
  }
  check("direction-sense: endpoints recomputed match (" + checked + " items)", bad === 0, bad + " wrong");
  check("direction-sense: no repeated consecutive direction legs", repeats === 0, repeats + " repeats");
}

// ── 3. Verb conjugation golden list ──────────────────────────────────
{
  const conjugate = T["verb-conjugation-table-maker"];
  const cases = [
    ["occur", "occurred", "occurring"], ["refer", "referred", "referring"],
    ["admit", "admitted", "admitting"], ["permit", "permitted", "permitting"],
    ["prefer", "preferred", "preferring"], ["control", "controlled", "controlling"],
    ["patrol", "patrolled", "patrolling"], ["panic", "panicked", "panicking"],
    ["picnic", "picnicked", "picnicking"], ["mimic", "mimicked", "mimicking"],
    ["traffic", "trafficked", "trafficking"], ["quiz", "quizzed", "quizzing"],
    ["stop", "stopped", "stopping"], ["visit", "visited", "visiting"],
    ["offer", "offered", "offering"], ["play", "played", "playing"],
    ["carry", "carried", "carrying"], ["forget", "forgot", "forgetting"]
  ];
  for (const [v, past, ing] of cases) {
    const r = conjugate(v);
    eq("verb " + v + " past", r.past, past);
    eq("verb " + v + " -ing", r.presentParticiple, ing);
  }
  eq("verb quiz 3rd person", conjugate("quiz").thirdPerson, "quizzes");
  eq("verb panic 3rd person", conjugate("panic").thirdPerson, "panics");
  eq("verb dye -ing is dyeing (not dying)", conjugate("dye").presentParticiple, "dyeing");
  eq("verb die -ing is dying", conjugate("die").presentParticiple, "dying");
  eq("verb dye past", conjugate("dye").past, "dyed");
}

// ── 4. Transliteration, both directions ──────────────────────────────
{
  const fwd = T["english-to-hindi-transliteration-tool"];
  const rev = T["roman-hindi-converter"];
  const fwdCases = {
    accha: "अच्छा", ladka: "लड़का", ladki: "लड़की", krishna: "कृष्ण", chhatra: "छात्र",
    khaana: "खाना", paani: "पानी", bharat: "भारत", zindagi: "ज़िंदगी", ishq: "इश्क़",
    gyaan: "ज्ञान", mera: "मेरा", kitaab: "किताब", shanti: "शांति"
  };
  for (const [roman, dev] of Object.entries(fwdCases)) eq("fwd " + roman, fwd(roman).output, dev);
  check("fwd: nothing skipped for everyday words", fwd("accha ladka krishna").skipped.length === 0);
  const revCases = {
    "कृष्ण": "krishna", "ज्ञान": "gyaan", "किताब": "kitaab", "शांति": "shaanti",
    "क़िला": "qila", "लड़का": "ladka", "नमस्ते": "namaste", "खाना": "khaana"
  };
  for (const [dev, roman] of Object.entries(revCases)) eq("rev " + dev, rev(dev).output, roman);
  check("rev: no mixed-script output for conjunct words", !/[ऀ-ॏ]/.test(rev("कृष्ण ज्ञान शांति").output.replace(/कृष्ण|ज्ञान|शांति/g, "")) || rev("कृष्ण").output === "krishna");
}

// ── 5. Plurals + articles ────────────────────────────────────────────
{
  const plural = T["singular-plural-practice-maker"].plural;
  const cases = {
    analysis: "analyses", crisis: "crises", thesis: "theses", quiz: "quizzes",
    phenomenon: "phenomena", criterion: "criteria", cactus: "cacti", fungus: "fungi",
    baby: "babies", knife: "knives", child: "children", box: "boxes", photo: "photos"
  };
  for (const [n, p] of Object.entries(cases)) eq("plural " + n, plural(n), p);

  const articleFor = T["articles-practice-worksheet"].articleFor;
  eq("article eulogy", articleFor("eulogy"), "a");
  eq("article MBA", articleFor("MBA"), "an");
  eq("article X-ray", articleFor("X-ray"), "an");
  eq("article mba (lowercase)", articleFor("mba"), "an");
  eq("article hour", articleFor("hour"), "an");
  eq("article university", articleFor("university"), "a");
  eq("article European", articleFor("European"), "a");
  eq("article apple", articleFor("apple"), "an");
  eq("article PhD", articleFor("PhD"), "a");
}

// ── 6. Citations against APA 7 / Chicago 17 / IEEE / Vancouver ───────
{
  const journal = {
    type: "journal",
    authors: [{ first: "John", last: "Smith" }, { first: "Priya", last: "Sharma" }, { first: "Raj", last: "Kumar" }],
    year: "2020", title: "Deep Learning for Vision", journal: "Journal of Machine Learning",
    volume: "12", issue: "3", pages: "45-67", doi: "10.1000/xyz123"
  };
  const book = {
    type: "book", authors: [{ first: "Jane", last: "Austen" }], year: "1813",
    title: "Pride and Prejudice", publisher: "Penguin", place: "London"
  };
  const apa = T["apa-citation-generator"](journal);
  check("APA journal title italicised", apa.includes("*Journal of Machine Learning*"), apa);
  check("APA journal volume italicised", apa.includes("*12*"), apa);
  const apaSite = T["website-citation-generator"]({
    type: "website", authors: [{ first: "John", last: "Smith" }], title: "My Page",
    siteName: "Example Site", year: "2024", url: "https://example.com/page"
  }, "apa");
  check("APA website includes site name", apaSite.includes("Example Site"), apaSite);
  const apaSiteAlias = T["website-citation-generator"]({
    type: "website", authors: [{ first: "John", last: "Smith" }], title: "My Page",
    site: "Example Site", year: "2024", url: "https://example.com/page"
  }, "apa");
  check("APA website site name via 'site' alias", apaSiteAlias.includes("Example Site"), apaSiteAlias);
  const chi = T["chicago-citation-generator"](book);
  check("Chicago book has place: publisher", chi.includes("London: Penguin"), chi);
  const chiCity = T["chicago-citation-generator"]({ ...book, place: undefined, city: "London" });
  check("Chicago book accepts city alias", chiCity.includes("London: Penguin"), chiCity);
  const ieee = T["ieee-citation-generator"](book);
  check("IEEE book has place before publisher", ieee.includes("London: Penguin"), ieee);
  const van = T["vancouver-citation-generator"](journal);
  check("Vancouver uses verified NLM abbreviation J Mach Learn", van.includes("J Mach Learn"), van);
  check("Vancouver does NOT invent 'J Machine Learn'", !van.includes("J Machine Learn"), van);
  const vanUnknown = T["vancouver-citation-generator"]({ ...journal, journal: "Journal of Obscure Studies" });
  check("Vancouver prints unknown journal in full", vanUnknown.includes("Journal of Obscure Studies"), vanUnknown);
  const bib = T["bibtex-entry-generator"]({ ...journal, title: "A Study of Deep Learning" });
  check("BibTeX key skips leading article (no trailing 'a')", /@article\{smith2020study,/.test(bib), bib.split("\n")[0]);
}

// ── 7. Syllables + rhyme ─────────────────────────────────────────────
{
  const split = T["pronunciation-syllable-splitter"];
  eq("syllables rhythm = 2", split("rhythm").count, 2);
  eq("syllables pronunciation = 5", split("pronunciation").count, 5);
  eq("syllables banana = 3", split("banana").count, 3);
  eq("syllables computer = 3", split("computer").count, 3);
  eq("syllables table = 2", split("table").count, 2);
  const rhyme = T["poem-rhyme-scheme-checker"];
  eq("rhyme Roses quatrain = ABCB", rhyme("Roses are red\nViolets are blue\nSugar is sweet\nAnd so are you").scheme, "ABCB");
  eq("rhyme ABAB still works", rhyme("The cat sat on the mat\nThe dog ran in the sun\nThe bird flew over the mat\nThe boy had lots of fun").scheme, "ABAB");
}

// ── 8. Study cluster ─────────────────────────────────────────────────
{
  const mnemonic = T["mnemonic-sentence-generator"];
  eq("mnemonic planets = classic sentence",
    mnemonic(["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"]).sentence,
    "My Very Excellent Mother Just Served Us Noodles.");
  check("mnemonic MVEM is grammatical", mnemonic(["Mercury", "Venus", "Earth", "Mars"]).sentence.includes("My Very Excellent Mother"),
    mnemonic(["Mercury", "Venus", "Earth", "Mars"]).sentence);
  const palace = T["memory-palace-planner"];
  const pairs = palace(["Door", "Sofa"], ["Keys", "Book"]);
  check("memory palace pairs carry a generated image", pairs.every(p => typeof p.image === "string" && p.image.includes(p.item)), JSON.stringify(pairs[0]));

  const qb = T["question-bank-maker"];
  const bank = qb("Fractions", { short: 2, long: 1, mcq: 1 });
  check("question bank has real stems", /Define the most important term in Fractions/.test(bank), bank.slice(0, 200));
  check("question bank question count", (bank.match(/^\d+\./gm) || []).length === 4);
  const own = qb("Algebra", { short: 0, long: 0, mcq: 0, questions: ["Solve 2x + 3 = 11."] });
  check("question bank prints teacher's own questions", own.includes("Solve 2x + 3 = 11."), own.slice(0, 200));

  const tf = T["true-or-false-quiz-maker"];
  check("tf key for marked lines", JSON.stringify(tf("T The sky is blue.\nF Water is dry.").key) === "[true,false]");
  let tfThrew = false;
  try { tf("The sky is blue."); } catch (e) { tfThrew = /no T\/F marker/.test(e.message); }
  check("tf unmarked line is an error, not silently TRUE", tfThrew);

  const sched = T["revision-timetable-generator"];
  const rot = sched(["Maths", "English"], "2026-01-01", "2026-01-04", 2);
  check("timetable equal weights = plain rotation", rot.map(r => r.subject).join(",") === "Maths,English,Maths", JSON.stringify(rot));
  const weighted = sched(["Maths :: 3", "English"], "2026-01-01", "2026-01-13", 2);
  const mathsDays = weighted.filter(r => r.subject === "Maths").length;
  check("timetable weight 3 gets ~3x the days", mathsDays >= 8 && weighted.length - mathsDays <= 4, "maths=" + mathsDays + " of " + weighted.length);

  const checklist = T["daily-revision-checklist-maker"]("2026-01-05", ["Algebra", "Geometry"], 2);
  check("checklist sessions are distinct tasks, not 'Session 1/2'", !/Session \d/.test(checklist) && /Recall from memory/.test(checklist), checklist.slice(0, 200));

  const doubts = T["doubt-list-organiser"]("Algebra: why does x move?\nWhy is the sky blue?");
  check("doubt organiser accepts 'Topic: doubt'", doubts.groups.Algebra && doubts.groups.Algebra.length === 1 && doubts.groups.Untagged.length === 1, JSON.stringify(doubts.groups));

  const feedback = T["teacher-feedback-form-maker"]({ teacher: "Ms Rao", subject: "Maths", className: "8A", criteria: "Punctuality\nUse of examples" });
  check("feedback criteria are editable", feedback.includes("Punctuality") && feedback.includes("Use of examples"), feedback.slice(0, 200));

  const difficulty = T["text-difficulty-scorer"]("The cat sat on the mat.");
  check("difficulty display values clamped", difficulty.readingEaseDisplay <= 100 && difficulty.gradeDisplay >= 0, JSON.stringify(difficulty));
  check("difficulty age label follows clamped grade", /age [5-7]\b/.test(difficulty.label), difficulty.label);

  const hl = T["notes-highlighter-planner"]("DNA: the code of life. RNA copies it, e.g. in cells. Note: check this later please.");
  check("highlighter definitions need term + defining text", hl.definitions >= 1 && Array.isArray(hl.definitionList), JSON.stringify(hl));
}

// ── 9. Language cluster extras ───────────────────────────────────────
{
  const elo = T["elocution-passage-practice-maker"];
  const custom = elo.practice("The quick brown fox jumps over the lazy dog near the river bank today", 130);
  check("elocution accepts a pasted passage", custom.words >= 10 && custom.markedText.includes("dog"), JSON.stringify(custom.words));
  let eloThrew = false;
  try { elo.practice("nope"); } catch (e) { eloThrew = true; }
  check("elocution still rejects unknown passage ids", eloThrew);

  const names = T["story-character-name-maker"];
  const cast = names.make(5, 3, "indian", "female");
  eq("name maker honours requested count", cast.names.length, 3);
  const surnames = cast.names.map(n => n.split(" ").pop());
  check("name maker does not repeat surnames in one cast", new Set(surnames).size === surnames.length, cast.names.join("; "));

  const passive = T["passive-voice-detector"];
  check("passive: progressive passive caught", passive("The bridge is being built.").sentences[0].passive === true);
  check("passive: 'was written' still caught", passive("The report was written by the team.").sentences[0].passive === true);
  check("passive: be + adjective stative not flagged", passive("She was happy.").sentences[0].passive === false);

  const essay = T["essay-structure-checker"];
  const withThesis = essay("School uniforms should be compulsory. This essay will discuss the reasons.\n\nFirstly, uniforms save money.\n\nSecondly, uniforms create equality.\n\nIn conclusion, uniforms are a good idea.");
  check("essay checker shows the thesis sentence", typeof withThesis.thesisSentence === "string" && withThesis.thesisSentence.length > 10, JSON.stringify(withThesis.thesisSentence));
  const noThesis = essay("Cats are small animals. They sleep a lot.\n\nDogs are loyal animals. They bark at strangers.");
  check("essay checker reports 'none found' as null thesis", noThesis.thesisSentence === null, JSON.stringify(noThesis.thesisSentence));

  const syn = T["synonym-finder-word-lists"];
  check("synonym: 'low' no longer lists the wrong sense 'short'", !syn.lookup("low").synonyms.includes("short"), syn.lookup("low").synonyms.join(","));

  const affix = T["prefix-and-suffix-explorer"];
  check("affix: whole word 'replay' finds re-", affix.lookup("replay").found === true && affix.lookup("replay").affix === "re");
  check("affix: whole word 'kindness' finds -ness", affix.lookup("kindness").found === true && affix.lookup("kindness").affix === "ness");

  const wotd = T["word-of-the-day-card-maker"];
  check("word-of-the-day bank holds a full year (365+)", wotd.WORDS.length >= 365, "words=" + wotd.WORDS.length);

  const quiz = T["vocabulary-quiz-maker"];
  let quizBad = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const qz = quiz.makeQuiz(seed, 10, "meaning");
    for (const q of qz.questions) {
      if (new Set(q.options).size !== q.options.length) quizBad++;
      const entry = quiz.WORDS.find(w => w.word === q.question);
      if (!entry || q.options[q.answerIndex] !== entry.meaning) quizBad++;
    }
  }
  check("vocab quiz: no duplicate/ambiguous options across 25 seeds", quizBad === 0, quizBad + " bad");

  const headline = T["linkedin-headline-maker-fresher"];
  const bare = headline({ role: "Data Analyst", skills: "SQL, Excel, Python", goal: "internship" });
  check("headline: bare goal no longer yields 'Aspiring … | internship'",
    bare.headlines.every(h => h !== "Aspiring Data Analyst | internship") && bare.headlines[1].includes("Seeking"),
    bare.headlines[1]);
}

console.log("\n audit-fixes-h: " + passed + " passed, " + failed + " failed");
if (failures.length) { console.log("FAILURES:\n - " + failures.join("\n - ")); process.exit(1); }
process.exit(0);
