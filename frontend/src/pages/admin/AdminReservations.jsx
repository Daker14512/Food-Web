import { useEffect, useMemo, useState } from 'react'
import { api, errMsg } from '../../api/client'
import { chip, fmtDate, timeMinutes, todayVN } from './shared'

const FILTERS = [
  { key: 'upcoming', label: 'Upcoming', test: (r, t) => r.date >= t },
  { key: 'today', label: 'Today', test: (r, t) => r.date === t },
  { key: 'past', label: 'Past', test: (r, t) => r.date < t },
  { key: 'all', label: 'All', test: () => true },
]

export default function AdminReservations() {
  const [list, setList] = useState([])
  const [state, setState] = useState({ loading: true, error: '' })
  const [filter, setFilter] = useState('upcoming')
  const [showCancelled, setShowCancelled] = useState(false)
  const [saving, setSaving] = useState({})
  const today = todayVN()

  useEffect(() => {
    api.get('/reservations', { params: { all: 1 } }).then(
      ({ data }) => {
        setList(data)
        setState({ loading: false, error: '' })
      },
      (e) => setState({ loading: false, error: errMsg(e) })
    )
  }, [])

  const setStatus = async (ref, status) => {
    setSaving((s) => ({ ...s, [ref]: true }))
    try {
      const { data } = await api.patch(`/reservations/${ref}/status`, { status })
      setList((l) => l.map((r) => (r.ref === ref ? data : r)))
    } catch (e) {
      setState((s) => ({ ...s, error: errMsg(e) }))
    }
    setSaving((s) => ({ ...s, [ref]: false }))
  }

  // Nhóm theo ngày; sắp tới thì ngày gần nhất trước, quá khứ thì mới nhất trước
  const groups = useMemo(() => {
    const f = FILTERS.find((x) => x.key === filter)
    const rows = list.filter((r) => f.test(r, today) && (showCancelled || r.status !== 'cancelled'))
    const asc = filter === 'upcoming' || filter === 'today'
    rows.sort((a, b) =>
      a.date === b.date ? timeMinutes(a.time) - timeMinutes(b.time) : (a.date < b.date ? -1 : 1) * (asc ? 1 : -1)
    )
    const m = new Map()
    for (const r of rows) m.set(r.date, [...(m.get(r.date) || []), r])
    return [...m]
  }, [list, filter, showCancelled, today])

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button key={f.key} className={chip(filter === f.key)} onClick={() => setFilter(f.key)}>
            {f.label}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} />
          Show cancelled
        </label>
      </div>

      {state.loading && <p className="text-muted">Loading reservations…</p>}
      {state.error && <p className="mb-4 text-red-400">{state.error}</p>}
      {!state.loading && groups.length === 0 && <p className="text-muted">No reservations here.</p>}

      <div className="space-y-6">
        {groups.map(([date, rows]) => {
          const live = rows.filter((r) => r.status === 'confirmed')
          return (
            <div key={date}>
              <h2 className="mb-2 flex items-baseline gap-3 font-serif text-xl">
                {fmtDate(date)}
                {date === today && <span className="font-sans text-xs text-gold">Today</span>}
                <span className="font-sans text-xs text-muted">
                  {live.length} tables · {live.reduce((a, r) => a + r.guests, 0)} guests
                </span>
              </h2>
              <div className="overflow-x-auto rounded-2xl border border-line bg-card">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted">
                    <tr className="border-b border-line">
                      <th className="px-4 py-2 font-normal">Time</th>
                      <th className="px-4 py-2 font-normal">Guest</th>
                      <th className="px-4 py-2 font-normal">Phone</th>
                      <th className="px-4 py-2 text-right font-normal">Guests</th>
                      <th className="px-4 py-2 font-normal">Ref</th>
                      <th className="px-4 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const off = r.status === 'cancelled'
                      return (
                        <tr key={r.ref} className={`border-b border-line last:border-0 ${off ? 'text-muted line-through' : ''}`}>
                          <td className="px-4 py-3">{r.time}</td>
                          <td className="px-4 py-3">{r.name}</td>
                          <td className="px-4 py-3">{r.phone}</td>
                          <td className="px-4 py-3 text-right">{r.guests}</td>
                          <td className="px-4 py-3 text-xs text-muted">{r.ref}</td>
                          <td className="px-4 py-3 text-right no-underline">
                            <button
                              className="text-xs text-gold hover:underline disabled:opacity-50"
                              disabled={saving[r.ref]}
                              onClick={() => setStatus(r.ref, off ? 'confirmed' : 'cancelled')}
                            >
                              {off ? 'Restore' : 'Cancel'}
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
