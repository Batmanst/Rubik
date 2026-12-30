/* Nội dung bài học. Khối trong bài luôn được cầm trắng ở dưới, vàng ở trên, xanh lá phía trước. */
const LEVELS = [
  { id: 'coban', name: 'Cơ bản', goal: 'Tự giải được cả khối' },
  { id: 'trungcap', name: 'Trung cấp', goal: 'Khoảng một phút mỗi khối' },
  { id: 'nangcao', name: 'Nâng cao', goal: 'CFOP đầy đủ, dưới 30 giây' },
];
const LESSONS = [
  { id: 'cau-tao', level: 'coban', title: 'Khối Rubik gồm những gì', lead: 'Hiểu ba loại viên thì mọi công thức phía sau đều dễ nhớ hơn.', blocks: [
    { p: 'Khối 3x3 có 26 viên nhìn thấy được. Mỗi loại viên chỉ di chuyển trong nhóm của nó: cạnh không bao giờ thành góc và ngược lại.' },
    { demos: [
      { name: '6 viên tâm', note: 'Không bao giờ đổi chỗ cho nhau. Tâm màu gì thì cả mặt đó sẽ là màu ấy.', alg: '', focus: 'centers' },
      { name: '12 viên cạnh', note: 'Có hai màu, nằm giữa hai góc.', alg: '', focus: 'edges' },
      { name: '8 viên góc', note: 'Có ba màu, nằm ở tám đỉnh.', alg: '', focus: 'corners' },
    ] },
    { p: 'Trên khối chuẩn, trắng đối diện vàng, xanh lá đối diện xanh dương, đỏ đối diện cam. Nhờ vậy, nhìn tâm trước mặt là biết tâm phía sau.' },
    { tip: 'Hãy nghĩ là đang giải từng viên, đừng nghĩ là đang giải từng mặt. Một viên chỉ đúng khi mọi màu của nó khớp với các tâm bên cạnh.' },
  ] },
  { id: 'ki-hieu', level: 'coban', title: 'Đọc kí hiệu xoay', lead: 'Bấm vào từng kí hiệu để xem khối xoay. Đây là bảng chữ cái của mọi công thức.', blocks: [
    { p: 'Chữ cái là mặt cần xoay 90° theo chiều kim đồng hồ, tính khi nhìn thẳng vào mặt đó. Dấu phẩy trên (R\') là xoay ngược lại. Số 2 (R2) là xoay nửa vòng.' },
    { moves: true },
    { tip: 'Người mới hay nhầm nhất là L, D và B, vì chiều kim đồng hồ được tính khi nhìn vào chính mặt đó. L đi xuống trong khi R đi lên.' },
  ] },
  { id: 'chu-thap-trang', level: 'coban', title: 'Bước 1: Chữ thập trắng', lead: 'Đưa bốn cạnh trắng về quanh tâm trắng, màu bên hông khớp với tâm.', blocks: [
    { p: 'Tìm một cạnh có màu trắng, đưa nó lên tầng trên, xoay tầng trên cho màu còn lại khớp với tâm bên cạnh, rồi quay mặt đó nửa vòng để đưa xuống đáy.' },
    { demos: [
      { name: 'Ô trắng ngửa lên', note: 'Cạnh đã khớp màu với tâm trước. Quay mặt trước nửa vòng.', alg: 'F2', focus: 'cross' },
      { name: 'Ô trắng nhìn về bạn', note: 'Hạ nó sang mặt phải để ô trắng quay đúng hướng.', alg: "U' R' F R", focus: 'cross' },
      { name: 'Cạnh nằm ở tầng giữa', note: 'Một lần xoay mặt trước là về chỗ.', alg: 'F', focus: 'cross' },
      { name: 'Cạnh ở đáy nhưng ngược màu', note: 'Đưa nó ra rồi cho vào lại đúng chiều.', alg: "F' D R' D'", focus: 'cross' },
    ] },
    { tip: 'Chữ thập trắng có thể đủ bốn cạnh mà vẫn sai, nếu màu bên hông không khớp tâm. Luôn kiểm tra màu bên hông.' },
  ] },
  { id: 'goc-trang', level: 'coban', title: 'Bước 2: Góc trắng', lead: 'Hoàn thành tầng một bằng ba công thức ngắn.', blocks: [
    { p: 'Tìm góc trắng ở tầng trên. Xoay tầng trên để góc đứng ngay phía trên chỗ của nó, ở phía trước bên phải. Nhìn xem ô trắng đang hướng về đâu rồi chọn công thức.' },
    { demos: [
      { name: 'Ô trắng sang phải', note: 'Mở khe, đưa góc vào, đóng khe.', alg: "R U R'", focus: 'layer1' },
      { name: 'Ô trắng về phía bạn', note: 'Bản đối xứng, dùng mặt trước.', alg: "F' U' F", focus: 'layer1' },
      { name: 'Ô trắng ngửa lên', note: 'Lật góc sang bên trước, sau đó làm như trường hợp đầu.', alg: "R U2 R' U' R U R'", focus: 'layer1' },
    ] },
    { tip: "Góc trắng kẹt ở tầng dưới nhưng sai chỗ? Đưa nó về phía trước bên phải và làm R U R' một lần, góc sẽ lên tầng trên." },
  ] },
  { id: 'tang-giua', level: 'coban', title: 'Bước 3: Tầng giữa', lead: 'Hai công thức đối xứng, một cho bên phải và một cho bên trái.', blocks: [
    { p: 'Ở tầng trên, tìm cạnh không có màu vàng. Xoay tầng trên cho màu phía trước khớp với tâm. Nhìn màu phía trên của cạnh để biết nó cần sang phải hay sang trái.' },
    { demos: [
      { name: 'Đưa cạnh sang phải', note: 'Đẩy cạnh ra xa khe rồi đưa cả góc lẫn cạnh vào.', alg: "U R U' R' U' F' U F", focus: 'f2l' },
      { name: 'Đưa cạnh sang trái', note: 'Bản đối xứng.', alg: "U' L' U L U F U' F'", focus: 'f2l' },
    ] },
    { tip: 'Không còn cạnh nào để dùng ở tầng trên mà tầng giữa vẫn sai? Dùng một trong hai công thức để đẩy cạnh sai lên trên.' },
  ] },
  { id: 'chu-thap-vang', level: 'coban', title: 'Bước 4: Chữ thập vàng', lead: 'Hai công thức ngắn, chỉ khác nhau thứ tự bốn bước ở giữa.', blocks: [
    { p: 'Chỉ nhìn các cạnh vàng ở mặt trên, bỏ qua góc. Bạn sẽ gặp một trong ba hình dưới đây.' },
    { demos: [
      { name: 'Vạch ngang', note: 'Cầm vạch nằm ngang, làm một lần.', alg: "F R U R' U' F'", focus: 'ycross' },
      { name: 'Chữ L', note: 'Cầm chữ L ở phía sau và bên trái, làm một lần.', alg: "F U R U' R' F'", focus: 'ycross' },
      { name: 'Một chấm', note: 'Làm công thức vạch để thành chữ L, xoay U2, rồi làm công thức chữ L.', alg: "F R U R' U' F' U2 F U R U' R' F'", focus: 'ycross' },
    ] },
    { tip: "Bốn bước giữa R U R' U' được dùng ở rất nhiều nơi. Tập đến khi tay tự làm mà không cần nghĩ." },
  ] },
  { id: 'canh-vang', level: 'coban', title: 'Bước 5: Khớp cạnh vàng', lead: 'Xếp bốn cạnh vàng cho khớp màu với các tâm xung quanh.', blocks: [
    { p: 'Xoay tầng trên đến khi có hai cạnh khớp tâm. Nếu hai cạnh đó kề nhau, cầm chúng ở phía sau và bên phải rồi làm công thức. Nếu đối diện nhau, làm công thức một lần rồi tìm lại.' },
    { demos: [
      { name: 'Hai cạnh kề đã khớp', note: 'Lượt U cuối cùng đưa mọi cạnh về khớp tâm.', alg: "R U R' U R U2 R' U", focus: 'yedges' },
    ] },
  ] },
  { id: 'goc-vang', level: 'coban', title: 'Bước 6: Đưa góc vàng về chỗ', lead: 'Góc chỉ cần đứng đúng vị trí, chưa cần xoay đúng màu.', blocks: [
    { p: 'Tìm một góc có đủ ba màu của ba mặt quanh nó. Cầm góc đó ở phía trước bên phải, công thức sẽ xoay vòng ba góc còn lại. Nếu ba góc cần đi chiều kia, dùng công thức ngược.' },
    { demos: [
      { name: 'Xoay vòng ba góc', note: 'Góc phía trước bên phải đứng yên.', alg: "U R U' L' U R' U' L", focus: 'all' },
      { name: 'Xoay vòng chiều ngược', note: 'Chính là công thức trên làm ngược từ cuối lên đầu.', alg: "L' U R U' L U R' U'", focus: 'all' },
    ] },
    { tip: 'Chưa có góc nào đúng? Làm công thức một lần từ bất kì hướng nào, sẽ có một góc đúng.' },
  ] },
  { id: 'xoay-goc', level: 'coban', title: 'Bước 7: Xoay góc vàng', lead: 'Bốn bước ngắn, làm hai lần cho mỗi góc, là khối hoàn thành.', blocks: [
    { p: "Cầm góc chưa đúng ở phía trước bên phải. Ô vàng nhìn sang phải thì làm R' D' R D hai lần. Ô vàng nhìn về phía bạn thì làm D' R' D R hai lần. Sau đó chỉ xoay tầng trên để đưa góc sai tiếp theo tới đúng vị trí đó." },
    { demos: [
      { name: 'Hai góc kề nhau', note: 'Góc đầu nhìn sang phải, góc sau nhìn về bạn.', alg: "R' D' R D R' D' R D U D' R' D R D' R' D R U'", focus: 'all' },
      { name: 'Hai góc đối diện', note: 'Dùng U2 để đưa góc thứ hai tới.', alg: "R' D' R D R' D' R D U2 D' R' D R D' R' D R U2", focus: 'all' },
    ] },
    { tip: 'Giữa chừng tầng dưới sẽ rối. Đó là bình thường. Không xoay cả khối, và luôn làm trọn bốn bước, khối sẽ tự khớp lại ở cuối.' },
  ] },

  { id: 'ngon-tay', level: 'trungcap', title: 'Mẹo ngón tay', lead: 'Xoay bằng ngón tay thay cho cả bàn tay, thời gian giảm rõ rệt mà không cần thêm công thức.', blocks: [
    { p: 'Ngón cái đặt ở mặt trước, bốn ngón còn lại ở mặt sau. Ngón trỏ phải gạt U, ngón trỏ trái gạt U\'. Cổ tay phải xoay R và R\'. Tránh thả khối ra để cầm lại.' },
    { demos: [
      { name: 'Bốn bước cơ bản', note: "Cổ tay, trỏ phải, cổ tay, trỏ trái. Tập đến khi được một giây mỗi lượt.", alg: "R U R' U'", focus: 'all' },
      { name: 'Sune', note: 'Tay phải không rời mặt R trong cả công thức.', alg: "R U R' U R U2 R'", focus: 'oll' },
      { name: 'Búa', note: 'Rất hay gặp trong F2L và OLL. Giữ nhịp đều cả bốn bước.', alg: "R' F R F'", focus: 'all' },
      { name: 'Lát giữa', note: "Đẩy M' bằng ngón áp út trái từ phía sau.", alg: "M2 U M2 U2 M2 U M2", focus: 'pll' },
    ] },
    { list: ['Vặn chậm và đều sẽ nhanh hơn vặn nhanh rồi dừng để tìm viên.', 'Dùng khối có nam châm và bôi trơn giúp ít bị kẹt.', "U2 nên gạt bằng hai ngón liên tiếp: trỏ rồi giữa."] },
  ] },
  { id: 'f2l-truc-giac', level: 'trungcap', title: 'F2L trực giác', lead: 'Giải góc và cạnh cùng lúc, bỏ hẳn bước tầng giữa.', blocks: [
    { p: 'Thay vì đặt góc rồi mới đặt cạnh, hãy ghép góc trắng với cạnh cùng màu ở tầng trên thành một cặp, sau đó đưa cả cặp vào khe. Mọi tình huống đều quy về hai dạng cơ bản.' },
    { demos: [
      { name: 'Cặp đã ghép sẵn', note: 'Góc và cạnh dính nhau, đưa thẳng vào khe.', alg: "U R U' R'", focus: 'pair' },
      { name: 'Cặp tách rời', note: 'Ô trắng sang phải, cạnh nằm ở phía sau.', alg: "R U R'", focus: 'pair' },
      { name: 'Ô trắng ngửa lên', note: 'Đưa về dạng cặp tách rời rồi thả vào.', alg: "R U2 R' U' R U R'", focus: 'pair' },
      { name: 'Hai viên dính sai màu', note: 'Tách chúng ra trước rồi ghép lại.', alg: "R U' R' U2 F' U' F", focus: 'pair' },
    ] },
    { list: ['Mỗi lần chỉ tìm một cặp, ưu tiên cặp đã có ở tầng trên.', 'Dùng khe còn trống để làm chỗ xoay viên.', 'Hạn chế xoay cả khối, nhiều nhất một lần cho mỗi cặp.'] },
  ] },
  { id: 'oll-2', level: 'trungcap', title: 'OLL hai bước', lead: 'Làm vàng cả mặt trên với 10 công thức thay vì 57.', blocks: [
    { p: 'Bước một: tạo chữ thập vàng.' },
    { demos: [
      { name: 'Vạch ngang', alg: "F R U R' U' F'", focus: 'ycross', note: '6 bước.' },
      { name: 'Chữ L', alg: "f R U R' U' f'", focus: 'ycross', note: 'Cầm chữ L ở góc trước bên phải; f là xoay hai lớp phía trước.' },
      { name: 'Một chấm', alg: "F R U R' U' F' f R U R' U' f'", focus: 'ycross', note: 'Ghép hai công thức trên.' },
    ] },
    { p: 'Bước hai: xoay các góc. Có đúng bảy trường hợp.' },
    { algs: 'OLL', ids: [21, 22, 23, 24, 25, 26, 27] },
  ] },
  { id: 'pll-2', level: 'trungcap', title: 'PLL hai bước', lead: 'Hoán vị tầng cuối với 6 công thức thay vì 21.', blocks: [
    { p: 'Bước một: xếp góc. Tìm hai góc cùng màu ở một mặt bên. Nếu có, cầm mặt đó ở bên trái và làm T. Nếu không mặt nào có, làm Y.' },
    { algs: 'PLL', ids: ['T', 'Y'] },
    { p: 'Bước hai: xếp cạnh.' },
    { algs: 'PLL', ids: ['Ua', 'Ub', 'H', 'Z'] },
    { tip: 'Với Ua và Ub, cầm mặt đã xong ở phía sau. Hai công thức chỉ khác nhau chiều xoay của tầng trên.' },
  ] },

  { id: 'cross-day', level: 'nangcao', title: 'Cross ở đáy và nhìn trước', lead: 'Phần tốn thời gian nhất là dừng lại để tìm viên, không phải vặn chậm.', blocks: [
    { p: 'Mọi chữ thập đều giải được trong tối đa 8 bước. Hãy dùng thời gian quan sát để lên kế hoạch cả chữ thập, rồi làm mà không nhìn, để mắt đi tìm cặp F2L đầu tiên.' },
    { list: [
      'Tuần đầu: lên kế hoạch hai cạnh, nhắm mắt làm. Khi quen thì ba, rồi bốn cạnh.',
      'So lời giải của bạn với chữ thập ngắn nhất trong mục Giải khối, chế độ Chuyên gia, phần Lời giải theo CFOP.',
      'Khi đang giải một cặp F2L, mắt đã phải tìm cặp tiếp theo.',
      'Tập với máy đếm nhịp chậm: vặn đều, không dừng. Tăng nhịp khi hết khựng.',
    ] },
    { demos: [
      { name: 'Chữ thập ba bước', note: 'Thử đoán trước khi bấm phát.', alg: "F2 R' D", focus: 'cross' },
      { name: 'Chữ thập năm bước', note: 'Cả bốn cạnh về chỗ trong năm lần xoay.', alg: "R U' D2 F R'", focus: 'cross' },
    ] },
    { tip: 'Mốc tham khảo cho một lượt 20 giây: Cross 2, F2L 10, OLL 3, PLL 4, còn lại là thời gian nhận dạng.' },
  ] },
  { id: 'f2l', level: 'nangcao', title: '41 trường hợp F2L', lead: 'Đủ mọi vị trí của một cặp ở khe trước phải.', blocks: [{ algs: 'F2L' }] },
  { id: 'oll', level: 'nangcao', title: '57 công thức OLL', lead: 'Làm vàng cả mặt trên trong một công thức.', blocks: [{ algs: 'OLL' }] },
  { id: 'pll', level: 'nangcao', title: '21 công thức PLL', lead: 'Hoán vị tầng cuối trong một công thức. Mũi tên cho biết viên nào đi đâu.', blocks: [{ algs: 'PLL' }] },
];

/* Các ô được giữ màu trong mỗi loại bài, tính trên khối đã giải. */
const FOCUS = (() => {
  const piece = (f) => f.pos.filter(Boolean).length; // 1 tâm, 2 cạnh, 3 góc
  const y = (f) => f.pos[1], up = (f) => f.n[1] === 1;
  const T = {
    all: () => true, pll: () => true,
    centers: (f) => piece(f) === 1, edges: (f) => piece(f) === 2, corners: (f) => piece(f) === 3,
    cross: (f) => piece(f) === 1 || (piece(f) === 2 && y(f) === -1),
    layer1: (f) => piece(f) === 1 || y(f) === -1,
    f2l: (f) => y(f) < 1 || piece(f) === 1,
    pair: (f) => piece(f) === 1 || y(f) === -1 && piece(f) === 2 || (f.pos[0] === 1 && f.pos[2] === 1 && y(f) < 1),
    ycross: (f) => y(f) < 1 || (up(f) && piece(f) < 3),
    yedges: (f) => y(f) < 1 || piece(f) < 3,
    oll: (f) => y(f) < 1 || up(f),
  };
  const out = {}; for (const k in T) out[k] = FACELETS.map((f) => (T[k](f) ? '1' : '0')).join('');
  return out;
})();
const BASE = applyAlg(SOLVED, 'z2'); // trắng dưới, vàng trên

const MOVE_TEXT = {
  R: ['Cột phải đi lên', 'Cột phải đi xuống'], L: ['Cột trái đi xuống', 'Cột trái đi lên'],
  U: ['Tầng trên sang trái', 'Tầng trên sang phải'], D: ['Tầng dưới sang phải', 'Tầng dưới sang trái'],
  F: ['Mặt trước theo chiều kim đồng hồ', 'Mặt trước ngược chiều kim đồng hồ'],
  B: ['Mặt sau, hàng trên đi sang trái', 'Mặt sau, hàng trên đi sang phải'],
  M: ['Cột giữa đi xuống', 'Cột giữa đi lên'], E: ['Tầng giữa sang phải', 'Tầng giữa sang trái'],
  S: ['Lát giữa theo chiều mặt trước', 'Lát giữa ngược chiều mặt trước'],
  r: ['Hai cột bên phải đi lên', 'Hai cột bên phải đi xuống'], l: ['Hai cột bên trái đi xuống', 'Hai cột bên trái đi lên'],
  u: ['Hai tầng trên sang trái', 'Hai tầng trên sang phải'], d: ['Hai tầng dưới sang phải', 'Hai tầng dưới sang trái'],
  f: ['Hai lớp trước theo chiều kim đồng hồ', 'Hai lớp trước ngược chiều kim đồng hồ'], b: ['Hai lớp sau, hàng trên đi sang trái', 'Hai lớp sau, hàng trên đi sang phải'],
  x: ['Lật cả khối, mặt trước lên trên', 'Lật cả khối, mặt trước xuống dưới'],
  y: ['Xoay cả khối, mặt phải ra trước', 'Xoay cả khối, mặt trái ra trước'],
  z: ['Nghiêng cả khối, mặt trái lên trên', 'Nghiêng cả khối, mặt phải lên trên'],
};
const HALF_TEXT = { R: 'Cột phải nửa vòng', L: 'Cột trái nửa vòng', U: 'Tầng trên nửa vòng', D: 'Tầng dưới nửa vòng', F: 'Mặt trước nửa vòng', B: 'Mặt sau nửa vòng', M: 'Cột giữa nửa vòng', E: 'Tầng giữa nửa vòng', S: 'Lát giữa nửa vòng', r: 'Hai cột bên phải nửa vòng', l: 'Hai cột bên trái nửa vòng', u: 'Hai tầng trên nửa vòng', d: 'Hai tầng dưới nửa vòng', f: 'Hai lớp trước nửa vòng', b: 'Hai lớp sau nửa vòng', x: 'Lật cả khối nửa vòng, trên thành dưới', y: 'Xoay cả khối, mặt sau ra trước', z: 'Lật úp cả khối, mặt trước giữ nguyên' };
const describeMove = (m) => tr(m.endsWith('2') ? HALF_TEXT[m[0]] : MOVE_TEXT[m[0]][m.endsWith("'") ? 1 : 0]);
