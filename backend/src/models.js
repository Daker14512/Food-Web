import mongoose from 'mongoose'

const { Schema, model } = mongoose

// Người dùng: _id là ObjectId, email không phân biệt hoa thường (lưu chữ thường)
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
  },
  { timestamps: true }
)

// Kho nguyên liệu: _id là tên không dấu (ví dụ tom-hum). Số lượng luôn lưu theo g, ml hoặc cái (pcs)
const ingredientSchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    aliases: { type: [String], default: [] }, // tên gọi khác để chatbot hiểu
    unit: { type: String, required: true, enum: ['g', 'ml', 'pcs'] },
    stock: { type: Number, default: 0, min: 0 },
    low: { type: Number, default: 0, min: 0 }, // còn từ mức này trở xuống thì báo sắp hết
  },
  { timestamps: true }
)

const recipeSchema = new Schema(
  { ingredient: { type: String, ref: 'Ingredient', required: true }, qty: { type: Number, required: true, min: 0.01 } },
  { _id: false }
)

// Cài đặt chung, chỉ có một bản ghi _id = 'main'
const settingSchema = new Schema({
  _id: { type: String, default: 'main' },
  autoClose: { type: Boolean, default: false }, // tự đóng món ngay khi kho không đủ nấu một phần
})

// Món ăn: _id là số (0, 1, 2…) để giỏ hàng cũ trên trình duyệt vẫn khớp
const dishSchema = new Schema(
  {
    _id: { type: Number, required: true },
    category: { type: String, required: true, enum: ['Starters', 'Mains', 'Desserts', 'Drinks'] },
    emoji: { type: String, default: '' },
    // Ảnh món: /dishes/ten.webp (có sẵn trong frontend/public) hoặc /api/uploads/... (admin tải lên)
    image: { type: String, default: '' },
    name: { type: String, required: true, trim: true },
    desc: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    signature: { type: Boolean, default: false },
    available: { type: Boolean, default: true },
    // Tạm đóng vì hết nguyên liệu: khách vẫn thấy món nhưng không đặt được. Khác với available=false (ẩn hẳn khỏi menu)
    soldOut: { type: Boolean, default: false },
    // Nguyên liệu cho MỘT phần. Trống = chưa có công thức, kho không theo dõi món này
    recipe: { type: [recipeSchema], default: [] },
    sort: { type: Number, default: 0 },
  },
  { timestamps: true }
)

const promoSchema = new Schema({
  _id: { type: String, uppercase: true, trim: true }, // mã, ví dụ AURELIA10
  rate: { type: Number, required: true, min: 0.01, max: 0.99 },
  active: { type: Boolean, default: true },
})

const itemSchema = new Schema(
  { id: Number, name: String, emoji: String, price: Number, qty: Number },
  { _id: false }
)

// Đơn hàng: _id là mã ngắn AU-XXXXXX
const orderSchema = new Schema(
  {
    _id: { type: String, required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    items: { type: [itemSchema], required: true },
    promo: { type: String, default: null },
    totals: {
      sub: Number,
      disc: Number,
      service: Number,
      total: Number,
      count: Number,
    },
    customer: {
      name: String,
      phone: String,
      address: String,
      note: { type: String, default: '' },
      pay: { type: String, enum: ['cod', 'vnpay'], default: 'cod' },
    },
    // Đã trừ nguyên liệu trong kho cho đơn này chưa
    stockTaken: { type: Boolean, default: false },
    // 0 nhận đơn, 1 đang nấu, 2 đang giao, 3 đã giao
    status: { type: Number, min: 0, max: 3, default: 0 },
    payment: {
      // COD: unpaid tới khi giao. VNPay: pending -> paid | failed
      status: { type: String, enum: ['unpaid', 'pending', 'paid', 'failed'], default: 'unpaid' },
      amountVnd: Number,
      txnRef: { type: String, index: true, sparse: true },
      txnNo: String,
      bankCode: String,
      paidAt: Date,
    },
  },
  { timestamps: true }
)
orderSchema.index({ createdAt: -1 })
orderSchema.index({ status: 1, updatedAt: 1 })

// Đặt bàn: _id là mã ngắn RS-XXXXXX
const reservationSchema = new Schema(
  {
    _id: { type: String, required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    name: { type: String, required: true },
    phone: { type: String, required: true },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD giờ VN
    time: { type: String, required: true },
    guests: { type: Number, required: true, min: 1, max: 10 },
    status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
  },
  { timestamps: true }
)

// Tin nhắn từ trang Contact
const messageSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    topic: { type: String, default: 'General inquiry' },
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
)
messageSchema.index({ createdAt: -1 })

// Đánh giá món: mỗi khách một đánh giá cho mỗi món, gửi lại thì ghi đè
const reviewSchema = new Schema(
  {
    dish: { type: Number, required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '' },
  },
  { timestamps: true }
)
reviewSchema.index({ dish: 1, user: 1 }, { unique: true })

export const User = model('User', userSchema)
export const Dish = model('Dish', dishSchema)
export const Ingredient = model('Ingredient', ingredientSchema)
export const Setting = model('Setting', settingSchema)
export const Promo = model('Promo', promoSchema)
export const Order = model('Order', orderSchema)
export const Reservation = model('Reservation', reservationSchema)
export const Message = model('Message', messageSchema)
export const Review = model('Review', reviewSchema)
export const models = { User, Dish, Ingredient, Setting, Promo, Order, Reservation, Message, Review }
