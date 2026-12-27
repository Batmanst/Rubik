/* Mô hình khối 3x3: 54 ô màu theo thứ tự U R F D L B, mỗi mặt 9 ô đọc từ trái sang phải, trên xuống dưới.
   Trục: x sang phải (R), y lên trên (U), z về phía người nhìn (F). */
const FACES = 'URFDLB';
const FACE_AXIS = { U: [1, 1], D: [1, -1], R: [0, 1], L: [0, -1], F: [2, 1], B: [2, -1] };

const FACELETS = (() => {
  const at = {
    U: (r, c) => [c - 1, 1, r - 1],
    R: (r, c) => [1, 1 - r, 1 - c],
    F: (r, c) => [c - 1, 1 - r, 1],
    D: (r, c) => [c - 1, -1, 1 - r],
    L: (r, c) => [-1, 1 - r, c - 1],
    B: (r, c) => [1 - c, 1 - r, -1],
  };
  const out = [];
  for (const f of FACES) for (let i = 0; i < 9; i++) {
    const n = [0, 0, 0];
    n[FACE_AXIS[f][0]] = FACE_AXIS[f][1];
    out.push({ face: f, pos: at[f](Math.floor(i / 3), i % 3), n });
  }
  return out;
})();
const facKey = (pos, n) => pos.join() + '|' + n.join();
const FACELET_AT = new Map(FACELETS.map((f, i) => [facKey(f.pos, f.n), i]));

/* Quay một vector quanh trục, q là số lần 90° theo quy tắc bàn tay phải. */
function rotQ(v, axis, q) {
  let r = v.slice();
  const a = (axis + 1) % 3, b = (axis + 2) % 3;
  for (let i = 0; i < ((q % 4) + 4) % 4; i++) {
    const x = r[a], y = r[b];
    r[a] = -y || 0; r[b] = x || 0;
  }
  return r;
}

/* axis, các lớp bị quay, và chiều của một lần 90° "thuận" */
const MOVE_BASE = {
  U: [1, [1], -1], D: [1, [-1], 1], R: [0, [1], -1], L: [0, [-1], 1], F: [2, [1], -1], B: [2, [-1], 1],
  M: [0, [0], 1], E: [1, [0], 1], S: [2, [0], -1],
  u: [1, [1, 0], -1], d: [1, [-1, 0], 1], r: [0, [1, 0], -1], l: [0, [-1, 0], 1], f: [2, [1, 0], -1], b: [2, [-1, 0], 1],
  x: [0, [-1, 0, 1], -1], y: [1, [-1, 0, 1], -1], z: [2, [-1, 0, 1], -1],
};
const MOVE_CACHE = {};
function moveInfo(m) {
  if (MOVE_CACHE[m]) return MOVE_CACHE[m];
  const [axis, layers, dir] = MOVE_BASE[m[0]];
  const amount = m.endsWith('2') ? 2 : m.endsWith("'") ? -1 : 1;
  const q = dir * amount;
  const perm = new Uint8Array(54);
  FACELETS.forEach((f, i) => {
    perm[i] = layers.includes(f.pos[axis])
      ? FACELET_AT.get(facKey(rotQ(f.pos, axis, q), rotQ(f.n, axis, q))) : i;
  });
  return (MOVE_CACHE[m] = { name: m, axis, layers, q, amount, perm });
}

const SOLVED = FACES.split('').map((f) => f.repeat(9)).join('');
function applyMove(state, m) {
  const p = moveInfo(m).perm, out = new Array(54);
  for (let i = 0; i < 54; i++) out[p[i]] = state[i];
  return out.join('');
}
function parseAlg(s) {
  const out = [];
  const re = /([URFDLBMESurfdlbxyz])(w?)(2'|2|'|’)?/g;
  let k;
  while ((k = re.exec(s))) {
    const suf = k[3] ? (k[3][0] === '2' ? '2' : "'") : '';
    out.push((k[2] ? k[1].toLowerCase() : k[1]) + suf);
  }
  return out;
}
const toMoves = (a) => (Array.isArray(a) ? a : parseAlg(a));
/* Công thức dạng chuỗi được đổi sang một hoán vị và nhớ lại, vì bộ giải thử đi thử lại rất nhiều lần. */
const ALG_CACHE = new Map();
function applyAlg(state, a) {
  if (Array.isArray(a)) return a.reduce(applyMove, state);
  let p = ALG_CACHE.get(a);
  if (!p) {
    p = Array.from({ length: 54 }, (_, i) => i);
    for (const m of parseAlg(a)) { const q = moveInfo(m).perm; p = p.map((x) => q[x]); }
    ALG_CACHE.set(a, p);
  }
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[p[i]] = state[i];
  return out.join('');
}
const invMove = (m) => (m.endsWith('2') ? m : m.endsWith("'") ? m[0] : m + "'");
const invAlg = (a) => toMoves(a).map(invMove).reverse();
const isRotation = (m) => 'xyz'.includes(m[0]);
const isSolved = (s) => { for (let f = 0; f < 6; f++) for (let i = 1; i < 9; i++) if (s[f * 9 + i] !== s[f * 9]) return false; return true; };

/* Gộp các bước liền nhau trên cùng một mặt: U U -> U2, U U' -> bỏ. */
function simplify(moves) {
  const out = [];
  for (const m of moves) {
    const last = out[out.length - 1];
    if (last && last[0] === m[0]) {
      const amt = (x) => (x.endsWith('2') ? 2 : x.endsWith("'") ? 3 : 1);
      const t = (amt(last) + amt(m)) % 4;
      out.pop();
      if (t) out.push(m[0] + ['', '', '2', "'"][t]);
    } else out.push(m);
  }
  return out;
}

/* ---- Viên góc và viên cạnh ---- */
const fi = (name) => FACES.indexOf(name[0]) * 9 + (+name[1] - 1);
const CORNER_NAMES = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_NAMES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];
const CORNER_FAC = [['U9', 'R1', 'F3'], ['U7', 'F1', 'L3'], ['U1', 'L1', 'B3'], ['U3', 'B1', 'R3'], ['D3', 'F9', 'R7'], ['D1', 'L9', 'F7'], ['D7', 'B9', 'L7'], ['D9', 'R9', 'B7']].map((a) => a.map(fi));
const EDGE_FAC = [['U6', 'R2'], ['U8', 'F2'], ['U4', 'L2'], ['U2', 'B2'], ['D6', 'R8'], ['D2', 'F8'], ['D4', 'L8'], ['D8', 'B8'], ['F6', 'R4'], ['F4', 'L6'], ['B6', 'L4'], ['B4', 'R6']].map((a) => a.map(fi));

function toCubie(s) {
  const cp = [], co = [], ep = [], eo = [];
  for (let i = 0; i < 8; i++) {
    const c = CORNER_FAC[i].map((k) => s[k]);
    const o = c.findIndex((x) => x === 'U' || x === 'D');
    if (o < 0) { cp.push(-1); co.push(0); continue; }
    const name = c[o] + c[(o + 1) % 3] + c[(o + 2) % 3];
    cp.push(CORNER_NAMES.indexOf(name)); co.push(o);
  }
  for (let i = 0; i < 12; i++) {
    const e = EDGE_FAC[i].map((k) => s[k]);
    let j = EDGE_NAMES.indexOf(e[0] + e[1]), o = 0;
    if (j < 0) { j = EDGE_NAMES.indexOf(e[1] + e[0]); o = 1; }
    ep.push(j); eo.push(o);
  }
  return { cp, co, ep, eo };
}
const parity = (p) => { let n = 0; for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) if (p[j] > p[i]) n++; return n % 2; };

/* Kiểm tra khối có thật hay không. Trả về null nếu hợp lệ, nếu không thì trả về {code, items}. */
function checkCube(s) {
  const count = {};
  for (const c of s) count[c] = (count[c] || 0) + 1;
  const bad = FACES.split('').filter((f) => count[f] !== 9);
  if (bad.length) return { code: 'count', count, items: [] };
  const c = toCubie(s);
  const items = [];
  c.cp.forEach((v, i) => { if (v < 0) items.push(...CORNER_FAC[i]); });
  c.ep.forEach((v, i) => { if (v < 0) items.push(...EDGE_FAC[i]); });
  if (items.length) return { code: 'piece', items };
  const seenC = {}, seenE = {};
  c.cp.forEach((v, i) => { if (v in seenC) items.push(...CORNER_FAC[i], ...CORNER_FAC[seenC[v]]); seenC[v] = i; });
  c.ep.forEach((v, i) => { if (v in seenE) items.push(...EDGE_FAC[i], ...EDGE_FAC[seenE[v]]); seenE[v] = i; });
  if (items.length) return { code: 'dup', items };
  if (c.co.reduce((a, b) => a + b, 0) % 3) return { code: 'twist', items };
  if (c.eo.reduce((a, b) => a + b, 0) % 2) return { code: 'flip', items };
  if (parity(c.cp) !== parity(c.ep)) return { code: 'parity', items };
  return null;
}

/* Quay riêng 9 ô của một mặt (dùng khi người chơi cầm khối sai chiều lúc quét). */
const ROT9 = [6, 3, 0, 7, 4, 1, 8, 5, 2];
const rotFace9 = (a, n) => { for (let i = 0; i < n; i++) a = ROT9.map((k) => a[k]); return a; };

/* Nếu khối không hợp lệ, thử xoay từng mặt để tìm cách ghép hợp lệ với ít mặt phải xoay nhất. */
function fixFaceTurns(s) {
  const faces = FACES.split('').map((_, i) => s.slice(i * 9, i * 9 + 9).split(''));
  const rots = faces.map((f) => [0, 1, 2, 3].map((n) => rotFace9(f, n).join('')));
  let best = null, ties = 0;
  for (let k = 0; k < 4096; k++) {
    const t = [0, 1, 2, 3, 4, 5].map((i) => (k >> (2 * i)) & 3);
    const cost = t.filter(Boolean).length;
    if (best && cost > best.cost) continue;
    const cand = t.map((n, i) => rots[i][n]).join('');
    if (checkCube(cand)) continue;
    if (!best || cost < best.cost) { best = { state: cand, turns: t, cost }; ties = 1; }
    else if (cand !== best.state) ties++;
  }
  return best && { ...best, ties };
}

function randomState(rand = Math.random) {
  const shuffle = (n) => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const cp = shuffle(8), ep = shuffle(12);
  if (parity(cp) !== parity(ep)) [ep[0], ep[1]] = [ep[1], ep[0]];
  const co = Array.from({ length: 8 }, () => Math.floor(rand() * 3));
  co[7] = (3 - (co.slice(0, 7).reduce((a, b) => a + b, 0) % 3)) % 3;
  const eo = Array.from({ length: 12 }, () => Math.floor(rand() * 2));
  eo[11] = eo.slice(0, 11).reduce((a, b) => a + b, 0) % 2;
  return fromCubie({ cp, co, ep, eo });
}
function fromCubie({ cp, co, ep, eo }) {
  const s = SOLVED.split('');
  for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) s[CORNER_FAC[i][(k + co[i]) % 3]] = CORNER_NAMES[cp[i]][k];
  for (let i = 0; i < 12; i++) for (let k = 0; k < 2; k++) s[EDGE_FAC[i][(k + eo[i]) % 2]] = EDGE_NAMES[ep[i]][k];
  return s.join('');
}
function randomScramble(n = 20) {
  const out = [], ax = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };
  while (out.length < n) {
    const f = FACES[Math.floor(Math.random() * 6)], a = out[out.length - 1], b = out[out.length - 2];
    if (a && a[0] === f) continue;
    if (a && b && ax[a[0]] === ax[f] && ax[b[0]] === ax[f]) continue;
    out.push(f + ['', "'", '2'][Math.floor(Math.random() * 3)]);
  }
  return out;
}
