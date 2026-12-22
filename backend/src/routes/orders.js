import { Router } from 'express'
import { optionalAuth, requireAuth, requireAdmin } from '../auth.js'
import { config } from '../config.js'
import { Dish, Order } from '../models.js'
import { findPromo } from './promos.js'
import { HttpError, PHONE_RE, round2, shortId, str } from '../util.js'
import { bus } from '../events.js'
import { takeStock } from '../stock.js'

export const STEPS = ['Order received', 'Preparing your dishes', 'Out for delivery', 'Delivered']
export const ORDER_ID_RE = /^AU-[A-Z2-9]{6}$/

export const toOrder = (o) => ({
  id: o._id,
  items: o.items.map(({ id, name, emoji, price, qty }) => ({ id, name, emoji, price, qty })),
  promo: o.promo,
  totals: { sub: o.totals.sub, disc: o.totals.disc, service: o.totals.service, total: o.totals.total, count: o.totals.count },
  customer: {
    name: o.customer.name,
    phone: o.customer.phone,
    address: o.customer.address,
    note: o.customer.note || '',
    pay: o.customer.pay,
  },
  status: o.status,
  payment: {
    status: o.payment?.status || 'unpaid',
    ...(o.payment?.amountVnd && { amountVnd: o.payment.amountVnd }),
    ...(o.payment?.paidAt && { paidAt: new Date(o.payment.paidAt).getTime() }),
  },
  createdAt: new Date(o.createdAt).getTime(),
  updatedAt: new Date(o.updatedAt).getTime(),
})

export async function getOrder(id) {
  const o = await Order.findById(id).lean()
  return o ? toOrder(o) : null
}

// Mọi thay đổi trạng thái đơn đi qua đây để Socket.IO báo cho khách và admin.
// GIẢ ĐỊNH: đơn COD coi như đã thu tiền khi giao xong (status 3)
export async function setOrderStatus(id, status) {
  const upd = await Order.findOneAndUpdate({ _id: id, status: { $ne: status } }, { $set: { status } }, { returnDocument: 'after' }).lean()
  if (upd && status === 3 && upd.customer.pay === 'cod' && upd.payment?.status !== 'paid') {
    await Order.updateOne({ _id: id }, { $set: { 'payment.status': 'paid', 'payment.paidAt': new Date() } })
  }
  const order = await getOrder(id)
  if (order && upd) bus.emit('order:updated', order)
  return order
}

// Cập nhật thông tin thanh toán và báo realtime (dùng cho VNPay)
export async function setPayment(id, payment) {
  const $set = Object.fromEntries(Object.entries(payment).map(([k, v]) => [`payment.${k}`, v]))
  const o = await Order.findByIdAndUpdate(id, { $set }, { returnDocument: 'after' }).lean()
  if (!o) return null
  const order = toOrder(o)
  bus.emit('order:updated', order)
  if (payment.status === 'paid') await takeStock(id)
  return order
}

const r = Router()

// Đặt đơn: khách vãng lai cũng được đặt, nếu đã đăng nhập thì gắn vào tài khoản
r.post('/', optionalAuth, async (req, res) => {
  const body = req.body || {}
  const c = body.customer || {}
  const customer = {
    name: str(c.name).slice(0, 80),
    phone: str(c.phone),
    address: str(c.address).slice(0, 300),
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
  const dishes = new Map(
    (await Dish.find({ _id: { $in: [...qty.keys()] }, available: true }).lean()).map((d) => [d._id, d])
  )
  const items = [...qty].map(([id, q]) => {
    const d = dishes.get(id)
    if (!d) throw new HttpError(400, `A dish in your cart is no longer available (#${id})`)
    if (d.soldOut) throw new HttpError(400, `${d.name} is sold out right now. Please remove it from your cart to continue`)
    return { id: d._id, name: d.name, emoji: d.emoji, price: d.price, qty: q }
  })

  let promo = null
  if (body.promo) {
    promo = await findPromo(body.promo)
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

  const o = await Order.create({
    _id: shortId('AU'),
    user: req.user?.id ?? null,
    items,
    promo: promo?.code ?? null,
    totals,
    customer,
    payment: { status: customer.pay === 'vnpay' ? 'pending' : 'unpaid' },
  })
  const order = toOrder(o.toObject())
  bus.emit('order:created', order)
  // Đơn VNPay chỉ trừ kho khi đã trả tiền (setPayment), vì khách có thể bỏ giữa chừng
  if (customer.pay === 'cod') await takeStock(order.id)
  res.status(201).json(order)
})

// Đơn của tôi. Admin thêm ?all=1 để xem mọi đơn (200 đơn mới nhất)
r.get('/', requireAuth, async (req, res) => {
  const q = req.user.role === 'admin' && req.query.all ? {} : { user: req.user.id }
  const rows = await Order.find(q).sort({ createdAt: -1 }).limit(200).lean()
  res.json(rows.map(toOrder))
})

// GIẢ ĐỊNH: ai có mã đơn đều xem được (để khách vãng lai theo dõi đơn). Mã 6 ký tự ngẫu nhiên nên khó đoán
r.get('/:id', async (req, res) => {
  const id = req.params.id.toUpperCase()
  const order = ORDER_ID_RE.test(id) ? await getOrder(id) : null
  if (!order) throw new HttpError(404, 'Order not found')
  res.json(order)
})

r.patch('/:id/status', requireAdmin, async (req, res) => {
  const status = Number(req.body?.status)
  if (!Number.isInteger(status) || status < 0 || status > 3) throw new HttpError(400, 'Status must be 0 to 3')
  const order = await setOrderStatus(req.params.id.toUpperCase(), status)
  if (!order) throw new HttpError(404, 'Order not found')
  res.json(order)
})

// Demo: tự đẩy trạng thái đơn lên 1 bước sau mỗi `ms` (ORDER_ADVANCE_MS=0 để tắt khi admin tự cập nhật).
// Đơn VNPay chỉ bắt đầu chạy sau khi đã thanh toán.
export function startOrderTicker(ms) {
  if (!ms) return () => {}
  let busy = false
  const tick = async () => {
    if (busy) return
    busy = true
    try {
      const due = await Order.find({
        status: { $lt: 3 },
        updatedAt: { $lte: new Date(Date.now() - ms) },
        $or: [{ 'customer.pay': 'cod' }, { 'payment.status': 'paid' }],
      })
        .select('_id status')
        .lean()
      for (const o of due) await setOrderStatus(o._id, o.status + 1)
    } catch (e) {
      console.error('order ticker:', e.message)
    } finally {
      busy = false
    }
  }
  const t = setInterval(tick, Math.min(ms, 1000))
  t.unref()
  return () => clearInterval(t)
}

export default r
