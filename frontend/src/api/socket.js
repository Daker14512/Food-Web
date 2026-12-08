import { io } from 'socket.io-client'

// Một kết nối Socket.IO dùng chung, chỉ mở khi có trang cần. Vite proxy chuyển /socket.io sang backend
let socket = null

export function getSocket() {
  if (!socket) {
    socket = io({
      autoConnect: false,
      // Gửi token để admin nhận mọi đơn. Đọc lại mỗi lần kết nối vì có thể đã đăng nhập/đăng xuất
      auth: (cb) => {
        let token = null
        try {
          token = JSON.parse(localStorage.getItem('aurelia-auth'))?.state?.token || null
        } catch {
          // bỏ qua dữ liệu hỏng
        }
        cb(token ? { token } : {})
      },
    })
  }
  if (!socket.connected && !socket.active) socket.connect()
  return socket
}

// Theo dõi một đơn: gọi onOrder với dữ liệu mới nhất khi vào phòng, khi trạng thái đổi
// và sau mỗi lần kết nối lại (để không lỡ cập nhật khi mất mạng). Trả về hàm huỷ theo dõi.
export function watchOrder(id, { onOrder, onError, onConnection }) {
  const s = getSocket()
  const key = id.toUpperCase()
  const join = () =>
    s.timeout(8000).emit('order:watch', key, (err, res) => {
      if (err) return onError?.('Live updates are slow to respond')
      if (res?.error) return onError?.(res.error)
      onOrder(res.order)
    })
  const onUpdate = (o) => o.id === key && onOrder(o)
  const onConnect = () => {
    onConnection?.(true)
    join()
  }
  const onDisconnect = () => onConnection?.(false)
  const onConnectError = () => onConnection?.(false)

  s.on('order:update', onUpdate)
  s.on('connect', onConnect)
  s.on('disconnect', onDisconnect)
  s.on('connect_error', onConnectError)
  if (s.connected) onConnect()

  return () => {
    s.off('order:update', onUpdate)
    s.off('connect', onConnect)
    s.off('disconnect', onDisconnect)
    s.off('connect_error', onConnectError)
    if (s.connected) s.emit('order:unwatch', key)
  }
}
