import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { publicUser, signToken, requireAuth } from '../auth.js'
import { User } from '../models.js'
import { HttpError, EMAIL_RE, rateLimit, str } from '../util.js'

const r = Router()
// Chống dò mật khẩu: 20 lần đăng nhập/đăng ký mỗi 10 phút cho một địa chỉ IP
const limit = rateLimit({ max: 20, windowMs: 10 * 60000 })

r.post('/register', limit, async (req, res) => {
  const name = str(req.body?.name).slice(0, 80)
  const email = str(req.body?.email).toLowerCase()
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  if (!name) throw new HttpError(400, 'Please enter your name')
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a valid email')
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters')
  if (await User.exists({ email })) throw new HttpError(409, 'This email is already registered')
  try {
    const u = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10) })
    const user = publicUser(u)
    res.status(201).json({ token: signToken(user), user })
  } catch (e) {
    // Hai yêu cầu đăng ký cùng email cùng lúc
    if (e.code === 11000) throw new HttpError(409, 'This email is already registered')
    throw e
  }
})

r.post('/login', limit, async (req, res) => {
  const email = str(req.body?.email).toLowerCase()
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  const u = await User.findOne({ email }).lean()
  if (!u || !(await bcrypt.compare(password, u.passwordHash))) {
    throw new HttpError(401, 'Wrong email or password')
  }
  const user = publicUser(u)
  res.json({ token: signToken(user), user })
})

r.get('/me', requireAuth, (req, res) => res.json({ user: req.user }))

export default r
