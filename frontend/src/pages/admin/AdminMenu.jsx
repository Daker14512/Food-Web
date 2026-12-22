import { useEffect, useState } from 'react'
import { api, errMsg, errFields } from '../../api/client'
import { useMenu } from '../../store/menuStore'
import { fm } from '../../utils/money'
import { inputCls } from '../../utils/ui'
import { chip } from './shared'

const CATS = ['Starters', 'Mains', 'Desserts', 'Drinks']
const blank = { name: '', category: 'Mains', price: '', emoji: '🍽️', desc: '', signature: false }

// Sửa một món (hoặc thêm món mới khi dish.id chưa có)
function DishForm({ dish, onSaved, onCancel }) {
  const [f, setF] = useState({ ...blank, ...dish, price: dish.price ?? '' })
  const [err, setErr] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const body = { name: f.name, category: f.category, price: Number(f.price), emoji: f.emoji, desc: f.desc, signature: f.signature }
      const { data } = dish.id === undefined ? await api.post('/admin/menu', body) : await api.patch(`/admin/menu/${dish.id}`, body)
      onSaved(data)
    } catch (e) {
      setErr({ ...errFields(e), form: errMsg(e) })
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="grid gap-3 rounded-2xl border border-gold/60 bg-card p-4 md:grid-cols-6">
      <input className={`${inputCls} md:col-span-1`} value={f.emoji} onChange={set('emoji')} aria-label="Emoji" />
      <input className={`${inputCls} md:col-span-3`} placeholder="Dish name" value={f.name} onChange={set('name')} />
      <select className={`${inputCls} md:col-span-1`} value={f.category} onChange={set('category')}>
        {CATS.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <input
        className={`${inputCls} md:col-span-1`}
        placeholder="Price (USD)"
        inputMode="decimal"
        value={f.price}
        onChange={set('price')}
      />
      <input className={`${inputCls} md:col-span-5`} placeholder="Short description" value={f.desc} onChange={set('desc')} />
      <label className="flex items-center gap-2 text-sm text-muted md:col-span-1">
        <input type="checkbox" checked={f.signature} onChange={set('signature')} className="accent-[#d4af6a]" />
        Signature
      </label>
      {Object.entries(err).map(([k, v]) => (
        <p key={k} className="text-xs text-red-400 md:col-span-6">{v}</p>
      ))}
      <div className="flex gap-2 md:col-span-6">
        <button disabled={busy} className="rounded-full bg-gold px-5 py-2 text-sm text-[#1a1208] disabled:opacity-60">
          {busy ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onCancel} className="rounded-full border border-line px-5 py-2 text-sm">
          Cancel
        </button>
      </div>
    </form>
  )
}

export default function AdminMenu() {
  const [dishes, setDishes] = useState([])
  const [state, setState] = useState({ loading: true, error: '' })
  const [cat, setCat] = useState('All')
  const [editing, setEditing] = useState(null) // id món đang sửa, 'new' khi thêm món

  useEffect(() => {
    api.get('/admin/menu').then(
      ({ data }) => {
        setDishes(data)
        setState({ loading: false, error: '' })
      },
      (e) => setState({ loading: false, error: errMsg(e) })
    )
  }, [])

  // Menu phía khách đã tải sẵn thì cho tải lại để thấy thay đổi
  const changed = (d) => {
    setDishes((list) => (list.some((x) => x.id === d.id) ? list.map((x) => (x.id === d.id ? d : x)) : [...list, d]))
    setEditing(null)
    useMenu.setState({ status: 'idle' })
  }

  const toggle = async (d) => {
    try {
      const { data } = await api.patch(`/admin/menu/${d.id}`, { available: !d.available })
      changed(data)
    } catch (e) {
      setState((s) => ({ ...s, error: errMsg(e) }))
    }
  }

  const shown = dishes.filter((d) => cat === 'All' || d.category === cat)

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {['All', ...CATS].map((c) => (
          <button key={c} className={chip(cat === c)} onClick={() => setCat(c)}>
            {c} ({c === 'All' ? dishes.length : dishes.filter((d) => d.category === c).length})
          </button>
        ))}
        <button onClick={() => setEditing('new')} className="ml-auto rounded-full bg-gold px-4 py-2 text-sm text-[#1a1208]">
          + Add dish
        </button>
      </div>
      {state.loading && <p className="text-muted">Loading menu…</p>}
      {state.error && <p className="mb-4 text-red-400">{state.error}</p>}
      {editing === 'new' && (
        <div className="mb-4">
          <DishForm dish={{ ...blank, category: cat === 'All' ? 'Mains' : cat }} onSaved={changed} onCancel={() => setEditing(null)} />
        </div>
      )}
      <div className="space-y-2">
        {shown.map((d) =>
          editing === d.id ? (
            <DishForm key={d.id} dish={d} onSaved={changed} onCancel={() => setEditing(null)} />
          ) : (
            <div
              key={d.id}
              className={`flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-card p-4 ${d.available ? '' : 'opacity-50'}`}
            >
              <span className="text-2xl">{d.emoji}</span>
              <div className="min-w-0 flex-1">
                <p>
                  {d.name} {d.signature && <span className="ml-1 text-xs text-gold">★ signature</span>}
                </p>
                <p className="truncate text-xs text-muted">
                  {d.category} · {d.desc}
                </p>
              </div>
              <p className="w-20 text-right text-gold">{fm(d.price)}</p>
              <button onClick={() => setEditing(d.id)} className="rounded-full border border-line px-4 py-1.5 text-xs hover:border-gold">
                Edit
              </button>
              <button
                onClick={() => toggle(d)}
                className="w-20 rounded-full border border-line px-3 py-1.5 text-xs hover:border-gold"
                title={d.available ? 'Hide from the menu' : 'Show on the menu'}
              >
                {d.available ? 'Hide' : 'Show'}
              </button>
            </div>
          )
        )}
      </div>
    </div>
  )
}
