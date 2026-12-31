# Giải Rubik

Ứng dụng web chạy offline: quét 6 mặt bằng camera hoặc ảnh, dựng khối 3D rồi giải theo một trong bốn cách:
- **Người mới:** đánh giá sáu mặt, giải từng việc có giải thích.
- **Chuyên gia:** chỉ lời giải ngắn nhất tìm được.
- **Tự chọn ô:** chọn một ô và chỗ muốn đưa tới, làm theo hướng dẫn, khối cập nhật rồi chọn ô tiếp theo cho đến khi xong. Có góp ý cách nghĩ, gợi ý ô nên chuyển, xoay lại lượt vừa rồi để tự làm lại.
- **Kèm 1-1:** chơi cùng chuyên gia. Người chơi tự chọn mặt bắt đầu, tự xoay từng mục tiêu nhỏ bằng cách vuốt lớp trên khối 3D. Bí thì bấm bóng đèn, mỗi lần mở thêm một nấc: sơ lược, sâu hơn, chi tiết, cầm tay chỉ việc. Cuối ván có nhận xét từng kỹ năng, chỉ ra một hai chỗ cần rèn và cho tập riêng chặng đó.

Kèm 1-1 chấm mỗi kỹ năng bằng nấc gợi ý trung bình cộng số lần nhầm mỗi mục tiêu, thêm 0,5 đến 1 nếu xoay nhiều hơn hẳn cách ngắn (`Coach.grade`): tới 1 là đạt, tới 2,3 là gần đạt, trên đó là cần rèn.

Khi phải xoay cả khối, ứng dụng dừng lại, đổi màn hình sang màu cam và chỉ đi tiếp khi người dùng xác nhận đã cầm khối giống hình. Lỡ nhầm thì mục "Khối của mình khác hình" hỏi màu vài ô để tìm ra chỗ nhầm rồi chỉ cách gỡ.

Đổi cách giải lúc nào cũng được, ứng dụng đi tiếp từ đúng trạng thái đang hiện. Ngoài ra có ảnh từng bước, 17 bài học và phần luyện tập. Giao diện tiếng Việt và tiếng Anh, đổi bằng nút VI | US ở đầu trang.

## Dùng ngay
- **Trên mọi máy có mạng:** mở https://batmanst.github.io/Rubik/ bằng Chrome hoặc Safari. Trên điện thoại, chọn "Thêm vào màn hình chính" để lần sau mở được cả khi không có mạng.
- **Máy tính:** mở `giai-rubik.html` bằng Chrome hoặc Edge. Cả ứng dụng nằm trong một tệp, không cần mạng. Bấm Cho phép khi trình duyệt hỏi camera.
- **Tự đặt ở chỗ khác:** `cai-dat-dien-thoai.zip` chứa đủ tệp để đưa lên bất kì chỗ lưu trang tĩnh nào có https. Trình duyệt điện thoại chỉ mở camera cho trang https.

## Sửa mã nguồn (thư mục `ma-nguon`)
- `src/cube.js` mô hình khối và kiểm tra hợp lệ; `twophase.js` lời giải ngắn; `human.js` cách từng tầng và CFOP; `algs.js` bảng OLL, PLL; `wish.js` tính cách chuyển một ô và gợi ý ô nên chuyển; `fix.js` đoán chỗ nhầm khi khối thật khác hình; `coach.js` đo tiến độ, đặt mục tiêu và chấm kỹ năng cho Kèm 1-1; `jobs.js` các việc chạy ở luồng riêng
- `src/i18n.js` cách tra câu; `en.js` bản tiếng Anh (khoá là câu tiếng Việt trong mã). Thêm câu mới thì chạy `node test/lang.js` để biết câu nào chưa dịch
- `src/render.js` vẽ 3D; `scan.js` nhận dạng màu; `lessons.js` nội dung bài học; `app.js` giao diện; `coach-ui.js` màn hình Kèm 1-1; `start.js` đổi trang, trình đơn, ngôn ngữ
- `node build.js` ghép lại thành `dist/`; `node icon.js` vẽ biểu tượng (cần Playwright và Chrome)
- Kiểm thử: `node test/t1.js` đến `t9.js`, `t4b.js`, `lang.js`; `node test/e2e.js cam|photo|pwa|timer` (thêm thư mục ảnh và số 1 đến 5 để thử camera với các kiểu logo ở tâm trắng); `node test/hold-ui.js` cho người dùng ảo làm theo màn hình và cố ý nhầm; `node test/coach-ui.js` cho người chơi ảo chơi Kèm 1-1 theo nhiều kiểu, `coach-flow.js` thử các đường vào ra của chế độ này; `node test/wish-ui.js`, `lang-ui.js`; `node test/arrows.js <ảnh>` vẽ mọi kiểu mũi tên; `node test/shots.js <thư mục> <rộng> <cao>` chụp mọi màn hình

Giao diện dùng phông chữ có sẵn của máy, không tải gì thêm.
