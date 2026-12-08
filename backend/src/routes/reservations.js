import { Router } from 'express'
import { optionalAuth, requireAdmin, requireAuth } from '../auth.js'
import { HttpError, PHONE_RE, shortId, str, todayVN } from '../util.js'

// Khớp với danh sách giờ trên trang Reservation
export const TIMES = ['6:00 PM', '6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM']

const toRes = (x) => ({
  ref: x.id,
  name: x.name,
  phone: x.phone,
  date: x.date,
  time: x.time,
  guests: x.guests,
  status: x.status,
  createdAt: x.created_at,
})

const r = Router()

r.post('/', optionalAuth, (req, res) => {
  const db = req.app.locals.db
  const b = req.body || {}
  const f = { name: str(b.name), phone: str(b.phone), date: str(b.date), time: str(b.time), guests: Number(b.guests) }
  const fields = {}
  if (!f.name) fields.name = 'Please enter your name'
  if (!PHONE_RE.test(f.phone)) fields.phone = 'Enter a valid phone number'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date) || f.date < todayVN()) fields.date = 'Choose a date from today onward'
  if (!TIMES.includes(f.time)) fields.time = 'Choose a time from the list'
  if (!Number.isInteger(f.guests) || f.guests < 1 || f.guests > 10) fields.guests = 'Guests must be 1 to 10'
  if (Object.keys(fields).length) throw new HttpError(400, 'Please check your details', fields)

  // GIẢ ĐỊNH: chưa giới hạn số bàn mỗi khung giờ, mọi yêu cầu hợp lệ đều được xác nhận
  const id = shortId('RS')
  db.prepare(
    'INSERT INTO reservations (id, user_id, name, phone, date, time, guests, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, req.user?.id ?? null, f.name, f.phone, f.date, f.time, f.guests, Date.now())
  res.status(201).json(toRes(db.prepare('SELECT * FROM reservations WHERE id = ?').get(id)))
})

// Đặt bàn của tôi. Admin thêm ?all=1 để xem tất cả
r.get('/', requireAuth, (req, res) => {
  const db = req.app.locals.db
  const rows =
    req.user.role === 'admin' && req.query.all
      ? db.prepare('SELECT * FROM reservations ORDER BY date DESC, time LIMIT 500').all()
      : db.prepare('SELECT * FROM reservations WHERE user_id = ? ORDER BY date DESC').all(req.user.id)
  res.json(rows.map(toRes))
})

// Admin huỷ hoặc xác nhận lại một đặt bàn
r.patch('/:ref/status', requireAdmin, (req, res) => {
  const db = req.app.locals.db
  const status = req.body?.status
  if (status !== 'confirmed' && status !== 'cancelled') throw new HttpError(400, 'Status must be confirmed or cancelled')
  const info = db.prepare('UPDATE reservations SET status = ? WHERE id = ?').run(status, req.params.ref)
  if (!info.changes) throw new HttpError(404, 'Reservation not found')
  res.json(toRes(db.prepare('SELECT * FROM reservations WHERE id = ?').get(req.params.ref)))
})

export default r
