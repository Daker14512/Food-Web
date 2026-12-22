import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import DishCard from '../components/DishCard'
import HeroStage from '../components/HeroStage'
import PhotoWall from '../components/PhotoWall'
import Reveal from '../components/Reveal'
import Story from '../components/Story'
import { useMenu } from '../store/menuStore'
import { goldBtn } from '../utils/ui'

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
  const dishes = useMenu((s) => s.dishes)
  const { signature, stage } = useMemo(() => {
    const signature = dishes.filter((d) => d.signature)
    // Bàn xoay cần ít nhất 5 đĩa cho đẹp, thiếu thì lấy thêm món khác
    return { signature, stage: [...signature, ...dishes.filter((d) => !d.signature)].slice(0, Math.max(5, Math.min(signature.length, 8))) }
  }, [dishes])

  return (
    <>
      <section className="relative overflow-hidden bg-[radial-gradient(ellipse_at_72%_42%,var(--color-glow),transparent_62%)]">
        <div className="mx-auto grid max-w-7xl items-center px-5 pb-14 pt-10 lg:min-h-[calc(100vh-74px)] lg:grid-cols-[5fr_7fr] lg:py-0">
          <div className="relative z-10 text-center lg:text-left">
            <motion.h1
              {...fadeUp(0)}
              className="bg-gradient-to-r from-(--color-gold) via-gold-light to-(--color-gold) bg-clip-text pb-2 font-serif text-4xl leading-[1.12] text-transparent sm:text-5xl xl:text-6xl"
            >
              The Art of <span className="whitespace-nowrap">Asian–European</span> Cuisine
            </motion.h1>
            <motion.p {...fadeUp(0.15)} className="mx-auto mb-8 mt-5 max-w-md leading-8 text-muted lg:mx-0">
              A journey of flavor in an elegant setting, where every dish is a work of art.
            </motion.p>
            <motion.div {...fadeUp(0.3)} className="flex flex-wrap justify-center gap-4 lg:justify-start">
              <Link to="/menu" className={goldBtn}>Open the menu</Link>
              <Link to="/reservation" className="rounded-full border border-gold px-8 py-3 text-gold transition hover:bg-gold hover:text-black">
                Reserve a table
              </Link>
            </motion.div>
          </div>
          <HeroStage dishes={stage} />
        </div>
      </section>

      <Story />

      <section className="mx-auto max-w-6xl px-5 pb-24">
        <Reveal className="mb-10">
          <h2 className="font-serif text-4xl">
            Signature <span className="text-gold">dishes</span>
          </h2>
        </Reveal>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-6">
          {signature.map((d, i) => (
            // 5 món: hàng trên 3, hàng dưới 2 ô rộng hơn nên không có ô trống
            <Reveal key={d.id} delay={(i % 3) * 0.08} className={signature.length % 3 === 2 && i >= signature.length - 2 ? 'lg:col-span-3' : 'lg:col-span-2'}>
              <DishCard dish={d} />
            </Reveal>
          ))}
        </div>
      </section>

      <section className="overflow-hidden pb-20">
        <Reveal className="mx-auto mb-8 max-w-6xl px-5 text-center">
          <h2 className="font-serif text-4xl">
            Walk through the <span className="text-gold">whole menu</span>
          </h2>
        </Reveal>
        <PhotoWall dishes={dishes} />
      </section>

      <section className="border-y border-line bg-bg2 px-5 py-16">
        <dl className="mx-auto grid max-w-5xl grid-cols-2 gap-y-10 text-center md:grid-cols-4">
          {stats.map(([n, label], i) => (
            <Reveal key={label} delay={i * 0.1}>
              <dd className="font-serif text-5xl text-gold">{n}</dd>
              <dt className="mt-2 text-sm text-muted">{label}</dt>
            </Reveal>
          ))}
        </dl>
      </section>

      <section data-theme="dark" className="relative grid min-h-[60vh] place-items-center overflow-hidden px-5 text-center">
        <img src="/photos/table.webp" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-bg/75" />
        <Reveal className="relative">
          <h2 className="font-serif text-4xl md:text-5xl">Your table is waiting</h2>
          <p className="mx-auto mb-8 mt-4 max-w-md leading-8 text-ink/80">Pick a time online, or ask the assistant in the corner to book it for you.</p>
          <Link to="/reservation" className={`inline-block ${goldBtn}`}>Reserve a table</Link>
        </Reveal>
      </section>
    </>
  )
}
