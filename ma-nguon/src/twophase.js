/* Bộ giải hai pha (thuật toán Kociemba): đưa khối về nhóm <U,D,R2,L2,F2,B2>, rồi giải nốt.
   Bảng tra được tính một lần (khoảng một giây) và giữ trong bộ nhớ. */
const TwoPhase = (() => {
  const NAMES = [];
  for (const f of FACES) for (const s of ['', '2', "'"]) NAMES.push(f + s);
  const P2 = ['U', 'U2', "U'", 'D', 'D2', "D'", 'R2', 'L2', 'F2', 'B2'].map((m) => NAMES.indexOf(m));
  let T = null;

  const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
  const CNK = (n, k) => { if (k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return r; };
  const permRank = (p) => { let r = 0; for (let i = 0; i < p.length; i++) { let c = 0; for (let j = i + 1; j < p.length; j++) if (p[j] < p[i]) c++; r = r * (p.length - i) + c; } return r; };
  const permUnrank = (r, n) => {
    const d = []; for (let i = 1; i <= n; i++) { d.unshift(r % i); r = Math.floor(r / i); }
    const pool = [...Array(n).keys()]; return d.map((k) => pool.splice(k, 1)[0]);
  };
  const sliceRank = (isS) => { let r = 0, x = 4; for (let i = 11; i >= 0; i--) if (isS[i]) { r += CNK(i, x); x--; } return r; };
  const sliceUnrank = (r) => { const a = new Array(12).fill(0); let x = 4; for (let i = 11; i >= 0 && x; i--) if (r >= CNK(i, x)) { r -= CNK(i, x); x--; a[i] = 1; } return a; };

  function build() {
    const mv = NAMES.map((m) => toCubie(applyMove(SOLVED, m)));
    const N = 18;
    const twistM = new Uint16Array(2187 * N), flipM = new Uint16Array(2048 * N), sliceM = new Uint16Array(495 * N);
    const co = new Array(8), eo = new Array(12);
    for (let t = 0; t < 2187; t++) {
      let r = t, s = 0; for (let i = 6; i >= 0; i--) { co[i] = r % 3; s += co[i]; r = Math.floor(r / 3); } co[7] = (3 - (s % 3)) % 3;
      for (let m = 0; m < N; m++) { let v = 0; for (let i = 0; i < 7; i++) v = v * 3 + ((co[mv[m].cp[i]] + mv[m].co[i]) % 3); twistM[t * N + m] = v; }
    }
    for (let t = 0; t < 2048; t++) {
      let r = t, s = 0; for (let i = 10; i >= 0; i--) { eo[i] = r & 1; s += eo[i]; r >>= 1; } eo[11] = s & 1;
      for (let m = 0; m < N; m++) { let v = 0; for (let i = 0; i < 11; i++) v = v * 2 + ((eo[mv[m].ep[i]] + mv[m].eo[i]) & 1); flipM[t * N + m] = v; }
    }
    for (let t = 0; t < 495; t++) { const a = sliceUnrank(t); for (let m = 0; m < N; m++) sliceM[t * N + m] = sliceRank(mv[m].ep.map((k) => a[k])); }

    const cpM = new Uint16Array(40320 * 10), epM = new Uint16Array(40320 * 10), spM = new Uint8Array(24 * 10);
    const q = new Array(8);
    for (let t = 0; t < 40320; t++) {
      const p = permUnrank(t, 8);
      for (let k = 0; k < 10; k++) {
        const M = mv[P2[k]];
        for (let i = 0; i < 8; i++) q[i] = p[M.cp[i]]; cpM[t * 10 + k] = permRank(q);
        for (let i = 0; i < 8; i++) q[i] = p[M.ep[i]]; epM[t * 10 + k] = permRank(q);
      }
    }
    for (let t = 0; t < 24; t++) { const p = permUnrank(t, 4); for (let k = 0; k < 10; k++) spM[t * 10 + k] = permRank([0, 1, 2, 3].map((i) => p[mv[P2[k]].ep[8 + i] - 8])); }

    const prune = (nA, mA, nB, mB, nM, startB) => {
      const d = new Int8Array(nA * nB).fill(-1), queue = new Int32Array(nA * nB);
      let head = 0, tail = 1; queue[0] = startB; d[startB] = 0;
      while (head < tail) {
        const s = queue[head++], b = s % nB, a = (s - b) / nB, v = d[s] + 1;
        for (let m = 0; m < nM; m++) { const t = mA[a * nM + m] * nB + mB[b * nM + m]; if (d[t] < 0) { d[t] = v; queue[tail++] = t; } }
      }
      return d;
    };
    const s0 = sliceRank([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
    T = {
      twistM, flipM, sliceM, cpM, epM, spM, s0,
      pTS: prune(2187, twistM, 495, sliceM, 18, s0), pFS: prune(2048, flipM, 495, sliceM, 18, s0),
      pTF: prune(2187, twistM, 2048, flipM, 18, 0),
      pCS: prune(40320, cpM, 24, spM, 10, 0), pES: prune(40320, epM, 24, spM, 10, 0),
    };
  }

  /* Tìm lời giải rồi tiếp tục rút ngắn cho đến khi hết giờ. Tìm song song trên 6 bài tương đương
     (xoay khối theo 3 trục, và khối nghịch đảo) vì mỗi bài lộ ra những lời giải ngắn khác nhau.
     onBetter được gọi mỗi khi có lời giải ngắn hơn. proved = true khi đã xét hết mọi khả năng ngắn hơn. */
  function search(state, { timeMs = 1500, onBetter = null, stopAt = 0 } = {}) {
    if (!T) build();
    if (state === SOLVED) return { moves: [], proved: true };
    const t0 = Date.now(), mv = NAMES.map((m) => toCubie(applyMove(SOLVED, m)));
    let best = null, limit = 31, nodes = 0, stop = false;
    const okNext = (last, f) => last < 0 || (last !== f && !(last === f + 3)); // U trước D, R trước L, F trước B

    const problem = (st, turn, inverse) => {
      const t = applyAlg(st, turn), name = {}, home = applyAlg(SOLVED, turn);
      FACES.split('').forEach((f, i) => (name[t[i * 9 + 4]] = f));
      const c = toCubie([...t].map((x) => name[x]).join(''));
      let tw = 0, fl = 0;
      for (let i = 0; i < 7; i++) tw = tw * 3 + c.co[i];
      for (let i = 0; i < 11; i++) fl = fl * 2 + c.eo[i];
      const back = NAMES.map((m) => home[FACES.indexOf(m[0]) * 9 + 4] + m.slice(1));
      return { c, tw, fl, sl: sliceRank(c.ep.map((e) => (e >= 8 ? 1 : 0))), out: (p) => { const r = p.map((m) => back[m]); return inverse ? invAlg(r) : r; } };
    };
    function run(P, depth0) {
      const path = [];
      function phase2(cp, ep, sp, depth, last, out) {
        if (depth === 0) return cp === 0 && ep === 0 && sp === 0;
        if (Math.max(T.pCS[cp * 24 + sp], T.pES[ep * 24 + sp]) > depth) return false;
        for (let k = 0; k < 10; k++) {
          const f = Math.floor(P2[k] / 3);
          if (!okNext(last, f)) continue;
          out.push(P2[k]);
          if (phase2(T.cpM[cp * 10 + k], T.epM[ep * 10 + k], T.spM[sp * 10 + k], depth - 1, f, out)) return true;
          out.pop();
        }
        return false;
      }
      function tryPhase2(last) {
        let cp = P.c.cp, ep = P.c.ep;
        for (const m of path) { const M = mv[m], a = cp, b = ep; cp = M.cp.map((i) => a[i]); ep = M.ep.map((i) => b[i]); }
        const cap = Math.min(best ? 10 : 18, limit - 1 - path.length), rs = permRank(ep.slice(8).map((x) => x - 8)), rc = permRank(cp);
        if (T.pCS[rc * 24 + rs] > cap) return;
        const re = permRank(ep.slice(0, 8)), h = Math.max(T.pCS[rc * 24 + rs], T.pES[re * 24 + rs]);
        for (let d = h; d <= cap; d++) {
          const out = [];
          if (phase2(rc, re, rs, d, last, out)) { best = P.out(path.concat(out)); limit = best.length; if (onBetter) onBetter(best); if (limit <= stopAt) stop = true; return; }
        }
      }
      function phase1(tw, fl, sl, depth, last) {
        if (stop) return;
        if ((++nodes & 2047) === 0 && best && Date.now() - t0 > timeMs) { stop = true; return; }
        if (depth === 0) { if (tw === 0 && fl === 0 && sl === T.s0) tryPhase2(last); return; }
        if (T.pTS[tw * 495 + sl] > depth || T.pFS[fl * 495 + sl] > depth || T.pTF[tw * 2048 + fl] > depth) return;
        for (let m = 0; m < 18; m++) {
          const f = Math.floor(m / 3);
          if (!okNext(last, f)) continue;
          path.push(m);
          phase1(T.twistM[tw * 18 + m], T.flipM[fl * 18 + m], T.sliceM[sl * 18 + m], depth - 1, f);
          path.pop();
          if (stop || depth0 >= limit) return;
        }
      }
      phase1(P.tw, P.fl, P.sl, depth0, -1);
    }
    const first = problem(state, '', false);
    let d = 0;
    for (; !best; d++) run(first, d);
    const flipped = applyAlg(SOLVED, best); // khối nghịch đảo
    const all = [first, problem(flipped, '', true), ...['x y', "y' x'"].flatMap((t) => [problem(state, t, false), problem(flipped, t, true)])];
    for (let k = 0; k < limit && !stop; k++) for (const P of all) if (!stop && k < limit && (P !== first || k >= d - 1)) run(P, k);
    return { moves: best, proved: !stop };
  }
  const solve = (state, opts) => search(state, opts).moves;
  return { solve, search, warm: () => { if (!T) build(); } };
})();
