import { useEffect, useState } from 'react'
import MenuBook from '../components/MenuBook'
import Reveal from '../components/Reveal'
import { useMenu } from '../store/menuStore'

const TOTAL = 4
const spreadOf = { Starters: 1, Mains: 2, Desserts: 3, Drinks: 3 }
const tabs = [
  ['Cover', 0],
  ['Starters', 1],
  ['Mains', 2],
  ['Desserts', 3],
  ['Drinks', 3],
]

export default function Menu() {
  const [n, setN] = useState(0)
  const [q, setQ] = useState('')
  const [hl, setHl] = useState(null)
  const dishes = useMenu((s) => s.dishes)

  const results = q.trim()
    ? dishes.filter((d) => (d.name + d.desc).toLowerCase().includes(q.toLowerCase())).slice(0, 5)
    : []

  const jump = (d) => {
    setN(spreadOf[d.category])
    setQ('')
    setTimeout(() => {
      setHl(d.id)
      setTimeout(() => setHl(null), 2400)
    }, 800)
  }

  // Lật trang bằng phím mũi tên
  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return
      if (e.key === 'ArrowRight') setN((x) => Math.min(TOTAL, x + 1))
      if (e.key === 'ArrowLeft') setN((x) => Math.max(0, x - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const btn = (active) =>
    `rounded-full border px-5 py-2 text-sm transition ${
      active ? 'border-gold bg-gold/10 text-gold' : 'border-line text-muted hover:border-gold hover:text-gold'
    }`

  return (
    <section className="px-5 py-20">
      <Reveal className="mb-8 text-center">
        <p className="text-xs uppercase tracking-[0.4em] text-gold">Our Menu</p>
        <h1 className="mt-2 font-serif text-4xl">
          Turn the <span className="text-gold">pages</span>
        </h1>
      </Reveal>

      {/* Tìm món */}
      <div className="relative mx-auto mb-8 max-w-md">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="🔍 Search a dish and jump to its page…"
          className="w-full rounded-full border border-line bg-bg2 px-5 py-3 text-sm outline-none focus:border-gold"
        />
        {q.trim() && (
          <div className="absolute left-0 right-0 top-full z-10 mt-2 overflow-hidden rounded-2xl border border-line bg-bg2">
            {results.length ? (
              results.map((d) => (
                <button
                  key={d.id}
                  onClick={() => jump(d)}
                  className="flex w-full justify-between border-b border-line px-4 py-3 text-left text-sm transition hover:bg-gold/10 hover:text-gold"
                >
                  <span>{d.name}</span>
                  <small className="text-muted">
                    {d.category} · ${d.price}
                  </small>
                </button>
              ))
            ) : (
              <p className="px-4 py-3 text-sm text-muted">No dishes found</p>
            )}
          </div>
        )}
      </div>

      <MenuBook n={n} onChange={setN} highlight={hl} />

      {/* Điều hướng */}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button className={btn(false)} onClick={() => setN((x) => Math.max(0, x - 1))}>
          ⟵ Prev
        </button>
        {tabs.map(([label, k]) => (
          <button key={label} className={btn(n === k)} onClick={() => setN(k)}>
            {label}
          </button>
        ))}
        <button className={btn(false)} onClick={() => setN((x) => Math.min(TOTAL, x + 1))}>
          Next ⟶
        </button>
      </div>
      <p className="mt-3 text-center text-xs text-muted">
        Click the cover or a page, use the arrows, or press ← → keys · Tap “+” to add to cart
      </p>
    </section>
  )
}