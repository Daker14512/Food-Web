import { useState } from 'react'
import { useMenu } from '../store/menuStore'
import { photoOf, thumbOf } from '../utils/photo'

// Ảnh món; món chưa có ảnh (hoặc ảnh hỏng) thì hiện emoji.
// Giỏ hàng và đơn cũ chỉ lưu id nên tra thêm trong menu
export default function DishPhoto({ dish, full, className = '' }) {
  const inMenu = useMenu((s) => s.dishes.find((d) => d.id === dish.id))
  const [broken, setBroken] = useState('')
  const d = dish.image ? dish : inMenu || dish
  const src = full ? photoOf(d) : thumbOf(d)
  if (!src || broken === src) {
    return (
      <span className={`grid place-items-center bg-[radial-gradient(#4a3a20,#1d1812)] text-3xl ${className}`} aria-hidden>
        {d.emoji || '🍽️'}
      </span>
    )
  }
  return <img src={src} alt={dish.name} loading="lazy" decoding="async" onError={() => setBroken(src)} className={`object-cover ${className}`} />
}
