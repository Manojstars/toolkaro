# ToolKaro Batch 11 — Image, Media & Design Expansion: build spec

Plan: `plan_data.py` BATCHES[5], 45 tools. Existing total 835, 17 categories. NO new category.
Categories: cluster 1 → `image`, cluster 2 → `social`, cluster 3 → `media`, clusters 4+5 → `design`.

## FLAGGED OVERLAPS — DO NOT BUILD (7)
1. Image Border and Frame Maker — same function as existing `image-border-frame` (Add Border & Frame).
2. Rounded Corner Image Maker — same as `rounded-corners-image`.
3. Watermark Text on Photo (Projects) — same as `watermark-image` (text, size, opacity, position, tile).
4. Image Colour Palette Extractor (Projects) — same as `palette-from-image`.
5. Audio Speed for Revision Lectures — same as `change-audio-speed` (also `tempo-changer-keep-pitch`).
6. Font Pairing Preview (Projects) — same as `font-pairing-finder` (already previews pairings with sample text).
7. Print Size and DPI Calculator — same as `dpi-print-size` (utilities).

Build = 38 tools → grand total 873 (image 93, social 27, media 49, design 46).

## Shared rules (all modules)
- Plain IIFE, `"use strict"`, original code. Follow `js/core.js` scaffolds (`TK.register(id, render, logic)`,
  `TK.dropzone`, `TK.calcTool`, `TK.textTool`, `TK.loadImage`, `TK.canvasToBlob`, `TK.download`).
- Pure deterministic logic as the 3rd arg to TK.register so smoke tests can call it via `logicOf`.
  Function-style logic (callable itself, helpers attached as properties) is fine, as in Batch 10.
- Canvas working cap: max dimension 2400 px for photo tools (scale down, state the cap on the page);
  poster/card renders at the stated preset sizes. Clear errors for unsupported/oversized files.
- Every canvas tool offers a real PNG download of the result. Pre-filled realistic example content.
- No external assets/fonts/CDN. Seeded randomness only if needed (prefer none).
- Each worker writes: its JS module, `plan-1000/frag-b11-<cluster>.json` (catalogue entries:
  id, name, cat, desc, kw — desc plain-language, stating the difference from any near neighbour),
  and `plan-1000/b11-tests-<cluster>.txt` (smoke.mjs-style one-line assertion blocks using
  `logicOf(...)` / `check(...)`, in the Batch 10 style). Do NOT edit tools.json, build.mjs,
  tests/smoke.mjs, README.md or PROGRESS.md — the coordinator integrates.

## Cluster 1 — Image tools for projects (`image`) → js/tools-b11-image.js
1. `photo-collage-maker` "Photo Collage Maker" — upload 2–9 photos, layout (2×2, 3×3, horizontal strip,
   vertical strip), gap slider, background colour → PNG. Logic `collageLayout(w,h,cols,rows,gap)` →
   {cellW, cellH, positions:[{x,y}...]} where cellW=(w-gap*(cols+1))/cols.
   Test: collageLayout(1000,800,2,2,10) → cellW 485, cellH 385, positions[3] = {x:505, y:405}.
   Difference vs `image-combiner`/`contact-sheet-maker`: free grid collage with gaps + background.
2. `before-after-slider-maker` "Before After Image Slider Maker" — two photos → live drag slider preview
   + download a standalone HTML file (images embedded as data URLs) the student can share/submit.
   Logic `makeSliderHtml(beforeUrl, afterUrl, labelA, labelB)` → string containing both URLs and a
   `type="range"` input; `clipWidth(w, pct)` → w*pct/100. Test: clipWidth(1000,25)===250; html includes urls.
   Difference vs `image-compare`: this MAKES an exportable slider file; compare is viewer-only.
3. `image-splitter-for-posters` "Image Splitter for Posters" — split a big poster image into printable
   A4/Letter pages with overlap → ZIP of page PNGs (global JSZip is loaded) + assembly notes.
   Logic `posterPages(imgW,imgH,pageW,pageH,overlap)` → {cols, rows, pages} with
   cols = imgW<=pageW ? 1 : 1+ceil((imgW-pageW)/(pageW-overlap)).
   Test: posterPages(2000,1000,1000,1000,100) → {cols:3, rows:1, pages:3}.
   Difference vs `image-splitter`: print tiling with overlap + paper sizes, not social grid cuts.
4. `passport-photo-sheet-maker` "Passport Photo Sheet Maker" — photo → centre-crop 35×45 mm →
   sheet (4×6 in / A4) of copies with cut guides → PNG.
   Logic `passportPx(dpi)` → {w: round(35/25.4*dpi), h: round(45/25.4*dpi)} (300 → 413×531);
   `sheetLayout(sheetW,sheetH,pw,ph,gap)` → {cols, rows, count} (1200,1800,413,531,20 → 2,3,6).
5. `id-card-photo-maker` "ID Card Photo Maker" — design a CR80 ID card (photo slot, institution,
   name, class/role, ID number, accent colour) → PNG at 300 dpi.
   Logic `cardPx(dpi)` → {w: round(85.6/25.4*dpi), h: round(54/25.4*dpi)} (300 → 1011×638).
6. `certificate-border-maker` "Certificate Border Maker" — ornamental border page (3 styles:
   classic double-line, dots & corners, geometric), colour, optional heading → PNG (transparent centre).
   Logic `pagePx(size, orientation, dpi)` A4 landscape 200 dpi → {w:2339, h:1654}.

## Cluster 2 — Poster, banner & card makers (`social`) → js/tools-b11-cards.js
Shared logic: `sizeFor(preset)` → square {1080,1080}, story {1080,1920}, banner {1920,1080},
a4 {1240,1754} (150 dpi); `wrapText(text, maxChars)` greedy word wrap → array of lines.
Test: wrapText("The quick brown fox jumps", 10) → ["The quick","brown fox","jumps"].
All makers: form fields + canvas render + PNG download; sensible pre-filled examples.
1. `science-fair-poster-maker` — title, subtitle, 4 sections (Aim / Method / Results / Conclusion), accent colour, a4 or square.
2. `quote-poster-maker` — quote, author, colour theme, a4/square/story. Print-poster typography.
3. `event-banner-maker` — event name, date line, venue line, banner/square/story.
4. `birthday-card-maker` — name, age (optional), message, theme colour; card size 1754×1240.
5. `thank-you-card-maker` — recipient, message, sender; 1754×1240.
6. `invitation-card-maker` — event, date, time, venue, host; 1240×1754 portrait.
7. `name-tag-maker` — names (one per line) → A4 sheet of tags. Logic `tagGrid(sheetW,sheetH,tagW,tagH,gap)`
   → {cols, rows, perSheet}; test tagGrid(2480,3508,1011,638,24) → {cols:2, rows:5, perSheet:10}.
8. `classroom-label-maker` — labels (one per line) → A4 sheet of bordered labels.
   Logic `labelGrid(2480,3508,800,500,20)` → {cols:3, rows:6, perSheet:18}.
9. `timetable-poster-maker` — rows as text lines `time | Mon | Tue | Wed | Thu | Fri` → poster table.
   Logic `parseTimetable(text)` → {rows: [[...]], cols: n}.
10. `motivational-quote-image-maker` — quote + gradient background → square 1080 social image (+ optional hashtag line).
    Difference vs quote-poster: square social format with gradient; quote poster is print typography.

## Cluster 3 — Audio & video for presentations (`media`) → js/tools-b11-media.js
1. `voiceover-timing-calculator` — script + speaking rate (wpm) → total time + per-paragraph start/end.
   Logic `scriptTiming(text, wpm)` → {words, totalSeconds, sections:[{start, end, words}]}; `fmt(sec)` → "m:ss".
   Test: 150-word text at 150 wpm → totalSeconds 60; fmt(60)==="1:00"; fmt(75)==="1:15".
2. `background-music-fade-planner` — Logic `fadePlan(videoSec, musicSec, fadeIn, fadeOut)` →
   {loops: ceil(videoSec/musicSec), fadeInEnd: fadeIn, fadeOutStart: videoSec-fadeOut, fadeOutEnd: videoSec}.
   Test: fadePlan(120,180,5,10) → loops 1, fadeOutStart 110. Render via calcTool with a plain-English plan.
3. `video-subtitle-srt-maker` — build cues (start sec, end sec, text rows added by user; ship 3 pre-filled)
   → downloadable .srt. Logic `srtTime(sec)` → "HH:MM:SS,mmm" (3661.5 → "01:01:01,500");
   `makeSrt(cues)` → full SRT text. Test exact first cue block.
4. `subtitle-timing-shifter` — paste SRT + offset seconds (may be negative, clamp at 0) → shifted SRT download.
   Logic `shiftSrt(srt, offsetSec)` → string. Test: cue 00:00:01,000 --> 00:00:02,500 shifted +1.5 →
   00:00:02,500 --> 00:00:04,000.
5. `presentation-narration-timer` — script split by lines containing only `---` into slides + wpm →
   per-slide durations + cumulative + total. Logic `slideTiming(text, wpm)` →
   {slides: [{words, seconds, start}], totalSeconds}. Test: two 75-word slides at 150 wpm → each 30 s, total 60, second start 30.
6. `lecture-audio-bookmarker` — load audio, play, "Mark" button captures current time + label;
   list sorted; export .txt. Logic `fmtHMS(sec)` (3725 → "1:02:05"); `sortMarks(marks)` ascending;
   `exportText(marks)` → "1:02:05 — Label" lines.
7. `video-chapter-list-maker` — lines `m:ss Title` → validated YouTube chapter list (first must be 0:00,
   strictly increasing) → formatted output or plain-language errors.
   Logic `makeChapters(text)` → {chapters: [{sec, title, stamp}], text} where stamp is "MM:SS" (or "H:MM:SS" ≥ 1 h);
   throws when first chapter is not 0:00 or times do not increase. Test: "0:00 Intro\n1:30 Setup" → stamps "00:00","01:30".

## Cluster 4 — Charts & diagrams (`design`) → js/tools-b11-charts.js
Shared: `parseData(text)` — lines `Label, value` → [{label, value}]; throws on a bad line with its line number.
1. `bar-chart-image-maker` — data + title + bar colour → PNG. Logic `barScale(values, maxPx)` → heights
   proportional to max (test [10,20,40],200 → [50,100,200]).
2. `pie-chart-image-maker` — Logic `pieSlices(values)` → [{pct, start, end}] degrees
   (test [1,1,2] → 25%/0–90, 25%/90–180, 50%/180–360). PNG with legend.
3. `line-chart-image-maker` — Logic `linePoints(values, w, h, pad)` → [{x, y}] with max scaling
   (test [0,10,20],220,120,10 → [{10,110},{110,60},{210,10}]).
4. `flowchart-image-maker` — steps (one per line; prefix `? ` = decision diamond, `! ` = start/end oval,
   plain = process box) → vertical flowchart PNG. Logic `parseSteps(text)` → [{text, shape}] shape in
   {startend, process, decision}; first/last unprefixed lines are NOT auto-ovals — only `!` marks startend.
5. `venn-diagram-maker` — two sets: labels, count A, count B, overlap → PNG + Logic
   `vennCalc(a, b, both)` → {onlyA, onlyB, both, union} (test 50,40,20 → 30,20,20,70; throws if both > min(a,b)).
6. `timeline-image-maker` — events `year | label` → horizontal timeline PNG, positions scaled by year.
   Logic `timelineX(year, minYear, maxYear, w, pad)` (test 2000,1990,2010,420,10 → 210);
   `parseEvents(text)` sorted by year.
7. `mind-map-image-maker` — indented text (first line = centre; 2-space indent levels) → radial PNG.
   Logic `parseMindMap(text)` → {centre, branches: [{label, children: [labels]}]}.
8. `org-chart-image-maker` — indented text hierarchy → top-down boxes PNG.
   Logic `parseOrg(text)` → nested {label, children} + `countNodes(tree)`; test on a 5-node tree → 5, depth 3.

## Cluster 5 — Design helpers (`design`) → js/tools-b11-design.js
Colour maths (real): hexToRgb, rgbToHex, rgbToHsl, hslToRgb, relative luminance + WCAG contrast.
Logic object must expose: `contrastRatio(hexA, hexB)` (black/white → 21), plus per-tool functions.
1. `colour-scheme-from-photo` — upload photo → dominant colour (sample pixels, bucket by hue sector,
   average the largest bucket) → full harmony scheme with roles (base/complement/analogous/triadic/shades)
   + hex list + contrast-safe text colour per swatch. Logic `schemeFrom(hex)` →
   {base, complementary, analogous: [h-30, h+30], triadic: [h+120, h+240], shades: [...]}.
   Test schemeFrom("#FF0000") → complementary "#00FFFF", analogous ["#FF0080","#FF8000"] (order: -30 then +30),
   triadic ["#00FF00","#0000FF"]. Difference vs `palette-from-image`: builds a harmony SCHEME with roles
   from the photo's base colour; the extractor lists raw dominant colours.
2. `gradient-poster-background-maker` — 2–3 colours, angle, size preset (a4 1240×1754, story 1080×1920,
   square 1080×1080, banner 1920×1080) → PNG background. Logic `gradientStops(hexA, hexB, stops)` →
   interpolated hex array; test ("#000000","#FFFFFF",3) → ["#000000","#808080","#FFFFFF"].
   Difference vs `gradient-generator`: downloadable poster-size image, not CSS.
3. `pattern-tile-maker` — motif (dots / stripes / triangles / grid), 2 colours, tile size → seamless tile
   PNG + tiled preview. Logic `repeatCount(tileW, tileH, w, h)` → {cols: ceil(w/tileW), rows: ceil(h/tileH), total};
   test (100,100,350,220) → {4,3,12}. Difference vs `pattern-generator`: image tile download, not CSS.
4. `logo-sketch-canvas` — freehand pen + line/rectangle/circle shapes + text stamp, colour + width,
   undo, clear → PNG sketch. Logic `strokeLength(points)` → total path length; test [{0,0},{3,4}] → 5;
   `sketchStats(strokes)` → {strokes, points}.
5. `icon-recolour-tool` — upload PNG → pick target colour (click on image or hex) + tolerance + new colour
   → recoloured PNG. Logic `recolour(img, targetHex, newHex, tol)` operating on {data,width,height}
   (ImageData-like): replaces pixels whose RGB distance ≤ tol, returns {img, replaced}.
   Test: pixels red (255,0,0), near-red (250,10,10), blue (0,0,255); target #FF0000, tol 30 → replaced 2.
6. `presentation-theme-colour-maker` — base colour → slide theme {primary, primaryDark, primaryLight,
   accent (complementary), background, surface, textOnPrimary (#000 or #FFF by higher contrast),
   bodyText} with contrast ratios shown + copyable theme list.
   Logic `themeFrom(hex)`; test themeFrom("#000000") → textOnPrimary "#FFFFFF" and contrastPrimary 21.
   Difference vs `palette-generator`: role-assigned, contrast-checked presentation theme, not a raw palette.
7. `print-bleed-and-margin-guide-maker` — page size (A4/A5/Letter), dpi, bleed mm, safe margin mm →
   guide PNG (bleed area, trim line, safe area labelled) + numbers.
   Logic `guidePx(size, dpi, bleedMm, marginMm)` → {trimW, trimH, bleedW, bleedH, safeInset};
   test A4 300 dpi bleed 3 margin 10 → trim 2480×3508, bleed 2551×3579, safeInset 118.
