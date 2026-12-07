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
| `npm run build` rồi `npm start` | Bản chạy thật: một server ở cổng 3001 (hoặc biến `PORT`) phục vụ cả trang và realtime |

## Deploy lên Render (miễn phí)

File `render.yaml` đã cấu hình sẵn: build bằng `npm install --include=dev && npm run build`, chạy bằng `npm start`.

1. Đưa code lên một repo GitHub.
2. Trên https://render.com chọn **New → Blueprint**, chọn repo, bấm **Apply**.
3. Chờ build xong, mở link dạng `https://tile-rush-xxxx.onrender.com`.

Gói free sẽ ngủ sau khoảng 15 phút không có ai truy cập. Lần mở đầu tiên sau đó mất khoảng 30–60 giây để server thức dậy.

## Cấu trúc

- `shared/`: luật chơi dùng chung (trượt ô, kiểm tra khớp, random đề) và định nghĩa sự kiện realtime.
- `server/`: Node + Socket.IO. Server làm trọng tài: giữ bàn thật của từng người, kiểm từng nước đi và quyết định ai thắng.
- `src/`: React. Các màn Trang chủ, Phòng chờ, Trận đấu, Kết quả, cùng chế độ Luyện tập chơi một mình.

## Luật tính thắng

Người bấm XONG đúng trước chưa chắc thắng. Thời gian của mỗi người là thời gian thực cộng tiền phạt.
Ván chỉ kết thúc khi người còn đang chơi không thể có tổng thời gian thấp hơn người đã xong.
