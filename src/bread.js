// A round loaf, scored with a cross as bakers have long done, that breaks in two as you scroll.
import * as THREE from 'three'
import { makeStage, sun, whileVisible, small, warm } from './kit.js'

const R = 1.5
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b
}
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15
const tear = (y, z) => (fbm(y * 2.2 + 9, z * 2.2 + 4) - 0.5) * 0.42
const cut = (d, w) => Math.exp(-((d / w) ** 2))

function shape(p) {
  // Baked, not perfect: domed top, flat base, gently uneven.
  const top = p.y > 0
  const score = top ? Math.max(cut(p.z, 0.1) * (Math.abs(p.x) < 1.1 ? 1 : 0.2), cut(p.x, 0.1) * (Math.abs(p.z) < 1.1 ? 1 : 0.2)) * Math.min(1, p.y * 1.6) : 0
  const lump = 1 + (fbm(p.x * 1.6 + 5, p.z * 1.6 + p.y) - 0.5) * 0.1
  p.x *= lump
  p.z *= lump
  p.y = top ? p.y * 0.74 * lump - score * 0.1 : p.y * 0.3
  return score
}

function crust(side) {
  const A = small ? 54 : 90, B = small ? 120 : 200, pos = [], col = [], idx = [], p = new THREE.Vector3(), c = new THREE.Color()
  const dark = new THREE.Color('#7a3a12'), gold = new THREE.Color('#c47a2c'), pale = new THREE.Color('#ecc98c'), flour = new THREE.Color('#f7dfb0')
  for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) {
    const a = (i / A) * Math.PI / 2, b = (j / B) * Math.PI * 2, s = Math.sin(a)
    p.set(0, R * s * Math.cos(b), R * s * Math.sin(b))
    p.x = side * R * Math.cos(a) + tear(p.y, p.z) * s ** 8
    const x = p.x, z = p.z, y0 = p.y, score = shape(p)
    pos.push(p.x, p.y, p.z)
    const n = fbm(x * 3 + 20, z * 3 + y0 * 2)
    c.copy(gold).lerp(dark, Math.min(1, Math.max(0, (n - 0.35) * 1.7 + (y0 > 0 ? 0.1 : 0.5))))
    if (y0 > 0) c.lerp(flour, Math.max(0, fbm(x * 7, z * 7 + 40) - 0.48) * 2.1 * (y0 / R))
    c.lerp(pale, Math.min(1, score * 1.25))
    col.push(c.r, c.g, c.b)
    if (i < A && j < B) { const k = i * (B + 1) + j, m = k + B + 1; side > 0 ? idx.push(k, k + 1, m, k + 1, m + 1, m) : idx.push(k, m, k + 1, k + 1, m, m + 1) }
  }
  return build(pos, col, idx)
}
function crumb(side) {
  const A = small ? 44 : 70, B = small ? 120 : 200, pos = [], col = [], idx = [], p = new THREE.Vector3(), c = new THREE.Color()
  const soft = new THREE.Color('#ffe6b0'), hole = new THREE.Color('#c89a5e'), edge = new THREE.Color('#9a5420')
  for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) {
    const r = i / A, b = (j / B) * Math.PI * 2
    p.set(0, R * r * Math.cos(b), R * r * Math.sin(b))
    const y = p.y, z = p.z, h = Math.max(0, noise(y * 6.5 + 3, z * 6.5 + 8) - 0.56) * 2.4 + Math.max(0, noise(y * 13, z * 13) - 0.62) * 1.5
    const inner = Math.min(1, (1 - r) * 9)
    p.x = tear(y, z)
    shape(p)
    p.x += side * h * 0.17 * inner
    pos.push(p.x, p.y, p.z)
    c.copy(soft).lerp(hole, Math.min(1, h * 1.1)).lerp(edge, Math.max(0, r - 0.93) * 11)
    col.push(c.r, c.g, c.b)
    if (i < A && j < B) { const k = i * (B + 1) + j, m = k + B + 1; side > 0 ? idx.push(k, m, k + 1, k + 1, m, m + 1) : idx.push(k, k + 1, m, k + 1, m + 1, m) }
  }
  return build(pos, col, idx)
}
function build(pos, col, idx) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function initBread(canvas, { state }) {
  const { renderer, scene, camera } = makeStage(canvas, 28)
  sun(scene, { pos: [-4, 8, 4], size: 5, intensity: 2.7 })
  scene.environmentIntensity = 0.5
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide })
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: '#5a2a08', opacity: 0.3 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.46
  floor.receiveShadow = true
  const loaf = new THREE.Group()
  const halves = [-1, 1].map((side) => {
    const g = new THREE.Group()
    ;[crust(side), crumb(side)].forEach((geo) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m) })
    loaf.add(g)
    return g
  })
  scene.add(floor, loaf)
  new ResizeObserver(() => {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const d = Math.max(9.2, 2.75 / (Math.tan(THREE.MathUtils.degToRad(14)) * camera.aspect))
    camera.position.set(0, d * 0.74, d * 0.67)
    camera.lookAt(0, 0.05, 0)
    camera.updateProjectionMatrix()
  }).observe(canvas)
  let e = state.p
  whileVisible(canvas, (dt) => {
    e += (state.p - e) * Math.min(1, dt * 7)
    loaf.rotation.y = 0.42 - e * 0.3
    halves.forEach((g, i) => {
      const s = i ? 1 : -1
      g.position.x = s * e * 0.95
      g.position.y = Math.sin(e * Math.PI) * 0.22 + e * 0.36
      g.rotation.z = -s * e * 0.72
    })
    renderer.render(scene, camera)
  })
  warm(renderer, scene, camera)
}
