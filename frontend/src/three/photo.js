import * as THREE from 'three'
import { depthOf, photoOf } from '../utils/photo'

// Biến ảnh món thật thành phù điêu 3D: lưới được đẩy lên theo bản đồ độ sâu của từng ảnh,
// rồi chiếu sáng lại theo độ dốc bề mặt để thấy nổi khối khi nghiêng.

const vertex = /* glsl */ `
  uniform sampler2D uDepth;
  uniform float uRelief, uBend;
  uniform vec2 uCrop;
  varying vec2 vUv, vShape;
  varying vec3 vView;
  void main() {
    vShape = uv;
    vUv = (uv - .5) * uCrop + .5;
    vec3 p = position;
    p.z += texture2D(uDepth, vUv).r * uRelief;
    p.z -= uBend * (p.x * p.x + p.y * p.y * .35);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vView = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`

const fragment = /* glsl */ `
  uniform sampler2D uMap, uDepth;
  uniform float uRelief, uLight, uOpacity, uRound, uAspect, uReady;
  uniform vec2 uLamp;
  varying vec2 vUv, vShape;
  varying vec3 vView;
  float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  void main() {
    vec2 c = vShape - .5;
    // uRound < 0: cắt tròn thành đĩa; >= 0: khung chữ nhật bo góc
    float d = uRound < 0. ? length(c) - .5 : box(c * vec2(uAspect, 1.), vec2(uAspect, 1.) * .5, uRound);
    float w = fwidth(d);
    float mask = 1. - smoothstep(-w, w * .5, d);
    if (mask < .01) discard;
    // Lấy độ dốc trên khoảng rộng: ảnh độ sâu 8 bit có bậc thang nhỏ, lấy sát quá sẽ thấy sọc
    vec2 e = vec2(1. / 44., 0.);
    vec2 g = vec2(
      texture2D(uDepth, vUv + e.xy).r - texture2D(uDepth, vUv - e.xy).r,
      texture2D(uDepth, vUv + e.yx).r - texture2D(uDepth, vUv - e.yx).r) / (2. * e.x);
    vec3 n = normalize(vec3(-g * uRelief * .9, 1.));
    vec3 l = normalize(vec3(uLamp * 1.4 + vec2(-.25, .5), 1.1));
    float diff = max(dot(n, l), 0.);
    float spec = pow(max(dot(n, normalize(l + vec3(0., 0., 1.))), 0.), 38.);
    vec3 col = texture2D(uMap, vUv).rgb;
    float lum = dot(col, vec3(.3, .6, .1));
    col *= .52 + diff * .62;
    col += spec * .16 * smoothstep(.12, .7, lum) * vec3(1., .86, .62);
    col *= 1. - .5 * smoothstep(-.14, 0., d);
    col = mix(vec3(.018, .012, .008), col * uLight, uReady);
    gl_FragColor = vec4(col, mask * uOpacity);
    #include <colorspace_fragment>
  }`

// Ảnh admin tự tải lên không có bản đồ độ sâu: dùng một vòm mờ ở giữa
let dome = null
function domeTexture() {
  if (dome) return dome
  const n = 64
  const data = new Uint8Array(n * n * 4)
  for (let i = 0; i < n * n; i++) {
    const r = Math.hypot((i % n) / (n - 1) - 0.5, Math.floor(i / n) / (n - 1) - 0.5) / 0.46
    const v = Math.max(0, Math.min(1, 1.1 - r))
    data.fill(255 * v * v * (3 - 2 * v), i * 4, i * 4 + 4)
  }
  dome = new THREE.DataTexture(data, n, n)
  dome.magFilter = dome.minFilter = THREE.LinearFilter
  dome.needsUpdate = true
  return dome
}

// aspect = rộng / cao của khung; ảnh được cắt giữa cho vừa khung (giống object-fit: cover)
export function photoMaterial(stage, dish, { relief = 0.5, round = 0.04, aspect = 1 } = {}) {
  const depth = depthOf(dish)
  const mat = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: null },
      uDepth: { value: depth ? stage.loadData(depth) : domeTexture() },
      uRelief: { value: relief },
      uBend: { value: 0 },
      uCrop: { value: new THREE.Vector2(1, 1) },
      uLight: { value: 1 },
      uOpacity: { value: 1 },
      uRound: { value: round },
      uAspect: { value: aspect },
      uLamp: { value: new THREE.Vector2() },
      uReady: { value: 0 },
    },
  })
  mat.uniforms.uMap.value = stage.loadPhoto(photoOf(dish), (t) => {
    const a = t.image.width / t.image.height
    mat.uniforms.uCrop.value.set(Math.min(1, aspect / a), Math.min(1, a / aspect))
    mat.userData.loaded = true
  })
  return mat
}

// Ảnh tải xong thì sáng dần lên
export function fadeIn(mat, dt) {
  const u = mat.uniforms.uReady
  if (mat.userData.loaded && u.value < 1) u.value = Math.min(1, u.value + dt * 1.8)
}
