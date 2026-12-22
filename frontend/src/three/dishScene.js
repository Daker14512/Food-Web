import * as THREE from 'three'
import { createStage, dragX } from './stage'
import { fadeIn, photoMaterial } from './photo'

// Xem một món dạng phù điêu 3D: nghiêng theo chuột, kéo để xoay
export default function dishScene(el, { dish, onFirstFrame }) {
  let spin = 0
  let velocity = 0
  let dragging = false
  let intro = 0
  const stage = createStage(el, {
    fov: 30,
    z: 5.6,
    onFirstFrame,
    onResize(w, h, cam) {
      cam.position.z = 5.6 * Math.max(1, h / w)
    },
    update,
  })
  const { scene, canvas, pointer } = stage
  const mat = photoMaterial(stage, dish, { relief: 0.75, round: 0.05 })
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5, 150, 150), mat)
  scene.add(photo)

  dragX(canvas, {
    onStart: () => (dragging = true),
    onDrag(dx) {
      spin = THREE.MathUtils.clamp(spin + (dx / el.clientWidth) * 2, -0.75, 0.75)
      velocity = 0
    },
    onEnd: () => (dragging = false),
  })

  function update(t, dt) {
    if (mat.userData.loaded) intro += (1 - intro) * (1 - Math.exp(-dt * 2))
    // Thả tay thì lò xo kéo về giữa
    if (!dragging) {
      velocity += (-spin * 26 - velocity * 5) * dt
      spin += velocity * dt
    }
    photo.rotation.y = spin + pointer.x * 0.32 + Math.sin(t * 0.6) * 0.06 + (1 - intro) * -0.8
    photo.rotation.x = -pointer.y * 0.24 + Math.cos(t * 0.5) * 0.04
    mat.uniforms.uRelief.value = 0.75 * intro
    mat.uniforms.uLamp.value.set(pointer.x * 0.8 + spin, pointer.y * 0.7)
    fadeIn(mat, dt)
  }
  return { dispose: stage.dispose }
}
