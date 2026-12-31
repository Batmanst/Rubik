/* ====================================================================
   Kèm 1-1: chơi cùng chuyên gia
   read (đọc sáu mặt, chọn mặt bắt đầu) -> plan (nhận định, hướng giải) -> play (từng mục tiêu nhỏ) -> done (nhận xét).
   Người chơi tự xoay trước: vuốt một lớp trên khối 3D. Bí thì bấm bóng đèn, mỗi lần bấm mở thêm một nấc, tối đa bốn nấc.
   Mỗi mục tiêu ghi lại nấc đã mở, số lần xoay, số lần nhầm và thời gian; cuối ván chấm từng kỹ năng từ những số đó.
   ==================================================================== */
const cp = buildStage($('coachStage'), 'kc', view3d, false); cp.live = true;
/* goal: mục tiêu đang làm (Coach.goal), kèm at là bước bắt đầu mục tiêu và base là bước bắt đầu kế hoạch. rec: sổ ghi của mục tiêu đang làm.
   lead: đang cầm tay chỉ việc, q là những bước còn lại. virtual: khối chỉ có trên màn hình. drill: đang tập riêng một chặng. */
const coach = { cube: null, phase: 'read', start: '', faces: null, goal: null, rec: null, lead: null, look: 0, log: [], drill: null, virtual: false, sync: false, say: '', lang: '', clock: 0 };
const SKILLS = {
  read: ['Đọc sáu mặt', 'cau-tao', 'Trước khi xoay, tập đếm số cạnh đúng của từng mặt. Cạnh chỉ đúng khi màu bên hông cũng khớp tâm mặt bên.'],
  cross: ['Chữ thập đáy', 'chu-thap-trang', 'Tập nhìn trước: tìm cạnh, đoán nó cần mấy lần xoay để về đáy, rồi mới động tay.'],
  corners: ['Góc tầng một', 'goc-trang', 'Tập nhận ra ba thế của góc: ô màu đáy nhìn sang bên, nhìn về bạn, hoặc ngửa lên. Mỗi thế có một cách thả riêng.'],
  middle: ['Tầng giữa', 'tang-giua', 'Tập khớp màu bên hông với tâm trước, rồi mới quyết định đẩy cạnh sang phải hay sang trái.'],
  ycross: ['Chữ thập trên', 'chu-thap-vang', 'Tập nhận ra chấm, chữ L và vạch thẳng, và cầm đúng hướng trước khi làm công thức.'],
  yedges: ['Khớp cạnh trên', 'canh-vang', 'Tập xoay thử tầng trên để tìm hai cạnh cùng khớp tâm, rồi cầm hai cạnh đó ở phía sau và bên phải.'],
  ycorners: ['Đặt góc trên', 'goc-vang', 'Tập tìm góc đã đủ ba màu của ba mặt quanh nó, và giữ góc đó ở phía trước, bên phải.'],
  ytwist: ['Xoay góc trên', 'xoay-goc', 'Tập làm trọn bốn bước hai lần rồi mới xoay tầng trên. Không xoay cả khối giữa chừng.'],
};
const MARK = ['Cần rèn', 'Gần đạt', 'Đạt'], LEVEL = ['', 'Sơ lược', 'Sâu hơn', 'Chi tiết', 'Cầm tay chỉ việc'];
const OPP = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' }, cs = () => cp.states[cp.i];

/* ---------- Bóng đèn ---------- */
const bulb = el('button', { className: 'bulb', id: 'kcBulb', innerHTML: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="glass" d="M8.600 15.200A6.300 6.300 0 1 1 15.400 15.200c-.7.6-.9 1.200-.9 1.900h-5c0-.7-.2-1.300-.9-1.900z"/><path d="M9.800 20h4.400"/></svg><span><i></i><i></i><i></i><i></i></span>', onclick: () => openHint() });
$('kcNext').before(bulb);
const levelNow = () => (coach.phase === 'read' ? coach.level || 0 : coach.rec?.level || 0);
function openHint() {
  const l = levelNow(); if (l > 3 || cp.tilt || !['read', 'play'].includes(coach.phase) || (coach.phase === 'read' && !coach.faces)) return;
  if (coach.phase === 'read') coach.level = l + 1; else { freshen(l); coach.rec.level = l + 1; if (l === 3) takeLead(); }
  coach.look = l + 1; coach.say = ''; navigator.vibrate?.(8); saveCoach(); drawCoach(); cp.land();
  requestAnimationFrame(() => $('kHint').scrollIntoView({ block: 'nearest', behavior: CALM ? 'auto' : 'smooth' }));
}

/* ---------- Mở, lưu và mở lại một ván ---------- */
function openCoach(state) {
  if (coach.phase === 'play' && !coach.drill && coach.goal && upright(cs()) === state) return go('kem');
  Object.assign(coach, { cube: state, phase: 'read', start: '', faces: null, goal: null, rec: null, lead: null, look: 0, level: 0, log: [], drill: null, say: '' }); saveCoach(); go('kem');
}
function saveCoach() {
  if (coach.drill) return; const { cube, phase, start, level, log, virtual, goal: g, rec } = coach;
  store.coach = { cube: phase === 'play' ? upright(cs()) : phase === 'done' ? SOLVED : cube, phase, start, level, log, virtual, ...(phase === 'play' && g ? { base: cp.states[g.base], moves: cp.moves.slice(g.base, cp.i), at: g.at - g.base, step: g.step || 0, rec } : { read: cube }) }; save();
}
function wakeCoach() {
  const w = store.coach; if (!w?.cube || w.phase === 'done') return false;
  Object.assign(coach, { cube: w.cube, phase: w.phase, start: w.start, level: w.level || 0, look: w.level || 0, log: w.log || [], virtual: !!w.virtual, faces: null, drill: null, lead: null, say: '' });
  if (w.phase !== 'play') return true;
  cp.guard = !w.virtual; cp.load(w.base, w.moves, { idx: w.moves.length }); coach.rec = w.rec; coach.look = w.rec.level; coach.goal = { base: 0, at: w.at, step: w.step }; remake(); if (coach.rec.level > 3) takeLead(); return true;
}
/* Dựng lại mục tiêu từ trạng thái gốc: dùng khi mở lại trang và khi đổi ngôn ngữ. */
function remake() {
  const { base, at, step = 0 } = coach.goal; let g = Coach.goal(cp.states[base], COLOR, coach.start); for (let k = 0; k < step; k++) g = Coach.nextTwist(g);
  coach.goal = { ...g, base, at }; coach.lang = LANG;
}
function drawCoach() {
  cp.guard = !coach.virtual && !coach.drill; cp.loose = () => coach.phase !== 'play';
  const ph = coach.phase, play = ph === 'play'; if (play && coach.lang !== LANG) { remake(); coach.say = ''; }
  $('v-coach').dataset.phase = ph; $('kMode').hidden = play || ph === 'done'; $('kRail').hidden = $('kEye').hidden = !play; $('kBody').hidden = play;
  if (ph !== 'done') $('title').textContent = coach.drill ? tt`Tập riêng` : tr(TITLE.kem); $('kP').hidden = false; cp.needGhost = () => ph === 'play' && coach.ghost;
  ({ read: drawRead, plan: drawPlan, play: drawPlay, done: drawDone })[ph](); $('kSay').hidden = !coach.say; $('kSay').textContent = coach.say; drawHint(); lamp();
}
const lamp = () => { const l = levelNow(); bulb.dataset.n = l; bulb.disabled = l > 3 || !!cp.tilt; bulb.setAttribute('aria-label', l > 3 ? tt`Đã mở đủ bốn nấc gợi ý` : tt`Mở gợi ý nấc ${l + 1} trên 4`); bulb.title = bulb.getAttribute('aria-label'); };
/* Thẻ gợi ý: nấc mới thay chỗ nấc cũ, bấm số để xem lại nấc đã mở. */
function drawHint() {
  const l = levelNow(), on = l > 0 && (coach.phase === 'read' || coach.phase === 'play'), k = Math.min(coach.look || l, l); $('kHint').hidden = !on; if (!on) return;
  $('kHintT').textContent = tr(LEVEL[k]); $('kHintN').replaceChildren(...[1, 2, 3, 4].map((n) => { const b = el('button', { textContent: n, disabled: n > l, onclick: () => { coach.look = n; drawHint(); } }); b.setAttribute('aria-pressed', n === k); b.setAttribute('aria-label', tt`Nấc ${n}: ${tr(LEVEL[n])}`); return b; }));
  $('kHintB').replaceChildren(...(coach.phase === 'read' ? readHint(k) : playHint(k)).filter(Boolean));
}
const say = (t, cls = '') => txt('p', t, cls);

/* ---------- 1. Đọc sáu mặt ---------- */
const kFace = (f) => coach.faces.find((x) => x.face === f);
async function drawRead() {
  const { cube } = coach, done = isSolved(cube);
  $('kT').textContent = done ? tt`Khối này đã giải xong.` : coach.faces ? tt`Bạn thấy nên bắt đầu từ mặt nào?` : tt`Đang xem sáu mặt…`;
  $('kP').textContent = done ? tt`Hãy xáo khối rồi quét lại, mình chơi cùng bạn từ đầu.` : coach.faces ? tt`Ô tâm không bao giờ đổi chỗ, nên tên của mỗi mặt là màu tâm. Hãy chọn mặt đã gần xong nhất.` : '';
  cp.load(coach.start ? applyAlg(cube, FACE_FRONT[coach.start]) : cube, []); cp.idleText = coach.start ? tt`Mặt ${COLOR[coach.start]} đang ở phía trước` : tt`Kéo khối để xem đủ sáu mặt`;
  if (done) { $('kBody').replaceChildren(); cp.dock('ask', [tt`Quét khối khác`, newScan], [tt`Thử một khối ngẫu nhiên`, () => openCube(randomState(), true)]); return cp.ui(''); }
  const l = coach.level;
  $('kBody').replaceChildren(el('div', { className: 'faces' }, ...FACES.split('').map((k, i) => {
    const pic = el('i'), x = coach.faces && kFace(k), b = el('button', { className: 'face', disabled: !x, onclick: () => { coach.start = k; saveCoach(); drawCoach(); } }, pic, txt('span', cap(COLOR[k])));
    for (let j = 0; j < 9; j++) { const u = el('u'); u.style.background = PAINT[cube[i * 9 + j]]; pic.append(u); }
    if (l > 2 && x) b.append(txt('small', tt`${x.edges + x.corners} viên đúng`), txt('small', tt`chữ thập: ${x.cross} lần`)); if (l > 3 && k === coach.best) b.append(txt('em', tt`Nên chọn`));
    b.setAttribute('aria-pressed', k === coach.start); return b;
  })));
  cp.dock(coach.faces ? 'ask lamp' : '', [coach.start ? tt`Bắt đầu từ mặt ${COLOR[coach.start]}` : tt`Chọn một mặt`, pickStart]); $('kcGo').disabled = !coach.start; cp.ui('');
  if (coach.faces) return;
  const faces = await ask('analyze', { state: cube, names: COLOR }); if (coach.cube !== cube || coach.faces) return;
  coach.faces = faces; coach.best = faces.reduce((a, b) => (b.moves < a.moves ? b : a)).face; if (['read', 'plan'].includes(coach.phase) && !$('v-coach').hidden) drawCoach();
}
function readHint(k) {
  if (!coach.faces) return []; const b = kFace(coach.best);
  return [
    () => [say(tt`Chỉ cần nhìn bốn ô cạnh của mỗi mặt, bỏ qua các góc. Mặt nào có nhiều ô cạnh trùng màu tâm thì dễ làm chữ thập hơn.`)],
    () => [say(tt`Một cạnh chỉ thật sự đúng khi màu bên hông cũng khớp tâm mặt bên. Kéo khối để nhìn màu bên hông của từng cạnh.`)],
    () => [say(tt`Dưới mỗi mặt là số viên đã đúng chỗ và số lần xoay để xong chữ thập. Chữ thập luôn làm trước, nên hãy chọn mặt cần ít lần mà có sẵn nhiều viên.`)],
    () => [say(tt`Nên chọn mặt ${COLOR[b.face]}: ${factsOf(b)}. Tính cả ba tầng thì khoảng ${b.moves} lần xoay, ít nhất trong sáu mặt.`)],
  ][k - 1]();
}
const factsOf = (x) => [x.edges + x.corners ? tt`đã có sẵn ${x.edges + x.corners} viên đúng chỗ` : '', x.cross ? tt`chữ thập cần ${x.cross} lần xoay` : tt`chữ thập đã xong`].filter(Boolean).join(', ');
/* Người chơi chỉ nhìn được chữ thập và các góc, không tính nổi cả ba tầng. Chọn hợp lý theo những gì nhìn thấy thì không tính là nhầm. */
const byEye = (x) => x.cross + 6 * (4 - x.corners);
const fairPick = () => { const me = kFace(coach.start); return me.moves - kFace(coach.best).moves <= 10 || byEye(me) <= Math.min(...coach.faces.map(byEye)) + 2; };
function pickStart() {
  coach.log = [{ id: 'read', level: coach.level, slips: fairPick() ? 0 : 1, turns: 0, par: 0, secs: 0 }]; coach.phase = 'plan'; coach.look = 0; saveCoach(); drawCoach(); toTop();
}

/* ---------- 2. Nhận định và hướng giải ---------- */
function drawPlan() {
  if (!coach.faces) { $('kT').textContent = tt`Đang xem sáu mặt…`; $('kP').textContent = ''; $('kBody').replaceChildren(); return drawRead(); }
  const me = kFace(coach.start), best = kFace(coach.best), more = me.moves - best.moves, sum = (...ids) => me.stages.filter((s) => ids.includes(s.id)).reduce((t, s) => t + turnsOf(s.groups.flatMap((g) => g.moves)), 0);
  $('kT').textContent = !more ? tt`Chọn chuẩn rồi.` : fairPick() ? tt`Chọn ổn đấy.` : tt`Mặt này làm được, nhưng hơi xa.`;
  $('kP').textContent = tt`Mặt ${COLOR[me.face]}: ${factsOf(me)}.` + (more <= 10 ? '' : ' ' + (fairPick() ? tt`Nhìn bằng mắt thì chọn vậy là hợp lý. Tính kỹ cả ba tầng thì mặt ${COLOR[best.face]} ngắn hơn khoảng ${more} lần xoay.` : tt`Mặt ${COLOR[best.face]} gần hơn khoảng ${more} lần xoay: ${factsOf(best)}.`));
  const row = (a, n, c) => el('li', {}, txt('b', a), txt('strong', n ? tt`Khoảng ${n} lần xoay` : tt`Đã xong sẵn`), txt('span', c)), D = COLOR[me.face], U = COLOR[OPP[me.face]];
  const how = el('details', { open: store.games.length < 2 }, txt('summary', tt`Cách chơi`), el('div', { className: 'tips' }, ...[
    coach.virtual ? [tt`Bạn xoay trước.`, tt`Vuốt một lớp trên khối 3D để xoay lớp đó.`] : [tt`Bạn xoay trước.`, tt`Xoay khối thật, rồi vuốt đúng lớp đó trên khối 3D để mình theo kịp.`],
    [tt`Muốn đổi cách cầm.`, tt`Kéo ngang ở phía ngoài khối 3D.`],
    [tt`Bí thì bấm bóng đèn.`, tt`Mỗi lần bấm mở thêm một nấc: sơ lược, sâu hơn, chi tiết, rồi cầm tay chỉ việc. Càng ít nấc càng giỏi.`],
    matchMedia('(hover:hover)').matches && [tt`Dùng bàn phím cũng được.`, tt`Bấm U, D, R, L, F, B để xoay, giữ Shift để xoay ngược, H để mở gợi ý.`],
  ].filter(Boolean).map((x) => el('p', {}, txt('b', x[0]), ' ' + x[1]))));
  $('kBody').replaceChildren(txt('h3', tt`Hướng giải: xây từ dưới lên, ba tầng`), el('ol', { className: 'route' },
    row(tt`Tầng một`, sum('cross', 'corners'), tt`Chữ thập ${D} ở đáy, rồi bốn góc ${D}.`), row(tt`Tầng giữa`, sum('middle'), tt`Bốn cạnh không có màu ${U}.`),
    row(tt`Tầng trên`, sum('ycross', 'yedges', 'ycorners', 'ytwist'), tt`Chữ thập ${U}, khớp cạnh, đặt góc, cuối cùng xoay góc.`)), how);
  cp.load(applyAlg(coach.cube, FACE_FRONT[coach.start]), []); cp.idleText = tt`Mặt ${COLOR[coach.start]} đang ở phía trước`;
  cp.dock('ask', [tt`Vào giải`, startPlay], more > 10 ? [tt`Đổi sang mặt ${COLOR[coach.best]}`, () => { coach.start = coach.best; saveCoach(); drawCoach(); toTop(); }] : null); $('kcGo').disabled = false; cp.ui('');
}
function startPlay() {
  Object.assign(coach, { phase: 'play', goal: null, lead: null }); cp.guard = !coach.virtual; cp.advice = null; cp.load(applyAlg(coach.cube, Human.TO_BOTTOM[coach.start]), []); coach.say = ''; aim(); drawCoach(); cp.land(); toTop();
}
/* Đặt mục tiêu mới từ trạng thái ở bước i. */
function aim(i = cp.i, keep) {
  const g = Coach.goal(cp.states[i], COLOR, coach.start); coach.lead = null; cp.advice = null; if (!g) return false;
  coach.goal = { ...g, base: i, at: i }; coach.lang = LANG; if (!keep) { coach.rec = { level: 0, turns: 0, slips: 0, secs: 0 }; coach.look = 0; } coach.clock = performance.now(); saveCoach(); return true;
}

/* ---------- 3. Giải cùng nhau ---------- */
const lost = () => { const g = coach.goal; return !coach.lead && Fix.layers(cp.moves.slice(g.at, cp.i)) > Math.max(g.par * 2 + 4, 10) && !Coach.intact(g, cs(), coach.start); };
function goalText(g) {
  const D = COLOR[coach.start], U = COLOR[OPP[coach.start]];
  return {
    cross: () => tt`Đưa thêm một cạnh ${D} về đáy.`, corners: () => (g.task.goal ? tt`Đặt thêm một góc ${D} vào tầng một.` : tt`Lấy một góc ${D} đang kẹt ra.`), middle: () => (g.task.goal ? tt`Đưa thêm một cạnh vào tầng giữa.` : tt`Lấy một cạnh đang kẹt ra.`),
    ycross: () => (g.got ? tt`Hoàn thành chữ thập ${U}.` : tt`Lật cho hai cạnh ${U} ngửa lên.`), yedges: () => (g.u ? tt`Khớp cả bốn cạnh ${U} với tâm bên hông.` : tt`Tạo ra hai cạnh ${U} kề nhau cùng khớp tâm.`),
    ycorners: () => (g.got ? tt`Đưa cả bốn góc ${U} về chỗ.` : tt`Đưa một góc ${U} về đúng chỗ.`), ytwist: () => (g.task.piece ? tt`Xoay cho góc ${nameOf(g.task.piece)} ngửa ô ${U} lên.` : tt`Xoay tầng trên cho khớp là xong khối.`),
  }[g.id]();
}
const nameOf = (piece) => [...piece].map((c) => COLOR[c]).join('\u00a0– ');
function drawPlay() {
  const g = coach.goal, n = Coach.STAGES.indexOf(g.id), first = !coach.log.some((x) => x.id === g.id);
  $('kRail').replaceChildren(...Coach.STAGES.map((_, i) => { const b = el('i'); b.className = i < n ? 'past' : i === n ? 'on' : ''; return b; }));
  $('kStage').textContent = g.stage.title; $('kCount').textContent = n < 3 ? tt`Đã xong ${g.got}/4` : tt`Chặng ${n + 1}/7`;
  $('kT').textContent = goalText(g); $('kP').textContent = first ? g.stage.about : ''; $('kP').hidden = !first || coach.rec.level > 0;
  follow4(); tellNow();
}
/* Gợi ý theo nấc cho mục tiêu đang làm. */
function playHint(k) {
  const g = coach.goal, t = g.task, s = cs(), name = t.piece && nameOf(t.piece), out = [];
  const L1 = {
    cross: () => tt`Làm cạnh ${name} trước. Tìm nó trên khối, rồi nghĩ cách đưa nó về cạnh tâm ${COLOR[t.piece[1]]}.`,
    corners: () => (t.goal ? tt`Làm góc ${name} trước. Cho nó đứng ngay phía trên chỗ của nó, rồi thả xuống.` : tt`Tầng trên không còn góc nào dùng được. Đẩy một góc đang nằm sai ở dưới lên trước.`),
    middle: () => (t.goal ? tt`Làm cạnh ${name} trước. Cho ô bên hông khớp màu với tâm, rồi đẩy cạnh vào khe.` : tt`Tầng trên không còn cạnh nào dùng được. Đẩy một cạnh đang nằm sai ở tầng giữa lên trước.`),
    ycross: () => tt`Chỉ nhìn các cạnh ngửa lên ở mặt trên. Chúng tạo thành hình gì: một chấm, chữ L hay vạch thẳng?`,
    yedges: () => tt`Xoay thử tầng trên và đếm số cạnh khớp tâm. Tìm lúc có hai cạnh khớp cùng lúc: chúng kề nhau hay đối diện nhau?`,
    ycorners: () => tt`Tìm góc đã có đủ ba màu của ba mặt quanh nó. Chưa đúng chiều cũng không sao.`,
    ytwist: () => (t.piece ? tt`Đưa góc cần xoay về phía trước, bên phải, rồi xoay nó tại chỗ. Tầng dưới sẽ tạm rối, đừng lo.` : tt`Mọi góc đã đúng chiều. Chỉ còn tầng trên lệch so với tâm.`),
  };
  if (k === 1) out.push(say(L1[g.id]()));
  if (k === 2) {
    if (t.piece && 'cross corners middle'.includes(g.id)) {
      const { at, home } = trace(s, t.piece); out.push(say(!t.goal ? tt`Viên khung hồng đang kẹt ở ${placeOf(at)}.` : at === home ? tt`Viên khung hồng đang ở đúng chỗ nhưng ngược màu.` : tt`Viên khung hồng đang ở ${placeOf(at)}. Chỗ của nó là chấm trắng, ở ${placeOf(home)}.`));
      if (t.goal) out.push(say(g.id === 'cross' ? tt`Tìm một lớp chứa cả viên hồng lẫn chấm trắng.` : g.id === 'corners' ? tt`Xoay tầng trên để đưa hai chỗ thẳng cột với nhau, rồi xem ô ${COLOR[coach.start]} của góc nhìn về đâu.` : tt`Ô bên hông của viên hồng phải trùng màu với tâm ngay dưới nó, trước khi đẩy sang khe.`));
    } else out.push(say(t.title ? t.title + '. ' + t.see : t.see));
  }
  if (k > 2 && g.swap) out.push(say(tt`Từ chỗ đang đứng, làm viên ${name} dễ hơn. Mình đổi sang viên này nhé.`));
  if (k === 3) {
    const turn = Wish.hold(s, cp.states[g.at]), parts = t.parts.filter((p) => p.note); if (t.why) out.push(say(t.why));
    out.push(el('ol', {}, ...(turn && !coach.lead ? [txt('li', tt`Cầm khối với mặt ${COLOR[cp.states[g.at][22]]} ở phía trước.`)] : []), ...parts.map((p) => el('li', {}, p.note, ...(p.moves.some(isRotation) || (p.moves.length < 2 && p.moves[0][0] === 'U') ? [] : [' ', txt('b', p.moves.join(' '))])))));
    if (!coach.lead && !Coach.intact(g, s, coach.start)) out.push(say(tt`Các bước này tính từ lúc bắt đầu mục tiêu, còn khối đang ở giữa chừng.`));
  }
  if (k === 4) {
    const q = coach.lead?.q || [], parts = t.parts.filter((p) => p.moves.length); let left = q.length, j = parts.length; for (let sum = 0; j > 0 && sum < left; ) sum += parts[--j].moves.length;
    const over = left > parts.reduce((x, p) => x + p.moves.length, 0), odd = coach.lead?.oops;
    out.push(say(coach.busy ? tt`Đang tìm…` : odd ? tt`Lần vừa rồi khác mũi tên. Không sao, mũi tên mới sẽ gỡ lại.` : over ? tt`Trước hết gỡ những lần xoay vừa rồi, rồi làm lại từ đầu mục tiêu.` : parts[j]?.note || tt`Làm theo từng mũi tên.`));
    const n = Fix.layers(q); if (n) out.push(say(tt`Còn ${n} lần xoay.`, 'dim'));
  }
  return out;
}
/* Mũi tên trên khối và dòng chữ dưới khối theo bước đang được dẫn. */
function follow4() { const m = coach.lead?.q[0]; cp.advice = m && !isRotation(m) ? m : null; }
function tellNow() {
  if (coach.phase !== 'play') return; const { goal: g, lead } = coach, n = Fix.layers(cp.moves.slice(g.at, cp.i)), far = lost(), no = coach.log.length - (coach.drill ? 0 : 1);
  cp.dock(lead ? 'play lead' : 'play', lead?.q.length ? [tt`Đã xoay`, () => lead.q.length && twist(lead.q[0])] : null, far || (!lead && n && (n > 5 || coach.rec.level === 3) && !Coach.intact(g, cs(), coach.start)) ? [tt`Dẫn mình về đầu mục tiêu`, leadHome] : null);
  if (!cp.tilt) $('kcGo').disabled = !!coach.busy;
  const start = coach.virtual || coach.drill ? tt`Vuốt một lớp trên khối để xoay.` : tt`Xoay khối thật, rồi vuốt lớp đó trên hình.`;
  if (lead) cp.ui(lead.home ? tt`Đang về đầu mục tiêu, còn ${Fix.layers(lead.q)} lần xoay` : tt`Xoay xong thì bấm Đã xoay`, cp.advice ? '' : coach.busy ? tt`Đang tìm…` : ' ');
  else cp.ui(far ? tt`Đã xoay ${n} lần và phần đã xong đang rối. Về đầu mục tiêu sẽ dễ hơn.` : n ? tt`Đã xoay ${n} lần` : no < 1 ? start : no === 1 ? tt`Kéo ngang ở ngoài khối để đổi cách cầm.` : coach.virtual || coach.drill ? '' : tt`Khối thật giống hình này chứ?`, tt`Đến lượt bạn`);
  $('kcPrev').disabled = !n || !!cp.tilt || !!coach.busy; lamp();
}
/* Viên đang tìm hoặc chỗ đến nằm khuất thì hiện luôn các mặt khuất. Chỉ tính lại khi khối đứng yên để hình không phóng to thu nhỏ giữa lúc xoay. */
cp.hidden = () => false; cp.watch = [PINK, WHITE];
const seeAll = () => { if (cp.anim || cp.drag) return; const m = !coach.lead && !cp.tilt && cp.marks(cp.i); coach.ghost = !!m && Player.prototype.hidden.call({ view: VIEW, watch: cp.watch }, m); };
cp.onChange = () => { if (coach.phase !== 'play' || !coach.goal?.id) return; seeAll(); tellNow(); if (!cp.anim && levelNow() > 1) drawHint(); };
cp.marks = (k) => {
  if (coach.phase === 'read' || coach.phase === 'plan') {
    if (!coach.start || (coach.phase === 'read' && coach.level < 3)) return null;
    const n = Human.norm(cp.states[0]), ok = PIECES.filter((p) => p.some((i) => FACELETS[i].face === 'F') && p.every((i) => n[i] === FACELETS[i].face)).flat(); return (i) => (ok.includes(i) ? PINK : null);
  }
  const t = coach.phase === 'play' && coach.goal?.task; if (!t || !t.piece || coach.rec.level < 2 || coach.lead?.home) return null;
  const { at, home } = trace(cp.states[k], t.piece); return (i) => (at.includes(i) ? PINK : t.goal && home.includes(i) ? WHITE : null);
};

/* Đã xoay vài lần mà chưa làm rối gì thì tính lại cách làm từ chỗ đang đứng, để gợi ý khớp với khối trước mặt.
   Nấc 1 đã nói tên một viên thì nấc 2 không tự đổi sang viên khác; từ nấc 3 trở đi đổi thì có báo. */
function freshen(l) {
  const g = coach.goal; if (g.track || cp.i === g.at || coach.lead || !Coach.intact(g, cs(), coach.start)) return;
  const f = Coach.goal(cs(), COLOR, coach.start), same = f.task.piece === g.task.piece; if (l && !same && l < 2) return;
  coach.goal = { ...f, base: cp.i, at: cp.i, par: Math.max(g.par, f.par), swap: l > 1 && !same };
}
/* Đường về đầu mục tiêu: gỡ ngược từng lần xoay, dài quá thì tìm đường khác ngắn hơn. */
async function wayBack() {
  const a = cp.states[coach.goal.at], undo = simplify(invAlg(cp.moves.slice(coach.goal.at, cp.i))); if (Fix.layers(undo) <= 14) return undo;
  const from = cs(); coach.busy = true; drawCoach(); const r = await ask('path', { from, to: a }); coach.busy = false; const m = [...r.hold, ...r.moves];
  return cs() !== from || Fix.layers(m) >= Fix.layers(undo) ? undo : m;
}
/* Nấc 4: dẫn từng bước từ đúng chỗ người chơi đang đứng. */
async function takeLead() {
  const g = coach.goal, s0 = cp.states[g.at], hold = g.track ? parseAlg(Wish.hold(s0, g.track[g.step].from)) : [], plan = [...hold, ...g.moves], key = (coach.lead = { q: [] });
  const back = cp.i === g.at ? [] : await wayBack(); if (coach.lead !== key || coach.goal !== g) return;
  key.q = simplify([...back, ...plan]); settle(); drawCoach(); cp.land();
}
async function leadHome() {
  const g = coach.goal, key = (coach.lead = { q: [], home: true }); coach.rec.slips++; const q = await wayBack(); if (coach.lead !== key || coach.goal !== g) return;
  key.q = q; coach.say = ''; settle(); drawCoach(); cp.land();
}
/* Bước tiếp theo là xoay cả khối thì đổi hình ngay, trình phát sẽ dừng lại hỏi cách cầm; khối chỉ có trên màn hình thì tự xoay. */
function settle() {
  const { lead } = coach; if (!lead || cp.anim || coach.phase !== 'play') return; let any = false;
  while (lead.q.length && isRotation(lead.q[0])) { const m = lead.q.shift(); cp.push(m); any = true; if (!cp.guard) { follow4(); cp.step(1).then(settle); return; } cp.i++; }
  if (lead.home && !lead.q.length) { coach.lead = null; coach.say = tt`Khối đã về đầu mục tiêu. Bạn thử lại nhé.`; if (coach.rec.level > 3) coach.lead = { q: simplify([...(coach.goal.track ? parseAlg(Wish.hold(cs(), coach.goal.track[coach.goal.step].from)) : parseAlg(Wish.hold(cs(), cp.states[coach.goal.at]))), ...coach.goal.moves]) }; saveCoach(); drawCoach(); if (coach.lead) return settle(); }
  follow4(); if (any) { saveCoach(); cp.land(); } else { tellNow(); cp.hint(); }
}

/* Người chơi vừa xoay một lớp. */
function twist(m, from = 0, plain = false) {
  if (coach.phase !== 'play' || cp.tilt || coach.busy) return; if (cp.anim) cp.finish(); if (cp.tilt) return;
  cp.push(m); tally(m, cp.i + 1); cp.step(1, from, plain).then(settle); saveCoach();
}
const spent = () => { const now = performance.now(); coach.rec.secs += Math.min(120, (now - coach.clock) / 1000); coach.clock = now; };
function tally(m, i) {
  const { rec, lead, goal: g } = coach, s = cp.states[i]; rec.turns++; spent(); const had = !!coach.say; coach.say = '';
  if (lead) { const n = Fix.layers(lead.q); lead.oops = false; if (lead.q[0] === m) lead.q.shift(); else { lead.q = simplify([invMove(m), ...lead.q]); if (Fix.layers(lead.q) > n) { rec.slips++; lead.oops = true; } } follow4(); }
  if (Coach.reached(g, s, coach.start)) reach(i); else if (had) drawCoach();
}
/* Lùi một lần xoay lớp; nếu sau đó đã đổi cách cầm thì vẫn giữ cách cầm mới. */
function undo() {
  if (cp.anim) cp.finish(); if (cp.tilt || coach.busy) return; const g = coach.goal; let k = cp.i - 1; while (k >= g.at && isRotation(cp.moves[k])) k--; if (k < g.at) return;
  const rot = cp.moves.slice(k + 1, cp.i), end = cs(); if (rot.length) { const a = applyAlg(cp.states[k], rot), y = TURNS.find((m) => applyMove(a, m) === end); cp.moves = [...cp.moves.slice(0, k), ...rot, y]; for (let j = k; j < cp.moves.length; j++) cp.states[j + 1] = applyMove(cp.states[j], cp.moves[j]); }
  const y = cp.moves[cp.i - 1]; coach.rec.turns = Math.max(0, coach.rec.turns - 1); if (coach.lead) { coach.lead.q = simplify([y, ...coach.lead.q]); coach.lead.oops = false; follow4(); }
  cp.step(-1).then(() => { settle(); saveCoach(); });
}
$('kcPrev').onclick = undo;
const TURNS = [...'UDRLFBMES'].flatMap((f) => [f, f + "'", f + '2']), QUARTER = TURNS.filter((m) => !m.endsWith('2')).map((m) => ({ m, ...moveInfo(m) }));

/* Đạt một mục tiêu nhỏ: ghi sổ, nói một câu nhận xét, đặt mục tiêu kế tiếp. */
function reach(i) {
  const { rec, goal: g } = coach, s = cp.states[i], par = g.track && isSolved(s) ? g.track.slice(g.step).reduce((t, x) => t + Fix.layers(x.t.parts.flatMap((p) => p.moves)), 0) : g.par; coach.log.push({ id: g.id, level: rec.level, turns: rec.turns, par, slips: rec.slips, secs: Math.round(rec.secs) }); navigator.vibrate?.(30);
  let next = g.track && !isSolved(s) ? Coach.nextTwist(g) : null; const over = isSolved(s) || (coach.drill && !next && Coach.measure(s, coach.start).s > coach.drill.s), line = praise(rec, g);
  if (over) return finishGame(CALM ? 1 : 650);
  if (next) { coach.goal = { ...next, base: g.base, at: i }; coach.rec = { level: 0, turns: 0, slips: 0, secs: 0 }; coach.look = 0; coach.lead = null; cp.advice = null; coach.clock = performance.now(); } else aim(i);
  coach.say = (coach.goal.id !== g.id ? tt`Xong chặng ${g.stage.title}. ` : '') + line; drawCoach(); toTop();
}
function praise(rec, g) {
  const alg = g.moves.filter((m) => !isRotation(m)), plain = alg.length === g.moves.length, { level, turns } = rec;
  if (!level && turns <= g.par + 2) return tt`Rất gọn: ${turns} lần xoay, không cần gợi ý.`;
  if (level < 3 && turns > g.par + 4) return (level ? tt`Được rồi, sau ${turns} lần xoay.` : tt`Tự làm được rồi, sau ${turns} lần xoay.`) + ' ' + (plain && g.par < 9 ? tt`Cách ngắn hơn chỉ ${g.par} lần: ${alg.join(' ')}.` : tt`Cách ngắn hơn chỉ ${g.par} lần.`);
  return level < 3 ? tt`Tốt, chỉ cần tới nấc ${level}.` : tt`Được rồi. Mục tiêu sau thử dừng ở nấc ${level - 1} xem sao.`;
}

/* ---------- Điều khiển khối 3D bằng tay ----------
   Vuốt trên khối: xoay lớp dưới ngón tay. Kéo ngang ngoài khối: xoay cả khối từng phần tư vòng. Kéo dọc: ngó mặt trên, mặt dưới rồi khối tự về. */
{
  const cv = $('kcCv'); let g = null;
  const opts = () => ({ ...cp.view, zoom: cp.zoom * (cp.ghosted ? 0.72 : 0.94), ghost: cp.ghosted });
  /* Hướng vuốt ứng với bước xoay nào. */
  const aimLayer = (i, dx, dy) => {
    const f = FACELETS[i], { proj, cam: eye } = viewer(cv.clientWidth, cv.clientHeight, opts()), k = f.n.findIndex((v) => v), back = f.n[k] * eye[k] <= 1.5, c = f.pos.slice(); c[k] += f.n[k] * (back ? 2.2 : 0.5); const o = proj(c); let best = null;
    for (let a = 0; a < 3; a++) { if (a === k) continue; const e = c.slice(); e[a] += 1; const p = proj(e), v = [p[0] - o[0], p[1] - o[1]], len = Math.hypot(...v), dot = (v[0] * dx + v[1] * dy) / len; if (!best || Math.abs(dot) > Math.abs(best.dot)) best = { a, v: v.map((x) => x / len), len, dot }; }
    const d = [0, 0, 0]; d[best.a] = Math.sign(best.dot) || 1; const n = f.n, w = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]], ax = w.findIndex((v) => v);
    const m = QUARTER.find((x) => x.axis === ax && x.layers.length === 1 && x.layers[0] === f.pos[ax] && Math.sign(x.q) === w[ax]).m; return { m, back: invMove(m), v: best.v.map((x) => x * d[best.a]), span: best.len * 1.9 };
  };
  cv.addEventListener('pointerdown', (e) => {
    if (g || e.button) return; cv.setPointerCapture(e.pointerId); const r = cv.getBoundingClientRect(), play = coach.phase === 'play' && !cp.tilt && !coach.busy;
    g = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, play, hit: play ? hitCube(r.width, r.height, opts(), e.clientX - r.left, e.clientY - r.top) : -1, kind: '', t: 0, v: 0, at: e.timeStamp };
  });
  cv.addEventListener('pointermove', (e) => {
    if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.kind) { if (Math.hypot(dx, dy) < 8) return; if (g.hit >= 0) { if (cp.anim) cp.finish(); if (cp.tilt) return void (g = null); clearTimeout(cp.idle); cp.hinted = null; cp.rock = 0; Object.assign(g, aimLayer(g.hit, dx, dy)); g.kind = 'layer'; } else g.kind = 'view'; }
    if (g.kind === 'layer') { const t = Math.max(-1, Math.min(1, (dx * g.v[0] + dy * g.v[1]) / g.span)); g.speed = (t - g.t) / Math.max(1, e.timeStamp - g.at); g.t = t; g.at = e.timeStamp; cp.drag = { move: t < 0 ? g.back : g.m, t: Math.abs(t) }; }
    else { cp.view.yaw += (e.clientX - g.px) * 0.5; cp.view.pitch = Math.max(-80, Math.min(80, cp.view.pitch + (e.clientY - g.py) * 0.5)); g.px = e.clientX; g.py = e.clientY; }
    cp.draw();
  });
  const up = (e) => {
    if (!g) return; const x = g; g = null; if (e.type === 'pointercancel') { cp.drag = null; if (x.play) cp.face(); return cp.draw(); }
    if (!x.kind) { if (x.hit >= 0 && Math.hypot(e.clientX - x.x, e.clientY - x.y) < 8) toast(tt`Giữ rồi vuốt theo chiều muốn xoay.`); return; }
    if (x.kind === 'layer') {
      const { move, t } = cp.drag; cp.drag = null; if (t > 0.3 || (t > 0.07 && Math.abs(x.speed) > 0.0016 && Math.sign(x.speed) === Math.sign(x.t))) return twist(move, t, true);
      let k = t; const back = () => { k -= 0.06; if (cp.anim || g) return; cp.drag = k > 0 ? { move, t: k } : null; cp.draw(); if (k > 0) requestAnimationFrame(back); else cp.hint(); }; return back();
    }
    if (!x.play) return; const [y] = cp.off(), k = Math.abs(y) < 32 ? 0 : Math.sign(y) * Math.max(1, Math.round(Math.abs(y) / 90)); if (!k || coach.lead) return cp.face();
    holdTo(k);
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
/* Người chơi tự đổi cách cầm: k phần tư vòng, số dương là kéo sang phải. */
function holdTo(k) {
  if (cp.anim) cp.finish(); if (cp.tilt || coach.lead) return; cp.push(Math.abs(k) === 2 ? 'y2' : k > 0 ? "y'" : 'y'); cp.i++; if (cp.guard) grip = Fix.gripOf(cs()); cp.view.yaw -= 90 * k; cp.land(); cp.face(); saveCoach();
}
function coachKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return false; const k = e.key.toUpperCase();
  if (k === 'H') { openHint(); return true; } if (coach.phase !== 'play') return false;
  if ('UDRLFBMES'.includes(k) && k.length === 1) { twist(e.shiftKey ? invMove(k) : k); return true; }
  if (k === 'Y') { holdTo(e.shiftKey ? 1 : -1); return true; }
  if (k === 'BACKSPACE' || k === 'ARROWLEFT') { e.preventDefault(); undo(); return true; }
  if ((k === 'ARROWRIGHT' || (e.code === 'Space' && !/BUTTON|SUMMARY/.test(e.target.tagName))) && coach.lead?.q.length) { e.preventDefault(); twist(coach.lead.q[0]); return true; }
  return false;
}

/* ---------- Khối thật khác hình ---------- */
/* Đã biết nhầm ở đâu: nhận luôn trạng thái thật rồi chơi tiếp, không bắt làm lại. */
function adoptReal(x) {
  const g = coach.goal, moves = [...cp.moves.slice(0, x.k), ...x.done], keep = x.k >= g.at; coach.rec.slips++; const lead = coach.lead; coach.lead = null; cp.advice = null;
  cp.load(cp.states[0], moves, { idx: moves.length }); if (Coach.reached(g, cs(), coach.start) || !keep) { if (isSolved(cs())) return finishGame(); aim(cp.i, true); }
  coach.say = tt`Hình đã khớp với khối thật. Mình chơi tiếp từ đây.`; if (lead) takeLead(); saveCoach(); drawCoach(); cp.land();
}
const syncScan = () => { startScan(); go('quet'); coach.sync = true; };
function syncCoach(state) {
  coach.sync = false; coach.rec.slips++; Object.assign(coach, { phase: 'play', goal: null, lead: null }); cp.advice = null; cp.load(applyAlg(state, Human.TO_BOTTOM[coach.start]), []);
  if (isSolved(state)) { finishGame(); return go('kem'); }
  aim(0, true); coach.say = tt`Hình đã khớp với khối thật. Mình chơi tiếp từ đây.`; if (coach.rec.level > 3) takeLead(); go('kem'); cp.land();
}

/* ---------- 4. Nhận xét cuối ván ---------- */
/* Ghi sổ ngay, còn trang nhận xét thì đợi lớp cuối xoay xong mới hiện. */
function finishGame(wait = 0) {
  if (coach.phase !== 'play') return; const list = coach.log, by = {}; for (const x of list) (by[x.id] ||= []).push(x);
  const rows = Object.keys(SKILLS).filter((k) => by[k]).map((id) => ({ id, ...Coach.grade(by[id]) })), sum = (k) => list.reduce((t, x) => t + (x[k] || 0), 0);
  const game = { at: Date.now(), hints: sum('level'), turns: sum('turns'), secs: sum('secs'), marks: Object.fromEntries(rows.map((r) => [r.id, r.mark])) };
  coach.phase = 'done'; coach.lead = null; cp.advice = null; coach.say = '';
  if (coach.drill) coach.drill.result = { ...rows[0], secs: game.secs, hints: game.hints }; else { coach.report = { rows, game, last: store.games[store.games.length - 1] }; store.games = [...store.games, game].slice(-30); store.wish = null; }
  saveCoach(); const show = () => { if (coach.phase !== 'done' || $('v-coach').hidden) return; if (cp.anim) cp.finish(); drawCoach(); toTop(); }; wait ? setTimeout(show, wait) : show();
}
const long = (s) => (s < 60 ? tt`${Math.round(s)} giây` : tt`${Math.round(s / 60)} phút`);
const dots = (n) => { const d = el('span', { className: 'dots' }); for (let i = 1; i < 5; i++) { const x = el('i'); if (n >= i - 0.5) x.className = 'on'; d.append(x); } return d; };
const lessonLink = (id) => el('a', { className: 'txt', href: '#hoc-' + SKILLS[id][1], textContent: tt`Xem bài học` });
function drawDone() {
  const dr = coach.drill, put = (...x) => $('kBody').replaceChildren(...x.filter(Boolean)); cp.load(cs(), []); cp.idleText = '';
  if (dr) {
    const r = dr.result; $('kT').textContent = tt`Xong lượt tập.`; $('kP').textContent = tt`${r.turns} lần xoay, mở ${r.hints} nấc gợi ý, ${long(r.secs)}. Kết quả: ${tr(MARK[r.mark]).toLowerCase()}.`; $('title').textContent = tt`Tập riêng`;
    put(say(tr(SKILLS[r.id][2]))); cp.dock('ask', [tt`Tập thêm lượt nữa`, () => startDrill(dr.s)], [coach.report ? tt`Về nhận xét` : tt`Về trang đầu`, leaveDrill]); $('kcGo').disabled = false; return cp.ui('', r.mark > 1 ? tt`Chặng này bạn đã vững` : ' ');
  }
  const { rows, game, last } = coach.report || {}; if (!rows) return go('giai'); $('title').textContent = tt`Nhận xét`;
  const weak = rows.filter((r) => r.mark < 2).sort((a, b) => b.score - a.score).slice(0, 2), ok = rows.filter((r) => r.mark > 1).length, up = last ? rows.filter((r) => last.marks[r.id] !== undefined && r.mark > last.marks[r.id]) : [];
  $('kT').textContent = tt`Đạt ${ok}/${rows.length} kỹ năng.`;
  $('kP').textContent = tt`${game.turns} lần xoay, ${long(game.secs)}, mở ${game.hints} nấc gợi ý.` + (last ? ' ' + (game.hints < last.hints ? tt`Ít hơn ván trước ${last.hints - game.hints} nấc.` : game.hints > last.hints ? tt`Nhiều hơn ván trước ${game.hints - last.hints} nấc.` : tt`Bằng ván trước.`) : '');
  const why = (r) => ({ hint: () => (r.id === 'read' ? tt`Bạn mở tới nấc ${Math.round(r.level)} mới chọn được mặt.` : tt`Trung bình bạn phải mở tới nấc ${Math.max(1, Math.round(r.level))}.`), slip: () => (r.id === 'read' ? tt`Mặt bạn chọn còn xa mới xong.` : tt`Bạn bị nhầm ${r.slips} lần ở chặng này.`), long: () => tt`Bạn xoay ${r.turns} lần, trong khi chỉ cần ${r.par}.` })[r.why]();
  put(weak.length ? txt('h3', tt`Nên tập trung`) : say(tt`Bạn đã tự giải được cả khối. Bước tiếp theo là giải góc và cạnh cùng lúc.`), ...weak.map((r) => el('div', { className: 'weak' }, txt('b', tr(SKILLS[r.id][0])), say(why(r) + ' ' + tr(SKILLS[r.id][2])), el('div', { className: 'foot' }, r.id === 'read' ? '' : el('button', { className: 'btn soft', textContent: tt`Tập riêng chặng này`, onclick: () => startDrill(Coach.STAGES.indexOf(r.id)) }), lessonLink(r.id)))),
    weak.length ? null : el('div', { className: 'foot' }, el('a', { className: 'btn soft', href: '#hoc-f2l-truc-giac', textContent: tt`Học bước tiếp theo` })),
    txt('h3', tt`Từng kỹ năng`), el('ol', { className: 'skills' }, ...rows.map((r) => { const d = dots(r.level), li = el('li', {}, txt('span', tr(SKILLS[r.id][0]) + (up.includes(r) ? ' ↑' : '')), d, txt('b', tr(MARK[r.mark]), 'm' + r.mark)); d.setAttribute('role', 'img'); d.setAttribute('aria-label', tt`Trung bình mở ${Math.round(r.level * 10) / 10} nấc`); return li; })),
    say(tt`Chấm vàng là số nấc gợi ý trung bình của mỗi mục tiêu.` + (up.length ? ' ' + tt`Mũi tên là kỹ năng đã tiến bộ so với ván trước.` : ''), 'note'));
  cp.dock('ask', [tt`Chơi khối khác`, coach.virtual ? () => openCube(randomState(), true) : newScan]); $('kcGo').disabled = false; cp.ui('', tt`Khối đã hoàn thành`);
}
/* Tập riêng một chặng trên khối mẫu đã làm xong mọi chặng trước đó; không cần khối thật. */
function startDrill(s) {
  coach.drill = { s, keep: coach.drill?.keep || { start: coach.start, log: coach.log } }; Object.assign(coach, { start: 'U', log: [], phase: 'play', goal: null, lead: null, say: '' }); cp.guard = false; cp.advice = null; cp.load(Coach.sample(s, COLOR), []); aim(); drawCoach(); toTop();
}
function leaveDrill() { const d = coach.drill; coach.drill = null; Object.assign(coach, d.keep, { phase: 'done', lead: null, say: '' }); cp.advice = null; if (!coach.report) return go('giai'); cp.load(SOLVED, []); drawCoach(); toTop(); }

function coachBack() { if (coach.drill) return leaveDrill(); if (coach.phase === 'plan') { coach.phase = 'read'; coach.look = coach.level; saveCoach(); drawCoach(); return toTop(); } go('giai'); }
function coachMenu() {
  const { phase: ph, drill: d, virtual } = coach, n = ph === 'play' ? cp.i - coach.goal.at : 0;
  if (d) return [ph === 'play' && [tt`Dẫn về đầu mục tiêu`, leadHome, { off: !n || !!coach.lead }], [tt`Khối mẫu khác`, () => startDrill(d.s)], null, [coach.report ? tt`Về nhận xét` : tt`Về trang đầu`, leaveDrill]];
  if (ph === 'play') return [!virtual && [tt`Khối của mình khác hình`, openFix, { off: !Fix.layers(cp.moves.slice(0, cp.i)) }], !virtual && [tt`Quét lại khối đang chơi`, syncScan], [tt`Dẫn về đầu mục tiêu`, leadHome, { off: !n || !!coach.lead }], null, [tt`Sang cách Người mới`, () => switchMode('new')], [tt`Quét khối khác`, newScan]];
  if (ph === 'done') return [[tt`Quét khối khác`, newScan], [tt`Thử một khối ngẫu nhiên`, () => openCube(randomState(), true)]];
  return [!virtual && [tt`Sửa màu`, fixColours], [tt`Quét khối khác`, newScan]];
}
