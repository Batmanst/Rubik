/* Vẽ khối 3D bằng canvas 2D, không cần thư viện. Cùng một hàm dùng cho mô hình xoay được và ảnh từng bước. */
const PAINT = { U: '#f7f7f2', R: '#d2122e', F: '#009b48', D: '#ffd500', L: '#ff6a13', B: '#0051ba', X: '#8d9299' };
const BODY = '#1a1a1c', INNER = '#2c2c30', PINK = '#ff2d9b', WHITE = '#ffffff';
const VIEW = { yaw: -37, pitch: 27 };

const SHADES = new Map(); // mỗi khung hình tô vài trăm mảng, nhớ lại màu đã tính cho nhẹ máy
function shade(hex, k) {
  const q = Math.round(k * 64), key = hex + q; let v = SHADES.get(key); if (!v) { if (SHADES.size > 4000) SHADES.clear(); SHADES.set(key, (v = shadeOf(hex, q / 64))); } return v;
}
function shadeOf(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function rotVec(v, axis, ang) {
  const a = (axis + 1) % 3, b = (axis + 2) % 3, c = Math.cos(ang), s = Math.sin(ang), r = v.slice();
  r[a] = v[a] * c - v[b] * s; r[b] = v[a] * s + v[b] * c;
  return r;
}
const ROUND = (() => { // sticker bo góc, toạ độ trong ô [-0.5, 0.5]
  const h = 0.43, r = 0.14, pts = [];
  for (const [cx, cy, a0] of [[h - r, h - r, 0], [r - h, h - r, 90], [r - h, r - h, 180], [h - r, r - h, 270]])
    for (let i = 0; i <= 3; i++) { const a = ((a0 + i * 30) * Math.PI) / 180; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return pts;
})();
const FRAME = ROUND.map(([x, y]) => [x * 1.19, y * 1.19]);
const SQUARE = [[0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]];
const cubieAt = (p) => (p[0] + 1) * 9 + (p[1] + 1) * 3 + p[2] + 1;
const FAC_BY_CUBIE = (() => { const m = Array.from({ length: 27 }, () => []); FACELETS.forEach((f, i) => m[cubieAt(f.pos)].push(i)); return m; })();
const DOT = Array.from({ length: 16 }, (_, i) => [0.17 * Math.cos((i * Math.PI) / 8), 0.17 * Math.sin((i * Math.PI) / 8)]), DOT2 = DOT.map(([x, y]) => [x * 0.55, y * 0.55]);

/* Phép chiếu chung cho việc vẽ và việc dò ô dưới ngón tay. */
function viewer(w, h, opts) {
  const yaw = ((opts.yaw ?? VIEW.yaw) * Math.PI) / 180, pitch = ((opts.pitch ?? VIEW.pitch) * Math.PI) / 180;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const DIST = 11, S = Math.min(w, h) * 0.178 * (opts.zoom ?? 1) * DIST;
  const ox = w / 2, oy = h * (opts.shadow === false ? 0.5 : 0.475);
  const toView = (p) => { const x = p[0] * cy + p[2] * sy, z = -p[0] * sy + p[2] * cy; return [x, p[1] * cp - z * sp, p[1] * sp + z * cp]; };
  const proj = (p) => { const v = toView(p), k = S / (DIST - v[2]); return [ox + v[0] * k, oy - v[1] * k]; };
  return { sp, DIST, S, toView, proj, cam: [-sy * cp * DIST, sp * DIST, cy * cp * DIST] }; // cam: vị trí camera trong toạ độ khối
}
/* Ô nằm dưới điểm (x, y) của khung vẽ, kể cả các mặt khuất đang hiện lơ lửng; -1 nếu không trúng ô nào. */
function hitCube(w, h, opts, x, y) {
  const { proj, cam } = viewer(w, h, opts);
  const inside = (f, lift) => {
    const k = f.n.findIndex((v) => v), a = (k + 1) % 3, b = (k + 2) % 3, q = SQUARE.map(([u, v]) => { const p = f.pos.slice(); p[k] += f.n[k] * (0.5 + lift); p[a] += u; p[b] += v; return proj(p); });
    let sign = 0; for (let i = 0; i < 4; i++) { const [p, r] = [q[i], q[(i + 1) % 4]], c = Math.sign((r[0] - p[0]) * (y - p[1]) - (r[1] - p[1]) * (x - p[0])); if (sign && c !== sign) return false; sign = c; } return true;
  };
  const faces = (f) => f.n[0] * cam[0] + f.n[1] * cam[1] + f.n[2] * cam[2];
  const front = FACELETS.findIndex((f) => faces(f) > 1.5 && inside(f, 0)); if (front >= 0 || !opts.ghost) return front;
  return FACELETS.findIndex((f) => faces(f) <= 1.5 && inside(f, 1.7));
}

/* Bóng đổ mềm, vẽ sẵn một lần rồi kéo giãn theo góc nhìn. */
let SHADOW = null;
function shadowSprite() {
  if (SHADOW) return SHADOW; const n = 128; SHADOW = document.createElement('canvas'); SHADOW.width = SHADOW.height = n; const c = SHADOW.getContext('2d'), g = c.createRadialGradient(n / 2, n / 2, n * 0.17, n / 2, n / 2, n / 2);
  g.addColorStop(0, 'rgba(0,0,0,.26)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, n, n); return SHADOW;
}

/* opts: yaw, pitch (độ), turn {move, t 0..1}, arrow (tên bước), ghost (hiện mặt khuất), mark (hàm i -> màu khung đánh dấu), dim (hàm i -> true nếu làm mờ), zoom, shadow */
function drawCube(ctx, w, h, state, opts = {}) {
  const { sp, DIST, S, toView, proj, cam } = viewer(w, h, opts);
  const light = (() => { const l = [-0.35, 0.85, 0.55], n = Math.hypot(...l); return l.map((v) => v / n); })();
  const lit = (n) => { const v = toView(n); return 0.84 + 0.2 * Math.max(-0.4, v[0] * light[0] + v[1] * light[1] + v[2] * light[2]); };
  const poly = (pts, fill, stroke, lw) => {
    ctx.beginPath(); pts.forEach((p, i) => { const q = proj(p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
  };
  const turn = opts.turn && moveInfo(opts.turn.move);
  const ang = turn ? (turn.q * Math.PI * opts.turn.t) / 2 : 0, axis = turn ? turn.axis : 1;
  const angOf = (layer) => (turn && turn.layers.includes(layer) ? ang : 0);
  const quad = (pos, n, shape, lift, layer) => {
    const k = n.findIndex((v) => v), a = (k + 1) % 3, b = (k + 2) % 3;
    return shape.map(([u, v]) => {
      const p = pos.slice(); p[k] += n[k] * (0.5 + lift); p[a] += u; p[b] += v;
      const g = angOf(layer); return g ? rotVec(p, axis, g) : p;
    });
  };
  const target = (pos, n, lift, layer) => { poly(quad(pos, n, DOT, lift, layer), WHITE, BODY, 1.4); poly(quad(pos, n, DOT2, lift + 0.002, layer), BODY); };
  const paint = (i) => (opts.dim && opts.dim(i) ? PAINT.X : PAINT[state[i]] || PAINT.X);

  if (opts.shadow !== false) {
    const c = proj([0, -1.5, 0]);
    const rx = (S / DIST) * 2.5, ry = (S / DIST) * (0.7 + 1.5 * Math.abs(sp));
    ctx.drawImage(shadowSprite(), c[0] - rx, c[1] + Math.min(w, h) * 0.07 * (opts.zoom ?? 1) - ry, rx * 2, ry * 2);
  }
  if (opts.ghost) { // các mặt khuất, hiện lơ lửng phía sau
    FACELETS.forEach((f, i) => {
      const g = angOf(f.pos[axis]), n = g ? rotVec(f.n, axis, g) : f.n;
      if (n[0] * cam[0] + n[1] * cam[1] + n[2] * cam[2] > 1.5) return;
      const mk = opts.mark && opts.mark(i); if (mk) poly(quad(f.pos, f.n, FRAME, 1.69, f.pos[axis]), mk, mk === WHITE ? BODY : null, 1);
      poly(quad(f.pos, f.n, ROUND, 1.7, f.pos[axis]), shade(paint(i), 0.95), 'rgba(0,0,0,.16)', 1);
      if (mk === WHITE) target(f.pos, f.n, 1.71, f.pos[axis]);
    });
  }
  const far = (c) => [-1, 0, 1].sort((p, q) => Math.abs(q - c) - Math.abs(p - c));
  const a = (axis + 1) % 3, b = (axis + 2) % 3;
  for (const layer of far(cam[axis])) {
    const g = angOf(layer), lc = g ? rotVec(cam, axis, -g) : cam;
    for (const pa of far(lc[a])) for (const pb of far(lc[b])) {
      const pos = [0, 0, 0]; pos[axis] = layer; pos[a] = pa; pos[b] = pb;
      const own = FAC_BY_CUBIE[cubieAt(pos)];
      for (let k = 0; k < 3; k++) for (const sgn of [-1, 1]) {
        if (sgn * lc[k] <= sgn * pos[k] * 1 + 0.5) continue; // mặt quay lưng lại camera
        if (k !== axis && pos[k] !== sgn) continue;          // giáp viên khác trong cùng lớp
        if (k === axis && pos[k] !== sgn && angOf(layer) === angOf(layer + sgn)) continue;
        const n = [0, 0, 0]; n[k] = sgn;
        const wn = g ? rotVec(n, axis, g) : n, L = lit(wn);
        const outer = pos[k] === sgn, body = shade(outer ? BODY : INNER, L);
        poly(quad(pos, n, SQUARE, 0, layer), body, body, 0.8);
        if (outer) { const i = own.find((x) => FACELETS[x].n[k] === sgn), mk = opts.mark && opts.mark(i); if (mk) poly(quad(pos, n, FRAME, 0.006, layer), mk); poly(quad(pos, n, ROUND, 0.012, layer), shade(paint(i), L)); if (mk === WHITE) target(pos, n, 0.014, layer); }
      }
    }
  }
  if (opts.arrow) drawArrow(moveInfo(opts.arrow));

  /* Mũi tên chạy trên dải ô bên hông của lớp sắp xoay, nên luôn chỉ đúng hướng các ô sẽ đi. */
  function drawArrow(m) {
    const A = m.axis, P = (A + 1) % 3, Q = (A + 2) % 3;
    const mid = m.layers.reduce((x, y) => x + y, 0) / m.layers.length;
    const sides = [[P, 1], [Q, 1], [P, -1], [Q, -1]]; // theo chiều quay dương
    const vis = sides.map(([k, s]) => s * cam[k] > 1.5);
    let start = sides.findIndex((_, i) => vis[i] && !vis[(i + 3) % 4]);
    if (start < 0) return;
    const count = vis[(start + 1) % 4] ? 2 : 1, R = 1.56, E = 1.12;
    const pts = [];
    for (let j = 0; j < count; j++) {
      const [k, s] = sides[(start + j) % 4], o = k === P ? Q : P, dirO = k === P ? s : -s;
      const from = j === 0 ? -E : -R, to = j === count - 1 ? E : R;
      for (const t of [from, to]) { const p = [0, 0, 0]; p[A] = mid; p[k] = s * R; p[o] = t * dirO; if (!(j && t === from)) pts.push({ p, k, s }); }
    }
    if (m.q < 0) pts.reverse();
    const wide = m.layers.length === 3 ? 0.27 : 0.16, headW = wide * 2.5, headL = 0.56;
    const end = pts[pts.length - 1].p, pre = pts[pts.length - 2].p;
    const len = Math.hypot(...end.map((v, i) => v - pre[i])), d = end.map((v, i) => (v - pre[i]) / len);
    const off = (p, w0, along = 0) => { const q = p.map((v, i) => v + d[i] * along); q[A] += w0; return q; };
    const neck = off(end, 0, -headL);
    const left = [], right = [];
    pts.slice(0, -1).forEach(({ p }) => { const l = p.slice(), r = p.slice(); l[A] += wide; r[A] -= wide; left.push(l); right.push(r); });
    const nl = neck.slice(), nr = neck.slice(); nl[A] += wide; nr[A] -= wide;
    const hl = neck.slice(), hr = neck.slice(); hl[A] += headW; hr[A] -= headW;
    let shape = [...left, nl, hl, end, hr, nr, ...right.reverse()];
    const u = S / DIST;
    poly(shape, '#ffffff', BODY, Math.max(1.2, u * 0.06));
    if (Math.abs(m.q) === 2) { // nửa vòng: thêm một đầu mũi tên nữa
      const back = -headL * 0.95, h2 = [off(neck, headW, back + headL * 0.0), off(end, 0, back), off(neck, -headW, back)];
      poly(h2, '#ffffff', BODY, Math.max(1.2, u * 0.06));
    }
  }
}

/* Canvas nét trên màn hình mật độ cao. */
function fitCanvas(cv, w, h) {
  const r = Math.min(2, window.devicePixelRatio || 1); // quá 2 điểm ảnh mắt không phân biệt được mà máy phải vẽ gấp đôi
  if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  const ctx = cv.getContext('2d'); ctx.setTransform(r, 0, 0, r, 0, 0); ctx.clearRect(0, 0, w, h); return ctx;
}

/* Sơ đồ nhìn từ trên xuống cho OLL và PLL. mode: 'oll' chỉ tô vàng, 'pll' tô đủ màu và vẽ mũi tên. */
function drawTop(ctx, size, state, mode, alg) {
  const pad = size * 0.14, c = (size - 2 * pad) / 3, gap = Math.max(1, c * 0.05);
  const top = state[4], col = (i) => (mode === 'oll' ? (state[i] === top ? PAINT[top] : PAINT.X) : PAINT[state[i]]);
  const box = (x, y, w, h, fill, r = 3) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fill(); };
  box(pad - gap * 2, pad - gap * 2, 3 * c + gap * 4, 3 * c + gap * 4, BODY, 6);
  for (let i = 0; i < 9; i++) box(pad + (i % 3) * c + gap, pad + Math.floor(i / 3) * c + gap, c - 2 * gap, c - 2 * gap, col(i));
  const th = size * 0.07, g2 = gap * 3;
  for (let i = 0; i < 3; i++) {
    const F = fi('F' + (i + 1)), B = fi('B' + (3 - i)), R = fi('R' + (3 - i)), L = fi('L' + (i + 1)), p = pad + i * c + gap, ln = c - 2 * gap, far = pad + 3 * c + g2;
    const show = (k) => mode !== 'oll' || state[k] === top;
    if (show(F)) box(p, far, ln, th, col(F)); if (show(B)) box(p, pad - g2 - th, ln, th, col(B));
    if (show(R)) box(far, p, th, ln, col(R)); if (show(L)) box(pad - g2 - th, p, th, ln, col(L));
  }
  if (mode === 'pll' && alg) {
    const cc = toCubie(applyAlg(SOLVED, alg)), CP = [[2, 2], [0, 2], [0, 0], [2, 0]], EP = [[2, 1], [1, 2], [0, 1], [1, 0]];
    const at = ([x, y]) => [pad + (x + 0.5) * c, pad + (y + 0.5) * c];
    // bỏ lượt chỉnh tầng trên thừa ở cuối công thức để mũi tên gọn nhất
    let best = null;
    for (let u = 0; u < 4; u++) { const t = toCubie(applyAlg(applyAlg(SOLVED, alg), ['', 'U', 'U2', "U'"][u])); const n = [0, 1, 2, 3].filter((i) => t.cp[i] !== i).length + [0, 1, 2, 3].filter((i) => t.ep[i] !== i).length; const odd = t.cp.some((x, i) => i < 4 && x !== i && t.cp[x] === i) ? 0.5 : 0; if (!best || n + odd < best.n) best = { n: n + odd, t }; }
    ctx.lineWidth = Math.max(1.4, size * 0.02); ctx.strokeStyle = ctx.fillStyle = '#101214';
    const arrow = (p, q, both) => {
      const [x1, y1] = at(p), [x2, y2] = at(q), L0 = Math.hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / L0, dy = (y2 - y1) / L0, s = c * 0.16, hd = size * 0.055;
      const a = [x1 + dx * s, y1 + dy * s], b = [x2 - dx * s, y2 - dy * s];
      ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      const head = (t, sg) => { ctx.beginPath(); ctx.moveTo(t[0] + sg * dx * hd * 0.5, t[1] + sg * dy * hd * 0.5); ctx.lineTo(t[0] - sg * dx * hd - dy * hd * 0.65, t[1] - sg * dy * hd + dx * hd * 0.65); ctx.lineTo(t[0] - sg * dx * hd + dy * hd * 0.65, t[1] - sg * dy * hd - dx * hd * 0.65); ctx.fill(); };
      head(b, 1); if (both) head(a, -1);
    };
    for (const [arr, P] of [[best.t.cp, CP], [best.t.ep, EP]]) for (let to = 0; to < 4; to++) { const from = arr[to]; if (from === to) continue; const swap = arr[from] === to; if (swap && from > to) continue; arrow(P[from], P[to], swap); }
  }
}
