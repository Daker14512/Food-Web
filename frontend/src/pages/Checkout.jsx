import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCart } from '../store/cartStore'
import { useOrders } from '../store/orderStore'
import { useAuth } from '../store/authStore'
import DishPhoto from '../components/DishPhoto'
import OrderSummary from '../components/OrderSummary'
import { totals, fm } from '../utils/money'
import { inputCls, goldBtn } from '../utils/ui'
import { errMsg, errFields } from '../api/client'
import { payWithVnpay } from '../api/payments'
function Err({ msg }) {
  return msg ? <p className="mt-1 text-xs text-red-400">{msg}</p> : null
}
export default function Checkout() {
  const navigate = useNavigate()
  const { items, promo, clear } = useCart()
  const place = useOrders((s) => s.place)
  const user = useAuth((s) => s.user)
  const t = totals(items, promo)

  const [f, setF] = useState({ name: user?.name || '', phone: '', address: '', note: '', pay: 'cod' })
  const [err, setErr] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  if (!items.length) {
    return (
      <section className="px-5 py-28 text-center">
        <p className="text-muted">Your cart is empty.</p>
        <Link to="/menu" className={`mt-6 inline-block ${goldBtn}`}>Open the menu</Link>
      </section>
    )
  }

  const submit = async (e) => {
    e.preventDefault()
    const er = {}
    if (!f.name.trim()) er.name = 'Please enter your name'
    if (!/^[0-9+\s]{9,13}$/.test(f.phone.trim())) er.phone = 'Enter a valid phone number'
    if (f.address.trim().length < 8) er.address = 'Please enter a full address'
    setErr(er)
    if (Object.keys(er).length) return

    setBusy(true)
    try {
      const order = await place({ items, promo, customer: f })
      clear()
      if (f.pay === 'vnpay') {
        // Đơn đã tạo; nếu không mở được cổng thanh toán thì khách trả lại ở trang theo dõi đơn
        try {
          return await payWithVnpay(order.id)
        } catch {
          // rơi xuống chuyển trang bên dưới
        }
      }
      navigate(`/orders/${order.id}`)
    } catch (e) {
      setErr({ ...errFields(e), form: errMsg(e) })
      setBusy(false)
    }
  }

  return (
    <section className="mx-auto max-w-5xl px-5 py-16">
      <h1 className="mb-8 font-serif text-4xl">
        <span className="text-gold">Checkout</span>
      </h1>

      <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4 rounded-2xl border border-line bg-card p-6">
          <h2 className="font-serif text-xl text-gold">Delivery details</h2>
          <div>
            <input className={inputCls} placeholder="Full name" value={f.name} onChange={set('name')} />
            <Err msg={err.name} />
          </div>
          <div>
            <input className={inputCls} placeholder="Phone number" value={f.phone} onChange={set('phone')} inputMode="tel" />
            <Err msg={err.phone} />
          </div>
          <div>
            <input className={inputCls} placeholder="Delivery address" value={f.address} onChange={set('address')} />
            <Err msg={err.address} />
          </div>
          <textarea className={inputCls} rows={3} placeholder="Note for the kitchen (optional)" value={f.note} onChange={set('note')} />

          <h2 className="pt-2 font-serif text-xl text-gold">Payment method</h2>
          {[
            ['cod', 'Cash on delivery (COD)'],
            ['vnpay', 'VNPay (ATM card, QR, e-wallet)'],
          ].map(([v, label]) => (
            <label
              key={v}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 text-sm transition ${
                f.pay === v ? 'border-gold bg-gold/10' : 'border-line hover:border-gold/60'
              }`}
            >
              <input type="radio" name="pay" value={v} checked={f.pay === v} onChange={set('pay')} className="accent-[#d4af6a]" />
              {label}
            </label>
          ))}
        </div>

        <aside className="h-fit rounded-2xl border border-line bg-card p-6">
          <h2 className="mb-4 font-serif text-xl text-gold">Your order</h2>
          {items.map((i) => (
            <p key={i.id} className="flex items-center gap-3 py-1.5 text-sm">
              <DishPhoto dish={i} className="h-10 w-10 flex-none rounded-lg" />
              <span className="flex-1">{i.qty} × {i.name}</span>
              <span className="text-muted">{fm(i.price * i.qty)}</span>
            </p>
          ))}
          <div className="mt-3 border-t border-line pt-3">
            <OrderSummary t={t} promo={promo?.code} />
          </div>
          <Err msg={err.form} />
          <button disabled={busy} className={`mt-6 w-full disabled:opacity-60 ${goldBtn}`}>
            {busy ? 'Placing order…' : f.pay === 'vnpay' ? 'Place order & pay' : 'Place order'}
          </button>
        </aside>
      </form>
    </section>
  )
}