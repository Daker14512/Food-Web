import { Link } from 'react-router-dom'
import DishPhoto from './DishPhoto'
import Stars from './Stars'
import { useCart } from '../store/cartStore'
import { fm } from '../utils/money'

export default function DishCard({ dish }) {
  const add = useCart((s) => s.add)
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-card transition duration-500 hover:-translate-y-1.5 hover:border-gold hover:shadow-[0_18px_40px_rgb(var(--shade)/calc(.5*var(--shade-k)))]">
      <Link to={`/dish/${dish.id}`} className="relative block aspect-[4/3] overflow-hidden">
        <DishPhoto dish={dish} full className="h-full w-full transition duration-700 group-hover:scale-110" />
        {/* Nền sáng thì lớp mờ này làm ảnh bị trắng, nên chỉ dùng khi tối */}
        <span className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent [[data-theme=light]_&]:hidden" />
        {dish.soldOut && (
          <span className="absolute right-3 top-3 rounded-full bg-black/75 px-3 py-1 text-xs text-white">Sold out</span>
        )}
        {dish.signature && (
          <span className="absolute left-3 top-3 rounded-full bg-gold px-3 py-1 text-xs font-medium text-[#1a1208]">Signature</span>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-serif text-xl leading-snug">
            <Link to={`/dish/${dish.id}`} className="hover:text-gold">{dish.name}</Link>
          </h3>
          <span className="text-lg text-gold">{fm(dish.price)}</span>
        </div>
        <p className="mt-1 flex-1 text-sm leading-6 text-muted">{dish.desc}</p>
        <div className="mt-4 flex items-center justify-between">
          <button
            onClick={() => add(dish)}
            disabled={dish.soldOut}
            className="rounded-full border border-gold px-5 py-2 text-sm text-gold transition enabled:hover:bg-gold enabled:hover:text-black disabled:border-line disabled:text-muted"
          >
            {dish.soldOut ? 'Sold out' : 'Add to cart'}
          </button>
          <Stars value={dish.rating} count={dish.reviews} />
        </div>
      </div>
    </article>
  )
}
