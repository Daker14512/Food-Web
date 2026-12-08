import { Router } from 'express'
import { optionalAuth, requireAuth, requireAdmin } from '../auth.js'
import { config } from '../config.js'
import { findPromo } from './promos.js'
import { HttpError, PHONE_RE, round2, shortId, str } from '../util.js'
import { bus } from '../events.js'

export const STEPS = ['Order received', 'Preparing your dishes', 'Out for delivery', 'Delivered']

const toOrder = (o) => ({
  id: o.id,
  items: JSON.parse(o.items),
  promo: o.promo,
  totals: { sub: o.sub, disc: o.disc, service: o.service, total: o.total, count: o.count },
  customer: { name: o.customer_name, phone: o.phone, address: o.address, note: o.note, pay: o.pay },
  status: o.status,
  createdAt: o.created_at,
  updatedAt: o.updated_at,
})

export function getOrder(db, id) {
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(id)
  return o ? toOrder(o) : null
}

// Mọi thay đổi trạng thái đơn đi qua đây để Socket.IO báo cho khách và admin.
// Trang admin (thread khác) cũng nên gọi hàm này hoặc PATCH /api/orders/:id/status
export function setOrderStatus(db, id, status) {
  const info = db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ? AND status != ?').run(status, Date.now(), id, status)
  const order = getOrder(db, id)
  if (order && info.changes) bus.emit('order:updated', order)
  return order
}

const r = Router()

// Đặt đơn: khách vãng lai cũng được đặt, nếu đã đăng nhập thì gắn vào tài khoản
r.post('/', optionalAuth, (req, res) => {
  const db = req.app.locals.db
  const body = req.body || {}
  const c = body.customer || {}
  const customer = {
    name: str(c.name),
    phone: str(c.phone),
    address: str(c.address),
    note: str(c.note).slice(0, 500),
    pay: c.pay === 'vnpay' ? 'vnpay' : 'cod',
  }
  const fields = {}
  if (!customer.name) fields.name = 'Please enter your name'
  if (!PHONE_RE.test(customer.phone)) fields.phone = 'Enter a valid phone number'
  if (customer.address.length < 8) fields.address = 'Please enter a full address'
  if (Object.keys(fields).length) throw new HttpError(400, 'Please check your details', fields)

  // Gộp món trùng và lấy giá từ DB, không tin giá gửi từ trình duyệt
  if (!Array.isArray(body.items) || !body.items.length) throw new HttpError(400, 'Your cart is empty')
  const qty = new Map()
  for (const it of body.items) {
    const id = Number(it?.id)
    const q = Number(it?.qty)
    if (!Number.isInteger(id) || !Number.isInteger(q) || q < 1 || q > 50) {
      throw new HttpError(400, 'Invalid cart item')
    }
    qty.set(id, (qty.get(id) || 0) + q)
  }
  const getDish = db.prepare('SELECT * FROM dishes WHERE id = ? AND available = 1')
  const items = [...qty].map(([id, q]) => {
    const d = getDish.get(id)
    if (!d) throw new HttpError(400, `A dish in your cart is no longer available (#${id})`)
    return { id: d.id, name: d.name, emoji: d.emoji, price: d.price, qty: q }
  })

  let promo = null
  if (body.promo) {
    promo = findPromo(db, body.promo)
    if (!promo) throw new HttpError(400, 'Invalid promo code')
  }

  const sub = items.reduce((a, i) => a + i.price * i.qty, 0)
  const disc = promo ? sub * promo.rate : 0
  const service = (sub - disc) * config.serviceRate
  const totals = {
    sub: round2(sub),
    disc: round2(disc),
    service: round2(service),
    total: round2(sub - disc + service),
    count: items.reduce((a, i) => a + i.qty, 0),
  }

  const id = shortId('AU')
  const now = Date.now()
  db.prepare(
    `INSERT INTO orders (id, user_id, items, promo, sub, disc, service, total, count,
       customer_name, phone, address, note, pay, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  ).run(
    id, req.user?.id ?? null, JSON.stringify(items), promo?.code ?? null,
    totals.sub, totals.disc, totals.service, totals.total, totals.count,
    customer.name, customer.phone, customer.address, customer.note, customer.pay, now, now
  )
  const order = getOrder(db, id)
  bus.emit('order:created', order)
  res.status(201).json(order)
})

// Đơn của tôi. Admin thêm ?all=1 để xem mọi đơn
r.get('/', requireAuth, (req, res) => {
  const db = req.app.locals.db
  const rows =
    req.user.role === 'admin' && req.query.all
      ? db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 200').all()
      : db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id)
  res.json(rows.map(toOrder))
})

// GIẢ ĐỊNH: ai có mã đơn đều xem được (để khách vãng lai theo dõi đơn). Mã 6 ký tự ngẫu nhiên nên khó đoán
r.get('/:id', (req, res) => {
  const o = req.app.locals.db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id.toUpperCase())
  if (!o) throw new HttpError(404, 'Order not found')
  res.json(toOrder(o))
})

r.patch('/:id/status', requireAdmin, (req, res) => {
  const db = req.app.locals.db
  const status = Number(req.body?.status)
  if (!Number.isInteger(status) || status < 0 || status > 3) throw new HttpError(400, 'Status must be 0 to 3')
  const order = setOrderStatus(db, req.params.id.toUpperCase(), status)
  if (!order) throw new HttpError(404, 'Order not found')
  res.json(order)
})

// Demo: tự đẩy trạng thái đơn lên 1 bước sau mỗi `ms` (đặt ORDER_ADVANCE_MS=0 để tắt khi admin tự cập nhật).
// Đi qua setOrderStatus nên khách thấy ngay qua Socket.IO
export function startOrderTicker(db, ms) {
  if (!ms) return () => {}
  const due = db.prepare('SELECT id, status FROM orders WHERE status < 3 AND updated_at <= ?')
  const tick = () => {
    for (const o of due.all(Date.now() - ms)) setOrderStatus(db, o.id, o.status + 1)
  }
  const t = setInterval(tick, Math.min(ms, 1000))
  t.unref()
  return () => clearInterval(t)
}

export default r
