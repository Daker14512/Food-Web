import { bus } from './events.js'
import { Dish, Ingredient, Order, Setting } from './models.js'
import { HttpError } from './util.js'

// Mọi thay đổi kho và đóng/mở món đi qua đây, để trang admin được báo realtime và "tự đóng món" luôn chạy

export const MAX_QTY = 1e7
const round = (n) => Math.round(n * 100) / 100
const changed = () => bus.emit('stock:updated')

export const getSettings = async () => ({ autoClose: !!(await Setting.findById('main').lean())?.autoClose })

export const toIngredient = (x) => ({ id: x._id, name: x.name, aliases: x.aliases || [], unit: x.unit, stock: x.stock, low: x.low })

// Kho hiện tại, và mỗi món còn nấu được bao nhiêu phần (portions = null khi món chưa có công thức)
export async function loadStock() {
  const [ings, rows, settings] = await Promise.all([
    Ingredient.find().lean(),
    Dish.find().sort({ sort: 1, _id: 1 }).lean(),
    getSettings(),
  ])
  const ingredients = ings.map(toIngredient).sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  const byId = new Map(ingredients.map((x) => [x.id, x]))
  const dishes = rows.map((d) => {
    const recipe = (d.recipe || []).map(({ ingredient, qty }) => ({ ingredient, qty }))
    const left = recipe.map((x) => Math.floor(round((byId.get(x.ingredient)?.stock || 0) / x.qty)))
    return {
      id: d._id,
      name: d.name,
      emoji: d.emoji,
      image: d.image || '',
      category: d.category,
      available: d.available !== false,
      soldOut: !!d.soldOut,
      recipe,
      portions: recipe.length ? Math.min(...left) : null,
      missing: recipe.filter((_, i) => left[i] < 1).map((x) => byId.get(x.ingredient)?.name || x.ingredient),
    }
  })
  return { ingredients, dishes, ...settings }
}

// Đóng/mở món. Trả về id những món thật sự đổi trạng thái
export async function setSoldOut(ids, soldOut) {
  const rows = await Dish.find({ _id: { $in: ids }, soldOut: soldOut ? { $ne: true } : true }).select('_id').lean()
  const hit = rows.map((d) => d._id)
  if (hit.length) {
    await Dish.updateMany({ _id: { $in: hit } }, { $set: { soldOut } })
    changed()
  }
  return hit
}

// Khi bật "tự đóng món": đóng mọi món không còn đủ nguyên liệu cho một phần.
// Không bao giờ tự mở lại, việc mở luôn do admin quyết định
export async function autoClose() {
  if (!(await getSettings()).autoClose) return []
  const { dishes } = await loadStock()
  return setSoldOut(dishes.filter((d) => d.portions === 0 && !d.soldOut).map((d) => d.id), true)
}

export async function setAutoClose(on) {
  await Setting.updateOne({ _id: 'main' }, { $set: { autoClose: !!on } }, { upsert: true })
  const closed = await autoClose()
  changed()
  return closed
}

// Cộng/trừ (delta) hoặc đặt lại (set) tồn kho, không xuống dưới 0.
// Tính ngay trong MongoDB để hai đơn cùng lúc không ghi đè nhau
async function change(id, { delta, set }) {
  const value = set !== undefined ? round(set) : { $round: [{ $max: [0, { $add: ['$stock', delta] }] }, 2] }
  const x = await Ingredient.findOneAndUpdate({ _id: id }, [{ $set: { stock: value, updatedAt: '$$NOW' } }], {
    returnDocument: 'before',
    updatePipeline: true,
  }).lean()
  if (!x) return null
  const after = set !== undefined ? round(set) : round(Math.max(0, x.stock + delta))
  return { id, name: x.name, unit: x.unit, before: x.stock, after }
}

export async function adjustStock(ops) {
  const done = []
  for (const op of ops) {
    const n = op.set ?? op.delta
    if (!Number.isFinite(n) || Math.abs(n) > MAX_QTY || op.set < 0) throw new HttpError(400, 'Enter a valid quantity')
    const r = await change(op.id, op)
    if (r) done.push(r)
  }
  const closed = await autoClose()
  if (done.length) changed()
  return { done, closed }
}

// Trừ nguyên liệu cho một đơn, mỗi đơn đúng một lần.
// Kho lệch hay lỗi cũng không được làm hỏng đơn của khách, nên chỉ ghi log
export async function takeStock(orderId) {
  try {
    const o = await Order.findOneAndUpdate({ _id: orderId, stockTaken: { $ne: true } }, { $set: { stockTaken: true } }, { timestamps: false }).lean()
    if (!o) return
    const dishes = new Map((await Dish.find({ _id: { $in: o.items.map((i) => i.id) } }).lean()).map((d) => [d._id, d]))
    const need = new Map()
    for (const it of o.items) {
      for (const x of dishes.get(it.id)?.recipe || []) need.set(x.ingredient, (need.get(x.ingredient) || 0) + x.qty * it.qty)
    }
    if (need.size) await adjustStock([...need].map(([id, qty]) => ({ id, delta: -qty })))
  } catch (e) {
    console.error(`trừ kho cho đơn ${orderId}:`, e.message)
  }
}

const slug = (name) =>
  name
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export async function createIngredient({ name, unit, stock = 0, low = 0 }) {
  if (await Ingredient.exists({ name })) throw new HttpError(409, 'This ingredient already exists', { name: 'This ingredient already exists' })
  // "Bơ" và "Bò" trùng tên không dấu nên thêm số phía sau
  const base = slug(name) || 'nguyen-lieu'
  let id = base
  for (let n = 2; await Ingredient.exists({ _id: id }); n++) id = `${base}-${n}`
  const x = await Ingredient.create({ _id: id, name, unit, stock: round(stock), low: round(low) })
  changed()
  return toIngredient(x)
}

export async function updateIngredient(id, data) {
  const x = await Ingredient.findByIdAndUpdate(id, { $set: data }, { returnDocument: 'after', runValidators: true }).lean()
  if (!x) throw new HttpError(404, 'Ingredient not found')
  changed()
  return toIngredient(x)
}

export async function deleteIngredient(id) {
  const used = await Dish.find({ 'recipe.ingredient': id }).select('name').lean()
  if (used.length) throw new HttpError(409, `Still used in: ${used.map((d) => d.name).join(', ')}. Remove it from those recipes first`)
  if (!(await Ingredient.findByIdAndDelete(id))) throw new HttpError(404, 'Ingredient not found')
  changed()
}

export async function setRecipe(dishId, recipe) {
  const d = await Dish.findByIdAndUpdate(dishId, { $set: { recipe } }, { returnDocument: 'after', runValidators: true }).lean()
  if (!d) throw new HttpError(404, 'Dish not found')
  await autoClose()
  changed()
}
