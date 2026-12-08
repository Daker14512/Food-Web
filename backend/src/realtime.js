import { Server } from 'socket.io'
import jwt from 'jsonwebtoken'
import { config } from './config.js'
import { bus } from './events.js'
import { getOrder } from './routes/orders.js'

const ID_RE = /^AU-[A-Z2-9]{6}$/

// Gắn Socket.IO vào HTTP server.
// Khách: emit('order:watch', id, ack) để vào phòng của đơn, nhận 'order:update' mỗi khi trạng thái đổi.
// Admin (token trong handshake.auth.token): tự vào phòng 'admins', nhận 'order:new' và 'order:update' của mọi đơn.
export function attachRealtime(httpServer, db) {
  // Cùng origin qua Vite proxy nên không cần CORS. GIẢ ĐỊNH: production phục vụ frontend cùng domain
  const io = new Server(httpServer, { serveClient: false })

  io.on('connection', (socket) => {
    const token = socket.handshake.auth?.token
    if (token) {
      try {
        const p = jwt.verify(token, config.jwtSecret)
        const u = db.prepare('SELECT role FROM users WHERE id = ?').get(p.sub)
        if (u?.role === 'admin') socket.join('admins')
      } catch {
        // token hỏng: coi như khách
      }
    }

    // GIẢ ĐỊNH: giống GET /api/orders/:id, ai có mã đơn đều theo dõi được
    socket.on('order:watch', (raw, ack) => {
      const id = String(raw || '').toUpperCase()
      const order = ID_RE.test(id) ? getOrder(db, id) : null
      if (!order) return typeof ack === 'function' && ack({ error: 'Order not found' })
      // Mỗi socket chỉ theo dõi tối đa 20 đơn
      const rooms = [...socket.rooms].filter((r) => r.startsWith('order:'))
      if (rooms.length >= 20) socket.leave(rooms[0])
      socket.join(`order:${id}`)
      if (typeof ack === 'function') ack({ order })
    })
    socket.on('order:unwatch', (raw) => socket.leave(`order:${String(raw || '').toUpperCase()}`))
  })

  const onCreated = (order) => io.to('admins').emit('order:new', order)
  const onUpdated = (order) => io.to(`order:${order.id}`).to('admins').emit('order:update', order)
  bus.on('order:created', onCreated)
  bus.on('order:updated', onUpdated)
  io.on('close', () => {
    bus.off('order:created', onCreated)
    bus.off('order:updated', onUpdated)
  })
  return io
}
