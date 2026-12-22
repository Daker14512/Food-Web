import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { STEPS, useOrders } from '../store/orderStore'
import DishPhoto from '../components/DishPhoto'
import OrderSummary from '../components/OrderSummary'
import { fm } from '../utils/money'
import { errMsg } from '../api/client'
import { watchOrder } from '../api/socket'
import { payWithVnpay } from '../api/payments'

const PAY_LABEL = { paid: 'Paid', pending: 'Waiting for payment', failed: 'Payment failed', unpaid: 'Pay on delivery' }

export default function OrderTracking() {
  const { id } = useParams()
  const order = useOrders((s) => s.orders.find((o) => o.id === id))
  const status = order?.status
  const done = status >= 3
  const [error, setError] = useState('')
  const [live, setLive] = useState(false)
  const [params] = useSearchParams()
  const payResult = params.get('payment')
  const [paying, setPaying] = useState(false)

  const pay = async () => {
    setPaying(true)
    try {
      await payWithVnpay(id)
    } catch (e) {
      setError(errMsg(e))
      setPaying(false)
    }
  }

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

        {payResult === 'success' && order.payment?.status === 'paid' && (
          <p className="mt-6 rounded-xl border border-gold/60 bg-gold/10 p-3 text-center text-sm text-gold">
            Payment received. Thank you!
          </p>
        )}
        {payResult === 'failed' && order.payment?.status !== 'paid' && (
          <p className="mt-6 rounded-xl border border-red-400/60 bg-red-400/10 p-3 text-center text-sm text-red-300">
            The payment was not completed. You can try again below.
          </p>
        )}
        {error && order && <p className="mt-4 text-center text-sm text-red-400">{error}</p>}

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

        <div className="border-t border-line py-4">
          {order.items.map((i) => (
            <p key={i.id} className="flex items-center gap-3 py-1.5 text-sm">
              <DishPhoto dish={i} className="h-10 w-10 flex-none rounded-lg" />
              <Link to={`/dish/${i.id}`} className="flex-1 hover:text-gold">{i.qty} × {i.name}</Link>
              <span className="text-muted">{fm(i.price * i.qty)}</span>
            </p>
          ))}
        </div>
        <div className="border-t border-line pt-4">
          <OrderSummary t={order.totals} promo={order.promo} />
        </div>
        <p className="mt-4 text-center text-xs text-muted">
          Payment: {order.customer.pay === 'cod' ? 'Cash on delivery' : 'VNPay'} ·{' '}
          <span className={order.payment?.status === 'paid' ? 'text-gold' : ''}>
            {PAY_LABEL[order.payment?.status] || 'Pay on delivery'}
          </span>
        </p>
        {order.customer.pay === 'vnpay' && order.payment?.status !== 'paid' && (
          <div className="mt-4 text-center">
            <p className="mb-3 text-xs text-muted">The kitchen starts preparing once the payment is received.</p>
            <button
              onClick={pay}
              disabled={paying}
              className="rounded-full bg-gradient-to-br from-gold to-[#a67c34] px-8 py-3 font-medium text-[#1a1208] disabled:opacity-60"
            >
              {paying ? 'Opening VNPay…' : 'Pay with VNPay'}
            </button>
          </div>
        )}
      </div>
      <div className="mt-6 text-center">
        <Link to="/orders" className="text-gold underline">All my orders</Link>
      </div>
    </section>
  )
}