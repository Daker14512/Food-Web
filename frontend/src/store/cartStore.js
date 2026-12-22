import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api } from '../api/client'

// Giỏ hàng vẫn lưu ở trình duyệt; giá cuối cùng do server tính khi đặt đơn
export const useCart = create(
  persist(
    (set) => ({
      items: [],
      promo: null, // { code, rate }
      lastAdded: null, // { dish, qty, at } để hiện thông báo
      add: (dish, qty = 1) =>
        set((s) => {
          const lastAdded = { dish, qty, at: Date.now() }
          const found = s.items.find((i) => i.id === dish.id)
          if (found) {
            return { lastAdded, items: s.items.map((i) => (i.id === dish.id ? { ...i, qty: Math.min(50, i.qty + qty) } : i)) }
          }
          return { lastAdded, items: [...s.items, { ...dish, qty }] }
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
      partialize: (s) => ({ items: s.items, promo: s.promo }),
      // Bản cũ lưu promo dạng chuỗi
      migrate: (s) => ({ ...s, promo: null }),
    }
  )
)
