import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Scene3D from './Scene3D'
import DishPhoto from './DishPhoto'
import { fm } from '../utils/money'

const load = () => import('../three/wallScene')

// Cả thực đơn trên một bức tường ảnh cong. Bản tĩnh là một dải ảnh cuộn ngang
export default function PhotoWall({ dishes }) {
  const navigate = useNavigate()
  const [hover, setHover] = useState(null)
  if (!dishes.length) return null
  return (
    <div className="relative">
      <Scene3D
        load={load}
        sceneKey={dishes.map((d) => d.id + d.image).join()}
        props={{ dishes, onHover: setHover, onOpen: (d) => navigate(`/dish/${d.id}`) }}
        className="h-[70vh] min-h-[420px] [mask-image:linear-gradient(transparent,#000_7%,#000_93%,transparent)]"
      >
        <div className="flex h-full items-center gap-4 overflow-x-auto px-5">
          {dishes.map((d) => (
            <Link key={d.id} to={`/dish/${d.id}`} className="flex-none">
              <DishPhoto dish={d} full className="h-72 w-56 rounded-2xl" />
            </Link>
          ))}
        </div>
      </Scene3D>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-[12%] bg-gradient-to-r from-bg to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-[12%] bg-gradient-to-l from-bg to-transparent" />
      <p className="pointer-events-none mt-4 min-h-8 text-center font-serif text-xl" aria-hidden>
        {hover ? (
          <>
            {hover.name} <span className="text-gold">{fm(hover.price)}</span>
          </>
        ) : (
          <span className="font-sans text-sm text-muted">Drag to look around, tap a photo to open the dish</span>
        )}
      </p>
    </div>
  )
}
