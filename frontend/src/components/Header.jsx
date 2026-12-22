import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useCart } from '../store/cartStore'
import ThemeToggle from './ThemeToggle'
import { useAuth } from '../store/authStore'

const links = [
  { to: '/', label: 'Home' },
  { to: '/menu', label: 'Menu' },
  { to: '/reservation', label: 'Reserve' },
  { to: '/orders', label: 'Orders' },
  { to: '/contact', label: 'Contact' },
]

export default function Header() {
  const [open, setOpen] = useState(false)
  const count = useCart((s) => s.items.reduce((a, i) => a + i.qty, 0))
  const { user, logout } = useAuth()
  const nav = user?.role === 'admin' ? [...links, { to: '/admin', label: 'Admin' }] : links

  const linkClass = ({ isActive }) =>
    `text-sm transition-colors hover:text-gold ${isActive ? 'text-gold' : 'text-ink/80'}`

  const account = user ? (
    <button onClick={logout} className="text-sm text-ink/80 hover:text-gold">
      Hi, {user.name} · Logout
    </button>
  ) : (
    <Link to="/login" className="text-sm text-ink/80 hover:text-gold">
      Login
    </Link>
  )

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Link to="/" className="font-serif text-xl tracking-[0.12em] text-gold sm:text-2xl sm:tracking-[0.2em]">
          AURELIA
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {nav.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === '/'} className={linkClass}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/cart"
            className="rounded-full border border-gold px-4 py-2 text-sm text-gold transition hover:bg-gold hover:text-black"
          >
            🛒 Cart ({count})
          </Link>
          <ThemeToggle />
          <div className="hidden md:block">{account}</div>
          <button className="text-2xl text-gold md:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu">
            {open ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {open && (
        <nav className="flex flex-col gap-4 border-t border-line px-5 py-4 md:hidden">
          {nav.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === '/'} className={linkClass} onClick={() => setOpen(false)}>
              {l.label}
            </NavLink>
          ))}
          <div onClick={() => setOpen(false)}>{account}</div>
        </nav>
      )}
    </header>
  )
}