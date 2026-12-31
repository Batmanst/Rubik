/* Phần tính toán của chế độ Kèm 1-1: đo người chơi đã tới đâu, đặt mục tiêu nhỏ tiếp theo, chấm từng kỹ năng.
   start là màu của mặt bắt đầu (nằm ở đáy). Mọi phép đo không phụ thuộc cách cầm khối. */
const Coach = (() => {
  const STAGES = ['cross', 'corners', 'middle', 'ycross', 'yedges', 'ycorners', 'ytwist'], TWIST = 6;
  const like = (s, t) => applyAlg(s, Wish.hold(s, t)); // khối s, cầm cho các tâm giống khối t
  const down = (s, start) => parseAlg(Human.TO_BOTTOM[FACES[[0, 1, 2, 3, 4, 5].find((f) => s[f * 9 + 4] === start)]]);
  /* s: chặng đang làm, u: đã được bao nhiêu trong chặng. Hai số này chỉ tăng khi người chơi thật sự tiến thêm.
     Góc và cạnh tầng giữa tính hai điểm mỗi viên, cộng một điểm khi đã có viên chờ sẵn ở tầng trên. */
  function measure(state, start) {
    const c = toCubie(Human.norm(applyAlg(state, down(state, start)))), e = (i) => c.ep[i] === i && !c.eo[i], k = (i) => c.cp[i] === i && !c.co[i], n = (a, f) => a.filter(f).length, U = [0, 1, 2, 3];
    const cross = n([4, 5, 6, 7], e); if (cross < 4) return { s: 0, u: cross, got: cross };
    const corners = n([4, 5, 6, 7], k); if (corners < 4) return { s: 1, u: corners * 2 + (U.some((i) => c.cp[i] > 3) ? 1 : 0), got: corners };
    const middle = n([8, 9, 10, 11], e); if (middle < 4) return { s: 2, u: middle * 2 + (U.some((i) => c.ep[i] > 7) ? 1 : 0), got: middle };
    const flat = n(U, (i) => !c.eo[i]); if (flat < 4) return { s: 3, u: flat / 2, got: flat };
    if (!U.every((i) => c.ep[i] === i)) { const gap = U.map((i) => (c.ep[i] - i + 4) % 4), odd = gap.some((x) => gap.filter((y) => y === x).length >= 2 && U.some((i) => gap[i] === x && gap[(i + 1) % 4] === x)); return { s: 4, u: odd ? 1 : 0, got: 0 }; }
    const home = n(U, (i) => c.cp[i] === i); if (home < 4) return { s: 5, u: home, got: home };
    const flatC = n(U, (i) => !c.co[i]); return flatC < 4 ? { s: 6, u: 0, got: flatC } : { s: 7, u: 0, got: 0 };
  }
  const after = (a, b) => a.s > b.s || (a.s === b.s && a.u > b.u);
  const movesOf = (t) => t.parts.flatMap((p) => p.moves);

  /* Mục tiêu nhỏ kế tiếp từ trạng thái này: việc đầu tiên trong cách giải từng tầng. */
  function goal(state, names, start) {
    const at = measure(state, start); if (at.s > 6) return null;
    const pre = down(state, start), base = applyAlg(state, pre), st = Human.layer(base, names, 'D').filter((x) => x.tasks.length)[0], tasks = st.tasks.map((t) => ({ ...t, parts: t.parts.slice() }));
    if (pre.length) tasks[0].parts.unshift({ note: '', moves: pre });
    const g = { ...at, id: STAGES[at.s], stage: st, task: tasks[0] };
    if (at.s === TWIST) { let s = state; g.track = tasks.map((t) => ({ t, from: s, to: (s = applyAlg(s, movesOf(t))) })); g.step = 0; g.to = g.track[0].to; }
    g.moves = movesOf(g.task); g.par = Fix.layers(g.moves); return g;
  }
  /* Chặng xoay góc làm tạm rối tầng dưới, nên phải đi theo từng mốc đã tính sẵn. */
  function nextTwist(g) { const step = g.step + 1, x = g.track[step]; if (!x) return null; const n = { ...g, step, task: x.t, to: x.to, moves: movesOf(x.t) }; n.par = Fix.layers(n.moves); return n; }
  const reached = (g, state, start) => isSolved(state) || (g.track ? like(state, g.to) === g.to : after(measure(state, start), g));
  /* Khối còn nguyên như lúc đặt mục tiêu (mọi phần đã xong vẫn xong), nên tính lại cách làm từ đây được. */
  const intact = (g, state, start) => { if (g.track) return like(state, g.track[g.step].from) === g.track[g.step].from; const m = measure(state, start); return m.s === g.s && m.u === g.u; };

  /* Chấm một kỹ năng từ các mục tiêu đã ghi. level: nấc gợi ý đã mở (0-4), slips: số lần nhầm, turns và par: số lần xoay của người chơi và của chuyên gia. */
  function grade(list) {
    const n = list.length, sum = (k) => list.reduce((t, x) => t + (x[k] || 0), 0), level = sum('level') / n, slips = sum('slips') / n, extra = sum('par') ? sum('turns') / sum('par') : 1;
    const score = level + slips + (extra > 2.5 ? 1 : extra > 1.7 ? 0.5 : 0);
    return { n, level, slips: sum('slips'), turns: sum('turns'), par: sum('par'), extra, score, mark: score <= 1 ? 2 : score <= 2.3 ? 1 : 0, why: level >= slips && level >= 1 ? 'hint' : slips > 0.4 ? 'slip' : extra > 1.7 ? 'long' : 'hint' };
  }
  /* Một khối đã làm xong tới trước chặng s, để tập riêng chặng đó. Mặt trắng ở đáy. */
  function sample(s, names) {
    for (;;) {
      let x = applyAlg(randomState(), Human.TO_BOTTOM.U);
      for (const st of Human.layer(x, names, 'D')) { if (STAGES.indexOf(st.id) >= s) break; x = applyAlg(x, st.tasks.flatMap(movesOf)); }
      if (measure(x, 'U').s === s) return x;
    }
  }
  return { STAGES, measure, goal, nextTwist, reached, intact, grade, sample, like };
})();
