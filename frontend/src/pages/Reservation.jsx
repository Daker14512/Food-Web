import { useEffect, useState } from 'react'
import { useAuth } from '../store/authStore'
import { inputCls, goldBtn } from '../utils/ui'
import { api, errMsg, errFields } from '../api/client'

const times = ['6:00 PM', '6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM']
// Ngày hôm nay theo giờ máy (toISOString dùng UTC nên sáng sớm ở VN sẽ lệch 1 ngày)
const today = () => new Date().toLocaleDateString('en-CA')

function Err({ msg }) {
  return msg ? <p className="mt-1 text-xs text-red-400">{msg}</p> : null
}

// Các lần đặt bàn của tài khoản đang đăng nhập, khách tự huỷ được khi chưa tới ngày
function MyReservations({ refresh }) {
  const [list, setList] = useState([])
  const [msg, setMsg] = useState('')
  useEffect(() => {
    api.get('/reservations').then(
      ({ data }) => setList(data),
      (e) => setMsg(errMsg(e)),
    )
  }, [refresh])

  const cancel = async (ref) => {
    try {
      const { data } = await api.post(`/reservations/${ref}/cancel`)
      setList((l) => l.map((x) => (x.ref === ref ? data : x)))
    } catch (e) {
      setMsg(errMsg(e))
    }
  }

  if (!list.length && !msg) return null
  return (
    <div className="mx-auto max-w-5xl px-5 pb-20">
      <h2 className="mb-4 font-serif text-2xl">My reservations</h2>
      {msg && <p className="mb-3 text-sm text-red-400">{msg}</p>}
      <ul className="divide-y divide-line border-y border-line">
        {list.slice(0, 10).map((x) => (
          <li key={x.ref} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-4 text-sm">
            <span className="text-gold">{x.ref}</span>
            <span className="flex-1">
              {x.date} at {x.time}, {x.guests} guest{x.guests > 1 ? 's' : ''}
            </span>
            {x.status === 'cancelled' ? (
              <span className="text-muted">Cancelled</span>
            ) : x.date < today() ? (
              <span className="text-muted">Completed</span>
            ) : (
              <button
                onClick={() => cancel(x.ref)}
                className="rounded-full border border-line px-4 py-1.5 text-xs hover:border-red-400 hover:text-red-300"
              >
                Cancel reservation
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Reservation() {
  const user = useAuth((s) => s.user)
  const [slots, setSlots] = useState({ date: '', left: {} })
  const [f, setF] = useState({ name: '', phone: '', date: '', time: times[0], guests: '2' })
  const [err, setErr] = useState({})
  const [done, setDone] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  // Số chỗ còn lại của ngày đang chọn
  useEffect(() => {
    if (!f.date) return
    let on = true
    api.get('/reservations/availability', { params: { date: f.date } }).then(
      ({ data }) => on && setSlots({ date: data.date, left: Object.fromEntries(data.slots.map((s) => [s.time, s.left])) }),
      () => {},
    )
    return () => {
      on = false
    }
  }, [f.date, done])
  const left = (t) => (slots.date === f.date ? slots.left[t] : undefined)
  const full = (t) => left(t) !== undefined && left(t) < Number(f.guests)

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
    <>
      <section className="mx-auto grid max-w-5xl gap-10 px-5 py-16 md:grid-cols-2">
        <img
          src="/photos/dining-room.webp"
          alt="Set tables in front of carved wooden screens"
          className="h-56 w-full rounded-2xl object-cover md:h-full"
        />
        <div>
          <h1 className="mb-8 font-serif text-4xl">
            Reserve a <span className="text-gold">table</span>
          </h1>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <input className={inputCls} placeholder="Full name" value={f.name} onChange={set('name')} />
              <Err msg={err.name} />
            </div>
            <div>
              <input className={inputCls} placeholder="Phone number" value={f.phone} onChange={set('phone')} inputMode="tel" />
              <Err msg={err.phone} />
            </div>
            <div>
              <input className={inputCls} type="date" min={today()} value={f.date} onChange={set('date')} />
              <Err msg={err.date} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <select className={inputCls} value={f.time} onChange={set('time')}>
                {times.map((t) => (
                  <option key={t} value={t} disabled={full(t)}>
                    {t}
                    {full(t) ? ' (full)' : left(t) !== undefined && left(t) <= 10 ? ` (${left(t)} seats left)` : ''}
                  </option>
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
            <Err msg={err.time} />
            <Err msg={err.form} />
            <button disabled={busy} className={`w-full disabled:opacity-60 ${goldBtn}`}>
              {busy ? 'Reserving…' : 'Confirm reservation'}
            </button>
          </form>
        </div>
      </section>
      {user && <MyReservations refresh={done} />}
    </>
  )
}
