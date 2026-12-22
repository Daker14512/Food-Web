import { api } from './client'

// Tạo link thanh toán VNPay cho đơn rồi chuyển trình duyệt sang đó.
// Server chưa có mã VNPay thì link trỏ tới cổng giả lập của chính server
export async function payWithVnpay(orderId) {
  const { data } = await api.post(`/payments/vnpay/${encodeURIComponent(orderId)}`)
  window.location.assign(data.url)
}
