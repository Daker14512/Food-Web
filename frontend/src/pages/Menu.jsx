import { useEffect, useState } from 'react'
import DishCard from '../components/DishCard'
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

const CATS = ['Starters', 'Mains', 'Desserts', 'Drinks']
const SORTS = {
  menu: ['Menu order', () => 0],
  low: ['Price: low to high', (a, b) => a.price - b.price],
  high: ['Price: high to low', (a, b) => b.price - a.price],
  rating: ['Top rated', (a, b) => (b.rating || 0) - (a.rating || 0)],
}

function Grid({ dishes, q }) {
  const [cat, setCat] = useState('All')
  const [sort, setSort] = useState('menu')
  const shown = dishes
    .filter((d) => (cat === 'All' || d.category === cat) && (d.name + d.desc).toLowerCase().includes(q.trim().toLowerCase()))
    .sort(SORTS[sort][1])
  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {['All', ...CATS].map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`rounded-full border px-4 py-2 text-sm transition ${cat === c ? 'border-gold bg-gold/10 text-gold' : 'border-line text-muted hover:border-gold hover:text-gold'}`}
            >
              {c}
            </button>
          ))}
        </div>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort dishes"
          className="rounded-full border border-line bg-bg2 px-4 py-2 text-sm outline-none focus:border-gold"
        >
          {Object.entries(SORTS).map(([k, [label]]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((d) => (
          <DishCard key={d.id} dish={d} />
        ))}
      </div>
      {!shown.length && <p className="py-16 text-center text-muted">No dishes match your search.</p>}
    </div>
  )
}

export default function Menu() {
  // Điện thoại: chữ trong quyển menu quá nhỏ nên mặc định xem dạng ảnh
  const [view, setView] = useState(() => (window.innerWidth < 900 ? 'photos' : 'book'))
  const [n, setN] = useState(0)
  const [q, setQ] = useState('')
  const [hl, setHl] = useState(null)
  const { dishes, status, error } = useMenu()

  const results = q.trim() ? dishes.filter((d) => (d.name + d.desc).toLowerCase().includes(q.toLowerCase())).slice(0, 5) : []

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
        <h1 className="font-serif text-4xl">
          Our <span className="text-gold">menu</span>
        </h1>
        <div className="mt-5 inline-flex rounded-full border border-line p-1 text-sm">
          {[
            ['book', 'Menu book'],
            ['photos', 'Photos'],
          ].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setView(k)}
              aria-pressed={view === k}
              className={`rounded-full px-5 py-2 transition ${view === k ? 'bg-gold text-[#1a1208]' : 'text-muted hover:text-gold'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </Reveal>

      {/* Tìm món */}
      <div className="relative mx-auto mb-8 max-w-md">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={view === 'book' ? 'Search a dish and jump to its page…' : 'Search dishes…'}
          className="w-full rounded-full border border-line bg-bg2 px-5 py-3 text-sm outline-none focus:border-gold"
        />
        {view === 'book' && q.trim() && (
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

      {status === 'error' && <p className="mb-6 text-center text-red-400">{error}</p>}
      {view === 'photos' ? (
        <Grid dishes={dishes} q={q} />
      ) : (
        <>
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
          <p className="mt-3 text-center text-xs text-muted">Click the cover or a page, use the arrows, or press ← → keys · Tap “+” to add to cart</p>
        </>
      )}
    </section>
  )
}
