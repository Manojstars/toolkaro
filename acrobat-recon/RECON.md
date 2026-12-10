# Recon map: Adobe Acrobat online tools (web) → ToolKaro

Scope: every tool listed on Adobe Acrobat's online tools index (the hub served at acrobat.adobe.com/tools, indexed publicly at adobe.com/acrobat/online.html), mapped for factual feature parity in ToolKaro. Clean-room: functions and UX patterns only — no Adobe code, copy, names-as-branding, or assets.
For: ToolKaro (Manu's 1,035-tool, 100%-browser tools site).
Date: 2026-12-10

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | Acrobat tools hub (target) | https://acrobat.adobe.com/tools | JS app shell — no extractable text via reader; it serves the same tool index that Adobe's public marketing index lists |
| 2 | Adobe official tools index (US) | https://www.adobe.com/acrobat/online.html | Primary inventory: 62 listed tools in 5 groups (Generative AI, Convert, Reduce file size, Edit, Sign & protect) |
| 3 | Adobe official tools index (India) | https://www.adobe.com/in/acrobat/online.html | Cross-check #2: same core set, regional differences (below) |
| 4 | Third-party roundups (sanity check only) | gadgets360.com, editingcorp.com, gizmodo.com coverage of Acrobat online | Confirmed "25+ tools" framing and the size-target compress variants; not used as inventory source |

### Cross-check findings (US index vs India index)
- **India-only listings:** Compress PDF to 100KB, Compress PDF to 200KB, Compress PDF to 1MB (listed as separate tools; not on the US index).
- **US-only listings:** Screenshot to PDF, Add Text to PDF, PDF Form Filler, and the full citation-style family (APA/MLA/IEEE/Chicago/AMA as separate entries) plus the Paraphrase/Rewriter family — the India index shows a reduced Generative AI section.
- Third-party articles mention further compress targets (500KB, 10MB) but those are **not listed on either Adobe index**, so they are excluded from the inventory.
- **Master inventory: 65 distinct tools** (62 US + 3 India-only).

### Access / gating notes
- The index pages are public. The tools themselves run on acrobat.adobe.com and, per Adobe's own India page, are free with a free Adobe account for unlimited use ("Excludes AI features"); AI Assistant features (Chat with PDF, summaries, rewriters) are trial/paid. Anonymous use is limited. ToolKaro's equivalents need no account at all — a positioning difference worth keeping.

## Core loop

Upload one file → do one document job (convert, compress, organise, fill/sign, protect, or ask AI about it) → download the result. Every tool is a single-purpose page hanging off one index.

## Screens

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | Tools index | acrobat.adobe.com/tools (index mirrored at adobe.com/acrobat/online.html) | Browse all tools by group | Group sections, tool cards, sign-in CTA | public, regional variants (US/IN) |
| S02 | Tool workspace (one per tool) | from S01 tool card | Upload file, set the tool's few options, run, download | File drop zone, options, progress, download button | empty (no file), processing, done, error; sign-in wall for continued/AI use |
| S03 | Sign-in / account gate | from S02 CTAs | Adobe account required for unlimited + AI features | Adobe ID sign-in | logged-out limited, logged-in free, paid AI |

ToolKaro already mirrors this pattern (index + one page per tool, no account) — no IA change needed; only missing tools are candidates.

## Flows

```
F01 Convert a file
    S01 -> S02 (pick converter, upload, convert, download)
    happy path clicks: ~4
    edge: unsupported/legacy format, oversized file, sign-in wall mid-flow
F02 Organise / edit pages
    S01 -> S02 (merge/split/reorder/etc., arrange, export)
    happy path clicks: ~4
    edge: encrypted input PDF fails
F03 Request e-signatures
    S01 -> S02 -> recipient email -> signer flow -> audit trail
    edge: signer never opens; requires Adobe backend + identity (not browser-replicable)
```

## Components

Not inventoried in depth (recon scope = tool inventory for parity, not a UI clone). The reusable pattern is uniform across tools: drop zone → minimal options → run → download. ToolKaro's existing tool-page scaffold already implements this pattern.

## Inferred data model

```
DocumentJob  input_file, tool_id, options (json), output_file, status
             evidence: S02 uniform upload/run/download pattern
             confidence: high
SignatureRequest  document, recipients[], status, audit_trail
             evidence: S01 "Request e-signatures" card, F03
             confidence: medium (server-side by design)
```
No persistent user data model is needed for ToolKaro parity: ToolKaro jobs are stateless and in-browser by design.

## Feature matrix

See `features.csv`. 65 rows: must 30, should 17, could 5, skip 13 (the skip rows are exactly the SERVER-ONLY set).

## ToolKaro mapping — the three buckets

Checked by function against `~/workspace/toolkaro/tools.json` (1,035 tools) on 2026-12-10.

### HAVE — 39 (ToolKaro already has a functional equivalent)
| Acrobat tool | ToolKaro slug |
| --- | --- |
| Citation generator | apa-citation-generator (+ citation family, doi-citation-builder) |
| APA citation generator | apa-citation-generator |
| MLA citation generator | mla-citation-generator |
| IEEE citation generator | ieee-citation-generator |
| Chicago citation generator | chicago-citation-generator |
| Flashcard maker | flashcard-maker (Adobe's is AI-generated from files; ToolKaro's is manual) |
| Quiz maker | fill-in-the-blanks-quiz-maker / true-or-false-quiz-maker / vocabulary-quiz-maker (author-your-own, not AI-generated) |
| Mind map | mind-map-image-maker (manual maker, not AI) |
| AI Resume Builder | resume-builder (form→PDF; Adobe's AI redesign of an upload is not replicated) |
| PDF converter (hub) | covered by the individual PDF converters |
| File converter (hub) | covered by ToolKaro's converter matrix |
| PDF to Word | pdf-to-word ⚠️ quality gap — see audit flags |
| Text to PDF | text-to-pdf |
| PDF to Excel | pdf-to-excel |
| PDF to PPT | pdf-to-pptx |
| PDF to JPG | pdf-to-jpg |
| PDF to PNG | pdf-to-png |
| Word to PDF | docx-to-pdf (DOCX only; Adobe also takes legacy .doc) |
| Excel to PDF | excel-to-pdf |
| PPT to PDF | pptx-to-pdf (PPTX only) |
| JPG to PDF | images-to-pdf |
| PNG to PDF | images-to-pdf |
| Image to PDF | images-to-pdf |
| Screenshot to PDF | images-to-pdf (identical function) |
| OCR PDF | ocr-image-to-text (returns text; Adobe returns a searchable PDF) |
| Compress PDF | compress-pdf |
| File compressor (hub) | compress-pdf / compress-image / zip-creator |
| Edit PDF | pdf-editor ⚠️ overlap — see audit flags |
| Merge PDFs | merge-pdf |
| Split PDF | split-pdf |
| Crop PDF | crop-pdf |
| Add Text to PDF | pdf-editor |
| Delete PDF pages | delete-pdf-pages |
| Rotate PDF pages | rotate-pdf |
| Reorder pages | reorder-pdf-pages |
| Extract PDF pages | extract-pdf-pages |
| Number PDF pages | pdf-page-numbers |
| Fill & Sign | fill-pdf-form + sign-pdf |
| PDF Form Filler | fill-pdf-form |

### BUILDABLE — 13 (missing; honest 100%-browser version possible) ← the future build scope
| Acrobat tool | Approach (one line) |
| --- | --- |
| Text Summarizer | Extractive summariser (sentence scoring/TextRank) in pure JS; page must state it extracts key sentences, unlike Adobe's AI rewrite |
| AMA citation generator | Add AMA style rules to the existing citation-generator family (pure formatting rules) |
| RTF to PDF | Compose the in-house RTF parser (rtf-to-html) with the HTML→PDF pipeline |
| HEIC to PDF | Chain vendored heic2any decode into images-to-pdf's pdf-lib embed step |
| TIFF to PDF | UTIF.js decode → canvas → pdf-lib embed (browsers can't decode TIFF natively) |
| BMP to PDF | Native BMP decode → route through the images-to-pdf pipeline (currently JPG/PNG only) |
| GIF to PDF | Canvas first frame (or frame-per-page) → images-to-pdf pipeline |
| PSD to PDF | ag-psd composite render → canvas → PDF (flattened composite only, stated on page) |
| AI to PDF | Modern .ai is PDF-compatible: re-wrap with pdf-lib/PDF.js; page must state legacy EPS-based .ai fails |
| Compress PDF to 100KB | Size-target loop on the compress-pdf engine: re-render at falling DPI/quality until ≤ target |
| Compress PDF to 200KB | Same size-target loop, 200KB target |
| Compress PDF to 1MB | Same size-target loop, 1MB target |
| Insert PDF pages | pdf-lib: insert pages copied from a second PDF (or blanks) at a chosen position |

### SERVER-ONLY — 13 (never fake these; they belong on Manu's VPS list)
| Acrobat tool | Why not browser |
| --- | --- |
| Chat with PDF | LLM Q&A over the document — needs an AI model/API |
| Summary Generator | Abstractive AI summarisation — needs an LLM |
| PDF AI | Acrobat AI Assistant product surface — LLM platform feature, not a discrete tool |
| Generate Presentation | AI slide generation via Adobe Express's hosted design engine |
| Paraphrase | Quality paraphrasing needs an LLM (synonym-swap would be a fake) |
| AI Rewriter | LLM rewriting |
| AI Reworder | LLM rewording |
| AI Sentence Rewriter | LLM rewriting |
| AI Paragraph Rewriter | LLM rewriting |
| AI Writing Assistant | LLM drafting/refining |
| INDD to PDF | .indd is a proprietary binary format; no browser parser exists (needs InDesign's engine) |
| Request e-signatures | Sending/tracking workflow: email delivery, signer identity, legal audit trail — backend by definition |
| Protect PDF | pdf-lib cannot encrypt; real PDF password protection needs a server-side engine (long-standing ToolKaro honest skip) |

## ⚠️ Overlap flags for the panel audit currently running

The audit crew owns the PDF category right now. The Acrobat build phase must not collide with it:

1. **pdf-to-word is audit target #1.** Manu has already called its output a joke vs Adobe's layout-faithful result. Any Acrobat-parity work on conversion quality (pdf-to-word, pdf-to-excel, pdf-to-pptx, docx-to-pdf, excel-to-pdf) waits for the panel's verdict — recon only records the gap.
2. **Three overlapping editors:** pdf-editor, pdf-annotator and pdf-studio all cover parts of Adobe's single "Edit PDF". The audit should rule on consolidation before any Acrobat-driven edit work adds a fourth surface.
3. **compress-pdf:** the BUILDABLE size-target variants (100KB/200KB/1MB) are best built as an extension of compress-pdf, not three new silos — panel should rule on shape (one tool with target presets vs separate pages for search parity with Adobe).
4. **Fill & Sign parity:** fill-pdf-form + sign-pdf together equal Adobe's Fill & Sign; audit is already reviewing both — no new sign/fill tool should be started from this recon.
5. **Batch 15 converters are fresh** (pdf-to-word, pdf-to-excel, the DOCX/RTF matrix landed days ago) and are inside the audit's scope; the BUILDABLE list above deliberately excludes anything Batch 15 already shipped.
6. **images-to-pdf extensions** (HEIC/TIFF/BMP/GIF to PDF) all touch the same pipeline the audit may refactor — build them after the audit's PDF pass lands.

## What cannot be cloned (Step 8 honesty list)

- Adobe's conversion **quality** itself: layout-faithful Office conversion is Adobe's server engine + decades of PDF IP. ToolKaro can match the *function*, not the fidelity, in a browser.
- The AI Assistant models and Adobe Express rendering (SERVER-ONLY rows above).
- Adobe's cloud storage, sharing links and cross-device document cloud — a service, not a tool.
- Adobe branding, names-as-trademarks ("Acrobat", "Adobe") and their copy — never reused; ToolKaro keeps its own names and descriptions.

## Size (Step 9)

Inventory: 65 tools → 39 already covered, **13 buildable (S — a focused batch, mostly pipeline extensions of existing engines)**, 13 server-only (deferred to the VPS phase, L if ever attempted). Hard parts in the buildable set: PSD compositing edge cases (ag-psd), TIFF decode weight (UTIF.js), and honest labelling so extractive/basic versions never promise Adobe-grade output.
Next step per pipeline: replica-architect on the 13 BUILDABLE rows — after the panel audit's PDF verdicts land.
