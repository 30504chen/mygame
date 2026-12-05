/* touch.js — 手機虛擬搖桿與按鈕
   移動：寫入 window.__touchInput，由 main.js 的移動邏輯讀取。
   動作：送出和鍵盤相同的 keydown/keyup，沿用原本的遊戲行為。
   桌機鍵盤操作不受影響；可用 ?touch=1 強制顯示、?touch=0 隱藏。 */
(function () {
  'use strict';

  var params = new URLSearchParams(location.search);
  var force = params.get('touch');
  var touchCapable = ('ontouchstart' in window) ||
    (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var enabled = force === '1' || (force !== '0' && touchCapable);
  if (!enabled) return;

  document.body.classList.add('touch-ui');

  var input = { x: 0, y: 0, run: false };
  window.__touchInput = input;

  function hapticTap() {
    try { if (typeof haptic === 'function') haptic(8); } catch (e) {}
  }

  function makeKeyEvent(type, code) {
    var key = code === 'Space' ? ' ' : (code === 'Escape' ? 'Escape' : code.replace(/^Key/, '').toLowerCase());
    try {
      return new KeyboardEvent(type, {
        code: code,
        key: key,
        bubbles: true,
        cancelable: true,
        repeat: false
      });
    } catch (e) {
      var ev = document.createEvent('Event');
      ev.initEvent(type, true, true);
      ev.code = code;
      ev.key = key;
      ev.repeat = false;
      return ev;
    }
  }

  function dispatchKey(type, code) {
    window.dispatchEvent(makeKeyEvent(type, code));
  }

  /* ---------- 建立 UI ---------- */
  var root = document.createElement('div');
  root.id = 'touchControls';
  root.innerHTML = [
    '<div id="touchStick" class="touch-stick" role="group" aria-label="移動搖桿">',
    '  <div class="touch-stick-ring"></div>',
    '  <div class="touch-stick-knob"></div>',
    '</div>',
    '<div id="touchButtons" class="touch-buttons">',
    '  <div id="touchQuickMenu" class="touch-quick-menu">',
    '    <button type="button" class="touch-btn touch-btn-esc" data-code="Escape" aria-label="關閉面板">✕</button>',
    '    <button type="button" class="touch-btn touch-btn-mute" data-code="KeyM" aria-label="音效開關">音效</button>',
    '    <button type="button" class="touch-btn touch-btn-inv" data-code="KeyI" aria-label="背包">背包</button>',
    '    <button type="button" class="touch-btn touch-btn-dex" data-code="KeyB" aria-label="圖鑑">圖鑑</button>',
    '  </div>',
    '  <button type="button" id="touchQuickToggle" class="touch-btn touch-btn-menu" aria-label="收納音效背包圖鑑選單" aria-expanded="true">▾</button>',
    '  <button type="button" class="touch-btn touch-btn-interact" data-code="KeyE" aria-label="互動">E</button>',
    '  <button type="button" class="touch-btn touch-btn-action" data-code="Space" aria-label="動作／拋竿／收線">動作</button>',
    '</div>'
  ].join('');
  document.body.appendChild(root);

  var stick = document.getElementById('touchStick');
  var knob = stick.querySelector('.touch-stick-knob');

  var stickPointer = null;
  var STICK_DEAD = 0.22;
  var STICK_RUN = 0.82;

  function setStickFromPoint(clientX, clientY) {
    var rect = stick.getBoundingClientRect();
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    var dx = clientX - cx;
    var dy = clientY - cy;
    var travel = rect.width * 0.30;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > travel && dist > 0) {
      dx = dx / dist * travel;
      dy = dy / dist * travel;
      dist = travel;
    }
    knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';

    var nx = travel ? dx / travel : 0;
    var ny = travel ? dy / travel : 0;
    var mag = Math.sqrt(nx * nx + ny * ny);
    if (mag < STICK_DEAD) {
      input.x = 0;
      input.y = 0;
      input.run = false;
      return;
    }

    var ax = Math.abs(nx);
    var ay = Math.abs(ny);
    input.x = ax > 0.32 ? (nx > 0 ? 1 : -1) : 0;
    /* 螢幕往上 = 前進（iz 正方向） */
    input.y = ay > 0.32 ? (ny < 0 ? 1 : -1) : 0;
    input.run = mag > STICK_RUN;
  }

  function resetStick() {
    stickPointer = null;
    input.x = 0;
    input.y = 0;
    input.run = false;
    knob.style.transform = 'translate(0,0)';
    stick.classList.remove('active');
  }

  stick.addEventListener('pointerdown', function (e) {
    if (stickPointer !== null) return;
    e.preventDefault();
    e.stopPropagation();
    stickPointer = e.pointerId;
    try { stick.setPointerCapture(e.pointerId); } catch (err) {}
    stick.classList.add('active');
    hapticTap();
    setStickFromPoint(e.clientX, e.clientY);
  });

  stick.addEventListener('pointermove', function (e) {
    if (e.pointerId !== stickPointer) return;
    e.preventDefault();
    e.stopPropagation();
    setStickFromPoint(e.clientX, e.clientY);
  });

  function onStickEnd(e) {
    if (e.pointerId !== stickPointer) return;
    e.preventDefault();
    e.stopPropagation();
    resetStick();
  }
  stick.addEventListener('pointerup', onStickEnd);
  stick.addEventListener('pointercancel', onStickEnd);
  stick.addEventListener('lostpointercapture', onStickEnd);

  /* ---------- 動作按鈕：走原本的鍵盤事件 ---------- */
  var buttons = root.querySelectorAll('.touch-btn');
  for (var i = 0; i < buttons.length; i++) {
    (function (btn) {
      var pointerId = null;
      var code = btn.getAttribute('data-code');
      if (!code) return;

      function down(e) {
        if (pointerId !== null) return;
        e.preventDefault();
        e.stopPropagation();
        pointerId = e.pointerId;
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        btn.classList.add('pressed');
        hapticTap();
        dispatchKey('keydown', code);
      }

      function up(e) {
        if (pointerId === null || e.pointerId !== pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        pointerId = null;
        btn.classList.remove('pressed');
        dispatchKey('keyup', code);
      }

      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    })(buttons[i]);
  }

  /* 控制區的事件不要傳到 window 的 pointerdown（那裡會觸發釣魚動作）。 */
  ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].forEach(function (type) {
    root.addEventListener(type, function (e) {
      if (e.target === root) return;
      e.stopPropagation();
    }, false);
  });

  window.addEventListener('blur', resetStick);

  /* ---------- 右下四個鈕：可收納 ---------- */
  var touchButtons = document.getElementById('touchButtons');
  var quickToggle = document.getElementById('touchQuickToggle');
  var QUICK_COLLAPSED_KEY = 'island3d.touch.quickCollapsed';
  var shortQuery = window.matchMedia ? window.matchMedia('(max-height: 520px)') : null;
  var quickCollapsed = false;
  try {
    var storedQuick = localStorage.getItem(QUICK_COLLAPSED_KEY);
    /* 橫向／矮螢幕預設收納，讓提示與收穫卡有足夠垂直空間；玩家手動選過就尊重存檔。 */
    quickCollapsed = storedQuick === null ? !!(shortQuery && shortQuery.matches) : storedQuick === '1';
  } catch (e) {
    quickCollapsed = !!(shortQuery && shortQuery.matches);
  }

  function syncQuickState() {
    touchButtons.classList.toggle('quick-collapsed', quickCollapsed);
    document.body.classList.toggle('touch-quick-collapsed', quickCollapsed);
    quickToggle.textContent = quickCollapsed ? '☰' : '▾';
    quickToggle.setAttribute('aria-expanded', quickCollapsed ? 'false' : 'true');
    quickToggle.setAttribute('aria-label', quickCollapsed ? '展開音效、背包、圖鑑、關閉面板' : '收納音效、背包、圖鑑、關閉面板');
    syncPromptHeight();
  }

  function toggleQuick(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    quickCollapsed = !quickCollapsed;
    try { localStorage.setItem(QUICK_COLLAPSED_KEY, quickCollapsed ? '1' : '0'); } catch (e) {}
    hapticTap();
    syncQuickState();
  }
  quickToggle.addEventListener('pointerdown', toggleQuick);
  quickToggle.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  function applyShortScreenDefault() {
    var stored = null;
    try { stored = localStorage.getItem(QUICK_COLLAPSED_KEY); } catch (e) {}
    if (stored !== null) return;
    quickCollapsed = !!(shortQuery && shortQuery.matches);
    syncQuickState();
  }
  if (shortQuery) {
    if (shortQuery.addEventListener) shortQuery.addEventListener('change', applyShortScreenDefault);
    else if (shortQuery.addListener) shortQuery.addListener(applyShortScreenDefault);
  }
  window.addEventListener('resize', applyShortScreenDefault);

  /* ---------- 面板開啟時：遮罩 + 關閉鈕 ---------- */
  var panelBackdrop = document.createElement('div');
  panelBackdrop.id = 'touchPanelBackdrop';
  document.body.appendChild(panelBackdrop);

  var panelClose = document.createElement('button');
  panelClose.id = 'touchPanelClose';
  panelClose.type = 'button';
  panelClose.textContent = '✕';
  panelClose.setAttribute('aria-label', '關閉面板');
  document.body.appendChild(panelClose);

  function isPanelOpen() {
    if (typeof anyPanel === 'function') {
      try { return anyPanel(); } catch (e) {}
    }
    return !!document.querySelector('.panel.on, .mysterybook-modal.on');
  }

  function syncPanelState() {
    var open = isPanelOpen();
    panelBackdrop.classList.toggle('on', open);
    panelClose.classList.toggle('on', open);
    if (open && stickPointer !== null) resetStick();
  }

  function closeTouchPanel(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    if (typeof closePanels === 'function') closePanels();
    syncPanelState();
  }
  panelBackdrop.addEventListener('pointerdown', closeTouchPanel);
  panelClose.addEventListener('pointerdown', closeTouchPanel);

  var panelEls = document.querySelectorAll('.panel, .mysterybook-modal');
  if (window.MutationObserver) {
    var observer = new MutationObserver(syncPanelState);
    for (var j = 0; j < panelEls.length; j++) {
      observer.observe(panelEls[j], { attributes: true, attributeFilter: ['class'] });
    }
  }
  syncPanelState();

  /* ---------- 背包／倉庫物品長按顯示名稱 ---------- */
  var itemTip = document.createElement('div');
  itemTip.id = 'touchItemTip';
  document.body.appendChild(itemTip);
  var pressTimer = null, tipTimer = null, pressSlot = null;
  var pressX = 0, pressY = 0, pressMoved = false, suppressSlotClick = false;

  function itemSlotFrom(target) {
    var el = target;
    while (el && el !== document.body) {
      if (el.classList && el.classList.contains('slot') && el.getAttribute('data-name') &&
          el.closest && el.closest('.panel')) return el;
      el = el.parentNode;
    }
    return null;
  }

  function hideItemTip() {
    itemTip.classList.remove('on');
  }

  function showItemTip(name, x, y) {
    if (!name) return;
    itemTip.textContent = name;
    itemTip.classList.add('on');
    var pad = 8;
    var w = itemTip.offsetWidth, h = itemTip.offsetHeight;
    var left = Math.min(Math.max(x, w / 2 + pad), window.innerWidth - w / 2 - pad);
    var top = Math.max(y - 14, h + pad);
    itemTip.style.left = Math.round(left) + 'px';
    itemTip.style.top = Math.round(top) + 'px';
    clearTimeout(tipTimer);
    tipTimer = setTimeout(hideItemTip, 1600);
  }

  function clearPressTimer() {
    if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
  }

  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse') return;
    suppressSlotClick = false;
    hideItemTip();
    var slot = itemSlotFrom(e.target);
    if (!slot) return;
    pressSlot = slot;
    pressX = e.clientX;
    pressY = e.clientY;
    pressMoved = false;
    clearPressTimer();
    pressTimer = setTimeout(function () {
      pressTimer = null;
      if (!pressSlot || pressMoved) return;
      suppressSlotClick = true;
      showItemTip(pressSlot.getAttribute('data-name') || '', pressX, pressY);
      hapticTap();
    }, 480);
  }, true);

  document.addEventListener('pointermove', function (e) {
    if (!pressSlot) return;
    if (Math.abs(e.clientX - pressX) > 10 || Math.abs(e.clientY - pressY) > 10) {
      pressMoved = true;
      clearPressTimer();
      pressSlot = null;
      hideItemTip();
    }
  }, true);

  document.addEventListener('pointerup', function () {
    clearPressTimer();
    pressSlot = null;
    if (itemTip.classList.contains('on')) {
      clearTimeout(tipTimer);
      tipTimer = setTimeout(hideItemTip, 1400);
    }
  }, true);

  document.addEventListener('pointercancel', function () {
    clearPressTimer();
    pressSlot = null;
    hideItemTip();
  }, true);

  /* 長按後不要讓同一次手勢觸發格子的食用／使用／移動。 */
  document.addEventListener('click', function (e) {
    if (!suppressSlotClick) return;
    suppressSlotClick = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  document.addEventListener('scroll', hideItemTip, true);
  document.addEventListener('contextmenu', function (e) {
    if (itemSlotFrom(e.target)) e.preventDefault();
  }, true);

  /* 提示高度會隨文字換行改變；收穫卡貼齊提示右上方，並依抽屜開合調整可用高度。 */
  var promptEl = document.getElementById('prompt');
  var cardEl = document.getElementById('card');
  function syncPromptHeight() {
    if (!promptEl) return;
    var promptRect = promptEl.getBoundingClientRect();
    var h = Math.round(promptRect.height);
    if (h >= 0) document.body.style.setProperty('--touch-prompt-h', h + 'px');
    if (!cardEl) return;
    var margin = 12;
    var cardW = Math.round(cardEl.getBoundingClientRect().width) || Math.min(window.innerWidth * 0.78, 300);
    var right = Math.round(window.innerWidth - promptRect.right);
    var maxRight = Math.max(margin, Math.round(window.innerWidth - cardW - margin));
    right = Math.min(Math.max(margin, right), maxRight);
    document.body.style.setProperty('--touch-card-right', right + 'px');
    document.body.style.setProperty('--touch-card-max-h', Math.max(58, Math.round(promptRect.top - 22)) + 'px');
  }
  window.addEventListener('resize', syncPromptHeight);
  window.addEventListener('orientationchange', syncPromptHeight);
  if (window.ResizeObserver) {
    try {
      new ResizeObserver(syncPromptHeight).observe(promptEl);
    } catch (e) {}
  }
  syncPromptHeight();
  syncQuickState();

  /* 任務面板自動排在 HUD 下方，避免不同螢幕高度或 buff 列出現時重疊。 */
  function syncQuestPosition() {
    var hud = document.getElementById('hud');
    var quests = document.getElementById('quests');
    if (!hud || !quests) return;
    var top = Math.round(hud.getBoundingClientRect().bottom + 8);
    quests.style.top = top + 'px';
  }
  window.addEventListener('resize', syncQuestPosition);
  window.addEventListener('orientationchange', syncQuestPosition);
  if (window.ResizeObserver) {
    try {
      new ResizeObserver(syncQuestPosition).observe(document.getElementById('hud'));
    } catch (e) {}
  }
  syncQuestPosition();

  /* 除錯用：Console 可看目前輸入，或強制開關觸控層。 */
  window.__islandTouch = {
    input: input,
    reset: resetStick,
    syncPromptHeight: syncPromptHeight,
    show: function () {
      document.body.classList.add('touch-ui');
      syncQuickState();
      syncQuestPosition();
    },
    hide: function () {
      document.body.classList.remove('touch-ui');
      document.body.classList.remove('touch-quick-collapsed');
      resetStick();
      var quests = document.getElementById('quests');
      if (quests) quests.style.top = '';
    },
    setQuick: function (collapsed) {
      quickCollapsed = !!collapsed;
      syncQuickState();
    }
  };
})();
