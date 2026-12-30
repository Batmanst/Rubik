// Thử trang chuyển một ô bằng trình duyệt: node test/wish-ui.js [thư mục ảnh] [rộng] [cao] [vi|en] [dark]
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const path = require('path'), fs = require('fs'), [out = '/tmp/wish', w = 390, h = 844, lang = 'vi', dark] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), small = +w < 600;
  const p = await b.newPage({ viewport: { width: +w, height: +h }, isMobile: small, hasTouch: small, colorScheme: dark ? 'dark' : 'light' }), errs = [];
  p.on('pageerror', (e) => errs.push(e.stack)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const shot = async (n, full) => { await p.waitForTimeout(250); const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 0) console.log(n, 'tràn ngang', x); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 80, fullPage: !!full }); };
  await p.goto('file://' + path.join(__dirname, '../dist/giai-rubik.html')); if (lang === 'en') await p.click('#lang [data-lang=en]'); await shot('0-home');
  await p.goto('file://' + path.join(__dirname, '../dist/giai-rubik.html#mau')); await p.fill('#scr', "R U2 F' L D B2 R' U F2 D' L2 B U' R2 F"); await p.click('#scrGo'); await shot('1-edit');
  await p.click('#wishGo'); await p.waitForFunction(() => !$('v-wish').hidden); await shot('2-pick');
  // bấm thẳng vào khối 3D: chọn ô F3 (góc trên bên phải của mặt trước)
  const at = await p.evaluate(() => { const r = $('wsCv').getBoundingClientRect(), o = { ...wp.view, zoom: 0.72, ghost: true }, hit = []; for (let y = 4; y < r.height; y += 6) for (let x = 4; x < r.width; x += 6) if (hitCube(r.width, r.height, o, x, y) === 20) hit.push([x, y]); const m = hit[hit.length >> 1]; return [r.left + m[0], r.top + m[1]]; });
  small ? await p.touchscreen.tap(...at) : await p.mouse.click(...at); console.log('bấm trên khối 3D chọn đúng ô F3:', await p.evaluate(() => wish.from === 20)); await shot('3-from');
  await p.click('#wNet button:nth-child(2)'); console.log('chọn nhầm cạnh:', await p.textContent('#toast'), '|', await p.evaluate(() => wish.to === null));
  await p.click('#wNet button:nth-child(34)'); console.log('đích:', await p.evaluate(() => [wish.from, wish.to]), await p.textContent('#wTo small')); await shot('4-both');
  await p.click('#wGo'); await p.waitForFunction(() => wish.phase === 'guide'); await shot('5-guide'); await p.waitForFunction(() => wish.whole && wish.whole.b, null, { timeout: 20000 }); await shot('6-guide-full', true);
  console.log(await p.innerText('#wGuide'));
  const N = await p.evaluate(() => wish.plan.ways.length); await p.click(`#wWays button:nth-child(${N})`); await shot('7-pure', true); console.log((await p.innerText('#wSteps')).replace(/\n+/g, ' | ')); console.log(await p.innerText('#wTips'));
  await p.click('#wsLast'); console.log('ô tới đúng chỗ:', await p.evaluate(() => trackOf(wish.from, wp.moves) === wish.to && wp.i === wp.moves.length), await p.textContent('#wsD'));
  await p.click('#wWays button:nth-child(1)'); await p.click('#wBack'); await shot('8-back'); console.log((await p.innerText('#wUndo')).replace(/\n+/g, ' | ')); await p.click('#wsLast'); console.log('về trạng thái cũ:', await p.evaluate(() => wp.states[wp.i] === wish.cube), await p.textContent('#wsD'));
  await p.click('#wUndoGo'); await shot('9-try'); console.log((await p.innerText('#wTry')).replace(/\n+/g, ' | '));
  await p.click('#wHints li:nth-child(1) .btn'); await p.click('#wHints li:nth-child(1) .btn'); await shot('10-hint'); await p.click('#wDone'); await shot('11-done'); console.log((await p.innerText('#wTry')).replace(/\n+/g, ' | '));
  await p.click('#wReview'); await p.reload(); await p.waitForTimeout(300); console.log('tải lại trang vẫn giữ lựa chọn:', await p.evaluate(() => [wish.phase, wish.from, wish.to]));
  await p.click('#wGo'); await p.waitForFunction(() => wish.phase === 'guide'); await p.waitForFunction(() => wish.whole && wish.whole.b, null, { timeout: 20000 }); await p.click('#wPro'); await p.waitForFunction(() => sol.short && !sol.searching, null, { timeout: 20000 });
  console.log('giải tiếp từ trạng thái mới:', await p.evaluate(() => sol.cube === wishAfter() && isSolved(applyAlg(sol.cube, sol.short)))); await p.evaluate(() => sp.go(sp.moves.length)); await shot('12-pro-end');
  await p.click('#rewind'); await p.waitForFunction(() => !$('v-wish').hidden && wish.phase === 'back'); console.log('xoay về trạng thái ban đầu (Chuyên gia):', await p.evaluate(() => wp.states[wp.moves.length] === sol.cube), (await p.innerText('#wUndoP'))); await shot('13-rewind'); await p.click('#wUndoGo');
  await p.click('#v-solve .mode button:nth-child(1)'); await p.waitForFunction(() => sol.faces); await p.click('#start'); await p.evaluate(() => sp.go(sp.moves.length)); await p.click('#rewind'); await p.waitForFunction(() => !$('v-wish').hidden && wish.phase === 'back'); console.log('xoay về trạng thái ban đầu (Người mới):', await p.evaluate(() => [applyAlg(wish.back.start, wish.back.moves) === sol.cube, wp.moves.length]), await p.innerText('#wUndoP'));
  await p.click('#wUndoX'); await p.evaluate(() => sp.go(30)); await p.click('#rewind'); await p.waitForFunction(() => !$('v-wish').hidden && wish.phase === 'back'); console.log('giữa chừng:', await p.evaluate(() => [applyAlg(wish.back.start, wish.back.moves) === sol.cube, wp.moves.length]));
  console.log('câu chưa dịch:', await p.evaluate(() => [...MISSING])); console.log('lỗi:', errs.length ? errs : 'không'); await b.close();
})();
