/* Service worker: يخلي التطبيقات تفتح بدون إنترنت بعد أول زيارة.
   الملفات الصوتية للقرآن تتخزن من داخل تطبيق القرآن نفسه (cache منفصل). */
var VERSION = 'karim-apps-v39';
var PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './assets/css/shell.css',
  './assets/js/shell.js',
  './assets/js/icons.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './apps/study/index.html',
  './apps/study/app.js',
  './apps/business/index.html',
  './apps/business/app.js',
  './apps/quran/index.html',
  './apps/quran/app.js',
  './apps/quran/data.js',
  './apps/quran/quran-data.js',
  './apps/quran/mushaf.css',
  './apps/quran/mushaf-lines.js',
  './apps/quran/mushaf-page.js',
  './apps/quran/mushaf-ui.js',
  './apps/quran/listen-follow.js',
  './apps/quran/extras.js',
  './apps/quran/adhkar.js',
  './apps/quran/duas.js',
  './apps/quran/fonts/UthmanicHafs.woff2',
  './apps/quran/reciters.js',
  './apps/quran/prayer.js',
  './apps/quran/tafsir.js',
  './apps/ai/index.html',
  './apps/ai/app.js',
  './apps/shop/index.html',
  './apps/shop/app.js',
  './apps/platform/index.html',
  './apps/platform/app.js',
  './apps/market/index.html',
  './apps/market/app.js',
  './apps/market/engine.js',
  './apps/market/confluence.js',
  './apps/market/sources.js',
  './apps/market/data.js',
  './apps/market/universe.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) {
      return c.addAll(PRECACHE);
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION && k.indexOf('quran-audio') !== 0; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (err) { return; }

  // أي حاجة من موقع تاني (الصوت، خدمات الذكاء الاصطناعي) تسيب الشبكة تتعامل معاها
  if (url.origin !== self.location.origin) return;

  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response('', { status: 504 });
      });
    })
  );
});
