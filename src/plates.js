// Plates on a wide arc. Drag, swipe, tap a neighbour or use the buttons to bring the next one round.
import gsap from 'gsap'

const RIM = '<svg class="rim" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="97.4" pathLength="1"/><circle cx="100" cy="100" r="94.6" pathLength="1"/></svg>'

export function initPlates(stage, dishes, { still, onChange }) {
  const n = dishes.length
  const plates = dishes.map((d) => {
    const el = document.createElement('div')
    el.className = 'plate'
    el.innerHTML = `<div class="plate-turn"><img src="${d.pic}" alt="" width="820" height="820" loading="lazy" draggable="false">${RIM}</div>`
    stage.append(el)
    return { el, turn: el.firstElementChild }
  })
  const at = { pos: 0 }
  let gap = 1, radius = 1, size = 0, shown = 0

  const wrap = (x) => ((((x + n / 2) % n) + n) % n) - n / 2
  function paint() {
    plates.forEach(({ el, turn }, i) => {
      const o = wrap(i - at.pos), a = (o * gap) / radius, near = Math.max(0, 1 - Math.abs(o))
      const lift = Math.max(0, 1 - Math.abs(o) * 2) * size * 0.055 // the one in the middle is picked up off the curve
      const x = Math.sin(a) * radius, y = (1 - Math.cos(a)) * radius - lift
      el.style.transform = `translate(-50%,-50%) translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${(0.7 + near * 0.3).toFixed(4)})`
      el.style.visibility = Math.abs(o) > n / 2 - 0.05 ? 'hidden' : 'visible'
      turn.style.transform = `rotate(${(o * 75).toFixed(2)}deg)` // plates roll as they travel
    })
    const now = ((Math.round(at.pos) % n) + n) % n
    if (now !== shown) onChange((shown = now))
  }
  function measure() {
    const s = (size = plates[0].el.offsetWidth)
    gap = s * (innerWidth < 760 ? 0.98 : 1.1)
    radius = Math.max(innerWidth * 1.05, s * 2.6)
    paint()
  }
  new ResizeObserver(measure).observe(stage)
  measure()

  const go = (to, duration = 1.1) => gsap.to(at, { pos: to, duration: still ? 0 : duration, ease: 'glide', overwrite: true, onUpdate: paint, onComplete: paint })
  const step = (d) => go(Math.round(at.pos) + d)

  let drag
  stage.addEventListener('pointerdown', (e) => {
    if (e.button) return
    gsap.killTweensOf(at)
    drag = { x: e.clientX, from: at.pos, v: 0, last: e.clientX, t: e.timeStamp, moved: false }
  })
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return
    const dx = e.clientX - drag.x
    if (!drag.moved && Math.abs(dx) < 6) return
    if (!drag.moved) { drag.moved = true; stage.setPointerCapture(e.pointerId); stage.classList.add('dragging') }
    const dt = Math.max(1, e.timeStamp - drag.t)
    drag.v = drag.v * 0.7 + ((e.clientX - drag.last) / dt) * 0.3
    drag.last = e.clientX
    drag.t = e.timeStamp
    at.pos = drag.from - dx / gap
    paint()
  })
  const drop = (e) => {
    if (!drag) return
    const { moved, v, from } = drag
    drag = null
    stage.classList.remove('dragging')
    if (moved) return go(Math.max(Math.round(from) - 2, Math.min(Math.round(from) + 2, Math.round(at.pos - (v * 220) / gap))))
    if (e.type !== 'pointerup') return go(Math.round(at.pos))
    const off = e.clientX - stage.getBoundingClientRect().left - stage.clientWidth / 2
    go(Math.round(at.pos) + (Math.abs(off) < gap * 0.55 ? 0 : Math.sign(off)))
  }
  stage.addEventListener('pointerup', drop)
  stage.addEventListener('pointercancel', drop)

  return {
    next: () => step(1),
    prev: () => step(-1),
    /** The plates roll in from the right and their red rims are drawn on. */
    enter() {
      gsap.fromTo(at, { pos: -1.6 }, { pos: 0, duration: 1.9, ease: 'glide', overwrite: true, onUpdate: paint })
      gsap.fromTo(stage.querySelectorAll('.rim circle'), { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 1.8, ease: 'sweep', delay: 0.25, stagger: 0.05 })
    },
  }
}
