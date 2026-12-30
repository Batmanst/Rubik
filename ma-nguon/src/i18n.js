/* Song ngữ. Câu tiếng Việt trong mã nguồn chính là khoá, bản tiếng Anh nằm ở EN (en.js).
   tr('câu') cho câu cố định; tt`câu ${giá trị}` cho câu có chỗ điền, khoá là "câu {0}".
   Trong bản dịch, {0^} viết hoa chữ đầu, {0|turn|turns} chọn chữ theo số ít hay số nhiều. */
let LANG = 'vi';
const MISSING = new Set(); // câu chưa có bản dịch, bài thử đọc danh sách này
const tr = (s) => { if (LANG === 'vi' || !s) return s; const k = s.trim(), e = EN[k]; if (e === undefined) { if (/[À-ỹĐđ]/.test(k)) MISSING.add(k); return s; } return s.replace(k, () => e); };
const fill = (s, v) => s.replace(/\{(\d+)\|([^|{}]*(?:\{\d+\}[^|{}]*)?)\|([^|{}]*(?:\{\d+\}[^|{}]*)?)\}/g, (_, i, one, many) => (+v[i] === 1 ? one : many)).replace(/\{(\d+)(\^?)\}/g, (_, i, up) => { const x = String(v[i]); return up ? x[0].toUpperCase() + x.slice(1) : x; });
const tt = (parts, ...v) => fill(tr(parts.reduce((a, p, i) => `${a}{${i - 1}}${p}`)), v);
