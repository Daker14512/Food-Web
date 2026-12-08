import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../store/authStore'
import { errMsg } from '../api/client'
import { inputCls, goldBtn } from '../utils/ui'

export default function Login() {
  const navigate = useNavigate()
  const from = useLocation().state?.from
  const { login, register } = useAuth()
  const [busy, setBusy] = useState(false)
  const [reg, setReg] = useState(false)
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    if (reg && !f.name.trim()) return setErr('Please enter your name')
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr('Enter a valid email')
    if (f.password.length < 6) return setErr('Password must be at least 6 characters')
    setBusy(true)
    setErr('')
    try {
      const u = reg ? await register(f.name.trim(), f.email, f.password) : await login(f.email, f.password)
      // Quay lại trang đang xem trước khi bị chuyển sang đăng nhập; admin mặc định vào /admin
      navigate(from || (u.role === 'admin' ? '/admin' : '/'), { replace: true })
    } catch (e) {
      setErr(errMsg(e))
      setBusy(false)
    }
  }

  return (
    <section className="mx-auto max-w-md px-5 py-20">
      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-card p-8">
        <h1 className="text-center font-serif text-3xl text-gold">
          {reg ? 'Create account' : 'Welcome back'}
        </h1>
        {reg && (
          <input className={inputCls} placeholder="Full name" value={f.name} onChange={set('name')} />
        )}
        <input className={inputCls} type="email" placeholder="Email" value={f.email} onChange={set('email')} />
        <input
          className={inputCls}
          type="password"
          placeholder="Password"
          value={f.password}
          onChange={set('password')}
        />
        {err && <p className="text-sm text-red-400">{err}</p>}
        <button disabled={busy} className={`w-full disabled:opacity-60 ${goldBtn}`}>
          {busy ? 'Please wait…' : reg ? 'Register' : 'Login'}
        </button>
        <p className="text-center text-sm text-muted">
          {reg ? 'Already have an account?' : 'New here?'}{' '}
          <button
            type="button"
            onClick={() => {
              setReg(!reg)
              setErr('')
            }}
            className="text-gold underline"
          >
            {reg ? 'Login' : 'Create one'}
          </button>
        </p>
      </form>
    </section>
  )
}