import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { useMenu } from '../store/menuStore'
import { useAuth } from '../store/authStore'

export default function MainLayout() {
  // Tải menu và kiểm tra phiên đăng nhập một lần khi mở trang
  useEffect(() => {
    useMenu.getState().load()
    if (useAuth.getState().token) useAuth.getState().refresh()
  }, [])

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}