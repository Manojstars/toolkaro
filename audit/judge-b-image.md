# ToolKaro — Image Category Audit (Judge B, independent)

96 tools audited from source (`js/tools-image.js`, `js/tools-b3-imga.js`, `js/tools-b3-imgb.js`, `js/tools-batch2.js`, `js/tools-b11-image.js`, `js/tools-b15-image.js`, shared scaffolds in `js/core.js`) **and** by exercising the pure logic through a jsdom harness using the `tests/smoke.mjs` stub pattern (logic = 3rd arg of `TK.register`). Canvas-heavy paths were additionally verified by close reading of the pixel/canvas code. No other judge's file was consulted.

**Category average: 5.47 / 10.** Verdicts: **keep 21 · fix 65 · rebuild 8 · remove 2.**

The pattern is consistent: the underlying pixel maths is usually *correct* (Sobel, colour-dodge sketch, ICO builder, chroma key, poster tiling all check out), but the tools are wrapped in the thinnest possible UX — numeric text boxes where flagship tools have drag handles, fixed magic-number parameters where they have sliders, PNG-only downloads where they have format/quality choice, and page copy that promises things ("live preview", "visual" crop, "print at 100%") the code does not deliver. Two tools actively destroy or endanger the user's image (blur-image freezes the tab; rounded-corners can return a fully transparent file), one is a privacy hazard (blur-redact), and ~20 of the 96 are preset-clones of a sibling tool.

Cross-cutting defects (apply to many tools below, cited once here):
- **X1 — No working-size cap in the Batch-3 effect engine.** `effectTool`/`workspace` in `tools-b3-imga.js` run full-resolution `getImageData` pixel loops with no downscale, no Web Worker, no progress. A 24 MP phone photo makes every effect tool block the main thread for seconds to minutes.
- **X2 — PNG-only output.** Every `effectTool` tool and most `tools-image.js` tools download PNG only. Re-saving a 200 KB JPEG photo as a multi-MB PNG is the opposite of what users of an image-tool site want; flagship tools offer format + quality at download time.
- **X3 — No live preview.** Sliders only take effect after an "Apply" click, and several sliders' value labels are never wired (see background-removal family). Squoosh/TinyPNG-class tools re-render on input.
- **X4 — No DPI metadata in "print" PNGs.** Canvas `toBlob("image/png")` writes no pHYs chunk, so passport/poster/ID-card PNGs carry no 300/150/200 dpi information. Any normal print path treats them as 72/96 dpi and prints them at the wrong physical size, despite on-page instructions to "print at 100%". This undermines the entire print family.
- **X5 — Copy overclaims.** Page template + `tools.json` descriptions promise "live preview" (compress-image), "quick, visual" cropping (crop-image), and a 2400 px working-size cap (Batch-11 tools) that the code does not implement.

## 1. Full score table (all 96)

| id | score | verdict | one-line reason |
|---|---|---|---|
| compress-image | 4 | fix | Quality slider only: no target-KB mode, no resize, PNG "quality" is ignored, "% smaller" is clamped so it never shows a size increase, and the promised "live preview" does not exist |
| resize-image | 5 | fix | Aspect lock maths is right, but output is PNG-only (photo resizes balloon in size), no % presets, no format/quality |
| convert-image | 5 | fix | Works, but quality is hard-coded 0.92, only 3 formats, and it duplicates the 10 dedicated converter pages |
| crop-image | 3 | rebuild | Four percentage text boxes, no drag/visual crop at all — the description's "quick, visual and simple" is false |
| rotate-image | 6 | fix | Correct 90°/flip engine, but PNG-only output and fully duplicated by rotate-flip-crop-image and photo-editor |
| watermark-image | 7 | keep | Position/tiling/opacity/size all work; one of the few complete single-image tools |
| favicon-generator | 6 | fix | Real ICO + 8 PNG sizes + README, but silently squashes non-square images instead of centre-cropping |
| image-to-base64 | 7 | keep | Does exactly what it promises, with copy button and size readout |
| svg-to-png | 5 | fix | Width-only sizing; SVGs without intrinsic dimensions mis-render; no background choice for transparent art |
| pixelate-image | 3 | remove | Block size is hard-coded to 12 with zero controls; pixelate-image-area does the same job properly |
| image-dimensions | 7 | keep | Multi-file, correct GCD aspect ratios, MP and size — simple and honest |
| grayscale-image | 6 | fix | Correct luminance maths but no intensity/blend control and PNG-only output |
| sepia-image | 6 | fix | Correct sepia matrix, no strength slider, PNG-only |
| invert-image-colors | 7 | keep | Trivially complete and correct |
| black-white-threshold | 4 | fix | Threshold is hard-coded at 128 — the one parameter this tool exists for is not exposed |
| photo-editor | 5 | fix | Four sliders but no live preview, no reset/undo, no crop, PNG-only; per-pixel HSL round-trip is slow at full res (X1) |
| screenshot-studio | 5 | fix | Near-duplicate of browser-mockup with a fixed 36 px bar and a shadow whose geometry doesn't match its own layout maths |
| image-metadata | 5 | fix | Name implies EXIF/metadata; it shows none — only dimensions, size and colour stats |
| remove-image-metadata | 6 | fix | Genuinely strips EXIF, but silently converts WebP/AVIF/GIF to JPEG and re-encodes lossily at q0.92 without saying so |
| image-optimizer | 5 | fix | Only 5 format/quality combos, no resizing (the biggest lever), and the headline saving is measured against the largest try, not the original |
| blur-redact-image | 3 | rebuild | Privacy tool whose blur is a fixed radius-6 box blur — weak enough to be partly reversible; no solid-black redaction option; rectangle typed as numbers |
| pixelate-image-area | 5 | fix | Correct block-average pixelation, but the area is four numeric inputs — no drag selection |
| image-splitter | 7 | keep | Correct remainder handling on last row/column, ZIP of named tiles |
| image-combiner | 5 | fix | No size harmonisation: mismatched images are pasted at native size with transparent voids; duplicates both stitch tools |
| contact-sheet-maker | 4 | fix | Fixed 240 px cells, images not centred, long filenames overflow into neighbouring cells |
| color-extractor | 3 | rebuild | Counts exact RGB values — on any real photo the "top colour" occurs once (verified: 1 px of 4096 on a gradient) |
| palette-from-image | 5 | fix | 16-step quantisation gives banded, unrepresentative palettes on gradients (verified); no click-to-copy/export |
| image-compare | 3 | rebuild | The difference-highlight canvas is wiped by an `innerHTML` reassignment after it is drawn — users get a blank canvas; no slider/overlay compare |
| image-filters | 5 | fix | "Warm/cool/sunset/forest" are crude per-channel offsets; no strength control |
| image-effects | 4 | fix | Four effects, every parameter (glitch 8 px, chromatic 3 px) hard-coded |
| duotone-effect | 7 | keep | Correct two-tone luminance mapping with both colours user-chosen |
| posterize-image | 6 | fix | Correct level quantisation; slider caps at 16 while logic allows 32, no preview until Apply (X3) |
| emboss-effect | 5 | fix | One fixed kernel, no strength/direction/light-angle control |
| edge-detection | 5 | fix | Correct Sobel, but no threshold, no invert, no "overlay on original" |
| photo-pencil-sketch | 6 | fix | Colour-dodge maths verified (flat grey → white); no strength/pencil-hardness control |
| halftone-generator | 3 | rebuild | Samples only the centre pixel of each cell (verified: a 50% checkerboard cell renders as a solid dot or nothing); black-and-white only |
| colorize-image | 4 | fix | It is a 3-stop gradient map, not colourisation — the name promises the AI feature users will expect |
| vignette-effect | 6 | fix | Sound quadratic falloff; no radius/feather/centre control |
| film-grain | 7 | keep | Seeded RNG (same seed → same grain, as promised), amount + seed controls |
| blur-image | 2 | rebuild | Naive O(n·(2r+1)²) box blur: measured 1.3 s for a 0.16 MP image at radius 12 ⇒ ~3 minutes and a frozen tab on a 24 MP photo |
| sharpen-image | 5 | fix | One fixed 3×3 kernel, no amount slider |
| gamma-correction | 7 | keep | Correct power-law LUT-style transform with a sensible slider |
| hue-shift | 7 | keep | Correct HSL rotation with full −180…180 range |
| solarize-image | 6 | fix | Correct per-channel solarise with threshold slider; suffers only X2/X3 |
| color-blindness-simulator | 6 | fix | Reasonable simulation matrices, but only 3 dichromacies — no anomalous trichromacy or achromatopsia, no side-by-side |
| image-viewer | 4 | fix | "Fit" does not fit — it resets to 100%; this is an `<img>` tag with three buttons |
| image-flipper | 4 | remove | Exact subset of rotate-image, rotate-flip-crop-image and photo-editor |
| image-border-frame | 7 | keep | Solid/double/mat styles all implemented in the render path, width + colour controls |
| rounded-corners-image | 2 | rebuild | Radius above half the smaller side destroys the image (verified: radius 400 on 100×20 → 0 opaque pixels); edges are jagged binary alpha, no anti-aliasing |
| circle-crop | 4 | fix | Does not crop: output keeps original dimensions with transparent corners, edge is aliased, no reposition/scale |
| batch-image-processor | 6 | fix | Works, but the "Name prefix" is actually inserted after the original filename, and it overlaps three sibling batch tools |
| batch-resize-images | 6 | fix | Entering both W and H silently distorts aspect ratio — no lock or warning |
| batch-image-converter | 7 | keep | Format + background + quality per batch, per-file results and ZIP |
| batch-image-compressor | 5 | fix | No target-size mode and no before/after or saving % per file — the two things batch compression is for |
| batch-rotate-images | 7 | keep | Correct rotated-bounds maths, format choice, ZIP |
| batch-crop-to-ratio | 7 | keep | Centre-crop maths verified (1000×500→16:9 gives 889×500 at x=55); only missing a focal-point choice |
| rotate-flip-crop-image | 5 | fix | Competent, but it is rotate-image + crop-image's ratio mode re-bundled as a third tool |
| stitch-screenshots-vertical | 6 | fix | Layout maths correct; no width normalisation, no per-image reorder/remove after dropping |
| stitch-images-side-by-side | 6 | fix | Same engine as above and as image-combiner — three pages for one layout function |
| browser-mockup | 6 | fix | Decent frame, but URL bar is hard-coded "https://example.com" (screenshot-studio lets you edit it) |
| macos-window-frame | 6 | fix | Title is hard-coded "Screenshot"; otherwise a clean frame |
| windows-window-frame | 6 | fix | Window controls are text glyphs ("— ▢ ✕") whose rendering varies by platform font |
| phone-mockup | 6 | fix | Frame grows around the image at native aspect — no device size, colour, or crop-to-fit |
| laptop-mockup | 6 | fix | Same shared frame engine; no angle/colour/background options |
| jpg-to-png | 6 | fix | Works, but shows a Quality % control that PNG encoding silently ignores |
| png-to-jpg | 7 | keep | Background colour picker for transparency + quality — the one converter with the right controls |
| jpg-to-webp | 6 | fix | Works with quality control; no lossless toggle |
| png-to-webp | 6 | fix | Keeps transparency as promised; no lossless toggle |
| webp-to-jpg | 7 | keep | Background picker + quality, correct flattening |
| webp-to-png | 6 | fix | Works; Quality % control is meaningless for PNG output |
| avif-to-jpg | 5 | fix | Relies entirely on native browser AVIF decode with a generic failure toast; animated AVIF silently becomes frame 1 |
| avif-to-png | 5 | fix | Same decode caveat, plus the ignored Quality % control |
| bmp-to-png | 6 | fix | Works via native decode; Quality % control is meaningless for PNG |
| gif-to-png | 6 | fix | Honestly labelled "First Frame", but still shows the ignored Quality % control |
| gif-maker | 3 | rebuild | Output GIF has **no looping extension** (verified: no NETSCAPE block — it plays once), fixed 3-3-2 palette with no dithering bands photos badly, all frames are stretched to frame 1's aspect, transparency is flattened to white |
| letter-emoji-favicon | 7 | keep | Draws at each target size (crisp 16 px), PNG + real ICO outputs |
| image-to-ico | 8 | keep | Best tool in the category: genuine 7-size ICO (16–256), header/entry structure verified by test |
| app-icon-generator | 6 | fix | Squashes non-square input, no maskable/safe-zone variant, no 1024 px store icon |
| remove-solid-background | 4 | fix | Key colour is sampled from the single top-left pixel — one noisy/JPEG-artefacted pixel ruins the key; no colour picker |
| remove-white-background | 5 | fix | Works, but tolerance semantics are aggressive (tol 40 fully removes everything with min-channel ≥ 215, verified) and the slider's value label never updates |
| signature-extractor | 6 | fix | Ink extraction verified, but output is the full page with transparency — no trim to the signature's bounding box |
| green-screen-remover | 4 | fix | Binary key with no alpha feathering on the key colour itself; despill only touches the fringe; slider value label never updates |
| meme-generator | 7 | keep | Impact text, wrapping, auto font size, top/bottom blocks — fit for purpose |
| add-caption-to-image | 5 | fix | Caption is never wrapped: long text is clipped at the canvas edges; font size is fixed at width/18 |
| add-text-to-image | 5 | fix | Single-line text only, no wrap/opacity/rotation; a poorer subset of watermark-image |
| image-to-ascii-art | 6 | fix | Aspect maths verified (10×100 @ 10 cols → 50 lines); no charset/invert/colour options |
| sprite-sheet-generator | 7 | keep | Correct grid layout plus a downloadable JSON position map |
| photo-collage-maker | 6 | fix | Has worked examples (rare here), but fixed output sizes, empty cells when photo count ≠ layout, and the page's "capped at 2400 px" note is false for this tool |
| before-after-slider-maker | 6 | fix | Exported HTML inserts the user's labels unescaped (a quote in a label breaks the file); in-page preview uses a range slider, not drag-on-image |
| image-splitter-for-posters | 5 | fix | Tiling maths verified, but X4 kills the promise: pages carry no DPI, so "print at 100%" prints the wrong size; source is silently capped to 2400 px first |
| passport-photo-sheet-maker | 5 | fix | X4 (no DPI in the PNG) plus centre-crop with no head-position adjustment; A4 sheet inexplicably rendered at 200 dpi vs 300 dpi for 4×6 |
| id-card-photo-maker | 5 | fix | Long names/institutions overflow the card at fixed font sizes; X4 applies; no validity/contact fields users expect |
| certificate-border-maker | 7 | keep | Three real styles, transparent centre as promised, renders an example immediately |
| ocr-image-to-text | 6 | fix | Honest accuracy warning and PDF support, but English-only Tesseract (only `eng.traineddata` is vendored) on a site whose audience needs Hindi |
| heic-to-jpg | 7 | keep | Real libheif decode, multi-file, JPG quality control, honest Live-Photo note |
| image-to-svg-vectorizer | 6 | fix | Honest 480 px tracing cap, but no background/ignore-colour option and no SVG optimisation |

## 2. Duplicate / filler clusters

1. **Dedicated converters ×10** (`jpg-to-png`, `png-to-jpg`, `jpg-to-webp`, `png-to-webp`, `webp-to-jpg`, `webp-to-png`, `avif-to-jpg`, `avif-to-png`, `bmp-to-png`, `gif-to-png`) — one factory function (`CONV_PAIRS` loop in `tools-b3-imgb.js`) rendered ten times, on top of `convert-image` and `batch-image-converter` which do the same thing. 12 pages, 1 engine.
2. **Rotate/flip family ×4** — `rotate-image`, `image-flipper` (remove), `rotate-flip-crop-image`, and the rotate/flip buttons inside `photo-editor` are the same transform four times.
3. **Stitch/combine ×3** — `image-combiner`, `stitch-images-side-by-side`, `stitch-screenshots-vertical` share one layout idea; the two stitch tools are literally one `stitchTool(root, vertical)` call.
4. **Frame/mockup ×5+1** — `browser-mockup`, `macos-window-frame`, `windows-window-frame`, `phone-mockup`, `laptop-mockup` are one `drawFrame(kind)` function; `screenshot-studio` is a sixth, near-identical browser frame in another file.
5. **Batch family ×4** — `batch-image-processor` ⊇ `batch-resize-images` + `batch-image-converter` + `batch-image-compressor` (same `batchTool` runner, overlapping settings).
6. **Pixelate ×3** — `pixelate-image` (remove), `pixelate-image-area`, and the pixelate mode of `blur-redact-image`.
7. **Single-preset pixel effects ×~14** — `grayscale-image`, `sepia-image`, `invert-image-colors`, `black-white-threshold`, `emboss-effect`, `edge-detection`, `sharpen-image`, `photo-pencil-sketch`, `solarize-image`, `gamma-correction`, `hue-shift`, `vignette-effect`, `duotone-effect`, `colorize-image`, `posterize-image`, `halftone-generator`, `film-grain`, `blur-image` are each one `L[...]` function behind an identical dropzone→Apply→PNG scaffold. Individually mostly correct; as a category they inflate the tool count.
8. **Background removal ×3** — `remove-solid-background`, `remove-white-background`, `green-screen-remover` are one chroma-key idea with three hard-coded targets.
9. **Text-on-image ×3** — `watermark-image` ⊇ `add-text-to-image`; `add-caption-to-image` and `meme-generator` are band/text variants.

## 3. Deep dives — every tool scored ≤ 6 or verdicted fix / rebuild / remove

### Rebuild / remove first (the worst of the category)

#### blur-image — 2, rebuild
`L["blur-image"]` calls `boxBlur` in `tools-b3-imga.js`: a naive kernel that visits every pixel and averages a full (2r+1)² neighbourhood. Harness measurement: radius 12 on a 400×400 (0.16 MP) image took **1,321 ms**; cost scales linearly with pixels, so a 24 MP phone photo is ~150× that — **≈3.3 minutes with the tab's main thread frozen** (no worker, no progress, no cap; X1). Fix: replace with a separable two-pass blur (cost O(n·r)) or three successive box blurs approximating a Gaussian, downscale-cap the working canvas at ~2000 px for preview with full-res on download, and move it to a worker or at least chunked async. Do not ship the current kernel at any radius > 3.

#### rounded-corners-image — 2, rebuild
`L["rounded-corners-image"]` computes corner membership with `clamp(x, radius, w - radius)`. When `radius > w/2` (or `> h/2`) the clamp interval inverts. Verified via harness: radius 400 (the slider's own maximum) on a 100×20 image left **0 opaque pixels out of 2000** — the tool returns a fully transparent PNG and the user is told nothing. The slider allows 0–400 regardless of image size. Additionally the alpha edge is binary (pixel in/out), so even valid radii produce jagged, aliased corners. Fix: clamp radius to `min(w,h)/2` both in the slider (`max` set on image load) and in the logic; render the mask with a canvas path (`roundRect` + clip + drawImage) so edges are anti-aliased.

#### gif-maker — 3, rebuild
Three independent defects in `encodeGIF`/`quantizeIndex` (`tools-b3-imgb.js`): (1) **No NETSCAPE2.0 looping extension is ever written** — harness-verified on encoder output (`GIF89a`, 836 bytes for a 2-frame test, no `NETSCAPE` string) — so the "animated GIF" plays exactly once in browsers/viewers that honour the spec default. Add the looping block (loop count 0 = forever, ideally user-selectable). (2) A single fixed 3-3-2 RGB palette (256 colours) with **no dithering** — photographic frames band visibly; use a per-anim median-cut palette (gif.js-style) or at minimum Floyd–Steinberg dithering onto the 3-3-2 palette. (3) Every frame is drawn stretched into frame 1's aspect ratio and composited over white, so mixed-size frames distort and transparency is lost without disclosure. Fix: letterbox to a common canvas (or crop-to-fit with a stated rule) and state the transparency behaviour.

#### blur-redact-image — 3, rebuild (privacy hazard)
Redaction strength: blur mode is `boxBlur(sub, 6)` — a fixed radius-6 blur regardless of image resolution. On a 4000 px-wide photo a 6 px blur leaves faces and plates substantially recognisable and box-blurred text is a known deblurring target. There is **no solid-fill (black bar) mode**, which is the only safe redaction. The rectangle is specified by typing X/Y/W/H numbers with no visual selection. Fix: add solid-black (and solid-white) fill as the default mode; scale blur radius with image size (min ~2% of image width) and label blur/pixelate modes "for casual hiding — use solid fill for anything sensitive"; add drag-to-select on the preview canvas.

#### color-extractor — 3, rebuild
`colourCounts(img, false)` counts **exact** RGB triples. Harness: on a 64×64 smooth gradient, the #1 "most used colour" had a count of **1 pixel** (of 4096), and the top 12 are 12 arbitrary single pixels. On any JPEG photo the output is the same noise — the tool cannot fulfil its one promise. Fix: quantise before counting (the palette tool's 16-step bucketing is the floor; median-cut to ≤256 bins is better), merge near-identical bins, and sort by count — then the percentages it prints become meaningful.

#### image-compare — 3, rebuild
In the render code (`tools-b3-imga.js`), the difference-highlight canvas is appended to `out`, and *afterwards* the handler executes `out.innerHTML = "<p>" + line + "</p>" + extra + out.innerHTML.split(...)`. Assigning `innerHTML` serialises and re-parses the children — the canvas bitmap is destroyed, so the "Difference highlight (red = changed)" canvas users see is **blank**. (The numeric diff itself, from `L["image-compare"]`, is correct.) Fix: build the text block first, then append the live canvas node last; better, replace the whole UX with a slider/overlay comparator plus the numeric diff and a downloadable diff PNG.

#### crop-image — 3, rebuild
The entire UI is four number inputs ("Crop top/right/bottom/left %", clamped 0–49). There is no draggable crop box, no aspect-ratio presets (1:1, 4:5, 16:9 — the crops people actually want), no pixel readout, no rule-of-thirds. The catalogue description — "Trim an image by percentages from each side — **quick, visual and simple**" — claims "visual" for a tool with no visual cropping at all. Fix: interactive crop rectangle over the preview (drag corners, aspect lock presets, px + % readouts); keep % inputs as the advanced row.

#### halftone-generator — 3, rebuild
`L["halftone-generator"]` decides each cell's dot radius from **one sample — the cell's centre pixel** (`grayOf` at `cx+cell/2, cy+cell/2`). Harness: a 50%-grey checkerboard inside a cell renders as either a full dot or no dot depending on which pixel lands in the centre — classic aliasing/moiré on any detailed photo. It is also greyscale-only (flagship halftone tools do CMYK/colour). Fix: average all pixels in the cell (box-sum) before computing radius; offer colour (per-channel) mode.

#### pixelate-image — 3, remove
`IMG.pixelate` (`tools-batch2.js`) hard-codes `size = 12`. No slider, no format choice, nothing. `pixelate-image-area` (block 3–60) and `blur-redact-image`'s pixelate mode both strictly dominate it. Remove the page and redirect to pixelate-image-area; if kept, it needs at minimum the block-size slider.

#### image-flipper — 4, remove
One select (horizontal/vertical) over `L["image-flipper"]` — a strict subset of `rotate-image` (which has flip buttons), `rotate-flip-crop-image`, and `photo-editor`. Pure catalogue padding. Remove and redirect to rotate-image.

### Score 4 — embarrassing

#### compress-image — 4, fix
No "compress to KB" mode (the single most-searched variant of this task — users arrive with a 200 KB form limit), no resize dimension, and choosing "PNG (lossless)" silently makes the Quality slider a no-op (canvas ignores quality for PNG) while the UI implies it works. The result line computes `(1 - blob/file)` clamped with `Math.max(0, …)`, so when compression *increases* the file (common: small PNG → q70 JPEG is fine, but PNG→PNG re-encode or tiny images) it reports "0% smaller" instead of the truth. The catalogue promises a "live preview"; there is none — preview is the untouched original. Fix: binary-search quality (and optionally scale) to hit a user-entered target KB and report when the target is unreachable; show before/after sizes honestly including increases; update preview on slider input (debounced).

#### black-white-threshold — 4, fix
Batch-2 factory registers it with `IMG.threshold`, whose cutoff is the literal `128`. The tool's only conceivable parameter is not exposed — no slider, no Otsu auto-threshold. Fix: threshold slider 0–255 with live preview plus an "auto (Otsu)" button; the logic already just needs the parameter threaded through (its registered logic currently takes only the image — harness: `logic.length === 1`).

#### contact-sheet-maker — 4, fix
Cell geometry is hard-coded (240×180 + 22 label) in both logic defaults and the render loop, images are drawn anchored top-left at `min(…,1)` scale (never centred, never upscaled), and the filename label is `fillText` with no truncation — a typical phone filename (`IMG_20261210_113045.jpg`) overflows the 240 px cell into its neighbour. No columns-per-page/paper-size concept, no gap control. Fix: centre each image in its cell, ellipsise labels to cell width (measureText loop), expose cell size/gap, and paginate to a chosen paper size at a stated DPI (subject to X4).

#### image-effects — 4, fix
Four effects, all parameters baked in: glitch shifts 8 px on bands of `y % 24 < 6`, chromatic aberration shifts ±3 px, mirror/kaleidoscope have no seam/feather options. On a 6000 px image an 8 px glitch is invisible; on a 200 px image it's destruction. Fix: scale parameters relative to image width and expose one strength slider per effect.

#### colorize-image — 4, fix
The implementation is a 3-stop luminance gradient map (verified in `L["colorize-image"]`). That's a legitimate effect — but it is not what "Colourize Image" means to a user in 2026 (AI colourisation of B&W photos), and the page will harvest exactly that search intent and disappoint it. The description half-discloses ("mapping tones onto a three-colour gradient") only after the click. Fix: rename to "Gradient Map / False-Colour" or build the description's honesty into the title; keep the (working) gradient-map implementation.

#### image-viewer — 4, fix
Zoom in/out adjust an `<img>` width; the "Fit" button sets zoom = 1 (100%), which for a 6000 px photo is the opposite of fit. No pan-by-drag, no actual-size/fit toggle, no EXIF orientation info. Fix: Fit = `min(1, containerW/imgW, containerH/imgH)`, add drag-pan in the overflow container, and label buttons "Fit", "100%", "+/−".

#### circle-crop — 4, fix
`L["circle-crop"]` only zeroes alpha outside the inscribed circle — the output canvas keeps the original (possibly very non-square) dimensions, so the downloaded "circle crop" is a wide rectangle with a circle in it; the edge is hard binary alpha (jagged). No diameter/position control. Fix: output a square canvas of side = min(w,h) (or user-chosen), draw through a circular clip path for anti-aliased edges, allow drag/scale of the source inside the circle.

#### remove-solid-background — 4, fix
The key colour is `d[0], d[1], d[2]` — the single top-left pixel. One JPEG artefact, one vignetted corner, or a photo whose corner is shadow and the key is wrong everywhere; the user cannot pick the colour (no eyedropper, no colour input) and cannot see which colour was sampled until after the run. Fix: sample the median of the four corners (or a 5×5 corner patch), show the sampled swatch *before* applying, add a colour-picker override and click-to-sample on the preview. The `chromaKey` falloff itself (tol → tol·1.6 feather) is fine.

#### remove-white-background — 5, fix
`removeWhite` keys on `min(r,g,b)`: pixels with min-channel ≥ 255−tol are fully transparent, with a soft band below. Harness at the default tol 40: a (230,230,230) pixel — light grey, e.g. a white product's shadow side or a pale shirt — came out **fully transparent** (alpha 0), and (200,200,200) came out at alpha 178. The "tolerance" therefore eats well into genuine light-grey subject matter at its default, and the slider's numeric label (`.tv`) is never updated by any listener, so users can't even see the value they're applying. There is also no preview-before-download workflow difference from its siblings — it shares the `pixelTool` scaffold with the same unwired label. Fix: wire the slider label; soften the default (tol ~24) or remap the curve so the full-removal band starts at min-channel ≥ 245 with the feather below it; warn that near-white subject areas will be removed too.

#### green-screen-remover — 4, fix
`greenScreen` removes pixels with `excess > tol` outright (alpha = 0) and only despills the `excess > 0` fringe — there is no partial-alpha band on the key itself, so edges are crunchy; anything saturated green in the subject (clothing, eyes, product) is keyed out with no protection, and the "Key strength" slider's numeric label (`.tv`) is never updated (no listener in `pixelTool`), so the control appears broken. Fix: alpha = f(excess) ramp across the tolerance band, wire the slider label, add spill slider. (Harness verified the despill branch works: a (10,200,10) pixel at tol 30 was removed as key — correct but illustrating the subject-green problem.)

### Score 5 — works, but mediocre

#### resize-image — 5, fix
Aspect-lock maths verified in code. Defects: output is always PNG via `saveRow` default (a resized JPEG photo commonly grows several-fold); no percentage mode, no common-size presets (1920, 1080, 800…), no format/quality, no "only shrink" guard. Fix: format select + quality at the save row (the b3-imgb `saveRow` pattern already supports a type), % input linked to px inputs.

#### convert-image — 5, fix
Quality fixed at 0.92 for JPEG/WebP with no control and no note; no AVIF output; transparent→JPEG fills white (good) but the user can't choose the colour (the dedicated `png-to-jpg` can — so the flagship page is worse than its own clone). Fix: quality slider, background colour for JPEG, AVIF where `canvas.toBlob` supports it; or retire in favour of the dedicated converters + batch converter (cluster 1).

#### svg-to-png — 5, fix
Only a width field (16–4096 clamp is good); height derives from `img.width/img.height`, so SVGs lacking intrinsic width/height (common for icon SVGs with only a `viewBox`) rasterise at 0/default size or fail with "Could not render". No background fill option (transparent logos come out transparent — often not what "to PNG" users want), no 1×/2×/3× scale presets. Fix: parse `viewBox` when intrinsic size is absent, offer explicit W×H and a background colour.

#### photo-editor — 5, fix
Sliders do nothing until "Apply & preview" is clicked (X3); there is no Reset, no undo, no before/after hold-to-compare; adjustments are applied via per-pixel RGB→HSL→RGB round-trips at full resolution (X1 — a 24 MP image will take seconds per Apply); output PNG only (X2). Brightness is added *after* contrast around 128, so +brightness clips highlights hard (verified logic path; harness: 250 + 50 stays clipped at the HSL step). Fix: CSS `filter:` for the live preview (GPU, free) and bake via canvas only on download; add Reset and format choice.

#### screenshot-studio — 5, fix
Near-duplicate of `browser-mockup` (cluster 4) with two regressions: the bar height is fixed at 36 px regardless of image size (layout default), and the drop shadow is drawn at fixed +8/+10 offsets while the layout reserves `shadow = 18` px — the geometry in `L["screenshot-studio"]` and the drawing code disagree, so the shadow sits asymmetrically. It does have an editable URL (better than browser-mockup). Fix: merge with browser-mockup, scale bar with image width, draw the shadow from the same layout constants.

#### image-metadata — 5, fix
Delivers dimensions, file type/size, mean colour, transparent-pixel count and a "most common colour" — but **zero actual metadata**: no EXIF, no camera model, no GPS, no creation date, despite the tool's name being the exact search term for EXIF viewers (a separate `exif-viewer` exists elsewhere on the site, which makes this page's existence as a metadata-free "Image Metadata" worse). Its "most common colour" also uses 16-step quantised buckets without saying so, so the reported hex is a bucket centre, not a colour in the image. Fix: parse EXIF (the data is in the file's first bytes — no library needed for the common tags, or reuse the exif-viewer code) or rename the tool "Image Dimensions & Colour Stats"; label the dominant colour as approximate.

#### image-optimizer — 5, fix
Tries exactly 5 combos (JPEG/WebP q60/q80, PNG) — no q90, no AVIF, and crucially **no resized variants**, when a 50% downscale usually beats every quality tweak combined. The headline "X% below the largest try" anchors on PNG (almost always the largest) rather than the user's original file, inflating the win; the original's size is mentioned only in passing. Fix: add scale options (100/75/50%) to the matrix, report saving vs the original file as the headline, and warn when the "smallest" result is larger than the original.

#### pixelate-image-area — 5, fix
Pixelation maths verified (block averages, alpha included — smoke test in repo also covers it). The UX is four numeric inputs for X/Y/W/H with defaults 0/0/200/120 that bear no relation to the loaded image; nobody can redact a face by typing coordinates. Fix: drag-rectangle selection over the preview (shared with blur-redact), keep numeric inputs as fine-tune fields populated from the drag.

#### image-combiner — 5, fix
`L["image-combiner"]` stacks images at native sizes: side-by-side photos of different heights produce a canvas as tall as the tallest with transparent voids under the others (transparent — which then flattens unpredictably wherever the user pastes it); no "match heights/widths" scaling, no background colour, no per-image alignment. It also duplicates both stitch tools (cluster 3). Fix: normalise to common height (horizontal) / width (vertical) with a background colour choice — i.e. merge with the stitch tools into one tool with layout + normalise options.

#### palette-from-image — 5, fix
16-step quantisation + frequency sort. Harness on a smooth gradient returned six adjacent bands (`#101080, #201080, …`) — technically the most common buckets, useless as a "palette". No median-cut/k-means clustering, no click-to-copy on the swatches, no export (CSS/ASE/text). Fix: median-cut to the requested count, render swatches with click-to-copy hex and a "Copy CSS variables" button.

#### image-filters — 5, fix
Warm = (+18, +4, −16), cool/sunset/forest are the same trick with different constants; only vivid/fade/mono do real work. No strength/intensity slider, no preview thumbnails of each preset (Squoosh-class tools show all presets at once on a thumbnail). Fix: generate preset thumbnails from a downscaled copy, add a 0–100% blend slider (mix filtered with original).

#### emboss-effect — 5, fix
Single fixed kernel `[-2,-1,0,-1,1,1,0,1,2] + 128`. Correct as far as it goes; no strength, no light direction, output is full-colour emboss (most users expect greyscale relief). Fix: strength slider scaling the kernel, optional greyscale-first toggle.

#### edge-detection — 5, fix
Sobel magnitude is correctly implemented (verified in code). But output is raw magnitude clamped at 255 — busy photos are white noise; no threshold slider, no invert (black-on-white is the usual want), no thinning. Fix: threshold + invert controls, optional overlay-on-original mode.

#### sharpen-image — 5, fix
Fixed `[0,-1,0,-1,5,-1,0,-1,0]` kernel — one strength for every image; on noisy photos it amplifies noise, on soft photos it's too weak. Fix: unsharp-mask with amount/radius sliders (the codebase already has boxBlur to build it from).

#### batch-image-compressor — 5, fix
Per-file rows show only the output size — not the original size or the saving %, which is the entire point of the tool; no target-KB mode (see compress-image); PNG in the format list again makes quality a no-op. Fix: row format "name: 2.4 MB → 380 KB (−84%)", totals row, optional target-size mode.

#### rotate-flip-crop-image — 5, fix
Works (rotatedBounds + cropRect verified), but its crop is centre-crop-to-ratio only, and the tool exists alongside `rotate-image` and `crop-image` (cluster 2). Fix: keep this as the single rotate/flip/crop tool, add the % trim from crop-image and a drag crop, retire the other two pages into redirects.

#### add-caption-to-image — 5, fix
`captionLayout` sets font size to `w/18` and the render does a single centred `fillText` — there is no wrapping anywhere, so any caption longer than ~18 characters'-worth at that size is clipped off both edges of the band. Fix: wrap with the existing `wrapLines` helper (already in the same file, used by meme-generator) and grow band height per line; expose font size.

#### add-text-to-image — 5, fix
Single line, no wrap, no opacity, no outline/shadow colour choice (shadow is a fixed 2 px offset). `watermark-image` does everything this does plus tiling and opacity. Fix: merge into watermark-image (add "single stamp" position mode) or add wrap + opacity + font choice here.

#### avif-to-jpg / avif-to-png — 5, fix
Both rely on the browser's native AVIF decoder via `<img>`; where decode is unavailable the failure surfaces as the generic "Could not read that image." with no hint that AVIF support is the issue. Animated AVIF is silently reduced to frame 1 (unlike gif-to-png, not disclosed). The bundled `heic2any`/libheif path used by heic-to-jpg proves a decoder-fallback pattern exists on the site but isn't used here. Fix: detect decode failure and show an AVIF-specific message (and/or route through a WASM decoder); disclose first-frame behaviour. avif-to-png additionally shows the ignored Quality % control.

#### image-splitter-for-posters — 5, fix
Tiling maths verified by harness (2480×3508 at A4/150 dpi/100 overlap → 3×3 pages; last-column rect correctly clamps to 200 px wide). But: (1) X4 — the page PNGs carry no DPI, so the included assembly note "Print each page at 100% size" produces pages ~1.6–2× too large in standard print dialogs; the physical poster size is therefore wrong. (2) The source is first capped to 2400 px (`cappedCanvas`) — disclosed in the cap note, but it means a genuinely large poster's pages are upscaled slices of a 2400 px image at "150 dpi". Fix: write a pHYs chunk into the PNGs (a ~20-line post-process on the blob bytes) at the selected DPI, and state the effective print DPI after capping.

#### passport-photo-sheet-maker — 5, fix
Sheet maths verified (35×45 mm @300 dpi = 413×531 px; 4×6 sheet fits 2×3 = 6 copies). Defects: X4 again — the downloaded PNG has no 300 dpi metadata, so "print at 100%" fails physically; centre-crop (`centreCropRect`) takes the vertical middle of the photo, which for typical portraits cuts foreheads/chins — passport photos need a head-position (top-biased) crop or a drag offset; A4 is rendered at 200 dpi while 4×6 gets 300 dpi with no explanation. Fix: embed pHYs at the sheet DPI, default crop anchored at ~15% from top with a vertical-position slider, use 300 dpi for both sheets.

#### id-card-photo-maker — 5, fix
Fixed font sizes (44/46/38 px) with no shrink-to-fit: a long institution or person name simply runs off the 1011 px-wide card. X4 applies to its "print at 100%" claim. No expiry/contact/QR fields. It does pre-render a filled example immediately — the only Batch-11 tool besides collage/certificate with a worked example, and it shows. Fix: measure-and-shrink text loop, pHYs embedding, optional validity field.

### Score 6 — solid core, thin finish (all fix unless noted)

#### rotate-image — 6, fix
Transform engine correct (state accumulates deg/flips, bounds swap on 90°). PNG-only download (X2) and duplication (cluster 2) are the issues. Fix: format/quality in the save row; fold flipper in and redirect it here.

#### favicon-generator — 6, fix
ICO construction is genuinely correct (same builder pattern as image-to-ico) and the ZIP + README with `<link>` snippets is a nice touch. But a non-square input is drawn stretched into every square size — the label says "Drop a square image" yet nothing enforces, crops, or even warns. Fix: centre-crop to square on load (state it), or letterbox with a background colour choice.

#### grayscale-image — 6, fix
Correct Rec.601 luminance. No intensity blend (flagship tools offer partial desaturation), PNG-only (X2). Fix: 0–100% strength slider mixing original and grey — a 3-line change in the pixel loop.

#### sepia-image — 6, fix
Correct standard sepia matrix. Same fix as grayscale: strength slider; also offer tone temperature via the existing duotone machinery.

#### remove-image-metadata — 6, fix
The method (re-draw from pixels) genuinely strips EXIF/GPS — but the output format logic (`png stays png, everything else becomes JPEG q0.92`) silently converts WebP/AVIF/GIF inputs to JPEG and throws away PNG transparency fidelity for non-PNG inputs, none of it disclosed; there is also no before/after metadata listing to prove what was removed. Fix: preserve the input format where canvas can encode it, disclose re-encoding and quality, and show "tags found: none/EXIF present" by peeking at the file header.

#### posterize-image — 6, fix
Quantisation formula correct. UI slider stops at 16 levels while the logic clamps to 32 — inconsistent; X2/X3 apply. Fix: slider to 32, live preview.

#### photo-pencil-sketch — 6, fix
Colour-dodge implementation is right (harness: flat mid-grey → 255 white, as a sketch page should). No control over blur radius (fixed 3) which *is* the pencil softness. Fix: expose radius 1–10 as "softness".

#### vignette-effect — 6, fix
Quadratic distance falloff is correct and smooth. No inner-radius control, so the vignette always starts darkening immediately from centre. Fix: add radius (start point) slider; the factor becomes `1 - s·smoothstep(r0, 1, d)`.

#### solarize-image — 6, fix
Correct per-channel solarise with a threshold slider — one of the better effect pages; only X2/X3 keep it at 6.

#### color-blindness-simulator — 6, fix
Matrices are the standard simplified dichromacy set — acceptable. Missing: anomalous trichromacy (the most common CVDs), achromatopsia, and a side-by-side/original toggle; the download is named "colour-vision-preview.png" but the tool never shows the original next to it. Fix: add the three anomaly matrices (severity-scaled), split-view preview.

#### batch-image-processor — 6, fix
`fitSize` verified (never upscales — harness: 100×50 with maxW 1200 stays 100×50). Bugs: the "Name prefix" is concatenated as `"-" + prefix + "processed"` **after** the original basename (`photo-img-processed.jpg`) — it is a suffix, mislabelled; and the tool is a superset of three siblings (cluster 5). Fix: true prefix handling (`img-photo-processed.jpg`) or relabel the field "name tag"; add per-file before/after sizes (the batch runner currently shows only output size for every batch tool).

#### batch-resize-images — 6, fix
If the user fills both width and height, images are stretched to exactly that box with no aspect warning (height 0 = auto is the only safe path). Fix: aspect-lock checkbox defaulted on, with an explicit "stretch to fit" label when both are set.

#### stitch-screenshots-vertical / stitch-images-side-by-side — 6, fix
`stitchLayout` verified correct (offsets, gap accounting). But images are placed at native size with `x=0` — a set of screenshots of differing widths (phone + desktop) produces a ragged left-aligned stack on a max-width canvas with background showing; no width normalisation, no reorder/remove once files are queued (the queue only ever appends). Fix: optional "match width (scale to smallest/first)", per-file remove buttons. Both also duplicate image-combiner (cluster 3).

#### browser-mockup — 6, fix
Frame drawing is clean, but the address bar permanently reads "https://example.com" — screenshot-studio (its duplicate) has an editable URL field, so this page is strictly worse. Fix: add the URL input; merge the two tools (cluster 4).

#### macos-window-frame — 6, fix
Title text hard-coded "Screenshot" centred in the bar. Fix: editable title input (one field, as browser-mockup needs for URL).

#### windows-window-frame — 6, fix
Controls are the text string `"— ▢ ✕"` in system-ui — on systems lacking the glyphs these render as tofu or inconsistent weights, the one detail that sells a Windows frame. Fix: draw the three glyphs as canvas paths (lines, rect, × strokes).

#### phone-mockup — 6, fix
The "phone" is a rounded rect grown around whatever aspect the screenshot has — a 16:9 landscape shot produces a landscape "phone". No device aspect enforcement, frame colour, or background. Fix: offer 19.5:9 / 16:9 frame presets with cover-crop, frame colour picker, transparent/coloured backdrop choice.

#### laptop-mockup — 6, fix
Same shared engine; the base/keyboard is two rounded rects — serviceable but no screen-size or backdrop options, and like all mockups the output is locked to the source image's pixel size. Fix: backdrop colour/padding controls shared across the mockup family.

#### jpg-to-png — 6, fix
Conversion is correct and lossless, but the page renders a "Quality %" input (inherited from the shared converter factory) that PNG encoding silently ignores — a fake control. Fix: hide the quality field when `cfg.to` is lossless (same fix applies to webp-to-png, avif-to-png, bmp-to-png, gif-to-png).

#### jpg-to-webp — 6, fix
Works, quality is honoured. No lossless option (WebP's main advantage over JPEG for graphics) and no effort/speed note. Fix: lossless checkbox (quality ignored → hide it in that mode).

#### png-to-webp — 6, fix
Transparency genuinely preserved. Same missing lossless toggle as jpg-to-webp.

#### webp-to-png — 6, fix
Correct; fake Quality % control (see jpg-to-png).

#### bmp-to-png — 6, fix
Correct via native decode (all modern browsers decode BMP in `<img>`). Fake Quality % control; no note that BMPs with alpha (rare v4/v5 headers) may decode differently across browsers.

#### gif-to-png — 6, fix
The "First Frame" disclosure is in the name/description — honest. Defects: fake Quality % control, and no frame picker (letting the user choose frame N would make it genuinely better than every other converter page). Fix: hide quality; optionally enumerate frames via a GIF parser — or leave as is after the quality fix.

#### app-icon-generator — 6, fix
Sizes are right (512…32 + manifest snippet), but input is stretched to square (same flaw as favicon-generator), there's no 1024×1024 store icon, and no maskable-icon variant with safe-zone padding (Android adaptive icons get their edges cropped by launchers — shipping the raw image as-is guarantees clipped logos). Fix: centre-crop, add 1024, add a maskable 512 with 20% padding option.

#### signature-extractor — 6, fix
Extraction verified by harness (ink pixel → rgba(20,20,40,213), paper → transparent). But the output PNG is the **entire scanned page** with a small transparent-background signature floating in it — users must crop it themselves before pasting into a document, which defeats the tool. Also the threshold slider's value label never updates (same unwired `.tv` as the background family). Fix: compute the ink bounding box during the existing pixel loop (min/max x/y of kept pixels — free) and crop the output canvas to it with a small margin; wire the slider label.

#### photo-collage-maker — 6, fix
Best UX in Batch 11 (worked example photos, gap slider with live value). But: output canvas sizes are hard-coded per layout (1200×900 etc.) regardless of source resolution; choosing 2×2 with 2 photos leaves half the canvas as background colour; 3×3 with 4 photos leaves 5 empty cells — the layout never adapts to the photo count; and the page displays the "Working size is capped at 2400 px" note while this tool never caps anything (only the poster tool calls `cappedCanvas`) — X5. Fix: pick grid from count (2→strip/1×2, 3–4→2×2, 5–9→3×3) or warn on empty cells; remove or implement the cap note.

#### before-after-slider-maker — 6, fix
`makeSliderHtml` interpolates `labelA`/`labelB` directly into HTML text and `alt="..."` attributes with no escaping — a label containing `"` breaks the exported file (and is an HTML-injection vector in a file the user is encouraged to share). The in-page "preview" is driven by a range input under the image, not by dragging on the image, so users can't feel the actual product. Data-URL loading is at least guarded ("Still reading your photos…"). Fix: `TK.esc` the labels in the template; make the preview itself draggable (pointer events setting the same clip %).

#### ocr-image-to-text — 6, fix
The honesty is exemplary (explicit "browser OCR is weaker… proofread" note, confidence readout, PSM choice, PDF page handling at 2× scale). The gap: **English only** — `vendor/tessdata/` contains only `eng.traineddata.gz` and the worker is created with `"eng"` hard-coded, on a site built for Indian users who will OCR Hindi/ Hinglish documents first. Fix: vendor `hin` (+ ideally `hin+eng` default) with a language select; the Tesseract worker call already accepts a language list.

#### image-to-svg-vectorizer — 6, fix
Discloses its 480 px tracing cap in plain language — good. But there's no ignore-background/transparent option (white backgrounds become white paths, the #1 vectoriser annoyance), no preview on a checkerboard to judge transparency, and output SVG is raw ImageTracer output with no optimisation pass. Fix: optional "drop colour" picker (sample corner → omit matching paths), checkerboard preview background.

#### image-to-ascii-art — 6, fix
Aspect handling verified correct (the 0.5 character-cell correction: 10×100 image at 10 cols → 50 lines). Limitations: one fixed 10-char ramp, no invert toggle (dark-on-light vs light-on-dark), no HTML/coloured output. The UI also downscales twice (once into a `cols`-wide canvas, once in the logic's block averaging) — harmless but wasteful. Fix: charset select (simple/detailed/blocks), invert checkbox.

## 4. Category summary

- **Average: 5.47 / 10** (score distribution: 8×1, 7×20, 6×32, 5×24, 4×10, 3×7, 2×2).
- **Verdicts: keep 21 · fix 65 · rebuild 8 · remove 2.**
- The engines are mostly honest, working code — image-to-ico (8) proves the team can ship a complete tool. The slop is in the *surface*: factory-generated converter pages with fake Quality controls, numeric-box "visual" tools, PNG-only downloads, no live previews, no target-size compression anywhere in the category, and print tools whose central promise is defeated by a missing 20-line DPI chunk.

## 5. Ten worst tools (ranked)

| # | id | score | why |
|---|---|---|---|
| 1 | blur-image | 2 | ~3-minute tab freeze on a 24 MP photo at max radius (measured scaling) |
| 2 | rounded-corners-image | 2 | Slider's own range can return a 100% transparent image (verified 0/2000 opaque px) |
| 3 | gif-maker | 3 | GIF doesn't loop (no NETSCAPE block, verified), 3-3-2 palette banding, frames stretched |
| 4 | blur-redact-image | 3 | Radius-6 blur sold as redaction; no solid-fill mode — a privacy risk, not just weak |
| 5 | color-extractor | 3 | Exact-RGB counting: top "colour" of a photo occurs once (verified) |
| 6 | image-compare | 3 | Diff-highlight canvas is destroyed by an innerHTML rewrite — blank output |
| 7 | crop-image | 3 | "Visual" crop tool with no visual cropping — four % text boxes |
| 8 | halftone-generator | 3 | Centre-pixel sampling aliases any detailed image (verified) |
| 9 | pixelate-image | 3 | Hard-coded block size 12, zero controls, fully superseded |
| 10 | colorize-image | 4 | A gradient map wearing an AI colourisation name |
