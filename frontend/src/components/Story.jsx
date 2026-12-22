import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import Reveal from './Reveal'

const parts = [
  {
    img: '/photos/chef-hands.webp',
    alt: 'A chef slicing at a wooden counter',
    title: 'Finished by hand',
    text: 'Every plate is cut, seared and dressed to order. Nothing leaves the pass until the chef is happy with it.',
  },
  {
    img: '/photos/dining-room.webp',
    alt: 'Set tables in front of carved wooden screens',
    title: 'A room to slow down in',
    text: 'Dark wood, low light and a table that is yours for the evening. Reserve from 6 PM, for two or for ten.',
  },
]

// Ảnh trôi chậm hơn trang khi cuộn, tạo chiều sâu
function Part({ p, flip }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], reduce ? ['0%', '0%'] : ['-11%', '11%'])
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], reduce ? [1.25, 1.25, 1.25] : [1.38, 1.25, 1.3])
  return (
    <div ref={ref} className={`grid items-center gap-8 md:grid-cols-12 ${flip ? 'md:[&>*:first-child]:order-2' : ''}`}>
      <div className="aspect-[3/2] overflow-hidden rounded-2xl md:col-span-8">
        <motion.img src={p.img} alt={p.alt} loading="lazy" style={{ y, scale }} className="h-full w-full object-cover" />
      </div>
      <Reveal className="md:col-span-4">
        <h2 className="font-serif text-3xl leading-tight md:text-4xl">{p.title}</h2>
        <p className="mt-4 max-w-sm leading-8 text-muted">{p.text}</p>
      </Reveal>
    </div>
  )
}

export default function Story() {
  return (
    <section className="mx-auto max-w-6xl space-y-20 px-5 py-24">
      {parts.map((p, i) => (
        <Part key={p.title} p={p} flip={i % 2 === 1} />
      ))}
    </section>
  )
}
