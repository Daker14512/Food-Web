import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { io as connect } from 'socket.io-client'
import { openDb } from '../src/db.js'
import { createApp } from '../src/app.js'
import { attachRealtime } from '../src/realtime.js'
import { startOrderTicker } from '../src/routes/orders.js'

let server, io, base, url, stopTicker
const db = openDb(':memory:')
before(async () => {
  server = createServer(createApp(db))
  io = attachRealtime(server, db)
  await new Promise((ok) => server.listen(0, ok))
  url = `http://localhost:${server.address().port}`
  base = `${url}/api`
})
after(() => {
  stopTicker?.()
  io.close()
  server.close()
})

const call = async (method, path, body, token) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}
const once = (s, ev) => new Promise((ok) => s.once(ev, ok))
const customer = { name: 'An', phone: '0901234567', address: '12 Le Loi, Q1, HCMC', pay: 'cod' }

test('watcher and admin get live status updates', async () => {
  const { body: { token } } = await call('POST', '/auth/login', { email: 'admin@aurelia.vn', password: 'admin123' })
  const admin = connect(url, { auth: { token }, transports: ['websocket'] })
  const guest = connect(url, { transports: ['websocket'] })
  await Promise.all([once(admin, 'connect'), once(guest, 'connect')])

  const newOrder = once(admin, 'order:new')
  const { body: order } = await call('POST', '/orders', { items: [{ id: 4, qty: 1 }], customer })
  assert.equal((await newOrder).id, order.id)

  // Mã viết thường vẫn theo dõi được; mã sai trả lỗi
  const ack = await guest.emitWithAck('order:watch', order.id.toLowerCase())
  assert.equal(ack.order.status, 0)
  assert.equal((await guest.emitWithAck('order:watch', 'AU-NOPE00')).error, 'Order not found')

  const guestGot = once(guest, 'order:update')
  const adminGot = once(admin, 'order:update')
  assert.equal((await call('PATCH', `/orders/${order.id}/status`, { status: 2 }, token)).status, 200)
  assert.equal((await guestGot).status, 2)
  assert.equal((await adminGot).status, 2)

  // Khách khác không theo dõi đơn này thì không nhận gì
  const other = connect(url, { transports: ['websocket'] })
  await once(other, 'connect')
  let leaked = false
  other.on('order:update', () => (leaked = true))
  const g2 = once(guest, 'order:update')
  await call('PATCH', `/orders/${order.id}/status`, { status: 3 }, token)
  assert.equal((await g2).status, 3)
  assert.equal(leaked, false)

  for (const s of [admin, guest, other]) s.close()
})

test('demo ticker pushes updates through the socket', async () => {
  const { body: order } = await call('POST', '/orders', { items: [{ id: 1, qty: 1 }], customer })
  const guest = connect(url, { transports: ['websocket'] })
  await guest.emitWithAck('order:watch', order.id)
  stopTicker = startOrderTicker(db, 50)
  const got = await once(guest, 'order:update')
  assert.equal(got.id, order.id)
  assert.equal(got.status, 1)
  guest.close()
})
