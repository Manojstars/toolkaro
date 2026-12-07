# ToolKaro

**Free online tools that run 100% in your browser.** Merge PDFs, compress images, format JSON, generate invoices, encrypt files and more — with zero uploads. Your files never leave your device: no servers, no signup, no watermarks, no daily limits, and everything works offline after the first load.

> Working brand name. The name lives in exactly one place — `js/config.js` (`TK_BRAND.name`). Change it there, bump `CACHE_VERSION` in `sw.js`, re-run `node build.mjs`, and the whole site rebrands.

## What's inside

63 tools across 13 categories:

| Category | Tools | Highlights |
|---|---|---|
| PDF Tools | 8 | Merge, split, rotate, extract pages, images ↔ PDF, page numbers, metadata |
| Image Tools | 8 | Compress, resize, convert, crop, rotate/flip, watermark, favicon set, Base64 |
| Data Tools | 3 | JSON ↔ CSV, CSV → HTML table |
| Developer Tools | 10 | JSON formatter, Base64, URL, UUID, hashes, JWT, regex, timestamps, bases, HTML entities |
| Text Tools | 8 | Word counter, case converter, dedupe/sort lines, slug, lorem, binary, reverse |
| Design Tools | 4 | Colour converter, gradient + box-shadow CSS generators, palette generator |
| Business Tools | 3 | Invoice generator (print/PDF), QR generator, Code 39 barcodes |
| Utilities & Calculators | 8 | Age, EMI, GST, percentage, BMI, SIP, date difference, unit converter |
| Privacy & Security | 3 | Password generator, strength checker, AES-256-GCM file encryption |
| File Tools | 3 | ZIP creator, ZIP extractor, file inspector (SHA-256) |
| Media Tools | 2 | Audio trimmer (Web Audio → WAV), video frame grabber |
| Social Media Tools | 2 | Platform character counter, Instagram caption formatter |
| Career Tools | 1 | ATS resume keyword checker |

## Architecture

- **Zero-upload by design.** There is no backend. Every tool executes locally using native web platform APIs — HTML5 Canvas (images), Web Crypto (hashing, AES-GCM), Web Audio (audio trimming), the File API — plus three vendored open-source libraries in `vendor/`: [PDF-lib](https://pdf-lib.js.org/) (PDF editing), [PDF.js](https://mozilla.github.io/pdf.js/) (PDF rendering) and [JSZip](https://stuk.github.io/jszip/) (archives), and a small QR library. Because the libraries are vendored, the site makes **zero network calls during tool use** — open DevTools' Network tab and check, or load a tool and switch off Wi-Fi.
- **Pre-rendered static pages.** `tools.json` is the single catalogue (id, name, category, description, keywords, accepted file kinds). `node build.mjs` generates real static HTML for the home page, 13 category hubs, one page per tool, an A–Z directory, an about page, `sitemap.xml`, PWA icons and the service worker's precache list. Pages use relative paths throughout, so the site works from any static host root or sub-path (GitHub Pages project sites included).
- **Offline PWA.** `sw.js` precaches every page and asset (cache-first, versioned by `CACHE_VERSION`); `manifest.webmanifest` + icons make it installable.
- **Command-palette search.** Ctrl/Cmd+K opens a fuzzy search across the whole catalogue; the home page also accepts a dropped file and suggests tools that can handle its type.

### Repository layout

```
tools.json          ← the catalogue (single source of truth)
build.mjs           ← static site generator: node build.mjs
js/config.js        ← brand config (rename the product here)
js/core.js          ← registry + shared UI scaffolds (dropzone, text tool, calculator)
js/catalog.js       ← GENERATED from tools.json — do not edit
js/tools-*.js       ← tool implementations, grouped by area
js/app.js           ← search palette, drop-a-file suggestions, tool mounting, SW registration
vendor/             ← PDF-lib, PDF.js, JSZip, QR (pinned, local — no CDN)
styles.css          ← the design system
tests/smoke.mjs     ← HTTP + jsdom render + logic test suite
index.html, category/, tools/, directory/, about/   ← GENERATED pages
```

### Adding a new tool (drop-in)

1. Add one entry to `tools.json` (id, name, `cat`, one-line `desc`, search `kw`, optional `accept` list for home-page file suggestions).
2. Add one implementation file — or extend the matching `js/tools-*.js` — calling:
   ```js
   TK.register("my-tool-id", function render(root) { /* build UI with TK helpers */ },
               optionalPureLogic /* exposed for tests */);
   ```
   Reuse the scaffolds in `js/core.js`: `TK.dropzone()` for file input, `TK.textTool()` for text-in/text-out tools, `TK.calcTool()` for calculators, `TK.download()` for results.
3. If you created a new JS file, add it to the `SCRIPTS` list in `build.mjs`.
4. Run `node build.mjs`, then `node tests/smoke.mjs`.

### Running locally

```bash
node build.mjs                 # (re)generate the site
python3 -m http.server 8000    # or any static server
node tests/smoke.mjs           # 194 checks: HTTP 200s, jsdom renders, logic assertions
```

### Deploying (GitHub Pages)

This repo is designed to be served from its own repository root:

1. Create an empty public repo named **`toolkaro`** (under `Manojstars`).
2. Push this folder as the repo root.
3. In the repo: Settings → Pages → deploy from branch `main`, folder `/ (root)`.
4. The site goes live at `https://manojstars.github.io/toolkaro/` — all paths are relative, so no further configuration is needed. (If you later attach a custom domain, rebuild the sitemap with `TK_BASE_URL=https://your-domain/ node build.mjs`.)

## Batch-2 roadmap (toward 100+ tools)

The long tail that grows the catalogue next, roughly in demand order:

- **PDF:** compress PDF (image re-encode path), PDF → text, text → PDF, sign PDF (draw signature), PDF form filler, page reordering drag UI, PDF → Word-friendly HTML, protect with password (via qpdf.wasm), split by bookmarks, N-up printing layout.
- **Images:** batch compressor (multi-file ZIP out), image → PDF already in; add WebP/AVIF quality compare, EXIF viewer + stripper, meme text overlay, colour picker from image, image resizer presets for social platforms, collage maker, SVG → PNG.
- **Developer/Data:** YAML ↔ JSON, SQL formatter, cron expression explainer, chmod calculator, JWT signer (HS256), JSON → TypeScript interfaces, JSON path tester, diff checker, markdown preview, CSS minifier/beautifier, word/char tools for code.
- **Business:** quotation + receipt generator (reuse invoice engine), GST invoice format with HSN table, salary slip generator, rent receipt generator, business card maker.
- **Utilities:** loan amortization table, FD/RD calculators, income-tax estimator (old/new regime), fuel cost trip calculator, CGPA ↔ percentage, time-zone converter, stopwatch/timer tools.
- **Media:** GIF maker from images, video → GIF (ffmpeg.wasm — heavy, evaluate size), audio format converter, volume normaliser, merge audio.
- **Security:** TOTP generator, secure note (local encrypted vault), metadata scrubber for photos/documents, random token/string suites.
- **Social/Career:** hashtag counter/cleaner, LinkedIn text formatter (bold/italic unicode), cover-letter keyword audit, salary CTC ↔ in-hand calculator.

## An honest note on the competitive picture

This product concept — a huge free catalogue of browser-local tools — was inspired by the viral success of JellyKit. The durable moat in this category is **not any single tool** (each one is a few hundred lines); it is catalogue breadth, search visibility across hundreds of long-tail tool pages, the zero-upload trust story, and launch distribution. Batch 1 wins on architecture and trust; batches 2–3 win on breadth. All code, copy and design in this repository are original.

## License

MIT — see `LICENSE`. (Placeholder copyright holder; update the name in `LICENSE` when the brand is finalised.)
