const $ = (id) => document.getElementById(id);
const COLOR = { get U() { return tr('trắng'); }, get R() { return tr('đỏ'); }, get F() { return tr('xanh lá'); }, get D() { return tr('vàng'); }, get L() { return tr('cam'); }, get B() { return tr('xanh dương'); } };
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const txt = (tag, textContent, className = '') => el(tag, { textContent, className });
const toTop = () => scrollTo({ top: 0 });

/* ---------- Dữ liệu nhớ trên máy ----------
   origin: khối như lúc vừa quét. cube: trạng thái mà lời giải đang xem bắt đầu từ đó. idx: đang ở bước mấy. */
const store = { origin: null, cube: null, mode: 'new', start: '', idx: 0, lessons: [], algs: [], times: [], set: 'OLL2', tab: 'time', rate: 1, auto: true, ghost: false, lang: 'vi', wish: null };
try { Object.assign(store, JSON.parse(localStorage.getItem('rubik.v1') || '{}')); } catch (e) { /* trình duyệt chặn lưu trữ thì chạy không nhớ */ }
store.origin ||= store.cube || store.wish?.cube || null; // dữ liệu của bản trước chưa có trường này
let saveT = 0;
const flush = () => { clearTimeout(saveT); saveT = 0; try { localStorage.setItem('rubik.v1', JSON.stringify(store)); } catch (e) { /* bỏ qua */ } };
const save = () => { if (!saveT) saveT = setTimeout(flush, 300); }; // gộp nhiều lần ghi để không khựng giữa lúc xoay
addEventListener('pagehide', flush);
LANG = store.lang === 'en' ? 'en' : 'vi';

let toastT;
function toast(msg, stay) { $('toast').textContent = msg; $('toast').hidden = false; clearTimeout(toastT); if (!stay) toastT = setTimeout(() => ($('toast').hidden = true), 4200); }

/* ---------- Bộ giải chạy ở luồng riêng để giao diện không khựng ----------
   ask(việc, tham số, onStep): xem JOBS; onStep nhận lời giải ngắn dần của việc 'short'. */
const ask = (() => {
  let blocked = false;
  const lanes = { think: null, short: null };
  function open(name) {
    const lane = (lanes[name] = { wait: {}, seq: 0, w: null });
    if (!blocked) try {
      const src = `${$('lib').textContent}\nonmessage=(e)=>{const {id,job,args}=e.data;LANG=args.lang;const out=JOBS[job](args,(m)=>postMessage({id,step:m}));postMessage({id,out});};${name === 'short' ? 'TwoPhase.warm();' : ''}`;
      lane.w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      lane.w.onmessage = (e) => { const { id, step, out } = e.data, j = lane.wait[id]; if (!j) return; if (step) { j.step?.(step); return; } delete lane.wait[id]; j.ok(out); };
      lane.w.onerror = () => { blocked = true; lane.w = null; for (const k in lane.wait) local(lane.wait[k]); lane.wait = {}; };
    } catch (e) { blocked = true; }
    return lane;
  }
  const local = (j) => setTimeout(() => j.ok(JOBS[j.job](j.args.ms ? { ...j.args, ms: 1500 } : j.args, j.step || (() => {}))), 30);
  setTimeout(() => { for (const n in lanes) if (!lanes[n]) open(n); }, 900); // để trang hiện xong rồi mới dựng bảng tra
  return (job, args, step) => new Promise((ok) => {
    const name = job === 'short' ? 'short' : 'think', j = { ok, step, job, args };
    let lane = lanes[name] || open(name);
    if (name === 'short' && lane.w && Object.keys(lane.wait).length) { lane.w.terminate(); lane = open('short'); } // bỏ lượt tìm cho khối cũ
    if (!lane.w) return local(j);
    lane.wait[++lane.seq] = j; lane.w.postMessage({ id: lane.seq, job, args: { ...args, lang: LANG } });
  });
})();

/* ---------- Vẽ khối ----------
   Mọi yêu cầu vẽ trong cùng một khung hình được gộp lại thành một lần vẽ. */
const painters = new Map();
const ro = new ResizeObserver((list) => { for (const e of list) painters.get(e.target)?.(); });
function onSize(cv, draw) { painters.set(cv, draw); ro.observe(cv); draw(); }
const oncePerFrame = (fn) => { let on = false; return () => { if (on) return; on = true; requestAnimationFrame(() => { on = false; fn(); }); }; };
function paintCube(cv, state, opts) { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const ctx = fitCanvas(cv, w, h); if (opts.mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); } drawCube(ctx, w, h, state, { paper: paper(), ...opts }); }
const dimBy = (mask) => (mask ? (i) => mask[i] === '0' : null);
const dark = matchMedia('(prefers-color-scheme: dark)'), paper = () => ((document.documentElement.dataset.theme || (dark.matches ? 'dark' : 'light')) === 'dark' ? 30 : 245);
const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (2 - 2 * p) ** 3 / 2);

/* Kéo để xoay góc nhìn; thả tay thì khối trôi thêm một chút rồi dừng. */
function dragToTurn(cv, view, draw) {
  let last = null, v = [0, 0], run = 0;
  const move = (dx, dy) => { view.yaw += dx; view.pitch = Math.max(-80, Math.min(80, view.pitch + dy)); draw(); };
  cv.addEventListener('pointerdown', (e) => { cancelAnimationFrame(run); last = [e.clientX, e.clientY, e.timeStamp]; v = [0, 0]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => {
    if (!last) return; const dx = (e.clientX - last[0]) * 0.5, dy = (e.clientY - last[1]) * 0.5, dt = Math.max(1, e.timeStamp - last[2]);
    v = [v[0] * 0.6 + (dx / dt) * 6.4, v[1] * 0.6 + (dy / dt) * 6.4]; last = [e.clientX, e.clientY, e.timeStamp]; move(dx, dy);
  });
  cv.addEventListener('pointerup', (e) => { if (last && !CALM && e.timeStamp - last[2] < 60 && Math.hypot(...v) > 0.8) { const glide = () => { v = v.map((x) => x * 0.93); if (Math.hypot(...v) < 0.06) return; move(...v); run = requestAnimationFrame(glide); }; glide(); } last = null; });
  cv.addEventListener('pointercancel', () => (last = null));
  cv.addEventListener('dblclick', () => { cancelAnimationFrame(run); Object.assign(view, VIEW); draw(); });
  return () => cancelAnimationFrame(run);
}

/* ---------- Trình phát: giữ mọi trạng thái, tiến lùi từng bước ----------
   guard: theo dõi cách cầm khối. Bước xoay cả khối không nằm lẫn với bước xoay lớp: tới đó trình phát dừng lại,
   khối 3D tự xoay cho xem, và chỉ đi tiếp khi người dùng xác nhận đã cầm khối thật giống hình.
   Nhảy bước, lùi bước hay đổi cách giải mà cách cầm khác đi thì cũng hỏi như vậy. */
let grip = null; // cách người dùng đang cầm khối thật (màu mặt trên + màu mặt trước), null là chưa biết
class Player {
  constructor(cv, { drag = true, zoom = 1, view = { ...VIEW } } = {}) {
    this.cv = cv; this.view = view; this.zoom = zoom; this.states = [SOLVED]; this.masks = [null]; this.moves = []; this.i = 0; this.anim = null; this.playing = false; this.tilt = null; this.cue = 1; this.rock = 0;
    this.draw = oncePerFrame(() => this.paint());
    if (drag) this.halt = dragToTurn(cv, this.view, () => this.draw());
    onSize(cv, () => this.paint());
  }
  load(state, moves, { mask = null, idx = 0 } = {}) {
    this.stop(); this.anim = this.tilt = null; this.again = false; this.moves = moves; this.states = [state]; this.masks = [mask];
    for (const m of moves) { this.states.push(applyMove(this.states[this.states.length - 1], m)); this.masks.push(mask && applyMove(this.masks[this.masks.length - 1], m)); }
    this.i = Math.min(idx, moves.length); if (moves.length) this.face(); this.draw(); this.land();
  }
  changed() { this.onChange && this.onChange(this); }
  /* Sang bước i. Lớp giữa (M, E, S) kéo ô tâm đi theo dù tay vẫn cầm như cũ, nên màu tâm đang nhớ phải đổi theo. */
  at(i) { const a = Math.min(this.i, i), b = Math.max(this.i, i), sure = grip === Fix.gripOf(this.states[this.i]); this.i = i; if (this.guard && sure && !this.moves.slice(a, b).some(isRotation)) grip = Fix.gripOf(this.states[i]); }
  /* Vừa tới một bước: bỏ qua bước xoay cả khối rồi hỏi lại cách cầm nếu nó khác lúc trước. */
  land() {
    clearTimeout(this.idle); this.rock = 0; this.changed(); if (this.sliding) return;
    const i = this.i, had = this.tilt;
    if (this.guard) while (this.i < this.moves.length && isRotation(this.moves[this.i]) && !this.quiet?.()) this.i++;
    const ask = this.guard && this.i < this.moves.length && !this.loose?.() && Fix.gripOf(this.states[this.i]) !== grip;
    if (!ask) this.tilt = null; else if (!had || this.i !== i || had.at !== this.i) this.lean();
    if (this.i !== i || had !== this.tilt) this.changed();
    this.draw(); if (!this.tilt) this.hint();
  }
  /* Khối 3D xoay cả khối từ cách cầm cũ sang cách cầm mới. */
  lean() {
    this.stop(); const to = this.states[this.i], turns = grip ? turnsBetween(grip, to) : [], base = [applyAlg(to, invAlg(turns))]; for (const m of turns) base.push(applyMove(base[base.length - 1], m));
    const x = (this.tilt = { at: this.i, turns, base, k: 0, t: 0, ready: false }); this.face();
    const done = () => { x.k = turns.length; x.ready = true; this.draw(); this.changed(); };
    if (!turns.length) { setTimeout(() => this.tilt === x && done(), 500); return; }
    navigator.vibrate?.([40, 70, 40]); let t0 = 0; const WAIT = 650, RUN = CALM ? 1 : 950, REST = 200;
    const tick = (now) => {
      if (this.tilt !== x || x.ready) return; t0 ||= now; const lap = WAIT + RUN + REST, t = now - t0, k = Math.floor(t / lap);
      if (k >= turns.length) return done();
      x.k = k; x.t = ease(Math.max(0, Math.min(1, (t - k * lap - WAIT) / RUN))); this.paint(); requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  /* Người dùng xác nhận đã cầm khối thật giống hình. */
  held() { const x = this.tilt; if (!x?.ready) return; grip = Fix.gripOf(this.states[this.i]); this.tilt = null; const go = this.again; this.again = false; if (this.onHeld?.()) return; this.land(); if (go) this.play(); }
  /* Mũi tên hiện dần; để yên một lúc thì lớp sắp xoay nhích thử vài lần theo đúng chiều. */
  hint() {
    const m = this.moves[this.i], key = (this.hinted = {}), live = () => this.hinted === key && !this.anim && !this.tilt && !this.playing; if (!m || this.quiet?.()) return;
    if (CALM) { this.cue = 1; return; }
    const run = (ms, put, end) => { let t0 = 0; const tick = (now) => { if (!live()) return; t0 ||= now; const p = Math.min(1, (now - t0) / ms); put(p); this.paint(); p < 1 ? requestAnimationFrame(tick) : end?.(); }; requestAnimationFrame(tick); };
    let left = 3; const nudge = () => { if (!live() || document.hidden || !this.cv.offsetParent) return; run(1100, (p) => (this.rock = p < 1 ? 0.2 * Math.sin(Math.PI * p) ** 2 : 0), () => { if (--left) this.idle = setTimeout(nudge, 2600); }); };
    const from = this.cue; run(from < 1 ? 220 : 1, (p) => (this.cue = from + (1 - from) * p), () => { this.idle = setTimeout(nudge, 1500); });
  }
  /* Đưa góc nhìn về đúng hướng người dùng đang cầm khối. */
  off() { const v = this.view, y = ((((v.yaw - VIEW.yaw + 180) % 360) + 360) % 360) - 180; return [y, v.pitch - VIEW.pitch]; }
  face() {
    const [y, p] = this.off(), v = this.view; if (Math.abs(y) + Math.abs(p) < 0.5) return; this.halt?.(); if (CALM) { Object.assign(v, VIEW); return this.draw(); }
    let t0 = 0, last = null; const tick = (now) => { t0 ||= now; const q = Math.min(1, (now - t0) / 380), e = 1 - ease(q); if (last && (v.yaw !== last[0] || v.pitch !== last[1])) return; v.yaw = VIEW.yaw + y * e; v.pitch = VIEW.pitch + p * e; last = [v.yaw, v.pitch]; this.draw(); if (q < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  paint() {
    const x = this.tilt, [dy, dp] = this.off(), away = Math.abs(dy) + Math.abs(dp) > 14; if (this.away !== away) { this.away = away; this.onAway?.(away); }
    if (x) { const k = Math.min(x.k, x.turns.length), on = k < x.turns.length; this.ghosted = false; return paintCube(this.cv, x.base[k], { ...this.view, zoom: this.zoom * 0.9, turn: on && { move: x.turns[k], t: x.t }, arrow: on && x.turns[k], names: !on && { 4: tr('TRÊN'), 22: tr('TRƯỚC') } }); }
    const a = this.anim, k = a ? a.k : this.i;
    const mark = this.marks?.(k), ghost = this.canGhost && (store.ghost || this.needGhost?.() || (mark && !a && !this.playing && this.hidden(mark)));
    const arrow = !a && !this.playing && !this.quiet?.() && this.moves[k], cue = a ? (this.playing ? Math.min(1, 4 * a.t, 4 * (1 - a.t)) : 1 - a.t) : arrow ? this.cue : 0;
    this.ghosted = ghost; paintCube(this.cv, this.states[k], { ...this.view, zoom: this.zoom * (ghost ? 0.72 : 0.94), dim: dimBy(this.masks[k]), mark, ghost, cue, turn: a ? { move: this.moves[k], t: a.t } : arrow && this.rock ? { move: arrow, t: this.rock } : null, arrow });
  }
  /* Viên được đánh dấu có nằm khuất hẳn phía sau không? Nếu có thì hiện luôn các mặt khuất. */
  hidden(mark) {
    const y = (this.view.yaw * Math.PI) / 180, p = (this.view.pitch * Math.PI) / 180, cam3 = [-Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
    return (this.watch || [PINK]).some((c) => { const on = FACELETS.filter((_, i) => mark(i) === c); return on.length > 0 && !on.some((f) => f.n[0] * cam3[0] + f.n[1] * cam3[1] + f.n[2] * cam3[2] > 0.15); });
  }
  /* Bấm (không kéo) vào một ô thì gọi onPick với số thứ tự của ô. */
  pickable(onPick) {
    let at = null; const cv = this.cv;
    cv.addEventListener('pointerdown', (e) => (at = [e.clientX, e.clientY]));
    cv.addEventListener('pointerup', (e) => { if (!at || Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 7) return; const r = cv.getBoundingClientRect(), i = hitCube(r.width, r.height, { ...this.view, zoom: this.zoom * (this.ghosted ? 0.72 : 0.94), ghost: this.ghosted }, e.clientX - r.left, e.clientY - r.top); if (i >= 0) onPick(i); });
  }
  /* Bước xoay lớp gần nhất phía trước bước i, -1 nếu không có. */
  before(i) { let k = i - 1; while (this.guard && k >= 0 && isRotation(this.moves[k])) k--; return k; }
  step(d) {
    if (this.anim) this.finish();
    if (this.tilt && d > 0) return Promise.resolve(false); // phải xác nhận cách cầm trước
    const k = d > 0 ? this.i : this.before(this.i);
    if (k < 0 || k >= this.moves.length) return Promise.resolve(false);
    if (d < 0 && (this.tilt || k !== this.i - 1)) { this.go(k); return Promise.resolve(true); } // lùi qua lần xoay cả khối
    this.at(this.i + d); this.face(); this.rock = 0; clearTimeout(this.idle);
    const half = this.moves[k].endsWith('2') ? 1.35 : 1, dur = CALM ? 0 : (half * 620) / store.rate;
    return new Promise((ok) => {
      const a = (this.anim = { k, t: d > 0 ? 0 : 1, ok, d }); let t0 = 0; this.changed();
      const tick = (now) => {
        if (this.anim !== a) return; t0 ||= now;
        const p = dur ? Math.min(1, (now - t0) / dur) : 1; a.t = d > 0 ? ease(p) : 1 - ease(p);
        if (p >= 1) this.finish(); else { this.paint(); requestAnimationFrame(tick); }
      };
      requestAnimationFrame(tick);
    });
  }
  finish() { const a = this.anim; this.anim = null; this.cue = a.d > 0 && !CALM ? 0 : 1; a.ok(true); this.land(); }
  /* asIs: khối thật vốn đã ở bước i, không phải vừa được xoay tới đó. */
  go(i, asIs) { this.stop(); if (this.anim) { const a = this.anim; this.anim = null; a.ok(true); } const k = Math.max(0, Math.min(this.moves.length, i)); if (asIs) this.i = k; else this.at(k); this.cue = 1; if (!this.sliding) this.face(); this.draw(); this.land(); }
  /* Kéo thanh trượt: chỉ xem lướt, thả tay mới hỏi cách cầm. */
  slide(i, end) { this.sliding = !end; if (!end) this.tilt = null; this.go(i); }
  async play() {
    if (this.playing) return this.stop();
    if (this.tilt) return;
    if (this.i >= this.moves.length) { this.go(0); if (this.tilt) { this.again = true; return; } }
    const until = this.stopAt && this.stopAt() > this.i ? this.stopAt() : this.moves.length;
    const run = (this.run = {}); this.playing = true; this.changed();
    while (this.run === run && this.i < until) { await this.step(1); if (this.run !== run) { if (this.tilt) this.again = this.i < until; return; } await new Promise((r) => setTimeout(r, 240 / store.rate)); }
    if (this.run === run) this.stop();
  }
  stop() { this.run = null; if (this.playing) { this.playing = false; this.cue = 1; this.draw(); this.changed(); if (!this.anim && !this.tilt) this.hint(); } }
}
/* Các lần xoay cả khối đưa cách cầm g (hai màu) thành cách cầm của khối s. */
const HOLDS = {}; for (const p of ['', 'x', "x'", 'x2', 'z', "z'"]) for (const y of ['', 'y', "y'", 'y2']) { const s = applyAlg(SOLVED, `${p} ${y}`); HOLDS[Fix.gripOf(s)] ||= s; }
const turnsBetween = (g, s) => parseAlg(Wish.hold(HOLDS[g], s));
/* Nói bằng màu: mặt nào đi về đâu. g là cách cầm trước khi xoay. */
function tellTurn(turns, g) {
  if (turns.length !== 1) { const t = applyAlg(HOLDS[g], turns); return tt`Mặt ${COLOR[t[4]]} ở trên, mặt ${COLOR[t[22]]} ở phía trước.`; }
  const s = HOLDS[g], c = (f) => COLOR[s[FACES.indexOf(f) * 9 + 4]];
  return { y: () => tt`Đưa mặt ${c('R')} từ bên phải ra phía trước.`, "y'": () => tt`Đưa mặt ${c('L')} từ bên trái ra phía trước.`, y2: () => tt`Quay mặt ${c('B')} từ phía sau ra phía trước.`,
    x: () => tt`Lật mặt ${c('F')} từ phía trước lên trên.`, "x'": () => tt`Lật mặt ${c('U')} từ trên xuống phía trước.`, x2: () => tt`Lật úp khối: mặt ${c('D')} lên trên, mặt ${c('B')} ra trước.`,
    z: () => tt`Nghiêng khối cho mặt ${c('L')} từ bên trái lên trên.`, "z'": () => tt`Nghiêng khối cho mặt ${c('R')} từ bên phải lên trên.`, z2: () => tt`Lật úp khối: mặt ${c('D')} lên trên, mặt ${c('F')} vẫn ở trước.` }[turns[0]]();
}
/* Số thứ tự chỉ tính những lần xoay lớp. */
const stepNo = (p, k = p.i) => tt`Bước ${Fix.layers(p.moves.slice(0, k)) + 1}/${Fix.layers(p.moves)}`;

/* ---------- Sân khấu 3D và thanh điều khiển ----------
   Thanh điều khiển có ba dáng: run (nút phát), end (đi tiếp, vẫn lùi lại được), ask (chỉ một nút chính). */
const ICON = {
  prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', play: '<path d="M8.500 5.500v13l10.500-6.500z" fill="currentColor"/>', pause: '<path d="M8.500 6v12M15.500 6v12" stroke-width="3.400"/>',
  hide: '<path d="M10 6.500l6 3.200v6.800L10 20l-6-3.500V9.700zM4 9.700l6 3.300 6-3.300M10 13v7"/><path d="M14 3.500l6 3.200v6.300" stroke-dasharray="1.500 2.800"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${ICON[n]}</svg>`;
const RATES = [0.5, 1, 1.5, 2];
const small = matchMedia('(max-width: 900px)');
const dockSize = new ResizeObserver(() => fitDock());
function fitDock() { const d = [...document.querySelectorAll('.dock')].find((x) => x.offsetHeight); document.body.style.setProperty('--dock', d && small.matches ? d.offsetHeight + 'px' : '0px'); }
function buildStage(host, id, view) {
  host.innerHTML = `<div class="cv"><canvas id="${id}Cv" aria-label="Khối 3D, kéo để xoay góc nhìn"></canvas><div class="grip" id="${id}Grip" hidden><span>Trên <i></i></span><span>Trước <i></i></span></div><button class="face0" id="${id}Face" hidden>Về góc đang cầm</button></div>
    <div><div class="now" id="${id}Now" aria-live="polite"><b id="${id}M"></b><span><span id="${id}D"></span><small id="${id}N"></small></span></div><div class="algline" id="${id}A"></div></div>
    <div class="dock" id="${id}Dock" hidden><input type="range" class="scrub" id="${id}Bar" min="0" value="0" aria-label="Bước đang xem"><div class="ctl"><button class="ib speed" id="${id}Rate" aria-label="Tốc độ" title="Tốc độ"></button><button class="ib pv" id="${id}Prev" aria-label="Lùi một bước" title="Lùi một bước">${icon('prev')}</button><button class="ib play" id="${id}Play"></button><button class="ib next" id="${id}Next" aria-label="Tiến một bước" title="Tiến một bước">${icon('next')}</button><button class="ib hide" id="${id}Ghost" aria-label="Hiện mặt khuất" title="Hiện mặt khuất">${icon('hide')}</button><button class="btn big" id="${id}Go"></button></div><button class="txt alt" id="${id}Alt" hidden></button></div>`;
  const p = new Player($(id + 'Cv'), { view }), dock = $(id + 'Dock'); p.canGhost = true; dockSize.observe(dock);
  $(id + 'Face').onclick = () => p.face(); p.onAway = (on) => ($(id + 'Face').hidden = !on);
  $(id + 'Prev').onclick = () => { p.stop(); p.step(-1); }; $(id + 'Next').onclick = () => { p.stop(); p.step(1); };
  $(id + 'Play').onclick = () => p.play(); $(id + 'Bar').oninput = (e) => p.slide(+e.target.value); $(id + 'Bar').onchange = (e) => p.slide(+e.target.value, true);
  $(id + 'Rate').onclick = () => { store.rate = RATES[(RATES.indexOf(store.rate) + 1) % RATES.length]; save(); p.changed(); };
  $(id + 'Ghost').onclick = () => { store.ghost = !store.ghost; save(); p.changed(); p.draw(); };
  /* kind: 'run' | 'end' | 'ask' | '' (ẩn); go và alt: [chữ, việc, nút xám] */
  p.dock = (kind, go, alt) => {
    const x = p.tilt; host.classList.toggle('tilt', !!x); if (x) { kind = 'ask'; go = [x.turns.length ? tt`Đã xoay, giống hình rồi` : tt`Đã cầm giống hình`, () => p.held()]; alt = x.turns.length ? [tt`Xem lại cách xoay`, () => p.lean()] : null; }
    const held = dock.contains(document.activeElement); dock.hidden = !kind; dock.className = 'dock ' + kind;
    for (const [b, x] of [[$(id + 'Go'), kind === 'run' ? null : go], [$(id + 'Alt'), alt]]) { b.hidden = !x; if (x) { b.textContent = x[0]; b.onclick = x[1]; } }
    $(id + 'Go').classList.toggle('soft', !!go?.[2]); if (x) { $(id + 'Go').disabled = !x.ready; $(id + 'Alt').disabled = !x.ready; dock.dataset.tilt = 1; } else if (dock.dataset.tilt) { delete dock.dataset.tilt; $(id + 'Go').disabled = $(id + 'Alt').disabled = false; } if (held && kind && !document.activeElement?.offsetHeight) (go ? $(id + 'Go') : $(id + 'Play')).focus({ preventScroll: true });
  };
  p.ui = (note, title) => {
    const x = p.tilt, chip = $(id + 'Grip'), st = p.states[p.i]; chip.hidden = !p.guard || !p.moves.length; if (!chip.hidden) { const [a, b] = chip.querySelectorAll('i'); a.style.background = PAINT[st[4]]; b.style.background = PAINT[st[22]]; chip.setAttribute('aria-label', tt`Mặt ${COLOR[st[4]]} ở trên, mặt ${COLOR[st[22]]} ở phía trước`); }
    if (x) { title = x.turns.length ? tt`Xoay cả khối` : tt`Cầm khối giống hình`; note = x.turns.length ? tellTurn(x.turns, grip) + ' ' + tt`Không vặn lớp nào.` : tt`Mặt ${COLOR[st[4]]} ở trên, mặt ${COLOR[st[22]]} ở phía trước.`; }
    const m = p.moves[p.i], end = p.i >= p.moves.length, solo = end || !!title;
    $(id + 'M').textContent = solo ? '' : m; $(id + 'M').hidden = solo; $(id + 'Now').classList.toggle('solo', solo);
    $(id + 'D').textContent = title ? title : end ? tr(p.moves.length ? p.endText || 'Xong' : p.idleText || '') : describeMove(m);
    $(id + 'N').textContent = note || '';
    const bar = $(id + 'Bar'); bar.max = p.moves.length; bar.value = p.i; bar.style.setProperty('--p', p.moves.length ? `${(p.i / p.moves.length) * 100}%` : '0%');
    $(id + 'Play').innerHTML = icon(p.playing ? 'pause' : 'play'); $(id + 'Play').setAttribute('aria-label', p.playing ? tr('Dừng') : tr('Phát'));
    $(id + 'Rate').textContent = `${store.rate}×`; $(id + 'Ghost').setAttribute('aria-pressed', store.ghost);
    $(id + 'Prev').disabled = p.before(p.i) < 0; $(id + 'Next').disabled = end;
  };
  return p;
}
/* Đưa ảnh của bước đang xem vào giữa dải ảnh. */
function follow(b) { const s = b.parentElement, max = s.scrollWidth - s.clientWidth; if (max > 4) s.scrollTo({ left: b.offsetLeft - s.offsetLeft - (s.clientWidth - b.offsetWidth) / 2, behavior: CALM ? 'auto' : 'smooth' }); }
/* Ảnh nhỏ chỉ được vẽ khi sắp cuộn tới, để trang dài vẫn mở ngay. */
const drawLater = new Map();
const later = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { later.unobserve(e.target); drawLater.get(e.target)?.(); drawLater.delete(e.target); } }, { rootMargin: '400px' });
const lazy = (cv, draw) => { drawLater.set(cv, draw); later.observe(cv); return cv; };

/* ====================================================================
   Trang đầu
   ==================================================================== */
const hero = new Player($('heroCv'), { zoom: 1.02 });
async function heroLoop() {
  if (hero.busy) return; hero.busy = true;
  while (!$('v-home').hidden) {
    const a = randomScramble(7); hero.load(SOLVED, [...a, ...invAlg(a)], { idx: CALM ? 5 : 0 });
    if (CALM) break;
    hero.playing = true;
    for (let i = 0; i < 14 && !$('v-home').hidden; i++) { if (i === 7) await new Promise((r) => setTimeout(r, 700)); await hero.step(1); await new Promise((r) => setTimeout(r, 140)); }
    await new Promise((r) => setTimeout(r, 1800));
  }
  hero.busy = false;
}
function showHome() {
  const s = store.mode === 'wish' ? store.wish?.cube : store.cube, left = !!s && !isSolved(s);
  $('resume').hidden = !left; heroLoop();
}
$('goScan').onclick = () => newScan();
$('goEdit').onclick = () => { setNet(store.cube || SOLVED); go('mau'); };
$('goRandom').onclick = () => openCube(randomState());
$('resume').onclick = () => go(store.mode === 'wish' ? 'chuyen-o' : 'loi-giai');
const newScan = () => { startScan(); go('quet'); };

/* ====================================================================
   Quét camera
   Mỗi mặt cách mặt trước đúng một lần xoay cả khối, nên chỉ cần một mũi tên cho mỗi lượt.
   ==================================================================== */
const FONT = 'system-ui,-apple-system,sans-serif';
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const ORDER = [
  { f: 'F', turn: '', text: 'Cầm khối cho mặt trắng ở trên, đưa mặt xanh lá về phía camera.' },
  { f: 'R', turn: 'y', text: 'Xoay ngang cả khối một phần tư vòng theo mũi tên. Mặt trắng vẫn ở trên.' },
  { f: 'B', turn: 'y', text: 'Xoay ngang tiếp một phần tư vòng, cùng chiều vừa rồi. Mặt trắng vẫn ở trên.' },
  { f: 'L', turn: 'y', text: 'Xoay ngang thêm một phần tư vòng nữa, vẫn cùng chiều đó.' },
  { f: 'U', turn: "x'", text: 'Gập khối về phía camera theo mũi tên: mặt trắng đang ở trên đổ xuống trước camera.' },
  { f: 'D', turn: 'x2', text: 'Lật khối nửa vòng theo mũi tên, vẫn theo chiều dọc, đến khi thấy mặt vàng.' },
];
{ // cách cầm ở mỗi lượt: ô thứ j trước camera là ô nào của khối
  let ids = FACELETS.map((_, i) => i), grip = '';
  for (const o of ORDER) {
    if (o.turn) { const p = moveInfo(o.turn).perm, next = []; ids.forEach((v, i) => (next[p[i]] = v)); ids = next; grip += ' ' + o.turn; }
    o.cells = ids.slice(18, 27); o.top = FACES[Math.floor(ids[4] / 9)]; o.grip = grip;
  }
}
const CUBE_TURNS = ['y', "y'", 'x', "x'", 'y2', 'x2'];
const gripKey = (g) => applyAlg(SOLVED, g);
/* Một lần xoay đưa cách cầm a về cách cầm b, nếu có. */
const turnTo = (a, b) => CUBE_TURNS.find((t) => gripKey(`${a} ${t}`) === gripKey(b)) || '';
const cam = { shots: {}, at: 0, from: -1, stream: null, video: null, photo: null, pan: { x: 0, y: 0, z: 1 }, facing: 'environment', mirror: false, still: 0, prev: '', raf: 0, last: 0, cells: null, wrong: '', wrongN: 0, doneAt: 0 };
const GRID = 0.74; // khung 3x3 chiếm bao nhiêu của khung ngắm
const probe = el('canvas', { width: 240, height: 240 });
const probeCtx = probe.getContext('2d', { willReadFrequently: true });
const mirrored = () => cam.mirror && !!cam.video && !cam.photo;
const setMirror = (on) => { cam.mirror = on; cam.video?.classList.toggle('mir', on); };

function startScan() { cam.shots = {}; cam.at = 0; cam.from = -1; cam.photo = null; cam.still = 0; showStep(); }
function showStep() {
  const o = ORDER[cam.at], from = ORDER[cam.from], turn = from ? turnTo(from.grip, o.grip) : '';
  cam.turn = turn; cam.wrong = ''; cam.wrongN = 0;
  $('holdT').textContent = from && from !== o ? tt`Xoay sang mặt ${COLOR[o.f]}` : tt`Mặt ${COLOR[o.f]}`;
  $('holdP').textContent = turn === o.turn || !from ? tr(o.text) : tt`Đưa mặt ${COLOR[o.f]} về phía camera, mặt ${COLOR[o.top]} ở trên.`;
  setGuide(from && turn ? from.grip : o.grip, turn, o.f);
  $('shots').replaceChildren(...ORDER.map((x, i) => {
    const cv = el('canvas', { width: 108, height: 108 }), c = cv.getContext('2d'), s = cam.shots[x.f], box = (X, Y, w, r) => { c.beginPath(); c.roundRect ? c.roundRect(X, Y, w, w, r) : c.rect(X, Y, w, w); c.fill(); };
    c.fillStyle = BODY; box(0, 0, 108, 22);
    for (let k = 0; k < 9; k++) { c.fillStyle = s ? `rgb(${s[x.cells[k] % 9].map(Math.round).join()})` : k === 4 ? PAINT[x.f] : '#3a3a3e'; box(10 + (k % 3) * 30, 10 + Math.floor(k / 3) * 30, 27, 7); }
    const b = el('button', { onclick: () => { cam.at = i; cam.still = 0; delete cam.shots[x.f]; showStep(); } }, cv);
    b.setAttribute('aria-current', i === cam.at); b.setAttribute('aria-label', tt`Mặt ${COLOR[x.f]}${s ? tt`, đã chụp, bấm để chụp lại` : tt`, chưa chụp`}`); return b;
  }));
}
/* Khối mẫu lặp lại động tác xoay: đứng yên kèm mũi tên, xoay, rồi dừng ở mặt cần quét. Chỉ vẽ lại khi hình đổi. */
const guide = { state: SOLVED, turn: '', raf: 0 };
function setGuide(grip, turn, face) {
  Object.assign(guide, { state: applyAlg(SOLVED, grip), mask: applyAlg(FOCUS.centers, grip), turn, face, t0: performance.now(), shown: '' });
  cancelAnimationFrame(guide.raf); guideTick(performance.now());
}
function guideTick(now) {
  if ($('v-scan').hidden) return;
  const t = guide.turn && !CALM ? (now - guide.t0) % 3200 : 0, go = guide.turn && t > 900, p = go ? Math.min(1, (t - 900) / 1100) : 0, key = `${p}${mirrored()}${$('holdCv').clientWidth}`;
  if (key !== guide.shown) { guide.shown = key; paintCube($('holdCv'), guide.state, { yaw: -24, pitch: 24, dim: dimBy(guide.mask), shadow: false, zoom: 0.94, mirror: mirrored(), mark: guide.turn ? (i) => (i % 9 === 4 && guide.state[i] === guide.face ? PINK : null) : null, turn: go && { move: guide.turn, t: ease(p) }, arrow: !go && guide.turn }); }
  if (guide.turn && !CALM) guide.raf = requestAnimationFrame(guideTick);
}
async function camStart() {
  camStop();
  if (!navigator.mediaDevices?.getUserMedia) return camFail(tt`Trình duyệt chỉ cho dùng camera khi mở trang qua https, localhost hoặc tệp trên máy tính. Bạn vẫn có thể chụp ảnh từng mặt.`);
  $('gateMsg').textContent = tt`Đang mở camera. Hãy chọn Cho phép nếu trình duyệt hỏi.`;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: cam.facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    if ($('v-scan').hidden) { stream.getTracks().forEach((t) => t.stop()); return; }
    const v = el('video', { playsInline: true, muted: true, srcObject: stream }); v.setAttribute('playsinline', ''); v.className = 'live'; $('finder').prepend(v); await v.play(); // trình duyệt tự vẽ hình camera, canvas chỉ vẽ khung ngắm đè lên
    cam.stream = stream; cam.video = v; cam.photo = null; $('gate').hidden = true; $('photoTools').hidden = true;
    setMirror(stream.getVideoTracks()[0].getSettings().facingMode !== 'environment'); showStep();
    const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'); $('flip').disabled = cams.length < 2;
    loop();
  } catch (e) {
    camFail(e.name === 'NotFoundError' ? tt`Không tìm thấy camera trên máy này. Bạn có thể dùng ảnh chụp từng mặt.` : e.name === 'NotReadableError' ? tt`Camera đang được ứng dụng khác sử dụng. Đóng ứng dụng đó rồi thử lại.` : tt`Camera chưa được cấp quyền ở đây. Hãy cho phép trong cài đặt trình duyệt, hoặc dùng ảnh chụp từng mặt.`);
  }
}
function camFail(msg) { $('gateMsg').textContent = msg; $('gate').hidden = false; $('camOn').textContent = tt`Thử lại camera`; }
function camStop() { cancelAnimationFrame(cam.raf); cam.stream?.getTracks().forEach((t) => t.stop()); cam.video?.remove(); cam.stream = cam.video = null; }

/* Vùng vuông trên ảnh gốc đang nằm trong khung ngắm */
function crop() {
  const s = cam.photo || cam.video; if (!s) return null;
  const w = s.videoWidth || s.width, h = s.videoHeight || s.height; if (!w) return null;
  const side = Math.min(w, h) / (cam.photo ? cam.pan.z : 1);
  const lim = (v, m) => Math.max(side * 0.2 - side / 2, Math.min(m - side * 0.2 + side / 2, v));
  const cx = lim(w / 2 + (cam.photo ? cam.pan.x : 0), w), cy = lim(h / 2 + (cam.photo ? cam.pan.y : 0), h);
  return { s, w, h, x: cx - side / 2, y: cy - side / 2, side };
}
/* Vẽ phần vuông (x, y, side) của ảnh gốc vào ô n x n; phần nằm ngoài ảnh để trống. */
const drawPart = (ctx, c, x, y, side, n) => { const k = n / side; ctx.drawImage(c.s, -x * k, -y * k, c.w * k, c.h * k); };
function readCells() {
  const c = crop(); if (!c) return null;
  const g = c.side * GRID, o = (c.side - g) / 2;
  probeCtx.fillStyle = '#000'; probeCtx.fillRect(0, 0, 240, 240); drawPart(probeCtx, c, c.x + o, c.y + o, g, 240);
  return Scan.sample(probeCtx.getImageData(0, 0, 240, 240));
}
/* Khi mặt trắng hoặc vàng chưa quét, mượn ô nhạt màu nhất đã thấy làm chuẩn trắng để đèn ấm không gây nhầm. */
const refsNow = () => {
  const r = {}; for (const f in cam.shots) r[f] = cam.shots[f][4];
  if (!r.U) { let best = 34; for (const f in cam.shots) for (const c of cam.shots[f]) { const p = Scan.lab(c), ch = Math.hypot(p[1], p[2]) * 75 / (p[0] + 20); if (ch < best) { best = ch; r.U = c; } } }
  return r;
};
/* Đọc màu khoảng 20 lần mỗi giây; giữa các lần đọc chỉ vẽ lại mũi tên cho mượt. */
function loop(now = 0) {
  cam.raf = requestAnimationFrame(loop);
  if (now - cam.last < 45) { if (cam.arrow) drawOverlay(now); return; } cam.last = now;
  drawFinder(now); if (cam.video && store.auto) autoShoot();
}
/* Ô tâm trước camera thuộc mặt nào. Màu tâm là manh mối chính, nhưng tâm trắng hay có logo che gần hết,
   nên còn dựa vào 8 ô xung quanh (mặt đã chụp thì nhận ra được) và phép loại trừ. guessed = suy ra chứ không đọc được màu trắng. */
function whichFace() {
  const c = cam.cells[4], g = cam.seen[4], outer = cam.cells.map((x) => x.rgb), old = ORDER.find((x) => cam.shots[x.f] && Scan.sameFace(outer, cam.shots[x.f]));
  if (old) return { f: old.f };
  const want = ORDER[cam.at].f === 'U' && !cam.shots.U;
  if (want && cam.shots[g]) { // tâm trùng màu một mặt đã chụp mà 8 ô xung quanh khác hẳn: là mặt trắng bị logo che kín
    const refs = refsNow(), now = cam.seen, differs = (shot) => { const s = shot.map((x) => Scan.guess(x, refs)); return [0, 1, 2, 3].every((n) => rotFace9(s, n).filter((v, i) => i !== 4 && v !== now[i]).length > 2); };
    if (Object.values(cam.shots).every(differs)) return { f: 'U', guessed: true };
  }
  const logo = c.noisy > 0.1 || (c.pale > 0.08 && c.pale < 0.8);
  if (g === 'U' || cam.shots.U || !logo) return { f: g };
  if (g === 'D' && c.noisy < 0.3 && c.pale < 0.2) return { f: g };
  if (c.pale > (want ? 0.12 : 0.3) || (cam.shots[g] && (want || c.noisy > 0.3))) return { f: 'U', guessed: true };
  return { f: g };
}
const TWINS = { R: 'L', L: 'R', U: 'D', D: 'U' }; // cặp màu dễ lẫn dưới đèn ấm
/* So màu tâm đang thấy với mặt cần quét để biết người dùng xoay đúng, chưa xoay hay xoay nhầm. */
function judge() {
  const o = ORDER[cam.at], from = ORDER[cam.from], c = cam.seen[4];
  if (c === o.f) { cam.wrong = ''; cam.wrongN = 0; return { ok: true, msg: cam.still > 3 ? tt`Giữ yên` : tt`Đúng mặt rồi, đưa 9 ô vào khung` }; }
  if (from && c === from.f) { cam.wrong = ''; cam.wrongN = 0; return { turn: cam.turn, msg: cam.turn ? tt`Xoay cả khối theo mũi tên đến khi thấy mặt ${COLOR[o.f]}` : tt`Đưa mặt ${COLOR[o.f]} về phía camera` }; }
  cam.wrongN = cam.wrong === c ? cam.wrongN + 1 : 0; cam.wrong = c;
  if (cam.wrongN < 12) return { turn: cam.turn, msg: cam.turn ? tt`Xoay cả khối theo mũi tên đến khi thấy mặt ${COLOR[o.f]}` : tt`Đưa mặt ${COLOR[o.f]} về phía camera` };
  if (TWINS[o.f] === c) return { msg: tt`Máy đọc tâm là màu ${COLOR[c]}. Nếu đây đúng là mặt ${COLOR[o.f]}, hãy bấm Chụp mặt này` };
  const wrongTurn = from && CUBE_TURNS.find((t) => gripKey(`${from.grip} ${t}`)[22] === c), back = wrongTurn && turnTo(`${from.grip} ${wrongTurn}`, o.grip);
  return { bad: true, turn: back || '', msg: back ? tt`Đây là mặt ${COLOR[c]}. Xoay theo mũi tên để về mặt ${COLOR[o.f]}` : tt`Đây là mặt ${COLOR[c]}. Cần mặt ${COLOR[o.f]}, với mặt ${COLOR[o.top]} ở trên` };
}
/* Mũi tên lớn vẽ đè lên hình camera, cùng chiều với hình người dùng đang thấy. */
function drawTurnArrow(ctx, n, turn, now, mir) {
  const dir = { y: [-1, 0], x: [0, -1] }[turn[0]], back = turn.endsWith("'") ? -1 : 1, flip = mir && turn[0] === 'y' ? -1 : 1;
  const dx = dir[0] * back * flip, dy = dir[1] * back, half = turn.endsWith('2'), slide = CALM ? 0 : Math.sin((now / 1500) * 2 * Math.PI) * n * 0.035;
  ctx.save(); ctx.translate(n / 2 + dx * slide, n / 2 + dy * slide); ctx.rotate(Math.atan2(dy, dx));
  const L = n * 0.27, w = n * 0.045, h = n * 0.115;
  ctx.beginPath(); ctx.moveTo(-L, -w); ctx.lineTo(L - h, -w); ctx.lineTo(L - h, -h); ctx.lineTo(L, 0); ctx.lineTo(L - h, h); ctx.lineTo(L - h, w); ctx.lineTo(-L, w); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = n * 0.032; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.lineWidth = n * 0.008; ctx.strokeStyle = ctx.fillStyle = `rgb(${WHOLE})`; ctx.stroke(); ctx.fill();
  if (half) { ctx.rotate(-Math.atan2(dy, dx)); ctx.fillStyle = '#1d1d1f'; ctx.font = `600 ${n * 0.046}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (dy) { ctx.rotate(-Math.PI / 2); } ctx.fillText(tt`Nửa vòng`, dy ? -dy * -n * 0.03 : 0, 0); }
  ctx.restore();
}
/* Đọc chín ô đang thấy, rồi quyết định lời nhắc và mũi tên. */
function drawFinder(now = 0) {
  if (!crop()) return;
  cam.cells = readCells(); const refs = refsNow();
  cam.seen = cam.cells.map((x) => Scan.guess(x.rgb, refs));
  const who = whichFace(); cam.seen[4] = who.f; cam.guessed = !!who.guessed;
  const just = now && now - cam.doneAt < 900 && cam.from >= 0, j = cam.photo ? { ok: true, msg: tt`Kéo ảnh cho 9 ô vào khung rồi bấm Chụp mặt này` } : judge();
  cam.arrow = !just && j.turn; cam.dots = !j.turn; drawOverlay(now);
  const msg = just ? tt`Đã chụp mặt ${COLOR[ORDER[cam.from].f]}` : j.msg, box = $('finderMsg');
  if (box.textContent !== msg) box.textContent = msg; box.classList.toggle('warn', !!j.bad && !just); box.hidden = false;
}
function drawOverlay(now) {
  const cv = $('finderCv'), n = cv.clientWidth, c = crop(); if (!n || !c) return;
  const ctx = fitCanvas(cv, n, n), mir = mirrored(), o = ORDER[cam.at], g = n * GRID, m = (n - g) / 2, k = g / 3, rr = (x, y, w, h, r) => (ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h));
  if (cam.photo) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, n, n); drawPart(ctx, c, c.x, c.y, c.side, n); }
  ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.beginPath(); ctx.rect(0, 0, n, n); rr(m - 6, m - 6, g + 12, g + 12, 22); ctx.fill('evenodd');
  ctx.lineWidth = 2; ctx.strokeStyle = cam.dots ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.4)';
  for (let i = 0; i < 9; i++) {
    const col = mir ? 2 - (i % 3) : i % 3, x = m + col * k, y = m + Math.floor(i / 3) * k; ctx.beginPath(); rr(x + 5, y + 5, k - 10, k - 10, k * 0.14); ctx.stroke();
    if (cam.dots) { ctx.save(); ctx.fillStyle = PAINT[cam.seen[i]]; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.beginPath(); ctx.arc(x + k / 2, y + k / 2, Math.max(8, k * 0.11), 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }
  }
  // mặt nào phải ở phía trên
  const fs = Math.max(13, m * 0.27), t = tt`Phía trên: mặt ${COLOR[o.top]}`; ctx.font = `600 ${fs}px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; const w = ctx.measureText(t).width + fs * 2.6, x0 = (n - w) / 2, h = fs * 1.9, y0 = m * 0.47 - h / 2;
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.beginPath(); rr(x0, y0, w, h, h / 2); ctx.fill(); ctx.fillStyle = PAINT[o.top]; ctx.beginPath(); ctx.arc(x0 + fs * 1.05, y0 + h / 2, fs * 0.42, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(t, x0 + fs * 1.8, y0 + h / 2 + 0.5);
  if (cam.arrow) drawTurnArrow(ctx, n, cam.arrow, now, mir);
}
function autoShoot() {
  const o = ORDER[cam.at], key = cam.seen.join('');
  const plain = new Set(cam.seen).size === 1; // mặt một màu: đợi lâu hơn để không chụp nhầm bức tường; mặt trắng trơn thì để người dùng tự bấm
  const good = cam.seen[4] === o.f && !cam.shots[o.f] && cam.cells.every((x, i) => i === 4 || x.noisy < 0.12) && !(plain && o.f === 'U' && cam.cells[4].noisy < 0.1);
  cam.still = good && key === cam.prev ? cam.still + 1 : 0; cam.prev = key;
  if (cam.still >= (plain ? 34 : cam.guessed ? 22 : 14)) shoot();
}
function shoot() {
  const cells = readCells(); if (!cells) return toast(tt`Hãy bật camera hoặc chọn ảnh trước.`);
  const o = ORDER[cam.at], face = []; cells.forEach((c, j) => (face[o.cells[j] % 9] = c.rgb));
  if (o.f === 'U') { const refs = refsNow(); if (Scan.guess(face[4], refs) !== 'U') face[4] = refs.U || [222, 224, 222]; } // logo che hết ô tâm: ghi là màu trắng
  cam.shots[o.f] = face; cam.still = 0; cam.from = cam.at; cam.doneAt = performance.now();
  $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); navigator.vibrate?.(40);
  const next = ORDER.findIndex((x) => !cam.shots[x.f]);
  if (next < 0) return finishScan();
  cam.at = next; showStep();
  if (cam.photo) { cam.photo = null; $('photoTools').hidden = true; if (!cam.stream) { $('gate').hidden = false; $('gateMsg').textContent = tt`Đã đọc xong mặt ${COLOR[o.f]}. Xoay khối như hình mẫu rồi chụp mặt ${COLOR[ORDER[next].f]}.`; $('finderMsg').hidden = true; } }
}
function finishScan() {
  for (let i = 1; i < 6; i++) for (let j = 0; j < i; j++) { // chụp nhầm một mặt hai lần
    const [a, b] = [ORDER[j].f, ORDER[i].f];
    if (Scan.sameFace(cam.shots[a], cam.shots[b]) || (!'UD'.includes(b) && Scan.dist(Scan.lab(cam.shots[a][4]), Scan.lab(cam.shots[b][4])) < 10)) { delete cam.shots[b]; cam.at = i; cam.from = -1; showStep(); return toast(tt`Mặt ${COLOR[a]} và mặt ${COLOR[b]} có tâm giống nhau. Hãy chụp lại mặt ${COLOR[b]}.`); }
  }
  const r = Scan.classify(cam.shots); let s = r.state, note = '';
  const err = checkCube(s);
  if (err && err.code !== 'count') { const f = fixFaceTurns(s); if (f) { s = f.state; note = tt`Có mặt bị cầm lệch chiều (${f.turns.map((t, i) => t && COLOR[FACES[i]]).filter(Boolean).join(', ')}), ứng dụng đã tự xoay lại.${f.ties > 1 ? tt` Có hơn một cách xoay hợp lệ, hãy so lại với khối thật.` : ''}`; } }
  setNet(s, { ask: note ? [] : r.unsure, note }); go('mau');
}
$('camOn').onclick = camStart;
const pickPhoto = el('input', { type: 'file', id: 'file', accept: 'image/*', hidden: true }); document.body.append(pickPhoto);
$('photo').onclick = $('photoGate').onclick = () => { pickPhoto.value = ''; pickPhoto.click(); };
pickPhoto.onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  const img = new Image(), url = URL.createObjectURL(f);
  try { img.src = url; await img.decode(); } catch (x) { URL.revokeObjectURL(url); return toast(tt`Không đọc được ảnh này. Hãy thử ảnh JPG hoặc PNG.`); }
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), cv = el('canvas', { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k) });
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
  cam.photo = cv; cam.pan = { x: 0, y: 0, z: 1 }; $('zoom').value = 1; $('gate').hidden = true; $('photoTools').hidden = false;
  if (cam.stream) return; drawFinder();
};
$('zoom').oninput = (e) => { cam.pan.z = +e.target.value; drawFinder(); };
{ let p = null; const cv = $('finderCv'), redraw = oncePerFrame(() => cam.photo && drawFinder());
  cv.addEventListener('pointerdown', (e) => { if (cam.photo) { p = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointermove', (e) => { if (!p) return; const c = crop(), k = c.side / cv.clientWidth; cam.pan.x -= (e.clientX - p[0]) * k; cam.pan.y -= (e.clientY - p[1]) * k; p = [e.clientX, e.clientY]; redraw(); });
  cv.addEventListener('pointerup', () => (p = null)); cv.addEventListener('pointercancel', () => (p = null)); }
$('shoot').onclick = shoot;
$('flip').onclick = () => { cam.facing = cam.facing === 'environment' ? 'user' : 'environment'; camStart(); };

/* ====================================================================
   Kiểm tra và sửa màu
   ==================================================================== */
const net = { s: SOLVED.split(''), pick: 'U', ask: [], hist: [], note: '' };
const NET_AT = { U: [0, 3], L: [3, 0], F: [3, 3], R: [3, 6], B: [3, 9], D: [6, 3] };
const netCell = (onclick) => (f, i) => { const [r, c] = NET_AT[f.face], b = el('button', { onclick: () => onclick(i) }); b.style.gridArea = `${r + Math.floor((i % 9) / 3) + 1}/${c + (i % 3) + 1}`; return b; };
const editView = { ...VIEW };
const netState = () => net.s.join('');
function setNet(s, { ask = [], note = '' } = {}) { net.s = s.split(''); net.ask = ask; net.note = note; net.hist = []; }
const editDraw = () => paintCube($('editCv'), netState(), { ...editView, ghost: true, zoom: 0.74 });
dragToTurn($('editCv'), editView, oncePerFrame(editDraw)); onSize($('editCv'), editDraw);
$('net').append(...FACELETS.map(netCell((i) => {
  if (i % 9 === 4 || net.s[i] === net.pick) return;
  net.hist.push([i, net.s[i]]); net.s[i] = net.pick; net.ask = net.ask.filter((x) => x !== i); net.note = ''; drawNet();
})));
$('pal').append(...FACES.split('').map((f) => el('button', { onclick: () => { net.pick = f; drawNet(); } }, Object.assign(el('i'), { style: `background:${PAINT[f]}` }), el('span'))));
function netProblem() {
  const s = netState(); if (s.includes('X')) return { text: tt`Còn ${net.s.filter((c) => c === 'X').length} ô chưa tô.`, items: [] };
  const e = checkCube(s); if (!e) return null;
  const T = {
    count: () => tt`Mỗi màu phải có đúng 9 ô. ` + FACES.split('').filter((f) => e.count[f] !== 9).map((f) => tt`${COLOR[f][0].toUpperCase() + COLOR[f].slice(1)} đang có ${e.count[f] || 0}`).join(', ') + '.',
    piece: () => tt`Các ô viền đỏ tạo thành viên không có thật, ví dụ hai màu đối diện nằm cạnh nhau. Hãy so lại với khối của bạn.`,
    dup: () => tt`Các ô viền đỏ tạo thành hai viên giống hệt nhau. Có ô bị nhầm màu.`,
    twist: () => tt`Màu hợp lệ nhưng có một góc bị xoay tại chỗ nên khối không giải được. So lại các góc; nếu đúng cả thì góc của khối thật đã bị vặn lệch.`,
    flip: () => tt`Màu hợp lệ nhưng có một cạnh bị lật ngược nên khối không giải được. So lại các cạnh; nếu đúng cả thì khối thật đã bị lắp sai.`,
    parity: () => tt`Màu hợp lệ nhưng có hai viên bị đổi chỗ nên khối không giải được. Thường là do nhầm hai ô khi quét, hoặc khối thật đã bị lắp sai.`,
  };
  return { text: T[e.code](), items: e.items };
}
function drawNet() {
  const p = netProblem(), names = { U: tt`Trên`, L: tt`Trái`, F: tt`Trước`, R: tt`Phải`, B: tr('Sau'), D: tt`Dưới` };
  [...$('net').children].forEach((b, i) => {
    b.style.background = PAINT[net.s[i]] || '#8d9299';
    b.className = (i % 9 === 4 ? 'c ' : '') + (p?.items.includes(i) ? 'bad' : net.ask.includes(i) ? 'ask' : '');
    b.setAttribute('aria-label', tt`${names[FACELETS[i].face]}, hàng ${Math.floor((i % 9) / 3) + 1} cột ${(i % 3) + 1}: ${COLOR[net.s[i]] || tt`chưa tô`}`);
  });
  [...$('pal').children].forEach((b, i) => { const f = FACES[i], n = net.s.filter((c) => c === f).length; b.setAttribute('aria-pressed', net.pick === f); b.setAttribute('aria-label', cap(COLOR[f])); b.lastChild.textContent = `${n}/9`; });
  const say = $('say'); say.className = 'say ' + (p ? 'err' : '');
  say.textContent = (net.note ? net.note + ' ' : '') + (p ? p.text : net.ask.length ? tt`Khối hợp lệ. Các ô có viền dễ nhầm màu, hãy nhìn lại một lượt.` : tt`Khối hợp lệ. So nhanh với khối thật rồi tiếp tục.`);
  $('solve').disabled = !!p; $('undo').hidden = !net.hist.length; editDraw();
}
$('undo').onclick = () => { const [i, c] = net.hist.pop(); net.s[i] = c; drawNet(); };
$('solve').onclick = () => openCube(netState());
$('scrGo').onclick = () => { const a = parseAlg($('scr').value); if (!a.length) return toast(tt`Nhập các kí hiệu như R U2 F' vào ô bên cạnh.`); setNet(Human.norm(applyAlg(SOLVED, a))); drawNet(); };
$('scr').onkeydown = (e) => { if (e.key === 'Enter') $('scrGo').click(); };

/* ====================================================================
   Một khối, ba cách giải
   Khối trên màn hình luôn là khối trên tay: đổi cách giải thì đi tiếp từ đúng trạng thái đang hiện.
   ==================================================================== */
const MODES = { new: 'Người mới', pro: 'Chuyên gia', wish: 'Tự chọn ô' };
const upright = (s) => applyAlg(s, Wish.hold(s, SOLVED)); // cầm trắng ở trên, xanh lá phía trước
function drawModes() {
  document.querySelectorAll('.mode').forEach((box) => box.replaceChildren(...Object.keys(MODES).map((k) => { const b = el('button', { textContent: tr(MODES[k]), onclick: () => switchMode(k) }); b.setAttribute('aria-pressed', store.mode === k); return b; })));
}
function openCube(state) { grip = null; store.origin = upright(state); wish.log = []; enter(store.mode, store.origin); }
function enter(mode, state) { store.mode = mode; save(); drawModes(); if (mode === 'wish') openWish(state); else openSolve(state); }
/* Trạng thái đang hiện trên khối 3D. */
const onScreen = () => (!$('v-wish').hidden ? (wish.phase === 'try' ? wish.cube : wp.states[wp.i]) : sol.plan ? sol.cube : sp.states[sp.i]);
function switchMode(k) {
  if (store.mode === k) return; let s = upright(onScreen());
  if (isSolved(s) && store.origin && !isSolved(store.origin)) { s = store.origin; toast(tt`Khối 3D đã về trạng thái lúc vừa quét.`); }
  enter(k, s);
}

/* ---------- Người mới và Chuyên gia ----------
   Người mới: đánh giá sáu mặt, chọn mặt bắt đầu, rồi làm từng việc có giải thích.
   Chuyên gia: chỉ một dãy bước xoay ngắn nhất tìm được. */
const view3d = { ...VIEW }; // hai sân khấu dùng chung góc nhìn nên đổi cách giải mà khối không nhảy
const sp = buildStage($('solveStage'), 'sv', view3d); sp.guard = true;
const FACE_FRONT = { F: '', R: 'y', B: 'y2', L: "y'", U: "x'", D: 'x' };
const sol = { cube: null, faces: null, short: null, stages: [], flat: [], tasks: [], t: 0, plan: true };
const turnsOf = (moves) => moves.filter((m) => !isRotation(m)).length;

function openSolve(state, keep) {
  if (!keep) { store.idx = 0; store.start = ''; }
  store.cube = state; store.origin ||= state; save();
  if (sol.cube !== state) Object.assign(sol, { cube: state, faces: null, short: null, proved: false, searching: false, cfop: null });
  go('loi-giai'); showSolve();
}
function showSolve(resume = store.idx > 0) {
  sp.stop(); $('allPics').open = false; $('cfopBox').open = false;
  const pro = store.mode === 'pro', done = isSolved(sol.cube);
  $('pro').hidden = !pro || done; $('plan').hidden = $('guide').hidden = pro || done; $('done0').hidden = !done; $('allPics').hidden = done;
  if (done) { setFlow([]); sp.idleText = tt`Khối này đã giải xong`; sp.load(sol.cube, []); return sp.dock('ask', [tt`Quét khối khác`, newScan]); }
  if (pro) showPro(); else showPlan(resume);
}
/* Trải các chặng thành một dãy bước, nhớ mỗi bước thuộc việc nào. */
function setFlow(stages) {
  sol.stages = stages; sol.flat = []; sol.tasks = []; let n = 0; // n: số thứ tự, không tính những lần xoay cả khối
  stages.forEach((s, si) => s.tasks.forEach((t, ti) => { const a = sol.flat.length; t.parts.forEach((g) => g.moves.forEach((m) => sol.flat.push({ m, s, g, t, n: isRotation(m) ? n : ++n }))); sol.tasks.push({ ...t, s, si, ti, a, b: sol.flat.length }); }));
}

/* ---------- Chuyên gia ---------- */
function showPro() {
  sol.plan = false; $('allPics').hidden = false;
  const put = (moves) => {
    sol.short = moves; setFlow([{ id: 'short', title: tt`Lời giải ngắn nhất`, tasks: [{ parts: [{ note: '', moves }] }] }]);
    sp.endText = tt`Khối đã hoàn thành`; sp.load(sol.cube, moves, { idx: store.idx }); drawPro();
  };
  if (sol.short) return put(sol.short);
  setFlow([]); sp.idleText = tt`Đang tìm lời giải…`; sp.load(sol.cube, []); sp.dock(''); drawPro();
  if (sol.searching) return;
  sol.searching = true; const cube = sol.cube;
  const better = (moves) => { if (sol.cube !== cube) return; if (store.mode !== 'pro' || $('v-solve').hidden) { if (!sp.i) sol.short = moves; return; } if (!sol.short || (sp.i === 0 && !sp.playing && !sp.anim)) { if (!sol.short || moves.length < sol.short.length) put(moves); } };
  ask('short', { state: cube, ms: 7000 }, better).then((r) => { if (sol.cube !== cube) return; sol.searching = false; better(r.moves); sol.proved = r.proved && sol.short && sol.short.length === r.moves.length; if (store.mode === 'pro') drawPro(); });
}
function drawPro() {
  const n = sol.short ? sol.short.length : 0;
  $('proN').textContent = n ? tt`${n} lần xoay` : tt`Đang tìm…`;
  $('proS').textContent = !n ? '' : sol.searching ? tt`Đang tìm lời giải ngắn hơn…` : sol.proved ? tt`Không có lời giải nào ngắn hơn.` : tt`Ngắn nhất tìm được trên máy này.`;
  $('proA').replaceChildren(...(sol.short || []).map((m, k) => el('button', { textContent: m, onclick: () => sp.go(k) })));
  $('allPics').hidden = !n; markPro();
}
const markPro = () => [...$('proA').children].forEach((b, k) => { b.classList.toggle('on', k === sp.i); b.classList.toggle('past', k < sp.i); });
async function copySolution() { try { await navigator.clipboard.writeText(sol.short.join(' ')); toast(tt`Đã chép lời giải.`); } catch (e) { toast(tt`Trình duyệt không cho chép. Bạn có thể bôi đen dãy bước để chép.`); } }
$('cfopBox').ontoggle = async () => {
  if (!$('cfopBox').open || sol.cfop) return;
  const cube = sol.cube, st = await ask('cfop', { state: cube, names: COLOR }); if (sol.cube !== cube) return; sol.cfop = st;
  $('cfopA').replaceChildren(...st.map((s) => el('p', {}, txt('b', s.title), ' ' + s.groups.map((g) => g.moves.join(' ')).join('  ·  '))));
};

/* ---------- Người mới: đánh giá khối ---------- */
async function showPlan(resume) {
  sol.plan = true; $('plan').hidden = false; $('guide').hidden = true; $('allPics').hidden = true;
  if (!sol.faces) {
    setFlow([]); sp.idleText = tt`Đang đánh giá sáu mặt…`; sp.load(sol.cube, []); sp.dock(''); $('faces').replaceChildren(); $('route').replaceChildren(); $('routeT').textContent = ''; $('planP').textContent = tt`Đang đánh giá sáu mặt…`;
    const cube = sol.cube, r = await ask('analyze', { state: cube, names: COLOR });
    if (sol.cube !== cube || store.mode !== 'new') { if (sol.cube === cube) sol.faces = r; return; }
    sol.faces = r;
  }
  sol.best = sol.faces.reduce((a, b) => (b.moves < a.moves ? b : a)).face;
  if (!store.start) store.start = sol.best;
  if (resume) return startGuide(store.idx);
  pickFace(store.start);
}
const faceOf = (f) => sol.faces.find((x) => x.face === f);
function pickFace(f) {
  store.start = f; store.idx = 0; save(); sol.look = faceOf(f);
  const me = sol.look, best = faceOf(sol.best);
  $('faces').replaceChildren(...FACES.split('').map((k, i) => {
    const x = faceOf(k), pic = el('i'), b = el('button', { className: 'face', onclick: () => pickFace(k) }, pic, txt('b', x.moves), k === sol.best ? txt('em', tt`Nên chọn`) : txt('span', tt`lần xoay`));
    for (let j = 0; j < 9; j++) { const u = el('u'); u.style.background = PAINT[sol.cube[i * 9 + j]]; pic.append(u); }
    b.setAttribute('aria-pressed', k === f); b.setAttribute('aria-label', tt`Mặt ${COLOR[k]}, khoảng ${x.moves} lần xoay`); return b;
  }));
  const ready = me.edges + me.corners, facts = [ready ? tt`đã có sẵn ${ready} viên đúng chỗ` : '', me.cross ? tt`chữ thập cần ${me.cross} lần xoay` : tt`chữ thập đã xong`].filter(Boolean).join(', ');
  $('planP').textContent = f === sol.best
    ? tt`Mặt ${COLOR[f]} gần xong nhất: ${facts}. Cả khối khoảng ${me.moves} lần xoay.`
    : tt`Mặt ${COLOR[f]}: ${facts}. Cả khối khoảng ${me.moves} lần xoay, nhiều hơn mặt ${COLOR[sol.best]} ${me.moves - best.moves} lần.`;
  $('routeT').textContent = tt`Hướng giải từ mặt ${COLOR[f]}`;
  $('route').replaceChildren(...me.stages.filter((s) => s.id !== 'hold').map((s) => { const n = turnsOf(s.groups.flatMap((g) => g.moves)); return el('li', {}, txt('b', s.title), txt('strong', n ? tt`${n} lần xoay` : tt`Đã xong sẵn`), txt('span', s.about)); }));
  setFlow([]); sp.idleText = tt`Mặt ${COLOR[f]} đang ở phía trước`; sp.load(applyAlg(sol.cube, FACE_FRONT[f]), []);
  sp.dock('ask', [tt`Bắt đầu từ mặt ${COLOR[f]}`, () => { startGuide(0); toTop(); }]);
}

/* ---------- Người mới: làm từng việc ---------- */
function startGuide(idx) {
  sol.plan = false; $('plan').hidden = true; $('guide').hidden = false; $('allPics').hidden = false; $('allPics').open = false;
  setFlow(faceOf(store.start).stages.filter((s) => s.tasks.length)); sp.endText = tt`Khối đã hoàn thành`;
  sol.t = Math.max(0, sol.tasks.findIndex((t) => idx < t.b)); if (idx >= sol.flat.length) sol.t = sol.tasks.length - 1; sol.shown = -1;
  sp.load(sol.cube, sol.flat.map((x) => x.m), { idx });
}
const task = () => sol.tasks[sol.t];
function goTask(t, play) { sp.stop(); sol.t = Math.max(0, Math.min(sol.tasks.length - 1, t)); sp.go(task().a); if (play) sp.play(); }
function drawTask() {
  const t = task(); if (!t) return;
  const stageTasks = sol.tasks.filter((x) => x.si === t.si), end = sp.i >= t.b;
  if (sol.shown !== sol.t) {
    sol.shown = sol.t;
    $('rail').replaceChildren(...sol.stages.map((s, i) => { const b = el('button', { title: s.title, onclick: () => goTask(sol.tasks.findIndex((x) => x.si === i)) }); b.className = i < t.si ? 'past' : i === t.si ? 'on' : ''; b.setAttribute('aria-label', tt`Chặng ${i + 1}: ${s.title}`); return b; }));
    $('gStage').textContent = t.s.title; $('gCount').textContent = stageTasks.length > 1 ? tt`Việc ${t.ti + 1}/${stageTasks.length}` : tt`Chặng ${t.si + 1}/${sol.stages.length}`;
    $('gTitle').textContent = t.title || t.s.title; $('gSee').textContent = t.see; $('gWhy').textContent = t.why; $('gSee').hidden = !t.see; $('gWhy').hidden = !t.why;
    let k = t.a; sol.tiles = [];
    $('gDo').replaceChildren(...t.parts.filter((g) => g.moves.length).map((g) => {
      const tiles = el('div', { className: 'tiles' });
      for (const m of g.moves) { const i = k++, b = tile(i); sol.tiles.push([b, i]); tiles.append(b); }
      const box = el('div', { className: 'grp' }); if (g.note) box.append(txt('p', g.note)); box.append(tiles); return box;
    }));
    $('gCheck').textContent = t.ti === stageTasks.length - 1 ? t.s.check : '';
  }
  const here = cur(sp); sol.tiles.forEach(([b, i]) => { const on = i === here && (!end || !!sp.tilt); if (on && !b.classList.contains('on')) follow(b); b.classList.toggle('on', on); b.classList.toggle('past', i < here); });
  $('gCheck').hidden = !end || !!sp.tilt || !$('gCheck').textContent;
}
/* Bước đang sáng trong dải ảnh: khi đang hỏi cách cầm thì đó là bước xoay cả khối vừa qua. */
const cur = (p) => (p.tilt && p.i && isRotation(p.moves[p.i - 1]) ? p.i - 1 : p.i);
function nextTask() { goTask(sol.t + 1); toTop(); }
/* Việc chỉ có xoay cả khối thì xác nhận xong là sang việc sau luôn. */
sp.onHeld = () => { if (store.mode === 'new' && !sol.plan && sp.quiet() && task().parts.every((g) => g.moves.every(isRotation))) { nextTask(); return true; } };

/* Ô của viên mang đúng bộ màu này, và ô của chỗ nó phải về, trong một trạng thái bất kì. */
const PIECES = [...CORNER_FAC, ...EDGE_FAC], bag = (a) => [...a].sort().join('');
function trace(state, piece) {
  const want = bag(piece), centre = (i) => state[Math.floor(i / 9) * 9 + 4];
  return { at: PIECES.find((p) => bag(p.map((i) => state[i])) === want), home: PIECES.find((p) => bag(p.map(centre)) === want) };
}
const placeOf = (facs) => { const c = CORNER_FAC.indexOf(facs); return c >= 0 ? Human.cornerPlace(c) : Human.edgePlace(EDGE_FAC.indexOf(facs)); };
/* Người chơi đang ở việc nào thì đánh dấu viên của việc đó. */
sp.marks = (k) => {
  if (sol.plan) { // trang đánh giá: khung hồng quanh những viên đã đúng chỗ của mặt đang xem
    if (!sol.look || !sol.faces) return null;
    const s = sp.states[0], n = Human.norm(s), ok = PIECES.filter((p) => p.some((i) => FACELETS[i].face === 'F') && p.every((i) => n[i] === FACELETS[i].face)).flat();
    return (i) => (ok.includes(i) ? PINK : null);
  }
  const t = store.mode === 'new' && task(); if (!t || !t.piece || k > t.b || (k === t.b && !sp.anim)) return null;
  const { at, home } = trace(sp.states[k], t.piece); return (i) => (at.includes(i) ? PINK : t.goal && home.includes(i) ? WHITE : null);
};
sp.stopAt = () => (store.mode === 'new' && !sol.plan && task() ? task().b : sp.moves.length);
sp.quiet = () => store.mode === 'new' && !sol.plan && task() && sp.i === task().b; // hết việc thì chưa chỉ sang bước của việc sau
sp.onChange = () => {
  if (!sp.moves.length) return sp.ui('');
  store.idx = sp.i; save(); markSheet(); const all = sp.i >= sp.moves.length, fresh = [tt`Quét khối khác`, newScan], odd = [tt`Khối của mình khác hình`, openFix];
  if (store.mode === 'pro') { sp.dock(all ? 'end' : 'run', fresh, all ? odd : null); sp.ui(all ? '' : stepNo(sp)); return markPro(); }
  if (sp.i < task().a || sp.i > task().b) { const k = sol.tasks.findIndex((t) => sp.i >= t.a && sp.i < t.b); sol.t = k < 0 ? sol.tasks.length - 1 : k; }
  const t = task(), rest = sp.quiet() && !all; let note = stepNo(sp);
  if (sp.quiet()) note = rest ? tt`Khối thật giống hình này thì sang việc tiếp` : '';
  else if (t.piece && sp.i < t.b) {
    const a = trace(sp.states[sp.i], t.piece).at, b = trace(sp.states[sp.i + 1], t.piece).at;
    note += a === b ? tt`. Viên khung hồng đứng yên` : tt`. Viên khung hồng sang ${placeOf(b)}`;
  }
  sp.dock(sp.quiet() || all ? 'end' : 'run', all ? fresh : [tt`Việc tiếp theo`, nextTask], sp.quiet() || all ? odd : null); sp.ui(note, rest ? tt`Xong việc này` : ''); drawTask();
};

/* ---------- Ảnh từng bước ---------- */
function tile(k) {
  const cv = el('canvas'), { m, n } = sol.flat[k], whole = isRotation(m), b = el('button', { className: whole ? 'tile whole' : 'tile', onclick: () => sp.go(k) }, lazy(cv, () => sp.moves[k] && paintCube(cv, sp.states[k], { arrow: sp.moves[k], shadow: false, zoom: 0.92 })), txt('b', whole ? tt`Cả khối` : m), whole ? tt`Đổi cách cầm` : tt`Bước ${n}`);
  b.setAttribute('aria-label', whole ? describeMove(m) : tt`Bước ${n}: ${m}, ${describeMove(m)}`); return b;
}
let sheetTiles = [];
$('allPics').ontoggle = () => {
  sheetTiles = []; if (!$('allPics').open) return $('steps').replaceChildren();
  let k = 0;
  $('steps').replaceChildren(...sol.stages.map((s) => { const box = el('div', { className: 'tiles' }); for (let n = partsOf(s).reduce((t, g) => t + g.moves.length, 0); n; n--) { const b = tile(k++); sheetTiles.push(b); box.append(b); } return el('div', { className: 'grp' }, txt('p', s.title), box); }));
  markSheet();
};
const markSheet = () => sheetTiles.forEach((b, k) => { b.classList.toggle('on', k === cur(sp)); b.classList.toggle('past', k < cur(sp)); });

/* ---------- Xuất ảnh ---------- */
async function saveFile(name, blob) {
  if (window.claude?.use) {
    const d = await window.claude.use('downloads');
    if (!d) return toast(tt`Chỗ xem này không cho lưu tệp. Hãy mở bản tải về của ứng dụng.`);
    try { await d.save({ filename: name, data: blob }); toast(tt`Đã lưu ` + name); } catch (e) { toast(e.code === 'declined' ? tt`Bạn đã hủy lưu tệp.` : tt`Chưa lưu được tệp. Hãy thử lại hoặc mở trang trong trình duyệt khác.`); }
    return;
  }
  const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast(tt`Đã lưu ` + name);
}
const toBlob = (cv) => new Promise((ok) => cv.toBlob(ok, 'image/png'));
function wrap(ctx, text, max) { const out = []; let line = ''; for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; } out.push(line); return out; }
function stepImage(k) {
  const W = 640, H = 760, cv = el('canvas', { width: W, height: H }), c = cv.getContext('2d'), x = sol.flat[k];
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.save(); c.translate(0, 70); drawCube(c, W, 520, sp.states[k], { arrow: x && x.m, shadow: false, zoom: 0.96, paper: 255 }); c.restore();
  c.fillStyle = '#1d1d1f'; c.textBaseline = 'alphabetic'; c.font = `600 24px ${FONT}`; c.fillText(x ? x.s.title : tt`Hoàn thành`, 32, 50); c.textAlign = 'right'; c.fillText(!x ? '' : isRotation(x.m) ? tt`Xoay cả khối` : tt`Bước ${x.n}/${turnsOf(sol.flat.map((y) => y.m))}`, W - 32, 50); c.textAlign = 'left';
  if (x) { c.font = `600 72px ${FONT}`; c.fillText(x.m, 32, 690); const w = c.measureText(x.m).width; c.font = `600 25px ${FONT}`; wrap(c, describeMove(x.m), W - 90 - w).forEach((l, i) => c.fillText(l, 58 + w, 660 + i * 32)); }
  return cv;
}
const partsOf = (s) => s.tasks.flatMap((t) => t.parts);
const fileTag = () => (store.mode === 'pro' ? 'ngan-nhat' : 'tung-buoc');
function sheetImage() {
  const st = sol.stages, cols = 7, tw = 172, th = 196, pad = 36, W = pad * 2 + cols * tw, head = 118, sh = 62;
  const rows = st.map((s) => Math.ceil(partsOf(s).reduce((t, g) => t + g.moves.length, 0) / cols)); rows[rows.length - 1] = Math.ceil((partsOf(st[st.length - 1]).reduce((t, g) => t + g.moves.length, 0) + 1) / cols);
  const H = head + rows.reduce((t, r) => t + sh + r * th, 0) + pad, scale = Math.min(1.5, Math.sqrt(16e6 / (W * H)));
  const cv = el('canvas', { width: Math.round(W * scale), height: Math.round(H * scale) }), c = cv.getContext('2d'); c.scale(scale, scale);
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = '#1d1d1f'; c.font = `600 34px ${FONT}`; c.fillText(store.mode === 'pro' ? tt`Lời giải Rubik ngắn nhất` : tt`Lời giải Rubik từng bước, bắt đầu từ mặt ${COLOR[store.start]}`, pad, 58);
  c.font = `400 18px ${FONT}`; c.fillText(tt`${turnsOf(sol.flat.map((x) => x.m))} lần xoay. Cầm khối với mặt trắng ở trên, mặt xanh lá phía trước. Mỗi ảnh là khối trước khi xoay.`, pad, 90);
  let y = head, k = 0;
  const cell = (n, img, a, b) => { const x = pad + (n % cols) * tw, yy = y + Math.floor(n / cols) * th; c.save(); c.translate(x, yy); drawCube(c, tw, 140, sp.states[img], { arrow: sp.moves[img], shadow: false, zoom: 0.94, paper: 255 }); c.fillStyle = '#1d1d1f'; c.textAlign = 'center'; c.font = `600 24px ${FONT}`; c.fillText(a, tw / 2, 162); c.font = `400 14px ${FONT}`; c.fillText(b, tw / 2, 181); c.restore(); };
  st.forEach((s, si) => {
    c.fillStyle = '#f5f5f7'; c.fillRect(pad, y + 8, W - 2 * pad, 38); c.fillStyle = '#1d1d1f'; c.font = `600 20px ${FONT}`; c.fillText(s.title, pad + 14, y + 34); y += sh;
    let n = 0; for (const g of partsOf(s)) for (const m of g.moves) { cell(n++, k, m, isRotation(m) ? tt`Xoay cả khối` : tt`Bước ${sol.flat[k].n}`); k++; }
    if (si === st.length - 1) cell(n, k, tr('Xong'), '');
    y += rows[si] * th;
  });
  return cv;
}
/* Gói ZIP không nén, đủ cho ảnh PNG vốn đã nén sẵn. */
function zipFiles(files) {
  const T = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const enc = new TextEncoder(), body = [], dir = []; let off = 0;
  const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const head = (sig, name, data, sum, extra) => { const v = new DataView(new ArrayBuffer(extra ? 46 : 30)); let p = 0; const w2 = (x) => { v.setUint16(p, x, true); p += 2; }, w4 = (x) => { v.setUint32(p, x, true); p += 4; };
    w4(sig); if (extra) w2(20); w2(20); w2(0x0800); w2(0); w2(time); w2(date); w4(sum); w4(data.length); w4(data.length); w2(name.length); w2(0); if (extra) { w2(0); w2(0); w2(0); w4(0); w4(off); } return new Uint8Array(v.buffer); };
  for (const f of files) { const name = enc.encode(f.name), sum = crc(f.data); dir.push(head(0x02014b50, name, f.data, sum, true), name); const h = head(0x04034b50, name, f.data, sum); body.push(h, name, f.data); off += h.length + name.length + f.data.length; }
  const size = dir.reduce((t, x) => t + x.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...body, ...dir, new Uint8Array(e.buffer)], { type: 'application/zip' });
}
const busy = async (btn, work) => { const t = btn.textContent; btn.disabled = true; try { await document.fonts?.ready; await work((s) => (btn.textContent = s)); } finally { btn.textContent = t; btn.disabled = false; } };
$('sheet').onclick = () => busy($('sheet'), async (say) => { say(tt`Đang vẽ…`); await new Promise((r) => setTimeout(r, 30)); await saveFile(`loi-giai-rubik-${fileTag()}.png`, await toBlob(sheetImage())); });
$('zip').onclick = () => busy($('zip'), async (say) => {
  const files = [];
  for (let k = 0; k <= sol.flat.length; k++) { say(tt`Đang vẽ ${k + 1}/${sol.flat.length + 1}`); const m = sol.flat[k]?.m, b = await toBlob(stepImage(k)); files.push({ name: `buoc-${String(k + 1).padStart(3, '0')}-${m ? m.replace("'", '-nguoc') : 'xong'}.png`, data: new Uint8Array(await b.arrayBuffer()) }); }
  await saveFile(`loi-giai-rubik-${fileTag()}.zip`, zipFiles(files));
});

/* ====================================================================
   Tự chọn ô
   Chọn ô và chỗ đến -> hướng dẫn xoay -> khối cập nhật, chọn ô tiếp theo -> ... -> xong cả khối.
   Lượt nào cũng xoay lại được để tự làm lại. log: các lượt đã làm, mỗi lượt nhớ khối trước khi chuyển.
   ==================================================================== */
const wp = buildStage($('wishStage'), 'ws', view3d); wp.guard = true; wp.loose = () => wish.phase === 'try'; wp.watch = [PINK, WHITE];
const wish = { cube: null, from: null, to: null, plan: null, way: 0, phase: 'pick', open: [], back: null, log: [] };
const FACE_NAME = { U: ['mặt trên', 'lớp trên'], D: ['mặt dưới', 'lớp dưới'], R: ['mặt phải', 'lớp bên phải'], L: ['mặt trái', 'lớp bên trái'], F: ['mặt trước', 'lớp trước'], B: ['mặt sau', 'lớp sau'] };
/* Tên chỗ của một ô theo góc nhìn của người đang cầm khối. */
function spot(i) {
  const { face, pos, n } = FACELETS[i], ax = n.findIndex((v) => v), edge = pos.filter(Boolean).length === 2, en = LANG === 'en', bits = [];
  const [X, Y, Z] = pos; if (ax !== 1 && Y) bits.push(Y > 0 ? 'trên' : 'dưới'); if (ax !== 2 && Z) bits.push(Z > 0 ? (ax === 1 && !edge ? 'trước' : 'phía trước') : ax === 1 && !edge ? 'sau' : 'phía sau'); if (ax !== 0 && X) bits.push(X > 0 ? 'bên phải' : 'bên trái');
  const E = { trên: 'top', dưới: 'bottom', trước: 'front', 'phía trước': 'front', sau: 'back', 'phía sau': 'back', 'bên phải': 'right', 'bên trái': 'left' };
  if (en) return `${bits.map((b) => E[b]).join('-')} ${edge ? 'edge' : 'corner'} of the ${tr(FACE_NAME[face][0])}`;
  return `${FACE_NAME[face][0]}, ${edge ? 'cạnh' : 'góc'} ${bits.join(' ')}`;
}
const layerName = (f) => tr(FACE_NAME[f][1]);
const colourAt = (i) => COLOR[wish.cube[i]];
/* Tên viên đang đứng ở chỗ thứ k, đọc theo màu. */
const pieceName = (state, k) => Wish.PIECE[k].map((i) => state[i]).sort((a, b) => 'UDRLFB'.indexOf(a) - 'UDRLFB'.indexOf(b)).map((c) => COLOR[c]).join(' – ');
const listOf = (a) => (a.length > 4 ? tt`${a.slice(0, 3).join('; ')} và ${a.length - 3} viên khác` : a.join('; '));
const trackOf = (i, moves, k = moves.length) => moves.slice(0, k).reduce((x, m) => moveInfo(m).perm[x], i);
const way = () => wish.plan.ways[wish.way];
const wishAfter = () => applyAlg(wish.cube, way().moves);
function saveWish() { store.wish = { cube: wish.cube, from: wish.from, to: wish.to, log: wish.log }; save(); }
const phase = (p) => { wish.phase = p; drawWish(); toTop(); };

function openWish(state) {
  if (wish.cube !== state) { Object.assign(wish, { cube: state, log: [] }); }
  Object.assign(wish, { from: null, to: null, plan: null, way: 0, phase: isSolved(state) ? 'end' : 'pick', back: null }); saveWish(); go('chuyen-o');
}
$('wNet').append(...FACELETS.map(netCell((i) => pickCell(i))));
wp.pickable((i) => { if (wish.phase === 'guide' && wp.i === wp.moves.length && !isSolved(wishAfter())) { commit(); drawWish(); toTop(); } if (wish.phase === 'pick') pickCell(i); });
wp.needGhost = () => wish.phase === 'pick';
function pickCell(i) {
  if (wish.from === null || wish.to !== null) {
    if (Wish.kind(i) === 'centre') return toast(tt`Ô tâm gắn vào lõi nên không bao giờ đổi chỗ. Hãy chọn một ô cạnh hoặc ô góc.`);
    wish.from = i; wish.to = null;
  } else if (i === wish.from) wish.from = null;
  else if (!Wish.canReach(wish.from, i)) {
    return toast(Wish.kind(i) === 'centre' ? tt`Không ô nào tới được chỗ của ô tâm.` : Wish.kind(i) === 'edge' ? tt`Ô bạn chọn nằm ở viên góc, nên không bao giờ sang được chỗ của viên cạnh. Hãy chọn một chỗ ở góc.` : tt`Ô bạn chọn nằm ở viên cạnh, nên không bao giờ sang được chỗ của viên góc. Hãy chọn một chỗ ở cạnh.`);
  } else wish.to = i;
  $('toast').hidden = true; navigator.vibrate?.(8); wish.hint = ''; saveWish(); drawPick();
}
const unpick = () => { Object.assign(wish, { from: null, to: null, plan: null, hint: '' }); saveWish(); };
function drawPick() {
  const { from, to, cube, log } = wish, need = from === null ? 0 : to === null ? 1 : 2, ok = Wish.settled(cube), right = ok.filter(Boolean).length, home = from === null ? -1 : Wish.homeOf(cube, from);
  $('wAsk').textContent = [log.length ? tt`Chọn ô tiếp theo.` : tt`Chọn ô muốn chuyển.`, tt`Đưa ô ${from === null ? '' : colourAt(from)} tới đâu?`, need === 2 ? tt`Đưa ô ${colourAt(from)} tới ${spot(to)}` : ''][need];
  $('wSub').textContent = need === 0 ? tt`Bấm vào khối 3D hoặc hình trải phẳng.` : need === 1 ? (home === from ? tt`Ô này đang ở đúng chỗ rồi.` : tt`Chỗ đúng của nó: ${spot(home)}.`) : wish.hint || tt`Ô đang ở ${spot(from)}.`;
  [...$('wNet').children].forEach((b, i) => {
    b.style.background = PAINT[cube[i]]; const centre = i % 9 === 4;
    b.className = [centre || ok[Wish.pieceOf[i]] ? 'ok' : '', need === 1 && i !== from && !Wish.canReach(from, i) ? 'off' : '', i === from ? 'from' : i === to ? 'to' : ''].join(' ');
    b.setAttribute('aria-label', centre ? tt`Ô tâm ${colourAt(i)}` : tt`Ô ${colourAt(i)}, ${spot(i)}`);
  });
  $('wMeterT').textContent = tt`${right}/20 viên đúng chỗ`; $('wMeter').style.setProperty('--p', `${right * 5}%`);
  $('wLogBox').hidden = !log.length; $('wLogT').textContent = tt`Đã chuyển ${log.length} ô, ${logTurns()} lần xoay`; if (log.length) $('wLog').replaceChildren(...logRows());
  wp.idleText = need === 2 ? tt`Đưa khung hồng tới chấm trắng` : tt`Bấm để chọn, kéo để xoay`;
  wp.load(cube, [], { mask: need === 1 ? FACELETS.map((_, i) => (i === from || Wish.canReach(from, i) ? '1' : '0')).join('') : null });
  if (need === 2) wp.dock('ask', [tt`Hướng dẫn xoay`, () => guideWish()], [tt`Chọn lại`, () => { unpick(); drawPick(); }]);
  else if (need === 1) wp.dock('ask', home === from ? [tt`Chọn lại`, () => { unpick(); drawPick(); }, true] : [tt`Đưa về chỗ đúng`, () => pickCell(home), true]);
  else wp.dock('ask', [tt`Gợi ý ô nên chuyển`, suggestNext, true]);
}
const logTurns = () => wish.log.reduce((t, x) => t + x.way.moves.length, 0);
const logRows = () => wish.log.map((x) => { const i = el('i'); i.style.background = PAINT[x.cube[x.from]]; return el('li', {}, i, txt('span', cap(spot(x.to))), txt('small', tt`${x.way.moves.length} lần xoay`)); });
/* Chọn giúp viên về đúng chỗ nhanh nhất mà không làm lệch viên nào đang đúng. */
async function suggestNext() {
  const cube = wish.cube; $('wsGo').disabled = true; $('wsGo').textContent = tt`Đang tìm…`;
  const x = await ask('suggest', { state: cube }); $('wsGo').disabled = false; if (wish.cube !== cube || wish.phase !== 'pick' || !x) return;
  Object.assign(wish, { from: x.from, to: x.to, hint: tt`Viên ${pieceName(cube, Wish.pieceOf[x.from])} dễ về đúng chỗ nhất lúc này.` }); saveWish(); drawPick();
}
async function guideWish(at) {
  $('wsGo').disabled = true; const { cube, from, to } = wish, plan = await ask('wish', { state: cube, from, to }); $('wsGo').disabled = false;
  if (wish.cube !== cube || wish.from !== from || wish.to !== to || $('v-wish').hidden) return;
  Object.assign(wish, { plan, way: at ?? plan.pick, whole: null }); phase('guide');
}
/* Lượt chuyển đã xong: khối nhận trạng thái mới, sẵn sàng cho ô tiếp theo. */
function commit() {
  const { cube, from, to } = wish, w = way(); wish.log.push({ cube, from, to, way: { id: w.id, moves: w.moves, parts: w.parts } });
  Object.assign(wish, { cube: wishAfter(), from: null, to: null, plan: null, hint: '' }); wish.phase = isSolved(wish.cube) ? 'end' : 'pick'; saveWish();
}
const nextWish = () => { commit(); phase(wish.phase); };

/* ---------- Hướng dẫn ---------- */
const WAY_NAME = { quick: 'Nhanh nhất', keep: 'Giữ viên đúng', pure: 'Ít xáo trộn', finish: 'Xong cả khối' };
const PART = {
  set: ['Bày ô vào thế dễ làm. Phần này sẽ được xoay trả lại ở cuối.', 'Đưa ô tới một thế dễ làm hơn trước, và nhớ để còn xoay trả lại.'],
  a: ['Phần một.', 'Phần một là đoạn mở đường.'], b: ['Phần hai.', 'Phần hai chạm vào phần một ở đúng một chỗ.'],
  a2: ['Làm ngược phần một.', 'Làm ngược lại đúng phần một.'], b2: ['Làm ngược phần hai.', 'Làm ngược lại đúng phần hai.'], unset: ['Xoay trả phần bày lúc đầu.', 'Trả lại phần bày lúc đầu.'],
};
const lostOf = (w) => w.broken.filter((k) => k !== Wish.pieceOf[wish.from] && k !== Wish.pieceOf[wish.to]);
/* Lời ghi cho từng phần của cách đang xem: note là đáp án, hint là gợi ý khi tự làm. */
function stepsOf(w) {
  let k = 0; const last = w.moves.length - 1;
  return w.parts.map((p) => {
    const a = k; k += p.moves.length; const x = trackOf(wish.from, w.moves, a), y = trackOf(wish.from, w.moves, k);
    if (p.id !== 'step') return { a, moves: p.moves, note: tr(PART[p.id][0]), hint: tr(PART[p.id][1]) + ' ' + (p.moves.length > 1 ? tt`Có ${p.moves.length} lần xoay.` : tt`Chỉ một lần xoay.`) };
    const note = y === wish.to && a === last ? tt`Ô ${colourAt(wish.from)} tới đúng chỗ bạn chọn.` : x === y ? tt`Ô ${colourAt(wish.from)} đứng yên ở bước này.` : tt`Ô ${colourAt(wish.from)} sang ${spot(y)}.`;
    const hint = w.id === 'keep' ? tt`Lớp sắp xoay có kéo theo viên đang đúng nào không? Nếu có, bước sau phải trả nó về.` : a === last ? tt`Ô và chỗ đến giờ nằm chung một lớp. Đó là lớp nào, và xoay theo chiều nào?` : a === last - 1 ? tt`Chỗ đến nằm trên những lớp nào? Tìm một lần xoay đưa ô vào một trong các lớp đó.` : tt`Ô chưa vào thẳng được lớp chứa chỗ đến. Hãy đưa nó qua một chỗ trung gian trước.`;
    return { a, moves: p.moves, note, hint };
  });
}
/* Vào thẳng giữa dãy bước khi trở lại chỗ đang làm dở. */
const startAt = () => { const k = wish.start || 0; wish.start = 0; return k; };
function drawGuide() {
  const w = way(), steps = stepsOf(w), { plan } = wish;
  $('wTitle').textContent = tt`Đưa ô ${colourAt(wish.from)} tới ${spot(wish.to)}`;
  $('wWays').hidden = plan.ways.length < 2; $('wWays').replaceChildren(...plan.ways.map((x, i) => { const b = el('button', { onclick: () => { wish.way = i; wish.whole = null; drawWish(); } }, txt('b', x.moves.length), txt('span', tr(WAY_NAME[x.id]))); b.setAttribute('aria-pressed', i === wish.way); b.setAttribute('aria-label', `${tr(WAY_NAME[x.id])}, ` + tt`${x.moves.length} lần xoay`); return b; }));
  $('wEffect').textContent = w.id === 'finish' ? tt`Ô về đúng chỗ và cả khối cũng xong.` : (w.lost ? tt`Làm lệch ${w.lost} viên đang đúng.` : w.id === 'pure' ? (w.twist ? tt`Chỉ hai viên xoay tại chỗ.` : tt`Chỉ ba viên đổi chỗ.`) : tt`Không lệch viên nào đang đúng.`) + ' ' + tt`Sau lượt này: ${w.right}/20 viên đúng chỗ.`;
  const long = w.moves.length, groups = w.id === 'pure' ? steps.map((s) => [s.note, s]) : [['', { a: 0, moves: w.moves }]];
  wish.tiles = []; $('wSteps').replaceChildren(...groups.map(([note, s]) => { const t = s.moves.map((m, j) => wishTile(s.a + j, m)); wish.tiles.push(...t); return el('div', { className: 'grp' }, ...(note ? [txt('p', note)] : []), el('div', { className: 'tiles' }, ...t)); }));
  $('wTips').replaceChildren(...adviceFor(w).map((x) => el('p', {}, txt('b', x[0]), ' ' + x[1])));
  $('wHome').hidden = plan.home === wish.to || plan.home === wish.from; $('wWholeBox').hidden = isSolved(wishAfter());
  wp.endText = tt`Ô đã tới chỗ bạn chọn`; wp.load(wish.cube, w.moves, { idx: startAt() }); if ($('wWholeBox').open) studyWhole();
}
function wishTile(k, m) {
  const cv = el('canvas'), moves = way().moves, state = applyAlg(wish.cube, moves.slice(0, k)), at = trackOf(wish.from, moves, k), to = wish.to;
  return el('button', { className: 'tile', onclick: () => wp.go(k) }, lazy(cv, () => paintCube(cv, state, { arrow: m, shadow: false, zoom: 0.92, mark: (i) => (i === at ? PINK : i === to ? WHITE : null) })), txt('b', m), describeMove(m));
}
/* Góp ý: nghĩ thế nào cho nhanh, chỗ chọn có phải chỗ đúng không, và cái giá phải trả. */
function adviceFor(w) {
  const { cube, from, to, plan } = wish, c = colourAt(from), name = pieceName(cube, Wish.pieceOf[from]), corner = Wish.kind(from) === 'corner', out = [], q = plan.ways[0];
  const last = q.moves[q.moves.length - 1], via = trackOf(from, q.moves, q.moves.length - 1);
  if (w.id === 'finish') out.push(plan.ways.some((x) => x !== w && !x.lost && x.right > plan.settled)
    ? [tt`Gần xong thì làm một mạch.`, tt`Chỉ còn vài viên sai. Một dãy xoay đưa tất cả về chỗ cùng lúc thường ngắn hơn sửa từng viên.`]
    : [tt`Vì sao phải làm cả khối một lượt.`, tt`Các viên còn sai nằm ở thế không thể sửa riêng từng viên: đưa viên này về một mình sẽ đẩy viên khác ra. Vì vậy phải giải nốt cả nhóm cùng lúc.`]);
  else if (w.id === 'pure') out.push([tt`Mẹo giữ nguyên phần còn lại.`, tt`Làm phần một, làm phần hai, rồi làm ngược phần một và làm ngược phần hai. Hai phần chỉ chạm nhau ở một chỗ, nên mọi viên khác tự về như cũ. Dùng mẹo này khi khối gần xong.`]);
  else if (w.id === 'keep') out.push([tt`Mẹo giữ viên đang đúng.`, tt`Trước mỗi lần xoay, nhìn xem lớp đó có viên nào đang đúng. Nếu có, đưa ô cần chuyển vào lớp ấy trước, rồi xoay trả viên đúng về.`]);
  else if (q.moves.length === 1) out.push([tt`Cách nghĩ nhanh nhất.`, tt`Tìm một lớp chứa cả ô lẫn chỗ đến. Ở đây đó là ${layerName(last[0])}, nên chỉ cần một lần xoay.`]);
  else out.push([tt`Cách nghĩ nhanh nhất.`, tt`Nghĩ ngược từ chỗ đến. Lần xoay cuối là ${layerName(last[0])}, vì lớp đó chứa chỗ đến. Vậy trước hết phải đưa ô vào lớp ấy, ở ${spot(via)}.` + (q.moves.length > 2 ? ' ' + tt`Ô chưa vào thẳng đó được nên phải đi qua ${spot(trackOf(from, q.moves, 1))}.` : '')]);
  const home = spot(plan.home), t = plan.homeTurns;
  if (plan.home === to) out.push([tt`Chỗ bạn chọn là chỗ đúng.`, tt`Chuyển xong, viên ${name} đúng cả chỗ lẫn chiều.`]);
  else if (plan.home === from) out.push([tt`Ô này đang ở đúng chỗ rồi.`, tt`Chuyển nó đi sẽ làm lệch một viên đang đúng. Chỉ nên làm khi cần mượn chỗ, rồi đưa nó về.`]);
  else if (Wish.pieceOf[plan.home] === Wish.pieceOf[to]) out.push([tt`Đúng chỗ nhưng sai chiều.`, tt`Viên ${name} sẽ về đúng khe, còn màu thì lệch với các tâm. Muốn đúng hẳn, hãy đưa ô ${c} tới ${home}, cần ${t} lần xoay.`]);
  else if (cube[Math.floor(to / 9) * 9 + 4] === cube[from]) out.push([tt`Đúng mặt nhưng chưa đúng chỗ.`, tt`Ô ${c} sẽ nằm trên mặt ${c}, nhưng các màu còn lại của viên không khớp tâm bên cạnh. Chỗ đúng của ô là ${home}, cần ${t} lần xoay.`]);
  else out.push([tt`Đây chưa phải chỗ đúng của ô.`, tt`Chỉ nên dùng nó làm chỗ tạm. Để giải khối, hãy đưa ô ${c} tới ${home}, cần ${t} lần xoay.`]);
  if (!wish.log.length) out.push([tt`Ô không đi một mình.`, corner ? tt`Ô ${c} nằm trên viên góc ${name}. Xoay ô này là cả ba màu của viên đi theo.` : tt`Ô ${c} nằm trên viên cạnh ${name}. Xoay ô này là cả hai màu của viên đi theo.`]);
  const lost = lostOf(w); if (lost.length) out.push([tt`Cái giá phải trả.`, tt`Cách này làm lệch ${lost.length} viên đang đúng: ${listOf(lost.map((k) => pieceName(cube, k)))}. Muốn giải tới khi xong khối thì nên chọn cách khác.`]);
  if (cube[to] === cube[from]) out.push([tt`Chỗ đến đã có sẵn màu này.`, tt`Đó là ô ${c} của viên ${pieceName(cube, Wish.pieceOf[to])}. Nếu bạn chỉ nhìn màu thì chưa cần chuyển.`]);
  else if (plan.twin !== null && plan.home !== to) out.push([tt`Có ô cùng màu gần hơn.`, tt`Nếu bạn chỉ cần màu ${c} ở đó, ô ${c} tại ${spot(plan.twin)} tới nơi sau ${plan.twinTurns} lần xoay.`]);
  return out;
}
$('wHome').onclick = () => { wish.to = wish.plan.home; saveWish(); guideWish(); };

/* ---------- Cả khối sau khi chuyển: chỉ tính khi người dùng mở mục này ---------- */
$('wWholeBox').ontoggle = () => { if ($('wWholeBox').open && wish.phase === 'guide' && !wish.whole) studyWhole(); };
async function studyWhole() {
  const key = {}, cube = wish.cube, w = way(), after = wishAfter(), live = () => wish.key === key && wish.phase === 'guide' && !$('v-wish').hidden; wish.key = key; wish.whole = { after }; drawWhole();
  if (isSolved(after)) return;
  const faces = await ask('analyze', { state: after, names: COLOR }); if (!live()) return; wish.whole.faces = faces; drawWhole();
  const a = await ask('short', { state: after, ms: 2000 }); if (!live()) return; wish.whole.a = a.moves; drawWhole();
  const back = simplify([...w.moves, ...a.moves]), b = isSolved(cube) ? { moves: [] } : await ask('short', { state: cube, ms: 2000 }); if (!live()) return;
  wish.whole.b = b.moves.length <= back.length ? b.moves : back; drawWhole();
}
function drawWhole() {
  const x = wish.whole, w = way(), out = [], put = (b, p) => out.push(el('p', {}, txt('b', b), ' ' + p)); if (!x) return;
  if (isSolved(x.after)) put(tt`Khối đã hoàn thành.`, tt`Lần chuyển này cũng là bước cuối của cả khối.`);
  else if (!x.a) put(tt`Đang tính lời giải cho cả khối…`, '');
  else {
    const n = w.moves.length, a = x.a.length;
    put(tt`Còn ${a} lần xoay.`, tt`Đó là lời giải ngắn nhất tìm được từ trạng thái mới. Cộng ${n} lần vừa chuyển là ${n + a} lần.`);
    if (x.b && x.b.length) {
      const b = x.b.length, k = homeStep(x.b), name = pieceName(wish.cube, Wish.pieceOf[wish.from]), at = !k ? '' : ' ' + tt`Trong lời giải đó, viên ${name} về đúng chỗ ở bước ${k}.`;
      if (n + a > b) put(tt`Giải thẳng chỉ cần ${b} lần.`, tt`Không chuyển riêng ô này thì bớt được ${n + a - b} lần xoay.` + at + ' ' + tt`Muốn nhanh, đừng đưa từng ô về chỗ. Hãy chọn những lần xoay đưa nhiều viên về cùng lúc.`);
      else put(tt`Giải thẳng cũng cần ${b} lần.`, tt`Lần chuyển này không làm cả lời giải dài thêm.` + at);
    }
  }
  if (x.faces && !isSolved(x.after)) {
    const f = x.faces.reduce((p, q) => (q.moves < p.moves ? q : p)), t = f.stages.filter((s) => s.id !== 'hold').flatMap((s) => s.tasks)[0], have = f.edges + f.corners;
    put(tt`Giải từng bước thì bắt đầu từ mặt ${COLOR[f.face]}.`, (have ? tt`Mặt này đã có ${have} viên đúng chỗ, cả khối cần khoảng ${f.moves} lần xoay.` : tt`Cả khối cần khoảng ${f.moves} lần xoay.`) + (t ? ' ' + tt`Việc đầu tiên: ${t.see}` : ''));
  }
  $('wWhole').replaceChildren(...out);
}
/* Bước mà từ đó trở đi viên đang chọn nằm yên ở chỗ đúng, trong một lời giải của cả khối. */
function homeStep(moves) { let k = moves.length; const home = wish.plan.home; while (k > 0 && trackOf(wish.from, moves, k - 1) === home) k--; return k; }

/* ---------- Xoay về trạng thái cũ ----------
   kind: wish (lượt đang xem), undo (lượt vừa chốt), origin (về lúc vừa quét). */
$('wBack').onclick = () => { wish.back = { start: wishAfter(), moves: invAlg(way().moves), kind: 'wish' }; phase('back'); };
$('wUndoLast').onclick = () => { const x = wish.log[wish.log.length - 1]; wish.back = { start: wish.cube, moves: invAlg(x.way.moves), kind: 'undo', x }; phase('back'); };
/* Khối thật đã về như cũ: lấy lại lượt vừa rồi để tự làm lại hoặc chọn ô khác. */
function takeBack(again) {
  const { kind, x } = wish.back;
  if (kind === 'undo') { wish.log.pop(); Object.assign(wish, { cube: x.cube, from: x.from, to: x.to, way: 0, plan: { ways: [x.way], partial: true } }); }
  if (!again) { unpick(); return phase('pick'); }
  wish.open = way().parts.map(() => 0); wish.checked = false; saveWish(); phase('try');
}
function drawBack() {
  const { moves, kind, hold, no } = wish.back, all = kind === 'origin', n = turnsOf(moves);
  $('wUndoT').textContent = kind === 'fix' ? tt`Gỡ chỗ nhầm.` : all ? tt`Về lúc vừa quét.` : tt`Về trước lượt này.`;
  $('wUndoP').textContent = kind === 'fix' ? tt`Làm ${n} lần xoay này để khối về lúc trước chỗ nhầm, rồi làm tiếp từ bước ${no}.` : tt`Làm lần lượt ${n} lần xoay này trên khối thật.` + (hold ? ' ' + tt`Bước đầu chỉ là xoay cả khối để cầm mặt trắng ở trên, mặt xanh lá phía trước.` : '');
  $('wUndoA').replaceChildren(...moves.map((m, k) => el('button', { textContent: m, onclick: () => wp.go(k) })));
  wp.endText = kind === 'fix' ? tt`Đã gỡ xong chỗ nhầm` : tt`Khối đã trở lại như cũ`; wp.load(wish.back.start, moves, { idx: startAt() });
}
async function rewindAll() {
  const inWish = !$('v-wish').hidden, now = onScreen(), to = store.origin, ps = inWish ? wish.phase : ''; sp.stop(); wp.stop();
  if (now === to) return toast(tt`Khối đang ở đúng trạng thái lúc vừa quét.`);
  if (!to) return;
  const whole = !inWish && sol.cube === to, first = wish.log[0]?.cube || wish.cube;
  const done = whole ? sp.moves.slice(0, sp.i) : inWish && first === to && ps !== 'back' ? [...wish.log.flatMap((x) => x.way.moves), ...(ps === 'guide' ? wp.moves.slice(0, wp.i) : [])] : null, short = done && simplify(done);
  const r = whole && sol.short && isSolved(now) ? { hold: parseAlg(Wish.hold(now, SOLVED)), moves: invAlg(sol.short) } : short && short.length <= 12 && !short.some(isRotation) ? { hold: [], moves: invAlg(short) } : await ask('path', { from: now, to });
  if (store.origin !== to) return;
  wish.back = { start: now, moves: [...r.hold, ...r.moves], hold: r.hold.length > 0, kind: 'origin', prev: inWish ? ps : 'solve' }; wish.phase = 'back';
  if (inWish) { drawWish(); toTop(); } else go('chuyen-o');
}
$('wEndBack').onclick = rewindAll;
/* Bỏ dở việc xoay về: quay lại đúng chỗ vừa rời đi. */
function leaveBack() { const { kind, prev, at } = wish.back; if (kind === 'fix') return afterFix(at); if (kind === 'undo') return phase('pick'); if (kind === 'wish') return phase('guide'); if (prev === 'solve') { wish.phase = 'pick'; return go('loi-giai'); } phase(prev); }

/* ---------- Khối thật khác hình ----------
   Hỏi màu vài ô để thu hẹp những chỗ có thể đã nhầm, cho xem hình để xác nhận, rồi chỉ cách gỡ và làm tiếp từ chỗ nhầm. */
const WRONG = {
  same: () => tt`Giống hình, không nhầm`,  skip: () => tt`Quên xoay cả khối`, other: () => tt`Xoay cả khối ngược chiều`,
  miss: (n) => tt`Bỏ sót bước ${n}`, back: (n) => tt`Bước ${n} xoay ngược chiều`, half: (n) => tt`Bước ${n} mới xoay một phần tư`,
};
function openFix() {
  const p = $('v-wish').hidden ? sp : wp, i = p.i, now = p.states[i], no = (k) => Fix.layers(p.moves.slice(0, k)) + 1; p.stop();
  // mọi hình đều cầm cùng một kiểu với khối đang hiện, để chỉ còn phải so màu
  let list = [...Fix.guesses(p.states, p.moves, i), { id: 'same', state: now }].map((g) => ({ ...g, look: applyAlg(g.state, Wish.hold(g.state, now)) })), asked = 0;
  const show = () => {
    const c = list.length > 2 && asked < 5 ? Fix.askCell(list) : -1, q = c >= 0; $('fixAsk').hidden = !q; $('fixList').hidden = q; $('fixScan').hidden = q;
    if (q) {
      $('fixT').textContent = tt`Ô có dấu hỏi màu gì?`; $('fixP').textContent = tt`Cầm khối thật với tâm ${COLOR[now[4]]} ở trên, tâm ${COLOR[now[22]]} ở phía trước, rồi chọn màu bạn thấy ở ô đó.`;
      $('fixCv').dataset.cell = c; const blank = [...now].map((x, j) => (j % 9 === 4 ? x : 'X')).join(''); onSize($('fixCv'), () => paintCube($('fixCv'), blank, { names: { [c]: '?' }, mark: (j) => (j === c ? PINK : null), shadow: false, zoom: 0.96 }));
      return $('fixPal').replaceChildren(...[...'UDFBRL'].map((f) => { const dot = el('i'); dot.style.background = PAINT[f]; return el('button', { onclick: () => { asked++; list = list.filter((g) => g.look[c] === f); show(); } }, dot, COLOR[f]); }));
    }
    $('fixT').textContent = list.length > 1 ? tt`Khối của bạn giống hình nào?` : list.length ? tt`Khối của bạn giống hình này?` : tt`Chưa nhận ra chỗ nhầm.`;
    $('fixP').textContent = list.length ? tt`Bấm vào hình giống để xem cách gỡ.` : tt`Có thể đã nhầm nhiều hơn một chỗ. Lúc này quét lại khối là chắc nhất.`;
    $('fixScan').textContent = list.length ? tt`Không giống, quét lại` : tt`Quét lại`; $('fixScan').classList.toggle('soft', !!list.length);
    $('fixList').replaceChildren(...list.slice(0, 6).map((g) => { const cv = el('canvas'); onSize(cv, () => paintCube(cv, g.look, { ghost: true, zoom: 0.76, shadow: false })); return el('button', { className: 'tile', look: g.look, onclick: async () => { if (g.id !== 'same') { grip = Fix.gripOf(now); $('fixList').querySelectorAll('button').forEach((b) => (b.disabled = true)); await startFix(p, g, no(g.k)); } $('fix').close(); } }, cv, WRONG[g.id](g.k === undefined ? 0 : no(g.k))); }));
  };
  $('fixScan').onclick = () => { $('fix').close(); newScan(); }; $('fix').showModal(); $('fix').scrollTop = 0; show();
}
async function startFix(p, g, no) {
  const prev = p === sp ? 'solve' : wish.phase, home = p.states[g.k];
  if (!g.undo.length) { p.go(g.k, true); return toast(tt`Làm lại từ bước này là khối khớp hình.`); }
  if (prev === 'solve' && store.mode === 'pro' && turnsOf(g.undo) > 3) { openSolve(upright(g.state)); return toast(tt`Đây là lời giải mới, tính từ khối đang có trên tay bạn.`); }
  let moves = g.undo; if (turnsOf(moves) > 9) { $('fixP').textContent = tt`Đang tìm…`; const r = await ask('path', { from: g.state, to: home }); if (!$('fix').open) return; if (r.moves.length < turnsOf(moves)) moves = [...r.hold, ...r.moves]; }
  wish.back = { start: g.state, moves, kind: 'fix', prev, at: g.k, no }; wish.phase = 'back'; if (prev === 'solve') go('chuyen-o'); else { drawWish(); toTop(); }
}
/* Trở lại đúng dãy bước đang làm dở. */
function afterFix(at) { const { prev } = wish.back; if (prev === 'solve') { wish.phase = 'pick'; go('loi-giai'); sp.go(at, true); } else { wish.start = at; phase('guide'); } }
$('fixClose').onclick = () => $('fix').close();
$('fix').onclick = (e) => { if (e.target === $('fix')) $('fix').close(); };

/* ---------- Tự làm lại ---------- */
function drawTry() {
  const w = way(), steps = stepsOf(w), n = steps.length;
  $('wTryP').textContent = tt`Đưa ô ${colourAt(wish.from)} từ ${spot(wish.from)} tới ${spot(wish.to)}. Tự xoay trên khối thật trước, bí ở đâu thì mở gợi ý ở đó.`;
  $('wHints').replaceChildren(...steps.map((s, k) => {
    const lv = wish.open[k], li = el('li', {}, txt('b', n > 1 ? tt`Bước ${k + 1}` : tt`Bước duy nhất`));
    if (lv > 0) li.append(txt('p', s.hint));
    if (lv > 1) li.append(el('div', { className: 'tiles' }, ...s.moves.map((m, j) => wishTile(s.a + j, m))));
    if (lv < 2) li.append(el('button', { className: 'btn soft', textContent: lv ? tt`Xem cách xoay` : tt`Gợi ý cách nghĩ`, onclick: () => { wish.open[k] = lv + 1; drawTry(); if (lv === 1) wp.go(s.a); } }));
    return li;
  }));
  const used = wish.open.filter((v) => v > 1).length;
  $('wTryEnd').hidden = !wish.checked; $('wTryEnd').textContent = tt`Khối của bạn phải giống hình 3D ở đây.` + ' ' + (used ? tt`Bạn đã xem ${used}/${n} bước. Thử lại lần nữa mà không mở bước nào.` : tt`Bạn chưa phải xem bước nào. Nếu khớp hình thì bạn đã nắm được cách nghĩ này.`);
  if (wp.moves !== w.moves || wp.states[0] !== wish.cube) { wp.endText = tt`Kết quả cần đạt`; wp.load(wish.cube, w.moves, {}); } else wp.changed();
}

/* ---------- Xong cả khối ---------- */
function drawEnd() {
  const n = wish.log.length, t = logTurns();
  $('wEndP').textContent = n ? tt`Bạn đã giải khối bằng ${n} lượt chuyển, tổng cộng ${t} lần xoay.` : tt`Sáu mặt đều một màu, không còn bước nào.`;
  $('wEndLog').hidden = !n; $('wEndLog').replaceChildren(...logRows()); $('wEndBack').hidden = !store.origin || isSolved(store.origin);
  wp.idleText = tt`Khối đã hoàn thành`; wp.load(wish.cube, []); wp.dock('ask', [tt`Quét khối khác`, newScan]);
  if (n && wish.log[0].cube === store.origin) { const cube = store.origin; ask('short', { state: cube, ms: 2500 }).then((r) => { if (wish.phase === 'end' && store.origin === cube && r.moves.length < t) $('wEndP').textContent += ' ' + tt`Lời giải ngắn nhất tìm được cho khối này là ${r.moves.length} lần.`; }); }
}

function drawWish() {
  const ph = wish.phase; wp.stop(); for (const [id, k] of [['wPick', 'pick'], ['wGuide', 'guide'], ['wUndo', 'back'], ['wTry', 'try'], ['wEnd', 'end']]) $(id).hidden = ph !== k;
  ({ pick: drawPick, guide: drawGuide, back: drawBack, try: () => { wp.moves = []; drawTry(); }, end: drawEnd })[ph]();
}
/* Trong lúc tự làm, khối 3D chỉ hiện mũi tên của những bước đã mở. */
const hiddenStep = () => { if (wish.phase !== 'try' || wish.checked) return false; let k = 0; return wish.open.every((lv, j) => { const a = k; k += way().parts[j].moves.length; return !(wp.i >= a && wp.i < k && lv > 1); }); };
wp.quiet = hiddenStep;
wp.marks = (k) => {
  if (wish.phase === 'end' || (wish.phase === 'back' && /origin|fix/.test(wish.back.kind))) return null;
  const moves = wp.moves, back = wish.phase === 'back', x = back && wish.back.kind === 'undo' ? wish.back.x : wish; if (x.from === null) return null; const a = back ? x.to : x.from, b = back ? x.from : x.to, at = trackOf(a, moves, k);
  return (i) => (i === at ? PINK : i === b ? WHITE : null);
};
wp.onChange = () => {
  if (!wp.moves.length) return wp.ui('');
  const ph = wish.phase, k = wp.i, n = wp.moves.length, end = k >= n;
  if (ph === 'guide') wp.dock(end ? 'end' : 'run', isSolved(wishAfter()) ? [tt`Hoàn thành`, nextWish] : [tt`Chọn ô tiếp theo`, nextWish], end ? [tt`Khối của mình khác hình`, openFix] : null);
  else if (ph === 'back' && wish.back.kind === 'fix') wp.dock(end ? 'end' : 'run', [tt`Làm tiếp`, () => afterFix(wish.back.at)]);
  else if (ph === 'back') { const all = wish.back.kind === 'origin'; wp.dock(end ? 'end' : 'run', all ? [tt`Khối đã như cũ`, () => { wish.log = []; wish.phase = 'pick'; enter(store.mode, store.origin); }] : [tt`Tự làm lại ô này`, () => takeBack(true)], all || !end ? null : [tt`Chọn ô khác`, () => takeBack(false)]); }
  else if (ph === 'try') wp.dock(wish.checked ? 'end' : 'ask', wish.checked ? [tt`Chọn ô tiếp theo`, nextWish] : [tt`Mình làm xong, so kết quả`, () => { wish.checked = true; wp.go(n); drawTry(); }], wish.checked ? [tt`Làm lại lần nữa`, () => $('wBack').click()] : null);
  if (hiddenStep()) return wp.ui('', tt`Tự nghĩ bước tiếp theo`);
  let note = end ? (ph === 'guide' && !isSolved(wishAfter()) ? tt`Khối thật giống hình này thì chọn ô tiếp theo` : '') : stepNo(wp);
  if (!end && !(ph === 'back' && /origin|fix/.test(wish.back.kind))) { const x = ph === 'back' && wish.back.kind === 'undo' ? wish.back.x : wish, a = ph === 'back' ? x.to : x.from, p = trackOf(a, wp.moves, k), q = trackOf(a, wp.moves, k + 1); note += p === q ? tt`. Ô khung hồng đứng yên` : tt`. Ô khung hồng sang ${spot(q)}`; }
  wp.ui(note);
  const tiles = ph === 'back' ? [...$('wUndoA').children] : ph === 'guide' ? wish.tiles : [];
  const here = cur(wp); tiles.forEach((b, j) => { if (j === here && !b.classList.contains('on')) follow(b); b.classList.toggle('on', j === here); b.classList.toggle('past', j < here); });
};

/* ====================================================================
   Bài học
   ==================================================================== */
function showList() {
  const n = LESSONS.filter((l) => store.lessons.includes(l.id)).length; $('listP').textContent = n ? tt`Đã học ${n}/${LESSONS.length} bài.` : tt`${LESSONS.length} bài, từ lần xoay đầu tiên đến CFOP.`;
  $('path').replaceChildren(...LEVELS.flatMap((l) => [txt('h3', tr(l.name)), txt('p', tr(l.goal)), el('ol', {}, ...LESSONS.filter((x) => x.level === l.id).map((x) => el('li', {}, el('a', { href: '#hoc-' + x.id }, txt('span', tr(x.title)), ...(store.lessons.includes(x.id) ? [txt('small', tt`Đã học`)] : [])))))]));
}
const lp = buildStage($('lesStage'), 'ls'); lp.endText = 'Xong'; lp.idleText = 'Kéo khối để xem mọi phía';
let lesson = null, lpNote = '';
lp.onChange = () => { lp.dock(lp.moves.length ? 'run' : ''); lp.ui(lpNote); const row = $('lsA'); [...row.children].forEach((b, k) => { b.classList.toggle('on', k === lp.i); if (k === lp.i) row.scrollLeft = b.offsetLeft - row.offsetLeft - row.clientWidth / 2; }); };
function playDemo(d, card, start = true) {
  document.querySelectorAll('#les .on').forEach((x) => x.classList.remove('on')); card?.classList.add('on');
  const alg = parseAlg(d.alg), inv = invAlg(alg); lpNote = tr(d.name);
  $('lsA').replaceChildren(...alg.map((m, k) => el('button', { textContent: m, onclick: () => lp.go(k) })));
  lp.load(applyAlg(BASE, inv), alg, { mask: applyAlg(FOCUS[d.focus], inv) });
  if (start && alg.length) lp.play();
}
const F2L = Human.f2lCases();
const SETS = { F2L, OLL, PLL };
const FOCUS_OF = { F2L: 'pair', OLL: 'oll', PLL: 'pll' };
function drawCase(cv, kind, alg, size) {
  const s = applyAlg(BASE, invAlg(alg));
  if (kind === 'F2L') paintCube(cv, s, { dim: dimBy(applyAlg(FOCUS.pair, invAlg(alg))), shadow: false, zoom: 1.12 });
  else drawTop(fitCanvas(cv, size, size), size, s, kind.toLowerCase(), alg);
}
function algCard(kind, c) {
  const cv = el('canvas'), know = el('button', { className: 'know' }), card = el('div', { className: 'alg' });
  const play = () => playDemo({ name: `${c.id}, ${tr(c.group).toLowerCase()}`, alg: c.alg, focus: FOCUS_OF[kind] }, card);
  const mark = () => { const k = store.algs.includes(c.id); know.textContent = k ? tt`Đã thuộc` : tt`Đánh dấu đã thuộc`; know.setAttribute('aria-pressed', k); };
  know.onclick = () => { store.algs = store.algs.includes(c.id) ? store.algs.filter((x) => x !== c.id) : [...store.algs, c.id]; save(); mark(); card.dispatchEvent(new Event('mark', { bubbles: true })); };
  const pic = el('button', { onclick: play }, cv); pic.setAttribute('aria-label', tt`Phát ${c.id}`);
  const t = el('button', { className: 't', onclick: play }, el('b', { textContent: c.id }), el('span', { textContent: tr(c.group) }), el('code', { textContent: c.alg }));
  card.append(pic, el('div', {}, t, know)); mark(); lazy(cv, () => drawCase(cv, kind, c.alg, 84)); return card;
}
const BLOCK = {
  p: (t) => el('p', { textContent: tr(t) }), tip: (t) => el('p', { className: 'tip', textContent: tr(t) }), list: (a) => el('ul', {}, ...a.map((t) => el('li', { textContent: tr(t) }))),
  demos: (a) => el('div', { className: 'demos' }, ...a.map((d) => {
    const cv = el('canvas'), b = el('button', { className: 'demo' }, cv, el('b', { textContent: tr(d.name) })); if (d.alg) b.append(el('code', { textContent: d.alg })); b.append(el('span', { textContent: tr(d.note) }));
    b.onclick = () => playDemo(d, b); b.demo = d; const inv = invAlg(d.alg); lazy(cv, () => paintCube(cv, applyAlg(BASE, inv), { dim: dimBy(applyAlg(FOCUS[d.focus], inv)), arrow: parseAlg(d.alg)[0], shadow: false, zoom: 0.98 })); return b;
  })),
  moves: () => {
    const box = el('div', { className: 'keys' });
    for (const [name, list] of [[tt`Sáu mặt`, 'URFDLB'], [tt`Lớp giữa`, 'MES'], [tt`Hai lớp cùng lúc`, 'rludfb'], [tt`Xoay cả khối`, 'xyz']]) {
      box.append(el('h3', { textContent: name }));
      for (const f of list) for (const s of list === 'URFDLB' ? ['', "'", '2'] : ['', "'"]) { const m = f + s; box.append(el('button', { onclick: () => { lpNote = tt`Bấm kí hiệu khác để xoay tiếp`; const st = lp.states[lp.i]; $('lsA').replaceChildren(); lp.load(st, [m]); lp.step(1); } }, el('b', { textContent: m }), describeMove(m))); }
    }
    return box;
  },
  algs: (kind, b) => {
    const list = b.ids ? SETS[kind].filter((c) => b.ids.includes(c.n)) : SETS[kind], wrapBox = el('div'), grid = el('div', { className: 'algs' });
    const cards = list.map((c) => [c, algCard(kind, c)]); grid.append(...cards.map((x) => x[1])); wrapBox.append(grid);
    if (!b.ids) {
      const groups = [...new Set(list.map((c) => c.group))], sel = el('select', { id: 'group' }), only = el('input', { type: 'checkbox', id: 'only' }), count = el('span', { className: 'mute' });
      sel.setAttribute('aria-label', tt`Lọc theo nhóm`); sel.append(new Option(tt`Tất cả các nhóm`, ''), ...groups.map((g) => new Option(tr(g), g)));
      const apply = () => { let n = 0; for (const [c, card] of cards) { const k = store.algs.includes(c.id); if (k) n++; card.hidden = (sel.value && c.group !== sel.value) || (only.checked && k); } count.textContent = tt`Đã thuộc ${n}/${list.length}`; };
      sel.onchange = only.onchange = apply; wrapBox.addEventListener('mark', apply); apply();
      wrapBox.prepend(Object.assign(el('div', { className: 'filter' }, sel, el('label', { className: 'check' }, only, tt`Chỉ hiện công thức chưa thuộc`), count), { style: 'margin-bottom:16px' }));
    }
    return wrapBox;
  },
};
function openLesson(id) {
  lesson = LESSONS.find((l) => l.id === id) || LESSONS[0];
  const i = LESSONS.indexOf(lesson), next = LESSONS[i + 1];
  const body = lesson.blocks.map((b) => { const k = Object.keys(b)[0]; return BLOCK[k](b[k], b); });
  const foot = el('div', { className: 'foot' }, el('button', { className: 'btn', textContent: next ? tt`Đã hiểu, sang bài sau` : tt`Đã hiểu, vào luyện tập`, onclick: () => { if (!store.lessons.includes(lesson.id)) store.lessons.push(lesson.id); save(); location.hash = next ? 'hoc-' + next.id : 'luyen'; } }));
  if (i) foot.append(el('button', { className: 'btn soft', textContent: tt`Bài trước`, onclick: () => (location.hash = 'hoc-' + LESSONS[i - 1].id) }));
  $('les').replaceChildren(txt('h1', tr(lesson.title)), txt('p', tr(lesson.lead), 'lead'), ...body, foot);
  const first = $('les').querySelector('.demo'), al = lesson.blocks.find((b) => b.algs);
  lp.stop();
  if (first) playDemo(first.demo, first, false);
  else if (al) { const c = SETS[al.algs].find((x) => !al.ids || al.ids.includes(x.n)); playDemo({ name: `${c.id}, ${tr(c.group).toLowerCase()}`, alg: c.alg, focus: FOCUS_OF[al.algs] }, $('les').querySelector('.alg'), false); }
  else { lpNote = tt`Bấm một kí hiệu trong bảng`; $('lsA').replaceChildren(); lp.load(BASE, []); }
}

/* ====================================================================
   Luyện tập
   ==================================================================== */
function showPractice() {
  if (!scr) { newScramble(); nextDrill(); }
  $('prTime').hidden = store.tab !== 'time'; $('prQuiz').hidden = store.tab === 'time'; document.querySelectorAll('#prTabs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === store.tab)); drawTimes();
}
document.querySelectorAll('#prTabs button').forEach((b) => (b.onclick = () => { store.tab = b.dataset.tab; save(); showPractice(); }));
let scr = null, scrState = SOLVED;
const clock = { on: false, t0: 0, arm: 0, raf: 0 };
const fmt = (ms) => { const s = Math.floor(ms / 10) / 100, m = Math.floor(s / 60); return m ? `${m}:${(s - m * 60).toFixed(2).padStart(5, '0')}` : s.toFixed(2); };
onSize($('scrCv'), () => paintCube($('scrCv'), scrState, { ghost: true, zoom: 0.76 }));
function newScramble() { scr = randomScramble(20); scrState = applyAlg(SOLVED, scr); $('scramble').textContent = scr.join(' '); painters.get($('scrCv'))(); }
/* Trung bình kiểu thi đấu: bỏ lần nhanh nhất và chậm nhất. */
function avg(n) { const a = store.times.slice(-n).map((x) => x.t); if (a.length < n) return null; a.sort((p, q) => p - q); return a.slice(1, -1).reduce((p, q) => p + q, 0) / (n - 2); }
function drawTimes() {
  const t = store.times, f = (v) => (v == null ? '–' : fmt(v));
  $('stats').innerHTML = [[tt`Số lượt`, t.length], [tt`Nhanh nhất`, f(t.length ? Math.min(...t.map((x) => x.t)) : null)], [tt`Trung bình 5`, f(avg(5))], [tt`Trung bình 12`, f(avg(12))]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('log').replaceChildren(...(t.length ? t.map((x, i) => [x, i]).slice(-24).reverse().map(([x, i]) => { const b = el('button', { textContent: fmt(x.t), title: x.s, onclick: () => { store.times.splice(i, 1); save(); drawTimes(); toast(tt`Đã xóa lượt ${fmt(x.t)}.`); } }); b.setAttribute('aria-label', tt`${fmt(x.t)}, bấm để xóa`); return b; }) : [txt('p', tt`Xáo khối theo công thức phía trên rồi bấm giờ. Bấm vào một kết quả để xóa nó.`, 'note')]));
}
function clockDown() { if (clock.on) { clock.on = false; clock.done = performance.now(); const t = clock.done - clock.t0; cancelAnimationFrame(clock.raf); $('clockT').textContent = fmt(t); store.times.push({ t, s: scr.join(' ') }); save(); drawTimes(); newScramble(); $('clockS').textContent = tt`Giữ để chuẩn bị lượt tiếp theo`; return; } if (clock.done && performance.now() - clock.done < 400) return; clock.arm = 1; $('clock').classList.add('arm'); $('clockT').textContent = '0.00'; $('clockS').textContent = tt`Thả ra để bắt đầu`; }
function clockUp() { if (!clock.arm) return; clock.arm = 0; $('clock').classList.remove('arm'); clock.on = true; clock.t0 = performance.now(); $('clockS').textContent = tt`Bấm để dừng`; const tick = () => { if (!clock.on) return; $('clockT').textContent = fmt(performance.now() - clock.t0); clock.raf = requestAnimationFrame(tick); }; tick(); }
$('clock').addEventListener('pointerdown', (e) => { e.preventDefault(); $('clock').focus({ preventScroll: true }); $('clock').setPointerCapture(e.pointerId); clockDown(); });
$('clock').addEventListener('pointerup', clockUp); $('clock').addEventListener('contextmenu', (e) => e.preventDefault());
$('clock').addEventListener('pointercancel', () => { clock.arm = 0; $('clock').classList.remove('arm'); });
$('newScr').onclick = newScramble; $('solveScr').onclick = () => openCube(scrState);

const drill = { c: null, kind: 'OLL', state: SOLVED };
const DRILLS = { OLL2: ['OLL', [21, 22, 23, 24, 25, 26, 27, 44, 45, 2]], PLL2: ['PLL', ['T', 'Y', 'Ua', 'Ub', 'H', 'Z']], F2L: ['F2L'], OLL: ['OLL'], PLL: ['PLL'] };
onSize($('drillCv'), () => drill.c && paintCube($('drillCv'), drill.state, { dim: dimBy(drill.mask), zoom: 1.06 }));
function nextDrill() {
  const [kind, ids] = DRILLS[store.set], pool = SETS[kind].filter((c) => (!ids || ids.includes(c.n)) && c !== drill.c), bag = pool.flatMap((c) => (store.algs.includes(c.id) ? [c] : [c, c, c])); // chưa thuộc thì được hỏi nhiều gấp ba
  const c = bag[Math.floor(Math.random() * bag.length)], inv = invAlg(c.alg); Object.assign(drill, { c, kind, state: applyAlg(BASE, inv), mask: applyAlg(FOCUS[FOCUS_OF[kind]], inv) }); painters.get($('drillCv'))();
  askDrill();
}
function askDrill() {
  $('drill').replaceChildren(txt('p', tt`Tự làm trên khối thật rồi mở đáp án.`, 'lead'), el('button', { className: 'btn', textContent: tt`Xem đáp án`, onclick: showDrill }), el('button', { className: 'txt', textContent: tt`Bỏ qua`, onclick: nextDrill }));
}
function showDrill() {
  const c = drill.c, set = (known) => { store.algs = store.algs.filter((x) => x !== c.id); if (known) store.algs.push(c.id); save(); nextDrill(); };
  $('drill').replaceChildren(txt('b', `${c.id}, ${tr(c.group).toLowerCase()}`), txt('code', c.alg), el('div', { className: 'go' }, el('button', { className: 'btn', textContent: tt`Mình đã thuộc`, onclick: () => set(true) }), el('button', { className: 'btn soft', textContent: tt`Chưa thuộc`, onclick: () => set(false) })));
}
$('set').value = store.set; $('set').onchange = (e) => { store.set = e.target.value; save(); nextDrill(); };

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
  const midway = !sol.plan; setLang(b.dataset.lang); drawModes(); sol.faces = sol.cfop = null; $('finderMsg').hidden = !cam.stream; $('toast').hidden = true; wish.hint = ''; wish.whole = wish.key = null;
  if (!cam.stream) { $('gateMsg').textContent = tr('Camera chỉ dùng để đọc màu. Hình ảnh ở lại trên máy của bạn.'); $('camOn').textContent = tr('Bật camera'); }
  const at = wp.i, stay = !$('v-wish').hidden && (wish.phase === 'guide' || wish.phase === 'back'); if (stay) wish.start = at; route();
  if (!$('v-solve').hidden && sol.cube) showSolve(midway); if (drill.c) askDrill(); $('clockS').textContent = tr('Giữ phím cách hoặc giữ ngón tay ở đây, thả ra để bắt đầu');
}));

/* ---------- Nút quay lại và trình đơn, đổi theo trang ---------- */
function goBack() {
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
};
function closeMenu() { if ($('menu').hidden) return false; $('menu').hidden = true; $('more').setAttribute('aria-expanded', false); return true; }
$('more').onclick = () => {
  if (closeMenu()) return;
  $('menu').replaceChildren(...MENU[current]().map((x) => { if (!x) return el('hr'); const [t, run, { on, off } = {}] = x, b = el('button', { textContent: t, disabled: !!off, onclick: () => { closeMenu(); run(); } }); b.setAttribute('role', on === undefined ? 'menuitem' : 'menuitemcheckbox'); if (on !== undefined) b.setAttribute('aria-checked', on); return b; }));
  $('menu').hidden = false; $('more').setAttribute('aria-expanded', true); $('menu').querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
};
addEventListener('pointerdown', (e) => { if (!e.target.closest('#menu,#more')) closeMenu(); });

/* ---------- Chuyển trang ---------- */
const VIEWS = { giai: 'v-home', quet: 'v-scan', mau: 'v-edit', 'loi-giai': 'v-solve', 'chuyen-o': 'v-wish', hoc: 'v-list', bai: 'v-hoc', luyen: 'v-luyen' };
const TITLE = { quet: 'Quét khối', mau: 'Kiểm tra màu', 'loi-giai': 'Khối của bạn', 'chuyen-o': 'Khối của bạn', bai: 'Bài học' };
let current = '', shown = '';
const go = (h) => { if (location.hash.slice(1) === h) route(); else location.hash = h; };
function route() {
  let h = location.hash.slice(1), arg = null;
  if (h.startsWith('hoc-')) { arg = h.slice(4); h = 'bai'; }
  if (!VIEWS[h]) h = 'giai';
  if (h === 'loi-giai') { if (store.mode === 'wish') { store.mode = 'new'; drawModes(); } if (!sol.cube) { if (store.cube) { openSolve(store.cube, true); return; } h = 'giai'; } }
  if (h === 'chuyen-o') {
    if (!wish.cube && wish.phase !== 'back') { const w = store.wish; if (w?.cube) { Object.assign(wish, { log: [], ...w, plan: null, phase: isSolved(w.cube) ? 'end' : 'pick' }); } else h = 'giai'; }
    if (h !== 'giai' && !(wish.phase === 'back' && wish.back.prev === 'solve') && store.mode !== 'wish') { store.mode = 'wish'; save(); drawModes(); }
  }
  const deep = h in TITLE; current = h; closeMenu(); if ($('fix').open) $('fix').close();
  for (const k in VIEWS) $(VIEWS[k]).hidden = k !== h;
  document.body.classList.toggle('deep', deep); $('back').hidden = !deep; document.querySelector('.brand').hidden = deep; $('title').textContent = deep ? tr(TITLE[h]) : ''; $('more').hidden = !MENU[h];
  document.querySelectorAll('nav a').forEach((a) => { const k = a.hash.slice(1), on = k === h || (k === 'giai' && deep && h !== 'bai') || (k === 'hoc' && h === 'bai'); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  if (h !== 'quet') { camStop(); $('gate').hidden = false; $('finderMsg').hidden = true; }
  if (h !== 'loi-giai') sp.stop(); if (h !== 'chuyen-o') wp.stop(); if (h !== 'bai') lp.stop();
  ({ giai: showHome, quet: showStep, mau: drawNet, 'chuyen-o': drawWish, hoc: showList, bai: () => openLesson(arg), luyen: showPractice, 'loi-giai': () => {} })[h]();
  if (shown !== h + arg) scrollTo(0, 0); shown = h + arg; fitDock();
}
addEventListener('hashchange', route); small.addEventListener('change', fitDock);
addEventListener('keydown', (e) => {
  if ($('fix').open) return;
  if (e.key === 'Escape' && closeMenu()) return $('more').focus();
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox') return;
  const p = !$('v-solve').hidden ? sp : !$('v-wish').hidden && !hiddenStep() ? wp : !$('v-hoc').hidden ? lp : null;
  if (p && e.key === 'ArrowRight') { e.preventDefault(); p.stop(); p.step(1); } else if (p && e.key === 'ArrowLeft') { e.preventDefault(); p.stop(); p.step(-1); }
  else if (e.code === 'Space') { if (p && p.moves.length && !/BUTTON|SUMMARY/.test(e.target.tagName)) { e.preventDefault(); p.play(); } else if (!$('v-luyen').hidden && store.tab === 'time' && (e.target === document.body || e.target === $('clock'))) { e.preventDefault(); if (!e.repeat) clockDown(); } }
});
addEventListener('keyup', (e) => { if (e.code === 'Space' && !$('v-luyen').hidden && clock.arm) { e.preventDefault(); clockUp(); } });
setLang(LANG); drawModes();
document.addEventListener('visibilitychange', () => { if (document.hidden) { sp.stop(); wp.stop(); lp.stop(); flush(); } });
route();
