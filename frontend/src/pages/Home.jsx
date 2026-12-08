import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import Reveal from '../components/Reveal'
import { useMenu } from '../store/menuStore'
import { useCart } from '../store/cartStore'

const floats = [
  { e: '🍷', pos: 'left-[8%] top-[18%]', delay: 0 },
  { e: '🦞', pos: 'right-[10%] top-[22%]', delay: 1.5 },
  { e: '🍰', pos: 'left-[14%] bottom-[14%]', delay: 3 },
  { e: '🥩', pos: 'right-[15%] bottom-[16%]', delay: 0.8 },
]

const stats = [
  ['15+', 'Years of experience'],
  ['40+', 'Signature dishes'],
  ['12', 'International chefs'],
  ['4.9★', 'Guest rating'],
]

const fadeUp = (delay) => ({
  initial: { opacity: 0, y: 34 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 1, delay, ease: [0.2, 0.8, 0.2, 1] },
})

export default function Home() {
  const add = useCart((s) => s.add)
  const dishes = useMenu((s) => s.dishes)
  const signature = dishes.filter((d) => d.signature)

  return (
    <>
      {/* Hero */}
      <section className="relative grid min-h-[88vh] place-items-center overflow-hidden bg-[radial-gradient(circle_at_50%_30%,#2a2013,#0d0b09_65%)] px-5 text-center">
        {floats.map((f) => (
          <motion.span
            key={f.e}
            className={`absolute text-6xl opacity-30 ${f.pos}`}
            animate={{ y: [0, -28, 0], rotate: [0, 10, 0] }}
            transition={{ duration: 8, repeat: Infinity, delay: f.delay, ease: 'easeInOut' }}
          >
            {f.e}
          </motion.span>
        ))}

        <div className="relative max-w-3xl">
          <motion.p {...fadeUp(0)} className="text-xs uppercase tracking-[0.4em] text-gold">
            Fine Dining · Since 2010
          </motion.p>
          <motion.h1
            {...fadeUp(0.15)}
            className="my-4 bg-gradient-to-r from-gold via-gold-light to-gold bg-clip-text font-serif text-5xl leading-tight text-transparent md:text-7xl"
          >
            The Art of
            <br />
            Asian–European Cuisine
          </motion.h1>
          <motion.p {...fadeUp(0.35)} className="mx-auto mb-8 max-w-xl leading-8 text-muted">
            A journey of flavor in an elegant setting, where every dish is a work of art.
          </motion.p>
          <motion.div {...fadeUp(0.55)} className="flex flex-wrap justify-center gap-4">
            <Link
              to="/menu"
              className="rounded-full bg-gradient-to-br from-gold to-[#a67c34] px-8 py-3 font-medium text-[#1a1208] transition hover:-translate-y-1 hover:shadow-[0_10px_30px_rgba(212,175,106,.35)]"
            >
              Open the menu
            </Link>
            <Link
              to="/reservation"
              className="rounded-full border border-gold px-8 py-3 text-gold transition hover:bg-gold hover:text-black"
            >
              Reserve a table
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Signature dishes */}
      <section className="mx-auto max-w-6xl px-5 py-24">
        <Reveal className="mb-12 text-center">
          <p className="text-xs uppercase tracking-[0.4em] text-gold">Chef&apos;s picks</p>
          <h2 className="mt-2 font-serif text-4xl">
            Signature <span className="text-gold">dishes</span>
          </h2>
        </Reveal>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {signature.map((d, i) => (
            <Reveal key={d.id} delay={i * 0.08}>
              <div className="group rounded-2xl border border-line bg-card p-7 text-center transition duration-500 hover:-translate-y-2 hover:border-gold hover:shadow-[0_18px_40px_rgba(0,0,0,.5)]">
                <div className="mx-auto mb-4 grid h-28 w-28 place-items-center rounded-full border border-gold bg-[radial-gradient(#4a3a20,#1d1812)] text-6xl transition duration-500 group-hover:rotate-12 group-hover:scale-110">
                  {d.emoji}
                </div>
                <h3 className="font-serif text-xl">{d.name}</h3>
                <p className="mt-2 min-h-12 text-sm leading-6 text-muted">{d.desc}</p>
                <p className="my-3 text-lg text-gold">${d.price}</p>
                <button
                  onClick={() => add(d)}
                  className="rounded-full border border-gold px-6 py-2 text-sm text-gold transition hover:bg-gold hover:text-black"
                >
                  + Add to cart
                </button>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Stats */}
      <section className="bg-bg2 px-5 py-20">
        <div className="mx-auto grid max-w-4xl grid-cols-2 gap-6 text-center md:grid-cols-4">
          {stats.map(([n, label], i) => (
            <Reveal key={label} delay={i * 0.1}>
              <div className="rounded-2xl border border-line p-6">
                <p className="font-serif text-4xl text-gold">{n}</p>
                <p className="mt-1 text-sm text-muted">{label}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  )
}