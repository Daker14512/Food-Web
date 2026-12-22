import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import DishPhoto from './DishPhoto'
import { useCart } from '../store/cartStore'
import { useChat } from '../store/chatStore'
import { useStock } from '../store/stockStore'
import { fm } from '../utils/money'

function DishRow({ d }) {
  const add = useCart((s) => s.add)
  return (
    <div className="flex items-center gap-3 border-b border-line py-2 last:border-0">
      <Link to={`/dish/${d.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <DishPhoto dish={d} className="h-12 w-12 flex-none rounded-lg" />
        <span className="min-w-0">
          <span className="block truncate text-sm">{d.name}</span>
          <span className="text-xs text-gold">{fm(d.price)}</span>
        </span>
      </Link>
      <button
        onClick={() => add(d)}
        aria-label={`Add ${d.name}`}
        className="h-8 w-8 flex-none rounded-full border border-gold text-gold transition hover:bg-gold hover:text-black"
      >
        +
      </button>
    </div>
  )
}

// Món trong chatbot kho: số phần còn nấu được và nút đóng/mở. Đọc trạng thái mới nhất, không theo lúc tin nhắn được gửi
function StockDishRow({ d, onQuick, busy }) {
  const live = useStock((s) => s.dishes.find((x) => x.id === d.id)) || d
  return (
    <div className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{live.name}</span>
        <span className={`text-xs ${live.portions === 0 ? 'text-red-300' : 'text-muted'}`}>
          {live.portions === null ? 'Chưa có công thức' : live.portions === 0 ? 'Hết nguyên liệu' : `Còn khoảng ${live.portions} phần`}
          {live.soldOut && ', đang đóng'}
        </span>
      </span>
      <button
        disabled={busy}
        onClick={() => onQuick(`${live.soldOut ? 'Mở' : 'Đóng'} món ${live.name}`)}
        className={`flex-none rounded-full border px-3 py-1.5 text-xs transition disabled:opacity-40 ${live.soldOut ? 'border-gold text-gold hover:bg-gold hover:text-black' : 'border-line hover:border-red-300 hover:text-red-300'}`}
      >
        {live.soldOut ? 'Mở món' : 'Đóng món'}
      </button>
    </div>
  )
}

function Bubble({ m, last, onQuick, busy }) {
  const mine = m.role === 'user'
  return (
    <div className={mine ? 'flex justify-end' : ''}>
      <div className={mine ? 'max-w-[80%]' : 'max-w-[92%]'}>
        <p
          className={`w-fit whitespace-pre-line rounded-2xl px-4 py-2.5 text-sm leading-6 ${
            mine ? 'ml-auto rounded-br-md bg-gold text-[#1a1208]' : `rounded-bl-md bg-card ${m.error ? 'text-red-300' : ''}`
          }`}
        >
          {m.text}
        </p>
        {m.dishes?.length > 0 && (
          <div className="mt-2 px-1">
            {m.dishes.map((d) => (
              <DishRow key={d.id} d={d} />
            ))}
          </div>
        )}
        {m.dishRows?.length > 0 && (
          <div className="mt-2 px-1">
            {m.dishRows.map((d) => (
              <StockDishRow key={d.id} d={d} onQuick={onQuick} busy={busy} />
            ))}
          </div>
        )}
        {m.links?.map((l) => (
          <Link key={l.to} to={l.to} className="mt-2 inline-block px-1 text-sm text-gold underline underline-offset-4">
            {l.label}
          </Link>
        ))}
        {last && m.quick?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {m.quick.map((q) => (
              <button key={q} onClick={() => onQuick(q)} className="rounded-full border border-line px-3 py-1.5 text-xs text-ink/85 transition hover:border-gold hover:text-gold">
                {q}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// Dùng chung cho chatbot của khách và chatbot kho của admin (useStore khác nhau). badge: số việc cần admin xem
export default function ChatWidget({ useStore = useChat, title = 'Aurelia assistant', placeholder = 'Nhập câu hỏi / Type a message', badge = 0 }) {
  const { open, busy, messages, toggle, send, reset } = useStore()
  const [text, setText] = useState('')
  const list = useRef(null)
  const input = useRef(null)
  const { pathname } = useLocation()

  useEffect(() => {
    const el = list.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages, busy, open])

  // Mở khung bằng chuột thì đặt sẵn con trỏ; điện thoại thì không để bàn phím khỏi che màn hình
  useEffect(() => {
    if (open && window.matchMedia('(hover: hover)').matches) input.current?.focus({ preventScroll: true })
  }, [open])

  // Trên điện thoại khung chat che gần hết màn hình, nên sang trang khác thì thu lại
  useEffect(() => {
    if (window.matchMedia('(max-width: 640px)').matches) useStore.setState({ open: false })
  }, [pathname, useStore])

  const submit = (e) => {
    e.preventDefault()
    send(text)
    setText('')
  }

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label={title}
            onKeyDown={(e) => e.key === 'Escape' && toggle()}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className="fixed inset-x-3 bottom-24 top-20 z-40 flex origin-bottom-right flex-col overflow-hidden rounded-2xl border border-line bg-bg2 shadow-[0_24px_80px_rgb(var(--shade)/calc(.7*var(--shade-k)))] sm:left-auto sm:right-6 sm:top-auto sm:h-[min(620px,calc(100vh-190px))] sm:w-[390px]"
          >
            <header className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="font-serif text-lg text-gold">{title}</h2>
              <button onClick={reset} className="text-xs text-muted hover:text-gold">Start over</button>
            </header>
            <div ref={list} className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4" aria-live="polite">
              {messages.map((m, i) => (
                <Bubble key={i} m={m} last={i === messages.length - 1 && !busy} onQuick={send} busy={busy} />
              ))}
              {busy && (
                <p className="flex w-fit gap-1.5 rounded-2xl bg-card px-4 py-4" aria-label="Typing">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold" style={{ animationDelay: `${i * 0.14}s` }} />
                  ))}
                </p>
              )}
            </div>
            <form onSubmit={submit} className="flex gap-2 border-t border-line p-3">
              <input
                ref={input}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={500}
                aria-label="Message"
                placeholder={placeholder}
                className="min-w-0 flex-1 rounded-full border border-line bg-bg px-4 py-2.5 text-base outline-none focus:border-gold sm:text-sm"
              />
              <button disabled={busy || !text.trim()} aria-label="Send" className="grid h-11 w-11 flex-none place-items-center rounded-full bg-gold text-[#1a1208] transition disabled:opacity-40">
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 15V3M4 8l5-5 5 5" />
                </svg>
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
      <button
        onClick={toggle}
        aria-expanded={open}
        aria-label={open ? 'Close assistant' : badge ? `Open assistant, ${badge} dishes need attention` : 'Open assistant'}
        className="fixed bottom-6 right-6 z-40 grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-gold to-[#a67c34] text-[#1a1208] shadow-[0_10px_30px_rgb(var(--shade)/calc(.5*var(--shade-k)))] transition hover:scale-105"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 5h16v11H10l-5 4v-4H4zM8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" />}
        </svg>
        {!open && badge > 0 && (
          <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-red-600 px-1.5 text-xs font-medium text-white">{badge}</span>
        )}
      </button>
    </>
  )
}
