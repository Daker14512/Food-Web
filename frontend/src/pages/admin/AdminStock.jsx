import { useState } from 'react'
import { api, errFields, errMsg } from '../../api/client'
import DishPhoto from '../../components/DishPhoto'
import { useMenu } from '../../store/menuStore'
import { useStock } from '../../store/stockStore'
import { inputCls } from '../../utils/ui'
import { chip, fmtQty } from './shared'

const ghost = 'rounded-full border border-line px-4 py-1.5 text-xs transition hover:border-gold disabled:opacity-50'
const gold = 'rounded-full bg-gold px-5 py-2 text-sm text-[#1a1208] disabled:opacity-60'
const isLow = (x) => x.stock <= x.low
const isOut = (d) => d.portions === 0

// Gõ được cả "1,5" lẫn "1.5"
const toNumber = (v) => (String(v).trim() === '' ? NaN : Number(String(v).trim().replace(',', '.')))

function Field({ label, error, children }) {
  return (
    <label className="block text-xs text-muted">
      {label}
      <span className="mt-1 block text-sm text-white">{children}</span>
      {error && <span className="mt-1 block text-red-400">{error}</span>}
    </label>
  )
}

// Thêm nguyên liệu mới (không có item) hoặc sửa nguyên liệu
function IngredientForm({ item, onDone }) {
  const [f, setF] = useState({ name: item?.name || '', unit: item?.unit || 'g', stock: item?.stock ?? '', low: item?.low ?? '' })
  const [err, setErr] = useState({})
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const load = useStock((s) => s.load)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const run = async (job) => {
    setBusy(true)
    setErr({})
    try {
      await job()
      await load()
      onDone()
    } catch (e) {
      const fields = errFields(e)
      setErr(Object.keys(fields).length ? fields : { form: errMsg(e) })
      setBusy(false)
    }
  }

  const save = (e) => {
    e.preventDefault()
    if (!item) return run(() => api.post('/admin/stock/ingredients', { name: f.name, unit: f.unit, stock: toNumber(f.stock || 0), low: toNumber(f.low || 0) }))
    // Chỉ gửi ô đã sửa, để không ghi đè số tồn vừa bị một đơn mới trừ đi
    const body = {}
    if (f.name !== item.name) body.name = f.name
    for (const k of ['stock', 'low']) if (String(f[k]) !== String(item[k])) body[k] = toNumber(f[k])
    if (!Object.keys(body).length) return onDone()
    run(() => api.patch(`/admin/stock/ingredients/${item.id}`, body))
  }

  return (
    <form onSubmit={save} className="grid gap-3 rounded-2xl border border-gold/60 bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
      <Field label="Ingredient" error={err.name}>
        <input autoFocus className={inputCls} value={f.name} onChange={set('name')} maxLength={60} />
      </Field>
      <Field label="Counted in" error={err.unit}>
        <select className={inputCls} value={f.unit} onChange={set('unit')} disabled={!!item}>
          <option value="g">g (grams)</option>
          <option value="ml">ml (milliliters)</option>
          <option value="pcs">pcs (pieces)</option>
        </select>
      </Field>
      <Field label={`In stock (${f.unit})`} error={err.stock}>
        <input className={inputCls} inputMode="decimal" value={f.stock} onChange={set('stock')} />
      </Field>
      <Field label={`Warn me at (${f.unit})`} error={err.low}>
        <input className={inputCls} inputMode="decimal" value={f.low} onChange={set('low')} />
      </Field>
      {err.form && <p className="text-sm text-red-400 sm:col-span-2 lg:col-span-4">{err.form}</p>}
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-4">
        <button disabled={busy} className={gold}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={onDone} className="rounded-full border border-line px-5 py-2 text-sm">Cancel</button>
        {item && (
          <button
            type="button"
            disabled={busy}
            onClick={() => (confirm ? run(() => api.delete(`/admin/stock/ingredients/${item.id}`)) : setConfirm(true))}
            className="ml-auto rounded-full px-4 py-2 text-sm text-red-300 hover:text-red-200"
          >
            {confirm ? `Yes, delete ${item.name}` : 'Delete'}
          </button>
        )}
      </div>
    </form>
  )
}

function Ingredients({ onlyLow }) {
  const all = useStock((s) => s.ingredients)
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(null) // id, hoặc 'new'
  const shown = all.filter((x) => (!onlyLow || isLow(x)) && [x.name, ...x.aliases].join(' ').toLowerCase().includes(q.trim().toLowerCase()))

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ingredients" aria-label="Search ingredients" className={`${inputCls} max-w-xs`} />
        <button onClick={() => setEditing('new')} className={`ml-auto ${gold}`}>+ Add ingredient</button>
      </div>
      {editing === 'new' && (
        <div className="mb-4">
          <IngredientForm onDone={() => setEditing(null)} />
        </div>
      )}
      <ul className="overflow-hidden rounded-2xl border border-line bg-card">
        {shown.map((x) =>
          editing === x.id ? (
            <li key={x.id} className="border-b border-line p-2 last:border-0">
              <IngredientForm item={x} onDone={() => setEditing(null)} />
            </li>
          ) : (
            <li key={x.id} className="flex items-center gap-4 border-b border-line px-5 py-3 last:border-0">
              <span className="min-w-0 flex-1">
                <span className="block truncate">{x.name}</span>
                <span className="text-xs text-muted">Warns at {fmtQty(x.low, x.unit)}</span>
              </span>
              <span className={`text-right tabular-nums ${x.stock === 0 ? 'text-red-300' : isLow(x) ? 'text-amber-300' : ''}`}>
                {fmtQty(x.stock, x.unit)}
                {isLow(x) && <span className="block text-xs">{x.stock === 0 ? 'Out' : 'Low'}</span>}
              </span>
              <button onClick={() => setEditing(x.id)} aria-label={`Edit ${x.name}`} className={ghost}>Edit</button>
            </li>
          )
        )}
        {!shown.length && <li className="px-5 py-8 text-center text-sm text-muted">{onlyLow && !q ? 'Nothing is running low.' : 'No ingredients match your search.'}</li>}
      </ul>
    </div>
  )
}

function RecipeForm({ dish, onDone }) {
  const ingredients = useStock((s) => s.ingredients)
  const put = useStock((s) => s.put)
  const [rows, setRows] = useState(dish.recipe.length ? dish.recipe : [{ ingredient: '', qty: '' }])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const edit = (i, patch) => setRows(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)))

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const recipe = rows.filter((r) => r.ingredient).map((r) => ({ ingredient: r.ingredient, qty: toNumber(r.qty) }))
      const { data } = await api.put(`/admin/stock/recipes/${dish.id}`, { recipe })
      put(data)
      onDone()
    } catch (e) {
      setErr(errMsg(e))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="mt-4 w-full border-t border-line pt-4">
      <p className="mb-3 text-sm text-muted">Ingredients for one portion. Each order takes this amount from stock.</p>
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <select value={r.ingredient} onChange={(e) => edit(i, { ingredient: e.target.value })} aria-label="Ingredient" className={`${inputCls} min-w-0 flex-1`}>
              <option value="">Choose an ingredient</option>
              {ingredients.map((x) => (
                <option key={x.id} value={x.id} disabled={x.id !== r.ingredient && rows.some((o) => o.ingredient === x.id)}>
                  {x.name}
                </option>
              ))}
            </select>
            <input value={r.qty} onChange={(e) => edit(i, { qty: e.target.value })} inputMode="decimal" aria-label="Quantity" className={`${inputCls} !w-24`} />
            <span className="w-8 text-sm text-muted">{ingredients.find((x) => x.id === r.ingredient)?.unit}</span>
            <button type="button" onClick={() => setRows(rows.filter((_, k) => k !== i))} aria-label="Remove ingredient" className="h-9 w-9 flex-none rounded-full border border-line hover:border-red-300 hover:text-red-300">
              ×
            </button>
          </div>
        ))}
      </div>
      {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button disabled={busy} className={gold}>{busy ? 'Saving…' : 'Save recipe'}</button>
        <button type="button" onClick={() => setRows([...rows, { ingredient: '', qty: '' }])} className="rounded-full border border-line px-5 py-2 text-sm hover:border-gold">+ Ingredient</button>
        <button type="button" onClick={onDone} className="px-3 py-2 text-sm text-muted hover:text-white">Cancel</button>
      </div>
    </form>
  )
}

function Dishes() {
  const dishes = useStock((s) => s.dishes)
  const autoClose = useStock((s) => s.autoClose)
  const put = useStock((s) => s.put)
  const [editing, setEditing] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const send = async (job) => {
    setBusy(true)
    setErr('')
    try {
      put((await job()).data)
      // Menu phía khách đã tải sẵn thì cho tải lại để thấy thay đổi
      useMenu.getState().reload()
    } catch (e) {
      setErr(errMsg(e))
    }
    setBusy(false)
  }
  const mark = (ids, soldOut) => send(() => api.post('/admin/stock/dishes', { ids, soldOut }))

  // Món cần xử lý lên đầu: hết nguyên liệu mà còn bán, rồi món đang đóng
  const rank = (d) => (isOut(d) && !d.soldOut ? 0 : d.soldOut ? 1 : 2)
  const shown = dishes.filter((d) => d.available).sort((a, b) => rank(a) - rank(b))
  const outNow = shown.filter((d) => rank(d) === 0)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" checked={autoClose} disabled={busy} onChange={(e) => send(() => api.put('/admin/stock/settings', { autoClose: e.target.checked }))} className="h-4 w-4 accent-[#d4af6a]" />
          Close dishes automatically when ingredients run out
        </label>
        {outNow.length > 0 && (
          <button disabled={busy} onClick={() => mark(outNow.map((d) => d.id), true)} className={`ml-auto ${gold}`}>
            Close {outNow.length} out of ingredients
          </button>
        )}
      </div>
      {err && <p className="mb-4 text-red-400">{err}</p>}
      <div className="space-y-2">
        {shown.map((d) => (
          <div key={d.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-card p-4">
            <DishPhoto dish={d} className={`h-14 w-14 flex-none rounded-xl ${d.soldOut ? 'opacity-40' : ''}`} />
            <div className="min-w-0 flex-1 basis-40">
              <p>
                {d.name} {d.soldOut && <span className="ml-1 text-xs text-red-300">Closed</span>}
              </p>
              <p className={`text-xs ${isOut(d) ? 'text-red-300' : 'text-muted'}`}>
                {d.portions === null ? 'No recipe yet, stock is not tracked' : isOut(d) ? `Out of ${d.missing.join(', ')}` : `Enough for about ${d.portions} portion${d.portions === 1 ? '' : 's'}`}
              </p>
            </div>
            <button onClick={() => setEditing(editing === d.id ? null : d.id)} aria-expanded={editing === d.id} className={ghost}>Recipe</button>
            <button disabled={busy} onClick={() => mark([d.id], !d.soldOut)} className={`w-24 ${ghost} ${d.soldOut ? '!border-gold text-gold' : ''}`}>
              {d.soldOut ? 'Reopen' : 'Close'}
            </button>
            {editing === d.id && <RecipeForm dish={d} onDone={() => setEditing(null)} />}
          </div>
        ))}
      </div>
    </div>
  )
}

export default function AdminStock() {
  const { ingredients, dishes, ready, error } = useStock()
  const [view, setView] = useState('ingredients')
  const views = [
    ['ingredients', `Ingredients (${ingredients.length})`],
    ['low', `Running low (${ingredients.filter(isLow).length})`],
    ['dishes', `Dishes (${dishes.filter((d) => d.available).length})`],
  ]
  return (
    <div className="pb-20">
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {views.map(([k, label]) => (
          <button key={k} className={chip(view === k)} aria-pressed={view === k} onClick={() => setView(k)}>
            {label}
          </button>
        ))}
      </div>
      {error && <p className="mb-4 text-red-400">{error}</p>}
      {!ready ? !error && <p className="text-muted">Loading stock…</p> : view === 'dishes' ? <Dishes /> : <Ingredients key={view} onlyLow={view === 'low'} />}
    </div>
  )
}
