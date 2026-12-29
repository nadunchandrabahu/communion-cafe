// Ordering API. Everything else on the site is a static file.
import { Shop } from './shop.js'
import { OrderError } from '../shared/pricing.js'
import { createCheckout, readWebhook, findSession } from './stripe.js'
import { status } from '../shared/hours.js'
export { Shop }

const json = (data, code = 200) => Response.json(data, { status: code, headers: { 'Cache-Control': 'no-store' } })
const fail = (code, error) => json({ error }, code)
const isDemo = (env) => env.DEMO_MODE === 'true' && !env.STRIPE_SECRET_KEY
const isLive = (env) => Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET)
// The automated test runs at any hour, so it skips the opening-hours check.
const openNow = (env) => status().open || Boolean(env.STRIPE_TEST_HOST)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

async function sameSecret(a, b) {
  if (!a || !b) return false
  const enc = new TextEncoder()
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', enc.encode(s))))
  return crypto.subtle.timingSafeEqual(x, y)
}

async function body(request, limit) {
  if (Number(request.headers.get('Content-Length') ?? 0) > limit) throw new OrderError('That request is too large.')
  const text = await request.text()
  if (text.length > limit) throw new OrderError('That request is too large.')
  try { return JSON.parse(text) } catch { throw new OrderError('That request could not be read.') }
}

/** Marks an order paid from a Stripe session, but only if everything lines up. */
async function settle(shop, session) {
  if (session.payment_status !== 'paid') return null
  const result = await shop.markPaid({ id: session.client_reference_id, session: session.id, amount: session.amount_total, currency: session.currency })
  if (!result) console.error(JSON.stringify({ event: 'payment_mismatch', session: session.id, order: session.client_reference_id }))
  return result
}

async function api(request, env, ctx, url) {
  const ns = ctx.exports.Shop
  const shop = ns.get(ns.idFromName('carlingford'), { locationHint: 'oc' })
  const path = url.pathname.slice(4), post = request.method === 'POST'
  const demo = isDemo(env)

  if (path === '/stripe/webhook' && post) {
    if (!isLive(env)) return fail(404, 'Not found')
    let event
    try { event = await readWebhook(env, await request.text(), request.headers.get('Stripe-Signature')) } catch { return fail(400, 'Bad signature') }
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') await settle(shop, event.data.object)
    return json({ received: true })
  }

  // Browsers send Origin on every POST. Refuse other websites.
  if (post && request.headers.get('Origin') !== url.origin) return fail(403, 'Not allowed')

  if (path === '/config' && !post) {
    const s = status()
    return json({ mode: demo ? 'demo' : isLive(env) ? 'live' : 'off', open: s.open, text: s.text })
  }

  if (path === '/orders' && post) {
    if (!demo && !isLive(env)) return fail(503, 'Online ordering isn’t switched on yet. Please order at the counter.')
    const s = status()
    if (!demo && !openNow(env)) return fail(409, `We’re not taking orders right now. ${s.text}.`)
    const order = await shop.create(await body(request, 20000), request.headers.get('CF-Connecting-IP') ?? 'local')
    if (order.error) return fail(order.code, order.error)
    if (demo) return json({ id: order.id, total: order.total })
    try {
      const session = await createCheckout(env, order, url.origin)
      await shop.attachSession(order.id, session.id)
      return json({ id: order.id, total: order.total, url: session.url })
    } catch (e) {
      console.error(JSON.stringify({ event: 'checkout_failed', order: order.id, message: e.message }))
      return fail(502, 'We couldn’t reach the payment page. You haven’t been charged. Try again, or order at the counter.')
    }
  }

  const m = path.match(/^\/orders\/([^/]+)(\/demo-pay)?$/)
  if (m && UUID.test(m[1])) {
    if (m[2]) {
      if (!demo || !post) return fail(404, 'Not found')
      return json((await shop.markDemoPaid(m[1])) ?? { error: 'Not found' })
    }
    let order = await shop.view(m[1])
    if (!order) return fail(404, 'We can’t find that order.')
    // If Stripe's message is running late, ask Stripe directly.
    if (order.status === 'unpaid' && isLive(env) && url.searchParams.has('check')) {
      const sid = await shop.sessionOf(m[1])
      if (sid) order = (await settle(shop, await findSession(env, sid)).catch(() => null)) ?? order
    }
    return json(order)
  }

  if (path.startsWith('/kitchen')) {
    const ip = request.headers.get('CF-Connecting-IP') ?? 'local'
    // Staff and customers share the cafe wifi, so the right code always works. Only wrong ones are slowed.
    if (!env.KITCHEN_CODE || env.KITCHEN_CODE.length < 10) return fail(503, 'Set a KITCHEN_CODE of at least 10 characters.')
    if (!(await sameSecret(request.headers.get('Authorization')?.replace(/^Bearer /, ''), env.KITCHEN_CODE))) {
      if (await shop.kitchenLocked(ip)) return fail(429, 'Too many wrong codes. Wait 10 minutes.')
      await shop.kitchenMiss(ip)
      return fail(401, 'That code isn’t right.')
    }
    if (path === '/kitchen/orders' && !post) return json(await shop.board())
    const k = path.match(/^\/kitchen\/orders\/([^/]+)$/)
    if (k && post && UUID.test(k[1])) {
      const done = await shop.move(k[1], (await body(request, 200)).status)
      return done ? json(done) : fail(400, 'That order can’t be moved.')
    }
  }
  return fail(404, 'Not found')
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return fail(404, 'Not found')
    try {
      return await api(request, env, ctx, url)
    } catch (e) {
      if (e instanceof OrderError) return fail(400, e.message)
      console.error(JSON.stringify({ event: 'error', path: url.pathname, message: e.message }))
      return fail(500, 'Something went wrong on our side. Please order at the counter.')
    }
  },
}
