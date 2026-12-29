import * as THREE from 'three'
import gsap from 'gsap'
import { makeStage, sun, glaze, makeLetters, makeCup, makePlate, loadTexture, whileVisible, warm, COL } from './kit.js'
import { CAFE, CAFE_W } from './logo.js'
import latte from './tex/latte.webp?inline'
import pancake from './tex/pancake.webp?inline'
import burmese from './tex/burmese.webp?inline'
import avo from './tex/avo.webp?inline'
import poached from './tex/poached.webp?inline'


function timber() {
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const x = c.getContext('2d')
  x.fillStyle = '#8d6142'
  x.fillRect(0, 0, 1024, 1024)
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let b = 0; b < 8; b++) {
    x.fillStyle = `rgba(${rnd() > 0.5 ? '60,30,14' : '205,150,105'},${0.06 + rnd() * 0.12})`
    x.fillRect(0, b * 128, 1024, 128)
    x.fillStyle = 'rgba(45,20,8,.45)'
    x.fillRect(0, b * 128, 1024, 2)
  }
  for (let i = 0; i < 900; i++) {
    const y = rnd() * 1024, a = 2 + rnd() * 5, f = rnd() * 6
    x.strokeStyle = `rgba(${rnd() > 0.35 ? '58,28,12' : '226,176,130'},${0.04 + rnd() * 0.13})`
    x.lineWidth = 0.5 + rnd() * 1.8
    x.beginPath()
    for (let k = 0; k <= 1024; k += 64) x.lineTo(k, y + Math.sin(k * 0.006 + f) * a)
    x.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function initSusan(canvas, { still, onChange }) {
  const { renderer, scene, camera } = makeStage(canvas, 28)
  scene.environmentIntensity = 0.62
  sun(scene, { pos: [-5, 12, -3], size: 8, intensity: 2.3 })

  const rig = new THREE.Group()
  scene.add(rig)
  const wood = timber()
  const side = glaze('#6d442b', { clearcoat: 0.3 })
  const top = new THREE.MeshPhysicalMaterial({ map: wood, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.35 })
  const table = new THREE.Group()
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(4.75, 4.6, 0.3, 160), [side, top, side])
  disc.position.y = -0.15
  disc.castShadow = disc.receiveShadow = true
  table.add(disc)
  rig.add(table)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: '#5a2a08', opacity: 0.35 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.75
  floor.receiveShadow = true
  rig.add(floor)

  // Hub badge: the name, set to fill a circle.
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.16, 0.14, 96), glaze(COL.ox))
  hub.position.y = 0.07
  hub.castShadow = hub.receiveShadow = true
  const badge = new THREE.Group()
  const cream = glaze('#d5c78c')
  const line = (letters, width, size, y) => {
    const g = new THREE.Group()
    makeLetters(cream, 0.25, letters).forEach((l) => { l.position.x = l.userData.cx - width / 2; g.add(l) })
    g.scale.set(size, size, 0.33)
    g.position.y = y
    badge.add(g)
  }
  line(undefined, 10, 0.192, 0.17)
  line(CAFE, CAFE_W / 100, 0.36, -0.5)
  badge.rotation.x = -Math.PI / 2
  badge.position.y = 0.13
  rig.add(hub, badge)

  const cup = makeCup(loadTexture(latte))
  cup.scale.setScalar(0.78)
  cup.rotation.y = 0.5
  const dishes = [makePlate(pancake), makePlate(burmese), cup, makePlate(avo), makePlate(poached)]
  const N = dishes.length
  const step = (Math.PI * 2) / N
  dishes.forEach((d, i) => {
    const holder = new THREE.Group()
    holder.rotation.y = i * step
    d.position.z = 3.02
    holder.add(d)
    table.add(holder)
    d.userData.lift = 0
  })

  let sel = 0
  const s = { rot: 0, intro: still ? 1 : 0 }
  const idx = (r) => ((Math.round(-r / step) % N) + N) % N
  const announce = () => {
    const i = idx(s.rot)
    if (i !== sel) onChange((sel = i))
  }
  let aim = 0 // quick repeated taps add up
  function snapTo(turns, dur = 1.25, ease = 'glide') {
    gsap.killTweensOf(s, 'rot')
    gsap.to(s, { rot: turns * step, duration: still ? 0 : dur, ease, onUpdate: announce, onComplete: announce })
  }
  const go = (d) => snapTo((aim = (gsap.isTweening(s) ? aim : Math.round(s.rot / step)) - d), 1.3, 'power3.inOut')

  let drag = null
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, rot: s.rot, moved: 0, v: 0, lx: e.clientX, lt: performance.now() }
    gsap.killTweensOf(s, 'rot')
    canvas.setPointerCapture(e.pointerId)
    canvas.classList.add('grabbing')
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return
    const now = performance.now()
    drag.v = (e.clientX - drag.lx) / Math.max(8, now - drag.lt)
    drag.lx = e.clientX
    drag.lt = now
    drag.moved = Math.max(drag.moved, Math.abs(e.clientX - drag.x))
    s.rot = drag.rot + ((e.clientX - drag.x) / canvas.clientWidth) * (canvas.clientWidth < 700 ? 3.4 : 4.6)
    announce()
  })
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
  const end = (e) => {
    if (!drag) return
    canvas.classList.remove('grabbing')
    const d = drag
    drag = null
    if (d.moved < 6 && e.type === 'pointerup') {
      const r = canvas.getBoundingClientRect()
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      const i = dishes.findIndex((x) => ray.intersectObject(x, true).length)
      if (i >= 0) {
        // Shortest way round to the dish that was tapped.
        const now = Math.round(s.rot / step)
        let diff = (((-i - now) % N) + N) % N
        if (diff > N / 2) diff -= N
        return snapTo(now + diff)
      }
    }
    snapTo(Math.round((s.rot + THREE.MathUtils.clamp(d.v, -3, 3) * 0.55) / step))
  }
  canvas.addEventListener('pointerup', end)
  canvas.addEventListener('pointercancel', end)

  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    const aspect = w / h
    camera.aspect = aspect
    const narrow = matchMedia('(max-width:760px),(max-aspect-ratio:23/20)').matches // same rule as the stacked layout in style.css
    const need = narrow ? 3.6 / (Math.tan(THREE.MathUtils.degToRad(14)) * aspect) : 14.2
    const dist = narrow ? THREE.MathUtils.clamp(need, 15.5, 26) : need
    const el = narrow ? 0.92 : 0.86
    const look = new THREE.Vector3(narrow ? 0 : -3.1, 0, narrow ? 1.0 : 1.2)
    camera.position.set(look.x, look.y + Math.sin(el) * dist, look.z + Math.cos(el) * dist)
    camera.lookAt(look)
    camera.updateProjectionMatrix()
  }
  layout()
  new ResizeObserver(layout).observe(canvas)

  // The table spins to rest the first time it comes into view.
  let entered = still
  function enter() {
    if (entered) return
    entered = true
    s.rot = -step * 2.5
    gsap.to(s, { intro: 1, duration: 1.7, ease: 'glide' })
    snapTo(0, 2.4)
  }

  whileVisible(canvas, (dt, t) => {
    table.rotation.y = s.rot
    rig.position.y = (1 - s.intro) * -2
    dishes.forEach((d, i) => {
      const want = i === sel && !drag ? 1 : 0
      d.userData.lift += (want - d.userData.lift) * Math.min(1, dt * 4.5)
      const k = d.userData.lift
      d.position.y = 0.01 + k * (0.42 + (still ? 0 : Math.sin(t * 1.6) * 0.035))
      d.position.z = 3.02 + k * 0.25
      d.rotation.x = k * 0.16
      const sc = (d === cup ? 0.78 : 1) * (1 + k * 0.13)
      d.scale.setScalar(sc)
    })
    cup.userData.coffee.userData.uniforms.uTime.value = t
    renderer.render(scene, camera)
  })
  warm(renderer, scene, camera)
  return { next: () => go(1), prev: () => go(-1), enter }
}
