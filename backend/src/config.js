export const config = {
  port: Number(process.env.PORT) || 5000,
  // GIẢ ĐỊNH: secret mặc định chỉ dùng khi dev, production phải đặt JWT_SECRET
  jwtSecret: process.env.JWT_SECRET || 'aurelia-dev-secret',
  dbFile: process.env.DB_FILE || 'data/aurelia.db',
  adminPassword: process.env.ADMIN_PASSWORD || 'admin123',
  orderAdvanceMs: process.env.ORDER_ADVANCE_MS === undefined ? 15000 : Number(process.env.ORDER_ADVANCE_MS),
  serviceRate: 0.05,
}

if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET is required in production')
}
