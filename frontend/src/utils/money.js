// $1,234 hoặc $1,234.50 (có dấu phân cách hàng nghìn)
export const fm = (n) =>
  '$' + n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })

const r = (x) => Math.round(x * 100) / 100

// Tính tạm ở giỏ hàng; server tính lại khi đặt đơn. promo = { code, rate } | null
export function totals(items, promo) {
  const sub = items.reduce((a, i) => a + i.price * i.qty, 0)
  const disc = promo ? sub * promo.rate : 0
  const service = (sub - disc) * 0.05
  return {
    sub: r(sub),
    disc: r(disc),
    service: r(service),
    total: r(sub - disc + service),
    count: items.reduce((a, i) => a + i.qty, 0),
  }
}
