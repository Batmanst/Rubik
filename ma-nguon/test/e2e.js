// Thử toàn bộ luồng: camera giả lập -> nhận dạng -> giải -> tải ảnh; ảnh chụp bị xoay lệch; chạy khi mất mạng.
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const L = require('./load')(['cube.js'], ['randomState', 'SOLVED', 'rotFace9', 'FACES']);
const page0 = 'file://' + path.join(__dirname, '../dist/giai-rubik.html'), out = process.argv[3] || '/tmp/e2e'; fs.mkdirSync(out, { recursive: true });
const part = process.argv[2], launch = (args = []) => chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', ...args] });
/* vẽ một mặt khối như camera nhìn thấy: nền lộn xộn, nghiêng nhẹ, ánh sáng ấm, nhiễu */
const shotFn = ({ face, w, h, k, warm, logo }) => {
  const C = { U: [226, 227, 222], R: [188, 18, 44], F: [0, 148, 74], D: [242, 206, 18], L: [246, 100, 24], B: [8, 74, 172] };
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#7d6b58'); g.addColorStop(1, '#3d4650'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { c.fillStyle = `hsla(${(i * 47) % 360},30%,${30 + (i % 5) * 9}%,.5)`; c.fillRect((i * 131) % w, (i * 71) % h, 60, 34); }
  c.translate(w / 2 + Math.sin(k) * 3, h / 2 + Math.cos(k * 1.3) * 3); c.rotate(0.05 + Math.sin(k * 0.7) * 0.008); const S = h * 0.75; c.fillStyle = '#141414'; c.fillRect(-S / 2 - 6, -S / 2 - 6, S + 12, S + 12);
  const lum = 0.78 + 0.2 * Math.abs(Math.sin(face.charCodeAt(4) * 3)), t = [1, 1 - warm * 0.2, 1 - warm * 0.45];
  [...face].forEach((f, i) => { const col = C[f].map((v, j) => Math.round((v * lum + 10) * t[j])); c.fillStyle = `rgb(${col})`; c.beginPath(); c.roundRect(-S / 2 + (i % 3) * S / 3 + S * 0.016, -S / 2 + Math.floor(i / 3) * S / 3 + S * 0.016, S / 3 - S * 0.032, S / 3 - S * 0.032, S * 0.03); c.fill(); });
  if (logo && face[4] === 'U') { // logo của hãng in giữa ô tâm trắng
    const q = S / 3, ink = (v) => `rgb(${v.map((x, j) => Math.round(x * lum * t[j]))})`; c.save(); c.lineWidth = q * 0.13; c.lineJoin = 'round';
    if (logo === 1) { c.fillStyle = ink([20, 60, 190]); c.beginPath(); c.arc(0, 0, q * 0.31, 0, 7); c.fill(); c.fillStyle = ink([240, 240, 240]); c.fillRect(-q * 0.18, -q * 0.05, q * 0.36, q * 0.1); }
    if (logo === 2) { c.strokeStyle = ink([205, 20, 40]); c.beginPath(); c.moveTo(-q * 0.27, q * 0.24); c.lineTo(-q * 0.27, -q * 0.24); c.lineTo(0, q * 0.08); c.lineTo(q * 0.27, -q * 0.24); c.lineTo(q * 0.27, q * 0.24); c.stroke(); }
    if (logo === 3) { c.fillStyle = ink([25, 25, 28]); c.font = `800 ${q * 0.42}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ABC', 0, 0); }
    if (logo === 4) [[210, 20, 45], [0, 150, 75], [245, 205, 20], [250, 105, 25], [10, 80, 185], [20, 20, 20]].forEach((v, i) => { c.fillStyle = ink(v); c.fillRect(-q * 0.36 + (i % 3) * q * 0.24, -q * 0.3 + Math.floor(i / 3) * q * 0.3, q * 0.23, q * 0.28); });
    if (logo === 5) { c.fillStyle = ink([240, 100, 25]); c.beginPath(); c.arc(0, 0, q * 0.43, 0, 7); c.fill(); }
    c.restore();
  }
  const gl = c.createLinearGradient(-S / 2, -S / 2, S / 2, S / 2); gl.addColorStop(0, 'rgba(255,255,255,.14)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(0,0,0,.16)'); c.fillStyle = gl; c.fillRect(-S / 2, -S / 2, S, S);
  return cv.toDataURL('image/jpeg', 0.85).split(',')[1];
};
const faceOf = (s, f) => s.slice(L.FACES.indexOf(f) * 9, L.FACES.indexOf(f) * 9 + 9);
const scanned = (p) => p.evaluate(() => netState());
(async () => {
  const errs = [];
  const seenFaces = async (p, s) => p.evaluate((s) => ORDER.map((o) => o.cells.map((k) => s[k]).join('')), s); // sáu mặt đúng như camera nhìn thấy
  if (part === 'cam') {
    const s = L.randomState(), b0 = await launch(), d = await b0.newPage(), frames = []; await d.goto(page0);
    const v = await seenFaces(d, s), play = [[v[0], 75], [v[1], 60], [v[0], 75], [v[2], 60], [v[3], 60], [v[4], 60], [v[5], 90]]; // lượt thứ ba cố ý xoay nhầm về mặt đầu
    for (const [face, n] of play) { const uniq = []; for (let k = 0; k < 6; k++) uniq.push(Buffer.from(await d.evaluate(shotFn, { face, w: 640, h: 480, k, warm: 0.6, logo: +process.argv[4] || 0 }), 'base64')); for (let k = 0; k < n; k++) frames.push(uniq[k % 6]); }
    await b0.close(); fs.writeFileSync('/tmp/cam.mjpeg', Buffer.concat(frames));
    const b = await launch(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=/tmp/cam.mjpeg']);
    const p = await b.newPage({ viewport: { width: 1180, height: 780 } }); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(page0); await p.click('#goScan'); await p.click('#camOn');
    await p.evaluate(() => { window.said = []; new MutationObserver(() => { const t = finderMsg.textContent; if (said[said.length - 1] !== t) said.push(t); }).observe(finderMsg, { childList: true }); });
    for (const at of [1, 4, 5]) { await p.waitForFunction((a) => cam.at === a, at, { timeout: 40000 }); await p.waitForTimeout(1000); await p.screenshot({ path: `${out}/cam${at}.jpg`, type: 'jpeg' }); }
    await p.waitForFunction(() => location.hash === '#mau', null, { timeout: 40000 }); const got = await scanned(p);
    console.log('camera (file://):', got === s ? 'ĐÚNG 54/54 ô' : 'SAI ' + [...s].filter((c, i) => c !== got[i]).length + ' ô', '|', await p.textContent('#say'));
    console.log('lời nhắc lần lượt:', (await p.evaluate(() => said)).filter((t) => t !== 'Giữ yên').join(' / ')); console.log('camera đã tắt sau khi quét:', await p.evaluate(() => cam.stream === null)); await b.close();
  }
  if (part === 'photo') {
    const b = await launch(), p = await b.newPage({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, acceptDownloads: true }); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(page0); let s = L.randomState(); await p.click('#goScan'); const v = await seenFaces(p, s);
    for (let i = 0; i < 6; i++) { // mặt trắng và vàng bị cầm lệch 90 độ
      const face = L.rotFace9([...v[i]], i === 4 ? 1 : i === 5 ? 3 : 0).join('');
      const jpg = Buffer.from(await p.evaluate(shotFn, { face, w: 900, h: 1200, k: 1, warm: 0.3 }), 'base64');
      await p.setInputFiles('#file', { name: i + '.jpg', mimeType: 'image/jpeg', buffer: jpg }); await p.waitForFunction(() => cam.photo); await p.evaluate(() => { $('zoom').value = 0.75; $('zoom').oninput({ target: $('zoom') }); });
      await p.click('#shoot'); await p.waitForTimeout(60);
    }
    const got = await scanned(p); console.log('ảnh chụp, 2 mặt cầm lệch chiều:', got === s ? 'ĐÚNG' : 'SAI', '|', await p.textContent('#say'));
    await p.click('#solve'); await p.waitForFunction(() => sol.faces); await p.click('#svGo');
    // đi hết lời giải người mới bằng nút lớn, chạy nhanh
    await p.evaluate(() => { store.rate = 6; }); const n = await p.evaluate(() => sol.tasks.length); let stops = 0; const hold = async () => { while (await p.evaluate(() => !!sp.tilt)) { await p.waitForFunction(() => !sp.tilt || sp.tilt.ready); await p.evaluate(() => sp.held()); } };
    for (let k = 0; k < n; k++) { await hold(); await p.evaluate(() => sp.go(task().b)); await hold(); const ok = await p.evaluate(() => sp.i === task().b && $('svGo').textContent); if (await p.evaluate(() => sp.i >= sp.moves.length)) break; if (k < n - 1) { if (ok !== 'Việc tiếp theo') console.log('nút sai ở việc', k, ok); await p.click('#svGo'); stops += await p.evaluate(() => sp.i === task().a) ? 1 : 0; } }
    console.log('người mới:', n, 'việc,', stops, 'lần sang việc đúng chỗ, giải xong:', await p.evaluate(() => isSolved(sp.states[sp.i]) && sp.i === sp.moves.length));
    await p.evaluate(() => goTask(3)); await hold(); await p.click('#svPlay'); await p.waitForFunction(() => !sp.playing && sp.i === task().b, null, { timeout: 15000 }); console.log('phát một việc rồi tự dừng: đúng');
    const get = async (sel) => { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 50000 }), p.click(sel)]); await dl.saveAs(`${out}/${dl.suggestedFilename()}`); return dl.suggestedFilename() + ' ' + fs.statSync(`${out}/${dl.suggestedFilename()}`).size; };
    await p.click('#allPics summary'); console.log(await get('#sheet')); await p.evaluate(() => sp.go(0)); await p.click('#v-solve .mode button:nth-child(2)'); await p.waitForFunction(() => sol.short && !sol.searching, null, { timeout: 20000 });
    console.log('chuyên gia:', await p.innerText('#proN'), '|', await p.innerText('#proS'), '| giải xong:', await p.evaluate(() => isSolved(applyAlg(sol.cube, sol.short)))); await p.click('#allPics summary'); console.log(await get('#sheet')); console.log(await get('#zip'));
    await p.click('#cfopBox summary'); await p.waitForFunction(() => sol.cfop); await p.waitForTimeout(100); console.log('cfop:', (await p.innerText('#cfopA')).split('\n').length, 'dòng');
    await p.reload(); await p.waitForFunction(() => sol.short || sol.faces, null, { timeout: 15000 }); console.log('tải lại trang vẫn giữ khối:', await p.evaluate((s) => sol.cube === s, s)); await b.close();
  }
  if (part === 'pwa') {
    const root = path.join(__dirname, '../dist/cai-dat'), T = { html: 'text/html', js: 'text/javascript', png: 'image/png', webmanifest: 'application/manifest+json' };
    const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] }); r.end(fs.readFileSync(f)); }).listen(8123);
    const b = await launch(), x = await b.newContext(), p = await x.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8123/'); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(500); srv.close(); srv.closeAllConnections(); await x.setOffline(true);
    await p.reload(); console.log('mở lại khi mất mạng:', await p.title(), '|', await p.isVisible('#goScan')); await b.close();
  }
  if (part === 'timer') {
    const b = await launch(), p = await b.newPage({ viewport: { width: 1180, height: 780 } }); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(page0 + '#luyen');
    for (let i = 0; i < 5; i++) { await p.waitForTimeout(450); await p.keyboard.down('Space'); await p.waitForTimeout(80); await p.keyboard.up('Space'); await p.waitForTimeout(300 + i * 40); await p.keyboard.down('Space'); await p.keyboard.up('Space'); }
    console.log('đồng hồ:', (await p.innerText('#stats')).replace(/\n+/g, ' ')); await p.click('#prTabs button:nth-child(2)'); await p.click('#drill .btn'); console.log('nhận dạng:', (await p.innerText('#drill')).replace(/\n+/g, ' | '));
    await p.goto(page0 + '#hoc-ki-hieu'); await p.click('.keys button:nth-of-type(1)'); await p.waitForTimeout(1200); await p.click('.keys button:nth-of-type(4)'); await p.waitForTimeout(1200); console.log('kí hiệu U rồi R:', await p.evaluate(() => lp.states[lp.i] === applyAlg(BASE, 'U R')));
    await p.goto(page0 + '#mau'); await p.evaluate(() => { $('scrBox').hidden = false; }); await p.fill('#scr', "R U R' U'"); await p.click('#scrGo'); console.log('nhập công thức:', await p.evaluate(() => netState() === applyAlg(SOLVED, "R U R' U'"))); 
    await p.click('#net button:nth-child(1)'); await p.click('#pal button:nth-child(2)'); await p.click('#net button:nth-child(1)'); console.log('báo lỗi:', await p.innerText('#say'), '| nút giải bị khóa:', await p.isDisabled('#solve')); await b.close();
  }
  if (errs.length) { console.log('LỖI', errs); process.exitCode = 1; }
})();
