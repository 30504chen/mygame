/* pwa.js — 註冊 Service Worker、顯示安裝提示 */
(function () {
  'use strict';

  var standalone = window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  /* 頁面上的「安裝 App」只在手機／平板顯示；電腦版改用瀏覽器網址列的安裝圖示。 */
  function isMobileInstallTarget() {
    var ua = navigator.userAgent || '';
    if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
    return !!(window.matchMedia && window.matchMedia('(pointer: coarse) and (hover: none)').matches);
  }

  var canRegister = 'serviceWorker' in navigator &&
    (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');

  /* 第一次載入時，把這局實際用到的模型／貼圖送進 Service Worker 快取，
     讓玩家下一次即使斷網也能直接從桌面開啟。 */
  function warmAssetCache() {
    try {
      var last = Number(localStorage.getItem('island3d.pwa.warmAt') || 0);
      if (last && Date.now() - last < 7 * 24 * 60 * 60 * 1000) return;
      var tries = 0;
      var timer = setInterval(function () {
        tries++;
        if (window.__island && window.__island.ready) {
          clearInterval(timer);
          collectAndSend();
        } else if (tries >= 120) {
          clearInterval(timer);
        }
      }, 1000);
    } catch (e) {}
  }

  function collectAndSend() {
    navigator.serviceWorker.ready.then(function (reg) {
      if (!reg.active) return;
      var scope = new URL(reg.scope);
      var origin = location.origin;
      var seen = {};
      var urls = [];
      performance.getEntriesByType('resource').forEach(function (entry) {
        var url = entry.name.split('#')[0];
        if (url.indexOf(origin + '/') !== 0) return;
        var parsed;
        try { parsed = new URL(url); } catch (e) { return; }
        if (parsed.pathname.indexOf(scope.pathname) !== 0) return;
        if (!/\.(glb|gltf|bin|png|jpe?g|webp|gif|svg|ktx2)(\?|$)/i.test(parsed.pathname)) return;
        if (seen[url]) return;
        seen[url] = 1;
        urls.push(url);
      });
      if (!urls.length) return;
      reg.active.postMessage({ type: 'CACHE_URLS', urls: urls });
      localStorage.setItem('island3d.pwa.warmAt', String(Date.now()));
      console.log('[PWA] 預熱離線快取：' + urls.length + ' 個檔案');
    }).catch(function () {});
  }

  if (canRegister) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).then(function (reg) {
        reg.addEventListener('updatefound', function () {
          var sw = reg.installing;
          if (!sw) return;
          sw.addEventListener('statechange', function () {
            if (sw.state === 'installed' && navigator.serviceWorker.controller) {
              console.log('[PWA] 新版本已下載，重新整理後生效');
            }
          });
        });
        warmAssetCache();
      }).catch(function (err) {
        console.warn('[PWA] Service Worker 註冊失敗', err);
      });
    });
  }

  var installPrompt = null;
  var btn = document.createElement('button');
  btn.id = 'pwaInstall';
  btn.type = 'button';
  btn.textContent = '安裝 App';
  btn.setAttribute('aria-label', '安裝海島 3D App');
  btn.style.cssText = [
    'position:fixed',
    'left:50%',
    'top:16px',
    'transform:translateX(-50%)',
    'z-index:80',
    'display:none',
    'padding:8px 14px',
    'border:0',
    'border-radius:999px',
    'background:#2b5b6d',
    'color:#fff',
    'font:600 13px/1.2 "Microsoft JhengHei","PingFang TC",system-ui,sans-serif',
    'cursor:pointer',
    'box-shadow:0 6px 18px rgba(13,58,74,.28)'
  ].join(';');

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    installPrompt = event;
    if (!standalone && isMobileInstallTarget()) {
      if (!btn.parentNode) document.body.appendChild(btn);
      btn.style.display = 'block';
    }
  });

  btn.addEventListener('click', function () {
    if (!installPrompt) return;
    installPrompt.prompt();
    installPrompt.userChoice.then(function (choice) {
      if (choice && choice.outcome === 'accepted') btn.style.display = 'none';
      installPrompt = null;
    });
  });

  window.addEventListener('appinstalled', function () {
    btn.style.display = 'none';
    installPrompt = null;
  });
})();
