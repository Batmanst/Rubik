// node build.js : ghép src/ thành một tệp chạy offline (dist/giai-rubik.html) và một bản cài được lên điện thoại (dist/cai-dat/).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const at = (...p) => path.join(__dirname, ...p), read = (f) => fs.readFileSync(at('src', f), 'utf8');
const RANGE = { latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD', vietnamese: 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB' };
let font = '';
for (const w of [400, 600, 800]) for (const s of ['vietnamese', 'latin']) font += `@font-face{font-family:"Be Vietnam Pro";font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(at('fonts', `be-vietnam-pro-${s}-${w}-normal.woff2`)).toString('base64')}) format("woff2");unicode-range:${RANGE[s]}}\n`;
const lib = ['i18n.js', 'en.js', 'cube.js', 'twophase.js', 'algs.js', 'human.js', 'wish.js', 'jobs.js'].map(read).join('\n');
const app = ['render.js', 'scan.js', 'lessons.js', 'app.js'].map(read).join('\n');
const page = (head, tail) => read('index.html').replace('/*FONT*/', () => font).replace('/*CSS*/', () => read('style.css')).replace('/*LIB*/', () => lib).replace('/*APP*/', () => app + tail).replace('<!--HEAD-->\n', () => head);
fs.mkdirSync(at('dist', 'cai-dat'), { recursive: true });
fs.writeFileSync(at('dist', 'giai-rubik.html'), page('', ''));
const html = page('<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icon-192.png">\n<link rel="apple-touch-icon" href="icon-192.png">\n', `
if ('serviceWorker' in navigator) { // có bản mới thì tự mở lại khi còn ở trang đầu, đang dùng dở thì chỉ nhắc
  const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js');
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { if (performance.now() < 20000 && !$('v-home').hidden) location.reload(); else toast(tr('Đã có bản mới. Tải lại trang để dùng.')); } });
}
`);
fs.writeFileSync(at('dist', 'cai-dat', 'index.html'), html);
fs.writeFileSync(at('dist', 'cai-dat', 'manifest.webmanifest'), JSON.stringify({ name: 'Giải Rubik', short_name: 'Giải Rubik', lang: 'vi', start_url: './', scope: './', display: 'standalone', background_color: '#1550d8', theme_color: '#1550d8', icons: [192, 512].map((n) => ({ src: `icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any maskable' })) }, null, 2));
const ver = crypto.createHash('sha1').update(html).digest('hex').slice(0, 10);
fs.writeFileSync(at('dist', 'cai-dat', 'sw.js'), `// Lưu toàn bộ ứng dụng vào máy ở lần mở đầu tiên, sau đó chạy không cần mạng.
const CACHE = 'giai-rubik-${ver}';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('giai-rubik-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { if (e.request.method === 'GET') e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request))); });
`);
console.log('dist/giai-rubik.html', Math.round(fs.statSync(at('dist', 'giai-rubik.html')).size / 1024) + ' KB');
