import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import Scene3D from './Scene3D'
import DishPhoto from './DishPhoto'
import { useCart } from '../store/cartStore'
import { fm } from '../utils/money'

const load = () => import('../three/heroScene')

const Arrow = ({ dir, onClick }) => (
  <button
    onClick={onClick}
    aria-label={dir < 0 ? 'Previous dish' : 'Next dish'}
    className="grid h-11 w-11 flex-none place-items-center rounded-full border border-line text-gold transition hover:border-gold hover:bg-gold hover:text-black"
  >
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={dir < 0 ? 'M10 3 5 8l5 5' : 'm6 3 5 5-5 5'} />
    </svg>
  </button>
)

export default function HeroStage({ dishes }) {
  const [i, setI] = useState(0)
  const api = useRef(null)
  const add = useCart((s) => s.add)
  const n = dishes.length
  const dish = dishes[Math.min(i, n - 1)]

  // Không có cảnh 3D thì nút bấm vẫn đổi món trên ảnh tĩnh
  const move = (k) => {
    if (api.current) (k > 0 ? api.current.next : api.current.prev)()
    else setI((x) => (x + k + n) % n)
  }

  // Tải trước ảnh đầu tiên để không trống khi three.js đang tải
  useEffect(() => {
    if (dishes[0]?.image) new Image().src = dishes[0].image
  }, [dishes])

  if (!dish) return <div className="h-[56vh] lg:h-[82vh]" />
  return (
    <div className="relative">
      <Scene3D
        load={load}
        apiRef={api}
        sceneKey={dishes.map((d) => d.id + d.image).join()}
        props={{ dishes, onChange: setI }}
        className="h-[54vh] min-h-[360px] [mask-image:linear-gradient(to_right,transparent,#000_14%,#000_86%,transparent)] lg:[mask-image:linear-gradient(to_right,transparent_12%,#000_30%,#000_88%,transparent)] lg:-mx-[20%] lg:h-[76vh]"
      >
        <div className="grid h-full place-items-center">
          <DishPhoto dish={dish} full className="aspect-square w-[min(68%,440px)] rounded-full border-2 border-gold" />
        </div>
      </Scene3D>
      <div className="relative z-10 mx-auto -mt-6 flex max-w-md items-center justify-between gap-4 px-2 lg:-mt-14">
        <Arrow dir={-1} onClick={() => move(-1)} />
        <div className="min-h-[92px] flex-1 text-center" aria-live="polite">
          <AnimatePresence mode="wait">
            <motion.div
              key={dish.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28 }}
            >
              <Link to={`/dish/${dish.id}`} className="font-serif text-2xl hover:text-gold">{dish.name}</Link>
              <p className="mt-1 text-sm text-muted">{dish.desc}</p>
              {dish.soldOut ? (
                <p className="mt-2 text-sm text-muted">Sold out for now</p>
              ) : (
                <button onClick={() => add(dish)} className="mt-2 text-sm text-gold underline underline-offset-4 hover:text-gold-light">
                  Add to cart for {fm(dish.price)}
                </button>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
        <Arrow dir={1} onClick={() => move(1)} />
      </div>
    </div>
  )
}
