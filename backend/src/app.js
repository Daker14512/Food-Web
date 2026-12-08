import express from 'express'
import menu from './routes/menu.js'
import auth from './routes/auth.js'
import orders from './routes/orders.js'
import reservations from './routes/reservations.js'
import promos from './routes/promos.js'
import admin from './routes/admin.js'

export function createApp(db) {
  const app = express()
  app.locals.db = db
  app.use(express.json({ limit: '100kb' }))

  app.get('/api/health', (_req, res) => res.json({ ok: true }))
  app.use('/api/menu', menu)
  app.use('/api/auth', auth)
  app.use('/api/orders', orders)
  app.use('/api/reservations', reservations)
  app.use('/api/promos', promos)
  app.use('/api/admin', admin)

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }))

  // Lỗi trả về dạng { error, fields? }
  app.use((err, _req, res, _next) => {
    const status = err.status || err.statusCode || 500
    if (status >= 500) console.error(err)
    res.status(status).json({
      error: status >= 500 ? 'Server error' : err.message,
      ...(err.fields && { fields: err.fields }),
    })
  })
  return app
}
