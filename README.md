# Giải Rubik

Ứng dụng web chạy offline: quét 6 mặt bằng camera hoặc ảnh, dựng khối 3D, hai chế độ giải (Người mới có phân tích và giải thích, Chuyên gia chỉ có lời giải ngắn nhất tìm được), chuyển một ô màu tới chỗ mình chọn kèm góp ý cách nghĩ, xoay về trạng thái cũ để tập lại, ảnh từng bước, 17 bài học và phần luyện tập. Giao diện tiếng Việt và tiếng Anh, đổi bằng nút VI | US ở đầu trang.

## Dùng ngay
- **Trên mọi máy có mạng:** mở https://batmanst.github.io/Rubik/ bằng Chrome hoặc Safari. Trên điện thoại, chọn "Thêm vào màn hình chính" để lần sau mở được cả khi không có mạng.
- **Máy tính:** mở `giai-rubik.html` bằng Chrome hoặc Edge. Cả ứng dụng nằm trong một tệp, không cần mạng. Bấm Cho phép khi trình duyệt hỏi camera.
- **Tự đặt ở chỗ khác:** chép `index.html`, `manifest.webmanifest`, `sw.js` và hai tệp `icon-*.png` lên bất kì chỗ lưu trang tĩnh nào có https. Trình duyệt điện thoại chỉ mở camera cho trang https.

## Sửa mã nguồn (thư mục `ma-nguon`)
- `src/cube.js` mô hình khối và kiểm tra hợp lệ; `twophase.js` lời giải ngắn; `human.js` cách từng tầng và CFOP; `algs.js` bảng OLL, PLL; `wish.js` chuyển một ô theo ý muốn; `jobs.js` các việc chạy ở luồng riêng
- `src/i18n.js` cách tra câu; `en.js` bản tiếng Anh (khoá là câu tiếng Việt trong mã). Thêm câu mới thì chạy `node test/lang.js` để biết câu nào chưa dịch
- `src/render.js` vẽ 3D; `scan.js` nhận dạng màu; `lessons.js` nội dung bài học; `app.js` giao diện
- `node build.js` ghép lại thành `dist/`; `node icon.js` vẽ biểu tượng (cần Playwright và Chrome)
- Kiểm thử: `node test/t1.js` đến `t6.js`, `t4b.js`, `lang.js`; `node test/e2e.js cam|photo|pwa|timer` (thêm thư mục ảnh và số 1 đến 5 để thử camera với các kiểu logo ở tâm trắng); `node test/wish-ui.js`, `node test/lang-ui.js`

Phông chữ Be Vietnam Pro theo giấy phép SIL OFL 1.1 (`ma-nguon/fonts/LICENSE`).
