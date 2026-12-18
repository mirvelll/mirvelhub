/* MIRVEL HUB — service worker: сайт открывается без интернета.
   Версия берётся из ?v= в адресе регистрации (= BUILD сайта) → при каждом обновлении кэш заменяется.
   • страницы (index.html) — сначала сеть, при её отсутствии — копия из кэша;
   • свои файлы (js/css/картинки, у них ?v=) — сначала кэш, потом сеть;
   • шрифты Google — из кэша, обновляются фоном;
   • API (MusicBrainz, Steam, курсы валют и т. п.) НЕ трогаем — всегда напрямую в сеть.
   Данные коллекции лежат в IndexedDB и от service worker не зависят. */
const VER = new URL(self.location.href).searchParams.get('v') || '0';
const CACHE = 'mirvelhub-' + VER;

self.addEventListener('install', e => {
    // Для ./ и index.html достаточно одной резервной страницы (см. networkFirst).
    e.waitUntil(caches.open(CACHE).then(async cache => {
        await cache.add(new Request('index.html', { cache: 'no-cache' }));
        await Promise.all(['manifest.webmanifest', 'favicon.svg', 'favicon.png'].map(u =>
            cache.add(new Request(u, { cache: 'default' })).catch(() => {})));
        await self.skipWaiting();
    }));
});
self.addEventListener('activate', e => {
    e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mirvelhub-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function networkFirst(req) {
    const c = await caches.open(CACHE);
    // no-cache: обязательно спросить сервер (304 дешёвый) — иначе браузерный HTTP-кэш отдаёт старый index.html с прошлой сборкой
    try { const r = await fetch(req, { cache: 'no-cache' }); if (r && r.ok) c.put(req, r.clone()); return r; }
    catch (_) { return (await c.match(req, { ignoreSearch: true })) || (await c.match('index.html')) || Response.error(); }
}
async function cacheFirst(req) {
    const c = await caches.open(CACHE);
    const hit = await c.match(req);
    if (hit) return hit;
    const r = await fetch(req);
    if (r && r.ok) c.put(req, r.clone());
    return r;
}
async function staleWhileRevalidate(req) {
    const c = await caches.open(CACHE);
    const hit = await c.match(req);
    const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => hit);
    return hit || net;
}

self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin === self.location.origin) {
        if (url.pathname.endsWith('/sw.js')) return;
        if (req.mode === 'navigate' || /\.html?$/.test(url.pathname) || url.pathname.endsWith('/')) e.respondWith(networkFirst(req));
        else e.respondWith(cacheFirst(req).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || Response.error())));
    } else if (/^(fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(url.hostname)) {
        e.respondWith(staleWhileRevalidate(req));
    }
});

/* Первая загрузка идёт до того, как service worker включился, — страница сама присылает список уже загруженных
   файлов (js, css, картинки), и мы докладываем их в кэш. Так офлайн работает уже после первого визита. */
self.addEventListener('message', e => {
    const d = e.data;
    if (!d || d.type !== 'precache' || !Array.isArray(d.urls)) return;
    e.waitUntil(caches.open(CACHE).then(cache => Promise.all(d.urls.map(async u => {
        try {
            const url = new URL(u, self.location.href);
            if (url.origin !== self.location.origin || await cache.match(url.href)) return;
            // Уже загруженные файлы с версией можно взять из HTTP-кэша, без принудительной повторной загрузки.
            const mode = url.searchParams.has('v') ? 'force-cache' : 'default';
            await cache.add(new Request(url.href, { cache: mode }));
        } catch (_) { /* Отсутствие одного ресурса не мешает сохранить остальные. */ }
    }))));
});
