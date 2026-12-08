# Aurelia API

Express 5 + SQLite có sẵn trong Node (`node:sqlite`), nên `npm install` không cần build gì. **Cần Node 22.13 trở lên** (khuyên dùng Node 24 LTS). Chạy ở cổng 5000; Vite dev server proxy `/api` sang đây.

```bash
cd backend
npm install
npm run dev        # tự khởi động lại khi sửa code
npm test           # test API trên DB trong RAM
```

Lần chạy đầu tạo `data/aurelia.db`, nạp 19 món, mã AURELIA10 và tài khoản `admin@aurelia.vn` / `admin123`
(đổi bằng `ADMIN_PASSWORD`). Các biến môi trường xem `.env.example`.

| Method | Path | Quyền | Ghi chú |
|---|---|---|---|
| GET | /api/menu, /api/menu/:id | công khai | |
| GET | /api/promos/:code | công khai | `{ code, rate }` |
| POST | /api/auth/register, /api/auth/login | công khai | trả `{ token, user }` (JWT 7 ngày) |
| GET | /api/auth/me | đăng nhập | |
| POST | /api/orders | công khai | server tự tính giá từ DB, gắn user nếu có token |
| GET | /api/orders | đăng nhập | đơn của tôi; admin thêm `?all=1` |
| GET | /api/orders/:id | công khai | ai có mã đơn đều xem được |
| PATCH | /api/orders/:id/status | admin | `{ status: 0..3 }` |
| POST | /api/reservations | công khai | |
| GET | /api/reservations | đăng nhập | của tôi; admin thêm `?all=1` |

Lỗi trả về `{ error, fields? }`. Trạng thái đơn tự tăng mỗi `ORDER_ADVANCE_MS` (demo, mặc định 15 giây; 0 để tắt).

## Realtime (Socket.IO)

Socket.IO chạy chung cổng 5000 (đường dẫn `/socket.io`, Vite proxy cả websocket).

| Sự kiện | Chiều | Ghi chú |
|---|---|---|
| `order:watch` (id, ack) | client → server | vào phòng của đơn; ack `{ order }` hoặc `{ error }`. Ai có mã đơn đều theo dõi được |
| `order:unwatch` (id) | client → server | rời phòng |
| `order:update` (order) | server → client | gửi cho người theo dõi đơn đó và admin |
| `order:new` (order) | server → admin | đơn mới. Admin gửi JWT ở `auth: { token }` khi kết nối |

Mọi thay đổi trạng thái phải đi qua `setOrderStatus(db, id, status)` trong `src/routes/orders.js`
(hoặc `PATCH /api/orders/:id/status`) để sự kiện được phát. Đặt `ORDER_ADVANCE_MS=0` để tắt tự tăng khi admin tự cập nhật.
