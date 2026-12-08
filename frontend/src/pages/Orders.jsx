import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { errMsg } from '../api/client'
import { STEPS, useOrders } from '../store/orderStore'
import { fm } from '../utils/money'

export default function Orders() {
  const orders = useOrders((s) => s.orders)
  const [state, setState] = useState({ loading: true, error: '' })

  useEffect(() => {
    useOrders
      .getState()
      .loadList()
      .then(
        () => setState({ loading: false, error: '' }),
        (e) => setState({ loading: false, error: errMsg(e) })
      )
  }, [])
  return (
    <section className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="mb-8 font-serif text-4xl">
        My <span className="text-gold">orders</span>
      </h1>
      {state.loading && <p className="text-muted">Loading orders…</p>}
      {state.error && <p className="text-red-400">{state.error}</p>}
      {!state.loading && !state.error && orders.length === 0 && <p className="text-muted">No orders yet.</p>}
      <div className="space-y-4">
        {orders.map((o) => (
          <Link
            key={o.id}
            to={`/orders/${o.id}`}
            className="flex items-center justify-between rounded-2xl border border-line bg-card p-5 transition hover:border-gold"
          >
            <div>
              <p className="font-serif text-lg">{o.id}</p>
              <p className="text-xs text-muted">{new Date(o.createdAt).toLocaleString()}</p>
            </div>
            <div className="text-right">
              <p className="text-gold">{fm(o.totals.total)}</p>
              <p className="text-xs text-muted">{STEPS[o.status]}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}