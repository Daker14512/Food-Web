import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../store/cartStore'
import OrderSummary from '../components/OrderSummary'
import { totals, fm } from '../utils/money'
import { inputCls, goldBtn } from '../utils/ui'

export default function Cart() {
  const { items, promo, setQty, clear, applyPromo, removePromo } = useCart()
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const t = totals(items, promo)

  const apply = async () => {
    setMsg((await applyPromo(code)) ? 'Promo applied' : 'Invalid promo code')
    setCode('')
  }

  if (!items.length) {
    return (
      <section className="px-5 py-28 text-center">
        <div className="text-6xl">🍽️</div>
        <h1 className="mt-4 font-serif text-3xl text-gold">Your cart is empty</h1>
        <p className="mt-2 text-muted">Add a few dishes from our menu.</p>
        <Link to="/menu" className={`mt-8 inline-block ${goldBtn}`}>Open the menu</Link>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-5xl px-5 py-16">
      <h1 className="mb-8 font-serif text-4xl">
        Your <span className="text-gold">cart</span>
      </h1>

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="rounded-2xl border border-line bg-card p-5">
          {items.map((i) => (
            <div key={i.id} className="flex items-center gap-4 border-b border-line py-4 last:border-0">
              <div className="grid h-16 w-16 flex-none place-items-center rounded-full border border-gold bg-[radial-gradient(#4a3a20,#1d1812)] text-3xl">
                {i.emoji}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-serif text-lg">{i.name}</p>
                <p className="text-sm text-muted">{fm(i.price)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => setQty(i.id, i.qty - 1)} className="h-8 w-8 rounded-full border border-line text-gold hover:border-gold" aria-label="Decrease">−</button>
                <b className="w-6 text-center">{i.qty}</b>
                <button onClick={() => setQty(i.id, i.qty + 1)} className="h-8 w-8 rounded-full border border-line text-gold hover:border-gold" aria-label="Increase">+</button>
              </div>
              <p className="w-20 text-right text-gold">{fm(i.price * i.qty)}</p>
            </div>
          ))}
          <button onClick={clear} className="mt-3 text-sm text-muted underline hover:text-gold">
            Clear cart
          </button>
        </div>

        <aside className="h-fit rounded-2xl border border-line bg-card p-6">
          <h2 className="mb-4 font-serif text-xl text-gold">Order summary</h2>

          <div className="mb-1 flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Promo code (try AURELIA10)"
              className={inputCls}
            />
            <button onClick={apply} className="rounded-full border border-gold px-4 text-sm text-gold hover:bg-gold hover:text-black">
              Apply
            </button>
          </div>
          {msg && <p className="mb-2 text-xs text-muted">{msg}</p>}
          {promo && (
            <button onClick={removePromo} className="mb-2 text-xs text-gold underline">
              Remove {promo.code}
            </button>
          )}

          <OrderSummary t={t} promo={promo?.code} />
          <Link to="/checkout" className={`mt-6 block text-center ${goldBtn}`}>
            Checkout
          </Link>
        </aside>
      </div>
    </section>
  )
}