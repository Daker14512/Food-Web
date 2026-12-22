import { todayVN } from '../util.js'
import { TIMES } from '../routes/reservations.js'

const DAY = 86400000
const addDays = (iso, n) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10)
const WEEKDAYS = [
  /\b(chu nhat|cn|sunday)\b/, /\b(thu hai|thu 2|t2|monday)\b/, /\b(thu ba|thu 3|t3|tuesday)\b/, /\b(thu tu|thu 4|t4|wednesday)\b/,
  /\b(thu nam|thu 5|t5|thursday)\b/, /\b(thu sau|thu 6|t6|friday)\b/, /\b(thu bay|thu 7|t7|saturday)\b/,
]

// Các hàm nhận chuỗi đã qua norm() (không dấu, chữ thường)

// "tối mai", "thứ 7", "25/12", "2026-12-25", "tomorrow" -> YYYY-MM-DD
export function parseDate(t, now = new Date()) {
  const today = todayVN(now)
  let m = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/.exec(t)
  let ymd = m && [+m[1], +m[2], +m[3]]
  if (!ymd && (m = /\b(\d{1,2})\s*(?:\/|-|thang)\s*(\d{1,2})(?:\s*(?:\/|-|nam)\s*(\d{4}))?\b/.exec(t))) {
    const y = m[3] ? +m[3] : +today.slice(0, 4)
    ymd = [y, +m[2], +m[1]]
    // Không ghi năm mà ngày đã qua thì hiểu là năm sau
    if (!m[3] && iso(ymd) && iso(ymd) < today) ymd[0]++
  }
  if (ymd) return iso(ymd)
  if (/\b(ngay kia|ngay mot|the day after tomorrow|day after tomorrow)\b/.test(t)) return addDays(today, 2)
  if (/\b(ngay mai|toi mai|mai|tomorrow)\b/.test(t)) return addDays(today, 1)
  if (/\b(hom nay|toi nay|today|tonight)\b/.test(t)) return today
  const w = WEEKDAYS.findIndex((re) => re.test(t))
  if (w >= 0) return addDays(today, (w - new Date(Date.parse(today)).getUTCDay() + 7) % 7)
  return null
}

function iso([y, m, d]) {
  const x = new Date(Date.UTC(y, m - 1, d))
  return x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? x.toISOString().slice(0, 10) : null
}

// "7h", "19h30", "7 giờ rưỡi", "7:30 pm" -> { time } nếu đúng khung giờ, { off: true } nếu ngoài khung giờ nhận bàn
export function parseTime(t) {
  const m =
    /\b(\d{1,2})\s*(?:h|gio)\s*(ruoi|\d{2})?(?!\w)/.exec(t) || /\b(\d{1,2}):(\d{2})\b/.exec(t) || /\b(\d{1,2})()\s*(?:pm|p\.m)/.exec(t)
  if (!m) return null
  let h = +m[1]
  const min = m[2] === 'ruoi' ? 30 : +(m[2] || 0)
  const morning = /\b(sang|trua|am)\b/.test(t)
  if (h < 12 && !morning) h += 12
  const time = `${h - 12}:${String(min).padStart(2, '0')} PM`
  return TIMES.includes(time) ? { time } : { off: true }
}

export function parseGuests(t, bare) {
  const m = /\b(\d{1,3})\s*(?:nguoi|khach|ban be|people|persons?|guests?|pax|adults?)\b/.exec(t) || /\b(?:for|cho)\s+(\d{1,2})\b(?!\s*(?:h|gio|:|\/|pm))/.exec(t)
  if (m) return +m[1]
  if (bare && /^\d{1,3}$/.test(t)) return +t
  return null
}

export function parsePhone(t) {
  const m = /(?:\+?\d[\d\s.-]{7,14}\d)/.exec(t)
  const p = m?.[0].replace(/[\s.-]/g, '')
  return p && /^\+?\d{9,12}$/.test(p) ? p : null
}

// "dưới 20$", "under $20", "khoảng 500k" -> số tiền USD
export function parseBudget(t, usdToVnd) {
  const m = /\b(?:duoi|khong qua|toi da|re hon|under|below|less than|max|up to)\s*(?:khoang\s*)?\$?\s*(\d+(?:[.,]\d+)?)\s*(k|nghin|ngan|trieu|tr|d|vnd|dong)?\b/.exec(t)
  if (!m) return null
  const n = Number(m[1].replace(',', '.'))
  if (/^(k|nghin|ngan)$/.test(m[2] || '')) return (n * 1000) / usdToVnd
  if (/^(trieu|tr)$/.test(m[2] || '')) return (n * 1e6) / usdToVnd
  if (m[2]) return (m[1].replace(/[.,]/g, '') * 1) / usdToVnd
  return n
}
