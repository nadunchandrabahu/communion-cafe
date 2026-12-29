import { gsap, ScrollTrigger, reveal, FOLLOW } from './motion.js'
import Lenis from 'lenis'
import { lockup } from './logo.js'
import { TABLE, FOOD, DRINKS, PICS, THUMBS, dollars } from './menu-data.js'
import { DAYS, clock, status, comingWeek } from '../shared/hours.js'
import { initOrder } from './order.js'
import { initKitchen } from './kitchen.js'
import crew from './img/crew.webp'
import counter from './img/counter.webp'
import pour from './img/pour.webp'
import latte from './img/latte.webp'
import coffees from './img/coffees.webp'
import calabrese from './img/calabrese-table.webp'
import soda from './img/soda.webp'
import outside from './img/outside.webp'

ScrollTrigger.config({ ignoreMobileResize: true }) // the address bar sliding away is not a new layout
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const hover = matchMedia('(hover: hover)').matches
document.documentElement.classList.toggle('still', still)
history.scrollRestoration = 'manual'

/* ---------- wordmark ---------- */
// data-logo: "line", "stack", or "auto" (stacked on phones, one line on wider screens).
$$('svg[data-logo]').forEach((s) => {
  const kind = s.dataset.logo, { box, art } = lockup(kind === 'stack' || (kind === 'auto' && innerWidth < 760))
  s.setAttribute('viewBox', box)
  s.innerHTML = art
})

/* ---------- opening hours ---------- */
function paintHours() {
  const s = status()
  $$('[data-status]').forEach((e) => {
    e.textContent = s.text
    e.classList.toggle('is-open', s.open)
  })
  const week = comingWeek()
  const rows = [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const { hours: h, special, today } = week[d]
    return `<tr${today ? ' class="today" aria-current="date"' : ''}><th scope="row">${DAYS[d]}${special ? ' <small>holiday hours</small>' : ''}</th><td>${h ? `${clock(h[0])} to ${clock(h[1])}` : 'Closed'}</td></tr>`
  })
  $$('[data-hours]').forEach((e) => (e.innerHTML = `<table><caption class="sr">Opening hours</caption><tbody>${rows.join('')}</tbody></table>`))
}
paintHours()
setInterval(paintHours, 60000)

/* ---------- smooth scroll ---------- */
let lenis
if (!still) {
  lenis = new Lenis({ autoRaf: false, lerp: 0.09 })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((t) => lenis.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
}
const toTop = () => (lenis ? lenis.scrollTo(0, { immediate: true, force: true }) : scrollTo(0, 0))

/* ---------- 3D scenes ---------- */
// Loaded only on the home page, one after another, so ordering stays quick on a phone.
const hero = { p: 0 }, bread = { p: still ? 1 : 0 }
const words = [$('.dish-name'), $('.dish-text'), $('.dish-price')]
let dishMove
function paintDish(i, first) {
  const d = TABLE[i]
  const set = () => {
    $('.dish-name').textContent = d.name
    $('.dish-text').textContent = d.text
    $('.dish-price').textContent = `$${d.price}`
  }
  if (first || still) return set()
  dishMove?.kill()
  dishMove = gsap.timeline()
    .to(words, { y: -14, opacity: 0, duration: 0.24, stagger: 0.03, ease: 'power2.in' })
    .add(set)
    .fromTo(words, { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 1, stagger: 0.07 })
}
paintDish(0, true)
let shownDish = 0, wantEnter = false
const turnTo = (d) => paintDish((shownDish = (shownDish + d + TABLE.length) % TABLE.length))
let susan = { next: () => turnTo(1), prev: () => turnTo(-1), enter: () => { wantEnter = true } }
$('[data-next]').onclick = () => susan.next()
$('[data-prev]').onclick = () => susan.prev()
$('.susan-copy').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') susan.next()
  if (e.key === 'ArrowLeft') susan.prev()
})

const quiet = (ms) => new Promise((r) => {
  const go = () => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 600 }) : setTimeout(r, 60))
  const t = setTimeout(go, ms)
  addEventListener('scroll', () => { clearTimeout(t); go() }, { once: true, passive: true })
})
let started = false
async function loadScenes() {
  if (started) return
  started = true
  await new Promise((ready) => import('./hero.js').then(({ initHero }) => initHero($('.hero-canvas'), {
    still, state: hero, onReady: () => { document.documentElement.classList.add('gl'); ready() },
  })).catch((e) => { console.warn('3D hero unavailable, showing the flat wordmark', e); ready() }))
  await quiet(2600) // let the cup finish arriving
  try {
    const { initSusan } = await import('./susan.js')
    susan = initSusan($('.susan-canvas'), { still, onChange: paintDish })
    if (shownDish) paintDish(0, true)
    if (wantEnter) susan.enter()
  } catch { $('.susan').classList.add('flat') }
  await quiet(200)
  try { (await import('./bread.js')).initBread($('.why-bread'), { state: bread }) } catch { $('.why').classList.add('flat') }
}

/* ---------- the hall: photos drift past in depth ---------- */
// x and y are offsets from centre in % of the stage, z is starting depth.
const HALL = [
  { src: coffees, alt: 'Two coffees on an outdoor table in the sun', x: -31, y: 8, z: 500 },
  { src: crew, alt: 'Three of the team making coffee together', x: 31, y: -6, z: 1300 },
  { src: latte, alt: 'A latte being set down on the counter', x: -30, y: -14, z: 2250 },
  { src: counter, alt: 'The counter, with the team in burgundy shirts', x: 29, y: 12, z: 3050 },
  { src: calabrese, alt: 'Calabrese eggs with toast and a coffee', x: -33, y: 12, z: 3900 },
  { src: pour, alt: 'Pouring milk behind the counter', x: 31, y: -10, z: 4700 },
  { src: soda, alt: 'Finishing a cold drink with fresh herbs', x: -29, y: -8, z: 5500 },
  { src: outside, alt: 'Tables outside the cafe', x: 30, y: 10, z: 6200, wide: true },
]
const space = $('.hall-space')
HALL.forEach((h) => {
  h.el = Object.assign(document.createElement('img'), { src: h.src, alt: h.alt, loading: 'lazy', decoding: 'async' })
  if (h.wide) h.el.className = 'wide'
  space.append(h.el)
})
function paintHall(p) {
  const w = innerWidth, travel = p * 7000, narrow = w < 760
  for (const h of HALL) {
    const z = travel - h.z
    const vis = z > -3000 && z < 850
    h.el.style.visibility = vis ? 'visible' : 'hidden'
    if (!vis) continue
    const o = Math.min(1, ((z + 3000) / 2900) ** 2.4) * Math.min(1, Math.max(0, (850 - z) / 300))
    // Distant photos sit wider than true perspective, which keeps the middle clear for the words.
    const x = (h.x / 100) * w * (narrow ? 0.72 : 1.12) * (1 + Math.max(0, -z) / 2100), y = ((narrow ? Math.sign(h.y) * (25 + Math.abs(h.y) * 0.4) : h.y) / 100) * innerHeight // on phones, above and below the words
    h.el.style.opacity = o
    h.el.style.transform = `translate(-50%,-50%) translate3d(${x}px,${y}px,${z}px) rotateY(${h.x > 0 ? -16 : 16}deg)`
  }
}

/* ---------- nav: steps aside going down, returns as a solid bar going up ---------- */
const nav = $('.nav')
let lastY = 0
addEventListener('scroll', () => {
  const y = scrollY
  if (Math.abs(y - lastY) < 6 && y > 60) return
  nav.classList.toggle('away', y > 60 && y > lastY)
  nav.classList.toggle('bar', y > 60)
  lastY = y
}, { passive: true })
nav.addEventListener('focusin', () => nav.classList.remove('away'))

/* ---------- scroll scenes, rebuilt for each page ---------- */
let ctx
function buildScroll(page, wait) {
  ctx?.revert()
  ctx = gsap.context(() => {
    const root = $(`[data-page="${page}"]`)
    if (!still) {
      reveal(root, wait)
      gsap.from('.foot-word path', { yPercent: 115, stagger: 0.06, ease: 'power2.out', scrollTrigger: { trigger: '.foot-word', start: 'top 100%', end: 'bottom 98%', scrub: FOLLOW } })
      $$('.sign', root).forEach((s) => {
        gsap.fromTo(s, { rotationX: -58 }, { rotationX: 0, duration: 1.9, scrollTrigger: { trigger: s, start: 'top 80%' } })
      })
    }
    if (page === 'menu') ScrollTrigger.create({ trigger: '.menu-body', start: 'top 60%', end: 'bottom top', onUpdate: serveNearest })
    if (page !== 'home') return

    if (still) return
    {
      gsap.to(hero, { p: 1, ease: 'none', scrollTrigger: {
        trigger: '.hero', start: 'top top', end: 'bottom bottom', scrub: FOLLOW,
      } })
      gsap.to('.hero-line, .hero-side', { opacity: 0, y: -40, ease: 'sine.inOut', scrollTrigger: { trigger: '.hero', start: 'top top', end: '24% top', scrub: 0.5 } })
    }

    const st = { trigger: '.hall', start: 'top top', end: 'bottom bottom' }
    const hall = $('.hall'), stage = $('.hall-stage'), table = $('.susan'), plate = $('.hall-plate')
    // Both joins overlap the scene before by one screen, held in place while they appear:
    // the first line surfaces out of the coffee, and the table is revealed inside a plate.
    // The page position is followed with a soft lag; only the pinning is exact.
    const now = { rise: 0, p: 0 }
    let placed = false
    const joins = () => {
      const top = hall.getBoundingClientRect().top, vh = stage.offsetHeight
      const rise = gsap.utils.clamp(0, 1, 1 - top / vh)
      const p = gsap.utils.clamp(0, 1, -top / (hall.offsetHeight - vh))
      gsap.set(stage, { y: Math.min(0, -top) })
      gsap.set(table, { y: p < 1 ? Math.min(0, -table.offsetTop + scrollY) : 0 })
      gsap.to(now, { rise, p, duration: placed ? FOLLOW : 0, ease: 'power3.out', overwrite: true, onUpdate: scene })
      placed = true
    }
    const scene = () => {
      const { rise, p } = now, vh = stage.offsetHeight
      gsap.set(stage, { autoAlpha: gsap.utils.clamp(0, 1, (rise - 0.62) / 0.34) })
      paintHall(rise < 0.999 ? (rise - 1) * 0.12 : p / 0.84)
      const s = Math.max(0, (p - 0.8) / 0.2) ** 1.6
      gsap.set(plate, { scale: s, rotation: (1 - s) * -40 })
      gsap.set(table, { clipPath: p < 0.999 ? `circle(${s * 88}vmax at 50% ${vh / 2}px)` : 'none', visibility: s > 0 ? 'visible' : 'hidden' })
      if (s > 0.12) susan.enter?.()
    }
    ScrollTrigger.create({ trigger: '.hall', start: 'top bottom', end: 'bottom top', onUpdate: joins, onRefresh: joins })
    joins()
    const lines = $$('.hall-lines p')
    const tl = gsap.timeline({ scrollTrigger: { ...st, scrub: FOLLOW } })
    lines.forEach((l, i) => {
      const at = i * 0.27
      if (i) tl.fromTo(l, { opacity: 0, scale: 0.78 }, { opacity: 1, scale: 1, duration: 0.1, ease: 'power3.out' }, at)
      tl.to(l, { opacity: 0, scale: 1.32, duration: 0.085, ease: 'power2.in' }, at + 0.195)
    })
    tl.to({}, { duration: 0.001 }, 0.999)

    const short = matchMedia('(max-height:700px) and (max-width:950px)').matches // same rule as style.css
    gsap.fromTo(bread, { p: 0 }, { p: 1, ease: 'sine.inOut', scrollTrigger: { trigger: '.why', start: short ? 'top 50%' : 'top 15%', end: short ? 'top top' : 'bottom 125%', scrub: 0.5 } })
    gsap.fromTo('.talk-photo:not(.small)', { rotationZ: -7, y: 90 }, { rotationZ: -2, y: -40, ease: 'none', scrollTrigger: { trigger: '.talk', start: 'top bottom', end: 'bottom top', scrub: FOLLOW } })
    gsap.fromTo('.talk-photo.small', { rotationZ: 9, y: 200 }, { rotationZ: 3, y: -120, ease: 'none', scrollTrigger: { trigger: '.talk', start: 'top bottom', end: 'bottom top', scrub: 1.3 } })
  })
  ScrollTrigger.refresh()
}

/* ---------- photos lean toward the pointer ---------- */
if (hover && !still) {
  $$('[data-tilt]').forEach((el) => {
    const img = $('img', el)
    const rx = gsap.quickTo(img, 'rotationX', { duration: 1.1, ease: 'power3' }), ry = gsap.quickTo(img, 'rotationY', { duration: 1.1, ease: 'power3' })
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect()
      ry(((e.clientX - r.left) / r.width - 0.5) * 18)
      rx(((e.clientY - r.top) / r.height - 0.5) * -14)
    })
    el.addEventListener('pointerleave', () => { rx(0); ry(0) })
  })
  $$('.foot-word path').forEach((p) => p.addEventListener('pointerenter', () =>
    gsap.fromTo(p, { scaleY: 0.82, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 1.2, overwrite: 'auto' })))
}

/* ---------- menu page ---------- */
const row = (it) => {
  const img = PICS[it.id]
  return `<li${img ? ` data-img="${img}"` : ''}>
  ${img ? `<img src="${THUMBS[it.id]}" alt="" width="56" height="56" loading="lazy">` : ''}
  <div><h3>${it.name}</h3>${it.desc ? `<p>${it.desc}</p>` : ''}</div><span class="price">${it.show ?? dollars(it.price)}</span></li>`
}
const group = (g) => `<section class="group"><h2>${g.title}</h2><ul>${[...g.items, ...(g.extras ?? [])].map(row).join('')}</ul></section>`
$('[data-food]').innerHTML = FOOD.map(group).join('')
$('[data-drinks]').innerHTML = DRINKS.map((g) => group(g).replace(/h3>/g, 'h4>').replace(/h2>/g, 'h3>')).join('')

const flip = $('.flip'), faces = $$('.face')
let turn = 0, shown = ''
function serve(src) {
  if (!src || src === shown) return
  shown = src
  turn++
  faces[turn % 2].style.backgroundImage = `url("${src}")`
  gsap.to(flip, { rotationY: turn * 180, duration: still ? 0 : 1.1, ease: 'sweep', overwrite: true })
}
const pictured = $$('[data-food] li[data-img]')
serve(pictured[0].dataset.img)
pictured.forEach((li) => li.addEventListener('pointerenter', () => serve(li.dataset.img)))
// Scrolling serves whichever pictured dish is closest to the middle of the screen.
function serveNearest() {
  let best, near = Infinity
  for (const li of pictured) {
    const r = li.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - innerHeight / 2)
    if (d < near) { near = d; best = li }
  }
  serve(best.dataset.img)
}

/* ---------- page change: the burgundy wall tiles flip over ---------- */
const tiles = $('.tiles'), grid = $('.tiles-grid')
let cols = 0, rows = 0
function layTiles() {
  const narrow = innerWidth < 760
  cols = narrow ? 4 : 9
  rows = Math.ceil(innerHeight / ((innerWidth / cols) * 0.5))
  grid.style.gridTemplate = `repeat(${rows},1fr) / repeat(${cols},1fr)`
  grid.innerHTML = '<i></i>'.repeat(cols * rows)
}
let busy = false
async function flipWall(swap, origin) {
  busy = true
  lenis?.stop()
  layTiles()
  const t = [...grid.children]
  const from = origin ? [origin.x / innerWidth, origin.y / innerHeight] : 'center'
  const stagger = { grid: [rows, cols], from, amount: 0.38 }
  tiles.style.visibility = 'visible'
  const mark = $$('svg path', tiles)
  await gsap.timeline()
    .fromTo(t, { rotationX: -92, opacity: 0 }, { rotationX: 0, opacity: 1, duration: 0.6, ease: 'power3.out', stagger })
    .fromTo(mark, { yPercent: 130, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.75, stagger: 0.03 }, 0.3)
  swap()
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  await gsap.timeline()
    .to(mark, { yPercent: -130, opacity: 0, duration: 0.42, stagger: 0.018, ease: 'power3.in' }, 0)
    .to(t, { rotationX: 92, opacity: 0, duration: 0.62, ease: 'power2.inOut', stagger }, 0.2)
  tiles.style.visibility = 'hidden'
  lenis?.start()
  busy = false
}

/* ---------- router ---------- */
const TITLES = { home: 'Communion Cafe, Carlingford', menu: 'Menu | Communion Cafe', visit: 'Visit | Communion Cafe', order: 'Order | Communion Cafe', kitchen: 'Orders | Communion Cafe' }
const route = () => { const r = location.hash.replace(/^#\/?/, '').split('?')[0]; return Object.hasOwn(TITLES, r) ? r : 'home' }
const query = () => new URLSearchParams(location.hash.split('?')[1])
const live = {
  order: initOrder({ still, go: (h) => { location.hash = h }, scrollTop: () => toTop() }),
  kitchen: initKitchen(),
}
// Stripe sends people back with ?order=... or ?cancelled=1. Turn that into our own address.
{
  const back = new URLSearchParams(location.search)
  if (back.has('order')) history.replaceState(null, '', `${location.pathname}#/order?id=${encodeURIComponent(back.get('order'))}`)
  else if (back.has('cancelled')) history.replaceState(null, '', `${location.pathname}#/order?cancelled=1`)
}
let current, click
function show(page, wait = 0.1) {
  live[current]?.hide()
  current = page
  document.body.dataset.at = page
  $$('.page').forEach((p) => (p.hidden = p.dataset.page !== page))
  $$('.nav nav a').forEach((a) => a.getAttribute('href') === `#/${page}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'))
  document.title = TITLES[page]
  toTop()
  lenis?.resize()
  buildScroll(page, wait)
  if (page === 'home') loadScenes()
  live[page]?.show(query())
}
addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href^="#"]')
  if (!a) return
  if (a.classList.contains('skip')) { e.preventDefault(); return $('#main').focus() }
  if (busy) return e.preventDefault()
  click = e.clientX ? { x: e.clientX, y: e.clientY } : null
  if (a.getAttribute('href') === (location.hash || '#/')) {
    e.preventDefault()
    lenis ? lenis.scrollTo(0, { duration: 1.5, easing: gsap.parseEase('sweep') }) : toTop()
  }
})
async function onRoute() {
  if (busy) return
  if (route() === current) return live[current]?.show(query())
  if (still) show(route())
  else await flipWall(() => show(route(), 0.5), click)
  click = null
  $('#main').focus({ preventScroll: true })
  if (route() !== current) onRoute()
}
addEventListener('hashchange', onRoute)
show(route())
document.fonts.ready.then(() => ScrollTrigger.refresh())
addEventListener('load', () => ScrollTrigger.refresh())

