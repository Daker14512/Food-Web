import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { config } from '../src/config.js'
import { disconnectDb } from '../src/db.js'
import { createApp } from '../src/app.js'
import { Order, Reservation } from '../src/models.js'
import { parseDate, parseTime, parseGuests, parseBudget } from '../src/chat/parse.js'
import { norm } from '../src/chat/knowledge.js'
import { testDb, caller } from './helpers.js'

let server, call
const say = async (message, state, token, history) => {
  const r = await call('POST', '/chat', { message, state, history }, token)
  assert.equal(r.status, 200, r.text)
  return r.body
}
before(async () => {
  config.chat.apiKey = ''
  await testDb('chat')
  await new Promise((ok) => (server = createApp().listen(0, ok)))
  call = caller(`http://localhost:${server.address().port}/api`)
})
after(async () => {
  server.close()
  await disconnectDb()
})

test('parses Vietnamese and English dates, times, guests, budgets', () => {
  const now = new Date('2026-12-22T05:00:00Z') // thứ ba
  const d = (s) => parseDate(norm(s), now)
  assert.equal(d('tối nay'), '2026-12-22')
  assert.equal(d('ngày mai'), '2026-12-23')
  assert.equal(d('thứ bảy này'), '2026-12-26')
  assert.equal(d('Sunday'), '2026-12-27')
  assert.equal(d('25/12'), '2026-12-25')
  assert.equal(d('5/1'), '2027-01-05')
  assert.equal(d('31/2'), null)
  const t = (s) => parseTime(norm(s))
  assert.deepEqual(t('19h30'), { time: '7:30 PM' })
  assert.deepEqual(t('7 giờ rưỡi tối'), { time: '7:30 PM' })
  assert.deepEqual(t('8pm'), { time: '8:00 PM' })
  assert.deepEqual(t('18:00'), { time: '6:00 PM' })
  assert.deepEqual(t('10h sáng'), { off: true })
  assert.equal(t('4 người'), null)
  assert.equal(parseGuests(norm('cho 4 người')), 4)
  assert.equal(parseGuests('table for 2 at 7pm'), 2)
  assert.equal(parseGuests(norm('cho 7h tối')), null)
  assert.equal(parseBudget(norm('dưới $20'), 25000), 20)
  assert.equal(parseBudget(norm('dưới 500k'), 25000), 20)
  assert.equal(parseBudget('under 15', 25000), 15)
})

test('answers restaurant questions in the language of the guest', async () => {
  assert.match((await say('Mấy giờ mở cửa?')).reply, /10:00 – 23:00/)
  assert.match((await say('what are your opening hours?')).reply, /10:00 AM/)
  assert.match((await say('dia chi o dau')).reply, /128 Nguyen Hue/)
  assert.match((await say('có mã giảm giá không')).reply, /AURELIA10.*10%/)
  assert.match((await say('Tôi bị dị ứng hải sản, ăn được món nào?')).reply, /không dám khẳng định/)
  assert.match((await say('hello')).reply, /Aurelia assistant/)
})

test('finds dishes by name, category and budget', async () => {
  assert.deepEqual((await say('tôm hùm giá bao nhiêu?')).dishes.map((d) => d.id), [5])
  assert.deepEqual((await say('do you have a mocktail?')).dishes.map((d) => d.id), [18])
  assert.equal((await say('xem món tráng miệng')).dishes.length, 4)
  assert.ok((await say('gợi ý món ngon')).dishes.every((d) => d.signature))
  const cheap = await say('món nào dưới 10$?')
  assert.ok(cheap.dishes.length && cheap.dishes.every((d) => d.price <= 10))
})

test('adds a dish to the cart only when asked', async () => {
  assert.deepEqual((await say('thêm 2 tiramisu vào giỏ')).actions, [{ type: 'add', id: 11, qty: 2 }])
  assert.deepEqual((await say('add a lobster please')).actions, [{ type: 'add', id: 5, qty: 1 }])
  assert.equal((await say('tiramisu có ngon không?')).actions, undefined)
})

test('checks an order by code', async () => {
  const o = await call('POST', '/orders', { items: [{ id: 4, qty: 1 }], customer: { name: 'An', phone: '0901234567', address: '12 Le Loi, Q1', pay: 'cod' } })
  assert.match((await say(`đơn ${o.body.id} tới đâu rồi`)).reply, /đã nhận đơn/)
  assert.match((await say('AU-ZZZZZZ')).reply, /không tìm thấy/)
})

test('books a table step by step, only after confirmation', async () => {
  let r = await say('Tôi muốn đặt bàn cho 4 người tối mai')
  assert.match(r.reply, /mấy giờ/)
  r = await say('10h sáng', r.state)
  assert.match(r.reply, /18:00 đến 21:00/)
  r = await say('19h30', r.state)
  assert.match(r.reply, /tên/)
  r = await say('Trần Văn Bình', r.state)
  assert.match(r.reply, /Số điện thoại/)
  // Hỏi chen ngang rồi quay lại
  r = await say('địa chỉ ở đâu vậy?', r.state)
  assert.match(r.reply, /128 Nguyen Hue[\s\S]*Số điện thoại/)
  r = await say('0901 234 567', r.state)
  assert.match(r.reply, /Trần Văn Bình, 0901234567[\s\S]*19:30[\s\S]*4 người/)
  assert.equal(await Reservation.countDocuments(), 0)
  r = await say('Xác nhận', r.state)
  assert.match(r.reply, /RS-[A-Z2-9]{6}/)
  assert.equal(r.state.booking, undefined)
  const x = await Reservation.findOne().lean()
  assert.deepEqual([x.name, x.time, x.guests], ['Trần Văn Bình', '7:30 PM', 4])
})

test('booking can be cancelled midway and rejects bad state', async () => {
  let r = await say('book a table for 2 tonight')
  assert.match(r.reply, /What time/)
  r = await say('cancel', r.state)
  assert.equal(r.state.booking, undefined)
  // state do trình duyệt gửi bị sửa: server vẫn kiểm tra lại toàn bộ
  const before = await Reservation.countDocuments()
  await say('ok', { lang: 'vi', booking: { date: '2020-01-01', time: '7:00 PM', guests: 99, name: 'x', phone: '1' } })
  assert.equal(await Reservation.countDocuments(), before)
})

test('free-form questions go to Claude when a key is set, and fall back when it fails', async () => {
  const seen = []
  let ok = true
  const fake = http.createServer((req, res) => {
    let b = ''
    req.on('data', (c) => (b += c)).on('end', () => {
      seen.push(JSON.parse(b))
      res.writeHead(ok ? 200 : 400, { 'content-type': 'application/json' })
      res.end(
        JSON.stringify(
          ok
            ? { id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn', content: [{ type: 'text', text: '{"reply":"Vang đỏ hợp với bò.","dish_ids":[15,999]}' }], usage: { input_tokens: 1, output_tokens: 1 } }
            : { type: 'error', error: { type: 'invalid_request_error', message: 'no' } }
        )
      )
    })
  })
  await new Promise((r) => fake.listen(0, r))
  process.env.ANTHROPIC_BASE_URL = `http://localhost:${fake.address().port}`
  config.chat.apiKey = 'test'
  try {
    const r = await say('kỷ niệm ngày cưới thì sao nhỉ', { lang: 'vi' }, undefined, [{ role: 'user', text: 'hi' }])
    assert.equal(r.reply, 'Vang đỏ hợp với bò.')
    assert.deepEqual(r.dishes.map((d) => d.id), [15])
    assert.match(seen[0].system, /Wagyu A5 Steak/)
    assert.equal(seen[0].model, config.chat.model)
    ok = false
    assert.match((await say('kỷ niệm ngày cưới thì sao nhỉ')).reply, /chưa trả lời được/)
  } finally {
    config.chat.apiKey = ''
    delete process.env.ANTHROPIC_BASE_URL
    fake.close()
  }
})

test('reviews need an order; uploads need an admin and a real image; guests cancel their own booking', async () => {
  const { token } = (await call('POST', '/auth/register', { name: 'Ha', email: 'ha@x.vn', password: 'secret1' })).body
  const admin = (await call('POST', '/auth/login', { email: 'admin@aurelia.vn', password: 'admin123' })).body.token
  assert.equal((await call('POST', '/menu/4/reviews', { rating: 5 })).status, 401)
  assert.equal((await call('POST', '/menu/4/reviews', { rating: 5 }, token)).status, 403)
  await call('POST', '/orders', { items: [{ id: 4, qty: 1 }], customer: { name: 'Ha', phone: '0901234567', address: '12 Le Loi, Q1' } }, token)
  assert.equal(await Order.countDocuments({ user: { $ne: null } }), 1)
  assert.equal((await call('POST', '/menu/4/reviews', { rating: 9 }, token)).status, 400)
  await call('POST', '/menu/4/reviews', { rating: 3 }, token)
  assert.equal((await call('POST', '/menu/4/reviews', { rating: 5, comment: 'Great' }, token)).status, 201)
  const d = (await call('GET', '/menu/4')).body
  assert.deepEqual([d.rating, d.reviews, d.image], [5, 1, '/dishes/wagyu.webp'])
  assert.equal((await call('GET', '/menu/4/reviews')).body.length, 1)

  const up = (body, t) => fetch(`http://localhost:${server.address().port}/api/admin/uploads`, { method: 'POST', body, headers: { 'content-type': 'image/png', ...(t && { authorization: `Bearer ${t}` }) } })
  assert.equal((await up(Buffer.from('x'))).status, 401)
  assert.equal((await up(Buffer.from('<script>alert(1)</script>'), admin)).status, 400)
  assert.equal((await call('PATCH', '/admin/menu/4', { image: 'javascript:alert(1)' }, admin)).status, 400)

  const body = { name: 'Ha', phone: '0901234567', date: '2099-01-01', time: '7:00 PM', guests: 2 }
  const mine = (await call('POST', '/reservations', body, token)).body
  const other = (await call('POST', '/reservations', body)).body
  assert.equal((await call('POST', `/reservations/${other.ref}/cancel`, null, token)).status, 404)
  assert.equal((await call('POST', `/reservations/${mine.ref}/cancel`, null, token)).body.status, 'cancelled')
})
