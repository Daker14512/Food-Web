import * as THREE from 'three'
import { createStage, dragX } from './stage'
import { fadeIn, photoMaterial } from './photo'

const RADIUS = 7
const COLS = 16
const W = 2.35
const H = 2.95

// Bức tường ảnh cong bao quanh người xem: kéo để xoay, cuộn trang cũng làm tường trôi, chỉ vào ảnh thì món nổi lên.
export default function wallScene(el, { dishes, onOpen, onHover, onFirstFrame }) {
  let angle = 0
  let velocity = 0
  let dragging = false
  let hovered = null
  let inside = false
  let scrollY = window.scrollY

  const stage = createStage(el, {
    fov: 54,
    z: 0,
    onFirstFrame,
    onResize(w, h, cam) {
      cam.fov = w / h < 1 ? 72 : 62
    },
    update,
  })
  const { scene, camera, canvas, pointer } = stage
  const wall = new THREE.Group()
  scene.add(wall)

  // Hai hàng so le nhau; mỗi món dùng chung một vật liệu gốc nên ảnh chỉ tải một lần
  const geo = new THREE.PlaneGeometry(W, H, 40, 48)
  const source = dishes.map((d) => photoMaterial(stage, d, { relief: 0.3, round: 0.05, aspect: W / H }))
  const panels = []
  for (let row = 0; row < 2; row++) {
    for (let c = 0; c < COLS; c++) {
      const k = (c + row * 7) % dishes.length
      const mat = source[k].clone()
      // clone() sao chép cả texture; trỏ lại về bản gốc để dùng chung
      mat.uniforms.uMap.value = source[k].uniforms.uMap.value
      mat.uniforms.uDepth.value = source[k].uniforms.uDepth.value
      mat.uniforms.uCrop = source[k].uniforms.uCrop
      mat.uniforms.uReady = source[k].uniforms.uReady
      const a = ((c + row * 0.5) / COLS) * Math.PI * 2
      const m = new THREE.Mesh(geo, mat)
      m.position.set(Math.sin(a) * RADIUS, (row ? -1 : 1) * (H / 2 + 0.11), -Math.cos(a) * RADIUS)
      m.rotation.y = -a
      m.userData = { dish: dishes[k], lift: 0, home: m.position.clone() }
      wall.add(m)
      panels.push(m)
    }
  }

  const ray = new THREE.Raycaster()
  const mouse = new THREE.Vector2()
  const pick = (e) => {
    const r = canvas.getBoundingClientRect()
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(mouse, camera)
    return ray.intersectObjects(panels)[0]?.object || null
  }
  const hover = (m) => {
    if (m === hovered) return
    hovered = m
    onHover?.(m?.userData.dish || null)
  }
  canvas.addEventListener('pointermove', (e) => {
    inside = e.pointerType === 'mouse'
    if (inside && !dragging) hover(pick(e))
  })
  canvas.addEventListener('pointerleave', () => {
    inside = false
    hover(null)
  })
  dragX(canvas, {
    onStart: () => (dragging = true),
    onDrag(dx) {
      const d = (dx / el.clientWidth) * 1.5
      angle += d
      velocity = d * 60
    },
    onEnd: () => (dragging = false),
    onClick(e) {
      const m = pick(e)
      if (m) onOpen?.(m.userData.dish)
    },
  })

  function update(t, dt) {
    const y = window.scrollY
    if (!dragging) {
      velocity += (y - scrollY) * 0.0022
      // Trôi chậm khi không ai chạm vào, dừng khi đang chỉ vào một món
      const rest = inside && hovered ? 0 : -0.035
      velocity += (rest - velocity) * (1 - Math.exp(-dt * 2.4))
      angle += velocity * dt
    }
    scrollY = y
    wall.rotation.y = angle
    camera.rotation.set(pointer.y * 0.02, -pointer.x * 0.08, velocity * -0.02)

    const bend = THREE.MathUtils.clamp(Math.abs(velocity) * 0.12, 0, 0.22) + 0.04
    const k = 1 - Math.exp(-dt * 7)
    for (const m of panels) {
      const u = m.material.uniforms
      const on = m === hovered ? 1 : 0
      m.userData.lift += (on - m.userData.lift) * k
      const f = m.userData.lift
      m.position.copy(m.userData.home).multiplyScalar(1)
      m.position.x *= 1 - f * 0.13
      m.position.z *= 1 - f * 0.13
      u.uRelief.value = 0.3 + f * 0.45
      u.uBend.value = -bend * (1 - f)
      // Tối dần về hai bên để mắt dồn vào giữa
      const facing = Math.cos(m.rotation.y + angle)
      u.uLight.value = (hovered ? 0.55 : 0.8) * THREE.MathUtils.smoothstep(facing, 0.45, 0.95) + f * 0.6 + 0.1
      u.uLamp.value.set(pointer.x * 0.6, pointer.y * 0.5)
      m.visible = facing > 0.3
      m.renderOrder = f > 0.05 ? 2 : 0
    }
    source.forEach((m) => fadeIn(m, dt))
  }

  return {
    dispose() {
      source.forEach((m) => m.dispose())
      stage.dispose()
    },
  }
}
