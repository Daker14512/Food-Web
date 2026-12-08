export const fm = (n) => '$' + (Number.isInteger(n) ? n : n.toFixed(2))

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
