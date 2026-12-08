import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { STEPS, useOrders } from '../store/orderStore'
import OrderSummary from '../components/OrderSummary'
import { errMsg } from '../api/client'

export default function OrderTracking() {
  const { id } = useParams()
  const order = useOrders((s) => s.orders.find((o) => o.id === id))
  const status = order?.status
  const [error, setError] = useState('')

  // Tải đơn từ server rồi hỏi lại mỗi 5 giây tới khi giao xong. Sau này thay bằng Socket.IO
  useEffect(() => {
    if (status >= 3) return
    const fetchOne = useOrders.getState().fetchOne
    const tick = () => fetchOne(id).then(() => setError(''), (e) => setError(errMsg(e)))
    if (status === undefined) tick()
    const timer = setInterval(tick, 5000)
    return () => clearInterval(timer)
  }, [id, status])

  if (!order) {
    return (
      <section className="px-5 py-28 text-center">
        <p className="text-muted">{error || 'Loading order…'}</p>
        <Link to="/orders" className="mt-4 inline-block text-gold underline">Back to orders</Link>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-2xl px-5 py-16">
      <div className="rounded-2xl border border-gold bg-card p-8">
        <div className="text-center">
          <div className="text-5xl">{status === 3 ? '✅' : '🎉'}</div>
          <h1 className="mt-3 font-serif text-3xl text-gold">Order {order.id}</h1>
          <p className="mt-1 text-sm text-muted">
            {order.totals.count} item{order.totals.count > 1 ? 's' : ''} · {order.customer.address}
          </p>
        </div>

        <ul className="my-8 space-y-1">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-4 py-2">
              <span
                className={`h-4 w-4 flex-none rounded-full border-2 transition-all duration-700 ${
                  i <= status ? 'border-gold bg-gold shadow-[0_0_12px_#d4af6a]' : 'border-line'
                }`}
              />
              <span className={`transition-colors duration-700 ${i <= status ? 'text-white' : 'text-muted'}`}>{s}</span>
            </li>
          ))}
        </ul>

        <div className="border-t border-line pt-4">
          <OrderSummary t={order.totals} promo={order.promo} />
        </div>
        <p className="mt-4 text-center text-xs text-muted">
          Payment: {order.customer.pay === 'cod' ? 'Cash on delivery' : 'VNPay'}
        </p>
      </div>
      <div className="mt-6 text-center">
        <Link to="/orders" className="text-gold underline">All my orders</Link>
      </div>
    </section>
  )
}