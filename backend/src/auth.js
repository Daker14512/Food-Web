import jwt from 'jsonwebtoken'
import { config } from './config.js'
import { HttpError } from './util.js'

export const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role })

export const signToken = (u) =>
  jwt.sign({ sub: u.id, role: u.role }, config.jwtSecret, { expiresIn: '7d' })

// Đọc token nếu có; không bắt buộc đăng nhập
export function optionalAuth(req, _res, next) {
  const h = req.get('authorization') || ''
  const token = h.startsWith('Bearer ') ? h.slice(7) : null
  if (!token) return next()
  try {
    const p = jwt.verify(token, config.jwtSecret)
    const u = req.app.locals.db.prepare('SELECT * FROM users WHERE id = ?').get(p.sub)
    if (u) req.user = publicUser(u)
  } catch {
    // token hỏng hoặc hết hạn: coi như khách
  }
  next()
}

export function requireAuth(req, res, next) {
  optionalAuth(req, res, () => {
    if (!req.user) return next(new HttpError(401, 'Please log in'))
    next()
  })
}

export function requireAdmin(req, res, next) {
  requireAuth(req, res, (err) => {
    if (err) return next(err)
    if (req.user.role !== 'admin') return next(new HttpError(403, 'Admins only'))
    next()
  })
}
