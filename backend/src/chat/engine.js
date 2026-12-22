import { config } from '../config.js'
import { Dish, Promo } from '../models.js'
import { ORDER_ID_RE, STEPS, getOrder } from '../routes/orders.js'
import { createReservation, seatsLeft, TIMES } from '../routes/reservations.js'
import { toDish } from '../routes/menu.js'
import { HttpError, str, todayVN } from '../util.js'
import { CATEGORY_WORDS, DISH_VI, INFO, norm } from './knowledge.js'
import { parseBudget, parseDate, parseGuests, parsePhone, parseTime } from './parse.js'
import { askClaude } from './claude.js'

// Chatbot không lưu gì trên server: trình duyệt giữ `state` (ngôn ngữ, các ô đặt bàn đang điền dở) và gửi lại mỗi lượt.
// Trả về { reply, dishes?, actions?, links?, quick?, state }
//   dishes  món hiện thành thẻ có nút thêm vào giỏ
//   actions [{ type: 'add', id, qty }] trình duyệt tự thêm vào giỏ
//   links   [{ to, label }] nút chuyển trang

const VI_MARKS = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i
const VI_WORDS = /\b(toi|minh|ban|cho|mon|dat|gio|khong|co|gi|bao nhieu|o dau|xin chao|chao|nha hang|nguoi|cam on|goi y|them|huy|dia chi|don hang|muon|mai|nay)\b/
const EN_WORDS = /\b(the|what|where|when|how|is|are|do|you|have|please|hello|hi|hey|thanks|table|order|menu|can|for|add|book|my|any|open|recommend|under|with)\b/

export function detectLang(raw, t, prev) {
  if (VI_MARKS.test(raw)) return 'vi'
  const en = EN_WORDS.test(t)
  if (VI_WORDS.test(t) && !en) return 'vi'
  return en ? 'en' : prev === 'en' || prev === 'vi' ? prev : 'vi'
}

const viName = (d) => (DISH_VI[d.id] && d.id < 19 ? DISH_VI[d.id][0] : null)
const has = (t, phrase) => new RegExp(`(^|[^a-z0-9])${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`).test(t)

// Món được nhắc tới, xếp theo cụm từ khớp dài nhất. "mocktail" không dính "cocktail" vì so khớp nguyên từ
export function findDishes(t, dishes) {
  const hits = []
  for (const d of dishes) {
    const names = [norm(d.name), ...(DISH_VI[d.id] ? DISH_VI[d.id].map(norm) : [])]
    const best = Math.max(0, ...names.filter((n) => has(t, n)).map((n) => n.length))
    if (best) hits.push([best, d])
  }
  return hits.sort((a, b) => b[0] - a[0]).map((x) => x[1])
}

const quickMain = {
  vi: ['Gợi ý món ngon', 'Đặt bàn', 'Theo dõi đơn hàng', 'Giờ mở cửa'],
  en: ['Recommend a dish', 'Book a table', 'Track my order', 'Opening hours'],
}

// ----- Đặt bàn qua chat: hỏi lần lượt các ô còn thiếu, chỉ tạo đặt bàn sau khi khách xác nhận -----
const SLOTS = ['date', 'time', 'guests', 'name', 'phone']

const ASK = {
  date: { vi: 'Bạn muốn đặt bàn ngày nào?', en: 'Which day would you like?' },
  time: { vi: 'Bạn đến lúc mấy giờ? Nhà hàng nhận bàn từ 18:00 đến 21:00.', en: 'What time? We take reservations from 6:00 PM to 9:00 PM.' },
  guests: { vi: 'Bàn cho mấy người? (tối đa 10)', en: 'How many guests? (up to 10)' },
  name: { vi: 'Cho mình xin tên người đặt bàn.', en: 'What name should I put it under?' },
  phone: { vi: 'Số điện thoại liên hệ của bạn là gì?', en: 'And a phone number we can reach you on?' },
}

const YES = /^(co|dung|dung roi|ok|oke|okay|xac nhan|dong y|dat di|chot|yes|yep|yeah|sure|confirm|correct)\b/
const NO = /\b(huy|huy bo|khong dat nua|dung lai|thoi|cancel|stop|never mind|nevermind)\b/

const fmtDate = (iso, lang) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-GB', {
    weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC',
  })

const time24 = (t) => t.replace(/^(\d+):(\d+) PM$/, (_, h, m) => `${+h + 12}:${m}`)

function cleanData(d) {
  const o = {}
  if (d && typeof d === 'object') for (const k of SLOTS) if (typeof d[k] === 'string' || typeof d[k] === 'number') o[k] = typeof d[k] === 'string' ? d[k].slice(0, 80) : d[k]
  return o
}

async function booking({ raw, t, lang, state, user, started }) {
  const L = (vi, en) => (lang === 'vi' ? vi : en)
  const data = cleanData(state.booking)
  const asked = started ? null : SLOTS.find((k) => data[k] === undefined) || 'confirm'
  const notes = []
  const again = (extra) => ({ ...extra, state: { lang, booking: data } })

  if (!started && NO.test(t)) {
    return { reply: L('Mình đã dừng đặt bàn. Bạn cần gì khác không?', 'No problem, I stopped the booking. Anything else?'), quick: quickMain[lang], state: { lang } }
  }
  if (asked === 'confirm' && YES.test(t)) {
    try {
      const x = await createReservation(data, user?.id ?? null)
      return {
        reply: L(
          `Đã đặt bàn xong! Mã đặt bàn của bạn là ${x.ref}.\n${x.name}, ${x.guests} người, ${time24(x.time)} ${fmtDate(x.date, lang)}. Hẹn gặp bạn tại ${INFO.address}.`,
          `Your table is booked! The reference is ${x.ref}.\n${x.name}, ${x.guests} guests, ${x.time} on ${fmtDate(x.date, lang)}. See you at ${INFO.address}.`
        ),
        quick: [L('Gợi ý món ngon', 'Recommend a dish')],
        state: { lang },
      }
    } catch (e) {
      if (!(e instanceof HttpError)) throw e
      // Hết chỗ hoặc dữ liệu sai: xoá ô lỗi và hỏi lại
      for (const k of Object.keys(e.fields || {})) delete data[k]
      notes.push(e.status === 409 ? L('Khung giờ này vừa hết chỗ.', 'That time has just filled up.') : L('Có thông tin chưa đúng.', 'Something is not right.'))
    }
  }

  let got = notes.length > 0
  if (!got) {
    const date = parseDate(t)
    if (date) {
      got = true
      if (date < todayVN()) notes.push(L('Ngày này đã qua rồi.', 'That day has already passed.'))
      else data.date = date
    }
    // Số điện thoại có thể chứa cụm giống giờ/số khách nên đọc trước rồi bỏ ra khỏi câu
    const phone = asked === 'phone' || /\b(sdt|dien thoai|phone)\b/.test(t) || /\b0\d{9}\b/.test(t) ? parsePhone(t) : null
    if (phone) {
      got = true
      data.phone = phone
    }
    const time = parseTime(phone ? t.replace(/\d{9,}/, '') : t)
    if (time) {
      got = true
      if (time.off) notes.push(L('Mình chỉ nhận đặt bàn các khung 18:00 đến 21:00, cách nhau 30 phút.', 'I can only book from 6:00 PM to 9:00 PM, every 30 minutes.'))
      else data.time = time.time
    }
    const g = parseGuests(t, asked === 'guests')
    if (g !== null) {
      got = true
      if (g < 1 || g > 10) notes.push(L(`Bàn trên 10 người vui lòng gọi ${INFO.phone} để được sắp xếp.`, `For more than 10 guests please call ${INFO.phone}.`))
      else data.guests = g
    }
    if (!got && asked === 'name' && raw.length >= 2 && !raw.includes('?')) {
      got = true
      data.name = raw.replace(/^(tôi là|mình là|tên là|tên tôi là|mình tên( là)?|tôi tên( là)?|my name is|i am|i'm|it's)\s+/i, '').slice(0, 80)
    }
  }
  if (user?.name && data.name === undefined && data.guests !== undefined) data.name = user.name

  // Khách hỏi chuyện khác giữa chừng: trả lời câu đó rồi nhắc lại ô đang chờ
  if (!got && !started) {
    const other = await answer({ raw, t, lang, state: { lang }, user, inBooking: true })
    if (other) {
      const nextAsk = asked === 'confirm' ? L('Bạn xác nhận đặt bàn chứ?', 'Shall I confirm the booking?') : ASK[asked][lang]
      return again({ ...other, reply: `${other.reply}\n\n${nextAsk}`, quick: asked === 'confirm' ? [L('Xác nhận', 'Confirm'), L('Huỷ', 'Cancel')] : other.quick })
    }
  }

  if (data.date && data.time && TIMES.includes(data.time)) {
    const left = await seatsLeft(data.date, data.time)
    if (left < (data.guests || 1)) {
      notes.push(L(`Lúc ${time24(data.time)} chỉ còn ${left} chỗ, bạn chọn giờ khác giúp mình nhé.`, `Only ${left} seats are left at ${data.time}, please pick another time.`))
      delete data.time
    }
  }

  const next = SLOTS.find((k) => data[k] === undefined)
  if (next) {
    const quick = {
      date: lang === 'vi' ? ['Tối nay', 'Ngày mai', 'Thứ bảy'] : ['Tonight', 'Tomorrow', 'Saturday'],
      time: lang === 'vi' ? ['18:00', '19:00', '20:00'] : ['6:00 PM', '7:00 PM', '8:00 PM'],
      guests: lang === 'vi' ? ['2 người', '4 người', '6 người'] : ['2 people', '4 people', '6 people'],
    }[next]
    const retry = !got && !started ? L('Mình chưa hiểu ý này. ', 'Sorry, I did not catch that. ') : ''
    return again({ reply: [...notes, retry + ASK[next][lang]].join('\n'), quick: [...(quick || []), L('Huỷ', 'Cancel')] })
  }
  return again({
    reply: L(
      `${notes.join('\n')}${notes.length ? '\n' : ''}Mình đọc lại nhé:\n• ${data.name}, ${data.phone}\n• ${fmtDate(data.date, lang)}, lúc ${time24(data.time)}\n• ${data.guests} người\nBạn xác nhận đặt bàn chứ?`,
      `${notes.join('\n')}${notes.length ? '\n' : ''}Let me read that back:\n• ${data.name}, ${data.phone}\n• ${fmtDate(data.date, lang)} at ${data.time}\n• ${data.guests} guest${data.guests > 1 ? 's' : ''}\nShall I confirm the booking?`
    ),
    quick: [L('Xác nhận', 'Confirm'), L('Huỷ', 'Cancel')],
  })
}

// ----- Các câu hỏi có câu trả lời dựng sẵn. Trả null nếu không nhận ra ý -----
async function answer({ raw, t, lang, state, user, inBooking }) {
  const L = (vi, en) => (lang === 'vi' ? vi : en)
  const out = (reply, extra = {}) => ({ reply, ...extra, state: { lang } })
  const re = (r) => r.test(t)

  // Tra đơn theo mã
  const code = /\bau[-\s]?([a-z0-9]{6})\b/.exec(t)
  if (code && ORDER_ID_RE.test(`AU-${code[1].toUpperCase()}`)) {
    const id = `AU-${code[1].toUpperCase()}`
    const o = await getOrder(id)
    if (!o) return out(L(`Mình không tìm thấy đơn ${id}. Bạn kiểm tra lại mã giúp mình nhé.`, `I could not find order ${id}. Please check the code.`))
    const stepVi = ['đã nhận đơn', 'bếp đang chuẩn bị', 'đang giao tới bạn', 'đã giao xong'][o.status]
    const unpaid = o.customer.pay === 'vnpay' && o.payment.status !== 'paid'
    return out(
      L(
        `Đơn ${id}: ${unpaid ? 'đang chờ thanh toán VNPay' : stepVi}. Tổng $${o.totals.total.toFixed(2)}, ${o.totals.count} món.`,
        `Order ${id}: ${unpaid ? 'waiting for VNPay payment' : STEPS[o.status].toLowerCase()}. Total $${o.totals.total.toFixed(2)}, ${o.totals.count} item(s).`
      ),
      { links: [{ to: `/orders/${id}`, label: L('Xem đơn trực tiếp', 'Follow it live') }] }
    )
  }
  if (re(/\b(theo doi don|don hang|kiem tra don|don cua (toi|minh)|track|my orders?|order status)\b/)) {
    return out(L('Bạn gửi mã đơn (dạng AU-XXXXXX) để mình xem trạng thái, hoặc mở trang đơn hàng.', 'Send me the order code (AU-XXXXXX) and I will check it, or open your orders page.'), {
      links: [{ to: '/orders', label: L('Đơn hàng của tôi', 'My orders') }],
    })
  }

  // Dị ứng / ăn kiêng: menu không có dữ liệu dị ứng nên không được khẳng định món nào an toàn
  if (re(/\b(di ung|allerg\w*|an chay|mon chay|thuan chay|vegetarian|vegan|gluten|halal|lactose)\b/)) {
    return out(
      L(
        `Thực đơn trên web chưa ghi đủ thành phần gây dị ứng và chế độ ăn, nên mình không dám khẳng định món nào phù hợp. Bạn gọi ${INFO.phone} để bếp tư vấn, hoặc ghi rõ yêu cầu ở ô ghi chú khi đặt món nhé.`,
        `Our online menu does not list allergens or diets in full, so I cannot promise a dish is suitable. Please call ${INFO.phone} to check with the kitchen, and add it to the order note.`
      )
    )
  }

  if (!inBooking && re(/\b(dat (mot |1 )?ban|dat cho|giu cho|giu ban|book|reserv\w*|table for)\b/) && !re(/\bhuy\b|\bcancel\b/)) {
    return booking({ raw, t, lang, state: {}, user, started: true })
  }
  if (re(/\b(huy|cancel)\b.*\b(ban|cho|table|booking|reservation)\b/)) {
    return out(
      L(`Nếu bạn đặt bàn khi đã đăng nhập, bạn huỷ được ở trang Đặt bàn, mục "My reservations". Nếu không, gọi ${INFO.phone} giúp mình.`, `If you were logged in when booking, you can cancel under "My reservations" on the Reserve page. Otherwise please call ${INFO.phone}.`),
      { links: [{ to: '/reservation', label: L('Trang đặt bàn', 'Reserve page') }] }
    )
  }

  const all = (await Dish.find({ available: true }).sort({ sort: 1, _id: 1 }).lean()).map(toDish)
  const dishes = all.filter((d) => !d.soldOut)
  const asked = findDishes(t, all)
  const found = asked.filter((d) => !d.soldOut)
  const label = (d) => (lang === 'vi' && viName(d) ? `${d.name} (${viName(d)})` : d.name)

  // Món khách nhắc tới đang tạm hết: nói rõ và gợi ý món cùng loại
  if (asked[0]?.soldOut) {
    const near = dishes.filter((d) => d.category === asked[0].category).slice(0, 3)
    return out(
      L(`Tiếc quá, ${label(asked[0])} hiện đang tạm hết.${near.length ? ' Bạn thử các món này nhé:' : ''}`, `Sorry, ${asked[0].name} is sold out right now.${near.length ? ' You might like these instead:' : ''}`),
      { dishes: near }
    )
  }

  // Thêm vào giỏ
  if (found.length && re(/\b(them|goi|lay|mua|dat|cho (toi|minh|em|anh)|add|order|buy|i want|i'll have|give me|get me)\b/) && !re(/\?|\b(khong|gia|bao nhieu|how much)\b/)) {
    // Chỉ thêm món khớp rõ nhất; số lượng đứng ngay trước tên món
    const top = found[0]
    const q = Math.min(Math.max(Number(/\b(\d{1,2})\b/.exec(t)?.[1]) || 1, 1), 20)
    return out(L(`Đã thêm ${q} × ${label(top)} vào giỏ, $${top.price} mỗi phần.`, `Added ${q} × ${top.name} to your cart, $${top.price} each.`), {
      actions: [{ type: 'add', id: top.id, qty: q }],
      dishes: found.slice(1, 3),
      links: [{ to: '/cart', label: L('Xem giỏ hàng', 'View cart') }],
      quick: [L('Gợi ý đồ uống', 'Suggest a drink'), L('Có mã giảm giá không?', 'Any promo code?')],
    })
  }

  const cat = CATEGORY_WORDS.find(([, , r]) => r.test(t))
  const budget = parseBudget(t, config.vnpay.usdToVnd)
  if (budget !== null) {
    const list = dishes.filter((d) => d.price <= budget && (!cat || d.category === cat[0])).sort((a, b) => b.price - a.price)
    const shown = Number.isInteger(budget) ? budget : budget.toFixed(1)
    return list.length
      ? out(L(`Có ${list.length} món từ $${shown} trở xuống, đây là vài món:`, `${list.length} dishes at $${shown} or less. A few of them:`), { dishes: list.slice(0, 5) })
      : out(L(`Tiếc là chưa có món nào từ $${shown} trở xuống.`, `Sorry, nothing on the menu is $${shown} or less.`))
  }

  const wantsPick = re(/\b(goi y|de xuat|tu van|nen (an|goi|chon|thu)|ngon|dac biet|noi bat|signature|recommend\w*|suggest\w*|best|popular|special)\b/)
  if (cat) {
    const list = dishes.filter((d) => d.category === cat[0])
    return out(L(`Đây là ${cat[1]} của nhà hàng:`, `Here are our ${cat[0].toLowerCase()}:`), { dishes: wantsPick ? [...list].sort((a, b) => b.signature - a.signature).slice(0, 3) : list.slice(0, 8) })
  }
  if (found.length === 1 || (found.length && !wantsPick)) {
    const d = found[0]
    return out(
      found.length === 1
        ? L(`${label(d)} có giá $${d.price}${d.signature ? ', là món đặc trưng của nhà hàng' : ''}. Bạn muốn thêm vào giỏ không?`, `${d.name} is $${d.price}. ${d.desc}.${d.signature ? ' It is one of our signatures.' : ''} Shall I add it?`)
        : L('Mình tìm thấy các món này:', 'I found these dishes:'),
      { dishes: found.slice(0, 4), quick: [L(`Thêm ${d.name}`, `Add ${d.name}`)] }
    )
  }
  if (wantsPick) {
    const list = dishes.filter((d) => d.signature)
    return out(L('Đây là các món đặc trưng của Aurelia, bạn thử bắt đầu từ đây nhé:', 'These are the Aurelia signatures, a good place to start:'), {
      dishes: (list.length ? list : dishes).slice(0, 5),
      quick: [L('Món dưới $20', 'Dishes under $20'), L('Xem tráng miệng', 'Show desserts')],
    })
  }
  if (re(/\b(menu|thuc don|co (nhung )?mon (gi|nao)|mon an|dishes|food)\b/)) {
    return out(L(`Thực đơn có ${dishes.length} món: khai vị, món chính, tráng miệng và đồ uống. Bạn muốn xem phần nào?`, `We have ${dishes.length} items: starters, mains, desserts and drinks. Which would you like to see?`), {
      quick: lang === 'vi' ? ['Khai vị', 'Món chính', 'Tráng miệng', 'Đồ uống'] : ['Starters', 'Mains', 'Desserts', 'Drinks'],
      links: [{ to: '/menu', label: L('Mở thực đơn', 'Open the menu') }],
    })
  }

  if (re(/\b(gio mo cua|mo cua|dong cua|may gio|opening|open|close|hours)\b/)) {
    return out(L(`Nhà hàng mở cửa mỗi ngày ${INFO.hoursVi}. Bàn đặt trước nhận từ 18:00 đến 21:00.`, `We are open daily ${INFO.hours}. Reservations are taken from 6:00 PM to 9:00 PM.`), { quick: [L('Đặt bàn', 'Book a table')] })
  }
  if (re(/\b(dia chi|o dau|cho nao|duong nao|address|where|location|directions?)\b/)) {
    return out(L(`Aurelia ở ${INFO.address}.`, `We are at ${INFO.address}.`), { links: [{ to: '/contact', label: L('Liên hệ', 'Contact') }] })
  }
  if (re(/\b(khuyen mai|giam gia|ma giam|uu dai|voucher|coupon|promo\w*|discount)\b/)) {
    const p = await Promo.findOne({ active: true }).lean()
    return p
      ? out(L(`Bạn nhập mã ${p._id} ở giỏ hàng để được giảm ${Math.round(p.rate * 100)}%.`, `Use code ${p._id} in the cart for ${Math.round(p.rate * 100)}% off.`), { links: [{ to: '/cart', label: L('Mở giỏ hàng', 'Open cart') }] })
      : out(L('Hiện chưa có mã giảm giá nào.', 'There is no active promo code right now.'))
  }
  if (re(/\b(thanh toan|tra tien|vnpay|tien mat|chuyen khoan|the tin dung|pay\w*|cash|card)\b/)) {
    return out(L('Bạn có thể trả tiền mặt khi nhận hàng hoặc trả qua VNPay (thẻ ATM, QR, ví điện tử).', 'You can pay cash on delivery or online with VNPay (ATM card, QR, e-wallet).'))
  }
  if (re(/\b(giao hang|giao tan|ship\w*|deliver\w*|phi)\b/)) {
    return out(L('Có, nhà hàng nhận giao tận nơi. Tổng đơn gồm tiền món và phí dịch vụ 5%, và bạn theo dõi đơn trực tiếp trên web được.', 'Yes, we deliver. Your total is the dishes plus a 5% service charge, and you can follow the order live on this site.'), {
      links: [{ to: '/menu', label: L('Đặt món', 'Order now') }],
    })
  }
  if (re(/\b(nhan vien|nguoi that|tong dai|hotline|so dien thoai|goi dien|lien he|su kien|khieu nai|staff|human|contact|phone|call|email|event)\b/)) {
    return out(L(`Bạn gọi ${INFO.phone}, viết tới ${INFO.email}, hoặc để lại lời nhắn ở trang Liên hệ, nhân viên sẽ trả lời.`, `Call ${INFO.phone}, write to ${INFO.email}, or leave a message on the Contact page and our staff will reply.`), {
      links: [{ to: '/contact', label: L('Để lại lời nhắn', 'Leave a message') }],
    })
  }
  if (re(/\b(cam on|thank\w*|thanks)\b/)) return out(L('Rất vui được giúp bạn!', 'My pleasure!'), { quick: inBooking ? undefined : quickMain[lang] })
  if (re(/^(xin chao|chao|hello|hi|hey|alo|good (morning|evening|afternoon))\b/)) {
    return out(L('Xin chào! Mình là trợ lý của Aurelia. Mình gợi ý món, thêm món vào giỏ, đặt bàn và tra đơn hàng giúp bạn được.', 'Hello! I am the Aurelia assistant. I can suggest dishes, add them to your cart, book a table and check an order.'), { quick: quickMain[lang] })
  }

  // Câu hỏi tự do: hỏi Claude nếu có khoá API
  if (inBooking) return null
  const ai = await askClaude({ raw, lang, dishes, history: state.history })
  if (ai) return out(ai.reply, { dishes: dishes.filter((d) => ai.dish_ids.includes(d.id)).slice(0, 5) })
  return null
}

export async function chat({ message, state, history, user }) {
  const raw = str(message).slice(0, 500)
  if (!raw) throw new HttpError(400, 'Please type a message')
  const s = state && typeof state === 'object' ? state : {}
  const t = norm(raw)
  const lang = detectLang(raw, t, s.lang)
  if (s.booking) return booking({ raw, t, lang, state: s, user })
  const r = await answer({ raw, t, lang, state: { history }, user })
  if (r) return r
  return {
    reply:
      lang === 'vi'
        ? `Mình chưa trả lời được câu này. Mình giúp được về món ăn, đặt bàn, đơn hàng và thông tin nhà hàng. Cần gấp bạn gọi ${INFO.phone} nhé.`
        : `I cannot answer that one yet. I can help with dishes, table bookings, orders and restaurant details. For anything else call ${INFO.phone}.`,
    quick: quickMain[lang],
    state: { lang },
  }
}
