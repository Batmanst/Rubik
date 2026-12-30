// node icon.js : vẽ biểu tượng ứng dụng vào dist/cai-dat
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright'); const fs = require('fs'), path = require('path');
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), p = await b.newPage(); await p.goto('file://' + path.join(__dirname, 'dist/giai-rubik.html'));
  for (const n of [192, 512]) { const d = await p.evaluate((n) => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, n); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#e8e8ed'); x.fillStyle = g; x.fillRect(0, 0, n, n); drawCube(x, n, n, applyAlg(SOLVED, "R U F' L D2 B R' U2"), { shadow: false, zoom: 0.98 }); return c.toDataURL().split(',')[1]; }, n); fs.writeFileSync(path.join(__dirname, `dist/cai-dat/icon-${n}.png`), Buffer.from(d, 'base64')); }
  await b.close(); })();
