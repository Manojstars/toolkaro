# ToolKaro Quality Audit — Judge C: Design (47) + Media (51) = 98 tools

**Method.** Every tool's implementation was read in full (`js/tools-design.js`, `tools-batch2.js` DG/media sections, `tools-b4-design.js`, `tools-b4-audio.js`, `tools-b4-video.js`, `tools-b5-dsp.js`, `tools-b11-design.js`, `tools-b11-charts.js`, `tools-b11-media.js`, `tools-b15-media.js`, `tools-b15-text.js` font section, `tools-misc.js`, plus `js/core.js` scaffolds). All 98 pages were loaded in jsdom (smoke-style harness, stubbed canvas/media): **all 98 render without error** — nothing here is "broken page" slop; the slop is in depth, correctness edge cases, and preset-clone thinness. Hands-on numeric tests were run against exposed `TK.tools[id].logic` for contrast, colour conversion, palettes, aspect, clamp, fades, silence removal, WSOLA/pitch, DTMF, spectrogram, GIF encode/parse round-trip, SRT timing/shift, chart scaling, CVD simulation, dominant colour, a real-TTF font conversion round-trip (DejaVu Sans), and real lamejs MP3 encodes. Media decode/record paths that jsdom cannot execute (MediaRecorder, getUserMedia, canvas capture) are marked **[code-audit]**; everything else is **[hands-on]** unless noted.

**Headline verdict:** The media DSP core is genuinely good (WSOLA, pitch shift, MP3, DTMF, sweep all verified numerically). The design category is the weak half: a long tail of one-preset CSS generators with fixed colours, no copy buttons, and no numeric inputs where flagships (CSSGradient, Coolors, Haikei) give full control. Three tools have *proven correctness bugs* (remove-silence, svg-optimizer, audio-joiner) and one emits *invalid CSS* (css-clamp-generator when min > max).

**Category averages: Design 5.81/10 · Media 6.27/10 · Combined 6.05/10**
**Verdict counts: keep 35 · fix 59 · rebuild 3 · remove 1**

---

## 1. Full score table

### Design (47)

| id | score | verdict | one-line reason |
|---|---|---|---|
| color-converter | 6 | fix | Maths verified exact, but HEX/RGB/HSL only — no alpha, CMYK, HSV, or per-format copy buttons; invalid input silently ignored |
| gradient-generator | 5 | fix | Linear only, 2–3 fixed stops, no stop positions/radial/conic/presets — a toy next to CSSGradient |
| box-shadow-generator | 6 | fix | Correct CSS, but single shadow only, sliders with no numeric readouts, no presets or multi-layer |
| palette-generator | 5 | fix | Random-only: no seed colour, no harmony-mode choice, no lock/export; Coolors this is not |
| contrast-checker | 6 | fix | Ratio maths verified WCAG-exact (21, 4.54, 4.48), but colour-picker-only input — you cannot paste a hex |
| color-shades-generator | 5 | fix | Shades/tones hex values never printed (hover-title only) and swatches aren't click-to-copy |
| border-radius-generator | 5 | fix | Four px sliders only — no %, no elliptical/organic mode, no shorthand collapsing |
| text-shadow-generator | 4 | fix | Shadow colour is hard-coded `rgba(0,0,0,0.45)` — a shadow generator where you can't pick the colour |
| glassmorphism-generator | 5 | fix | White tint only, fixed border/radius in output, no background or saturation control |
| css-button-generator | 4 | fix | Button colour is hard-coded `#FF5C38` in all 3 styles; no hover/active states, no padding control |
| aspect-ratio-calculator | 6 | fix | Works (16:9 verified) but height 0 returns ratio `1:0` and decimal `Infinity` instead of an error |
| px-rem-converter | 7 | keep | Simple, correct, bidirectional with custom root size |
| type-scale-generator | 6 | fix | Numbers only — no live type specimens, no CSS output, rem column hard-codes ÷16 regardless of base |
| placeholder-image-generator | 6 | fix | No preview, no colours, label text goes stale when W/H change; PNG only |
| font-pairing-finder | 5 | fix | 10 pairings but 3 are same-font head=body; "Playfair" pairing copies CSS naming a font it never loads |
| font-preview-tool | 7 | keep | 7 stacks plus real font-file loading via FontFace; CSS output correct |
| svg-viewer | 6 | fix | Renders pasted SVG via raw `innerHTML` (script-bearing SVG runs); zoom assumes a width attribute |
| svg-optimizer | 4 | fix | **Proven to corrupt content**: collapses whitespace inside `<text>` ("Hello  wide   world" → "Hello wide world"); regex-only, no path/precision optimisation |
| svg-inspector | 7 | keep | Accurate element/ID/viewBox/a11y report; only lacks duplicate-ID and external-ref flags |
| neumorphism-generator | 7 | keep | Correct matched light/dark shadows, 4 shapes, radius control; one-box preview only |
| neo-brutalism-generator | 6 | fix | No signature hover-press effect; border colour hard-coded `#111` regardless of shadow colour |
| css-blob-generator | 6 | fix | Downloaded SVG is a *different blob* from the CSS preview (different seed path in code) |
| css-noise-generator | 7 | keep | Valid feTurbulence data-URI CSS, sensible overlay scaffold |
| css-clamp-generator | 6 | fix | Core maths verified, but min size > max size emits broken `clamp(2rem, … + -1.9048vw, 1rem)` (min>max ⇒ always min) |
| responsive-font-calculator | 4 | remove | Duplicate: same 5 fields as css-clamp-generator plus one test-width row — merge it and delete |
| color-blindness-checker | 6 | fix | Simulation matrices verified plausible, but no actual "combinations that collapse" detection as the description promises |
| css-background-generator | 7 | keep | 6 correct layered presets with live preview and copy-ready CSS |
| mesh-gradient-generator | 5 | fix | You cannot choose the blob colours — fixed 6-colour palette, seed only shuffles positions |
| pattern-generator | 6 | fix | Rotation silently ignored for 3 of 6 shapes; shapes larger than the tile clip and break the "seamless" claim |
| noise-texture-generator | 4 | fix | Description promises "fine or coarse" grain — there is no grain-size control at all, only canvas size |
| css-pattern-generator | 5 | fix | "Crosses" and "Honeycomb hint" presets are actually radial-gradient circles — mislabelled; third pattern tool on the site |
| bar-chart-image-maker | 7 | keep | Clean canvas chart, good parse errors, gridlines + value labels; single colour only |
| pie-chart-image-maker | 7 | keep | Correct slice maths (verified), legend + percentages; legend silently truncates past ~12 slices |
| line-chart-image-maker | 5 | fix | Negative values plot *outside* the chart (verified y=170 on a 100px plot); no min-baseline handling |
| flowchart-image-maker | 4 | rebuild | Not a flowchart: strictly linear stack, decision diamonds have no Yes/No branches; extra steps clip off the canvas |
| venn-diagram-maker | 6 | fix | Counts maths verified, but circles are equal-sized regardless of set sizes and this is never disclosed |
| timeline-image-maker | 6 | fix | True position-by-year (verified), but clustered years produce overlapping labels — no collision handling |
| mind-map-image-maker | 5 | fix | Child labels are bare text that overflow the fixed canvas with many/long branches; no boxes, no export sizing |
| org-chart-image-maker | 7 | keep | Real tree layout with connectors, dynamic sizing — best of the chart cluster |
| colour-scheme-from-photo | 6 | fix | Works (dominant-colour verified) but "scheme from photo" = one averaged colour + textbook harmonies; muddy averages on mixed photos |
| gradient-poster-background-maker | 6 | fix | "A4 poster" is 1240×1754 (≈150 dpi) — not print resolution; no preview-then-decide flow |
| pattern-tile-maker | 6 | fix | Only 4 motifs; stripes tiling seamlessness unverified visually [code-audit]; overlaps pattern-generator |
| logo-sketch-canvas | 6 | fix | Working pen/shapes/text/undo, but no eraser, no redo, no fill; text size is tied bizarrely to line width |
| icon-recolour-tool | 6 | fix | Recolour is destructive — second attempt recolours the already-recoloured canvas; no undo, no edge feathering (halos) |
| presentation-theme-colour-maker | 6 | fix | Honest contrast reporting, but achromatic base ⇒ accent = the same grey (contrast 1.16:1 for red accent, verified); txt-only export |
| print-bleed-and-margin-guide-maker | 8 | keep | mm→px maths exact (A4@300dpi = 2480×3508 trim), labelled full-size PNG guide — flagship-adjacent |
| font-converter | 8 | keep | **Verified with a real TTF**: TTF→WOFF→TTF round-trip preserves family, tables and checkSumAdjustment; WOFF2 honestly refused |

### Media (51)

| id | score | verdict | one-line reason |
|---|---|---|---|
| audio-trimmer | 6 | fix | Correct WAV slice, but no waveform/selection handles — blind numeric trimming only |
| video-frame | 7 | keep | Does exactly what it promises at native resolution |
| tone-generator | 5 | fix | Fixed 2 s, no stop/volume/duration control; downloaded WAV doesn't match playback (no decay envelope, different amplitude) |
| metronome | 5 | fix | `setInterval` scheduler drifts under load; no accent/beat-grouping; BPM changes while running are silently ignored |
| noise-generator | 2 | rebuild | One button that downloads 5 s of white noise. No play, no duration, no type choice — while pink/brown siblings do all three |
| audio-inspector | 6 | fix | Real decode stats, but "near-silence" figure rests on the same broken silence-range helper as remove-silence |
| waveform-viewer | 6 | fix | Stereo files show channel 1 only (undisclosed); zooming redraws the canvas and kills click-to-seek |
| audio-spectrogram | 6 | fix | STFT verified (440 Hz peaks at correct bin), but no frequency/time axes or scale labels on the export |
| change-audio-volume | 6 | fix | Gain maths correct, but no clipping warning/limiter — +dB exports silently distort via WAV clamping |
| audio-fade-in-out | 7 | keep | Linear/equal-power/exponential envelopes verified numerically |
| reverse-audio | 8 | keep | Trivially and exactly correct |
| normalize-audio | 6 | fix | RMS mode to −1 dB will clip almost any real recording; no clipping warning |
| remove-silence | 3 | rebuild | **Core feature proven broken**: minimum-duration filter is dead code (`|| true`), so a 50 ms click survives a 0.15 s minimum; analysis uses channel 1 only |
| stereo-mono-converter | 8 | keep | All five modes correct, proper (L+R)/2 downmix |
| audio-to-wav | 7 | keep | Honest passthrough re-encode to 16-bit WAV |
| audio-joiner | 4 | fix | **Sample-rate bug**: files decoded at different rates are concatenated raw and exported at the *minimum* rate — pitch/duration corruption |
| change-audio-speed | 7 | keep | Honest tape-effect labelling and cross-links the pitch-preserving tool |
| frequency-sweep-generator | 8 | keep | Linear/log sweeps verified; proper phase integration |
| binaural-beats-generator | 7 | keep | Correct L/R frequency split with headphone note |
| dtmf-generator | 8 | keep | Frequencies verified against the DTMF table; envelope + gaps correct |
| pink-noise-generator | 7 | keep | Real Paul Kellet pink filter, seeded, play + download |
| brown-noise-generator | 7 | keep | Correct leaky-integrator Brownian noise, seeded |
| extract-audio-from-video | 5 | fix | Real-time only, and a second extraction on the same file throws (createMediaElementSource is one-shot per element) [code-audit] |
| tempo-changer-keep-pitch | 8 | keep | **Verified**: 440 Hz sine time-stretched 2×/0.5× keeps ZCR pitch at 439 Hz, exact output lengths |
| pitch-shifter | 7 | keep | **Verified**: +12 st → ~876 Hz, −12 st → ~220 Hz at constant duration; WSOLA artefacts are inherent, not hidden |
| video-metadata | 7 | keep | Accurate duration/resolution/aspect/bitrate estimate |
| video-thumbnails | 7 | keep | Even-spaced captures + contact sheet work as described |
| video-to-gif | 6 | fix | Fixed 332-colour palette, no dithering, alpha dropped — output is crunchy vs any flagship GIF tool |
| gif-frame-extractor | 7 | keep | Real GIF parser (round-trip verified) with disposal handling and ZIP export |
| images-to-gif | 5 | fix | Images of other aspect ratios are silently *stretched* to the first image's frame; no reorder/remove |
| trim-video | 6 | fix | Works via real-time play-through [code-audit]; default End=10 s regardless of the loaded clip's length |
| crop-video | 6 | fix | Centre-crop only — no position/focal control; real-time export [code-audit] |
| compress-video | 5 | fix | "Compression" is a bitrate guess (4/2/0.8 Mbps) with no target-size estimate or result comparison; real-time re-encode |
| resize-video | 6 | fix | Width presets can *upscale* a small source with no warning; height-only control |
| remove-audio-from-video | 7 | keep | Honest, works; real-time export is disclosed in the shared scaffold text |
| rotate-flip-video | 7 | keep | Correct canvas transform maths including dimension swap |
| change-video-speed | 6 | fix | Copy is garbled ("pitch drops out of sync-preservation"); 0.25× means a 4× real-time capture with no warning |
| video-converter | 5 | fix | Not a converter in the ffmpeg sense — a real-time MediaRecorder re-capture; MP4 option silently depends on browser recording support |
| screen-recorder | 7 | keep | Correct getDisplayMedia flow, optional mic mixing, honest picker copy [code-audit] |
| webcam-recorder | 6 | fix | No elapsed-time display, pause, or mirror preview — bare start/stop [code-audit] |
| voice-recorder | 6 | fix | Has a live meter but no timer, pause, or re-record-without-reload flow [code-audit] |
| webcam-photo | 6 | fix | After a shot the camera stops but "Take photo" stays live and re-grabs the frozen last frame [code-audit] |
| voiceover-timing-calculator | 7 | keep | Correct words→time maths per paragraph with a good sample script |
| background-music-fade-planner | 5 | fix | Three lines of arithmetic dressed as a planner: no ducking level, no loop crossfade point, no export |
| video-subtitle-srt-maker | 7 | keep | Valid SRT generation with per-cue validation (verified time format) |
| subtitle-timing-shifter | 6 | fix | Negative shifts clamp every early cue to `00:00:00,000`, collapsing durations to zero-length cues |
| presentation-narration-timer | 6 | fix | Near-duplicate of voiceover-timing-calculator (split by `---` instead of blank lines) — one should absorb the other |
| lecture-audio-bookmarker | 7 | keep | Mark/jump/delete/export all work; only lacks persistence |
| video-chapter-list-maker | 6 | fix | Enforces 0:00 start and increasing times, but not YouTube's ≥3-chapter rule — a 1-chapter list is declared "ready to paste" and YouTube will reject it |
| vocal-remover | 7 | keep | Exemplary honesty ("classic centre-channel… NOT AI" class copy, mono rejection); centre cancellation verified — only nit: output is dual-mono, undisclosed |
| audio-to-mp3-converter | 8 | keep | **Verified**: real lamejs encodes at 128/192/320 kbps with correct frame sync and expected file sizes; format limits honestly stated |

---

## 2. Deep dives — every tool scored ≤6 or verdict fix/rebuild/remove

### Design

**color-converter (6, fix)** — [hands-on] hex→RGB→HSL round-trips are exact, including 3-digit hex and the h=360 edge. Defects: no alpha/8-digit hex, no CMYK/HSV (every flagship converter has them), no copy button per format, and invalid hex input is swallowed by an empty `catch` — the preview just stops updating with no error. *Fix:* add an error note element on parse failure; add CMYK + HSV rows computed from the existing RGB; add click-to-copy on each field.

**gradient-generator (5, fix)** — Linear gradients only, stops are always equally spaced, third colour is a yes/no toggle, no radial/conic, no presets, no randomise, no PNG export. CSSGradient offers stop dragging, all three types and a gallery. *Fix:* add stop-position sliders per colour, a type select (linear/radial/conic), and 6 preset swatches; the preview/CSS plumbing already supports all of it.

**box-shadow-generator (6, fix)** — Output CSS is valid, but pro shadow tools (e.g. shadows.brumm.af) support stacked shadows; this emits exactly one. Sliders have no numeric readout, so you can't reproduce a value. *Fix:* show the numeric value beside each range input; add an "Add shadow layer" list that joins layers with commas.

**palette-generator (5, fix)** — [hands-on] 200 generated palettes: no duplicate colours (good), but generation is a random hue + one of 4 fixed offset schemes — the user cannot start from *their* colour, choose a harmony, lock a swatch, or export the palette (only per-swatch click-copy). *Fix:* add a base-colour input + harmony select mapped to the existing scheme offsets, a "Copy all HEX" button, and lock toggles per swatch.

**contrast-checker (6, fix)** — [hands-on] Ratio maths is WCAG-exact: #000/#FFF = 21, #767676/#FFF = 4.54 (pass), #777777/#FFF = 4.48 (correctly fails AA). Defects: inputs are `<input type="color">` only — pasting a hex (the normal workflow) is impossible; AAA-large (4.5) verdict is missing; no "fix my colour" suggestion. *Fix:* add hex text fields synced with the pickers; add the AAA-large row; add a one-click "darken/lighten until AA" adjustment using the existing luminance function.

**color-shades-generator (5, fix)** — Tint/shade/tone maths is fine, but only tint hexes are printed as text; shades and tones exist only as `title=` hover text, and no swatch copies on click. On touch devices the values are simply unreachable. *Fix:* render the hex under every swatch (as the b11 tools' `swatchHtml` already does) and wire click-to-copy.

**border-radius-generator (5, fix)** — Four independent px corners only. No % mode, no elliptical (`h/v`) radii, no organic blob mode (which the site's own css-blob-generator proves is wanted), and `12px 12px 12px 12px` is never collapsed to `12px`. *Fix:* collapse equal values in output; add a unit toggle (px/%); link or merge the blob mode.

**text-shadow-generator (4, fix)** — The shadow colour is a literal constant `rgba(0,0,0,0.45)` in the compute function; there is no colour or opacity field at all, and only one shadow layer. *Fix:* add colour + opacity fields (the box-shadow generator in the same repo already has this pattern — copy it), and allow a second layer.

**glassmorphism-generator (5, fix)** — Tint is locked to white `rgba(255,255,255,o)`; border opacity, radius (fixed 16px in the emitted CSS) and backdrop saturation are not controls, and the preview background is one fixed gradient so dark-glass designs can't be judged. *Fix:* add tint colour picker, radius and border-opacity sliders, and a preview-background select (gradient/photo-tone/dark).

**css-button-generator (4, fix)** — All three styles hard-code `#FF5C38` / `#FFE9E3` / `#C23A1D`. There is no colour input, no padding control, no font-family, and — worst for a *button* generator — no `:hover`/`:active` CSS. *Fix:* add primary-colour + padding fields and emit a hover rule (darken via the shades helper already in the codebase).

**aspect-ratio-calculator (6, fix)** — [hands-on] `logic(100, 0)` returns `{ratio: "1:0", decimal: Infinity}` instead of an error; non-integer inputs also produce unreduced float ratios. *Fix:* throw/return an error state when either dimension ≤ 0 (calcTool already renders thrown errors), and round inputs before the gcd (the gcd already rounds — the ratio string doesn't use the rounded values; use them).

**type-scale-generator (6, fix)** — Output is a list of numbers. No specimen preview at each step, no CSS custom-properties output to copy, and the rem column divides by 16 even when the user sets base = 18 or 20. *Fix:* render each step as sample text at that size; emit a `:root { --text-step-… }` block with copy button; compute rem against the chosen base.

**placeholder-image-generator (6, fix)** — No on-page preview (download-first UX), no background/text colour choice, PNG only, and the default label "800 × 450" is a static input value that does not follow W/H edits. *Fix:* draw to a visible canvas on input; auto-fill the label when it hasn't been manually edited; add colour pickers.

**font-pairing-finder (5, fix)** — "High Contrast" advertises Playfair Display; the preview renders Georgia (the note admits this in small print) and the copied CSS says `font-family: 'Playfair Display', Georgia, serif` with no @import/font file — users paste it and silently get Georgia. Three pairings (Modern SaaS, Friendly Rounded, Swiss, System Native — 4 of 10) use the identical stack for head and body. *Fix:* either load the named webfonts via Google Fonts in the preview and include the `<link>` in the copied CSS, or rename pairings to the fonts actually rendered; replace same-stack entries with genuinely different local stacks.

**svg-viewer (6, fix)** — Pasted/dropped SVG is injected with `holder.innerHTML = svg`: an SVG carrying `<script>` or `onload` handlers executes in the page (self-inflicted for pasted code, but a dropped third-party file is a realistic vector, and flagships sanitise). Zoom width uses `parseFloat(info.width) || 300`, wrong for viewBox-only SVGs. *Fix:* strip `script` elements and `on*` attributes before injection (the inspector already parses the DOM — reuse it); derive zoom base from viewBox when width is absent.

**svg-optimizer (4, fix)** — [hands-on] Input `<text>Hello  wide   world</text>` comes out as `Hello wide world` — the `\s{2,} → " "` collapse rewrites text content and attribute values, and `>\s+<` removal deletes meaningful spaces between inline elements. It also does none of what SVGO does (no path-data shortening, no number precision, no group collapsing). *Fix:* restrict whitespace collapsing to between-tag contexts *outside* `<text>`/`<tspan>`/`<style>` (parse with DOMParser — `parseSvg` is already in the same file — and serialise), and add numeric rounding for path/coordinate attributes.

**neo-brutalism-generator (6, fix)** — The style's signature interaction — button translates onto its shadow on hover — is absent; only a static button is previewed. Border colour is hard-coded `#111` while shadow colour is editable, so a coloured shadow still gets a black border in the CSS but the pairing looks accidental. *Fix:* add border-colour field and emit `:hover { transform: translate(offset,offset); box-shadow: 0 0 0 … }` + `:active` rules.

**css-blob-generator (6, fix)** — The CSS preview uses `blobRadius(seed)`; the "Download as SVG" button uses `blobPath(seed)` with a different PRNG stream (`seed*7+1`, 8-point spline) — the downloaded file is visibly a different blob from the one on screen. *Fix:* generate the SVG from the same border-radius shape (embed the radius blob in an SVG `<foreignObject>`-free way: render the CSS blob to canvas via the preview element is not available — instead draw the SVG path from the same radii by converting the 8 radius values to a path), or drop the SVG button and offer PNG of the preview.

**css-clamp-generator (6, fix)** — [hands-on] Core maths verified: `clampCalc(16,32,360,1200)` → `clamp(1rem, 0.5714rem + 1.9048vw, 2rem)`, and `sizeAt` at 768px = 23.77px (correct). But with min size 32 > max size 16 it emits `clamp(2rem, 2.4286rem + -1.9048vw, 1rem)` — per CSS spec, when MIN > MAX the result is always MIN, so the "fluid" rule is a constant 2rem, and the `+ -1.9048vw` term is non-idiomatic. Only the viewport order is validated. *Fix:* validate `maxPx > minPx` with the same error row used for viewports; format negative slopes as `− Xvw`.

**responsive-font-calculator (4, remove)** — Same five `clampFields` as css-clamp-generator (literally the shared array) plus one test-width field and a breakpoint table. This is a feature of the clamp tool, not a tool. *Fix (removal path):* fold the test-width row + breakpoint table into css-clamp-generator and redirect this URL to it.

**color-blindness-checker (6, fix)** — [hands-on] Matrices are sane (deuteranopia on #FF0000 → #9FB300, matching published simulation matrices). But the description promises helping users "spot combinations that collapse" and the tool performs no pairwise comparison at all — it renders swatch pairs for the user to eyeball, and the "simulated UI" mock only ever uses palette colours #1 and #2. *Fix:* compute simulated RGB distance for every palette pair and flag pairs under a threshold; let the user pick which two colours go into the UI mock.

**mesh-gradient-generator (5, fix)** — [hands-on] `meshBlobs(seed)` always uses the same fixed palette `["#FF5C38","#6C4CF1","#1B9AAA","#FFC53D","#EF476F","#2E933C"]`; the only controls are seed, base colour, shuffle. A "mesh gradient generator" where you can't pick a single gradient colour is a demo, not a tool. The PNG export also re-implements the gradient on canvas with radius = % of *width* for both axes, so the PNG doesn't match the CSS preview on non-square output. *Fix:* render 6 colour pickers bound to the blob list (positions stay seeded/draggable later); export PNG by rasterising the actual CSS via an SVG foreignObject or by drawing with elliptical radii matched to the CSS geometry.

**pattern-generator (6, fix)** — The rotation transform is only applied to square/triangle/lines shapes — circle, diamond and cross silently ignore the Rotation field. Shape size (up to 60) can exceed tile gap (min 10), clipping the motif at tile edges and breaking the seamless tiling the tool claims. *Fix:* apply the rotate transform to all shapes (or disable the field per shape); clamp size ≤ gap or draw wrapped copies at edges for true seamlessness.

**noise-texture-generator (4, fix)** — The catalogue description says "fine or coarse" — the UI has Mode, Size and Seed only; grain size is always 1 pixel, and "Size" changes canvas dimensions, not coarseness. Output is raw per-pixel static, which no flagship sells as a "texture" without scale/blur/octave controls. *Fix:* add a grain-size control that renders block-scaled pixels (draw small, upscale with `image-rendering: pixelated` semantics into the export), and correct the description until then.

**css-pattern-generator (5, fix)** — [code-audit of the pattern table] The "Crosses" preset is two radial-gradients producing rings/dots, not crosses; "Honeycomb hint" is two radial gradients producing scallops, not hexagons. Pattern names lie about the output. It's also the third pattern tool (pattern-generator, pattern-tile-maker). *Fix:* implement actual cross (+) and hexagon patterns with conic/linear-gradient geometry or rename the presets honestly ("Rings", "Scallops"); differentiate from pattern-generator or merge.

**line-chart-image-maker (5, fix)** — [hands-on] `linePoints([-10,0,10], 100, 100, 10)` returns y = 170 for −10 — far outside the 100px plot; the bar chart silently zeroes negatives instead. Any dataset with negatives (temperatures, profit/loss, elevation) produces a broken/misleading image with no error. *Fix:* scale against min as well as max (`(v-min)/(max-min)`), draw a zero baseline, and apply the same fix in `barScale`.

**flowchart-image-maker (4, rebuild)** — The parser supports exactly three shapes in a single vertical chain. A decision diamond is followed by the same single downward arrow as every other step — there is no branching, no Yes/No labels, no loops, i.e. the defining features of a flowchart are absent. Canvas height is computed from step count only on `change` (blur), so typing extra steps live-clips them. *Fix (rebuild):* support `? step` → two labelled exits (next step = Yes, an indented step = No) with elbow connectors, and recompute canvas height on every input event (the org-chart tool in the same file already does dynamic layout — reuse its pattern).

**venn-diagram-maker (6, fix)** — `vennCalc` is correct and well-validated [hands-on], but both circles are drawn at r=175 regardless of the counts, so a 99-vs-1 diagram looks identical to a 50-vs-50 one except for the numerals. Nothing tells the user areas aren't to scale. *Fix:* either scale radii by √count or add an explicit "circle sizes are illustrative, not to scale" note under the canvas.

**timeline-image-maker (6, fix)** — [hands-on] `timelineX` positioning is mathematically true, but events at 1969/1971/1973 on a 1900–2020 span land within a few pixels of each other and their 168px-wide labels stack into an unreadable pile; the alternate above/below scheme doesn't prevent same-side collisions. *Fix:* add label collision resolution (greedy horizontal shift with leader lines) or a minimum-gap layout mode with a "positions compressed" note.

**mind-map-image-maker (5, fix)** — Fixed 1100×720 canvas, branches at fixed radius 235, children as unboxed text at fixed 40px spacing: a branch with 8 children spans 320px vertically and collides with neighbouring branches; long labels are hard-truncated at 190px. *Fix:* size the canvas from the parsed tree (as org-chart does), draw child chips with backgrounds, and wrap instead of truncate.

**colour-scheme-from-photo (6, fix)** — [hands-on] `dominantColour` (largest 30° hue bucket, averaged) works on simple photos, but the deliverable is that *one* averaged colour run through textbook harmony formulas — identical in kind to entering the hex by hand. A photo that's half blue sky, half skin averages to a muddy mid-tone, and no multi-colour extraction is offered (the image category's palette-from-image does more). *Fix:* extract the top 3–4 bucket colours and build the scheme display around all of them, weighting by bucket share.

**gradient-poster-background-maker (6, fix)** — "A4 poster — 1240 × 1754" is 150 dpi at A4; sold as a poster background it will print visibly soft, and nothing states the dpi. The 3-colour mode concatenates two 6-stop ramps, doubling stop density in the first half. *Fix:* label sizes with their dpi, add a true 300-dpi A4 (2480×3508), and build the 3-colour ramp as a single 3-point interpolation.

**pattern-tile-maker (6, fix)** — Only 4 motifs vs pattern-generator's 6 shapes in the neighbouring tool; stripes are drawn as two rotated bars whose edges were not visually verified for seamless joins [code-audit — jsdom canvas is stubbed]. *Fix:* verify stripes/dots tiles at 3×3 repetition in a real browser screenshot before keeping the "no visible joins" claim; add the missing motifs or merge with pattern-generator.

**logo-sketch-canvas (6, fix)** — No eraser (the standard fix for a sketch tool), no redo, and the text stamp's font size is `width × 8` px — a function of pen width, which no user will predict. Download bakes the white background in, so sketches can't be placed on coloured backgrounds. *Fix:* add eraser tool (white pen is not one — it paints), a font-size field for the stamp, and a transparent-background toggle.

**icon-recolour-tool (6, fix)** — Recolour operates on the live canvas: after one pass the original pixels are gone, so adjusting tolerance/colour means re-uploading. Hard threshold replacement also leaves anti-aliased edge halos (no feathering), which is exactly what icon edges consist of. *Fix:* keep the pristine ImageData from load and always recolour from it; add a feather band (blend replacement by distance within tolerance × 1.5).

**presentation-theme-colour-maker (6, fix)** — [hands-on] `themeFrom("#FF0000")` gives accent #00FFFF with contrast 1.16:1 on its own background — reported honestly in the UI, but still *recommended* as the chart accent; `themeFrom("#808080")` gives accent = #808080, the primary itself. *Fix:* rotate accent in HSL but enforce a minimum saturation/lightness distance for achromatic bases (fall back to a default hue), and mark accents below 3:1 as "large graphics only".

### Media

**audio-trimmer (6, fix)** — WAV slicing is byte-exact, but there is no waveform and no draggable selection: users type seconds blind, and negative/over-duration values are only half-validated (save checks `end > start` but not `start ≥ 0`). *Fix:* render the waveform using the peaks helper that already exists in waveform-viewer and bind start/end handles; clamp both inputs to [0, duration].

**tone-generator (5, fix)** — Playback applies a 2 s exponential decay at gain 0.15; the downloaded WAV is a constant-amplitude (×0.7) tone with no decay — the file is not the sound you heard. Duration is fixed at 2 s in both, with no volume or duration control and no stop button. *Fix:* generate one shared sample buffer (with the envelope) used by both play and download; add duration (1–30 s) and volume fields.

**metronome (5, fix)** — Timing is a raw `setInterval(click, 60000/bpm)`: it accumulates drift and jitters under tab load (every serious web metronome uses a lookahead WebAudio scheduler). Changing BPM mid-run does nothing until restart, and there's no beats-per-bar/accent. *Fix:* implement the standard lookahead scheduler (25 ms timer, 0.1 s lookahead, schedule oscillators by `ctx.currentTime`); read BPM live; add an accent-on-1 toggle with a bar-size select.

**noise-generator (2, rebuild)** — The entire tool is one button: "Download 5s of white noise (WAV)", generated with unseeded `Math.random()`. It cannot play the noise, cannot change duration, and cannot make any other noise type — while its own siblings pink-noise-generator and brown-noise-generator (same category, later batch) have play + duration + seed. Under its generic name this is the tool users will find first, and it's the worst audio tool on the site. *Fix (rebuild):* rebuild on the b4 `generatorTool` scaffold with white/pink/brown type select, play + download, duration and seed — or redirect it to the pink/brown tools.

**audio-inspector (6, fix)** — Decode stats (duration/SR/channels/peak/RMS) are real, but the per-channel "near-silence" number is computed from `silenceRanges`, whose minimum-duration filter is dead code (see remove-silence), so brief dips inflate/deflate the figure unpredictably; the helper also returns *non-silent* ranges under a silence name, an accident waiting to happen. *Fix:* fix the shared helper (below) and rename it to `soundingRanges`.

**waveform-viewer (6, fix)** — Only `getChannelData(0)` is drawn — a stereo file with content only in the right channel renders as a flat line, undisclosed. The click-to-seek listener is attached to the first canvas; `draw()` replaces the canvas on zoom, so after touching the zoom slider, click-to-seek silently stops working. *Fix:* draw min/max across all channels (or a channel select); attach the click handler via delegation on the stage container.

**audio-spectrogram (6, fix)** — [hands-on] The STFT is real: a 440 Hz sine peaks at bin 20 of a 2048 FFT @ 44.1 kHz, exactly right. But the exported PNG has no frequency axis, no time axis and no scale — as an analysis artefact it's uninterpretable, and only channel 1 is analysed (undisclosed). *Fix:* draw axis labels (0…Nyquist log ticks, seconds) into a margin around the plot; state "left channel" in the caption.

**change-audio-volume (6, fix)** — Gain is applied with no headroom check; the WAV writer clamps at ±1, so +12 dB on a loud file exports as squared-off distortion with a "✓ Exported" message. *Fix:* compute the post-gain peak (peakOf already exists in the module), warn and offer "limit to −0.3 dB" when it exceeds 1.0.

**normalize-audio (6, fix)** — Peak mode is correct. RMS mode normalises RMS to the target (default −1 dBFS): for typical music (crest factor 12–20 dB) that guarantees severe clipping, again silently clamped at export. RMS-to-−1 dB is not a sane default for any flagship loudness tool. *Fix:* after RMS gain, measure the resulting peak; if > −0.3 dBFS, cap the gain and report "peak-limited to avoid clipping", and change the default RMS target to −14 dB.

**remove-silence (3, rebuild)** — [hands-on, proven] The minimum-duration logic is dead: `ranges.filter(r => r.end - r.start >= Math.min(minSamples, r.end - r.start) || true)` — the `|| true` makes the filter a no-op. Test: a 50 ms click in 3 s of silence with "keep sounds longer than 0.15 s" returns 60 ms of audio (the click, kept) instead of 0. Additionally, detection runs on channel 1 only, so right-channel-only speech is deleted as "silence". The headline control of the tool does not work. *Fix (rebuild the detection):* compute per-window max across *all* channels; drop the `|| true` and actually filter kept ranges by `minDurSec`; add a regression test with the click fixture above.

**audio-joiner (4, fix)** — [code-audit, unambiguous] Buffers are decoded at their native sample rates, concatenated sample-by-sample with no resampling, and the result is exported with `sampleRate: Math.min(...rates)`. Join a 48 kHz file to a 44.1 kHz file and one of them plays at the wrong speed/pitch in the output. Crossfade maths itself is correct. *Fix:* resample every buffer to the highest input rate (linear interpolation helper `resampleSpeed` already exists in the same file — resample by ratio rate/target) before joining.

**extract-audio-from-video (5, fix)** — [code-audit] Extraction is a real-time muted play-through (disclosed), but `createMediaElementSource(vid)` may only ever be called once per media element: reloading a second file into the same `<video>` element and extracting again throws `InvalidStateError`, caught only as a generic "may not allow capture" message. There is also no progress bar or cancel for a 2-hour video. *Fix:* create a fresh `<video>` element per file, surface elapsed/total time during capture, and add a cancel button that stops the recorder.

**video-to-gif (6, fix)** — Uses the same fixed 3-3-2 palette as images-to-gif with no dithering and no alpha handling: gradients band visibly and photographic content posterises — the output gap vs gifski/ezgif is the largest in the media set. Frame capture by repeated seeking is also slow (acknowledged implicitly by the 12 s cap). *Fix:* add a median-cut palette per clip (or at least per first frame) and Floyd–Steinberg dithering in `canvasFramesToGIF`; both are pure-JS and the quantiser is already isolated.

**images-to-gif (5, fix)** — Every image is drawn stretched to the first image's dimensions (`drawImage(img, 0, 0, w, h)`) — portrait + landscape mixes come out distorted with no warning, no letterbox option, no per-image removal or reordering, and the queue only ever grows (`files.concat`). *Fix:* letterbox (contain) by default with a fit-mode select; render the queue as thumbnails with remove/reorder controls.

**trim-video (6, fix)** — [code-audit] Works, but the End field defaults to 10 s even for a 3 s clip (clamped silently at run time), and there are no timeline sliders or frame preview — for a *trim* tool the entire UX is two number boxes plus a real-time re-capture. *Fix:* set End to the loaded duration on load (the scaffold already prints it), and add a range slider bound to the preview's currentTime.

**crop-video (6, fix)** — "Crop" = centre-crop to one of 5 aspect ratios. No offset/focal-point control, no free rectangle, no preview of the crop region on the video. *Fix:* overlay the crop rectangle on the preview and let the user drag it (draw() already takes sx/sy — wire them to the overlay).

**compress-video (5, fix)** — The three "quality" options are absolute bitrates (4/2/0.8 Mbps) with no relationship to the source: a 700 kbps source "compressed" at 4 Mbps comes out *larger*, and the tool never compares input vs output size (the scaffold knows both). No target-size mode, which is the main reason users compress video. *Fix:* compute and display the source bitrate, hide options above it, show "X MB → Y MB (Z%)" after export, and add a target-size mode that derives bitrate from duration.

**resize-video (6, fix)** — Width list tops out at 1280 but nothing stops upscaling a 320px source to 1280 (pure blur, 16× the bytes). No aspect-ratio lock display or custom size. *Fix:* disable options wider than the source (or label them "upscale"), and show the resulting height before processing.

**change-video-speed (6, fix)** — The explanatory copy is garbled: "its pitch drops out of sync-preservation" is not a sentence and doesn't tell the user the audio becomes chipmunk/slowed. A 0.25× export also takes 4× the clip's length in real time with no warning. *Fix:* rewrite the note ("Audio is re-timed too and its pitch shifts — for pitch-preserving slow-down of speech, this tool can't do that; use the audio tools"), and print the expected processing time (duration ÷ rate) before starting.

**video-converter (5, fix)** — The name promises format conversion; the mechanism is playing the video into a MediaRecorder. Consequences users aren't told: it's real-time, quality is a re-encode generation loss, and "MP4" exists only on browsers that can *record* MP4 (Safari) — on Chrome the MP4 option fails at run time with "This browser cannot record WebM or MP4" even though the user picked MP4 specifically. *Fix:* rename the action to "Re-encode", disable unsupported format options in the select (support is already computed in `onLoad` — use it), and state the real-time/lossy nature in the controls area, not just the scaffold line.

**webcam-recorder (6, fix)** — [code-audit] The shared recorder UI has no elapsed-time counter, no pause, and the preview is not mirrored (users universally expect a selfie-view mirror). *Fix:* add a recording timer (the stat span exists), CSS `transform: scaleX(-1)` on the preview only, and a pause/resume button via `rec.pause()`.

**voice-recorder (6, fix)** — [code-audit] Has a waveform meter but no elapsed time, no pause, and each new take replaces the output area without warning. *Fix:* timer + pause as for webcam-recorder; keep a takes list instead of overwriting.

**webcam-photo (6, fix)** — [code-audit] On snap, all tracks are stopped but the Snap button remains visible/enabled and the frozen last frame remains in the `<video>`; clicking "Take photo" again happily downloads the same frozen frame as if it were new. *Fix:* hide/disable Snap after capture and show "Retake" that restarts the stream.

**background-music-fade-planner (5, fix)** — `fadePlan` is `ceil(video/music)` + two subtractions. It never addresses the two things that make background music work: ducking level under voice, and *where* in the track to loop (it says "a quiet point" without helping find one). No copyable/exportable plan. *Fix:* add a voice-present toggle that inserts a ducking step (−12 to −18 dB under narration), a loop-crossfade duration field that adjusts the effective loop length, and a Copy plan button.

**subtitle-timing-shifter (6, fix)** — [hands-on] Shifting the sample by −5 s turns `00:00:03,000 --> 00:00:05,000` into `00:00:00,000 --> 00:00:00,000` — a zero-duration cue; every cue starting before the offset collapses to the same instant, silently corrupting the file's first seconds. *Fix:* drop cues whose shifted end ≤ 0, clamp start to 0 only when end > 0, and report how many cues were dropped/clamped.

**presentation-narration-timer (6, fix)** — Functionally voiceover-timing-calculator with a different paragraph separator (`---` lines vs blank lines). Two tools, one job; maintenance and search results both suffer. *Fix:* merge — add a "split by slide markers (---)" toggle to voiceover-timing-calculator and redirect this URL.

**video-chapter-list-maker (6, fix)** — [hands-on logic read] Validates first-chapter-at-0:00 and strictly increasing times, then declares the list "ready to paste into your YouTube description". YouTube additionally requires **at least 3 chapters** (and ≥10 s for the first segment in practice); a valid-by-this-tool 1- or 2-chapter list is rejected by YouTube. *Fix:* error when fewer than 3 chapters, warn when any chapter is < 10 s.

---

## 3. Category averages, 10 worst, and filler clusters

### Averages
| Category | Average | keep | fix | rebuild | remove |
|---|---|---|---|---|---|
| Design (47) | **5.81** | 11 | 34 | 1 | 1 |
| Media (51) | **6.27** | 24 | 25 | 2 | 0 |
| All 98 | **6.05** | 35 | 59 | 3 | 1 |

### 10 worst tools (ranked)
| # | id | score | why |
|---|---|---|---|
| 1 | noise-generator | 2 | One download button for 5 s of white noise; no play/duration/type; shamed by its own siblings |
| 2 | remove-silence | 3 | Headline control (minimum sound length) is dead code — proven with a click fixture |
| 3 | audio-joiner | 4 | Mixed sample rates joined raw and exported at the min rate — wrong pitch/duration |
| 4 | svg-optimizer | 4 | Corrupts `<text>` content while "optimising" — proven |
| 5 | flowchart-image-maker | 4 | Linear stack with decorative diamonds; no branching = not a flowchart |
| 6 | text-shadow-generator | 4 | Shadow colour cannot be changed — it's a constant in the code |
| 7 | css-button-generator | 4 | Button colour cannot be changed; no hover state in a *button* generator |
| 8 | noise-texture-generator | 4 | Advertised fine/coarse control does not exist |
| 9 | responsive-font-calculator | 4 | A field-for-field duplicate of css-clamp-generator (remove/merge) |
| 10 | gradient-generator | 5 | The site's flagship-category tool is its thinnest: linear, ≤3 stops, no positions |

### Duplicate / filler clusters (preset-clone inflation)
1. **Pattern trio** — `pattern-generator` (SVG tiles, 6 shapes), `css-pattern-generator` (8 gradient presets, 2 mislabelled), `pattern-tile-maker` (PNG tiles, 4 motifs). One strong tool could absorb all three; today they cannibalise each other and two of them make unverified "seamless" claims.
2. **Clamp twins** — `css-clamp-generator` + `responsive-font-calculator` share the literal same fields array; the second is one extra field wearing a tool's clothes. **Remove/merge.**
3. **Noise quartet** — `noise-generator` (white, download-only), `pink-noise-generator`, `brown-noise-generator`, `css-noise-generator` (different medium, fairly distinct), `noise-texture-generator`. The three audio noises should be one generator with a type select; the white-noise tool as-is is filler.
4. **Timing twins** — `voiceover-timing-calculator` vs `presentation-narration-timer`: identical maths, different separator. Merge.
5. **Fixed-colour CSS generator row** — `text-shadow-generator`, `css-button-generator`, `glassmorphism-generator`, `gradient-generator`, `box-shadow-generator`: five tools sharing one shape (2–5 controls → one CSS snippet) where the *most important* control (colour) is missing from three of them. This row is where the "cheap AI slop" charge lands hardest — each is a 20-minute demo, not a tool.
6. **Real-time video re-capture septet** — `trim/crop/resize/compress/rotate-flip/change-speed/video-converter` + `remove-audio` are one engine (`processVideo`) with different draw functions. That's legitimate engineering reuse, but the *product* consequence is unacknowledged: every one is real-time, WebM-first, and generation-lossy, and `video-converter`'s name oversells the mechanism the most.
7. **Chart octet** — bar/pie/line/flowchart/venn/timeline/mind-map/org-chart share one maker shell; quality tracks how well each diagram type survives a fixed canvas — org-chart and pie do, flowchart and mind-map don't.

### What is genuinely good (for the record)
- **DSP core (media):** WSOLA tempo, pitch shift, DTMF, sweep, pink/brown noise, spectrogram FFT — all verified numerically correct. This is flagship-grade engineering in miniature.
- **audio-to-mp3-converter / font-converter:** real encoders, real round-trips, honest limitation copy. The honesty standard of vocal-remover ("classic karaoke trick, honestly labelled") should be the template for the whole catalogue.
- **print-bleed guide, org-chart, contrast maths:** exact, validated, well-error-messaged.

*Audit by Judge C — design + media only. No project sources were modified; scratch harnesses were run from /tmp and tests/ and removed afterwards.*
