/* =========================================================
   背景音樂管理（DCAudio）
   - 四個段落各有一首曲子：main（首頁與其他頁）、inferno、purgatorio、paradiso。
   - 同一段落內換頁不重播；換段落時，舊曲淡出、新曲以 10 秒淡入。
   - 每首曲子一台播放器，第一次進入該段落時才下載；之後保留，回來時從原處接著播，不重新下載。
   - 偏好（開／關、音量）存在 localStorage：dc-audio-v1。
   - 瀏覽器擋自動播放時，按鈕會輕輕提示；讀者第一次點擊或按鍵時才開始播放。
   ========================================================= */
(function () {
  const TRACKS = {
    main: { src: 'audio/main-menu.mp3', name: '序曲' },
    inferno: { src: 'audio/inferno.mp3', name: '地獄篇' },
    purgatorio: { src: 'audio/purgatory.mp3', name: '煉獄篇' },
    paradiso: { src: 'audio/paradise.mp3', name: '天堂篇' }
  };
  const FADE_IN = 10000;   // 新曲淡入
  const FADE_OUT = 5000;   // 換曲時舊曲淡出（與新曲淡入重疊）
  const FADE_OFF = 1500;   // 讀者關掉音樂時
  const KEY = 'dc-audio-v1';

  /* ---------- 偏好 ---------- */
  const prefs = (() => {
    try { return Object.assign({ on: true, vol: 0.35 }, JSON.parse(localStorage.getItem(KEY)) || {}); }
    catch (e) { return { on: true, vol: 0.35 }; }
  })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ on: prefs.on, vol: prefs.vol })); } catch (e) {} };

  /* ---------- 音訊輸出：可用 Web Audio 就用 GainNode（iPhone 也能調音量），否則直接調 el.volume ---------- */
  const AC = window.AudioContext || window.webkitAudioContext;
  const useGraph = !!AC && /^https?:$/.test(location.protocol); // file:// 下 Web Audio 會被視為跨來源而變成靜音
  let ctx = null;
  function ensureCtx() {
    if (!useGraph || ctx) return ctx;
    try { ctx = new AC(); } catch (e) { ctx = null; }
    return ctx;
  }

  /* ---------- 每首曲子一台播放器：第一次需要時才建立，之後留著，回來時從原處接著播 ---------- */
  const decks = {};
  function getDeck(name) {
    if (decks[name]) return decks[name];
    const el = new Audio();
    el.loop = true;
    el.preload = 'auto';
    el.src = TRACKS[name].src;
    return (decks[name] = { name, el, gain: null, level: 0, from: 0, to: 0, t0: 0, dur: 0, after: null });
  }
  const all = () => Object.values(decks);
  let active = null;
  let section = 'main';
  let state = 'idle';        // idle | playing | blocked | off
  let unlocked = false;

  function wire(deck) {
    if (deck.gain || !ensureCtx()) return;
    try {
      const srcNode = ctx.createMediaElementSource(deck.el);
      deck.gain = ctx.createGain();
      deck.gain.gain.value = 0;
      srcNode.connect(deck.gain).connect(ctx.destination);
    } catch (e) { deck.gain = null; }
  }
  // 音量滑桿是線性的，耳朵聽起來不是：用平方讓小音量也好調
  const curve = v => v * v;
  function apply(deck) {
    const g = curve(prefs.vol) * deck.level;
    if (deck.gain) { deck.gain.gain.value = g; deck.el.volume = 1; }
    else deck.el.volume = Math.min(1, Math.max(0, g));
  }
  function fade(deck, to, dur, after) {
    deck.from = deck.level; deck.to = to; deck.t0 = performance.now(); deck.dur = dur; deck.after = after || null;
    tick();
  }
  function stopDeck(deck) {
    deck.el.pause();
    deck.level = 0; apply(deck);
  }
  // 其他正在響的曲子：淡出後暫停
  function fadeOthers(keep, dur) {
    all().forEach(d => {
      if (d === keep || d.el.paused) return;
      fade(d, 0, dur * Math.max(d.level, .2), () => { if (d !== active || !prefs.on) stopDeck(d); });
    });
  }

  /* ---------- 淡入淡出的計時器（用時間戳計算，背景分頁變慢也不會亂） ---------- */
  let timer = null;
  function tick() {
    if (timer) return;
    timer = setInterval(() => {
      const now = performance.now();
      let busy = false;
      all().forEach(d => {
        if (!d.dur) return;
        const k = Math.min(1, (now - d.t0) / d.dur);
        d.level = d.from + (d.to - d.from) * k;
        apply(d);
        if (k >= 1) { d.dur = 0; const f = d.after; d.after = null; if (f) f(); }
        else busy = true;
      });
      if (!busy) { clearInterval(timer); timer = null; }
    }, 50);
  }

  /* ---------- 播放 ---------- */
  function resumeCtx() {
    if (!ctx) return Promise.resolve(true);
    if (ctx.state === 'running') return Promise.resolve(true);
    // 沒有使用者手勢時，resume() 可能一直不回應；等一下就當作被擋
    return Promise.race([
      ctx.resume().then(() => ctx.state === 'running', () => false),
      new Promise(r => setTimeout(() => r(ctx.state === 'running'), 400))
    ]);
  }
  function play(deck) {
    wire(deck);
    return resumeCtx().then(ok => {
      if (!ok) throw new Error('blocked');
      return deck.el.play();
    });
  }

  // 讓目前段落的曲子響起（以 10 秒淡入）；其他曲子同時淡出
  function start() {
    if (!prefs.on) { setState('off'); return; }
    const deck = active = getDeck(section);
    play(deck).then(() => {
      if (active !== deck || !prefs.on) return;
      setState('playing');
      fade(deck, 1, FADE_IN * (1 - deck.level)); // 從目前音量（通常是 0）淡入
      fadeOthers(deck, FADE_OUT);
    }).catch(() => {
      if (active !== deck) return;
      all().forEach(d => { if (d !== deck) stopDeck(d); });
      setState('blocked');
      armGesture();
    });
  }

  function setSection(name) {
    name = TRACKS[name] ? name : 'main';
    if (name === section && (state === 'playing' || state === 'blocked' || state === 'off')) { render(); return; }
    section = name;
    if (state === 'blocked' && !unlocked) { render(); return; } // 等讀者的第一次互動
    start();
  }

  function turnOn() {
    prefs.on = true; save();
    start();
  }
  function turnOff() {
    prefs.on = false; save();
    setState('off');
    fadeOthers(null, FADE_OFF);
  }
  function setVolume(v) {
    prefs.vol = Math.min(1, Math.max(0, v)); save();
    all().forEach(apply);
    render();
  }

  /* ---------- 自動播放被擋：等第一次點擊或按鍵 ---------- */
  let armed = false;
  function armGesture() {
    if (armed) return; armed = true;
    const evs = ['pointerdown', 'keydown', 'touchend'];
    const go = e => {
      if (e.target && e.target.closest && e.target.closest('.music')) return; // 點音樂按鈕本身，交給按鈕處理
      evs.forEach(t => document.removeEventListener(t, go, true));
      armed = false;
      unlock();
      if (prefs.on) start();
    };
    evs.forEach(t => document.addEventListener(t, go, { capture: true, passive: true }));
  }
  // 在使用者手勢裡啟動 AudioContext
  function unlock() {
    if (unlocked) return; unlocked = true;
    ensureCtx();
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  /* ---------- 介面：右下角的浮動按鈕 ---------- */
  const ICON_ON = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const ICON_OFF = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  let ui = null;
  function build() {
    const wrap = document.createElement('div');
    wrap.className = 'music';
    wrap.innerHTML = `
      <div class="music-pop" id="musicPop" role="dialog" aria-label="背景音樂" hidden>
        <div class="music-head"><span class="music-title">背景音樂</span><span class="music-now"></span></div>
        <button type="button" class="music-switch" role="switch" aria-checked="false"><span class="knob" aria-hidden="true"></span><span class="lbl"></span></button>
        <label class="music-vol"><span>音量</span><input type="range" min="0" max="100" step="1" aria-label="音樂音量"><output></output></label>
      </div>
      <p class="music-hint" hidden>點一下這裡，或頁面上任何地方，開啟背景音樂</p>
      <button type="button" class="music-fab" aria-haspopup="dialog" aria-controls="musicPop" aria-expanded="false"></button>`;
    document.body.appendChild(wrap);
    ui = {
      wrap, pop: wrap.querySelector('.music-pop'), fab: wrap.querySelector('.music-fab'),
      sw: wrap.querySelector('.music-switch'), now: wrap.querySelector('.music-now'),
      range: wrap.querySelector('input'), out: wrap.querySelector('output'), hint: wrap.querySelector('.music-hint')
    };
    ui.fab.addEventListener('click', () => {
      // 被擋的時候，點按鈕就是「我要聽」
      if (state === 'blocked' && prefs.on) { unlock(); start(); }
      toggle(ui.pop.hidden);
    });
    ui.sw.addEventListener('click', () => { unlock(); prefs.on ? turnOff() : turnOn(); });
    ui.range.addEventListener('input', () => setVolume(ui.range.value / 100));
    document.addEventListener('pointerdown', e => { if (!ui.pop.hidden && !wrap.contains(e.target)) toggle(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ui.pop.hidden) { toggle(false); ui.fab.focus(); } });
    render();
  }
  function toggle(open) {
    ui.pop.hidden = !open;
    ui.fab.setAttribute('aria-expanded', String(open));
    if (open) ui.hint.hidden = true;
  }
  function setState(s) { state = s; render(); }
  function render() {
    if (!ui) return;
    const on = prefs.on;
    const blocked = state === 'blocked' && on;
    ui.wrap.dataset.state = on ? (blocked ? 'blocked' : 'on') : 'off';
    ui.fab.innerHTML = on ? ICON_ON : ICON_OFF;
    ui.fab.setAttribute('aria-label', !on ? '背景音樂已關閉，開啟控制面板' : blocked ? '背景音樂尚未開始，點一下開啟' : '背景音樂播放中，開啟控制面板');
    ui.sw.setAttribute('aria-checked', String(on));
    ui.sw.querySelector('.lbl').textContent = on ? (blocked ? '等待開始' : '音樂開啟') : '音樂關閉';
    ui.now.textContent = on ? '♪ ' + TRACKS[section].name : '';
    const pct = Math.round(prefs.vol * 100);
    if (document.activeElement !== ui.range) ui.range.value = pct;
    ui.range.style.setProperty('--p', pct + '%');
    ui.out.textContent = pct + '%';
    if (blocked && ui.pop.hidden && !ui.hintShown) {
      ui.hintShown = true;
      ui.hint.hidden = false;
      setTimeout(() => { ui.hint.hidden = true; }, 7000);
    }
    if (!blocked) ui.hint.hidden = true;
  }

  // 分頁回到前景時，若 AudioContext 被系統暫停（手機常見），試著恢復
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && ctx && ctx.state !== 'running' && state === 'playing') ctx.resume().catch(() => {});
  });

  window.DCAudio = {
    setSection,
    get state() { return state; },
    get section() { return section; },
    _decks: decks
  };
  build();
})();
