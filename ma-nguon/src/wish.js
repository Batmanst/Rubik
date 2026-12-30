/* Chuyển một ô màu từ chỗ đang đứng tới chỗ người chơi chọn.
   Đưa ra tối đa ba cách: nhanh nhất, giữ những viên đang đúng, và chỉ đổi chỗ ba viên. */
const Wish = (() => {
  const TURNS = []; for (const f of 'URFDLB') for (const s of ['', "'", '2']) TURNS.push(f + s);
  const SLICES = []; for (const f of 'MES') for (const s of ['', "'", '2']) SLICES.push(f + s);
  const PIECE = [...CORNER_FAC, ...EDGE_FAC], pieceOf = []; PIECE.forEach((p, k) => p.forEach((i) => (pieceOf[i] = k)));
  const isCorner = (i) => i % 9 !== 4 && !(i % 2), isEdge = (i) => i % 9 % 2 === 1, isCentre = (i) => i % 9 === 4;
  const kind = (i) => (i % 9 === 4 ? 'centre' : i % 9 % 2 ? 'edge' : 'corner');
  const canReach = (a, b) => a !== b && kind(a) !== 'centre' && kind(a) === kind(b);
  const P = (m) => moveInfo(m).perm;

  /* Số lần xoay ít nhất để ô ở chỗ i tới được chỗ to. */
  const FAR = {};
  function far(to) {
    if (FAR[to]) return FAR[to];
    const d = new Uint8Array(54).fill(99), q = [to]; d[to] = 0;
    for (const x of q) for (const m of TURNS) { const y = P(m)[x]; if (d[y] === 99) { d[y] = d[x] + 1; q.push(y); } }
    return (FAR[to] = d);
  }
  /* Những viên đang nằm đúng chỗ và đúng chiều so với các tâm. */
  const settled = (state) => { const n = Human.norm(state); return PIECE.map((p) => p.every((i) => n[i] === FACELETS[i].face)); };
  /* Vị trí cuối của từng viên sau một dãy xoay: viên k còn nguyên khi ô đại diện quay lại chỗ cũ. */
  function effect(moves, state, ok = settled(state)) {
    let at = PIECE.map((p) => p[0]); for (const m of moves) { const p = P(m); at = at.map((i) => p[i]); }
    const moved = PIECE.map((_, k) => k).filter((k) => at[k] !== PIECE[k][0]);
    return { moved, broken: moved.filter((k) => ok[k]) };
  }
  const EASE = { R: 0, U: 0, F: 0.1, L: 0.15, D: 0.2, B: 0.5 };
  const awkward = (moves) => moves.reduce((t, m) => t + (EASE[m[0]] ?? 0.6) + (m.endsWith('2') ? 0.3 : 0), 0);

  /* Mọi dãy đúng len lần xoay mặt đưa ô from tới to. keep: các viên phải trở lại chỗ cũ. */
  function walk(from, to, len, keep, visit, until = Infinity) {
    const d = far(to), path = [], AX = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 }; let n = 0, stop = false;
    const home = keep.map((k) => far(PIECE[k][0]));
    (function go(at, left, pos) {
      if (stop || d[at] > left) return;
      for (let k = 0; k < pos.length; k++) if (home[k][pos[k]] > left) return;
      if (!left) { if (visit(path.slice()) === false) stop = true; return; }
      if ((++n & 1023) === 0 && Date.now() > until) { stop = true; return; }
      const last = path[path.length - 1];
      for (const m of TURNS) {
        if (last && (last[0] === m[0] || (AX[last[0]] === AX[m[0]] && last[0] > m[0]))) continue;
        const p = P(m); path.push(m); go(p[at], left - 1, pos.map((i) => p[i])); path.pop();
      }
    })(from, len, keep.map((k) => PIECE[k][0]));
    return !stop;
  }

  /* Ngắn nhất; nếu có nhiều dãy cùng độ dài thì chọn dãy ít làm lệch viên đang đúng nhất. */
  function quickest(state, from, to, ok) {
    let best = null;
    walk(from, to, far(to)[from], [], (moves) => { const e = effect(moves, state, ok), cost = e.broken.length * 10 + awkward(moves); if (!best || cost < best.cost) best = { cost, moves, ...e }; });
    return best;
  }
  /* Ngắn nhất mà không làm lệch viên nào đang đúng, trừ chính viên được chuyển và viên đang chiếm chỗ đến. */
  function gentle(state, from, to, ok, ms = 500) {
    const free = [pieceOf[from], pieceOf[to]], keep = PIECE.map((_, k) => k).filter((k) => ok[k] && !free.includes(k)), until = Date.now() + ms;
    for (let len = far(to)[from]; len <= 8 && Date.now() < until; len++) {
      let best = null;
      walk(from, to, len, keep, (moves) => { const cost = awkward(moves); if (!best || cost < best.cost) best = { cost, moves }; }, until);
      if (best) return { ...best, ...effect(best.moves, state, ok) };
    }
    return null;
  }

  /* Bảng các dãy A B A' B' chỉ làm ba viên đổi chỗ (hoặc hai viên xoay tại chỗ), xếp theo ô đi và ô đến. */
  let TABLE = null;
  const run = (moves) => { let p = Uint8Array.from({ length: 54 }, (_, i) => i); for (const m of moves) { const q = P(m); p = p.map((x) => q[x]); } return p; };
  function table() {
    if (TABLE) return TABLE;
    TABLE = Array.from({ length: 54 }, () => []);
    const ALL = [...TURNS, ...SLICES], inv = ALL.map(invMove), perms = Object.fromEntries(ALL.map((m) => [m, P(m)])), seen = new Set();
    const add = (A, B, want) => {
      const Ai = invAlg(A), Bi = [invMove(B)], line = [...A, B, ...Ai, ...Bi], out = new Uint8Array(54); let moved = 0;
      for (let i = 0; i < 54; i++) { let x = i; for (const m of line) x = perms[m][x]; out[i] = x; if (x !== i && ++moved > want) return; }
      if (moved !== want) return;
      for (const [parts, p] of [[[A, [B], Ai, Bi], out], [[[B], A, Bi, Ai], (() => { const v = new Uint8Array(54); out.forEach((x, i) => (v[x] = i)); return v; })()]]) {
        const key = parts.flat().join(' '); if (seen.has(key)) continue; seen.add(key);
        for (let i = 0; i < 54; i++) if (p[i] !== i) TABLE[i].push({ to: p[i], perm: p, parts });
      }
    };
    for (const X of ALL) for (const B of ALL) {
      if (B[0] === X[0]) continue;
      add([X], B, 6);
      for (const Y of ALL) if (Y[0] !== X[0]) { add([X, Y, invMove(X)], B, 9); add([X, Y, invMove(X)], B, 6); }
    }
    for (const X of TURNS) if (!X.endsWith('2')) for (const Y of TURNS) if (!Y.endsWith('2') && Y[0] !== X[0]) for (const B of TURNS) if (B[0] !== X[0] && B[0] !== Y[0]) {
      const A = [X, Y, invMove(X), invMove(Y)]; add([...A, ...A], B, 6);
    }
    for (const X of TURNS) if (!X.endsWith('2')) for (const s of ['M', "M'", 'E', "E'", 'S', "S'"]) for (const t of [invMove(X), X]) for (const B of TURNS) if (B[0] !== X[0]) {
      add([X, s, X[0] + '2', s[0] + '2', X], B, 4); add([X, s, t, s, X[0] + '2', invMove(s), t], B, 4);
    }
    return TABLE;
  }
  /* Nối các phần lại, gộp hai bước liền nhau trên cùng một mặt ở chỗ giáp nhau. */
  function join(parts) {
    const out = parts.filter((p) => p.moves.length).map((p) => ({ ...p, moves: p.moves.slice() }));
    for (let k = 1; k < out.length;) {
      const a = out[k - 1].moves, b = out[k].moves;
      if (a.length && b.length && a[a.length - 1][0] === b[0][0]) { const r = simplify([a.pop(), b.shift()]); if (r.length) { a.push(r[0]); } if (!a.length) { out.splice(k - 1, 1); k = Math.max(1, k - 1); } if (out[k] && !out[k].moves.length) out.splice(k, 1); } else k++;
    }
    return out.filter((p) => p.moves.length);
  }
  /* Chỉ ba viên đổi chỗ, mọi viên khác đứng yên. Có thể cần 0 đến 2 bước bày viên vào thế thuận trước. */
  function pure(state, from, to, ok) {
    const T = table(), same = pieceOf[from] === pieceOf[to]; let best = null;
    const consider = (S) => {
      let a = from, b = to; for (const m of S) { a = P(m)[a]; b = P(m)[b]; }
      for (const e of T[a]) {
        if (e.to !== b) continue;
        const raw = S.length * 2 + e.parts.reduce((t, x) => t + x.length, 0); if (best && raw - 3 > best.len + 6) continue;
        const parts = join([{ id: 'set', moves: S }, { id: 'a', moves: e.parts[0] }, { id: 'b', moves: e.parts[1] }, { id: 'a2', moves: e.parts[2] }, { id: 'b2', moves: e.parts[3] }, { id: 'unset', moves: invAlg(S) }]);
        const moves = parts.flatMap((x) => x.moves), slices = moves.filter((m) => 'MES'.includes(m[0])).length;
        let len = moves.length + slices * 0.7, cost = len + awkward(moves) * 0.2; if (best && cost > best.cost + 7) continue;
        const f = effect(moves, state, ok), lost = f.broken.filter((k) => k !== pieceOf[from] && k !== pieceOf[to]).length; cost += lost * 7;
        if (!best || cost < best.cost) best = { cost, len: moves.length, moves, parts, ...f };
      }
    };
    consider([]); for (const m of TURNS) consider([m]);
    for (const m of TURNS) for (const n of TURNS) if (m[0] !== n[0]) consider([m, n]);
    if (best) best.twist = same;
    return best;
  }

  /* Cách xoay cả khối để các tâm của a nằm như trong b. */
  function hold(a, b) {
    const centres = (s) => [0, 1, 2, 3, 4, 5].map((f) => s[f * 9 + 4]).join(''), size = (h) => parseAlg(h).length; let best = null;
    for (const p of ['', 'x', "x'", 'x2', 'z', "z'"]) for (const y of ['', 'y', "y'", 'y2']) { const h = `${p} ${y}`.trim(); if (centres(applyAlg(a, h)) === centres(b) && (best === null || size(h) < size(best))) best = h; }
    if (parseAlg(best).join(' ') === 'x2 y2') best = 'z2';
    return best;
  }
  /* Dãy xoay ngắn đưa khối từ trạng thái a tới trạng thái b (cùng một khối, có thể đang cầm khác chiều). */
  function path(a, b, ms = 1200) {
    const spin = hold(a, b), s = applyAlg(a, spin), bag = (st, p) => p.map((i) => st[i]).sort().join(''), where = {}; PIECE.forEach((p) => (where[bag(b, p)] = p));
    // hoán vị đưa từng ô của s tới chỗ của nó trong b, rồi giải hoán vị ấy như giải một khối bị xáo
    const t = SOLVED.split(''); PIECE.forEach((p) => { const q = where[bag(s, p)]; p.forEach((i) => (t[q.find((j) => b[j] === s[i])] = SOLVED[i])); });
    return { hold: parseAlg(spin), moves: invAlg(TwoPhase.search(t.join(''), { timeMs: ms }).moves) };
  }

  /* Chỗ đúng của ô đang ở i. */
  function homeOf(state, i) {
    const n = Human.norm(state), p = PIECE[pieceOf[i]], want = p.map((k) => n[k]).sort().join(''), q = PIECE.find((x) => x.map((k) => FACELETS[k].face).sort().join('') === want);
    return q.find((k) => FACELETS[k].face === n[i]);
  }
  /* Các ô cùng màu khác tới chỗ ấy nhanh hơn. */
  function twin(state, from, to) {
    const d = far(to); let best = null;
    for (let i = 0; i < 54; i++) if (i !== from && state[i] === state[from] && kind(i) === kind(from) && d[i] < d[from] && (best === null || d[i] < d[best])) best = i;
    return best;
  }

  const count = (state) => settled(state).filter(Boolean).length;
  /* right: số viên đúng chỗ sau khi chuyển; lost: số viên đang đúng bị làm lệch. pick: cách nên xem trước. */
  function plan(state, from, to) {
    const ok = settled(state), now = ok.filter(Boolean).length, ways = [], q = quickest(state, from, to, ok), home = homeOf(state, from), t = twin(state, from, to);
    ways.push({ id: 'quick', ...q, parts: q.moves.map((m) => ({ id: 'step', moves: [m] })) });
    const lost = (w) => w.broken.filter((k) => k !== pieceOf[from] && k !== pieceOf[to]).length, p = pure(state, from, to, ok);
    if (lost(q)) { const g = gentle(state, from, to, ok); if (g && (!p || g.moves.length < p.moves.length)) ways.push({ id: 'keep', ...g, parts: g.moves.map((m) => ({ id: 'step', moves: [m] })) }); }
    if (p && p.moves.length > q.moves.length) ways.push({ id: 'pure', ...p });
    const rate = (w) => { w.lost = lost(w); w.right = count(applyAlg(state, w.moves)); }; ways.forEach(rate);
    // gần xong, hoặc không cách nào thêm được viên đúng: đưa ô về chỗ bằng chính lời giải của cả khối
    if (to === home && !ways.some((w) => w.right === 20) && (20 - now <= 5 || !ways.some((w) => !w.lost && w.right > now))) {
      const moves = TwoPhase.search(state, { timeMs: 900 }).moves, w = { id: 'finish', moves, ...effect(moves, state, ok), parts: moves.map((m) => ({ id: 'step', moves: [m] })) }; rate(w); ways.push(w);
    }
    const fit = ways.filter((w) => !w.lost && (to !== home || w.right > now)).sort((x, y) => x.moves.length - y.moves.length)[0];
    return { ways, pick: fit ? ways.indexOf(fit) : 0, home, homeTurns: far(home)[from], twin: t, twinTurns: t === null ? 0 : far(to)[t], settled: now };
  }

  /* Ô nên chuyển tiếp: viên về đúng chỗ nhanh nhất mà không làm lệch viên nào đang đúng. */
  function suggest(state, ms = 700) {
    const ok = settled(state), keep = PIECE.map((_, k) => k).filter((k) => ok[k]), until = Date.now() + ms;
    const list = PIECE.map((p, k) => k).filter((k) => !ok[k]).map((k) => ({ from: PIECE[k][0], to: homeOf(state, PIECE[k][0]) })); if (!list.length) return null;
    for (let len = 1; len <= 7 && Date.now() < until; len++) {
      let best = null;
      for (const x of list) if (far(x.to)[x.from] <= len && Date.now() < until) walk(x.from, x.to, len, keep, (moves) => { const cost = awkward(moves) - 3 * count(applyAlg(state, moves)); if (!best || cost < best.cost) best = { ...x, cost }; }, until);
      if (best) return { from: best.from, to: best.to };
    }
    let best = null; const end = Date.now() + ms;
    for (const x of list) { if (best && Date.now() > end) break; const p = pure(state, x.from, x.to, ok); if (p && !p.broken.length && (!best || p.moves.length < best.n)) best = { ...x, n: p.moves.length }; }
    return best ? { from: best.from, to: best.to } : { from: list[0].from, to: list[0].to };
  }
  return { plan, suggest, count, path, hold, far, settled, effect, homeOf, canReach, kind, pieceOf, PIECE, quickest, gentle, pure };
})();
