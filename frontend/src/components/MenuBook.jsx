import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useCart } from '../store/cartStore'
import { useMenu } from '../store/menuStore'
import { Link } from 'react-router-dom'
import DishPhoto from './DishPhoto'

const TOTAL = 4 // số tờ giấy

function Rule() {
  return (
    <div className="relative mx-auto my-2 h-px w-3/5 bg-gradient-to-r from-transparent via-gold to-transparent">
      <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#1b150f] px-2 text-[10px] text-gold">
        ❖
      </span>
    </div>
  )
}

function Row({ d, onAdd, active }) {
  return (
    <div className={`flex items-center gap-3 rounded-xl py-1.5 transition ${active ? 'bg-gold/20' : ''}`}>
      <Link
        to={`/dish/${d.id}`}
        onClick={(e) => e.stopPropagation()}
        className="block h-[68px] w-[68px] flex-none overflow-hidden rounded-full border border-gold transition duration-500 hover:rotate-6 hover:scale-110"
      >
        <DishPhoto dish={d} className="h-full w-full" />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <b className="font-serif text-[17px] font-medium">{d.name}</b>
          {d.signature && (
            <span className="self-center rounded-full bg-gold px-2 py-0.5 text-[8px] uppercase tracking-widest text-[#1a1208]">
              Signature
            </span>
          )}
          <span className="min-w-2 flex-1 -translate-y-1 border-b border-dotted border-gold/50" />
          <em className="not-italic text-gold">${d.price}</em>
        </div>
        <p className="text-xs leading-snug text-muted">{d.desc}</p>
      </div>
      {d.soldOut ? (
        <span className="w-7 flex-none text-center text-[10px] leading-tight text-muted">Sold out</span>
      ) : (
        <button
          onClick={(e) => {
            e.stopPropagation()
            onAdd(d)
          }}
          className="h-7 w-7 flex-none rounded-full border border-gold text-gold transition hover:bg-gold hover:text-black"
          aria-label={`Add ${d.name}`}
        >
          +
        </button>
      )}
    </div>
  )
}

function Page({ title, sub, list, num, onAdd, highlight }) {
  return (
    <>
      <h3 className="text-center font-serif text-[26px] text-gold">{title}</h3>
      <p className="text-center text-[11px] uppercase tracking-[0.3em] text-muted">{sub}</p>
      <Rule />
      <div className="mt-2">
        {list.map((d) => (
          <Row key={d.id} d={d} onAdd={onAdd} active={highlight === d.id} />
        ))}
      </div>
      <p className="absolute bottom-4 left-0 right-0 text-center text-[11px] text-muted">— {num} —</p>
    </>
  )
}

function Face({ back, cover, children }) {
  return (
    <div
      className={`absolute inset-0 overflow-hidden border p-8 ${
        back ? 'rounded-l-2xl' : 'rounded-r-2xl'
      } ${cover ? 'border-[3px] border-double border-gold' : 'border-line'}`}
      style={{
        backfaceVisibility: 'hidden',
        WebkitBackfaceVisibility: 'hidden',
        transform: back ? 'rotateY(180deg)' : undefined,
        background: cover
          ? 'radial-gradient(circle at 50% 35%,#4a3720,#120e0a 75%)'
          : 'linear-gradient(135deg,#241c13,#15110c)',
        boxShadow: back
          ? 'inset -18px 0 24px -14px rgba(0,0,0,.7)'
          : 'inset 18px 0 24px -14px rgba(0,0,0,.7)',
      }}
    >
      {!cover && (
        <div className="pointer-events-none absolute inset-2.5 rounded-lg border border-gold/40" />
      )}
      {children}
    </div>
  )
}

export default function MenuBook({ n, onChange, highlight }) {
  const add = useCart((s) => s.add)
  const dishes = useMenu((s) => s.dishes)
  const by = (c) => dishes.filter((d) => d.category === c)
  const mains = by('Mains')
  const wrap = useRef(null)
  const [w, setW] = useState(950)
  const [moving, setMoving] = useState({})
  const prev = useRef(n)
  const timer = useRef()

  // Co giãn quyển sách theo chiều rộng màn hình
  useEffect(() => {
    const el = wrap.current
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  // Giữ trang đang lật luôn nằm trên cùng cho đến khi lật xong
  useLayoutEffect(() => {
    if (prev.current === n) return
    const lo = Math.min(prev.current, n)
    const hi = Math.max(prev.current, n)
    const m = {}
    for (let i = lo; i < hi; i++) m[i] = true
    setMoving(m)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMoving({}), 900)
    prev.current = n
  }, [n])

  const leaves = [
    [
      <div key="c" className="grid h-full place-items-center text-center">
        <div>
          <div className="text-2xl text-gold">❖</div>
          <p className="mt-1 text-xs uppercase tracking-[0.4em] text-gold">Aurelia</p>
          <h2 className="my-3 bg-gradient-to-r from-gold via-gold-light to-gold bg-clip-text font-serif text-6xl tracking-[0.2em] text-transparent">
            MENU
          </h2>
          <Rule />
          <p className="mt-3 text-xs uppercase tracking-[0.4em] text-gold">Fine Dining · Since 2010</p>
          {dishes.length > 0 && (
            <DishPhoto dish={dishes.find((d) => d.signature) || dishes[0]} full className="mx-auto mt-6 h-36 w-36 rounded-full border border-gold" />
          )}
          <p className="mt-4 text-xs text-muted">Click to open</p>
        </div>
      </div>,
      <div key="w">
        <h3 className="text-center font-serif text-[26px] text-gold">Welcome</h3>
        <p className="text-center text-[11px] uppercase tracking-[0.3em] text-muted">A note from our chefs</p>
        <Rule />
        <p className="my-5 text-center text-sm leading-8 text-muted">
          Every plate is built from the season’s best ingredients and finished by hand. Take your
          time, turn the pages and let us guide you through the evening.
        </p>
        <p className="text-center text-[11px] uppercase tracking-[0.3em] text-muted">Contents</p>
        <p className="mt-2 text-center text-sm leading-8">
          Starters · p.2
          <br />
          Mains · p.3–4
          <br />
          Desserts · p.5
          <br />
          Drinks · p.6
        </p>
      </div>,
    ],
    [
      <Page key="s" title="Starters" sub="To begin" list={by('Starters')} num={2} onAdd={add} highlight={highlight} />,
      <Page key="m1" title="Mains" sub="The main event" list={mains.slice(0, 4)} num={3} onAdd={add} highlight={highlight} />,
    ],
    [
      <Page key="m2" title="Mains" sub="Continued" list={mains.slice(4)} num={4} onAdd={add} highlight={highlight} />,
      <Page key="d" title="Desserts" sub="Something sweet" list={by('Desserts')} num={5} onAdd={add} highlight={highlight} />,
    ],
    [
      <Page key="dr" title="Drinks" sub="To sip" list={by('Drinks')} num={6} onAdd={add} highlight={highlight} />,
      <div key="t" className="grid h-full place-items-center text-center">
        <div>
          <div className="text-5xl">🥂</div>
          <h3 className="mt-3 font-serif text-2xl text-gold">Thank you</h3>
          <p className="mt-2 text-sm text-muted">We look forward to hosting you.</p>
        </div>
      </div>,
    ],
  ]

  const s = Math.min(1, w / 950)
  const shift = n === 0 ? -225 : n === TOTAL ? 225 : 0

  return (
    <div ref={wrap} className="relative mx-auto w-full max-w-5xl overflow-hidden" style={{ height: 560 * s }}>
      <div
        className="absolute left-0 top-0"
        style={{
          width: 900,
          height: 560,
          perspective: 2400,
          transformOrigin: '0 0',
          transform: `translate(${(w - 900 * s) / 2 + shift * s}px,0) scale(${s})`,
          transition: 'transform .9s cubic-bezier(.3,.7,.25,1)',
          willChange: 'transform',
        }}
      >
        {leaves.map(([front, back], i) => {
          const flipped = i < n
          const z = moving[i] ? 50 + (flipped ? i : TOTAL - i) : flipped ? i + 1 : TOTAL - i
          return (
            <div
              key={i}
              onClick={() => onChange(flipped ? i : i + 1)}
              className="absolute cursor-pointer"
              style={{
                left: 450,
                top: 0,
                width: 450,
                height: 560,
                transformOrigin: 'left center',
                transformStyle: 'preserve-3d',
                transition: 'transform .9s cubic-bezier(.3,.7,.25,1)',
                transform: flipped ? 'rotateY(-180deg)' : 'none',
                zIndex: z,
                willChange: 'transform',
              }}
            >
              <Face cover={i === 0}>{front}</Face>
              <Face back>{back}</Face>
            </div>
          )
        })}
      </div>
    </div>
  )
}