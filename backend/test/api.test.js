import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { disconnectDb } from '../src/db.js'
import { createApp } from '../src/app.js'
import { todayVN } from '../src/util.js'
import { testDb, caller } from './helpers.js'

let server, call
before(async () => {
  await testDb('api')
  const app = createApp()
  await new Promise((ok) => (server = app.listen(0, ok)))
  call = caller(`http://localhost:${server.address().port}/api`)
})
after(async () => {
  server.close()
  await disconnectDb()
})

test('menu lists seeded dishes', async () => {
  const { status, body } = await call('GET', '/menu')
  assert.equal(status, 200)
  assert.equal(body.length, 19)
  assert.equal(body[4].name, 'Wagyu A5 Steak')
  assert.equal(body[4].signature, true)
})

test('register, login, me', async () => {
  const reg = await call('POST', '/auth/register', { name: 'An', email: 'an@x.vn', password: 'secret1' })
  assert.equal(reg.status, 201)
  assert.equal(reg.body.user.role, 'customer')
  assert.equal((await call('POST', '/auth/register', { name: 'An', email: 'AN@x.vn', password: 'secret1' })).status, 409)
  assert.equal((await call('POST', '/auth/login', { email: 'an@x.vn', password: 'nope00' })).status, 401)
  const login = await call('POST', '/auth/login', { email: 'an@x.vn', password: 'secret1' })
  assert.equal(login.status, 200)
  const me = await call('GET', '/auth/me', null, login.body.token)
  assert.equal(me.body.user.email, 'an@x.vn')
  assert.equal((await call('GET', '/auth/me', null, 'bad')).status, 401)
})

test('order uses server prices and promo', async () => {
  const { body: { token } } = await call('POST', '/auth/login', { email: 'an@x.vn', password: 'secret1' })
  const customer = { name: 'An', phone: '0901234567', address: '12 Le Loi, Q1, HCMC', pay: 'cod' }
  const o = await call('POST', '/orders', { items: [{ id: 4, qty: 2, price: 1 }], promo: 'aurelia10', customer }, token)
  assert.equal(o.status, 201)
  assert.match(o.body.id, /^AU-[A-Z2-9]{6}$/)
  assert.deepEqual(o.body.totals, { sub: 250, disc: 25, service: 11.25, total: 236.25, count: 2 })
  assert.equal(o.body.promo, 'AURELIA10')

  const mine = await call('GET', '/orders', null, token)
  assert.equal(mine.body.length, 1)
  assert.equal((await call('GET', `/orders/${o.body.id}`)).body.status, 0)

  const bad = await call('POST', '/orders', { items: [{ id: 4, qty: 1 }], customer: { ...customer, phone: 'x' } })
  assert.equal(bad.status, 400)
  assert.ok(bad.body.fields.phone)
  assert.equal((await call('PATCH', `/orders/${o.body.id}/status`, { status: 2 }, token)).status, 403)

  const admin = await call('POST', '/auth/login', { email: 'admin@aurelia.vn', password: 'admin123' })
  const upd = await call('PATCH', `/orders/${o.body.id}/status`, { status: 2 }, admin.body.token)
  assert.equal(upd.body.status, 2)
})

test('reservations', async () => {
  const ok = await call('POST', '/reservations', { name: 'Binh', phone: '0901234567', date: todayVN(), time: '7:00 PM', guests: '4' })
  assert.equal(ok.status, 201)
  assert.match(ok.body.ref, /^RS-/)
  assert.equal(ok.body.guests, 4)
  const bad = await call('POST', '/reservations', { name: 'Binh', phone: '0901234567', date: '2020-01-01', time: '3 AM', guests: 0 })
  assert.equal(bad.status, 400)
  assert.deepEqual(Object.keys(bad.body.fields).sort(), ['date', 'guests', 'time'])
})

test('promo lookup', async () => {
  assert.deepEqual((await call('GET', '/promos/aurelia10')).body, { code: 'AURELIA10', rate: 0.1 })
  assert.equal((await call('GET', '/promos/NOPE')).status, 404)
})

test('admin: stats and reservation status', async () => {
  const user = await call('POST', '/auth/login', { email: 'an@x.vn', password: 'secret1' })
  assert.equal((await call('GET', '/admin/stats')).status, 401)
  assert.equal((await call('GET', '/admin/stats', null, user.body.token)).status, 403)

  const { body: { token } } = await call('POST', '/auth/login', { email: 'admin@aurelia.vn', password: 'admin123' })
  const s = await call('GET', '/admin/stats?days=7', null, token)
  assert.equal(s.status, 200)
  assert.equal(s.body.daily.length, 7)
  assert.equal(s.body.daily.at(-1).date, todayVN())
  // Một đơn 236.25 từ test trước (2x Wagyu, mã AURELIA10)
  assert.equal(s.body.summary.orders, 1)
  assert.equal(s.body.summary.revenue, 236.25)
  assert.equal(s.body.summary.todayRevenue, 236.25)
  assert.equal(s.body.topDishes[0].name, 'Wagyu A5 Steak')
  assert.equal(s.body.topDishes[0].qty, 2)
  assert.equal(s.body.summary.reservationsToday, 1)
  assert.equal(s.body.summary.guestsToday, 4)

  const all = await call('GET', '/reservations?all=1', null, token)
  const ref = all.body[0].ref
  assert.equal((await call('PATCH', `/reservations/${ref}/status`, { status: 'cancelled' }, user.body.token)).status, 403)
  assert.equal((await call('PATCH', `/reservations/${ref}/status`, { status: 'nope' }, token)).status, 400)
  const c = await call('PATCH', `/reservations/${ref}/status`, { status: 'cancelled' }, token)
  assert.equal(c.body.status, 'cancelled')
  assert.equal((await call('GET', '/admin/stats', null, token)).body.summary.reservationsToday, 0)
})

test('contact messages', async () => {
  const bad = await call('POST', '/contact', { name: '', email: 'x', message: '' })
  assert.equal(bad.status, 400)
  assert.deepEqual(Object.keys(bad.body.fields).sort(), ['email', 'message', 'name'])
  assert.equal((await call('POST', '/contact', { name: 'Ha', email: 'ha@x.vn', topic: 'Feedback', message: 'Great dinner!' })).status, 201)
  assert.equal((await call('GET', '/admin/messages')).status, 401)

  const { body: { token } } = await call('POST', '/auth/login', { email: 'admin@aurelia.vn', password: 'admin123' })
  const list = await call('GET', '/admin/messages', null, token)
  assert.equal(list.body.length, 1)
  assert.equal(list.body[0].topic, 'Feedback')
  assert.equal((await call('GET', '/admin/stats', null, token)).body.summary.unreadMessages, 1)
  const m = await call('PATCH', `/admin/messages/${list.body[0].id}`, { read: true }, token)
  assert.equal(m.body.read, true)
  assert.equal((await call('PATCH', '/admin/messages/nope', { read: true }, token)).status, 404)
})

test('admin menu management', async () => {
  const { body: { token } } = await call('POST', '/auth/login', { email: 'admin@aurelia.vn', password: 'admin123' })
  const bad = await call('POST', '/admin/menu', { name: '', category: 'Soup', price: -1 }, token)
  assert.equal(bad.status, 400)
  const d = await call('POST', '/admin/menu', { name: 'Pho Bo', category: 'Mains', price: 14.5, emoji: '🍜' }, token)
  assert.equal(d.status, 201)
  assert.equal(d.body.id, 19)
  assert.equal((await call('GET', '/menu')).body.length, 20)
  assert.equal((await call('PATCH', `/admin/menu/${d.body.id}`, { price: 15 }, token)).body.price, 15)
  await call('DELETE', `/admin/menu/${d.body.id}`, null, token)
  assert.equal((await call('GET', '/menu')).body.length, 19)
  assert.equal((await call('GET', '/admin/menu', null, token)).body.length, 20)
})

test('reservation slot capacity', async () => {
  const date = todayVN(new Date(Date.now() + 3 * 86400000))
  for (let i = 0; i < 4; i++) {
    assert.equal((await call('POST', '/reservations', { name: 'G', phone: '0901234567', date, time: '8:00 PM', guests: 10 })).status, 201)
  }
  const full = await call('POST', '/reservations', { name: 'G', phone: '0901234567', date, time: '8:00 PM', guests: 2 })
  assert.equal(full.status, 409)
  const av = await call('GET', `/reservations/availability?date=${date}`)
  assert.equal(av.body.slots.find((s) => s.time === '8:00 PM').left, 0)
  assert.equal(av.body.slots.find((s) => s.time === '6:00 PM').left, 40)
})

test('vnpay mock payment flow', async () => {
  const customer = { name: 'An', phone: '0901234567', address: '12 Le Loi, Q1, HCMC', pay: 'vnpay' }
  const { body: o } = await call('POST', '/orders', { items: [{ id: 6, qty: 1 }], customer })
  assert.equal(o.payment.status, 'pending')
  const p = await call('POST', `/payments/vnpay/${o.id}`)
  assert.equal(p.status, 200)
  assert.equal(p.body.mock, true)
  assert.equal(p.body.amountVnd, Math.round(o.totals.total * 25000))
  const url = new URL(p.body.url)
  assert.equal(url.pathname, '/api/payments/mock')

  // Sửa số tiền thì chữ ký sai
  const tampered = new URL(url)
  tampered.searchParams.set('vnp_Amount', '100')
  assert.equal((await call('GET', `/payments/mock${tampered.search}`)).status, 400)

  const page = await call('GET', `/payments/mock${url.search}`)
  assert.equal(page.status, 200)
  const okHref = /class="ok" href="([^"]+)"/.exec(page.text)[1].replace(/&#38;/g, '&')
  const back = new URL(okHref)
  const ret = await call('GET', `/payments/vnpay/return${back.search}`)
  assert.equal(ret.status, 302)
  assert.match(ret.location, new RegExp(`/orders/${o.id}\\?payment=success$`))
  const after = (await call('GET', `/orders/${o.id}`)).body
  assert.equal(after.payment.status, 'paid')
  assert.equal((await call('POST', `/payments/vnpay/${o.id}`)).status, 409)
  // IPN lặp lại: đã xác nhận rồi
  assert.equal((await call('GET', `/payments/vnpay/ipn${back.search}`)).body.RspCode, '02')

  // COD không thanh toán online
  const { body: cod } = await call('POST', '/orders', { items: [{ id: 6, qty: 1 }], customer: { ...customer, pay: 'cod' } })
  assert.equal((await call('POST', `/payments/vnpay/${cod.id}`)).status, 400)
})
