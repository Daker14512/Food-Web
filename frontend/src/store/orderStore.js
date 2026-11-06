import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const STEPS = ['Order received', 'Preparing your dishes', 'Out for delivery', 'Delivered']

export const useOrders = create(
  persist(
    (set) => ({
      orders: [],
      place: (order) => {
        const id = 'AU-' + Math.floor(1000 + Math.random() * 9000)
        set((s) => ({ orders: [{ ...order, id, status: 0, createdAt: Date.now() }, ...s.orders] }))
        return id
      },
      advance: (id) =>
        set((s) => ({
          orders: s.orders.map((o) => (o.id === id && o.status < 3 ? { ...o, status: o.status + 1 } : o)),
        })),
    }),
    { name: 'aurelia-orders' }
  )
)