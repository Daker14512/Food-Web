import { Router } from 'express'
import { optionalAuth, requireAdmin, requireAuth } from '../auth.js'
import { Reservation } from '../models.js'
import { HttpError, PHONE_RE, shortId, str, todayVN } from '../util.js'

// Khớp với danh sách giờ trên trang Reservation
export const TIMES = ['6:00 PM', '6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM']
// GIẢ ĐỊNH: mỗi khung giờ nhận tối đa 40 khách (đổi bằng SLOT_CAPACITY)
const SLOT_CAPACITY = Number(process.env.SLOT_CAPACITY) || 40

export const toRes = (x) => ({
  ref: x._id,
  name: x.name,
  phone: x.phone,
  date: x.date,
  time: x.time,
  guests: x.guests,
  status: x.status,
  createdAt: new Date(x.createdAt).getTime(),
})

export async function bookedGuests(date, time) {
  const [row] = await Reservation.aggregate([
    { $match: { date, time, status: 'confirmed' } },
    { $group: { _id: null, n: { $sum: '$guests' } } },
  ])
  return row?.n || 0
}

const r = Router()

// Số chỗ còn lại theo khung giờ của một ngày: { date, slots: [{ time, left }] }
r.get('/availability', async (req, res) => {
  const date = str(req.query.date)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, 'date must be YYYY-MM-DD')
  const rows = await Reservation.aggregate([
    { $match: { date, status: 'confirmed' } },
    { $group: { _id: '$time', n: { $sum: '$guests' } } },
  ])
  const used = new Map(rows.map((x) => [x._id, x.n]))
  res.json({ date, slots: TIMES.map((time) => ({ time, left: Math.max(SLOT_CAPACITY - (used.get(time) || 0), 0) })) })
})

export const seatsLeft = async (date, time) => Math.max(SLOT_CAPACITY - (await bookedGuests(date, time)), 0)

// Kiểm tra và tạo đặt bàn. Dùng chung cho form đặt bàn và chatbot
export async function createReservation(b, userId = null) {
  const f = { name: str(b.name).slice(0, 80), phone: str(b.phone), date: str(b.date), time: str(b.time), guests: Number(b.guests) }
  const fields = {}
  if (!f.name) fields.name = 'Please enter your name'
  if (!PHONE_RE.test(f.phone)) fields.phone = 'Enter a valid phone number'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date) || f.date < todayVN()) fields.date = 'Choose a date from today onward'
  if (!TIMES.includes(f.time)) fields.time = 'Choose a time from the list'
  if (!Number.isInteger(f.guests) || f.guests < 1 || f.guests > 10) fields.guests = 'Guests must be 1 to 10'
  if (Object.keys(fields).length) throw new HttpError(400, 'Please check your details', fields)

  const left = await seatsLeft(f.date, f.time)
  if (f.guests > left) {
    throw new HttpError(409, 'This time is fully booked', {
      time: left > 0 ? `Only ${left} seats left at ${f.time}` : 'This time is fully booked, please pick another',
    })
  }
  return toRes(await Reservation.create({ _id: shortId('RS'), user: userId, ...f }))
}

r.post('/', optionalAuth, async (req, res) => {
  res.status(201).json(await createReservation(req.body || {}, req.user?.id ?? null))
})

// Đặt bàn của tôi. Admin thêm ?all=1 để xem tất cả
r.get('/', requireAuth, async (req, res) => {
  const q = req.user.role === 'admin' && req.query.all ? {} : { user: req.user.id }
  const rows = await Reservation.find(q).sort({ date: -1, time: 1 }).limit(500).lean()
  res.json(rows.map(toRes))
})

// Khách tự huỷ đặt bàn của mình (chỉ khi chưa qua ngày)
r.post('/:ref/cancel', requireAuth, async (req, res) => {
  const x = await Reservation.findOneAndUpdate(
    { _id: String(req.params.ref), user: req.user.id, status: 'confirmed', date: { $gte: todayVN() } },
    { status: 'cancelled' },
    { returnDocument: 'after' }
  ).lean()
  if (!x) throw new HttpError(404, 'This reservation can no longer be cancelled')
  res.json(toRes(x))
})

// Admin huỷ hoặc xác nhận lại một đặt bàn
r.patch('/:ref/status', requireAdmin, async (req, res) => {
  const status = req.body?.status
  if (status !== 'confirmed' && status !== 'cancelled') throw new HttpError(400, 'Status must be confirmed or cancelled')
  const x = await Reservation.findByIdAndUpdate(String(req.params.ref), { status }, { returnDocument: 'after' }).lean()
  if (!x) throw new HttpError(404, 'Reservation not found')
  res.json(toRes(x))
})

export default r
