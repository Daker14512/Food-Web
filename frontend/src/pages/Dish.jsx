import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import DishCard from '../components/DishCard'
import DishPhoto from '../components/DishPhoto'
import Scene3D from '../components/Scene3D'
import Stars from '../components/Stars'
import { api, errMsg } from '../api/client'
import { useAuth } from '../store/authStore'
import { useCart } from '../store/cartStore'
import { useMenu } from '../store/menuStore'
import { fm } from '../utils/money'
import { goldBtn, inputCls } from '../utils/ui'

const load = () => import('../three/dishScene')

function Reviews({ dishId }) {
  const user = useAuth((s) => s.user)
  const [list, setList] = useState(null)
  const [f, setF] = useState({ rating: 0, comment: '' })
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let on = true
    api.get(`/menu/${dishId}/reviews`).then(
      ({ data }) => on && setList(data),
      () => on && setList([])
    )
    return () => {
      on = false
    }
  }, [dishId])

  const submit = async (e) => {
    e.preventDefault()
    if (!f.rating) return setMsg('Choose 1 to 5 stars')
    setBusy(true)
    try {
      const { data } = await api.post(`/menu/${dishId}/reviews`, f)
      setList((l) => [data, ...(l || []).filter((x) => x.id !== data.id)])
      setMsg('Thank you for your review!')
      setF({ rating: 0, comment: '' })
      useMenu.getState().reload()
    } catch (e) {
      setMsg(errMsg(e))
    }
    setBusy(false)
  }

  return (
    <section className="grid gap-10 border-t border-line py-14 md:grid-cols-[1fr_340px]">
      <div>
        <h2 className="mb-6 font-serif text-3xl">Guest reviews</h2>
        {list?.length === 0 && <p className="text-muted">No reviews yet. Order this dish and be the first to share your thoughts.</p>}
        <ul className="divide-y divide-line">
          {list?.map((x) => (
            <li key={x.id} className="py-5 first:pt-0">
              <p className="flex flex-wrap items-baseline gap-3">
                <b className="font-normal">{x.name}</b>
                <span className="text-gold" aria-label={`${x.rating} stars`}>{'★'.repeat(x.rating)}</span>
                <span className="text-xs text-muted">{new Date(x.createdAt).toLocaleDateString()}</span>
              </p>
              {x.comment && <p className="mt-2 text-sm leading-6 text-white/80">{x.comment}</p>}
            </li>
          ))}
        </ul>
      </div>
      {user ? (
        <form onSubmit={submit} className="h-fit space-y-4">
          <h3 className="font-serif text-xl">Rate this dish</h3>
          <div className="flex gap-1" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={f.rating === n}
                aria-label={`${n} star${n > 1 ? 's' : ''}`}
                onClick={() => setF({ ...f, rating: n })}
                className={`text-3xl transition hover:scale-110 ${n <= f.rating ? 'text-gold' : 'text-line'}`}
              >
                ★
              </button>
            ))}
          </div>
          <textarea className={inputCls} rows={3} maxLength={500} placeholder="How was it? (optional)" value={f.comment} onChange={(e) => setF({ ...f, comment: e.target.value })} />
          <button disabled={busy} className={`disabled:opacity-60 ${goldBtn}`}>Send review</button>
          {msg && <p className="text-sm text-muted" role="status">{msg}</p>}
        </form>
      ) : (
        <p className="h-fit text-sm leading-6 text-muted">
          <Link to="/login" state={{ from: `/dish/${dishId}` }} className="text-gold underline">Log in</Link> to rate dishes you have ordered.
        </p>
      )}
    </section>
  )
}

export default function Dish() {
  const { id } = useParams()
  const { dishes, status, error } = useMenu()
  const add = useCart((s) => s.add)
  const [qty, setQty] = useState(1)
  const dish = dishes.find((d) => String(d.id) === id)

  if (!dish) {
    return (
      <section className="px-5 py-28 text-center">
        <p className="text-muted">{status === 'ready' ? 'This dish is not on the menu right now.' : error || 'Loading dish…'}</p>
        <Link to="/menu" className="mt-4 inline-block text-gold underline">Back to the menu</Link>
      </section>
    )
  }

  const related = dishes.filter((d) => d.category === dish.category && d.id !== dish.id).slice(0, 3)
  const step = 'h-11 w-11 rounded-full border border-line text-lg text-gold hover:border-gold'
  return (
    <div className="mx-auto max-w-6xl px-5">
      <section className="grid items-center gap-8 py-10 lg:grid-cols-2 lg:gap-14">
        <div>
          <Scene3D load={load} sceneKey={dish.id + dish.image} props={{ dish }} className="aspect-square">
            <DishPhoto dish={dish} full className="absolute inset-[6%] h-[88%] w-[88%] rounded-3xl" />
          </Scene3D>
        </div>
        <div>
          <Link to="/menu" className="text-sm text-muted hover:text-gold">Menu / {dish.category}</Link>
          <h1 className="mt-3 font-serif text-4xl leading-tight md:text-5xl">{dish.name}</h1>
          <p className="mt-4 flex items-baseline gap-5">
            <span className="text-2xl text-gold">{fm(dish.price)}</span>
            <Stars value={dish.rating} count={dish.reviews} />
            {dish.signature && <span className="text-sm text-gold">Signature dish</span>}
          </p>
          <p className="mt-5 max-w-md leading-8 text-white/80">{dish.desc}</p>
          {dish.soldOut ? (
            <p className="mt-8 w-fit rounded-xl border border-line px-5 py-3 text-muted">This dish is sold out for now. Please check back later.</p>
          ) : (
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <div className="flex items-center gap-3">
                <button className={step} onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease">−</button>
                <b className="w-6 text-center text-lg">{qty}</b>
                <button className={step} onClick={() => setQty((q) => Math.min(20, q + 1))} aria-label="Increase">+</button>
              </div>
              <button onClick={() => add(dish, qty)} className={goldBtn}>Add {fm(dish.price * qty)}</button>
            </div>
          )}
          <p className="mt-6 text-sm text-muted">Allergies or special requests? Add them to the kitchen note at checkout.</p>
        </div>
      </section>

      <Reviews key={dish.id} dishId={dish.id} />

      {related.length > 0 && (
        <section className="border-t border-line py-14">
          <h2 className="mb-6 font-serif text-3xl">More {dish.category.toLowerCase()}</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((d) => (
              <DishCard key={d.id} dish={d} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
