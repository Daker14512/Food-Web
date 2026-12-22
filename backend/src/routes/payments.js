import { Router } from 'express'
import crypto from 'node:crypto'
import { config } from '../config.js'
import { Order } from '../models.js'
import { HttpError } from '../util.js'
import { ORDER_ID_RE, setPayment } from './orders.js'

// ----- VNPay (API 2.1.0) -----
// Có VNPAY_TMN_CODE + VNPAY_HASH_SECRET: chuyển khách sang cổng VNPay sandbox thật.
// Không có: dùng "cổng giả lập" ngay trên server này (trang /api/payments/mock) để demo trọn luồng.
// Cả hai cùng đi qua một hàm kiểm tra chữ ký nên logic xử lý kết quả giống hệt nhau.
const MOCK_SECRET = crypto.randomBytes(32).toString('hex')
const secret = () => (config.vnpay.mock ? MOCK_SECRET : config.vnpay.hashSecret)

// Chuỗi ký theo mẫu code Node.js của VNPay: sắp xếp key, encode, khoảng trắng thành '+'
const enc = (v) => encodeURIComponent(v).replace(/%20/g, '+')
export function signParams(params, key = secret()) {
  const data = Object.keys(params)
    .sort()
    .map((k) => `${enc(k)}=${enc(params[k])}`)
    .join('&')
  return { data, hash: crypto.createHmac('sha512', key).update(Buffer.from(data, 'utf-8')).digest('hex') }
}

export function verifyParams(query, key = secret()) {
  const params = {}
  for (const [k, v] of Object.entries(query)) {
    if (k.startsWith('vnp_') && k !== 'vnp_SecureHash' && k !== 'vnp_SecureHashType') params[k] = String(v)
  }
  const got = String(query.vnp_SecureHash || '').toLowerCase()
  const { hash } = signParams(params, key)
  return got.length === hash.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(hash))
}

// yyyyMMddHHmmss theo giờ Việt Nam (VNPay yêu cầu GMT+7)
function vnTime(d) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value])
  )
  return `${p.year}${p.month}${p.day}${p.hour}${p.minute}${p.second}`
}

// Gốc URL của web: APP_URL, hoặc host trình duyệt đang dùng (qua Vite proxy vẫn giữ localhost:5173)
const origin = (req) => config.appUrl || `${req.protocol}://${req.get('host')}`

export const toVnd = (usd) => Math.round(usd * config.vnpay.usdToVnd)

const r = Router()

// Tạo link thanh toán cho một đơn VNPay chưa trả. Trả { url, mock }
r.post('/vnpay/:id', async (req, res) => {
  const id = req.params.id.toUpperCase()
  const o = ORDER_ID_RE.test(id) ? await Order.findById(id).lean() : null
  if (!o) throw new HttpError(404, 'Order not found')
  if (o.customer.pay !== 'vnpay') throw new HttpError(400, 'This order is cash on delivery')
  if (o.payment?.status === 'paid') throw new HttpError(409, 'This order is already paid')

  const amountVnd = toVnd(o.totals.total)
  // Mỗi lần bấm thanh toán là một giao dịch mới (VNPay không cho trùng mã trong ngày)
  const txnRef = `${id.replace('-', '')}${Date.now().toString().slice(-8)}`
  await setPayment(id, { status: 'pending', amountVnd, txnRef })

  const now = new Date()
  const params = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: config.vnpay.tmnCode || 'MOCK',
    vnp_Amount: String(amountVnd * 100), // VNPay tính theo đơn vị x100
    vnp_CurrCode: 'VND',
    vnp_TxnRef: txnRef,
    vnp_OrderInfo: `Thanh toan don hang ${id}`,
    vnp_OrderType: 'other',
    vnp_Locale: req.body?.locale === 'en' ? 'en' : 'vn',
    vnp_ReturnUrl: `${origin(req)}/api/payments/vnpay/return`,
    vnp_IpAddr: (req.ip || '127.0.0.1').replace(/^::ffff:/, '').replace(/^::1$/, '127.0.0.1'),
    vnp_CreateDate: vnTime(now),
    vnp_ExpireDate: vnTime(new Date(now.getTime() + 15 * 60000)),
  }
  const { data, hash } = signParams(params)
  const base = config.vnpay.mock ? `${origin(req)}/api/payments/mock` : config.vnpay.url
  res.json({ url: `${base}?${data}&vnp_SecureHash=${hash}`, mock: config.vnpay.mock, amountVnd })
})

// Ghi kết quả giao dịch vào đơn. Trả mã theo chuẩn IPN của VNPay
async function applyResult(q) {
  if (!verifyParams(q)) return { RspCode: '97', Message: 'Invalid signature' }
  const o = await Order.findOne({ 'payment.txnRef': String(q.vnp_TxnRef) }).lean()
  if (!o) return { RspCode: '01', Message: 'Order not found' }
  if (Number(q.vnp_Amount) !== o.payment.amountVnd * 100) return { RspCode: '04', Message: 'Invalid amount', order: o }
  if (o.payment.status === 'paid') return { RspCode: '02', Message: 'Order already confirmed', order: o }
  const ok = q.vnp_ResponseCode === '00' && q.vnp_TransactionStatus === '00'
  await setPayment(o._id, {
    status: ok ? 'paid' : 'failed',
    ...(ok && { paidAt: new Date() }),
    txnNo: String(q.vnp_TransactionNo || ''),
    bankCode: String(q.vnp_BankCode || ''),
  })
  return { RspCode: '00', Message: 'Confirm Success', order: o, ok }
}

// IPN: VNPay gọi thẳng vào server (cần URL public, cấu hình trong trang merchant VNPay)
r.get('/vnpay/ipn', async (req, res) => {
  const { RspCode, Message } = await applyResult(req.query)
  res.json({ RspCode, Message })
})

// Trình duyệt quay về sau khi thanh toán. GIẢ ĐỊNH: khi chạy localhost (VNPay không gọi IPN được)
// thì cập nhật đơn ngay tại đây; chữ ký vẫn được kiểm tra nên không giả mạo được.
r.get('/vnpay/return', async (req, res) => {
  const result = await applyResult(req.query)
  const id = result.order?._id
  if (!id) return res.redirect(`${origin(req)}/orders?payment=error`)
  const paid = result.ok || result.RspCode === '02'
  res.redirect(`${origin(req)}/orders/${id}?payment=${paid ? 'success' : 'failed'}`)
})

// ----- Cổng giả lập (chỉ khi chưa cấu hình VNPay) -----
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
r.get('/mock', (req, res) => {
  if (!config.vnpay.mock) throw new HttpError(404, 'Not found')
  if (!verifyParams(req.query)) throw new HttpError(400, 'Invalid signature')
  const q = req.query
  const back = (code) => {
    const p = {
      vnp_TmnCode: 'MOCK',
      vnp_Amount: q.vnp_Amount,
      vnp_TxnRef: q.vnp_TxnRef,
      vnp_OrderInfo: q.vnp_OrderInfo,
      vnp_ResponseCode: code,
      vnp_TransactionStatus: code,
      vnp_TransactionNo: String(Date.now()).slice(-8),
      vnp_BankCode: 'NCB',
      vnp_PayDate: vnTime(new Date()),
    }
    const { data, hash } = signParams(p)
    return `${q.vnp_ReturnUrl}?${data}&vnp_SecureHash=${hash}`
  }
  const amount = (Number(q.vnp_Amount) / 100).toLocaleString('vi-VN')
  res.type('html').send(`<!doctype html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>VNPay (giả lập)</title>
<style>body{font-family:system-ui,sans-serif;background:#f3f5f9;margin:0;display:grid;place-items:center;min-height:100vh}
.c{background:#fff;border-radius:14px;padding:32px;max-width:420px;box-shadow:0 8px 30px #0001}
.w{background:#fff4d6;color:#7a5600;padding:10px 12px;border-radius:8px;font-size:13px}
h1{color:#005baa;margin:0 0 4px}b{font-size:28px}a{display:block;text-align:center;padding:12px;border-radius:8px;margin-top:12px;text-decoration:none;font-weight:600}
.ok{background:#005baa;color:#fff}.no{border:1px solid #ccc;color:#333}</style></head><body><div class="c">
<h1>VNPAY</h1><p class="w">Cổng thanh toán GIẢ LẬP để demo. Chưa cấu hình VNPAY_TMN_CODE / VNPAY_HASH_SECRET nên không có tiền thật nào được trừ.</p>
<p>${esc(q.vnp_OrderInfo || '')}</p><p>Số tiền<br><b>${esc(amount)} ₫</b></p>
<a class="ok" href="${esc(back('00'))}">Thanh toán thành công</a>
<a class="no" href="${esc(back('24'))}">Huỷ giao dịch</a></div></body></html>`)
})

export default r
