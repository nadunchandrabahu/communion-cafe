// Order at the table: menu, docket, payment and progress.
import gsap from 'gsap'
import { FOOD, DRINKS, THUMBS, dollars } from './menu-data.js'
import { ITEMS } from '../shared/catalog.js'
import { priceLine, priceOrder, TABLES } from '../shared/pricing.js'
import { api } from './api.js'

const $ = (s, r = document) => r.querySelector(s)
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const money = (n) => `$${(n / 100).toFixed(2)}`
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private window: the order still works until the tab closes */ } },
}

export function initOrder({ still, go, scrollTop }) {
  const root = $('[data-page="order"]'), list = $('[data-order-menu]'), docket = $('.docket'), dialog = $('.pick'), bar = $('.order-bar')
  const shopView = $('.order-shop'), doneView = $('.order-done')
  let cart = store.get('communion-cart', []).filter((l) => { try { priceLine(l); return true } catch { return false } })
  let who = { table: '', counter: false, name: '', ...store.get('communion-who', {}) }
  let config, busy = false, poll

  /* menu */
  const row = (i) => `<li><button class="item" data-id="${i.id}">
    ${THUMBS[i.id] ? `<img src="${THUMBS[i.id]}" alt="" width="72" height="72" loading="lazy">` : ''}
    <span class="item-text"><strong>${i.name}</strong>${i.desc ? `<span>${i.desc}</span>` : ''}</span>
    <span class="price">${i.show ?? dollars(i.price)}</span><span class="plus" aria-hidden="true"></span></button></li>`
  list.innerHTML = [...DRINKS.map((g) => ({ ...g, title: g.title + ' drinks' })), ...FOOD]
    .map((g) => `<section class="group"><h2>${g.title}</h2><ul>${g.items.map(row).join('')}</ul></section>`).join('')

  /* choosing options */
  let item, qty
  const picksFrom = (f) => Object.fromEntries((item.options ?? []).map((o) => [o.id, new FormData(f).getAll(o.id)]))
  function open(id) {
    item = ITEMS.get(id)
    qty = 1
    dialog.innerHTML = `<form method="dialog">
      <button type="button" class="round close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <div class="pick-head">${THUMBS[id] ? `<img class="pick-plate" src="${THUMBS[id]}" alt="" width="96" height="96">` : ''}<div><h2 id="pick-h">${item.name}</h2>${item.desc ? `<p>${item.desc}</p>` : ''}</div></div>
      ${(item.options ?? []).map((o) => `<fieldset><legend>${o.label}</legend><div class="chips">${o.choices.map((c, n) => `
        <label><input type="${o.many ? 'checkbox' : 'radio'}" name="${o.id}" value="${c.id}"${!o.many && !n ? ' checked' : ''}><span>${c.label}${c.price ? ` +$${dollars(c.price)}` : ''}</span></label>`).join('')}</div></fieldset>`).join('')}
      <label class="field">Anything we should know?<input name="note" maxlength="140" autocomplete="off" placeholder="No onion, extra hot"></label>
      <p class="fine">For allergies, please talk to us at the counter before you order.</p>
      <div class="pick-foot"><div class="step"><button type="button" data-q="-1" aria-label="One less">−</button><output>1</output><button type="button" data-q="1" aria-label="One more">+</button></div>
      <button class="btn" value="add"></button></div></form>`
    const f = $('form', dialog)
    const paint = () => {
      $('output', f).textContent = qty
      $('.btn', f).textContent = `Add for ${money(priceLine({ id, qty, picks: picksFrom(f) }).total)}`
    }
    f.addEventListener('change', paint)
    f.addEventListener('click', (e) => {
      const q = e.target.closest('[data-q]')
      if (q) { qty = Math.min(12, Math.max(1, qty + +q.dataset.q)); paint() }
      if (e.target.closest('.close')) dialog.close()
    })
    f.addEventListener('submit', () => { const from = ($('.pick-plate', f) ?? $('.btn', f)).getBoundingClientRect(); add({ id, qty, picks: picksFrom(f), note: new FormData(f).get('note').trim() }, from) })
    paint()
    dialog.showModal()
    const plate = $('.pick-plate', f)
    if (plate && !still) gsap.from(plate, { x: -70, rotation: -150, scale: 0.72, duration: 1.1, ease: 'glide' }) // rolls in
  }
  list.addEventListener('click', (e) => { const b = e.target.closest('.item'); if (b) open(b.dataset.id) })
  dialog.addEventListener('click', (e) => e.target === dialog && dialog.close())

  const same = (a, b) => a.id === b.id && a.note === b.note && JSON.stringify(a.picks) === JSON.stringify(b.picks)
  // What you add travels to the order: the bar on phones, the docket on wider screens.
  function fly(id, from) {
    const to = [bar, $('h2', docket)].map((e) => e.getBoundingClientRect())[bar.offsetWidth && !bar.classList.contains('tucked') ? 0 : 1]
    const el = document.createElement('div'), size = 72
    el.className = 'flying'
    if (THUMBS[id]) el.style.backgroundImage = `url("${THUMBS[id]}")`
    el.popover = 'manual' // sits above the options sheet while that closes
    root.append(el)
    el.showPopover?.()
    const x = from.left + from.width / 2 - size / 2, y = from.top + from.height / 2 - size / 2
    gsap.set(el, { x, y })
    gsap.timeline({ onComplete: () => el.remove() })
      .to(el, { x: to.left + 34 - size / 2, duration: 0.75, ease: 'power1.inOut' }, 0)
      .to(el, { y: Math.min(y, to.top) - 50, duration: 0.3, ease: 'power2.out' }, 0)
      .to(el, { y: to.top + to.height / 2 - size / 2, duration: 0.45, ease: 'power2.in' }, 0.3)
      .to(el, { rotation: 220, scale: 0.4, duration: 0.75, ease: 'power1.in' }, 0)
      .fromTo([docket, bar], { y: 0 }, { keyframes: { y: [0, 7, 0] }, duration: 0.5, ease: 'power2.out' }, 0.72)
  }
  function add(l, from) {
    const old = cart.find((x) => same(x, l))
    if (old) old.qty = Math.min(12, old.qty + l.qty)
    else cart.push(l)
    changed()
    if (!still) fly(l.id, from)
  }
  function changed() { store.set('communion-cart', cart); paintDocket() }

  /* docket */
  function paintDocket(error = '') {
    const n = cart.reduce((a, l) => a + l.qty, 0)
    bar.hidden = !n
    if (!n) {
      docket.innerHTML = '<h2>Your order</h2><p>Tap anything on the menu to start.</p>'
      return
    }
    const o = priceOrder(cart)
    const pics = [...new Set(cart.map((l) => l.id))].filter((id) => THUMBS[id]).slice(-3)
    bar.innerHTML = `<span>${pics.map((id) => `<img src="${THUMBS[id]}" alt="" width="30" height="30">`).join('')}${n} ${n === 1 ? 'item' : 'items'}</span><strong>Review order, ${money(o.total)}</strong>`
    docket.innerHTML = `<h2>Your order</h2>
      <ul class="lines">${o.lines.map((l, i) => `<li><div><strong>${l.name}</strong>${l.chosen.length ? `<span>${l.chosen.join(', ')}</span>` : ''}${l.note ? `<span>“${esc(l.note)}”</span>` : ''}</div>
        <span class="money">${money(l.total)}</span>
        <div class="step"><button data-i="${i}" data-d="-1" aria-label="One less ${l.name}">−</button><output>${l.qty}</output><button data-i="${i}" data-d="1" aria-label="One more ${l.name}">+</button></div></li>`).join('')}</ul>
      <dl><dt>Subtotal</dt><dd>${money(o.subtotal)}</dd>${o.dayFee ? `<dt>${o.dayLabel}</dt><dd>${money(o.dayFee)}</dd>` : ''}
        <dt>Card surcharge (1.55%)</dt><dd>${money(o.cardFee)}</dd><dt class="total">Total</dt><dd class="total">${money(o.total)}</dd></dl>
      <form novalidate>
        <fieldset><legend>Where should it go?</legend><div class="chips">
          <label><input type="radio" name="where" value="table"${who.counter ? '' : ' checked'}><span>To my table</span></label>
          <label><input type="radio" name="where" value="counter"${who.counter ? ' checked' : ''}><span>I’ll collect it</span></label></div></fieldset>
        <div class="two"><label class="field"${who.counter ? ' hidden' : ''}>Table number<input name="table" inputmode="numeric" maxlength="2" value="${esc(who.table)}" autocomplete="off"></label>
        <label class="field">Your name<input name="name" maxlength="40" value="${esc(who.name)}" autocomplete="given-name"></label></div>
        <p class="error" role="alert">${esc(error)}</p>
        <button class="btn wide"${busy ? ' disabled' : ''}>${busy ? 'One moment' : config?.mode === 'demo' ? `Pay ${money(o.total)} (demo)` : `Pay ${money(o.total)}`}</button>
        <p class="fine">${config?.mode === 'demo' ? 'This is a demo. No money is taken and no card is needed. Anyone with this link can see the staff screen, so a first name is plenty.' : 'You’ll pay on Stripe’s secure page. We start making your order once the payment goes through.'}</p>
      </form>`
  }
  docket.addEventListener('click', (e) => {
    const b = e.target.closest('[data-d]')
    if (!b) return
    const l = cart[b.dataset.i]
    l.qty = Math.min(12, l.qty + +b.dataset.d)
    if (l.qty < 1) cart.splice(b.dataset.i, 1)
    changed()
    $(`[data-i="${b.dataset.i}"][data-d="${b.dataset.d}"]`, docket)?.focus()
  })
  docket.addEventListener('input', (e) => {
    const f = new FormData(e.target.form)
    who = { counter: f.get('where') === 'counter', table: f.get('table').replace(/\D/g, ''), name: f.get('name') }
    store.set('communion-who', who)
    if (e.target.name === 'where') { paintDocket(); $('[name=where]:checked', docket).focus() }
  })
  docket.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (busy) return
    const t = +who.table
    if (!who.counter && !(t >= 1 && t <= TABLES)) { paintDocket(`Enter your table number, from 1 to ${TABLES}.`); return $('[name=table]', docket).focus() }
    if (!who.name.trim()) { paintDocket('Tell us your name so we can find you.'); return $('[name=name]', docket).focus() }
    busy = true
    paintDocket()
    try {
      const o = await api.create({ lines: cart, place: who.counter ? { counter: true } : { table: t }, name: who.name })
      if (o.url) return location.assign(o.url) // Stripe; the cart is kept until payment is confirmed
      await api.demoPay(o.id)
      busy = false
      go(`#/order?id=${o.id}`)
    } catch (err) {
      busy = false
      paintDocket(err.message)
    }
  })
  addEventListener('pageshow', (e) => { if (e.persisted) { busy = false; paintDocket() } })
  bar.addEventListener('click', () => docket.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }))

  // The bar is only useful while the docket itself is off screen.
  new IntersectionObserver(([e]) => bar.classList.toggle('tucked', e.isIntersecting), { rootMargin: '0px 0px -120px' }).observe(docket)

  /* after payment */
  const STEPS = [['paid', 'Received'], ['making', 'Being made'], ['ready', 'Ready']]
  let seen = ''
  function paintDone(o) {
    if (o.status === 'unpaid') {
      doneView.innerHTML = `<div class="ticket"><h1>Checking your payment</h1><p>This usually takes a few seconds. Keep this page open.</p></div>`
      return
    }
    const at = o.status === 'done' ? 3 : STEPS.findIndex((s) => s[0] === o.status)
    const where = o.table ? `table ${o.table}` : 'the counter'
    const line = [o.demo ? 'This is a demo order. Nothing was charged, and it’s now on the kitchen screen.' : 'Payment received. We’ve sent your order to the kitchen.', 'Your order is being made now.', o.table ? `It’s on its way to ${where}.` : 'It’s ready at the counter.', 'Enjoy, and thanks for sharing the table with us.'][at]
    doneView.innerHTML = `<div class="ticket"><p class="num"><span>Order</span>${o.number}</p><h1>Thank you, ${esc(o.name)}</h1>
      <p role="status">${line}</p>
      <ol class="steps">${STEPS.map(([, l], i) => `<li class="${i <= at ? 'on' : ''}"${i === at ? ' aria-current="step"' : ''}>${l}</li>`).join('')}</ol>
      <ul class="lines">${o.lines.map((l) => `<li><div><strong>${l.qty} × ${l.name}</strong>${l.chosen.length ? `<span>${l.chosen.join(', ')}</span>` : ''}</div><span class="money">${money(l.total)}</span></li>`).join('')}</ul>
      <dl><dt class="total">${o.demo ? 'Total (demo, nothing charged)' : 'Total paid'}</dt><dd class="total">${money(o.total)}</dd></dl>
      <a class="btn" href="#/order">Order something else</a></div>`
    if (!seen && !still) gsap.from($('.ticket', doneView), { y: 70, opacity: 0, rotationX: -24, transformOrigin: '50% 0', transformPerspective: 1200, duration: 1.4, ease: 'glide' })
    seen = o.id
  }
  let run = 0
  async function follow(id) {
    let wait = 0
    const mine = ++run
    const tick = async () => {
      if (mine !== run) return
      // Phones in pockets don't need updates. Catch up as soon as the page is looked at again.
      if (document.hidden) return document.addEventListener('visibilitychange', tick, { once: true })
      try {
        const o = await api.view(id, wait++ > 1)
        if (mine !== run) return
        if (o.status !== 'unpaid' && store.get('communion-cleared') !== id) {
          store.set('communion-cleared', id)
          cart = []
          changed()
        }
        paintDone(o)
        if (o.status === 'done') return
      } catch (err) {
        if (mine !== run) return
        if (err.code === 404 || !seen) doneView.innerHTML = `<div class="ticket"><h1>We can’t show that order</h1><p>${esc(err.message)}</p><a class="btn" href="#/order">Back to the menu</a></div>`
        if (err.code === 404) return
      }
      poll = setTimeout(tick, seen ? 5000 : 2000)
    }
    tick()
  }

  /** Called by the router each time this page is shown. */
  return {
    async show(q) {
      clearTimeout(poll)
      run++
      const id = q.get('id')
      seen = ''
      shopView.hidden = !!id
      doneView.hidden = !id
      const t = +q.get('table')
      if (t >= 1 && t <= TABLES) { who = { ...who, table: String(t), counter: false }; store.set('communion-who', who) }
      paintDocket(q.has('cancelled') ? 'Payment was cancelled. Nothing was charged, and your order is still here.' : '')
      if (id) { doneView.innerHTML = ''; follow(id) }
      try { config ??= await api.config() } catch { config = null }
      const n = $('.order-note', root)
      n.textContent = config?.mode === 'off' ? 'Online ordering isn’t switched on yet. Please order at the counter.' : config && !config.open ? (config.mode === 'demo' ? `Demo. ${config.text}, but you can still try ordering.` : `We’re not taking orders right now. ${config.text}.`) : ''
      if (!id && !q.has('cancelled')) paintDocket()
      scrollTop()
    },
    hide() { clearTimeout(poll); run++; dialog.close() },
  }
}
