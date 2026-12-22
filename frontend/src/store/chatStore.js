import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { api, errMsg } from '../api/client'
import { useCart } from './cartStore'
import { useMenu } from './menuStore'
import { useStock } from './stockStore'

const guestHello = {
  role: 'bot',
  text: 'Xin chào! Mình là trợ lý của Aurelia. Hỏi mình về món ăn, đặt bàn hoặc đơn hàng nhé.\nHello! Ask me about dishes, reservations or your order.',
  quick: ['Gợi ý món ngon', 'Đặt bàn', 'Theo dõi đơn hàng', 'Recommend a dish', 'Book a table'],
}

const stockHello = {
  role: 'bot',
  text: 'Xin chào! Mình giúp bạn quản lý kho nguyên liệu và đóng, mở món.\nVí dụ: "Nhập 5kg bò", "Còn bao nhiêu tôm hùm?", "Đóng món Peking Duck".',
  quick: ['Tình hình kho', 'Món nào hết nguyên liệu?', 'Món nào sắp hết?', 'Hướng dẫn'],
}

// Cuộc trò chuyện chỉ nằm trong tab này (sessionStorage), server không lưu.
// Khách và admin dùng hai cuộc trò chuyện riêng, gửi tới hai API khác nhau
const createChat = ({ name, url, hello, onReply }) => create(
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
          const { data } = await api.post(url, { message, state: get().state, history }, { timeout: 60000 })
          onReply(data)
          push({ role: 'bot', text: data.reply, dishes: data.dishes, dishRows: data.dishRows, links: data.links, quick: data.quick })
          set({ state: data.state || {} })
        } catch (e) {
          push({ role: 'bot', text: errMsg(e), error: true })
        }
        set({ busy: false })
      },
    }),
    {
      name,
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({ open: s.open, messages: s.messages, state: s.state }),
    }
  )
)

export const useChat = createChat({
  name: 'aurelia-chat',
  url: '/chat',
  hello: guestHello,
  onReply: (data) => {
    for (const a of data.actions || []) {
      const dish = useMenu.getState().dishes.find((d) => d.id === a.id)
      if (a.type === 'add' && dish) useCart.getState().add(dish, a.qty)
    }
  },
})

export const useStockChat = createChat({
  name: 'aurelia-stock-chat',
  url: '/admin/stock/chat',
  hello: stockHello,
  // Món vừa đóng/mở phải hiện đúng ngay cả ở trang menu phía khách trong cùng tab
  onReply: () => {
    useStock.getState().load()
    useMenu.getState().reload()
  },
})
