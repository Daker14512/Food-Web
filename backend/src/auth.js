import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { config } from './config.js'
import { User } from './models.js'
import { HttpError } from './util.js'

export const publicUser = (u) => ({ id: String(u._id), name: u.name, email: u.email, role: u.role })

export const signToken = (u) =>
  jwt.sign({ sub: String(u.id ?? u._id), role: u.role }, config.jwtSecret, { expiresIn: '7d' })

// Trả về user (đã lấy từ DB) theo token, hoặc null nếu token hỏng/hết hạn
export async function userFromToken(token) {
  if (!token) return null
  try {
    const p = jwt.verify(token, config.jwtSecret)
    if (!mongoose.isValidObjectId(p.sub)) return null
    return await User.findById(p.sub).lean()
  } catch {
    return null
  }
}

// Đọc token nếu có; không bắt buộc đăng nhập
export async function optionalAuth(req, _res, next) {
  const h = req.get('authorization') || ''
  const u = await userFromToken(h.startsWith('Bearer ') ? h.slice(7) : null)
  if (u) req.user = publicUser(u)
  next()
}

export function requireAuth(req, res, next) {
  return optionalAuth(req, res, () => {
    if (!req.user) return next(new HttpError(401, 'Please log in'))
    next()
  }).catch(next)
}

export function requireAdmin(req, res, next) {
  return requireAuth(req, res, (err) => {
    if (err) return next(err)
    if (req.user.role !== 'admin') return next(new HttpError(403, 'Admins only'))
    next()
  })
}
