import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { publicUser, signToken, requireAuth } from '../auth.js'
import { HttpError, EMAIL_RE, str } from '../util.js'

const r = Router()

r.post('/register', (req, res) => {
  const db = req.app.locals.db
  const name = str(req.body?.name)
  const email = str(req.body?.email).toLowerCase()
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  if (!name) throw new HttpError(400, 'Please enter your name')
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a valid email')
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters')
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
    throw new HttpError(409, 'This email is already registered')
  }
  const info = db
    .prepare("INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, 'customer', ?)")
    .run(name, email, bcrypt.hashSync(password, 10), Date.now())
  const user = publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid))
  res.status(201).json({ token: signToken(user), user })
})

r.post('/login', (req, res) => {
  const email = str(req.body?.email).toLowerCase()
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  const u = req.app.locals.db.prepare('SELECT * FROM users WHERE email = ?').get(email)
  if (!u || !bcrypt.compareSync(password, u.password_hash)) {
    throw new HttpError(401, 'Wrong email or password')
  }
  const user = publicUser(u)
  res.json({ token: signToken(user), user })
})

r.get('/me', requireAuth, (req, res) => res.json({ user: req.user }))

export default r
