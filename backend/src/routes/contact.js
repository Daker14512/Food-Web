import { Router } from 'express'
import { requireAdmin } from '../auth.js'
import { Message } from '../models.js'
import { EMAIL_RE, HttpError, str } from '../util.js'

export const TOPICS = ['General inquiry', 'Private event', 'Feedback', 'Careers']

const toMsg = (m) => ({
  id: String(m._id),
  name: m.name,
  email: m.email,
  topic: m.topic,
  message: m.message,
  read: m.read,
  createdAt: new Date(m.createdAt).getTime(),
})

const r = Router()

// Khách gửi tin nhắn từ trang Contact; lưu vào MongoDB, admin đọc ở /admin/messages
r.post('/', async (req, res) => {
  const b = req.body || {}
  const f = {
    name: str(b.name).slice(0, 80),
    email: str(b.email).toLowerCase(),
    topic: TOPICS.includes(b.topic) ? b.topic : TOPICS[0],
    message: str(b.message).slice(0, 3000),
  }
  const fields = {}
  if (!f.name) fields.name = 'Please enter your name'
  if (!EMAIL_RE.test(f.email)) fields.email = 'Enter a valid email'
  if (f.message.length < 5) fields.message = 'Please write a short message'
  if (Object.keys(fields).length) throw new HttpError(400, 'Please check your details', fields)
  const m = await Message.create(f)
  res.status(201).json({ id: String(m._id) })
})

export const adminMessages = Router()
adminMessages.use(requireAdmin)

adminMessages.get('/', async (_req, res) => {
  const rows = await Message.find().sort({ createdAt: -1 }).limit(300).lean()
  res.json(rows.map(toMsg))
})

adminMessages.patch('/:id', async (req, res) => {
  const m = await Message.findByIdAndUpdate(req.params.id, { read: !!req.body?.read }, { returnDocument: 'after' }).lean()
  if (!m) throw new HttpError(404, 'Message not found')
  res.json(toMsg(m))
})

adminMessages.delete('/:id', async (req, res) => {
  const m = await Message.findByIdAndDelete(req.params.id).lean()
  if (!m) throw new HttpError(404, 'Message not found')
  res.json({ ok: true })
})

export default r
