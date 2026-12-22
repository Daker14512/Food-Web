import { createServer } from 'node:http'
import { config } from './config.js'
import { connectDb } from './db.js'
import { createApp } from './app.js'
import { attachRealtime } from './realtime.js'
import { startOrderTicker } from './routes/orders.js'

try {
  await connectDb()
} catch (e) {
  console.error(`\nKhông kết nối được MongoDB tại ${config.mongoUri.replace(/\/\/[^@]*@/, '//***@')}`)
  console.error('Hãy bật MongoDB (local) hoặc kiểm tra MONGODB_URI trong backend/.env (Atlas).')
  console.error(`Chi tiết: ${e.message}\n`)
  process.exit(1)
}

const server = createServer(createApp())
attachRealtime(server)
startOrderTicker(config.orderAdvanceMs)
server.listen(config.port, () => {
  console.log(`Aurelia API + Socket.IO: http://localhost:${config.port}`)
  console.log(`VNPay: ${config.vnpay.mock ? 'GIẢ LẬP (chưa có mã sandbox)' : 'sandbox ' + config.vnpay.tmnCode}`)
})
