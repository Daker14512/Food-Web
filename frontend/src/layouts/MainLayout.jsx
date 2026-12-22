import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import CartToast from '../components/CartToast'
import ChatWidget from '../components/ChatWidget'
import { useMenu } from '../store/menuStore'
import { useAuth } from '../store/authStore'

export default function MainLayout() {
  // Tải menu và kiểm tra phiên đăng nhập một lần khi mở trang
  useEffect(() => {
    useMenu.getState().load()
    if (useAuth.getState().token) useAuth.getState().refresh()
  }, [])

  // Chuyển trang thì về đầu trang (trang admin giữ nguyên vị trí khi đổi tab)
  const { pathname } = useLocation()
  const admin = pathname.startsWith('/admin')
  useEffect(() => {
    if (!admin) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, admin])

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CartToast />
      {!admin && <ChatWidget />}
    </div>
  )
}