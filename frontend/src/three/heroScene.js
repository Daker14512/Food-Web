import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { createStage, dragX } from './stage'
import { fadeIn, photoMaterial } from './photo'

const R = 3.5 // bán kính vòng xoay
const AUTO = 6 // số giây tự chuyển món
const TAU = Math.PI * 2

// Bàn xoay các đĩa món thật: món phía trước to và sáng, các món còn lại lùi ra sau trong bóng tối.
// Trả về { go(i), next(), prev(), dispose() }
export default function heroScene(el, { dishes, onChange, onFirstFrame }) {
  const n = dishes.length
  const step = TAU / n
  let target = 0 // góc đích của bàn xoay
  let angle = -0.9 // bắt đầu lệch để có cú xoay vào lúc mở trang
  let active = 0
  let idle = 0
  let dragging = false
  let size = 1

  const stage = createStage(el, {
    fov: 34,
    z: 7.9,
    onFirstFrame,
    onResize(w, h, cam) {
      // Khung hẹp (điện thoại): lùi máy quay để đĩa không bị cắt
      cam.position.z = w / h < 0.95 ? 7.9 * (0.95 / (w / h)) : 7.9
      size = w
    },
    update,
  })
  const { scene, camera, renderer, pointer, canvas } = stage

  const pmrem = new THREE.PMREMGenerator(renderer)
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04)
  stage.track(env.texture)
  scene.environment = env.texture
  scene.environmentIntensity = 0.55
  pmrem.dispose()

  const table = new THREE.Group()
  scene.add(table)

  const gold = new THREE.MeshStandardMaterial({ color: 0xd4af6a, metalness: 1, roughness: 0.24 })
  const slate = new THREE.MeshStandardMaterial({ color: 0x1a130d, metalness: 0.7, roughness: 0.42 })
  const disc = new THREE.RingGeometry(0, 1.5, 128, 44)
  const rim = new THREE.TorusGeometry(1.52, 0.035, 16, 160)
  const rim2 = new THREE.TorusGeometry(1.74, 0.012, 10, 160)
  const base = new THREE.CylinderGeometry(1.75, 1.6, 0.1, 128)

  const plates = dishes.map((dish) => {
    const g = new THREE.Group()
    const mat = photoMaterial(stage, dish, { relief: 0.62, round: -1 })
    const photo = new THREE.Mesh(disc, mat)
    const under = new THREE.Mesh(base, slate)
    under.rotation.x = Math.PI / 2
    under.position.z = -0.08
    g.add(under, photo, new THREE.Mesh(rim, gold), new THREE.Mesh(rim2, gold))
    table.add(g)
    return { g, mat, hot: dish.category === 'Mains' }
  })

  const dust = makeDust()
  const steam = makeSteam()
  scene.add(dust, steam)

  const wrap = (a) => THREE.MathUtils.euclideanModulo(a + Math.PI, TAU) - Math.PI
  const setActive = (i) => {
    if (i === active) return
    active = i
    onChange?.(i)
  }
  const turn = (k) => {
    target = Math.round(target / step) * step - k * step
    idle = 0
    setActive(THREE.MathUtils.euclideanModulo(Math.round(-target / step), n))
  }

  dragX(canvas, {
    onStart: () => (dragging = true),
    onDrag(dx) {
      target += (dx / size) * 3.2
      idle = 0
    },
    onEnd() {
      dragging = false
      turn(0)
    },
  })

  function update(t, dt) {
    if (!dragging && (idle += dt) > AUTO) turn(1)
    angle += (target - angle) * (1 - Math.exp(-dt * (dragging ? 12 : 3.2)))
    const speed = THREE.MathUtils.clamp(target - angle, -1, 1)

    plates.forEach(({ g, mat }, i) => {
      const a = wrap(i * step + angle)
      const near = Math.max(0, Math.cos(a)) ** 3 // 1 ở phía trước, 0 ở phía sau
      g.position.set(Math.sin(a) * R * 0.92, (1 - Math.cos(a)) * 0.62 + Math.sin(t * 0.9 + i) * 0.04, Math.cos(a) * R - R)
      g.rotation.set(-0.16 + near * 0.05 - pointer.y * 0.22 * near, -a * 0.35 + pointer.x * 0.34 * near + speed * 0.35, Math.sin(t * 0.35 + i) * 0.03 + speed * 0.12)
      g.scale.setScalar(0.62 + near * 0.38)
      mat.uniforms.uLight.value = 0.2 + near * 0.95
      mat.uniforms.uLamp.value.set(pointer.x * 0.7 + Math.sin(t * 0.5) * 0.25, pointer.y * 0.6)
      fadeIn(mat, dt)
    })

    camera.position.x = pointer.x * 0.25
    camera.position.y = 0.15 + pointer.y * 0.18
    camera.lookAt(0, 0.12, -0.6)

    dust.material.uniforms.uTime.value = t
    const su = steam.material.uniforms
    su.uTime.value = t
    const settled = 1 - Math.min(1, Math.abs(target - angle) * 2.5)
    su.uAmount.value += ((plates[active].hot ? settled : 0) - su.uAmount.value) * (1 - Math.exp(-dt * 2))
  }

  return {
    go: (i) => turn(Math.round(wrap((i - active) * step) / step)),
    next: () => turn(1),
    prev: () => turn(-1),
    dispose: stage.dispose,
  }
}

function makeDust() {
  const N = 260
  const p = new Float32Array(N * 3)
  const s = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    p.set([(Math.random() - 0.5) * 11, (Math.random() - 0.5) * 7, -4 + Math.random() * 6.5], i * 3)
    s[i] = Math.random()
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3))
  geo.setAttribute('seed', new THREE.BufferAttribute(s, 1))
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float seed; uniform float uTime; varying float vA;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + 3.5 + uTime * (.05 + seed * .12), 7.) - 3.5;
        p.x += sin(uTime * .3 + seed * 40.) * .25;
        vA = (.25 + .75 * pow(.5 + .5 * sin(uTime * (.6 + seed) + seed * 60.), 3.)) * smoothstep(3.5, 2.4, abs(p.y));
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = (6. + seed * 16.) / -mv.z * 2.;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - .5);
        gl_FragColor = vec4(1., .8, .45, smoothstep(.5, 0., d) * vA * .55);
      }`,
  })
  const points = new THREE.Points(geo, mat)
  points.frustumCulled = false
  return points
}

function makeSteam() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: { uTime: { value: 0 }, uAmount: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `
      uniform float uTime, uAmount; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
      }
      float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.; a *= .5; } return s; }
      void main() {
        vec2 p = vUv;
        float sway = (fbm(vec2(p.y * 2. - uTime * .25, 3.)) - .5) * p.y * .7;
        float x = p.x - .5 + sway;
        float wisps = fbm(vec2(x * 7., p.y * 2.4 - uTime * .42) + fbm(vec2(x * 3., p.y * 2. - uTime * .3)) * 1.4);
        float shape = smoothstep(.3 + p.y * .1, 0., abs(x)) * smoothstep(0., .22, p.y) * smoothstep(1., .35, p.y);
        gl_FragColor = vec4(1., .95, .88, smoothstep(.42, .85, wisps) * shape * uAmount * .5);
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.7), mat)
  mesh.position.set(0, 1.15, 0.75)
  mesh.renderOrder = 5
  return mesh
}
