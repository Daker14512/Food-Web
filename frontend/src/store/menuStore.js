import { create } from 'zustand'
import { api, errMsg } from '../api/client'

export const useMenu = create((set, get) => ({
  dishes: [],
  status: 'idle', // idle | loading | ready | error
  error: '',
  load: async () => {
    if (['loading', 'ready'].includes(get().status)) return
    set({ status: 'loading', error: '' })
    await get().reload()
  },
  // Tải lại ngầm (sau khi có đánh giá mới hoặc admin sửa món), menu cũ vẫn hiện trong lúc chờ
  reload: async () => {
    try {
      const { data } = await api.get('/menu')
      set({ dishes: data, status: 'ready' })
    } catch (e) {
      set({ status: 'error', error: errMsg(e) })
    }
  },
}))
