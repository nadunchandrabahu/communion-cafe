// Talks to the ordering server: worker/ on Cloudflare, or netlify/ for the hosted demo. The double-click pitch copy has no server, so there
// (and only there) orders are kept in this browser and always marked as a demo.
import { priceOrder, checkPlace, clean, OrderError } from '../shared/pricing.js'
import { dateKey } from '../shared/hours.js'

async function call(path, data, code) {
  let r
  try {
    r = await fetch('/api' + path, {
      method: data ? 'POST' : 'GET', body: data && JSON.stringify(data),
      headers: { ...(data && { 'Content-Type': 'application/json' }), ...(code && { Authorization: `Bearer ${code}` }) },
    })
  } catch { throw new Error('You seem to be offline. Check your connection and try again.') }
  const out = await r.json().catch(() => ({}))
  if (!r.ok) throw Object.assign(new Error(out.error ?? 'Something went wrong. Please order at the counter.'), { code: r.status })
  return out
}
const server = {
  config: () => call('/config'),
  create: (o) => call('/orders', o),
  view: (id, check) => call(`/orders/${encodeURIComponent(id)}${check ? '?check' : ''}`),
  demoPay: (id) => call(`/orders/${encodeURIComponent(id)}/demo-pay`, {}),
  board: (code) => call('/kitchen/orders', null, code),
  move: (id, status, code) => call(`/kitchen/orders/${encodeURIComponent(id)}`, { status }, code),
}

const KEY = 'communion-demo-orders'
const all = () => JSON.parse(localStorage.getItem(KEY) ?? '[]')
const save = (l) => localStorage.setItem(KEY, JSON.stringify(l.slice(-40)))
const edit = (id, fn) => { const l = all(), o = l.find((x) => x.id === id); if (!o) throw new OrderError('We can’t find that order.'); fn(o, l); save(l); return o }
const pitch = {
  config: async () => ({ mode: 'demo', open: true, text: '' }),
  create: async (o) => {
    const priced = priceOrder(o.lines), table = checkPlace(o.place), name = clean(o.name, 40)
    if (!name) throw new OrderError('Tell us your name so we can find you.')
    const order = { id: crypto.randomUUID(), status: 'unpaid', table, name, demo: true, ...priced }
    save([...all(), order])
    return { id: order.id, total: order.total }
  },
  view: async (id) => edit(id, () => {}),
  demoPay: async (id) => edit(id, (o, l) => {
    const day = dateKey()
    if (o.status === 'unpaid') Object.assign(o, { number: Math.max(0, ...l.filter((x) => x.day === day).map((x) => x.number)) + 1, day, status: 'paid', paidAt: Date.now() })
  }),
  board: async () => all().filter((o) => ['paid', 'making', 'ready'].includes(o.status)),
  move: async (id, status) => edit(id, (o) => { o.status = status }),
}
const isPitch = import.meta.env.MODE === 'static'
/** Demos show the staff screen without a code. The real site always asks for one. */
export const openBoard = isPitch || import.meta.env.MODE === 'netlify'
export const api = isPitch ? pitch : server
