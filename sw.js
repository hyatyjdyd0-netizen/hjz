/* احجز — عمل أساسي دون اتصال + كاش سريع للأصول الثابتة */
const CACHE = 'hjz-v69';
const STATIC = ['./supabase.js', './manifest.webmanifest', './icon.svg', './og-image.svg'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './owner-join.html'].concat(STATIC))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  const isThumbs = url.pathname.endsWith('/media-data/thumbs.js');
  const isAdmin = url.pathname.endsWith('/admin.js');
  if (!isThumbs && (url.pathname.includes('.mp4') || url.pathname.includes('media-data/') || e.request.headers.has('range'))) return;
  const isStatic = isThumbs || isAdmin || STATIC.some((p) => url.pathname.endsWith(p.replace('./', '/')));
  if (isStatic) {
    /* أصول ثابتة/كسولة: من الكاش فوراً بعد أول طلب، وتحديث في الخلفية.
       admin.js والصور المصغرة لا تُسبق إلى كاش كل زائر؛ تُحفظ فقط إن طُلبت فعلاً. */
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      const net = fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  /* الصفحة: الشبكة أولاً حتى تصل التحديثات، والكاش عند انقطاع الاتصال */
  e.respondWith(
    fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
  );
});
