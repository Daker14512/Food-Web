import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api } from '../api/client'

// Giỏ hàng vẫn lưu ở trình duyệt; giá cuối cùng do server tính khi đặt đơn
export const useCart = create(
  persist(
    (set) => ({
      items: [],
      promo: null, // { code, rate }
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
      applyPromo: async (code) => {
        const c = code.trim()
        if (!c) return false
        try {
          const { data } = await api.get(`/promos/${encodeURIComponent(c)}`)
          set({ promo: data })
          return true
        } catch {
          return false
        }
      },
      removePromo: () => set({ promo: null }),
      clear: () => set({ items: [], promo: null }),
    }),
    {
      name: 'aurelia-cart',
      version: 1,
      // Bản cũ lưu promo dạng chuỗi
      migrate: (s) => ({ ...s, promo: null }),
    }
  )
)
