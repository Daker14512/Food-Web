import { EventEmitter } from 'node:events'

// Kênh sự kiện nội bộ: routes phát, realtime.js (Socket.IO) nghe và đẩy xuống trình duyệt.
// Sự kiện: 'order:created' (order), 'order:updated' (order), 'stock:updated' (kho hoặc món đóng/mở thay đổi)
export const bus = new EventEmitter()
bus.setMaxListeners(50)
