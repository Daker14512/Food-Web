# Aurelia — website nhà hàng

React 19 + Vite + Tailwind (frontend) · Express 5 + **MongoDB (Mongoose)** + Socket.IO (backend).
Cảnh 3D bằng **three.js**, ảnh món thật, **chatbot** tiếng Việt và tiếng Anh.

Có sẵn: menu, giỏ hàng, mã giảm giá, đặt món (COD hoặc **VNPay**), theo dõi đơn realtime, đặt bàn (giới hạn chỗ mỗi khung giờ),
nút chuyển **chế độ sáng/tối** (nhớ lựa chọn trên trình duyệt; màu nằm trong `frontend/src/index.css`),
form liên hệ, tài khoản khách, trang chi tiết và đánh giá món, xem và huỷ đặt bàn của mình,
và trang **admin** (dashboard doanh thu, quản lý đơn, đặt bàn, menu kèm tải ảnh món, **kho nguyên liệu kèm chatbot kho**, tin nhắn).

Không có module native nào phải build (không cần node-gyp, Python hay Visual Studio).

## 1. Cần cài trước

- **Node.js 22 trở lên** (khuyên dùng bản LTS mới nhất): https://nodejs.org
- **MongoDB**, chọn một trong hai:
  - **Cài trên máy**: MongoDB Community Server cho Windows: https://www.mongodb.com/try/download/community
    (chọn "Install MongoDB as a Service" để nó tự chạy; nên cài kèm MongoDB Compass để xem dữ liệu).
  - **MongoDB Atlas** (cloud, có gói miễn phí): https://www.mongodb.com/cloud/atlas
    Tạo cluster → Database Access tạo user → Network Access thêm IP của bạn → Connect → Drivers → copy chuỗi `mongodb+srv://...`

## 2. Chạy lần đầu (Windows: mở Command Prompt hoặc PowerShell trong thư mục dự án)

```bash
npm run setup                              # cài thư viện cho backend và frontend
copy backend\.env.example backend\.env     # macOS/Linux: cp backend/.env.example backend/.env
```

Mở `backend\.env`:
- MongoDB trên máy: giữ nguyên `MONGODB_URI=mongodb://127.0.0.1:27017/aurelia`
- Atlas: thay bằng chuỗi của bạn, **thêm `/aurelia`** sau `.mongodb.net`, ví dụ
  `MONGODB_URI=mongodb+srv://user:matkhau@cluster0.abcde.mongodb.net/aurelia?retryWrites=true&w=majority`
- Đổi `JWT_SECRET` thành một chuỗi bất kỳ.

Nạp database có sẵn (thư mục `database/`):

```bash
npm run db:import      # nạp đúng dữ liệu trong database/*.json
# hoặc
npm run db:seed        # tạo dữ liệu demo mới theo ngày hôm nay (dashboard có số liệu 30 ngày gần nhất)
```

Chạy web:

```bash
npm run dev
```

Mở **http://localhost:5173**. (API chạy ở cổng 5000, Vite tự chuyển `/api` sang.)

## 3. Tài khoản có sẵn

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Admin | admin@aurelia.vn | admin123 (đổi bằng `ADMIN_PASSWORD` trước khi nạp DB) |
| Khách | khach@aurelia.vn | khach123 |

Mã giảm giá: **AURELIA10** (giảm 10%). Admin vào **http://localhost:5173/admin**.

## 4. Thanh toán VNPay

- **Mặc định (chưa điền mã VNPay)**: chọn VNPay khi đặt món sẽ mở trang **cổng giả lập** có nút "Thanh toán thành công"
  và "Huỷ giao dịch" để demo trọn luồng. Không có tiền thật.
- **Sandbox thật**: đăng ký tài khoản test tại https://sandbox.vnpayment.vn/devreg/ , VNPay gửi mail có
  `vnp_TmnCode` và `vnp_HashSecret`. Điền vào `backend\.env`:
  ```
  VNPAY_TMN_CODE=MA_CUA_BAN
  VNPAY_HASH_SECRET=CHUOI_BI_MAT
  ```
  Khởi động lại. Thẻ test sandbox (ngân hàng NCB) có trong mail / trang hướng dẫn của VNPay.
- Giá menu đang là USD, khi thanh toán quy đổi sang VND theo `USD_TO_VND` (mặc định 25.000).
- Đơn VNPay chỉ bắt đầu được chế biến (tự chuyển trạng thái) sau khi thanh toán xong. Chưa trả thì khách có nút
  "Pay with VNPay" ở trang theo dõi đơn.
- Khi đưa lên host thật: đặt `APP_URL=https://ten-mien-cua-ban` và khai báo IPN URL
  `https://ten-mien-cua-ban/api/payments/vnpay/ipn` trong trang quản trị VNPay.

## 5. Three.js, ảnh và chatbot

**Cảnh 3D** nằm trong `frontend/src/three/`: bàn xoay món ở trang chủ (`heroScene`), tường ảnh cong (`wallScene`),
ảnh món nghiêng theo chuột ở trang chi tiết (`dishScene`). three.js chỉ tải khi cần. Máy không có WebGL hoặc bật
"giảm chuyển động" thì web tự chuyển sang ảnh tĩnh.

**Ảnh** là ảnh chụp thật từ Flickr (giấy phép CC BY 2.0), minh hoạ cho món chứ không phải ảnh món của nhà hàng.
Giấy phép yêu cầu ghi tên tác giả, nên hãy giữ trang `/credits` khi còn dùng các ảnh này.
Thay bằng ảnh của bạn: Admin → Menu → Edit → Upload photo (JPG, PNG, WebP, tối đa 5 MB). Ảnh tải lên lưu ở
`backend/uploads/`; thư mục này không nằm trong git hay `db:export`, nhớ sao lưu riêng.

**Chatbot** gợi ý món, lọc theo giá, thêm vào giỏ, đặt bàn, tra đơn, trả lời giờ mở cửa và địa chỉ.
- Mặc định chạy bằng bộ trả lời dựng sẵn, miễn phí, không cần khoá.
- Muốn bot trả lời cả câu hỏi tự do: điền `ANTHROPIC_API_KEY` trong `backend\.env` rồi khởi động lại
  (lấy khoá tại https://platform.claude.com, tính phí theo lượt dùng). Đổi model bằng `CHAT_MODEL`.
- Phần này mới được thử với máy chủ giả lập, chưa thử với khoá thật.

### Kho nguyên liệu và chatbot kho (admin)

Trang **Admin → Stock** và nút chat ở góc phải mọi trang admin. Nhắn cho chatbot bằng tiếng Việt hoặc tiếng Anh:

| Việc | Ví dụ |
|---|---|
| Nhập, xuất, kiểm kho | `nhập 5kg bò, 2kg tôm sú` · `trừ 300g cá hồi` · `tôm hùm còn 4 con` · `hết sò điệp` |
| Hỏi kho | `còn bao nhiêu bơ?` · `tình hình kho` · `món nào hết nguyên liệu?` · `công thức món Tiramisu` |
| Đóng, mở món | `đóng món Peking Duck` · `đóng các món hết nguyên liệu` · `mở lại các món đủ nguyên liệu` |
| Khác | `báo khi bò dưới 1kg` · `thêm nguyên liệu mới Húng quế 500g` · `bật tự đóng món` · `hoàn tác` |

- Mỗi đơn tự trừ kho theo công thức món: đơn COD trừ ngay, đơn VNPay trừ khi đã trả tiền.
- Món bị đóng vẫn hiện trên menu với chữ "Sold out" nhưng không đặt được. "Hide" ở Admin → Menu thì ẩn hẳn.
- Mặc định chatbot chỉ báo và admin là người đóng món. Bật "tự đóng món" thì món đóng ngay khi không đủ nguyên liệu cho một phần.
  Việc mở lại luôn do admin làm.
- **Tồn kho và công thức có sẵn là số ước lượng**, hãy sửa lại theo thực tế ở Admin → Stock. DB cũ được thêm kho mẫu ở lần chạy đầu, dữ liệu đang có giữ nguyên.
- Chatbot kho chạy theo luật, không cần khoá API.

## 6. Chạy bản hoàn chỉnh (một cổng duy nhất)

```bash
npm run build      # build frontend ra frontend/dist
npm start          # backend phục vụ cả web lẫn API ở http://localhost:5000
```

## 7. Database

| Lệnh | Việc làm |
|---|---|
| `npm run db:import` | **Xoá sạch** rồi nạp lại từ `database/*.json` |
| `npm run db:export` | Xuất DB hiện tại ra `database/*.json` (sao lưu / gửi cho người khác) |
| `npm run db:seed` | **Xoá sạch** rồi tạo dữ liệu demo mới (123 đơn trong 30 ngày, 30 lượt đặt bàn, 3 tin nhắn) |
| `npm run db:reset` | **Xoá sạch**, chỉ giữ menu, mã giảm giá và tài khoản admin |

Collections: `users`, `dishes`, `ingredients`, `settings`, `promos`, `orders`, `reservations`, `messages`, `reviews`.
File JSON ở dạng MongoDB Extended JSON nên cũng mở/nhập được bằng MongoDB Compass
(Add Data → Import JSON) hoặc `mongoimport --jsonArray`.
Nếu DB trống hoàn toàn, lần chạy server đầu tiên tự tạo menu, mã giảm giá và tài khoản admin.

## 8. Kiểm tra

```bash
npm test     # 33 test API, realtime, chatbot và kho, cần MongoDB đang chạy (dùng DB riêng aurelia_test_*)
```

Đổi máy chủ test bằng biến `MONGODB_TEST_URI` (mặc định `mongodb://127.0.0.1:27017`).

## 9. Lỗi hay gặp

- **"Không kết nối được MongoDB"**: MongoDB trên máy chưa chạy (Windows: mở Services → MongoDB Server → Start),
  hoặc với Atlas: sai mật khẩu, chưa thêm IP ở Network Access, hoặc mật khẩu có ký tự đặc biệt (`@`, `#`…) chưa mã hoá URL.
- **Cổng 5000 hoặc 5173 đã bị dùng**: đổi `PORT` trong `.env` (nhớ sửa luôn cổng trong `frontend/vite.config.js`).
- **Trang trắng / "Cannot reach the server"**: backend chưa chạy, xem log `[api]` trong cửa sổ `npm run dev`.

## Cấu trúc

```
backend/    API Express + Mongoose (src/models.js là schema), scripts/db.js là công cụ seed/import/export
frontend/   React + Vite
database/   Dữ liệu MongoDB xuất sẵn (JSON)
scripts/    dev.js chạy cùng lúc backend và frontend
```

Chi tiết API xem `backend/README.md`.
