import { useEffect, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, errMsg } from '../../api/client'
import { fm } from '../../utils/money'
import { chip, fmtDate } from './shared'

const RANGES = [7, 30, 90]
const GOLD = 'var(--color-gold)'
const GRID = 'var(--color-line)'
const MUTED = 'var(--color-muted)'
const STATUS = ['Received', 'Preparing', 'Out for delivery', 'Delivered']
const axis = { stroke: MUTED, fontSize: 11, tickLine: false, axisLine: false }

const compact = (n) => (n >= 10000 ? `$${Math.round(n / 1000)}K` : `$${Math.round(n).toLocaleString('en-US')}`)
const shortDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

function Tile({ label, value, sub }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-5">
      <p className="text-xs uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-2 font-serif text-3xl text-ink">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </div>
  )
}

function Card({ title, sub, action, children, className = '' }) {
  return (
    <div className={`rounded-2xl border border-line bg-card p-5 ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl">{title}</h2>
          {sub && <p className="text-xs text-muted">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  )
}

function DayTip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="rounded-xl border border-line bg-bg2 px-3 py-2 text-xs">
      <p className="text-muted">{fmtDate(d.date)}</p>
      <p className="text-ink">{fm(d.revenue)} revenue</p>
      <p className="text-muted">{d.orders} orders</p>
    </div>
  )
}

function DishTip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="rounded-xl border border-line bg-bg2 px-3 py-2 text-xs">
      <p className="text-ink">
        {d.emoji} {d.name}
      </p>
      <p className="text-muted">
        {fm(d.revenue)} · {d.qty} sold
      </p>
    </div>
  )
}

export default function Dashboard() {
  const [days, setDays] = useState(30)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [asTable, setAsTable] = useState(false)

  useEffect(() => {
    let live = true
    api.get('/admin/stats', { params: { days } }).then(
      (r) => {
        if (!live) return
        setData(r.data)
        setError('')
      },
      (e) => live && setError(errMsg(e))
    )
    return () => {
      live = false
    }
  }, [days])

  if (error) return <p className="text-red-400">{error}</p>
  if (!data) return <p className="text-muted">Loading dashboard…</p>

  const s = data.summary
  const statusTotal = data.byStatus.reduce((a, b) => a + b, 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs text-muted">Range</span>
        {RANGES.map((d) => (
          <button key={d} className={chip(days === d)} onClick={() => setDays(d)}>
            Last {d} days
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label={`Revenue · ${days} days`} value={fm(s.revenue)} sub={`${s.orders} orders · avg ${fm(s.avgOrder)}`} />
        <Tile label="Today" value={fm(s.todayRevenue)} sub={`${s.todayOrders} orders`} />
        <Tile
          label="Open orders"
          value={s.openOrders}
          sub={s.unreadMessages ? `Not delivered yet · ${s.unreadMessages} unread messages` : 'Not delivered yet'}
        />
        <Tile
          label="Reservations today"
          value={s.reservationsToday}
          sub={`${s.guestsToday} guests · ${s.upcomingReservations} upcoming in total`}
        />
      </div>

      <Card
        title="Daily revenue"
        sub="Order totals after discount, including service fee (Vietnam time). Unpaid VNPay orders are not counted"
        action={
          <button className="text-xs text-gold hover:underline" onClick={() => setAsTable(!asTable)}>
            {asTable ? 'Show chart' : 'Show table'}
          </button>
        }
      >
        {asTable ? (
          <div className="max-h-72 overflow-y-auto text-sm">
            <table className="w-full">
              <thead className="sticky top-0 bg-card text-left text-xs text-muted">
                <tr>
                  <th className="py-1 font-normal">Date</th>
                  <th className="py-1 text-right font-normal">Orders</th>
                  <th className="py-1 text-right font-normal">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {[...data.daily].reverse().map((d) => (
                  <tr key={d.date} className="border-t border-line">
                    <td className="py-1.5">{fmtDate(d.date)}</td>
                    <td className="py-1.5 text-right">{d.orders}</td>
                    <td className="py-1.5 text-right">{fm(d.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.daily} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} strokeWidth={1} vertical={false} />
                <XAxis dataKey="date" tickFormatter={shortDate} minTickGap={24} {...axis} />
                <YAxis tickFormatter={compact} width={56} allowDecimals={false} {...axis} />
                <Tooltip content={<DayTip />} cursor={{ stroke: MUTED, strokeWidth: 1 }} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke={GOLD}
                  strokeWidth={2}
                  fill={GOLD}
                  fillOpacity={0.1}
                  activeDot={{ r: 5, fill: GOLD, stroke: 'var(--color-card)', strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="Top dishes" sub={`By revenue, last ${days} days`} className="lg:col-span-3">
          {data.topDishes.length === 0 ? (
            <p className="text-sm text-muted">No orders in this range.</p>
          ) : (
            <div style={{ height: data.topDishes.length * 36 + 16 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topDishes} layout="vertical" margin={{ top: 0, right: 72, left: 0, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={150} {...axis} fontSize={12} stroke="var(--color-body)" />
                  <Tooltip content={<DishTip />} cursor={{ fill: 'color-mix(in srgb, var(--color-ink) 4%, transparent)' }} />
                  <Bar dataKey="revenue" fill={GOLD} barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false}>
                    <LabelList dataKey="revenue" position="right" formatter={fm} fill={MUTED} fontSize={11} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card title="Orders by status" sub={`Placed in the last ${days} days`}>
            <ul className="space-y-3 text-sm">
              {STATUS.map((label, i) => (
                <li key={label}>
                  <div className="mb-1 flex justify-between">
                    <span>{label}</span>
                    <span className="text-muted">{data.byStatus[i]}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-bg2">
                    <div
                      className="h-1.5 rounded-full bg-gold"
                      style={{ width: `${statusTotal ? (data.byStatus[i] / statusTotal) * 100 : 0}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Payment method" sub="Revenue by method">
            <div className="flex justify-between text-sm">
              <span>Cash on delivery</span>
              <span className="text-muted">{fm(data.byPay.cod)}</span>
            </div>
            <div className="mt-2 flex justify-between text-sm">
              <span>VNPay</span>
              <span className="text-muted">{fm(data.byPay.vnpay)}</span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
