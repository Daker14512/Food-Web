import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import DishPhoto from './DishPhoto'
import { useCart } from '../store/cartStore'

// Báo nhỏ mỗi khi thêm món vào giỏ
export default function CartToast() {
  const [last, setLast] = useState(null)

  useEffect(
    () =>
      useCart.subscribe((s, prev) => {
        if (s.lastAdded && s.lastAdded !== prev.lastAdded) setLast(s.lastAdded)
      }),
    []
  )
  useEffect(() => {
    if (!last) return
    const t = setTimeout(() => setLast(null), 2600)
    return () => clearTimeout(t)
  }, [last])

  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-4" aria-live="polite">
      <AnimatePresence mode="wait">
        {last && (
          <motion.div
            key={last.at}
            initial={{ opacity: 0, y: -24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.3 }}
            className="pointer-events-auto flex items-center gap-3 rounded-full border border-gold/60 bg-bg2 py-2 pl-2 pr-5 text-sm shadow-[0_12px_40px_rgb(var(--shade)/calc(.6*var(--shade-k)))]"
          >
            <DishPhoto dish={last.dish} className="h-10 w-10 rounded-full" />
            <span>
              {last.qty > 1 && `${last.qty} × `}
              {last.dish.name} added
            </span>
            <Link to="/cart" className="text-gold underline">View cart</Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
