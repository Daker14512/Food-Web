import { Router } from 'express'
import { requireAdmin, requireAuth } from '../auth.js'
import { Dish, Order, Review } from '../models.js'
import { HttpError, str } from '../util.js'

export const CATEGORIES = ['Starters', 'Mains', 'Desserts', 'Drinks']

export const toDish = (d) => ({
  id: d._id,
  category: d.category,
  emoji: d.emoji,
  image: d.image || '',
  name: d.name,
  desc: d.desc,
  price: d.price,
  signature: !!d.signature,
  available: d.available !== false,
  soldOut: !!d.soldOut,
})

// Điểm trung bình và số đánh giá theo món: Map(id -> { rating, reviews })
async function ratings(match = {}) {
  const rows = await Review.aggregate([{ $match: match }, { $group: { _id: '$dish', avg: { $avg: '$rating' }, n: { $sum: 1 } } }])
  return new Map(rows.map((x) => [x._id, { rating: Math.round(x.avg * 10) / 10, reviews: x.n }]))
}
const NO_RATING = { rating: null, reviews: 0 }

const r = Router()

// Khách chỉ thấy món đang bán. Admin thêm ?all=1 để thấy cả món đã ẩn (route /api/admin/menu)
r.get('/', async (_req, res) => {
  const [rows, stars] = await Promise.all([Dish.find({ available: true }).sort({ sort: 1, _id: 1 }).lean(), ratings()])
  res.json(rows.map((d) => ({ ...toDish(d), ...(stars.get(d._id) || NO_RATING) })))
})

async function findDish(raw) {
  const id = Number(raw)
  const d = Number.isInteger(id) ? await Dish.findOne({ _id: id, available: true }).lean() : null
  if (!d) throw new HttpError(404, 'Dish not found')
  return d
}

r.get('/:id', async (req, res) => {
  const d = await findDish(req.params.id)
  res.json({ ...toDish(d), ...((await ratings({ dish: d._id })).get(d._id) || NO_RATING) })
})

const toReview = (x) => ({
  id: String(x._id),
  name: x.name,
  rating: x.rating,
  comment: x.comment,
  createdAt: new Date(x.updatedAt).getTime(),
})

r.get('/:id/reviews', async (req, res) => {
  const d = await findDish(req.params.id)
  const rows = await Review.find({ dish: d._id }).sort({ updatedAt: -1 }).limit(50).lean()
  res.json(rows.map(toReview))
})

// GIẢ ĐỊNH: chỉ khách đã đặt món này (bằng tài khoản đang đăng nhập) mới được đánh giá
r.post('/:id/reviews', requireAuth, async (req, res) => {
  const d = await findDish(req.params.id)
  const rating = Number(req.body?.rating)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpError(400, 'Choose 1 to 5 stars')
  if (!(await Order.exists({ user: req.user.id, 'items.id': d._id }))) {
    throw new HttpError(403, 'Only guests who have ordered this dish can review it')
  }
  const x = await Review.findOneAndUpdate(
    { dish: d._id, user: req.user.id },
    { $set: { name: req.user.name, rating, comment: str(req.body?.comment).slice(0, 500) } },
    { upsert: true, returnDocument: 'after' }
  ).lean()
  res.status(201).json(toReview(x))
})

// ----- Quản lý menu (admin) -----
function readDish(b, partial) {
  const out = {}
  const fields = {}
  if (!partial || b.name !== undefined) {
    out.name = str(b.name).slice(0, 80)
    if (!out.name) fields.name = 'Name is required'
  }
  if (!partial || b.category !== undefined) {
    out.category = str(b.category)
    if (!CATEGORIES.includes(out.category)) fields.category = 'Choose a category'
  }
  if (!partial || b.price !== undefined) {
    out.price = Math.round(Number(b.price) * 100) / 100
    if (!Number.isFinite(out.price) || out.price < 0 || out.price > 100000) fields.price = 'Enter a valid price'
  }
  if (b.desc !== undefined) out.desc = str(b.desc).slice(0, 300)
  if (b.emoji !== undefined) out.emoji = str(b.emoji).slice(0, 8)
  if (b.image !== undefined) {
    out.image = str(b.image).slice(0, 300)
    if (out.image && !/^(https:\/\/|\/dishes\/|\/api\/uploads\/)/.test(out.image)) fields.image = 'Upload a photo or paste an https:// link'
  }
  if (b.signature !== undefined) out.signature = !!b.signature
  if (b.available !== undefined) out.available = !!b.available
  if (b.soldOut !== undefined) out.soldOut = !!b.soldOut
  if (Object.keys(fields).length) throw new HttpError(400, 'Please check the dish details', fields)
  return out
}

export const adminMenu = Router()
adminMenu.use(requireAdmin)

adminMenu.get('/', async (_req, res) => {
  const rows = await Dish.find().sort({ sort: 1, _id: 1 }).lean()
  res.json(rows.map(toDish))
})

adminMenu.post('/', async (req, res) => {
  const data = readDish(req.body || {}, false)
  const last = await Dish.findOne().sort({ _id: -1 }).lean()
  const id = (last?._id ?? -1) + 1
  const d = await Dish.create({ ...data, _id: id, sort: id })
  res.status(201).json(toDish(d))
})

adminMenu.patch('/:id', async (req, res) => {
  const data = readDish(req.body || {}, true)
  const d = await Dish.findByIdAndUpdate(Number(req.params.id), data, { returnDocument: 'after', runValidators: true }).lean()
  if (!d) throw new HttpError(404, 'Dish not found')
  res.json(toDish(d))
})

// Không xoá hẳn để đơn cũ vẫn giữ tên món; chỉ ẩn khỏi menu
adminMenu.delete('/:id', async (req, res) => {
  const d = await Dish.findByIdAndUpdate(Number(req.params.id), { available: false }, { returnDocument: 'after' }).lean()
  if (!d) throw new HttpError(404, 'Dish not found')
  res.json(toDish(d))
})

export default r
