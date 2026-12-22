import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // changeOrigin: false để backend biết trình duyệt đang mở localhost:5173 (link quay về sau VNPay)
      '/api': { target: 'http://localhost:5000', changeOrigin: false },
      '/socket.io': { target: 'http://localhost:5000', ws: true },
    }
  }
})