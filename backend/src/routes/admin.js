import { Router } from 'express'
import { requireAdmin } from '../auth.js'
import { Message, Order, Reservation } from '../models.js'
import { round2, todayVN } from '../util.js'
import { adminMenu } from './menu.js'
import { adminMessages } from './contact.js'
import { adminUploads } from './uploads.js'
import { adminStock } from './stock.js'

const DAY = 86400000

// Danh sách ngày (YYYY-MM-DD, giờ VN) từ `days - 1` ngày trước đến hôm nay
export function lastDays(days, now = new Date()) {
  const end = Date.parse(todayVN(now))
  return Array.from({ length: days }, (_, i) => new Date(end - (days - 1 - i) * DAY).toISOString().slice(0, 10))
}

// Đơn được tính doanh thu: COD, hoặc VNPay đã thanh toán.
// GIẢ ĐỊNH: đơn VNPay chưa trả / trả lỗi không tính doanh thu
const COUNTED = { $or: [{ 'customer.pay': 'cod' }, { 'payment.status': 'paid' }] }

const r = Router()
r.use('/menu', adminMenu)
r.use('/messages', adminMessages)
r.use('/uploads', adminUploads)
r.use('/stock', adminStock)
r.use(requireAdmin)

// Số liệu cho dashboard. ?days=7|30|90 (mặc định 30)
r.get('/stats', async (req, res) => {
  const days = Math.min(Math.max(Number.parseInt(req.query.days, 10) || 30, 1), 365)
  const dates = lastDays(days)
  const since = new Date(`${dates[0]}T00:00:00+07:00`)
  const today = dates.at(-1)

  const [rows, resvToday, upcoming, open, unread] = await Promise.all([
    Order.find({ createdAt: { $gte: since }, ...COUNTED })
      .select('items totals status customer.pay createdAt')
      .lean(),
    Reservation.aggregate([
      { $match: { status: 'confirmed', date: today } },
      { $group: { _id: null, n: { $sum: 1 }, guests: { $sum: '$guests' } } },
    ]),
    Reservation.countDocuments({ status: 'confirmed', date: { $gte: today } }),
    // Đơn đang xử lý tính trên toàn bộ, không chỉ trong khoảng ngày đã chọn
    Order.countDocuments({ status: { $lt: 3 } }),
    Message.countDocuments({ read: false }),
  ])

  const daily = new Map(dates.map((d) => [d, { date: d, revenue: 0, orders: 0 }]))
  const dishes = new Map()
  const byStatus = [0, 0, 0, 0]
  const byPay = { cod: 0, vnpay: 0 }
  let revenue = 0
  for (const o of rows) {
    const total = o.totals.total
    const d = daily.get(todayVN(o.createdAt))
    if (d) {
      d.revenue += total
      d.orders += 1
    }
    revenue += total
    byStatus[o.status] += 1
    byPay[o.customer.pay] = (byPay[o.customer.pay] || 0) + total
    for (const it of o.items) {
      const x = dishes.get(it.id) || { id: it.id, name: it.name, emoji: it.emoji, qty: 0, revenue: 0 }
      x.qty += it.qty
      x.revenue += it.price * it.qty
      dishes.set(it.id, x)
    }
  }

  const t = daily.get(today)
  res.json({
    days,
    summary: {
      revenue: round2(revenue),
      orders: rows.length,
      avgOrder: rows.length ? round2(revenue / rows.length) : 0,
      todayRevenue: round2(t.revenue),
      todayOrders: t.orders,
      openOrders: open,
      reservationsToday: resvToday[0]?.n || 0,
      guestsToday: resvToday[0]?.guests || 0,
      upcomingReservations: upcoming,
      unreadMessages: unread,
    },
    daily: [...daily.values()].map((d) => ({ ...d, revenue: round2(d.revenue) })),
    topDishes: [...dishes.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8)
      .map((x) => ({ ...x, revenue: round2(x.revenue) })),
    byStatus,
    byPay: { cod: round2(byPay.cod), vnpay: round2(byPay.vnpay) },
  })
})

export default r
