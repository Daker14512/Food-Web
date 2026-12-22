import { adjustStock, createIngredient, loadStock, setAutoClose, setSoldOut, updateIngredient, MAX_QTY } from '../stock.js'
import { HttpError, str } from '../util.js'
import { detectLang, findDishes } from './engine.js'
import { norm } from './knowledge.js'

// Chatbot kho cho admin. Giống chatbot của khách: chạy theo luật, không cần khoá API, server không lưu hội thoại.
// Trả về { reply, dishRows?, quick?, state }
//   dishRows [{ id, name, portions, soldOut }] món hiện kèm nút Đóng/Mở
//   state.undo  thay đổi gần nhất, để câu "Hoàn tác" đảo ngược lại

// ----- Đọc câu -----
const words = (s) => s.toLowerCase().normalize('NFC').match(/[\p{L}\p{N}]+/gu) || []

const UNITS = [
  [/^(kg|ký|kí|ky|ki|kilo|cân|can)$/, 'g', 1000],
  [/^(lạng|lang)$/, 'g', 100],
  [/^(g|gr|gam|gram|grams)$/, 'g', 1],
  [/^(l|lít|lit|liter|liters|litre|litres)$/, 'ml', 1000],
  [/^(ml|mililit)$/, 'ml', 1],
  [/^(cái|cai|chiếc|chiec|quả|qua|trái|trai|con|miếng|mieng|pcs|pc|pieces?)$/, 'pcs', 1],
]
const NUM = /(?<![\p{L}\p{N}.,-])(\d+(?:[.,]\d+)*)\s*(\p{L}+)?(\s+(?:rưỡi|ruoi)(?!\p{L}))?/u

// "5kg", "1,5 lít", "2 ký rưỡi", "1.500 g" -> { value, unit, rest: phần câu còn lại }. unit = null khi không ghi đơn vị
export function parseQty(text) {
  const s = text.toLowerCase().normalize('NFC').replace(/(^|\s)(nửa|nua)(?=\s)/u, '$10.5')
  const m = NUM.exec(s)
  if (!m) return null
  const u = m[2] ? UNITS.find(([r]) => r.test(m[2])) : null
  // "1.500" là một nghìn rưỡi với g/ml/cái, nhưng là 1,5 với kg và lít
  // Có cả hai dấu ("1.234,5") thì dấu sau cùng là phần thập phân
  const both = /^[\d.,]*([.,])\d+$/.exec(m[1])
  const mixed = m[1].includes('.') && m[1].includes(',')
  const thousands = /^\d{1,3}([.,]\d{3})+$/.test(m[1]) && !(u && u[2] === 1000)
  const n = mixed ? Number(m[1].replace(both[1] === ',' ? /\./g : /,/g, '').replace(',', '.')) : Number(thousands ? m[1].replace(/[.,]/g, '') : m[1].replace(',', '.'))
  if (!Number.isFinite(n)) return null
  const end = m.index + m[0].length - (u ? 0 : (m[2]?.length || 0) + (m[3]?.length || 0))
  return { value: Math.round((n + (u && m[3] ? 0.5 : 0)) * (u?.[2] ?? 1) * 100) / 100, unit: u?.[1] ?? null, rest: `${s.slice(0, m.index)} ${s.slice(end)}` }
}

// So tên từng chữ. Gõ có dấu thì phải đúng dấu ("bơ" khác "bò"), gõ không dấu thì khớp cả hai
const same = (typed, name) => typed === name || typed === norm(name)
const within = (small, big, eq) => {
  for (let i = 0; i + small.length <= big.length; i++) if (small.every((w, k) => eq(big[i + k], w))) return true
  return false
}

// Tìm nguyên liệu theo tên. sure = khớp rõ một nguyên liệu và không thừa chữ nào
export function matchIngredients(query, ingredients) {
  const q = words(query)
  if (!q.length) return { hits: [], sure: false }
  const scored = []
  for (const x of ingredients) {
    const names = [x.name, ...x.aliases].map(words)
    const known = names.flat()
    let score = 0
    for (const n of names) {
      if (n.length === q.length && n.every((w, i) => same(q[i], w))) score = Math.max(score, 1000)
      else if (within(n, q, same)) score = Math.max(score, 10 * n.length)
      else if (q.every((w) => n.some((k) => same(w, k)))) score = Math.max(score, 1)
    }
    if (score) scored.push({ x, score, extra: q.some((w) => !known.some((k) => same(w, k))) })
  }
  scored.sort((a, b) => b.score - a.score)
  const top = scored.filter((s) => s.score === scored[0].score)
  return { hits: top.map((s) => s.x), sure: top.length === 1 && !top[0].extra }
}

// Động từ trong từng vế câu. Chữ đệm được bỏ đi trước khi so tên nguyên liệu
const VERBS = [
  ['new', /(?:thêm|them|tạo|tao)\s+(?:một\s+|mot\s+)?(?:nguyên\s+liệu|nguyen\s+lieu)(?:\s+(?:mới|moi))?|(?:add|create)\s+(?:a\s+)?(?:new\s+)?ingredient/u],
  ['low', /(?:đặt\s+|dat\s+)?(?:mức\s+báo|muc\s+bao)(?:\s+(?:sắp\s+hết|sap\s+het))?|(?:báo|bao|cảnh\s+báo|canh\s+bao)\s+khi|alert\s+(?:me\s+)?(?:when|below)|low\s+level/u],
  ['zero', /(?:dùng|dung)\s+(?:hết|het)|used\s+up/u],
  ['out', /(?:trừ|tru|xuất|xuat|bỏ|hỏng|hong|hư|huỷ|hủy|đổ|dùng|used?|waste[d]?|remove|spoiled)/u],
  ['in', /(?:nhập\s+thêm|nhap\s+them|nhập|nhap|thêm|them|cộng|cong|mua|add|received?|import|bought)/u],
  ['zero', /(?:đã\s+)?(?:hết\s+sạch|hết|het|out\s+of|ran\s+out\s+of)/u],
  ['set', /(?:kiểm\s+kho|kiem\s+kho|chỉnh|chinh|sửa|sua|còn\s+lại|con\s+lai|còn|set|left)/u],
].map(([k, r]) => [k, new RegExp(`(?<!\\p{L})(?:${r.source})(?!\\p{L})`, 'giu')])

const FILLER = new RegExp(
  `(?<!\\p{L})(?:${'vào kho|vao kho|trong kho|trong tồn|khỏi kho|khoi kho|kho|cho tôi|cho mình|giúp mình|giúp tôi|giup minh|nguyên liệu|nguyen lieu|đã|vừa|mới|rồi|roi|nhé|nhe|nha|ạ|đi|chỉ|chi|còn|xuống|xuong|dưới|duoi|là|thành|về|bị|hôm nay|to|the|of|from|into|stock|only|is|are|we|below|left|please|some'
    .replace(/ /g, '\\s+')})(?!\\p{L})`,
  'giu'
)
// "con", "la", "ve", "bi" không dấu bị bỏ qua vì dễ trùng tên (con mực, lá quế)
const clean = (s) => s.replace(FILLER, ' ').replace(/[?!.;:=]+/g, ' ').replace(/\s+/g, ' ').trim()

// Tách "nhập 5kg bò, 2kg tôm và hết tôm hùm" thành từng việc. Vế không có động từ dùng lại động từ của vế trước
export function parseOps(raw) {
  let last = null
  return raw
    .toLowerCase()
    .normalize('NFC')
    .split(/[;\n]|,(?!\d)|(?<!\d),|(?<!\p{L})(?:và|and)(?!\p{L})/u)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const verb = VERBS.find(([, r]) => (r.lastIndex = 0) || r.test(part))
      VERBS.forEach(([, r]) => (r.lastIndex = 0))
      let op = verb?.[0] || last
      const qty = parseQty(verb ? part.replace(verb[1], ' ') : part)
      if (op === 'zero' && qty) op = 'set'
      if (!op && qty) op = null
      last = op === 'zero' ? last : op
      return { op, qty, name: clean(qty ? qty.rest : verb ? part.replace(verb[1], ' ') : part) }
    })
}

// ----- Câu trả lời -----
const fmtNum = (n, lang) => n.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 3 })
export function fmtQty(n, unit, lang = 'vi') {
  const num = (x) => fmtNum(x, lang)
  if (unit === 'pcs') return `${num(n)} ${lang === 'vi' ? 'cái' : 'pcs'}`
  if (n >= 1000) return `${num(n / 1000)} ${unit === 'g' ? 'kg' : lang === 'vi' ? 'lít' : 'l'}`
  return `${num(n)} ${unit}`
}

const HELP = {
  vi: ['Tình hình kho', 'Món nào hết nguyên liệu?', 'Đóng các món hết nguyên liệu', 'Hướng dẫn'],
  en: ['Stock overview', 'Which dishes are out?', 'Close dishes that are out', 'Help'],
}
const row = (d) => ({ id: d.id, name: d.name, portions: d.portions, soldOut: d.soldOut })
const isOut = (d) => d.portions === 0
const list = (rows, max = 12) => rows.slice(0, max).join('\n') + (rows.length > max ? `\n… +${rows.length - max}` : '')

export async function stockChat({ message, state }) {
  const raw = str(message).slice(0, 500)
  if (!raw) throw new HttpError(400, 'Please type a message')
  const t = norm(raw)
  const s = state && typeof state === 'object' ? state : {}
  const enWords = /\b(close|reopen|stock|overview|which|dishes|out of|undo|help|used|received|wasted?|recipe|portions|add|set)\b/.test(t) && !/[^\x00-\x7f]/.test(raw)
  const lang = enWords ? 'en' : detectLang(raw, t, s.lang)
  const L = (vi, en) => (lang === 'vi' ? vi : en)
  const out = (reply, extra = {}) => ({ reply, ...extra, state: { lang, ...(extra.state || {}) } })
  const num = (n) => fmtNum(n, lang)
  const q = (n, unit) => fmtQty(n, unit, lang)
  const re = (r) => r.test(t)
  const asking = /\?\s*$/.test(raw) || re(/\b(bao nhieu|may|nao|how (much|many)|which|what)\b/) || re(/\b(khong|chua)$/)

  const kho = await loadStock()
  const visible = kho.dishes.filter((d) => d.available)
  const low = kho.ingredients.filter((x) => x.stock <= x.low)
  const CLOSE_OUT = L('Đóng các món hết nguyên liệu', 'Close dishes that are out')
  const OPEN_READY = L('Mở lại các món đủ nguyên liệu', 'Reopen dishes that are ready')
  const UNDO = L('Hoàn tác', 'Undo')

  const overview = () => {
    const outNow = visible.filter((d) => isOut(d) && !d.soldOut)
    const closed = visible.filter((d) => d.soldOut)
    const ready = closed.filter((d) => d.portions > 0)
    const parts = []
    parts.push(
      low.length
        ? `${L('Nguyên liệu sắp hết hoặc đã hết:', 'Running low or out:')}\n${list(low.map((x) => `• ${x.name}: ${x.stock ? q(x.stock, x.unit) : L('đã hết', 'out')}`))}`
        : L(`Kho có ${kho.ingredients.length} nguyên liệu, tất cả đều trên mức báo.`, `All ${kho.ingredients.length} ingredients are above their low level.`)
    )
    if (outNow.length) parts.push(L(`${outNow.length} món không còn đủ nguyên liệu mà vẫn đang bán:`, `${outNow.length} dish(es) cannot be cooked but are still on sale:`))
    else if (closed.length) parts.push(L(`Đang tạm đóng ${closed.length} món:`, `${closed.length} dish(es) are closed:`))
    return out(parts.join('\n\n'), {
      dishRows: (outNow.length ? outNow : closed).slice(0, 12).map(row),
      quick: [...(outNow.length > 1 ? [CLOSE_OUT] : []), ...(ready.length > 1 ? [OPEN_READY] : []), L('Hướng dẫn', 'Help')],
    })
  }

  const help = (intro) =>
    out(
      intro +
        L(
          'Bạn nhắn cho mình như sau:\n• Nhập 5kg bò, 2kg tôm sú\n• Trừ 300g cá hồi\n• Tôm hùm còn 4 con\n• Hết sò điệp\n• Còn bao nhiêu bơ?\n• Món nào hết nguyên liệu?\n• Đóng món Peking Duck / Mở món Peking Duck\n• Công thức món Tiramisu\n• Báo khi bò dưới 1kg\n• Thêm nguyên liệu mới Húng quế 500g\n• Bật tự đóng món / Tắt tự đóng món',
          'You can tell me things like:\n• Add 5kg beef, 2kg prawns\n• Used 300g salmon\n• Set lobster 4 pcs\n• Out of scallops\n• How much butter is left?\n• Which dishes are out?\n• Close Peking Duck / Reopen Peking Duck\n• Recipe for Tiramisu\n• Alert when beef below 1kg\n• Add new ingredient Basil 500g\n• Turn on auto close / Turn off auto close'
        ),
      { quick: HELP[lang].slice(0, 3) }
    )

  // Sau khi kho đổi: món nào vừa thiếu, món nào đang đóng mà nấu lại được
  const afterChange = async (lines, { closed = [], undo } = {}) => {
    const now = await loadStock()
    const name = (id) => now.dishes.find((d) => d.id === id)?.name
    const dishes = now.dishes.filter((d) => d.available)
    const outNow = dishes.filter((d) => isOut(d) && !d.soldOut)
    const ready = dishes.filter((d) => d.soldOut && d.portions > 0)
    const text = [lines.join('\n')]
    if (closed.length) text.push(L(`Đã tự đóng: ${closed.map(name).join(', ')}.`, `Closed automatically: ${closed.map(name).join(', ')}.`))
    if (outNow.length) text.push(L('Các món này không còn đủ nguyên liệu, bạn muốn đóng món nào?', 'These dishes can no longer be cooked. Close them?'))
    else if (ready.length) text.push(L('Các món đang đóng này đã đủ nguyên liệu để mở lại:', 'These closed dishes have enough ingredients again:'))
    return out(text.join('\n\n'), {
      dishRows: (outNow.length ? outNow : ready).slice(0, 12).map(row),
      quick: [...(outNow.length > 1 ? [CLOSE_OUT] : []), ...(!outNow.length && ready.length > 1 ? [OPEN_READY] : []), ...(undo ? [UNDO] : [])],
      state: undo ? { undo } : {},
    })
  }

  // ----- Trợ giúp, hoàn tác, cài đặt -----
  if (re(/^(hoan tac|undo|quay lai)\b/)) {
    const u = s.undo
    if (Array.isArray(u?.stock) && u.stock.length) {
      const ops = u.stock.slice(0, 20).filter((x) => typeof x?.id === 'string' && Number.isFinite(x.delta))
      const { done, closed } = await adjustStock(ops.map((x) => ({ id: x.id, delta: -x.delta })))
      return afterChange([L('Đã hoàn tác:', 'Undone:'), ...done.map((r) => `• ${r.name}: ${q(r.before, r.unit)} → ${q(r.after, r.unit)}`)], { closed })
    }
    if (Array.isArray(u?.dishes) && u.dishes.length) {
      const ids = await setSoldOut(u.dishes.slice(0, 200).map(Number).filter(Number.isInteger), !u.soldOut)
      const names = kho.dishes.filter((d) => ids.includes(d.id)).map((d) => d.name).join(', ')
      return out(u.soldOut ? L(`Đã mở lại: ${names || 'không có món nào'}.`, `Reopened: ${names || 'nothing'}.`) : L(`Đã đóng lại: ${names || 'không có món nào'}.`, `Closed again: ${names || 'nothing'}.`), { quick: HELP[lang].slice(0, 2) })
    }
    return out(L('Không có thay đổi nào để hoàn tác.', 'There is nothing to undo.'), { quick: HELP[lang].slice(0, 2) })
  }
  if (re(/\b(huong dan|tro giup|help|lam duoc gi|giup gi)\b/)) return help('')
  if (re(/^(xin chao|chao|hello|hi|hey|alo)\b/)) return help(L('Xin chào! Mình giúp bạn quản lý kho nguyên liệu và đóng, mở món. ', 'Hello! I manage the ingredient stock and close or reopen dishes. '))

  if (re(/\btu (dong )?dong\b|\bauto[- ]?(matic(ally)? )?close\b/)) {
    const off = re(/\b(tat|ngung|khong|off|disable|stop)\b/)
    const on = re(/\b(bat|mo|on|enable)\b/)
    if (asking || on === off) {
      return out(
        kho.autoClose
          ? L('Tự đóng món đang BẬT: món nào không còn đủ nguyên liệu cho một phần sẽ tự chuyển sang tạm hết.', 'Auto close is ON: a dish is marked sold out as soon as one portion cannot be cooked.')
          : L('Tự đóng món đang TẮT: mình chỉ báo, bạn là người đóng món.', 'Auto close is OFF: I only warn you, and you close the dishes.'),
        { quick: [kho.autoClose ? L('Tắt tự đóng món', 'Turn off auto close') : L('Bật tự đóng món', 'Turn on auto close')] }
      )
    }
    const closed = await setAutoClose(on)
    const names = kho.dishes.filter((d) => closed.includes(d.id)).map((d) => d.name).join(', ')
    return out(
      on
        ? L(`Đã bật tự đóng món.${names ? ` Vừa đóng: ${names}.` : ''} Khi có hàng lại, bạn tự mở món.`, `Auto close is on.${names ? ` Just closed: ${names}.` : ''} You reopen dishes yourself once restocked.`)
        : L('Đã tắt tự đóng món. Mình sẽ chỉ báo để bạn quyết định.', 'Auto close is off. I will only warn you.'),
      { quick: [on ? L('Tắt tự đóng món', 'Turn off auto close') : L('Bật tự đóng món', 'Turn on auto close')] }
    )
  }

  // ----- Đóng / mở món -----
  // Phủ định đọc trên câu có dấu, vì "đừng" và "dùng" giống nhau khi bỏ dấu
  const negative = /(?<!\p{L})(đừng|không|khỏi|chưa|do not|don't|dont)\s+(?:nên\s+|cần\s+)?(đóng|mở|nhập|thêm|trừ|xuất|bỏ|close|reopen|open|add|remove)/iu.test(raw)
  const openVerb = re(/\b(mo lai|mo ban|mo mon|mo cac|mo tat ca|ban lai|reopen|open)\b|^mo\b/)
  const closeVerb = !openVerb && re(/\b(dong|tam dong|ngung ban|ngung phuc vu|tam ngung|close|stop selling)\b/)
  if ((openVerb || closeVerb) && !negative) {
    const soldOut = closeVerb
    const rest = t.replace(/\b(tam dong|dong|mo lai|mo ban|mo|ngung ban|ngung phuc vu|tam ngung|ban lai|close|reopen|open|stop selling|mon|cac|dish(es)?|the|lai|di|nhe|giup (minh|toi))\b/g, ' ').replace(/\s+/g, ' ').trim()
    // Mỗi vế lấy món khớp rõ nhất; hai món khớp ngang nhau thì hỏi lại
    const picked = new Map()
    const unsure = new Map()
    for (const seg of rest.split(/,|;|\bva\b|\band\b/).map((x) => x.trim()).filter(Boolean)) {
      const exact = kho.dishes.filter((d) => norm(d.name) === seg)
      const hits = exact.length ? exact : findDishes(seg, kho.dishes)
      if (exact.length === 1 || hits.length === 1) picked.set(hits[0].id, hits[0])
      else if (hits.length > 1) hits.slice(0, 6).forEach((d) => unsure.set(d.id, d))
    }
    if (unsure.size && !picked.size) return out(L('Bạn muốn chọn món nào?', 'Which dish do you mean?'), { dishRows: [...unsure.values()].map(row) })
    let target = [...picked.values()]
    const bulk = soldOut
      ? re(/\b(het|khong (con )?(du|nau|lam)|thieu|are out|out of (stock|ingredients)|cannot)\b/)
      : re(/\b(du nguyen lieu|co (lai )?nguyen lieu|nau duoc|lam duoc|ready|in stock)\b/)
    if (!target.length) {
      const { hits } = matchIngredients(rest, kho.ingredients)
      const using = visible.filter((d) => d.recipe.some((x) => hits.some((h) => h.id === x.ingredient)))
      if (hits.length && using.length) {
        return out(L(`Các món dùng ${hits.map((h) => h.name).join(', ')}:`, `Dishes that use ${hits.map((h) => h.name).join(', ')}:`), { dishRows: using.slice(0, 12).map(row) })
      }
      if (!bulk) {
        const rows = visible.filter((d) => (soldOut ? isOut(d) && !d.soldOut : d.soldOut))
        return out(
          soldOut ? L('Bạn muốn đóng món nào? Nhắn ví dụ "Đóng món Peking Duck".', 'Which dish should I close? For example "Close Peking Duck".') : L('Bạn muốn mở lại món nào?', 'Which dish should I reopen?'),
          { dishRows: rows.slice(0, 12).map(row) }
        )
      }
      target = visible.filter((d) => (soldOut ? isOut(d) && !d.soldOut : d.soldOut && d.portions > 0))
      if (!target.length) {
        return out(soldOut ? L('Không có món nào đang bán mà hết nguyên liệu.', 'No dish on sale is out of ingredients.') : L('Không có món đang đóng nào đủ nguyên liệu để mở lại.', 'No closed dish has enough ingredients to reopen.'), { quick: HELP[lang].slice(0, 2) })
      }
    }
    // "Có nên đóng món X không?" là câu hỏi, chỉ trả lời tình trạng
    if (asking) return out(target.map((d) => dishLine(d)).join('\n'), { dishRows: target.slice(0, 12).map(row) })
    const ids = await setSoldOut(target.map((d) => d.id), soldOut)
    const hit = target.filter((d) => ids.includes(d.id))
    const already = target.filter((d) => !ids.includes(d.id))
    const say = []
    if (hit.length) {
      say.push(
        soldOut
          ? L(`Đã đóng: ${hit.map((d) => d.name).join(', ')}. Khách sẽ thấy "Sold out" và không đặt được.`, `Closed: ${hit.map((d) => d.name).join(', ')}. Guests see "Sold out" and cannot order.`)
          : L(`Đã mở lại: ${hit.map((d) => d.name).join(', ')}.`, `Reopened: ${hit.map((d) => d.name).join(', ')}.`)
      )
    }
    if (already.length) say.push(soldOut ? L(`${already.map((d) => d.name).join(', ')} đã đóng từ trước.`, `${already.map((d) => d.name).join(', ')} was already closed.`) : L(`${already.map((d) => d.name).join(', ')} vẫn đang bán.`, `${already.map((d) => d.name).join(', ')} is already on sale.`))
    if (unsure.size) say.push(L('Còn món này mình chưa chắc:', 'I was not sure about these:'))
    const short = soldOut ? [] : hit.filter(isOut)
    if (short.length) say.push(L(`Lưu ý: kho vẫn thiếu nguyên liệu cho ${short.map((d) => `${d.name} (${d.missing.join(', ')})`).join('; ')}.`, `Note: stock is still short for ${short.map((d) => `${d.name} (${d.missing.join(', ')})`).join('; ')}.`))
    return out(say.join('\n'), { ...(unsure.size && { dishRows: [...unsure.values()].map(row) }), quick: hit.length ? [UNDO] : HELP[lang].slice(0, 2), state: hit.length ? { undo: { dishes: ids, soldOut } } : {} })
  }
  if (negative) return out(L('Vâng, mình không đổi gì cả.', 'Okay, nothing was changed.'), { quick: HELP[lang].slice(0, 2) })

  function dishLine(d) {
    const status = d.soldOut ? L(' Món đang đóng.', ' It is closed.') : ''
    if (d.portions === null) return L(`${d.name} chưa có công thức nên mình không tính được. Bạn thêm công thức ở trang Stock nhé.`, `${d.name} has no recipe yet, so I cannot tell. Add one on the Stock page.`) + status
    return (d.portions ? L(`${d.name}: còn nấu được khoảng ${num(d.portions)} phần.`, `${d.name}: enough for about ${num(d.portions)} portion(s).`) : L(`${d.name}: hết nguyên liệu (${d.missing.join(', ')}).`, `${d.name}: out of ${d.missing.join(', ')}.`)) + status
  }

  // ----- Hỏi về món -----
  if (re(/\b(mon nao|nhung mon|cac mon|which dish(es)?|what dish(es)?)\b/)) {
    // "Món nào dùng bơ?"
    if (re(/\b(dung|co|can|use[sd]?|using|need|with)\b/) && !re(/\b(het|thieu|out)\b/)) {
      const { hits } = matchIngredients(clean(raw.replace(/món|nào|dùng|những|các|which|dish(es)?|uses?|using|need|with/giu, ' ')), kho.ingredients)
      const using = kho.dishes.filter((d) => d.recipe.some((x) => hits.some((h) => h.id === x.ingredient)))
      if (using.length) return out(L(`Các món dùng ${hits.map((h) => h.name).join(', ')}:`, `Dishes that use ${hits.map((h) => h.name).join(', ')}:`), { dishRows: using.slice(0, 12).map(row) })
    }
    if (re(/\b(dang dong|da dong|tam dong|closed|sold out)\b/)) {
      const closed = visible.filter((d) => d.soldOut)
      return out(closed.length ? L('Các món đang đóng:', 'Closed dishes:') : L('Không có món nào đang đóng.', 'No dish is closed.'), { dishRows: closed.slice(0, 12).map(row) })
    }
    const soon = re(/\b(sap|gan het|low|soon)\b/)
    const rows = visible.filter((d) => d.portions !== null && (soon ? d.portions <= 5 : isOut(d))).sort((a, b) => a.portions - b.portions)
    if (!rows.length) return out(soon ? L('Món nào cũng còn đủ cho hơn 5 phần.', 'Every dish has more than 5 portions left.') : L('Không có món nào hết nguyên liệu.', 'No dish is out of ingredients.'), { quick: [L('Món nào sắp hết?', 'Which dishes are low?'), L('Tình hình kho', 'Stock overview')] })
    return out(rows.slice(0, 12).map(dishLine).join('\n'), { dishRows: rows.slice(0, 12).map(row), quick: rows.filter((d) => isOut(d) && !d.soldOut).length > 1 ? [CLOSE_OUT] : [] })
  }
  if (re(/\b(cong thuc|recipe|thanh phan|(lam|nau) duoc (bao nhieu|may)|may phan|bao nhieu phan|portions?|how many)\b/)) {
    const d = findDishes(t, kho.dishes)[0]
    if (d) {
      const byId = new Map(kho.ingredients.map((x) => [x.id, x]))
      const lines = d.recipe.map((x) => {
        const i = byId.get(x.ingredient)
        return i ? L(`• ${i.name}: ${q(x.qty, i.unit)} (kho còn ${q(i.stock, i.unit)})`, `• ${i.name}: ${q(x.qty, i.unit)} (${q(i.stock, i.unit)} in stock)`) : `• ${x.ingredient}`
      })
      return out([dishLine(d), ...(lines.length ? [L('Cho một phần:', 'For one portion:'), ...lines] : [])].join('\n'), { dishRows: [row(d)] })
    }
  }

  // ----- Nhập, xuất, kiểm kho -----
  const ops = asking ? [] : parseOps(raw)
  if (ops.some((o) => o.op)) {
    const todo = []
    const lines = []
    const quick = []
    const problems = []
    const seen = new Set()
    for (const o of ops) {
      if (!o.name) {
        if (o.op) problems.push(L('Bạn cho mình tên nguyên liệu nhé.', 'Which ingredient?'))
        continue
      }
      const amountText = o.qty ? q(o.qty.value, o.qty.unit || 'g') : ''
      if (o.op === 'new') {
        // Giữ chữ hoa chữ thường như admin gõ
        const i = raw.normalize('NFC').toLowerCase().indexOf(o.name)
        const typed = (i >= 0 ? raw.normalize('NFC').slice(i, i + o.name.length) : o.name).slice(0, 60)
        const name = typed[0].toUpperCase() + typed.slice(1)
        const old = kho.ingredients.find((x) => [x.name, ...x.aliases].some((n) => n.toLowerCase() === o.name))
        if (old) problems.push(L(`Kho đã có ${old.name} (${q(old.stock, old.unit)}).`, `${old.name} is already in stock (${q(old.stock, old.unit)}).`))
        else if (!o.qty?.unit) problems.push(L(`Bạn ghi thêm số lượng và đơn vị nhé, ví dụ "Thêm nguyên liệu mới ${name} 2kg" (hoặc lít, cái).`, `Please add an amount and a unit, for example "Add new ingredient ${name} 2kg" (or l, pcs).`))
        else if (o.qty.value > MAX_QTY) problems.push(L('Số lượng này lớn quá.', 'That amount is too large.'))
        else {
          const x = await createIngredient({ name, unit: o.qty.unit, stock: o.qty.value })
          lines.push(L(`• Đã thêm ${x.name}: ${q(x.stock, x.unit)}. Bạn gắn vào công thức món ở trang Stock nhé.`, `• Added ${x.name}: ${q(x.stock, x.unit)}. Add it to a recipe on the Stock page.`))
        }
        continue
      }
      const { hits, sure } = matchIngredients(o.name, kho.ingredients)
      const command = (name, amount) =>
        ({
          in: L(`Nhập ${amount} ${name}`, `Add ${amount} ${name}`),
          out: L(`Trừ ${amount} ${name}`, `Used ${amount} ${name}`),
          set: L(`${name} còn ${amount}`, `Set ${name} ${amount}`),
          zero: L(`Hết ${name}`, `Out of ${name}`),
          low: L(`Báo khi ${name} dưới ${amount}`, `Alert when ${name} below ${amount}`),
        })[o.op || 'set']
      if (!sure) {
        const offers = hits.slice(0, 4)
        problems.push(
          offers.length
            ? L(`"${o.name}": ý bạn là ${offers.map((x) => x.name).join(' hay ')}?`, `"${o.name}": do you mean ${offers.map((x) => x.name).join(' or ')}?`)
            : L(`Kho chưa có "${o.name}".`, `"${o.name}" is not in stock yet.`)
        )
        if (o.qty || o.op === 'zero') quick.push(...offers.filter((x) => !o.qty?.unit || o.qty.unit === x.unit).map((x) => command(x.name, o.qty ? q(o.qty.value, o.qty.unit || x.unit) : '')))
        if (o.op === 'in' && o.qty?.unit) quick.push(L(`Thêm nguyên liệu mới ${o.name} ${amountText}`, `Add new ingredient ${o.name} ${amountText}`))
        continue
      }
      const x = hits[0]
      if (seen.has(x.id) && o.op !== 'in' && o.op !== 'out') continue
      if (o.op === 'zero') {
        seen.add(x.id)
        todo.push({ id: x.id, set: 0 })
        continue
      }
      if (!o.qty) {
        problems.push(L(`${x.name} hiện còn ${q(x.stock, x.unit)}. Bạn cho mình số lượng nhé.`, `${x.name}: ${q(x.stock, x.unit)} in stock. How much?`))
        continue
      }
      // Thiếu đơn vị: đếm cái thì hiểu luôn, còn g/ml phải hỏi vì "5 bò" có thể là 5g hoặc 5kg
      if (!o.qty.unit && x.unit !== 'pcs') {
        problems.push(L(`${num(o.qty.value)} gì ${x.name}?`, `${num(o.qty.value)} of what, for ${x.name}?`))
        for (const u of x.unit === 'g' ? ['g', 'kg'] : ['ml', L('lít', 'l')]) quick.push(command(x.name, `${String(o.qty.value).replace('.', lang === 'vi' ? ',' : '.')} ${u}`))
        continue
      }
      if (o.qty.unit && o.qty.unit !== x.unit) {
        const u = { g: 'g, kg', ml: L('ml, lít', 'ml, l'), pcs: L('cái', 'pcs') }[x.unit]
        problems.push(L(`${x.name} được tính theo ${u}, bạn đổi số lượng giúp mình.`, `${x.name} is counted in ${u}, please convert the amount.`))
        continue
      }
      const n = o.qty.value
      if (n > MAX_QTY) problems.push(L('Số lượng này lớn quá.', 'That amount is too large.'))
      else if (o.op === 'low') {
        await updateIngredient(x.id, { low: n })
        lines.push(L(`• Mình sẽ báo sắp hết khi ${x.name} còn từ ${q(n, x.unit)} trở xuống.`, `• ${x.name} counts as low at ${q(n, x.unit)} or less.`))
      } else {
        seen.add(x.id)
        todo.push(o.op === 'in' ? { id: x.id, delta: n } : o.op === 'out' ? { id: x.id, delta: -n } : { id: x.id, set: n })
      }
    }
    const { done, closed } = todo.length ? await adjustStock(todo) : { done: [], closed: [] }
    lines.unshift(...done.map((r) => `• ${r.name}: ${q(r.before, r.unit)} → ${q(r.after, r.unit)}`))
    if (!lines.length) return out(problems.join('\n'), { quick: quick.slice(0, 6) })
    const undo = done.length ? { stock: done.map((r) => ({ id: r.id, delta: Math.round((r.after - r.before) * 100) / 100 })) } : null
    const res = await afterChange([...(done.length ? [L('Đã cập nhật kho:', 'Stock updated:')] : []), ...lines, ...problems], { closed, undo })
    return { ...res, quick: [...quick.slice(0, 4), ...res.quick] }
  }

  // ----- Hỏi về kho -----
  if (re(/\b(sap het|gan het|low|running low|can nhap|nen nhap)\b/)) return overview()
  const asked = matchIngredients(
    clean(raw.replace(/(?<!\p{L})(còn|con|bao nhiêu|bao nhieu|nhiều|nhieu|không|khong|chưa|chua|hết|het|có|co|tồn|ton|how much|how many|do|have|any)(?!\p{L})/giu, ' ')),
    kho.ingredients
  )
  const { hits } = asked
  if (hits.length) {
    const using = kho.dishes.filter((d) => d.recipe.some((x) => hits.some((h) => h.id === x.ingredient)))
    return out(
      [
        ...hits.slice(0, 6).map((x) => L(`${x.name}: còn ${q(x.stock, x.unit)}${x.stock <= x.low ? ', cần nhập thêm' : ''}.`, `${x.name}: ${q(x.stock, x.unit)} left${x.stock <= x.low ? ', time to restock' : ''}.`)),
        ...(using.length ? [L(`Dùng cho: ${using.map((d) => d.name).join(', ')}.`, `Used in: ${using.map((d) => d.name).join(', ')}.`)] : []),
      ].join('\n')
    )
  }
  if (re(/\b(kho|ton|nguyen lieu|tinh hinh|stock|inventory|ingredients?|overview)\b/)) return overview()
  const d = findDishes(t, kho.dishes)[0]
  if (d) return out(dishLine(d), { dishRows: [row(d)] })
  return help(L('Mình chưa hiểu câu này. ', 'I did not understand that. '))
}
