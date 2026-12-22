import { Suspense, useEffect } from 'react'
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../store/authStore'
import { useStockChat } from '../../store/chatStore'
import { useStock } from '../../store/stockStore'
import { getSocket } from '../../api/socket'
import ChatWidget from '../../components/ChatWidget'

const tabs = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/reservations', label: 'Reservations' },
  { to: '/admin/menu', label: 'Menu' },
  { to: '/admin/stock', label: 'Stock' },
  { to: '/admin/messages', label: 'Messages' },
]

// Chatbot kho có ở mọi trang admin. Số trên nút là số món hết nguyên liệu mà vẫn đang bán
function StockAssistant() {
  const load = useStock((s) => s.load)
  const alerts = useStock((s) => s.dishes.filter((d) => d.available && !d.soldOut && d.portions === 0).length)

  useEffect(() => {
    load()
    const s = getSocket()
    s.on('stock:update', load)
    s.on('admin:ready', load)
    // Kết nối có thể đã mở từ lúc chưa đăng nhập: nối lại để gửi token admin
    s.disconnect().connect()
    return () => {
      s.off('stock:update', load)
      s.off('admin:ready', load)
    }
  }, [load])

  return <ChatWidget useStore={useStockChat} title="Stock assistant" placeholder="Ví dụ: nhập 5kg bò" badge={alerts} />
}

// Chỉ admin vào được. Server vẫn kiểm tra quyền ở mọi API /admin, đây chỉ là chặn ở giao diện
export default function AdminLayout() {
  const user = useAuth((s) => s.user)
  const location = useLocation()

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (user.role !== 'admin') {
    return (
      <section className="mx-auto max-w-md px-5 py-20 text-center">
        <h1 className="mb-3 font-serif text-3xl text-gold">Admins only</h1>
        <p className="text-muted">This area is for restaurant staff. Log in with an admin account to continue.</p>
      </section>
    )
  }

  const tabCls = ({ isActive }) =>
    `rounded-full px-4 py-2 text-sm transition ${
      isActive ? 'bg-gold text-[#1a1208]' : 'border border-line text-white/80 hover:border-gold hover:text-gold'
    }`

  return (
    <section className="mx-auto max-w-6xl px-5 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-3xl">
          Aurelia <span className="text-gold">admin</span>
        </h1>
        <nav className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={tabCls}>
              {t.label}
            </NavLink>
          ))}
        </nav>
      </div>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Outlet />
      </Suspense>
      <StockAssistant />
    </section>
  )
}
