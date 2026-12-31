/* Hai cách giải như người chơi: từng tầng (cơ bản) và CFOP (nâng cao).
   Kết quả là danh sách chặng; mỗi chặng gồm các nhóm {note, moves}. */
const Human = (() => {
  const TILT = 4; // đổi cách cầm khối dễ gây nhầm, nên tính đắt hơn hai lần xoay lớp
  const Y_OF = ['', 'y', 'y2', "y'"], U_OF = ['', 'U', 'U2', "U'"];

  /* Đổi màu về tên mặt hiện tại (theo ô tâm), để logic không phụ thuộc cách cầm khối. */
  function norm(s) {
    const map = {};
    for (let i = 0; i < 6; i++) map[s[i * 9 + 4]] = FACES[i];
    let o = ''; for (const c of s) o += map[c];
    return o;
  }
  const cub = (s) => toCubie(norm(s));

  /* Lời giải gồm các chặng; mỗi chặng gồm các việc; mỗi việc có phần quan sát (see), lý do (why),
     viên cần theo dõi (piece, ghi bằng màu) và các phần xoay {note, moves}. */
  class Run {
    constructor(state) { this.s = state; this.stages = []; }
    clone() { const r = new Run(this.s); r.stages = this.stages.map((x) => ({ ...x, tasks: x.tasks.map((t) => ({ ...t, parts: t.parts.slice() })) })); return r; }
    stage(id, title, about, check) { this.stages.push({ id, title, about, check, tasks: [] }); }
    get now() { return this.stages[this.stages.length - 1]; }
    task(title, see = '', why = '', piece = '', goal = false) { this.now.tasks.push({ title, see, why, piece, goal, parts: [] }); }
    go(note, alg, extra) {
      const moves = simplify(toMoves(alg));
      if (!moves.length) return;
      this.s = applyAlg(this.s, moves);
      if (!this.now.tasks.length) this.task('');
      const t = this.now.tasks; t[t.length - 1].parts.push({ note, moves, ...extra });
    }
    col(face) { return this.s[FACES.indexOf(face) * 9 + 4]; } // màu của tâm một mặt trong cách cầm hiện tại
    get cost() { let n = 0; for (const x of this.stages) for (const t of x.tasks) for (const p of t.parts) for (const m of p.moves) n += isRotation(m) ? TILT : 1; return n; }
    done() { for (const x of this.stages) { x.tasks = x.tasks.filter((t) => t.parts.length); x.groups = x.tasks.flatMap((t) => t.parts); } return this.stages; }
  }
  const cheapest = (runs) => runs.reduce((a, b) => (b.cost < a.cost - 1e-9 ? b : a));

  /* ---- Gọi tên vị trí theo góc nhìn của người đang cầm khối ---- */
  const LAYER = { U: 'tầng trên', D: 'tầng dưới' };
  const SIDE = { UR: 'bên phải', UF: 'phía trước', UL: 'bên trái', UB: 'phía sau', FR: 'trước bên phải', FL: 'trước bên trái', BL: 'sau bên trái', BR: 'sau bên phải' };
  const edgePlace = (i) => { const n = EDGE_NAMES[i]; return LAYER[n[0]] ? `${tr(LAYER[n[0]])}, ${tr(SIDE['U' + n[1]])}` : tt`tầng giữa, ${tr(SIDE[n])}`; };
  const cornerPlace = (i) => `${i < 4 ? tt`tầng trên` : tt`tầng dưới`}, ${[tt`trước bên phải`, tt`trước bên trái`, tt`sau bên trái`, tt`sau bên phải`, tt`trước bên phải`, tt`trước bên trái`, tt`sau bên trái`, tt`sau bên phải`][i]}`;
  const LOOK = { U: 'ngửa lên trên', D: 'úp xuống đáy', F: 'nhìn về phía bạn', B: 'quay ra phía sau', R: 'nhìn sang phải', L: 'nhìn sang trái' };
  const lookOf = (s, facs, colour) => LOOK[FACES[Math.floor(facs.find((k) => s[k] === colour) / 9)]];

  /* ---- Chữ thập ---- */
  const FACE_MOVES = []; for (const f of 'URFDLB') for (const t of ['', '2', "'"]) FACE_MOVES.push(f + t);
  let EM = null; // EM[m][vị trí*2+hướng] cho viên cạnh
  function edgeTable() {
    if (EM) return EM;
    return (EM = FACE_MOVES.map((m) => {
      const c = toCubie(applyMove(SOLVED, m)), t = new Uint8Array(24);
      for (let to = 0; to < 12; to++) for (let o = 0; o < 2; o++) t[c.ep[to] * 2 + o] = to * 2 + ((o + c.eo[to]) & 1);
      return t;
    }));
  }
  /* Chuỗi ngắn nhất đưa mọi cạnh trong danh sách về nhà: tìm từ hai đầu rồi gặp nhau ở giữa. */
  function edgeSearch(start, goal) {
    const T = edgeTable(), key = (a) => { let k = 0; for (const v of a) k = k * 24 + v; return k; };
    const inv = FACE_MOVES.map((m) => FACE_MOVES.indexOf(invMove(m)));
    const A = { from: new Map([[key(start), null]]), front: [start] }, B = { from: new Map([[key(goal), null]]), front: [goal] };
    let meet = A.from.has(key(goal)) ? key(goal) : null;
    while (meet === null) {
      const X = A.front.length <= B.front.length ? A : B, Y = X === A ? B : A, next = [];
      for (const a of X.front) {
        const ka = key(a);
        for (let m = 0; m < 18; m++) {
          const b = a.map((v) => T[m][v]), k = key(b);
          if (X.from.has(k)) continue;
          X.from.set(k, [ka, m]); next.push(b);
          if (Y.from.has(k)) { meet = k; break; }
        }
        if (meet !== null) break;
      }
      X.front = next;
    }
    const out = [];
    for (let k = meet; A.from.get(k); k = A.from.get(k)[0]) out.unshift(FACE_MOVES[A.from.get(k)[1]]);
    for (let k = meet; B.from.get(k); k = B.from.get(k)[0]) out.push(FACE_MOVES[inv[B.from.get(k)[1]]]);
    return simplify(out);
  }
  const edgeAt = (c, e) => { const i = c.ep.indexOf(e); return i * 2 + c.eo[i]; };
  const CROSS = [4, 5, 6, 7];

  /* ---- Cặp F2L ---- */
  const SLOTS = { FR: [4, 8], FL: [5, 9], BL: [6, 10], BR: [7, 11] };
  let MACROS = null;
  function macros() {
    if (MACROS) return MACROS;
    const list = [['U', 1], ["U'", 1], ['U2', 1.1]];
    for (const X of ['R', "R'", 'L', "L'", 'F', "F'", 'B', "B'"]) for (const u of ['U', "U'", 'U2'])
      list.push([`${X} ${u} ${invMove(X)}`, 3 + (X[0] === 'F' ? 0.15 : X[0] === 'B' ? 0.8 : X[0] === 'L' ? 0.1 : 0) + (u === 'U2' ? 0.1 : 0)]);
    list.push(["R' F R F'", 4.1], ["F R' F' R", 4.1]);
    MACROS = [];
    for (const [alg, cost] of list) {
      const c = toCubie(applyAlg(SOLVED, alg));
      if (CROSS.some((e) => c.ep[e] !== e || c.eo[e])) continue;
      const hits = Object.keys(SLOTS).filter((k) => { const [a, b] = SLOTS[k]; return c.cp[a] !== a || c.co[a] || c.ep[b] !== b || c.eo[b]; });
      const C = new Uint8Array(24), E = new Uint8Array(24);
      for (let to = 0; to < 8; to++) for (let o = 0; o < 3; o++) C[c.cp[to] * 3 + o] = to * 3 + ((o + c.co[to]) % 3);
      for (let to = 0; to < 12; to++) for (let o = 0; o < 2; o++) E[c.ep[to] * 2 + o] = to * 2 + ((o + c.eo[to]) & 1);
      MACROS.push({ moves: parseAlg(alg), cost, hits, C, E });
    }
    return MACROS;
  }
  /* Đường rẻ nhất đưa góc và cạnh của khe trước phải vào chỗ, chỉ đụng tới các khe còn trống. */
  function pairSearch(corner, edge, free) {
    const ms = macros().filter((m) => m.hits.every((h) => free.includes(h)));
    const dist = new Float64Array(576).fill(Infinity), prev = new Array(576), seen = new Uint8Array(576);
    const goal = 4 * 3 * 24 + 8 * 2;
    dist[corner * 24 + edge] = 0;
    for (;;) {
      let u = -1;
      for (let i = 0; i < 576; i++) if (!seen[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
      if (u < 0 || u === goal) break;
      seen[u] = 1;
      const c = Math.floor(u / 24), e = u % 24;
      for (const m of ms) { const v = m.C[c] * 24 + m.E[e], d = dist[u] + m.cost; if (d < dist[v] - 1e-9) { dist[v] = d; prev[v] = [u, m]; } }
    }
    const out = []; let k = goal;
    while (prev[k]) { out.unshift(...prev[k][1].moves); k = prev[k][0]; }
    return { cost: dist[goal], moves: simplify(out) };
  }
  const cornerAt = (c, k) => { const i = c.cp.indexOf(k); return i * 3 + c.co[i]; };
  const slotDone = (c, k) => { const [a, b] = SLOTS[k]; return c.cp[a] === a && !c.co[a] && c.ep[b] === b && !c.eo[b]; };

  const upDone = (s) => { const n = norm(s); for (let i = 0; i < 9; i++) if (n[i] !== 'U') return false; return true; };

  /* ================= Cách cơ bản: từng tầng, bắt đầu từ mặt nào cũng được ================= */
  const TO_BOTTOM = { U: 'z2', D: '', F: "x'", B: 'x', R: 'z', L: "z'" };
  const LINE = "F R U R' U' F'", ELL = "F U R U' R' F'", SUNE = "R U R' U R U2 R'";
  const RING = "U R U' L' U R' U' L", RING2 = "L' U R U' L U R' U'", TWIST = "R' D' R D R' D' R D", TWIST2 = "D' R' D R D' R' D R";
  const TURN = [0, 3, 2, 1]; // số lần xoay để đưa vị trí 0..3 (trước phải, trước trái, sau trái, sau phải) về trước phải

  function layer(state, N, start = 'U') {
    let r = new Run(state);
    r.stage('hold', tt`Cầm khối`, tt`Cách này xây khối từ dưới lên, nên mặt bắt đầu nằm ở đáy.`, '');
    r.go('', TO_BOTTOM[start]);
    const D = N[r.col('D')], U = N[r.col('U')], F0 = N[r.col('F')], dc = r.col('D'), uc = r.col('U');
    if (r.now.tasks.length) Object.assign(r.now.tasks[0], { title: tt`Đặt mặt ${D} xuống đáy`, see: tt`Mặt ${D} là mặt bắt đầu.`, why: tt`Mặt ${D} nằm dưới, mặt ${U} lên trên, mặt ${F0} hướng về bạn. Khi mặt ${D} ở đáy, bạn nhìn thấy mọi viên còn phải giải.` });

    /* --- Chữ thập đáy --- */
    r.stage('cross', tt`Chữ thập ${D}`, tt`Đưa bốn cạnh có màu ${D} về quanh tâm ${D}, màu còn lại khớp với tâm bên hông.`, tt`Mặt đáy có hình chữ thập ${D}, và mỗi cạnh khớp màu với tâm bên hông.`);
    const crossFrom = (q, firstPick) => {
      for (let pick = firstPick; ; pick = null) {
        const c = cub(q.s), ok = CROSS.filter((e) => edgeAt(c, e) === e * 2);
        if (ok.length === 4) return q;
        let best = null;
        for (const e of pick === null ? CROSS : [pick]) if (!ok.includes(e)) {
          const set = [...ok, e], mv = edgeSearch(set.map((x) => edgeAt(c, x)), set.map((x) => x * 2));
          if (!best || mv.length < best.mv.length) best = { e, mv };
        }
        if (!best) return null;
        const side = EDGE_NAMES[best.e][1], sc = q.col(side), at = c.ep.indexOf(best.e), place = edgePlace(at), look = lookOf(q.s, EDGE_FAC[at], dc), name = `${D} – ${N[sc]}`;
        const why = at === best.e ? tt`Cạnh đã ở đúng chỗ nhưng ngược màu. Phải đưa nó ra khỏi đáy rồi cho vào lại đúng chiều.`
          : at >= 8 ? tt`Cạnh ở tầng giữa chỉ cách đáy một lần xoay mặt bên. Nếu cần, chỉnh đáy trước để nó rơi đúng bên cạnh tâm ${N[sc]}.`
          : at >= 4 ? tt`Cạnh ở đáy nhưng sai chỗ. Đưa nó ra ngoài rồi thả xuống cạnh tâm ${N[sc]}.`
          : look === LOOK.U ? tt`Ô ${D} ngửa lên là dạng dễ: khi cạnh ở ngay phía trên tâm ${N[sc]}, quay mặt đó nửa vòng là nó xuống đáy đúng chiều.`
          : tt`Ô ${D} đang quay ra hông. Hạ thẳng xuống thì cạnh sẽ ngược màu, nên phải cho nó đi vòng qua tầng giữa.`;
        q.task(tt`Cạnh ${name}`, tt`Tìm cạnh ${name}: nó đang ở ${place}, ô ${D} ${tr(look)}.`, why, dc + sc, true);
        q.go(ok.length ? tt`Đưa cạnh về đáy và giữ nguyên các cạnh đã xong.` : tt`Đưa cạnh về đáy.`, best.mv);
      }
    };
    r = cheapest([null, ...CROSS].map((e) => crossFrom(r.clone(), e)).filter(Boolean));

    /* --- Góc đáy --- */
    r.stage('corners', tt`Các góc ${D}`, tt`Đưa từng góc có màu ${D} lên ngay phía trên chỗ của nó rồi thả xuống. Xong chặng này là xong tầng một.`, tt`Cả mặt đáy màu ${D}, và hàng dưới của bốn mặt bên đều một màu.`);
    /* Khe đang ở trước phải hay trước trái đều thả được, nên thường không phải xoay cả khối. */
    const cornersFrom = (q, cap = { cost: Infinity }) => {
      const c = cub(q.s), todo = [4, 5, 6, 7].filter((k) => cornerAt(c, k) !== k * 3);
      if (!todo.length) { if (q.cost < cap.cost) cap.cost = q.cost; return q; }
      if (q.cost + todo.length * 3 >= cap.cost) return null;
      const up = todo.filter((k) => c.cp.indexOf(k) < 4), list = up.length ? up : todo.filter((i) => c.cp[i] >= 4);
      const runs = list.flatMap((k) => [0, 1].map((left) => [k, left, (TURN[k - 4] + left) % 4])).sort((a, b) => (a[2] ? 1 : 0) - (b[2] ? 1 : 0)).map(([k, left, slot]) => {
        const n = q.clone(), hand = left ? tt`trái` : tt`phải`, seen = applyAlg(q.s, Y_OF[slot]), home = left ? 5 : 4; // vị trí tả theo cách cầm sau khi xoay cả khối
        if (up.length) {
          const cols = CORNER_NAMES[k].split('').map((f) => q.col(f)), name = cols.map((x) => N[x]).join(' – '), at = cub(seen).cp.indexOf(home), look = lookOf(seen, CORNER_FAC[at], dc);
          n.task(tt`Góc ${name}`, tt`Tìm góc ${name}: nó đang ở ${cornerPlace(at)}, ô ${D} ${tr(look)}. Chỗ của nó ở ${cornerPlace(home)}.`, '', cols.join(''), true);
          n.go(tt`Xoay cả khối để chỗ trống của góc này nằm ở phía trước, bên ${hand}.`, Y_OF[slot]);
          n.go(tt`Xoay tầng trên để góc đứng ngay phía trên chỗ của nó.`, U_OF[(TURN[cub(n.s).cp.indexOf(left ? 5 : 4)] + left) % 4]);
          const o = cub(n.s).co[left ? 1 : 0], t = n.now.tasks[n.now.tasks.length - 1];
          if (o === (left ? 2 : 1)) { t.why = tt`Khi góc đứng phía trên chỗ của nó, ô ${D} nhìn sang ${hand}. Kéo mặt ${hand} lên để mở khe, đưa góc vào rồi hạ xuống.`; n.go(tt`Ô ${D} nhìn sang ${hand}: thả góc xuống từ mặt ${hand}.`, left ? "L' U' L" : "R U R'"); }
          else if (o) { t.why = tt`Khi góc đứng phía trên chỗ của nó, ô ${D} nhìn về phía bạn. Dùng mặt trước để mở khe, đưa góc vào rồi đóng lại.`; n.go(tt`Ô ${D} nhìn về bạn: thả góc xuống từ mặt trước.`, left ? "F U F'" : "F' U' F"); }
          else { t.why = tt`Khi góc đứng phía trên chỗ của nó, ô ${D} ngửa lên nên chưa thả xuống được. Ba bước đầu lật ô ${D} ra hông, bốn bước sau thả góc xuống.`; n.go(tt`Ô ${D} ngửa lên: lật góc ra hông rồi thả xuống.`, left ? "L' U2 L U L' U' L" : "R U2 R' U' R U R'"); }
        } else {
          const cols = CORNER_NAMES[c.cp[k]].split('').map((f) => q.col(f));
          n.task(tt`Lấy một góc đang kẹt ra`, tt`Tầng trên không còn góc ${D} nào. Có góc nằm ở ${cornerPlace(home)} nhưng sai chỗ hoặc sai chiều.`, tt`Đẩy nó lên tầng trên trước, việc sau sẽ đặt lại cho đúng.`, cols.join(''));
          n.go(tt`Xoay cả khối để góc đó nằm ở phía trước, bên ${hand}.`, Y_OF[slot]); n.go(tt`Đẩy góc lên tầng trên.`, left ? "L' U' L" : "R U R'");
        }
        return cornersFrom(n, cap);
      }).filter(Boolean);
      return runs.length ? cheapest(runs) : null;
    };
    r = cornersFrom(r);

    /* --- Tầng giữa --- */
    r.stage('middle', tt`Tầng giữa`, tt`Tìm cạnh không có màu ${U} ở tầng trên, khớp màu với tâm rồi đẩy sang phải hoặc sang trái.`, tt`Hai tầng dưới đã hoàn chỉnh.`);
    /* Khoá: khe bên phải hay trái, và ô bên hông của cạnh cùng màu mặt trước hay mặt bên. */
    const PUSH = { RF: "U R U' R' U' F' U F", RS: "U' F' U F U R U' R'", LF: "U' L' U L U F U' F'", LS: "U F U' F' U' L' U L" };
    const middleFrom = (q, cap = { cost: Infinity }) => {
      const c = cub(q.s), todo = [8, 9, 10, 11].filter((e) => edgeAt(c, e) !== e * 2);
      if (!todo.length) { if (q.cost < cap.cost) cap.cost = q.cost; return q; }
      if (q.cost + todo.length * 8 >= cap.cost) return null;
      const ups = [0, 1, 2, 3].filter((p) => c.ep[p] >= 8), out = [];
      const turnFor = (e, left) => (TURN[e - 8] + left) % 4, near = (a, b) => (a[2] ? 1 : 0) - (b[2] ? 1 : 0);
      if (!ups.length) for (const [e, left, y] of todo.flatMap((e) => [0, 1].map((left) => [e, left, turnFor(e, left)])).sort(near)) {
        const n = q.clone(), cols = EDGE_NAMES[c.ep[e]].split('').map((f) => q.col(f)), hand = left ? tt`trái` : tt`phải`;
        n.task(tt`Lấy một cạnh đang kẹt ra`, tt`Cạnh ở ${edgePlace(left ? 9 : 8)} đang sai, mà tầng trên không còn cạnh nào dùng được.`, tt`Đẩy nó lên tầng trên bằng chính công thức đưa cạnh vào khe.`, cols.join(''));
        n.go(tt`Xoay cả khối để cạnh đó nằm ở phía trước, bên ${hand}.`, Y_OF[y]); n.go(tt`Đẩy cạnh lên tầng trên.`, left ? PUSH.LF : PUSH.RF); out.push(middleFrom(n, cap));
      }
      else for (const [p, left, y] of ups.flatMap((p) => [0, 1].map((left) => [p, left, turnFor(c.ep[p], left)])).sort(near)) {
        const n = q.clone(), e = c.ep[p], cols = EDGE_NAMES[e].split('').map((f) => q.col(f)), side = q.s[EDGE_FAC[p][1]], top = q.s[EDGE_FAC[p][0]], hand = left ? tt`trái` : tt`phải`, from = cub(applyAlg(q.s, Y_OF[y])).ep.indexOf(left ? 9 : 8);
        n.task(tt`Cạnh ${cols.map((x) => N[x]).join(' – ')}`, tt`Tìm cạnh ${cols.map((x) => N[x]).join(' – ')}: nó đang ở ${edgePlace(from)}, ô bên hông màu ${N[side]}, ô ngửa lên màu ${N[top]}. Cạnh này không có màu ${U} nên thuộc tầng giữa.`, tt`Chỗ của cạnh là khe giữa tâm ${N[side]} và tâm ${N[top]}. Đẩy cạnh ra xa khe, mở khe, rồi đưa góc và cạnh vào cùng lúc.`, cols.join(''), true);
        n.go(tt`Xoay cả khối để khe ${N[side]} – ${N[top]} nằm ở phía trước, bên ${hand}.`, Y_OF[y]);
        const at = cub(n.s).ep.indexOf(left ? 9 : 8), front = n.col('F') === side;
        n.go(tt`Xoay tầng trên cho ô ${N[side]} nằm ngay trên tâm ${N[side]}.`, U_OF[((front ? 1 : left ? 2 : 0) - at + 4) % 4]);
        n.go(front ? tt`Đưa cạnh từ mặt trước vào khe bên ${hand}.` : tt`Đưa cạnh từ mặt ${hand} vào khe phía trước.`, PUSH[(left ? 'L' : 'R') + (front ? 'F' : 'S')]);
        out.push(middleFrom(n, cap));
      }
      const ok = out.filter(Boolean); return ok.length ? cheapest(ok) : null;
    };
    r = middleFrom(r);

    /* --- Chữ thập trên --- */
    r.stage('ycross', tt`Chữ thập ${U}`, tt`Chỉ nhìn các cạnh ${U} ở mặt trên, bỏ qua góc.`, tt`Mặt trên có chữ thập ${U}.`);
    const tops = (s) => { const n = norm(s); return ['U2', 'U4', 'U6', 'U8'].map((k) => n[fi(k)] === 'U'); };
    for (;;) {
      const e = tops(r.s), k = e.filter(Boolean).length;
      if (k === 4) break;
      const line = (e[0] && e[3]) || (e[1] && e[2]), alg = k === 0 || line ? LINE : ELL;
      const u = k === 0 ? [0, 1, 2, 3].map((v) => v)[0] : [0, 3, 1, 2].find((v) => tops(applyAlg(r.s, `${U_OF[v]} ${alg}`)).every(Boolean));
      r.task(k === 0 ? tt`Một chấm` : line ? tt`Vạch thẳng` : tt`Chữ L`, k === 0 ? tt`Mặt trên mới có tâm ${U}, chưa có cạnh ${U} nào ngửa lên.` : line ? tt`Hai cạnh ${U} đối diện nhau, cùng với tâm tạo thành một vạch.` : tt`Hai cạnh ${U} kề nhau, cùng với tâm tạo thành chữ L.`,
        k === 0 ? tt`Làm công thức một lần để có hai cạnh, sau đó xem lại hình.` : line ? tt`Cầm vạch nằm ngang, công thức sẽ lật hai cạnh còn lại.` : tt`Cầm chữ L ở phía sau và bên trái, công thức sẽ lật hai cạnh còn lại.`);
      r.go(tt`Xoay tầng trên cho hình nằm đúng hướng.`, U_OF[u]);
      r.go(k === 0 ? tt`Từ một chấm thành hai cạnh.` : line ? tt`Công thức cho vạch thẳng.` : tt`Công thức cho chữ L.`, alg);
    }

    /* --- Khớp cạnh trên --- */
    r.stage('yedges', tt`Khớp cạnh ${U}`, tt`Xếp bốn cạnh ${U} cho khớp màu với các tâm bên hông.`, tt`Bốn cạnh ${U} khớp màu với bốn tâm bên hông.`);
    const edgesOk = (s) => { const c = cub(s); return [0, 1, 2, 3].every((i) => c.ep[i] === i); };
    for (;;) {
      const hit = [0, 1, 3, 2].find((u) => edgesOk(applyAlg(r.s, U_OF[u])));
      if (hit !== undefined) { if (hit) { if (!r.now.tasks.length) r.task(tt`Chỉnh tầng trên`, tt`Bốn cạnh đã đúng thứ tự.`, tt`Chỉ cần xoay tầng trên cho khớp tâm.`); r.go(tt`Xoay tầng trên cho bốn cạnh khớp tâm.`, U_OF[hit]); } break; }
      let plan = null;
      for (let y = 0; y < 4; y++) for (let u = 0; u < 4; u++) for (let v = 0; v < 4; v++)
        if (edgesOk(applyAlg(r.s, `${Y_OF[y]} ${U_OF[u]} ${SUNE} ${U_OF[v]}`))) { const cost = (y ? 0.6 : 0) + (u ? 1 : 0) + (v ? 1 : 0); if (!plan || cost < plan.cost) plan = { y, u, cost }; }
      if (plan) {
        r.task(tt`Hai cạnh kề nhau đã đúng`, tt`Khi xoay tầng trên, có hai cạnh kề nhau cùng khớp tâm.`, tt`Cầm hai cạnh đúng ở phía sau và bên phải. Công thức đổi chỗ hai cạnh còn lại.`);
        r.go(tt`Xoay cả khối để hai cạnh đúng nằm ở phía sau và bên phải.`, Y_OF[plan.y]); r.go(tt`Xoay tầng trên cho hai cạnh đó khớp tâm.`, U_OF[plan.u]); r.go(tt`Đổi chỗ hai cạnh còn lại.`, SUNE);
      } else { r.task(tt`Hai cạnh đối diện đã đúng`, tt`Dù xoay tầng trên thế nào cũng chỉ có hai cạnh đối diện khớp tâm.`, tt`Làm công thức một lần để đưa về dạng hai cạnh kề nhau.`); r.go(tt`Đưa về dạng hai cạnh kề nhau.`, SUNE); }
    }

    /* --- Đưa góc trên về chỗ --- */
    r.stage('ycorners', tt`Đưa góc ${U} về chỗ`, tt`Mỗi góc phải nằm giữa ba mặt cùng màu với nó, chưa cần xoay đúng chiều.`, tt`Mỗi góc trên có đủ ba màu của ba mặt quanh nó.`);
    const cornersHome = (s) => cub(s).cp.slice(0, 4).every((v, i) => v === i);
    const ringOnce = (s) => { let best = null; for (let y = 0; y < 4; y++) for (const a of [RING, RING2]) if (cornersHome(applyAlg(s, `${Y_OF[y]} ${a}`))) { const p = { y, a, cost: y ? 0.6 : 0 }; if (!best || p.cost < best.cost) best = p; } return best; };
    while (!cornersHome(r.s)) {
      const p = ringOnce(r.s);
      if (p) {
        const cols = ['U', 'F', 'R'].map((f) => applyAlg(r.s, Y_OF[p.y])[FACES.indexOf(f) * 9 + 4]);
        r.task(tt`Một góc đã đúng chỗ`, tt`Góc ${cols.map((x) => N[x]).join(' – ')} đã nằm đúng chỗ, dù có thể chưa đúng chiều.`, tt`Cầm góc này ở phía trước bên phải. Công thức giữ nó đứng yên và xoay vòng ba góc còn lại${p.a === RING2 ? tt` theo chiều ngược` : ''}.`, cols.join(''));
        r.go(tt`Xoay cả khối để góc đúng nằm ở phía trước, bên phải.`, Y_OF[p.y]); r.go(p.a === RING ? tt`Xoay vòng ba góc còn lại.` : tt`Xoay vòng ba góc còn lại, chiều ngược.`, p.a);
      } else {
        const a = [RING, RING2].reduce((x, y) => { const c = (z) => { const q = ringOnce(applyAlg(r.s, z)); return q ? q.cost : 9; }; return c(y) < c(x) ? y : x; });
        r.task(tt`Chưa góc nào đúng chỗ`, tt`Không góc trên nào có đủ ba màu của ba mặt quanh nó.`, tt`Làm công thức một lần để có một góc đúng, rồi làm tiếp.`); r.go(tt`Tạo ra một góc đúng chỗ.`, a);
      }
    }

    /* --- Xoay góc trên --- */
    r.stage('ytwist', tt`Xoay góc ${U}`, tt`Xoay từng góc tại chỗ. Tầng dưới sẽ tạm rối rồi tự khớp lại, và không được xoay cả khối giữa chừng.`, tt`Khối đã hoàn thành.`);
    while (!isSolved(r.s)) {
      const c = cub(r.s), bad = [0, 1, 2, 3].filter((i) => c.co[i]);
      if (!bad.length) { r.go(tt`Mọi góc đã đúng chiều. Xoay tầng trên cho khớp là xong.`, U_OF[[1, 2, 3].find((v) => isSolved(applyAlg(r.s, U_OF[v])))]); break; }
      const at = bad.map((i) => TURN[i]).sort((a, b) => [0, 1, 3, 2][a] - [0, 1, 3, 2][b])[0], corner = TURN.indexOf(at), cols = CORNER_FAC[corner].map((k) => r.s[k]);
      const turned = applyAlg(r.s, U_OF[at]), alg = [TWIST, TWIST2].find((a) => norm(applyAlg(turned, a))[fi('U9')] === 'U'), look = lookOf(turned, CORNER_FAC[0], uc);
      r.task(tt`Góc ${cols.map((x) => N[x]).join(' – ')}`, tt`Góc ở ${cornerPlace(corner)} chưa ngửa ô ${U} lên.`, tt`Khi góc nằm ở phía trước bên phải, ô ${U} ${tr(look)}. Làm bốn bước, lặp lại hai lần, ô ${U} sẽ ngửa lên.`, cols.join(''));
      r.go(tt`Chỉ xoay tầng trên để đưa góc này về phía trước, bên phải.`, U_OF[at]);
      r.go(tt`Ô ${U} ${tr(look)}: ${alg === TWIST ? "R' D' R D" : "D' R' D R"}, làm hai lần.`, alg);
    }
    return r.done();
  }

  /* Đánh giá cả sáu mặt: mỗi mặt đã có sẵn gì, và nếu bắt đầu từ đó thì cần bao nhiêu lần xoay. */
  function analyze(state, N) {
    return FACES.split('').map((f, i) => {
      const s = applyAlg(state, TO_BOTTOM[f]), c = cub(s), stages = layer(state, N, f);
      const turns = (x) => x.groups.reduce((t, g) => t + g.moves.filter((m) => !isRotation(m)).length, 0);
      return {
        face: f, stickers: [...state.slice(i * 9, i * 9 + 9)].filter((x) => x === state[i * 9 + 4]).length,
        edges: CROSS.filter((e) => edgeAt(c, e) === e * 2).length, corners: [4, 5, 6, 7].filter((k) => cornerAt(c, k) === k * 3).length,
        middle: [8, 9, 10, 11].filter((e) => edgeAt(c, e) === e * 2).length,
        cross: edgeSearch(CROSS.map((e) => edgeAt(c, e)), CROSS.map((e) => e * 2)).length,
        moves: stages.reduce((t, x) => t + turns(x), 0), stages,
      };
    });
  }

  /* ================= Cách nâng cao: CFOP ================= */
  function cfop(state, N) {
    const r = new Run(state);
    r.stage('hold', tt`Cầm khối`, tt`Người chơi nhanh làm chữ thập ở đáy để nhìn thấy các viên còn lại.`);
    r.go(tt`Lật khối để mặt trắng xuống dưới, mặt vàng lên trên. Mặt xanh lá vẫn hướng về bạn.`, 'z2');
    r.stage('cross', 'Cross', tt`Giải cả bốn cạnh trắng trong một lượt. Đây là lời giải ngắn nhất có thể cho chữ thập.`);
    const c0 = cub(r.s);
    r.go(tt`Bốn cạnh trắng về chỗ cùng lúc.`, edgeSearch(CROSS.map((e) => edgeAt(c0, e)), CROSS.map((e) => e * 2)));

    r.stage('f2l', 'F2L', tt`Ghép góc trắng với cạnh cùng màu thành một cặp, rồi đưa cả cặp vào khe.`);
    for (let k = 1; k <= 4; k++) {
      let best = null;
      for (let y = 0; y < 4; y++) {
        const c = cub(applyAlg(r.s, Y_OF[y]));
        if (slotDone(c, 'FR')) continue;
        const free = Object.keys(SLOTS).filter((q) => !slotDone(c, q));
        const p = pairSearch(cornerAt(c, 4), edgeAt(c, 8), free);
        const cost = p.cost + (y ? 1.2 : 0);
        if (!best || cost < best.cost) best = { y, cost, moves: p.moves };
      }
      if (!best) break;
      r.go(tt`Xoay cả khối để khe cần giải nằm ở phía trước, bên phải.`, Y_OF[best.y]);
      r.go(tt`Cặp ${N[r.col('F')]} – ${N[r.col('R')]}: ghép góc với cạnh rồi đưa vào khe.`, best.moves);
    }

    r.stage('oll', 'OLL', tt`Một công thức duy nhất làm cả mặt trên thành màu vàng.`);
    if (!upDone(r.s)) {
      let best = null;
      for (let u = 0; u < 4; u++) for (const o of OLL) {
        if (upDone(applyAlg(r.s, `${U_OF[u]} ${o.alg}`))) { const len = parseAlg(o.alg).length + (u ? 1 : 0); if (!best || len < best.len) best = { u, o, len }; }
      }
      r.go(tt`Xoay tầng trên cho đúng hướng của ${best.o.id}.`, U_OF[best.u]);
      r.go(`${best.o.id} (${tr(best.o.group).toLowerCase()}).`, best.o.alg, { ref: best.o.id });
    }
    r.stage('pll', 'PLL', tt`Công thức cuối hoán vị các viên tầng trên về đúng chỗ.`);
    if (!isSolved(r.s)) {
      let best = null;
      for (let v = 0; v < 4; v++) if (isSolved(applyAlg(r.s, U_OF[v]))) best = { u: v, len: 1 };
      if (!best) for (let u = 0; u < 4; u++) for (const p of PLL) {
        const t = applyAlg(r.s, `${U_OF[u]} ${p.alg}`);
        for (let v = 0; v < 4; v++) if (isSolved(applyAlg(t, U_OF[v]))) { const len = parseAlg(p.alg).length + (u ? 1 : 0) + (v ? 1 : 0); if (!best || len < best.len) best = { u, p, v, len }; }
      }
      r.go(best.p ? tt`Xoay tầng trên cho đúng hướng của ${best.p.id}.` : tt`Các viên đã đúng thứ tự, chỉ cần xoay tầng trên cho khớp.`, U_OF[best.u]);
      if (best.p) { r.go(`${best.p.id} (${tr(best.p.group).toLowerCase()}).`, best.p.alg, { ref: best.p.id }); r.go(tt`Xoay tầng trên cho khớp.`, U_OF[best.v]); }
    }
    return r.done().filter((s) => s.groups.length);
  }

  /* 41 trường hợp F2L cho khe trước phải, công thức do bộ tìm kiếm ở trên sinh ra. */
  function f2lCases() {
    const out = [];
    const add = (group, corner, edge) => {
      const { moves } = pairSearch(corner, edge, ['FR']);
      out.push({ id: 'F2L ' + (out.length + 1), n: out.length + 1, group, alg: moves.join(' ') });
    };
    for (const o of [1, 2, 0]) for (const e of [0, 1, 2, 3]) for (const k of [0, 1]) add(['Góc ở trên, ô trắng ngửa lên', 'Góc ở trên, ô trắng sang phải', 'Góc ở trên, ô trắng về phía bạn'][o], 0 * 3 + o, e * 2 + k);
    for (const o of [1, 2, 0]) for (const k of [0, 1]) add('Góc ở trên, cạnh đã nằm trong khe', o, 16 + k);
    for (const o of [0, 1, 2]) for (const k of [0, 1]) add('Góc đã nằm trong khe, cạnh ở trên', 12 + o, 2 + k);
    for (const o of [0, 1, 2]) for (const k of [0, 1]) if (o || k) add('Cả góc và cạnh đều trong khe', 12 + o, 16 + k);
    return out;
  }
  return { layer, analyze, cfop, f2lCases, norm, edgePlace, cornerPlace, lookOf, TO_BOTTOM };
})();
