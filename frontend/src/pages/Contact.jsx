import { useState } from 'react'
import { inputCls, goldBtn } from '../utils/ui'
import { api, errMsg, errFields } from '../api/client'

const info = [
  ['📍', 'Address', '128 Nguyen Hue Street, District 1, Ho Chi Minh City'],
  ['📞', 'Phone', '+84 28 3822 1234'],
  ['✉️', 'Email', 'reservations@aurelia.vn'],
  ['🕙', 'Opening hours', 'Daily, 10:00 AM – 11:00 PM'],
]

const empty = { name: '', email: '', topic: 'General inquiry', message: '' }

export default function Contact() {
  const [f, setF] = useState(empty)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState({})
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  // Tin nhắn lưu vào MongoDB, nhân viên đọc ở trang Admin > Messages
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr({})
    setSent(false)
    try {
      await api.post('/contact', f)
      setSent(true)
      setF(empty)
    } catch (e) {
      setErr({ ...errFields(e), form: errMsg(e) })
    }
    setBusy(false)
  }

  return (
    <section className="mx-auto max-w-5xl px-5 py-16">
      <div className="mb-10 text-center">
        <p className="text-xs uppercase tracking-[0.4em] text-gold">Get in touch</p>
        <h1 className="mt-2 font-serif text-4xl">
          Contact <span className="text-gold">Us</span>
        </h1>
        <p className="mt-2 text-muted">Reach out for reservations, private events or any questions.</p>
      </div>

      <div className="grid gap-10 md:grid-cols-2">
        <div className="space-y-5">
          {info.map(([icon, title, text]) => (
            <div key={title} className="flex gap-4">
              <span className="grid h-12 w-12 flex-none place-items-center rounded-full border border-gold text-xl">
                {icon}
              </span>
              <div>
                <b className="font-normal text-gold">{title}</b>
                <p className="text-sm leading-6 text-muted">{text}</p>
              </div>
            </div>
          ))}
          <a
            href="https://www.google.com/maps/search/?api=1&query=128+Nguyen+Hue+Street+District+1+Ho+Chi+Minh+City"
            target="_blank"
            rel="noreferrer"
            className="inline-block text-sm text-gold underline underline-offset-4"
          >
            Open in Google Maps
          </a>
          <img src="/photos/evening-hall.webp" alt="Tables set for the evening" loading="lazy" className="aspect-[3/2] w-full rounded-2xl object-cover" />
        </div>

        <form onSubmit={submit} className="space-y-4">
          <input required className={inputCls} placeholder="Your name" value={f.name} onChange={set('name')} />
          <input
            required
            type="email"
            className={inputCls}
            placeholder="Email address"
            value={f.email}
            onChange={set('email')}
          />
          <select className={inputCls} value={f.topic} onChange={set('topic')}>
            {['General inquiry', 'Private event', 'Feedback', 'Careers'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <textarea
            required
            rows={5}
            className={inputCls}
            placeholder="Your message"
            value={f.message}
            onChange={set('message')}
          />
          {Object.entries(err).map(([k, v]) => (
            <p key={k} className="text-sm text-red-400">{v}</p>
          ))}
          <button disabled={busy} className={`w-full disabled:opacity-60 ${goldBtn}`}>
            {busy ? 'Sending…' : 'Send message'}
          </button>
          {sent && <p className="text-center text-sm text-gold">Thank you! We will reply soon.</p>}
        </form>
      </div>
    </section>
  )
}