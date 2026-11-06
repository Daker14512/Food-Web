import { fm } from '../utils/money'

export default function OrderSummary({ t, promo }) {
  const row = (label, value, strong) => (
    <div className={`flex justify-between ${strong ? 'mt-3 border-t border-line pt-3 text-lg' : 'py-1 text-sm text-muted'}`}>
      <span>{label}</span>
      <span className={strong ? 'text-gold' : ''}>{value}</span>
    </div>
  )
  return (
    <div>
      {row('Subtotal', fm(t.sub))}
      {promo && row(`Promo ${promo}`, '−' + fm(t.disc))}
      {row('Service 5%', fm(t.service))}
      {row('Total', fm(t.total), true)}
    </div>
  )
}