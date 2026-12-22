import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api } from '../api/client'
import { useAuth } from './authStore'

export const STEPS = ['Order received', 'Preparing your dishes', 'Out for delivery', 'Delivered']

export const useOrders = create(
  persist(
    (set, get) => ({
      orders: [],
      // Mã đơn đặt trên máy này, để khách chưa đăng nhập vẫn xem lại được
      myIds: [],

      place: async ({ items, promo, customer }) => {
        const { data } = await api.post('/orders', {
          items: items.map((i) => ({ id: i.id, qty: i.qty })),
          promo: promo?.code || null,
          customer,
        })
        set((s) => ({ orders: [data, ...s.orders], myIds: [data.id, ...s.myIds].slice(0, 50) }))
        return data
      },

      // Thêm hoặc thay đơn trong danh sách (dùng cho cả API và Socket.IO)
      upsert: (order) =>
        set((s) => {
          const i = s.orders.findIndex((o) => o.id === order.id)
          if (i < 0) return { orders: [order, ...s.orders] }
          // Bỏ qua bản cũ hơn bản đang có (sự kiện tới trễ)
          if (s.orders[i].updatedAt > order.updatedAt) return s
          const orders = s.orders.slice()
          orders[i] = order
          return { orders }
        }),

      fetchOne: async (id) => {
        const { data } = await api.get(`/orders/${encodeURIComponent(id)}`)
        get().upsert(data)
        return data
      },

      loadList: async () => {
        const mine = useAuth.getState().token ? (await api.get('/orders')).data : []
        const known = new Set(mine.map((o) => o.id))
        const extra = await Promise.all(
          get()
            .myIds.filter((id) => !known.has(id))
            .map((id) => api.get(`/orders/${id}`).then((r) => r.data, () => null))
        )
        const orders = [...mine, ...extra.filter(Boolean)].sort((a, b) => b.createdAt - a.createdAt)
        set({ orders })
        return orders
      },
    }),
    {
      name: 'aurelia-orders',
      version: 1,
      partialize: (s) => ({ myIds: s.myIds }),
      // Đơn cũ chỉ có trong localStorage, không còn trên server
      migrate: () => ({ myIds: [] }),
    }
  )
)
