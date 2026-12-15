/* =========================================================
   神曲之旅 — 主程式
   以網址 # 後的路徑切換頁面（可直接用 file:// 開啟，也能放到任何靜態主機）。
     #/                 首頁
     #/inferno          地獄篇介紹（purgatorio、paradiso 同理）
     #/inferno/5        地獄篇第 5 曲
     #/map              旅程地圖      #/cantos  全部百曲
     #/topics[/id]      認識但丁的世界  #/credits 圖片與資料來源
   ========================================================= */
(function () {
  const P = window.DCProgress, M = window.DCMap;
  const ORDER = P.ORDER;
  const main = document.getElementById('main');
  const body = document.body;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* 內文格式：**粗體**；以「開頭的整段視為對白 */
  const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  const NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const zhNum = n => n <= 10 ? NUM[n] : n < 20 ? '十' + NUM[n - 10] : NUM[Math.floor(n / 10)] + '十' + (n % 10 ? NUM[n % 10] : '');
  const PIN = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"/></svg>';

  /* ---------- 圖片 ---------- */
  const IMG = DC.images || {};
    const BUCKETS = [120, 250, 330, 500, 960, 1280, 1920];
  function imgUrl(id, w) {
    const im = IMG[id];
    if (!im) return '';
    if (!im.src.includes('{w}')) return im.src;
    const b = BUCKETS.find(x => x >= (w || 1280)) || 1920;
    return b >= im.w ? im.orig : im.src.replace('{w}', b);
  }
  function srcset(id) {
    const im = IMG[id];
    if (!im || !im.src.includes('{w}')) return '';
    return [500, 960, 1280, 1920].filter(w => w < im.w).map(w => imgUrl(id, w) + ' ' + w + 'w').concat(im.w <= 1920 ? [im.orig + ' ' + im.w + 'w'] : []).join(', ');
  }
  function heroImgId(realm, n) {
    const c = (DC.cantos[realm] || {})[n];
    if (c && c.img && IMG[c.img]) return c.img;
    const set = (DC.imageSets || {})[realm + '-' + n] || [];
    return set[0] || DC.realms[realm].heroImg;
  }
  function extraImgs(realm, n, heroId) {
    const c = (DC.cantos[realm] || {})[n] || {};
    const set = c.plates || (DC.imageSets || {})[realm + '-' + n] || [];
    return set.filter(id => IMG[id] && id !== heroId);
  }
  function credit(id, long) {
    const im = IMG[id]; if (!im) return '';
    const t = `${esc(im.artistZh || im.artist)}〈${esc(im.titleZh || im.title)}〉${im.date ? '，' + esc(im.date) : ''}`;
    return long ? `${t}。${esc(im.collection || '')}${im.collection ? '。' : ''}${esc(im.license)}。<a href="${esc(im.page)}" target="_blank" rel="noopener">查看來源</a>` : t;
  }
  function imgTag(id, w, cls, alt, eager, sizes) {
    if (!IMG[id]) return '';
    return `<img ${cls ? `class="${cls}"` : ''} src="${imgUrl(id, w)}" ${srcset(id) ? `srcset="${srcset(id)}" sizes="${sizes || '100vw'}"` : ''} alt="${esc(alt || IMG[id].titleZh || '')}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
  }

  /* ---------- 氛圍與主題 ---------- */
  let atmoRealm = null;
  function setRealm(realm, depth) {
    body.dataset.realm = realm;
    body.style.setProperty('--depth', (depth || 0).toFixed(3));
    document.querySelector('meta[name="theme-color"]').content = getComputedStyle(body).getPropertyValue('--bg').trim() || '#120d0a';
    if (atmoRealm === realm) return;
    atmoRealm = realm;
    const atmo = document.getElementById('atmo');
    atmo.innerHTML = '';
    const n = realm === 'inferno' ? 16 : realm === 'purgatorio' ? 5 : 28;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      const r = (k) => ((Math.sin((i + 1) * k) + 1) / 2);
      s.style.left = (r(12.9898) * 100).toFixed(1) + '%';
      s.style.setProperty('--y', (r(78.233) * 100).toFixed(1) + '%');
      s.style.setProperty('--dx', ((r(3.7) - .5) * 120).toFixed(0) + 'px');
      s.style.animationDuration = (realm === 'purgatorio' ? 40 + r(5.1) * 30 : 6 + r(9.3) * 10).toFixed(1) + 's';
      s.style.animationDelay = (-r(2.2) * 20).toFixed(1) + 's';
      atmo.appendChild(s);
    }
  }

  /* ---------- 小工具 ---------- */
  let toastTimer;
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 5200);
  }
  function cantoTitle(realm, n) { const c = (DC.cantos[realm] || {})[n]; return c ? c.title : ''; }
  function neighbours(realm, n) {
    const i = P.index(P.key(realm, n));
    return [P.all[i - 1], P.all[i + 1]].map(k => k ? P.parse(k) : null);
  }
  function lightbox(id) {
    const d = document.getElementById('lightbox');
    d.querySelector('img').src = imgUrl(id, 1920);
    d.querySelector('img').alt = IMG[id].titleZh || '';
    d.querySelector('.lb-cap').innerHTML = credit(id, true);
    d.showModal();
  }
  function openMapDialog(realm) {
    const d = document.getElementById('mapDialog');
    M.mount(d.querySelector('.mapdialog-body'), realm);
    d.showModal();
  }

  /* ---------- 進場動畫與捲動效果 ---------- */
  let io;
  function observeReveals() {
    if (io) io.disconnect();
    const els = main.querySelectorAll('.reveal');
    if (reduce.matches || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
    io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    els.forEach(e => io.observe(e));
  }
  let ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = window.scrollY, vh = window.innerHeight;
      document.getElementById('topbar').classList.toggle('solid', y > 40);
      if (!reduce.matches) main.querySelectorAll('[data-par]').forEach(el => { if (y < vh * 1.3) el.style.transform = `translate3d(0, ${(y * .32).toFixed(1)}px, 0)`; });
      const rb = document.querySelector('.readbar');
      if (rb) { const h = document.documentElement.scrollHeight - vh; rb.style.width = (h > 0 ? Math.min(100, y / h * 100) : 0) + '%'; }
      const jb = main.querySelector('.jbar');
      if (jb) jb.classList.toggle('show', y > vh * .6);
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- 旅程條（全部 100 曲的位置） ---------- */
  function journeyBar(realm, n) {
    const cur = P.key(realm, n);
    const ticks = P.all.map((k, i) => {
      const cls = [k === cur ? 'cur' : P.isRead(k) ? 'r' : '', (i === 34 || i === 67) ? 'gap' : ''].join(' ').trim();
      return `<i class="${cls}"></i>`;
    }).join('');
    const reg = M.regionOf(realm, n);
    return `<div class="jbar" aria-label="旅程進度">
      <span class="where">${DC.realms[realm].name}・${esc(reg ? reg.name : '')}</span>
      <div class="ticks" role="img" aria-label="全部 100 曲中已讀 ${P.readCount()} 曲，目前在第 ${P.index(cur) + 1} 曲">${ticks}</div>
      <span class="where cnt">${P.readCount()}/100</span>
      <button type="button" data-open-map="${realm}">旅程地圖</button></div>`;
  }

  /* =========================================================
     頁面
     ========================================================= */
  function viewHome() {
    setRealm('home', 0);
    const last = P.last(), nx = P.nextUnread();
    const resume = last ? P.parse(last) : null;
    const resumeBtn = resume ? `<a class="btn ghost" href="#/${resume.realm}/${resume.n}">繼續上次的旅程：${DC.realms[resume.realm].name}第 ${resume.n} 曲</a>` : '';
    const gate = r => {
      const R = DC.realms[r], cnt = P.readCount(r);
      return `<a class="gate ${r} reveal" href="#/${r}">
        ${imgTag(R.gateImg, 500, '', '', false, '(max-width: 600px) 100vw, 33vw')}
        <span class="eyebrow">${R.it.toUpperCase()}</span>
        <h3>${R.name}</h3>
        <p>${esc(R.tagline)}</p>
        <span class="gprog">${R.count} 曲・已讀 ${cnt} 曲</span></a>`;
    };
    main.innerHTML = `
    <section class="hero">
      <div class="hero-bg" data-par>${imgTag('inf01', 1280, '', '但丁在幽暗森林中迷路', true)}</div>
      <div class="hero-text">
        <p class="eyebrow">LA DIVINA COMMEDIA</p>
        <h1>神曲之旅</h1>
        <p class="lede">七百多年前，一位迷路的詩人走進了地獄的大門。<br>他一路往下，穿過九層深淵；再往上，爬上一座海中的高山；最後飛向群星之外。<br>現在，換你陪他走這一趟。</p>
        <div class="actions">
          <a class="btn" href="#/inferno/1">${P.readCount() ? '從頭開始' : '開始旅程'}</a>
          ${resumeBtn}
          <a class="btn ghost" href="#/map">看旅程地圖</a>
        </div>
      </div>
      <p class="credit-mini">${credit('inf01')}</p>
      <div class="scroll-cue">往下捲動</div>
    </section>

    <section class="home-intro wrap">
      <p class="eyebrow reveal">這是什麼故事？</p>
      <h2 class="reveal">一場穿越死後世界的七天旅行</h2>
      <p class="reveal">《神曲》是義大利詩人<strong>但丁</strong>在七百多年前寫下的長詩。故事發生在西元 1300 年的春天：三十五歲的但丁在一座幽暗的森林裡迷了路，接著展開一場不可思議的旅行——他活著走進了<strong>地獄</strong>，爬上了<strong>煉獄山</strong>，最後飛進<strong>天堂</strong>。</p>
      <p class="reveal">整部詩一共有 <strong>100 曲</strong>（「曲」就像一本書的「章」）。這個網站會一曲一曲陪你讀完。你不需要事先知道任何歐洲歷史或宗教知識；遇到陌生的名字，我們會在旁邊說給你聽。</p>
      <div class="cards3">
        <div class="card reveal"><h3>為什麼叫「神曲」？</h3><p>但丁原本只把它叫做《喜劇》（Commedia），因為故事從悲慘開始、以快樂結束。後來的讀者覺得它太了不起，加上「神聖的」，就成了《神聖的喜劇》，中文譯為《神曲》。</p></div>
        <div class="card reveal"><h3>三個世界</h3><p>地獄是一個往地心收窄的大漏斗；煉獄是海中央的一座高山；天堂則是一層包著一層、繞著地球旋轉的發光天球。</p></div>
        <div class="card reveal"><h3>一路上的人</h3><p>但丁會遇見古代神話裡的英雄與怪物，也會遇見他認識的鄰居、老師和朋友。每個人都有一段故事。</p></div>
      </div>
    </section>

    <section class="wide">
      <p class="eyebrow reveal" style="text-align:center">旅伴</p>
      <h2 class="reveal" style="text-align:center">三位你會一直遇見的人</h2>
      <div class="guides">${DC.guides.map(g => `<article class="guide reveal">${imgTag(g.img, 500, '', g.name, false, '(max-width: 600px) 100vw, 33vw')}<div><span class="role">${esc(g.role)}</span><h3>${esc(g.name)} <small style="font-family:var(--latin);font-weight:500;font-style:italic">${esc(g.it)}</small></h3><p>${esc(g.text)}</p></div></article>`).join('')}</div>
    </section>

    <section class="wide">
      <p class="eyebrow reveal" style="text-align:center">三道入口</p>
      <h2 class="reveal" style="text-align:center">選一扇門走進去</h2>
      <div class="gates">${ORDER.map(gate).join('')}</div>
    </section>

    <section class="wrap">
      <p class="eyebrow reveal">讀故事之前（或之後）</p>
      <h2 class="reveal">認識但丁的世界</h2>
      <p class="reveal">這些小文章可以隨時翻閱，不讀也不影響看故事。</p>
      <div class="topic-list">${DC.topics.map(t => `<a class="topic-link reveal" href="#/topics/${t.id}"><b>${esc(t.title)}</b><small>${esc(t.short)}</small></a>`).join('')}</div>
    </section>`;
  }

  function viewRealm(realm) {
    const R = DC.realms[realm], intro = DC.realmIntros[realm];
    setRealm(realm, realm === 'inferno' ? .2 : realm === 'paradiso' ? .4 : .3);
    const startN = (() => { for (let n = 1; n <= R.count; n++) if (!P.isRead(P.key(realm, n))) return n; return 1; })();
    const tiles = [];
    for (let n = 1; n <= R.count; n++) {
      const k = P.key(realm, n), rd = P.isRead(k), c = DC.cantos[realm][n];
      tiles.push(`<a class="ctile ${rd ? 'read' : P.isVisited(k) ? '' : 'unread'}" href="#/${realm}/${n}">
        ${imgTag(heroImgId(realm, n), 330, '', '', false, '(max-width: 600px) 50vw, 180px')}
        <span class="st">${rd ? '已讀' : c && c.sections ? '' : '梗概'}</span>
        <small>Canto ${n}</small><b>第${zhNum(n)}曲　${esc(c ? c.title : '')}</b></a>`.replace('<span class="st"></span>', ''));
    }
    main.innerHTML = `
    <section class="hero">
      <div class="hero-bg" data-par>${imgTag(R.heroImg, 1280, '', R.name, true)}</div>
      <div class="hero-text">
        <p class="eyebrow">${R.it.toUpperCase()}・共 ${R.count} 曲</p>
        <h1>${R.name}</h1>
        <p class="lede">${esc(intro.lede)}</p>
        <div class="actions"><a class="btn" href="#/${realm}/${startN}">${startN === 1 ? '從第一曲開始' : '繼續讀第 ' + startN + ' 曲'}</a><a class="btn ghost" href="#realm-map" data-jump="realm-map">看這個世界的地圖</a></div>
      </div>
      <p class="credit-mini">${credit(R.heroImg)}</p>
    </section>
    <div class="realm-body wrap">
      ${intro.sections.map(s => `<h2 class="reveal">${esc(s.h)}</h2>${s.p.map(p => `<p class="reveal">${fmt(p)}</p>`).join('')}`).join('')}
    </div>
    <section class="wide" id="realm-map">
      <h2 class="reveal" style="text-align:center">${R.name}地圖</h2>
      <p class="reveal" style="text-align:center;color:var(--ink-soft);font-size:.95rem">點選地圖上的地點看看。讀過的地方會亮起來，遇見的人物也會出現在這裡。</p>
      <div class="map-mount"></div>
    </section>
    <section class="wide">
      <h2 class="reveal" style="text-align:center;margin-top:4rem">${R.name}的 ${R.count} 曲</h2>
      <div class="canto-grid">${tiles.join('')}</div>
      <div class="cont-links" style="margin-bottom:4rem">${ORDER.filter(r => r !== realm).map(r => `<a class="btn ghost" href="#/${r}">前往${DC.realms[r].name}</a>`).join('')}</div>
    </section>`;
    M.mount(main.querySelector('.map-mount'), realm);
  }

  function viewCanto(realm, n) {
    const R = DC.realms[realm], c = DC.cantos[realm][n];
    if (!c || n < 1 || n > R.count) return viewNotFound();
    setRealm(realm, (n - 1) / (R.count - 1));
    const key = P.key(realm, n);
    const wasKnown = M.states(realm);
    P.visit(key);
    const hero = heroImgId(realm, n), extras = extraImgs(realm, n, hero);
    const reg = M.regionOf(realm, n);
    const [prev, next] = neighbours(realm, n);
    const npCard = (t, cls, lbl) => t ? `<a class="np ${cls}" href="#/${t.realm}/${t.n}" rel="${cls}">${imgTag(heroImgId(t.realm, t.n), 500, '', '', false, '(max-width: 600px) 100vw, 360px')}<small>${lbl}・${DC.realms[t.realm].name}第 ${t.n} 曲</small><b>${esc(cantoTitle(t.realm, t.n))}</b></a>` : '<span></span>';

    // 故事段落（若尚無完整版，顯示梗概）
    let story = '';
    const secs = c.sections || [{ h: '這一曲發生了什麼', p: [c.summary] }];
    secs.forEach((s, i) => {
      story += `<section class="story-sec"><h2 class="reveal">${esc(s.h)}</h2>${s.p.map((p, j) => `<p class="reveal${i === 0 && j === 0 ? ' dropcap' : ''}">${fmt(p)}</p>`).join('')}</section>`;
      const ex = extras[i];
      if (ex && i < secs.length - 1) story += `<figure class="plate reveal" data-lb="${ex}" tabindex="0" role="button" aria-label="放大插圖">${imgTag(ex, 1280, '', IMG[ex].titleZh)}<figcaption>${credit(ex)}（點一下放大）</figcaption></figure>`;
    });
    if (!c.sections) story = `<p class="synopsis-note reveal">這一曲目前先提供精簡版的故事梗概，完整的圖文故事、引文與延伸知識正在撰寫中。</p>` + story;
    // 剩下沒放進段落之間的插圖，放在故事最後
    extras.slice(Math.max(0, secs.length - 1)).forEach(ex => {
      story += `<figure class="plate reveal" data-lb="${ex}" tabindex="0" role="button" aria-label="放大插圖">${imgTag(ex, 1280, '', IMG[ex].titleZh)}<figcaption>${credit(ex)}（點一下放大）</figcaption></figure>`;
    });

    const quotes = (c.quotes || []).map(q => `<blockquote class="quote reveal" lang="zh-Hant">
        <p class="it" lang="it">${esc(q.it)}</p><p class="zh">${esc(q.zh)}</p>
        <p class="ref">《${R.name}》第 ${n} 曲${q.lines ? '，第 ' + esc(q.lines) + ' 行' : ''}</p>
        ${q.why ? `<p class="why">${fmt(q.why)}</p>` : ''}</blockquote>`).join('');
    const TAGS = { history: '歷史事實', myth: '古典神話', faith: '基督教傳統', dante: '但丁的創作', symbol: '象徵與寓意', life: '中世紀生活' };
    const discover = (c.discover || []).map(d => `<details class="disc reveal"><summary><span class="tag tag-${d.tag}">${TAGS[d.tag] || ''}</span>${esc(d.t)}</summary><div class="body">${(Array.isArray(d.d) ? d.d : [d.d]).map(p => `<p>${fmt(p)}</p>`).join('')}</div></details>`).join('');
    const usedTags = [...new Set((c.discover || []).map(d => d.tag))];

    main.innerHTML = `
    <div class="readbar" aria-hidden="true"></div>
    <section class="hero canto-hero">
      <div class="hero-bg" data-par>${imgTag(hero, 1280, '', IMG[hero] ? IMG[hero].titleZh : '', true)}</div>
      <div class="hero-text">
        <p class="canto-num">${R.it} · Canto ${n}</p>
        <p class="eyebrow">${R.name}・第${zhNum(n)}曲</p>
        <h1>${esc(c.title)}</h1>
        <p class="lede">${fmt(c.hook)}</p>
        <p style="margin-top:1.2rem"><span class="place-chip">${PIN}${esc(c.place || (reg ? reg.name + '・' + reg.sub : ''))}</span></p>
      </div>
      <p class="credit-mini">${credit(hero)}</p>
      <div class="scroll-cue">往下讀</div>
    </section>
    ${journeyBar(realm, n)}
    <article class="wrap">
      ${c.where ? `<div class="recap reveal"><div class="card"><h3>此刻的旅程</h3><p>${fmt(c.where)}</p></div></div>` : ''}
      ${story}
      ${quotes ? `<h2 class="block-title reveal"><small>原詩名句</small>但丁這樣寫</h2>${quotes}<p style="font-size:.8rem;color:var(--ink-soft);text-align:center">引文中譯為本站依義大利文原文翻譯。</p>` : ''}
      ${discover ? `<h2 class="block-title reveal"><small>想多知道一點？</small>延伸探索</h2>
        <div class="tag-legend reveal">${usedTags.map(t => `<span><span class="tag tag-${t}">${TAGS[t]}</span></span>`).join('')}</div>
        <div class="discover">${discover}</div>` : ''}
      <section class="continue" id="continue">
        <h2 class="block-title reveal"><small>繼續旅程</small>${next ? '接下來……' : '旅程的終點'}</h2>
        ${c.next ? `<p class="reveal" style="text-align:center;color:var(--ink-soft)">${fmt(c.next)}</p>` : ''}
        <div class="nextprev reveal">${npCard(prev, 'prev', '上一曲')}${npCard(next, 'next', '下一曲')}</div>
        <div class="cont-links"><a class="btn ghost" href="#/${realm}">回到${R.name}</a><button class="btn ghost" type="button" data-open-map="${realm}">旅程地圖</button><a class="btn ghost" href="#/cantos">全部百曲</a></div>
        <p class="done-stamp" id="doneStamp">✦ 你已讀完${R.name}第 ${n} 曲 ✦</p>
      </section>
    </article>`;

    // 讀到「繼續旅程」就算讀完這一曲
    const cont = main.querySelector('#continue');
    const finish = () => {
      main.querySelector('#doneStamp').classList.add('on');
      if (!P.markRead(key)) return;
      const after = M.states(realm), msgs = [];
      DC.realms[realm].regions.forEach(g => {
        if (wasKnown[g.id].st === 'unknown' || wasKnown[g.id].st === 'next') if (after[g.id].st !== 'unknown' && after[g.id].st !== 'next') msgs.push('新地點亮起：' + g.name);
      });
      const figs = [];
      DC.realms[realm].regions.forEach(g => g.figures.forEach(([fn, nm]) => { if (fn === n) figs.push(nm); }));
      if (figs.length) msgs.push('地圖上出現了：' + figs.join('、'));
      if (P.readCount(realm) === R.count) msgs.unshift(`你走完了整個${R.name}！`);
      if (msgs.length) toast('✦ ' + msgs.join('　') + ' ✦');
      const ticks = main.querySelectorAll('.jbar .ticks i');
      if (ticks[P.index(key)]) ticks[P.index(key)].classList.add('r');
      const cnt = main.querySelector('.jbar .cnt'); if (cnt) cnt.textContent = P.readCount() + '/100';
    };
    if ('IntersectionObserver' in window) {
      const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { finish(); o.disconnect(); } }, { threshold: .15 });
      o.observe(cont);
    } else finish();
  }

  function viewMap(tab) {
    const r = ORDER.includes(tab) ? tab : (P.last() ? P.parse(P.last()).realm : 'inferno');
    setRealm(r, .4);
    const total = P.readCount(), last = P.last(), nx = P.nextUnread();
    const COL = { inferno: '#ef8a4c', purgatorio: '#6fb0c2', paradiso: '#e8c46a' };
    main.innerHTML = `<div class="map-page wide">
      <p class="eyebrow" style="text-align:center">MAPPA DEL VIAGGIO</p>
      <h1 style="text-align:center;margin:.2em 0">旅程地圖</h1>
      <p style="text-align:center;color:var(--ink-soft);max-width:36rem;margin:0 auto">但丁的宇宙有清楚的形狀：地獄在地底，煉獄在地球另一端的海上，天堂則一層層包圍著地球。你讀過的地方，會在地圖上亮起來。</p>
      <div class="stats">
        <div class="stat"><b>${total}</b><span>已讀曲數</span></div>
        <div class="stat"><b>${100 - total}</b><span>剩下的曲數</span></div>
        ${ORDER.map(x => `<div class="stat"><b>${P.readCount(x)}/${DC.realms[x].count}</b><span>${DC.realms[x].name}</span></div>`).join('')}
      </div>
      <div class="bigbar" role="img" aria-label="整體進度 ${total}%">${ORDER.map(x => `<i style="width:${P.readCount(x)}%;background:${COL[x]}"></i>`).join('')}</div>
      <div class="cont-links">${last ? `<a class="btn" href="#/${P.parse(last).realm}/${P.parse(last).n}">回到上次讀的地方（${DC.realms[P.parse(last).realm].name}第 ${P.parse(last).n} 曲）</a>` : ''}${nx && nx !== last ? `<a class="btn ghost" href="#/${P.parse(nx).realm}/${P.parse(nx).n}">下一個還沒讀的：${DC.realms[P.parse(nx).realm].name}第 ${P.parse(nx).n} 曲</a>` : ''}</div>
      <div class="map-tabs" role="tablist">${ORDER.map(x => `<button role="tab" aria-selected="${x === r}" data-tab="${x}">${DC.realms[x].name}</button>`).join('')}</div>
      <div class="map-mount" role="tabpanel"></div>
      <p style="text-align:center;margin-top:3rem"><button class="btn ghost" type="button" id="resetBtn">清除閱讀紀錄，重新出發</button></p>
    </div>`;
    M.mount(main.querySelector('.map-mount'), r);
    main.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { location.hash = '#/map/' + b.dataset.tab; }));
    main.querySelector('#resetBtn').addEventListener('click', () => {
      if (confirm('確定要清除所有閱讀紀錄嗎？地圖會回到一開始的樣子。')) { P.reset(); route(); toast('紀錄已清除。旅程重新開始。'); }
    });
  }

  function viewIndex() {
    setRealm('home', 0);
    main.innerHTML = `<div class="index-page wrap" style="max-width:60rem">
      <p class="eyebrow">INDICE</p><h1>全部百曲</h1>
      <p style="color:var(--ink-soft)">《神曲》共 100 曲：地獄篇 34 曲（第一曲是整部作品的序曲），煉獄篇與天堂篇各 33 曲。✓ 表示你已經讀過。</p>
      ${ORDER.map(r => {
        const R = DC.realms[r], li = [];
        for (let n = 1; n <= R.count; n++) {
          const c = DC.cantos[r][n], rd = P.isRead(P.key(r, n));
          li.push(`<li><span class="no">${n}</span><a href="#/${r}/${n}">${esc(c ? c.title : '')}</a>${rd ? '<span class="rd">✓ 已讀</span>' : ''}</li>`);
        }
        return `<section class="index-realm"><h2><a href="#/${r}" style="color:inherit;text-decoration:none">${R.name}</a> <small style="font-family:var(--latin);font-style:italic;font-weight:500;color:var(--accent)">${R.it}</small></h2><ol class="index-list">${li.join('')}</ol></section>`;
      }).join('')}</div>`;
  }

  function viewTopics(id) {
    setRealm('home', 0);
    const T = DC.topics;
    if (!id) {
      main.innerHTML = `<div class="topic-page wrap"><p class="eyebrow">STORIE E CONTESTI</p><h1>認識但丁的世界</h1>
        <p>想更了解故事背後的歷史、神話與信仰嗎？這些短文可以按照任何順序閱讀。</p>
        <div class="topic-list">${T.map(t => `<a class="topic-link" href="#/topics/${t.id}"><b>${esc(t.title)}</b><small>${esc(t.short)}</small></a>`).join('')}</div></div>`;
      return;
    }
    const t = T.find(x => x.id === id); if (!t) return viewNotFound();
    const i = T.indexOf(t), nx = T[i + 1], pv = T[i - 1];
    main.innerHTML = `<article class="topic-page wrap">
      <p class="eyebrow"><a href="#/topics" style="text-decoration:none">認識但丁的世界</a></p>
      <h1>${esc(t.title)}</h1>
      ${t.img && IMG[t.img] ? `<figure class="plate" data-lb="${t.img}" tabindex="0" role="button" aria-label="放大圖片" style="margin:2rem 0">${imgTag(t.img, 960, '', IMG[t.img].titleZh)}<figcaption>${credit(t.img)}</figcaption></figure>` : ''}
      ${t.body.map(p => `<p class="reveal">${fmt(p)}</p>`).join('')}
      ${t.tags ? `<p style="font-size:.85rem;color:var(--ink-soft)">${t.tags}</p>` : ''}
      <div class="cont-links" style="margin-top:3rem">${pv ? `<a class="btn ghost" href="#/topics/${pv.id}">← ${esc(pv.title)}</a>` : ''}${nx ? `<a class="btn ghost" href="#/topics/${nx.id}">${esc(nx.title)} →</a>` : ''}</div>
    </article>`;
  }

  function viewCredits() {
    setRealm('home', 0);
    const ids = Object.keys(IMG);
    main.innerHTML = `<div class="topic-page wide credits">
      <p class="eyebrow">CREDITI</p><h1>圖片與資料來源</h1>
      <h2>文字</h2>
      <p>本站所有故事改寫、說明文字與引文中譯，皆為本站依據但丁義大利文原文（作者卒於 1321 年，屬公有領域）原創撰寫，未使用任何受著作權保護的現代譯本。行數依通行的義大利文校訂本標示，不同版本之間可能有一兩行的差異。</p>
      <p>內容分為四類並以標籤區分：<span class="tag tag-history">歷史事實</span> <span class="tag tag-faith">基督教傳統</span> <span class="tag tag-myth">古典神話</span> <span class="tag tag-dante">但丁的創作</span>。宗教與文學的詮釋僅代表但丁或其時代的觀點，不是普遍公認的史實。</p>
      <h2>圖片（共 ${ids.length} 幅）</h2>
      <p>本站使用的插圖皆為作者已過世一百年以上的歷史作品，經 Wikimedia Commons 檔案頁核對標示為公有領域（Public domain）後使用；圖檔直接由 Wikimedia 伺服器載入。點「來源」可查看每一幅圖的原始檔案頁與授權說明。</p>
      <table><thead><tr><th class="hide-sm">縮圖</th><th>作品</th><th>作者・年代</th><th class="hide-sm">收藏／出版</th><th>授權</th></tr></thead><tbody>
      ${ids.map(id => { const im = IMG[id]; return `<tr><td class="hide-sm"><img src="${imgUrl(id, 120)}" alt="" loading="lazy"></td><td>${esc(im.titleZh || '')}<br><small>${esc(im.title || '')}</small></td><td>${esc(im.artistZh || '')}<br><small>${esc(im.artist || '')}${im.date ? '，' + esc(im.date) : ''}</small></td><td class="hide-sm">${esc(im.collection || '')}</td><td>${esc(im.license)}<br><a href="${esc(im.page)}" target="_blank" rel="noopener">來源</a></td></tr>`; }).join('')}
      </tbody></table></div>`;
  }

  function viewNotFound() {
    setRealm('home', 0);
    main.innerHTML = `<div class="topic-page wrap"><h1>這條路好像不存在</h1><p>就像但丁在森林裡一樣，你可能迷路了。</p><p><a class="btn" href="#/">回到首頁</a></p></div>`;
  }

  /* ---------- 路由 ---------- */
  function route() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    const [a, b] = parts;
    let navKey = a || 'home';
    if (!a) viewHome();
    else if (ORDER.includes(a) && b) viewCanto(a, parseInt(b, 10));
    else if (ORDER.includes(a)) viewRealm(a);
    else if (a === 'map') viewMap(b);
    else if (a === 'cantos') viewIndex();
    else if (a === 'topics') viewTopics(b);
    else if (a === 'credits') viewCredits();
    else viewNotFound();
    document.querySelectorAll('[data-nav]').forEach(l => l.dataset.nav === navKey ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current'));
    document.getElementById('mainNav').classList.remove('open');
    document.getElementById('menuBtn').setAttribute('aria-expanded', 'false');
    main.classList.remove('page-enter'); void main.offsetWidth; main.classList.add('page-enter');
    window.scrollTo(0, 0);
    const h1 = main.querySelector('h1');
    document.title = (h1 && a ? h1.textContent + '｜' : '') + '神曲之旅';
    observeReveals();
    onScroll();
    // 背景音樂：三篇各有自己的曲子，其他頁面（首頁、地圖、目錄、文章）用主選單的曲子
    if (window.DCAudio) DCAudio.setSection(ORDER.includes(a) ? a : 'main');
  }
  window.addEventListener('hashchange', route);

  /* ---------- 全域事件 ---------- */
  document.addEventListener('click', e => {
    const m = e.target.closest('[data-open-map]');
    if (m) { openMapDialog(m.dataset.openMap); return; }
    const f = e.target.closest('[data-lb]');
    if (f) { lightbox(f.dataset.lb); return; }
    const j = e.target.closest('[data-jump]');
    if (j) { e.preventDefault(); document.getElementById(j.dataset.jump).scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth' }); return; }
    const d = e.target.closest('#mapDialog a');
    if (d) document.getElementById('mapDialog').close();
  });
  document.addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, [contenteditable]') || document.querySelector('dialog[open]')) return;
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-lb]')) { e.preventDefault(); lightbox(e.target.dataset.lb); return; }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const rel = e.key === 'ArrowLeft' ? 'prev' : 'next';
    const a = main.querySelector(`a.np[rel="${rel}"]`);
    if (a) location.hash = a.getAttribute('href');
  });
  document.getElementById('menuBtn').addEventListener('click', ev => {
    const nav = document.getElementById('mainNav'), open = nav.classList.toggle('open');
    ev.currentTarget.setAttribute('aria-expanded', String(open));
  });
  document.getElementById('lightbox').addEventListener('click', e => { if (e.target.id === 'lightbox') e.target.close(); });
  document.getElementById('mapDialog').addEventListener('click', e => { if (e.target.id === 'mapDialog') e.target.close(); });

  route();
})();
