export const fm = (n) => '$' + (Number.isInteger(n) ? n : n.toFixed(2))

export const PROMOS = { AURELIA10: 0.1 } // mã giảm giá tạm, sau này lấy từ backend

const r = (x) => Math.round(x * 100) / 100

export function totals(items, promo) {
  const sub = items.reduce((a, i) => a + i.price * i.qty, 0)
  const disc = promo ? sub * (PROMOS[promo] || 0) : 0
  const service = (sub - disc) * 0.05
  return {
    sub: r(sub),
    disc: r(disc),
    service: r(service),
    total: r(sub - disc + service),
    count: items.reduce((a, i) => a + i.qty, 0),
  }
}