/* Vẽ khối 3D bằng canvas 2D, không cần thư viện. Cùng một hàm dùng cho mô hình xoay được và ảnh từng bước. */
const PAINT = { U: '#f7f7f2', R: '#d2122e', F: '#009b48', D: '#ffd500', L: '#ff6a13', B: '#0051ba', X: '#8d9299' };
const BODY = '#1a1a1c', INNER = '#2c2c30', PINK = '#ff2d9b', WHITE = '#ffffff';
const GO = [0, 113, 227], WHOLE = [255, 149, 0]; // mũi tên xanh: xoay một lớp. Mũi tên cam: xoay cả khối
const VIEW = { yaw: -37, pitch: 27 };

const SHADES = new Map(); // mỗi khung hình tô vài trăm mảng, nhớ lại màu đã tính cho nhẹ máy
/* k: sáng tối theo hướng sáng. f: nhạt dần về màu nền to, dùng cho các lớp đứng yên. */
function shade(hex, k, f = 0, to = 245) {
  const q = Math.round(k * 64), w = Math.round(f * 24), key = `${hex}${q},${w},${to}`; let v = SHADES.get(key); if (!v) { if (SHADES.size > 4000) SHADES.clear(); SHADES.set(key, (v = shadeOf(hex, q / 64, w / 24, to))); } return v;
}
function shadeOf(hex, k, f, to) {
  const n = parseInt(hex.slice(1), 16), g = (v) => { const x = Math.min(255, v * k); return Math.round(x + (to - x) * f); };
  return `rgb(${g(n >> 16)},${g((n >> 8) & 255)},${g(n & 255)})`;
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

/* opts: yaw, pitch (độ), turn {move, t 0..1}, arrow (tên bước), ghost (hiện mặt khuất), mark (hàm i -> màu khung đánh dấu), dim (hàm i -> true nếu làm mờ), zoom, shadow,
   cue (0..1, mặc định 1 khi có arrow): lớp sắp xoay tách ra và các lớp khác nhạt đi tới mức nào, paper: độ sáng của nền để nhạt về đó, names: chữ in lên ô {số ô: chữ} */
function drawCube(ctx, w, h, state, opts = {}) {
  const { sp, DIST, S, toView, proj, cam } = viewer(w, h, opts);
  const light = (() => { const l = [-0.35, 0.85, 0.55], n = Math.hypot(...l); return l.map((v) => v / n); })();
  const lit = (n) => { const v = toView(n); return 0.84 + 0.2 * Math.max(-0.4, v[0] * light[0] + v[1] * light[1] + v[2] * light[2]); };
  const poly = (pts, fill, stroke, lw) => {
    ctx.beginPath(); pts.forEach((p, i) => { const q = proj(p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
  };
  const turn = opts.turn && moveInfo(opts.turn.move), next = opts.arrow ? moveInfo(opts.arrow) : turn, cue = next && next.layers.length < 3 ? opts.cue ?? (opts.arrow ? 1 : 0) : 0, paper = opts.paper ?? 245;
  const ang = turn ? (turn.q * Math.PI * opts.turn.t) / 2 : 0, axis = next ? next.axis : 1;
  const out = cue ? Math.sign(next.layers.reduce((x, y) => x + y, 0)) * 0.24 * cue : 0, liftOf = (layer) => (cue && next.layers.includes(layer) ? out : 0), pale = (layer) => (cue && !next.layers.includes(layer) ? 0.56 * cue : 0);
  const angOf = (layer) => (turn && turn.layers.includes(layer) ? ang : 0);
  const quad = (pos, n, shape, lift, layer) => {
    const k = n.findIndex((v) => v), a = (k + 1) % 3, b = (k + 2) % 3;
    return shape.map(([u, v]) => {
      const p = pos.slice(); p[k] += n[k] * (0.5 + lift); p[a] += u; p[b] += v; p[axis] += liftOf(layer);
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
      poly(quad(f.pos, f.n, ROUND, 1.7, f.pos[axis]), shade(paint(i), 0.95, pale(f.pos[axis]), paper), 'rgba(0,0,0,.16)', 1);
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
        if (sgn * lc[k] <= sgn * (pos[k] + (k === axis ? liftOf(layer) : 0)) + 0.5) continue; // mặt quay lưng lại camera
        if (k !== axis && pos[k] !== sgn) continue;          // giáp viên khác trong cùng lớp
        if (k === axis && pos[k] !== sgn && angOf(layer) === angOf(layer + sgn) && liftOf(layer) === liftOf(layer + sgn)) continue;
        const n = [0, 0, 0]; n[k] = sgn;
        const wn = g ? rotVec(n, axis, g) : n, L = lit(wn);
        const outer = pos[k] === sgn, body = shade(outer ? BODY : INNER, L, pale(layer), paper);
        poly(quad(pos, n, SQUARE, 0, layer), body, body, 0.8);
        if (outer) { const i = own.find((x) => FACELETS[x].n[k] === sgn), mk = opts.mark && opts.mark(i); if (mk) poly(quad(pos, n, FRAME, 0.006, layer), mk); poly(quad(pos, n, ROUND, 0.012, layer), shade(paint(i), L, pale(layer), paper)); if (mk === WHITE) target(pos, n, 0.014, layer); }
      }
    }
  }
  for (const i in opts.names || {}) { // chữ in ngay trên ô, chỉ dùng cho ba mặt đang thấy
    const f = FACELETS[i], k = f.n.findIndex((v) => v), at = (x, y, z) => { const p = [f.pos[0] + x, f.pos[1] + y, f.pos[2] + z]; p[k] += f.n[k] * 0.52; return proj(p); };
    const o = at(0, 0, 0), a = f.face === 'R' ? at(0, 0, -1) : at(1, 0, 0), b = f.face === 'U' ? at(0, 0, 1) : at(0, -1, 0), t = opts.names[i], big = t.length < 2 ? 64 : 25;
    ctx.save(); ctx.transform(a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], o[0], o[1]); ctx.scale(0.01, 0.01); ctx.font = `700 ${big}px -apple-system,system-ui,"Segoe UI",Roboto,"Noto Sans",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(t).width; if (w > 78) ctx.scale(78 / w, 78 / w); ctx.fillStyle = 'UD'.includes(state[i]) ? '#1d1d1f' : '#fff'; ctx.fillText(t, 0, big * 0.04); ctx.restore();
  }
  if (opts.arrow && opts.cue !== 0) drawArrow(next, opts.cue ?? 1);

  /* Mũi tên là một cung tròn chạy ngoài khối, quanh đúng trục của lớp sắp xoay, ở phía người xem nhìn thấy.
     Nửa vòng thì cung dài hơn và có nhãn ×2. */
  function drawArrow(m, alpha) {
    const A = m.axis, P = (A + 1) % 3, Q = (A + 2) % 3, u = S / DIST, whole = m.layers.length === 3, half = Math.abs(m.q) === 2, dir = Math.sign(m.q);
    const mid = m.layers.reduce((x, y) => x + y, 0) / m.layers.length + out, facing = Math.atan2(cam[Q], cam[P]), span = ((half ? 150 : 104) * Math.PI) / 180, R = whole ? 2.4 : 2.22, pts = [];
    for (let k = 0; k <= 48; k++) { const a = facing + dir * (k / 48 - 0.5) * span, v = [0, 0, 0]; v[A] = mid; v[P] = Math.cos(a) * R; v[Q] = Math.sin(a) * R; pts.push(proj(v)); }
    const W = u * (whole ? 0.42 : 0.28), hl = u * (whole ? 0.95 : 0.74), hw = hl * 0.6, rim = Math.max(1.4, u * 0.085), z = pts[48], a = pts[0];
    let cut = 47; while (cut > 1 && Math.hypot(pts[cut][0] - z[0], pts[cut][1] - z[1]) < hl * 0.8) cut--;
    const L = Math.hypot(z[0] - pts[cut][0], z[1] - pts[cut][1]) || 1, dx = (z[0] - pts[cut][0]) / L, dy = (z[1] - pts[cut][1]) / L, bx = z[0] - dx * hl, by = z[1] - dy * hl, rgb = (whole ? WHOLE : GO).join();
    const tail = (c) => { const g = ctx.createLinearGradient(a[0], a[1], z[0], z[1]); g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(0.45, `rgba(${c},1)`); return g; };
    const line = (c, lw) => { ctx.beginPath(); for (let k = 0; k <= cut; k++) ctx[k ? 'lineTo' : 'moveTo'](pts[k][0], pts[k][1]); ctx.strokeStyle = tail(c); ctx.lineWidth = lw; ctx.stroke(); };
    const tip = (c, lw) => { ctx.beginPath(); ctx.moveTo(z[0], z[1]); ctx.lineTo(bx - dy * hw, by + dx * hw); ctx.lineTo(bx + dy * hw, by - dx * hw); ctx.closePath(); ctx.fillStyle = ctx.strokeStyle = `rgb(${c})`; ctx.lineWidth = lw; ctx.stroke(); ctx.fill(); };
    ctx.save(); ctx.globalAlpha *= alpha; ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    line('255,255,255', W + rim * 2); tip('255,255,255', rim * 2 + u * 0.14); line(rgb, W); tip(rgb, u * 0.14);
    if (half) {
      const [x, y] = pts[24], r = u * (whole ? 0.52 : 0.46); ctx.beginPath(); ctx.arc(x, y, r + rim * 0.6, 0, 7); ctx.fillStyle = `rgb(${rgb})`; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.fillStyle = whole ? '#8a4b00' : `rgb(${rgb})`; ctx.font = `700 ${r * 1.02}px -apple-system,system-ui,"Segoe UI",Roboto,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('×2', x, y + r * 0.06);
    }
    ctx.restore();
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
