import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useAuth = create(
  persist(
    (set) => ({
      user: null,
      login: (email, name) =>
        set({
          user: {
            name: name || email.split('@')[0],
            email,
            role: email === 'admin@aurelia.vn' ? 'admin' : 'customer',
          },
        }),
      logout: () => set({ user: null }),
    }),
    { name: 'aurelia-auth' }
  )
)