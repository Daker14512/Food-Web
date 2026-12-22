import { Router } from 'express'
import { Promo } from '../models.js'
import { HttpError } from '../util.js'

export async function findPromo(code) {
  const c = typeof code === 'string' ? code.trim().toUpperCase() : ''
  if (!c) return null
  const p = await Promo.findOne({ _id: c, active: true }).lean()
  return p ? { code: p._id, rate: p.rate } : null
}

const r = Router()

r.get('/:code', async (req, res) => {
  const p = await findPromo(req.params.code)
  if (!p) throw new HttpError(404, 'Invalid promo code')
  res.json(p)
})

export default r
