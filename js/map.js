/* =========================================================
   旅程地圖：依照但丁筆下的宇宙結構畫出三個世界。
   - 地獄：往下收窄的漏斗（九圈）
   - 煉獄：海中央往上收窄的山（前山、七層、山頂樂園）
   - 天堂：以地球為中心、一層包一層的天球
   地點有四種狀態：已走過、你在這裡、下一站、未知。
   ========================================================= */
(function () {
  const P = window.DCProgress;
  const NS = 'http://www.w3.org/2000/svg';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function regionOf(realm, n) {
    return DC.realms[realm].regions.find(g => g.cantos.includes(n));
  }
  /* 讀者在這個世界的位置：最後打開的曲目（若在本世界），否則是下一個未讀曲目 */
  function currentCanto(realm) {
    const last = P.last();
    if (last && P.parse(last).realm === realm) return P.parse(last).n;
    const nx = P.nextUnread();
    if (nx && P.parse(nx).realm === realm) return P.parse(nx).n;
    return null;
  }
  function states(realm) {
    const R = DC.realms[realm];
    const cur = currentCanto(realm);
    const curReg = cur ? regionOf(realm, cur) : null;
    const nx = P.nextUnread();
    const nxReg = nx && P.parse(nx).realm === realm ? regionOf(realm, P.parse(nx).n) : null;
    const out = {};
    R.regions.forEach(g => {
      const readN = g.cantos.filter(n => P.isRead(P.key(realm, n))).length;
      let st = readN === g.cantos.length ? 'done' : readN > 0 ? 'visited' : 'unknown';
      if (st === 'unknown' && nxReg && g.id === nxReg.id) st = 'next';
      out[g.id] = { st, readN, here: !!(curReg && curReg.id === g.id) };
    });
    return out;
  }

  const PAL = {
    inferno: { unknown: '#1c1310', visited: d => `hsl(${18 - d * 10}, ${55 + d * 10}%, ${30 - d * 14}%)`, here: '#ef8a4c', stroke: '#5a3a26', text: '#f3e3cf', bg: '#0b0605' },
    purgatorio: { unknown: '#182433', visited: d => `hsl(${100 - d * 60}, ${18 + d * 25}%, ${30 + d * 14}%)`, here: '#ecc879', stroke: '#4a6272', text: '#f2f2ea', bg: '#0f1c27' },
    paradiso: { unknown: '#ddd3bb', visited: d => `hsl(${44 - d * 4}, ${55 + d * 30}%, ${74 + d * 14}%)`, here: '#d89a28', stroke: '#b59a63', text: '#2a2638', bg: '#efe7d3' }
  };

  function label(g, s) {
    if (s.st === 'unknown') return ['？？？', '尚未抵達'];
    return [g.name, g.sub];
  }

  function svgEl(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function drawRegion(svg, realm, g, s, i, total, d, pal, geom) {
    const grp = svgEl('g', { class: 'rg', tabindex: '0', role: 'button', 'data-id': g.id,
      'aria-label': (s.st === 'unknown' ? '尚未抵達的地點' : g.name + '：' + g.sub) + (s.here ? '（你在這裡）' : '') }, svg);
    const fill = s.here ? pal.here : (s.st === 'done' || s.st === 'visited') ? pal.visited(i / Math.max(1, total - 1)) : pal.unknown;
    const p = svgEl('path', { d: geom.path, fill, stroke: s.st === 'next' ? pal.here : pal.stroke, 'stroke-width': s.st === 'next' ? 2 : 1,
      'stroke-dasharray': s.st === 'next' ? '5 4' : '', opacity: s.st === 'visited' ? .8 : 1 }, grp);
    if (s.st === 'next') p.setAttribute('class', 'pulse');
    if (s.here) svgEl('path', { d: geom.path, fill: 'none', stroke: '#fff', 'stroke-width': 1.5, opacity: .7 }, grp);
    const [t1, t2] = label(g, s);
    const tc = s.here && realm !== 'paradiso' ? '#1a0d05' : (s.st === 'unknown' ? (realm === 'paradiso' ? '#8b8270' : '#7d6d62') : pal.text);
    const fs = geom.fs || 11;
    const tx = svgEl('text', { x: geom.tx, y: geom.ty, 'text-anchor': 'middle', 'font-size': fs, fill: tc, 'font-weight': 600 }, grp);
    tx.textContent = t1;
    if (geom.sub !== false) {
      const ts = svgEl('text', { x: geom.tx, y: geom.ty + fs + 1, 'text-anchor': 'middle', 'font-size': fs - 2.5, fill: tc, opacity: .85 }, grp);
      ts.textContent = t2;
    } else { tx.textContent = t1 + (s.st === 'unknown' ? '' : '・' + t2); }
    return grp;
  }

  function drawDante(svg, x, y, realm) {
    const g = svgEl('g', { 'aria-hidden': 'true' }, svg);
    svgEl('circle', { cx: x, cy: y, r: 9, fill: '#fff', opacity: .25, class: 'pulse' }, g);
    svgEl('circle', { cx: x, cy: y, r: 5, fill: realm === 'paradiso' ? '#8a5a0c' : '#fff' }, g);
    const t = svgEl('text', { x: x + 10, y: y + 4, 'font-size': 10, fill: realm === 'paradiso' ? '#5c3c06' : '#fff', 'font-weight': 700 }, g);
    t.textContent = '你在這裡';
  }

  function build(realm) {
    const R = DC.realms[realm], st = states(realm), pal = PAL[realm];
    const regs = R.regions, N = regs.length;
    let svg, here = null;
    if (realm === 'inferno') {
      svg = svgEl('svg', { viewBox: '0 0 400 660', class: 'map-svg', role: 'group', 'aria-label': '地獄地圖：往下收窄的九層漏斗' });
      svgEl('rect', { x: 0, y: 0, width: 400, height: 660, fill: pal.bg, rx: 12 }, svg);
      // 地面
      svgEl('path', { d: 'M0 64 Q100 52 200 60 T400 58 L400 0 L0 0Z', fill: '#24190f' }, svg);
      const top = 70, H = 52, W0 = 396, W1 = 110;
      regs.forEach((g, i) => {
        let geom;
        if (i === 0) {
          geom = { path: 'M8 10 h384 v50 h-384Z', tx: 200, ty: 32 };
        } else {
          const k = i - 1, n = N - 1;
          const y0 = top + k * H, y1 = y0 + H - 3;
          const wa = W0 - (W0 - W1) * (k / n), wb = W0 - (W0 - W1) * ((k + 1) / n);
          geom = { path: `M${200 - wa / 2} ${y0} L${200 + wa / 2} ${y0} L${200 + wb / 2} ${y1} L${200 - wb / 2} ${y1}Z`, tx: 200, ty: y0 + 22 };
        }
        const s = st[g.id];
        drawRegion(svg, realm, g, s, i, N, 0, pal, geom);
        if (s.here) here = [200 + (i === 0 ? 120 : 30), geom.ty + 12];
      });
      // 地心的路西法
      svgEl('path', { d: 'M180 642 L200 658 L220 642Z', fill: '#6fa4c4', opacity: .6 }, svg);
    } else if (realm === 'purgatorio') {
      svg = svgEl('svg', { viewBox: '0 0 400 660', class: 'map-svg', role: 'group', 'aria-label': '煉獄地圖：海中央往上收窄的山' });
      svgEl('rect', { x: 0, y: 0, width: 400, height: 660, fill: pal.bg, rx: 12 }, svg);
      for (let s = 0; s < 40; s++) svgEl('circle', { cx: (s * 97) % 400, cy: (s * 53) % 120 + 6, r: s % 5 ? .8 : 1.4, fill: '#fff', opacity: .5 }, svg);
      svgEl('path', { d: 'M0 618 Q50 610 100 618 T200 618 T300 618 T400 618 V660 H0Z', fill: '#2a5470' }, svg);
      const bottom = 616, H = 41, W0 = 396, W1 = 120;
      regs.forEach((g, i) => {
        const y1 = bottom - i * H, y0 = y1 - H + 3;
        const wa = W0 - (W0 - W1) * ((i + 1) / N), wb = W0 - (W0 - W1) * (i / N);
        const geom = { path: `M${200 - wa / 2} ${y0} L${200 + wa / 2} ${y0} L${200 + wb / 2} ${y1} L${200 - wb / 2} ${y1}Z`, tx: 200, ty: y0 + 17, fs: 11 };
        const s = st[g.id];
        drawRegion(svg, realm, g, s, i, N, 0, pal, geom);
        if (s.here) here = [200 + wa / 2 - 18, y0 + 20];
      });
      // 山頂的樹
      svgEl('circle', { cx: 200, cy: 40, r: 9, fill: '#7fb07a', opacity: .8 }, svg);
      svgEl('rect', { x: 199, y: 46, width: 2, height: 10, fill: '#6b4c2a' }, svg);
    } else {
      svg = svgEl('svg', { viewBox: '0 0 420 440', class: 'map-svg', role: 'group', 'aria-label': '天堂地圖：以地球為中心、一層一層的天球' });
      svgEl('rect', { x: 0, y: 0, width: 420, height: 440, fill: pal.bg, rx: 12 }, svg);
      const cx = 210, cy = 425, r0 = 26, T = 17.5;
      regs.forEach((g, i) => {
        const ri = r0 + i * T, ro = ri + T - 1.5;
        const geom = { path: `M${cx - ro} ${cy} A${ro} ${ro} 0 0 1 ${cx + ro} ${cy} L${cx + ri} ${cy} A${ri} ${ri} 0 0 0 ${cx - ri} ${cy}Z`,
          tx: cx, ty: cy - ri - 5, fs: 10, sub: false };
        const s = st[g.id];
        drawRegion(svg, realm, g, s, i, N, 0, pal, geom);
        if (s.here) here = [cx - (ri + T / 2) * Math.cos(Math.PI * .22), cy - (ri + T / 2) * Math.sin(Math.PI * .22)];
      });
      svgEl('path', { d: `M${cx - r0 + 4} ${cy} A${r0 - 4} ${r0 - 4} 0 0 1 ${cx + r0 - 4} ${cy}Z`, fill: '#4c7a62' }, svg);
      const t = svgEl('text', { x: cx, y: cy - 4, 'text-anchor': 'middle', 'font-size': 8, fill: '#fff' }, svg); t.textContent = '地球';
    }
    if (here) drawDante(svg, here[0], here[1], realm);
    return { svg, st };
  }

  function detail(realm, id) {
    const R = DC.realms[realm], g = R.regions.find(x => x.id === id), s = states(realm)[id];
    const known = s.st !== 'unknown';
    const cantoLi = n => {
      const k = P.key(realm, n), c = (DC.cantos[realm] || {})[n];
      const r = P.isRead(k);
      return `<li><span class="chk" aria-hidden="true">${r ? '✓' : '·'}</span><a href="#/${realm}/${n}">第 ${n} 曲${c ? '　' + esc(c.title) : ''}</a>${r ? '<span class="sr">（已讀）</span>' : ''}</li>`;
    };
    let parts = '';
    if (g.parts && known) {
      parts = '<h4>這一圈的分區</h4><ul>' + g.parts.map(([nm, cs]) => {
        const seen = cs.some(n => P.isRead(P.key(realm, n)));
        return `<li class="${seen ? '' : 'unknown'}">${seen ? esc(nm) : '？？？（尚未抵達）'}</li>`;
      }).join('') + '</ul>';
    }
    const figs = g.figures.map(([n, nm, d]) => P.isRead(P.key(realm, n))
      ? `<li><b>${esc(nm)}</b>：${esc(d)}</li>`
      : `<li class="unknown">？？？——讀完第 ${n} 曲後現身</li>`).join('');
    return `<p class="sub">${known ? esc(g.sub) : '尚未抵達'}${s.here ? '・你在這裡' : s.st === 'next' ? '・下一站' : ''}</p>
      <h3>${known ? esc(g.name) : '未知之地'}</h3>
      <p>${known ? esc(g.desc) : '繼續閱讀，這裡就會亮起來。'}</p>
      <h4>相關的曲目</h4><ul>${g.cantos.map(cantoLi).join('')}</ul>
      ${parts}
      <h4>在這裡遇見的人物</h4><ul>${figs}</ul>`;
  }

  /* 把地圖與說明面板放進 container */
  function mount(container, realm) {
    const { svg, st } = build(realm);
    container.innerHTML = '<div class="map-layout"><div class="map-canvas"></div><aside class="map-detail" aria-live="polite"></aside></div>';
    container.querySelector('.map-canvas').appendChild(svg);
    const panel = container.querySelector('.map-detail');
    const R = DC.realms[realm];
    const pick = id => { panel.innerHTML = detail(realm, id); };
    const curId = (R.regions.find(g => st[g.id].here) || R.regions.find(g => st[g.id].st === 'next') || R.regions[0]).id;
    pick(curId);
    svg.querySelectorAll('.rg').forEach(el => {
      el.addEventListener('click', () => pick(el.dataset.id));
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(el.dataset.id); } });
    });
  }

  window.DCMap = { mount, states, regionOf };
})();
