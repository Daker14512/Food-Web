# Aurelia API

Express 5 + MongoDB (Mongoose 9) + Socket.IO. Không có module native, `npm install` không cần build gì. Cần Node 22+.
Cấu hình ở `.env` (sao chép từ `.env.example`), quan trọng nhất là `MONGODB_URI` (MongoDB trên máy hoặc Atlas).

```bash
npm install
npm run dev          # tự khởi động lại khi sửa code, cổng 5000
npm run db:seed      # dữ liệu demo (xoá sạch trước)
npm run db:import    # nạp từ ../database/*.json
npm run db:export    # xuất ra ../database/*.json
npm test             # cần MongoDB đang chạy
```

Lần chạy đầu với DB trống sẽ tự tạo 19 món, mã AURELIA10 và tài khoản `admin@aurelia.vn` / `admin123`.
Schema ở `src/models.js`. Có `../frontend/dist` (sau `npm run build`) thì server phục vụ luôn web ở cùng cổng.

| Method | Path | Quyền | Ghi chú |
|---|---|---|---|
| GET | /api/menu, /api/menu/:id | công khai | chỉ món đang bán, kèm `image`, `rating`, `reviews` |
| GET | /api/menu/:id/reviews | công khai | đánh giá của khách |
| POST | /api/menu/:id/reviews | đăng nhập | `{ rating: 1..5, comment }`, chỉ khách đã đặt món này; gửi lại thì sửa bài cũ |
| POST | /api/chat | công khai | `{ message, state, history }` → `{ reply, dishes, links, quick, actions, state }`, 40 lượt / 5 phút |
| GET | /api/promos/:code | công khai | `{ code, rate }` |
| POST | /api/auth/register, /api/auth/login | công khai | trả `{ token, user }` (JWT 7 ngày) |
| GET | /api/auth/me | đăng nhập | |
| POST | /api/orders | công khai | server tự tính giá từ DB, gắn user nếu có token |
| GET | /api/orders | đăng nhập | đơn của tôi; admin thêm `?all=1` |
| GET | /api/orders/:id | công khai | ai có mã đơn đều xem được |
| PATCH | /api/orders/:id/status | admin | `{ status: 0..3 }` |
| POST | /api/payments/vnpay/:id | công khai | tạo link thanh toán `{ url, mock, amountVnd }` |
| GET | /api/payments/vnpay/return | VNPay | trình duyệt quay về, kiểm tra chữ ký rồi chuyển tới /orders/:id?payment=… |
| GET | /api/payments/vnpay/ipn | VNPay | VNPay gọi server-to-server, trả `{ RspCode, Message }` |
| GET | /api/payments/mock | công khai | cổng giả lập, chỉ bật khi chưa có mã VNPay |
| POST | /api/reservations | công khai | 409 khi khung giờ hết chỗ (`SLOT_CAPACITY`) |
| GET | /api/reservations/availability?date= | công khai | số chỗ còn mỗi khung giờ |
| GET | /api/reservations | đăng nhập | của tôi; admin thêm `?all=1` |
| POST | /api/reservations/:ref/cancel | đăng nhập | khách tự huỷ đặt bàn của mình |
| PATCH | /api/reservations/:ref/status | admin | `{ status: 'confirmed' \| 'cancelled' }` |
| POST | /api/contact | công khai | `{ name, email, topic, message }` lưu vào collection messages |
| GET | /api/admin/stats | admin | `?days=1..365`: tổng quan, doanh thu theo ngày, món bán chạy |
| GET, POST | /api/admin/menu | admin | xem tất cả món / thêm món |
| PATCH, DELETE | /api/admin/menu/:id | admin | sửa món / ẩn món (không xoá hẳn) |
| POST | /api/admin/uploads | admin | gửi thẳng nội dung ảnh (JPG, PNG, WebP, tối đa 5 MB), trả `{ url }` |
| GET | /api/admin/stock | admin | `{ ingredients, dishes, autoClose }`, mỗi món kèm `recipe`, `portions` (số phần còn nấu được), `missing` |
| POST | /api/admin/stock/ingredients | admin | `{ name, unit: 'g' \| 'ml' \| 'pcs', stock, low }` |
| PATCH, DELETE | /api/admin/stock/ingredients/:id | admin | sửa `name`, `stock`, `low` / xoá (409 khi còn món dùng) |
| PUT | /api/admin/stock/recipes/:dishId | admin | `{ recipe: [{ ingredient, qty }] }` cho một phần |
| POST | /api/admin/stock/dishes | admin | đóng/mở món `{ ids, soldOut }` |
| PUT | /api/admin/stock/settings | admin | `{ autoClose }` |
| POST | /api/admin/stock/chat | admin | chatbot kho `{ message, state }` → `{ reply, dishRows, quick, state }` |
| GET | /api/admin/messages | admin | tin nhắn liên hệ |
| PATCH, DELETE | /api/admin/messages/:id | admin | `{ read }` / xoá |

Lỗi trả về `{ error, fields? }`. Trạng thái đơn tự tăng mỗi `ORDER_ADVANCE_MS` (demo, mặc định 15 giây; 0 để tắt).

## Chatbot

`src/chat/engine.js` xử lý theo luật (tìm món, giá, giỏ hàng, đặt bàn, tra đơn). Câu nào luật không hiểu và có
`ANTHROPIC_API_KEY` thì chuyển sang Claude (`src/chat/claude.js`). Server không lưu hội thoại; trình duyệt gửi lại `state`.

Chatbot kho ở `src/chat/stock.js`, chỉ chạy theo luật. Mọi thay đổi kho và đóng/mở món đi qua `src/stock.js`.

## Realtime (Socket.IO)

Socket.IO chạy chung cổng 5000 (đường dẫn `/socket.io`, Vite proxy cả websocket).

| Sự kiện | Chiều | Ghi chú |
|---|---|---|
| `order:watch` (id, ack) | client → server | vào phòng của đơn; ack `{ order }` hoặc `{ error }`. Ai có mã đơn đều theo dõi được |
| `order:unwatch` (id) | client → server | rời phòng |
| `order:update` (order) | server → client | gửi cho người theo dõi đơn đó và admin |
| `order:new` (order) | server → admin | đơn mới. Admin gửi JWT ở `auth: { token }` khi kết nối |
| `stock:update` | server → admin | kho hoặc trạng thái đóng/mở món vừa đổi, trang admin tải lại `/api/admin/stock` |
| `admin:ready` | server → admin | đã xác nhận quyền admin, đã vào phòng `admins` |

Mọi thay đổi trạng thái phải đi qua `setOrderStatus(id, status)` trong `src/routes/orders.js`
(hoặc `PATCH /api/orders/:id/status`) để sự kiện được phát. Đặt `ORDER_ADVANCE_MS=0` để tắt tự tăng khi admin tự cập nhật.
