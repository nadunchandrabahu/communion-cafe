// One small database for the cafe's orders.
import { DurableObject } from 'cloudflare:workers'
import { priceOrder, checkPlace, clean, OrderError, NEXT } from '../shared/pricing.js'
import { dateKey } from '../shared/hours.js'

const TEN_MIN = 600000, DAY = 864e5

export class Shop extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY, number INTEGER, day TEXT, status TEXT NOT NULL, place INTEGER NOT NULL, name TEXT NOT NULL,
        detail TEXT NOT NULL, total INTEGER NOT NULL, session TEXT, demo INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, paid INTEGER);
      CREATE INDEX IF NOT EXISTS by_status ON orders (status, paid);
      CREATE TABLE IF NOT EXISTS hits (who TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS by_who ON hits (who, at);`)
  }

  count(who) {
    return this.sql.exec('SELECT COUNT(*) AS n FROM hits WHERE who = ? AND at > ?', who, Date.now() - TEN_MIN).one().n
  }
  hit(who) {
    this.sql.exec('DELETE FROM hits WHERE at < ?', Date.now() - TEN_MIN)
    this.sql.exec('INSERT INTO hits VALUES (?, ?)', who, Date.now())
  }

  create(input, ip) {
    // Everyone on the cafe wifi shares one address, so this limit is roomy.
    if (this.count('order:' + ip) >= 60) return { code: 429, error: 'We’re getting a lot of orders. Wait a minute, or order at the counter.' }
    try {
      const priced = priceOrder(input?.lines)
      const place = checkPlace(input.place)
      const name = clean(input.name, 40)
      if (!name) throw new OrderError('Tell us your name so we can find you.')
      this.hit('order:' + ip)
      const id = crypto.randomUUID()
      this.sql.exec('DELETE FROM orders WHERE status = ? AND created < ?', 'unpaid', Date.now() - 2 * DAY)
      this.sql.exec('INSERT INTO orders (id, status, place, name, detail, total, created) VALUES (?,?,?,?,?,?,?)', id, 'unpaid', place, name, JSON.stringify(priced), priced.total, Date.now())
      return { id, ...priced }
    } catch (e) {
      if (e instanceof OrderError) return { code: 400, error: e.message }
      throw e
    }
  }

  row(id) { return this.sql.exec('SELECT * FROM orders WHERE id = ?', id).toArray()[0] }
  shape(r) {
    return { id: r.id, number: r.number, status: r.status, table: r.place, name: r.name, demo: !!r.demo, paidAt: r.paid, ...JSON.parse(r.detail) }
  }
  view(id) { const r = this.row(id); return r ? this.shape(r) : null }
  attachSession(id, session) { this.sql.exec('UPDATE orders SET session = ? WHERE id = ?', session, id) }
  sessionOf(id) { return this.row(id)?.session ?? null }

  /** Safe to call twice: Stripe can send the same message more than once. */
  pay(r, demo) {
    if (r.status === 'unpaid') {
      const day = dateKey()
      const n = this.sql.exec('SELECT COALESCE(MAX(number), 0) + 1 AS n FROM orders WHERE day = ?', day).one().n
      this.sql.exec('UPDATE orders SET status = ?, number = ?, day = ?, paid = ?, demo = ? WHERE id = ?', 'paid', n, day, Date.now(), demo ? 1 : 0, r.id)
    }
    return this.view(r.id)
  }
  markPaid({ id, session, amount, currency }) {
    const r = id && this.row(id)
    if (!r || currency !== 'aud' || amount !== r.total || (r.session && r.session !== session)) return null
    return this.pay(r, false)
  }
  markDemoPaid(id) { const r = this.row(id); return r ? this.pay(r, true) : null }

  board() {
    return this.sql.exec("SELECT * FROM orders WHERE status IN ('paid','making','ready') AND paid > ? ORDER BY paid", Date.now() - DAY).toArray().map((r) => this.shape(r))
  }
  move(id, to) {
    const r = this.row(id)
    if (!r || !NEXT[r.status]?.includes(to)) return null
    this.sql.exec('UPDATE orders SET status = ? WHERE id = ?', to, id)
    return this.view(id)
  }
  kitchenLocked(ip) { return this.count('miss:' + ip) >= 10 }
  kitchenMiss(ip) { this.hit('miss:' + ip) }
}
