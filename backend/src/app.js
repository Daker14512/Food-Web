import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import menu from './routes/menu.js'
import auth from './routes/auth.js'
import orders from './routes/orders.js'
import reservations from './routes/reservations.js'
import promos from './routes/promos.js'
import admin from './routes/admin.js'
import contact from './routes/contact.js'
import payments from './routes/payments.js'
import chat from './routes/chat.js'
import { UPLOAD_DIR } from './routes/uploads.js'

// Bản build của frontend (npm run build). Có thì server phục vụ luôn web ở cùng cổng
const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist')

export function createApp() {
  const app = express()
  app.set('trust proxy', 'loopback')
  app.use(express.json({ limit: '100kb' }))

  app.get('/api/health', (_req, res) => res.json({ ok: true }))
  app.use('/api/menu', menu)
  app.use('/api/auth', auth)
  app.use('/api/orders', orders)
  app.use('/api/reservations', reservations)
  app.use('/api/promos', promos)
  app.use('/api/admin', admin)
  app.use('/api/contact', contact)
  app.use('/api/payments', payments)
  app.use('/api/chat', chat)
  // Ảnh món admin tải lên (đặt dưới /api để đi qua Vite proxy)
  app.use('/api/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', index: false }))

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }))

  if (fs.existsSync(path.join(DIST, 'index.html'))) {
    app.use(express.static(DIST, { index: false, maxAge: '1h' }))
    // React Router: mọi đường dẫn khác trả index.html
    app.get('/{*any}', (_req, res) => res.sendFile(path.join(DIST, 'index.html')))
  }

  // Lỗi trả về dạng { error, fields? }
  app.use((err, _req, res, _next) => {
    // Mã id sai định dạng (ObjectId) coi như không tìm thấy
    if (err.name === 'CastError') return res.status(404).json({ error: 'Not found' })
    if (err.name === 'ValidationError') return res.status(400).json({ error: err.message })
    const status = err.status || err.statusCode || 500
    if (status >= 500) console.error(err)
    res.status(status).json({
      error: status >= 500 ? 'Server error' : err.message,
      ...(err.fields && { fields: err.fields }),
    })
  })
  return app
}
