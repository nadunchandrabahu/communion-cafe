import { gsap, ScrollTrigger, reveal, steam } from './motion.js'
import Lenis from 'lenis'
import { lockup } from './logo.js'
import { TABLE, FOOD, DRINKS, PICS, THUMBS, dollars } from './menu-data.js'
import { DAYS, clock, status, comingWeek } from '../shared/hours.js'
import { initOrder } from './order.js'
import { initKitchen } from './kitchen.js'
import { initCoffee } from './coffee.js'
import { initPlates } from './plates.js'
import { initWaves, makePour, openDoors } from './pour.js'
import { initStrip } from './strip.js'
import { initDock } from './dock.js'
import { initJump } from './jump.js'

ScrollTrigger.config({ ignoreMobileResize: true }) // the address bar sliding away is not a new layout
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const hover = matchMedia('(hover: hover) and (pointer: fine)').matches
const html = document.documentElement
html.classList.toggle('still', still)
history.scrollRestoration = 'manual'

/* ---------- wordmark ---------- */
// data-logo: "line", "stack", "auto" (stacked on phones, one line on wider screens), or "art" for the bare stacked shapes.
$$('[data-logo]').forEach((s) => {
  const kind = s.dataset.logo, { box, art } = lockup(kind === 'stack' || kind === 'art' || (kind === 'auto' && innerWidth < 760))
  if (kind !== 'art') s.setAttribute('viewBox', box)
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
  lenis = new Lenis({ autoRaf: false, lerp: 0.1 })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((t) => lenis.raf(t * 1000))
}
const toTop = () => (lenis ? lenis.scrollTo(0, { immediate: true, force: true }) : scrollTo(0, 0))
const glideTo = (el, offset = 0) => lenis
  ? lenis.scrollTo(el, { offset, duration: 1.1, easing: gsap.parseEase('sweep') })
  : scrollTo(0, el.getBoundingClientRect().top + scrollY + offset)

/* ---------- plates on the arc ---------- */
const words = [$('.dish-name'), $('.dish-text'), $('.dish-price')]
let dishMove
function paintDish(i, first) {
  const d = TABLE[i]
  const set = () => {
    words[0].textContent = d.name
    words[1].textContent = d.text
    words[2].textContent = `$${d.price}`
  }
  if (first || still) return set()
  dishMove?.kill()
  dishMove = gsap.timeline()
    .to(words, { y: -10, opacity: 0, duration: 0.18, ease: 'power2.in' })
    .add(set)
    .fromTo(words, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.05 })
}
paintDish(0, true)
const plates = initPlates($('.plates-arc'), TABLE, { still, onChange: paintDish })
$('[data-next]').onclick = plates.next
$('[data-prev]').onclick = plates.prev
$('.plates-ctl').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') plates.next()
  if (e.key === 'ArrowLeft') plates.prev()
})

initStrip($('.strip'))
const dock = initDock($('.dock'), { still })
if (still) $$('[data-pour] path').forEach((p) => p.setAttribute('d', 'M0 101V50Q25 20 50 50T100 50V101Z'))
else initWaves(document, () => lenis.velocity)

/* ---------- footer: uncovered as the page lifts away ---------- */
// It sits underneath the page, so when someone tabs into it, bring it into view.
const toEnd = () => (lenis ? lenis.scrollTo(html.scrollHeight, { immediate: true, force: true }) : scrollTo(0, html.scrollHeight))
$('.foot').addEventListener('focusin', () => requestAnimationFrame(toEnd))

/* ---------- scroll scenes, rebuilt for each page ---------- */
let ctx
function buildScroll(page, wait) {
  ctx?.revert()
  html.classList.remove('covered')
  if (still) return
  ctx = gsap.context(() => {
    const root = $(`[data-page="${page}"]`)
    reveal(root, wait)
    gsap.from('.foot-word path', { yPercent: 60, stagger: { each: 0.05, from: 'center' }, ease: 'none', scrollTrigger: { trigger: '#main', start: 'bottom bottom', end: 'max', scrub: 0.6 } })
    if (page !== 'home') return

    // Opening: the photo eases back while the coffee pours over it.
    ScrollTrigger.create({ trigger: '.say', start: 'top top', end: 'max', toggleClass: { targets: html, className: 'covered' } })
    gsap.to('.hero-photo img, .hero-photo canvas', { yPercent: 7, ease: 'none', scrollTrigger: { trigger: '.say', start: 'top bottom', end: 'top top', scrub: true } })
    $$('.steam').forEach(steam)

    ScrollTrigger.create({ trigger: '.plates-arc', start: 'top 78%', once: true, onEnter: plates.enter })

    const count = $('[data-count]'), n = { v: 0 }
    gsap.to(n, { v: +count.dataset.count, duration: 1.6, ease: 'power3.out', onUpdate: () => { count.textContent = n.v.toFixed(1) }, scrollTrigger: { trigger: count, start: 'top 85%', once: true } })
    gsap.fromTo('.ringed path', { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 2.2, delay: 0.5, ease: 'sweep', scrollTrigger: { trigger: count, start: 'top 80%', once: true } })
    gsap.fromTo('.talk-photo img', { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.talk', start: 'top bottom', end: 'bottom top', scrub: true } })

    // The heading starts whole. The table opens from a slit between its two lines and pushes them apart.
    const [a, b] = $$('.room h2 span'), stage = $('.room-stage')
    const open = { duration: 0.72, ease: 'power2.inOut' }
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.room', start: 'top top', end: 'bottom bottom', scrub: 0.4, invalidateOnRefresh: true } })
      .fromTo('.room-photo', { clipPath: 'inset(50% 22% 50% 22% round 1.5rem)' }, { clipPath: 'inset(0% 0% 0% 0% round 0rem)', ...open }, 0)
      .fromTo('.room-photo img', { scale: 1.25 }, { scale: 1, duration: 0.72 }, 0)
      .fromTo(a, { y: () => stage.offsetHeight / 2 - a.offsetTop - a.offsetHeight }, { y: () => -a.offsetTop - a.offsetHeight, ...open }, 0)
      .fromTo(b, { y: () => stage.offsetHeight / 2 - b.offsetTop }, { y: () => stage.offsetHeight - b.offsetTop, ...open }, 0)
      .to({}, { duration: 0.28 })

    gsap.from('.crew .strip-panel', { clipPath: 'inset(100% 0% 0% 0% round 1.25rem)', duration: 1.2, stagger: 0.07, scrollTrigger: { trigger: '.strip', start: 'top 80%', once: true } })
    gsap.from('.why .rim circle', { strokeDashoffset: 1.02, duration: 1.8, stagger: 0.15, ease: 'sweep', scrollTrigger: { trigger: '.why-plate', start: 'top 75%', once: true } })
    gsap.fromTo('.why-plate img', { rotation: -14 }, { rotation: 8, ease: 'none', scrollTrigger: { trigger: '.why', start: 'top bottom', end: 'bottom top', scrub: 0.5 } })
    gsap.fromTo('.hours-photo img', { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: '.hours', start: 'top bottom', end: 'bottom top', scrub: true } })
  })
  ScrollTrigger.refresh()
}

/* ---------- menu page ---------- */
const row = (it) => `<li${PICS[it.id] ? ` data-img="${PICS[it.id]}"` : ''}>
  ${PICS[it.id] ? `<img src="${THUMBS[it.id]}" alt="" width="72" height="72" loading="lazy">` : ''}
  <div><h3>${it.name}</h3>${it.desc ? `<p>${it.desc}</p>` : ''}</div><span class="price">${it.show ?? dollars(it.price)}</span></li>`
const group = (g) => `<section class="group"><h2>${g.title}</h2><ul>${[...g.items, ...(g.extras ?? [])].map(row).join('')}</ul></section>`
const [eggs, rolls, salads, sides] = FOOD.map(group)
$('[data-food]').innerHTML = `<div>${eggs}${sides}</div><div>${rolls}${salads}</div>`
$('[data-drinks]').innerHTML = DRINKS.map((g) => group({ ...g, title: `${g.title} drinks` }).replace(/h3>/g, 'h4>').replace(/h2>/g, 'h3>')).join('')

// With a mouse, the dish you point at is served beside its line, over the other column.
if (hover) {
  const plate = $('.served'), img = $('img', plate), body = $('[data-menu-body]')
  const x = gsap.quickTo(plate, 'x', { duration: still ? 0 : 0.6, ease: 'power3' }), y = gsap.quickTo(plate, 'y', { duration: still ? 0 : 0.6, ease: 'power3' })
  let on = null, px = 0
  body.addEventListener('pointermove', (e) => {
    const li = e.target.closest('li[data-img]'), half = plate.offsetWidth / 2
    if (li) {
      const r = li.getBoundingClientRect()
      px = r.left < innerWidth / 3 ? Math.min(innerWidth - half - 16, r.right + half + 12) : Math.max(half + 16, r.left - half - 12)
      px += (e.clientX - r.left - r.width / 2) * 0.06
    }
    const py = Math.min(innerHeight - half - 16, Math.max(half + 16, e.clientY))
    if (li && !on) gsap.set(plate, { x: px, y: py })
    x(px)
    y(py)
    if (li === on) return
    on = li
    if (li) img.src = li.dataset.img
    gsap.to(plate, { scale: li ? 1 : 0, rotation: li ? 0 : -50, duration: still ? 0 : 0.7, overwrite: 'auto' })
  })
  const away = () => { on = null; gsap.to(plate, { scale: 0, rotation: -50, duration: still ? 0 : 0.5, overwrite: 'auto' }) }
  body.addEventListener('pointerleave', away)
  addEventListener('hashchange', away)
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
$$('.jump').forEach((n) => initJump(n, glideTo))
const pour = makePour($('.pour'))
let busy = false
async function changePage(page) {
  busy = true
  lenis?.stop()
  await pour(() => show(page, 0.35))
  lenis?.start()
  busy = false
}
let coffee
function wakeCoffee() {
  if (coffee || still) return
  coffee = initCoffee($('.hero-photo canvas')).catch((e) => console.warn('Coffee effect unavailable, showing the photo', e))
}

let current
function show(page, wait = 0.1) {
  live[current]?.hide()
  current = page
  document.body.dataset.at = page
  $$('.page').forEach((p) => (p.hidden = p.dataset.page !== page))
  dock.set(page)
  document.title = TITLES[page]
  toTop()
  lenis?.resize()
  buildScroll(page, wait)
  if (page === 'home') wakeCoffee()
  live[page]?.show(query())
}
addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href^="#"]')
  if (!a) return
  if (a.classList.contains('skip')) { e.preventDefault(); return $('#main').focus() }
  if (busy) return e.preventDefault()
  if (a.getAttribute('href') === (location.hash || '#/')) {
    e.preventDefault()
    lenis ? lenis.scrollTo(0, { duration: 1.5, easing: gsap.parseEase('sweep') }) : toTop()
  }
})
async function onRoute() {
  if (busy) return
  if (route() === current) return live[current]?.show(query())
  if (still) show(route())
  else await changePage(route())
  $('#main').focus({ preventScroll: true })
  if (route() !== current) onRoute()
}
addEventListener('hashchange', onRoute)
const opening = html.classList.contains('intro')
show(route(), opening ? 1.75 : 0.15)
// Scrolling wants exact time, but the opening should wait for a busy page instead of skipping ahead.
const exactTime = () => lenis && gsap.ticker.lagSmoothing(0)
if (opening) openDoors($('.doors'), () => coffee?.then((c) => setTimeout(() => c?.stir(), 500))).then(exactTime)
else {
  coffee?.then((c) => c?.stir())
  setTimeout(exactTime, 1500)
}
document.fonts.ready.then(() => ScrollTrigger.refresh())
addEventListener('load', () => ScrollTrigger.refresh())
