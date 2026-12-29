import Stripe from 'stripe'

function client(env) {
  const options = { httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 1, timeout: 15000 }
  // Only used by the automated test, which stands in for Stripe on this computer.
  if (env.STRIPE_TEST_HOST) Object.assign(options, { protocol: 'http', host: '127.0.0.1', port: env.STRIPE_TEST_HOST })
  return new Stripe(env.STRIPE_SECRET_KEY, options)
}

const line = (name, amount, quantity = 1, description) => ({
  quantity, price_data: { currency: 'aud', unit_amount: amount, product_data: { name, ...(description ? { description } : {}) } },
})

export function createCheckout(env, order, origin) {
  const items = order.lines.map((l) => line(l.name, l.each, l.qty, l.chosen.join(', ')))
  if (order.dayFee) items.push(line(order.dayLabel, order.dayFee))
  if (order.cardFee) items.push(line('Card surcharge (1.55%)', order.cardFee))
  return client(env).checkout.sessions.create({
    mode: 'payment',
    payment_method_types: ['card'], // includes Apple Pay and Google Pay, and confirms straight away
    line_items: items,
    client_reference_id: order.id,
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    success_url: `${origin}/?order=${order.id}`,
    cancel_url: `${origin}/?cancelled=1`,
  }, { idempotencyKey: order.id })
}
export const findSession = (env, id) => client(env).checkout.sessions.retrieve(id)
export const readWebhook = (env, raw, signature) =>
  client(env).webhooks.constructEventAsync(raw, signature, env.STRIPE_WEBHOOK_SECRET, undefined, Stripe.createSubtleCryptoProvider())
