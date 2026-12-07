// ToolKaro service worker — cache-first for offline use.
// Bump CACHE_VERSION whenever the catalogue or assets change materially.
const CACHE_VERSION = "toolkaro-v1";
const PRECACHE = [
  "",
  "styles.css",
  "manifest.webmanifest",
  "icon.svg",
  "directory/",
  "about/",
  "category/pdf/",
  "category/image/",
  "category/data/",
  "category/developer/",
  "category/text/",
  "category/design/",
  "category/business/",
  "category/utilities/",
  "category/security/",
  "category/file/",
  "category/media/",
  "category/social/",
  "category/career/",
  "tools/merge-pdf/",
  "tools/split-pdf/",
  "tools/rotate-pdf/",
  "tools/images-to-pdf/",
  "tools/pdf-to-images/",
  "tools/pdf-page-numbers/",
  "tools/extract-pdf-pages/",
  "tools/pdf-info/",
  "tools/compress-image/",
  "tools/resize-image/",
  "tools/convert-image/",
  "tools/crop-image/",
  "tools/rotate-image/",
  "tools/watermark-image/",
  "tools/favicon-generator/",
  "tools/image-to-base64/",
  "tools/json-to-csv/",
  "tools/csv-to-json/",
  "tools/csv-to-html/",
  "tools/json-formatter/",
  "tools/base64-tool/",
  "tools/url-encoder/",
  "tools/uuid-generator/",
  "tools/hash-generator/",
  "tools/jwt-decoder/",
  "tools/regex-tester/",
  "tools/timestamp-converter/",
  "tools/base-converter/",
  "tools/html-entities/",
  "tools/word-counter/",
  "tools/case-converter/",
  "tools/remove-duplicate-lines/",
  "tools/sort-lines/",
  "tools/slug-generator/",
  "tools/lorem-ipsum/",
  "tools/binary-converter/",
  "tools/reverse-text/",
  "tools/color-converter/",
  "tools/gradient-generator/",
  "tools/box-shadow-generator/",
  "tools/palette-generator/",
  "tools/invoice-generator/",
  "tools/qr-generator/",
  "tools/barcode-generator/",
  "tools/age-calculator/",
  "tools/emi-calculator/",
  "tools/gst-calculator/",
  "tools/percentage-calculator/",
  "tools/bmi-calculator/",
  "tools/unit-converter/",
  "tools/sip-calculator/",
  "tools/date-difference/",
  "tools/password-generator/",
  "tools/password-strength/",
  "tools/file-encryption/",
  "tools/zip-creator/",
  "tools/zip-extractor/",
  "tools/file-inspector/",
  "tools/audio-trimmer/",
  "tools/video-frame/",
  "tools/social-characters/",
  "tools/caption-formatter/",
  "tools/ats-checker/",
  "vendor/pdf-lib.min.js",
  "vendor/pdf.min.js",
  "vendor/jszip.min.js",
  "vendor/qrcode.min.js",
  "js/config.js",
  "js/core.js",
  "js/catalog.js",
  "js/tools-text.js",
  "js/tools-dev.js",
  "js/tools-pdf.js",
  "js/tools-image.js",
  "js/tools-design.js",
  "js/tools-calc.js",
  "js/tools-business.js",
  "js/tools-misc.js",
  "js/app.js"
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE_VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      const network = fetch(e.request).then((res) => {
        if (res && res.ok && new URL(e.request.url).origin === location.origin) {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || network;
    })
  );
});
