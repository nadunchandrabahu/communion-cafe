// Checks an order and works out what it costs. Runs in the browser for display and
// again on the server, which never trusts a price sent by a phone.
import { ITEMS } from './catalog.js'
import { dayRate } from './hours.js'

export const TABLES = 20 // highest table number in the cafe
export const CARD_RATE = 0.0155
const MAX_LINES = 40, MAX_QTY = 12

/** Where staff can move an order from each step. */
export const NEXT = { paid: ['making'], making: ['ready', 'paid'], ready: ['done', 'making'] }

export class OrderError extends Error {}
const bad = (m) => { throw new OrderError(m) }
export const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n)

/** line: { id, qty, picks: { optionId: [choiceId] }, note } */
export function priceLine(line) {
  const item = ITEMS.get(line?.id) ?? bad('Something in your order is no longer on the menu. Remove it and try again.')
  const qty = line.qty
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) bad(`You can order up to ${MAX_QTY} of each item.`)
  let each = item.price
  const picks = {}, chosen = []
  for (const o of item.options ?? []) {
    const ids = [...new Set(Array.isArray(line.picks?.[o.id]) ? line.picks[o.id] : [])]
    if (!o.many && ids.length !== 1) bad(`Choose an option for ${item.name}.`)
    if (ids.length) picks[o.id] = ids
    for (const id of ids) {
      const c = o.choices.find((x) => x.id === id) ?? bad(`Choose an option for ${item.name}.`)
      each += c.price
      chosen.push(c.label)
    }
  }
  return { id: item.id, name: item.name, qty, picks, chosen, note: clean(line.note, 140), each, total: each * qty }
}

export function priceOrder(lines, now = new Date()) {
  if (!Array.isArray(lines) || !lines.length) bad('Your order is empty.')
  if (lines.length > MAX_LINES) bad('That’s a big order. Please order at the counter so we can help.')
  const priced = lines.map(priceLine)
  const subtotal = priced.reduce((a, l) => a + l.total, 0)
  const day = dayRate(now)
  const dayFee = Math.round(subtotal * day.rate)
  const cardFee = Math.round((subtotal + dayFee) * CARD_RATE)
  return { lines: priced, subtotal, dayLabel: day.label, dayFee, cardFee, total: subtotal + dayFee + cardFee }
}

/** place: { table: 7 } or { counter: true } */
export function checkPlace(place) {
  if (place?.counter === true) return 0
  const t = place?.table
  if (!Number.isInteger(t) || t < 1 || t > TABLES) bad(`Enter your table number, from 1 to ${TABLES}.`)
  return t
}
