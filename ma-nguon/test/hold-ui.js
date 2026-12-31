// node test/hold-ui.js [số khối] [vi|en] [anim] : một người dùng ảo cầm khối riêng, chỉ làm theo những gì màn hình bảo,
// thỉnh thoảng cố ý nhầm (quên xoay cả khối, xoay ngược, bỏ sót), rồi dùng "Khối của mình khác hình" để gỡ. Cuối cùng khối riêng phải xong.
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright'), path = require('path');
const L = require('./load')(['i18n.js', 'en.js', 'cube.js', 'twophase.js', 'algs.js', 'human.js', 'wish.js', 'fix.js'], ['Wish', 'applyMove', 'applyAlg', 'isRotation', 'invMove', 'SOLVED', 'randomState', 'isSolved']);
const { applyMove, applyAlg } = L, like = (s, t) => applyAlg(s, L.Wish.hold(s, t));
(async () => {
  const [n = '4', lang = 'vi', anim] = process.argv.slice(2), b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  let lastV = null; const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: anim ? 'no-preference' : 'reduce' }), errs = []; p.on('pageerror', (e) => errs.push(e.stack)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  p.setDefaultTimeout(8000); const inner = p.click.bind(p); p.click = (q) => inner(q).catch(async (e) => { console.log('không bấm được', q, lastV, log.slice(-6), await p.evaluate(() => ({ dlg: $('fix').open, h: $('fixT').textContent, dock: $('wsDock').outerHTML.slice(0, 60), ph: wish.phase, tilt: !!wp.tilt, hash: location.hash }))); throw e; });
  await p.goto('file://' + path.join(__dirname, '../dist/giai-rubik.html')); if (lang === 'en') await p.click('#lang [data-lang=en]');
  const look = () => p.evaluate(() => { const w = !$('v-wish').hidden, q = w ? wp : sp, x = q.tilt; return { w, i: q.i, n: q.moves.length, move: q.moves[q.i], quiet: !!(q.quiet && q.quiet()), tilt: x && { ready: x.ready, turns: x.turns }, state: q.states[q.i], end: q.i >= q.moves.length, dock: $(w ? 'wsDock' : 'svDock').className, phase: w ? wish.phase : '' }; });
  const log = []; let gates = 0, slips = 0, saved = 0, steps = 0;
  for (let c = 0; c < +n; c++) {
    let real = L.randomState(), armed = 0; const mode = process.env.MODE || ['new', 'pro', 'wish', 'new'][c % 4], id = { new: 1, pro: 2, wish: 3 }[mode];
    // khối vừa quét xong, người dùng đặt xuống bàn theo một chiều bất kì
    await p.evaluate(([s, m]) => { store.mode = m; openCube(s); }, [real, mode]); real = applyAlg(real, ['x', 'y', 'z2', "x' y"][c % 4]);
    if (mode === 'new') { await p.waitForFunction(() => sol.faces && $('svDock').className.includes('ask')); await p.click('#svGo'); }
    if (mode === 'pro') await p.waitForFunction(() => sol.short && !sol.searching, null, { timeout: 30000 });
    if (mode === 'wish') { await p.click('#wsGo'); await p.waitForFunction(() => wish.to !== null); await p.click('#wsGo'); await p.waitForFunction(() => wish.phase === 'guide'); }
    for (let guard = 0; guard < 900; guard++) {
      const v = (lastV = await look()), id2 = v.w ? 'ws' : 'sv';
      if (v.tilt) {
        await p.waitForFunction((w) => { const q = w ? wp : sp; return q.tilt && q.tilt.ready; }, v.w); gates++;
        if (await p.locator(`#${id2}Next`).isVisible()) throw new Error('vẫn đi tiếp được khi chưa xác nhận cách cầm');
        const kind = armed === 0 && v.tilt.turns.length === 1 && Math.random() < 0.25 && v.i > 2 ? 'skip' : '';
        if (kind) { armed = 1; slips++; } else if (armed && v.phase !== 'back') { /* đang lệch mà không biết, làm đúng lời: xoay thêm như hình */ for (const m of v.tilt.turns) real = applyMove(real, m); } else real = like(real, v.state);
        await p.click(`#${id2}Go`); await p.waitForFunction((w) => !(w ? wp : sp).tilt || (w ? wp : sp).tilt.at !== null, v.w); continue;
      }
      const same = like(real, v.state) === v.state, stop = v.dock.includes('end');
      if (stop && !same) { // so khối với hình, thấy khác
        await p.click(`#${id2}Alt`); let asked = 0;
        while (await p.isVisible('#fixAsk')) { const q = await p.evaluate(() => +$('fixCv').dataset.cell); const now = v.state, mine = like(real, now); await p.click(`#fixPal button:nth-child(${'UDFBRL'.indexOf(mine[q]) + 1})`); if (++asked > 5) throw new Error('hỏi quá nhiều'); }
        const pics = await p.evaluate(() => [...document.querySelectorAll('#fixList .tile')].map((b) => b.look)), at = pics.findIndex((s) => s === like(real, v.state)); if (at < 0) { console.log({ moves: await p.evaluate(() => (wish.phase === 'guide' ? wp : sp).moves.join(' ')), v, real, log, pics }); throw new Error('không có hình của khối thật'); }
        real = like(real, v.state); await p.click(`#fixList .tile:nth-child(${at + 1})`); saved++; armed = 2; await p.waitForTimeout(60); await p.waitForFunction(() => !$('fix').open && (store.mode !== 'pro' || !$('v-wish').hidden || (sol.short && !sol.searching)), null, { timeout: 30000 }); continue;
      }
      if (stop) {
        if (v.phase === 'back') { armed = 0; await p.click('#wsGo'); await p.waitForTimeout(60); continue; }
        if (v.end && (v.w ? await p.evaluate(() => isSolved(wishAfter())) : true)) break;
        armed = armed === 2 ? 0 : armed; await p.click(`#${id2}Go`); await p.waitForTimeout(30);
        if (v.w) { await p.waitForFunction(() => wish.phase === 'pick'); await p.click('#wsGo'); await p.waitForFunction(() => wish.to !== null, null, { timeout: 20000 }); await p.click('#wsGo'); await p.waitForFunction(() => wish.phase === 'guide'); } continue;
      }
      let did = [v.move]; if (!armed && v.phase !== 'back' && Math.random() < +(process.env.SLIP || 0.02)) { armed = 1; slips++; did = Math.random() < 0.5 ? [] : v.move.endsWith('2') ? [v.move[0]] : [L.invMove(v.move)]; }
      if (!armed && !same && did.length === 1 && did[0] === v.move && v.phase !== 'back') { console.log('lệch từ bước', v, real, log.slice(-5)); throw new Error('hình trên máy lệch với khối thật dù chưa nhầm'); }
      for (const m of did) real = applyMove(real, m); steps++; log.push(`${v.i}:${v.move}>${did.join('')}`); if (log.length > 40) log.shift();
      await p.click(`#${id2}Next`); await p.waitForFunction(([w, i]) => { const q = w ? wp : sp; return !q.anim && (q.i !== i || q.tilt); }, [v.w, v.i]);
    }
    const v = await look(); if (!L.isSolved(real)) throw new Error('khối thật chưa xong: ' + mode + ' ' + real); console.log('khối', c + 1, mode, 'xong');
  }
  console.log({ 'lần hỏi cách cầm': gates, 'bước xoay': steps, 'lần cố ý nhầm': slips, 'lần gỡ được': saved, 'lỗi': errs.length ? errs : 'không' }); await b.close(); if (errs.length) process.exit(1);
})().catch((e) => { console.error(String(e.message).slice(0, 300), e.stack.split('\n').filter((l) => /hold-ui/.test(l)).join()); process.exit(1); });
