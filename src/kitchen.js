// Staff screen. Only paid orders ever reach it.
import { api, openBoard } from './api.js'
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const COLS = [['paid', 'New', 'making', 'Start making'], ['making', 'Making', 'ready', 'Ready'], ['ready', 'Ready', 'done', 'Handed over']]

export function initKitchen() {
  const root = document.querySelector('[data-page="kitchen"]'), board = root.querySelector('.board'), form = root.querySelector('form'), msg = root.querySelector('.error')
  let code = sessionStorage.getItem('communion-kitchen') ?? '', timer, known, audio, on = false
  function ding() {
    if (!audio) return
    ;[880, 1320].forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.16
      o.frequency.value = f
      g.gain.setValueAtTime(0.25, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.5)
      o.connect(g).connect(audio.destination)
      o.start(t)
      o.stop(t + 0.5)
    })
  }
  const ago = (t) => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? 'just now' : `${m} min` }
  const card = (o, [, , next, label]) => `<li class="chit"><header><strong>${o.number}</strong><span>${o.table ? `Table ${o.table}` : 'Counter'}<br>${esc(o.name)}</span><time>${ago(o.paidAt)}</time></header>
    <ul>${o.lines.map((l) => `<li><b>${l.qty} × ${esc(l.name)}</b>${l.chosen.length ? `<span>${esc(l.chosen.join(', '))}</span>` : ''}${l.note ? `<em>${esc(l.note)}</em>` : ''}</li>`).join('')}</ul>
    <p>${o.demo ? 'Demo, not paid' : `Paid $${(o.total / 100).toFixed(2)}`}</p><button class="btn wide" data-id="${o.id}" data-to="${next}">${label}</button></li>`
  function paint(orders) {
    const fresh = new Set(orders.map((o) => o.id))
    if (known && orders.some((o) => !known.has(o.id))) ding()
    known = fresh
    board.innerHTML = COLS.map((c) => { const l = orders.filter((o) => o.status === c[0]); return `<section><h2>${c[1]} <span>${l.length}</span></h2><ul>${l.map((o) => card(o, c)).join('') || '<li class="none">Nothing here</li>'}</ul></section>` }).join('')
  }
  async function tick() {
    clearTimeout(timer)
    if (!on) return
    try {
      paint(await api.board(code))
      form.hidden = true
      board.hidden = false
      msg.textContent = ''
      root.querySelector('.offline').textContent = ''
    } catch (e) {
      if (e.code === 401 || e.code === 429) {
        sessionStorage.removeItem('communion-kitchen')
        form.hidden = false
        board.hidden = true
        msg.textContent = code ? e.message : ''
        return
      }
      root.querySelector('.offline').textContent = 'Not connected. New orders may be missing. Trying again.'
    }
    timer = setTimeout(tick, 4000)
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    audio ??= new AudioContext()
    code = form.code.value.trim()
    sessionStorage.setItem('communion-kitchen', code)
    tick()
  })
  board.addEventListener('click', async (e) => {
    audio ??= new AudioContext()
    const b = e.target.closest('[data-id]')
    if (!b) return
    b.disabled = true
    try { await api.move(b.dataset.id, b.dataset.to, code) } catch (err) { root.querySelector('.offline').textContent = err.message }
    tick()
  })
  return { show() { on = true; if (code || openBoard) tick() }, hide() { on = false; clearTimeout(timer) } }
}
