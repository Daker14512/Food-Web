import { Router } from 'express'
import { optionalAuth } from '../auth.js'
import { chat } from '../chat/engine.js'
import { rateLimit } from '../util.js'

const r = Router()

// POST /api/chat { message, state, history } -> { reply, dishes?, actions?, links?, quick?, state }
r.post('/', rateLimit({ max: 40, windowMs: 5 * 60000 }), optionalAuth, async (req, res) => {
  const b = req.body || {}
  res.json(await chat({ message: b.message, state: b.state, history: b.history, user: req.user }))
})

export default r
