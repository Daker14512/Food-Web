import { config } from './config.js'
import { openDb } from './db.js'
import { createApp } from './app.js'
import { startOrderTicker } from './routes/orders.js'

const db = openDb()
startOrderTicker(db, config.orderAdvanceMs)
createApp(db).listen(config.port, () => {
  console.log(`Aurelia API on http://localhost:${config.port}`)
})
