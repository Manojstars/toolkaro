# ToolKaro — Batch Plan to 566 (JellyKit parity map)

Recon date: 2026-12-07. Source: JellyKit's public homepage counts and its public A–Z directory at jellykit.net/all-tools/ (fetched 2026-12-07). Only tool **names and categories** were taken as factual recon — every ToolKaro description and implementation is original, clean-room code.

JellyKit headline: **566 tools** across 13 categories (homepage counts: Image 100, PDF 61, Data 41, Developer 149, Text 75, Design 49, Career 3, File 18, Utilities 93, Business 37, Social 34, Privacy & Security 38, Media 42 — category counts overlap, they sum to more than 566).

## Status summary (of the 566 directory entries)

- Batch 2 — DONE: 202
- Batch 3: 228
- Batch 4: 70
- Batch 5: 4
- HAVE — Batch 1: 55
- SKIP: 7

ToolKaro live totals after Batch 2: **247 tools** (Batch 1: 63, Batch 2: +184). Some ToolKaro tools cover several JellyKit directory entries (e.g. one converter page per unit family, mode variants), and some JellyKit entries are variants of one engine — the mapping below is entry-by-entry and honest about which side covers what.

## How the remaining gap closes

- **Batch 3** (next): the rest of the high-volume simple wins — image batch/filter/effects suite, PDF conversions and page ops, data studio pieces (charts, cleaners, column tools), remaining developer generators/references, remaining utility calculators/converters, business document generators. Target: +170–200 tools → ~430 total.
- **Batch 4**: interactive and device tools — recorders (screen/webcam/voice), key-pair generators, EXIF tools, social image makers at exact platform sizes, design generators (mesh/pattern/blob/clamp), audio effects. Target: +80–100 → ~520 total.
- **Batch 5**: the hard tail — PDF editor/annotator/compare/redact, keep-pitch audio DSP, playgrounds, HAR/TOML/GraphQL tooling, CORS-limited HTTP tester. Target: the remainder, minus the honest skips below.
- **Skipped honestly** (no placeholder pages): PDF password/permissions tools and Office→PDF converters — see the SKIP rows in the table for the exact technical reason and the local alternative we already ship.

## Full mapping — all 566 directory entries

| # | JellyKit tool (factual name) | Category | Status | ToolKaro equivalent / note |
|---|---|---|---|---|
| 1 | Photo Editor | image | Batch 3 |  |
| 2 | Screenshot Studio | image | Batch 3 |  |
| 3 | Image Compressor | image | HAVE — Batch 1 | compress-image |
| 4 | Image Converter | image | HAVE — Batch 1 | convert-image |
| 5 | Image Resizer | image | HAVE — Batch 1 | resize-image |
| 6 | Image Cropper | image | HAVE — Batch 1 | crop-image (%-trim UI) |
| 7 | Image Rotator | image | HAVE — Batch 1 | rotate-image |
| 8 | Image Metadata | image | Batch 3 |  |
| 9 | Remove Metadata | image | Batch 3 |  |
| 10 | Image Optimizer | image | Batch 3 |  |
| 11 | Batch Image Processor | image | Batch 3 |  |
| 12 | Batch Resize | image | Batch 3 |  |
| 13 | Batch Converter | image | Batch 3 |  |
| 14 | Batch Compressor | image | Batch 3 |  |
| 15 | Blur & Redact | image | Batch 3 |  |
| 16 | Pixelate | image | Batch 3 |  |
| 17 | Image Splitter | image | Batch 3 |  |
| 18 | Image Combiner | image | Batch 3 |  |
| 19 | Contact Sheet | image | Batch 3 |  |
| 20 | Color Extractor | image | Batch 3 |  |
| 21 | Palette from Image | image | Batch 3 |  |
| 22 | Image Dimensions | image | Batch 2 — DONE | image-dimensions |
| 23 | Image Compare | image | Batch 3 |  |
| 24 | Image Watermark | image | HAVE — Batch 1 | watermark-image |
| 25 | Images to PDF | image | HAVE — Batch 1 | images-to-pdf |
| 26 | Image Filters | image | Batch 3 |  |
| 27 | Image Effects | image | Batch 3 |  |
| 28 | Grayscale Image | image | Batch 2 — DONE | grayscale-image |
| 29 | Sepia Filter | image | Batch 2 — DONE | sepia-image |
| 30 | Invert Colors | image | Batch 2 — DONE | invert-image-colors |
| 31 | Duotone Effect | image | Batch 3 |  |
| 32 | Posterize Image | image | Batch 3 |  |
| 33 | Black & White Threshold | image | Batch 2 — DONE | black-white-threshold |
| 34 | Emboss Effect | image | Batch 3 |  |
| 35 | Edge Detection | image | Batch 3 |  |
| 36 | Photo to Pencil Sketch | image | Batch 3 |  |
| 37 | Halftone Generator | image | Batch 3 |  |
| 38 | Pixelate Image | image | Batch 2 — DONE | pixelate-image |
| 39 | Colorize Image | image | Batch 3 |  |
| 40 | Vignette | image | Batch 3 |  |
| 41 | Film Grain | image | Batch 3 |  |
| 42 | Blur Image | image | Batch 3 |  |
| 43 | Sharpen Image | image | Batch 3 |  |
| 44 | Gamma Correction | image | Batch 3 |  |
| 45 | Hue Shift | image | Batch 3 |  |
| 46 | Solarize | image | Batch 3 |  |
| 47 | Color Blindness Check (Image) | image | Batch 3 |  |
| 48 | Image Viewer | image | Batch 3 |  |
| 49 | Rotate, Flip & Crop (Batch) | image | Batch 3 |  |
| 50 | Image Flipper | image | Batch 3 |  |
| 51 | Batch Rotate | image | Batch 3 |  |
| 52 | Batch Crop to Ratio | image | Batch 3 |  |
| 53 | Add Border & Frame | image | Batch 3 |  |
| 54 | Rounded Corners | image | Batch 3 |  |
| 55 | Circle Crop | image | Batch 3 |  |
| 56 | Stitch Screenshots (Vertical) | image | Batch 3 |  |
| 57 | Stitch Images (Side by Side) | image | Batch 3 |  |
| 58 | Browser Mockup | image | Batch 3 |  |
| 59 | macOS Window Frame | image | Batch 3 |  |
| 60 | Windows Window Frame | image | Batch 3 |  |
| 61 | Phone Mockup | image | Batch 3 |  |
| 62 | Laptop Mockup | image | Batch 3 |  |
| 63 | JPG to PNG | image | Batch 3 |  |
| 64 | PNG to JPG | image | Batch 3 |  |
| 65 | JPG to WebP | image | Batch 3 |  |
| 66 | PNG to WebP | image | Batch 3 |  |
| 67 | WebP to JPG | image | Batch 3 |  |
| 68 | WebP to PNG | image | Batch 3 |  |
| 69 | AVIF to JPG | image | Batch 3 |  |
| 70 | AVIF to PNG | image | Batch 3 |  |
| 71 | BMP to PNG | image | Batch 3 |  |
| 72 | GIF to PNG | image | Batch 3 |  |
| 73 | GIF Maker | image | Batch 3 |  |
| 74 | Favicon Generator | image | HAVE — Batch 1 | favicon-generator |
| 75 | Letter / Emoji Favicon | image | Batch 3 |  |
| 76 | Image to ICO | image | Batch 3 |  |
| 77 | App Icon Generator | image | Batch 3 |  |
| 78 | Remove Solid Background | image | Batch 3 |  |
| 79 | Remove White Background | image | Batch 3 |  |
| 80 | Signature Extractor | image | Batch 3 |  |
| 81 | Green Screen Remover | image | Batch 3 |  |
| 82 | Meme Generator | image | Batch 3 |  |
| 83 | Add Caption to Image | image | Batch 3 |  |
| 84 | Add Text to Image | image | Batch 3 |  |
| 85 | Image to ASCII Art | image | Batch 3 |  |
| 86 | Sprite Sheet Generator | image | Batch 3 |  |
| 87 | Placeholder Image Generator | image | Batch 2 — DONE | placeholder-image-generator |
| 88 | Image to Base64 | image | HAVE — Batch 1 | image-to-base64 |
| 89 | PDF Studio | pdf | Batch 5 | Workspace bundle of the PDF tools; ship after Annotator/Sign land |
| 90 | PDF Editor | pdf | Batch 5 | Large interactive editor; partial features land earlier via Sign/Annotator |
| 91 | PDF Viewer | pdf | Batch 3 |  |
| 92 | Compress PDF | pdf | Batch 3 | Re-render pages via PDF.js to JPEG at lower DPI and rebuild with PDF-lib |
| 93 | Merge PDF | pdf | HAVE — Batch 1 | merge-pdf |
| 94 | Split PDF | pdf | HAVE — Batch 1 | split-pdf |
| 95 | Extract Pages | pdf | HAVE — Batch 1 | extract-pdf-pages |
| 96 | Delete Pages | pdf | Batch 2 — DONE | delete-pdf-pages |
| 97 | Reorder Pages | pdf | Batch 3 |  |
| 98 | Rotate Pages | pdf | HAVE — Batch 1 | rotate-pdf |
| 99 | Duplicate Pages | pdf | Batch 3 |  |
| 100 | Reverse Pages | pdf | Batch 2 — DONE | reverse-pdf-pages |
| 101 | Page Organizer | pdf | Batch 3 |  |
| 102 | PDF Annotator | pdf | Batch 3 |  |
| 103 | Sign PDF | pdf | Batch 3 |  |
| 104 | PDF to Images | pdf | HAVE — Batch 1 | pdf-to-images |
| 105 | PDF to Text | pdf | Batch 2 — DONE | pdf-to-text |
| 106 | PDF Metadata | pdf | HAVE — Batch 1 | pdf-info |
| 107 | Remove PDF Metadata | pdf | Batch 3 |  |
| 108 | PDF Size Analyzer | pdf | Batch 3 |  |
| 109 | Add Watermark | pdf | Batch 3 |  |
| 110 | Add Page Numbers | pdf | HAVE — Batch 1 | pdf-page-numbers |
| 111 | Extract PDF Images | pdf | Batch 3 |  |
| 112 | PDF Screenshot | pdf | Batch 3 |  |
| 113 | Remove Pages by Range | pdf | Batch 2 — DONE | delete-pdf-pages (range syntax supported) |
| 114 | Compare PDFs | pdf | Batch 3 |  |
| 115 | Redact PDF (secure) | pdf | Batch 3 |  |
| 116 | PDF Header & Footer | pdf | Batch 3 |  |
| 117 | Add Date to PDF | pdf | Batch 3 |  |
| 118 | Bates Numbering | pdf | Batch 3 |  |
| 119 | Flatten PDF Form | pdf | Batch 3 |  |
| 120 | PDF Structure Inspector | pdf | Batch 3 |  |
| 121 | PDF Page Counter | pdf | Batch 3 |  |
| 122 | PDF Page Size & Orientation | pdf | Batch 3 |  |
| 123 | PDF Version Checker | pdf | Batch 3 |  |
| 124 | PDF Font Inspector | pdf | Batch 3 |  |
| 125 | PDF Attachment Extractor | pdf | Batch 3 |  |
| 126 | PDF Color Space Inspector | pdf | Batch 3 |  |
| 127 | Text to PDF | pdf | Batch 2 — DONE | text-to-pdf |
| 128 | Markdown to PDF | pdf | Batch 3 |  |
| 129 | Word to PDF | pdf | SKIP | Faithful DOCX rendering needs an Office-grade layout engine; a text-only approximation would misrepresent the tool. Skipped honestly. |
| 130 | PowerPoint to PDF | pdf | SKIP | Same Office-rendering limit as Word to PDF. Skipped honestly. |
| 131 | HTML to PDF | pdf | Batch 3 |  |
| 132 | PDF Word Counter | pdf | Batch 3 |  |
| 133 | PDF to HTML | pdf | Batch 3 |  |
| 134 | PDF Presentation Mode | pdf | Batch 3 |  |
| 135 | PDF to WebP | pdf | Batch 3 |  |
| 136 | PDF to JPG | pdf | Batch 3 |  |
| 137 | PDF to PNG | pdf | Batch 3 |  |
| 138 | Extract Odd or Even Pages | pdf | Batch 3 |  |
| 139 | Unlock PDF | pdf | SKIP | Removing a password needs a full PDF decryption/re-encryption engine (qpdf-class); PDF-lib cannot do it. Honest local alternative already shipped: file-encryption locks any file with AES-256-GCM. |
| 140 | Protect PDF | pdf | SKIP | Same engine limit as Unlock PDF — PDF-lib has no encryption writer. Alternative shipped: file-encryption (AES-256-GCM on the file itself). |
| 141 | Change PDF Password | pdf | SKIP | Same qpdf-class engine limit; see Unlock PDF. |
| 142 | Restrict PDF Permissions | pdf | SKIP | Same qpdf-class engine limit; see Unlock PDF. |
| 143 | N-up PDF (Pages per Sheet) | pdf | Batch 3 |  |
| 144 | PDF Booklet Maker | pdf | Batch 3 |  |
| 145 | Crop PDF | pdf | Batch 3 |  |
| 146 | Resize PDF Pages | pdf | Batch 3 |  |
| 147 | Add Margins to PDF | pdf | Batch 3 |  |
| 148 | Merge Front & Back Scans | pdf | Batch 3 |  |
| 149 | CSV Studio | data | Batch 3 |  |
| 150 | JSON Studio | data | Batch 3 |  |
| 151 | CSV Analyzer | data | Batch 2 — DONE | csv-analyzer |
| 152 | CSV Cleaner | data | Batch 3 |  |
| 153 | CSV Charts | data | Batch 3 |  |
| 154 | Duplicate Row Finder | data | Batch 2 — DONE | duplicate-row-finder |
| 155 | Missing Value Analyzer | data | Batch 3 |  |
| 156 | Column Splitter | data | Batch 3 |  |
| 157 | Column Merger | data | Batch 3 |  |
| 158 | Sort & Filter Data | data | Batch 3 |  |
| 159 | CSV to JSON | data | HAVE — Batch 1 | csv-to-json |
| 160 | JSON to CSV | data | HAVE — Batch 1 | json-to-csv |
| 161 | JSON Formatter | data | HAVE — Batch 1 | json-formatter |
| 162 | JSON Validator | data | Batch 3 |  |
| 163 | JSON Viewer | data | Batch 3 |  |
| 164 | JSON Schema Generator | data | Batch 2 — DONE | json-schema-generator |
| 165 | JSON Diff | data | Batch 2 — DONE | json-diff |
| 166 | TSV to CSV | data | Batch 2 — DONE | tsv-csv-converter |
| 167 | CSV to TSV | data | Batch 2 — DONE | tsv-csv-converter |
| 168 | CSV Delimiter Converter | data | Batch 2 — DONE | csv-delimiter-converter |
| 169 | CSV Validator | data | Batch 3 |  |
| 170 | CSV Formatter | data | Batch 3 |  |
| 171 | Statistics Calculator | data | Batch 2 — DONE | statistics-calculator |
| 172 | Standard Deviation Calculator | data | Batch 2 — DONE | standard-deviation-calculator |
| 173 | Percentile Calculator | data | Batch 2 — DONE | percentile-calculator |
| 174 | Regex Tester | developer | HAVE — Batch 1 | regex-tester |
| 175 | Regex Patterns | developer | Batch 3 |  |
| 176 | Diff Checker | developer | Batch 2 — DONE | text-diff (line diff engine) |
| 177 | JWT Decoder | developer | HAVE — Batch 1 | jwt-decoder |
| 178 | Base64 Encoder | developer | Batch 3 |  |
| 179 | Base64 Decoder | developer | Batch 3 |  |
| 180 | URL Encoder | developer | Batch 3 |  |
| 181 | URL Decoder | developer | Batch 3 |  |
| 182 | HTML Encoder | developer | Batch 3 |  |
| 183 | HTML Decoder | developer | Batch 3 |  |
| 184 | Hash Generator | developer | HAVE — Batch 1 | hash-generator |
| 185 | UUID Generator | developer | HAVE — Batch 1 | uuid-generator |
| 186 | Nano ID Generator | developer | Batch 2 — DONE | nanoid-generator |
| 187 | Timestamp Converter | developer | HAVE — Batch 1 | timestamp-converter |
| 188 | Unix Timestamp | developer | Batch 3 |  |
| 189 | SQL Formatter | developer | Batch 2 — DONE | sql-formatter |
| 190 | SQL Minifier | developer | Batch 2 — DONE | sql-formatter (minify action) |
| 191 | YAML Formatter | developer | Batch 3 |  |
| 192 | YAML ⇄ JSON | developer | Batch 2 — DONE | yaml-json-converter (simple mapping YAML) |
| 193 | XML Formatter | developer | Batch 2 — DONE | xml-formatter |
| 194 | XML Validator | developer | Batch 2 — DONE | xml-formatter (validate action) |
| 195 | Cron Expression Helper | developer | Batch 2 — DONE | cron-explainer |
| 196 | HTTP Status Codes | developer | Batch 2 — DONE | http-status-reference |
| 197 | MIME Type Lookup | developer | Batch 2 — DONE | mime-type-lookup |
| 198 | User-Agent Inspector | developer | Batch 3 |  |
| 199 | Browser Info | developer | Batch 3 |  |
| 200 | Keyboard Inspector | developer | Batch 3 |  |
| 201 | Hex Encoder | developer | Batch 2 — DONE | hex-text-converter |
| 202 | Hex Decoder | developer | Batch 2 — DONE | hex-text-converter |
| 203 | Text ⇄ Binary | developer | Batch 3 |  |
| 204 | Text ⇄ ASCII Codes | developer | Batch 2 — DONE | ascii-code-converter |
| 205 | Text ⇄ Octal | developer | Batch 3 |  |
| 206 | Unicode Escape Converter | developer | Batch 2 — DONE | unicode-escape-converter |
| 207 | Text ⇄ Unicode Code Points | developer | Batch 2 — DONE | unicode-code-points |
| 208 | Base32 Encode / Decode | developer | Batch 2 — DONE | base32-tool |
| 209 | ROT13 | developer | Batch 2 — DONE | rot13-cipher |
| 210 | Morse Code Translator | developer | Batch 2 — DONE | morse-code |
| 211 | Unicode Character Inspector | developer | Batch 2 — DONE | unicode-code-points (per-char listing) |
| 212 | JSON Minifier | developer | Batch 2 — DONE | json-minifier |
| 213 | JSON Sort Keys | developer | Batch 2 — DONE | json-sort-keys |
| 214 | JSON Flatten | developer | Batch 2 — DONE | json-flatten |
| 215 | JSON Unflatten | developer | Batch 2 — DONE | json-flatten (unflatten action) |
| 216 | JSON Escape | developer | Batch 2 — DONE | json-escape |
| 217 | JSON Unescape | developer | Batch 2 — DONE | json-escape |
| 218 | JSONPath Tester | developer | Batch 3 |  |
| 219 | JSON to TypeScript | developer | Batch 2 — DONE | json-to-typescript |
| 220 | URL Parser | developer | Batch 2 — DONE | url-parser |
| 221 | URL Cleaner | developer | Batch 2 — DONE | url-cleaner |
| 222 | UTM Cleaner | developer | Batch 2 — DONE | url-cleaner (UTM params stripped) |
| 223 | Query String Builder | developer | Batch 2 — DONE | query-string-tools |
| 224 | Query String Parser | developer | Batch 2 — DONE | query-string-tools |
| 225 | UTM Link Builder | developer | Batch 2 — DONE | utm-builder |
| 226 | HTTP Client | developer | SKIP | Browser fetch is bound by target-site CORS, so a general HTTP client silently fails for most APIs. Revisit in Batch 5 as an explicitly CORS-limited tester. |
| 227 | cURL Converter | developer | Batch 3 |  |
| 228 | cURL Generator | developer | Batch 3 |  |
| 229 | fetch() Code Generator | developer | Batch 3 |  |
| 230 | Axios Code Generator | developer | Batch 3 |  |
| 231 | HTTPie Command Generator | developer | Batch 3 |  |
| 232 | HTTP Headers Reference | developer | Batch 3 |  |
| 233 | Git Command Reference | developer | Batch 3 |  |
| 234 | ASCII Table | developer | Batch 3 |  |
| 235 | Gitignore Generator | developer | Batch 2 — DONE | gitignore-generator |
| 236 | Conventional Commit Builder | developer | Batch 3 |  |
| 237 | Git Branch Name Generator | developer | Batch 2 — DONE | git-branch-generator |
| 238 | SemVer Calculator | developer | Batch 2 — DONE | semver-tool (parse + bump actions) |
| 239 | SemVer Parser | developer | Batch 2 — DONE | semver-tool |
| 240 | GitHub URL Parser | developer | Batch 3 |  |
| 241 | CSV to SQL INSERT | developer | Batch 2 — DONE | csv-to-sql |
| 242 | JSON to SQL INSERT | developer | Batch 3 |  |
| 243 | SQL INSERT Generator | developer | Batch 3 |  |
| 244 | SQL IN Clause Generator | developer | Batch 2 — DONE | sql-in-clause |
| 245 | Mock Data Generator | developer | Batch 2 — DONE | mock-data-generator |
| 246 | Mock JSON Generator | developer | Batch 2 — DONE | mock-data-generator (JSON output) |
| 247 | Mock CSV Generator | developer | Batch 3 |  |
| 248 | HTML Formatter | developer | Batch 3 |  |
| 249 | HTML Minifier | developer | Batch 2 — DONE | html-minifier |
| 250 | CSS Formatter | developer | Batch 2 — DONE | css-minifier-formatter |
| 251 | CSS Minifier | developer | Batch 2 — DONE | css-minifier-formatter |
| 252 | HTML / CSS / JS Playground | developer | Batch 3 |  |
| 253 | CSS Playground | developer | Batch 3 |  |
| 254 | JavaScript Playground | developer | Batch 3 |  |
| 255 | Regex Escape | developer | Batch 2 — DONE | regex-escape |
| 256 | Regex Splitter | developer | Batch 3 |  |
| 257 | Regex Match Extractor | developer | Batch 2 — DONE | regex-extractor |
| 258 | JWT Generator / Signer | developer | Batch 3 |  |
| 259 | Subnet / CIDR Calculator | developer | Batch 2 — DONE | subnet-calculator |
| 260 | Subnet Splitter | developer | Batch 3 |  |
| 261 | IP Range to CIDR | developer | Batch 3 |  |
| 262 | IPv6 Calculator | developer | Batch 3 |  |
| 263 | IP Address Converter | developer | Batch 3 |  |
| 264 | chmod Calculator | developer | Batch 2 — DONE | chmod-calculator |
| 265 | Code to Image | developer | Batch 3 |  |
| 266 | Markdown Editor | developer | Batch 3 |  |
| 267 | Markdown Preview | developer | Batch 3 | Full-width rendered preview page; markdown-to-html (Batch 2) already covers conversion |
| 268 | Text Cleaner | text | Batch 3 |  |
| 269 | Text Analyzer | text | Batch 2 — DONE | word-counter + character/sentence/line/paragraph counters |
| 270 | Word Counter | text | HAVE — Batch 1 | word-counter |
| 271 | Character Counter | text | Batch 2 — DONE | character-counter |
| 272 | Reading Time | text | Batch 2 — DONE | reading-time |
| 273 | Remove Duplicate Lines | text | HAVE — Batch 1 | remove-duplicate-lines |
| 274 | Sort Lines | text | HAVE — Batch 1 | sort-lines |
| 275 | Reverse Lines | text | Batch 2 — DONE | reverse-lines |
| 276 | Remove Empty Lines | text | Batch 2 — DONE | remove-empty-lines |
| 277 | Extract URLs | text | Batch 2 — DONE | extract-urls |
| 278 | Extract Emails | text | Batch 2 — DONE | extract-emails |
| 279 | Extract Hashtags | text | Batch 2 — DONE | extract-hashtags |
| 280 | Extract Mentions | text | Batch 2 — DONE | extract-mentions |
| 281 | Case Converter | text | HAVE — Batch 1 | case-converter |
| 282 | camelCase | text | Batch 2 — DONE | camelcase-converter |
| 283 | PascalCase | text | Batch 2 — DONE | pascalcase-converter |
| 284 | snake_case | text | Batch 2 — DONE | case-converter (snake mode) / slug family |
| 285 | kebab-case | text | Batch 2 — DONE | case-converter (kebab mode) |
| 286 | Slug Generator | text | HAVE — Batch 1 | slug-generator |
| 287 | Lorem Ipsum | text | HAVE — Batch 1 | lorem-ipsum |
| 288 | Text Diff | text | Batch 2 — DONE | text-diff |
| 289 | Find & Replace | text | Batch 2 — DONE | find-and-replace |
| 290 | Line Numbers | text | Batch 2 — DONE | add-line-numbers |
| 291 | Whitespace Visualizer | text | Batch 2 — DONE | whitespace-visualizer |
| 292 | Markdown to HTML | text | Batch 2 — DONE | markdown-to-html |
| 293 | HTML to Markdown | text | Batch 2 — DONE | html-to-markdown |
| 294 | Markdown TOC Generator | text | Batch 3 |  |
| 295 | Markdown Link Extractor | text | Batch 3 |  |
| 296 | Markdown Formatter | text | Batch 3 |  |
| 297 | Duplicate Word Finder | text | Batch 2 — DONE | duplicate-word-finder |
| 298 | Repeated Phrase Finder | text | Batch 2 — DONE | duplicate-word-finder (repeated-word section) |
| 299 | Shuffle Lines | text | Batch 2 — DONE | shuffle-lines |
| 300 | Trim Whitespace | text | Batch 2 — DONE | trim-lines |
| 301 | Remove Extra Spaces | text | Batch 2 — DONE | remove-extra-spaces |
| 302 | Strip HTML Tags | text | Batch 2 — DONE | strip-html-tags |
| 303 | Smart Quotes to Straight | text | Batch 2 — DONE | smart-quotes-converter |
| 304 | Extract Numbers | text | Batch 2 — DONE | extract-numbers |
| 305 | Extract Phone Numbers | text | Batch 2 — DONE | extract-phone-numbers |
| 306 | CONSTANT_CASE | text | Batch 2 — DONE | constant-case-converter |
| 307 | dot.case | text | Batch 2 — DONE | dot-case-converter |
| 308 | path/case | text | Batch 2 — DONE | path-case-converter |
| 309 | lowercase | text | Batch 2 — DONE | lowercase-converter |
| 310 | UPPERCASE | text | Batch 2 — DONE | uppercase-converter |
| 311 | Title Case | text | Batch 2 — DONE | title-case-converter |
| 312 | Sentence case | text | Batch 2 — DONE | sentence-case-converter |
| 313 | Sentence Counter | text | Batch 2 — DONE | sentence-counter |
| 314 | Paragraph Counter | text | Batch 2 — DONE | paragraph-counter |
| 315 | Line Counter | text | Batch 2 — DONE | line-counter |
| 316 | Markdown Diff | text | Batch 2 — DONE | text-diff (works on Markdown text) |
| 317 | Fancy Text Generator | text | Batch 2 — DONE | fancy-* family (bold/italic/script/small-caps/bubble/strike/upside-down pages) |
| 318 | Bold Text Generator | text | Batch 2 — DONE | fancy-bold-text |
| 319 | Italic Text Generator | text | Batch 2 — DONE | fancy-italic-text |
| 320 | Cursive Text Generator | text | Batch 2 — DONE | cursive-text-generator |
| 321 | Strikethrough Text | text | Batch 2 — DONE | strikethrough-text |
| 322 | Upside Down Text | text | Batch 2 — DONE | upside-down-text |
| 323 | Small Caps Text | text | Batch 2 — DONE | small-caps-text |
| 324 | Bubble Text | text | Batch 2 — DONE | bubble-text-generator |
| 325 | Fancy Text to Plain Text | text | Batch 2 — DONE | fancy-text-to-plain |
| 326 | Color Picker | design | HAVE — Batch 1 | color-converter (convert side) |
| 327 | Palette Generator | design | HAVE — Batch 1 | palette-generator |
| 328 | Gradient Generator | design | HAVE — Batch 1 | gradient-generator |
| 329 | Shadow Generator | design | HAVE — Batch 1 | box-shadow-generator |
| 330 | Border Radius | design | Batch 2 — DONE | border-radius-generator |
| 331 | Contrast Checker | design | Batch 2 — DONE | contrast-checker |
| 332 | Type Scale | design | Batch 4 |  |
| 333 | Font Pairing | design | Batch 4 |  |
| 334 | Font Preview | design | Batch 4 |  |
| 335 | SVG Viewer | design | Batch 4 |  |
| 336 | SVG Optimizer | design | Batch 4 |  |
| 337 | SVG to PNG | design | Batch 2 — DONE | svg-to-png |
| 338 | SVG Inspector | design | Batch 4 |  |
| 339 | Aspect Ratio Calculator | design | Batch 2 — DONE | aspect-ratio-calculator |
| 340 | Spacing Calculator | design | Batch 2 — DONE | px-rem-converter (px/rem spacing side) |
| 341 | Text Shadow Generator | design | Batch 2 — DONE | text-shadow-generator |
| 342 | Glassmorphism Generator | design | Batch 2 — DONE | glassmorphism-generator |
| 343 | Neumorphism Generator | design | Batch 4 |  |
| 344 | Neo-Brutalism Generator | design | Batch 4 |  |
| 345 | CSS Button Generator | design | Batch 2 — DONE | css-button-generator |
| 346 | CSS Blob Generator | design | Batch 4 |  |
| 347 | CSS Noise Generator | design | Batch 4 |  |
| 348 | CSS clamp() Generator | design | Batch 4 |  |
| 349 | Responsive Font Calculator | design | Batch 4 |  |
| 350 | Color Blindness Simulator | design | Batch 4 |  |
| 351 | Background Generator | design | Batch 4 |  |
| 352 | Mesh Gradient Generator | design | Batch 4 |  |
| 353 | Pattern Generator | design | Batch 4 |  |
| 354 | Noise Texture Generator | design | Batch 4 |  |
| 355 | CSS Pattern Generator | design | Batch 4 |  |
| 356 | File Inspector | file | HAVE — Batch 1 | file-inspector |
| 357 | ZIP Extractor | file | HAVE — Batch 1 | zip-extractor |
| 358 | ZIP Creator | file | HAVE — Batch 1 | zip-creator |
| 359 | File Type Detector | file | Batch 3 |  |
| 360 | File Size Analyzer | file | Batch 3 |  |
| 361 | Batch Rename | file | Batch 3 |  |
| 362 | Duplicate File Finder | file | Batch 2 — DONE | duplicate-file-finder |
| 363 | File Compare | file | Batch 2 — DONE | file-compare |
| 364 | Folder Overview | file | Batch 3 |  |
| 365 | Archive Browser | file | Batch 3 |  |
| 366 | Hex Viewer | file | Batch 3 |  |
| 367 | Unit Converter | utilities | HAVE — Batch 1 | unit-converter |
| 368 | Length Converter | utilities | Batch 2 — DONE | length-converter |
| 369 | Weight Converter | utilities | Batch 2 — DONE | weight-converter |
| 370 | Temperature Converter | utilities | Batch 2 — DONE | temperature-converter |
| 371 | Speed Converter | utilities | Batch 2 — DONE | speed-converter |
| 372 | Area Converter | utilities | Batch 2 — DONE | area-converter |
| 373 | Volume Converter | utilities | Batch 2 — DONE | volume-converter |
| 374 | Bytes Converter | utilities | Batch 2 — DONE | data-storage-converter |
| 375 | Percentage Calculator | utilities | HAVE — Batch 1 | percentage-calculator |
| 376 | Percentage Change | utilities | Batch 2 — DONE | percentage-calculator (change mode, Batch 1) + ratio family |
| 377 | Ratio Calculator | utilities | Batch 2 — DONE | ratio-calculator |
| 378 | Compound Interest | utilities | Batch 2 — DONE | compound-interest-calculator |
| 379 | CAGR Calculator | utilities | Batch 2 — DONE | cagr-calculator |
| 380 | Loan Calculator | utilities | Batch 2 — DONE | mortgage-calculator / emi-calculator engine |
| 381 | EMI Calculator | utilities | HAVE — Batch 1 | emi-calculator |
| 382 | Discount Calculator | utilities | Batch 2 — DONE | discount-calculator |
| 383 | Tip Calculator | utilities | Batch 2 — DONE | tip-calculator |
| 384 | Time Calculator | utilities | Batch 3 |  |
| 385 | Date Difference | utilities | HAVE — Batch 1 | date-difference |
| 386 | Time Zone Converter | utilities | Batch 3 |  |
| 387 | DPI & Print Size | utilities | Batch 3 |  |
| 388 | Resolution Calculator | utilities | Batch 3 |  |
| 389 | Scientific Calculator | utilities | Batch 3 |  |
| 390 | Simple Interest | utilities | Batch 2 — DONE | simple-interest-calculator |
| 391 | SIP Calculator | utilities | HAVE — Batch 1 | sip-calculator |
| 392 | Inflation Calculator | utilities | Batch 2 — DONE | inflation-calculator |
| 393 | Savings Goal Calculator | utilities | Batch 2 — DONE | savings-goal-calculator |
| 394 | Rule of 72 | utilities | Batch 2 — DONE | rule-of-72 |
| 395 | Unit Price Comparison | utilities | Batch 3 |  |
| 396 | VAT / GST / Sales Tax | utilities | Batch 2 — DONE | gst-calculator (Batch 1) |
| 397 | Average Calculator | utilities | Batch 2 — DONE | average-calculator |
| 398 | Weighted Average | utilities | Batch 3 |  |
| 399 | Prime Number Checker | utilities | Batch 2 — DONE | prime-checker |
| 400 | GCD & LCM Calculator | utilities | Batch 2 — DONE | gcd-lcm-calculator |
| 401 | Factorial Calculator | utilities | Batch 2 — DONE | factorial-calculator |
| 402 | Exponent & Root Calculator | utilities | Batch 3 |  |
| 403 | Logarithm Calculator | utilities | Batch 2 — DONE | logarithm-calculator |
| 404 | Modulo Calculator | utilities | Batch 3 |  |
| 405 | Quadratic Equation Solver | utilities | Batch 2 — DONE | quadratic-solver |
| 406 | Fraction Calculator | utilities | Batch 2 — DONE | fraction-calculator |
| 407 | Split Bill Calculator | utilities | Batch 2 — DONE | split-bill-calculator |
| 408 | Proportion Calculator | utilities | Batch 2 — DONE | ratio-calculator (proportion solving side) |
| 409 | Mortgage Calculator | utilities | Batch 2 — DONE | mortgage-calculator |
| 410 | World Clock | utilities | Batch 2 — DONE | world-clock |
| 411 | QR Code Generator | utilities | HAVE — Batch 1 | qr-generator |
| 412 | Wi-Fi QR Code | utilities | Batch 3 |  |
| 413 | Contact QR Code (vCard) | utilities | Batch 3 |  |
| 414 | QR Code Scanner | utilities | Batch 3 |  |
| 415 | Barcode Generator | utilities | HAVE — Batch 1 | barcode-generator (Code 39) |
| 416 | EAN-13 Barcode | utilities | Batch 3 |  |
| 417 | UPC-A Barcode | utilities | Batch 3 |  |
| 418 | Week Number | utilities | Batch 2 — DONE | week-number-calculator |
| 419 | ISO 8601 Formatter | utilities | Batch 3 |  |
| 420 | Relative Time | utilities | Batch 3 |  |
| 421 | Countdown | utilities | Batch 2 — DONE | countdown-timer |
| 422 | Duration Calculator | utilities | Batch 3 |  |
| 423 | Working Days Calculator | utilities | Batch 2 — DONE | working-days-calculator |
| 424 | Add / Subtract Days | utilities | Batch 2 — DONE | add-subtract-days |
| 425 | Random Number Generator | utilities | Batch 2 — DONE | random-number-generator |
| 426 | Random Color Generator | utilities | Batch 3 |  |
| 427 | Random Name Generator | utilities | Batch 3 |  |
| 428 | Random Picker | utilities | Batch 3 |  |
| 429 | Dice Roller & Coin Flip | utilities | Batch 2 — DONE | dice-roller (coin flip included) |
| 430 | px ⇄ rem / em Converter | utilities | Batch 2 — DONE | px-rem-converter |
| 431 | Viewport Unit Calculator | utilities | Batch 3 |  |
| 432 | 8px Grid Calculator | utilities | Batch 3 |  |
| 433 | Golden Ratio Calculator | utilities | Batch 3 |  |
| 434 | Number Base Converter | utilities | Batch 2 — DONE | base-converter (Batch 1) |
| 435 | Roman Numeral Converter | utilities | Batch 2 — DONE | roman-numeral-converter |
| 436 | Number to Words | utilities | Batch 2 — DONE | number-to-words |
| 437 | Amount in Words (Cheque Writer) | utilities | Batch 2 — DONE | number-to-words (Indian numbering, cheque-suitable) |
| 438 | Stopwatch | utilities | Batch 2 — DONE | stopwatch |
| 439 | Countdown Timer | utilities | Batch 2 — DONE | countdown-timer |
| 440 | Pomodoro Timer | utilities | Batch 3 |  |
| 441 | BMI Calculator | utilities | HAVE — Batch 1 | bmi-calculator |
| 442 | Calorie Calculator (TDEE) | utilities | Batch 2 — DONE | calorie-calculator |
| 443 | Age Calculator | utilities | HAVE — Batch 1 | age-calculator |
| 444 | Fuel Cost Calculator | utilities | Batch 2 — DONE | fuel-cost-calculator |
| 445 | Electricity Cost Calculator | utilities | Batch 2 — DONE | electricity-cost-calculator |
| 446 | Running Pace Calculator | utilities | Batch 2 — DONE | running-pace-calculator |
| 447 | Password Generator | security | HAVE — Batch 1 | password-generator |
| 448 | Passphrase Generator | security | Batch 2 — DONE | passphrase-generator |
| 449 | Random String Generator | security | Batch 2 — DONE | random-string-generator |
| 450 | Secret Key Generator | security | Batch 2 — DONE | secret-key-generator |
| 451 | EXIF Viewer | security | Batch 4 |  |
| 452 | EXIF Remover | security | Batch 4 |  |
| 453 | Text Redactor | security | Batch 2 — DONE | text-redactor |
| 454 | Token Inspector | security | Batch 2 — DONE | jwt-decoder (Batch 1) |
| 455 | Random Hex Generator | security | Batch 2 — DONE | secret-key-generator (hex output) |
| 456 | Random Base64 / Key Generator | security | Batch 2 — DONE | secret-key-generator (hex/Base64/Base64URL output) |
| 457 | PIN Generator | security | Batch 2 — DONE | pin-generator |
| 458 | File Hash / Checksum | security | Batch 2 — DONE | file-hash-checksum |
| 459 | Encrypt File | security | HAVE — Batch 1 | file-encryption |
| 460 | Decrypt File | security | HAVE — Batch 1 | file-encryption (same tool, unlock mode) |
| 461 | Encrypt Text | security | Batch 4 |  |
| 462 | Decrypt Text | security | Batch 4 |  |
| 463 | 2FA Code Generator (TOTP) | security | Batch 2 — DONE | totp-generator |
| 464 | Key Pair Generator | security | Batch 4 | WebCrypto generateKey + JWK/PEM export |
| 465 | SSH Key Generator | security | Batch 4 | WebCrypto Ed25519 + OpenSSH encoding |
| 466 | RSA Key Generator | security | Batch 4 | WebCrypto RSA generateKey + PEM export |
| 467 | Audio Inspector | media | Batch 4 |  |
| 468 | Waveform Viewer | media | Batch 4 |  |
| 469 | Audio Trimmer | media | HAVE — Batch 1 | audio-trimmer |
| 470 | Video Metadata | media | Batch 4 |  |
| 471 | Video Frame Extractor | media | HAVE — Batch 1 | video-frame |
| 472 | Video Thumbnails | media | Batch 4 |  |
| 473 | Video to GIF | media | Batch 4 |  |
| 474 | GIF Frame Extractor | media | Batch 4 |  |
| 475 | Audio Spectrogram | media | Batch 4 |  |
| 476 | Extract Audio from Video | media | Batch 4 |  |
| 477 | Change Audio Volume | media | Batch 4 |  |
| 478 | Audio Fade In / Out | media | Batch 4 |  |
| 479 | Trim Video | media | Batch 4 |  |
| 480 | Crop Video | media | Batch 4 |  |
| 481 | Compress Video | media | Batch 4 |  |
| 482 | Resize Video | media | Batch 4 |  |
| 483 | Remove Audio from Video | media | Batch 4 |  |
| 484 | Images to GIF | media | Batch 4 |  |
| 485 | Screen Recorder | media | Batch 4 | getDisplayMedia + MediaRecorder — genuinely buildable client-side |
| 486 | Webcam Recorder | media | Batch 4 | getUserMedia + MediaRecorder |
| 487 | Voice Recorder | media | Batch 4 | getUserMedia audio + MediaRecorder |
| 488 | Webcam Photo | media | Batch 4 | getUserMedia + canvas capture |
| 489 | Change Audio Speed | media | Batch 4 |  |
| 490 | Change Tempo (Keep Pitch) | media | Batch 5 | Needs a phase-vocoder/OLA DSP pipeline; pitch-follows-speed variant is easy, keep-pitch is not |
| 491 | Pitch Shifter | media | Batch 5 | Same DSP family as tempo-keep-pitch |
| 492 | Reverse Audio | media | Batch 4 |  |
| 493 | Normalize Audio | media | Batch 4 |  |
| 494 | Remove Silence | media | Batch 4 |  |
| 495 | Stereo ↔ Mono | media | Batch 4 |  |
| 496 | Audio to WAV Converter | media | Batch 4 |  |
| 497 | Audio Joiner | media | Batch 4 |  |
| 498 | Tone Generator | media | Batch 2 — DONE | tone-generator |
| 499 | White / Pink / Brown Noise | media | Batch 2 — DONE | noise-generator (white noise WAV; pink/brown = Batch 4 filter variants) |
| 500 | Frequency Sweep | media | Batch 4 |  |
| 501 | Binaural Beats | media | Batch 4 |  |
| 502 | DTMF Tone Generator | media | Batch 4 |  |
| 503 | Metronome | media | Batch 2 — DONE | metronome |
| 504 | Rotate / Flip Video | media | Batch 4 |  |
| 505 | Change Video Speed | media | Batch 4 |  |
| 506 | Video Converter (WebM / MP4) | media | Batch 4 |  |
| 507 | Invoice Generator | business | HAVE — Batch 1 | invoice-generator |
| 508 | Receipt Generator | business | Batch 2 — DONE | receipt-generator |
| 509 | Quote / Estimate Generator | business | Batch 2 — DONE | quote-generator |
| 510 | Simple Bill Generator | business | Batch 3 |  |
| 511 | Expense Report | business | Batch 3 |  |
| 512 | Packing Slip | business | Batch 3 |  |
| 513 | Profit Margin Calculator | business | Batch 2 — DONE | profit-margin-calculator |
| 514 | Markup Calculator | business | Batch 2 — DONE | markup-calculator |
| 515 | Break-even Calculator | business | Batch 2 — DONE | break-even-calculator |
| 516 | Revenue Calculator | business | Batch 3 |  |
| 517 | Commission Calculator | business | Batch 2 — DONE | commission-calculator |
| 518 | Hourly ↔ Annual Salary | business | Batch 2 — DONE | salary-converter |
| 519 | ROI Calculator | business | Batch 2 — DONE | roi-calculator |
| 520 | ROAS Calculator | business | Batch 3 |  |
| 521 | Conversion Rate Calculator | business | Batch 3 |  |
| 522 | CTR Calculator | business | Batch 2 — DONE | ctr-calculator |
| 523 | CPM Calculator | business | Batch 2 — DONE | cpm-calculator |
| 524 | CPC Calculator | business | Batch 2 — DONE | cpc-calculator |
| 525 | Timesheet to Invoice | business | Batch 3 |  |
| 526 | Purchase Order Generator | business | Batch 3 |  |
| 527 | Proforma Invoice | business | Batch 3 |  |
| 528 | Credit Note | business | Batch 3 |  |
| 529 | Freelance Rate Calculator | business | Batch 2 — DONE | freelance-rate-calculator |
| 530 | Social Image Maker | social | Batch 4 |  |
| 531 | Social Image Resizer | social | Batch 4 |  |
| 532 | Instagram Post (1080×1080) | social | Batch 4 |  |
| 533 | Instagram Story (1080×1920) | social | Batch 4 |  |
| 534 | X / Twitter Post Image (1600×900) | social | Batch 4 |  |
| 535 | X / Twitter Header (1500×500) | social | Batch 4 |  |
| 536 | LinkedIn Post (1200×627) | social | Batch 4 |  |
| 537 | LinkedIn Banner (1584×396) | social | Batch 4 |  |
| 538 | YouTube Thumbnail (1280×720) | social | Batch 4 |  |
| 539 | YouTube Banner (2560×1440) | social | Batch 4 |  |
| 540 | Open Graph Image (1200×630) | social | Batch 4 |  |
| 541 | Profile Picture Maker | social | Batch 4 |  |
| 542 | Social Character Counter | social | HAVE — Batch 1 | social-characters |
| 543 | Caption Formatter | social | HAVE — Batch 1 | caption-formatter |
| 544 | Line Break Formatter | social | Batch 2 — DONE | caption-formatter (Batch 1) |
| 545 | Hashtag Formatter | social | Batch 2 — DONE | hashtag-formatter |
| 546 | Thread Splitter | social | Batch 2 — DONE | thread-splitter |
| 547 | AI Token Counter & Cost Estimator | developer | Batch 3 |  |
| 548 | AI Prompt Cleaner & Formatter | developer | Batch 3 |  |
| 549 | .env File Validator & Diff | developer | Batch 3 |  |
| 550 | Robots.txt & AI Crawler Generator | developer | Batch 3 |  |
| 551 | Schema.org JSON-LD Generator | developer | Batch 3 |  |
| 552 | Meta Tag & SERP / OG Previewer | developer | Batch 3 |  |
| 553 | SVG to React / JSX Converter | developer | Batch 3 |  |
| 554 | Tailwind Color Scale Generator | developer | Batch 3 |  |
| 555 | WCAG Contrast Matrix | developer | Batch 3 |  |
| 556 | Markdown Table Generator | developer | Batch 3 |  |
| 557 | GraphQL Formatter & Minifier | developer | Batch 3 |  |
| 558 | HAR Network File Analyzer | developer | Batch 3 |  |
| 559 | CSS Grid Layout Generator | developer | Batch 3 |  |
| 560 | TOML ⇄ JSON Converter | developer | Batch 3 |  |
| 561 | WebP & AVIF Bandwidth Calculator | developer | Batch 3 |  |
| 562 | Visual Cron Expression Builder | developer | Batch 3 |  |
| 563 | Browser Text to Speech Reader | developer | Batch 3 |  |
| 564 | ATS Resume Checker | career | HAVE — Batch 1 | ats-checker |
| 565 | Resume Bullet Scorer | career | Batch 3 |  |
| 566 | Cover Letter Word & Tone Audit | career | Batch 3 |  |
