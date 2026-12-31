// Vẽ mọi loại mũi tên vào một ảnh để soi: node test/arrows.js <ảnh.png> [cỡ ô]
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const path = require('path');
(async () => {
  const [out, size = '210'] = process.argv.slice(2), b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), p = await b.newPage({ viewport: { width: 1300, height: 900 } });
  p.on('pageerror', (e) => console.log(e.stack)); await p.goto('file://' + path.join(__dirname, '../dist/giai-rubik.html'));
  await p.evaluate((n) => {
    const s = applyAlg(SOLVED, "R U2 F' L D B2 R' U F2 D' L2 B U' R2 F"), g = document.createElement('div'); g.style.cssText = `display:grid;grid-template-columns:repeat(6,${n}px);background:#f5f5f7`;
    for (const m of ['R', "R'", 'R2', 'L', "L'", 'L2', 'U', "U'", 'U2', 'D', "D'", 'D2', 'F', "F'", 'F2', 'B', "B'", 'B2', 'y', "y'", 'y2', 'x', "x'", 'z', "z'", 'z2', 'M', 'r', 'f', 'u']) { const d = document.createElement('div'), c = document.createElement('canvas'); d.textContent = m; c.style.cssText = `width:${n}px;height:${n}px;display:block`; d.append(c); g.append(d); setTimeout(() => paintCube(c, s, { arrow: m, shadow: false, zoom: 0.92 })); }
    document.body.replaceChildren(g);
  }, +size);
  await p.waitForTimeout(300); await p.screenshot({ path: out, fullPage: true }); await b.close();
})();
