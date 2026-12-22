// Dàn trang quyển menu theo số món thật, để admin thêm bao nhiêu món cũng không bị tràn trang.
// Mặt chẵn nằm bên phải, mặt lẻ nằm bên trái; số thứ tự mặt cũng là số trang in trên giấy

export const CATEGORIES = ['Starters', 'Mains', 'Desserts', 'Drinks']
const PER_PAGE = 5

export function buildPages(dishes) {
  const inner = [{ type: 'welcome' }]
  for (const category of CATEGORIES) {
    const list = dishes.filter((d) => d.category === category)
    const count = Math.max(1, Math.ceil(list.length / PER_PAGE))
    const size = Math.ceil(list.length / count)
    for (let k = 0; k < count; k++) {
      inner.push({ type: 'dishes', category, part: k, list: list.slice(k * size, (k + 1) * size) })
    }
  }
  inner.push({ type: 'thanks' })
  // Mỗi tờ có hai mặt nên tổng số mặt phải chẵn
  if (inner.length % 2) inner.push({ type: 'reserve' })
  return [{ type: 'cover' }, ...inner, { type: 'end' }]
}

// Mở sách tới mặt k: n = số tờ đã lật, side = -1 trang trái, 1 trang phải
export const openAt = (k) => ({ n: Math.ceil(k / 2), side: k % 2 ? -1 : 1 })
