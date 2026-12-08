# ToolKaro Batch 10 — Language, Text & Writing: BUILD SPEC

Plan source: `plan_data.py` BATCHES[4] (50 tools, 5 clusters, creating the NEW
category **Language & Writing**, slug `"language"`).

Parent decision (overlap audit, 2026-12-08): **48 build, 2 flagged — do NOT build:**

- `Sentence Counter and Analyser` — SAME function as existing `sentence-counter`
  (Text): it already returns sentence count, word count, average words per
  sentence and longest sentence — counting plus analysis. Flagged.
- `Repeated Word Finder` — SAME function as existing `duplicate-word-finder`
  (Text): it already finds accidental doubles and every word repeated 3+ times
  with counts. Flagged.

Grand total after this batch: 787 + 48 = **835 tools, 17 categories.**

## Architecture rules (identical to Batches 6–9)

- One IIFE module per cluster in `js/`, `"use strict"`, original code and copy only.
- Every tool: `TK.register("<id>", renderFn, logic)` where `logic` is the pure
  function/object the smoke tests call. Logic must be deterministic and DOM-free.
- UI idiom (copy `js/tools-b8-units.js`): helpers `fmt`, `num`, `statGrid(pairs)`,
  `working(steps)`, `errHtml(e)`, `bind(wrap, update)`, `blankNum(wrap, cls)`.
  Result HTML goes in `<div class="tool-out out"></div>`; errors render inline as
  `<p class="err">⚠ …</p>` — never a crash, never NaN on the page.
- Every tool page: pre-filled realistic example, plain-language copy, the method /
  rule / word-list size stated on the page (class "note") wherever the spec says so.
- Seeded randomness only (mulberry32, as in tools-b3-imga.js) wherever a maker
  shuffles or picks. Never call Math.random in logic that tests exercise.
  Default seed when the user does not care: 42.
- Worksheet makers ALWAYS keep the answer key separate: the worksheet text must
  NOT contain the answers; the key is a separate field / separate output area,
  labelled "Answer key — for the teacher or parent".
- Logic throws `new Error("plain-language message")` on invalid input (empty
  text, unknown word where the spec says so, out-of-range number) — never
  returns NaN/Infinity silently.
- Catalogue entries: `{id, name, desc, cat:"language", kw}` — desc one sentence
  (use the desc given in your cluster section verbatim), kw = space-separated
  search words. Written to the cluster's frag JSON file, in the order listed.
- Display names drop plan suffixes that only mark the method (e.g.
  "Synonym Finder (Word Lists)" displays as "Synonym Finder"); ids keep them.

## Deliverables per cluster builder

1. `js/tools-b10-<cluster>.js` — all tools of the cluster.
2. `plan-1000/frag-lang-<cluster>.json` — catalogue entries (array, spec order).
3. `plan-1000/b10-tests-<cluster>.txt` — smoke-test block in the exact style of
   tests/smoke.mjs logic blocks:
   `{ const { logic, close } = await logicOf("<id>"); check("...", <expr>); close(); }`
   At least 2 known-answer assertions per deterministic tool, using the exact
   expected values given in your cluster section.
4. Self-verify BEFORE reporting: run your logic in node with a stub
   (`global.window=global; window.TK={tools:{},register:(id,r,l)=>{window.TK.tools[id]={render:r,logic:l}}};`
   plus minimal TK.el/esc stubs if your render path needs them — logic only is fine),
   load your file, and run every expected value in your cluster section.
   Report any value you could not reproduce.
5. Do NOT edit tools.json, build.mjs, tests/smoke.mjs, README or PROGRESS.md.

---

# Cluster A — Writing & grammar helpers (10 tools)
File: `js/tools-b10-writing.js` · Fragment: `plan-1000/frag-lang-writing.json` · Tests: `plan-1000/b10-tests-writing.txt`

Shared sentence splitting for this cluster: sentences = matches of
`/[^.!?]+[.!?]+/g` plus a trailing fragment without end punctuation if it has
non-space content; trim each. Words = `match(/[\p{L}\p{N}']+/gu)`. Paragraphs =
split on `/\n\s*\n/`, trim, drop empties (a single block with single newlines
only = 1 paragraph).

1. **paragraph-length-analyser** — "Paragraph Length Analyser"
   desc: "See the word, sentence and character count of every paragraph in your text, with the average and the longest and shortest paragraphs picked out."
   Logic: `analyse(text)` → {paragraphs: [{words, sentences, chars}], count, totalWords, avgWords, longest, shortest}
   where longest/shortest are 1-based paragraph numbers (first max / first min by words);
   avgWords rounded to 1 decimal. Throw on empty text.
   Test: analyse("One two three. Four five.\n\nSix seven eight nine.") →
   count 2, paragraphs[0] = {words 5, sentences 2}, paragraphs[1].words 4,
   totalWords 9, avgWords 4.5, longest 1, shortest 2.

2. **passive-voice-detector** — "Passive Voice Detector"
   desc: "Flag sentences that look passive — a form of 'be' plus a past participle — so you can choose which ones to rewrite in active voice."
   Logic: `detect(text)` → {sentences: [{text, passive, match}], total, passiveCount, percent}
   Rule (state it on the page as a heuristic covering common patterns, not full
   grammar parsing): a be-form (am, is, are, was, were, be, been, being) followed
   by an optional adverb (word ending in "ly") and then a past participle —
   a word ending in "ed" or one of these irregular participles: given, taken,
   made, built, written, seen, done, known, shown, broken, chosen, driven,
   eaten, forgotten, hidden, spoken, stolen, taught, caught, bought, brought,
   sold, told, sent, spent, left, kept, held, met, paid, said, won, lost,
   drawn, grown, thrown, worn, torn, born, begun, sung, rung, set, put, cut,
   hit, read, led, fed, found, heard, stood, understood.
   match = the matched phrase (e.g. "was written"), else null. percent = passive
   share of sentences, rounded to a whole number.
   Tests: detect("The report was written by the team.").sentences[0].passive === true
   and .match === "was written"; detect("The team wrote the report.").sentences[0].passive === false;
   detect("Mistakes were made.").sentences[0].passive === true;
   detect("The report was written. The team celebrated.").percent === 50.

3. **sentence-length-checker** — "Sentence Length Checker"
   desc: "List every sentence with its word count and flag the ones over your limit, so long, hard-to-read sentences are easy to spot and split."
   Logic: `check(text, limit)` → {sentences: [{text, words, over}], total, overCount, avgWords, longest}
   limit defaults to 20 when null/omitted; avgWords 1 decimal; longest = word count
   of the longest sentence. Throw on empty text or limit < 1.
   Test: check("Short one. This sentence is deliberately made much longer than the limit.", 9) →
   sentences[0].words 2, over false; sentences[1].words 10, over true;
   overCount 1, avgWords 6, longest 10.

4. **transition-words-highlighter** — "Transition Words Highlighter"
   desc: "Highlight the transition words and phrases in your writing — however, therefore, for example — and count how many of each type you use."
   Logic: `find(text)` → {found: [{phrase, type}], counts: {addition, contrast, cause, example, sequence, conclusion}, total, highlighted}
   highlighted = the original text with every matched phrase wrapped in ⟦ ⟧
   (original case preserved). Match longest phrases first, word boundaries,
   case-insensitive; a matched span is not re-matched. Lists:
   - addition: also, furthermore, moreover, in addition, besides, additionally
   - contrast: however, although, on the other hand, instead, nevertheless, yet
   - cause: therefore, because, thus, consequently, as a result, hence
   - example: for example, for instance, such as, in particular
   - sequence: first, second, next, then, finally, meanwhile, after that
   - conclusion: in conclusion, overall, in summary, to sum up
   ("but" and "so" are deliberately NOT in the lists — too common as ordinary
   words; note that choice on the page.)
   Test: find("First, mix the flour. However, do not overmix. Therefore, bake it now.") →
   counts.sequence 1, counts.contrast 1, counts.cause 1, total 3, and
   highlighted includes "⟦However⟧" and "⟦First⟧".

5. **essay-structure-checker** — "Essay Structure Checker"
   desc: "Check an essay draft for the parts teachers look for — a thesis in the introduction, body paragraphs and a conclusion — and get a checklist of what is missing."
   Logic: `check(text)` → {paragraphs, words, hasThesis, bodyParagraphs, hasConclusion, checks: [{label, ok}], score}
   Rules (state them on the page): thesis = the FIRST paragraph contains one of:
   "this essay", "this paper", "i believe", "in my opinion", "will discuss",
   "will examine", "argues that". Conclusion = the LAST paragraph (when there
   are at least 2 paragraphs) contains one of: "in conclusion", "to sum up",
   "in summary", "overall". bodyParagraphs = max(0, paragraphs − 2).
   checks (exactly these labels): "At least 4 paragraphs" (paragraphs ≥ 4),
   "Introduction states a thesis" (hasThesis), "At least 2 body paragraphs"
   (bodyParagraphs ≥ 2), "Conclusion signal in the last paragraph" (hasConclusion),
   "At least 300 words" (words ≥ 300). score = number of checks ok.
   Test text: "School uniforms should be compulsory. This essay will discuss the
   reasons.\n\nFirstly, uniforms save money for families.\n\nSecondly, uniforms
   make students feel equal.\n\nIn conclusion, uniforms are a good idea for
   every school." → paragraphs 4, hasThesis true, bodyParagraphs 2,
   hasConclusion true.

6. **formal-letter-formatter** — "Formal Letter Formatter"
   desc: "Fill in the sender, receiver, date, subject and body and get a correctly laid-out formal letter in the block format used in Indian schools and offices."
   Logic: `format(f)` where f = {senderAddress, date, receiverAddress, subject, salutation, body, closing, name} → string:
   senderAddress lines, blank line, "Date: <date>", blank line, "To,", receiverAddress
   lines, blank line, "Subject: <subject>", blank line, salutation (default
   "Respected Sir/Madam,"), blank line, body, blank line, closing (default
   "Yours faithfully") + ",", name. Multi-line addresses keep their line breaks.
   Throw if subject or body is empty.
   Test: format({senderAddress:"12, MG Road, Bengaluru", date:"8 December 2026",
   receiverAddress:"The Principal\nABC School, Bengaluru", subject:"Application for Leave",
   body:"I request two days of leave.", name:"Asha Rao"}) → output starts with
   "12, MG Road, Bengaluru", includes "Date: 8 December 2026",
   "Subject: Application for Leave", "Respected Sir/Madam," and ends with
   "Yours faithfully,\nAsha Rao".

7. **informal-letter-formatter** — "Informal Letter Formatter"
   desc: "Write to a friend or family member with the friendly layout taught in school — your address and the date at the top, a warm greeting and a relaxed sign-off."
   Logic: `format(f)` where f = {senderAddress, date, greeting, body, closing, name} → string:
   senderAddress lines, "Date: <date>", blank line, greeting (default "Dear Friend,"),
   blank line, body, blank line, closing (default "Your loving friend") + ",", name.
   Throw if body is empty.
   Test: format({senderAddress:"5, Lake View, Kochi", date:"8 December 2026",
   greeting:"Dear Ravi,", body:"How are you? I miss our evening walks.", name:"Meera"})
   → includes "Dear Ravi,", "Your loving friend,\nMeera", and NOT "Subject:".

8. **notice-writing-template-maker** — "Notice Writing Template Maker"
   desc: "Create a school or office notice in the standard format — organisation name, the word NOTICE, date, a bold heading, the details and a signature — ready to copy or print."
   Logic: `format(f)` where f = {organisation, date, heading, body, name, designation} → string:
   organisation in UPPERCASE, "NOTICE", "Date: <date>", heading in UPPERCASE,
   body, then name and designation on separate lines (designation line omitted
   if empty). Sections separated by blank lines. Throw if heading or body empty.
   Test: format({organisation:"ABC Public School", date:"8 December 2026",
   heading:"Inter-School Quiz Competition", body:"A quiz competition will be held on 20 December.",
   name:"Asha Rao", designation:"Head Girl"}) → includes "ABC PUBLIC SCHOOL",
   "NOTICE", "INTER-SCHOOL QUIZ COMPETITION", "Head Girl".

9. **report-writing-template-maker** — "Report Writing Template Maker"
   desc: "Build a newspaper-style report with a headline, byline, place and date line, and the opening, details and conclusion in the right order."
   Logic: `format(f)` where f = {headline, reporter, place, date, opening, details, conclusion} → string:
   headline in UPPERCASE, "By <reporter>", then "<Place>, <date>: <opening>",
   blank line, details, blank line, conclusion. Throw if headline or opening empty.
   Test: format({headline:"City Library Gets a New Reading Hall", reporter:"Kiran Das",
   place:"Pune", date:"8 December 2026", opening:"The city library opened its new
   reading hall on Monday.", details:"The hall seats 200 readers.", conclusion:"Students welcomed the move."})
   → includes "CITY LIBRARY GETS A NEW READING HALL", "By Kiran Das",
   "Pune, 8 December 2026: The city library opened".

10. **paragraph-reorder-worksheet** — "Paragraph Reorder Worksheet"
    desc: "Turn a paragraph into a jumbled-sentence worksheet: the sentences are shuffled for the student, and the correct order is kept in a separate answer key."
    Logic: `make(text, seed)` → {sentences, jumbled, worksheet, answerKey}
    sentences = original sentence array (throw if fewer than 3 sentences).
    jumbled = a seeded shuffle (mulberry32(seed), default seed 42); if the shuffle
    equals the original order and there are ≥ 2 sentences, rotate by one so the
    worksheet is never pre-solved. worksheet = "Arrange these sentences in the
    correct order:\n" + jumbled sentences numbered "1. …". answerKey =
    "Correct order (worksheet numbers): " + for each original sentence in order,
    its 1-based position in jumbled, joined with ", ". The worksheet must NOT
    reveal the order.
    Tests: make(text, 7) twice gives identical jumbled; jumbled is a permutation
    of sentences; for the returned answerKey numbers a: jumbled[a[i] − 1] ===
    sentences[i] for all i; worksheet does not contain "Correct order".

---

# Cluster B — Vocabulary & word tools (10 tools)
File: `js/tools-b10-vocab.js` · Fragment: `plan-1000/frag-lang-vocab.json` · Tests: `plan-1000/b10-tests-vocab.txt`

All word data is curated in-file (original, common school-level English). Every
lookup is case-insensitive and trims input. Every data tool's page states the
list size honestly ("This built-in list covers N words…").

1. **synonym-finder-word-lists** — "Synonym Finder"
   desc: "Find synonyms for common English words from a built-in word list — no internet needed — with the closest matches for school and everyday writing."
   Logic is an OBJECT: {WORDS, lookup}. WORDS = object mapping ≥ 120 common words
   to arrays of 3–6 synonyms. lookup(word) → {word, found, synonyms}.
   Required entries (use exactly these in the data): happy → glad, joyful, cheerful,
   pleased, delighted; big → large, huge, enormous, vast, massive; fast → quick,
   rapid, speedy, swift; begin → start, commence, open, launch. Tests:
   lookup("happy").synonyms includes "glad" and "joyful"; lookup("HAPPY").found === true;
   lookup("zzzz").found === false; Object.keys(WORDS).length >= 120.

2. **antonym-finder-word-lists** — "Antonym Finder"
   desc: "Find opposites for common English words from a built-in word list, the pair shown together so the contrast is easy to learn."
   Logic is an OBJECT: {PAIRS, lookup}. PAIRS = object mapping ≥ 120 words to
   arrays of 1–3 antonyms (include both directions for the required pairs).
   Required: hot → cold; begin → end; ancient → modern; brave → cowardly.
   Tests: lookup("hot").antonyms includes "cold"; lookup("begin").antonyms
   includes "end"; lookup("cold").antonyms includes "hot"; unknown → found false.

3. **word-family-builder** — "Word Family Builder"
   desc: "Type a root word and see its family — the noun, verb, adjective and adverb forms — for the common words in the built-in list."
   Logic is an OBJECT: {FAMILIES, family}. FAMILIES = ≥ 60 entries
   {root, noun, verb, adjective, adverb} (use null where a form does not exist).
   family(word) → the entry plus found flag, matching on root OR any of its forms.
   Required entries: act → noun "action", verb "act", adjective "active", adverb
   "actively"; beauty → noun "beauty", verb "beautify", adjective "beautiful",
   adverb "beautifully"; decide → noun "decision", verb "decide", adjective
   "decisive", adverb "decisively". Tests: family("act").noun === "action";
   family("beautiful").root === "beauty"; family("zzzz").found === false.

4. **prefix-and-suffix-explorer** — "Prefix and Suffix Explorer"
   desc: "Explore common prefixes and suffixes — un-, re-, -ful, -ness — with their meanings and example words, and build new words from the parts."
   Logic is an OBJECT: {PREFIXES, SUFFIXES, lookup}. PREFIXES ≥ 20 entries
   {affix: "un", meaning, examples: […]}; SUFFIXES ≥ 16 (affix stored without the
   hyphen, e.g. "ful"). lookup(text) normalises hyphens/spaces/case and searches
   both lists → {found, kind: "prefix"|"suffix", affix, meaning, examples}.
   Required: un → meaning "not or opposite", examples include "unhappy";
   re → meaning "again", examples include "rewrite"; ful → meaning "full of",
   examples include "hopeful"; ness → meaning "state of being", examples include
   "kindness". Tests: lookup("un-").meaning includes "not"; lookup("-ful").kind
   === "suffix"; PREFIXES.length >= 20; SUFFIXES.length >= 16.

5. **homophone-checker-list** — "Homophone Checker List"
   desc: "Check a word against built-in homophone groups — their, there and they're — with a plain meaning and example for each, so you pick the right spelling."
   Logic is an OBJECT: {GROUPS, check}. GROUPS ≥ 30 groups; each group =
   [{word, meaning, example}, …]. check(word) → {found, group} (the whole group
   the word belongs to). Required groups: their/there/they're; to/too/two;
   flour/flower; right/write; sea/see; weak/week; hair/hare; brake/break.
   Tests: check("there").group words include "their" and "they're";
   check("flour").group includes "flower"; check("zzzz").found === false;
   GROUPS.length >= 30.

6. **confusing-words-reference** — "Confusing Words Reference"
   desc: "Look up commonly confused words — affect and effect, principal and principle — with the difference explained in one line and an example for each word."
   Logic is an OBJECT: {PAIRS, lookup}. PAIRS ≥ 30 entries
   {words: [w1, w2], difference, examples: [e1, e2]}. lookup(word) → {found, entries}
   (all pairs containing the word). Required pairs: affect/effect (difference
   must convey: affect is usually the verb "to influence", effect is usually the
   noun "result"); principal/principle; stationary/stationery; advice/advise;
   lose/loose; its/it's; accept/except; than/then.
   Tests: lookup("affect").entries[0].words includes "effect";
   lookup("stationery").found === true; PAIRS.length >= 30.

7. **spelling-practice-list-maker** — "Spelling Practice List Maker"
   desc: "Turn your word list into a look–cover–write practice sheet, with a letter-scramble round and a partner dictation list included."
   Logic: `make(text, seed)` → {words, sheet}. Parse words from commas/newlines,
   trim, drop empties, de-duplicate keeping first occurrence, keep original case
   of first occurrence. Throw if no words. sheet sections:
   "LOOK – COVER – WRITE" then for each word: "1. beautiful — look: beautiful |
   write: ____________" (12 underscores); then "LETTER SCRAMBLE" with each word's
   letters shuffled by mulberry32(seed + index) (default seed 42; if the scramble
   equals the word and length > 1, swap the first two letters); then "DICTATION
   LIST (for a partner to read aloud)" with the words numbered, no answers needed
   (the words themselves are the list). Logic also exposes `scramble(word, seed)`.
   Tests: make("beautiful, because\nbeautiful").words deep-equals
   ["beautiful", "because"]; sheet includes "LOOK" and "beautiful";
   scramble("because", 5) sorted letters equal "because" sorted letters.

8. **word-of-the-day-card-maker** — "Word of the Day Card Maker"
   desc: "Pick any date and get its word of the day card — the word, its meaning, part of speech and an example sentence. The same date always gives the same word."
   Logic is an OBJECT: {WORDS, forDate}. WORDS ≥ 60 entries
   {word, pos, meaning, example} (original meanings/examples, school-level words
   like "serene", "diligent", "vivid"…). forDate("YYYY-MM-DD") → the entry at
   index (days since 1970-01-01 UTC) mod WORDS.length, plus {date}. Throw on a
   malformed date. Tests: forDate("2026-12-08") called twice returns the same
   word; the result has non-empty meaning and example; WORDS.length >= 60;
   forDate("not-a-date") throws.

9. **vocabulary-quiz-maker** — "Vocabulary Quiz Maker"
   desc: "Make a multiple-choice vocabulary quiz from the built-in word list — guess the meaning or guess the word — with the answer key kept separate."
   Logic is an OBJECT: {WORDS, makeQuiz}. WORDS ≥ 60 entries {word, meaning}
   (may reuse your synonym data style but must be its own word→meaning list).
   makeQuiz(seed, count, mode) — mode "meaning" (question shows the word, options
   are meanings) or "word" (question shows the meaning, options are words);
   count defaults 10, clamp 1..WORDS.length. Uses mulberry32(seed): pick count
   distinct words; for each, 3 distinct distractor options from other entries;
   options shuffled; exactly one correct. Returns {questions: [{question,
   options, answerIndex}], quizText, answerKey}. quizText numbers the questions
   and lists options A–D; it must NOT contain the answers. answerKey =
   "1. B" style lines plus the correct text.
   Tests: makeQuiz(7, 5, "meaning") twice → identical JSON; every question has
   4 options with options[answerIndex] correct and all 4 distinct;
   quizText does not include "Answer key".

10. **root-words-explorer** — "Root Words Explorer"
    desc: "Explore Greek and Latin roots — bio, geo, port, dict — with their meanings and example words, and see how English words are built."
    Logic is an OBJECT: {ROOTS, lookup}. ROOTS ≥ 30 entries
    {root, origin: "Greek"|"Latin", meaning, examples: [{word, sense}]}.
    lookup(root) normalises (lowercase, strip trailing hyphen) → entry + found.
    Required: bio → Greek, meaning "life", examples include "biology";
    geo → Greek, "earth"; port → Latin, "carry", examples include "transport";
    dict → Latin, "say", examples include "dictionary"; spect → Latin, "look";
    aqua → Latin, "water". Tests: lookup("bio").meaning === "life" (or includes
    "life" — use exact short meanings as specified); lookup("PORT").found === true;
    ROOTS.length >= 30.

---

# Cluster C — Language learning (10 tools)
File: `js/tools-b10-learning.js` · Fragment: `plan-1000/frag-lang-learning.json` · Tests: `plan-1000/b10-tests-learning.txt`

Worksheet pattern for this cluster: every maker returns
{questions, worksheet, answerKey}; the worksheet NEVER contains the answers;
answerKey is a separate string starting with "ANSWER KEY". All selection uses
mulberry32(seed) (default seed 42); same seed → identical output.

1. **verb-conjugation-table-maker** — "Verb Conjugation Table Maker"
   desc: "See any common verb in its five school forms — base, past, past participle, -ing form and the he/she form — with irregular verbs from a built-in list."
   Logic: `conjugate(verb)` → {verb, base, past, pastParticiple, presentParticiple, thirdPerson, regular}
   Input lowercased/trimmed; throw on empty or non-letters.
   IRREGULAR table (≥ 40 verbs; use exactly these forms):
   go went gone; eat ate eaten; write wrote written; see saw seen; take took
   taken; come came come; run ran run; give gave given; speak spoke spoken;
   break broke broken; choose chose chosen; drive drove driven; sing sang sung;
   swim swam swum; begin began begun; drink drank drunk; teach taught taught;
   catch caught caught; buy bought bought; bring brought brought; think thought
   thought; sell sold sold; tell told told; say said said; pay paid paid;
   make made made; find found found; leave left left; keep kept kept;
   feel felt felt; meet met met; sit sat sat; stand stood stood; win won won;
   lose lost lost; grow grew grown; draw drew drawn; fly flew flown;
   know knew known; throw threw thrown; read read read; cut cut cut; put put
   put; hit hit hit; set set set; get got got (past participle "got" — school
   convention; note it on the page); be was been; do did done; have had had.
   REGULAR rules (state them on the page): past/participle: +ed; verb ending in
   silent e → +d (dance → danced); consonant + y → ied (carry → carried);
   vowel + y → +ed (play → played); short verb ending in single vowel + single
   consonant (not w/x/y) → double the consonant + ed (stop → stopped, plan →
   planned). thirdPerson: +s; +es after s, x, z, ch, sh (watch → watches);
   consonant + y → ies (carry → carries). presentParticiple: +ing; drop silent
   final e (make → making) but keep after "ee" (see is irregular anyway; agree →
   agreeing); double final consonant like past (stop → stopping); ie → ying
   (lie → lying, die → dying).
   Tests: conjugate("go") → past "went", pastParticiple "gone",
   presentParticiple "going", thirdPerson "goes", regular false;
   conjugate("play") → played/played/playing/plays, regular true;
   conjugate("stop") → stopped, stopping; conjugate("carry") → carried, carries;
   conjugate("dance") → danced, dancing; conjugate("watch").thirdPerson === "watches".

2. **tense-practice-worksheet** — "Tense Practice Worksheet"
   desc: "Practise changing verbs into the right tense: each question gives a sentence with a blank, the base verb and the tense to use; answers stay in the key."
   Logic is an OBJECT: {BANK, make}. BANK ≥ 24 items
   {prompt (with "___"), verb, tense, answer}. Tenses used: "Past simple",
   "Present simple", "Present continuous", "Past continuous", "Present perfect",
   "Future (will)". Required canonical items (include verbatim):
   {prompt: "She ___ to school yesterday.", verb: "go", tense: "Past simple", answer: "went"};
   {prompt: "They ___ cricket every Sunday.", verb: "play", tense: "Present simple", answer: "play"};
   {prompt: "Look! The baby ___ now.", verb: "cry", tense: "Present continuous", answer: "is crying"};
   {prompt: "We ___ our homework already.", verb: "finish", tense: "Present perfect", answer: "have finished"}.
   make(seed, count) → questions sampled from BANK; worksheet lines:
   "1. She ___ to school yesterday. (verb: go — use Past simple)".
   Tests: BANK.length >= 24; BANK contains the "went" item; make(7, 5) twice →
   identical worksheet; worksheet does not contain "ANSWER KEY" and does not
   contain "went" (unless another sampled prompt legitimately contains it —
   choose your bank so no prompt contains its own answer word).

3. **articles-practice-worksheet** — "Articles Practice Worksheet"
   desc: "Practise a, an and the: a rule helper for any word, plus a worksheet of fill-in sentences with the answers kept in the key."
   Logic is an OBJECT: {articleFor, BANK, make}.
   articleFor(word) → "a" or "an" by SOUND (state the rule on the page):
   "an" before vowel sounds; exceptions — silent h words take "an": hour,
   honest, honour, heir (and their -ly/-s forms by prefix match on these stems);
   words starting with a "yoo" sound take "a": university, unicorn, uniform,
   united, unique is "yoo-neek" → "a", one, once, european, eucalyptus (prefix
   list: "uni", "use", "usu", "one", "once", "eur"). Default: first letter in
   aeiou → "an", else "a". Tests: articleFor("apple") === "an";
   articleFor("cat") === "a"; articleFor("hour") === "an";
   articleFor("university") === "a"; articleFor("umbrella") === "an";
   articleFor("one") === "a"; articleFor("european") === "a".
   BANK ≥ 20 fill-in items {prompt (with "___"), answer: "a"|"an"|"the"|"no article", note}.
   Include: {prompt: "She is ___ honest girl.", answer: "an"};
   {prompt: "___ sun rises in the east.", answer: "the"};
   {prompt: "He plays ___ cricket.", answer: "no article"}.
   make(seed, count) as per the cluster pattern.

4. **prepositions-practice-worksheet** — "Prepositions Practice Worksheet"
   desc: "Practise in, on, at, by, for and more: each sentence offers three prepositions to choose from, and the answers stay in the key."
   Logic is an OBJECT: {BANK, make}. BANK ≥ 20 items {prompt (with "___"), answer}
   where every item has ONE clearly correct school answer. Required items:
   {prompt: "She was born ___ 2015.", answer: "in"};
   {prompt: "The train leaves ___ 6 o'clock.", answer: "at"};
   {prompt: "He travelled ___ bus.", answer: "by"};
   {prompt: "The cat is hiding ___ the bed.", answer: "under"};
   {prompt: "We have a holiday ___ Sunday.", answer: "on"};
   {prompt: "This gift is ___ you.", answer: "for"}.
   make(seed, count): each question gets 3 options = the answer + 2 distractors
   drawn (seeded) from the preposition pool [in, on, at, by, for, with, from,
   under, over, between, after, before]; options distinct; returns
   {questions: [{prompt, options, answerIndex}], worksheet, answerKey}.
   Tests: BANK.length >= 20; make(3, 5) twice identical; for every question,
   options[answerIndex] is in the pool and options are distinct; worksheet does
   not contain "ANSWER KEY".

5. **singular-plural-practice-maker** — "Singular Plural Practice Maker"
   desc: "Learn and practise plural rules — add -s, -es, change y to ies, f to ves, and the irregular plurals like children and sheep — with a worksheet maker."
   Logic is an OBJECT: {plural, NOUNS, make}. plural(noun) rules in order:
   (a) IRREGULAR map: child children, man men, woman women, tooth teeth, foot
   feet, mouse mice, goose geese, person people, ox oxen; SAME form: sheep,
   deer, fish, aircraft, series. (b) -fe/-f → -ves ONLY for this list: knife,
   wife, life, leaf, wolf, loaf, half, calf, shelf, thief, self (elf) — other
   f-words take -s (roof → roofs, chief → chiefs, cliff → cliffs). (c) consonant
   + y → ies; vowel + y → +s. (d) ends s, x, z, ch, sh → +es. (e) default +s.
   Tests: plural("child") === "children"; plural("knife") === "knives";
   plural("baby") === "babies"; plural("box") === "boxes";
   plural("roof") === "roofs"; plural("sheep") === "sheep";
   plural("day") === "days"; plural("tomato") — NOT spec'd (o-words vary); do
   not test it, and put potato/tomato/hero in an "-es" list: potato potatoes,
   tomato tomatoes, hero heroes, echo echoes; mango → mangoes or mangos (use
   "mangoes"); volcano → "volcanoes". Keep the o-list exactly: potato, tomato,
   hero, echo, torpedo → torpedoes; all other o-words +s (photo → photos,
   radio → radios).
   NOUNS ≥ 40 common nouns for the worksheet. make(seed, count) → worksheet asks
   "Write the plural of: 1. baby" and the key lists the plurals.

6. **gender-nouns-practice-maker** — "Gender Nouns Practice Maker"
   desc: "Practise masculine and feminine noun pairs — actor and actress, king and queen — with a worksheet maker and a note on modern neutral words."
   Logic is an OBJECT: {PAIRS, pair, make}. PAIRS ≥ 30 {masculine, feminine}:
   actor actress, king queen, father mother, brother sister, uncle aunt, hero
   heroine, prince princess, tiger tigress, lion lioness, host hostess, nephew
   niece, husband wife, son daughter, boy girl, man woman, grandfather
   grandmother, waiter waitress, emperor empress, duke duchess, god goddess,
   poet poetess, author authoress, heir heiress, master mistress, monk nun,
   bridegroom bride, widower widow, sir madam, lord lady, gentleman lady,
   cock hen, bull cow, horse mare, dog bitch — SKIP "dog/bitch" (school page;
   use drake/duck and ram/ewe instead), peacock peahen, stag doe.
   pair(word) → {found, masculine, feminine} matching either side.
   Page note (required): many modern writers prefer neutral words — actor,
   author, poet, server — for everyone; this tool teaches the traditional
   pairs that school exams still ask for.
   Tests: pair("actor").feminine === "actress"; pair("queen").masculine === "king";
   pair("zzzz").found === false; PAIRS.length >= 30. make(seed, count) as usual.

7. **direct-indirect-speech-worksheet** — "Direct Indirect Speech Worksheet"
   desc: "Practise reported speech with model answers that follow the school rules — backshift the tense, change pronouns and time words like today and tomorrow."
   Logic is an OBJECT: {BANK, make}. BANK ≥ 16 items {direct, indirect, rule}
   where indirect is the full correct reported sentence and rule is a one-line
   note ("am → was; today → that day"). Required items:
   {direct: "Ram said, \"I am busy today.\"", indirect: "Ram said that he was busy that day."};
   {direct: "Sita said, \"I will come tomorrow.\"", indirect: "Sita said that she would come the next day."};
   {direct: "The teacher said, \"The earth revolves around the sun.\"", indirect: "The teacher said that the earth revolves around the sun.", rule: "Universal truths do not backshift."};
   {direct: "He said, \"I have finished my work.\"", indirect: "He said that he had finished his work."}.
   make(seed, count): worksheet shows the direct speech and asks for the
   indirect form; key gives the model answers. State the main rules on the page
   (backshift table: is/am → was, are → were, will → would, can → could,
   today → that day, tomorrow → the next day, yesterday → the day before,
   here → there, this → that; universal truths and habits do not change).

8. **active-passive-voice-worksheet** — "Active Passive Voice Worksheet"
   desc: "Practise changing sentences between active and passive voice in different tenses, with model answers in the key."
   Logic is an OBJECT: {BANK, make}. BANK ≥ 16 items {active, passive, tense}.
   Required items:
   {active: "The teacher praised the students.", passive: "The students were praised by the teacher.", tense: "Past simple"};
   {active: "She writes a letter.", passive: "A letter is written by her.", tense: "Present simple"};
   {active: "They will finish the work tomorrow.", passive: "The work will be finished by them tomorrow.", tense: "Future simple"};
   {active: "Someone has stolen my bicycle.", passive: "My bicycle has been stolen.", tense: "Present perfect"}.
   make(seed, count): mix both directions (the question states which way to
   convert); key gives the converted sentence.

9. **translation-practice-worksheet** — "Translation Practice Worksheet"
   desc: "Practise translating simple sentences between English and Hindi — the kind used in Indian school exams — with the translations kept in the key."
   Logic is an OBJECT: {PAIRS, make}. PAIRS ≥ 20 {en, hi} — simple,
   textbook-standard sentences only. Required pairs (use exactly):
   "My name is Ravi." / "मेरा नाम रवि है।";
   "India is my country." / "भारत मेरा देश है।";
   "The sun rises in the east." / "सूरज पूर्व में उगता है।";
   "Water is life." / "जल ही जीवन है।";
   "I go to school every day." / "मैं रोज़ स्कूल जाता हूँ।";
   "She is my sister." / "वह मेरी बहन है।";
   "We should help the poor." / "हमें गरीबों की मदद करनी चाहिए।";
   "The Ganga is a holy river." / "गंगा एक पवित्र नदी है।";
   "Reading is a good habit." / "पढ़ना एक अच्छी आदत है।";
   "Honesty is the best policy." / "ईमानदारी सबसे अच्छी नीति है।"
   For the remaining 10+, use equally simple sentences (nature, school, family,
   seasons). If you are not fully sure of a Hindi rendering, choose a simpler
   sentence you ARE sure of — never guess. Note on the page: translations follow
   the common school (masculine-default) convention where a speaker's gender
   matters. make(seed, count, direction) — direction "en-hi" (translate to
   Hindi) or "hi-en"; worksheet shows only the source sentences.

10. **handwriting-practice-sheet-maker** — "Handwriting Practice Sheet Maker"
    desc: "Make a printable handwriting sheet: your sentence printed once to trace over, then ruled blank lines to copy it on, as many rows as you choose."
    Logic: `make(text, rows)` → {text, rows, sheet}. rows defaults 5, clamp
    1..20; throw on empty text. sheet format:
    "HANDWRITING PRACTICE\nTrace over this line:\n<text>\nNow copy it on the
    lines below:\n" then rows lines, each line = "___" repeated to a fixed
    ruled line: use a line of underscores whose count = max(20, text length),
    capped at 60. Logic also exposes `makeLetters(rows)` → sheet with alphabet
    rows: "A a   B b   C c …" grouped 6 letters per row for capitals+small,
    then ruled lines. Tests: make("Hello world", 3).sheet includes "Hello world"
    and exactly 3 ruled lines (count lines of underscores === 3);
    make("Hi", 0).rows === 1 (clamped); make("", 3) throws.

---

# Cluster D — Indian scripts & transliteration (8 tools)
File: `js/tools-b10-scripts.js` · Fragment: `plan-1000/frag-lang-scripts.json` · Tests: `plan-1000/b10-tests-scripts.txt`

Accuracy rules for this cluster: use ONLY the tables given here. The
transliteration scheme is a deliberately simple, documented scheme — the page
must say exactly what it covers and what it does not. Never invent letter
mappings that are not in these tables.

## The simple transliteration scheme (tools 1 and 2 share it)
Vowels (independent / matra): a → अ / (inherent, no matra); aa → आ / ा;
i → इ / ि; ee → ई / ी; ii → ई / ी; u → उ / ु; oo → ऊ / ू; uu → ऊ / ू;
e → ए / े; ai → ऐ / ै; o → ओ / ो; au → औ / ौ.
Consonants: k क, kh ख, g ग, gh घ, ng ङ, ch च, chh छ, j ज, jh झ, t त, th थ,
d द, dh ध, n न, p प, ph फ, f फ, b ब, bh भ, m म, y य, r र, l ल, v व, w व,
sh श, s स, h ह.
NOT covered (state on the page): retroflex letters ट ठ ड ढ ण, the letters ष क्ष
त्र ज्ञ ऋ, nasalisation (ं ँ) and halant-final spellings — for those, a full
ITRANS/IME keyboard is the right tool. Also state: a consonant at the end of a
word is written with its inherent "a", which is usually not pronounced
(kitaab is written किताब).

Forward algorithm (greedy longest match, input lowercased): tokenise into
consonants (chh, then 2-letter digraphs, then single letters) and vowels
(2-letter first). Build output left to right: a consonant followed by a
consonant or by end-of-word gets a virama (्) UNLESS it is the last letter of
the word; a consonant followed by a vowel takes that vowel's matra (a = none);
a vowel at the start of a word or right after another vowel takes its
independent form. Spaces and punctuation pass through; characters outside the
scheme pass through unchanged and are reported in `skipped`.
Check your implementation against: "namaste" → न म स् त े = "नमस्ते";
"kitaab" → "किताब"; "raam" → "राम"; "hindee" → "हिन्दी"; "mera" → "मेर"
(the scheme is mechanical — for मेरा the user types "meraa").

1. **english-to-hindi-transliteration-tool** — "English to Hindi Transliteration Tool"
   desc: "Type Hindi words in English letters — namaste, kitaab, raam — and get them in Devanagari script using a simple, clearly explained letter scheme."
   Logic: `transliterate(text)` → {output, skipped} (skipped = array of the
   distinct characters passed through unchanged, excluding spaces).
   Tests: transliterate("namaste").output === "नमस्ते";
   transliterate("kitaab").output === "किताब";
   transliterate("raam").output === "राम";
   transliterate("hindee").output === "हिन्दी".

2. **roman-hindi-converter** — "Roman Hindi Converter"
   desc: "Paste Hindi written in Devanagari and read it back in Roman letters, letter by letter, with the same simple scheme in reverse."
   Logic: `toRoman(text)` → {output, skipped}. Reverse of the scheme: consonant
   letters → their roman forms; a consonant with no matra and no virama gains
   the inherent "a"; matras → aa/i/ee/u/oo/e/ai/o/au (ि → i, ी → ee, ु → u,
   ू → oo, े → e, ै → ai, ो → o, ौ → au, ा → aa); virama → no vowel;
   independent vowels → their roman forms. Note on the page: the mechanical
   reverse adds a final "a" where Devanagari has an inherent a — everyday
   Roman Hindi usually drops it (kitaaba → kitaab).
   Tests: toRoman("नमस्ते").output === "namaste";
   toRoman("किताब").output === "kitaaba"; toRoman("राम").output === "raama".

3. **hindi-typing-practice-sheet** — "Hindi Typing Practice Sheet"
   desc: "Practise typing Hindi in Devanagari with graded lines — single words, then phrases, then full sentences — each shown with its Roman Hindi reading."
   Logic is an OBJECT: {LINES, make}. LINES ≥ 18 entries
   {devanagari, roman, level: "words"|"phrases"|"sentences"} — use ONLY simple,
   certainly-correct pairs. Required entries:
   {devanagari: "कमल", roman: "kamal", level: "words"};
   {devanagari: "नमक", roman: "namak", level: "words"};
   {devanagari: "राम", roman: "Raam", level: "words"};
   {devanagari: "मेरा घर", roman: "meraa ghar", level: "phrases"};
   {devanagari: "धन्यवाद", roman: "dhanyavaad", level: "words"};
   {devanagari: "भारत मेरा देश है।", roman: "Bhaarat meraa desh hai.", level: "sentences"}.
   make(level) → {lines (that level, in data order), sheet} where sheet lists
   each line as "कमल  (kamal)" plus a blank "Type it here: ______" line.
   Tests: make("words").lines includes the कमल entry; LINES.length >= 18;
   make("sentences").lines every level === "sentences".

4. **devanagari-character-chart-maker** — "Devanagari Character Chart Maker"
   desc: "Make a printable Devanagari varnamala chart — vowels with their matras, all 33 consonants and the Hindi digits — with Roman readings."
   Logic is an OBJECT: {VOWELS, CONSONANTS, DIGITS, chart}.
   VOWELS (13): [अ a, आ aa, इ i, ई ee, उ u, ऊ oo, ऋ ri, ए e, ऐ ai, ओ o, औ au,
   अं an, अः ah] each {char, roman, matra} where matra for अ is "(none — the
   inherent sound)", आ ा, इ ि, ई ी, उ ु, ऊ ू, ऋ ृ, ए े, ऐ ै, ओ ो, औ ौ,
   अं ं, अः ः.
   CONSONANTS (33, in varnamala order): क ka, ख kha, ग ga, घ gha, ङ nga,
   च cha, छ chha, ज ja, झ jha, ञ nya, ट ṭa — NO: keep roman plain without
   diacritics: ट ta (retroflex — mark note "retroflex" in a `note` field for
   ट ठ ड ढ ण), ठ tha, ड da, ढ dha, ण na, त ta, थ tha, द da, ध dha, न na,
   प pa, फ pha, ब ba, भ bha, म ma, य ya, र ra, ल la, व va, श sha, ष sha,
   स sa, ह ha. Each {char, roman, note?}. (The retroflex row shares roman
   spellings with the dental row in this plain scheme — the note field says
   "retroflex" so learners know they are different letters.)
   DIGITS (10): ० 0, १ 1, २ 2, ३ 3, ४ 4, ५ 5, ६ 6, ७ 7, ८ 8, ९ 9.
   chart() → printable text chart string containing all three sections.
   Tests: VOWELS.length === 13; CONSONANTS.length === 33;
   CONSONANTS[0] is क with roman "ka"; DIGITS[5].char === "५";
   chart() includes "क" and "५".

5. **number-words-in-hindi-maker** — "Number Words in Hindi Maker"
   desc: "See any number from 0 to 100 written in Hindi words in Devanagari — एक, दो, तीन — or print the whole counting chart for the classroom."
   Logic is an OBJECT: {WORDS, inHindi, chart}. WORDS = the array below, index =
   the number (0–100). inHindi(n) → {n, word}; throw for n outside 0–100 or
   non-integer. chart(from, to) → rows string.
   The table (standard school Hindi counting — use verbatim):
   0 शून्य, 1 एक, 2 दो, 3 तीन, 4 चार, 5 पाँच, 6 छह, 7 सात, 8 आठ, 9 नौ, 10 दस,
   11 ग्यारह, 12 बारह, 13 तेरह, 14 चौदह, 15 पंद्रह, 16 सोलह, 17 सत्रह, 18 अठारह,
   19 उन्नीस, 20 बीस, 21 इक्कीस, 22 बाईस, 23 तेईस, 24 चौबीस, 25 पच्चीस,
   26 छब्बीस, 27 सत्ताईस, 28 अट्ठाईस, 29 उनतीस, 30 तीस, 31 इकतीस, 32 बत्तीस,
   33 तैंतीस, 34 चौंतीस, 35 पैंतीस, 36 छत्तीस, 37 सैंतीस, 38 अड़तीस, 39 उनतालीस,
   40 चालीस, 41 इकतालीस, 42 बयालीस, 43 तैंतालीस, 44 चौवालीस, 45 पैंतालीस,
   46 छियालीस, 47 सैंतालीस, 48 अड़तालीस, 49 उनचास, 50 पचास, 51 इक्यावन,
   52 बावन, 53 तिरपन, 54 चौवन, 55 पचपन, 56 छप्पन, 57 सत्तावन, 58 अट्ठावन,
   59 उनसठ, 60 साठ, 61 इकसठ, 62 बासठ, 63 तिरसठ, 64 चौंसठ, 65 पैंसठ, 66 छियासठ,
   67 सड़सठ, 68 अड़सठ, 69 उनहत्तर, 70 सत्तर, 71 इकहत्तर, 72 बहत्तर, 73 तिहत्तर,
   74 चौहत्तर, 75 पचहत्तर, 76 छिहत्तर, 77 सतहत्तर, 78 अठहत्तर, 79 उनासी,
   80 अस्सी, 81 इक्यासी, 82 बयासी, 83 तिरासी, 84 चौरासी, 85 पचासी, 86 छियासी,
   87 सत्तासी, 88 अट्ठासी, 89 नवासी, 90 नब्बे, 91 इक्यानवे, 92 बानवे,
   93 तिरानवे, 94 चौरानवे, 95 पंचानवे, 96 छियानवे, 97 सत्तानवे, 98 अट्ठानवे,
   99 निन्यानवे, 100 सौ.
   Tests: inHindi(0).word === "शून्य"; inHindi(5).word === "पाँच";
   inHindi(21).word === "इक्कीस"; inHindi(100).word === "सौ";
   inHindi(101) throws; WORDS.length === 101.

6. **sanskrit-shloka-formatter** — "Sanskrit Shloka Formatter"
   desc: "Format a shloka the traditional way — single daṇḍa between the half-verses, double daṇḍa at the end, and an optional verse number in Devanagari digits."
   Logic is an OBJECT: {toDevanagariDigits, format}. toDevanagariDigits(n or
   string of digits) → digit string in ०१२३४५६७८९. format(lines, verseNumber)
   — lines = array of verse lines (or a single string with newlines); pairs of
   lines form a verse: line 1 followed by " ।", line 2 followed by " ॥" and,
   if verseNumber is given, " <digits> ॥" instead (i.e. "… ॥ १ ॥"). A single
   unpaired line gets " ॥". Return {text}. The tool formats only — no
   translation or meaning is offered (say so on the page).
   Tests: toDevanagariDigits(2026) === "२०२६";
   format(["कर्मण्येवाधिकारस्ते मा फलेषु कदाचन", "मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि"], 1).text
   includes "कदाचन ।" and ends with "॥ १ ॥".

7. **regional-language-alphabet-chart-maker** — "Regional Language Alphabet Chart Maker"
   desc: "Print the vowel (swar) chart of seven Indian scripts — Bengali, Gujarati, Punjabi, Tamil, Telugu, Kannada and Malayalam — next to the full Devanagari chart."
   HONEST SCOPE (state it on the page): for the regional scripts this chart
   covers the independent vowels — the part learners meet first; Devanagari is
   shown in full. Do not add consonant rows for regional scripts.
   Logic is an OBJECT: {CHARTS, chart}. CHARTS keys: bengali, gujarati,
   punjabi, tamil, telugu, kannada, malayalam — each {name, vowels: [chars in
   traditional order]}:
   bengali (11): অ আ ই ঈ উ ঊ ঋ এ ঐ ও ঔ
   gujarati (11): અ આ ઇ ઈ ઉ ઊ ઋ એ ઐ ઓ ઔ
   punjabi (10): ਅ ਆ ਇ ਈ ਉ ਊ ਏ ਐ ਓ ਔ
   tamil (12): அ ஆ இ ஈ உ ஊ எ ஏ ஐ ஒ ஓ ஔ
   telugu (13): అ ఆ ఇ ఈ ఉ ఊ ఋ ఎ ఏ ఐ ఒ ఓ ఔ
   kannada (13): ಅ ಆ ಇ ಈ ಉ ಊ ಋ ಎ ಏ ಐ ಒ ಓ ಔ
   malayalam (13): അ ആ ഇ ഈ ഉ ഊ ഋ എ ഏ ഐ ഒ ഓ ഔ
   chart(key) → {name, vowels, text} where text is a printable chart (vowels in
   a row plus the count). Throw on an unknown key.
   Tests: chart("tamil").vowels.length === 12 and vowels[0] === "அ";
   chart("bengali").vowels[0] === "অ"; chart("punjabi").vowels.length === 10;
   Object.keys(CHARTS).length === 7.

8. **bilingual-vocabulary-card-maker** — "Bilingual Vocabulary Card Maker"
   desc: "Make English–Hindi vocabulary cards from built-in sets — colours, animals, family, food — or your own word pairs, with the Hindi in Devanagari."
   Logic is an OBJECT: {SETS, makeCards}. SETS = {colours, animals, family,
   food}, each ≥ 10 {en, hi} pairs — use ONLY these verified pairs (you may add
   more only if equally certain):
   colours: red लाल, blue नीला, green हरा, yellow पीला, black काला,
   white सफ़ेद, orange नारंगी, pink गुलाबी, brown भूरा, purple बैंगनी.
   animals: dog कुत्ता, cat बिल्ली, cow गाय, horse घोड़ा, elephant हाथी,
   lion शेर, bird चिड़िया, fish मछली, goat बकरी, monkey बंदर.
   family: mother माँ, father पिता, brother भाई, sister बहन, grandfather दादा,
   grandmother दादी, uncle चाचा, aunt चाची, friend दोस्त, son बेटा,
   daughter बेटी. (Page note: दादा/दादी are the paternal grandparents, the
   words school lists usually teach first.)
   food: water पानी, milk दूध, rice चावल, bread रोटी, fruit फल,
   vegetable सब्ज़ी, tea चाय, sugar चीनी, salt नमक, egg अंडा.
   makeCards(text) parses lines of "english = hindi" (also accept ":" as the
   separator) → {cards: [{en, hi}], sheet} where sheet shows each card as
   "FRONT: dog\nBACK: कुत्ता" blocks. Throw if no valid pair lines.
   Tests: SETS.animals has dog → कुत्ता; SETS.colours.length >= 10;
   makeCards("Dog = कुत्ता\nCat = बिल्ली").cards.length === 2 and
   cards[0].hi === "कुत्ता".

---

# Cluster E — Speech, debate & elocution (10 tools)
File: `js/tools-b10-speech.js` · Fragment: `plan-1000/frag-lang-speech.json` · Tests: `plan-1000/b10-tests-speech.txt`

1. **debate-speech-timer** — "Debate Speech Timer"
   desc: "Time your debate speech like the real thing: enter your script and time limit to see the speaking time, the warning bell and the final bell."
   Logic: `speechPlan(wordCount, wpm, limitSeconds)` →
   {speakingSeconds, withinLimit, overBySeconds, bells: [{second, label}], steps}
   speakingSeconds = round(wordCount / wpm × 60); bells = a warning bell at
   limitSeconds − 60 ("One minute left") when limitSeconds > 60, and the final
   bell at limitSeconds ("Time up"). wpm defaults 130. Throw if wordCount ≤ 0,
   wpm ≤ 0 or limitSeconds ≤ 0. The render ALSO has a working stopwatch
   (start / pause / reset buttons using setInterval) — the render is not part
   of the logic contract. Note on the page: school debates commonly allow
   3–4 minutes; adjust the limit to your competition.
   Tests: speechPlan(260, 130, 180) → speakingSeconds 120, withinLimit true,
   bells[0].second === 120 (the warning bell), bells[1].second === 180;
   speechPlan(520, 130, 180).withinLimit === false and overBySeconds === 60.

2. **speech-word-counter-and-pacer** — "Speech Word Counter and Pacer"
   desc: "Paste your speech and get it back with time markers every few seconds at your speaking speed, so you can rehearse and stay on pace."
   Logic: `pace(text, wpm, markEverySeconds)` → {words, totalSeconds, marks, marked}
   wpm defaults 130; markEverySeconds defaults 30. Words split on whitespace.
   A mark is placed before word index floor(t × wpm / 60) for
   t = markEvery, 2×markEvery, … while that index < words. marks =
   [{second, wordIndex}]; marked = the text with "[M:SS]" inserted before the
   marked word (M:SS = minutes:seconds, seconds two digits). totalSeconds =
   round(words / wpm × 60). Throw on empty text.
   Tests: pace("one two three four five six", 120, 2) → words 6,
   totalSeconds 3, marks deep-equals [{second: 2, wordIndex: 4}], and marked
   includes "[0:02] five".

3. **anchoring-script-outline-maker** — "Anchoring Script Outline Maker"
   desc: "Build the outline of an anchoring script for a school or office event — welcome, introduction, each item with a transition line, vote of thanks and closing."
   Logic: `make(f)` where f = {event, host1, host2, segments: [names]} → string outline:
   "ANCHORING SCRIPT — <event>", "Anchors: <host1> & <host2>" (second host
   optional), then numbered sections: 1. Opening & Welcome (with a fill-in
   welcome line naming the event), 2. Introduction of the Event, then one
   section per segment ("Item: <name>" + a transition line "Now, please welcome
   … for <name>."), then "Vote of Thanks", then "Closing". Throw if event empty
   or segments empty.
   Tests: make({event: "Annual Day", host1: "Asha", host2: "Ravi",
   segments: ["Dance by Class 5", "Prize Distribution"]}) → includes
   "Annual Day", "Dance by Class 5", "Vote of Thanks", and "Closing"; segments
   appear in the given order (index of "Dance by Class 5" < index of
   "Prize Distribution" < index of "Vote of Thanks").

4. **elocution-passage-practice-maker** — "Elocution Passage Practice Maker"
   desc: "Practise elocution passages with the pauses marked — a short pause at commas, a longer one at full stops — and the delivery time at your speed."
   Logic is an OBJECT: {PASSAGES, practice}. PASSAGES ≥ 6 original short
   passages {id, title, text} (write original passages; do NOT copy published
   competition texts). Required passage (include verbatim):
   {id: "the-river", title: "The River", text: "The river runs to the sea. It
   does not hurry, and it does not stop."}
   practice(id, wpm) → {words, seconds, markedText}; wpm defaults 130;
   markedText = the text with " /" inserted after each comma and " //" after
   each sentence-ending full stop, question mark or exclamation mark (keep the
   punctuation). seconds = round(words / wpm × 60).
   Tests: practice("the-river", 130).words === 15; markedText includes
   "sea. //" and "hurry, /"; practice("nope") throws.

5. **tongue-twister-practice-cards** — "Tongue Twister Practice Cards"
   desc: "Draw tongue twister practice cards — say each one slowly, then faster, three times — including the classic English sets and Indian favourites."
   Logic is an OBJECT: {TWISTERS, draw}. TWISTERS ≥ 20 entries
   {text, sound, level: "easy"|"medium"|"hard"} — traditional/public-domain
   twisters only. Required entries: "She sells seashells by the seashore"
   (sound "sh and s"); "Peter Piper picked a peck of pickled peppers" ("p");
   "Red lorry, yellow lorry" ("r and l"); "Kaccha papad, pakka papad" ("k and
   p", with a note field "Hindi favourite — कच्चा पापड़, पक्का पापड़").
   draw(seed, count) → {cards, sheet} seeded pick of distinct twisters.
   Tests: TWISTERS.length >= 20; draw(7, 5) twice → identical;
   draw(7, 5).cards.length === 5 with distinct texts.

6. **pronunciation-syllable-splitter** — "Pronunciation Syllable Splitter"
   desc: "Split English words into syllables with a simple sound-based method — ba-na-na, com-pu-ter — and see the syllable count for reading practice."
   Logic: `split(word)` → {syllables, count, text} where text = syllables
   joined with "-". Algorithm (state it on the page as a teaching
   approximation, not a dictionary): lowercase the word, letters only. Find
   vowel groups (a e i o u, and y when it is not at the start and follows a
   consonant). A final silent "e" (after a consonant, word longer than 2
   letters) does not form its own syllable, EXCEPT consonant + "le" at the end
   which IS a syllable ("table" → ta-ble). Split points: between two vowel
   groups, if there is exactly one consonant between them it goes with the
   NEXT syllable (ba-na-na); if there are two or more consonants, split after
   the first (hel-lo, com-pu-ter); keep the digraphs ch, sh, th, ph, ck, ng
   together as one consonant unit when splitting.
   Tests: split("banana") → ["ba","na","na"]; split("hello") → ["hel","lo"];
   split("computer") → ["com","pu","ter"]; split("table") → ["ta","ble"];
   split("cat").count === 1. (If your implementation of the stated algorithm
   cannot reproduce one of these, report it — do not special-case the test
   words silently; a documented rule that produces them is fine.)

7. **story-writing-prompt-maker** — "Story Writing Prompt Maker"
   desc: "Get a story prompt built from a character, a place, a special object and a problem — a new combination every draw, ready for class or homework."
   Logic is an OBJECT: {BANKS, make}. BANKS = {characters, settings, objects,
   problems, twists}, each ≥ 12 entries, an India-friendly mix (a young
   lighthouse keeper, a monsoon evening, a railway platform, a brass key…).
   make(seed) → {character, setting, object, problem, twist, prompt} where
   prompt = "Write a story about <character> at/in <setting>, who finds
   <object>. But there is a problem: <problem>. Twist: <twist>." — build the
   sentence naturally from the parts (articles may be baked into bank entries).
   Tests: make(11) twice → identical; prompt includes the returned character
   and object strings; every bank has ≥ 12 entries.

8. **poem-rhyme-scheme-checker** — "Poem Rhyme Scheme Checker"
   desc: "Paste a poem and get its rhyme scheme — ABAB, AABB and so on — worked out from the sound at the end of each line."
   Logic: `scheme(text)` → {lines: [{line, lastWord, key, letter}], scheme}
   key = the last word of the line reduced to its rhyming part: letters only,
   lowercase; find the LAST vowel group (a e i o u, plus y if no other vowel);
   key = from the start of that vowel group to the end of the word; a final
   silent e after a consonant is dropped before computing the key (so "late"
   keys as "at"... careful: "late" → drop e → "lat", last vowel group "a" at
   index 1 → key "at" ✓). Letters assigned A, B, C… in order of first
   appearance of each key. Ignore empty lines. Throw if fewer than 2 lines.
   State on the page: this matches line endings by spelling pattern — a
   teaching aid, not a perfect ear (e.g. "love" and "move" look alike but
   sound different).
   Tests: the four lines "The cat sat on the mat / The dog ran in the sun /
   The bird flew over the mat / The boy had lots of fun" → scheme "ABAB";
   lines ending day / play / night / light → "AABB"
   ("A brand new day", "We work and play", "The stars at night", "Shine warm
   and light").

9. **story-character-name-maker** — "Story Character Name Maker"
   desc: "Draw character names for your stories — Indian names and story-world names, boys, girls or mixed — a fresh cast every draw."
   Logic is an OBJECT: {BANKS, make}. BANKS: indianFirstMale ≥ 25, indianFirstFemale
   ≥ 25, indianSurnames ≥ 20, storyFirst ≥ 20 (international story names),
   storyLast ≥ 15. make(seed, count, set, gender) — set "indian"|"story",
   gender "male"|"female"|"mixed" — returns {names: ["First Surname", …]}
   distinct full names, seeded. Tests: make(5, 4, "indian", "female") twice →
   identical; 4 distinct names; each name's first word is in the female bank
   and last word in the surname bank.

10. **dialogue-writing-worksheet** — "Dialogue Writing Worksheet"
    desc: "Turn a script into a dialogue worksheet: the correctly punctuated version is the answer key, and the exercise version has the speech punctuation removed for the student to restore."
    Logic: `make(script)` where script = lines of "Name: spoken text" →
    {speakers, lines: [{speaker, text}], formatted, exercise, answerKey}.
    formatted = lines as "<Name>: “<text>”" (curly quotes) joined by newlines,
    prefixed with the heading "DIALOGUE". exercise = the same lines WITHOUT
    the quotation marks, with the spoken text's first letter lowercased
    (unless it is "I" or a proper name in the KEEP-CAPS set — keep it simple:
    lowercase unless the word is "I") and with trailing . ! ? removed.
    answerKey = formatted. Throw if a line has no colon or the script is empty.
    Tests: make("Asha: Hello! How are you?\nRavi: I am fine.") →
    formatted includes "“Hello! How are you?”"; exercise includes "hello" and
    "how are you" and does NOT include "?" or "“"; speakers deep-equals
    ["Asha", "Ravi"].
