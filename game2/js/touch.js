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
    '  <span class="touch-stick-label">移動 · 推到底跑</span>',
    '</div>',
    '<div id="touchButtons" class="touch-buttons">',
    '  <button type="button" class="touch-btn touch-btn-esc" data-code="Escape" aria-label="關閉面板">✕</button>',
    '  <button type="button" class="touch-btn touch-btn-mute" data-code="KeyM" aria-label="音效開關">音效</button>',
    '  <button type="button" class="touch-btn touch-btn-inv" data-code="KeyI" aria-label="背包">背包</button>',
    '  <button type="button" class="touch-btn touch-btn-dex" data-code="KeyB" aria-label="圖鑑">圖鑑</button>',
    '  <button type="button" class="touch-btn touch-btn-interact" data-code="KeyE" aria-label="互動">互動</button>',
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
    show: function () {
      document.body.classList.add('touch-ui');
      syncQuestPosition();
    },
    hide: function () {
      document.body.classList.remove('touch-ui');
      resetStick();
      var quests = document.getElementById('quests');
      if (quests) quests.style.top = '';
    }
  };
})();
