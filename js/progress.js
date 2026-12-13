/* 閱讀進度：存在瀏覽器的 localStorage，不會傳到任何伺服器。 */
(function () {
  const KEY = 'dc-journey-v1';
  const ORDER = ['inferno', 'purgatorio', 'paradiso'];
  const COUNTS = { inferno: 34, purgatorio: 33, paradiso: 33 };
  let state = { read: [], visited: [], last: null };
  try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 忽略損壞資料 */ }
  const read = new Set(state.read), visited = new Set(state.visited);
  function save() {
    state.read = [...read]; state.visited = [...visited];
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 私密模式 */ }
  }
  const all = [];
  ORDER.forEach(r => { for (let n = 1; n <= COUNTS[r]; n++) all.push(r + '-' + n); });

  window.DCProgress = {
    ORDER, COUNTS, all,
    key: (r, n) => r + '-' + n,
    isRead: k => read.has(k),
    isVisited: k => visited.has(k),
    visit(k) { visited.add(k); state.last = k; save(); },
    /* 標記已讀；回傳 true 代表這是第一次讀完 */
    markRead(k) { if (read.has(k)) return false; read.add(k); save(); return true; },
    last: () => state.last,
    readCount: r => r ? [...read].filter(k => k.startsWith(r + '-')).length : read.size,
    /* 下一個還沒讀的曲目（照故事順序） */
    nextUnread() { return all.find(k => !read.has(k)) || null; },
    reset() { read.clear(); visited.clear(); state.last = null; save(); },
    parse(k) { const [r, n] = String(k).split('-'); return { realm: r, n: +n }; },
    index: k => all.indexOf(k)
  };
})();
