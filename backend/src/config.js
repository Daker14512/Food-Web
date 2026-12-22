import 'dotenv/config'

const num = (v, d) => (v === undefined || v === '' ? d : Number(v))

export const config = {
  port: num(process.env.PORT, 5000),
  // GIẢ ĐỊNH: secret mặc định chỉ dùng khi dev, production phải đặt JWT_SECRET
  jwtSecret: process.env.JWT_SECRET || 'aurelia-dev-secret',
  // MongoDB trên máy (mặc định) hoặc chuỗi kết nối MongoDB Atlas
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/aurelia',
  adminPassword: process.env.ADMIN_PASSWORD || 'admin123',
  orderAdvanceMs: num(process.env.ORDER_ADVANCE_MS, 15000),
  serviceRate: 0.05,
  // Địa chỉ public của web (link quay về sau khi thanh toán VNPay). Để trống thì lấy theo địa chỉ trình duyệt đang mở
  appUrl: (process.env.APP_URL || '').replace(/\/$/, ''),
  // Chatbot: có ANTHROPIC_API_KEY thì câu hỏi tự do được Claude trả lời, không có vẫn chạy bằng bộ trả lời dựng sẵn
  chat: {
    apiKey: process.env.ANTHROPIC_API_KEY || '',
    model: process.env.CHAT_MODEL || 'claude-opus-5-6',
  },
  vnpay: {
    tmnCode: process.env.VNPAY_TMN_CODE || '',
    hashSecret: process.env.VNPAY_HASH_SECRET || '',
    url: process.env.VNPAY_URL || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
    // GIẢ ĐỊNH: giá menu tính bằng USD, VNPay chỉ nhận VND nên quy đổi theo tỉ giá cố định này
    usdToVnd: num(process.env.USD_TO_VND, 25000),
  },
}

// Không có mã VNPay thì chạy cổng thanh toán giả lập (trang /api/payments/mock)
config.vnpay.mock = !(config.vnpay.tmnCode && config.vnpay.hashSecret)

if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET is required in production')
}
