import { Router } from 'express'
import { requireAdmin } from '../auth.js'
import { Dish } from '../models.js'
import { HttpError, str } from '../util.js'

export const CATEGORIES = ['Starters', 'Mains', 'Desserts', 'Drinks']

export const toDish = (d) => ({
  id: d._id,
  category: d.category,
  emoji: d.emoji,
  name: d.name,
  desc: d.desc,
  price: d.price,
  signature: !!d.signature,
  available: d.available !== false,
})

const r = Router()

// Khách chỉ thấy món đang bán. Admin thêm ?all=1 để thấy cả món đã ẩn (route /api/admin/menu)
r.get('/', async (_req, res) => {
  const rows = await Dish.find({ available: true }).sort({ sort: 1, _id: 1 }).lean()
  res.json(rows.map(toDish))
})

r.get('/:id', async (req, res) => {
  const id = Number(req.params.id)
  const d = Number.isInteger(id) ? await Dish.findOne({ _id: id, available: true }).lean() : null
  if (!d) throw new HttpError(404, 'Dish not found')
  res.json(toDish(d))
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
  if (b.signature !== undefined) out.signature = !!b.signature
  if (b.available !== undefined) out.available = !!b.available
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
