import { Suspense } from 'react'
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../store/authStore'

const tabs = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/reservations', label: 'Reservations' },
  { to: '/admin/menu', label: 'Menu' },
  { to: '/admin/messages', label: 'Messages' },
]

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
    </section>
  )
}
