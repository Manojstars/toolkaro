# Batch 7 (Maths Lab) — shared build spec

You are building ONE module file for ToolKaro Batch 7 plus ONE catalogue fragment.
Study these existing files first to copy the patterns exactly:
- `js/core.js` — TK.register(id, renderFn, logic), TK.el, TK.esc, TK.calcTool, TK.textTool, TK.toast, TK.downloadText.
- `js/tools-b6-study.js` — the model module: IIFE, "use strict", pure logic functions, render functions with pre-filled examples, live update on input, `statGrid`/`errHtml` helpers defined in-file, logic passed as the 3rd argument to TK.register.
- `tools.json` — catalogue entry shape: {"id","name","cat","desc","kw"}.

## Hard rules
- ONLY create the two files assigned to you. Do NOT edit tools.json, build.mjs, tests, README or any other file.
- Plain JavaScript, no imports, no external libs. IIFE + "use strict". Original code and copy.
- Every logic function is pure and deterministic, throws `new Error("plain-language message")` on invalid input (non-numeric, division by zero, negative under a root, out-of-domain) — never returns NaN/Infinity silently.
- Number formatting helper (define in your file): `fmt(n)` → if not finite, throw; round to 6 decimal places via parseFloat(n.toFixed(6)), return the number (renders use String(fmt(x)) or fmt itself returning string — be consistent within your file; tests only call logic, which must return NUMBERS (rounded to 6dp where irrational) or the documented strings/objects, NOT formatted strings, except where the spec says a field is a string).
- Every logic result object includes `steps`: an array of human-readable working steps (strings) that show formula → substitution → result. The render must display the steps under a "Working" heading, plus the answer prominently (statGrid or equivalent).
- Renders: custom wrap like tools-b6-study.js (label.fld fields with the worked-example defaults from the spec, a `.tool-out` div, live update on "input"/"change", try/catch → errHtml). Pre-filled defaults MUST be the worked example given in the spec so the page opens already solved.
- Where the spec notes a scope limit, the render must show that note on the page (class "note").
- Fragment JSON: an array, in the order listed, of {"id","name","cat":"maths","desc","kw"} — desc = one plain sentence (mention step-by-step working where relevant), kw = space-separated search keywords (include the plain name words + common synonyms).

## Test contract
The parent will write tests against your logic using EXACTLY the signatures and return fields in your cluster section of the task message. Implement them literally — field names, types and rounding (6dp for irrational numbers) matter. If a spec example gives an expected value, your logic must reproduce it.
