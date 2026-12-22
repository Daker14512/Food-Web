import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { disconnectDb, ensureSeed } from '../src/db.js'
import { createApp } from '../src/app.js'
import { Dish, Ingredient, Order } from '../src/models.js'
import { fmtQty, matchIngredients, parseOps, parseQty } from '../src/chat/stock.js'
import { seedIngredients } from '../src/seed.js'
import { testDb, caller } from './helpers.js'

let server, call, token
const customer = { name: 'An', phone: '0901234567', address: '12 Le Loi, Q1, HCMC', pay: 'cod' }
const order = (items, pay = 'cod') => call('POST', '/orders', { items, customer: { ...customer, pay } })
const stockOf = async (id) => (await Ingredient.findById(id).lean()).stock
const dish = async (id) => (await call('GET', '/admin/stock', null, token)).body.dishes.find((d) => d.id === id)
const say = async (message, state) => {
  const r = await call('POST', '/admin/stock/chat', { message, state }, token)
  assert.equal(r.status, 200, r.text)
  return r.body
}
before(async () => {
  await testDb('stock')
  await new Promise((ok) => (server = createApp().listen(0, ok)))
  call = caller(`http://localhost:${server.address().port}/api`)
  token = (await call('POST', '/auth/login', { email: 'admin@aurelia.vn', password: 'admin123' })).body.token
})
after(async () => {
  server.close()
  await disconnectDb()
})

test('reads Vietnamese and English quantities', () => {
  const p = (s) => {
    const r = parseQty(s)
    return r && [r.value, r.unit]
  }
  assert.deepEqual(p('5kg bò'), [5000, 'g'])
  assert.deepEqual(p('1,5 lít kem'), [1500, 'ml'])
  assert.deepEqual(p('2 ký rưỡi'), [2500, 'g'])
  assert.deepEqual(p('nửa ký tỏi'), [500, 'g'])
  assert.deepEqual(p('1.500 g'), [1500, 'g'])
  assert.deepEqual(p('1.500 kg'), [1500, 'g'])
  assert.deepEqual(p('1.234,5 kg'), [1234500, 'g'])
  assert.deepEqual(p('4 con tôm hùm'), [4, 'pcs'])
  assert.deepEqual(p('5 bò'), [5, null])
  assert.equal(p('bò wagyu A5'), null)
  assert.equal(p('-5kg'), null)
  // Số bot in ra phải đọc ngược lại được, vì nút gợi ý gửi lại đúng câu đó
  for (const n of [1, 250, 1234, 2500, 1234500]) for (const lang of ['vi', 'en']) assert.deepEqual(p(fmtQty(n, 'g', lang)), [n, 'g'], fmtQty(n, 'g', lang))
})

test('matches ingredients by name, respecting accents', () => {
  const all = seedIngredients.map((x) => ({ ...x, id: x._id }))
  const m = (s) => {
    const r = matchIngredients(s, all)
    return [r.hits.map((x) => x.id).sort().join(), r.sure]
  }
  assert.deepEqual(m('bò'), ['bo-wagyu', true])
  assert.deepEqual(m('bơ'), ['bo-lat', true])
  assert.deepEqual(m('bo'), ['bo-lat,bo-wagyu', false])
  assert.deepEqual(m('tôm hùm'), ['tom-hum', true])
  assert.deepEqual(m('tom su'), ['tom-su', true])
  assert.deepEqual(m('phô mai'), ['mascarpone,pho-mai-parmesan', false])
  assert.equal(m('thịt bò úc')[1], false)
  assert.deepEqual(m('cá mú'), ['', false])
  assert.deepEqual(parseOps('nhập 5kg bò, 2,5kg tôm và hết tôm hùm').map((o) => [o.op, o.qty?.value, o.name]), [['in', 5000, 'bò'], ['in', 2500, 'tôm'], ['zero', undefined, 'tôm hùm']])
})

test('stock is admin only', async () => {
  const guest = (await call('POST', '/auth/register', { name: 'G', email: 'g@x.vn', password: 'secret1' })).body.token
  for (const [m, path] of [['GET', '/admin/stock'], ['POST', '/admin/stock/chat'], ['POST', '/admin/stock/dishes'], ['PUT', '/admin/stock/settings']]) {
    assert.equal((await call(m, path, m === 'GET' ? null : {})).status, 401)
    assert.equal((await call(m, path, m === 'GET' ? null : {}, guest)).status, 403)
  }
})

test('every seeded recipe uses known ingredients and can be cooked', async () => {
  const { body } = await call('GET', '/admin/stock', null, token)
  assert.equal(body.dishes.length, 19)
  for (const d of body.dishes) assert.ok(d.portions > 0, d.name)
})

test('upgrading an older database adds stock without touching existing data', async () => {
  await Ingredient.deleteMany({})
  await mongoose.connection.collection('dishes').updateMany({}, { $unset: { recipe: '', soldOut: '' } })
  await Dish.updateOne({ _id: 3 }, { $set: { name: 'My own dish', price: 1 } })
  await ensureSeed()
  assert.equal(await Ingredient.countDocuments(), seedIngredients.length)
  assert.equal((await Dish.findById(4).lean()).recipe.length, 4)
  const own = await Dish.findById(3).lean()
  assert.deepEqual([own.name, own.price, own.recipe], ['My own dish', 1, undefined])
  assert.equal((await dish(3)).portions, null)
  assert.equal((await call('GET', '/menu')).body.length, 19)
  await Ingredient.updateOne({ _id: 'toi' }, { stock: 7 })
  await ensureSeed()
  assert.equal(await stockOf('toi'), 7)
  await Ingredient.updateOne({ _id: 'toi' }, { stock: 1000 })
})

test('orders take ingredients once: cash at once, VNPay after payment', async () => {
  const [beef, lobster] = [await stockOf('bo-wagyu'), await stockOf('tom-hum')]
  const { body: o } = await order([{ id: 4, qty: 2 }])
  assert.equal(await stockOf('bo-wagyu'), beef - 400)
  await call('PATCH', `/orders/${o.id}/status`, { status: 3 }, token)
  assert.equal(await stockOf('bo-wagyu'), beef - 400)

  const { body: v } = await order([{ id: 5, qty: 1 }], 'vnpay')
  assert.equal(await stockOf('tom-hum'), lobster)
  const pay = await call('POST', `/payments/vnpay/${v.id}`)
  const page = await call('GET', `/payments/mock${new URL(pay.body.url).search}`)
  const back = new URL(/class="ok" href="([^"]+)"/.exec(page.text)[1].replace(/&#38;/g, '&'))
  await call('GET', `/payments/vnpay/return${back.search}`)
  await call('GET', `/payments/vnpay/ipn${back.search}`)
  assert.equal(await stockOf('tom-hum'), lobster - 1)
  assert.equal((await Order.findById(v.id).lean()).stockTaken, true)

  // Nhiều đơn cùng lúc không ghi đè nhau
  const before = await stockOf('bot-matcha')
  await Promise.all(Array.from({ length: 6 }, () => order([{ id: 17, qty: 1 }])))
  assert.equal(await stockOf('bot-matcha'), before - 24)
})

test('chatbot updates stock and can undo', async () => {
  const beef = await stockOf('bo-wagyu')
  let r = await say('nhập 5kg bò, 2 con vịt')
  assert.match(r.reply, /Bò Wagyu A5: .* → /)
  assert.equal(await stockOf('bo-wagyu'), beef + 5000)
  assert.equal(await stockOf('vit'), 12)
  r = await say('Hoàn tác', r.state)
  assert.equal(await stockOf('bo-wagyu'), beef)
  assert.equal(await stockOf('vit'), 10)
  assert.match((await say('hoàn tác', r.state)).reply, /Không có thay đổi/)
  await say('trừ 300g cá hồi')
  assert.equal(await stockOf('ca-hoi'), 4700)
  await say('Set salmon 5kg')
  assert.equal(await stockOf('ca-hoi'), 5000)
})

test('chatbot asks instead of guessing', async () => {
  const snap = async () => JSON.stringify((await Ingredient.find().sort('_id').lean()).map((x) => [x._id, x.stock]))
  const was = await snap()
  assert.match((await say('nhập 5 bò')).reply, /5 gì/)
  let r = await say('nhập 5kg bo')
  assert.match(r.reply, /hay/)
  assert.ok(r.quick.length >= 2)
  r = await say('nhập 5kg thịt bò úc')
  assert.ok(r.quick.some((x) => x.startsWith('Thêm nguyên liệu mới')))
  assert.match((await say('nhập 3 lít bò')).reply, /tính theo g/)
  for (const m of ['bò còn bao nhiêu?', 'đừng nhập 5kg bò', 'nhập 5kg bò chưa?', 'xin chào', 'hôm nay trời đẹp', 'đặt hàng 5kg bò', 'nhập -5kg bò', 'nhập 99999999kg bò']) await say(m)
  assert.equal(await snap(), was)
  // Nút gợi ý chạy đúng khi bấm
  await say((await say('nhập 5 bò')).quick[1])
  assert.equal(await stockOf('bo-wagyu'), JSON.parse(was).find((x) => x[0] === 'bo-wagyu')[1] + 5000)
})

test('admin closes and reopens a dish that ran out', async () => {
  let r = await say('hết tôm hùm')
  assert.equal(await stockOf('tom-hum'), 0)
  assert.deepEqual(r.dishRows.map((d) => [d.id, d.soldOut]), [[5, false]])
  // Mặc định chỉ báo, không tự đóng
  assert.equal((await dish(5)).soldOut, false)
  assert.match((await say('món nào hết nguyên liệu?')).reply, /Butter-Grilled Lobster: hết nguyên liệu \(Tôm hùm\)/)
  for (const m of ['đừng đóng món Butter-Grilled Lobster', 'có nên đóng món Butter-Grilled Lobster không?']) {
    await say(m)
    assert.equal((await dish(5)).soldOut, false, m)
  }
  r = await say('Đóng các món hết nguyên liệu')
  assert.match(r.reply, /Đã đóng: Butter-Grilled Lobster/)

  // Khách: vẫn thấy món nhưng không đặt được, chatbot khách không mời
  assert.equal((await call('GET', '/menu')).body.find((d) => d.id === 5).soldOut, true)
  const no = await order([{ id: 5, qty: 1 }])
  assert.equal(no.status, 400)
  assert.match(no.body.error, /Butter-Grilled Lobster is sold out/)
  const guest = (await call('POST', '/chat', { message: 'thêm 1 tôm hùm vào giỏ' })).body
  assert.equal(guest.actions, undefined)
  assert.match(guest.reply, /tạm hết/)

  r = await say('nhập 5 con tôm hùm')
  assert.match(r.reply, /đã đủ nguyên liệu để mở lại/)
  assert.equal((await dish(5)).soldOut, true)
  r = await say('Mở món Butter-Grilled Lobster')
  assert.equal((await dish(5)).soldOut, false)
  await say('hoàn tác', r.state)
  assert.equal((await dish(5)).soldOut, true)
  await say('mở lại các món đủ nguyên liệu')
  assert.equal((await dish(5)).soldOut, false)
  assert.equal((await order([{ id: 5, qty: 1 }])).status, 201)
})

test('closing several dishes by name, and exact names win over aliases', async () => {
  await say('đóng món tiramisu và vịt quay')
  assert.deepEqual([(await dish(11)).soldOut, (await dish(7)).soldOut], [true, true])
  await say('Reopen Classic Tiramisu, Peking Duck')
  assert.deepEqual([(await dish(11)).soldOut, (await dish(7)).soldOut], [false, false])
  const { body: d } = await call('POST', '/admin/menu', { name: 'Salad', category: 'Starters', price: 9 }, token)
  await say('Đóng món Salad')
  assert.deepEqual([(await dish(d.id)).soldOut, (await dish(1)).soldOut], [true, false])
  const r = await say('đóng các món dùng tôm')
  assert.ok(r.dishRows.every((x) => !x.soldOut))
})

test('auto close is opt-in and never reopens by itself', async () => {
  assert.match((await say('bật tự đóng món')).reply, /Đã bật/)
  await say('kiểm kho vịt còn 1 con')
  await order([{ id: 7, qty: 1 }])
  assert.equal((await dish(7)).soldOut, true)
  await say('nhập 3 con vịt')
  assert.equal((await dish(7)).soldOut, true)
  assert.match((await say('tắt tự đóng món')).reply, /Đã tắt/)
  await say('hết sò điệp')
  assert.equal((await dish(8)).soldOut, false)
})

test('manages ingredients and recipes through the API', async () => {
  assert.equal((await call('POST', '/admin/stock/ingredients', { name: '', unit: 'x', stock: -1 }, token)).status, 400)
  const x = (await call('POST', '/admin/stock/ingredients', { name: 'Bánh phở', unit: 'g', stock: 1000, low: 200 }, token)).body
  assert.equal(x.id, 'banh-pho')
  assert.equal((await call('POST', '/admin/stock/ingredients', { name: 'Bánh phở', unit: 'g' }, token)).status, 409)
  const d = (await call('POST', '/admin/menu', { name: 'Pho', category: 'Mains', price: 9 }, token)).body
  const put = (recipe) => call('PUT', `/admin/stock/recipes/${d.id}`, { recipe }, token)
  assert.equal((await put([{ ingredient: 'nope', qty: 1 }])).status, 400)
  assert.equal((await put([{ ingredient: x.id, qty: 0 }])).status, 400)
  assert.equal((await put([{ ingredient: x.id, qty: 150 }])).status, 200)
  assert.equal((await dish(d.id)).portions, 6)
  assert.equal((await call('DELETE', `/admin/stock/ingredients/${x.id}`, null, token)).status, 409)
  assert.equal((await call('PATCH', `/admin/stock/ingredients/${x.id}`, { stock: 100, low: 50 }, token)).body.stock, 100)
  assert.equal((await dish(d.id)).portions, 0)
  await put([])
  assert.equal((await call('DELETE', `/admin/stock/ingredients/${x.id}`, null, token)).status, 200)
  assert.equal((await call('PATCH', '/admin/stock/ingredients/nope', { low: 1 }, token)).status, 404)
  await say('Thêm nguyên liệu mới Húng quế 500g')
  assert.deepEqual((await Ingredient.findById('hung-que').lean()).name, 'Húng quế')
})
