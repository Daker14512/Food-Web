import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookEngine, LIP, PAGE_H, PAGE_W } from '../book/bookEngine'
import { buildPages, CATEGORIES, openAt } from '../book/pages'
import { useCart } from '../store/cartStore'
import { useMenu } from '../store/menuStore'
import DishPhoto from './DishPhoto'

const SUBS = { Starters: 'To begin', Mains: 'The main event', Desserts: 'Something sweet', Drinks: 'To sip' }

function Rule() {
  return (
    <div className="mx-auto my-2 flex w-3/5 items-center gap-2 text-[10px] text-[#a67c36]">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#a67c36]" />❖
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#a67c36]" />
    </div>
  )
}

function Title({ children, sub }) {
  return (
    <>
      <h3 className="text-center font-serif text-[26px] text-[#7d571b]">{children}</h3>
      <p className="text-center text-[11px] uppercase tracking-[0.3em] text-[#6b5a45]">{sub}</p>
      <Rule />
    </>
  )
}

function Row({ d, onAdd, active }) {
  return (
    <div className={`flex items-center gap-3 rounded-xl py-1.5 transition ${active ? 'bg-[#d4af6a]/50' : ''}`}>
      <Link
        to={`/dish/${d.id}`}
        className="block h-[68px] w-[68px] flex-none overflow-hidden rounded-full border border-[#a67c36] transition duration-500 hover:rotate-6 hover:scale-110"
      >
        <DishPhoto dish={d} className="h-full w-full" />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-x-2">
          <b className="font-serif text-[17px] font-medium leading-tight">{d.name}</b>
          <span className="min-w-2 flex-1 -translate-y-1 border-b border-dotted border-[#a67c36]/70" />
          <em className="font-medium not-italic text-[#7d571b]">${d.price}</em>
        </div>
        <p className="line-clamp-2 text-xs font-normal leading-snug text-[#6b5a45]">
          {d.signature && (
            <span className="mr-1.5 rounded-full bg-[#7d571b] px-2 py-0.5 text-[8px] uppercase tracking-widest text-[#fbf3e2]">
              Signature
            </span>
          )}
          {d.desc}
        </p>
      </div>
      {d.soldOut ? (
        <span className="w-7 flex-none text-center text-[10px] font-medium leading-tight text-[#9a3b26]">Sold out</span>
      ) : (
        <button
          onClick={() => onAdd(d)}
          className="h-7 w-7 flex-none rounded-full border border-[#7d571b] text-[#7d571b] transition hover:bg-[#7d571b] hover:text-[#fbf3e2]"
          aria-label={`Add ${d.name}`}
        >
          +
        </button>
      )}
    </div>
  )
}

function Cover({ dishes }) {
  const star = dishes.find((d) => d.signature) || dishes[0]
  return (
    <div className="grid h-full place-items-center text-center">
      <div>
        <div className="text-2xl text-gold">❖</div>
        <p className="mt-1 text-xs uppercase tracking-[0.4em] text-gold">Aurelia</p>
        <h2 className="my-3 bg-gradient-to-r from-gold via-gold-light to-gold bg-clip-text font-serif text-6xl tracking-[0.2em] text-transparent">
          MENU
        </h2>
        <p className="mt-3 text-xs uppercase tracking-[0.4em] text-gold">Fine Dining · Since 2010</p>
        {star && <DishPhoto dish={star} full className="mx-auto mt-6 h-36 w-36 rounded-full border border-gold" />}
        <p className="mt-4 text-xs text-muted">Click or drag to open</p>
      </div>
    </div>
  )
}

function Welcome({ pages, onOpen }) {
  const contents = CATEGORIES.map((c) => {
    const at = pages.flatMap((p, k) => (p.category === c ? [k] : []))
    return { c, first: at[0], label: at.length > 1 ? `${at[0]}–${at.at(-1)}` : at[0] }
  })
  return (
    <>
      <Title sub="A note from our chefs">Welcome</Title>
      <p className="my-5 text-center text-sm font-normal leading-8 text-[#6b5a45]">
        Every plate is built from the season’s best ingredients and finished by hand. Take your time, turn the pages and
        let us guide you through the evening.
      </p>
      <p className="text-center text-[11px] uppercase tracking-[0.3em] text-[#6b5a45]">Contents</p>
      <div className="mt-2 grid justify-center">
        {contents.map(({ c, first, label }) => (
          <button key={c} onClick={() => onOpen(first)} className="text-sm font-normal leading-8 transition hover:text-[#7d571b]">
            {c} · p.{label}
          </button>
        ))}
      </div>
    </>
  )
}

function Closing({ icon, title, text, to, link }) {
  return (
    <div className="grid h-full place-items-center text-center">
      <div>
        <div className="text-5xl">{icon}</div>
        <h3 className="mt-3 font-serif text-2xl text-[#7d571b]">{title}</h3>
        <p className="mt-2 text-sm font-normal text-[#6b5a45]">{text}</p>
        {to && (
          <Link
            to={to}
            className="mt-5 inline-block rounded-full border border-[#7d571b] px-5 py-2 text-sm text-[#7d571b] transition hover:bg-[#7d571b] hover:text-[#fbf3e2]"
          >
            {link}
          </Link>
        )}
      </div>
    </div>
  )
}

const LEATHER = 'radial-gradient(circle at 50% 35%,#4a3720,#1c140c 78%)'
const paper = (left) =>
  `linear-gradient(${left ? 270 : 90}deg,rgba(70,45,15,.42),rgba(70,45,15,.14) 5%,rgba(70,45,15,0) 16%),linear-gradient(135deg,#f8efdc,#eedfc3)`

// Một mặt giấy. Mặt chẵn nằm bên phải gáy sách, mặt lẻ nằm bên trái
function Side({ k, last, children }) {
  const left = k % 2 === 1
  const board = k < 2 || k > last - 2
  const outside = k === 0 || k === last
  const lip = board ? LIP : 0
  const corner = board ? 14 : 5
  const inner = `absolute overflow-hidden p-8 ${outside ? '' : 'text-[#2b2117]'}`
  return (
    <div
      data-side={k}
      data-theme={outside ? 'dark' : undefined}
      className="absolute overflow-hidden"
      style={{
        left: left ? -lip : PAGE_W,
        top: -lip,
        width: PAGE_W + lip,
        height: PAGE_H + 2 * lip,
        transform: `translateZ(${board && !outside ? -1 : 0}px)`,
        borderRadius: left ? `${corner}px 0 0 ${corner}px` : `0 ${corner}px ${corner}px 0`,
        background: board ? LEATHER : undefined,
        visibility: 'hidden',
      }}
    >
      {outside ? (
        <div className={inner} style={{ inset: 0 }}>
          <div className="pointer-events-none absolute inset-4 rounded-lg border-[3px] border-double border-gold/70" />
          {children}
        </div>
      ) : (
        <div
          className={inner}
          style={{
            top: lip,
            bottom: lip,
            left: left ? lip : 0,
            right: left ? 0 : lip,
            background: paper(left),
            borderRadius: left ? '5px 0 0 5px' : '0 5px 5px 0',
          }}
        >
          <div className="pointer-events-none absolute inset-3 rounded border border-[#a67c36]/40" />
          {children}
          <p className="absolute bottom-4 left-0 right-0 text-center text-[11px] text-[#6b5a45]">— {k} —</p>
        </div>
      )}
    </div>
  )
}

// ref.jump(dish): lật tới trang có món đó rồi làm nổi món lên
export default function MenuBook({ ref }) {
  const add = useCart((s) => s.add)
  const dishes = useMenu((s) => s.dishes)
  const pages = useMemo(() => buildPages(dishes), [dishes])
  const total = pages.length / 2
  const [open, setOpen] = useState({ n: 0, side: 1 })
  const [highlight, setHighlight] = useState(null)
  const root = useRef(null)
  const stage = useRef(null)
  const engine = useRef(null)
  const timers = useRef([])
  const place = useRef({ n: 0, side: 1 })
  // Admin vừa ẩn bớt món có thể làm sách mỏng đi
  const n = Math.min(open.n, total)

  const step = useCallback(
    (dir) =>
      setOpen((o) => {
        const inBook = o.n > 0 && o.n < total
        if (engine.current?.narrow && inBook && o.side !== dir) return { ...o, side: dir }
        const next = Math.max(0, Math.min(total, o.n + dir))
        return next === o.n ? o : { n: next, side: -dir }
      }),
    [total]
  )
  const openPage = (k) => setOpen(openAt(k))

  useLayoutEffect(() => {
    const parts = (name) => [...stage.current.querySelectorAll(`[data-${name}]`)]
    const e = new BookEngine(
      {
        root: root.current,
        stage: stage.current,
        fly: parts('fly')[0],
        shadows: parts('shadow'),
        edges: parts('edge'),
        grounds: parts('ground'),
      },
      { onGo: (to, side) => setOpen({ n: to, side }), onStep: step }
    )
    // Số trang vừa đổi thì sách vẫn mở ở chỗ khách đang xem
    e.n = Math.min(place.current.n, total)
    e.focus = place.current.side
    e.setSides(parts('side'))
    engine.current = e
    return () => {
      e.destroy()
      engine.current = null
    }
  }, [step, total])

  useEffect(() => {
    place.current = { n, side: open.side }
    engine.current?.goTo(n, open.side)
  }, [n, open.side])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useImperativeHandle(ref, () => ({
    jump(dish) {
      const k = pages.findIndex((p) => p.list?.some((d) => d.id === dish.id))
      if (k < 0) return
      openPage(k)
      timers.current.forEach(clearTimeout)
      timers.current = [setTimeout(() => setHighlight(dish.id), 900), setTimeout(() => setHighlight(null), 3800)]
    },
  }))

  // Lật trang bằng phím mũi tên
  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step])

  const content = (page, k) => {
    switch (page.type) {
      case 'cover':
        return <Cover dishes={dishes} />
      case 'welcome':
        return <Welcome pages={pages} onOpen={openPage} />
      case 'dishes':
        return (
          <>
            <Title sub={page.part ? 'Continued' : SUBS[page.category]}>{page.category}</Title>
            <div className="mt-2">
              {page.list.map((d) => (
                <Row key={d.id} d={d} onAdd={add} active={highlight === d.id} />
              ))}
            </div>
          </>
        )
      case 'thanks':
        return <Closing icon="🥂" title="Thank you" text="We look forward to hosting you." />
      case 'reserve':
        return <Closing icon="🕯️" title="Join us tonight" text="Your table is a page away." to="/reservation" link="Book a table" />
      default:
        return <div key={k} className="grid h-full place-items-center font-serif text-2xl tracking-[0.3em] text-gold">AURELIA</div>
    }
  }

  const showing = [pages[2 * n - 1]?.category, pages[2 * n]?.category]
  const btn = (active) =>
    `rounded-full border px-5 py-2 text-sm transition ${
      active ? 'border-gold bg-gold/10 text-gold' : 'border-line text-muted hover:border-gold hover:text-gold'
    }`

  return (
    <>
      <div
        ref={root}
        className="relative mx-auto w-full max-w-5xl cursor-pointer select-none"
        style={{ overflowX: 'clip', touchAction: 'pan-y' }}
      >
        <div
          ref={stage}
          className="absolute left-0 top-0"
          style={{ width: 2 * PAGE_W, height: PAGE_H, perspective: 2200, perspectiveOrigin: '50% 42%', transformOrigin: '0 0' }}
        >
          <div className="absolute inset-0" style={{ transformStyle: 'preserve-3d' }}>
            {[0, 1].map((right) => (
              <div
                key={right}
                data-ground
                className="pointer-events-none absolute"
                style={{
                  left: right ? PAGE_W : -LIP,
                  top: -LIP,
                  width: PAGE_W + LIP,
                  height: PAGE_H + 2 * LIP,
                  borderRadius: right ? '0 14px 14px 0' : '14px 0 0 14px',
                  boxShadow: '0 22px 40px rgb(var(--shade) / calc(.65 * var(--shade-k)))',
                  transform: 'translateZ(-2px)',
                }}
              />
            ))}
            {pages.map((page, k) => (
              <Side key={k} k={k} last={pages.length - 1}>
                {content(page, k)}
              </Side>
            ))}
            {/* Mép xấp giấy còn lại ở mỗi bên */}
            {[0, 1].map((right) => (
              <div
                key={right}
                data-edge
                className="pointer-events-none absolute"
                style={{
                  left: right ? 2 * PAGE_W - 6 : -5,
                  top: 2,
                  width: 11,
                  height: PAGE_H - 4,
                  background: 'repeating-linear-gradient(90deg,#e9dabd 0 1px,#b89f74 1px 2px)',
                  transformOrigin: right ? '0 50%' : '100% 50%',
                }}
              />
            ))}
            {/* Bóng của tờ đang lật */}
            {[0, 1].map((right) => (
              <div
                key={right}
                data-shadow
                className="pointer-events-none absolute"
                style={{
                  left: right ? PAGE_W : 0,
                  top: 0,
                  width: PAGE_W,
                  height: PAGE_H,
                  opacity: 0,
                  background: `linear-gradient(${right ? 90 : 270}deg,rgba(25,14,4,.5),rgba(25,14,4,.32) 75%,rgba(25,14,4,0))`,
                  transformOrigin: right ? '0 50%' : '100% 50%',
                }}
              />
            ))}
            <div
              data-fly
              aria-hidden
              inert
              className="pointer-events-none absolute top-0"
              style={{ left: PAGE_W, transformStyle: 'preserve-3d' }}
            />
          </div>
        </div>
      </div>

      {/* Điều hướng */}
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <button className={btn(false)} onClick={() => step(-1)}>
          ⟵ Prev
        </button>
        <button className={btn(n === 0)} onClick={() => openPage(0)}>
          Cover
        </button>
        {CATEGORIES.map((c) => (
          <button key={c} className={btn(showing.includes(c))} onClick={() => openPage(pages.findIndex((p) => p.category === c))}>
            {c}
          </button>
        ))}
        <button className={btn(false)} onClick={() => step(1)}>
          Next ⟶
        </button>
      </div>
      <p className="mt-3 text-center text-xs text-muted">
        Drag a page to turn it, click it, or press ← → keys · Tap “+” to add to cart
      </p>
    </>
  )
}
