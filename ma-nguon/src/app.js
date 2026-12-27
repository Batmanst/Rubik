const $ = (id) => document.getElementById(id);
const COLOR = { U: 'trắng', R: 'đỏ', F: 'xanh lá', D: 'vàng', L: 'cam', B: 'xanh dương' };
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

/* ---------- Dữ liệu nhớ trên máy ---------- */
const store = { cube: null, mode: 'new', start: '', idx: 0, lessons: [], algs: [], times: [], set: 'OLL2', speed: 5, ghost: false };
try { Object.assign(store, JSON.parse(localStorage.getItem('rubik.v1') || '{}')); } catch (e) { /* trình duyệt chặn lưu trữ thì chạy không nhớ */ }
const save = () => { try { localStorage.setItem('rubik.v1', JSON.stringify(store)); } catch (e) { /* bỏ qua */ } };

let toastT;
function toast(msg) { $('toast').textContent = msg; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => ($('toast').hidden = true), 4200); }

/* ---------- Bộ giải chạy ở luồng riêng để giao diện không khựng ----------
   ask(việc, tham số, onStep): xem JOBS; onStep nhận lời giải ngắn dần của việc 'short'. */
const ask = (() => {
  let blocked = false;
  const lanes = { think: null, short: null };
  function open(name) {
    const lane = (lanes[name] = { wait: {}, seq: 0, w: null });
    if (!blocked) try {
      const src = `${$('lib').textContent}\nonmessage=(e)=>{const {id,job,args}=e.data;const out=JOBS[job](args,(m)=>postMessage({id,step:m}));postMessage({id,out});};${name === 'short' ? 'TwoPhase.warm();' : ''}`;
      lane.w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      lane.w.onmessage = (e) => { const { id, step, out } = e.data, j = lane.wait[id]; if (!j) return; if (step) { j.step?.(step); return; } delete lane.wait[id]; j.ok(out); };
      lane.w.onerror = () => { blocked = true; lane.w = null; for (const k in lane.wait) local(lane.wait[k]); lane.wait = {}; };
    } catch (e) { blocked = true; }
    return lane;
  }
  const local = (j) => setTimeout(() => j.ok(JOBS[j.job](j.args.ms ? { ...j.args, ms: 1500 } : j.args, j.step || (() => {}))), 30);
  open('think'); open('short');
  return (job, args, step) => new Promise((ok) => {
    const name = job === 'short' ? 'short' : 'think', j = { ok, step, job, args };
    let lane = lanes[name];
    if (name === 'short' && lane.w && Object.keys(lane.wait).length) { lane.w.terminate(); lane = open('short'); } // bỏ lượt tìm cho khối cũ
    if (!lane.w) return local(j);
    lane.wait[++lane.seq] = j; lane.w.postMessage({ id: lane.seq, job, args });
  });
})();

/* ---------- Vẽ lại khi khung đổi cỡ ---------- */
const painters = new Map();
const ro = new ResizeObserver((list) => { for (const e of list) painters.get(e.target)?.(); });
function onSize(cv, draw) { painters.set(cv, draw); ro.observe(cv); draw(); }
function paintCube(cv, state, opts) { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const ctx = fitCanvas(cv, w, h); if (opts.mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); } drawCube(ctx, w, h, state, opts); }
const dimBy = (mask) => (mask ? (i) => mask[i] === '0' : null);

function dragToTurn(cv, view, draw) {
  let last = null;
  cv.addEventListener('pointerdown', (e) => { last = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => {
    if (!last) return;
    view.yaw += (e.clientX - last[0]) * 0.5; view.pitch = Math.max(-80, Math.min(80, view.pitch + (e.clientY - last[1]) * 0.5));
    last = [e.clientX, e.clientY]; draw();
  });
  const end = () => (last = null);
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('dblclick', () => { Object.assign(view, VIEW); draw(); });
}

/* ---------- Trình phát: giữ mọi trạng thái, tiến lùi từng bước ---------- */
class Player {
  constructor(cv, { drag = true, zoom = 1 } = {}) {
    this.cv = cv; this.view = { ...VIEW }; this.zoom = zoom; this.states = [SOLVED]; this.masks = [null]; this.moves = []; this.i = 0; this.anim = null; this.playing = false;
    if (drag) dragToTurn(cv, this.view, () => this.draw());
    onSize(cv, () => this.draw());
  }
  load(state, moves, { mask = null, idx = 0 } = {}) {
    this.stop(); this.anim = null; this.moves = moves; this.states = [state]; this.masks = [mask];
    for (const m of moves) { this.states.push(applyMove(this.states[this.states.length - 1], m)); this.masks.push(mask && applyMove(this.masks[this.masks.length - 1], m)); }
    this.i = Math.min(idx, moves.length); this.draw(); this.changed();
  }
  changed() { this.onChange && this.onChange(this); }
  draw() {
    const a = this.anim, k = a ? a.k : this.i;
    const mark = this.marks?.(k), ghost = this.canGhost && (store.ghost || (mark && !a && !this.playing && this.hidden(mark)));
    paintCube(this.cv, this.states[k], { ...this.view, zoom: this.zoom * (ghost ? 0.72 : 1), dim: dimBy(this.masks[k]), mark, ghost, turn: a && { move: this.moves[k], t: a.t }, arrow: !a && !this.playing && !this.quiet?.() && this.moves[k] });
  }
  /* Viên được đánh dấu có nằm khuất hẳn phía sau không? Nếu có thì hiện luôn các mặt khuất. */
  hidden(mark) {
    const y = (this.view.yaw * Math.PI) / 180, p = (this.view.pitch * Math.PI) / 180, cam3 = [-Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
    const on = FACELETS.filter((_, i) => mark(i) === '#ff3dbb'); return on.length > 0 && !on.some((f) => f.n[0] * cam3[0] + f.n[1] * cam3[1] + f.n[2] * cam3[2] > 0.15);
  }
  step(d) {
    if (this.anim) this.finish();
    const k = d > 0 ? this.i : this.i - 1;
    if (k < 0 || k >= this.moves.length) return Promise.resolve(false);
    this.i += d; this.changed();
    const half = this.moves[k].endsWith('2') ? 1.4 : 1, dur = CALM ? 0 : half * (1150 - store.speed * 100), t0 = performance.now();
    return new Promise((ok) => {
      const a = (this.anim = { k, t: d > 0 ? 0 : 1, ok });
      const tick = (now) => {
        if (this.anim !== a) return;
        const p = dur ? Math.min(1, (now - t0) / dur) : 1, e = p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2;
        a.t = d > 0 ? e : 1 - e;
        if (p >= 1) { this.anim = null; this.draw(); ok(true); } else { this.draw(); requestAnimationFrame(tick); }
      };
      requestAnimationFrame(tick);
    });
  }
  finish() { const a = this.anim; this.anim = null; a.ok(true); this.draw(); }
  go(i) { this.stop(); if (this.anim) this.finish(); this.i = Math.max(0, Math.min(this.moves.length, i)); this.draw(); this.changed(); }
  async play() {
    if (this.playing) return this.stop();
    if (this.i >= this.moves.length) this.go(0);
    const until = this.stopAt && this.stopAt() > this.i ? this.stopAt() : this.moves.length;
    const run = (this.run = {}); this.playing = true; this.changed();
    while (this.run === run && this.i < until) { await this.step(1); if (this.run !== run) return; await new Promise((r) => setTimeout(r, 460 - store.speed * 40)); }
    if (this.run === run) this.stop();
  }
  stop() { this.run = null; if (this.playing) { this.playing = false; this.draw(); this.changed(); } }
}

/* ---------- Khung điều khiển dùng chung cho lời giải và bài học ---------- */
const ICON = {
  first: 'M6 5v14M19 5l-9 7 9 7z', prev: 'M16 5l-9 7 9 7z', play: 'M7 4l13 8-13 8z', pause: 'M7 5v14M17 5v14', next: 'M8 5l9 7-9 7z', last: 'M18 5v14M5 5l9 7-9 7z',
};
const icon = (n) => `<svg viewBox="0 0 24 24" fill="${n === 'pause' ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="${n === 'pause' ? 4 : 2.4}" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
function buildStage(host, id) {
  host.innerHTML = `<div class="cv"><canvas id="${id}Cv" aria-label="Khối 3D, kéo để xoay góc nhìn"></canvas></div><div>
    <div class="now" aria-live="polite"><b id="${id}M"></b><span><span id="${id}D"></span><small id="${id}N"></small></span></div>
    <div class="algline" id="${id}A"></div><div class="bar"><i id="${id}B"></i></div>
    <div class="ctl"><button class="btn" id="${id}First" aria-label="Về đầu">${icon('first')}</button><button class="btn" id="${id}Prev" aria-label="Lùi một bước">${icon('prev')}</button><button class="btn sun" id="${id}Play"></button><button class="btn" id="${id}Next" aria-label="Tiến một bước">${icon('next')}</button><button class="btn" id="${id}Last" aria-label="Đến cuối">${icon('last')}</button></div>
    <div class="opt"><label>Tốc độ <input type="range" id="${id}Speed" min="1" max="10" value="${store.speed}"></label><label><input type="checkbox" id="${id}Ghost">Hiện mặt khuất</label></div></div>`;
  const p = new Player($(id + 'Cv')); p.canGhost = true;
  $(id + 'First').onclick = () => p.go(0); $(id + 'Last').onclick = () => p.go(p.moves.length);
  $(id + 'Prev').onclick = () => { p.stop(); p.step(-1); }; $(id + 'Next').onclick = () => { p.stop(); p.step(1); };
  $(id + 'Play').onclick = () => (p.onPlay && p.onPlay()) || p.play();
  $(id + 'Speed').oninput = (e) => { store.speed = +e.target.value; save(); };
  $(id + 'Ghost').checked = store.ghost;
  $(id + 'Ghost').onchange = (e) => { store.ghost = e.target.checked; save(); p.draw(); };
  p.ui = (note, title) => {
    const m = p.moves[p.i], end = p.i >= p.moves.length;
    $(id + 'M').textContent = end || title ? '' : m; $(id + 'M').hidden = end || !!title;
    $(id + 'D').textContent = title ? title : end ? (p.moves.length ? p.endText || 'Xong' : p.idleText || '') : describeMove(m);
    $(id + 'N').textContent = note || '';
    $(id + 'B').style.width = p.moves.length ? `${(p.i / p.moves.length) * 100}%` : '0';
    $(id + 'Play').innerHTML = p.playing ? icon('pause') + 'Dừng' : icon('play') + 'Phát';
    $(id + 'Prev').disabled = $(id + 'First').disabled = p.i === 0; $(id + 'Next').disabled = $(id + 'Last').disabled = end; $(id + 'Play').disabled = !p.moves.length;
  };
  return p;
}

/* ====================================================================
   Trang đầu
   ==================================================================== */
const hero = new Player($('heroCv'), { zoom: 1.04 });
async function heroLoop() {
  if (hero.busy) return; hero.busy = true;
  while (!$('v-home').hidden) {
    const a = randomScramble(7); hero.load(SOLVED, [...a, ...invAlg(a)], { idx: CALM ? 5 : 0 });
    if (CALM) break;
    hero.playing = true;
    for (let i = 0; i < 14 && !$('v-home').hidden; i++) { if (i === 7) await new Promise((r) => setTimeout(r, 700)); await hero.step(1); await new Promise((r) => setTimeout(r, 120)); }
    await new Promise((r) => setTimeout(r, 1500));
  }
  hero.busy = false;
}
function showHome() {
  const left = store.cube && !isSolved(store.cube);
  $('resume').hidden = !left;
  if (left) $('resume').textContent = 'Mở lại khối đang giải dở';
  $('path').innerHTML = LEVELS.map((l) => `<div><h3>${l.name}</h3><p class="mute">${l.goal}</p><ol>${LESSONS.filter((x) => x.level === l.id).map((x) => `<li><a href="#hoc-${x.id}">${x.title}${store.lessons.includes(x.id) ? '<span class="tick">Đã học</span>' : ''}</a></li>`).join('')}</ol></div>`).join('');
  heroLoop();
}
$('goScan').onclick = () => { startScan(); go('quet'); };
$('goEdit').onclick = () => { setNet(store.cube || SOLVED); go('mau'); };
$('goRandom').onclick = () => openSolve(randomState());
$('resume').onclick = () => openSolve(store.cube, true);

/* ====================================================================
   Quét camera
   Mỗi mặt cách mặt trước đúng một lần xoay cả khối, nên chỉ cần một mũi tên cho mỗi lượt.
   ==================================================================== */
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
const cam = { shots: {}, at: 0, from: -1, stream: null, video: null, photo: null, pan: { x: 0, y: 0, z: 1 }, facing: 'environment', still: 0, prev: '', raf: 0, last: 0, cells: null, wrong: '', wrongN: 0, doneAt: 0 };
const GRID = 0.74; // khung 3x3 chiếm bao nhiêu của khung ngắm
const probe = el('canvas', { width: 240, height: 240 });
const probeCtx = probe.getContext('2d', { willReadFrequently: true });
const mirrored = () => $('mirror').checked && !!cam.video && !cam.photo;

function startScan() { cam.shots = {}; cam.at = 0; cam.from = -1; cam.photo = null; cam.still = 0; showStep(); }
function showStep() {
  const o = ORDER[cam.at], from = ORDER[cam.from], turn = from ? turnTo(from.grip, o.grip) : '';
  cam.turn = turn; cam.wrong = ''; cam.wrongN = 0;
  $('holdT').textContent = from && from !== o ? `Xoay sang mặt ${COLOR[o.f]}` : `Mặt ${COLOR[o.f]}`;
  $('holdP').textContent = turn === o.turn || !from ? o.text : `Đưa mặt ${COLOR[o.f]} về phía camera, mặt ${COLOR[o.top]} ở trên.`;
  setGuide(from && turn ? from.grip : o.grip, turn, o.f);
  $('shots').replaceChildren(...ORDER.map((x, i) => {
    const cv = el('canvas', { width: 90, height: 90 }), c = cv.getContext('2d'), s = cam.shots[x.f];
    c.fillStyle = BODY; c.beginPath(); c.roundRect ? c.roundRect(0, 0, 90, 90, 14) : c.rect(0, 0, 90, 90); c.fill();
    for (let k = 0; k < 9; k++) { c.fillStyle = s ? `rgb(${s[x.cells[k] % 9].map(Math.round).join()})` : k === 4 ? PAINT[x.f] : '#3a3f47'; c.fillRect(8 + (k % 3) * 26, 8 + Math.floor(k / 3) * 26, 22, 22); }
    const b = el('button', { onclick: () => { cam.at = i; cam.still = 0; delete cam.shots[x.f]; showStep(); } }, cv, cap(COLOR[x.f]));
    b.setAttribute('aria-current', i === cam.at); b.setAttribute('aria-label', `Mặt ${COLOR[x.f]}${s ? ', đã chụp, bấm để chụp lại' : ', chưa chụp'}`); return b;
  }));
}
/* Khối mẫu lặp lại động tác xoay: đứng yên kèm mũi tên, xoay, rồi dừng ở mặt cần quét. */
const guide = { state: SOLVED, turn: '', raf: 0 };
function setGuide(grip, turn, face) {
  Object.assign(guide, { state: applyAlg(SOLVED, grip), mask: applyAlg(FOCUS.centers, grip), turn, face, t0: performance.now() });
  cancelAnimationFrame(guide.raf); guideTick(performance.now());
}
function guideTick(now) {
  if ($('v-scan').hidden) return;
  const t = guide.turn && !CALM ? (now - guide.t0) % 3200 : 0, go = guide.turn && t > 900, p = go ? Math.min(1, (t - 900) / 1100) : 0, e = p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2;
  const target = (i) => (guide.state[i] === guide.face ? '#ff3dbb' : null);
  paintCube($('holdCv'), guide.state, { yaw: -24, pitch: 24, dim: dimBy(guide.mask), shadow: false, zoom: 1.08, mirror: mirrored(), mark: guide.turn ? (i) => i % 9 === 4 && target(i) : null, turn: go && { move: guide.turn, t: e }, arrow: !go && guide.turn });
  if (guide.turn && !CALM) guide.raf = requestAnimationFrame(guideTick);
}
async function camStart() {
  camStop();
  if (!navigator.mediaDevices?.getUserMedia) return camFail('Trình duyệt chỉ cho dùng camera khi mở trang qua https, localhost hoặc tệp trên máy tính. Bạn vẫn có thể chụp ảnh từng mặt.');
  $('gateMsg').textContent = 'Đang mở camera. Hãy chọn Cho phép nếu trình duyệt hỏi.';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: cam.facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    if ($('v-scan').hidden) { stream.getTracks().forEach((t) => t.stop()); return; }
    const v = el('video', { playsInline: true, muted: true, srcObject: stream }); v.setAttribute('playsinline', ''); v.className = 'live'; $('finder').append(v); await v.play(); // iOS chỉ cập nhật khung hình khi video nằm trong trang
    cam.stream = stream; cam.video = v; cam.photo = null; $('gate').hidden = true; $('photoTools').hidden = true;
    const facing = stream.getVideoTracks()[0].getSettings().facingMode;
    $('mirror').checked = facing !== 'environment'; showStep();
    const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'); $('flip').hidden = cams.length < 2;
    loop();
  } catch (e) {
    camFail(e.name === 'NotFoundError' ? 'Không tìm thấy camera trên máy này. Bạn có thể dùng ảnh chụp từng mặt.' : e.name === 'NotReadableError' ? 'Camera đang được ứng dụng khác sử dụng. Đóng ứng dụng đó rồi thử lại.' : 'Camera chưa được cấp quyền ở đây. Hãy cho phép trong cài đặt trình duyệt, hoặc dùng ảnh chụp từng mặt.');
  }
}
function camFail(msg) { $('gateMsg').textContent = msg; $('gate').hidden = false; $('camOn').textContent = 'Thử lại camera'; }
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
function loop(now = 0) {
  cam.raf = requestAnimationFrame(loop);
  if (now - cam.last < 45) return; cam.last = now;
  drawFinder(now); if (cam.video && $('auto').checked) autoShoot();
}
const TWINS = { R: 'L', L: 'R', U: 'D', D: 'U' }; // cặp màu dễ lẫn dưới đèn ấm
/* So màu tâm đang thấy với mặt cần quét để biết người dùng xoay đúng, chưa xoay hay xoay nhầm. */
function judge() {
  const o = ORDER[cam.at], from = ORDER[cam.from], c = cam.seen[4];
  if (c === o.f) { cam.wrong = ''; cam.wrongN = 0; return { ok: true, msg: cam.still > 3 ? 'Giữ yên' : 'Đúng mặt rồi, đưa 9 ô vào khung' }; }
  if (from && c === from.f) { cam.wrong = ''; cam.wrongN = 0; return { turn: cam.turn, msg: cam.turn ? `Xoay cả khối theo mũi tên đến khi thấy mặt ${COLOR[o.f]}` : `Đưa mặt ${COLOR[o.f]} về phía camera` }; }
  cam.wrongN = cam.wrong === c ? cam.wrongN + 1 : 0; cam.wrong = c;
  if (cam.wrongN < 12) return { turn: cam.turn, msg: cam.turn ? `Xoay cả khối theo mũi tên đến khi thấy mặt ${COLOR[o.f]}` : `Đưa mặt ${COLOR[o.f]} về phía camera` };
  if (TWINS[o.f] === c) return { msg: `Máy đọc tâm là màu ${COLOR[c]}. Nếu đây đúng là mặt ${COLOR[o.f]}, hãy bấm Chụp mặt này` };
  const wrongTurn = from && CUBE_TURNS.find((t) => gripKey(`${from.grip} ${t}`)[22] === c), back = wrongTurn && turnTo(`${from.grip} ${wrongTurn}`, o.grip);
  return { bad: true, turn: back || '', msg: back ? `Đây là mặt ${COLOR[c]}. Xoay theo mũi tên để về mặt ${COLOR[o.f]}` : `Đây là mặt ${COLOR[c]}. Cần mặt ${COLOR[o.f]}, với mặt ${COLOR[o.top]} ở trên` };
}
/* Mũi tên lớn vẽ đè lên hình camera, cùng chiều với hình người dùng đang thấy. */
function drawTurnArrow(ctx, n, turn, now, mir) {
  const dir = { y: [-1, 0], x: [0, -1] }[turn[0]], back = turn.endsWith("'") ? -1 : 1, flip = mir && turn[0] === 'y' ? -1 : 1;
  const dx = dir[0] * back * flip, dy = dir[1] * back, half = turn.endsWith('2'), slide = CALM ? 0 : Math.sin((now / 1500) * 2 * Math.PI) * n * 0.035;
  ctx.save(); ctx.translate(n / 2 + dx * slide, n / 2 + dy * slide); ctx.rotate(Math.atan2(dy, dx));
  const L = n * 0.29, w = n * 0.055, h = n * 0.13;
  ctx.beginPath(); ctx.moveTo(-L, -w); ctx.lineTo(L - h, -w); ctx.lineTo(L - h, -h); ctx.lineTo(L, 0); ctx.lineTo(L - h, h); ctx.lineTo(L - h, w); ctx.lineTo(-L, w); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = n * 0.022; ctx.strokeStyle = '#111418'; ctx.stroke(); ctx.fillStyle = '#ffd500'; ctx.fill();
  if (half) { ctx.rotate(-Math.atan2(dy, dx)); ctx.fillStyle = '#111418'; ctx.font = `800 ${n * 0.052}px "Be Vietnam Pro",system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (dy) { ctx.rotate(-Math.PI / 2); } ctx.fillText('Nửa vòng', dy ? -dy * -n * 0.03 : 0, 0); }
  ctx.restore();
}
function drawFinder(now = 0) {
  const cv = $('finderCv'), n = cv.clientWidth, c = crop(); if (!n || !c) return;
  const ctx = fitCanvas(cv, n, n), mir = mirrored(), o = ORDER[cam.at];
  ctx.fillStyle = '#0b0d10'; ctx.fillRect(0, 0, n, n);
  ctx.save(); if (mir) { ctx.translate(n, 0); ctx.scale(-1, 1); } drawPart(ctx, c, c.x, c.y, c.side, n); ctx.restore();
  const g = n * GRID, m = (n - g) / 2, k = g / 3;
  ctx.fillStyle = 'rgba(11,13,16,.45)'; ctx.fillRect(0, 0, n, m); ctx.fillRect(0, m + g, n, m); ctx.fillRect(0, m, m, g); ctx.fillRect(m + g, m, m, g);
  cam.cells = readCells(); const refs = refsNow();
  cam.seen = cam.cells.map((x) => Scan.guess(x.rgb, refs));
  const just = now && now - cam.doneAt < 900 && cam.from >= 0, j = cam.photo ? { ok: true, msg: 'Kéo ảnh cho 9 ô vào khung rồi bấm Chụp mặt này' } : judge();
  ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const col = mir ? 2 - (i % 3) : i % 3, x = m + col * k, y = m + Math.floor(i / 3) * k;
    ctx.strokeStyle = j.turn ? 'rgba(255,255,255,.4)' : 'rgba(255,255,255,.92)'; ctx.strokeRect(x + 5, y + 5, k - 10, k - 10);
    if (j.turn) continue;
    ctx.fillStyle = PAINT[cam.seen[i]]; ctx.strokeStyle = '#0b0d10'; ctx.beginPath(); ctx.arc(x + k / 2, y + k / 2, Math.max(9, k * 0.13), 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = PAINT[o.top]; ctx.strokeStyle = '#0b0d10'; ctx.beginPath(); ctx.rect(m, m * 0.34, g, m * 0.4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'UDL'.includes(o.top) ? '#111418' : '#fff'; ctx.font = `600 ${Math.max(13, m * 0.24)}px "Be Vietnam Pro",system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(`Phía trên: mặt ${COLOR[o.top]}`, n / 2, m * 0.55);
  if (j.turn && !just) drawTurnArrow(ctx, n, j.turn, now, mir);
  const msg = just ? `Đã chụp mặt ${COLOR[ORDER[cam.from].f]}` : j.msg, box = $('finderMsg');
  if (box.textContent !== msg) box.textContent = msg; box.classList.toggle('warn', !!j.bad && !just); box.hidden = false;
}
function autoShoot() {
  const o = ORDER[cam.at], key = cam.seen.join('');
  const good = cam.seen[4] === o.f && !cam.shots[o.f] && cam.cells.every((x) => x.noisy < 0.12) && new Set(cam.seen).size > 1;
  cam.still = good && key === cam.prev ? cam.still + 1 : 0; cam.prev = key;
  if (cam.still >= 14) shoot();
}
function shoot() {
  const cells = readCells(); if (!cells) return toast('Hãy bật camera hoặc chọn ảnh trước.');
  const o = ORDER[cam.at], face = []; cells.forEach((c, j) => (face[o.cells[j] % 9] = c.rgb));
  cam.shots[o.f] = face; cam.still = 0; cam.from = cam.at; cam.doneAt = performance.now();
  $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); navigator.vibrate?.(40);
  const next = ORDER.findIndex((x) => !cam.shots[x.f]);
  if (next < 0) return finishScan();
  cam.at = next; showStep();
  if (cam.photo) { cam.photo = null; $('photoTools').hidden = true; if (!cam.stream) { $('gate').hidden = false; $('gateMsg').textContent = `Đã đọc xong mặt ${COLOR[o.f]}. Xoay khối như hình mẫu rồi chụp mặt ${COLOR[ORDER[next].f]}.`; $('finderMsg').hidden = true; } }
}
function finishScan() {
  for (let i = 1; i < 6; i++) for (let j = 0; j < i; j++) { // chụp nhầm một mặt hai lần
    const [a, b] = [ORDER[j].f, ORDER[i].f];
    if (Scan.dist(Scan.lab(cam.shots[a][4]), Scan.lab(cam.shots[b][4])) < 10) { delete cam.shots[b]; cam.at = i; cam.from = -1; showStep(); return toast(`Mặt ${COLOR[a]} và mặt ${COLOR[b]} có tâm giống nhau. Hãy chụp lại mặt ${COLOR[b]}.`); }
  }
  const r = Scan.classify(cam.shots); let s = r.state, note = '';
  const err = checkCube(s);
  if (err && err.code !== 'count') { const f = fixFaceTurns(s); if (f) { s = f.state; note = `Có mặt bị cầm lệch chiều (${f.turns.map((t, i) => t && COLOR[FACES[i]]).filter(Boolean).join(', ')}), ứng dụng đã tự xoay lại.${f.ties > 1 ? ' Có hơn một cách xoay hợp lệ, hãy so lại với khối thật.' : ''}`; } }
  setNet(s, { ask: note ? [] : r.unsure, note }); go('mau');
}
$('camOn').onclick = camStart;
$('photo').onclick = $('photoGate').onclick = () => { $('file').value = ''; $('file').click(); };
$('file').onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  const img = new Image(), url = URL.createObjectURL(f);
  try { img.src = url; await img.decode(); } catch (x) { URL.revokeObjectURL(url); return toast('Không đọc được ảnh này. Hãy thử ảnh JPG hoặc PNG.'); }
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), cv = el('canvas', { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k) });
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
  cam.photo = cv; cam.pan = { x: 0, y: 0, z: 1 }; $('zoom').value = 1; $('gate').hidden = true; $('photoTools').hidden = false;
  if (cam.stream) return; drawFinder();
};
$('zoom').oninput = (e) => { cam.pan.z = +e.target.value; drawFinder(); };
{ let p = null; const cv = $('finderCv');
  cv.addEventListener('pointerdown', (e) => { if (cam.photo) { p = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointermove', (e) => { if (!p) return; const c = crop(), k = c.side / cv.clientWidth; cam.pan.x -= (e.clientX - p[0]) * k; cam.pan.y -= (e.clientY - p[1]) * k; p = [e.clientX, e.clientY]; drawFinder(); });
  cv.addEventListener('pointerup', () => (p = null)); cv.addEventListener('pointercancel', () => (p = null)); }
$('shoot').onclick = shoot;
$('flip').onclick = () => { cam.facing = cam.facing === 'environment' ? 'user' : 'environment'; camStart(); };
$('toEdit').onclick = () => { setNet(store.cube || SOLVED); go('mau'); };

/* ====================================================================
   Kiểm tra và sửa màu
   ==================================================================== */
const net = { s: SOLVED.split(''), pick: 'U', ask: [], hist: [], note: '' };
const NET_AT = { U: [0, 3], L: [3, 0], F: [3, 3], R: [3, 6], B: [3, 9], D: [6, 3] };
const editView = { ...VIEW };
const netState = () => net.s.join('');
function setNet(s, { ask = [], note = '' } = {}) { net.s = s.split(''); net.ask = ask; net.note = note; net.hist = []; }
const editDraw = () => paintCube($('editCv'), netState(), { ...editView, ghost: true, zoom: 0.74 });
dragToTurn($('editCv'), editView, editDraw); onSize($('editCv'), editDraw);
$('net').append(...FACELETS.map((f, i) => {
  const [r, c] = NET_AT[f.face], b = el('button', { onclick: () => {
    if (i % 9 === 4 || net.s[i] === net.pick) return;
    net.hist.push([i, net.s[i]]); net.s[i] = net.pick; net.ask = net.ask.filter((x) => x !== i); net.note = ''; drawNet();
  } });
  b.style.gridArea = `${r + Math.floor((i % 9) / 3) + 1}/${c + (i % 3) + 1}`; if (i % 9 === 4) b.className = 'c'; return b;
}));
$('pal').append(...FACES.split('').map((f) => el('button', { onclick: () => { net.pick = f; drawNet(); } }, Object.assign(el('i'), { style: `background:${PAINT[f]}` }), el('span'))));
function netProblem() {
  const s = netState(); if (s.includes('X')) return { text: `Còn ${net.s.filter((c) => c === 'X').length} ô chưa tô.`, items: [] };
  const e = checkCube(s); if (!e) return null;
  const T = {
    count: () => 'Mỗi màu phải có đúng 9 ô. ' + FACES.split('').filter((f) => e.count[f] !== 9).map((f) => `${COLOR[f][0].toUpperCase() + COLOR[f].slice(1)} đang có ${e.count[f] || 0}`).join(', ') + '.',
    piece: () => 'Các ô viền đỏ tạo thành viên không có thật, ví dụ hai màu đối diện nằm cạnh nhau. Hãy so lại với khối của bạn.',
    dup: () => 'Các ô viền đỏ tạo thành hai viên giống hệt nhau. Có ô bị nhầm màu.',
    twist: () => 'Màu hợp lệ nhưng có một góc bị xoay tại chỗ nên khối không giải được. So lại các góc; nếu đúng cả thì góc của khối thật đã bị vặn lệch.',
    flip: () => 'Màu hợp lệ nhưng có một cạnh bị lật ngược nên khối không giải được. So lại các cạnh; nếu đúng cả thì khối thật đã bị lắp sai.',
    parity: () => 'Màu hợp lệ nhưng có hai viên bị đổi chỗ nên khối không giải được. Thường là do nhầm hai ô khi quét, hoặc khối thật đã bị lắp sai.',
  };
  return { text: T[e.code](), items: e.items };
}
function drawNet() {
  const p = netProblem(), names = { U: 'Trên', L: 'Trái', F: 'Trước', R: 'Phải', B: 'Sau', D: 'Dưới' };
  [...$('net').children].forEach((b, i) => {
    b.style.background = PAINT[net.s[i]] || '#8d9299';
    b.className = (i % 9 === 4 ? 'c ' : '') + (p?.items.includes(i) ? 'bad' : net.ask.includes(i) ? 'ask' : '');
    b.setAttribute('aria-label', `${names[FACELETS[i].face]}, hàng ${Math.floor((i % 9) / 3) + 1} cột ${(i % 3) + 1}: ${COLOR[net.s[i]] || 'chưa tô'}`);
  });
  [...$('pal').children].forEach((b, i) => { const f = FACES[i], n = net.s.filter((c) => c === f).length; b.setAttribute('aria-pressed', net.pick === f); b.lastChild.textContent = `${COLOR[f]} ${n}/9`; });
  const say = $('say'); say.className = 'say ' + (p ? 'err' : 'ok');
  say.textContent = (net.note ? net.note + ' ' : '') + (p ? p.text : net.ask.length ? 'Khối hợp lệ. Các ô viền đứt nét có màu dễ nhầm, hãy nhìn lại một lượt.' : 'Khối hợp lệ, có thể giải.');
  $('solve').disabled = !!p; $('undo').disabled = !net.hist.length; editDraw();
}
$('undo').onclick = () => { const [i, c] = net.hist.pop(); net.s[i] = c; drawNet(); };
$('clear').onclick = () => { setNet(net.s.map((_, i) => (i % 9 === 4 ? FACES[Math.floor(i / 9)] : 'X')).join('')); drawNet(); };
$('rescan').onclick = () => { startScan(); go('quet'); };
$('solve').onclick = () => openSolve(netState());
$('scrGo').onclick = () => { const a = parseAlg($('scr').value); if (!a.length) return toast('Nhập các kí hiệu như R U2 F\' vào ô bên cạnh.'); setNet(Human.norm(applyAlg(SOLVED, a))); drawNet(); };
$('scr').onkeydown = (e) => { if (e.key === 'Enter') $('scrGo').click(); };

/* ====================================================================
   Lời giải
   Người mới: đánh giá sáu mặt, chọn mặt bắt đầu, rồi làm từng việc có giải thích.
   Chuyên gia: chỉ một dãy bước xoay ngắn nhất tìm được.
   ==================================================================== */
const MODES = { new: ['Người mới', 'Phân tích khối, giải thích từng bước'], pro: ['Chuyên gia', 'Chỉ đưa ra lời giải ngắn nhất'] };
function drawModes() {
  document.querySelectorAll('.mode').forEach((box) => box.replaceChildren(...Object.keys(MODES).map((k) => {
    const b = el('button', { onclick: () => { if (store.mode === k) return; store.mode = k; store.idx = 0; save(); drawModes(); if (!$('v-solve').hidden) showSolve(); } }, el('b', { textContent: MODES[k][0] }), el('span', { textContent: MODES[k][1] }));
    b.setAttribute('aria-pressed', store.mode === k); return b;
  })));
}
const sp = buildStage($('solveStage'), 'sv'); $('svA').remove();
const PINK = '#ff3dbb', WHITE = '#ffffff';
const FACE_FRONT = { F: '', R: 'y', B: 'y2', L: "y'", U: "x'", D: 'x' };
const sol = { cube: null, faces: null, short: null, stages: [], flat: [], tasks: [], t: 0, plan: true };
const turnsOf = (moves) => moves.filter((m) => !isRotation(m)).length;

function openSolve(state, keep) {
  if (!keep) { store.idx = 0; store.start = ''; }
  store.cube = state; save();
  Object.assign(sol, { cube: state, faces: null, short: null, proved: false, searching: false, cfop: null });
  go('loi-giai'); showSolve();
}
function showSolve() {
  drawModes(); sp.stop(); $('allPics').open = false; $('cfopBox').open = false;
  const pro = store.mode === 'pro', done = isSolved(sol.cube);
  $('pro').hidden = !pro; $('plan').hidden = $('guide').hidden = pro; $('done0').hidden = !done;
  if (done) { $('pro').hidden = $('plan').hidden = $('guide').hidden = $('pics').hidden = true; setFlow([]); sp.endText = sp.idleText = 'Khối này đã giải xong'; sp.load(sol.cube, []); return; }
  if (pro) showPro(); else showPlan(store.idx > 0);
}
/* Trải các chặng thành một dãy bước, nhớ mỗi bước thuộc việc nào. */
function setFlow(stages) {
  sol.stages = stages; sol.flat = []; sol.tasks = [];
  stages.forEach((s, si) => s.tasks.forEach((t, ti) => { const a = sol.flat.length; t.parts.forEach((g) => g.moves.forEach((m) => sol.flat.push({ m, s, g, t }))); sol.tasks.push({ ...t, s, si, ti, a, b: sol.flat.length }); }));
}

/* ---------- Chuyên gia ---------- */
function showPro() {
  sol.plan = false; $('pics').hidden = false;
  const put = (moves) => {
    sol.short = moves; setFlow([{ id: 'short', title: 'Lời giải ngắn nhất', tasks: [{ parts: [{ note: '', moves }] }] }]);
    sp.load(sol.cube, moves, { idx: store.idx }); drawPro();
  };
  if (sol.short) return put(sol.short);
  setFlow([]); sp.idleText = 'Đang tìm lời giải…'; sp.load(sol.cube, []); drawPro();
  if (sol.searching) return;
  sol.searching = true; const cube = sol.cube;
  const better = (moves) => { if (sol.cube !== cube) return; if (store.mode !== 'pro' || $('v-solve').hidden) { if (!sp.i) sol.short = moves; return; } if (!sol.short || (sp.i === 0 && !sp.playing && !sp.anim)) { if (!sol.short || moves.length < sol.short.length) put(moves); } };
  ask('short', { state: cube, ms: 7000 }, better).then((r) => { if (sol.cube !== cube) return; sol.searching = false; better(r.moves); sol.proved = r.proved && sol.short && sol.short.length === r.moves.length; if (store.mode === 'pro') drawPro(); });
}
function drawPro() {
  const n = sol.short ? sol.short.length : 0;
  $('proN').textContent = n ? `${n} lần xoay` : 'Đang tìm…';
  $('proS').textContent = !n ? '' : sol.searching ? 'Đang tìm lời giải ngắn hơn…' : sol.proved ? 'Không có lời giải nào ngắn hơn.' : 'Ngắn nhất tìm được trên máy này.';
  $('proA').replaceChildren(...(sol.short || []).map((m, k) => el('button', { textContent: m, onclick: () => sp.go(k) })));
  $('copy').disabled = !n; markPro();
}
const markPro = () => [...$('proA').children].forEach((b, k) => { b.classList.toggle('on', k === sp.i); b.classList.toggle('past', k < sp.i); });
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(sol.short.join(' ')); toast('Đã chép lời giải.'); } catch (e) { toast('Trình duyệt không cho chép. Bạn có thể bôi đen dãy bước để chép.'); } };
$('cfopBox').ontoggle = async () => {
  if (!$('cfopBox').open || sol.cfop) return;
  const cube = sol.cube, st = await ask('cfop', { state: cube, names: COLOR }); if (sol.cube !== cube) return; sol.cfop = st;
  $('cfopA').replaceChildren(...st.map((s) => el('p', {}, el('b', { textContent: s.title }), ' ' + s.groups.map((g) => g.moves.join(' ')).join('  ·  '))));
};

/* ---------- Người mới: đánh giá khối ---------- */
async function showPlan(resume) {
  sol.plan = true; $('plan').hidden = false; $('guide').hidden = true; $('pics').hidden = true;
  if (!sol.faces) {
    setFlow([]); sp.idleText = 'Đang đánh giá sáu mặt…'; sp.load(sol.cube, []); $('faces').replaceChildren(); $('route').replaceChildren(); $('planP').textContent = 'Đang đánh giá sáu mặt…'; $('start').disabled = true;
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
  store.start = f; store.idx = 0; save();
  const me = faceOf(f), max = Math.max(...sol.faces.map((x) => x.moves));
  $('faces').replaceChildren(...FACES.split('').map((k) => {
    const x = faceOf(k), cv = el('canvas', { width: 108, height: 108 }), c = cv.getContext('2d'), i = FACES.indexOf(k);
    c.fillStyle = BODY; c.beginPath(); c.roundRect ? c.roundRect(0, 0, 108, 108, 16) : c.rect(0, 0, 108, 108); c.fill();
    for (let j = 0; j < 9; j++) { c.fillStyle = PAINT[sol.cube[i * 9 + j]]; c.beginPath(); const X = 9 + (j % 3) * 31, Y = 9 + Math.floor(j / 3) * 31; c.roundRect ? c.roundRect(X, Y, 28, 28, 6) : c.rect(X, Y, 28, 28); c.fill(); }
    const b = el('button', { className: 'face', onclick: () => pickFace(k) }, cv);
    const has = x.edges + x.corners ? [x.edges && `${x.edges} cạnh`, x.corners && `${x.corners} góc`].filter(Boolean).join(', ') + ' đúng chỗ' : 'Chưa viên nào đúng chỗ';
    b.append(el('div', {}, el('b', { textContent: `Mặt ${COLOR[k]}` }), k === sol.best ? el('em', { textContent: 'Nên chọn' }) : '', el('span', { textContent: `${x.stickers}/9 ô ${COLOR[k]}. ${has}.` }), el('span', { textContent: x.cross ? `Chữ thập cần ${x.cross} lần xoay` : 'Đã có chữ thập' }), Object.assign(el('i'), { style: `--w:${(x.moves / max) * 100}%` }), el('span', { textContent: `Cả khối khoảng ${x.moves} lần xoay` })));
    b.setAttribute('aria-pressed', k === f); return b;
  }));
  const avg = Math.round(sol.faces.reduce((t, x) => t + x.moves, 0) / 6), ready = me.edges + me.corners;
  $('planP').textContent = f === sol.best
    ? `Nên bắt đầu từ mặt ${COLOR[f]}: ${ready ? `đã có sẵn ${ready} viên đúng chỗ, ` : ''}cả khối cần khoảng ${me.moves} lần xoay${me.moves < avg ? `, ít hơn mức trung bình ${avg - me.moves} lần` : ''}.`
    : `Bắt đầu từ mặt ${COLOR[f]} cần khoảng ${me.moves} lần xoay, nhiều hơn mặt ${COLOR[sol.best]} ${me.moves - faceOf(sol.best).moves} lần.${f === 'U' ? ' Màu này giống các bài học.' : ''}`;
  const have = { cross: [me.edges, 4, 'cạnh'], corners: [me.corners, 4, 'góc'], middle: [me.middle, 4, 'cạnh'] };
  $('routeT').textContent = `Hướng giải từ mặt ${COLOR[f]}`;
  $('route').replaceChildren(...me.stages.filter((s) => s.id !== 'hold').map((s) => {
    const n = turnsOf(s.groups.flatMap((g) => g.moves)), h = have[s.id];
    return el('li', {}, el('div', {}, el('b', { textContent: s.title }), el('span', { textContent: s.about })), el('strong', { textContent: n ? `${n} lần xoay` : 'Đã xong sẵn' }), el('small', { textContent: h && h[0] ? `Đã đúng ${h[0]}/${h[1]} ${h[2]}` : '' }));
  }));
  $('start').disabled = false; $('start').textContent = `Bắt đầu từ mặt ${COLOR[f]}`;
  setFlow([]); sp.endText = sp.idleText = `Mặt ${COLOR[f]} đang ở phía trước`; sol.look = me;
  const front = applyAlg(sol.cube, FACE_FRONT[f]); sp.load(front, []);
}
$('start').onclick = () => { startGuide(0); scrollTo({ top: 0 }); };

/* ---------- Người mới: làm từng việc ---------- */
function startGuide(idx) {
  sol.plan = false; $('plan').hidden = true; $('guide').hidden = false; $('pics').hidden = false; $('allPics').open = false;
  setFlow(faceOf(store.start).stages.filter((s) => s.tasks.length)); sp.endText = 'Khối đã hoàn thành';
  sol.t = Math.max(0, sol.tasks.findIndex((t) => idx < t.b)); if (idx >= sol.flat.length) sol.t = sol.tasks.length - 1; sol.shown = -1;
  sp.load(sol.cube, sol.flat.map((x) => x.m), { idx });
}
const task = () => sol.tasks[sol.t];
function goTask(t, play) { sp.stop(); sol.t = Math.max(0, Math.min(sol.tasks.length - 1, t)); sp.go(task().a); if (play) sp.play(); }
function drawTask() {
  const t = task(); if (!t) return;
  const stageTasks = sol.tasks.filter((x) => x.si === t.si), end = sp.i >= t.b, last = sol.t === sol.tasks.length - 1;
  if (sol.shown !== sol.t) {
    sol.shown = sol.t;
    $('rail').replaceChildren(...sol.stages.map((s, i) => { const b = el('button', { title: s.title, onclick: () => goTask(sol.tasks.findIndex((x) => x.si === i)) }); b.className = i < t.si ? 'past' : i === t.si ? 'on' : ''; b.setAttribute('aria-label', `Chặng ${i + 1}: ${s.title}`); return b; }));
    $('gStage').textContent = `Chặng ${t.si + 1}/${sol.stages.length}: ${t.s.title}`;
    $('gCount').textContent = stageTasks.length > 1 ? `Việc ${t.ti + 1}/${stageTasks.length}` : '';
    $('gTitle').textContent = t.title || t.s.title; $('gSee').textContent = t.see; $('gWhy').textContent = t.why; $('gSeeB').hidden = !t.see; $('gWhyB').hidden = !t.why;
    $('gKey').hidden = !t.piece; $('gKey').lastElementChild.hidden = !t.goal;
    let k = t.a; sol.tiles = [];
    $('gDo').replaceChildren(...t.parts.map((g) => {
      const tiles = el('div', { className: 'tiles' });
      for (const m of g.moves) { const i = k++, b = tile(i); sol.tiles.push([b, i]); tiles.append(b); }
      const box = el('div', { className: 'grp' }); if (g.note) box.append(el('p', { textContent: g.note })); box.append(tiles); return box;
    }));
    $('gCheck').textContent = t.ti === stageTasks.length - 1 ? t.s.check : '';
  }
  sol.tiles.forEach(([b, i]) => { b.classList.toggle('on', i === sp.i && !end); b.classList.toggle('past', i < sp.i); });
  $('gCheckB').hidden = !end || !$('gCheck').textContent;
  $('gPrev').disabled = sol.t === 0;
  $('gNext').textContent = !end ? (sp.playing ? 'Dừng' : sp.i > t.a ? 'Làm tiếp việc này' : 'Làm việc này') : last ? 'Quét khối khác' : 'Việc tiếp theo';
}
$('gNext').onclick = () => { const t = task(); if (sp.i < t.b) return sp.play(); if (sol.t === sol.tasks.length - 1) { startScan(); return go('quet'); } goTask(sol.t + 1); const y = $('gStage').getBoundingClientRect().top; if (y < 60) scrollTo({ top: scrollY + y - (innerWidth <= 900 ? $('solveStage').getBoundingClientRect().bottom + 14 : 80), behavior: CALM ? 'auto' : 'smooth' }); };
$('gPrev').onclick = () => goTask(sol.t - 1);
$('replan').onclick = () => { store.idx = 0; showPlan(false); scrollTo({ top: 0 }); };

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
  $('solveStage').classList.toggle('bare', !sp.moves.length);
  if (!sp.moves.length) return sp.ui('');
  store.idx = sp.i; save(); markSheet();
  if (store.mode === 'pro') { sp.ui(sp.i < sp.moves.length ? `Bước ${sp.i + 1}/${sp.moves.length}` : ''); return markPro(); }
  if (sp.i < task().a || sp.i > task().b) sol.t = sol.tasks.findIndex((t) => sp.i >= t.a && sp.i < t.b);
  let note = `Bước ${sp.i + 1}/${sp.moves.length}`; const t = task();
  if (sp.quiet()) note = sol.t < sol.tasks.length - 1 ? 'Khối thật giống hình này thì sang việc tiếp' : '';
  else if (t.piece && sp.i < t.b) {
    const a = trace(sp.states[sp.i], t.piece).at, b = trace(sp.states[sp.i + 1], t.piece).at;
    note += a === b ? '. Viên khung hồng đứng yên ở bước này' : `. Viên khung hồng sang ${placeOf(b)}`;
  }
  sp.ui(note, sp.quiet() && sol.t < sol.tasks.length - 1 ? 'Xong việc này' : ''); drawTask();
  if (sp.quiet() && sol.t < sol.tasks.length - 1) $('svPlay').textContent = 'Việc tiếp';
};
sp.onPlay = () => { if (!sp.quiet() || sol.t >= sol.tasks.length - 1) return false; $('gNext').click(); return true; };
$('fix').onclick = () => { setNet(store.cube); go('mau'); };
$('again').onclick = () => { startScan(); go('quet'); };

/* ---------- Ảnh từng bước ---------- */
function tile(k) {
  const cv = el('canvas'), b = el('button', { className: 'tile', onclick: () => sp.go(k) }, cv, el('b', { textContent: sol.flat[k].m }), `Bước ${k + 1}`);
  b.setAttribute('aria-label', `Bước ${k + 1}: ${sol.flat[k].m}, ${describeMove(sol.flat[k].m)}`); cv.dataset.k = k; seen.observe(cv); return b;
}
/* Ảnh chỉ được vẽ khi sắp cuộn tới, để lời giải dài vẫn mở ngay. */
const seen = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { seen.unobserve(e.target); const k = +e.target.dataset.k; if (sp.moves[k]) paintCube(e.target, sp.states[k], { arrow: sp.moves[k], shadow: false }); } }, { rootMargin: '600px' });
let sheetTiles = [];
$('allPics').ontoggle = () => {
  sheetTiles = []; if (!$('allPics').open) return $('steps').replaceChildren();
  let k = 0;
  $('steps').replaceChildren(...sol.stages.map((s) => { const box = el('div', { className: 'tiles' }); for (let n = partsOf(s).reduce((t, g) => t + g.moves.length, 0); n; n--) { const b = tile(k++); sheetTiles.push(b); box.append(b); } return el('div', { className: 'grp' }, el('p', { textContent: s.title }), box); }));
  markSheet();
};
const markSheet = () => sheetTiles.forEach((b, k) => { b.classList.toggle('on', k === sp.i); b.classList.toggle('past', k < sp.i); });

/* ---------- Xuất ảnh ---------- */
async function saveFile(name, blob) {
  if (window.claude?.use) {
    const d = await window.claude.use('downloads');
    if (!d) return toast('Chỗ xem này không cho lưu tệp. Hãy mở bản tải về của ứng dụng.');
    try { await d.save({ filename: name, data: blob }); toast('Đã lưu ' + name); } catch (e) { toast(e.code === 'declined' ? 'Bạn đã hủy lưu tệp.' : 'Chưa lưu được tệp. Hãy thử lại hoặc mở trang trong trình duyệt khác.'); }
    return;
  }
  const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast('Đã lưu ' + name);
}
const FONT = '"Be Vietnam Pro",system-ui,sans-serif';
const toBlob = (cv) => new Promise((ok) => cv.toBlob(ok, 'image/png'));
function wrap(ctx, text, max) { const out = []; let line = ''; for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; } out.push(line); return out; }
function stepImage(k) {
  const W = 640, H = 760, cv = el('canvas', { width: W, height: H }), c = cv.getContext('2d'), x = sol.flat[k];
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.save(); c.translate(0, 70); drawCube(c, W, 520, sp.states[k], { arrow: x && x.m, shadow: false, zoom: 1.1 }); c.restore();
  c.fillStyle = '#111418'; c.textBaseline = 'alphabetic'; c.font = `600 24px ${FONT}`; c.fillText(x ? x.s.title : 'Hoàn thành', 32, 50); c.textAlign = 'right'; c.fillText(x ? `Bước ${k + 1}/${sol.flat.length}` : '', W - 32, 50); c.textAlign = 'left';
  if (x) { c.font = `800 72px ${FONT}`; c.fillText(x.m, 32, 690); const w = c.measureText(x.m).width; c.font = `600 25px ${FONT}`; wrap(c, describeMove(x.m), W - 90 - w).forEach((l, i) => c.fillText(l, 58 + w, 660 + i * 32)); }
  return cv;
}
const partsOf = (s) => s.tasks.flatMap((t) => t.parts);
const fileTag = () => (store.mode === 'pro' ? 'ngan-nhat' : 'tung-buoc');
function sheetImage() {
  const st = sol.stages, cols = 7, tw = 172, th = 196, pad = 36, W = pad * 2 + cols * tw, head = 118, sh = 62;
  const rows = st.map((s) => Math.ceil(partsOf(s).reduce((t, g) => t + g.moves.length, 0) / cols)); rows[rows.length - 1] = Math.ceil((partsOf(st[st.length - 1]).reduce((t, g) => t + g.moves.length, 0) + 1) / cols);
  const H = head + rows.reduce((t, r) => t + sh + r * th, 0) + pad, scale = Math.min(1.5, Math.sqrt(16e6 / (W * H)));
  const cv = el('canvas', { width: Math.round(W * scale), height: Math.round(H * scale) }), c = cv.getContext('2d'); c.scale(scale, scale);
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = '#111418'; c.font = `800 34px ${FONT}`; c.fillText(store.mode === 'pro' ? 'Lời giải Rubik ngắn nhất' : `Lời giải Rubik từng bước, bắt đầu từ mặt ${COLOR[store.start]}`, pad, 58);
  c.font = `400 18px ${FONT}`; c.fillText(`${turnsOf(sol.flat.map((x) => x.m))} lần xoay. Cầm khối với mặt trắng ở trên, mặt xanh lá phía trước. Mỗi ảnh là khối trước khi xoay.`, pad, 90);
  let y = head, k = 0;
  const cell = (n, img, a, b) => { const x = pad + (n % cols) * tw, yy = y + Math.floor(n / cols) * th; c.save(); c.translate(x, yy); drawCube(c, tw, 140, sp.states[img], { arrow: sp.moves[img], shadow: false, zoom: 1.12 }); c.fillStyle = '#111418'; c.textAlign = 'center'; c.font = `800 24px ${FONT}`; c.fillText(a, tw / 2, 162); c.font = `400 14px ${FONT}`; c.fillText(b, tw / 2, 181); c.restore(); };
  st.forEach((s, si) => {
    c.fillStyle = '#1550d8'; c.fillRect(pad, y + 8, W - 2 * pad, 38); c.fillStyle = '#fff'; c.font = `600 20px ${FONT}`; c.fillText(s.title, pad + 14, y + 34); y += sh;
    let n = 0; for (const g of partsOf(s)) for (const m of g.moves) { cell(n++, k, m, `Bước ${k + 1}`); k++; }
    if (si === st.length - 1) cell(n, k, 'Xong', '');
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
$('sheet').onclick = () => busy($('sheet'), async (say) => { say('Đang vẽ…'); await new Promise((r) => setTimeout(r, 30)); await saveFile(`loi-giai-rubik-${fileTag()}.png`, await toBlob(sheetImage())); });
$('zip').onclick = () => busy($('zip'), async (say) => {
  const files = [];
  for (let k = 0; k <= sol.flat.length; k++) { say(`Đang vẽ ${k + 1}/${sol.flat.length + 1}`); const m = sol.flat[k]?.m, b = await toBlob(stepImage(k)); files.push({ name: `buoc-${String(k + 1).padStart(3, '0')}-${m ? m.replace("'", '-nguoc') : 'xong'}.png`, data: new Uint8Array(await b.arrayBuffer()) }); }
  await saveFile(`loi-giai-rubik-${fileTag()}.zip`, zipFiles(files));
});

/* ====================================================================
   Bài học
   ==================================================================== */
const lp = buildStage($('lesStage'), 'ls'); lp.endText = 'Xong'; lp.idleText = 'Kéo khối để xem mọi phía';
let lesson = null, lpNote = '';
lp.onChange = () => { lp.ui(lpNote); const row = $('lsA'); [...row.children].forEach((b, k) => { b.classList.toggle('on', k === lp.i); if (k === lp.i) row.scrollLeft = b.offsetLeft - row.offsetLeft - row.clientWidth / 2; }); };
function playDemo(d, card, start = true) {
  document.querySelectorAll('#les .on').forEach((x) => x.classList.remove('on')); card?.classList.add('on');
  const alg = parseAlg(d.alg), inv = invAlg(alg); lpNote = d.name;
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
  const play = () => playDemo({ name: `${c.id}, ${c.group.toLowerCase()}`, alg: c.alg, focus: FOCUS_OF[kind] }, card);
  const mark = () => { const k = store.algs.includes(c.id); know.textContent = k ? 'Đã thuộc' : 'Đánh dấu đã thuộc'; know.setAttribute('aria-pressed', k); };
  know.onclick = () => { store.algs = store.algs.includes(c.id) ? store.algs.filter((x) => x !== c.id) : [...store.algs, c.id]; save(); mark(); card.dispatchEvent(new Event('mark', { bubbles: true })); };
  const pic = el('button', { onclick: play }, cv); pic.setAttribute('aria-label', `Phát ${c.id}`);
  const t = el('button', { className: 't', onclick: play }, el('b', { textContent: c.id }), el('span', { textContent: c.group }), el('code', { textContent: c.alg }));
  card.append(pic, el('div', {}, t, know)); mark(); drawLater.set(cv, () => drawCase(cv, kind, c.alg, 92)); later.observe(cv); return card;
}
const drawLater = new Map();
const later = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { later.unobserve(e.target); drawLater.get(e.target)?.(); drawLater.delete(e.target); } }, { rootMargin: '500px' });
const BLOCK = {
  p: (t) => el('p', { textContent: t }), tip: (t) => el('p', { className: 'tip', textContent: t }), list: (a) => el('ul', {}, ...a.map((t) => el('li', { textContent: t }))),
  demos: (a) => el('div', { className: 'demos' }, ...a.map((d) => {
    const cv = el('canvas'), b = el('button', { className: 'demo' }, cv, el('b', { textContent: d.name })); if (d.alg) b.append(el('code', { textContent: d.alg })); b.append(el('span', { textContent: d.note }));
    b.onclick = () => playDemo(d, b); b.demo = d; const inv = invAlg(d.alg); drawLater.set(cv, () => paintCube(cv, applyAlg(BASE, inv), { dim: dimBy(applyAlg(FOCUS[d.focus], inv)), arrow: parseAlg(d.alg)[0], shadow: false, zoom: 1.12 })); later.observe(cv); return b;
  })),
  moves: () => {
    const box = el('div', { className: 'keys' });
    for (const [name, list] of [['Sáu mặt', 'URFDLB'], ['Lớp giữa', 'MES'], ['Hai lớp cùng lúc', 'rludfb'], ['Xoay cả khối', 'xyz']]) {
      box.append(el('h3', { textContent: name }));
      for (const f of list) for (const s of name === 'Sáu mặt' ? ['', "'", '2'] : ['', "'"]) { const m = f + s; box.append(el('button', { onclick: () => { lpNote = 'Bấm kí hiệu khác để xoay tiếp'; const st = lp.states[lp.i]; $('lsA').replaceChildren(); lp.load(st, [m]); lp.step(1); } }, el('b', { textContent: m }), describeMove(m))); }
    }
    return box;
  },
  algs: (kind, b) => {
    const list = b.ids ? SETS[kind].filter((c) => b.ids.includes(c.n)) : SETS[kind], wrapBox = el('div'), grid = el('div', { className: 'algs' });
    const cards = list.map((c) => [c, algCard(kind, c)]); grid.append(...cards.map((x) => x[1])); wrapBox.append(grid);
    if (!b.ids) {
      const groups = [...new Set(list.map((c) => c.group))], sel = el('select', { id: 'group' }), only = el('input', { type: 'checkbox', id: 'only' }), count = el('span', { className: 'mute' });
      sel.setAttribute('aria-label', 'Lọc theo nhóm'); sel.append(new Option('Tất cả các nhóm', ''), ...groups.map((g) => new Option(g, g)));
      const apply = () => { let n = 0; for (const [c, card] of cards) { const k = store.algs.includes(c.id); if (k) n++; card.hidden = (sel.value && c.group !== sel.value) || (only.checked && k); } count.textContent = `Đã thuộc ${n}/${list.length}`; };
      sel.onchange = only.onchange = apply; wrapBox.addEventListener('mark', apply); apply();
      wrapBox.prepend(Object.assign(el('div', { className: 'filter' }, sel, el('label', { className: 'check' }, only, 'Chỉ hiện công thức chưa thuộc'), count), { style: 'margin-bottom:16px' }));
    }
    return wrapBox;
  },
};
$('lesPick').append(...LEVELS.map((l) => { const g = el('optgroup', { label: l.name }); g.append(...LESSONS.filter((x) => x.level === l.id).map((x) => new Option(x.title, x.id))); return g; }));
$('lesPick').onchange = (e) => (location.hash = 'hoc-' + e.target.value);
function openLesson(id) {
  lesson = LESSONS.find((l) => l.id === id) || LESSONS.find((l) => !store.lessons.includes(l.id)) || LESSONS[0];
  $('lesPick').value = lesson.id;
  const i = LESSONS.indexOf(lesson), next = LESSONS[i + 1], done = store.lessons.includes(lesson.id);
  const body = lesson.blocks.map((b) => { const k = Object.keys(b)[0]; return BLOCK[k](b[k], b); });
  const foot = el('div', { className: 'foot' }, el('button', { className: 'btn blue', textContent: next ? 'Đã hiểu, sang bài sau' : 'Đã hiểu, vào luyện tập', onclick: () => { if (!store.lessons.includes(lesson.id)) store.lessons.push(lesson.id); save(); location.hash = next ? 'hoc-' + next.id : 'luyen'; } }));
  if (i) foot.append(el('button', { className: 'btn', textContent: 'Bài trước', onclick: () => (location.hash = 'hoc-' + LESSONS[i - 1].id) }));
  if (done) foot.append(el('span', { className: 'tick', style: 'align-self:center', textContent: 'Đã học' }));
  $('les').replaceChildren(el('h1', { textContent: lesson.title }), el('p', { className: 'lead', textContent: lesson.lead }), ...body, foot);
  const first = $('les').querySelector('.demo'), al = lesson.blocks.find((b) => b.algs);
  lp.stop();
  if (first) playDemo(first.demo, first, false);
  else if (al) { const c = SETS[al.algs].find((x) => !al.ids || al.ids.includes(x.n)); playDemo({ name: `${c.id}, ${c.group.toLowerCase()}`, alg: c.alg, focus: FOCUS_OF[al.algs] }, $('les').querySelector('.alg'), false); }
  else { lpNote = 'Bấm một kí hiệu trong bảng'; $('lsA').replaceChildren(); lp.load(BASE, []); }
}

/* ====================================================================
   Luyện tập
   ==================================================================== */
let scr = null, scrState = SOLVED;
const clock = { on: false, t0: 0, arm: 0, raf: 0 };
const fmt = (ms) => { const s = Math.floor(ms / 10) / 100, m = Math.floor(s / 60); return m ? `${m}:${(s - m * 60).toFixed(2).padStart(5, '0')}` : s.toFixed(2); };
onSize($('scrCv'), () => paintCube($('scrCv'), scrState, { ghost: true, zoom: 0.76 }));
function newScramble() { scr = randomScramble(20); scrState = applyAlg(SOLVED, scr); $('scramble').textContent = scr.join(' '); painters.get($('scrCv'))(); }
/* Trung bình kiểu thi đấu: bỏ lần nhanh nhất và chậm nhất. */
function avg(n) { const a = store.times.slice(-n).map((x) => x.t); if (a.length < n) return null; a.sort((p, q) => p - q); return a.slice(1, -1).reduce((p, q) => p + q, 0) / (n - 2); }
function drawTimes() {
  const t = store.times, f = (v) => (v == null ? '–' : fmt(v));
  $('stats').innerHTML = [['Số lượt', t.length], ['Nhanh nhất', f(t.length ? Math.min(...t.map((x) => x.t)) : null)], ['Trung bình 5', f(avg(5))], ['Trung bình 12', f(avg(12))]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('log').replaceChildren(...(t.length ? t.map((x, i) => [x, i]).slice(-24).reverse().map(([x, i]) => { const b = el('button', { textContent: fmt(x.t), title: x.s, onclick: () => { store.times.splice(i, 1); save(); drawTimes(); toast(`Đã xóa lượt ${fmt(x.t)}.`); } }); b.setAttribute('aria-label', `${fmt(x.t)}, bấm để xóa`); return b; }) : [el('p', { className: 'mute', textContent: 'Xáo khối theo công thức phía trên rồi bấm giờ. Bấm vào một kết quả để xóa nó.' })]));
}
function clockDown() { if (clock.on) { clock.on = false; clock.done = performance.now(); const t = clock.done - clock.t0; cancelAnimationFrame(clock.raf); $('clockT').textContent = fmt(t); store.times.push({ t, s: scr.join(' ') }); save(); drawTimes(); newScramble(); $('clockS').textContent = 'Giữ để chuẩn bị lượt tiếp theo'; return; } if (clock.done && performance.now() - clock.done < 400) return; clock.arm = 1; $('clock').classList.add('arm'); $('clockT').textContent = '0.00'; $('clockS').textContent = 'Thả ra để bắt đầu'; }
function clockUp() { if (!clock.arm) return; clock.arm = 0; $('clock').classList.remove('arm'); clock.on = true; clock.t0 = performance.now(); $('clockS').textContent = 'Bấm để dừng'; const tick = () => { if (!clock.on) return; $('clockT').textContent = fmt(performance.now() - clock.t0); clock.raf = requestAnimationFrame(tick); }; tick(); }
$('clock').addEventListener('pointerdown', (e) => { e.preventDefault(); $('clock').focus({ preventScroll: true }); $('clock').setPointerCapture(e.pointerId); clockDown(); });
$('clock').addEventListener('pointerup', clockUp); $('clock').addEventListener('contextmenu', (e) => e.preventDefault());
$('clock').addEventListener('pointercancel', () => { clock.arm = 0; $('clock').classList.remove('arm'); });
$('newScr').onclick = newScramble; $('solveScr').onclick = () => openSolve(scrState);

const drill = { c: null, kind: 'OLL', state: SOLVED };
const DRILLS = { OLL2: ['OLL', [21, 22, 23, 24, 25, 26, 27, 44, 45, 2]], PLL2: ['PLL', ['T', 'Y', 'Ua', 'Ub', 'H', 'Z']], F2L: ['F2L'], OLL: ['OLL'], PLL: ['PLL'] };
onSize($('drillCv'), () => drill.c && paintCube($('drillCv'), drill.state, { dim: dimBy(drill.mask), zoom: 1.1 }));
function nextDrill() {
  const [kind, ids] = DRILLS[store.set], pool = SETS[kind].filter((c) => (!ids || ids.includes(c.n)) && c !== drill.c), bag = pool.flatMap((c) => (store.algs.includes(c.id) ? [c] : [c, c, c]));
  const c = bag[Math.floor(Math.random() * bag.length)], inv = invAlg(c.alg); Object.assign(drill, { c, kind, state: applyAlg(BASE, inv), mask: applyAlg(FOCUS[FOCUS_OF[kind]], inv) }); painters.get($('drillCv'))();
  $('drill').replaceChildren(el('p', { textContent: `Đây là trường hợp nào trong bộ ${kind}?` }), Object.assign(el('div', { className: 'row' }, el('button', { className: 'btn blue', textContent: 'Xem đáp án', onclick: showDrill }), el('button', { className: 'btn', textContent: 'Bỏ qua', onclick: nextDrill })), { style: 'margin-top:14px' }));
}
function showDrill() {
  const c = drill.c, set = (known) => { store.algs = store.algs.filter((x) => x !== c.id); if (known) store.algs.push(c.id); save(); nextDrill(); };
  $('drill').replaceChildren(el('b', { textContent: `${c.id}, ${c.group.toLowerCase()}` }), el('code', { textContent: c.alg }), el('div', { className: 'row' }, el('button', { className: 'btn blue', textContent: 'Mình đã thuộc', onclick: () => set(true) }), el('button', { className: 'btn', textContent: 'Chưa thuộc', onclick: () => set(false) })));
}
$('set').value = store.set; $('set').onchange = (e) => { store.set = e.target.value; save(); nextDrill(); };

/* ---------- Chuyển trang ---------- */
const VIEWS = { giai: 'v-home', quet: 'v-scan', mau: 'v-edit', 'loi-giai': 'v-solve', hoc: 'v-hoc', luyen: 'v-luyen' };
let current = '';
const go = (h) => { if (location.hash.slice(1) === h) route(); else location.hash = h; };
function route() {
  let h = location.hash.slice(1), arg = null;
  if (h.startsWith('hoc-')) { arg = h.slice(4); h = 'hoc'; }
  if (!VIEWS[h]) h = 'giai';
  if (h === 'loi-giai' && !sol.cube) { if (store.cube) { openSolve(store.cube, true); return; } h = 'giai'; }
  for (const k in VIEWS) $(VIEWS[k]).hidden = k !== h;
  document.querySelectorAll('nav a').forEach((a) => { const k = a.hash.slice(1), on = k === h || (k === 'giai' && ['quet', 'mau', 'loi-giai'].includes(h)); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  if (h !== 'quet') { camStop(); $('gate').hidden = false; $('finderMsg').hidden = true; }
  if (h !== 'loi-giai') sp.stop(); if (h !== 'hoc') lp.stop();
  if (h === 'giai') showHome(); else if (h === 'quet') showStep(); else if (h === 'mau') drawNet(); else if (h === 'hoc') openLesson(arg); else if (h === 'luyen') { if (!scr) { newScramble(); nextDrill(); } drawTimes(); }
  if (current !== h + arg) scrollTo(0, 0); current = h + arg;
}
addEventListener('hashchange', route);
addEventListener('keydown', (e) => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox') return;
  const p = !$('v-solve').hidden ? sp : !$('v-hoc').hidden ? lp : null;
  if (p && e.key === 'ArrowRight') { e.preventDefault(); p.stop(); p.step(1); } else if (p && e.key === 'ArrowLeft') { e.preventDefault(); p.stop(); p.step(-1); }
  else if (e.code === 'Space') { if (p && e.target.tagName !== 'BUTTON') { e.preventDefault(); p.play(); } else if (!$('v-luyen').hidden && (e.target === document.body || e.target === $('clock'))) { e.preventDefault(); if (!e.repeat) clockDown(); } }
});
addEventListener('keyup', (e) => { if (e.code === 'Space' && !$('v-luyen').hidden && clock.arm) { e.preventDefault(); clockUp(); } });
drawModes();
document.addEventListener('visibilitychange', () => { if (document.hidden) { sp.stop(); lp.stop(); } });
route();
