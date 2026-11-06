import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../store/authStore'
import { inputCls, goldBtn } from '../utils/ui'

export default function Login() {
  const navigate = useNavigate()
  const login = useAuth((s) => s.login)
  const [reg, setReg] = useState(false)
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const submit = (e) => {
    e.preventDefault()
    if (reg && !f.name.trim()) return setErr('Please enter your name')
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr('Enter a valid email')
    if (f.password.length < 6) return setErr('Password must be at least 6 characters')
    login(f.email, f.name.trim())
    navigate('/')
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
        <button className={`w-full ${goldBtn}`}>{reg ? 'Register' : 'Login'}</button>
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
        <p className="text-center text-xs text-muted">
          Demo only: any valid email works. Use admin@aurelia.vn for the admin role.
        </p>
      </form>
    </section>
  )
}