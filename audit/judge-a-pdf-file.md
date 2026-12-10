# ToolKaro Quality Audit — Judge A — PDF (62) + File (34) = 96 tools

Method: read every implementation (`js/tools-pdf.js`, `tools-b3-pdf.js`, `tools-b5-pdf.js`, `tools-b12-pdf.js`, `tools-b12-files.js`, `tools-b15-docs.js`, `tools-b15-convert.js`, `tools-batch2.js`, `tools-misc.js`, `tools-b3-util.js`, `js/core.js`), then exercised the tools in a JSDOM harness (same pattern as `tests/smoke.mjs`) with a purpose-built 2-page fixture PDF (title, headings, two-column section, table, list) plus round-trip fixtures for DOCX/PPTX/ODT/RTF/EPUB and direct calls to every exposed `logic` function. Outputs quoted below are actual outputs, not impressions.

**Category averages: PDF 5.9 / 10 · File 6.0 / 10 · Combined 5.9 / 10**

Verdict counts (96): **keep 36 · fix 53 · rebuild 2 · remove 5**. Only about a third of this catalogue is shippable as-is. The pattern is consistent: the pdf-lib page-surgery tools are mostly real and competent; the "inspector" cluster and the text-reconstruction converters are filler or actively misleading; and several tools are duplicates of each other wearing different names.

---

## 1. Full score table

### PDF (62)

| id | score | verdict | one-line reason |
|---|---|---|---|
| merge-pdf | 7 | keep | Works correctly; but no drag-reorder despite "in the order you choose" copy — order is picker order only |
| split-pdf | 6 | fix | Works, but its `parseRange` silently ignores bad tokens and duplicates pages instead of erroring |
| rotate-pdf | 7 | keep | Correct whole-document rotation incl. existing rotation; no per-page selection or preview |
| images-to-pdf | 5 | fix | Page size = image pixels as PDF points (a 4000px photo becomes a 55-inch page); no A4/Letter fit, margins or orientation |
| pdf-to-images | 6 | fix | Fixed scale-2 render, no DPI/format/quality choice, always a ZIP — strictly worse duplicate of pdf-to-png |
| pdf-page-numbers | 7 | keep | Works; only 4 positions, no start-offset, no skip-first-page, no font/size control |
| extract-pdf-pages | 7 | keep | Works; shares split-pdf's silently-clamping range parser |
| pdf-info | 6 | fix | Only page 1's size, no Subject row, no per-page info, no copy/export |
| pdf-to-text | 4 | fix | Joins every text item with a space — an entire page comes out as one unbroken blob, all line structure destroyed |
| text-to-pdf | 4 | fix | Non-ASCII replaced with "?" (é, Hindi, emoji all die), char-count wrapping, empty input silently makes a blank PDF |
| delete-pdf-pages | 5 | fix | Fires immediately on file drop with the spec pre-filled "2" — drops a file, page 2 is deleted and downloaded with no confirmation |
| reverse-pdf-pages | 8 | keep | Simple, correct, instant |
| pdf-viewer | 5 | fix | One page, preset zooms only, no page-number input, thumbnails, search or fit-to-width; file loading via a MutationObserver hack |
| compress-pdf | 5 | fix | Re-renders pages as JPEG (honestly disclosed) but never shows the output size or saving %, and can return a *larger* file with no warning |
| reorder-pdf-pages | 6 | fix | Typing "3,1,2" instead of thumbnails; duplicate entries accepted (`1,1,2` verified) and unlisted pages silently appended |
| duplicate-pdf-pages | 6 | fix | Output contains *only* the duplicated pages — every unchosen page is dropped, which the copy never warns about |
| pdf-page-organizer | 6 | fix | Same job as reorder with ↑/↓ buttons; text rows instead of page thumbnails, so you organise blind |
| pdf-annotator | 6 | fix | Works and flattens honestly; no freehand, colours, or erase — undo only; every mark triggers a full page re-render |
| sign-pdf | 6 | fix | Stamps the whole 360×120 pad canvas (mostly blank) at 180pt wide, shrinking the actual signature; no on-page placement preview |
| remove-pdf-metadata | 6 | fix | Clears the 6 Info fields but not creation/modification dates or XMP metadata — "clean" is overstated |
| pdf-size-analyzer | 5 | fix | Per-page numbers are re-save artefacts (disclosed) and image/font counts come from a regex over `obj.toString()` — unreliable, often 0 |
| add-pdf-watermark | 6 | fix | One centred stamp per page, no tiling; 45° rotation pivots on the text origin so the diagonal stamp sits off-centre |
| extract-pdf-images | 5 | fix | Re-encodes everything to PNG via canvas — not the "actual embedded images" (JPEGs bloat, CMYK/16-bit silently skipped) |
| pdf-screenshot | 7 | keep | Does exactly what it says at 150/300 DPI; PNG only, out-of-range page silently clamped |
| compare-pdfs | 5 | fix | Text-only, set-based line diff (duplicate lines counted wrong), no visual diff, no export, no diff highlighting |
| redact-pdf | 8 | keep | Genuinely secure — redacted pages rebuilt as images, copy is honest about untouched pages; only gripe is 144-DPI render quality |
| pdf-header-footer | 6 | fix | Centre-aligned only, no left/right split, no skip-first-page, no size control |
| add-date-to-pdf | 6 | fix | A one-trick subset of header-footer; one date format, no accompanying text |
| bates-numbering | 7 | keep | Logic verified (`CASE-000001`…`CASE-000042`); no suffix, size or colour options |
| flatten-pdf-form | 7 | keep | Works, lists flattened field names, honest no-fields path |
| pdf-structure-inspector | 5 | fix | Mostly pdf-info again; encryption/linearized detection is a head+tail string-scan heuristic, object count can fall back to "n/a" |
| pdf-page-counter | 8 | keep | Multi-file, per-file error handling, correct totals |
| pdf-page-size-orientation | 6 | fix | Correct numbers but never names the size — users get "595 × 842 pt" instead of "A4" |
| pdf-version-checker | 4 | remove | Reads one header line; a whole tool for a fact pdf-info/structure-inspector already surface |
| pdf-font-inspector | 4 | fix | Raw `/BaseFont` scan misses fonts in compressed object streams (most modern PDFs); PDF.js `commonObjs` fallback is an internal-API gamble |
| pdf-attachment-extractor | 6 | fix | Works via PDF.js; no file sizes shown before download |
| pdf-color-space-inspector | 3 | remove | Regex over the raw (mostly compressed) file bytes — finds nothing on typical PDFs, or meaningless counts in binary noise |
| markdown-to-pdf | 6 | fix | Headings/lists survive; links, code, tables and inline emphasis are stripped by `stripMarkdown` |
| html-to-pdf | 4 | fix | Tested: a `<table>` and a `<div>` collapse into one paragraph "cell1 cell2 divtext" — tables and block structure destroyed |
| pdf-word-counter | 6 | fix | Accurate per-page counts; a scanned PDF silently reports 0 words with no "this looks like a scan" warning |
| pdf-to-html | 5 | fix | Plain text paragraphs inside `<section>`s — no headings, links or structure; download-only, no preview |
| pdf-presentation-mode | 4 | remove | pdf-viewer plus a fullscreen button — a duplicate tool, not a product |
| pdf-to-webp | 6 | fix | Works; one of three near-identical render tools (webp/jpg/png) with inconsistent single-file/ZIP behaviour |
| pdf-to-jpg | 7 | keep | Works, DPI choice, sensible ZIP behaviour |
| pdf-to-png | 7 | keep | Works, DPI choice; overlaps pdf-to-images which should be merged into it |
| extract-odd-even-pages | 8 | keep | Logic verified for odd/even; clean error when no such pages |
| n-up-pdf | 6 | fix | Layout math verified, but cell layout is computed from page 1's size for every page, and the source is re-parsed via `embedPdf` once per page (slow/hangs on large files) |
| pdf-booklet-maker | 7 | keep | Imposition verified correct for 5 and 8 pages incl. blank padding; assumes uniform page size |
| crop-pdf | 6 | fix | Sets a crop box only (honestly disclosed); same margins on every page, no visual preview, units are raw points |
| resize-pdf-pages | 7 | keep | Correct fit-and-centre scaling to named sizes + custom |
| add-margins-to-pdf | 7 | keep | Correct; uniform margin only |
| merge-front-back-scans | 7 | keep | Interleave verified incl. unequal counts; no "backs not reversed" option for ADF scanners that already order them |
| pdf-studio | 5 | fix | A link grid to the other PDF tools plus a merge button; shows only page 1's size per file; "workspace" oversells a list |
| pdf-editor | 5 | fix | Its "Cover / redact box" is a black rectangle drawn *over* live text — the text underneath is still extractable; calling anything in an editor "redact" that isn't is dangerous |
| notes-to-printable-pdf-maker | 8 | keep | The best of the batch: real title block, headings/bullets, binding margin, page numbers, prefilled worked example, 100k-char limit with a clear error |
| handwritten-notes-page-arranger | 7 | keep | Real rotation via canvas, fit math verified, honest limits (30 files / 25 MB / 100 MB) enforced |
| pdf-form-field-counter | 8 | keep | Correct type detection via `instanceof`, proper encrypted/corrupt error messages, 50 MB cap enforced |
| print-cost-estimator-for-notes | 7 | keep | Arithmetic verified (100 pp, 2 copies, 20 colour → ₹800 breakdown); clear itemisation |
| pdf-to-excel | 3 | rebuild | See deep dive — any full-width line bridges every column into one; a real report page came out as a single column of merged strings |
| fill-pdf-form | 8 | keep | Real AcroForm fill for text/checkbox/dropdown/radio, honest scanned-form dead-end, flatten option |
| pdf-to-word | 2 | rebuild | See the special report (§4) — text dump in a .docx wrapper: no headings, columns interleave into word salad, tables flatten to one line |
| pdf-to-pptx | 4 | fix | Verified: one slide per page where "bullets" are entire merged paragraphs, the table becomes one bullet, column text interleaves; title is just the first line, truncated at 110 chars |

### File (34)

| id | score | verdict | one-line reason |
|---|---|---|---|
| zip-creator | 6 | fix | No per-file remove (clear-all only); adding two files with the same name silently overwrites the first in JSZip |
| zip-extractor | 4 | remove | Strictly worse duplicate of archive-browser: no sizes, no search, no preview, no folder info |
| file-inspector | 6 | fix | Overlaps file-hash + file-type-detector; shows first-bytes hex with no interpretation; hashes whole file in memory |
| file-hash-checksum | 6 | fix | SHA-256 only, and no "paste the expected hash" compare box — the main reason anyone hashes a file |
| file-compare | 6 | fix | Binary identical/different verdict only; hashes truncated to 24 chars in the output; no text diff, no size table |
| duplicate-file-finder | 6 | fix | Correct hash grouping, but loads every file fully into memory and never totals the reclaimable space |
| file-type-detector | 4 | fix | Verified false alarm: every .docx/.xlsx/.pptx/.epub is reported "ZIP archive — extension does NOT match content", frightening users about normal files |
| file-size-analyzer | 7 | keep | Correct totals/average/largest/by-type breakdown, verified |
| batch-rename | 6 | fix | Token engine verified, but the collision fallback appends " (2)" *after* the extension (`photo-001.jpg (2)`), breaking the file type |
| folder-overview | 6 | fix | Click-to-pick only (no drag-drop of a folder), no export of the summary |
| archive-browser | 7 | keep | Search + preview + extract works; relies on JSZip's private `_data.uncompressedSize`, preview of a binary entry shows mojibake instead of refusing |
| hex-viewer | 6 | fix | Correct dump (verified), but reads the entire file into RAM and offers no offset jump or byte search |
| assignment-file-namer | 7 | keep | Verified output `2026-12-08_CS101_Asha-Sharma_23_Assignment-1.pdf`; note the default date is hard-coded `2026-12-08` in the form and will go stale |
| submission-checklist-maker | 5 | fix | 4–8 generic sentences in a read-only textarea the user cannot actually tick off — a checklist you can't check |
| file-size-reducer-planner | 5 | fix | Honestly labelled as a planner, but the advice is generic and doesn't link to the site's own compress-pdf / image tools that would do the job |
| folder-structure-maker-for-projects | 5 | fix | Only 3 fixed templates and no way to add/rename a folder — the one customisation every user needs is missing |
| zip-submission-pack-maker | 7 | keep | Manifest, 200 MB cap and required-file tick-off all work; required-file matching is exact-filename only |
| file-format-guide-finder | 5 | fix | Good content for the 14 formats covered; heic/webp/xls/docx-adjacent staples missing (heic throws the "not covered" error, verified) |
| document-word-goal-tracker | 6 | keep | Arithmetic correct incl. target-reached case; "today's progress" percentage is uncapped (can show 340%) |
| viva-file-contents-maker | 4 | remove | A contents page *with no page numbers*, delivered as plain text — the single feature a contents page exists for is absent |
| epub-to-pdf | 5 | fix | Verified: nested `<li><p>` text is extracted twice, and each chapter heading appears twice (once as title, once as first line of text) |
| docx-to-pdf | 5 | fix | The source file's name is typeset as a 17pt heading on page 1 of every output; tables become "a \| b" text lines; bold/italic are dropped entirely |
| docx-to-text | 7 | keep | Verified extraction incl. tables (tab-joined); headers/footers/footnotes silently absent beyond the generic note |
| docx-to-html | 7 | keep | Verified headings/bold/tables; every list item gets its own `<ul>` and there is no styling at all |
| docx-to-markdown | 7 | keep | Verified; hyperlinks lose their URLs, nested lists flatten, underline dropped |
| text-to-docx | 7 | keep | Produces a real, valid .docx (round-trip verified); no font/size choices |
| markdown-to-docx | 6 | fix | Verified: lists become literal "• " paragraphs, not Word lists (no numbering.xml — the `listNo` counter in the writer is dead code); Markdown tables are not parsed at all |
| html-to-docx | 6 | fix | Headings/tables/bold survive (verified); link URLs and nested-list structure are lost, table-cell formatting dropped |
| pptx-to-text | 7 | keep | Slide order correctly numeric (slide2 before slide10); notes/charts excluded and disclosed |
| pptx-to-pdf | 5 | fix | Wrapped lines past the bottom of a slide page are silently skipped — long slides lose text with no continuation page and no warning |
| odt-to-text | 7 | keep | Verified heading/paragraph extraction; output flattens heading levels to plain paragraphs |
| rtf-to-text | 8 | keep | The best parser in the file set: CP1252, `\uN`, destinations and emphasis all verified, incl. round-trip through text-to-rtf |
| rtf-to-html | 7 | keep | Emphasis survives (verified); everything is a `<p>` — no heading detection |
| text-to-rtf | 7 | keep | Round-trip verified (`Café — test` survives exactly); plain by design and says so |

---

## 2. Deep dives — every tool scored ≤ 6 or verdicted fix / rebuild / remove

### pdf-to-word (2, rebuild) — see §4, the special report.

### pdf-to-excel (3, rebuild)
**Evidence.** On my fixture page (title + prose + a clean 3-column table), `itemsToGrid` returned **13 rows, every one a single cell**:
```
["Quarterly Sales Report 2026"] … ["Region Sales Growth"] ["North 1200 12%"] ["South 950 8%"]
```
The table was never split into columns at all. Cause, in the code: column boundaries are built by merging the horizontal interval `[x, x+w]` of *every item on the page* with a 10pt bridge. Any full-width item (a title, a sentence) bridges the gaps between the table's columns, and interval-merging is transitive — so one wide line collapses the whole page into a single column. On a table-only page the same code works well (verified: `[["Region","Sales","Growth"],["North",1200,12],…]`, though `"1,050"` stays a string and a `%` value stays text), which is exactly the demo case — and exactly not a real document.
**Fix.** Rebuild column detection per row-band, not per page: (1) segment the page into blocks by large vertical gaps; (2) within a block, derive columns from the *recurring* x-start positions across ≥3 rows (histogram of item starts, cluster within 4pt), never from interval union; (3) a row whose single item spans >80% of the block width is a title row, emitted as its own merged row and excluded from column inference; (4) numeric parsing must handle `1,050`, `(42)` negatives and trailing `%` (store value + % format). Until then, do not ship this under the name "PDF to Excel".

### pdf-color-space-inspector (3, remove)
Scans the raw file decoded as latin1 for `/DeviceRGB` etc. Modern PDFs compress their object streams, so the dictionaries this looks for are usually inside FlateDecode data — the tool finds nothing, or counts coincidental byte sequences in binary streams and presents them as "occurrences". There is no fix within this approach; a real version needs a PDF parser that walks page resource dictionaries (PDF.js `page.getOperatorList` + resources). Remove it and fold a correct version into pdf-structure-inspector later.

### pdf-to-text (4, fix)
`parts.push("— Page " + p + " —\n" + tc.items.map(i => i.str).join(" "))` — every item on the page joined with a single space. A two-column, multi-paragraph page comes out as one paragraph-length line; headings, lists and tables are indistinguishable. The site's own b3 `pageText()` helper already groups items into lines by y-coordinate.
**Fix.** Replace the join with the line-grouping algorithm from `tools-b3-pdf.js` `pageText()` (group by `transform[5]` within 2pt, join lines with `\n`, blank line when the y-gap exceeds ~1.8× the line height). That is a copy-paste-class fix.

### text-to-pdf (4, fix)
`line.replace(/[^\x20-\x7E]/g, "?")` — every character outside printable ASCII becomes a literal `?`: accented Latin, Hindi, Tamil, emoji, curly quotes, en-dashes. On an Indian student-tools site this is a first-order defect. Wrapping is by character count (88) against a proportional font, and empty input produces a blank one-page PDF with the note "Building your PDF…".
**Fix.** (1) Use the WinAnsi cleaning already used elsewhere (`cleanForPdf` in tools-b15-docs.js keeps Latin-1, so é/–/“” survive) and strip only the rest, with a note when characters were replaced. (2) Throw on empty input like every other tool. (3) Wrap by measured width (`font.widthOfTextAtSize`), not character count.

### pdf-version-checker (4, remove)
Reads `%PDF-x.y` from the first 1 KB and re-parses the file to show a page count. Both facts are already shown by pdf-info and pdf-structure-inspector. It is catalogue padding. Remove; redirect its URL to pdf-structure-inspector.

### pdf-font-inspector (4, fix)
Two unreliable sources: PDF.js `page.commonObjs._objs` (a private internal, keyed by `g_font*` heuristics) and a raw-text `/BaseFont` regex over the whole file — which cannot see fonts declared in compressed object streams, i.e. most files produced by Word/Chrome/LaTeX today. It also reports no embedded/subset status, which is the actual question users have ("can I send this PDF to print?").
**Fix.** Walk each page's resources via PDF-lib (`page.node.Resources().lookup(PDFName.of('Font'))`) and enumerate the font dictionaries from the parsed object store — PDF-lib has already decompressed everything — reading `/BaseFont`, `/Subtype` and whether a `/FontFile*` entry exists in the font descriptor. Drop the raw scan entirely.

### html-to-pdf (4, fix)
**Evidence.** `htmlToBlocks("<h1>T</h1><p>Para</p><table>…<td>cell1</td><td>cell2</td>…</table><div>divtext</div>")` returned:
```
[{h1 "T"}, {p "Para"}, {p "cell1 cell2 divtext"}]
```
The table's cells and the following div were fused into one paragraph because the converter is regex tag-stripping: `</p>` and `<li>` get newlines, `</td>`, `</tr>`, `</div>` get nothing.
**Fix.** Parse with `DOMParser` (as `blocksFromHtml` in tools-b15-convert.js already does — reuse it) and emit table blocks as ruled text rows or a drawn grid in `blocksToPdf`; treat `div/section/article/tr` as block boundaries. Minimum viable fix: add `\n` replacements for `</div> </tr> </section> </blockquote>` and join `</td>` with `" | "`.

### pdf-presentation-mode (4, remove)
`viewerTool(root, true)` — the identical viewer with one extra fullscreen button. Two catalogue entries, two URLs, one product. Remove and add the fullscreen button to pdf-viewer.

### file-type-detector (4, fix)
**Evidence.** `detect([0x50,0x4B,0x03,0x04,…], "report.docx")` →
```
{type:"ZIP archive", extension:"docx", match:false, note:"Warning: the file extension (.docx) does not match the actual content (ZIP archive). The content wins…"}
```
Every OOXML file (.docx/.xlsx/.pptx) and every EPUB is a ZIP container, so the tool's headline feature — flagging renamed files — fires falsely on the most common files a student will drop on it.
**Fix.** When the signature is ZIP, peek inside with JSZip (already vendored): if the archive contains `word/document.xml` → "Word document (.docx)"; `xl/workbook.xml` → Excel; `ppt/presentation.xml` → PowerPoint; `META-INF/container.xml` + OPF → EPUB; `AndroidManifest.xml` → APK; otherwise plain ZIP. Only flag a mismatch after container refinement.

### zip-extractor (4, remove)
Lists file names with a Download button. archive-browser does that plus sizes, folders, search and text preview. Keeping both splits SEO and confuses users. Remove; redirect to archive-browser.

### viva-file-contents-maker (4, remove)
Outputs a text list: subject, "Certificate", "Acknowledgement", numbered experiment titles. A contents/index page's entire purpose is *page numbers*, and there is no field to enter them and no printable/PDF output. As built it is a form that re-types what the user just typed. Remove, or rebuild as: experiment + page-number inputs → a formatted A4 PDF index page (the notes-to-printable-pdf-maker engine already exists).

### pdf-to-pptx (4, fix)
**Evidence** (fixture page 1, via `itemsToSlide`): title `"Quarterly Sales Report 2026"`, bullets = `["Executive Summary", "Revenue grew strongly…", "Left column line one is here Right column starts now here Left column line two follows…", "Key Findings", …, "Region Sales Growth North 1200 12% South 950 8%"]`. It inherits pdf-to-word's paragraph reconstruction wholesale, then calls the first paragraph the title. The generated slides also prepend a literal "• " to each bullet inside a plain text box (no real bullet formatting), and body text is a single 17pt autofit box — a dense page becomes an unreadable wall.
**Fix.** (1) Reuse a fixed paragraph/column reconstruction (see §4). (2) Title = the largest-font line on the page (items carry `h`), not the first paragraph. (3) Cap bullets per slide (split a page into 2 slides past ~7 bullets / 600 chars) and drop table blocks into a real slide table or omit them with a note. (4) Use a title+content layout with real `<a:buChar>` bullets instead of literal "• " characters.

### epub-to-pdf (5, fix)
**Evidence.** Minimal EPUB fixture with `<ul><li><p>Nested list para</p></li></ul>` parsed to chapter text `"Chapter 1\nFirst para text.\nNested list para\nNested list para"` — duplicated, because `querySelectorAll("p, h1…, li, blockquote")` matches both the `li` and its child `p`. Also each chapter's `title` is drawn as a heading by `epubToPdf` *and* is the first line of `ch.text` (the `h1` is in the block list), so every chapter heading prints twice.
**Fix.** In `parseEpub`: skip any matched block that is contained inside another matched block (`if (b.parentElement.closest('p,h1,h2,h3,h4,h5,h6,li,blockquote')) return;` while iterating), and drop the first paragraph when it equals the chapter title.

### docx-to-pdf (5, fix)
The render path calls `blocksToPdf(r.blocks, baseName(name, ""))`, and `blocksToPdf` typesets any truthy `title` as a 17pt bold heading — so every converted PDF is headed by the *file name* ("quarterly-report") in large type, content the user never wrote. Tables render as `row.join("  |  ")` wrapped text; `blocksToPdf` uses only `runsText()`, so bold and italic — which the DOCX parser carefully extracted — are thrown away (an italic font is never even embedded).
**Fix.** Pass `""` as the title (the document's own first heading is already a block). Render table blocks as a drawn grid (column widths from content length, as `sheetsToPdf` in tools-b15-docs.js does). Honour run formatting by splitting wrapped lines back into runs, or at minimum render heading blocks and bold runs with the bold font.

### compress-pdf (5, fix)
The note honestly says text stops being selectable, but the result message reports only the *original* size: `"Compressed by re-rendering N page(s) at 110 DPI. Original: 4.2 MB."` The user is never told the new size — for a compression tool, the one number that matters. On a text-only PDF, 110-DPI JPEG re-rendering routinely produces a *larger* file, and the tool will still call it "Compressed".
**Fix.** Capture the output blob size in `savePdf`'s caller, display `X → Y (−Z%)`, and if `Y ≥ X` say so plainly and suggest the 72-DPI setting or keeping the original. Add a "keep text (lossless re-save)" mode that just re-saves via PDF-lib and strips metadata for the many PDFs where that alone helps.

### pdf-size-analyzer (5, fix)
Per-page sizes come from saving each page as a standalone PDF (the note admits shared resources are counted repeatedly — on a 50-page report from Word the "per-page" numbers are dominated by the same embedded font copied 50 times, so the column is close to meaningless). Image/font counts regex `obj.toString()` on pdf-lib objects, which for most object types does not serialise the dictionary text being searched — counts of 0 on image-heavy files are expected behaviour of this code.
**Fix.** Count images/fonts from the parsed object store properly: iterate `doc.context.enumerateIndirectObjects()`, resolve each object, and test `obj.dict.get(PDFName.of('Subtype'))` etc. via the pdf-lib API instead of string matching. For per-page weight, attribute shared resources once (list them separately as "shared overhead") instead of per page.

### pdf-viewer (5, fix)
Preset zoom select (75/100/150/200%), no fit-to-width, no jump-to-page input, no thumbnails, no text layer/search. File loading is wired by observing the file-list DOM node with a MutationObserver — fragile and it re-loads the PDF on any list mutation. 
**Fix.** Add: page-number input with Enter-to-jump, fit-width/fit-page zoom computed from the stage width, and a thumbnail strip rendered once at scale 0.15. Replace the MutationObserver with the scaffold's existing `onFiles` callback.

### pdf-studio (5, fix)
The "workspace" is: a dropzone, a table showing each file's page count and *first-page* size, up/down/remove, a merge button, and a grid of links to the other 61 PDF tools. The merge button's handler has no try/catch and no progress state. It duplicates merge-pdf with fewer safeguards.
**Fix.** Either make it a real workspace (per-file page ranges, per-page sizes, merge with progress + error surfacing, split/rotate shortcuts per file) or demote it to a category landing page and stop listing it as a tool.

### pdf-editor (5, fix)
The tool select offers "Cover / redact box (drag)". Export draws an opaque black `drawRectangle` over the page content — the original text remains in the content stream and can be selected, copied and extracted from the "redacted" file. Next to a genuinely secure redact-pdf tool on the same site, this label is a safety hazard: a user redacting a bank statement here would leak everything.
**Fix.** Rename the tool option to "Cover box (visual only — text underneath remains in the file)" and add a one-line warning under the stage pointing at Redact PDF for real redaction. Also: the image stamp is hard-coded 120×80pt regardless of the image's aspect ratio (distorts logos/signatures), and Rotate changes only a label — the preview never re-renders rotated, so users export blind. Fix the stamp to preserve aspect (fit within 120×120) and pass `rotation:` to `getViewport` in `draw()`.

### pdf-structure-inspector (5, fix)
`parsePdfHeader(text + "\n" + tail)` concatenates the first 1 MB and last 64 KB into one string and then applies header regexes to the join — the linearized check can match across the seam, and `hasEncrypt` slices the *combined* string. Beyond that it is pdf-info with three extra rows.
**Fix.** Run version/linearized checks on the head slice only and the encrypt check on the tail slice only (the helper already accepts separate inputs — `parsePdfHeader` in the b15 code path does this correctly). Add genuinely structural facts pdf-info doesn't have: outline presence/count, embedded files, JavaScript flag, form presence, tagged-PDF flag — all readable from the pdf-lib catalog.

### images-to-pdf (5, fix)
Each image becomes a page of `[img.width, img.height]` *points* — pixel dimensions used as physical dimensions. A phone photo (4032×3024) becomes a 56×42-inch page, which some printers/readers mishandle and which makes the "PDF" useless for printing/sharing at sane sizes. Non-JPEG/PNG formats are normalised through a canvas to PNG, so a folder of WebP screenshots balloons.
**Fix.** Add a page-size select (Fit image / A4 / Letter) — for A4/Letter, scale the image to fit inside the page with a margin and centre it (the handwritten-notes-page-arranger already implements exactly this fit math — reuse `fitInto`). Keep "original size" as an explicit option.

### delete-pdf-pages (5, fix)
The page-spec input is rendered *above* the dropzone with default value `"2"`, and the handler runs on file drop: a user testing the tool with the default untouched deletes page 2 and gets a download immediately. Out-of-range numbers are silently ignored, so "2, 99" on a 3-page file reports success without mentioning 99.
**Fix.** Require an explicit "Delete pages" button click (like every other tool on the site), default the spec to empty with the placeholder as the example, and report which requested pages were out of range.

### extract-pdf-images (5, fix)
Copy claims it pulls "the actual embedded images out of a PDF at their stored resolution". Implementation decodes via PDF.js operator lists and re-encodes through a canvas to PNG: JPEGs are re-encoded (larger, generational loss is nil for pixels but bytes are not the original), CMYK and 16-bit images throw inside the per-image try/catch and are silently skipped, and the same image reused on 10 pages is extracted 10 times.
**Fix.** Honest copy ("decoded and saved as PNG") plus: de-duplicate by image object name across pages, count and report skipped/undecodable images by page, and preserve JPEGs by extracting the raw DCT stream via pdf-lib for `/DCTDecode` images where feasible.

### pdf-info (6, fix)
Add Subject, per-page sizes (or first/last page size), PDF version and encryption flag — all available from the already-loaded document — plus a "Copy summary" button. Currently it is the thinnest of the three overlapping info tools.

### split-pdf (6, fix)
Its private `parseRange` (tools-pdf.js) differs from the b3 one: no de-duplication (`1,1` yields page 1 twice) and non-numeric tokens are silently skipped, so a typo like `1-3, x` succeeds without telling the user part of their input was ignored. Fix: use the b3 `parseRange` (dedupes) and throw on any non-empty token that doesn't match `\d+(-\d+)?`.

### reorder-pdf-pages (6, fix)
`parsePageOrder("1,1,2", 3)` → `[0,0,1]` (verified) — duplicates pass, then the tool appends missing pages and reports a "reorder" that actually duplicated page 1. Fix: reject duplicates with "Page N appears twice", and replace the text field with the organizer's list UI + thumbnails (or merge the two tools).

### duplicate-pdf-pages (6, fix)
The output PDF contains only the chosen pages ×N — the rest of the document is gone. If that's the intent, the result message must say "Saved a new N-page PDF containing only the duplicated pages"; if it isn't, the plan should insert copies after each original in the full document. Pick the second: it matches the stated use cases (forms, labels, handouts are usually extracted — but "duplicate pages" in Smallpdf/iLovePDF keeps the document whole). At minimum fix the copy.

### pdf-page-organizer (6, fix)
No thumbnails: rows say "Position 3 — original page 7" and nothing else, so organising a scanned document means memorising page numbers from another viewer. Fix: render each page once at scale ~0.2 with PDF.js into the row (pdf-page-organizer already loads the file with pdf-lib only — add the PDF.js pass), cache the canvases, and allow drag in addition to ↑/↓.

### pdf-annotator (6, fix)
Marks are stored correctly and export math (y-flip) is right, but: no colour choices, rectangle/highlight only, note text capped at 120 chars and single-line, and every pointer-up triggers a full `page.render()` — on a 300-DPI-scanned page this is visibly laggy. Fix: paint marks onto an overlay canvas without re-rendering the page bitmap; add a colour select (the export already takes rgb values).

### sign-pdf (6, fix)
The pad is 360×120 CSS-boxed with a white background style but a transparent canvas; the exported PNG is the *entire pad* including untouched blank area, drawn at fixed 180pt wide — a signature written in one corner comes out tiny and offset within its box. Fix: trim the canvas to the ink bounding box before embedding (scan `getImageData` alpha), then scale the trimmed image to 160pt wide preserving aspect. Also add a live placement preview — currently the first time you see the signature on the document is in the downloaded file.

### remove-pdf-metadata (6, fix)
`setTitle("")` etc. clear the Info dictionary, but `getCreationDate/getModificationDate` still return the originals in the output (pdf-lib preserves the dates unless set), and any XMP metadata stream (`/Metadata` in the catalog) is copied untouched — a "cleaned" file can still carry the full XMP packet with authoring-tool history.
Fix: `doc.setCreationDate(new Date(0))`-equivalent (or delete the keys via `doc.infoDict.delete(...)`), and `doc.catalog.delete(PDFName.of('Metadata'))`; then verify with pdf-info in the result message.

### add-pdf-watermark (6, fix)
One stamp, centred horizontally at mid-page; with 45° rotation pdf-lib rotates around the draw origin, so the text's centre is no longer the page centre — long watermarks drift off-page. No tiling, which is what "watermark" means on Smallpdf/iLovePDF (a grid covering the page so it can't be cropped out).
Fix: compute the rotated bounding box and offset x/y so the text centre lands on the page centre, and add a "Tile across page" checkbox that stamps a 3×3 grid at the chosen opacity.

### compare-pdfs (5, fix)
`textDiff` converts each side's lines to a *set*, so a line repeated 5 times counts once; "lines only in A/B" is therefore wrong on any document with repeated lines (headers, table rows). Page comparison is exact-string equality of the extracted text, so a reflowed but identical document "differs" everywhere.
Fix: multiset (count-aware) line diff, normalise whitespace before comparing, and show the first differing lines' actual content side by side — currently the user learns *that* page 4 differs, never *how*.

### pdf-header-footer / add-date-to-pdf (6, fix)
Both centre everything. Real headers need left (document title) + right (date) on the same line. Fix header-footer: three slots per line (left/centre/right inputs) and a "skip first page" checkbox (title pages shouldn't carry a running header); then add-date-to-pdf can be folded into it as a "insert today's date" button in any slot — as separate tools they are one feature wearing two URLs.

### pdf-word-counter (6, fix)
Add the zero-text guard every other extractor has: if total words = 0, show "No extractable text — this PDF is probably scanned images; use the OCR tool" instead of a confident grid of zeros.

### pdf-to-html (5, fix)
Output is the page text in `<section><h2>Page N</h2><p>…` — no title from the PDF metadata, no attempt at headings (large-font lines), no lists. Fix: reuse the paragraph reconstruction, promote lines whose font size (available in text items) exceeds the page median by ≥1.4× to `<h2>/<h3>`, and set `<title>` from the PDF title. Add an in-page preview before download.

### pdf-to-webp / pdf-to-images (6, fix)
Three tools (webp/jpg/png) share one factory and a fourth (pdf-to-images) does the same job worse. Consolidate: keep pdf-to-jpg and pdf-to-png (with a format select including WebP), remove pdf-to-images and pdf-to-webp as separate entries or make the format a select on one "PDF to Images" tool. pdf-to-images' fixed scale 2 (≈144 DPI) is also below its own screenshot tool's 300 DPI option.

### n-up-pdf (6, fix)
`nUpLayout` is called with `src.getPage(start)`'s size for every cell on the sheet — a PDF mixing A4 and Letter pages gets Letter pages scaled by A4's aspect (distortion, since `drawPage` is given both width and height from the A4-derived cell). And `out.embedPdf(bytes, [i])` is called inside the loop, re-parsing the entire source byte array for every single page — quadratic-feeling on a 200-page file.
Fix: embed all pages once (`embedPdf(bytes, indices)` a single time), and compute each page's own fit scale within its cell.

### crop-pdf (6, fix)
No preview and point units with no mm/inch alternative or common presets ("trim 10 mm", "remove white borders"). The disclosure that content is hidden, not deleted, is good. Fix: mm input converted to points, and a first-page preview with the crop rectangle drawn (the annotator's canvas code is reusable).

### pdf-page-size-orientation (6, fix)
Add a "matches" column naming the nearest standard size (A4/A5/Letter/Legal within 2pt tolerance) — one lookup table — and account for page rotation when reporting orientation.

### pdf-attachment-extractor (6, fix)
Show each attachment's size (`a.content.length`) and description before download; currently a name and a button only.

### markdown-to-pdf (6, fix)
`stripMarkdown` deletes link URLs, code formatting and inline emphasis, and tables pass through as literal `| a | b |` text lines. The result message discloses tables/images only. Fix: keep link text + URL in parentheses, render inline bold with the bold font by splitting runs (the b15 `mdInline` already does exactly this — reuse it), and either render pipe tables as aligned columns or disclose them in the note.

### pdf-font-inspector — see above (4, fix).

### zip-creator (6, fix)
Two same-named files: JSZip silently replaces the first entry — the user bundles `report.pdf` from two folders and loses one without any message. Fix: track names on add, auto-suffix duplicates (`report (2).pdf`) as batch-rename does, list per-file remove buttons, and show total size before creating.

### file-inspector (6, fix)
Merge or differentiate: as-is it's file-hash-checksum plus a name/size table plus unexplained hex. Fix: interpret the first bytes using file-type-detector's signature table (one line: "Starts with %PDF- — a PDF document") and drop the standalone hash (or keep hash and drop the separate hash tool — three tools currently answer "what is this file").

### file-hash-checksum (6, fix)
Add MD5/SHA-1/SHA-512 selection (WebCrypto covers SHA family; MD5 needs a small JS implementation) and, critically, an "expected hash" input that answers "✓ matches" / "✗ does not match" — the download-verification workflow is the tool's main real use and it currently makes the user eyeball 64 hex characters.

### file-compare (6, fix)
Show both files' sizes and full hashes (currently truncated to 24 chars with "…", so the displayed evidence can't actually be checked), and for two text files offer a line diff (the b3 `textDiff` exists). "Different files" with no further information is a dead end.

### duplicate-file-finder (6, fix)
`f.arrayBuffer()` on every file up front — a user dropping 2 GB of video gets a frozen tab/OOM. Fix: group by size first (free), hash only size-collisions, hash in chunks, and report "N duplicate sets wasting X MB" with an exportable list.

### batch-rename (6, fix)
Collision suffix bug: `name = name + " (" + i + ")"` produces `photo-001.jpg (2)` — extension no longer at the end, so the renamed file won't open by double-click on some systems. Fix: insert the suffix before the extension. Also surface collisions in the preview map (currently the preview shows the colliding names as if both were final).

### folder-overview (6, fix)
The custom dropzone only opens a picker (`webkitdirectory`); dragging a folder onto it does nothing, which users will try first. Fix: handle `dataTransfer.items` with `webkitGetAsEntry` traversal on drop, falling back to the picker. Add a "Download summary (.txt)" button.

### hex-viewer (6, fix)
Reads the whole file via `readAsArrayBuffer` before showing page 1 — a 500 MB file hangs the tab for a 512-byte view. Fix: `file.slice(offset, offset+8192)` per page (the File API makes this trivial) plus a go-to-offset field and byte-string search.

### submission-checklist-maker (5, fix)
The output is a read-only `<textarea>` of numbered "☐" lines — the user cannot tick anything in the tool; they must copy it elsewhere. Fix: render real checkboxes with state, a progress count ("3 of 7 done"), and persist to localStorage; keep copy/download as secondary actions.

### file-size-reducer-planner (5, fix)
The maths is right and the honesty ("this tool does not shrink your file") is exemplary — but then it sends the user off to unspecified other apps when ToolKaro itself has compress-pdf and image compressors. Fix: deep-link the relevant in-site tool per file type with the target size pre-communicated ("Open Compress PDF →"), and add per-type realistic expectations ("a scanned PDF at 150 DPI typically falls 60–80%").

### folder-structure-maker-for-projects (5, fix)
Three hard-coded templates (web/report/data) with 3–6 folders each and no editing: a user who needs `src/components` or `chapters/drafts` cannot add them. Fix: make the tree an editable textarea (one path per line) that the ZIP builder consumes, keeping the templates as starting presets. Also the tree glyph logic mis-indents nested `data/raw` children (depth is computed from the full path, so sibling subfolders render at inconsistent levels) — rebuild the tree from a real path tree.

### file-format-guide-finder (5, fix)
14 formats, all student staples — but no `.heic` (the default iPhone photo format, and this site has HEIC tools elsewhere), `.webp`, `.xls`, `.doc` is covered but `.rtf`/`.epub` are not, despite the site shipping converters for both. Fix: add heic, webp, epub, rtf, xls, svg, mp3, and an alias map (jpeg→jpg, htm→html). Content quality per entry is genuinely good.

### document-word-goal-tracker (6, keep-with-fix)
Cap `todayProgressPercent` at 999 or show ">100%" honestly as e.g. "250% of today's goal" — currently a raw 250.0 reads as a bug. One-line fix in `wordGoal`.

### assignment-file-namer (7, keep — one defect noted)
The form's default date is the literal string `2026-12-08` baked into the HTML (also in zip-submission-pack-maker). It was "today" on build day and is wrong every day after. Fix: set the date input from `new Date()` on render, as notes-to-printable-pdf-maker already does.

### markdown-to-docx (6, fix)
The DOCX writer's list branch emits a paragraph whose first run is the literal text "• " — there is no `numbering.xml` in the package (the `listNo` variable incremented in the writer is never used). Round-trip verified: a Markdown list comes back from `parseDocx` as ordinary paragraphs beginning "• ". Word's own list features (renumbering, indentation, styles) are absent, and Markdown pipe tables are not recognised by `blocksFromMarkdown` at all — they become paragraphs containing `|` characters.
Fix: either implement real numbering (numbering.xml with one abstractNum, `w:numPr` on list paragraphs) or, cheaper and honest, keep the bullet character but apply the built-in `ListBullet` paragraph style. Parse pipe tables into the existing table block (the writer already renders real `<w:tbl>` for html-to-docx).

### html-to-docx (6, fix)
Anchor elements are walked as transparent containers — link text survives, `href` is discarded (the writer has no hyperlink support/rels). Nested lists flatten to a single level. Fix: capture `href` in `runsOf` as a run property and emit `w:hyperlink` with an external rel (needs document.xml.rels entries); track list depth from ancestor `ul/ol` count and indent accordingly.

### pptx-to-pdf (5, fix)
In `slidesToPdf`, wrapped lines are drawn inside `forEach` with `if (y < M + 16) return;` — once a slide's text fills the page, every remaining line is silently skipped. A text-heavy slide loses its ending with no trace.
Fix: track overflow; if lines remain, add a continuation page titled "N. Title (continued)" — or at minimum append "… (text truncated — N lines did not fit)" so the loss is visible.

### docx-to-html (7, keep — minor fix)
Each list paragraph becomes its own `<ul><li>…</li></ul>` (verified in the block model: list blocks are per-paragraph). Browsers render it acceptably, but consecutive items should share one `<ul>` for semantics/screen readers. Fix in `blocksToHtml`: coalesce consecutive list blocks.

### docx-to-markdown (7, keep — minor fix)
Hyperlinks: `paraBlock` reads `w:r` descendants, so link text is kept, but the URL (in document rels) is never resolved — `[text](url)` degrades to `text`. Fix: load `word/_rels/document.xml.rels` in `parseDocx`, map `r:id`→URL, and wrap runs inside `w:hyperlink` accordingly in `runsToMd`.

### text-to-docx / docx-to-text / pptx-to-text / odt-to-text / rtf-to-html / text-to-rtf (keep)
These do what they promise at the level they promise it; their notes disclose the text-based limits. Scores 7–8 in the table; no deep dive required beyond the minor items noted there.

### Remaining fix-verdict tools scored 6–7 with only minor defects
merge-pdf (add drag-reorder to the file list — pdf-studio already implements ↑/↓ ordering, port it), rotate-pdf (add "only pages…" range field reusing `parseRange`), pdf-page-numbers (add start-at and skip-first-page options), extract-pdf-pages (share the fixed range parser), pdf-screenshot (report the clamp: "page 99 → used page 12"), bates-numbering (add optional suffix field), flatten-pdf-form (warn when fields are present but all empty), pdf-attachment-extractor (sizes — above), resize/add-margins (add mm/inch unit toggle), merge-front-back-scans (add "backs already in reading order" checkbox that skips the reversal), handwritten-notes-page-arranger (accept WebP/HEIC via the canvas path it already has for rotations), print-cost-estimator (note when paper is usually included in the per-page rate, to avoid double-counting confusion), archive-browser (guard the text preview with a binary check — if >10% of decoded chars are U+FFFD, refuse and say so), file-size-analyzer (add a by-folder grouping for dropped folders), zip-submission-pack-maker (fuzzy required-file matching: match on basename ignoring case *and* a user-editable pattern), notes/pdf-form-field-counter (keeps — no changes required).

---

## 3. Category averages and the 10 worst tools

- **PDF average: 5.9 / 10** (62 tools)
- **File average: 6.0 / 10** (34 tools)
- The pdf-lib page-surgery core (merge/split/rotate/reverse/booklet/flatten/redact) is genuinely competent — mostly 7–8. The drag is: (a) the inspector cluster, (b) the reconstruction converters (Word/Excel/PPTX), (c) duplicate tools counted as separate products.

**10 worst, ranked:**
1. **pdf-to-word (2)** — text dump in a .docx; columns interleave, headings vanish, tables flatten. §4.
2. **pdf-to-excel (3)** — one wide line collapses every column on the page into one.
3. **pdf-color-space-inspector (3)** — regex over compressed bytes; finds nothing or noise.
4. **pdf-to-text (4)** — whole page returned as a single space-joined blob.
5. **file-type-detector (4)** — falsely accuses every .docx/.xlsx/.pptx of being a misnamed ZIP.
6. **html-to-pdf (4)** — tables and divs fuse into running paragraphs.
7. **pdf-to-pptx (4)** — paragraph blobs as bullets, first line as "title", tables as one bullet.
8. **text-to-pdf (4)** — every non-ASCII character becomes "?".
9. **pdf-font-inspector (4)** — blind to fonts in compressed object streams, i.e. most modern PDFs.
10. **zip-extractor (4)** — a strictly worse clone of archive-browser shipping as its own tool.
(Tied at 4 and just outside: pdf-version-checker, pdf-presentation-mode, viva-file-contents-maker.)

---

## 4. Special report — pdf-to-word

**The owner's word was "a joke". On the evidence: he is right, and if anything he was polite.**

### Fixture
A 2-page report built with the site's own vendored pdf-lib: 24pt title, 16pt headings, an 11pt two-line summary paragraph, a two-column section (3 lines per column, columns at x=72 and x=310), a "Key Findings" heading with two bullet lines, a 3-column table (Region / Sales / Growth, 2 data rows), and a second page with a heading + paragraph. This is a *kind* fixture — clean embedded text, no scans, no ligatures, generous spacing.

### What the user actually gets
Running the tool's real logic (`itemsToParagraphs` on PDF.js text items, then `makeDocx`) produced 7 paragraphs on page 1. The resulting `word/document.xml` contains **only** `<w:p><w:r><w:t>` runs — I verified the full XML. Paragraph by paragraph:

| Source element | Output in the .docx |
|---|---|
| Title "Quarterly Sales Report 2026" (24pt bold) | Plain Normal-style paragraph. No Heading 1, no bold, no size. Indistinguishable from body text. |
| Heading "Executive Summary" (16pt) | Plain paragraph, same style as everything else. |
| Summary paragraph (2 lines) | ✅ Correctly merged into one paragraph — the one thing that works. |
| Two-column section | **Word salad**: "Left column line one is here Right column starts now here Left column line two follows Right column continues on Left column line three ends Right column finishes last" — left and right columns interleaved line-by-line into a single paragraph, because items are sorted purely by y then x with no column detection. |
| Bullets under "Key Findings" | Merged into one paragraph: "First finding bullet point Second finding bullet point" — no list, no bullets. |
| Table (3 cols × 3 rows) | **One line of running text**: "Region Sales Growth North 1200 12% South 950 8%" — no `<w:tbl>`, no rows, no columns. The table simply ceases to exist. |
| Page 2 heading "Appendix" + paragraph | Merged into a *single* paragraph "Appendix Closing paragraph on page two here." — the paragraph-split rule failed here: the split threshold is `max(18, medianLineHeight × 2)`, the median was inflated to 16 by the heading itself, so the 30pt gap after the heading fell under the 32pt threshold. |

Structural facts from the XML: the only styled paragraph the writer can produce is a `Heading1` — and the render code calls `makeDocx(pages, "")`, passing an empty title, so **not one paragraph in any converted document ever receives a heading style**. `styles.xml` defines Heading1 and then nothing in the document uses it. There are no run properties anywhere: bold in the source (font name carries it, size carries hierarchy) is never even looked at — `itemsToParagraphs` receives only `{str, x, y, h}` and uses `h` solely to compute the paragraph-gap threshold. Font size as a heading signal is thrown away. Images, of course, are dropped entirely (disclosed). Spacing: every paragraph gets the default Normal spacing (120 twips after, 1.15 line) regardless of the source's visual rhythm; the only nod to the original pagination is a page-break paragraph per page.

### What Smallpdf / iLovePDF-class output gives on the same fixture
A title in a large/bold style, "Executive Summary" and "Key Findings" as Heading styles (navigable in Word's outline), the two-column section read **down the left column, then down the right** (column segmentation by x-gap analysis), bullets as a real Word list, the table as a real `<w:tbl>` with 3 columns and header row, page 2's heading separated from its paragraph, and font sizes/bold preserved at least approximately. None of that requires OCR or AI — it requires using the position *and size* data PDF.js already returns, plus column segmentation. This tool uses position for line grouping and then stops.

### Credit where due
The page copy is unusually honest: it says plainly that it is "a text-based conversion", that "fonts, columns, images and table grids do not carry over, and text in two-column layouts may read across the columns", and it redirects scanned PDFs to OCR. That honesty is why this scores 2 and not 1 — the file is a valid .docx, the text is all *present* (nothing is silently dropped except images), hyphenated line-breaks are rejoined, and page breaks are preserved. But honest labelling does not rescue the product: a user who needs a Word document they can actually edit still has to retype the structure by hand, and the interleaved column order actively corrupts meaning (numbers can end up attached to the wrong sentence).

### Verdict: **rebuild** (score 2/10)
Minimum viable rebuild, in order of user damage:
1. **Column segmentation**: cluster items into column bands by detecting a persistent vertical whitespace gutter (x-projection histogram per page); read each band top-to-bottom before moving to the next.
2. **Heading detection**: compute the page's median font height; lines ≥1.3× median become Heading 2, ≥1.7× become Heading 1 (the `h` field is already plumbed into the logic and currently wasted).
3. **Table detection**: reuse pdf-to-excel's row/column grouping (once *that* is fixed per §2) to emit real `<w:tbl>` blocks; failing that, at minimum emit table rows as tab-separated paragraphs instead of space-joined mush.
4. **Lists**: lines beginning with •, -, or `N.` in the source, or sharing a hanging indent, become `ListBullet` paragraphs.
5. **Paragraph splitting**: base the gap threshold on the *body* line height (mode of heights, not median including headings), so a heading followed by a paragraph can never fuse with it.
Until at least (1) and (2) land, the honest move is to rename the tool "PDF Text to Word (plain text export)" so the name stops promising a conversion it does not perform.
