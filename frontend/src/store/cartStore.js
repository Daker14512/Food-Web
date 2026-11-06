import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { PROMOS } from '../utils/money'

export const useCart = create(
  persist(
    (set) => ({
      items: [],
      promo: null,
      add: (dish) =>
        set((s) => {
          const found = s.items.find((i) => i.id === dish.id)
          if (found) {
            return { items: s.items.map((i) => (i.id === dish.id ? { ...i, qty: i.qty + 1 } : i)) }
          }
          return { items: [...s.items, { ...dish, qty: 1 }] }
        }),
      setQty: (id, qty) =>
        set((s) => ({
          items:
            qty <= 0
              ? s.items.filter((i) => i.id !== id)
              : s.items.map((i) => (i.id === id ? { ...i, qty } : i)),
        })),
      applyPromo: (code) => {
        const c = code.trim().toUpperCase()
        if (!PROMOS[c]) return false
        set({ promo: c })
        return true
      },
      removePromo: () => set({ promo: null }),
      clear: () => set({ items: [], promo: null }),
    }),
    { name: 'aurelia-cart' }
  )
)