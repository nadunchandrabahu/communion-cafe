import * as THREE from 'three'
import gsap from 'gsap'
import { makeStage, sun, glaze, makeLetters, makeCup, loadTexture, whileVisible, COL } from './kit.js'
import { CAFE } from './logo.js'
import latte from './tex/latte.webp?inline'

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b)

export function initHero(canvas, { still, state, onReady }) {
  const { renderer, scene, camera } = makeStage(canvas, 30)
  sun(scene, { pos: [-6, 11, 7], size: 12 })

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: '#3a1a08', opacity: 0.36 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)

  const word = new THREE.Group()
  // Facing the viewer the letters would mirror the bright room, so the glaze is dulled to keep the burgundy solid.
  const ink = glaze('#4c120b', { roughness: 0.75, clearcoat: 0.12, envMapIntensity: 0.2 })
  const name = makeLetters(ink), cafe = makeLetters(ink, 0.9, CAFE)
  const letters = [...name, ...cafe]
  letters.forEach((l) => word.add(l))
  scene.add(word)

  const cup = makeCup(loadTexture(latte))
  const u = cup.userData.coffee.userData.uniforms
  scene.add(cup)

  // Steam: a few soft ribbons that thin out as they rise.
  const steam = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 2.3),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, o: { value: 0 } },
      vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v; uniform float t,o;
        float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
        void main(){ vec2 p=v; p.x+=(n(vec2(v.y*2.2-t*.35,t*.12))-.5)*.5*v.y;
          float s=n(vec2(p.x*5.,p.y*1.6-t*.45))*n(vec2(p.x*9.+3.,p.y*2.4-t*.6));
          float m=smoothstep(.5,.1,abs(p.x-.5))*smoothstep(0.,.18,v.y)*smoothstep(1.,.3,v.y);
          gl_FragColor=vec4(1.,.98,.92,s*m*o);}`,
    }))
  scene.add(steam)

  let L = {}
  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    const aspect = w / h
    camera.aspect = aspect
    const stacked = aspect < 1.05
    // Short phones: lift the scene so the cup clears the words below it.
    const lift = stacked ? Math.max(0, 700 - h) * 0.3 : h < 500 ? h * -0.03 : 0
    letters.forEach((l) => {
      const { cx } = l.userData
      l.userData.home = V(cx - 5, cafe.includes(l) ? 0 : 1.6, 0)
      l.scale.z = 0.5
      l.position.x = l.userData.home.x
      l.position.z = l.userData.home.z
    })
    // COMMUNION runs the full width, CAFE sits under it, and the cup takes the space beside CAFE.
    const halfW = 5 * (stacked ? 1.03 : 1.23)
    const dist = halfW / (Math.tan(THREE.MathUtils.degToRad(15)) * aspect)
    // Very wide or short windows are fitted by height, so the two lines never run into the menu bar.
    const back = stacked ? dist : Math.max(dist, h < 500 ? 17 : 12.6)
    const s = stacked ? 1.75 : 1.12
    const cupZ = stacked ? 5.4 : 2.1, cupX = stacked ? 1.6 : h < 500 ? 1.2 : 1.8
    cup.position.set(cupX, 0, cupZ)
    cup.scale.setScalar(s)
    cup.rotation.y = -0.55
    // On phones the steam stays short, so it never veils the name.
    steam.position.set(cupX, stacked ? 1.4 * s : 1.75, cupZ)
    steam.scale.set(s, stacked ? s * 0.34 : 0.7, 1)
    const el = stacked ? 0.46 : 0.34
    const look = V(0, stacked ? 0.5 : 0.78, stacked ? 2.6 : 0.6)
    const surf = 0.96 * s
    L = {
      w, h, lift, lean: stacked ? -0.2 : -0.1, fall: stacked ? 17 : 7,
      base: look.clone().add(V(0, Math.sin(el), Math.cos(el)).multiplyScalar(back + 0.6)),
      look, over: V(cupX, 4.6 * s, cupZ + 1.1 * s), dive: V(cupX, surf + 0.42 * s, cupZ + 0.02), cupAt: V(cupX, surf, cupZ),
    }
    camera.updateProjectionMatrix()
  }
  layout()
  new ResizeObserver(layout).observe(canvas)

  state.steam = 0
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(9, 9)
  letters.forEach((l) => Object.assign(l.userData, { push: 0, vel: 0, drop: still ? 0 : 1 }))

  function arrive() {
    // One arrival: COMMUNION lowers into place, CAFE glides in under it, then the cup joins them.
    name.forEach((l, i) => {
      gsap.to(l.userData, { y: 0, duration: 1.8, delay: 0.25 + i * 0.08, ease: 'glide' })
      gsap.to(l.userData, { tilt: 0, duration: 2, delay: 0.25 + i * 0.08, ease: 'glide' })
    })
    cafe.forEach((l, i) => gsap.to(l.userData, { slide: 0, duration: 1.9, delay: 0.6 + i * 0.09, ease: 'glide' }))
    gsap.to(cup.userData, { slide: 0, duration: 2.1, delay: 0.95, ease: 'glide' })
    gsap.fromTo(u.uStir, { value: 0 }, { value: 1, duration: 0.9, delay: 1.3, yoyo: true, repeat: 1, ease: 'sine.inOut' })
    gsap.to(state, { steam: 0.85, duration: 2.6, delay: 1.7, ease: 'sine.inOut' })
  }
  if (still) state.steam = 0.6
  else {
    name.forEach((l) => Object.assign(l.userData, { y: L.fall, tilt: -1.1 }))
    cafe.forEach((l) => (l.userData.slide = L.fall))
    cup.userData.slide = L.fall
  }
  let frames = 0

  if (!still && matchMedia('(hover:hover)').matches) {
    canvas.parentElement.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect()
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      mouse.tx = ndc.x
      mouse.ty = ndc.y
    })
  }

  const pos = V(), look = V(), tmp = V()
  let stir = 0
  function frame(dt, t) {
    const p = state.p
    mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 4)
    mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 4)

    // Fly up over the cup, then down through the crema.
    const a = smooth(0, 0.55, p), b = smooth(0.45, 0.95, p)
    pos.copy(L.base).lerp(L.over, a).lerp(L.dive, b)
    look.copy(L.look).lerp(L.cupAt, smooth(0, 0.42, p))
    pos.x += mouse.x * 0.55 * (1 - a)
    pos.y += mouse.y * 0.25 * (1 - a)
    camera.position.copy(pos)
    camera.lookAt(look)
    if (L.lift) camera.setViewOffset(L.w, L.h, 0, L.lift * (1 - a), L.w, L.h)
    else if (camera.view?.enabled) camera.clearViewOffset()

    ray.setFromCamera(ndc, camera)
    const hit = p < 0.2 ? ray.intersectObjects(letters)[0]?.object : null
    letters.forEach((l) => {
      const d = l.userData
      d.vel += ((l === hit ? 1 : 0) - d.push) * 130 * dt
      d.vel *= Math.exp(-9 * dt)
      d.push += d.vel * dt
      l.position.y = d.home.y + (d.y || 0) + Math.max(0, d.push) * 0.16
      l.position.z = d.home.z + d.push * 0.35 + (d.slide || 0)
      l.rotation.x = -d.push * 0.1 + (d.tilt || 0)
    })

    word.rotation.x = L.lean
    const slide = cup.userData.slide || 0
    cup.position.z = L.cupAt.z + slide
    cup.rotation.y = -0.55 + slide * 0.35
    const c = cup.userData.coffee
    const over = p < 0.6 && ray.intersectObject(c)[0]
    if (over) {
      tmp.copy(over.point)
      c.worldToLocal(tmp)
      u.uMouse.value.set(tmp.x / 0.885, tmp.y / 0.885)
    }
    if (!still && !gsap.isTweening(u.uStir)) {
      stir += ((over ? 1 : 0) - stir) * Math.min(1, dt * 3)
      u.uStir.value = stir
    }
    u.uTime.value = t
    u.uDissolve.value = smooth(0.45, 0.9, p)
    u.uFill.value = smooth(0.62, 0.88, p)
    steam.material.uniforms.t.value = t
    steam.material.uniforms.o.value = state.steam * (1 - smooth(0.05, 0.35, p))
    steam.lookAt(camera.position.x, steam.position.y, camera.position.z)
    renderer.render(scene, camera)
    // Wait for shaders to compile, or slow devices would miss the entrance.
    if (++frames === 4) {
      onReady()
      if (!still) arrive()
    }
  }
  whileVisible(canvas, frame)
}
