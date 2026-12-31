/* Khối thật khác hình thì đã nhầm ở đâu? Thử lại từng kiểu nhầm hay gặp trên chính dãy bước vừa làm,
   rồi đưa ra hình của khối sau mỗi kiểu nhầm để người dùng nhận ra khối của mình.
   Kiểu nhầm: skip quên xoay cả khối, other xoay cả khối ngược chiều, miss bỏ sót bước, back xoay ngược chiều, half chỉ xoay một phần tư. */
const Fix = (() => {
  const gripOf = (s) => s[4] + s[22]; // màu tâm mặt trên và tâm mặt trước, đủ để biết đang cầm khối thế nào
  const layers = (moves) => moves.filter((m) => !isRotation(m)).length;
  const level = (s) => applyAlg(s, Wish.hold(s, SOLVED));
  /* states[k] là khối trước bước k; i là bước đang xem. Mỗi kết quả có: k bước bị nhầm, done những gì thật ra đã xoay từ bước k, state khối thật theo cách đã cầm lúc làm,
     undo dãy xoay đưa khối thật về states[k]. */
  function guesses(states, moves, i) {
    const out = [], seen = new Set([level(states[i])]);
    const add = (id, k, wrong) => { const done = [...wrong, ...moves.slice(k + 1, i)], state = applyAlg(states[k], done), key = level(state); if (seen.has(key)) return; seen.add(key); out.push({ id, k, state, done, undo: simplify(invAlg(done)) }); };
    let turns = 0, n = 0;
    for (let k = i - 1; k >= 0 && turns < 2; k--) if (isRotation(moves[k]) && layers(moves.slice(k + 1, i))) { turns++; add('skip', k, []); if (!moves[k].endsWith('2')) add('other', k, [invMove(moves[k])]); }
    for (let k = i - 1; k >= 0 && n < 40; k--) if (!isRotation(moves[k])) { n++; const m = moves[k]; if (m.endsWith('2')) add('half', k, [m[0]]); else add('back', k, [invMove(m)]); add('miss', k, []); }
    return out;
  }
  /* Ô nào nên hỏi màu để loại được nhiều hình nhất (chỉ hỏi ô ở ba mặt đang thấy), -1 nếu các hình không khác nhau ở đó.
     look: khối của từng hình, đều cầm cùng một kiểu. Hình đứng trước dễ xảy ra hơn nên nặng hơn. */
  function askCell(list) {
    let best = -1, low = Infinity;
    for (let c = 0; c < 27; c++) { if (c % 9 === 4) continue; const sum = {}; let all = 0; list.forEach((x, j) => { const w = 1 / (j + 3); sum[x.look[c]] = (sum[x.look[c]] || 0) + w; all += w; }); const v = Object.values(sum).reduce((t, w) => t + w * w, 0) / (all * all); if (v < low - 1e-9 && Object.keys(sum).length > 1) { low = v; best = c; } }
    return best;
  }
  return { gripOf, layers, guesses, askCell };
})();
