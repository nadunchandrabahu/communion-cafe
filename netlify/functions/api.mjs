// Ordering for the Netlify demo only. It never takes money. The real site uses worker/ on Cloudflare.
// Orders are shared between devices, so a phone can order and a laptop can show the staff screen.
import { getStore } from '@netlify/blobs'
import { priceOrder, checkPlace, clean, OrderError, NEXT } from '../../shared/pricing.js'
import { status, dateKey } from '../../shared/hours.js'

const KEEP = 3 * 3600e3 // demo orders are deleted after three hours
const MOST = 60
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const json = (data, code = 200) => Response.json(data, { status: code, headers: { 'Cache-Control': 'no-store' } })
const fail = (code, error) => json({ error }, code)

async function everyOrder(store) {
  const { blobs } = await store.list({ prefix: 'order/' })
  const all = (await Promise.all(blobs.map((b) => store.get(b.key, { type: 'json' })))).filter(Boolean)
  const old = all.filter((o) => Date.now() - o.created > KEEP)
  await Promise.all(old.map((o) => store.delete('order/' + o.id)))
  return all.filter((o) => !old.includes(o))
}
async function nextNumber(store) {
  const day = dateKey(), { blobs } = await store.list({ prefix: 'number/' })
  await Promise.all(blobs.filter((b) => !b.key.startsWith(`number/${day}/`)).map((b) => store.delete(b.key)))
  let n = Math.max(0, ...blobs.filter((b) => b.key.startsWith(`number/${day}/`)).map((b) => +b.key.split('/')[2]))
  // Two people paying at once can't get the same number: only one can claim it.
  for (let i = 0; i < 20; i++) if ((await store.set(`number/${day}/${++n}`, '1', { onlyIfNew: true })).modified) return n
  throw new Error('no free number')
}

async function api(req) {
  const url = new URL(req.url), path = url.pathname.slice(4), post = req.method === 'POST'
  if (post && req.headers.get('Origin') !== url.origin) return fail(403, 'Not allowed')
  if (path === '/config') { const s = status(); return json({ mode: 'demo', open: s.open, text: s.text }) }
  const store = getStore({ name: 'demo-orders', consistency: 'strong' })
  const text = post ? await req.text() : ''
  if (text.length > 20000) return fail(400, 'That request is too large.')
  let input = {}
  try { if (text) input = JSON.parse(text) ?? {} } catch { return fail(400, 'That request could not be read.') }

  if (path === '/orders' && post) {
    const priced = priceOrder(input.lines), table = checkPlace(input.place), name = clean(input.name, 40)
    if (!name) throw new OrderError('Tell us your name so we can find you.')
    if ((await everyOrder(store)).length >= MOST) return fail(429, 'The demo is full. Finish some orders on the staff screen, or try again later.')
    const o = { id: crypto.randomUUID(), status: 'unpaid', table, name, demo: true, created: Date.now(), ...priced }
    await store.setJSON('order/' + o.id, o)
    return json({ id: o.id, total: o.total })
  }
  if (path === '/kitchen/orders' && !post) {
    return json((await everyOrder(store)).filter((o) => ['paid', 'making', 'ready'].includes(o.status)).sort((a, b) => a.paidAt - b.paidAt))
  }
  const m = path.match(/^\/(kitchen\/)?orders\/([^/]+)(\/demo-pay)?$/)
  if (!m || !UUID.test(m[2])) return fail(404, 'Not found')
  const key = 'order/' + m[2], o = await store.get(key, { type: 'json' })
  if (!o || Date.now() - o.created > KEEP) return fail(404, 'We can’t find that order. Demo orders are cleared after three hours.')
  if (m[1]) {
    if (!post || !NEXT[o.status]?.includes(input.status)) return fail(400, 'That order can’t be moved.')
    o.status = input.status
    await store.setJSON(key, o)
  } else if (m[3]) {
    if (!post) return fail(404, 'Not found')
    if (o.status === 'unpaid') {
      Object.assign(o, { number: await nextNumber(store), status: 'paid', paidAt: Date.now() })
      await store.setJSON(key, o)
    }
  }
  return json(o)
}

export default async (req) => {
  try { return await api(req) } catch (e) {
    if (e instanceof OrderError) return fail(400, e.message)
    console.error('demo order failed', e.message)
    return fail(500, 'Something went wrong. Please try again.')
  }
}
export const config = { path: '/api/*', rateLimit: { windowLimit: 240, windowSize: 60, aggregateBy: ['ip', 'domain'] } }
