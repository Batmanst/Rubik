/* Phần chung của mọi trang: đổi ngôn ngữ, trình đơn, chuyển trang, phím tắt. Tệp này được ghép cuối cùng. */
/* ---------- Đổi ngôn ngữ ----------
   Chữ có sẵn trong index.html được ghi lại một lần lúc mở trang; chữ do mã tạo ra thì vẽ lại trang đang xem. */
const FIXED = (() => {
  const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = w.currentNode; n; n = w.nextNode()) {
    if (n.nodeType === 3) { const v = n.data.trim(); if (v && !n.parentElement.closest('script,style,.lang') && v in EN) out.push([(x) => (n.data = x), n.data, v]); } else for (const a of ['aria-label', 'placeholder', 'title']) { const v = n.getAttribute(a); if (v && v in EN) out.push([(x) => n.setAttribute(a, x), v, v]); }
  }
  return out;
})();
function setLang(l) {
  LANG = store.lang = l; save(); document.documentElement.lang = l; document.title = tr('Giải Rubik');
  FIXED.forEach(([put, raw, v]) => put(raw.replace(v, () => tr(v))));
  document.querySelectorAll('#lang button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === l));
}
document.querySelectorAll('#lang button').forEach((b) => (b.onclick = () => {
  if (LANG === b.dataset.lang) return;
  const midway = !sol.plan; setLang(b.dataset.lang); drawModes(); sol.faces = sol.cfop = coach.faces = null; $('finderMsg').hidden = !cam.stream; $('toast').hidden = true; wish.hint = ''; wish.whole = wish.key = null;
  if (!cam.stream) { $('gateMsg').textContent = tr('Camera chỉ dùng để đọc màu. Hình ảnh ở lại trên máy của bạn.'); $('camOn').textContent = tr('Bật camera'); }
  const at = wp.i, stay = !$('v-wish').hidden && (wish.phase === 'guide' || wish.phase === 'back'); if (stay) wish.start = at; route();
  if (!$('v-solve').hidden && sol.cube) showSolve(midway); if (drill.c) askDrill(); $('clockS').textContent = tr('Giữ phím cách hoặc giữ ngón tay ở đây, thả ra để bắt đầu');
}));

/* ---------- Nút quay lại và trình đơn, đổi theo trang ---------- */
function goBack() {
  if (!$('v-coach').hidden) return coachBack();
  if (!$('v-wish').hidden) { const ph = wish.phase; if (ph === 'guide') return phase('pick'); if (ph === 'back') return leaveBack(); if (ph === 'try') return wish.plan.partial ? guideWish() : phase('guide'); return go('giai'); }
  if (!$('v-solve').hidden && store.mode === 'new' && !sol.plan && !isSolved(sol.cube)) { // đánh giá lại từ đúng trạng thái đang hiện
    const s = upright(sp.states[sp.i]); if (sp.i && !isSolved(s)) return openSolve(s); store.idx = 0; showPlan(false); return toTop();
  }
  go(!$('v-hoc').hidden ? 'hoc' : 'giai');
}
$('back').onclick = goBack;
const fixColours = () => { setNet(upright(onScreen())); go('mau'); };
const MENU = {
  quet: () => [[tt`Tự chụp khi giữ yên`, () => { store.auto = !store.auto; save(); }, { on: store.auto }], [tt`Lật gương`, () => setMirror(!cam.mirror), { on: cam.mirror }], null, [tt`Tự tô màu`, () => { setNet(store.cube || SOLVED); go('mau'); }]],
  mau: () => [[tt`Nhập công thức xáo`, () => { $('scrBox').hidden = !$('scrBox').hidden; if (!$('scrBox').hidden) $('scr').focus(); }], [tt`Xóa hết màu`, () => { setNet(net.s.map((_, i) => (i % 9 === 4 ? FACES[Math.floor(i / 9)] : 'X')).join('')); drawNet(); }], null, [tt`Quét lại`, newScan]],
  'loi-giai': () => [[tt`Khối của mình khác hình`, openFix, { off: !Fix.layers(sp.moves.slice(0, sp.i)) }], [tt`Xoay về lúc vừa quét`, rewindAll, { off: onScreen() === store.origin }], ...(store.mode === 'pro' ? [[tt`Chép lời giải`, copySolution, { off: !sol.short }]] : []), null, [tt`Sửa màu`, fixColours], [tt`Quét khối khác`, newScan]],
  'chuyen-o': () => [[tt`Khối của mình khác hình`, openFix, { off: wish.phase !== 'guide' || !wp.i }], [tt`Xoay về lúc vừa quét`, rewindAll, { off: onScreen() === store.origin || wish.phase === 'back' }], null, [tt`Sửa màu`, fixColours], [tt`Quét khối khác`, newScan]],
  kem: coachMenu,
};
function closeMenu() { if ($('menu').hidden) return false; $('menu').hidden = true; $('more').setAttribute('aria-expanded', false); return true; }
$('more').onclick = () => {
  if (closeMenu()) return;
  $('menu').replaceChildren(...MENU[current]().filter((x) => x !== false).map((x) => { if (!x) return el('hr'); const [t, run, { on, off } = {}] = x, b = el('button', { textContent: t, disabled: !!off, onclick: () => { closeMenu(); run(); } }); b.setAttribute('role', on === undefined ? 'menuitem' : 'menuitemcheckbox'); if (on !== undefined) b.setAttribute('aria-checked', on); return b; }));
  $('menu').hidden = false; $('more').setAttribute('aria-expanded', true); $('menu').querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
};
addEventListener('pointerdown', (e) => { if (!e.target.closest('#menu,#more')) closeMenu(); });

/* ---------- Chuyển trang ---------- */
const VIEWS = { giai: 'v-home', quet: 'v-scan', mau: 'v-edit', 'loi-giai': 'v-solve', 'chuyen-o': 'v-wish', kem: 'v-coach', hoc: 'v-list', bai: 'v-hoc', luyen: 'v-luyen' };
const TITLE = { quet: 'Quét khối', mau: 'Kiểm tra màu', 'loi-giai': 'Khối của bạn', 'chuyen-o': 'Khối của bạn', kem: 'Kèm 1-1', bai: 'Bài học' };
let current = '', shown = '';
const go = (h) => { if (location.hash.slice(1) === h) route(); else location.hash = h; };
function route() {
  let h = location.hash.slice(1), arg = null;
  if (h.startsWith('hoc-')) { arg = h.slice(4); h = 'bai'; }
  if (!VIEWS[h]) h = 'giai';
  if (h === 'loi-giai') { if (store.mode === 'wish' || store.mode === 'coach') { store.mode = 'new'; drawModes(); } if (!sol.cube) { if (store.cube) { openSolve(store.cube, true); return; } h = 'giai'; } }
  if (h === 'chuyen-o') {
    if (!wish.cube && wish.phase !== 'back') { const w = store.wish; if (w?.cube) { Object.assign(wish, { log: [], ...w, plan: null, phase: isSolved(w.cube) ? 'end' : 'pick' }); } else h = 'giai'; }
    if (h !== 'giai' && !(wish.phase === 'back' && wish.back.prev === 'solve') && store.mode !== 'wish') { store.mode = 'wish'; save(); drawModes(); }
  }
  if (h === 'kem') { if (!coach.cube && !wakeCoach()) h = 'giai'; else if (store.mode !== 'coach') { store.mode = 'coach'; save(); drawModes(); } }
  if (h !== 'quet' && h !== 'mau') coach.sync = false;
  const deep = h in TITLE; current = h; closeMenu(); if ($('fix').open) $('fix').close();
  for (const k in VIEWS) $(VIEWS[k]).hidden = k !== h;
  document.body.classList.toggle('deep', deep); $('back').hidden = !deep; document.querySelector('.brand').hidden = deep; $('title').textContent = deep ? tr(TITLE[h]) : ''; $('more').hidden = !MENU[h];
  document.querySelectorAll('nav a').forEach((a) => { const k = a.hash.slice(1), on = k === h || (k === 'giai' && deep && h !== 'bai') || (k === 'hoc' && h === 'bai'); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  if (h !== 'quet') { camStop(); $('gate').hidden = false; $('finderMsg').hidden = true; }
  if (h !== 'loi-giai') sp.stop(); if (h !== 'chuyen-o') wp.stop(); if (h !== 'kem') cp.stop(); if (h !== 'bai') lp.stop();
  ({ giai: showHome, quet: showStep, mau: drawNet, 'chuyen-o': drawWish, kem: drawCoach, hoc: showList, bai: () => openLesson(arg), luyen: showPractice, 'loi-giai': () => {} })[h]();
  if (shown !== h + arg) scrollTo(0, 0); shown = h + arg; fitDock();
}
addEventListener('hashchange', route); small.addEventListener('change', fitDock);
addEventListener('keydown', (e) => {
  if ($('fix').open) return;
  if (e.key === 'Escape' && closeMenu()) return $('more').focus();
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox') return;
  if (!$('v-coach').hidden && coachKey(e)) return;
  const p = !$('v-solve').hidden ? sp : !$('v-wish').hidden && !hiddenStep() ? wp : !$('v-hoc').hidden ? lp : null;
  if (p && e.key === 'ArrowRight') { e.preventDefault(); p.stop(); p.step(1); } else if (p && e.key === 'ArrowLeft') { e.preventDefault(); p.stop(); p.step(-1); }
  else if (e.code === 'Space') { if (p && p.moves.length && !/BUTTON|SUMMARY/.test(e.target.tagName)) { e.preventDefault(); p.play(); } else if (!$('v-luyen').hidden && store.tab === 'time' && (e.target === document.body || e.target === $('clock'))) { e.preventDefault(); if (!e.repeat) clockDown(); } }
});
addEventListener('keyup', (e) => { if (e.code === 'Space' && !$('v-luyen').hidden && clock.arm) { e.preventDefault(); clockUp(); } });
setLang(LANG); drawModes();
document.addEventListener('visibilitychange', () => { if (document.hidden) { sp.stop(); wp.stop(); lp.stop(); if (coach.phase === 'play' && !$('v-coach').hidden) { spent(); saveCoach(); } flush(); } });
route();
