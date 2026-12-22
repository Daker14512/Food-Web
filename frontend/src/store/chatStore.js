import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { api, errMsg } from '../api/client'
import { useCart } from './cartStore'
import { useMenu } from './menuStore'

const hello = {
  role: 'bot',
  text: 'Xin chào! Mình là trợ lý của Aurelia. Hỏi mình về món ăn, đặt bàn hoặc đơn hàng nhé.\nHello! Ask me about dishes, reservations or your order.',
  quick: ['Gợi ý món ngon', 'Đặt bàn', 'Theo dõi đơn hàng', 'Recommend a dish', 'Book a table'],
}

// Cuộc trò chuyện chỉ nằm trong tab này (sessionStorage), server không lưu
export const useChat = create(
  persist(
    (set, get) => ({
      open: false,
      busy: false,
      messages: [hello],
      state: {},
      toggle: () => set((s) => ({ open: !s.open })),
      reset: () => set({ messages: [hello], state: {} }),
      send: async (text) => {
        const message = text.trim()
        if (!message || get().busy) return
        const history = get().messages.slice(1).map((m) => ({ role: m.role, text: m.text })).slice(-8)
        const push = (m) => set((s) => ({ messages: [...s.messages, m].slice(-60) }))
        push({ role: 'user', text: message })
        set({ busy: true })
        try {
          const { data } = await api.post('/chat', { message, state: get().state, history }, { timeout: 60000 })
          for (const a of data.actions || []) {
            const dish = useMenu.getState().dishes.find((d) => d.id === a.id)
            if (a.type === 'add' && dish) useCart.getState().add(dish, a.qty)
          }
          push({ role: 'bot', text: data.reply, dishes: data.dishes, links: data.links, quick: data.quick })
          set({ state: data.state || {} })
        } catch (e) {
          push({ role: 'bot', text: errMsg(e), error: true })
        }
        set({ busy: false })
      },
    }),
    {
      name: 'aurelia-chat',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({ open: s.open, messages: s.messages, state: s.state }),
    }
  )
)
