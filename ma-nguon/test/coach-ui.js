// node test/coach-ui.js [số khối] [vi|en] [anim] : người chơi ảo cầm khối riêng, tự vuốt trên màn hình rồi làm y như vậy trên khối của mình.
// Mỗi mục tiêu chọn ngẫu nhiên một kiểu chơi: tự biết cách, mở vài nấc rồi tự làm, theo mũi tên nấc 4 (có lúc vuốt nhầm), xoay lung tung rồi nhờ dẫn về,
// quên làm theo trên khối thật rồi dùng "Khối của mình khác hình". Giữa chừng có lùi bước, đổi cách cầm, tải lại trang, đổi ngôn ngữ.
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright'), path = require('path');
const L = require('./load')(['i18n.js', 'en.js', 'cube.js', 'twophase.js', 'algs.js', 'human.js', 'wish.js', 'fix.js', 'coach.js'], ['Wish', 'Fix', 'Coach', 'applyMove', 'applyAlg', 'isRotation', 'invMove', 'randomState', 'isSolved', 'parseAlg']);
const { applyMove, applyAlg, Coach } = L, like = Coach.like, N = { U: 'a', R: 'b', F: 'c', D: 'd', L: 'e', B: 'f' }, R = Math.random, pick = (a) => a[Math.floor(R() * a.length)];
(async () => {
  const [n = '6', lang = 'vi', anim] = process.argv.slice(2), b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: anim ? 'no-preference' : 'reduce' }), p = await ctx.newPage(), errs = [], count = {}, add = (k) => (count[k] = (count[k] || 0) + 1);
  p.on('pageerror', (e) => errs.push(e.stack)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.setDefaultTimeout(9000);
  await p.goto('file://' + path.join(__dirname, '../dist/giai-rubik.html')); if (lang === 'en') await p.click('#lang [data-lang=en]');
  const look = () => p.evaluate(() => ({ phase: coach.phase, tilt: !!cp.tilt, state: cp.states[cp.i], busy: !!coach.busy, start: coach.start, at: coach.goal?.at, i: cp.i, level: coach.rec?.level, turns: coach.rec?.turns, slips: coach.rec?.slips, n: coach.log.length, q: coach.lead && coach.lead.q.slice(), home: !!coach.lead?.home, moves: coach.goal?.track ? [...parseAlg(Wish.hold(cs(), coach.goal.track[coach.goal.step].from)), ...coach.goal.moves] : coach.goal?.moves, id: coach.goal?.id }));
  let real = null, virtual = false; const trail = [];
  const calm = () => p.waitForFunction(() => !cp.anim && !coach.busy && (!cp.tilt || cp.tilt.ready));
  /* Trả lời câu hỏi cách cầm: xoay khối thật cho giống hình. */
  const gate = async () => { for (;;) { await calm(); const v = await look(); if (!v.tilt) return v; add('hỏi cách cầm'); if (!virtual) real = like(real, v.state); await p.click('#kcGo'); await p.waitForTimeout(anim ? 40 : 5); } };
  /* Vuốt đúng lớp trên màn hình bằng ngón tay. */
  const swipe = async (m) => {
    const w = await p.evaluate((m) => { // tìm một ô thuộc lớp đó và hướng vuốt ứng với bước xoay
      const cv = $('kcCv'), r = cv.getBoundingClientRect(), o = { ...cp.view, zoom: cp.zoom * (cp.ghosted ? 0.72 : 0.94) }, { proj } = viewer(r.width, r.height, o), M = moveInfo(m), out = [];
      for (const f of FACELETS) { if (!'UFR'.includes(f.face) || !M.layers.includes(f.pos[M.axis]) || f.n[M.axis]) continue; const c = f.pos.map((x, k) => x + f.n[k] * 0.5), d = rotVec(f.pos.map((x, k) => (k === M.axis ? 0 : f.n[k])), M.axis, (M.q * Math.PI) / 2), a = proj(c), z = proj(c.map((x, k) => x + d[k] * 1.7)); out.push([r.x + a[0], r.y + a[1], r.x + z[0], r.y + z[1]]); }
      return out[Math.floor(Math.random() * out.length)]; }, m);
    await p.mouse.move(w[0], w[1]); await p.mouse.down(); for (let k = 1; k < 7; k++) await p.mouse.move(w[0] + ((w[2] - w[0]) * k) / 6, w[1] + ((w[3] - w[1]) * k) / 6); await p.mouse.up();
  };
  /* Xoay một lớp trên màn hình và trên khối thật. */
  const turn = async (m, how = 'swipe') => { trail.push(m);
    const v = await gate(); if (v.phase !== 'play') return v; if (m.endsWith('2') && how !== 'go') { await turn(m[0]); return turn(m[0]); }
    if (how === 'go') await p.click('#kcGo'); else if (R() < 0.35) await swipe(m); else await p.keyboard.press(m.length > 1 ? `Shift+${m[0]}` : m[0].toLowerCase());
    if (!virtual) real = applyMove(real, m); await calm(); return look();
  };
  const run = async (moves) => { // xoay cả khối thì kéo ngang ngoài khối
    for (const m of moves) { let v = await gate(); if (v.phase !== 'play') return; if (L.isRotation(m)) { if (m[0] !== 'y') throw new Error('kế hoạch đòi lật khối ' + m); for (let k = m.endsWith('2') ? 2 : 1; k; k--) { const box = await p.locator('#kcCv').boundingBox(), d = m.endsWith("'") ? 1 : -1, x = box.x + box.width / 2 - d * 90, y = box.y + box.height - 12; await p.mouse.move(x, y); await p.mouse.down(); for (let j = 1; j < 8; j++) await p.mouse.move(x + d * j * 26, y); await p.mouse.up(); await p.waitForTimeout(anim ? 450 : 20); real = virtual ? null : applyMove(real, m.endsWith('2') ? 'y' : m); } add('tự xoay cả khối'); } else await turn(m); }
  };
  const same = async (where) => { const v = await look(); if (!virtual && v.phase === 'play' && !v.tilt && like(real, v.state) !== v.state) { console.log(v, real, trail.slice(-12)); throw new Error('hình lệch với khối thật: ' + where); } return v; };
  for (let c = 0; c < +n; c++) {
    virtual = c % 4 === 3; real = L.randomState();
    if (virtual) await p.evaluate(() => { store.mode = 'coach'; openCube(randomState(), true); }); else { await p.evaluate((s) => { store.mode = 'coach'; openCube(s); }, real); real = applyAlg(real, ['x', 'y', 'z2', "x' y"][c % 4]); }
    await p.waitForFunction(() => coach.faces && coach.phase === 'read'); for (let k = c % 5; k; k--) await p.click('#kcBulb');
    await p.click(`#kBody .face:nth-child(${1 + Math.floor(R() * 6)})`); await p.click('#kcGo'); await p.waitForFunction(() => coach.phase === 'plan'); if (R() < 0.3 && (await p.isVisible('#kcAlt'))) await p.click('#kcAlt'); await p.click('#kcGo'); await gate();
    for (let guard = 0; guard < 80; guard++) {
      let v = await gate(); if (v.phase !== 'play') break; v = await same('đầu mục tiêu'); const had = v.n, now = async () => { const w = await look(); return w.phase === 'play' && w.n === had; };
      const style = pick(['know', 'know', 'hint', 'lead', 'lead', 'mess', 'odd', 'undo', 'reload', 'lang']); add(style);
      if (style === 'reload') { await p.evaluate(() => flush()); await p.reload(); await p.evaluate(() => { location.hash = 'kem'; }); await p.waitForFunction(() => coach.phase === 'play' && !$('v-coach').hidden); v = await gate(); await same('sau khi tải lại'); if (v.n !== had) throw new Error('mất sổ sau khi tải lại'); }
      if (style === 'lang') { await p.click(`#lang [data-lang=${pick(['vi', 'en'])}]`); await same('đổi ngôn ngữ'); }
      if (style === 'undo') { const k = 1 + Math.floor(R() * 4); for (let j = 0; j < k; j++) { await turn(pick(['R', "U'", 'F', 'L', 'D', 'M'])); if (R() < 0.3 && (await now())) await run(['y']); } if (await now()) { const w = await look(); for (let j = 0; j < 9 && (await p.isEnabled('#kcPrev')); j++) { const x = await look(), a = x.state; await p.click('#kcPrev'); await calm(); const y = await look(); if (y.n !== had) break; const m = ['U', 'D', 'R', 'L', 'F', 'B', 'M', 'E', 'S'].flatMap((f) => [f, f + "'"]).find((m) => applyMove(a, m) === y.state); if (!m) throw new Error('lùi bước ra trạng thái lạ'); if (!virtual) real = applyMove(real, m); } await same('sau khi lùi'); const x = await look(); if (x.turns !== 0 && w.n === x.n) throw new Error('lùi hết mà vẫn tính lần xoay ' + x.turns); } }
      if (style === 'mess' && (await now())) { for (let j = 0; j < 9 && (await now()); j++) await turn(pick(['R', "U'", 'F', "L'", 'D2', 'B', 'U'])); if (await now()) { if (!(await p.isVisible('#kcAlt'))) { await p.click('#more'); const at = p.locator('#menu button', { hasText: lang === 'x' ? '' : /Dẫn về đầu|back to the goal/i }); if (!(await at.isEnabled())) { await p.keyboard.press('Escape'); } else await at.click(); } else await p.click('#kcAlt'); add('nhờ dẫn về'); for (let j = 0; j < 40; j++) { const w = await gate(); if (w.phase !== 'play' || w.n !== had || !w.home) break; await turn(w.q[0], 'go'); } await same('về đầu mục tiêu'); } }
      if (style === 'odd' && !virtual && (await now())) { // xoay trên màn hình mà quên xoay khối thật một bước
        await turn(pick(['R', 'F', 'L'])); if (await now()) { const m = pick(["U'", 'D', 'B']), keep = real; await turn(m); if (await now()) { real = keep; const w = await look(); await p.click('#more'); await p.locator('#menu button', { hasText: /khác hình|looks different/i }).click(); while (await p.isVisible('#fixAsk')) { const q = await p.evaluate(() => +$('fixCv').dataset.cell); await p.click(`#fixPal button:nth-child(${'UDFBRL'.indexOf(like(real, w.state)[q]) + 1})`); }
          const at = (await p.evaluate(() => [...document.querySelectorAll('#fixList .tile')].map((b) => b.look))).findIndex((s) => s === like(real, w.state)); if (at < 0) throw new Error('không có hình của khối thật'); await p.click(`#fixList .tile:nth-child(${at + 1})`); real = like(real, w.state); add('gỡ chỗ khác hình'); await gate(); await same('sau khi nhận khối thật'); } } }
      if (!(await now())) continue; v = await gate();
      // sau những trò trên khối có thể đang dở dang: nhờ nấc 4 dẫn; còn nguyên thì làm theo kiểu đã chọn
      const g = v.at === v.i, hints = !g || style === 'lead' ? 4 : style === 'hint' ? 1 + Math.floor(R() * 3) : 0; while (v.level < hints) { await p.click('#kcBulb'); await calm(); v = await gate(); }
      if (v.level > 3) { for (let j = 0; j < 60; j++) { const w = await gate(); if (w.phase !== 'play' || w.n !== had) break; if (!w.q?.length) throw new Error('hết mũi tên mà chưa đạt ' + w.id); if (R() < 0.08) { const s = w.slips; const x = await turn(pick(['R', 'L', 'F', 'B', 'D'].filter((f) => f !== w.q[0][0]))); add('vuốt nhầm khi được dẫn'); if (x.n === had && x.slips === s && Coach.STAGES.length) add('nhầm không tính'); } else await turn(w.q[0], R() < 0.7 ? 'go' : 'swipe'); await same('đang được dẫn'); } }
      else await run((await look()).moves);
      const w = await look(); if (w.phase === 'play' && w.n === had) { console.log(w, trail.slice(-10)); throw new Error('làm đúng cách mà chưa đạt ' + w.id); }
    }
    await p.waitForFunction(() => coach.phase === 'done' && document.querySelector('.skills') && $('kMode').hidden && $('kRail').hidden); if (!virtual && !L.isSolved(real)) throw new Error('khối thật chưa xong');
    console.log('khối', c + 1, virtual ? '(trên màn hình)' : '', await p.evaluate(() => `${$('kT').textContent} ${$('kP').textContent} | ${coach.report.rows.map((r) => r.id + ':' + r.mark).join(' ')}`));
    if (c % 3 === 0 && (await p.locator('.weak .btn').count())) { await p.locator('.weak .btn').first().click(); virtual = true; for (let j = 0; j < 90; j++) { let v = await gate(); if (v.phase !== 'play') break; while (v.level < 4) { await p.click('#kcBulb'); await calm(); v = await look(); } if (v.q?.length) await turn(v.q[0], 'go'); } await p.waitForFunction(() => coach.phase === 'done' && $('kRail').hidden); add('tập riêng'); await p.click('#kcAlt'); await p.waitForSelector('.skills'); }
  }
  const missing = lang === 'en' ? await p.evaluate(() => [...MISSING]) : []; console.log(count, 'lỗi', errs.length ? errs : 'không', missing.length ? missing : ''); await b.close(); if (errs.length) process.exit(1);
})().catch((e) => { console.error(String(e.message).slice(0, 500), e.stack.split('\n').filter((l) => /coach-ui/.test(l)).join()); process.exit(1); });
