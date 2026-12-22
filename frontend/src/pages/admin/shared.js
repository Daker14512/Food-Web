// Dùng chung cho các trang admin
export const chip = (active) =>
  `rounded-full px-3 py-1.5 text-xs transition ${
    active ? 'bg-gold text-[#1a1208]' : 'border border-line text-white/70 hover:border-gold hover:text-gold'
  }`

// Ngày hôm nay theo giờ Việt Nam, khớp với backend (todayVN)
export const todayVN = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())

export const fmtTime = (ms) =>
  new Date(ms).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

// "6:30 PM" -> số phút, để sắp xếp đặt bàn theo giờ
export const timeMinutes = (t) => {
  const m = /^(\d+):(\d+)\s*(AM|PM)$/i.exec(t || '')
  if (!m) return 0
  return ((Number(m[1]) % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0)) * 60 + Number(m[2])
}

export const fmtDate = (d) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' })

// 5000 g -> "5 kg". Kho lưu theo g, ml hoặc cái (pcs)
export const fmtQty = (n, unit) => {
  const f = (x) => x.toLocaleString('en-US', { maximumFractionDigits: 3 })
  if (unit === 'pcs' || n < 1000) return `${f(n)} ${unit}`
  return `${f(n / 1000)} ${unit === 'g' ? 'kg' : 'l'}`
}
