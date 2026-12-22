import { create } from 'zustand'

const KEY = 'aurelia-theme'

// index.html đã đặt data-theme trước khi vẽ trang (tránh nháy màu); ở đây chỉ đọc lại và đổi khi bấm nút
export const useTheme = create((set, get) => ({
  theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
  toggle: () => {
    const theme = get().theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(KEY, theme)
    } catch {
      // Trình duyệt chặn localStorage: vẫn đổi được, chỉ không nhớ cho lần sau
    }
    set({ theme })
  },
}))
