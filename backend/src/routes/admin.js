import { Router } from 'express'
import { requireAdmin } from '../auth.js'
import { round2, todayVN } from '../util.js'

const DAY = 86400000

// Danh sách ngày (YYYY-MM-DD, giờ VN) từ `days - 1` ngày trước đến hôm nay
export function lastDays(days, now = new Date()) {
  const end = Date.parse(todayVN(now))
  return Array.from({ length: days }, (_, i) => new Date(end - (days - 1 - i) * DAY).toISOString().slice(0, 10))
}

const r = Router()
r.use(requireAdmin)

// Số liệu cho dashboard. ?days=7|30|90 (mặc định 30)
// GIẢ ĐỊNH: doanh thu tính mọi đơn đã đặt (chưa có trạng thái huỷ đơn), theo cột total (đã trừ giảm giá, cộng phí phục vụ)
r.get('/stats', (req, res) => {
  const db = req.app.locals.db
  const days = Math.min(Math.max(Number.parseInt(req.query.days, 10) || 30, 1), 365)
  const dates = lastDays(days)
  const since = Date.parse(`${dates[0]}T00:00:00+07:00`)
  const today = dates.at(-1)

  const rows = db
    .prepare('SELECT items, total, status, pay, created_at FROM orders WHERE created_at >= ?')
    .all(since)

  const daily = new Map(dates.map((d) => [d, { date: d, revenue: 0, orders: 0 }]))
  const dishes = new Map()
  const byStatus = [0, 0, 0, 0]
  const byPay = { cod: 0, vnpay: 0 }
  let revenue = 0
  for (const o of rows) {
    const d = daily.get(todayVN(new Date(o.created_at)))
    if (d) {
      d.revenue += o.total
      d.orders += 1
    }
    revenue += o.total
    byStatus[o.status] += 1
    byPay[o.pay] = (byPay[o.pay] || 0) + o.total
    for (const it of JSON.parse(o.items)) {
      const x = dishes.get(it.id) || { id: it.id, name: it.name, emoji: it.emoji, qty: 0, revenue: 0 }
      x.qty += it.qty
      x.revenue += it.price * it.qty
      dishes.set(it.id, x)
    }
  }

  const t = daily.get(today)
  const resv = db
    .prepare(
      `SELECT COUNT(*) AS n, COALESCE(SUM(guests), 0) AS guests FROM reservations
       WHERE status = 'confirmed' AND date = ?`
    )
    .get(today)
  const upcoming = db
    .prepare("SELECT COUNT(*) AS n FROM reservations WHERE status = 'confirmed' AND date >= ?")
    .get(today).n
  // Đơn đang xử lý tính trên toàn bộ, không chỉ trong khoảng ngày đã chọn
  const open = db.prepare('SELECT COUNT(*) AS n FROM orders WHERE status < 3').get().n

  res.json({
    days,
    summary: {
      revenue: round2(revenue),
      orders: rows.length,
      avgOrder: rows.length ? round2(revenue / rows.length) : 0,
      todayRevenue: round2(t.revenue),
      todayOrders: t.orders,
      openOrders: open,
      reservationsToday: resv.n,
      guestsToday: resv.guests,
      upcomingReservations: upcoming,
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
