# ToolKaro Quality Audit — Judge G
## Scope: text (59) + data (44) + security (17) + social (27) + career (6) = 153 tools

Method: read every implementation file for these categories (`js/tools-text.js`, `js/tools-misc.js`, `js/tools-batch2.js`, `js/tools-b3-data.js`, `js/tools-b12-data.js`, `js/tools-b12-tables.js`, `js/tools-b15-docs.js`, `js/tools-b4-security.js`, `js/tools-b4-social.js`, `js/tools-b11-cards.js`, `js/tools-b14-careerplus.js`, `js/tools-dev.js`, `js/core.js`), then exercised the pure `logic` of ~60 tools in a jsdom harness (same stub pattern as `tests/smoke.mjs`) against ground truth: node:crypto for MD5, RFC 6238 vectors for TOTP, a synthetic EXIF JPEG, an openpyxl-built .xlsx fixture (dates, %, 18-digit integer, blank row) read back through the site's own parser, and openpyxl re-reading the site's csv-to-excel output. Every quoted output below is a real harness result unless marked "code".

Overall: **5.41 / 10**. Verdicts: **keep 66 · fix 79 · rebuild 6 · remove 2**. The crypto core is genuinely good; the text/data long tail is riddled with one prototype-pollution bug copied into five tools, three mutually inconsistent CSV parsers, and preset-clone clusters sold as separate tools. Copy is mostly honest (no "military-grade" nonsense anywhere) — the dishonesty is in two security scores, not in adjectives.

---

## 1. Full score table (all 153)

### text (avg 5.10)

| id | score | verdict | reason |
|---|---|---|---|
| word-counter | 5 | fix | Sentence regex counts "Mr. Smith paid 3.14 dollars. Really? Yes!" as 5 sentences (truth 3); chars = UTF-16 units |
| case-converter | 6 | fix | Title case destroys acronyms ("NASA launches API" → "Nasa Launches Api"); snake mangles camelCase input |
| remove-duplicate-lines | 4 | fix | Lines `constructor` / `__proto__` silently deleted on first occurrence (plain-object `seen` map) |
| sort-lines | 6 | fix | No natural sort ("item10" before "item2"); numeric mode uses parseFloat prefixes |
| slug-generator | 5 | fix | "Straße & Øl: C++ Guide!" → "stra-e-l-c-guide" (ß/ø mangled, not transliterated) |
| lorem-ipsum | 4 | fix | Random Latin word salad; sentences don't open with the classic lorem text, words repeat adjacently |
| binary-converter | 7 | keep | Correct UTF-8 byte encoding, hard error on non-multiple-of-8 input |
| reverse-text | 3 | fix | Character mode splits surrogate pairs — reversing "a🇮🇳b" emits lone surrogates and destroys the flag |
| remove-empty-lines | 6 | keep | Trivial and correct, including whitespace-only lines |
| trim-lines | 6 | keep | Trivial and correct |
| remove-extra-spaces | 5 | keep | Collapses space/tab only; NBSP and other Unicode spaces survive |
| strip-html-tags | 4 | fix | Regex stripper: eats plain text like "a < b > c", never decodes entities |
| add-line-numbers | 5 | fix | Add is fine; Remove mode strips genuine prefixes like "2024 - " and "3. " from real content |
| word-frequency | 3 | fix | Word "constructor" reports count `function Object() { [native code] }11` — inherited-property corruption |
| duplicate-word-finder | 5 | fix | Doubles regex is ASCII-only `\w`; the frequency half duplicates word-frequency |
| smart-quotes-converter | 5 | fix | Also rewrites em/en dashes and ellipses — an undisclosed change beyond "quotes" |
| whitespace-visualizer | 6 | keep | Verified: space→·, tab→→, NBSP→␣; newlines get no ¶ marker |
| shuffle-lines | 6 | keep | Correct Fisher–Yates |
| reverse-lines | 7 | keep | Correct; duplicates reverse-text's lines mode |
| repeat-text | 5 | keep | Works; newline is the only separator option, no per-copy numbering |
| find-and-replace | 6 | keep | Literal + regex modes work; no case-insensitive / whole-word options, `$` replacement semantics undocumented |
| text-diff | 6 | keep | Correct LCS line diff; no word-level diff and O(n·m) memory on huge inputs |
| character-counter | 5 | fix | "Characters" = UTF-16 code units (flag emoji counts 4+); a sliced-off clone of word-counter |
| sentence-counter | 4 | fix | Same broken sentence regex as word-counter (abbreviations/decimals overcount) |
| line-counter | 6 | keep | Correct lines/blank/longest/shortest stats; still a word-counter slice |
| reading-time | 6 | keep | Sane 200/150/130 wpm trio; another word-counter slice |
| paragraph-counter | 6 | keep | Correct basic paragraph stats; another word-counter slice |
| fancy-text-to-plain | 4 | fix | Only reverses the site's own 5 styles; 𝖠𝖡 (sans bold), fraktur, double-struck, monospace pass through unchanged |
| morse-code | 6 | keep | Standard table both ways; non-ASCII letters leak raw into output ("Héllo" → `.... É .-.. .-.. ---`) |
| rot13-cipher | 7 | keep | Correct involution |
| caesar-cipher | 6 | keep | Correct; UI clamps shift to ±25 |
| markdown-to-html | 3 | rebuild | No ordered lists, blockquotes, code fences, images or tables — all become broken `<p>` lines |
| html-to-markdown | 4 | fix | Entities never decoded ("Fish &amp; Chips" stays encoded); nested inline tags and single-quoted hrefs break |
| extract-urls | 5 | fix | Captures trailing punctuation ("https://b.org/y."); `)` exclusion truncates Wikipedia-style URLs |
| extract-emails | 6 | keep | Standard regex, dedupes; IDN domains missed |
| extract-numbers | 4 | fix | Shreds structured numbers: dates emerge as fragments, phone numbers as parts |
| extract-hashtags | 6 | keep | Unicode-aware, dedupes |
| extract-mentions | 4 | fix | Extracts "@example.com" from an email address as a "mention" |
| extract-phone-numbers | 3 | fix | Returns a 14-digit order number and the date "2026-01-15" as phone numbers |
| camelcase-converter | 5 | fix | Preset clone of case-converter; "helloWorld" → "helloworld" (existing boundaries destroyed) |
| pascalcase-converter | 5 | fix | Preset clone, same boundary bug |
| constant-case-converter | 5 | fix | Preset clone; correct only on already-separated words |
| dot-case-converter | 4 | fix | Preset clone; dot.case for prose is a filler product |
| path-case-converter | 4 | fix | Preset clone; joining words with "/" is not a real case convention |
| title-case-converter | 5 | fix | Preset clone; no minor-word handling ("Lord Of The Rings") |
| sentence-case-converter | 5 | fix | Preset clone; lowercases proper nouns and acronyms by design, undisclosed |
| uppercase-converter | 4 | remove | `toUpperCase()` as a standalone tool; fold into case-converter |
| lowercase-converter | 4 | remove | `toLowerCase()` as a standalone tool; fold into case-converter |
| fancy-bold-text | 6 | keep | Correct Unicode mapping incl. digits |
| fancy-italic-text | 6 | keep | Correct mapping (ℎ exception handled) |
| cursive-text-generator | 6 | keep | Correct script mapping incl. ℯ/ℊ/ℴ exceptions |
| small-caps-text | 5 | keep | Works; "x" has no small-cap glyph and silently stays lowercase, undisclosed |
| bubble-text-generator | 6 | keep | Correct mapping incl. digits |
| strikethrough-text | 3 | fix | U+0336 inserted between surrogate halves — emoji come out corrupted |
| upside-down-text | 5 | fix | Uppercase folded to lowercase flips; most digits unflipped, so mixed text reads as garbage |
| text-cleaner | 5 | fix | Good combo tool, but duplicate-lines mode has the same `seen{}` prototype bug (a "constructor" line vanishes) |
| markdown-toc-generator | 5 | fix | Duplicate headings get identical anchors (GitHub needs `-1`); underscores stripped so "my_heading" → broken `#myheading` |
| markdown-link-extractor | 6 | keep | Markdown + bare links with dedupe; image links counted as links, reference-style links missed |
| markdown-formatter | 6 | keep | Sensible tidy pass; never renumbers lists, ignores setext headings/blockquotes |

### data (avg 5.66)

| id | score | verdict | reason |
|---|---|---|---|
| json-to-csv | 5 | fix | Header keys never escaped — key "a,b" produces 3 headers for 2 fields; cells containing `\r` emitted unquoted |
| csv-to-json | 4 | fix | BOM becomes part of first key (`"\ufeffname"`); "007" → 7; duplicate headers silently lose values; extra cells dropped |
| csv-to-html | 6 | keep | Cells properly escaped; no thead/tbody, ragged rows pass through |
| tsv-csv-converter | 4 | fix | TSV→CSV splits naively on tabs/newlines (quoted fields break); CSV→TSV replaces tabs inside data with spaces (lossy) |
| csv-delimiter-converter | 2 | rebuild | Destroys quoted fields: `a;"b;c"` → `a,"""b","c"""` |
| duplicate-row-finder | 4 | fix | First-ever row `constructor` is "removed" and the note falsely reports "1 duplicate row(s) removed" |
| csv-analyzer | 5 | fix | A whitespace-only cell counts as numeric 0, corrupting count/mean (verified: mean 2.5 instead of 5) |
| statistics-calculator | 7 | keep | Mean/median/mode/quartiles/pop+sample std all correct |
| standard-deviation-calculator | 5 | fix | Slice of statistics-calculator; sample std-dev of a single value reported as 0.0000 instead of undefined |
| percentile-calculator | 5 | fix | Only Q1/median/Q3/P90 — a "percentile calculator" with no percentile input |
| csv-to-sql | 4 | fix | "007" emitted bare; whitespace-only cell emits a bare space (invalid SQL); headers unquoted; table name hard-coded `my_table` |
| sql-in-clause | 5 | fix | Quote escaping correct, but "007" → 007 numeric sniffing, no dedupe |
| mock-data-generator | 4 | fix | One hard-coded user schema from 10×8 names — duplicates guaranteed at 200 rows; no fields, formats, CSV or seed |
| csv-studio | 6 | keep | Real editable grid + CSV/JSON export; BOM kept in header, no column add/delete, unbounded DOM for huge files |
| json-studio | 7 | keep | Tree + full paths + format/minify on the strict parser |
| csv-cleaner | 7 | keep | Proper parser, composable options, before/after row counts |
| csv-charts | 5 | fix | Non-numeric values silently become 0; negative-value bar geometry is a broken code path; labels truncated to 10 chars |
| missing-value-analyzer | 7 | keep | Documented null-ish set with per-column percentages |
| column-splitter | 5 | fix | Ragged output: rows splitting into fewer parts stay short (verified 2 cells vs 3-column header) |
| column-merger | 5 | fix | Merged column is moved to the front of the row regardless of original position |
| sort-filter-data | 5 | fix | No natural sort ("item10" before "item2", verified); "10px" counts as numeric via parseFloat |
| json-validator | 8 | keep | Hand-written strict parser; error line/column verified accurate on multiple malformed inputs |
| json-viewer | 6 | keep | Real collapsible tree; very large JSON builds an unbounded DOM |
| csv-validator | 5 | fix | Only checks column counts + global quote parity; a quote opened in one row and closed in another "passes" while the parser mangles rows |
| csv-formatter | 6 | keep | Delimiter/quoting conversion verified; align mode pads by unquoted length so quoted rows misalign |
| survey-data-cleaner | 4 | fix | Respondent IDs `constructor`/`__proto__`: every row dropped as a "duplicate" (verified 4 in → 0 out) |
| marks-sheet-data-formatter | 7 | keep | Delimiter auto-detect, bad marks kept visible and itemised in an issues list |
| graph-data-point-extractor-manual | 7 | keep | Linear + log calibration correct; click coordinates correctly rescaled to natural pixels |
| data-table-to-chart-data-converter | 7 | keep | CSV/TSV/Markdown parsing; non-numeric cells become honest `null` gaps in Chart.js output |
| random-sample-picker | 5 | fix | A CSV's header row is sampled as an item (verified: "Roll" picked); seeded PRNG is disclosed in UI but sold as "fair random" in the catalogue |
| roll-number-list-generator | 6 | keep | Works; negative start + padding yields garbage like "0-3"; catalogue says max 500, code allows 5000 |
| attendance-register-formatter | 7 | keep | P/A/L (L=0.5) with invalid codes itemised; a student with 0 recorded sessions shows 0% instead of n/a |
| lab-reading-table-maker | 7 | keep | Zero-error correction and mean correct; ± least-count line is a simplification, but explained |
| observation-table-generator | 6 | keep | Blank table in CSV + Markdown; trivial but correct and honest |
| result-data-percentile-maker | 7 | keep | Standard (below + ½·equal)/N percentile, formula disclosed, competition ranking correct |
| marks-calculator-from-table | 7 | keep | Strict per-cell validation with named errors; disclosed grade scale; `Number()` accepts "1e2"/"0x10" as marks |
| grade-point-average-from-table | 7 | keep | Indian 10-point scale disclosed; F credits counted in denominator, also disclosed |
| table-transpose-tool | 7 | keep | Refuses ragged tables with a precise row/column error instead of guessing |
| simple-interest-table-generator | 7 | keep | Correct year-by-year SI table with an honest "how this differs" note |
| excel-to-pdf | 5 | fix | Long cells truncated with "…", no landscape for wide sheets, ₹ and non-Latin-1 text become "?" |
| excel-to-csv | 5 | fix | Dates export as serial numbers (2025-01-15 → 45672, verified); % exports as 0.85; 18-digit integers lose precision; blank rows collapse |
| excel-to-html | 5 | fix | Inherits every excel parser defect (dates appear as serials in the table) |
| csv-to-excel | 6 | fix | Output verified readable by openpyxl; but "treat numbers as numbers" is ON by default and turns "007" into 7 |
| excel-to-json | 5 | fix | Inherits parser defects; duplicate header names silently overwrite |

### security (avg 6.06)

| id | score | verdict | reason |
|---|---|---|---|
| password-generator | 6 | fix | Uses crypto.getRandomValues, but no guarantee each selected class appears — 285/300 length-4 passwords missed a selected class |
| password-strength | 2 | rebuild | Pool-size math only: "aaaaaaaaaaaa" = "Fair · 83 days", "Password1!" = "Strong · 234 years" |
| file-encryption | 7 | fix | AES-256-GCM + PBKDF2 verified (roundtrip + tamper rejection); UI happily accepts a 4-character password |
| passphrase-generator | 2 | rebuild | Wordlist has only 50 words → default 5-word passphrase ≈ 28.2 bits of entropy |
| pin-generator | 7 | keep | CSPRNG digits; modulo bias is negligible at this range |
| random-string-generator | 6 | fix | CSPRNG with small modulo bias; fixed alphanumeric charset, no symbol/option controls |
| secret-key-generator | 7 | keep | Correct hex/base64/base64url of 32 CSPRNG bytes; size is not selectable |
| md5-hash | 7 | keep | Homebrew MD5 verified byte-exact vs node:crypto on 12 cases incl. 55/56/64-byte padding boundaries and Unicode |
| totp-generator | 6 | fix | RFC 6238 vectors verified correct; SHA-1/6-digit only (8-digit or SHA-256 secrets silently yield wrong codes), no auto-refresh |
| text-redactor | 4 | fix | PAN (ABCDE1234F) is NOT redacted; Aadhaar is mislabelled [PHONE]; any 14–17 digit run is labelled [CARD] with no Luhn check |
| exif-viewer | 7 | keep | Real TIFF parser with GPS conversion; JPEG/PNG only, PNG eXIf chunk not decoded (disclosed in output) |
| exif-remover | 7 | keep | Strip verified on a synthetic JPEG (APP1 removed, scan data intact); PNG chunk stripping; canvas fallback for other formats is disclosed |
| encrypt-text | 8 | keep | AES-256-GCM, PBKDF2-SHA256, fresh salt+IV per message, versioned TK1 token, wrong password fails cleanly (verified) |
| decrypt-text | 8 | keep | Same verified engine; strict token validation with honest errors (a second page for one engine) |
| key-pair-generator | 7 | keep | WebCrypto RSA-OAEP/ECDSA/Ed25519 with PEM + JWK + SHA-256 fingerprint; RSA keys are encryption keys — no warning for users wanting signing keys |
| ssh-key-generator | 7 | keep | Genuine OpenSSH public/private encoding with Ed25519→ECDSA fallback; zero-length padding block when the private block is already 8-aligned is a strict-parser risk |
| rsa-key-generator | 5 | fix | Exact subset clone of key-pair-generator (same UI function, RSA options only) — a duplicate page |

### social (avg 5.26)

| id | score | verdict | reason |
|---|---|---|---|
| social-characters | 4 | fix | Counts `input.value.length` (UTF-16 units) for every platform — X's weighted counting (URLs = 23, CJK/emoji = 2) ignored, so the count is wrong exactly where limits bite |
| caption-formatter | 5 | fix | Braille-blank hack works, but 2+ consecutive blank lines collapse to one; code comment claims U+3164 while inserting U+2800 |
| hashtag-formatter | 4 | fix | Non-Latin words produce a bare "#" (verified: "हिंदी travel" → "# #travel"); hyphen camelisation is dead code ("well-known" → "#wellknown") |
| thread-splitter | 3 | fix | A >280-char word produces an EMPTY first post and a 306-char post (verified); CJK text counted at half its X weight |
| linkedin-text-formatter | 4 | fix | Fancy-bold clone with no warning that Unicode faux-bold breaks LinkedIn search indexing and screen readers |
| social-image-maker | 5 | fix | Aggregator page over the same single canvas engine as the 9 platform makers below |
| social-image-resizer | 7 | keep | Correct cover/contain fitting to exact platform sizes |
| instagram-post-maker | 5 | fix | Engine preset clone; headlines silently truncated at 4 lines, long words overflow the canvas |
| instagram-story-maker | 5 | fix | Engine preset clone; no guidance for Instagram's top/bottom UI occlusion zones |
| x-twitter-post-image | 5 | fix | Engine preset clone |
| x-twitter-header-image | 5 | fix | Engine preset clone; profile-picture overlap is only a text tip — the safe-zone guide is disabled for this size in code |
| linkedin-post-image | 5 | fix | Engine preset clone; size (1200×627) is correct |
| linkedin-banner-maker | 5 | fix | Engine preset clone; profile-photo overlap guide absent |
| youtube-thumbnail-maker | 5 | fix | Engine preset clone; fixed 120px font, no text stroke/shadow over photos beyond a flat 45% overlay |
| youtube-banner-maker | 4 | fix | Safe-area rectangle is 42%×36% — the real TV safe area is 1235×338 ≈ 48%×23% — and headline text is placed at the left edge, outside any safe area |
| open-graph-image-maker | 5 | fix | Engine preset clone; size (1200×630) is correct |
| profile-picture-maker | 6 | keep | Ring/crop/zoom works; centre-crop only (no pan), and Download before adding a photo exports the placeholder text as a PNG |
| science-fair-poster-maker | 6 | keep | Real sectioned layout; A4 renders at 1240×1754 (150 dpi) while the catalogue calls it "print-ready" |
| quote-poster-maker | 6 | keep | Competent framed-quote preset |
| event-banner-maker | 5 | keep | Competent preset; generic 1920×1080 "banner" |
| birthday-card-maker | 6 | keep | Validation + decorated preset |
| thank-you-card-maker | 6 | keep | Validation + preset |
| invitation-card-maker | 6 | keep | Preset with structured date/time/venue lines |
| name-tag-maker | 7 | keep | True 300-dpi A4 sheets (2480×3508), standard badge cell size, multi-sheet download |
| classroom-label-maker | 7 | keep | Same honest sheet engine at 300 dpi |
| timetable-poster-maker | 6 | keep | Real table rendering from pipe rows; 150-dpi landscape A4, dense timetables shrink hard |
| motivational-quote-image-maker | 5 | fix | A second quote preset duplicating quote-poster-maker at square size |

### career (avg 5.50)

| id | score | verdict | reason |
|---|---|---|---|
| ats-checker | 4 | fix | Pure keyword stuffing of gibberish scores 80 (verified); "looking" is reported as a missing keyword; multi-word skills matched as separate words |
| resume-bullet-scorer | 3 | rebuild | "Handled calls and filled forms daily in 2023" scores 100/100 "strong bullet" — verb credit comes from the substring "led" in "Handled/filled" |
| cover-letter-audit | 5 | fix | Word count + 8 clichés + I/we counts only; never checks salutation, company/role mention, quantified achievement or sign-off |
| resume-builder | 7 | keep | Honest single template, real selectable-text PDF; preview is Georgia while the PDF is Helvetica despite the "same plan" note; non-Latin-1 names are silently stripped from the PDF |
| cover-letter-maker | 6 | keep | Complete formal letter with explicit (not auto-filled) date; body is pure boilerplate — and opens with the same "I am writing to…" pattern its sibling audit tool flags as cliché |
| work-experience-calculator | 8 | keep | Overlap merging verified correct (two overlapping stints → 16 months, no double-count); gaps reported; per-stint "11 months (365 days)" pairing reads confusingly |

---

## 2. Deep dives — every tool scoring ≤ 6, or fix / rebuild / remove

### Cross-cutting defect A — the `seen = {}` prototype bug (5 tools)
`remove-duplicate-lines`, `word-frequency`, `duplicate-row-finder`, `text-cleaner` (duplicate-lines mode) and `survey-data-cleaner` all track seen keys in a plain object literal. Inherited properties are truthy, so first occurrences of `constructor` / `__proto__` are treated as already-seen.
Evidence (harness):
- dedupe(`constructor\n__proto__\nhasOwnProperty\na\nconstructor`) → `"hasOwnProperty\na"` — two real lines silently deleted.
- duplicate-row-finder(`constructor\na\nb`) → out `"a\nb"`, note `"1 duplicate row(s) removed."` — there were no duplicates; the note lies.
- word-frequency(`constructor constructor apple`) → `constructor: function Object() { [native code] }11` — the "count" is the inherited constructor function stringified and incremented.
- survey-data-cleaner with IDs `constructor, constructor, __proto__, __proto__` → **rowsIn 4, rowsOut 0, duplicatesRemoved 4** — an entire survey deleted by two magic strings.
Fix (one line each): use `Object.create(null)` or a `Map`/`Set` for every seen/count map. Add `constructor` and `__proto__` rows to the smoke tests for all five tools.

### Cross-cutting defect B — three CSV parsers, three bug profiles
The codebase carries three independent CSV parsers (`js/tools-dev.js`, `js/tools-batch2.js`, `js/tools-b3-data.js`/`b12` copies). The b3/b12 parser is correct (quote only opens at field start). The dev/batch2 parser toggles quote state on any `"` and strips nothing else consistently. None of the text-input parsers strip a BOM (only the b15 file parser does), so every Excel-exported CSV pasted into csv-to-json gets an invisible `\ufeff` welded to its first header.
Fix: delete two parsers, keep the b3 one, strip BOM at entry, and route every CSV tool through it.

### TEXT deep dives

- **word-counter (5)** — Sentence regex `/[^.!?]+[.!?]+/g` counts "Mr." and "3." as sentence ends: probe text with 3 real sentences returns 5. `chars` is `t.length` (UTF-16 units): "🇮🇳 ok" reports 7 characters for 4 graphemes. `readingMinutes` is `max(1, …)` so one word = "1 min". Fix: count sentences with an abbreviation/decimal-aware splitter (or document the heuristic), report code points *and* graphemes (Intl.Segmenter), drop the 1-minute floor to a "<1 min" label.
- **case-converter (6)** — Title mode lowercases first, so "NASA launches API" → "Nasa Launches Api" (verified). Snake mode on "helloWorld already" → "helloworld_already" (verified) — no camel-boundary splitting. Fix: split words on case boundaries before normalising (`/([a-z0-9])([A-Z])/g → "$1 $2"`), and add a "preserve acronyms" behaviour for title (skip words that are all-caps, length ≥ 2).
- **remove-duplicate-lines (4)** — Cross-cutting defect A. Fix: `Set`.
- **sort-lines (6)** — `localeCompare` without `{numeric:true}` sorts item10 before item2 (verified in sort-filter-data, same pattern). Fix: `a.localeCompare(b, undefined, {numeric:true, sensitivity:"base"})` for az/za modes.
- **slug-generator (5)** — NFD + strip only handles accented Latin: "Straße & Øl: C++ Guide!" → "stra-e-l-c-guide" (verified). ß should be "ss", ø "o", æ "ae", đ "d". Fix: explicit transliteration map for the common non-decomposing letters before the `[^a-z0-9]` pass; also collapse the resulting double hyphens.
- **lorem-ipsum (4)** — Sentences are random draws from the word list: "Dolor excepteur duis adipiscing aliqua dolore officia ullamco ad enim ipsum non ad." (verified) — not the canonical text any designer expects, and adjacent repeats occur. Fix: cycle the canonical Lorem ipsum paragraph as the base text (truncated/extended to the requested count) instead of random sampling; only vary paragraph breaks.
- **reverse-text (3)** — `t.split("").reverse()` splits surrogate pairs: reversing "a🇮🇳b" yields a string containing lone surrogates `\uddf3` and `\ud83c` in the wrong order (verified codepoints) — the flag is destroyed and the output is not even valid Unicode. Fix: reverse by grapheme cluster (`Intl.Segmenter` granularity "grapheme", fallback `Array.from` for code points — still wrong for flags/ZWJ, so Segmenter is the real fix).
- **remove-extra-spaces (5)** — Regex is `[ \t]+` only: NBSP (U+00A0, the space pasted text actually contains) and other Unicode spaces survive. Fix: use `\s` minus newline, or explicitly include `\u00A0\u2000-\u200A\u202F\u205F\u3000`.
- **strip-html-tags (4)** — `<[^>]+>` eats mathematics and comparisons in plain text ("a < b > c" loses the middle), leaves entities encoded, and turns block boundaries into single spaces inconsistently. Fix: parse with `DOMParser`, take `textContent` with block elements mapped to newlines, then decode entities via a textarea round-trip (the pattern html-entities already uses in tools-dev.js).
- **add-line-numbers (5)** — Remove mode regex `/^\s*\d+\s*[.)\]:|-]\s?/` strips genuine content prefixes ("2024 - Annual report", "3. Next step"). Fix: remove only the exact format the Add mode emits (`^\d+\. `), and label the button "Remove 'N.' numbering".
- **word-frequency (3)** — Cross-cutting defect A, worst manifestation: the count for "constructor" is literally `function Object() { [native code] }11`. Fix: `Map`.
- **duplicate-word-finder (5)** — The doubles regex `\b(\w+)\s+\1\b` is ASCII-only, so doubled Hindi/Hinglish words are invisible; the "most repeated" half re-implements word-frequency. Fix: use the same Unicode tokeniser as word-frequency (`[\p{L}\p{N}']+`) for both halves.
- **smart-quotes-converter (5)** — Converts `–—` → `-` and `…` → `...` in addition to quotes; a user converting quotes for a submission silently loses typographic dashes. Fix: separate checkboxes (quotes / dashes / ellipsis), quotes on by default, others off.
- **whitespace-visualizer (6)** — Verified working for space/tab/NBSP; line breaks themselves are invisible (no ¶), and CR is not shown. Fix: append `¶` before each `\n` and render `\r` as `␍`.
- **repeat-text (5)** — Only newline joining; no separator field, no numbering, no "repeat without separator" mode (the common use: repeating a character/pattern). Fix: separator input (default `\n`) + optional index placeholder.
- **find-and-replace (6)** — No case-insensitive or whole-word toggles; in regex mode `$&`/`$1` replacement semantics are undocumented, so literal users get surprises. Fix: add the two toggles (flags `gi`, `\b` wrap) and a one-line note in regex mode.
- **text-diff (6)** — Line-level LCS only; a one-word change repaints two full lines, and the DP table is O(n·m) memory (10k×10k lines = 100M cells — tab death, no guard). Fix: add word-level diff inside changed line pairs (the LCS is already there) and refuse/warn above ~2,000 lines per side.
- **character-counter (5)** — Headline "Characters" is UTF-16 units; a flag emoji counts 4, a family emoji counts 11+. It does include UTF-8 bytes (good). Fix: report graphemes (Segmenter), code points, and bytes; rename the UTF-16 figure or drop it. Also: this tool plus sentence/line/paragraph/reading-time are five slices of word-counter's stat object — cross-link them as one "Text statistics" family instead of five catalogue entries pretending to be five products.
- **sentence-counter (4)** — Same sentence regex defect as word-counter; "Avg words / sentence" and "Longest sentence" inherit the overcount. Fix with the shared fixed splitter.
- **line-counter (6)** — Correct, but it is one stat block from word-counter wearing its own URL. Keep, but see the family note above.
- **reading-time (6)** — Correct arithmetic (`ceil`); the 130 wpm "speaking" figure is the only differentiator from word-counter's reading-minutes stat. Keep; family note above.
- **paragraph-counter (6)** — Correct; family note above.
- **fancy-text-to-plain (4)** — Reverse map covers only bold/italic/script/small-caps/bubble. Verified: "𝖠𝖡 test" (mathematical sans bold — the style most other generators emit) passes through unchanged, as do fraktur, double-struck and monospace. Fix: build the reverse map from the full Mathematical Alphanumeric Symbols block ranges programmatically (they are contiguous ranges with known exceptions) instead of five hand tables.
- **morse-code (6)** — Encode passes unknown characters through raw, producing mixed garbage ("Héllo" → `.... É .-.. .-.. ---`). Fix: map accented letters to their base letters (NFD strip) and replace truly unknown characters with a visible `<?>` placeholder + note count.
- **caesar-cipher (6)** — Fine within its UI clamp; non-Latin scripts pass through (acceptable for a toy, but the page never says Latin-only). Fix: one honest line in the page copy.
- **markdown-to-html (3) — rebuild** — Verified output for a document with a numbered list, blockquote, code fence and image: `<p>1. one</p>`, `<p>> a quote</p>`, `<p>```</p><p>var x=1;</p>`, `<p>!<a href="a.png">img</a></p>`. It supports headings, `**bold**`, `*italic*`, inline code, links and `-` lists only. Fix: vendor a real parser (marked is MIT and small) or implement the missing block grammar (fences, ordered lists, blockquotes, images, hr, tables); escaping `"` in link hrefs is also missing (attribute breakout in generated HTML).
- **html-to-markdown (4)** — Verified: `<p>Fish &amp; Chips</p>` → `Fish &amp; Chips` (entity never decoded); headings/links use double-quote-only regexes; no code blocks, tables, or nested-list handling. Fix: decode entities first (textarea trick), then convert via DOM walk (turndown-style) instead of chained regexes.
- **extract-urls (5)** — Verified: "https://b.org/y." keeps its trailing full stop; excluding `)` breaks balanced-paren URLs (Wikipedia). Fix: trim trailing `.,;:!?` and allow balanced parentheses (count depth while matching).
- **extract-numbers (4)** — One regex (`-?\d[\d,]*(\.\d+)?`) shreds anything structured: dates, decimals in versions ("1.2.3" → "1.2", "3"), IPs, phone numbers. As an "extractor" it returns fragments without saying so. Fix: offer modes (integers / decimals / all numeric tokens) and exclude date/IP patterns in the default mode.
- **extract-mentions (4)** — Verified: "email me at bob@example.com" yields the mention "@example.com". Fix: require a non-word, non-dot boundary before `@` (negative lookbehind for `[\p{L}\p{N}._%+-]`).
- **extract-phone-numbers (3)** — Verified on "Order 12345678901234 shipped on 2026-01-15, call 9811122222": returns `12345678901234`, `2026-01-15`, and the real number. The regex `(?:\+?\d[\d\s().-]{7,}\d)` accepts almost any long digit run. Fix: validate candidates — strip separators, require 10 digits (or 11–15 with country code), reject date-shaped matches (`\d{4}-\d{2}-\d{2}`), and prefer libphonenumber-style length/prefix rules for IN numbers.
- **camelcase / pascalcase / constant-case converters (5 each)** — One shared `caseWord` behind three URLs, and it lowercases-then-splits on non-alphanumerics, so existing identifier input ("helloWorld", "XMLHttpRequest") is destroyed ("helloworld", "xmlhttprequest"). Fix: pre-split on case boundaries and acronym runs; keep the three pages if SEO demands, but they are one tool.
- **dot-case (4) / path-case (4) converters** — Same clone; the "conversions" themselves are not recognised conventions for prose. Fix: merge into case-converter as extra modes and redirect these two URLs.
- **title-case-converter (5)** — No minor-word list: "the lord of the rings" → "The Lord Of The Rings". Fix: AP-style minor words (a, an, the, and, but, or, of, in, on, at, to…) lowercased unless first/last.
- **sentence-case-converter (5)** — Lowercases everything then capitalises sentence starts: "I work at NASA in Paris" → "I work at nasa in paris". Fix: preserve all-caps tokens (acronyms) during the lowercase pass; disclose the proper-noun limitation in copy.
- **uppercase-converter (4) — remove** and **lowercase-converter (4) — remove** — Single built-in calls with their own pages, already modes of case-converter. Remove the pages, redirect to case-converter.
- **small-caps-text (5)** — Unicode has no small-cap X/Q variants in the set used; x silently stays full lowercase-looking and the tool says nothing. Fix: footnote which letters are approximations.
- **strikethrough-text (3)** — `t.split("")` inserts U+0336 after every UTF-16 code unit, including between surrogate halves: verified codepoints for "a🇮🇳" show `d83c 0336 ddee 0336…` — the flag's regional indicators are struck individually and the pair is corrupted. Fix: iterate graphemes (`Array.from` minimum; Segmenter preferred) and skip combining after spaces.
- **upside-down-text (5)** — Flip map is lowercase-only via `toLowerCase()`, digits 2–9 have no flips and pass through upright inside otherwise-flipped text. Fix: disclose Latin-lowercase scope in copy; map `Ƨ`/`↊`-style digit flips where they exist or strip the pretence for numbers.
- **text-cleaner (5)** — Cross-cutting defect A in its duplicate-lines mode (verified: a "constructor" line is deleted). Otherwise the best of the batch-2 text tools (composable options + presets). Fix: `Set`.
- **markdown-toc-generator (5)** — Verified: two "## Setup" headings both link to `#setup` (GitHub assigns the second `#setup-1` — the TOC link is broken), and "my_heading" → `#myheading` (GitHub keeps underscores). Fix: implement GitHub's slugger faithfully (keep `_`, strip punctuation, dedupe with `-1`, `-2` suffixes) — github-slugger is the reference.
- **markdown-link-extractor (6)** — Counts `![img](…)` as a link and misses reference-style links/footnotes. Fix: exclude `!`-prefixed matches (or list images separately) and resolve `[text][ref]` definitions.

### DATA deep dives

- **json-to-csv (5)** — Verified: `[{"a,b":1,…}]` emits header `a,b,x` — 3 columns for 2 fields, because header keys are joined raw while cells are quoted. A cell containing `\r` is emitted unquoted (the quote test is `/[",\n]/`), producing a phantom row break in Excel. Fix: run header keys through the same `cell()` quoting, and add `\r` to the test.
- **csv-to-json (4)** — Verified triple defect: (1) BOM input → first key is `"\ufeffname"`; (2) `"007"` → number `7` (leading-zero identifiers, PINs, product codes destroyed); (3) header `a,a` → the first column's value is silently overwritten; a 4-cell row under 3 headers silently drops the extra cell. Fix: strip BOM; only convert to Number when the string round-trips (`String(Number(v)) === v`), which keeps "007", "1e5", " 31" as strings; throw or suffix on duplicate headers; pad/truncate ragged rows with a warning count.
- **csv-to-html (6)** — Escaping is correct (rare and welcome). Missing `<thead>/<tbody>` and any handling of ragged rows. Fix: emit thead/tbody and pad short rows.
- **tsv-csv-converter (4)** — TSV→CSV path splits on `\n` then `\t` with no quote awareness (batch2 `csvConvert`), so a TSV field containing a tab or newline is shredded; CSV→TSV silently replaces tab characters inside data with spaces. Fix: route through the b3 parser with delimiter `\t` and quote fields containing the target delimiter instead of mutating data.
- **csv-delimiter-converter (2) — rebuild** — Verified: input `a;"b;c"` (semicolon→comma) returns `a,"""b","c"""` — the quoted field is split at its internal semicolon and each fragment is quoted as if it were a field. This is data corruption in the tool whose only job is not to corrupt data. Root cause: the non-comma branch of `csvConvert` does `line.split(from)`. Fix: parse with the real CSV parser parameterised by source delimiter (the b3 `parseCSV(text, delimiter)` already supports exactly this), then re-emit with `stringifyCSV`.
- **duplicate-row-finder (4)** — Cross-cutting defect A; worse, the note actively misreports ("1 duplicate row(s) removed" for a file with no duplicates). Fix: `Set`.
- **csv-analyzer (5)** — Verified: column `v` with values `" "` (a space) and `5` reports "numeric, count 2, min 0, max 5, mean 2.5" — `Number(" ")` is 0 and the empty-check only excludes `""`. Fix: trim before the empty/numeric tests; treat whitespace-only as empty.
- **standard-deviation-calculator (5)** — A re-skin of statistics-calculator's `D.stats`. For n=1 it prints "Sample std dev: 0.0000", which is mathematically undefined (division by n−1). Fix: print "— (needs 2+ values)" for the sample figure when n<2.
- **percentile-calculator (5)** — Despite the name there is no percentile input: it prints Q1/median/Q3/P90 from the same `D.stats`. Fix: add a percentile field (0–100) using the existing linear-interpolation `pct()` helper — five lines of code.
- **csv-to-sql (4)** — Type sniffing is `isNaN(Number(c))`: "007" is emitted bare (SQL reads it as 7, or an invalid octal-looking literal), a whitespace-only cell is neither NaN nor `""` so it emits a literal space → `VALUES ( )` syntax error; header names are interpolated unquoted, so a header with a space breaks every INSERT; the table name is hard-coded `my_table` with no UI field in the logic path. Fix: table-name input, quote identifiers, emit `NULL` for empty (option), and use the round-trip rule for numbers.
- **sql-in-clause (5)** — Same numeric sniffing ("007" → 007). Fix: round-trip rule + optional dedupe toggle.
- **mock-data-generator (4)** — The catalogue promises a generator; the implementation is one fixed schema (id/name/email/city/age) drawn from 10 first names × 8 last names = 80 identities, so a 200-row run is mostly duplicates, emails included. No column choice, no CSV output, no seed, `Math.random` only. Fix: add field-type rows (name, email, city, age, phone, company, date), CSV+JSON output, and unique-email enforcement — or rename it "Sample user data".
- **csv-studio (6)** — Genuinely useful grid editor. Defects: BOM survives into the header cell; JSON export via `rowsToObjects` silently overwrites duplicate headers; rendering 10k rows as 10k `<input>` elements will freeze the tab with no warning or cap. Fix: strip BOM on parse, suffix duplicate headers, cap/warn above ~2,000 rows.
- **csv-charts (5)** — `num(r[col]) || 0` turns every non-numeric cell into a 0 bar with no indication; the bar-drawing branch for negative values contains two overlapping fillRect paths with contradictory geometry; x labels are hard-truncated to 10 characters. Fix: skip (and count) non-numeric rows in the note, draw bars from a zero baseline with one code path, rotate labels instead of truncating.
- **column-splitter (5)** — Verified ragged output: splitting "Asha Rao"/"Madonna" yields rows of 3 and 2 cells under a 3-column header. Fix: pad all rows to the maximum split width with empty cells.
- **column-merger (5)** — `mergeColumns` returns `[merged].concat(rest)`: the merged column jumps to position 1 even if you merged columns 3 and 4. Fix: insert the merged column at the position of the first merged index.
- **sort-filter-data (5)** — Verified: text sort gives item1, item10, item2 (no natural ordering); numeric-column detection uses `parseFloat`, so "10px" and "10 Downing St" make a column "numeric" and sort by prefix. Fix: `localeCompare(..., {numeric:true})` for text, and strict full-string numeric test (`/^-?\d+(\.\d+)?$/`) for detection.
- **json-viewer (6)** — Works, but builds the full DOM tree eagerly; a 5 MB JSON will hang the page. Fix: lazy-expand (render children on first open) — the `<details>` structure already supports it.
- **csv-validator (5)** — Its quote check is a whole-file parity scan: a quote opened in row 2 and closed in row 5 balances out and validates, while the actual parser produces garbage rows; an empty file is "Valid, 0 columns". Fix: validate with the real parser in a strict mode that errors on unterminated quotes and reports the row where the quote opened.
- **csv-formatter (6)** — Align mode pads cells based on the *unquoted* string length, so any cell that gains quotes is misaligned by 2. Fix: pad after quoting, based on the emitted cell length.
- **survey-data-cleaner (4)** — Cross-cutting defect A with the worst blast radius (verified 4 rows in → 0 out, report calmly claims "Duplicate IDs removed: 4"). The rest of the tool (snake_case headers with dedupe suffixes, Yes/No and Likert maps via `hasOwnProperty` — ironically the safe pattern, used in one place but not the other) is well made. Fix: `seenIds` → `Object.create(null)` or `Set`.
- **random-sample-picker (5)** — Verified: `fromText("Roll,Name\nS01,Asha\n…")` returns `["Roll","S01","S02"]` — the header is a sampling candidate. Also the catalogue says "fair random sample" while the implementation is a seeded mulberry32 (default seed 42 in the UI): reproducible is a *feature* for audit sampling, but then the copy should say "reproducible", not "fair random". Fix: skip a detected header row (first row whose cells match the header heuristic used elsewhere: non-numeric when the rest are IDs), and align copy.
- **roll-number-list-generator (6)** — Verified: start −3 with padding 3 → "0-3", "0-2", "0-1" (zero-padding applied to the minus sign's string). Fix: reject negative starts, or pad the absolute value and re-attach the sign. Catalogue/logic mismatch (500 vs 5000) — fix the catalogue.
- **attendance-register-formatter (7)** — Keep-tier, one nit: a student whose sessions are all blank gets "0%" rather than "no sessions recorded", which reads as failure. Fix: show "—" when sessions = 0.
- **observation-table-generator (6)** — Correct but the thinnest tool in the category: a blank grid. Keep; consider merging with lab-reading-table-maker into one "Lab tables" tool.
- **excel-to-pdf (5)** — `cleanForPdf` replaces every non-Latin-1 character with "?" — for this site's Indian audience that means ₹ amounts and Hindi names become question marks in the PDF; wide sheets are squeezed onto portrait A4 with cells truncated to "…". The page note honestly discloses truncation and missing styling. Fix: embed a Unicode font (pdf-lib supports TTF embedding; a subset of Noto Sans would do) or at minimum map ₹ → "Rs." (the resume-builder already does exactly this — reuse it), and switch to landscape when columns > 6.
- **excel-to-csv (5) / excel-to-html (5) / excel-to-json (5)** — All three ride on the hand-rolled `parseXlsx` in tools-b15-docs.js, which never reads `styles.xml`. Verified against an openpyxl fixture: a date cell exports as **45672** (the raw serial), a percent as **0.85**, the integer 123456789012345678 as **123456789012345700** (float precision loss), and a deliberately blank row vanishes, shifting subsequent rows up. Formula handling is honest (cached values, disclosed). Fix: parse `xl/styles.xml` numFmts and convert serials for date formats (epoch 1899-12-30, with the 1900 leap-bug compensation), format percents, keep integers beyond 2^53 as strings, and use each `<row r="…">` index to preserve blank rows.
- **csv-to-excel (6)** — The output is a real xlsx (verified: openpyxl reads it back; formula-looking strings are stored as inline strings, so no formula injection — good). But the "treat numbers as numbers" checkbox is checked by default and its regex converts "007" → 7 (verified in the round-trip). Fix: default the checkbox off, or use the round-trip rule so zero-padded values stay text.

### SECURITY deep dives

- **password-generator (6)** — RNG is `crypto.getRandomValues` (good), and ambiguous characters (l, I, O, 0, 1) are excluded (good, though undisclosed). Two defects: (1) characters are drawn from the union pool with no per-class guarantee — verified **285 of 300** generated length-4 passwords (all four classes selected) were missing at least one selected class; at the default length 16 the failure rate is lower but non-zero, and a user who ticks "symbols" can receive a password with none. (2) `arr[i] % chars.length` modulo bias — negligible at 2^32, so this is a footnote, not the headline. Fix: guarantee one character per selected class, then fill and shuffle (Fisher–Yates with CSPRNG); use rejection sampling to remove the bias entirely.
- **password-strength (2) — rebuild** — The meter is `length × log2(pool)` and nothing else. Verified: `aaaaaaaaaaaa` → **entropy 56, label "Fair", crack time "83 days"**; `Password1!` → **"Strong, 234 years"**; `aaaa1111aaaa1111` → "Strong, millions of years". Every one of those falls instantly to a dictionary/rule attack. There is no dictionary check, no repeat/sequence detection, no keyboard-pattern detection — the three things a strength meter exists for. The crack-time also assumes one unnamed attack speed (10^10/s) with no hash context. Fix: vendor zxcvbn (MIT, the industry reference) or implement its core checks (dictionary + repeats + sequences + dates) and report the *minimum* of pattern-entropy and pool-entropy; never print a crack time without naming the scenario.
- **file-encryption (7)** — The cryptography is right: AES-256-GCM, PBKDF2-SHA256 at 150k iterations, random 16-byte salt + 12-byte IV, and tampering is rejected (verified: flipping a ciphertext byte fails decryption; wrong password fails). The failures are at the edges: the UI accepts any password of **4+ characters** with no strength warning — a 4-character password makes the strong KDF theatre — and the magic check reads only 3 of the 4 header bytes (verified: corrupting the version byte still decrypts, so a future format change has no working version gate). Fix: minimum 8 characters plus a strength hint (reuse a fixed password-strength), check all 4 magic bytes.
- **passphrase-generator (2) — rebuild** — The wordlist is a hard-coded array of **50 words** (verified by sampling: 50 distinct words). Entropy per word = log2(50) ≈ 5.64 bits; the UI default of 5 words ≈ **28.2 bits** — brute-forceable offline in minutes-to-hours, and the page prints no entropy figure, so users cannot tell. A Diceware/EFF list has 7,776 words (12.9 bits/word): the same 5 words would give ~64 bits. The RNG itself (`randInt` via 2 random bytes mod 50) is fine. Fix: ship the EFF large wordlist (or a 2,048+ word list), default to 6 words, and print the entropy (words × log2(list size)) next to every generated passphrase.
- **random-string-generator (6)** — CSPRNG bytes mod 62: indices 0–7 are ~1.6% over-represented (256 = 4×62 + 8). Immaterial for tokens, but a security-labelled tool should rejection-sample. The bigger gap is product: charset is fixed alphanumeric — no symbols, no hex/base64 modes, which are what developers actually generate. Fix: rejection sampling + charset presets (hex, base64url, full).
- **totp-generator (6)** — Verified correct against RFC 6238 (t=59s → 287082; t=1111111109s → 081804; t=1234567890s → 005924 — all match the RFC's 8-digit vectors truncated to 6). Gaps: digits are hard-coded to 6 and hash to SHA-1, so services issuing 8-digit or SHA-256 secrets produce wrong codes with no explanation; the code is only computed on button click with a static "valid for about N seconds" line — it can expire while the user reads it. Fix: digits selector (6/7/8), algorithm selector, and a live countdown that recomputes at each window rollover.
- **text-redactor (4)** — Verified by running its exact regex chain: a PAN (`ABCDE1234F`) survives untouched; an Aadhaar number is redacted but labelled **[PHONE]**; a 16-digit order number with no valid Luhn checksum is labelled **[CARD]** (false certainty); dates survive (good). A user who redacts a document with this and shares it still leaks their PAN — the most common Indian ID in documents. Fix: add PAN (`[A-Z]{5}[0-9]{4}[A-Z]`), Aadhaar (12 digits, labelled [AADHAAR]), and IFSC patterns; add a Luhn check before labelling anything [CARD]; show per-type counts so the user can sanity-check what was caught.
- **rsa-key-generator (5)** — It calls the same `keyPairUi` as key-pair-generator with the algorithm list restricted to RSA. Two URLs, one tool, zero additional capability. Fix: keep one page (key-pair-generator already offers all three RSA sizes) and redirect.
- **key-pair-generator (7)** — Keep-tier nit worth fixing: RSA keys are generated as RSA-OAEP (encrypt/decrypt usages). A user who generates an "RSA key pair" to sign JWTs or code gets a key whose WebCrypto usages don't include signing, with no note. Fix: offer RSA-PSS / RSASSA-PKCS1-v1_5 variants, or label the RSA options "for encryption".
- **ssh-key-generator (7)** — Keep-tier nit: `opensshPrivatePem` computes `padLen = (8 - (block.length % 8)) % 8`, which is 0 when the block is already 8-aligned; the OpenSSH private format expects 1–8 bytes of padding (bytes valued 1,2,3…), and strict parsers can reject a 0-length pad. Fix: `padLen = 8 - (block.length % 8)` (i.e. 8 when aligned).
- **md5-hash (7)** — Keep-tier, with an honesty note: the implementation is hand-rolled (normally an automatic red flag), but it was verified byte-exact against node:crypto on 12 inputs including the 55/56/64-byte padding boundaries and Unicode text — it is correct. The page placeholder does say "legacy checksums only"; the catalogue description does not. Fix: add "MD5 is not safe for security purposes" to the catalogue description.

### SOCIAL deep dives

- **social-characters (4)** — The counter is `input.value.length` for all ten platforms. For X this is wrong in both directions: X counts URLs as 23 characters regardless of length, and CJK/emoji as 2 (weighted max 280). A user can be told "fits" for a post X rejects, and "over" for a post that fits. Several listed limits are also stale-prone with no as-of note. Fix: implement X's twitter-text weighting (ranges + URL length 23) for the X row, grapheme counts for the others, and date the limits table.
- **caption-formatter (5)** — The replacement `/\n\s*\n/g → "\n⠀\n"` collapses any run of blank lines to exactly one filler line (multi-paragraph spacing is lost), and `\s*` also eats spaces at line starts. The code comment claims the filler is U+3164 HANGUL FILLER; the literal inserted is U+2800 BRAILLE BLANK — it works on Instagram today, but the comment/copy mismatch shows the mechanism isn't understood by its own code. Fix: replace each blank line individually (`/^\s*$/gm → "⠀"`), preserving count.
- **hashtag-formatter (4)** — Verified: "हिंदी travel" → `"# #travel"` — a bare `#` is emitted for any word whose characters are stripped by `[^A-Za-z0-9_]`; and the CamelCase step is dead code for hyphens because hyphens are stripped *before* the camel regex runs ("well-known" → "#wellknown", while "well_known" works). It also strips `#` semantics for non-Latin hashtags that Instagram fully supports. Fix: use Unicode property classes (`\p{L}\p{N}_`) for the keep-set, skip words that become empty, and camelise on the original separators before stripping.
- **thread-splitter (3) — fix (borderline rebuild)** — Verified: input beginning with a 300-character word produces posts `" (1/3)"` (an **empty first post**), then a **306-character** post — the splitter neither splits long words nor notices it has exceeded its own limit. Separately, it measures length in UTF-16 units: 200 CJK characters become one 206-unit post that X weighs as ~406/280 and rejects. The suffix budget also uses the length of `" (1/1)"` for every post. Fix: hard-split words longer than the limit, compute the suffix with the final total (` (n/total)` two-pass), and use X weighted length (see social-characters fix — share the implementation).
- **linkedin-text-formatter (4)** — A two-button clone of fancy-bold/fancy-italic with zero disclosure that Unicode mathematical bold (a) is not searchable/indexable on LinkedIn, (b) is read letter-by-letter or skipped by screen readers, and (c) often renders as boxes on older devices. A flagship equivalent warns about all three. Fix: add the warning copy and a "plain" preview; keep the tool.
- **social-image-maker (5)** — It is a dropdown that re-mounts the identical `makerTool` used by the nine platform pages: ten catalogue entries, one engine, headline + sub-text + three colour inputs of customisation. Fix: keep the aggregator, fold the nine clones into it as presets, and redirect their URLs here.
- **instagram-post-maker / instagram-story-maker / x-twitter-post-image / linkedin-post-image / open-graph-image-maker (5 each)** — Preset clones of the one canvas engine. Shared engine defects: headlines are silently cut at 4 lines (`lines.slice(0, 4)`), a single word wider than the canvas overflows invisibly, and there is no text outline/shadow option — over a photo the only legibility aid is a flat 45% dark overlay. Fix (once, in the engine): shrink-to-fit font sizing instead of truncation, optional stroke, and per-platform occlusion guides for story format.
- **x-twitter-header-image (5) / linkedin-banner-maker (5)** — For these two sizes the code explicitly disables the safe-zone overlay (`safeZone: cfg[5] && … !== "x-header" && !== "linkedin-banner"`), leaving only a text tip about the profile-picture corner — the two formats where the overlap actually eats content get no visual guide. Fix: draw the profile-picture exclusion circle (bottom-left, platform-accurate diameter) on the preview, as the YouTube banner does for its safe area.
- **youtube-thumbnail-maker (5)** — Font size is hard-coded 120px regardless of headline length (long titles truncate at 4 lines, short ones look lost), and there is no face-safe or duration-badge corner guidance. Fix: auto-fit font to fill ~80% width, reserve the bottom-right corner in the preview guide.
- **youtube-banner-maker (4)** — The safe-area guide is drawn at 42% × 36% of the canvas; YouTube's actual TV safe area is 1235×338 px on a 2560×1440 canvas ≈ 48% × 23% — the guide is the wrong shape, so text placed "inside" it can still be cropped vertically on mobile and horizontally on TV. Worse, the headline itself is drawn left-aligned at 7% padding starting at y=38% — outside the safe area on every device class. Fix: correct the safe-area rectangle (1235×338, centred) and lay the headline/sub-text out *inside* it for this format.
- **profile-picture-maker (6)** — Works, but crop is centre-only (zoom slider, no pan — a face at the edge can't be centred), and the Download button happily exports the "Drop a photo" placeholder canvas if no photo was added. Fix: drag-to-pan offsets; disable download until an image is loaded.
- **science-fair-poster-maker (6)** — The catalogue calls it "print-ready"; the A4 render is 1240×1754 = 150 dpi, visibly soft in print. Fix: render A4 at 2480×3508 like the (genuinely 300-dpi) name-tag/label tools, or drop "print-ready" from the copy.
- **motivational-quote-image-maker (5)** — Functionally quote-poster-maker with a square canvas and different defaults. Fix: merge into quote-poster-maker as a size preset.

### CAREER deep dives

- **ats-checker (4)** — Three verified failures of signal: (1) a "resume" consisting of nothing but the words `python sql kubernetes docker` repeated scores **80/100**; (2) the JD word **"looking"** is reported as a *missing keyword* the user should add (the stopword list is too small and frequency-ranked, so JD boilerplate becomes "keywords"); (3) phrase blindness — a resume saying "machine tools and learning curves" is credited with the JD's "machine learning" (verified matched: machine, learning). There is also no stemming ("develop" ≠ "development"), no synonym handling (JS ≠ JavaScript), and no section/formatting checks — i.e. none of what real ATS screening or a flagship checker (Jobscan-style) does beyond unigram overlap. The UI does print one honest line ("Only add missing keywords where they honestly describe your experience") — the only thing keeping this at 4. Fix: extract JD bigrams/trigrams and require phrase matches for multi-word skills; expand the stopword list with hiring boilerplate (looking, required, experience, work, team… — several are already there, "looking" is not); add Porter stemming; label the output "keyword overlap", not an ATS score.
- **resume-bullet-scorer (3) — rebuild** — Scoring is: +40 if the lowercased bullet *contains as a substring* any of 20 verbs, +40 if it contains any digit, +20 if 40–160 chars. Verified: **"Handled calls and filled forms daily in 2023" → "Score: 100/100 — strong bullet"**. It earns verb credit because "hand**led**" and "fil**led**" contain the verb "led"; the digit is a year, not a result. A scorer that awards a perfect score to a duty-listing with no achievement is worse than no scorer — it teaches bad bullets. Fix: match verbs as whole words at the *start* of the bullet (`/^(built|led|…)\b/`), require the number to look like a metric (%, ₹/$, ×, or number+unit — not a 4-digit year), and check for a result clause; cap the score when any pillar is missing.
- **cover-letter-audit (5)** — Checks: word count vs "250–400 ideal", 8 hard-coded clichés, and I/we pronoun counts. It never checks for the things that make cover letters fail: no salutation, no company or role name, no quantified achievement, no closing. Fix: add those four structural checks (all are simple, honest heuristics) and cite the length band as a rule of thumb.

---

## 3. Category averages, worst tools, filler clusters

| Category | Average |
|---|---|
| text | 5.10 |
| data | 5.66 |
| security | 6.06 |
| social | 5.26 |
| career | 5.50 |
| **All 153** | **5.41** |

### 10 worst tools (ranked)

1. **password-strength (2)** — tells users "aaaaaaaaaaaa" is "Fair" and "Password1!" is "Strong · 234 years". Dangerous.
2. **passphrase-generator (2)** — 50-word list; default passphrase ≈ 28 bits. Dangerous.
3. **csv-delimiter-converter (2)** — corrupts quoted fields, its one job.
4. **reverse-text (3)** — destroys emoji/flags, emits invalid Unicode.
5. **word-frequency (3)** — "constructor" counted as `function Object() { [native code] }11`.
6. **strikethrough-text (3)** — corrupts emoji by striking between surrogate halves.
7. **markdown-to-html (3)** — lists, quotes, code blocks, images all broken.
8. **thread-splitter (3)** — empty first posts and 306-char "280-char" posts; wrong counting for CJK.
9. **resume-bullet-scorer (3)** — awards 100/100 to a content-free bullet via substring accidents.
10. **extract-phone-numbers (3)** — returns order numbers and calendar dates as phone numbers.

### Filler clusters (preset clones counted as separate tools)

- **Case clones — 10 pages, 1 function:** case-converter + camelcase / pascalcase / constant / dot / path / title / sentence / uppercase / lowercase converters.
- **Counter slices — 6 pages, 1 stat object:** word-counter + character / sentence / line / paragraph counters + reading-time.
- **Extractor clones — 6 pages, 1 regex each:** extract-urls / emails / numbers / hashtags / mentions / phone-numbers.
- **Fancy clones — 7 pages, 1 map:** fancy-bold / fancy-italic / cursive / small-caps / bubble / strikethrough / upside-down (+ linkedin-text-formatter re-clones two of them in social).
- **Stats slices — 3 pages, 1 function:** statistics-calculator / standard-deviation-calculator / percentile-calculator all render `D.stats`.
- **Social image presets — 10 pages, 1 canvas engine:** social-image-maker + instagram-post / instagram-story / x-post / x-header / linkedin-post / linkedin-banner / youtube-thumbnail / youtube-banner / open-graph makers. Plus a second engine cloned across the b11 card/poster makers (quote-poster vs motivational-quote-image is the same tool twice).
- **Security near-duplicates:** rsa-key-generator ⊂ key-pair-generator; decrypt-text = encrypt-text's other button; pin / random-string / secret-key are three one-liners over the same CSPRNG.
- **Excel quartet:** excel-to-csv / excel-to-html / excel-to-json / excel-to-pdf share one parser — legitimate reuse, but it means one parser defect (dates) is four product defects.

### SECURITY RED FLAGS (separate list, as ordered)

1. **passphrase-generator — WEAK BY DEFAULT.** 50-word list ⇒ ~5.6 bits/word; the default 5-word passphrase is ≈28 bits, crackable offline in minutes–hours on a GPU. No entropy is displayed. *Fix before any promotion: EFF Diceware list, 6-word default, printed entropy.*
2. **password-strength — FALSE REASSURANCE.** Pure pool-size math labels `aaaaaaaaaaaa` "Fair (83 days)" and `Password1!` "Strong (234 years)". Users will reuse breached passwords believing this meter. *Fix: zxcvbn or equivalent pattern/dictionary checks.*
3. **file-encryption — STRONG CRYPTO, 4-CHARACTER PASSWORDS.** The UI minimum is 4 characters with no warning, silently capping the real security of an otherwise correct AES-256-GCM/PBKDF2 construction.
4. **text-redactor — INCOMPLETE REDACTION SOLD AS DONE.** PAN numbers are not redacted at all; Aadhaar is mislabelled; non-Luhn digit strings are confidently labelled [CARD]. A user sharing a "redacted" document can still leak their PAN.
5. **password-generator — CLASS GUARANTEE MISSING.** At short lengths, most generated passwords omit at least one user-selected character class (285/300 at length 4).
6. **PBKDF2 iteration count is dated (not a vulnerability today).** encrypt-text/decrypt-text/file-encryption use 150,000 iterations of PBKDF2-SHA256; current OWASP guidance is 600,000. Worth raising while touching the code.
7. **totp-generator — silent wrong codes.** 8-digit / SHA-256 secrets produce plausible-looking but wrong codes with no warning; a user locked out of an account will blame the service.

**Explicitly NOT red flags (verified, credit where due):** the AES-256-GCM file and text encryption are textbook-correct (random salt+IV, authenticated, wrong-password and tamper attempts rejected — tested); the hand-rolled MD5 is byte-exact against node:crypto including padding boundaries (and its UI calls it legacy-only); TOTP matches RFC 6238 vectors; password/passphrase/PIN/secret-key generation all use `crypto.getRandomValues` — **no `Math.random` in any security tool**; the SSH generator produces genuine OpenSSH-format keys; EXIF stripping was verified byte-level on a synthetic JPEG. No tool in any category makes "military-grade"-style claims; the copy failures are the two scoring tools above, not adjectives.

---

## Appendix — harness evidence index (all reproducible via TK.tools[id].logic)

- word-counter sentence/emoji probes; dedupe & word-frequency & duplicate-row & survey prototype probes; reverse-text & strikethrough codepoint dumps; slug transliteration; extract-mentions/phones false positives; markdown-to-html feature matrix input; TOC duplicate/underscore anchors; csv-to-json BOM/007/dup-header/ragged probes; json-to-csv comma-key + CR-cell probes; csvConvert quoted-semicolon destruction; csv-analyzer whitespace-zero; column-splitter raggedness; sort-filter natural order; random-sample header inclusion; roll-generator negative padding; MD5 × 12 vs node:crypto; password-generator class-miss rate (300 samples); password-strength × 3 known-weak inputs; passphrase wordlist census (400 samples → 50 words); TOTP × 3 RFC vectors; file-encryption tamper + magic-byte probes; encrypt-text roundtrip/wrong-password; EXIF strip on synthetic JPEG; thread-splitter long-word + CJK probes; hashtag Hindi/hyphen probes; ATS stuffing/phrase/stopword probes; bullet-scorer 100/100 probe; work-experience overlap probe; openpyxl fixture → parseXlsx (dates/percent/precision/blank-row); csv-to-excel output re-read by openpyxl ("007"→7, formula strings stored safely as text).
