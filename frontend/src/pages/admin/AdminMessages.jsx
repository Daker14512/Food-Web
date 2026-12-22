import { useEffect, useState } from 'react'
import { api, errMsg } from '../../api/client'
import { chip, fmtTime } from './shared'

export default function AdminMessages() {
  const [list, setList] = useState([])
  const [state, setState] = useState({ loading: true, error: '' })
  const [filter, setFilter] = useState('unread')

  useEffect(() => {
    api.get('/admin/messages').then(
      ({ data }) => {
        setList(data)
        setState({ loading: false, error: '' })
      },
      (e) => setState({ loading: false, error: errMsg(e) })
    )
  }, [])

  const markRead = async (m, read) => {
    try {
      const { data } = await api.patch(`/admin/messages/${m.id}`, { read })
      setList((l) => l.map((x) => (x.id === m.id ? data : x)))
    } catch (e) {
      setState((s) => ({ ...s, error: errMsg(e) }))
    }
  }

  const remove = async (m) => {
    try {
      await api.delete(`/admin/messages/${m.id}`)
      setList((l) => l.filter((x) => x.id !== m.id))
    } catch (e) {
      setState((s) => ({ ...s, error: errMsg(e) }))
    }
  }

  const unread = list.filter((m) => !m.read).length
  const shown = filter === 'unread' ? list.filter((m) => !m.read) : list

  return (
    <div>
      <div className="mb-5 flex gap-2">
        <button className={chip(filter === 'unread')} onClick={() => setFilter('unread')}>
          Unread ({unread})
        </button>
        <button className={chip(filter === 'all')} onClick={() => setFilter('all')}>
          All ({list.length})
        </button>
      </div>
      {state.loading && <p className="text-muted">Loading messages…</p>}
      {state.error && <p className="mb-4 text-red-400">{state.error}</p>}
      {!state.loading && !shown.length && <p className="text-muted">No messages here.</p>}
      <div className="space-y-3">
        {shown.map((m) => (
          <div key={m.id} className={`rounded-2xl border bg-card p-4 ${m.read ? 'border-line' : 'border-gold/60'}`}>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <b className="font-normal">{m.name}</b>
              <a href={`mailto:${m.email}`} className="text-sm text-gold hover:underline">
                {m.email}
              </a>
              <span className="rounded-full border border-line px-2 py-0.5 text-xs text-muted">{m.topic}</span>
              <span className="ml-auto text-xs text-muted">{fmtTime(m.createdAt)}</span>
            </div>
            <p className="mt-3 whitespace-pre-line text-sm leading-6 text-white/85">{m.message}</p>
            <div className="mt-3 flex gap-2">
              <a
                href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.topic}`)}`}
                onClick={() => !m.read && markRead(m, true)}
                className="rounded-full border border-gold px-4 py-1.5 text-xs text-gold hover:bg-gold hover:text-black"
              >
                Reply by email
              </a>
              <button onClick={() => markRead(m, !m.read)} className="rounded-full border border-line px-4 py-1.5 text-xs hover:border-gold">
                Mark as {m.read ? 'unread' : 'read'}
              </button>
              <button onClick={() => remove(m)} className="rounded-full border border-line px-4 py-1.5 text-xs hover:border-red-400 hover:text-red-300">
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
