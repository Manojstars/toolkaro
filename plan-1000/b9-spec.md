# ToolKaro Batch 9 — Developer & Coding Expansion: BUILD SPEC

Plan source: `plan_data.py` BATCHES[3] (55 tools, 5 clusters, all expanding the
existing **developer** category 100 → 153; no new category).
Parent decision (overlap audit, 2026-12-08): **53 build, 2 flagged — do NOT build:**

- `JavaScript Key Code Finder` — SAME function as existing `keyboard-inspector`
  (press a key → event.key / event.code / keyCode / modifiers). Flagged.
- `ASCII Table Explorer` — SAME deliverable as existing `ascii-table-tool`
  (complete 0–127 ASCII table). Flagged.

## Architecture rules (identical to Batches 6–8)

- One IIFE module per cluster in `js/`, `"use strict"`, original code only.
- Every tool: `TK.register("<id>", renderFn, logic)` where `logic` is the pure
  function/object the smoke tests call. Logic must be deterministic and DOM-free.
- UI idiom (copy tools-b8-units.js): helpers `fmt`, `num`, `statGrid(pairs)`,
  `working(steps)`, `errHtml(e)`, `bind(wrap, update)`, `blankNum(wrap, cls)`.
  Result HTML goes in `<div class="tool-out out"></div>`; errors render inline as
  `<p class="err">⚠ …</p>` — never a crash, never NaN on the page.
- Every tool page: pre-filled realistic example, plain-language copy, working /
  steps shown wherever the tool computes something.
- Seeded randomness only (mulberry32, as in mock-csv-generator) so tests are
  deterministic. Never call Math.random in logic that tests exercise.
- Catalogue entries: `{id, name, desc, cat:"developer", kw}` — desc one sentence,
  kw = space-separated search words. Written to the cluster's frag JSON file.
- Display names drop the plan's "(CS)"/"(CS Lab)" suffixes; ids keep them.
  Exception: Caesar displays as **"Caesar Cipher Lab"** (plain "Caesar Cipher"
  already exists in Text).

## Deliverables per cluster builder

1. `js/tools-b9-<cluster>.js` — all tools of the cluster.
2. `plan-1000/frag-dev-<cluster>.json` — catalogue entries (array, plan order).
3. `plan-1000/b9-tests-<cluster>.txt` — smoke-test block in the exact style of
   tests/smoke.mjs logic blocks:
   `{ const { logic, close } = await logicOf("<id>"); check("...", <expr>); close(); }`
   At least 2 known-answer assertions per deterministic tool.
4. Self-verify BEFORE reporting: run your logic in node with a stub
   (`global.window=global; window.TK={tools:{},register:(id,r,l)=>{window.TK.tools[id]={render:r,logic:l}}};`
   plus document stubs are NOT needed if logic is pure — load core.js is not
   required; just require your file after defining the stub, then call the logic
   fns and assert every known answer in this spec. Report the self-test output.

## Cluster A — Number systems & CS maths → tools-b9-numbers.js (12)

Shared: parse a binary string with optional fraction point; reject bad digits
with a plain message ("Binary numbers use only 0 and 1.").

1. **binary-to-decimal-converter-cs** "Binary to Decimal Converter"
   logic: `binToDec(str)` → `{decimal, steps:[...]}` positional expansion incl.
   fraction bits. Known: "1011.01" → 11.25; "11111111" → 255.
2. **decimal-to-binary-converter-cs** "Decimal to Binary Converter"
   logic: `decToBin(str)` → `{binary, steps}` repeated-division steps for the
   integer part, multiply-by-2 steps for the fraction (max 12 fraction bits,
   state rounding on the page). Known: "13" → "1101"; "10.625" → "1010.101".
3. **octal-converter** "Octal Converter"
   logic: `octalConvert(str, from)` where from ∈ {octal, decimal} →
   `{octal, decimal, binary, hex, steps}` via 3-bit grouping for binary.
   Known: octal "17" → dec 15, bin "1111", hex "F"; decimal "15" → octal "17".
4. **hexadecimal-to-decimal-converter-cs** "Hexadecimal to Decimal Converter"
   logic: `hexToDec(str)` → `{decimal, steps}` incl. fractions.
   Known: "FF" → 255; "A.8" → 10.5.
5. **binary-addition-calculator** "Binary Addition Calculator"
   logic: `binaryAdd(a, b)` → `{sum, rows:[{bitA, bitB, carryIn, sumBit, carryOut}], decimalCheck}`.
   Known: "1011" + "110" → "10001" (11 + 6 = 17).
6. **binary-multiplication-calculator** "Binary Multiplication Calculator"
   logic: `binaryMultiply(a, b)` → `{product, partials:[...], decimalCheck}`.
   Known: "101" × "11" → "1111" (5 × 3 = 15).
7. **ones-complement-calculator** "Ones Complement Calculator"
   logic: `onesComplement(value, bits)` → for a signed decimal value: magnitude
   bits, representation, steps; and `onesValue(bitstring)` → decimal value.
   Known: −5 in 8 bits → "11111010"; "11111010" → −5; range 8 bits = −127..127.
8. **twos-complement-calculator** "Twos Complement Calculator"
   logic: `twosComplement(value, bits)`, `twosValue(bitstring)`.
   Known: −5 in 8 bits → "11111011"; "11111011" → −5; range = −128..127.
   Out-of-range values throw a plain error.
9. **ieee-754-explorer** "Floating Point IEEE 754 Explorer"
   logic: `ieee754FromDecimal(str)` → `{sign, exponentBits, mantissaBits, bits,
   hex, biasedExponent, actualExponent}` using DataView/Float32Array for the
   exact binary32 encoding; `ieee754ToDecimal(bits32)` → number.
   Known: 1.5 → bits "00111111110000000000000000000000", hex "3FC00000";
   −2 → "11000000000000000000000000000000" / "C0000000"; round-trip 3.14.
   Page states: single precision (binary32) only.
10. **bitwise-operation-calculator** "Bitwise Operation Calculator"
    logic: `bitwise(a, b, op, bits)` op ∈ AND OR XOR NAND NOR XNOR (two inputs)
    and NOT (one input) → `{result, decResult, rows}` bit-by-bit rows.
    Known: 12 AND 10 = 8; 12 OR 10 = 14; 12 XOR 10 = 6; NOT 0 (8 bits) = 255.
11. **bit-shift-calculator** "Bit Shift Calculator"
    logic: `bitShift(value, places, mode, bits)` mode ∈ left, right-arithmetic,
    right-logical → `{result, decResult, beforeBits, afterBits, note}`.
    Known: 8 << 1 = 16; −8 >> 1 arithmetic = −4 (in 8-bit: 11111000 → 11111100);
    page explains arithmetic vs logical on negative numbers.
    Implementation note: work on the unsigned bit pattern of the chosen width,
    interpret sign from the top bit — do not rely on JS 32-bit operators alone.
12. **boolean-expression-evaluator** "Boolean Expression Evaluator"
    logic: `evalBoolean(expr, values)` — variables A–Z, operators NOT (! or ~ or
    NOT), AND (& or && or AND), OR (| or || or OR), XOR (^ or XOR), parentheses;
    precedence NOT > AND > XOR > OR. Returns `{result, steps}` where steps show
    innermost-first reduction. Throws plain errors on unknown variable / bad
    syntax (with position). Known: A=1,B=0: "A AND NOT B" → 1; "A OR B AND B" → 1
    (AND binds tighter); "(A OR B) AND B" → 0.
    UI: expression input + one 0/1 select per variable found in the expression.

## Cluster B — Data structures & algorithms → tools-b9-dsa.js (10)

Visualisers: logic returns a step list; UI renders steps with prev/next + play
buttons and a bar/box view. Keep DOM simple (divs), no canvas needed except
tree (SVG allowed — svg-viewer precedent exists; keep it simple divs/SVG).

13. **sorting-algorithm-visualiser** "Sorting Algorithm Visualiser"
    logic: `sortTrace(algo, arr)` algo ∈ bubble/selection/insertion →
    `{steps:[{array, comparing:[i,j]|null, swapped:bool, note}], comparisons, swaps}`.
    Known: bubble on [5,2,4] ends [2,4,5], first step compares 5,2 and swaps →
    [2,5,4]; insertion on [3,1,2] ends sorted. UI: array input (comma numbers),
    algo select, step-through. Note on page: arrays up to 12 values so steps
    stay readable.
14. **binary-search-visualiser** "Binary Search Visualiser"
    logic: `binarySearchTrace(sortedArr, target)` → `{steps:[{lo,hi,mid,midVal,note}], found, index}`.
    Throws if input is not sorted ascending (plain message). Known: search 7 in
    [1,3,5,7,9] → found index 3, first mid index 2 (value 5, go right).
15. **stack-operation-simulator** "Stack Operation Simulator"
    logic: `runStack(ops)` ops = [{op:"push",value},{op:"pop"},{op:"peek"}] →
    `{states:[[...]], log:[...], error}` (pop on empty → log line "Stack
    underflow", not a throw). UI: value input + Push/Pop/Peek/Clear buttons,
    vertical stack view, log. Known: push 1, push 2, pop → states end [1],
    popped value 2.
16. **queue-operation-simulator** "Queue Operation Simulator"
    logic: `runQueue(ops)` enqueue/dequeue/front — same shape as stack;
    dequeue on empty → "Queue is empty" log line. Known: enqueue A, enqueue B,
    dequeue → front B, contents [B].
17. **linked-list-visualiser** "Linked List Visualiser"
    logic: `runLinkedList(ops)` ops: insertHead, insertTail, insertAt(index),
    deleteValue, search → `{states:[[values...]], log}`; UI renders node boxes
    with → arrows and a NULL end. Known: insertTail 10, insertTail 20,
    insertHead 5 → [5,10,20]; deleteValue 10 → [5,20]; search 20 → position 2
    (1-based, stated on page).
18. **binary-tree-traversal-tool** "Binary Tree Traversal Tool"
    logic: `treeTraversals(levelOrderArray)` (null allowed for gaps, use "null"
    or empty slot in input) → `{inorder, preorder, postorder, levelorder, steps}`.
    Known: tree [1,2,3,4,5] → inorder [4,2,5,1,3], preorder [1,2,4,5,3],
    postorder [4,5,2,3,1], levelorder [1,2,3,4,5]. UI: level-order input,
    simple SVG tree, four traversal outputs with visit-order steps.
19. **big-o-cheatsheet-maker** "Big-O Complexity Cheatsheet Maker"
    logic: `BIG_O_ROWS` data (notation, name, n=10/100/1000 growth, example
    algorithm) + `makeBigOCheatsheet(ids)` → printable text/table of selected
    rows. Known: O(1) growth at n=1000 is 1; O(n log n) at n=100 → 664
    (round(n·log2 n)); O(2^n) capped display "> 10^300" style guard — never
    print Infinity; cap at n=100 for exponential rows with a note.
20. **recursion-trace-worksheet** "Recursion Trace Worksheet"
    logic: `recursionTrace(kind, n)` kind ∈ factorial/fibonacci/power(base fixed
    2? no — power takes base input; keep factorial & fibonacci & power with
    base param) → `{lines:[...], result, calls}` showing call/return lines with
    indentation by depth. Known: factorial(4) → 24, 4 calls; fibonacci(5) → 5,
    15 calls (naive, stated on page). UI also generates 3 practice traces with
    the answers in a separated key (Quality Charter).
21. **pseudocode-to-flowchart-outline** "Pseudocode to Flowchart Outline"
    logic: `pseudocodeOutline(text)` — line-based: `IF cond` / `ELSE` / `END IF`,
    `WHILE cond` / `END WHILE`, `FOR …` / `END FOR`, `INPUT x`, `OUTPUT x`,
    other lines = process steps → `{outline, nodes}` outline = indented text
    with ▶/◆ markers; UI also draws a simple vertical SVG flowchart.
    Unbalanced END → plain error naming the line. Page states the supported
    subset honestly (school pseudocode, one statement per line).
    Known: "INPUT n\nIF n > 0\nOUTPUT \"Positive\"\nEND IF" → outline contains a
    decision node for "n > 0" and an output node inside it.
22. **truth-table-generator** "Truth Table Generator"
    logic: `truthTable(expr)` — reuse the boolean parser approach (variables
    A–Z up to 4, operators NOT/AND/OR/XOR/IMPLIES(->)/IFF(<->)) →
    `{variables, rows:[{inputs:[], result}], expression}`.
    Known: "A AND NOT A" → all rows 0 (contradiction); "A OR NOT A" → all 1
    (tautology); "A -> B" row A=1,B=0 → 0, other rows 1.
    Page notes: this generates the full table; the Boolean Expression Evaluator
    (Maths/CS cluster) evaluates one assignment.

## Cluster C — Web & coding practice → tools-b9-web.js (8)

23. **html-colour-code-picker-cs-lab** "HTML Colour Code Picker"
    logic: `colourInfo(hex)` → `{hex, rgb:{r,g,b}, hsl, hsv, name|null}` +
    `NAMED_COLOURS` (the 148 CSS/HTML colour names with hex). UI: colour input,
    sliders, searchable named-colour grid, copy-ready snippets (CSS
    `color:`, HTML `<font>`-free inline style example). Known: "#FF0000" →
    rgb(255,0,0), hsl(0,100%,50%), name "red"; "#008080" → name "teal".
    Differentiation (state in desc): the Design Colour Converter converts
    values you type; this one is a picker + named-colour library for HTML/CSS
    coursework.
24. **css-unit-converter-cs-lab** "CSS Unit Converter"
    logic: `cssUnits(value, fromUnit, ctx)` ctx = {rootPx:16, parentPx:16,
    viewportW:1280, viewportH:800, percentBase:400} → results for
    px, rem, em, %, vw, vh, pt, pc, in, cm, mm, ch? (ch needs font metrics —
    SKIP ch, say why on the page) as `{px, rem, em, percent, vw, vh, pt, pc, inch, cm, mm}`.
    Known: 16px → 1rem (root 16); 2rem → 32px; 50% of 400 base → 200px;
    12pt → 16px. Page states the CSS reference pixel rules used (1in = 96px).
25. **keyboard-shortcut-reference-maker** "Keyboard Shortcut Reference Maker"
    logic: `shortcutSheet(title, rows)` rows = [{action, keys}] → formatted
    markdown table + plain sheet text. UI: starter sets for VS Code / Windows /
    Chrome (data, ~10 each) + add-your-own rows. Known: starter VS Code set
    contains "Ctrl+Shift+P — Command Palette" (verify against your own data:
    assert the row exists in your data and renders in the sheet).
26. **regex-cheatsheet-maker** "Regular Expression Cheatsheet Maker"
    logic: `REGEX_TOKENS` (~30 tokens: pattern, meaning, example match) +
    `makeRegexCheatsheet(ids)` → sheet text. Known: token "\\d" example "5" in
    "a5" matches at index 1 — assert with a real RegExp in your self-test.
    Differentiation: Regex Patterns Library gives ready-made patterns;
    this builds a personal syntax cheatsheet.
27. **git-command-generator** "Git Command Generator"
    logic: `gitCommand(action, opts)` actions: clone, create-branch,
    switch-branch, commit, push, pull, merge, undo-last-commit (soft),
    discard-file-changes, view-log, stash, add-remote → `{command, explain}`.
    Known: commit with message "Fix bug" → `git commit -m "Fix bug"`;
    create-branch "login" → `git checkout -b login` (also show
    `git switch -c login` in explain). Escape double quotes in messages.
28. **linux-command-reference-maker** "Linux Command Reference Maker"
    logic: `LINUX_COMMANDS` (~30: ls, cd, grep, chmod, … each {cmd, what,
    example}) + `makeLinuxSheet(ids, customRows)` → sheet text.
    Known: grep entry example contains "grep".
29. **sql-query-practice-worksheet** "SQL Query Practice Worksheet"
    Data: one sample table `employees(id, name, dept, salary, city)` with 8
    fixed rows shown on the page. logic: `SQL_QUESTIONS` (6 questions, each
    {q, check:{mustInclude:[...] lowercased fragments, mustNotInclude:[]},
    modelAnswer, expectedResult}) + `checkSql(questionId, sql)` →
    `{ok, hints:[...]}` pattern-based — page states honestly: "Checking looks
    for the key parts of the query, it does not run SQL." Expected results are
    computed from the fixed rows by hand. Known: Q "names of employees in
    dept 'Sales'" expected rows = the Sales names in your data (assert in
    self-test by actually filtering your data array); model answer passes its
    own check.
30. **database-normal-form-checker** "Database Normal Form Checker"
    logic: `analyseNormalForm(attrsStr, fdsStr)` — parse "A,B,C" and
    "A->B; BC->D" → closure computation → `{candidateKeys, primeAttributes,
    highest, reasons, closures}`. Rules: 2NF fails if a non-prime attribute
    depends on part of a composite candidate key; 3NF fails if a non-prime
    attribute depends on a non-key determinant (transitive); BCNF fails if any
    determinant is not a superkey. Known: R(A,B,C), A->B, B->C → key {A},
    highest "2NF" (B->C transitive blocks 3NF); R(A,B,C), AB->C, C->B →
    keys {A,B} and {A,C}, highest "3NF" (C->B blocks BCNF, C is not a
    superkey, but B is prime so 3NF holds). Assert both.
    Page states: assumes attributes are atomic (1NF) — the tool checks
    2NF/3NF/BCNF from your FDs.

## Cluster D — Encoding, crypto & networks → tools-b9-nets.js (10)

31. **caesar-cipher-cs-lab** "Caesar Cipher Lab"
    logic: `caesarLab(text, shift)` (encode), `caesarLabDecode(text, shift)`,
    `caesarBrute(text)` → 25 rows [{shift, text}], `caesarMap(shift)` → 26
    letter pairs. Known: ("HELLO", 3) → "KHOOR"; brute row shift 3 of "KHOOR"
    decode gives "HELLO" — define brute as all decodes: row for shift s shows
    text decoded by s; the s=3 row of "KHOOR" is "HELLO". Non-letters unchanged,
    case preserved.
32. **vigenere-cipher-tool** "Vigenere Cipher Tool"
    logic: `vigenere(text, key, decode)` → `{result, steps}` steps show the
    extended key aligned over letters only. Known: "ATTACKATDAWN" key "LEMON"
    → "LXFOPVEFRNHR"; decode reverses. Non-letters pass through and do not
    consume key letters (state on page).
33. **playfair-cipher-tool** "Playfair Cipher Tool"
    logic: `playfair(text, key, decode)` → `{result, square, digraphs}` —
    5×5, I/J merged, X inserted between double letters and as final padding.
    Known: key "MONARCHY", "HELLO" → digraphs HE LX LO → ciphertext "CFSUPM"
    (verify in self-test against your implementation AND hand-check:
    square rows MONAR / CHYBD / EFGIK / LPQST / UVWXZ; H(1,2)E(2,0) diff
    row/col → shift right → C(1,3?) … builder MUST hand-verify one digraph in
    the self-test comment; if the classic example disagrees, trust the
    hand-trace and fix the spec value in your report).
    Safer known pair: key "PLAYFAIR EXAMPLE", text "Hide the gold in the tree
    stump" → "BMODZBXDNABEKUDMUIXMMOUVIF" (classic textbook example, spaces
    removed). Use this as the asserted vector; ALSO hand-trace the first
    digraph HI against your square in a comment.
34. **rail-fence-cipher-tool** "Rail Fence Cipher Tool"
    logic: `railFence(text, rails, decode)` → `{result, grid}` grid = array of
    rail strings with "·" gaps or coordinate list. Known: "HELLO WORLD" (space
    kept? — simpler: strip nothing; operate on all chars) rails 3 →
    "HOEL OLWRD"? NO — hand-compute in self-test: write chars on zigzag
    rails 0,1,2,1,0… for "HELLOWORLD" (10 chars): positions: H0 E1 L2 L1 O0 W1
    O2 R1 L0 D1 → rail0 "HOO L"? rail0 = chars at idx 0,4,8 = H,O,L; rail1 =
    idx 1,3,5,7,9 = E,L,W,R,D; rail2 = idx 2,6 = L,O → ciphertext
    "HOLELW RDLO" without space = "HOLELWRDLO". Assert "HELLOWORLD",3 →
    "HOLELWRDLO" and decode reverses.
35. **ipv4-to-ipv6-format-mapper** "IPv4 to IPv6 Format Mapper"
    logic: `ipv4ToIpv6(ip)` → `{mapped:"::ffff:192.168.0.1", mappedHex:
    "::ffff:c0a8:1", compatible:"::192.168.0.1", sixToFour:"2002:c0a8:0001::/48",
    steps}`. Known: 192.168.0.1 → hex groups c0a8:0001 (note: in mappedHex use
    uncompressed group form "c0a8:1" is wrong — write "c0a8:0001"? Standard
    text form compresses leading zeros: "::ffff:c0a8:1". Use that, and assert
    exactly what your code produces after you fix the format decision in one
    place: mappedHex = "::ffff:" + hex groups WITHOUT leading zeros.)
    Invalid octets (>255, wrong count) → plain error.
36. **subnet-practice-generator** "Subnet Practice Generator"
    logic: `subnetPractice(seed, count)` → [{question, answer}] covering:
    network address, broadcast, usable hosts, first/last host for a random
    IP/prefix (prefix 8–30). Reuse the subnet maths (same results as the
    existing Subnet Calculator — cross-check one case in self-test:
    192.168.1.0/24 → 254 usable hosts). Answer key rendered separately in UI.
37. **binary-ip-calculator** "Binary IP Calculator"
    logic: `binaryIp(ip, prefix)` → `{ipBinary, maskBinary, mask, networkBinary,
    network, steps}` bit-AND shown row by row. Known: 192.168.1.10/24 →
    ipBinary "11000000.10101000.00000001.00001010", network 192.168.1.0.
    Differentiation: Subnet Calculator works in decimal; this shows the
    binary bit work.
38. **mac-address-formatter** "MAC Address Formatter"
    logic: `formatMac(input)` — accepts colon/hyphen/dot/bare 12-hex →
    `{colon, hyphen, cisco, bare, oui, multicast, locallyAdministered, steps}`.
    Known: "aabbccddeeff" → colon "AA:BB:CC:DD:EE:FF", cisco
    "aabb.ccdd.eeff", oui "AA:BB:CC", multicast false; "01:00:5e:00:00:01" →
    multicast true. Bad hex/length → plain error.
39. **port-number-reference-finder** "Port Number Reference Finder"
    logic: `PORTS` (~45 rows: port, service, transport, use) + `searchPorts(q)`
    matches number, service or keyword. Known: 443 → HTTPS/TCP; 53 → DNS
    (transport "UDP/TCP"); 22 → SSH.
40. **http-status-practice-quiz** "HTTP Status Practice Quiz"
    logic: `STATUS_QUIZ` data (codes 200,201,204,301,302,304,400,401,403,404,
    405,409,422,429,500,502,503 with meanings) + `makeStatusQuiz(seed, n)` →
    [{code, options:[4 meanings], answerIndex}] seeded shuffle.
    Known: with any seed, the question for 404 has correct option "Not Found"
    (assert by finding it); options always contain the correct meaning once.

## Cluster E — Code utilities for assignments → tools-b9-codeutils.js (13)

41. **code-indentation-fixer** "Code Indentation Fixer"
    logic: `reindent(code, indentSize)` — brace-based for C-like languages:
    track depth from { } ignoring braces inside strings ('…', "…", `…`) and
    // and /* */ comments (a simple scanner). Lines starting with } dedent
    first. Known: "if (a) {\nreturn 1;\n}" with size 2 →
    "if (a) {\n  return 1;\n}". Page states honestly: it fixes indentation
    from braces only — it is not a full formatter, and Python (indent-based)
    is not supported.
42. **variable-name-generator** "Variable Name Generator"
    logic: `makeNames(wordsStr, style, kind)` styles camelCase, PascalCase,
    snake_case, CONSTANT_CASE, kebab-case; kinds: variable, function (verb
    prefix suggestions get/calc/is?), class, boolean (is/has/can prefix) →
    array of candidate names. Known: ("user login count","camel","variable")
    → includes "userLoginCount"; boolean kind on "logged in" → "isLoggedIn".
43. **comment-header-generator** "Comment Header Generator"
    logic: `commentHeader({file, author, description, date, lang})` langs:
    javascript (// and /* */ block), python (#), java, c, html (<!-- -->),
    css, sql (--) → formatted header block text. Known: python header contains
    "# File: app.py" style lines — assert your exact format in self-test;
    keep one consistent box format per style family.
44. **code-line-counter** "Code Line Counter"
    logic: `countCodeLines(code, lang)` lang ∈ c-like (// and /* */), python
    (#), sql (--) → `{total, blank, comment, code}` (a line with code +
    trailing comment counts as code — state on page). Known: a fixed 6-line
    C-like sample in your self-test with hand-counted values.
45. **code-readability-scorer** "Code Readability Scorer"
    logic: `readability(code)` → `{score (0–100), grade, metrics:{avgLineLength,
    maxNesting, commentRatio, longLines, totalLines}, tips:[...]}` — scoring
    formula documented in a comment and on the page ("a simple heuristic for
    coursework, not a professional linter"). Known: assert score is 100-ish
    band for a tiny clean sample and lower for a sample with a 200-char line
    and depth-6 nesting (assert ordering + metric values, not magic numbers,
    except metrics themselves).
46. **flowchart-symbol-reference** "Flowchart Symbol Reference"
    logic: `FLOWCHART_SYMBOLS` (terminator, process, decision, input/output,
    document, predefined process, connector, flow line — each {id, name,
    meaning, usedFor, svg} where svg is an inline SVG string drawn with
    shapes). UI: click a symbol → detail panel. Known: decision symbol's svg
    contains a polygon (diamond); assert data length ≥ 8 and every entry has
    all fields.
47. **er-diagram-entity-list-maker** "ER Diagram Entity List Maker"
    logic: `erSummary(entities, relationships)` entities = [{name,
    attributes:[{name, pk, fk}]}], relationships = [{from, to, cardinality,
    label}] → formatted text: entity list with attributes (PK/FK marked) +
    relationship list. UI: dynamic rows. Known: assert output contains
    "Student (PK: student_id)" style line for your sample — fix exact format
    in code, assert it.
48. **dfd-level-planner** "DFD Level Planner"
    logic: `dfdPlan({entities, processes, stores, flows})` → outline text:
    Level 0 (context: single process 0.0 + external entities + flows),
    Level 1 (numbered processes 1.0, 2.0… with their flows/stores), plus a
    balancing checklist (every Level-0 flow appears in Level 1…). Known:
    assert process numbering and that the checklist counts match inputs.
49. **test-case-table-maker** "Test Case Table Maker"
    logic: `testCaseTable(rows)` rows = [{module, description, steps,
    expected, priority}] → `{markdown, csv, count}` with auto ids TC-01…
    Known: 2 rows → ids TC-01, TC-02; markdown header row exact:
    "| ID | Module | Test Case | Steps | Expected Result | Priority |".
50. **lab-record-index-maker** "Lab Record Index Maker"
    logic: `labIndex(rows)` rows = [{title, date, page}] → formatted index
    text/table with serial numbers and a signature column. Known: rows are
    numbered from 1; assert the first data line contains "1" and the title.
51. **viva-question-practice-maker** "Viva Question Practice Maker"
    logic: `VIVA_BANK` — 5 subjects (DBMS, Operating Systems, Computer
    Networks, OOP, Data Structures) × 6 Q&A each (short factual answers) +
    `pickViva(subject, n, seed)` seeded selection. UI: practice cards with
    reveal-answer + "generate set" with separated answer key. Known: every
    bank entry has non-empty q and a; pickViva("DBMS", 3, 42) returns 3
    distinct DBMS questions (assert membership in bank).
52. **project-synopsis-outline-maker** "Project Synopsis Outline Maker"
    logic: `synopsis(opts)` {title, domain, problem, objectives (lines),
    modules (lines), tech, teamSize} → structured synopsis text with numbered
    sections (Introduction, Problem Statement, Objectives, Proposed System,
    Modules, Technology Stack, Expected Outcome). Known: assert all section
    headings present and objectives appear as a numbered list.
53. **project-demo-script-outline-maker** "Project Demo Script Outline Maker"
    logic: `demoScript(opts)` {project, presenter, totalMinutes, features
    (lines)} → timed outline: Introduction (10%), Problem (10%), each feature
    an equal share of 60%, Q&A buffer (20%) — times rounded to whole minutes
    and adjusted to sum exactly to totalMinutes (put rounding remainder in
    the feature block). Known: totalMinutes 10, 2 features → sections sum to
    10; assert sum and that both feature names appear.

## Tests & integration (coordinator does after cluster files land)

- Merge frag JSONs into tools.json (developer 100 → 153, total 734 → 787).
- build.mjs: add the 5 new files to SCRIPTS after tools-b8-units.js;
  CACHE_VERSION toolkaro-v7 → toolkaro-v8.
- tests/smoke.mjs: append the 5 cluster test blocks under a
  "Batch 9 logic assertions" banner.
- Run `node build.mjs`, then `node tests/smoke.mjs` — all must pass.
- README counts + PROGRESS.md Batch 9 section (coordinator writes).
