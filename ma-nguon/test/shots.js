// Chụp mọi màn hình chính: node test/shots.js <thư mục> <rộng> <cao> [vi|en] [dark]
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const [out, w, h, lang = 'vi', dark] = process.argv.slice(2), small = +w < 600; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, colorScheme: dark ? 'dark' : 'light', hasTouch: small, isMobile: small });
  const errs = []; p.on('pageerror', (e) => errs.push(e.stack)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const url = 'file://' + path.join(__dirname, '../dist/giai-rubik.html');
  const shot = async (n) => { await p.waitForTimeout(380); const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 0) console.log(n, 'tràn ngang', x); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 85 }); };
  await p.goto(url); if (lang === 'en') await p.click('#lang [data-lang=en]'); await shot('01-home');
  await p.goto(url + '#quet'); await p.evaluate(() => { cam.from = 0; cam.at = 1; showStep(); }); await shot('02-scan');
  await p.goto(url + '#mau'); await p.evaluate(() => { setNet(applyAlg(SOLVED, "R U2 F' L D B2 R' U F2 D' L2 B U' R2 F")); drawNet(); }); await shot('03-edit'); await p.click('#more'); await shot('04-menu'); await p.keyboard.press('Escape');
  await p.click('#solve'); await p.waitForFunction(() => sol.faces); await shot('05-plan');
  await p.click('#svGo'); await shot('06-guide'); await p.evaluate(() => goTask(sol.tasks.findIndex((t) => t.s.id === 'corners'))); await shot('07-corner'); await p.evaluate(() => sp.go(task().b)); await shot('08-taskdone');
  await p.evaluate(() => { sp.go(0); }); await p.click('#v-solve .mode button:nth-child(2)'); await p.waitForFunction(() => sol.short && !sol.searching, null, { timeout: 20000 }); await p.evaluate(() => sp.go(3)); await shot('09-pro');
  await p.evaluate(() => sp.go(0)); await p.click('#v-solve .mode button:nth-child(3)'); await p.waitForFunction(() => !$('v-wish').hidden); await shot('10-pick');
  await p.evaluate(() => pickCell(20)); await shot('11-from'); await p.evaluate(() => pickCell(33)); await shot('12-both'); await p.click('#wsGo'); await p.waitForFunction(() => wish.phase === 'guide'); await shot('13-guide');
  await p.evaluate(() => $('wTipsBox').scrollIntoView()); await shot('14-tips'); await p.evaluate(() => { scrollTo(0, 0); wp.go(wp.moves.length); }); await shot('15-arrived'); await p.click('#wsGo'); await shot('16-next');
  await p.click('#wsGo'); await p.waitForFunction(() => wish.to !== null, null, { timeout: 15000 }); await shot('17-hint');
  await p.evaluate(async () => { while (wish.phase !== 'end') { if (wish.from === null) await suggestNext(); await guideWish(); wp.go(wp.moves.length); commit(); drawWish(); } toTop(); }); await shot('18-end');
  await p.goto(url + '#hoc'); await shot('19-lessons'); await p.goto(url + '#hoc-goc-trang'); await shot('20-lesson'); await p.goto(url + '#luyen'); await shot('21-timer'); await p.click('#prTabs button:nth-child(2)'); await shot('22-quiz');
  console.log(w, 'lỗi:', errs.length ? errs : 'không'); await b.close();
})();
