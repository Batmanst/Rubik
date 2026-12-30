/* Nhận dạng màu: đọc 9 ô của mỗi mặt, rồi phân loại cả 54 ô cùng lúc.
   Mỗi màu phải có đúng 9 ô nên đỏ/cam hoặc trắng/vàng dưới ánh đèn ấm vẫn tách được. */
const Scan = (() => {
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  function lab([r, g, b]) {
    const R = lin(r), G = lin(g), B = lin(b);
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  /* Mỗi mặt được chiếu sáng khác nhau khi xoay khối, nên quy sắc màu về cùng một độ sáng và coi nhẹ độ sáng. */
  const flat = (p) => { const k = 75 / (p[0] + 20); return [p[1] * k, p[2] * k]; };
  const dist = (p, q) => { const a = flat(p), b = flat(q); return Math.hypot((p[0] - q[0]) * WL, a[0] - b[0], a[1] - b[1]); };
  const WL = 0.45;
  const TYPICAL = { U: [205, 208, 210], R: [178, 32, 40], F: [28, 148, 76], D: [214, 200, 40], L: [232, 104, 36], B: [24, 78, 170] };
  const TYPICAL_LAB = {}; for (const f of FACES) TYPICAL_LAB[f] = lab(TYPICAL[f]);

  const median = (a) => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
  /* img: ImageData vuông chứa đúng khung 3x3. Trả về 9 màu và độ loang của từng ô.
     Ô tâm hay có logo in ở giữa nên được đọc riêng: lấy màu nền quanh logo, kèm tỉ lệ điểm nhạt màu (pale). */
  function sample(img) {
    const n = img.width, c = n / 3, out = [];
    for (let k = 0; k < 9; k++) {
      const x0 = Math.floor(((k % 3) + 0.28) * c), x1 = Math.floor(((k % 3) + 0.72) * c), y0 = Math.floor((Math.floor(k / 3) + 0.28) * c), y1 = Math.floor((Math.floor(k / 3) + 0.72) * c);
      const r = [], g = [], b = [];
      for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const i = (y * n + x) * 4; r.push(img.data[i]); g.push(img.data[i + 1]); b.push(img.data[i + 2]); }
      const ground = k === 4 && centre(img, c), rgb = ground ? ground.rgb : [median(r.slice()), median(g.slice()), median(b.slice())];
      let far = 0; for (let i = 0; i < r.length; i++) if (Math.abs(r[i] - rgb[0]) + Math.abs(g[i] - rgb[1]) + Math.abs(b[i] - rgb[2]) > 75) far++;
      out.push({ rgb, noisy: far / r.length, ...(ground && { pale: ground.pale }) });
    }
    return out;
  }
  /* Màu nền của ô tâm: lấy điểm trên cả ô, bỏ khe nhựa đen, rồi chọn cụm màu đông nhất.
     Vòng ngoài được tính nặng hơn vì logo nằm ở giữa. */
  function centre(img, c) {
    const n = img.width, px = [];
    for (let y = Math.floor(1.14 * c); y < 1.86 * c; y += 4) for (let x = Math.floor(1.14 * c); x < 1.86 * c; x += 4) {
      const i = (y * n + x) * 4, rgb = [img.data[i], img.data[i + 1], img.data[i + 2]], p = lab(rgb), out = Math.max(Math.abs(x / c - 1.5), Math.abs(y / c - 1.5));
      px.push({ rgb, p, f: flat(p), w: out > 0.24 ? 2 : 1 });
    }
    const top = px.map((q) => q.p[0]).sort((a, b) => b - a)[Math.floor(px.length * 0.1)], on = px.filter((q) => q.p[0] > top * 0.5);
    const near = (a, b) => Math.hypot((a.p[0] - b.p[0]) * WL, a.f[0] - b.f[0], a.f[1] - b.f[1]) < 11;
    let best = null, all = 0;
    for (const q of on) { all += q.w; let w = 0; for (const o of on) if (near(q, o)) w += o.w; if (!best || w > best.w) best = { q, w }; }
    const mine = on.filter((o) => near(best.q, o)), light = on.filter((q) => Math.hypot(...q.f) < 24 && q.p[0] > top * 0.8);
    return { rgb: [0, 1, 2].map((k) => median(mine.map((o) => o.rgb[k]))), pale: light.reduce((t, q) => t + q.w, 0) / all };
  }
  /* Hai lần đọc có phải cùng một mặt không: so 8 ô quanh tâm theo cả bốn chiều cầm, không cần nhìn tâm. */
  function sameFace(a, b) {
    const A = a.map(lab), B = b.map(lab);
    return [0, 1, 2, 3].some((n) => { const idx = rotFace9([0, 1, 2, 3, 4, 5, 6, 7, 8], n); const d = idx.map((j, k) => (k === 4 ? 0 : dist(A[k], B[j]))); return Math.max(...d) < 26 && median(d) < 13; });
  }
  /* Đoán nhanh một ô khi đang ngắm; refs là các tâm đã quét được. */
  function guess(rgb, refs = {}) {
    const p = lab(rgb); let best = 'U', bd = Infinity;
    for (const f of FACES) { const d = dist(p, refs[f] ? lab(refs[f]) : TYPICAL_LAB[f]); if (d < bd) { bd = d; best = f; } }
    const chroma = Math.hypot(p[1], p[2]);
    if (!refs.U && chroma < 16 && p[0] > 45) best = 'U';
    return best;
  }

  /* Thuật toán Hungary: ghép n hàng với n cột sao cho tổng chi phí nhỏ nhất. */
  function assign(cost) {
    const n = cost.length, u = new Float64Array(n + 1), v = new Float64Array(n + 1), p = new Int32Array(n + 1), way = new Int32Array(n + 1);
    for (let i = 1; i <= n; i++) {
      p[0] = i; let j0 = 0; const minv = new Float64Array(n + 1).fill(Infinity), used = new Uint8Array(n + 1);
      do {
        used[j0] = 1; const i0 = p[j0]; let delta = Infinity, j1 = 0;
        for (let j = 1; j <= n; j++) if (!used[j]) { const cur = cost[i0 - 1][j - 1] - u[i0] - v[j]; if (cur < minv[j]) { minv[j] = cur; way[j] = j0; } if (minv[j] < delta) { delta = minv[j]; j1 = j; } }
        for (let j = 0; j <= n; j++) if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
        j0 = j1;
      } while (p[j0]);
      do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
    }
    const out = new Array(n); for (let j = 1; j <= n; j++) out[p[j] - 1] = j - 1; return out;
  }

  /* faces: {U:[9 rgb], ...}. Trả về chuỗi trạng thái và danh sách ô chưa chắc chắn. */
  function classify(faces) {
    const pts = []; for (const f of FACES) for (const c of faces[f]) pts.push(lab(c));
    const free = pts.map((_, i) => i).filter((i) => i % 9 !== 4);
    let refs = FACES.split('').map((f, i) => { // tâm lệch hẳn màu tiêu chuẩn thì dựa thêm vào màu tiêu chuẩn
      const c = pts[i * 9 + 4], t = TYPICAL_LAB[f]; const d = dist(c, t); return d > 45 ? c.map((v, k) => v * 0.35 + t[k] * 0.65) : c;
    });
    // Tâm trắng hay bị logo che, nên chuẩn trắng lấy từ 8 ô nhạt màu nhất của cả khối.
    const pale = free.map((i) => pts[i]).sort((a, b) => Math.hypot(...flat(a)) - Math.hypot(...flat(b))).slice(0, 8), white = [0, 1, 2].map((k) => median(pale.map((p) => p[k])));
    if (dist(pts[4], white) > 14) { refs[0] = white; pts[4] = white; }
    let lab54 = null;
    for (let round = 0; round < 6; round++) {
      const cost = free.map((i) => { const d = refs.map((r) => dist(pts[i], r) ** 2); const row = []; for (let f = 0; f < 6; f++) for (let k = 0; k < 8; k++) row.push(d[f]); return row; });
      const a = assign(cost), next = pts.map((_, i) => Math.floor(i / 9));
      free.forEach((i, k) => { next[i] = Math.floor(a[k] / 8); });
      const same = lab54 && next.every((v, i) => v === lab54[i]); lab54 = next;
      refs = refs.map((_, f) => { const m = pts.filter((_, i) => lab54[i] === f); return [0, 1, 2].map((k) => median(m.map((p) => p[k]))); });
      if (same) break;
    }
    const unsure = free.filter((i) => { const d = refs.map((r) => dist(pts[i], r)); const own = d[lab54[i]]; const other = Math.min(...d.filter((_, f) => f !== lab54[i])); return own > other * 0.72; });
    const D = pts.map((p) => refs.map((r) => dist(p, r) ** 2));
    const state = lab54.map((f) => FACES[f]).join('');
    const fixed = checkCube(state) && repair(state, lab54, free, D);
    return fixed ? { state: fixed.state, unsure: [...new Set([...unsure, ...fixed.touched])], repaired: true } : { state, unsure };
  }
  /* Khối ghép ra không có thật: thử đổi những cặp ô gần màu nhau nhất cho tới khi hợp lệ. */
  function repair(state, lab54, free, D) {
    const swaps = [];
    for (let x = 0; x < free.length; x++) for (let y = x + 1; y < free.length; y++) {
      const i = free[x], j = free[y], a = lab54[i], b = lab54[j];
      if (a === b) continue;
      const own = D[i][a] + D[j][b], alt = D[i][b] + D[j][a];
      if (alt < own + 1500) swaps.push({ i, j, cost: alt - own });
    }
    swaps.sort((p, q) => p.cost - q.cost); swaps.length = Math.min(swaps.length, 70);
    const doSwap = (arr, { i, j }) => { const t = arr[i]; arr[i] = arr[j]; arr[j] = t; };
    let best = null;
    const test = (list) => {
      const cost = list.reduce((t, w) => t + w.cost, 0);
      if (best && cost >= best.cost) return;
      const arr = state.split(''); list.forEach((w) => doSwap(arr, w));
      const st = arr.join(''); if (!checkCube(st)) best = { cost, state: st, touched: list.flatMap((w) => [w.i, w.j]) };
    };
    for (const w of swaps) test([w]);
    for (let x = 0; x < swaps.length; x++) for (let y = x + 1; y < swaps.length; y++) {
      const p = swaps[x], q = swaps[y];
      if (p.i !== q.i && p.i !== q.j && p.j !== q.i && p.j !== q.j) test([p, q]);
    }
    return best;
  }
  return { sample, guess, classify, sameFace, lab, dist };
})();
