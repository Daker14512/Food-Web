import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { STEPS, useOrders } from '../store/orderStore'
import OrderSummary from '../components/OrderSummary'
import { errMsg } from '../api/client'
import { watchOrder } from '../api/socket'

export default function OrderTracking() {
  const { id } = useParams()
  const order = useOrders((s) => s.orders.find((o) => o.id === id))
  const status = order?.status
  const done = status >= 3
  const [error, setError] = useState('')
  const [live, setLive] = useState(false)

  // Tải đơn qua API một lần (để hiện nhanh và báo lỗi rõ), rồi nhận trạng thái mới qua Socket.IO
  useEffect(() => {
    const { fetchOne } = useOrders.getState()
    fetchOne(id).then(() => setError(''), (e) => setError(errMsg(e)))
  }, [id])

  useEffect(() => {
    if (done) return
    const { upsert } = useOrders.getState()
    const stop = watchOrder(id, {
      onOrder: (o) => {
        upsert(o)
        setError('')
      },
      onError: setError,
      onConnection: setLive,
    })
    return () => {
      stop()
      setLive(false)
    }
  }, [id, done])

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
          {!done && (
            <p className="mt-3 inline-flex items-center gap-2 text-xs text-muted" aria-live="polite">
              <span className={`h-2 w-2 rounded-full ${live ? 'animate-pulse bg-gold' : 'bg-line'}`} />
              {live ? 'Live updates on' : 'Reconnecting…'}
            </p>
          )}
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