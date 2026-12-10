# ToolKaro Quality Audit — Judge H: Study (61) + Exam (40) + Language (49) = 150 tools

Method: every tool's pure logic (`TK.tools[id].logic`) was loaded in jsdom and exercised with real inputs. Generated practice sets were **recomputed independently** (aptitude: 1,000 calendar dates vs real weekdays, 600 vocabulary MCQs, hundreds of percentage/P&L/interest/series items across seeds; language banks read item-by-item; Hindi number table checked 0–100 against the standard table; citations checked against APA 7 / MLA 9 / Chicago 17 rules). Scores: 10 flagship, 7 solid, 5 mediocre, 3 embarrassing, 1 broken.

Headline: this slice is **not** uniform slop. The exam calculators and the seeded aptitude makers are genuinely well built — honest labelling, worked keys, zero wrong answers in the recomputation sweeps. The rot is concentrated: (1) rule-based English/Hindi generators that produce **wrong spellings and wrong answer keys** (verb conjugation, blood relations, transliteration pair, plural/article helpers), and (2) a long tail of study 'makers' that output blank lines and template mush.

## All study tools (61)

| id | score | verdict | reason |
|---|---|---|---|
| study-session-planner | 7 | keep | Pomodoro split sums exactly to total in all probes; remainder block unlabelled as partial |
| revision-timetable-generator | 6 | fix | Rotates subjects evenly and dates are correct, but ignores subject difficulty/weight entirely — pure round-robin |
| exam-countdown-calculator | 7 | keep | 59 days / 8w3d for 1 Jan→1 Mar verified; study-days logic excludes chosen rest day |
| syllabus-progress-tracker | 7 | keep | [x]/x markers parsed correctly (2/3=66.7% verified); finish-date from pace is honest arithmetic |
| spaced-repetition-scheduler | 7 | keep | Again/Good/Easy ladders (1,2,4,7,14,30 etc.) are sane SM-2-flavoured gaps, dates verified |
| study-hours-tracker | 8 | keep | Log parsing, per-subject/per-day totals and best day all verified correct, bad lines reported not swallowed |
| daily-revision-checklist-maker | 5 | fix | Works, but 'Session 1/Session 2' per topic is filler — no rotation, spacing or content, just topic name repeated |
| subject-priority-ranker | 6 | fix | Scoring formula is opaque in output; rank cannot be audited by the student from what is printed |
| flashcard-maker | 7 | keep | front :: back parsing verified; flip/shuffle/still-learning loop is real, though no SRS scheduling |
| flashcard-csv-importer | 8 | keep | Quoted CSV with embedded commas parsed correctly (verified), header detection, skipped rows counted |
| anki-deck-exporter | 7 | keep | Emits valid Anki TSV with #deck/#separator headers; no .apkg, but honestly described as import file |
| mnemonic-sentence-generator | 4 | fix | Word bank produces grammatical mush: 'My Very Every My Jolly Silly Under Never' for the planets — initials right, sentence unusable |
| acronym-memory-maker | 5 | fix | Just concatenates first letters (ROYGBIV in, ROYGBIV out); 'ways to pronounce it' promised in desc is thin to absent |
| first-letter-memory-cue-maker | 6 | keep | Does exactly what it promises (T q b f); a one-trick tool but honest and correct |
| memory-palace-planner | 5 | fix | Pairs stations to items 1:1 and stops; the 'vivid picture to build' in the desc is not actually generated per stop |
| flashcard-print-sheet-maker | 8 | keep | Backs correctly mirrored per row for duplex printing — verified [2,1,4,3,5] for 2-col layout |
| cornell-notes-template-maker | 6 | keep | Correct Cornell layout in text form; printable but visually plain vs any real template |
| notes-outline-generator | 6 | keep | Heading heuristic works on its own example format; silently passes through text it cannot structure |
| chapter-summary-worksheet | 5 | fix | Blank-lines worksheet: 5 ruled lines + word rows; zero chapter-specific content — a form, not a worksheet maker |
| key-terms-glossary-maker | 7 | keep | Sorts A–Z, counts skipped malformed lines, terms-only list works as promised |
| question-bank-maker | 4 | fix | Outputs numbered BLANK LINES with marks hints — no questions at all; name promises a question bank, delivers stationery |
| fill-in-the-blanks-quiz-maker | 8 | keep | Nth-word and word-list blanking verified; key exactly matches blanked words in order |
| true-or-false-quiz-maker | 5 | fix | Key is correct for T/F-prefixed lines, but unmarked lines are silently keyed TRUE — a teacher's mixed list gets a wrong-feeling key |
| one-page-revision-sheet-maker | 6 | fix | Days-to-exam math correct (31 verified); sheet is mostly blank lines + generic last-day checklist filler |
| concept-map-outline-maker | 6 | keep | Branch: point parsing builds a correct tree; 'simple diagram' is an indented list, not a diagram |
| notes-highlighter-planner | 5 | fix | Counts are regex theatre: 'definitions' = any 'X:' string, 'examples' = phrase spotting; preview promises more insight than exists |
| apa-citation-generator | 7 | fix | APA 7 journal/book output almost right (sentence case, DOI) but journal title and volume are NOT italicised while book titles are |
| mla-citation-generator | 8 | keep | MLA 9 journal and book output verified against style rules (et al., vol./no., pp., container order) |
| chicago-citation-generator | 6 | fix | Author-date journal output fine, but book output omits place of publication — Chicago bibliography requires 'London: Penguin' |
| harvard-citation-generator | 7 | keep | Harvard journal/book forms verified plausible and consistent; no DOI/URL line for journal articles |
| vancouver-citation-generator | 6 | fix | Structure right, but journal abbreviation is invented by vowel-dropping: 'J Machine Learn' for Journal of Machine Learning is not the NLM abbreviation |
| ieee-citation-generator | 6 | fix | Journal form correct; book form omits place of publication that IEEE style requires before the publisher |
| bibtex-entry-generator | 7 | keep | Valid @article/@book with 45--67 pages and DOI; cite key gets an unexplained trailing 'a' (smith2020a) |
| reference-list-alphabetiser | 7 | keep | Sorts and flags exact duplicates correctly; near-duplicates (same work, different punctuation) pass unflagged |
| doi-citation-builder | 6 | keep | Honestly states nothing is fetched; DOI extraction works, but it is the citation generators again with extra typing |
| website-citation-generator | 6 | fix | APA website output drops the site name entirely in logic output — a required APA 7 element |
| reading-speed-tester | 6 | keep | WPM math correct (200 words/60s = 200, 'typical'); labels are coarse but not wrong |
| reading-time-estimator | 7 | keep | Words/seconds math verified; speed is user-set, no hidden assumptions |
| text-difficulty-scorer | 5 | fix | Reports Flesch-Kincaid grade −0.5 and Reading Ease 111.1 unclamped, then labels it 'about age 11' — internally inconsistent |
| vocabulary-list-builder | 7 | keep | Counts and A–Z sort verified; stopword hiding works; no definitions, so it is a word-frequency list, honestly named |
| unknown-words-highlighter | 7 | keep | Unknown % math verified on probe text; case/punctuation handling sane |
| paragraph-summariser-worksheet | 6 | keep | Honestly labelled 'not a fake summary'; topic sentence = first sentence heuristic is stated, key words by frequency verified |
| sq3r-reading-worksheet | 6 | keep | Real SQ3R structure; auto-questions are just 'What is <heading>?' — shallow but disclosed by the format |
| book-reading-progress-tracker | 7 | keep | Percent/pages-left/pages-per-day verified once fields are right; projection uses current pace honestly |
| essay-word-count-planner | 7 | keep | Percentage split sums to total (100/800/100 for 1000) and paragraph estimates are sane |
| assignment-deadline-planner | 7 | keep | Backwards staging from deadline works; stage shares are fixed fractions, not user-weighted |
| presentation-slide-timer | 7 | keep | slidePlan(30 slides, 10 min) = 20s windows verified; live present-mode timer is a real extra |
| speech-duration-calculator | 7 | keep | 260 words at 130 wpm = 120s verified; only 3 speed presets |
| group-project-task-splitter | 7 | keep | Effort-weighted greedy split balances loads; format is 'Task :: effort' and errors are clear |
| assignment-cover-page-maker | 5 | fix | A bordered blank form with your title typed in — fine as a form, embarrassing as a 'maker' next to any template site |
| table-of-contents-maker | 6 | keep | Dot leaders and :: page parsing work in its documented # / ## format; input in any other format passes through unformatted |
| bibliography-page-formatter | 6 | keep | Sorts A–Z and renders hanging indent in HTML; the .txt download loses the hanging indent it advertises |
| group-study-session-planner | 6 | keep | Rotation of explainers across topics works; break placement is fixed-interval, not adaptive |
| peer-quiz-exchange-maker | 7 | keep | Quiz sheet and kept-back answer key genuinely separated, content passes through faithfully |
| class-debate-teams-maker | 7 | keep | Alternating deal gives balanced For/Against teams with roles in order (verified 4-name split) |
| seminar-attendance-tracker | 6 | keep | Per-person % from P/A register works in UI format; logic is brittle to any other register format |
| doubt-list-organiser | 5 | fix | Grouping only triggers on its exact 'Topic ::' syntax; ordinary 'Topic: question' lines all land in 'Untagged' |
| study-buddy-schedule-maker | 6 | keep | Overlap logic works but input format is rigid ('Mon 17:00-19:00' only) and errors reject whole lists |
| class-notes-sharing-index-maker | 6 | keep | Groups by subject and flags missing fields in UI format; no search or dedupe beyond exact rows |
| teacher-feedback-form-maker | 5 | fix | Five fixed criteria and two blank lines — a printable form, nothing generated; criteria cannot be edited |
| text-to-handwriting-maker | 5 | fix | Honestly discloses device-font lottery, but output is typed text in a cursive system font over ruled lines — the most 'AI slop'-looking tool in study |

## All exam tools (40)

| id | score | verdict | reason |
|---|---|---|---|
| marks-percentage-and-grade-calculator | 8 | keep | Per-subject and overall % verified (125/150 = 83.33%, grade A); editable bands printed with result |
| cgpa-to-percentage-converter | 8 | keep | 8.5 × 9.5 = 80.75 verified both directions; multiplier editable and explicitly labelled a CBSE convention, not a rule |
| sgpa-calculator | 8 | keep | Σ(c×gp)/Σc verified (60/7 = 8.57); refuses to assume a letter-grade table — the honest design |
| target-marks-planner | 8 | keep | All three verdicts (achievable / secured / impossible with best-possible %) implemented and formula shown |
| exam-hall-time-planner | 7 | keep | Marks-proportional split after checking reserve, per-question pace shown; rounding drift disclosed in the UI |
| answer-sheet-word-budget-maker | 7 | keep | Words split by marks share with words-per-mark; advice text is practical, not filler |
| negative-marking-impact-calculator | 8 | keep | (50×4)−(10×1) class math verified in source; blank-vs-guessed comparison and accuracy % are the right honest extras |
| rank-predictor-worksheet | 7 | keep | Interpolation verified; page states repeatedly it is an estimate from YOUR data, never a cut-off prediction |
| cut-off-comparison-worksheet | 7 | keep | Margin table with Clear at exactly 0, correctly justified; simple but exactly as described |
| result-analysis-sheet-maker | 8 | keep | Mean/median/topper/pass %/distribution all verified on a 3-student probe (mean 46.67, pass 66.67%) |
| percentage-aptitude-practice-maker | 8 | keep | 600+ generated questions recomputed across seeds — zero wrong answers; worked key with substitution |
| profit-and-loss-practice-maker | 8 | keep | All four question types recomputed correct; answers engineered to come out clean like real SSC items |
| time-and-work-practice-maker | 7 | keep | LCM method solutions recomputed correct; men-days items can yield 9.67 days — exam sets avoid fractional-day answers |
| time-speed-distance-practice-maker | 8 | keep | Includes the equal-distance average-speed trap with the correct harmonic formula and an explicit 'not the plain mean' note |
| simple-compound-interest-practice-maker | 8 | keep | SI/CI/CI−SI shortcut all recomputed correct (e.g. ₹4,500 @12% × 4y CI = ₹2,580.84) |
| number-series-practice-maker | 7 | keep | Every series generated from its stated rule and answer recomputed; squares-with-negative-offset items (−6, −3, 2…) are harder than 'medium' implies |
| blood-relations-practice-maker | 3 | rebuild | WRONG ANSWER KEY: paternal/maternal side is taken from the wrong generation — ~52% of great-grandparent answers mislabelled (evidence in deep dive) |
| direction-sense-practice-maker | 7 | keep | Position/facing answers verified by coordinate tracking; position items always start North and repeat legs (2 km N, then 3 km N) — thin variety |
| coding-decoding-practice-maker | 8 | keep | Shift/Atbash/sum/reverse all verified letter-by-letter; key states the rule before applying it |
| calendar-aptitude-practice-maker | 8 | keep | 1,000 generated dates checked against real weekdays — zero wrong; Zeller working shown step by step |
| fresher-resume-structure-maker | 6 | keep | Section order and line targets are sensible and role-aware; content is advice text, no document produced (honestly stated) |
| internship-application-tracker | 7 | keep | Pipeline counts verified (active = Applied+Shortlisted+Interview); CSV round-trips |
| skills-gap-worksheet | 8 | keep | Gap-proportional hour split sums EXACTLY to weekly hours (5+5 of 10 verified) with remainder correction |
| linkedin-headline-maker-fresher | 5 | fix | Template slot-fill: 'Aspiring Data Analyst | internship' is a headline no recruiter would keep; 220-char check is the only real engineering |
| cover-email-for-internships-maker | 6 | keep | Subject/body structure correct and tight; body is one fixed template with slots — serviceable, generic |
| interview-answer-timer | 6 | keep | Cumulative windows verified (0:00–2:00, 2:00–3:00); it is a timing table, not a timer — name oversells |
| group-discussion-points-organiser | 7 | keep | For/Against/Neutral grouping, counts and empty-side flag verified |
| aptitude-test-score-tracker | 7 | keep | Cross-max % normalisation verified (50/50 = 100% beats 60/100); trend is first-vs-latest only, labelled as such |
| offer-comparison-worksheet | 7 | keep | In-hand math verified (₹80,000/mo fixed → ₹75,960 after PF+PT); assumptions printed; income tax excluded and disclosed |
| first-salary-budget-planner | 6 | keep | Heads sum exactly to take-home; emergency-fund maths correct (₹1,00,000 ÷ ₹10,000 savings = 10 months); percentages are fixed defaults |
| upsc-study-hours-planner | 7 | keep | Weight split with last-row remainder — sums exactly to weekly total (20+10 = 30 verified) |
| ssc-banking-exam-marks-planner | 7 | keep | Attempts-needed math verified per section (share ÷ expected-per-attempt, rounded up); warns when attempts exceed section size |
| jee-neet-rank-goal-planner | 7 | keep | Interpolation verified on its own sample (rank 750 → 254 marks); extrapolation flagged; estimate labelling is exemplary |
| gate-score-goal-worksheet | 7 | keep | Marks↔score interpolation verified (650 → 61.77); normalisation explainer is accurate plain English |
| cat-percentile-goal-planner | 7 | keep | Interpolation verified (95th %ile → 92); no hard-coded CAT table, estimate labelling clear |
| state-psc-exam-calendar-maker | 7 | keep | Day/week counts from start date verified (1 Jan→1 Jun = 151 days); month grouping correct |
| scholarship-exam-finder-worksheet | 6 | keep | Honestly a worksheet, not a search engine — matching is age/qual/deadline only, and it says so |
| olympiad-practice-score-tracker | 7 | keep | Per-subject averages and first/second-half trend verified (80 → 75, −5) |
| defence-exam-eligibility-checker | 7 | keep | Exact age-on-date verified; example presets loudly labelled 'verify against the official notification'; age judged in completed years (disclosed) |
| teaching-exam-eligibility-checker | 7 | keep | Same verified engine as defence checker; near-duplicate tool differing only in preset rows and labels |

## All language tools (49)

| id | score | verdict | reason |
|---|---|---|---|
| paragraph-length-analyser | 7 | keep | Per-paragraph word/sentence/char counts verified; longest/shortest picked correctly |
| passive-voice-detector | 6 | fix | Catches 'was kicked/was written' but the be+participle heuristic also flags stative 'was happy'-type lines in longer texts and misses 'is being built' forms |
| sentence-length-checker | 7 | keep | Counts verified; over-limit flagging is user-set; trivial but correct and honest |
| transition-words-highlighter | 7 | keep | Categorised counts (contrast/cause/example…) verified on probe text |
| essay-structure-checker | 6 | fix | Checklist is honest, but thesis detection is keyword luck — my probe's real thesis passed only because of phrasing; no thesis sentence is ever shown to the student |
| formal-letter-formatter | 7 | keep | Indian school block format correct (To, Subject, Respected Sir/Madam, Yours faithfully) |
| informal-letter-formatter | 6 | keep | Friendly layout as taught; indistinguishable from a word-processor template, but correct |
| notice-writing-template-maker | 6 | keep | Standard NOTICE format reproduced correctly; pure template |
| report-writing-template-maker | 6 | keep | Headline/byline/dateline order correct; pure template |
| paragraph-reorder-worksheet | 7 | keep | Jumble + separated key verified ('Correct order: 2, 3, 1'); shuffle can occasionally return the original order |
| synonym-finder-word-lists | 6 | fix | 132-word list is correct but tiny; 'low' lists 'short' as a synonym — wrong sense; no sense disambiguation anywhere |
| antonym-finder-word-lists | 7 | keep | 180 pairs spot-checked correct and symmetric (old↔new/young handled) |
| word-family-builder | 7 | keep | Families verified (decide/decision/decisive/decisively); honest nulls where no adverb exists |
| prefix-and-suffix-explorer | 6 | keep | Meanings/examples correct for listed affixes; typing a whole word ('replay') finds nothing — lookup is affix-only and doesn't say so |
| homophone-checker-list | 8 | keep | their/there/they're with meanings and examples all correct; groups are accurate throughout spot checks |
| confusing-words-reference | 8 | keep | affect/effect, principal/principle, its/it's explanations and examples all verified correct |
| spelling-practice-list-maker | 7 | keep | Look-cover-write + scramble + dictation sheet generated correctly from any list |
| word-of-the-day-card-maker | 6 | keep | Deterministic per date, invalid dates rejected ('not a real calendar date'); only 67 words, so cards repeat every ~2 months |
| vocabulary-quiz-maker | 8 | keep | 600 generated MCQs across seeds/modes — answer index pointed at the true meaning every time; one duplicated meaning ('extremely large' ×2) can create an ambiguous item |
| root-words-explorer | 7 | keep | bio/geo/port entries accurate with sensible example senses |
| verb-conjugation-table-maker | 3 | rebuild | WRONG SPELLINGS generated for common verbs: occur→'occured', refer→'refered', panic→'paniced', quiz→'quized' (evidence in deep dive) |
| tense-practice-worksheet | 8 | keep | All 24 bank items checked — every answer correct (went/wrote/is crying/have seen…) |
| articles-practice-worksheet | 5 | fix | 22-item bank is flawless, but the a/an helper is WRONG for eulogy ('an'), MBA ('a') and X-ray ('a') — sound-based exceptions not handled |
| prepositions-practice-worksheet | 8 | keep | All 22 bank answers checked correct (in 2015, at 6 o'clock, on foot, between two brothers) |
| singular-plural-practice-maker | 4 | fix | WRONG plurals from the lookup: analysis→'analysises', crisis→'crisises', quiz→'quizes'; its own worksheet noun list is clean |
| gender-nouns-practice-maker | 7 | keep | 37 pairs verified (drake/duck, ram/ewe, widower/widow); includes dated forms (poetess, authoress) with a neutral-words note promised |
| direct-indirect-speech-worksheet | 7 | keep | 16 model answers follow backshift/time-word rules correctly; one item retains present tense for a 'habit' — defensible but many school keys expect backshift |
| active-passive-voice-worksheet | 8 | keep | All 16 active↔passive model answers checked correct across tenses including modal and perfect continuous-free forms |
| translation-practice-worksheet | 8 | keep | All 21 EN↔HI pairs checked — Hindi is correct, natural school-level Hindi (मेरा नाम रवि है।) |
| handwriting-practice-sheet-maker | 6 | keep | Trace line + ruled copy lines as promised; 'handwriting' is a printed sentence, honestly a practice sheet not a font tool |
| english-to-hindi-transliteration-tool | 4 | rebuild | Produces non-standard/wrong Devanagari for everyday words and garbage for c/q/z words: accha→'अcच', ladka→'लद्क', krishna→'क्रिश्न' (deep dive) |
| roman-hindi-converter | 3 | rebuild | Cannot read conjuncts/nukta/anusvara: कृष्ण→'kaृष्ण', ज्ञान→'jञाna', शांति drops ं; simple words gain a spurious final 'a' (किताब→'kitaaba') |
| hindi-typing-practice-sheet | 6 | keep | Graded lines with Roman readings; content is static lists, level must be words/phrases/sentences |
| devanagari-character-chart-maker | 8 | keep | Full varnamala verified: 33 consonants in order, matras, digits ०–९ all correct |
| number-words-in-hindi-maker | 8 | keep | All 101 number words 0–100 checked against the standard table — only 95 uses the variant पंचानवे for पचानवे |
| sanskrit-shloka-formatter | 7 | keep | Correctly pairs half-verse lines with । / ॥ and Devanagari verse number (॥ २ ॥ verified); odd line counts get a double ॥ mid-verse |
| regional-language-alphabet-chart-maker | 7 | keep | Tamil 12 vowels verified correct; charts are vowels only, as described |
| bilingual-vocabulary-card-maker | 8 | keep | Built-in sets verified (सफ़ेद, बंदर, घोड़ा…); custom pairs supported; Hindi is accurate |
| debate-speech-timer | 6 | keep | Bell timings derived from script length and limit; a plan, not a live timer |
| speech-word-counter-and-pacer | 7 | keep | Time markers verified (130 words @130 wpm → [0:30] at word 65) |
| anchoring-script-outline-maker | 6 | keep | Welcome→items→vote of thanks skeleton is structurally right; transition lines are one generic template per item |
| elocution-passage-practice-maker | 5 | fix | Only works with its built-in passages — pasting your own passage is rejected ('Unknown passage'); pause-marking itself is correct |
| tongue-twister-practice-cards | 7 | keep | Real classic twisters with target sounds and levels; draw is random sampling from a good bank |
| pronunciation-syllable-splitter | 5 | fix | WRONG counts: rhythm→1 (it is 2), pronunciation→4 (it is 5); most common words split correctly |
| story-writing-prompt-maker | 6 | keep | Character/setting/object/problem/twist combinator produces coherent prompts; banks are small so repeats come quickly |
| poem-rhyme-scheme-checker | 4 | fix | Spelling-based rhyme keys miss real rhymes: the Roses-are-red quatrain is scored ABCD — blue/you (the actual rhyme) is not detected |
| story-character-name-maker | 5 | fix | Name+surname combinator works but count argument behaves erratically (asked 3, got 42 in logic probe) and surnames repeat within one cast |
| dialogue-writing-worksheet | 6 | keep | Requires 'Name: text' format and errors clearly otherwise; punctuation-stripping exercise + key design is sound |
| readability-checker | 6 | fix | Five formulas implemented, but grades go negative (FK −0.3, CL −0.5) and 'consensus grade 0' is meaningless to a student; FRE 113.1 unclamped |

## Deep dives (every tool scoring ≤6, or fix/rebuild)

### WRONG-CONTENT tools — blood-relations-practice-maker (3, rebuild)
The answer key labels great-grandparents paternal/maternal using the gender of the **second** person in the chain instead of the side the relation reaches the target through. Sweep: 200 seeds × 30 questions, 770 gap-3 ancestor questions, **399 (52%) mislabelled**. Verbatim:
- "Vikram is the father of Sanjay. Sanjay is the father of Rekha. Rekha is the mother of Rahul. How is Vikram related to Rahul?" → key: **"Paternal Great-grandfather"**. Rahul reaches Vikram through his **mother** Rekha — the standard exam answer is *maternal* great-grandfather.
- "Nikhil is the father of Rekha. Rekha is the mother of Rahul. Rahul is the father of Divya. How is Nikhil related to Divya?" → key: **"Maternal Great-grandfather"**; Divya reaches him through her **father** Rahul — *paternal*.
Fix: for ancestor questions, derive the side from the gender of `chain[gap-1]` (the target's parent), not `chain[1]`; add a regression test over mixed-gender chains for all seeds. The chain-walk text must be updated to match ("the line passes through <parent>").

### WRONG-CONTENT tools — verb-conjugation-table-maker (3, rebuild)
The regular-verb engine never doubles a stressed final consonant and never inserts *k* after *c*. Verbatim outputs from `conjugate()`:
- occur → past **"occured"**, participle **"occuring"** (correct: occurred / occurring)
- refer → **"refered / refering"**; admit → **"admited"**; permit → **"permited"**; prefer → **"prefered"**; control → **"controled"**; patrol → **"patroled"**
- panic → **"paniced / panicing"**; picnic → **"picniced"**; mimic → **"mimiced"**; traffic → **"trafficed"** (correct: panicked, picnicked, mimicked, trafficked)
- quiz → **"quized / quizing / quizes"** (correct: quizzed / quizzing / quizzes)
- dye → present participle **"dying"** (that is *die*; dye → **dyeing**)
Fix: add a stressed-final-syllable list (occur, refer, admit, permit, prefer, control, patrol, begin-class) or a doubling exception table; add the c→ck rule before -ed/-ing; special-case dye→dyeing, die→dying, lie(recline)→lay/lain ambiguity. Do not ship until a 100-verb golden list passes.

### WRONG-CONTENT tools — roman-hindi-converter (3, rebuild)
The reverse map has no entries for retroflexes (ट ठ ड ढ ण), ष, conjuncts, nukta (़), anusvara (ं) or the ि-matra in several positions, so real Hindi comes back as mixed-script garbage. Verbatim:
- कृष्ण → **"kaृष्ण"** (skipped: ृ ष ् ण)
- ज्ञान → **"jञाna"** (skipped: ञ ा)
- शांति → **"shaaंti"** (ं skipped, left in output)
- ज़िंदगी → **"ja़िंdagee"**; क़िला → **"ka़िlaa"**
- Simple words gain a spurious final vowel: किताब → **"kitaaba"**, राम → **"raama"**, खाना → **"khaanaa"**
Fix: tokenise by grapheme cluster, handle virama conjuncts (consume consonant+्+consonant), add nukta consonants (क़ ख़ ग़ ज़ फ़ ड़ ढ़), anusvara → n/m, and suppress the word-final inherent "a" in romanisation.

### WRONG-CONTENT tools — english-to-hindi-transliteration-tool (4, rebuild)
The consonant table has **no retroflexes, no ष, no nukta letters**, and the letters c/q/x/z are simply passed through and reported as "skipped" — in the middle of the output. Verbatim:
- accha → **"अcच"** (one of the commonest Hindi words; अच्छा expected)
- zindagi → **"zइन्दगि"**; ishq → **"इशq"**
- krishna → **"क्रिश्न"** (कृष्ण expected — wrong consonant, wrong vowel length)
- ladka → **"लद्क"** (लड़का expected; output is unreadable)
- chhatra → **"छत्र"** (that means *umbrella*; छात्र expected), khaana → **"खान"**, paani → **"पानि"**, bharat → **"भरत"**
The scheme's defence ("simple, clearly explained") does not survive contact with its own example class of words. Fix: add ṭ/ṭh/ḍ/ḍh/ṇ, ṣ, ड़/ढ़ and nukta mappings (z→ज़, f→फ़ already half-present), map standalone c→क/च by context or reject with guidance, and add a word-final long-ā correction list for common words (mera, vidya, bharat, khaana, paani class). Minimum bar: a 50-word golden test of everyday Hindi must round-trip.

### WRONG-CONTENT tools — singular-plural-practice-maker (4, fix)
The worksheet noun list is clean, but the plural lookup taught to students is wrong for whole word classes. Verbatim: analysis → **"analysises"** (analyses), crisis → **"crisises"** (crises), quiz → **"quizes"** (quizzes), phenomenon → "phenomenons", criterion → "criterions" (phenomena/criteria are the school-taught forms). Fix: add a -sis→-ses rule and an irregular table (phenomenon, criterion, cactus, fungus, quiz→quizzes doubling).

### WRONG-CONTENT tools — articles-practice-worksheet (5, fix)
The 22-item worksheet bank is flawless. The "rule helper" (`articleFor`) is not sound-based for initialisms and *eu-* words. Verbatim: eulogy → **"an"** (a eulogy), mba → **"a"** (an MBA), x-ray → **"a"** (an X-ray). Fix: treat initialisms by first-letter name sound (A,E,F,H,I,L,M,N,R,S,X → "an"), add eu- to the existing yoo-sound exception list that already handles university/European/one.

### WRONG-CONTENT tools — pronunciation-syllable-splitter (5, fix)
Verbatim: rhythm → **1 syllable** (correct: 2, rhy-thm), pronunciation → **4** (correct: 5, pro-nun-ci-a-tion). Most common words are right, which makes the wrong ones more dangerous — a teacher will trust it. Fix: count syllabic consonant endings (-thm, -sm), split -ia-/-io- hiatus in -ciation/-tion words, and ship a 100-word golden list.

### poem-rhyme-scheme-checker (4, fix)
Rhyme keys are trailing-spelling strings, so true rhymes with different spellings are missed. Verbatim: "Roses are red / Violets are blue / Sugar is sweet / And so are you" → scheme **ABCD**; blue/you is the quatrain's actual rhyme (ABCB). Also red/sweet slant pairs etc. are unhandled. Fix: map end words through a small pronunciation/rhyme dictionary for common words (blue/you/too, day/way, night/light class) before falling back to spelling keys, and label the result "spelling-based estimate" until then.

### blood-relations — see above (3, rebuild). Also direction-sense variety is thin (7, keep): position items always start facing North and can repeat the same direction twice ("walks 2 km towards the North, then turns and walks 3 km towards the North") — answers are correct, the drill is just monotonous.

### mnemonic-sentence-generator (4, fix)
Initials are honoured, the sentences are not usable mnemonics. Verbatim for Mercury…Neptune: **"My Very Every My Jolly Silly Under Never."** — compare the real "My Very Excellent Mother Just Served Us Noodles". The word bank picks the first word per letter with no grammar or sense filter. Fix: curate per-letter word lists by part of speech and enforce a noun-ending template, or return several candidate sentences and let the user pick.

### question-bank-maker (4, fix)
Name vs product mismatch: input "Algebra" + counts returns a page of numbered **blank lines** ("1. ____________") under SHORT ANSWER / LONG ANSWER / MCQ headings. There are no questions, no prompts, nothing bank-like. Either rename it "Question Paper Template Maker" or generate actual stems from topic templates. As named, it is the single most misleading tool in study.

### Study filler cluster (5–6, fix) — chapter-summary-worksheet, assignment-cover-page-maker, teacher-feedback-form-maker, daily-revision-checklist-maker, one-page-revision-sheet-maker, notes-highlighter-planner, doubt-list-organiser, acronym-memory-maker, memory-palace-planner
Common defect: the "maker" generates a **form**, not content. Chapter Summary = 5 ruled lines. Cover Page = your title in a box. Teacher Feedback = 5 fixed criteria. Daily Checklist = topic names × "Session 1/2". Memory Palace's desc promises "a vivid picture to build at each stop" — the logic only pairs station↔item, no image text is generated. Notes Highlighter's "definitions" count is any line containing a colon. Doubt Organiser files "Algebra: why x?" under **Untagged** because it only recognises a "::" separator its own UI sample uses. Fixes are individual and cheap: generate the promised content (palace imagery templates per item type), accept ":" as a topic separator, make feedback criteria editable, and rename pure forms as "Template" so the catalogue stops overselling.

### text-to-handwriting-maker (5, fix)
Renders typed text in whatever cursive-ish system font the device happens to have (the desc admits "the look varies by device"). On a device without Segoe Script/Bradley Hand it falls back to Comic Sans — the output reads as a font demo, not handwriting. Fix: bundle one real handwriting font (e.g. an OFL handwriting face) instead of relying on system fonts; until then this is the tool most likely to draw the "AI slop" verdict on sight.

### Citations cluster — chicago (6), ieee (6), vancouver (6), apa (7), website-citation-generator (6)
Verified with one journal article (Smith/Sharma/Kumar 2020, JML 12(3), 45–67, DOI) and one book (Austen, Pride and Prejudice, Penguin, London, 1813):
- Chicago book → "Austen, Jane. 1813. *Pride and Prejudice*. Penguin." — **place of publication missing**; Chicago bibliography requires "London: Penguin".
- IEEE book → "[1] J. Austen, *Pride and Prejudice*. Penguin, 1813." — IEEE requires place before publisher.
- Vancouver journal → "J Machine Learn" — an invented abbreviation (vowel-drop heuristic); Vancouver requires the NLM abbreviation or the full title, never a guess.
- APA journal → journal name and volume are **not italicised**, while the same tool italicises book titles with asterisks — internally inconsistent APA 7.
- Website Citation (APA mode) → "Smith, J. (2024). My page. https://example.com" — **site name omitted**, a required APA 7 element.
- MLA (8) and BibTeX (7) are the clean ones. Fix: add city to Chicago/IEEE book templates, site name to APA website template, italics markers to APA journal container+volume, and stop abbreviating journal titles in Vancouver unless the title is in a small verified abbreviation table.

### true-or-false-quiz-maker (5, fix)
With the documented T/F prefix format the key is correct. The defect is the default: **any line without a prefix is keyed TRUE** ("Lines with no letter are treated as true statements"). A teacher pasting ten plain statements — the natural way to use this — gets a quiz whose key claims every statement is true. Fix: require the prefix (error on unmarked lines) or add an explicit "all my unmarked lines are true" checkbox.

### text-difficulty-scorer (5) / readability-checker (6) — fix
Both report raw formula output with no clamping: Flesch-Kincaid grade **−0.5**, Reading Ease **111.1 / 113.1**, Coleman-Liau **−0.5**, and readability's "consensus grade" of **0**. Worse, text-difficulty labels grade −0.5 as "Very easy — about age 11" (a negative grade is a pre-school reader, ~age 5). Fix: clamp FRE to 0–100 for display, floor grades at 0/K, and derive the age label from the clamped grade.

### Exam planners — what is NOT wrong (for the record)
Because this category attracts the most dangerous failure mode (confident wrong predictions), each was tested hard: CGPA ×9.5 is editable and labelled a convention; rank/GATE/CAT tools interpolate **only user-pasted points** and say "estimate… not a prediction" in the page copy (JEE sample: rank 750 → 254 marks, arithmetic verified); negative-marking, SGPA, target-marks, SSC attempts planner, offer comparison (PF = 12% of 40%-of-fixed basic; ₹75,960 in-hand verified) all recompute exactly. Defence/teaching eligibility uses completed-years age and says so. This is the standard the language generators fail to meet.

### Language banks — what is NOT wrong
Tense (24/24), prepositions (22/22), articles bank (22/22), active/passive (16/16), direct/indirect (16/16, one defensible habit exception), translation pairs (21/21), gender pairs (37/37), Hindi numbers (101/101, one variant spelling at 95), Devanagari chart (33 consonants, digits — exact), vocabulary quiz (600 MCQs, 0 wrong keys). The curated banks are good. It is the **rule engines** (conjugation, plurals, articles helper, transliteration, rhyme, syllables) that generate wrong content — because rules, unlike banks, fail on every exception they were never taught.

### Remaining ≤6 tools — one-line fixes
- revision-timetable-generator (6): add per-subject weight/difficulty so rotation is not blind round-robin.
- subject-priority-ranker (6): print the score breakdown per subject so the ranking is auditable.
- concept-map-outline-maker (6): rename "diagram" claim or render an actual SVG tree.
- group-study-session-planner (6), group-discussion etc. are fine; elocution-passage-practice-maker (5): accept user-pasted passages — currently rejects anything not in its bank ("Unknown passage").
- essay-structure-checker (6): show the detected thesis sentence (or "none found") instead of a bare tick.
- passive-voice-detector (6): handle progressive passives ("is being built") and exclude be+adjective statives.
- synonym-finder (6): 132 words is a pamphlet, not a finder; fix "low→short" and grow the list or label it "common school words".
- word-of-the-day (6): 67 words recycle in ~2 months; expand bank to 365.
- story-character-name-maker (5): honour the requested count and dedupe surnames within a cast.
- linkedin-headline-maker-fresher (5): templates produce "Aspiring Data Analyst | internship" — add role+skill+value templates of the kind recruiters actually keep, and show character counts per option.
- interview-answer-timer (6): rename to "Answer Plan" or add an actual countdown.
- first-salary-budget-planner (6): let users edit the head percentages instead of fixed 30/20/10/10/20/10.
- scholarship-exam-finder-worksheet (6): fine as a worksheet; the name will keep disappointing searchers — subtitle it "organiser" in the catalogue.
- hindi-typing-practice-sheet (6) / handwriting-practice-sheet-maker (6) / debate-speech-timer (6) / anchoring-script-outline-maker (6) / story-writing-prompt-maker (6) / dialogue-writing-worksheet (6) / notice & report templates (6) / informal letter (6): all work as described; all are one small step above a printable template — depth, not correctness, is the gap.
- flashcard-maker competitors note: at 7 it is the best study tool here, yet still has no spaced scheduling — Quizlet/Anki-class would need the (already built) spaced-repetition intervals wired into the still-learning pile.

## Category averages

| category | tools | average score | keep | fix | rebuild | remove |
|---|---|---|---|---|---|---|
| study | 61 | 6.28 | 40 | 21 | 0 | 0 |
| exam | 40 | 7.05 | 38 | 1 | 1 | 0 |
| language | 49 | 6.39 | 36 | 10 | 3 | 0 |
| **all** | **150** | **6.53** | **114** | **32** | **4** | **0** |

## 10 worst tools (ranked)

1. blood-relations-practice-maker — 3 — ~52% of great-grandparent answer keys carry the wrong paternal/maternal label.
2. verb-conjugation-table-maker — 3 — generates misspellings (occured, refered, paniced, quized) for common verbs.
3. roman-hindi-converter — 3 — mixed-script garbage on any conjunct/nukta word (कृष्ण → "kaृष्ण").
4. english-to-hindi-transliteration-tool — 4 — अcच for "accha"; no retroflexes/nukta; wrong words for khaana/paani/chhatra.
5. singular-plural-practice-maker — 4 — "analysises", "crisises", "quizes" taught as plurals.
6. poem-rhyme-scheme-checker — 4 — scores the Roses-are-red quatrain ABCD; misses blue/you.
7. mnemonic-sentence-generator — 4 — "My Very Every My Jolly Silly Under Never."
8. question-bank-maker — 4 — a "question bank" containing zero questions: blank lines only.
9. articles-practice-worksheet — 5 — helper says "an eulogy", "a MBA", "a X-ray" (bank itself is perfect).
10. pronunciation-syllable-splitter — 5 — rhythm = 1 syllable, pronunciation = 4.

## Tools that generate WRONG answers/content (top priority, separate list)

1. **blood-relations-practice-maker** — wrong answer keys: paternal/maternal side wrong in 399/770 (52%) of generated great-grandparent questions.
2. **verb-conjugation-table-maker** — wrong verb forms: occured/occuring, refered, admited, permited, prefered, controled, patroled, paniced, picniced, mimiced, trafficed, quized/quizes, dye→"dying".
3. **roman-hindi-converter** — garbage output for conjuncts/nukta/anusvara (कृष्ण→"kaृष्ण", ज्ञान→"jञाna"); spurious final "a" (किताब→"kitaaba").
4. **english-to-hindi-transliteration-tool** — wrong/non-words for common Hindi (accha→अcच, ladka→लद्क, krishna→क्रिश्न, chhatra→छत्र, khaana→खान, paani→पानि).
5. **singular-plural-practice-maker** — wrong plurals: analysises, crisises, quizes (lookup only; worksheet list clean).
6. **articles-practice-worksheet** (helper only) — "an" for eulogy, "a" for MBA and X-ray.
7. **pronunciation-syllable-splitter** — wrong counts: rhythm 1 (should be 2), pronunciation 4 (should be 5).
8. **poem-rhyme-scheme-checker** — wrong schemes where rhyme ≠ spelling (blue/you missed → ABCD for an ABCB quatrain).
9. **text-difficulty-scorer** — impossible values presented as results (grade −0.5, Reading Ease 111.1) with a mismatched age label ("about age 11").
10. **chicago / ieee / vancouver / website-citation generators** — style-rule violations: missing place of publication (Chicago, IEEE books), invented journal abbreviation (Vancouver), missing site name (APA website).
11. **synonym-finder-word-lists** — one wrong-sense entry found: "low" → synonym "short".
