import { createServer } from 'node:http'
import { config } from './config.js'
import { openDb } from './db.js'
import { createApp } from './app.js'
import { attachRealtime } from './realtime.js'
import { startOrderTicker } from './routes/orders.js'

const db = openDb()
const server = createServer(createApp(db))
attachRealtime(server, db)
startOrderTicker(db, config.orderAdvanceMs)
server.listen(config.port, () => {
  console.log(`Aurelia API + Socket.IO on http://localhost:${config.port}`)
})
