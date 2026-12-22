// Phần chuyển động của quyển menu. React chỉ vẽ nội dung các trang, file này lo lật trang.
//
// Tờ giấy cong được dựng bằng cách cắt trang thành nhiều dải dọc hẹp, mỗi dải nghiêng một góc
// hơi khác dải bên cạnh, nối lại thành một mặt cong liền. Các dải là bản sao của trang và chỉ
// tồn tại trong lúc lật; khi nằm yên thì trang thật hiện ra nên nút và link bấm bình thường.
//
// Quy ước: tờ i có mặt trước là trang 2i (nửa phải), mặt sau là trang 2i+1 (nửa trái).
// p = 0 là nằm bên phải, p = 1 là đã lật hẳn sang trái. Tờ đầu và tờ cuối là bìa cứng.

export const PAGE_W = 450
export const PAGE_H = 560
export const LIP = 8 // bìa cứng nhô ra ngoài mép giấy
const MARGIN = 44 // chừa chỗ cho trang giấy khi nhấc lên gần mắt
const STRIPS = 16
const NARROW = 640 // hẹp hơn mức này thì xem từng trang một
const PEEL = 0.055
const CORNER = 70

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const out = (t) => 1 - (1 - t) ** 3

// Góc của tờ giấy tại vị trí s (0 = gáy, 1 = mép ngoài).
// Nửa đầu mép ngoài được kéo đi trước, nửa sau nó buông xuống sau cùng; lật nhanh thì bị gió giữ lại
function angleAt(p, s, speed) {
  const bend = 1.25 * Math.sin(2 * Math.PI * p) - clamp(speed * 0.4, -0.8, 0.8) * Math.sin(Math.PI * p)
  return clamp(p * Math.PI + bend * (s ** 1.5 - 0.4), 0, Math.PI)
}

export class BookEngine {
  constructor({ root, stage, fly, shadows, edges, grounds }, { onGo, onStep }) {
    Object.assign(this, { root, stage, fly, shadows, edges, grounds, onGo, onStep })
    this.sides = []
    this.p = []
    this.speed = []
    this.tween = []
    this.flights = new Map()
    this.n = 0
    this.focus = 1
    this.cam = 1
    this.drag = null
    this.peel = null
    this.press = null
    this.raf = 0
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    this.tick = this.tick.bind(this)

    this.abort = new AbortController()
    const on = (type, fn) => root.addEventListener(type, fn, { signal: this.abort.signal })
    on('pointerdown', (e) => this.down(e))
    on('pointermove', (e) => this.move(e))
    on('pointerup', (e) => this.up(e))
    on('pointercancel', (e) => this.up(e, true))
    on('pointerleave', () => this.setPeel(null))
    on('dragstart', (e) => e.preventDefault())
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(root)
    this.resize()
  }

  destroy() {
    this.abort.abort()
    this.ro.disconnect()
    cancelAnimationFrame(this.raf)
    this.fly.replaceChildren()
    this.flights.clear()
  }

  resize() {
    const w = this.root.clientWidth
    if (!w) return
    this.width = w
    this.narrow = w < NARROW
    this.scale = this.narrow ? w / (PAGE_W + 2 * LIP + 6) : Math.min(1, w / (2 * PAGE_W + 50))
    this.root.style.height = `${(PAGE_H + 2 * MARGIN) * this.scale}px`
    this.draw()
  }

  // Gọi khi số trang thay đổi (menu vừa tải xong, admin thêm món)
  setSides(sides) {
    this.fly.replaceChildren()
    this.flights.clear()
    this.drag = this.peel = this.press = null
    this.sides = sides
    this.leaves = sides.length / 2
    this.p = Array.from({ length: this.leaves }, (_, i) => (i < this.n ? 1 : 0))
    this.speed = this.p.map(() => 0)
    this.tween = this.p.map(() => null)
    this.cam = this.camTarget()
    this.draw()
  }

  isBoard(i) {
    return i === 0 || i === this.leaves - 1
  }

  goTo(n, focus) {
    const forward = n > this.n
    this.n = n
    this.focus = focus
    this.peel = null
    // Đổi ý giữa chừng: huỷ cả những tờ đang chờ đến lượt lật
    this.tween.fill(null)
    const todo = this.p.map((_, i) => i).filter((i) => this.p[i] !== (i < n ? 1 : 0) && this.drag?.i !== i)
    if (!forward) todo.reverse()
    if (this.reduced.matches) {
      todo.forEach((i) => {
        this.p[i] = i < n ? 1 : 0
        this.land(i)
      })
      this.cam = this.camTarget()
      this.draw()
      return
    }
    let wait = 0
    todo.forEach((i) => {
      this.animate(i, i < n ? 1 : 0, wait)
      wait += this.isBoard(i) ? 240 : 130
    })
    this.wake()
  }

  animate(i, to, wait = 0) {
    const from = this.p[i]
    const resting = from === 0 || from === 1
    this.tween[i] = {
      from,
      to,
      t0: performance.now() + wait,
      dur: 420 + 780 * Math.abs(to - from),
      ease: resting ? inOut : out,
    }
    this.wake()
  }

  wake() {
    if (this.raf) return
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }

  tick() {
    this.raf = 0
    const now = performance.now()
    const dt = clamp((now - this.last) / 1000, 0.001, 0.05)
    this.last = now
    let busy = false

    for (let i = 0; i < this.leaves; i++) {
      const before = this.p[i]
      const tw = this.tween[i]
      if (this.drag?.i === i || this.peel === i) {
        const goal = this.drag?.i === i ? this.drag.goal : i < this.n ? 1 - PEEL : PEEL
        this.p[i] += (goal - this.p[i]) * (1 - Math.exp(-dt * (this.drag ? 22 : 9)))
        busy = true
      } else if (tw) {
        const t = clamp((now - tw.t0) / tw.dur, 0, 1)
        this.p[i] = t === 1 ? tw.to : tw.from + (tw.to - tw.from) * tw.ease(t)
        if (t === 1) this.tween[i] = null
        busy = true
      }
      this.speed[i] += ((this.p[i] - before) / dt - this.speed[i]) * Math.min(1, dt * 14)
      if (this.p[i] === 0 || this.p[i] === 1) {
        this.speed[i] = 0
        this.land(i)
      } else this.lift(i)
    }

    const target = this.camTarget()
    this.cam += (target - this.cam) * (1 - Math.exp(-dt * 7))
    if (Math.abs(target - this.cam) < 0.002) this.cam = target
    else busy = true

    this.draw()
    if (busy) this.wake()
  }

  // Màn hình hẹp: khung nhìn đứng ở trang trái (-1) hay trang phải (1)
  camTarget() {
    if (this.n === 0) return 1
    if (this.n === this.leaves) return -1
    return this.focus
  }

  lift(i) {
    if (this.flights.has(i)) return
    const board = this.isBoard(i)
    const count = board ? 1 : STRIPS
    const W = PAGE_W + (board ? LIP : 0)
    const H = PAGE_H + (board ? 2 * LIP : 0)
    const w = W / count
    const strips = []
    const frag = document.createDocumentFragment()
    for (let j = 0; j < count; j++) {
      // Chồng nhau nửa pixel để không hở khe giữa hai dải
      const width = j < count - 1 ? w + 0.6 : w
      const make = (source, left) => {
        const el = document.createElement('div')
        el.style.cssText = `position:absolute;left:0;top:${board ? -LIP : 0}px;width:${width}px;height:${H}px;overflow:hidden;transform-origin:0 50%;backface-visibility:hidden;-webkit-backface-visibility:hidden`
        const page = source.cloneNode(true)
        page.removeAttribute('data-side')
        page.querySelectorAll('img').forEach((img) => {
          img.loading = 'eager'
          img.decoding = 'sync'
        })
        page.style.cssText += `;left:${left}px;top:0;transform:none;visibility:visible`
        const shade = document.createElement('div')
        shade.style.cssText = 'position:absolute;inset:0'
        el.append(page, shade)
        frag.append(el)
        return { el, shade }
      }
      strips.push({
        front: make(this.sides[2 * i], -j * w),
        back: make(this.sides[2 * i + 1], -(W - j * w - width)),
        width,
      })
    }
    this.fly.append(frag)
    this.flights.set(i, { strips, w })
  }

  land(i) {
    const flight = this.flights.get(i)
    if (!flight) return
    flight.strips.forEach(({ front, back }) => {
      front.el.remove()
      back.el.remove()
    })
    this.flights.delete(i)
  }

  draw() {
    const L = this.leaves
    if (!L || !this.width) return
    const reach = [0, 0] // bóng đổ xuống trang trái, trang phải
    const lift = [0, 0]
    let above = null

    for (let i = 0; i < L; i++) {
      const flight = this.flights.get(i)
      if (!flight) {
        above = null
        continue
      }
      const count = flight.strips.length
      const p = this.p[i]
      const angles = flight.strips.map((_, j) => {
        const s = (j + 0.5) / count
        let a = count === 1 ? p * Math.PI : angleAt(p, s, this.speed[i])
        // Tờ sau không được xuyên qua tờ đang lật ngay phía trước nó
        if (above) a = Math.min(a, above[Math.floor(s * above.length)])
        return a
      })
      above = angles
      let x = 0
      let z = 1 + (1 - p) * (L - i) * 0.5 + p * i * 0.5
      flight.strips.forEach((strip, j) => {
        const a = angles[j]
        const before = j ? (angles[j - 1] + a) / 2 : a
        const after = j < count - 1 ? (angles[j + 1] + a) / 2 : a
        const place = `translate3d(${x.toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${(-a).toFixed(4)}rad)`
        strip.front.el.style.transform = place
        strip.back.el.style.transform = `${place} translateX(${strip.width}px) rotateY(180deg)`
        strip.front.shade.style.background = `linear-gradient(90deg,${light(before, 1)},${light(after, 1)})`
        strip.back.shade.style.background = `linear-gradient(90deg,${light(after, -1)},${light(before, -1)})`
        x += Math.cos(a) * flight.w
        z += Math.sin(a) * flight.w
        const side = x > 0 ? 1 : 0
        reach[side] = Math.max(reach[side], Math.abs(x) + z * (side ? 0.3 : 0.08))
        lift[side] = Math.max(lift[side], z)
      })
    }

    this.shadows.forEach((el, side) => {
      el.style.transform = `translateZ(.4px) scaleX(${clamp((reach[side] * 1.1) / PAGE_W, 0, 1.02).toFixed(3)})`
      el.style.opacity = clamp(lift[side] / 130, 0, 1) * clamp(1.25 - lift[side] / 600, 0.4, 1)
    })

    // Chỉ hiện trang trên cùng của mỗi bên, cộng với bìa nằm dưới
    let left = -1
    let right = -1
    for (let i = 0; i < L; i++) {
      if (this.flights.has(i)) continue
      if (this.p[i] === 1) left = i
      else if (right < 0) right = i
    }
    this.sides.forEach((el, k) => {
      const i = k >> 1
      const back = k % 2 === 1
      const still = !this.flights.has(i) && (this.p[i] === 1) === back
      const top = still && i === (back ? left : right)
      el.style.visibility = top || (still && this.isBoard(i)) ? 'visible' : 'hidden'
      // Trình duyệt dò cú bấm theo thứ tự HTML chứ không theo chiều sâu 3D, nên bìa nằm dưới có thể
      // chặn mất nút của trang trên
      el.style.pointerEvents = top ? '' : 'none'
    })

    const paper = [0, 0]
    for (let i = 1; i < L - 1; i++) {
      if (!this.flights.has(i)) paper[this.p[i] === 1 ? 0 : 1]++
    }
    this.edges.forEach((el, side) => {
      el.style.transform = `translateZ(-.4px) scaleX(${Math.min(1, paper[side] / 4)})`
    })
    this.grounds[0].style.opacity = clamp(this.p[0] * 3 - 2, 0, 1)
    this.grounds[1].style.opacity = clamp(1 - this.p[L - 1] * 3, 0, 1)

    // Sách đóng thì bìa nằm giữa màn hình, mở ra thì gáy nằm giữa
    const closed = this.p[L - 1] - (1 - this.p[0])
    this.shift = (this.narrow ? -this.cam : closed) * (PAGE_W / 2)
    const s = this.scale
    this.stage.style.transform = `translate(${this.width / 2 + (this.shift - PAGE_W) * s}px,${MARGIN * s}px) scale(${s})`
  }

  // ----- Chuột và cảm ứng -----

  // Toạ độ trong sách: x tính từ gáy, y từ mép trên
  point(e) {
    const box = this.root.getBoundingClientRect()
    return {
      x: (e.clientX - box.left - this.width / 2) / this.scale - this.shift,
      y: (e.clientY - box.top) / this.scale - MARGIN,
    }
  }

  inside({ x, y }) {
    if (y < -LIP || y > PAGE_H + LIP || Math.abs(x) > PAGE_W + LIP) return false
    return x > 0 ? this.n < this.leaves : this.n > 0
  }

  down(e) {
    if (e.button || !e.isPrimary) return
    const at = this.point(e)
    if (!this.inside(at)) return
    this.press = { id: e.pointerId, cx: e.clientX, cy: e.clientY, at, control: !!e.target.closest('a,button') }
  }

  move(e) {
    const press = this.press
    if (press?.id === e.pointerId) {
      const dx = e.clientX - press.cx
      if (!this.drag && !press.pan && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - press.cy)) {
        this.startDrag(press, dx, e.pointerId)
      }
      if (this.drag) {
        this.drag.goal = this.solve(this.drag.i, clamp(this.edgeUnder(e, press, dx), -PAGE_W, PAGE_W))
        this.wake()
      }
      return
    }
    if (e.pointerType !== 'mouse' || this.narrow || this.reduced.matches) return
    // Đưa chuột vào góc trang: góc giấy hơi nhấc lên mời lật
    const at = this.point(e)
    const corner = Math.abs(at.x) > PAGE_W - CORNER && (at.y > PAGE_H - CORNER || at.y < CORNER)
    this.setPeel(this.inside(at) && corner ? (at.x > 0 ? this.n : this.n - 1) : null)
  }

  startDrag(press, dx, id) {
    const right = press.at.x > 0
    this.root.setPointerCapture(id)
    if (right !== dx < 0) {
      // Vuốt ngược hướng lật: màn hình hẹp thì chuyển sang trang bên cạnh
      press.pan = true
      if (this.narrow) this.onStep(dx < 0 ? 1 : -1)
      return
    }
    const i = right ? this.n : this.n - 1
    this.peel = null
    this.tween[i] = null
    // Điểm đang giữ đi theo tay; giữ sát gáy thì coi như giữ cách gáy một đoạn để không lật quá nhạy
    const grab = right ? Math.max(press.at.x, 140) : Math.max(-press.at.x, 140)
    this.drag = { i, grab, goal: this.p[i] }
    this.root.style.cursor = 'grabbing'
    this.wake()
  }

  // Hoành độ mép ngoài của tờ đang kéo
  edgeUnder(e, press, dx) {
    // Màn hình hẹp chỉ thấy một trang, ngón tay không qua được gáy: vuốt 3/4 màn hình là lật trọn tờ
    if (this.narrow) return (press.at.x > 0 ? PAGE_W : -PAGE_W) + (dx / (this.width * 0.75)) * 2 * PAGE_W
    return (this.point(e).x / this.drag.grab) * PAGE_W
  }

  // Tìm p để mép ngoài của tờ giấy nằm đúng hoành độ x
  solve(i, x) {
    const count = this.isBoard(i) ? 1 : STRIPS
    let lo = 0
    let hi = 1
    for (let k = 0; k < 18; k++) {
      const mid = (lo + hi) / 2
      let edge = 0
      for (let j = 0; j < count; j++) {
        edge += (Math.cos(count === 1 ? mid * Math.PI : angleAt(mid, (j + 0.5) / count, 0)) * PAGE_W) / count
      }
      if (edge > x) lo = mid
      else hi = mid
    }
    return (lo + hi) / 2
  }

  up(e, cancelled) {
    const press = this.press
    if (press?.id !== e.pointerId) return
    this.press = null
    const drag = this.drag
    if (drag) {
      this.drag = null
      this.root.style.cursor = ''
      const { i } = drag
      const wasLeft = i < this.n
      const speed = this.speed[i]
      const toLeft = cancelled ? wasLeft : Math.abs(speed) > 0.6 ? speed > 0 : this.p[i] > (wasLeft ? 0.6 : 0.4)
      if (toLeft === wasLeft) this.animate(i, toLeft ? 1 : 0)
      else this.onGo(toLeft ? i + 1 : i, toLeft ? -1 : 1)
      return
    }
    if (cancelled || press.pan || press.control) return
    if (Math.hypot(e.clientX - press.cx, e.clientY - press.cy) > 6) return
    const forward = this.narrow ? e.clientX - this.root.getBoundingClientRect().left > this.width / 2 : press.at.x > 0
    this.onStep(forward ? 1 : -1)
  }

  setPeel(i) {
    if (this.peel === i || this.drag) return
    // Tờ đang tự lật thì để nó lật xong
    if (i !== null && this.flights.size && !this.flights.has(i)) return
    if (i !== null && this.tween[i]) return
    const old = this.peel
    this.peel = i
    if (old !== null) this.animate(old, old < this.n ? 1 : 0)
    this.wake()
  }
}

// Đèn chiếu hơi chếch từ bên trái: mặt giấy càng quay đi càng tối.
// Giấy nằm phẳng thì trong suốt, nên lúc đổi giữa trang thật và bản sao không bị nháy
function light(angle, face) {
  const lit = face * (0.33 * Math.sin(angle) + 0.94 * Math.cos(angle))
  const flat = 0.94
  if (lit > flat) return `rgba(255,250,235,${((lit - flat) * 2.5).toFixed(3)})`
  return `rgba(30,18,6,${(clamp((flat - lit) / flat, 0, 1) * 0.5).toFixed(3)})`
}
