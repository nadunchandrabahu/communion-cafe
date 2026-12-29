// Shared three.js pieces: renderer, glazed materials, wordmark, cup and plates.
import * as THREE from 'three'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { LETTERS, LOGO_H } from './logo.js'

export const COL = { ox: '#591a12', khaki: '#aea165', butter: '#ecd99b', china: '#f6f1e7', rim: '#8e2323' }

/** Phones get lighter models and shadows. */
export const small = Math.min(innerWidth, innerHeight) < 760

export function makeStage(canvas, fov) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = pmrem.fromScene(room, 0.04).texture
  scene.environmentIntensity = 0.55
  room.dispose()
  pmrem.dispose()
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 100)
  return { renderer, scene, camera }
}

export function sun(scene, { pos, size = 8, intensity = 2.6, radius = 6 }) {
  const light = new THREE.DirectionalLight('#fff1d6', intensity)
  light.position.set(...pos)
  light.castShadow = true
  light.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048)
  Object.assign(light.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.5, far: 40 })
  light.shadow.radius = radius
  light.shadow.normalBias = 0.03
  scene.add(light, light.target)
  return light
}

export const glaze = (color, extra = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, ...extra })

const china = glaze(COL.china, { side: THREE.DoubleSide, roughness: 0.38 })
const rim = glaze(COL.rim)

/** The wordmark as separate extruded letters, 1 unit = 100 logo units. */
export function makeLetters(material, depth = 0.9, letters = LETTERS) {
  const loader = new SVGLoader()
  return letters.map((l) => {
    const { paths } = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${l.d}" fill-rule="evenodd"/></svg>`)
    const geo = new THREE.ExtrudeGeometry(paths[0].toShapes(), {
      depth: depth * 100, bevelEnabled: true, bevelThickness: 5, bevelSize: 2.2, bevelOffset: -2.2, bevelSegments: small ? 3 : 5, curveSegments: small ? 6 : 10,
    })
    geo.scale(0.01, -0.01, 0.01)
    // Flipping y mirrors the winding, so put the triangles back the right way round.
    const p = geo.attributes.position.array
    for (let i = 0; i < p.length; i += 9) {
      for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]]
    }
    geo.deleteAttribute('uv')
    geo.computeVertexNormals()
    const cx = (l.x0 + l.x1) / 200
    geo.translate(-cx, LOGO_H / 100, 0)
    const mesh = new THREE.Mesh(geo, material)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.userData = { x0: l.x0 / 100, x1: l.x1 / 100, cx }
    return mesh
  })
}

const lathe = (pts, mat, seg = small ? 64 : 96) => {
  const curve = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y)))
  const m = new THREE.Mesh(new THREE.LatheGeometry(curve.getPoints(pts.length * 7).map((v) => (v.x < 0 ? v.setX(0) : v)), seg), mat)
  m.castShadow = m.receiveShadow = true
  return m
}
const ring = (r, y, t = 0.016) => {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 120), rim)
  m.rotation.x = Math.PI / 2
  m.position.y = y
  m.scale.z = 0.5
  return m
}

export function loadTexture(src) {
  const t = new THREE.TextureLoader().load(src)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function makeCoffee(texture) {
  const uniforms = {
    map: { value: texture }, uTime: { value: 0 }, uDissolve: { value: 0 }, uFill: { value: 0 },
    uMouse: { value: new THREE.Vector2(9, 9) }, uStir: { value: 0 }, uOx: { value: new THREE.Color(COL.ox) },
  }
  const mat = new THREE.ShaderMaterial({
    uniforms, toneMapped: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `
      varying vec2 vUv; uniform sampler2D map; uniform float uTime,uDissolve,uFill,uStir; uniform vec2 uMouse; uniform vec3 uOx;
      void main(){
        vec2 p = vUv*2.-1.; float r = length(p);
        // stirring: strongest at the middle, still at the wall of the cup
        float a = uDissolve*5.5*pow(max(0.,1.-r),1.4) + uStir*.35*(1.-r);
        p = mat2(cos(a),-sin(a),sin(a),cos(a))*p;
        p += .012*vec2(sin(p.y*7.+uTime*.9),cos(p.x*6.+uTime*.7))*(1.-r);
        vec2 m = p-uMouse; float d = length(m);
        p += normalize(m+1e-4)*sin(d*26.-uTime*7.)*.014*exp(-d*4.5)*uStir;
        vec3 c = texture2D(map, clamp(p*.5+.5,0.,1.)).rgb;
        c *= mix(1.,.55,smoothstep(.86,1.,r));
        c = mix(c, uOx, uFill);
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.885, 72), mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.userData.uniforms = uniforms
  return mesh
}

export function makeCup(latteTexture) {
  const g = new THREE.Group()
  const saucer = lathe([[0, 0], [0.55, 0], [0.8, 0.05], [1.25, 0.15], [1.6, 0.25], [1.625, 0.275], [1.59, 0.29], [1.2, 0.2], [0.75, 0.1], [0, 0.09]], china)
  const cup = new THREE.Group()
  cup.position.y = 0.09
  const body = lathe([[0, 0.02], [0.45, 0], [0.5, 0.04], [0.52, 0.09], [0.72, 0.26], [0.88, 0.58], [0.95, 0.94], [0.955, 0.985], [0.925, 1.0], [0.9, 0.97], [0.83, 0.6], [0.62, 0.26], [0, 0.14]], china)
  const handle = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.965, 0.79], [1.22, 0.85], [1.4, 0.68], [1.28, 0.42], [0.86, 0.36]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 48, 0.075, 14), china)
  handle.scale.z = 1.25
  handle.castShadow = true
  const coffee = makeCoffee(latteTexture)
  coffee.position.y = 0.87
  coffee.receiveShadow = true
  cup.add(body, handle, coffee)
  g.add(saucer, ring(1.53, 0.286), ring(1.45, 0.268, 0.01), cup)
  g.userData = { coffee, cup }
  return g
}

// Food stands proud of the plate: colourful pixels are food, pale ones are china.
function reliefFrom(img) {
  const N = 160
  const c = document.createElement('canvas')
  c.width = c.height = N
  const x = c.getContext('2d', { willReadFrequently: true })
  x.drawImage(img, 0, 0, N, N)
  const d = x.getImageData(0, 0, N, N)
  for (let i = 0; i < d.data.length; i += 4) {
    const mx = Math.max(d.data[i], d.data[i + 1], d.data[i + 2]), mn = Math.min(d.data[i], d.data[i + 1], d.data[i + 2])
    const px = (i / 4) % N, py = Math.floor(i / 4 / N), r = Math.hypot(px / N - 0.5, py / N - 0.5) * 2
    const s = Math.min(1, Math.max(0, (mx - mn) / (mx + 1) - 0.2) * 3) * Math.min(1, Math.max(0, (0.98 - r) * 6))
    d.data[i] = d.data[i + 1] = d.data[i + 2] = s * 255
  }
  x.putImageData(d, 0, 0)
  const b = document.createElement('canvas')
  b.width = b.height = N
  const y = b.getContext('2d')
  y.fillStyle = '#000'
  y.fillRect(0, 0, N, N)
  y.filter = 'blur(4px)'
  y.drawImage(c, 0, 0)
  return new THREE.CanvasTexture(b)
}

// Starting flat and swapping the picture later avoids rebuilding the shader mid-scroll.
const flat = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
flat.needsUpdate = true

let fade
function edgeFade() {
  if (fade) return fade
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')
  const g = x.createRadialGradient(128, 128, 100, 128, 128, 126)
  g.addColorStop(0, '#fff')
  g.addColorStop(1, '#000')
  x.fillStyle = g
  x.fillRect(0, 0, 256, 256)
  return (fade = new THREE.CanvasTexture(c))
}

export function makePlate(src, foodR = 1.2) {
  const g = new THREE.Group()
  g.add(lathe([[0, 0], [0.8, 0], [0.98, 0.05], [1.36, 0.2], [1.4, 0.225], [1.37, 0.245], [1.02, 0.13], [0.85, 0.075], [0, 0.07]], china))
  g.add(ring(1.335, 0.238), ring(1.265, 0.215, 0.009))
  const geo = small ? new THREE.RingGeometry(0.001, foodR, 72, 28) : new THREE.RingGeometry(0.001, foodR, 96, 40)
  const p = geo.attributes.position
  const uv = geo.attributes.uv
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getY(i))
    uv.setXY(i, p.getX(i) / foodR / 2 + 0.5, p.getY(i) / foodR / 2 + 0.5)
    p.setZ(i, 0.085 + Math.max(0, r - 0.83) * 0.325)
  }
  const mat = new THREE.MeshStandardMaterial({ map: loadTexture(src), alphaMap: edgeFade(), transparent: true, roughness: 0.6, envMapIntensity: 0.9, displacementMap: flat, displacementScale: 0.2 })
  const img = new Image()
  img.onload = () => { mat.displacementMap = reliefFrom(img) }
  img.src = src
  const food = new THREE.Mesh(geo, mat)
  food.rotation.x = -Math.PI / 2
  food.receiveShadow = true
  g.add(food)
  return g
}

/** Calls fn(dt, t) each frame, only while the canvas is on screen. */
export function whileVisible(el, fn) {
  let on = false, last = 0, raf = 0
  const loop = (t) => {
    if (!on) return
    raf = requestAnimationFrame(loop)
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016)
    last = t
    fn(dt, t / 1000)
  }
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting === on) return
    on = e.isIntersecting
    cancelAnimationFrame(raf)
    if (on) raf = requestAnimationFrame(loop)
  }, { rootMargin: '80px' })
  io.observe(el)
}

/** Prepares a scene in small steps while nobody is looking at it, so it doesn't stall when it scrolls in. */
export async function warm(renderer, scene, camera) {
  const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 500 }) : setTimeout(r, 50)))
  const mats = new Set()
  scene.traverse((o) => o.material && [o.material].flat().forEach((m) => mats.add(m)))
  await renderer.compileAsync(scene, camera)
  const ready = (t) => !t?.image || t.image.complete !== false
  const picture = (m) => m.map ?? m.uniforms?.map?.value
  for (let i = 0; i < 60 && ![...mats].every((m) => ready(picture(m)) && m.displacementMap !== flat); i++) await new Promise((r) => setTimeout(r, 150))
  for (const m of mats) for (const t of [picture(m), m.displacementMap, m.alphaMap]) if (t?.image && ready(t)) { await idle(); renderer.initTexture(t) }
  await idle()
  renderer.render(scene, camera)
}
