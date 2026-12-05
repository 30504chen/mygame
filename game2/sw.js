/* sw.js — 海島 3D PWA Service Worker
   更新檔案內容後，請把 VERSION 加一，讓舊快取自動淘汰。 */
const VERSION = 'island3d-pwa-v5';
const SHELL_CACHE = VERSION + '-shell';
const RUNTIME_CACHE = VERSION + '-runtime';

const APP_SHELL = [
  './island3d.html',
  './manifest.json',
  './css/style.css',
  './css/touch.css',
  './js/pwa.js',
  './js/touch.js',
  './lib/three.min.js',
  './lib/GLTFLoader.js',
  './js/core/scene.js',
  './js/core/world.js',
  './js/actors/nature.js',
  './js/actors/hero.js',
  './js/sim/fishing.js',
  './js/sim/time.js',
  './js/sim/inventory.js',
  './js/sim/gather.js',
  './js/sim/camp.js',
  './js/sim/quests.js',
  './js/sim/synthesis.js',
  './js/mine/mine-scene.js',
  './js/mine/mining.js',
  './js/core/save.js',
  './js/main.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png'
];

const OFFLINE_HTML = `<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>海島 3D — 離線</title>
<style>
  html,body{height:100%;margin:0;display:flex;align-items:center;justify-content:center;
    background:#0d3a4a;color:#eaf7ff;font-family:"Microsoft JhengHei","PingFang TC",system-ui,sans-serif}
  div{text-align:center;padding:24px}
  h1{font-size:20px;margin:0 0 10px}
  p{font-size:14px;line-height:1.7;margin:0;opacity:.85}
</style></head>
<body><div><h1>目前沒有網路</h1><p>海島 3D 尚未快取完成。<br>請恢復網路後重新整理。</p></div></body></html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((key) => {
        if (key !== SHELL_CACHE && key !== RUNTIME_CACHE && key.indexOf('island3d-pwa-') === 0) {
          return caches.delete(key);
        }
      })))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'CACHE_URLS' || !Array.isArray(data.urls)) return;

  event.waitUntil((async () => {
    const cache = await caches.open(RUNTIME_CACHE);
    await Promise.all(data.urls.slice(0, 200).map(async (url) => {
      try {
        const existing = await cache.match(url, { ignoreSearch: true });
        if (existing) return;
        const response = await fetch(url, { cache: 'reload' });
        if (response && response.ok) await cache.put(url, response.clone());
      } catch (e) {}
    }));
  })());
});

function isAssetRequest(request) {
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  return /\.(png|jpe?g|webp|gif|svg|ico|glb|gltf|bin|ktx2|woff2?|ttf|otf)$/i.test(url.pathname);
}

async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request, { cache: 'no-store' });
    if (response && response.ok) {
      cache.put(request, response.clone());
      return response;
    }
    // 5xx 代表伺服器暫時不可用，改用快取；其他狀態（例如 404）照常回傳。
    if (response && response.status < 500) return response;
    throw new Error('HTTP ' + (response ? response.status : 'unknown'));
  } catch (err) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const fallback = await cache.match('./island3d.html');
      if (fallback) return fallback;
      return new Response(OFFLINE_HTML, {
        headers: { 'Content-Type': 'text/html; charset=utf-8' }
      });
    }
    throw err;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) {
    fetch(request).then((response) => {
      if (response && response.ok) cache.put(request, response.clone());
    }).catch(() => {});
    return cached;
  }
  const response = await fetch(request);
  if (response && response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  if (isAssetRequest(request)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  event.respondWith(networkFirst(request));
});
