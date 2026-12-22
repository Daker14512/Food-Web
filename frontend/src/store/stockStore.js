import { create } from 'zustand'
import { api, errMsg } from '../api/client'

// Kho nguyên liệu (chỉ admin). Trang Stock và chatbot kho dùng chung dữ liệu này
export const useStock = create((set) => ({
  ingredients: [],
  dishes: [],
  autoClose: false,
  ready: false,
  error: '',
  put: (data) => set({ ...data, ready: true, error: '' }),
  load: async () => {
    try {
      const { data } = await api.get('/admin/stock')
      set({ ...data, ready: true, error: '' })
    } catch (e) {
      set({ error: errMsg(e) })
    }
  },
}))
