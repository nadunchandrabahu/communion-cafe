// npm test: runs the real server against a stand-in for Stripe and checks the money path.
import fs from 'node:fs'
import http from 'node:http'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { createServer } from 'vite'
import { priceOrder } from '../shared/pricing.js'
import { status } from '../shared/hours.js'

// Prices and hours
const latte = { id: 'coffee', qty: 2, picks: { kind: ['latte'], size: ['large'] } }
const at = (s) => new Date(s)
assert.equal(priceOrder([latte], at('2027-02-02T00:00:00Z')).total, 1219) // Tuesday: 1200 + 1.55%
assert.equal(priceOrder([latte], at('2027-02-07T00:00:00Z')).total, 1340) // Sunday: 1200 + 10%, then 1.55%
assert.equal(priceOrder([latte], at('2027-01-26T01:00:00Z')).total, 1401) // Australia Day: 15%
assert.equal(status(at('2027-02-01T19:30:00Z')).open, true) // Tuesday 6:30am in Sydney
assert.equal(status(at('2027-02-02T04:00:00Z')).open, false) // Tuesday 3pm
assert.equal(status(at('2027-01-01T00:00:00Z')).open, false) // New Year's Day

const sessions = new Map()
const stripe = http.createServer((q, r) => {
  let b = ''
  q.on('data', (d) => (b += d)).on('end', () => {
    r.setHeader('Content-Type', 'application/json')
    if (q.method === 'POST') {
      const f = new URLSearchParams(b), id = 'cs_test_' + (sessions.size + 1)
      let total = 0
      for (let i = 0; f.has(`line_items[${i}][quantity]`); i++) total += f.get(`line_items[${i}][quantity]`) * f.get(`line_items[${i}][price_data][unit_amount]`)
      sessions.set(id, { id, object: 'checkout.session', client_reference_id: f.get('client_reference_id'), amount_total: total, currency: 'aud', payment_status: 'unpaid', url: 'https://checkout.stripe.test/' + id })
      return r.end(JSON.stringify(sessions.get(id)))
    }
    r.end(JSON.stringify(sessions.get(q.url.split('?')[0].split('/').pop())))
  })
})
await new Promise((r) => stripe.listen(0, '127.0.0.1', r))
fs.writeFileSync('.dev.vars.test', `STRIPE_SECRET_KEY=sk_test_standin\nSTRIPE_WEBHOOK_SECRET=whsec_standin\nKITCHEN_CODE=test-kitchen\nSTRIPE_TEST_HOST=${stripe.address().port}\n`)
let vite
try {
  vite = await createServer({ mode: 'test', logLevel: 'error', server: { port: 5290, strictPort: true } })
  await vite.listen()
  const base = 'http://localhost:5290'
  const call = async (path, data, headers = {}) => {
    const r = await fetch(base + '/api' + path, data === undefined ? { headers } : { method: 'POST', body: typeof data === 'string' ? data : JSON.stringify(data), headers: { Origin: base, ...headers } })
    return { code: r.status, ...(await r.json().then((j) => (Array.isArray(j) ? { list: j } : j))) }
  }
  const staff = { Authorization: 'Bearer test-kitchen' }
  const order = (over = {}) => ({ lines: [latte], place: { table: 7 }, name: 'Sam', ...over })
  const hook = (object, secret = 'whsec_standin') => {
    const raw = JSON.stringify({ id: 'evt_1', object: 'event', type: 'checkout.session.completed', data: { object } }), t = Math.floor(Date.now() / 1000)
    return call('/stripe/webhook', raw, { 'Stripe-Signature': `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}` })
  }
  const onBoard = async (id) => (await call('/kitchen/orders', undefined, staff)).list.some((o) => o.id === id)
  let n = 0
  const check = (what, ok) => { assert.ok(ok, 'FAILED: ' + what); n++; console.log('ok  ' + what) }

  check('real payments are on when keys are set', (await call('/config')).mode === 'live')
  for (const [what, bad] of [
    ['empty order', { lines: [] }], ['unknown dish', { lines: [{ id: 'gold', qty: 1 }] }], ['negative quantity', { lines: [{ ...latte, qty: -3 }] }], ['fractional quantity', { lines: [{ ...latte, qty: 0.1 }] }],
    ['missing choice', { lines: [{ id: 'coffee', qty: 1 }] }], ['made-up choice', { lines: [{ ...latte, picks: { kind: ['latte'], size: ['free'] } }] }], ['table 999', { place: { table: 999 } }], ['no name', { name: ' ' }],
  ]) check(`refuses ${what}`, (await call('/orders', order(bad))).code === 400)
  check('refuses orders from other websites', (await call('/orders', order(), { Origin: 'https://evil.example' })).code === 403)

  const a = await call('/orders', order({ lines: [{ ...latte, price: 1, each: 1, total: 1 }] }))
  const sa = [...sessions.values()].at(-1)
  check('ignores a price sent by the phone, and Stripe is asked for the same total', a.total >= 1219 && sa.amount_total === a.total)
  check('sends the customer to Stripe', a.url.startsWith('https://checkout.stripe'))
  check('unpaid order is not on the kitchen board', !(await onBoard(a.id)))
  check('demo payment is impossible once real keys are set', (await call(`/orders/${a.id}/demo-pay`, {})).code === 404)
  const paid = { ...sa, payment_status: 'paid' }
  check('forged payment message is refused', (await hook(paid, 'whsec_wrong')).code === 400 && !(await onBoard(a.id)))
  await hook({ ...paid, amount_total: 100 })
  check('wrong amount does not count as paid', !(await onBoard(a.id)))
  await hook(sa)
  check('completed but unpaid session does not count', !(await onBoard(a.id)))
  await hook(paid)
  const first = await call(`/orders/${a.id}`)
  check('signed payment puts the order on the board', first.status === 'paid' && first.number >= 1 && (await onBoard(a.id)))
  await hook(paid)
  check('a repeated message changes nothing', (await call(`/orders/${a.id}`)).number === first.number)

  const b = await call('/orders', order({ place: { counter: true } }))
  const sb = [...sessions.values()].at(-1)
  sb.payment_status = 'paid'
  check('late message: the server checks with Stripe itself', (await call(`/orders/${b.id}?check`)).status === 'paid')

  check('kitchen needs the code', (await call('/kitchen/orders')).code === 401)
  check('kitchen cannot skip steps', (await call(`/kitchen/orders/${a.id}`, { status: 'done' }, staff)).code === 400)
  for (const s of ['making', 'ready', 'done']) await call(`/kitchen/orders/${a.id}`, { status: s }, staff)
  await call(`/kitchen/orders/${b.id}`, { status: 'making' }, staff)
  check('finished orders leave the board', !(await onBoard(a.id)) && (await onBoard(b.id)))
  for (const s of ['ready', 'done']) await call(`/kitchen/orders/${b.id}`, { status: s }, staff)
  for (let i = 0; i < 10; i++) await call('/kitchen/orders', undefined, { Authorization: 'Bearer guess' + i })
  check('guessing the code gets blocked', (await call('/kitchen/orders', undefined, { Authorization: 'Bearer again' })).code === 429)
  check('staff on the same wifi are not locked out', (await call('/kitchen/orders', undefined, staff)).code === 200)
  console.log(`\nAll ${n} checks passed.`)
} finally {
  fs.rmSync('.dev.vars.test', { force: true })
  await vite?.close()
  stripe.close()
}
process.exit(0)
