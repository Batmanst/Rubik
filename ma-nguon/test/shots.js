// chụp các màn hình chính: node test/shots.js <thư mục> <rộng> <cao> [dark]
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const path = require('path');
(async () => {
  const [out, w, h, dark] = process.argv.slice(2);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, colorScheme: dark ? 'dark' : 'light', hasTouch: +w < 600, isMobile: +w < 600 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.stack)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const url = 'file://' + path.join(__dirname, '../dist/giai-rubik.html');
  const shot = async (n, full) => { const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 0) console.log(n, 'tràn ngang', x); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 80, fullPage: !!full }); };
  await p.goto(url); await p.waitForTimeout(700); await shot('1-home');
  await p.click('#goRandom'); await p.waitForFunction(() => sol.faces); await p.waitForTimeout(300); await shot('2-plan'); await p.evaluate(() => document.getElementById('routeT').scrollIntoView()); await p.waitForTimeout(200); await shot('3-route');
  await p.click('#start'); await p.waitForTimeout(400); await shot('4-guide');
  await p.evaluate(() => goTask(2)); await p.waitForTimeout(300); await shot('5-guide2');
  await p.evaluate(() => goTask(sol.tasks.findIndex((t) => t.s.id === 'corners'))); await p.waitForTimeout(300); await shot('6-corner');
  await p.evaluate(() => sp.go(task().b)); await p.waitForTimeout(300); await shot('7-taskdone');
  await p.click('#v-solve .mode button:nth-child(2)'); await p.waitForFunction(() => sol.short && !sol.searching, null, { timeout: 20000 }); await p.waitForTimeout(200); await shot('8-pro');
  await p.goto(url + '#quet'); await p.evaluate(() => { cam.from = 0; cam.at = 1; showStep(); }); await p.waitForTimeout(700); await shot('9-scan');
  await p.goto(url + '#mau'); await p.waitForTimeout(300); await shot('10-edit');
  console.log(w, 'lỗi:', errs.length ? errs : 'không'); await b.close();
})();
