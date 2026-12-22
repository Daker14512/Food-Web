import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api, setUnauthorizedHandler } from '../api/client'

export const useAuth = create(
  persist(
    (set) => ({
      user: null,
      token: null,
      login: async (email, password) => {
        const { data } = await api.post('/auth/login', { email, password })
        set({ user: data.user, token: data.token })
        return data.user
      },
      register: async (name, email, password) => {
        const { data } = await api.post('/auth/register', { name, email, password })
        set({ user: data.user, token: data.token })
        return data.user
      },
      // Kiểm tra lại token khi mở trang
      refresh: async () => {
        try {
          const { data } = await api.get('/auth/me')
          set({ user: data.user })
        } catch {
          // 401 đã được interceptor xử lý; lỗi mạng thì giữ nguyên
        }
      },
      logout: () => set({ user: null, token: null }),
    }),
    { name: 'aurelia-auth', version: 1, migrate: () => ({ user: null, token: null }) }
  )
)

setUnauthorizedHandler(() => useAuth.getState().logout())
