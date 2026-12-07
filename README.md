# Tile Rush

Game trượt ô đối kháng 2 người, chơi realtime trên trình duyệt (ưu tiên mobile).
Mỗi ván, hộp lắc ra một mẫu 3×3. Ai xếp khung 3×3 giữa bàn 5×5 giống mẫu với tổng thời gian thấp nhất thì thắng.
Mỗi lần bấm XONG sai bị cộng 5 giây.

## Chạy thử

```bash
npm install
npm run dev
```

Mở http://localhost:5173. Muốn thử chơi 2 người, mở thêm một tab hoặc dùng điện thoại cùng mạng Wi-Fi
(vào địa chỉ "Network" mà Vite in ra), một bên tạo phòng, bên kia nhập mã phòng.

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm run dev` | Server game (cổng 3001) và client Vite (cổng 5173), tự tải lại khi sửa code |
| `npm test` | Chạy 2 người chơi giả để kiểm tra server: vào phòng, nước đi, phạt, thắng thua, rời trận |
| `npm run typecheck` | Kiểm tra kiểu TypeScript |
| `npm run icons` | Vẽ lại logo, favicon, icon app và ảnh xem trước khi chia sẻ link (`public/`) sau khi đổi thiết kế logo |
| `npm run build` rồi `npm start` | Bản chạy thật: một server ở cổng 3001 (hoặc biến `PORT`) phục vụ cả trang và realtime |

## Deploy lên Render (miễn phí)

File `render.yaml` đã cấu hình sẵn: build bằng `npm install --include=dev && npm run build`, chạy bằng `npm start`.

1. Đưa code lên một repo GitHub.
2. Trên https://render.com chọn **New → Blueprint**, chọn repo, bấm **Apply**.
3. Chờ build xong, mở link dạng `https://tile-rush-xxxx.onrender.com`.

Gói free sẽ ngủ sau khoảng 15 phút không có ai truy cập. Lần mở đầu tiên sau đó mất khoảng 30–60 giây để server thức dậy.

### Giữ server không ngủ (cron-job.org)

Server có endpoint `/healthz` rất nhẹ. Một lịch gọi endpoint này mỗi 10 phút là đủ để server không bao giờ ngủ.

1. Đăng ký miễn phí tại [cron-job.org](https://console.cron-job.org/signup).
2. Chọn **Cronjobs → Create cronjob** và điền:
   - **Title:** `Tile Rush keep awake`
   - **URL:** `https://<tên-service>.onrender.com/healthz`
   - **Execution schedule:** Every 10 minutes
3. Bấm **Test run**. Kết quả `200 OK` với nội dung `{"ok":true,...}` là được. Nếu server đang ngủ, lần đầu có thể báo timeout, nhưng lần gọi đó vẫn đánh thức server.
4. Bấm **Create** để lưu.

Gói free của Render có 750 giờ chạy mỗi tháng, đủ cho một server chạy liên tục.

## SEO và chia sẻ link

Server tự điền domain thật vào các thẻ SEO (canonical, Open Graph, JSON-LD), `robots.txt` và `sitemap.xml`,
nên không cần cấu hình gì khi đổi domain. Nếu muốn cố định một domain riêng, đặt biến môi trường
`SITE_URL=https://ten-mien-cua-ban.com`.
Link mời dạng `/?room=K7Q2` có tiêu đề xem trước riêng: "Vào phòng K7Q2 chơi Tile Rush với mình!".

## Cấu trúc

- `shared/`: luật chơi dùng chung (trượt ô, kiểm tra khớp, random đề) và định nghĩa sự kiện realtime.
- `server/`: Node + Socket.IO. Server làm trọng tài: giữ bàn thật của từng người, kiểm từng nước đi và quyết định ai thắng.
- `src/`: React. Các màn Trang chủ, Phòng chờ, Trận đấu, Kết quả, cùng chế độ Luyện tập chơi một mình.

## Luật tính thắng

Người bấm XONG đúng trước chưa chắc thắng. Thời gian của mỗi người là thời gian thực cộng tiền phạt.
Ván chỉ kết thúc khi người còn đang chơi không thể có tổng thời gian thấp hơn người đã xong.
