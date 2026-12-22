import { Server } from 'socket.io'
import { bus } from './events.js'
import { userFromToken } from './auth.js'
import { getOrder, ORDER_ID_RE } from './routes/orders.js'

// Gắn Socket.IO vào HTTP server.
// Khách: emit('order:watch', id, ack) để vào phòng của đơn, nhận 'order:update' mỗi khi trạng thái đổi.
// Admin (token trong handshake.auth.token): tự vào phòng 'admins', nhận 'order:new' và 'order:update' của mọi đơn.
export function attachRealtime(httpServer) {
  // Cùng origin qua Vite proxy hoặc khi backend phục vụ luôn frontend nên không cần CORS
  const io = new Server(httpServer, { serveClient: false })

  io.on('connection', async (socket) => {
    // Đăng ký handler trước khi chờ DB để không lỡ sự kiện gửi sớm
    // GIẢ ĐỊNH: giống GET /api/orders/:id, ai có mã đơn đều theo dõi được
    socket.on('order:watch', async (raw, ack) => {
      const id = String(raw || '').toUpperCase()
      const order = ORDER_ID_RE.test(id) ? await getOrder(id).catch(() => null) : null
      if (!order) return typeof ack === 'function' && ack({ error: 'Order not found' })
      // Mỗi socket chỉ theo dõi tối đa 20 đơn
      const rooms = [...socket.rooms].filter((r) => r.startsWith('order:'))
      if (rooms.length >= 20) socket.leave(rooms[0])
      socket.join(`order:${id}`)
      if (typeof ack === 'function') ack({ order })
    })
    socket.on('order:unwatch', (raw) => socket.leave(`order:${String(raw || '').toUpperCase()}`))

    const u = await userFromToken(socket.handshake.auth?.token)
    if (u?.role === 'admin') {
      socket.join('admins')
      socket.emit('admin:ready')
    }
  })

  const onCreated = (order) => io.to('admins').emit('order:new', order)
  const onUpdated = (order) => io.to(`order:${order.id}`).to('admins').emit('order:update', order)
  const onStock = () => io.to('admins').emit('stock:update')
  bus.on('stock:updated', onStock)
  bus.on('order:created', onCreated)
  bus.on('order:updated', onUpdated)
  io.on('close', () => {
    bus.off('stock:updated', onStock)
    bus.off('order:created', onCreated)
    bus.off('order:updated', onUpdated)
  })
  return io
}
