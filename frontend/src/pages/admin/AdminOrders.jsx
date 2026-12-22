import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, errMsg } from '../../api/client'
import { STEPS } from '../../store/orderStore'
import { fm } from '../../utils/money'
import { inputCls } from '../../utils/ui'
import { chip, fmtTime } from './shared'
import { getSocket } from '../../api/socket'

const SHORT = ['Received', 'Preparing', 'Out for delivery', 'Delivered']
const FILTERS = [
  { key: 'active', label: 'Active', test: (o) => o.status < 3 },
  ...SHORT.map((label, i) => ({ key: String(i), label, test: (o) => o.status === i })),
  { key: 'all', label: 'All', test: () => true },
]
// Đơn mới và trạng thái mới đến qua Socket.IO; vẫn tải lại 60 giây/lần phòng khi mất kết nối
const REFRESH_MS = 60000
const PAY = { paid: 'paid', pending: 'awaiting payment', failed: 'payment failed', unpaid: 'unpaid' }

export default function AdminOrders() {
  const [orders, setOrders] = useState([])
  const [state, setState] = useState({ loading: true, error: '' })
  const [filter, setFilter] = useState('active')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null)
  const [saving, setSaving] = useState({})

  const load = useCallback(
    () =>
      api.get('/orders', { params: { all: 1 } }).then(
        ({ data }) => {
          setOrders(data)
          setState({ loading: false, error: '' })
        },
        (e) => setState({ loading: false, error: errMsg(e) })
      ),
    []
  )

  useEffect(() => {
    load()
    const t = setInterval(load, REFRESH_MS)
    const s = getSocket()
    const put = (o) =>
      setOrders((list) => {
        const i = list.findIndex((x) => x.id === o.id)
        if (i < 0) return [o, ...list]
        if (list[i].updatedAt > o.updatedAt) return list
        const next = list.slice()
        next[i] = o
        return next
      })
    s.on('order:new', put)
    s.on('order:update', put)
    // Server xác nhận admin (vào phòng 'admins') thì tải lại cho đủ, kể cả sau khi mất mạng
    s.on('admin:ready', load)
    // Kết nối có thể đã mở từ lúc chưa đăng nhập: nối lại để gửi token admin
    s.disconnect().connect()
    return () => {
      clearInterval(t)
      s.off('order:new', put)
      s.off('order:update', put)
      s.off('admin:ready', load)
    }
  }, [load])

  const setStatus = async (id, status) => {
    setSaving((s) => ({ ...s, [id]: true }))
    try {
      const { data } = await api.patch(`/orders/${id}/status`, { status })
      setOrders((list) => list.map((o) => (o.id === id ? data : o)))
    } catch (e) {
      setState((s) => ({ ...s, error: errMsg(e) }))
    }
    setSaving((s) => ({ ...s, [id]: false }))
  }

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.key, orders.filter(f.test).length])), [orders])
  const shown = useMemo(() => {
    const f = FILTERS.find((x) => x.key === filter)
    const term = q.trim().toLowerCase()
    return orders.filter(
      (o) =>
        f.test(o) &&
        (!term || [o.id, o.customer.name, o.customer.phone].some((v) => v.toLowerCase().includes(term)))
    )
  }, [orders, filter, q])

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button key={f.key} className={chip(filter === f.key)} onClick={() => setFilter(f.key)}>
            {f.label} ({counts[f.key]})
          </button>
        ))}
        <input
          className={`${inputCls} ml-auto max-w-xs py-2`}
          placeholder="Search code, name, phone"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {state.loading && <p className="text-muted">Loading orders…</p>}
      {state.error && <p className="mb-4 text-red-400">{state.error}</p>}
      {!state.loading && shown.length === 0 && <p className="text-muted">No orders here.</p>}
      {orders.length >= 200 && (
        <p className="mb-4 text-xs text-muted">Showing the latest 200 orders.</p>
      )}

      <div className="space-y-3">
        {shown.map((o) => (
          <div key={o.id} className="rounded-2xl border border-line bg-card">
            <div className="flex flex-wrap items-center gap-4 p-4">
              <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(open === o.id ? null : o.id)}>
                <p className="font-serif text-lg">
                  {o.id} <span className="ml-2 text-sm text-muted">{open === o.id ? '▲' : '▼'}</span>
                </p>
                <p className="truncate text-xs text-muted">
                  {fmtTime(o.createdAt)} · {o.customer.name} · {o.customer.phone} · {o.totals.count} items
                  {o.customer.pay === 'vnpay' && ` · VNPay ${PAY[o.payment?.status] || ''}`}
                </p>
              </button>
              <p className="w-24 text-right text-gold">{fm(o.totals.total)}</p>
              <select
                aria-label={`Status of ${o.id}`}
                className="rounded-xl border border-line bg-bg2 px-3 py-2 text-sm outline-none focus:border-gold disabled:opacity-50"
                value={o.status}
                disabled={saving[o.id]}
                onChange={(e) => setStatus(o.id, Number(e.target.value))}
              >
                {SHORT.map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>
              <button
                className="rounded-full border border-gold px-4 py-2 text-xs text-gold transition hover:bg-gold hover:text-black disabled:invisible"
                disabled={o.status >= 3 || saving[o.id]}
                onClick={() => setStatus(o.id, o.status + 1)}
                title={o.status < 3 ? `Move to: ${STEPS[o.status + 1]}` : ''}
              >
                Next step →
              </button>
            </div>

            {open === o.id && (
              <div className="grid gap-6 border-t border-line p-4 text-sm md:grid-cols-2">
                <ul className="space-y-1">
                  {o.items.map((it) => (
                    <li key={it.id} className="flex justify-between gap-3">
                      <span>
                        {it.emoji} {it.name} × {it.qty}
                      </span>
                      <span className="text-muted">{fm(it.price * it.qty)}</span>
                    </li>
                  ))}
                  <li className="flex justify-between border-t border-line pt-2 text-muted">
                    <span>Subtotal / discount{o.promo ? ` (${o.promo})` : ''} / service</span>
                    <span>
                      {fm(o.totals.sub)} / −{fm(o.totals.disc)} / {fm(o.totals.service)}
                    </span>
                  </li>
                </ul>
                <div className="space-y-1 text-muted">
                  <p>
                    <span className="text-white">Address:</span> {o.customer.address}
                  </p>
                  <p>
                    <span className="text-white">Payment:</span> {o.customer.pay === 'vnpay' ? 'VNPay' : 'Cash on delivery'} ({PAY[o.payment?.status] || 'unpaid'})
                  </p>
                  {o.customer.note && (
                    <p>
                      <span className="text-white">Note:</span> {o.customer.note}
                    </p>
                  )}
                  <p>
                    <span className="text-white">Last update:</span> {fmtTime(o.updatedAt)}
                  </p>
                  <Link to={`/orders/${o.id}`} className="inline-block pt-1 text-gold hover:underline">
                    Open customer tracking page
                  </Link>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
