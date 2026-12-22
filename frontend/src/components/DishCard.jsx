import { Link } from 'react-router-dom'
import DishPhoto from './DishPhoto'
import Stars from './Stars'
import { useCart } from '../store/cartStore'
import { fm } from '../utils/money'

export default function DishCard({ dish }) {
  const add = useCart((s) => s.add)
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-card transition duration-500 hover:-translate-y-1.5 hover:border-gold hover:shadow-[0_18px_40px_rgba(0,0,0,.5)]">
      <Link to={`/dish/${dish.id}`} className="relative block aspect-[4/3] overflow-hidden">
        <DishPhoto dish={dish} full className="h-full w-full transition duration-700 group-hover:scale-110" />
        <span className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent" />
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
            className="rounded-full border border-gold px-5 py-2 text-sm text-gold transition hover:bg-gold hover:text-black"
          >
            Add to cart
          </button>
          <Stars value={dish.rating} count={dish.reviews} />
        </div>
      </div>
    </article>
  )
}
