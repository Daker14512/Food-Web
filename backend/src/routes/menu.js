import { Router } from 'express'
import { HttpError } from '../util.js'

export const toDish = (r) => ({
  id: r.id,
  category: r.category,
  emoji: r.emoji,
  name: r.name,
  desc: r.description,
  price: r.price,
  signature: !!r.signature,
})

const r = Router()

r.get('/', (req, res) => {
  const rows = req.app.locals.db.prepare('SELECT * FROM dishes WHERE available = 1 ORDER BY sort, id').all()
  res.json(rows.map(toDish))
})

r.get('/:id', (req, res) => {
  const row = req.app.locals.db.prepare('SELECT * FROM dishes WHERE id = ? AND available = 1').get(req.params.id)
  if (!row) throw new HttpError(404, 'Dish not found')
  res.json(toDish(row))
})

export default r
