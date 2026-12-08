import { Router } from 'express'
import { HttpError } from '../util.js'

export const findPromo = (db, code) =>
  code ? db.prepare('SELECT code, rate FROM promos WHERE code = ? AND active = 1').get(String(code).trim()) : null

const r = Router()

r.get('/:code', (req, res) => {
  const p = findPromo(req.app.locals.db, req.params.code)
  if (!p) throw new HttpError(404, 'Invalid promo code')
  res.json(p)
})

export default r
