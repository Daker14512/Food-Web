import { Router } from 'express'
import { requireAdmin } from '../auth.js'
import { stockChat } from '../chat/stock.js'
import { Ingredient } from '../models.js'
import { MAX_QTY, adjustStock, createIngredient, deleteIngredient, loadStock, setAutoClose, setRecipe, setSoldOut, updateIngredient } from '../stock.js'
import { HttpError, str } from '../util.js'

const amount = (v) => (v === '' || v === null || typeof v === 'boolean' ? NaN : Number(v))
const okAmount = (n) => Number.isFinite(n) && n >= 0 && n <= MAX_QTY

function readIngredient(b, partial) {
  const out = {}
  const fields = {}
  if (!partial || b.name !== undefined) {
    out.name = str(b.name).slice(0, 60)
    if (!out.name) fields.name = 'Name is required'
  }
  // Không cho đổi đơn vị sau khi tạo: tồn kho và công thức cũ sẽ sai nghĩa
  if (!partial) {
    out.unit = str(b.unit)
    if (!['g', 'ml', 'pcs'].includes(out.unit)) fields.unit = 'Choose a unit'
  }
  for (const k of ['stock', 'low']) {
    if (b[k] === undefined) continue
    out[k] = amount(b[k])
    if (!okAmount(out[k])) fields[k] = 'Enter a number from 0'
  }
  if (Object.keys(fields).length) throw new HttpError(400, 'Please check the ingredient details', fields)
  return out
}

export const adminStock = Router()
adminStock.use(requireAdmin)

adminStock.get('/', async (_req, res) => res.json(await loadStock()))

adminStock.post('/ingredients', async (req, res) => {
  res.status(201).json(await createIngredient(readIngredient(req.body || {}, false)))
})

adminStock.patch('/ingredients/:id', async (req, res) => {
  const { stock, ...rest } = readIngredient(req.body || {}, true)
  const x = await updateIngredient(req.params.id, rest)
  if (stock === undefined) return res.json(x)
  await adjustStock([{ id: x.id, set: stock }])
  res.json({ ...x, stock })
})

adminStock.delete('/ingredients/:id', async (req, res) => {
  await deleteIngredient(req.params.id)
  res.json({ ok: true })
})

// { recipe: [{ ingredient, qty }] } cho một phần. Mảng rỗng = không theo dõi kho cho món này
adminStock.put('/recipes/:dishId', async (req, res) => {
  const rows = Array.isArray(req.body?.recipe) ? req.body.recipe.slice(0, 40) : null
  if (!rows) throw new HttpError(400, 'Recipe is required')
  const recipe = rows.map((x) => ({ ingredient: str(x?.ingredient), qty: amount(x?.qty) }))
  if (recipe.some((x) => !okAmount(x.qty) || x.qty < 0.01)) throw new HttpError(400, 'Every ingredient needs a quantity above 0')
  const ids = new Set(recipe.map((x) => x.ingredient))
  if (ids.size !== recipe.length) throw new HttpError(400, 'An ingredient is listed twice')
  if ((await Ingredient.countDocuments({ _id: { $in: [...ids] } })) !== ids.size) throw new HttpError(400, 'Unknown ingredient')
  await setRecipe(Number(req.params.dishId), recipe)
  res.json(await loadStock())
})

// Đóng/mở món: { ids: [4], soldOut: true }
adminStock.post('/dishes', async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Number.isInteger) : []
  if (!ids.length || typeof req.body.soldOut !== 'boolean') throw new HttpError(400, 'Choose at least one dish')
  await setSoldOut(ids, req.body.soldOut)
  res.json(await loadStock())
})

adminStock.put('/settings', async (req, res) => {
  if (typeof req.body?.autoClose !== 'boolean') throw new HttpError(400, 'autoClose must be true or false')
  await setAutoClose(req.body.autoClose)
  res.json(await loadStock())
})

// Chatbot kho: { message, state } -> { reply, dishRows?, quick?, state }
adminStock.post('/chat', async (req, res) => {
  res.json(await stockChat({ message: req.body?.message, state: req.body?.state }))
})
