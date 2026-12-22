import { useState } from 'react'
import { inputCls, goldBtn } from '../utils/ui'
import { api, errMsg, errFields } from '../api/client'

const times = ['6:00 PM', '6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM']
// Ngày hôm nay theo giờ máy (toISOString dùng UTC nên sáng sớm ở VN sẽ lệch 1 ngày)
const today = () => new Date().toLocaleDateString('en-CA')

function Err({ msg }) {
  return msg ? <p className="mt-1 text-xs text-red-400">{msg}</p> : null
}

export default function Reservation() {
  const [f, setF] = useState({ name: '', phone: '', date: '', time: times[0], guests: '2' })
  const [err, setErr] = useState({})
  const [done, setDone] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    const er = {}
    if (!f.name.trim()) er.name = 'Please enter your name'
    if (!/^[0-9+\s]{9,13}$/.test(f.phone.trim())) er.phone = 'Enter a valid phone number'
    if (!f.date || f.date < today()) er.date = 'Choose a date from today onward'
    setErr(er)
    if (Object.keys(er).length) return
    setBusy(true)
    try {
      const { data } = await api.post('/reservations', { ...f, guests: Number(f.guests) })
      setDone(data)
    } catch (e) {
      setErr({ ...errFields(e), form: errMsg(e) })
    }
    setBusy(false)
  }

  if (done) {
    return (
      <section className="mx-auto max-w-md px-5 py-20 text-center">
        <div className="rounded-2xl border border-gold bg-card p-8">
          <div className="text-5xl">✅</div>
          <h1 className="mt-3 font-serif text-3xl text-gold">Table reserved</h1>
          <p className="mt-4 leading-8 text-muted">
            {done.name}
            <br />
            {done.date} at {done.time}
            <br />
            {done.guests} guest{done.guests > 1 ? 's' : ''}
            <br />
            Ref <span className="text-gold">{done.ref}</span>
          </p>
          <button onClick={() => setDone(null)} className="mt-6 text-sm text-gold underline">
            Make another reservation
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-lg px-5 py-16">
      <div className="mb-8 text-center">
        <p className="text-xs uppercase tracking-[0.4em] text-gold">Reservation</p>
        <h1 className="mt-2 font-serif text-4xl">
          Reserve a <span className="text-gold">table</span>
        </h1>
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div>
          <input className={inputCls} placeholder="Full name" value={f.name} onChange={set('name')} />
          <Err msg={err.name} />
        </div>
        <div>
          <input
            className={inputCls}
            placeholder="Phone number"
            value={f.phone}
            onChange={set('phone')}
            inputMode="tel"
          />
          <Err msg={err.phone} />
        </div>
        <div>
          <input className={inputCls} type="date" min={today()} value={f.date} onChange={set('date')} />
          <Err msg={err.date} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <select className={inputCls} value={f.time} onChange={set('time')}>
            {times.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select className={inputCls} value={f.guests} onChange={set('guests')}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <option key={n} value={n}>
                {n} guest{n > 1 ? 's' : ''}
              </option>
            ))}
          </select>
        </div>
        <Err msg={err.form} />
        <button disabled={busy} className={`w-full disabled:opacity-60 ${goldBtn}`}>
          {busy ? 'Reserving…' : 'Confirm reservation'}
        </button>
      </form>
    </section>
  )
}