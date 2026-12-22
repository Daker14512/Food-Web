import * as THREE from 'three'

// Khung chung cho mọi cảnh 3D: renderer, co giãn theo khung chứa, chỉ vẽ khi đang nằm trong màn hình, dọn bộ nhớ.
// update(t, dt): t và dt tính bằng giây
export function createStage(el, { fov = 35, z = 7, onResize, update, onFirstFrame }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
  const canvas = renderer.domElement
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'
  el.appendChild(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 60)
  camera.position.z = z

  // Vị trí chuột -1..1, làm mượt dần để chuyển động không giật
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  const onMove = (e) => {
    const r = el.getBoundingClientRect()
    pointer.tx = THREE.MathUtils.clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1.2, 1.2)
    pointer.ty = THREE.MathUtils.clamp(-(((e.clientY - r.top) / r.height) * 2 - 1), -1.2, 1.2)
  }
  window.addEventListener('pointermove', onMove, { passive: true })

  const resize = () => {
    const w = el.clientWidth || 1
    const h = el.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    onResize?.(w, h, camera)
    camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(el)

  let raf = 0
  let last = 0
  let first = true
  const frame = (ms) => {
    raf = requestAnimationFrame(frame)
    // Tab vừa quay lại hoặc máy khựng: giới hạn dt để cảnh không nhảy
    const dt = Math.min((ms - (last || ms)) / 1000, 0.05)
    last = ms
    const k = 1 - Math.exp(-dt * 4)
    pointer.x += (pointer.tx - pointer.x) * k
    pointer.y += (pointer.ty - pointer.y) * k
    update(ms / 1000, dt)
    renderer.render(scene, camera)
    if (first) {
      first = false
      onFirstFrame?.()
    }
  }
  const io = new IntersectionObserver(([e]) => {
    cancelAnimationFrame(raf)
    raf = 0
    last = 0
    if (e.isIntersecting) raf = requestAnimationFrame(frame)
  })
  io.observe(el)

  const textures = new Set()
  const loader = new THREE.TextureLoader()
  const track = (tex) => {
    textures.add(tex)
    return tex
  }

  return {
    renderer,
    scene,
    camera,
    canvas,
    pointer,
    track,
    loadPhoto(url, onLoad) {
      const tex = track(loader.load(url, onLoad))
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
      return tex
    },
    loadData: (url) => track(loader.load(url)),
    dispose() {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      scene.traverse((o) => {
        o.geometry?.dispose()
        for (const m of [].concat(o.material || [])) m.dispose()
      })
      textures.forEach((t) => t.dispose())
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}

// Kéo ngang bằng chuột hoặc ngón tay; vuốt dọc vẫn cuộn trang. Bấm mà không kéo thì gọi onClick
export function dragX(canvas, { onStart, onDrag, onEnd, onClick }) {
  canvas.style.touchAction = 'pan-y'
  canvas.style.cursor = 'grab'
  let id = null
  let x = 0
  let moved = 0
  const down = (e) => {
    if (e.button) return
    id = e.pointerId
    x = e.clientX
    moved = 0
    canvas.setPointerCapture(id)
    canvas.style.cursor = 'grabbing'
    onStart?.()
  }
  const move = (e) => {
    if (e.pointerId !== id) return
    const dx = e.clientX - x
    x = e.clientX
    moved += Math.abs(dx)
    onDrag(dx)
  }
  const up = (e) => {
    if (e.pointerId !== id) return
    id = null
    canvas.style.cursor = 'grab'
    onEnd?.()
    if (e.type === 'pointerup' && moved < 6) onClick?.(e)
  }
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
}
