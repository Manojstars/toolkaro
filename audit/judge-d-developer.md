# Judge D — Developer Category Audit (157 tools)

**Method.** Every tool's registered logic (`TK.tools[id].logic`) was loaded in jsdom via the smoke-test harness pattern and hammered with ~190 ground-truth probes: hashes vs `node:crypto`, JWT sign/verify interop vs Node HMAC, RFC 4648 base32 vectors, Playfair/Vigenère/Rail-Fence published test vectors, subnet/CIDR maths vs hand-computed answers, IEEE-754 bit patterns, WCAG ratios, formatter outputs re-parsed for validity, plus adversarial inputs (string literals in SQL/CSS, CDATA, `<pre>`, unicode/emoji, >2^53 integers, invalid fields). The 10 render-only tools (url-encoder, regex-tester, json-minifier, json-escape, json-diff, regex-extractor, git-branch-generator, gitignore-generator, http-status-reference, mime-type-lookup) were audited from their render closures in source. No project sources were edited; the full smoke suite was not run.

**Category average: 6.06 / 10.** Verdicts: keep 72 · fix 70 · rebuild 8 · remove 7.

This category is NOT uniform slop. The CS-lab batch (complements, IEEE-754, normal forms, ciphers, subnet practice) is genuinely good — several tools verified bit-exact against ground truth. The rot is concentrated in (1) the regex-based formatters, which corrupt user data, (2) the cron tool, (3) triplicated encoder tools, and (4) reference tables with 18–25 entries pretending to be references.

## ⚠ Tools producing outright WRONG output (top priority)

| Tool | Wrong output |
|---|---|
| sql-formatter | Rewrites SQL string literals: `'a, from b'` → `'a,\nFROM b'` (literal value changed, keyword uppercased inside quotes). Minify strips `--…` inside string literals. |
| css-minifier-formatter | `a::after{content:" } ; "}` → `a::after{content:"};"}` — string content destroyed. |
| html-minifier | `<pre>line1\n  indented   spaces</pre>` → `<pre>line1 indented spaces</pre>`; `title="a  b"` → `title="a b"`. |
| base-converter | `9007199254740993` dec→hex gives `20000000000000` (correct: `20000000000001`); `"128"` base-2 → `"1"`; `"10.5"` dec→bin → `"1010"` (fraction silently dropped). |
| xml-formatter | CDATA content altered: `<![CDATA[x < y]]>` gains a newline + indent inside the CDATA section. |
| json-to-sql-insert | Nested object value becomes the literal text `[object Object]` in the generated SQL. |
| cron-explainer | Next runs = `[]` (silently) for `0 0 1 * 1` and `2-10/3 * * * *`; invalid `99 25 32 13 8` and `JAN`/`MON` names accepted with nonsense summaries. |
| bit-shift-calculator | At 32-bit width, `1 << 31` returns bit string `"-10000000000000000000000000000000"` — a minus sign inside the bits. |
| git-command-generator | Emits `git checkout -b my branch; rm -rf /` verbatim and `git commit -m "… $HOME \`rm\`"` while claiming quotes are "escaped automatically" — `$`/backticks are not escaped; pasted commands can execute. |
| json-to-typescript | `{"b":[1,"s"]}` → `b: number[]` (wrong); nested objects → `Record<string, unknown>` (structure thrown away). |
| tailwind-color-scale | Base `#808080` → 500 step is `#8A7676`, not the base colour; white base produces a warm-grey scale. |
| ai-token-counter | 12 Chinese characters → "3 tokens" (real tokenisers: ~12–20). Undercount of 4–6× presented as a point estimate. |
| yaml-json-converter | JSON→YAML round-trip changes types: `"123"` → `123`, `"yes"` → bare `yes`. |
| sql-insert-generator | Text value `007` is emitted as numeric `7`. |
| keyword-density-checker | A 2-word phrase occurring once in a 4-word text is reported as 50% density. |

## Full scores

| id | score | verdict | reason |
|---|---|---|---|
| json-formatter | 7 | keep | Correct; errors are raw V8 messages with no caret/context help |
| base64-tool | 7 | keep | Unicode-correct encode/decode; invalid input throws raw atob error |
| url-encoder | 6 | fix | Render-only one-liners over encodeURIComponent; third copy of same feature |
| uuid-generator | 8 | keep | Correct v4 (verified format + 1000 unique) |
| hash-generator | 8 | keep | SHA-1/256/384/512 match node:crypto known answers exactly |
| jwt-decoder | 8 | keep | Decodes unicode payloads correctly; exp note in UI |
| regex-tester | 6 | fix | Works, but highlight regex runs over HTML-escaped text; no capture groups shown |
| timestamp-converter | 7 | keep | Sec/ms heuristic correct incl. negatives; no µs/ns support |
| base-converter | 3 | rebuild | WRONG: parseInt loses precision >2^53, silently truncates invalid digits and fractions |
| html-entities | 6 | fix | Encode correct; one of three duplicate HTML entity tools |
| json-minifier | 6 | fix | Correct one-liner; duplicate of json-formatter's Minify action |
| json-sort-keys | 7 | keep | Recursive sort verified |
| json-flatten | 6 | fix | Works, but keys containing dots collide and values are silently lost |
| json-escape | 5 | fix | Unescape wraps raw text in quotes — breaks on embedded quotes/newlines |
| json-to-typescript | 4 | rebuild | Nested objects degrade to Record<string, unknown>; mixed arrays typed as first element only |
| json-schema-generator | 5 | fix | Mixed-type arrays get first element's schema — schema rejects its own source data |
| json-diff | 6 | fix | Flatten-based path diff works; no type/array-order nuance, render-only |
| hex-text-converter | 7 | keep | UTF-8 hex encode verified |
| base32-tool | 6 | fix | RFC 4648 vectors pass; decode silently drops invalid characters |
| ascii-code-converter | 6 | fix | Actually code points, not ASCII; decode throws raw RangeError text |
| unicode-escape-converter | 7 | keep | Surrogate-pair decode and \u{...} encode verified |
| unicode-code-points | 7 | keep | Correct code point listing |
| sql-formatter | 3 | rebuild | WRONG: rewrites string literals (commas/keywords inside quotes); minify strips -- inside strings |
| xml-formatter | 4 | rebuild | CDATA content altered by inserted newline/indent; mixed content mangled |
| css-minifier-formatter | 3 | rebuild | WRONG: corrupts content strings containing braces/semicolons; 'Format' is minify + naive split |
| html-minifier | 3 | rebuild | WRONG: destroys <pre> whitespace and collapses spaces inside attribute values |
| yaml-json-converter | 5 | fix | JSON→YAML changes types on round-trip ('123'→123, 'yes' unquoted); parser is a subset |
| cron-explainer | 3 | rebuild | Next-runs silently [] for DOM+DOW combos and step-ranges; invalid fields (99, JAN) accepted |
| chmod-calculator | 6 | fix | Correct for 3-digit; rejects 4-digit setuid modes, no symbolic→octal direction |
| subnet-calculator | 8 | keep | Verified /0, /24, /31, /32 and host-bit inputs against ground truth |
| nanoid-generator | 7 | keep | Correct alphabet/length; uniform (256 divisible by 64) |
| semver-tool | 5 | fix | Accepts invalid 01.2.3; parse+bump only — no compare/satisfies |
| url-parser | 6 | fix | Duplicate query params silently overwritten; userinfo not reported |
| url-cleaner | 6 | fix | Strips main trackers; misses ttclid/twclid/srsltid and other current trackers |
| query-string-tools | 6 | fix | Parse/build work; duplicate keys collapse on build |
| regex-escape | 6 | keep | Correct one-liner escape |
| regex-extractor | 6 | fix | Works with empty-match guard; near-duplicate of regex-tester |
| git-branch-generator | 5 | fix | Always feature/ prefix; non-ASCII text silently dropped from slug |
| gitignore-generator | 4 | fix | Only 9 thin templates; Rust template wrongly ignores Cargo.lock |
| http-status-reference | 4 | fix | Only 18 codes — missing 307/308/418/451/501 and most of the spec |
| mime-type-lookup | 4 | fix | Only 25 extensions; flagship tables have 1,000+ |
| regex-patterns-library | 5 | fix | 24 patterns; IPv4 accepts 999.999.999.999, email/hex patterns naive |
| base64-encoder | 6 | remove | Correct, but exact duplicate of base64-tool's Encode action |
| base64-decoder | 5 | remove | Duplicate of base64-tool; invalid-length input decodes to mojibake instead of erroring |
| url-encoder-tool | 6 | remove | Duplicate of url-encoder and url-decoder-tool pair |
| url-decoder-tool | 5 | remove | Duplicate; decodeURIComponent on '%' throws raw URIError |
| html-encoder-tool | 6 | remove | Duplicate of html-entities encode |
| html-decoder-tool | 6 | remove | Duplicate of html-entities decode (textarea trick works) |
| unix-timestamp-tool | 6 | fix | Duplicate of timestamp-converter; logic rejects the ISO input its own label promises (UI catches it) |
| yaml-formatter-tool | 6 | fix | Honest subset note; overlaps yaml-json-converter; numeric-looking strings handled inconsistently |
| user-agent-inspector | 6 | fix | Major browsers/OS right; Safari engine labelled 'WebKit / Blink family', no bots/versions depth |
| browser-info-tool | 5 | fix | Trivial navigator table; fine but filler-grade |
| keyboard-inspector | 5 | keep | Trivial but does exactly what it promises |
| text-binary-converter | 7 | keep | UTF-8 byte binary round-trip verified, good validation |
| text-octal-converter | 6 | fix | Encode fine; decode of values >255 (e.g. 777) silently wraps to replacement char |
| jsonpath-tester | 7 | keep | $, wildcard, recursive descent and filters all verified; bracket subset documented |
| curl-converter | 7 | keep | Tokenizer handles quotes, -u, multiline; outputs fetch/axios/python |
| curl-generator | 6 | fix | Correct builder; duplicate cluster with curl-converter + 3 sibling generators |
| fetch-code-generator | 6 | fix | Correct builder; same duplicate cluster |
| axios-code-generator | 6 | fix | Correct builder; same duplicate cluster |
| httpie-generator | 6 | fix | Correct builder; JSON body flattened to k=v correctly |
| http-headers-reference | 5 | fix | Only 20 headers — thin for a 'reference' |
| git-command-reference | 5 | fix | Only 20 commands — thin for a 'reference' |
| ascii-table-tool | 7 | keep | Full 0–127 generated correctly |
| conventional-commit-builder | 6 | fix | Correct format incl. BREAKING CHANGE; empty description accepted silently |
| github-url-parser | 6 | fix | Works for blob/tree; /releases and slashy branches silently misreported as null |
| json-to-sql-insert | 4 | rebuild | WRONG: nested objects become '[object Object]' in SQL; later rows' extra columns silently dropped |
| sql-insert-generator | 5 | fix | Type-guessing turns '007' into 7 — destroys leading-zero codes |
| mock-csv-generator | 7 | keep | Seeded deterministic output verified; column types are basic |
| html-formatter-tool | 5 | fix | Splits inline elements onto their own lines, changing rendered spacing; <pre> handled only by luck |
| html-css-js-playground | 5 | fix | srcdoc preview works; no console, fixed small iframe, logic export is a stub that drops the JS |
| css-playground-tool | 5 | fix | Toy: 5 properties on one box; not a playground in any flagship sense |
| javascript-playground-tool | 6 | fix | Captures console.log only; no console.error/warn, return values or async |
| regex-splitter-tool | 5 | fix | One-line String.split wrapper — filler |
| jwt-signer-tool | 8 | keep | HS256 sign/verify interoperates with node:crypto HMAC exactly |
| subnet-splitter-tool | 7 | keep | Split maths verified for 3, 4, 5 subnets |
| ip-range-to-cidr | 8 | keep | Minimal CIDR decomposition verified |
| ipv6-calculator-tool | 7 | fix | Expand/compress/info verified; IPv4-mapped forms (::ffff:1.2.3.4) rejected |
| ip-address-converter | 7 | fix | Conversions verified; fromInteger(-1) silently wraps to 255.255.255.255 |
| code-to-image-tool | 5 | fix | Fixed 880×360 canvas silently clips code past ~13 lines; no syntax highlighting |
| markdown-editor-tool | 5 | fix | Hand-rolled renderer: no tables, no nested lists; link URLs with ')' break |
| markdown-preview-tool | 4 | remove | Same mdRender as markdown-editor-tool minus the editor — pure duplicate |
| ai-token-counter | 4 | fix | English heuristic ok, but CJK undercounted ~4–6× (12 chars → 3 'tokens'); stale per-1K default prices |
| ai-prompt-cleaner | 5 | fix | Essentially whitespace collapsing sold as prompt cleaning/formatting |
| env-validator-tool | 6 | fix | Diff works; quoted values keep their quotes, keys list double-counts duplicates |
| robots-txt-generator | 6 | fix | Sane defaults and honest note; no Sitemap: line, no per-bot paths |
| jsonld-generator | 6 | fix | Valid JSON-LD for basic types; FAQ supports exactly one Q&A, Article lacks mainEntityOfPage |
| meta-tag-previewer | 6 | fix | Previews fine; emits empty og:image tag when no image given |
| svg-to-jsx-converter | 7 | fix | camelCase conversion verified; inline style strings not converted to JSX objects |
| tailwind-color-scale | 5 | fix | 500 step does not equal the base colour for greys (#808080 → #8A7676); white base gets warm-grey scale |
| wcag-contrast-matrix | 8 | keep | Ratios match ground truth (21, 4.48) exactly |
| markdown-table-generator | 6 | fix | Works; cell pipes not escaped, so a|b breaks the table |
| graphql-formatter | 6 | fix | Strings preserved; fields stay on one line ('id name') — shallow formatting |
| har-analyzer-tool | 7 | keep | Totals/slowest/status/domains correct; size −1 clamped; total time is a sum, not wall-clock |
| css-grid-generator | 5 | fix | Only repeat(n, 1fr) + gap — no template areas, minmax or alignment |
| toml-json-converter | 7 | keep | Parse/stringify round-trip verified incl. datetimes and nested tables |
| webp-avif-bandwidth-calculator | 6 | keep | Arithmetic correct; user must supply both sizes, so it estimates nothing itself |
| visual-cron-builder | 6 | fix | Builds only single-value fields (no steps/ranges/lists); summary grammar is awkward |
| text-to-speech-reader | 6 | keep | Real speechSynthesis with voice/rate/pitch and honest unsupported-browser note; miscategorised filler in developer |
| http-tester | 6 | fix | Real fetch with honest CORS copy; header/body building verified; no auth helpers or history |
| binary-to-decimal-converter-cs | 7 | keep | Correct with step explanations and validation |
| decimal-to-binary-converter-cs | 7 | keep | Correct incl. negatives and fractions handling with steps |
| octal-converter | 7 | keep | Octal↔decimal verified (777↔511) with steps |
| hexadecimal-to-decimal-converter-cs | 7 | keep | Correct with steps and validation |
| binary-addition-calculator | 8 | keep | Carry rows and decimal check verified |
| binary-multiplication-calculator | 8 | keep | Partial products verified (101×11=1111) |
| ones-complement-calculator | 8 | keep | Representation and range correct |
| twos-complement-calculator | 8 | keep | −5 in 8 bits = 11111011 verified; overflow rejected with clear message |
| ieee-754-explorer | 8 | keep | 0.1/3.14/−0/denormal/overflow bit patterns all correct |
| bitwise-operation-calculator | 5 | fix | Silently truncates operands to 8 bits — AND of 4294967295 shows only 8 rows |
| bit-shift-calculator | 4 | fix | WRONG at 32-bit width: 1<<31 yields bit string '-1000…0' containing a minus sign |
| boolean-expression-evaluator | 7 | fix | Correct results with steps; lacks -> / <-> that truth-table-generator supports |
| sorting-algorithm-visualiser | 6 | fix | Traces correct; only bubble/selection/insertion and max 12 elements |
| binary-search-visualiser | 7 | keep | Trace correct |
| stack-operation-simulator | 7 | keep | Underflow handled and narrated correctly |
| queue-operation-simulator | 7 | keep | Empty-dequeue handled and narrated correctly |
| linked-list-visualiser | 7 | keep | Insert/delete/search states correct |
| binary-tree-traversal-tool | 7 | keep | All four traversals verified incl. null gaps |
| big-o-cheatsheet-maker | 6 | keep | 7 standard notations with growth numbers; honest scope |
| recursion-trace-worksheet | 7 | keep | Factorial trace verified line by line, with practice mode |
| pseudocode-to-flowchart-outline | 5 | fix | Text outline of a flowchart, not a diagram; school-subset only |
| truth-table-generator | 8 | keep | Implication/iff tables verified correct, precedence documented |
| html-colour-code-picker-cs-lab | 8 | keep | Hex/RGB/HSL/HSV conversions verified (#ff0000 exact) |
| css-unit-converter-cs-lab | 8 | keep | Reference-pixel maths verified (1in=96px=72pt); context sizes exposed and explained |
| keyboard-shortcut-reference-maker | 6 | keep | Template sheet builder; does what it says |
| regex-cheatsheet-maker | 6 | keep | Token picker with examples; does what it says |
| git-command-generator | 4 | fix | Shell injection: branch/message metacharacters pass through while copy claims quotes are 'escaped automatically' ($ and backticks are NOT escaped) |
| linux-command-reference-maker | 6 | keep | 30 commands, honestly described in the catalogue copy |
| sql-query-practice-worksheet | 6 | keep | Fixed dataset with model answers; key-part checking is lenient |
| database-normal-form-checker | 8 | keep | Closures, candidate keys and 1NF/2NF/3NF verdicts verified on partial + transitive cases |
| caesar-cipher-cs-lab | 7 | keep | ROT13 verified, brute-force included |
| vigenere-cipher-tool | 8 | keep | ATTACKATDAWN/LEMON → LXFOPVEFRNHR verified |
| playfair-cipher-tool | 8 | keep | Matches the classic Playfair Example test vector |
| rail-fence-cipher-tool | 8 | keep | 3-rail known answer verified, grid shown |
| ipv4-to-ipv6-format-mapper | 7 | keep | Mapped/compatible/6to4 forms all correct |
| subnet-practice-generator | 8 | keep | subnetInfo verified (/26 exact); seeded practice questions |
| binary-ip-calculator | 8 | keep | Binary network/mask derivation verified |
| mac-address-formatter | 8 | keep | All formats + OUI/multicast/local bits correct, strict validation |
| port-number-reference-finder | 6 | keep | 46 ports, honestly counted in its own description |
| http-status-practice-quiz | 6 | keep | Quiz over the same thin 18-code set as the reference |
| code-indentation-fixer | 5 | fix | Brace-count re-indenter; breaks on braces in strings/comments and non-brace languages |
| variable-name-generator | 6 | fix | All case styles correct; accented letters silently dropped (café → caf) |
| comment-header-generator | 5 | keep | Template banner generator; honest filler |
| code-line-counter | 7 | keep | Total/blank/comment/code counts verified |
| code-readability-scorer | 5 | fix | Gameable heuristics — a one-line function scores 100 'Excellent' |
| flowchart-symbol-reference | 5 | fix | Only 8 symbols; standard set is far larger |
| er-diagram-entity-list-maker | 5 | keep | Produces an entity list, not a diagram — name oversells slightly |
| dfd-level-planner | 5 | keep | Template planner; honest school-lab scope |
| test-case-table-maker | 6 | keep | Numbered TC tables with Markdown/CSV export |
| lab-record-index-maker | 5 | keep | Template index page; honest filler |
| viva-question-practice-maker | 5 | keep | Question bank with model answers; depth varies by topic |
| project-synopsis-outline-maker | 5 | keep | Template outline generator; honest filler |
| project-demo-script-outline-maker | 5 | keep | Timed outline template; honest filler |
| sitemap-generator | 7 | keep | Escapes & in URLs correctly, reports invalid lines |
| keyword-density-checker | 5 | fix | 1-word density right; 2-word 'density' uses a non-standard denominator (1 occurrence in 4 words reported as 50%) |
| meta-tag-generator | 7 | keep | Escapes quotes/markup in titles correctly, full OG/Twitter set |
| seo-page-checker | 6 | fix | Reasonable on-page checks with honest scoring; paste-HTML only |

## Deep dives — every tool scoring ≤ 6, plus every fix/rebuild/remove

### Rebuilds and wrong-output tools

**base-converter (3, rebuild).** Logic is `parseInt(v, from).toString(to)`. Evidence: `("9007199254740993",10,16)` → `"20000000000000"` (correct `20000000000001` — float precision loss); `("128",2,10)` → `"1"` (parseInt stops at the invalid digit `8` and reports success); `("10.5",10,2)` → `"1010"` (fraction silently dropped). Fix: reimplement on `BigInt` with a digit-validation regex per base (`/^[0-9a-z]+$/i` after checking each digit < base), reject fractions or implement fractional conversion explicitly, and throw on any invalid digit.

**sql-formatter (3, rebuild).** Regex keyword replacer with no tokeniser. Evidence: input `select * from t where note = 'a, from b'` → output contains `'a,\nFROM b'` — the comma rule inserted a newline and the keyword rule uppercased `from` *inside the string literal*, changing the stored value the query searches for. Minify (`D.sqlMinify`) strips `--[^\n]*` globally, so `'a--b'` truncates the query. Fix: write a small lexer that walks the input tracking single-quote/double-quote/backtick/bracket and comment states, and only applies keyword casing, newlines and comment-stripping outside literals. Until then this tool is dangerous to paste real queries into.

**css-minifier-formatter (3, rebuild).** Minify is five global regexes. Evidence: `a::after{content:" } ; "}` → `a::after{content:"};"}` — the string's contents were treated as CSS syntax. "Format CSS" is `cssMinify(t)` followed by splitting on `{`, `;`, `}` characters, so it inherits the same corruption and produces wrong indentation for nested `@media`/`@supports`. Fix: tokenise respecting `"…"`/`'…'` strings and `/* */` comments (or vendor a real parser such as css-tree via the existing vendor/ mechanism); format from an AST, never from minified text.

**html-minifier (3, rebuild).** Three regexes. Evidence: `<pre>line1\n  indented   spaces</pre>` → `<pre>line1 indented spaces</pre>` (the `\s{2,}` collapse destroys preformatted text — the one place whitespace is content); `<p title="a  b">` → `title="a b"` (attribute value changed). Fix: tokenise tags vs text; skip whitespace collapsing inside `pre`, `textarea`, `script`, `style` and inside quoted attribute values; collapse only inter-tag whitespace and text-node runs outside those elements.

**cron-explainer (3, rebuild).** Evidence: `0 0 1 * 1` (both day fields restricted — a bog-standard schedule) → summary fine but `next: []`, silently empty. `2-10/3 * * * *` → summary `"minute from 2 to 10/3"` and `next: []`. `99 25 32 13 8` → accepted, summary `"minute = 99; hour = 25; …"`, `next: []` — no range validation anywhere. `0 0 * JAN MON` → names not recognised, `next: []`. Only simple `*`, `*/n`, ranges and lists produce next runs (verified correct for `*/15 9-17 * * 1-5` and DOW 7 = Sunday). Fix: (1) validate each field's numeric range and reject with a field-specific message; (2) map JAN–DEC/SUN–SAT names; (3) parse `a-b/n` steps properly; (4) implement POSIX DOM/DOW OR-semantics in the next-run search and never return an empty list silently — throw "couldn't compute next runs for this expression" instead.

**xml-formatter (4, rebuild).** Evidence: `<root a="1"><!-- hi --><br/><![CDATA[x < y]]><kid>t</kid></root>` → CDATA emitted as `<![CDATA[x\n  < y]]>` — the splitter broke inside the CDATA and indented its content, i.e. the formatter *changes the document's text content*. Mixed content is also mangled: `<p>Hello <b>world</b> again</p>` → `<p>Hello\n<b>world\n</b> again\n</p>`. Closing tags land on their own lines at wrong depths (`<item>1\n</item>`). Fix: format from the parsed DOM (it already validates with DOMParser — walk the tree and serialise recursively, treating CDATA/text as opaque, and refuse to reflow mixed-content elements).

**json-to-sql-insert (4, rebuild).** Evidence: `[{"a":null,"b":true,"c":{"x":1}}]` → `VALUES (NULL, 1, '[object Object]')`. Heterogeneous rows: `[{"a":1},{"a":2,"b":3}]` → column `b` silently ignored (columns taken from row 0 only). Table name is interpolated unsanitised. Fix: JSON-stringify object/array values (or reject them with a clear error), union the columns across all rows with NULL fill, validate/quote the table identifier, keep the (correct) `''`-escaping for strings.

**json-to-typescript (4, rebuild).** Evidence: `{"a":{"x":1},"b":[1,"s"],"c":null}` → `a: Record<string, unknown>` (nested structure discarded instead of a nested interface), `b: number[]` (the string element is simply lied about). Flagships (quicktype/json-to-ts) emit named nested interfaces and union types. Fix: recurse into nested objects generating named interfaces (`RootA`), and build union types from *all* array elements (`(number | string)[]`), deduped.

**bit-shift-calculator (4, fix).** Evidence: `logic(1, 31, "left", 32)` → `afterBits: "-10000000000000000000000000000000"`, `decResult: -2147483648`. The shift is done with JS's signed 32-bit `<<` and the result rendered via `toString(2)`, which prepends `-`. Fix: do the shift on the unsigned bit pattern (mask to `bits` width, convert the pattern — never the signed value — to a binary string), and report signed interpretation as a separate labelled field. Note the 8-bit default also makes `bitwise-operation-calculator` (5, fix) misleading: `AND(4294967295, 255)` renders only 8 bit rows with no warning the operand was truncated; add an explicit width selector (8/16/32/64) and refuse operands wider than the width.

**git-command-generator (4, fix — safety).** Evidence: `logic("create-branch", {branch:"my branch; rm -rf /"})` → `git checkout -b my branch; rm -rf /`. `logic("commit", {message:'fix "x" $HOME `rm`'})` → `git commit -m "fix \"x\" $HOME `rm`"` with the explanation "Double quotes inside the message are escaped automatically" — true for `"` only; `$HOME` still expands and the backticks still execute when pasted. Fix: single-quote the message and escape embedded single quotes (`'\''`), or reject/flag shell metacharacters (`$`, backtick, `;`, `|`, `&`, newline) in every free-text field with a visible warning; validate branch names against `git check-ref-format` rules.

**ai-token-counter (4, fix).** Evidence: `estimate("你好世界这是一个测试句子")` (12 chars) → `tokens: 3`; five 🎉 emoji → `tokens: 3`. The chars/4 heuristic with a word-count floor is English-only, yet the result is displayed as a point estimate next to dollar costs. The UI defaults ($0.005/1K in, $0.015/1K out) are GPT-4-era per-1K prices in a per-1M pricing world. Fix: detect CJK/emoji-heavy input and use ~1 token per CJK char (or state "English text only" and refuse to estimate otherwise); show a range, not a point; update default prices to current per-1M figures for the named model families.

**gitignore-generator (4, fix).** Nine checkbox templates of 3–5 lines each (gitignore.io offers 500+ stacks). Worse, the Rust template contains `Cargo.lock` — ignoring it is wrong for applications and contradicts GitHub's official Rust template. Java omits `*.jar`, `.idea/` overlaps, Go omits the binary name pattern. Fix: drop `Cargo.lock` (or annotate "# uncomment for libraries"), expand to at least the ~25 common stacks with templates ported from GitHub's gitignore collection (licence-noted), and add a custom-lines field.

**http-status-reference (4, fix).** Exactly 18 codes hardcoded. Missing everyday codes a developer will search for first: 100, 101, 202, 206, 300, 303, 307, 308, 402, 406, 408, 410, 413, 414, 415, 418, 426, 431, 451, 501, 505, 511. A "reference" that returns "No match" for 308 and 418 is a toy. Fix: ship the full IANA registry (~60 codes) with class filters and a one-line "when you'll see it" per code. The same thinness afflicts **mime-type-lookup (4, fix)** — 25 extensions; add the Apache/IIS mime.types set (1,000+ mappings, public domain data) and filename input ("photo.JPG" currently fails unless the user strips the name themselves — actually it strips a leading dot only). **http-headers-reference (5)** and **git-command-reference (5)** are the same disease at 20 entries each; both are searchable and accurate as far as they go, so the fix is purely additive: 80+ headers with request/response/context columns, 60+ git commands grouped by workflow.

**markdown-preview-tool (4, remove).** Byte-for-byte the same `mdRender` as markdown-editor-tool with the editor removed. There is no reason for both to exist; remove and redirect to the editor. The shared renderer itself (see markdown-editor-tool, 5) has no table support — `# H` + a pipe table renders the table as three `<p>` lines — and link parsing breaks on URLs containing `)`: `[x](javascript:alert(1))` → `<a href="javascript:alert(1">x</a>)`. Fix in the editor: escape/sanitise `javascript:` hrefs, balance parentheses in link destinations, add pipe-table and nested-list support or vendor marked.

### The duplicate clusters (remove/fix)

**base64-encoder (6, remove) / base64-decoder (5, remove).** Exact duplicates of base64-tool's two actions, which is unicode-correct and verified. The standalone decoder is worse than the combined tool: `decode("abc")` returns mojibake instead of reporting invalid length. Remove both, keep base64-tool.
**url-encoder (6) / url-encoder-tool (6, remove) / url-decoder-tool (5, remove).** Three pages for `encodeURIComponent`/`decodeURIComponent`. url-decoder-tool throws a raw `URIError: URI malformed` on a bare `%`. Keep one combined page (url-encoder's four actions are the most complete), remove the other two.
**html-entities (6) / html-encoder-tool (6, remove) / html-decoder-tool (6, remove).** Same triplication. The decoder's textarea trick is legitimate and handles named/numeric entities; keep html-entities (both directions), remove the pair.
**timestamp-converter (7, keep) / unix-timestamp-tool (6, fix).** Same heuristic logic twice. unix-timestamp-tool's label promises "or ISO date" but its logic throws `Enter a numeric timestamp.` on ISO text — the render layer rescues it via `new Date(v)`, so the user-facing path works, but an invalid ISO string then produces that same misleading error. Merge into one tool with seconds/ms/µs explicit unit selector.
**curl-converter (7) vs curl-generator / fetch-code-generator / axios-code-generator / httpie-generator (all 6, fix).** The converter already outputs fetch/axios/python from a parsed curl command; the four generators rebuild the same three outputs from a form. This is one tool wearing five hats. Keep curl-converter + curl-generator (form→curl is the distinct direction), remove or merge the other three.
**markdown-editor-tool (5) / markdown-preview-tool (4, remove)** — see above.
**regex-tester (6) / regex-extractor (6) / regex-splitter-tool (5).** Tester and extractor differ only in output formatting. The tester has a real bug: highlighting runs `TK.esc(text).replace(rx, …)` — the pattern is matched against the *escaped* text, so any pattern touching `<`, `>`, `&` or quotes highlights the wrong spans or none. Fix: build the highlight by walking match indices on the raw text and escaping segment-by-segment; add capture-group display (flagships show groups, indices and a substitution preview — all absent). regex-splitter is `String(text).split(re)` in a trench coat: keep only as an action inside the tester.

### Remaining ≤6 tools — specific defects and fixes

**json-schema-generator (5).** `{"c":[1,"x"]}` → `items: {type: integer}` — the generated schema rejects the very document it was generated from. Fix: union item schemas across all elements; add `format` detection (email/date-time/uri/uuid) to reach flagship parity.
**json-escape (5).** Unescape is `JSON.parse(t.startsWith('"') ? t : '"' + t + '"')` — input `say "hi"` or any text containing a newline throws a raw SyntaxError. Fix: try `JSON.parse` on the raw input; on failure, escape backslashes/quotes/control chars programmatically before wrapping.
**json-flatten (6).** `{"a.b":1, "a":{"b":2}}` flattens to `{"a.b": 2}` — the first value is silently overwritten, and unflatten cannot round-trip dotted keys. Fix: detect collisions and throw/warn, or use an escaped separator.
**yaml-json-converter (5).** Stringify emits scalars unquoted by default: `{c:"123"}` → `c: 123`, `{d:"yes"}` → `d: yes` (a boolean in YAML 1.1). Re-parsing changes types. Fix: quote any string that would re-parse as a non-string (numbers, yes/no/true/false/null/~/dates, strings containing `: ` or leading indicators). The YAML→JSON side is an honest subset parser but shares code with yaml-formatter-tool (6), whose own scalar handling kept `"00123"` quoted yet emitted `1.20` bare — consolidate into one YAML tool.
**semver-tool (5).** `01.2.3` parses happily (semver spec forbids leading zeros). No compare/diff/satisfies-range — the operations developers actually open a semver tool for. Fix: strict regex per spec (no leading zeros), add compare and `^`/`~` range checks.
**url-parser (6).** `?a=1&a=2` → `query: {a: "2"}` — first value silently discarded, no note. `username`/`password`/`search` are not reported. Fix: collect repeated keys into arrays and include userinfo fields.
**url-cleaner (6).** Tracker list is 2021-era: misses `ttclid`, `twclid`, `srsltid`, `epik`, `pp`, `_gl`. Fix: extend the denylist and add an "also strip ref" toggle (currently `ref=` is kept, which is defensible but undisclosed).
**query-string-tools (6).** Build action uses `p.set`, collapsing duplicate keys the parse action just showed you. Fix: `p.append` when a key repeats.
**chmod-calculator (6).** Rejects `4755` outright ("Enter a 3-digit octal mode") — setuid/setgid/sticky modes are exactly the ones people look up. No reverse (symbolic→octal) direction and no interactive permission grid, which is the flagship UX. Fix: accept 3- or 4-digit modes, add the rwx checkbox grid both ways.
**git-branch-generator (5).** Hardcodes `feature/` for everything and deletes non-ASCII letters instead of transliterating. Fix: type selector (feature/fix/hotfix/release), optional ticket field, keep the slug logic.
**regex-patterns-library (5).** IPv4 pattern `\b(?:\d{1,3}\.){3}\d{1,3}\b` blesses `999.999.999.999`; hex-colour pattern ignores 3/4/8-digit forms; email is the usual naive pattern presented without caveats. Fix: use range-checked IPv4 (`25[0-5]|2[0-4]\d|…`), add alternates, and annotate each pattern with what it does *not* catch.
**ascii-code-converter (6).** Misnamed (it emits Unicode code points, e.g. for emoji), and decode of `72 abc` throws V8's raw `Invalid code point NaN`. Fix: validate tokens first and name the offending token; rename or scope to real ASCII with a >127 warning.
**base32-tool (6).** RFC vectors pass (`foobar` ↔ `MZXW6YTBOI======`), but decode of `MZXW6!@#` returns `"foo"` — invalid characters are silently skipped instead of rejected. Fix: validate the cleaned input against the alphabet and throw naming the bad character.
**text-octal-converter (6).** Decode of `777` (511, not a byte) wraps through a byte array and returns the replacement character with no error, while its sibling text-binary-converter validates properly. Fix: reject values >255 per group with the same error style as the binary tool.
**ip-address-converter (7→fix listed for completeness of the wrap bug).** `fromInteger(-1)` → `255.255.255.255` via `>>>0` with no complaint. Fix: range-check 0…4294967295.
**ipv6-calculator-tool (7, fix).** Expand/compress/info all verified, including the single-zero-group rule (correctly *not* compressed to `::`). But `::ffff:192.168.1.1` throws `Bad group: 192.168.1.1` — IPv4-embedded forms are common in logs. Fix: detect a trailing dotted-quad and convert to two hex groups before expanding.
**sql-insert-generator (5).** "Smart" typing converts any numeric-looking string: `007` → `7`, and a phone number `08012345678` would lose its leading zero the same way. Fix: default everything to quoted strings; make numeric detection opt-in per column.
**conventional-commit-builder (6).** Empty description produces `feat: ` — an invalid commit the tool should block. Fix: require description, warn past 72 chars on the header, validate scope characters.
**github-url-parser (6).** `…/releases/tag/v1.0` returns `branch: null, path: null` (silently drops the page type), and `tree/feature/login/…` reports branch `feature`, path `login/…` with no ambiguity note. Fix: recognise issues/pull/releases/actions paths as `page` types; label tree/blob branch as "first segment — ambiguous for slashy branch names".
**env-validator-tool (6).** `B="x # not comment"` parses to the value `"x # not comment"` *including the quotes* — a .env consumer would hand the quotes to the app. The `keys` array also lists duplicates twice while `entries` dedupes, so the UI's "N keys parsed" can disagree with the entry count. Fix: strip matching surrounding quotes (handling `#` inside them correctly, which it already does by accident), and report unique-key count plus duplicate count separately.
**user-agent-inspector (6).** Correct on mainstream strings (Chrome/Android, Safari/macOS verified), but Safari's engine is reported as "WebKit / Blink family" (Blink is Chromium's fork — Safari is WebKit, full stop) and there is no bot/client-hints handling. Fix the engine strings per browser.
**browser-info-tool (5).** A static `navigator` dump in a table. Not wrong, just filler — every field is one line of JS. Keep only if the category needs the count; otherwise merge into user-agent-inspector as a "your browser" panel (which that tool already half-does).
**keyboard-inspector (5, keep).** Genuinely trivial, but it is the correct trivial: key/code/keyCode live on keydown. No change beyond adding `which`, modifier states and a copyable snippet.
**ai-prompt-cleaner (5).** Input `"  please   write   code  "` → `"please write code"`. That is a whitespace trimmer. Nothing about it cleans or formats a *prompt* (no instruction/role/context structuring, no removal of filler politeness it implies, no variable extraction). Fix: either implement actual features (collapse + strip filler phrases + detect {variables}) or rename it honestly to "Text whitespace cleaner" — where it would duplicate the text category.
**code-to-image-tool (5).** Canvas is hardcoded 880×360 with lines drawn from y=70 at 22px steps: the 14th line onward is drawn off-canvas and the downloaded PNG silently omits it. No syntax highlighting, no line numbers, no window dots despite the "sunset theme" theatre. Fix: size the canvas to content (`lines.length`), add basic token highlighting or drop the flagship pretence in the copy.
**html-formatter-tool (5).** `<p>Hello <b>bold</b> world</p>` → `<p>Hello\n  <b>bold\n  </b> world\n</p>` — re-flowing inline elements onto their own lines inserts whitespace that changes how the page renders. Fix: keep inline elements (a, b, span, code, …) and their surrounding text on the same line; only block-level children break lines.
**html-css-js-playground (5).** The preview works (srcdoc, `</script>` escaped), but there is no console output — JS that logs or throws is invisible, making the "JS" third of the playground write-only. Its exported logic is a stub that drops the JS entirely. Fix: inject a console bridge into the srcdoc and render logs under the iframe.
**css-playground-tool (5).** Five properties (bg, colour, size, radius, padding) on one centred box. That is a demo widget, not a playground. Fix: add border/shadow/typography/layout controls and multiple target elements, or fold it into css-grid-generator's page as a warm-up.
**javascript-playground-tool (6).** Captures only `console.log`; `console.error`, thrown errors' stack, return values, timers and promises are all invisible, and objects log as `[object Object]` (arguments are `String()`-joined). Fix: capture all console methods with JSON-ish formatting and append the completion value like a REPL.
**visual-cron-builder (6).** Dropdowns offer single values only — no `*/15`, ranges or lists, i.e. it cannot build the example (`*/15 9-17 * * 1-5`) its sibling tool uses. Summary reads "at minute 0, past hour 9, on day * of the month, in *, on 1-5" — machine grammar. Fix: per-field mode (every/specific/interval/range), and generate the summary from the same explainer used by cron-explainer once that is rebuilt.
**tailwind-color-scale (5).** Verified defect above: a saturation floor re-tints achromatic bases (`#808080` → 500 `#8A7676`; `#ffffff` → warm greys `#B4A7A7` at 400). Developers pasting a brand grey get a brown-grey scale labelled as their colour. Fix: preserve the base exactly at 500 by construction (interpolate in OKLCH from base, clamp chroma relative to the base's own chroma — zero-chroma bases must yield zero-chroma scales).
**graphql-formatter (6).** Strings are preserved (good), but `query{user{id name}}` formats to fields `id name` sharing one line — no one-field-per-line, no argument wrapping. It's a brace-indenter, not a formatter. Fix: emit one field per line; put each argument on its own line past a width threshold.
**css-grid-generator (5).** Output is `repeat(cols, 1fr)` / `repeat(rows, 1fr)` / gap and nothing else — no areas, no minmax/auto-fit, no alignment, despite "Layout Generator" in the name. Fix: add template-areas painting (click-drag regions) and responsive `minmax` mode, which is the entire reason developers open grid generators.
**keyword-density-checker (5).** Singles are right (cat 2/4 = 50%). Phrases are not: one occurrence of a 2-word phrase in a 4-word text (3 possible bigrams → 33%) is reported as 50%, apparently dividing phrase *words* by total words. Whatever the intent, it disagrees with every SEO tool's definition and will mislead. Fix: density = occurrences / (totalWords − n + 1) for n-grams, and label it.
**code-readability-scorer (5).** `function f(){return 1;}` scores 100 "Excellent". Any short file does. The metrics (line length, nesting, comment ratio) are real but the grade inflation makes the number meaningless. Fix: calibrate against a corpus, report the metrics without a school grade, or require a minimum size before scoring.
**code-indentation-fixer (5).** Brace-counting re-indenter: correct on the trivial case, but braces inside strings/comments/template literals will corrupt indentation, and it silently does nothing sensible for Python/YAML. Fix: state "C-style languages only" in the UI and skip braces inside quotes/comments with a mini-lexer.
**variable-name-generator (6).** Case conversions all correct, boolean prefixes thoughtful — but `café menu` → `cafMenu`: accented characters vanish instead of transliterating (`cafeMenu`). Fix: NFD-normalise and strip combining marks before splitting words.
**seo-page-checker (6).** Checks are sensible and honestly worded, but it only accepts pasted HTML — no fetch-by-URL (CORS makes that hard, and unlike http-tester the copy doesn't say so plainly). Fix: state the paste-only constraint up front; add OG/Twitter/canonical checks.
**http-tester (6).** `buildRequest`/`parseHeaders` verified correct (header values containing `:` survive). It's an honest thin client: no auth presets, no request history, no JSON pretty-print guarantee. The catalogue copy is commendably honest about CORS. Fix: add Bearer/Basic auth fields and response JSON formatting.
**meta-tag-previewer (6).** Emits `<meta property="og:image" content="">` when the image field is empty — an empty og:image is worse than none. Fix: omit empty optional tags. (Its sibling meta-tag-generator (7) gets escaping right and is the better half of the pair.)
**svg-to-jsx-converter (7, fix).** Attribute camelCasing verified. Inline `style="fill:red"` is passed through as a string, which React rejects. Fix: convert style strings to objects.
**sorting-algorithm-visualiser (6).** Traces are correct (bubble verified step-by-step) but the field is bubble/selection/insertion only, capped at 12 elements — no merge/quick/heap, which are the ones students get asked about. Fix: add merge + quick using the same trace format.
**boolean-expression-evaluator (7, fix).** Results and step narration are correct, precedence included — but it throws `unexpected character "-"` on `A -> B` while truth-table-generator (same category, presumably same students) supports `->` and `<->`. Fix: share one tokeniser across both tools.
**flowchart-symbol-reference (5).** Eight symbols. The standard set (preparation, manual operation, predefined process, stored data, database, document, multi-document, delay, magnetic disk, display, connector variants…) is roughly double that, and there are no example diagrams. Fix: complete the set with "used for" examples.
**pseudocode-to-flowchart-outline (5).** Produces a text outline *about* a flowchart; the name promises a flowchart. The supported subset is honestly disclosed. Fix: render an actual SVG flow diagram from the outline (boxes/diamonds are already classified), or rename to "Pseudocode structure outline".
**er-diagram-entity-list-maker (5).** Same naming oversell: output is an entity *list* (the name does say "entity list", to its credit) — no relationships diagram. Acceptable if the page copy shows a sample output before the user invests typing.
**comment-header-generator (5) / lab-record-index-maker (5) / viva-question-practice-maker (5) / project-synopsis-outline-maker (5) / project-demo-script-outline-maker (5) / dfd-level-planner (5).** The school-lab template cluster. None are broken; none do anything a paragraph of Markdown wouldn't. They are honest filler for student lab work — viva at least has a real question bank with model answers. Keep them as a group, but they should not be counted as evidence of developer-tool depth; if the catalogue is ever trimmed for quality, this cluster and the reference-makers are where the count comes from. Demo-script's "minutes always add up exactly" claim was spot-checked in structure only — it is a template allocator, plausible and low-risk.
**sql-query-practice-worksheet (6).** Fixed 8-row employees table, six questions, model answers — a fine study tool; its answer checking is key-part matching, so a wrong-but-keyword-rich query can pass. Fix: actually execute the query against the in-memory table (sql.js or a tiny evaluator for the taught subset) and compare result sets.
**http-status-practice-quiz (6).** Perfectly serviceable quiz built on the same 18-code set as http-status-reference — fix the reference's coverage and the quiz inherits the win.
**webp-avif-bandwidth-calculator (6).** Arithmetic verified. But it "calculates" savings between two numbers the user must measure themselves — it estimates nothing about WebP/AVIF. Fix: offer typical per-format savings ranges as presets so the tool contributes knowledge, not just multiplication.
**robots-txt-generator (6).** Defaults verified sane (all crawlers allowed, `/admin/` disallow). Missing the `Sitemap:` line every flagship includes, and AI-crawler controls are all-or-nothing per bot with no path scoping. Fix: add sitemap URL field.
**jsonld-generator (6).** Output is valid JSON-LD for the four offered types (logic signature is `(type, fields)`; verified structure). FAQPage supports exactly one question — real FAQ pages have many; Article omits `mainEntityOfPage`/`author`/`datePublished`, the fields Google actually documents. Fix: repeatable Q&A rows; add author/date fields for Article.
**har-analyzer-tool (7, keep — noted).** Correct totals, slowest list, status/domain counts; HAR `size: -1` (unknown) is clamped to 0 rather than poisoning totals. "Total time" is the sum of entry times (parallel requests double-count wall time) — label it "sum of request times".
**text-to-speech-reader (6, keep).** Works, with an unusually honest unsupported-browser path. It is in the developer category for no discernible reason; recategorise to media/text.

## Filler and duplicate clusters (summary)

1. **Encoder triplication:** base64 ×3 pages, URL encode/decode ×3 pages, HTML entities ×3 pages — one feature each, three URLs each. 9 pages, 3 tools' worth of value. Remove 5 (base64-encoder, base64-decoder, url-encoder-tool, url-decoder-tool, html-encoder-tool, html-decoder-tool — six, keeping the combined tool in each family).
2. **Request-code generators:** curl-converter + curl-generator + fetch + axios + httpie = 5 pages over one request model.
3. **Timestamp twins:** timestamp-converter / unix-timestamp-tool.
4. **Markdown twins:** markdown-editor-tool / markdown-preview-tool (identical renderer).
5. **YAML pair:** yaml-json-converter / yaml-formatter-tool sharing a subset parser.
6. **Base-conversion belt:** base-converter plus four CS-lab converters (binary/octal/hex/decimal) — the CS-lab ones are *better* (steps + validation) than the flagship-named base-converter, which is the broken one.
7. **School-lab makers:** ~14 "maker/worksheet/reference" template tools (big-o, cheatsheets, lab index, synopsis, demo script, viva, DFD, ER list…) — honest but shallow; they inflate the 157 count.
8. **Reference pamphlets:** http-status (18), mime (25), http-headers (20), git-commands (20), flowchart symbols (8), gitignore (9) — six "references" totalling 100 entries between them.

## 10 worst tools (ranked)

1. **sql-formatter (3)** — silently rewrites the string literals in your SQL. Data corruption in a formatter is the worst sin in this category.
2. **css-minifier-formatter (3)** — destroys `content` strings; its "formatter" is the minifier plus punctuation splitting.
3. **html-minifier (3)** — destroys `<pre>` content and attribute values; the two things a minifier must never touch.
4. **base-converter (3)** — wrong answers (precision, invalid digits, fractions) delivered with total confidence.
5. **cron-explainer (3)** — empty next-runs for common schedules, zero validation; the explainer explains, then shrugs.
6. **json-to-sql-insert (4)** — emits `[object Object]` into production-shaped SQL.
7. **xml-formatter (4)** — edits CDATA content while "formatting".
8. **bit-shift-calculator (4)** — bit strings containing minus signs at the exact width (32) developers will pick first.
9. **git-command-generator (4)** — shell-injectable output with copy that falsely claims escaping is handled.
10. **ai-token-counter (4)** — 4–6× undercounts for CJK text, monetised with stale prices.

## What is genuinely good (for the record)

Subnet/IP cluster (subnet-calculator, subnet-splitter, ip-range-to-cidr, binary-ip-calculator, subnet-practice-generator, ipv6-calculator) — verified against ground truth throughout. CS-lab number systems (binary arithmetic, complements, IEEE-754, css-unit-converter, colour picker) — bit-exact with teaching steps. Ciphers (Playfair/Vigenère/Rail-Fence/Caesar) — match published test vectors. database-normal-form-checker — real closure computation, correct verdicts on partial and transitive dependencies. jwt-signer-tool — byte-exact HMAC interop with Node. hash-generator, uuid-generator, wcag-contrast-matrix, toml-json-converter, jsonpath-tester — all verified correct. The bones are good; the formatters, the cron tool and the duplicate pages are where the "slop" verdict is earned.