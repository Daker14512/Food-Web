// Công cụ dữ liệu MongoDB, không cần cài mongodump/mongorestore:
//   node scripts/db.js seed      xoá sạch rồi nạp menu, mã giảm giá, tài khoản và dữ liệu demo (đơn, đặt bàn, tin nhắn 30 ngày gần nhất)
//   node scripts/db.js reset     xoá sạch rồi chỉ nạp menu, mã giảm giá và tài khoản admin
//   node scripts/db.js export    xuất DB hiện tại ra thư mục ../database/*.json (Extended JSON, mở được bằng MongoDB Compass)
//   node scripts/db.js import    xoá sạch rồi nạp lại từ ../database/*.json
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { config } from '../src/config.js'
import { connectDb, disconnectDb, ensureSeed } from '../src/db.js'
import { models, Dish, Order, Reservation, Message, User } from '../src/models.js'
import { shortId, round2, todayVN } from '../src/util.js'

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../database')
const { EJSON } = mongoose.mongo.BSON
const cmd = process.argv[2]

async function wipe() {
  for (const m of Object.values(models)) await m.deleteMany({})
}

// Số ngẫu nhiên có hạt giống cố định để dữ liệu demo lần nào cũng giống nhau
let seed = 42
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
const pick = (a) => a[Math.floor(rnd() * a.length)]

async function demo() {
  const customer = await User.create({
    name: 'Nguyen Van An',
    email: 'khach@aurelia.vn',
    passwordHash: bcrypt.hashSync('khach123', 10),
    role: 'customer',
  })
  const dishes = await Dish.find().lean()
  const names = ['Nguyen Van An', 'Tran Thi Binh', 'Le Hoang Cuong', 'Pham Minh Duc', 'Vo Thu Ha', 'Dang Quoc Huy']
  const streets = ['12 Le Loi, District 1', '45 Pasteur, District 3', '88 Nguyen Trai, District 5', '9 Thao Dien, Thu Duc']
  const now = Date.now()
  const orders = []
  for (let day = 29; day >= 0; day--) {
    const n = 2 + Math.floor(rnd() * 5)
    for (let k = 0; k < n; k++) {
      const at = new Date(now - day * 86400000 - Math.floor(rnd() * 10) * 3600000)
      const items = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => pick(dishes))
        .filter((d, i, a) => a.indexOf(d) === i)
        .map((d) => ({ id: d._id, name: d.name, emoji: d.emoji, price: d.price, qty: 1 + Math.floor(rnd() * 2) }))
      const promo = rnd() < 0.2 ? 'AURELIA10' : null
      const sub = items.reduce((a, i) => a + i.price * i.qty, 0)
      const disc = promo ? sub * 0.1 : 0
      const service = (sub - disc) * config.serviceRate
      const pay = rnd() < 0.35 ? 'vnpay' : 'cod'
      const name = pick(names)
      // Đơn hôm nay để đủ trạng thái, đơn cũ đều đã giao
      const status = day === 0 ? Math.floor(rnd() * 4) : 3
      const paid = status === 3 || pay === 'vnpay'
      orders.push({
        _id: shortId('AU'),
        user: name === customer.name ? customer._id : null,
        items,
        promo,
        totals: { sub: round2(sub), disc: round2(disc), service: round2(service), total: round2(sub - disc + service), count: items.reduce((a, i) => a + i.qty, 0) },
        customer: { name, phone: `09${String(10000000 + Math.floor(rnd() * 89999999))}`, address: `${pick(streets)}, Ho Chi Minh City`, note: '', pay },
        status,
        payment: paid
          ? { status: 'paid', paidAt: at, ...(pay === 'vnpay' && { amountVnd: Math.round((sub - disc + service) * config.vnpay.usdToVnd), bankCode: 'NCB' }) }
          : { status: 'unpaid' },
        createdAt: at,
        updatedAt: at,
      })
    }
  }
  // timestamps: false để giữ ngày tạo trong quá khứ
  await Order.insertMany(orders, { timestamps: false })

  const times = ['6:00 PM', '6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM']
  const res = []
  for (let day = -5; day <= 7; day++) {
    const date = todayVN(new Date(now + day * 86400000))
    for (let k = 0; k < 1 + Math.floor(rnd() * 4); k++) {
      const name = pick(names)
      res.push({
        _id: shortId('RS'),
        user: name === customer.name ? customer._id : null,
        name,
        phone: `09${String(10000000 + Math.floor(rnd() * 89999999))}`,
        date,
        time: pick(times),
        guests: 2 + Math.floor(rnd() * 5),
        status: rnd() < 0.1 ? 'cancelled' : 'confirmed',
      })
    }
  }
  await Reservation.insertMany(res)

  await Message.insertMany([
    { name: 'Tran Thi Binh', email: 'binh@example.com', topic: 'Private event', message: 'Can we book the whole upper floor for a birthday dinner of 30 guests next month?' },
    { name: 'Le Hoang Cuong', email: 'cuong@example.com', topic: 'Feedback', message: 'The wagyu was perfect. Thank you for the lovely evening!', read: true },
    { name: 'Vo Thu Ha', email: 'ha@example.com', topic: 'General inquiry', message: 'Do you have vegetarian options on the tasting menu?' },
  ])
  return { orders: orders.length, reservations: res.length }
}

async function exportDb() {
  fs.mkdirSync(DIR, { recursive: true })
  for (const m of Object.values(models)) {
    const docs = await m.find().sort({ _id: 1 }).lean()
    const file = path.join(DIR, `${m.collection.collectionName}.json`)
    fs.writeFileSync(file, EJSON.stringify(docs, null, 2, { relaxed: true }) + '\n')
    console.log(`  ${m.collection.collectionName}: ${docs.length}`)
  }
  console.log(`Đã xuất ra ${DIR}`)
}

async function importDb() {
  if (!fs.existsSync(DIR)) throw new Error(`Không thấy thư mục ${DIR}`)
  await wipe()
  for (const m of Object.values(models)) {
    const file = path.join(DIR, `${m.collection.collectionName}.json`)
    if (!fs.existsSync(file)) continue
    const docs = EJSON.parse(fs.readFileSync(file, 'utf8'), { relaxed: true })
    // Ghi thẳng vào collection để giữ nguyên _id, createdAt, updatedAt
    if (docs.length) await m.collection.insertMany(docs)
    console.log(`  ${m.collection.collectionName}: ${docs.length}`)
  }
  await ensureSeed()
  console.log('Đã nạp dữ liệu từ thư mục database/')
}

const masked = config.mongoUri.replace(/\/\/[^@]*@/, '//***@')
try {
  await connectDb()
  console.log(`MongoDB: ${masked}`)
  if (cmd === 'seed') {
    await wipe()
    await ensureSeed()
    const n = await demo()
    console.log(`Đã nạp menu, mã AURELIA10, admin@aurelia.vn / ${config.adminPassword}, khach@aurelia.vn / khach123,`)
    console.log(`${n.orders} đơn demo, ${n.reservations} lượt đặt bàn, 3 tin nhắn.`)
  } else if (cmd === 'reset') {
    await wipe()
    await ensureSeed()
    console.log(`Đã xoá dữ liệu, chỉ còn menu, mã giảm giá và admin@aurelia.vn / ${config.adminPassword}`)
  } else if (cmd === 'export') {
    await exportDb()
  } else if (cmd === 'import') {
    await importDb()
  } else {
    console.log('Dùng: node scripts/db.js seed | reset | export | import')
  }
} catch (e) {
  console.error(`Lỗi (${masked}): ${e.message}`)
  process.exitCode = 1
} finally {
  await disconnectDb()
}
