import crypto from 'node:crypto'

export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

// Mã ngắn khó đoán, ví dụ AU-7K2QXM (bỏ các ký tự dễ nhầm 0/O, 1/I)
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function shortId(prefix, len = 6) {
  const bytes = crypto.randomBytes(len)
  let s = ''
  for (const b of bytes) s += ALPHA[b % ALPHA.length]
  return `${prefix}-${s}`
}

export const round2 = (x) => Math.round(x * 100) / 100
export const PHONE_RE = /^[0-9+\s]{9,13}$/
export const EMAIL_RE = /^\S+@\S+\.\S+$/
export const str = (v) => (typeof v === 'string' ? v.trim() : '')

// Ngày hôm nay theo giờ Việt Nam (YYYY-MM-DD). GIẢ ĐỊNH: nhà hàng ở múi giờ Asia/Ho_Chi_Minh
export function todayVN(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now)
}

// Giới hạn số yêu cầu theo IP, đếm trong bộ nhớ (đủ cho một tiến trình server)
export function rateLimit({ max, windowMs }) {
  const hits = new Map()
  return (req, _res, next) => {
    const now = Date.now()
    if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k)
    const h = hits.get(req.ip)
    if (!h || h.until < now) hits.set(req.ip, { n: 1, until: now + windowMs })
    else if (++h.n > max) return next(new HttpError(429, 'Too many requests, please try again in a few minutes'))
    next()
  }
}
